import type { Locator, Page, Response } from '@playwright/test';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { pdfPages } from '../helpers/functions/print-capture';
import type { BugDef } from './bizsim';
import { gotoPharmacy, type PrintCapture } from './bizsim-opd';
import { expect } from './fixtures';
import { hidePdf, showDoc } from './station-doc';
import { norm } from './station-nur';
import { options } from './station-reg';

// ตัวช่วยหมวด PHA (ห้องยา 17 ข้อ) ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 4 ธ.ค. 2026 · ผู้ป่วยสำรวจ HN 6905787 / 6905789 ปิด Visit แล้ว)
// - ยาที่มี Stock คลังยา A (warehouse 34 · stock-availability): PARACETAMOL MED0000619 · ATORVASTATIN MED0000524 · ASPIRIN 81 MED0000489 · VINCRISTINE MED0000323
//   ยาไม่มีคลัง (เช่น ยาน้ำ MED0000624) อยู่ในใบเดียวกัน = สร้างใบยาไม่ได้ทั้งใบ 400 "warehouse is not allowed for pharmacy room" (บนจอ "คำขอไม่ถูกต้อง")
// - ใบยา: ปุ่ม "พิมพ์ใบยา ▾" = เมนู พิมพ์ใบยา / พิมพ์ฉลากยาทั้งหมด / พิมพ์ที่อยู่ส่งไปรษณีย์ / พิมพ์ใบ Refill ยา + ชุด Print ... (EN) → งานพิมพ์ localhost:8081
// - ใบรอจ่าย: ปุ่มในแถว (ไม่มีชื่อ · ไม่นับ Copy HN) ตัวแรก tooltip "เรียก" → POST /emr-api/queues/<id>/call · หัวใบยา "ช่อง: n" หลังเรียกคิว
// - ใบยาที่ชำระแล้ว: ย้อนกลับ / ยกเลิกใบยา → "ไม่สามารถยกเลิกใบยาได้ ... กรุณายกเลิกการชำระเงินทั้งหมดก่อน"

export const PHA_ISSUES = {
  rxNameMismatch: { title: 'หน้าสร้างใบยากับหน้า CPOE แสดงชื่อยาไม่ตรงกัน', module: 'ห้องยา / สร้างใบยา', type: 'Bug', priority: 'Medium' },
  rxNoEn: { title: 'หน้าสร้างใบยาไม่แสดงข้อมูล EN', module: 'ห้องยา / สร้างใบยา', type: 'Bug', priority: 'Low' },
  rxNoStatus: { title: 'หน้าสร้างใบยาไม่แสดงสถานะของผู้ป่วย', module: 'ห้องยา / สร้างใบยา', type: 'Bug', priority: 'Low' },
  rxNoUnitPrice: { title: 'หน้าสร้างใบยาไม่แสดงราคาต่อหน่วย (แสดง "-")', module: 'ห้องยา / สร้างใบยา', type: 'Bug', priority: 'Medium' },
  rxNoNonClaim: { title: 'หน้าสร้างใบยาไม่แสดงข้อมูลเบิกไม่ได้', module: 'ห้องยา / สร้างใบยา', type: 'Bug', priority: 'Low' },
  counterWrong: { title: 'ช่องรับยาบนใบยาแสดงผลไม่ถูกต้อง', module: 'ห้องยา / เรียกคิว', type: 'Bug', priority: 'Medium' },
  labelPrint: { title: 'พิมพ์ฉลากยาภาษาไทย / ภาษาอังกฤษไม่ได้ (500 Failed to generate prescription labels PDF)', module: 'ห้องยา / ฉลากยา', type: 'Bug', priority: 'High' },
  labelEnThai: { title: 'ฉลากยาภาษาอังกฤษ (Print Medication Label) ยังมีคำภาษาไทย (คำนำหน้าชื่อ "นาย")', module: 'ห้องยา / ฉลากยา', type: 'Bug', priority: 'Medium' },
  shippingLabel: { title: 'พิมพ์ที่อยู่ส่งไปรษณีย์ภาษาไทย / ภาษาอังกฤษไม่ได้ (422 Validation failed unsupported localization)', module: 'ห้องยา / ส่งยาทางไปรษณีย์', type: 'Bug', priority: 'High' },
  refillSlipHeader: { title: 'ใบ Refill ยาขาด Logo โรงพยาบาล / ไม่แสดงสิทธิของผู้ป่วย', module: 'ห้องยา / ใบ Refill ยา', type: 'Bug', priority: 'Medium' },
  refillModalInfo: { title: 'หน้าต่างจัดการการเติมยา (Refill) ที่ห้องยาไม่แสดงชื่อผู้ป่วย / สิทธิการรักษา', module: 'ห้องยา / Refill', type: 'Bug', priority: 'Low' },
  refillIcon: { title: 'ไอคอนยาในหน้าต่างเติมยาโหลดไม่สำเร็จ', module: 'ห้องยา / Refill', type: 'Bug', priority: 'Low' },
  refillQueueTicket: { title: 'ผู้ป่วยมารับยา Refill — ห้องยาพิมพ์บัตรคิวหลังสร้างใบยาไม่ได้', module: 'ห้องยา / Refill', type: 'Bug', priority: 'Medium' },
  returnNoReason: { title: 'ยกเลิกใบยาไม่มีเหตุผลให้เลือก', module: 'ห้องยา / รับคืนยา', type: 'Bug', priority: 'Medium' },
  returnNoItem: { title: 'ใบยาที่จ่ายแล้วรับคืนเป็นรายการ / จำนวนไม่ได้ (ต้องยกเลิกการชำระเงินแล้วยกเลิกทั้งใบ)', module: 'ห้องยา / รับคืนยา', type: 'Improvement', priority: 'Medium' },
  cancelledStillListed: { title: 'แพทย์ยกเลิกยาแล้ว ผู้ป่วยยังแสดงในรายการห้องยา', module: 'ห้องยา / รายการสั่งยา', type: 'Improvement', priority: 'Low' },
  apptNoDrug: { title: 'Order สำหรับนัดหมาย ค้นหายา / ยาฉีดไม่ได้ (ยาฉีดตามนัดไม่ไปห้องยา)', module: 'นัดหมาย / Order สำหรับนัดหมาย', type: 'Bug', priority: 'High' },
} satisfies Record<string, BugDef>;

