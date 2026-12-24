import type { Locator, Page, Response } from '@playwright/test';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { clearEvidenceMarks, clicked, expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { selectOpdUnit } from '../helpers/functions/opd-activity';
import { hidePdf, pdfLineAt, pdfPages, showPdf } from '../helpers/functions/print-capture';
import type { BugDef, StepCtx } from './bizsim';
import { OPD, gotoLabWorklist, gotoPatientNoVisit, type PrintCapture } from './bizsim-opd';
import { expect } from './fixtures';
import { options } from './station-reg';

// ตัวช่วยหมวด APT ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 1 ธ.ค. 2026 · HN 6905198 / 6904456 — เปิดดูไม่กดยืนยัน)
// - สร้างนัด + Order ล่วงหน้าได้จากหน้าผู้ป่วยโดยไม่ต้องเปิด Visit (ปุ่ม "เพิ่ม Order" กดได้หลังเลือกคลินิก + ประเภท + ช่วงเวลา)
// - เลื่อนนัด = ปุ่ม swap ในประวัติการนัดหมาย → แท็บ "เลื่อนนัดหมาย" → Save (กดได้เมื่อเลือกช่วงเวลาใหม่)
// - ยกเลิกนัด = ปุ่ม delete → หน้าต่าง "ยกเลิกนัดหมาย: <วันนัด>" บังคับเหตุผล → ยืนยัน (ปิดหน้าต่าง = ย้อนกลับ)
// - ห้อง Lab แท็บนัดหมาย ไม่อ่าน from / to / hn จาก URL (ได้วันนี้เสมอ) → คลิกแท็บแล้วค้น HN · ตัวกรองสถานะตั้งต้น "ใช้งาน"

/** ปัญหาที่ผู้ใช้ Note ไว้ (note…) และปัญหาที่พบใหม่ (new…) */
export const APT_ISSUES = {
  noteSlipPrint: { title: 'พิมพ์ใบนัดหมายไม่ได้', module: 'นัดหมาย / ใบนัด', type: 'Bug', priority: 'Medium' },
  noteHistoryLoad: { title: 'เปิดประวัติการนัดหมายของคนไข้บางคนไม่ได้ (appointment attendance is ambiguous)', module: 'ประวัติการนัดหมาย', type: 'Bug', priority: 'High' },
  noteDoneSwap: { title: 'นัดที่เสร็จสิ้นแล้วยังกดปุ่มเลื่อนนัดได้', module: 'ประวัติการนัดหมาย', type: 'Bug', priority: 'Medium' },
  noteLabAfterCancel: { title: 'ยกเลิกนัดแล้ว Lab ที่ผูกกับนัดไม่ถูกยกเลิกตาม', module: 'นัดหมาย / ห้อง Lab', type: 'Bug', priority: 'Medium' },
  newSlipHeader: { title: 'ใบนัดหัวเอกสารเป็น ม.นเรศวร', module: 'นัดหมาย / ใบนัด', type: 'Config', priority: 'Medium' },
  newSlipContent: { title: 'ใบนัดข้อมูลไม่ครบ / ไม่ตรงกับนัด', module: 'นัดหมาย / ใบนัด', type: 'Bug', priority: 'Medium' },
  newServiceAppt: { title: 'ประวัติการนัดหมาย: โหลดนัดหมายแล็บไม่ได้ (patient-appointment-orders 403)', module: 'ประวัติการนัดหมาย', type: 'Bug', priority: 'Medium' },
  newHistoryWrong: { title: 'ประวัติการนัดหมายแสดงข้อมูลไม่ถูกต้อง', module: 'ประวัติการนัดหมาย', type: 'Bug', priority: 'High' },
  newNoShowStatus: { title: 'นัดที่เลยวันแล้วไม่ได้มา ไม่แสดงสถานะ "ไม่มาตามนัด / ยังไม่เช็คอิน"', module: 'รายการผู้ป่วยนอก / ประวัติการนัดหมาย', type: 'Bug', priority: 'Medium' },
  newSlotNotFree: { title: 'ยกเลิกนัดแล้ว Slot ไม่กลับมาว่าง', module: 'นัดหมาย', type: 'Bug', priority: 'High' },
  newCancelledShown: { title: 'นัดที่ยกเลิกแล้วยังแสดงในรายการผู้ป่วยนอก / แผงเปิด Visit', module: 'นัดหมาย', type: 'Bug', priority: 'High' },
} satisfies Record<string, BugDef>;

/** วันที่ YYYY-MM-DD (เวลาไทย) ถัดไป `days` วัน */
export const dayFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
/** YYYY-MM-DD → DD/MM/พ.ศ. */
export const thaiDate = (ymd: string) => `${ymd.slice(8)}/${ymd.slice(5, 7)}/${Number(ymd.slice(0, 4)) + 543}`;

const formItem = (page: Page, label: string): Locator =>
  page.getByRole('main').locator('.ant-form-item').filter({ has: page.locator(`label:text-is("${label}")`) }).filter({ visible: true }).first();
const slots = (page: Page): Locator => page.getByRole('main').locator('.ant-radio-wrapper').filter({ hasText: /\d\d:\d\d - \d\d:\d\d/ }).filter({ visible: true });
const slotRow = (page: Page, time: string): Locator => slots(page).filter({ hasText: time }).first();

/** เลือกวันในปฏิทินของแผงนัด (เปลี่ยนเดือนให้ถ้าวันไม่อยู่ในเดือนที่เปิด) */
async function pickDay(page: Page, ymd: string) {
  const calendar = page.getByRole('main').locator('.ant-picker-calendar').filter({ visible: true }).first();
  await expect(calendar).toBeVisible({ timeout: 30_000 });
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const want = months[Number(ymd.slice(5, 7)) - 1];
  // ปลายปี: ระยะเวลาตั้งต้น 2 สัปดาห์พาปฏิทินข้ามไปปีถัดไป (SBH-4657 22 ธ.ค. 2026 เปิดมาเป็น ม.ค. 2570) → เลือกปีก่อนเดือน
  const year = calendar.locator('.ant-select').nth(0);
  const wantYear = String(Number(ymd.slice(0, 4)) + 543);
  if (/^\d{4}$/.test((await year.innerText()).trim()) && (await year.innerText()).trim() !== wantYear) {
    await year.click();
    await options(page).filter({ hasText: wantYear }).first().click();
    await expect(year).toContainText(wantYear);
  }
  const month = calendar.locator('.ant-select').nth(1);
  if ((await month.innerText()).trim() !== want) {
    await month.click();
    const option = options(page).filter({ hasText: want }).first();
    // รายการเดือนเป็น virtual list เห็นครั้งละ ~9 เดือน — เดือนท้ายปีต้องเลื่อนลงก่อน
    if (!(await option.waitFor({ timeout: 2_000 }).then(() => true, () => false)))
      await page.locator('.ant-select-dropdown:visible .rc-virtual-list-holder').first().evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    await option.click();
  }
  const cell = calendar.locator(`td[title="${ymd}"]`);
  await cell.click();
  await expect(cell).toHaveClass(/ant-picker-cell-selected/);
  await page.waitForTimeout(2_500);
  return calendar;
}

/** จำนวนนัดของช่วงเวลา "มีนัดอยู่ n/m คน" — ข้อความอยู่นอก radio จึงอ่านจากกล่องของแถว */
async function slotLoad(page: Page, time: string): Promise<{ used: number; text: string; row: Locator }> {
  const row = slotRow(page, time);
  // ช่วงเวลาของวันนี้ที่ผ่านแล้วถูกซ่อน → กด "แสดงข้อมูลที่ผ่านมาแล้ว (n)" ก่อน
  if (!(await row.isVisible())) await page.getByRole('main').getByText(/แสดงข้อมูลที่ผ่านมาแล้ว/).filter({ visible: true }).first().click({ timeout: 10_000 });
  await row.scrollIntoViewIfNeeded();
  const box = row.locator('xpath=ancestor-or-self::*[contains(., "มีนัดอยู่")][1]');
  const text = (await box.innerText()).replace(/\s+/g, ' ').trim();
  const used = Number(text.slice(text.indexOf(time)).match(/มีนัดอยู่ (\d+)\//)?.[1] ?? NaN);
  return { used, text: text.slice(text.indexOf(time), text.indexOf(time) + 40), row: box };
}

/** เปิดแผงสร้างนัดหมาย (หน้าผู้ป่วย ไม่มี Visit) แล้วเลือกคลินิก + ประเภทบริการ + วัน */
export async function openCreatePanel(page: Page, hn: string, service: string, date: string) {
  const main = page.getByRole('main');
  await gotoPatientNoVisit(page, hn);
  await page.getByRole('menuitem', { name: /สร้างนัดหมาย$/ }).click({ force: true });
  const type = main.locator('.ant-select[name="serviceType"]').filter({ visible: true }).first();
  await expect(type).toBeVisible({ timeout: 60_000 });
  await page.mouse.move(600, 700);
  const clinic = formItem(page, 'คลินิก/หน่วยบริการ:');
  if (!(await clinic.innerText()).includes(OPD.clinic)) {
    await clinic.locator('.ant-select').click();
    await page.keyboard.type(OPD.clinic.replace('คลินิก', ''), { delay: 30 });
    // SBH Dev (15 ธ.ค. 2026) ตัวเลือกมีรหัสนำหน้า "00101 - คลินิก…" · Prod (1 ธ.ค.) ชื่ออย่างเดียว
    await options(page).filter({ hasText: new RegExp(`^(\\w+ - )?${OPD.clinic}$`) }).first().click();
  }
  await expect(formItem(page, 'แพทย์:')).toContainText('วิชัย');
  await type.click();
  await options(page).filter({ hasText: new RegExp(`^${service}$`) }).first().click();
  const calendar = await pickDay(page, date);
  await expect(slots(page).first(), `ต้องมีช่วงเวลานัดของแพทย์วันที่ ${date}`).toBeVisible({ timeout: 30_000 });
  return { calendar };
}

/** จำนวนนัดในช่วงเวลาตอนนี้ (เปิดแผงสร้างนัดดูอย่างเดียว ไม่กด Submit) */
export async function readSlot(page: Page, hn: string, date: string, time: string) {
  await openCreatePanel(page, hn, OPD.service, date);
  return slotLoad(page, time);
}

/** เพิ่ม Lab ล่วงหน้าในหน้าต่าง "Order สำหรับนัดหมาย" (นัด Lab วันเดียวกับนัด = วันนี้) */
async function addFutureLab(page: Page, date: string) {
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /เพิ่ม Order/ }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Order สำหรับนัดหมาย' });
  await expect(dialog).toBeVisible();
  await dialog.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).click();
  await page.keyboard.type(OPD.futureLab.code, { delay: 30 });
  await options(page).filter({ hasText: `[${OPD.futureLab.code}]` }).first().click({ timeout: 30_000 });
  await dialog.getByText('เลือกวันเวลา').click();
  const lab = page.getByRole('dialog').filter({ hasText: 'นัดหมาย LAB' });
  await expect(lab).toBeVisible();
  await lab.getByText(String(Number(date.slice(8))), { exact: true }).first().click();
  const slot = lab.getByText(/^\d\d:\d\d - \d\d:\d\d$/).first();
  await expect(slot, 'นัด Lab ต้องมีช่วงเวลา').toBeVisible({ timeout: 20_000 });
  await slot.click();
  await lab.getByRole('button', { name: /^ยืนยัน$/ }).click();
  await expect(lab).toBeHidden();
  await dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
  const row = dialog.getByRole('row').filter({ hasText: OPD.futureLab.name });
  await expect(row, 'Lab ต้องเข้าตะกร้าของนัด').toBeVisible({ timeout: 20_000 });
  await markEvidence(expected(row));
  await snapEvidence(page, 'Lab ล่วงหน้าของนัด');
  await dialog.getByRole('button', { name: /^ยืนยัน$/ }).click();
  await expect(main.getByRole('button', { name: /เพิ่ม Order \(1\)/ })).toBeVisible();
}

export interface AptSlip {
  text: string;
  pdf: Buffer;
}

export interface CreatedAppt {
  id: string;
  date: string;
  /** "HH:mm - HH:mm" */
  time: string;
  service: string;
  /** จำนวนนัดในช่วงเวลาก่อนสร้าง */
  before: number;
  slip?: AptSlip;
}

/** งานพิมพ์ถัดจากลำดับ `before` (ไม่มี = undefined) */
async function nextSlip(print: PrintCapture, before: number, timeout: number): Promise<AptSlip | undefined> {
  const job = await print.next(before, timeout);
  return job ? { text: (await pdfPages(job.pdf)).join(' ').replace(/\s+/g, ' ').trim(), pdf: job.pdf } : undefined;
}

/** สร้างนัด 1 รายการ → Submit → เก็บใบนัดที่แอปพิมพ์เอง */
export async function createAppt(page: Page, print: PrintCapture, hn: string, o: { service: string; date: string; note: string; instruction: string; lab?: boolean }): Promise<CreatedAppt> {
  const main = page.getByRole('main');
  const { calendar } = await openCreatePanel(page, hn, o.service, o.date);
  // ช่วงแรกที่เลือกได้ (วันนี้: ช่วงที่ผ่านแล้วถูกซ่อน) — ปกติแอปเลือกให้แล้ว
  const checked = slots(page).filter({ has: page.locator('.ant-radio-checked') });
  if (!(await checked.count())) await slots(page).filter({ hasNot: page.locator('.ant-radio-disabled') }).first().click();
  const time = (await checked.first().innerText()).match(/\d\d:\d\d - \d\d:\d\d/)![0];
  const before = (await slotLoad(page, time)).used;

  const instruction = main.getByRole('textbox', { name: /คำแนะนำการให้บริการ/ }).filter({ visible: true }).first();
  await instruction.click();
  await page.keyboard.type(o.instruction, { delay: 10 });
  await expect(instruction).toContainText(o.instruction);
  // Note & Remark เป็น editor (contenteditable) ไม่ใช่ textarea
  const note = main.getByText('Note & Remark', { exact: true }).filter({ visible: true }).first().locator('xpath=following::*[@contenteditable="true"][1]');
  await note.click();
  await page.keyboard.type(o.note, { delay: 10 });
  await expect(note).toContainText(o.note);
  if (o.lab) await addFutureLab(page, o.date);
  await markEvidence(filled(formItem(page, 'ประเภทบริการ:')), filled(instruction), filled(note), expected(calendar.locator(`td[title="${o.date}"]`)), expected(checked.first()));
  await snapEvidence(page, `ก่อนกด — สร้างนัด ${o.note}`);

  const jobs = print.jobs.length;
  const created = graphqlMutation(page, 'CreatePhysicianAppointment', 90_000);
  await main.getByRole('button', { name: /Submit/ }).filter({ visible: true }).first().click();
  const duplicate = page.getByRole('button', { name: 'ยืนยันทำนัดหมายซ้ำ' });
  if (await duplicate.waitFor({ timeout: 6_000 }).then(() => true, () => false)) await duplicate.click();
  const body = (await (await created).json()) as { data?: { createPhysicianAppointment?: { id: string } }; errors?: { message: string }[] };
  const id = body.data?.createPhysicianAppointment?.id;
  if (!id) throw new Error(`สร้างนัดไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 200)}`);
  return { id, date: o.date, time, service: o.service, before, slip: await nextSlip(print, jobs, 20_000) };
}

/** แถวของตารางประวัตินัดแพทย์ (มีปุ่ม "+ n" / "- n" หน้าแถว — ไม่รวมตารางนัดหมายแล็บ / รังสีด้านล่าง) */
export const historyRows = (page: Page): Locator =>
  page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: /\d\d\/\d\d\/\d{4}, \d\d:\d\d - \d\d:\d\d/ });

