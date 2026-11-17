import { expect, type Page } from '@playwright/test';
import { openOptions } from './opd-visit';

// ส่วน "คำสั่งการรักษา" บนหน้าผู้ป่วย OPD: ค้นยา → กรอกวิธีใช้ → เพิ่มลงตะกร้า → ส่งคำสั่ง
// locator จากการเล่นจริงบน dev-x 22 ต.ค. 2026 (SBH-1308: temp_scripts/sbh1308/02-order-3-drugs.js)
// ยาที่ใช้ได้: med0000005–med0000008 เท่านั้น (R25)

export interface DrugOrder {
  code: string;
  /** Route ที่ต้องเลือกเอง (ยาเม็ดได้ PO มาให้แล้ว → ไม่ต้องใส่) */
  route?: string;
}

/** ยา 3 รายการตั้งต้นของใบยาทดสอบ (SBH-1308) */
export const DEFAULT_DRUGS: DrugOrder[] = [
  { code: 'med0000005', route: 'TopicalRoute' },
  { code: 'med0000006', route: 'IntravenousRoute' },
  { code: 'med0000007' },
];

/** แถวของยาในตะกร้า */
export function cartRows(page: Page, code: string) {
  return page.getByRole('row').filter({ hasText: `[${code}]` });
}

/** popup แนะนำวิธีใช้บังฟอร์ม — คลิกหัวข้อ "Order Search" ให้ปิด (กด Escape จะล้างยาที่เลือก) */
async function closeUsagePopup(page: Page) {
  await page.getByText('Order Search', { exact: true }).click();
}

/** เพิ่มยา 1 รายการลงตะกร้า — จำนวนแถวของยานี้ในตะกร้าต้องเพิ่มขึ้น */
export async function addDrugToCart(page: Page, drug: DrugOrder) {
  const before = await cartRows(page, drug.code).count();
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ }).first();
  await search.scrollIntoViewIfNeeded();
  await search.click();
  await search.fill(drug.code);
  const option = openOptions(page).filter({ hasText: `[${drug.code}]` }).filter({ hasNotText: 'แพ็กเกจ' }).first();
  await expect(option, `ค้น ${drug.code} แล้วต้องเจอยา`).toBeVisible({ timeout: 30_000 });
  await option.click();
  const dose = page.getByRole('spinbutton', { name: 'ขนาดยา' });
  await expect(dose).toBeVisible();
  await closeUsagePopup(page);

  if (drug.route) {
    const route = page.getByTestId('medication-direction-route-select');
    if (!(await route.innerText()).includes(drug.route)) {
      await route.click();
      await openOptions(page).filter({ hasText: new RegExp(`^${drug.route}$`) }).click();
      await expect(route).toContainText(drug.route);
    }
  }
  if ((await dose.isEnabled()) && !(await dose.inputValue())) await dose.fill('1');
  const every = page.getByText('ทุกกี่ชั่วโมง').locator('xpath=following::input[1]');
  if ((await every.isEnabled()) && !(await every.inputValue())) {
    await every.fill('1');
    await every.press('Tab');
  }
  await closeUsagePopup(page);

  const qty = page.getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
  if (!(await qty.inputValue())) await qty.fill('1');
  const thai = page.getByRole('textbox', { name: '* วิธีใช้ภาษาไทย' });
  if (!(await thai.inputValue()).trim()) await thai.fill('ใช้วันละ 1 ครั้ง');
  const checked = page.getByRole('button', { name: 'ตรวจสอบแล้ว' });
  if ((await checked.count()) && (await checked.isVisible())) await checked.click();
  await page.getByRole('button', { name: 'plus เพิ่มลงตะกร้า' }).click();
  await expect(async () => expect(await cartRows(page, drug.code).count()).toBeGreaterThan(before), `${drug.code} ต้องเข้าตะกร้า`).toPass({ timeout: 20_000 });
}

/** กด "ส่งคำสั่ง" — ยาซ้ำกับที่จ่ายใน 14 วัน ระบบเตือน "พบยาที่ผู้ป่วยยังใช้ไม่หมด" → ผู้ป่วยทดสอบของเราเอง กด "ยืนยันสั่งต่อ" */
export async function sendOrders(page: Page) {
  await page.getByRole('button', { name: /ส่งคำสั่ง/ }).first().click();
  const leftover = page.getByRole('dialog').filter({ hasText: 'พบยาที่ผู้ป่วยยังใช้ไม่หมด' });
  const sent = page.locator('.ant-message-notice, .ant-notification-notice');
  await expect(leftover.or(sent).first()).toBeVisible({ timeout: 30_000 });
  if (await leftover.isVisible()) await leftover.getByRole('button', { name: 'ยืนยันสั่งต่อ' }).click();
  await expect(page.getByRole('button', { name: /ส่งคำสั่ง/ }).first()).toBeVisible();
}
