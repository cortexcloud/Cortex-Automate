import { gotoErDashboard } from '../helpers/functions/er';
import { trackAuthorization } from '../helpers/functions/er-report';
import { test } from './fixtures';

// สำรวจชั่วคราว (อ่านอย่างเดียว): ผู้ป่วยรอเตียงบน ER Board — สถานะจาก API scope=current_queue + ภาพบอร์ด (13 พ.ย. 2026)
// รัน: npx playwright test -c playwright.sbh-prod.config.ts _explore-board-bed-waiting --headed
test('สำรวจผู้ป่วยรอเตียงบนบอร์ด (อ่านอย่างเดียว)', async ({ page }) => {
  const authorization = trackAuthorization(page);
  await gotoErDashboard(page);
  const res = await page.request.get('/cortex-api/er/dashboard/encounters?scope=current_queue', { headers: { authorization: authorization() } });
  const rows = (await res.json()) as Record<string, unknown>[];
  for (const e of rows) console.log(`  ${e.hn} ${e.en} · ${e.latestStatusCode}/${e.patientStatus} · admitRequest ${e.admitRequestStatus ?? '-'} · AN ${e.an ?? '-'}`);
  await page.waitForTimeout(3_000);
  const heads = await page.locator('main strong').allInnerTexts();
  console.log(`  หัวคอลัมน์: ${heads.join(' | ')}`);
  await page.screenshot({ path: `${process.env.EXPLORE_SHOT_DIR ?? 'test-results-sbh-prod'}/_board-bed-waiting.png`, fullPage: false });
});
