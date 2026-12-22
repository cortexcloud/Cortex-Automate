import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page, Request } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { openEmrCpoe, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import type { NewPatient } from '../../../helpers/functions/test-data';
import { OPD, confirmImagingAppointment, createAppointment, createAppointmentWithFutureOrders, gotoImagingWorklist, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { checkInImg, imgRow, imgTabCounts, openImgTab, XRAY } from '../../../mock-data/station-img';
import { norm } from '../../../mock-data/station-nur';
import { closeRegVisit, createVisit, openVisitPanel, registerRegPatient, serviceRow } from '../../../mock-data/station-reg';
import { addCoverageFirst, checkInOpdVisit, SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-4566 [REG-006][CPOE][Imaging] — X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ถูกส่งเป็น today และยืนยันนัดรังสีก่อนเปิด Visit แล้วไม่เกิด Task
// EXE SBH-5297 → HPY SBH-5298 (TC-001–004 = SBH-5300–5303) · EDG SBH-5299 (TC-005 / 006 = SBH-5304 / 5305)
// SBH Dev 21 ธ.ค. 2026 · บัญชี Super_User (user1 = ดร. วิชัย · เวชระเบียน · ห้องรังสี) · ผู้ป่วย UAT ใหม่ 2 ราย (UAT BIZSIM-SBH4566-xx)
//   ผู้ป่วย A (TC-001–003): Visit ครั้งก่อน → แพทย์ทำนัดวันนี้ + Order ล่วงหน้า X-ray (IMG0000194) → ปิด Visit ครั้งก่อน
//     → ห้องรังสียืนยันนัด **ก่อน** เปิด Visit → แผงเปิด Visit (TC-001) → เปิด Visit + เช็คอินคลินิก → รอ Check-in (TC-002) → เช็คอินรังสี (TC-003)
//   ผู้ป่วย B (TC-004): เตรียมเหมือนกัน แต่เปิด Visit + เช็คอินคลินิกก่อน แล้วห้องรังสีค่อยยืนยันนัด → รอ Check-in
//   TC-005 / 006 ใช้ Visit ของผู้ป่วย B: CPOE (รูปแบบเดิม) สั่ง X-ray IMG0000012 "วันอื่น" → ตรวจตารางห้องตรวจ → เลือกวันนี้ → เพิ่มลงตะกร้า (ไม่ส่งคำสั่ง · ลบแถวร่างท้าย TC)
// ⚠ สำรวจ SBH Dev 21 ธ.ค. (HN 6950155): เพิ่ม X-ray "วันอื่น" ลงตะกร้าแล้ว UpsertOpdOrder ตอบ errors "expectedResultDate … incompatible with appointment.slotStart"
//   (ตาราง "for test" เริ่ม 02:00 = 19:00Z ของวันก่อน) จอไม่มีข้อความแจ้ง รายการไม่เข้าตะกร้า — เทสจดคำขอ / คำตอบไว้เป็นหลักฐาน
// ผู้ป่วยจดที่ .cache/4566/state-<ระบบ>.json — รันซ้ำทำต่อรายเดิมจากขั้นที่ค้าง · SBH4566_NEW=1 = สร้างใหม่ · Visit ทิ้งไว้ (SBH Dev)
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-4566-imaging-appointment-before-visit.spec.ts --headed --project=chrome --no-deps --grep "@SBH-4566-A( |$)" --output=<scratchpad>/run-4566a

const TC = {
  '001': 'TC-001 (SBH-5300)',
  '002': 'TC-002 (SBH-5301)',
  '003': 'TC-003 (SBH-5302)',
  '004': 'TC-004 (SBH-5303)',
  '005': 'TC-005 (SBH-5304)',
  '006': 'TC-006 (SBH-5305)',
} as const;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const STATE = path.join(__dirname, '..', '..', '..', '.cache', '4566', `state-${SYSTEM}.json`);
const IMG_APPT = OPD.futureImg; // IMG0000194 LEFT ANKLE (Order ล่วงหน้าของนัด)
const IMG_SHORT = 'LEFT ANKLE';
const IMG_ROW_RE = /LEFT ANKLE|IMG0000194|รังสี|X-?ray|Imaging/i;
const main = (page: Page) => page.getByRole('main');

interface Pt {
  hn?: string;
  name?: string;
  patient?: NewPatient;
  /** นัดพบแพทย์วันนี้ (สำหรับเปิด Visit ครั้งก่อน) */
  apptToday?: string;
  prevVn?: string;
  prevEn?: string;
  appt?: string;
  prevClosed?: boolean;
  confirmed?: boolean;
  vn?: string;
  en?: string;
  checkedIn?: string;
}
type State = { A: Pt; B: Pt };

const load = (): State => (fs.existsSync(STATE) && !process.env.SBH4566_NEW ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { A: {}, B: {} });
const save = (s: State) => {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 2));
};

/** วันนี้ (Asia/Bangkok) — วัน · dd/mm/พ.ศ. */
function todayTh() {
  const [y, m, d] = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }).split('-');
  return { day: String(Number(d)), be: `${d}/${m}/${Number(y) + 543}` };
}

