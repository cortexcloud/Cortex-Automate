import { expect, type Locator, type Page } from '@playwright/test';
import { confirmOpenErVisit, dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from './er';
import { graphqlMutation } from './er-disposition';
import { addNurseNoteButton, chooseRecordType, fillNurseNote, NURSE_FOCUS_NOTE, nurseNoteDialog, openNursingRecords, saveNurseNote, type NurseNoteInput } from './er-nursing-records';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from './er-triage';
import { gotoActivityTaskList, runActivityTaskAction } from './opd-activity';
import { newTestPatient } from './test-data';
import { COVERAGE_UC, confirmOrderAlert, orderAlert, recordDrugAllergy, recordMockPatient, submitOrders } from '../../mock-data/uat-er';
import { addMedicineToCart, careMenu, gotoVisit, options, pick, VITALS_NORMAL } from '../../mock-data/uat-play';
import { registerUnidentifiedFull } from '../../mock-data/uat-tor';

// SBH-3932 เตรียมข้อมูลให้ผู้ป่วย "HN รอง" (Visit ER เปิดอยู่) ก่อนเชื่อมโยงเข้า HN หลัก — dev-x · บัญชี Super_User (session ปกติของ project chrome)
// ทุกฟังก์ชันเปิดหน้า Visit เอง (gotoVisit) แล้วคืน object ที่บอกว่าบันทึกอะไร (ไว้ตรวจใน HN หลักหลังเชื่อมโยง)
// ทดลองจริงบน dev-x 16 พ.ย. 2026 (HN 6933076) — API ที่ใช้อ่านย้อนหลังแต่ละชนิดเขียนไว้ที่หัวฟังก์ชัน (`includeLinkedHns` = query รองรับดูข้อมูล HN ที่เชื่อมโยง)

const main = (page: Page) => page.getByRole('main');
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bangkokDate = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(d);
const noticeText = (page: Page) => page.locator('.ant-message-notice:visible, .ant-notification-notice:visible');

/** เมนูซ้าย "ข้อมูลและเวชระเบียนผู้ป่วย" ตามชื่อเต็ม (ชื่อบางเมนูมีชื่อไอคอนนำหน้าใน accessible name) → กดซ้ำจน `ready` ขึ้น */
async function leftMenu(page: Page, name: string, ready: Locator) {
  const item = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' }).getByRole('menuitem').filter({ hasText: new RegExp(`^${escapeRe(name)}$`) }).first();
  await expect(async () => {
    await item.click({ force: true });
    await expect(ready).toBeVisible({ timeout: 8_000 });
  }, `เปิดเมนูซ้าย ${name}`).toPass({ timeout: 60_000 });
  await page.mouse.move(700, 700);
}

/** เปิด One Day Order ของ Visit (หน้า Visit ต้องเปิดอยู่) */
async function openOneDayOrder(page: Page) {
  await careMenu(page, 'One Day Order', main(page).getByRole('heading', { name: 'Order', exact: true }));
  await expect(page.getByRole('combobox', { name: /ค้นหา ยา/ })).toBeVisible();
}

export interface OrderItemInfo {
  code: string;
  label: string;
  orderType: string;
}

/** ค้นรายการใน One Day Order ตามรหัส แล้วอ่านชื่อจาก graphql SearchOrderItems (ตัวเลือก Lab ไม่แสดงรหัสแล้ว — dev-x 16 พ.ย.) */
async function searchOrderItem(page: Page, code: string): Promise<OrderItemInfo & { raw: Record<string, unknown> }> {
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  const found = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /query SearchOrderItems/.test(r.request().postData() ?? '') && (r.request().postData() ?? '').includes(code), { timeout: 15_000 });
  found.catch(() => undefined);
  await search.fill(code);
  const res = await found.catch(() => undefined);
  if (!res) {
    // ไม่เห็น SearchOrderItems (dev-x 16 พ.ย.: บางรอบตัวเลือกขึ้นโดยไม่มีคำขอใหม่ให้ดัก) → ใช้ตัวเลือกแรกบนจอ (ค้นด้วยรหัสได้รายการเดียว)
    const first = options(page).first();
    await expect(first, `ค้น ${code} ใน One Day Order ต้องมีตัวเลือก`).toBeVisible({ timeout: 20_000 });
    const label = norm((await first.innerText()).split('\n')[0]).replace(/^\[[^\]]+\]\s*/, '');
    console.log(`    ค้น ${code}: ไม่เห็น SearchOrderItems → ใช้ตัวเลือกแรก "${label}"`);
    return { code, label, orderType: '', raw: {} };
  }
  const items = ((await res.json()) as { data: { searchOrderItems: { data: { value: string; label: string; orderType: string }[] } } }).data.searchOrderItems.data;
  const item = items.find((i) => i.value === code);
  if (!item) throw new Error(`ค้น ${code} ใน One Day Order ไม่เจอ (ได้ ${items.map((i) => i.value).join(', ') || 'ว่าง'})`);
  return { code, label: item.label, orderType: item.orderType, raw: item as unknown as Record<string, unknown> };
}

/**
 * One Day Order (เปิดอยู่): ค้นตามรหัส → เลือกตัวเลือกตามชื่อจาก API → (beforeAdd) → เพิ่มลงตะกร้า (กดซ้ำจนเห็น UpsertOpdOrder) — ยังไม่ส่งคำสั่ง
 * ใช้กับ Lab / Imaging / หัตถการ (ยาใช้ addMedicineToCart เพราะต้องกรอกขนาดยา)
 */
export async function addOrderItem(page: Page, code: string, beforeAdd?: () => Promise<void>): Promise<OrderItemInfo> {
  const item = await searchOrderItem(page, code);
  await options(page).filter({ hasText: item.label }).first().click();
  await page.waitForTimeout(1_000);
  if (beforeAdd) await beforeAdd();
  const rows = main(page).getByRole('row').filter({ hasText: item.label });
  const before = await rows.count();
  let rejected = '';
  await expect(async () => {
    // รอบก่อนกดแล้วสำเร็จแต่ตอบช้าเกิน 8 วิ → แถวขึ้นแล้ว ไม่กดซ้ำ (กันรายการซ้อน)
    if ((await rows.count()) > before) return;
    const upserted = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /mutation UpsertOpdOrder/.test(r.request().postData() ?? ''), { timeout: 8_000 });
    upserted.catch(() => undefined);
    await page.getByRole('button', { name: 'plus เพิ่มลงตะกร้า' }).click({ timeout: 5_000 });
    const res = await upserted;
    await expectOk(res, `เพิ่ม ${code} ลงตะกร้า`);
    // graphql ตอบ 200 แต่มี errors ได้ (dev-x 30 พ.ย. 2026: หัตถการ priority "elective") → จดไว้แจ้งแทนการรอแถวจนหมดเวลา
    rejected = ((await res.json().catch(() => ({}))) as { errors?: { message: string }[] }).errors?.map((e) => e.message).join(' · ') ?? '';
  }, `กดเพิ่ม ${code} ลงตะกร้าแล้วต้องมีการบันทึกรายการ`).toPass({ timeout: 60_000 });
  if (rejected) throw new Error(`เพิ่ม ${code} ลงตะกร้าไม่สำเร็จ: ${rejected}`);
  await orderAlert(page).waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined);
  if (await orderAlert(page).isVisible()) await confirmOrderAlert(page);
  await expect(main(page).getByRole('row').filter({ hasText: item.label }).first(), `${code} ต้องขึ้นในตะกร้า`).toBeVisible({ timeout: 20_000 });
  return { code, label: item.label, orderType: item.orderType };
}

// ───────────────────────── ผู้ป่วยทดลอง ─────────────────────────

/** ลงทะเบียนผู้ป่วยระบุตัวตนไม่ได้ AUTO + เปิด Visit ER (สิทธิ UC) + คัดกรอง ESI 3 — dev-x เท่านั้น (R10 / R11) */
export async function createUnidentifiedErPatient(page: Page, label = 'XDEV3932'): Promise<ErVisit & { name: string }> {
  await gotoErDashboard(page);
  const patient = newTestPatient(label);
  const { hn, dialog } = await registerUnidentifiedFull(page, patient, '35');
  const opened = await confirmOpenErVisit(page, dialog, COVERAGE_UC);
  const visit: ErVisit = { hn, vn: opened.vn, en: opened.en };
  recordMockPatient(`SBH-3932 dev data ${label}`, { ...patient, citizenId: '-' }, visit, 'HN รอง (ไม่ระบุตัวตน) · Visit ER · ทดลอง helper sbh3932-data');
  await dismissToast(page, 'สร้าง Visit สำเร็จ');
  await gotoVisit(page, visit);
  await triageEr(page, visit);
  return { ...visit, name: `${patient.firstName} ${patient.familyName}` };
}

