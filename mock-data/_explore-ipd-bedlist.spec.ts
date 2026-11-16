import { expect } from '@playwright/test';
import { gotoErDashboard } from '../helpers/functions/er';
import { test } from './fixtures';

// สำรวจชั่วคราว (อ่านอย่างเดียว): แท็บ เตียงทั้งหมด ของหออายุรกรรม ชาย — ทำไม ipdDischarge หาแถว HN ไม่เจอ (dev-x 13 พ.ย. 2026)
test('สำรวจรายการเตียง IPD (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await gotoErDashboard(page);
  const main = page.getByRole('main');
  await page.goto('/cortex/ipd/select-ward');
  await main.locator('.ant-select').first().click();
  const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
  await expect(opts.first()).toBeVisible({ timeout: 30_000 });
  console.log('หอ:', (await opts.allInnerTexts()).join(' | '));
  await opts.filter({ hasText: 'หออายุรกรรม ชาย' }).first().click();
  await main.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/ipd\/bed-list/, { timeout: 60_000 });
  console.log('URL:', page.url());
  const tabs = await main.getByRole('tab').allInnerTexts();
  console.log('แท็บ:', tabs.join(' | '));
  await main.getByRole('tab', { name: /เตียงทั้งหมด/ }).first().click().catch(async () => main.getByText('เตียงทั้งหมด', { exact: true }).first().click());
  const shot = (n: string) => page.screenshot({ path: `${process.env.EXPLORE_SHOT_DIR ?? 'test-results'}/ipd-bedlist-${n}.png` });
  await page.waitForTimeout(5_000);
  await shot('a');
  for (let i = 0; i < 12 && !(await main.getByRole('row').filter({ hasText: '6932817' }).count()); i++) await page.waitForTimeout(10_000);
  await shot('b');
  console.log('URL หลังกดแท็บ:', page.url());
  const doc = main.locator('[class*="_physician-select_"]');
  console.log('ช่องแพทย์:', await doc.count(), JSON.stringify(await doc.allInnerTexts()));
  const rows = await main.getByRole('row').allInnerTexts();
  console.log(`แถว ${rows.length}:`);
  for (const r of rows.slice(0, 40)) console.log('  ', r.replace(/\s+/g, ' ').slice(0, 160));
});
