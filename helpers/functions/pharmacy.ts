import { expect, type Locator, type Page } from '@playwright/test';
import { openOptions } from './opd-visit';

// แอปห้องยา (/cortex/pharmacy) — locator จากการเล่นจริงบน dev-x 21–22 ต.ค. 2026 (SBH-1308: temp_scripts/sbh1308/03–05)
// ใบยาจากคลินิก "SBH - ห้องตรวจสระบุรี" ขึ้นที่ "ห้องยาชั้น 1"
// ลำดับแท็บ: Order รอยืนยัน → (สร้างใบยา) → ใบยารอจัด → (จัดยาแล้ว) → ใบยาจัดแล้ว → (ยืนยันรอจ่าย) → ใบยารอจ่าย → (จ่ายยา) → ใบยาจ่ายแล้ว
// ชื่อแท็บเปลี่ยน 17 พ.ย. 2026: "ใบรอจ่าย" → "ใบยารอจ่าย" · "จ่ายยาแล้ว" → "ใบยาจ่ายแล้ว"

export const PHARMACY_ROOM = 'ห้องยาชั้น 1';

export type PharmacyTab = 'Order รอยืนยัน' | 'ใบยารอจัด' | 'ใบยาจัดแล้ว' | 'ใบยารอจ่าย' | 'ใบยาจ่ายแล้ว';

/** สถานะบนแถบ "สถานะ:" ของใบยา (รองรับทั้งชื่อเดิมและชื่อใหม่ จนกว่าจะเห็นของจริงหลังเปลี่ยนชื่อแท็บ) */
export const RX_WAITING = /รอจ่าย/;
export const RX_DISPENSED = /จ่าย(ยา)?แล้ว/;

/** เลือกห้องยา + ช่องบริการตัวแรก → "ส่ง" → หน้ารายการของห้องยา */
export async function gotoPharmacy(page: Page, room = PHARMACY_ROOM) {
  const main = page.getByRole('main');
  // dropdown ห้องยา / ช่องบริการ บางครั้งกดไม่ติดตอนหน้ายังโหลด (dev-x 17 พ.ย. 2026) → เปิดหน้าใหม่แล้วเลือกซ้ำ
  await expect(async () => {
    await page.goto('/cortex/pharmacy/select-location');
    await main.getByRole('combobox').first().click({ timeout: 10_000 });
    await openOptions(page).filter({ hasText: new RegExp(`^${room}$`) }).click({ timeout: 5_000 });
    await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);
    await main.getByRole('combobox').nth(1).click({ timeout: 10_000 });
    await openOptions(page).filter({ hasNotText: 'ห้องยา' }).first().click({ timeout: 5_000 });
    await page.getByRole('button', { name: 'ส่ง' }).click({ timeout: 5_000 });
    await expect(pharmacyTab(page, 'ใบยารอจ่าย')).toBeVisible({ timeout: 60_000 });
  }, `เข้าแอปห้องยา ${room}`).toPass({ timeout: 180_000 });
}

export function pharmacyTab(page: Page, name: PharmacyTab): Locator {
  return page.getByRole('main').getByText(name, { exact: true }).first();
}

/** แถวในแท็บที่เปิดอยู่ — `rx` = เลขใบยา (แถวแสดงเลขส่วนหลัง เช่น 01002 ของ 691022-01002) */
export function pharmacyRows(page: Page, hn: string, rx?: string): Locator {
  const rows = page.getByRole('main').locator('tbody tr').filter({ hasText: hn });
  return rx ? rows.filter({ hasText: rx.split('-').pop() }) : rows;
}

export async function openPharmacyTab(page: Page, name: PharmacyTab) {
  await pharmacyTab(page, name).click();
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
}

/** มีแถวของผู้ป่วย / ใบยาในแท็บนี้ไหม (รอรายการโหลดสักพัก) */
export async function isInPharmacyTab(page: Page, name: PharmacyTab, hn: string, rx?: string): Promise<boolean> {
  await openPharmacyTab(page, name);
  return pharmacyRows(page, hn, rx).first().waitFor({ timeout: 10_000 }).then(() => true, () => false);
}