export const PARA = { code: 'MED0000619', name: 'PARACETAMOL 500 MG TABLET', qty: '10' };
export const ASA = { code: 'MED0000489', name: 'ASPIRIN', qty: '10' };
export const ATOR = { code: 'MED0000524', name: 'ATORVASTATIN', qty: '10' };

const main = (page: Page) => page.getByRole('main');
export const rxNo = (id: string) => id.split('-').pop() ?? id;

/** ห้องยาชั้น 1 ช่อง 1 (Prod โหลดหน้าเลือกห้องช้าเป็นช่วง → ลองใหม่ 1 ครั้ง) */
export async function openPharmacy(page: Page) {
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

/** แท็บของห้องยา → ค้น HN → แถวแรก (กรองด้วย `text` เช่น เลขใบยา) · ไม่พบ = undefined */
export async function tabRow(page: Page, tab: string, hn: string, text?: string, timeout = 60_000): Promise<Locator | undefined> {
  if (!/\/pharmacy\/opd\/medication-orders/.test(page.url())) await openPharmacy(page);
  await main(page).getByRole('tab', { name: new RegExp(tab) }).click();
  await page.waitForTimeout(2_500);
  const search = main(page).getByPlaceholder('ค้นหา VN, HN');
  if (await search.waitFor({ timeout: 30_000 }).then(() => true, () => false)) {
    await search.fill(hn);
    await search.press('Enter');
    await page.waitForTimeout(3_500);
  }
  let row = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: hn });
  if (text) row = row.filter({ hasText: text });
  return (await row.first().waitFor({ timeout }).then(() => true, () => false)) ? row.first() : undefined;
}

/** Order รอยืนยัน → แถว HN → หน้าสร้างใบยา (ไม่กดสร้าง) */
export async function openCreatePage(page: Page, hn: string): Promise<{ found: boolean; row?: Locator; create: Locator }> {
  await openPharmacy(page);
  const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
  const row = await tabRow(page, 'Order รอยืนยัน', hn);
  if (!row) return { found: false, create };
  await row.locator('td').nth(4).click();
  const ok = await create.waitFor({ timeout: 90_000 }).then(() => true, () => false);
  await page.waitForTimeout(3_000);
  return { found: ok, row, create };
}

export interface DrugRowInfo {
  code: string;
  row: Locator;
  text: string;
  cells: Record<string, string>;
}