/** Pre-condition: ลงทะเบียน → นัดวันนี้ → Visit ครั้งก่อน + เช็คอิน → แพทย์ทำนัดวันนี้พร้อม Order ล่วงหน้า X-ray → ปิด Visit ครั้งก่อน */
async function prepare(page: Page, s: State, key: 'A' | 'B', auth: () => string, print: PrintCapture, note: (t: string, d: string) => void) {
  const p = s[key];
  if (!p.hn) {
    await page.goto('/cortex/apps');
    await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
    const r = await registerRegPatient(page, auth(), 'SBH4566');
    Object.assign(p, { hn: r.hn, patient: r.patient, name: `${r.patient.firstName} ${r.patient.familyName}` });
    save(s);
  }
  if (!p.apptToday) {
    if (!page.url().includes(`/patients/${p.hn}`)) {
      await page.goto(`/cortex/next/patients/${p.hn}`);
      await expect(page.getByRole('menuitem', { name: /สร้างนัดหมาย$/ }).first()).toBeAttached({ timeout: 120_000 });
    }
    const a = await createAppointment(page, { date: 'today' });
    p.apptToday = a.start;
    save(s);
  }
  if (!p.prevVn) {
    await openVisitPanel(page, p.hn!);
    await expect(serviceRow(page, 'ข้อมูลนัดหมาย'), 'แผงเปิด Visit ต้องแสดงนัดของวันนี้').toBeVisible({ timeout: 60_000 });
    await addCoverageFirst(page, OPD.coverage);
    const prev = await createVisit(page, print, { label: 'SBH-4566', patient: p.patient!, hn: p.hn!, detail: `${key} Visit ครั้งก่อน` });
    Object.assign(p, { prevVn: prev.vn, prevEn: prev.ens[0] });
    save(s);
    note(`${key} Visit ครั้งก่อน`, `${prev.vn} · เช็คอิน ${await checkInOpdVisit(page, { hn: p.hn!, vn: prev.vn, en: prev.ens[0] })}`);
  }
  if (!p.appt) {
    await openEmrCpoe(page, { hn: p.hn!, vn: p.prevVn!, en: p.prevEn! });
    const appt = await createAppointmentWithFutureOrders(page, { lab: false });
    p.appt = appt.start;
    save(s);
  }
  if (!p.prevClosed) {
    note(`${key} ปิด Visit ครั้งก่อน`, await closeRegVisit(page, p.hn!, p.prevVn!));
    p.prevClosed = true;
    save(s);
  }
  note(`ผู้ป่วย ${key}`, `${p.name} · HN ${p.hn} · Visit ครั้งก่อน ${p.prevVn} (ปิดแล้ว) · นัดวันนี้ ${p.appt} + Order ล่วงหน้า ${IMG_APPT.code}`);
}

/** แผงเปิด Visit → เปิด Visit ตามนัด (สิทธิ UC) */
async function openVisitByAppointment(page: Page, s: State, key: 'A' | 'B', print: PrintCapture) {
  const p = s[key];
  if (p.vn) return;
  await openVisitPanel(page, p.hn!);
  await expect(serviceRow(page, 'ข้อมูลนัดหมาย'), 'แผงเปิด Visit ต้องแสดงนัดของวันนี้').toBeVisible({ timeout: 60_000 });
  await addCoverageFirst(page, OPD.coverage);
  const v = await createVisit(page, print, { label: 'SBH-4566', patient: p.patient!, hn: p.hn!, detail: `${key} ตามนัด` });
  Object.assign(p, { vn: v.vn, en: v.ens[0] });
  save(s);
}

async function checkInClinic(page: Page, s: State, key: 'A' | 'B') {
  const p = s[key];
  if (p.checkedIn) return p.checkedIn;
  p.checkedIn = await checkInOpdVisit(page, { hn: p.hn!, vn: p.vn!, en: p.en! });
  save(s);
  return p.checkedIn;
}

