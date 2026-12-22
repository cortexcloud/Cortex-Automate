import { expect, type Locator, type Page } from '@playwright/test';

// แท็บ GENERAL OPD Note (EMR OPD · emr-form-builder · shadow DOM) — กรอกครบทุกส่วน (SBH-4459 รอบกรอกครบ · SBH Dev 15 ธ.ค. 2026)
// ส่วน: Chief complaint · Present illness · Vital signs · Body metric · Physical examination (rich text + ตาราง System) ·
// Body chart (เลือกแบบภาพ "Select an option" → canvas) · Document upload (แถว ชื่อ / รายละเอียด / ไฟล์) ·
// Verified Underlying Disease (อ่านอย่างเดียว · ดึงจาก U/D) · Diagnosis general (note + ICD + ประเภท + Status + Severity + Onset)
// ฟอร์มย่อยอาจขึ้น "ไม่สามารถแสดงฟอร์มได้" หลังโหลดหน้า → ensureGeneralFormsLoaded กด ดาวน์โหลดอีกครั้ง
// ใช้ได้ทั้งตอนแพทย์บันทึกครั้งแรก และตอนแก้หลังปิด Visit (หลังกด แก้ไข) — ไม่กดบันทึกเอง

export type GeneralNoteValues = {
  cc: string;
  pi: string;
  vitals: { sys: string; dia: string; pr: string; rr: string; temp: string; spo2: string; pain: string };
  body: { weight: string; height: string };
  peSummary: string;
  /** แถวในตาราง System ที่ตั้ง ไม่ปกติ (เริ่ม 1) + รายละเอียด */
  peAbnormal: { row: number; detail: string };
  /** จุดวาดบน Body chart (สัดส่วนของ canvas) */
  bodyPoints: [number, number][];
  docName: string;
  docDetail: string;
  docFile?: string;
  dxNote: string;
  dxCode: string;
  dxCategory: 'Principal' | 'Comorbid' | 'Complication';
  dxStatus: 'Provisional' | 'Confirmed';
  dxSeverity: 'Mild' | 'Moderate' | 'Severe';
  /** yyyy-MM-ddTHH:mm */
  dxOnset: string;
};

export type FilledSection = { section: string; field: string; value: string; target: Locator };
type Log = (s: string) => void;

export const generalPanel = (page: Page): Locator => page.getByRole('tabpanel', { name: /GENERAL OPD Note/i }).filter({ visible: true }).first();

export const byPath = (panel: Locator, p: string) => panel.locator(`mb-input[path="${p}"]`).locator('textarea, input').first();
export const CC_PATH = 'chief_complaint_suggestion_general_v1/chief_complaint/presenting_problem';
export const PI_PATH = 'present_illness_general_v1/widget_present_illness_general_v1/story';
export const DXNOTE_PATH = 'diagnosis_onset_general_v2/doctor_diagnosis_note/synopsis';
const DX0 = 'diagnosis_onset_general_v2/problem_diagnosis:0';

/** ฟอร์มย่อยขึ้น "ไม่สามารถแสดงฟอร์มได้" (SBH Dev หลังโหลดหน้า) → กด ดาวน์โหลดอีกครั้ง วนจนช่อง CC พร้อม */
export async function ensureGeneralFormsLoaded(page: Page, log: Log = () => undefined) {
  const panel = generalPanel(page);
  const retry = panel.getByText('ดาวน์โหลดอีกครั้ง').filter({ visible: true });
  const cc = byPath(panel, CC_PATH);
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(3_000);
    const n = await retry.count();
    const loading = await panel.getByText(/^Loading .*\.\.\.$/).filter({ visible: true }).count();
    if (n === 0 && loading === 0 && (await cc.isVisible().catch(() => false))) return;
    if (n > 0) {
      log(`  ฟอร์มย่อยโหลดไม่ขึ้น ${n} ส่วน → กด ดาวน์โหลดอีกครั้ง (รอบ ${i + 1})`);
      for (let k = 0; k < n; k++) await retry.first().click().catch(() => undefined);
      await page.waitForTimeout(4_000);
    }
  }
  await expect(cc, 'ฟอร์ม GENERAL OPD Note ต้องโหลดครบ (ช่องสรุปอาการ)').toBeVisible({ timeout: 30_000 });
}

