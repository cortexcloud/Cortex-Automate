import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, checkStep, clicked, expected, filled, hideCompareTable, holdForClip, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { overlaps, readPdfLayout, type PdfLayout } from '../../../helpers/functions/pdf-barcode';
import { capturePrintJobs, hidePdf, pdfBox, pdfLineAt, showPdf } from '../../../helpers/functions/print-capture';
import { expectPatientInfo, fillNewPatientForm, gotoReception, newPatientButton, openNewVisitPanel, receptionFrame, saveNewPatient, saveNewPatientButton } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { addSelectedDrug, answerOrderAlert, createPrescriptionAt, gotoPharmacy, OPD, openCpoe, selectDrug, signOrders } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { addCoverageFirst, scheduleWalkInRequest, SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-4364 [Pharmacy] แสดงรหัสช่องวางยา (Shelf Code) บนฉลากยา — EXE SBH-4813 · HPY SBH-4816 (TC-001–003) · EDG SBH-4819 (TC-004–007)
// รันบน SBH Dev เท่านั้น (ผู้ใช้สั่ง 11 ธ.ค. 2026) · บัญชี Super_User · คลิปแยกต่อ TC (startClip · R61)
// ผู้ใช้ตอบ 11 ธ.ค.: ผู้ป่วย AUTO 1 ราย เปิด Visit ทิ้งไว้ · แก้รหัสแล้วตั้งกลับท้ายงาน
//   รอบ 2: SBH Dev NSS / CHLORPHENIRAMINE / CALCITONIN ไม่มีสต็อกในคลังยา A → สร้างใบยา 400 "warehouse is not allowed for pharmacy room"
//   ผู้ใช้เลือก: ASPIRIN 81 MG (B2-1-7 → B2-1-8 แล้วตั้งกลับ) แทน NSS · CLOPIDOGREL 75 MG เป็นยาไม่มีรหัส · TC-006 ตั้ง PARACETAMOL เป็น 5-E3-2-10 (รหัสยาวสุดในระบบ) ชั่วคราวแล้วตั้งกลับ A1-3-5
// สำรวจ SBH Dev 11 ธ.ค. (index-Dpb16ZRg.js): รหัสช่องวางยา = ทะเบียนยา /setting/pharmacy/medication-master/<id>/edit › คลังยา › คอลัมน์ Shelf Code ของแถว ห้องยาชั้น 1 (P001 คลังเดียว)
//   ฉลากยา = GET /cortex-api/prescriptions/<id>/labels/pdf → print agent custom_medication_sticker · หน้า 1 = สรุปรายการ · หน้าถัดไป = ฉลากรายตัว (รหัสตัวหนามุมล่างขวา)
// ลำดับ: ใบยา 1 (ASPIRIN + PARACETAMOL + CLOPIDOGREL) → TC-001 (สร้างใบยา) → 004 / 005 / 007 (พิมพ์ฉลากซ้ำจากใบยา 1)
//   → TC-003 (แก้ B2-1-8 แล้วพิมพ์ฉลากซ้ำใบยา 1) → TC-006 (PARACETAMOL 5-E3-2-10 พิมพ์ซ้ำ แล้วคืน A1-3-5) → TC-002 (สั่ง ASPIRIN ใหม่ → ใบยา 2) → คืนค่า B2-1-7
//   SBH4364_SKIP=<รหัสยา,…> = ยาที่สั่ง + ส่งคำสั่งไปแล้วรอบก่อน (ไม่สั่งซ้ำ)
// ทำต่อกับผู้ป่วยเดิม: SBH4364_P=<HN>,<VN>,<EN> · SBH4364_RX1=<เลขใบยา 1> · SBH4364_FROM=<1|4|5|7|3|6|2> (ข้าม TC ก่อนหน้าตามลำดับด้านบน)
// SBH Prod (ผู้ใช้สั่ง 11 ธ.ค. 2026 หลังตรวจว่า Prod มีช่อง shelfCode แล้วแต่ยังไม่มียาตั้งรหัส): ผู้ป่วย AUTO 1 ราย เปิด Visit ทิ้งไว้ · ผ่าน = Done
//   PARACETAMOL / NSS ไม่มีสต็อกห้องยาชั้น 1 ของ Prod → ผู้ใช้เลือก ASPIRIN 81 (ตั้ง B2-1-7 → B2-1-8) · ยา Y = CLOPIDOGREL 75 (ตั้ง A1-3-5 · TC-006 ตั้ง 5-E3-2-10)
//   ยาไม่มีรหัส = VITAMIN B TABLET, COMPOUND (1221060) · ทุกตัวบน Prod เดิมไม่มีรหัส → ตั้งเป็น Precondition ตอนเตรียม แล้วล้างกลับเป็นว่างท้ายงาน
// รัน: npm run test:sbh-dev -- --headed --grep @SBH-4364 · Prod: npm run card:prod -- --headed --grep @SBH-4364

const PROD = SYSTEM === 'sbh-prod';
/** `orig` = รหัสก่อนเริ่มงาน (คืนค่านี้ท้ายงาน) · Prod ยังไม่มียาตั้งรหัส → ตั้ง `shelf` เป็น Precondition ตอนเตรียม */
const MAIN = { id: 46395, code: 'MED0000489', name: 'ASPIRIN 81 MG', label: /ASPIRIN 81 MG/i, qty: '10', shelf: 'B2-1-7', shelfNew: 'B2-1-8', orig: PROD ? '' : 'B2-1-7' };
/** ยา Y (TC-007) + รหัสยาว (TC-006) */
const PARA = PROD
  ? { id: 47537, code: 'MED0001637', name: 'CLOPIDOGREL 75 MG', label: /CLOPIDOGREL 75 MG/i, qty: '10', shelf: 'A1-3-5', shelfLong: '5-E3-2-10', orig: '' }
  : { id: 46524, code: 'MED0000619', name: 'PARACETAMOL 500 MG', label: /PARACETAMOL 500 MG/i, qty: '10', shelf: 'A1-3-5', shelfLong: '5-E3-2-10', orig: 'A1-3-5' };
const NOCODE = PROD
  ? { code: '1221060', name: 'VITAMIN B COMPOUND', label: /VITAMIN B/i, qty: '10', shelf: '' }
  : { code: 'MED0001637', name: 'CLOPIDOGREL 75 MG', label: /CLOPIDOGREL 75 MG/i, qty: '10', shelf: '' };
const RX1_DRUGS = [MAIN, PARA, NOCODE];
const SKIP = (process.env.SBH4364_SKIP ?? '').split(',').filter(Boolean);
const COVERAGE = 'H03 - สิทธิ UC';
const REASON = 'ทดสอบ SBH-4364';
const PARENTS = ['SBH-4364', 'SBH-4813'];
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ORDER = [1, 4, 5, 7, 3, 6, 2];
const from = Number(process.env.SBH4364_FROM ?? 1);
const only = (process.env.SBH4364_ONLY ?? '').split(',').filter(Boolean).map(Number);
const run = (tc: number) => (only.length ? only.includes(tc) : ORDER.indexOf(tc) >= ORDER.indexOf(from));
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

type Label = { pageNo: number; layout: PdfLayout };

/** หน้าฉลากรายตัวของยา — หน้าสรุปรายการยาวได้หลายหน้า (ใบยา 3 รายการ = หน้า 1–2) จึงเลือกเฉพาะหน้าที่มีชื่อโรงพยาบาล (มีแค่ในฉลาก) */
async function labelOf(pdf: Buffer, drug: { label: RegExp; name: string }): Promise<Label> {
  const first = await readPdfLayout(pdf, 1);
  for (let p = 2; p <= first.pages; p++) {
    const layout = await readPdfLayout(pdf, p);
    if (layout.lines.some((l) => /^โรงพยาบาล/.test(l.text)) && layout.lines.some((l) => drug.label.test(l.text))) return { pageNo: p, layout };
  }
  throw new Error(`ไม่พบหน้าฉลากของ ${drug.name} ใน PDF ฉลากยา (${first.pages} หน้า)`);
}
/** บรรทัดมุมล่างขวาของฉลาก (ครึ่งขวา · ส่วนล่าง 25%) */
const bottomRight = (l: PdfLayout) => l.lines.filter((x) => x.box.x > l.width * 0.5 && x.box.y > l.height * 0.75);
const lineOf = (l: PdfLayout, re: RegExp) => l.lines.find((x) => re.test(x.text));
/** กรอบชื่อยาบนฉลาก — pdf.js รวม "(10) 3/3" (ขวา) กับชื่อยา (ซ้าย) เป็นบรรทัดเดียว width ติดลบ → วาดจากขอบซ้ายของข้อความถึงท้ายชื่อยา */
async function drugNameBox(overlay: Locator, l: PdfLayout, re: RegExp) {
  const line = lineOf(l, re);
  if (!line) return undefined;
  const left = Math.min(...l.lines.map((x) => x.box.x));
  const end = line.box.width < 0 ? line.box.x + line.box.width : line.box.x + line.box.width;
  return pdfBox(overlay, { x: left, y: line.box.y, width: end - left, height: line.box.height }, 'ชื่อยา');
}

/** ทะเบียนยา › คลังยา › Shelf Code ของแถว ห้องยาชั้น 1 */
async function openShelfCode(page: Page, id: number): Promise<{ input: Locator; save: Locator }> {
  await page.goto(`/cortex/setting/pharmacy/medication-master/${id}/edit`);
  const main = page.getByRole('main');
  const tab = page.getByRole('tab', { name: 'คลังยา', exact: true }).first();
  await expect(tab).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(2_000);
  await tab.click();
  const table = main.locator('table').filter({ has: page.locator('th', { hasText: /^Shelf Code$/ }) }).first();
  const row = table.locator('tr.ant-table-row').filter({ hasText: OPD.pharmacy.name }).first();
  const input = row.locator('input[type="text"]').first();
  await expect(input, 'ทะเบียนยาต้องมีช่อง Shelf Code ของห้องยาชั้น 1').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_000);
  return { input, save: main.getByRole('button', { name: 'บันทึก', exact: true }) };
}
async function shelfCodeApi(page: Page, auth: () => string, code: string): Promise<string | null> {
  const res = await page.request.get(`/generated-emr-api/medication-warehouse-statuses?filter[medicationCode][equals]=${code}`, { headers: { authorization: auth() } });
  const rows = ((await res.json()) as { data: { locationId: number; shelfCode: string | null }[] }).data;
  return rows.find((r) => r.locationId === 2)?.shelfCode ?? null;
}
/** แก้รหัสช่องวางยาแล้วบันทึก → PUT /cortex-api/medications/<id> + แจ้งเตือน "บันทึกข้อมูลยาแล้ว" */
async function setShelfCode(page: Page, id: number, value: string, evidence: boolean) {
  const { input, save } = await openShelfCode(page, id);
  const before = await input.inputValue();
  await input.fill(value);
  if (evidence) {
    await markEvidence(filled(input), clicked(save));
    await snapEvidence(page, `ก่อนกด — แก้รหัสช่องวางยา ${before} → ${value}`);
    await holdForClip(page, 1_500);
  }
  const put = page.waitForResponse((r) => r.request().method() === 'PUT' && new RegExp(`/cortex-api/medications/${id}$`).test(r.url()), { timeout: 60_000 });
  await save.click();
  const confirm = page.locator('.ant-modal-confirm:visible, .ant-modal:visible').filter({ hasText: /อัปเดตราคา/ });
  if (await confirm.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) throw new Error('บันทึกทะเบียนยาเด้งหน้าต่างอัปเดตราคา — หยุดไม่ตอบแทนผู้ใช้');
  const res = await put;
  expect(res.status(), `บันทึกทะเบียนยาไม่สำเร็จ: ${(await res.text().catch(() => '')).slice(0, 200)}`).toBeLessThan(300);
  const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /บันทึก/ }).last();
  if (evidence && (await toast.isVisible({ timeout: 6_000 }).catch(() => false))) {
    await markEvidence(alerted(toast));
    await snapEvidence(page, `หลังกด — บันทึกรหัสช่องวางยา ${value}`);
    await holdForClip(page, 1_500);
  }
  return before;
}