/** เปิดประวัติการนัดหมายของผู้ป่วย → ข้อความแจ้งเตือน + error ของ API */
export async function openHistory(page: Page, hn: string): Promise<{ alerts: string[]; errors: string[] }> {
  const errors = new Set<string>();
  const watch = async (r: Response) => {
    if (!/graphql|patient-appointment/.test(r.url())) return;
    const text = await r.text().catch(() => '');
    const message = text.match(/"message":"([^"]+)"/)?.[1];
    if (message && (/"errors":/.test(text) || !r.ok())) errors.add(`${r.status()} ${new URL(r.url()).pathname.split('/').pop()}: ${message}`);
  };
  page.on('response', watch);
  await gotoPatientNoVisit(page, hn);
  await page.getByRole('menuitem', { name: /ประวัติการนัดหมาย$/ }).dispatchEvent('click');
  await page.mouse.move(900, 900);
  await expect(page.getByRole('main').getByText('วันนัด, เวลานัด').first()).toBeVisible({ timeout: 60_000 });
  // แอปลองโหลดซ้ำ ~4 ครั้งก่อนขึ้น error (นานกว่า 7 วินาที — APT-002 รอบแรกอ่านเร็วไปจนได้ผลผ่านลวง 1 ธ.ค. 2026)
  // → รอจนไม่มีตัวหมุน และต้องมีแถวประวัตินัด (มีปุ่ม "+ n") หรือแจ้งเตือนอย่างใดอย่างหนึ่ง
  const main = page.getByRole('main');
  const spinning = main.locator('.ant-spin-spinning').filter({ visible: true });
  await page.waitForTimeout(3_000);
  await expect(async () => {
    expect(await spinning.count(), 'ประวัติการนัดหมายยังโหลดไม่เสร็จ').toBe(0);
    const failed = await main.locator('.ant-alert').filter({ visible: true }).filter({ hasText: 'ไม่สามารถโหลดนัดหมายของผู้ป่วยได้' }).count();
    expect(failed + (await historyRows(page).count()), 'ต้องมีแถวประวัตินัดหรือแจ้งเตือน').toBeGreaterThan(0);
  }).toPass({ timeout: 60_000, intervals: [1_000] });
  await page.waitForTimeout(2_000);
  expect(await spinning.count(), 'ประวัติการนัดหมายยังโหลดไม่เสร็จ').toBe(0);
  page.off('response', watch);
  const alerts = (await main.locator('.ant-alert').filter({ visible: true }).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  return { alerts, errors: [...errors] };
}

