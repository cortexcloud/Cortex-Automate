import { type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../helpers/functions/cashier';
import { confirmOpenErVisit, dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../helpers/functions/er';
import {
  acknowledgeButton,
  acknowledgeTreatment,
  chooseDispositionDiagnosis,
  openDisposition,
  saveDispositionDraft,
  signDisposition,
  startDisposition,
} from '../helpers/functions/er-disposition';
import {
  addHighAlertFlag,
  addOrderItem,
  addNurseNote,
  addSurgicalHistory,
  addTreatmentNote,
  addVaccine,
  createAppointment,
  createPrescriptionEr,
  enterLabResult,
  orderLabAndImaging,
  orderMedicine,
  orderPatho,
  orderThalassemia,
  recordAllergyForLinkCheck,
  reconcileMed,
} from '../helpers/functions/sbh3932-data';
import { trackAuthorization } from '../helpers/functions/er-report';
import { erTriagePanel } from '../helpers/functions/er-triage';
import { newTestPatient, type NewPatient } from '../helpers/functions/test-data';
import { expect, test } from './fixtures';
import { COVERAGE_UC, SYSTEM, openErVisitForHn, recordMockPatient, submitOrders } from './uat-er';
import { careMenu, gotoVisit, options, pick } from './uat-play';
import { fillTriageFull, registerUnidentifiedFull, savePhysicianNoteFull, saveTriageFull, TOR_VITALS_NORMAL } from './uat-tor';

// Mock ผู้ป่วย ER ไม่ระบุตัวตน 1 ราย ข้อมูลครบตามข้อ G ของ SBH-3932 ไว้ทดสอบ Merge HN (เป็น HN รอง — สคริปต์นี้ไม่เชื่อมโยง HN)
// ผู้ใช้สั่ง 30 พ.ย. 2026: ประวัติการรักษา · รายละเอียด Encounter · ประวัติและผลตรวจ · ยา · Lab / พยาธิวิทยา · banner · การสั่งยา
//   "ผล Lab ให้ลงผลเลย ส่วนยาให้ทำการจ่ายยาด้วย … ครบไปจน Discharge คนไข้กลับบ้าน" · เลือกระบบ Dev-X
// รัน: npx playwright test -c playwright.mock.config.ts ER-merge-unidentified --headed --grep @MERGE-UNID
//   ทำบางขั้น: MERGE_STAGES="register,triage,…" · สะดุดแล้วรันซ้ำ = ทำต่อกับรายเดิม (state .cache/merge-unid-dev-x.json ข้ามขั้นที่เสร็จ)
//   สร้างรายใหม่: MERGE_NEW=1 (สำรอง state เดิมเป็น .bak)
// รายแรกเสร็จ 30 พ.ย. 2026: HN 6933591 (ตรวจด้วย ER-merge-unidentified-verify.spec.ts) · จะสร้างรายใหม่ด้วย MERGE_NEW=1 ยังต้องทำเองระหว่างทาง 2 จุด (ไม่มีในสเปก):
//   1) ธาลัสซีเมีย ก่อน thalResult: แล็บธาลัสซีเมีย → เช็คอิน (เจาะเลือด) → เก็บสิ่งส่งตรวจ → รับสิ่งส่งตรวจ · หลัง thalResult: ประเมินผล (ผู้รับรองต้องเป็นผู้ล็อกอิน) → ลงนาม
//   2) Patho ก่อน pathoResult: ห้อง LAB → รายละเอียดงาน → รับแล้ว แล้วใส่เลขงาน + LN ใน state data.pathoTask
//   ขั้น labOrder ยังสั่ง CBC SBHLAB399 ที่ติด "รอเลขจาก LIS" (ผลใช้ 1446_1 แทน) · คัดกรองซ้ำไม่เปลี่ยน CC → รายใหม่ควรเลือก CC ให้ถูกตั้งแต่คัดกรองครั้งแรก
// ขั้นปิดท้าย (dispo / pay / dispense / close) ไม่ทำถ้าขั้นข้อมูลก่อนหน้ายังไม่ครบ — ปิดแล้วเติมข้อมูลไม่ได้

const STATE_FILE = path.join(__dirname, '..', '.cache', `merge-unid-${SYSTEM}.json`);
const ONLY = (process.env.MERGE_STAGES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const LABEL = 'MERGE-UNID';
const DX = 'K30';
const MEDS = ['med0000007', 'med0000008']; // R25 · ไม่สั่ง med0000006 (lincomycin) เพราะเป็นยาที่บันทึกแพ้ไว้ทดสอบการเตือนที่ HN หลัก

const TEXT = {
  illness: 'ปวดท้องใต้ลิ้นปี่ 1 วันก่อนมา จุกแน่นหลังอาหาร คลื่นไส้ ไม่อาเจียน ไม่มีไข้ พลเมืองดีนำส่ง ไม่มีเอกสารยืนยันตัวตน',
  clinical: 'ชายไม่ทราบชื่อ ปวดท้องใต้ลิ้นปี่ 1 วัน ตรวจร่างกายไม่พบ guarding ให้การรักษาแล้วอาการดีขึ้น สัญญาณชีพคงที่ แพทย์อนุญาตให้กลับบ้าน นัดติดตามอาการ',
  finding: 'CBC ลงผลแล้ว · Chest X-ray และ ECG ทำแล้ว · ให้ยากลับบ้านและแนะนำอาการที่ต้องกลับมาพบแพทย์ทันที',
};

interface State {
  patient?: NewPatient;
  visit?: ErVisit;
  done: string[];
  /** ค่าที่บันทึกแต่ละขั้น — ใช้ตรวจที่ HN หลักหลังเชื่อมโยง */
  data: Record<string, unknown>;
}
const readState = (): State => (fs.existsSync(STATE_FILE) ? (JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as State) : { done: [], data: {} });
function save(st: State) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(st, null, 2));
}

/** เลือกห้อง Lab + ช่องบริการแรก (ห้องที่ไม่มีช่องบริการข้าม) แล้วเปิดหน้า url */
async function openLabPage(page: Page, room: RegExp, url: string) {
  const main = page.getByRole('main');
  await page.goto('/cortex/lab/select-location');
  await main.getByRole('combobox').first().click({ timeout: 120_000 });
  await pick(options(page).filter({ hasText: room }).first());
  await page.waitForTimeout(1_500);
  if ((await main.getByRole('combobox').count()) > 1) {
    await main.getByRole('combobox').nth(1).click();
    await pick(page.locator('.ant-select-dropdown:visible').last().locator('.ant-select-item-option').first());
  }
  await page.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/\/lab\/(task-list|thalassemia|pathology)/, { timeout: 60_000 });
  await page.waitForTimeout(3_000);
  await page.goto(url);
}