/** หน้าสร้างใบยา / หน้าใบยา: หัวตารางยา + ค่าแต่ละคอลัมน์ของแถวยา `codes` */
export async function drugTable(page: Page, codes: string[]): Promise<{ heads: string[]; rows: DrugRowInfo[]; table: Locator }> {
  // ยาหลายคลินิก (หลาย EN) หน้าสร้างใบยาแยกเป็นตารางละ EN (SBH Prod 4 ธ.ค. 2026 PHA-016) → หาแถวจากทุกตาราง
  const tables = main(page).locator('table').filter({ hasText: /\[MED\d+\]/ }).filter({ visible: true });
  const table = tables.first();
  const heads = (await table.locator('thead th').allInnerTexts()).map(norm);
  const rows: DrugRowInfo[] = [];
  for (const code of codes) {
    const row = tables.locator('tbody tr').filter({ hasText: `[${code}]` }).first();
    if (!(await row.isVisible().catch(() => false))) continue;
    const tds = (await row.locator(':scope > td').allInnerTexts()).map(norm);
    const own = (await row.locator('xpath=ancestor::table[1]/thead//th').allInnerTexts()).map(norm);
    const cells: Record<string, string> = {};
    (own.length ? own : heads).forEach((h, i) => {
      if (h) cells[h] = tds[i] ?? '';
    });
    rows.push({ code, row, text: norm(await row.innerText()), cells });
  }
  return { heads, rows, table };
}

/** ค่าในคอลัมน์ที่ชื่อหัวตรง pattern */
export const cellOf = (r: DrugRowInfo, head: RegExp) => Object.entries(r.cells).find(([h]) => head.test(h))?.[1];

/** สร้างใบยาจากหน้าสร้างใบยาที่เปิดอยู่ → เลขใบยา */
export async function createRx(page: Page): Promise<{ id?: string; status: number; body: string; notice: Locator }> {
  const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
  await markEvidence(expected(main(page).getByRole('row').filter({ hasText: '[MED' }).first()), expected(create));
  await snapEvidence(page, 'ก่อนกด — สร้างใบยา');
  const created = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/cortex-api/opd/prescriptions', { timeout: 90_000 });
  await create.click();
  const allergy = page.getByRole('dialog').filter({ hasText: 'ตรงกับประวัติแพ้ยา' }).last();
  if (await allergy.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) await allergy.getByRole('button', { name: 'รับทราบและสร้างใบยา' }).click();
  const res = await created;
  const body = await res.text().catch(() => '');
  const notice = page.locator('.ant-message-notice, .ant-notification-notice').first();
  await page.waitForTimeout(6_000);
  let id: string | undefined;
  try {
    id = (JSON.parse(body) as { prescriptionId?: string }).prescriptionId;
  } catch {
    /* error body */
  }
  return { id, status: res.status(), body: body.slice(0, 300), notice };
}

/** เปิดใบยาจากแท็บ (คลิกเลขใบยา) → หน้า pharmacyViewPrescription */
export async function openRx(page: Page, hn: string, id: string, tab: string): Promise<Locator> {
  const no = rxNo(id);
  const row = await tabRow(page, tab, hn, no);
  if (!row) throw new Error(`ใบยา ${id} ต้องอยู่แท็บ ${tab}`);
  await row.locator('td').nth(3).click();
  await page.waitForURL(/preset=pharmacyViewPrescription/, { timeout: 60_000 });
  const head = rxHeader(page, id);
  await expect(head).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  return head;
}

export const rxHeader = (page: Page, id: string) => main(page).getByText(`ใบยาเลขที่ ${rxNo(id)}`).first();

/** ข้อความหัวใบยา (ใบยาเลขที่ … สถานะ … คิว … ช่อง …) */
export async function rxHeaderText(page: Page, id: string): Promise<string> {
  const t = await main(page).innerText();
  const i = t.indexOf(`ใบยาเลขที่ ${rxNo(id)}`);
  return norm(t.slice(Math.max(0, i), i + 420));
}

