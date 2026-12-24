import type { Page, Response } from '@playwright/test';
import { dayPlus } from '../../../helpers/functions/dates';
import { saveWithRegeneratedUsage, setDose } from '../../../helpers/functions/cpoe-usage';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { notices, recordNotices, waitNotice } from '../../../helpers/functions/notices';
import { addDrugsToCart, cartRowsOf, openEmrCpoe, planRefillRounds, signAllOrders, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { squash } from '../../../helpers/functions/table';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { gotoPharmacy, OPD, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { scheduleAndCheckIn } from '../../../mock-data/station-nur';
import { createRx, openCreatePage, openRx, revertRx } from '../../../mock-data/station-pha';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { addCoverageFirst, checkInOpdVisit } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-2786 Retest — Task เติมยาต้อง sync กับ Order Refill · EXE SBH-5431 → HPY SBH-5432 · UHP SBH-5433 · EDG SBH-5434 (TC 001–014 = SBH-5435–5448)
// รันบน SBH Dev (ผู้ใช้สั่ง 23 ธ.ค. 2026) · บัญชี Super_User (user1) ทำทั้งแพทย์และเภสัช ตามการ์ด
// TC เขียนรหัสยาชุด dev-x (med0000005–008) — บน SBH Dev รหัสชุดนี้ชนกับยาคนละตัว จึงใช้ยาที่มีสต็อกในคลังยา A แทน:
//   ยา A / G = MED0000524 ATORVASTATIN · ยา C / E = MED0000619 PARACETAMOL · ยา D / F = MED0000489 ASPIRIN
// 1 เทส = 1 ผู้ป่วย (ใหม่) · คลิป 1 ไฟล์ต่อ TC · TC ที่ไม่ผ่านไม่หยุดเทส
// ทำต่อรายเดิม: SBH2786_P1..P4=<HN>,<VN>,<EN> + SBH2786_SKIP=<ขั้นที่ทำแล้ว เช่น order,008,001> · P1 ต่อจาก TC-006: SBH2786_RX=<เลขใบยา>
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-2786-refill-task-sync-retest.spec.ts --headed --project=chrome --grep @P4 --output=<นอก OneDrive>

interface Drug { code: string; name: string }
const A: Drug = { code: 'MED0000524', name: 'ATORVASTATIN' };
const C: Drug = { code: 'MED0000619', name: 'PARACETAMOL' };
const D: Drug = { code: 'MED0000489', name: 'ASPIRIN' };
const TOTAL = '28';
const ROUNDS3 = ['7', '7', '7'];
const REASON = 'ทดสอบ SBH-2786';

const KEY: Record<string, string> = {
  '001': 'SBH-5435', '002': 'SBH-5436', '003': 'SBH-5437', '004': 'SBH-5438', '005': 'SBH-5439', '006': 'SBH-5440', '007': 'SBH-5441',
  '008': 'SBH-5442', '009': 'SBH-5443', '010': 'SBH-5444', '011': 'SBH-5445', '012': 'SBH-5446', '013': 'SBH-5447', '014': 'SBH-5448',
};
const tc = (n: string) => `TC-${n} (${KEY[n]})`;
const tagsOf = (...ns: string[]) => ['@SBH-2786', ...ns.map((n) => `@${KEY[n]}`)];
const annotationsOf = (...ns: string[]) => ['SBH-2786', ...ns.map((n) => KEY[n])].map((id) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` }));

const SKIP = (process.env.SBH2786_SKIP ?? '').split(',').filter(Boolean);
const skipped = (step: string) => SKIP.includes(step);

interface Visit { hn: string; vn: string; en: string }
interface RefillTask { id: number; iteration: number; sourceCount: number; sourceVn: string; scheduledRefillDate: string; latestStatusCode: string; medications: { productCode: string; name: string }[] }

const STATUS: Record<string, string> = { PENDING: 'ยังไม่เติม', IN_PROGRESS: 'กำลังเติมยา', COMPLETED: 'เติมยาแล้ว', CANCELLED: 'ยกเลิกแล้ว' };
const statusOf = (t?: RefillTask) => (t ? (STATUS[t.latestStatusCode] ?? t.latestStatusCode) : '(ไม่มี)');
const taskDate = (t: RefillTask) => {
  const local = new Date(new Date(t.scheduledRefillDate).getTime() + 7 * 3_600_000);
  return `${String(local.getUTCDate()).padStart(2, '0')}/${String(local.getUTCMonth() + 1).padStart(2, '0')}/${local.getUTCFullYear() + 543}`;
};
const hasDrug = (t: RefillTask, d: Drug) => t.medications.some((m) => m.productCode === d.code);

const main = (p: Page) => p.getByRole('main');
const dialogOf = (p: Page) => p.getByRole('dialog').filter({ hasText: 'จัดการการเติมยา' }).last();
const planRowOf = (p: Page, d: Drug) => dialogOf(p).locator('tbody tr').filter({ hasText: d.name }).first();
const roundHeadersOf = (p: Page) => dialogOf(p).getByText(/^เติมยาครั้งที่ \d+$/);
const refillButtonOf = (p: Page) => p.getByRole('button', { name: /^refill \(\d+\)$/i }).filter({ visible: true }).last();
const cartRowOf = (p: Page, d: Drug) => cartRowsOf(p, d.code).filter({ visible: true }).first();
const orderRowOf = (p: Page, d: Drug) => main(p).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `[${d.code}]` }).first();
const isRefillSave = (r: Response) => r.url().endsWith('/cortex-api/graphql') && /CreateMedicationRefills/.test(r.request().postData() ?? '');

interface Ctx {
  page: Page;
  auth: () => string;
  print: PrintCapture;
  note: (type: string, description: string) => void;
  soft: (title: string, body: () => Promise<void>) => Promise<boolean>;
  finish: () => void;
}

async function start(page: Page): Promise<Ctx> {
  const runner = makeRunner(page);
  const auth = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await useExistingOrderLayout(page);
  await page.addInitScript(recordNotices);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  return { page, auth, print, ...runner };
}

/** ผู้ป่วย AUTO ใหม่ + Visit OPD Walk-in + ลงตาราง + เช็คอิน (หรือใช้รายเดิมจาก env) */
async function prepare(ctx: Ctx, key: string, label: string): Promise<Visit> {
  const { page, note } = ctx;
  const [hn0, vn0, en0] = (process.env[key] ?? '').split(',');
  if (hn0) {
    note('ผู้ป่วยเดิม', `HN ${hn0} · ${vn0} · ${en0}`);
    // ขั้นเช็คอินของรอบก่อนไม่สำเร็จ → เช็คอินก่อนทำต่อ
    if (process.env.SBH2786_CHECKIN) note('เช็คอิน', await checkInOpdVisit(page, { hn: hn0, vn: vn0, en: en0 } as Parameters<typeof checkInOpdVisit>[1]));
    return { hn: hn0, vn: vn0, en: en0 };
  }
  let visit: Visit = { hn: '', vn: '', en: '' };
  await checkStep(page, `เตรียมข้อมูล ${label} ผู้ป่วยใหม่ + Visit OPD + เช็คอิน`, async () => {
    const person = newTestPatient(label);
    const { patient, hn } = await registerRegPatient(page, ctx.auth(), label, { person });
    await openVisitPanel(page, hn);
    await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
    await addCoverageFirst(page, OPD.coverage);
    const created = await createVisit(page, ctx.print, { label: `SBH-2786 ${label}`, patient, hn, detail: 'Walk-in' });
    const en = created.ens[0];
    expect(en, 'ต้องได้ EN ของ Visit').toBeTruthy();
    visit = { hn, vn: created.vn, en };
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${hn} · ${created.vn} · ${en}`);
    console.log(`    ทำต่อรายเดิม: ${key}=${hn},${created.vn},${en}`);
    note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, { ...created, hn, en, patient }));
  });
  return visit;
}

