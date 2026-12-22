import type { Locator, Page, Response } from '@playwright/test';
import { expect } from '@playwright/test';
import { addSelectedDrug, answerOrderAlert, gotoPharmacy, OPD, openCpoe } from '../../mock-data/bizsim-opd';
import { addCoverageFirst, orderAlert } from '../../mock-data/uat-er';
import { expectOk, waitForApi } from './er';

// ขั้นเตรียมข้อมูล OPD ที่ใช้ซ้ำ (แยกจาก mock-data/_prep-4438.spec.ts 16 ธ.ค. 2026 สำหรับ SBH-1180 บน SBH Dev)
// เปิด Visit Walk-in · เปิด CPOE (รูปแบบเดิม) · สั่งยาแบบแยกตัวพิมพ์ของรหัส · ส่งคำสั่ง (ตอบหน้าต่าง "พบยาที่ผู้ป่วยยังใช้ไม่หมด" / Drug Alert) · จ่ายยาทีละใบ · อ่านยอดคงคลัง
// ⚠ SBH Dev มีรหัสยาชนกันต่างตัวพิมพ์ (med0000008 CLINDAVID-300 / MED0000008 YAMONG15 · med0000029 PATBLU / MED0000029 SATMG.SALT) —
//   Playwright hasText แบบ string ไม่สนตัวพิมพ์ → ใช้ RegExp ตรงตัวพิมพ์ (drugCodeRe)

const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
export const drugCodeRe = (code: string) => new RegExp(`\\[${code}\\]`);
export const REASON_DEFAULT = 'ทดสอบ automate';

/** ให้หน้า Order ใช้ "รูปแบบเดิม" (SBH Dev ตั้งต้นเป็น Compact — helper สั่งยาเขียนสำหรับรูปแบบเดิม) · เรียกก่อนเปิดหน้า */
export async function useExistingOrderLayout(page: Page) {
  await page.context().addInitScript(() => {
    try { window.localStorage.setItem('cortex.opd-order-layout.v1', 'existing'); } catch { /* หน้าที่ไม่มี localStorage */ }
  });
}

