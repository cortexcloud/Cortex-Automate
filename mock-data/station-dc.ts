import type { Locator, Page } from '@playwright/test';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { opdListRow, selectOpdUnit } from '../helpers/functions/opd-activity';
import { hidePdf, pdfPages, showPdf } from '../helpers/functions/print-capture';
import type { BugDef } from './bizsim';
import { OPD, type PrintCapture } from './bizsim-opd';
import { expect } from './fixtures';
import { norm } from './station-nur';
import { openEditVisit, options, pickClinic, printedSince, type PrintedDoc } from './station-reg';
import { checkInOpdVisit, scheduleWalkInRequest } from './uat-er';

// ตัวช่วยหมวด DC (Discharge / ส่งต่อ ของพยาบาล 4 ข้อ) ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 4 ธ.ค. 2026 · ผู้ป่วยสำรวจ HN 6905768 ปิด Visit แล้ว)
// - จำหน่ายได้เฉพาะบัญชี Nurse: รายการผู้ป่วยนอก ช่อง "หลังตรวจ" → ปุ่ม จำหน่าย (จำหน่ายทันที) → แผง Discharge (actions=dischargeForm)
// - ไม่มียา = ตาราง "การจัดการหลังตรวจ" ว่าง (ไม่มีทั้งคิวห้องยาและคิวการเงิน) · บันทึกแล้วแจ้งเตือนแดง "บันทึกข้อมูลจำหน่ายไม่สำเร็จ" ทั้งที่ COMPLETE
// - โหลดหน้าใหม่แล้วใต้ จำหน่ายรูปแบบอื่น ขึ้น "บันทึกเมื่อ: … โดย <uuid>" (การ์ด SBH-3907 · SBH Dev แก้แล้ว 22 ธ.ค. 2026 แสดงชื่อบุคลากร · Prod ยังไม่ได้ตรวจซ้ำ)
// - By Transfer กดบันทึก → ข้อความอังกฤษ "Please create the required discharge document before submitting." + แผงสร้างเอกสาร "แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ"
// - ส่งต่อคลินิกที่ 2 = แผง แก้ไข Visit → ช่อง "Walk-in ไป คลินิก" → บันทึก (แอปพิมพ์ใบนำทางเอง visit-slip/print) → คำขอ Walk-in → ลงตาราง (assignWalkIn ได้ EN ใหม่) → เช็คอิน
//   คลินิกที่ 2 ที่เลือก = 00103 คลินิกอายุรกรรมทั่วไป (ดร. วิชัย มีตาราง 07:00 เป็นต้นไป) · ใบนำทางของคลินิก 2 "หน่วยบริการ : -"

export const CLINIC2 = { search: 'อายุรกรรมทั่วไป', option: '00103 - คลินิกอายุรกรรมทั่วไป', name: 'คลินิกอายุรกรรมทั่วไป' };
export const CLINIC1 = { name: 'คลินิกอายุรกรรมโรคทั่วไป' };