/** แพทย์สั่งยา (ยอด 28 ต่อตัว) → แผน Refill รอบละ 7 → ยืนยันแผน (ยังไม่ส่งคำสั่ง) */
async function orderPlan(ctx: Ctx, v: Visit, drugs: Drug[], rounds: string[]) {
  const { page, note } = ctx;
  await openEmrCpoe(page, v);
  await addDrugsToCart(page, drugs.map((d) => ({ code: d.code, qty: TOTAL })), REASON);
  const text = await planRefillRounds(page, '7', Object.fromEntries(drugs.map((d) => [d.name, rounds])));
  note('แผน Refill', text.slice(0, 500));
  await page.waitForTimeout(3_000);
}

async function send(ctx: Ctx, v: Visit) {
  await openEmrCpoe(ctx.page, v);
  const s = await signAllOrders(ctx.page, REASON);
  if (s.dialogs.length) ctx.note('หน้าต่างตอนส่งคำสั่ง', s.dialogs.join(' ‖ '));
  await holdForClip(ctx.page);
  await snapEvidence(ctx.page, 'หลังส่งคำสั่ง');
}

// ── หน้าต่าง Refill ──
async function openRefill(page: Page, d: Drug, shot?: string) {
  const button = refillButtonOf(page);
  await expect(button, 'ต้องมีปุ่ม refill').toBeVisible({ timeout: 60_000 });
  if (shot) {
    await markEvidence(clicked(button));
    await snapEvidence(page, shot);
    await clearEvidenceMarks(page);
  }
  await button.click();
  await expect(dialogOf(page), 'กดปุ่ม refill แล้วต้องเปิดหน้าต่างจัดการการเติมยา').toBeVisible({ timeout: 20_000 });
  await expect(planRowOf(page, d)).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2_500);
}

/** ค่าในแถวยาของหน้าต่าง Refill: จ่ายครั้งนี้ · จำนวนยาที่จ่ายทั้งหมด · จำนวนแต่ละรอบ */
async function readPlan(page: Page, d: Drug) {
  const n = await roundHeadersOf(page).count();
  const values = await planRowOf(page, d).locator('input').evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
  const rounds = values.slice(-n).map(Number);
  return { now: Number(values[0]), total: Number(values[values.length - n - 1]), rounds, sum: rounds.reduce((a, b) => a + b, 0), raw: values.join(' · ') };
}

async function closeRefill(page: Page) {
  await dialogOf(page).getByRole('button', { name: 'ยกเลิก', exact: true }).click();
  await expect(dialogOf(page)).toBeHidden({ timeout: 15_000 });
}

async function saveRefill(ctx: Ctx, tag: string) {
  const { page, note } = ctx;
  const confirm = dialogOf(page).getByRole('button', { name: 'ยืนยัน', exact: true });
  await markEvidence(clicked(confirm));
  await snapEvidence(page, `${tag} ก่อนกด — ยืนยันแผน Refill`);
  await clearEvidenceMarks(page);
  const saved = page.waitForResponse(isRefillSave, { timeout: 60_000 });
  await confirm.click();
  const body = squash(await (await saved).text()).slice(0, 400);
  note(`${tag} CreateMedicationRefills`, body);
  expect(body, 'บันทึกแผนต้องสำเร็จ').not.toContain('"errors"');
  await expect(dialogOf(page)).toBeHidden({ timeout: 20_000 });
}

// ── ห้องยา: แท็บ Order เติมยา ──
async function fetchTasks(ctx: Ctx, v: Visit): Promise<RefillTask[]> {
  let body: { data?: RefillTask[] } = {};
  await expect(async () => {
    const r = await ctx.page.request.get(`/generated-emr-api/medication-refill-with-detail?filter[hn][equals]=${v.hn}`, { headers: { authorization: ctx.auth() } });
    expect(r.ok(), `อ่าน Task เติมยา ${r.status()}`).toBe(true);
    body = (await r.json()) as { data?: RefillTask[] };
  }).toPass({ timeout: 60_000 });
  return (body.data ?? []).filter((t) => t.sourceVn === v.vn).sort((a, b) => a.iteration - b.iteration);
}

