import type { Locator, Page, Response } from '@playwright/test';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { activityTaskButton, activityTaskRow } from '../helpers/functions/opd-activity';
import type { BugDef } from './bizsim';
import { OPD } from './bizsim-opd';
import { expect } from './fixtures';
import { openCreatePanel } from './station-apt';
import { options } from './station-reg';

// ตัวช่วยหมวด ACT (Activity / หัตถการ 6 ข้อ) ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 3 ธ.ค. 2026 · ผู้ป่วยสำรวจ HN 6905726 ปิด Visit แล้ว)
// - ห้องหัตถการ /cortex/activity/select-location (ชื่อห้องมี "(mock)" — ห้ามใช้ gotoActivityTaskList ที่สร้าง RegExp จากชื่อห้อง)
// - งานที่สั่งจาก OPD ได้ EN หัตถการแล้ว → เช็คอินได้ (หน้าต่าง "เช็คอิน" ประเภทคิว NUH) · หน้ารายการงานยังไม่มีคอลัมน์ชื่อผู้ป่วย
// - ประวัติวัคซีน: POST /cortex-api/patients/<HN>/vaccines 500 "failed to create vaccine history" (กรอกครบทุกช่องก็ไม่ผ่าน)
// - ยาฉีดที่มี Stock ห้องยา OPD (ห้องยาชั้น 1 · loc 2) มีตัวเดียว VINCRISTINE MED0000323 (graphql medicationStockGuidance) — ผู้ใช้เลือกใช้ตัวนี้
// - e-MAR: ขึ้นรายการหลังห้องยาสร้างใบยา (ก่อนจ่าย) · ปุ่ม "เมนู task เวลา HH:mm" → ให้ยา → "บันทึกการให้ยาจริง" → ยืนยันให้ยา
// - Set OR = เมนูขวา (Surgical Request → ปุ่ม Create Surgical Operation) · แอป ห้องผ่าตัด /cortex/operation/schedule

export const ACT_ISSUES = {
  noNameColumn: { title: 'หน้ารายการงานหัตถการ (Activity) ไม่มีคอลัมน์ชื่อผู้ป่วย', module: 'หัตถการ / รายการงานหัตถการ', type: 'Bug', priority: 'High' },
  checkInFail: { title: 'ห้องหัตถการเช็คอินผู้ป่วยไม่ได้', module: 'หัตถการ / เช็คอิน', type: 'Bug', priority: 'High' },
  vaccineSave: { title: 'บันทึกประวัติการฉีดวัคซีนไม่ได้ (500 failed to create vaccine history)', module: 'EMR / ประวัติวัคซีน', type: 'Bug', priority: 'High' },
  vaccineDate: { title: 'ช่องวันที่รับวัคซีนเป็นรูปแบบ ปี/เดือน/วัน (YYYY/MM/DD) ไม่เหมาะกับการใช้งาน', module: 'EMR / ประวัติวัคซีน', type: 'Improvement', priority: 'Medium' },
  vaccineSiteRoute: { title: 'ตำแหน่งที่ฉีด และวิธีการฉีด ไม่มีตัวเลือก ("ไม่มีข้อมูล")', module: 'EMR / ประวัติวัคซีน', type: 'Bug', priority: 'Medium' },
  activityQueueName: { title: 'Visit ของงานหัตถการแสดง "คิวห้อง Echo" ทั้งที่ส่งไปห้องทำแผล', module: 'หัตถการ / EN หัตถการ', type: 'Bug', priority: 'Low' },
  statEmarTime: { title: 'ยา Stat ใน e-MAR ตั้งรอบให้ยาตามความถี่ (ไม่ใช่ทันที)', module: 'e-MAR / ยา Stat', type: 'Bug', priority: 'Medium' },
  apptActivityNotAllowed: { title: 'นัดทำหัตถการแนบ Order ทำแผลไม่ได้ (ErrActivityCategoryAppointmentNotAllowed: category WOUND)', module: 'นัดหมาย / Order สำหรับนัดหมาย', type: 'Bug', priority: 'High' },
  apptPriceEmpty: { title: 'Order สำหรับนัดหมาย ไม่เติมราคาต่อหน่วยของหัตถการ (ช่องบังคับว่าง)', module: 'นัดหมาย / Order สำหรับนัดหมาย', type: 'Bug', priority: 'Medium' },
  apptCartColumns: { title: 'ตะกร้า Order สำหรับนัดหมาย ไม่แสดงหน่วย / ประเภท / ความเร่งด่วน ของหัตถการ', module: 'นัดหมาย / Order สำหรับนัดหมาย', type: 'Bug', priority: 'Low' },
  emarGiveFail: { title: 'e-MAR บันทึกการให้ยาไม่ได้ (ไม่สามารถเปลี่ยน task นี้ได้แล้ว)', module: 'e-MAR / บันทึกการให้ยา', type: 'Bug', priority: 'High' },
  futureProcNoTask: { title: 'Order หัตถการล่วงหน้าที่ผูกนัด ไม่เกิดงานที่ห้องหัตถการเมื่อมาตามนัด', module: 'นัดหมาย / หัตถการ', type: 'Bug', priority: 'High' },
} satisfies Record<string, BugDef>;