/** แถวในประวัติการนัดหมาย (วันนัด + เวลา · ระบุสถานะได้) */
export function historyRow(page: Page, date: string, time: string, status?: string): Locator {
  const rows = page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `${thaiDate(date)}, ${time}` });
  return (status ? rows.filter({ hasText: status }) : rows).first();
}
export const rowText = async (row: Locator) => (await row.innerText()).replace(/\s+/g, ' ').trim();
export const rowButton = (row: Locator, icon: 'edit' | 'swap' | 'printer' | 'delete' | 'plus') => row.locator(`button:has([aria-label="${icon}"])`);

/** พิมพ์ใบนัดจากประวัติการนัดหมาย (ปุ่มเครื่องพิมพ์ → พิมพ์ใบนัด TH / EN) */
export async function printFromHistory(page: Page, print: PrintCapture, row: Locator, lang: 'TH' | 'EN' = 'TH'): Promise<{ slip?: AptSlip; status: string }> {
  const before = print.jobs.length;
  const response = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/documents/generate'), { timeout: 25_000 }).catch(() => undefined);
  await rowButton(row, 'printer').click();
  const item = page.getByText(`พิมพ์ใบนัด (${lang})`, { exact: true }).filter({ visible: true });
  await expect(item).toBeVisible();
  await markEvidence(clicked(item));
  await snapEvidence(page, `ก่อนกด — พิมพ์ใบนัด ${lang}`);
  await item.click();
  const res = await response;
  const status = res ? `documents/generate ${res.status()}${res.ok() ? '' : ` ${(await res.text().catch(() => '')).slice(0, 120)}`}` : 'ไม่มีการเรียก documents/generate';
  const slip = await nextSlip(print, before, 15_000);
  await page.mouse.move(900, 900);
  return { slip, status };
}

const MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const MONTHS_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
/** PDF ไทยแยกตัวอักษร / เว้นวรรคไม่คงที่ → เทียบแบบตัดช่องว่าง และรวมสระอำที่แยกเป็น 2 ตัว */
const squash = (text: string) => text.normalize('NFC').replace(/\u0e4d\u0e32/g, '\u0e33').replace(/\s+/g, '');
const hasDate = (text: string, ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const be = y + 543;
  return [thaiDate(ymd), `${d}/${m}/${be}`, `${d} ${MONTHS_SHORT[m - 1]} ${be}`, `${d} ${MONTHS_FULL[m - 1]} ${be}`, `${d} ${MONTHS_SHORT[m - 1]} ${be % 100}`].some((v) => squash(text).includes(squash(v)));
};

/**
 * ตรวจใบนัด: พิมพ์ได้ไหม (Note เดิม) → หัวเอกสาร + วัน / เวลา / คลินิก / สถานที่ / คำแนะนำ
 * ค่าที่อ่านไม่เจอจากข้อความ PDF ลงเป็นหมายเหตุ "ต้องดูภาพ" ไม่ตี Fail เอง (ฟอนต์ไทยใน PDF อ่านเพี้ยนได้)
 */
export async function checkAptSlip(s: StepCtx, page: Page, slip: AptSlip | undefined, label: string, want: { date: string; time: string; instruction?: string }, status = '') {
  await clearEvidenceMarks(page);
  if (!slip) {
    await s.bug(APT_ISSUES.noteSlipPrint, `${label}: ไม่ได้ใบนัด${status ? ` (${status})` : ''}`);
    return;
  }
  s.note(`[ไม่พบตาม Note] ${label}: พิมพ์ใบนัดได้${status ? ` (${status})` : ''}`);
  const flat = squash(slip.text);
  const start = want.time.slice(0, 5);
  const checks: [string, boolean][] = [
    ['วันนัด', hasDate(slip.text, want.date)],
    ['เวลา', flat.includes(start) || flat.includes(start.replace(':', '.'))],
    ['คลินิก', flat.includes(squash(OPD.clinic))],
    ['หัวข้อสถานที่ให้บริการ', flat.includes(squash('สถานที่ให้บริการ'))],
    ...(want.instruction ? [['คำแนะนำ', flat.includes(squash(want.instruction))] as [string, boolean]] : []),
  ];
  s.note(`${label}: ${checks.map(([k, ok]) => `${k} ${ok ? 'ตรง' : 'ไม่เจอในข้อความ (ต้องดูภาพ)'}`).join(' · ')}`);
  s.note(`${label} ข้อความ: ${slip.text.slice(0, 600)}`);
  const overlay = await showPdf(page, slip.pdf, label, 1, { fit: 'height' });
  await snapEvidence(page, label);
  if (/นเรศวร/.test(slip.text)) {
    const head = await pdfLineAt(overlay, /โรงพยาบาล/);
    await s.bug(APT_ISSUES.newSlipHeader, `${label}: หัวเอกสารเป็น ม.นเรศวร`, { target: head ?? overlay });
  }
  await hidePdf(page);
}

