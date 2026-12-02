import type { Locator, Page } from '@playwright/test';
import { closeVisitAtCashier, gotoCashierAccount } from '../helpers/functions/cashier';
import { expectOk } from '../helpers/functions/er';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, markEvidence, showCompareTable, snapEvidence } from '../helpers/functions/evidence';
import { hidePdf, pdfLineAt, pdfPages, showPdf, type PrintJob } from '../helpers/functions/print-capture';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, receptionFrame, saveNewPatientButton } from '../helpers/functions/reception';
import type { NewPatient } from '../helpers/functions/test-data';
import type { BugDef, StepCtx } from './bizsim';
import { closeVisitWithCoverages, searchPatientByHn, type PrintCapture } from './bizsim-opd';
import { expect } from './fixtures';
import { nextPrefixedPatient, recordMockPatient } from './uat-er';

// ตัวช่วยหมวด REG ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 1 ธ.ค. 2026 · index-CwQvjSMZ.js · รายสำรวจ HN 6905193)
// - flag reception.visit-slip.print เปิดแล้ว: กด "สร้าง" → POST /cortex-api/visits/<VN>/visit-slip/print → ใบนำทางออกเอง
// - Visit ตามนัดได้สถานะ pending-check-in ยังไม่มีคิว → เช็คอินแล้วได้คิว (queues/print-slips) · ไอคอนเครื่องพิมพ์ในแถว (แก้ไข Visit) กดได้หลังมีคิว
// - ยกเลิก Visit = ช่องสถานะบนแถบ Visit → "ยกเลิก" → หน้าต่างบังคับเหตุผล → graphql cancelEncounter

/** ปัญหาที่ผู้ใช้ Note ไว้ (note…) และปัญหาที่พบใหม่ (new…) */
export const REG_ISSUES = {
  noteAddressRed: { title: 'REG-001 ที่อยู่ปัจจุบันขึ้นแดง "โปรดระบุ" ทั้งที่มีค่าแล้ว (แต่บันทึกได้)', module: 'เวชระเบียน / สร้างผู้ป่วยใหม่', type: 'Bug', priority: 'Low' },
  noteSlipFormat: { title: 'ใบนำทาง Format ไม่ตรง (หัวเอกสารไม่ใช่ รพ.สระบุรี)', module: 'แก้ไข Visit / ใบนำทาง', type: 'Config', priority: 'Medium' },
  noteSlipSameDoc: { title: 'ใบนำทางกับบัตรคิวพิมพ์ออกมาเป็นเอกสารเดียวกัน', module: 'แก้ไข Visit / พิมพ์', type: 'Bug', priority: 'Medium' },
  noteCannotPrint: { title: 'พิมพ์บัตรคิว / ใบนำทางจากหน้าแก้ไข Visit ไม่ได้', module: 'แก้ไข Visit / พิมพ์', type: 'Bug', priority: 'Medium' },
  noteCashCoverage: { title: 'สิทธิเงินสดเบิกได้ยังต้องกดปิดสิทธิก่อนปิด Visit', module: 'การเงิน / ปิดสิทธิ', type: 'Data Config', priority: 'Medium' },
  newQueueNull: { title: 'บัตรคิวพบแพทย์พิมพ์ออกมาเป็น "null" (รวมเลขคิว)', module: 'บัตรคิว', type: 'Bug', priority: 'High' },
  newSlipMismatch: { title: 'ใบนำทางที่ออกเองตอนสร้าง Visit กับใบจากปุ่มพิมพ์ ข้อมูลไม่ตรงกัน', module: 'แก้ไข Visit / ใบนำทาง', type: 'Bug', priority: 'Medium' },
  noteFutureOrderMissing: { title: 'Order ล่วงหน้าที่ผูกกับนัด ขึ้นไม่ครบ (Lab ขึ้น X-ray ไม่ขึ้น)', module: 'นัดหมาย / Order ล่วงหน้า', type: 'Bug', priority: 'High' },
  noteQueueAtOpen: { title: 'ระบบออกคิว Lab / IMG ทันทีตอนเปิด Visit (ต้องออกตอน Check-in)', module: 'เปิด Visit / คิว', type: 'Bug', priority: 'High' },
  noteLabTaskMissing: { title: 'สั่ง Lab แล้วไม่เกิด Task ที่ห้อง Lab', module: 'ห้อง Lab', type: 'Bug', priority: 'High' },
  newServiceVisit: { title: 'เปิด Visit แบบรับบริการไม่ได้ — ErrQueueTypeServiceCodeNotFound (แจ้งเตือนไม่บอกรหัสที่ขาด)', module: 'เปิด Visit / รับบริการ', type: 'Data Config', priority: 'High' },
  newCancelInPanel: { title: 'คำขอ Walk-in ยกเลิกจากแผงแก้ไข Visit / ช่องสถานะไม่ได้ (ต้องไปที่ประวัติการรับบริการ)', module: 'แก้ไข Visit / ยกเลิก', type: 'Improvement', priority: 'Low' },
} satisfies Record<string, BugDef>;

