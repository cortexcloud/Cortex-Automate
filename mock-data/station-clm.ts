import type { Locator, Page } from '@playwright/test';
import { gotoCashierAccount } from '../helpers/functions/cashier';
import type { BugDef } from './bizsim';
import type { PrintCapture } from './bizsim-opd';
import { OPD } from './bizsim-opd';
import { expect } from './fixtures';
import { norm, type NurVisit } from './station-nur';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from './station-reg';
import { addCoverageFirst, coverageTable } from './uat-er';

// ตัวช่วยหมวด CLM (เบิกจ่ายตามสิทธิ 10 ข้อ) ของชีต "Station-OPD BizSim(New)" (สำรวจ SBH Prod 8 ธ.ค. 2026 · ผู้ป่วยสำรวจ HN 6905853 ปิด Visit แล้ว)
// - เมนู /cortex/claim/<route>/<สถานะ>: opd-coding-list (รอรหัสโรค) · opd-eclaim-list · opd-fdh-list (UC) · csop-list (ข้าราชการ) · ssop-list (ประกันสังคม) ·
//   opd-manual-claim-list (Fax Claim · ปุ่ม "เลือกเพื่อตั้งลูกหนี้") · claim-group-list (งวดส่งเบิก + ปุ่ม นำเข้า Statement)
// - แท็บสถานะ: รอข้อมูล (initialized) · … · พร้อมส่ง (ready) · ไม่ส่งเบิก · ส่งแล้ว · ออกใบแจ้งหนี้แล้ว · ไม่ผ่าน · ปฏิเสธ · รับแล้ว · ช่องค้น `ค้นหา VN`
// - แท็บ พร้อมส่ง มีปุ่ม **ส่ง FDH (ห้ามกด — ผู้ใช้สั่ง 8 ธ.ค.)** + **Export E-Claim** (สร้างงวดส่งเบิก "Export … - <เวลา>")
// - คลิก VN = แท็บใหม่ /next/patients/<HN>?fromApp=claim&vn&claimId&preset=opdEClaim (แก้รายการเบิกตามหมวด 1–16 + ODX/OOP · ปุ่ม ไม่ส่งรายการนี้ / ตรวจสอบอีกครั้ง / สร้างข้อมูล E-Claim ใหม่)
// - การเงิน: เปิด Visit ด้วยสิทธิใดก็ตาม ฟอร์มเติม H02 เงินสด เบิกได้ เป็นลำดับ 2 ให้เอง · แถว H20 ข้าราชการ (ลูกหนี้ กรมบัญชีกลาง) มีปุ่ม `ขอ Approval Code`
//   → หน้าต่าง "ปิดสิทธิ CS" (ช่องทาง เครื่อง EDC / กรอก Approval Code ด้วยตนเอง: ประเภทบัตร · Terminal ID · Trace · Approval Code) · แถว H02 ยังมีปุ่ม `ปิดสิทธิ`
// - API อ่านอย่างเดียว: GET /generated-emr-api/claims?filter[vn][equals]=<VN> (latestStatusCode · exportType · totalCredit · credits[])

export const CLM_ISSUES = {
  cashCloseButton: { title: 'สิทธิเงินสดเบิกได้ (H02) ยังแสดงปุ่มปิดสิทธิที่หน้าการเงิน', module: 'การเงิน / ปิดสิทธิ', type: 'Bug', priority: 'Low' },
  closeWithOpenCoverage: { title: 'ปิด Visit ได้ทั้งที่ยังมีสิทธิที่เปิดอยู่ / ไม่แจ้งให้ปิดสิทธิก่อน', module: 'การเงิน / ปิด Visit', type: 'Bug', priority: 'High' },
  cpoeMismatch: { title: 'ยอดเครดิต / ต้องชำระ ของยาหน้า CPOE กับหน้าการเงินไม่ตรงกัน', module: 'การเงิน / สิทธิ', type: 'Bug', priority: 'High' },
  nedFCredit: { title: 'ยานอกบัญชีเหตุผล F ยังมีเครดิต (เบิกได้)', module: 'การเงิน / สิทธิ', type: 'Bug', priority: 'High' },
  claimMissing: { title: 'ปิด Visit แล้วไม่มีรายการเบิกในหน้ารายการเบิกของสิทธิ', module: 'Claim', type: 'Bug', priority: 'High' },
  claimCredit: { title: 'Total Credit ในรายการเบิก ไม่ตรงกับยอดเบิกได้ที่หน้าการเงิน', module: 'Claim', type: 'Bug', priority: 'High' },
  claimEdit: { title: 'แก้ไขรายการเบิกแล้วบันทึก / แสดงผลไม่ถูกต้อง', module: 'Claim / E-Claim', type: 'Bug', priority: 'High' },
  claimExport: { title: 'Export E-Claim ไม่ได้ไฟล์ / สถานะรายการไม่เปลี่ยน', module: 'Claim / Export', type: 'Bug', priority: 'High' },
} satisfies Record<string, BugDef>;