/** รายการผู้ป่วยนอก แท็บ "นัดหมาย / ลงทะเบียน" ของวันที่ `date` ค้นด้วย HN → แถว (อาจไม่มี) */
export async function opdAppointmentRow(page: Page, hn: string, date: string): Promise<{ row: Locator; found: boolean; tab: Locator; header: string }> {
  const main = page.getByRole('main');
  await selectOpdUnit(page);
  await page.goto(`/cortex/opd/patient-list?tab=appointment&clinicIds=&practitionerIds=&patientCategoryCode=&from=${date}&to=${date}`);
  const search = main.getByPlaceholder('ค้นหา HN');
  await search.waitFor({ timeout: 120_000 });
  await page.waitForTimeout(4_000);
  const tab = main.getByRole('tab', { name: /^นัดหมาย \/ ลงทะเบียน/ });
  await tab.click();
  await search.fill(hn);
  await search.press('Enter');
  const row = main.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: hn }).first();
  const found = await row.waitFor({ timeout: 12_000 }).then(() => true, () => false);
  expect(page.url(), 'ต้องเป็นรายการของวันที่ที่ต้องการ').toContain(`from=${date}`);
  const header = (await main.locator('thead').filter({ visible: true }).first().innerText()).replace(/\s+/g, ' ').trim();
  return { row, found, tab, header };
}