/** คัดกรอง ER ESI 3 (ก๊อปจาก `triage()` ใน tests/modules/er/SBH-3932-prep.spec.ts) — ต้องอยู่หน้า Visit ที่ยังไม่คัดกรอง */
export async function triageEr(page: Page, visit: ErVisit) {
  const panel = erTriagePanel(page);
  await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first(), 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toBeVisible({ timeout: 90_000 });
  await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(3_000);
  const locked = main(page).getByText('ร่างถูกแก้ไขจากที่อื่น', { exact: false });
  for (let i = 0; i < 3 && (await locked.isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).click();
    await page.waitForTimeout(5_000);
  }
  const zones = panel.locator('[class*="er-triage-zone-options"] button');
  await expect(zones.first(), 'ฟอร์มคัดกรองต้องมีตัวเลือกโซน').toBeVisible({ timeout: 20_000 });
  if (!(await zones.and(page.locator('[aria-pressed="true"]')).count())) {
    const zone = zones.filter({ hasText: 'แนะนำ' }).first();
    await zone.scrollIntoViewIfNeeded();
    await zone.click();
  }
  await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
  await expect(main(page).getByText('Clinical Summary', { exact: true }), 'บันทึกคัดกรองแล้วต้องไปหน้า Overview').toBeVisible({ timeout: 90_000 });
  await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ');
}

// ───────────────────────── 1. ข้อควรระวัง (Flag) ─────────────────────────

export interface FlagSaved {
  id: number;
  /** ชื่อหมวดหมู่ที่เลือกบนจอ (Administrative / User) */
  category: string;
  /** categoryCode ที่บันทึก (admin / …) */
  categoryCode: string;
  detail: string;
  priority: string;
}

/**
 * เมนูซ้าย "ข้อควรระวัง" → `+ เพิ่ม Flag` → แผงขวา "สร้างข้อควรระวัง" (form หัว Flag): หมวดหมู่ (Administrative / User) · * รายละเอียด · ติ๊ก High Priority → บันทึก
 * → แจ้งเตือน "สร้าง Flag สำเร็จแล้ว" · แถบหัวผู้ป่วยแสดงข้อความ Flag
 * อ่านย้อนหลัง: `GET /generated-emr-api/flags?filter[hn][equals]=<HN>` → data[] {id, categoryCode, name.th.name, priority:"high"}
 */
export async function addHighAlertFlag(page: Page, visit: ErVisit, opts: { detail?: string; category?: RegExp } = {}): Promise<FlagSaved> {
  const detail = opts.detail ?? `AUTO-3932 High Alert ${bangkokDate()} ${new Date().toTimeString().slice(0, 5)}`;
  await gotoVisit(page, visit);
  const add = main(page).getByRole('button', { name: /เพิ่ม Flag/ });
  await leftMenu(page, 'ข้อควรระวัง', add);
  const form = main(page).locator('form').filter({ has: page.getByRole('heading', { name: 'Flag', exact: true }) });
  await expect(async () => {
    await add.click();
    await expect(form).toBeVisible({ timeout: 8_000 });
  }, 'กด + เพิ่ม Flag แล้วต้องเปิดฟอร์ม Flag').toPass({ timeout: 40_000 });
  // combobox หมวดหมู่ถูกข้อความค่าที่เลือกบัง → คลิกกรอบ select
  await form.locator('.ant-select').filter({ has: page.locator('#category') }).click();
  const preferred = opts.category ? options(page).filter({ hasText: opts.category }).first() : options(page).first();
  await expect(options(page).first()).toBeVisible();
  const choice = (await preferred.count()) ? preferred : options(page).first();
  const category = norm(await choice.innerText());
  await pick(choice);
  await form.getByRole('textbox', { name: '* รายละเอียด' }).fill(detail);
  await form.getByRole('checkbox', { name: 'High Priority' }).check();
  const refreshed = page.waitForResponse((r) => r.request().method() === 'GET' && r.url().includes(`/generated-emr-api/flags?filter[hn][equals]=${visit.hn}`), { timeout: 30_000 });
  refreshed.catch(() => undefined);
  await form.getByRole('button', { name: 'บันทึก' }).click();
  await expect(noticeText(page).filter({ hasText: 'สร้าง Flag สำเร็จแล้ว' }).first(), 'บันทึก Flag แล้วต้องแจ้ง "สร้าง Flag สำเร็จแล้ว"').toBeVisible({ timeout: 20_000 });
  const list = ((await (await refreshed).json()) as { data: { id: number; categoryCode: string; priority: string; name: { th?: { name?: string } } }[] }).data;
  const saved = list.find((f) => f.name.th?.name === detail);
  if (!saved) throw new Error(`ไม่พบ Flag "${detail}" ใน flags ของ HN ${visit.hn}`);
  expect(saved.priority, 'Flag ต้องเป็น High Priority').toBe('high');
  return { id: saved.id, category, categoryCode: saved.categoryCode, detail, priority: saved.priority };
}

// ───────────────────────── 2. ประวัติทางการแพทย์ ─────────────────────────

export interface MedicalHistorySaved {
  surgery: { name: string; note: string; id?: string };
  /** โรคประจำตัว (Underlying Disease) — ไม่ใส่ underlying = ไม่บันทึก */
  underlyingDisease?: string;
}

/**
 * เมนูซ้าย "ประวัติทางการแพทย์" → `เพิ่มประวัติการผ่าตัด` → หน้าต่าง: ชื่อการผ่าตัด (ค้น graphql SearchPatientSurgicalHistoryActivityOperations — คำว่า "Ablation") · Note → บันทึก
 * (`mutation CreatePatientSurgicalHistory`) + ส่วน "Underlying Disease" ค้น ICD10 (I10) → เลือกแล้วบันทึกทันที (`mutation UpsertUnderlyingDisease`)
 * อ่านย้อนหลัง: graphql `PatientSurgicalHistory {hn, includeInactive, includeLinkedHns}` · `GetUnderlyingDisease {hn, includeLinkedHns}`
 */
