import type { Locator, Page, Response } from '@playwright/test';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { selectOpdUnit } from '../helpers/functions/opd-activity';
import type { NewPatient } from '../helpers/functions/test-data';
import type { BugDef } from './bizsim';
import { OPD, VITALS, openEmrFromOpdList, type PrintCapture } from './bizsim-opd';
import { expect } from './fixtures';
import { createVisit, openVisitPanel, options, pickClinic, registerRegPatient, type CreatedVisit } from './station-reg';
import { addCoverageFirst, checkInOpdVisit, scheduleWalkInRequest } from './uat-er';

// ตัวช่วยหมวด NUR ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 1 ธ.ค. 2026 · index-CwQvjSMZ.js · รายสำรวจ HN 6905203 · Super_User)
// - ปุ่มแบบคัดกรองของคำขอ Walk-in = ฟอร์มรุ่นใหม่ (clinical-form-groups) บันทึกได้ 503 ทั้งกรอกครบและกรอกเฉพาะช่องบังคับ
// - เมนูขวา "ฟอร์มคัดกรอง" ของ EMR = ฟอร์มเดิม sbh-general-opd-pre-assessment-v2 (มี V/S ในตัว) บันทึก contribution 201 → V/S ขึ้นแถบหัวผู้ป่วย
// - สั่ง Lab วันนี้ → เกิดงานที่ห้อง Lab ("LIS: NOT_REQUIRED") · ยกเลิก Order Lab ใน CPOE แล้วงานที่ห้อง Lab ไม่ถูกยกเลิกตาม (X-ray ถูกยกเลิกตาม)

export const NUR_ISSUES = {
  walkInSave503: { title: 'แบบคัดกรองจากคำขอ Walk-in บันทึกไม่ได้ (503 STATE_UNAVAILABLE)', module: 'ผู้ป่วยนอก / คำขอ Walk-in / แบบคัดกรอง', type: 'Bug', priority: 'High' },
  draftConflict: { title: 'แบบคัดกรองขึ้น "ร่างถูกแก้ไขจากที่อื่น" ทั้งที่มีผู้ใช้คนเดียว ทำให้กดบันทึกแล้วไม่ส่งข้อมูล', module: 'ผู้ป่วยนอก / คำขอ Walk-in / แบบคัดกรอง', type: 'Bug', priority: 'Medium' },
  femaleForMale: { title: 'แบบคัดกรองของผู้ป่วยชายมีส่วน Female screening', module: 'ผู้ป่วยนอก / คำขอ Walk-in / แบบคัดกรอง', type: 'Bug', priority: 'Low' },
  formMismatch: { title: 'ฟอร์มคัดกรองใน EMR เป็นคนละฟอร์มกับแบบคัดกรองของคำขอ Walk-in', module: 'EMR OPD / ฟอร์มคัดกรอง', type: 'Bug', priority: 'High' },
  rawLabel: { title: 'หัวคอลัมน์แท็บคำขอ Walk-in แสดงคีย์ดิบ referInLabel', module: 'ผู้ป่วยนอก / คำขอ Walk-in', type: 'Bug', priority: 'Low' },
  noAppointmentLink: { title: 'ลงตารางแพทย์ที่ไม่มีตารางตรวจ ไม่มีปุ่มไปทำนัดหมาย', module: 'ผู้ป่วยนอก / ลงตารางแพทย์', type: 'Improvement', priority: 'Medium' },
  reconcileTruncated: { title: 'Reconcile Med รายการยาที่ค้นเจอถูกตัดจนแยกไม่ออก', module: 'EMR / Reconcile Med', type: 'Improvement', priority: 'Medium' },
  labReportedTime: { title: 'รายการผู้ป่วยนอก LAB "ยังไม่ตรวจ" แต่แสดงเวลา "รายงานผล"', module: 'ผู้ป่วยนอก / สถานะ LAB', type: 'Bug', priority: 'Medium' },
} satisfies Record<string, BugDef>;

export const norm = (text: string) => text.replace(/\s+/g, ' ').trim();

export interface NurVisit extends CreatedVisit {
  hn: string;
  en: string;
  patient: NewPatient;
}

/** ลงทะเบียนผู้ป่วยใหม่ "UAT BIZSIM-NUR-…" → เปิด Visit Walk-in (ยังเป็นคำขอ Walk-in) */
export async function openWalkIn(page: Page, authorization: string, print: PrintCapture, caseId: string): Promise<NurVisit> {
  const { patient, hn } = await registerRegPatient(page, authorization, caseId);
  await openVisitPanel(page, hn);
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  await addCoverageFirst(page, OPD.coverage);
  const visit = await createVisit(page, print, { label: `Station-OPD ${caseId}`, patient, hn, detail: 'Walk-in' });
  const en = visit.ens[0];
  expect(en, 'ต้องได้ EN ของ Visit').toBeTruthy();
  return { ...visit, hn, en, patient };
}

