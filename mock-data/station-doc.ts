import type { Locator, Page, Response } from '@playwright/test';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { hidePdf, pdfLineAt, pdfPages, showPdf } from '../helpers/functions/print-capture';
import type { BugDef } from './bizsim';
import { OPD, openDocumentsMenu, type PrintCapture } from './bizsim-opd';
import { expect } from './fixtures';
import { screenAndReady } from './station-dx';
import { norm, scheduleAndCheckIn, type NurVisit } from './station-nur';
import { createVisit, openVisitPanel, options, pickClinic, registerRegPatient } from './station-reg';
import { careMenu } from './uat-play';
import { addCoverageFirst } from './uat-er';

// ตัวช่วยหมวด DOC (เอกสารทางการแพทย์ 6 ข้อ) ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 3 ธ.ค. 2026 · ผู้ป่วยสำรวจ HN 6905754 ปิด Visit แล้ว)
// - เมนูขวา "ใบรับรองแพทย์" → ช่อง "ค้นหาเอกสารที่ต้องการสร้าง" มี 4 แบบ (ต่างด้าว / ใบขับขี่ / ลาป่วย / Fit to Fly) · ฟอร์มอยู่ใน `[class*=report-form-fields]` (ไม่มี <form>)
// - บันทึก = ปุ่ม "บันทึก" มุมขวาบนของแผงเอกสาร → POST /cortex-api/reports/generate (ตอบเป็น PDF + header x-document-id) → GET /cortex-api/documents/<id>/file
// - เมนูซ้าย "เอกสาร" (EMR + เวชระเบียน) ตั้งตัวกรองแพทย์ = ผู้ล็อกอินให้เอง แต่ document_index.practitioner ว่าง → ตาราง "ไม่มีข้อมูล" จนกดลบตัวกรอง
// - ตัวแสดง PDF (react-pdf-viewer) ใช้ pdf worker คนละรุ่นกับไฟล์ที่ fixture cache ไว้ → ต้องรันด้วย NO_ASSET_CACHE=1 (ไม่งั้นขึ้น "API version 3.4.120 does not match Worker 6.4.299")
// - ปุ่ม Print ของตัวแสดง → วาดหน้า PDF เป็นภาพใน `.rpv-print__zone` แล้วเรียก window.print() (หน้าต่างพิมพ์ของ Chrome ถ่ายภาพไม่ได้ → ตรวจภาพใน zone + จำลอง media print)
// - Co-pay: ATORVASTATIN MED0000524 เหตุผล B เครดิตเต็ม → แก้เหตุผลเป็น F ถึงมียอดต้องชำระ + ปุ่ม "พิมพ์ Co-pay" (documents/generate · sbh_copay_document)
// - ใบส่งตัว: เมนูเอกสาร → สร้างเอกสาร → ประเภท "ส่งไปรักษาต่อ" → "แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ"

export const DOC_ISSUES = {
  foreignIncomplete: { title: 'ใบรับรองแพทย์ต่างด้าวแสดงผลไม่ครบ (เบอร์โทรผู้ป่วย / ช่องติ๊กผลตรวจ / สรุปผลการตรวจ)', module: 'EMR / ใบรับรองแพทย์', type: 'Bug', priority: 'High' },
  saraburiTemplate: { title: 'เอกสารยังไม่เป็น Template ของ รพ.สระบุรี (ไม่มีชื่อ / ตราโรงพยาบาลสระบุรี)', module: 'EMR / เอกสารทางการแพทย์', type: 'Bug', priority: 'High' },
  fitToFly: { title: 'ใบรับรองแพทย์ Fit to Fly แสดงข้อมูลไม่ถูกต้อง (Age / Sex / Birth Date)', module: 'EMR / ใบรับรองแพทย์', type: 'Bug', priority: 'High' },
  printPreviewBlank: { title: 'Preview ก่อน Print ใบรับรองแพทย์เป็นหน้าขาว', module: 'EMR / เอกสาร / พิมพ์', type: 'Bug', priority: 'Low' },
  docFilter: { title: 'เมนูเอกสารตั้งตัวกรองแพทย์ = ผู้ล็อกอินให้เอง เอกสารที่สร้างจึงไม่แสดง ("ไม่มีข้อมูล")', module: 'EMR / เมนูเอกสาร', type: 'Bug', priority: 'High' },
  copayTemplate: { title: 'เอกสาร Co-pay หัวเอกสารเป็น "โรงพยาบาลเอชแล็บ" ไม่ใช่ Format ของ รพ.สระบุรี', module: 'CPOE / พิมพ์ Co-pay', type: 'Bug', priority: 'Medium' },
  referTemplate: { title: 'ใบส่งตัว (Refer Out) ไม่มีตรา / ชื่อ รพ.สระบุรี (ช่อง "จาก" ว่าง · มีแค่ข้อความ "ตราโรงพยาบาล")', module: 'EMR / เอกสาร / ใบส่งตัว', type: 'Bug', priority: 'Medium' },
} satisfies Record<string, BugDef>;

