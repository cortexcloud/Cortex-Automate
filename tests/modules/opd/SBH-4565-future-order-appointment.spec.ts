import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import type { NewPatient } from '../../../helpers/functions/test-data';
import { OPD, gotoLabWorklist, gotoPatientNoVisit, pickCalendarDay, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { dayFromNow, thaiDate } from '../../../mock-data/station-apt';
import { firstLabTaskId, labRow, labRowAction } from '../../../mock-data/station-lab';
import { norm } from '../../../mock-data/station-nur';
import { createVisit, openVisitPanel, options, registerRegPatient, serviceRow } from '../../../mock-data/station-reg';
import { addCoverageFirst, SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-4565 [REG-005][Appointment][Lab] — Order ล่วงหน้าที่ผูกกับนัด: X-ray ไม่ขึ้นในนัด และ Lab ไม่เกิด Task ที่ห้อง Lab
// EXE SBH-5312 → HPY SBH-5313 (TC-001–005 = SBH-5315–5319) · EDG SBH-5314 (TC-006 = SBH-5320)
// SBH Dev 22 ธ.ค. 2026 · บัญชี Super_User · ผู้ป่วย UAT ใหม่ 3 ราย (UAT BIZSIM-SBH4565-xx)
//   A (TC-001 / 002): นัดวันนี้ + Lab LAB0000108 + X-ray IMG0000194 (ผูกนัดรังสี ตาราง "SBH-4565 08:00-20:00") → Order ล่วงหน้า → ประวัติการนัดหมาย
//   B (TC-003–005): นัดวันนี้ + Lab → แผงเปิด Visit → เปิด Visit → ห้อง Lab รอเช็คอิน → เช็คอิน
//   C (TC-006): เหมือน B ถึงห้อง Lab
// ⚠ เวลานัด: TC-003 ระบุ 01:00 · TC-006 ระบุ 07:00 แต่หน้านัดล็อกเวลาที่ผ่านไปแล้ว + แพทย์อายุรกรรมเริ่ม 07:00
//   → ผู้ใช้เลือก "ใช้เวลานัดวันนี้" (22 ธ.ค.) = ช่วงแรกที่ยังเลือกได้ → พิสูจน์ตัวแก้เรื่องวันตาม UTC (นัดก่อน 07:00) ไม่ได้ ต้องเขียนในผล
// ⚠ ตาราง "for test" (02:00–23:00) ของห้องรังสีทำให้บันทึกนัด X-ray ไม่ได้ (expectedResultDate ไม่ตรง slotStart ตาม UTC)
//   → ผู้ใช้อนุญาตให้เพิ่มตาราง "SBH-4565 08:00-20:00" (22–31 ธ.ค. 2569) หน้า /cortex/imaging/schedules
// นัดข้ามวัน (ผู้ใช้สั่ง "สร้างนัดเลย" 22 ธ.ค.): SBH4565_STATE=next แยกไฟล์ผู้ป่วย state-<ระบบ>-next.json
//   วันก่อนนัด  @SBH-4565-PREP3 = ผู้ป่วย B นัดพรุ่งนี้ 03:00 ห้องตรวจแผนกฉุกเฉิน (แทน 01:00) · @SBH-4565-PREP7 = ผู้ป่วย C นัดพรุ่งนี้ 07:00 อายุรกรรม
//   วันนัด หลัง 07:00  @SBH-4565-B / @SBH-4565-C ด้วย SBH4565_STATE=next (นัดไม่ใช่วันนี้ / ก่อน 07:00 = หยุดก่อนเปิด Visit)
// ผู้ป่วยจดที่ .cache/4565/state-<ระบบ>.json — รันซ้ำทำต่อรายเดิม · SBH4565_NEW=A,B,C = สร้างรายใหม่ · Visit ทิ้งไว้ (SBH Dev)
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-4565-future-order-appointment.spec.ts --headed --project=chrome --no-deps --grep "@SBH-4565-A( |$)" --output=<scratchpad>/run-4565a

const TC = {
  '001': 'TC-001 (SBH-5315)',
  '002': 'TC-002 (SBH-5316)',
  '003': 'TC-003 (SBH-5317)',
  '004': 'TC-004 (SBH-5318)',
  '005': 'TC-005 (SBH-5319)',
  '006': 'TC-006 (SBH-5320)',
} as const;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const STATE = path.join(__dirname, '..', '..', '..', '.cache', '4565', `state-${SYSTEM}${process.env.SBH4565_STATE === 'next' ? '-next' : ''}.json`);
const NEXT = process.env.SBH4565_STATE === 'next';
const LAB = { code: 'LAB0000108', name: 'Urine Glucose (Random) (32203)', search: 'Urine Glucose' };
const IMG = { code: OPD.futureImg.code, name: 'LEFT ANKLE', schedule: 'SBH-4565 08:00-20:00' };
const main = (page: Page) => page.getByRole('main');

type Key = 'A' | 'B' | 'C';
interface Pt {
  hn?: string;
  name?: string;
  patient?: NewPatient;
  /** เวลานัดพบแพทย์ เช่น "11:00 - 12:00" */
  slot?: string;
  date?: string;
  vn?: string;
  en?: string;
  labTask?: number;
  checkedIn?: boolean;
}
type State = Record<Key, Pt>;

function load(): State {
  const s: State = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { A: {}, B: {}, C: {} };
  for (const k of (process.env.SBH4565_NEW ?? '').split(',').filter(Boolean) as Key[]) s[k] = {};
  return s;
}
const save = (s: State) => {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 2));
};

