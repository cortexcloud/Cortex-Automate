import type { Locator, Page } from '@playwright/test';
import { expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { pdfPages, unzipFiles } from '../helpers/functions/print-capture';
import type { BugDef } from './bizsim';
import { gotoImagingWorklist } from './bizsim-opd';
import { expect } from './fixtures';
import { norm } from './station-nur';
import { options } from './station-reg';

// ตัวช่วยหมวด IMG (ห้องรังสี) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 3 ธ.ค. 2026 (R277-7)
// สำรวจ 3 ธ.ค. 2026 (ผู้ป่วยสำรวจ HN 6905720 · ตัวสำรวจ mock-data/img-explore.spec.ts · index-CwQvjSMZ.js):
// - ห้องรังสีที่เลือกได้: "ห้องหัตถการ" / "ห้องรังสีและฟลูออโรสโคปี (mock)" + ช่องบริการ "2" · แท็บ คำขอนัดหมาย / นัดหมาย / รอ Check-in (INITIATED) / รอถ่ายภาพ (IN_PROGRESS) /
//   กำลังถ่ายภาพ (PERFORMING) / รออ่านผล (PERFORMED) / เสร็จสิ้น (REPORTED) / พักไว้ / ยกเลิก
// - ปุ่มในแถว: รอ Check-in = เช็คอิน / ปฏิเสธ / พักไว้ / แก้ไข · รอถ่ายภาพ = พิมพ์บัตรคิว / เริ่มถ่ายภาพ · กำลังถ่ายภาพ = ถ่ายภาพแล้ว · ไม่มีปุ่ม Run IMG / ส่ง RIS (ผลมีลิงก์ "ดูใน PACS")
// - เช็คอิน = หน้าต่างเลือกประเภทคิว "รังสี" → imaging-tasks/status + พิมพ์บัตรคิวเอง (queues/print-slips → thermal A5) · บัตรคิวมีคำว่า null หลายช่อง
// - หน้ารายละเอียดรังสี: ปุ่ม "พิมพ์เอกสาร" = รายการรายงาน · หนังสือยินยอม CT / MRI ขึ้นเป็นรายการเมื่อมีรายงานรหัส CONSENT_CT_MRI (Prod ไม่มี → "ไม่มีเอกสารที่พิมพ์ได้")
// - รายงานผลตรวจทางรังสี: Findings (tiptap) + Impression + Comment → บันทึก = POST imaging-results สถานะ Final ทันที (ไม่มีขั้น Prelim / Authorize แยก)
// - แบบฟอร์ม Imaging ตอนส่งคำสั่ง: imaging-categories ทุกหมวด orderFormId = null → ไม่มีหน้าต่าง
// - CT RQ005 (CT Brain without contrast) กด เพิ่มลงตะกร้า แล้วเงียบ (ไม่ยิง UpsertOpdOrder) · IMG0000559 CT Chest without contrast เพิ่มได้

export const IMG_ISSUES = {
  queueSlipNull: { title: 'บัตรคิวรังสีที่พิมพ์ตอนเช็คอินแสดง null แทนเลขคิว / ข้อมูลหลายช่อง และข้อความแนะนำเป็นของห้องตรวจ', module: 'ห้องรังสี / บัตรคิว', type: 'Bug', priority: 'Medium' },
  noRis: { title: 'ห้องรังสีไม่มีปุ่ม Run IMG / ส่งไปยัง RIS', module: 'ห้องรังสี / RIS', type: 'Config', priority: 'High' },
  noImagingForm: { title: 'สั่งรังสีแล้วไม่มีหน้าต่างแบบฟอร์ม Imaging - X-Ray (ยังไม่ตั้งค่าแบบฟอร์มให้หมวดรังสี)', module: 'CPOE / แบบฟอร์ม Imaging', type: 'Config', priority: 'Medium' },
  noConsent: { title: 'พิมพ์หนังสือยินยอม CT / MRI ไม่ได้ — ปุ่มพิมพ์เอกสารขึ้น "ไม่มีเอกสารที่พิมพ์ได้" (ยังไม่ตั้งค่าเอกสาร CONSENT_CT_MRI)', module: 'ห้องรังสี / หนังสือยินยอม', type: 'Config', priority: 'High' },
  serviceNameMissing: { title: 'เปิด Visit ด้วยบริการรังสี หน้าแก้ไข Visit ไม่แสดงข้อความรังสีในรายการ (SBH-4553)', module: 'เวชระเบียน / แก้ไข Visit', type: 'Bug', priority: 'Medium' },
  confirmBeforeVisit: { title: 'ยืนยันนัดหมายห้องตรวจรังสีก่อนเปิด Visit แล้ว หลังเปิด Visit ไม่เกิดงานรอ Check-in (SBH-4566 ข้อ 2)', module: 'ห้องรังสี / นัดหมาย', type: 'Bug', priority: 'High' },
  impressionHidden: { title: 'Imaging result ของแพทย์แสดง Findings แต่ไม่แสดง Impression (คำถามเดิม IMG-008)', module: 'EMR / Imaging result', type: 'Improvement', priority: 'Low' },
  resultByEmpty: { title: 'Imaging result: Result by / Prelim by ว่าง ("-") หลังรังสีแพทย์บันทึกผล', module: 'EMR / Imaging result', type: 'Bug', priority: 'Medium' },
  ctAddSilent: { title: 'สั่ง CT RQ005 กด เพิ่มลงตะกร้า แล้วไม่เกิดอะไร ไม่มีข้อความแจ้ง', module: 'CPOE / รังสี', type: 'Bug', priority: 'Medium' },
  cpoeCancelFail: { title: 'แพทย์ยกเลิกรายการรังสีที่ยังไม่เช็คอินใน CPOE ไม่ได้ ขึ้น คำขอไม่ถูกต้อง', module: 'CPOE / รังสี', type: 'Bug', priority: 'Medium' },
} satisfies Record<string, BugDef>;

export const XRAY = { code: 'IMG0000012', name: 'CHEST (41003) (1 Exp.)', short: 'CHEST (41003)' };
export const CT = { code: 'IMG0000559', name: 'CT Chest without contrast', short: 'CT Chest without contrast' };

/** แถวงานรังสีของ HN (+ ชื่อรายการ) ในแท็บปัจจุบัน */
export const imgRow = (page: Page, hn: string, item: string): Locator =>
  page.getByRole('main').locator('tr').filter({ hasText: hn }).filter({ hasText: item }).first();

/** ตัวนับของแต่ละแท็บ เช่น { 'รอ Check-in': 1 } */
export async function imgTabCounts(page: Page): Promise<Record<string, number>> {
  const tabs = await page.getByRole('main').getByRole('tab').allInnerTexts();
  return Object.fromEntries(tabs.map((t) => { const m = t.trim().match(/^(.*?)\s*(\d+)$/s); return [norm(m?.[1] ?? t), Number(m?.[2] ?? 0)]; }));
}

/** เปิด Worklist ห้องรังสีแท็บ `tab` กรอง HN แล้วรอแถวของรายการ (ไม่เจอ = undefined) */
export async function openImgTab(page: Page, hn: string, tab: string, item: string, timeout = 20_000): Promise<Locator | undefined> {
  await gotoImagingWorklist(page, hn, tab);
  await page.waitForTimeout(3_000);
  // แท็บ คำขอนัดหมาย / นัดหมาย: ช่อง หมวดหมู่รังสี / รายการตรวจ ว่าง (Prod 3 ธ.ค. 2026) → จับแถวด้วย HN อย่างเดียว
  const row = /^appointment/.test(tab) ? page.getByRole('main').locator('tbody tr').filter({ hasText: hn }).first() : imgRow(page, hn, item);
  return (await row.waitFor({ timeout }).then(() => true, () => false)) ? row : undefined;
}

/** หาว่างานรังสีของรายการอยู่แท็บไหน — แท็บงานก่อน แท็บนัด (จับด้วย HN) ท้ายสุด: ยืนยันนัดแล้วแถวนัดยังอยู่ "นัดหมาย" คู่กับงานใน "รอ Check-in" */
export async function whereIsImgTask(page: Page, hn: string, item: string): Promise<{ tab: string; counts: Record<string, number> }> {
  await gotoImagingWorklist(page, hn, 'INITIATED');
  await page.waitForTimeout(4_000);
  const counts = await imgTabCounts(page);
  for (const [code, name] of [['INITIATED', 'รอ Check-in'], ['IN_PROGRESS', 'รอถ่ายภาพ'], ['PERFORMING', 'กำลังถ่ายภาพ'], ['PERFORMED', 'รออ่านผล'], ['REPORTED', 'เสร็จสิ้น'], ['CANCELLED', 'ยกเลิก'], ['appointment-request', 'คำขอนัดหมาย'], ['appointment', 'นัดหมาย']]) {
    if (!counts[name]) continue;
    if (await openImgTab(page, hn, code, item, 8_000)) return { tab: name, counts };
  }
  return { tab: '-', counts };
}

export interface ImgCheckIn { status: string; queue: string; slipText: string; slipPdf?: Buffer; dialogText: string }

/** แท็บ รอ Check-in → เช็คอิน → ประเภทคิว รังสี → ยืนยัน → คิว + บัตรคิวที่แอปพิมพ์เอง */
export async function checkInImg(page: Page, hn: string, item: string): Promise<ImgCheckIn> {
  const row = await openImgTab(page, hn, 'INITIATED', item, 60_000);
  if (!row) throw new Error(`ไม่พบงานรังสี ${item} ของ HN ${hn} ในแท็บ รอ Check-in`);
  await markEvidence(expected(row.getByRole('button', { name: 'เช็คอิน' })));
  await snapEvidence(page, `ก่อนกด — เช็คอิน ${item}`);
  await row.getByRole('button', { name: 'เช็คอิน' }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'เช็คอิน' }).last();
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  const confirm = dialog.getByRole('button', { name: /^ยืนยัน$/ });
  await expect(async () => {
    if (await confirm.isDisabled()) await dialog.locator('label.ant-radio-wrapper, [class*="queue-option"]').first().click({ force: true });
    await expect(confirm).toBeEnabled({ timeout: 3_000 });
  }).toPass({ timeout: 60_000 });
  const dialogText = norm(await dialog.innerText());
  await markEvidence(expected(dialog));
  await snapEvidence(page, 'หน้าต่างเช็คอิน — ประเภทคิว รังสี');
  const status = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/imaging-tasks/status'), { timeout: 60_000 });
  const slip = page.waitForResponse((r) => r.request().method() === 'POST' && /\/queues\/print/.test(r.url()), { timeout: 40_000 }).catch(() => undefined);
  await confirm.click();
  const res = await status;
  const body = (await res.json().catch(() => ({}))) as { latestStatusCode?: string; queue?: { qDisplay?: string } };
  expect(res.ok(), `เช็คอินห้องรังสี ${res.status()}`).toBeTruthy();
  const s = await slip;
  let slipText = '';
  let slipPdf: Buffer | undefined;
  if (s) {
    const files = unzipFiles(await s.body());
    slipPdf = files[0]?.data;
    if (slipPdf) slipText = norm((await pdfPages(slipPdf)).join(' '));
  }
  return { status: body.latestStatusCode ?? '', queue: body.queue?.qDisplay ?? '', slipText, slipPdf, dialogText };
}

