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

/**
 * ยาตั้งต้นของใบยาทดสอบ — dev-x 17 พ.ย. 2026 เพิ่มลงตะกร้าได้แค่ med0000007 / med0000008
 * (med0000005 กดแล้วขึ้น "เกิดข้อผิดพลาดในระบบ" ไม่ยิง request · med0000006 พังที่ mutation UpsertOpdOrder)
 */
export const DEFAULT_DRUGS: DrugOrder[] = [{ code: 'med0000007' }, { code: 'med0000008' }];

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
  const option = openOptions(page).filter({ hasText: `[${drug.code}]` }).filter({ hasNotText: 'แพ็กเกจ' }).first();
  const dose = page.getByRole('spinbutton', { name: 'ขนาดยา' });
  // รายการค้นหาโหลดซ้ำ / ขยับหลังเพิ่มยาตัวก่อน (element is not stable — dev-x 17 พ.ย. 2026) → ค้นใหม่แล้วกดซ้ำจนฟอร์มยาขึ้น
  await expect(async () => {
    await search.scrollIntoViewIfNeeded();
    await search.click();
    await search.fill(drug.code);
    await expect(option, `ค้น ${drug.code} แล้วต้องเจอยา`).toBeVisible({ timeout: 15_000 });
    await option.click({ timeout: 5_000 });
    await expect(dose).toBeVisible({ timeout: 10_000 });
  }, `เลือกยา ${drug.code} จากผลค้นหา`).toPass({ timeout: 90_000 });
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
  await confirmDrugAlert(page);
  await expect(async () => expect(await cartRows(page, drug.code).count()).toBeGreaterThan(before), `${drug.code} ต้องเข้าตะกร้า`)
    .toPass({ timeout: 20_000 })
    .catch(async (error: Error) => {
      // กดแล้วไม่เข้าตะกร้าโดยไม่มีข้อความ → แนบ error ของฟอร์ม / dialog / popover ที่เห็นไว้ไล่สาเหตุ
      const seen = await page
        .locator('.ant-form-item-explain-error, .ant-popover:visible, .ant-modal:visible, [role=dialog]:visible, .ant-message-notice')
        .allInnerTexts();
      throw new Error(`${error.message}\nข้อความบนหน้าจอ: ${seen.map((t) => t.replace(/\s+/g, ' ').slice(0, 200)).join(' | ') || '(ไม่มี)'}`);
    });
}

/**
 * popup "Drug Alert" (เช่น Drug Duplication เมื่อสั่งยาเดิมซ้ำใน Visit เดียวกัน — dev-x 17 พ.ย. 2026) → ใส่เหตุผล → "ยืนยันการสั่งออเดอร์"
 * ไม่ขึ้นภายใน 5 วินาที = ไม่มีอะไรต้องยืนยัน
 */
export async function confirmDrugAlert(page: Page, reason = 'ทดสอบ automate สั่งยาซ้ำในผู้ป่วยทดสอบ') {
  const alert = page.getByRole('dialog', { name: /Drug Alert/ });
  if (!(await alert.waitFor({ timeout: 5_000 }).then(() => true, () => false))) return;
  await alert.getByRole('textbox', { name: 'ระบุเหตุผล' }).first().fill(reason);
  const copy = alert.getByRole('button', { name: 'คัดลอกเหตุผลไปทุกคู่ยา' }).first();
  if (await copy.count()) await copy.click();
  await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
  await expect(alert).toBeHidden();
}

/** กด "ส่งคำสั่ง" — ยาซ้ำกับที่จ่ายใน 14 วัน ระบบเตือน "พบยาที่ผู้ป่วยยังใช้ไม่หมด" → ผู้ป่วยทดสอบของเราเอง กด "ยืนยันสั่งต่อ" */
export async function sendOrders(page: Page) {
  const send = page.getByRole('button', { name: /ส่งคำสั่ง/ }).first();
  // ปุ่มกดได้หลังระบบบันทึกตะกร้าเสร็จ ("บันทึกแล้ว") — กดไม่ได้นานผิดปกติ ชี้ไอคอนแดงข้างปุ่มแล้วแนบ tooltip (17 พ.ย. 2026 เจอครั้งหนึ่ง ยังไม่รู้สาเหตุ)
  await expect(send).toBeEnabled({ timeout: 60_000 }).catch(async (error: Error) => {
    const icon = send.locator('xpath=following-sibling::*[@aria-label="info-circle" or .//*[@aria-label="info-circle"]][1]');
    await icon.hover({ timeout: 3_000 }).catch(() => undefined);
    await page.waitForTimeout(1_500);
    const tips = await page.locator('.ant-tooltip:visible, .ant-popover:visible').allInnerTexts();
    throw new Error(`${error.message}\ntooltip ข้างปุ่มส่งคำสั่ง: ${tips.join(' | ').replace(/\s+/g, ' ').slice(0, 400) || '(ไม่มี)'}`);
  });
  const mutation = page.waitForResponse(
    (res) => res.url().endsWith('/cortex-api/graphql') && /mutation\s/.test(res.request().postData() ?? '') && !/UpsertOpdOrder/.test(res.request().postData() ?? ''),
    { timeout: 60_000 },
  );
  await send.click();
  const leftover = page.getByRole('dialog').filter({ hasText: 'พบยาที่ผู้ป่วยยังใช้ไม่หมด' });
  if (await leftover.waitFor({ timeout: 5_000 }).then(() => true, () => false)) await leftover.getByRole('button', { name: 'ยืนยันสั่งต่อ' }).click();
  await confirmDrugAlert(page);
  const res = await mutation;
  const body = (await res.json()) as { errors?: { message: string }[] };
  const name = (res.request().postData() ?? '').match(/mutation\s+(\w+)/)?.[1] ?? '?';
  console.log(`    ส่งคำสั่ง: ${name} → ${JSON.stringify(body).slice(0, 300)}`);
  expect(body.errors, `ส่งคำสั่งไม่สำเร็จ (${name})`).toBeUndefined();
  expect((body as { data?: Record<string, { accepted?: boolean }> }).data?.[name.charAt(0).toLowerCase() + name.slice(1)]?.accepted, `ส่งคำสั่ง (${name}) ต้อง accepted`).not.toBe(false);
}