export const STAT_INJ = { code: 'MED0000323', name: 'VINCRISTINE SULFATE 2 MG/2 ML INJECTION', qty: '1' };
export const WOUND = { code: 'ACT0004950', name: 'การทำแผลแห้ง / แผลเย็บ', room: 'ห้องทำแผล (mock)', price: '150' };

const main = (page: Page) => page.getByRole('main');

/** ห้องหัตถการ → เลือกห้อง (พิมพ์ค้นแล้วเลือกตามข้อความ) → หน้า task-list */
export async function gotoActivityRoom(page: Page, room = WOUND.room) {
  await page.goto('/cortex/activity/select-location');
  const combo = main(page).getByRole('combobox').first();
  await combo.waitFor({ timeout: 120_000 });
  await combo.click();
  await combo.fill(room.replace(' (mock)', ''));
  await options(page).filter({ hasText: room }).first().click();
  await page.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/\/activity\/task-list/, { timeout: 60_000 });
  await expect(main(page).getByRole('tab', { name: /^รอ Check-in/ })).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
}

/** แท็บของหน้า task-list → แถวของ HN (ไม่มี = undefined) */
export async function activityRowIn(page: Page, hn: string, tab: string, timeout = 30_000): Promise<Locator | undefined> {
  const t = main(page).getByRole('tab', { name: new RegExp(`^${tab}`) });
  const row = activityTaskRow(page, hn);
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    await t.click();
    await page.waitForTimeout(2_500);
    if (await row.isVisible().catch(() => false)) return row;
    await page.reload();
    await expect(t).toBeVisible({ timeout: 60_000 });
  }
  return undefined;
}

export const activityHeaders = async (page: Page): Promise<string[]> =>
  (await main(page).locator('thead th').allInnerTexts()).map((t) => t.trim()).filter(Boolean);

/** เช็คอินงานในห้องหัตถการ (หน้าต่างเช็คอิน → ประเภทคิวตัวแรก → ยืนยัน) → คำตอบ activity-tasks/status */
export async function checkInActivity(page: Page, row: Locator): Promise<{ status: number; body: string }> {
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/activity-tasks/status'), { timeout: 60_000 });
  const button = activityTaskButton(row, 'เช็คอิน');
  await markEvidence(expected(button));
  await snapEvidence(page, 'ก่อนกด — เช็คอิน');
  await button.click();
  const dialog = page.getByRole('dialog', { name: 'เช็คอิน' });
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  const radio = dialog.getByRole('radio');
  if (await radio.count()) await radio.first().check();
  const confirm = dialog.getByRole('button', { name: 'ยืนยัน' });
  await markEvidence(filled(dialog), expected(confirm));
  await snapEvidence(page, 'หน้าต่างเช็คอิน');
  await confirm.click();
  const r: Response = await res;
  return { status: r.status(), body: (await r.text().catch(() => '')).slice(0, 300) };
}

/** ปุ่ม "ทำแล้ว" ของแถวในห้องหัตถการ (ไม่มีหน้าต่างยืนยัน) */
export async function markActivityDone(page: Page, row: Locator): Promise<{ status: number; body: string }> {
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/activity-tasks/status'), { timeout: 60_000 });
  const button = activityTaskButton(row, 'ทำแล้ว');
  await markEvidence(expected(button));
  await snapEvidence(page, 'ก่อนกด — ทำแล้ว');
  await button.click();
  const dialog = page.getByRole('dialog', { name: 'ทำแล้ว' });
  if (await dialog.isVisible({ timeout: 3_000 }).catch(() => false)) await dialog.getByRole('button', { name: /^(ยืนยัน|ตกลง|ทำแล้ว)$/ }).last().click();
  const r = await res;
  return { status: r.status(), body: (await r.text().catch(() => '')).slice(0, 300) };
}

