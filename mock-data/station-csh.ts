import type { Locator, Page } from '@playwright/test';
import { gotoCashierAccount } from '../helpers/functions/cashier';
import { waitForApi } from '../helpers/functions/er';
import { expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import type { GeneratedDoc } from '../helpers/functions/print-capture';
import type { BugDef } from './bizsim';
import { expect } from './fixtures';
import { norm } from './station-nur';

// ตัวช่วยหมวด CSH (การเงิน 12 ข้อ) ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 4 ธ.ค. 2026 · ผู้ป่วยสำรวจ HN 6905788)
// - หน้าบัญชี /cortex/cashier/patients/<HN>/accounts/<VN>/charge-items · แท็บ ตามสิทธิ [F1] รายการ [F2] กลุ่ม [F3] ใบแจ้งหนี้ [F4] ประวัติการชำระเงิน [F5] ใบลดหนี้ [F6] ใบเสร็จ [F7]
// - ตารางรายการ: ช่อง ต่อหน่วย / จำนวน เป็น input · สิทธิ = multi-select ต่อแถว (แก้แล้วกด บันทึก → account-charge-items/update-many 204)
// - ใบแจ้งหนี้ /invoices/<INV>/charge-items ปุ่ม พิมพ์ (documents/generate formTemplateId cashier_invoice — Prod 404 ReportNotFound "พิมพ์ไม่สำเร็จ") · ยกเลิก (= ยกเลิกใบแจ้งหนี้ / คืนเงิน) · จ่าย
// - ใบเสร็จ /invoices/<INV>/receipts/<REP>/details ปุ่ม ยกเลิกพร้อมใบแจ้งหนี้ / ยกเลิก (เหตุผล 5 แบบ + หมายเหตุ)
// - ยกเลิกใบเสร็จอย่างเดียว: ใบเสร็จ ยกเลิก แต่ใบแจ้งหนี้ยัง ชำระแล้ว (ยอดค้างไม่กลับ · ปุ่มจ่าย disabled)
// - ยกเลิกใบแจ้งหนี้ / คืนเงิน: POST patient-invoices/<INV>/cancel {refundMethod} → รายการกลับเป็น รอชำระ · ประวัติชำระมี วิธีคืนเงิน
// - คิวการเงิน /cortex/cashier/queue-list ปุ่ม สร้างคิว (HN + ประเภทคิว ชำระเงิน)
// - ย้ายค่าใช้จ่าย Admit /cortex/cashier/admit-charge-transfer-list

export const CSH_ISSUES = {
  invoicePrint: { title: 'หน้าใบแจ้งหนี้ กดพิมพ์แล้ว "พิมพ์ไม่สำเร็จ" (documents/generate 404 ReportNotFound cashier_invoice)', module: 'การเงิน / ใบแจ้งหนี้', type: 'Bug', priority: 'High' },
  operator: { title: 'หน้าการเงินไม่แสดงรายชื่อผู้ปฏิบัติงาน', module: 'การเงิน', type: 'Bug', priority: 'High' },
  receiptPage: { title: 'โหลดหน้าใบเสร็จไม่ได้แม้ชำระเงินแล้ว', module: 'การเงิน / ใบเสร็จ', type: 'Bug', priority: 'High' },
  medSupplyDup: { title: 'ยาถูกคิดค่าใช้จ่ายซ้ำ 2 รายการ (หมวด MEDSupply)', module: 'การเงิน / Chart item', type: 'Bug', priority: 'High' },
  noQueueNoDrug: { title: 'ไม่มียา / ไม่มี Order → ไม่เกิดคิวการเงิน', module: 'การเงิน / คิว', type: 'Bug', priority: 'High' },
  copayMismatch: { title: 'ยอดเครดิต / เบิกได้ ของยาหน้า CPOE กับหน้าการเงินไม่ตรงกัน', module: 'การเงิน / Co-pay', type: 'Bug', priority: 'High' },
  activityNoQueue: { title: 'สั่ง Order Activity อย่างเดียว ไม่เกิดคิวการเงิน', module: 'การเงิน / คิว', type: 'Bug', priority: 'High' },
  zeroActivity: { title: 'หัตถการราคา 0 บาทไม่แสดงที่หน้าการเงิน', module: 'การเงิน / หัตถการ', type: 'Bug', priority: 'High' },
  topSummary: { title: 'ยอดราคารวม / ยอดเครดิตด้านบน ไม่ตรงกับรายการในตาราง', module: 'การเงิน', type: 'Bug', priority: 'High' },
  receiptCancel: { title: 'ยกเลิกใบเสร็จแล้วยอดค้างชำระไม่กลับมา / ออกใบเสร็จใหม่ไม่ได้', module: 'การเงิน / ใบเสร็จ', type: 'Bug', priority: 'High' },
  cancelDialog: { title: 'หน้าต่างยกเลิกใบแจ้งหนี้ / คืนเงิน แสดงสถานะ "ไม่ทราบสถานะ" และผู้ดำเนินการเป็น uuid', module: 'การเงิน / คืนเงิน', type: 'Bug', priority: 'Low' },
  refundDoc: { title: 'คืนเงินแล้วไม่มีเอกสารคืนเงินให้พิมพ์', module: 'การเงิน / คืนเงิน', type: 'Bug', priority: 'Medium' },
  refillAll: { title: 'ค่ายา Refill ถูกเรียกเก็บทั้งแผน ไม่ใช่เฉพาะงวดที่จ่าย', module: 'การเงิน / Refill', type: 'Bug', priority: 'High' },
  futureCharged: { title: 'หัตถการที่สั่งล่วงหน้าถูกเรียกเก็บในวันที่สั่ง', module: 'การเงิน / หัตถการ', type: 'Bug', priority: 'High' },
  multiClinic: { title: 'Chart item ไม่รวมค่าใช้จ่ายจากทุกคลินิก', module: 'การเงิน', type: 'Bug', priority: 'High' },
  cancelledCharged: { title: 'Order ที่ยกเลิก / แก้จำนวน ยังถูกเรียกเก็บตามเดิม', module: 'การเงิน', type: 'Bug', priority: 'High' },
  statDouble: { title: 'ค่ายา Stat ที่ชำระแล้วถูกเรียกเก็บซ้ำ', module: 'การเงิน / Stat', type: 'Bug', priority: 'High' },
  admitMove: { title: 'ย้ายค่าใช้จ่ายจาก OPD ไป IPD ไม่สำเร็จ / เรียกเก็บซ้ำ', module: 'การเงิน / Admit', type: 'Bug', priority: 'High' },
  admitCoverage: { title: 'สร้าง AN แล้วสิทธิเป็นเงินสดเบิกได้ ไม่ตรงกับสิทธิ UC ของ OPD (SBH-4666)', module: 'Admission Center', type: 'Bug', priority: 'Low' },
  cancelledVisitQueue: { title: 'Visit ที่ยกเลิก / ไม่ได้ตรวจ ยังอยู่ในคิวการเงินหรือมีค่าใช้จ่ายค้าง', module: 'การเงิน / คิว', type: 'Bug', priority: 'Medium' },
} satisfies Record<string, BugDef>;

const main = (page: Page) => page.getByRole('main');
export const options = (page: Page): Locator => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const money = (s: string) => Number((s || '0').replace(/,/g, '')) || 0;

export interface ChargeRow {
  name: string;
  code: string;
  unit: number;
  qty: number;
  total: number;
  credit: number;
  claim: number;
  nonClaim: number;
  discount: number;
  due: number;
  status: string;
  coverage: string;
  operator: string;
  created: string;
  row: Locator;
}

/** ตารางรายการ (แท็บ รายการ [F2]) ของหน้าบัญชี — อ่านทีละแถว (ข้ามแถวหัว Encounter) */
export async function chargeRows(page: Page): Promise<{ rows: ChargeRow[]; encounters: string[]; table: Locator }> {
  const table = main(page).getByRole('table').filter({ hasText: 'รหัส - ชื่อ' }).last();
  await expect(table).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  const trs = table.locator('tbody tr');
  const rows: ChargeRow[] = [];
  const encounters: string[] = [];
  for (let i = 0; i < (await trs.count()); i++) {
    const tr = trs.nth(i);
    const cells = (await tr.locator('td').allInnerTexts()).map(norm);
    if (cells.length < 14 || cells[1] === 'รหัส - ชื่อ') continue;
    if (/^Encounter /.test(cells[1])) {
      encounters.push(cells[1]);
      continue;
    }
    const inputs = await tr.locator('td input.ant-input-number-input, td input.ant-input').evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value));
    const coverage = norm((await tr.locator('td').nth(11).innerText()) || '');
    rows.push({
      name: cells[1],
      code: cells[1].match(/^([A-Z]{3}\d+)/)?.[1] ?? '',
      unit: money(cells[2] || inputs[0] || ''),
      qty: money(cells[3] || inputs[1] || ''),
      total: money(cells[4]),
      credit: money(cells[5]),
      claim: money(cells[6]),
      nonClaim: money(cells[7]),
      discount: money(cells[8]),
      due: money(cells[9]),
      status: cells[10],
      coverage,
      operator: cells[13],
      created: cells[14] ?? '',
      row: tr,
    });
  }
  return { rows, encounters, table };
}