async function register(page: Page, s: State, key: Key, auth: () => string, note: (t: string, d: string) => void) {
  const p = s[key];
  if (!p.hn) {
    await page.goto('/cortex/apps');
    await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
    const r = await registerRegPatient(page, auth(), 'SBH4565');
    Object.assign(p, { hn: r.hn, patient: r.patient, name: `${r.patient.firstName} ${r.patient.familyName}` });
    save(s);
  }
  note(`ผู้ป่วย ${key}`, `${p.name} · HN ${p.hn}`);
}

/** หน้าสร้างนัดหมาย: คลินิกอายุรกรรม · ติดตามอาการ · วันนี้ */
async function openAppointmentForm(page: Page, hn: string) {
  await gotoPatientNoVisit(page, hn);
  await page.getByRole('menuitem', { name: /สร้างนัดหมาย$/ }).click({ force: true });
  const type = main(page).locator('.ant-select[name="serviceType"]').filter({ visible: true }).first();
  await expect(type).toBeVisible({ timeout: 60_000 });
  await page.mouse.move(600, 700);
}

/** สร้างนัดพบแพทย์ (ค่าตั้งต้น = วันนี้ ช่วงแรกที่ยังนัดได้ · อายุรกรรม) + Order ล่วงหน้า Lab (+ X-ray ผูกนัดรังสี) → เวลานัด */
async function createTodayAppointment(page: Page, o: { xray: boolean; date?: string; clinic?: string; time?: string }): Promise<string> {
  const m = main(page);
  const today = o.date ?? dayFromNow(0);
  const clinicName = o.clinic ?? OPD.clinic;
  const type = m.locator('.ant-select[name="serviceType"]').filter({ visible: true }).first();
  const clinic = m.locator('.ant-form-item').filter({ has: page.locator('label:text-is("คลินิก/หน่วยบริการ:")') }).filter({ visible: true }).first();
  if (!(await clinic.innerText()).includes(clinicName)) {
    await clinic.locator('.ant-select').click();
    await page.keyboard.type(clinicName.replace('คลินิก', ''), { delay: 30 });
    await options(page).filter({ hasText: new RegExp(`^(\\w+ - )?${clinicName}$`) }).first().click();
  }
  await expect(clinic).toContainText(clinicName);
  await type.click();
  await options(page).filter({ hasText: new RegExp(`^(\\S+ - )?${OPD.service}$`) }).first().click();
  await pickCalendarDay(page, m.locator('.ant-picker-calendar').filter({ visible: true }).first(), today);
  // ช่วงที่ผ่านแล้วซ่อนอยู่ใต้ "แสดงข้อมูลที่ผ่านมาแล้ว" → ช่วงแรกที่เห็น = ช่วงแรกที่ยังนัดได้
  const slots = m.locator('.ant-radio-wrapper').filter({ hasText: /\d\d:\d\d - \d\d:\d\d/ }).filter({ visible: true });
  await expect(slots.first(), 'วันนี้ต้องมีช่วงเวลาที่นัดได้').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
  const slot = o.time ? slots.filter({ hasText: `${o.time} -` }).first() : slots.first();
  await slot.click();
  await expect(slot.locator('.ant-radio-checked')).toHaveCount(1);
  const time = norm(await slot.innerText());
  const addOrder = m.getByRole('button', { name: /เพิ่ม Order/ });
  await markEvidence(filled(slot, `นัด ${thaiDate(today)} ${time}`), clicked(addOrder));
  await snapEvidence(page, 'ก่อนกด — เพิ่ม Order ของนัด');
  await clearEvidenceMarks(page);
  await addOrder.click();

  const dialog = page.getByRole('dialog').filter({ hasText: 'Order สำหรับนัดหมาย' });
  await dialog.getByRole('button', { name: /Lab Checklist/ }).click();
  const chk = page.getByRole('dialog').filter({ hasText: 'Lab Group Checklist' });
  await expect(chk).toBeVisible({ timeout: 30_000 });
  await chk.getByPlaceholder('ค้นหารายการ Order').fill(LAB.search);
  const item = chk.locator('label.ant-checkbox-wrapper').filter({ hasText: LAB.name }).first();
  await expect(item).toBeVisible({ timeout: 30_000 });
  await item.click();
  const otherDay = chk.getByText('วันอื่น', { exact: true });
  await otherDay.click();
  const due = chk.locator('.ant-picker input').first();
  await expect(due).toBeVisible();
  if ((await due.inputValue()) !== thaiDate(today)) {
    await due.click();
    await page.keyboard.type(thaiDate(today), { delay: 30 });
    // ปฏิทินค้างบังช่องถัดไป (Escape ไม่ปิด) → คลิกวันที่เลือก
    await page.locator('.ant-picker-dropdown:visible .ant-picker-cell-in-view').filter({ hasText: new RegExp(`^${Number(today.slice(8))}$`) }).first().click();
  }
  await expect(due, 'วันที่ทำ Lab = วันนัด').toHaveValue(new RegExp(thaiDate(today)));
  const addLab = chk.getByRole('button', { name: /เพิ่มลงตะกร้า/ });
  await markEvidence(filled(item, LAB.code), filled(due), clicked(addLab));
  await snapEvidence(page, 'ก่อนกด — เพิ่ม Lab ล่วงหน้าลงตะกร้า');
  await clearEvidenceMarks(page);
  await addLab.click();
  const labCart = dialog.getByRole('row').filter({ hasText: LAB.code }).last();
  await expect(labCart, 'Lab ต้องอยู่ในตะกร้า').toBeVisible({ timeout: 30_000 });
  await expect(chk).toBeHidden({ timeout: 20_000 });

  const marks = [expected(labCart, 'Lab ล่วงหน้า')];
  if (o.xray) {
    const box = dialog.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
    await box.click();
    await page.keyboard.type(IMG.code, { delay: 30 });
    await options(page).filter({ hasText: OPD.futureImg.name }).first().click({ timeout: 30_000 });
    const room = dialog.locator('.ant-form-item').filter({ hasText: 'ห้องตรวจ' }).first();
    await room.getByRole('button').first().click({ timeout: 30_000 });
    const dlg = page.getByRole('dialog').filter({ hasText: 'เลือกห้อง Imaging' }).last();
    await expect(dlg).toBeVisible({ timeout: 30_000 });
    const schedule = dlg.locator('.ant-select').nth(1);
    await expect(schedule).toContainText(/\S/, { timeout: 30_000 });
    await page.waitForTimeout(2_000);
    await schedule.click();
    await options(page).filter({ hasText: IMG.schedule }).first().click();
    await expect(schedule).toContainText(IMG.schedule);
    const day = String(Number(today.slice(8)));
    const cell = dlg.locator('button[class*="_cell_"]:not([disabled])').filter({ has: page.locator('span[class*="_dateNum_"]', { hasText: new RegExp(`^${day}$`) }) }).first();
    await cell.click({ timeout: 30_000 });
    const summary = dlg.getByText(/จองรอบใหม่วันที่/).first();
    await expect(summary).toContainText(`${thaiDate(today)} เวลา 08:00`, { timeout: 20_000 });
    const pick = dlg.getByRole('button', { name: /^เลือก$/ });
    await markEvidence(filled(schedule), expected(summary), clicked(pick));
    await snapEvidence(page, 'ก่อนกด — เลือกนัดรังสีวันนี้');
    await clearEvidenceMarks(page);
    await pick.click();
    await expect(dlg).toBeHidden({ timeout: 20_000 });
    await dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
    const imgCart = dialog.getByRole('row').filter({ hasText: IMG.code }).last();
    await expect(imgCart, 'X-ray ต้องอยู่ในตะกร้า').toBeVisible({ timeout: 30_000 });
    marks.push(expected(imgCart, 'X-ray ล่วงหน้า'));
  }
  await page.waitForTimeout(1_000);
  const confirm = dialog.getByRole('button', { name: /^ยืนยัน$/ });
  await markEvidence(...marks, clicked(confirm));
  await snapEvidence(page, 'ก่อนกด — ยืนยัน Order ของนัด');
  await clearEvidenceMarks(page);
  await confirm.click();
  await expect(dialog).toBeHidden({ timeout: 20_000 });

  const submit = m.getByRole('button', { name: /Submit/ }).filter({ visible: true }).first();
  const created = page.waitForResponse((r) => /CreatePhysicianAppointment/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await submit.click();
  const dup = page.getByRole('button', { name: 'ยืนยันทำนัดหมายซ้ำ' });
  if (await dup.waitFor({ timeout: 4_000 }).then(() => true, () => false)) await dup.click();
  const body = (await (await created).json()) as { data?: { createPhysicianAppointment?: { id: string } | null } | null; errors?: { message: string }[] };
  expect(body.errors?.map((e) => e.message).join(' · ') ?? '', 'บันทึกนัดต้องสำเร็จ').toBe('');
  expect(body.data?.createPhysicianAppointment?.id, 'บันทึกนัดต้องได้เลขนัด').toBeTruthy();
  await expect(m.getByText('วันนัด, เวลานัด').first(), 'บันทึกแล้วแอปพาไปประวัติการนัดหมาย').toBeVisible({ timeout: 60_000 });
  return time;
}

/** โหมด next: ต้องมีนัดที่เตรียมไว้ และวันนี้ = วันนัด หลัง 07:00 (เปิด Visit ก่อนหน้านั้นพิสูจน์ตัวแก้เรื่องวันตาม UTC ไม่ได้) */
function assertNextReady(p: Pt) {
  if (!NEXT) return;
  if (!p.hn || !p.slot) throw new Error('ยังไม่มีนัดที่เตรียมไว้ — รัน @SBH-4565-PREP3 / PREP7 ก่อนวันนัด');
  const hour = Number(new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit' }).slice(0, 2));
  if (p.date !== dayFromNow(0) || hour < 7) throw new Error(`ต้องรันวันที่ ${p.date} หลัง 07:00`);
}

/** เปิดเมนูของผู้ป่วยในหน้าเดิม แล้วรอตารางนิ่ง */
async function openMenu(page: Page, name: RegExp, ready: Locator) {
  await page.getByRole('menuitem', { name }).dispatchEvent('click');
  await page.mouse.move(900, 900);
  await expect(ready).toBeVisible({ timeout: 60_000 });
  await expect(main(page).locator('.ant-spin-spinning').filter({ visible: true })).toHaveCount(0, { timeout: 60_000 });
  await page.waitForTimeout(2_500);
}

/** ห้อง Lab แท็บ รอเช็คอิน กรอง HN (SBH Dev: ช่องค้นไม่ได้ชื่อ "ค้นหา HN" แบบ Prod) */
async function openLabWaiting(page: Page, hn: string) {
  await gotoLabWorklist(page);
  await page.goto(`/cortex/lab/task-list?tab=initiated&hn=${hn}`);
  const search = main(page).locator('input').first();
  await expect(search).toHaveValue(hn, { timeout: 90_000 });
  const tab = main(page).getByRole('tab', { name: /^รอเช็คอิน/ });
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  return { search, tab };
}
const tabCount = async (tab: Locator) => Number(norm(await tab.innerText()).match(/(\d+)$/)?.[1] ?? NaN);

/** แผงเปิด Visit → เลือกสถานที่ Lab + สิทธิ → สร้าง Visit ตามนัด */
async function openVisit(page: Page, s: State, key: Key, print: PrintCapture) {
  const p = s[key];
  const location = serviceRow(page, 'ห้องปฏิบัติการ').locator('.ant-select').first();
  await location.click();
  const room = options(page).filter({ hasText: /ห้องปฏิบัติการ ชั้น 6/ }).first();
  await room.click();
  await addCoverageFirst(page, OPD.coverage);
  await clearEvidenceMarks(page);
  const v = await createVisit(page, print, { label: 'SBH-4565', patient: p.patient!, hn: p.hn!, detail: `${key} ตามนัด` });
  Object.assign(p, { vn: v.vn, en: v.ens[0] });
  save(s);
}

/** ห้อง Lab: แท็บ รอเช็คอิน มีงานของผู้ป่วยไหม → ตารางเทียบ + กรอบ */
async function checkLabWaiting(page: Page, p: Pt, tc: string, note: (t: string, d: string) => void) {
  const { search, tab } = await openLabWaiting(page, p.hn!);
  const id = await firstLabTaskId(page, 60_000);
  const count = await tabCount(tab);
  const row = id ? labRow(page, id) : undefined;
  const text = row ? norm(await row.innerText()) : '';
  note(`${tc} ห้อง Lab`, `รอเช็คอิน ${count} · งาน ${id ?? '-'} · ${text || 'ไม่มีแถว'}`);
  const rows: CompareRow[] = [
    { label: 'งานของผู้ป่วยในแท็บ รอเช็คอิน', values: ['มี', id ? `มี (HN ${p.hn})` : 'ไม่มีแถว'], same: !!id },
    { label: 'ตัวเลขบนแท็บ รอเช็คอิน', values: ['ไม่เป็น 0', String(count)], same: count > 0 },
  ];
  await showCompareTable(page, `${tc} ห้อง Lab · นัด ${p.slot} · ${p.vn}`, ['Expected', 'จริง'], rows, { side: 'right', width: '560px', top: '420px' });
  await markEvidence(filled(search), { target: tab }, ...(row ? [{ target: row }] : []));
  await snapEvidence(page, `${tc} แท็บรอเช็คอิน`);
  await holdForClip(page, 1_800);
  if (id) p.labTask = id;
  expect(id, 'แท็บ รอเช็คอิน ต้องมีงาน Lab ของผู้ป่วย').toBeTruthy();
  expect(text).toContain(p.hn!);
  expect(count).toBeGreaterThan(0);
}

test.describe('SBH-4565 Order ล่วงหน้าที่ผูกกับนัด', () => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น (22 ธ.ค. 2026)');
  test.beforeEach(async ({ page }) => {
    await useExistingOrderLayout(page);
  });

  test(
    'ผู้ป่วย A: นัดวันนี้ + Lab + X-ray ล่วงหน้า แสดงครบในประวัติการนัดหมาย (TC-001 / 002)',
    {
      tag: ['@SBH-4565', '@SBH-4565-A', '@SBH-5315', '@SBH-5316'],
      annotation: ['SBH-4565', 'SBH-5312', 'SBH-5313', 'SBH-5315', 'SBH-5316'].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(1_200_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      await capturePrintJobs(page); // เครื่องทดสอบไม่มี print agent → ไม่ดักจะขึ้น "ไม่สามารถพิมพ์บัตรนัดหมายได้"
      const s = load();
      const p = s.A;
      const m = main(page);
      await register(page, s, 'A', auth, note);
      if (p.slot) await gotoPatientNoVisit(page, p.hn!);
      else await openAppointmentForm(page, p.hn!);

      await startClip(page, 'TC-001');
      const apptRow = () => m.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `${thaiDate(p.date!)}, ${p.slot}` }).first();
      await soft(`${TC['001']} แถวนัดแสดง Order ล่วงหน้าทั้ง Lab และ X-ray`, async () => {
        if (!p.slot) {
          p.slot = await createTodayAppointment(page, { xray: true });
          p.date = dayFromNow(0);
          save(s);
        }
        note('TC-001 นัด', `${thaiDate(p.date!)} ${p.slot} · Lab ${LAB.code} + X-ray ${IMG.code}`);
        const futLab = m.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: LAB.name }).first();
        const futImg = m.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: IMG.name }).first();
        await openMenu(page, /รายการ Order ล่วงหน้า$/, m.getByText('วันที่ต้องการ / Due date').first());
        await expect(futLab, 'Order ล่วงหน้าต้องมี Lab').toBeVisible({ timeout: 20_000 });
        await expect(futImg, 'Order ล่วงหน้าต้องมี X-ray').toBeVisible({ timeout: 20_000 });
        note('TC-001 Order ล่วงหน้า', `${norm(await futLab.innerText())} | ${norm(await futImg.innerText())}`);
        // กรอบทั้งแถวล้นไปทับแผงประวัติการนัดหมายฝั่งขวา (ตารางเลื่อนแนวนอน) → ตีเฉพาะช่องรายการ
        await markEvidence({ target: futLab.locator('td').nth(2) }, { target: futImg.locator('td').nth(2) });
        await snapEvidence(page, 'TC-001 รายการ Order ล่วงหน้า 2 รายการ');
        await clearEvidenceMarks(page);

        await openMenu(page, /ประวัติการนัดหมาย$/, m.getByText('วันนัด, เวลานัด').first());
        const row = apptRow();
        const toggle = row.getByRole('button', { name: /^[+−–-]/ }).first();
        await markEvidence(clicked(toggle));
        await snapEvidence(page, 'TC-001 ก่อนกด กางแถวนัด');
        await clearEvidenceMarks(page);
        await toggle.click();
        const lab = m.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: LAB.name }).filter({ hasText: /[0-9a-f]{8}-/ }).last();
        const img = m.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: IMG.name }).filter({ hasText: /[0-9a-f]{8}-/ }).last();
        await expect(lab).toBeVisible({ timeout: 20_000 });
        const hasImg = await img.waitFor({ timeout: 10_000 }).then(() => true, () => false);
        const labText = norm(await lab.innerText());
        const imgText = hasImg ? norm(await img.innerText()) : 'ไม่มีแถว';
        note('TC-001 ใต้แถวนัด', `${labText} | ${imgText}`);
        await showCompareTable(
          page,
          `TC-001 Order ใต้นัด ${p.slot} · HN ${p.hn}`,
          ['Expected', 'จริง'],
          [
            { label: `Lab ${LAB.code}`, values: ['แสดง', labText.split(' ')[0] + ' ' + LAB.name], same: true },
            { label: `X-ray ${IMG.code}`, values: ['แสดง', hasImg ? imgText.replace(/ [0-9a-f]{8}-.*$/, '') : 'ไม่มีแถว'], same: hasImg },
          ],
          { side: 'bottom' },
        );
        await markEvidence({ target: lab }, ...(hasImg ? [{ target: img }] : []));
        await snapEvidence(page, 'TC-001 แถวนัดมี Lab + X-ray');
        await holdForClip(page, 1_800);
        expect(hasImg, 'กางแถวนัดแล้วต้องมี X-ray').toBe(true);
      });
      await hideCompareTable(page);

      // TC-002: Step 1 เปิดประวัติ + กางแถวนัดใหม่ แล้วดูส่วน นัดหมายรังสี
      if (!p.slot) throw new Error('ผู้ป่วย A ยังไม่มีนัด — TC-002 ตรวจไม่ได้');
      await gotoPatientNoVisit(page, p.hn!);
      await startClip(page, 'TC-002');
      await soft(`${TC['002']} ส่วนนัดหมายรังสีแสดง X-ray ที่ผูกกับนัด`, async () => {
        await openMenu(page, /ประวัติการนัดหมาย$/, m.getByText('วันนัด, เวลานัด').first());
        await apptRow().getByRole('button', { name: /^\+/ }).first().click();
        await page.waitForTimeout(2_000);
        const heading = m.getByText('นัดหมายรังสี', { exact: true }).first();
        await heading.scrollIntoViewIfNeeded();
        const row = m.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `[${IMG.code}]` }).last();
        const has = await row.waitFor({ timeout: 20_000 }).then(() => true, () => false);
        const text = has ? norm(await row.innerText()) : 'ไม่มีแถว';
        const empty = await m.getByText('ไม่มีรายการที่สั่ง').filter({ visible: true }).count();
        note('TC-002 นัดหมายรังสี', `${text} · ข้อความ "ไม่มีรายการที่สั่ง" ${empty} จุด`);
        await showCompareTable(
          page,
          `TC-002 นัดหมายรังสี · HN ${p.hn}`,
          ['Expected', 'จริง'],
          [
            { label: 'รายการที่สั่ง', values: [`X-ray ${IMG.code}`, text.slice(0, 80)], same: has },
            { label: 'ข้อความ "ไม่มีรายการที่สั่ง"', values: ['ไม่ขึ้น', empty ? 'ขึ้น' : 'ไม่ขึ้น'], same: !empty },
          ],
          { side: 'bottom' },
        );
        await markEvidence(expected(heading), ...(has ? [{ target: row }] : []));
        await snapEvidence(page, 'TC-002 นัดหมายรังสีมี X-ray');
        await holdForClip(page, 1_800);
        expect(has, 'ส่วนนัดหมายรังสีต้องมี X-ray').toBe(true);
        expect(empty, 'ต้องไม่ขึ้น "ไม่มีรายการที่สั่ง"').toBe(0);
      });
      await hideCompareTable(page);
      await startClip(page, 'after');
      finish();
    },
  );

  test(
    'ผู้ป่วย B: Lab ล่วงหน้าขึ้นแผงเปิด Visit → รอเช็คอินห้อง Lab → เช็คอินได้ (TC-003–005)',
    {
      tag: ['@SBH-4565', '@SBH-4565-B', '@SBH-5317', '@SBH-5318', '@SBH-5319'],
      annotation: ['SBH-4565', 'SBH-5312', 'SBH-5313', 'SBH-5317', 'SBH-5318', 'SBH-5319'].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(1_500_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      const s = load();
      const p = s.B;
      assertNextReady(p);
      await register(page, s, 'B', auth, note);
      if (!p.slot) await openAppointmentForm(page, p.hn!);

      if (!p.vn) {
        await startClip(page, 'TC-003');
        await soft(`${TC['003']} แผงเปิด Visit แสดง Lab ที่สั่งล่วงหน้า`, async () => {
          if (!p.slot) {
            p.slot = await createTodayAppointment(page, { xray: false });
            p.date = dayFromNow(0);
            save(s);
          }
          note('TC-003 นัด', `${thaiDate(p.date!)} ${p.slot} · Lab ${LAB.code}`);
          await checkVisitPanel(page, p, 'TC-003', note);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        if (!p.slot) throw new Error('ผู้ป่วย B ยังไม่มีนัด — TC-004 / 005 ตรวจไม่ได้');
      }

      await startClip(page, 'TC-004');
      await soft(`${TC['004']} งาน Lab ขึ้นแท็บรอเช็คอินหลังเปิด Visit`, async () => {
        if (!p.vn) await openVisit(page, s, 'B', print);
        note('TC-004 เปิด Visit', `${p.vn} · EN ${p.en}`);
        await checkLabWaiting(page, p, 'TC-004', note);
        save(s);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      await startClip(page, 'TC-005');
      await soft(`${TC['005']} เช็คอินงาน Lab จากแท็บรอเช็คอินได้`, async () => {
        if (!p.labTask) throw new Error('ตรวจไม่ได้ — ไม่มีงาน Lab ในแท็บ รอเช็คอิน (TC-004 ไม่ผ่าน)');
        const id = p.labTask;
        const { search, tab } = await openLabWaiting(page, p.hn!);
        const button = page.getByTestId(`lab-task-check-in-${id}`);
        await expect(button, 'แถวงาน Lab ต้องมีปุ่ม เช็คอิน').toBeVisible({ timeout: 60_000 });
        const before = await tabCount(tab);
        await markEvidence(filled(search), { target: labRow(page, id) }, expected(button, 'มีปุ่มเช็คอิน'));
        await snapEvidence(page, 'TC-005 ก่อนกด เช็คอิน');
        await clearEvidenceMarks(page);
        // ล้างกรอบ "กด" ทันทีที่แถวย้ายออก (ไม่งั้นค้างลอยบนตารางว่างในคลิป) แล้วตีกรอบแจ้งเตือน
        const action = labRowAction(page, id, 'check-in');
        action.catch(() => undefined);
        await expect(button).toBeHidden({ timeout: 60_000 });
        await clearEvidenceMarks(page);
        const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: 'เช็คอินสำเร็จ' }).first();
        if (await toast.waitFor({ timeout: 5_000 }).then(() => true, () => false)) {
          await toast.hover().catch(() => undefined);
          await markEvidence({ target: toast }, { target: tab }).catch(() => undefined);
          await snapEvidence(page, 'TC-005 หลังกด เช็คอินสำเร็จ');
        }
        const api = await action;
        p.checkedIn = true;
        save(s);
        await clearEvidenceMarks(page);
        await expect.poll(() => tabCount(tab), { timeout: 30_000 }).toBe(before - 1);
        const counts = (await main(page).getByRole('tab').allInnerTexts()).map(norm);
        const next = main(page).getByRole('tab').filter({ hasText: /1$/ }).first();
        const nextName = norm(await next.innerText()).replace(/\s*\d+$/, '');
        await next.click();
        const row = labRow(page, id);
        await expect(row, `งานต้องอยู่แท็บ ${nextName}`).toBeVisible({ timeout: 30_000 });
        await page.waitForTimeout(1_500);
        const text = norm(await row.innerText());
        note('TC-005 เช็คอิน', `${api} · แท็บ ${counts.join(' | ')} · ${text}`);
        await showCompareTable(
          page,
          `TC-005 เช็คอิน Lab · HN ${p.hn}`,
          ['Expected', 'จริง'],
          [
            { label: 'ปุ่ม เช็คอิน', values: ['มี', 'มี (กดแล้ว)'], same: true },
            { label: 'แท็บ รอเช็คอิน (HN นี้)', values: ['งานย้ายออก', `${before} → ${before - 1}`], same: true },
            { label: 'ขั้นถัดไป', values: ['งานอยู่แท็บถัดไป', `แท็บ ${nextName}`], same: true },
          ],
          { side: 'right', width: '560px', top: '420px' },
        );
        await markEvidence({ target: next }, { target: row });
        await snapEvidence(page, 'TC-005 หลังเช็คอิน ย้ายแท็บ');
        await holdForClip(page, 1_800);
      });
      await hideCompareTable(page);
      await startClip(page, 'after');
      finish();
    },
  );

  test(
    'ผู้ป่วย C: Lab ล่วงหน้าผูกกับนัด เกิดงานรอเช็คอินตามเดิม (TC-006)',
    {
      tag: ['@SBH-4565', '@SBH-4565-C', '@SBH-5320'],
      annotation: ['SBH-4565', 'SBH-5312', 'SBH-5314', 'SBH-5320'].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(1_200_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      const s = load();
      const p = s.C;
      assertNextReady(p);
      await register(page, s, 'C', auth, note);
      if (!p.slot) await openAppointmentForm(page, p.hn!);
      await startClip(page, 'TC-006');
      await soft(`${TC['006']} นัดวันนี้ + Lab ล่วงหน้า เกิดงานรอเช็คอิน`, async () => {
        if (!p.slot) {
          p.slot = await createTodayAppointment(page, { xray: false });
          p.date = dayFromNow(0);
          save(s);
        }
        note('TC-006 นัด', `${thaiDate(p.date!)} ${p.slot} · Lab ${LAB.code}`);
        if (!p.vn) {
          await checkVisitPanel(page, p, 'TC-006', note);
          await hideCompareTable(page);
          await clearEvidenceMarks(page);
          await openVisit(page, s, 'C', print);
        }
        note('TC-006 เปิด Visit', `${p.vn} · EN ${p.en}`);
        await checkLabWaiting(page, p, 'TC-006', note);
        save(s);
      });
      await hideCompareTable(page);
      await startClip(page, 'after');
      finish();
    },
  );
});

/** วันก่อนนัด: ลงทะเบียน + นัดพรุ่งนี้ตามเวลาที่ TC ต้องใช้ + Lab ล่วงหน้า (ไม่เปิด Visit) */
const PREP = [
  { key: 'B' as Key, tag: 'PREP3', tc: 'TC-003', issue: 'SBH-5317', clinic: 'ห้องตรวจแผนกฉุกเฉิน', time: '03:00' },
  { key: 'C' as Key, tag: 'PREP7', tc: 'TC-006', issue: 'SBH-5320', clinic: OPD.clinic, time: '07:00' },
];
for (const c of PREP) {
  test(
    `เตรียมนัดพรุ่งนี้ ${c.time} + Lab ล่วงหน้า (${c.tc})`,
    { tag: ['@SBH-4565-PREP', `@SBH-4565-${c.tag}`], annotation: ['SBH-4565', c.issue].map(linear) },
    async ({ page }) => {
      test.skip(SYSTEM !== 'sbh-dev' || !NEXT, 'ใช้กับ SBH Dev + SBH4565_STATE=next เท่านั้น');
      test.setTimeout(900_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      await useExistingOrderLayout(page);
      await capturePrintJobs(page);
      page.on('request', (r) => {
        if (/mutation CreatePhysicianAppointment/.test(r.postData() ?? '')) note('คำสั่งสร้างนัด', JSON.stringify(JSON.parse(r.postData()!).variables));
      });
      const s = load();
      const p = s[c.key];
      const m = main(page);
      await register(page, s, c.key, auth, note);
      if (p.slot) await gotoPatientNoVisit(page, p.hn!);
      else await openAppointmentForm(page, p.hn!);
      await startClip(page, `${c.tc}-prep`);
      await soft(`${c.tc} ขั้น 1 สร้างนัดพรุ่งนี้ ${c.time} + Lab`, async () => {
        if (!p.slot) {
          const date = dayFromNow(1);
          p.slot = await createTodayAppointment(page, { xray: false, date, clinic: c.clinic, time: c.time });
          p.date = date;
          save(s);
        } else await openMenu(page, /ประวัติการนัดหมาย$/, m.getByText('วันนัด, เวลานัด').first());
        const row = m.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `${thaiDate(p.date!)}, ${p.slot}` }).first();
        await expect(row, 'ประวัติการนัดหมายต้องมีนัดนี้').toBeVisible({ timeout: 30_000 });
        await expect(row).toContainText(c.clinic);
        await row.getByRole('button', { name: /^\+/ }).first().click();
        const lab = m.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: LAB.name }).filter({ hasText: /[0-9a-f]{8}-/ }).last();
        await expect(lab, 'นัดต้องมี Lab ล่วงหน้า').toBeVisible({ timeout: 20_000 });
        note(`${c.tc} นัด`, `HN ${p.hn} · ${norm(await row.innerText())} | ${norm(await lab.innerText())}`);
        await markEvidence({ target: row }, { target: lab });
        await snapEvidence(page, `${c.tc} นัดพรุ่งนี้มี Lab`);
        await holdForClip(page, 1_800);
      });
      await clearEvidenceMarks(page);
      await startClip(page, 'after');
      finish();
    },
  );
}

