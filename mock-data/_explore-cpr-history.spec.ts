/**
 * สำรวจ (อ่านอย่างเดียว): ย้อนดู CPR Progression ฟอร์มรุ่นใหม่ — ประวัติการรักษา → แท็บ CPR Progression / Timeline (SBH Prod 14 พ.ย. 2026 · Retest UAT-ER-03 แถว 106)
 * ใช้: EXPLORE_VISIT="<HN>,<VN>,<EN>" npx playwright test -c playwright.sbh-prod.config.ts _explore-cpr-history --headed
 */
import { gotoVisit, recordMenu } from './uat-play';
import { test } from './fixtures';

const [hn, vn, en] = (process.env.EXPLORE_VISIT ?? '').split(',').map((s) => s.trim());

test('สำรวจ CPR Progression ย้อนหลัง', async ({ page }) => {
  test.skip(!en, 'ไม่ได้ระบุ EXPLORE_VISIT');
  test.setTimeout(4 * 60_000);
  await gotoVisit(page, { hn, vn, en });
  const main = page.getByRole('main');
  await recordMenu(page, 'ประวัติการรักษา');
  for (const tab of ['CPR Progression', 'Timeline']) {
    await main.getByRole('tab', { name: tab, exact: true }).first().click().catch(() => main.getByText(tab, { exact: true }).first().click());
    await page.waitForTimeout(6_000);
    await page.screenshot({ path: test.info().outputPath(`${tab}.png`) });
    const text = (await main.innerText()).replace(/\s+/g, ' ');
    const at = text.indexOf(tab === 'Timeline' ? 'CPR' : 'Episode');
    console.log(`[${tab}] ${at >= 0 ? text.slice(Math.max(0, at - 300), at + 900) : text.slice(0, 600)}`);
  }
});
