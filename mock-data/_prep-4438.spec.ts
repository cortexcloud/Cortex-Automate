import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { gotoCashierAccount, payAllInCash } from '../helpers/functions/cashier';
import { expectOk, waitForApi } from '../helpers/functions/er';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../helpers/functions/reception';
import { newTestPatient } from '../helpers/functions/test-data';
import { addSelectedDrug, amountDue, answerOrderAlert, createPrescriptionAt, gotoPharmacy, OPD, openCpoe, searchPatientByHn, selectDrug } from './bizsim-opd';
import { expect, test } from './fixtures';
import { addCoverageFirst, orderAlert, recordMockPatient, scheduleWalkInRequest, SYSTEM } from './uat-er';

// เตรียมข้อมูลการ์ด SBH-4438 (Med compare v2) บน SBH Dev — ผู้ใช้ตอบ 15 ธ.ค. 2026:
//   คู่ยา A = PARACETAMOL 500 MG TABLET (MED0000619) · B = paracetamol 500 mg tablet (med0000029 · สต็อก 0)
//   ผู้ป่วย ก. = HN 6904553 (ผู้ใช้เลือก 6904554 แต่มี Visit ค้าง · 6904553 มีใบยา A จ่ายแล้ว 29 ต.ค. เหมือนกัน) + Visit วันนี้ ใบยาที่จ่ายแล้วอีก 11 ใบ (รวมเป็นผู้ป่วย ค. ของ TC 012)
//   ผู้ป่วย ข. = AUTO ใหม่ (TC 011 ดู 2 แบบ: ยังไม่มีใบยาเลย → จ่าย ASPIRIN 1 ใบ → ดูอีกครั้ง)
//   ชำระเงิน + จ่ายยาตามขั้นจริง · ปิด Visit ทุกรายท้ายงาน
// ทำทีละขั้น (tag) ข้อมูลจดใน .cache/4438/state.json — รันซ้ำทำต่อจากเดิม
//   @PREP4438-A-VISIT  เปิด Visit วันนี้ให้ HN 6904553 (สิทธิเงินสด) + ลงตารางแพทย์
//   @PREP4438-A-RX     สั่งยา + สร้างใบยาตาม PLAN (PREP4438_N = จำนวนใบที่ทำรอบนี้ · ค่าเริ่ม 2)
//   @PREP4438-PAY      ชำระเงินทั้งหมดที่ค้าง (PREP4438_WHO=a|b)
//   @PREP4438-DISP     จัดยา + ยืนยันรอจ่าย + จ่ายยา ทุกใบที่ยังไม่จ่าย (PREP4438_WHO=a|b)
//   @PREP4438-A-PEND   สั่ง A + C ทิ้งไว้ใน Order รอยืนยัน (ใช้ใน TC)
//   @PREP4438-B-NEW    ผู้ป่วย ข. AUTO ใหม่ + Visit + สั่ง A ทิ้งไว้
//   @PREP4438-C-NEW / C-RX / C-PEND  ผู้ป่วย ค. (TC-011 แบบ b · ผู้ใช้สั่ง 15 ธ.ค.): AUTO ใหม่ สั่ง ASPIRIN อย่างเดียว → ใบยา (ตรวจรายการจาก API) → PAY/DISP WHO=c → สั่ง A ค้าง
//     (ผู้ป่วย ข. ใบ 691215-01016 ได้ A ติดไปด้วย — ตัวกรอง only ของ createPrescriptionAt ไม่ทำงาน)
//   @PREP4438-B-RX     ผู้ป่วย ข. สั่ง ASPIRIN + สร้างใบยาเฉพาะ ASPIRIN (A ค้างใน Order รอยืนยัน)
// รัน: npx playwright test -c playwright.sbh-dev.mock.config.ts _prep-4438 --headed --grep "@PREP4438-A-VISIT( |$)"

