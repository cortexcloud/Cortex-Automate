import type { Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { clicked, expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { capturePrintJobs } from '../helpers/functions/print-capture';
import { BizSim } from './bizsim';
import { OPD, gotoPatientNoVisit, type PrintCapture } from './bizsim-opd';
import {
  APT_ISSUES,
  cancelAppt,
  checkAptSlip,
  createAppt,
  dayFromNow,
  historyRow,
  historyRows,
  labAppointmentRow,
  labOrderRows,
  opdAppointmentRow,
  openHistory,
  printFromHistory,
  readSlot,
  rescheduleAppt,
  rowButton,
  rowText,
  thaiDate,
  type CreatedAppt,
} from './station-apt';
import { openVisitPanel, registerRegPatient, serviceRow } from './station-reg';
import { expect, test } from './fixtures';
import { SYSTEM } from './uat-er';

// หมวด APT (นัดหมาย) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 1 ธ.ค. 2026 "ทดสอบในส่วนของ APT ต่อให้หน่อย" (decisions R277)
// เทียบกับ Note เดิมของผู้ใช้ · สรุปให้ดูก่อน ยังไม่ลงผล
// ผู้ใช้เลือก: APT-005 ใช้ HN 6904456 (นัด 5 พ.ย. ที่ไม่ได้มา ห้ามแก้ / ลบนัดนั้น) · นัดเข็มถัดไป + ODS ใช้ "นัดทำหัตถการ" ·
//   เก็บนัดที่สร้างไว้ (ยกเลิกเฉพาะนัดของ APT-004) และยอมให้ Lab ของ APT-004 ค้าง
// ไม่มีข้อไหนเปิด Visit (APT-004 เปิดแค่แผง + Visit ใหม่ ดูแล้วไม่กดสร้าง) · รันซ้ำด้วยผู้ป่วยเดิม: APT_HN=<HN> (APT-001 / 003 เท่านั้น)
// รันทีละข้อ เปิดจอ (ต้องใส่ --grep ทุกครั้ง):
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-APT --headed --grep "@APT-001" --project=chrome --no-deps --output=.cache/run-apt
// ผล + หลักฐาน: clips/BizSim <ระบบ> <วันที่>/APT-00x.json + APT-00x/

/** ผู้ป่วยทดสอบเดิมที่ใช้ดูอย่างเดียว (ยกเว้น noShow ที่สร้างนัดใหม่ได้ 1 นัด) */
const OLD = {
  /** ผู้ป่วยในรูปเดิมของผู้ใช้: ประวัติการนัดหมายโหลดไม่ได้ */
  broken: '6903601',
  /** ผู้ป่วยในรูปเดิมของผู้ใช้: นัดที่ยกเลิก / เสร็จสิ้น */
  jame: '6903705',
  /** REG-004: มีนัด 15 ธ.ค. แต่มาเปิด Visit Walk-in วันที่ 1 ธ.ค. */
  offDay: { hn: '6905198', date: '2026-12-15', time: '07:00 - 08:00' },
  /** REG-002: นัดวันนี้ที่เสร็จสิ้นแล้ว */
  done: { hn: '6905194', date: '2026-12-01', time: '14:00 - 15:00' },
  /** APM-OPD-001 (22 ต.ค.): นัด 5 พ.ย. ที่ไม่ได้มา */
  noShow: { hn: '6904456', date: '2026-11-05', time: '07:00 - 08:00' },
};
const INSTRUCTION = 'Bring medicine and arrive 30 minutes early';

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(45 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  return { run, authorization, print, f: run.facts };
}

/** HN ที่ใช้ในข้อ: APT_HN (รันซ้ำ) หรือลงทะเบียนผู้ป่วยใหม่ */
async function patientOf(page: Page, authorization: string, caseId: string): Promise<{ hn: string; name: string }> {
  if (process.env.APT_HN) return { hn: process.env.APT_HN, name: 'UAT BIZSIM' };
  const { patient, hn } = await registerRegPatient(page, authorization, caseId);
  return { hn, name: `${patient.firstName} ${patient.familyName}` };
}

const apptNote = (a: CreatedAppt) => `นัด ${thaiDate(a.date)} ${a.time} (${a.service}) id ${a.id}`;

test(`APT-001 สร้างนัดหมาย และพิมพ์บัตรนัด (${SYSTEM})`, { tag: '@APT-001' }, async ({ page }) => {
  const { run, authorization, print, f } = await startCase(page, 'APT-001', 'สร้างนัดหมาย และพิมพ์บัตรนัด');
  const kinds = [
    { name: 'FU', service: OPD.service, days: 14 },
    { name: 'วันนี้', service: OPD.service, days: 0 },
    { name: 'เข็มถัดไป', service: 'นัดทำหัตถการ', days: 7 },
    { name: 'ODS', service: 'นัดทำหัตถการ', days: 21 },
  ];
  try {
    await run.step('เตรียม: ลงทะเบียนผู้ป่วย', async (s) => {
      Object.assign(f, await patientOf(page, authorization(), 'APT-001'));
      s.note(`HN ${f.hn}`);
      s.provide('patient');
    }, { pre: true });

    for (const k of kinds) {
      let appt: CreatedAppt | undefined;
      const note = `APT-001 ${k.name}`;
      await run.step(`1-3 สร้างนัด ${k.name} (${k.service}) + ใบนัดที่ออกเอง`, async (s) => {
        appt = await createAppt(page, print, f.hn, { service: k.service, date: dayFromNow(k.days), note, instruction: INSTRUCTION });
        f[k.name] = apptNote(appt);
        s.note(apptNote(appt));
        s.provide(`appt-${k.name}`);
        await checkAptSlip(s, page, appt.slip, `ใบนัด ${k.name} ที่ออกเอง`, { ...appt, instruction: INSTRUCTION });
      }, { needs: ['patient'] });

      await run.step(`4-5 ประวัตินัด ${k.name} + พิมพ์ใบนัดซ้ำ`, async (s) => {
        const a = appt!;
        const { alerts, errors } = await openHistory(page, f.hn);
        if (alerts.length || errors.length) s.note(`แจ้งเตือน: ${[...alerts, ...errors].join(' · ')}`);
        const row = historyRow(page, a.date, a.time);
        await expect(row, 'ประวัตินัดต้องมีนัดที่สร้าง').toBeVisible({ timeout: 30_000 });
        const text = await rowText(row);
        s.note(`แถวประวัตินัด: ${text}`);
        const missing = ['มีนัด', OPD.clinic, 'วิชัย', k.service].filter((v) => !text.includes(v));
        if (missing.length) await s.bug(APT_ISSUES.newHistoryWrong, `แถวนัด ${k.name} ไม่มี ${missing.join(', ')}`, { target: row });
        else {
          await markEvidence(expected(row));
          await snapEvidence(page, `ประวัตินัด ${k.name}`);
        }
        const { slip, status } = await printFromHistory(page, print, row);
        await checkAptSlip(s, page, slip, `ใบนัด ${k.name} จากประวัติ`, { ...a, instruction: INSTRUCTION }, status);
      }, { needs: [`appt-${k.name}`] });
    }
  } finally {
    console.log(`  ผล: ${await run.save()}`);
  }
});

test(`APT-002 ดูประวัติการนัดหมาย และสถานะนัดเดิม (${SYSTEM})`, { tag: '@APT-002' }, async ({ page }) => {
  const { run } = await startCase(page, 'APT-002', 'ดูประวัติการนัดหมาย และสถานะนัดเดิม');
  const main = page.getByRole('main');
  try {
    await run.step(`Note 1: ประวัตินัดของ HN ${OLD.broken} (ผู้ป่วยในรูปเดิม) ต้องโหลดได้`, async (s) => {
      const { alerts, errors } = await openHistory(page, OLD.broken);
      const failed = alerts.filter((a) => a.includes('ไม่สามารถโหลดนัดหมายของผู้ป่วยได้'));
      if (failed.length) await s.bug(APT_ISSUES.noteHistoryLoad, `${failed[0]} · ${errors.join(' · ')}`, { target: main.locator('.ant-alert').filter({ hasText: 'ไม่สามารถโหลดนัดหมายของผู้ป่วยได้' }) });
      else {
        const rows = await historyRows(page).count();
        expect(rows, 'ไม่มีแจ้งเตือน ต้องมีแถวประวัตินัดจึงถือว่าโหลดได้').toBeGreaterThan(0);
        s.note(`[ไม่พบตาม Note] โหลดได้ ${rows} แถว`);
      }
    });

    await run.step('1-2 ผู้ป่วยอื่น: ประวัตินัดต้องโหลดได้ และแสดงวันที่ เวลา คลินิก แพทย์', async (s) => {
      for (const p of [OLD.noShow, OLD.offDay]) {
        await s.point(`ประวัตินัด HN ${p.hn}`);
        const { alerts, errors } = await openHistory(page, p.hn);
        const row = historyRow(page, p.date, p.time);
        await expect(row, `HN ${p.hn} ต้องมีนัด ${thaiDate(p.date)}`).toBeVisible({ timeout: 30_000 });
        s.note(`HN ${p.hn}: ${await rowText(row)}${alerts.length || errors.length ? ` · แจ้งเตือน ${[...alerts, ...errors].join(' · ')}` : ''}`);
        await markEvidence(expected(row));
        await snapEvidence(page, `ประวัตินัด HN ${p.hn}`);
      }
    });

    await run.step(`3 มาไม่ตรงนัด (HN ${OLD.offDay.hn} มา Walk-in ก่อนวันนัด): นัดเดิมต้องยังอยู่`, async (s) => {
      await openHistory(page, OLD.offDay.hn);
      const row = historyRow(page, OLD.offDay.date, OLD.offDay.time);
      const text = await rowText(row);
      await markEvidence(expected(row));
      if (text.includes('มีนัด')) s.note(`นัดเดิมยังอยู่: ${text}`);
      else await s.bug(APT_ISSUES.newHistoryWrong, `นัดเดิมเปลี่ยนสถานะ: ${text}`, { target: row });
    });

    await run.step(`เพิ่มเติม: ส่วนนัดหมายแล็บของ HN ${OLD.jame} ต้องโหลดได้`, async (s) => {
      const { alerts, errors } = await openHistory(page, OLD.jame);
      const alert = main.locator('.ant-alert').filter({ hasText: 'ไม่สามารถโหลดนัดหมายบริการได้' });
      if (alerts.some((a) => a.includes('ไม่สามารถโหลดนัดหมายบริการได้'))) {
        await alert.scrollIntoViewIfNeeded();
        await s.bug(APT_ISSUES.newServiceAppt, `นัดหมายแล็บขึ้น "ไม่สามารถโหลดนัดหมายบริการได้" · ${errors.join(' · ')}`, { target: alert });
      } else s.note('โหลดนัดหมายแล็บได้');
    });
  } finally {
    console.log(`  ผล: ${await run.save()}`);
  }
});

test(`APT-003 เลื่อนนัดหมาย และพิมพ์บัตรนัดใหม่ (${SYSTEM})`, { tag: '@APT-003' }, async ({ page }) => {
  const { run, authorization, print, f } = await startCase(page, 'APT-003', 'เลื่อนนัดหมาย และพิมพ์บัตรนัดใหม่');
  let appt: CreatedAppt | undefined;
  let moved: { date: string; time: string } | undefined;
  try {
    await run.step('เตรียม: ลงทะเบียน + สร้างนัด', async (s) => {
      Object.assign(f, await patientOf(page, authorization(), 'APT-003'));
      appt = await createAppt(page, print, f.hn, { service: OPD.service, date: dayFromNow(14), note: 'APT-003 before', instruction: INSTRUCTION });
      f.appt = apptNote(appt);
      s.note(`HN ${f.hn} · ${f.appt} · ใบนัด ${appt.slip ? 'พิมพ์ได้' : 'ไม่ได้'}`);
      s.provide('appt');
    }, { pre: true });

    await run.step('1-3 เลื่อนนัดไปวันและเวลาใหม่', async (s) => {
      await openHistory(page, f.hn);
      const r = await rescheduleAppt(page, print, historyRow(page, appt!.date, appt!.time), { date: dayFromNow(15), slotIndex: 2 });
      moved = r;
      f.moved = `${thaiDate(r.date)} ${r.time}`;
      s.note(`เลื่อนเป็น ${f.moved} · คำสั่ง ${r.mutation} · หน้าต่างหลังกด Save: ${r.dialog || 'ไม่มี (ไม่มีช่องเหตุผล)'}`);
      await snapEvidence(page, 'หลังกด Save');
      s.provide('moved');
      if (r.slip) await checkAptSlip(s, page, r.slip, 'ใบนัดใหม่ที่ออกเองหลังเลื่อน', { ...r });
      else s.note('หลังเลื่อนนัด แอปไม่ได้พิมพ์ใบนัดเอง (พิมพ์จากประวัตินัดในขั้นถัดไป)');
    }, { needs: ['appt'] });

    await run.step('4 ประวัตินัด: มีวันใหม่ และนัดเดิมไม่ใช่นัดที่ใช้งาน', async (s) => {
      await openHistory(page, f.hn);
      const next = historyRow(page, moved!.date, moved!.time);
      await expect(next, 'ต้องมีนัดวันใหม่').toBeVisible({ timeout: 30_000 });
      const old = historyRow(page, appt!.date, appt!.time);
      const oldText = (await old.count()) ? await rowText(old) : 'ไม่มีแถวนัดเดิม';
      const nextText = await rowText(next);
      s.note(`นัดใหม่: ${nextText}`);
      s.note(`นัดเดิม: ${oldText}`);
      if (!nextText.includes('มีนัด') || oldText.includes('มีนัด')) await s.bug(APT_ISSUES.newHistoryWrong, `หลังเลื่อน: ใหม่ "${nextText}" · เดิม "${oldText}"`, { target: next });
      else {
        await markEvidence(expected(next), ...((await old.count()) ? [expected(old)] : []));
        await snapEvidence(page, 'ประวัตินัดหลังเลื่อน');
      }
    }, { needs: ['moved'] });

    await run.step('5 พิมพ์ใบนัด (TH) ของนัดใหม่', async (s) => {
      const { slip, status } = await printFromHistory(page, print, historyRow(page, moved!.date, moved!.time));
      await checkAptSlip(s, page, slip, 'ใบนัดใหม่จากประวัติ', moved!, status);
    }, { needs: ['moved'] });

    await run.step(`Note 2: นัดที่เสร็จสิ้นแล้ว (HN ${OLD.done.hn}) ต้องกดเลื่อนนัดไม่ได้`, async (s) => {
      await openHistory(page, OLD.done.hn);
      const row = historyRow(page, OLD.done.date, OLD.done.time, 'เสร็จสิ้น');
      await expect(row).toBeVisible({ timeout: 30_000 });
      const swap = rowButton(row, 'swap');
      if (await swap.isDisabled()) {
        s.note('[ไม่พบตาม Note] ปุ่มเลื่อนนัดของนัดที่เสร็จสิ้นกดไม่ได้แล้ว');
        await markEvidence(expected(row));
        return;
      }
      await swap.scrollIntoViewIfNeeded();
      await markEvidence(expected(row), clicked(swap));
      await snapEvidence(page, 'นัดเสร็จสิ้น — ปุ่มเลื่อนนัดกดได้');
      await swap.click();
      const panel = page.getByRole('main').getByRole('button', { name: /Save/ }).filter({ visible: true }).first();
      const opened = await panel.waitFor({ timeout: 15_000 }).then(() => true, () => false);
      await page.waitForTimeout(4_000);
      await s.bug(APT_ISSUES.noteDoneSwap, `นัด ${thaiDate(OLD.done.date)} สถานะเสร็จสิ้น ปุ่มเลื่อนนัดยังกดได้${opened ? ' และเปิดแผงเลื่อนนัดให้เลือกวันใหม่ได้ (ไม่ได้กด Save)' : ''}`, {
        target: page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'เลื่อนนัดหมาย' }),
      });
    });
  } finally {
    console.log(`  ผล: ${await run.save()}`);
  }
});

