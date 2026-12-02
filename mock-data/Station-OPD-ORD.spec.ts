import type { Browser, Locator, Page } from '@playwright/test';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { finishVideo } from '../helpers/functions/fixtures';
import { fetchActivityTasks } from '../helpers/functions/opd-activity';
import { capturePrintJobs, openRoleWindow, pdfPages } from '../helpers/functions/print-capture';
import { BizSim, type BugDef, type StepCtx } from './bizsim';
import {
  OPD, addProcedure, addSelectedDrug, amountDue, answerOrderAlert, chargeItems, createInvoicesOnly, deleteCartRows, dispensePrescription, payAllInCash, drugBadge, duePaForms, gotoEmr, gotoPharmacy,
  gotoLabWorklist, openCpoe, openProcedurePanel, openWalkInVisit, orderHomeMed, planRefill, procedureButton, recordAllergyOpd,
  requestDue, selectDrug, setVisitStatus, signOrders, type PrintCapture,
} from './bizsim-opd';
import { expect, test } from './fixtures';
import { screenAndReady } from './station-dx';
import { dockTab, fillEmrScreening, norm, openWalkIn, rightMenu, scheduleAndCheckIn, type NurVisit } from './station-nur';
import { closeRegVisit, options } from './station-reg';
import { SYSTEM } from './uat-er';

// หมวด ORD (สั่ง Order CPOE · 18 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 2 ธ.ค. 2026 (R277-5)
// ผู้ใช้เลือก: ครบ 18 ข้อ · DUE/PA ใช้ยาที่ตั้งไว้แล้วบน Prod (มี 15 + 2 ตัว ไม่ต้องแก้ทะเบียนยา) · ห้องยาสร้าง / ย้อนกลับใบยาได้ แล้วยกเลิกก่อนปิด Visit
// ยาที่สร้างใบยาต้องมี Stock (HiVentory) — PARACETAMOL 500 MG คงเหลือ 81,642 tablet (หน้าสร้างใบยา 2 ธ.ค.) · My Order Set "UATORD010" (id 40) สร้างไว้แล้วจากตัวสำรวจ
// ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-ORD-00x-<ลำดับ>" · Super_User = ดร. วิชัย · พยาบาล = บัญชี Nurse · ยกเลิก Order ที่ค้างก่อนปิด Visit เสมอ
// รันทีละข้อ เปิดจอ:
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-ORD --headed --grep "@ORD-001" --project=chrome --no-deps --output=.cache/run-ord

const ORD = {
  syrup: { code: 'MED0000624', name: 'PARACETAMOL SYRUP 250 MG/5 ML, 60 ML', qty: '1' },
  external: { code: 'MED0002001', name: 'PIROXICAM GEL 0.5%, 25 G', qty: '1' },
  externalMore: [
    { code: 'MED0001020', name: 'Methyl Salicylate Ointment Compound, 15 g', qty: '1' },
    { code: 'MED0001893', name: 'BRIMONIDINE 0.1%, 5 ML EYE DROP', qty: '1' },
    { code: 'MED0002518', name: 'SA 10% CREAM/15 GM', qty: '1' },
  ],
  pa: { code: 'MED0001507', name: 'IMATINIB 100 MG TABLET' },
  lab: { code: 'LAB0000001', name: 'Glucose in XXX specimen (32203)' },
  img: { code: 'IMG0000012', name: 'CHEST (41003) (1 Exp.)' },
  orderSet: { code: 'UATORD010', name: 'UAT ORD-010 ยา Lab IMG' },
};

/** ปัญหาเดิมในชีตสรุป (ORD-004 / 007 / XX) + ที่พบเพิ่มรอบนี้ */
const ORD_ISSUES = {
  duePaDoc: { title: 'สร้าง / เรียกดู / พิมพ์เอกสาร DUE / PA ประกอบการสั่งยาไม่ได้', module: 'ผู้ป่วยนอก / CPOE / DUE-PA', type: 'Bug', priority: 'High' },
  instrumentSection: { title: 'ยาแสดงซ้ำใน Section INSTRUMENT/MED SUPPLY ของรวมค่าใช้จ่าย (วันนี้)', module: 'ผู้ป่วยนอก / CPOE / รวมค่าใช้จ่าย', type: 'Bug', priority: 'High' },
  orderSheetHeader: { title: 'ใบคำสั่งยา / ใบคำสั่ง (Lab) หัวเอกสารเป็นโรงพยาบาลเอชแล็บ ไม่ใช่ รพ.สระบุรี', module: 'ผู้ป่วยนอก / CPOE / พิมพ์ใบคำสั่ง', type: 'Bug', priority: 'Medium' },
  orderSetNoProcedure: { title: 'Order Set ใส่หัตถการไม่ได้ (ประเภทมีแค่ ยา / รังสี / Lab)', module: 'ผู้ป่วยนอก / Order Set', type: 'Bug', priority: 'Medium' },
  compoundMaster: { title: 'ยังไม่มียาที่ตั้ง Compound ได้ใน Master ยา (สั่งยาผสมไม่ได้)', module: 'ทะเบียนยา / Compound', type: 'Data Config', priority: 'Medium' },
} satisfies Record<string, BugDef>;

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(45 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const open = new Map<string, string>();
  return { run, authorization, print, open };
}
type Case = Awaited<ReturnType<typeof startCase>>;

async function finishCase(page: Page, run: BizSim, open: Map<string, string>) {
  for (const [vn, hn] of [...open]) {
    await run.step(`ปิด Visit ${vn} ท้ายข้อ`, async (s) => {
      s.note(await closeRegVisit(page, hn, vn));
      open.delete(vn);
    }, { pre: true });
  }
  for (const [vn, hn] of open) console.log(`  ⚠ Visit ยังเปิดอยู่: HN ${hn} VN ${vn}`);
  console.log(`  ผล: ${await run.save()}`);
}