export const CLAIM_ROUTE: Record<string, string> = {
  FDH: 'opd-fdh-list',
  E_CLAIM: 'opd-eclaim-list',
  CSOP: 'csop-list',
  SSOP: 'ssop-list',
  MANUAL: 'opd-manual-claim-list',
  FAX: 'opd-manual-claim-list',
};
export const STATUS_TAB: Record<string, string> = {
  initialized: 'รอข้อมูล',
  waiting_for_audit: 'รอตรวจสอบ',
  audited: 'ตรวจสอบแล้ว',
  ready: 'พร้อมส่ง',
  discarded: 'ไม่ส่งเบิก',
  submitted: 'ส่งแล้ว',
  invoiced: 'ออกใบแจ้งหนี้แล้ว',
  rejected: 'ไม่ผ่าน',
  denied: 'ปฏิเสธ',
  received: 'รับแล้ว',
};

export const digits = (n: number) => Array.from({ length: n }, (_, i) => String(Math.floor(Math.random() * (i ? 10 : 9)) + (i ? 0 : 1))).join('');

/** ลงทะเบียนผู้ป่วยใหม่ "UAT BIZSIM-CLM-…" → เปิด Visit Walk-in ด้วยสิทธิที่กำหนดเป็นลำดับ 1 (ฟอร์มเติม H02 ลำดับ 2 ให้เอง) */
export async function openWalkInWith(page: Page, authorization: string, print: PrintCapture, caseId: string, coverage: string, debtor?: { search: string }, onlyThis = false): Promise<NurVisit & { coverageRows: string[]; debtorName?: string }> {
  const { patient, hn } = await registerRegPatient(page, authorization, caseId);
  await openVisitPanel(page, hn);
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  await addCoverageFirst(page, coverage);
  // CLM-007 รอบ 2 (ผู้ใช้สั่ง 8 ธ.ค. "ลอง Visit ใหม่แบบลบ H02 ออกก่อน"): ลบแถวสิทธิอื่นที่ฟอร์มเติมให้ (ปุ่ม delete ในแถว · ไม่มีหน้าต่างยืนยัน)
  if (onlyThis) {
    const rows = coverageTable(page).getByRole('row').filter({ has: page.getByRole('button', { name: 'holder' }) });
    for (let i = 0; i < 5; i++) {
      const other = rows.filter({ hasNotText: coverage }).first();
      if (!(await other.count())) break;
      await other.getByRole('button', { name: 'delete' }).click();
      await page.waitForTimeout(800);
    }
    await expect(rows).toHaveCount(1);
  }
  // H32 คู่สัญญา บังคับเลือกลูกหนี้ ("กรุณาระบุลูกหนี้") · Prod มีแต่บริษัทประกันจริง → ผู้ใช้สั่ง 8 ธ.ค. "เลือกบริษัทแรกแล้วทดสอบต่อ"
  let debtorName: string | undefined;
  if (debtor) {
    const box = page.getByRole('main').getByPlaceholder('ค้นหาลูกหนี้').first();
    await box.click();
    await box.fill(debtor.search);
    const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
    await expect(option).toBeVisible({ timeout: 20_000 });
    debtorName = norm(await option.innerText());
    await option.click();
    await page.waitForTimeout(1_000);
  }
  const coverageRows = (await page.getByRole('main').getByRole('row').filter({ hasText: /H\d\d - / }).allInnerTexts()).map((t) => norm(t).slice(0, 120));
  const visit = await createVisit(page, print, { label: `Station-OPD ${caseId}`, patient, hn, detail: 'Walk-in' });
  const en = visit.ens[0];
  expect(en, 'ต้องได้ EN ของ Visit').toBeTruthy();
  return { ...visit, hn, en, patient, coverageRows, debtorName };
}

/** แถวสิทธิที่หน้าบัญชีการเงิน (ตารางบน) */
export const coverageRow = (page: Page, code: string): Locator => page.getByRole('main').getByRole('row').filter({ hasText: new RegExp(`${code} - `) }).first();