/** เวชระเบียน → แผงเปิด Visit → แถวนัด + แถวห้องปฏิบัติการ (Lab ล่วงหน้า) */
async function checkVisitPanel(page: Page, p: Pt, tc: string, note: (t: string, d: string) => void) {
  await openVisitPanel(page, p.hn!);
  const appt = serviceRow(page, 'ข้อมูลนัดหมาย');
  const lab = serviceRow(page, 'ห้องปฏิบัติการ');
  await expect(appt, 'แผงเปิด Visit ต้องแสดงนัดของวันนี้').toBeVisible({ timeout: 60_000 });
  const has = await lab.waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await page.waitForTimeout(1_500);
  const labText = has ? norm(await lab.innerText()) : 'ไม่มีแถว';
  note(`${tc} แผงเปิด Visit`, `${norm(await appt.innerText())} | ${labText}`);
  await showCompareTable(
    page,
    `${tc} แผงเปิด Visit · นัด ${p.slot} · HN ${p.hn}`,
    ['Expected', 'จริง'],
    [{ label: 'รายการ Lab ล่วงหน้า', values: ['แสดงในแผง', has ? 'มีแถว ห้องปฏิบัติการ' : 'ไม่มีแถว'], same: has }],
    { side: 'right', width: '560px', top: '640px' },
  );
  await markEvidence({ target: appt }, ...(has ? [{ target: lab }] : []));
  await snapEvidence(page, `${tc} แผงเปิด Visit มี Lab`);
  await holdForClip(page, 1_800);
  expect(has, 'แผงเปิด Visit ต้องแสดงรายการ Lab ที่สั่งล่วงหน้า').toBe(true);
}
