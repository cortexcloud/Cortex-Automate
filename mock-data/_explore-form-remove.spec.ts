import { expect } from '@playwright/test';
import { test } from './fixtures';
import { careMenu, gotoVisit } from './uat-play';

// สำรวจชั่วคราว (อ่านอย่างเดียว · ไม่กดลบ / ยกเลิก): หน้า EMR มีแท็บ "Trauma Detail For Pher Plus" ซ้ำ 2 อัน (กลุ่มเปล่า + กลุ่มที่บันทึก) — มีเมนูลบไหม · 9 พ.ย. 2026
// รัน: EXPLORE_VISIT=6904939,V6911095079,E6911095756 npx playwright test -c playwright.sbh-prod.config.ts _explore-form-remove --headed
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

test('สำรวจเมนูลบฟอร์มซ้ำในหน้า EMR (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(6 * 60_000);
  const [hn, vn, en] = (process.env.EXPLORE_VISIT ?? '').split(',');
  await gotoVisit(page, { hn, vn, en });
  const main = page.getByRole('main');
  await careMenu(page, 'EMR', main.getByText(/^ER triage$/).first());
  await page.waitForTimeout(4_000);
  const tabs = main.getByText('Trauma Detail For Pher Plus', { exact: true }).filter({ visible: true });
  console.log(`  ข้อความ "Trauma Detail For Pher Plus" บนจอ: ${await tabs.count()}`);
  await tabs.first().click();
  await page.waitForTimeout(4_000);
  await page.screenshot({ path: 'clips/_explore-ipd/emr-pher-first.png' });
  const buttons = (await main.getByRole('button').filter({ visible: true }).allInnerTexts()).map(norm).filter(Boolean);
  console.log(`  ปุ่มบนจอ (แท็บแรก): ${[...new Set(buttons)].join(' | ').slice(0, 1500)}`);
  console.log(`  ข้อความแผง: ${norm(await main.innerText()).slice(0, 1200)}`);
  // ปุ่ม ⋮ ท้ายแถวหัวฟอร์ม (ข้าง "วันเวลาที่ปฏิบัติ") — เปิดดูรายการแล้ว Escape (ไม่กดรายการ)
  const performed = main.getByText(/วันเวลาที่ปฏิบัติ/).filter({ visible: true }).first();
  const kebab = performed.locator('xpath=following::*[self::button or @role="button"][1]');
  console.log(`  ปุ่มถัดจาก วันเวลาที่ปฏิบัติ: ${await kebab.count()} · html ${norm(await kebab.evaluate((e) => e.outerHTML).catch(() => '-')).slice(0, 300)}`);
  await kebab.click().catch((e: Error) => console.log(`  กดไม่ได้: ${e.message.split('\n')[0]}`));
  await page.waitForTimeout(1_500);
  const items = (await page.locator('.ant-dropdown:visible, .ant-popover:visible, [role="menu"]:visible').allInnerTexts()).map(norm);
  console.log(`  เมนู ⋮: ${items.join(' | ') || '(ไม่มีเมนู)'}`);
  await page.screenshot({ path: 'clips/_explore-ipd/emr-pher-menu.png' });
  await page.keyboard.press('Escape');
  await expect(main).toBeVisible();
});
