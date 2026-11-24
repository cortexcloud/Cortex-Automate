import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser, Page, Response } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, type ErVisit } from '../../../helpers/functions/er';
import { markPdf } from '../../../helpers/functions/er-discharge-summary';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { hidePdf, pdfLineAt, showPdf } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { careMenu, gotoVisit, options } from '../../../mock-data/uat-play';
import { authFile, envName } from '../../../utils/env';

// SBH-4250 [ER][ใบรับรองแพทย์] ปรับ Form บน PDF — Dev-X (ผู้ใช้สั่ง 20 พ.ย. 2026 "ทดสอบการ์ด SBH-4250 บน Dev-X")
// EXE SBH-4265 → HPY SBH-4266 → TC-001 SBH-4267 (ไม่มี CID) · TC-002 SBH-4268 (HN ที่ตำแหน่งเดิมของ CID) · TC-003 SBH-4269 (มุมขวาบนไม่มีเลข ว · แสดงเลขเอกสาร)
// Dev-X 20 พ.ย. (index-BTZm3mSf.js): ตัวแก้ลงที่ template `sbh_sick_leave_medical_certificate` v2 (updatedBy "SBH-4250" 11:47) = แบบ "ใบรับรองแพทย์ลาป่วย"
//   แบบชื่อ "ใบรับรองแพทย์" บน Dev-X เป็นของ TMH / NUH ไม่ได้แก้ → ผู้ใช้เลือก "ลาป่วย" · TC-002 เทียบกับใบลาป่วยเก่า 18 พ.ย. (document 2855 · HN 6931472 · ก่อนแก้ template)
// 1 เทส = 1 flow (R9): Super_User ลงทะเบียนผู้ป่วย AUTO ใหม่ (เลขบัตร 13 หลักสุ่ม R8 / R10) + เปิด Visit ER → หน้าต่าง Doctor ออกใบลาป่วยจากเมนูขวา (ไม่พิมพ์อัตโนมัติ)
//   → PDF ที่ระบบเก็บ (GET /cortex-api/documents/<id>/file = ตัวเดียวกับปุ่ม View ในเมนูเอกสาร) อ่านข้อความด้วย pdfjs + วาดซ้อนบนจอเป็นหลักฐาน · คลิป 1 ไฟล์ต่อ TC (R61)
// ทำต่อรายเดิม: SBH4250_VISIT=HN,VN,EN (ไม่สร้างผู้ป่วยใหม่ · ออกใบใหม่ในรายเดิม) · SBH4250_KEEP=1 ไม่ปิด Visit ท้ายเทส · SBH4250_OLD_DOC=<document id ใบเก่า>
// รัน (DNS เครื่องหา dev-x ไม่เจอ 20 พ.ย.): npx playwright test -c playwright.dnsfix.config.ts --headed --grep @SBH-4250
// SBH Prod (ผู้ใช้สั่ง 21 / 23 พ.ย. 2026 "ทดสอบบน Prod และลงผล + ปรับสถานะ · สร้างคนไข้ตามที่ต้องใช้งานได้เลย" · template ลาป่วย Prod v2 deploy 23 พ.ย. 09:53):
//   npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-4250( |$)" · สร้างผู้ป่วย AUTO 1 ราย · ใบเก่าเทียบ TC-002 = document 453 (23 ต.ค. · ผู้ป่วย Mock UAT BIZSIM-APM007-01)
//   ปิด Visit ท้ายเทสเฉพาะเมื่อออกใบสำเร็จแล้ว (ล้มก่อนนั้น = เก็บรายเดิมไว้ทำต่อด้วย SBH4250_VISIT / SBH4250_CID จาก .cache/4250/state-<ระบบ>.json)

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = { 1: 'SBH-4267', 2: 'SBH-4268', 3: 'SBH-4269' };
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const CERT = 'ใบรับรองแพทย์ลาป่วย';
const DIAGNOSIS = 'Acute gastroenteritis (ทดสอบ SBH-4250 automate)';
const IS_PROD = envName() === 'sbh-prod';
const OLD_DOC = process.env.SBH4250_OLD_DOC ?? (IS_PROD ? '453' : '2855');
const OLD_LABEL = process.env.SBH4250_OLD_DOC ? '' : IS_PROD ? ' · 23 ต.ค. 2569' : ' · 18 พ.ย. 2569';
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);
const STATE_FILE = path.resolve(`.cache/4250/state-${envName() ?? 'dev-x'}.json`);

