import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, type ErVisit } from '../../../helpers/functions/er';
import { markPdf } from '../../../helpers/functions/er-discharge-summary';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { capturePrintJobs, hidePdf, pdfBox, showPdf, type PrintJob } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { gotoVisit } from '../../../mock-data/uat-play';
import { authFile, envName } from '../../../utils/env';

// SBH-4255 [ER][Sticker] Lab — Dev-X (ผู้ใช้สั่ง 21–24 พ.ย. 2026 "ทดสอบการ์ด SBH-4255 บน Dev-X ลงผล + ปรับสถานะ")
// EXE SBH-4284 → HPY SBH-4285 → TC-001 SBH-4286 (เมนู) · TC-002 SBH-4287 (ขนาด) · TC-003 SBH-4288 (ข้อมูลอยู่ในกรอบ)
// Dev-X 24 พ.ย.: ปุ่ม "พิมพ์ Sticker Lab" = ไอคอนหลอดทดลองในแถบหัวผู้ป่วย (aria-label print-patient-lab-sticker · tooltip "พิมพ์ Sticker Lab")
//   → หน้าต่าง (ประเภทบริการ EN/AN/เฉพาะ HN · หมายเลขบริการ · จำนวน 2) → ปุ่ม "พิมพ์" → POST /cortex-api/patients/<HN>/stickers/hn/pdf {labelType:"LAB_TUBE"}
//   → แอปส่ง PDF ให้ตัวพิมพ์ `http://localhost:8081/print?printer=custom_lab_tube_sticker` (เครื่องทดสอบไม่มี print agent → ดักด้วย capturePrintJobs · R18)
//   PDF ที่ได้ 113 × 71 pt = 39.9 × 25.0 มม. · สติ๊กเกอร์ไม่ผูกกับ Order Lab (ข้อมูลผู้ป่วย + EN) → เทสใช้ผู้ป่วย AUTO ที่ไม่มี Order Lab (เขียนในผล)
// ผู้ใช้ตัดสินแล้ว: TC-002 "13×75 mm 40 mm" ตีความ 13×75 = ขนาด tube · 40 มม. = ความกว้างสติ๊กเกอร์ → ผ่าน + ข้อสังเกตรอ BA ยืนยัน
// 1 เทส = 1 flow (R9): Super_User ลงทะเบียนผู้ป่วย AUTO + เปิด Visit ER → หน้าต่าง Nurse (บัญชี Nurse) ทำ TC ทั้ง 3 · คลิป 1 ไฟล์ต่อ TC (R61)
// ทำต่อรายเดิม: SBH4255_VISIT=HN,VN,EN · SBH4255_KEEP=1 ไม่ปิด Visit ท้ายเทส
// SBH Prod (26 พ.ย. 2026 ผู้ใช้สั่ง "ทดสอบการ์ด SBH-4255 บน Prod ลงผล + ปรับสถานะ สร้างคนไข้ตามที่ต้องใช้งานได้เลย"): npm run card:prod -- --headed --grep "@SBH-4255( |$)" (รอบแรก SBH4255_KEEP=1)
// รัน: npx playwright test --headed --grep "@SBH-4255( |$)" (NO_ASSET_CACHE=1 ถ้า Dev-X เพิ่ง deploy · DNS หลุด → -c playwright.dnsfix.config.ts)

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = { 1: 'SBH-4286', 2: 'SBH-4287', 3: 'SBH-4288' };
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const STICKER_BTN = 'print-patient-lab-sticker';

