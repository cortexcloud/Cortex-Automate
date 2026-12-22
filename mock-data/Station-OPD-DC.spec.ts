import type { Browser, Locator, Page } from '@playwright/test';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { finishVideo } from '../helpers/functions/fixtures';
import { capturePrintJobs, hidePdf, showPdf } from '../helpers/functions/print-capture';
import { BizSim, type StepCtx } from './bizsim';
import {
  OPD, addSelectedDrug, answerOrderAlert, appointmentHistoryRow, createAppointment, gotoEmr, openCpoe, openNurseWindow, orderHomeMed, printAppointmentSlip,
  saveDischarge, selectDrug, setVisitStatus, signOrders, type Appointment, type PrintCapture,
} from './bizsim-opd';
import { expect, test } from './fixtures';
import {
  CLINIC1, CLINIC2, DC_ISSUES, addClinic2, afterExamRow, chooseDischargeType, clickDischarge, createReferOutDocument, dischargePanel, dischargeType, oddTexts,
  printQueueTickets, queueGrid, saveDischargeRaw, savedByLine, scheduleClinic2, snapTicket, tomorrow, type QueueTicket,
} from './station-dc';
import { rowInTab, screenAndReady } from './station-dx';
import { NED } from './station-doc';
import { XRAY, cancelCpoeRow, rejectImgTask, whereIsImgTask } from './station-img';
import { addOrder, norm, openEmr, openWalkIn, rightMenu, scheduleAndCheckIn, type NurVisit } from './station-nur';
import { closeRegVisit, historyRowOf, printSlipFromPanel, type PrintedDoc } from './station-reg';
import { SYSTEM } from './uat-er';

// หมวด DC (Discharge / ส่งต่อ ของพยาบาล 4 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 3–4 ธ.ค. 2026
// ผู้ใช้เลือก: DC-001 แยก 3 กรณีผู้ป่วยแยกราย (มียา PARACETAMOL / ไม่มียาสั่ง X-Ray = ข้อสังเกต / 2 คลินิก) · DC-003 คลินิกที่ 2 Claude เลือก (00103 คลินิกอายุรกรรมทั่วไป) ·
// DC-004 นัดวันถัดไปปล่อยไว้ · ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-DC-00x-<ลำดับ>" · Super_User (ดร. วิชัย) ตรวจ · บัญชี Nurse จำหน่าย · ปิด Visit ท้ายข้อ
// รันทีละข้อ เปิดจอ:
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-DC --headed --grep "@DC-001-1" --project=chrome --no-deps --output=.cache/run-dc

const main = (page: Page) => page.getByRole('main');

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(60 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const open = new Map<string, string>();
  return { run, authorization, print, open };
}
type Case = Awaited<ReturnType<typeof startCase>>;

async function finishCase(page: Page, run: BizSim, open: Map<string, string>, nurse?: Page) {
  if (nurse) {
    await finishVideo(nurse).catch(() => undefined);
    await nurse.context().close().catch(() => undefined);
  }
  for (const [vn, hn] of [...open]) {
    await run.step(`ปิด Visit ${vn} ท้ายข้อ`, async (s) => {
      s.note(await closeRegVisit(page, hn, vn));
      open.delete(vn);
    }, { pre: true });
  }
  for (const [vn, hn] of open) console.log(`  ⚠ Visit ยังเปิดอยู่: HN ${hn} VN ${vn}`);
  console.log(`  ผล: ${await run.save()}`);
}

/** เตรียม: ผู้ป่วยใหม่ + Visit Walk-in + ลงตาราง + เช็คอิน + คัดกรอง (พร้อมตรวจ) */
async function prepare(c: Case, page: Page, caseId: string): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step('เตรียม: ผู้ป่วยใหม่ + Visit + ลงตาราง + เช็คอิน', async (s) => {
    v = await openWalkIn(page, c.authorization(), c.print, caseId);
    c.open.set(v.vn, v.hn);
    Object.assign(c.run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}` });
    s.note(`HN ${v.hn} · VN ${v.vn} · EN ${v.en}`);
    s.note(await scheduleAndCheckIn(page, v));
    s.provide('visit');
  }, { pre: true });
  await c.run.step('เตรียม: คัดกรอง (V/S) + สถานะ พร้อมตรวจ', async (s) => {
    s.note(await screenAndReady(page, v!, caseId));
    s.provide('ready');
  }, { pre: true, needs: ['visit'] });
  return v;
}

/** เปิด EMR ของ EN (Prod โหลดช้าเป็นช่วง → ลองใหม่ 1 ครั้ง) */
async function emr(page: Page, hn: string, vn: string, en: string) {
  await gotoEmr(page, hn, vn, en).catch(async () => {
    await page.goto('/cortex/apps');
    await page.waitForTimeout(3_000);
    await gotoEmr(page, hn, vn, en);
  });
  await page.waitForTimeout(3_000);
}

/** แพทย์สั่ง PARACETAMOL (Home med) แบบตอบหน้าต่างเตือนได้ (คลินิกที่ 2 สั่งยาซ้ำ → Drug Alert) */
async function orderPara(page: Page, reason: string): Promise<string> {
  await openCpoe(page);
  await page.mouse.move(400, 600);
  await selectDrug(page, OPD.homeMed.code);
  const r = await addSelectedDrug(page, OPD.homeMed.code, OPD.homeMed.qty);
  let alertText = '';
  if (r.alert) alertText = (await answerOrderAlert(page, reason)).text.slice(0, 120);
  const signed = await signOrders(page, reason);
  expect(signed.accepted, `ส่งคำสั่งยาไม่สำเร็จ: ${signed.error}`).toBe(true);
  return `สั่ง ${OPD.homeMed.code} ${OPD.homeMed.name} × ${OPD.homeMed.qty} · ส่งคำสั่งแล้ว${alertText ? ` (แจ้งเตือน: ${alertText})` : ''}`;
}

/** ส่งคำสั่ง (กดแล้วบางครั้งไม่ยิง SignOPDOrders — DC-001-2 4 ธ.ค.) → รอ "บันทึกแล้ว" แล้วกดซ้ำได้ 3 ครั้ง */
async function signRetry(page: Page) {
  for (let i = 0; i < 3; i++) {
    await expect(main(page).getByText('บันทึกแล้ว', { exact: true }).first()).toBeVisible({ timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(1_500);
    const signed = graphqlMutation(page, 'SignOPDOrders', 25_000).catch(() => undefined);
    await page.mouse.move(400, 600);
    await main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first().click();
    const res = await signed;
    if (!res) continue;
    const body = (await res.json()) as { data?: { signOPDOrders?: { accepted?: boolean } }; errors?: { message: string }[] };
    expect(body.data?.signOPDOrders?.accepted, `ส่งคำสั่งไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBe(true);
    return;
  }
  throw new Error('กดส่งคำสั่ง 3 ครั้งแล้วไม่ยิง SignOPDOrders');
}