export interface TopSummary { total: number; credit: number; claim: number; nonClaim: number; discount: number; due: number; text: string; box: Locator }

/** แถบสรุปด้านบน (ราคารวม … ที่ต้องชำระ) */
export async function topSummary(page: Page): Promise<TopSummary> {
  const box = main(page).getByText('ราคารวม', { exact: true }).first().locator('xpath=ancestor::*[contains(normalize-space(.),"ที่ต้องชำระ")][1]');
  const text = norm(await box.innerText());
  const n = (label: string) => money(text.match(new RegExp(`${label}\\s*([\\d,.]+)`))?.[1] ?? '0');
  return { total: n('ราคารวม'), credit: n('ยอดเครดิต'), claim: n('เบิกได้รวม'), nonClaim: n('เบิกไม่ได้รวม'), discount: n('ส่วนลดรวม'), due: n('ที่ต้องชำระ'), text, box };
}

/** เปิดหน้าบัญชี + แท็บ รายการ [F2] (โหลดใหม่ให้ยอดด้านบนตรงล่าสุด) */
export async function openAccount(page: Page, hn: string, vn: string) {
  await gotoCashierAccount(page, hn, vn);
  await page.waitForTimeout(5_000);
  await main(page).getByRole('tab', { name: 'รายการ [F2]' }).click().catch(() => undefined);
  await page.waitForTimeout(2_000);
}