export const DC_ISSUES = {
  queueCard: { title: 'บัตรคิวห้องยา / การเงิน ที่หน้า Discharge แสดงผลไม่ถูกต้อง (สระซ้อน · มีเลขใต้คิว · ขั้นตอนรับบริการไม่แสดง)', module: 'Discharge / บัตรคิว', type: 'Bug', priority: 'High' },
  apptSlip: { title: 'ประวัติการนัดหมาย → พิมพ์ใบนัดไม่ได้', module: 'นัดหมาย / ใบนัด', type: 'Bug', priority: 'High' },
  noDrugCashier: { title: 'ไม่มียาแต่สั่ง X-Ray → หน้า Discharge ไม่มีคิวการเงิน', module: 'Discharge / คิวการเงิน', type: 'Bug', priority: 'Medium' },
  savedByUuid: { title: 'หน้า Discharge "บันทึกเมื่อ … โดย" แสดง uuid แทนชื่อผู้บันทึก', module: 'Discharge', type: 'Bug', priority: 'Low' },
  falseError: { title: 'บันทึก Discharge สำเร็จแต่แจ้งเตือนแดง "บันทึกข้อมูลจำหน่ายไม่สำเร็จ"', module: 'Discharge', type: 'Bug', priority: 'Medium' },
  strangeText: { title: 'หน้า Discharge แสดงข้อความแปลก (อังกฤษ / คีย์ดิบ)', module: 'Discharge / By Transfer', type: 'Bug', priority: 'Low' },
  slipClinic2: { title: 'พิมพ์ใบนำทางไปคลินิก 1 และ 2 ไม่ได้', module: 'ใบนำทาง / ส่งต่อคลินิก', type: 'Bug', priority: 'Medium' },
  combinedQueue: { title: 'ผู้ป่วยหลายคลินิก คิวการเงิน / ห้องยา ไม่รวมทุกคลินิก', module: 'Discharge / บัตรคิว', type: 'Bug', priority: 'Medium' },
} satisfies Record<string, BugDef>;

const main = (page: Page) => page.getByRole('main');

/** รายการผู้ป่วยนอก ช่อง "หลังตรวจ" → แถวของ HN (+ คลินิก) */
export async function afterExamRow(nurse: Page, hn: string, clinic = CLINIC1.name): Promise<Locator> {
  await selectOpdUnit(nurse, OPD.unit, 'หลังตรวจ');
  await opdListRow(nurse, hn).catch(() => undefined);
  const row = main(nurse).locator('tr').filter({ hasText: hn }).filter({ hasText: clinic }).first();
  await expect(row, `ช่องหลังตรวจต้องมีแถวของ HN ${hn} (${clinic})`).toBeVisible({ timeout: 60_000 });
  return row;
}

