import { gotoErDashboard } from '../helpers/functions/er';
import { trackAuthorization } from '../helpers/functions/er-report';
import { test } from './fixtures';

// สำรวจชั่วคราว (อ่านอย่างเดียว): สถานะคัดกรองของ Encounter — ESI บนบอร์ด + จำนวนครั้งการคัดกรองที่บันทึก (9 พ.ย. 2026)
// รัน: EXPLORE_EN=E6911095773 npx playwright test -c playwright.sbh-prod.config.ts _explore-triage-state --headed
test('สำรวจสถานะคัดกรอง (อ่านอย่างเดียว)', async ({ page }) => {
  const authorization = trackAuthorization(page);
  await gotoErDashboard(page);
  const en = process.env.EXPLORE_EN ?? '';
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());
  const board = await page.request.get(`/cortex-api/er/dashboard/encounters?date=${today}`, { headers: { authorization: authorization() } });
  const enc = ((await board.json()) as Record<string, unknown>[]).find((e) => e.en === en);
  console.log(`  บอร์ด: triageLevel ${enc?.triageLevel} · zone ${JSON.stringify(enc?.zone ?? enc?.zoneName ?? enc?.locationId)} · status ${enc?.latestStatusCode}`);
  const res = await page.request.get(`/cortex-api/clinical-form-groups?encounterId=${en}&mode=committed&page=1&pageSize=100`, { headers: { authorization: authorization() } });
  const items = ((await res.json()) as { items?: { groupId: string; structure?: { name?: string }; occurrences?: { clinicalTime?: string; state?: string }[] }[] }).items ?? [];
  for (const g of items) console.log(`  ${g.structure?.name} group ${g.groupId}: ${g.occurrences?.length ?? 0} ฉบับ ${(g.occurrences ?? []).map((o) => `${o.clinicalTime} ${o.state}`).join(' · ')}`);
});