/**
 * แล็บธาลัสซีเมีย (dev-x 30 พ.ย. 2026) — งานที่รับสิ่งส่งตรวจแล้ว: ปุ่ม `ลงผล` → แผง "ลงผล - task <id>" กรอกค่า Hb → `รายงานผลสมบูรณ์`
 * ขั้นก่อนหน้าในหน้ารายละเอียดงาน: เช็คอิน (ประเภทคิว เจาะเลือด) → เก็บสิ่งส่งตรวจ → รับสิ่งส่งตรวจ (ได้เลข TN)
 */
async function enterThalassemiaResult(page: Page, hn: string, taskId: number, product: string) {
  const main = page.getByRole('main');
  await openLabPage(page, /^ห้อง Lab Thalassimia$/, `/cortex/next/patients/${hn}?actions=thalassemiaTaskDetail&focusTaskId=${taskId}&fromApp=labThalassemia`);
  await expect(page.locator('body')).toContainText(hn, { timeout: 60_000 });
  await main.getByTestId(`thalassemia-enter-result-${taskId}-${product}`).click({ timeout: 60_000 });
  const panel = page.getByRole('dialog').filter({ hasText: `ลงผล - task ${taskId}` });
  await expect(panel).toBeVisible();
  const values: Record<string, string> = { HbA: '97.2', HbA2: '2.6', HbF: '0.2', HbC: '0', HbE: '0', HbS: '0', HbH: '0', Hb_Type_Barts: '0', Variant_Hb: '0' };
  for (const [name, value] of Object.entries(values)) await panel.getByLabel(`Quantity result: ${name}`, { exact: true }).fill(value);
  await panel.getByRole('combobox', { name: 'Hemoglobin typing', exact: true }).click();
  await expect(options(page).first()).toBeVisible();
  const types = (await options(page).allInnerTexts()).map((t) => t.trim());
  console.log(`    Hemoglobin typing เลือกได้: ${types.slice(0, 20).join(' | ')}`);
  const type = types.find((t) => t === 'Normal Hb typing');
  if (!type) throw new Error(`ไม่มีตัวเลือก Normal Hb typing ใน ${types.slice(0, 20).join(' | ')}`);
  await pick(options(page).filter({ hasText: type }).first());
  for (const [name, value] of Object.entries(values)) await expect(panel.getByLabel(`Quantity result: ${name}`, { exact: true })).toHaveValue(value);
  const final = panel.getByRole('button', { name: 'รายงานผลสมบูรณ์' });
  await expect(final).toBeEnabled();
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/cortex-api/') && (/\/results?$/.test(new URL(r.url()).pathname) || /mutation \w*(Result)/.test(r.request().postData() ?? '')), { timeout: 60_000 });
  saved.catch(() => undefined);
  await final.click();
  const confirm = page.locator('.ant-modal:visible, .ant-popconfirm:visible').last();
  if (await confirm.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true, () => false)) {
    console.log(`    หน้าต่างยืนยัน: ${(await confirm.innerText()).replace(/\s+/g, ' ').slice(0, 300)}`);
    await page.screenshot({ path: path.join(__dirname, '..', '.cache', 'merge-unid-thal-confirm.png') });
    await confirm.getByRole('button', { name: /^(ยืนยัน|ตกลง|รายงานผลสมบูรณ์)$/ }).last().click();
  }
  const res = await saved;
  const text = await res.text();
  expect(res.ok() && !/"errors"\s*:/.test(text), `ลงผลธาลัสซีเมีย ${res.status()} ${text.slice(0, 300)}`).toBeTruthy();
  await page.waitForTimeout(5_000);
  await page.screenshot({ path: path.join(__dirname, '..', '.cache', 'merge-unid-thal-result.png') });
  return { taskId, values, type, response: text.slice(0, 400) };
}

const PATHO_REPORT = 'Skin, biopsy: benign skin tissue with mild chronic inflammation. No evidence of malignancy. (MERGE ข้อมูลทดสอบ)';

/**
 * ห้อง LAB → รายละเอียดงาน Patho (dev-x 30 พ.ย. 2026): สถานะ รับแล้ว → ส่วน "ผลพยาธิวิทยา" กรอก `รายงานผล` → `รายงานผลสมบูรณ์`
 * ตรวจ LN + รหัสรายการก่อนลงผล (มีงานที่สั่งผิด PATH-STAIN ของ HN เดียวกัน) · ปุ่ม รับแล้ว ตอบ 500 แต่สถานะเปลี่ยน → โหลดหน้าใหม่เช็คสถานะก่อนลงผลเสมอ
 */