/** ปุ่ม จำหน่าย ในแถว → DischargeEncounterStatus → แผง Discharge */
export async function clickDischarge(nurse: Page, row: Locator) {
  const res = graphqlMutation(nurse, 'DischargeEncounterStatus', 60_000);
  await row.getByRole('button', { name: 'จำหน่าย' }).click();
  const body = (await (await res).json()) as { data?: { dischargeEncounterStatus?: { accepted?: boolean } }; errors?: { message: string }[] };
  expect(body.data?.dischargeEncounterStatus?.accepted, `จำหน่ายไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBe(true);
  await nurse.waitForURL(/actions=dischargeForm/, { timeout: 90_000 });
  await expect(main(nurse).getByRole('heading', { name: 'Discharge', level: 3 })).toBeVisible({ timeout: 90_000 });
  await nurse.waitForTimeout(6_000);
}

export const queueGrid = (nurse: Page): Locator => main(nurse).locator('[class*="discharge-display-queue-grid"]').first();
export const dischargeType = (nurse: Page): Locator => main(nurse).getByRole('combobox', { name: /จำหน่ายรูปแบบอื่น/ });
/** แผง Discharge ทั้งแผง (หัว → ค่าบริการทางการแพทย์) */
export const dischargePanel = (nurse: Page): Locator => main(nurse).getByRole('heading', { name: 'Discharge', level: 3 }).locator('xpath=ancestor::*[3]');

export interface QueueTicket { row: string; text: string; pdf?: Buffer }

/** ตารางการจัดการหลังตรวจ: ข้อความแต่ละแถว + กดพิมพ์ทีละแถว (งานพิมพ์ thermal ดักด้วย capturePrintJobs) */
export async function printQueueTickets(nurse: Page, print: PrintCapture): Promise<QueueTicket[]> {
  const grid = queueGrid(nurse);
  await expect(grid).toBeVisible({ timeout: 60_000 });
  const cells = (await grid.innerText()).split('\n').map((t) => t.trim()).filter((t) => t && !/^(ประเภท|คิว|Actions)$/.test(t));
  const buttons = grid.getByRole('button');
  const out: QueueTicket[] = [];
  for (let i = 0; i < (await buttons.count()); i++) {
    const before = print.jobs.length;
    await buttons.nth(i).click();
    const job = await print.next(before, 20_000);
    out.push({ row: cells.slice(i * 2, i * 2 + 2).join(' '), text: job ? norm((await pdfPages(job.pdf)).join(' ')) : '', pdf: job?.pdf });
  }
  return out;
}

/** แสดงบัตรคิว (PDF) ทับหน้า → ภาพ → ซ่อน */
export async function snapTicket(nurse: Page, t: QueueTicket, caption: string) {
  if (!t.pdf) return;
  const overlay = await showPdf(nurse, t.pdf, caption, 1, { fit: 'height' });
  await markEvidence(expected(overlay));
  await snapEvidence(nurse, caption);
  await hidePdf(nurse);
}

/** โหลดแผง Discharge ใหม่ → ข้อความ "บันทึกเมื่อ: … โดย …" ใต้ จำหน่ายรูปแบบอื่น */
export async function savedByLine(nurse: Page): Promise<{ text: string; target: Locator }> {
  await nurse.reload();
  const target = main(nurse).getByText(/บันทึกเมื่อ:/).filter({ visible: true }).first();
  await expect(target).toBeVisible({ timeout: 90_000 });
  await nurse.waitForTimeout(2_000);
  return { text: norm(await target.innerText()), target };
}

/** คีย์ดิบ (aaa.bbbCcc) / ข้อความอังกฤษทั้งประโยคในแผง Discharge */
export async function oddTexts(nurse: Page): Promise<string[]> {
  const text = await dischargePanel(nurse).innerText();
  const keys = text.match(/\b[a-z][A-Za-z]+\.[a-z][A-Za-z.]+\b/g) ?? [];
  const english = text.split('\n').map((t) => t.trim()).filter((t) => /^[A-Z][A-Za-z ,.'-]{20,}$/.test(t) && !/\(/.test(t));
  return [...new Set([...keys, ...english])];
}

export const REFER = { hospital: 'โรงพยาบาลพระพุทธบาท', type: 'รับไว้รักษาต่อ', dx: 'K30', dxName: 'Functional dyspepsia', reason: 'ส่งต่อเพื่อรับการรักษาต่อ (ทดสอบ E2E DC-002)' };

/** แผงสร้างเอกสาร "แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ" (เปิดเองเมื่อบันทึก By Transfer ครั้งแรก) — ลอกจาก UAT-OPD-refer */
export async function createReferOutDocument(page: Page): Promise<Locator> {
  const title = page.getByText('แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ', { exact: true }).first();
  await expect(title).toBeVisible({ timeout: 60_000 });
  let panel: Locator = title;
  for (let i = 0; i < 12; i++) {
    panel = panel.locator('xpath=..');
    if ((await panel.getByRole('button', { name: /บันทึก/ }).count()) && (await panel.getByRole('combobox', { name: 'แพทย์ผู้ลงนาม' }).count())) break;
  }
  const dest = panel.getByRole('combobox', { name: 'สถานพยาบาลปลายทาง' });
  await dest.fill('');
  await dest.pressSequentially(REFER.hospital, { delay: 40 });
  await page.keyboard.press('Tab');
  await panel.getByRole('radio', { name: REFER.type }).check();
  const dx = panel.getByRole('combobox', { name: 'การวินิจฉัยโรคขั้นต้น' });
  await dx.click();
  await dx.pressSequentially(REFER.dx, { delay: 80 });
  await page.locator('[role="option"]:visible, .ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: REFER.dxName }).first().click();
  await panel.getByRole('textbox', { name: 'สาเหตุการส่งต่อ' }).fill(REFER.reason);
  await expect(dest, 'ชื่อสถานพยาบาลปลายทางที่พิมพ์ต้องค้างอยู่').toHaveValue(REFER.hospital);
  await markEvidence(expected(dest));
  await snapEvidence(page, 'ก่อนกด — บันทึกเอกสารส่งต่อ');
  await panel.getByRole('button', { name: 'save บันทึก' }).click();
  await expect(page.getByText('สร้างแบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อสำเร็จ')).toBeVisible({ timeout: 60_000 });
  return panel;
}

/** บันทึก Discharge (ปุ่มบันทึกของแผง) → UpsertOpdDischargeSummary (คืน body ดิบ ไม่ assert) */
export async function saveDischargeRaw(nurse: Page): Promise<{ statusCode?: string; typeCode?: string; error?: string }> {
  const heading = main(nurse).getByRole('heading', { name: 'Discharge', level: 3 });
  const saved = graphqlMutation(nurse, 'UpsertOpdDischargeSummary', 30_000).catch(() => undefined);
  await heading.locator('xpath=following::button[normalize-space()="บันทึก"][1]').click();
  const res = await saved;
  if (!res) return { error: 'ไม่ยิง UpsertOpdDischargeSummary' };
  const body = (await res.json()) as { data?: { upsertOpdDischargeSummary?: { statusCode?: string; dischargeTypeCode?: string } }; errors?: { message: string }[] };
  return { statusCode: body.data?.upsertOpdDischargeSummary?.statusCode, typeCode: body.data?.upsertOpdDischargeSummary?.dischargeTypeCode, error: body.errors?.map((e) => e.message).join(' · ') };
}

export async function chooseDischargeType(nurse: Page, name: RegExp) {
  const type = dischargeType(nurse);
  await type.scrollIntoViewIfNeeded();
  await type.click();
  await options(nurse).filter({ hasText: name }).first().click();
  await nurse.waitForTimeout(1_500);
}

/** แก้ไข Visit → เพิ่มคลินิกที่ 2 → บันทึก → ใบนำทางที่แอปพิมพ์เอง */
export async function addClinic2(page: Page, print: PrintCapture, hn: string, vn: string): Promise<{ row: Locator; docs: PrintedDoc[] }> {
  await openEditVisit(page, hn, vn);
  const row = await pickClinic(page, CLINIC2.search, CLINIC2.option);
  await markEvidence(expected(row));
  await snapEvidence(page, 'ก่อนกด — บันทึก Visit (เพิ่มคลินิกที่ 2)');
  const before = print.jobs.length;
  await main(page).getByRole('button', { name: 'บันทึก', exact: true }).last().click();
  const docs = await printedSince(page, print, before, 20_000);
  return { row, docs };
}

/** คำขอ Walk-in ของคลินิกที่ 2 → ลงตาราง ดร. วิชัย (assignWalkIn → EN ใหม่) → เช็คอิน */
export async function scheduleClinic2(page: Page, hn: string, vn: string): Promise<{ en: string; note: string }> {
  // operationName ไม่มาใน request (สำรวจ 4 ธ.ค.) → ดูจาก response
  const assigned = page.waitForResponse(async (r) => /graphql/.test(r.url()) && r.request().method() === 'POST' && (await r.text().catch(() => '')).includes('"assignWalkIn"'), { timeout: 240_000 });
  const s = await scheduleWalkInRequest(page, hn);
  const body = (await (await assigned).json()) as { data?: { assignWalkIn?: { en?: string } } };
  const en = body.data?.assignWalkIn?.en ?? '';
  expect(en, 'ลงตารางคลินิกที่ 2 ต้องได้ EN').toMatch(/^E\d+/);
  const queue = await checkInOpdVisit(page, { hn, vn, en } as Parameters<typeof checkInOpdVisit>[1]);
  return { en, note: `${s.doctor} ${s.slot} · EN ${en} · คิว ${queue}` };
}

/** วันพรุ่งนี้ (ค.ศ. YYYY-MM-DD เวลาไทย) */
export function tomorrow(days = 1): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(d);
}
