import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dashboardCard, dismissToast, expectOk, fetchBoard, gotoErDashboard, showDashboardCard, trackOpenedErVisits, waitForApi, type ErBoardEncounter, type ErVisit } from '../../../helpers/functions/er';
import { erListCell, erListRow, erListTab, filterErListByHn, hnSearchBox, openErPatientListFromMenu } from '../../../helpers/functions/er-list';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriageLevel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { fetchTvBoard, openTvWindow, tvActiveArea, tvActiveNumber, tvLatestTag } from '../../../helpers/functions/er-tv-queue';
import { alerted, checkStep, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { readPdfLayout } from '../../../helpers/functions/pdf-barcode';
import { captureGeneratedDocs, capturePrintJobs, hidePdf, pdfLineAt, showPdf } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';

// SBH-4252 [ER][Queue] ปรับ Prefix Queue — AC 1.1: เลขคิว ER = "E" + เลข 3 หลัก (PR cortex-api #3330 "issue ER queue numbers as a daily E001 sequence")
// ชุด EXE SBH-4274 → HPY SBH-4277 (TC-001–004 = SBH-4279–4282 · ผู้ป่วย A รายเดียว) · EDG SBH-4278 (TC-005 = SBH-4283 · ผู้ป่วย A + B)
// 1 เทส = 1 flow (R9) · คลิป 1 ไฟล์ต่อ 1 TC (R61) · TC-004 มี 2 หน้าต่าง → clip-TC-004.webm (เจ้าหน้าที่) + clip-TC-004-tv.webm (จอ TV)
// ก่อนรัน (dev-x 20 พ.ย. 2026 · index-BTZm3mSf.js): บอร์ดมีผู้ป่วย 9 ราย เลขคิว M0xxxx ทุกราย (เปิด Visit ก่อนการ์ดขึ้น Ready for Testing)
//   · การ์ดบอร์ด ER (รุ่นนี้) ไม่แสดงเลขคิว — TC-001 เก็บหลักฐานการ์ดจริง + เลขคิวจาก API บอร์ด (queueExam.qDisplay) ไว้ให้ผู้ใช้ตัดสิน
// บัญชี: Super_User (R6 · TC ระบุ user พยาบาล ER) · ผู้ป่วย AUTO ใหม่ 2 ราย (R10) → ท้ายเทสจบคิวที่เรียก + ปิด Visit ที่การเงิน (afterEach · SBH4252_KEEP=1 = ไม่ปิด)
// รัน (dev-x): npx playwright test --headed --grep @SBH-4252
//   DNS เครื่องหลุด / chunk จาก cache พัง (20 พ.ย.): NO_ASSET_CACHE=1 npx playwright test -c playwright.dnsfix.config.ts --headed --grep @SBH-4252
// SBH Prod (ผู้ใช้สั่ง 21 พ.ย. 2026 "ทดสอบบน Prod และลงผล + ปรับสถานะ · สร้างคนไข้ตามที่ต้องใช้งานได้เลย"):
//   npm run card:prod -- --headed --grep "@SBH-4252( |$)"  — ผู้ป่วย AUTO 2 ราย · เรียกคิวขึ้นจอ TV จริงแล้วจบคิว · ปิด Visit ท้ายเทส
//   บอร์ด / รายการ Prod มีผู้ป่วยจริง (แนว R248): ช่วงลงทะเบียน / เปิดรายการก่อนกรอง HN / ดูบอร์ด อยู่ในคลิป `private-*` (ห้ามแนบ) ·
//   TC-001 แนบภาพครอปเฉพาะการ์ดผู้ป่วย A (`crop TC-001 …`) แทนภาพเต็มจอ · ภาพ "ผ่าน / Error" อัตโนมัติของขั้นบอร์ดย้ายไป not-attached ·
//   TC-005 ไม่ล้างตัวกรอง (เทียบจากภาพทีละราย + ตาราง)

const ISSUE = { '001': 'SBH-4279', '002': 'SBH-4280', '003': 'SBH-4281', '004': 'SBH-4282', '005': 'SBH-4283' } as const;
type TcNo = keyof typeof ISSUE;
const TC = (n: TcNo) => `TC-${n} (${ISSUE[n]})`;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
/** รูปแบบเลขคิวตาม AC 1.1 */
const FORMAT = /^E\d{3}$/;
const FORMAT_TEXT = '"E" + เลข 3 หลัก';
const fmtOk = (q: string | undefined | null) => !!q && FORMAT.test(q);

type BoardRow = ErBoardEncounter & { queueExam?: { qDisplay?: string } | null };
type Patient = { key: 'A' | 'B'; visit?: ErVisit; queue?: string; name?: string };

const main = (page: Page) => page.getByRole('main');
const printQueueButton = (page: Page) => main(page).getByRole('button', { name: 'printer พิมพ์บัตรคิว', exact: true });
const failures = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values.at(-1)} (Expected ${r.values[0]})`);
/** เปิดบอร์ด ER — dev-x deploy คาบรัน (20 พ.ย. 2026 รอบ 1 ได้ 502 Bad Gateway ที่ต้น TC-005) → ลองใหม่ได้ถึง 3 นาที */
const openBoard = async (page: Page) => {
  await expect(async () => {
    await gotoErDashboard(page);
  }, 'เปิดบอร์ด ER (ลองใหม่เมื่อระบบตอบ 5xx)').toPass({ timeout: 180_000, intervals: [10_000] });
};

const IS_PROD = SYSTEM === 'sbh-prod';
/** ภาพครอปรอบ element (กรอบแดงที่วาดไว้ติดมาด้วย) ลงโฟลเดอร์ evidence — ใช้บน Prod แทนภาพเต็มจอที่มีผู้ป่วยจริง */
const cropShot = async (page: Page, target: Locator, name: string, pad = { x: 16, top: 16, bottom: 44 }) => {
  const box = await target.boundingBox();
  if (!box) throw new Error(`ครอปภาพ ${name} ไม่ได้ — หา element ไม่เจอ`);
  const vp = page.viewportSize() ?? { width: 1920, height: 1080 };
  const x = Math.max(0, box.x - pad.x);
  const y = Math.max(0, box.y - pad.top);
  const clip = { x, y, width: Math.min(vp.width - x, box.width + pad.x * 2), height: Math.min(vp.height - y, box.height + pad.top + pad.bottom) };
  const dir = test.info().outputPath('evidence');
  fs.mkdirSync(dir, { recursive: true });
  const body = await page.screenshot({ clip });
  fs.writeFileSync(path.join(dir, `crop ${name}.png`), body);
  await test.info().attach(`crop ${name}`, { body, contentType: 'image/png' });
};

test.describe(`SBH-4252 [ER][Queue] เลขคิว ER = E + เลข 3 หลัก (${SYSTEM})`, () => {
  test.skip(SYSTEM !== 'dev-x' && !IS_PROD, 'รันได้เฉพาะ Dev-X และ SBH Prod (อนุญาตรายการ์ด R40)');
  let opened: Map<string, ErVisit>;
  test.beforeEach(({ page }) => {
    opened = trackOpenedErVisits(page);
  });
  test.afterEach(async ({ page }) => {
    await startClip(page, 'after'); // คลิป TC สุดท้ายไม่ติดขั้นปิด Visit ที่การเงิน
    await hideCompareTable(page).catch(() => undefined);
    await hidePdf(page).catch(() => undefined);
    for (const visit of opened.values()) {
      if (process.env.SBH4252_KEEP) {
        console.log(`    หลังเทส: เก็บ Visit ไว้ (SBH4252_KEEP) — HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
        continue;
      }
      const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
        (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
      );
      test.info().annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
      console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
    }
  });

  test(
    'TC-001…005: ผู้ป่วย AUTO 2 ราย — เลขคิว ER เป็น E + เลข 3 หลัก บนบอร์ด / รายการ / บัตรคิว / จอ TV และรายถัดไปไม่ซ้ำ (Super_User)',
    { tag: ['@SBH-4252', ...Object.values(ISSUE).map((id) => `@${id}`)], annotation: ['SBH-4252', ...Object.values(ISSUE)].map(linear) },
    async ({ page, browser }) => {
      test.setTimeout(20 * 60_000);
      const staff = makeRunner(page);
      const { note, soft } = staff;
      const authorization = trackAuthorization(page);
      const docs = captureGeneratedDocs(page);
      const printer = await capturePrintJobs(page); // ไม่มี print agent ในเครื่องเทส → ตอบ 200 แทน
      const A: Patient = { key: 'A' };
      const B: Patient = { key: 'B' };
      /** เลขคิวที่เห็นในแต่ละจุด (ไว้เทียบข้าม TC) */
      const seen: { list?: string; card?: string; tv?: string } = {};
      let called = false;

      /** เปิด Visit ER ให้ผู้ป่วย AUTO ใหม่ แล้วอ่านเลขคิวจาก API บอร์ด (queueExam ได้ตั้งแต่เปิด Visit) */
      const register = async (p: Patient, step: string) => {
        await checkStep(page, step, async () => {
          if (!page.url().includes('/er/dashboard')) await openBoard(page);
          p.visit = await registerAndOpenErVisit(page, newTestPatient(`Qe4252${p.key}`));
          await expect(main(page).getByRole('heading', { name: 'คัดกรอง ER', exact: true }), 'หลังเปิด Visit ต้องอยู่หน้าคัดกรอง ER').toBeVisible({ timeout: 60_000 });
          await dismissToast(page, 'สร้าง Visit สำเร็จ');
          await markEvidence(expected(main(page).getByText(`HN ${p.visit.hn}`, { exact: true }).filter({ visible: true }).first(), `ผู้ป่วย ${p.key} เปิด Visit ER แล้ว`));
        });
        const board = (await fetchBoard(page, authorization)) as BoardRow[];
        const enc = board.find((e) => e.en === p.visit!.en);
        p.queue = enc?.queueExam?.qDisplay ?? '';
        p.name = [enc?.patient?.firstName, enc?.patient?.familyName].filter(Boolean).join(' ');
        note(`ผู้ป่วย ${p.key}`, `${p.name} · HN ${p.visit!.hn} · ${p.visit!.vn} · ${p.visit!.en} · เลขคิว (API บอร์ด queueExam.qDisplay) ${p.queue || '(ว่าง)'}`);
        if (!p.queue) throw new Error(`ผู้ป่วย ${p.key} (${p.visit!.en}) ยังไม่มีเลขคิว (queueExam ว่าง)`);
      };

      /** แถวผู้ป่วยในมุมมองรายการ แท็บ "ผู้ป่วยปัจจุบันใน ER" (กรองด้วย HN) */
      const rowOf = async (p: Patient) => {
        await expect(erListTab(page, 'current'), 'แท็บ "ผู้ป่วยปัจจุบันใน ER" ต้องถูกเลือก').toHaveAttribute('aria-selected', 'true');
        await filterErListByHn(page, p.visit!.hn);
        const row = erListRow(page, p.visit!.en);
        await expect(row, `ต้องเห็นแถวของผู้ป่วย ${p.key} ในแท็บผู้ป่วยปัจจุบันใน ER`).toBeVisible({ timeout: 60_000 });
        return row;
      };
      const openList = async () => {
        await openErPatientListFromMenu(page);
        const tab = erListTab(page, 'current');
        await tab.click();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        return tab;
      };
      /**
       * เปิดรายการแล้วเริ่มคลิปของ TC — Prod: ช่วงก่อนกรอง HN (เห็นผู้ป่วยจริงทั้งแท็บ) อยู่ในคลิป private-* แล้วเริ่มคลิป TC หลังกรองเหลือผู้ป่วย AUTO
       */
      const openListFor = async (p: Patient, clip: string) => {
        await startClip(page, IS_PROD ? `private-${clip}` : clip);
        const tab = await openList();
        if (IS_PROD) {
          await rowOf(p);
          await startClip(page, clip);
        } else {
          await hnSearchBox(page).clear();
        }
        return tab;
      };
      /** ช่องคิวของแถว → ข้อความบนปุ่ม + aria-label ของปุ่มเรียกคิว */
      const readQueueCell = async (row: Locator) => {
        const cell = await erListCell(page, row, 'คิว');
        const button = cell.getByRole('button', { name: /^เรียกคิว / });
        const label = (await button.getAttribute('aria-label').catch(() => null)) ?? '';
        const text = ((await cell.innerText()).replace(/\s+/g, ' ').trim());
        return { cell, button, text, labelQueue: label.replace(/^เรียกคิว /, '') };
      };

      // ───────── TC-001 บอร์ด ─────────
      await openBoard(page);
      await restartVideo(page);
      // Prod: หน้าแรกของการลงทะเบียนเปิดจากบอร์ด (มีผู้ป่วยจริง) → คลิปลงทะเบียนเป็น private แล้วเริ่มคลิป TC-001 เมื่ออยู่หน้า Visit ของผู้ป่วย A
      await startClip(page, IS_PROD ? 'private-TC-001-reg' : 'TC-001');
      await register(A, `${TC('001')} ขั้น 1 ลงทะเบียนผู้ป่วย ER รายใหม่ (A) > เปิด Visit`);
      if (IS_PROD) await startClip(page, 'TC-001');
      await soft(`${TC('001')} ขั้น 2 มุมมองบอร์ด — เลขคิวบนการ์ดผู้ป่วย A เป็น ${FORMAT_TEXT}`, async () => {
        if (IS_PROD) await startClip(page, 'private-TC-001-board');
        await openBoard(page);
        await showDashboardCard(page, A.visit!.hn);
        const card = dashboardCard(page, A.visit!.hn);
        await expect(card).toBeVisible();
        const text = (await card.innerText()).replace(/\s+/g, ' ').trim();
        const onCard = text.match(/\bE\d+\b/)?.[0] ?? (text.includes(A.queue!) ? A.queue! : '');
        seen.card = onCard;
        note(`${TC('001')} ข้อความบนการ์ดบอร์ด`, text);
        const rows: CompareRow[] = [
          { label: 'เลขคิวบนการ์ดบอร์ด', values: [FORMAT_TEXT, onCard || '(การ์ดไม่แสดงเลขคิว)'], same: fmtOk(onCard) },
          { label: 'เลขคิวของ Encounter (API บอร์ด)', values: [FORMAT_TEXT, A.queue!], same: fmtOk(A.queue) },
          { label: 'เติม 0 ด้านหน้า (< 100)', values: ['เช่น E001 / E012', A.queue!], same: fmtOk(A.queue) },
        ];
        await showCompareTable(page, `${ISSUE['001']} เลขคิวผู้ป่วย A บนบอร์ด`, ['Expected', 'บอร์ด / API'], rows, { side: 'right' });
        await markEvidence(onCard ? expected(card.getByText(onCard, { exact: true }).first(), `คิว ${onCard}`) : expected(card, `การ์ดผู้ป่วย A (คิวใน API = ${A.queue})`));
        if (IS_PROD) {
          // ภาพเต็มจอมีการ์ดผู้ป่วยจริง → แนบเฉพาะภาพครอปการ์ดผู้ป่วย A (ตารางเทียบดูในผลข้อความ)
          await cropShot(page, card, 'TC-001 board card A');
          await hideCompareTable(page);
        } else {
          await snapEvidence(page, 'ผล — การ์ดบอร์ดผู้ป่วย A');
          await hideCompareTable(page);
        }
        expect(failures(rows), `Expected: เลขคิวบนการ์ดบอร์ดขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก`).toEqual([]);
      });

      // ───────── TC-002 รายการ ─────────
      await hideCompareTable(page).catch(() => undefined);
      await checkStep(page, `${TC('002')} ขั้น 1 เมนู ห้องฉุกเฉิน > มุมมอง รายการ > แท็บ ผู้ป่วยปัจจุบันใน ER`, async () => {
        const tab = await openListFor(A, 'TC-002');
        await markEvidence(clicked(tab, 'ผู้ป่วยปัจจุบันใน ER'));
      });
      await soft(`${TC('002')} ขั้น 2 คอลัมน์ คิว ของผู้ป่วย A เป็น ${FORMAT_TEXT}`, async () => {
        const row = await rowOf(A);
        const { cell, text, labelQueue } = await readQueueCell(row);
        seen.list = labelQueue || text;
        const header = main(page).locator('thead').filter({ visible: true }).first().locator('th').filter({ hasText: /^คิว$/ }).first();
        const rows: CompareRow[] = [
          { label: 'คอลัมน์ คิว (บนจอ)', values: [FORMAT_TEXT, text || '(ว่าง)'], same: fmtOk(text) },
          { label: 'ปุ่มเรียกคิว (aria-label)', values: [`เรียกคิว ${A.queue}`, labelQueue ? `เรียกคิว ${labelQueue}` : '(ไม่มีปุ่ม)'], same: labelQueue === A.queue },
          { label: 'ตรงกับเลขบนการ์ดบอร์ด', values: [seen.card || `(การ์ดไม่แสดง · API ${A.queue})`, text], same: text === (seen.card || A.queue) },
        ];
        await showCompareTable(page, `${ISSUE['002']} คอลัมน์คิวของผู้ป่วย A`, ['Expected', 'รายการ'], rows, { side: 'bottom' });
        await markEvidence(expected(header, 'คอลัมน์ คิว'), expected(cell, `คิว ${text}`));
        await snapEvidence(page, 'ผล — คอลัมน์คิวผู้ป่วย A');
        await hideCompareTable(page);
        expect(failures(rows), 'Expected: คอลัมน์คิวแสดง E + เลข 3 หลัก ตรงกับเลขบนการ์ดบอร์ด').toEqual([]);
      });

      // ───────── TC-003 บัตรคิวที่พิมพ์ ─────────
      await startClip(page, 'TC-003');
      await checkStep(page, `${TC('003')} ขั้น 1 เปิดหน้าผู้ป่วย A > บันทึกฟอร์มคัดกรอง ER (ESI 3)`, async () => {
        await gotoVisit(page, A.visit!);
        await expect(main(page).getByRole('heading', { name: 'คัดกรอง ER', exact: true })).toBeVisible({ timeout: 60_000 });
        await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
        await markEvidence(filled(erTriageLevel(page, 3).locator('xpath=..'), 'ESI 3'), clicked(erTriageSaveButton(page)));
        await snapEvidence(page, 'ก่อนกด — บันทึกคัดกรอง A');
        // หน้าเว็บส่ง "ส่งเข้าโซน" (PATCH triage-result) ตามหลังบันทึก — รอให้จบก่อนไปหน้าอื่น (กับดัก SBH-1719)
        const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${A.visit!.en}/triage-result`, 90_000);
        await saveErTriageForm(page, `บันทึกคัดกรอง A (${A.visit!.en})`);
        await expectOk(await zoned, `ส่งเข้าโซน A (${A.visit!.en})`);
        await expect(printQueueButton(page), 'หลังบันทึกคัดกรองต้องมีปุ่ม พิมพ์บัตรคิว').toBeVisible({ timeout: 60_000 });
        await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ').catch(() => undefined);
        await markEvidence(expected(printQueueButton(page), 'คัดกรองแล้ว · ปุ่มพิมพ์บัตรคิว'));
      });
      let pdf: Buffer | undefined;
      await checkStep(page, `${TC('003')} ขั้น 2 กด พิมพ์บัตรคิว ที่หัวแผงฟอร์มคัดกรอง`, async () => {
        await markEvidence(clicked(printQueueButton(page), 'พิมพ์บัตรคิว'));
        await snapEvidence(page, 'ก่อนกด — พิมพ์บัตรคิว');
        const since = Date.now();
        const jobsBefore = printer.jobs.length;
        await printQueueButton(page).click();
        const doc = await docs.next(/\/cortex-api\/queues\/print(-slips)?$/, since, 60_000);
        note(`${TC('003')} คำสั่งสร้างบัตรคิว`, `POST ${doc.api} ${doc.status} · body ${doc.request} · ไฟล์ ${doc.files.map((f) => f.name).join(', ') || '-'}${doc.error ? ` · ${doc.error}` : ''}`);
        expect(doc.error, 'API สร้างบัตรคิวต้องตอบสำเร็จ').toBeUndefined();
        const file = doc.files.find((f) => f.name.toLowerCase().endsWith('.pdf'));
        expect(file, 'ต้องได้ไฟล์ PDF บัตรคิว').toBeTruthy();
        pdf = file!.data;
        const job = await printer.next(jobsBefore, 15_000);
        note(`${TC('003')} ส่งต่อเครื่องพิมพ์`, job ? `แอปส่ง PDF ${job.pdf.length} byte ไป ${job.url} (สคริปต์ดักไว้ ตอบ 200)` : 'ไม่เห็นคำสั่งส่งไป print agent ใน 15 วินาที');
        await page.waitForTimeout(1_000);
        const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).last();
        if (await toast.isVisible().catch(() => false)) await markEvidence(alerted(toast));
        else await markEvidence(expected(printQueueButton(page), `ได้ไฟล์ ${file!.name}`));
      });
      await soft(`${TC('003')} ขั้น 3 เปิด PDF — หมายเลขบัตรคิวเป็น ${FORMAT_TEXT} ตรงกับรายการผู้ป่วย ER`, async () => {
        expect(pdf, 'ต้องได้ PDF บัตรคิวจากขั้นก่อนหน้า').toBeTruthy();
        const layout = await readPdfLayout(pdf!);
        for (const l of layout.lines) note('บรรทัดบนบัตรคิว', l.text);
        const titleAt = layout.lines.findIndex((l) => l.text === 'หมายเลขบัตรคิวของท่าน');
        const onCard = titleAt >= 0 ? (layout.lines[titleAt + 1]?.text ?? '').trim() : '';
        const overlay = await showPdf(page, pdf!, `บัตรคิว ER ของ HN ${A.visit!.hn} (${TC('003')})`, 1, { fit: 'height', textLayer: true });
        const rows: CompareRow[] = [
          { label: 'หมายเลขบัตรคิว (PDF)', values: [FORMAT_TEXT, onCard || '(ไม่พบบรรทัด)'], same: fmtOk(onCard) },
          { label: 'ตรงกับคอลัมน์คิวในรายการ', values: [seen.list ?? A.queue!, onCard], same: onCard === (seen.list ?? A.queue) },
        ];
        await showCompareTable(page, `${ISSUE['003']} หมายเลขบัตรคิวบนบัตรคิว ER`, ['Expected', 'บัตรคิว'], rows, { side: 'left', width: '760px', top: '300px' });
        const title = await pdfLineAt(overlay, 'หมายเลขบัตรคิวของท่าน');
        const number = onCard ? await pdfLineAt(overlay, onCard) : undefined;
        await markEvidence(...[title && expected(title), number && expected(number, `คิว ${onCard}`)].filter((x): x is NonNullable<typeof x> => !!x));
        await snapEvidence(page, 'ผล — บัตรคิว A');
        await page.waitForTimeout(2_500);
        await hideCompareTable(page);
        await hidePdf(page);
        expect(failures(rows), 'Expected: หมายเลขบัตรคิวแสดง E + เลข 3 หลัก ตรงกับเลขในรายการผู้ป่วย ER').toEqual([]);
      });

      // ───────── TC-004 จอเรียกคิว ER (TV) ─────────
      const tv = await openTvWindow(browser);
      const screen = makeRunner(tv);
      try {
        await startClip(tv, 'TC-004-tv');
        let before = '';
        await checkStep(tv, `${TC('004')} ขั้น 1 เปิดจอเรียกคิว ER (TV) อีกแท็บ`, async () => {
          before = (await tvActiveNumber(tv).count()) ? ((await tvActiveNumber(tv).textContent()) ?? '').trim() : '(ไม่มีคิวที่กำลังเรียก)';
          await markEvidence(expected(tvActiveArea(tv), `ก่อนเรียก: ${before}`));
          await snapEvidence(tv, 'ก่อนเรียก — จอ TV');
        });
        note(`${TC('004')} จอ TV ก่อนเรียก`, before);
        await page.bringToFront();
        await checkStep(page, `${TC('004')} ขั้น 2 มุมมอง รายการ > คอลัมน์คิวของผู้ป่วย A > กด เรียกคิว`, async () => {
          await openListFor(A, 'TC-004');
          const row = await rowOf(A);
          const { button, labelQueue } = await readQueueCell(row);
          await expect(button, 'แถวผู้ป่วย A ต้องมีปุ่มเรียกคิว').toBeVisible();
          await markEvidence(clicked(button, `เรียกคิว ${labelQueue}`));
          await snapEvidence(page, 'ก่อนกด — เรียกคิว A');
          const call = waitForApi(page, 'POST', /\/cortex-api\/er\/encounters\/[^/]+\/queue-call$/, 30_000);
          await button.click();
          const res = await call;
          await expectOk(res, `เรียกคิว ${labelQueue}`);
          called = true;
          expect(new URL(res.url()).pathname).toContain(`/er/encounters/${A.visit!.en}/queue-call`);
        });
        await soft(`${TC('004')} ขั้น 2 แจ้งเตือน "ส่งคิว E… ไปยังจอ ER แล้ว"`, async () => {
          const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /ส่งคิว .+ ไปยังจอ ER แล้ว/ }).first();
          await toast.waitFor({ state: 'visible', timeout: 30_000 });
          await toast.hover({ trial: true, timeout: 3_000 }).catch(() => undefined);
          const text = (await toast.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
          const inToast = text.match(/ส่งคิว (\S+) ไปยังจอ ER แล้ว/)?.[1] ?? '';
          note(`${TC('004')} แจ้งเตือน`, text);
          await markEvidence(alerted(toast, `ส่งคิว ${inToast}`));
          await snapEvidence(page, 'หลังกด — แจ้งเตือนเรียกคิว A');
          expect(fmtOk(inToast) && inToast === A.queue, `Expected: แจ้งเตือน "ส่งคิว E… ไปยังจอ ER แล้ว" (คิว ${A.queue}) · จริง: "${text}"`).toBe(true);
        });
        await screen.soft(`${TC('004')} ขั้น 3 การ์ด กำลังเรียก บนจอ TV แสดง ${FORMAT_TEXT} ตรงกับเลขที่กดเรียก`, async () => {
          await tv.bringToFront();
          await expect
            .poll(async () => (await tvActiveNumber(tv).textContent().catch(() => null))?.trim(), { message: `จอ TV ต้องขึ้นคิว ${A.queue} เป็นคิวที่กำลังเรียก`, timeout: 30_000 })
            .toBe(A.queue);
          const shown = ((await tvActiveNumber(tv).textContent()) ?? '').trim();
          seen.tv = shown;
          const api = await fetchTvBoard(tv).catch(() => null);
          if (api) note(`${TC('004')} API จอ TV`, `activeCall ${api.activeCall?.queueNumber} · calledAt ${api.activeCall?.calledAt}`);
          const rows: CompareRow[] = [
            { label: 'ก่อนกด (กำลังเรียก)', values: ['-', before], same: true, result: 'ข้อมูล' },
            { label: 'คิวที่กำลังเรียก (จอ TV)', values: [FORMAT_TEXT, shown], same: fmtOk(shown) },
            { label: 'ตรงกับเลขที่กดเรียก', values: [A.queue!, shown], same: shown === A.queue },
          ];
          await showCompareTable(tv, `${ISSUE['004']} คิวที่กำลังเรียกบนจอ TV`, ['Expected', 'จอ TV'], rows, { side: 'right' });
          await markEvidence(expected(tvLatestTag(tv), 'กำลังเรียก · คิวล่าสุด'), expected(tvActiveNumber(tv), `คิว ${shown}`));
          await snapEvidence(tv, 'ผล — คิว A บนจอ TV');
          await hideCompareTable(tv);
          expect(failures(rows), 'Expected: การ์ดกำลังเรียกบนจอ TV แสดง E + เลข 3 หลัก ตรงกับเลขที่กดเรียก').toEqual([]);
        });
      } finally {
        await hideCompareTable(tv).catch(() => undefined);
        await finishVideo(tv);
        await tv.context().close();
      }

      // ───────── TC-005 ผู้ป่วยรายถัดไป ─────────
      await page.bringToFront();
      await startClip(page, IS_PROD ? 'private-TC-005-reg' : 'TC-005');
      await openBoard(page);
      await register(B, `${TC('005')} ขั้น 1 ลงทะเบียนผู้ป่วย ER รายใหม่อีก 1 ราย (B) > เปิด Visit`);
      await checkStep(page, `${TC('005')} ขั้น 2 มุมมอง รายการ > แท็บ ผู้ป่วยปัจจุบันใน ER`, async () => {
        // Prod: เริ่มคลิป TC-005 หลังกรอง HN ผู้ป่วย A แล้ว (ช่วงลงทะเบียน B + รายการก่อนกรองอยู่ในคลิป private)
        const tab = IS_PROD ? await openListFor(A, 'TC-005') : await openList();
        await markEvidence(clicked(tab, 'ผู้ป่วยปัจจุบันใน ER'));
      });
      const cells: Partial<Record<Patient['key'], string>> = {};
      for (const p of [A, B]) {
        await soft(`${TC('005')} ขั้น 2 คอลัมน์ คิว ของผู้ป่วย ${p.key}`, async () => {
          const row = await rowOf(p);
          const { cell, labelQueue, text } = await readQueueCell(row);
          cells[p.key] = labelQueue || text.replace(/\s*จบคิวแล้ว$/, '');
          await markEvidence(expected(cell, `ผู้ป่วย ${p.key} คิว ${cells[p.key]}`));
          await snapEvidence(page, `ผล — คิวผู้ป่วย ${p.key}`);
        });
      }
      await soft(`${TC('005')} ผลเทียบ — ผู้ป่วย B ได้ ${FORMAT_TEXT} และไม่ซ้ำกับผู้ป่วย A`, async () => {
        const a = cells.A ?? '';
        const b = cells.B ?? '';
        const num = (q: string) => (FORMAT.test(q) ? Number(q.slice(1)) : NaN);
        const rows: CompareRow[] = [
          { label: 'คิวผู้ป่วย A (รายแรก)', values: [FORMAT_TEXT, a || '(ไม่พบ)'], same: fmtOk(a) },
          { label: 'คิวผู้ป่วย B (รายถัดไป)', values: [FORMAT_TEXT, b || '(ไม่พบ)'], same: fmtOk(b) },
          { label: 'ไม่ซ้ำกัน', values: ['A ≠ B', `${a} / ${b}`], same: !!a && !!b && a !== b },
          { label: 'ห่างกัน (ข้อมูล — TC ไม่ตรวจ +1)', values: ['-', Number.isNaN(num(b) - num(a)) ? '-' : String(num(b) - num(a))], same: true, result: 'ข้อมูล' },
        ];
        // แถวผู้ป่วย B ค้างตัวกรอง HN ไว้ → Dev-X ล้างตัวกรองให้เห็นทั้ง 2 ราย (ถ้าอยู่หน้าแรก) · Prod คงตัวกรอง (รายการมีผู้ป่วยจริง)
        if (!IS_PROD) await hnSearchBox(page).clear();
        const rowA = erListRow(page, A.visit!.en);
        const rowB = erListRow(page, B.visit!.en);
        await showCompareTable(page, `${ISSUE['005']} เลขคิวผู้ป่วย 2 ราย`, ['Expected', 'รายการ'], rows, { side: 'bottom' });
        const marks = [];
        for (const [p, row] of [[A, rowA], [B, rowB]] as const) {
          if (await row.isVisible().catch(() => false)) marks.push(expected(await erListCell(page, row, 'คิว'), `${p.key}: ${cells[p.key]}`));
        }
        if (marks.length) await markEvidence(...marks);
        await snapEvidence(page, 'ผล — เทียบคิว A กับ B');
        await hideCompareTable(page);
        expect(failures(rows), 'Expected: ผู้ป่วยรายที่ 2 ได้เลขคิว E + เลข 3 หลัก และไม่ซ้ำกับผู้ป่วยรายแรก').toEqual([]);
      });
      note('เลขคิวที่เห็นแต่ละจุด', `API A ${A.queue} · บอร์ด ${seen.card || '(ไม่แสดง)'} · รายการ ${seen.list ?? '-'} · จอ TV ${seen.tv ?? '-'} · API B ${B.queue}`);

      // ───────── หลังเทส: จบคิวผู้ป่วย A ที่เรียก (ไม่ให้คิวทดสอบค้าง "กำลังเรียก" บนจอ TV) ─────────
      await startClip(page, 'after-queue');
      if (called) {
        const result = await (async () => {
          await filterErListByHn(page, A.visit!.hn);
          const cell = await erListCell(page, erListRow(page, A.visit!.en), 'คิว');
          const button = cell.getByRole('button', { name: `จบคิว ${A.queue}`, exact: true });
          if (!(await button.isVisible().catch(() => false))) return 'ไม่มีปุ่มจบคิว';
          const done = waitForApi(page, 'POST', /\/cortex-api\/er\/encounters\/[^/]+\/queue-complete$/, 30_000);
          await button.click();
          await expectOk(await done, `จบคิว ${A.queue}`);
          return 'จบคิวแล้ว';
        })().catch((error: Error) => `จบคิวไม่สำเร็จ — ${error.message.split('\n')[0]}`);
        note(`หลังเทส: ผู้ป่วย A คิว ${A.queue}`, result);
      }

      let finishError: unknown;
      for (const runner of [screen, staff]) {
        try {
          runner.finish();
        } catch (error) {
          finishError ??= error;
        }
      }
      if (finishError) throw finishError;
    },
  );
});
