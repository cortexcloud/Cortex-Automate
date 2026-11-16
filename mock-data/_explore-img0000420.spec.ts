/**
 * สำรวจ: IMG0000420 (Cephalometry ดิจิทัล) กด "เพิ่มลงตะกร้า" แล้วระบบเงียบ (SBH Prod 14 พ.ย. 2026 · Retest UAT-ER-01-1 / 09)
 * ใช้: EXPLORE_VISIT="<HN>,<VN>,<EN>" npx playwright test -c playwright.sbh-prod.config.ts _explore-img0000420 --headed
 * เปิด One Day Order ของผู้ป่วยทดสอบ → เลือก IMG0000420 → กดเพิ่มลงตะกร้า 1 ครั้ง → จดทุก request / console / ข้อความบนจอ 15 วิ
 * ไม่กดส่งคำสั่ง · อ่าน imaging-categories (orderFormId) ประกอบ
 */
import { gotoVisit } from './uat-play';
import { expect, test } from './fixtures';

const [hn, vn, en] = (process.env.EXPLORE_VISIT ?? '').split(',').map((s) => s.trim());
const CODE = process.env.EXPLORE_CODE ?? 'IMG0000420';

test('สำรวจ IMG0000420 เพิ่มลงตะกร้า', async ({ page }) => {
  test.skip(!en, 'ไม่ได้ระบุ EXPLORE_VISIT');
  test.setTimeout(5 * 60_000);
  let auth = '';
  page.on('request', (r) => { const a = r.headers()['authorization']; if (a) auth = a; });
  await gotoVisit(page, { hn, vn, en });

  const main = page.getByRole('main');
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  await expect(async () => {
    if (!(await search.isVisible())) await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: 'One Day Order' }).click({ force: true, timeout: 10_000 });
    await expect(search).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(3_000);
    await expect(search).toBeVisible();
  }).toPass({ timeout: 150_000 });
  await main.getByRole('heading', { name: 'Order', exact: true }).click().catch(() => undefined);

  const cats = await page.evaluate(async (a) => {
    const r = await fetch('/cortex-api/imaging-categories?active=true', { headers: a ? { authorization: a } : {} });
    return { status: r.status, body: (await r.text()).slice(0, 3000) };
  }, auth);
  console.log(`imaging-categories ${cats.status}: ${cats.body}`);

  await search.fill(CODE);
  const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: `[${CODE}]` }).first();
  await expect(option).toBeVisible({ timeout: 30_000 });
  console.log(`ตัวเลือก: ${(await option.innerText()).replace(/\s+/g, ' ')}`);
  await option.click();
  await page.waitForTimeout(5_000);

  const log: string[] = [];
  page.on('request', (r) => { if (!/\.(js|css|png|svg|woff2?)(\?|$)/.test(r.url())) log.push(`→ ${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} ${r.method() === 'POST' ? (r.postData() ?? '').slice(0, 300) : ''}`); });
  page.on('response', (r) => { if (!/\.(js|css|png|svg|woff2?)(\?|$)/.test(r.url())) log.push(`← ${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(`console.${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => log.push(`pageerror: ${e.message.slice(0, 300)}`));

  const add = page.getByRole('button', { name: 'plus เพิ่มลงตะกร้า' });
  console.log(`ปุ่มเพิ่มลงตะกร้า: visible ${await add.isVisible()} · enabled ${await add.isEnabled()}`);
  await page.screenshot({ path: test.info().outputPath('before-add.png') });
  await add.click();
  await page.waitForTimeout(15_000);
  await page.screenshot({ path: test.info().outputPath('after-add.png') });
  const alerts = await page.locator('.ant-message, .ant-notification, .ant-modal:visible, .ant-form-item-explain-error').allInnerTexts().catch(() => []);
  console.log(`ข้อความบนจอหลังกด: ${alerts.map((t) => t.replace(/\s+/g, ' ')).filter(Boolean).join(' ‖ ') || '(ไม่มี)'}`);
  const rows = await main.getByRole('row').filter({ hasText: `[${CODE}]` }).count();
  console.log(`แถว ${CODE} ในตะกร้า: ${rows}`);
  console.log(`เหตุการณ์หลังกด (${log.length}):\n${log.join('\n')}`);
});
