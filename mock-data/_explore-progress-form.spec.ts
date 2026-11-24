// สำรวจ (ไม่กรอก · ไม่บันทึก): เลือก Doctor Progress Note ในแท็บ "สร้างฟอร์ม" แล้วดูว่าฟอร์มหาย / ช่องเลือกเด้งกลับตอนไหน — SBH Prod 16 พ.ย. 2026
// หลัง deploy วันนี้ TORM-REAL-FULL ขั้น Progress Note ล้ม 2 รอบ · รัน: EXPLORE_VISIT=<HN,VN,EN> npx playwright test -c playwright.sbh-prod.config.ts _explore-progress-form --headed
import { expect, test } from './fixtures';
import { careMenu, gotoVisit, options, pick } from './uat-play';

test('สำรวจการเลือก Doctor Progress Note ในแท็บ สร้างฟอร์ม', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const [hn, vn, en] = (process.env.EXPLORE_VISIT ?? '').split(',');
  expect(en, 'ตั้ง EXPLORE_VISIT=<HN,VN,EN>').toBeTruthy();
  page.on('response', (r) => {
    if (/clinical-form|composition|contribution/.test(r.url()) && r.request().method() !== 'GET') console.log(`  API ${r.request().method()} ${new URL(r.url()).pathname} → ${r.status()}`);
  });
  await gotoVisit(page, { hn, vn, en });
  const main = page.getByRole('main');
  await careMenu(page, 'สร้างฟอร์ม', main.getByText('เลือกฟอร์ม', { exact: true }).first());
  const select = main.locator('.ant-select').filter({ hasText: /^(เลือก|Doctor Progress Note)$/ }).filter({ visible: true }).last();
  console.log(`ก่อนเลือก: select มองเห็น ${await select.isVisible()} · ข้อความ "${(await select.innerText().catch(() => '')).trim()}"`);
  await pick(select);
  await page.waitForTimeout(1_000);
  const option = options(page).filter({ hasText: /^Doctor Progress Note$/ }).first();
  console.log(`option มองเห็น ${await option.isVisible().catch(() => false)}`);
  await pick(option);
  const heading = main.getByRole('heading', { name: 'Doctor Progress Note' });
  const editors = main.locator('[contenteditable="true"]');
  for (let s = 0; s < 30; s += 2) {
    const text = (await main.locator('.ant-select').filter({ visible: true }).allInnerTexts().catch(() => [])).map((t) => t.trim()).join(' / ');
    console.log(`t+${s}s heading ${await heading.isVisible().catch(() => false)} · editors ${await editors.filter({ visible: true }).count()} · selects: ${text}`);
    await page.waitForTimeout(2_000);
  }
  await page.screenshot({ path: test.info().outputPath('after-select.png') });
});
