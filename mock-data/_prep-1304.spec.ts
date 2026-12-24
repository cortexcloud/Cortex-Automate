import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { gotoCashierAccount, payAllInCash } from '../helpers/functions/cashier';
import { expectOk, waitForApi } from '../helpers/functions/er';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../helpers/functions/reception';
import { newTestPatient } from '../helpers/functions/test-data';
import { addSelectedDrug, amountDue, answerOrderAlert, createPrescriptionAt, gotoPharmacy, OPD, openCpoe, searchPatientByHn, selectDrug } from './bizsim-opd';
import { expect, test } from './fixtures';
import { addCoverageFirst, orderAlert, recordMockPatient, scheduleWalkInRequest, SYSTEM } from './uat-er';

// เตรียมข้อมูลการ์ด SBH-1304 (ประวัติใบยา v1) บน SBH Dev — ผู้ใช้สั่ง 23 ธ.ค. 2026 "สร้างคนไข้ตามที่ต้องใช้"
//   ผู้ป่วย ก. = HN 6904553 (อ่านอย่างเดียว · มีใบยาจ่ายแล้ว 29 ต.ค. / 15 ธ.ค. + Order รอยืนยันจาก SBH-4438)
//   ผู้ป่วย N = ยา A มีหมายเหตุ (TC-008) · ข. = เคยได้ ASPIRIN ไม่เคยได้ A (TC-013) · ค. = ยังไม่เคยมีใบยา (TC-014)
const DRUG = { A: { code: 'MED0000619', qty: '2' }, ASP: { code: 'MED0000489', qty: '2' } } as const;
type Key = keyof typeof DRUG;
const COVERAGE = 'H01 - เงินสด';
const REASON = 'ทดสอบ SBH-1304';
type Rx = { id: string; drugs: Key[]; paid?: boolean; dispensed?: boolean };
type Who = { hn: string; vn: string; en: string; name?: string; rx: Rx[]; ordered?: boolean; pending?: boolean };
type State = { n?: Who; b?: Who; c?: Who; n2?: Who };
const STATE = path.join(__dirname, '..', '.cache', '1304', 'state.json');
const load = (): State => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const save = (s: State) => { fs.mkdirSync(path.dirname(STATE), { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(s, null, 1)); };
const who = (): keyof State => (process.env.WHO ?? 'n') as keyof State;
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

/** แผงเปิด Visit (เปิดอยู่แล้ว) → คลินิกอายุรกรรมโรคทั่วไป Walk-in + สิทธิลำดับ 1 → สร้าง → VN / EN */
async function createVisit(page: Page): Promise<{ vn: string; en: string }> {
  const main = page.getByRole('main');
  const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
  await clinicBox.fill('อายุรกรรมโรคทั่วไป');
  await options(page).filter({ hasText: OPD.clinic }).first().click();
  const wrow = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: OPD.clinic }).first();
  await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${OPD.clinic}`).toBeVisible({ timeout: 30_000 });
  await addCoverageFirst(page, COVERAGE);
  const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
  const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
  const v = body.data?.createVisit;
  const vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
  const en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
  if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  return { vn, en };
}

/** EMR ของ Visit → แท็บ คำสั่งการรักษา (แบบ SBH-4364) */
async function openEmr(page: Page, w: Who) {
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${w.hn}?en=${w.en}&vn=${w.vn}&fromApp=opd&preset=opdV2`);
  await expect(main.getByText(`VN ${w.vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  const cpoeTab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first();
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  if (await cpoeTab.count()) {
    await cpoeTab.click();
    if (!(await search.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false))) await openCpoe(page);
  } else await openCpoe(page);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(2_000);
}
const cartRows = (page: Page, code: string) => page.getByRole('main').getByRole('row').filter({ hasText: `[${code}]` });

/**
 * ส่งคำสั่ง — SBH Dev 15 ธ.ค. มีหน้าต่าง "พบยาที่ผู้ป่วยยังใช้ไม่หมด" (ยาเดิมยังเหลือจากการจ่ายภายใน 14 วัน) ต้องกด "ยืนยันสั่งต่อ"
 * (signOrders ของ bizsim-opd ยังไม่รู้จัก) · ตอบหน้าต่าง Drug Alert ด้วย · จบเมื่อ SignOPDOrders ตอบ accepted
 */
async function signAll(page: Page) {
  const main = page.getByRole('main');
  let accepted = false;
  let lastError = '';
  let lastResponseAt = 0;
  const onResp = async (r: import('@playwright/test').Response) => {
    if (!r.url().endsWith('/cortex-api/graphql') || !/SignOPDOrders/.test(r.request().postData() ?? '')) return;
    const b = (await r.json().catch(() => ({}))) as { data?: { signOPDOrders?: { accepted?: boolean } }; errors?: { message: string }[] };
    lastResponseAt = Date.now();
    if (b.data?.signOPDOrders?.accepted) accepted = true;
    else lastError = b.errors?.map((e) => e.message).join(' · ') ?? 'ไม่ accepted';
  };
  page.on('response', onResp);
  try {
    await expect(main.getByText('บันทึกแล้ว', { exact: true }).first()).toBeVisible({ timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(1_000);
    const send = main.getByRole('button', { name: /ส่งคำสั่ง/ }).first();
    const remaining = page.getByRole('dialog').filter({ hasText: 'พบยาที่ผู้ป่วยยังใช้ไม่หมด' });
    // เมนูขวาที่กางตาม hover บังปุ่ม → กดผ่าน DOM
    const press = () => send.evaluate((el) => (el as HTMLElement).click());
    await page.mouse.move(400, 600);
    await press();
    let clicks = 1;
    const until = Date.now() + 150_000;
    while (!accepted && Date.now() < until) {
      if (await remaining.isVisible().catch(() => false)) {
        console.log('    หน้าต่าง "พบยาที่ผู้ป่วยยังใช้ไม่หมด" → ยืนยันสั่งต่อ');
        await remaining.getByRole('button', { name: 'ยืนยันสั่งต่อ' }).click();
        await page.waitForTimeout(2_000);
        continue;
      }
      const alert = orderAlert(page);
      if (await alert.isVisible().catch(() => false)) {
        for (const box of await alert.getByRole('textbox').all()) await box.fill(REASON);
        await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
        await page.waitForTimeout(2_000);
        continue;
      }
      // ได้ error แล้วไม่มีหน้าต่างให้ตอบ 6 วิ → กดส่งใหม่ (สูงสุด 3 ครั้ง)
      if (lastError && Date.now() - lastResponseAt > 6_000 && clicks < 3 && (await send.isEnabled().catch(() => false))) {
        console.log(`    ส่งคำสั่งได้ "${lastError}" — กดส่งใหม่`);
        lastError = '';
        await press();
        clicks++;
      }
      await page.waitForTimeout(500);
    }
    expect(accepted, `ส่งคำสั่งไม่สำเร็จ: ${lastError}`).toBe(true);
  } finally {
    page.off('response', onResp);
  }
}

/** แถวในตะกร้าที่สถานะ "ยังไม่ส่ง" (ชื่อช่องขึ้นต้นด้วยสถานะ เช่น "ยังไม่ส่ง ยา [MED…]" / "ส่งแล้ว" / "เสร็จสิ้น") */
const unsentRows = (page: Page, code: string) =>
  page.getByRole('main').getByRole('cell', { name: new RegExp(`^ยังไม่ส่ง ยา \\[${code}\\]`) });

const NOTE = { remark: 'ทดสอบหมายเหตุ SBH-1304 สังเกตอาการแพ้', extra: 'ดื่มน้ำตามมากๆ (ทดสอบ SBH-1304)' };
async function orderAndSign(page: Page, keys: Key[], note = false) {
  for (const k of keys) {
    const d = DRUG[k];
    if (await unsentRows(page, d.code).count()) {
      console.log(`    ${d.code} อยู่ในตะกร้าแล้ว (ยังไม่ส่ง) — ไม่เพิ่มซ้ำ`);
      continue;
    }
    const before = await cartRows(page, d.code).count();
    await selectDrug(page, d.code);
    if (note) {
      await page.locator('#remark').fill(NOTE.remark);
      await page.locator('#additionalDirectionDescription').fill(NOTE.extra);
      await expect(page.locator('#remark')).toHaveValue(NOTE.remark);
      await page.screenshot({ path: path.join(path.dirname(STATE), 'note-filled.png') });
      page.on('request', (r) => {
        const d = r.postData() ?? '';
        if (!d.includes('ทดสอบหมายเหตุ')) return;
        const keys = [...d.matchAll(/"([A-Za-z_]+)":"[^"]*ทดสอบหมายเหตุ/g)].map((m) => m[1]);
        console.log(`    ส่งหมายเหตุใน ${r.method()} ${r.url().split('/').slice(-2).join('/')} ${d.match(/(mutation|query) +\w+/)?.[0] ?? ''} ฟิลด์ ${keys.join(',')}`);
      });
    }
    try {
      const r = await addSelectedDrug(page, d.code, d.qty);
      if (r.alert) console.log(`    Drug Alert ${d.code}: ${(await answerOrderAlert(page, REASON)).text.slice(0, 160)}`);
    } catch (e) {
      console.log(`    เพิ่ม ${d.code} แถวยังไม่ขึ้นใน 30 วินาที — รอต่อ`);
      await expect.poll(() => cartRows(page, d.code).count(), { timeout: 60_000, message: `เพิ่ม ${d.code} ลงตะกร้าไม่สำเร็จ: ${String(e).slice(0, 200)}` }).toBeGreaterThan(before);
    }
    await page.mouse.move(400, 600);
    await page.waitForTimeout(1_500);
  }
  await signAll(page);
  await page.waitForTimeout(3_000);
}

/** ห้องยา › ใบยาของ HN นี้ที่มีเลขย่อ (5 หลักท้าย) ในแท็บที่ระบุ */
async function rxRow(page: Page, hn: string, rxId: string) {
  const main = page.getByRole('main');
  const search = main.getByPlaceholder('ค้นหา VN, HN');
  if (await search.waitFor({ timeout: 30_000 }).then(() => true, () => false)) {
    await search.fill(hn);
    await search.press('Enter');
    await page.waitForTimeout(3_000);
  }
  // SBH Dev แสดงเลขใบยาในช่องแยก ("01001") · "xxxxx - …" คือช่องคลินิก
  const short = rxId.split('-').pop() ?? rxId;
  return main.getByRole('row').filter({ hasText: `HN ${hn}` }).filter({ has: page.getByRole('cell', { name: short, exact: true }) }).first();
}

/** จัดยา → ยืนยันรอจ่าย → (เรียกคิว) → จ่ายยา — แบบ dispenseRx ของ SBH-Dev-OPD-flow แต่เลือกแถวตามเลขใบยา (ผู้ป่วยเดียวมีหลายใบ) */
async function dispenseOne(page: Page, hn: string, rxId: string) {
  const main = page.getByRole('main');
  const steps: [RegExp, string, string][] = [
    [/ใบยารอจัด/, 'จัดยาแล้ว', 'pack'],
    [/ใบยาจัดแล้ว/, 'ยืนยันรอจ่าย', 'verify'],
    [/ใบ(ยา)?รอจ่าย/, 'จ่ายยา', 'dispense'],
  ];
  for (const [tab, button, action] of steps) {
    if (!/\/pharmacy\/opd\/medication-orders/.test(page.url())) await gotoPharmacy(page);
    await main.getByRole('tab', { name: tab }).click();
    const row = await rxRow(page, hn, rxId);
    await expect(row, `ใบยา ${rxId} ต้องอยู่แท็บ ${tab.source}`).toBeVisible({ timeout: 60_000 });
    if (action === 'dispense') {
      const call = row.getByRole('button', { name: /เรียกคิว/ });
      if (await call.count()) await call.first().click().catch(() => undefined);
    }
    await row.locator('td').filter({ hasText: /^\d{5} - / }).first().click();
    await page.waitForURL(new RegExp(`prescriptionId=${rxId}`), { timeout: 90_000 });
    const btn = page.getByRole('button', { name: button, exact: true }).filter({ visible: true }).first();
    await expect(btn).toBeVisible({ timeout: 60_000 });
    if (action === 'dispense') await main.getByRole('checkbox', { name: 'เลือกยาทั้งหมด' }).check();
    const done = waitForApi(page, 'POST', `/cortex-api/prescriptions/${rxId}/${action}`, 60_000);
    await btn.click();
    if (action === 'dispense') {
      const review = page.getByRole('dialog', { name: /ยืนยันการทบทวนก่อนจ่ายยา/ });
      await expect(review).toBeVisible({ timeout: 20_000 });
      await review.getByRole('button', { name: /^ยืนยัน/ }).click();
    }
    await expectOk(await done, `${button} (${action}) ใบยา ${rxId}`);
    await page.waitForTimeout(1_500);
    await gotoPharmacy(page);
  }
}

test.describe('เตรียมข้อมูล SBH-1304 บน SBH Dev', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'เตรียมข้อมูลบน SBH Dev เท่านั้น');
    test.setTimeout(30 * 60_000);
    await context.addInitScript(() => { try { window.localStorage.setItem('cortex.opd-order-layout.v1', 'existing'); } catch { /* ไม่มี localStorage */ } });
  });

  test('ผู้ป่วยใหม่ + Visit', { tag: '@PREP1304-NEW' }, async ({ page }) => {
    const s = load();
    const k = who();
    if (s[k]?.hn) return console.log('  มีแล้ว', s[k]!.hn);
    const patient = newTestPatient('Mc1304');
    await gotoReception(page);
    await page.getByRole('main').waitFor();
    await fillNewPatientForm(page, patient);
    const hn = await saveNewPatient(page);
    if (await expectPatientInfo(page)) await openNewVisitPanel(page);
    const v = await createVisit(page);
    s[k] = { hn, ...v, name: `${patient.firstName} ${patient.familyName}`, rx: [] };
    save(s);
    recordMockPatient(`SBH-1304 ${k}`, patient, { hn, ...v }, 'ผู้ป่วยทดสอบ SBH-1304 (ประวัติใบยา) บน SBH Dev');
    const r = await scheduleWalkInRequest(page, hn);
    console.log(`  ${k}: HN ${hn} · ${v.vn} · ${v.en} · ลงตาราง ${r.doctor} ${r.slot}`);
  });

  test('ฟอร์มสั่งยา (สำรวจช่องหมายเหตุ ไม่เพิ่มลงตะกร้า)', { tag: '@PREP1304-FORM' }, async ({ page }) => {
    const s = load();
    await openEmr(page, s.n!);
    await selectDrug(page, DRUG.A.code);
    await page.waitForTimeout(3_000);
    await page.screenshot({ path: path.join(path.dirname(STATE), 'order-form.png') });
    for (const el of await page.getByRole('main').locator('textarea:visible, input:visible').all()) {
      console.log(await el.evaluate((e) => `${e.tagName} id=${e.id} ph=${e.getAttribute('placeholder')} aria=${e.getAttribute('aria-label')} label=${(e.closest('.ant-form-item')?.textContent ?? '').slice(0, 60)}`));
    }
  });

  test('สั่งยา + สร้างใบยา + ชำระ + จ่ายยา แล้วสั่ง A ค้างไว้', { tag: '@PREP1304-FLOW' }, async ({ page, context }) => {
    const s = load();
    const k = who();
    const w = s[k]!;
    const key: Key = k === 'b' ? 'ASP' : 'A';
    if (k !== 'c') {
      if (!w.ordered) {
        await openEmr(page, w);
        await orderAndSign(page, [key], k === 'n' || k === 'n2');
        w.ordered = true;
        save(s);
      }
      if (!w.rx.length) {
        const pharm = await context.newPage();
        const r = await createPrescriptionAt(pharm, w.hn, DRUG[key].code, [DRUG[key].code]);
        if (r.error) throw new Error(`สร้างใบยาไม่สำเร็จ: ${r.error}`);
        w.rx.push({ id: r.prescriptionId!, drugs: [key] });
        save(s);
        console.log(`  ใบยา ${r.prescriptionId}`);
        await pharm.close();
      }
      const rx = w.rx[0];
      if (!rx.paid) {
        await gotoCashierAccount(page, w.hn, w.vn);
        await page.waitForTimeout(5_000);
        console.log(`  ยอดต้องชำระ ${await amountDue(page)}`);
        const paid = await payAllInCash(page);
        console.log(`  ใบแจ้งหนี้ ${paid.invoiceId} · ${paid.amount}`);
        rx.paid = true;
        save(s);
      }
      if (!rx.dispensed) {
        await gotoPharmacy(page);
        await dispenseOne(page, w.hn, rx.id);
        rx.dispensed = true;
        save(s);
        console.log('  จ่ายยาแล้ว');
      }
    }
    if (!w.pending) {
      await openEmr(page, w);
      await orderAndSign(page, ['A']);
      w.pending = true;
      save(s);
      console.log('  สั่ง A ค้างใน Order รอยืนยันแล้ว');
    }
  });
});

// การ์ดบั๊ก SBH-1304: สั่งยา A พร้อมหมายเหตุอีก 1 รายการให้ผู้ป่วย N แล้วดูว่า Order รอยืนยันของห้องยาแสดงหมายเหตุไหม (ไม่สร้างใบยา)
test.describe('SBH-1304 หมายเหตุบน Order รอยืนยัน', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'SBH Dev เท่านั้น');
    test.setTimeout(15 * 60_000);
    await context.addInitScript(() => { try { window.localStorage.setItem('cortex.opd-order-layout.v1', 'existing'); } catch { /* ไม่มี localStorage */ } });
  });

  test('สั่งยามีหมายเหตุ แล้วดูที่ห้องยา', { tag: '@PREP1304-NOTE' }, async ({ page }) => {
    const w = load().n2!;
    const main = page.getByRole('main');
    if (!process.env.SKIP_ORDER) {
      await openEmr(page, w);
      await orderAndSign(page, ['A'], true);
      console.log('  สั่งยา A พร้อมหมายเหตุแล้ว');
    }
    await gotoPharmacy(page);
    await page.waitForTimeout(5_000);
    await main.getByPlaceholder('ค้นหา VN, HN').first().fill(w.hn);
    await page.keyboard.press('Enter');
    const row = main.getByRole('row').filter({ hasText: `HN ${w.hn}` }).first();
    await expect(row).toBeVisible({ timeout: 90_000 });
    await expect(async () => {
      await page.waitForTimeout(1_500);
      if (!/pharmacyCreatePrescription/.test(page.url())) await row.locator('td').nth(4).click();
      await page.waitForURL(/pharmacyCreatePrescription/, { timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'สร้างใบยา', exact: true })).toBeVisible({ timeout: 90_000 });
    await page.waitForTimeout(5_000);
    const table = main.locator('.ant-table-wrapper').filter({ has: page.locator('thead th', { hasText: 'หมายเหตุ' }) }).first();
    const at = await table.evaluate((root) => Array.from(root.querySelectorAll('thead th')).findIndex((e) => (e.textContent ?? '').trim() === 'หมายเหตุ'));
    const rows = table.locator('tbody tr.ant-table-row');
    for (let i = 0; i < (await rows.count()); i++) {
      console.log(`  แถว ${i + 1}: หมายเหตุ = ${JSON.stringify((await rows.nth(i).locator('td').nth(at).innerText()).trim())} · ${(await rows.nth(i).innerText()).replace(/\s+/g, ' ').slice(0, 120)}`);
    }
    for (let i = 0; i < (await rows.count()); i++) {
      const icon = rows.nth(i).locator('td').nth(at).locator('.anticon, svg, button').first();
      if (!(await icon.count())) continue;
      await icon.hover();
      await page.waitForTimeout(1_500);
      const tips = await page.locator('.ant-tooltip:visible, .ant-popover:visible').allInnerTexts();
      console.log(`  แถว ${i + 1}: ชี้ไอคอนในช่องหมายเหตุ → ${JSON.stringify(tips)}`);
      await page.screenshot({ path: path.join(path.dirname(STATE), 'bug', `pending-remark-hover${i + 1}.png`) });
    }
    if (process.env.VERIFY) {
      const auth = trackAuthorization(page);
      await page.reload();
      await expect(page.getByRole('button', { name: 'สร้างใบยา', exact: true })).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(6_000);
      const id = process.env.VERIFY;
      const raw = (await (await page.request.get(`/cortex-api/prescriptions/${id}`, { headers: { authorization: auth() } })).json()) as { medications: { remark: unknown; additionalDirectionDescription: unknown }[] };
      console.log('  API ใบยา', id, JSON.stringify(raw.medications.map((m) => ({ remark: m.remark, extra: m.additionalDirectionDescription }))));
      const short = id.split('-').pop()!;
      console.log('  หัวใบยาบนหน้า:', JSON.stringify(await main.getByText(/ใบยาเลขที่/).allInnerTexts()));
      const title = main.getByText(new RegExp(`ใบยาเลขที่\\s*${short}`)).first();
      if (await title.count()) await title.evaluate((e) => e.scrollIntoView({ block: 'start' }));
      await page.waitForTimeout(1_500);
      await page.screenshot({ path: path.join(path.dirname(STATE), 'bug', 'created-rx-remark.png') });
      return;
    }
    if (!process.env.CREATE) return;
    const auth = trackAuthorization(page);
    // สร้างใบยาเฉพาะแถวที่มีหมายเหตุ — แถวไม่มีหมายเหตุคงค้างไว้ให้ผู้ป่วยยังอยู่ใน Order รอยืนยัน
    for (let i = 0; i < (await rows.count()); i++) {
      const has = (await rows.nth(i).locator('td').nth(at).locator('.anticon, svg').count()) > 0;
      const cb = rows.nth(i).getByRole('checkbox').first();
      if ((await cb.isChecked()) !== has) await cb.click({ force: true });
      await page.waitForTimeout(800);
      await (has ? expect(cb).toBeChecked() : expect(cb).not.toBeChecked());
    }
    await page.mouse.move(400, 900);
    const created = waitForApi(page, 'POST', '/cortex-api/opd/prescriptions', 60_000);
    await page.getByRole('button', { name: 'สร้างใบยา', exact: true }).click();
    const res = await created;
    const id = ((await res.json()) as { prescriptionId?: string }).prescriptionId ?? '';
    console.log('  สร้างใบยา', res.status(), id);
    await page.waitForTimeout(6_000);
    const raw = (await (await page.request.get(`/cortex-api/prescriptions/${id}`, { headers: { authorization: auth() } })).json()) as { medications: { remark: unknown; additionalDirectionDescription: unknown }[] };
    console.log('  API ใบยา:', JSON.stringify(raw.medications.map((m) => ({ remark: m.remark, extra: m.additionalDirectionDescription }))));
    await page.getByText(`ใบยาเลขที่ ${id.split('-').pop()}`).first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1_500);
    await page.screenshot({ path: path.join(path.dirname(STATE), 'bug', 'created-rx-remark.png') });
  });
});