/** ปุ่มของหน้าใบยา (จัดยาแล้ว / ยืนยันรอจ่าย) → POST /prescriptions/<id>/<action> */
export async function rxStep(page: Page, id: string, button: 'จัดยาแล้ว' | 'ยืนยันรอจ่าย', action: 'pack' | 'verify'): Promise<number> {
  const b = page.getByRole('button', { name: button, exact: true }).filter({ visible: true }).first();
  await b.waitFor({ timeout: 60_000 });
  await page.mouse.move(300, 1000);
  await markEvidence(expected(rxHeader(page, id)), expected(b));
  await snapEvidence(page, `ก่อนกด — ${button}`);
  const done = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/prescriptions/${id}/${action}`), { timeout: 60_000 });
  await b.click({ force: true });
  const status = (await done).status();
  await page.waitForTimeout(4_000);
  return status;
}

/** ใบรอจ่าย: ปุ่มเรียกคิวในแถว (ปุ่มแรกที่ไม่ใช่ Copy HN · tooltip "เรียก") → POST /emr-api/queues/<id>/call */
export async function callQueue(page: Page, hn: string, id: string): Promise<{ status: number; body: string; tooltip: string; row: Locator }> {
  const row = await tabRow(page, 'ใบรอจ่าย', hn, rxNo(id));
  if (!row) throw new Error(`ใบยา ${id} ต้องอยู่แท็บ ใบรอจ่าย`);
  const btn = row.locator('button:not([aria-label="Copy HN"])').first();
  await btn.hover();
  await page.waitForTimeout(1_200);
  const tooltip = norm((await page.locator('.ant-tooltip:visible').allInnerTexts()).join(' '));
  await markEvidence(expected(row), expected(btn));
  await snapEvidence(page, 'ก่อนกด — เรียกคิว (ใบรอจ่าย)');
  const called = page.waitForResponse((r) => r.request().method() === 'POST' && /\/emr-api\/queues\/\d+\/call/.test(r.url()), { timeout: 30_000 });
  await btn.click();
  const res = await called;
  const body = (await res.request().postData()) ?? '';
  await page.waitForTimeout(3_000);
  return { status: res.status(), body, tooltip, row };
}

/** หน้าใบยา (ใบรอจ่าย): เลือกยาทั้งหมด → จ่ายยา → ยืนยันการทบทวน → POST dispense */
export async function dispenseOpenRx(page: Page, id: string): Promise<{ status: number; review: string }> {
  await main(page).getByRole('checkbox', { name: 'เลือกยาทั้งหมด' }).check();
  await page.mouse.move(300, 1000);
  const btn = page.getByRole('button', { name: 'จ่ายยา', exact: true }).filter({ visible: true }).first();
  await markEvidence(expected(rxHeader(page, id)), expected(btn));
  await snapEvidence(page, 'ก่อนกด — จ่ายยา');
  const done = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/prescriptions/${id}/dispense`), { timeout: 60_000 });
  await btn.click({ force: true });
  const reviewDlg = page.getByRole('dialog', { name: /ยืนยันการทบทวนก่อนจ่ายยา/ });
  await expect(reviewDlg).toBeVisible({ timeout: 20_000 });
  const review = norm(await reviewDlg.innerText()).slice(0, 200);
  await reviewDlg.getByRole('button', { name: /^ยืนยัน/ }).click();
  // ใบยาส่งไปรษณีย์: ยืนยันการทบทวนแล้วมีหน้าต่าง "กรอกเลขติดตามพัสดุ" (เลขไปรษณีย์ บังคับ) (4 ธ.ค.) → ใส่เลขทดสอบแล้วกดจ่ายยา
  const tracking = page.getByRole('dialog', { name: 'กรอกเลขติดตามพัสดุ' });
  let trackingNo = '';
  if (await tracking.waitFor({ timeout: 5_000 }).then(() => true, () => false)) {
    trackingNo = `UAT${id.replace(/[^0-9]/g, '')}TH`;
    const box = tracking.locator('#trackingId');
    await box.fill(trackingNo);
    const go = tracking.getByRole('button', { name: 'จ่ายยา', exact: true });
    await markEvidence(filled(box), expected(go));
    await snapEvidence(page, 'ก่อนกด — กรอกเลขติดตามพัสดุ แล้วจ่ายยา');
    await go.click();
  }
  const status = (await done).status();
  await page.waitForTimeout(4_000);
  return { status, review: trackingNo ? `เลขพัสดุ ${trackingNo} · ${review}` : review };
}

export interface PrintResult {
  texts: string[];
  pdfs: Buffer[];
  errs: string[];
  notices: string[];
  item: Locator;
}

