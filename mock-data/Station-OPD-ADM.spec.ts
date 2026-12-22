import type { Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { clearEvidenceMarks, expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { ipdDischarge, putToBed } from '../helpers/functions/ipd-admit';
import { capturePrintJobs } from '../helpers/functions/print-capture';
import { BizSim, type StepCtx } from './bizsim';
import { OPD, gotoEmr, type PrintCapture } from './bizsim-opd';
import { expect, test } from './fixtures';
import {
  ADM_ISSUES, admitMore, admitRequestRow, admitStatusTag, admitSubmit, cancelAdmitApi, cancelAdmitUi, complaintBox, createOpdAdmitRequest, diagnosisBox,
  fillAdmitDetail, fillAdmitForm, latestAdmit, noteToNurseBox, openAdmitPanel, openCreateAn, pressSubmit, submitCreateAn,
} from './station-adm';
import { screenAndReady } from './station-dx';
import { XRAY, rejectImgTask, whereIsImgTask } from './station-img';
import { finishLabTask, firstLabTaskId, labList, openLeftPanel } from './station-lab';
import { addOrder, norm, openWalkIn, rightMenu, scheduleAndCheckIn, signOrdersNow, type NurVisit } from './station-nur';
import { closeRegVisit } from './station-reg';
import { SYSTEM } from './uat-er';
import { openPatientAs } from './uat-play';

// หมวด ADM (Admit 5 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 4 ธ.ค. 2026
// ผู้ใช้เลือก: ADM-004 / 005 สร้าง AN + ลงเตียง SBHAUTO + จำหน่าย IPD ท้ายข้อ · ADM-004 ขั้น 3 สั่ง Lab (Glucose) + Imaging (CHEST) ที่ OPD + ลงผล Lab แล้วดูจากฝั่ง IPD
// ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-ADM-00x-<ลำดับ>" · Super_User = ดร. วิชัย (แพทย์) · ADM-002 ใช้บัญชี Nurse · คำขอ Admit ที่ค้าง requested ยกเลิกท้ายข้อ · ปิด Visit ท้ายข้อ
// รันทีละข้อ เปิดจอ:
//   NO_ASSET_CACHE=1 npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-ADM --headed --grep "@ADM-001" --project=chrome --no-deps --output=.cache/run-adm

const GLU = OPD.futureLab.code; // LAB0000001 Glucose (DTX)

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(75 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const open = new Map<string, string>();
  return { run, authorization, print, open, admitId: 0 };
}
type Case = Awaited<ReturnType<typeof startCase>>;

async function finishCase(page: Page, c: Case) {
  const { run, open } = c;
  if (c.admitId) {
    await run.step('เก็บกวาด: ยกเลิกคำขอ Admit ที่ยังค้าง', async (s) => {
      const v = [...open][0];
      const info = v ? await latestAdmit(page, c.authorization, run.facts.en) : null;
      if (info && info.status === 'requested') s.note(await cancelAdmitApi(page, c.authorization, info.id));
      else s.note(`คำขอล่าสุด ${info?.id ?? '-'} สถานะ ${info?.status ?? '-'} (ไม่ต้องยกเลิก)`);
    }, { pre: true });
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

async function emr(page: Page, v: { hn: string; vn: string; en: string }) {
  await gotoEmr(page, v.hn, v.vn, v.en).catch(async () => {
    await page.goto('/cortex/apps');
    await page.waitForTimeout(3_000);
    await gotoEmr(page, v.hn, v.vn, v.en);
  });
  await page.waitForTimeout(2_000);
}

/** เตรียม: แพทย์ส่งคำขอ Admit (ขั้นเตรียมของ ADM-002–005) */
async function prepareAdmit(c: Case, page: Page, v: NurVisit | undefined) {
  await c.run.step('เตรียม: แพทย์ส่ง Admit Request (K30 · หออายุรกรรม ชาย · จากแผนกอายุรกรรม)', async (s) => {
    await emr(page, v!);
    const r = await createOpdAdmitRequest(page, c.authorization, v!.en);
    c.admitId = r.id;
    c.run.facts.admitId = String(r.id);
    s.note(`คำขอ ${r.id} สถานะ ${r.status} · ${r.ward}`);
    expect(r.status).toBe('requested');
    s.provide('admit');
  }, { pre: true, needs: ['ready'] });
}

/** เตรียม (ADM-004 / 005): ศูนย์จัดการเตียงสร้าง AN (เตียง SBHAUTO) */
async function createAn(c: Case, page: Page, v: NurVisit | undefined, opts: { asStep?: string } = {}) {
  const body = async (s: StepCtx) => {
    const o = await openCreateAn(page, v!.hn);
    c.run.facts.coverageAtAn = o.coverage;
    s.note(`แถวคำขอ: ${o.row.slice(0, 200)}`);
    s.note(`สิทธิในหน้าสร้าง AN: ${o.coverage || '-'}`);
    if (opts.asStep) {
      if (!/UC/.test(o.coverage)) await s.bug(ADM_ISSUES.coverageWrong, `Visit OPD เปิดด้วยสิทธิ UC แต่หน้าสร้าง AN แสดงสิทธิ "${o.coverage || '-'}"`, { target: o.coverageRow });
      else s.fixed(ADM_ISSUES.coverageWrong, `หน้าสร้าง AN แสดงสิทธิ ${o.coverage}`);
    }
    const r = await submitCreateAn(page);
    c.run.facts.an = r.an;
    c.run.facts.bed = r.bed;
    s.note(`สร้าง AN ${r.an} · จองเตียง ${r.bed} · แจ้งเตือน "${r.toast}"`);
    const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: r.an }).first();
    if (await toast.isVisible().catch(() => false)) await markEvidence(expected(toast, `AN ${r.an}`));
    await snapEvidence(page, `หลังกด — สร้าง AN ${r.an}`);
    s.provide('an');
  };
  if (opts.asStep) await c.run.step(opts.asStep, body, { needs: ['admit'] });
  else await c.run.step('เตรียม: ศูนย์จัดการเตียงสร้าง AN (เตียง SBHAUTO · รับ Admit จาก OPD ใน รพ.)', body, { pre: true, needs: ['admit'] });
}

/** เก็บกวาด (ADM-004 / 005): ลงเตียง → จำหน่าย IPD */
async function bedAndDischarge(c: Case, page: Page, v: NurVisit | undefined) {
  await c.run.step('เก็บกวาด: IPD เพิ่มผู้ป่วยลงเตียง SBHAUTO', async (s) => {
    const bed = await putToBed(page, v!, 'หออายุรกรรม ชาย', (t, d) => s.note(`${t}: ${d}`));
    c.run.facts.bed = bed;
    s.provide('bedded');
  }, { pre: true, needs: ['an'] });
  await c.run.step('เก็บกวาด: IPD จำหน่ายผู้ป่วย (คืนเตียง)', async (s) => {
    s.note(await ipdDischarge(page, v!.hn, 'หออายุรกรรม ชาย'));
  }, { pre: true, needs: ['bedded'] });
}

// ─────────────────────────────────────────────────────────────────────────────
test(`ADM-001 แพทย์สร้าง Admit request (${SYSTEM})`, { tag: '@ADM-001' }, async ({ page }) => {
  const c = await startCase(page, 'ADM-001', 'แพทย์สร้าง Admit request');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'ADM-001');
    await run.step('1 เลือกดูเมนู สร้าง admit order ที่ Side bar ทางขวามือ', async (s) => {
      await emr(page, v!);
      await openAdmitPanel(page);
      await markEvidence(expected(page.getByRole('main').getByText('Admit Order', { exact: true }).first()), expected(page.getByRole('main').getByText('รายละเอียดการรับไว้รักษา').first()));
      await snapEvidence(page, 'แผง สร้าง Admit Order');
      s.provide('panel');
    }, { needs: ['ready'] });
    await run.step('2 ลงข้อมูล Pre-diagnosis และ Chief complaint', async (s) => {
      const r = await fillAdmitDetail(page);
      s.note(`การวินิจฉัยเบื้องต้น: ${r.dx}`);
      await markEvidence(...r.fields.map((f) => filled(f)));
      await snapEvidence(page, 'กรอก Pre-diagnosis + Chief complaint');
      s.provide('detail');
    }, { needs: ['panel'] });
    await run.step('3 กรอกข้อมูล Admit Request form', async (s) => {
      const r = await fillAdmitForm(page);
      s.note(`หอผู้ป่วย ${r.ward} · จากแผนก ${r.department} · วันที่จะรับไว้รักษา = วันนี้ (ค่าตั้งต้น)`);
      await markEvidence(...r.fields.map((f) => filled(f)));
      await snapEvidence(page, 'กรอก Admit Request form');
      s.provide('form');
    }, { needs: ['detail'] });
    await run.step('4 กดปุ่ม เครื่องหมายถูก เพื่อบันทึกข้อมูล', async (s) => {
      const r = await pressSubmit(page, 'createPatientAdmitRequest', 'ก่อนกด — ยืนยันส่ง Admit Request');
      s.note(`dialog: ${r.dialogText} · แจ้งเตือน: ${r.toast || '-'}`);
      expect(r.body, r.body.slice(0, 300)).toContain('"createPatientAdmitRequest":{');
      const info = await latestAdmit(page, c.authorization, v!.en);
      c.admitId = info?.id ?? 0;
      run.facts.admitId = String(c.admitId);
      s.note(`คำขอ ${info?.id} สถานะ ${info?.status}`);
      await expect(admitStatusTag(page)).toHaveText('requested', { timeout: 20_000 });
      await markEvidence(expected(admitStatusTag(page), 'requested'));
      await snapEvidence(page, 'หลังกด — ส่ง Admit Request สำเร็จ');
      expect(info?.status).toBe('requested');
    }, { needs: ['form'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`ADM-002 พยาบาลตรวจสอบ Admit request (${SYSTEM})`, { tag: '@ADM-002' }, async ({ page, browser }) => {
  const c = await startCase(page, 'ADM-002', 'พยาบาลตรวจสอบ Admit request');
  const { run } = c;
  let nurse: Page | undefined;
  try {
    const v = await prepare(c, page, 'ADM-002');
    await prepareAdmit(c, page, v);
    await run.step('1 เลือกดูเมนู สร้าง admit order ที่ Side bar ทางขวามือ (บัญชีพยาบาล)', async (s) => {
      nurse = await openPatientAs(browser, 'Nurse', v!.hn, v!);
      s.shotsOn(nurse);
      await emr(nurse, v!);
      await openAdmitPanel(nurse);
      const user = norm(await nurse.locator('header, [class*="header"]').getByText(/example|พยาบาล|nurse/i).first().innerText().catch(() => ''));
      s.note(`ผู้ใช้ที่ล็อกอิน: ${user || '-'}`);
      await markEvidence(expected(nurse.getByRole('main').getByText('Admit Order', { exact: true }).first()));
      await snapEvidence(nurse, 'พยาบาลเปิดแผง Admit Order');
      s.provide('nursePanel');
    }, { needs: ['admit'] });
    await run.step('2 ตรวจสอบว่าสถานะ Admit request ถูกต้อง', async (s) => {
      s.shotsOn(nurse!);
      const tag = admitStatusTag(nurse!);
      await expect(tag).toHaveText('requested', { timeout: 30_000 });
      const dx = await diagnosisBox(nurse!).inputValue();
      const cc = await complaintBox(nurse!).inputValue();
      s.note(`พยาบาลเห็นสถานะ requested · การวินิจฉัย "${dx}" · อาการสำคัญ "${cc}"`);
      expect(dx).toContain('K30');
      await markEvidence(expected(tag, 'requested'), expected(diagnosisBox(nurse!)), expected(complaintBox(nurse!)));
      await snapEvidence(nurse!, 'พยาบาลเห็นสถานะ requested');
    }, { needs: ['nursePanel'] });
  } finally {
    await nurse?.context().close().catch(() => undefined);
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`ADM-003 แพทย์แก้ไข/ยกเลิก Admit request (${SYSTEM})`, { tag: '@ADM-003' }, async ({ page }) => {
  const c = await startCase(page, 'ADM-003', 'แพทย์แก้ไข/ยกเลิก Admit request');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'ADM-003');
    await prepareAdmit(c, page, v);
    await run.step('1 เลือกดูเมนู สร้าง admit order ที่ Side bar ทางขวามือ', async (s) => {
      await emr(page, v!);
      await openAdmitPanel(page);
      await expect(admitStatusTag(page)).toHaveText('requested', { timeout: 30_000 });
      await markEvidence(expected(admitStatusTag(page), 'requested'));
      await snapEvidence(page, 'แผง Admit Order (requested)');
      s.provide('panel');
    }, { needs: ['admit'] });
    await run.step('2 แก้ไข Admit order (อาการสำคัญ + หมายเหตุถึงพยาบาล)', async (s) => {
      const cc = 'ปวดท้องรุนแรง อาเจียน 3 ครั้ง (แก้ไขโดยแพทย์ E2E)';
      const note = 'ให้ NPO ก่อนขึ้นหอ (แก้ไข)';
      await complaintBox(page).fill(cc);
      await noteToNurseBox(page).fill(note);
      await markEvidence(filled(complaintBox(page)), filled(noteToNurseBox(page)));
      await snapEvidence(page, 'แก้ไขอาการสำคัญ + หมายเหตุถึงพยาบาล');
      await clearEvidenceMarks(page);
      const r = await pressSubmit(page, 'editPatientAdmitRequest', 'ก่อนกด — ยืนยันการแก้ไข Admit Request');
      s.note(`dialog: ${r.dialogText} · แจ้งเตือน: ${r.toast || '-'}`);
      s.note(`EditPatientAdmitRequest → ${r.body.slice(0, 200)}`);
      const info = await latestAdmit(page, c.authorization, v!.en);
      s.note(`หลังแก้ไข: อาการสำคัญในระบบ "${info?.chiefComplaint}" · หมายเหตุถึงพยาบาล "${info?.noteToNurse}"`);
      const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /ไม่สำเร็จ/ }).first();
      if (/"errors"/.test(r.body) || info?.chiefComplaint !== cc) {
        await s.bug(ADM_ISSUES.editFail, `กดยืนยันการแก้ไขแล้ว "${r.toast || 'ไม่มีแจ้งเตือน'}" · API: ${r.body.match(/"message":"([^"]+)"/)?.[1] ?? r.body.slice(0, 120)} · ข้อมูลในระบบยังเป็นค่าเดิม`, { target: (await toast.isVisible().catch(() => false)) ? toast : complaintBox(page) });
      } else {
        s.fixed(ADM_ISSUES.editFail, 'แก้ไขอาการสำคัญ / หมายเหตุถึงพยาบาลแล้วบันทึกได้');
        await markEvidence(expected(complaintBox(page)));
        await snapEvidence(page, 'หลังกด — แก้ไขสำเร็จ');
      }
    }, { needs: ['panel'] });
    await run.step('2 ยกเลิก Admit order แล้วส่งคำขอใหม่', async (s) => {
      await emr(page, v!);
      await openAdmitPanel(page);
      const r = await cancelAdmitUi(page, 'ทดสอบ E2E: ยกเลิกเพื่อส่งคำขอใหม่');
      s.note(`ยกเลิกคำขอ → ${r.body.slice(0, 160)}`);
      expect(r.body).toContain('"cancelled"');
      await expect(admitStatusTag(page)).toHaveText('cancelled', { timeout: 30_000 });
      await markEvidence(expected(admitStatusTag(page), 'cancelled'));
      await snapEvidence(page, 'หลังกด — ยกเลิกคำขอ Admit (cancelled)');
      await clearEvidenceMarks(page);
      await s.point('ส่งคำขอใหม่หลังยกเลิก');
      await page.reload();
      await expect(page.getByRole('main').getByRole('tab', { name: 'OPD Note' })).toBeVisible({ timeout: 120_000 });
      await openAdmitPanel(page);
      const dxDisabled = await diagnosisBox(page).isDisabled().catch(() => true);
      const submitOn = await admitSubmit(page).isEnabled().catch(() => false);
      const moreOn = await admitMore(page).isEnabled().catch(() => false);
      const tag = norm(await admitStatusTag(page).innerText({ timeout: 5_000 }).catch(() => ''));
      s.note(`หลังโหลดหน้าใหม่: แผงแสดงคำขอสถานะ "${tag || '-'}" · ช่องการวินิจฉัย ${dxDisabled ? 'แก้ไม่ได้' : 'แก้ได้'} · ปุ่มส่งคำขอ ${submitOn ? 'กดได้' : 'กดไม่ได้'} · ปุ่ม ⋮ ${moreOn ? 'กดได้' : 'กดไม่ได้'}`);
      if (dxDisabled || !submitOn) {
        await s.bug(ADM_ISSUES.recreateBlocked, `ยกเลิกคำขอแล้ว แผง Admit Order ยังค้างคำขอเดิม (${tag || 'cancelled'}) ทุกช่องแก้ไม่ได้ ปุ่มส่งคำขอกดไม่ได้ — ส่งคำขอใหม่ไม่ได้`, { target: admitSubmit(page) });
      } else {
        await fillAdmitDetail(page, 'ส่งคำขอใหม่หลังยกเลิก (ทดสอบ E2E)');
        await fillAdmitForm(page);
        const n = await pressSubmit(page, 'createPatientAdmitRequest', 'ก่อนกด — ส่งคำขอใหม่');
        if (n.body.includes('"createPatientAdmitRequest":{')) s.fixed(ADM_ISSUES.recreateBlocked, 'ยกเลิกแล้วส่งคำขอใหม่ได้');
        else await s.bug(ADM_ISSUES.recreateBlocked, `ส่งคำขอใหม่ไม่ได้: ${n.toast} ${n.body.slice(0, 160)}`, { target: admitSubmit(page) });
      }
    }, { needs: ['panel'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`ADM-004 ส่งผู้ป่วยไป Admission Center / ขึ้น ward พร้อมผลตรวจ (${SYSTEM})`, { tag: '@ADM-004' }, async ({ page }) => {
  const c = await startCase(page, 'ADM-004', 'ส่งผู้ป่วยไป Admission Center / ขึ้น ward พร้อมผลตรวจ');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'ADM-004');
    await run.step(`เตรียม: แพทย์สั่ง Lab ${GLU} (Glucose) + Imaging ${XRAY.code} (${XRAY.short}) แล้วส่งคำสั่ง`, async (s) => {
      await emr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      await addOrder(page, GLU);
      await addOrder(page, XRAY.code);
      await signOrdersNow(page);
      await page.waitForTimeout(5_000);
      s.note('ส่งคำสั่งแล้ว');
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('เตรียม: ห้อง Lab เช็คอิน → เก็บ → รับ → ลงผล DTX 95 (รายงานผลสมบูรณ์)', async (s) => {
      await labList(page, v!.hn);
      const id = await firstLabTaskId(page);
      if (!id) throw new Error('ไม่พบงาน Lab ในแท็บ รอเช็คอิน');
      run.facts.labTask = String(id);
      s.note(`งาน Lab ${id}: ${await finishLabTask(page, v!.hn, id, { DTX: '95' })}`);
      s.provide('labResult');
    }, { pre: true, needs: ['ordered'] });
    await prepareAdmit(c, page, v);
    await run.step('1 ส่ง Admit request ไปยัง Admission Center', async (s) => {
      const row = await admitRequestRow(page, v!.hn);
      s.note(`แถวที่ศูนย์จัดการเตียง: ${norm(await row.innerText()).slice(0, 220)}`);
      await markEvidence(expected(row, 'คำขอ Admit ขึ้นที่ศูนย์จัดการเตียง'));
      await snapEvidence(page, 'ศูนย์จัดการเตียง — แท็บคำขอ Admit');
    }, { needs: ['admit'] });
    await createAn(c, page, v);
    await run.step('2 ตรวจสอบสถานะ EN / Visit ของฝั่ง OPD หลังส่งต่อ', async (s) => {
      await emr(page, v!);
      const main = page.getByRole('main');
      const bar = main.getByText(v!.en, { exact: true }).first().locator('xpath=ancestor::div[.//*[contains(text(),"สถานะ")]][1]');
      const barText = norm(await bar.innerText().catch(() => ''));
      s.note(`แถบ Visit OPD หลังสร้าง AN ${run.facts.an}: ${barText.slice(0, 260)}`);
      // "สถานะ" ตัวแรกใน main ไม่ใช่ของแถบ Visit (ADM-004 รอบ 1 วงไม่ได้) → ใช้ช่อง status-select แบบ Station-OPD-DC
      const status = main.locator('.ant-select[class*="status-select"]').filter({ visible: true }).first();
      s.note(`สถานะ Visit OPD: ${norm(await status.innerText().catch(() => '-'))}`);
      await markEvidence(expected(main.getByText(v!.en, { exact: true }).first()), expected(status));
      await snapEvidence(page, 'EN / Visit OPD หลังสร้าง AN');
    }, { needs: ['an'] });
    await run.step('3 ตรวจสอบว่าผล Lab / IMG ที่ทำที่ OPD เรียกดูได้จากฝั่ง IPD', async (s) => {
      await page.goto(`/cortex/next/patients/${v!.hn}?an=${run.facts.an}&fromApp=ipd`);
      const main = page.getByRole('main');
      await expect(main.getByText(`HN ${v!.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(3_000);
      s.note(`หน้า IPD: ${page.url().replace(/^https:\/\/[^/]+/, '')}`);
      await openLeftPanel(page, 'Lab result');
      await page.waitForTimeout(4_000);
      const labText = norm(await main.innerText());
      const glu = main.getByText(/Glucose|DTX/).filter({ visible: true }).first();
      const labSeen = await glu.isVisible().catch(() => false);
      s.note(`Lab result (IPD): ${labSeen ? 'เห็นรายการ Glucose / DTX' : 'ไม่เห็นรายการ Glucose'} · ${labText.match(/(OPD \| E\d+[^|]{0,80})/)?.[1] ?? ''}`);
      if (labSeen) {
        await glu.click().catch(() => undefined);
        await page.waitForTimeout(2_500);
        const val = main.getByText(/^95(\.0+)?$/).filter({ visible: true }).first();
        const valSeen = await val.isVisible().catch(() => false);
        s.note(`ผล DTX 95 ${valSeen ? 'แสดง' : 'ไม่แสดง'}`);
        await markEvidence(expected(glu, 'ผล Lab จาก OPD'), ...(valSeen ? [expected(val, 'DTX 95')] : []));
      }
      await snapEvidence(page, 'IPD — Lab result');
      await clearEvidenceMarks(page);
      await s.point('Imaging result');
      await page.getByRole('menuitem', { name: /Imaging result$/ }).first().dispatchEvent('click');
      await page.waitForTimeout(4_000);
      const img = main.getByText(/CHEST/).filter({ visible: true }).first();
      const imgSeen = await img.isVisible().catch(() => false);
      s.note(`Imaging result (IPD): ${imgSeen ? `เห็นรายการ ${XRAY.short} (ยังไม่มีผลอ่าน — ผู้ใช้ให้ลงผลแค่ Lab)` : `ไม่เห็นรายการ ${XRAY.short}`}`);
      if (imgSeen) await markEvidence(expected(img, 'Order Imaging จาก OPD'));
      await snapEvidence(page, 'IPD — Imaging result');
      expect(labSeen, 'ฝั่ง IPD ต้องเห็นผล Lab ที่ทำที่ OPD').toBe(true);
    }, { needs: ['an', 'labResult'] });
    await run.step('เก็บกวาด: ปฏิเสธงานรังสีที่ยังไม่เช็คอิน', async (s) => {
      const where = await whereIsImgTask(page, v!.hn, XRAY.short);
      s.note(`${XRAY.short}: แท็บ ${where.tab}`);
      if (where.tab === 'รอ Check-in') s.note(await rejectImgTask(page, v!.hn, 'INITIATED', XRAY.short));
    }, { pre: true, needs: ['ordered'] });
    await bedAndDischarge(c, page, v);
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`ADM-005 Admission Center สร้าง AN (${SYSTEM})`, { tag: '@ADM-005' }, async ({ page }) => {
  const c = await startCase(page, 'ADM-005', 'Admission Center สร้าง AN');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'ADM-005');
    await prepareAdmit(c, page, v);
    await createAn(c, page, v, { asStep: '1 Admission Center สร้าง AN ให้ผู้ป่วยจาก Admit request' });
    await run.step('2 ตรวจสอบว่าได้เลข AN', async (s) => {
      const an = run.facts.an;
      await page.goto(`/cortex/next/patients/${v!.hn}?an=${an}&fromApp=ipd`);
      const main = page.getByRole('main');
      await expect(main.getByText(`HN ${v!.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(3_000);
      const anText = main.getByText(new RegExp(an)).filter({ visible: true }).first();
      const seen = await anText.isVisible().catch(() => false);
      s.note(`AN ${an} ${seen ? 'แสดงที่แถบผู้ป่วย IPD' : 'ไม่พบบนแถบผู้ป่วย IPD'}`);
      if (seen) await markEvidence(expected(anText, `AN ${an}`));
      await snapEvidence(page, `เลข AN ${an}`);
      expect(an).toMatch(/^\d+$/);
    }, { needs: ['an'] });
    await bedAndDischarge(c, page, v);
  } finally {
    await finishCase(page, c);
  }
});