export async function addSurgicalHistory(page: Page, visit: ErVisit, opts: { surgery?: string; note?: string; underlying?: string | false } = {}): Promise<MedicalHistorySaved> {
  const surgerySearch = opts.surgery ?? 'Ablation';
  const note = opts.note ?? 'AUTO-3932 ประวัติผ่าตัด';
  await gotoVisit(page, visit);
  const addSurgery = main(page).getByRole('button', { name: 'เพิ่มประวัติการผ่าตัด' });
  await leftMenu(page, 'ประวัติทางการแพทย์', addSurgery);
  await addSurgery.click();
  const dialog = page.getByRole('dialog', { name: 'เพิ่มประวัติการผ่าตัด' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox', { name: 'ชื่อการผ่าตัด' }).fill(surgerySearch);
  const option = options(page).filter({ hasText: new RegExp(`^${escapeRe(surgerySearch)}$`, 'i') }).first();
  await expect(options(page).first(), `ค้นชื่อการผ่าตัด "${surgerySearch}" ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  const chosen = (await option.count()) ? option : options(page).first();
  const surgeryName = norm(await chosen.innerText());
  await pick(chosen);
  await dialog.getByRole('textbox', { name: 'Note' }).fill(note);
  const created = graphqlMutation(page, 'CreatePatientSurgicalHistory', 30_000);
  await dialog.getByRole('button', { name: 'บันทึก' }).click();
  const body = (await (await created).json()) as { data?: { createPatientSurgicalHistory?: { id?: string } }; errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(`บันทึกประวัติผ่าตัดไม่สำเร็จ: ${body.errors.map((e) => e.message).join(' · ')}`);
  await expect(dialog).toBeHidden();
  const result: MedicalHistorySaved = { surgery: { name: surgeryName, note, id: body.data?.createPatientSurgicalHistory?.id } };

  if (opts.underlying !== false) {
    const icd = opts.underlying ?? 'I10';
    const section = main(page).getByRole('heading', { name: 'Underlying Disease', level: 3 }).locator('xpath=ancestor::div[.//table][1]');
    await section.getByRole('combobox').first().click();
    await page.keyboard.type(icd, { delay: 60 });
    const icdOption = options(page).filter({ hasText: new RegExp(`^${escapeRe(icd)} - `) }).first();
    await expect(icdOption, `ค้นโรคประจำตัว ${icd} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
    result.underlyingDisease = norm(await icdOption.innerText());
    const upserted = graphqlMutation(page, 'UpsertUnderlyingDisease', 30_000);
    await pick(icdOption);
    const res = (await (await upserted).json()) as { errors?: { message: string }[] };
    if (res.errors?.length) throw new Error(`บันทึกโรคประจำตัวไม่สำเร็จ: ${res.errors.map((e) => e.message).join(' · ')}`);
  }
  return result;
}

// ───────────────────────── 3. วัคซีน ─────────────────────────

export interface VaccineSaved {
  vaccineName: string;
  site: string;
  route: string;
  doseMl: string;
  /** วันที่รับวัคซีนที่กรอก (พ.ศ. YYYY/MM/DD) */
  date: string;
  time: string;
  note: string;
  compositionUid: string;
}

/**
 * เมนูซ้าย "ประวัติวัคซีน" → `+ เพิ่มข้อมูลวัคซีน` → หน้าต่าง "เพิ่มข้อมูลการให้วัคซีน": ชื่อวัคซีน (ค้น graphql SearchVaccineMeds — dev-x มีตัวเดียว "vaccine IPV (นักเรียน) Inj_ก")
 * · ตำแหน่งที่ฉีด · ปริมาณ (mL) · วิธีการฉีด · วันที่รับวัคซีน (พ.ศ.) · เวลา · note → บันทึก → `POST /cortex-api/patients/<HN>/vaccines` 201 {compositionUid} · แจ้ง "เพิ่มประวัติวัคซีนสำเร็จ"
 * (ส่งเฉพาะชื่อวัคซีนได้ 422 — กรอกตำแหน่ง / วิธี / วันที่ / เวลาแล้วผ่าน)
 * อ่านย้อนหลัง: `GET /cortex-api/patients/<HN>/vaccines`
 */
export async function addVaccine(page: Page, visit: ErVisit, opts: { search?: string; note?: string } = {}): Promise<VaccineSaved> {
  const note = opts.note ?? 'AUTO-3932 วัคซีน';
  await gotoVisit(page, visit);
  const add = main(page).getByRole('button', { name: /เพิ่มข้อมูลวัคซีน/ });
  await leftMenu(page, 'ประวัติวัคซีน', add);
  await add.click();
  const dialog = page.getByRole('dialog', { name: 'เพิ่มข้อมูลการให้วัคซีน' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox', { name: 'ชื่อวัคซีน' }).fill(opts.search ?? 'vac');
  const vaccineOption = page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
  let vaccineName = opts.search ?? 'vac';
  // SBH Prod 15 ธ.ค. 2026: ชื่อวัคซีนเป็นช่องพิมพ์เอง ไม่มีรายการให้เลือก (หมวด ACT ก็พิมพ์เอง) → ใช้ข้อความที่พิมพ์
  if (await vaccineOption.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false)) {
    vaccineName = norm(await vaccineOption.innerText());
    await vaccineOption.click();
  } else {
    await dialog.getByText('ยี่ห้อ/แบรนด์', { exact: true }).click();
  }
  const select = (label: string) => dialog.locator('.ant-select').filter({ has: page.getByRole('combobox', { name: label }) });
  await select('ตำแหน่งที่ฉีด').click();
  const siteOption = options(page).filter({ hasText: 'ต้นแขนซ้าย' }).first();
  await expect(options(page).first()).toBeVisible();
  const site = norm(await ((await siteOption.count()) ? siteOption : options(page).first()).innerText());
  await pick((await siteOption.count()) ? siteOption : options(page).first());
  await select('วิธีการฉีด').click();
  const imOption = options(page).filter({ hasText: /\(IM\)/ }).first();
  await expect(options(page).first()).toBeVisible();
  const route = norm(await ((await imOption.count()) ? imOption : options(page).first()).innerText());
  await pick((await imOption.count()) ? imOption : options(page).first());
  const doseMl = '0.5';
  await dialog.getByRole('spinbutton', { name: 'ปริมาณที่ฉีด' }).fill(doseMl);
  const [y, m, d] = bangkokDate().split('-');
  const date = `${Number(y) + 543}/${m}/${d}`;
  await dialog.getByRole('textbox', { name: 'วันที่รับวัคซีน' }).fill(date);
  const timeBox = dialog.getByRole('textbox', { name: 'เวลาที่รับวัคซีน' });
  await timeBox.click();
  await page.locator('.ant-picker-dropdown:visible .ant-picker-now-btn').click({ timeout: 5_000 }).catch(() => undefined);
  await page.locator('.ant-picker-dropdown:visible .ant-picker-ok button').click({ timeout: 2_000 }).catch(() => undefined);
  if (!(await timeBox.inputValue())) {
    await timeBox.fill(new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }));
    await page.keyboard.press('Enter');
  }
  const time = await timeBox.inputValue();
  await dialog.getByRole('textbox', { name: 'note' }).fill(note);
  const created = page.waitForResponse((r) => r.request().method() === 'POST' && new RegExp(`/patients/${visit.hn}/vaccines$`).test(r.url()), { timeout: 30_000 });
  await dialog.getByRole('button', { name: 'บันทึก' }).click();
  const res = await created;
  const text = await res.text();
  expect(res.status(), `บันทึกวัคซีน ${res.status()} ${text.slice(0, 200)}`).toBeLessThan(300);
  await expect(dialog).toBeHidden();
  return { vaccineName, site, route, doseMl, date, time, note, compositionUid: (JSON.parse(text) as { compositionUid: string }).compositionUid };
}

// ───────────────────────── 4. นัดหมาย ─────────────────────────

export interface AppointmentSaved {
  appointmentId: string;
  /** วันนัด YYYY-MM-DD (ค.ศ.) */
  date: string;
  slot: string;
  serviceType: string;
  clinic: string;
  doctor: string;
  note: string;
}

/** วันทำการถัดไป (ข้ามเสาร์-อาทิตย์ · ไม่รู้วันหยุดนักขัตฤกษ์) และจำนวนวันจากวันนี้ */
function nextBusinessDay(): { iso: string; days: number } {
  const d = new Date();
  let days = 0;
  do {
    d.setDate(d.getDate() + 1);
    days++;
  } while ([0, 6].includes(d.getDay()));
  return { iso: bangkokDate(d), days };
}

/**
 * เมนูขวา "สร้างนัดหมาย" → คลินิก / แพทย์ตั้งต้นของ Visit (ER - ห้องตรวจแผนกฉุกเฉิน · ผู้ล็อกอิน) · * ประเภทบริการ "ติดตามอาการ"
 * · ระยะเวลา (`input[name="duration"]`) = จำนวนวันถึงวันทำการถัดไป + หน่วย "วัน" → ปฏิทินเลือกวันนั้น · ช่วงเวลา 09:00 (ไม่ว่างใช้ช่วงแรก) · Note & Remark → Submit
 * → `mutation CreatePhysicianAppointment` (`input.fromEN` = EN ของ Visit) · มีนัดวันเดียวกัน → "ยืนยันทำนัดหมายซ้ำ"
 * อ่านย้อนหลัง: graphql `PhysicianAppointments {filter:{patientHn, includeLinkedHns:true}}` (เมนูซ้าย ประวัติการนัดหมาย)
 */
export async function createAppointment(page: Page, visit: ErVisit, opts: { note?: string; slot?: RegExp } = {}): Promise<AppointmentSaved> {
  const note = opts.note ?? 'AUTO-3932 นัดติดตามอาการ';
  await gotoVisit(page, visit);
  const panel = main(page);
  await careMenu(page, 'สร้างนัดหมาย', panel.getByRole('heading', { name: 'สร้างนัดหมาย' }));
  await page.mouse.move(600, 600);
  const service = panel.getByText(/ประเภทบริการ\s*:/).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
  await expect(service).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  await service.click();
  const follow = options(page).filter({ hasText: /^ติดตามอาการ$/ }).first();
  await expect(options(page).first()).toBeVisible();
  await pick((await follow.count()) ? follow : options(page).first());
  const serviceType = norm(await service.innerText());

  const target = nextBusinessDay();
  const duration = panel.locator('input[name="duration"]').filter({ visible: true }).first();
  await duration.fill(String(target.days));
  await page.keyboard.press('Tab');
  const unit = duration.locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
  await unit.click();
  await pick(options(page).filter({ hasText: /^วัน$/ }).first());
  const selectedDay = panel.locator('.ant-picker-calendar td.ant-picker-cell-selected').filter({ visible: true }).first();
  // ตั้งระยะเวลาแล้วปฏิทินเลือกวันให้เอง — ถ้าไม่ตรง คลิกวันในปฏิทิน (อยู่เดือนเดียวกันกับที่แสดง)
  if ((await selectedDay.getAttribute('title').catch(() => '')) !== target.iso) {
    await panel.locator(`.ant-picker-calendar td[title="${target.iso}"]`).filter({ visible: true }).first().click({ timeout: 10_000 });
  }
  await expect(selectedDay, `ปฏิทินต้องเลือกวันทำการถัดไป ${target.iso}`).toHaveAttribute('title', target.iso, { timeout: 15_000 });
  await page.waitForTimeout(2_000);

  const slots = panel.locator('.ant-radio-wrapper').filter({ hasText: /\d\d:\d\d - \d\d:\d\d/ }).filter({ visible: true });
  await expect(slots.first(), 'ต้องมีช่วงเวลานัดให้เลือก').toBeVisible({ timeout: 30_000 });
  const wanted = slots.filter({ hasText: opts.slot ?? /^\s*09:00 - / }).filter({ hasNot: page.locator('.ant-radio-disabled') }).first();
  if (await wanted.count()) {
    await wanted.scrollIntoViewIfNeeded();
    await wanted.click();
  } else if (!(await slots.filter({ has: page.locator('.ant-radio-checked') }).count())) {
    await slots.filter({ hasNot: page.locator('.ant-radio-disabled') }).first().click();
  }
  const slot = norm(await slots.filter({ has: page.locator('.ant-radio-checked') }).first().innerText()).replace(/\s*มีนัด.*$/, '');
  const clinic = norm(await panel.getByText(/คลินิก\/หน่วยบริการ\s*:/).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]').innerText());
  const doctor = norm(await panel.getByText(/แพทย์\s*:/).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]').innerText());
  const remark = panel.getByText('Note & Remark', { exact: true }).locator('xpath=following::*[@contenteditable="true"][1]');
  await remark.click();
  await page.keyboard.type(note);

  const created = graphqlMutation(page, 'CreatePhysicianAppointment', 60_000);
  await panel.getByRole('button', { name: /Submit/ }).filter({ visible: true }).first().click();
  const duplicate = page.getByRole('button', { name: 'ยืนยันทำนัดหมายซ้ำ' });
  if (await duplicate.waitFor({ timeout: 6_000 }).then(() => true, () => false)) await duplicate.click();
  const body = (await (await created).json()) as { data?: { createPhysicianAppointment?: { id: string } }; errors?: { message: string }[] };
  if (!body.data?.createPhysicianAppointment) throw new Error(`สร้างนัดหมายไม่สำเร็จ: ${JSON.stringify(body).slice(0, 300)}`);
  return { appointmentId: body.data.createPhysicianAppointment.id, date: target.iso, slot, serviceType, clinic, doctor, note };
}

// ───────────────────────── 5. Patho ─────────────────────────

export interface PathoSaved {
  category: string;
  productCode: string;
  productName: string;
  specimenSource: string;
  note: string;
  /** body ที่ `POST /cortex-api/pathology/orders/internal` ตอบ (ตัดสั้น) */
  response: string;
}

/**
 * เมนูขวา "สั่ง Patho" → แท็บ "สิ่งส่งตรวจใหม่": * หมวดหมู่ (Histology (Surgical)) → `+ เพิ่มสิ่งส่งตรวจ` → ตำแหน่ง/แหล่งที่มา (`data-testid=specimen-source-0`) + หมายเหตุ
 * → `+ เลือกสินค้า` → หน้าต่าง "สินค้า - <หมวด>" ติ๊ก 50-38001 → เพิ่มรายการที่เลือก → `บันทึกแบบฟอร์ม` (แบบฟอร์มคำสั่ง "ต้องกรอก" → "บันทึกแล้ว") → `บันทึก`
 * → `POST /cortex-api/pathology/orders/internal` 201 · แจ้ง "บันทึกคำสั่งพยาธิวิทยาแล้ว" · เกิดงาน SPECIMEN ของ ER (DONE ทันที) + Lab task Tissue
 * อ่านย้อนหลัง: graphql `LabTasks {filter:{categoryCodes:[pathology…], hn, includeLinkedHns:true}}` (รายการคำสั่ง pathology) · `PatientPathoLabResultIndex {ehrId, includeLinkedHns:true}` (ประวัติ Patho — มีเมื่อออกผล)
 */
export async function orderPatho(page: Page, visit: ErVisit, opts: { category?: string; productCode?: string; source?: string; note?: string } = {}): Promise<PathoSaved> {
  const category = opts.category ?? 'Histology (Surgical)';
  const productCode = opts.productCode ?? '50-38001';
  const specimenSource = opts.source ?? 'Skin';
  const note = opts.note ?? 'AUTO-3932 Patho';
  await gotoVisit(page, visit);
  const panel = main(page);
  await careMenu(page, 'สั่ง Patho', panel.getByText('สิ่งส่งตรวจใหม่', { exact: true }).first());
  await page.mouse.move(500, 700);
  await panel.getByText('หมวดหมู่', { exact: true }).filter({ visible: true }).last().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]').click();
  await pick(options(page).filter({ hasText: new RegExp(`^${escapeRe(category)}$`) }).first());
  await panel.getByRole('button', { name: /เพิ่มสิ่งส่งตรวจ/ }).filter({ visible: true }).first().click();
  await panel.getByTestId('specimen-source-0').fill(specimenSource);
  await panel.getByPlaceholder('หมายเหตุสิ่งส่งตรวจ').filter({ visible: true }).first().fill(note);
  // dev-x 30 พ.ย. 2026: ปุ่ม / หน้าต่างเปลี่ยนชื่อ "เลือกสินค้า" / "สินค้า - …" → "เลือกรายการสิ่งส่งตรวจ" / "รายการสิ่งส่งตรวจ - …"
  await panel.getByRole('button', { name: /เลือก(สินค้า|รายการสิ่งส่งตรวจ)/ }).filter({ visible: true }).first().click();
  const products = page.getByRole('dialog', { name: /^(สินค้า|รายการสิ่งส่งตรวจ) - / });
  // ป้ายชั้นในสุดที่มีรหัสนี้ (.last()) — 30 พ.ย. 2026 เคยจับ checkbox แรกของหน้าต่างแล้วสั่งผิดเป็น [PATH-STAIN] → ตรวจชื่อ + จำนวนก่อนเพิ่มเสมอ
  const productLabel = products.locator('label').filter({ hasText: new RegExp(`(^|\\[)${escapeRe(productCode)}(\\]|\\s)`) }).last();
  await expect(productLabel, `ต้องมีสินค้า ${productCode}`).toBeVisible({ timeout: 20_000 });
  const productName = norm(await productLabel.innerText());
  expect(productName.replace(/^\[/, '').startsWith(productCode), `ป้ายที่จะเลือกต้องเป็น ${productCode} (ได้ "${productName.slice(0, 80)}")`).toBe(true);
  expect(await productLabel.getByRole('checkbox').count(), `ป้ายของ ${productCode} ต้องมี checkbox เดียว`).toBe(1);
  await productLabel.getByRole('checkbox').check();
  const checkedLabels = (await products.locator('label').filter({ has: page.locator('input[type="checkbox"]:checked') }).allInnerTexts()).map(norm);
  expect(await products.locator('input[type="checkbox"]:checked').count(), `ต้องติ๊กรายการเดียว (${checkedLabels.join(' · ').slice(0, 200)})`).toBe(1);
  await products.getByRole('button', { name: /เพิ่มรายการที่เลือก/ }).click();
  await expect(products).toBeHidden();
  // ช่องบังคับใหม่ "แพทย์ผู้ออกผล" (dev-x 30 พ.ย. 2026) — หน้ารุ่นเดิมไม่มีช่องนี้
  const reporter = panel.getByText('แพทย์ผู้ออกผล', { exact: true }).filter({ visible: true }).first();
  if (await reporter.isVisible().catch(() => false)) {
    await reporter.locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]').click();
    await expect(options(page).first()).toBeVisible();
    console.log(`    แพทย์ผู้ออกผล Patho: ${norm(await options(page).first().innerText())}`);
    await pick(options(page).first());
  }
  await panel.getByRole('button', { name: /บันทึกแบบฟอร์ม/ }).filter({ visible: true }).first().click();
  await expect(noticeText(page).filter({ hasText: 'บันทึกแบบฟอร์มแล้ว' }).first(), 'บันทึกแบบฟอร์มคำสั่ง Patho').toBeVisible({ timeout: 20_000 });
  const created = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/cortex-api/pathology/orders/internal', { timeout: 60_000 });
  const save = panel.getByRole('button', { name: /^(\S+ )?บันทึก$/ }).filter({ visible: true }).last();
  await save.scrollIntoViewIfNeeded();
  await save.click();
  const res = await created;
  const text = await res.text();
  expect(res.status(), `สั่ง Patho ${res.status()} ${text.slice(0, 200)}`).toBeLessThan(300);
  await expect(noticeText(page).filter({ hasText: 'บันทึกคำสั่งพยาธิวิทยาแล้ว' }).first()).toBeVisible({ timeout: 20_000 });
  return { category, productCode, productName: productName || productCode, specimenSource, note, response: text.slice(0, 300) };
}