/** ห้องรังสี แท็บ รอ Check-in: แถว X-ray ของผู้ป่วย (ไม่เจอ = ดูว่าค้างแท็บนัดหมายไหม) → ตารางเทียบ + กรอบ */
async function checkWaitingTask(page: Page, hn: string, tc: string, note: (t: string, d: string) => void) {
  await page.waitForTimeout(10_000); // งานเกิดหลังเปิด Visit / เช็คอิน — รอระบบสร้าง Task
  const task = await openImgTab(page, hn, 'INITIATED', IMG_SHORT, 30_000);
  const counts = await imgTabCounts(page);
  const waitTab = main(page).getByRole('tab', { name: /^รอ Check-in/ });
  const taskText = task ? norm(await task.innerText()) : '';
  const buttons = task ? (await task.locator('button').allInnerTexts()).map(norm).filter(Boolean) : [];
  let stuck = '';
  if (!task) {
    const appt = await openImgTab(page, hn, 'appointment', IMG_SHORT, 10_000);
    stuck = appt ? norm(await appt.innerText()) : '';
    await openImgTab(page, hn, 'INITIATED', IMG_SHORT, 5_000);
  }
  note(`${tc} ห้องรังสี`, `ตัวนับแท็บ ${JSON.stringify(counts)} · รอ Check-in: ${taskText || 'ไม่มีแถว'} · ปุ่ม ${buttons.join(' / ') || '-'}${stuck ? ` · แท็บนัดหมาย: ${stuck}` : ''}`);
  const rows: CompareRow[] = [
    { label: 'แท็บ รอ Check-in (HN นี้)', values: ['มีงาน X-ray ของผู้ป่วย', task ? `มี 1 แถว (${IMG_SHORT})` : 'ไม่มีแถว'], same: !!task },
    { label: 'ตัวนับแท็บ รอ Check-in', values: ['ไม่เป็น 0', String(counts['รอ Check-in'] ?? 0)], same: (counts['รอ Check-in'] ?? 0) > 0 },
    { label: 'แท็บนัดหมาย (HN นี้)', values: ['ไม่ค้าง', stuck ? 'ค้างอยู่' : 'ไม่มีแถวค้าง'], same: !stuck },
  ];
  await showCompareTable(page, `${tc} ห้องรังสี HN ${hn}`, ['Expected', 'จริง'], rows, { side: 'right', width: '560px', top: '420px' });
  if (task) await markEvidence(expected(task, `งาน ${IMG_SHORT} รอ Check-in`), expected(waitTab));
  else await markEvidence(expected(waitTab, `มีงาน X-ray · จริง: รอ Check-in ${counts['รอ Check-in'] ?? 0}`));
  await snapEvidence(page, `${tc.slice(0, 6)} ห้องรังสี รอ Check-in`);
  await holdForClip(page, 1_500);
  await hideCompareTable(page);
  return { task, counts, stuck };
}

/** CPOE (รูปแบบเดิม): ค้น X-ray → ฟอร์มรายการ (มีประเภท วันนี้ / วันอื่น) */
async function selectXray(page: Page): Promise<{ box: Locator; form: Locator }> {
  const box = main(page).getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
  await box.click({ timeout: 60_000 });
  await box.fill('');
  await page.keyboard.type(XRAY.code, { delay: 30 });
  const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: `[${XRAY.code}]` }).first();
  await expect(option, `ค้นหา ${XRAY.code} ต้องเจอ`).toBeVisible({ timeout: 30_000 });
  await option.click();
  const form = main(page).locator('form').filter({ hasText: /วันอื่น/ }).last();
  await expect(form, 'ฟอร์มของรายการรังสีต้องมีประเภท วันนี้ / วันอื่น').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  return { box, form };
}