/** ตรวจว่ายอดด้านบนเท่ากับผลรวมของตาราง (SBH-4229) */
export function sumRows(rows: ChargeRow[]) {
  const s = (k: keyof ChargeRow) => Math.round(rows.reduce((a, r) => a + (r[k] as number), 0) * 100) / 100;
  return { total: s('total'), credit: s('credit'), claim: s('claim'), nonClaim: s('nonClaim'), discount: s('discount'), due: s('due') };
}

/** แถวสิทธิของรายการ → เอาทุกสิทธิออก (ไม่ใช้สิทธิ = เบิกไม่ได้ / ผู้ป่วยชำระเอง) → บันทึก */
export async function setRowSelfPay(page: Page, code: string): Promise<{ status: number; row: Locator; select: Locator }> {
  const row = main(page).getByRole('row').filter({ hasText: code }).first();
  const select = row.locator('.ant-select').last();
  for (let i = 0; i < 4; i++) {
    const tags = select.locator('.ant-select-selection-item-remove');
    if (!(await tags.count())) break;
    await tags.first().click();
    await page.waitForTimeout(600);
  }
  await page.keyboard.press('Escape');
  await markEvidence(expected(select, 'สิทธิของแถว'));
  await snapEvidence(page, `ก่อนกด — บันทึก (${code} ไม่ใช้สิทธิ)`);
  const saved = waitForApi(page, 'POST', '/cortex-api/account-charge-items/update-many', 30_000);
  await main(page).getByRole('button', { name: 'บันทึก', exact: true }).last().click();
  const res = await saved;
  await page.waitForTimeout(3_000);
  return { status: res.status(), row, select };
}