/** ขั้นเตรียม: ผู้ป่วยใหม่ + Visit Walk-in + ลงตาราง + เช็คอิน + คัดกรอง + พร้อมตรวจ → EMR แผงคำสั่งการรักษา */
async function prepare(c: Case, page: Page, caseId: string): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step('เตรียม: ผู้ป่วยใหม่ + Visit + ลงตาราง + เช็คอิน', async (s) => {
    v = await openWalkIn(page, c.authorization(), c.print, caseId);
    c.open.set(v.vn, v.hn);
    Object.assign(c.run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}`, gender: v.patient.gender });
    s.note(`HN ${v.hn} · VN ${v.vn} · EN ${v.en}`);
    s.note(await scheduleAndCheckIn(page, v));
    s.provide('visit');
  }, { pre: true });
  await c.run.step('เตรียม: คัดกรอง (V/S) + สถานะ พร้อมตรวจ → แผงคำสั่งการรักษา', async (s) => {
    s.note(await screenAndReady(page, v!, caseId));
    await cpoe(page, v!);
    s.provide('ready');
  }, { pre: true, needs: ['visit'] });
  return v;
}

/** คัดกรอง + พร้อมตรวจ โดยเปิด EMR จาก URL ของ Visit ตรง ๆ (Visit ที่ 2 ของผู้ป่วยเดิม — รายการผู้ป่วยนอกมีแถว Visit แรกด้วย คลิกจากรายการแล้วค้าง · ORD-009 2 ธ.ค.) */
async function screenDirect(page: Page, v: { hn: string; vn: string; en: string }, caseId: string): Promise<string> {
  const form = page.locator('sbh-general-opd-pre-assessment-v2').filter({ visible: true }).last();
  for (let attempt = 1; ; attempt++) {
    try {
      await gotoEmr(page, v.hn, v.vn, v.en);
      await rightMenu(page, 'ฟอร์มคัดกรอง');
      await expect(dockTab(page, 'ฟอร์มคัดกรอง')).toBeVisible({ timeout: 60_000 });
      await fillEmrScreening(form, 'ปวดหัว 1 วัน', `ปวดหัว 1 วัน ไม่มีไข้ (${caseId} Visit 2)`);
      break;
    } catch (e) {
      if (attempt >= 2) throw e;
      await page.goto('/cortex/apps');
      await page.waitForTimeout(3_000);
    }
  }
  const save = main(page).getByRole('button', { name: /บันทึก/ }).filter({ visible: true }).and(page.locator('button:has-text("บันทึก")')).filter({ hasNotText: 'Note to nurse' }).first();
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_pre_assessment_v2'),
    { timeout: 40_000 },
  );
  await save.click();
  const res = await saved;
  expect(res.status(), `บันทึกฟอร์มคัดกรอง ${res.status()}`).toBe(201);
  await page.waitForTimeout(3_000);
  // เปลี่ยนสถานะบน Prod ไม่ติดเป็นครั้งคราว (ORD-009 2 ธ.ค. 22:5x) → โหลดใหม่แล้วลองอีกครั้ง · ไม่ติดก็ไปต่อ (Remed ไม่ต้องใช้สถานะพร้อมตรวจ)
  const status = await setVisitStatus(page, 'พร้อมตรวจ').then(() => 'พร้อมตรวจ', async () => {
    await page.reload();
    await page.waitForTimeout(8_000);
    return setVisitStatus(page, 'พร้อมตรวจ').then(() => 'พร้อมตรวจ (รอบ 2)', () => 'เปลี่ยนเป็นพร้อมตรวจไม่ติด (ข้าม)');
  });
  await snapEvidence(page, 'Visit 2 คัดกรองแล้ว');
  return `Visit 2 คัดกรอง ${res.status()} · สถานะ ${status}`;
}

/** เปิด EMR ของ Visit แล้วแผงคำสั่งการรักษา (เมาส์ออกจากแถบเมนูขวา — แถบกางทับปุ่มในแถว) */
async function cpoe(page: Page, v: { hn: string; vn: string; en: string }) {
  await gotoEmr(page, v.hn, v.vn, v.en);
  await openCpoe(page);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(2_000);
}

const main = (page: Page) => page.getByRole('main');
const cartRow = (page: Page, code: string): Locator => main(page).getByRole('row').filter({ hasText: `[${code}]` }).first();
const rowText = async (row: Locator) => norm(await row.innerText());

/** ปุ่มในแถว (แก้ไข / ยกเลิก) — กดผ่าน DOM เพราะแถบเมนูขวากางทับ */
async function rowButton(page: Page, code: string, name: 'แก้ไข' | 'ยกเลิก') {
  const b = cartRow(page, code).getByRole('button', { name });
  return { button: b, enabled: await b.isEnabled().catch(() => false) };
}

/** ยกเลิก Order ที่ส่งแล้ว (ปุ่ม ยกเลิก → ยืนยัน) → ส่งคำสั่งถ้ายังมีค้าง · คืน true ถ้าแถวหาย */
async function cancelOrder(page: Page, code: string): Promise<boolean> {
  const row = cartRow(page, code);
  if (!(await row.isVisible().catch(() => false))) return true;
  const { button, enabled } = await rowButton(page, code, 'ยกเลิก');
  if (!enabled) {
    // แถวที่ยังไม่ส่ง (ตะกร้า) ลบด้วยไอคอนถังขยะ
    await deleteCartRows(page, code).catch(() => undefined);
    return !(await row.isVisible().catch(() => false));
  }
  await page.mouse.move(400, 600);
  await button.evaluate((el) => (el as HTMLElement).click());
  const pop = page.locator('.ant-popover:visible, .ant-popconfirm:visible, .ant-modal:visible').last();
  await expect(pop).toBeVisible({ timeout: 10_000 });
  await pop.getByRole('button', { name: /ยืนยัน/ }).first().click();
  await page.waitForTimeout(4_000);
  // ยกเลิกแล้วต้อง "ส่งคำสั่ง" อีกครั้งถึงมีผล (ไม่ส่ง = Order ยังค้างที่ห้องยา · พบ 2 ธ.ค.)
  const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
  if (await send.isEnabled().catch(() => false)) await sign(page, 'ยกเลิก Order (Station-OPD ORD)').catch(() => undefined);
  return !(await row.isVisible().catch(() => false));
}

/** ส่งคำสั่ง (กดผ่าน DOM) → signOPDOrders accepted */
async function sign(page: Page, reason = 'Station-OPD ORD'): Promise<{ accepted: boolean; error?: string }> {
  await page.mouse.move(400, 600);
  const r = await signOrders(page, reason);
  return { accepted: r.accepted, error: r.error };
}

/** ส่วน รวมค่าใช้จ่าย (วันนี้) → ข้อความตาราง + ตาราง */
async function todayTotal(page: Page): Promise<{ text: string; table: Locator; rows: string[] }> {
  const title = main(page).getByText(/รวมค่าใช้จ่าย \(วันนี้\)/).filter({ visible: true }).first();
  await expect(title).toBeVisible({ timeout: 60_000 });
  await title.scrollIntoViewIfNeeded();
  const table = title.locator('xpath=following::table[1]');
  const rows = (await table.locator('tbody tr').allInnerTexts()).map(norm).filter(Boolean);
  return { text: norm(await table.innerText()), table, rows };
}

/** ORD-XX: ยาไปโผล่ใน INSTRUMENT/MED SUPPLY ของรวมค่าใช้จ่าย (วันนี้) */
async function checkInstrument(s: StepCtx, page: Page, when: string) {
  const t = await todayTotal(page);
  const inst = t.rows.find((r) => /INSTRUMENT/i.test(r));
  const med = t.rows.find((r) => /MEDICATION/i.test(r));
  s.note(`รวมค่าใช้จ่าย (วันนี้) ${when}: ${t.rows.join(' | ')}`);
  if (inst) await s.bug(ORD_ISSUES.instrumentSection, `${when} รวมค่าใช้จ่าย (วันนี้) มีแถว "${inst}" เพิ่มจาก "${med ?? '-'}" (สั่งแค่ยา · หน้าการเงินมียาแถวเดียว)`, { target: t.table.locator('tr').filter({ hasText: /INSTRUMENT/i }).first() });
  return t;
}

/** ปุ่ม `พิมพ์ใบคำสั่ง` → งานพิมพ์ใหม่ → ข้อความ PDF แต่ละใบ */
async function printOrderSheets(page: Page, print: PrintCapture): Promise<{ docs: string[]; notice: Locator; button: Locator }> {
  const before = print.jobs.length;
  const button = main(page).locator('button').filter({ hasText: 'พิมพ์ใบคำสั่ง' }).filter({ visible: true }).last();
  await button.scrollIntoViewIfNeeded();
  await page.mouse.move(400, 600);
  await markEvidence(expected(button)).catch(() => undefined);
  await snapEvidence(page, 'ก่อนกด — พิมพ์ใบคำสั่ง').catch(() => undefined);
  // evaluate(click) ค้างบน Prod (ORD-011 2 ธ.ค.) → dispatchEvent แล้วสำรองด้วย click แบบ force
  await button.dispatchEvent('click').catch(() => button.click({ force: true }));
  await expect.poll(() => print.jobs.length, { timeout: 30_000 }).toBeGreaterThan(before);
  await page.waitForTimeout(4_000);
  const docs: string[] = [];
  for (const j of print.jobs.slice(before)) docs.push(norm((await pdfPages(j.pdf).catch(() => ['(อ่าน PDF ไม่ได้)'])).join(' ')));
  const notice = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /พิมพ์/ }).first();
  return { docs, notice, button };
}

/** หัวเอกสารของใบคำสั่ง — ใบที่ไม่ใช่ รพ.สระบุรี */
async function checkSheetHeaders(s: StepCtx, page: Page, docs: string[], target: Locator) {
  for (const d of docs) s.note(`เอกสาร: ${d.slice(0, 160)}`);
  const wrong = docs.filter((d) => /เอชแล็บ|รองเมือง/.test(d.slice(0, 120)));
  if (wrong.length) await s.bug(ORD_ISSUES.orderSheetHeader, `พิมพ์ใบคำสั่ง ${docs.length} ใบ — ${wrong.length} ใบหัวเอกสารเป็น "โรงพยาบาลเอชแล็บ 2/4 รองเมือง ปทุมวัน" (${wrong.map((d) => d.slice(0, 18)).join(' / ')})`, { target });
}

/** ห้อง Lab (ห้องปฏิบัติการ ชั้น 6) แท็บ รอเช็คอิน → แถวของ HN (labWorklistStatus เดิมค้างที่ evaluate บน Prod 2 ธ.ค.) */
async function labTask(page: Page, hn: string): Promise<{ task: boolean; row: Locator }> {
  await gotoLabWorklist(page);
  const tab = main(page).getByRole('tab', { name: /^รอเช็คอิน/ });
  await tab.click();
  await page.waitForTimeout(3_000);
  const search = main(page).getByPlaceholder('ค้นหา HN');
  if (await search.isVisible().catch(() => false)) {
    await search.fill(hn);
    await search.press('Enter');
    await page.waitForTimeout(3_000);
  }
  const row = main(page).getByText(`HN ${hn}`).filter({ visible: true }).first();
  const task = await row.waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await markEvidence(expected(task ? row : tab)).catch(() => undefined);
  await snapEvidence(page, 'ห้อง Lab — รอเช็คอิน').catch(() => undefined);
  return { task, row };
}

// ---------- ห้องยา ----------
/** หน้าเลือกห้องยาบน Prod โหลดได้นานเกิน 20 วิ (ORD-001 2 ธ.ค.) → รอ combobox ก่อน แล้วใช้ gotoPharmacy (ลองซ้ำ 1 ครั้ง) */
async function openPharmacy(page: Page) {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.goto('/cortex/pharmacy/select-location');
      await main(page).getByRole('combobox').first().waitFor({ timeout: 150_000 });
      await gotoPharmacy(page);
      return;
    } catch (e) {
      if (attempt >= 2) throw e;
    }
  }
}
/** ห้องยาชั้น 1 แท็บ Order รอยืนยัน → แถว HN → หน้าสร้างใบยา (ไม่กดสร้าง) → ข้อความแถวยา */
async function pharmacyPending(page: Page, hn: string): Promise<{ rows: string[]; create: Locator; found: boolean; row: Locator }> {
  await openPharmacy(page);
  // รายการ Order รอยืนยันมีผู้ป่วยค้างจำนวนมาก ผู้ป่วยใหม่ตกหน้าแรก → ค้นด้วย HN ก่อน (ORD-016 2 ธ.ค.)
  const search = main(page).getByPlaceholder('ค้นหา VN, HN');
  if (await search.waitFor({ timeout: 60_000 }).then(() => true, () => false)) {
    await search.fill(hn);
    await search.press('Enter');
    await page.waitForTimeout(3_000);
  }
  const row = main(page).getByRole('row').filter({ hasText: `HN ${hn}` }).first();
  const found = await row.waitFor({ timeout: 60_000 }).then(() => true, () => false);
  const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
  if (!found) return { rows: [], create, found, row };
  await row.locator('td').nth(4).click();
  if (!(await create.isVisible({ timeout: 0 }).catch(() => false)) && !(await create.waitFor({ timeout: 60_000 }).then(() => true, () => false))) return { rows: [], create, found, row };
  await page.waitForTimeout(3_000);
  const rows = (await main(page).getByRole('row').filter({ hasText: '[MED' }).allInnerTexts()).map(norm);
  return { rows, create, found, row };
}

/** สร้างใบยาจากหน้าสร้างใบยาที่เปิดอยู่ → เลขใบยา */
async function createRx(page: Page): Promise<{ id?: string; status: number; body: string; url: string }> {
  const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
  await markEvidence(expected(main(page).getByRole('row').filter({ hasText: '[MED' }).first()), expected(create));
  await snapEvidence(page, 'ก่อนกด — สร้างใบยา');
  const created = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/cortex-api/opd/prescriptions', { timeout: 90_000 });
  await create.click();
  const res = await created;
  const body = await res.text().catch(() => '');
  await page.waitForTimeout(6_000);
  let id: string | undefined;
  try { id = (JSON.parse(body) as { prescriptionId?: string }).prescriptionId; } catch { /* error body */ }
  return { id, status: res.status(), body: body.slice(0, 300), url: page.url() };
}

/** แท็บใบยารอจัด → ใบยา → ปุ่ม ย้อนกลับ ▾ → เมนู (ย้อนกลับ ไปแก้ไข / ยกเลิกใบยา) */
async function rxMenu(page: Page, hn: string, id: string, item: 'ย้อนกลับ ไปแก้ไข' | 'ยกเลิกใบยา') {
  const no = id.split('-').pop() ?? '';
  if (!/\/pharmacy\/opd\/medication-orders/.test(page.url())) await openPharmacy(page);
  await page.getByRole('tab', { name: /ใบยารอจัด/ }).click();
  await page.waitForTimeout(2_500);
  const search = main(page).getByPlaceholder('ค้นหา VN, HN');
  await search.fill(hn);
  await search.press('Enter');
  await page.waitForTimeout(3_000);
  const row = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: hn }).filter({ hasText: no }).first();
  await expect(row, `ใบยา ${id} ต้องอยู่แท็บใบยารอจัด`).toBeVisible({ timeout: 60_000 });
  await row.locator('td').nth(3).click();
  await page.waitForURL(/preset=pharmacyViewPrescription/, { timeout: 60_000 });
  await expect(main(page).getByText(`ใบยาเลขที่ ${no}`).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  const back = main(page).getByRole('button', { name: /ย้อนกลับ/ }).filter({ visible: true }).last();
  await back.click();
  const menuItem = page.locator('.ant-dropdown:visible [role=menuitem]').filter({ hasText: item }).first();
  await expect(menuItem).toBeVisible({ timeout: 10_000 });
  await markEvidence(expected(main(page).getByText(`ใบยาเลขที่ ${no}`).first()), expected(menuItem));
  await snapEvidence(page, `ก่อนกด — ${item}`);
  return menuItem;
}

async function revertRx(page: Page, hn: string, id: string): Promise<number> {
  const item = await rxMenu(page, hn, id, 'ย้อนกลับ ไปแก้ไข');
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/prescriptions/${id}/decompose`), { timeout: 60_000 });
  await item.click();
  const status = (await res).status();
  await page.waitForTimeout(4_000);
  return status;
}

