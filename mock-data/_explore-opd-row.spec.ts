// สำรวจ (อ่านอย่างเดียว): ผู้ป่วย OPD อยู่แท็บไหนของ "รายการผู้ป่วยนอก" — SBH Prod 16 พ.ย. 2026 23:3x คำขอ Walk-in ทั้งวันหายไปแท็บเสร็จสิ้น
// รัน: EXPLORE_HN=<HN> npx playwright test -c playwright.sbh-prod.config.ts _explore-opd-row --headed
import { expect, test } from './fixtures';
import { selectOpdUnit } from '../helpers/functions/opd-activity';
import { OPD } from './bizsim-opd';

test('สำรวจแท็บของผู้ป่วย OPD', async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const hn = process.env.EXPLORE_HN ?? '';
  expect(hn, 'ตั้ง EXPLORE_HN').toBeTruthy();
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  const main = page.getByRole('main');
  await main.getByPlaceholder('ค้นหา HN').waitFor({ timeout: 120_000 });
  // ค้นด้วย HN แล้วดูตัวนับของทุกแท็บ (แท็บที่มีผู้ป่วยรายนี้ = นับ 1)
  await main.getByPlaceholder('ค้นหา HN').fill(hn);
  await main.getByPlaceholder('ค้นหา HN').press('Enter');
  await page.waitForTimeout(5_000);
  const tabs = (await main.getByRole('tab').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  console.log(`แท็บหลังค้น HN: ${tabs.join(' | ')}`);
  for (const label of tabs.filter((t) => / [1-9]\d*$/.test(t))) {
    await main.getByRole('tab').filter({ hasText: label.replace(/ \d+$/, '') }).first().click();
    await page.waitForTimeout(4_000);
    const texts = (await main.locator('tr.ant-table-row').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    console.log(`แท็บ ${label}: ${texts.join(' || ') || '(ไม่มีแถว)'}`);
  }
});