export async function coverageInfo(page: Page, code: string): Promise<{ row: Locator; text: string; buttons: string[]; closed: boolean }> {
  const row = coverageRow(page, code);
  await expect(row).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1_500);
  const buttons = (await row.getByRole('button').allInnerTexts()).map((b) => b.trim()).filter(Boolean);
  return { row, text: norm(await row.innerText()), buttons, closed: buttons.includes('เปิดสิทธิ') };
}

/** กดปุ่ม ปิดสิทธิ ในแถว (ไม่มีหน้าต่าง) → รอปุ่มเปลี่ยนเป็น เปิดสิทธิ */
export async function closeRowButton(page: Page, code: string): Promise<boolean> {
  const row = coverageRow(page, code);
  const button = row.getByRole('button').filter({ hasText: /^ปิดสิทธิ$/ });
  if (!(await button.count())) return false;
  await button.click();
  await expect(row.getByRole('button').filter({ hasText: /^เปิดสิทธิ$/ })).toBeVisible({ timeout: 20_000 });
  return true;
}

/**
 * ปิดสิทธิข้าราชการ: `ขอ Approval Code` → หน้าต่าง "ปิดสิทธิ CS" → `กรอก Approval Code ด้วยตนเอง` (ไม่ขอจากกรมบัญชีกลางจริง — ผู้ใช้สั่ง 8 ธ.ค.)
 * → Terminal ID / Trace / Approval Code สุ่ม → ยืนยัน · คืนค่าที่กรอก + ข้อความในหน้าต่าง + API ที่ยิง
 */
export async function closeCsManual(page: Page, code: string, before?: (dialog: Locator) => Promise<void>): Promise<{ dialogText: string; values: Record<string, string>; calls: string[]; error?: string }> {
  const calls: string[] = [];
  const listen = (r: import('@playwright/test').Response) => {
    if (r.request().method() !== 'GET' && /cortex-api|graphql/.test(r.url())) calls.push(`${r.request().method()} ${r.url().replace(/^https:\/\/[^/]+/, '').slice(0, 90)} ${r.status()}`);
  };
  page.on('response', listen);
  try {
    await coverageRow(page, code).getByRole('button', { name: 'ขอ Approval Code' }).click();
    const dialog = page.locator('.ant-modal:visible').filter({ hasText: /ปิดสิทธิ/ }).last();
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    await dialog.getByRole('radio', { name: 'กรอก Approval Code ด้วยตนเอง' }).check();
    await page.waitForTimeout(1_000);
    const values: Record<string, string> = {};
    for (const [name, len] of [['Terminal ID', 8], ['Trace', 6], ['Approval Code', 6]] as const) {
      const box = dialog.getByRole('textbox', { name: new RegExp(`${name}$`) }).first();
      if (!(await box.count())) continue;
      if (!(await box.inputValue())) await box.fill(digits(len));
      values[name] = await box.inputValue();
    }
    const dialogText = norm(await dialog.innerText());
    await before?.(dialog);
    const confirm = dialog.getByRole('button', { name: 'ยืนยัน' });
    if (!(await confirm.isEnabled())) {
      await dialog.getByRole('button', { name: 'ยกเลิก' }).click();
      return { dialogText, values, calls, error: 'ปุ่มยืนยันกดไม่ได้' };
    }
    await confirm.click();
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await page.waitForTimeout(2_000);
    return { dialogText, values, calls };
  } finally {
    page.off('response', listen);
  }
}

/** ลองปิด Visit ขณะสิทธิยังเปิด → คืนข้อความแจ้งเตือน / ผล API (ไม่โยน error) */
export async function tryCloseVisit(page: Page, hn: string, vn: string): Promise<{ closed: boolean; message: string; status?: number; body?: string; notice?: Locator }> {
  await gotoCashierAccount(page, hn, vn);
  const main = page.getByRole('main');
  const close = main.getByRole('button', { name: 'ปิด Visit' });
  await expect(close).toBeVisible({ timeout: 30_000 });
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/cortex-api\/accounts\/[^/]+\/close$/.test(r.url()), { timeout: 30_000 }).catch(() => undefined);
  await close.click();
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'ยืนยันการปิด Visit' });
  if (await dialog.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) await dialog.getByRole('button', { name: 'ปิด Visit' }).click();
  const r = await res;
  const notice = page.locator('.ant-message-notice:visible, .ant-notification-notice:visible, .ant-modal:visible .ant-modal-confirm-content').last();
  await notice.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => undefined);
  const message = (await notice.count()) ? norm(await notice.innerText()) : '';
  const body = r ? (await r.text().catch(() => '')).slice(0, 300) : undefined;
  const closed = !!r && r.ok();
  return { closed, message, status: r?.status(), body, notice: (await notice.count()) ? notice : undefined };
}

