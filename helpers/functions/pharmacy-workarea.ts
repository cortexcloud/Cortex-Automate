/**
 * ห้องยา › จัดรายการสั่งยา รุ่น Work Area (SBH-2247 · สำรวจ SBH Dev 16 ธ.ค. 2026)
 * - ปุ่มสลับ Work Area = antd Segmented "ห้องยากลาง | ห้องผสมยา" (ตัวที่เลือก = label.ant-segmented-item-selected · URL ?workArea=central|compound)
 * - แท็บห้องผสมยา: Order รอยืนยัน · ใบยารอจัด · ใบยารอผสม · ใบยาผสมแล้ว · ใบยารอจ่าย · ใบยาจ่ายแล้ว · ยกเลิกใบยา
 * - แท็บห้องยากลาง: Order รอยืนยัน · ใบยารอจัด · ใบยาจัดแล้ว · ใบยารอจ่าย · ใบยาจ่ายแล้ว · ยกเลิกใบยา · ยาไปรษณีย์ · Order เติมยา · ใบกลับมาซื้อยา
 * - แถวใบยาในรายการ data-row-key = เลขใบยา (691216-01001) · ใบยาผสมมีป้าย "ยาผสม" · แถว Order รอยืนยันที่มียาผสมมีป้าย "มียาผสม"
 * - หน้าใบยาผสม: แถวแม่ data-row-key="compound:<id>" แถวย่อย "compound:<id>:<medReqId>" · ปุ่ม toggle `td:first-child button[aria-pressed]`
 *   กดแถวแม่ = ติ๊กทุก Component (ไม่ยิง API) → "ส่งไปใบยารอผสม" (POST /prescriptions/<id>/pack) → "ผสมเสร็จสิ้น" (หน้าต่าง หมายเหตุการผสม → POST …/compound {note})
 *   → "ยืนยันรอจ่าย" (POST …/verify) → ใบยารอจ่าย "จ่ายยา" (ต้องชำระเงินก่อน · ป้าย รอชำระ)
 * - หน้าสร้างใบยา (กดแถว Order รอยืนยัน): ปุ่มเลือกเร็ว "เลือกรายการ: เฉพาะ Compound | เฉพาะ Standard | ทั้งหมด" → "สร้างใบยา" (POST /opd/prescriptions → {prescriptionId, prescriptionIds})
 * - หลังกดปุ่มที่เปลี่ยนสถานะ ระบบกลับหน้ารายการ + แจ้งเตือน (เช่น "จัดยาเรียบร้อยแล้ว")
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { expectOk, waitForApi } from './er';

export type WorkArea = 'central' | 'compound';
export const WA_NAME: Record<WorkArea, string> = { central: 'ห้องยากลาง', compound: 'ห้องผสมยา' };

const mainOf = (page: Page) => page.getByRole('main');
export const waSwitch = (page: Page) => mainOf(page).locator('.ant-segmented').filter({ hasText: 'ห้องผสมยา' }).first();
export const waItem = (page: Page, wa: WorkArea) => waSwitch(page).locator('label.ant-segmented-item').filter({ hasText: WA_NAME[wa] });
export const tabOf = (page: Page, name: string) => mainOf(page).getByRole('tab', { name: new RegExp(`${name}$`) });
export const rowsOfHn = (page: Page, hn: string) => mainOf(page).locator('tr.ant-table-row').filter({ hasText: `HN ${hn}` });
export const rxRow = (page: Page, rx: string) => mainOf(page).locator(`tr.ant-table-row[data-row-key="${rx}"]`);
export const compoundFilter = (page: Page) => mainOf(page).locator('label').filter({ hasText: 'เฉพาะ Order ที่มียาผสม' }).first();

/** ชื่อ Work Area ที่ถูกเลือก (ไฮไลต์) */
export async function selectedWorkArea(page: Page): Promise<string> {
  return ((await waSwitch(page).locator('label.ant-segmented-item-selected').innerText().catch(() => '')) || '').trim();
}