test(`APT-004 ยกเลิกนัดหมาย (${SYSTEM})`, { tag: '@APT-004' }, async ({ page }) => {
  // รอบแรก (โฟลเดอร์ APT-004) ยกเลิกแบบ "เก็บ Order ไว้" ตามค่าเริ่มต้น · รอบนี้เลือก "ยกเลิก Order ด้วย" → เก็บผลแยกที่ APT-004C (รันแล้ว 1 ธ.ค. HN 6905215 · รันซ้ำ = สั่ง Lab เพิ่ม 1 รายการ — ถามผู้ใช้ก่อน)
  const { run, authorization, print, f } = await startCase(page, 'APT-004C', 'ยกเลิกนัดหมาย');
  const main = page.getByRole('main');
  let appt: CreatedAppt | undefined;
  try {
    await run.step(`เตรียม: ลงทะเบียน + นัดวันนี้พร้อม Lab ล่วงหน้า (${OPD.futureLab.code})`, async (s) => {
      const { patient, hn } = await registerRegPatient(page, authorization(), 'APT-004');
      Object.assign(f, { hn, name: `${patient.firstName} ${patient.familyName}` });
      appt = await createAppt(page, print, hn, { service: OPD.service, date: dayFromNow(0), note: 'APT-004', instruction: INSTRUCTION, lab: true });
      f.appt = apptNote(appt);
      s.note(`HN ${hn} · ${f.appt} · นัดในช่วงเวลาก่อนสร้าง ${appt.before}`);
      s.provide('appt');
    }, { pre: true });

    await run.step('เตรียม: ค่าก่อนยกเลิก (Slot · รายการผู้ป่วยนอก · แผงเปิด Visit · ห้อง Lab)', async (s) => {
      const slot = await readSlot(page, f.hn, appt!.date, appt!.time);
      f.slotAfterCreate = String(slot.used);
      await markEvidence(expected(slot.row));
      await snapEvidence(page, 'Slot ก่อนยกเลิก');
      const opd = await opdAppointmentRow(page, f.hn, appt!.date);
      if (opd.found) await markEvidence(expected(opd.row));
      await snapEvidence(page, 'รายการผู้ป่วยนอกก่อนยกเลิก');
      const lab = await labAppointmentRow(page, f.hn, f.name);
      if (lab.found) await markEvidence(expected(lab.row));
      await snapEvidence(page, 'ห้อง Lab ก่อนยกเลิก');
      f.labBefore = lab.found ? await rowText(lab.row) : 'ไม่พบ';
      await openVisitPanel(page, f.hn);
      const visit = serviceRow(page, 'ข้อมูลนัดหมาย');
      const shown = await visit.waitFor({ timeout: 20_000 }).then(() => true, () => false);
      if (shown) await markEvidence(expected(visit));
      await snapEvidence(page, 'แผงเปิด Visit ก่อนยกเลิก (ไม่กดสร้าง)');
      f.visitBefore = shown ? 'มี' : 'ไม่มี';
      f.opdBefore = opd.found ? 'มี' : 'ไม่มี';
      s.note(`ก่อนยกเลิก: Slot ${appt!.time} = ${slot.used} (ก่อนสร้าง ${appt!.before}) · รายการผู้ป่วยนอก ${f.opdBefore} · แผงเปิด Visit ${f.visitBefore} · ห้อง Lab: ${f.labBefore}`);
      s.provide('before');
    }, { pre: true, needs: ['appt'] });

    await run.step('1-2 ยกเลิกนัดที่ประวัติการนัดหมาย พร้อมเหตุผล', async (s) => {
      await openHistory(page, f.hn);
      const row = historyRow(page, appt!.date, appt!.time, 'มีนัด');
      await expect(row).toBeVisible({ timeout: 30_000 });
      const r = await cancelAppt(page, row, appt!, 'cancel');
      s.note(`ต้องเลือกเหตุผลก่อนยืนยัน: ${r.needReason ? 'ใช่' : 'ไม่'} · คำสั่ง ${r.mutation}`);
      s.provide('cancelSent');
    }, { needs: ['before'] });

    await run.step('3.1 สถานะในประวัตินัดเป็น "ยกเลิก"', async (s) => {
      await openHistory(page, f.hn);
      const row = historyRow(page, appt!.date, appt!.time, 'ยกเลิก');
      await expect(row, 'ประวัตินัดต้องเป็นสถานะยกเลิก').toBeVisible({ timeout: 30_000 });
      s.note(await rowText(row));
      await markEvidence(expected(row));
      s.provide('cancelled');
    }, { needs: ['cancelSent'] });

    await run.step('3.2 ไม่แสดงในแท็บ นัดหมาย / ลงทะเบียน ของวันนั้น', async (s) => {
      const opd = await opdAppointmentRow(page, f.hn, appt!.date);
      s.note(`ก่อนยกเลิก ${f.opdBefore} · หลังยกเลิก ${opd.found ? 'มี' : 'ไม่มี'}`);
      if (opd.found) await s.bug(APT_ISSUES.newCancelledShown, 'ยกเลิกแล้วยังแสดงในแท็บนัดหมาย / ลงทะเบียน', { target: opd.row });
      else await markEvidence(expected(opd.tab), expected(main.getByPlaceholder('ค้นหา HN')));
      if (f.opdBefore === 'ไม่มี') s.note('ก่อนยกเลิกก็ไม่แสดง จึงยังสรุปไม่ได้ว่าหายเพราะยกเลิก');
    }, { needs: ['cancelled'] });

    await run.step('4 Slot ที่ยกเลิกกลับมาว่าง', async (s) => {
      const slot = await readSlot(page, f.hn, appt!.date, appt!.time);
      s.note(`Slot ${appt!.time}: ก่อนสร้าง ${appt!.before} → หลังสร้าง ${f.slotAfterCreate} → หลังยกเลิก ${slot.used}`);
      if (slot.used >= Number(f.slotAfterCreate)) await s.bug(APT_ISSUES.newSlotNotFree, `Slot ${appt!.time} หลังยกเลิกยังเป็น ${slot.used} (หลังสร้าง ${f.slotAfterCreate})`, { target: slot.row });
      else await markEvidence(expected(slot.row));
    }, { needs: ['cancelled'] });

    await run.step('5.1 แผงเปิด Visit ไม่ดึงนัดที่ยกเลิก (ไม่กดสร้าง)', async (s) => {
      await openVisitPanel(page, f.hn);
      await page.waitForTimeout(8_000);
      const visit = serviceRow(page, 'ข้อมูลนัดหมาย');
      const shown = await visit.isVisible();
      s.note(`ก่อนยกเลิก ${f.visitBefore} · หลังยกเลิก ${shown ? 'มี' : 'ไม่มี'}`);
      if (shown) await s.bug(APT_ISSUES.newCancelledShown, 'แผงเปิด Visit ยังแสดงนัดที่ยกเลิก', { target: visit });
    }, { needs: ['cancelled'] });

    await run.step('5.2 Note: Lab ที่ผูกกับนัดต้องถูกยกเลิกตาม', async (s) => {
      await s.point('Order ในประวัตินัด');
      await openHistory(page, f.hn);
      const row = historyRow(page, appt!.date, appt!.time, 'ยกเลิก');
      const { order, marks, orderText, serviceText } = await labOrderRows(page, row);
      f.orderAfter = orderText;
      f.serviceAfter = serviceText;
      await markEvidence(expected(row), ...marks.map((m) => expected(m)));
      await snapEvidence(page, 'Order ใต้นัดที่ยกเลิก');
      s.note(`Order ใต้นัด: ${orderText} · นัดหมายแล็บ: ${serviceText}`);
      const orderActive = !/ยกเลิก/.test(orderText);
      if (orderActive) await s.bug(APT_ISSUES.noteLabAfterCancel, `ยกเลิกนัดแล้ว Order ยังเป็น: ${orderText}`, { target: order });

      await s.point('ห้อง Lab');
      const lab = await labAppointmentRow(page, f.hn, f.name);
      f.labAfter = lab.found ? await rowText(lab.row) : 'ไม่พบ';
      s.note(`ห้อง Lab ก่อนยกเลิก: ${f.labBefore} · หลังยกเลิก: ${f.labAfter}`);
      if (lab.found) await s.bug(APT_ISSUES.noteLabAfterCancel, `ห้อง Lab ยังมีนัด: ${f.labAfter}`, { target: lab.row });
      else if (f.labBefore !== 'ไม่พบ' && !orderActive) s.note('[ไม่พบตาม Note] Lab ถูกยกเลิกตามนัดแล้ว');
      else if (f.labBefore === 'ไม่พบ') s.note('ก่อนยกเลิกก็ไม่พบนัดที่ห้อง Lab จึงยังสรุปไม่ได้จากหน้านี้');
    }, { needs: ['cancelled'] });
  } finally {
    console.log(`  ผล: ${await run.save()}`);
  }
});