export const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

export interface PrintedDoc {
  kind: 'ใบนำทาง' | 'บัตรคิว' | 'อื่นๆ';
  text: string;
  pdf: Buffer;
}

async function toDoc(job: PrintJob): Promise<PrintedDoc> {
  const text = (await pdfPages(job.pdf)).join(' ').replace(/\s+/g, ' ').trim();
  return { kind: /ใบนำทาง/.test(text) ? 'ใบนำทาง' : /คิว/.test(text) ? 'บัตรคิว' : 'อื่นๆ', text, pdf: job.pdf };
}

/** เอกสารที่แอปสั่งพิมพ์หลังงานลำดับ `before` — รอใบแรกไม่เกิน `timeout` แล้วรออีก 2 วินาทีเผื่อใบถัดไป */
export async function printedSince(page: Page, print: PrintCapture, before: number, timeout = 12_000): Promise<PrintedDoc[]> {
  await print.next(before, timeout);
  await page.waitForTimeout(2_000);
  return Promise.all(print.jobs.slice(before).map(toDoc));
}

/** เก็บ status ของ API ที่สร้างเอกสารพิมพ์ (ไว้บอกสาเหตุเมื่อพิมพ์ไม่ได้) */
export function watchPrintApis(page: Page): string[] {
  const calls: string[] = [];
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (r.request().method() === 'POST' && url.pathname.startsWith('/cortex-api/') && /print|generate|\/pdf$/.test(url.pathname)) calls.push(`${r.status()} ${url.pathname}`);
  });
  return calls;
}

export interface RegisterOptions {
  /** ลงทะเบียนด้วยหนังสือเดินทาง (คนไข้ต่างชาติ) */
  passport?: boolean;
  /** กรอกเบอร์โทร + ผู้ติดต่อฉุกเฉิน */
  contact?: boolean;
  /** ใช้ข้อมูลผู้ป่วยนี้แทนการสร้างชื่อ UAT BIZSIM-… (เช่น ผู้ป่วยตามใบ Refer) */
  person?: NewPatient;
}