/** หัวส่วน (ข้อความหัว collapse) → เลื่อนให้อยู่บนสุดของแผง */
export async function scrollToSection(panel: Locator, title: string) {
  const h = panel.getByText(title, { exact: true }).first();
  await h.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await panel.page().waitForTimeout(600);
  return h;
}

async function setText(target: Locator, value: string) {
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await target.click();
  await target.fill(value);
  await target.press('Tab').catch(() => undefined);
}

export async function fillTextAndVitals(page: Page, v: GeneralNoteValues, out: FilledSection[], log: Log) {
  const panel = generalPanel(page);
  const cc = byPath(panel, CC_PATH);
  await setText(cc, v.cc);
  out.push({ section: 'Chief complaint general', field: 'สรุปอาการและอื่น ๆ', value: v.cc, target: cc });
  const pi = byPath(panel, PI_PATH);
  await setText(pi, v.pi);
  out.push({ section: 'Present illness general', field: 'ประวัติเจ็บป่วยปัจจุบัน', value: v.pi, target: pi });
  log('  กรอก CC + Present illness');

  const num = (ph: string) => panel.locator(`input[type="number"][placeholder="${ph}"]`).first();
  for (const [ph, val, label] of [['Systolic', v.vitals.sys, 'BP Systolic'], ['Diastolic', v.vitals.dia, 'BP Diastolic'], ['PR', v.vitals.pr, 'PR'], ['RR', v.vitals.rr, 'RR'], ['Temp', v.vitals.temp, 'Temperature'], ['SpO2', v.vitals.spo2, 'SpO2']] as const) {
    const t = num(ph);
    await setText(t, val);
    out.push({ section: 'Vital signs general', field: label, value: val, target: t });
  }
  const pain = panel.locator('select').filter({ hasText: 'Pain score' }).first();
  await pain.selectOption(v.vitals.pain);
  out.push({ section: 'Vital signs general', field: 'Pain score', value: v.vitals.pain, target: pain });
  log('  กรอก Vital signs');

  const w = panel.locator('input[aria-label="Weight (kg)"]').first();
  const h = panel.locator('input[aria-label="Height"]').first();
  await setText(w, v.body.weight);
  await setText(h, v.body.height);
  out.push({ section: 'Body metric general', field: 'Weight (kg)', value: v.body.weight, target: w });
  out.push({ section: 'Body metric general', field: 'Height', value: v.body.height, target: h });
  log('  กรอก Body metric');
}

export async function fillPhysicalExam(page: Page, v: GeneralNoteValues, out: FilledSection[], log: Log) {
  const panel = generalPanel(page);
  await scrollToSection(panel, 'Physical examination general');
  const rich = panel.locator('[contenteditable="true"]').filter({ visible: true }).first();
  await expect(rich, 'Physical examination: ต้องมีช่องข้อความ (rich text)').toBeVisible({ timeout: 30_000 });
  await rich.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.type(v.peSummary, { delay: 10 });
  out.push({ section: 'Physical examination general', field: 'สรุปผลการตรวจ (rich text)', value: v.peSummary, target: rich });
  // ล้างทุกแถวก่อน (ปกติ + ลบรายละเอียด) — กันรายละเอียดของรอบก่อน / ร่างที่ค้างจากการกดยกเลิก ติดไปกับการบันทึก (SBH-4459 15 ธ.ค.)
  const radios = panel.locator('input[type="radio"]');
  for (let r = 1; r <= 7; r++) {
    const d = panel.locator(`input[aria-label="Detail ${r}"]`).first();
    if (!(await d.count())) break;
    if (r !== v.peAbnormal.row) {
      const normal = radios.nth((r - 1) * 2);
      if (!(await normal.isChecked().catch(() => false))) await normal.check({ force: true });
      if (await d.inputValue().catch(() => '')) await setText(d, '');
    }
  }
  const sys = panel.locator(`input[aria-label="System ${v.peAbnormal.row}"]`).first();
  const sysName = (await sys.inputValue().catch(() => '')) || `แถว ${v.peAbnormal.row}`;
  const abnormal = panel.locator('input[type="radio"]').nth((v.peAbnormal.row - 1) * 2 + 1);
  await abnormal.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await abnormal.check({ force: true });
  const detail = panel.locator(`input[aria-label="Detail ${v.peAbnormal.row}"]`).first();
  await setText(detail, v.peAbnormal.detail);
  out.push({ section: 'Physical examination general', field: `${sysName} = ไม่ปกติ`, value: v.peAbnormal.detail, target: detail });
  log(`  กรอก Physical examination (${sysName} ไม่ปกติ)`);
}