/** ใบแจ้งหนี้ → ปุ่ม พิมพ์ → ผลจาก documents/generate + แจ้งเตือน */
export async function printInvoice(page: Page, hn: string, vn: string, inv: string, docs: { docs: GeneratedDoc[] }): Promise<{ doc?: GeneratedDoc; notice: string; button: Locator; noticeBox: Locator }> {
  await page.goto(`/cortex/cashier/patients/${hn}/accounts/${vn}/invoices/${inv}/charge-items`);
  const button = main(page).locator('button').filter({ hasText: /^\s*พิมพ์\s*$/ }).first();
  await expect(button).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  const n0 = docs.docs.length;
  await button.click();
  const noticeBox = page.locator('.ant-notification-notice, .ant-message-notice').first();
  await expect.poll(async () => docs.docs.length > n0 || (await noticeBox.isVisible()), { timeout: 30_000 }).toBe(true);
  await page.waitForTimeout(1_500);
  const notice = norm((await page.locator('.ant-notification-notice, .ant-message-notice').allInnerTexts()).join(' | '));
  return { doc: docs.docs.slice(n0).find((d) => /documents\/generate|reports\/generate|\/pdf$/.test(d.api)), notice, button, noticeBox };
}

/** แท็บ ใบเสร็จ [F7] ของบัญชี → แถว */
export async function receiptRows(page: Page, hn: string, vn: string): Promise<{ rows: string[]; table: Locator }> {
  await page.goto(`/cortex/cashier/patients/${hn}/accounts/${vn}/receipts`);
  const table = main(page).getByRole('table').filter({ hasText: 'เลขที่ใบเสร็จ' }).last();
  await expect(table).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  const rows = (await table.locator('tbody tr').allInnerTexts()).map(norm).filter((t) => /REP\d+/.test(t));
  return { rows, table };
}

/** เปิดหน้ารายละเอียดใบเสร็จ (ปุ่ม ดูใบเสร็จ ในแถว) → ข้อความหัว */
export async function openReceipt(page: Page, hn: string, vn: string, rep: string): Promise<{ ok: boolean; header: string; head: Locator; url: string }> {
  const { table } = await receiptRows(page, hn, vn);
  await table.getByRole('row').filter({ hasText: rep }).first().getByRole('button', { name: 'ดูใบเสร็จ' }).click();
  // หัวหน้า: "เลขที่ใบเสร็จ REP… เล่มที่/เลขที่ - สถานะ … สร้างเมื่อ … สร้างโดย …" (ป้ายกับค่าเป็นคนละ element)
  const label = main(page).getByText('เลขที่ใบเสร็จ', { exact: true }).first();
  const ok = await label.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false);
  await page.waitForTimeout(2_000);
  const head = label.locator('xpath=ancestor::*[contains(normalize-space(.),"สร้างโดย")][1]');
  const header = ok ? norm(await head.innerText()) : '';
  return { ok: ok && header.includes(rep), header, head, url: page.url() };
}

/** หน้ารายละเอียดใบเสร็จ → ปุ่ม ยกเลิก / ยกเลิกพร้อมใบแจ้งหนี้ → เหตุผล + หมายเหตุ → ยืนยัน */
export async function cancelReceipt(page: Page, mode: 'receipt' | 'withInvoice', reason: RegExp, remark: string): Promise<{ dialogText: string; reasons: string[] }> {
  await main(page).locator('button').filter({ hasText: mode === 'receipt' ? /^\s*ยกเลิก\s*$/ : /^\s*ยกเลิกพร้อมใบแจ้งหนี้\s*$/ }).first().click();
  const dialog = page.locator('.ant-modal:visible').last();
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await dialog.locator('.ant-select').first().click();
  const reasons = (await options(page).allInnerTexts()).map(norm);
  await options(page).filter({ hasText: reason }).first().click();
  await dialog.locator('textarea').first().fill(remark);
  const dialogText = norm(await dialog.innerText());
  await markEvidence(expected(dialog, 'เหตุผลการยกเลิก'));
  await snapEvidence(page, 'ก่อนกด — ยืนยันยกเลิกใบเสร็จ');
  await dialog.getByRole('button', { name: 'ยืนยัน' }).click();
  await expect(dialog).toBeHidden({ timeout: 30_000 });
  await page.waitForTimeout(4_000);
  return { dialogText, reasons };
}

