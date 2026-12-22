import type { Locator, Page, Request } from '@playwright/test';
import { expect } from '@playwright/test';

// ทะเบียนยา (ตั้งค่า › ทะเบียนยา `/cortex/setting/pharmacy/medication-master`) — ปิด / เปิดการใช้งานยาจากปุ่มในแถว
// สร้างสำหรับ SBH-1180 (SBH Dev 16 ธ.ค. 2026) · ผู้ใช้อนุญาตให้ปิดยา med0000008 / med0000007 แล้วเปิดคืนท้ายงาน

export const MEDICATION_MASTER_URL = '/cortex/setting/pharmacy/medication-master';

export async function gotoMedicationMaster(page: Page) {
  await page.goto(MEDICATION_MASTER_URL);
  await page.getByPlaceholder(/Code, name, generic, TMT/).first().waitFor({ timeout: 90_000 });
}

/** แถวของยาในตารางทะเบียนยา (ค้นด้วยรหัสก่อน) */
export async function medicationMasterRow(page: Page, code: string): Promise<Locator> {
  const search = page.getByPlaceholder(/Code, name, generic, TMT/).first();
  await search.fill(code);
  await search.press('Enter');
  const row = page.locator('tr.ant-table-row').filter({ hasText: new RegExp(`\\[${code}\\]`, 'i') }).first();
  await expect(row, `ทะเบียนยาต้องมีแถว ${code}`).toBeVisible({ timeout: 30_000 });
  return row;
}

export type ActiveToggle = { method: string; url: string; status: number; body?: string; dialog?: string };

/**
 * ปิด / เปิดการใช้งานยาจากหน้าแก้ไข (แท็บ ผลิตภัณฑ์ › สวิตช์ `#active` "เปิดใช้งาน") → บันทึก → `PUT /cortex-api/medications/<id>`
 * SBH Dev 16 ธ.ค. 2026: ปุ่ม "ปิดการใช้งาน" ในแถวรายการส่ง DELETE แล้วได้ 405 "Unable to deactivate medication" → ใช้ทางนี้แทน
 * ⚠ บันทึกหน้าแก้ไขเขียนทับช่องที่ไม่ได้แก้บางช่อง (screens/pharmacy-refill.md) — เก็บ GET ก่อนแก้ไว้เทียบเสมอ
 * แท็บที่ช่องบังคับไม่ครบ = ไม่ส่ง PUT ไม่มีข้อความ → โยน error เมื่อ 20 วิยังไม่มีคำสั่ง
 */
export async function setMedicationActiveViaEdit(page: Page, productId: number, active: boolean, beforeSave?: (sw: Locator, save: Locator) => Promise<void>): Promise<ActiveToggle> {
  await page.goto(`${MEDICATION_MASTER_URL}/${productId}/edit`);
  const sw = page.locator('button#active[role="switch"]');
  await expect(sw, 'หน้าแก้ไขยาต้องมีสวิตช์ เปิดใช้งาน').toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(2_000); // ค่าฟอร์มโหลดตามหลัง
  if ((await sw.getAttribute('aria-checked')) !== String(active)) await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', String(active));
  const save = page.getByRole('button', { name: 'บันทึก', exact: true }).first();
  await beforeSave?.(sw, save);
  const req = page.waitForRequest((r) => r.method() === 'PUT' && new RegExp(`/cortex-api/medications/${productId}$`).test(r.url()), { timeout: 20_000 });
  await save.click();
  const r = await req.catch(() => undefined);
  if (!r) throw new Error(`บันทึกยา ${productId} แล้วไม่มีคำสั่ง PUT ใน 20 วิ (ช่องบังคับไม่ครบ?)`);
  const res = await r.response();
  return { method: r.method(), url: r.url(), status: res?.status() ?? 0, body: (await res?.text().catch(() => ''))?.slice(0, 300) };
}

/**
 * ปิด / เปิดการใช้งานยาจากปุ่มในแถว (ปิดการใช้งาน / เปิดการใช้งาน) → ยืนยันในหน้าต่าง → รอคำสั่งที่เขียน /medications
 * `beforeConfirm` = ตีกรอบ / ถ่ายภาพหน้าต่างยืนยันก่อนกด
 */
export async function setMedicationActive(page: Page, code: string, active: boolean, beforeConfirm?: (dialog: Locator, confirm: Locator) => Promise<void>): Promise<ActiveToggle> {
  const row = await medicationMasterRow(page, code);
  const label = active ? /^เปิดการใช้งาน$/ : /^ปิดการใช้งาน$/;
  const btn = row.getByRole('button', { name: label }).or(row.getByText(label)).first();
  await expect(btn, `แถว ${code} ต้องมีปุ่ม ${active ? 'เปิด' : 'ปิด'}การใช้งาน`).toBeVisible({ timeout: 15_000 });
  const isWrite = (r: Request) => /\/medications/.test(r.url()) && ['PUT', 'PATCH', 'POST', 'DELETE'].includes(r.method());
  const req = page.waitForRequest(isWrite, { timeout: 30_000 });
  await btn.click();
  const dialog = page.locator('.ant-modal:visible, .ant-popover:visible, .ant-popconfirm:visible').last();
  let dialogText: string | undefined;
  if (await dialog.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) {
    dialogText = (await dialog.innerText()).replace(/\s+/g, ' ').trim();
    const confirm = dialog.getByRole('button', { name: /ยืนยัน|ตกลง|ปิดการใช้งาน|เปิดการใช้งาน|OK|Yes/ }).last();
    await beforeConfirm?.(dialog, confirm);
    await confirm.click();
  }
  const r = await req;
  const res = await r.response();
  return { method: r.method(), url: r.url(), status: res?.status() ?? 0, body: r.postData()?.slice(0, 2000), dialog: dialogText };
}
