/**
 * สำรวจ: เปิด Doctor Progress Note ฉบับที่ 2 ที่แท็บ "สร้างฟอร์ม" (SBH Prod 14 พ.ย. 2026 · Retest UAT-ER-06 พังซ้ำ)
 * ใช้: EXPLORE_VISIT="<HN>,<VN>,<EN>" npx playwright test -c playwright.sbh-prod.config.ts _explore-progress-note --headed
 * ถ่ายภาพทุกจังหวะ + จดช่องที่มองเห็น — ไม่กรอก ไม่กดบันทึก
 */
import { careMenu, gotoVisit, options, pick } from './uat-play';
import { expect, test } from './fixtures';

const [hn, vn, en] = (process.env.EXPLORE_VISIT ?? '').split(',').map((s) => s.trim());

test('สำรวจ Doctor Progress Note ฉบับที่ 2', async ({ page }) => {
  test.skip(!en, 'ไม่ได้ระบุ EXPLORE_VISIT');
  test.setTimeout(5 * 60_000);
  const shot = (name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });
  await gotoVisit(page, { hn, vn, en });
  const main = page.getByRole('main');
  await careMenu(page, 'สร้างฟอร์ม', main.getByText('เลือกฟอร์ม', { exact: true }).first());
  await shot('1-open');
  const selects = main.locator('.ant-select');
  console.log(`ant-select ทั้งหมด ${await selects.count()} · มองเห็น ${await selects.filter({ visible: true }).count()}`);
  for (const [i, t] of (await selects.filter({ visible: true }).allInnerTexts()).entries()) console.log(`  select ${i}: "${t.replace(/\s+/g, ' ')}"`);
  await pick(selects.filter({ hasText: /^(เลือก|Doctor Progress Note)$/ }).filter({ visible: true }).last());
  await page.keyboard.type('Doctor Progress');
  await page.waitForTimeout(2_000);
  await shot('2-options');
  console.log(`ตัวเลือก: ${(await options(page).allInnerTexts()).map((t) => t.trim()).join(' | ')}`);
  await pick(options(page).filter({ hasText: /^Doctor Progress Note$/ }).first());
  await page.waitForTimeout(8_000);
  await shot('3-form');
  console.log(`heading Doctor Progress Note: ${await main.getByRole('heading', { name: 'Doctor Progress Note' }).count()}`);
  const editors = main.locator('[contenteditable]');
  console.log(`contenteditable ${await editors.count()} · มองเห็น ${await editors.filter({ visible: true }).count()} · ค่า attr: ${(await editors.evaluateAll((els) => els.map((e) => e.getAttribute('contenteditable')))).join(',')}`);
  console.log(`datetime-local มองเห็น ${await main.locator('input[type="datetime-local"]').filter({ visible: true }).count()}`);
  const texts = (await main.innerText()).replace(/\s+/g, ' ');
  const at = texts.indexOf('Doctor Progress Note');
  console.log(`ข้อความรอบฟอร์ม: ${texts.slice(Math.max(0, at - 200), at + 800)}`);
  await expect(page).toHaveURL(/./);
});
