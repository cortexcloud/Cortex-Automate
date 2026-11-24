// สำรวจ (อ่านอย่างเดียว · ไม่ลงทะเบียน): ตัวเลือกช่อง "คำนำหน้าชื่อ" ของฟอร์มผู้ป่วยใหม่ที่หน้าคัดกรอง ER — SBH Prod 16 พ.ย. 2026
// ลงทะเบียนผู้ป่วยหญิง (TORM-Q2 ชื่อเสมือนจริง) ค้างที่ช่องนี้ — registerNewPatient เลือก "นางสาว" ไม่เจอ
// รัน: npx playwright test -c playwright.sbh-prod.config.ts _explore-name-prefix --headed
import { gotoErDashboard, openTriagePage } from '../helpers/functions/er';
import { test } from './fixtures';

test('สำรวจตัวเลือกคำนำหน้าชื่อ', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await gotoErDashboard(page);
  await openTriagePage(page);
  await page.locator('label').filter({ hasText: 'ผู้ป่วยใหม่' }).click();
  const prefix = page.getByRole('combobox', { name: '* คำนำหน้าชื่อ', exact: true });
  for (const word of ['', 'นาง', 'น.ส', 'นาย']) {
    await prefix.click();
    await prefix.fill(word).catch(() => undefined);
    await page.waitForTimeout(2_000);
    const found = (await page.locator('.ant-select-item-option').filter({ visible: true }).allInnerTexts()).map((t) => t.trim());
    console.log(`ค้น "${word}": ${found.length} รายการ → ${found.slice(0, 25).join(' | ')}`);
    await page.keyboard.press('Escape');
  }
});