/** หน้าใบยา: ปุ่ม "พิมพ์ใบยา ▾" → เมนู `name` → งานพิมพ์ (PDF) หรือ error ของ API */
export async function printFromRx(page: Page, print: PrintCapture, name: string, evidence = true): Promise<PrintResult> {
  const errs: string[] = [];
  const watch = async (r: Response) => {
    if (r.status() >= 400 && /cortex-api|emr-api/.test(r.url())) errs.push(`${r.request().method()} ${r.status()} ${new URL(r.url()).pathname} → ${norm(await r.text().catch(() => '')).slice(0, 200)}`);
  };
  page.on('response', watch);
  const before = print.jobs.length;
  const item = page.locator('.ant-dropdown:visible [role=menuitem]').filter({ hasText: new RegExp(`^${name}$`) }).first();
  try {
    await page.mouse.move(300, 1000);
    if (!(await item.isVisible().catch(() => false))) {
      await main(page).getByRole('button', { name: 'พิมพ์ใบยา' }).first().click({ force: true });
      await expect(item).toBeVisible({ timeout: 10_000 });
    }
    if (evidence) {
      await markEvidence(expected(item));
      await snapEvidence(page, `ก่อนกด — ${name}`);
    }
    await item.click();
    const job = await print.next(before, 15_000);
    if (job) await page.waitForTimeout(2_000);
  } finally {
    page.off('response', watch);
  }
  const notices = (await page.locator('.ant-message-notice, .ant-notification-notice').allInnerTexts()).map(norm);
  await page.keyboard.press('Escape').catch(() => undefined);
  const jobs = print.jobs.slice(before);
  const texts: string[] = [];
  for (const j of jobs) texts.push(norm((await pdfPages(j.pdf)).join(' ')));
  return { texts, pdfs: jobs.map((j) => j.pdf), errs, notices, item };
}

/** เปิด PDF งานพิมพ์ซ้อนบนจอ ตีกรอบบรรทัดที่ตรวจ → ภาพหลักฐาน → ปิด */
export async function snapPdf(page: Page, pdf: Buffer, caption: string, lines: (string | RegExp)[]) {
  const { marks } = await showDoc(page, pdf, caption, lines);
  if (marks.length) await markEvidence(...marks.map((m) => expected(m)));
  await snapEvidence(page, caption);
  await hidePdf(page);
}

/** หน้าใบยา → ย้อนกลับ ▾ → เมนู (ย้อนกลับ / ย้อนกลับ ไปแก้ไข / ยกเลิกใบยา) */
export async function backMenu(page: Page, id: string, item: 'ย้อนกลับ' | 'ย้อนกลับ ไปแก้ไข' | 'ยกเลิกใบยา'): Promise<Locator> {
  await page.mouse.move(300, 1000);
  await main(page).getByRole('button', { name: /ย้อนกลับ/ }).filter({ visible: true }).last().click({ force: true });
  const menuItem = page.locator('.ant-dropdown:visible [role=menuitem]').filter({ hasText: new RegExp(`^${item}$`) }).first();
  await expect(menuItem).toBeVisible({ timeout: 10_000 });
  await markEvidence(expected(rxHeader(page, id)), expected(menuItem));
  await snapEvidence(page, `ก่อนกด — ${item}`);
  return menuItem;
}

/** ย้อนกลับ ไปแก้ไข → POST /prescriptions/<id>/decompose */
export async function revertRx(page: Page, id: string): Promise<number> {
  const item = await backMenu(page, id, 'ย้อนกลับ ไปแก้ไข');
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/prescriptions/${id}/decompose`), { timeout: 60_000 });
  await item.click();
  const confirm = page.locator('.ant-modal:visible, .ant-popover:visible').filter({ hasText: /ยืนยัน/ }).last();
  if (await confirm.waitFor({ timeout: 3_000 }).then(() => true, () => false)) await confirm.getByRole('button', { name: /^ยืนยัน/ }).first().click().catch(() => undefined);
  const status = (await res).status();
  await page.waitForTimeout(4_000);
  return status;
}

/** ยกเลิกใบยา → หน้าต่าง (เหตุผลที่ยกเลิก หรือ "ไม่สามารถยกเลิกใบยาได้") — ไม่กดยืนยัน */
export async function openCancelRx(page: Page, id: string): Promise<{ dialog: Locator; text: string; reasons: string[]; blocked: boolean }> {
  const item = await backMenu(page, id, 'ยกเลิกใบยา');
  await item.click();
  const dialog = page.locator('.ant-modal:visible').last();
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1_000);
  const text = norm(await dialog.innerText()).slice(0, 400);
  const blocked = /ไม่สามารถยกเลิกใบยาได้/.test(text);
  let reasons: string[] = [];
  if (!blocked) {
    await dialog.locator('.ant-select').first().click().catch(() => undefined);
    await page.waitForTimeout(1_200);
    reasons = (await options(page).allInnerTexts()).map(norm);
  }
  return { dialog, text, reasons, blocked };
}

/** ยืนยันยกเลิกใบยาในหน้าต่างที่เปิดอยู่ (เลือกเหตุผล `reason`) → POST /prescriptions/<id>/cancel */
export async function confirmCancelRx(page: Page, dialog: Locator, id: string, reason: string): Promise<number> {
  const option = options(page).filter({ hasText: reason }).first();
  if (!(await option.isVisible().catch(() => false))) await dialog.locator('.ant-select').first().click();
  await option.click();
  await page.waitForTimeout(800);
  const ok = dialog.getByRole('button', { name: /^ยืนยัน/ }).first();
  await markEvidence(filled(dialog.locator('.ant-select').first()), expected(ok));
  await snapEvidence(page, 'ก่อนกด — ยืนยันยกเลิกใบยา');
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/prescriptions/${id}/cancel`), { timeout: 60_000 });
  await ok.click();
  const status = (await res).status();
  await page.waitForTimeout(3_000);
  return status;
}