/** แผงเปิด Visit (เปิดอยู่แล้ว) → คลินิก OPD.clinic Walk-in + สิทธิ → สร้าง → VN / EN */
export async function createWalkInVisit(page: Page, coverage = 'H01 - เงินสด'): Promise<{ vn: string; en: string }> {
  const main = page.getByRole('main');
  const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
  await clinicBox.fill('อายุรกรรมโรคทั่วไป');
  await options(page).filter({ hasText: OPD.clinic }).first().click();
  const wrow = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: OPD.clinic }).first();
  await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${OPD.clinic}`).toBeVisible({ timeout: 30_000 });
  await addCoverageFirst(page, coverage);
  const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
  const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
  const v = body.data?.createVisit;
  const vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
  const en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
  if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  return { vn, en };
}

/** EMR ของ Visit → แท็บ คำสั่งการรักษา */
export async function openEmrCpoe(page: Page, w: { hn: string; vn: string; en: string }) {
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

/** ค้นยาด้วยรหัสแล้วเลือกตัวที่รหัสตรงตัวพิมพ์ → ฟอร์มรายละเอียดการสั่งยาเปิด */
export async function selectDrugExact(page: Page, code: string) {
  const main = page.getByRole('main');
  const box = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  await box.scrollIntoViewIfNeeded();
  await box.click();
  await box.fill(code);
  const opt = options(page).filter({ hasText: drugCodeRe(code) }).filter({ hasNotText: 'แพ็กเกจ' }).first();
  await expect(opt, `ผลค้นยา ${code} ต้องมีตัวเลือกที่รหัสตรงตัวพิมพ์`).toBeVisible({ timeout: 30_000 });
  await opt.click();
  await main.getByRole('spinbutton', { name: /จำนวนที่จ่าย/ }).waitFor({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  await main.getByText('ประเภทการใช้', { exact: true }).click();
}

export const cartRowsOf = (page: Page, code: string) => page.getByRole('main').getByRole('row').filter({ hasText: drugCodeRe(code) });
/** แถวในตะกร้าที่ "ยังไม่ส่ง" (ชื่อช่องขึ้นต้นด้วยสถานะ) */
export const unsentRowsOf = (page: Page, code: string) => page.getByRole('main').getByRole('cell', { name: new RegExp(`^ยังไม่ส่ง ยา \\[${code}\\]`) });

/** เพิ่มยาลงตะกร้าทีละตัว (ตอบ Drug Alert ด้วยเหตุผล) — ไม่ส่งคำสั่ง */
export async function addDrugsToCart(page: Page, drugs: { code: string; qty: string }[], reason = REASON_DEFAULT) {
  for (const d of drugs) {
    if (await unsentRowsOf(page, d.code).count()) {
      console.log(`    ${d.code} อยู่ในตะกร้าแล้ว (ยังไม่ส่ง) — ไม่เพิ่มซ้ำ`);
      continue;
    }
    const before = await cartRowsOf(page, d.code).count();
    await selectDrugExact(page, d.code);
    try {
      const r = await addSelectedDrug(page, d.code, d.qty);
      if (r.alert) console.log(`    Drug Alert ${d.code}: ${(await answerOrderAlert(page, reason)).text.slice(0, 160)}`);
    } catch (e) {
      console.log(`    เพิ่ม ${d.code} แถวยังไม่ขึ้นใน 30 วินาที — รอต่อ`);
      await expect.poll(() => cartRowsOf(page, d.code).count(), { timeout: 60_000, message: `เพิ่ม ${d.code} ลงตะกร้าไม่สำเร็จ: ${String(e).slice(0, 200)}` }).toBeGreaterThan(before);
    }
    await page.mouse.move(400, 600);
    await page.waitForTimeout(1_500);
  }
}

/**
 * ส่งคำสั่ง — ตอบหน้าต่าง "พบยาที่ผู้ป่วยยังใช้ไม่หมด" (ยืนยันสั่งต่อ) และ Drug Alert · จบเมื่อ SignOPDOrders ตอบ accepted
 * คืนข้อความหน้าต่างที่เจอระหว่างทาง (ใช้เป็นหลักฐาน / แยกจากแจ้งเตือนของการ์ด)
 */
export async function signAllOrders(page: Page, reason = REASON_DEFAULT, opts: { allowFail?: boolean; timeout?: number } = {}): Promise<{ dialogs: string[]; accepted: boolean; error: string }> {
  const main = page.getByRole('main');
  let accepted = false;
  let lastError = '';
  let lastResponseAt = 0;
  const dialogs: string[] = [];
  const onResp = async (r: Response) => {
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
    // SBH-1183 / SBH-4573 (SBH Dev 21 ธ.ค. 2026): ยาที่ติด flag จ2 → "แจ้งเตือนการสั่งยา · มีรายการสั่งยาที่ต้องการใช้เอกสารประกอบ…" ปุ่ม ย้อนกลับ / ดำเนินการต่อ
    const docAlert = page.locator('.ant-modal:visible').filter({ hasText: 'ต้องการใช้เอกสารประกอบการสั่งยา' });
    const press = () => send.evaluate((el) => (el as HTMLElement).click());
    await page.mouse.move(400, 600);
    await press();
    let clicks = 1;
    const until = Date.now() + (opts.timeout ?? 150_000);
    while (!accepted && Date.now() < until) {
      if (await remaining.isVisible().catch(() => false)) {
        dialogs.push((await remaining.innerText()).replace(/\s+/g, ' ').slice(0, 300));
        await remaining.getByRole('button', { name: 'ยืนยันสั่งต่อ' }).click();
        await page.waitForTimeout(2_000);
        continue;
      }
      if (await docAlert.isVisible().catch(() => false)) {
        dialogs.push((await docAlert.innerText()).replace(/\s+/g, ' ').slice(0, 300));
        await docAlert.getByRole('button', { name: 'ดำเนินการต่อ' }).click();
        await page.waitForTimeout(2_000);
        continue;
      }
      const alert = orderAlert(page);
      if (await alert.isVisible().catch(() => false)) {
        dialogs.push((await alert.innerText()).replace(/\s+/g, ' ').slice(0, 300));
        for (const box of await alert.getByRole('textbox').all()) await box.fill(reason);
        await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
        await page.waitForTimeout(2_000);
        continue;
      }
      if (lastError && Date.now() - lastResponseAt > 6_000 && clicks < 3 && (await send.isEnabled().catch(() => false))) {
        console.log(`    ส่งคำสั่งได้ "${lastError}" — กดส่งใหม่`);
        lastError = '';
        await press();
        clicks++;
      }
      await page.waitForTimeout(500);
    }
    if (!opts.allowFail) expect(accepted, `ส่งคำสั่งไม่สำเร็จ: ${lastError}`).toBe(true);
  } finally {
    page.off('response', onResp);
  }
  await page.waitForTimeout(3_000);
  return { dialogs, accepted, error: lastError };
}

/** ห้องยา › แถวใบยาของ HN นี้ (เลขใบยา 5 หลักท้ายอยู่ช่องแยก) */
async function rxRow(page: Page, hn: string, rxId: string): Promise<Locator> {
  const main = page.getByRole('main');
  const search = main.getByPlaceholder('ค้นหา VN, HN');
  if (await search.waitFor({ timeout: 30_000 }).then(() => true, () => false)) {
    await search.fill(hn);
    await search.press('Enter');
    await page.waitForTimeout(3_000);
  }
  const short = rxId.split('-').pop() ?? rxId;
  return main.getByRole('row').filter({ hasText: `HN ${hn}` }).filter({ has: page.getByRole('cell', { name: short, exact: true }) }).first();
}

/** จัดยา → ยืนยันรอจ่าย → (เรียกคิว) → จ่ายยา ของใบยาเดียว (ต้องชำระเงินก่อนขั้นจ่ายยา) */
export async function dispenseRx(page: Page, hn: string, rxId: string) {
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

/** ยอดคงคลังของยาในคลังของห้องยา (ค่าเดียวกับ "คงเหลือ N" ใต้จำนวนที่จ่าย) — `authorization` จาก trackAuthorization */
export async function availableStock(page: Page, authorization: string, productCode: string, pharmacyLocationId = 2): Promise<number | null> {
  const query = 'query Q($input: PrescriptionItemWarehouseOptionsInput!){ prescriptionItemWarehouseOptions(input:$input){ inRoom { availableQuantity } } }';
  const r = await page.request.post('/cortex-api/graphql', { headers: { authorization, 'content-type': 'application/json' }, data: { query, variables: { input: { pharmacyLocationId, productCode } } } });
  const j = (await r.json()) as { data?: { prescriptionItemWarehouseOptions?: { inRoom?: { availableQuantity: number | null }[] } } };
  return j.data?.prescriptionItemWarehouseOptions?.inRoom?.[0]?.availableQuantity ?? null;
}

/**
 * หน้าต่าง "จัดการการเติมยา (Refill)" ของทั้งตะกร้า — ตั้งระยะเวลาต่อรอบ + เพิ่ม N รอบ แล้วกรอกจำนวนต่อรอบของยาแต่ละตัว (แผนใช้คอลัมน์รอบร่วมกัน · ใส่ 0 รอบที่ไม่เติม)
 * `rounds[name]` = จำนวนต่อรอบเรียงตามรอบ (ชื่อยาตามที่แสดงในหน้าต่าง)
 */
export async function planRefillRounds(page: Page, everyDays: string, rounds: Record<string, string[]>): Promise<string> {
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^refill \(\d+\)$/ }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'จัดการการเติมยา' }).last();
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await dialog.getByRole('spinbutton', { name: 'ระบุ' }).fill(everyDays);
  const n = Math.max(...Object.values(rounds).map((r) => r.length));
  const add = dialog.getByRole('button', { name: /เพิ่มครั้ง/ }).first();
  for (let i = 0; i < n; i++) {
    await add.click();
    await page.waitForTimeout(700);
  }
  for (const [name, qty] of Object.entries(rounds)) {
    const row = dialog.locator('tbody tr').filter({ hasText: name }).first();
    const inputs = row.locator('input:not([disabled])');
    await expect(inputs, `แถว ${name} ในหน้าต่าง Refill ต้องมีช่องรอบ ${n} ช่อง`).toHaveCount(n);
    for (const [i, q] of qty.entries()) {
      await inputs.nth(i).fill(q);
      await page.keyboard.press('Tab');
      await page.waitForTimeout(400);
    }
  }
  const text = (await dialog.innerText()).replace(/\s+/g, ' ');
  const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateMedicationRefills/.test(r.request().postData() ?? ''), { timeout: 30_000 });
  await dialog.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  const body = (await (await created).json()) as { data?: { createMedicationRefills?: { accepted?: boolean } }; errors?: { message: string }[] };
  expect(body.data?.createMedicationRefills?.accepted, `บันทึกแผน Refill ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBe(true);
  await expect(dialog).toBeHidden({ timeout: 20_000 });
  return text;
}
