import type { Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, expected, markEvidence, showCompareTable, hideCompareTable, snapEvidence, clicked, filled } from '../helpers/functions/evidence';
import { capturePrintJobs, pdfPages, showPdf, hidePdf, unzipFiles } from '../helpers/functions/print-capture';
import { BizSim } from './bizsim';
import { OPD, gotoEmr, gotoLabWorklist, type PrintCapture } from './bizsim-opd';
import { expect, test } from './fixtures';
import {
  LAB_ISSUES, addLabToCart, cancelLabTask, chooseLabAppointment, finishLabTask, firstLabTaskId, labDetailStatus, labList, labRow, labRowAction, labTab,
  openLabDetail, openLeftPanel, pickLabOrder, printStickers, reportResult, resultRow, stickerFields,
} from './station-lab';
import { addOrder, norm, openEmr, openWalkIn, rightMenu, scheduleAndCheckIn, signOrdersNow, type NurVisit } from './station-nur';
import { closeRegVisit, openEditVisit, printSlipFromPanel } from './station-reg';
import { SYSTEM } from './uat-er';

// หมวด LAB (ห้อง Lab) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 2 ธ.ค. 2026 (decisions R277-6)
// ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-LAB-00x-<ลำดับ>" · Super_User = ดร. วิชัย (แพทย์สั่ง + เจ้าหน้าที่ห้อง Lab)
// ท้ายข้อ: ยกเลิกงาน Lab ที่ยังไม่เริ่ม / ลงผลงานที่เริ่มแล้วให้จบ → ปิด Visit · รันทีละข้อ เปิดจอ (ต้องใส่ --grep ทุกครั้ง):
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-LAB --headed --grep "@LAB-001" --project=chrome --no-deps --output=.cache/run-lab

const GLU = OPD.futureLab.code; // LAB0000001 Glucose (DTX)
const CBC = 'LAB0000399';
const STOOL = 'LAB0000413';

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(45 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const open = new Map<string, string>();
  return { run, authorization, print, open };
}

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

type Case = Awaited<ReturnType<typeof startCase>>;

/** ขั้นเตรียม: ผู้ป่วยใหม่ + Visit Walk-in + ลงตาราง + เช็คอิน */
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

/** ขั้นเตรียม: แพทย์สั่ง Lab (วันนี้) แล้วส่งคำสั่ง */
async function orderLabs(c: Case, page: Page, v: NurVisit | undefined, codes: string[], flag = 'ordered') {
  await c.run.step(`เตรียม: แพทย์สั่ง Lab วันนี้ (${codes.join(' + ')})`, async (s) => {
    await openEmr(page, v!);
    await rightMenu(page, 'คำสั่งการรักษา');
    const rows = [];
    for (const code of codes) rows.push(await addOrder(page, code));
    await signOrdersNow(page);
    await page.waitForTimeout(4_000);
    await markEvidence(...rows.map((r) => expected(r)));
    s.note(`ส่งคำสั่งแล้ว: ${codes.join(', ')}`);
    s.provide(flag);
  }, { pre: true, needs: ['visit'] });
}

/** ห้อง Lab: งานของ HN (รอเช็คอิน) → id */
async function findTask(c: Case, page: Page, hn: string, flag = 'task'): Promise<number> {
  let id = 0;
  await c.run.step('เตรียม: หางานที่ห้อง Lab (รอเช็คอิน)', async (s) => {
    await labList(page, hn);
    const found = await firstLabTaskId(page);
    if (!found) throw new Error(`ไม่พบงาน Lab ของ HN ${hn} ในแท็บ รอเช็คอิน`);
    id = found;
    s.note(`งาน Lab ${id}`);
    s.provide(flag);
  }, { pre: true, needs: ['ordered'] });
  return id;
}