/** แถบ Visit ของ EMR (ประเภท / ห้อง / เวลา) */
export const visitBar = (page: Page): Locator => main(page).locator('[class*="encounter"], [class*="visit"]').filter({ hasText: /^E\d+/ }).first();

// ---------- ประวัติวัคซีน ----------

/** เมนูซ้าย "ประวัติวัคซีน" → ปุ่ม เพิ่มข้อมูลวัคซีน → หน้าต่าง */
export async function openVaccineDialog(page: Page): Promise<Locator> {
  const item = page.getByRole('menuitem').filter({ hasText: /^ประวัติวัคซีน$/ }).first();
  const add = page.getByRole('button', { name: /เพิ่มข้อมูลวัคซีน/ });
  await expect(async () => {
    await item.dispatchEvent('click');
    await expect(add).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 60_000 });
  await page.mouse.move(900, 900);
  await page.waitForTimeout(2_000);
  await add.click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'เพิ่มข้อมูลการให้วัคซีน' });
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  return dialog;
}

/** ตัวเลือกของ select ในหน้าต่างวัคซีน (siteCode / routeCode) — "ไม่มีข้อมูล" = ว่าง */
export async function vaccineSelectOptions(page: Page, dialog: Locator, id: 'siteCode' | 'routeCode'): Promise<{ items: string[]; text: string; select: Locator }> {
  const select = dialog.locator(`#${id}`).locator('xpath=ancestor::*[contains(@class,"ant-select")][1]');
  await dialog.locator(`#${id}`).click({ force: true });
  const dd = page.locator('.ant-select-dropdown:visible').last();
  await expect(dd).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1_500);
  const items = (await dd.locator('.ant-select-item-option').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  return { items, text: (await dd.innerText()).trim(), select };
}

/** กรอกหน้าต่างวัคซีนให้ครบทุกช่องที่กรอกได้ (ตำแหน่ง / วิธีฉีด เลือกตัวแรกถ้ามี) */
export async function fillVaccine(page: Page, dialog: Locator, beDate: string) {
  await dialog.locator('#vaccineName').fill('Influenza (UAT E2E)');
  await dialog.locator('#brandName').fill('VAXIGRIP TETRA');
  await dialog.locator('#lotNo').fill('UAT-LOT-ACT003');
  await dialog.locator('#serialNo').fill('UAT-SN-ACT003');
  await dialog.locator('#expiryDate').click();
  const picker = page.locator('.ant-picker-dropdown:visible').last();
  await picker.locator('.ant-picker-header-next-btn').click();
  await picker.locator('td.ant-picker-cell-in-view').filter({ hasText: /^15$/ }).first().click();
  for (const id of ['siteCode', 'routeCode'] as const) {
    await dialog.locator(`#${id}`).click({ force: true });
    await page.waitForTimeout(1_200);
    const first = page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
    if (await first.isVisible().catch(() => false)) await first.click();
    else await page.keyboard.press('Escape');
  }
  await dialog.locator('#doseAmount').fill('0.5');
  const hospital = dialog.getByPlaceholder('ค้นหารพ.');
  await hospital.click();
  await page.keyboard.type('โรงพยาบาลสระบุรี', { delay: 20 });
  const opt = options(page).filter({ hasText: /^โรงพยาบาลสระบุรี$/ }).first();
  await expect(opt).toBeVisible({ timeout: 20_000 });
  await opt.click();
  await dialog.getByPlaceholder('ระบุผู้ให้วัคซีน').fill('พยาบาล UAT');
  await dialog.locator('#immunizationDate').fill(beDate);
  await dialog.locator('#immunizationTime').click();
  await page.keyboard.type('10:30');
  await page.keyboard.press('Enter');
  await dialog.locator('#note').fill('UAT E2E Station-OPD ACT-003');
}

// ---------- e-MAR ----------

/** ปุ่มเมนูของ task ใน e-MAR (aria-label "เมนู task เวลา HH:mm") */
export const emarTaskMenu = (page: Page): Locator => main(page).getByRole('button', { name: /^เมนู task เวลา / }).first();