/** ห้อง Lab แท็บนัดหมาย (วันนี้ · สถานะ "ใช้งาน") ค้นด้วย HN → แถวของผู้ป่วย (เทียบด้วยชื่อ เพราะตารางไม่มีคอลัมน์ HN) */
export async function labAppointmentRow(page: Page, hn: string, name: string): Promise<{ row: Locator; found: boolean; tab: Locator }> {
  const main = page.getByRole('main');
  await gotoLabWorklist(page);
  const tab = main.getByRole('tab', { name: /^นัดหมาย/ });
  // คลิกเร็วไปหน้าจะค้างแท็บ "รอเช็คอิน" แล้วค้น HN ผิดแท็บ (APT-004 รอบแรก) → คลิกจนหัวตารางเป็นของแท็บนัดหมาย
  await page.waitForTimeout(3_000);
  await expect(async () => {
    await tab.click();
    await expect(main.getByText('หน่วยงานที่นัดหมาย').filter({ visible: true }).first()).toBeVisible({ timeout: 5_000 });
    await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 2_000 });
  }, 'ต้องอยู่แท็บนัดหมายของห้อง Lab').toPass({ timeout: 45_000 });
  const search = main.getByPlaceholder('ค้นหา HN').filter({ visible: true });
  await search.fill(hn);
  await search.press('Enter');
  await page.waitForTimeout(5_000);
  await expect(tab, 'ค้นแล้วต้องยังอยู่แท็บนัดหมาย').toHaveAttribute('aria-selected', 'true');
  const row = main.locator('tr').filter({ visible: true }).filter({ hasText: name }).first();
  return { row, found: await row.isVisible(), tab };
}