/** ชื่อแท็บทั้งหมดตามลำดับ */
export async function tabNames(page: Page): Promise<string[]> {
  return (await mainOf(page).getByRole('tab').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

/** รอรายการโหลดเสร็จ (ไม่มีวงหมุนในตาราง) */
export async function waitList(page: Page) {
  const main = mainOf(page);
  await expect(main.locator('.ant-table').first()).toBeVisible({ timeout: 90_000 });
  await expect(main.locator('.ant-table .ant-spin-spinning')).toHaveCount(0, { timeout: 60_000 });
  await page.waitForTimeout(1_500);
}

/** เปิดรายการของ Work Area + แท็บ (ค้นด้วย HN ถ้าส่งมา) */
export async function gotoList(page: Page, wa: WorkArea, tab = 'Order รอยืนยัน', hn?: string) {
  await expect(async () => {
    await page.goto(`/cortex/pharmacy/opd/medication-orders?workArea=${wa}`);
    await expect(waItem(page, wa)).toHaveClass(/ant-segmented-item-selected/, { timeout: 60_000 });
  }, `เปิดจัดรายการสั่งยา ${WA_NAME[wa]}`).toPass({ timeout: 180_000 });
  if (tab !== 'Order รอยืนยัน') await tabOf(page, tab).click();
  await expect(tabOf(page, tab)).toHaveAttribute('aria-selected', 'true');
  await waitList(page);
  if (hn) await searchHn(page, hn);
}

export async function searchHn(page: Page, hn: string) {
  const box = mainOf(page).getByPlaceholder('ค้นหา VN, HN').first();
  await box.fill(hn);
  await box.press('Enter');
  await page.waitForTimeout(2_000);
  await waitList(page);
}

/** HN ของทุกแถวในรายการปัจจุบัน (+ ป้ายในแถว) */
export async function listRows(page: Page): Promise<{ key: string; hn: string; text: string }[]> {
  return mainOf(page)
    .locator('tr.ant-table-row')
    .evaluateAll((trs) =>
      trs.map((tr) => {
        const text = (tr as HTMLElement).innerText.replace(/\s+/g, ' ').trim();
        return { key: tr.getAttribute('data-row-key') ?? '', hn: text.match(/HN (\d+)/)?.[1] ?? '', text };
      }),
    );
}

/** กดแถว (เปิด Order / ใบยา) — กดช่องคลินิก "00101 - …" (ไม่โดนปุ่มในแถว) */
export async function openRow(page: Page, row: Locator) {
  await row.scrollIntoViewIfNeeded();
  const clinic = row.locator('td').filter({ hasText: /^\d{5} - / }).first();
  await ((await clinic.count()) ? clinic : row.locator('td').nth(4)).click();
}

/** หน้าสร้างใบยาของ Order (หลังกดแถวใน Order รอยืนยัน) */
export const createButton = (page: Page) => page.getByRole('button', { name: 'สร้างใบยา', exact: true });
export const quickSelect = (page: Page, name: 'เฉพาะ Compound' | 'เฉพาะ Standard' | 'ทั้งหมด') => mainOf(page).getByRole('button', { name, exact: true });

export async function openOrderOf(page: Page, hn: string) {
  const row = rowsOfHn(page, hn).first();
  await expect(row, `Order ของ HN ${hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBeVisible({ timeout: 60_000 });
  await openRow(page, row);
  await expect(createButton(page)).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(3_000);
}

/** กดสร้างใบยา → คืนเลขใบยาทุกใบที่ระบบสร้าง */
export async function submitCreate(page: Page): Promise<{ ids: string[]; body: string }> {
  const created = waitForApi(page, 'POST', '/cortex-api/opd/prescriptions', 90_000);
  await createButton(page).click();
  const res = await created;
  await expectOk(res, 'สร้างใบยา');
  const body = await res.text();
  const json = JSON.parse(body) as { prescriptionId?: string; prescriptionIds?: string[] };
  const ids = json.prescriptionIds?.length ? json.prescriptionIds : json.prescriptionId ? [json.prescriptionId] : [];
  await page.waitForTimeout(3_000);
  return { ids, body };
}

/** แถวยาในหน้าสร้างใบยา / หน้าใบยา (แถวแม่ยาผสมมีคำ Compound) */
export const compoundParentRows = (page: Page) => mainOf(page).locator('tr').filter({ hasText: 'Compound' });
export const drugRows = (page: Page, code: string) => mainOf(page).locator('tr').filter({ hasText: `[${code}]` });

/** เปิดใบยาจากรายการ (แท็บปัจจุบัน) */
export async function openRx(page: Page, rx: string) {
  const row = rxRow(page, rx);
  await expect(row, `ใบยา ${rx} ต้องอยู่ในรายการ`).toBeVisible({ timeout: 60_000 });
  await openRow(page, row);
  await page.waitForURL(new RegExp(`prescriptionId=${rx}`), { timeout: 90_000 }).catch(() => undefined);
  await expect(mainOf(page).getByText(/ใบยาเลขที่/).first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(3_000);
}

export const actionButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();

/** ปุ่ม toggle ติ๊กจัดของแถวยาผสม · parent = แถวแม่ (key compound:<id>) · children = แถว Component */
export async function compoundToggles(page: Page): Promise<{ parent: Locator[]; children: Locator[]; keys: string[] }> {
  const keys = await mainOf(page)
    .locator('tr[data-row-key^="compound:"]')
    .evaluateAll((trs) => trs.map((t) => t.getAttribute('data-row-key') ?? ''));
  const t = (k: string) => mainOf(page).locator(`tr[data-row-key="${k}"] td:first-child button[aria-pressed]`);
  return { keys, parent: keys.filter((k) => k.split(':').length === 2).map(t), children: keys.filter((k) => k.split(':').length > 2).map(t) };
}

/** ข้อความแจ้งเตือนล่าสุด (antd message / notification) */
export async function lastNotice(page: Page, timeout = 8_000): Promise<{ text: string; box?: Locator }> {
  const box = page.locator('.ant-notification-notice, .ant-message-notice').last();
  if (!(await box.waitFor({ state: 'visible', timeout }).then(() => true, () => false))) return { text: '' };
  await box.hover().catch(() => undefined);
  return { text: (await box.innerText().catch(() => '')).replace(/\s+/g, ' ').trim(), box };
}

/** กดปุ่มเปลี่ยนสถานะใบยา แล้วรอ POST /prescriptions/<rx>/<action> */
export async function rxAction(page: Page, rx: string, button: string, action: 'pack' | 'compound' | 'verify' | 'dispense', opts: { note?: string; onDialog?: (dlg: Locator) => Promise<void> } = {}) {
  const done = waitForApi(page, 'POST', `/cortex-api/prescriptions/${rx}/${action}`, 90_000);
  await actionButton(page, button).click();
  if (action === 'compound') {
    const dlg = page.getByRole('dialog').filter({ hasText: 'ผสมเสร็จสิ้น' }).last();
    await expect(dlg).toBeVisible({ timeout: 20_000 });
    if (opts.note) await dlg.getByRole('textbox').first().fill(opts.note);
    if (opts.onDialog) await opts.onDialog(dlg);
    await dlg.getByRole('button', { name: 'ยืนยัน' }).click();
  }
  if (action === 'dispense') {
    const review = page.getByRole('dialog', { name: /ยืนยันการทบทวนก่อนจ่ายยา/ });
    if (await review.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false)) {
      if (opts.onDialog) await opts.onDialog(review);
      await review.getByRole('button', { name: /^ยืนยัน/ }).click();
    }
  }
  const res = await done;
  await expectOk(res, `${button} (${action})`);
  return res;
}
