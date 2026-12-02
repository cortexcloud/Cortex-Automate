// ไล่สาเหตุ: แบบคัดกรอง OPD รุ่นใหม่บันทึกแล้วข้อมูลไม่ขึ้น (SBH Dev 27 พ.ย. 2026 · TORM-OPD รายที่ 1 HN 6926356
// แถบเหลือง "พบผลการบันทึกแล้ว แต่ข้อมูลฉบับร่างหรือรุ่นข้อมูลยังต้องตรวจสอบ" · ทุกส่วนว่าง แต่ API saves ตอบ 2xx)
// ทำ: (ถ้าไม่อยู่แท็บคำขอ Walk-in และ DEBUG_OPEN=1 → เปิด Visit Walk-in ให้) → preAssessmentFromWalkIn → ปิดแล้วเปิดฟอร์มใหม่ดูว่าข้อมูลค้างไหม
// จด request / response ของ clinical-form-groups ทุกตัว (method · path · status · body ย่อ) + ภาพแต่ละจังหวะ
// รัน: SBH_DEV_IP=192.168.101.214 EXPLORE_HN=<HN> npx playwright test -c playwright.sbh-dev.mock.config.ts _debug-opd-preassess-save --headed
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from './fixtures';
import { selectOpdUnit } from '../helpers/functions/opd-activity';
import { OPD, openWalkInVisit, preAssessmentFromWalkIn } from './bizsim-opd';

test('ไล่สาเหตุแบบคัดกรอง OPD บันทึกไม่ติด', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const hn = process.env.EXPLORE_HN ?? '';
  expect(hn, 'ตั้ง EXPLORE_HN').toBeTruthy();
  const outDir = path.join(__dirname, '..', '.cache', `debug-preassess-${hn}`);
  fs.mkdirSync(outDir, { recursive: true });
  const log: string[] = [];
  const note = (s: string) => {
    log.push(s);
    console.log(s);
  };
  page.on('response', async (res) => {
    const url = new URL(res.url());
    if (!/clinical-form|contribution|\/saves|form-state|form-groups/.test(url.pathname)) return;
    const req = res.request();
    let body = '';
    try {
      body = (await res.text()).replace(/\s+/g, ' ').slice(0, 800);
    } catch {
      body = '(อ่าน body ไม่ได้)';
    }
    const post = (req.postData() ?? '').replace(/\s+/g, ' ').slice(0, 600);
    note(`[${new Date().toISOString().slice(11, 19)}] ${req.method()} ${url.pathname}${url.search} → ${res.status()}\n   REQ ${post}\n   RES ${body}`);
  });
  const shot = async (name: string) => page.screenshot({ path: path.join(outDir, `${name}.png`) });

  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  const main = page.getByRole('main');
  await main.getByPlaceholder('ค้นหา HN').waitFor({ timeout: 120_000 });
  const row = main.locator('tr.ant-table-row').filter({ hasText: hn }).first();
  const inWalkIn = await expect(async () => {
    await main.getByRole('tab', { name: /^คำขอ Walk-in/ }).click();
    await expect(row).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 45_000 }).then(() => true, () => false);
  note(`HN ${hn} อยู่แท็บคำขอ Walk-in: ${inWalkIn}`);
  if (!inWalkIn) {
    expect(process.env.DEBUG_OPEN, 'ไม่อยู่แท็บคำขอ Walk-in — ตั้ง DEBUG_OPEN=1 ถ้าจะให้เปิด Visit Walk-in').toBe('1');
    const v = await openWalkInVisit(page, hn);
    note(`เปิด Visit Walk-in: ${v.vn} · ${v.en}`);
  }

  // ฟอร์มเปิดเปล่าก่อนกรอก
  try {
    await preAssessmentFromWalkIn(page, hn, 'ไข้ ไอ เจ็บคอ 2 วัน มีน้ำมูกใส ไม่หอบเหนื่อย ทานยาลดไข้แล้วไม่ดีขึ้น');
    note('preAssessmentFromWalkIn: จบโดยไม่ error');
  } catch (e) {
    note(`preAssessmentFromWalkIn error: ${(e as Error).message.slice(0, 500)}`);
  }
  const drawer = page.getByRole('dialog').filter({ hasText: 'แบบคัดกรอง' }).first();
  await shot('1-after-save');
  note(`DRAWER หลังบันทึก: ${(await drawer.innerText().catch(() => '')).replace(/\n+/g, ' ¦ ').slice(0, 2500)}`);
  await page.waitForTimeout(8_000);
  await shot('2-after-save-8s');

  // ปิด แล้วเปิดใหม่ ดูว่าข้อมูลค้างอยู่ไหม
  await page.keyboard.press('Escape');
  await page.waitForTimeout(3_000);
  await main.getByRole('tab', { name: /^คำขอ Walk-in/ }).click();
  await row.getByRole('button', { name: 'แบบคัดกรอง' }).click().catch((e) => note(`เปิดฟอร์มซ้ำไม่ได้: ${(e as Error).message.slice(0, 200)}`));
  await page.waitForTimeout(10_000);
  await shot('3-reopen');
  note(`DRAWER เปิดใหม่: ${(await drawer.innerText().catch(() => '')).replace(/\n+/g, ' ¦ ').slice(0, 2500)}`);
  fs.writeFileSync(path.join(outDir, 'network.log'), log.join('\n'));
  console.log(`ผลอยู่ที่ ${outDir}`);
});
