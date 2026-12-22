import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { fetchActivityTasks } from '../helpers/functions/opd-activity';
import { capturePrintJobs } from '../helpers/functions/print-capture';
import { BizSim, type StepCtx } from './bizsim';
import {
  OPD, addProcedure, addSelectedDrug, amountDue, answerOrderAlert, chargeItems, createInvoicesOnly, createPrescriptionAt, dispensePrescription, gotoEmr,
  openCpoe, openEmar, openProcedurePanel, payAllInCash, procedureButton, recordProcedure, selectDrug, signOrders, type PrintCapture,
} from './bizsim-opd';
import { expect, test } from './fixtures';
import {
  ACT_ISSUES, STAT_INJ, WOUND, activityHeaders, activityRowIn, checkInActivity, createProcedureAppointment, createSetOr, fillVaccine, gotoActivityRoom,
  markActivityDone, openGiveDrug, openVaccineDialog, vaccineSelectOptions,
} from './station-act';
import { dayFromNow } from './station-apt';
import { screenAndReady } from './station-dx';
import { norm, openEmr, openWalkIn, scheduleAndCheckIn, type NurVisit } from './station-nur';
import { closeRegVisit, createVisit, openVisitPanel, registerRegPatient, serviceRow } from './station-reg';
import { SYSTEM, addCoverageFirst, checkInOpdVisit } from './uat-er';

// หมวด ACT (Activity / หัตถการ 6 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 3 ธ.ค. 2026
// ผู้ใช้เลือก: ครบ 6 ข้อ (ACT-006 ไม่รัน ลง NOTE) · ACT-001 ห้องยาสร้างใบยา + จ่ายยาฉีดจริง (VINCRISTINE MED0000323 มี Stock ตัวเดียว) ·
// ACT-002 นัดทำหัตถการวันนี้ + Order ทำแผลล่วงหน้า → เปิด Visit ตามนัด · ACT-003 บันทึกวัคซีนกับผู้ป่วยใหม่ได้ · ACT-005 สร้าง Set OR อย่างเดียว
// ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-ACT-00x-<ลำดับ>" · Super_User = ดร. วิชัย · ปิด Visit ท้ายข้อ · รันทีละข้อ เปิดจอ:
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-ACT --headed --grep "@ACT-004" --project=chrome --no-deps --output=.cache/run-act

const main = (page: Page) => page.getByRole('main');
const cartRow = (page: Page, code: string): Locator => main(page).getByRole('row').filter({ hasText: `[${code}]` }).first();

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

async function finishCase(page: Page, run: BizSim, open: Map<string, string>) {
  for (const [vn, hn] of [...open]) {
    await run.step(`ปิด Visit ${vn} ท้ายข้อ`, async (s) => {
      s.note(await closeRegVisit(page, hn, vn));
      open.delete(vn);
    }, { pre: true });
  }
  for (const [vn, hn] of open) console.log(`  ⚠ Visit ยังเปิดอยู่: HN ${hn} VN ${vn}`);
  console.log(`  ผล: ${await run.save()}`);
}