/** หน้าใบแจ้งหนี้ → ปุ่ม ยกเลิก → หน้าต่าง "ยกเลิก" (วิธีคืนเงิน) → ยกเลิกใบแจ้งหนี้ / คืนเงิน */
export async function cancelInvoiceRefund(page: Page, hn: string, vn: string, inv: string): Promise<{ before: string; after: string; status: number; body: string; dialog: Locator }> {
  await page.goto(`/cortex/cashier/patients/${hn}/accounts/${vn}/invoices/${inv}/charge-items`);
  const cancel = main(page).locator('button').filter({ hasText: /^\s*ยกเลิก\s*$/ }).first();
  await expect(cancel).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  await cancel.click();
  const dialog = page.locator('.ant-modal:visible').last();
  await expect(dialog.getByText('วิธีคืนเงิน')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
  const before = norm(await dialog.innerText());
  await markEvidence(expected(dialog.getByText('วิธีคืนเงิน').locator('xpath=following::*[contains(@class,"ant-select")][1]'), 'วิธีคืนเงิน'));
  await snapEvidence(page, 'ก่อนกด — ยกเลิกใบแจ้งหนี้ / คืนเงิน');
  const res = waitForApi(page, 'POST', `/cortex-api/patient-invoices/${inv}/cancel`, 60_000);
  await dialog.getByRole('button', { name: 'ยกเลิกใบแจ้งหนี้ / คืนเงิน' }).click();
  const r = await res;
  await page.waitForTimeout(4_000);
  const after = norm(await dialog.innerText().catch(() => ''));
  return { before, after, status: r.status(), body: (await r.text().catch(() => '')).slice(0, 200), dialog };
}

/** แท็บ ประวัติการชำระเงิน ของใบแจ้งหนี้ → แถว */
export async function paymentHistory(page: Page, hn: string, vn: string, inv: string): Promise<{ rows: string[]; table: Locator }> {
  await page.goto(`/cortex/cashier/patients/${hn}/accounts/${vn}/invoices/${inv}/charge-items`);
  await main(page).getByRole('tab', { name: /ประวัติการชำระเงิน/ }).click({ timeout: 60_000 });
  const table = main(page).getByRole('table').filter({ hasText: 'วิธีการชำระ' }).last();
  await expect(table).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  return { rows: (await table.locator('tbody tr').allInnerTexts()).map(norm).filter((t) => /INV\d+/.test(t)), table };
}

/** แท็บ ใบแจ้งหนี้ [F4] ของบัญชี → แถว */
export async function invoiceRows(page: Page, hn: string, vn: string): Promise<{ rows: string[]; table: Locator }> {
  await openAccount(page, hn, vn);
  await main(page).getByRole('tab', { name: 'ใบแจ้งหนี้ [F4]' }).click();
  const table = main(page).getByRole('table').filter({ hasText: 'เลขที่ใบแจ้งหนี้' }).last();
  await expect(table).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  return { rows: (await table.locator('tbody tr').allInnerTexts()).map(norm).filter((t) => /INV\d+/.test(t)), table };
}

/** หน้าคิวการเงิน แท็บ รอรับบริการ → แถวของ HN (ไม่ markEvidence) */
export async function cashierQueueRow(page: Page, hn: string, timeout = 20_000): Promise<{ row?: Locator; text: string; table: Locator }> {
  await page.goto('/cortex/cashier/queue-list');
  await expect(main(page).getByRole('tab', { name: 'รอรับบริการ' })).toBeVisible({ timeout: 90_000 });
  const table = main(page).getByRole('table').first();
  const row = main(page).getByRole('row').filter({ hasText: hn }).first();
  const found = await row.waitFor({ timeout }).then(() => true, () => false);
  return { row: found ? row : undefined, text: found ? norm(await row.innerText()) : '', table };
}

/** หน้าคิวการเงิน → สร้างคิว (HN + ประเภทคิว ชำระเงิน) */
export async function createCashierQueue(page: Page, hn: string): Promise<{ text: string; row?: Locator; notice: string }> {
  await page.goto('/cortex/cashier/queue-list');
  await main(page).getByRole('button', { name: 'สร้างคิว' }).click({ timeout: 90_000 });
  const dialog = page.locator('.ant-modal:visible').last();
  await expect(dialog.getByText('สร้างคิวการเงิน')).toBeVisible({ timeout: 20_000 });
  await dialog.locator('input').first().fill(hn);
  await dialog.locator('.ant-select').first().click();
  await options(page).filter({ hasText: 'ชำระเงิน' }).first().click();
  await markEvidence(expected(dialog, 'สร้างคิวการเงิน'));
  await snapEvidence(page, 'ก่อนกด — สร้างคิวการเงิน');
  await dialog.getByRole('button', { name: 'สร้างคิว' }).click();
  await page.waitForTimeout(3_000);
  const notice = norm((await page.locator('.ant-notification-notice, .ant-message-notice').allInnerTexts()).join(' | '));
  await expect(dialog).toBeHidden({ timeout: 20_000 }).catch(() => undefined);
  const q = await cashierQueueRow(page, hn);
  return { text: q.text, row: q.row, notice };
}

/** หน้ารายการรอย้ายค่าใช้จ่ายผู้ป่วย Admit → แถวของ VN */
export async function admitTransferRow(page: Page, vn: string): Promise<{ row?: Locator; text: string; table: Locator }> {
  await page.goto('/cortex/cashier/admit-charge-transfer-list');
  const table = main(page).getByRole('table').first();
  await expect(table).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(3_000);
  const row = main(page).getByRole('row').filter({ hasText: vn }).first();
  const found = await row.waitFor({ timeout: 20_000 }).then(() => true, () => false);
  return { row: found ? row : undefined, text: found ? norm(await row.innerText()) : '', table };
}

// ── แก้ไข / ยกเลิก Order ที่ส่งแล้ว (ลอกจาก Station-OPD-ORD ORD-016 · ใช้กับ CSH-008) ──
export const cartRow = (page: Page, code: string): Locator => main(page).getByRole('row').filter({ hasText: `[${code}]` }).first();

/** ยกเลิก Order ที่ส่งแล้ว (ปุ่ม ยกเลิก ในแถว → ยืนยัน) → คืน true ถ้าแถวหาย (ต้องส่งคำสั่งอีกครั้งเอง) */
export async function cancelSentOrder(page: Page, code: string): Promise<boolean> {
  const row = cartRow(page, code);
  if (!(await row.isVisible().catch(() => false))) return true;
  const button = row.getByRole('button', { name: 'ยกเลิก' });
  const pop = page.locator('.ant-popover:visible, .ant-popconfirm:visible, .ant-modal:visible').last();
  // เมนูขวา (flyout) ค้างทับคอลัมน์ปุ่ม → ป๊อปยืนยันไม่ขึ้น (CSH-008 4 ธ.ค.) → ปิดเมนู เลื่อนเมาส์ออก แล้วกดซ้ำจนป๊อปขึ้น
  await expect(async () => {
    await page.keyboard.press('Escape');
    await page.mouse.move(300, 700);
    await page.waitForTimeout(1_000);
    await button.scrollIntoViewIfNeeded().catch(() => undefined);
    await button.evaluate((el) => (el as HTMLElement).click());
    await expect(pop).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 40_000 });
  await pop.getByRole('button', { name: /ยืนยัน/ }).first().click();
  return row.waitFor({ state: 'hidden', timeout: 20_000 }).then(() => true, () => false);
}

/** แก้จำนวนยาของแถวที่ส่งแล้ว (ปุ่ม แก้ไข → จำนวนที่จ่าย → บันทึก) → ข้อความแถว */
export async function editSentDrugQty(page: Page, code: string, qty: string): Promise<string> {
  const button = cartRow(page, code).getByRole('button', { name: 'แก้ไข' });
  await page.keyboard.press('Escape');
  await page.mouse.move(300, 700);
  await page.waitForTimeout(1_000);
  await button.evaluate((el) => (el as HTMLElement).click());
  await page.mouse.move(400, 600);
  const qtyBox = main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
  await expect(qtyBox).toBeVisible({ timeout: 30_000 });
  await expect(qtyBox).not.toHaveValue('', { timeout: 20_000 }).catch(() => undefined);
  await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(3_000);
  await main(page).getByText('ประเภทการใช้', { exact: true }).click().catch(() => undefined);
  await qtyBox.fill(qty);
  await page.waitForTimeout(800);
  const save = main(page).locator('button').filter({ hasText: /^\s*บันทึก\s*$/ }).filter({ visible: true }).first();
  await markEvidence(expected(qtyBox), expected(save));
  await snapEvidence(page, `ก่อนกด — บันทึกแก้ไข ${code} จำนวน ${qty}`);
  await save.click();
  await page.waitForTimeout(5_000);
  return norm(await cartRow(page, code).innerText());
}

// ── ย้ายค่าใช้จ่าย OPD → AN (CSH-012 · สำรวจ 4 ธ.ค.: หน้าบัญชี OPD เลือก checkbox แถว → ปุ่ม "ย้ายรายการ" โผล่) ──
/** เลือกทุกแถวในหน้าบัญชี (checkbox หัวตาราง) → ย้ายรายการ → เลือก AN ปลายทาง (ถ้ามีช่อง) → ยืนยัน */
export async function transferChargesToAn(page: Page, an: string): Promise<{ dialogText: string; dialog: Locator; status: number; body: string; toast: string }> {
  const table = main(page).getByRole('table').filter({ hasText: 'รหัส - ชื่อ' }).last();
  const all = table.locator('thead input[type=checkbox]').first();
  await all.check({ force: true });
  await page.waitForTimeout(1_500);
  await main(page).getByRole('button', { name: 'ย้ายรายการ' }).click();
  const dialog = page.locator('.ant-modal:visible, .ant-drawer:visible, .ant-popover:visible').last();
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2_000);
  let dialogText = norm(await dialog.innerText());
  // ช่องเลือกปลายทาง (ถ้ามี) → เลือกตัวเลือกที่มี AN
  const select = dialog.locator('.ant-select').first();
  if (an && (await select.isVisible().catch(() => false)) && !dialogText.includes(an)) {
    await select.click();
    const opt = options(page).filter({ hasText: an }).first();
    if (await opt.isVisible({ timeout: 8_000 }).catch(() => false)) await opt.click();
    else await options(page).first().click().catch(() => undefined);
    await page.waitForTimeout(1_000);
    dialogText = norm(await dialog.innerText());
  }
  await snapEvidence(page, `หน้าต่างย้ายรายการ (AN ${an})`);
  const resp = page.waitForResponse((r) => r.request().method() !== 'GET' && /cashier|account|charge|transfer/i.test(r.url()), { timeout: 40_000 }).catch(() => null);
  const ok = dialog.getByRole('button', { name: /ยืนยัน|ย้าย|ตกลง|บันทึก/ }).last();
  await ok.click();
  const r = await resp;
  const toast = await page.locator('.ant-message-notice, .ant-notification-notice').last().innerText({ timeout: 8_000 }).catch(() => '');
  await page.waitForTimeout(3_000);
  return { dialogText, dialog, status: r?.status() ?? 0, body: r ? (await r.text().catch(() => '')).slice(0, 400) : '', toast: norm(toast) };
}