// ---------- Refill (PHA-005 / 006 / 007) ----------

const refillDialog = (page: Page) => page.getByRole('dialog').filter({ hasText: 'จัดการการเติมยา' }).last();

/** ymd ของวันนี้ + n วัน (ปี พ.ศ. ตามปฏิทินของแอป `YYYY-MM-DD` ใน title ของช่อง) */
export function dayPlusBe(n: number) {
  const d = new Date(Date.now() + n * 86_400_000);
  const [y, m, dd] = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }).split('-');
  return { be: `${Number(y) + 543}-${m}-${dd}`, th: `${dd}/${m}/${Number(y) + 543}` };
}

/**
 * CPOE: ปุ่ม refill (n) → หน้าต่างจัดการการเติมยา → ระยะเวลาต่อรอบ + เพิ่มรอบ + จำนวนต่อรอบ → ตั้งวันที่รอบ (offset วันจากวันนี้ · ไม่ระบุ = ตามที่ระบบคำนวณ) → ยืนยัน
 * คืนข้อความหน้าต่าง + วันที่ของแต่ละรอบ
 */
export async function planRefillRounds(page: Page, drug: { name: string }, everyDays: string, rounds: string[], dayOffsets: (number | undefined)[] = []): Promise<{ dialogText: string; dates: string; row: Locator }> {
  await main(page).getByRole('button', { name: /^refill \(\d+\)$/ }).click();
  const dialog = refillDialog(page);
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await dialog.getByRole('spinbutton', { name: 'ระบุ' }).fill(everyDays);
  const add = dialog.getByRole('button', { name: /เพิ่มครั้ง/ }).first();
  for (let i = 0; i < rounds.length; i++) {
    await add.click();
    await page.waitForTimeout(700);
  }
  const row = dialog.locator('tbody tr').filter({ hasText: drug.name }).first();
  const inputs = row.locator('input:not([disabled])');
  await expect(inputs).toHaveCount(rounds.length);
  for (const [i, qty] of rounds.entries()) {
    await inputs.nth(i).fill(qty);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(400);
  }
  const pickers = dialog.locator('.ant-picker input:not([disabled])');
  for (const [i, off] of dayOffsets.entries()) {
    if (off === undefined) continue;
    const want = dayPlusBe(off);
    const box = pickers.nth(i);
    await box.click();
    const picker = page.locator('.ant-picker-dropdown:visible').last();
    await expect(picker).toBeVisible({ timeout: 5_000 });
    const cell = picker.locator(`td[title="${want.be}"]`).first();
    for (let k = 0; k < 3 && !(await cell.isVisible().catch(() => false)); k++) await picker.locator(off < 0 ? '.ant-picker-header-prev-btn' : '.ant-picker-header-next-btn').first().click();
    await expect(cell, `ปฏิทินรอบที่ ${i + 1} ต้องมีวันที่ ${want.th}`).toBeVisible({ timeout: 5_000 });
    await cell.click();
    await page.waitForTimeout(800);
  }
  const dates = (await dialog.locator('.ant-picker input').evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value))).join(' · ');
  const dialogText = norm(await dialog.innerText());
  await markEvidence(expected(row), ...(await pickers.all()).map((p) => filled(p)));
  await snapEvidence(page, 'จัดการการเติมยา (Refill) — ก่อนยืนยัน');
  await dialog.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 20_000 });
  await page.waitForTimeout(1_500);
  return { dialogText, dates, row };
}

/** หน้าสร้างใบยา (ห้องยา): ปุ่ม refill (n) → หน้าต่างเดียวกับแพทย์ → ข้อความ + ภาพ (ไม่แก้ · ปิด) */
export async function peekRefillDialogAtPharmacy(page: Page): Promise<{ text: string; dialog: Locator; brokenImages: number } | undefined> {
  const btn = main(page).getByRole('button', { name: /^refill \(\d+\)$/ }).first();
  if (!(await btn.isVisible().catch(() => false))) return undefined;
  await btn.click();
  const dialog = refillDialog(page);
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2_500);
  const text = norm(await dialog.innerText());
  const brokenImages = await dialog.locator('img').evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0).length);
  return { text, dialog, brokenImages };
}