/** ผู้ป่วย AUTO ใหม่ที่เวชระเบียน + Visit Walk-in คลินิกอายุรกรรมโรคทั่วไป สิทธิ UC + ลงตารางแพทย์ (แบบ SBH-915 บน SBH Dev) */
async function preparePatient(page: Page, note: (t: string, d: string) => void) {
  const patient = newTestPatient('Shelf4364');
  let hn = '';
  let enabled = false;
  await checkStep(page, 'เตรียม ลงทะเบียนผู้ป่วย AUTO ใหม่ที่เวชระเบียน', async () => {
    await gotoReception(page);
    await restartVideo(page);
    await markEvidence(clicked(newPatientButton(page)));
    await fillNewPatientForm(page, patient);
    const f = receptionFrame(page);
    const save = saveNewPatientButton(page);
    await save.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await markEvidence(filled(f.getByTestId('firstName')), filled(f.getByTestId('familyName')), clicked(save));
    await snapEvidence(page, 'ก่อนกด — บันทึกผู้ป่วยใหม่');
    hn = await saveNewPatient(page);
    enabled = await expectPatientInfo(page);
  });
  let vn = '';
  let en = '';
  await checkStep(page, 'เตรียม เปิด Visit OPD สิทธิ UC', async () => {
    if (enabled) await openNewVisitPanel(page);
    const main = page.getByRole('main');
    const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
    await clinicBox.fill('อายุรกรรมโรคทั่วไป');
    await options(page).filter({ hasText: OPD.clinic }).first().click();
    const wrow = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: OPD.clinic }).first();
    await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${OPD.clinic}`).toBeVisible({ timeout: 30_000 });
    await markEvidence(expected(await addCoverageFirst(page, COVERAGE)), expected(wrow));
    await snapEvidence(page, 'ก่อนกด — สร้าง Visit');
    const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
    await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
    const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
    const v = body.data?.createVisit;
    vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
    en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
    if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${hn} · ${vn} · EN ${en} · ${OPD.clinic} · สิทธิ ${COVERAGE}`);
  });
  await checkStep(page, 'เตรียม ลงตารางแพทย์ (เช็คอิน)', async () => {
    const r = await scheduleWalkInRequest(page, hn);
    note('ลงตารางแพทย์', `${r.doctor} · ${r.slot}`);
  });
  return { hn, vn, en };
}