/** ลงทะเบียนผู้ป่วยใหม่ของหมวด REG → HN (ค้างอยู่หน้าข้อมูลผู้ป่วย) · ใช้ URL หน้าผู้ป่วยยืนยันว่าบันทึกแล้ว */
export async function registerRegPatient(page: Page, authorization: string, caseId: string, opts: RegisterOptions = {}): Promise<{ patient: NewPatient; hn: string; identity: string }> {
  const patient = opts.person ?? (await nextPrefixedPatient(page, authorization, `BIZSIM-${caseId}-`));
  await gotoReception(page);
  // helper กลางหาคำนำหน้า "นางสาว" แต่ SBH Prod เป็น "004 - น.ส." / "005 - นาง" (1 ธ.ค. 2026) → กรอกเป็นชายก่อน แล้วเปลี่ยนเพศ + คำนำหน้าเอง
  const female = patient.gender === 'หญิง';
  await fillNewPatientForm(page, female ? { ...patient, gender: 'ชาย' } : patient);
  const f = receptionFrame(page);
  if (female) {
    await f.getByTestId('select-trigger-gender').click();
    await f.getByRole('option', { name: 'female - เพศหญิง' }).click();
    await f.getByTestId('searchbox-trigger-prefixName-searchbox').click();
    await f.getByRole('option', { name: '005 - นาง', exact: true }).first().click();
    await expect(f.getByTestId('select-trigger-gender')).toContainText('เพศหญิง');
    await expect(f.getByTestId('searchbox-trigger-prefixName-searchbox')).toContainText('นาง');
    await expect(f.getByTestId('firstName'), 'เปลี่ยนเพศแล้วชื่อที่กรอกต้องไม่หาย').toHaveValue(patient.firstName);
  }
  let identity = patient.citizenId;
  if (opts.passport) {
    identity = `UT${Date.now().toString().slice(-7)}`;
    await f.getByTestId('select-trigger-identifyVerification.verificationMode').click();
    await f.getByRole('option', { name: 'หนังสือเดินทาง' }).click();
    await f.getByTestId('identifyVerification.identify').fill(identity);
    await f.getByTestId('identifyVerification.expire').fill('31/12/2030'); // ช่องนี้เป็น ค.ศ.
    await f.getByTestId('identifyVerification.expire').press('Tab');
    await expect(f.getByTestId('firstName'), 'เปลี่ยนประเภทแล้วชื่อที่กรอกต้องไม่หาย').toHaveValue(patient.firstName);
    await markEvidence(filled(f.getByTestId('identifyVerification.identify')), filled(f.getByTestId('identifyVerification.expire')));
    await snapEvidence(page, 'กรอกหนังสือเดินทาง');
  }
  if (opts.contact) {
    await f.locator('input[name="mobilePhoneNumber"]').fill('0800000000');
    await f.getByTestId('searchbox-trigger-emergencyContacts[0].prefixName-searchbox').click();
    await f.getByRole('option', { name: /^\d+ - นาย$/ }).first().click();
    await f.getByTestId('emergencyContacts[0].firstName').fill('ผู้ติดต่อ');
    await f.getByTestId('emergencyContacts[0].familyName').fill('ทดสอบระบบ');
    await f.getByTestId('emergencyContacts[0].relationship').fill('พี่น้อง');
    await f.locator('input[name="emergencyContacts[0].mobilePhoneNumber"]').fill('0800000001');
    await markEvidence(filled(f.getByTestId('emergencyContacts[0].firstName')), filled(f.getByTestId('emergencyContacts[0].relationship')));
    await snapEvidence(page, 'กรอกผู้ติดต่อฉุกเฉิน');
  }
  await saveNewPatientButton(page).click();
  const saved = await page.waitForURL(/\/next\/patients\/\d+/, { timeout: 60_000 }).then(() => true, () => false);
  if (!saved) {
    const red = await f.locator('[data-testid^="error-message"]').filter({ visible: true }).evaluateAll((els) => els.filter((e) => e.textContent?.trim()).map((e) => `${e.getAttribute('data-testid')}: ${e.textContent?.trim()}`));
    throw new Error(`บันทึกผู้ป่วยใหม่ไม่สำเร็จ — ${red.join(' · ') || 'ไม่มีข้อความแดง'}`);
  }
  const hn = page.url().match(/\/next\/patients\/(\d+)/)![1];
  recordMockPatient(`Station-OPD ${caseId}`, { ...patient, citizenId: identity }, { hn }, 'ลงทะเบียนแล้ว');
  if (!(await expectPatientInfo(page))) throw new Error(`HN ${hn}: ปุ่ม "Visit ใหม่" กดไม่ได้`);
  return { patient, hn, identity };
}

/** ค้นด้วย HN → + Visit ใหม่ → แผงจัดการ Visit (รอข้อมูลนัดโหลด) */
export async function openVisitPanel(page: Page, hn: string) {
  await searchPatientByHn(page, hn);
  await openNewVisitPanel(page);
  await page.waitForTimeout(3_000);
}

