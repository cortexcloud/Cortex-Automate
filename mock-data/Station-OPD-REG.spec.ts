import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { selectOpdUnit } from '../helpers/functions/opd-activity';
import { capturePrintJobs } from '../helpers/functions/print-capture';
import type { NewPatient } from '../helpers/functions/test-data';
import { clicked, expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { fillNewPatientForm, gotoReception, newVisitButton, expectPatientInfo, receptionFrame, saveNewPatientButton } from '../helpers/functions/reception';
import { BizSim } from './bizsim';
import { OPD, checkInImaging, confirmImagingAppointment, createAppointment, createAppointmentWithFutureOrders, futureOrderRows, labWorklistStatus, type PrintCapture } from './bizsim-opd';
import {
  REG_ISSUES,
  cancelFromHistory,
  checkQueueCard,
  checkSlip,
  closeRegVisit,
  closeWithoutCoverage,
  compareSlips,
  createVisit,
  historyRowOf,
  openEditVisit,
  openVisitPanel,
  pickClinic,
  pickService,
  printQueueFromRow,
  printSlipFromPanel,
  registerRegPatient,
  serviceRow,
  watchPrintApis,
  type CreatedVisit,
} from './station-reg';
import { expect, test } from './fixtures';
import { SYSTEM, addCoverageFirst, checkInOpdVisit, nextPrefixedPatient, recordMockPatient, scheduleWalkInRequest } from './uat-er';

// หมวด REG (เวชระเบียน) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 1 ธ.ค. 2026 (decisions R277)
// เทียบกับ Note เดิมของผู้ใช้ (คอลัมน์ I) ว่ายังพบปัญหาเดิมไหม · ยังไม่ลงผลชีต / Linear (รอผู้ใช้สั่ง)
// 1 เทส = 1 TC (tag @REG-00x) · ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-REG-00x-<ลำดับ>" · เก็บหลักฐานแล้วปิด Visit ท้ายข้อ
// รันทีละข้อ เปิดจอ (ต้องใส่ --grep ทุกครั้ง):
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-REG --headed --grep "@REG-001" --project=chrome --no-deps --output=.cache/run-reg
// ผล + หลักฐาน: clips/BizSim <ระบบ> <วันที่>/REG-00x.json + REG-00x/ (s.bug = ยังพบปัญหาตาม Note / ปัญหาใหม่ · s.note "[ไม่พบตาม Note]" = ไม่พบแล้ว)

/** ค้นหาผู้ป่วยที่เวชระเบียนด้วยช่อง `testId` → จำนวนบนแท็บ Active หลังค้นเสร็จ */
async function searchCount(page: Page, testId: 'cid' | 'name', value: string): Promise<{ count: number; tab: Locator; box: Locator }> {
  const f = receptionFrame(page);
  const box = f.getByTestId(testId).first();
  await f.getByRole('button', { name: 'Clear' }).click();
  await box.fill(value);
  await f.getByRole('button', { name: /ค้นหา \[Enter\]/ }).click();
  const tab = f.getByText(/^Active\s*\d+$/).first();
  // ผลค้นหามาหลังกดปุ่ม — รอให้ภาพ "ค้นหาผู้ป่วยเพื่อดำเนินการต่อ" (ยังไม่ได้ค้น) หายไปก่อนอ่านจำนวน
  await expect(f.getByText('ค้นหาผู้ป่วยเพื่อดำเนินการต่อ'), 'ต้องมีผลการค้นหา').toBeHidden({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
  return { count: Number((await tab.innerText()).replace(/\D/g, '')), tab, box };
}

test(`REG-001 ลงทะเบียนคนไข้ใหม่ ยังไม่มี HN (${SYSTEM})`, { tag: '@REG-001' }, async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const run = new BizSim('REG-001', 'ลงทะเบียนคนไข้ใหม่ (ยังไม่มี HN)', page);
  const authorization = trackAuthorization(page);
  const f = run.facts;
  try {
    await page.goto('/cortex/apps');
    await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
    const patient = await nextPrefixedPatient(page, authorization(), 'BIZSIM-REG-001-');
    const fullName = `${patient.firstName} ${patient.familyName}`;
    f.name = fullName;

    await run.step('1 ค้นหาด้วยเลขบัตร / ชื่อ ต้องไม่มีประวัติเดิม', async (s) => {
      await gotoReception(page);
      const byCid = await searchCount(page, 'cid', patient.citizenId);
      await markEvidence(filled(byCid.box), expected(byCid.tab));
      await snapEvidence(page, 'ค้นด้วยเลขบัตร');
      expect(byCid.count, 'ค้นด้วยเลขบัตรต้องไม่พบผู้ป่วย').toBe(0);
      const byName = await searchCount(page, 'name', fullName);
      expect(byName.count, 'ค้นด้วยชื่อต้องไม่พบผู้ป่วย').toBe(0);
      await markEvidence(filled(byName.box), expected(byName.tab));
      s.note('ค้นด้วยเลขบัตร = 0 · ค้นด้วยชื่อ = 0');
      s.provide('notFound');
    });

    await run.step('2-3 กรอกข้อมูลส่วนตัว + ที่อยู่ตาม 43 แฟ้ม', async (s) => {
      await fillNewPatientForm(page, patient);
      const form = receptionFrame(page);
      const current = form.getByTestId('address-form-current');
      await current.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1_000);
      // "บ้านเดียวกัน" คัดลอกค่าครบแล้ว แต่ข้อความ "โปรดระบุ" ยังค้าง = ปัญหาตาม Note
      await expect(form.getByTestId('address.currentHouseNo')).toHaveValue('99/1');
      const red = current.getByText('โปรดระบุ', { exact: true }).filter({ visible: true });
      const count = await red.count();
      if (count) await s.bug(REG_ISSUES.noteAddressRed, `กด "บ้านเดียวกัน" แล้วได้ค่าครบ แต่ที่อยู่ปัจจุบันยังขึ้น "โปรดระบุ" ${count} ช่อง`, { target: current });
      else s.note('[ไม่พบตาม Note] ที่อยู่ปัจจุบันไม่ขึ้นแดงหลังกด "บ้านเดียวกัน"');
      s.provide('filled');
    }, { needs: ['notFound'] });

    await run.step('4-5 บันทึก แล้วได้ HN ใหม่', async (s) => {
      const save = saveNewPatientButton(page);
      await markEvidence(clicked(save));
      await snapEvidence(page, 'ก่อนกด — บันทึก');
      await save.click();
      // ไม่รอ response: คำสั่งสร้างผู้ป่วยอาจยิงจาก service worker (Playwright ไม่เห็น) → ใช้ URL หน้าผู้ป่วยเป็นตัวยืนยัน
      await page.waitForURL(/\/next\/patients\/\d+/, { timeout: 90_000 });
      f.hn = page.url().match(/\/next\/patients\/(\d+)/)![1];
      recordMockPatient('Station-OPD REG-001', patient, { hn: f.hn }, 'ลงทะเบียนแล้ว · ไม่เปิด Visit');
      const visitEnabled = await expectPatientInfo(page);
      const hn = page.getByRole('main').getByText(`HN ${f.hn}`, { exact: true }).first();
      await expect(hn).toBeVisible({ timeout: 60_000 });
      await markEvidence(expected(hn), expected(newVisitButton(page)));
      s.note(`HN ${f.hn} · ปุ่ม Visit ใหม่ ${visitEnabled ? 'กดได้' : 'กดไม่ได้'}`);
      const res = await page.request.get(`/new-demographic-api/patients/${f.hn}`, { headers: { authorization: authorization() } });
      const body = (await res.json().catch(() => ({}))) as { data?: { currentAddress?: { houseNo?: string; city?: { display?: string } } } };
      s.note(`ที่อยู่ปัจจุบันที่บันทึก: ${body.data?.currentAddress?.houseNo ?? '-'} ต.${body.data?.currentAddress?.city?.display ?? '-'}`);
    }, { needs: ['filled'] });
  } finally {
    console.log(`  ผล: ${await run.save()}`);
  }
});

// ───────────────────────── ส่วนที่ใช้ร่วมกันของ REG-002 ขึ้นไป ─────────────────────────

/** เริ่มเทส 1 ข้อ: เปิดแอป · ดักงานพิมพ์ · เก็บ Visit ที่ยังเปิดไว้ปิดใน finally */
async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(45 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  const apis = watchPrintApis(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  /** VN ที่ยังเปิดอยู่ → HN */
  const open = new Map<string, string>();
  return { run, authorization, print, apis, open };
}

/** ปิด Visit ที่ยังเปิดอยู่ทั้งหมด (เรียกใน finally) แล้วบันทึกผล — ปิดไม่ได้ให้ขึ้นชัดเจนใน log */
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

const visitNote = (v: CreatedVisit) => `VN ${v.vn} · EN ${v.ens.join(', ') || '-'} · สถานะ ${v.status} · คิวตอนสร้าง ${v.queues.join(', ') || 'ไม่มี'} (${v.queueIds}) · เอกสารที่ออกเอง ${v.docs.map((d) => d.kind).join(', ') || 'ไม่มี'}`;

test(`REG-002 เปิด Visit ตามนัดหมาย (${SYSTEM})`, { tag: '@REG-002' }, async ({ page }) => {
  const { run, authorization, print, apis, open } = await startCase(page, 'REG-002', 'เปิด Visit ตามนัดหมาย');
  const f = run.facts;
  let patient: NewPatient | undefined;
  let visit: CreatedVisit | undefined;
  try {
    await run.step('เตรียม: ลงทะเบียน (พร้อมผู้ติดต่อ) + นัดวันนี้', async (s) => {
      const r = await registerRegPatient(page, authorization(), 'REG-002', { contact: true });
      patient = r.patient;
      f.hn = r.hn;
      const appt = await createAppointment(page, { date: 'today' });
      f.appointment = appt.start;
      s.note(`HN ${r.hn} · ลงทะเบียนพร้อมผู้ติดต่อได้ · นัด ${appt.start} · ใบนัด ${appt.slipError ? `พิมพ์ไม่ได้ (${appt.slipError})` : 'พิมพ์ได้'}`);
      s.provide('appointment');
    }, { pre: true });

    await run.step('1-3 ค้น HN, + Visit ใหม่ และตรวจข้อมูลนัดวันนี้', async (s) => {
      await openVisitPanel(page, f.hn);
      const row = serviceRow(page, 'ข้อมูลนัดหมาย');
      await expect(row, 'แผงเปิด Visit ต้องแสดงนัดของวันนี้').toBeVisible({ timeout: 60_000 });
      for (const text of [OPD.clinic, 'วิชัย', OPD.service]) await expect(row).toContainText(text);
      await markEvidence(expected(row));
      s.note((await row.innerText()).replace(/\s+/g, ' ').trim());
      s.provide('panel');
    }, { needs: ['appointment'] });

    await run.step('4 ยืนยันสิทธิ (เงินสด เบิกได้) แล้วกดสร้าง', async (s) => {
      const coverage = page.getByRole('main').getByRole('row').filter({ hasText: /H\d\d - / }).first();
      s.note(`สิทธิที่ใช้: ${(await coverage.innerText()).match(/H\d\d - [^\t\n]+/)?.[0]?.trim() ?? '-'} (ค่าตั้งต้น)`);
      visit = await createVisit(page, print, { label: 'Station-OPD REG-002', patient: patient!, hn: f.hn, detail: 'ตามนัด' });
      open.set(visit.vn, f.hn);
      Object.assign(f, { vn: visit.vn, en: visit.ens[0] });
      const row = serviceRow(page, OPD.clinic);
      await expect(row).toBeVisible();
      await markEvidence(expected(row));
      s.note(visitNote(visit));
      s.provide('visit');
    }, { needs: ['panel'] });

    await run.step('5 ได้ VN + ใบนำทาง + เลขคิวห้องตรวจ', async (s) => {
      await s.point('ใบนำทางที่ออกเองตอนสร้าง Visit');
      const auto = visit!.docs.find((d) => d.kind === 'ใบนำทาง');
      if (auto) await checkSlip(s, page, auto, 'ใบนำทางที่ออกเอง');
      else s.note('กดสร้างแล้วไม่มีใบนำทางออกเอง');
      await s.point('ปุ่มพิมพ์ใบนำทาง');
      const slip = await printSlipFromPanel(page, print);
      if (slip.problem) await s.bug(REG_ISSUES.noteCannotPrint, `${slip.problem} (${apis.slice(-1)[0] ?? 'ไม่มีคำสั่งพิมพ์'})`, { target: slip.button });
      const manual = slip.docs[0];
      if (manual) await checkSlip(s, page, manual, 'ใบนำทางจากปุ่มพิมพ์');
      await compareSlips(s, page, auto, manual);
      await s.point('เช็คอินแล้วได้เลขคิว');
      const queue = await checkInOpdVisit(page, { hn: f.hn, vn: f.vn, en: f.en });
      s.note(`ตอนสร้าง Visit ${visit!.queues.length ? `ได้คิว ${visit!.queues.join(', ')}` : 'ยังไม่ได้คิว'} · หลังเช็คอินได้คิว ${queue}`);
      await openEditVisit(page, f.hn, f.vn);
      const row = serviceRow(page, OPD.clinic);
      await markEvidence(expected(row));
      const card = await printQueueFromRow(page, print, row);
      if (card.problem) await s.bug(REG_ISSUES.noteCannotPrint, card.problem, { target: row });
      const cardDoc = card.docs[0];
      if (cardDoc) {
        if (manual && cardDoc.text === manual.text) await s.bug(REG_ISSUES.noteSlipSameDoc, 'ใบนำทางกับบัตรคิวเป็นเอกสารเดียวกัน');
        else s.note(`[ไม่พบตาม Note] ใบนำทาง (${manual?.kind ?? '-'}) กับบัตรคิว (${cardDoc.kind}) เป็นคนละเอกสาร`);
        await checkQueueCard(s, page, cardDoc, 'บัตรคิวพบแพทย์', queue);
      }
    }, { needs: ['visit'] });

    await run.step('Note: สิทธิเงินสดเบิกได้ ปิด Visit ได้โดยไม่ต้องปิดสิทธิ', async (s) => {
      const result = await closeWithoutCoverage(page, f.hn, f.vn);
      s.note(`แถวเงินสดเบิกได้ ${result.hasButton ? 'มี' : 'ไม่มี'}ปุ่มปิดสิทธิ`);
      if (result.error) {
        await s.bug(REG_ISSUES.noteCashCoverage, `ปิด Visit ตรงๆ ไม่ได้: ${result.error}`, { target: result.row });
      } else {
        open.delete(f.vn);
        s.note('[ไม่พบตาม Note] ปิด Visit ได้โดยไม่ต้องกดปิดสิทธิ');
        await markEvidence(expected(page.getByRole('main').getByRole('button', { name: 'ปลดล็อค' })));
      }
    }, { needs: ['visit'] });
  } finally {
    await finishCase(page, run, open);
  }
});

/** ตรวจการพิมพ์ใบนำทางจากหน้าแก้ไข Visit (Note REG-003 / 004 / 007) */
async function checkSlipInEditVisit(run: BizSim, page: Page, print: PrintCapture, apis: string[], title: string, get: () => { hn: string; visit?: CreatedVisit }, needs: string[]) {
  await run.step(title, async (s) => {
    const { hn, visit } = get();
    const auto = visit!.docs.find((d) => d.kind === 'ใบนำทาง');
    await s.point('ใบที่ออกเอง');
    if (auto) await checkSlip(s, page, auto, 'ใบนำทางที่ออกเอง');
    else s.note(`กดสร้างแล้วไม่มีใบนำทางออกเอง (เอกสารที่ได้: ${visit!.docs.map((d) => d.kind).join(', ') || 'ไม่มี'})`);
    await s.point('หน้าแก้ไข Visit');
    await openEditVisit(page, hn, visit!.vn);
    const before = apis.length;
    const slip = await printSlipFromPanel(page, print);
    const api = apis.slice(before).join(' · ') || 'ไม่มีคำสั่งพิมพ์';
    if (slip.problem) {
      await s.bug(REG_ISSUES.noteCannotPrint, `${slip.problem} (${api})`, { target: slip.button });
      return;
    }
    s.note(`[ไม่พบตาม Note] หน้าแก้ไข Visit พิมพ์ได้ ${slip.docs.length} ใบ: ${slip.docs.map((d) => d.kind).join(', ')} (${api})`);
    for (const [i, doc] of slip.docs.entries()) {
      if (doc.kind === 'บัตรคิว') await checkQueueCard(s, page, doc, `บัตรคิวจากปุ่มพิมพ์ ${i + 1}`);
      else await checkSlip(s, page, doc, `ใบนำทางจากหน้าแก้ไข Visit ${i + 1}`);
    }
    await compareSlips(s, page, auto, slip.docs.find((d) => d.kind === 'ใบนำทาง'));
  }, { needs });
}

/** Walk-in: ลงตารางแพทย์ → เช็คอิน (ได้คิว) → ไอคอนพิมพ์บัตรคิวในหน้าแก้ไข Visit (ก่อนเช็คอินไม่มีคิวให้พิมพ์) */
async function walkInQueue(run: BizSim, page: Page, print: PrintCapture, title: string, get: () => { hn: string; visit?: CreatedVisit }, needs: string[]) {
  await run.step(title, async (s) => {
    const { hn, visit } = get();
    const schedule = await scheduleWalkInRequest(page, hn);
    const queue = await checkInOpdVisit(page, { hn, vn: visit!.vn, en: visit!.ens[0] });
    await openEditVisit(page, hn, visit!.vn);
    const row = serviceRow(page, OPD.clinic);
    const text = (await row.innerText()).replace(/\s+/g, ' ').trim();
    const shown = text.match(/\b[A-Z]{1,5}\d{2,4}\b/)?.[0] ?? '';
    s.note(`แพทย์ ${schedule.doctor} · ${schedule.slot} · เช็คอิน: ${queue} · คิวบนจอ ${shown || 'ไม่มี'}`);
    await markEvidence(expected(row));
    await snapEvidence(page, 'หลังเช็คอิน — แถวในหน้าแก้ไข Visit');
    const card = await printQueueFromRow(page, print, row);
    if (card.problem) {
      await s.bug(REG_ISSUES.noteCannotPrint, `${card.problem} (หลังเช็คอินแล้ว · คิวบนจอ ${shown || 'ไม่มี'})`, { target: row });
      return;
    }
    s.note('[ไม่พบตาม Note] ไอคอนพิมพ์บัตรคิวในหน้าแก้ไข Visit ใช้ได้หลังเช็คอิน');
    await checkQueueCard(s, page, card.docs[0], 'บัตรคิวพบแพทย์ (Walk-in)', shown);
  }, { needs });
}

/** รายการผู้ป่วยนอก แท็บ "คำขอ Walk-in" → แถวของ HN */
async function walkInRow(page: Page, hn: string): Promise<{ tab: Locator; row: Locator; found: boolean }> {
  await selectOpdUnit(page);
  const main = page.getByRole('main');
  const tab = main.getByRole('tab', { name: /คำขอ Walk-in|walk-in-request/ });
  const row = main.getByRole('row').filter({ hasText: `HN ${hn}` }).first();
  let round = 0;
  const found = await expect(async () => {
    if (round++) await page.reload();
    await tab.click();
    const search = main.getByPlaceholder('ค้นหา HN');
    if (await search.count()) {
      await search.fill(hn);
      await search.press('Enter');
    }
    await expect(row).toBeVisible({ timeout: 15_000 });
  }).toPass({ timeout: 90_000 }).then(() => true, () => false);
  return { tab, row, found };
}

test(`REG-003 เปิด Visit แบบไม่มีนัด: Walk-in, ขอเอกสาร, ต่างชาติ (${SYSTEM})`, { tag: '@REG-003' }, async ({ page }) => {
  const { run, authorization, print, apis, open } = await startCase(page, 'REG-003', 'เปิด Visit แบบไม่มีนัด (Walk in / ขอเอกสาร / คนไข้ต่างชาติ)');
  const f = run.facts;
  let patient: NewPatient | undefined;
  let foreign: NewPatient | undefined;
  let walkIn: CreatedVisit | undefined;
  let foreignVisit: CreatedVisit | undefined;
  try {
    // ── กรณี 1: Walk-in ไปคลินิก
    await run.step('Walk-in: ค้น HN, เลือกคลินิก, สิทธิ UC แล้วสร้าง', async (s) => {
      const r = await registerRegPatient(page, authorization(), 'REG-003');
      patient = r.patient;
      f.hn = r.hn;
      await openVisitPanel(page, f.hn);
      const row = await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
      await addCoverageFirst(page, OPD.coverage);
      await markEvidence(expected(row));
      walkIn = await createVisit(page, print, { label: 'Station-OPD REG-003', patient, hn: f.hn, detail: 'Walk-in' });
      open.set(walkIn.vn, f.hn);
      f.walkInVn = walkIn.vn;
      const after = serviceRow(page, OPD.clinic);
      await markEvidence(expected(after));
      s.note(`HN ${f.hn} · ${visitNote(walkIn)} · แถว: ${(await after.innerText()).replace(/\s+/g, ' ').trim()}`);
      s.provide('walkIn');
    });
    await checkSlipInEditVisit(run, page, print, apis, 'Walk-in: พิมพ์ใบนำทาง', () => ({ hn: f.hn, visit: walkIn }), ['walkIn']);
    await run.step('Walk-in: คนไข้แสดงในแท็บคำขอ Walk-in', async (s) => {
      const { tab, row, found } = await walkInRow(page, f.hn);
      expect(found, `ต้องเห็น HN ${f.hn} ในแท็บคำขอ Walk-in`).toBe(true);
      await markEvidence(expected(tab), expected(row));
      s.note((await row.innerText()).replace(/\s+/g, ' ').trim().slice(0, 200));
      s.provide('listed');
    }, { needs: ['walkIn'] });
    await walkInQueue(run, page, print, 'Walk-in: ลงตาราง + เช็คอิน แล้วพิมพ์บัตรคิวจากหน้าแก้ไข Visit', () => ({ hn: f.hn, visit: walkIn }), ['listed']);
    // ── กรณี 2: คนไข้ต่างชาติ (หนังสือเดินทาง)
    await run.step('ต่างชาติ: ลงทะเบียนด้วยหนังสือเดินทาง แล้วเปิด Visit Walk-in', async (s) => {
      const r = await registerRegPatient(page, authorization(), 'REG-003F', { passport: true });
      foreign = r.patient;
      f.foreignHn = r.hn;
      await openVisitPanel(page, r.hn);
      await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
      const coverage = page.getByRole('main').getByRole('row').filter({ hasText: /H\d\d - / }).first();
      s.note(`HN ${r.hn} · หนังสือเดินทาง ${r.identity} · สิทธิตั้งต้น ${(await coverage.innerText()).match(/H\d\d - [^\t\n]+/)?.[0]?.trim() ?? '-'}`);
      foreignVisit = await createVisit(page, print, { label: 'Station-OPD REG-003F', patient: foreign, hn: r.hn, detail: 'ต่างชาติ Walk-in' });
      open.set(foreignVisit.vn, r.hn);
      f.foreignVn = foreignVisit.vn;
      await markEvidence(expected(serviceRow(page, OPD.clinic)));
      s.note(visitNote(foreignVisit));
      s.provide('foreign');
    });
    await checkSlipInEditVisit(run, page, print, apis, 'ต่างชาติ: พิมพ์ใบนำทาง', () => ({ hn: f.foreignHn, visit: foreignVisit }), ['foreign']);
  } finally {
    await finishCase(page, run, open);
  }
});

// แยกจาก REG-003: ผู้ป่วยที่เพิ่งลงตาราง Walk-in มีนัดวันนี้ค้างในแผง คำขอจึงส่ง 2 รายการ (1 ธ.ค. 2026 ได้ ErrQueueTypeServiceCodeNotFound — ใช้สรุปไม่ได้)
test(`REG-003D เปิด Visit ขอเอกสาร ผู้ป่วยไม่มีนัดค้าง (${SYSTEM})`, { tag: '@REG-003D' }, async ({ page }) => {
  const { run, authorization, print, apis, open } = await startCase(page, 'REG-003D', 'เปิด Visit แบบไม่มีนัด — ขอเอกสาร');
  const f = run.facts;
  let visit: CreatedVisit | undefined;
  try {
    await run.step('ขอเอกสาร: เลือกรับบริการขอเอกสาร แล้วสร้าง', async (s) => {
      const r = await registerRegPatient(page, authorization(), 'REG-003D');
      f.hn = r.hn;
      await openVisitPanel(page, f.hn);
      const main = page.getByRole('main');
      expect(await main.getByRole('row').filter({ hasText: 'ข้อมูลนัดหมาย' }).count(), 'ต้องไม่มีนัดค้างในแผง').toBe(0);
      const row = await pickService(page, 'ขอเอกสาร (ประวัติ/ประกัน/ใบรับรองแพทย์ย้อนหลัง)');
      s.note(`HN ${f.hn} · แถวก่อนสร้าง: ${(await row.innerText()).replace(/\s+/g, ' ').trim()}`);
      await addCoverageFirst(page, OPD.coverage);
      visit = await createVisit(page, print, { label: 'Station-OPD REG-003D', patient: r.patient, hn: f.hn, detail: 'ขอเอกสาร' });
      open.set(visit.vn, f.hn);
      f.vn = visit.vn;
      const table = main.getByRole('table').first();
      await markEvidence(expected(table));
      s.note(`${visitNote(visit)} · ตาราง: ${(await table.innerText()).replace(/\s+/g, ' ').trim().slice(-160)}`);
      s.provide('visit');
    });
    await checkSlipInEditVisit(run, page, print, apis, 'ขอเอกสาร: พิมพ์ใบนำทาง / คิว', () => ({ hn: f.hn, visit }), ['visit']);
  } finally {
    await finishCase(page, run, open);
  }
});

test(`REG-004 เปิด Visit ให้คนไข้ที่มาไม่ตรงนัด (${SYSTEM})`, { tag: '@REG-004' }, async ({ page }) => {
  const { run, authorization, print, apis, open } = await startCase(page, 'REG-004', 'เปิด Visit ให้คนไข้ที่มาไม่ตรงนัด');
  const f = run.facts;
  let patient: NewPatient | undefined;
  let visit: CreatedVisit | undefined;
  try {
    await run.step('เตรียม: ลงทะเบียน + นัดวันอื่น', async (s) => {
      const r = await registerRegPatient(page, authorization(), 'REG-004');
      patient = r.patient;
      f.hn = r.hn;
      const appt = await createAppointment(page);
      f.appointment = appt.start;
      const day = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
      expect(day(new Date(appt.start)), 'นัดต้องไม่ใช่วันนี้').not.toBe(day(new Date()));
      s.note(`HN ${f.hn} · นัด ${appt.start}`);
      s.provide('appointment');
    }, { pre: true });
    await run.step('1-2 + Visit ใหม่ แล้วตรวจว่านัดเป็นวันอื่น ไม่ใช่วันนี้', async (s) => {
      await openVisitPanel(page, f.hn);
      const main = page.getByRole('main');
      const table = main.getByRole('table').first();
      const text = (await table.innerText()).replace(/\s+/g, ' ').trim();
      expect(await main.getByRole('row').filter({ hasText: 'ข้อมูลนัดหมาย' }).count(), 'ต้องไม่ดึงนัดวันอื่นมาเป็นนัดของวันนี้').toBe(0);
      await markEvidence(expected(table));
      s.note(`แผงเปิด Visit ไม่ดึงนัดวันอื่นมาเป็นของวันนี้ (${text.slice(-60)}) · ${/นัดหมาย.*\d\d\/\d\d\/\d{4}/.test(text) ? 'แสดงวันนัดเดิม' : 'ไม่แสดงว่ามีนัดวันอื่น ต้องดูที่เมนูประวัติการนัดหมาย'}`);
      s.provide('panel');
    }, { needs: ['appointment'] });
    await run.step('3-4 เลือก Walk-in + สิทธิ UC แล้วสร้าง', async (s) => {
      await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
      await addCoverageFirst(page, OPD.coverage);
      visit = await createVisit(page, print, { label: 'Station-OPD REG-004', patient: patient!, hn: f.hn, detail: 'มาไม่ตรงนัด Walk-in' });
      open.set(visit.vn, f.hn);
      f.vn = visit.vn;
      await markEvidence(expected(serviceRow(page, OPD.clinic)));
      s.note(visitNote(visit));
      s.provide('visit');
    }, { needs: ['panel'] });
    await checkSlipInEditVisit(run, page, print, apis, '4 ออกใบนำทาง (หน้าแก้ไข Visit)', () => ({ hn: f.hn, visit }), ['visit']);
    await walkInQueue(run, page, print, 'ลงตาราง + เช็คอิน แล้วพิมพ์บัตรคิวจากหน้าแก้ไข Visit', () => ({ hn: f.hn, visit }), ['visit']);
  } finally {
    await finishCase(page, run, open);
  }
});

test(`REG-008 ยกเลิก Visit แล้วเปิด Visit ใหม่ที่คลินิกถูกต้อง (${SYSTEM})`, { tag: '@REG-008' }, async ({ page }) => {
  const { run, authorization, print, open } = await startCase(page, 'REG-008', 'ยกเลิก Visit แล้วเปิด Visit ใหม่ที่คลินิกถูกต้อง');
  const f = run.facts;
  // 2 คลินิกในแผนกอายุรกรรมเดียวกัน — เห็นในรายการเดียวกัน จึงตรวจ "เห็นก่อนยกเลิก / ไม่เห็นหลังยกเลิก" ได้จริง
  const WRONG = { search: 'อายุรกรรมทั่วไป', option: '00103 - คลินิกอายุรกรรมทั่วไป', name: 'คลินิกอายุรกรรมทั่วไป' };
  // REG_HN = ใช้ผู้ป่วยเดิมของข้อนี้ (ไม่มี Visit เปิด) แทนการสร้างใหม่
  const reuse = process.env.REG_HN;
  let patient: NewPatient | undefined;
  let first: CreatedVisit | undefined;
  try {
    await run.step('เตรียม: เปิด Visit คลินิกผิด และเห็นคนไข้ในรายการ', async (s) => {
      if (reuse) {
        f.hn = reuse;
        patient = { citizenId: '-', firstName: 'ผู้ป่วยเดิม', familyName: `HN ${reuse}`, gender: 'ชาย', birthDate: '15/01/1990' };
      } else {
        const r = await registerRegPatient(page, authorization(), 'REG-008');
        patient = r.patient;
        f.hn = r.hn;
      }
      await openVisitPanel(page, f.hn);
      await pickClinic(page, WRONG.search, WRONG.option);
      await addCoverageFirst(page, OPD.coverage);
      first = await createVisit(page, print, { label: 'Station-OPD REG-008', patient, hn: f.hn, detail: 'คลินิกผิด' });
      open.set(first.vn, f.hn);
      f.firstVn = first.vn;
      const { tab, row, found } = await walkInRow(page, f.hn);
      expect(found, 'ก่อนยกเลิกต้องเห็นคนไข้ในแท็บคำขอ Walk-in').toBe(true);
      await expect(row).toContainText(WRONG.name);
      await markEvidence(expected(tab), expected(row));
      s.note(`${visitNote(first)} · ก่อนยกเลิก: ${(await row.innerText()).replace(/\s+/g, ' ').trim().slice(0, 140)}`);
      s.provide('first');
    }, { pre: true });

    await run.step('1-2 ยกเลิก Visit ระบุเหตุผล แล้วยืนยัน', async (s) => {
      await s.point('แผงแก้ไข Visit');
      await openEditVisit(page, f.hn, first!.vn);
      const panelRow = serviceRow(page, 'คำขอ Walk-in');
      const panelDelete = panelRow.getByRole('button').filter({ has: page.locator('[data-icon="delete"]') }).first();
      const panelDisabled = await panelDelete.isDisabled();
      await markEvidence(expected(panelRow));
      await snapEvidence(page, 'แผงแก้ไข Visit — ปุ่มถังขยะ');
      if (panelDisabled) await s.bug(REG_ISSUES.newCancelInPanel, 'คำขอ Walk-in: ถังขยะในแผงแก้ไข Visit กดไม่ได้ ต้องไปยกเลิกที่เมนูประวัติการรับบริการ', { target: panelRow });
      else s.note('ถังขยะในแผงแก้ไข Visit กดได้');
      await s.point('ประวัติการรับบริการ');
      const result = await cancelFromHistory(page, { hn: f.hn, en: first!.ens[0] }, 'เปิดผิดคลินิก (ทดสอบระบบ)');
      open.delete(first!.vn);
      expect(result.requiredReason, 'ต้องบังคับกรอกเหตุผลก่อนยืนยัน').toBe(true);
      s.note(`บังคับเหตุผล ✓ · ${result.notice}`);
      s.provide('cancelled');
    }, { needs: ['first'] });

    await run.step('3 สถานะเป็นยกเลิก และคนไข้ไม่อยู่ในรายการคลินิกเดิม', async (s) => {
      const historyRow = historyRowOf(page, first!.ens[0]);
      await expect(historyRow).toContainText('ยกเลิก');
      await markEvidence(expected(historyRow));
      await snapEvidence(page, 'ประวัติการรับบริการ — สถานะยกเลิก');
      const { tab, found } = await walkInRow(page, f.hn);
      await markEvidence(expected(tab));
      expect(found, 'หลังยกเลิกต้องไม่เห็นคนไข้ในแท็บคำขอ Walk-in').toBe(false);
      s.note('ประวัติแสดงสถานะยกเลิก · แท็บคำขอ Walk-in ไม่พบคนไข้ (ก่อนยกเลิกพบ)');
    }, { needs: ['cancelled'] });

    await run.step('4-5 เปิด Visit ใหม่ที่คลินิกถูกต้อง ได้ VN ใหม่ และเห็นในรายการ', async (s) => {
      await openVisitPanel(page, f.hn);
      await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
      await addCoverageFirst(page, OPD.coverage);
      const second = await createVisit(page, print, { label: 'Station-OPD REG-008', patient: patient!, hn: f.hn, detail: 'คลินิกถูกต้อง' });
      open.set(second.vn, f.hn);
      f.secondVn = second.vn;
      expect(second.vn, 'ต้องได้ VN ใหม่').not.toBe(first!.vn);
      const { tab, row, found } = await walkInRow(page, f.hn);
      expect(found, `HN ${f.hn} ต้องแสดงในรายการของคลินิกใหม่`).toBe(true);
      await expect(row).toContainText(OPD.clinic);
      await markEvidence(expected(tab), expected(row));
      s.note(`${visitNote(second)} · ${(await row.innerText()).replace(/\s+/g, ' ').trim().slice(0, 140)}`);
    }, { needs: ['cancelled'] });
  } finally {
    await finishCase(page, run, open);
  }
});

test(`REG-005 เปิด Visit ตามนัด และ Check-in ห้อง Lab / Img ก่อนพบแพทย์ (${SYSTEM})`, { tag: '@REG-005' }, async ({ page }) => {
  const { run, authorization, print, open } = await startCase(page, 'REG-005', 'เปิด Visit ตามนัด และ Check-in ห้อง Lab / Img ก่อนพบแพทย์');
  const f = run.facts;
  const main = page.getByRole('main');
  let patient: NewPatient | undefined;
  let visit: CreatedVisit | undefined;
  try {
    await run.step('เตรียม: ลงทะเบียน + Visit ครั้งก่อน (นัดวันนี้) + เช็คอิน', async (s) => {
      const r = await registerRegPatient(page, authorization(), 'REG-005');
      patient = r.patient;
      f.hn = r.hn;
      await createAppointment(page, { date: 'today' });
      await openVisitPanel(page, f.hn);
      await expect(serviceRow(page, 'ข้อมูลนัดหมาย')).toBeVisible({ timeout: 60_000 });
      await addCoverageFirst(page, OPD.coverage);
      const prev = await createVisit(page, print, { label: 'Station-OPD REG-005', patient, hn: f.hn, detail: 'Visit ครั้งก่อน' });
      open.set(prev.vn, f.hn);
      Object.assign(f, { prevVn: prev.vn, prevEn: prev.ens[0] });
      s.note(`HN ${f.hn} · ${prev.vn} · เช็คอิน ${await checkInOpdVisit(page, { hn: f.hn, vn: prev.vn, en: prev.ens[0] })}`);
      s.provide('prev');
    }, { pre: true });

    await run.step(`เตรียม: แพทย์ทำนัดวันนี้พร้อม Order ล่วงหน้า (${OPD.futureLab.code} + ${OPD.futureImg.code})`, async (s) => {
      const appt = await createAppointmentWithFutureOrders(page);
      f.appointment = appt.start;
      s.note(`นัด ${appt.start} · ใบนัด ${appt.slipError ? `พิมพ์ไม่ได้ (${appt.slipError})` : 'พิมพ์ได้'}`);
      s.provide('appointment');
    }, { pre: true, needs: ['prev'] });

    await run.step('Note 1: Order ล่วงหน้าที่ผูกกับนัด ต้องเห็นทั้ง Lab และ X-ray', async (s) => {
      await s.point('รายการ Order ล่วงหน้า');
      const rows = await futureOrderRows(page);
      for (const row of rows) s.note(`Order ล่วงหน้า: ${row.slice(0, 140)}`);
      await snapEvidence(page, 'รายการ Order ล่วงหน้า');
      await s.point('ประวัติการนัดหมาย');
      await page.getByRole('menuitem', { name: /ประวัติการนัดหมาย$/ }).click({ force: true });
      await page.mouse.move(900, 700);
      await page.waitForTimeout(6_000);
      const labHead = main.getByText('นัดหมายแล็บ', { exact: true }).filter({ visible: true }).first();
      const imgHead = main.getByText('นัดหมายรังสี', { exact: true }).filter({ visible: true }).first();
      await markEvidence(expected(labHead), expected(imgHead));
      await snapEvidence(page, 'ประวัติการนัดหมาย — นัดแล็บ / นัดรังสี');
      const all = rows.join(' ');
      const hasLab = all.includes(OPD.futureLab.code) || /glucose/i.test(all);
      const hasImg = all.includes(OPD.futureImg.code) || /ANKLE/i.test(all);
      s.note(`รายการ Order ล่วงหน้า: Lab ${hasLab ? 'มี' : 'ไม่มี'} · X-ray ${hasImg ? 'มี' : 'ไม่มี'}`);
      if (hasLab && hasImg) s.note('[ไม่พบตาม Note] Lab และ X-ray ขึ้นในรายการ Order ล่วงหน้าทั้งคู่');
      else await s.bug(REG_ISSUES.noteFutureOrderMissing, `รายการ Order ล่วงหน้า: Lab ${hasLab ? 'มี' : 'ไม่มี'} · X-ray ${hasImg ? 'มี' : 'ไม่มี'}`);
    }, { needs: ['appointment'] });

    await run.step('เตรียม: ปิด Visit ครั้งก่อน', async (s) => {
      s.note(await closeRegVisit(page, f.hn, f.prevVn));
      open.delete(f.prevVn);
      s.provide('prevClosed');
    }, { pre: true, needs: ['prev'] });

    await run.step('1-2 เปิด Visit ตามนัด ได้ VN + ใบนำทาง และต้องยังไม่มีคิว Lab / X-ray (Note 2)', async (s) => {
      await openVisitPanel(page, f.hn);
      const row = serviceRow(page, 'ข้อมูลนัดหมาย');
      await expect(row, 'แผงเปิด Visit ต้องแสดงนัดของวันนี้').toBeVisible({ timeout: 60_000 });
      await markEvidence(expected(row));
      await snapEvidence(page, 'แผงเปิด Visit ก่อนสร้าง');
      s.note(`แผงเปิด Visit: ${(await main.getByRole('table').first().innerText()).replace(/\s+/g, ' ').trim().slice(-240)}`);
      await addCoverageFirst(page, OPD.coverage);
      visit = await createVisit(page, print, { label: 'Station-OPD REG-005', patient: patient!, hn: f.hn, detail: 'ตามนัด + Order ล่วงหน้า' });
      open.set(visit.vn, f.hn);
      Object.assign(f, { vn: visit.vn, en: visit.ens[0] });
      s.note(visitNote(visit));
      await openEditVisit(page, f.hn, f.vn);
      const table = main.getByRole('table').first();
      await markEvidence(expected(table));
      s.note(`แก้ไข Visit: ${(await table.innerText()).replace(/\s+/g, ' ').trim().slice(-240)}`);
      const gotQueue = visit.queues.length > 0 || !/exam \[\] · fifo \[\]/.test(visit.queueIds);
      if (gotQueue) await s.bug(REG_ISSUES.noteQueueAtOpen, `เปิด Visit แล้วมีคิวทันที: ${visit.queues.join(', ') || '-'} (${visit.queueIds})`, { target: table });
      else s.note('[ไม่พบตาม Note] ตอนเปิด Visit ยังไม่มีคิวใดๆ');
      const slip = visit.docs.find((d) => d.kind === 'ใบนำทาง');
      s.note(`ใบที่ออกเอง ${visit.docs.length} ใบ: ${visit.docs.map((d) => `${d.kind} (${d.text.slice(0, 260)})`).join(' || ') || 'ไม่มี'}`);
      if (slip) await checkSlip(s, page, slip, 'ใบนำทาง (ตามนัด + Order ล่วงหน้า)');
      s.provide('visit');
    }, { needs: ['appointment', 'prevClosed'] });

    await run.step('3-5 ห้องรังสี: ยืนยันนัด, Check-in, คิว และ Worklist', async (s) => {
      await s.point('คำขอนัดหมาย');
      const request = await confirmImagingAppointment(page, f.hn);
      s.note(`แท็บคำขอนัดหมาย ${request.requested ? 'มีรายการ และยืนยันนัดแล้ว' : 'ไม่มีรายการ'}`);
      await s.point('Check-in');
      const checkIn = await checkInImaging(page, f.hn);
      f.imgQueue = checkIn.queue;
      s.note(`เช็คอินได้คิว ${checkIn.queue || '-'} และอยู่แท็บรอถ่ายภาพ`);
    }, { needs: ['visit'] });

    await run.step('3-5 ห้อง Lab: ต้องมี Task รอเช็คอิน (Note 3)', async (s) => {
      const lab = await labWorklistStatus(page, f.hn);
      s.note(`แท็บนัดหมาย ${lab.appointment ? `"${lab.appointment.slice(0, 120)}"` : 'ไม่มี'} · แท็บรอเช็คอิน ${lab.task ? 'มี Task' : 'ไม่มี Task'}`);
      if (lab.task) s.note('[ไม่พบตาม Note] Order Lab ล่วงหน้าเกิด Task ที่ห้อง Lab');
      else await s.bug(REG_ISSUES.noteLabTaskMissing, 'Order Lab ล่วงหน้าไม่เกิด Task ที่ห้อง Lab (แท็บรอเช็คอินไม่มีรายการ)', { target: lab.table });
    }, { needs: ['visit'] });
  } finally {
    await finishCase(page, run, open);
  }
});

// REG-006 ขั้นเปิด Visit: ช่อง "หรือรับบริการ" ทีละบริการ (ผู้ป่วยรายเดียว · ปิด Visit ก่อนบริการถัดไป · ไม่สั่ง Order)
const REG006_SERVICES = [
  { key: 'lab', label: 'เจาะเลือด', option: 'เจาะเลือด' },
  { key: 'img', label: 'IMG (รังสี)', option: 'รังสี' },
  { key: 'refill', label: 'รับยา Refill (ยากลาง)', option: 'ยากลาง' },
  { key: 'proc', label: 'ฉีดยา / ทำแผล (ห้องหัตถการรวม)', option: 'ห้องหัตถการรวม' },
];

// REG006_ONLY=proc = เล่นเฉพาะบริการนั้น · REG_HN = ใช้ผู้ป่วยเดิม · ผลแยกโฟลเดอร์ตามบริการ (คำขอที่ไม่สำเร็จค้างในแผง ปนบริการถัดไป)
test(`REG-006S เปิด Visit แบบไม่พบแพทย์ ทีละบริการ (${SYSTEM})`, { tag: '@REG-006S' }, async ({ page }) => {
  const { run, authorization, print, open } = await startCase(page, process.env.REG006_ONLY ? `REG-006S-${process.env.REG006_ONLY}` : 'REG-006S', 'เปิด Visit แบบไม่พบแพทย์ (หรือรับบริการ)');
  const f = run.facts;
  const main = page.getByRole('main');
  let patient: NewPatient | undefined;
  try {
    await run.step('เตรียม: ลงทะเบียนผู้ป่วย', async (s) => {
      const reuse = process.env.REG_HN;
      if (reuse) {
        f.hn = reuse;
        patient = { citizenId: '-', firstName: 'ผู้ป่วยเดิม', familyName: `HN ${reuse}`, gender: 'ชาย', birthDate: '15/01/1990' };
      } else {
        const r = await registerRegPatient(page, authorization(), 'REG-006S');
        patient = r.patient;
        f.hn = r.hn;
      }
      s.note(`HN ${f.hn}`);
      s.provide('patient');
    }, { pre: true });

    for (const service of REG006_SERVICES.filter((x) => !process.env.REG006_ONLY || x.key === process.env.REG006_ONLY)) {
      let visit: CreatedVisit | undefined;
      await run.step(`${service.label}: เลือกรับบริการ แล้วสร้าง ได้ VN + ใบนำทาง / คิว`, async (s) => {
        await openVisitPanel(page, f.hn);
        expect(await main.getByRole('row').filter({ hasText: 'ข้อมูลนัดหมาย' }).count(), 'ต้องไม่มีนัดค้างในแผง').toBe(0);
        const row = await pickService(page, service.option);
        await expect(row, `ต้องมีแถวบริการ ${service.option}`).toBeVisible({ timeout: 15_000 });
        s.note(`แถวก่อนสร้าง: ${(await row.innerText()).replace(/\s+/g, ' ').trim()}`);
        await addCoverageFirst(page, OPD.coverage);
        await s.point('สร้าง Visit');
        try {
          visit = await createVisit(page, print, { label: 'Station-OPD REG-006S', patient: patient!, hn: f.hn, detail: service.label });
        } catch (error) {
          const message = (error as Error).message.split('\n')[0];
          if (!/ErrQueueTypeServiceCodeNotFound/.test(message)) throw error;
          await s.bug(REG_ISSUES.newServiceVisit, `บริการ "${service.option}": ${message}`, { target: main.getByText('มีคำขอที่รอผล').first() });
          // ละทิ้งคำขอที่ค้างในแผง (ยังไม่เกิด Visit) เพื่อไม่ให้ปนบริการถัดไป
          const discard = main.getByRole('button', { name: 'ละทิ้งคำขอ' });
          if (await discard.count()) {
            await discard.click();
            const ok = page.locator('[role=dialog]:visible, .ant-popconfirm:visible, .ant-modal-confirm:visible').getByRole('button', { name: /ละทิ้ง|ยืนยัน|ตกลง/ }).first();
            if (await ok.waitFor({ timeout: 2_000 }).then(() => true, () => false)) await ok.click();
            await page.waitForTimeout(1_500);
          }
          return;
        }
        open.set(visit.vn, f.hn);
        f[`${service.key}Vn`] = visit.vn;
        const table = main.getByRole('table').first();
        await markEvidence(expected(table));
        await snapEvidence(page, `${service.key} — หลังสร้าง Visit`);
        s.note(`${visitNote(visit)} · ตาราง: ${(await table.innerText()).replace(/\s+/g, ' ').trim().slice(-170)}`);
        await s.point('เอกสารที่ออกเอง');
        for (const [i, doc] of visit.docs.entries()) {
          s.note(`เอกสาร ${i + 1}: ${doc.kind} — ${doc.text.slice(0, 240)}`);
          if (doc.kind === 'ใบนำทาง') await checkSlip(s, page, doc, `${service.key} ใบนำทาง`);
          else await checkQueueCard(s, page, doc, `${service.key} บัตรคิว`, visit.queues[0] ?? '');
        }
      }, { needs: ['patient'] });
      if (visit) {
        const vn = (visit as CreatedVisit).vn;
        await run.step(`${service.label}: ปิด Visit ก่อนบริการถัดไป`, async (s) => {
          s.note(await closeRegVisit(page, f.hn, vn));
          open.delete(vn);
        }, { pre: true });
      }
    }
  } finally {
    await finishCase(page, run, open);
  }
});

// REG-007 ขั้น 4–5: ผู้ป่วยตามใบส่งตัว 0116/69 → + Visit ใหม่ ระบุ Refer-in → ใบนำทาง
// หน้ารับ Refer เข้ามีแค่ "รับผู้ป่วยเข้า ER" แม้ใบเป็นผู้ป่วยนอก → ขั้น 3 ทำแบบ OPD ไม่ได้ (ไม่กดปุ่มนั้น · decisions R277) · ภาพหน้ารับ Refer อยู่โฟลเดอร์ REG-007
const REFER_0116 = {
  no: '0116/69',
  hcode: '22810',
  patient: { citizenId: '1101700205169', firstName: 'มาลัยพร', familyName: 'สุขสวัสดิ์ชัย', gender: 'หญิง', birthDate: '21/08/1974' } satisfies NewPatient,
};

test(`REG-007V เปิด Visit OPD แบบ Refer-in ตามใบ 0116/69 (${SYSTEM})`, { tag: '@REG-007V' }, async ({ page }) => {
  const { run, authorization, print, apis, open } = await startCase(page, 'REG-007V', 'รับ Refer เข้า และเปิด Visit จาก Refer (ขั้น 4–5)');
  const f = run.facts;
  const main = page.getByRole('main');
  let visit: CreatedVisit | undefined;
  try {
    await run.step('3 ลงทะเบียนผู้ป่วยตามใบส่งตัว', async (s) => {
      const r = await registerRegPatient(page, authorization(), 'REG-007', { person: REFER_0116.patient });
      f.hn = r.hn;
      s.note(`HN ${f.hn} · เลขบัตร ${REFER_0116.patient.citizenId} ตรงกับใบส่งตัว`);
      s.provide('patient');
    });

    await run.step('4 + Visit ใหม่ แล้วระบุว่ามาโดย Refer', async (s) => {
      await openVisitPanel(page, f.hn);
      await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
      await addCoverageFirst(page, OPD.coverage);
      const box = main.locator('.ant-checkbox-wrapper').filter({ hasText: /^Refer-in$/ });
      await box.click();
      await expect(box.locator('input')).toBeChecked();
      const row = main.getByRole('row').filter({ hasText: OPD.coverage }).first();
      // คอลัมน์ของตารางสิทธิ: 12 = เลข Refer · 13 = จากโรงพยาบาล · 14 = วันที่ Refer
      const cell = (i: number) => row.locator('td').nth(i);
      await cell(14).scrollIntoViewIfNeeded();
      await s.point('ระบบดึงข้อมูล Refer มาให้ไหม');
      await page.waitForTimeout(3_000);
      const auto = await cell(12).locator('input').inputValue();
      const hospitalAuto = (await cell(13).innerText()).trim();
      const dateAuto = await cell(14).locator('input').inputValue();
      s.note(`ระบบเติมให้: เลข Refer "${auto || 'ว่าง'}" · จากโรงพยาบาล "${hospitalAuto || 'ว่าง'}" · วันที่ Refer "${dateAuto || 'ว่าง'}"`);
      await markEvidence(expected(cell(12)), expected(cell(13)), expected(cell(14)));
      await snapEvidence(page, 'ช่อง Refer ก่อนกรอก');
      if (!auto) await cell(12).locator('input').fill(REFER_0116.no);
      await s.point('จากโรงพยาบาล');
      if (!hospitalAuto) {
        const hospital = cell(13).locator('input[type="search"], input').first();
        await hospital.click();
        await page.keyboard.type(REFER_0116.hcode, { delay: 40 });
        const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: REFER_0116.hcode }).first();
        if (await option.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
          s.note(`เลือกโรงพยาบาล: ${(await option.innerText()).trim()}`);
          await option.click();
        } else {
          s.note(`ค้นหาโรงพยาบาล ${REFER_0116.hcode} แล้วไม่มีตัวเลือก (เว้นว่างไว้)`);
          await page.keyboard.press('Escape');
        }
      }
      await expect(cell(12).locator('input')).toHaveValue(REFER_0116.no);
      await markEvidence(filled(cell(12)), filled(cell(13)));
      await snapEvidence(page, 'ช่อง Refer หลังกรอก');
      s.provide('panel');
    }, { needs: ['patient'] });

    await run.step('5 ยืนยันสิทธิ UC แล้วสร้าง และได้ใบนำทาง', async (s) => {
      visit = await createVisit(page, print, { label: 'Station-OPD REG-007', patient: REFER_0116.patient, hn: f.hn, detail: 'Refer-in 0116/69' });
      open.set(visit.vn, f.hn);
      f.vn = visit.vn;
      await markEvidence(expected(serviceRow(page, OPD.clinic)));
      s.note(visitNote(visit));
      s.provide('visit');
    }, { needs: ['panel'] });
    await checkSlipInEditVisit(run, page, print, apis, '5 พิมพ์ใบนำทาง (Note: พิมพ์ที่หน้าแก้ไข Visit ไม่ได้ / Regis ไปคลินิกยังไม่มี)', () => ({ hn: f.hn, visit }), ['visit']);
  } finally {
    await finishCase(page, run, open);
  }
});