/** EMR ของ Visit → แท็บ คำสั่งการรักษา (แบบ SBH-915 บน SBH Dev) */
async function openEmr(page: Page, hn: string, vn: string, en: string) {
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}&fromApp=opd&preset=opdV2`);
  await expect(main.getByText(`VN ${vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  const cpoeTab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first();
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  if (await cpoeTab.count()) {
    await cpoeTab.click();
    if (!(await search.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false))) await openCpoe(page);
  } else await openCpoe(page);
  for (const tab of ['OPD', 'ประวัติการรักษา', 'เอกสาร']) {
    const t = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: new RegExp(`^\\s*${tab}\\s*$`) });
    if (await t.count()) await t.first().locator('.dv-default-tab-action').click().catch(() => undefined);
  }
  await page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first().click().catch(() => undefined);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(2_000);
}
const cartRows = (page: Page, code: string) => page.getByRole('main').getByRole('row').filter({ hasText: `[${code}]` });
/** สั่งยา 1 รายการ — แถวขึ้นช้า (SBH Dev 11 ธ.ค.: PARACETAMOL ขึ้นหลังรอ 30 วินาที ตะกร้าบันทึกเองแล้ว) → รอต่อแล้วนับแถวซ้ำ */
async function orderDrug(page: Page, drug: { code: string; qty: string }) {
  const before = await cartRows(page, drug.code).count();
  await selectDrug(page, drug.code);
  try {
    const r = await addSelectedDrug(page, drug.code, drug.qty);
    if (r.alert) console.log(`    Drug Alert ${drug.code}: ${(await answerOrderAlert(page, REASON)).text.slice(0, 160)}`);
  } catch (e) {
    console.log(`    เพิ่ม ${drug.code} แถวยังไม่ขึ้นใน 30 วินาที — รอต่อ`);
    await expect.poll(() => cartRows(page, drug.code).count(), { timeout: 60_000, message: `เพิ่ม ${drug.code} ลงตะกร้าไม่สำเร็จ: ${String(e).slice(0, 200)}` }).toBeGreaterThan(before);
  }
  await page.mouse.move(400, 600);
  await expect(cartRows(page, drug.code).first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
}
/** `skipExisting` = ยาที่อยู่ในตะกร้าแล้ว (รอบก่อนค้าง) ไม่สั่งซ้ำ */
async function orderAndSign(page: Page, hn: string, vn: string, en: string, drugs: { code: string; qty: string }[], skipExisting = false) {
  await openEmr(page, hn, vn, en);
  for (const d of drugs) {
    if (skipExisting && (await cartRows(page, d.code).count())) {
      console.log(`    ${d.code} อยู่ในตะกร้าแล้ว — ไม่สั่งซ้ำ`);
      continue;
    }
    await orderDrug(page, d);
  }
  const main = page.getByRole('main');
  await markEvidence(...drugs.map((d) => expected(cartRows(page, d.code).last())), clicked(main.getByRole('button', { name: /ส่งคำสั่ง/ }).first()));
  await snapEvidence(page, 'ก่อนกด — ส่งคำสั่ง');
  const signed = await signOrders(page, REASON);
  expect(signed.accepted, `ส่งคำสั่งไม่สำเร็จ: ${signed.error ?? ''}`).toBe(true);
  await page.waitForTimeout(3_000);
}

/** ห้องยา › Order รอยืนยัน › สร้างใบยา (Print ฉลากยาอัตโนมัติ ติ๊กไว้) → เลขใบยา + PDF ฉลากที่แอปขอแล้วส่งเครื่องพิมพ์ */
async function createPrescriptionWithLabel(page: Page, hn: string, code: string, printer: Awaited<ReturnType<typeof capturePrintJobs>>, only: string[]) {
  const labelRes = page.waitForResponse((r) => /\/cortex-api\/prescriptions\/[^/]+\/labels\/pdf/.test(r.url()), { timeout: 120_000 });
  labelRes.catch(() => undefined);
  const before = printer.jobs.length;
  const r = await createPrescriptionAt(page, hn, code, only);
  if (r.error) throw new Error(`สร้างใบยาไม่สำเร็จ: ${r.error}`);
  const res = await labelRes;
  expect(res.status(), 'ขอ PDF ฉลากยาต้องสำเร็จ').toBe(200);
  expect(res.url(), 'ฉลากต้องเป็นของใบยาที่สร้าง').toContain(`/prescriptions/${encodeURIComponent(r.prescriptionId!)}/labels/pdf`);
  const pdf = await res.body();
  const job = await printer.next(before, 30_000);
  const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /พิมพ์|สร้างใบยา/ }).last();
  const toastText = (await toast.isVisible({ timeout: 6_000 }).catch(() => false)) ? squash(await toast.innerText()) : '';
  if (toastText) {
    await markEvidence(alerted(toast));
    await snapEvidence(page, 'หลังกด — สร้างใบยา');
    await holdForClip(page, 1_500);
  }
  return { rxId: r.prescriptionId!, pdf, printed: job ? new URL(job.url).search : '', toastText };
}