// ตรวจซ้ำแบบอ่านอย่างเดียวของ APT-004 (รอบแรก: Slot วันนี้เลยเวลาไปแล้วถูกซ่อน + ห้อง Lab ค้นผิดแท็บ) — ใช้ค่าที่จดไว้จากรอบแรก ไม่สร้าง / ยกเลิกอะไร
// keep = HN 6905206 (รอบแรก "เก็บ Order ไว้" → ผล Lab ใช้สรุป Note ไม่ได้) · cancel = HN 6905215 (รอบ APT-004C "ยกเลิก Order ด้วย") · เลือกด้วย APT_V=keep (ไม่ใส่ = cancel)
test(`APT-004V ตรวจซ้ำหลังยกเลิกนัด (อ่านอย่างเดียว) (${SYSTEM})`, { tag: '@APT-004V' }, async ({ page }) => {
  const keep = process.env.APT_V === 'keep';
  const { run } = await startCase(page, keep ? 'APT-004V' : 'APT-004CV', 'ตรวจซ้ำหลังยกเลิกนัด (อ่านอย่างเดียว)');
  const c = keep
    ? { hn: '6905206', name: 'UAT BIZSIM-APT-004-01', date: '2026-12-01', time: '17:00 - 18:00', before: 2, afterCreate: 3 }
    : { hn: '6905215', name: 'UAT BIZSIM-APT-004-02', date: '2026-12-01', time: '19:00 - 20:00', before: 0, afterCreate: 1 };
  Object.assign(run.facts, { hn: c.hn });
  try {
    await run.step('4 Slot ที่ยกเลิกกลับมาว่าง', async (s) => {
      const slot = await readSlot(page, c.hn, c.date, c.time);
      s.note(`Slot ${c.time}: ก่อนสร้าง ${c.before} → หลังสร้าง ${c.afterCreate} → หลังยกเลิก ${slot.used} (${slot.text})`);
      expect(Number.isFinite(slot.used), 'ต้องอ่านจำนวนนัดของ Slot ได้').toBe(true);
      if (slot.used >= c.afterCreate) await s.bug(APT_ISSUES.newSlotNotFree, `Slot ${c.time} หลังยกเลิกยังเป็น ${slot.used}`, { target: slot.row });
      else await markEvidence(expected(slot.row));
    });

    await run.step('5.2 Note: Lab ที่ผูกกับนัดต้องถูกยกเลิกตาม', async (s) => {
      await s.point('Order ในประวัตินัด');
      await openHistory(page, c.hn);
      const row = historyRow(page, c.date, c.time, 'ยกเลิก');
      const { order, marks, orderText, serviceText } = await labOrderRows(page, row);
      s.note(`Order ใต้นัด: ${orderText} · นัดหมายแล็บ: ${serviceText}`);
      await markEvidence(expected(row), ...marks.map((m) => expected(m)));
      await snapEvidence(page, 'Order ใต้นัดที่ยกเลิก');
      if (!/ยกเลิก/.test(orderText)) await s.bug(APT_ISSUES.noteLabAfterCancel, `ยกเลิกนัดแล้ว Order ยังเป็น: ${orderText}`, { target: order });
      await s.point('ห้อง Lab');
      const lab = await labAppointmentRow(page, c.hn, c.name);
      s.note(`ห้อง Lab แท็บนัดหมาย (ใช้งาน) หลังยกเลิก: ${lab.found ? await rowText(lab.row) : 'ไม่พบ'}`);
      if (lab.found) await s.bug(APT_ISSUES.noteLabAfterCancel, `ห้อง Lab ยังมีนัด: ${await rowText(lab.row)}`, { target: lab.row });
      else await markEvidence(expected(lab.tab));
    });

    await run.step('เพิ่มเติม: เมนูรายการ Order ล่วงหน้า', async (s) => {
      await gotoPatientNoVisit(page, c.hn);
      // ไม่ใช้ futureOrderRows() เพราะบังคับให้มี LAB + IMG ครบ 2 รายการ
      await page.getByRole('menuitem', { name: /รายการ Order ล่วงหน้า$/ }).dispatchEvent('click');
      await page.mouse.move(900, 900);
      const order = page.getByRole('main').locator('tr').filter({ visible: true }).filter({ hasText: OPD.futureLab.code }).first();
      await expect(order).toBeVisible({ timeout: 60_000 });
      const text = await rowText(order);
      s.note(`รายการ Order ล่วงหน้า: ${text}`);
      if (/ลงนาม/.test(text)) await s.bug(APT_ISSUES.noteLabAfterCancel, `รายการ Order ล่วงหน้ายังเป็น: ${text}`, { target: order });
      else await markEvidence(expected(order));
    });
  } finally {
    console.log(`  ผล: ${await run.save()}`);
  }
});

