import fs from 'node:fs';
import { test } from './fixtures';

// สำรวจ SBH Prod แบบอ่านอย่างเดียว (GET เท่านั้น) ก่อน Retest SBH-2245 ยาผสม — ลบเมื่อเขียน spec เสร็จ
// ผลลง .cache/2245/prod/
const OUT = '.cache/2245/prod';

test('@explore-2245-prod สำรวจข้อมูลยาผสม SBH Prod (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  let auth = '';
  page.on('request', (r) => {
    const h = r.headers()['authorization'];
    if (h && /cortex-api/.test(r.url())) auth = h;
  });
  await page.goto('/cortex/apps');
  await test.expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  const get = (u: string) =>
    page.evaluate(async ([url, a]) => {
      const r = await fetch(url, { headers: { authorization: a } });
      return { s: r.status, b: await r.text() };
    }, [u, auth] as const);

  const tpl = await get('/cortex-api/compound-recipe-templates');
  fs.writeFileSync(`${OUT}/templates.json`, `// ${tpl.s}\n${tpl.b}`);
  const tplOff = await get('/cortex-api/compound-recipe-templates?active=false');
  fs.writeFileSync(`${OUT}/templates-inactive.json`, `// ${tplOff.s}\n${tplOff.b}`);
  const pub = await get('/cortex-api/compound-recipes/published');
  fs.writeFileSync(`${OUT}/published.json`, `// ${pub.s}\n${pub.b}`);
  console.log('templates', tpl.s, tpl.b.length, 'inactive', tplOff.s, tplOff.b.length, 'published', pub.s, pub.b.length);

  // รายการยาทั้งหมด → id แล้วอ่านรายละเอียดทีละตัว (compoundable / vehicle อยู่ใน medicationData)
  const ids: number[] = [];
  const bad: string[] = [];
  for (let p = 1; p < 400; p++) {
    const r = await get(`/cortex-api/medications?page=${p}&perPage=100&sort=updatedAt.desc&categoryOrderType=MEDICATION`);
    if (r.s !== 200) { bad.push(`page ${p} ${r.s}`); continue; }
    const j = JSON.parse(r.b) as { data: { id: number }[]; meta?: { total?: number; lastPage?: number } };
    if (p === 1) fs.writeFileSync(`${OUT}/list-p1.json`, r.b.slice(0, 20000));
    if (!j.data?.length) break;
    ids.push(...j.data.map((x) => x.id));
    if (j.data.length < 100) break;
  }
  console.log('ids', ids.length, 'bad', bad.join(','));
  const hits: string[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const part = await Promise.all(ids.slice(i, i + 10).map((id) => get(`/cortex-api/medications/${id}`).then((r) => ({ id, r }))));
    for (const { id, r } of part) {
      if (r.s !== 200) { bad.push(`med ${id} ${r.s}`); continue; }
      const d = (JSON.parse(r.b) as { data: { code?: string; active?: boolean; info?: { th?: { name?: string } }; medicationData?: { compoundable?: boolean; vehicle?: boolean } } }).data;
      const m = d.medicationData ?? {};
      if (m.compoundable || m.vehicle) hits.push(`${id} ${d.code} active=${d.active} comp=${!!m.compoundable} veh=${!!m.vehicle} | ${d.info?.th?.name ?? ''}`);
    }
  }
  fs.writeFileSync(`${OUT}/scan.txt`, [`ids ${ids.length} hits ${hits.length}`, ...hits, '--- bad', ...bad].join('\n'));
  console.log('hits', hits.length, 'bad', bad.length);
});