export const CERTS = {
  foreign: 'ใบรับรองแพทย์ตรวจสุขภาพคนต่างด้าว / แรงงานต่างด้าว',
  driver: 'ใบรับรองแพทย์ใบขับขี่',
  sick: 'ใบรับรองแพทย์ลาป่วย',
  fly: 'ใบรับรองแพทย์เดินทางต่างประเทศ (Fit to Fly Medical Certificate)',
} as const;
export const PATIENT_PHONE = '0800000000';
export const NED = { code: 'MED0000524', name: 'ATORVASTATIN 20 MG TABLET', qty: '10' };
export const SARABURI = /โรงพยาบาลสระบุรี/;

const main = (page: Page) => page.getByRole('main');
/** ฟอร์มของแผงเอกสารที่เปิดอยู่ (ตัวที่มองเห็นล่าสุด) */
export const docForm = (page: Page): Locator => main(page).locator('[class*=report-form-fields]').filter({ visible: true }).last();

/** ผู้ป่วยใหม่ (ลงทะเบียนพร้อมเบอร์มือถือ + ผู้ติดต่อ) → Visit Walk-in อายุรกรรม → ลงตาราง + เช็คอิน → คัดกรอง + พร้อมตรวจ */
export async function openDocVisit(page: Page, authorization: string, print: PrintCapture, caseId: string): Promise<{ v: NurVisit; notes: string[] }> {
  const { patient, hn } = await registerRegPatient(page, authorization, caseId, { contact: true });
  await openVisitPanel(page, hn);
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  await addCoverageFirst(page, OPD.coverage);
  const visit = await createVisit(page, print, { label: `Station-OPD ${caseId}`, patient, hn, detail: 'Walk-in' });
  const en = visit.ens[0];
  expect(en, 'ต้องได้ EN ของ Visit').toBeTruthy();
  const v: NurVisit = { ...visit, hn, en, patient };
  const notes = [`HN ${hn} · VN ${v.vn} · EN ${en} · มือถือ ${PATIENT_PHONE}`, await scheduleAndCheckIn(page, v), await screenAndReady(page, v, caseId)];
  return { v, notes };
}