/** แถวในตาราง "รายการเข้ารับบริการ" */
export const serviceRow = (page: Page, text: string | RegExp): Locator => page.getByRole('main').getByRole('row').filter({ hasText: text }).first();

export async function pickClinic(page: Page, search: string, name: string): Promise<Locator> {
  const main = page.getByRole('main');
  await main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox').fill(search);
  await options(page).filter({ hasText: name }).first().click();
  const row = serviceRow(page, name);
  await expect(row).toBeVisible({ timeout: 30_000 });
  return row;
}

/** ช่อง "หรือรับบริการ" (ไม่พบแพทย์) */
export async function pickService(page: Page, name: string): Promise<Locator> {
  const main = page.getByRole('main');
  const select = main.locator('.ant-select').filter({ hasText: /^เลือกบริการ$/ }).first();
  const keyword = name.split(' (')[0];
  await select.getByRole('combobox').fill(keyword);
  await options(page).filter({ hasText: name }).first().click();
  await page.waitForTimeout(1_500);
  return main.getByRole('row').filter({ hasText: keyword }).first();
}

export interface CreatedVisit {
  vn: string;
  ens: string[];
  status: string;
  /** เลขคิวที่ได้ทันทีจาก CreateVisit (ว่าง = ยังไม่มีคิว) */
  queues: string[];
  queueIds: string;
  docs: PrintedDoc[];
  raw: string;
}

/** กด "สร้าง" → CreateVisit + เอกสารที่แอปพิมพ์ให้เอง · จดผู้ป่วย / VN ลง created-patients.md ทันที (ไว้ปิด Visit) */
export async function createVisit(page: Page, print: PrintCapture, record: { label: string; patient: NewPatient; hn: string; detail: string }): Promise<CreatedVisit> {
  const main = page.getByRole('main');
  const before = print.jobs.length;
  const button = main.getByRole('button', { name: 'สร้าง', exact: true });
  await markEvidence(clicked(button));
  await snapEvidence(page, `ก่อนกด — สร้าง Visit ${record.detail}`);
  const created = graphqlMutation(page, 'CreateVisit', 60_000);
  await button.click();
  const res = await created;
  await expectOk(res, 'เปิด Visit');
  const body = (await res.json()) as {
    data?: {
      createVisit?: {
        attendanceResult?: { vn: string; attendances: { en: string; queue?: { qDisplay?: string } | null }[] } | null;
        queueExamIds?: number[];
        queueFifoIds?: number[];
        visit?: { vn: string; encounters?: { en: string; latestStatusCode?: string }[] } | null;
      };
    };
    errors?: { message: string }[];
  };
  const v = body.data?.createVisit;
  const vn = v?.visit?.vn ?? v?.attendanceResult?.vn;
  if (!vn) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  const encounters = v?.visit?.encounters ?? [];
  const ens = encounters.length ? encounters.map((e) => e.en) : (v?.attendanceResult?.attendances ?? []).map((a) => a.en);
  recordMockPatient(record.label, record.patient, { hn: record.hn, vn, en: ens[0] }, `${record.detail} · ต้องปิด / ยกเลิก Visit ท้ายข้อ`);
  const docs = await printedSince(page, print, before);
  return {
    vn,
    ens,
    status: encounters.map((e) => e.latestStatusCode ?? '-').join(', ') || '-',
    queues: (v?.attendanceResult?.attendances ?? []).map((a) => a.queue?.qDisplay ?? '').filter(Boolean),
    queueIds: `exam ${JSON.stringify(v?.queueExamIds ?? [])} · fifo ${JSON.stringify(v?.queueFifoIds ?? [])}`,
    docs,
    raw: JSON.stringify(body).slice(0, 800),
  };
}

/** เปิดแผง "แก้ไข Visit" ของ VN */
export async function openEditVisit(page: Page, hn: string, vn: string) {
  await page.goto(`/cortex/next/patients/${hn}?actions=editVisit&editVN=${vn}`);
  await expect(page.getByRole('main').getByText(/^รายการเข้ารับบริการ/)).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(4_000);
}