/** ห้องยา › ใบยารอจัด › ใบยา → พิมพ์ใบยา ▾ › พิมพ์ฉลากยาทั้งหมด → PDF ฉลาก */
async function reprintLabels(page: Page, hn: string, rxId: string, printer: Awaited<ReturnType<typeof capturePrintJobs>>) {
  const main = page.getByRole('main');
  if (!/\/pharmacy\//.test(page.url()) || /\/setting\//.test(page.url())) await gotoPharmacy(page); // ทะเบียนยา /setting/pharmacy/… ไม่ใช่หน้าห้องยา
  const tab = main.getByRole('tab', { name: /ใบยารอจัด/ });
  await tab.click();
  await page.waitForTimeout(2_500);
  const search = main.getByPlaceholder('ค้นหา VN, HN');
  await search.fill(hn);
  await search.press('Enter');
  await page.waitForTimeout(2_000);
  const row = main.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: hn }).filter({ hasText: rxId.slice(-5) }).first();
  await expect(row, `ใบยา ${rxId} ต้องอยู่แท็บ ใบยารอจัด`).toBeVisible({ timeout: 60_000 });
  await markEvidence(expected(tab), clicked(row));
  await snapEvidence(page, `ก่อนกด — ใบยา ${rxId} ในแท็บ ใบยารอจัด`);
  await holdForClip(page, 1_500);
  await row.locator('td').nth(3).click();
  await page.waitForURL(new RegExp(`prescriptionId=${rxId}`), { timeout: 90_000 });
  // หน้าใบยาแสดงทุกใบของ Visit — เลือกปุ่ม "พิมพ์ใบยา" ตัวแรกที่อยู่ใต้หัว "ใบยาเลขที่ <5 หลักท้าย>" ตามตำแหน่งบนจอ
  //   (11 ธ.ค. มีใบยา 2 ใบ xpath following:: ได้ปุ่มของใบล่าง)
  const head = main.getByText(new RegExp(`ใบยาเลขที่\\s*${rxId.slice(-5)}`)).filter({ visible: true }).first();
  await expect(head).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  const buttons = main.getByRole('button', { name: /พิมพ์ใบยา/ }).filter({ visible: true });
  const headY = (await head.boundingBox())!.y;
  let pick = -1;
  let best = Infinity;
  for (let i = 0; i < (await buttons.count()); i++) {
    const y = (await buttons.nth(i).boundingBox())?.y ?? -1;
    if (y > headY && y < best) [best, pick] = [y, i];
  }
  expect(pick, `ต้องมีปุ่มพิมพ์ใบยาใต้หัวใบยา ${rxId}`).toBeGreaterThanOrEqual(0);
  const printButton = buttons.nth(pick);
  await expect(printButton).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  await printButton.click();
  const item = page.getByRole('menuitem', { name: 'พิมพ์ฉลากยาทั้งหมด', exact: true });
  await expect(item).toBeVisible({ timeout: 10_000 });
  await markEvidence(clicked(printButton), clicked(item));
  await snapEvidence(page, 'ก่อนกด — พิมพ์ใบยา ▾ › พิมพ์ฉลากยาทั้งหมด');
  await holdForClip(page, 1_500);
  const before = printer.jobs.length;
  const pdfRes = page.waitForResponse((r) => /\/cortex-api\/prescriptions\/[^/]+\/labels\/pdf/.test(r.url()), { timeout: 60_000 });
  await item.click();
  const res = await pdfRes;
  expect(res.status(), 'ขอ PDF ฉลากยาต้องสำเร็จ').toBe(200);
  expect(res.url(), 'ต้องพิมพ์ฉลากของใบยานี้').toContain(`/prescriptions/${encodeURIComponent(rxId)}/labels/pdf`);
  const pdf = await res.body();
  const job = await printer.next(before, 30_000);
  const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /พิมพ์/ }).last();
  const toastText = (await toast.isVisible({ timeout: 6_000 }).catch(() => false)) ? squash(await toast.innerText()) : '';
  if (toastText) {
    await markEvidence(alerted(toast));
    await snapEvidence(page, 'หลังกด — แจ้งเตือนพิมพ์ฉลากยา');
    await holdForClip(page, 1_500);
  }
  return { pdf, printed: job ? new URL(job.url).search : '', toastText };
}