/** ข้อความ 1 ชิ้นบน PDF + กรอบ (point · มุมซ้ายบน · y ลง) */
interface PdfItem { str: string; x: number; y: number; width: number; height: number }
let pdfjs: Promise<any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
async function pdfItems(pdf: Buffer): Promise<PdfItem[]> {
  pdfjs ??= import(pathToFileURL(path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs')).href);
  const lib = await pdfjs;
  const doc = await lib.getDocument({ data: new Uint8Array(pdf), disableFontFace: true }).promise;
  const page = await doc.getPage(1);
  const vp = page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();
  return (tc.items as { str?: string; transform: number[]; width: number; height: number }[])
    .filter((i) => i.str?.trim())
    .map((i) => {
      const size = Math.hypot(i.transform[2], i.transform[3]) || i.height;
      return { str: i.str!, x: i.transform[4], y: vp.height - i.transform[5] - size * 0.85, width: i.width, height: size * 1.1 };
    });
}
const lineOf = (items: PdfItem[], re: RegExp) => items.find((i) => re.test(i.str));
const sameLine = (items: PdfItem[], at: PdfItem) => items.filter((i) => Math.abs(i.y - at.y) < 4).sort((a, b) => a.x - b.x);
const overlaps = (a: PdfItem, b: PdfItem) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
const r0 = (n: number) => Math.round(n);

function remember(v: ErVisit) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(v, null, 2));
}
function reuse(): ErVisit | undefined {
  const [hn, vn, en] = (process.env.SBH4250_VISIT ?? '').split(',').map((s) => s.trim());
  return hn && vn && en ? ({ hn, vn, en } as ErVisit) : undefined;
}

async function openDoctor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Doctor');
  return page;
}

/** แสดง PDF ชิดซ้าย (ย้าย overlay ของ showPdf ไปซ้าย ให้แสดงใบที่ 2 ทางขวา) — แบบ SBH-2265 */
async function moveOverlayLeft(p: Page) {
  await p.evaluate(() => {
    const el = document.querySelector('[data-pdf-overlay]') as HTMLElement | null;
    if (!el) return;
    el.removeAttribute('data-pdf-overlay');
    el.setAttribute('data-pdf-overlay-left', '');
    Object.assign(el.style, { right: 'auto', left: '12px' });
  });
}
async function hideAllPdf(p: Page) {
  await hidePdf(p);
  await p.evaluate(() => document.querySelector('[data-pdf-overlay-left]')?.remove()).catch(() => undefined);
}

async function fileOf(page: Page, auth: string, id: string | number): Promise<Buffer> {
  const res = await page.request.get(`/cortex-api/documents/${id}/file`, { headers: { authorization: auth } });
  expect(res.status(), `GET /cortex-api/documents/${id}/file`).toBe(200);
  return res.body();
}

interface DocRow { id: number; runningNumber?: { key?: string; number?: string }; documentIndexPractitionerId?: number; attachment?: { path?: string }; createdAt: string }
async function latestDoc(page: Page, auth: string, en: string): Promise<DocRow | undefined> {
  const q = `page=1&perPage=20&sort=createdAt.desc&filter%5BdocumentIndexEn%5D%5Bequals%5D=${en}`;
  const res = await page.request.get(`/generated-emr-api/document-with-detail?${q}`, { headers: { authorization: auth } });
  expect(res.status(), 'GET document-with-detail').toBe(200);
  const rows = ((await res.json()) as { data: DocRow[] }).data;
  return rows.find((r) => /SBH002/.test(r.attachment?.path ?? '')) ?? rows[0];
}