/** e-MAR → เมนู task → ให้ยา → หน้าต่าง "บันทึกการให้ยาจริง" (ยังไม่กดยืนยัน) */
export async function openGiveDrug(page: Page): Promise<{ dialog: Locator; time: string }> {
  const menu = emarTaskMenu(page);
  await expect(menu).toBeVisible({ timeout: 30_000 });
  const time = ((await menu.getAttribute('aria-label')) ?? '').replace('เมนู task เวลา ', '');
  await menu.click();
  const give = page.locator('.ant-dropdown:visible .ant-dropdown-menu-item').filter({ hasText: /^ให้ยา$/ });
  await expect(give).toBeVisible({ timeout: 10_000 });
  await markEvidence(expected(give));
  await snapEvidence(page, 'ก่อนกด — เมนู task → ให้ยา');
  await give.click();
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'บันทึกการให้ยาจริง' }).last();
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  return { dialog, time };
}

// ---------- นัดทำหัตถการ + Order ล่วงหน้า (ACT-002) ----------

/** หน้าผู้ป่วย (ไม่มี Visit) → สร้างนัด "นัดทำหัตถการ" วันนี้ → เพิ่ม Order ทำแผลล่วงหน้า (ส่งไปห้องทำแผล) → Submit */
export interface ApptHooks {
  onPriceEmpty?: (item: Locator) => Promise<void>;
  onCart?: (row: Locator) => Promise<void>;
  onError?: (message: string) => Promise<void>;
}

export async function createProcedureAppointment(page: Page, hn: string, ymd: string, hooks: ApptHooks = {}): Promise<{ id: string; time: string; dialogText: string; priceEmpty: boolean }> {
  await openCreatePanel(page, hn, 'นัดทำหัตถการ', ymd);
  const slot = main(page).locator('.ant-radio-wrapper').filter({ hasText: /\d\d:\d\d - \d\d:\d\d/ }).filter({ visible: true });
  if (!(await slot.filter({ has: page.locator('.ant-radio-checked') }).count())) await slot.filter({ hasNot: page.locator('.ant-radio-disabled') }).first().click();
  const picked = slot.filter({ has: page.locator('.ant-radio-checked') }).first();
  const time = ((await picked.innerText()).match(/\d\d:\d\d - \d\d:\d\d/) ?? [''])[0];
  await main(page).getByRole('button', { name: /เพิ่ม Order/ }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Order สำหรับนัดหมาย' });
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  const box = dialog.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
  await box.click();
  await page.keyboard.type(WOUND.code, { delay: 30 });
  await options(page).filter({ hasText: `[${WOUND.code}]` }).first().click({ timeout: 30_000 });
  await page.waitForTimeout(2_500);
  const sendTo = dialog.getByText('ส่งไป', { exact: true });
  if (await sendTo.isVisible().catch(() => false)) {
    const sel = sendTo.locator('xpath=following::*[contains(@class,"ant-select")][1]');
    if (!(await sel.innerText()).includes('ห้องทำแผล')) {
      await sel.click();
      await options(page).filter({ hasText: /ห้องทำแผล/ }).first().click();
    }
  }
  // ราคาต่อหน่วย (บังคับ) — CPOE เติม 150.00 ให้เอง แต่หน้าต่างนี้ว่าง (Prod 3 ธ.ค. 2026) → รอ 10 วิ ยังว่าง = เก็บภาพ แล้วกรอก 150 ตาม CPOE
  const price = dialog.getByText('ราคาต่อหน่วย', { exact: true }).locator('xpath=following::input[1]');
  let priceEmpty = false;
  await expect(price).not.toHaveValue('', { timeout: 10_000 }).catch(() => (priceEmpty = true));
  if (priceEmpty) {
    const item = price.locator('xpath=ancestor::*[contains(@class,"ant-form-item")][1]');
    if (hooks.onPriceEmpty) await hooks.onPriceEmpty(item);
    else {
      await markEvidence(expected(item));
      await snapEvidence(page, 'Order สำหรับนัดหมาย — ราคาต่อหน่วยว่าง');
    }
    await price.fill(WOUND.price);
  }
  const formText = (await dialog.innerText()).replace(/\s+/g, ' ').slice(0, 400);
  await dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
  const row = dialog.getByRole('row').filter({ hasText: WOUND.name }).first();
  await expect(row, 'หัตถการต้องเข้าตะกร้าของนัด').toBeVisible({ timeout: 20_000 });
  if (hooks.onCart) await hooks.onCart(row);
  else {
    await markEvidence(expected(row));
    await snapEvidence(page, 'Order หัตถการสำหรับนัดหมาย');
  }
  await dialog.getByRole('button', { name: /^ยืนยัน$/ }).click();
  await expect(main(page).getByRole('button', { name: /เพิ่ม Order \(1\)/ })).toBeVisible({ timeout: 15_000 });
  await markEvidence(expected(picked), expected(main(page).getByRole('button', { name: /เพิ่ม Order \(1\)/ })));
  await snapEvidence(page, 'ก่อนกด — สร้างนัดทำหัตถการ');
  const created = page.waitForResponse((r) => r.request().method() === 'POST' && (r.request().postData() ?? '').includes('CreatePhysicianAppointment'), { timeout: 90_000 });
  await main(page).getByRole('button', { name: /Submit/ }).filter({ visible: true }).first().click();
  const duplicate = page.getByRole('button', { name: 'ยืนยันทำนัดหมายซ้ำ' });
  if (await duplicate.waitFor({ timeout: 6_000 }).then(() => true, () => false)) await duplicate.click();
  const body = (await (await created).json()) as { data?: { createPhysicianAppointment?: { id: string } }; errors?: { message: string }[] };
  const id = body.data?.createPhysicianAppointment?.id;
  if (!id) {
    const message = body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 200);
    await page.waitForTimeout(1_500);
    await hooks.onError?.(message);
    throw new Error(`สร้างนัดทำหัตถการไม่สำเร็จ: ${message}`);
  }
  return { id, time, dialogText: formText, priceEmpty };
}