/** ลงตาราง ดร. วิชัย + เช็คอิน → เลขคิว */
export async function scheduleAndCheckIn(page: Page, v: NurVisit): Promise<string> {
  const s = await scheduleWalkInRequest(page, v.hn);
  const queue = await checkInOpdVisit(page, { hn: v.hn, vn: v.vn, en: v.en } as Parameters<typeof checkInOpdVisit>[1]);
  return `${s.doctor} ${s.slot} · คิว ${queue}`;
}

/** รายการผู้ป่วยนอก → คลิกชื่อ → EMR ของ Visit นี้ */
export async function openEmr(page: Page, v: NurVisit) {
  await openEmrFromOpdList(page, v.hn, v.patient.familyName);
  expect(page.url(), 'ต้องเปิด EMR ของ Visit นี้').toContain(v.en);
  await page.waitForTimeout(3_000);
}

/** เมนูแถบขวาของ EMR (ตัวขวาสุด — แถบซ้ายมีชื่อซ้ำ) */
export async function rightMenu(page: Page, name: string) {
  const item = page.getByRole('menuitem').filter({ hasText: new RegExp(`^${name}$`) }).last();
  await expect(item).toBeAttached({ timeout: 60_000 });
  expect(await item.evaluate((el) => el.getBoundingClientRect().x), `เมนู ${name} ต้องอยู่แถบขวา`).toBeGreaterThan(1_500);
  await item.dispatchEvent('click');
  await page.mouse.move(1_200, 1_000);
}

/** แท็บของ EMR (dockview) */
export const dockTab = (page: Page, name: string): Locator => page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: name }).first();

/** กล่อง V/S และน้ำหนัก / ส่วนสูง บนแถบหัวผู้ป่วย */
export const bannerVitals = (page: Page): Locator => page.getByRole('button', { name: /^ความดันตัวบน .*เปิดประวัติสัญญาณชีพ/ }).first();

export async function bannerText(page: Page): Promise<string> {
  return (await page.locator('button[aria-label*="เปิดประวัติสัญญาณชีพ"]').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') ?? '').replace(', เปิดประวัติสัญญาณชีพ', '')))).join(' · ');
}

/** กรอกฟอร์มคัดกรองเดิมของ EMR (แถบขวา) ให้ครบช่องบังคับ + V/S — ไม่กดบันทึก */
export async function fillEmrScreening(form: Locator, complaint: string, illness: string) {
  await expect(form.getByPlaceholder('Systolic', { exact: true }).first()).toBeVisible({ timeout: 60_000 });
  const combos = form.locator('[role=combobox].select__control');
  for (const [i, value] of (['walk', 'no-assistance-needed', 'alone'] as const).entries()) {
    const label = (await form.locator(`mb-option[value="${value}"]`).first().getAttribute('label')) ?? '';
    await expect(async () => {
      await combos.nth(i).click({ force: true });
      await form.getByText(label, { exact: true }).filter({ visible: true }).first().click({ timeout: 5_000 });
      await expect(combos.nth(i)).toContainText(label, { timeout: 3_000 });
    }, `เลือก ${label}`).toPass({ timeout: 40_000 });
  }
  for (const [placeholder, value] of Object.entries(VITALS)) await form.getByPlaceholder(placeholder, { exact: true }).first().fill(value);
  await form.locator('select').filter({ hasText: 'Pain score' }).first().selectOption('2');
  await form.getByText('(5) ไม่เร่งด่วน', { exact: true }).click();
  await form.locator('textarea[placeholder="สรุปอาการและอื่น ๆ"]').first().fill(complaint);
  await form.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').first().fill(illness);
}

/** แท็บคำขอ Walk-in → แถวของผู้ป่วย */
export async function walkInRequestRow(page: Page, hn: string): Promise<{ tab: Locator; row: Locator }> {
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  const main = page.getByRole('main');
  const tab = main.getByRole('tab', { name: /^(คำขอ Walk-in|walk-in-request)/ });
  const row = main.locator('tr.ant-table-row').filter({ hasText: `HN ${hn}` }).first();
  await expect(async () => {
    await tab.click();
    await expect(row).toBeVisible({ timeout: 10_000 });
  }, `HN ${hn} ต้องอยู่แท็บคำขอ Walk-in`).toPass({ timeout: 90_000 });
  return { tab, row };
}

/** รายการผู้ป่วยนอก แท็บเช็คอิน → แถวของผู้ป่วย */
export async function checkedInRow(page: Page, hn: string): Promise<Locator> {
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  const main = page.getByRole('main');
  const row = main.locator('tr.ant-table-row').filter({ hasText: `HN ${hn}` }).first();
  await expect(async () => {
    await main.getByRole('tab', { name: /^(เช็คอิน|checked-in)/ }).click();
    await expect(row).toBeVisible({ timeout: 10_000 });
  }, `HN ${hn} ต้องอยู่แท็บเช็คอิน`).toPass({ timeout: 90_000 });
  await page.waitForTimeout(2_500);
  return row;
}

/** สีของไอคอน TRI / V/S / LAB / IMG ในแถว (success = เขียว · orange = รอผล · fill-secondary = เทา) */
export async function iconColors(row: Locator): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const kind of ['triage', 'vital-sign', 'lab', 'imaging']) {
    out[kind] = await row.locator(`[data-kind="${kind}"]`).evaluate((el) => {
      const style = el.querySelector('[style*="background-color"]')?.getAttribute('style') ?? '';
      const color = style.match(/background-color:\s*([^;]+)/)?.[1] ?? '-';
      return /success|green/.test(color) ? 'เขียว' : /orange/.test(color) ? 'ส้ม' : /fill-secondary/.test(color) ? 'เทา' : color;
    });
  }
  return out;
}