/** Body chart: ไม่มีรายการ → เพิ่มรายการ · ภาพ (Adult Male) โหลด ~30 วิ · canvas 3 ชั้นซ้อนกัน วาดที่ชั้นบนสุด */
export async function fillBodyChart(page: Page, v: GeneralNoteValues, out: FilledSection[], log: Log) {
  const panel = generalPanel(page);
  const head = await scrollToSection(panel, 'Body chart');
  const sec = head.locator('xpath=ancestor::*[contains(@class,"ant-collapse-item")][1]');
  const canvas = sec.locator('canvas').last();
  if (!(await canvas.isVisible({ timeout: 5_000 }).catch(() => false))) {
    const add = sec.getByText('เพิ่มรายการ', { exact: true }).filter({ visible: true }).first();
    if (await add.isVisible().catch(() => false)) {
      log('  Body chart ยังไม่มีรายการ → กด เพิ่มรายการ');
      await add.click();
    }
    const retry = sec.getByText('Retry saved chart', { exact: true }).filter({ visible: true });
    if (await retry.isVisible({ timeout: 3_000 }).catch(() => false)) {
      log('  Body chart: Retry saved chart');
      await retry.click();
    }
  }
  await expect(canvas, 'Body chart: ภาพร่างกายต้องโหลด (ไม่ค้าง Asset Loading)').toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(2_000);
  await canvas.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(1_000);
  const box = (await canvas.boundingBox())!;
  for (const [x, y] of v.bodyPoints) {
    const sx = box.x + box.width * x;
    const sy = box.y + box.height * y;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 30, sy + 10, { steps: 8 });
    await page.mouse.move(sx + 5, sy + 30, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(500);
  }
  out.push({ section: 'Body chart', field: 'วาดบนภาพร่างกาย', value: `เพิ่มเส้น ${v.bodyPoints.length} ตำแหน่ง`, target: canvas });
  log('  วาด Body chart');
}

export const docComponent = (page: Page) => generalPanel(page).locator('document-upload-with-action-general-v1').first();

/** PDF ทดสอบ (ระบบรับเฉพาะ PDF — รูปได้ 422 "all files must be PDF") */
export function testPdf(file: string, text: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('node:fs') as typeof import('node:fs');
  const body = `BT /F1 18 Tf 30 150 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${body.length}>>\nstream\n${body}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let pdf = '%PDF-1.4\n';
  const xref: number[] = [];
  objs.forEach((o, i) => { xref.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const start = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${xref.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF\n`;
  fs.writeFileSync(file, pdf);
  return file;
}

