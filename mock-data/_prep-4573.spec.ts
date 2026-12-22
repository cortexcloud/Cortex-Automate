import fs from 'node:fs';
import path from 'node:path';
import type { Page, Route } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { MEDICATION_MASTER_URL } from '../helpers/functions/medication-master';
import { expect, test } from './fixtures';

// เตรียมข้อมูล SBH-4573 (Icon เอกสาร จ2) บน SBH Dev — ผู้ใช้ตอบ 20 ธ.ค. 2026:
//   ตั้ง "หมวดบัญชียา" (nlemId) ของ MED0000247 liposomal AMPHOTERICIN B 50 MG (UC) เป็น จ(2) แล้วคืนค่าเดิม (ว่าง) ท้ายงาน
// บันทึกหน้าแก้ไขทะเบียนยาเคยเขียนทับช่องที่ไม่ได้แก้ (medicationNote หาย — screens/pharmacy-refill.md) →
//   ดักคำสั่ง PUT ก่อนส่ง เทียบกับ GET ก่อนแก้ (.cache/4573/med247-before.json) · DRY=1 = ไม่ส่งจริง (จดเนื้อหาลงไฟล์)
//   ส่งจริงเฉพาะเมื่อ medicationNote / documents เท่าเดิม ไม่งั้นหยุด
// รัน: npx playwright test -c playwright.sbh-dev.mock.config.ts _prep-4573 --headed --no-deps --project=chrome --grep "@PREP4573-J2( |$)"
//      (คืนค่า: --grep "@PREP4573-RESTORE")

const PRODUCT_ID = Number(process.env.PRODUCT_ID ?? 46156);
const NLEM_J2_ID = 6; // จ(2) · medicationSourceCode ED (GET /cortex-api/medication-master/reference-data)
const DIR = path.join(__dirname, '..', '.cache', '4573');
const DRY = process.env.DRY === '1';

test.use({ serviceWorkers: 'block' });

async function getMed(page: Page, auth: () => string) {
  const r = await page.request.get(`/cortex-api/medications/${PRODUCT_ID}`, { headers: { authorization: auth() } });
  expect(r.status(), 'GET ยาต้องได้ 200').toBe(200);
  const j = await r.json();
  return j.data ?? j;
}

async function setNlem(page: Page, target: number | null, tag: string) {
  fs.mkdirSync(DIR, { recursive: true });
  const auth = trackAuthorization(page);
  await page.goto(MEDICATION_MASTER_URL);
  await expect.poll(() => { try { return !!auth(); } catch { return false; } }, { timeout: 90_000 }).toBe(true);
  const before = await getMed(page, auth);
  fs.writeFileSync(path.join(DIR, `get-before-${tag}.json`), JSON.stringify(before, null, 1));
  const note = before?.medicationData?.medicationNote;
  let sent = false;
  let putBody: any;
  page.on('request', (r) => { if (r.method() !== 'GET') console.log(`  [req] ${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
  await page.route(new RegExp(`/cortex-api/medications/${PRODUCT_ID}(\\?|$)`), async (route: Route) => {
    if (!['PUT', 'PATCH'].includes(route.request().method())) return route.continue();
    putBody = route.request().postDataJSON();
    fs.writeFileSync(path.join(DIR, `put-${tag}${DRY ? '-dry' : ''}.json`), JSON.stringify(putBody, null, 1));
    const md = putBody?.medicationData ?? putBody;
    const sameNote = (md?.medicationNote ?? null) === (note ?? null);
    console.log(`  PUT nlemId=${JSON.stringify(md?.nlemId ?? putBody?.nlemId)} · medicationNote เท่าเดิม=${sameNote}`);
    if (DRY || !sameNote) return route.abort();
    sent = true;
    return route.continue();
  });
  await page.goto(`${MEDICATION_MASTER_URL}/${PRODUCT_ID}/edit`);
  await expect(page.locator('button#active[role="switch"]')).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(3_000);
  const tabs = page.getByRole('tab');
  const field = page.locator('#nlemId');
  for (let i = 0; i < (await tabs.count()) && !(await field.isVisible()); i++) {
    await tabs.nth(i).click();
    await page.waitForTimeout(800);
  }
  await expect(field, 'ต้องเจอช่อง หมวดบัญชียา (#nlemId)').toBeVisible();
  const item = page.locator('.ant-form-item').filter({ has: field }).first();
  console.log('  ช่องเดิม:', (await item.innerText()).replace(/\s+/g, ' '));
  if (target === null) {
    await item.hover();
    const clear = item.locator('.ant-select-clear');
    if (await clear.isVisible()) await clear.click();
  } else {
    await field.click();
    await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: /^จ\(2\)/ }).first().click();
  }
  console.log('  ช่องใหม่:', (await item.innerText()).replace(/\s+/g, ' '));
  await page.screenshot({ path: path.join(DIR, `form-${tag}.png`) });
  await page.getByRole('button', { name: 'บันทึก', exact: true }).first().click();
  const ok = await expect.poll(() => putBody !== undefined, { timeout: 20_000 }).toBe(true).then(() => true, () => false);
  if (!ok) {
    const errs = await page.locator('.ant-form-item-explain-error:visible, .ant-message-notice, .ant-notification-notice').allInnerTexts();
    const tabTitles = await page.locator('[role=tab]').evaluateAll((els) => els.map((e) => `${(e.textContent ?? '').trim()}|${e.getAttribute('title') ?? ''}|${e.querySelector('[title]')?.getAttribute('title') ?? ''}`));
    console.log('  ข้อความ error:', JSON.stringify(errs));
    console.log('  แท็บ:', JSON.stringify(tabTitles));
    await page.screenshot({ path: path.join(DIR, `nosave-${tag}.png`) });
    throw new Error('กดบันทึกแล้วไม่มีคำสั่ง PUT');
  }
  await page.waitForTimeout(3_000);
  if (!DRY) {
    expect(sent, 'ไม่ส่ง PUT เพราะ medicationNote ไม่ตรง — ดู put-*.json').toBe(true);
    const after = await getMed(page, auth);
    fs.writeFileSync(path.join(DIR, `get-after-${tag}.json`), JSON.stringify(after, null, 1));
    expect(after?.medicationData?.medicationNote ?? null).toBe(note ?? null);
  }
}

test('@PREP4573-J2 ตั้งหมวดบัญชียา จ(2) ให้ MED0000247', async ({ page }) => {
  test.setTimeout(240_000);
  await setNlem(page, NLEM_J2_ID, 'j2');
});

test('@PREP4573-RESTORE คืนหมวดบัญชียาของ MED0000247 เป็นว่าง', async ({ page }) => {
  test.setTimeout(240_000);
  await setNlem(page, null, 'restore');
});