/** เลือกเอกสารในช่อง "ค้นหาเอกสารที่ต้องการสร้าง" (รายการเลื่อน) */
async function pickDocument(page: Page, name: string) {
  const search = main(page).locator('.ant-select').filter({ visible: true }).filter({ hasText: 'ค้นหาเอกสารที่ต้องการสร้าง' }).last();
  await expect(async () => {
    await search.click({ force: true });
    await expect(options(page).first()).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 40_000 });
  const holder = page.locator('.ant-select-dropdown:visible .rc-virtual-list-holder');
  const option = options(page).filter({ hasText: name }).first();
  for (let i = 0; i < 15 && !(await option.isVisible().catch(() => false)); i++) {
    await holder.evaluate((e) => (e.scrollTop += 150)).catch(() => undefined);
    await page.waitForTimeout(250);
  }
  if (!(await option.isVisible().catch(() => false))) {
    // รายการยาว (หน้าสร้างเอกสารแสดงทุกแบบของประเภท) → พิมพ์ค้นแทนการเลื่อน
    await page.keyboard.type(name.replace('ใบรับรองแพทย์', '').trim().slice(0, 12), { delay: 40 });
    await page.waitForTimeout(1_000);
  }
  await option.click();
  await expect(docForm(page)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
}

/** เมนูขวา "ใบรับรองแพทย์" → เลือกแบบ */
export async function openCertPanel(page: Page, name: string) {
  const search = main(page).locator('.ant-select').filter({ hasText: 'ค้นหาเอกสารที่ต้องการสร้าง' }).last();
  await careMenu(page, 'ใบรับรองแพทย์', search);
  await pickDocument(page, name);
}

/** เมนูซ้าย "เอกสาร" → สร้างเอกสาร → ประเภท (รายการเลื่อน) → เอกสาร */
export async function openCreateDocument(page: Page, type: string, name: string): Promise<Locator> {
  const create = await openDocumentsMenu(page);
  await page.mouse.click(560, 650);
  await create.click();
  const typeSelect = main(page).getByText('ประเภท:', { exact: true }).last().locator('xpath=following::*[contains(@class,"ant-select")][1]');
  await expect(typeSelect).toBeVisible({ timeout: 30_000 });
  await typeSelect.click();
  const holder = page.locator('.ant-select-dropdown:visible .rc-virtual-list-holder');
  const option = options(page).filter({ hasText: new RegExp(`^${type}$`) }).first();
  for (let i = 0; i < 25 && !(await option.isVisible().catch(() => false)); i++) {
    await holder.evaluate((e) => (e.scrollTop += 150)).catch(() => undefined);
    await page.waitForTimeout(200);
  }
  await option.click();
  await expect(typeSelect).toHaveText(type);
  await pickDocument(page, name);
  return typeSelect;
}

/** กรอกช่องที่ยังว่างของฟอร์ม: ข้อความ = `text` (ช่อง Diagnosis ใช้ `dx`) · กลุ่ม radio ที่ยังไม่เลือก = ตัวแรก · คืนรายการช่องที่กรอก */
export async function fillEmpty(page: Page, text: string, dx = `${OPD.dx.name} (${OPD.dx.code})`): Promise<string[]> {
  const f = docForm(page);
  const done: string[] = [];
  for (const box of await f.locator('textarea, input[type=text]:not([role=combobox])').all()) {
    if (!(await box.isVisible()) || !(await box.isEditable()) || (await box.inputValue())) continue;
    const ph = (await box.getAttribute('placeholder')) ?? '';
    if (/วันที่|date/i.test(ph)) continue;
    const value = /diagnosis|วินิจฉัย/i.test(ph) ? dx : /เบอร์|โทร/.test(ph) ? '0361234567' : text;
    await box.fill(value);
    done.push(`${ph || 'ช่อง'} = ${value}`);
  }
  for (const group of await f.locator('.ant-radio-group').all()) {
    if (!(await group.isVisible()) || (await group.locator('input[type=radio]:checked').count())) continue;
    const first = group.locator('label').first();
    await first.click();
    done.push(`เลือก ${norm(await first.innerText())}`);
  }
  return done;
}

/** ปุ่ม "บันทึก" มุมขวาบนของแผงเอกสาร (ตัวขวาสุดที่อยู่แถบบน) */
async function saveButton(page: Page): Promise<Locator> {
  const buttons = main(page).getByRole('button', { name: /บันทึก/ }).filter({ visible: true });
  let best: { i: number; x: number } | undefined;
  for (let i = 0; i < (await buttons.count()); i++) {
    const b = await buttons.nth(i).boundingBox();
    const t = (await buttons.nth(i).innerText()).trim();
    if (b && t === 'บันทึก' && b.y < 280 && (!best || b.x > best.x)) best = { i, x: b.x };
  }
  if (!best) throw new Error('ไม่พบปุ่มบันทึกของแผงเอกสาร');
  return buttons.nth(best.i);
}

export interface SavedDoc { id: string; pdf: Buffer; text: string; notice: Locator }

/** บันทึกเอกสาร → reports/generate → PDF ที่ระบบเก็บ (documents/<id>/file) */
export async function saveDocument(page: Page, authorization: string, name: string): Promise<SavedDoc> {
  const button = await saveButton(page);
  await markEvidence(filled(docForm(page)), expected(button));
  await snapEvidence(page, `ก่อนบันทึก — ${name.slice(0, 30)}`);
  const generated = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/cortex-api/reports/generate'), { timeout: 60_000 });
  await button.click();
  const res: Response = await generated;
  expect(res.status(), `บันทึก${name}`).toBeLessThan(300);
  const id = res.headers()['x-document-id'];
  expect(id, 'ต้องได้เลขเอกสาร (x-document-id)').toBeTruthy();
  const notice = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /สำเร็จ/ }).first();
  await notice.waitFor({ timeout: 15_000 }).catch(() => undefined);
  const file = await page.request.get(`/cortex-api/documents/${id}/file`, { headers: { authorization } });
  expect(file.status(), 'ดึงไฟล์เอกสาร').toBe(200);
  const pdf = await file.body();
  const text = norm((await pdfPages(pdf)).join(' '));
  return { id, pdf, text, notice };
}

/** เปิด PDF ซ้อนบนจอ → ตีกรอบบรรทัดตาม `lines` (ไม่พบบรรทัดก็ข้าม) → คืน overlay */
export async function showDoc(page: Page, pdf: Buffer, caption: string, lines: (string | RegExp)[] = []): Promise<{ overlay: Locator; marks: Locator[] }> {
  const overlay = await showPdf(page, pdf, caption, 1, { fit: 'height', textLayer: true });
  const marks: Locator[] = [];
  for (const l of lines) {
    const m = await pdfLineAt(overlay, l);
    if (m) marks.push(m);
  }
  return { overlay, marks };
}
export { hidePdf };