// ───────────────────────── 6. ธาลัสซีเมีย ─────────────────────────

export interface ThalassemiaSaved {
  code: string;
  name: string;
  /** รายการจาก `GET /cortex-api/thalassemia/orders/history/<HN>` หลังสั่ง */
  history: { labTaskId: number; en: string; status: string; products: { productCode: string; categoryCode: string }[] }[];
}

/**
 * ไม่มีเมนูสั่งธาลัสซีเมียแยก (เมนูขวาของ ER ไม่มี panel `thalassemiaOrder` · fromApp=thalassemia มีแค่ "รายละเอียดงานธาลัสซีเมีย")
 * → สั่งเป็นรายการ Lab ที่ `product.lab.isThalassemia === true` ใน One Day Order (ต้องมีสิทธิ์ `thalassemia-order:create` — Super_User มี)
 * dev-x: SBHLAB402 Hb Typing. (30313) · 63-30313 Hb typing · LAB46 · LAB327 DCIP · THAL-PND (ก่อนคลอด) — ฟอร์มมีส่วน "รายละเอียดสิ่งส่งตรวจธาลัสซีเมีย"
 * → ส่งคำสั่ง (SignOPDOrders) · เกิดรายการเก็บ Specimen (EDTA · thalassemia · TO_COLLECT)
 * อ่านย้อนหลัง: `GET /cortex-api/thalassemia/orders/history/<HN>` → items[] {labTaskId, vn, en(Lab), status, products[{productCode, categoryCode:"thalassemia"}]}
 */