/** กางแถวนัดในประวัติ → แถว Order ใต้นัด (มี Request ID) + แถวในส่วน "นัดหมายแล็บ" ด้านล่าง */
export async function labOrderRows(page: Page, row: Locator): Promise<{ order: Locator; marks: Locator[]; orderText: string; serviceText: string }> {
  const main = page.getByRole('main');
  const toggle = row.getByRole('button', { name: /^\+/ });
  const empty = await toggle.isDisabled();
  if (!empty) await toggle.click();
  const lab = main.getByRole('row').filter({ visible: true }).filter({ hasText: OPD.futureLab.code });
  const order = lab.filter({ hasText: /[0-9a-f]{8}-[0-9a-f]{4}-/ }).last();
  if (!empty) await expect(order, 'กางนัดแล้วต้องเห็น Order Lab').toBeVisible({ timeout: 20_000 });
  const service = lab.filter({ hasText: `[${OPD.futureLab.code}]` }).last();
  const hasService = await service.isVisible();
  return {
    order,
    marks: [...(empty ? [] : [order]), ...(hasService ? [service] : [])],
    orderText: empty ? 'ไม่มี Order ใต้นัด (+ 0 · ถูกยกเลิก / เอาออกจากนัด)' : await rowText(order),
    serviceText: hasService ? await rowText(service) : 'ไม่พบ',
  };
}

/** ผลของ mutation (ดักไม่เจอภายในเวลา = ให้ผู้เรียกไปดูผลในประวัติการนัดหมาย ไม่ถือว่าพัง) */
async function readMutation(pending: Promise<Response>): Promise<{ mutation: string; errors: string[] }> {
  const res = await pending.catch(() => undefined);
  if (!res) return { mutation: 'ดักคำสั่งไม่ได้', errors: [] };
  const body = (await res.json().catch(() => ({}))) as { errors?: { message: string }[] };
  return { mutation: (res.request().postData() ?? '').match(/mutation\s+(\w+)/)?.[1] ?? '?', errors: (body.errors ?? []).map((e) => e.message) };
}

/** เลื่อนนัด: ปุ่ม swap → แท็บ "เลื่อนนัดหมาย" → วัน + ช่วงเวลาใหม่ → Save (ถ้ามีหน้าต่างถามเหตุผล กรอกให้) */
export async function rescheduleAppt(page: Page, print: PrintCapture, row: Locator, to: { date: string; slotIndex: number }): Promise<{ date: string; time: string; dialog: string; mutation: string; slip?: AptSlip }> {
  const main = page.getByRole('main');
  await rowButton(row, 'swap').click();
  const save = main.getByRole('button', { name: /Save/ }).filter({ visible: true }).first();
  await expect(save).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3_000);
  const calendar = await pickDay(page, to.date);
  const slot = slots(page).filter({ hasNot: page.locator('.ant-radio-disabled') }).nth(to.slotIndex);
  await slot.click();
  const time = (await slot.innerText()).match(/\d\d:\d\d - \d\d:\d\d/)![0];
  await expect(save).toBeEnabled({ timeout: 20_000 });
  await markEvidence(expected(calendar.locator(`td[title="${to.date}"]`)), expected(slot), clicked(save));
  await snapEvidence(page, 'ก่อนกด — เลื่อนนัด');
  const jobs = print.jobs.length;
  const mutated = page.waitForResponse((r) => r.url().endsWith('/graphql') && /mutation\s+\w*Appointment/i.test(r.request().postData() ?? ''), { timeout: 60_000 });
  mutated.catch(() => undefined);
  await save.click();
  // อาจมีหน้าต่างเหตุผล / ยืนยันนัดซ้ำ
  const modal = page.locator('.ant-modal').filter({ visible: true }).last();
  let dialog = '';
  if (await modal.waitFor({ timeout: 5_000 }).then(() => true, () => false)) {
    dialog = (await modal.innerText()).replace(/\s+/g, ' ').trim().slice(0, 200);
    await snapEvidence(page, 'หน้าต่างหลังกด Save');
    const select = modal.locator('.ant-select');
    if (await select.count()) {
      await select.first().click();
      await options(page).first().click();
    }
    const text = modal.locator('textarea');
    if (await text.count()) await text.first().fill('ทดสอบเลื่อนนัด APT-003');
    await modal.getByRole('button', { name: /^(ยืนยัน|ยืนยันทำนัดหมายซ้ำ|ตกลง)$/ }).click();
  }
  const { mutation, errors } = await readMutation(mutated);
  if (errors.length) throw new Error(`เลื่อนนัดไม่สำเร็จ (${mutation}): ${errors.join(' · ')}`);
  return { date: to.date, time, dialog, mutation, slip: await nextSlip(print, jobs, 15_000) };
}

