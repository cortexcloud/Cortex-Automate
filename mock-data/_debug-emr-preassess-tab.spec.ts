// อ่านอย่างเดียว: EMR OPD แท็บ "ฟอร์มคัดกรอง" แสดงแบบคัดกรองที่บันทึกจากแท็บคำขอ Walk-in ไหม (SBH Dev 27 พ.ย. 2026 · ผู้ใช้แจ้งรายที่ 1 ไม่เห็น)
// จด request ที่แท็บนี้เรียก (clinical-form / contribution / pre-assessment) + ภาพ + ข้อความในแท็บ — ไม่กรอก ไม่กดบันทึก
// รัน: SBH_DEV_IP=192.168.101.214 EXPLORE_HN=6926356 EXPLORE_FAMILY=พึ่งบุญประเสริฐ npx playwright test -c playwright.sbh-dev.mock.config.ts _debug-emr-preassess-tab --headed --project=chrome --no-deps
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from './fixtures';
import { OPD } from './bizsim-opd';
import { opdListRow, selectOpdUnit } from '../helpers/functions/opd-activity';

test('EMR แท็บฟอร์มคัดกรอง', async ({ page }) => {
  test.setTimeout(6 * 60_000);
  const hn = process.env.EXPLORE_HN ?? '';
  const family = process.env.EXPLORE_FAMILY ?? '';
  expect(hn && family, 'ตั้ง EXPLORE_HN + EXPLORE_FAMILY').toBeTruthy();
  const outDir = path.join(__dirname, '..', '.cache', `debug-emr-${hn}`);
  fs.mkdirSync(outDir, { recursive: true });
  const log: string[] = [];
  page.on('response', async (res) => {
    const url = new URL(res.url());
    if (!/clinical-form|contribution|pre-assess|composition|form-group|questionnaire/i.test(url.pathname + url.search)) return;
    const body = await res.text().then((t) => t.replace(/\s+/g, ' ').slice(0, 300), () => '');
    log.push(`${res.request().method()} ${url.pathname}${url.search} → ${res.status()} · ${body}`);
  });
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  await (await opdListRow(page, hn)).getByText(family).first().click();
  await page.waitForURL(/preset=opdV2/, { timeout: 90_000 });
  const tabName = process.env.EXPLORE_TAB ?? 'General OPD Pre-Assessment';
  const main = page.getByRole('main');
  await expect(main.getByRole('tab', { name: tabName })).toBeVisible({ timeout: 90_000 });
  log.push(`--- กดแท็บ ${tabName} ${new Date().toISOString().slice(11, 19)}`);
  await main.getByRole('tab', { name: tabName }).click();
  await page.waitForTimeout(15_000);
  await page.screenshot({ path: path.join(outDir, '1-emr-tab.png') });
  const tabs = await main.getByRole('tab').allInnerTexts();
  log.push(`แท็บทั้งหมด: ${tabs.map((t) => t.trim()).join(' | ')}`);
  const panel = main.locator('.ant-tabs-tabpane-active').first();
  log.push(`ข้อความในแท็บ: ${(await panel.innerText().catch(() => '')).replace(/\n+/g, ' ¦ ').slice(0, 2000)}`);
  log.push(`มี sbh-general-opd-pre-assessment-v2: ${await page.locator('sbh-general-opd-pre-assessment-v2').count()}`);
  await panel.evaluate((el) => el.scrollTo?.(0, 900)).catch(() => undefined);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(2_000);
  await page.screenshot({ path: path.join(outDir, '2-emr-tab-scroll.png') });
  fs.writeFileSync(path.join(outDir, 'log.txt'), log.join('\n'));
  console.log(log.join('\n'));
});