/** ข้อความหัวเอกสาร (ก่อนหัวข้อแรก) — ไว้ดูชื่อโรงพยาบาล */
export const headerOf = (text: string, until: RegExp) => text.split(until)[0] ?? text;

/** เมนูเอกสาร (ตัวกรองตั้งต้น): แถวของเอกสาร `name` · ตัวกรองแพทย์ที่ตั้งให้เอง · ตาราง */
export async function findDocRow(page: Page, name: string | RegExp): Promise<{ row: Locator; visible: boolean; filterTag: string; tag: Locator; table: Locator }> {
  await openDocumentsMenu(page);
  await page.mouse.click(560, 650);
  const table = main(page).locator('.ant-table').filter({ visible: true }).first();
  await expect(table).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(5_000);
  const row = main(page).locator('tr.ant-table-row').filter({ hasText: name }).first();
  const tag = main(page).locator('.ant-select-selection-item').filter({ visible: true }).filter({ has: page.locator('.ant-select-selection-item-remove') }).first();
  const filterTag = (await tag.innerText().catch(() => '')).trim();
  return { row, visible: await row.isVisible().catch(() => false), filterTag, tag, table };
}

/** ลบตัวกรองแพทย์ (ป้ายใน select) แล้วรอแถว */
export async function clearDoctorFilter(page: Page, tag: Locator, row: Locator) {
  await tag.locator('.ant-select-selection-item-remove').click();
  await expect(row, 'ลบตัวกรองแพทย์แล้วต้องเห็นเอกสาร').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_000);
}

/** ปิดแท็บแผงขวา (เช่น "ใบรับรองแพทย์" / "สร้างเอกสาร") — กันบันทึกครั้งถัดไปไปบันทึกฟอร์มเดิมซ้ำ */
export async function closePanelTab(page: Page, name: string) {
  const tab = main(page).locator('.ant-tabs-tab').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) });
  for (let i = await tab.count(); i > 0; i--) {
    await tab.first().locator('.ant-tabs-tab-remove').click().catch(() => undefined);
    await page.waitForTimeout(800);
  }
}

/** ตัวแสดง PDF ของแถวเอกสาร → ปุ่ม Print → ภาพหน้าที่จะพิมพ์ (`.rpv-print__zone`) */
export async function viewAndPrint(page: Page, row: Locator): Promise<{ viewer: Locator; viewerText: string; printCalls: number; printImages: string[]; error?: string }> {
  await row.getByRole('button', { name: /^(View|ดูข้อมูล)$/ }).click(); // SBH Dev (8 ธ.ค.) ปุ่มชื่อ ดูข้อมูล
  const viewer = page.locator('.ant-modal-container').filter({ visible: true }).last();
  await expect(viewer).toBeVisible({ timeout: 30_000 });
  const err = viewer.locator('.rpv-core__doc-error-text');
  const printButton = viewer.getByRole('button', { name: 'Print' });
  await expect(printButton.or(err).first()).toBeVisible({ timeout: 60_000 });
  if (await err.isVisible().catch(() => false)) return { viewer, viewerText: '', printCalls: 0, printImages: [], error: (await err.innerText()).trim() };
  await expect(viewer.locator('.rpv-core__text-layer, canvas').first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  const viewerText = norm(await viewer.innerText()).slice(0, 300);
  await markEvidence(expected(viewer.locator('.rpv-core__inner-pages').first()), expected(printButton));
  await snapEvidence(page, 'ตัวแสดงเอกสาร (Preview)');
  await page.evaluate(() => {
    (window as unknown as { __printCalls: number }).__printCalls = 0;
    window.print = () => {
      (window as unknown as { __printCalls: number }).__printCalls++;
    };
  });
  await printButton.click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls), { timeout: 60_000 }).toBeGreaterThan(0);
  const printCalls = await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls);
  const printImages = await page.evaluate(() => [...document.querySelectorAll('.rpv-print__zone img')].map((i) => `${(i as HTMLImageElement).naturalWidth}x${(i as HTMLImageElement).naturalHeight}`));
  return { viewer, viewerText, printCalls, printImages };
}

/** หน้าที่ส่งเข้า window.print (จำลอง media print) → ภาพหลักฐาน */
export async function snapPrintMedia(page: Page, name: string) {
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(1_500);
  await snapEvidence(page, name);
  await page.emulateMedia({ media: 'screen' });
}

/** ปิดตัวแสดง PDF */
export async function closeViewer(page: Page) {
  const viewer = page.locator('.ant-modal-container').filter({ visible: true }).last();
  await viewer.getByRole('button', { name: 'Close' }).first().click().catch(() => page.keyboard.press('Escape'));
}