/** เปิดแถวแรกที่ตรง (คลิกช่องแรกของแถว) → หน้าใบยา */
export async function openPharmacyRow(page: Page, name: PharmacyTab, hn: string, rx?: string) {
  await openPharmacyTab(page, name);
  const row = pharmacyRows(page, hn, rx).first();
  await expect(row, `แท็บ "${name}" ต้องมีแถวของ HN ${hn}${rx ? ` ใบยา ${rx}` : ''}`).toBeVisible({ timeout: 30_000 });
  await row.locator('td').first().click();
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
}

/** กลับหน้ารายการของห้องยา (ห้องยาที่เลือกยังอยู่ในเบราว์เซอร์) */
export async function backToPharmacyList(page: Page) {
  await page.goto('/cortex/pharmacy/opd/medication-orders?tab=verified');
  await expect(pharmacyTab(page, 'ใบยารอจ่าย')).toBeVisible({ timeout: 60_000 });
}

// ---- หน้าใบยา ----

/** แถวยาในใบยา */
export function rxDrugRows(page: Page): Locator {
  return page.locator('tbody tr').filter({ hasText: '[med' });
}

/** ปุ่มไอคอนหน้ายา (check-circle มี aria-pressed — ไม่ใช่ checkbox จริง) */
export function rxRowToggle(page: Page, index: number): Locator {
  return rxDrugRows(page).nth(index).locator('td button[aria-pressed]').first();
}

/** checkbox ที่หัว column (tooltip "เลือกยาทั้งหมด") — ตัวที่คลิก / ตัว input ไว้อ่านสถานะ */
export function rxHeaderCheckbox(page: Page): Locator {
  return page.locator('thead .ant-checkbox').first();
}
export function rxHeaderInput(page: Page): Locator {
  return page.locator('thead input[type=checkbox]').first();
}

export function dispenseButton(page: Page): Locator {
  return page.getByRole('button', { name: 'จ่ายยา', exact: true });
}

/** แถบ "สถานะ:" ของใบยา */
export function rxStatusBar(page: Page): Locator {
  return page.getByText('สถานะ:').first().locator('..');
}

/** aria-pressed ของทุกแถว (true = เลือก / เขียว) */
export async function rxSelection(page: Page): Promise<boolean[]> {
  return rxDrugRows(page).evaluateAll((trs) => trs.map((tr) => tr.querySelector('td button[aria-pressed]')?.getAttribute('aria-pressed') === 'true'));
}

/** รอหน้าใบยาโหลดแถวยาครบ */
export async function waitForRx(page: Page) {
  await expect(rxDrugRows(page).first()).toBeVisible({ timeout: 60_000 });
  await expect(rxStatusBar(page)).toBeVisible();
}

export function toastNotices(page: Page): Locator {
  return page.locator('.ant-message-notice, .ant-notification-notice');
}

/** dialog 2 ขั้นหลังกด "จ่ายยา" (ชื่อตาม TC) */
export const DISPENSE_DIALOGS = ['ยืนยันการทบทวนก่อนจ่ายยา', 'ยืนยันการจ่ายยาก่อนชำระเงิน'] as const;

/** ข้อความที่ใช้จับ dialog — dev-x 17 พ.ย. 2026 dialog ที่ 2 เปลี่ยนเป็น "ยืนยันการจ่ายยา โดยไม่ได้ชำระเงิน" */
const DISPENSE_DIALOG_TEXT: Record<(typeof DISPENSE_DIALOGS)[number], RegExp> = {
  'ยืนยันการทบทวนก่อนจ่ายยา': /ยืนยันการทบทวนก่อนจ่ายยา/,
  'ยืนยันการจ่ายยาก่อนชำระเงิน': /ยืนยันการจ่ายยา\s*(ก่อน|โดยไม่ได้)ชำระเงิน/,
};

export function dispenseDialog(page: Page, title: (typeof DISPENSE_DIALOGS)[number]): Locator {
  return page.locator('.ant-modal:visible, [role=dialog]:visible').filter({ hasText: DISPENSE_DIALOG_TEXT[title] }).last();
}

/** ปิด "Print ฉลากยาอัตโนมัติ" ถ้าติ๊กอยู่ (เครื่องที่เทสไม่มีเครื่องพิมพ์ → เรียก localhost:8081/print ไม่ได้ ขึ้น error) */
export async function disableAutoLabelPrint(page: Page) {
  const print = page.getByRole('checkbox', { name: 'Print ฉลากยาอัตโนมัติ' });
  if ((await print.count()) && (await print.isChecked())) await page.getByText('Print ฉลากยาอัตโนมัติ').click();
}