const DRUG = {
  A: { code: 'MED0000619', qty: '2' },
  B: { code: 'med0000029', qty: '2' },
  ASP: { code: 'MED0000489', qty: '2' },
  CLO: { code: 'MED0001637', qty: '2' },
} as const;
type Key = keyof typeof DRUG;
/** ใบยาวันนี้ของผู้ป่วย ก. — A 9 ใบ · B 1 ใบ · ไม่มี A / B 1 ใบ (รวม 29 ต.ค. = ใบที่ตรง 11 · ทั้งหมด 12) */
const PLAN: Key[][] = [
  ['A', 'ASP'], ['A', 'CLO'], ['B', 'ASP'], ['ASP', 'CLO'], ['A', 'ASP'], ['A', 'CLO'],
  ['A', 'ASP'], ['A', 'CLO'], ['A', 'ASP'], ['A', 'CLO'], ['A', 'ASP'],
];
const PENDING: Key[] = ['A', 'CLO'];
const HN_A = '6904553'; // 6904554 มี Visit 12 พ.ย. ค้างรอเช็คอิน (คนอื่นเปิด) กด Visit ใหม่ไม่ได้
const COVERAGE = 'H01 - เงินสด';
const REASON = 'ทดสอบ SBH-4438';

type Rx = { id: string; drugs: Key[]; paid?: boolean; dispensed?: boolean };
type Who = { hn: string; vn: string; en: string; name?: string; rx: Rx[]; pending?: boolean; aOrdered?: boolean };
type State = { a?: Who; b?: Who; c?: Who };
const STATE = path.join(__dirname, '..', '.cache', '4438', 'state.json');
const load = (): State => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const save = (s: State) => {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 1));
};
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const who = (): 'a' | 'b' | 'c' => (process.env.PREP4438_WHO === 'b' ? 'b' : process.env.PREP4438_WHO === 'c' ? 'c' : 'a');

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