/** ยกเลิก Order ยาที่ค้างในแผงคำสั่งการรักษา (ปุ่ม ยกเลิก ในแถว → ยืนยัน) — คืนจำนวนแถว / error */
async function cancelDrugRows(page: Page, code: string): Promise<string> {
  await openCpoe(page);
  await page.mouse.move(400, 600);
  let n = 0;
  for (let i = 0; i < 3; i++) {
    const row = main(page).getByRole('row').filter({ hasText: `[${code}]` }).first();
    if (!(await row.isVisible({ timeout: 10_000 }).catch(() => false))) break;
    const btn = row.getByRole('button', { name: 'ยกเลิก' });
    if (!(await btn.count())) return `แถว ${code} ไม่มีปุ่มยกเลิก (ยกเลิกแล้ว ${n})`;
    // เมนูขวากางค้างบังปุ่ม + ตารางเลื่อนแนวนอน (DC-001-1 4 ธ.ค.) → กดผ่าน DOM
    await btn.dispatchEvent('click');
    await page.locator('.ant-popover:visible, .ant-popconfirm:visible, .ant-modal:visible').getByRole('button', { name: 'ยืนยัน' }).click();
    const gone = await expect(row).toBeHidden({ timeout: 30_000 }).then(() => true, () => false);
    if (!gone) {
      const notice = norm((await page.locator('.ant-notification-notice, .ant-message-notice').allInnerTexts()).join(' | '));
      return `ยกเลิก ${code} ไม่สำเร็จ${notice ? ` (${notice.slice(0, 160)})` : ''} · ยกเลิกแล้ว ${n}`;
    }
    n++;
  }
  return `ยกเลิก Order ${code} ${n} แถว`;
}

/** หน้าต่าง Nurse (ล็อกอินเอง) — เปิดครั้งเดียวต่อข้อ */
async function nurseWindow(browser: Browser, holder: { nw?: { nurse: Page; print: PrintCapture } }) {
  holder.nw ??= await openNurseWindow(browser);
  return holder.nw;
}

/** ขั้น 1: Nurse เลือกผู้ป่วยในรายการผู้ป่วยนอกที่สถานะ ตรวจเสร็จ */
async function pickDoneRow(s: StepCtx, nurse: Page, hn: string, clinic = CLINIC1.name): Promise<Locator> {
  s.shotsOn(nurse);
  const row = await afterExamRow(nurse, hn, clinic);
  await expect(row, 'แถวต้องอยู่สถานะ ตรวจเสร็จ').toContainText('ตรวจเสร็จ');
  await markEvidence(expected(row));
  await snapEvidence(nurse, `หลังตรวจ — ${clinic} ตรวจเสร็จ`);
  s.note(`รายการผู้ป่วยนอก ช่องหลังตรวจ: ${norm(await row.innerText()).slice(0, 170)}`);
  return row;
}

/** ขั้น 2: กดจำหน่าย → แผง Discharge → จำหน่ายรูปแบบอื่น = With Approval (กลับบ้าน) */
async function dischargeHome(s: StepCtx, nurse: Page, row: Locator) {
  s.shotsOn(nurse);
  await clickDischarge(nurse, row);
  const type = dischargeType(nurse);
  await type.scrollIntoViewIfNeeded();
  await expect(type.locator('xpath=ancestor::*[contains(@class,"ant-select")][1]')).toContainText('With Approval');
  await markEvidence(expected(type.locator('xpath=ancestor::*[contains(@class,"ant-select")][1]')));
  await snapEvidence(nurse, 'แผง Discharge — จำหน่ายรูปแบบอื่น With Approval');
  s.note('กดจำหน่าย → แผง Discharge · จำหน่ายรูปแบบอื่น = With Approval (กลับบ้าน — ตัวเลือกไม่มีคำว่า "กลับบ้าน")');
}

