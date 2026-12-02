import type { Locator, Page, Response } from '@playwright/test';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { alerted, expected, filled, clicked, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { pdfPages, unzipFiles } from '../helpers/functions/print-capture';
import type { BugDef } from './bizsim';
import { gotoLabWorklist } from './bizsim-opd';
import { expect } from './fixtures';
import { norm } from './station-nur';
import { options } from './station-reg';

// ตัวช่วยหมวด LAB (ห้อง Lab) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 2 ธ.ค. 2026 (R277-6)
// สำรวจ 2 ธ.ค. 2026 (ผู้ป่วยสำรวจ HN 6905257 · ตัวสำรวจ mock-data/lab-explore.spec.ts):
// - ห้อง Lab = "ห้องปฏิบัติการ ชั้น 6" (มีอีกห้อง "ห้องพยาธิวิทยาและจัดการชิ้นเนื้อ (mock)") · ทุกงาน LIS: NOT_REQUIRED · ไม่มีปุ่ม Run Lab / ส่ง LIS
// - Lab หลายรายการใน Order เดียวกัน = งาน Lab 1 งาน (1 LN) หลาย Container · ใบนำทางปลายทางเดียว "ห้องเจาะเลือด ชั้น 1 / ห้องปฏิบัติการ ชั้น 6"
// - แถวงาน: data-testid lab-task-{toggle|print-sticker|check-in|print-queue-slip|cannot-collect|collect-specimen|reject|receive-specimen|more-actions}-<id>
// - พิมพ์สติกเกอร์ → หน้าต่าง "เลือกรายการพิมพ์สติกเกอร์" (ติ๊กต่อ Container) → POST /lab-tasks/stickers/lab/containers/pdf (zip 1 PDF ต่อ Container) → localhost:8081/print?printer=custom
// - เช็คอิน → ประเภทคิว เจาะเลือด → POST /lab-tasks/check-in → บัตรคิว X00n (queues/print-slips → thermal A5)
// - รายละเอียด: บันทึกร่าง / รายงานผลบางส่วน (ผู้ตรวจสอบผล "-") / รายงานผลสมบูรณ์ (ผู้ตรวจสอบผล = ผู้กด) · ยกเลิกรายการ ได้เฉพาะก่อนเริ่มตรวจ (409 "ไม่สามารถแก้ไขรายการที่เริ่มดำเนินการตรวจแล้ว")
// - EMR › Lab result: แบบรายการ / แบบเปรียบเทียบ (ปุ่ม รายการเปรียบเทียบ → ค้น Parameter) / กราฟ · ประวัติ Patho = No data · สั่ง Patho หมวดหมู่ "ไม่มีข้อมูล"

export const LAB_ISSUES = {
  noLisRunLab: { title: 'ห้อง Lab ไม่มีปุ่ม Run Lab / ส่งไปยัง LIS (งาน Lab ทุกงานเป็น LIS: NOT_REQUIRED)', module: 'ห้อง Lab / LIS', type: 'Config', priority: 'High' },
  noLisResult: { title: 'รับผลจาก LIS กลับเข้าระบบไม่ได้ (ยังไม่เชื่อม LIS — ลงผลเองที่หน้ารายละเอียด)', module: 'ห้อง Lab / LIS', type: 'Config', priority: 'High' },
  pathoNoCategory: { title: 'สั่ง Patho: ช่องหมวดหมู่ไม่มีข้อมูล สั่ง Patho ไม่ได้ → ไม่มีผล Patho ให้ดู', module: 'EMR / สั่ง Patho / ประวัติ Patho', type: 'Config', priority: 'Medium' },
  singleLabDestination: { title: 'Lab ทุกรายการไปจุดบริการเดียว (ห้องเจาะเลือด ชั้น 1 / ห้องปฏิบัติการ ชั้น 6) ใบนำทางแยกตามห้องไม่ได้', module: 'ใบนำทาง / ห้อง Lab', type: 'Config', priority: 'Medium' },
  compareRefRange: { title: 'Lab result แบบเปรียบเทียบ: คอลัมน์ Ref Range แสดง "-" ทั้งที่ผลมีค่าอ้างอิง', module: 'EMR / Lab result', type: 'Bug', priority: 'Low' },
  queueSlipNull: { title: 'บัตรคิวที่พิมพ์ตอนเช็คอินห้อง Lab แสดง null แทนเลขคิว / ข้อมูลหลายช่อง', module: 'ห้อง Lab / บัตรคิว', type: 'Bug', priority: 'Medium' },
  flagMissing: { title: 'ลงผล Lab เกินค่าอ้างอิงแล้ว Flag ว่าง (ไม่ขึ้น H / L)', module: 'ห้อง Lab / ลงผล', type: 'Bug', priority: 'Medium' },
} satisfies Record<string, BugDef>;

/** ห้อง Lab (ห้องปฏิบัติการ ชั้น 6) แท็บตามชื่อ กรอง HN */
export async function labList(page: Page, hn: string, tab = 'รอเช็คอิน'): Promise<Locator> {
  const main = page.getByRole('main');
  await gotoLabWorklist(page);
  await expect(async () => {
    await page.goto(`/cortex/lab/task-list?tab=initiated&hn=${hn}`);
    await expect(main.getByPlaceholder('ค้นหา HN').first()).toHaveValue(hn, { timeout: 30_000 });
  }, `กรองรายการงานแล็บด้วย HN ${hn}`).toPass({ timeout: 150_000 });
  await page.waitForTimeout(2_500);
  if (tab !== 'รอเช็คอิน') await labTab(page, tab);
  return main;
}

export async function labTab(page: Page, name: string) {
  await page.getByRole('main').getByRole('tab', { name: new RegExp(`^${name}`) }).click();
  await page.waitForTimeout(3_500);
}

/** แถวของงาน Lab (ปุ่มทั้งแถว) */
export const labRow = (page: Page, id: number): Locator =>
  page.getByRole('main').getByRole('button').filter({ has: page.getByTestId(`lab-task-toggle-${id}`) }).first();

/** id ของงาน Lab แรกในแท็บปัจจุบัน */
export async function firstLabTaskId(page: Page, timeout = 60_000): Promise<number | undefined> {
  const toggle = page.getByRole('main').locator('[data-testid^="lab-task-toggle-"]').first();
  if (!(await toggle.waitFor({ timeout }).then(() => true, () => false))) return undefined;
  return Number((await toggle.getAttribute('data-testid'))!.replace(/\D/g, ''));
}

/** ยืนยันหน้าต่างที่เด้งหลังกดปุ่มในแถว (เช็คอิน = เลือกประเภทคิว เจาะเลือด) */
async function confirmDialog(page: Page) {
  const dialog = page.getByRole('dialog').filter({ visible: true }).last();
  if (!(await dialog.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false))) return;
  const confirm = dialog.getByRole('button', { name: /^(ยืนยัน|ตกลง|บันทึก)$/ }).last();
  const choice = dialog.locator('label.ant-radio-wrapper').first();
  if (await choice.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) {
    await expect(async () => {
      await choice.click();
      await expect(confirm).toBeEnabled({ timeout: 3_000 });
    }, 'เลือกประเภทคิว เจาะเลือด').toPass({ timeout: 30_000 });
    await markEvidence(clicked(choice), clicked(confirm));
  }
  await confirm.click();
}

