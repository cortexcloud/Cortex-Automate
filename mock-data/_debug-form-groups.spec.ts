// อ่านอย่างเดียว: ฟอร์มคลินิก (clinical-form-groups) ที่ commit แล้วของ Encounter — เช็กว่าแบบคัดกรอง OPD บันทึกติดจริงไหม (27 พ.ย. 2026)
// รัน: SBH_DEV_IP=192.168.101.214 DEBUG_ENS=E6911275889,E6911275890 npx playwright test -c playwright.sbh-dev.mock.config.ts _debug-form-groups --project=chrome --no-deps
import { expect, test } from './fixtures';
import { trackAuthorization } from '../helpers/functions/er-report';
import { selectOpdUnit } from '../helpers/functions/opd-activity';
import { OPD } from './bizsim-opd';

test('ฟอร์มที่ commit แล้วของ Encounter', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const ens = (process.env.DEBUG_ENS ?? '').split(',').filter(Boolean);
  expect(ens.length, 'ตั้ง DEBUG_ENS').toBeGreaterThan(0);
  const authorization = trackAuthorization(page);
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  await page.getByRole('main').getByPlaceholder('ค้นหา HN').waitFor({ timeout: 120_000 });
  for (const en of ens) {
    for (const mode of ['committed', '']) {
      const res = await page.request.get(`/cortex-api/clinical-form-groups?encounterId=${en}${mode ? `&mode=${mode}&page=1&pageSize=100` : ''}`, { headers: { authorization: authorization() } });
      const json = await res.json().catch(() => null);
      const items = (Array.isArray(json) ? json : (json?.items ?? [])) as { groupId?: string; version?: number; structure?: { name?: string } }[];
      console.log(`${en} mode=${mode || 'ทั้งหมด'} → ${res.status()} · ${items.length} รายการ: ${items.map((i) => `${i.structure?.name} group ${i.groupId} v${i.version}`).join(' | ') || '-'}`);
    }
  }
});

// DEBUG_GROUPS=53,54 → เทียบช่องในแต่ละ slot (ชื่อฟอร์ม · จำนวน occurrence · ขนาดข้อมูล) + เก็บ JSON เต็มที่ .cache/
test('รายละเอียด group', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const groups = (process.env.DEBUG_GROUPS ?? '').split(',').filter(Boolean);
  test.skip(!groups.length, 'ตั้ง DEBUG_GROUPS');
  const authorization = trackAuthorization(page);
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  await page.getByRole('main').getByPlaceholder('ค้นหา HN').waitFor({ timeout: 120_000 });
  const fs = await import('node:fs');
  for (const g of groups) {
    const res = await page.request.get(`/cortex-api/clinical-form-groups/${g}`, { headers: { authorization: authorization() } });
    const text = await res.text();
    fs.writeFileSync(`.cache/form-group-${g}.json`, text);
    const json = JSON.parse(text) as { structure?: { slots?: { formName?: string; templateId?: string; occurrenceKeys?: string[] }[] } };
    console.log(`group ${g} → ${res.status()} · ${text.length} ตัวอักษร`);
    for (const s of json.structure?.slots ?? []) console.log(`   ${s.formName ?? s.templateId} · occurrence ${s.occurrenceKeys?.length ?? 0}`);
  }
});