/** ปุ่ม "พิมพ์ใบนำทาง" ในแผงแก้ไข Visit → เอกสารที่ได้ (ไม่มีปุ่ม / กดไม่ได้ / ไม่มีเอกสาร = problem) */
export async function printSlipFromPanel(page: Page, print: PrintCapture): Promise<{ docs: PrintedDoc[]; problem?: string; button: Locator }> {
  const button = page.getByRole('main').getByRole('button', { name: /พิมพ์ใบนำทาง/ }).first();
  if (!(await button.waitFor({ timeout: 15_000 }).then(() => true, () => false))) return { docs: [], problem: 'ไม่มีปุ่มพิมพ์ใบนำทาง', button };
  if (!(await expect(button).toBeEnabled({ timeout: 15_000 }).then(() => true, () => false))) return { docs: [], problem: 'ปุ่มพิมพ์ใบนำทางกดไม่ได้', button };
  const before = print.jobs.length;
  await button.click();
  const docs = await printedSince(page, print, before);
  return { docs, problem: docs.length ? undefined : 'กดพิมพ์ใบนำทางแล้วไม่มีเอกสารออก', button };
}

/** ไอคอนเครื่องพิมพ์ (บัตรคิว) ท้ายแถวในแผงแก้ไข Visit */
export async function printQueueFromRow(page: Page, print: PrintCapture, row: Locator): Promise<{ docs: PrintedDoc[]; problem?: string; icon: Locator }> {
  const icon = row.getByRole('button').filter({ has: page.locator('[data-icon="printer"]') }).first();
  if (!(await icon.count())) return { docs: [], problem: 'ไม่มีไอคอนพิมพ์บัตรคิว', icon };
  if (await icon.isDisabled()) return { docs: [], problem: 'ไอคอนพิมพ์บัตรคิวกดไม่ได้', icon };
  const before = print.jobs.length;
  await icon.click();
  const docs = await printedSince(page, print, before);
  return { docs, problem: docs.length ? undefined : 'กดพิมพ์บัตรคิวแล้วไม่มีเอกสารออก', icon };
}

/** ช่องบนใบนำทางที่ใช้เทียบ 2 ใบ */
const slipFields = (text: string) => ({
  unit: text.match(/หน่วยบริการ : (.*?) สถานที่/)?.[1]?.trim() ?? '?',
  place: text.match(/สถานที่ : (.*?) เวลานัดหมาย/)?.[1]?.trim() ?? '?',
});

/** แสดงใบนำทางบนจอ → ตรวจหัวโรงพยาบาล (Note "Format ไม่ตรง") */
export async function checkSlip(s: StepCtx, page: Page, doc: PrintedDoc, label: string) {
  // ล้างกรอบของหน้าจอก่อน ไม่งั้นกรอบเดิมพาดทับข้อความบนเอกสาร (REG-002 1 ธ.ค. 2026)
  await clearEvidenceMarks(page);
  const overlay = await showPdf(page, doc.pdf, label, 1, { fit: 'height' });
  const head = await pdfLineAt(overlay, /โรงพยาบาล/);
  const f = slipFields(doc.text);
  s.note(`${label}: หน่วยบริการ "${f.unit}" · สถานที่ "${f.place}"`);
  if (/นเรศวร/.test(doc.text)) {
    await s.bug(REG_ISSUES.noteSlipFormat, `${label}: หัวเอกสารเป็น "โรงพยาบาลมหาวิทยาลัยนเรศวร"`, { target: head ?? overlay });
  } else {
    s.note(`[ไม่พบตาม Note] ${label}: หัวเอกสารไม่ใช่ ม.นเรศวร`);
    await markEvidence(expected(head ?? overlay));
    await snapEvidence(page, label);
  }
  await hidePdf(page);
}

