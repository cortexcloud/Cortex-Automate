import { expect, type Locator, type Page } from '@playwright/test';
import { OPD_UNIT, gotoOpdPatientList } from './opd-visit';

// หน้ารายการผู้ป่วยนอก (/cortex/opd/patient-list) — เส้นทางตาม R50: แอปผู้ป่วยนอก → แผนกอายุรกรรม → คลิกชื่อผู้ป่วย
// locator จากการเล่นจริงบน dev-x 22 ต.ค. 2026 (SBH-1308: temp_scripts/sbh1308/01-new-visit-checkin.js)

/** แถวของผู้ป่วยในแท็บที่เปิดอยู่ — ผู้ป่วยคนเดียวมีได้หลายแถว (หลาย Visit) แถวใหม่สุดอยู่ท้าย */
export function opdListRows(page: Page, hn: string): Locator {
  return page.getByRole('main').getByRole('row').filter({ hasText: hn });
}

/** กดแท็บของรายการผู้ป่วยนอกจนรายการของผู้ป่วยขึ้น (กดก่อนรายการโหลดเสร็จแท็บจะเด้งกลับ) */
export async function openOpdListTab(page: Page, tab: RegExp, hn: string, ready: (rows: Locator) => Locator = (rows) => rows.first()) {
  const main = page.getByRole('main');
  let rounds = 0;
  await expect(async () => {
    if (rounds++) await page.reload();
    await main.getByRole('tab', { name: tab }).click();
    await expect(ready(opdListRows(page, hn))).toBeVisible({ timeout: 20_000 });
  }, `ต้องเห็น HN ${hn} ในแท็บ ${tab}`).toPass({ timeout: 120_000 });
}

/** เช็คอินจากแท็บ "ทั้งหมด": แถวที่ยัง "รอเช็คอิน" → ปุ่ม `เช็คอิน` → แถวไม่เหลือสถานะรอเช็คอิน */
export async function checkInFromOpdList(page: Page, hn: string, unit = OPD_UNIT) {
  if (!page.url().includes('/opd/patient-list')) await gotoOpdPatientList(page, unit);
  const waiting = (rows: Locator) => rows.filter({ hasText: 'รอเช็คอิน' }).first();
  await openOpdListTab(page, /^ทั้งหมด/, hn, waiting);
  await waiting(opdListRows(page, hn)).getByRole('button', { name: /เช็คอิน/ }).last().click();
  await expect(opdListRows(page, hn).filter({ hasText: 'รอเช็คอิน' }), `HN ${hn} ต้องไม่เหลือสถานะ "รอเช็คอิน"`).toHaveCount(0, { timeout: 30_000 });
}

/** รายการผู้ป่วยนอก → แท็บ `tab` → คลิกชื่อผู้ป่วยในแถวใหม่สุด → หน้าผู้ป่วยของ Visit (URL มี en=) */
export async function openPatientFromOpdList(page: Page, patient: { hn: string; name: string }, tab: RegExp = /^ทั้งหมด/, unit = OPD_UNIT) {
  await gotoOpdPatientList(page, unit);
  await openOpdListTab(page, tab, patient.hn);
  await opdListRows(page, patient.hn).last().getByText(patient.name).first().click();
  await page.waitForURL(/[?&]en=/, { timeout: 60_000 });
  await expect(page.getByRole('main').getByText(`HN ${patient.hn}`, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
}
