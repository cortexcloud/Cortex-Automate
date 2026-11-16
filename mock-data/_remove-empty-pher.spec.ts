import { expect, type Page } from '@playwright/test';
import { gotoErDashboard } from '../helpers/functions/er';
import { trackAuthorization } from '../helpers/functions/er-report';
import { test } from './fixtures';
import { careMenu, gotoVisit } from './uat-play';

// ครั้งเดียว (ผู้ใช้สั่ง 9 พ.ย. 2026 "กดได้"): นำฟอร์ม "Trauma Detail For Pher Plus" ฉบับเปล่าที่ซ้ำออก (หน้า EMR · ⋮ → นำรายการออก)
// ฉบับเปล่าเกิดตอน Claude เปิดฟอร์มสำรวจตัวเลือก · ฉบับที่มีข้อมูล (บันทึก 11:55) ต้องอยู่ครบ — ตรวจก่อน / หลังด้วย API
// ตรวจก่อนกด: แท็บที่เลือกต้องเป็นฟอร์มเปล่า (ช่อง ดูแลการหายใจ ว่าง · ไม่มี "บันทึกจากแบบฟอร์มนี้") ไม่ใช่ = หยุด
// รัน: REMOVE_VISIT=6904939,V6911095079,E6911095756 npx playwright test -c playwright.sbh-prod.config.ts _remove-empty-pher --headed
const FORM = 'Trauma Detail For Pher Plus';
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

async function pherGroups(page: Page, auth: string, en: string) {
  const res = await page.request.get(`/cortex-api/clinical-form-groups?encounterId=${en}&mode=committed&page=1&pageSize=100`, { headers: { authorization: auth } });
  const items = ((await res.json()) as { items?: { groupId: string; structure?: { name?: string }; occurrences?: unknown[] }[] }).items ?? [];
  return items.filter((g) => g.structure?.name === FORM).map((g) => ({ groupId: g.groupId, occurrences: g.occurrences?.length ?? 0 }));
}

test('นำฟอร์ม Trauma Detail For Pher Plus ฉบับเปล่าที่ซ้ำออก', async ({ page }) => {
  test.setTimeout(6 * 60_000);
  const [hn, vn, en] = (process.env.REMOVE_VISIT ?? '').split(',');
  const authorization = trackAuthorization(page);
  await gotoErDashboard(page);
  const before = await pherGroups(page, authorization(), en);
  console.log(`  ก่อน: ${JSON.stringify(before)}`);
  expect(before.filter((g) => g.occurrences === 0).length, 'ต้องมีฉบับเปล่า 1 ฉบับ').toBe(1);
  expect(before.filter((g) => g.occurrences > 0).length, 'ต้องมีฉบับที่มีข้อมูล 1 ฉบับ').toBe(1);

  await gotoVisit(page, { hn, vn, en });
  const main = page.getByRole('main');
  await careMenu(page, 'EMR', main.getByText(/^ER triage$/).first());
  await page.waitForTimeout(4_000);
  const tabs = main.getByText(FORM, { exact: true }).filter({ visible: true });
  expect(await tabs.count(), 'ต้องมีแท็บฟอร์มนี้ 2 แท็บ').toBeGreaterThanOrEqual(2);

  // หาแท็บที่เป็นฉบับเปล่า (ลองทีละแท็บ)
  let found = -1;
  for (let i = 0; i < (await tabs.count()) && found < 0; i++) {
    await tabs.nth(i).click();
    await page.waitForTimeout(4_000);
    const breathing = page.locator('er-trauma-detail-pher-plus-v1').first().getByRole('combobox', { name: 'ดูแลการหายใจ', exact: true });
    const value = await breathing.inputValue({ timeout: 15_000 }).catch(() => '?');
    const savedText = await main.getByText(/บันทึกจากแบบฟอร์มนี้/).filter({ visible: true }).count();
    console.log(`  แท็บ ${i + 1}: ดูแลการหายใจ="${value}" · บันทึกจากแบบฟอร์มนี้ ${savedText}`);
    if (value === '' && savedText === 0) found = i;
  }
  expect(found, 'ต้องเจอแท็บฉบับเปล่า').toBeGreaterThanOrEqual(0);
  await page.screenshot({ path: 'clips/_explore-ipd/remove-before.png' });

  const writes: string[] = [];
  page.on('response', (r) => {
    if (r.request().method() !== 'GET' && /cortex-api/.test(r.url())) writes.push(`${r.request().method()} ${new URL(r.url()).pathname} → ${r.status()}`);
  });
  const kebab = main.getByText(/วันเวลาที่ปฏิบัติ/).filter({ visible: true }).first().locator('xpath=following::*[self::button or @role="button"][1]');
  await expect(kebab).toHaveAttribute('aria-label', 'การดำเนินการเพิ่มเติมของรายการ');
  await kebab.click();
  const remove = page.locator('.ant-dropdown:visible').getByText('นำรายการออก', { exact: true }).first();
  await expect(remove).toBeVisible({ timeout: 10_000 });
  await remove.click();
  await page.waitForTimeout(1_500);
  const dialog = page.locator('.ant-modal:visible, [role="dialog"]:visible, .ant-popconfirm:visible, .ant-popover:visible').last();
  if (await dialog.isVisible().catch(() => false)) {
    const text = norm(await dialog.innerText());
    console.log(`  หน้าต่างยืนยัน: ${text.slice(0, 400)}`);
    await page.screenshot({ path: 'clips/_explore-ipd/remove-confirm.png' });
    const ok = dialog.getByRole('button', { name: /ยืนยัน|นำออก|นำรายการออก|ตกลง|ลบ|OK/ }).last();
    await expect(ok).toBeVisible();
    console.log(`  กด: ${norm(await ok.innerText())}`);
    await ok.click();
  } else console.log('  ไม่มีหน้าต่างยืนยัน');
  await page.waitForTimeout(5_000);
  await page.screenshot({ path: 'clips/_explore-ipd/remove-after.png' });
  console.log(`  คำสั่งที่ส่ง: ${writes.join(' | ') || '(ไม่มี)'}`);

  // ถ้ามีปุ่ม บันทึก ที่ต้องกดเพื่อยืนยันการนำออก — จดไว้ ไม่กดเอง
  const after = await pherGroups(page, authorization(), en);
  console.log(`  หลัง: ${JSON.stringify(after)}`);
  console.log(`  แท็บฟอร์มนี้บนจอหลังนำออก: ${await main.getByText(FORM, { exact: true }).filter({ visible: true }).count()}`);
  expect(after.filter((g) => g.occurrences > 0).length, 'ฉบับที่มีข้อมูลต้องยังอยู่').toBe(1);
});