/**
 * ยกเลิกนัด: ปุ่ม delete → ตรวจหัวหน้าต่างว่าเป็นนัดที่ตั้งใจ → เหตุผล "อื่นๆ" → ยืนยัน
 * นัดที่มี Order: หน้าต่างถาม "เก็บ Order ไว้ (ค่าเริ่มต้น)" / "ยกเลิก Order ด้วย" → ต้องระบุ `orders` เอง
 * (APT-004 รอบแรกไม่ได้เลือก = เก็บ Order ไว้ แล้วสรุปผิดว่า Lab ไม่ถูกยกเลิกตาม — 1 ธ.ค. 2026)
 */
export async function cancelAppt(page: Page, row: Locator, appt: { date: string; time: string }, orders: 'cancel' | 'none'): Promise<{ needReason: boolean; mutation: string }> {
  await rowButton(row, 'delete').click();
  const modal = page.locator('.ant-modal').filter({ visible: true }).filter({ hasText: 'ยกเลิกนัดหมาย' }).last();
  await expect(modal, 'หน้าต่างต้องเป็นของนัดที่ตั้งใจยกเลิก').toContainText(`${thaiDate(appt.date)}, ${appt.time}`);
  const confirm = modal.getByRole('button', { name: 'ยืนยัน' });
  const needReason = await confirm.isDisabled();
  await modal.locator('.ant-select').click();
  await options(page).filter({ hasText: /^อื่นๆ$/ }).click();
  const cancelOrders = modal.locator('.ant-radio-wrapper').filter({ hasText: 'ยกเลิก Order ด้วย' });
  if (orders === 'cancel') {
    await cancelOrders.click();
    await expect(cancelOrders.locator('.ant-radio-checked'), 'ต้องเลือก "ยกเลิก Order ด้วย" ก่อนยืนยัน').toBeVisible();
  } else {
    await expect(cancelOrders, 'นัดนี้มี Order — ต้องระบุว่าจะเก็บหรือยกเลิก Order').toHaveCount(0);
  }
  await modal.locator('textarea').fill('ทดสอบยกเลิกนัด APT-004');
  await expect(confirm).toBeEnabled();
  await markEvidence(filled(modal.locator('.ant-select')), ...(orders === 'cancel' ? [filled(cancelOrders)] : []), filled(modal.locator('textarea')), clicked(confirm));
  await snapEvidence(page, 'ก่อนกด — ยืนยันยกเลิกนัด');
  const mutated = page.waitForResponse((r) => r.url().endsWith('/graphql') && /mutation\s+\w*Appointment/i.test(r.request().postData() ?? ''), { timeout: 60_000 });
  mutated.catch(() => undefined);
  await confirm.click();
  const { mutation, errors } = await readMutation(mutated);
  if (errors.length) throw new Error(`ยกเลิกนัดไม่สำเร็จ (${mutation}): ${errors.join(' · ')}`);
  await expect(modal).toBeHidden({ timeout: 30_000 });
  return { needReason, mutation };
}