/** Document upload (web component · select ชื่อเอกสาร / ช่องรายละเอียด / ไฟล์ PDF) — ไม่มีแถว → + เพิ่มรายการ */
export async function fillDocUpload(page: Page, v: GeneralNoteValues, out: FilledSection[], log: Log) {
  const panel = generalPanel(page);
  await scrollToSection(panel, 'Document upload general');
  const el = docComponent(page);
  const name = el.locator('select[aria-label="ชื่อเอกสาร"]').first();
  // แถวที่มีไฟล์แล้วไม่มีช่องแนบไฟล์ใหม่ (แสดงชื่อไฟล์แทน) → เปลี่ยนไฟล์ = ลบแถว แล้วเพิ่มแถวใหม่ (ลบได้ทันที ไม่มีหน้าต่างยืนยัน)
  if (v.docFile && (await name.isVisible({ timeout: 5_000 }).catch(() => false)) && !(await el.locator('input[type="file"]').count())) {
    const old = (await el.getByText(/\.pdf$/).allInnerTexts().catch(() => [])).join(' / ');
    log(`  Document upload: แถวเดิมมีไฟล์ ${old || '-'} → ลบแถว แล้วเพิ่มแถวใหม่`);
    await el.getByRole('button', { name: 'ลบ', exact: true }).first().click();
    await page.waitForTimeout(1_500);
  }
  if (!(await name.isVisible({ timeout: 5_000 }).catch(() => false))) {
    await el.getByRole('button', { name: /เพิ่มรายการ/ }).first().click();
    await expect(name, 'Document upload: กด เพิ่มรายการ แล้วต้องมีช่องชื่อเอกสาร').toBeVisible({ timeout: 15_000 });
  }
  await name.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await name.selectOption({ label: v.docName });
  out.push({ section: 'Document upload general', field: 'ชื่อเอกสาร', value: v.docName, target: name });
  const detail = el.locator('input[aria-label="รายละเอียดเอกสาร"]').first();
  await setText(detail, v.docDetail);
  out.push({ section: 'Document upload general', field: 'รายละเอียดเอกสาร', value: v.docDetail, target: detail });
  if (v.docFile) {
    const up = page.waitForResponse((r) => r.request().method() === 'POST' && /documents\/upload-by-hn/.test(r.url()), { timeout: 60_000 });
    await el.locator('input[type="file"]').first().setInputFiles(v.docFile);
    const res = await up;
    expect(res.ok(), `Document upload: อัปโหลดไฟล์ต้องสำเร็จ ได้ ${res.status()} ${res.ok() ? '' : (await res.text()).slice(0, 200)}`).toBe(true);
    await page.waitForTimeout(3_000);
    const link = el.getByText(/\.pdf$/).filter({ visible: true }).first();
    out.push({ section: 'Document upload general', field: 'เอกสารแนบ', value: (await link.innerText().catch(() => '')) || v.docFile.split(/[\\/]/).pop()!, target: link });
  }
  log(`  กรอก Document upload (${v.docName})`);
}

/** ตัวเลือกของ mb-select / mb-text-select ในแถว Diagnosis (sl-menu-item role=menuitem) */
async function pickQualifier(page: Page, host: Locator, value: string) {
  await host.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const item = page.getByRole('menuitem', { name: value, exact: true }).filter({ visible: true }).first();
  // คลิกแรกบางครั้งแค่ย้าย focus (dropdown ไม่เปิด) → คลิกซ้ำได้ 3 ครั้ง
  for (let i = 0; i < 3 && !(await item.isVisible().catch(() => false)); i++) {
    await host.click({ position: { x: 20, y: 15 } });
    await item.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined);
  }
  await item.click();
  await page.waitForTimeout(1_000);
}