export async function closeRefillDialog(page: Page) {
  const dialog = refillDialog(page);
  await dialog.getByRole('button', { name: 'ยกเลิก', exact: true }).click({ force: true }).catch(() => page.keyboard.press('Escape'));
  await expect(dialog).toBeHidden({ timeout: 10_000 }).catch(() => page.keyboard.press('Escape'));
}

/** หน้าสร้างใบยา: ส่วน "ยา Refill" — หัวรอบ (เติมยาครั้งที่ n/N + ป้าย) */
export async function refillSections(page: Page): Promise<string[]> {
  return (await main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่ \d+\/\d+/ }).allInnerTexts()).map(norm);
}

/** เวชระเบียน: Visit ใหม่ "รับยาต่อเนื่อง (Refill)" → VN (Visit แรกต้องปิดแล้ว) */
export async function createRefillVisit(page: Page, hn: string): Promise<{ vn: string; en: string; row: Locator }> {
  await page.goto(`/cortex/next/patients/${hn}?actions=createVisit`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(main(page).getByText(/^รายการเข้ารับบริการ/)).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(2_500);
  const serviceSelect = main(page).getByText('หรือรับบริการ', { exact: true }).locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
  await serviceSelect.click();
  await page.keyboard.type('รับยาต่อเนื่อง');
  await options(page).filter({ hasText: 'รับยาต่อเนื่อง (Refill)' }).first().click();
  const row = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: 'Walk-in' }).first();
  await expect(row).toContainText('รับยาต่อเนื่อง (Refill)', { timeout: 10_000 });
  const create = main(page).getByRole('button', { name: 'สร้าง', exact: true });
  await markEvidence(filled(row), expected(create));
  await snapEvidence(page, 'ก่อนกด — สร้าง Visit รับยาต่อเนื่อง (Refill)');
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/graphql') && (r.request().postData() ?? '').includes('CreateVisit'), { timeout: 60_000 });
  await create.click();
  const body = (await (await res).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters?: { en: string }[] } } }; errors?: { message: string }[] };
  const vn = body.data?.createVisit?.visit?.vn ?? '';
  const en = body.data?.createVisit?.visit?.encounters?.[0]?.en ?? '';
  if (!vn) throw new Error(`สร้าง Visit Refill ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`);
  await page.waitForTimeout(3_000);
  return { vn, en, row };
}

/** ห้องยา แท็บ Order เติมยา (สถานะทั้งหมด · ช่วงวันที่ -30 ถึง +60) → ค้น HN → แถว Task */
export async function refillTasks(page: Page, hn: string): Promise<{ rows: Locator; texts: string[] }> {
  // พิมพ์วันที่ลงช่องช่วงวันที่แล้วตารางว่าง (4 ธ.ค.) → ใส่ช่วงวันที่ + HN ทาง URL แทน (แอปอ่าน from / to / searchText จาก URL)
  const bound = (days: number, end: boolean) => {
    const d = new Date(Date.now() + days * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
    return new Date(`${d}T${end ? '23:59:59.999' : '00:00:00.000'}+07:00`).toISOString();
  };
  await openPharmacy(page);
  await page.goto(`/cortex/pharmacy/opd/medication-orders?from=${bound(-30, false)}&to=${bound(60, true)}&tab=medication-refill&searchText=${hn}`, { waitUntil: 'domcontentloaded' });
  await expect(main(page).getByRole('tab', { name: /Order เติมยา/ })).toHaveAttribute('aria-selected', 'true', { timeout: 60_000 });
  const rows = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `HN ${hn}` });
  await rows.first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(1_500);
  const texts = (await rows.allInnerTexts()).map(norm);
  return { rows, texts };
}