/** กดปุ่มในแถวงาน (เช็คอิน / เก็บแล้ว / รับแล้ว) → คืน response ของ API ที่ยิง */
export async function labRowAction(page: Page, id: number, testId: 'check-in' | 'collect-specimen' | 'receive-specimen'): Promise<string> {
  const button = page.getByTestId(`lab-task-${testId}-${id}`);
  await expect(button).toBeVisible({ timeout: 30_000 });
  await markEvidence(clicked(button));
  // เช็คอิน = REST /lab-tasks/check-in · เก็บ / รับ = graphql → ดูผลจากปุ่มหายจากแถว (งานย้ายแท็บ) แทน
  const calls: string[] = [];
  const onRes = (r: Response) => {
    if (r.request().method() !== 'GET' && /\/cortex-api\//.test(r.url()) && !/LabTasks|LabTaskCounts|stickers|print/.test(r.request().postData() ?? r.url())) calls.push(`${r.status()} ${new URL(r.url()).pathname}`);
  };
  page.on('response', onRes);
  await button.click();
  await confirmDialog(page);
  await expect(button, `กด ${testId} แล้วงานต้องย้ายออกจากแท็บเดิม (${calls.join(', ')})`).toBeHidden({ timeout: 40_000 });
  await page.waitForTimeout(2_500);
  page.off('response', onRes);
  const bad = calls.find((c) => !/^2/.test(c));
  if (bad) throw new Error(`${testId} ไม่สำเร็จ: ${bad}`);
  return calls.join(', ') || 'ok';
}

export interface StickerPrint {
  /** ข้อความของป้ายแต่ละ Container */
  labels: string[];
  pdfs: Buffer[];
  containers: string[];
  printer: string;
}

/** ปุ่มพิมพ์สติกเกอร์ (แถวงาน หรือ ปุ่มของ Container ในหน้ารายละเอียด) → เลือกทั้งหมด → พิมพ์ → ข้อความบนป้าย */
export async function printStickers(page: Page, trigger: Locator, print: { jobs: { url: string }[] }): Promise<StickerPrint> {
  const before = print.jobs.length;
  await markEvidence(clicked(trigger));
  await trigger.click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'เลือกรายการพิมพ์สติกเกอร์' });
  const isPdf = (r: Response) => r.request().method() === 'POST' && r.url().includes('/lab-tasks/stickers/lab/containers/pdf');
  let pdfRes: Promise<Response | undefined> = page.waitForResponse(isPdf, { timeout: 15_000 }).catch(() => undefined);
  const direct = await dialog.waitFor({ timeout: 8_000 }).then(() => false, () => true);
  let containers: string[] = [];
  if (!direct) {
    containers = (await dialog.getByText(/^Container: /).allInnerTexts()).map((t) => t.replace('Container: ', '').trim());
    const all = dialog.locator('input[type=checkbox]').first();
    await all.check({ force: true });
    await expect(dialog.locator('input[type=checkbox]').last()).toBeChecked();
    const button = dialog.getByRole('button', { name: /พิมพ์/ });
    await markEvidence(clicked(all), clicked(button));
    await snapEvidence(page, 'ก่อนกด — เลือกรายการพิมพ์สติกเกอร์');
    pdfRes = page.waitForResponse(isPdf, { timeout: 40_000 }).catch(() => undefined);
    await button.click();
  }
  const res = await pdfRes;
  if (!res) throw new Error('กดพิมพ์สติกเกอร์แล้วไม่มี response จาก /lab-tasks/stickers/lab/containers/pdf');
  expect(res.status(), `พิมพ์สติกเกอร์ ${res.status()}`).toBe(200);
  const body = await res.body();
  const files = /zip/.test(res.headers()['content-type'] ?? '') ? unzipFiles(body).map((f) => f.data) : [body];
  const labels = await Promise.all(files.map(async (f) => norm((await pdfPages(f)).join(' '))));
  await page.waitForTimeout(2_500);
  const job = print.jobs.slice(before)[0];
  return { labels, pdfs: files, containers, printer: job?.url ?? '(ไม่มีงานพิมพ์ไปเครื่องพิมพ์)' };
}