export async function orderThalassemia(page: Page, visit: ErVisit, opts: { code?: string; note?: string } = {}): Promise<ThalassemiaSaved> {
  const code = opts.code ?? 'SBHLAB402';
  const note = opts.note ?? 'AUTO-3932 Thalassemia';
  await gotoVisit(page, visit);
  await openOneDayOrder(page);
  const item = await searchOrderItem(page, code);
  const lab = (item.raw.product as { lab?: { isThalassemia?: boolean } } | undefined)?.lab;
  if (lab && !lab.isThalassemia) throw new Error(`${code} ไม่ใช่รายการธาลัสซีเมีย (product.lab.isThalassemia = ${lab.isThalassemia})`);
  await page.getByRole('combobox', { name: /ค้นหา ยา/ }).fill('');
  await addOrderItem(page, code, async () => {
    const region = main(page).getByRole('region', { name: 'รายละเอียดสิ่งส่งตรวจธาลัสซีเมีย' });
    await expect(region, `${code} ต้องมีส่วน "รายละเอียดสิ่งส่งตรวจธาลัสซีเมีย" (รายการธาลัสซีเมีย)`).toBeVisible({ timeout: 15_000 });
    await region.getByRole('textbox', { name: 'หมายเหตุสิ่งส่งตรวจ' }).fill(note);
  });
  await expect(main(page).getByRole('row').filter({ hasText: item.label }).first(), 'แถวในตะกร้าต้องเป็นหมวด ธาลัสซีเมีย').toContainText('ธาลัสซีเมีย');
  await submitOrders(page, [], { resume: true });
  // อ่านประวัติจากหน้าจอ (เมนูซ้าย ประวัติคำสั่งธาลัสซีเมีย) — เริ่มรอก่อนโหลดหน้า (แผงอาจเปิดค้างจาก layout memory แล้วยิงตอนโหลด)
  const history = waitForApi(page, 'GET', `/cortex-api/thalassemia/orders/history/${visit.hn}`, 120_000);
  await gotoVisit(page, visit);
  await leftMenu(page, 'ประวัติคำสั่งธาลัสซีเมีย', main(page).getByText('ประวัติคำสั่งธาลัสซีเมีย').filter({ visible: true }).first());
  const items = ((await (await history).json()) as { items: ThalassemiaSaved['history'] }).items;
  expect(items.some((i) => i.products.some((p) => p.productCode === code)), `ประวัติคำสั่งธาลัสซีเมียต้องมี ${code}`).toBeTruthy();
  return { code, name: item.label, history: items };
}

// ───────────────────────── 7. หัตถการ / Treatment Note ─────────────────────────

export interface TreatmentNoteSaved {
  code: string;
  procedure: string;
  room: string;
  performer: string;
  performedAt: string;
  note: string;
  /** ข้อความในหน้าต่าง Treatment Note ของหน้า Visit หลังบันทึก */
  treatmentNoteText: string;
}

/**
 * Treatment Note ในเมนูซ้าย "หัตถการ" เป็นรายการอ่านอย่างเดียว (graphql `ActivityTaskItems`) — บันทึกได้ที่ app หัตถการ เท่านั้น:
 * 1) One Day Order สั่งหัตถการ (ตั้งต้น 89.52 ECG) → ส่งคำสั่ง · 2) `/cortex/activity/select-location` ห้องหัตถการรวม → แท็บ รอ Check-in แถว HN → กางแถว → "ยังไม่กำหนดสถานที่" เลือกห้อง + `กำหนด`
 * (`mutation AssignActivityTaskItemLocation` — ไม่กำหนดปุ่มเช็คอิน disabled "กรุณาระบุห้องที่ส่งไปให้ครบทุกรายการก่อนเช็คอิน") → `เช็คอิน` (ประเภทคิว) · 3) แท็บ กำลังดำเนินการ → กางแถว → `บันทึกหัตถการ`
 * → popover "บันทึกการทำหัตถการ" วันที่ / เวลา / ผู้ทำ / Treatment note → `mutation RecordActivityProcedure` · 4) `ทำแล้ว` (PERFORMED)
 * (กด "เสร็จสิ้น" ที่รายการงานพยาบาล ER = แค่งานพยาบาล DONE ไม่ขึ้นใน Treatment Note)
 * อ่านย้อนหลัง: graphql `ActivityTasks {filter:{hn}}` (แผงหัตถการ — ใน EMR ส่ง includeLinkedHns:true) · `ActivityTaskItems` (หน้าต่าง Treatment Note)
 */