/** เตรียม: ผู้ป่วยใหม่ + Visit Walk-in + ลงตาราง + เช็คอิน (+ คัดกรอง / พร้อมตรวจ) */
async function prepare(c: Case, page: Page, caseId: string, screen = true): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step('เตรียม: ผู้ป่วยใหม่ + Visit + ลงตาราง + เช็คอิน', async (s) => {
    v = await openWalkIn(page, c.authorization(), c.print, caseId);
    c.open.set(v.vn, v.hn);
    Object.assign(c.run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}` });
    s.note(`HN ${v.hn} · VN ${v.vn} · EN ${v.en}`);
    s.note(await scheduleAndCheckIn(page, v));
    s.provide('visit');
  }, { pre: true });
  if (screen)
    await c.run.step('เตรียม: คัดกรอง (V/S) + สถานะ พร้อมตรวจ', async (s) => {
      s.note(await screenAndReady(page, v!, caseId));
      s.provide('ready');
    }, { pre: true, needs: ['visit'] });
  return v;
}

/** เปิด EMR (Prod โหลดช้าเกิน 2 นาทีเป็นช่วง — ACT-001 3 ธ.ค.) → ลองใหม่ 1 ครั้ง */
async function emr(page: Page, v: { hn: string; vn: string; en: string }) {
  await gotoEmr(page, v.hn, v.vn, v.en).catch(async () => {
    await page.goto('/cortex/apps');
    await page.waitForTimeout(3_000);
    await gotoEmr(page, v.hn, v.vn, v.en);
  });
}

async function cpoe(page: Page, v: { hn: string; vn: string; en: string }) {
  await emr(page, v);
  await openCpoe(page);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(2_000);
}

/** ห้องทำแผล: แถวของ HN ในแท็บ (ไม่พบ = throw) */
async function roomRow(page: Page, hn: string, tab: string): Promise<Locator> {
  await gotoActivityRoom(page);
  const row = await activityRowIn(page, hn, tab, 60_000);
  if (!row) throw new Error(`ไม่พบงานของ HN ${hn} ในแท็บ ${tab} ของ${WOUND.room}`);
  return row;
}

/** (พบเพิ่ม) ห้องทำแผล แท็บ ทำแล้ว → คลิก HN ของแถว → EMR ของ EN หัตถการ (views=activityTask) → แถบ Visit "คิวห้อง ..." ต้องเป็นห้องทำแผล */
async function checkActivityQueueName(s: StepCtx, page: Page, hn: string) {
  const row = await roomRow(page, hn, 'ทำแล้ว');
  const en = (norm(await row.innerText()).match(/E\d{6,}/) ?? [''])[0];
  await row.locator('td').nth(2).click();
  await page.waitForURL(/views=activityTask/, { timeout: 60_000 });
  const q = main(page).getByText(/คิวห้อง/).filter({ visible: true }).first();
  await expect(q).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  const text = norm(await q.innerText());
  s.note(`EMR ของ EN หัตถการ ${en}: แถบ Visit "${text}"`);
  if (/ทำแผล/.test(text)) {
    await markEvidence(expected(q));
    await snapEvidence(page, 'แถบ Visit EN หัตถการ');
  } else await s.bug(ACT_ISSUES.activityQueueName, `สั่ง ${WOUND.code} ส่งไป${WOUND.room} → เช็คอิน → ทำแล้ว → คลิก HN ที่แถวห้องทำแผล → EMR ของ EN หัตถการ ${en} แถบ Visit แสดง "${text}" ไม่ใช่ห้องทำแผล`, { target: q });
}

/** หน้าห้องหัตถการไม่มีคอลัมน์ชื่อผู้ป่วย (ปัญหาเดิม ACT-002 ข้อ 1) */
async function checkNameColumn(page: Page): Promise<string> {
  const headers = await activityHeaders(page);
  const has = headers.some((h) => /ชื่อ/.test(h));
  return `${has ? 'มีคอลัมน์ชื่อ' : 'ไม่มีคอลัมน์ชื่อผู้ป่วย'} · หัวตาราง: ${headers.join(' | ')}`;
}

// ─────────────────────────────────────────────────────────────────────────────
test(`ACT-001 พยาบาลฉีดยา Stat และบันทึกการให้ยา (${SYSTEM})`, { tag: '@ACT-001' }, async ({ page }) => {
  const c = await startCase(page, 'ACT-001', 'พยาบาลฉีดยา Stat และบันทึกการให้ยา');
  const { run } = c;
  let v: NurVisit | undefined;
  let rx: string | undefined;
  let taskTime = '';
  try {
    v = await prepare(c, page, 'ACT-001');
    await run.step(`เตรียม: แพทย์สั่งยาฉีด Stat ${STAT_INJ.code} แล้วส่งคำสั่ง`, async (s) => {
      Object.assign(OPD.stat, STAT_INJ);
      await cpoe(page, v!);
      await selectDrug(page, STAT_INJ.code);
      await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(2_000);
      const label = main(page).locator('label').filter({ hasText: /^\s*STAT\s*$/ }).filter({ visible: true }).first();
      await label.click();
      await expect(label.locator('input[type=checkbox]'), 'ช่อง STAT ต้องถูกติ๊ก').toBeChecked({ timeout: 10_000 });
      await page.waitForTimeout(1_500);
      const usage = await main(page).getByRole('textbox', { name: /^\* วิธีใช้/ }).inputValue();
      const added = await addSelectedDrug(page, STAT_INJ.code, STAT_INJ.qty);
      if (added.alert) await answerOrderAlert(page, 'ACT-001');
      await page.mouse.move(400, 600);
      const r = await signOrders(page, 'Station-OPD ACT-001');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      await markEvidence(expected(cartRow(page, STAT_INJ.code)));
      await snapEvidence(page, 'ส่งคำสั่งยา Stat');
      s.note(`${STAT_INJ.code} ${STAT_INJ.name} × ${STAT_INJ.qty} · STAT · วิธีใช้ "${usage.slice(0, 90)}" · แถว: ${norm(await cartRow(page, STAT_INJ.code).innerText()).slice(0, 140)}`);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('เตรียม: ห้องยาสร้างใบยา + ชำระเงิน / ใบแจ้งหนี้', async (s) => {
      const r = await createPrescriptionAt(page, v!.hn, STAT_INJ.code);
      if (!r.prescriptionId) throw new Error(`สร้างใบยาไม่สำเร็จ: ${r.error}`);
      rx = r.prescriptionId;
      s.note(`ใบยา ${rx}`);
      s.note(`รายการค่าใช้จ่าย: ${(await chargeItems(page, v!.hn, v!.vn)).join(' | ').slice(0, 200)}`);
      if ((await amountDue(page)) > 0) {
        const paid = await payAllInCash(page);
        s.note(`ชำระ ${paid.amount.toFixed(2)} (${paid.receiptId})`);
      } else s.note(`ยอดต้องชำระ 0.00 → สร้างใบแจ้งหนี้ ${await createInvoicesOnly(page)}`);
      s.provide('rx');
    }, { pre: true, needs: ['ordered'] });
    await run.step('1 รับยา Stat จากห้องยา', async (s) => {
      for (const n of await dispensePrescription(page, v!.hn, rx!)) s.note(n);
      await snapEvidence(page, 'ห้องยา — จ่ายยาแล้ว');
      s.note(`จ่ายยาใบ ${rx} แล้ว (แท็บ จ่ายยาแล้ว)`);
      s.provide('dispensed');
    }, { needs: ['rx'] });
    await run.step('2 ฉีดยาให้ผู้ป่วย (e-MAR มีรอบให้ยา Stat)', async (s) => {
      await emr(page, v!);
      const emar = await openEmar(page);
      s.note(`e-MAR: ${emar.text.slice(0, 220)}`);
      expect(emar.empty, 'e-MAR ต้องมีรายการยา Stat').toBe(false);
      const menu = main(page).getByRole('button', { name: /^เมนู task เวลา / }).first();
      await expect(menu).toBeVisible({ timeout: 30_000 });
      taskTime = ((await menu.getAttribute('aria-label')) ?? '').replace('เมนู task เวลา ', '');
      const now = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
      const diff = Math.abs(Number(taskTime.slice(0, 2)) * 60 + Number(taskTime.slice(3)) - (Number(now.slice(0, 2)) * 60 + Number(now.slice(3))));
      s.note(`รอบให้ยาใน e-MAR ${taskTime} · เวลาตอนนี้ ${now}`);
      const task = menu.locator('xpath=ancestor::*[contains(@class,"ant-flex")][1]');
      if (diff > 60) await s.bug(ACT_ISSUES.statEmarTime, `สั่งยา ${STAT_INJ.name} แบบ STAT (วิธีใช้ "...ทันที") → ห้องยาสร้างใบยา + จ่ายยา → e-MAR ตั้งรอบให้ยา ${taskTime} (ตอนนี้ ${now}) สถานะ รอให้ยา ไม่ใช่รอบ "ทันที"`, { target: task });
      else {
        await markEvidence(expected(task));
        await snapEvidence(page, 'e-MAR — รอบยา Stat');
      }
      s.provide('emar');
    }, { needs: ['dispensed'] });
    await run.step('3 บันทึกการให้ยาในระบบ (เมนู task → ให้ยา → ยืนยันให้ยา)', async (s) => {
      // รอบ 2 (3 ธ.ค.): กดยืนยันแล้วขึ้น "ไม่สามารถเปลี่ยน task นี้ได้แล้ว ระบบโหลดสถานะล่าสุดให้แล้ว" → ดักคำขอจริง + โหลด e-MAR ใหม่แล้วลองอีกครั้ง
      const sent: string[] = [];
      const watch = async (r: import('@playwright/test').Response) => {
        const req = r.request();
        if (req.method() === 'GET' || !['fetch', 'xhr'].includes(req.resourceType())) return;
        const body = req.postData() ?? '';
        if (/getMyOrderToApproveGroup|GetMedicationStock|notification/i.test(body)) return;
        const op = body.match(/"operationName":"(\w+)"/)?.[1] ?? '';
        sent.push(`${req.method()} ${new URL(r.url()).pathname.split('/').slice(-3).join('/')}${op ? ` ${op}` : ''} → ${r.status()} ${(await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 220)}`);
      };
      page.on('response', watch);
      let ok = false;
      let banner = '';
      let dlg: Locator | undefined;
      try {
        for (let attempt = 1; attempt <= 2 && !ok; attempt++) {
          if (attempt === 2) {
            await page.keyboard.press('Escape');
            await page.reload();
            await expect(main(page).getByRole('tab', { name: 'OPD Note' })).toBeVisible({ timeout: 120_000 });
            await openEmar(page);
          }
          const { dialog, time } = await openGiveDrug(page);
          dlg = dialog;
          const note = dialog.locator('#note');
          await note.fill('UAT E2E Station-OPD ACT-001 ฉีดยา Stat แล้ว');
          if (attempt === 1) s.note(`หน้าต่าง: ${norm(await dialog.innerText()).slice(0, 220)}`);
          const confirm = dialog.getByRole('button', { name: /ยืนยันให้ยา/ });
          await markEvidence(filled(dialog.locator('#administeredAt')), filled(dialog.locator('#administeredQuantity')), filled(note), expected(confirm));
          await snapEvidence(page, `ก่อนกด — ยืนยันให้ยา (รอบ ${time}) ครั้งที่ ${attempt}`);
          sent.length = 0;
          await confirm.click();
          const alert = dialog.locator('.ant-alert-error, .ant-alert').filter({ visible: true }).first();
          ok = await expect(dialog).toBeHidden({ timeout: 20_000 }).then(() => true, () => false);
          await page.waitForTimeout(1_500);
          s.note(`ครั้งที่ ${attempt}: ${ok ? 'หน้าต่างปิด (บันทึกแล้ว)' : 'หน้าต่างค้าง'} · คำขอ: ${sent.join(' | ') || 'ไม่มี'}`);
          if (!ok) {
            banner = norm(await alert.innerText().catch(() => ''));
            s.note(`ครั้งที่ ${attempt} ข้อความ: "${banner}"`);
          }
        }
      } finally {
        page.off('response', watch);
      }
      if (!ok) {
        await s.bug(ACT_ISSUES.emarGiveFail, `e-MAR → เมนู task (รอบ ${taskTime}) → ให้ยา → กรอกเวลาที่ให้ยาจริง / จำนวน 1 vial / หมายเหตุ → ยืนยันให้ยา → ขึ้น "${banner}" หน้าต่างไม่ปิด บันทึกการให้ยาไม่ได้ (โหลด e-MAR ใหม่แล้วลองอีกครั้งก็ขึ้นเหมือนเดิม) · คำขอ: ${sent.join(' | ').slice(0, 300)}`, { target: dlg!.locator('.ant-alert').filter({ visible: true }).first() });
        return;
      }
      await page.waitForTimeout(2_000);
      s.provide('given');
    }, { needs: ['emar'] });
    await run.step('4 ตรวจสอบว่าประวัติการให้ยาแสดงใน Visit นี้', async (s) => {
      await emr(page, v!);
      const emar = await openEmar(page);
      s.note(`e-MAR หลังให้ยา: ${emar.text.slice(0, 240)}`);
      const drug = main(page).getByText(STAT_INJ.name.split(' ')[0]).filter({ visible: true }).first();
      const taskTag = main(page).locator('.ant-tag').filter({ hasText: /ให้ยาแล้ว|ให้แล้ว|เสร็จ/ }).filter({ visible: true }).first();
      const time = main(page).getByText(taskTime, { exact: true }).filter({ visible: true }).first();
      if (await time.isVisible().catch(() => false)) {
        await time.click();
        const pop = page.locator('.ant-popover:visible').last();
        if (await pop.isVisible({ timeout: 5_000 }).catch(() => false)) {
          s.note(`log การให้ยา: ${norm(await pop.innerText()).slice(0, 220)}`);
          await markEvidence(expected(pop));
        }
      }
      const done = await taskTag.isVisible().catch(() => false);
      await markEvidence(expected(drug), ...(done ? [expected(taskTag)] : []));
      await snapEvidence(page, 'e-MAR — ประวัติการให้ยา');
      expect(done || /ให้ยาแล้ว|ให้แล้ว/.test(emar.text), 'e-MAR ต้องแสดงว่าให้ยาแล้ว').toBe(true);
    }, { needs: ['given'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`ACT-002 บันทึกการฉีดยา / ทำแผล ตามนัด (ไม่พบแพทย์) (${SYSTEM})`, { tag: '@ACT-002-full' }, async ({ page }) => {
  const c = await startCase(page, 'ACT-002', 'บันทึกการฉีดยา / ทำแผล ตามนัด (ไม่พบแพทย์)');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    await run.step('เตรียม: ผู้ป่วยใหม่ + นัดทำหัตถการวันนี้ (Order ทำแผลล่วงหน้า ส่งไปห้องทำแผล) → เปิด Visit ตามนัด + เช็คอิน', async (s) => {
      const r = await registerRegPatient(page, c.authorization(), 'ACT-002');
      const appt = await createProcedureAppointment(page, r.hn, dayFromNow(0));
      s.note(`HN ${r.hn} · นัด ${appt.id} ${appt.time} · ฟอร์ม Order: ${appt.dialogText.slice(0, 160)}`);
      if (appt.priceEmpty) s.note(`(พบเพิ่ม?) หน้าต่าง Order สำหรับนัดหมาย ไม่เติมราคาต่อหน่วยของ ${WOUND.code} (ช่องบังคับ "กรุณากรอก ราคาต่อหน่วย") — CPOE เติม 150.00 ให้เอง · กรอก ${WOUND.price} เพื่อเดินต่อ`);
      await openVisitPanel(page, r.hn);
      await expect(serviceRow(page, 'ข้อมูลนัดหมาย')).toBeVisible({ timeout: 60_000 });
      await addCoverageFirst(page, OPD.coverage);
      const cv = await createVisit(page, c.print, { label: 'Station-OPD ACT-002', patient: r.patient, hn: r.hn, detail: 'ตามนัดทำหัตถการ' });
      v = { ...cv, hn: r.hn, en: cv.ens[0], patient: r.patient };
      c.open.set(v.vn, v.hn);
      Object.assign(run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${r.patient.firstName} ${r.patient.familyName}` });
      s.note(`Visit ตามนัด ${v.vn} / ${v.en} · เช็คอิน ${await checkInOpdVisit(page, { hn: v.hn, vn: v.vn, en: v.en })}`);
      s.provide('visit');
    }, { pre: true });
    await run.step('1-2 เปิดผู้ป่วยจากหน้า รายการผู้ป่วยนอก + บันทึกสัญญาณชีพ', async (s) => {
      s.note(await screenAndReady(page, v!, 'ACT-002'));
      await snapEvidence(page, 'บันทึกสัญญาณชีพแล้ว');
      s.provide('vs');
    }, { needs: ['visit'] });
    let activityEn: string | null = null;
    await run.step('3 บันทึกการทำแผล ตามคำสั่งเดิมของแพทย์ (ห้องทำแผล: เช็คอิน → บันทึกหัตถการ → ทำแล้ว)', async (s) => {
      const tasks = await fetchActivityTasks(page, c.authorization(), { hn: v!.hn });
      const task = tasks.find((t) => t.items.some((i) => i.name === WOUND.name));
      s.note(`งานหัตถการของ HN: ${tasks.map((t) => `${t.vn}/${t.en ?? '-'} ${t.latestStatusCode} [${t.items.map((i) => i.name).join(', ')}]`).join(' · ') || 'ไม่มี'}`);
      if (!task) {
        await gotoActivityRoom(page);
        await s.bug(ACT_ISSUES.futureProcNoTask, `นัดทำหัตถการวันนี้พร้อม Order ${WOUND.code} ล่วงหน้า (ส่งไปห้องทำแผล) → เปิด Visit ตามนัด + เช็คอิน → ไม่มีงานที่${WOUND.room}`, { target: main(page).getByRole('table').first() });
        return;
      }
      activityEn = task.en;
      const row = await roomRow(page, v!.hn, 'รอ Check-in');
      const name = await checkNameColumn(page);
      s.note(`${WOUND.room} รอ Check-in: ${norm(await row.innerText()).slice(0, 180)} · ${name}`);
      if (/ไม่มีคอลัมน์ชื่อ/.test(name)) await s.bug(ACT_ISSUES.noNameColumn, `ห้องหัตถการ → ${WOUND.room} → แท็บ รอ Check-in → ${name.split(' · ')[1]} ไม่มีคอลัมน์ชื่อผู้ป่วย (ปัญหาเดิมข้อ 1)`, { target: main(page).locator('thead').first() });
      const ci = await checkInActivity(page, row);
      s.note(`เช็คอิน → ${ci.status} ${ci.body.slice(0, 120)}`);
      if (ci.status < 300) s.fixed(ACT_ISSUES.checkInFail, `เช็คอินที่${WOUND.room}ได้แล้ว (activity-tasks/status ${ci.status} → IN_PROGRESS)`);
      else await s.bug(ACT_ISSUES.checkInFail, `กดเช็คอิน → ${ci.status} ${ci.body.slice(0, 120)}`, { target: row });
      await openProcedurePanel(page, v!.hn, v!.vn, v!.en);
      const rec = await recordProcedure(page, WOUND.name);
      expect(rec.error, `บันทึกหัตถการไม่สำเร็จ: ${rec.error}`).toBeUndefined();
      s.note(`บันทึกหัตถการแล้ว (ผู้ทำ ${rec.performer})`);
      const inProgress = await roomRow(page, v!.hn, 'กำลังดำเนินการ');
      const done = await markActivityDone(page, inProgress);
      s.note(`ทำแล้ว → ${done.status}`);
      const after = await activityRowIn(page, v!.hn, 'ทำแล้ว', 30_000);
      expect(after, 'งานต้องย้ายไปแท็บ ทำแล้ว').toBeTruthy();
      await markEvidence(expected(after!), expected(main(page).getByRole('tab', { name: /^ทำแล้ว/ })));
      await snapEvidence(page, `${WOUND.room} — ทำแล้ว`);
      s.provide('done');
    }, { needs: ['vs'] });
    await run.step('(พบเพิ่ม) แถบ Visit ของ EN หัตถการต้องแสดงห้องที่ส่งไป (ห้องทำแผล)', async (s) => {
      await checkActivityQueueName(s, page, v!.hn);
    }, { needs: ['done'] });
    await run.step('4 ตรวจสอบว่าประวัติแสดงใน Visit นี้', async (s) => {
      const tasks = await fetchActivityTasks(page, c.authorization(), { hn: v!.hn, vn: v!.vn });
      const item = tasks.flatMap((t) => t.items).find((i) => i.name === WOUND.name);
      s.note(`งานหัตถการ Visit ${v!.vn}: ${item?.latestStatusCode ?? 'ไม่พบ'} · EN หัตถการ ${activityEn ?? '-'}`);
      await openProcedurePanel(page, v!.hn, v!.vn, v!.en);
      const label = page.getByText(WOUND.name, { exact: true }).filter({ visible: true }).first();
      await expect(label).toBeVisible({ timeout: 30_000 });
      const box = label.locator('xpath=ancestor::*[contains(@class,"ant-table-row") or self::tr][1]');
      await markEvidence(expected((await box.count()) ? box : label));
      await snapEvidence(page, 'แผงหัตถการของ Visit — ทำแล้ว');
      expect(item?.latestStatusCode, 'งานต้องเป็น PERFORMED').toBe('PERFORMED');
    }, { needs: ['done'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ACT-002 รอบ 3 ธ.ค. 2026: นัดทำหัตถการแนบ Order ทำแผลไม่ได้ (ErrActivityCategoryAppointmentNotAllowed) → ผู้ใช้ "ลง Fail ไม่ต้องรันต่อ"
// เทสนี้เก็บหลักฐานการ์ดบั๊ก 3 ใบ (แนบทำแผลกับนัดไม่ได้ · ราคาต่อหน่วยว่าง · ตะกร้านัดไม่แสดงหน่วย / ประเภท) · flow เต็มเดิมอยู่ที่ tag @ACT-002-full (ใช้เมื่อแก้แล้ว)
test(`ACT-002 บันทึกการฉีดยา / ทำแผล ตามนัด — เก็บหลักฐานนัดแนบหัตถการ (${SYSTEM})`, { tag: '@ACT-002' }, async ({ page }) => {
  const c = await startCase(page, 'ACT-002', 'บันทึกการฉีดยา / ทำแผล ตามนัด (ไม่พบแพทย์)');
  const { run } = c;
  let hn = '';
  try {
    await run.step('เตรียม: ผู้ป่วยใหม่ (ลงทะเบียน ยังไม่เปิด Visit)', async (s) => {
      const r = await registerRegPatient(page, c.authorization(), 'ACT-002');
      hn = r.hn;
      Object.assign(run.facts, { hn, name: `${r.patient.firstName} ${r.patient.familyName}` });
      s.note(`HN ${hn}`);
      s.provide('patient');
    }, { pre: true });
    await run.step('3 (คำสั่งเดิมของแพทย์) นัดทำหัตถการวันนี้ พร้อม Order ทำแผลล่วงหน้า ส่งไปห้องทำแผล', async (s) => {
      try {
        const appt = await createProcedureAppointment(page, hn, dayFromNow(0), {
          onPriceEmpty: (item) => s.bug(ACT_ISSUES.apptPriceEmpty, `หน้าผู้ป่วย → สร้างนัดหมาย (นัดทำหัตถการ) → เพิ่ม Order → ค้น [${WOUND.code}] ${WOUND.name} → ช่อง ราคาต่อหน่วย (บังคับ) ว่าง ขึ้น "กรุณากรอก ราคาต่อหน่วย" กดเพิ่มลงตะกร้าไม่ได้ — สั่งรายการเดียวกันใน CPOE ราคาเติม 150.00 บาทให้เอง`, { target: item }),
          onCart: async (row) => {
            const text = norm(await row.innerText());
            await s.bug(ACT_ISSUES.apptCartColumns, `Order สำหรับนัดหมาย → เพิ่ม ${WOUND.code} ลงตะกร้า → แถวในตะกร้าแสดง "${text}" — หน่วย "-" · ประเภท / ความเร่งด่วน ว่าง · ไม่มีรหัสรายการ`, { target: row });
          },
          onError: async (message) => {
            const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
            const toastText = norm(await toast.innerText().catch(() => ''));
            await s.bug(ACT_ISSUES.apptActivityNotAllowed, `นัดทำหัตถการวันนี้ + Order ทำแผล ${WOUND.code} (ส่งไป${WOUND.room}) → กด Submit → CreatePhysicianAppointment error "${message}" · แจ้งเตือนบนจอ "${toastText || 'ไม่มี'}" → สร้างนัดไม่ได้ (หน้าต่าง Order สำหรับนัดหมาย ให้เลือกหัตถการหมวดทำแผลและใส่ตะกร้าได้ตามปกติ)`, { target: (await toast.count()) ? toast : main(page).getByRole('button', { name: /Submit/ }).filter({ visible: true }).first() });
          },
        });
        s.note(`สร้างนัดได้ ${appt.id} ${appt.time} — ไม่พบตามบั๊ก ErrActivityCategoryAppointmentNotAllowed`);
      } catch (e) {
        s.note(`สร้างนัดไม่ได้: ${(e as Error).message.split('\n')[0].slice(0, 200)}`);
      }
    }, { needs: ['patient'] });
    for (const step of ['1 เปิดผู้ป่วยจากหน้า รายการผู้ป่วยนอก', '2 บันทึกสัญญาณชีพ (ถ้ามี)', '4 ตรวจสอบว่าประวัติแสดงใน Visit นี้'])
      await run.step(step, async (s) => {
        s.na('ไม่ได้ทดสอบ: สร้างนัดพร้อมคำสั่งทำแผลไม่ได้ (ผู้ใช้ให้ลง Fail ไม่รันต่อ) — ห้องทำแผล: เช็คอินได้แล้ว / ไม่มีคอลัมน์ชื่อ ดูผล ACT-004');
      });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`ACT-003 บันทึกประวัติการฉีดวัคซีน (${SYSTEM})`, { tag: '@ACT-003' }, async ({ page }) => {
  const c = await startCase(page, 'ACT-003', 'บันทึกประวัติการฉีดวัคซีน');
  const { run } = c;
  let v: NurVisit | undefined;
  let dialog: Locator | undefined;
  let savedOk = false;
  const name = 'Influenza (UAT E2E)';
  try {
    v = await prepare(c, page, 'ACT-003', false);
    await run.step('1 เลือกดูเมนู ประวัติวัคซีน ที่ Side bar ทางซ้ายมือ', async (s) => {
      await openEmr(page, v!);
      dialog = await openVaccineDialog(page);
      s.note(`หน้าต่าง: ${norm(await dialog.innerText()).slice(0, 220)}`);
      await markEvidence(expected(dialog));
      await snapEvidence(page, 'หน้าต่าง เพิ่มข้อมูลการให้วัคซีน');
      s.provide('dialog');
    }, { needs: ['visit'] });
    await run.step('2 กรอกข้อมูลวัคซีน (ชื่อ / Lot / วันหมดอายุ / เข็มที่ / ตำแหน่งที่ฉีด)', async (s) => {
      const site = await vaccineSelectOptions(page, dialog!, 'siteCode');
      await page.keyboard.press('Escape');
      const route = await vaccineSelectOptions(page, dialog!, 'routeCode');
      s.note(`ตำแหน่งที่ฉีด: ${site.items.join(', ') || site.text} · วิธีการฉีด: ${route.items.join(', ') || route.text}`);
      if (!site.items.length || !route.items.length) {
        const dd = page.locator('.ant-select-dropdown:visible').last();
        await s.bug(ACT_ISSUES.vaccineSiteRoute, `ประวัติวัคซีน → เพิ่มข้อมูลวัคซีน → ตำแหน่งที่ฉีด "${site.items.join(', ') || site.text}" · วิธีการฉีด "${route.items.join(', ') || route.text}" (ปัญหาเดิมข้อ 3)`, { target: dd });
      } else s.fixed(ACT_ISSUES.vaccineSiteRoute, `ตำแหน่งที่ฉีดมี ${site.items.length} ตัวเลือก · วิธีการฉีดมี ${route.items.length} ตัวเลือก`);
      await page.keyboard.press('Escape');
      const date = dialog!.locator('#immunizationDate');
      const ph = (await date.getAttribute('placeholder')) ?? '';
      s.note(`ช่องวันที่รับวัคซีน placeholder "${ph}"`);
      if (/YYYY\/MM\/DD/.test(ph)) await s.bug(ACT_ISSUES.vaccineDate, `ช่องวันที่รับวัคซีนให้กรอก "${ph}" (ปี/เดือน/วัน) ไม่ใช่ วัน/เดือน/ปี และไม่มีปฏิทินให้เลือก (ปัญหาเดิมข้อ 2)`, { target: date });
      else s.fixed(ACT_ISSUES.vaccineDate, `ช่องวันที่ placeholder "${ph}"`);
      const ymd = dayFromNow(0);
      await fillVaccine(page, dialog!, `${Number(ymd.slice(0, 4)) + 543}/${ymd.slice(5, 7)}/${ymd.slice(8)}`);
      await markEvidence(filled(dialog!.locator('#vaccineName')), filled(dialog!.locator('#lotNo')), filled(dialog!.locator('#expiryDate')), filled(date));
      await snapEvidence(page, 'กรอกข้อมูลวัคซีน');
      s.provide('filled');
    }, { needs: ['dialog'] });
    await run.step('3 กดบันทึก', async (s) => {
      const save = dialog!.getByRole('button', { name: /^บันทึก$/ });
      await markEvidence(expected(save));
      await snapEvidence(page, 'ก่อนกด — บันทึกวัคซีน');
      const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/patients\/\d+\/vaccines/.test(r.url()), { timeout: 60_000 });
      await save.click();
      const r = await res;
      const body = (await r.text().catch(() => '')).slice(0, 200);
      s.note(`POST /patients/${v!.hn}/vaccines → ${r.status()} ${body}`);
      if (r.status() < 300) {
        savedOk = true;
        s.fixed(ACT_ISSUES.vaccineSave, `บันทึกวัคซีนได้ ${r.status()}`);
        s.provide('saved');
        return;
      }
      await page.waitForTimeout(1_500);
      const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
      const toastText = norm(await toast.innerText().catch(() => ''));
      await s.bug(ACT_ISSUES.vaccineSave, `กรอกข้อมูลวัคซีนครบทุกช่อง → กดบันทึก → POST /patients/<HN>/vaccines ${r.status()} ${body.slice(0, 80)} · แจ้งเตือน "${toastText}" (ปัญหาเดิมข้อ 1)`, { target: (await toast.count()) ? toast : save });
    }, { needs: ['filled'] });
    await run.step('4 ตรวจสอบว่ารายการแสดงในประวัติวัคซีน', async (s) => {
      if (!savedOk) s.na('ทดสอบไม่ได้: บันทึกวัคซีนไม่สำเร็จ');
      const row = main(page).getByText(name).filter({ visible: true }).first();
      await expect(row).toBeVisible({ timeout: 30_000 });
      await markEvidence(expected(row));
      await snapEvidence(page, 'ประวัติวัคซีน');
      s.note('รายการแสดงในประวัติวัคซีน — ลบออกไม่ได้ (คงไว้ในผู้ป่วยทดสอบ)');
    }, { needs: ['filled'] });
  } finally {
    if (dialog && (await dialog.isVisible().catch(() => false))) await dialog.getByRole('button', { name: /ยกเลิก/ }).first().click().catch(() => undefined);
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`ACT-004 บันทึกการทำหัตถการหลังทำเสร็จ (${SYSTEM})`, { tag: '@ACT-004' }, async ({ page }) => {
  const c = await startCase(page, 'ACT-004', 'บันทึกการทำหัตถการหลังทำเสร็จ');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'ACT-004');
    await run.step(`เตรียม: แพทย์สั่งหัตถการ ${WOUND.code} วันนี้ ส่งไป${WOUND.room} แล้วส่งคำสั่ง`, async (s) => {
      await cpoe(page, v!);
      const proc = await addProcedure(page, OPD.procToday.code, { location: OPD.procToday.location });
      s.note(`ฟอร์ม: ${proc.form.slice(0, 160)}`);
      await page.mouse.move(400, 600);
      const r = await signOrders(page, 'Station-OPD ACT-004');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step(`เตรียม: ${WOUND.room} เช็คอินผู้ป่วย`, async (s) => {
      const row = await roomRow(page, v!.hn, 'รอ Check-in');
      s.note(`รอ Check-in: ${norm(await row.innerText()).slice(0, 160)} · ${await checkNameColumn(page)}`);
      const ci = await checkInActivity(page, row);
      expect(ci.status, `เช็คอิน ${ci.body}`).toBeLessThan(300);
      s.note(`เช็คอิน → ${ci.status}`);
      s.provide('checkedin');
    }, { pre: true, needs: ['ordered'] });
    await run.step('1 เปิดรายการหัตถการที่สั่งไว้', async (s) => {
      await openProcedurePanel(page, v!.hn, v!.vn, v!.en);
      const b = await procedureButton(page, WOUND.name);
      await expect(b).toBeEnabled();
      await markEvidence(expected(page.getByText(WOUND.name, { exact: true }).filter({ visible: true }).first()), expected(b));
      await snapEvidence(page, 'แผงหัตถการ — รายการที่สั่งไว้');
      s.provide('panel');
    }, { needs: ['checkedin'] });
    await run.step('2 บันทึกผลการทำหัตถการ', async (s) => {
      const rec = await recordProcedure(page, WOUND.name);
      expect(rec.error, `บันทึกหัตถการไม่สำเร็จ: ${rec.error}`).toBeUndefined();
      const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: 'บันทึกแล้ว' }).first();
      if (await toast.isVisible({ timeout: 5_000 }).catch(() => false)) await markEvidence(expected(toast));
      await snapEvidence(page, 'บันทึกหัตถการแล้ว');
      s.note(`บันทึกแล้ว (ผู้ทำหัตถการ ${rec.performer})`);
      s.provide('recorded');
    }, { needs: ['panel'] });
    await run.step('3 ตรวจสอบว่าสถานะหัตถการเปลี่ยนเป็นทำแล้ว', async (s) => {
      const row = await roomRow(page, v!.hn, 'กำลังดำเนินการ');
      const done = await markActivityDone(page, row);
      s.note(`ห้องทำแผล กด ทำแล้ว → ${done.status}`);
      const after = await activityRowIn(page, v!.hn, 'ทำแล้ว', 30_000);
      expect(after, 'งานต้องอยู่แท็บ ทำแล้ว').toBeTruthy();
      const tasks = await fetchActivityTasks(page, c.authorization(), { hn: v!.hn, vn: v!.vn });
      const item = tasks.flatMap((t) => t.items).find((i) => i.name === WOUND.name);
      s.note(`แท็บ ทำแล้ว: ${norm(await after!.innerText()).slice(0, 160)} · สถานะ ${item?.latestStatusCode}`);
      await markEvidence(expected(after!), expected(main(page).getByRole('tab', { name: /^ทำแล้ว/ })));
      await snapEvidence(page, 'สถานะ ทำแล้ว');
      expect(item?.latestStatusCode).toBe('PERFORMED');
    }, { needs: ['recorded'] });
    await run.step('(พบเพิ่ม) แถบ Visit ของ EN หัตถการต้องแสดงห้องที่ส่งไป (ห้องทำแผล)', async (s) => {
      await checkActivityQueueName(s, page, v!.hn);
    }, { needs: ['checkedin'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`ACT-005 Set OR / ห้องหัตถการ และ Check-in (ODS) (${SYSTEM})`, { tag: '@ACT-005' }, async ({ page }) => {
  const c = await startCase(page, 'ACT-005', 'Set OR / ห้องหัตถการ และ Check-in (ODS)');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'ACT-005');
    await run.step('1 ตรวจสอบว่า Order ODS แสดงในวันที่ทำ (กรณีสั่งล่วงหน้า)', async (s) => {
      s.na('ไม่ได้ทดสอบ: ผู้ใช้ให้สร้าง Set OR อย่างเดียว (ไม่สั่ง Order ODS ล่วงหน้า)');
    }, { needs: ['ready'] });
    await run.step('2 Set OR จากคำสั่งของแพทย์', async (s) => {
      await emr(page, v!);
      const r = await createSetOr(page, 'Excision of skin lesion (UAT E2E Station-OPD ACT-005)');
      s.note(`ฟอร์ม: ${r.form.slice(0, 300)}`);
      s.note(`Create Surgical Operation → ${r.status} ${r.body.slice(0, 200)}`);
      expect(r.status, 'สร้าง Set OR ต้องสำเร็จ').toBeLessThan(300);
      expect(r.body, 'สร้าง Set OR ต้องไม่มี error').not.toMatch(/"errors"/);
      await page.waitForTimeout(3_000);
      await snapEvidence(page, 'หลังสร้าง Set OR');
      // ตรวจที่เมนูซ้าย Set ผ่าตัด (อ่านอย่างเดียว)
      await page.getByRole('menuitem').filter({ hasText: /^Set ผ่าตัด$/ }).first().dispatchEvent('click');
      await page.mouse.move(900, 900);
      await page.waitForTimeout(5_000);
      const item = main(page).getByText(/Excision of skin lesion/).filter({ visible: true }).first();
      const shown = await item.isVisible().catch(() => false);
      const buttons = [...new Set((await main(page).getByRole('button').filter({ visible: true }).allInnerTexts()).map((t) => t.trim()).filter(Boolean))].slice(0, 30);
      s.note(`เมนู Set ผ่าตัด: ${shown ? 'มีรายการที่สร้าง' : 'ไม่พบรายการ'} · ปุ่ม ${buttons.join(' / ')}`);
      await markEvidence(expected(shown ? item : main(page)));
      await snapEvidence(page, 'Set ผ่าตัด — รายการที่สร้าง');
      expect(shown, 'Set ผ่าตัดต้องแสดงรายการที่สร้าง').toBe(true);
    }, { needs: ['ready'] });
    await run.step('3 Check-in ผู้ป่วยเข้าห้องหัตถการ', async (s) => {
      s.na('ไม่ได้ทดสอบ: ผู้ใช้ให้สร้าง Set OR อย่างเดียว ไม่เดินขั้นในแอป ห้องผ่าตัด');
    }, { needs: ['ready'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});