/** เปิดแท็บ Order เติมยา (สถานะทั้งหมด · ถึงอีก 60 วัน · ค้น HN) → คืน Task ของ Visit นี้ + แถวบนจอ */
async function showTasks(ctx: Ctx, v: Visit, tag: string) {
  const { page, note } = ctx;
  await gotoPharmacy(page);
  await main(page).getByRole('tab', { name: /Order เติมยา/ }).click();
  const end = main(page).locator('.ant-picker-range input').nth(1);
  await expect(end).toBeVisible({ timeout: 60_000 });
  const status = main(page).locator('.ant-select').filter({ hasText: /ยังไม่เติม|ทั้งหมด/ }).first();
  const chips = status.locator('.ant-select-selection-item').filter({ hasNotText: 'ทั้งหมด' }).locator('.ant-select-selection-item-remove');
  await page.waitForTimeout(3_000); // ค่าตัวกรองที่จำไว้เติมตามหลังการเปิดแท็บ
  for (let i = 0; i < 5 && (await chips.count()); i++) {
    await chips.first().click({ timeout: 5_000 }).catch(() => undefined);
    await page.waitForTimeout(800);
  }
  await page.keyboard.press('Escape');
  const until = dayPlus(60).be; // ช่องวันที่ของห้องยาเป็น พ.ศ.
  await expect(async () => {
    await end.click();
    await end.fill(until);
    await end.press('Enter');
    await expect(end).toHaveValue(until, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  const search = main(page).getByPlaceholder('ค้นหา VN, HN');
  await search.fill(v.hn);
  await search.press('Enter');
  await page.waitForTimeout(5_000);
  const tasks = await fetchTasks(ctx, v);
  const rows = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: v.hn });
  if (tasks.length) await expect(rows.first(), 'แท็บ Order เติมยาต้องแสดงแถวของผู้ป่วย').toBeVisible({ timeout: 30_000 });
  // รอตารางโหลดเสร็จก่อนตีกรอบ / ถ่ายภาพ (ภาพระหว่างโหลดจะจาง)
  await expect(main(page).locator('.ant-spin-spinning').filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
  await page.waitForTimeout(1_500);
  note(`${tag} Task เติมยา`, tasks.map((t) => `${t.iteration}/${t.sourceCount} ${taskDate(t)} ${statusOf(t)} [${t.medications.map((m) => m.name.slice(0, 20)).join(', ')}]`).join(' · ') || '(ไม่มี)');
  note(`${tag} แถวบนจอ`, (await rows.allInnerTexts()).map(squash).join(' || ') || '(ไม่มี)');
  return { tasks, rows };
}

/** hover ไอคอน (i) ของแถวแรกที่มี → ถ่ายรายการยาในรอบ */
async function showDrugList(ctx: Ctx, tag: string) {
  const { page, note } = ctx;
  const icon = main(page).locator('tr.ant-table-row').filter({ visible: true }).getByRole('img', { name: 'แสดงรายการยาทั้งหมด' }).first();
  if (!(await icon.count())) return;
  await icon.hover();
  const tip = page.locator('.ant-popover:visible, .ant-tooltip:visible').last();
  if (await tip.waitFor({ timeout: 4_000 }).then(() => true, () => false)) {
    note(`${tag} รายการยาจากไอคอน (i)`, squash(await tip.innerText()));
    await markEvidence(expected(tip));
    await snapEvidence(page, `${tag} รายการยาในรอบ (ไอคอน i)`);
    await clearEvidenceMarks(page);
  }
  await page.mouse.move(700, 900);
}

/** ตารางเทียบบนจอ → ถ่ายภาพ → ตรวจทุกแถว */
async function compare(ctx: Ctx, title: string, rows: CompareRow[], side: 'bottom' | 'left' | 'right' = 'bottom') {
  await showCompareTable(ctx.page, title, ['ที่ควรเป็น', 'หน้าจอ / ข้อมูล'], rows, { side });
  await holdForClip(ctx.page, 2_500);
  await snapEvidence(ctx.page, title);
  expect(rows.filter((r) => !r.same).map((r) => `${r.label}: ควรเป็น ${r.values[0]} · จริง ${r.values[1]}`), title).toEqual([]);
}

const mark = async (rows: ReturnType<Page['locator']>) => {
  const n = await rows.count();
  if (n) await markEvidence(...Array.from({ length: Math.min(n, 4) }, (_, i) => expected(rows.nth(i))));
};

const noneLeft = (tasks: RefillTask[], d: Drug): CompareRow[] =>
  tasks.length
    ? tasks.map((t) => ({
        label: `รอบ ${t.iteration}/${t.sourceCount} ${taskDate(t)}`,
        values: ['ไม่ค้าง "ยังไม่เติม"', `${statusOf(t)} · ${t.medications.map((m) => m.name.slice(0, 24)).join(', ') || '-'}`],
        same: t.latestStatusCode !== 'PENDING' || !hasDrug(t, d),
      }))
    : [{ label: 'Task ของ Visit', values: ['ไม่ค้าง "ยังไม่เติม"', '(ไม่มี Task แล้ว)'], same: true }];

// ── ห้องยา: หน้ารับออเดอร์ (หน้าสร้างใบยา) ──
async function openOrder(ctx: Ctx, v: Visit) {
  const opened = await openCreatePage(ctx.page, v.hn);
  expect(opened.found, `HN ${v.hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
}

/** ส่วน "ยา Refill": กางทุกรอบ → แถวยา d ของแต่ละรอบ */
async function readOrderRounds(ctx: Ctx, d: Drug) {
  const { page, note } = ctx;
  const items = main(page).locator('.ant-collapse-item').filter({ has: page.locator(':scope > .ant-collapse-header').filter({ hasText: /เติมยาครั้งที่ \d+\/\d+/ }) }).filter({ visible: true });
  await expect(items.first(), 'ต้องมีส่วนยา Refill').toBeVisible({ timeout: 30_000 });
  const out: { title: string; found: boolean; qty: string; text: string }[] = [];
  for (let i = 0; i < (await items.count()); i++) {
    const item = items.nth(i);
    if (!((await item.getAttribute('class')) ?? '').includes('ant-collapse-item-active')) {
      await item.locator('.ant-collapse-header').first().click({ position: { x: 15, y: 15 } });
      await page.waitForTimeout(1_200);
    }
    const title = squash(await item.locator('.ant-collapse-header').first().innerText()).replace(/ยังไม่ถึงวันนัดเติมยา/, '').trim();
    const row = item.locator('tr.ant-table-row').filter({ hasText: `[${d.code}]` }).first();
    const found = (await row.count()) > 0;
    let qty = '';
    let text = '';
    if (found) {
      text = squash(await row.innerText());
      const heads = (await row.locator('xpath=ancestor::table[1]/thead//th').allInnerTexts()).map(squash);
      const k = heads.findIndex((h) => /^จำนวน/.test(h));
      if (k >= 0) {
        const cell = row.locator(':scope > td').nth(k);
        const input = cell.locator('input:not([type="checkbox"]):not([role="combobox"])').first();
        qty = (await input.count()) ? await input.inputValue() : squash(await cell.innerText()).split(' ')[0];
      }
    }
    // ตีกรอบทีละรอบหลังเลื่อนให้รอบนั้นอยู่กลางจอแล้ว (ตีก่อนเลื่อนกรอบจะค้างผิดตำแหน่ง)
    await clearEvidenceMarks(page);
    await item.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(800);
    await markEvidence(expected(found ? row : item.locator('tr.ant-table-row').first()));
    await holdForClip(page);
    await snapEvidence(page, `หน้ารับออเดอร์ ${d.name} รอบ ${i + 1}`);
    await clearEvidenceMarks(page);
    out.push({ title, found, qty, text });
  }
  note(`หน้ารับออเดอร์ ยา Refill ${d.name}`, out.map((r) => `${r.title}: ${r.found ? `${r.text.slice(0, 160)} (จำนวน ${r.qty})` : '(ไม่มียานี้)'}`).join(' || '));
  return out;
}

/** แก้จำนวนของยาที่แถวรายการยาในหน้าสร้างใบยา */
async function editOrderQty(ctx: Ctx, d: Drug, qty: string, tag: string) {
  const { page, note } = ctx;
  const row = orderRowOf(page, d);
  await expect(row).toBeVisible({ timeout: 30_000 });
  const heads = (await row.locator('xpath=ancestor::table[1]/thead//th').allInnerTexts()).map(squash);
  const k = heads.findIndex((h) => /^จำนวน/.test(h));
  expect(k, `ต้องมีคอลัมน์จำนวน — มี ${heads.join(' | ')}`).toBeGreaterThanOrEqual(0);
  const box = row.locator(':scope > td').nth(k).locator('input:not([type="checkbox"]):not([role="combobox"])').first();
  await expect(box, 'ช่องจำนวนของแถวยา').toBeVisible({ timeout: 30_000 });
  const before = (await notices(page)).length;
  const from = await box.inputValue();
  await box.fill(qty);
  await box.press('Tab');
  await markEvidence(filled(box));
  await snapEvidence(page, `${tag} กรอก — จำนวน ${d.name} ${from} เป็น ${qty}`);
  const text = await waitNotice(page, before, /สำเร็จ|ผิดพลาด|ไม่สามารถ/, 15_000);
  note(`${tag} แก้จำนวนที่แถวยา`, `${from} → ${qty} · แจ้งเตือน: ${text || '(ไม่มี)'}`);
  await page.waitForTimeout(3_000);
  await expect(box).toHaveValue(qty);
  await clearEvidenceMarks(page);
}

async function makeRx(ctx: Ctx, tag: string): Promise<string> {
  const { page, note } = ctx;
  const auto = main(page).getByRole('checkbox', { name: 'Print ฉลากยาอัตโนมัติ' });
  if (await auto.isChecked().catch(() => false)) await auto.uncheck();
  const made = await createRx(page);
  note(`${tag} สร้างใบยา`, `${made.status} ${made.body}`);
  expect(made.id, `สร้างใบยาไม่สำเร็จ: ${made.status} ${made.body}`).toBeTruthy();
  return made.id!;
}

/** จำนวนของยา d ในหน้าใบยา */
async function rxQtyOf(ctx: Ctx, v: Visit, rx: string, d: Drug): Promise<number> {
  const { page } = ctx;
  await openRx(page, v.hn, rx, 'ใบยารอจัด');
  const row = orderRowOf(page, d);
  await expect(row).toBeVisible({ timeout: 30_000 });
  const heads = (await row.locator('xpath=ancestor::table[1]/thead//th').allInnerTexts()).map(squash);
  const cell = row.locator(':scope > td').nth(heads.findIndex((h) => /^จำนวน/.test(h)));
  await markEvidence(expected(cell));
  await holdForClip(page);
  await snapEvidence(page, `ใบยา ${rx} จำนวน ${d.name}`);
  await clearEvidenceMarks(page);
  return Number((squash(await cell.innerText()).match(/\d+/) ?? ['NaN'])[0]);
}

// ── CPOE ──
/** ปุ่ม ยกเลิก ของแถวยา → ยืนยัน → เปิด CPOE ใหม่ → แถวยาต้องหาย */
async function cancelInCpoe(ctx: Ctx, v: Visit, d: Drug, tag: string) {
  const { page, note } = ctx;
  await openEmrCpoe(page, v);
  const row = cartRowOf(page, d);
  await expect(row).toBeVisible({ timeout: 60_000 });
  const cancel = row.getByRole('button', { name: 'ยกเลิก', exact: true });
  await markEvidence(expected(row), clicked(cancel));
  await snapEvidence(page, `${tag} ก่อนกด — ยกเลิก ${d.name}`);
  await cancel.click();
  const pop = page.locator('.ant-popover:visible, .ant-popconfirm:visible').last();
  await expect(pop, 'กดยกเลิกแล้วต้องถามยืนยัน').toBeVisible({ timeout: 10_000 });
  const ok = pop.getByRole('button', { name: 'ยืนยัน' });
  await markEvidence(alerted(pop), clicked(ok));
  await snapEvidence(page, `${tag} แจ้งเตือน — ยกเลิกรายการนี้`);
  const before = (await notices(page)).length;
  const gql = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /mutation/.test(r.request().postData() ?? ''), { timeout: 20_000 }).catch(() => undefined);
  await ok.click();
  const res = await gql;
  const body = res ? squash(await res.text().catch(() => '')).slice(0, 300) : '(ไม่มีคำขอ)';
  const text = await waitNotice(page, before, /.+/, 6_000);
  note(`${tag} ยกเลิก ${d.name} ที่ CPOE`, `${body} · แจ้งเตือน: ${text || '(ไม่มี)'}`);
  await page.waitForTimeout(2_000);
  await clearEvidenceMarks(page);
  await openEmrCpoe(page, v);
  await page.waitForTimeout(3_000);
  const still = await cartRowOf(page, d).isVisible().catch(() => false);
  if (still) await markEvidence(expected(cartRowOf(page, d)));
  await holdForClip(page, 2_000);
  await snapEvidence(page, `${tag} หลังยกเลิก ${d.name} (เปิดหน้าใหม่)`);
  await clearEvidenceMarks(page);
  expect(still, `ยกเลิก ${d.name} ไม่สำเร็จ — แถวยายังอยู่ (${body})`).toBe(false);
}

/** หน้ารับออเดอร์ → "ยกเลิกรายการยา" → ยืนยัน → แถวยาต้องหาย */
async function cancelAtPharmacy(ctx: Ctx, v: Visit, d: Drug, tag: string) {
  const { page, note } = ctx;
  await openOrder(ctx, v);
  const row = orderRowOf(page, d);
  await expect(row).toBeVisible({ timeout: 30_000 });
  const del = row.getByRole('button', { name: 'ยกเลิกรายการยา' });
  await markEvidence(expected(row), clicked(del));
  await snapEvidence(page, `${tag} ก่อนกด — ยกเลิกรายการยา ${d.name}`);
  await del.click();
  const modal = page.locator('.ant-modal:visible').filter({ hasText: 'ยืนยันการยกเลิกรายการยา' }).last();
  await expect(modal).toBeVisible({ timeout: 10_000 });
  const ok = modal.getByRole('button', { name: 'ยืนยัน' });
  await markEvidence(alerted(modal.locator('.ant-modal-container, .ant-modal-content').first()), clicked(ok));
  await snapEvidence(page, `${tag} แจ้งเตือน — ยืนยันการยกเลิกรายการยา`);
  const before = (await notices(page)).length;
  await ok.click();
  const text = await waitNotice(page, before, /ยกเลิก|ผิดพลาด|ไม่สามารถ/, 20_000);
  note(`${tag} ยกเลิกรายการยา ${d.name}`, text || '(ไม่เห็นแจ้งเตือน)');
  await clearEvidenceMarks(page);
  await expect(row, 'ยกเลิกแล้วแถวยาต้องหายจากหน้ารับออเดอร์').toBeHidden({ timeout: 20_000 });
  await holdForClip(page, 1_500);
  await snapEvidence(page, `${tag} หลังยกเลิกรายการยา ${d.name}`);
}

/** แก้ไขยา (ดินสอ) ใน CPOE: ขนาดยา หรือ วิธีใช้เพิ่มเติม → บันทึก → คืนข้อความวิธีใช้ที่บันทึก */
async function editDrug(ctx: Ctx, v: Visit, d: Drug, change: { dose?: string; extra?: string }, tag: string): Promise<string> {
  const { page, note } = ctx;
  await openEmrCpoe(page, v);
  const row = cartRowOf(page, d);
  await expect(row).toBeVisible({ timeout: 60_000 });
  const edit = row.getByRole('button', { name: 'แก้ไข' });
  await expect(edit).toBeEnabled({ timeout: 15_000 });
  await markEvidence(expected(row), clicked(edit));
  await snapEvidence(page, `${tag} ก่อนกด — แก้ไขยา ${d.name}`);
  await clearEvidenceMarks(page);
  await edit.click();
  const usageBox = main(page).getByRole('textbox', { name: /^\* วิธีใช้ภาษาไทย/ });
  await expect(usageBox).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(4_000); // ฟอร์มเติมค่าเดิมตามหลัง
  await main(page).getByText('ประเภทการใช้', { exact: true }).click();
  const before = await usageBox.inputValue();
  if (change.dose) await markEvidence(filled(await setDose(page, change.dose)));
  if (change.extra) {
    const box = main(page).locator('#additionalDirectionDescription');
    await box.fill(change.extra);
    await markEvidence(filled(box));
  }
  await snapEvidence(page, `${tag} กรอก — แก้ไข ${d.name}`);
  const start = (await notices(page)).length;
  let usage = before;
  if (change.dose) {
    usage = await saveWithRegeneratedUsage(page, async (box, button) => {
      await markEvidence(alerted(box), clicked(button));
      await snapEvidence(page, `${tag} แจ้งเตือน — ใช้ข้อความที่สร้างใหม่`);
    });
  } else {
    const save = main(page).getByRole('button', { name: /^(save )?บันทึก$/ }).first();
    await markEvidence(clicked(save));
    await save.focus();
    await page.keyboard.press('Enter');
  }
  const text = await waitNotice(page, start, /สำเร็จ|ผิดพลาด|ไม่สามารถ/, 20_000);
  note(`${tag} แก้ไขยา ${d.name}`, `วิธีใช้ "${before}" → "${usage}"${change.extra ? ` · เพิ่มเติม "${change.extra}"` : ''} · แจ้งเตือน: ${text || '(ไม่เห็น)'}`);
  expect(text, 'บันทึกแก้ไขต้องสำเร็จ').toMatch(/สำเร็จ/);
  await clearEvidenceMarks(page);
  await expect(cartRowOf(page, d)).toBeVisible({ timeout: 30_000 });
  await markEvidence(expected(cartRowOf(page, d)));
  await holdForClip(page);
  await snapEvidence(page, `${tag} หลังบันทึก — แถวยาใน CPOE`);
  await clearEvidenceMarks(page);
  return usage;
}

/** tooltip ไอคอน Refill ของแถวยาใน CPOE */
async function refillTooltip(page: Page, d: Drug) {
  const row = cartRowOf(page, d);
  await expect(row).toBeVisible({ timeout: 60_000 });
  const icon = row.locator('[aria-label="Remed"]').first();
  await expect(icon).toBeVisible({ timeout: 30_000 });
  await icon.hover();
  const tip = page.locator('.ant-tooltip:visible').filter({ hasText: /\d+\s*\/\s*\d+/ }).first();
  const text = (await tip.waitFor({ timeout: 8_000 }).then(() => true, () => false)) ? squash(await tip.innerText()) : '(ไม่ขึ้น)';
  return { icon, tip, text };
}

const closeClip = async (page: Page, name: string) => {
  await hideCompareTable(page);
  await clearEvidenceMarks(page);
  await startClip(page, name);
};

test.describe('SBH-2786 Retest Task เติมยา sync กับ Order Refill', () => {
  // ───────────────── ผู้ป่วยรายที่ 4: แก้จำนวน / เพิ่มรอบ (regression) ─────────────────
  test('คนไข้ 4: แพทย์แก้จำนวนในหน้าต่าง Refill และเพิ่มรอบ → Task อัปเดตตาม', { tag: [...tagsOf('013', '014'), '@P4'], annotation: annotationsOf('013', '014') }, async ({ page }) => {
    test.setTimeout(30 * 60_000);
    const ctx = await start(page);
    const { note } = ctx;
    const v = await prepare(ctx, 'SBH2786_P4', 'Rf2786D');
    if (!skipped('order')) {
      await checkStep(page, 'เตรียมข้อมูล คนไข้ 4 สั่งยา G ยอด 28 Refill 3 รอบ รอบละ 7 → ส่งคำสั่ง', async () => {
        await orderPlan(ctx, v, [A], ROUNDS3);
        await send(ctx, v);
      });
    }

    if (!skipped('013')) {
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-013');
      await ctx.soft(`${tc('013')} แก้จำนวนยาที่จ่ายทั้งหมด 28 → 35 รอบละ 8 → Task ทุกรอบแสดง 8 ไม่สร้างซ้ำ`, async () => {
        await openRefill(page, A, 'TC-013 ก่อนกด — ปุ่ม refill');
        const inputs = planRowOf(page, A).locator('input:not([disabled])');
        const total = inputs.first();
        await total.fill('35');
        await total.press('Tab');
        const modal = page.locator('.ant-modal:visible').filter({ hasText: 'ยืนยันการเปลี่ยนจำนวนยาที่จ่ายทั้งหมด' }).last();
        await expect(modal).toBeVisible({ timeout: 10_000 });
        const ok = modal.getByRole('button', { name: 'ยืนยัน' });
        await markEvidence(filled(total), alerted(modal.locator('.ant-modal-container, .ant-modal-content').first()), clicked(ok));
        await snapEvidence(page, 'TC-013 แจ้งเตือน — ยืนยันการเปลี่ยนจำนวนยาที่จ่ายทั้งหมด');
        await clearEvidenceMarks(page);
        await ok.click();
        await expect(modal).toBeHidden({ timeout: 10_000 });
        const n = await inputs.count();
        for (let i = n - 3; i < n; i++) {
          await inputs.nth(i).fill('8');
          await inputs.nth(i).press('Tab');
          await page.waitForTimeout(400);
        }
        const plan = await readPlan(page, A);
        note('TC-013 แผนที่กรอก', plan.raw);
        await markEvidence(...[n - 3, n - 2, n - 1].map((i) => filled(inputs.nth(i))));
        await holdForClip(page);
        await saveRefill(ctx, 'TC-013');
        const { tasks, rows } = await showTasks(ctx, v, 'TC-013');
        await mark(rows);
        await holdForClip(page);
        await snapEvidence(page, 'TC-013 แท็บ Order เติมยา');
        await clearEvidenceMarks(page);
        await openOrder(ctx, v);
        const rounds = await readOrderRounds(ctx, A);
        await compare(ctx, 'TC-013 จำนวนแต่ละรอบหลังแพทย์แก้', [
          { label: 'จำนวน Task', values: ['3', String(tasks.length)], same: tasks.length === 3 },
          ...[0, 1, 2].map((i) => ({ label: `รอบ ${i + 1}/3`, values: ['8', rounds[i]?.qty || '(ไม่มี)'], same: rounds[i]?.qty === '8' })),
        ]);
      });
    }

    if (!skipped('014')) {
      await hideCompareTable(page);
      if (!skipped('add014')) await openEmrCpoe(page, v);
      await closeClip(page, skipped('add014') ? 'TC-014-check' : 'TC-014');
      await ctx.soft(`${tc('014')} เพิ่มรอบที่ 4 → Task ครบ 4 รอบ รอบเดิมไม่ซ้ำ`, async () => {
        if (!skipped('add014')) {
        await openRefill(page, A, 'TC-014 ก่อนกด — ปุ่ม refill');
        await expect(roundHeadersOf(page)).toHaveCount(3);
        const period = dialogOf(page).getByRole('spinbutton', { name: 'ระบุ' });
        await period.fill('7');
        await period.press('Tab');
        const add = dialogOf(page).getByRole('button', { name: /เพิ่มครั้ง/ }).first();
        await markEvidence(filled(period), clicked(add));
        await snapEvidence(page, 'TC-014 ก่อนกด — เพิ่มครั้ง');
        await clearEvidenceMarks(page);
        await add.click();
        await expect(roundHeadersOf(page)).toHaveCount(4, { timeout: 10_000 });
        const inputs = planRowOf(page, A).locator('input:not([disabled])');
        const last = inputs.nth((await inputs.count()) - 1);
        await last.fill('3');
        await last.press('Tab');
        await markEvidence(filled(last));
        await holdForClip(page);
        note('TC-014 แผนที่กรอก', (await readPlan(page, A)).raw);
        await saveRefill(ctx, 'TC-014');
        }
        const { tasks, rows } = await showTasks(ctx, v, 'TC-014');
        await mark(rows);
        await holdForClip(page);
        const iters = tasks.map((t) => t.iteration).join(', ');
        await compare(ctx, 'TC-014 Task หลังเพิ่มรอบที่ 4', [
          { label: 'จำนวน Task', values: ['4', String(tasks.length)], same: tasks.length === 4 },
          { label: 'รอบ', values: ['1, 2, 3, 4', iters], same: iters === '1, 2, 3, 4' },
          ...tasks.map((t) => ({ label: `รอบ ${t.iteration}/${t.sourceCount} ${taskDate(t)}`, values: ['ยังไม่เติม', statusOf(t)], same: t.latestStatusCode === 'PENDING' })),
        ]);
      });
    }
    await closeClip(page, 'end');
    ctx.finish();
  });

  // ───────────────── ผู้ป่วยรายที่ 2: ลดรอบ + ยกเลิกยาตัวเดียวที่ CPOE ─────────────────
  test('คนไข้ 2: ลดรอบ แล้วยกเลิกยา Refill ตัวเดียวที่ CPOE → Task ไม่ค้าง', { tag: [...tagsOf('012', '004'), '@P2'], annotation: annotationsOf('012', '004') }, async ({ page }) => {
    test.setTimeout(30 * 60_000);
    const ctx = await start(page);
    const v = await prepare(ctx, 'SBH2786_P2', 'Rf2786B');
    if (!skipped('order')) {
      await checkStep(page, 'เตรียมข้อมูล คนไข้ 2 สั่งยา E ยอด 28 Refill 3 รอบ รอบละ 7 → ส่งคำสั่ง', async () => {
        await orderPlan(ctx, v, [C], ROUNDS3);
        await send(ctx, v);
      });
    }

    if (!skipped('012')) {
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-012');
      await ctx.soft(`${tc('012')} ลบรอบสุดท้าย → Task รอบ 3 ไม่ค้าง "ยังไม่เติม" · รอบ 1–2 ยังอยู่`, async () => {
        const first = await showTasks(ctx, v, 'TC-012 ก่อนลบรอบ');
        await mark(first.rows);
        await holdForClip(page);
        await snapEvidence(page, 'TC-012 ก่อนลบรอบ — Task 3 รอบ');
        expect(first.tasks.length, 'ก่อนลบต้องมี Task 3 รอบ').toBe(3);
        await clearEvidenceMarks(page);
        await openEmrCpoe(page, v);
        await openRefill(page, C, 'TC-012 ก่อนกด — ปุ่ม refill');
        await expect(roundHeadersOf(page)).toHaveCount(3);
        const trash = dialogOf(page).locator('[aria-label="delete"]').last();
        await markEvidence(clicked(trash));
        await snapEvidence(page, 'TC-012 ก่อนกด — ลบรอบที่ 3');
        await clearEvidenceMarks(page);
        await trash.click();
        const pop = page.locator('.ant-popover:visible, .ant-popconfirm:visible').last();
        if (await pop.waitFor({ timeout: 2_000 }).then(() => true, () => false)) await pop.getByRole('button', { name: /^(ยืนยัน|ตกลง|ใช่|OK)$/ }).first().click();
        await expect(roundHeadersOf(page), 'ลบแล้วต้องเหลือ 2 รอบ').toHaveCount(2, { timeout: 10_000 });
        await holdForClip(page);
        await saveRefill(ctx, 'TC-012');
        const { tasks, rows } = await showTasks(ctx, v, 'TC-012 หลังลบรอบ');
        await mark(rows);
        await holdForClip(page);
        const r3 = tasks.filter((t) => t.iteration === 3);
        const alive = (n: number) => tasks.filter((t) => t.iteration === n && t.latestStatusCode === 'PENDING').length;
        await compare(ctx, 'TC-012 Task หลังลดรอบ', [
          { label: 'รอบที่ 3', values: ['ไม่ค้าง "ยังไม่เติม"', r3.map(statusOf).join(', ') || '(ไม่มี)'], same: r3.every((t) => t.latestStatusCode !== 'PENDING') },
          ...[1, 2].map((n) => ({ label: `รอบที่ ${n}`, values: ['ยังไม่เติม 1 รายการ', `ยังไม่เติม ${alive(n)} รายการ`], same: alive(n) === 1 })),
        ]);
      });
    }

    if (!skipped('004')) {
      await hideCompareTable(page);
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-004');
      const cancelled = await ctx.soft(`${tc('004')} ขั้น 2–3 ยกเลิกยา E ที่ CPOE แถวยาหายหลังเปิดหน้าใหม่`, async () => {
        await cancelInCpoe(ctx, v, C, 'TC-004');
      });
      await ctx.soft(`${tc('004')} ขั้น 4 Task ทุกรอบของยา E ไม่ค้าง "ยังไม่เติม"`, async () => {
        const { tasks, rows } = await showTasks(ctx, v, 'TC-004');
        await mark(rows);
        await holdForClip(page);
        ctx.note('TC-004 ผลการยกเลิกที่ CPOE', cancelled ? 'แถวยาหาย' : 'แถวยายังอยู่');
        await compare(ctx, 'TC-004 Task หลังยกเลิกยาที่ CPOE', noneLeft(tasks, C));
      });
    }
    await closeClip(page, 'end');
    ctx.finish();
  });

  // ───────────────── ผู้ป่วยรายที่ 3: เภสัชยกเลิกยาตัวเดียว ─────────────────
  test('คนไข้ 3: เภสัชยกเลิกยา Refill ตัวเดียวที่หน้ารับออเดอร์ → Task ไม่ค้าง', { tag: [...tagsOf('005'), '@P3'], annotation: annotationsOf('005') }, async ({ page }) => {
    test.setTimeout(25 * 60_000);
    const ctx = await start(page);
    const v = await prepare(ctx, 'SBH2786_P3', 'Rf2786C');
    await openEmrCpoe(page, v);
    await closeClip(page, 'TC-005');
    if (!skipped('order')) {
      await checkStep(page, `${tc('005')} ขั้น 1 แพทย์สั่งยา F ยอด 28 Refill 2 รอบ → ส่งคำสั่ง`, async () => {
        await orderPlan(ctx, v, [D], ['7', '7']);
        await send(ctx, v);
      });
    }
    await ctx.soft(`${tc('005')} ขั้น 2 แท็บ Order เติมยามี Task ของยา F 2 รอบ`, async () => {
      const { tasks, rows } = await showTasks(ctx, v, 'TC-005 ก่อนยกเลิก');
      await mark(rows);
      await holdForClip(page);
      await snapEvidence(page, 'TC-005 ก่อนยกเลิก — Task 2 รอบ');
      await clearEvidenceMarks(page);
      expect(tasks.length).toBe(2);
    });
    await ctx.soft(`${tc('005')} ขั้น 3 ยกเลิกรายการยา F ที่หน้ารับออเดอร์`, async () => {
      await cancelAtPharmacy(ctx, v, D, 'TC-005');
    });
    await ctx.soft(`${tc('005')} ขั้น 4 Task ทุกรอบของยา F ไม่ค้าง "ยังไม่เติม"`, async () => {
      const { tasks, rows } = await showTasks(ctx, v, 'TC-005');
      await mark(rows);
      await holdForClip(page);
      await compare(ctx, 'TC-005 Task หลังเภสัชยกเลิกยา', noneLeft(tasks, D));
    });
    await closeClip(page, 'end');
    ctx.finish();
  });

  // ───────────────── ผู้ป่วยรายที่ 1: 008 → 001 → 002 → 003 → 009 → 010 → 006 → 007 → 011 ─────────────────
  test('คนไข้ 1: ยืนยันแผน → ส่งคำสั่ง → แก้ไขยา → ยกเลิกบางรายการ → เภสัชแก้จำนวน', { tag: [...tagsOf('008', '001', '002', '003', '009', '010', '006', '007', '011'), '@P1'], annotation: annotationsOf('008', '001', '002', '003', '009', '010', '006', '007', '011') }, async ({ page }) => {
    test.setTimeout(75 * 60_000);
    const ctx = await start(page);
    const { note } = ctx;
    const v = await prepare(ctx, 'SBH2786_P1', 'Rf2786A');
    const cannot = (n: string, why: string) => note('ตรวจไม่ได้', `${tc(n)} — ${why}`);
    const taskRows = (tasks: RefillTask[], drugs: Drug[]): CompareRow[] => tasks.map((t) => ({
      label: `รอบ ${t.iteration}/${t.sourceCount} ${taskDate(t)}`,
      values: [`ยังไม่เติม · ${drugs.length} ยา`, `${statusOf(t)} · ${t.medications.map((m) => m.name.slice(0, 18)).join(', ')}`],
      same: t.latestStatusCode === 'PENDING' && t.medications.length === drugs.length && drugs.every((d) => hasDrug(t, d)),
    }));

    // ── TC-008 ยืนยันแผนแต่ยังไม่ส่ง ──
    if (!skipped('008')) {
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-008');
      if (!skipped('order')) {
        await checkStep(page, `${tc('008')} ขั้น 1–3 สั่งยา A / C / D ตั้ง Refill 3 รอบ → ยืนยันแผน (ไม่ส่งคำสั่ง)`, async () => {
          await orderPlan(ctx, v, [A, C, D], ROUNDS3);
          await markEvidence(expected(cartRowOf(page, A)), expected(main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first()));
          await holdForClip(page, 2_000);
          await snapEvidence(page, 'TC-008 ยืนยันแผนแล้ว ยังไม่ส่งคำสั่ง');
          await clearEvidenceMarks(page);
        });
      }
      await ctx.soft(`${tc('008')} ขั้น 4 แท็บ Order เติมยาไม่มี Task ของคนไข้ 1`, async () => {
        const { tasks, rows } = await showTasks(ctx, v, 'TC-008');
        if (tasks.length) await mark(rows);
        else await markEvidence(expected(main(page).locator('.ant-table-placeholder').filter({ visible: true }).first()));
        await holdForClip(page);
        await compare(ctx, 'TC-008 Task ก่อนส่งคำสั่ง', [{ label: 'Task ของคนไข้ 1', values: ['0', String(tasks.length)], same: tasks.length === 0 }]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await ctx.soft(`${tc('008')} ขั้น 4 แท็บ Order รอยืนยันไม่มี Order ของคนไข้ 1`, async () => {
        await gotoPharmacy(page);
        await main(page).getByRole('tab', { name: /Order รอยืนยัน/ }).click();
        const search = main(page).getByPlaceholder('ค้นหา VN, HN');
        await search.fill(v.hn);
        await search.press('Enter');
        await page.waitForTimeout(5_000);
        const rows = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: v.hn });
        const n = await rows.count();
        await markEvidence(expected(n ? rows.first() : main(page).locator('.ant-table-placeholder').filter({ visible: true }).first()));
        await holdForClip(page);
        await compare(ctx, 'TC-008 Order รอยืนยันก่อนส่งคำสั่ง', [{ label: 'Order ของคนไข้ 1', values: ['ไม่มี', n ? 'มี' : 'ไม่มี'], same: n === 0 }]);
      });
    }

    // ── TC-001 ส่งคำสั่ง → Task ครบ ──
    if (!skipped('001')) {
      await hideCompareTable(page);
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-001');
      await checkStep(page, `${tc('001')} ขั้น 2 แพทย์ส่งคำสั่ง`, async () => {
        await send(ctx, v);
      });
      await ctx.soft(`${tc('001')} ขั้น 3 Task "ยังไม่เติม" ครบ 3 รอบ มียา A / C / D`, async () => {
        const { tasks, rows } = await showTasks(ctx, v, 'TC-001');
        await mark(rows);
        await holdForClip(page);
        await showDrugList(ctx, 'TC-001');
        const days = [7, 14, 21].map((n) => dayPlus(n).th);
        await mark(rows);
        await compare(ctx, 'TC-001 Task หลังส่งคำสั่ง', [
          { label: 'จำนวน Task', values: ['3', String(tasks.length)], same: tasks.length === 3 },
          { label: 'วันที่นัดเติม', values: [days.join(' · '), tasks.map(taskDate).join(' · ')], same: tasks.map(taskDate).join() === days.join() },
          ...taskRows(tasks, [A, C, D]),
        ]);
      });
    }

    // ── TC-002 แก้ขนาดยา ──
    if (!skipped('002')) {
      await hideCompareTable(page);
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-002');
      await ctx.soft(`${tc('002')} แก้ขนาดยา A 1 → 2 → Task ทุกรอบแสดงวิธีกินใหม่ ไม่เพิ่ม Task`, async () => {
        const usage = await editDrug(ctx, v, A, { dose: '2' }, 'TC-002');
        const { tasks, rows } = await showTasks(ctx, v, 'TC-002');
        await mark(rows);
        await holdForClip(page);
        await snapEvidence(page, 'TC-002 แท็บ Order เติมยา');
        await clearEvidenceMarks(page);
        await openOrder(ctx, v);
        const rounds = await readOrderRounds(ctx, A);
        await compare(ctx, 'TC-002 วิธีกินของยา A แต่ละรอบ (ห้องยา)', [
          { label: 'จำนวน Task', values: ['3', String(tasks.length)], same: tasks.length === 3 },
          ...rounds.map((r, i) => ({ label: `รอบ ${i + 1}`, values: [usage, r.found ? (r.text.includes(usage) ? usage : r.text.slice(0, 90)) : '(ไม่มียา)'], same: r.text.includes(usage) })),
        ]);
      });
    }

    // ── TC-003 วิธีใช้เพิ่มเติม ──
    if (!skipped('003')) {
      await hideCompareTable(page);
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-003');
      await ctx.soft(`${tc('003')} กรอกวิธีใช้เพิ่มเติมของยา A → Task ทุกรอบแสดง ไม่เพิ่ม Task`, async () => {
        const extra = 'ดื่มน้ำตามมากๆ ทดสอบ 2786 ครั้งที่ 2';
        await editDrug(ctx, v, A, { extra }, 'TC-003');
        const { tasks, rows } = await showTasks(ctx, v, 'TC-003');
        await mark(rows);
        await holdForClip(page);
        await snapEvidence(page, 'TC-003 แท็บ Order เติมยา');
        await clearEvidenceMarks(page);
        await openOrder(ctx, v);
        const rounds = await readOrderRounds(ctx, A);
        await compare(ctx, 'TC-003 วิธีใช้เพิ่มเติมของยา A แต่ละรอบ (ห้องยา)', [
          { label: 'จำนวน Task', values: ['3', String(tasks.length)], same: tasks.length === 3 },
          ...rounds.map((r, i) => ({ label: `รอบ ${i + 1}`, values: [extra, r.text.includes(extra) ? extra : '(ไม่มี)'], same: r.text.includes(extra) })),
        ]);
      });
    }

    // ── TC-009 / TC-010 ยกเลิกบางรายการ ──
    const partial = async (n: '009' | '010', gone: Drug, keep: Drug[], cancel: () => Promise<void>) => {
      await ctx.soft(`${tc(n)} ยกเลิก ${gone.name}`, cancel);
      await ctx.soft(`${tc(n)} Task ทุกรอบไม่มี ${gone.name} · ยาอื่นยังอยู่`, async () => {
        const { tasks, rows } = await showTasks(ctx, v, `TC-${n}`);
        await mark(rows);
        await holdForClip(page);
        await showDrugList(ctx, `TC-${n}`);
        await mark(rows);
        const live = tasks.filter((t) => t.latestStatusCode !== 'CANCELLED');
        await compare(ctx, `TC-${n} รายการยาในแต่ละรอบ (Order เติมยา)`, live.map((t) => ({
          label: `รอบ ${t.iteration}/${t.sourceCount}`,
          values: [`ไม่มี ${gone.name} · มี ${keep.map((d) => d.name).join(', ')}`, t.medications.map((m) => m.name.slice(0, 18)).join(', ')],
          same: !hasDrug(t, gone) && keep.every((d) => hasDrug(t, d)) && t.latestStatusCode === 'PENDING',
        })).concat([{ label: 'จำนวน Task ที่ยังไม่ยกเลิก', values: ['3', String(live.length)], same: live.length === 3 }]));
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await ctx.soft(`${tc(n)} หน้ารับออเดอร์ ส่วนยา Refill ไม่มี ${gone.name} ทุกรอบ`, async () => {
        await openOrder(ctx, v);
        const rounds = await readOrderRounds(ctx, gone);
        await compare(ctx, `TC-${n} ยา Refill หน้ารับออเดอร์`, rounds.map((r, i) => ({ label: `รอบ ${i + 1}`, values: [`ไม่มี ${gone.name}`, r.found ? `มี ${gone.name}` : `ไม่มี ${gone.name}`], same: !r.found })));
      });
    };

    let cGone = false;
    if (!skipped('009')) {
      await hideCompareTable(page);
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-009');
      await partial('009', C, [A, D], async () => {
        await cancelInCpoe(ctx, v, C, 'TC-009');
        cGone = true;
      });
    }
    if (!skipped('010')) {
      await hideCompareTable(page);
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-010');
      // ถ้า TC-009 ยกเลิกยา C ไม่สำเร็จ ยา C ยังอยู่ในรอบตามเดิม — ข้อนี้ตรวจเฉพาะยา D กับยา A
      note('TC-010 สภาพก่อนเริ่ม', cGone ? 'ยา C ถูกยกเลิกแล้ว' : 'ยา C ยังอยู่');
      await partial('010', D, [A], () => cancelAtPharmacy(ctx, v, D, 'TC-010'));
    }

    // ── TC-006 เภสัชแก้จำนวนที่แถวยา → หน้าต่าง Refill ──
    let rx = process.env.SBH2786_RX ?? '';
    let planAfter: Awaited<ReturnType<typeof readPlan>> | undefined;
    if (!skipped('006')) {
      await hideCompareTable(page);
      await openOrder(ctx, v);
      await closeClip(page, 'TC-006');
      await ctx.soft(`${tc('006')} แก้จำนวนยา A เป็น 5 ที่แถวรายการยา → สร้างใบยา → หน้าต่าง Refill จ่ายครั้งนี้ 5`, async () => {
        await openRefill(page, A, 'TC-006 ก่อนกด — ปุ่ม refill (ก่อนแก้)');
        const before = await readPlan(page, A);
        note('TC-006 แผนก่อนแก้', before.raw);
        await markEvidence(planRowOf(page, A));
        await holdForClip(page);
        await snapEvidence(page, 'TC-006 หน้าต่าง Refill ก่อนแก้จำนวน');
        await clearEvidenceMarks(page);
        await closeRefill(page);
        await editOrderQty(ctx, A, '5', 'TC-006');
        await openRefill(page, A, 'TC-006 ก่อนกด — ปุ่ม refill (หลังแก้)');
        const edited = await readPlan(page, A);
        note('TC-006 แผนหลังแก้ (ก่อนสร้างใบยา)', edited.raw);
        planAfter = edited;
        await markEvidence(planRowOf(page, A));
        await holdForClip(page, 2_000);
        await snapEvidence(page, 'TC-006 หน้าต่าง Refill หลังแก้จำนวน');
        await clearEvidenceMarks(page);
        await closeRefill(page);
        rx = await makeRx(ctx, 'TC-006');
        console.log(`    ทำต่อ: SBH2786_RX=${rx}`);
        const rxQty = await rxQtyOf(ctx, v, rx, A);
        if (await refillButtonOf(page).count()) {
          await openRefill(page, A, 'TC-006 ก่อนกด — ปุ่ม refill (หลังสร้างใบยา)');
          planAfter = await readPlan(page, A);
          note('TC-006 แผนหลังสร้างใบยา', planAfter.raw);
        } else note('TC-006', 'หน้าใบยาไม่มีปุ่มเปิดหน้าต่าง Refill — ค่าในหน้าต่างอ่านจากหน้าสร้างใบยาหลังแก้จำนวน');
        const p = planAfter!;
        const sum = p.sum;
        await compare(ctx, 'TC-006 จำนวนหลังเภสัชแก้', [
          { label: 'จ่ายครั้งนี้ (หน้าต่าง Refill)', values: ['5', String(p.now)], same: p.now === 5 },
          { label: 'จำนวนในใบยา', values: ['5', String(rxQty)], same: rxQty === 5 },
          { label: `ยอดรวม = จ่ายครั้งนี้ + รอบ ${sum}`, values: [String(p.now + sum), String(p.total)], same: p.total === p.now + sum },
        ], 'bottom');
        if (await dialogOf(page).isVisible()) await closeRefill(page);
      });
    }

    // ── TC-007 tooltip ใน CPOE ──
    if (!skipped('007')) {
      await hideCompareTable(page);
      await openEmrCpoe(page, v);
      await closeClip(page, 'TC-007');
      await ctx.soft(`${tc('007')} tooltip จ่ายครั้งนี้ / ยอดรวมของแผน`, async () => {
        const t = await refillTooltip(page, A);
        note('TC-007 tooltip', t.text);
        await markEvidence(expected(t.tip));
        await holdForClip(page, 2_000);
        await snapEvidence(page, 'TC-007 tooltip ไอคอน Refill ใน CPOE');
        await clearEvidenceMarks(page);
        const [, now = '', total = ''] = t.text.match(/(\d+)\s*\/\s*(\d+)/) ?? [];
        await openRefill(page, A);
        const plan = await readPlan(page, A);
        note('TC-007 แผนในหน้าต่าง', plan.raw);
        await markEvidence(planRowOf(page, A));
        await holdForClip(page);
        await snapEvidence(page, 'TC-007 หน้าต่าง Refill เทียบกับ tooltip');
        await clearEvidenceMarks(page);
        await closeRefill(page);
        await refillTooltip(page, A);
        const shownTotal = planAfter?.total ?? plan.total;
        await compare(ctx, 'TC-007 tooltip หลังสร้างใบยา', [
          { label: 'เลขหลัง ไม่ใช่เลขจ่ายครั้งนี้ซ้ำ', values: ['ยอดรวมของแผน', t.text], same: !!total && total !== now },
          { label: 'ยอดรวมตรงกับหน้าต่าง Refill ของห้องยา', values: [String(shownTotal), total || '(อ่านไม่ได้)'], same: Number(total) === shownTotal },
        ], 'bottom');
      });
    }

    // ── TC-011 ย้อนกลับไปแก้ → สร้างใหม่ ──
    if (!skipped('011')) {
      await hideCompareTable(page);
      if (!rx) cannot('011', 'ไม่มีใบยาจาก TC-006');
      else {
        await openRx(page, v.hn, rx, 'ใบยารอจัด');
        await closeClip(page, 'TC-011');
        await ctx.soft(`${tc('011')} ย้อนกลับ ไปแก้ไข → แก้ยา A เป็น 6 → สร้างใบยาใหม่ → หน้าต่าง Refill จ่ายครั้งนี้ 6`, async () => {
          const status = await revertRx(page, rx);
          expect(status, 'ย้อนกลับไปแก้ไข').toBeLessThan(300);
          await openOrder(ctx, v);
          await editOrderQty(ctx, A, '6', 'TC-011');
          await openRefill(page, A, 'TC-011 ก่อนกด — ปุ่ม refill');
          const plan = await readPlan(page, A);
          note('TC-011 แผนหลังแก้', plan.raw);
          await markEvidence(planRowOf(page, A));
          await holdForClip(page, 2_000);
          await snapEvidence(page, 'TC-011 หน้าต่าง Refill หลังแก้เป็น 6');
          await clearEvidenceMarks(page);
          await closeRefill(page);
          const rx2 = await makeRx(ctx, 'TC-011');
          const rxQty = await rxQtyOf(ctx, v, rx2, A);
          let last = plan;
          if (await refillButtonOf(page).count()) {
            await openRefill(page, A);
            last = await readPlan(page, A);
            note('TC-011 แผนหลังสร้างใบยาใหม่', last.raw);
          }
          await compare(ctx, 'TC-011 จำนวนหลังสร้างใบยาใหม่', [
            { label: 'จ่ายครั้งนี้ (หน้าต่าง Refill)', values: ['6', String(last.now)], same: last.now === 6 },
            { label: 'จำนวนในใบยา', values: ['6', String(rxQty)], same: rxQty === 6 },
            { label: `ยอดรวม = จ่ายครั้งนี้ + รอบ ${last.sum}`, values: [String(last.now + last.sum), String(last.total)], same: last.total === last.now + last.sum },
          ], 'bottom');
        });
      }
    }
    await closeClip(page, 'end');
    ctx.finish();
  });
});