interface PdfItem { str: string; x: number; y: number; width: number; height: number; rotated?: boolean }
let pdfjs: Promise<any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
async function readPdf(pdf: Buffer): Promise<{ width: number; height: number; items: PdfItem[] }> {
  pdfjs ??= import(pathToFileURL(path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs')).href);
  const lib = await pdfjs;
  const doc = await lib.getDocument({ data: new Uint8Array(pdf), disableFontFace: true }).promise;
  const page = await doc.getPage(1);
  const vp = page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();
  const items = (tc.items as { str?: string; transform: number[]; width: number; height: number }[])
    .filter((i) => i.str?.trim())
    .map((i) => {
      const size = Math.hypot(i.transform[2], i.transform[3]) || i.height;
      // ข้อความหมุน (HN แนวตั้งซ้ายมือ) กรอบ x/y วัดแบบแนวนอนไม่ได้ → จดว่าหมุน ตรวจแค่ความยาวไม่เกินความสูงสติ๊กเกอร์ (ภาพ PDF ยืนยันตำแหน่งอีกชั้น)
      return { str: i.str!, x: i.transform[4], y: vp.height - i.transform[5] - size * 0.85, width: i.width, height: size * 1.1, rotated: Math.abs(i.transform[1]) > 0.01 };
    });
  return { width: vp.width, height: vp.height, items };
}
const overlaps = (a: PdfItem, b: PdfItem) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
const mm = (pt: number) => (pt / 72) * 25.4;

const SYSTEM = envName() ?? 'dev-x';
const STATE_FILE = path.resolve(`.cache/4255/state-${SYSTEM}.json`);
function reuse(): ErVisit | undefined {
  const [hn, vn, en] = (process.env.SBH4255_VISIT ?? '').split(',').map((s) => s.trim());
  return hn && vn && en ? ({ hn, vn, en } as ErVisit) : undefined;
}

async function openNurse(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Nurse');
  return page;
}

test.describe(`SBH-4255 ER Sticker Lab: เมนูพิมพ์ · ขนาด · ข้อมูลอยู่ในกรอบ (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 900_000 });

  test(
    'พยาบาล ER พิมพ์ Sticker Lab แล้วตรวจเมนู / ขนาด PDF / ข้อมูลในกรอบ — TC-001 / TC-002 / TC-003',
    { tag: ['@SBH-4255', '@SBH-4286', '@SBH-4287', '@SBH-4288'], annotation: [linear('SBH-4255'), linear('SBH-4286'), linear('SBH-4287'), linear('SBH-4288')] },
    async ({ page, browser }) => {
      let visit = reuse();
      let nurse: Page | undefined;
      let ready = false;
      try {
        if (!visit) {
          visit = await test.step('เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ → เปิด Visit ER (Super_User)', async () => {
            await gotoErDashboard(page);
            const patient = { ...newTestPatient('Lab4255'), birthDate: '15/01/2533' }; // ปีเกิด ค.ศ. 1990 ทำให้ helper เดิมได้อายุ 579 ปี (กับดัก SBH-3610)
            const v = await registerAndOpenErVisit(page, patient);
            fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
            fs.writeFileSync(STATE_FILE, JSON.stringify(v));
            await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
            return v;
          });
        }
        const v = visit!;
        nurse = await openNurse(browser);
        const n = makeRunner(nurse);
        n.note('ผู้ป่วย', `HN ${v.hn} · ${v.vn} · ${v.en} (ผู้ป่วย AUTO ไม่มี Order Lab — สติ๊กเกอร์ใช้ข้อมูลผู้ป่วย + EN) · ทำต่อ: SBH4255_VISIT=${v.hn},${v.vn},${v.en}`);
        const printer = await capturePrintJobs(nurse);
        await gotoVisit(nurse, v);
        await nurse.waitForTimeout(6_000);
        const button = nurse.getByRole('button', { name: STICKER_BTN });
        const dlg = nurse.getByRole('dialog');

        /** กดปุ่ม Sticker Lab → หน้าต่าง → พิมพ์ → รับ PDF ที่แอปส่งให้ตัวพิมพ์ */
        async function printLab(): Promise<{ job: PrintJob; pdf: Buffer }> {
          await button.click();
          await expect(dlg).toBeVisible({ timeout: 20_000 });
          await expect(dlg.getByText('พิมพ์ Sticker Lab')).toBeVisible();
          const printBtn = dlg.getByRole('button', { name: 'พิมพ์', exact: true });
          await expect(printBtn).toBeEnabled({ timeout: 20_000 });
          await markEvidence(filled(dlg.locator('input').last(), 'จำนวน'), clicked(printBtn, 'พิมพ์'));
          await snapEvidence(nurse!, 'ก่อนกด — หน้าต่างพิมพ์ Sticker Lab');
          await clearEvidenceMarks(nurse!);
          const before = printer.jobs.length;
          await printBtn.click();
          const job = await printer.next(before, 30_000);
          expect(job, 'กดพิมพ์แล้วแอปต้องส่งไฟล์สติ๊กเกอร์ให้ตัวพิมพ์').toBeTruthy();
          n.note('งานพิมพ์', `${job!.url} · ${job!.pdf.length} bytes`);
          const dir = test.info().outputPath('docs');
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(path.join(dir, `lab-sticker-${printer.jobs.length}.pdf`), job!.pdf);
          return { job: job!, pdf: job!.pdf };
        }

        // ════════ TC-001 ════════
        await startClip(nurse, tcId(1));
        await n.soft(`${TC(1)} ขั้น 1-2 พยาบาล ER > หน้าผู้ป่วย ER > หาเมนูพิมพ์สติ๊กเกอร์ → มีเมนู "พิมพ์ Sticker Lab"`, async () => {
          await expect(button).toBeVisible({ timeout: 20_000 });
          await button.hover();
          const tip = nurse!.locator('.ant-tooltip:not(.ant-tooltip-hidden)').filter({ hasText: 'พิมพ์ Sticker Lab' });
          await expect(tip).toBeVisible({ timeout: 10_000 });
          // ไอคอนอยู่ชิดแถวชื่อ / อายุ — ป้ายทับข้อความ (รอบแรก 24 พ.ย. ภาพ 01 ไม่ผ่าน R59) → กรอบไม่มีป้าย + ตารางเทียบทางขวาบอก Expected
          await markEvidence(button, tip);
          const rows: CompareRow[] = [{ label: 'เมนู "พิมพ์ Sticker Lab" ในแถบหัวผู้ป่วย', values: ['มี', 'มี (ไอคอนหลอดทดลอง · tooltip พิมพ์ Sticker Lab)'], same: true }];
          await showCompareTable(nurse!, `${ISSUE[1]} ${tcId(1)} เมนูพิมพ์ Sticker Lab`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '560px' });
          await holdForClip(nurse!, 2_000);
        });
        await hideCompareTable(nurse);
        await clearEvidenceMarks(nurse);

        // ════════ TC-002 ════════
        await startClip(nurse, tcId(2));
        let pdf2: Buffer | undefined;
        await n.soft(`${TC(2)} ขั้น 1-3 กดเมนู พิมพ์ Sticker Lab > ดูขนาดของไฟล์ที่ได้ → 40 มม. (13×75 tube)`, async () => {
          const printed = await printLab();
          pdf2 = printed.pdf;
          const info = await readPdf(printed.pdf);
          const w = mm(info.width);
          const h = mm(info.height);
          const printerType = new URL(printed.job.url).searchParams.get('printer') ?? '';
          n.note(`${TC(2)} ขนาด`, `${info.width.toFixed(1)}×${info.height.toFixed(1)} pt = ${w.toFixed(1)}×${h.toFixed(1)} มม. · ตัวพิมพ์ ${printerType}`);
          const rows: CompareRow[] = [
            { label: 'ความกว้างสติ๊กเกอร์ (มม.)', values: ['40 (±0.5)', `${w.toFixed(1)}`], same: Math.abs(w - 40) <= 0.5 },
            { label: 'ความสูง (มม.) — AC ไม่ได้ระบุ', values: ['-', `${h.toFixed(1)}`], same: true },
            { label: 'ตัวพิมพ์ที่แอปเรียก', values: ['สติ๊กเกอร์ Lab tube', printerType], same: /lab_tube/.test(printerType) },
          ];
          await dlg.getByRole('button', { name: 'ยกเลิก' }).click({ timeout: 3_000 }).catch(() => undefined);
          const overlay = await showPdf(nurse!, printed.pdf, `Sticker Lab ที่แอปส่งให้ตัวพิมพ์ — ${w.toFixed(1)} × ${h.toFixed(1)} มม.`, 1, { textLayer: true });
          await showCompareTable(nurse!, `${ISSUE[2]} ${tcId(2)} ขนาด Sticker Lab`, ['Expected', 'PDF'], rows, { side: 'left', width: '620px' });
          await markPdf(overlay, [[await pdfBox(overlay, { x: 0, y: 0, width: info.width, height: info.height }, 'sticker', 0), `กว้าง ${w.toFixed(1)} มม. (Expected 40 มม.)`]]);
          await holdForClip(nurse!, 2_500);
          expect(bad(rows), 'Expected: ขนาดสติ๊กเกอร์ตรงที่การ์ดกำหนด').toEqual([]);
        });
        await hideCompareTable(nurse);
        await clearEvidenceMarks(nurse);
        await hidePdf(nurse);

        // ════════ TC-003 ════════
        await startClip(nurse, tcId(3));
        await n.soft(`${TC(3)} ขั้น 1-3 กดเมนู พิมพ์ Sticker Lab > ดูข้อมูลบนสติ๊กเกอร์ → ทุกบรรทัดอยู่ในกรอบ ไม่ล้น ไม่ถูกตัด`, async () => {
          await expect(dlg).toBeHidden({ timeout: 10_000 }).catch(() => undefined);
          const { pdf } = await printLab();
          const { width, height, items } = await readPdf(pdf);
          const text = norm(items.map((i) => i.str).join(' '));
          const flat = items.filter((i) => !i.rotated);
          const outside = [...flat.filter((i) => i.x < -0.5 || i.y < -0.5 || i.x + i.width > width + 0.5 || i.y + i.height > height + 0.5), ...items.filter((i) => i.rotated && i.width > height + 0.5)];
          const clashes: string[] = [];
          for (let a = 0; a < flat.length; a++) for (let b = a + 1; b < flat.length; b++) if (overlaps(flat[a], flat[b])) clashes.push(`${norm(flat[a].str)} ↔ ${norm(flat[b].str)}`);
          const minSize = Math.min(...items.map((i) => i.height / 1.1));
          n.note(`${TC(3)} ข้อมูลบนสติ๊กเกอร์`, `${text} · นอกกรอบ ${outside.map((i) => norm(i.str)).join(', ') || '-'} · ทับกัน ${clashes.join('; ') || '-'} · ฟอนต์เล็กสุด ${minSize.toFixed(1)} pt`);
          const rows: CompareRow[] = [
            { label: 'มี HN ผู้ป่วย', values: [v.hn, text.includes(v.hn) ? v.hn : 'ไม่พบ'], same: text.includes(v.hn) },
            { label: 'ข้อความทุกชิ้นอยู่ในกรอบ (กว้าง × สูง)', values: [`ไม่ล้น (${mm(width).toFixed(1)}×${mm(height).toFixed(1)} มม.)`, outside.length ? `ล้น ${outside.map((i) => norm(i.str)).join(', ')}` : `ไม่ล้น (${items.length} ชิ้น)`], same: outside.length === 0 },
            { label: 'ข้อความไม่ทับกัน', values: ['ไม่ทับ', clashes.length ? clashes.join('; ') : 'ไม่ทับ'], same: clashes.length === 0 },
            { label: 'ฟอนต์เล็กสุด (pt) — ข้อมูลประกอบ', values: ['-', minSize.toFixed(1)], same: true },
          ];
          await dlg.getByRole('button', { name: 'ยกเลิก' }).click({ timeout: 3_000 }).catch(() => undefined);
          const overlay = await showPdf(nurse!, pdf, `Sticker Lab ที่แอปส่งให้ตัวพิมพ์ — HN ${v.hn}`, 1, { textLayer: true });
          await showCompareTable(nurse!, `${ISSUE[3]} ${tcId(3)} ข้อมูลอยู่ในกรอบสติ๊กเกอร์`, ['Expected', 'PDF'], rows, { side: 'left', width: '620px' });
          await markPdf(overlay, [[await pdfBox(overlay, { x: 0, y: 0, width: width, height: height }, 'sticker', 0), bad(rows).length ? `ข้อมูลในกรอบ · จริง: ${bad(rows)[0]}` : 'ข้อมูลทุกบรรทัดอยู่ในกรอบสติ๊กเกอร์']]);
          await holdForClip(nurse!, 2_500);
          expect(bad(rows), 'Expected: ข้อมูลทุกบรรทัดบนสติ๊กเกอร์อยู่ในกรอบ ไม่ล้น ไม่ถูกตัด อ่านได้').toEqual([]);
        });
        await hideCompareTable(nurse);
        await clearEvidenceMarks(nurse);
        await hidePdf(nurse);
        void pdf2;
        await startClip(nurse, 'after');
        n.finish();
        ready = true;
      } finally {
        if (nurse) {
          await finishVideo(nurse).catch(() => undefined);
          await nurse.context().close().catch(() => undefined);
        }
        if (visit && !process.env.SBH4255_KEEP && ready) {
          await startClip(page, 'cleanup').catch(() => undefined);
          const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
            (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
            (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
          );
          test.info().annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
          console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
        }
      }
    },
  );
});
