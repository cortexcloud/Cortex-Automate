import { expect } from '@playwright/test';
import { test } from './fixtures';
import { careMenu, gotoVisit, options } from './uat-play';
import { authFile } from '../utils/env';

// สำรวจชั่วคราว (อ่านอย่างเดียว · ไม่กรอก ไม่บันทึก): ตัวเลือกทุกช่องของฟอร์ม Trauma Detail For Pher Plus (หน้าต่าง Nurse)
// รัน: EXPLORE_VISIT=<HN>,<VN>,<EN> npx playwright test -c playwright.sbh-prod.config.ts _explore-trauma-options --headed
const FORM_NAME = 'Trauma Detail For Pher Plus';

test('สำรวจตัวเลือกฟอร์ม Trauma Detail (อ่านอย่างเดียว)', async ({ browser }) => {
  test.setTimeout(10 * 60_000);
  const [hn, vn, en] = (process.env.EXPLORE_VISIT ?? '').split(',');
  const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  const nurse = await context.newPage();
  await gotoVisit(nurse, { hn, vn, en });
  const main = nurse.getByRole('main');
  await careMenu(nurse, 'สร้างฟอร์ม', main.getByText('เลือกฟอร์ม', { exact: true }).first());
  const formSelect = main.getByText('เลือกฟอร์ม', { exact: true }).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
  await formSelect.click();
  const option = options(nurse).filter({ hasText: new RegExp(`^${FORM_NAME}$`) });
  const holder = nurse.locator('.ant-select-dropdown:visible .rc-virtual-list-holder').first();
  await expect.poll(() => holder.evaluate((el) => el.scrollHeight - el.clientHeight), { timeout: 45_000 }).toBeGreaterThan(400);
  for (let i = 0; i < 80 && !(await option.first().isVisible().catch(() => false)); i++) {
    await holder.evaluate((el) => { el.scrollTop += Math.max(60, el.clientHeight / 2); });
    await nurse.waitForTimeout(350);
  }
  await option.first().click();
  const root = nurse.locator('er-trauma-detail-pher-plus-v1').first();
  await expect(root.getByRole('combobox', { name: 'ดูแลการหายใจ', exact: true })).toBeVisible({ timeout: 60_000 });
  const combos = root.getByRole('combobox');
  const names: string[] = [];
  for (let i = 0; i < (await combos.count()); i++) names.push((await combos.nth(i).getAttribute('aria-label')) ?? `#${i}`);
  console.log(`  combobox: ${names.join(' | ')}`);
  for (const name of names) {
    if (/ICD10|จังหวัด|อำเภอ|ตำบล|AIS|BR/.test(name)) continue;
    const combo = root.getByRole('combobox', { name, exact: true });
    await combo.scrollIntoViewIfNeeded();
    await combo.click();
    await nurse.waitForTimeout(800);
    const id = await combo.getAttribute('aria-controls');
    const texts = (await root.locator(`[id="${id}"] [role=option]`).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    console.log(`  [${name}] ${texts.join(' ‖ ')}`);
    await nurse.keyboard.press('Escape');
  }
  const aisCombo = root.getByRole('combobox', { name: 'AIS 1', exact: true });
  if (await aisCombo.count()) {
    await aisCombo.click();
    await nurse.waitForTimeout(800);
    const id = await aisCombo.getAttribute('aria-controls');
    console.log(`  [AIS] ${(await root.locator(`[id="${id}"] [role=option]`).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).join(' ‖ ')}`);
    await nurse.keyboard.press('Escape');
  }
  const groups = root.getByRole('radiogroup');
  for (let i = 0; i < (await groups.count()); i++) {
    const g = groups.nth(i);
    console.log(`  (radio) ${await g.getAttribute('aria-label')}: ${(await g.locator('label').allInnerTexts()).map((t) => t.trim()).join(' | ')}`);
  }
  await context.close();
});