/** ข้อมูลที่อ่านได้จากป้ายสติกเกอร์ (ข้อความจาก PDF) */
export function stickerFields(label: string): { name: string; hn: string; ln: string; tube: string; item: string } {
  return {
    name: label.match(/^(นาย|นาง|นางสาว)\s+\S+\s+\S+/)?.[0] ?? '',
    hn: label.match(/HN:\s*(\d+)/)?.[1] ?? '',
    ln: label.match(/\b(\d{10})\b/)?.[1] ?? '',
    tube: label.match(/\(([^)]*(tube|container)[^)]*)\)/i)?.[1] ?? '',
    item: label.match(/\d{2}-\d{2}-\d{2}\s+\S+\s+(.+)$/)?.[1]?.trim() ?? '',
  };
}

/** เปิดหน้ารายละเอียดงาน Lab จากแถว (คลิกแถว) */
export async function openLabDetail(page: Page, id: number) {
  await labRow(page, id).click();
  await page.waitForURL(/actions=labTaskDetail/, { timeout: 60_000 });
  await expect(page.getByRole('main').getByText('รายละเอียด Lab Task').first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(4_000);
}

/** หน้ารายละเอียด: ช่องผลของรายการตรวจ (แถวที่ขึ้นต้นด้วยชื่อ เช่น DTX) */
export const resultInput = (page: Page, test: string): Locator =>
  page.getByRole('main').locator('table').filter({ hasText: 'ผู้รายงานผล' }).locator('tr').filter({ hasText: test }).first().locator('input').first();

/** แถวผลของรายการตรวจ (ไว้อ่าน ผู้รายงานผล / ผู้ตรวจสอบผล) */
export const resultRow = (page: Page, test: string): Locator =>
  page.getByRole('main').locator('table').filter({ hasText: 'ผู้รายงานผล' }).locator('tr').filter({ hasText: test }).first();

/** สถานะบนหัว "รายละเอียด Lab Task" (เช่น รับแล้ว / ลงผลบางส่วน / เสร็จสิ้น) */
export async function labDetailStatus(page: Page): Promise<string> {
  const text = await page.getByRole('main').innerText();
  const i = text.indexOf('รายละเอียด Lab Task');
  return norm(text.slice(i, i + 120)).replace(/^(รายละเอียด Lab Task\s*)+/, '').split(' ')[0];
}

/** กรอกผล → กด รายงานผลบางส่วน / รายงานผลสมบูรณ์ → response */
export async function reportResult(page: Page, id: number, test: string, value: string | undefined, action: 'บางส่วน' | 'สมบูรณ์'): Promise<{ status: number; body: string }> {
  const main = page.getByRole('main');
  if (value !== undefined) {
    const input = resultInput(page, test);
    await expect(input, `ช่องผล ${test}`).toBeVisible({ timeout: 60_000 });
    await input.fill(value);
    await page.keyboard.press('Tab');
    await markEvidence(filled(input));
  }
  const button = main.getByRole('button', { name: new RegExp(`รายงานผล${action}`) });
  await markEvidence(clicked(button));
  await snapEvidence(page, `ก่อนกด — รายงานผล${action}`);
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/cortex-api/lab-tasks/${id}/results`), { timeout: 40_000 });
  await button.click();
  await confirmDialog(page);
  const res = await saved;
  const body = (await res.text().catch(() => '')).slice(0, 300);
  expect(res.status(), `รายงานผล${action} ${res.status()} ${body}`).toBeLessThan(300);
  await page.waitForTimeout(4_000);
  return { status: res.status(), body: (res.request().postData() ?? '').slice(0, 300) };
}

/** ห้อง Lab ทำงานที่ค้างจนเสร็จ (เก็บกวาดท้ายข้อ): เช็คอิน → เก็บ → รับ → ลงผล → รายงานผลสมบูรณ์ */
export async function finishLabTask(page: Page, hn: string, id: number, results: Record<string, string>): Promise<string> {
  await labList(page, hn);
  for (const [tab, action] of [['รอเช็คอิน', 'check-in'], ['รอเก็บ', 'collect-specimen'], ['เก็บแล้ว', 'receive-specimen']] as const) {
    await labTab(page, tab);
    if (await page.getByTestId(`lab-task-${action}-${id}`).isVisible().catch(() => false)) await labRowAction(page, id, action);
  }
  await labTab(page, 'รับแล้ว');
  if (!(await labRow(page, id).isVisible().catch(() => false))) return 'งานไม่อยู่แท็บ รับแล้ว (ทำต่อไม่ได้)';
  await openLabDetail(page, id);
  for (const [test, value] of Object.entries(results)) {
    const input = resultInput(page, test);
    if (await input.isVisible().catch(() => false)) {
      await input.fill(value);
      await page.keyboard.press('Tab');
    }
  }
  // ช่องผลที่เหลือ (เช่น CBC หลายพารามิเตอร์) ใส่ 1 ให้ครบ ไม่งั้นรายงานผลสมบูรณ์ได้แค่ "ลงผลบางส่วน"
  const rest = page.getByRole('main').locator('table').filter({ hasText: 'ผู้รายงานผล' }).locator('tr input[type="text"], tr input:not([type])');
  for (const input of await rest.all()) {
    if (!(await input.isVisible().catch(() => false)) || !(await input.isEditable().catch(() => false))) continue;
    if ((await input.inputValue().catch(() => 'x')) === '') await input.fill('1').catch(() => undefined);
  }
  await page.keyboard.press('Tab');
  await reportResult(page, id, '', undefined, 'สมบูรณ์');
  return `ลงผลจนเสร็จสิ้น (${await labDetailStatus(page)})`;
}

/** ยกเลิกงาน Lab ที่ยังไม่เริ่มตรวจ (หน้ารายละเอียด › ยกเลิกรายการ + เหตุผล) */
export async function cancelLabTask(page: Page, hn: string, en: string, id: number): Promise<string> {
  await page.goto(`/cortex/next/patients/${hn}?actions=labTaskDetail&labTaskId=${id}&en=${en}`);
  const button = page.getByRole('main').getByRole('button', { name: 'ยกเลิกรายการ' }).first();
  if (!(await button.waitFor({ timeout: 90_000 }).then(() => true, () => false))) return `งาน ${id}: ไม่มีปุ่มยกเลิกรายการ`;
  await page.waitForTimeout(2_500);
  await button.click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'ต้องการยกเลิกรายการแล็บหรือไม่' });
  await dialog.getByPlaceholder('ระบุเหตุผลการยกเลิก').fill('ข้อมูลทดสอบ E2E Station-OPD');
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/lab-tasks\/\d+\/items\/cancel/.test(r.url()), { timeout: 30_000 });
  await dialog.getByRole('button', { name: 'ยืนยันยกเลิก' }).click();
  const r = await res;
  await page.waitForTimeout(2_000);
  return r.status() < 300 ? `ยกเลิกงาน Lab ${id} แล้ว` : `ยกเลิกงาน Lab ${id} ไม่ได้ ${r.status()} ${(await r.text()).slice(0, 120)}`;
}

/** EMR › เมนูซ้าย (menuitem ลงท้ายด้วยชื่อ) → แท็บ dockview */
export async function openLeftPanel(page: Page, menu: 'Lab result' | 'ประวัติ Patho' | 'รายการ Order ล่วงหน้า'): Promise<void> {
  await page.getByRole('menuitem', { name: new RegExp(`${menu}$`) }).first().dispatchEvent('click');
  await page.mouse.move(900, 600);
  await expect(page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: menu })).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(5_000);
}

/** Lab Alert "Duplicate Lab" (สั่งรายการเดิมซ้ำใน Visit) → ใส่เหตุผล → ยืนยันการสั่งออเดอร์ */
export async function confirmDuplicateLab(page: Page, reason: string): Promise<boolean> {
  const alert = page.getByRole('dialog').filter({ hasText: 'Duplicate Lab' });
  if (!(await alert.waitFor({ timeout: 8_000 }).then(() => true, () => false))) return false;
  await alert.getByPlaceholder('เหตุผล').fill(reason);
  await markEvidence(expected(alert.getByText('Duplicate Lab').first()), filled(alert.getByPlaceholder('เหตุผล')));
  await snapEvidence(page, 'Lab Alert Duplicate Lab');
  await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
  return true;
}

/** ค้น Lab ในแผงคำสั่งการรักษา แล้วเลือก (ยังไม่เพิ่มลงตะกร้า) */
export async function pickLabOrder(page: Page, code: string) {
  const main = page.getByRole('main');
  const box = main.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
  await box.click({ timeout: 60_000 });
  await box.fill('');
  await page.keyboard.type(code, { delay: 30 });
  const option = options(page).filter({ hasText: `[${code}]` }).first();
  await expect(option, `ค้นหา ${code} ต้องเจอ`).toBeVisible({ timeout: 30_000 });
  await option.click();
  await page.waitForTimeout(4_000);
}

/**
 * สั่ง Lab แบบ "วันอื่น" → ปุ่มปฏิทินช่อง "วันที่ต้องการผล" (#appointment) → หน้าต่าง "นัดหมาย LAB"
 * เลือกจุดตรวจ (ค่าเดียว Lab Room) · วันที่ (เลขวัน) · ช่วงเวลาแรก → ยืนยัน → คืนข้อความในหน้าต่าง + ข้อความแจ้งเตือนที่เด้ง
 */
export async function chooseLabAppointment(page: Page, day: number, opts: { newBooking?: boolean; onDuplicate?: 'confirm' | 'cancel' } = {}): Promise<{ dialogText: string; slot: string; warnings: string[]; cancelled?: boolean }> {
  const main = page.getByRole('main');
  const other = main.locator('label.ant-radio-wrapper, label.ant-radio-button-wrapper').filter({ hasText: /^วันอื่น$/ }).filter({ visible: true }).last();
  await other.click();
  await page.waitForTimeout(1_500);
  const trigger = main.locator('#appointment').filter({ visible: true }).last();
  await markEvidence(clicked(other), clicked(trigger));
  await snapEvidence(page, 'ก่อนกด — ช่องวันที่ต้องการผล');
  await trigger.click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'นัดหมาย LAB' });
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  await expect(dialog.getByText('เลือกวันที่', { exact: true })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_500);
  const dialogText = norm(await dialog.innerText());
  if (opts.newBooking) {
    const fresh = dialog.getByText(/จองนัดใหม่/).first();
    if (await fresh.isVisible().catch(() => false)) await fresh.click();
    await page.waitForTimeout(1_000);
  }
  const room = dialog.getByText('Lab Room').first();
  const date = dialog.getByText(String(day), { exact: true }).first();
  await date.click();
  const slot = dialog.getByText(/^\d\d:\d\d - \d\d:\d\d$/).first();
  await expect(slot, 'นัด Lab ต้องมีช่วงเวลา').toBeVisible({ timeout: 20_000 });
  const slotText = (await slot.innerText()).trim();
  await slot.click();
  const confirm = dialog.getByRole('button', { name: /^ยืนยัน$/ });
  const warnings: string[] = [];
  // HN มีนัดวันเดียวกันอยู่แล้ว → ข้อความในหน้าต่าง "HN นี้มีใบนัดหมาย … อยู่แล้ว — ใช้นัดหมายเดิมแทน?"
  const inline = dialog.getByText(/มีใบนัดหมาย.*อยู่แล้ว/).first();
  if (await inline.isVisible().catch(() => false)) {
    warnings.push(`(ในหน้าต่าง) ${norm(await inline.innerText())}`);
    await markEvidence(alerted(inline));
  }
  await markEvidence(expected(room), clicked(date), clicked(slot), clicked(confirm));
  await snapEvidence(page, `ก่อนกด — นัดหมาย LAB วันที่ ${day} ${slotText}`);
  await confirm.click();
  await page.waitForTimeout(2_000);
  const dup = page.getByRole('dialog').filter({ hasText: /นัดหมายซ้ำ/ }).last();
  const popup = page.locator('.ant-popover:visible, .ant-popconfirm:visible, .ant-modal-confirm:visible').filter({ hasText: /ซ้ำ/ }).last();
  const warn = dup.or(popup).first();
  if (await warn.waitFor({ timeout: 4_000 }).then(() => true, () => false)) {
    warnings.push(norm(await warn.innerText()));
    await markEvidence(alerted(warn.getByText(/ซ้ำ/).first()));
    await snapEvidence(page, 'แจ้งเตือน พบการนัดหมายซ้ำ');
    if (opts.onDuplicate === 'cancel') {
      const no = warn.getByRole('button', { name: /ยกเลิก|ไม่/ }).first();
      await markEvidence(clicked(no));
      await no.click();
      await page.waitForTimeout(1_500);
      if (await dialog.isVisible().catch(() => false)) await dialog.getByRole('button', { name: /^ยกเลิก$/ }).click();
      await expect(dialog).toBeHidden({ timeout: 20_000 });
      return { dialogText, slot: slotText, warnings, cancelled: true };
    }
    const again = warn.getByRole('button', { name: /ยืนยัน/ }).last();
    await markEvidence(clicked(again));
    await again.click();
    await page.waitForTimeout(2_000);
  }
  await expect(dialog).toBeHidden({ timeout: 20_000 });
  return { dialogText, slot: slotText, warnings };
}

/** เพิ่มลงตะกร้า (หลังเลือก Lab + นัด) → แถวในตะกร้า · รองรับ Lab Alert Duplicate */
export async function addLabToCart(page: Page, code: string, duplicateReason = 'ทดสอบ E2E Station-OPD'): Promise<{ row: Locator; duplicate: boolean }> {
  const main = page.getByRole('main');
  const add = main.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
  await expect(add).toBeEnabled({ timeout: 30_000 });
  await markEvidence(clicked(add));
  const upserted = graphqlMutation(page, 'UpsertOpdOrder', 60_000);
  await add.click();
  const duplicate = await confirmDuplicateLab(page, duplicateReason);
  const body = (await (await upserted).json()) as { errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(`เพิ่ม ${code} ไม่สำเร็จ: ${body.errors.map((e) => e.message).join(' · ').slice(0, 300)}`);
  const row = main.getByRole('row').filter({ hasText: `[${code}]` }).last();
  await expect(row).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  return { row, duplicate };
}