// ---------- Set OR (ACT-005) ----------

const orField = (page: Page, label: string): Locator =>
  main(page).getByText(label, { exact: true }).last().locator('xpath=following::*[contains(@class,"ant-select")][1]');

async function pickOr(page: Page, label: string, text: string | RegExp) {
  await orField(page, label).click({ force: true });
  await options(page).filter({ hasText: text }).first().click();
}

/** เมนูขวา Set OR → กรอก Surgical Request (Minor · วันนี้ · 1 ชม. · ห้องผ่าตัด (mock) · Procedure) → Create Surgical Operation */
export async function createSetOr(page: Page, procedure: string): Promise<{ status: number; body: string; form: string }> {
  await page.getByRole('menuitem').filter({ hasText: /^Set OR$/ }).last().dispatchEvent('click');
  await expect(main(page).getByText('Surgical Request', { exact: true }).first()).toBeVisible({ timeout: 60_000 });
  await page.mouse.move(900, 900);
  await page.waitForTimeout(2_000);
  await pickOr(page, 'ประเภทการผ่าตัด', /^Minor$/i);
  const date = main(page).getByText('Date', { exact: true }).last().locator('xpath=following::input[1]');
  await date.click();
  // ปฏิทิน + เวลา (ปุ่ม ตอนนี้ / ตกลง) → พรุ่งนี้ 09:00 (Prod 3 ธ.ค. 2026)
  const pk = page.locator('.ant-picker-dropdown:visible').last();
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric' });
  if (tomorrow === '1') await pk.locator('.ant-picker-header-next-btn').first().click();
  await pk.locator('td.ant-picker-cell-in-view').filter({ hasText: new RegExp(`^${tomorrow}$`) }).first().click();
  const cols = pk.locator('.ant-picker-time-panel-column');
  await cols.nth(0).locator('li').filter({ hasText: /^09$/ }).click();
  await cols.nth(1).locator('li').filter({ hasText: /^00$/ }).click();
  await pk.getByRole('button', { name: 'ตกลง' }).click();
  await expect(date).not.toHaveValue('');
  await pickOr(page, 'OR Location', 'ห้องผ่าตัด (mock)');
  await page.waitForTimeout(1_500);
  await orField(page, 'Operating Room').click({ force: true });
  const room = options(page).first();
  if (await room.isVisible({ timeout: 5_000 }).catch(() => false)) await room.click();
  else await page.keyboard.press('Escape');
  const proc = main(page).getByText('Procedure', { exact: true }).last().locator('xpath=following::textarea[1]');
  await proc.fill(procedure);
  const create = main(page).getByRole('button', { name: /Create Surgical Operation/ });
  await create.scrollIntoViewIfNeeded();
  const form = (await main(page).getByText('Surgical Request', { exact: true }).first().locator('xpath=ancestor::*[.//button[contains(., "Create Surgical Operation")]][1]').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 600);
  await markEvidence(filled(proc), expected(create));
  await snapEvidence(page, 'ก่อนกด — Create Surgical Operation');
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && /surgical|operation|graphql/i.test(r.url()) && /surgical|operation/i.test((r.request().postData() ?? '') + r.url()), { timeout: 60_000 });
  await create.click();
  const r = await res;
  return { status: r.status(), body: (await r.text().catch(() => '')).slice(0, 400), form };
}

export { OPD };
