import type { Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { clearEvidenceMarks, expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { capturePrintJobs, hidePdf, showPdf } from '../helpers/functions/print-capture';
import type { NewPatient } from '../helpers/functions/test-data';
import { BizSim, type StepCtx } from './bizsim';
import { OPD, confirmImagingAppointment, createAppointment, createAppointmentWithFutureOrders, type PrintCapture } from './bizsim-opd';
import { expect, test } from './fixtures';
import {
  CT, IMG_ISSUES, XRAY, cancelCpoeRow, checkInImg, imgAction, imgTabCounts, openImgDetail, openImgResult, openImgTab, printDocumentMenu, rejectImgTask,
  reportSection, resultField, saveImgResult, whereIsImgTask,
} from './station-img';
import { addOrder, norm, openEmr, openWalkIn, rightMenu, scheduleAndCheckIn, signOrdersNow, type NurVisit } from './station-nur';
import { closeRegVisit, createVisit, openEditVisit, openVisitPanel, pickService, registerRegPatient, serviceRow, type CreatedVisit } from './station-reg';
import { SYSTEM, addCoverageFirst, checkInOpdVisit } from './uat-er';
import { options } from './uat-play';

// หมวด IMG (รังสี 8 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 3 ธ.ค. 2026 (decisions R277-7)
// ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-IMG-00x-<ลำดับ>" · Super_User = ดร. วิชัย (แพทย์สั่ง + เจ้าหน้าที่ห้องรังสี + รังสีแพทย์)
// ท้ายข้อ: งานรังสีที่ค้าง — ยังไม่เช็คอิน = ยกเลิก / ปฏิเสธ · เริ่มแล้ว = ลงผลให้จบ → ปิด Visit · รันทีละข้อ เปิดจอ (ต้องใส่ --grep ทุกครั้ง):
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-IMG --headed --grep "@IMG-001" --project=chrome --no-deps --output=.cache/run-img

const FINDINGS = 'Both lungs are clear. No pleural effusion. Heart size is normal. (E2E Station-OPD)';
const IMPRESSION = 'No acute cardiopulmonary abnormality (E2E Station-OPD)';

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

/** เตรียม: ผู้ป่วยใหม่ + Visit Walk-in + ลงตาราง + เช็คอิน */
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
  return v;
}

/** เตรียม: แพทย์สั่งรังสีวันนี้แล้วส่งคำสั่ง */
async function orderImg(c: Case, page: Page, v: NurVisit | undefined, codes: string[]) {
  await c.run.step(`เตรียม: แพทย์สั่งรังสีวันนี้ (${codes.join(' + ')}) แล้วส่งคำสั่ง`, async (s) => {
    await openEmr(page, v!);
    await rightMenu(page, 'คำสั่งการรักษา');
    const rows = [];
    for (const code of codes) rows.push(await addOrder(page, code));
    await signOrdersNow(page);
    await page.waitForTimeout(5_000);
    await markEvidence(...rows.map((r) => expected(r)));
    s.note(`ส่งคำสั่งแล้ว: ${codes.join(', ')}`);
    s.provide('ordered');
  }, { pre: true, needs: ['visit'] });
}

/** เตรียม: เช็คอิน → เริ่มถ่ายภาพ → ถ่ายภาพแล้ว (ถึงแท็บรออ่านผล) */
async function toPerformed(c: Case, page: Page, v: NurVisit | undefined, item: string, upto: 'IN_PROGRESS' | 'PERFORMED' = 'PERFORMED') {
  await c.run.step(`เตรียม: ห้องรังสีเช็คอิน${upto === 'PERFORMED' ? ' → เริ่มถ่ายภาพ → ถ่ายภาพแล้ว' : ''}`, async (s) => {
    const ci = await checkInImg(page, v!.hn, item);
    s.note(`เช็คอิน ${ci.status} คิว ${ci.queue}`);
    if (upto === 'PERFORMED') {
      s.note(`เริ่มถ่ายภาพ → ${(await imgAction(page, v!.hn, 'IN_PROGRESS', item, 'เริ่มถ่ายภาพ')).status}`);
      s.note(`ถ่ายภาพแล้ว → ${(await imgAction(page, v!.hn, 'PERFORMING', item, 'ถ่ายภาพแล้ว')).status}`);
    }
    s.provide(upto === 'PERFORMED' ? 'performed' : 'checkedin');
  }, { pre: true, needs: ['ordered'] });
}

/** เก็บกวาดงานรังสีที่ค้าง ก่อนปิด Visit */
async function cleanupImg(c: Case, page: Page, v: { hn: string } | undefined, items: string[], _prefer: 'finish' | 'reject' = 'finish', needs: string[] = ['visit']) {
  await c.run.step('เก็บกวาด: งานรังสีที่ค้าง (ปฏิเสธ / ลงผลให้จบ) ก่อนปิด Visit', async (s) => {
    for (const item of items) {
      const where = await whereIsImgTask(page, v!.hn, item);
      s.note(`${item}: อยู่แท็บ ${where.tab}`);
      try {
        // เช็คอินแล้วค่ารังสีถูกเรียกเก็บ → ปฏิเสธได้ 409 ChargeAlreadyBilled (IMG-006 3 ธ.ค.) — ปฏิเสธเฉพาะงานที่ยังไม่เช็คอิน
        if (where.tab === 'รอ Check-in') {
          s.note(await rejectImgTask(page, v!.hn, where.tab === 'รอ Check-in' ? 'INITIATED' : 'IN_PROGRESS', item));
          s.note(`${item}: หลังปฏิเสธอยู่แท็บ ${(await whereIsImgTask(page, v!.hn, item)).tab}`);
          continue;
        }
        if (where.tab === 'รอถ่ายภาพ') await imgAction(page, v!.hn, 'IN_PROGRESS', item, 'เริ่มถ่ายภาพ');
        if (['รอถ่ายภาพ', 'กำลังถ่ายภาพ'].includes(where.tab)) await imgAction(page, v!.hn, 'PERFORMING', item, 'ถ่ายภาพแล้ว');
        if (['รอถ่ายภาพ', 'กำลังถ่ายภาพ', 'รออ่านผล'].includes(where.tab)) {
          await openImgDetail(page, v!.hn, 'PERFORMED', item);
          const r = await saveImgResult(page, FINDINGS, IMPRESSION);
          s.note(`ลงผลให้จบ ${r.status} ${r.body.slice(0, 120)}`);
        }
      } catch (e) {
        s.note(`เก็บกวาด ${item} ไม่สำเร็จ — ${(e as Error).message.split('\n')[0].slice(0, 160)}`);
      }
    }
  }, { pre: true, needs });
}

/** แสดงบัตรคิวรังสี (PDF) บนจอ + เช็กคำว่า null */
async function checkImgSlip(s: StepCtx, page: Page, pdf: Buffer | undefined, text: string, record: boolean) {
  if (!pdf) {
    s.note('ไม่พบการพิมพ์บัตรคิวหลังเช็คอิน');
    return;
  }
  s.note(`บัตรคิว (queues/print-slips): ${text.slice(0, 220)}`);
  await clearEvidenceMarks(page);
  const overlay = await showPdf(page, pdf, 'บัตรคิวรังสี (จาก queues/print-slips)', 1, { fit: 'height' });
  const nulls = (text.match(/null/g) ?? []).length;
  if (nulls && record) await s.bug(IMG_ISSUES.queueSlipNull, `บัตรคิวรังสีหลังเช็คอินมีคำว่า null ${nulls} จุด (เลขคิว / หัวช่อง / วันที่) และข้อความแนะนำเป็น "ชั่งน้ำหนักวัดความดัน / นั่งรอเรียกคิวหน้าห้องตรวจ": ${text.slice(0, 160)} (การ์ดเดิม SBH-2844 ข้อ 8–9)`, { target: overlay });
  else {
    if (nulls) s.note(`บัตรคิวยังมี null ${nulls} จุด (บันทึกบั๊กที่ IMG-001 · SBH-2844)`);
    await markEvidence(expected(overlay));
  }
  await snapEvidence(page, 'บัตรคิวรังสี');
  await hidePdf(page);
}

// ─────────────────────────────────────────────────────────────────────────────
test(`IMG-001 รับรายการ Check-in ถ่ายภาพ และส่ง RIS (${SYSTEM})`, { tag: '@IMG-001' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-001', 'รับรายการ Check-in ถ่ายภาพ และส่ง RIS');
  const { run } = c;
  const main = page.getByRole('main');
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'IMG-001');
    await orderImg(c, page, v, [XRAY.code]);
    await run.step('1 เข้า Cortex Worklist ของห้อง X-ray / Img', async (s) => {
      const row = await openImgTab(page, v!.hn, 'INITIATED', XRAY.short, 60_000);
      if (!row) throw new Error('ไม่พบงาน X-ray ในแท็บ รอ Check-in');
      s.note(`ห้องรังสีและฟลูออโรสโคปี (mock) แท็บ รอ Check-in: ${norm(await row.innerText()).slice(0, 220)}`);
      await markEvidence(expected(row), expected(main.getByRole('tab', { name: /^รอ Check-in/ })));
      await snapEvidence(page, 'Worklist ห้องรังสี — รอ Check-in');
      s.provide('list');
    }, { needs: ['ordered'] });
    await run.step('2 เลือกรายการผู้ป่วยแล้วกด Check-in', async (s) => {
      const ci = await checkInImg(page, v!.hn, XRAY.short);
      s.note(`หน้าต่าง: ${ci.dialogText} · เช็คอิน → ${ci.status} · คิว ${ci.queue}`);
      await checkImgSlip(s, page, ci.slipPdf, ci.slipText, true);
      const row = await openImgTab(page, v!.hn, 'IN_PROGRESS', XRAY.short, 30_000);
      expect(row, 'หลังเช็คอินงานต้องอยู่แท็บ รอถ่ายภาพ').toBeTruthy();
      await markEvidence(expected(row!), expected(main.getByRole('tab', { name: /^รอถ่ายภาพ/ })));
      await snapEvidence(page, 'หลังเช็คอิน — รอถ่ายภาพ');
      s.provide('checkin');
    }, { needs: ['list'] });
    await run.step('3 พิมพ์ใบยินยอม (ถ้ามี) แล้วฉายรังสี / ถ่ายภาพ', async (s) => {
      await openImgDetail(page, v!.hn, 'IN_PROGRESS', XRAY.short);
      const docs = await printDocumentMenu(page);
      s.note(`ปุ่ม พิมพ์เอกสาร (X-ray): ${docs.text || '(ไม่มีเมนู)'} — X-ray ไม่ต้องใช้ใบยินยอม (ใบยินยอม CT / MRI ทดสอบใน IMG-006)`);
      await markEvidence(expected(docs.button), ...((await docs.menu.count()) ? [expected(docs.menu)] : []));
      await snapEvidence(page, 'พิมพ์เอกสาร — X-ray');
      await page.keyboard.press('Escape');
      s.note(`เริ่มถ่ายภาพ → ${(await imgAction(page, v!.hn, 'IN_PROGRESS', XRAY.short, 'เริ่มถ่ายภาพ')).status}`);
      const done = await imgAction(page, v!.hn, 'PERFORMING', XRAY.short, 'ถ่ายภาพแล้ว');
      s.note(`ถ่ายภาพแล้ว → ${done.status}`);
      const row = await openImgTab(page, v!.hn, 'PERFORMED', XRAY.short, 30_000);
      expect(row, 'หลังถ่ายภาพงานต้องอยู่แท็บ รออ่านผล').toBeTruthy();
      await markEvidence(expected(row!), expected(main.getByRole('tab', { name: /^รออ่านผล/ })));
      await snapEvidence(page, 'ถ่ายภาพแล้ว — รออ่านผล');
      s.provide('performed');
    }, { needs: ['checkin'] });
    await run.step('4 กด Run IMG ส่งไปยัง RIS', async (s) => {
      const row = await openImgTab(page, v!.hn, 'PERFORMED', XRAY.short, 30_000);
      const rowButtons = row ? (await row.locator('button').allInnerTexts()).map((t) => t.trim()).filter(Boolean) : [];
      await openImgDetail(page, v!.hn, 'PERFORMED', XRAY.short);
      const detailButtons = [...new Set((await main.getByRole('button').allInnerTexts()).map((t) => t.trim()).filter(Boolean))].filter((t) => !/^(BP|PR|RR|BT|SpO|Pain|H\d)/.test(t));
      const ris = [...rowButtons, ...detailButtons].find((t) => /run\s*img|ris|pacs/i.test(t));
      s.note(`ปุ่มในแถว: ${rowButtons.join(' / ')} · หน้ารายละเอียด: ${detailButtons.join(' / ')}`);
      await markEvidence(expected(main.getByText('รายละเอียดรังสี').first().locator('xpath=ancestor::div[2]')));
      await snapEvidence(page, 'ไม่มีปุ่ม Run IMG / ส่ง RIS');
      if (ris) s.note(`พบปุ่ม ${ris}`);
      else s.na('ทดสอบไม่ได้: ห้องรังสีไม่มีปุ่ม Run IMG / ส่งไปยัง RIS (แถวและหน้ารายละเอียด) — ยังไม่เชื่อม RIS');
    }, { needs: ['performed'] });
    await cleanupImg(c, page, v, [XRAY.short]);
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`IMG-002 รับผล IMG กลับเข้าระบบ และ Authorize (${SYSTEM})`, { tag: '@IMG-002' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-002', 'รับผล IMG กลับเข้าระบบ และ Authorize');
  const { run } = c;
  const main = page.getByRole('main');
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'IMG-002');
    await orderImg(c, page, v, [XRAY.code]);
    await toPerformed(c, page, v, XRAY.short);
    await run.step('1 รับผลจาก RIS กลับเข้าระบบ', async (s) => {
      await openImgDetail(page, v!.hn, 'PERFORMED', XRAY.short);
      await markEvidence(expected(reportSection(page)));
      await snapEvidence(page, 'รออ่านผล — ยังไม่มีผลจาก RIS');
      s.provide('detail');
      s.na('ทดสอบไม่ได้: ยังไม่เชื่อม RIS ไม่มีผลส่งกลับ → ขั้นถัดไปรังสีแพทย์ลงผลเองที่หน้ารายละเอียดรังสีแทน');
    }, { needs: ['performed'] });
    await run.step('1 (แทน) รังสีแพทย์ลงผลเอง (Findings + Impression) ที่หน้ารายละเอียดรังสี', async (s) => {
      const r = await saveImgResult(page, FINDINGS, IMPRESSION);
      s.note(`POST imaging-results ${r.status} ${r.body.slice(0, 160)}`);
      expect(r.status, 'บันทึกผลรังสีต้องสำเร็จ').toBeLessThan(300);
      await page.waitForTimeout(4_000);
      await markEvidence(expected(reportSection(page)));
      await snapEvidence(page, 'บันทึกผลรังสีแล้ว');
      s.provide('saved');
    }, { needs: ['detail'] });
    await run.step('2 ให้แพทย์ Authorize ผล', async (s) => {
      const status = main.getByText('รายละเอียดรังสี').first().locator('xpath=ancestor::div[2]');
      const text = norm(await status.innerText());
      s.note(`หลังบันทึก: ${text.slice(0, 160)}`);
      s.note('บันทึกแล้วผลเป็น Final ทันที (imaging-results status Final) — หน้าจอไม่มีขั้น Prelim / Authorize แยก');
      const row = await openImgTab(page, v!.hn, 'REPORTED', XRAY.short, 30_000);
      expect(row, 'งานต้องอยู่แท็บ เสร็จสิ้น').toBeTruthy();
      await markEvidence(expected(row!), expected(main.getByRole('tab', { name: /^เสร็จสิ้น/ })));
      await snapEvidence(page, 'เสร็จสิ้น (Finalized)');
      s.provide('final');
    }, { needs: ['saved'] });
    await run.step('3 ตรวจสอบว่าผลพร้อมให้แพทย์เรียกดู (ในวันเดียวกัน / ในวันนัดจริง)', async (s) => {
      const r = await openImgResult(page, v!, XRAY.short);
      s.note(`รายการ: ${r.listText.slice(0, 160)}`);
      s.note(`Result by ${resultField(r.text, 'Result by') || '-'} · Prelim by ${resultField(r.text, 'Prelim by') || '-'} · Finalized by ${resultField(r.text, 'Finalized by') || '-'}`);
      await markEvidence(expected(r.panel));
      await snapEvidence(page, 'Imaging result ของแพทย์');
      expect(r.text, 'แพทย์ต้องเห็น Findings').toContain('Both lungs are clear');
      s.note('แพทย์เห็นผลในวันเดียวกัน · ยังไม่ได้ทดสอบ: ดูผลในวันนัดจริง (ต้องรอข้ามวัน)');
    }, { needs: ['final'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`IMG-003 กรอกแบบฟอร์ม Imaging - X-Ray ตอนส่งคำสั่ง (${SYSTEM})`, { tag: '@IMG-003' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-003', 'กรอกแบบฟอร์ม Imaging - X-Ray ตอนส่งคำสั่ง');
  const { run } = c;
  const main = page.getByRole('main');
  let v: NurVisit | undefined;
  let dialogs: string[] = [];
  try {
    v = await prepare(c, page, 'IMG-003');
    await run.step('1 สั่งรายการรังสีที่ผูกแบบฟอร์ม แล้วกดส่งคำสั่ง', async (s) => {
      const res = await page.request.get('/cortex-api/imaging-categories?active=true', { headers: { authorization: c.authorization() } });
      const cats = ((await res.json()) as { data?: { code: string; orderFormId: unknown }[] }).data ?? [];
      s.note(`imaging-categories: ${cats.map((x) => `${x.code}=${x.orderFormId ?? 'null'}`).join(' · ')}`);
      await openEmr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      const row = await addOrder(page, XRAY.code);
      await markEvidence(expected(row), expected(main.getByRole('button', { name: /ส่งคำสั่ง/ }).first()));
      await snapEvidence(page, 'ก่อนกด — ส่งคำสั่ง X-ray');
      await signOrdersNow(page);
      await page.waitForTimeout(6_000);
      dialogs = (await page.getByRole('dialog').allInnerTexts()).map(norm).filter(Boolean);
      s.note(`หลังส่งคำสั่ง หน้าต่างที่ขึ้น: ${dialogs.join(' | ') || 'ไม่มี'}`);
      await snapEvidence(page, 'หลังส่งคำสั่ง');
      s.provide('ordered');
      if (cats.every((x) => !x.orderFormId)) s.provide('noForm');
    }, { needs: ['visit'] });
    await run.step('2 ตรวจสอบว่าระบบแสดงหน้าต่าง แบบฟอร์ม Imaging - X-Ray', async (s) => {
      const form = dialogs.find((d) => /แบบฟอร์ม Imaging/i.test(d));
      if (form) {
        s.note(`พบหน้าต่าง: ${form.slice(0, 160)}`);
        s.provide('form');
        return;
      }
      s.na('ทดสอบไม่ได้ (รอตั้งค่า): ส่งคำสั่งแล้วไม่มีหน้าต่างแบบฟอร์ม Imaging - X-Ray เพราะหมวดรังสีทุกหมวดยังไม่ผูกแบบฟอร์ม (orderFormId = null · Config)');
    }, { needs: ['ordered'] });
    await run.step('3 กรอกข้อมูลแล้วกดบันทึก (บันทึกแบบฟอร์ม Imaging สำเร็จ)', async (s) => {
      s.na('ทดสอบไม่ได้: ไม่มีหน้าต่างแบบฟอร์ม');
    }, { needs: ['form'] });
    await run.step('4 กดส่งคำสั่งอีกครั้ง และตรวจสอบว่าคำสั่งไปถึงห้องรังสี', async (s) => {
      const row = await openImgTab(page, v!.hn, 'INITIATED', XRAY.short, 60_000);
      expect(row, 'คำสั่งต้องไปถึงห้องรังสี (แท็บ รอ Check-in)').toBeTruthy();
      s.note(`ห้องรังสี รอ Check-in: ${norm(await row!.innerText()).slice(0, 200)} (ฟอร์มคำสั่งตรวจ "-")`);
      await markEvidence(expected(row!));
      await snapEvidence(page, 'คำสั่งถึงห้องรังสี');
    }, { needs: ['ordered'] });
    await run.step('เก็บกวาด: ยกเลิก X-ray ใน CPOE (ไม่ได้ → ปฏิเสธที่ห้องรังสี) ก่อนปิด Visit', async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      await expect(main.getByRole('row').filter({ hasText: `[${XRAY.code}]` }).first()).toBeVisible({ timeout: 60_000 });
      s.note(`CPOE ยกเลิก: ${await cancelCpoeRow(page, XRAY.code)}`);
      const where = await whereIsImgTask(page, v!.hn, XRAY.short);
      if (where.tab === 'รอ Check-in') s.note(await rejectImgTask(page, v!.hn, 'INITIATED', XRAY.short));
      s.note(`งานรังสีอยู่แท็บ ${(await whereIsImgTask(page, v!.hn, XRAY.short)).tab}`);
    }, { pre: true, needs: ['ordered'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// IMG-004: ผู้ป่วย A = ลำดับปกติ (เปิด Visit ก่อน → ยืนยันนัด) · ผู้ป่วย B = Note 2 (ยืนยันนัดก่อนเปิด Visit) · ผู้ป่วย C = Note 1 (เปิด Visit ด้วยบริการรังสี)
const IMG_APPT = OPD.futureImg; // IMG0000194 LEFT ANKLE
const IMG_APPT_SHORT = 'LEFT ANKLE';

async function apptPatient(c: Case, page: Page, label: string): Promise<{ hn: string; patient: NewPatient; prev: CreatedVisit } | undefined> {
  let out: { hn: string; patient: NewPatient; prev: CreatedVisit } | undefined;
  await c.run.step(`เตรียม ${label}: ลงทะเบียน + นัดวันนี้ + Visit ครั้งก่อน + เช็คอิน`, async (s) => {
    const r = await registerRegPatient(page, c.authorization(), 'IMG-004');
    await createAppointment(page, { date: 'today' });
    await openVisitPanel(page, r.hn);
    await expect(serviceRow(page, 'ข้อมูลนัดหมาย')).toBeVisible({ timeout: 60_000 });
    await addCoverageFirst(page, OPD.coverage);
    const prev = await createVisit(page, c.print, { label: 'Station-OPD IMG-004', patient: r.patient, hn: r.hn, detail: `${label} Visit ครั้งก่อน` });
    c.open.set(prev.vn, r.hn);
    s.note(`HN ${r.hn} · ${prev.vn} · เช็คอิน ${await checkInOpdVisit(page, { hn: r.hn, vn: prev.vn, en: prev.ens[0] })}`);
    out = { hn: r.hn, patient: r.patient, prev };
    s.provide(`${label}-prev`);
  }, { pre: true });
  return out;
}

test(`IMG-004 นัดหมายห้องตรวจรังสี (${SYSTEM})`, { tag: '@IMG-004' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-004', 'นัดหมายห้องตรวจรังสี');
  const { run } = c;
  const f = run.facts;
  const main = page.getByRole('main');
  try {
    // เลือกรายที่รัน: IMG004_PARTS=A (ค่าเริ่มต้น ABC) — รันซ้ำเฉพาะรายที่สคริปต์พลาด
    const parts = process.env.IMG004_PARTS ?? 'ABC';
    // ── ผู้ป่วย A: ลำดับตามชีต
    const a = parts.includes('A') ? await apptPatient(c, page, 'A') : undefined;
    await run.step('1 ตอนสั่ง IMG กดปุ่มปฏิทินช่อง ห้องตรวจ > เลือกห้อง Imaging (ต้องเลือกวันก่อน) — ผู้ป่วย A', async (s) => {
      const appt = await createAppointmentWithFutureOrders(page, { lab: false });
      f.apptA = appt.start;
      s.note(`นัดวันนี้ ${appt.start} พร้อม Order ล่วงหน้า ${IMG_APPT.code} (ห้องตรวจจากหน้าต่าง "เลือกห้อง Imaging" หลังคลิกวัน)`);
      s.provide('A-appt');
    }, { needs: ['A-prev'] });
    await run.step('เตรียม A: ปิด Visit ครั้งก่อน → เปิด Visit ตามนัด', async (s) => {
      s.note(await closeRegVisit(page, a!.hn, a!.prev.vn));
      c.open.delete(a!.prev.vn);
      await openVisitPanel(page, a!.hn);
      await expect(serviceRow(page, 'ข้อมูลนัดหมาย')).toBeVisible({ timeout: 60_000 });
      await addCoverageFirst(page, OPD.coverage);
      const v = await createVisit(page, c.print, { label: 'Station-OPD IMG-004', patient: a!.patient, hn: a!.hn, detail: 'A ตามนัด' });
      c.open.set(v.vn, a!.hn);
      f.vnA = v.vn;
      f.enA = v.ens[0];
      s.note(`Visit ตามนัด ${v.vn}`);
      s.provide('A-visit');
    }, { pre: true, needs: ['A-appt'] });
    await run.step('2 ที่ห้องรังสี เปิดแท็บ คำขอนัดหมาย — ผู้ป่วย A', async (s) => {
      const row = await openImgTab(page, a!.hn, 'appointment-request', IMG_APPT_SHORT, 60_000);
      expect(row, 'แท็บคำขอนัดหมายต้องมีรายการ').toBeTruthy();
      s.note(`คำขอนัดหมาย: ${norm(await row!.innerText()).slice(0, 200)}`);
      await markEvidence(expected(row!), expected(main.getByRole('tab', { name: /^คำขอนัดหมาย/ })));
      await snapEvidence(page, 'ห้องรังสี — คำขอนัดหมาย (A)');
      s.provide('A-request');
    }, { needs: ['A-visit'] });
    await run.step('3 กดปุ่ม นัดหมายห้องตรวจ > ยืนยันนัดหมาย — ผู้ป่วย A', async (s) => {
      const r = await confirmImagingAppointment(page, a!.hn);
      s.note(`ยืนยันนัดแล้ว (BOOKED) · มีคำขอ ${r.requested}`);
      s.provide('A-confirmed');
    }, { needs: ['A-request'] });
    await run.step('4 ตรวจสอบว่ารายการย้ายไปแท็บ รอ Check-in ตามวันนัด — ผู้ป่วย A', async (s) => {
      const row = await openImgTab(page, a!.hn, 'INITIATED', IMG_APPT_SHORT, 30_000);
      s.note(`ตัวนับ ${JSON.stringify(await imgTabCounts(page))}${row ? ` · รอ Check-in: ${norm(await row.innerText()).slice(0, 160)}` : ''}`);
      await markEvidence(...(row ? [expected(row)] : []), expected(main.getByRole('tab', { name: /^รอ Check-in/ })));
      await snapEvidence(page, 'รอ Check-in (A)');
      expect(row, 'หลังยืนยันนัดงานต้องอยู่แท็บ รอ Check-in').toBeTruthy();
    }, { needs: ['A-confirmed'] });
    // แถว IMG0000194 ไม่ขึ้นใน CPOE ของ Visit ตามนัด (Order ล่วงหน้า) — ทดสอบยกเลิกใน CPOE ที่ IMG-003 แทน
    if (a) await cleanupImg(c, page, a, [IMG_APPT_SHORT], 'reject', ['A-visit']);

    // ── ผู้ป่วย B: Note 2 ยืนยันนัดก่อนเปิด Visit
    const b = parts.includes('B') ? await apptPatient(c, page, 'B') : undefined;
    await run.step('เตรียม B: นัดวันนี้พร้อม IMG (ห้องตรวจ) → ปิด Visit ครั้งก่อน', async (s) => {
      const appt = await createAppointmentWithFutureOrders(page, { lab: false });
      s.note(`นัด ${appt.start}`);
      s.note(await closeRegVisit(page, b!.hn, b!.prev.vn));
      c.open.delete(b!.prev.vn);
      s.provide('B-appt');
    }, { pre: true, needs: ['B-prev'] });
    await run.step('Note 2: กด นัดหมายห้องตรวจ ก่อนเปิด Visit แล้วเปิด Visit — ต้องเกิดงาน X-Ray รอ Check-in', async (s) => {
      await s.point('ยืนยันนัดก่อนเปิด Visit');
      await confirmImagingAppointment(page, b!.hn);
      const before = { tab: (await openImgTab(page, b!.hn, 'appointment', IMG_APPT_SHORT, 15_000)) ? 'นัดหมาย' : '-' };
      s.note(`หลังยืนยันนัด (ยังไม่เปิด Visit): แถวนัดอยู่แท็บ ${before.tab}`);
      await s.point('เปิด Visit ตามนัด');
      await openVisitPanel(page, b!.hn);
      await expect(serviceRow(page, 'ข้อมูลนัดหมาย')).toBeVisible({ timeout: 60_000 });
      await addCoverageFirst(page, OPD.coverage);
      const v = await createVisit(page, c.print, { label: 'Station-OPD IMG-004', patient: b!.patient, hn: b!.hn, detail: 'B ตามนัด (ยืนยันนัดรังสีก่อน)' });
      c.open.set(v.vn, b!.hn);
      s.note(`เปิด Visit ${v.vn} · เช็คอิน ${await checkInOpdVisit(page, { hn: b!.hn, vn: v.vn, en: v.ens[0] })}`);
      await page.waitForTimeout(10_000);
      await s.point('ห้องรังสีหลังเปิด Visit');
      const task = await openImgTab(page, b!.hn, 'INITIATED', IMG_APPT_SHORT, 15_000);
      const counts = await imgTabCounts(page);
      const after = { tab: task ? 'รอ Check-in' : counts['นัดหมาย'] ? 'นัดหมาย' : '-' };
      s.note(`หลังเปิด Visit + เช็คอิน: งานรังสี ${task ? 'อยู่รอ Check-in' : 'ไม่อยู่รอ Check-in'} · ตัวนับ ${JSON.stringify(counts)}`);
      const row = task ?? (await openImgTab(page, b!.hn, 'appointment', IMG_APPT_SHORT, 15_000));
      if (row) s.note(`แถว: ${norm(await row.innerText()).slice(0, 200)} · ปุ่ม ${(await row.locator('button').allInnerTexts()).filter(Boolean).join(' / ') || 'ไม่มี'}`);
      if (task) {
        await markEvidence(expected(row!));
        await snapEvidence(page, 'Note 2 — งานเกิดที่รอ Check-in');
        s.note('[ไม่พบตาม Note 2] ยืนยันนัดก่อนเปิด Visit แล้วงานไปแท็บ รอ Check-in ได้');
      } else await s.bug(IMG_ISSUES.confirmBeforeVisit, `ยืนยันนัดก่อนเปิด Visit (แท็บ ${before.tab}) → เปิด Visit + เช็คอินแล้วงานยังอยู่แท็บ ${after.tab} ไม่เกิดงานรอ Check-in`, { target: row ?? main.getByRole('tab', { name: /^รอ Check-in/ }) });
    }, { needs: ['B-appt'] });
    if (b) await cleanupImg(c, page, b, [IMG_APPT_SHORT], 'reject', ['B-appt']);

    // ── ผู้ป่วย C: Note 1 เปิด Visit ด้วยบริการรังสี
    if (parts.includes('C')) await run.step('Note 1: เปิด Visit ด้วยบริการรังสี — หน้าแก้ไข Visit ต้องแสดงข้อความรังสีในรายการ', async (s) => {
      const r = await registerRegPatient(page, c.authorization(), 'IMG-004');
      await openVisitPanel(page, r.hn);
      const svc = await pickService(page, 'รังสี');
      s.note(`แถวก่อนสร้าง: ${norm(await svc.innerText())}`);
      await addCoverageFirst(page, OPD.coverage);
      const v = await createVisit(page, c.print, { label: 'Station-OPD IMG-004', patient: r.patient, hn: r.hn, detail: 'C บริการรังสี' });
      c.open.set(v.vn, r.hn);
      f.hnC = r.hn;
      await openEditVisit(page, r.hn, v.vn);
      const table = main.getByRole('table').first();
      const text = norm(await table.innerText());
      s.note(`แก้ไข Visit ${v.vn}: ${text.slice(-240)}`);
      if (/รังสี/.test(text)) {
        await markEvidence(expected(table));
        await snapEvidence(page, 'Note 1 — แก้ไข Visit แสดงรังสี');
        s.note('[ไม่พบตาม Note 1] หน้าแก้ไข Visit แสดงข้อความรังสี');
      } else await s.bug(IMG_ISSUES.serviceNameMissing, `เปิด Visit ด้วยบริการ "รังสี" แล้วหน้าแก้ไข Visit แถวรายการไม่มีคำว่า รังสี: ${text.slice(-160)}`, { target: table });
    });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`IMG-005 เช็คอินคิวรังสี (${SYSTEM})`, { tag: '@IMG-005' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-005', 'เช็คอินคิวรังสี');
  const { run } = c;
  const main = page.getByRole('main');
  let v: NurVisit | undefined;
  let queue = '';
  try {
    v = await prepare(c, page, 'IMG-005');
    await orderImg(c, page, v, [XRAY.code]);
    await run.step('1 ที่ห้องรังสี (X-ray / US) แท็บ รอ Check-in เลือกผู้ป่วย', async (s) => {
      const row = await openImgTab(page, v!.hn, 'INITIATED', XRAY.short, 60_000);
      expect(row, 'ต้องมีงานในแท็บ รอ Check-in').toBeTruthy();
      s.note(norm(await row!.innerText()).slice(0, 200));
      await markEvidence(expected(row!), expected(row!.getByRole('button', { name: 'เช็คอิน' })));
      await snapEvidence(page, 'รอ Check-in');
      s.provide('list');
    }, { needs: ['ordered'] });
    await run.step('2 กดปุ่ม เช็คอิน แล้วเลือกประเภทคิว รังสี', async (s) => {
      const ci = await checkInImg(page, v!.hn, XRAY.short);
      queue = ci.queue;
      s.note(`หน้าต่าง: ${ci.dialogText} · → ${ci.status}`);
      expect(ci.dialogText, 'หน้าต่างต้องมีประเภทคิว รังสี').toContain('รังสี');
      await checkImgSlip(s, page, ci.slipPdf, ci.slipText, false);
      s.provide('checkin');
    }, { needs: ['list'] });
    await run.step('3 ตรวจสอบว่าได้เลขคิวรังสี (I00n) และรายการย้ายไปขั้นถัดไป', async (s) => {
      const row = await openImgTab(page, v!.hn, 'IN_PROGRESS', XRAY.short, 30_000);
      expect(row, 'ต้องย้ายไปแท็บ รอถ่ายภาพ').toBeTruthy();
      await openImgDetail(page, v!.hn, 'IN_PROGRESS', XRAY.short);
      // ป้าย Queue กับค่า (I00n) อยู่คนละเซลล์ — กรอบต้องครอบทั้งคู่
      const q = main.getByText(/^Queue$/).first().locator('xpath=ancestor::*[contains(normalize-space(.),"Queue") and contains(normalize-space(.),"I0")][1]');
      const qText = norm(await q.innerText().catch(() => ''));
      s.note(`เลขคิวจาก API ${queue} · หน้ารายละเอียด ${qText} · แท็บ รอถ่ายภาพ`);
      await markEvidence(expected(q));
      await snapEvidence(page, 'เลขคิวรังสี');
      expect(queue, 'เลขคิวต้องเป็น I00n').toMatch(/^I\d+/);
    }, { needs: ['checkin'] });
    await cleanupImg(c, page, v, [XRAY.short]);
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`IMG-006 พิมพ์ใบยินยอมก่อนถ่ายภาพ (${SYSTEM})`, { tag: '@IMG-006' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-006', 'พิมพ์ใบยินยอมก่อนถ่ายภาพ');
  const { run } = c;
  const main = page.getByRole('main');
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'IMG-006');
    await run.step('(พบเพิ่ม) สั่ง CT RQ005 — กด เพิ่มลงตะกร้า ต้องเข้าตะกร้าหรือมีข้อความแจ้ง', async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      try {
        const row = await addOrder(page, 'RQ005');
        s.note(`RQ005 เข้าตะกร้า: ${norm(await row.innerText()).slice(0, 120)} — ลบออกก่อนส่งคำสั่ง`);
        await cancelCpoeRow(page, 'RQ005').then((t) => s.note(`ลบออก: ${t}`));
      } catch (e) {
        const notice = norm((await page.locator('.ant-notification-notice, .ant-message-notice, .ant-form-item-explain-error').allInnerTexts()).join(' | '));
        await s.bug(IMG_ISSUES.ctAddSilent, `ค้น [RQ005] CT Brain without contrast study → กด เพิ่มลงตะกร้า → ไม่ยิง UpsertOpdOrder ไม่เข้าตะกร้า ข้อความแจ้ง: ${notice || 'ไม่มี'} (${(e as Error).message.split('\n')[0].slice(0, 80)})`, { target: main.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last() });
      }
    }, { needs: ['visit'] });
    await orderImg(c, page, v, [CT.code]);
    await toPerformed(c, page, v, CT.short, 'IN_PROGRESS');
    await run.step('1 เปิดรายการผู้ป่วยที่เช็คอินแล้ว', async (s) => {
      await openImgDetail(page, v!.hn, 'IN_PROGRESS', CT.short);
      const head = main.getByText('รายละเอียดรังสี').first().locator('xpath=ancestor::div[2]');
      s.note(norm(await head.innerText()).slice(0, 200));
      await markEvidence(expected(head));
      await snapEvidence(page, 'รายละเอียดรังสี CT (รอถ่ายภาพ)');
      s.provide('detail');
    }, { needs: ['checkedin'] });
    await run.step('2 พิมพ์ใบยินยอมการตรวจทางรังสี', async (s) => {
      const docs = await printDocumentMenu(page);
      s.note(`ปุ่ม พิมพ์เอกสาร (CT): ${docs.text || '(ไม่มีเมนู)'}`);
      if (/ยินยอม/.test(docs.text)) {
        await markEvidence(expected(docs.menu));
        await snapEvidence(page, 'มีหนังสือยินยอม');
        s.provide('consent');
        return;
      }
      await s.bug(IMG_ISSUES.noConsent, `CT เช็คอินแล้ว → หน้ารายละเอียดรังสี → พิมพ์เอกสาร → "${docs.text || 'ไม่มีเมนู'}" ไม่มีหนังสือยินยอม CT / MRI (ยังไม่ตั้งค่าเอกสาร CONSENT_CT_MRI)`, { target: (await docs.menu.count()) ? docs.menu : docs.button });
      await page.keyboard.press('Escape');
    }, { needs: ['detail'] });
    await run.step('3 ตรวจสอบว่าเอกสารพิมพ์ได้ และข้อมูลผู้ป่วย / รายการตรวจถูกต้อง', async (s) => {
      s.na('ทดสอบไม่ได้: ไม่มีหนังสือยินยอมให้พิมพ์');
    }, { needs: ['consent'] });
    await cleanupImg(c, page, v, [CT.short], 'reject');
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`IMG-007 ถ่ายภาพ: เริ่มถ่ายภาพ > ถ่ายภาพแล้ว > รออ่านผล (${SYSTEM})`, { tag: '@IMG-007' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-007', 'ถ่ายภาพ: เริ่มถ่ายภาพ > ถ่ายภาพแล้ว > รออ่านผล');
  const { run } = c;
  const main = page.getByRole('main');
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'IMG-007');
    await orderImg(c, page, v, [XRAY.code]);
    await toPerformed(c, page, v, XRAY.short, 'IN_PROGRESS');
    await run.step('1 กดปุ่ม เริ่มถ่ายภาพ', async (s) => {
      const r = await imgAction(page, v!.hn, 'IN_PROGRESS', XRAY.short, 'เริ่มถ่ายภาพ');
      s.note(`→ ${r.status}`);
      const row = await openImgTab(page, v!.hn, 'PERFORMING', XRAY.short, 30_000);
      expect(row, 'ต้องอยู่แท็บ กำลังถ่ายภาพ').toBeTruthy();
      await markEvidence(expected(row!), expected(main.getByRole('tab', { name: /^กำลังถ่ายภาพ/ })));
      await snapEvidence(page, 'กำลังถ่ายภาพ');
      s.provide('started');
    }, { needs: ['checkedin'] });
    await run.step('2 กดปุ่ม ถ่ายภาพแล้ว', async (s) => {
      const r = await imgAction(page, v!.hn, 'PERFORMING', XRAY.short, 'ถ่ายภาพแล้ว');
      s.note(`→ ${r.status}`);
      s.provide('done');
    }, { needs: ['started'] });
    await run.step('3 ตรวจสอบว่าสถานะเปลี่ยนเป็น รออ่านผล และรายการไปอยู่แท็บที่ถูกต้อง', async (s) => {
      const row = await openImgTab(page, v!.hn, 'PERFORMED', XRAY.short, 30_000);
      expect(row, 'ต้องอยู่แท็บ รออ่านผล').toBeTruthy();
      const text = norm(await row!.innerText());
      s.note(`แท็บ รออ่านผล: ${text.slice(0, 200)} · ตัวนับ ${JSON.stringify(await imgTabCounts(page))}`);
      await markEvidence(expected(row!), expected(main.getByRole('tab', { name: /^รออ่านผล/ })));
      await snapEvidence(page, 'รออ่านผล');
    }, { needs: ['done'] });
    await cleanupImg(c, page, v, [XRAY.short]);
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`IMG-008 รังสีแพทย์บันทึกผลอ่าน (Findings + Impression) (${SYSTEM})`, { tag: '@IMG-008' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-008', 'รังสีแพทย์บันทึกผลอ่าน (Findings + Impression)');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'IMG-008');
    await orderImg(c, page, v, [XRAY.code]);
    await toPerformed(c, page, v, XRAY.short);
    await run.step('1 คลิกชื่อรายการเพื่อเปิดรายละเอียดรังสี', async (s) => {
      await openImgDetail(page, v!.hn, 'PERFORMED', XRAY.short);
      await markEvidence(expected(reportSection(page)));
      await snapEvidence(page, 'รายละเอียดรังสี — รายงานผลตรวจทางรังสี');
      s.provide('detail');
    }, { needs: ['performed'] });
    let saved: Awaited<ReturnType<typeof saveImgResult>> | undefined;
    await run.step('2-3 กรอก Findings และ Impression → กดบันทึก และตรวจสอบว่าบันทึกสำเร็จ', async (s) => {
      saved = await saveImgResult(page, FINDINGS, IMPRESSION);
      s.note(`POST imaging-results ${saved.status} ${saved.body.slice(0, 160)}`);
      expect(saved.status, 'บันทึกผลต้องสำเร็จ').toBeLessThan(300);
      await page.reload();
      const report = reportSection(page);
      await expect(report.locator('[contenteditable]').first()).toContainText('Both lungs are clear', { timeout: 90_000 });
      const imp = await report.locator('textarea[id$="overallImpression"]').inputValue();
      s.note(`หลังโหลดหน้าใหม่: Findings ครบ · Impression "${imp}"`);
      await markEvidence(expected(report.locator('[contenteditable]').first()), expected(report.locator('textarea[id$="overallImpression"]')));
      await snapEvidence(page, 'บันทึกผลสำเร็จ (หลังโหลดใหม่)');
      const row = await openImgTab(page, v!.hn, 'REPORTED', XRAY.short, 30_000);
      s.note(`งานอยู่แท็บ ${row ? 'เสร็จสิ้น' : 'ไม่อยู่แท็บ เสร็จสิ้น'}`);
      s.provide('saved');
    }, { needs: ['detail'] });
    await run.step('4 ตรวจสอบว่าแพทย์เจ้าของไข้เห็นผลที่เมนู Imaging result', async (s) => {
      const r = await openImgResult(page, v!, XRAY.short);
      const hasFindings = r.text.includes('Both lungs are clear');
      const hasImpression = r.text.includes('No acute cardiopulmonary');
      s.note(`Imaging result: Findings ${hasFindings ? 'แสดง' : 'ไม่แสดง'} · Impression ${hasImpression ? 'แสดง' : 'ไม่แสดง'} · Result by ${resultField(r.text, 'Result by') || '-'} · Prelim by ${resultField(r.text, 'Prelim by') || '-'} · Finalized by ${resultField(r.text, 'Finalized by') || '-'}`);
      await markEvidence(expected(r.panel));
      await snapEvidence(page, 'Imaging result ของแพทย์');
      expect(hasFindings, 'แพทย์ต้องเห็น Findings').toBe(true);
      if (!hasImpression) s.note('คำถามเดิม (ยังไม่ได้ข้อสรุป): Imaging result ไม่แสดง Impression — ผู้ใช้ให้คงเป็นคำถาม ไม่เปิดการ์ด');
    }, { needs: ['saved'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ตรวจซ้ำ (ผู้ใช้สั่ง 3 ธ.ค.): ผู้ใช้สั่ง RQ005 เองแล้ว "มีขึ้นเหตุผล" — ลองใหม่ + เทียบรายการ CT อื่น ว่าเกิดเฉพาะ Item ไหม
/** ดักข้อความแจ้งที่โผล่แล้วหายเร็ว (toast / notification / alert / error ใต้ช่อง) ตั้งแต่ก่อนกด */
async function watchNotices(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __notices: string[]; __obs?: MutationObserver };
    w.__notices = [];
    w.__obs?.disconnect();
    const sel = '.ant-message-notice, .ant-notification-notice, .ant-alert, .ant-form-item-explain-error, .ant-modal, .ant-popover, [role="alert"]';
    const grab = (n: Node) => { if (!(n instanceof HTMLElement)) return; for (const el of [n, ...n.querySelectorAll<HTMLElement>(sel)]) if (el.matches(sel)) { const t = el.innerText.replace(/s+/g, ' ').trim(); if (t && !w.__notices.includes(t)) w.__notices.push(t); } };
    w.__obs = new MutationObserver((ms) => ms.forEach((m) => { m.addedNodes.forEach(grab); if (m.type === 'characterData' || m.type === 'childList') grab(m.target); }));
    w.__obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}
const readNotices = (page: Page) => page.evaluate(() => (window as unknown as { __notices: string[] }).__notices ?? []);

async function tryAddCt(page: Page, s: StepCtx, code: string, label: string): Promise<boolean> {
  const main = page.getByRole('main');
  const box = main.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
  await box.click({ timeout: 60_000 });
  await box.fill('');
  await page.keyboard.type(code, { delay: 30 });
  const option = options(page).filter({ hasText: code }).first();
  await expect(option, `ค้นหา ${code} ต้องเจอ`).toBeVisible({ timeout: 30_000 });
  const optText = norm(await option.innerText());
  await option.click();
  const add = main.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
  await expect(add).toBeEnabled({ timeout: 30_000 });
  await page.waitForTimeout(5_000);
  const labels = norm((await main.locator('.ant-form-item-label').filter({ visible: true }).allInnerTexts()).join(' | '));
  s.note(`[${label}] ตัวเลือก "${optText.slice(0, 80)}" · ช่องในฟอร์ม: ${labels.slice(0, 200) || '-'}`);
  await markEvidence(filled(box), expected(add));
  await snapEvidence(page, `${label} — ก่อนกด เพิ่มลงตะกร้า`);
  let upserted = graphqlMutation(page, 'UpsertOpdOrder', 25_000).then(() => true, () => false);
  await watchNotices(page);
  await add.click();
  await page.waitForTimeout(1_200);
  await snapEvidence(page, `${label} — 1 วินาทีหลังกด เพิ่มลงตะกร้า`);
  let ok = await upserted;
  s.note(`[${label}] ข้อความที่โผล่หลังกด (ดักทันที): ${(await readNotices(page)).join(' | ').slice(0, 300) || 'ไม่มี'}`);
  const modal = page.locator('.ant-modal:visible, .ant-popover:visible, .ant-popconfirm:visible').last();
  const notice = norm((await page.locator('.ant-notification-notice, .ant-message-notice, .ant-form-item-explain-error').filter({ visible: true }).allInnerTexts()).join(' | '));
  const modalText = (await modal.count()) ? norm(await modal.innerText()) : '';
  s.note(`[${label}] กดครั้งแรก: ${ok ? 'ยิง UpsertOpdOrder' : 'ไม่ยิง UpsertOpdOrder'} · ข้อความแจ้ง: ${notice || 'ไม่มี'} · หน้าต่าง: ${modalText.slice(0, 200) || 'ไม่มี'}`);
  if (!ok && (notice || modalText)) {
    await markEvidence(expected(modalText ? modal : page.locator('.ant-notification-notice, .ant-message-notice, .ant-form-item-explain-error').filter({ visible: true }).first()));
    await snapEvidence(page, `${label} — ข้อความหลังกด`);
  }
  if (!ok) {
    // ลองกรอกเหตุผล (ในหน้าต่างที่เด้ง หรือช่อง เหตุผล ในฟอร์ม) แล้วกดอีกครั้ง
    const scope = modalText ? modal : main;
    const reason = (modalText ? modal.locator('textarea') : main.getByPlaceholder('ระบุเหตุผล')).filter({ visible: true }).first();
    if (await reason.count()) {
      await reason.fill('E2E ทดสอบสั่ง CT');
      const confirm = modalText ? modal.getByRole('button', { name: /ยืนยัน|ตกลง|บันทึก|OK/ }).first() : add;
      await markEvidence(filled(reason), expected(confirm));
      await snapEvidence(page, `${label} — กรอกเหตุผลแล้ว`);
      upserted = graphqlMutation(page, 'UpsertOpdOrder', 25_000).then(() => true, () => false);
      await watchNotices(page);
      await confirm.click();
      await page.waitForTimeout(1_200);
      await snapEvidence(page, `${label} — 1 วินาทีหลังกด (กรอกเหตุผลแล้ว)`);
      ok = await upserted;
      s.note(`[${label}] ข้อความที่โผล่หลังกด (กรอกเหตุผลแล้ว · ดักทันที): ${(await readNotices(page)).join(' | ').slice(0, 300) || 'ไม่มี'}`);
      const notice2 = norm((await page.locator('.ant-notification-notice, .ant-message-notice, .ant-form-item-explain-error').filter({ visible: true }).allInnerTexts()).join(' | '));
      s.note(`[${label}] กรอกเหตุผลแล้วกด: ${ok ? 'ยิง UpsertOpdOrder' : 'ยังไม่ยิง'} · ข้อความแจ้ง: ${notice2 || 'ไม่มี'}`);
    } else s.note(`[${label}] ไม่มีช่องเหตุผลให้กรอก`);
  }
  const row = main.getByRole('row').filter({ hasText: `[${code}]` }).filter({ visible: true }).first();
  const inCart = await row.isVisible({ timeout: ok ? 30_000 : 3_000 }).catch(() => false);
  if (inCart) {
    await markEvidence(expected(row)).catch(() => undefined);
    await snapEvidence(page, `${label} — เข้าตะกร้า`);
    s.note(`[${label}] เข้าตะกร้า: ${norm(await row.innerText()).slice(0, 120)}`);
  } else {
    await markEvidence(expected(add));
    await snapEvidence(page, `${label} — ไม่เข้าตะกร้า`);
    s.note(`[${label}] ไม่เข้าตะกร้า`);
  }
  return inCart;
}

test(`IMG-006R สั่ง CT RQ005 ซ้ำ + เทียบรายการ CT อื่น (${SYSTEM})`, { tag: '@IMG-006R' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-006R', 'สั่ง CT RQ005 ซ้ำ + เทียบรายการ CT อื่น');
  const { run } = c;
  const main = page.getByRole('main');
  let v: NurVisit | undefined;
  const added: string[] = [];
  try {
    v = await prepare(c, page, 'IMG-006R');
    const items: [string, string][] = (process.env.IMG006R_ITEMS ?? 'RQ005,RQ006').split(',').map((k) => [k, `CT ${k}`]);
    for (const [code, label] of items) {
      await run.step(`สั่ง ${label} → กด เพิ่มลงตะกร้า`, async (s) => {
        await openEmr(page, v!);
        await rightMenu(page, 'คำสั่งการรักษา');
        if (await tryAddCt(page, s, code, label)) added.push(code);
      }, { needs: ['visit'] });
    }
    await run.step('ลบรายการที่เข้าตะกร้าออก (ไม่ส่งคำสั่ง)', async (s) => {
      for (const code of added) {
        const row = main.getByRole('row').filter({ hasText: `[${code}]` }).filter({ visible: true }).first();
        await row.locator('.anticon-delete').first().click();
        const pop = page.locator('.ant-popover:visible, .ant-popconfirm:visible, .ant-modal:visible').last();
        if (await pop.waitFor({ timeout: 5_000 }).then(() => true, () => false)) await pop.getByRole('button', { name: /ยืนยัน|ตกลง|ใช่|ลบ|OK/ }).first().click();
        const gone = await row.waitFor({ state: 'hidden', timeout: 30_000 }).then(() => true, () => false);
        s.note(`ลบ ${code} (ยังไม่ส่งคำสั่ง): ${gone ? 'ลบแล้ว' : 'ยังอยู่ในตะกร้า'}`);
      }
      if (!added.length) s.note('ไม่มีรายการในตะกร้า');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ตรวจเพิ่ม (ผู้ใช้สั่ง "ทดสอบซ้ำก่อน" 3 ธ.ค.): IMG-003 เก็บกวาดแล้วยกเลิก X-ray ใน CPOE ขึ้น "คำขอไม่ถูกต้อง" — เก็บ error จริงขณะ Visit เปิด
test(`IMG-003X แพทย์ยกเลิกรายการรังสีที่ยังไม่เช็คอินใน CPOE (${SYSTEM})`, { tag: '@IMG-003X' }, async ({ page }) => {
  const c = await startCase(page, 'IMG-003X', 'แพทย์ยกเลิกรายการรังสีที่ยังไม่เช็คอินใน CPOE');
  const { run } = c;
  const main = page.getByRole('main');
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'IMG-003X');
    await orderImg(c, page, v, [XRAY.code]);
    await run.step('1 ห้องรังสีมีงาน X-ray รอ Check-in (ยังไม่เช็คอิน)', async (s) => {
      const row = await openImgTab(page, v!.hn, 'INITIATED', XRAY.short, 60_000);
      expect(row, 'ต้องมีงานในแท็บ รอ Check-in').toBeTruthy();
      await markEvidence(expected(row!));
      await snapEvidence(page, 'งาน X-ray รอ Check-in');
      s.provide('task');
    }, { needs: ['ordered'] });
    await run.step('2 แพทย์กด ยกเลิก แถว X-ray ใน CPOE (Visit ยังเปิด) → ยกเลิกสำเร็จ งานรังสีไปแท็บ ยกเลิก', async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      const row = main.getByRole('row').filter({ hasText: `[${XRAY.code}]` }).first();
      await expect(row).toBeVisible({ timeout: 60_000 });
      await markEvidence(expected(row.locator('button[aria-label="ยกเลิก"]')));
      await snapEvidence(page, 'ก่อนกด — ยกเลิก X-ray ใน CPOE');
      const r = await cancelCpoeRow(page, XRAY.code);
      s.note(`CPOE ยกเลิก: ${r}`);
      const toast = page.locator('.ant-notification-notice, .ant-message-notice').first();
      if (await toast.isVisible().catch(() => false)) await markEvidence(expected(toast), expected(row));
      else await markEvidence(expected(row));
      await snapEvidence(page, 'หลังกดยกเลิก — CPOE');
      const where = await whereIsImgTask(page, v!.hn, XRAY.short);
      s.note(`งานรังสีอยู่แท็บ ${where.tab}`);
      if (/สำเร็จ/.test(r) && where.tab === 'ยกเลิก') return;
      await s.bug(IMG_ISSUES.cpoeCancelFail, `สั่ง X-ray (ยังไม่เช็คอิน · Visit ยังเปิด) → CPOE กด ยกเลิก → ยืนยัน → ${r} · งานรังสียังอยู่แท็บ ${where.tab}`, { target: main.getByRole('tab', { name: new RegExp(`^${where.tab === '-' ? 'รอ Check-in' : where.tab}`) }) });
    }, { needs: ['task'] });
    await cleanupImg(c, page, v, [XRAY.short]);
  } finally {
    await finishCase(page, run, c.open);
  }
});