test(`APT-005 คนไข้ไม่มาตามนัด (No-show) และทำนัดใหม่ (${SYSTEM})`, { tag: '@APT-005' }, async ({ page }) => {
  const { run, print, f } = await startCase(page, 'APT-005', 'คนไข้ไม่มาตามนัด (No-show) และทำนัดใหม่');
  const { hn, date, time } = OLD.noShow;
  let appt: CreatedAppt | undefined;
  f.hn = hn;
  try {
    await run.step(`1-2 รายการผู้ป่วยนอกวันที่ ${thaiDate(date)}: ต้องบอกว่าไม่มาตามนัด / ยังไม่เช็คอิน`, async (s) => {
      const opd = await opdAppointmentRow(page, hn, date);
      expect(opd.found, `HN ${hn} ต้องอยู่ในแท็บนัดหมาย / ลงทะเบียนของวันที่ ${thaiDate(date)}`).toBe(true);
      const text = await rowText(opd.row);
      s.note(`หัวตาราง: ${opd.header}`);
      s.note(`แถว: ${text}`);
      if (/ไม่มาตามนัด|ยังไม่เช็คอิน|รอเช็คอิน/.test(text)) await markEvidence(expected(opd.row));
      else await s.bug(APT_ISSUES.newNoShowStatus, 'ผู้ป่วยยังอยู่ในแท็บนัดหมาย / ลงทะเบียน แต่ตารางไม่มีสถานะไม่มาตามนัด / ยังไม่เช็คอิน', { target: opd.row });
    });

    await run.step('3 สร้างนัดใหม่ + ใบนัดที่ออกเอง (Note: พิมพ์ใบนัดไม่ได้)', async (s) => {
      appt = await createAppt(page, print, hn, { service: OPD.service, date: dayFromNow(14), note: 'APT-005', instruction: INSTRUCTION });
      f.appt = apptNote(appt);
      s.note(f.appt);
      s.provide('appt');
      await checkAptSlip(s, page, appt.slip, 'ใบนัดใหม่ที่ออกเอง', { ...appt, instruction: INSTRUCTION });
    });

    await run.step('4 ประวัตินัดมีทั้งนัดเดิม (ไม่มาตามนัด) และนัดใหม่ + พิมพ์ใบนัดใหม่', async (s) => {
      await openHistory(page, hn);
      const next = historyRow(page, appt!.date, appt!.time, 'มีนัด');
      const old = historyRow(page, date, time);
      await expect(next).toBeVisible({ timeout: 30_000 });
      await expect(old).toBeVisible();
      const oldText = await rowText(old);
      s.note(`นัดใหม่: ${await rowText(next)}`);
      s.note(`นัดเดิม: ${oldText}`);
      await markEvidence(expected(next), expected(old));
      await snapEvidence(page, 'ประวัตินัดเดิมและใหม่');
      if (!oldText.includes('ไม่มาตามนัด')) await s.bug(APT_ISSUES.newNoShowStatus, `นัดเดิม ${thaiDate(date)} ที่ไม่ได้มา ยังเป็นสถานะ "มีนัด"`, { target: old });
      const { slip, status } = await printFromHistory(page, print, next);
      await checkAptSlip(s, page, slip, 'ใบนัดใหม่จากประวัติ', { ...appt!, instruction: INSTRUCTION }, status);
    }, { needs: ['appt'] });
  } finally {
    console.log(`  ผล: ${await run.save()}`);
  }
});
