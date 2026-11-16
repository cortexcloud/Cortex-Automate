import { gotoErDashboard } from '../helpers/functions/er';
import { trackAuthorization } from '../helpers/functions/er-report';
import { test } from './fixtures';

// สำรวจชั่วคราว (อ่านอย่างเดียว): ผู้ป่วยที่ลงทะเบียนพร้อมรูปโปรไฟล์ — ระบบเก็บรูปไว้ไหม (หัวจอแสดงไอคอนคนเปล่า · TORM-REAL 9 พ.ย. 2026)
// รัน: EXPLORE_NAME=สมพงษ์ npx playwright test -c playwright.sbh-prod.config.ts _explore-patient-photo --headed
test('สำรวจรูปโปรไฟล์ผู้ป่วย (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const authorization = trackAuthorization(page);
  await gotoErDashboard(page);
  const name = process.env.EXPLORE_NAME ?? 'สมพงษ์';
  const res = await page.request.get(`/new-demographic-api/patients?filter[name][startsWith]=${encodeURIComponent(name)}&perPage=20`, { headers: { authorization: authorization() } });
  console.log(`  search ${res.status()}`);
  const body = (await res.json()) as { data: Record<string, unknown>[] };
  for (const p of body.data) {
    const keys = Object.keys(p);
    const photoKeys = keys.filter((k) => /photo|image|avatar|picture|profile/i.test(k));
    console.log(`  ${p.hn} ${p.firstName} ${p.familyName} · keys: ${keys.join(', ')}`);
    for (const k of photoKeys) console.log(`    ${k} = ${JSON.stringify(p[k]).slice(0, 200)}`);
  }
  // รูปที่หัวจอผู้ป่วย
  const hn = String(body.data[0]?.hn ?? '');
  if (hn) {
    await page.goto(`/cortex/next/patients/${hn}`);
    await page.waitForTimeout(8_000);
    const imgs = await page.locator('img').evaluateAll((els) => els.slice(0, 15).map((e) => `${(e as HTMLImageElement).src.slice(0, 120)} (${(e as HTMLImageElement).naturalWidth}x${(e as HTMLImageElement).naturalHeight})`));
    console.log(`  img บนหน้า HN ${hn}:\n    ${imgs.join('\n    ')}`);
  }
});