export interface ClaimApi {
  id: number;
  latestStatusCode: string;
  exportType: string;
  totalCredit: number;
  credits: { credit: number; productCategoryCode: string }[];
  approvalCode: string | null;
  claimGroupId: number | null;
  insurancePlanId: number;
  payorId: string;
}

export async function claimsOf(page: Page, authorization: string, vn: string): Promise<ClaimApi[]> {
  const r = await page.request.get(`/generated-emr-api/claims?filter[vn][equals]=${vn}`, { headers: { authorization } });
  expect(r.status(), `อ่าน claims ของ ${vn}`).toBe(200);
  return ((await r.json()) as { data: ClaimApi[] }).data;
}

/** รอให้เกิดรายการเบิกของ VN (เกิดหลังปิด Visit) */
export async function waitClaims(page: Page, authorization: string, vn: string, timeout = 90_000): Promise<ClaimApi[]> {
  const end = Date.now() + timeout;
  for (;;) {
    const list = await claimsOf(page, authorization, vn);
    if (list.length || Date.now() > end) return list;
    await page.waitForTimeout(5_000);
  }
}

/** หน้ารายการเบิกของสิทธิ → แท็บตามสถานะ → ค้น VN → แถว */
export async function claimListRow(page: Page, claim: ClaimApi, vn: string): Promise<{ route: string; tab: string; row: Locator; text: string; table: Locator }> {
  const route = CLAIM_ROUTE[claim.exportType] ?? 'opd-fdh-list';
  const tab = STATUS_TAB[claim.latestStatusCode] ?? 'รอข้อมูล';
  const main = page.getByRole('main');
  await expect(async () => {
    await page.goto(`/cortex/claim/${route}/initialized`);
    await expect(main.getByRole('tab').first()).toBeVisible({ timeout: 45_000 });
  }, `เปิดหน้า ${route}`).toPass({ timeout: 120_000 });
  await main.getByRole('tab', { name: new RegExp(`^${tab}`) }).click();
  await page.waitForTimeout(3_000);
  const search = main.getByPlaceholder('ค้นหา VN');
  await search.fill(vn);
  await search.press('Enter');
  await page.waitForTimeout(3_000);
  const table = main.locator('.ant-table').last();
  const row = main.locator('tbody tr').filter({ hasText: vn }).first();
  await expect(row, `รายการเบิก ${vn} ต้องอยู่แท็บ ${tab} ของ ${route}`).toBeVisible({ timeout: 45_000 });
  return { route, tab, row, text: norm(await row.innerText()), table };
}

/** คลิก VN ในรายการเบิก → แท็บใหม่ หน้ารายละเอียดเคลม */
export async function openClaimDetail(page: Page, row: Locator, vn: string): Promise<Page> {
  const popup = page.context().waitForEvent('page', { timeout: 30_000 });
  await row.getByRole('button', { name: vn }).click();
  const detail = await popup;
  await detail.waitForLoadState('domcontentloaded');
  await expect(detail.getByText(/ยอดรวมการเบิก/).first()).toBeVisible({ timeout: 90_000 });
  await detail.waitForTimeout(3_000);
  return detail;
}

/** ยอดรวมการเบิกในหน้ารายละเอียดเคลม */
export async function claimDetailTotals(detail: Page): Promise<{ claimable: number; nonClaimable: number; total: number; box: Locator; text: string }> {
  const box = detail.getByText('ยอดรวมการเบิก', { exact: true }).locator('xpath=ancestor::*[contains(., "ยอดรวม")][3]').first();
  const text = norm(await detail.locator('body').innerText());
  const n = (label: string) => Number((text.match(new RegExp(`${label}\\s*฿\\s*([\\d,.]+)`))?.[1] ?? 'NaN').replace(/,/g, ''));
  return { claimable: n('ยอดเบิกได้'), nonClaimable: n('ยอดเบิกไม่ได้ / ผู้ป่วยชำระ'), total: n('ยอดรวม'), box, text };
}

/** แถวรายการยาในหน้ารายละเอียดเคลม (ตามรหัส) */
export const claimItemRow = (detail: Page, code: string): Locator => detail.getByRole('row').filter({ hasText: code }).first();