export async function addTreatmentNote(page: Page, visit: ErVisit, opts: { code?: string; room?: string; note?: string; urgency?: RegExp; ordered?: string } = {}): Promise<TreatmentNoteSaved> {
  const code = opts.code ?? '89.52';
  const room = opts.room ?? 'ห้องหัตถการรวม';
  const note = opts.note ?? `AUTO-3932 Treatment note ${code}`;
  // ordered: ชื่อรายการที่สั่งไปแล้ว (SBH Prod 15 ธ.ค. 2026 · ทำต่อจากห้องหัตถการโดยไม่สั่งซ้ำ)
  const item = opts.ordered ? { label: opts.ordered } : await orderTreatment();
  async function orderTreatment() {
  await gotoVisit(page, visit);
  await openOneDayOrder(page);
  // urgency: ความเร่งด่วนที่เลือกแทนค่าตั้งต้น (dev-x 30 พ.ย. 2026: ค่าตั้งต้น Elective → API ปฏิเสธ "unknown activity request urgency priority: elective")
  const item = await addOrderItem(page, code, opts.urgency ? async () => {
    const select = main(page).getByText('ความเร่งด่วน', { exact: true }).filter({ visible: true }).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
    await select.click();
    await expect(options(page).first()).toBeVisible();
    const labels = (await options(page).allInnerTexts()).map(norm);
    const wanted = labels.find((l) => opts.urgency!.test(l));
    console.log(`    ความเร่งด่วน ${code}: ${labels.join(' | ')} → ${wanted ?? '(ไม่มีตัวที่ต้องการ)'}`);
    if (!wanted) throw new Error(`ไม่มีความเร่งด่วน ${opts.urgency} ใน ${labels.join(' | ')}`);
    await pick(options(page).filter({ hasText: new RegExp(`^${escapeRe(wanted)}$`) }).first());
  } : undefined);
  await submitOrders(page, [], { resume: true });
  return item;
  }

  await gotoActivityTaskList(page, room);
  const panel = main(page);
  const search = panel.getByPlaceholder(/ค้นหา/).first();
  if (await search.isVisible().catch(() => false)) await search.fill(visit.hn);
  const row = panel.locator('tr.ant-table-row').filter({ hasText: visit.hn }).first();
  const expand = async () => {
    const detail = row.locator('xpath=following-sibling::tr[1]');
    if (!(await detail.getByText(item.label.replace(/^\[[^\]]+\]\s*/, '')).first().isVisible().catch(() => false))) {
      await row.locator('td').first().locator('button, .ant-table-row-expand-icon').first().click();
    }
    await expect(detail).toBeVisible();
    return detail;
  };
  await panel.getByRole('tab', { name: /^รอ Check-in/ }).click();
  await expect(row, `งานหัตถการของ HN ${visit.hn} ต้องอยู่แท็บ รอ Check-in ของ${room}`).toBeVisible({ timeout: 60_000 });
  let detail = await expand();
  const location = detail.getByRole('combobox', { name: /^กำหนดสถานที่สำหรับ / }).first();
  if (await location.isVisible().catch(() => false)) {
    await location.locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " ant-select ")][1]').click();
    await pick(options(page).filter({ hasText: new RegExp(`^${escapeRe(room)}$`) }).first());
    const assigned = graphqlMutation(page, 'AssignActivityTaskItemLocation', 30_000);
    await detail.getByRole('button', { name: 'กำหนด' }).first().click();
    await expectOk(await assigned, 'กำหนดสถานที่ทำหัตถการ');
  }
  const checkIn = await runActivityTaskAction(page, row, 'เช็คอิน');
  expect(checkIn.status(), `เช็คอินงานหัตถการ ${checkIn.status()} ${(await checkIn.text().catch(() => '')).slice(0, 300)}`).toBeLessThan(300);

  await panel.getByRole('tab', { name: /^กำลังดำเนินการ/ }).click();
  await expect(row).toBeVisible({ timeout: 30_000 });
  detail = await expand();
  await detail.getByRole('button', { name: 'บันทึกหัตถการ' }).first().click();
  const pop = page.locator('.ant-popover:visible').filter({ hasText: 'บันทึกการทำหัตถการ' }).first();
  await expect(pop).toBeVisible({ timeout: 15_000 });
  const performer = pop.locator('.ant-select').last();
  // ช่องว่างแสดง placeholder "ค้นหาบุคลากร" → ดูค่าที่เลือกจริง (title ของ .ant-select-content-value / selection-item)
  const performerValue = performer.locator('.ant-select-content-value[title], .ant-select-selection-item');
  await page.waitForTimeout(1_500);
  if (!(await performerValue.count())) {
    await performer.click();
    await expect(options(page).first()).toBeVisible({ timeout: 15_000 });
    await options(page).first().click();
    await expect(performerValue.first(), 'ต้องเลือกผู้ทำหัตถการได้').toBeVisible();
  }
  const [hh, mm] = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }).split(':');
  const time = pop.getByPlaceholder('เลือกเวลา');
  await time.click();
  const timePanel = page.locator('.ant-picker-dropdown:visible').last();
  const cols = timePanel.locator('.ant-picker-time-panel-column');
  await cols.nth(0).locator('li').filter({ hasText: new RegExp(`^${hh}$`) }).click();
  await cols.nth(1).locator('li').filter({ hasText: new RegExp(`^${String(Math.floor(Number(mm) / 5) * 5).padStart(2, '0')}$`) }).click();
  await timePanel.getByRole('button', { name: 'ตกลง' }).click();
  // วันที่เลือกหลังเวลา (BizSim 23 ต.ค.: เลือกเวลาแล้วค่าวันที่หาย)
  const date = pop.getByPlaceholder('เลือกวันที่');
  await date.click();
  await page.locator('.ant-picker-dropdown:visible').last().locator('td.ant-picker-cell-today').click();
  await pop.getByPlaceholder(/Treatment note/).fill(note);
  const performedAt = `${await date.inputValue()} ${await time.inputValue()}`;
  const performerName = norm(await performerValue.first().innerText());
  const recorded = graphqlMutation(page, 'RecordActivityProcedure', 30_000);
  await pop.getByRole('button', { name: 'บันทึก', exact: true }).click();
  const body = (await (await recorded).json()) as { errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(`บันทึกหัตถการไม่สำเร็จ: ${body.errors.map((e) => e.message).join(' · ')}`);
  await expect(detail).toContainText(note, { timeout: 20_000 });
  const done = await runActivityTaskAction(page, row, 'ทำแล้ว');
  expect(done.status(), `กดทำแล้ว ${done.status()}`).toBeLessThan(300);

  // ตรวจในหน้า Visit: เมนูซ้าย หัตถการ → Treatment Note
  await gotoVisit(page, visit);
  const treatmentNote = page.getByRole('button', { name: /Treatment Note/ }).first();
  await leftMenu(page, 'หัตถการ', treatmentNote);
  await treatmentNote.click();
  const dialog = page.getByRole('dialog', { name: /Treatment Note/ });
  await expect(dialog).toContainText(note, { timeout: 30_000 });
  const treatmentNoteText = norm(await dialog.innerText());
  await dialog.getByRole('button', { name: 'ปิด' }).click();
  return { code, procedure: item.label, room, performer: performerName, performedAt, note, treatmentNoteText };
}

// ───────────────────────── 8. Reconcile Med ─────────────────────────

export interface ReconcileSaved {
  drug: string;
  usage: string;
  quantity: string;
  unit: string;
  physicianOrder: string;
  remark: string;
}

/**
 * เมนูขวา "Reconcile Med" → *ยาที่ได้รับก่อนเข้ารักษา = มี → แถว "ประวัติการใช้ยา": รายการยา (ค้น TMT `GET /cortex-api/terminology/tmt/$expand?prefix=` — ค้นด้วยชื่อยา ไม่ใช่รหัส med) · วิธีใช้ · จำนวนคงเหลือ · หน่วย
 * · Physician order · Remark → `ยืนยัน` → `mutation UpsertOpdMedicationReconcile` · ส่วน "ยืนยันโดย" ขึ้นชื่อผู้บันทึก
 * อ่านย้อนหลัง: graphql `ListMedicationReconcileHistory {filter:{hn, includeLinkedHns:true, visitClasses}}` (ประวัติ Reconcile Med) · `GetOpdMedicationReconcileByVN`
 */