async function cancelRx(page: Page, hn: string, id: string): Promise<number> {
  const item = await rxMenu(page, hn, id, 'ยกเลิกใบยา');
  await item.click();
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'เหตุผลที่ยกเลิก' });
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await dialog.locator('.ant-select').first().click();
  await options(page).filter({ hasText: 'เปลี่ยนแปลงคำสั่งการรักษา' }).first().click();
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/prescriptions/${id}/cancel`), { timeout: 60_000 });
  await dialog.getByRole('button', { name: 'ยืนยัน' }).click();
  const status = (await res).status();
  await page.waitForTimeout(3_000);
  return status;
}

/** แก้จำนวนยาของแถวที่ส่งแล้ว (ปุ่ม แก้ไข → ฟอร์มยา → จำนวนที่จ่าย → บันทึก) */
async function editDrugQty(page: Page, code: string, qty: string): Promise<string> {
  const { button, enabled } = await rowButton(page, code, 'แก้ไข');
  if (!enabled) throw new Error(`ปุ่มแก้ไขของ ${code} กดไม่ได้`);
  await button.evaluate((el) => (el as HTMLElement).click());
  await page.mouse.move(400, 600);
  const qtyBox = main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
  await expect(qtyBox).toBeVisible({ timeout: 30_000 });
  // ฟอร์มเติมค่าเดิมตามหลัง — กรอกเร็วไปค่าเดิมทับ (ORD-016 รอบ 2 ธ.ค. 19:42) → รอค่าเดิมขึ้นก่อน
  await expect(qtyBox).not.toHaveValue('', { timeout: 20_000 }).catch(() => undefined);
  await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(3_000);
  await main(page).getByText('ประเภทการใช้', { exact: true }).click().catch(() => undefined);
  await qtyBox.fill(qty);
  await page.waitForTimeout(800);
  const save = main(page).locator('button').filter({ hasText: /^\s*บันทึก\s*$/ }).filter({ visible: true }).first();
  await markEvidence(filled(qtyBox), expected(save));
  await snapEvidence(page, `ก่อนกด — บันทึกแก้ไข ${code} จำนวน ${qty}`);
  await save.click();
  await page.waitForTimeout(5_000);
  return rowText(cartRow(page, code));
}

// =====================================================================================

test(`ORD-001 สั่งยากลับบ้าน (Home med) (${SYSTEM})`, { tag: '@ORD-001' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-001', 'สั่งยากลับบ้าน (Home med)');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'ORD-001');
    await run.step('1-3 ค้นหายา เลือก Home med ระบุวิธีใช้ / จำนวน / หมายเหตุ แล้วเพิ่ม order', async (s) => {
      const { code, name, qty } = OPD.homeMed;
      await selectDrug(page, code);
      const home = main(page).locator('.ant-radio-wrapper, .ant-radio-button-wrapper').filter({ hasText: /^Home med$/ }).filter({ visible: true }).first();
      if (!(await home.locator('input').isChecked())) await home.click();
      const remark = main(page).getByPlaceholder(/ระบุวิธีใช้เพิ่มเติม/).first();
      if (await remark.isVisible().catch(() => false)) await remark.fill('ทานหลังอาหารทันที (ORD-001)');
      await markEvidence(expected(home), filled(remark));
      const added = await addSelectedDrug(page, code, qty);
      if (added.alert) s.note(`หน้าต่างเตือน: ${(await answerOrderAlert(page, 'ORD-001')).text.slice(0, 100)}`);
      const text = await rowText(added.row);
      s.note(`ตะกร้า: ${text}`);
      expect(text, 'แถวต้องเป็น Home med').toContain('Home med');
      await markEvidence(expected(added.row));
      s.note(`${code} ${name} × ${qty} · Home med · วิธีใช้เพิ่มเติม "ทานหลังอาหารทันที"`);
      s.provide('cart');
    }, { needs: ['ready'] });
    await run.step('4 กดปุ่ม Sign ส่งคำสั่งไปห้องยา', async (s) => {
      const r = await sign(page);
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.note('ส่งคำสั่ง (signOPDOrders accepted)');
      const p = await pharmacyPending(page, v!.hn);
      expect(p.found, 'ห้องยาชั้น 1 ต้องเห็นผู้ป่วยในแท็บ Order รอยืนยัน').toBe(true);
      await markEvidence(expected(main(page).getByRole('row').filter({ hasText: `[${OPD.homeMed.code}]` }).first()));
      await snapEvidence(page, 'ห้องยา — Order รอยืนยัน');
      s.note(`ห้องยาเห็น: ${p.rows.join(' | ').slice(0, 220)}`);
      s.provide('signed');
    }, { needs: ['cart'] });
    await run.step('5 ตรวจสอบรายการและราคาในส่วน รวมค่าใช้จ่าย (วันนี้)', async (s) => {
      await cpoe(page, v!);
      const t = await checkInstrument(s, page, 'หลังส่งคำสั่ง');
      const med = t.rows.find((r) => /MEDICATION/.test(r)) ?? '';
      await markEvidence(expected(t.table));
      await snapEvidence(page, 'รวมค่าใช้จ่าย (วันนี้)');
      expect(med, 'ต้องมีแถว MEDICATION 10.00').toMatch(/10\.00/);
    }, { needs: ['signed'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note((await cancelOrder(page, OPD.homeMed.code)) ? 'ยกเลิก Order ยาแล้ว' : 'ยกเลิกไม่ได้ / แถวยังอยู่');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-002 สั่งยาหลายรูปแบบ (ยาเม็ด / ยาน้ำ / ยาใช้ภายนอก / ยาฉีด) (${SYSTEM})`, { tag: '@ORD-002' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-002', 'สั่งยาหลายรูปแบบ (ยาเม็ด / ยาน้ำ / ยาใช้ภายนอก / ยาฉีด)');
  const { run } = c;
  const drugs = [
    { kind: 'ยาเม็ด', ...OPD.homeMed },
    { kind: 'ยาน้ำ', ...ORD.syrup },
    { kind: 'ยาใช้ภายนอก', ...ORD.external },
    { kind: 'ยาฉีด', ...OPD.stat },
  ];
  try {
    const v = await prepare(c, page, 'ORD-002');
    await run.step('1 สั่งยาเม็ด / ยาน้ำ / ยาใช้ภายนอก / ยาฉีด อย่างละ 1 รายการ พร้อมวิธีใช้', async (s) => {
      const failed: string[] = [];
      for (const d of drugs) {
        // ยาใช้ภายนอก: ลองหลายตัว (MED0001020 / MED0002001 เพิ่มลงตะกร้าไม่ได้ในรอบก่อน) — เก็บข้อความที่หน้าจอบอกไว้ทุกตัว
        const tries = d.kind === 'ยาใช้ภายนอก' ? [d, ...ORD.externalMore.slice(1, 2)] : [d];
        let ok = false;
        for (const t of tries) {
          await s.point(`${d.kind} ${t.code}`);
          await selectDrug(page, t.code);
          await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
          const added = await addSelectedDrug(page, t.code, t.qty).catch(async (e: Error) => {
            const form = main(page).locator('form').filter({ hasText: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
            const msgs = (await page.locator('.ant-form-item-explain-error:visible, .ant-alert:visible, .ant-message-notice, .ant-notification-notice').allInnerTexts()).map(norm).filter(Boolean);
            const calc = norm(await form.getByText(/การคำนวณขนาดยา|ไม่สามารถคำนวณ/).first().innerText().catch(() => ''));
            // กดซ้ำแบบดักทุก request ที่ตามมา (graphql / REST) — ดูว่าระบบตอบอะไร
            const seen: string[] = [];
            const onRes = async (r: import('@playwright/test').Response) => {
              if (r.request().method() === 'GET') return;
              const body = await r.text().catch(() => '');
              if (/graphql/.test(r.url()) && !/upsert|errors/i.test(body)) return;
              seen.push(`${new URL(r.url()).pathname} ${r.status()} ${body.slice(0, 500)}`);
            };
            page.on('response', onRes);
            const addBtn = form.getByRole('button', { name: /เพิ่มลงตะกร้า/ });
            const enabled = await addBtn.isEnabled().catch(() => false);
            await addBtn.evaluate((el) => (el as HTMLElement).click()).catch(() => undefined);
            await page.waitForTimeout(8_000);
            page.off('response', onRes);
            const dialogs = (await page.getByRole('dialog').filter({ visible: true }).allInnerTexts()).map(norm).filter(Boolean);
            const inCart = await cartRow(page, t.code).isVisible().catch(() => false);
            failed.push(`${t.code} กดซ้ำ (DOM click · ปุ่ม${enabled ? 'กดได้' : 'ปิดอยู่'}) → ${inCart ? 'เข้าตะกร้าแล้ว' : 'ยังไม่เข้า'} · response: ${seen.join(' || ').slice(0, 900) || '(ไม่มี request)'} · dialog: ${dialogs.join(' | ').slice(0, 160) || '-'}`);
            failed.push(`${t.code} ${t.name}: กดเพิ่มลงตะกร้าแล้วไม่เข้าตะกร้า · ${[calc, ...msgs].filter(Boolean).join(' | ').slice(0, 260) || e.message.slice(0, 120)}`);
            await markEvidence(expected(form.getByRole('button', { name: /เพิ่มลงตะกร้า/ })));
            await snapEvidence(page, `${t.code} เพิ่มลงตะกร้าไม่ได้`);
            return undefined;
          });
          if (!added) continue;
          if (added.alert) s.note(`${t.code} หน้าต่างเตือน: ${(await answerOrderAlert(page, 'ORD-002')).text.slice(0, 80)}`);
          s.note(`${d.kind}: ${await rowText(added.row)}`);
          await markEvidence(expected(added.row));
          ok = true;
          d.code = t.code;
          break;
        }
        if (!ok) failed.push(`${d.kind}: เพิ่มลงตะกร้าไม่ได้ทุกตัวที่ลอง`);
      }
      for (const f of failed) s.note(f);
      s.provide('cart');
      if (failed.some((f) => /ทุกตัวที่ลอง/.test(f))) throw new Error(failed.filter((f) => /ทุกตัวที่ลอง/.test(f)).join(' · '));
    }, { needs: ['ready'] });
    await run.step('2 กดปุ่มเพิ่ม order แล้วกดปุ่ม Sign', async (s) => {
      const r = await sign(page);
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      await page.waitForTimeout(3_000);
      for (const d of drugs) await expect(cartRow(page, d.code), `${d.code} ต้องอยู่ในรายการ`).toBeVisible();
      await markEvidence(...drugs.map((d) => expected(cartRow(page, d.code))));
      await snapEvidence(page, 'ส่งคำสั่งครบ 4 รูปแบบ');
      s.note('ส่งคำสั่งครบ 4 รูปแบบ (signOPDOrders accepted)');
      s.provide('signed');
    }, { needs: ['cart'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      for (const d of drugs) s.note(`${d.code}: ${(await cancelOrder(page, d.code)) ? 'ยกเลิกแล้ว' : 'ยกเลิกไม่ได้'}`);
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-003 สั่งยา Stat (${SYSTEM})`, { tag: '@ORD-003' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-003', 'สั่งยา Stat');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'ORD-003');
    await run.step('1-4 เลือกสั่งยาเป็น Stat ระบุวิธีใช้ / จำนวน เพิ่ม order แล้วรายการแสดงสถานะ Stat', async (s) => {
      // addStatDrug เดิม (input id$=isStat) ติ๊กไม่ติดบน Prod 2 ธ.ค. → คลิกที่ป้าย STAT ของฟอร์มยาแล้วยืนยันว่าติ๊กแล้ว
      await selectDrug(page, OPD.stat.code);
      await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(2_000);
      const usageBox = main(page).getByRole('textbox', { name: /^\* วิธีใช้/ });
      const before = await usageBox.inputValue();
      const label = main(page).locator('label').filter({ hasText: /^\s*STAT\s*$/ }).filter({ visible: true }).first();
      const box = label.locator('input[type=checkbox]');
      await label.click();
      await expect(box, 'ช่อง STAT ต้องถูกติ๊ก').toBeChecked({ timeout: 10_000 });
      await page.waitForTimeout(1_500);
      const usage = await usageBox.inputValue();
      await markEvidence(expected(label), expected(usageBox));
      await snapEvidence(page, `${OPD.stat.code} — ติ๊ก STAT`);
      s.note(`${OPD.stat.code} ${OPD.stat.name} · ติ๊ก STAT → วิธีใช้ "${usage.slice(0, 90)}" (ก่อนติ๊ก "${before.slice(0, 60)}")`);
      const added = await addSelectedDrug(page, OPD.stat.code, OPD.stat.qty);
      if (added.alert) await answerOrderAlert(page, 'ORD-003');
      const text = await rowText(added.row);
      s.note(`ตะกร้า: ${text}`);
      await markEvidence(expected(added.row));
      s.provide('cart');
      if (!/stat|ทันที/i.test(text)) throw new Error(`ติ๊ก STAT แล้ว แถวในรายการไม่แสดงสถานะ Stat: "${text.slice(0, 140)}"`);
    }, { needs: ['ready'] });
    await run.step('5 กดปุ่ม Sign', async (s) => {
      const r = await sign(page);
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      await markEvidence(expected(cartRow(page, OPD.stat.code)));
      await snapEvidence(page, 'ส่งคำสั่งยา Stat');
      s.note(`ส่งคำสั่งแล้ว: ${await rowText(cartRow(page, OPD.stat.code))}`);
      s.provide('signed');
    }, { needs: ['cart'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note((await cancelOrder(page, OPD.stat.code)) ? 'ยกเลิก Order ยาแล้ว' : 'ยกเลิกไม่ได้');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-004 สั่งยาแบบ Refill (${SYSTEM})`, { tag: '@ORD-004' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-004', 'สั่งยาแบบ Refill');
  const { run } = c;
  const drug = OPD.refill;
  try {
    const v = await prepare(c, page, 'ORD-004');
    await run.step('1 ค้นหารายการยาและระบุวิธีใช้', async (s) => {
      await selectDrug(page, drug.code);
      const added = await addSelectedDrug(page, drug.code, drug.total);
      if (added.alert) await answerOrderAlert(page, 'ORD-004');
      s.note(`${drug.code} ${drug.name} ยอด ${drug.total}: ${await rowText(added.row)}`);
      s.provide('cart');
    }, { needs: ['ready'] });
    await run.step('2-3 กำหนด Refill Number แล้วค่าที่กำหนดแสดงในรายการยาใน Order Basket', async (s) => {
      const plan = await planRefill(page, drug);
      s.note(`Refill ${drug.rounds.length} รอบ × ${drug.rounds[0]} ทุก ${drug.everyDays} วัน → tooltip "${plan.tooltip}" · ปุ่ม ${plan.button}`);
      s.note(`หน้าต่างจัดการการเติมยา: ${plan.dialogText.slice(0, 200)}`);
      const want = `${Number(drug.total) - drug.rounds.reduce((a, b) => a + Number(b), 0)} / ${drug.total} · Refill 0 of ${drug.rounds.length}`;
      expect(plan.tooltip, 'ค่าที่กำหนดต้องแสดงในรายการยาของ Order Basket').toBe(want);
      s.provide('plan');
    }, { needs: ['cart'] });
    await run.step('4 กดปุ่มเพิ่ม order แล้วกดปุ่ม Sign', async (s) => {
      const r = await sign(page, 'ORD-004 Refill');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      await page.waitForTimeout(3_000);
      await markEvidence(expected(cartRow(page, drug.code)), expected(main(page).getByRole('button', { name: /^refill \(\d+\)$/ })));
      await snapEvidence(page, 'ส่งคำสั่งยา Refill');
      s.note(`ส่งคำสั่งแล้ว: ${await rowText(cartRow(page, drug.code))}`);
      s.provide('signed');
    }, { needs: ['plan'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note((await cancelOrder(page, drug.code)) ? 'ยกเลิก Order ยาแล้ว' : 'ยกเลิกไม่ได้');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-005 สั่งยา Compound (ยาผสม) (${SYSTEM})`, { tag: '@ORD-005' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-005', 'สั่งยา Compound (ยาผสม)');
  const { run } = c;
  try {
    await page.goto('/cortex/apps');
    await run.step('1 เลือกสั่งยาแบบ Compound (ต้องมียาที่ตั้ง Compound ได้ใน Master)', async (s) => {
      // สแกนทะเบียนยา Prod (อ่านอย่างเดียว · ตัวสำรวจ 2 ธ.ค. 2026): ยา active 4,045 ตัว compoundable = 0
      const scan = await page.evaluate(async (auth) => {
        const ids: number[] = [];
        for (let p = 1; ; p++) {
          const r = await fetch(`/cortex-api/medications?page=${p}&perPage=100&sort=updatedAt.desc&categoryOrderType=MEDICATION`, { headers: { Authorization: auth } });
          const j = (await r.json()) as { data: { id: number; active: boolean }[]; _metadata: { totalPage: number } };
          ids.push(...j.data.filter((m) => m.active).map((m) => m.id));
          if (p >= j._metadata.totalPage) break;
        }
        let compoundable = 0;
        for (let i = 0; i < ids.length; i += 10) {
          const part = await Promise.all(ids.slice(i, i + 10).map((id) => fetch(`/cortex-api/medications/${id}`, { headers: { Authorization: auth } }).then((r) => r.text()).catch(() => '')));
          compoundable += part.filter((t) => /"compoundable":true/.test(t)).length;
        }
        return { active: ids.length, compoundable };
      }, c.authorization());
      s.note(`ทะเบียนยา Prod: ยา active ${scan.active} ตัว · ตั้ง compoundable ${scan.compoundable} ตัว (สวิตช์ "สั่งแบบ Compound" ในฟอร์มยาขึ้นเฉพาะยาที่ compoundable)`);
      if (!scan.compoundable) s.na(`ยังไม่มียาที่ตั้ง Compound ได้ใน Master ยา Prod (0 / ${scan.active}) — สั่งยาผสมไม่ได้ ตรงกับ Note เดิม "รอทดสอบหลัง Master Data เสร็จ"`);
      throw new Error(`มียาที่ตั้ง Compound ได้ ${scan.compoundable} ตัว — สคริปต์ยังไม่รองรับขั้นสั่งยาผสม (ต้องสำรวจหน้าจอก่อน)`);
    });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-006 สั่งยานอกบัญชียาหลัก (A-F) (${SYSTEM})`, { tag: '@ORD-006' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-006', 'สั่งยานอกบัญชียาหลัก หรือยาประเภทอื่นๆ (A-F)');
  const { run } = c;
  const { code, name, qty } = OPD.ned;
  try {
    const v = await prepare(c, page, 'ORD-006');
    await run.step('1-2 สั่งยานอกบัญชียาหลัก เลือกเหตุผล A-F และระบบแสดงบัญชียา', async (s) => {
      await selectDrug(page, code);
      const ned = drugBadge(page, 'NED');
      await expect(ned, 'ฟอร์มยาต้องแสดงบัญชียา (NED)').toBeVisible();
      const reason = drugBadge(page, /^[A-F] - /);
      const reasonText = (await reason.innerText().catch(() => '')).trim();
      await markEvidence(expected(ned), expected(reason));
      await snapEvidence(page, `${code} — ป้าย NED + เหตุผล`);
      s.note(`${code} ${name}: บัญชียา "NED" · เหตุผลยานอกบัญชี "${reasonText || '-'}"`);
      if (!reasonText) throw new Error('ฟอร์มยาไม่มีเหตุผลยานอกบัญชี A-F ให้เลือก / แสดง');
      s.provide('form');
    }, { needs: ['ready'] });
    await run.step('3 ราคา / เครดิต / ต้องชำระ คำนวณถูกต้องตามสิทธิ', async (s) => {
      const added = await addSelectedDrug(page, code, qty);
      if (added.alert) await answerOrderAlert(page, 'ORD-006');
      const text = await rowText(added.row);
      const money = text.match(/(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s*$/);
      expect(money, `แถวต้องมี ราคาต่อหน่วย / รวม / เครดิต / ต้องชำระ: "${text}"`).toBeTruthy();
      const [unit, total, credit, pay] = money!.slice(1).map((x) => Number(x.replace(/,/g, '')));
      await markEvidence(expected(added.row));
      s.note(`ตะกร้า: ${qty} × ${unit.toFixed(2)} = ${total.toFixed(2)} · เครดิต (UC) ${credit.toFixed(2)} · ต้องชำระ ${pay.toFixed(2)}`);
      expect(total).toBeCloseTo(unit * Number(qty), 2);
      expect(credit + pay).toBeCloseTo(total, 2);
      const r = await sign(page, 'ORD-006');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.note('ส่งคำสั่งแล้ว');
      s.provide('signed');
    }, { needs: ['form'] });
    await run.step('ตรวจเพิ่ม: พิมพ์ใบยานอกบัญชี (Note เดิม "ใบยานอกบัญชีแสดงไม่ถูกต้อง")', async (s) => {
      await cpoe(page, v!);
      const before = c.print.jobs.length;
      const b = main(page).locator('button').filter({ hasText: 'พิมพ์ใบยานอกบัญชี' }).first();
      if (!(await b.isEnabled().catch(() => false))) s.na('ปุ่ม พิมพ์ใบยานอกบัญชี กดไม่ได้');
      await markEvidence(expected(b));
      await b.evaluate((el) => (el as HTMLElement).click());
      await expect.poll(() => c.print.jobs.length, { timeout: 30_000 }).toBeGreaterThan(before).catch(() => undefined);
      const job = c.print.jobs[before];
      if (!job) throw new Error('กดพิมพ์ใบยานอกบัญชีแล้วไม่มีงานพิมพ์');
      const text = norm((await pdfPages(job.pdf)).join(' '));
      s.note(`ใบยานอกบัญชี: ${text.slice(0, 300)}`);
      if (!text.includes(name.split(' ')[0])) throw new Error(`ใบยานอกบัญชีไม่มีชื่อยา ${name}`);
    }, { pre: true, needs: ['signed'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note((await cancelOrder(page, code)) ? 'ยกเลิก Order ยาแล้ว' : 'ยกเลิกไม่ได้');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-007 สั่งยาที่ต้องมีเอกสารประกอบการสั่งยา (DUE / PA) (${SYSTEM})`, { tag: '@ORD-007' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-007', 'สั่งยาที่ต้องมีเอกสารประกอบการสั่งยา (DUE / PA)');
  const { run } = c;
  const { code, name, qty } = OPD.due;
  let signedDue = false;
  try {
    const v = await prepare(c, page, 'ORD-007');
    await run.step('1 ตั้งค่ายาที่ต้องมีเอกสารประกอบ (DUE / PA) — ใช้ยาที่ตั้งไว้แล้วบน Prod', async (s) => {
      const forms = await duePaForms(page);
      await snapEvidence(forms.other, 'ตั้งค่า ฟอร์ม DUE-PA');
      await forms.other.close();
      s.note(`${code} ${name} ตั้ง DUE ไว้แล้ว (นโยบาย DUE 9) · ${ORD.pa.code} ${ORD.pa.name} ตั้ง PA ไว้แล้ว · หน้าตั้งค่า "ฟอร์ม DUE/PA" มี ${forms.rows} ฟอร์ม (ไม่แก้ทะเบียนยา Prod)`);
      run.facts.forms = String(forms.rows);
    }, { needs: ['ready'] });
    await run.step('2 สั่งยาที่ตั้งค่าไว้ ระบบแจ้งเตือนว่ามีเอกสารที่เกี่ยวข้อง', async (s) => {
      await cpoe(page, v!);
      await selectDrug(page, code);
      const missing = drugBadge(page, 'ไม่มี DUE');
      await expect(missing, 'ฟอร์มยาต้องเตือนว่ายังไม่มี DUE').toBeVisible();
      await markEvidence(expected(missing), expected(main(page).getByRole('button', { name: 'ขอ DUE' })));
      await snapEvidence(page, `${code} — ป้าย ไม่มี DUE`);
      s.note('ระบบเตือน: ป้าย "ไม่มี DUE" + ปุ่ม "ขอ DUE"');
      s.provide('alerted');
    }, { needs: ['ready'] });
    await run.step('3-4 เรียกดู / บันทึกเอกสาร DUE แล้วสั่งยา', async (s) => {
      const req = await requestDue(page, 'ORD-007 ปวดข้อ ใช้ NSAID ทั่วไปแล้วระคายเคืองกระเพาะ');
      s.note(`ขอ DUE → ${req.httpStatus} คำขอ #${req.id ?? '-'} สถานะ ${req.status ?? '-'} · หน้าต่าง: "${req.dialogText.slice(0, 160)}"`);
      await expect(req.badge, 'ป้ายต้องเปลี่ยนเป็น DUE …').toBeVisible({ timeout: 20_000 });
      const added = await addSelectedDrug(page, code, qty);
      if (added.alert) await answerOrderAlert(page, 'ORD-007');
      const r = await sign(page, 'ORD-007');
      if (!r.accepted) {
        await s.bug(ORD_ISSUES.duePaDoc, `ขอ DUE #${req.id ?? '-'} แล้วส่งคำสั่ง signOPDOrders error "${r.error}"`, { target: cartRow(page, code) });
        return;
      }
      signedDue = true;
      s.note(`ส่งคำสั่งยา DUE สำเร็จ · หน้าต่างขอ DUE มีแค่ข้อมูลยา / นโยบาย + เหตุผล (ไม่มีเอกสาร / ฟอร์มให้เรียกดู พิมพ์)`);
      s.provide('signed');
      if (Number(run.facts.forms ?? 0) === 0) await s.bug(ORD_ISSUES.duePaDoc, 'สั่งยา DUE ได้ แต่ไม่มีเอกสาร / ฟอร์ม DUE ให้เรียกดู พิมพ์ หรือบันทึก (หน้าตั้งค่า ฟอร์ม DUE/PA ว่าง)', { target: req.badge });
    }, { needs: ['alerted'] });
    await run.step('ตรวจเพิ่ม: ยา PA (IMATINIB) ระบบบังคับขอ PA', async (s) => {
      await cpoe(page, v!);
      await selectDrug(page, ORD.pa.code);
      const pa = drugBadge(page, /PA/);
      const add = main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ });
      await markEvidence(expected(pa), expected(add));
      await snapEvidence(page, `${ORD.pa.code} — ยา PA`);
      s.note(`${ORD.pa.code}: ป้าย "${(await pa.innerText().catch(() => '-')).trim()}" · ปุ่มเพิ่มลงตะกร้า${(await add.isEnabled()) ? 'กดได้' : 'กดไม่ได้'} (ไม่เพิ่มลงตะกร้า)`);
    }, { pre: true, needs: ['ready'] });
    await run.step('5 เรียกดู Order เก่าที่มีการบันทึกเอกสารไว้', async (s) => {
      await cpoe(page, v!);
      const row = cartRow(page, code);
      await expect(row).toBeVisible({ timeout: 30_000 });
      const text = await rowText(row);
      await markEvidence(expected(row));
      await snapEvidence(page, 'Order เก่า (ยา DUE)');
      s.note(`Order เก่า: ${text}`);
      const due = main(page).getByText(/DUE/).filter({ visible: true }).first();
      if (!(await due.isVisible().catch(() => false))) await s.bug(ORD_ISSUES.duePaDoc, 'Order เก่าของยา DUE ไม่มีป้าย / ลิงก์เอกสาร DUE ให้เรียกดู', { target: row });
    }, { needs: ['signed'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note(signedDue ? ((await cancelOrder(page, code)) ? 'ยกเลิก Order ยาแล้ว' : 'ยกเลิกไม่ได้') : 'ไม่มี Order ที่ส่งแล้ว');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-008 CDSS แจ้งเตือน (แพ้ยา / ยาซ้ำ / Interaction) (${SYSTEM})`, { tag: '@ORD-008' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-008', 'CDSS แจ้งเตือน (แพ้ยา / ยาซ้ำ / Interaction)');
  const { run } = c;
  const [warfarin, aspirin] = OPD.interaction;
  const codes = [OPD.allergy.code, OPD.homeMed.code, warfarin.code, aspirin.code];
  try {
    const v = await prepare(c, page, 'ORD-008');
    await run.step(`เตรียม: บันทึกประวัติแพ้ยา ${OPD.allergy.search}`, async (s) => {
      // ค้นชื่อยาในฟอร์มแพ้ยาบน Prod บางรอบไม่ขึ้นตัวเลือก (2 ธ.ค.) → เปิด EMR ใหม่แล้วลองอีกครั้ง
      const allergy = await recordAllergyOpd(page, OPD.allergy.search).catch(async (e: Error) => {
        s.note(`บันทึกแพ้ยารอบแรกไม่สำเร็จ: ${e.message.split('\n')[0].slice(0, 120)} — ลองใหม่`);
        await cpoe(page, v!);
        return recordAllergyOpd(page, OPD.allergy.search);
      });
      s.note(`แพ้ ${allergy.drug} · แถบหัว "${(await allergy.banner.innerText()).trim()}"`);
      await cpoe(page, v!);
      s.provide('allergy');
    }, { pre: true, needs: ['ready'] });
    const check = async (s: StepCtx, label: string, code: string, qty: string, kind: RegExp) => {
      await selectDrug(page, code);
      const { alert } = await addSelectedDrug(page, code, qty);
      if (!alert) throw new Error(`${label}: ไม่มีหน้าต่างเตือน`);
      const res = await answerOrderAlert(page, 'ORD-008', async (a, required) => {
        await markEvidence(expected(a.getByText(kind).first()), expected(required));
        await snapEvidence(page, `${label} — ต้องระบุเหตุผล`);
      });
      s.note(`${label}: ${res.text.replace(/ADR List.*?เหตุผล/, '').slice(0, 170)} · ไม่ใส่เหตุผล${res.blockedWithoutReason ? 'กดยืนยันไม่ได้ ("กรุณาระบุเหตุผล")' : 'กดยืนยันได้'}`);
      if (!kind.test(res.text)) throw new Error(`${label}: หน้าต่างเตือนไม่ใช่ ${kind.source}`);
      if (!res.blockedWithoutReason) throw new Error(`${label}: กดยืนยันโดยไม่ระบุเหตุผลได้`);
    };
    await run.step('1 สั่งยาที่คนไข้แพ้ → Allergy alert (+ ข้อ 4 ต้องระบุเหตุผล)', (s) => check(s, `แพ้ยา ${OPD.allergy.code}`, OPD.allergy.code, OPD.allergy.qty, /Drug Allergy/), { needs: ['allergy'] });
    await run.step('2 สั่งยาซ้ำ → Duplication alert (+ ข้อ 4 ต้องระบุเหตุผล)', async (s) => {
      if (!run.has('allergy')) await cpoe(page, v!);
      await selectDrug(page, OPD.homeMed.code);
      const first = await addSelectedDrug(page, OPD.homeMed.code, OPD.homeMed.qty);
      if (first.alert) s.note(`${OPD.homeMed.code} ครั้งแรกมีหน้าต่างเตือน: ${(await answerOrderAlert(page, 'ORD-008')).text.slice(0, 100)}`);
      await check(s, `ยาซ้ำ ${OPD.homeMed.code}`, OPD.homeMed.code, OPD.homeMed.qty, /Drug Duplication/);
    }, { needs: ['ready'] });
    await run.step('3 สั่งยาคู่ปฏิกิริยา → Interaction alert (+ ข้อ 4 ต้องระบุเหตุผล)', async (s) => {
      await selectDrug(page, warfarin.code);
      const w = await addSelectedDrug(page, warfarin.code, warfarin.qty);
      if (w.alert) s.note(`${warfarin.code} มีหน้าต่างเตือน: ${(await answerOrderAlert(page, 'ORD-008')).text.slice(0, 100)}`);
      await check(s, `ยาตีกัน ${warfarin.code} + ${aspirin.code}`, aspirin.code, aspirin.qty, /Drug Interaction/);
    }, { needs: ['ready'] });
    await run.step('4 ใส่เหตุผลแล้วสั่งได้ (ส่งคำสั่ง)', async (s) => {
      const r = await sign(page, 'ORD-008');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.note('ใส่เหตุผลครบ → ส่งคำสั่งสำเร็จ');
      s.provide('signed');
    }, { needs: ['ready'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      for (const code of codes) for (let i = 0; i < 2 && (await cartRow(page, code).isVisible().catch(() => false)); i++) s.note(`${code}: ${(await cancelOrder(page, code)) ? 'ยกเลิกแล้ว' : 'ยกเลิกไม่ได้'}`);
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-009 Remed ยาเดิมจาก Visit ก่อนหน้า (${SYSTEM})`, { tag: '@ORD-009' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-009', 'Remed ยาเดิมจาก Visit ก่อนหน้า');
  const { run } = c;
  let v2: { hn: string; vn: string; en: string } | undefined;
  let rx1: string | undefined;
  try {
    const v = await prepare(c, page, 'ORD-009');
    // Remed ดึงจาก "Prescription History" (รอบ 2 ธ.ค. Visit แรกไม่มีใบยา = หน้าต่างว่าง) → Visit แรกให้ห้องยาสร้างใบยา (Stock 81,642) ค้าง Visit ไว้ แล้วยกเลิกใบยาท้ายข้อ
    await run.step('เตรียม: Visit แรกสั่งยา PARACETAMOL + ห้องยาสร้างใบยา + ชำระ + จ่ายยา', async (s) => {
      await orderHomeMed(page);
      s.note(`Visit แรก ${v!.vn}: สั่ง ${OPD.homeMed.code} × ${OPD.homeMed.qty} (ส่งคำสั่งแล้ว)`);
      const p = await pharmacyPending(page, v!.hn);
      expect(p.found).toBe(true);
      const r = await createRx(page);
      expect(r.id, `สร้างใบยาไม่สำเร็จ ${r.status} ${r.body}`).toBeTruthy();
      rx1 = r.id;
      s.note(`ใบยา Visit แรก ${rx1}`);
      // ผู้ใช้ (2 ธ.ค. ~22:40): "ต้องทำกระบวนการจ่ายยาสำเร็จก่อนจึงจะขึ้น Remed ถ้าไม่ขึ้นถึงจะบั๊ค" → ชำระ / ใบแจ้งหนี้ → ห้องยาจัด + จ่ายยา
      await chargeItems(page, v!.hn, v!.vn);
      if ((await amountDue(page)) > 0) {
        const paid = await payAllInCash(page);
        s.note(`ชำระค่ายา ${paid.amount.toFixed(2)} (${paid.receiptId})`);
      } else s.note(`ยอดต้องชำระ 0.00 (สิทธิ UC) → สร้างใบแจ้งหนี้ ${await createInvoicesOnly(page)}`);
      for (const n of await dispensePrescription(page, v!.hn, rx1!)) s.note(n);
      await snapEvidence(page, 'ห้องยา — จ่ายยาแล้ว (Visit แรก)');
      s.note(`จ่ายยาใบ ${rx1} แล้ว (แท็บ จ่ายยาแล้ว)`);
      // Visit ใหม่เปิดไม่ได้ระหว่าง Visit แรกยังเปิด (ล็อกผู้ป่วย) → ปิด Visit แรกก่อน
      s.note(await closeRegVisit(page, v!.hn, v!.vn));
      c.open.delete(v!.vn);
      s.provide('history');
    }, { pre: true, needs: ['ready'] });
    await run.step('เตรียม: Visit ใหม่ (Walk-in) + ลงตาราง + เช็คอิน + คัดกรอง', async (s) => {
      const w = await openWalkInVisit(page, v!.hn);
      v2 = { hn: v!.hn, vn: w.vn, en: w.en };
      c.open.set(w.vn, v!.hn);
      Object.assign(run.facts, { vn: w.vn, en: w.en });
      s.note(`Visit ใหม่ ${w.vn} / ${w.en}`);
      s.note(await scheduleAndCheckIn(page, { ...v!, vn: w.vn, en: w.en }));
      s.note(await screenDirect(page, { ...v!, vn: w.vn, en: w.en }, 'ORD-009'));
      await cpoe(page, v2);
      s.provide('visit2');
    }, { pre: true, needs: ['history'] });
    await run.step('1-2 เลือก Remed แล้วเลือกยาจาก Visit ก่อนหน้า', async (s) => {
      await main(page).getByRole('button', { name: /Remed/ }).first().click();
      const dialog = page.getByRole('dialog').filter({ visible: true }).last();
      await expect(dialog).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(4_000);
      // ซ้าย = รายการใบยาตามวัน · ขวา = ยาในใบยา (ติ๊กแล้ว Confirm (n))
      const empty = await dialog.getByText('ไม่มีข้อมูล').first().isVisible().catch(() => false);
      const left = dialog.locator('.ant-list-item, .ant-tree-treenode, tr, [role=listitem], [role=treeitem]').filter({ hasText: /\d/ }).first();
      if (await left.isVisible().catch(() => false)) await left.click();
      await page.waitForTimeout(2_000);
      const name = OPD.homeMed.name.split(' ')[0];
      const item = dialog.getByText(new RegExp(`${OPD.homeMed.code}|${name}`)).first();
      s.note(`หน้าต่าง Remed: ${norm(await dialog.innerText()).slice(0, 400)}`);
      await expect(item, `หน้าต่าง Remed ต้องมียาจาก Visit ก่อนหน้า${empty ? ' (ขึ้น "ไม่มีข้อมูล")' : ''}`).toBeVisible({ timeout: 30_000 });
      const row = dialog.locator('tr, .ant-list-item, label').filter({ hasText: new RegExp(`${OPD.homeMed.code}|${name}`) }).last();
      const box = row.locator('input[type=checkbox]').first();
      if (await box.count()) await box.check({ force: true });
      else await row.click();
      await markEvidence(expected(row));
      await snapEvidence(page, 'Remed — เลือกยาจาก Visit ก่อนหน้า');
      const ok = dialog.getByRole('button', { name: /Confirm|ยืนยัน|ตกลง/ }).last();
      s.note(`ปุ่ม: ${(await ok.innerText()).trim()}`);
      await ok.click();
      await page.waitForTimeout(4_000);
      s.provide('remed');
    }, { needs: ['visit2'] });
    await run.step('3 ขนาด / วิธีใช้ / จำนวน ที่ดึงมาถูกต้อง และแก้ไขได้', async (s) => {
      const qty = main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
      const usage = main(page).getByRole('textbox', { name: /^\* วิธีใช้/ });
      let formText = '';
      if (await qty.isVisible().catch(() => false)) {
        formText = `จำนวน ${await qty.inputValue()} · วิธีใช้ "${await usage.inputValue().catch(() => '')}"`;
        await qty.fill('12');
        await markEvidence(filled(qty), expected(usage));
        await snapEvidence(page, 'Remed — ฟอร์มยา (แก้จำนวนเป็น 12)');
        await main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
        await page.waitForTimeout(4_000);
      }
      const row = cartRow(page, OPD.homeMed.code);
      await expect(row, 'ยาจาก Remed ต้องเข้าตะกร้า').toBeVisible({ timeout: 30_000 });
      const text = await rowText(row);
      s.note(`ดึงมา: ${formText || '(เข้าตะกร้าโดยตรง)'} · ตะกร้า: ${text}`);
      if (!formText) s.note(`แก้จำนวนในตะกร้าแล้ว: ${await editDrugQty(page, OPD.homeMed.code, '12')}`);
      expect(await rowText(row), 'จำนวนต้องแก้เป็น 12 ได้').toMatch(/\b12\b/);
      await markEvidence(expected(row));
      s.provide('cart');
    }, { needs: ['remed'] });
    await run.step('4 กดปุ่มเพิ่ม order แล้วกดปุ่ม Sign', async (s) => {
      // ส่งคำสั่งแล้วเด้ง "พบยาที่ผู้ป่วยยังใช้ไม่หมด" (ยาจาก Visit แรกเหลือ · 2 ธ.ค.) → ถ่ายภาพ แล้ว "ยืนยันสั่งต่อ"
      await page.mouse.move(400, 600);
      let signed = graphqlMutation(page, 'SignOPDOrders', 90_000);
      await main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first().evaluate((el) => (el as HTMLElement).click());
      const remain = page.getByRole('dialog').filter({ hasText: 'พบยาที่ผู้ป่วยยังใช้ไม่หมด' }).last();
      if (await remain.waitFor({ timeout: 15_000 }).then(() => true, () => false)) {
        // ครั้งแรกระบบตอบ "medication remaining sign review is required" (ถูกต้อง) → รอผลของการส่งครั้งที่ 2 หลังกดยืนยัน
        s.note(`หน้าต่างเตือน: ${norm(await remain.innerText()).slice(0, 200)}`);
        const ok = remain.getByRole('button', { name: 'ยืนยันสั่งต่อ' });
        await markEvidence(expected(remain.getByRole('row').nth(1)), expected(ok));
        await snapEvidence(page, 'พบยาที่ผู้ป่วยยังใช้ไม่หมด');
        await signed.catch(() => undefined);
        signed = graphqlMutation(page, 'SignOPDOrders', 90_000);
        await ok.click();
      }
      const body = (await (await signed).json()) as { data?: { signOPDOrders?: { accepted?: boolean } }; errors?: { message: string }[] };
      expect(body.data?.signOPDOrders?.accepted, `ส่งคำสั่งไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBe(true);
      await page.waitForTimeout(3_000);
      await markEvidence(expected(cartRow(page, OPD.homeMed.code)));
      await snapEvidence(page, 'ส่งคำสั่ง (Remed)');
      s.note('ส่งคำสั่งแล้ว');
    }, { needs: ['cart'] });
    await run.step('เก็บกวาด: ยกเลิก Order Visit ใหม่ → ยกเลิกใบยา + Order Visit แรก ก่อนปิด Visit', async (s) => {
      if (v2) {
        await cpoe(page, v2);
        s.note(`Visit ใหม่: ${(await cancelOrder(page, OPD.homeMed.code)) ? 'ยกเลิก Order ยาแล้ว' : 'ยกเลิกไม่ได้ / ไม่มีแถว'}`);
      }
      if (rx1) s.note(`ใบยา Visit แรก ${rx1} จ่ายยาแล้ว (ประวัติใช้ทดสอบ Remed)`);
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-010 สั่งการรักษาผ่าน Order Set (SBH-2529) (${SYSTEM})`, { tag: '@ORD-010' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-010', 'สั่งการรักษาผ่าน Order Set (SBH-2529)');
  const { run } = c;
  const codes = [OPD.homeMed.code, ORD.lab.code, ORD.img.code];
  try {
    const v = await prepare(c, page, 'ORD-010');
    let dialog: Locator | undefined;
    await run.step('1-2 เลือก Order Set ระบบแสดงรายการครบ (ยา / Lab / IMG / หัตถการ)', async (s) => {
      await main(page).getByRole('button', { name: /Order Set/ }).filter({ hasNotText: 'สร้าง' }).first().click();
      dialog = page.getByRole('dialog').filter({ hasText: 'Order Set' }).filter({ visible: true }).last();
      await expect(dialog).toBeVisible({ timeout: 30_000 });
      await dialog.getByRole('tab', { name: 'My Order Set' }).click().catch(() => undefined);
      await dialog.getByText(ORD.orderSet.name, { exact: true }).first().click();
      await page.waitForTimeout(3_000);
      const text = norm(await dialog.innerText());
      s.note(`Order Set "${ORD.orderSet.name}": ${text.slice(0, 400)}`);
      for (const n of [OPD.homeMed.name, ORD.lab.name, ORD.img.name]) expect(text, `Order Set ต้องมี ${n}`).toContain(n.split(' (')[0]);
      await markEvidence(...[OPD.homeMed.name, ORD.lab.name, ORD.img.name].map((n) => expected(dialog!.getByText(n.split(' (')[0]).first())));
      await snapEvidence(page, 'Order Set — รายการใน Set');
      await s.bug(ORD_ISSUES.orderSetNoProcedure, 'Order Set มีได้แค่ ยา / Lab / IMG — หน้าสร้าง Order Set ประเภทมีแค่ ทั้งหมด / ยา / รังสี / Lab และหัตถการในตะกร้าไม่ถูกดึงเข้า Set (ทดสอบส่งหัตถการผ่าน Order Set ไม่ได้)', { target: dialog.getByText('CHEST').first() });
      s.provide('set');
    }, { needs: ['ready'] });
    await run.step('3 เลือก / ตัดรายการที่ไม่ต้องการ และแก้ไขขนาดยา / จำนวน', async (s) => {
      const confirm = dialog!.getByRole('button', { name: /ยืนยัน/ });
      s.note(`ปุ่ม: ${(await confirm.innerText()).trim()} (เลือกทั้ง Set)`);
      await confirm.click();
      await page.waitForTimeout(5_000);
      for (const code of codes) await expect(cartRow(page, code), `${code} ต้องเข้าตะกร้า`).toBeVisible({ timeout: 30_000 });
      s.note(`เข้าตะกร้า: ${(await Promise.all(codes.map((code) => rowText(cartRow(page, code))))).join(' | ').slice(0, 300)}`);
      const edited = await editDrugQty(page, OPD.homeMed.code, '20').catch(async () => {
        // ยังไม่ส่ง = ฟอร์มยาในตะกร้า: แก้ช่องจำนวนในแถวโดยตรง
        const q = cartRow(page, OPD.homeMed.code).locator('input').first();
        await q.fill('20');
        await page.keyboard.press('Tab');
        await page.waitForTimeout(2_000);
        return rowText(cartRow(page, OPD.homeMed.code));
      });
      s.note(`แก้จำนวนยาเป็น 20: ${edited}`);
      await markEvidence(...codes.map((code) => expected(cartRow(page, code))));
      s.provide('cart');
    }, { needs: ['set'] });
    await run.step('4 กดปุ่มเพิ่ม order แล้วกดปุ่ม Sign', async (s) => {
      const r = await sign(page, 'ORD-010');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.note('ส่งคำสั่งแล้ว');
      s.provide('signed');
    }, { needs: ['cart'] });
    await run.step('5 แต่ละรายการถูกส่งไปหน่วยงานถูกต้อง และราคารวมถูกต้อง', async (s) => {
      await cpoe(page, v!);
      const t = await checkInstrument(s, page, 'หลังส่งคำสั่ง Order Set');
      await markEvidence(expected(t.table));
      await snapEvidence(page, 'รวมค่าใช้จ่าย (วันนี้)');
      const p = await pharmacyPending(page, v!.hn);
      s.note(`ห้องยา: ${p.found ? p.rows.join(' | ').slice(0, 160) : 'ไม่พบผู้ป่วยในแท็บ Order รอยืนยัน'}`);
      if (p.found) await snapEvidence(page, 'ห้องยา — Order รอยืนยัน');
      const lab = await labTask(page, v!.hn);
      await snapEvidence(page, 'ห้อง Lab — รอเช็คอิน');
      s.note(`ห้อง Lab: ${lab.task ? 'มีงาน (แท็บรอเช็คอิน)' : 'ไม่มีงาน'}`);
      const items = await chargeItems(page, v!.hn, v!.vn);
      s.note(`หน้าการเงิน: ${items.join(' | ').slice(0, 300)}`);
      const problems = [!p.found && 'ยาไม่ไปห้องยา', !lab.task && 'Lab ไม่ไปห้อง Lab'].filter(Boolean);
      if (problems.length) throw new Error(problems.join(' · '));
    }, { needs: ['signed'] });
    await run.step('เก็บกวาด: ยกเลิก Order ก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      for (const code of codes) s.note(`${code}: ${(await cancelOrder(page, code)) ? 'ยกเลิกแล้ว' : 'ยกเลิกไม่ได้ / ไม่มีแถว'}`);
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

/** สั่ง Lab / IMG วันนี้ (ฟอร์มเลือก Priority + ประเภท วันนี้ · ช่องวันที่ต้องการผลต้องปิด) → เพิ่มลงตะกร้า */
async function addInvestigationToday(page: Page, code: string): Promise<{ form: string; dueDisabled: boolean; row: Locator }> {
  const box = main(page).getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
  await box.click();
  await box.fill('');
  await page.keyboard.type(code, { delay: 30 });
  await options(page).filter({ hasText: `[${code}]` }).first().click();
  const form = main(page).locator('form').filter({ hasText: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
  await expect(form).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  const type = form.locator('.ant-form-item').filter({ hasText: 'ประเภท' }).first();
  if (!(await type.locator('input[type=radio][value="today"]').isChecked().catch(() => true))) await type.getByText('วันนี้', { exact: true }).click();
  const due = form.locator('.ant-form-item').filter({ hasText: 'วันที่ต้องการผล' }).first().locator('input').first();
  const dueDisabled = (await due.count()) ? await due.isDisabled() : true;
  const priority = form.locator('.ant-form-item').filter({ hasText: 'ความเร่งด่วน' }).first();
  await markEvidence(expected(priority), expected(type), expected(due));
  await snapEvidence(page, `ก่อนกด — เพิ่ม ${code} (วันนี้)`);
  const formText = norm(await form.innerText());
  const rows = main(page).getByRole('row').filter({ hasText: `[${code}]` });
  const before = await rows.count();
  await form.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
  await expect.poll(() => rows.count(), { timeout: 40_000, message: `${code} ต้องเข้าตะกร้า` }).toBeGreaterThan(before);
  return { form: formText, dueDisabled, row: rows.last() };
}

test(`ORD-011 สั่ง Lab ต้องการทราบผลภายในวัน (${SYSTEM})`, { tag: '@ORD-011' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-011', 'สั่ง Lab ต้องการทราบผลภายในวัน');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'ORD-011');
    await run.step('1-2 ค้นหา Lab เลือก Priority และวันนี้ (ระบบไม่ให้เลือกวันที่)', async (s) => {
      const r = await addInvestigationToday(page, ORD.lab.code);
      s.note(`ฟอร์ม: ${r.form.slice(0, 200)} · ช่องวันที่ต้องการผล${r.dueDisabled ? 'ถูกปิด' : 'เลือกได้'}`);
      expect(r.dueDisabled, 'เลือกวันนี้แล้วช่องวันที่ต้องถูกปิด').toBe(true);
      s.provide('cart');
    }, { needs: ['ready'] });
    await run.step('3 กดปุ่มเพิ่ม order แล้วกดปุ่ม Sign ส่งไปห้อง Lab', async (s) => {
      const r = await sign(page, 'ORD-011');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.note(`ส่งคำสั่งแล้ว: ${await rowText(cartRow(page, ORD.lab.code))}`);
      s.provide('signed');
      await s.point('ห้อง Lab');
      const lab = await labTask(page, v!.hn);
      await snapEvidence(page, 'ห้อง Lab — รอเช็คอิน');
      s.note(`ห้อง Lab แท็บรอเช็คอิน: ${lab.task ? 'มีงานของผู้ป่วย' : 'ไม่มีงาน'}`);
      if (!lab.task) throw new Error('สั่ง Lab แล้วไม่เกิด Task ที่ห้อง Lab (ปัญหาเดิม)');
    }, { needs: ['cart'] });
    await run.step('4 พิมพ์ใบคำสั่ง Lab', async (s) => {
      await cpoe(page, v!);
      const p = await printOrderSheets(page, c.print);
      await markEvidence(expected(p.notice));
      s.note(`พิมพ์ใบคำสั่ง: ${p.docs.length} ใบ`);
      const labDoc = p.docs.find((d) => d.includes(ORD.lab.name.split(' ')[0]));
      if (!labDoc) throw new Error('ใบคำสั่งที่พิมพ์ไม่มีรายการ Lab');
      await checkSheetHeaders(s, page, p.docs, p.button);
    }, { needs: ['signed'] });
    await run.step('เก็บกวาด: ยกเลิก Order Lab ก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note((await cancelOrder(page, ORD.lab.code)) ? 'ยกเลิก Order Lab แล้ว' : 'ยกเลิกไม่ได้');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-012 สั่ง IMG ต้องการทราบผลภายในวัน (${SYSTEM})`, { tag: '@ORD-012' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-012', 'สั่ง IMG ต้องการทราบผลภายในวัน');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'ORD-012');
    await run.step('1-2 ค้นหา IMG เลือก Priority และวันนี้', async (s) => {
      const r = await addInvestigationToday(page, ORD.img.code);
      s.note(`ฟอร์ม: ${r.form.slice(0, 200)} · ช่องวันที่ต้องการผล${r.dueDisabled ? 'ถูกปิด' : 'เลือกได้'}`);
      s.provide('cart');
    }, { needs: ['ready'] });
    await run.step('3 กดปุ่มเพิ่ม order แล้วกดปุ่ม Sign ส่งไปห้อง X-ray', async (s) => {
      const r = await sign(page, 'ORD-012');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      const row = cartRow(page, ORD.img.code);
      await markEvidence(expected(row));
      s.note(`ส่งคำสั่งแล้ว: ${await rowText(row)}`);
      s.provide('signed');
      await s.point('ห้องรังสี');
      await page.goto(`/cortex/imaging/task-list?tab=waiting-check-in&hn=${v!.hn}&radiologistPractitionerId=`);
      await page.waitForTimeout(8_000);
      if (/select-location/.test(page.url())) s.note('ห้องรังสีต้องเลือกห้องก่อน — ไม่ได้ตรวจรายการงาน');
      else {
        const task = main(page).locator('tr').filter({ hasText: v!.hn }).first();
        const has = await task.waitFor({ timeout: 30_000 }).then(() => true, () => false);
        if (has) await markEvidence(expected(task));
        await snapEvidence(page, 'ห้องรังสี — รายการงาน');
        s.note(`ห้องรังสี: ${has ? `มีงาน ${norm(await task.innerText()).slice(0, 120)}` : 'ไม่พบงานของผู้ป่วยในแท็บรอเช็คอิน'}`);
      }
    }, { needs: ['cart'] });
    await run.step('4 พิมพ์ใบคำสั่ง Imaging', async (s) => {
      await cpoe(page, v!);
      const p = await printOrderSheets(page, c.print);
      await markEvidence(expected(p.notice));
      const img = p.docs.find((d) => /รังสี/.test(d));
      s.note(`พิมพ์ใบคำสั่ง ${p.docs.length} ใบ · ใบคำสั่งตรวจทางรังสีวิทยา: ${img ? img.slice(0, 200) : 'ไม่มี'}`);
      if (!img) throw new Error('ไม่มีใบคำสั่งตรวจทางรังสีวิทยา');
      await checkSheetHeaders(s, page, p.docs, p.button);
    }, { needs: ['signed'] });
    await run.step('เก็บกวาด: ยกเลิก Order IMG ก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note((await cancelOrder(page, ORD.img.code)) ? 'ยกเลิก Order IMG แล้ว' : 'ยกเลิกไม่ได้');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-013 สั่งหัตถการภายในวัน (รวม ODS) (${SYSTEM})`, { tag: '@ORD-013' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-013', 'สั่งหัตถการภายในวัน (รวม ODS)');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'ORD-013');
    await run.step('1-3 สั่งหัตถการ เลือก Priority วันนี้ จำนวนครั้ง แล้วบันทึก', async (s) => {
      const proc = await addProcedure(page, OPD.procToday.code, { location: OPD.procToday.location });
      s.note(`${OPD.procToday.code} ${OPD.procToday.name} · ฟอร์ม: ${proc.form.slice(0, 200)}`);
      const r = await sign(page, 'ORD-013');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.note('ส่งคำสั่งแล้ว');
      s.provide('signed');
    }, { needs: ['ready'] });
    await run.step('4 ระบบแสดงหัตถการ จำนวน ราคา พร้อม ICD9', async (s) => {
      const row = cartRow(page, OPD.procToday.code);
      const text = await rowText(row);
      await markEvidence(expected(row));
      await snapEvidence(page, 'แถวหัตถการ');
      s.note(`แถว: ${text}`);
      // ICD9 ไม่เติมอัตโนมัติ — ผู้ใช้ยืนยัน 2 ธ.ค. 2026 ต้องเพิ่มแยกที่ส่วน ICD9-CM (เปิดสวิตช์ "ขยาย" ก่อน) · การ์ด SBH-4627 ยกเลิกแล้ว
      const sw = page.getByText('ขยาย', { exact: true }).first().locator('xpath=following::button[@role="switch"][1]');
      if ((await sw.getAttribute('aria-checked')) !== 'true') await sw.click({ force: true });
      const sec = page.getByText('ICD9-CM', { exact: true }).first();
      await sec.scrollIntoViewIfNeeded();
      const inp = sec.locator('xpath=following::input[@role="combobox"][1]');
      await inp.click({ force: true });
      await inp.pressSequentially('9357', { delay: 80 });
      const saved = page.waitForResponse((r) => r.url().includes('/graphql') && (r.request().postData() ?? '').includes('UpsertVisitProcedures'));
      await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '9357 - APPLICATION' }).first().click();
      expect((await saved).status()).toBe(200);
      const icd = page.getByRole('row').filter({ hasText: '9357' }).first();
      await expect(icd).toContainText('APPLICATION OF OTHER WOUND DRESSING');
      await markEvidence(expected(icd));
      await snapEvidence(page, 'ICD9-CM ใต้หัตถการ');
      s.note('เพิ่ม ICD9 แยกที่ส่วน ICD9-CM: 9357 APPLICATION OF OTHER WOUND DRESSING (ไม่เติมอัตโนมัติ)');
    }, { needs: ['signed'] });
    await run.step('5 พิมพ์ใบคำสั่งหัตถการ', async (s) => {
      await cpoe(page, v!);
      const p = await printOrderSheets(page, c.print);
      await markEvidence(expected(p.notice));
      const doc = p.docs.find((d) => d.includes(OPD.procToday.name.split(' ')[0]));
      s.note(`พิมพ์ใบคำสั่ง ${p.docs.length} ใบ · มีหัตถการ: ${doc ? doc.slice(0, 200) : 'ไม่มี'}`);
      if (!doc) throw new Error('ใบคำสั่งที่พิมพ์ไม่มีรายการหัตถการ');
      await checkSheetHeaders(s, page, p.docs, p.button);
    }, { needs: ['signed'] });
    await run.step('ตรวจเพิ่ม: งานหัตถการที่ห้องทำแผล (Note เดิม "ไม่มีคิว")', async (s) => {
      const tasks = await fetchActivityTasks(page, c.authorization(), { hn: v!.hn });
      const item = tasks.flatMap((t) => t.items).find((i) => i.name === OPD.procToday.name);
      s.note(`งานหัตถการ: ${item ? `${item.latestStatusCode}` : 'ไม่พบ'} (ชีตสรุป: SBH ไม่ใช้คิวห้องหัตถการ)`);
      await openProcedurePanel(page, v!.hn, v!.vn, v!.en);
      const b = await procedureButton(page, OPD.procToday.name).catch(() => undefined);
      if (!b) { s.note('แผงหัตถการ: ไม่พบปุ่มบันทึกหัตถการของรายการนี้'); await snapEvidence(page, 'แผงหัตถการ'); return; }
      await markEvidence(expected(b));
      await snapEvidence(page, 'แผงหัตถการ');
    }, { pre: true, needs: ['visit'] });
    await run.step('เก็บกวาด: ยกเลิก Order หัตถการก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note((await cancelOrder(page, OPD.procToday.code)) ? 'ยกเลิก Order หัตถการแล้ว' : 'ยกเลิกไม่ได้');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-014 สั่งหัตถการล่วงหน้า (วันอื่น รวม ODS) (${SYSTEM})`, { tag: '@ORD-014' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-014', 'สั่งหัตถการล่วงหน้า (วันอื่น รวม ODS)');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'ORD-014');
    let date = '';
    await run.step('1-3 สั่งหัตถการ เลือกวันอื่น + วันที่ แล้วบันทึก', async (s) => {
      // ECG (procFuture) ต้องจอง "ตารางหัตถการ" ซึ่งทุกวันขึ้น ไม่ว่าง (สำรวจ 2 ธ.ค. 21:00) → ใช้หัตถการทำแผล + ส่งไปห้องทำแผล แทน
      const proc = await addProcedure(page, OPD.procToday.code, { daysAhead: 7, location: OPD.procToday.location });
      date = proc.date;
      s.note(`${OPD.procToday.code} ${OPD.procToday.name} · วันอื่น ${date} · ฟอร์ม: ${proc.form.slice(0, 160)}`);
      const r = await sign(page, 'ORD-014');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.provide('signed');
    }, { needs: ['ready'] });
    await run.step('4 รายการรอทำแสดงในวันนัดที่กำหนด', async (s) => {
      const tasks = await fetchActivityTasks(page, c.authorization(), { hn: v!.hn });
      const item = tasks.flatMap((t) => t.items).find((i) => i.name === OPD.procToday.name);
      const due = item?.serviceDue ? new Date(item.serviceDue).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }) : '-';
      s.note(`งานหัตถการล่วงหน้า: ${item?.latestStatusCode ?? '-'} · กำหนด ${due}`);
      const [y, m, d] = date.split('-');
      expect(due, 'วันที่งานต้องตรงกับวันที่เลือก').toBe(`${Number(y) - 543}-${m}-${d}`);
      await openProcedurePanel(page, v!.hn, v!.vn, v!.en);
      const group = page.getByText(`${d}/${m}/${y}`, { exact: true }).filter({ visible: true }).first();
      await expect(group, `แผงหัตถการต้องมีกลุ่มวันที่ ${d}/${m}/${y}`).toBeVisible({ timeout: 30_000 });
      const b = await procedureButton(page, OPD.procToday.name).catch(() => undefined);
      if (!b) { await markEvidence(expected(group)); await snapEvidence(page, 'แผงหัตถการ — วันนัด'); s.note(`แผงหัตถการ: อยู่กลุ่ม ${d}/${m}/${y} (ยังไม่ถึงวัน ไม่มีปุ่มบันทึกหัตถการ)`); return; }
      await markEvidence(expected(group), expected(b));
      await snapEvidence(page, 'แผงหัตถการ — วันนัด');
      s.note(`แผงหัตถการ: อยู่กลุ่ม ${d}/${m}/${y} · ปุ่มบันทึก${(await b.isEnabled()) ? 'กดได้' : 'กดไม่ได้ (ยังไม่ถึงวัน)'}`);
    }, { needs: ['signed'] });
    await run.step('เก็บกวาด: ยกเลิก Order หัตถการก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      s.note((await cancelOrder(page, OPD.procToday.code)) ? 'ยกเลิก Order หัตถการแล้ว' : 'ยกเลิกไม่ได้');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-015 พยาบาลสั่ง Order แทนแพทย์ (รคส.) (${SYSTEM})`, { tag: '@ORD-015' }, async ({ page, browser }) => {
  const c = await startCase(page, 'ORD-015', 'พยาบาลสั่ง Order แทนแพทย์ (รคส.)');
  const { run } = c;
  let nurse: Page | undefined;
  try {
    const v = await prepare(c, page, 'ORD-015');
    await run.step('1-3 พยาบาลเปิดผู้ป่วย สั่งยา / Lab ระบุแพทย์ผู้สั่ง แล้ว Sign', async (s) => {
      nurse = await openRoleWindow(browser as Browser, 'Nurse');
      s.shotsOn(nurse);
      await cpoe(nurse, v!);
      const doctor = main(nurse).getByText('แพทย์ผู้สั่ง', { exact: true }).locator('xpath=following::*[contains(@class,"ant-select")][1]');
      s.note(`แพทย์ผู้สั่ง (ตั้งต้น): ${norm(await doctor.innerText().catch(() => '-'))}`);
      await markEvidence(expected(doctor));
      await selectDrug(nurse, OPD.homeMed.code);
      const d = await addSelectedDrug(nurse, OPD.homeMed.code, OPD.homeMed.qty);
      if (d.alert) await answerOrderAlert(nurse, 'ORD-015');
      await addInvestigationToday(nurse, ORD.lab.code);
      const r = await sign(nurse, 'ORD-015');
      expect(r.accepted, `พยาบาลส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.note(`พยาบาลสั่ง ${OPD.homeMed.code} + ${ORD.lab.code} · ส่งคำสั่งแล้ว`);
      s.provide('nurseOrder');
    }, { needs: ['ready'] });
    await run.step('4 Order แสดงสถานะรอแพทย์ยืนยัน', async (s) => {
      await cpoe(nurse!, v!);
      const rows = [cartRow(nurse!, OPD.homeMed.code), cartRow(nurse!, ORD.lab.code)];
      const texts = await Promise.all(rows.map(rowText));
      s.note(`แผงของพยาบาล: ${texts.join(' | ').slice(0, 260)}`);
      const pending = main(nurse!).getByText(/รอแพทย์ยืนยัน|รอยืนยัน|รคส/).filter({ visible: true }).first();
      const shown = await pending.isVisible().catch(() => false);
      await markEvidence(...rows.map((r) => expected(r)), ...(shown ? [expected(pending)] : []));
      await snapEvidence(nurse!, 'แผงพยาบาล — สถานะ Order');
      await page.goto('/cortex/my/order-to-approve?tab=PENDING');
      const row = page.getByRole('row').filter({ hasText: v!.hn }).first();
      const listed = await row.waitFor({ timeout: 90_000 }).then(() => true, () => false);
      if (listed) await markEvidence(expected(row));
      await snapEvidence(page, 'แพทย์ — คำสั่งรอยืนยัน');
      s.note(`แพทย์ > คำสั่งรอยืนยัน: ${listed ? norm(await row.innerText()).slice(0, 160) : 'ไม่พบ'}`);
      if (!listed) throw new Error('Order ที่พยาบาลสั่งไม่อยู่ในคำสั่งรอยืนยันของแพทย์');
      if (!shown) s.note('แผงคำสั่งการรักษาของพยาบาลไม่มีข้อความ "รอแพทย์ยืนยัน" ที่แถว (สถานะดูได้ที่เมนูคำสั่งรอยืนยันของแพทย์)');
    }, { needs: ['nurseOrder'] });
    if (nurse) {
      await finishVideo(nurse);
      await nurse.context().close();
    }
    await run.step('เก็บกวาด: ยกเลิก Order ก่อนปิด Visit', async (s) => {
      await cpoe(page, v!);
      for (const code of [OPD.homeMed.code, ORD.lab.code]) s.note(`${code}: ${(await cancelOrder(page, code)) ? 'ยกเลิกแล้ว' : 'ยกเลิกไม่ได้'}`);
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-016 แก้ไข / ยกเลิก Order ก่อนห้องยาสร้างใบยา (${SYSTEM})`, { tag: '@ORD-016' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-016', 'แก้ไข / ยกเลิก Order ก่อนห้องยาสร้างใบยา');
  const { run } = c;
  let totalBefore = '';
  try {
    const v = await prepare(c, page, 'ORD-016');
    await run.step('เตรียม: สั่งยา + Lab แล้วส่งคำสั่ง', async (s) => {
      await selectDrug(page, OPD.homeMed.code);
      const d = await addSelectedDrug(page, OPD.homeMed.code, OPD.homeMed.qty);
      if (d.alert) await answerOrderAlert(page, 'ORD-016');
      await addInvestigationToday(page, ORD.lab.code);
      const r = await sign(page, 'ORD-016');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.note(`ส่งคำสั่ง ${OPD.homeMed.code} × 10 + ${ORD.lab.code}`);
      s.provide('signed');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 กดแก้ไขรายการยา แก้จำนวน แล้วกดบันทึก', async (s) => {
      await cpoe(page, v!);
      const text = await editDrugQty(page, OPD.homeMed.code, '15');
      s.note(`หลังบันทึก: ${text}`);
      expect(text, 'จำนวนต้องเป็น 15').toMatch(/\b15 tablet/);
      await markEvidence(expected(cartRow(page, OPD.homeMed.code)));
      s.provide('edited');
    }, { needs: ['signed'] });
    await run.step('2 ห้องยาเห็นข้อมูลที่แก้ไขแล้ว', async (s) => {
      const p = await pharmacyPending(page, v!.hn);
      expect(p.found, 'ห้องยาต้องเห็นผู้ป่วย').toBe(true);
      const row = main(page).getByRole('row').filter({ hasText: `[${OPD.homeMed.code}]` }).first();
      await markEvidence(expected(row));
      await snapEvidence(page, 'ห้องยา — จำนวนที่แก้');
      s.note(`ห้องยา: ${p.rows.join(' | ').slice(0, 200)}`);
      expect(p.rows.join(' '), 'ห้องยาต้องเห็นจำนวน 15').toMatch(/\b15\.00\b|\b15 tablet/);
    }, { needs: ['edited'] });
    await run.step('3 กดปุ่มยกเลิกที่แถวยา / Lab แล้วกดยืนยัน', async (s) => {
      await cpoe(page, v!);
      totalBefore = (await todayTotal(page)).rows.join(' | ');
      s.note(`ก่อนยกเลิก รวมค่าใช้จ่าย (วันนี้): ${totalBefore}`);
      for (const code of [OPD.homeMed.code, ORD.lab.code]) {
        const gone = await cancelOrder(page, code);
        s.note(`${code}: ${gone ? 'ยกเลิกแล้ว แถวหาย' : 'แถวยังอยู่'}`);
      }
      await sign(page, 'ORD-016').catch(() => undefined);
      await page.reload();
      await openCpoe(page);
      await page.mouse.move(400, 600);
      await page.waitForTimeout(3_000);
      const left = [];
      for (const code of [OPD.homeMed.code, ORD.lab.code]) if (await cartRow(page, code).isVisible().catch(() => false)) left.push(`${code}: ${await rowText(cartRow(page, code))}`);
      await snapEvidence(page, 'หลังยกเลิก — แผงคำสั่งการรักษา');
      s.provide('cancelled');
      if (left.length) throw new Error(`ยกเลิกแล้วยังเห็นแถว: ${left.join(' | ')}`);
    }, { needs: ['signed'] });
    await run.step('4 สถานะรายการเป็นยกเลิก และหายจากห้องยา / Worklist ห้อง Lab', async (s) => {
      const p = await pharmacyPending(page, v!.hn);
      await snapEvidence(page, 'ห้องยา — หลังยกเลิก');
      s.note(`ห้องยา: ${p.found ? (p.rows.length ? `ยังมีแถว ${p.rows.join(' | ')}` : 'ยังมีชื่อผู้ป่วยในแท็บ Order รอยืนยัน แต่เปิดแล้วไม่มีรายการยา (หน้าสร้างใบยาว่าง)') : 'ไม่พบผู้ป่วยใน Order รอยืนยัน'}`);
      const lab = await labTask(page, v!.hn);
      await snapEvidence(page, 'ห้อง Lab — หลังยกเลิก');
      s.note(`ห้อง Lab: ${lab.task ? 'ยังมีงาน' : 'ไม่มีงาน'}`);
      const problems = [p.found && p.rows.length && 'ยังอยู่ที่ห้องยา', lab.task && 'ยังอยู่ที่ห้อง Lab'].filter(Boolean);
      if (problems.length) throw new Error(problems.join(' · '));
    }, { needs: ['cancelled'] });
    await run.step('5 ยอดในรวมค่าใช้จ่าย (วันนี้) ลดลงตามรายการที่ยกเลิก', async (s) => {
      await cpoe(page, v!);
      const title = main(page).getByText(/รวมค่าใช้จ่าย \(วันนี้\)/).filter({ visible: true }).first();
      const visible = await title.isVisible({ timeout: 10_000 }).catch(() => false);
      const after = visible ? (await todayTotal(page)).rows.join(' | ') : '(ไม่แสดงส่วนรวมค่าใช้จ่าย — ไม่มีรายการ)';
      if (visible) await markEvidence(expected(title));
      await snapEvidence(page, 'รวมค่าใช้จ่าย (วันนี้) หลังยกเลิก');
      s.note(`ก่อน: ${totalBefore} → หลัง: ${after}`);
      if (/MEDICATION|LAB/.test(after)) throw new Error(`ยกเลิกแล้วยอดยังมี ${after}`);
    }, { needs: ['cancelled'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-017 Order ล็อกหลังห้องยาสร้างใบยา (แก้ไข / ลบไม่ได้) (${SYSTEM})`, { tag: '@ORD-017' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-017', 'Order ล็อกหลังห้องยาสร้างใบยา (แก้ไข / ลบไม่ได้)');
  const { run } = c;
  let rx: string | undefined;
  try {
    const v = await prepare(c, page, 'ORD-017');
    await run.step('เตรียม: สั่งยา + ห้องยาสร้างใบยา', async (s) => {
      await orderHomeMed(page);
      s.note(`ส่งคำสั่ง ${OPD.homeMed.code} × ${OPD.homeMed.qty}`);
      const p = await pharmacyPending(page, v!.hn);
      expect(p.found).toBe(true);
      s.note(`ห้องยา (Stock): ${p.rows.join(' | ').slice(0, 200)}`);
      const r = await createRx(page);
      expect(r.id, `สร้างใบยาไม่สำเร็จ ${r.status} ${r.body}`).toBeTruthy();
      rx = r.id;
      s.note(`ใบยา ${rx}`);
      s.provide('rx');
    }, { pre: true, needs: ['ready'] });
    await run.step('1-3 แพทย์เปิด Order ยาที่สร้างใบยาแล้ว ลองแก้ไข / ลบ → ระบบไม่ให้', async (s) => {
      await cpoe(page, v!);
      const row = cartRow(page, OPD.homeMed.code);
      const edit = await rowButton(page, OPD.homeMed.code, 'แก้ไข');
      const del = await rowButton(page, OPD.homeMed.code, 'ยกเลิก');
      await markEvidence(expected(edit.button), expected(del.button));
      await snapEvidence(page, 'หลังสร้างใบยา — ปุ่มแก้ไข / ยกเลิก');
      s.note(`แถว: ${await rowText(row)} · ปุ่มแก้ไข${edit.enabled ? 'กดได้' : 'กดไม่ได้'} · ปุ่มยกเลิก${del.enabled ? 'กดได้' : 'กดไม่ได้'}`);
      if (edit.enabled || del.enabled) throw new Error('หลังห้องยาสร้างใบยาแล้วยังแก้ไข / ยกเลิก Order ได้');
    }, { needs: ['rx'] });
    await run.step('ตรวจเพิ่ม: รวมค่าใช้จ่าย (วันนี้) หลังสร้างใบยา (ORD-XX Section Instrument)', async (s) => {
      await checkInstrument(s, page, 'หลังห้องยาสร้างใบยา');
      const items = await chargeItems(page, v!.hn, v!.vn);
      s.note(`หน้าการเงิน: ${items.filter((i) => !/^Encounter/.test(i)).join(' | ').slice(0, 200)}`);
    }, { pre: true, needs: ['rx'] });
    await run.step('เก็บกวาด: ยกเลิกใบยา → ยกเลิก Order ก่อนปิด Visit', async (s) => {
      if (rx) s.note(`ยกเลิกใบยา ${rx}: ${await cancelRx(page, v!.hn, rx)}`);
      await cpoe(page, v!);
      s.note((await cancelOrder(page, OPD.homeMed.code)) ? 'ยกเลิก Order ยาแล้ว' : 'แถวยาค้าง (หลังยกเลิกใบยา สถานะ Prescription cancelled — การเงินไม่มียอด)');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`ORD-018 แก้ไข Order หลังเภสัชย้อนกลับใบยา (${SYSTEM})`, { tag: '@ORD-018' }, async ({ page }) => {
  const c = await startCase(page, 'ORD-018', 'แก้ไข Order หลังเภสัชย้อนกลับใบยา');
  const { run } = c;
  let rx: string | undefined;
  try {
    const v = await prepare(c, page, 'ORD-018');
    await run.step('เตรียม: สั่งยา + ห้องยาสร้างใบยา + เภสัชย้อนกลับใบยา', async (s) => {
      await orderHomeMed(page);
      const p = await pharmacyPending(page, v!.hn);
      expect(p.found).toBe(true);
      s.note(`ห้องยา (Stock): ${p.rows.join(' | ').slice(0, 200)}`);
      const r = await createRx(page);
      expect(r.id, `สร้างใบยาไม่สำเร็จ ${r.status} ${r.body}`).toBeTruthy();
      s.note(`ใบยา ${r.id}`);
      const status = await revertRx(page, v!.hn, r.id!);
      expect(status, 'ย้อนกลับใบยา (decompose) ต้องสำเร็จ').toBe(204);
      await snapEvidence(page, 'ย้อนกลับไปแก้ไขสำเร็จ');
      s.note(`ย้อนกลับใบยา ${r.id} → ${status}`);
      s.provide('reverted');
    }, { pre: true, needs: ['ready'] });
    await run.step('1-2 แพทย์เปิด Order ยาเดิม แก้จำนวน แล้วบันทึกและ Sign', async (s) => {
      await cpoe(page, v!);
      const text = await editDrugQty(page, OPD.homeMed.code, '14');
      s.note(`หลังบันทึก: ${text}`);
      const r = await sign(page, 'ORD-018');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.provide('edited');
    }, { needs: ['reverted'] });
    await run.step('3 ตรวจสอบว่าบันทึกได้', async (s) => {
      await page.reload();
      await openCpoe(page);
      await page.mouse.move(400, 600);
      await page.waitForTimeout(3_000);
      const row = cartRow(page, OPD.homeMed.code);
      await markEvidence(expected(row));
      await snapEvidence(page, 'โหลดใหม่ — จำนวนที่แก้');
      const text = await rowText(row);
      s.note(`โหลดใหม่: ${text}`);
      expect(text, 'จำนวนต้องเป็น 14').toMatch(/\b14 tablet/);
      s.provide('saved');
    }, { needs: ['edited'] });
    await run.step('ตรวจเพิ่ม: ห้องยาสร้างใบยาใหม่ได้ (Note เดิม Error 500 not in authorised careflow step / ไม่เปลี่ยนหน้า)', async (s) => {
      const p = await pharmacyPending(page, v!.hn);
      expect(p.found).toBe(true);
      s.note(`ห้องยา: ${p.rows.join(' | ').slice(0, 200)}`);
      const r = await createRx(page);
      s.note(`สร้างใบยาใหม่ → ${r.status} ${r.id ?? r.body} · หน้าหลังสร้าง ${/medication-orders/.test(r.url) ? 'กลับไปรายการ Order (เปลี่ยนหน้าแล้ว)' : r.url.slice(0, 80)}`);
      await snapEvidence(page, 'หลังสร้างใบยาใหม่');
      if (!r.id) throw new Error(`สร้างใบยาใหม่หลังย้อนกลับไม่สำเร็จ: ${r.status} ${r.body}`);
      rx = r.id;
    }, { pre: true, needs: ['saved'] });
    await run.step('เก็บกวาด: ยกเลิกใบยา → ยกเลิก Order ก่อนปิด Visit', async (s) => {
      if (rx) s.note(`ยกเลิกใบยา ${rx}: ${await cancelRx(page, v!.hn, rx)}`);
      await cpoe(page, v!);
      s.note((await cancelOrder(page, OPD.homeMed.code)) ? 'ยกเลิก Order ยาแล้ว' : 'แถวยาค้าง / ยกเลิกไม่ได้');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