// ================================================================================================
test.describe('SBH-4250 ใบรับรองแพทย์ ER (PDF): ไม่มี CID · HN แทนตำแหน่ง CID · มุมขวาบนไม่มีเลข ว (Dev-X)', () => {
  test.describe.configure({ timeout: 900_000 });

  test(
    'ออกใบรับรองแพทย์ลาป่วยจาก ER (Doctor) แล้วตรวจ PDF — TC-001 / TC-002 / TC-003',
    { tag: ['@SBH-4250', '@SBH-4267', '@SBH-4268', '@SBH-4269'], annotation: [linear('SBH-4250'), linear('SBH-4267'), linear('SBH-4268'), linear('SBH-4269')] },
    async ({ page, browser }) => {
      const { note, finish } = makeRunner(page);
      let visit = reuse();
      let citizenId = process.env.SBH4250_CID ?? '';
      let doc: Page | undefined;
      let created = false; // ออกใบสำเร็จแล้ว → ปิด Visit ท้ายเทสได้ (ล้มก่อนนั้น เก็บรายเดิมไว้ทำต่อ)
      try {
        // ── เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ (มีเลขบัตรประชาชน 13 หลัก) + Visit ER
        if (!visit) {
          visit = await test.step('เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ (เลขบัตร 13 หลัก) → เปิด Visit ER (Super_User)', async () => {
            await gotoErDashboard(page);
            const patient = newTestPatient('Cert4250');
            citizenId = patient.citizenId;
            const v = await registerAndOpenErVisit(page, patient);
            remember({ ...v, citizenId } as ErVisit);
            note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · เลขบัตร ${citizenId} · HN ${v.hn} · ${v.vn} · ${v.en} · ทำต่อ: SBH4250_VISIT=${v.hn},${v.vn},${v.en} SBH4250_CID=${citizenId}`);
            await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
            return v;
          });
        } else note('ผู้ป่วย', `ใช้รายเดิม HN ${visit.hn} · ${visit.vn} · ${visit.en} · เลขบัตร ${citizenId || '(ไม่ได้ระบุ SBH4250_CID)'}`);
        const v = visit!;
        expect(citizenId, 'ต้องรู้เลขบัตรประชาชนของผู้ป่วย (SBH4250_CID เมื่อทำต่อรายเดิม)').toMatch(/^\d{13}$/);

        // ── หน้าต่าง Doctor (แพทย์ ER) → หน้า Visit ER ของผู้ป่วย
        doc = await openDoctor(browser);
        const auth = trackAuthorization(doc);
        const d = makeRunner(doc);
        await gotoVisit(doc, v);
        const main = doc.getByRole('main');

        // ════════ TC-001 ════════
        await startClip(doc, tcId(1));
        await d.soft(`${TC(1)} ขั้น 1 แพทย์ ER > หน้าผู้ป่วย ER > เมนูขวา ใบรับรองแพทย์`, async () => {
          await careMenu(doc!, 'ใบรับรองแพทย์', main.getByRole('heading', { name: 'เอกสาร', exact: true }));
          const select = main.locator('.ant-select').filter({ hasText: 'ค้นหาเอกสารที่ต้องการสร้าง' }).last();
          await expect(select).toBeVisible();
          await markEvidence(clicked(doc!.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /ใบรับรองแพทย์$/ }).first(), 'ใบรับรองแพทย์'), filled(select, 'เลือกเอกสาร'));
        });
        await clearEvidenceMarks(doc);

        let saved: Response | undefined;
        await d.soft(`${TC(1)} ขั้น 2 เลือกแบบ "${CERT}" > กรอก Diagnosis > กด บันทึก`, async () => {
          const select = main.locator('.ant-select').filter({ hasText: 'ค้นหาเอกสารที่ต้องการสร้าง' }).last();
          await expect(async () => {
            await doc!.keyboard.press('Escape');
            await select.click();
            await expect(options(doc!).first()).toBeVisible({ timeout: 3_000 });
          }).toPass({ timeout: 30_000 });
          // รายการเป็น virtual list (35 แบบ) → เลื่อนจนเห็นแบบที่ต้องการ
          const opt = options(doc!).filter({ hasText: new RegExp(`^\\s*${CERT}\\s*$`) }).first();
          for (let i = 0; i < 40 && !(await opt.isVisible().catch(() => false)); i++) {
            await doc!.locator('.ant-select-dropdown:visible .rc-virtual-list-holder').evaluate((el) => (el.scrollTop += 120)).catch(() => undefined);
            await doc!.waitForTimeout(150);
          }
          await opt.click();
          const dx = main.getByRole('textbox', { name: 'Diagnosis', exact: true });
          await expect(dx, `เลือก "${CERT}" แล้วต้องมีช่อง Diagnosis`).toBeVisible({ timeout: 20_000 });
          await dx.fill(DIAGNOSIS);
          await main.getByRole('checkbox', { name: 'พิมพ์อัตโนมัติเมื่อบันทึก' }).uncheck().catch(() => undefined);
          const save = main.getByRole('button', { name: 'save บันทึก' }).filter({ visible: true }).last();
          await expect(save).toBeEnabled();
          await markEvidence(filled(select, CERT), filled(dx, 'Diagnosis'), clicked(save, 'บันทึก'));
          await snapEvidence(doc!, 'ก่อนกด — บันทึกใบรับรองแพทย์ลาป่วย');
          await clearEvidenceMarks(doc!);
          const wait = doc!.waitForResponse((r) => r.request().method() === 'POST' && /\/cortex-api\/reports\/generate$/.test(new URL(r.url()).pathname), { timeout: 90_000 });
          await save.click();
          saved = await wait;
          d.note(`${TC(1)} บันทึก`, `POST reports/generate ${saved.status()} ${saved.headers()['content-type'] ?? ''} · x-document-id ${saved.headers()['x-document-id'] ?? '-'} · x-document-index-id ${saved.headers()['x-document-index-id'] ?? '-'}`);
          expect(saved.status(), 'คำสั่งบันทึกใบรับรองแพทย์ต้องสำเร็จ').toBe(200);
          created = true;
          const toast = doc!.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /สำเร็จ/ }).first();
          if (await toast.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
            await toast.hover().catch(() => undefined);
            await markEvidence(alerted(toast, norm(await toast.innerText().catch(() => '')).slice(0, 40)));
          }
          await expect(main.getByText(/^สร้างโดย:/).last(), 'บันทึกแล้วต้องแสดงผู้สร้างเอกสาร').toBeVisible({ timeout: 30_000 });
        });
        await clearEvidenceMarks(doc);

        // PDF ที่ระบบเก็บ (ตัวเดียวกับที่เปิดดู / พิมพ์จากเมนูเอกสาร)
        const docRow = await latestDoc(doc, auth(), v.en);
        const docId = saved?.headers()['x-document-id'] ?? (docRow ? String(docRow.id) : '');
        expect(docId, 'ต้องหาเอกสารที่เพิ่งสร้างเจอ').toBeTruthy();
        const pdf = await fileOf(doc, auth(), docId);
        const outDir = test.info().outputPath('docs');
        fs.mkdirSync(outDir, { recursive: true });
        fs.writeFileSync(path.join(outDir, `new-${docId}.pdf`), pdf);
        const items = await pdfItems(pdf);
        const text = items.map((i) => i.str).join(' ');
        d.note('PDF ใบใหม่', `document ${docId} · ${docRow?.attachment?.path ?? ''} · ${norm(text).slice(0, 600)}`);

        await d.soft(`${TC(1)} ขั้น 3-4 เปิด PDF ใบรับรองแพทย์ที่สร้าง > ค้นหาเลขบัตรประชาชนของผู้ป่วยทั้งหน้า → ไม่มี CID`, async () => {
          const digits = text.replace(/\D/g, '');
          const dashed = `${citizenId[0]}-${citizenId.slice(1, 5)}-${citizenId.slice(5, 10)}-${citizenId.slice(10, 12)}-${citizenId[12]}`;
          const label = lineOf(items, /เลขที่บัตรประชาชน|บัตรประจำตัวประชาชน|Passport/i);
          const rows: CompareRow[] = [
            { label: `เลขบัตร ${citizenId} (ติดกัน)`, values: ['ไม่พบ', text.includes(citizenId) ? 'พบ' : 'ไม่พบ'], same: !text.includes(citizenId) },
            { label: `เลขบัตรแบบมีขีด ${dashed}`, values: ['ไม่พบ', text.includes(dashed) ? 'พบ' : 'ไม่พบ'], same: !text.includes(dashed) },
            { label: 'ตัวเลขทั้งหน้าต่อกัน (กันเลขถูกแยกชิ้น)', values: ['ไม่พบ', digits.includes(citizenId) ? 'พบ' : 'ไม่พบ'], same: !digits.includes(citizenId) },
            { label: 'ป้าย "เลขที่บัตรประชาชน (หรือ Passport no.)" — ข้อมูลประกอบ', values: ['-', label ? `มี (${norm(label.str)})` : 'ไม่มี'], same: true },
          ];
          const overlay = await showPdf(doc!, pdf, `ใบรับรองแพทย์ลาป่วยที่สร้าง (document ${docId}) — HN ${v.hn}`, 1, { textLayer: true });
          await showCompareTable(doc!, `${ISSUE[1]} ${tcId(1)} ค้นหาเลขบัตรประชาชน ${citizenId} ใน PDF`, ['Expected', 'PDF'], rows, { side: 'left', width: '640px' });
          // วงบรรทัดผู้ป่วย (ชื่อ + HN) และบรรทัดถัดไป = ช่วงที่ใบเก่าเคยมีบรรทัดเลขบัตร (รอบ 1 regex ได้แค่ชิ้น "HN")
          const patientLine = await pdfLineAt(overlay, /ได้ออกหนังสือฉบับนี้/);
          const nextLine = await pdfLineAt(overlay, /ได้รับการตรวจรักษาจริง/);
          await markPdf(overlay, [[patientLine, bad(rows).length ? `ไม่มีเลขบัตร · จริง: พบ ${citizenId}` : `ไม่มีเลขบัตร ${citizenId} ทั้งหน้า`], [nextLine, 'บรรทัดถัดไป (ไม่มีบรรทัดเลขบัตรคั่น)']]);
          await holdForClip(doc!, 2_000);
          expect(bad(rows), 'Expected: PDF ไม่มีเลขบัตรประชาชน (CID) ของผู้ป่วยทุกตำแหน่ง').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
        await hideAllPdf(doc);

        // ════════ TC-002 ════════
        await startClip(doc, tcId(2));
        await d.soft(`${TC(2)} ขั้น 1-2 PDF ใบที่สร้าง เทียบใบลาป่วยก่อนแก้ (document ${OLD_DOC}): ตำแหน่งเดิมของ CID แสดง HN · ไม่ทับข้อความอื่น`, async () => {
          const old = await fileOf(doc!, auth(), OLD_DOC);
          fs.writeFileSync(path.join(outDir, `old-${OLD_DOC}.pdf`), old);
          const oldItems = await pdfItems(old);
          const oldCidLabel = lineOf(oldItems, /เลขที่บัตรประชาชน/);
          const oldCidValue = oldCidLabel ? sameLine(oldItems, oldCidLabel).find((i) => /^\d{13}$/.test(i.str.replace(/\D/g, '')) && i.x > oldCidLabel.x) : undefined;
          const hnValue = items.find((i) => i.str.trim() === v.hn);
          const hnLabel = hnValue ? sameLine(items, hnValue).filter((i) => /^HN/.test(i.str.trim())).pop() : undefined;
          const clash = hnValue ? items.filter((i) => i !== hnValue && overlaps(i, hnValue)) : [];
          const clashLabel = hnLabel ? items.filter((i) => i !== hnLabel && i !== hnValue && overlaps(i, hnLabel)) : [];
          const at = (i?: PdfItem) => (i ? `x ${r0(i.x)} · y ${r0(i.y)}` : '-');
          d.note(`${TC(2)} ตำแหน่ง`, `ใบเก่า: ป้าย CID ${at(oldCidLabel)} ค่า ${oldCidValue?.str ?? '-'} ${at(oldCidValue)} · ใบใหม่: HN ${hnValue?.str ?? '-'} ${at(hnValue)} ป้าย ${hnLabel?.str ?? '-'} ${at(hnLabel)} · ทับ ${clash.map((c) => c.str).join(', ') || '-'}`);
          const sameRow = !!(hnValue && oldCidValue && Math.abs(hnValue.y - oldCidValue.y) <= 6);
          const rows: CompareRow[] = [
            { label: 'HN ในใบใหม่', values: [v.hn, hnValue ? hnValue.str.trim() : 'ไม่พบ'], same: !!hnValue },
            { label: 'บรรทัดของ HN = บรรทัดเดิมของเลขบัตร (ใบเก่า)', values: [oldCidValue ? `y ${r0(oldCidValue.y)} (เลขบัตรเดิม x ${r0(oldCidValue.x)})` : 'ไม่พบเลขบัตรในใบเก่า', hnValue ? `y ${r0(hnValue.y)} (x ${r0(hnValue.x)})` : '-'], same: sameRow },
            { label: 'HN ไม่ทับข้อความอื่น', values: ['ไม่ทับ', clash.length + clashLabel.length ? `ทับ ${[...clash, ...clashLabel].map((c) => norm(c.str)).join(', ')}` : 'ไม่ทับ'], same: !!hnValue && clash.length + clashLabel.length === 0 },
          ];
          // ใบเก่าซ้าย · ใบใหม่ขวา
          const oldOverlay = await showPdf(doc!, old, `ใบลาป่วยก่อนแก้ (document ${OLD_DOC}${OLD_LABEL})`, 1, { textLayer: true });
          await moveOverlayLeft(doc!);
          const leftPanel = doc!.locator('[data-pdf-overlay-left]');
          const newOverlay = await showPdf(doc!, pdf, `ใบที่สร้างในเทสนี้ (document ${docId} · HN ${v.hn})`, 1, { textLayer: true });
          await showCompareTable(doc!, `${ISSUE[2]} ${tcId(2)} ตำแหน่ง HN เทียบตำแหน่งเดิมของเลขบัตร`, ['Expected', 'ใบใหม่'], rows, { side: 'bottom' });
          const oldLine = await pdfLineAt(leftPanel, /เลขที่บัตรประชาชน/);
          const newLine = await pdfLineAt(newOverlay, new RegExp(`HN.*${v.hn}|${v.hn}`));
          await markPdf(leftPanel, [[oldLine, 'ใบเก่า: บรรทัดเลขบัตร']]);
          await markPdf(newOverlay, [[newLine, sameRow ? `HN ${v.hn} ที่ตำแหน่งเดิมของเลขบัตร` : `HN ที่ตำแหน่งเลขบัตร · จริง: บรรทัดอื่น`]]);
          void oldOverlay;
          await holdForClip(doc!, 2_500);
          expect(bad(rows), 'Expected: ตำแหน่งเดิมของ CID แสดง HN ของผู้ป่วยถูกต้อง · ไม่ทับข้อความอื่น').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
        await hideAllPdf(doc);

        // ════════ TC-003 ════════
        await startClip(doc, tcId(3));
        await d.soft(`${TC(3)} ขั้น 1-2 PDF ใบที่สร้าง มุมขวาบน (Running number): ไม่มีเลข ว ของแพทย์ · แสดงเลขที่เอกสาร`, async () => {
          // แพทย์ผู้ออกใบ = บัญชี Doctor ที่ล็อกอิน (ไม่ใช่แพทย์ของ Visit — รอบแรก 20 พ.ย. หยิบ documentIndexPractitionerId ผิดตัว)
          // อ่านเลข ว จากเนื้อความ "ใบอนุญาตประกอบวิชาชีพเลขที่ ว.xxxx" แล้วยืนยันกับ practitioners API (medicalCertificateCode)
          const bodyLicense = text.match(/ใบอนุญาตประกอบวิชาชีพเลขที่\s*(?:ว\.?\s*)?(\d{3,})/)?.[1] ?? '';
          const pres = bodyLicense ? await doc!.request.get(`/generated-emr-api/practitioners?page=1&perPage=5&filter%5BmedicalCertificateCode%5D%5Bcontains%5D=${bodyLicense}`, { headers: { authorization: auth() } }) : undefined;
          const practitioner = pres?.ok() ? ((await pres.json()) as { data: { id?: number; display?: string; medicalCertificateCode?: string }[] }).data[0] : undefined;
          const pid = practitioner?.id;
          const license = bodyLicense;
          d.note(`${TC(3)} แพทย์ผู้ออกใบ`, `เนื้อความ PDF: ว.${bodyLicense || '-'} · practitioners API: ${practitioner ? `${practitioner.display} (id ${practitioner.id}) medicalCertificateCode ${practitioner.medicalCertificateCode}` : 'ไม่พบ'}`);
          const rn = docRow?.runningNumber;
          const docNo = rn?.key && rn.number ? `${rn.key.slice(0, -2)} - ${rn.number}/${rn.key.slice(-2)}` : '';
          const ref = lineOf(items, /เลขที่อ้างอิง/);
          const refText = ref ? norm(sameLine(items, ref).map((i) => i.str).join(' ')) : '';
          const refValue = norm(refText.replace(/^.*เลขที่อ้างอิง\s*:?/, ''));
          d.note(`${TC(3)} ข้อมูล`, `แพทย์ ${practitioner?.display ?? '-'} (practitioner ${pid ?? '-'}) เลข ว ${license || '-'} · runningNumber ${JSON.stringify(rn ?? null)} → "${docNo}" · มุมขวาบน "${refText}" (x ${ref ? r0(ref.x) : '-'} y ${ref ? r0(ref.y) : '-'})`);
          const rows: CompareRow[] = [
            { label: 'มุมขวาบน "เลขที่อ้างอิง"', values: ['มี', ref ? refText : 'ไม่พบ'], same: !!ref },
            { label: `ไม่มีเลข ว ของแพทย์ (${license || 'ไม่ทราบ'})`, values: ['ไม่มี', license && refValue.replace(/\D/g, '') === license ? `มี (${refValue})` : license && refText.includes(license) ? `มี (${refValue})` : 'ไม่มี'], same: !!license && !refText.includes(license) },
            { label: 'แสดงเลขที่เอกสาร (document_id) แทน', values: [docNo || '(ไม่มี runningNumber)', refValue || '-'], same: !!docNo && norm(refValue).replace(/\s/g, '') === docNo.replace(/\s/g, '') },
            { label: 'เลข ว ในเนื้อความ "ใบอนุญาตประกอบวิชาชีพเลขที่" — นอก TC', values: ['-', text.includes(license) && license ? `ยังแสดง ${license}` : 'ไม่มี'], same: true },
          ];
          const overlay = await showPdf(doc!, pdf, `ใบรับรองแพทย์ลาป่วยที่สร้าง (document ${docId}) — มุมขวาบน`, 1, { textLayer: true });
          await showCompareTable(doc!, `${ISSUE[3]} ${tcId(3)} มุมขวาบน (Running number)`, ['Expected', 'PDF'], rows, { side: 'left', width: '640px' });
          const refLine = await pdfLineAt(overlay, /เลขที่อ้างอิง/);
          await markPdf(overlay, [[refLine, bad(rows).length ? `ไม่มีเลข ว · เลขเอกสาร · จริง: ${refValue}` : `เลขที่อ้างอิง ${refValue} (ไม่มีเลข ว ${license})`]]);
          await holdForClip(doc!, 2_000);
          expect(bad(rows), 'Expected: ตำแหน่ง Running number ไม่มีเลข ว ของแพทย์ · แสดงเลขที่เอกสาร (document_id) แทน').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
        await hideAllPdf(doc);
        await startClip(doc, 'after');
        d.finish();
        finish();
      } finally {
        if (doc) {
          await finishVideo(doc).catch(() => undefined);
          await doc.context().close().catch(() => undefined);
        }
        // ปิด Visit ผู้ป่วย AUTO ของเทสนี้ที่การเงิน (คลิปแยก cleanup)
        if (visit && !process.env.SBH4250_KEEP && created) {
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