/** เก็บกวาด: งานยังไม่เริ่ม = ยกเลิก · เริ่มแล้ว = ลงผลจนเสร็จ */
async function cleanupTask(c: Case, page: Page, v: NurVisit | undefined, ids: () => number[], results: Record<string, string> = { DTX: '95' }) {
  await c.run.step('เก็บกวาด: งาน Lab ที่ค้าง (ยกเลิก / ลงผลให้จบ) ก่อนปิด Visit', async (s) => {
    for (const id of ids()) {
      if (!id) continue;
      await page.goto(`/cortex/next/patients/${v!.hn}?actions=labTaskDetail&labTaskId=${id}&en=${v!.en}`);
      await expect(page.getByRole('main').getByText('รายละเอียด Lab Task').first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(3_000);
      const status = await labDetailStatus(page);
      if (/เสร็จสิ้น|ยกเลิก/.test(status)) {
        s.note(`งาน ${id}: ${status} อยู่แล้ว`);
        continue;
      }
      if (/รอเช็คอิน/.test(status)) {
        s.note(await cancelLabTask(page, v!.hn, v!.en, id));
        continue;
      }
      s.note(`งาน ${id} (${status}): ${await finishLabTask(page, v!.hn, id, results).catch((e: Error) => `ลงผลให้จบไม่ได้ — ${e.message.split('\n')[0].slice(0, 160)}`)}`);
    }
  }, { pre: true, needs: ['visit'] });
}

const tomorrow = () => {
  const d = new Date(Date.now() + 7 * 3_600_000 + 86_400_000);
  return { iso: d.toISOString().slice(0, 10), day: d.getUTCDate() };
};

// ─────────────────────────────────────────────────────────────────────────────
test(`LAB-001 รับรายการ Check-in เก็บ Specimen พิมพ์ Sticker และส่ง LIS (${SYSTEM})`, { tag: '@LAB-001' }, async ({ page }) => {
  const c = await startCase(page, 'LAB-001', 'รับรายการ Check-in เก็บ Specimen พิมพ์ Sticker และส่ง LIS');
  const { run } = c;
  const main = page.getByRole('main');
  let id = 0;
  try {
    const v = await prepare(c, page, 'LAB-001');
    await orderLabs(c, page, v, [GLU, CBC]);
    id = await findTask(c, page, v?.hn ?? '');
    await run.step('1 เข้า Cortex Worklist ของห้อง Lab', async (s) => {
      await labList(page, v!.hn);
      const row = labRow(page, id);
      await expect(row).toBeVisible();
      const text = norm(await row.innerText());
      s.note(`ห้องปฏิบัติการ ชั้น 6 แท็บ รอเช็คอิน: ${text.slice(0, 160)}`);
      await markEvidence(expected(row));
      await snapEvidence(page, 'Worklist ห้อง Lab');
      s.provide('list');
    }, { needs: ['task'] });
    await run.step('2 เลือกรายการผู้ป่วยแล้วกด Check-in', async (s) => {
      const slipRes = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/queues/print-slips'), { timeout: 40_000 }).catch(() => undefined);
      const res = await labRowAction(page, id, 'check-in');
      s.note(`เช็คอิน ${res} (ประเภทคิว เจาะเลือด)`);
      const slip = await slipRes;
      if (slip) {
        const files = unzipFiles(await slip.body());
        const text = files.length ? norm((await pdfPages(files[0].data)).join(' ')) : '';
        s.note(`บัตรคิว: ${text.slice(0, 160) || '(อ่านไม่ได้)'}`);
        if (files.length) {
          await clearEvidenceMarks(page);
          const overlay = await showPdf(page, files[0].data, 'บัตรคิวห้อง Lab (จาก queues/print-slips)', 1, { fit: 'height' });
          if (/null/.test(text)) await s.bug(LAB_ISSUES.queueSlipNull, `บัตรคิวห้อง Lab หลังเช็คอิน (ห้องเจาะเลือด ชั้น 1 · เจาะเลือด) ช่องเลขคิว / ข้อความหลายช่องเป็น null: ${text.slice(0, 160)}`, { target: overlay });
          else await markEvidence(expected(overlay));
          await snapEvidence(page, 'บัตรคิวห้อง Lab');
          await hidePdf(page);
        }
      } else s.note('ไม่พบการพิมพ์บัตรคิวหลังเช็คอิน');
      await labTab(page, 'รอเก็บ');
      await expect(labRow(page, id), 'หลังเช็คอินงานต้องอยู่แท็บ รอเก็บ').toBeVisible({ timeout: 30_000 });
      await markEvidence(expected(labRow(page, id)), expected(main.getByRole('tab', { name: /^รอเก็บ/ })));
      s.provide('checkin');
    }, { needs: ['list'] });
    await run.step('3 เก็บ Specimen และพิมพ์ Sticker (LN) ติด Tube', async (s) => {
      await s.point('พิมพ์ Sticker');
      const sticker = await printStickers(page, page.getByTestId(`lab-task-print-sticker-${id}`), c.print);
      s.note(`พิมพ์ ${sticker.labels.length} ป้าย (Container ${sticker.containers.join(', ')}) → ${sticker.printer.replace('http://localhost:8081', '')}`);
      const fields = sticker.labels.map(stickerFields);
      fields.forEach((f, i) => s.note(`ป้าย ${i + 1}: ${f.name} · HN ${f.hn} · LN ${f.ln} · ${f.tube} · ${f.item}`));
      const overlay = await showPdf(page, sticker.pdfs[0], 'Sticker Lab ป้ายที่ 1 (PDF จาก API พิมพ์สติกเกอร์)', 1, { fit: 'width' });
      await markEvidence(expected(overlay));
      await snapEvidence(page, 'Sticker Lab');
      await hidePdf(page);
      expect(fields.every((f) => f.hn === v!.hn && f.ln), 'ทุกป้ายต้องมี HN + LN').toBe(true);
      expect(sticker.labels.length, 'ป้ายต้องครบทุก Container').toBe(sticker.containers.length || sticker.labels.length);
      await s.point('กด เก็บแล้ว');
      await labRowAction(page, id, 'collect-specimen');
      await labTab(page, 'เก็บแล้ว');
      await expect(labRow(page, id), 'หลังเก็บงานต้องอยู่แท็บ เก็บแล้ว').toBeVisible({ timeout: 30_000 });
      await markEvidence(expected(labRow(page, id)));
      await snapEvidence(page, 'เก็บแล้ว');
      s.note('กดเก็บแล้ว → งานอยู่แท็บ เก็บแล้ว (มีปุ่ม ปฏิเสธ / รับแล้ว)');
      s.provide('collected');
    }, { needs: ['checkin'] });
    await run.step('4 กด Run Lab ส่งไปยัง LIS', async (s) => {
      const row = labRow(page, id);
      const rowText = norm(await row.innerText());
      const rowButtons = (await row.locator('button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
      await openLabDetail(page, id);
      const detailButtons = (await main.getByRole('button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
      const lisButton = [...rowButtons, ...detailButtons].find((t) => /run\s*lab|ส่ง\s*lis|lis/i.test(t));
      const lis = rowText.match(/LIS: \w+/)?.[0] ?? '';
      s.note(`ปุ่มในแถว: ${rowButtons.join(' / ')} · หน้ารายละเอียด: ${[...new Set(detailButtons)].filter((t) => !/^(BP|PR|RR|BT|SpO|Pain)/.test(t)).join(' / ')}`);
      // ผู้ใช้ยืนยัน 2 ธ.ค. 2026: ไม่จำเป็นต้องมีปุ่มส่ง ระบบซิงค์กับ LIS เอง → ไม่นับเป็นบั๊ก (R277-6)
      s.note(lisButton ? `พบปุ่ม ${lisButton}` : `ไม่มีปุ่ม Run Lab / ส่ง LIS (ไม่ต้องกด ระบบซิงค์กับ LIS เอง) · งานเป็น "${lis}"`);
    }, { needs: ['collected'] });
    await cleanupTask(c, page, v, () => [id]);
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`LAB-002 รับผล Lab กลับเข้าระบบ และ Authorize (${SYSTEM})`, { tag: '@LAB-002' }, async ({ page }) => {
  const c = await startCase(page, 'LAB-002', 'รับผล Lab กลับเข้าระบบ และ Authorize');
  const { run } = c;
  const main = page.getByRole('main');
  let id = 0;
  try {
    const v = await prepare(c, page, 'LAB-002');
    await orderLabs(c, page, v, [GLU]);
    id = await findTask(c, page, v?.hn ?? '');
    await run.step('เตรียม: ห้อง Lab เช็คอิน → เก็บ → รับ', async (s) => {
      await labRowAction(page, id, 'check-in');
      await labTab(page, 'รอเก็บ');
      await labRowAction(page, id, 'collect-specimen');
      await labTab(page, 'เก็บแล้ว');
      await labRowAction(page, id, 'receive-specimen');
      await labTab(page, 'รับแล้ว');
      await expect(labRow(page, id)).toBeVisible({ timeout: 30_000 });
      s.note('งานอยู่แท็บ รับแล้ว');
      s.provide('received');
    }, { pre: true, needs: ['task'] });
    await run.step('1 รับผลจาก LIS กลับเข้าระบบ', async (s) => {
      await openLabDetail(page, id);
      const lis = main.getByText(/NOT_REQUIRED/).first();
      await markEvidence(expected(lis));
      await snapEvidence(page, 'งาน Lab LIS NOT_REQUIRED');
      s.provide('detail');
      s.na('ทดสอบไม่ได้: งาน Lab เป็น LIS: NOT_REQUIRED (ยังไม่เชื่อม LIS) ไม่มีผลจาก LIS ส่งกลับ → ขั้นถัดไปลงผลเองที่หน้ารายละเอียดแทน');
    }, { needs: ['received'] });
    await run.step('1 (แทน) ลงผลเองที่ห้อง Lab: DTX 95 → รายงานผลบางส่วน (ผลเบื้องต้น)', async (s) => {
      const r = await reportResult(page, id, 'DTX', '95', 'บางส่วน');
      const status = await labDetailStatus(page);
      const row = norm(await resultRow(page, 'DTX').innerText());
      s.note(`POST results ${r.status} · สถานะ ${status} · แถวผล: ${row}`);
      await markEvidence(expected(resultRow(page, 'DTX')), expected(main.getByText(status, { exact: true }).first()));
      await snapEvidence(page, 'รายงานผลบางส่วน');
      s.provide('partial');
    }, { needs: ['detail'] });
    await run.step('2 ให้แพทย์ Authorize ผล (รายงานผลสมบูรณ์) จนสถานะเป็นเสร็จสิ้น', async (s) => {
      const r = await reportResult(page, id, 'DTX', undefined, 'สมบูรณ์');
      await page.reload();
      await expect(main.getByText('รายละเอียด Lab Task').first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(4_000);
      const status = await labDetailStatus(page);
      const row = norm(await resultRow(page, 'DTX').innerText());
      s.note(`POST results ${r.status} · สถานะ ${status} · แถวผล: ${row}`);
      await markEvidence(expected(resultRow(page, 'DTX')), expected(main.getByText(status, { exact: true }).first()));
      await snapEvidence(page, 'รายงานผลสมบูรณ์');
      expect(status, 'สถานะต้องเป็น เสร็จสิ้น').toBe('เสร็จสิ้น');
      expect(row, 'ต้องมีผู้ตรวจสอบผล').toMatch(/ดร\..*ดร\./);
      s.provide('authorized');
    }, { needs: ['partial'] });
    await run.step('3 ตรวจสอบว่าผลพร้อมให้แพทย์เรียกดู (ในวันเดียวกัน)', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await openLeftPanel(page, 'Lab result');
      const dtx = main.getByRole('row').filter({ hasText: 'DTX' }).filter({ visible: true }).first();
      await expect(dtx).toBeVisible({ timeout: 60_000 });
      const text = norm(await dtx.innerText());
      const list = main.getByText(/^OPD \| /).filter({ visible: true }).first().locator('xpath=..');
      s.note(`Lab result: ${text} · ${norm(await list.innerText().catch(() => ''))}`);
      await markEvidence(expected(dtx));
      await snapEvidence(page, 'แพทย์เรียกดู Lab result');
      expect(text, 'Lab result ต้องมีค่า 95').toMatch(/DTX\s+95/);
      s.note('ในวันนัดจริง: ยังไม่ได้ทดสอบ (ใช้ Visit วันนี้)');
    }, { needs: ['authorized'] });
    await cleanupTask(c, page, v, () => [id]);
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`LAB-003 นัดหมาย Lab ล่วงหน้า (เลือก Lab Room + วัน / ช่วงเวลา) (${SYSTEM})`, { tag: '@LAB-003' }, async ({ page }) => {
  const c = await startCase(page, 'LAB-003', 'นัดหมาย Lab ล่วงหน้า (เลือก Lab Room + วัน / ช่วงเวลา)');
  const { run } = c;
  const main = page.getByRole('main');
  const date = tomorrow();
  try {
    const v = await prepare(c, page, 'LAB-003');
    await run.step(`1-2 สั่ง Lab แล้วกดช่อง วันที่ต้องการผล > นัดหมาย LAB เลือก Lab Room วันที่ ${date.iso} และช่วงเวลา แล้วกดยืนยัน`, async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      await pickLabOrder(page, GLU);
      const appt = await chooseLabAppointment(page, date.day);
      s.note(`หน้าต่างนัดหมาย LAB: ${appt.dialogText.slice(0, 140)} · เลือก ${date.iso} ${appt.slot}`);
      const { row } = await addLabToCart(page, GLU);
      s.note(`ตะกร้า: ${norm(await row.innerText()).slice(0, 140)}`);
      await signOrdersNow(page);
      await page.waitForTimeout(4_000);
      await markEvidence(expected(row));
      await snapEvidence(page, 'ส่งคำสั่ง Lab ล่วงหน้า');
      run.facts.slot = appt.slot;
      s.provide('booked');
    }, { needs: ['visit'] });
    await run.step('3 ตรวจสอบรายการที่เมนูซ้าย รายการ Order ล่วงหน้า (สถานะ ผูกแล้ว / ลงนาม)', async (s) => {
      await openLeftPanel(page, 'รายการ Order ล่วงหน้า');
      const row = main.getByRole('row').filter({ hasText: /Glucose|LAB0000001/ }).filter({ visible: true }).first();
      await expect(row, 'ต้องมี Lab ใน รายการ Order ล่วงหน้า').toBeVisible({ timeout: 60_000 });
      const text = norm(await row.innerText());
      s.note(`รายการ Order ล่วงหน้า: ${text.slice(0, 200)}`);
      await markEvidence(expected(row));
      await snapEvidence(page, 'รายการ Order ล่วงหน้า');
      expect(text, 'สถานะต้องเป็น ผูกแล้ว / ลงนาม').toMatch(/ผูกแล้ว|ลงนาม/);
    }, { needs: ['booked'] });
    await run.step('4 นัดวันเดียวกันซ้ำ ระบบต้องแจ้ง พบการนัดหมายซ้ำ และให้ยืนยันก่อน', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await rightMenu(page, 'คำสั่งการรักษา');
      await pickLabOrder(page, GLU);
      const appt = await chooseLabAppointment(page, date.day, { newBooking: true, onDuplicate: 'cancel' });
      s.note(`หน้าต่างนัดหมาย LAB รอบ 2: ${appt.dialogText.slice(0, 160)}`);
      const warnings = [...appt.warnings];
      if (!appt.cancelled) {
        await s.point('กดเพิ่มลงตะกร้า (นัดวันเดียวกันซ้ำ)');
        const add = main.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
        await markEvidence(clicked(add));
        await add.click();
        const pop = page.getByRole('dialog').filter({ hasText: /นัดหมายซ้ำ|Duplicate Lab/ }).last();
        if (await pop.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
          const text = norm(await pop.innerText());
          warnings.push(`(หลังกดเพิ่มลงตะกร้า) ${text.slice(0, 200)}`);
          await markEvidence(alerted(pop.getByText(/นัดหมายซ้ำ|Duplicate Lab/).first()));
          await snapEvidence(page, 'แจ้งเตือนหลังกดเพิ่มลงตะกร้า');
          const back = pop.getByRole('button', { name: /ตรวจสอบ Order|ยกเลิก/ }).first();
          await back.click();
          await page.waitForTimeout(2_000);
        } else warnings.push('(หลังกดเพิ่มลงตะกร้า) ไม่มีหน้าต่างแจ้งเตือน');
      }
      s.note(`แจ้งเตือนที่พบ: ${warnings.join(' | ').slice(0, 400) || '-'} · ไม่สั่งซ้ำจริง (กดยกเลิก / ตรวจสอบ Order)`);
      run.facts.dupWarnings = warnings.join(' | ');
      if (!warnings.some((w) => /นัดหมายซ้ำ|มีใบนัดหมาย/.test(w)))
        await s.bug(
          { title: 'นัด Lab วันเดียวกันซ้ำ ระบบไม่แจ้ง พบการนัดหมายซ้ำ', module: 'CPOE / นัดหมาย LAB', type: 'Bug', priority: 'Medium' },
          `เลือก Lab Room วันที่ ${date.iso} ${appt.slot} ซ้ำกับนัดเดิม ไม่มีแจ้งเตือนพบการนัดหมายซ้ำ`,
        );
    }, { needs: ['booked'] });
    await run.step(`5 วันนัด (${date.iso}): ตรวจสอบว่ารายการขึ้นที่ Worklist ห้อง Lab`, async (s) => {
      await gotoLabWorklist(page);
      await labTab(page, 'นัดหมาย');
      const be = date.iso.split('-').reverse().map((x, i) => (i === 2 ? String(Number(x) + 543) : x)).join('/');
      const range = main.locator('.ant-picker-range').filter({ visible: true }).first();
      const startInput = range.locator('input').first();
      await startInput.click();
      await page.keyboard.press('Control+A');
      await page.keyboard.type(be);
      await page.keyboard.press('Enter');
      const endInput = range.locator('input').last();
      await endInput.click();
      await page.keyboard.press('Control+A');
      await page.keyboard.type(be);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(1_000);
      const hnBox = main.getByPlaceholder('ค้นหา HN').first();
      await hnBox.fill(v!.hn);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(5_000);
      await markEvidence(filled(startInput), filled(endInput), filled(hnBox));
      const row = main.locator('tr').filter({ hasText: v!.patient.familyName }).filter({ visible: true }).first();
      const found = await row.waitFor({ timeout: 40_000 }).then(() => true, () => false);
      const text = norm(await main.locator('table').filter({ visible: true }).first().innerText().catch(() => ''));
      s.note(`ห้อง Lab แท็บ นัดหมาย ช่วง ${be} ค้น HN ${v!.hn}: ${found ? 'พบ' : 'ไม่พบ'} · ${text.slice(0, 200)}`);
      if (found) await markEvidence(expected(row));
      await snapEvidence(page, 'Worklist ห้อง Lab วันนัด');
      expect(found, `แท็บ นัดหมาย วันที่ ${date.iso} ต้องมีนัดของผู้ป่วย`).toBe(true);
      s.note('ไม่ได้เช็คอินนัดล่วงหน้า (วันนัดคือพรุ่งนี้) · นัด / Order ล่วงหน้าค้างบน Prod');
    }, { needs: ['booked'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`LAB-004 Lab หลายรายการต่างห้อง: ใบนำทางแยกจุดบริการ (${SYSTEM})`, { tag: '@LAB-004' }, async ({ page }) => {
  const c = await startCase(page, 'LAB-004', 'Lab หลายรายการต่างห้อง: ใบนำทางแยกจุดบริการ');
  const { run } = c;
  const main = page.getByRole('main');
  let id = 0;
  let destinations: { serviceUnitName: string; locationName: string; orderNames: string[] }[] = [];
  try {
    const v = await prepare(c, page, 'LAB-004');
    await run.step('1 สั่ง Lab หลายรายการที่ต้องทำต่างห้อง (Chemistry / Hematology / Stool)', async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      const rows = [];
      for (const code of [GLU, CBC, STOOL]) rows.push(await addOrder(page, code));
      await signOrdersNow(page);
      await page.waitForTimeout(5_000);
      await markEvidence(...rows.map((r) => expected(r)));
      await snapEvidence(page, 'สั่ง Lab 3 รายการ');
      const res = await page.request.get(`/cortex-api/visits/${v!.vn}/visit-slip/destinations`, { headers: { authorization: c.authorization() } });
      destinations = (await res.json()) as typeof destinations;
      s.note(`ปลายทาง (visit-slip/destinations): ${destinations.map((d) => `${d.serviceUnitName} / ${d.locationName} [${d.orderNames.join(', ')}]`).join(' | ')}`);
      s.provide('ordered');
    }, { needs: ['visit'] });
    await run.step('2 พิมพ์ใบนำทาง', async (s) => {
      await openEditVisit(page, v!.hn, v!.vn);
      const slip = await printSlipFromPanel(page, c.print);
      if (slip.problem) throw new Error(slip.problem);
      s.note(`ใบที่ได้: ${slip.docs.map((d) => `${d.kind} (${d.text.slice(0, 120)})`).join(' | ')}`);
      run.facts.slipText = slip.docs.map((d) => d.text).join(' || ');
      const doc = slip.docs.find((d) => d.kind === 'ใบนำทาง') ?? slip.docs[0];
      const overlay = await showPdf(page, doc.pdf, 'ใบนำทาง (หน้าแก้ไข Visit)', 1, { fit: 'height' });
      await markEvidence(expected(overlay));
      await snapEvidence(page, 'ใบนำทาง');
      await hidePdf(page);
      s.provide('slip');
    }, { needs: ['ordered'] });
    await run.step('3 ตรวจสอบว่าใบนำทางแยกจุดบริการถูกต้องตามห้องของแต่ละรายการ', async (s) => {
      const labDest = destinations.filter((d) => /เจาะเลือด|ปฏิบัติการ|Lab|LAB/.test(`${d.serviceUnitName}${d.locationName}`));
      const slipText = run.facts.slipText ?? '';
      const rows = labDest.map((d) => ({ label: `${d.serviceUnitName} / ${d.locationName}`, values: [d.orderNames.join(', '), slipText.includes(d.locationName) ? 'มีในใบ' : 'ไม่มีในใบ'], same: slipText.includes(d.locationName) }));
      const table = await showCompareTable(page, 'จุดบริการ Lab ของ Visit นี้ (API visit-slip/destinations เทียบใบนำทาง)', ['จุดบริการ', 'รายการ Lab', 'ใบนำทาง'], rows, { side: 'bottom' });
      await markEvidence(expected(table));
      await snapEvidence(page, 'จุดบริการของ Lab');
      // ผู้ใช้ 2 ธ.ค. 2026: จุดบริการของ Lab ขึ้นกับ Config ไม่ใช่บั๊ก · 1 Task หลาย Container เป็นปกติ (SBH-4622 Canceled · R277-6)
      s.note(`Lab ${labDest.length} จุดบริการตาม Config: ${labDest.map((d) => `${d.serviceUnitName} / ${d.locationName}`).join(' | ')}`);
      await hideCompareTable(page);
    }, { needs: ['slip'] });
    await run.step('4 ตรวจสอบว่ารายการเข้า Worklist ของแต่ละห้องถูกต้อง', async (s) => {
      await labList(page, v!.hn);
      id = (await firstLabTaskId(page)) ?? 0;
      expect(id, 'ห้องปฏิบัติการ ชั้น 6 ต้องมีงาน Lab').toBeGreaterThan(0);
      const row = labRow(page, id);
      const text = norm(await row.innerText());
      const count = await main.locator('[data-testid^="lab-task-toggle-"]').count();
      s.note(`ห้องปฏิบัติการ ชั้น 6: ${count} งาน · ${text.slice(0, 200)}`);
      await markEvidence(expected(row));
      await snapEvidence(page, 'Worklist ห้องปฏิบัติการ ชั้น 6');
      s.note('Lab 3 รายการรวมเป็นงานเดียว (1 LN · 3 Container) ที่ห้องปฏิบัติการ ชั้น 6 · ห้อง Lab อื่นที่เลือกได้มีแค่ ห้องพยาธิวิทยาฯ (mock)');
    }, { needs: ['ordered'] });
    await cleanupTask(c, page, v, () => [id]);
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`LAB-005 พิมพ์ป้ายติด Specimen ซ้ำ (${SYSTEM})`, { tag: '@LAB-005' }, async ({ page }) => {
  const c = await startCase(page, 'LAB-005', 'พิมพ์ป้ายติด Specimen ซ้ำ');
  const { run } = c;
  let id = 0;
  let first: Awaited<ReturnType<typeof printStickers>> | undefined;
  let again: Awaited<ReturnType<typeof printStickers>> | undefined;
  try {
    const v = await prepare(c, page, 'LAB-005');
    await orderLabs(c, page, v, [GLU, CBC]);
    id = await findTask(c, page, v?.hn ?? '');
    await run.step('เตรียม: เช็คอิน + พิมพ์ป้ายครั้งแรก', async (s) => {
      await labRowAction(page, id, 'check-in');
      await labTab(page, 'รอเก็บ');
      first = await printStickers(page, page.getByTestId(`lab-task-print-sticker-${id}`), c.print);
      s.note(`ครั้งแรก ${first.labels.length} ป้าย: ${first.labels.map((l) => stickerFields(l).item).join(' / ')}`);
      s.provide('first');
    }, { pre: true, needs: ['task'] });
    await run.step('1 เปิดรายการผู้ป่วยที่ Worklist ห้อง Lab ที่ Check-in แล้ว', async (s) => {
      await labList(page, v!.hn, 'รอเก็บ');
      await expect(labRow(page, id)).toBeVisible({ timeout: 30_000 });
      await markEvidence(expected(labRow(page, id)));
      await snapEvidence(page, 'งานที่เช็คอินแล้ว');
      s.note(norm(await labRow(page, id).innerText()).slice(0, 160));
    }, { needs: ['first'] });
    await run.step('2 สั่งพิมพ์ป้ายติด Specimen (Sticker LN) ซ้ำ', async (s) => {
      await s.point('พิมพ์ซ้ำจากแถวงาน');
      again = await printStickers(page, page.getByTestId(`lab-task-print-sticker-${id}`), c.print);
      s.note(`พิมพ์ซ้ำจากแถวงาน ${again.labels.length} ป้าย → ${again.printer.replace('http://localhost:8081', '')}`);
      await s.point('พิมพ์ซ้ำทีละ Container (หน้ารายละเอียด)');
      await openLabDetail(page, id);
      const one = page.getByRole('main').locator('tr').filter({ hasText: /^\s*\d{11}/ }).getByRole('button', { name: 'พิมพ์สติกเกอร์' }).first();
      if (await one.isVisible().catch(() => false)) {
        const single = await printStickers(page, one, c.print);
        s.note(`หน้ารายละเอียด ปุ่มต่อ Container: ${single.labels.length} ป้าย (${single.labels.map((l) => stickerFields(l).item).join(' / ')})`);
      } else s.note('หน้ารายละเอียดไม่พบปุ่มพิมพ์สติกเกอร์ต่อ Container');
      s.provide('again');
    }, { needs: ['first'] });
    await run.step('3 ตรวจสอบว่าข้อมูลบนป้ายตรงกับครั้งแรก (ชื่อ / HN / LN / รายการ Lab)', async (s) => {
      const a = first!.labels.map(stickerFields);
      const b = again!.labels.map(stickerFields);
      const rows = a.flatMap((f, i) => (['name', 'hn', 'ln', 'tube', 'item'] as const).map((k) => ({ label: `ป้าย ${i + 1} ${k}`, values: [f[k], b[i]?.[k] ?? '(ไม่มี)'], same: f[k] === b[i]?.[k] })));
      const table = await showCompareTable(page, 'ป้าย Specimen ครั้งแรก เทียบ พิมพ์ซ้ำ (ข้อความจาก PDF)', ['ช่อง', 'ครั้งแรก', 'พิมพ์ซ้ำ'], rows, { side: 'left', width: '900px' });
      await markEvidence(expected(table));
      await snapEvidence(page, 'เทียบป้ายครั้งแรก / พิมพ์ซ้ำ');
      const diff = rows.filter((r) => !r.same);
      s.note(diff.length ? `ไม่ตรง: ${diff.map((r) => `${r.label} ${r.values.join(' → ')}`).join(' · ')}` : `ตรงกันทุกช่อง ${a.length} ป้าย (ชื่อ · HN · LN ${a[0]?.ln} · ชนิดหลอด · รายการ Lab)`);
      expect(diff.length, 'ข้อมูลบนป้ายต้องตรงกับครั้งแรก').toBe(0);
      expect(b.length, 'จำนวนป้ายต้องเท่าเดิม').toBe(a.length);
      await hideCompareTable(page);
    }, { needs: ['again'] });
    await cleanupTask(c, page, v, () => [id]);
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`LAB-006 ดู / เปรียบเทียบผล Lab ย้อนหลัง (${SYSTEM})`, { tag: '@LAB-006' }, async ({ page }) => {
  const c = await startCase(page, 'LAB-006', 'ดู / เปรียบเทียบผล Lab ย้อนหลัง');
  const { run } = c;
  const main = page.getByRole('main');
  const ids: number[] = [];
  try {
    const v = await prepare(c, page, 'LAB-006');
    await orderLabs(c, page, v, [GLU]);
    await run.step('เตรียม: ผล Glucose ครั้งที่ 1 (DTX 95) จนเสร็จสิ้น', async (s) => {
      await labList(page, v!.hn);
      ids.push((await firstLabTaskId(page)) ?? 0);
      s.note(await finishLabTask(page, v!.hn, ids[0], { DTX: '95' }));
      s.provide('r1');
    }, { pre: true, needs: ['ordered'] });
    await run.step('เตรียม: สั่ง Glucose ซ้ำ (Lab Alert Duplicate → ใส่เหตุผล) แล้วลงผลครั้งที่ 2 (DTX 110)', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await rightMenu(page, 'คำสั่งการรักษา');
      await pickLabOrder(page, GLU);
      const { duplicate } = await addLabToCart(page, GLU, 'ทดสอบเปรียบเทียบผล Lab (E2E)');
      s.note(duplicate ? 'มี Lab Alert "Duplicate Lab" ให้ใส่เหตุผลก่อนสั่ง' : 'ไม่มี Lab Alert');
      await signOrdersNow(page);
      await page.waitForTimeout(5_000);
      await labList(page, v!.hn);
      ids.push((await firstLabTaskId(page)) ?? 0);
      s.note(await finishLabTask(page, v!.hn, ids[1], { DTX: '110' }));
      const row = resultRow(page, 'DTX');
      const text = norm(await row.innerText());
      s.note(`ผลครั้งที่ 2: ${text}`);
      run.facts.flagRow = text;
      s.provide('r2');
    }, { pre: true, needs: ['r1'] });
    await run.step('(พบเพิ่ม) Flag ของผลที่เกินค่าอ้างอิง (DTX 110 · ค่าอ้างอิง 70-99)', async (s) => {
      const row = resultRow(page, 'DTX');
      const text = run.facts.flagRow ?? '';
      const flag = text.match(/70-99\s+(\S+)/)?.[1] ?? '';
      if (!/^(H|High|สูง|↑)/i.test(flag)) await s.bug(LAB_ISSUES.flagMissing, `ลงผล DTX 110 (ค่าอ้างอิง 70-99) กดรายงานผลสมบูรณ์แล้ว Flag เป็น "${flag || '-'}" ไม่ขึ้น H`, { target: row });
      else s.note(`Flag = ${flag}`);
    }, { pre: true, needs: ['r2'] });
    await run.step('1 เลือกดูเมนู Lab Result ที่ Side bar ทางซ้ายมือ', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await openLeftPanel(page, 'Lab result');
      const items = main.getByText(/^OPD \| E\d+/).filter({ visible: true });
      await expect(items.first()).toBeVisible({ timeout: 60_000 });
      s.note(`รายการผล: ${await items.count()} รายการ (${norm((await items.allInnerTexts()).join(' / '))})`);
      await markEvidence(expected(main.getByText('แบบรายการ').first()), ...(await items.all()).slice(0, 3).map((l) => expected(l)));
      await snapEvidence(page, 'Lab result แบบรายการ');
      s.provide('panel');
    }, { needs: ['r2'] });
    await run.step('2 ใช้ Filter เลือกช่วงวันที่ / รายการ Lab', async (s) => {
      const start = main.getByPlaceholder('วันที่เริ่ม').filter({ visible: true }).first();
      if (await start.isVisible().catch(() => false)) {
        await start.click();
        await page.keyboard.type(new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10).split('-').reverse().join('/'));
        await page.keyboard.press('Enter');
        await page.waitForTimeout(2_000);
        await markEvidence(filled(start));
        s.note(`กรองวันที่เริ่ม = วันนี้`);
      } else s.note('ไม่พบช่องวันที่เริ่มในแบบรายการ');
      const search = main.getByText('Search lab', { exact: true }).filter({ visible: true }).first();
      if (await search.isVisible().catch(() => false)) {
        await search.click();
        await page.keyboard.type('Glucose', { delay: 30 });
        await page.waitForTimeout(3_000);
        const opt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
        if (await opt.isVisible().catch(() => false)) {
          s.note(`Search lab: ${norm(await opt.innerText())}`);
          await opt.click();
        } else s.note('Search lab: ไม่มีตัวเลือกให้เลือก');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(3_000);
        await markEvidence(filled(search));
      }
      const items = main.getByText(/^OPD \| E\d+/).filter({ visible: true });
      s.note(`หลังกรอง: ${await items.count()} รายการ`);
      await markEvidence(...(await items.all()).slice(0, 3).map((l) => expected(l)));
      await snapEvidence(page, 'Lab result หลังกรอง');
      expect(await items.count(), 'หลังกรองต้องเห็นผล Glucose').toBeGreaterThan(0);
    }, { needs: ['panel'] });
    await run.step('3 กดเปรียบเทียบผล และตรวจสอบว่าค่าแต่ละครั้งแสดงถูกต้องตามลำดับวันที่', async (s) => {
      await main.getByText('แบบเปรียบเทียบ', { exact: true }).filter({ visible: true }).first().click();
      await page.waitForTimeout(3_000);
      const pick = main.getByRole('button', { name: 'รายการเปรียบเทียบ' }).filter({ visible: true }).first();
      await pick.click();
      const box = page.getByPlaceholder('ค้นหารหัสหรือชื่อ Product/Parameter');
      await box.fill('DTX');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(3_500);
      const param = page.getByText('Glucose (POCT) (00047)').first();
      await markEvidence(clicked(pick), filled(box), clicked(param));
      await snapEvidence(page, 'ก่อนกด — เลือกพารามิเตอร์ DTX');
      await param.click();
      await page.waitForTimeout(1_500);
      await page.mouse.click(700, 800);
      await page.waitForTimeout(4_000);
      const table = main.locator('table').filter({ hasText: 'Ref Range' }).filter({ visible: true }).first();
      await expect(table, 'ต้องมีตารางเปรียบเทียบ').toBeVisible({ timeout: 30_000 });
      const text = norm(await table.innerText());
      s.note(`ตารางเปรียบเทียบ: ${text}`);
      const times = [...text.matchAll(/(\d\d\/\d\d\/\d{4})\s+(\d\d:\d\d)/g)].map((m) => `${m[1]} ${m[2]}`);
      const values = text.match(/\(mg\/dL\)\s+(\S+)\s+(\d+)\s+(\d+)/);
      await markEvidence(expected(table));
      await snapEvidence(page, 'แบบเปรียบเทียบ');
      s.note(`คอลัมน์เวลา: ${times.join(' | ')} · ค่า: ${values ? `${values[2]} | ${values[3]}` : '(อ่านไม่ได้)'} · Ref Range: ${values?.[1] ?? '?'}`);
      expect(values?.[2], 'คอลัมน์แรก (ล่าสุด) ต้องเป็น 110').toBe('110');
      expect(values?.[3], 'คอลัมน์ถัดไป (ก่อนหน้า) ต้องเป็น 95').toBe('95');
      expect(times[0] >= times[1], 'เวลาต้องเรียงใหม่ → เก่า').toBe(true);
      if (values?.[1] === '-') await s.bug(LAB_ISSUES.compareRefRange, 'แบบเปรียบเทียบ DTX: คอลัมน์ Ref Range = "-" ทั้งที่หน้ารายละเอียด / แบบรายการแสดงค่าอ้างอิง 70-99', { target: table });
    }, { needs: ['panel'] });
    await cleanupTask(c, page, v, () => ids);
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`LAB-007 ดูผล Lab พยาธิวิทยา (Patho) (${SYSTEM})`, { tag: '@LAB-007' }, async ({ page }) => {
  const c = await startCase(page, 'LAB-007', 'ดูผล Lab พยาธิวิทยา (Patho)');
  const { run } = c;
  const main = page.getByRole('main');
  try {
    const v = await prepare(c, page, 'LAB-007');
    await run.step('1 เลือกดูเมนู ประวัติ Patho ที่ Side bar ทางซ้ายมือ', async (s) => {
      await openEmr(page, v!);
      await openLeftPanel(page, 'ประวัติ Patho');
      const empty = main.getByText(/No data|ไม่มีข้อมูล/).filter({ visible: true }).first();
      const head = main.getByText(/^Pathology: /).filter({ visible: true }).first();
      s.note(`ประวัติ Patho: ${norm(await main.getByText(/^Pathology: |No data|Select an item/).filter({ visible: true }).allInnerTexts().then((t) => t.join(' · ')))}`);
      await markEvidence(expected(head.or(empty).first()));
      await snapEvidence(page, 'ประวัติ Patho');
      s.provide('menu');
    }, { needs: ['visit'] });
    await run.step('2 เลือกดูชุดข้อมูลที่ต้องการ', async (s) => {
      await s.point('สั่ง Patho เพื่อสร้างผล');
      await rightMenu(page, 'สั่ง Patho');
      await page.waitForTimeout(4_000);
      const label = main.getByText('หมวดหมู่', { exact: true }).filter({ visible: true }).last();
      const select = label.locator('xpath=ancestor::div[contains(@class,"ant-form-item")][1]').locator('.ant-select').first();
      await select.click();
      await page.waitForTimeout(2_500);
      const dropdown = page.locator('.ant-select-dropdown:visible').last();
      const text = norm(await dropdown.innerText().catch(() => ''));
      s.note(`สั่ง Patho › หมวดหมู่: ${text || '(ไม่มีรายการ)'}`);
      if (!(await dropdown.locator('.ant-select-item-option').count())) {
        await s.bug(LAB_ISSUES.pathoNoCategory, `หน้าต่าง สั่ง Patho ช่องหมวดหมู่ (บังคับ) = "${text || 'ไม่มีข้อมูล'}" สั่ง Patho ไม่ได้ · ประวัติ Patho ของผู้ป่วย = No data จึงไม่มีชุดข้อมูลให้เลือก`, { target: dropdown });
        await page.keyboard.press('Escape');
        return;
      }
      await page.keyboard.press('Escape');
      s.note('มีหมวดหมู่ให้สั่ง Patho — ยังไม่ได้สั่ง (ต้องถามผู้ใช้ก่อนสร้างผล Patho บน Prod)');
    }, { needs: ['menu'] });
    await run.step('3 ตรวจสอบว่าผล Patho แสดงครบและตรงกับห้อง Lab', async (s) => {
      s.block('ทดสอบไม่ได้: ไม่มีผล Patho (สั่ง Patho ไม่ได้ / ประวัติ Patho No data)');
    }, { needs: ['menu'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});
