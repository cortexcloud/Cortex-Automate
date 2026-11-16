import { expect, type Page } from '@playwright/test';
import { test } from './fixtures';

// สำรวจชั่วคราว (อ่านอย่างเดียว · ไม่กดยืนยัน): หน้าต่าง "ยืนยันการจำหน่ายผู้ป่วย" ของ IPD — ช่อง ประเภทจำหน่ายโดยพยาบาล ว่างหลัง ipdDischarge (TORM-HX 9 พ.ย. 2026)
// รัน: EXPLORE_HN=6904931 EXPLORE_WARD="หออายุรกรรม ชาย" npx playwright test -c playwright.sbh-prod.config.ts _explore-ipd-discharge-type --headed
const OUT = 'clips/_explore-ipd/discharge-type';
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const dropOptions = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

test('สำรวจช่อง ประเภทจำหน่ายโดยพยาบาล (ไม่กดยืนยัน)', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const hn = process.env.EXPLORE_HN ?? '';
  const ward = process.env.EXPLORE_WARD ?? 'หออายุรกรรม ชาย';
  const main = page.getByRole('main');
  const shot = (n: string) => page.screenshot({ path: `${OUT}/${n}.png` });
  await page.goto('/cortex/ipd/select-ward');
  await main.locator('.ant-select').first().click();
  await expect(dropOptions(page).first()).toBeVisible({ timeout: 30_000 });
  await dropOptions(page).filter({ hasText: ward }).first().click();
  await main.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/ipd\/bed-list/, { timeout: 60_000 });
  await main.getByRole('tab', { name: /เตียงทั้งหมด/ }).first().click();
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const docSel = main.locator('[class*="_physician-select_"]').filter({ hasText: /\S/ }).first();
  if (await docSel.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
    await docSel.hover().catch(() => undefined);
    const x = docSel.locator('.ant-select-clear');
    if (await x.count()) await x.first().click({ force: true });
    await page.waitForTimeout(2_000);
  }
  const row = main.getByRole('row').filter({ hasText: hn }).first();
  await expect(row).toBeVisible({ timeout: 60_000 });
  const kebab = row.locator('[data-testid^="admission-bed-actions-"]').first();
  const discharge = page.locator('.ant-dropdown:visible').getByText('Discharge', { exact: true }).first();
  await expect(async () => {
    await kebab.click();
    await expect(discharge).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 40_000 });
  await discharge.click();
  const dlg = page.locator('.ant-modal:visible').filter({ hasText: 'ยืนยันการจำหน่ายผู้ป่วย' }).first();
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  const dump = async (label: string) => {
    for (const id of ['nurse-discharge-status', 'nurse-discharge-type']) {
      const sel = dlg.getByTestId(id).first();
      const info = await sel.evaluate((e) => ({
        text: (e as HTMLElement).innerText,
        html: e.innerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>'),
      })).catch((err: Error) => ({ text: 'ERR', html: err.message }));
      console.log(`  DUMP [${label}] ${id}: innerText=${JSON.stringify(info.text)}\n      html=${info.html.slice(0, 900)}`);
    }
  };
  await dump('ทันทีที่หน้าต่างขึ้น');
  await page.waitForTimeout(2_000);
  await dump('หลัง 2 วิ');
  await shot('01-dialog');

  // วิธีอ่านเดียวกับ chosen() ใน ipdDischarge หลังแก้ 9 พ.ย.
  const value = async (id: string) => {
    const sel = dlg.getByTestId(id).first();
    const old = norm(await sel.locator('.ant-select-selection-item').first().innerText({ timeout: 1_000 }).catch(() => ''));
    if (old) return old;
    if (await sel.locator('.ant-select-placeholder, .ant-select-selection-placeholder').filter({ visible: true }).count()) return '';
    return norm(await sel.innerText({ timeout: 1_000 }).catch(() => ''));
  };
  const state = async (label: string) => console.log(`  [${label}] สถานะ="${await value('nurse-discharge-status')}" · ประเภท="${await value('nurse-discharge-type')}"`);
  await state('เปิดหน้าต่าง');
  for (const id of ['nurse-discharge-status', 'nurse-discharge-type']) {
    const sel = dlg.getByTestId(id).first();
    console.log(`  ช่อง ${id}: count=${await sel.count()} · disabled=${await sel.locator('.ant-select-disabled, [aria-disabled="true"]').count()} · html=${norm(await sel.evaluate((e) => e.outerHTML).catch(() => '')).slice(0, 300)}`);
  }
  // เปิดช่องประเภท → ตัวเลือกทั้งหมด
  const typeSel = dlg.getByTestId('nurse-discharge-type').first();
  await typeSel.click({ force: true });
  await page.waitForTimeout(1_500);
  const id = await typeSel.getByRole('combobox').first().getAttribute('aria-controls').catch(() => null);
  console.log(`  aria-controls ของช่องประเภท: ${id}`);
  const own = id ? page.locator(`.ant-select-dropdown:visible:has([id="${id}"]) .ant-select-item-option`) : dropOptions(page);
  console.log(`  ตัวเลือกประเภท (own ${await own.count()}): ${(await own.allInnerTexts()).map(norm).join(' | ')}`);
  console.log(`  ตัวเลือกทุก dropdown ที่เปิด (${await dropOptions(page).count()}): ${(await dropOptions(page).allInnerTexts()).map(norm).join(' | ')}`);
  console.log(`  empty: ${await page.locator('.ant-select-dropdown:visible .ant-empty, .ant-select-dropdown:visible .ant-select-item-empty').count()}`);
  await shot('02-type-open');
  if (await own.count()) {
    await own.first().click();
    await page.waitForTimeout(1_500);
    await state('หลังเลือกประเภทตัวแรก');
    await shot('03-type-picked');
  }
  // เลือกสถานะใหม่ → ดูว่าประเภทถูกล้างไหม
  const statusSel = dlg.getByTestId('nurse-discharge-status').first();
  await statusSel.click({ force: true });
  await page.waitForTimeout(1_500);
  const sid = await statusSel.getByRole('combobox').first().getAttribute('aria-controls').catch(() => null);
  const sown = sid ? page.locator(`.ant-select-dropdown:visible:has([id="${sid}"]) .ant-select-item-option`) : dropOptions(page);
  console.log(`  ตัวเลือกสถานะ: ${(await sown.allInnerTexts()).map(norm).join(' | ')}`);
  const improved = sown.filter({ hasText: /^Improved$/ }).first();
  if (await improved.count()) await improved.click();
  await page.waitForTimeout(1_500);
  await state('หลังเลือกสถานะ Improved อีกครั้ง');
  await dump('หลังเลือกทั้ง 2 ช่อง');
  console.log(`  ปุ่มยืนยัน enabled: ${await dlg.getByRole('button', { name: 'ยืนยันรายการที่ทบทวนแล้ว' }).isEnabled()}`);
  await shot('04-after-status');
  // ปิดหน้าต่าง ไม่กดยืนยัน
  await dlg.locator('.ant-modal-close').first().click().catch(() => page.keyboard.press('Escape'));
  await expect(dlg).toBeHidden({ timeout: 15_000 });
  console.log('  ปิดหน้าต่างแล้ว (ไม่ได้กดยืนยัน)');
});