/** เทียบใบนำทางที่ออกเองกับใบจากปุ่ม (Visit เดียวกันต้องได้ข้อมูลตรงกัน) */
export async function compareSlips(s: StepCtx, page: Page, auto: PrintedDoc | undefined, manual: PrintedDoc | undefined) {
  if (!auto || !manual) return;
  const a = slipFields(auto.text);
  const b = slipFields(manual.text);
  if (a.unit === b.unit && a.place === b.place) return;
  await clearEvidenceMarks(page);
  const table = await showCompareTable(page, 'ใบนำทางของ Visit เดียวกัน 2 ใบ', ['ใบที่ออกเองตอนสร้าง', 'ใบจากปุ่มพิมพ์ใบนำทาง'], [
    { label: 'หน่วยบริการ', values: [a.unit, b.unit], same: a.unit === b.unit },
    { label: 'สถานที่', values: [a.place, b.place], same: a.place === b.place },
  ]);
  await s.bug(REG_ISSUES.newSlipMismatch, `ใบที่ออกเอง: หน่วยบริการ "${a.unit}" / สถานที่ "${a.place}" · ใบจากปุ่ม: "${b.unit}" / "${b.place}"`, { target: table });
  await hideCompareTable(page);
}

/** แสดงบัตรคิวบนจอ → ตรวจคำว่า null และเลขคิว */
export async function checkQueueCard(s: StepCtx, page: Page, doc: PrintedDoc, label: string, queue = '') {
  // ล้างกรอบของหน้าจอก่อน ไม่งั้นกรอบเดิมพาดทับข้อความบนเอกสาร (REG-002 1 ธ.ค. 2026)
  await clearEvidenceMarks(page);
  const overlay = await showPdf(page, doc.pdf, label, 1, { fit: 'height' });
  const nulls = (doc.text.match(/null/g) ?? []).length;
  const queueText = queue ? ` · บนจอเป็นคิว ${queue} บนบัตร${doc.text.includes(queue) ? 'มี' : 'ไม่มี'}เลขคิวนี้` : '';
  if (nulls) {
    await s.bug(REG_ISSUES.newQueueNull, `${label}: มีคำว่า "null" ${nulls} จุด${queueText}`, { target: overlay });
  } else {
    s.note(`${label}: ไม่มีคำว่า null${queueText}`);
    await markEvidence(expected(overlay));
    await snapEvidence(page, label);
  }
  await hidePdf(page);
}