async function orderAndSign(page: Page, keys: Key[]) {
  for (const k of keys) {
    const d = DRUG[k];
    if (await unsentRows(page, d.code).count()) {
      console.log(`    ${d.code} อยู่ในตะกร้าแล้ว (ยังไม่ส่ง) — ไม่เพิ่มซ้ำ`);
      continue;
    }
    const before = await cartRows(page, d.code).count();
    await selectDrug(page, d.code);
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

test.describe('เตรียมข้อมูล SBH-4438 บน SBH Dev', () => {
  test.beforeEach(async ({ context }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'เตรียมข้อมูลบน SBH Dev เท่านั้น');
    test.setTimeout(60 * 60_000);
    // SBH Dev 15 ธ.ค. หน้า Order ตั้งต้นเป็นมุมมอง Compact (เลือกยาแล้วลงตะกร้าเลย) — helper สั่งยาเขียนสำหรับ "รูปแบบเดิม"
    await context.addInitScript(() => {
      try { window.localStorage.setItem('cortex.opd-order-layout.v1', 'existing'); } catch { /* หน้าที่ไม่มี localStorage */ }
    });
  });

  test('ก. เปิด Visit วันนี้ HN 6904553', { tag: '@PREP4438-A-VISIT' }, async ({ page }) => {
    const s = load();
    if (s.a?.vn) return console.log(`  มี Visit แล้ว ${s.a.vn} / ${s.a.en}`);
    await searchPatientByHn(page, HN_A);
    await openNewVisitPanel(page);
    const v = await createVisit(page);
    s.a = { hn: HN_A, ...v, rx: [] };
    save(s);
    console.log(`  ผู้ป่วย ก. HN ${HN_A} · ${v.vn} · ${v.en}`);
    const r = await scheduleWalkInRequest(page, HN_A);
    console.log(`  ลงตารางแพทย์ ${r.doctor} · ${r.slot}`);
  });

  test('ก. สั่งยา + สร้างใบยาตามแผน', { tag: '@PREP4438-A-RX' }, async ({ page, context }) => {
    const s = load();
    const a = s.a!;
    const n = Number(process.env.PREP4438_N ?? 2);
    // หน้าต่างห้องยาเปิดตอนจะสร้างใบยาเท่านั้น (15 ธ.ค. หน้าว่างที่เปิดค้างไว้ถูกปิดไป 2 รอบ) · ถูกปิดแล้วเปิดใหม่
    let pharmPage: Page | undefined;
    const pharm = async () => (pharmPage && !pharmPage.isClosed() ? pharmPage : (pharmPage = await context.newPage()));
    let opened = false;
    for (let made = 0; made < n && a.rx.length < PLAN.length; made++) {
      const keys = PLAN[a.rx.length];
      if (!opened) {
        await openEmr(page, a);
        opened = true;
      }
      console.log(`  ใบที่ ${a.rx.length + 1}/${PLAN.length}: ${keys.join(' + ')}`);
      // PREP4438_RX_ONLY=1 = รอบก่อนส่งคำสั่งของใบนี้แล้วแต่ยังไม่ได้สร้างใบยา → ข้ามการสั่งเฉพาะใบแรกของรอบ
      if (made === 0 && process.env.PREP4438_RX_ONLY === '1') console.log('    ข้ามการสั่งยา (ส่งคำสั่งแล้วรอบก่อน)');
      else await orderAndSign(page, keys);
      const r = await createPrescriptionAt(await pharm(), a.hn, DRUG[keys[0]].code, keys.map((k) => DRUG[k].code));
      if (r.error) throw new Error(`สร้างใบยา ${keys.join(' + ')} ไม่สำเร็จ: ${r.error}`);
      a.rx.push({ id: r.prescriptionId!, drugs: keys });
      save(s);
      console.log(`    ใบยา ${r.prescriptionId}`);
    }
  });

  // 15 ธ.ค.: ใบที่ 3 ได้แค่ ASPIRIN (ตัวกรอง only ของ createPrescriptionAt เทียบตัวพิมพ์ — ยา B แสดง [MED0000029] ไม่ตรง med0000029)
  // → ยา B + ASPIRIN ที่ค้าง + ASPIRIN / CLOPIDOGREL ของใบที่ 4 รวมเป็นใบเดียว · ยา B สต็อก 0 → "ตัดสต็อกติดลบและสร้างใบยา" (ผู้ใช้อนุญาต)
  test('ก. สร้างใบยาจากทุกรายการที่ค้าง (ตัดสต็อกติดลบ)', { tag: '@PREP4438-A-RXALL' }, async ({ context }) => {
    const s = load();
    const a = s.a!;
    const keys: Key[] = (process.env.PREP4438_RXALL_KEYS ?? 'B,ASP,ASP,CLO').split(',') as Key[];
    const pharm = await context.newPage();
    // code = CLO ใช้ตีกรอบหลักฐานในหน้าสร้างใบยาเท่านั้น (รหัสยา B บนหน้าเป็นตัวใหญ่)
    // PREP4438_RXALL_KEYS ไม่มี B = เลือกเฉพาะรหัสใน keys (ยา B ค้างไว้ใน Order รอยืนยัน)
    const only = keys.includes('B') ? undefined : [...new Set(keys.map((k) => DRUG[k].code))];
    const r = await createPrescriptionAt(pharm, a.hn, DRUG.CLO.code, only);
    let id = r.prescriptionId;
    if (!id) {
      if (!/ErrStockInsufficient/.test(r.error ?? '')) throw new Error(`สร้างใบยาไม่สำเร็จ: ${r.error}`);
      console.log('    สต็อกไม่พอ → ตัดสต็อกติดลบและสร้างใบยา');
      const main = pharm.getByRole('main');
      const neg = main.getByRole('button', { name: /ตัดสต็อกติดลบและสร้างใบยา/ });
      await expect(neg).toBeEnabled({ timeout: 30_000 });
      const created = pharm.waitForResponse((res) => res.request().method() === 'POST' && /\/cortex-api\/opd\/prescriptions/.test(res.url()), { timeout: 90_000 });
      await neg.click();
      const confirm = pharm.locator('.ant-modal:visible, .ant-popconfirm:visible').getByRole('button', { name: /ยืนยัน|ตกลง|OK/ }).last();
      if (await confirm.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true, () => false)) await confirm.click();
      const res = await created;
      const txt = await res.text();
      expect(res.ok(), `ตัดสต็อกติดลบ: ${res.status()} ${txt.slice(0, 300)}`).toBe(true);
      id = (JSON.parse(txt) as { prescriptionId?: string }).prescriptionId;
    }
    a.rx.push({ id: id!, drugs: keys });
    save(s);
    console.log(`    ใบยา ${id} (${keys.join(' + ')})`);
  });

  test('ชำระเงินที่ค้าง', { tag: '@PREP4438-PAY' }, async ({ page }) => {
    const s = load();
    const w = s[who()]!;
    await gotoCashierAccount(page, w.hn, w.vn);
    await page.waitForTimeout(5_000);
    const due = await amountDue(page);
    console.log(`  ${w.hn} ยอดต้องชำระ ${due}`);
    const paid = await payAllInCash(page);
    console.log(`  ใบแจ้งหนี้ ${paid.invoiceId} · ใบเสร็จ ${paid.receiptId || '-'} · ${paid.amount}`);
    for (const rx of w.rx) rx.paid = true;
    save(s);
  });

  test('จัดยา + จ่ายยา ทุกใบที่ยังไม่จ่าย', { tag: '@PREP4438-DISP' }, async ({ page }) => {
    const s = load();
    const w = s[who()]!;
    await gotoPharmacy(page);
    for (const rx of w.rx.filter((x) => !x.dispensed)) {
      console.log(`  จ่ายยาใบ ${rx.id} (${rx.drugs.join(' + ')})`);
      await dispenseOne(page, w.hn, rx.id);
      rx.dispensed = true;
      save(s);
    }
  });

  test('ก. สั่ง A + C ทิ้งไว้ใน Order รอยืนยัน', { tag: '@PREP4438-A-PEND' }, async ({ page }) => {
    const s = load();
    const a = s.a!;
    if (a.pending) return console.log('  สั่งไว้แล้ว');
    await openEmr(page, a);
    await orderAndSign(page, PENDING);
    a.pending = true;
    save(s);
  });

  test('ข. AUTO ใหม่ + Visit + สั่ง A ทิ้งไว้', { tag: '@PREP4438-B-NEW' }, async ({ page }) => {
    const s = load();
    if (!s.b?.hn) {
      const patient = newTestPatient('Mc4438');
      await gotoReception(page);
      await page.getByRole('main').waitFor();
      await fillNewPatientForm(page, patient);
      const hn = await saveNewPatient(page);
      const enabled = await expectPatientInfo(page);
      if (enabled) await openNewVisitPanel(page);
      const v = await createVisit(page);
      s.b = { hn, ...v, name: `${patient.firstName} ${patient.familyName}`, rx: [] };
      save(s);
      recordMockPatient('SBH-4438 ข.', patient, { hn, ...v }, 'ผู้ป่วย ข. TC 011 · สั่ง PARACETAMOL 500 ค้าง Order รอยืนยัน · ปิด Visit ท้ายงาน');
      const r = await scheduleWalkInRequest(page, hn);
      console.log(`  ผู้ป่วย ข. HN ${hn} · ${v.vn} · ${v.en} · ลงตาราง ${r.doctor} ${r.slot}`);
    }
    const b = s.b!;
    if (!b.aOrdered) {
      await openEmr(page, b);
      await orderAndSign(page, ['A']);
      b.aOrdered = true;
      save(s);
    }
  });

  test('ข. สั่ง ASPIRIN + สร้างใบยาเฉพาะ ASPIRIN', { tag: '@PREP4438-B-RX' }, async ({ page, context }) => {
    const s = load();
    const b = s.b!;
    if (b.rx.length) return console.log(`  มีใบยาแล้ว ${b.rx[0].id}`);
    await openEmr(page, b);
    await orderAndSign(page, ['ASP']);
    const pharm = await context.newPage();
    const r = await createPrescriptionAt(pharm, b.hn, DRUG.ASP.code, [DRUG.ASP.code]);
    if (r.error) throw new Error(`สร้างใบยา ASPIRIN ไม่สำเร็จ: ${r.error}`);
    b.rx.push({ id: r.prescriptionId!, drugs: ['ASP'] });
    save(s);
    console.log(`  ใบยา ${r.prescriptionId}`);
  });

  test('ค. AUTO ใหม่ + Visit + สั่ง ASPIRIN อย่างเดียว', { tag: '@PREP4438-C-NEW' }, async ({ page }) => {
    const s = load();
    if (!s.c?.hn) {
      const patient = newTestPatient('Mc4438');
      await gotoReception(page);
      await page.getByRole('main').waitFor();
      await fillNewPatientForm(page, patient);
      const hn = await saveNewPatient(page);
      const enabled = await expectPatientInfo(page);
      if (enabled) await openNewVisitPanel(page);
      const v = await createVisit(page);
      s.c = { hn, ...v, name: `${patient.firstName} ${patient.familyName}`, rx: [] };
      save(s);
      recordMockPatient('SBH-4438 ค.', patient, { hn, ...v }, 'ผู้ป่วย ค. TC 011 แบบ b · ใบยา ASPIRIN จ่ายแล้ว + สั่ง PARACETAMOL 500 ค้าง Order รอยืนยัน · ปิด Visit ท้ายงาน');
      const r = await scheduleWalkInRequest(page, hn);
      console.log(`  ผู้ป่วย ค. HN ${hn} · ${v.vn} · ${v.en} · ลงตาราง ${r.doctor} ${r.slot}`);
    }
    const c = s.c!;
    if (!c.pending) {
      await openEmr(page, c);
      await orderAndSign(page, ['ASP']);
      c.pending = true;
      save(s);
    }
  });

  test('ค. สร้างใบยาจาก Order รอยืนยัน (ASPIRIN อย่างเดียว)', { tag: '@PREP4438-C-RX' }, async ({ page }) => {
    const s = load();
    const c = s.c!;
    if (c.rx.length) return console.log(`  มีใบยาแล้ว ${c.rx[0].id}`);
    const r = await createPrescriptionAt(page, c.hn, DRUG.ASP.code);
    if (r.error) throw new Error(`สร้างใบยา ASPIRIN ไม่สำเร็จ: ${r.error}`);
    c.rx.push({ id: r.prescriptionId!, drugs: ['ASP'] });
    save(s);
    console.log(`  ใบยา ${r.prescriptionId} — ตรวจรายการด้วย API ก่อนชำระ`);
  });

  test('ค. สั่ง A ทิ้งไว้ใน Order รอยืนยัน', { tag: '@PREP4438-C-PEND' }, async ({ page }) => {
    const s = load();
    const c = s.c!;
    if (c.aOrdered) return console.log('  สั่งไว้แล้ว');
    await openEmr(page, c);
    await orderAndSign(page, ['A']);
    c.aOrdered = true;
    save(s);
  });

  // 16 ธ.ค.: เติมสต็อก med0000029 ใน HiVentory SBH Dev แล้ว (Lot SBH4438 100 เม็ด · ผู้ใช้สั่ง) → ใบยายา B อย่างเดียวให้ผู้ป่วย ค.
  // (ผู้ป่วย ก. มีใบยา / Order ของคนอื่นค้าง ชำระรวมไม่ได้) · หน้าห้องยาแสดงยา B เป็น [MED0000029] → only ใช้ตัวใหญ่
  test('ค. สั่งยา B ทิ้งไว้ใน Order รอยืนยัน', { tag: '@PREP4438-C-ORDB' }, async ({ page }) => {
    const s = load();
    const c = s.c! as Who & { bOrdered?: boolean };
    if (c.bOrdered) return console.log('  สั่งไว้แล้ว');
    await openEmr(page, c);
    await orderAndSign(page, ['B']);
    c.bOrdered = true;
    save(s);
  });

  test('ค. สร้างใบยาเฉพาะยา B (ยา A คงค้าง)', { tag: '@PREP4438-C-RXB' }, async ({ page }) => {
    const s = load();
    const c = s.c!;
    if (c.rx.some((x) => x.drugs.includes('B'))) return console.log('  มีใบยา B แล้ว');
    const r = await createPrescriptionAt(page, c.hn, 'MED0000029', ['MED0000029']);
    if (r.error) throw new Error(`สร้างใบยา B ไม่สำเร็จ: ${r.error}`);
    c.rx.push({ id: r.prescriptionId!, drugs: ['B'] });
    save(s);
    console.log(`  ใบยา ${r.prescriptionId} — ตรวจรายการด้วย API ก่อนชำระ`);
  });

  // 16 ธ.ค.: TC-006 ต้องมียา A ≥ 2 ใบ + ยา B ≥ 1 ใบในผู้ป่วยเดียวกัน → ผู้ป่วย ค. ได้ใบยา A อีก 2 ใบ แล้วสั่ง A ค้างไว้ให้คลิก
  test('ค. ใบยาเฉพาะยา A 2 ใบ + สั่ง A ค้างไว้', { tag: '@PREP4438-C-A2' }, async ({ page }) => {
    test.setTimeout(1_200_000);
    const s = load();
    const c = s.c! as Who & { aOrdered?: boolean };
    while (c.rx.filter((x) => x.drugs.includes('A')).length < 2) {
      if (!c.aOrdered) {
        await openEmr(page, c);
        await orderAndSign(page, ['A']);
        c.aOrdered = true;
        save(s);
      }
      const r = await createPrescriptionAt(page, c.hn, DRUG.A.code, [DRUG.A.code]);
      if (r.error) throw new Error(`สร้างใบยา A ไม่สำเร็จ: ${r.error}`);
      c.rx.push({ id: r.prescriptionId!, drugs: ['A'] });
      c.aOrdered = false;
      save(s);
      console.log(`  ใบยา ${r.prescriptionId} (A)`);
    }
    if (!c.aOrdered) {
      await openEmr(page, c);
      await orderAndSign(page, ['A']);
      c.aOrdered = true;
      save(s);
      console.log('  สั่ง A ค้างไว้ใน Order รอยืนยันแล้ว');
    }
  });
});