/** คลิกไอคอนในแถว → ข้อความในหน้าต่างเล็ก */
export async function iconPopover(page: Page, row: Locator, kind: 'lab' | 'imaging'): Promise<{ text: string; popover: Locator }> {
  await row.locator(`[data-kind="${kind}"]`).click();
  const popover = page.locator('.ant-popover').filter({ visible: true }).last();
  await expect(popover).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1_500);
  return { text: norm(await popover.innerText()), popover };
}

/** ดักผลบันทึกแบบคัดกรองรุ่นใหม่ (POST …/clinical-form-groups/<id>/saves) */
export function nextGroupSave(page: Page, timeout = 40_000): Promise<Response | undefined> {
  return page
    .waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(new URL(r.url()).pathname), { timeout })
    .catch(() => undefined);
}

/** กรอกแบบคัดกรองรุ่นใหม่ (Drawer ของคำขอ Walk-in) — ไม่กดบันทึก */
export async function fillWalkInScreening(page: Page, drawer: Locator, complaint: string, illness: string) {
  for (const [name, value] of [['arrival', 'walk'], ['care_needs', 'no-assistance-needed'], ['accompaniment', 'alone']] as const) {
    const select = drawer.locator(`mb-select[path$="arrival/${name}"]`).first();
    const label = (await select.locator(`mb-option[value="${value}"]`).first().getAttribute('label')) ?? '';
    await expect(async () => {
      await select.locator('[role="combobox"]').filter({ visible: true }).first().click({ force: true, timeout: 5_000 });
      await drawer.getByText(label, { exact: true }).filter({ visible: true }).first().click({ timeout: 5_000 });
      await expect(select).toContainText(label, { timeout: 3_000 });
    }, `เลือก ${name} = ${label}`).toPass({ timeout: 60_000 });
  }
  for (const [placeholder, value] of Object.entries(VITALS)) await drawer.locator(`input[placeholder="${placeholder}"]`).filter({ visible: true }).first().fill(value);
  await drawer.locator('select').filter({ hasText: 'Pain score' }).first().selectOption('2');
  await drawer.locator('textarea[placeholder="สรุปอาการและอื่น ๆ"]').filter({ visible: true }).first().fill(complaint);
  await drawer.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').filter({ visible: true }).first().fill(illness);
  await page.waitForTimeout(5_000); // รอเก็บร่างให้เสร็จก่อนกดบันทึก
}

/** ค้น Order → รอฟอร์มนิ่ง → เพิ่มลงตะกร้า (กดเร็วไปคำสั่งไม่ถูกส่ง) */
export async function addOrder(page: Page, code: string): Promise<Locator> {
  const main = page.getByRole('main');
  const box = main.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
  await box.click({ timeout: 60_000 });
  await box.fill('');
  await page.keyboard.type(code, { delay: 30 });
  const option = options(page).filter({ hasText: `[${code}]` }).first();
  await expect(option, `ค้นหา ${code} ต้องเจอ`).toBeVisible({ timeout: 30_000 });
  await option.click();
  const add = main.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
  await expect(add).toBeEnabled({ timeout: 30_000 });
  await page.waitForTimeout(5_000);
  await markEvidence(filled(box), expected(add));
  await snapEvidence(page, `ก่อนกด — เพิ่ม ${code}`);
  const upserted = graphqlMutation(page, 'UpsertOpdOrder', 40_000);
  await add.click();
  const body = (await (await upserted).json()) as { errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(`เพิ่ม ${code} ไม่สำเร็จ: ${body.errors.map((e) => e.message).join(' · ').slice(0, 300)}`);
  const row = main.getByRole('row').filter({ hasText: `[${code}]` }).first();
  await expect(row).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  return row;
}

/** ส่งคำสั่งทั้งหมดในตะกร้า */
export async function signOrdersNow(page: Page) {
  const signed = graphqlMutation(page, 'SignOPDOrders', 60_000);
  await page.getByRole('main').getByRole('button', { name: /ส่งคำสั่ง/ }).first().click();
  const body = (await (await signed).json()) as { data?: { signOPDOrders?: { accepted?: boolean } }; errors?: { message: string }[] };
  expect(body.data?.signOPDOrders?.accepted, `ส่งคำสั่งไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBe(true);
}