async function enterPathoResult(page: Page, hn: string, taskId: number, ln: string, product: string) {
  const main = page.getByRole('main');
  const url = `/cortex/next/patients/${hn}?actions=labTaskDetail&labTaskId=${taskId}&fromApp=laboratory`;
  const report = main.getByPlaceholder('กรอกผลพยาธิวิทยา').first();
  const check = async () => {
    await expect(main.getByText(ln, { exact: true }).first(), `ต้องเป็นงาน LN ${ln}`).toBeVisible({ timeout: 60_000 });
    await expect(main.getByText(`[${product}]`).first(), `ต้องเป็นรายการ ${product}`).toBeVisible();
    expect(await main.getByText('PATH-STAIN').count(), 'ต้องไม่ใช่งานที่สั่งผิด').toBe(0);
  };
  await openLabPage(page, /^ห้องปฏิบัติการ \(LAB\)$/, url);
  await check();
  await page.waitForTimeout(4_000);
  const head = async () => (await main.innerText()).replace(/\s+/g, ' ').split('รายละเอียด Lab Task').pop()!.slice(0, 120);
  const before = await head();
  const text = (await main.innerText()).replace(/\s+/g, ' ');
  const status = /รายละเอียด Lab Task (รับแล้ว|เก็บแล้ว|เสร็จสิ้น)/.exec(text)?.[1];
  console.log(`    โหลดหน้าใหม่ สถานะงาน: ${status ?? `อ่านไม่ได้ (${before})`}`);
  expect(status, 'โหลดหน้าใหม่แล้วสถานะต้องเป็น รับแล้ว').toBe('รับแล้ว');
  await report.scrollIntoViewIfNeeded();
  await report.fill(PATHO_REPORT);
  const final = main.getByRole('button', { name: 'รายงานผลสมบูรณ์' }).filter({ visible: true }).last();
  await expect(final).toBeEnabled();
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/cortex-api/lab-tasks/${taskId}/`) && /result|report/.test(r.url()), { timeout: 60_000 });
  saved.catch(() => undefined);
  await final.click();
  const confirm = page.locator('.ant-modal:visible').last();
  if (await confirm.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true, () => false)) {
    console.log(`    หน้าต่างยืนยัน: ${(await confirm.innerText()).replace(/\s+/g, ' ').slice(0, 300)}`);
    await page.screenshot({ path: path.join(__dirname, '..', '.cache', 'merge-unid-patho-confirm.png') });
    await confirm.getByRole('button', { name: /^(ยืนยัน|ตกลง|รายงานผลสมบูรณ์)$/ }).last().click();
  }
  const res = await saved;
  const body = (await res.text()).slice(0, 400);
  console.log(`    POST ${new URL(res.url()).pathname} ${res.status()} ${body}`);
  // โหลดใหม่ดูว่าผลถูกบันทึกจริง (API กับหน้าจอเคยขัดกัน)
  await page.waitForTimeout(3_000);
  await page.goto(url);
  await check();
  await page.waitForTimeout(5_000);
  const after = (await main.innerText()).replace(/\s+/g, ' ');
  const shown = after.includes('benign skin tissue') || (await report.inputValue().catch(() => '')).includes('benign skin tissue');
  await main.getByText('ผลพยาธิวิทยา', { exact: true }).last().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.screenshot({ path: path.join(__dirname, '..', '.cache', 'merge-unid-patho-result.png') });
  expect(res.ok(), `ลงผล Patho ${res.status()} ${body} · โหลดใหม่เห็นผล: ${shown}`).toBeTruthy();
  expect(shown, 'โหลดหน้าใหม่แล้วต้องเห็นผล Patho').toBe(true);
  return { taskId, ln, product, report: PATHO_REPORT, response: body };
}

/** ผล CBC ผู้ใหญ่ชายปกติ — MCV = Hct÷RBC · MCH = Hb÷RBC · MCHC = Hb÷Hct · %diff รวม 100 · ANC = 58% ของ WBC */
const CBC_VALUES: Record<string, string> = {
  WBC: '7.2', RBC: '4.9', 'Corrected WBC': '7.2', Hb: '14.4', HCT: '43.2', MCV: '88.2', MCH: '29.4', MCHC: '33.3', RDW: '13', PDW: '11.5', MPV: '10', Platelet: '250',
  Neutrophil: '58', 'Absolute Neutrophil': '4.18', 'Band form': '0', Lymphocyte: '31', 'Atypical Lymphocyte': '0', Monocyte: '7', Eosinophil: '3', Basophil: '1',
  Blast: '0', Promyelocyte: '0', Metamyelocyte: '0', Myelocyte: '0', 'Diff 100%': '100',
};
/** Normochromic: dev-x ตั้งตัวเลือกไว้ตัวเดียวคือ "t" (30 พ.ย. 2026) */
const CBC_CHOICES: Record<string, string> = {
  Normocytic: 'Positive', Normochromic: 't', Hypochromic: 'Negative', Anisocytosis: 'Negative', Microcytosis: 'Negative', Macrocytosis: 'Negative', Polychromasia: 'Negative',
  Poikilocytosis: 'Negative', Ovalocyte: 'Negative', 'Target Cell': 'Negative', 'Burr Cell': 'Negative', Acantocyte: 'Negative',
};

/** กรอกค่า CBC by automation ครบทุกช่อง (ยังไม่กดรายงานผล — enterLabResult กดให้) */
async function fillCbc(page: Page): Promise<{ test: string; value: string }> {
  const main = page.getByRole('main');
  await expect(main.getByText(`[${CBC2}]`).first(), `ต้องเป็นงานของ ${CBC2}`).toBeVisible({ timeout: 60_000 });
  await expect(main.getByLabel('Quantity result: WBC', { exact: true })).toBeVisible({ timeout: 60_000 });
  for (const [name, value] of Object.entries(CBC_VALUES)) await main.getByLabel(`Quantity result: ${name}`, { exact: true }).fill(value);
  await main.locator('textarea[aria-label="Platelet Morphology"]').fill('Normal');
  await main.locator('textarea[aria-label="NOTE"]').fill('MERGE ข้อมูลทดสอบ');
  for (const [name, choice] of Object.entries(CBC_CHOICES)) {
    const box = main.getByLabel(name, { exact: true }).first();
    await box.scrollIntoViewIfNeeded();
    await box.click({ force: true });
    const option = options(page).filter({ hasText: new RegExp(`^${choice}$`) }).last();
    await expect(option, `${name} ต้องมีตัวเลือก ${choice}`).toBeVisible({ timeout: 10_000 });
    await pick(option);
    await page.waitForTimeout(400);
    const row = main.locator('tr').filter({ has: page.locator(`textarea[aria-label="${name} หมายเหตุ"]`) }).first();
    await expect(row, `${name} ต้องแสดงค่า ${choice}`).toContainText(choice);
  }
  for (const [name, value] of Object.entries(CBC_VALUES)) await expect(main.getByLabel(`Quantity result: ${name}`, { exact: true }), name).toHaveValue(value);
  await page.screenshot({ path: path.join(__dirname, '..', '.cache', 'merge-unid-cbc-form.png'), fullPage: true });
  return { test: `CBC ${Object.keys(CBC_VALUES).length + Object.keys(CBC_CHOICES).length + 2} ช่อง`, value: `WBC ${CBC_VALUES.WBC} · Hb ${CBC_VALUES.Hb} · HCT ${CBC_VALUES.HCT} · Platelet ${CBC_VALUES.Platelet}` };
}

const CBC2 = '1446_1'; // CBC (+ diff. + RBC morphology + plt count) by automation — ไม่รอเลข LIS (SBHLAB399 ติด "รอเลขจาก LIS" 30 พ.ย. 2026)

/** One Day Order: สั่ง Lab รหัสเดียว — ตรวจรหัสในตะกร้าก่อนส่งคำสั่ง แล้วคืนงานที่ได้ */
async function orderLabChecked(page: Page, visit: ErVisit, code: string, auth: () => string) {
  const main = page.getByRole('main');
  const tasks = async () => {
    const res = await page.request.get(`/cortex-api/lab-tasks/specimen-containers?hn=${visit.hn}&status=not-collected`, { headers: { authorization: auth() } });
    await expectOk(res, 'อ่านรายการเก็บ Specimen');
    return ((await res.json()) as { data: { labTaskId: number; productDisplays: string[]; awaitingExternalId: boolean; categoryCodes: string[]; ln: string | null }[] }).data;
  };
  await gotoVisit(page, visit);
  const before = (await tasks()).map((t) => t.labTaskId);
  await careMenu(page, 'One Day Order', main.getByRole('heading', { name: 'Order', exact: true }));
  const row = main.getByRole('row').filter({ hasText: `[${code}]` });
  if (!(await row.first().waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false))) await addOrderItem(page, code);
  await expect(row.first(), `ตะกร้าต้องมีรหัส [${code}] ก่อนส่งคำสั่ง`).toBeVisible();
  expect(await row.count(), `ต้องมี [${code}] แถวเดียว`).toBe(1);
  console.log(`    ตะกร้า: ${(await row.first().innerText()).replace(/\s+/g, ' ').slice(0, 150)}`);
  await submitOrders(page, [], { resume: true });
  await gotoVisit(page, visit);
  let created: Awaited<ReturnType<typeof tasks>> = [];
  await expect
    .poll(async () => (created = (await tasks()).filter((t) => !before.includes(t.labTaskId))).length, { message: 'ต้องเกิดงาน Lab ใหม่', timeout: 60_000 })
    .toBeGreaterThan(0);
  return created.map(({ labTaskId, productDisplays, awaitingExternalId, categoryCodes, ln }) => ({ labTaskId, productDisplays, awaitingExternalId, categoryCodes, ln }));
}

/**
 * ห้องรังสีวิทยา ชั้น 1 (dev-x 30 พ.ย. 2026): รอ Check-in `เช็คอิน` → รอถ่ายภาพ `เริ่มถ่ายภาพ` → กำลังถ่ายภาพ `ถ่ายภาพแล้ว` → รออ่านผล คลิกชื่อรายการ
 * → Findings + Impression → `บันทึก` (POST /cortex-api/imaging-results) · ขั้นที่ผ่านแล้วข้าม (ไม่มีแถวในแท็บ)
 */
async function enterXrayResult(page: Page, hn: string, code: string) {
  const main = page.getByRole('main');
  const log: string[] = [];
  await page.goto('/cortex/imaging/select-location');
  await main.getByRole('combobox').first().click({ timeout: 120_000 });
  await pick(options(page).filter({ hasText: /^ห้องรังสีวิทยา ชั้น 1$/ }).first());
  await page.waitForTimeout(2_000);
  await main.getByRole('combobox').nth(1).click();
  await page.waitForTimeout(1_500);
  // ตัวเลือกอยู่ใน dropdown ที่ซ้อนกัน → กดผ่าน DOM
  await page.locator('.ant-select-dropdown:visible').last().locator('.ant-select-item-option').filter({ hasText: /^1$/ }).first().evaluate((el) => (el as HTMLElement).click());
  await page.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/\/imaging\/task-list/, { timeout: 60_000 });
  const row = main.locator('tr').filter({ hasText: hn }).filter({ hasText: `[${code}]` }).first();
  const open = async (tab: string) => {
    await page.goto(`/cortex/imaging/task-list?tab=${tab}&hn=${hn}&radiologistPractitionerId=`);
    await expect(main.getByRole('tab').first()).toBeVisible({ timeout: 90_000 });
    return row.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false);
  };
  for (const [tab, button] of [['INITIATED', 'เช็คอิน'], ['IN_PROGRESS', 'เริ่มถ่ายภาพ'], ['PERFORMING', 'ถ่ายภาพแล้ว']] as const) {
    if (!(await open(tab))) {
      log.push(`${button}: ไม่มีแถวในแท็บ ${tab}`);
      continue;
    }
    const done = waitForApi(page, 'POST', '/cortex-api/imaging-tasks/status', 60_000);
    done.catch(() => undefined);
    await row.getByRole('button', { name: button }).click();
    if (button === 'เช็คอิน') {
      const dialog = page.getByRole('dialog').filter({ hasText: 'เช็คอิน' }).last();
      await expect(dialog).toBeVisible();
      const queue = dialog.locator('[class*="queue-option"]').first();
      if (await queue.count()) await queue.click({ force: true });
      await dialog.getByRole('button', { name: /^ยืนยัน$/ }).click();
    }
    const res = await done;
    await expectOk(res, `ห้องรังสี ${button}`);
    log.push(`${button} → ${((await res.json()) as { latestStatusCode?: string }).latestStatusCode}`);
    console.log(`    ห้องรังสี ${log.at(-1)}`);
  }
  expect(await open('PERFORMED'), `งานรังสีต้องอยู่แท็บ รออ่านผล (${log.join(' · ')})`).toBe(true);
  await row.getByText(/CHEST/).first().click();
  await page.waitForURL(/views=imagingDetail/, { timeout: 90_000 });
  const report = main.getByText('รายงานผลตรวจทางรังสี', { exact: true }).first().locator('xpath=ancestor::div[3]');
  const findings = report.locator('[contenteditable=true]').first();
  await expect(findings).toBeVisible({ timeout: 60_000 });
  await findings.click();
  await page.keyboard.type('Both lungs are clear. No pleural effusion or pneumothorax. Cardiac size is normal. (MERGE)');
  await report.locator('textarea[id$="overallImpression"], textarea[placeholder="สรุปความเห็นทางรังสีวิทยา"]').first().fill('No acute cardiopulmonary disease.');
  await page.screenshot({ path: path.join(__dirname, '..', '.cache', 'merge-unid-xray-before.png') });
  const saved = waitForApi(page, 'POST', '/cortex-api/imaging-results', 60_000);
  await report.getByRole('button', { name: 'บันทึก' }).last().click();
  const res = await saved;
  const body = (await res.text().catch(() => '')).slice(0, 300);
  expect(res.ok(), `ลงผลรังสี ${res.status()} ${body}`).toBeTruthy();
  const listed = await open('REPORTED');
  await page.screenshot({ path: path.join(__dirname, '..', '.cache', 'merge-unid-xray-after.png') });
  return { log, reported: listed ? 'อยู่แท็บ เสร็จสิ้น' : 'ไม่พบในแท็บ เสร็จสิ้น', response: body };
}

const CC_TEXT = 'ปวดท้องใต้ลิ้นปี่ 1 วัน';

/**
 * คัดกรองซ้ำเพื่อแก้ CC ให้ตรงอาการ (ผู้ใช้เลือก 30 พ.ย. 2026) — ครั้งแรกสคริปต์กดชิป CC ตัวแรก "ปวดไหล่ คอ" · แก้ใน Physician Note ไม่ถูกบันทึก (unchangedOccurrences)
 * และปุ่ม แก้ไข ในประวัติการคัดกรองแก้ได้แค่ประเภท / เวลา
 */
async function retriageWithCc(page: Page, visit: ErVisit) {
  const main = page.getByRole('main');
  await gotoVisit(page, visit);
  await main.getByRole('button', { name: /คัดกรองซ้ำ/ }).filter({ visible: true }).first().click({ timeout: 60_000 });
  await expect(main.getByText('การคัดกรองครั้งใหม่', { exact: true })).toBeVisible({ timeout: 60_000 });
  const r = await fillTriageFull(page, {
    level: 3,
    vitals: { systolic: '122', diastolic: '78', pr: '80', rr: '18', temp: '36.9', spo2: '99', painScore: '2' },
    chiefComplaint: false, escort: /ไม่มี/, transporter: 'พลเมืองดี', weight: '65', height: '170', underlying: '',
  });
  const cc = erTriagePanel(page).locator('textarea').filter({ visible: true }).first();
  await expect(cc, 'ช่องแรกของฟอร์มคัดกรองต้องเป็น CC เดิม').toHaveValue(/^(ปวดไหล่ คอ)?$/);
  await cc.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.type(CC_TEXT, { delay: 40 });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(3_000);
  await expect(cc, 'CC ก่อนบันทึก').toHaveValue(CC_TEXT);
  await saveTriageFull(page, visit, 'บันทึกคัดกรองซ้ำ');
  await page.waitForTimeout(5_000);
  await gotoVisit(page, visit);
  await page.waitForTimeout(12_000);
  const values = await main.locator('textarea').filter({ visible: true }).evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value.slice(0, 60)));
  const text = (await main.innerText()).replace(/\s+/g, ' ');
  await page.screenshot({ path: path.join(__dirname, '..', '.cache', 'merge-unid-retriage.png') });
  console.log(`    โหลดใหม่ textarea: ${values.join(' | ')}`);
  console.log(`    ${text.slice(text.indexOf('ประวัติการคัดกรอง'), text.indexOf('ประวัติการคัดกรอง') + 220)}`);
  // dev-x 30 พ.ย. 2026: บันทึก 200 แต่ chief_complaint_general อยู่ใน unchangedOccurrences → CC เดิม · ไม่โยน error กันรันซ้ำแล้วเพิ่มประวัติคัดกรอง
  const ccUpdated = values[0] === CC_TEXT;
  if (!ccUpdated) console.log(`    ⚠ คัดกรองซ้ำบันทึกแล้ว แต่ CC ยังเป็น "${values[0]}"`);
  return { cc: CC_TEXT, ccUpdated, textareas: values, skipped: r.skipped, zone: r.zone };
}

/** ห้องยา A (ยา ER บน dev-x): ใบยารอจัด → จัดยาแล้ว → ใบยาจัดแล้ว → ยืนยันรอจ่าย → ใบยารอจ่าย → จ่ายยา — ต้องชำระค่ายาก่อน · ขั้นที่ใบยาผ่านไปแล้วข้าม */
async function dispenseAtRoomA(page: Page, hn: string, prescriptionId: string): Promise<string[]> {
  const main = page.getByRole('main');
  const log: string[] = [];
  await page.goto('/cortex/pharmacy/select-location');
  await main.getByRole('combobox').first().click({ timeout: 120_000 });
  await options(page).filter({ hasText: /^ห้องยา A$/ }).first().click();
  await page.waitForTimeout(2_000);
  await main.getByRole('combobox').nth(1).click();
  await page.waitForTimeout(1_500);
  // dropdown ห้องยาค้างซ้อน → กดตัวเลือกช่องบริการ (ตัวเลข) ผ่าน DOM
  await page.locator('.ant-select-dropdown:visible').last().locator('.ant-select-item-option').filter({ hasText: /^\d+$/ }).first().evaluate((el) => (el as HTMLElement).click());
  await expect(page.getByRole('button', { name: 'ส่ง' })).toBeEnabled({ timeout: 10_000 });
  await page.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/\/pharmacy\/opd\/medication-orders/, { timeout: 90_000 });
  const steps: [RegExp, string, string][] = [
    [/ใบยารอจัด/, 'จัดยาแล้ว', 'pack'],
    [/ใบยาจัดแล้ว/, 'ยืนยันรอจ่าย', 'verify'],
    [/ใบ(ยา)?รอจ่าย/, 'จ่ายยา', 'dispense'],
  ];
  for (const [tab, button, action] of steps) {
    await main.getByRole('tab', { name: tab }).click();
    const row = main.getByRole('row').filter({ hasText: `HN ${hn}` }).filter({ hasText: prescriptionId.split('-')[1] }).first();
    if (!(await row.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false))) {
      log.push(`แท็บ ${tab.source} ไม่มีใบยานี้ — ข้าม`);
      continue;
    }
    await row.locator('td').filter({ hasText: /ห้องตรวจ/ }).first().click(); // ช่องคลินิก (ER ขึ้น "ER - ห้องตรวจ…" ไม่ใช่รหัส 5 หลัก)
    await page.waitForURL(new RegExp(`prescriptionId=${prescriptionId}`), { timeout: 90_000 });
    const btn = page.getByRole('button', { name: button, exact: true }).filter({ visible: true }).first();
    await expect(btn).toBeVisible({ timeout: 60_000 });
    if (action === 'dispense') await main.getByRole('checkbox', { name: 'เลือกยาทั้งหมด' }).check();
    const acted = waitForApi(page, 'POST', `/cortex-api/prescriptions/${prescriptionId}/${action}`, 60_000);
    await btn.click();
    if (action === 'dispense') {
      const review = page.getByRole('dialog', { name: /ยืนยันการทบทวนก่อนจ่ายยา/ });
      await expect(review).toBeVisible({ timeout: 20_000 });
      await review.getByRole('button', { name: /^ยืนยัน/ }).click();
    }
    await expectOk(await acted, `${button} (${action})`);
    log.push(button);
  }
  expect(log.at(-1), 'ขั้นสุดท้ายต้องเป็น จ่ายยา').toBe('จ่ายยา');
  return log;
}

test.describe('Mock ผู้ป่วย ER ไม่ระบุตัวตน สำหรับทดสอบ Merge HN', () => {
  test.skip(SYSTEM !== 'dev-x', 'ผู้ใช้เลือก Dev-X เท่านั้น (30 พ.ย. 2026)');
  test.describe.configure({ timeout: 3_600_000 });

  test('ไม่ระบุตัวตน 1 ราย: ข้อมูลครบข้อ G → ลงผล Lab → จ่ายยา → Discharge กลับบ้าน → ปิด Visit', { tag: ['@MERGE-UNID'] }, async ({ page }) => {
    if (process.env.MERGE_NEW === '1' && fs.existsSync(STATE_FILE)) fs.renameSync(STATE_FILE, STATE_FILE.replace('.json', `-${Date.now()}.bak.json`));
    const auth = trackAuthorization(page);
    const st = readState();
    const failed: string[] = [];
    const isDone = (key: string) => st.done.includes(key);

    /** ทำขั้นที่ยังไม่เสร็จ → จดค่า · พังแล้วจดไว้ทำขั้นถัดไปต่อ (needs = ขั้นที่ต้องเสร็จก่อน) */
    const stage = async (key: string, title: string, body: () => Promise<unknown>, needs: string[] = []) => {
      if (isDone(key) || (ONLY.length && !ONLY.includes(key))) return;
      const missing = needs.filter((n) => !isDone(n));
      if (missing.length) {
        console.log(`■ ${title} — ข้าม (ยังไม่เสร็จ: ${missing.join(', ')})`);
        failed.push(`${key}: รอ ${missing.join(', ')}`);
        return;
      }
      console.log(`▶ ${title}`);
      await test.step(title, async () => {
        try {
          const value = await body();
          if (value !== undefined) st.data[key] = value;
          st.done.push(key);
          save(st);
          console.log(`  ✓ ${JSON.stringify(value ?? 'เสร็จ').slice(0, 500)}`);
        } catch (e) {
          save(st);
          const message = String((e as Error).message ?? e).replace(/[[0-9;]*m/g, '').slice(0, 700);
          console.log(`  ✗ ${message}`);
          failed.push(`${key}: ${message.split('\n')[0]}`);
          await test.info().attach(`Error — ${key}`, { body: await page.screenshot().catch(() => Buffer.from('')), contentType: 'image/png' });
          await page.screenshot({ path: path.join(__dirname, '..', '.cache', `merge-unid-error-${key}.png`) }).catch(() => undefined);
        }
      });
    };

    await stage('register', 'ลงทะเบียนผู้ป่วยระบุตัวตนไม่ได้ + เปิด Visit ER', async () => {
      expect(st.visit, 'มี Visit ใน state แล้ว — ไม่สร้างซ้ำ').toBeUndefined();
      await gotoErDashboard(page);
      let patient = st.patient;
      if (patient && st.data.hn) {
        // รอบก่อนลงทะเบียนได้ HN แล้วแต่เปิด Visit ไม่สำเร็จ (dev-x 30 พ.ย. 2026: POST /er/visits 500 "Failed to open ER visit") → เปิด Visit ให้ HN เดิม ไม่สร้างคนซ้ำ
        const hn = st.data.hn as string;
        const res = await page.request.get(`/emr-api/patients/${hn}/visits/status-count`, { headers: { authorization: auth() } });
        await expectOk(res, `เช็ค Visit ค้างของ HN ${hn}`);
        const count = (await res.json()) as { inProgress?: number };
        console.log(`  HN ${hn} Visit ตามสถานะ: ${JSON.stringify(count)}`);
        expect(JSON.stringify(count), 'อ่านจำนวน Visit ค้างต้องได้ช่อง inProgress').toContain('inProgress');
        expect(Number(count.inProgress ?? (count as { data?: { inProgress?: number } }).data?.inProgress), `HN ${hn} ต้องไม่มี Visit ค้าง (เปิดซ้ำไม่ได้)`).toBe(0);
        st.visit = await openErVisitForHn(page, hn);
      } else {
        patient = newTestPatient('MERGE');
        const { hn, dialog } = await registerUnidentifiedFull(page, patient, '45');
        st.patient = patient;
        st.data.hn = hn;
        save(st); // จด HN ทันที เผื่อเปิด Visit ไม่สำเร็จ
        const opened = await confirmOpenErVisit(page, dialog, COVERAGE_UC);
        st.visit = { hn, vn: opened.vn, en: opened.en };
      }
      save(st);
      recordMockPatient(LABEL, { ...patient, citizenId: '-' }, st.visit, 'HN รองสำหรับทดสอบ Merge HN (ไม่ระบุตัวตน) · Visit ER — ดูความคืบหน้าในบรรทัดถัดไปของ HN นี้');
      await dismissToast(page, 'สร้าง Visit สำเร็จ');
      return { name: `${patient.firstName} ${patient.familyName}`, ...st.visit };
    });
    if (!st.visit) throw new Error(`ยังไม่มี Visit: ${failed.join(' · ')}`);
    const visit = st.visit;

    // ── รายละเอียด Encounter ──
    await stage('triage', 'คัดกรอง ER ESI 3 (V/S · CC · PI · GCS · โซน)', async () => {
      await gotoVisit(page, visit);
      const r = await fillTriageFull(page, { level: 3, vitals: TOR_VITALS_NORMAL, escort: /อื่น|พลเมือง|เจ้าหน้าที่|ไม่มี|ญาติ/, transporter: 'พลเมืองดี', illness: TEXT.illness, weight: '65', height: '170', underlying: '' });
      await saveTriageFull(page, visit);
      await expect(page.getByRole('main').getByText('Clinical Summary', { exact: true }), 'บันทึกคัดกรองแล้วต้องไปหน้า Overview').toBeVisible({ timeout: 90_000 });
      return { filled: r.filled, skipped: r.skipped, zone: r.zone };
    });
    await stage('physicianNote', `ER Physician Note + Diagnosis ${DX}`, async () => {
      await gotoVisit(page, visit);
      const r = await savePhysicianNoteFull(page, { dx: DX, illness: TEXT.illness, diagnosisNote: 'Functional dyspepsia', otherText: 'ตรวจแล้วอยู่ในเกณฑ์ปกติ' });
      const ack = (await acknowledgeButton(page).isVisible().catch(() => false)) ? await acknowledgeTreatment(page, visit).catch((e) => `กดไม่สำเร็จ: ${String(e).slice(0, 120)}`) : 'ไม่มีปุ่ม';
      return { dx: r.dx, filled: r.filled, skipped: r.skipped, acknowledge: ack };
    }, ['triage']);
    await stage('nurseNote', 'Nurse Focus Note', () => addNurseNote(page, visit, { focus: 'ปวดท้องใต้ลิ้นปี่', assessment: 'ปวดท้อง pain score 4 รู้สึกตัวดี', intervention: 'ดูแลให้พักและติดตามสัญญาณชีพ', evaluation: 'อาการปวดลดลง pain score 1' }), ['triage']);

    // ── banner + ประวัติ ──
    await stage('flag', 'banner: Flag High Priority', () => addHighAlertFlag(page, visit, { detail: 'MERGE ผู้ป่วยไม่ระบุตัวตน เฝ้าระวังพลัดตกหกล้ม' }), ['triage']);
    await stage('allergy', 'banner / การสั่งยา: แพ้ยา lincomycin (ตรงกับ med0000006)', () => recordAllergyForLinkCheck(page, visit), ['triage']);
    await stage('history', 'ประวัติผ่าตัด + Underlying Disease I10', () => addSurgicalHistory(page, visit, { note: 'MERGE ประวัติผ่าตัดจากการซักประวัติ', underlying: 'I10' }), ['triage']);
    await stage('vaccine', 'ประวัติวัคซีน', () => addVaccine(page, visit, { note: 'MERGE วัคซีน' }), ['triage']);
    await stage('reconcile', 'Reconcile Med', () => reconcileMed(page, visit, { remark: 'MERGE Reconcile' }), ['triage']);
    await stage('procedure', 'หัตถการ ECG + Treatment Note (ทำแล้ว)', () => addTreatmentNote(page, visit, { note: 'MERGE ทำ ECG: normal sinus rhythm', urgency: /^(Routine|ปกติ|Urgent|Stat)/i }), ['triage']);

    // ── Lab / พยาธิวิทยา ──
    await stage('labOrder', 'สั่ง Lab CBC + Chest X-ray', () => orderLabAndImaging(page, visit), ['physicianNote']);
    await stage('thalOrder', 'สั่งธาลัสซีเมีย 63-30313 Hb typing (SBHLAB402 ค้นไม่เจอแล้ว 30 พ.ย. 2026)', () => orderThalassemia(page, visit, { code: '63-30313', note: 'MERGE Thalassemia' }), ['physicianNote']);
    await stage('pathoOrder', 'สั่ง Patho (Biopsy)', () => orderPatho(page, visit, { note: 'MERGE Patho skin biopsy' }), ['physicianNote']);
    await stage('labOrder2', `สั่ง Lab ${CBC2} CBC by automation (ไม่รอเลข LIS)`, () => orderLabChecked(page, visit, CBC2, auth), ['labOrder']);
    await stage('labResult', 'ลงผล Lab CBC by automation (รายงานผลสมบูรณ์)', async () => {
      const task = (st.data.labOrder2 as { labTaskId: number; awaitingExternalId: boolean }[])[0];
      expect(task.awaitingExternalId, 'งาน CBC ต้องไม่รอเลข LIS').toBe(false);
      return enterLabResult(page, visit.hn, task.labTaskId, { productCode: CBC2, fillForm: fillCbc });
    }, ['labOrder2']);
    await stage('xrayResult', 'ห้องรังสี: ถ่ายภาพ + ลงผล Chest X-ray', () => enterXrayResult(page, visit.hn, 'SBHIMG1'), ['labOrder']);
    await stage('thalResult', 'ลงผลธาลัสซีเมีย Hb typing (รายงานผลสมบูรณ์)', () => enterThalassemiaResult(page, visit.hn, (st.data.thalOrder as { history: { labTaskId: number }[] }).history[0].labTaskId, '63-30313'), ['thalOrder']);

    // เลขงาน Patho ไม่ได้มากับ response ตอนสั่ง → อ่านจากหน้า รายการคำสั่ง pathology แล้วใส่ใน state (data.pathoTask)
    await stage('pathoResult', 'ลงผล Patho Biopsy (รายงานผลสมบูรณ์)', () => {
      const task = st.data.pathoTask as { id: number; ln: string } | undefined;
      if (!task) throw new Error('ยังไม่มี data.pathoTask ใน state (เลขงาน + LN ของ Biopsy)');
      return enterPathoResult(page, visit.hn, task.id, task.ln, '50-38001');
    }, ['pathoOrder']);

    // ── ยา ──
    for (const code of MEDS) await stage(`med:${code}`, `สั่งยา ${code}`, () => orderMedicine(page, visit, code), ['physicianNote', 'allergy']);
    const medKeys = MEDS.map((c) => `med:${c}`);
    await stage('prescription', 'ห้องยา A: สร้างใบยา', () => createPrescriptionEr(page, visit.hn), medKeys);
    await stage('appointment', 'นัดติดตามอาการ', () => createAppointment(page, visit, { note: 'MERGE นัดติดตามอาการ' }), ['physicianNote']);

    await stage('retriage', 'คัดกรองซ้ำ: แก้ CC ให้ตรงอาการ', () => retriageWithCc(page, visit), ['physicianNote']);

    // ── ปิดท้าย ──
    const content = ['retriage', 'physicianNote', 'nurseNote', 'flag', 'allergy', 'history', 'vaccine', 'reconcile', 'procedure', 'labResult', 'xrayResult', 'thalOrder', 'thalResult', 'pathoOrder', 'pathoResult', ...medKeys, 'prescription', 'appointment'];
    await stage('dispo', 'Disposition: Improved + With Approval (กลับบ้าน) → ลงนาม', async () => {
      await gotoVisit(page, visit);
      await openDisposition(page);
      const main = page.getByRole('main');
      const improved = main.getByRole('radio', { name: 'Improved', exact: true });
      if (!(await improved.isEnabled())) await startDisposition(page);
      await improved.check();
      await main.getByRole('radio', { name: 'With Approval', exact: true }).check();
      await main.getByRole('textbox', { name: 'ระบุข้อมูลทางคลินิกและการดำเนินโรค' }).fill(TEXT.clinical);
      await main.getByRole('textbox', { name: 'ระบุผลการตรวจเพิ่มเติม' }).fill(TEXT.finding);
      await chooseDispositionDiagnosis(page, DX);
      await saveDispositionDraft(page);
      const signed = await signDisposition(page);
      return { statusCode: signed.statusCode, dischargeTypeCode: signed.dischargeTypeCode, completedAt: signed.completedAt };
    }, content);
    await stage('pay', 'การเงิน: สร้างใบแจ้งหนี้ + ชำระเงินสดทดสอบ', async () => {
      await gotoCashierAccount(page, visit.hn, visit.vn);
      await page.waitForTimeout(3_000);
      const invoiceAll = page.getByRole('main').getByRole('button', { name: 'สร้างใบแจ้งหนี้ทั้งหมด' });
      if (!(await invoiceAll.isEnabled().catch(() => false))) return 'ไม่มีรายการรอสร้างใบแจ้งหนี้';
      return payAllInCash(page);
    }, ['dispo']);
    await stage('dispense', 'ห้องยา A: จัดยา → ยืนยันรอจ่าย → จ่ายยา', () => dispenseAtRoomA(page, visit.hn, (st.data.prescription as { prescriptionId: string }).prescriptionId), ['pay']);
    await stage('close', 'การเงิน: ปิด Visit', async () => {
      const r = await closeVisitAtCashier(page, visit.hn, visit.vn);
      recordMockPatient(LABEL, { ...st.patient!, citizenId: '-' }, visit, `ข้อมูลครบข้อ G SBH-3932 · Discharge With Approval · จ่ายยาแล้ว · ปิด Visit แล้ว (${r.result}${r.outstanding ? ` คงเหลือ ${r.outstanding}` : ''}) · ยังไม่เชื่อมโยง HN`);
      return r;
    }, ['dispense']);

    console.log(`\n===== HN ${visit.hn} · ${visit.vn} · ${visit.en} · เสร็จ: ${st.done.join(', ')}${failed.length ? `\n===== ค้าง: ${failed.join('\n  ')}` : ''}`);
    expect(failed, 'ขั้นที่ยังไม่สำเร็จ').toEqual([]);
  });
});
