import { expect } from '@playwright/test';
import { test } from './fixtures';
import { gotoVisit, recordMenu } from './uat-play';

// สำรวจชั่วคราว (อ่านอย่างเดียว): ER Summary → ข้อมูลการบาดเจ็บ (ฟอร์ม Trauma Detail For Pher Plus ที่บันทึกแล้ว) · 9 พ.ย. 2026
// รัน: EXPLORE_VISITS="6904939,V6911095079,E6911095756;6904940,V6911095080,E6911095757" npx playwright test -c playwright.sbh-prod.config.ts _explore-pher-summary --headed
test('สำรวจข้อมูลการบาดเจ็บใน ER Summary (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(8 * 60_000);
  for (const item of (process.env.EXPLORE_VISITS ?? '').split(';').filter(Boolean)) {
    const [hn, vn, en] = item.split(',');
    await gotoVisit(page, { hn, vn, en });
    await recordMenu(page, 'ประวัติการรักษา');
    const main = page.getByRole('main');
    const row = main.locator('button[class*="_medication-history-item-clickable_"]').filter({ visible: true }).filter({ hasText: en }).first();
    await expect(row).toBeVisible({ timeout: 90_000 });
    await page.mouse.move(1200, 700);
    await row.evaluate((el) => (el as HTMLElement).click());
    const tab = main.getByRole('tab', { name: 'ER Summary' }).first();
    await expect(tab).toBeVisible({ timeout: 30_000 });
    await tab.click();
    const viewer = page.locator('er-trauma-detail-pher-plus-v1-viewer').first();
    const shown = await viewer.waitFor({ timeout: 45_000 }).then(() => true, () => false);
    console.log(`  ${hn} ${en}: viewer ${shown ? 'มี' : 'ไม่มี'}`);
    if (shown) {
      await viewer.scrollIntoViewIfNeeded();
      console.log(`    ${(await viewer.innerText()).replace(/\s+/g, ' ').slice(0, 2500)}`);
      await page.screenshot({ path: `clips/_explore-ipd/pher-summary-${hn}.png` });
    }
  }
});