export async function fillDiagnosis(page: Page, v: GeneralNoteValues, out: FilledSection[], log: Log) {
  const panel = generalPanel(page);
  await scrollToSection(panel, 'Diagnosis general');
  const dxNote = byPath(panel, DXNOTE_PATH);
  await setText(dxNote, v.dxNote);
  out.push({ section: 'Diagnosis general', field: 'Doctor diagnosis note', value: v.dxNote, target: dxNote });
  const row = panel.locator('[data-dx-index="0"]').first();
  await row.scrollIntoViewIfNeeded();
  if (!new RegExp(v.dxCode).test(await row.innerText())) {
    await row.getByRole('combobox').first().click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.type(v.dxCode, { delay: 60 });
    const option = page.getByRole('option').filter({ visible: true }).filter({ hasText: new RegExp(`^\\s*${v.dxCode}\\b`) }).first();
    await expect(option, `ค้น Diagnosis ${v.dxCode} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
    await option.click();
    await page.waitForTimeout(1_500);
  }
  out.push({ section: 'Diagnosis general', field: 'Diagnosis 1', value: v.dxCode, target: row });
  const cat = panel.locator(`[path="${DX0}/problem_diagnosis_qualifier/diagnostic_category"]`).first();
  await pickQualifier(page, cat, v.dxCategory);
  out.push({ section: 'Diagnosis general', field: 'ประเภท', value: v.dxCategory, target: cat });
  const st = panel.locator(`[path="${DX0}/problem_diagnosis_qualifier/diagnostic_status"]`).first();
  await pickQualifier(page, st, v.dxStatus);
  out.push({ section: 'Diagnosis general', field: 'Status', value: v.dxStatus, target: st });
  const sev = panel.locator(`[path="${DX0}/severity"]`).first();
  await pickQualifier(page, sev, v.dxSeverity);
  out.push({ section: 'Diagnosis general', field: 'Severity', value: v.dxSeverity, target: sev });
  const onset = panel.locator(`[path="${DX0}/date_time_of_onset"] input[type="datetime-local"]`).first();
  await onset.fill(v.dxOnset);
  await onset.press('Tab').catch(() => undefined);
  out.push({ section: 'Diagnosis general', field: 'Onset', value: v.dxOnset, target: onset });
  log(`  กรอก Diagnosis (${v.dxCode} · ${v.dxCategory} · ${v.dxStatus} · ${v.dxSeverity})`);
}

/** กรอกทุกส่วนของ GENERAL OPD Note ตาม values · คืนรายการช่องที่กรอก (ไว้ตีกรอบ / ตารางเทียบ) */
export async function fillGeneralNoteAll(page: Page, v: GeneralNoteValues, log: Log = () => undefined, opt: { skipBody?: boolean } = {}): Promise<FilledSection[]> {
  const out: FilledSection[] = [];
  await ensureGeneralFormsLoaded(page, log);
  await fillTextAndVitals(page, v, out, log);
  await fillPhysicalExam(page, v, out, log);
  if (opt.skipBody) log('  ข้าม Body chart (SBH-4459: วาดหลังปิด Visit แล้วบันทึกไม่ได้ — 400 Invalid attachment encounter context)');
  else await fillBodyChart(page, v, out, log);
  await fillDocUpload(page, v, out, log);
  await fillDiagnosis(page, v, out, log);
  return out;
}

// ── ตรวจหลังโหลดหน้าใหม่ (หน้าอ่านอย่างเดียวหลังปิด Visit) ─────────────────────────────
// หน้าอ่านอย่างเดียวไม่มีช่องกรอก (viewer ของแต่ละส่วน) → อ่านข้อความบนจอ + ข้อมูลที่บันทึกจริงจาก GET clinical-form-groups
// ข้อสังเกต SBH Dev 15 ธ.ค. 2026: viewer ไม่แสดง Severity ("—") และ Body chart ("-") ทั้งที่บันทึกแล้ว (เป็นตั้งแต่ก่อนปิด Visit)

export const PE_ROWS = ['HEENT', 'Lung', 'Abdomen', 'Perineum', 'Back', 'Neuro', 'Extremities'];

/** รอหน้าอ่านอย่างเดียวของ GENERAL OPD Note: ทุกส่วนโหลด (ไม่มี ดาวน์โหลดอีกครั้ง / Loading) + มีป้าย VERSION */
export async function ensureGeneralViewerLoaded(page: Page, log: Log = () => undefined) {
  const panel = generalPanel(page);
  const retry = panel.getByText('ดาวน์โหลดอีกครั้ง').filter({ visible: true });
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(3_000);
    const n = await retry.count();
    const loading = await panel.getByText(/^Loading .*\.\.\.$/).filter({ visible: true }).count();
    const text = await viewerText(page);
    if (n === 0 && loading === 0 && text.includes('Diagnostic category') && text.includes('เอกสารแนบ')) return;
    if (n > 0) {
      log(`  ส่วนอ่านอย่างเดียวโหลดไม่ขึ้น ${n} ส่วน → กด ดาวน์โหลดอีกครั้ง (รอบ ${i + 1})`);
      for (let k = 0; k < n; k++) await retry.first().click().catch(() => undefined);
    }
  }
}

/** ข้อความทั้งแผง (รวม shadow DOM · ไม่รวม style) บรรทัดละ 1 ข้อความ */
export async function viewerText(page: Page): Promise<string> {
  return generalPanel(page).evaluate((root) => {
    const out: string[] = [];
    const walk = (n: Node) => {
      for (const c of Array.from(n.childNodes)) {
        if (c.nodeType === 3) { const t = (c.textContent ?? '').trim(); if (t) out.push(t); }
        else if (c.nodeType === 1) {
          const el = c as Element;
          if (el.tagName === 'STYLE' || el.tagName === 'SCRIPT') continue;
          if (el.shadowRoot) walk(el.shadowRoot);
          walk(el);
        }
      }
    };
    walk(root);
    return out.join('\n');
  }).catch(() => '');
}

const SECTIONS = ['Chief complaint general', 'Present illness general', 'Vital signs general', 'Body metric general', 'Physical examination general', 'Body chart', 'Document upload general', 'Verified Underlying Disease', 'Diagnosis general'];

/** แบ่งข้อความตามหัวส่วน (บรรทัดที่ตรงชื่อส่วนครั้งแรก) */
function splitSections(text: string): Record<string, string[]> {
  const lines = text.split('\n');
  const out: Record<string, string[]> = {};
  let cur = '';
  for (const l of lines) {
    if (SECTIONS.includes(l) && !(l in out)) { cur = l; out[cur] = []; continue; }
    if (cur) out[cur].push(l);
  }
  return out;
}
const after = (lines: string[] = [], label: string, nth = 0) => {
  let seen = 0;
  for (let i = 0; i < lines.length - 1; i++) if (lines[i] === label && seen++ === nth) return lines[i + 1];
  return '';
};

/** ค่าบนหน้าอ่านอย่างเดียว (key เดียวกับ expectedValues) + VERSION ของแต่ละส่วน */
export async function readGeneralViewer(page: Page, peRow: number) {
  const sec = splitSections(await viewerText(page));
  const pe = sec['Physical examination general'] ?? [];
  const rowAt = pe.indexOf(PE_ROWS[peRow - 1]);
  const version: Record<string, string> = {};
  for (const [k, v] of Object.entries(sec)) version[k] = (v.find((x) => /VERSION \d+/.test(x)) ?? '').replace(/.*(VERSION \d+).*/, '$1');
  const vs = sec['Vital signs general'];
  const num = (s: string) => (s.match(/-?\d+(\.\d+)?/) ?? [''])[0];
  const values: Record<string, string> = {
    cc: after(sec['Chief complaint general'], 'Presenting problem'),
    pi: after(sec['Present illness general'], 'Present illness'),
    sys: num(after(vs, 'Systolic')), dia: num(after(vs, 'Diastolic')), pr: num(after(vs, 'PR')), rr: num(after(vs, 'RR')),
    temp: num(after(vs, 'Temperature')), spo2: num(after(vs, 'SpO₂')), pain: after(vs, 'Pain score (0–10)'),
    weight: num(after(sec['Body metric general'], 'Weight')), height: num(after(sec['Body metric general'], 'Height')),
    peSummary: pe.find((x) => /^PE /.test(x)) ?? '',
    peAbnormal: rowAt >= 0 ? pe[rowAt + 1] ?? '' : '',
    peDetail: rowAt >= 0 ? pe[rowAt + 2] ?? '' : '',
    bodyChart: after(sec['Body chart'], 'Body chart'),
    docName: after(sec['Document upload general'], 'ชื่อเอกสาร'),
    docDetail: after(sec['Document upload general'], 'รายละเอียด'),
    docFile: after(sec['Document upload general'], 'เอกสารแนบ'),
    dxNote: after(sec['Diagnosis general'], 'Doctor diagnosis note'),
    dxCode: after(sec['Diagnosis general'], 'Diagnosis'),
    dxCategory: after(sec['Diagnosis general'], 'Diagnostic category'),
    dxStatus: after(sec['Diagnosis general'], 'Diagnostic status'),
    dxSeverity: after(sec['Diagnosis general'], 'Severity'),
    dxOnset: after(sec['Diagnosis general'], 'Onset'),
  };
  return { values, version, sections: sec };
}

/** ดัก GET clinical-form-groups?encounterId= (ข้อมูลที่บันทึกของทุกส่วน) — เรียกก่อนโหลดหน้า แล้ว get() หลังหน้าโหลด */
export function captureSavedGroups(page: Page) {
  let body: unknown = null;
  const on = async (r: import('@playwright/test').Response) => {
    if (r.request().method() !== 'GET' || !/\/clinical-form-groups\?encounterId=/.test(r.url())) return;
    const j = await r.json().catch(() => null);
    if (j) body = j;
  };
  page.on('response', on);
  return { get: () => body, stop: () => page.off('response', on) };
}

/** รวม flat ของทุก occurrence ที่บันทึกแล้ว (ไม่รวมร่าง) เป็น map เดียว */
export function savedFlat(body: unknown): Record<string, string> {
  const flat: Record<string, string> = {};
  const walk = (o: unknown, inDraft: boolean) => {
    if (!o || typeof o !== 'object') return;
    const obj = o as Record<string, unknown>;
    if (!inDraft && obj.flat && typeof obj.flat === 'object') for (const [k, v] of Object.entries(obj.flat as Record<string, unknown>)) flat[k] = String(v);
    for (const [k, v] of Object.entries(obj)) if (k !== 'flat') walk(v, inDraft || k === 'draft' || k === 'drafts');
  };
  walk(body, false);
  return flat;
}

/** ค่าจากข้อมูลที่บันทึก (key เดียวกับ expectedValues) */
export function savedValues(flat: Record<string, string>, peRow: number): Record<string, string> {
  const pick = (re: RegExp) => { const k = Object.keys(flat).find((x) => re.test(x)); return k ? flat[k] : ''; };
  const pe = PE_ROWS[peRow - 1];
  const peIdx = Object.keys(flat).find((k) => /examination_findings:\d+\/system_or_structure_examined$/.test(k) && flat[k] === pe)?.match(/examination_findings:(\d+)/)?.[1];
  const peKey = (s: string) => (peIdx === undefined ? '' : flat[Object.keys(flat).find((k) => k.endsWith(`examination_findings:${peIdx}/${s}`)) ?? ''] ?? '');
  const docs = Object.keys(flat).filter((k) => /document_uploads\/document:\d+\/file_name$/.test(k)).map((k) => k.match(/document:(\d+)/)![1]);
  const doc = (s: string) => docs.map((i) => flat[Object.keys(flat).find((k) => k.endsWith(`document:${i}/${s}`)) ?? ''] ?? '').join(' / ');
  const onsetUtc = pick(/problem_diagnosis:0\/date_time_of_onset$/);
  const onset = onsetUtc ? new Date(new Date(onsetUtc).getTime() + 7 * 3600_000).toISOString().slice(0, 16) : '';
  return {
    cc: pick(/chief_complaint\/presenting_problem$/),
    pi: pick(/widget_present_illness_general_v1\/story$/),
    sys: pick(/blood_pressure\/systolic\|magnitude$/), dia: pick(/blood_pressure\/diastolic\|magnitude$/),
    pr: pick(/pulse_heart_beat\/rate\|magnitude$/), rr: pick(/respiration\/rate\|magnitude$/),
    temp: pick(/body_temperature\/temperature\|magnitude$/), spo2: pick(/pulse_oximetry\/spo\|numerator$/),
    pain: pick(/pain_scale_vas\/any_event:0\/overall_score$/),
    weight: pick(/body_weight\/weight\|magnitude$/), height: pick(/height_length\/height_length\|magnitude$/),
    peSummary: pick(/physical_examination_findings\/any_event:0\/description$/).replace(/<[^>]+>/g, ''),
    peAbnormal: peKey('clinical_interpretation|value') === 'Abnormal' ? 'ไม่ปกติ' : peKey('clinical_interpretation|value'),
    peDetail: peKey('clinical_description'),
    bodyChart: pick(/body_chart_v2\/widget_body_chart_v1\/media_file\/identifier:0\/identifier_value\|id$/),
    docName: doc('document_type|value'), docDetail: doc('description'), docFile: doc('file_name'),
    dxNote: pick(/doctor_diagnosis_note\/synopsis$/),
    dxCode: pick(/problem_diagnosis:0\/problem_diagnosis_name\|code$/),
    dxCategory: pick(/problem_diagnosis:0\/problem_diagnosis_qualifier\/diagnostic_category\|value$/),
    dxStatus: pick(/problem_diagnosis:0\/problem_diagnosis_qualifier\/diagnostic_status\|value$/),
    dxSeverity: pick(/problem_diagnosis:0\/severity\|value$/),
    dxOnset: onset,
  };
}

/** ค่าที่คาด — key ร่วมกับ readGeneralViewer / savedValues */
export function expectedValues(v: GeneralNoteValues): Record<string, string> {
  return {
    cc: v.cc, pi: v.pi, sys: v.vitals.sys, dia: v.vitals.dia, pr: v.vitals.pr, rr: v.vitals.rr, temp: v.vitals.temp, spo2: v.vitals.spo2, pain: v.vitals.pain,
    weight: v.body.weight, height: v.body.height, peSummary: v.peSummary, peAbnormal: 'ไม่ปกติ', peDetail: v.peAbnormal.detail,
    docName: v.docName, docDetail: v.docDetail, dxNote: v.dxNote, dxCode: v.dxCode, dxCategory: v.dxCategory, dxStatus: v.dxStatus, dxSeverity: v.dxSeverity, dxOnset: v.dxOnset,
  };
}

export const FIELD_LABEL: Record<string, string> = {
  cc: 'Chief complaint', pi: 'Present illness', sys: 'BP Systolic', dia: 'BP Diastolic', pr: 'PR', rr: 'RR', temp: 'Temperature', spo2: 'SpO2', pain: 'Pain score',
  weight: 'Weight (kg)', height: 'Height', peSummary: 'PE สรุปผล', peAbnormal: 'PE แถวไม่ปกติ', peDetail: 'PE รายละเอียด', bodyChart: 'Body chart (รหัสภาพวาด)', docName: 'ชื่อเอกสาร', docDetail: 'รายละเอียดเอกสาร',
  docFile: 'เอกสารแนบ', dxNote: 'Doctor diagnosis note', dxCode: 'Diagnosis', dxCategory: 'ประเภท', dxStatus: 'Status', dxSeverity: 'Severity', dxOnset: 'Onset',
};

const DX_NAME: Record<string, string> = { K30: 'Functional dyspepsia', R51: 'Headache', J00: 'Acute nasopharyngitis' };
// ตัวเลือกบนฟอร์ม → คำที่ระบบบันทึก / แสดง (SBH Dev 15 ธ.ค. 2026: Comorbid → Secondary diagnosis · Confirmed → Established)
const CATEGORY: Record<string, string[]> = { Principal: ['Principal'], Comorbid: ['Comorbid', 'Secondary diagnosis'], Complication: ['Complication'] };
const STATUS: Record<string, string[]> = { Confirmed: ['Confirmed', 'Established'], Provisional: ['Provisional', 'Working', 'Preliminary'] };
const thaiDate = (iso: string) => { const [d, t] = iso.split('T'); const [y, m, dd] = d.split('-'); return `${dd}/${m}/${Number(y) + 543} ${t.slice(0, 5)}`; };

/** เทียบ 1 ช่อง: where = 'api' (ข้อมูลที่บันทึก) / 'viewer' (หน้าอ่านอย่างเดียว) */
export function sameValue(key: string, actual: string, want: string, where: 'api' | 'viewer' = 'api') {
  const a = (actual ?? '').trim();
  if (['sys', 'dia', 'pr', 'rr', 'temp', 'spo2', 'pain', 'weight', 'height'].includes(key)) return a !== '' && Number(a) === Number(want);
  if (key === 'dxOnset') return where === 'api' ? a.slice(0, 16) === want.slice(0, 16) : a.includes(thaiDate(want));
  if (key === 'dxCode') return where === 'api' ? a === want : a.includes(DX_NAME[want] ?? want);
  if (key === 'dxStatus') return (STATUS[want] ?? [want]).some((s) => a.includes(s));
  if (key === 'dxCategory') return (CATEGORY[want] ?? [want]).some((s) => a.includes(s));
  return a.includes(want);
}

/** ช่องที่หน้าอ่านอย่างเดียวไม่แสดงค่า (เป็นตั้งแต่ก่อนปิด Visit) — ผลตัดสินจากข้อมูลที่บันทึก */
export const VIEWER_GAP = ['dxSeverity', 'bodyChart'];