/** ประเภท "วันอื่น" → ตรวจตารางห้องตรวจ → เลือกวันนี้ → เลือก */
async function pickOtherDayToday(page: Page, box: Locator, form: Locator) {
  const t = todayTh();
  const other = form.locator('label.ant-radio-button-wrapper').filter({ hasText: /^วันอื่น$/ });
  await other.click();
  const schedule = form.getByRole('button', { name: 'ตรวจตารางห้องตรวจ' });
  await expect(schedule).toBeVisible({ timeout: 20_000 });
  await markEvidence(filled(box), clicked(other, 'ประเภท วันอื่น'), clicked(schedule));
  await snapEvidence(page, 'ก่อนกด — ตรวจตารางห้องตรวจ');
  await clearEvidenceMarks(page);
  await schedule.click();
  const dlg = page.getByRole('dialog').filter({ hasText: 'เลือกห้อง Imaging' }).last();
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  const cell = dlg.locator('button[class*="_cell_"]:not([disabled])').filter({ has: page.locator('span[class*="_dateNum_"]', { hasText: new RegExp(`^${t.day}$`) }) }).first();
  await expect(cell, 'ปฏิทินต้องเลือกวันนี้ได้').toBeVisible({ timeout: 30_000 });
  await cell.click();
  const summary = dlg.getByText(/จองรอบใหม่วันที่|นัดหมายวันที่/).first();
  await expect(summary, 'เลือกวันแล้วต้องได้รอบนัด').toBeVisible({ timeout: 20_000 });
  const pick = dlg.getByRole('button', { name: /^เลือก$/ });
  await markEvidence(clicked(cell, `วันนี้ ${t.be}`), expected(summary), clicked(pick));
  await snapEvidence(page, 'ก่อนกด — เลือก (วันนี้)');
  const apptText = norm(await summary.innerText());
  await clearEvidenceMarks(page);
  await pick.click();
  await expect(dlg).toBeHidden({ timeout: 20_000 });
  await page.waitForTimeout(1_500);
  const room = form.locator('.ant-form-item').filter({ hasText: 'ห้องตรวจ' }).first();
  await expect(room, 'ช่องห้องตรวจต้องได้วันนี้').toContainText(t.be);
  const checked = norm((await form.locator('.ant-radio-button-wrapper-checked').allInnerTexts()).join(' '));
  return { other, room, checked, apptText };
}

