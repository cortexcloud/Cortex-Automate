import { gotoErDashboard } from '../helpers/functions/er';
import { trackAuthorization } from '../helpers/functions/er-report';
import { test } from './fixtures';

// สำรวจชั่วคราว (อ่านอย่างเดียว): ฟอร์มที่บันทึกแล้ว (committed) ของ Encounter — ตรวจว่ามี Trauma Detail For Pher Plus จริงไหม (9 พ.ย. 2026)
// รัน: EXPLORE_EN=E6911095756,E6911095757 npx playwright test -c playwright.sbh-prod.config.ts _explore-committed-forms --headed
test('สำรวจฟอร์มที่บันทึกแล้วของ Encounter (อ่านอย่างเดียว)', async ({ page }) => {
  const authorization = trackAuthorization(page);
  await gotoErDashboard(page);
  for (const en of (process.env.EXPLORE_EN ?? '').split(',').filter(Boolean)) {
    for (const mode of ['committed', 'draft']) {
      const res = await page.request.get(`/cortex-api/clinical-form-groups?encounterId=${en}&mode=${mode}&page=1&pageSize=100`, { headers: { authorization: authorization() } });
      const body = (await res.json().catch(() => ({}))) as { data?: Record<string, unknown>[]; items?: Record<string, unknown>[] };
      const list = body.data ?? body.items ?? [];
      console.log(`  ${en} ${mode} ${res.status()} · ${list.length} group · keys ${Object.keys(body).join(',')}`);
      for (const g of list) {
        const s = JSON.stringify(g);
        const name = (g.structure as { name?: string } | undefined)?.name;
        if (name !== 'Trauma Detail For Pher Plus') continue;
        const who = [...new Set(s.match(/"(created|saved|updated|committed|author)[A-Za-z]*"\s*:\s*("[^"]*"|\{[^}]*\})/g) ?? [])];
        console.log(`    - ${name} group ${g.groupId}: ${who.join(' · ').slice(0, 800)}`);
        const occ = (g.occurrences as unknown[] | undefined) ?? [];
        console.log(`      occurrences ${occ.length} · version ${g.version} · ${occ.length ? JSON.stringify(occ).slice(0, 600) : '(ว่าง)'}`);
      }
      if (!list.length) console.log(`    raw ${JSON.stringify(body).slice(0, 600)}`);
    }
  }
});