test.describe(`SBH-4364 รหัสช่องวางยาบนฉลากยา (${PROD ? 'SBH Prod' : 'SBH Dev'})`, () => {
  test(
    'ผู้ป่วย 1 ราย: TC-001 / 004–007 ใบยา 1 → TC-003 แก้รหัสแล้วพิมพ์ซ้ำ → TC-002 ใบยา 2 → คืนค่า',
    { tag: ['@SBH-4364', '@SBH-4822', '@SBH-4826', '@SBH-4829', '@SBH-4832', '@SBH-4835', '@SBH-4838', '@SBH-4840'], annotation: PARENTS.map(linear) },
    async ({ page }) => {
      test.skip(SYSTEM === 'dev-x', 'ผู้ใช้สั่งรันบน SBH Dev / SBH Prod');
      test.setTimeout(2_400_000);
      const note = (type: string, description: string) => {
        test.info().annotations.push({ type, description });
        console.log(`    ${type}: ${description}`);
      };
      const printer = await capturePrintJobs(page);
      const auth = trackAuthorization(page);
      const edited = new Set<'main' | 'para'>();

      try {
        await startClip(page, 'เตรียม');
        let [hn, vn, en] = (process.env.SBH4364_P ?? '').split(',');
        if (hn) note('ผู้ป่วย', `ผู้ป่วยเดิม HN ${hn} · ${vn} · EN ${en}`);
        else ({ hn, vn, en } = await preparePatient(page, note));
        console.log(`    ทำต่อกับรายเดิม: SBH4364_P=${hn},${vn},${en}`);

        await checkStep(page, 'เตรียม ตรวจรหัสช่องวางยาตั้งต้นของยา 3 รายการ (API)', async () => {
          if (!/\/cortex\//.test(page.url())) await page.goto('/cortex/apps');
          await page.waitForTimeout(3_000);
          for (const d of RX1_DRUGS) {
            const s = (await shelfCodeApi(page, auth, d.code)) ?? '';
            note(`รหัสช่องวางยา ${d.name}`, s || '(ไม่มี)');
            const ok = PROD && 'orig' in d ? [d.orig, d.shelf] : [d.shelf];
            expect(ok, `${d.name} ต้องมีรหัสช่องวางยา "${ok.join('" หรือ "') || 'ว่าง'}" ก่อนเริ่ม (ได้ "${s}")`).toContain(s);
          }
        });
        // Prod: Precondition ของ TC (ยามีรหัสช่องวางยา) — ตั้งก่อนสร้างใบยา 1
        if (PROD) {
          for (const d of [MAIN, PARA]) {
            if (((await shelfCodeApi(page, auth, d.code)) ?? '') === d.shelf) continue;
            await checkStep(page, `เตรียม (Precondition) ทะเบียนยา ${d.name} › คลังยา › Shelf Code ว่าง → ${d.shelf} › บันทึก`, async () => {
              edited.add(d === MAIN ? 'main' : 'para');
              await setShelfCode(page, d.id, d.shelf, true);
              expect(await shelfCodeApi(page, auth, d.code), 'API ต้องเก็บค่าใหม่').toBe(d.shelf);
            });
          }
        }

        let rx1 = process.env.SBH4364_RX1 ?? '';
        let rx1Label: Buffer | undefined;
        if (!rx1) {
          await checkStep(page, `เตรียม แพทย์สั่ง ${RX1_DRUGS.map((d) => d.name).join(' + ')} แล้วส่งคำสั่ง`, async () => {
            if (SKIP.length) note('สั่งไว้แล้วรอบก่อน', SKIP.join(', '));
            await orderAndSign(page, hn, vn, en, RX1_DRUGS.filter((d) => !SKIP.includes(d.code)), true);
          });
        }

        // ---------- TC-001 ----------
        if (run(1)) {
          await startClip(page, 'TC-001');
          if (!rx1) {
            await checkStep(page, 'TC-001 (SBH-4822) ขั้น 2–3 ห้องยา Order รอยืนยัน → สร้างใบยา (พิมพ์ฉลากอัตโนมัติ)', async () => {
              const r = await createPrescriptionWithLabel(page, hn, MAIN.code, printer, RX1_DRUGS.map((d) => d.code));
              rx1 = r.rxId;
              rx1Label = r.pdf;
              note('ใบยา 1', `${rx1} · ฉลาก ${r.pdf.length} bytes · งานพิมพ์ ${r.printed || '-'} · แจ้งเตือน "${r.toastText}"`);
              console.log(`    ทำต่อ: SBH4364_RX1=${rx1}`);
              await test.info().attach(`ฉลากยา ใบยา 1 ${rx1}.pdf`, { body: r.pdf, contentType: 'application/pdf' });
            });
          } else {
            await checkStep(page, 'TC-001 (SBH-4822) ขั้น 2–3 ใบยาเดิม → พิมพ์ฉลากยาทั้งหมด', async () => {
              rx1Label = (await reprintLabels(page, hn, rx1, printer)).pdf;
            });
          }
          await checkStep(page, `TC-001 (SBH-4822) ขั้น 4 ฉลาก ${MAIN.name} แสดง ${MAIN.shelf} มุมล่างขวา`, async () => {
            const { pageNo, layout } = await labelOf(rx1Label!, MAIN);
            const br = bottomRight(layout);
            const shelf = lineOf(layout, new RegExp(`^${MAIN.shelf}$`));
            note('TC-001 มุมล่างขวา', br.map((l) => l.text).join(' | ') || '(ว่าง)');
            const overlay = await showPdf(page, rx1Label!, `ฉลากยา ${MAIN.name} (ใบยา ${rx1})`, pageNo);
            const rows: CompareRow[] = [
              { label: 'รหัสช่องวางยาบนฉลาก', values: [br.map((l) => l.text).join(' ') || '(ว่าง)', MAIN.shelf], same: !!shelf },
              { label: 'ตำแหน่ง', values: [shelf ? `x ${shelf.box.x.toFixed(0)}–${(shelf.box.x + shelf.box.width).toFixed(0)} / ${layout.width.toFixed(0)} · y ${shelf.box.y.toFixed(0)} / ${layout.height.toFixed(0)} pt` : '-', 'มุมล่างขวา'], same: !!shelf && br.includes(shelf) },
            ];
            await showCompareTable(page, 'TC-001 ฉลาก ASPIRIN 81 MG', ['ฉลากที่พิมพ์', 'Expected'], rows, { side: 'left' });
            const line = await pdfLineAt(overlay, MAIN.shelf);
            await markEvidence(...(line ? [expected(line)] : []));
            await snapEvidence(page, `TC-001 ฉลาก ${MAIN.name}`);
            await holdForClip(page, 2_500);
            for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
          });
          await hideCompareTable(page);
          await hidePdf(page);
        }
        if (!rx1) throw new Error('ยังไม่มีใบยา 1 — ใส่ SBH4364_RX1 หรือเริ่มที่ TC-001');

        // ---------- TC-004 / 005 / 006 / 007: พิมพ์ฉลากซ้ำจากใบยา 1 (ใบเดียวกับ TC-001) ----------
        const reprint = async (tc: string) => {
          let pdf: Buffer | undefined;
          await checkStep(page, `${tc} ห้องยา › ใบยา ${rx1} › พิมพ์ฉลากยาทั้งหมด`, async () => {
            const r = await reprintLabels(page, hn, rx1, printer);
            pdf = r.pdf;
            note(`${tc} พิมพ์ฉลาก`, `ฉลาก ${r.pdf.length} bytes · งานพิมพ์ ${r.printed || '-'} · แจ้งเตือน "${r.toastText}"`);
          });
          return pdf!;
        };

        if (run(4)) {
          await startClip(page, 'TC-004');
          const pdf = await reprint('TC-004 (SBH-4832) ขั้น 2–3');
          await checkStep(page, `TC-004 (SBH-4832) ขั้น 4 ฉลาก ${NOCODE.name} (ไม่มีรหัสช่องวางยา) พิมพ์ได้`, async () => {
            const { pageNo, layout } = await labelOf(pdf, NOCODE);
            const overlay = await showPdf(page, pdf, `ฉลากยา ${NOCODE.name} — ยาไม่มีรหัสช่องวางยา`, pageNo);
            const rows: CompareRow[] = [
              { label: 'สร้างใบยา (TC-001)', values: [`${rx1} สำเร็จ`, 'สร้างได้ ไม่มี error'], same: true },
              { label: 'PDF ฉลากยา', values: ['ได้ (200)', 'พิมพ์ได้'], same: true },
              { label: `หน้าฉลาก ${NOCODE.name}`, values: [`หน้า ${pageNo}`, 'มีฉลากของยานี้'], same: true },
              { label: 'ข้อความ null / undefined', values: [layout.lines.some((l) => /null|undefined/i.test(l.text)) ? 'พบ' : 'ไม่พบ', 'ไม่พบ'], same: !layout.lines.some((l) => /null|undefined/i.test(l.text)) },
            ];
            await showCompareTable(page, 'TC-004 ฉลากยาไม่มีรหัสช่องวางยา', ['ระบบ', 'Expected'], rows, { side: 'left' });
            const name = await drugNameBox(overlay, layout, NOCODE.label);
            await markEvidence(...(name ? [expected(name)] : []));
            await snapEvidence(page, `TC-004 ฉลาก ${NOCODE.name}`);
            await holdForClip(page, 2_500);
            for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
          });
          await hideCompareTable(page);
          await hidePdf(page);
        }

        if (run(5)) {
          await startClip(page, 'TC-005');
          const pdf = await reprint('TC-005 (SBH-4835) ขั้น 1');
          await checkStep(page, `TC-005 (SBH-4835) ขั้น 2–3 มุมล่างขวาว่าง + ตำแหน่งข้อมูลอื่นเทียบฉลาก ${MAIN.name}`, async () => {
            const x = await labelOf(pdf, NOCODE);
            const n = await labelOf(pdf, MAIN);
            const br = bottomRight(x.layout);
            const parts: [string, RegExp, RegExp][] = [
              ['ชื่อโรงพยาบาล', /^โรงพยาบาล/, /^โรงพยาบาล/],
              ['HN / VN', /^HN /, /^HN /],
              ['ชื่อผู้ป่วย', /AUTO/, /AUTO/],
              ['ห้องยา', /ห้องยา/, /ห้องยา/],
              ['ชื่อยา', NOCODE.label, MAIN.label],
              ['วิธีใช้ยา (บรรทัดแรก)', /^(รับประทาน|ใช้|พ่น|หยอด|ฉีด|ทา)/, /^(รับประทาน|ใช้|พ่น|หยอด|ฉีด|ทา|หยด)/],
            ];
            const rows: CompareRow[] = [
              { label: 'มุมล่างขวา', values: [br.map((l) => l.text).join(' | ') || '(ว่าง)', 'ว่าง (ไม่มี null / - )'], same: br.length === 0 },
            ];
            for (const [label, rx, rn] of parts) {
              const a = lineOf(x.layout, rx);
              const b = lineOf(n.layout, rn);
              const same = !!a && !!b && Math.abs(a.box.y - b.box.y) < 1 && Math.abs(a.box.x - b.box.x) < 1;
              rows.push({ label, values: [a ? `x ${a.box.x.toFixed(1)} y ${a.box.y.toFixed(1)}` : 'ไม่พบ', b ? `x ${b.box.x.toFixed(1)} y ${b.box.y.toFixed(1)}` : 'ไม่พบ'], same });
            }
            note('TC-005 ตำแหน่ง', rows.map((r) => `${r.label}: ${r.values.join(' vs ')}`).join(' · '));
            const overlay = await showPdf(page, pdf, `ฉลากยา ${NOCODE.name} (ไม่มีรหัส) — เทียบตำแหน่งกับฉลาก ASPIRIN หน้า ${n.pageNo}`, x.pageNo);
            await showCompareTable(page, `TC-005 ตำแหน่งบนฉลาก (pt)`, [`${NOCODE.name}`, `${MAIN.name}`], rows, { side: 'left' });
            const empty = await pdfBox(overlay, { x: x.layout.width * 0.55, y: x.layout.height * 0.8, width: x.layout.width * 0.4, height: x.layout.height * 0.15 }, 'มุมล่างขวา');
            await markEvidence(expected(empty));
            await snapEvidence(page, `TC-005 ฉลาก ${NOCODE.name} มุมล่างขวาว่าง`);
            await holdForClip(page, 2_000);
            // ฉลาก ASPIRIN วางคู่กันในคลิป
            await hidePdf(page);
            const o2 = await showPdf(page, pdf, `ฉลากยา ${MAIN.name} (มีรหัส ${MAIN.shelf}) — ใช้เทียบตำแหน่ง`, n.pageNo);
            const l2 = await pdfLineAt(o2, MAIN.shelf);
            await markEvidence(...(l2 ? [expected(l2)] : []));
            await snapEvidence(page, `TC-005 ฉลาก ${MAIN.name} ที่ใช้เทียบ`);
            await holdForClip(page, 2_000);
            for (const r of rows) expect(r.same, `${r.label}: ${r.values.join(' vs ')}`).toBe(true);
          });
          await hideCompareTable(page);
          await hidePdf(page);
        }

        if (run(7)) {
          await startClip(page, 'TC-007');
          const pdf = await reprint('TC-007 (SBH-4840) ขั้น 3');
          for (const [d, other] of [[MAIN, PARA], [PARA, MAIN]] as const) {
            await checkStep(page, `TC-007 (SBH-4840) ขั้น 4 ฉลาก ${d.name} แสดง ${d.shelf} ของยาตัวเอง`, async () => {
              const { pageNo, layout } = await labelOf(pdf, d);
              const br = bottomRight(layout).map((l) => l.text);
              const rows: CompareRow[] = [
                { label: `รหัสบนฉลาก ${d.name}`, values: [br.join(' ') || '(ว่าง)', d.shelf], same: br.includes(d.shelf) },
                { label: `ไม่มีรหัสของ ${other.name}`, values: [layout.lines.some((l) => l.text === other.shelf) ? `พบ ${other.shelf}` : 'ไม่พบ', `ไม่พบ ${other.shelf}`], same: !layout.lines.some((l) => l.text === other.shelf) },
              ];
              const overlay = await showPdf(page, pdf, `ฉลากยา ${d.name} (หน้า ${pageNo} ของใบยา ${rx1})`, pageNo);
              await showCompareTable(page, `TC-007 ฉลาก ${d.name}`, ['ฉลากที่พิมพ์', 'Expected'], rows, { side: 'left' });
              const line = await pdfLineAt(overlay, d.shelf);
              const name = await drugNameBox(overlay, layout, d.label);
              await markEvidence(...(name ? [expected(name)] : []), ...(line ? [expected(line)] : []));
              await snapEvidence(page, `TC-007 ฉลาก ${d.name}`);
              await holdForClip(page, 3_500);
              for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
            });
            await hideCompareTable(page);
            await hidePdf(page);
          }
        }

        // ---------- TC-003: แก้รหัส B2-1-8 → พิมพ์ฉลากซ้ำของใบยา 1 ----------
        if (run(3)) {
          await startClip(page, 'TC-003');
          await checkStep(page, `TC-003 (SBH-4829) ขั้น 2 ทะเบียนยา ${MAIN.name} › คลังยา › Shelf Code ${MAIN.shelf} → ${MAIN.shelfNew} › บันทึก`, async () => {
            edited.add('main');
            const before = await setShelfCode(page, MAIN.id, MAIN.shelfNew, true);
            note('TC-003 แก้รหัส', `${before} → ${MAIN.shelfNew}`);
            expect(await shelfCodeApi(page, auth, MAIN.code), 'API ต้องเก็บค่าใหม่').toBe(MAIN.shelfNew);
          });
          const pdf = await reprint('TC-003 (SBH-4829) ขั้น 3');
          await checkStep(page, `TC-003 (SBH-4829) ขั้น 4 ฉลากพิมพ์ซ้ำของใบยาเดิมแสดง ${MAIN.shelfNew}`, async () => {
            const { pageNo, layout } = await labelOf(pdf, MAIN);
            const br = bottomRight(layout).map((l) => l.text);
            const rows: CompareRow[] = [
              { label: 'ใบยา', values: [`${rx1} (สร้างตอนรหัสเป็น ${MAIN.shelf})`, 'ใบยาเดิม'], same: true },
              { label: 'รหัสบนฉลากที่พิมพ์ซ้ำ', values: [br.join(' ') || '(ว่าง)', `${MAIN.shelfNew} (ค่าปัจจุบัน)`], same: br.includes(MAIN.shelfNew) },
              { label: `ไม่แสดง ${MAIN.shelf}`, values: [layout.lines.some((l) => l.text === MAIN.shelf) ? 'พบ' : 'ไม่พบ', 'ไม่พบ'], same: !layout.lines.some((l) => l.text === MAIN.shelf) },
            ];
            const overlay = await showPdf(page, pdf, `ฉลากยา ${MAIN.name} พิมพ์ซ้ำ (ใบยา ${rx1})`, pageNo);
            await showCompareTable(page, 'TC-003 พิมพ์ฉลากซ้ำหลังแก้รหัส', ['ฉลากที่พิมพ์', 'Expected'], rows, { side: 'left' });
            const line = await pdfLineAt(overlay, MAIN.shelfNew);
            await markEvidence(...(line ? [expected(line)] : []));
            await snapEvidence(page, `TC-003 ฉลาก ${MAIN.name} พิมพ์ซ้ำ`);
            await holdForClip(page, 2_500);
            for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
          });
          await hideCompareTable(page);
          await hidePdf(page);
        }

        // ---------- TC-006: PARACETAMOL ตั้งเป็นรหัสยาวสุดในระบบชั่วคราว → พิมพ์ฉลากซ้ำใบยา 1 → คืน A1-3-5 ----------
        if (run(6)) {
          await startClip(page, 'TC-006');
          await checkStep(page, `TC-006 (SBH-4838) ขั้น 2 ทะเบียนยา ${PARA.name} › Shelf Code ${PARA.shelf} → ${PARA.shelfLong} (${PROD ? 'รหัสยาว' : 'ยาวสุดในระบบ'} ${PARA.shelfLong.length} ตัว) › บันทึก`, async () => {
            edited.add('para');
            const before = await setShelfCode(page, PARA.id, PARA.shelfLong, true);
            note('TC-006 แก้รหัส', `${before} → ${PARA.shelfLong}`);
            expect(await shelfCodeApi(page, auth, PARA.code), 'API ต้องเก็บค่าใหม่').toBe(PARA.shelfLong);
          });
          const pdf = await reprint('TC-006 (SBH-4838) ขั้น 3');
          await checkStep(page, `TC-006 (SBH-4838) ขั้น 4 รหัสยาวสุด ${PARA.shelfLong} (${PARA.shelfLong.length} ตัว) แสดงครบไม่ทับข้อมูลอื่น`, async () => {
            const { pageNo, layout } = await labelOf(pdf, PARA);
            const shelf = lineOf(layout, new RegExp(`^${PARA.shelfLong}$`));
            const hits = shelf ? layout.lines.filter((l) => l !== shelf && overlaps(l.box, shelf.box)) : [];
            const inside = !!shelf && shelf.box.x >= 0 && shelf.box.x + shelf.box.width <= layout.width && shelf.box.y + shelf.box.height <= layout.height;
            const rows: CompareRow[] = [
              { label: 'รหัสช่องวางยาบนฉลาก', values: [bottomRight(layout).map((l) => l.text).join(' ') || '(ว่าง)', `${PARA.shelfLong} ครบทุกตัวอักษร`], same: !!shelf },
              { label: 'ทับข้อความอื่น', values: [hits.map((h) => h.text).join(' | ') || 'ไม่ทับ', 'ไม่ทับ'], same: !!shelf && hits.length === 0 },
              { label: 'อยู่ในขอบฉลาก', values: [shelf ? `ขวาสุด ${(shelf.box.x + shelf.box.width).toFixed(0)} / ${layout.width.toFixed(0)} pt` : '-', 'ไม่ล้นขอบ'], same: inside },
            ];
            note('TC-006', rows.map((r) => `${r.label}: ${r.values[0]}`).join(' · '));
            const overlay = await showPdf(page, pdf, `ฉลากยา ${PARA.name} — รหัสช่องวางยายาว ${PARA.shelfLong}`, pageNo);
            await showCompareTable(page, 'TC-006 รหัสช่องวางยายาวสุด', ['ฉลากที่พิมพ์', 'Expected'], rows, { side: 'left' });
            const line = await pdfLineAt(overlay, PARA.shelfLong);
            await markEvidence(...(line ? [expected(line)] : []));
            await snapEvidence(page, `TC-006 ฉลาก ${PARA.name}`);
            await holdForClip(page, 2_500);
            for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
          });
          await hideCompareTable(page);
          await hidePdf(page);
          // Prod: ล้างเป็นว่างท้ายงานใน finally (ไม่ต้องคืน A1-3-5 ระหว่างทาง)
          if (!PROD) await checkStep(page, `TC-006 (SBH-4838) คืนค่า ${PARA.name} เป็น ${PARA.shelf}`, async () => {
            await setShelfCode(page, PARA.id, PARA.shelf, true);
            expect(await shelfCodeApi(page, auth, PARA.code), 'ต้องคืนค่าเดิม').toBe(PARA.shelf);
            edited.delete('para');
          });
        }

        // ---------- TC-002: Order ใหม่หลังแก้รหัส → ใบยา 2 ----------
        if (run(2)) {
          await startClip(page, 'TC-002');
          await checkStep(page, `TC-002 (SBH-4826) ขั้น 2 ทะเบียนยา ${MAIN.name} › Shelf Code เป็น ${MAIN.shelfNew}`, async () => {
            edited.add('main');
            // ปกติแก้แล้วตอน TC-003 (รันก่อน) — รันเฉพาะ TC-002 ให้แก้ที่นี่
            if ((await shelfCodeApi(page, auth, MAIN.code)) !== MAIN.shelfNew) note('TC-002 แก้รหัส', `${await setShelfCode(page, MAIN.id, MAIN.shelfNew, true)} → ${MAIN.shelfNew}`);
            const shown = (await openShelfCode(page, MAIN.id)).input;
            await expect(shown).toHaveValue(MAIN.shelfNew);
            await markEvidence(expected(shown));
            await snapEvidence(page, `TC-002 ทะเบียนยา Shelf Code = ${MAIN.shelfNew} (บันทึกแล้วตอน TC-003)`);
            await holdForClip(page, 1_500);
          });
          await checkStep(page, `TC-002 (SBH-4826) ขั้น 3 Order ใหม่ แพทย์สั่ง ${MAIN.name} แล้วส่งคำสั่ง`, async () => {
            await orderAndSign(page, hn, vn, en, [MAIN]);
          });
          let rx2 = '';
          let pdf: Buffer | undefined;
          await checkStep(page, 'TC-002 (SBH-4826) ขั้น 4 ห้องยา Order รอยืนยัน → สร้างใบยา (พิมพ์ฉลากอัตโนมัติ)', async () => {
            const r = await createPrescriptionWithLabel(page, hn, MAIN.code, printer, [MAIN.code]);
            rx2 = r.rxId;
            pdf = r.pdf;
            note('ใบยา 2', `${rx2} · ฉลาก ${r.pdf.length} bytes · งานพิมพ์ ${r.printed || '-'} · แจ้งเตือน "${r.toastText}"`);
            await test.info().attach(`ฉลากยา ใบยา 2 ${rx2}.pdf`, { body: r.pdf, contentType: 'application/pdf' });
          });
          await checkStep(page, `TC-002 (SBH-4826) ขั้น 5 ฉลากใบยาใหม่แสดง ${MAIN.shelfNew}`, async () => {
            const { pageNo, layout } = await labelOf(pdf!, MAIN);
            const br = bottomRight(layout).map((l) => l.text);
            const rows: CompareRow[] = [
              { label: 'ใบยา', values: [`${rx2} (สร้างหลังแก้รหัส)`, 'ใบยาใหม่'], same: !!rx2 && rx2 !== rx1 },
              { label: 'รหัสบนฉลาก', values: [br.join(' ') || '(ว่าง)', MAIN.shelfNew], same: br.includes(MAIN.shelfNew) },
              { label: `ไม่แสดง ${MAIN.shelf}`, values: [layout.lines.some((l) => l.text === MAIN.shelf) ? 'พบ' : 'ไม่พบ', 'ไม่พบ'], same: !layout.lines.some((l) => l.text === MAIN.shelf) },
            ];
            const overlay = await showPdf(page, pdf!, `ฉลากยา ${MAIN.name} (ใบยาใหม่ ${rx2})`, pageNo);
            await showCompareTable(page, 'TC-002 ฉลากหลังแก้รหัส', ['ฉลากที่พิมพ์', 'Expected'], rows, { side: 'left' });
            const line = await pdfLineAt(overlay, MAIN.shelfNew);
            await markEvidence(...(line ? [expected(line)] : []));
            await snapEvidence(page, `TC-002 ฉลาก ${MAIN.name} ใบยาใหม่`);
            await holdForClip(page, 2_500);
            for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
          });
          await hideCompareTable(page);
          await hidePdf(page);
        }
      } finally {
        // ผู้ใช้สั่ง: แก้แล้วตั้งกลับค่าเดิมท้ายงาน (รวมกรณีเทสพังกลางทาง)
        if (edited.size) {
          await startClip(page, 'คืนค่า').catch(() => undefined);
          await hideCompareTable(page).catch(() => undefined);
          await hidePdf(page).catch(() => undefined);
          for (const d of [...(edited.has('main') ? [MAIN] : []), ...(edited.has('para') ? [PARA] : [])]) {
            await checkStep(page, `คืนค่า รหัสช่องวางยา ${d.name} เป็น ${d.orig || 'ว่าง'}`, async () => {
              const now = (await shelfCodeApi(page, auth, d.code)) ?? '';
              if (now !== d.orig) await setShelfCode(page, d.id, d.orig, true);
              const after = (await shelfCodeApi(page, auth, d.code)) ?? '';
              note(`คืนค่า ${d.name}`, `${now || '(ว่าง)'} → ${after || '(ว่าง)'}`);
              expect(after, 'ต้องคืนค่าเดิม').toBe(d.orig);
            });
          }
        }
      }
    },
  );
});