/** ขั้น 3: พิมพ์บัตรคิวทุกแถวของตารางการจัดการหลังตรวจ + ภาพบัตร */
async function printTickets(s: StepCtx, nurse: Page, print: PrintCapture, label: string): Promise<QueueTicket[]> {
  s.shotsOn(nurse);
  const tickets = await printQueueTickets(nurse, print);
  const grid = queueGrid(nurse);
  await grid.scrollIntoViewIfNeeded();
  await markEvidence(expected(grid));
  await snapEvidence(nurse, `การจัดการหลังตรวจ — ${label}`);
  if (!tickets.length) s.note(`${label}: ตารางการจัดการหลังตรวจไม่มีแถวคิว`);
  for (const [i, t] of tickets.entries()) {
    s.note(`${label} แถว ${i + 1} [${t.row}] → บัตร: ${t.text ? t.text.slice(0, 260) : 'กดแล้วไม่มีงานพิมพ์'}`);
    await snapTicket(nurse, t, `บัตรคิว ${label} ${i + 1} ${t.row}`.slice(0, 60));
  }
  return tickets;
}

/** ขั้นบันทึก Discharge + แจ้งเตือนหลอก + "บันทึกเมื่อ … โดย" */
async function saveAndCheckBy(s: StepCtx, nurse: Page) {
  s.shotsOn(nurse);
  const saved = await saveDischarge(nurse);
  s.note(`บันทึก Discharge: UpsertOpdDischargeSummary COMPLETE (dischargeTypeCode ${saved.dischargeTypeCode})`);
  if (saved.falseError) await s.bug(DC_ISSUES.falseError, `บันทึกแล้ว statusCode COMPLETE แต่แจ้งเตือน "${saved.falseError}"`, { target: saved.notice });
  const by = await savedByLine(nurse);
  if (/[0-9a-f]{8}-[0-9a-f]{4}-/.test(by.text)) await s.bug(DC_ISSUES.savedByUuid, `โหลดหน้าใหม่แล้วแสดง "${by.text}"`, { target: by.target });
  else {
    s.fixed(DC_ISSUES.savedByUuid, `แสดง "${by.text}"`);
    await markEvidence(expected(by.target));
    await snapEvidence(nurse, 'บันทึกเมื่อ … โดย');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
test(`DC-001-1 Discharge กลับบ้าน: มียา → บัตรคิวการเงิน / ห้องยา + บัตรนัด (${SYSTEM})`, { tag: '@DC-001-1' }, async ({ page, browser }) => {
  const c = await startCase(page, 'DC-001-1', 'Discharge กลับบ้าน — ผู้ป่วยมียา (บัตรคิวการเงิน / ห้องยา + บัตรนัด)');
  const { run } = c;
  const h: { nw?: { nurse: Page; print: PrintCapture } } = {};
  let v: NurVisit | undefined;
  let appt: Appointment | undefined;
  try {
    v = await prepare(c, page, 'DC-001');
    await run.step(`เตรียม: แพทย์สั่งยา ${OPD.homeMed.code} + นัดติดตาม + ตรวจเสร็จ`, async (s) => {
      await openEmr(page, v!);
      await orderHomeMed(page);
      s.note(`สั่ง ${OPD.homeMed.code} ${OPD.homeMed.name} × ${OPD.homeMed.qty} (Home med) · ส่งคำสั่งแล้ว`);
      appt = await createAppointment(page);
      s.note(`นัดติดตาม ${appt.start}${appt.slipError ? ` · พิมพ์บัตรนัดอัตโนมัติ ${appt.slipError}` : ''}`);
      await emr(page, v!.hn, v!.vn, v!.en);
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    let row: Locator | undefined;
    await run.step('1 กดเลือกคนไข้จากรายการผู้ป่วยนอก ที่สถานะ ตรวจเสร็จ', async (s) => {
      row = await pickDoneRow(s, (await nurseWindow(browser, h)).nurse, v!.hn);
      s.provide('row');
    }, { needs: ['done'] });
    await run.step('2 เลือกประเภทการ Discharge เป็น กลับบ้าน', async (s) => {
      await dischargeHome(s, h.nw!.nurse, row!);
      s.provide('form');
    }, { needs: ['row'] });
    await run.step('3 พิมพ์บัตรคิว การเงิน / ห้องยา ที่หน้า Discharge (ตรวจสอบชื่อคิว)', async (s) => {
      const t = await printTickets(s, h.nw!.nurse, h.nw!.print, 'มียา');
      const pharmacy = t.find((x) => /ยา/.test(`${x.row} ${x.text}`));
      const cashier = t.find((x) => /การเงิน/.test(`${x.row} ${x.text}`));
      s.note(`มีคิวห้องยา: ${pharmacy ? 'มี' : 'ไม่มี'} · มีคิวการเงิน: ${cashier ? 'มี' : 'ไม่มี'} · ภาพบัตรตรวจสระซ้อน / เลขใต้คิว / ขั้นตอนรับบริการด้วยตา`);
      if (!pharmacy || !cashier) await s.bug(DC_ISSUES.queueCard, `ผู้ป่วยมียา แต่ตารางการจัดการหลังตรวจ ${!pharmacy ? 'ไม่มีคิวห้องยา' : ''} ${!cashier ? 'ไม่มีคิวการเงิน' : ''}`.trim(), { target: queueGrid(h.nw!.nurse) });
    }, { needs: ['form'] });
    await run.step('บันทึก Discharge + ตรวจ "บันทึกเมื่อ … โดย"', async (s) => {
      await saveAndCheckBy(s, h.nw!.nurse);
      s.provide('saved');
    }, { needs: ['form'] });
    await run.step('4 พิมพ์บัตรนัดที่เมนู ประวัติการนัดหมาย', async (s) => {
      const nurse = h.nw!.nurse;
      s.shotsOn(nurse);
      const r = await appointmentHistoryRow(nurse, appt!.start);
      await markEvidence(expected(r));
      await snapEvidence(nurse, 'ประวัติการนัดหมาย — แถวนัดติดตาม');
      const before = h.nw!.print.jobs.length;
      const slip = await printAppointmentSlip(nurse, r, 'TH', h.nw!.print);
      if (slip.error) await s.bug(DC_ISSUES.apptSlip, `พิมพ์ใบนัด (TH) ไม่ได้ (${slip.error})`, { target: nurse.locator('.ant-notification-notice').first() });
      else {
        s.fixed(DC_ISSUES.apptSlip, `พิมพ์ใบนัด (TH) ได้: ${slip.text?.replace(/\s+/g, ' ').slice(0, 200)}`);
        const job = h.nw!.print.jobs[before];
        if (job) {
          const overlay = await showPdf(nurse, job.pdf, 'ใบนัด (TH)', 1, { fit: 'height' });
          await markEvidence(expected(overlay));
          await snapEvidence(nurse, 'ใบนัด (TH)');
          await hidePdf(nurse);
        }
      }
    }, { needs: ['saved'] });
    await run.step(`เก็บกวาด: ยกเลิก Order ยา ${OPD.homeMed.code} ก่อนปิด Visit (นัดติดตามปล่อยไว้)`, async (s) => {
      await emr(page, v!.hn, v!.vn, v!.en);
      s.note(await cancelDrugRows(page, OPD.homeMed.code));
    }, { pre: true, needs: ['done'] });
  } finally {
    await finishCase(page, run, c.open, h.nw?.nurse);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`DC-001-2 Discharge กลับบ้าน: ไม่มียา สั่ง X-Ray → คิวการเงิน / ห้องยา (ข้อสังเกต) (${SYSTEM})`, { tag: '@DC-001-2' }, async ({ page, browser }) => {
  const c = await startCase(page, 'DC-001-2', 'Discharge กลับบ้าน — ไม่มียา สั่ง X-Ray (ข้อสังเกตคิวการเงิน / ห้องยา)');
  const { run } = c;
  const h: { nw?: { nurse: Page; print: PrintCapture } } = {};
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'DC-001');
    await run.step(`เตรียม: แพทย์สั่ง X-Ray ${XRAY.code} (ไม่สั่งยา) + ตรวจเสร็จ`, async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      await addOrder(page, XRAY.code);
      s.provide('ordered');
      await signRetry(page);
      s.note(`สั่ง ${XRAY.code} ${XRAY.name} · ส่งคำสั่งแล้ว`);
      await emr(page, v!.hn, v!.vn, v!.en);
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    let row: Locator | undefined;
    await run.step('1 กดเลือกคนไข้จากรายการผู้ป่วยนอก ที่สถานะ ตรวจเสร็จ', async (s) => {
      row = await pickDoneRow(s, (await nurseWindow(browser, h)).nurse, v!.hn);
      s.provide('row');
    }, { needs: ['done'] });
    await run.step('2 เลือกประเภทการ Discharge เป็น กลับบ้าน', async (s) => {
      await dischargeHome(s, h.nw!.nurse, row!);
      s.provide('form');
    }, { needs: ['row'] });
    await run.step('5 กรณีไม่มียา: ระบบต้องไม่ออกบัตรคิวห้องยา (+ ข้อสังเกตคิวการเงิน)', async (s) => {
      const nurse = h.nw!.nurse;
      const t = await printTickets(s, nurse, h.nw!.print, 'ไม่มียา');
      const pharmacy = t.find((x) => /ยา/.test(`${x.row} ${x.text}`));
      const cashier = t.find((x) => /การเงิน/.test(`${x.row} ${x.text}`));
      s.note(`[ข้อสังเกต — ผู้ใช้ให้ดูอย่างเดียว] คิวการเงิน: ${cashier ? `มี (${cashier.row})` : 'ไม่มี'} · คิวห้องยา: ${pharmacy ? `มี (${pharmacy.row}) ✗` : 'ไม่มี ✓'}`);
      const slip = main(nurse).locator('section[aria-label="ใบนำทางไปจุดบริการอื่น"]');
      if (await slip.count()) {
        s.note(`ใบนำทางไปจุดบริการอื่น: ${norm(await slip.innerText()).slice(0, 200)}`);
        await slip.scrollIntoViewIfNeeded();
        await markEvidence(expected(slip));
        await snapEvidence(nurse, 'ใบนำทางไปจุดบริการอื่น (X-Ray)');
      }
      if (pharmacy) await s.bug(DC_ISSUES.queueCard, `ไม่มียา แต่มีบัตรคิวห้องยา "${pharmacy.row}"`, { target: queueGrid(nurse) });
    }, { needs: ['form'] });
    await run.step('บันทึก Discharge + ตรวจ "บันทึกเมื่อ … โดย"', async (s) => {
      await saveAndCheckBy(s, h.nw!.nurse);
    }, { needs: ['form'] });
    await run.step(`เก็บกวาด: ยกเลิก X-Ray ใน CPOE (ไม่ได้ → ปฏิเสธที่ห้องรังสี) ก่อนปิด Visit`, async (s) => {
      await emr(page, v!.hn, v!.vn, v!.en);
      await rightMenu(page, 'คำสั่งการรักษา');
      await expect(main(page).getByRole('row').filter({ hasText: `[${XRAY.code}]` }).first()).toBeVisible({ timeout: 60_000 });
      s.note(`CPOE ยกเลิก: ${await cancelCpoeRow(page, XRAY.code)}`);
      const where = await whereIsImgTask(page, v!.hn, XRAY.short);
      if (where.tab === 'รอ Check-in') s.note(await rejectImgTask(page, v!.hn, 'INITIATED', XRAY.short));
      s.note(`งานรังสีอยู่แท็บ ${(await whereIsImgTask(page, v!.hn, XRAY.short)).tab}`);
    }, { pre: true, needs: ['ordered'] });
  } finally {
    await finishCase(page, run, c.open, h.nw?.nurse);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`DC-001-3 Discharge กลับบ้าน: ผู้ป่วย 2 คลินิก → คิวการเงิน / ห้องยา รวมทุกคลินิก (${SYSTEM})`, { tag: '@DC-001-3' }, async ({ page, browser }) => {
  const c = await startCase(page, 'DC-001-3', 'Discharge กลับบ้าน — ผู้ป่วย 2 คลินิก (คิวรวมทุกคลินิก)');
  const { run } = c;
  const h: { nw?: { nurse: Page; print: PrintCapture } } = {};
  let v: NurVisit | undefined;
  let en2 = '';
  let t1: QueueTicket[] = [];
  try {
    v = await prepare(c, page, 'DC-001');
    await run.step(`เตรียม: คลินิกที่ 1 สั่งยา ${OPD.homeMed.code} + ตรวจเสร็จ`, async (s) => {
      await openEmr(page, v!);
      await orderHomeMed(page);
      s.note(`${CLINIC1.name}: สั่ง ${OPD.homeMed.code} × ${OPD.homeMed.qty} · ส่งคำสั่งแล้ว`);
      await emr(page, v!.hn, v!.vn, v!.en);
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.provide('done1');
    }, { pre: true, needs: ['ready'] });
    await run.step(`เตรียม: เพิ่มคลินิกที่ 2 (${CLINIC2.option}) + ลงตาราง + เช็คอิน + สั่งยา + ตรวจเสร็จ`, async (s) => {
      const add = await addClinic2(page, c.print, v!.hn, v!.vn);
      s.note(`เพิ่มคลินิกที่ 2: ${norm(await add.row.innerText()).slice(0, 120)}`);
      const sc = await scheduleClinic2(page, v!.hn, v!.vn);
      en2 = sc.en;
      c.run.facts.en2 = en2;
      s.note(`คลินิกที่ 2: ${sc.note}`);
      await emr(page, v!.hn, v!.vn, en2);
      try {
        s.note(`คลินิกที่ 2: ${await orderPara(page, 'DC-001 ผู้ป่วย 2 คลินิก')}`);
      } catch (e) {
        s.note(`สั่ง ${OPD.homeMed.code} ซ้ำที่คลินิกที่ 2 ไม่สำเร็จ (${String((e as Error).message).split('\n')[0].slice(0, 120)}) → สั่ง ${NED.code} แทน`);
        await emr(page, v!.hn, v!.vn, en2);
        await openCpoe(page);
        await selectDrug(page, NED.code);
        const r = await addSelectedDrug(page, NED.code, NED.qty);
        if (r.alert) await answerOrderAlert(page, 'DC-001 ผู้ป่วย 2 คลินิก');
        const signed = await signOrders(page, 'DC-001 ผู้ป่วย 2 คลินิก');
        expect(signed.accepted, `ส่งคำสั่ง ${NED.code} ไม่สำเร็จ: ${signed.error}`).toBe(true);
        c.run.facts.drug2 = NED.code;
      }
      await emr(page, v!.hn, v!.vn, en2);
      await setVisitStatus(page, 'พร้อมตรวจ');
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.provide('done2');
    }, { pre: true, needs: ['done1'] });
    let row: Locator | undefined;
    await run.step('1 กดเลือกคนไข้จากรายการผู้ป่วยนอก ที่สถานะ ตรวจเสร็จ (2 คลินิก)', async (s) => {
      const nurse = (await nurseWindow(browser, h)).nurse;
      const row2 = await afterExamRow(nurse, v!.hn, CLINIC2.name);
      s.note(`คลินิกที่ 2: ${norm(await row2.innerText()).slice(0, 170)}`);
      row = await pickDoneRow(s, nurse, v!.hn, CLINIC1.name);
      s.provide('row');
    }, { needs: ['done2'] });
    await run.step('2 เลือกประเภทการ Discharge เป็น กลับบ้าน (คลินิกที่ 1)', async (s) => {
      await dischargeHome(s, h.nw!.nurse, row!);
      s.provide('form1');
    }, { needs: ['row'] });
    await run.step('5 กรณีหลายคลินิก: คิวการเงิน / ห้องยา ต้องรวมทุกคลินิก', async (s) => {
      const nurse = h.nw!.nurse;
      t1 = await printTickets(s, nurse, h.nw!.print, 'คลินิก 1');
      await saveAndCheckBy(s, nurse);
      const row2 = await afterExamRow(nurse, v!.hn, CLINIC2.name);
      await clickDischarge(nurse, row2);
      const t2 = await printTickets(s, nurse, h.nw!.print, 'คลินิก 2');
      const q = (t: QueueTicket[]) => t.map((x) => x.row).join(' / ') || 'ไม่มี';
      s.note(`คิวหน้า Discharge คลินิก 1: ${q(t1)} · คลินิก 2: ${q(t2)}`);
      const same = t1.length > 0 && t2.length > 0 && t1.map((x) => x.row).sort().join('|') === t2.map((x) => x.row).sort().join('|');
      s.note(same ? 'ทั้ง 2 คลินิกได้คิวการเงิน / ห้องยาชุดเดียวกัน (รวมทุกคลินิก)' : 'คิวของ 2 คลินิกไม่ใช่ชุดเดียวกัน — ตรวจข้อความบัตรเทียบกัน');
      if (!same) await s.bug(DC_ISSUES.combinedQueue, `คลินิก 1: ${q(t1)} · คลินิก 2: ${q(t2)}`, { target: queueGrid(nurse) });
      s.provide('form2');
    }, { needs: ['form1'] });
    await run.step('บันทึก Discharge คลินิกที่ 2', async (s) => {
      s.shotsOn(h.nw!.nurse);
      const saved = await saveDischarge(h.nw!.nurse);
      s.note(`บันทึก Discharge คลินิกที่ 2: COMPLETE (${saved.dischargeTypeCode})${saved.falseError ? ` · แจ้งเตือน "${saved.falseError}"` : ''}`);
    }, { needs: ['form2'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาทั้ง 2 คลินิกก่อนปิด Visit', async (s) => {
      await emr(page, v!.hn, v!.vn, v!.en);
      s.note(`คลินิก 1: ${await cancelDrugRows(page, OPD.homeMed.code)}`);
      if (en2) {
        await emr(page, v!.hn, v!.vn, en2);
        s.note(`คลินิก 2: ${await cancelDrugRows(page, c.run.facts.drug2 ?? OPD.homeMed.code)}`);
      }
    }, { pre: true, needs: ['done1'] });
  } finally {
    await finishCase(page, run, c.open, h.nw?.nurse);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`DC-002 Discharge By Transfer (Refer out) (${SYSTEM})`, { tag: '@DC-002' }, async ({ page, browser }) => {
  const c = await startCase(page, 'DC-002', 'Discharge แบบ By Transfer (ส่งต่อโรงพยาบาลอื่น)');
  const { run } = c;
  const h: { nw?: { nurse: Page; print: PrintCapture } } = {};
  let v: NurVisit | undefined;
  const odd: string[] = [];
  try {
    v = await prepare(c, page, 'DC-002');
    await run.step('เตรียม: แพทย์ตรวจเสร็จ', async (s) => {
      await emr(page, v!.hn, v!.vn, v!.en);
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 Nurse กดจำหน่ายในรายการผู้ป่วยนอก', async (s) => {
      const nurse = (await nurseWindow(browser, h)).nurse;
      const row = await pickDoneRow(s, nurse, v!.hn);
      await clickDischarge(nurse, row);
      await markEvidence(expected(dischargePanel(nurse)));
      await snapEvidence(nurse, 'แผง Discharge');
      const o = await oddTexts(nurse);
      s.note(`ข้อความแปลกในแผง Discharge หลังเปิด: ${o.join(' | ') || 'ไม่พบ'}`);
      odd.push(...o);
      s.provide('form');
    }, { needs: ['done'] });
    await run.step('2 จำหน่ายรูปแบบอื่น = By Transfer', async (s) => {
      const nurse = h.nw!.nurse;
      s.shotsOn(nurse);
      await chooseDischargeType(nurse, /^By Transfer/);
      const box = dischargeType(nurse).locator('xpath=ancestor::*[contains(@class,"ant-select")][1]');
      await expect(box).toContainText('By Transfer');
      await markEvidence(expected(box));
      await snapEvidence(nurse, 'จำหน่ายรูปแบบอื่น By Transfer');
      s.provide('type');
    }, { needs: ['form'] });
    await run.step('3 ระบุโรงพยาบาลปลายทาง (เอกสารส่งต่อ) + บันทึก', async (s) => {
      const nurse = h.nw!.nurse;
      s.shotsOn(nurse);
      const first = await saveDischargeRaw(nurse);
      s.note(`บันทึกครั้งแรก (ยังไม่มีเอกสาร): ${first.statusCode ?? first.error ?? '-'}`);
      await nurse.waitForTimeout(3_000);
      const msg = main(nurse).getByText('Please create the required discharge document before submitting.').first();
      if (await msg.isVisible().catch(() => false)) {
        s.note('ใต้ช่อง จำหน่ายรูปแบบอื่น ขึ้นข้อความอังกฤษ "Please create the required discharge document before submitting." + เปิดแผงสร้างเอกสารส่งต่อ');
        await s.bug(DC_ISSUES.strangeText, 'กดบันทึก By Transfer → ข้อความแจ้งเป็นภาษาอังกฤษ "Please create the required discharge document before submitting."', { target: msg });
      }
      await createReferOutDocument(nurse);
      s.note(`สร้างเอกสาร "แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ" ปลายทาง ${'โรงพยาบาลพระพุทธบาท'} สำเร็จ`);
      const second = await saveDischargeRaw(nurse);
      expect(second.statusCode, `บันทึก Discharge By Transfer ไม่สำเร็จ: ${second.error}`).toBe('COMPLETE');
      s.note(`บันทึกครั้งที่ 2: COMPLETE · dischargeTypeCode ${second.typeCode} (4 = By Transfer)`);
      await nurse.waitForTimeout(4_000);
      const o = await oddTexts(nurse);
      const fresh = o.filter((x) => !odd.includes(x) && !/^Please create/.test(x));
      s.note(`ข้อความแปลกในแผงหลังบันทึก: ${o.join(' | ') || 'ไม่พบ'}`);
      if (fresh.length) await s.bug(DC_ISSUES.strangeText, `หลังบันทึก By Transfer แผง Discharge แสดง "${fresh.join('" · "')}"`, { target: main(nurse).getByText(fresh[0]).first() });
      await markEvidence(expected(dischargePanel(nurse)));
      await snapEvidence(nurse, 'แผง Discharge หลังบันทึก By Transfer');
      s.provide('saved');
    }, { needs: ['type'] });
    await run.step('4 ตรวจสอบสถานะ Visit เป็น จำหน่าย', async (s) => {
      const nurse = h.nw!.nurse;
      s.shotsOn(nurse);
      const status = main(nurse).locator('.ant-select[class*="status-select"]').filter({ visible: true }).first();
      await expect(status).toHaveText('จำหน่าย', { timeout: 30_000 });
      await markEvidence(expected(status));
      await snapEvidence(nurse, 'สถานะ Visit จำหน่าย');
      s.note('แถบ Visit สถานะ = จำหน่าย');
    }, { needs: ['saved'] });
  } finally {
    await finishCase(page, run, c.open, h.nw?.nurse);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`DC-003 ส่งต่อคลินิกที่ 2 + พิมพ์ใบนำทาง (${SYSTEM})`, { tag: '@DC-003' }, async ({ page }) => {
  const c = await startCase(page, 'DC-003', `ส่งต่อไปคลินิกที่ 2 (${CLINIC2.name}) + ใบนำทาง`);
  const { run } = c;
  let v: NurVisit | undefined;
  let docs: PrintedDoc[] = [];
  try {
    v = await prepare(c, page, 'DC-003');
    await run.step('เตรียม: คลินิกที่ 1 ตรวจเสร็จ', async (s) => {
      await emr(page, v!.hn, v!.vn, v!.en);
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    await run.step(`1 ส่งต่อไปคลินิกที่ 2 (แก้ไข Visit → ${CLINIC2.option})`, async (s) => {
      const add = await addClinic2(page, c.print, v!.hn, v!.vn);
      docs = add.docs;
      const row = main(page).getByRole('row').filter({ hasText: CLINIC2.name }).first();
      await expect(row).toBeVisible({ timeout: 60_000 });
      await markEvidence(expected(row));
      await snapEvidence(page, 'คลินิกที่ 2 ในรายการเข้ารับบริการ');
      s.note(`รายการเข้ารับบริการ: ${norm(await row.innerText()).slice(0, 140)} · บันทึกแล้วแอปพิมพ์เอกสารเอง ${docs.length} ใบ (${docs.map((d) => d.kind).join(', ') || '-'})`);
      s.provide('added');
    }, { needs: ['done'] });
    await run.step('2 พิมพ์ใบนำทางไปคลินิกที่ 2', async (s) => {
      const r = await printSlipFromPanel(page, c.print);
      if (r.problem) {
        await s.bug(DC_ISSUES.slipClinic2, r.problem, { target: r.button });
        return;
      }
      const slip = r.docs.find((d) => d.kind === 'ใบนำทาง') ?? r.docs[0];
      s.note(`ปุ่มพิมพ์ใบนำทาง → ${r.docs.length} ใบ · ${slip.text.slice(0, 420)}`);
      s.fixed(DC_ISSUES.slipClinic2, 'กดพิมพ์ใบนำทางได้ (visit-slip/print)');
      const overlay = await showPdf(page, slip.pdf, 'ใบนำทาง (แก้ไข Visit)', 1, { fit: 'height' });
      await markEvidence(expected(overlay));
      await snapEvidence(page, 'ใบนำทาง');
      await hidePdf(page);
      const sections = slip.text.split(/(?=หน่วยบริการ :)/).slice(1);
      s.note(`ใบนำทางมี ${sections.length} ส่วน: ${sections.map((x) => x.slice(0, 70)).join(' ‖ ')}`);
      const hasClinic2 = new RegExp(CLINIC2.name).test(slip.text) || sections.length >= 2;
      if (!/คลินิกอายุรกรรมทั่วไป/.test(slip.text)) s.note(`ใบนำทางไม่มีชื่อ "${CLINIC2.name}" (ส่วนคลินิกที่ 2 ${sections[1] ? `"${sections[1].slice(0, 60)}"` : 'ไม่มี'})`);
      if (!hasClinic2) await s.bug(DC_ISSUES.slipClinic2, 'ใบนำทางไม่มีส่วนของคลินิกที่ 2', { target: r.button });
    }, { needs: ['added'] });
    await run.step('3 ตรวจสอบว่าผู้ป่วยแสดงในรายการ OPD ของคลินิกที่ 2', async (s) => {
      const sc = await scheduleClinic2(page, v!.hn, v!.vn);
      c.run.facts.en2 = sc.en;
      s.note(`ลงตาราง + เช็คอินคลินิกที่ 2: ${sc.note}`);
      await rowInTab(page, v!.hn, /^เช็คอิน/);
      const row = main(page).locator('tr.ant-table-row').filter({ hasText: `HN ${v!.hn}` }).filter({ hasText: CLINIC2.name }).first();
      await expect(row, `ต้องเห็นผู้ป่วยใน${CLINIC2.name}`).toBeVisible({ timeout: 60_000 });
      await markEvidence(expected(row));
      await snapEvidence(page, `รายการผู้ป่วยนอก — ${CLINIC2.name}`);
      s.note(`รายการผู้ป่วยนอก แท็บเช็คอิน: ${norm(await row.innerText()).slice(0, 170)}`);
    }, { needs: ['added'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`DC-004 ปิด Visit วันนี้ แต่นัดแพทย์วันถัดไปยังอยู่ (${SYSTEM})`, { tag: '@DC-004' }, async ({ page, browser }) => {
  const c = await startCase(page, 'DC-004', 'ปิด Visit วันนี้ — นัดแพทย์วันถัดไปยังอยู่');
  const { run } = c;
  const h: { nw?: { nurse: Page; print: PrintCapture } } = {};
  let v: NurVisit | undefined;
  let appt: Appointment | undefined;
  try {
    v = await prepare(c, page, 'DC-004');
    await run.step('เตรียม: แพทย์ทำนัดวันถัดไป + ตรวจเสร็จ + พยาบาลจำหน่าย', async (s) => {
      await emr(page, v!.hn, v!.vn, v!.en);
      let err = '';
      for (const d of [1, 2, 3]) {
        try {
          appt = await createAppointment(page, { date: tomorrow(d) });
          break;
        } catch (e) {
          err = String((e as Error).message).split('\n')[0];
          s.note(`นัดวันที่ ${tomorrow(d)} ไม่ได้: ${err.slice(0, 120)}`);
          await emr(page, v!.hn, v!.vn, v!.en);
        }
      }
      expect(appt, `สร้างนัดวันถัดไปไม่ได้: ${err}`).toBeTruthy();
      c.run.facts.appt = appt!.start;
      s.note(`นัดแพทย์ ${appt!.start} (ปล่อยไว้ตามที่ผู้ใช้สั่ง)`);
      await emr(page, v!.hn, v!.vn, v!.en);
      await setVisitStatus(page, 'ตรวจเสร็จ');
      const { nurse } = await nurseWindow(browser, h);
      s.shotsOn(nurse);
      const row = await afterExamRow(nurse, v!.hn);
      await clickDischarge(nurse, row);
      const saved = await saveDischarge(nurse);
      s.note(`พยาบาลจำหน่าย With Approval: COMPLETE (${saved.dischargeTypeCode})`);
      s.provide('discharged');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 ปิด Visit วันนี้ (ที่การเงิน)', async (s) => {
      s.note(await closeRegVisit(page, v!.hn, v!.vn));
      c.open.delete(v!.vn);
      s.provide('closed');
    }, { needs: ['discharged'] });
    await run.step('2 ตรวจสอบสถานะ EN / Visit', async (s) => {
      await page.goto(`/cortex/next/patients/${v!.hn}?views=patientInfo`);
      const menu = page.getByRole('menuitem', { name: /ประวัติการรับบริการ$/ });
      await expect(menu).toBeAttached({ timeout: 120_000 });
      await page.waitForTimeout(3_000);
      await menu.click({ force: true });
      await page.mouse.move(900, 700);
      const row = historyRowOf(page, v!.en);
      await expect(row).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(2_000);
      const text = norm(await row.innerText());
      s.note(`ประวัติการรับบริการ EN ${v!.en}: ${text.slice(0, 200)}`);
      await markEvidence(expected(row));
      await snapEvidence(page, 'ประวัติการรับบริการ — สถานะ EN');
      expect(text, 'EN ต้องไม่ค้างสถานะเปิด').not.toMatch(/เช็คอิน|พร้อมตรวจ|รอเช็คอิน/);
    }, { needs: ['closed'] });
    await run.step('3 ตรวจสอบนัดแพทย์วันถัดไปยังอยู่', async (s) => {
      const row = await appointmentHistoryRow(page, appt!.start);
      const text = norm(await row.innerText());
      s.note(`ประวัติการนัดหมาย: ${text.slice(0, 200)}`);
      await markEvidence(expected(row));
      await snapEvidence(page, 'ประวัติการนัดหมาย — นัดวันถัดไป');
      expect(text, 'นัดต้องไม่ถูกยกเลิก').not.toMatch(/ยกเลิก/);
    }, { needs: ['closed'] });
  } finally {
    await finishCase(page, run, c.open, h.nw?.nurse);
  }
});