/** ยกเลิก Encounter จากช่องสถานะบนแถบ Visit (เช็ค EN ในหน้าต่างก่อนกดยืนยัน) */
export async function cancelEncounter(page: Page, v: { hn: string; vn: string; en: string }, reason: string): Promise<{ requiredReason: boolean; notice: string }> {
  await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}`);
  const status = page.getByRole('main').locator('.ant-select[class*="status-select"]').filter({ visible: true }).first();
  await expect(status).toBeVisible({ timeout: 90_000 });
  const cancel = options(page).filter({ hasText: /^ยกเลิก$/ });
  await expect(async () => {
    await page.keyboard.press('Escape');
    await status.click();
    await expect(cancel).toBeVisible({ timeout: 4_000 });
  }, 'ช่องสถานะต้องมีตัวเลือก ยกเลิก').toPass({ timeout: 60_000 });
  await cancel.click();
  const dialog = page.locator('[role=dialog]:visible, .ant-modal:visible').filter({ hasText: `EN ${v.en}` }).first();
  await expect(dialog, `หน้าต่างยกเลิกต้องเป็น EN ${v.en}`).toBeVisible({ timeout: 20_000 });
  const confirm = dialog.getByRole('button', { name: 'ยืนยัน' });
  const requiredReason = await confirm.isDisabled();
  const box = dialog.getByPlaceholder('ระบุเหตุผลการยกเลิก');
  await box.fill(reason);
  await markEvidence(filled(box), clicked(confirm));
  await snapEvidence(page, 'ก่อนกด — ยืนยันยกเลิก Visit');
  await confirm.click();
  const notice = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: v.en }).first();
  await expect(notice).toBeVisible({ timeout: 30_000 });
  const text = (await notice.innerText()).replace(/\s+/g, ' ').trim();
  await expect(status).toHaveText('ยกเลิก', { timeout: 30_000 });
  await markEvidence(expected(status), expected(notice));
  return { requiredReason, notice: text };
}

/** แถวของ EN ในเมนูประวัติการรับบริการ */
export const historyRowOf = (page: Page, en: string): Locator => page.getByRole('main').getByRole('row').filter({ visible: true }).filter({ hasText: en }).first();

/** ยกเลิก Encounter จากเมนู "ประวัติการรับบริการ" (คำขอ Walk-in ยกเลิกจากช่องสถานะ / แผงแก้ไข Visit ไม่ได้ — SBH Prod 1 ธ.ค. 2026) */
export async function cancelFromHistory(page: Page, v: { hn: string; en: string }, reason: string): Promise<{ requiredReason: boolean; notice: string }> {
  await page.goto(`/cortex/next/patients/${v.hn}?views=patientInfo`);
  await expect(receptionFrame(page).getByRole('heading', { name: 'ข้อมูลผู้ป่วย' })).toBeVisible({ timeout: 90_000 });
  await page.getByRole('menuitem', { name: /ประวัติการรับบริการ$/ }).click({ force: true });
  await page.mouse.move(900, 700); // เมนูซ้ายกางค้างบังตาราง
  const row = historyRowOf(page, v.en);
  await expect(row).toBeVisible({ timeout: 60_000 });
  const trash = row.getByRole('button').filter({ has: page.locator('[data-icon="delete"]') });
  await markEvidence(clicked(trash));
  await snapEvidence(page, 'ก่อนกด — ถังขยะในประวัติการรับบริการ');
  await trash.click();
  const dialog = page.locator('[role=dialog]:visible, .ant-modal:visible').filter({ hasText: `EN ${v.en}` }).first();
  await expect(dialog, `หน้าต่างยกเลิกต้องเป็น EN ${v.en}`).toBeVisible({ timeout: 20_000 });
  const confirm = dialog.getByRole('button', { name: 'ยืนยัน' });
  const requiredReason = await confirm.isDisabled();
  const box = dialog.getByPlaceholder('ระบุเหตุผลการยกเลิก');
  await box.fill(reason);
  await markEvidence(filled(box), clicked(confirm));
  await snapEvidence(page, 'ก่อนกด — ยืนยันยกเลิก Visit');
  await confirm.click();
  const notice = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: v.en }).first();
  await expect(notice).toBeVisible({ timeout: 30_000 });
  const text = (await notice.innerText()).replace(/\s+/g, ' ').trim();
  await markEvidence(expected(notice));
  return { requiredReason, notice: text };
}

/** ปิด Visit ท้ายข้อ (ปิดสิทธิที่ยังเปิดก่อน) */
export async function closeRegVisit(page: Page, hn: string, vn: string): Promise<string> {
  const coverages = await closeVisitWithCoverages(page, hn, vn);
  return `ปิด Visit ${vn} แล้ว${coverages.length ? ` (กดปิดสิทธิก่อน: ${coverages.join(', ')})` : ''}`;
}

/** Note REG-002: สิทธิเงินสดเบิกได้ควรปิด Visit ได้เลยโดยไม่ต้องปิดสิทธิ → ลองปิด Visit ตรงๆ */
export async function closeWithoutCoverage(page: Page, hn: string, vn: string): Promise<{ row: Locator; hasButton: boolean; error?: string }> {
  await gotoCashierAccount(page, hn, vn);
  const row = page.getByRole('main').getByRole('row').filter({ hasText: /H02 - / }).first();
  await expect(row).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  const hasButton = (await row.getByRole('button').filter({ hasText: /^ปิดสิทธิ$/ }).count()) > 0;
  await markEvidence(expected(row));
  await snapEvidence(page, 'การเงิน — แถวสิทธิเงินสดเบิกได้');
  const error = await closeVisitAtCashier(page, hn, vn).then(
    () => undefined,
    (e: Error) => e.message.split('\n')[0].slice(0, 220),
  );
  return { row, hasButton, error };
}