/** ติ๊ก Task (แถว) → นำไปสร้างใบยา → ยืนยัน → หน้าสร้างใบยา (กางทุกรอบ) */
export async function taskToCreatePage(page: Page, row: Locator) {
  await row.locator('input[type=checkbox]').first().check();
  const go = main(page).getByRole('button', { name: /นำไปสร้างใบยา/ }).first();
  await expect(go).toBeEnabled({ timeout: 10_000 });
  await markEvidence(filled(row.locator('.ant-checkbox').first()), expected(go));
  await snapEvidence(page, 'ก่อนกด — นำไปสร้างใบยา (Task เติมยา)');
  await go.click();
  const confirm = page.getByRole('dialog').filter({ hasText: 'ยืนยันการสร้างใบยา' });
  await expect(confirm).toBeVisible({ timeout: 15_000 });
  await confirm.getByRole('button', { name: /^นำไปสร้างใบยา$/ }).click();
  await expect(page.getByRole('button', { name: 'สร้างใบยา', exact: true })).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(3_000);
  const headers = main(page).locator('.ant-collapse-item > .ant-collapse-header[aria-expanded="false"]').filter({ hasText: /เติมยาครั้งที่/ });
  for (let i = 0; i < 6 && (await headers.count()); i++) {
    await headers.first().click({ position: { x: 15, y: 15 } });
    await page.waitForTimeout(1_000);
  }
}

// ---------- การเงิน: ยกเลิกใบแจ้งหนี้ (PHA-015) ----------

/** หน้าบัญชี → แท็บ ใบแจ้งหนี้ → ใบแรก → ยกเลิก → วิธีคืนเงิน เงินสด → ยืนยัน (ยอด 0) · คืนข้อความหน้าต่าง + status */
export async function cancelInvoice(page: Page, hn: string, vn: string): Promise<{ text: string; status?: number; error?: string }> {
  await page.goto(`/cortex/cashier/patients/${hn}/accounts/${vn}/charge-items`);
  await main(page).getByRole('tab', { name: /ใบแจ้งหนี้/ }).click({ timeout: 90_000 });
  const row = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: /INV\d+/ }).first();
  await expect(row).toBeVisible({ timeout: 60_000 });
  await row.getByRole('button', { name: /ดูใบแจ้งหนี้/ }).click();
  await page.waitForURL(/\/invoices\/INV/, { timeout: 60_000 });
  await page.waitForTimeout(3_000);
  await main(page).getByRole('button', { name: 'ยกเลิก', exact: true }).filter({ visible: true }).first().click();
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: /วิธีคืนเงิน|ยกเลิก/ }).last();
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1_500);
  const sel = dialog.locator('.ant-select').filter({ hasText: /เงินสด|เลือก/ }).last();
  if (await sel.isVisible().catch(() => false)) {
    await sel.click();
    await options(page).filter({ hasText: /^เงินสด$/ }).first().click().catch(() => undefined);
  }
  // ช่อง textarea ในหน้าต่าง = "เหตุผลที่เปลี่ยน EN" (ไม่ต้องกรอก) · ปุ่มยืนยัน = "ยกเลิกใบแจ้งหนี้ / คืนเงิน" (4 ธ.ค.)
  const text = norm(await dialog.innerText()).slice(0, 400);
  const ok = dialog.getByRole('button', { name: /ยกเลิกใบแจ้งหนี้|คืนเงิน|^(ยืนยัน|บันทึก|ตกลง)/ }).last();
  await markEvidence(expected(dialog.locator('.ant-modal-title, .ant-modal-header').first()), expected(ok));
  await snapEvidence(page, 'ก่อนกด — ยกเลิกใบแจ้งหนี้');
  const res = page.waitForResponse((r) => r.request().method() !== 'GET' && /patient-invoices|invoices/.test(r.url()) && /cancel|void/i.test(r.url() + (r.request().postData() ?? '')), { timeout: 60_000 }).catch(() => undefined);
  await ok.click();
  const sure = page.locator('.ant-popconfirm:visible, .ant-modal-confirm:visible').getByRole('button', { name: /^(ยืนยัน|ตกลง|OK)/ }).first();
  if (await sure.waitFor({ timeout: 3_000 }).then(() => true, () => false)) await sure.click();
  const r = await res;
  await page.waitForTimeout(4_000);
  if (!r) return { text, error: 'ไม่พบคำขอยกเลิกใบแจ้งหนี้' };
  return { text, status: r.status(), error: r.ok() ? undefined : norm(await r.text().catch(() => '')).slice(0, 200) };
}

/** Order สำหรับนัดหมาย: ค้นคำ → ตัวเลือกที่ขึ้น (ไม่เลือก) */
export async function searchApptOrder(page: Page, dialog: Locator, keyword: string): Promise<string[]> {
  const box = dialog.getByPlaceholder(/ค้นหา/).first();
  await box.click();
  await box.fill('');
  await page.keyboard.type(keyword, { delay: 40 });
  await page.waitForTimeout(4_000);
  return (await options(page).allInnerTexts()).map(norm);
}
