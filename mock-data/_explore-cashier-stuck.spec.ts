import { gotoCashierAccount } from '../helpers/functions/cashier';
import { gotoErDashboard } from '../helpers/functions/er';
import { test } from './fixtures';

// สำรวจชั่วคราว (อ่านอย่างเดียว ไม่กดปุ่มที่เขียนข้อมูล): หน้าบัญชีการเงินของรายที่ --pay-uninvoiced ค้าง toBeVisible (dev-x 13 พ.ย. 2026)
// รัน: EXPLORE_ACCOUNTS="6932574:V69110328236,..." EXPLORE_SHOT_DIR=<dir> npx playwright test -c playwright.mock.config.ts _explore-cashier-stuck --headed --output=test-results-explore
test('สำรวจหน้าบัญชีการเงินที่ปิด Visit ไม่ได้ (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  await gotoErDashboard(page);
  const main = page.getByRole('main');
  for (const pair of (process.env.EXPLORE_ACCOUNTS ?? '').split(',').filter(Boolean)) {
    const [hn, vn] = pair.split(':');
    try {
      await gotoCashierAccount(page, hn, vn);
    } catch (e) {
      console.log(`HN ${hn} ${vn}: เปิดหน้าบัญชีไม่ได้ — ${(e as Error).message.split('\n')[0]}`);
    }
    await page.waitForTimeout(3_000);
    const buttons = (await main.getByRole('button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    const text = (await main.innerText().catch(() => '')).replace(/\s+/g, ' ');
    console.log(`HN ${hn} ${vn} · URL ${page.url()}\n  ปุ่ม: ${buttons.join(' | ')}\n  ข้อความ: ${text.slice(0, 700)}`);
    await page.screenshot({ path: `${process.env.EXPLORE_SHOT_DIR ?? 'test-results'}/cashier-${hn}.png` });
  }
});