export async function reconcileMed(page: Page, visit: ErVisit, opts: { drugSearch?: string; remark?: string } = {}): Promise<ReconcileSaved> {
  const drugSearch = opts.drugSearch ?? 'paracetamol 500';
  const remark = opts.remark ?? 'AUTO-3932 Reconcile';
  await gotoVisit(page, visit);
  const panel = main(page);
  const history = panel.getByText('ประวัติการใช้ยา', { exact: true });
  await careMenu(page, 'Reconcile Med', history);
  await page.mouse.move(300, 950);
  await panel.getByText(/ยาที่ได้รับก่อนเข้ารักษาในโรงพยาบาล/).locator('xpath=following::label[1]').click();
  const table = panel.locator('table').filter({ hasText: 'รายการยา' });
  const rows = table.locator('tbody tr').filter({ has: page.getByRole('textbox', { name: 'Remark' }) });
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  if (norm(await rows.last().locator('.ant-select').first().innerText())) {
    await panel.getByRole('button', { name: /เพิ่มยานอก รพ\./ }).click();
  }
  const row = rows.last();
  await row.locator('.ant-select').first().click();
  await page.keyboard.type(drugSearch, { delay: 40 });
  const tablet = options(page).filter({ hasText: /tablet/i }).first();
  await expect(options(page).first(), `ค้นยา "${drugSearch}" ใน TMT ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  const drugOption = (await tablet.count()) ? tablet : options(page).first();
  const drug = norm(await drugOption.innerText());
  await pick(drugOption);
  const usage = '1 เม็ด เมื่อปวด ทุก 6 ชม.';
  await row.getByRole('textbox', { name: 'ระบุ' }).fill(usage);
  const quantity = '10';
  await row.getByRole('spinbutton', { name: 'ระบุ' }).fill(quantity);
  await row.locator('.ant-select').nth(1).click();
  await expect(options(page).first()).toBeVisible();
  const unit = norm(await options(page).first().innerText());
  await pick(options(page).first());
  const physicianOrder = 'Continue';
  await row.getByRole('textbox', { name: 'Continue / Change / Hold / Stop' }).fill(physicianOrder);
  await row.getByRole('textbox', { name: 'Remark' }).fill(remark);
  const saved = graphqlMutation(page, 'UpsertOpdMedicationReconcile', 30_000);
  const confirm = panel.getByRole('button').filter({ hasText: 'ยืนยัน' }).first();
  await confirm.scrollIntoViewIfNeeded();
  await confirm.click();
  const body = (await (await saved).json()) as { errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(`Reconcile Med ไม่สำเร็จ: ${body.errors.map((e) => e.message).join(' · ')}`);
  return { drug, usage, quantity, unit, physicianOrder, remark };
}

// ───────────────────────── 9. ยา + ใบยา + แพ้ยา ─────────────────────────

export interface MedicineOrdered {
  code: string;
  /** ข้อความแถวยาในตะกร้าหลังส่งคำสั่ง */
  row: string;
}

/**
 * One Day Order: ยา (R25 — med0000005–8 เท่านั้น · ตั้งต้น med0000008 CLINDAVID-300 · med0000005 เพิ่มลงตะกร้าไม่ผ่านบน dev-x) → ขนาด / Route / ความถี่ ตาม addMedicineToCart → ส่งคำสั่ง (SignOPDOrders)
 * อ่านย้อนหลัง: `GET /cortex-api/patients/<HN>/drug-profile?statuses=ACTIVE,UNKNOWN` (Drug profile)
 */
export async function orderMedicine(page: Page, visit: ErVisit, code = 'med0000008'): Promise<MedicineOrdered> {
  // R25 ใช้กับ dev-x · SBH Prod (SBH-3932 15 ธ.ค. 2026 ผู้ใช้อนุญาตสั่งจริง) ใช้รหัสที่ค้นยืนยันบน Prod แล้ว
  if (!new URL(page.url() || 'https://x').host.includes('srbrhospital') && !/^med000000[5-8]$/.test(code)) throw new Error(`ยาบน dev-x ใช้ได้เฉพาะ med0000005–med0000008 (R25) — ได้ ${code}`);
  await gotoVisit(page, visit);
  await openOneDayOrder(page);
  await addMedicineToCart(page, code);
  await submitOrders(page, [code], { resume: true });
  const row = norm(await main(page).getByRole('row').filter({ hasText: `[${code}]` }).first().innerText());
  return { code, row };
}

/**
 * สร้างใบยา (ก๊อปจาก `createPrescription` ใน mock-data/uat-er.ts + เลือกช่องบริการตัวแรกที่มี): ยา ER บน dev-x เข้า **ห้องยา A** (ห้องยาชั้น 1 ไม่มี · ช่องบริการ 5 / 4)
 * `/cortex/pharmacy/select-location` → แท็บ Order รอยืนยัน แถว HN → `สร้างใบยา` → `POST /cortex-api/opd/prescriptions` {prescriptionId}
 * อ่านย้อนหลัง: `GET /generated-emr-api/rpc/get-prescription-list?param[p-hn]=<HN>` (ประวัติใบยา — กรองสถานะ DISPENSED ตั้งต้น) · `GET /cortex-api/prescriptions/<id>`
 */
export async function createPrescriptionEr(page: Page, hn: string, room = 'ห้องยา A'): Promise<{ prescriptionId: string; room: string; counter: string }> {
  const panel = main(page);
  await page.goto('/cortex/pharmacy/select-location');
  await panel.getByRole('combobox').first().click();
  await options(page).filter({ hasText: new RegExp(`^${escapeRe(room)}$`) }).first().click();
  await panel.getByRole('combobox').nth(1).click();
  const counterOption = options(page).last();
  await expect(counterOption).toBeVisible();
  // dropdown ห้องยายังค้างตอนเปิดตัวที่ 2 → ตัวเลือกของรายการล่าสุด
  const counters = page.locator('.ant-select-dropdown:visible').last().locator('.ant-select-item-option');
  const counter = norm(await counters.first().innerText());
  await counters.first().click({ force: true });
  await page.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/\/pharmacy\/opd\/medication-orders/, { timeout: 60_000 });
  const row = panel.getByRole('row').filter({ hasText: `HN ${hn}` }).first();
  await expect(row, `ผู้ป่วย HN ${hn} ต้องอยู่แท็บ "Order รอยืนยัน" ของ${room}`).toBeVisible({ timeout: 60_000 });
  await row.locator('td').nth(4).click();
  const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
  await expect(create).toBeVisible({ timeout: 60_000 });
  const created = waitForApi(page, 'POST', '/cortex-api/opd/prescriptions', 60_000);
  await create.click();
  const res = await created;
  await expectOk(res, 'สร้างใบยา');
  const body = (await res.json()) as { prescriptionId?: string };
  if (!body.prescriptionId) throw new Error(`ไม่ได้เลขใบยา: ${JSON.stringify(body).slice(0, 300)}`);
  return { prescriptionId: body.prescriptionId, room, counter };
}

export interface AllergySaved {
  /** ชื่อตัวเลือกยาที่บันทึกแพ้ (เช่น "lincomycin (VTM)") — แถบหัวผู้ป่วยแสดง "lincomycin (SUBS)" */
  allergyDrug: string;
  /** รหัสยาในกลุ่ม R25 ที่เป็นยาตัวนี้ — ใช้สั่งให้ผู้ป่วยอีกคน (HN หลัก) เพื่อดูการแจ้งเตือนแพ้ยา */
  orderCode: string;
  /** ชื่อรายการตอนค้นรหัสนั้นใน One Day Order */
  orderLabel: string;
}

/**
 * แพ้ยากับยาที่สั่งได้ในกลุ่ม R25: ตั้งต้น med0000006 = "UTO LINCOMYCIN" → บันทึกแพ้ "lincomycin" (เมนูขวา บันทึกการแพ้ ผ่าน `recordDrugAllergy` → `mutation CreateMedicationAllergy`)
 * ตรวจก่อนว่ารหัสนั้นค้นใน One Day Order เจอและชื่อมีคำค้นยา (ไม่เพิ่มลงตะกร้า)
 * หมายเหตุ: หน้าที่เพิ่งโหลดเปิดแผงบันทึกการแพ้เป็นแท็บ "Create allergy history" แล้ว Overview ทับ → กดแท็บนั้นก่อนเรียก recordDrugAllergy
 * อ่านย้อนหลัง: graphql `MedicationAllergies {hn, includeLinkedHns}` (ประวัติการแพ้) · แถบหัว "แพ้ยา:"
 */
export async function recordAllergyForLinkCheck(page: Page, visit: ErVisit, opts: { drugSearch?: string; orderCode?: string } = {}): Promise<AllergySaved> {
  const drugSearch = opts.drugSearch ?? 'lincomycin';
  const orderCode = opts.orderCode ?? 'med0000006';
  await gotoVisit(page, visit);
  await openOneDayOrder(page);
  const item = await searchOrderItem(page, orderCode);
  await page.getByRole('combobox', { name: /ค้นหา ยา/ }).fill('');
  expect(item.label.toLowerCase(), `${orderCode} ต้องเป็นยา ${drugSearch}`).toContain(drugSearch.toLowerCase());
  const heading = main(page).getByRole('tabpanel', { name: 'แพ้ยา' }).getByRole('heading', { name: 'การแพ้ยา' });
  const menu = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /บันทึกการแพ้$/ }).first();
  const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: /Create allergy history|บันทึกการแพ้/ });
  await expect(async () => {
    if (!(await tab.count())) await menu.click({ force: true });
    await page.mouse.move(600, 600);
    await tab.first().click({ timeout: 5_000 });
    await expect(heading).toBeVisible({ timeout: 8_000 });
  }, 'เปิดแผงบันทึกการแพ้').toPass({ timeout: 60_000 });
  const allergyDrug = await recordDrugAllergy(page, drugSearch);
  return { allergyDrug, orderCode, orderLabel: item.label };
}

// ───────────────────────── 10. Lab + Imaging (+ ลงผล Lab) ─────────────────────────

export interface SpecimenContainer {
  id: number;
  labTaskId: number;
  categoryCodes: string[];
  container: string;
  specimen: string;
  statusCode: string;
  accession: string;
  en: string;
}

export interface LabImagingOrdered {
  items: OrderItemInfo[];
  /** `GET /cortex-api/lab-tasks/specimen-containers?hn=<HN>&status=not-collected` (เมนูซ้าย รายการเก็บ Specimen) หลังสั่ง — เกิดเองหลังส่งคำสั่ง Lab */
  specimens: SpecimenContainer[];
}

/**
 * One Day Order: Lab + Imaging ตามรหัส (ตั้งต้น SBHLAB399 CBC + SBHIMG1 CHEST) — ตัวเลือก Lab ไม่แสดงรหัส จึงใช้ addOrderItem (ชื่อจาก API) แทน submitOrders(codes)
 * → submitOrders(page, [], {resume:true}) ส่งคำสั่ง (จัดการแบบฟอร์ม Imaging ให้) → อ่านรายการเก็บ Specimen
 * อ่านย้อนหลัง: Lab graphql `ListPatientLabResultsGroupedByCategory {ehrId}` / `PatientLabResultCategories` (Lab result — มีเมื่อออกผล) ·
 * Imaging graphql `PatientImagingResultIndexesByEhrId {ehrId}` · `GET /cortex-api/imaging-orders/history?ehrId=&scope=signed` · `GET /cortex-api/lab-orders/history?ehrId=&scope=signed`
 */
export async function orderLabAndImaging(page: Page, visit: ErVisit, codes = ['SBHLAB399', 'SBHIMG1']): Promise<LabImagingOrdered> {
  await gotoVisit(page, visit);
  await openOneDayOrder(page);
  const items: OrderItemInfo[] = [];
  for (const code of codes) items.push(await addOrderItem(page, code));
  await submitOrders(page, [], { resume: true });
  const listed = page.waitForResponse((r) => r.request().method() === 'GET' && r.url().includes(`/cortex-api/lab-tasks/specimen-containers?hn=${visit.hn}`), { timeout: 120_000 });
  listed.catch(() => undefined);
  await gotoVisit(page, visit);
  await leftMenu(page, 'รายการเก็บ Specimen', main(page).getByText('รายการเก็บ Specimen').filter({ visible: true }).first());
  const specimens = ((await (await listed).json()) as { data: SpecimenContainer[] }).data;
  return { items, specimens };
}

export interface LabResultSaved {
  labTaskId: number;
  room: string;
  productCode: string;
  /** ชื่อรายการตรวจย่อยที่ลงผล (dev-x CBC = "MOCK_3077_1") */
  test: string;
  value: string;
}

/**
 * ลงผล Lab บน dev-x ได้: app ห้องปฏิบัติการ `/cortex/lab/select-location` "ห้องปฏิบัติการ (LAB)" + ช่องบริการ → `/lab/task-list` ค้น HN
 * แท็บ รอเช็คอิน `lab-task-check-in-<id>` (`POST /cortex-api/lab-tasks/check-in`) → รอเก็บ `lab-task-collect-specimen-<id>` ("เก็บตัวอย่างสำเร็จ") → เก็บแล้ว `lab-task-receive-specimen-<id>` ("รับตัวอย่างสำเร็จ")
 * → รับแล้ว คลิกแถว = หน้า labTaskDetail ส่วน "ลงผล Lab" ช่องผลของรายการ → `รายงานผลสมบูรณ์` → `POST /cortex-api/lab-tasks/<id>/results` {action:"final"} · "บันทึกผลแล็บสำเร็จ"
 * `labTaskId` = `specimens[].labTaskId` ของ orderLabAndImaging (หมวด hematology สำหรับ CBC)
 */
export async function enterLabResult(page: Page, hn: string, labTaskId: number, opts: { productCode?: string; value?: string; room?: string; fillForm?: (page: Page) => Promise<{ test: string; value: string }> } = {}): Promise<LabResultSaved> {
  const productCode = opts.productCode ?? 'SBHLAB399';
  const value = opts.value ?? '12.5';
  const room = opts.room ?? 'ห้องปฏิบัติการ (LAB)';
  const panel = main(page);
  await page.goto('/cortex/lab/select-location');
  await panel.getByRole('combobox').first().click({ timeout: 120_000 });
  await pick(options(page).filter({ hasText: new RegExp(`^${escapeRe(room)}$`) }).first());
  if ((await panel.getByRole('combobox').count()) > 1) {
    await panel.getByRole('combobox').nth(1).click();
    await pick(page.locator('.ant-select-dropdown:visible').last().locator('.ant-select-item-option').first());
  }
  await page.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/\/lab\/task-list/, { timeout: 60_000 });
  // กรอกช่องค้นตอนหน้ายังโหลดไม่เสร็จ ค่าหาย (รายการไม่กรอง) → เปิด URL ที่มี hn= แล้วตรวจค่าในช่อง
  const search = panel.getByPlaceholder('ค้นหา HN').first();
  await expect(async () => {
    await page.goto(`/cortex/lab/task-list?tab=initiated&hn=${hn}`);
    await expect(search).toHaveValue(hn, { timeout: 30_000 });
  }, `กรองรายการงานแล็บด้วย HN ${hn}`).toPass({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  const tab = (name: string) => panel.getByRole('tab', { name: new RegExp(`^${name}`) });
  const confirmDialog = async () => {
    const dialog = page.getByRole('dialog').filter({ visible: true }).last();
    if (await dialog.isVisible({ timeout: 2_000 }).catch(() => false)) {
      const choice = dialog.getByRole('radio').or(dialog.getByRole('checkbox'));
      if (await choice.count()) await choice.first().check({ force: true });
      await dialog.getByRole('button', { name: /^(ยืนยัน|ตกลง|บันทึก)$/ }).last().click();
    }
  };
  const step = async (tabName: string, testId: string, done: RegExp | null) => {
    await tab(tabName).click();
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
    const button = panel.getByTestId(`${testId}-${labTaskId}`);
    // แท็บไม่มีงานนี้ (ผ่านขั้นนี้ไปแล้ว) = ข้าม · รอนานพอให้รายการโหลด
    if (!(await button.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false))) {
      console.log(`    งาน Lab ${labTaskId}: แท็บ ${tabName} ไม่มีปุ่ม ${testId} — ข้าม`);
      return false;
    }
    await button.click();
    await confirmDialog();
    if (done) await expect(noticeText(page).filter({ hasText: done }).first()).toBeVisible({ timeout: 20_000 });
    console.log(`    งาน Lab ${labTaskId}: ${tabName} → กด ${testId}`);
    await page.waitForTimeout(2_000);
    return true;
  };
  await step('รอเช็คอิน', 'lab-task-check-in', null);
  await step('รอเก็บ', 'lab-task-collect-specimen', /เก็บตัวอย่างสำเร็จ/);
  await step('เก็บแล้ว', 'lab-task-receive-specimen', /รับตัวอย่างสำเร็จ/);
  await tab('รับแล้ว').click();
  const toggle = panel.getByTestId(`lab-task-toggle-${labTaskId}`);
  await expect(toggle, `งาน Lab ${labTaskId} ต้องอยู่แท็บ รับแล้ว`).toBeVisible({ timeout: 30_000 });
  await panel.getByRole('button').filter({ has: page.getByTestId(`lab-task-toggle-${labTaskId}`) }).first().click();
  await page.waitForURL(/actions=labTaskDetail/, { timeout: 60_000 });
  // fillForm: กรอกเอง (รายการที่มีหลายค่าย่อย) — โยน error = หยุดก่อนรายงานผล
  const custom = opts.fillForm ? await opts.fillForm(page) : undefined;
  const resultRow = panel.locator('tr').filter({ hasText: `[${productCode}]` }).filter({ has: page.locator('textarea') }).first();
  if (!custom) await expect(resultRow, `ส่วนลงผล Lab ต้องมีแถวของ ${productCode}`).toBeVisible({ timeout: 60_000 });
  const test = custom?.test ?? norm(await resultRow.locator('td').first().innerText());
  if (!custom) await resultRow.locator('textarea').first().fill(value);
  await page.keyboard.press('Tab');
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/cortex-api/lab-tasks/${labTaskId}/results`), { timeout: 30_000 });
  await panel.getByRole('button', { name: /รายงานผลสมบูรณ์/ }).click();
  await confirmDialog();
  const res = await saved;
  expect(res.status(), `ลงผล Lab ${res.status()} ${(await res.text()).slice(0, 200)}`).toBeLessThan(300);
  return { labTaskId, room, productCode, test, value: custom?.value ?? value };
}