/** กด เพิ่มลงตะกร้า → requestType ที่ส่ง + คำตอบ UpsertOpdOrder + แถวในตะกร้า */
async function addToCart(page: Page, form: Locator) {
  const add = form.getByRole('button', { name: /เพิ่มลงตะกร้า/ });
  let requestType = '';
  const onReq = (r: Request) => {
    const body = r.postData() ?? '';
    if (r.url().endsWith('/cortex-api/graphql') && /UpsertOpdOrder/.test(body)) requestType = (body.match(/"requestType":"(\w+)"/g) ?? []).map((m) => m.split(':')[1].replace(/"/g, '')).join(',');
  };
  page.on('request', onReq);
  const res = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /UpsertOpdOrder/.test(r.request().postData() ?? ''), { timeout: 40_000 });
  const notices: string[] = [];
  const watch = setInterval(async () => {
    const t = norm((await page.locator('.ant-notification-notice, .ant-message-notice').allInnerTexts().catch(() => [])).join(' | '));
    if (t && !notices.includes(t)) notices.push(t);
  }, 300);
  await add.click();
  const r = await res.catch(() => undefined);
  const body = r ? ((await r.json().catch(() => ({}))) as { data?: unknown; errors?: { message: string }[] }) : undefined;
  await page.waitForTimeout(5_000);
  clearInterval(watch);
  page.off('request', onReq);
  const error = body?.errors?.map((e) => e.message).join(' · ') ?? (r ? '' : 'ไม่มีคำตอบ UpsertOpdOrder');
  const row = main(page).getByRole('row').filter({ hasText: `[${XRAY.code}]` }).first();
  const inCart = await row.isVisible().catch(() => false);
  return { add, requestType, error, inCart, row, notices: notices.join(' | ') };
}

/** ตะกร้า: หัวกลุ่มวันที่ของแถว + ส่วน "รวมค่าใช้จ่าย (วันนี้)" */
async function cartInfo(page: Page) {
  const t = await main(page).innerText();
  const i = t.indexOf('รวมค่าใช้จ่าย (วันนี้)');
  const today = i >= 0 ? norm(t.slice(i, i + 400)) : '';
  const total = today.match(/รวมทั้งหมด:\s*([\d,.]+)/)?.[1] ?? (i >= 0 ? '?' : '0.00 (ไม่มีส่วนนี้ — ตะกร้าว่าง)');
  const imaging = today.match(/IMAGING\s*([\d,.]+)/)?.[1] ?? '-';
  const section = main(page).locator('div').filter({ hasText: /^\s*รวมค่าใช้จ่าย \(วันนี้\)/ }).last();
  return { today, total, imaging, section };
}

/** ลบแถวร่าง X-ray ที่ TC เพิ่ม (ยังไม่ส่ง) — ปุ่มยกเลิกของแถว → "ยกเลิกรายการนี้?" ยืนยัน */
async function removeDraftXray(page: Page): Promise<string> {
  const rows = main(page).getByRole('row').filter({ hasText: `[${XRAY.code}]` });
  let n = 0;
  while ((await rows.count()) && n < 3) {
    await rows.first().locator('[aria-label="delete"]').first().click();
    await page.locator('.ant-popover:visible, .ant-popconfirm:visible').getByRole('button', { name: 'ยืนยัน' }).first().click();
    await page.waitForTimeout(3_000);
    n++;
  }
  return n ? `ลบแถวร่าง ${XRAY.code} ${n} แถว` : 'ไม่มีแถวร่างให้ลบ';
}

test.describe('SBH-4566 นัดรังสีก่อนเปิด Visit ต้องเกิดงานรอ Check-in + X-ray วันอื่นที่เลือกวันนี้ (Retest)', () => {
  test.beforeEach(async ({ page }) => {
    await useExistingOrderLayout(page); // SBH Dev ตั้งต้นหน้า Order เป็น Compact — TC เขียนตามรูปแบบเดิม (ประเภท วันนี้ / วันอื่น)
  });

  test(
    'ผู้ป่วย A: ห้องรังสียืนยันนัดก่อนเปิด Visit → แผงเปิด Visit · รอ Check-in · เช็คอินรังสี',
    {
      tag: ['@SBH-4566', '@SBH-4566-A', '@SBH-5300', '@SBH-5301', '@SBH-5302'],
      annotation: ['SBH-4566', 'SBH-5297', 'SBH-5298', 'SBH-5300', 'SBH-5301', 'SBH-5302'].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(2_400_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      const s = load();
      const p = s.A;

      await checkStep(page, 'Pre-condition ผู้ป่วย A: นัดวันนี้พร้อม Order ล่วงหน้า X-ray + ปิด Visit ครั้งก่อน', async () => {
        await prepare(page, s, 'A', auth, print, note);
      });

      // TC-001: Test Step 2 (ห้องรังสียืนยันนัด) → 3–4 (แผงเปิด Visit)
      await gotoImagingWorklist(page, p.hn!, 'appointment-request');
      await startClip(page, 'TC-001');
      await soft(`${TC['001']} X-ray ที่ห้องรังสียืนยันนัดแล้วแสดงในหน้าเปิด Visit ตามนัด`, async () => {
        if (!p.confirmed) {
          const r = await confirmImagingAppointment(page, p.hn!);
          expect(r.requested, 'แท็บคำขอนัดหมายต้องมีคำขอของผู้ป่วย').toBe(true);
          p.confirmed = true;
          save(s);
          note('TC-001 ยืนยันนัด', 'ห้องรังสียืนยันนัดแล้ว (confirmImagingAppointment = BOOKED) ก่อนเปิด Visit');
        }
        await clearEvidenceMarks(page);
        await openVisitPanel(page, p.hn!);
        const apptRow = serviceRow(page, 'ข้อมูลนัดหมาย');
        await expect(apptRow, 'แผงเปิด Visit ต้องแสดงนัดของวันนี้').toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(3_000);
        const rows = await main(page).getByRole('row').allInnerTexts();
        const texts = rows.map(norm).filter(Boolean);
        note('TC-001 แผงเปิด Visit', texts.join(' || ').slice(0, 1500));
        const imgRowLoc = main(page).getByRole('row').filter({ hasText: IMG_ROW_RE }).filter({ hasNotText: /^#|ประเภท\s+คลินิก/ }).first();
        const found = (await imgRowLoc.count()) > 0 && (await imgRowLoc.isVisible().catch(() => false));
        const imgText = found ? norm(await imgRowLoc.innerText()) : '';
        await showCompareTable(
          page,
          `TC-001 แผงเปิด Visit HN ${p.hn}`,
          ['Expected', 'จริง'],
          [
            { label: 'แถวนัดหมายวันนี้', values: ['มี', norm(await apptRow.innerText()).slice(0, 60)], same: true },
            { label: `รายการ X-ray (${IMG_SHORT})`, values: ['แสดงในแผง', found ? imgText.slice(0, 80) : 'ไม่แสดง'], same: found },
          ],
          { side: 'bottom' },
        );
        if (found) await markEvidence(expected(imgRowLoc, `X-ray ${IMG_SHORT}`), expected(apptRow));
        else await markEvidence(expected(apptRow.locator('xpath=ancestor::table[1]'), `มีรายการ X-ray · จริง: มีแค่ข้อมูลนัดหมาย`));
        await snapEvidence(page, 'TC-001 แผงเปิด Visit');
        await holdForClip(page, 1_500);
        await hideCompareTable(page);
        expect(found, 'แผงเปิด Visit ต้องแสดงรายการ X-ray ที่นัดไว้วันนี้').toBe(true);
      });
      await hideCompareTable(page);

      // TC-002: เปิด Visit ตามนัด → เช็คอินคลินิก → ห้องรังสี รอ Check-in
      await startClip(page, 'TC-002');
      await soft(`${TC['002']} งาน X-ray ขึ้นแท็บรอ Check-in เมื่อยืนยันนัดก่อนเปิด Visit`, async () => {
        await openVisitByAppointment(page, s, 'A', print);
        note('TC-002 เปิด Visit', `${p.vn} · EN ${p.en} · เช็คอินคลินิก ${await checkInClinic(page, s, 'A')}`);
        const r = await checkWaitingTask(page, p.hn!, 'TC-002', note);
        expect(r.task, 'แท็บ รอ Check-in ต้องมีงาน X-ray ของผู้ป่วย').toBeTruthy();
        expect(r.stuck, 'งานต้องไม่ค้างแท็บนัดหมาย').toBe('');
      });
      await hideCompareTable(page);

      // TC-003: เช็คอินรังสีจากแท็บ รอ Check-in
      await startClip(page, 'TC-003');
      await soft(`${TC['003']} เช็คอินงาน X-ray ที่ยืนยันนัดก่อนเปิด Visit จากแท็บรอ Check-in ได้`, async () => {
        const row = await openImgTab(page, p.hn!, 'INITIATED', IMG_SHORT, 30_000);
        if (!row) throw new Error('ตรวจไม่ได้ — ไม่มีงาน X-ray ในแท็บ รอ Check-in (TC-002 ไม่ผ่าน)');
        const button = row.getByRole('button', { name: 'เช็คอิน' });
        await expect(button, 'แถวงาน X-ray ต้องมีปุ่ม เช็คอิน').toBeVisible();
        const r = await checkInImg(page, p.hn!, IMG_SHORT);
        note('TC-003 เช็คอินรังสี', `สถานะ ${r.status} · คิว ${r.queue || '-'} · บัตรคิว ${r.slipText.slice(0, 160) || '-'}`);
        await clearEvidenceMarks(page);
        await gotoImagingWorklist(page, p.hn!, 'IN_PROGRESS');
        const moved = imgRow(page, p.hn!, IMG_SHORT);
        await expect(moved, 'หลังเช็คอิน งานต้องอยู่แท็บ รอถ่ายภาพ').toBeVisible({ timeout: 60_000 });
        const left = await openImgTab(page, p.hn!, 'INITIATED', IMG_SHORT, 5_000);
        await gotoImagingWorklist(page, p.hn!, 'IN_PROGRESS');
        await expect(moved).toBeVisible({ timeout: 60_000 });
        await showCompareTable(
          page,
          `TC-003 เช็คอินรังสี HN ${p.hn}`,
          ['Expected', 'จริง'],
          [
            { label: 'ปุ่ม เช็คอิน', values: ['มี', 'มี (กดแล้ว)'], same: true },
            { label: 'คิวรังสี', values: ['ได้คิว I…', r.queue || 'ไม่ได้คิว'], same: /^I/.test(r.queue) },
            { label: 'สถานะงาน', values: ['ออกจาก รอ Check-in', r.status], same: r.status === 'IN_PROGRESS' },
            { label: 'แท็บ รอ Check-in', values: ['ไม่มีงานนี้แล้ว', left ? 'ยังอยู่' : 'ไม่มีแล้ว'], same: !left },
          ],
          { side: 'right', width: '520px', top: '420px' },
        );
        await markEvidence(expected(moved, `คิว ${r.queue || '-'}`), expected(main(page).getByRole('tab', { name: /^รอถ่ายภาพ/ })));
        await snapEvidence(page, 'TC-003 หลังเช็คอิน รอถ่ายภาพ');
        await holdForClip(page, 1_500);
        await hideCompareTable(page);
        expect(r.queue, 'ต้องได้คิวรังสี').toMatch(/^I/);
        expect(r.status).toBe('IN_PROGRESS');
        expect(left, 'งานต้องย้ายออกจากแท็บ รอ Check-in').toBeFalsy();
      });
      await hideCompareTable(page);
      await startClip(page, 'after');
      finish();
    },
  );

  test(
    'ผู้ป่วย B: เปิด Visit ก่อนยืนยันนัดรังสี (TC-004) + X-ray วันอื่นที่เลือกวันนี้ใน CPOE (TC-005 / 006)',
    {
      tag: ['@SBH-4566', '@SBH-4566-B', '@SBH-5303', '@SBH-5304', '@SBH-5305'],
      annotation: ['SBH-4566', 'SBH-5297', 'SBH-5298', 'SBH-5299', 'SBH-5303', 'SBH-5304', 'SBH-5305'].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(2_400_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      const s = load();
      const p = s.B;
      const only = process.env.SBH4566_ONLY ?? '';

      await checkStep(page, 'Pre-condition ผู้ป่วย B: นัดวันนี้พร้อม Order ล่วงหน้า X-ray + ปิด Visit ครั้งก่อน', async () => {
        await prepare(page, s, 'B', auth, print, note);
      });

      if (!only || only.includes('004')) {
        await openVisitPanel(page, p.hn!);
        await startClip(page, 'TC-004');
        await soft(`${TC['004']} งาน X-ray ขึ้นแท็บรอ Check-in เมื่อเปิด Visit ก่อนยืนยันนัดรังสี`, async () => {
          await openVisitByAppointment(page, s, 'B', print);
          note('TC-004 เปิด Visit', `${p.vn} · EN ${p.en} · เช็คอินคลินิก ${await checkInClinic(page, s, 'B')}`);
          if (!p.confirmed) {
            const r = await confirmImagingAppointment(page, p.hn!);
            expect(r.requested, 'แท็บคำขอนัดหมายต้องมีคำขอของผู้ป่วย').toBe(true);
            p.confirmed = true;
            save(s);
          }
          await clearEvidenceMarks(page);
          const r = await checkWaitingTask(page, p.hn!, 'TC-004', note);
          expect(r.task, 'แท็บ รอ Check-in ต้องมีงาน X-ray ของผู้ป่วย').toBeTruthy();
        });
        await hideCompareTable(page);
      }

      if (!p.vn) throw new Error('ผู้ป่วย B ยังไม่มี Visit ตามนัด — รัน TC-004 ก่อน');
      const visit = { hn: p.hn!, vn: p.vn!, en: p.en! };

      // TC-005: CPOE → X-ray วันอื่น → ตรวจตารางห้องตรวจ → วันนี้ → เพิ่มลงตะกร้า → ประเภทในตะกร้า
      if (!only || only.includes('005')) {
        await openEmrCpoe(page, visit);
        await removeDraftXray(page);
        await startClip(page, 'TC-005');
        await soft(`${TC['005']} ประเภท X-ray ยังเป็น วันอื่น หลังเพิ่มลงตะกร้า เมื่อเลือกวันที่นัดเป็นวันนี้`, async () => {
          const { box, form } = await selectXray(page);
          const picked = await pickOtherDayToday(page, box, form);
          note('TC-005 ฟอร์มก่อนเพิ่ม', `ประเภทที่เลือก ${picked.checked} · ห้องตรวจ ${norm(await picked.room.innerText())} · ${picked.apptText}`);
          const add = form.getByRole('button', { name: /เพิ่มลงตะกร้า/ });
          await markEvidence(expected(picked.other, `ประเภท ${picked.checked}`), filled(picked.room), clicked(add));
          await snapEvidence(page, 'ก่อนกด — เพิ่มลงตะกร้า (วันอื่น · วันนี้)');
          await clearEvidenceMarks(page);
          const r = await addToCart(page, form);
          const group = r.inCart ? norm(await r.row.locator('xpath=preceding-sibling::tr[1]').innerText().catch(() => '')) : '';
          const rowText = r.inCart ? norm(await r.row.innerText()) : '';
          note('TC-005 เพิ่มลงตะกร้า', `requestType ที่ส่ง ${r.requestType || '-'} · API ${r.error || 'สำเร็จ'} · แจ้งเตือน ${r.notices || '-'} · ตะกร้า ${r.inCart ? `${rowText} (กลุ่ม ${group || '-'})` : 'ไม่มีแถว'}`);
          const rows: CompareRow[] = [
            { label: 'ประเภทในฟอร์มก่อนเพิ่ม', values: ['วันอื่น', picked.checked], same: picked.checked === 'วันอื่น' },
            { label: 'requestType ที่ระบบส่ง', values: ['scheduled (วันอื่น)', r.requestType || '-'], same: r.requestType === 'scheduled' },
            { label: 'ผลบันทึกตะกร้า (API)', values: ['สำเร็จ', r.error ? r.error.slice(0, 90) : 'สำเร็จ'], same: !r.error },
            { label: 'แจ้งเตือนบนจอ', values: ['-', r.notices || 'ไม่มี'], same: !r.error || !!r.notices },
            { label: 'รายการ X-ray ในตะกร้า', values: ['ประเภท วันอื่น', r.inCart ? `${rowText.slice(0, 50)} (กลุ่ม ${group || '-'})` : 'ไม่เข้าตะกร้า'], same: r.inCart },
          ];
          await showCompareTable(page, `TC-005 หลังกด เพิ่มลงตะกร้า (${XRAY.code})`, ['Expected', 'จริง'], rows, { side: 'right', width: '640px', top: '560px' });
          if (r.inCart) await markEvidence(expected(r.row, `ประเภท วันอื่น · จริง: กลุ่ม ${group || '-'}`));
          else await markEvidence(expected(form, `X-ray เข้าตะกร้าเป็น วันอื่น · จริง: ไม่เข้าตะกร้า`));
          await snapEvidence(page, 'หลังกด — เพิ่มลงตะกร้า');
          await holdForClip(page, 2_000);
          await hideCompareTable(page);
          expect(r.requestType, 'ระบบต้องส่งประเภท วันอื่น (scheduled) ไม่ใช่ today').toBe('scheduled');
          expect(r.error, 'บันทึกรายการลงตะกร้าต้องสำเร็จ').toBe('');
          expect(r.inCart, 'X-ray ต้องเข้าตะกร้าเป็นประเภท วันอื่น').toBe(true);
        });
        await hideCompareTable(page);
        await startClip(page, 'clean-005');
        note('TC-005 ล้างตะกร้า', await removeDraftXray(page));
      }

      // TC-006: ยอด "รวมค่าใช้จ่าย (วันนี้)" ก่อน / หลังเพิ่ม X-ray วันอื่นที่เลือกวันนี้
      if (!only || only.includes('006')) {
        await openEmrCpoe(page, visit);
        await removeDraftXray(page);
        await startClip(page, 'TC-006');
        await soft(`${TC['006']} ค่า X-ray วันอื่นที่เลือกวันนี้ไม่ถูกนับใน รวมค่าใช้จ่าย (วันนี้)`, async () => {
          const before = await cartInfo(page);
          note('TC-006 ก่อนเพิ่ม', `รวมค่าใช้จ่าย (วันนี้) ${before.total} · ${before.today || 'ไม่มีส่วนนี้'}`);
          const { box, form } = await selectXray(page);
          const picked = await pickOtherDayToday(page, box, form);
          const r = await addToCart(page, form);
          const after = await cartInfo(page);
          note('TC-006 หลังเพิ่ม', `requestType ${r.requestType || '-'} · API ${r.error || 'สำเร็จ'} · ตะกร้า ${r.inCart ? 'มีแถว' : 'ไม่มีแถว'} · รวมค่าใช้จ่าย (วันนี้) ${after.total} · IMAGING ${after.imaging} · ${after.today || '-'}`);
          const counted = after.imaging !== '-' && after.total !== before.total;
          const rows: CompareRow[] = [
            { label: 'ประเภทที่เลือก', values: ['วันอื่น (วันนี้)', `${picked.checked} (${todayTh().be})`], same: picked.checked === 'วันอื่น' },
            { label: 'รวมค่าใช้จ่าย (วันนี้) ก่อนเพิ่ม', values: ['-', before.total], same: true },
            { label: 'รวมค่าใช้จ่าย (วันนี้) หลังเพิ่ม', values: ['ไม่รวมราคา X-ray 350.00', `${after.total}${after.imaging !== '-' ? ` (IMAGING ${after.imaging})` : ''}`], same: r.inCart && !counted },
            { label: 'X-ray เข้าตะกร้า', values: ['เข้า (วันอื่น)', r.inCart ? 'เข้า' : `ไม่เข้า — ${r.error.slice(0, 70) || '-'}`], same: r.inCart },
          ];
          await showCompareTable(page, 'TC-006 รวมค่าใช้จ่าย (วันนี้)', ['Expected', 'จริง'], rows, { side: 'right', width: '600px', top: '560px' });
          if ((await after.section.count()) && (await after.section.isVisible().catch(() => false))) await markEvidence(expected(after.section, `ไม่รวม X-ray · จริง: ${after.total}`));
          else await markEvidence(expected(form, `X-ray เข้าตะกร้าเพื่อดูยอด · จริง: ไม่เข้าตะกร้า`));
          await snapEvidence(page, 'TC-006 รวมค่าใช้จ่าย (วันนี้)');
          await holdForClip(page, 2_000);
          await hideCompareTable(page);
          if (!r.inCart) throw new Error(`ตรวจไม่ได้ — X-ray ไม่เข้าตะกร้า (API: ${r.error || '-'}) จึงดูยอดหลังเพิ่มไม่ได้`);
          expect(counted, 'รวมค่าใช้จ่าย (วันนี้) ต้องไม่รวมราคา X-ray รายการนี้').toBe(false);
        });
        await hideCompareTable(page);
        await startClip(page, 'clean-006');
        note('TC-006 ล้างตะกร้า', await removeDraftXray(page));
      }
      await startClip(page, 'after');
      finish();
    },
  );
});
