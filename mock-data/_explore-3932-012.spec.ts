import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from './fixtures';
import { trackAuthorization } from '../helpers/functions/er-report';

// สำรวจชั่วคราว (อ่านอย่างเดียว · ลบเมื่อเขียน spec จริงเสร็จ) — SBH-3932 TC-012 เมนู "รายการคัดกรอง" ใช้ API อะไร + ผู้ป่วย OPD ที่มีข้อมูล
// รัน: npx playwright test -c playwright.sbh-dev.mock.config.ts _explore-3932-012 --headed --project=chrome --no-deps
const OUT = path.join(__dirname, '../.cache/3932/explore-012');
const HNS = (process.env.EXP_HNS ?? '6950082,6950078').split(',');

test('สำรวจเมนู รายการคัดกรอง (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  mkdirSync(OUT, { recursive: true });
  const auth = trackAuthorization(page);
  const log: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!/cortex-api|graphql|api\//.test(u.pathname)) return;
    const body = r.postData() ?? '';
    const op = /"operationName":"(\w+)"/.exec(body)?.[1] ?? (/"query":"\s*(\w+\s+\w+)/.exec(body)?.[1] ?? '') + ' ' + (/"variables":(\{[^}]{0,160})/.exec(body)?.[1] ?? '');
    if (r.method() !== 'GET' && !/graphql/.test(u.pathname)) log.push(`!! WRITE ${r.method()} ${u.pathname}`);
    if (/mutation/.test(body)) log.push(`!! MUTATION ${op}`);
    log.push(`${r.method()} ${u.pathname}${u.search.slice(0, 120)} ${op}`);
  });
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const flag = await page.request.get('/cortex-api/feature-flags?key=linked_hn_history', { headers: { authorization: auth() } });
  const asset = await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /\/assets\/index-/.test(s)) ?? '-');
  log.push(`FLAG ${flag.status()} ${await flag.text()} · ${asset}`);
  if (process.env.EXP_APP === '1') {
    // แอปคิวคัดกรอง — ดูอย่างเดียว ไม่กดปุ่มใด
    for (const url of ['/cortex/screening/list', '/cortex/screening']) {
      await page.goto(url);
      await page.waitForTimeout(15_000);
      const name = url.replace(/\W+/g, '_');
      writeFileSync(path.join(OUT, `app${name}.txt`), (await page.locator('body').innerText()).replace(/\d{13}/g, '(เลข)'));
      writeFileSync(path.join(OUT, `app${name}.html`), await page.locator('body').innerHTML());
      await page.screenshot({ path: path.join(OUT, `app${name}.png`) });
      log.push(`APP ${url} → ${page.url()}`);
    }
    // เปิด dropdown จุดคัดกรองดูตัวเลือก (ไม่กด ส่ง)
    await page.locator('.ant-select').filter({ hasText: 'เลือกจุดคัดกรอง' }).last().click();
    await page.waitForTimeout(3_000);
    log.push('OPTIONS ' + (await page.locator('.ant-select-item-option').allInnerTexts()).join(' | '));
    writeFileSync(path.join(OUT, 'app-select.html'), await page.locator('body').innerHTML());
    await page.screenshot({ path: path.join(OUT, 'app-options.png') });
    await page.keyboard.press('Escape');
    await page.goto('/cortex/apps');
    await page.waitForTimeout(8_000);
    writeFileSync(path.join(OUT, 'apps.txt'), await page.locator('body').innerText());
    writeFileSync(path.join(OUT, 'requests.log'), log.join('\n'));
    return;
  }
  for (const hn of HNS) {
    log.push(`===== HN ${hn}`);
    await page.goto(`/cortex/next/patients/${hn}?views=screeningHistory`);
    await expect(page.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(12_000);
    const text = (await page.getByRole('main').innerText()).replace(/\d{13}/g, '(เลข)');
    writeFileSync(path.join(OUT, `${hn}.txt`), text);
    await page.screenshot({ path: path.join(OUT, `${hn}.png`) });
  }
  writeFileSync(path.join(OUT, 'requests.log'), log.join('\n'));
});