// ───────────────────────── 11. Nurse Note ─────────────────────────

export interface NurseNoteSaved extends NurseNoteInput {
  performTimes: string[];
  template?: string;
  notices: string[];
}

/**
 * เมนูขวา Nursing Records → ประเภท "Nurse Focus Note" → `+ เพิ่ม Nurse Note` → Focus + A / I / E (+ Perform time "ตอนนี้") → บันทึก ("บันทึกข้อมูลสำเร็จ")
 * (helper เดิมใน er-nursing-records.ts) · แปลงฟอร์ม `nursing_focus_v2` + `nursing_focus_note`
 * อ่านย้อนหลัง: graphql `GetNursingFocusByAn {filter:{visitIds:[VN], ehrId, active}}` + `GetNursingFocusNoteByFocusTaskId {an: VN, visitIds, focusTaskId}` (อ่านตาม VN / ehrId ไม่ใช่ HN)
 */
export async function addNurseNote(page: Page, visit: ErVisit, input: Partial<NurseNoteInput> = {}): Promise<NurseNoteSaved> {
  const note: NurseNoteInput = {
    focus: input.focus ?? 'AUTO-3932 ปวดท้อง',
    assessment: input.assessment ?? 'AUTO-3932 A: ปวดท้อง pain 3',
    intervention: input.intervention ?? 'AUTO-3932 I: ให้นอนพัก',
    evaluation: input.evaluation ?? 'AUTO-3932 E: อาการดีขึ้น',
  };
  await gotoVisit(page, visit);
  await openNursingRecords(page);
  await chooseRecordType(page, NURSE_FOCUS_NOTE);
  await addNurseNoteButton(page).click();
  await expect(nurseNoteDialog(page)).toBeVisible();
  const performTimes = await fillNurseNote(page, note);
  const saved = await saveNurseNote(page);
  if (!saved.closed || (saved.status ?? 0) >= 400) throw new Error(`บันทึก Nurse Note ไม่สำเร็จ: ${saved.status} ${saved.message.slice(0, 200)} · ${saved.notices.join(' · ')}`);
  return { ...note, performTimes, template: saved.template, notices: saved.notices };
}