/** ปุ่มในแถวที่เปลี่ยนสถานะ (เริ่มถ่ายภาพ / ถ่ายภาพแล้ว) → latestStatusCode */
export async function imgAction(page: Page, hn: string, tab: string, item: string, button: string): Promise<{ status: string; row: Locator }> {
  const row = await openImgTab(page, hn, tab, item, 60_000);
  if (!row) throw new Error(`ไม่พบงานรังสี ${item} ในแท็บ ${tab}`);
  const btn = row.getByRole('button', { name: button });
  await markEvidence(expected(btn));
  await snapEvidence(page, `ก่อนกด — ${button}`);
  const done = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/imaging-tasks/status'), { timeout: 60_000 });
  await btn.click();
  const res = await done;
  expect(res.ok(), `ห้องรังสี ${button} ${res.status()}`).toBeTruthy();
  return { status: ((await res.json()) as { latestStatusCode?: string }).latestStatusCode ?? '', row };
}

/** คลิกชื่อรายการในแถว → หน้ารายละเอียดรังสี */
export async function openImgDetail(page: Page, hn: string, tab: string, item: string): Promise<Locator> {
  const row = await openImgTab(page, hn, tab, item, 60_000);
  if (!row) throw new Error(`ไม่พบงานรังสี ${item} ในแท็บ ${tab}`);
  await row.getByText(item).first().click();
  await page.waitForURL(/views=imagingDetail/, { timeout: 90_000 });
  const main = page.getByRole('main');
  await expect(main.getByText('รายงานผลตรวจทางรังสี', { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(4_000);
  return main;
}

/** หน้ารายละเอียดรังสี → ปุ่ม "พิมพ์เอกสาร" → รายการเอกสาร (ข้อความในเมนู) */
export async function printDocumentMenu(page: Page): Promise<{ text: string; menu: Locator; button: Locator }> {
  const button = page.getByRole('main').getByRole('button', { name: 'พิมพ์เอกสาร' }).first();
  await button.click();
  await page.waitForTimeout(4_000);
  const menu = page.locator('.ant-dropdown:visible, .ant-popover:visible').filter({ hasNotText: 'การรักษาปัจจุบัน' }).filter({ hasNotText: 'การรับบริการ' }).last();
  const text = (await menu.count()) ? norm(await menu.innerText()) : '';
  return { text, menu, button };
}

export const reportSection = (page: Page): Locator =>
  page.getByRole('main').getByText('รายงานผลตรวจทางรังสี', { exact: true }).first().locator('xpath=ancestor::div[3]');

/** รายงานผลตรวจทางรังสี: Findings + Impression → บันทึก → POST imaging-results */
export async function saveImgResult(page: Page, findings: string, impression: string): Promise<{ status: number; body: string; report: Locator }> {
  const report = reportSection(page);
  const editor = report.locator('[contenteditable=true]').first();
  await expect(editor).toBeVisible({ timeout: 60_000 });
  await editor.click();
  await page.keyboard.type(findings);
  await report.locator('textarea[id$="overallImpression"]').fill(impression);
  await markEvidence(expected(editor), expected(report.locator('textarea[id$="overallImpression"]')), expected(report.getByRole('button', { name: 'บันทึก' }).last()));
  await snapEvidence(page, 'ก่อนกด — บันทึกผลรังสี');
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/imaging-results/.test(r.url()), { timeout: 60_000 });
  await report.getByRole('button', { name: 'บันทึก' }).last().click();
  const res = await saved;
  return { status: res.status(), body: (await res.text().catch(() => '')).slice(0, 300), report };
}

/** EMR เมนูซ้าย Imaging result → คลิกรายการ → ข้อความแผงผล */
export async function openImgResult(page: Page, v: { hn: string; en: string; vn: string }, item: string): Promise<{ text: string; panel: Locator; listText: string }> {
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2`);
  await expect(page.getByRole('menuitem', { name: /Imaging result$/ })).toBeAttached({ timeout: 120_000 });
  await page.waitForTimeout(5_000);
  await page.getByRole('menuitem', { name: /Imaging result$/ }).dispatchEvent('click');
  await page.mouse.move(900, 600);
  const entry = main.getByText(new RegExp(`\\w+: ${item.replace(/[()]/g, '.')}`)).filter({ visible: true }).first();
  await expect(entry, 'Imaging result ต้องมีรายการ').toBeVisible({ timeout: 90_000 });
  const listText = norm(await entry.locator('xpath=ancestor::*[contains(normalize-space(.),"Visit class")][1]').innerText().catch(() => ''));
  await entry.click();
  const acc = main.getByText(/^Accession no\./).filter({ visible: true }).first();
  await expect(acc).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  // กรอบหัว (Accession … Finalized by) + ส่วน Result (ปุ่ม รับทราบผล + ข้อความผล) อยู่คนละการ์ด — เอาตัวที่ครอบทั้งคู่
  const panel = acc.locator('xpath=ancestor::*[contains(normalize-space(.),"Finalized by") and contains(normalize-space(.),"รับทราบผล")][1]');
  await expect(panel.getByRole('button', { name: /รับทราบผล/ })).toBeVisible({ timeout: 30_000 });
  return { text: norm(await panel.innerText()), panel, listText };
}

/** ค่าช่องในแผงผล เช่น field(text, 'Result by') */
export function resultField(text: string, name: string): string {
  const m = text.match(new RegExp(`${name}\\s+(.*?)(?=\\s+(?:Accession no\\.|Request by|Result by|Prelim by|Finalized by|หมายเหตุ|Result)\\s|$)`));
  return (m?.[1] ?? '').trim();
}

/** ปฏิเสธงานรังสี (เหตุผล "อื่น ๆ" + หมายเหตุ) — ใช้เก็บกวาดงานที่ยกเลิกทาง CPOE ไม่ได้ · ต้องทำก่อนปิด Visit
 *  (ปิด Visit แล้วค่ารังสีถูกเรียกเก็บ → 409 ChargeAlreadyBilled · 3 ธ.ค. 2026 HN 6905724) */
export async function rejectImgTask(page: Page, hn: string, tab: string, item: string, reason = 'เก็บกวาดข้อมูลทดสอบ E2E Station-OPD'): Promise<string> {
  const row = await openImgTab(page, hn, tab, item, 30_000);
  if (!row) return `ไม่พบงานในแท็บ ${tab}`;
  await row.getByRole('button', { name: 'ปฏิเสธ' }).click();
  const dialog = page.getByRole('dialog').last();
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await dialog.locator('.ant-select').first().click();
  await options(page).filter({ hasText: 'อื่น ๆ' }).first().click();
  await dialog.locator('textarea').first().fill(reason);
  const done = page.waitForResponse((r) => r.request().method() !== 'GET' && /imaging-tasks\/status/.test(r.url()), { timeout: 30_000 }).catch(() => undefined);
  await dialog.getByRole('button', { name: 'ยืนยัน' }).click();
  const res = await done;
  const body = res ? (await res.text().catch(() => '')).slice(0, 160) : '';
  await page.waitForTimeout(3_000);
  return `ปฏิเสธงาน (อื่น ๆ) → ${res?.status() ?? '-'}${res && res.status() >= 300 ? ` ${body}` : ''}`;
}

/** CPOE: ยกเลิกแถวรายการรังสี (ยังไม่เช็คอิน) — ปุ่มยกเลิกยิง CancelImagingRequestById ทันที คืนผล / error จริง */
export async function cancelCpoeRow(page: Page, code: string): Promise<string> {
  const main = page.getByRole('main');
  const row = main.getByRole('row').filter({ hasText: `[${code}]` }).first();
  if (!(await row.count())) return 'ไม่พบแถว';
  const res = page.waitForResponse((r) => (r.request().postData() ?? '').includes('CancelImagingRequestById'), { timeout: 30_000 }).catch(() => undefined);
  await page.mouse.move(900, 600);
  await row.locator('button[aria-label="ยกเลิก"]').dispatchEvent('click');
  await page.locator('.ant-popover:visible, .ant-popconfirm:visible').getByRole('button', { name: 'ยืนยัน' }).click();
  const r = await res;
  await page.waitForTimeout(3_000);
  const notice = norm((await page.locator('.ant-notification-notice, .ant-message-notice').allInnerTexts()).join(' | '));
  if (!r) return `ไม่ยิง CancelImagingRequestById${notice ? ` · ${notice}` : ''}`;
  const body = await r.text().catch(() => '');
  const err = body.match(/"message":"([^"]+)"/)?.[1];
  return err ? `ยกเลิกไม่สำเร็จ: ${err}${notice ? ` · แจ้ง "${notice}"` : ''}` : 'ยกเลิกสำเร็จ (accepted)';
}
