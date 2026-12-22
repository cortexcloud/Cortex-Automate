import fs from 'node:fs';
import type { Browser, Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clicked, expected, filled, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { capturePrintJobs, hidePdf, pdfPages, showPdf } from '../../../helpers/functions/print-capture';
import { newTestPatient, type NewPatient } from '../../../helpers/functions/test-data';
import { authFile } from '../../../utils/env';
import { addSelectedDrug, answerOrderAlert, OPD, openCpoe, selectDrug, setVisitStatus, signOrders, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { afterExamRow, clickDischarge, REFER } from '../../../mock-data/station-dc';
import { CERTS, clearDoctorFilter, closePanelTab, closeViewer, docForm, fillEmpty, findDocRow, openCreateDocument, viewAndPrint, type SavedDoc } from '../../../mock-data/station-doc';
import { saveDxNoteRetry } from '../../../mock-data/station-dx';
import { fillEmrScreening, norm, rightMenu, scheduleAndCheckIn, type NurVisit } from '../../../mock-data/station-nur';
import { closeRegVisit, createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { addCoverageFirst } from '../../../mock-data/uat-er';

// การ์ด SBH-2758 [EMR] จุด Print เอกสารรวม ณ จุด Discharge ผู้ป่วยโดยพยาบาล — รันบน SBH Dev (ผู้ใช้สั่ง 8 ธ.ค. 2026)
// EXE SBH-4734 · HPY SBH-4735 (TC 001–031) · UHP SBH-4736 (032–033) · EDG SBH-4737 (034–037) · TC-001–037 = SBH-4738–4774
// SBH Dev มีแบบเอกสาร 12 แบบ (Dev-X 60) → TC ที่ไม่มีแบบ ผู้ใช้ให้ลง Cancel แล้ว · 022 / 027 / 030 ใช้ 8 ฉบับ + ข้อสังเกต
// ผู้ป่วย AUTO 4 ราย (เพดาน) ปิด Visit ท้ายงาน: P1 เอกสารหลัก 8 ฉบับ · P2 กลุ่มเสียชีวิต · P3 Visit 2 ครั้ง (033 วันนี้ / 032 พรุ่งนี้) · P4 ขอบ 0 / 1 / 2 ฉบับ
// แพทย์ = Super_User (ดร. วิชัย) สร้างเอกสาร · พยาบาล = Nurse (Super_User ปุ่มจำหน่าย disabled) · คลิปต่อ TC แยกหน้าต่าง (TC-0xx-แพทย์ / TC-0xx-พยาบาล)
// ทำต่อกับผู้ป่วยเดิม: SBH2758_P4=<HN>,<VN>,<EN> + SBH2758_ONLY=<เลข TC,…> (หรือ SBH2758_FROM) · ไม่ปิด Visit ท้ายเทส: SBH2758_KEEP=1
// รัน: NO_ASSET_CACHE=1 npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-2758-discharge-visit-documents.spec.ts --headed --grep @SBH-2758-P4 --project=chrome --output=<นอก OneDrive>

const DUMP = '.cache/run-2758-sbhdev';
fs.mkdirSync(DUMP, { recursive: true });
const main = (page: Page) => page.getByRole('main');
const from = Number(process.env.SBH2758_FROM ?? 0);
const only = (process.env.SBH2758_ONLY ?? '').split(',').filter(Boolean).map(Number);
/** SBH2758_ONLY=34,37 = รันเฉพาะ TC เหล่านี้ · SBH2758_FROM=<เลข> = ตั้งแต่เลขนี้ขึ้นไป */
const run = (tc: number) => (only.length ? only.includes(tc) : tc >= from);
const keep = process.env.SBH2758_KEEP === '1';
const SICK = /Sick Leave|ลาป่วย/;
const TC = (n: number) => `TC-${String(n).padStart(3, '0')} (SBH-${4737 + n})`;

// ------------------------------------------------------------------------------------------------
// เตรียมผู้ป่วย / หน้าต่างพยาบาล

/** ผู้ป่วย AUTO ใหม่ → Visit Walk-in อายุรกรรมโรคทั่วไป → ลงตาราง + เช็คอิน → คัดกรอง + พร้อมตรวจ (แบบ openDocVisit แต่ชื่อ AUTO) */
async function prepareVisit(page: Page, authorization: string, print: PrintCapture, label: string, existing?: { hn: string; patient: NewPatient }): Promise<NurVisit> {
  const { patient, hn } = existing ?? (await registerRegPatient(page, authorization, label, { person: newTestPatient(label), contact: true }));
  await openVisitPanel(page, hn);
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  await addCoverageFirst(page, OPD.coverage);
  const visit = await createVisit(page, print, { label: `SBH-2758 ${label}`, patient, hn, detail: 'Walk-in' });
  const en = visit.ens[0];
  expect(en, 'ต้องได้ EN ของ Visit').toBeTruthy();
  const v: NurVisit = { ...visit, hn, en, patient };
  console.log(`  ${label}: HN ${hn} · VN ${v.vn} · EN ${en}`);
  console.log(`  ${await scheduleAndCheckIn(page, v)}`);
  return v;
}

/** เปิดหน้าผู้ป่วยของ Visit (URL ตรง) — รอช่องสถานะบนแถบหัว (ไม่พึ่งแท็บของ layout · SBH Dev layout "SBH Clinic (default)" ไม่มีแท็บ OPD Note / ฟอร์มคัดกรอง) */
async function gotoEmr(page: Page, hn: string, vn: string, en: string) {
  await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}&fromApp=opd&preset=opdV2`);
  await expect(main(page).locator('.ant-select[class*="status-select"]').filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
}

/** คัดกรอง (V/S) จากเมนูแถบขวา "ฟอร์มคัดกรอง" → บันทึก → สถานะ พร้อมตรวจ (→ ตรวจเสร็จ เมื่อ finish) */
async function screenAndFinish(page: Page, v: Visit, label: string, finish = true) {
  await gotoEmr(page, v.hn, v.vn, v.en);
  const form = page.locator('sbh-general-opd-pre-assessment-v2').filter({ visible: true }).last();
  await rightMenu(page, 'ฟอร์มคัดกรอง');
  await fillEmrScreening(form, 'ปวดหัว 1 วัน', `ปวดหัว 1 วัน ไม่มีไข้ (${label})`);
  const save = main(page).getByRole('button', { name: /บันทึก/ }).filter({ visible: true }).and(page.locator('button:has-text("บันทึก")')).filter({ hasNotText: 'Note to nurse' }).first();
  await markEvidence(filled(form.getByPlaceholder('Systolic', { exact: true }).first()), expected(save));
  await snapEvidence(page, 'ก่อนบันทึก — ฟอร์มคัดกรอง');
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_pre_assessment_v2'),
    { timeout: 40_000 },
  );
  await save.click();
  expect((await saved).status(), 'บันทึกฟอร์มคัดกรอง').toBe(201);
  await page.waitForTimeout(3_000);
  await setVisitStatus(page, 'พร้อมตรวจ');
  if (finish) await setVisitStatus(page, 'ตรวจเสร็จ');
  await snapEvidence(page, finish ? 'สถานะ ตรวจเสร็จ' : 'สถานะ พร้อมตรวจ');
  console.log(`  ${label}: คัดกรองแล้ว · พร้อมตรวจ${finish ? ' → ตรวจเสร็จ' : ''}`);
}

interface Visit { hn: string; vn: string; en: string }
const fromEnv = (name: string): Visit | undefined => {
  const raw = process.env[name];
  if (!raw) return undefined;
  const [hn, vn, en] = raw.split(',');
  return { hn, vn, en };
};

/** หน้าต่างบัญชี Nurse (session .auth/sbh-dev/Nurse.json) + อัดวิดีโอ + ดักงานพิมพ์ */
async function openNurse(browser: Browser): Promise<{ nurse: Page; print: PrintCapture }> {
  const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const nurse = await context.newPage();
  const print = await capturePrintJobs(nurse);
  await nurse.goto('/cortex/apps', { timeout: 180_000 });
  await expect(nurse.getByText('ผู้ป่วยนอก', { exact: true }).first()).toBeVisible({ timeout: 180_000 });
  await trackVideo(nurse, 'Nurse');
  return { nurse, print };
}

// ------------------------------------------------------------------------------------------------
// แพทย์: สร้างเอกสาร

/** ปุ่ม "บันทึก" มุมขวาบนของแผงเอกสาร (ตัวขวาสุดที่อยู่แถบบน) */
async function docSaveButton(page: Page): Promise<Locator> {
  const buttons = main(page).getByRole('button', { name: /บันทึก/ }).filter({ visible: true });
  let best: { i: number; x: number } | undefined;
  for (let i = 0; i < (await buttons.count()); i++) {
    const b = await buttons.nth(i).boundingBox();
    const t = (await buttons.nth(i).innerText()).trim();
    if (b && t === 'บันทึก' && b.y < 280 && (!best || b.x > best.x)) best = { i, x: b.x };
  }
  if (!best) throw new Error('ไม่พบปุ่มบันทึกของแผงเอกสาร');
  return buttons.nth(best.i);
}

/** แพทย์ (หน้าหลัก): EMR → เมนูเอกสาร → สร้างเอกสาร → ประเภท → เอกสาร → กรอก → บันทึก (รอ reports/generate ได้ 3 นาที · เก็บ status / ข้อความ error) */
async function createDoc(page: Page, authorization: string, v: Visit, type: string, name: string, text: string, extra?: (page: Page) => Promise<void>): Promise<SavedDoc> {
  await gotoEmr(page, v.hn, v.vn, v.en);
  try {
    const typeSelect = await openCreateDocument(page, type, name);
    await markEvidence(expected(typeSelect));
    const filledList = await fillEmpty(page, text);
    console.log(`  กรอก ${name}: ${filledList.join(' · ') || '(ไม่มีช่องว่าง)'}`);
    if (extra) await extra(page);
    if (process.env.SBH2758_DUMPFORM) {
      const tag = name.slice(0, 20).replace(/[\\/:*?"<>|() ]/g, '_');
      fs.writeFileSync(`${DUMP}/form-${tag}.html`, await docForm(page).evaluate((e) => e.outerHTML));
      await page.screenshot({ path: `${DUMP}/form-${tag}.png`, fullPage: true });
      throw new Error(`DUMPFORM ${name} — หยุดก่อนบันทึก`);
    }
    const button = await docSaveButton(page);
    // ปุ่มบันทึกขึ้นวงหมุน (ant-btn-loading) ระหว่างแผงโหลดข้อมูล — กดตอนนั้นไม่เกิดการบันทึก (TC-013 / 014 / 020 รอบแรก 8 ธ.ค.)
    await expect(button, 'ปุ่มบันทึกต้องพร้อม (ไม่หมุน)').not.toHaveClass(/ant-btn-loading/, { timeout: 60_000 });
    await expect(button).toBeEnabled({ timeout: 30_000 });
    await page.waitForTimeout(1_000);
    await markEvidence(filled(docForm(page)), clicked(button));
    await snapEvidence(page, `ก่อนบันทึก — ${name.slice(0, 30)}`);
    const t0 = Date.now();
    // บันทึกแล้วไม่เกิด reports/generate (TC-013 / 014 / 020 · 8 ธ.ค.) → เก็บ request ที่ไม่ใช่ GET + error ใน console ไว้ดู
    const netLog: string[] = [];
    const onReq = (r: import('@playwright/test').Request) => {
      if (r.method() !== 'GET' && /cortex-api|graphql/.test(r.url())) netLog.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${r.method()} ${r.url().split('/cortex-api')[1] ?? r.url()} ${(r.postData() ?? '').slice(0, 160)}`);
    };
    const onRes = (r: import('@playwright/test').Response) => {
      if (r.request().method() !== 'GET' && /cortex-api|graphql/.test(r.url())) netLog.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ← ${r.status()} ${r.url().split('/cortex-api')[1] ?? r.url()}`);
    };
    const onConsole = (m: import('@playwright/test').ConsoleMessage) => {
      if (m.type() === 'error') netLog.push(`${((Date.now() - t0) / 1000).toFixed(1)}s console.error ${m.text().slice(0, 300)}`);
    };
    page.on('request', onReq);
    page.on('response', onRes);
    page.on('console', onConsole);
    const generated = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/cortex-api/reports/generate'), { timeout: Number(process.env.SBH2758_SAVE_MS ?? 180_000) });
    await button.click();
    const res = await generated.finally(() => {
      page.off('request', onReq);
      page.off('response', onRes);
      page.off('console', onConsole);
      fs.writeFileSync(`${DUMP}/save-${name.slice(0, 20).replace(/[\\/:*?"<>|() ]/g, '_')}.log`, netLog.join('\n'));
      console.log(`  network หลังกดบันทึก ${name}:\n    ${netLog.slice(0, 25).join('\n    ') || '(ไม่มี)'}`);
    });
    const secs = Math.round((Date.now() - t0) / 1000);
    if (res.status() >= 300) {
      const body = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400);
      const notice = page.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).first();
      await notice.waitFor({ timeout: 8_000 }).catch(() => undefined);
      const noticeText = norm(await notice.innerText().catch(() => ''));
      if (noticeText) await markEvidence(expected(notice));
      await snapEvidence(page, `บันทึกไม่สำเร็จ — ${name.slice(0, 30)}`);
      throw new Error(`บันทึก ${name} ได้ ${res.status()} (${secs} วิ) · ${noticeText || '-'} · ${body}`);
    }
    const id = res.headers()['x-document-id'];
    expect(id, 'ต้องได้เลขเอกสาร (x-document-id)').toBeTruthy();
    const notice = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /สำเร็จ/ }).first();
    await notice.waitFor({ timeout: 15_000 }).catch(() => undefined);
    const file = await page.request.get(`/cortex-api/documents/${id}/file`, { headers: { authorization } });
    expect(file.status(), 'ดึงไฟล์เอกสาร').toBe(200);
    const pdf = await file.body();
    const saved: SavedDoc = { id, pdf, text: norm((await pdfPages(pdf)).join(' ')), notice };
    await markEvidence(expected(notice));
    await snapEvidence(page, `บันทึกแล้ว — ${name.slice(0, 30)}`);
    console.log(`  บันทึก ${name} → document ${id} (${secs} วิ)`);
    return saved;
  } finally {
    await closePanelTab(page, 'สร้างเอกสาร');
  }
}

// ------------------------------------------------------------------------------------------------
// พยาบาล: แผง Discharge → ส่วน "เอกสารประกอบการรับบริการครั้งนี้"

const docTitle = (n: Page) => main(n).getByText(/เอกสารประกอบการรับบริการครั้งนี้/).first();
const printAllButton = (n: Page) => main(n).getByRole('button', { name: /พิมพ์ทั้งหมด/ }).first();
/** กล่องของส่วนเอกสาร (div _discharge-documents_ = หัวข้อ + ปุ่ม พิมพ์ทั้งหมด + grid 3 คอลัมน์ ประเภท | ชื่อเอกสาร | Actions) */
const docSection = (n: Page) => main(n).locator('[class*="_discharge-documents_"]').filter({ has: n.getByText(/เอกสารประกอบการรับบริการครั้งนี้/) }).first();

/** เปิดแผง Discharge: ครั้งแรก = รายการผู้ป่วยนอก ช่องหลังตรวจ → ปุ่มจำหน่าย · ครั้งต่อไป = โหลดแผงเดิม (URL actions=dischargeForm) */
async function openDischarge(nurse: Page, v: Visit, first: boolean) {
  if (first) {
    const first = await afterExamRow(nurse, v.hn);
    // HN เดียวกันมีหลายแถว (P3: Visit 1 ปิดแล้วไม่มีปุ่มจำหน่าย) → เลือกแถวที่มีปุ่ม จำหน่าย
    const row = main(nurse).locator('tr').filter({ hasText: v.hn }).filter({ has: nurse.getByRole('button', { name: 'จำหน่าย' }) }).first();
    await expect(row.or(first).first()).toBeVisible();
    await markEvidence(expected(row), clicked(row.getByRole('button', { name: 'จำหน่าย' })));
    await snapEvidence(nurse, 'ก่อนกด — จำหน่าย');
    await clickDischarge(nurse, row);
  } else {
    await nurse.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2&actions=dischargeForm`);
    await expect(main(nurse).getByRole('heading', { name: 'Discharge', level: 3 })).toBeVisible({ timeout: 120_000 });
    await nurse.waitForTimeout(6_000);
  }
  await expect(docTitle(nurse)).toBeVisible({ timeout: 60_000 });
  await docTitle(nurse).scrollIntoViewIfNeeded();
  await nurse.waitForTimeout(1_500);
}

interface DocRow { type: string; name: string; typeCell: Locator; nameCell: Locator; print: Locator }
interface DocTable { n: number; rows: DocRow[]; header: string[]; section: Locator; grid: Locator }
const rowText = (r: DocRow) => `${r.type} | ${r.name}`;

/** อ่านส่วนเอกสาร: N ในหัวข้อ · หัวคอลัมน์ · แถว (grid: 3 เซลล์ต่อแถว — ประเภท / ชื่อเอกสาร / div ปุ่ม Print) · dump HTML ไว้ดูโครง */
async function readDocTable(nurse: Page, tag: string): Promise<DocTable> {
  const section = docSection(nurse);
  await expect(section).toBeVisible({ timeout: 60_000 });
  const title = norm(await docTitle(nurse).innerText());
  const n = Number(title.match(/(\d+)\s*เอกสาร/)?.[1] ?? NaN);
  fs.writeFileSync(`${DUMP}/${tag}-section.html`, await section.evaluate((e) => e.outerHTML));
  fs.writeFileSync(`${DUMP}/${tag}-section.txt`, await section.innerText());
  const grid = section.locator('[class*="discharge-display-queue-grid"]').first();
  const cells = await grid.locator(':scope > *').all();
  const header: string[] = [];
  for (const c of cells.slice(0, 3)) header.push(norm(await c.innerText()));
  const rows: DocRow[] = [];
  for (let i = 3; i + 2 < cells.length; i += 3) {
    rows.push({ type: norm(await cells[i].innerText()), name: norm(await cells[i + 1].innerText()), typeCell: cells[i], nameCell: cells[i + 1], print: cells[i + 2].getByRole('button').first() });
  }
  console.log(`  [${tag}] หัวข้อ "${title}" · N=${n} · หัวคอลัมน์ ${header.join(' | ')} · แถว ${rows.length}: ${rows.map(rowText).join(' / ')}`);
  return { n, rows, header, section, grid };
}

/** กดปุ่ม → งานพิมพ์ที่ส่งไป print agent (ทุกงานที่เข้ามาใน `wait` ms) */
async function pressPrint(nurse: Page, print: PrintCapture, button: Locator, wait = 25_000): Promise<{ jobs: { url: string; pdf: Buffer; pages: string[] }[]; error?: string }> {
  const before = print.jobs.length;
  const errors: string[] = [];
  const onNotice = nurse.locator('.ant-notification-notice-error, .ant-message-error').first();
  await button.click();
  await print.next(before, wait);
  await nurse.waitForTimeout(4_000); // งานรวมอาจตามมาหลายงาน
  if (await onNotice.isVisible().catch(() => false)) errors.push(norm(await onNotice.innerText()));
  const jobs = [];
  for (const j of print.jobs.slice(before)) jobs.push({ url: j.url, pdf: j.pdf, pages: (await pdfPages(j.pdf)).map(norm) });
  return { jobs, error: errors[0] };
}

/** แสดง PDF ของงานพิมพ์ทับจอ (หน้าแรก) → ภาพ → ซ่อน */
async function snapJob(nurse: Page, pdf: Buffer, caption: string, pageNo = 1) {
  const overlay = await showPdf(nurse, pdf, caption, pageNo, { fit: 'height' });
  await markEvidence(expected(overlay));
  await snapEvidence(nurse, caption.slice(0, 60));
  await hidePdf(nurse);
}

// ------------------------------------------------------------------------------------------------
// P4: ขอบ 0 / 1 / 2 ฉบับ (TC-035 → 036 → 037 → 034)

test('SBH-2758 P4 — 0 / 1 / 2 เอกสาร (Super_User + Nurse)', { tag: ['@SBH-2758', '@SBH-2758-P4', '@SBH-4772', '@SBH-4773', '@SBH-4774', '@SBH-4771'] }, async ({ page, browser }) => {
  test.setTimeout(90 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  let v: Visit | undefined = fromEnv('SBH2758_P4');
  let nurseWin: { nurse: Page; print: PrintCapture } | undefined;
  const docs: SavedDoc[] = [];
  try {
    if (!v) {
      await startClip(page, 'เตรียม-P4');
      await checkStep(page, 'เตรียม P4: ผู้ป่วย AUTO ใหม่ + Visit + พร้อมตรวจ + ตรวจเสร็จ (ยังไม่มีเอกสาร)', async () => {
        const nv = await prepareVisit(page, authorization(), print, 'SBH2758P4');
        v = { hn: nv.hn, vn: nv.vn, en: nv.en };
        await screenAndFinish(page, v, 'SBH2758P4');
      });
    } else if (process.env.SBH2758_PREP === '1') {
      // ทำต่อกับผู้ป่วยเดิมที่เช็คอินแล้วแต่ยังไม่คัดกรอง
      await startClip(page, 'เตรียม-P4');
      await checkStep(page, 'เตรียม P4 (ต่อ): คัดกรอง + พร้อมตรวจ + ตรวจเสร็จ (ยังไม่มีเอกสาร)', () => screenAndFinish(page, v!, 'SBH2758P4'));
    }
    const visit = v!;
    nurseWin = await openNurse(browser);
    const { nurse, print: nPrint } = nurseWin;
    let discharged = !!fromEnv('SBH2758_P4') && process.env.SBH2758_PREP !== '1';

    if (run(35)) {
      await startClip(nurse, 'TC-035-พยาบาล');
      await checkStep(nurse, `${TC(35)} แสดง 0 เอกสารเมื่อ Visit ไม่มีเอกสารโดยไม่เกิด error`, async () => {
        await openDischarge(nurse, visit, !discharged);
        discharged = true;
        const t = await readDocTable(nurse, 'tc035');
        const err = nurse.locator('.ant-notification-notice-error, .ant-message-error, .ant-result-error');
        expect(t.n, 'หัวข้อต้องเป็น 0 เอกสาร').toBe(0);
        expect(t.rows, 'ตารางต้องไม่มีแถว').toHaveLength(0);
        await expect(err, 'ต้องไม่มี error').toHaveCount(0);
        await markEvidence(expected(docTitle(nurse)), expected(t.section));
        await snapEvidence(nurse, 'Discharge — 0 เอกสาร');
      });
    }

    if (run(36)) {
      await startClip(nurse, 'TC-036-พยาบาล');
      await checkStep(nurse, `${TC(36)} ปิดการใช้งานปุ่มพิมพ์ทั้งหมดเมื่อ Visit ไม่มีเอกสาร`, async () => {
        if (!discharged) await openDischarge(nurse, visit, true);
        discharged = true;
        const button = printAllButton(nurse);
        await button.scrollIntoViewIfNeeded();
        await expect(button, 'ปุ่มพิมพ์ทั้งหมดต้อง Disable').toBeDisabled();
        await markEvidence(clicked(button));
        await snapEvidence(nurse, 'ก่อนกด — พิมพ์ทั้งหมด (0 เอกสาร)');
        const before = nPrint.jobs.length;
        await button.click({ force: true });
        await nurse.waitForTimeout(8_000);
        expect(nPrint.jobs.length - before, 'ต้องไม่มีงานพิมพ์').toBe(0);
        await expect(nurse.locator('.ant-notification-notice-error, .ant-message-error'), 'ต้องไม่มี error').toHaveCount(0);
        await markEvidence(expected(button));
        await snapEvidence(nurse, 'พิมพ์ทั้งหมด Disable · ไม่มีงานพิมพ์');
      });
    }

    if (run(37)) {
      await startClip(page, 'TC-037-แพทย์');
      await checkStep(page, `${TC(37)} แพทย์สร้างใบรับรองแพทย์ลาป่วย 1 ฉบับ`, async () => {
        docs.push(await createDoc(page, authorization(), visit, 'ใบรับรองแพทย์', CERTS.sick, 'ทดสอบ SBH-2758 TC-037 ใบลาป่วยฉบับที่ 1'));
      });
      await startClip(nurse, 'TC-037-พยาบาล');
      await checkStep(nurse, `${TC(37)} เปิดใช้ปุ่มพิมพ์ทั้งหมดเมื่อ Visit มีเอกสาร 1 ฉบับ`, async () => {
        await openDischarge(nurse, visit, !discharged);
        discharged = true;
        const t = await readDocTable(nurse, 'tc037');
        expect(t.n, 'หัวข้อต้องเป็น 1 เอกสาร').toBe(1);
        const button = printAllButton(nurse);
        await expect(button, 'ปุ่มพิมพ์ทั้งหมดต้องกดได้').toBeEnabled();
        await markEvidence(expected(docTitle(nurse)), clicked(button));
        await snapEvidence(nurse, 'ก่อนกด — พิมพ์ทั้งหมด (1 เอกสาร)');
        const r = await pressPrint(nurse, nPrint, button);
        console.log(`  พิมพ์ทั้งหมด: ${r.jobs.length} งาน ${r.jobs.map((j) => `${j.url.split('/').pop()} ${j.pages.length} หน้า`).join(' · ')} ${r.error ?? ''}`);
        r.jobs.forEach((j, i) => fs.writeFileSync(`${DUMP}/tc037-job${i + 1}.pdf`, j.pdf));
        expect(r.jobs.length, 'ต้องมีงานพิมพ์').toBeGreaterThan(0);
        const pages = r.jobs.flatMap((j) => j.pages);
        expect(pages.length, 'ได้เอกสาร 1 ฉบับ (ใบลาป่วย 1 หน้า)').toBe(1);
        await snapJob(nurse, r.jobs[0].pdf, 'งานพิมพ์ — พิมพ์ทั้งหมด (1 ฉบับ)');
      });
    }

    if (run(34)) {
      // SBH2758_NODOC=1: เอกสารฉบับที่ 2 สร้างไว้แล้วในรอบก่อน → ตรวจฝั่งพยาบาลอย่างเดียว
      if (process.env.SBH2758_NODOC !== '1') {
      await startClip(page, 'TC-034-แพทย์');
      await checkStep(page, `${TC(34)} แพทย์สร้างใบรับรองแพทย์ลาป่วยฉบับที่ 2`, async () => {
        docs.push(await createDoc(page, authorization(), visit, 'ใบรับรองแพทย์', CERTS.sick, 'ทดสอบ SBH-2758 TC-034 ใบลาป่วยฉบับที่ 2'));
      });
      }
      await startClip(nurse, 'TC-034-พยาบาล');
      await checkStep(nurse, `${TC(34)} แสดงเอกสารประเภทเดียวกันหลายฉบับแยกแถว`, async () => {
        await openDischarge(nurse, visit, !discharged);
        discharged = true;
        const t = await readDocTable(nurse, 'tc034');
        // ชื่อเอกสารในตารางเป็นชื่อแบบภาษาอังกฤษ (Medical Certificate for Sick Leave — พบ 8 ธ.ค. TC-037)
        const sick = t.rows.filter((r) => SICK.test(r.name));
        expect(sick, 'ใบลาป่วยต้องแสดงแยก 2 แถว').toHaveLength(2);
        expect(t.n, 'N = 2').toBe(2);
        await markEvidence(expected(docTitle(nurse)), ...sick.flatMap((r) => [expected(r.typeCell), expected(r.nameCell)]));
        await snapEvidence(nurse, 'ใบลาป่วย 2 ฉบับ แยก 2 แถว · N = 2');
      });
    }
  } finally {
    if (nurseWin) {
      await finishVideo(nurseWin.nurse).catch(() => undefined);
      await nurseWin.nurse.context().close().catch(() => undefined);
    }
    if (v && !keep) console.log(`  ${await closeRegVisit(page, v.hn, v.vn).catch((e: Error) => `ปิด Visit ไม่สำเร็จ: ${e.message.split('\n')[0]}`)}`);
    else if (v) console.log(`  KEEP: Visit ยังเปิด HN ${v.hn} ${v.vn} ${v.en}`);
  }
});

// ------------------------------------------------------------------------------------------------
// P1 (เอกสารหลัก 8 ฉบับ + 022 / 027–031) · P2 (กลุ่มเสียชีวิต 023–025)
// ทำ 2 ช่วง: SBH2758_PHASE=doc (แพทย์สร้างเอกสาร + ตรวจเสร็จ) · SBH2758_PHASE=nurse (จำหน่าย + ตรวจตาราง / พิมพ์) · ไม่ระบุ = ทั้ง 2 ช่วง
// ทำต่อกับผู้ป่วยเดิม: SBH2758_P1 / SBH2758_P2=<HN>,<VN>,<EN> · กดจำหน่ายไปแล้ว: SBH2758_DISCHARGED=1

/** TC-014 ใบส่งต่อ: ช่องบังคับ สถานพยาบาลปลายทาง + การวินิจฉัยโรคขั้นต้น (ลอกจาก createReferOutDocument) */
async function fillReferOut(page: Page) {
  const panel = docForm(page);
  const dest = panel.getByRole('combobox', { name: 'สถานพยาบาลปลายทาง' });
  await dest.fill('');
  await dest.pressSequentially(REFER.hospital, { delay: 40 });
  await page.keyboard.press('Tab');
  const type = panel.getByRole('radio', { name: REFER.type });
  if (await type.count()) await type.check();
  const dx = panel.getByRole('combobox', { name: 'การวินิจฉัยโรคขั้นต้น' });
  await dx.click();
  await dx.pressSequentially(REFER.dx, { delay: 80 });
  await page.locator('[role="option"]:visible, .ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: REFER.dxName }).first().click();
  await expect(dest, 'ชื่อสถานพยาบาลปลายทางที่พิมพ์ต้องค้างอยู่').toHaveValue(REFER.hospital);
}

/** TC-020 ยส.5: ช่องบังคับ วันที่ออกใบสั่งยา (ant-picker → วันนี้) + ลายเซ็นผู้สั่งยา (canvas ลากเมาส์) */
async function fillNarcotic(page: Page) {
  const panel = docForm(page);
  const date = panel.locator('._form-item_t0bw8_41, [class*="_form-item_"]').filter({ hasText: 'วันที่ออกใบสั่งยา' }).locator('.ant-picker input').first();
  await date.click();
  const dropdown = page.locator('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)').filter({ visible: true }).last();
  const today = dropdown.locator('.ant-picker-today-btn, .ant-picker-now-btn').first();
  if (await today.isVisible().catch(() => false)) await today.click();
  else await dropdown.locator('.ant-picker-cell-today').first().click();
  await expect(date, 'วันที่ออกใบสั่งยาต้องมีค่า').not.toHaveValue('');
  const pad = panel.locator('canvas[aria-label="prescriber-signature"]');
  await pad.scrollIntoViewIfNeeded();
  const b = (await pad.boundingBox())!;
  await page.mouse.move(b.x + 40, b.y + b.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 40 + i * 30, b.y + b.height * (0.6 - 0.3 * Math.sin(i / 2)), { steps: 4 });
  await page.mouse.up();
}

/** ช่องของฟอร์ม (หัวข้อ label) */
const formItem = (page: Page, label: string) => docForm(page).locator('[class*="_form-item_"]').filter({ has: page.getByText(label, { exact: true }) }).last();

/** dropdown ที่เปิดอยู่ → เลือกตัวเลือก (ตามข้อความ หรือตัวแรก) · คืนข้อความที่เลือก */
async function pickOpenOption(page: Page, text?: RegExp): Promise<string> {
  const options = page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option').filter({ visible: true });
  const opt = text ? options.filter({ hasText: text }).first() : options.first();
  await opt.waitFor({ timeout: 30_000 });
  const label = norm(await opt.innerText());
  await opt.click();
  return label;
}

/** TC-023–025 ฟอร์มเสียชีวิต: ช่องบังคับ วันที่เสียชีวิต · สาเหตุการเสียชีวิต (ค้น diagnosis) · สถานที่เสียชีวิต · ผู้รับรองการตาย (+ เวลา 10:00) */
async function fillDeath(page: Page) {
  const date = formItem(page, 'วันที่เสียชีวิต').locator('.ant-picker input').first();
  await date.click();
  const dropdown = page.locator('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)').filter({ visible: true }).last();
  const today = dropdown.locator('.ant-picker-today-btn, .ant-picker-now-btn').first();
  if (await today.isVisible().catch(() => false)) await today.click();
  else await dropdown.locator('.ant-picker-cell-today').first().click();
  await expect(date, 'วันที่เสียชีวิตต้องมีค่า').not.toHaveValue('');
  const time = formItem(page, 'เวลาที่เสียชีวิต').locator('input').first();
  if (await time.isEditable().catch(() => false)) await time.fill('10:00');
  const cause = formItem(page, 'สาเหตุการเสียชีวิต').locator('.ant-select').first();
  await cause.click();
  await page.keyboard.type('I21', { delay: 80 });
  console.log(`  สาเหตุการเสียชีวิต: ${await pickOpenOption(page, /MYOCARDIAL/i)}`);
  await formItem(page, 'สถานที่เสียชีวิต').locator('.ant-select').first().click();
  console.log(`  สถานที่เสียชีวิต: ${await pickOpenOption(page)}`);
  const cert = formItem(page, 'ผู้รับรองการตาย');
  const certSelect = cert.locator('.ant-select');
  if (await certSelect.count()) {
    // ช่องค้นหาแพทย์ — คลิกแล้วไม่มีรายการจนกว่าจะพิมพ์ (8 ธ.ค.)
    await certSelect.first().click();
    await page.keyboard.type('วิชัย', { delay: 80 });
    console.log(`  ผู้รับรองการตาย: ${await pickOpenOption(page)}`);
  } else {
    const box = cert.locator('input').first();
    await box.click();
    await box.fill('ดร. วิชัย รัตน์ เอื้อเฟื้อ');
    const auto = page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option').filter({ visible: true }).first();
    if (await auto.isVisible({ timeout: 3_000 }).catch(() => false)) await auto.click();
  }
}

interface DocSpec { tc: number; type: string; name: string; row: RegExp; extra?: (page: Page) => Promise<void> }
const P1_DOCS: DocSpec[] = [
  { tc: 3, type: 'ใบรับรองแพทย์', name: CERTS.sick, row: SICK },
  { tc: 5, type: 'ใบรับรองแพทย์', name: CERTS.driver, row: /Driv|ขับขี่/i },
  { tc: 7, type: 'ใบรับรองแพทย์', name: CERTS.foreign, row: /Foreign|Alien|Migrant|ต่างด้าว/i },
  { tc: 8, type: 'ใบรับรองแพทย์', name: CERTS.fly, row: /Fly/i },
  { tc: 13, type: 'รายงานสรุป', name: 'แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ', row: /นอกบัญชี|Non.?Essential|Non.?ED\b|\bNED\b/i },
  { tc: 14, type: 'ส่งไปรักษาต่อ', name: 'แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ', row: /ส่งผู้ป่วย|ส่งตัว|Refer/i, extra: fillReferOut },
  { tc: 15, type: 'รายงานสรุป', name: 'OPD Summary', row: /OPD Summary/i },
  { tc: 20, type: 'เอกสารแนบคำสั่งยา', name: 'ใบสั่งจ่ายยาเสพติดให้โทษในประเภท ๒ (แบบ ยส.5)', row: /ยส|ยาเสพติด|Narcotic/i, extra: fillNarcotic },
];
const P2_DOCS: DocSpec[] = [
  { tc: 23, type: 'สาเหตุการตาย', name: 'สาเหตุการตาย', row: /สาเหตุการตาย|Cause of Death/i, extra: fillDeath },
  { tc: 24, type: 'เสียชีวิตก่อนมาถึง', name: 'เสียชีวิตก่อนมาถึง', row: /ก่อนมาถึง|Before Arrival|Dead on Arrival|\bDOA\b/i, extra: fillDeath },
  { tc: 25, type: 'เสียชีวิตระหว่างส่งต่อไปยังที่อื่น', name: 'เสียชีวิตระหว่างส่งต่อไปยังที่อื่น', row: /ระหว่างส่งต่อ|Transfer|Transit/i, extra: fillDeath },
];
const tcLabel = (n: number) => `TC-${String(n).padStart(3, '0')}`;
interface StoredDoc { tc: number; name: string; id: string; pages: string[] }
const storeFile = (label: string) => `${DUMP}/${label}-docs.json`;
const readStore = (label: string): StoredDoc[] => (fs.existsSync(storeFile(label)) ? JSON.parse(fs.readFileSync(storeFile(label), 'utf8')) : []);
const phase = process.env.SBH2758_PHASE ?? 'all';

/** รันทุกข้อ เก็บข้อที่ล้มไว้ แล้วโยนรวมตอนท้าย (เอกสารฉบับหนึ่งกรอกไม่ผ่าน ไม่ให้ฉบับอื่นค้าง) */
async function soft(failures: string[], name: string, body: () => Promise<void>) {
  try {
    await body();
  } catch (e) {
    const msg = (e as Error).message.split('\n')[0];
    failures.push(`${name}: ${msg}`);
    console.log(`  ✘ ${name}: ${msg}`);
  }
}

/** ช่วงแพทย์: (ผู้ป่วยใหม่ + คัดกรอง + พร้อมตรวจ) → สร้างเอกสารทีละ TC (คลิป TC-0xx-แพทย์) → ตรวจเสร็จ */
async function doctorPhase(page: Page, authorization: () => string, print: PrintCapture, label: string, envName: string, specs: DocSpec[], failures: string[]): Promise<Visit> {
  let v = fromEnv(envName);
  if (!v) {
    await startClip(page, `เตรียม-${label}`);
    await checkStep(page, `เตรียม ${label}: ผู้ป่วย AUTO ใหม่ + Visit + คัดกรอง + พร้อมตรวจ`, async () => {
      const nv = await prepareVisit(page, authorization(), print, `SBH2758${label}`);
      v = { hn: nv.hn, vn: nv.vn, en: nv.en };
      fs.writeFileSync(`${DUMP}/${label}-visit.txt`, `${v.hn},${v.vn},${v.en}`);
      await screenAndFinish(page, v, `SBH2758${label}`, false);
    });
  }
  const visit = v!;
  const store = readStore(label);
  // OPD Summary (TC-015) ได้ 404 NoReportData ถ้า Visit ยังไม่มี OPD Note / Diagnosis (8 ธ.ค.) → แพทย์บันทึก OPD Note + Dx ก่อน (เมนูขวา · SBH Dev ไม่มีแท็บในเลย์เอาต์)
  if (specs.some((x) => x.tc === 15 && run(15)) && process.env.SBH2758_DX === '1') {
    await startClip(page, `เตรียม-Dx-${label}`);
    await soft(failures, `${label} เตรียม OPD Note + Diagnosis`, () =>
      checkStep(page, `เตรียม ${label}: แพทย์บันทึก OPD Note + Diagnosis (ข้อมูลของ OPD Summary)`, async () => {
        await gotoEmr(page, visit.hn, visit.vn, visit.en);
        await rightMenu(page, 'OPD Note');
        const r = await saveDxNoteRetry(page);
        console.log(`  OPD Note: ${JSON.stringify(r)}`);
        await snapEvidence(page, 'บันทึก OPD Note + Diagnosis แล้ว');
      }),
    );
  }
  for (const d of specs.filter((x) => run(x.tc))) {
    await startClip(page, `${tcLabel(d.tc)}-แพทย์`);
    await soft(failures, `${tcLabel(d.tc)} สร้าง ${d.name}`, () =>
      checkStep(page, `${TC(d.tc)} แพทย์สร้าง ${d.name}`, async () => {
        const saved = await createDoc(page, authorization(), visit, d.type, d.name, `ทดสอบ SBH-2758 ${tcLabel(d.tc)}`, d.extra);
        fs.writeFileSync(`${DUMP}/${label}-${tcLabel(d.tc)}.pdf`, saved.pdf);
        const pages = (await pdfPages(saved.pdf)).map(norm);
        store.splice(0, store.length, ...store.filter((x) => x.tc !== d.tc), { tc: d.tc, name: d.name, id: saved.id, pages });
        fs.writeFileSync(storeFile(label), JSON.stringify(store, null, 1));
      }),
    );
  }
  // พยาบาลกดจำหน่ายไปแล้ว (ทำเอกสารเพิ่มหลังจำหน่าย) → สถานะเลยตรวจเสร็จแล้ว ไม่ต้องเปลี่ยน
  if (process.env.SBH2758_DISCHARGED === '1') return visit;
  await startClip(page, `ตรวจเสร็จ-${label}`);
  await checkStep(page, `${label}: แพทย์เปลี่ยนสถานะเป็น ตรวจเสร็จ`, async () => {
    await gotoEmr(page, visit.hn, visit.vn, visit.en);
    await setVisitStatus(page, 'ตรวจเสร็จ');
    await markEvidence(expected(main(page).locator('.ant-select[class*="status-select"]').filter({ visible: true }).first()));
    await snapEvidence(page, 'สถานะ ตรวจเสร็จ');
  });
  return visit;
}

/** ช่วงพยาบาล: ข้อต่อเอกสาร — แถวของเอกสารใน TC ขึ้น 1 แถว + มีปุ่ม Print (คลิป TC-0xx-พยาบาล) */
async function nurseRowChecks(nurse: Page, visit: Visit, specs: DocSpec[], state: { discharged: boolean }, failures: string[]) {
  for (const d of specs.filter((x) => run(x.tc))) {
    await startClip(nurse, `${tcLabel(d.tc)}-พยาบาล`);
    await soft(failures, `${tcLabel(d.tc)} แถว ${d.name}`, () =>
      checkStep(nurse, `${TC(d.tc)} แสดง ${d.name} ในตารางเอกสารที่ Discharge`, async () => {
        await openDischarge(nurse, visit, !state.discharged);
        state.discharged = true;
        const t = await readDocTable(nurse, `${tcLabel(d.tc)}`);
        const rows = t.rows.filter((r) => d.row.test(`${r.type} ${r.name}`));
        expect(rows, `ต้องมีแถว ${d.name} 1 แถว (แถวที่มี: ${t.rows.map(rowText).join(' / ')})`).toHaveLength(1);
        await expect(rows[0].print, 'แถวต้องมีปุ่ม Print').toBeVisible();
        await rows[0].nameCell.scrollIntoViewIfNeeded();
        await markEvidence(expected(rows[0].typeCell), expected(rows[0].nameCell), expected(rows[0].print));
        await snapEvidence(nurse, `แถว ${rowText(rows[0])}`.slice(0, 60));
        console.log(`  ${tcLabel(d.tc)}: แถว ${rowText(rows[0])}`);
      }),
    );
  }
}

const textKey = (t: string) => t.replace(/\s+/g, '').slice(0, 150);

test('SBH-2758 P1 — เอกสารหลัก 8 ฉบับ + 022 / 027–031 (Super_User + Nurse)', { tag: ['@SBH-2758', '@SBH-2758-P1'] }, async ({ page, browser }) => {
  test.setTimeout(150 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const failures: string[] = [];
  let visit = fromEnv('SBH2758_P1');
  let nurseWin: { nurse: Page; print: PrintCapture } | undefined;
  try {
    if (phase !== 'nurse') visit = await doctorPhase(page, authorization, print, 'P1', 'SBH2758_P1', P1_DOCS, failures);
    if (phase === 'doc') return;
    const v = visit!;
    nurseWin = await openNurse(browser);
    const { nurse, print: nPrint } = nurseWin;
    const state = { discharged: process.env.SBH2758_DISCHARGED === '1' };
    const store = readStore('P1');
    // เอกสารที่แพทย์บันทึกได้จริง (OPD Summary SBH Dev ได้ 404 NoReportData · 8 ธ.ค.) — ตารางต้องมีครบตามนี้
    const created = P1_DOCS.filter((d) => store.some((x) => x.tc === d.tc));
    console.log(`  P1 เอกสารที่บันทึกได้ ${created.length} ฉบับ: ${created.map((d) => tcLabel(d.tc)).join(' ')}`);
    await nurseRowChecks(nurse, v, created, state, failures);

    if (run(22)) {
      await startClip(nurse, 'TC-022-พยาบาล');
      await soft(failures, 'TC-022', () =>
        checkStep(nurse, `${TC(22)} แสดงเอกสารครบทุกฉบับเมื่อสร้างเอกสารหลายประเภทใน Visit เดียว (SBH Dev ${created.length} ฉบับ)`, async () => {
          await openDischarge(nurse, v, !state.discharged);
          state.discharged = true;
          const t = await readDocTable(nurse, 'TC-022');
          const missing = created.filter((d) => t.rows.filter((r) => d.row.test(`${r.type} ${r.name}`)).length !== 1).map((d) => d.name);
          const dup = t.rows.map(rowText).filter((x, i, a) => a.indexOf(x) !== i);
          console.log(`  TC-022: ${t.rows.length} แถว · ขาด/ซ้ำตามแบบ: ${missing.join(', ') || '-'} · ชื่อแถวซ้ำ: ${dup.join(', ') || '-'}`);
          expect(missing, 'ทุกฉบับต้องมี 1 แถว').toEqual([]);
          expect(t.rows, `ต้องมี ${created.length} แถว`).toHaveLength(created.length);
          await markEvidence(expected(docTitle(nurse)), expected(t.grid));
          await snapEvidence(nurse, `ตารางเอกสาร ${t.rows.length} ฉบับ`);
        }),
      );
    }

    if (run(27)) {
      await startClip(nurse, 'TC-027-พยาบาล');
      await soft(failures, 'TC-027', () =>
        checkStep(nurse, `${TC(27)} แสดงจำนวนเอกสารประกอบการรับบริการเท่ากับจำนวนแถวในตาราง`, async () => {
          await openDischarge(nurse, v, !state.discharged);
          state.discharged = true;
          const t = await readDocTable(nurse, 'TC-027');
          expect(t.n, `N (${t.n}) ต้องเท่ากับจำนวนแถว (${t.rows.length})`).toBe(t.rows.length);
          expect(t.n, `N = ${created.length} (SBH Dev)`).toBe(created.length);
          await markEvidence(expected(docTitle(nurse)), expected(t.grid));
          await snapEvidence(nurse, `N = ${t.n} · ${t.rows.length} แถว`);
        }),
      );
    }

    if (run(28)) {
      await startClip(nurse, 'TC-028-พยาบาล');
      await soft(failures, 'TC-028', () =>
        checkStep(nurse, `${TC(28)} แสดงหัวคอลัมน์ชื่อเอกสารแทนคำว่าคิวในตารางเอกสาร`, async () => {
          await openDischarge(nurse, v, !state.discharged);
          state.discharged = true;
          const t = await readDocTable(nurse, 'TC-028');
          expect(t.header, 'หัวคอลัมน์').toEqual(['ประเภท', 'ชื่อเอกสาร', 'Actions']);
          expect(t.header.join(' '), 'ต้องไม่มีคำว่า คิว').not.toContain('คิว');
          const heads = await t.grid.locator(':scope > *').all();
          await markEvidence(...heads.slice(0, 3).map((h) => expected(h)));
          await snapEvidence(nurse, 'หัวคอลัมน์ ประเภท | ชื่อเอกสาร | Actions');
        }),
      );
    }

    if (run(29)) {
      await startClip(nurse, 'TC-029-พยาบาล');
      // แถวเป้าหมาย: OPD Summary ตาม TC · ถ้าสร้างไม่ได้ (SBH Dev 404) ใช้แบบฟอร์มยานอกบัญชี (TC-013 · ประเภทรายงานสรุปเหมือนกัน) + ข้อสังเกต
      const target = created.find((d) => d.tc === 15) ?? created.find((d) => d.tc === 13)!;
      const short = target.tc === 15 ? 'OPD Summary' : 'แบบฟอร์มยานอกบัญชี';
      await soft(failures, 'TC-029', () =>
        checkStep(nurse, `${TC(29)} พิมพ์เอกสารรายแถวด้วยปุ่ม Print ได้เฉพาะฉบับที่เลือก (แถว ${short})`, async () => {
          await openDischarge(nurse, v, !state.discharged);
          state.discharged = true;
          const t = await readDocTable(nurse, 'TC-029');
          const idx = t.rows.findIndex((r) => target.row.test(`${r.type} ${r.name}`));
          expect(idx, `ต้องมีแถว ${short}`).toBeGreaterThanOrEqual(0);
          const row = t.rows[idx];
          console.log(`  TC-029: แถว ${rowText(row)} อยู่ลำดับที่ ${idx + 1} / ${t.rows.length}`);
          await row.nameCell.scrollIntoViewIfNeeded();
          await markEvidence(expected(row.nameCell), clicked(row.print));
          await snapEvidence(nurse, `ก่อนกด — Print แถว ${short}`);
          const r = await pressPrint(nurse, nPrint, row.print);
          r.jobs.forEach((j, i) => fs.writeFileSync(`${DUMP}/tc029-job${i + 1}.pdf`, j.pdf));
          const pages = r.jobs.flatMap((j) => j.pages);
          const src = store.find((x) => x.tc === target.tc);
          console.log(`  TC-029: ${r.jobs.length} งาน ${pages.length} หน้า · ต้นฉบับ ${short} ${src?.pages.length ?? '?'} หน้า`);
          expect(r.jobs, 'ต้องได้งานพิมพ์ 1 งาน').toHaveLength(1);
          if (src) expect(pages.map(textKey), `เนื้อหาต้องตรงกับ ${short} ที่บันทึก`).toEqual(src.pages.map(textKey));
          for (const other of store.filter((x) => x.tc !== target.tc)) expect(pages.map(textKey), `ต้องไม่มี ${other.name} ติดมา`).not.toContain(textKey(other.pages[0] ?? ''));
          await snapJob(nurse, r.jobs[0].pdf, `งานพิมพ์ — Print แถว ${short}`);
        }),
      );
    }

    if (run(30)) {
      await startClip(nurse, 'TC-030-พยาบาล');
      await soft(failures, 'TC-030', () =>
        checkStep(nurse, `${TC(30)} พิมพ์เอกสารทุกฉบับในตารางด้วยปุ่มพิมพ์ทั้งหมด (SBH Dev ${created.length} ฉบับ)`, async () => {
          await openDischarge(nurse, v, !state.discharged);
          state.discharged = true;
          const t = await readDocTable(nurse, 'TC-030');
          const button = printAllButton(nurse);
          await markEvidence(expected(docTitle(nurse)), clicked(button));
          await snapEvidence(nurse, `ก่อนกด — พิมพ์ทั้งหมด (${t.n} เอกสาร)`);
          const r = await pressPrint(nurse, nPrint, button, 40_000);
          r.jobs.forEach((j, i) => fs.writeFileSync(`${DUMP}/tc030-job${i + 1}.pdf`, j.pdf));
          const printed = r.jobs.flatMap((j) => j.pages).map(textKey);
          const report = store.map((d) => ({ tc: d.tc, name: d.name, pages: d.pages.length, found: d.pages.filter((pg) => printed.includes(textKey(pg))).length }));
          console.log(`  TC-030: ${r.jobs.length} งาน · ${printed.length} หน้า · ${report.map((x) => `${tcLabel(x.tc)} ${x.found}/${x.pages}`).join(' · ')}`);
          fs.writeFileSync(`${DUMP}/tc030-report.json`, JSON.stringify(report, null, 1));
          expect(r.jobs.length, 'ต้องมีงานพิมพ์').toBeGreaterThan(0);
          expect(report.filter((x) => x.found !== x.pages).map((x) => x.name), 'ทุกฉบับต้องอยู่ในงานพิมพ์ครบทุกหน้า').toEqual([]);
          expect(printed.length, 'จำนวนหน้าที่พิมพ์ = ผลรวมหน้าของทุกฉบับ (ไม่ซ้ำ)').toBe(store.reduce((a, d) => a + d.pages.length, 0));
          await snapJob(nurse, r.jobs[0].pdf, `งานพิมพ์ — พิมพ์ทั้งหมด หน้า 1 / ${printed.length}`);
        }),
      );
    }

    if (run(31)) {
      await startClip(page, 'TC-031-แพทย์');
      let viewerText = '';
      await soft(failures, 'TC-031 ต้นทาง', () =>
        checkStep(page, `${TC(31)} แพทย์พิมพ์ใบรับรองแพทย์ลาป่วยจากเมนูเอกสารต้นทาง`, async () => {
          await gotoEmr(page, v.hn, v.vn, v.en);
          const f = await findDocRow(page, SICK);
          if (!f.visible && f.filterTag) {
            // ป้ายตัวกรองแพทย์ (เอกสารสร้างโดย user1 ไม่ใช่แพทย์ของ Visit) — ปุ่ม × คลิกปกติไม่ติด (8 ธ.ค.) → force
            await clearDoctorFilter(page, f.tag, f.row).catch(async () => {
              const sel = main(page).locator('.ant-select').filter({ visible: true }).filter({ hasText: f.filterTag }).first();
              await sel.hover();
              await sel.locator('.ant-select-selection-item-remove, .anticon-close, [aria-label="close"]').first().click({ force: true });
              await expect(f.row, 'ลบตัวกรองแพทย์แล้วต้องเห็นเอกสาร').toBeVisible({ timeout: 30_000 });
            });
          }
          const r = await viewAndPrint(page, f.row);
          if (r.error) throw new Error(`ตัวแสดงเอกสาร: ${r.error}`);
          viewerText = r.viewerText;
          console.log(`  TC-031 ต้นทาง: เรียก window.print ${r.printCalls} ครั้ง · ภาพหน้า ${r.printImages.join(', ')}`);
          await closeViewer(page);
        }),
      );
      await startClip(nurse, 'TC-031-พยาบาล');
      await soft(failures, 'TC-031 Discharge', () =>
        checkStep(nurse, `${TC(31)} พิมพ์ใบลาป่วยจาก Discharge แล้วเทียบกับเอกสารต้นทาง`, async () => {
          await openDischarge(nurse, v, !state.discharged);
          state.discharged = true;
          const t = await readDocTable(nurse, 'TC-031');
          const row = t.rows.find((r) => SICK.test(r.name));
          expect(row, 'ต้องมีแถวใบลาป่วย').toBeTruthy();
          await markEvidence(expected(row!.nameCell), clicked(row!.print));
          await snapEvidence(nurse, 'ก่อนกด — Print แถวใบรับรองแพทย์ลาป่วย');
          const r = await pressPrint(nurse, nPrint, row!.print);
          r.jobs.forEach((j, i) => fs.writeFileSync(`${DUMP}/tc031-job${i + 1}.pdf`, j.pdf));
          const src = store.find((x) => x.tc === 3);
          const pages = r.jobs.flatMap((j) => j.pages);
          console.log(`  TC-031: Discharge ${pages.length} หน้า · ต้นทาง ${src?.pages.length ?? '?'} หน้า · ตัวแสดงต้นทาง "${viewerText.slice(0, 80)}"`);
          expect(r.jobs, 'ต้องได้งานพิมพ์ 1 งาน').toHaveLength(1);
          expect(src, 'ต้องมีไฟล์ต้นทางของใบลาป่วย').toBeTruthy();
          expect(pages, 'เนื้อหาเหมือนเอกสารต้นทาง (ไฟล์เดียวกับที่ตัวแสดงต้นทางเปิด)').toEqual(src!.pages);
          await snapJob(nurse, r.jobs[0].pdf, 'งานพิมพ์จาก Discharge — ใบรับรองแพทย์ลาป่วย');
        }),
      );
    }
  } finally {
    if (nurseWin) {
      await finishVideo(nurseWin.nurse).catch(() => undefined);
      await nurseWin.nurse.context().close().catch(() => undefined);
    }
    if (visit && !keep && phase !== 'doc') console.log(`  ${await closeRegVisit(page, visit.hn, visit.vn).catch((e: Error) => `ปิด Visit ไม่สำเร็จ: ${e.message.split('\n')[0]}`)}`);
    else if (visit) console.log(`  KEEP: Visit ยังเปิด HN ${visit.hn} ${visit.vn} ${visit.en}`);
  }
  expect(failures, 'ข้อที่ไม่ผ่าน').toEqual([]);
});

test('SBH-2758 P2 — กลุ่มเสียชีวิต 023–025 (Super_User + Nurse)', { tag: ['@SBH-2758', '@SBH-2758-P2'] }, async ({ page, browser }) => {
  test.setTimeout(90 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const failures: string[] = [];
  let visit = fromEnv('SBH2758_P2');
  let nurseWin: { nurse: Page; print: PrintCapture } | undefined;
  try {
    if (phase !== 'nurse') visit = await doctorPhase(page, authorization, print, 'P2', 'SBH2758_P2', P2_DOCS, failures);
    if (phase === 'doc') return;
    nurseWin = await openNurse(browser);
    await nurseRowChecks(nurseWin.nurse, visit!, P2_DOCS, { discharged: process.env.SBH2758_DISCHARGED === '1' }, failures);
  } finally {
    if (nurseWin) {
      await finishVideo(nurseWin.nurse).catch(() => undefined);
      await nurseWin.nurse.context().close().catch(() => undefined);
    }
    if (visit && !keep && phase !== 'doc') console.log(`  ${await closeRegVisit(page, visit.hn, visit.vn).catch((e: Error) => `ปิด Visit ไม่สำเร็จ: ${e.message.split('\n')[0]}`)}`);
    else if (visit) console.log(`  KEEP: Visit ยังเปิด HN ${visit.hn} ${visit.vn} ${visit.en}`);
  }
  expect(failures, 'ข้อที่ไม่ผ่าน').toEqual([]);
});

// ------------------------------------------------------------------------------------------------
// P3: Visit อื่นของผู้ป่วยรายเดียวกัน
// SBH2758_P3_STAGE=today (ค่าตั้งต้น): ผู้ป่วยใหม่ · Visit 1 ใบรับรองแพทย์ลาป่วย → จำหน่าย → ปิด Visit 1 → Visit 2 วันเดียวกัน ใบขับขี่ → TC-033 (ไม่ปิด Visit 2 · คืนนี้ปิดได้ก่อนรัน 032)
// SBH2758_P3_STAGE=next (วันถัดไป): Visit ใหม่ของผู้ป่วยเดิม (อ่านจาก P3-patient.json) ใบขับขี่ → TC-032
const P3_FILE = `${DUMP}/P3-patient.json`;

/** แพทย์สร้างเอกสาร 1 ฉบับใน Visit (คัดกรอง + พร้อมตรวจ → เอกสาร → ตรวจเสร็จ) · คลิป `clip` */
async function visitWithDoc(page: Page, authorization: () => string, print: PrintCapture, clip: string, title: string, label: string, existing: { hn: string; patient: NewPatient } | undefined, doc: { type: string; name: string }): Promise<{ v: NurVisit; saved: SavedDoc }> {
  await startClip(page, clip);
  let v!: NurVisit;
  let saved!: SavedDoc;
  await checkStep(page, title, async () => {
    v = await prepareVisit(page, authorization(), print, label, existing);
    await screenAndFinish(page, v, label, false);
    saved = await createDoc(page, authorization(), v, doc.type, doc.name, `ทดสอบ SBH-2758 ${clip}`);
    await gotoEmr(page, v.hn, v.vn, v.en);
    await setVisitStatus(page, 'ตรวจเสร็จ');
    await markEvidence(expected(main(page).locator('.ant-select[class*="status-select"]').filter({ visible: true }).first()));
    await snapEvidence(page, 'สถานะ ตรวจเสร็จ');
  });
  return { v, saved };
}

/** พยาบาล: จำหน่าย → ตารางต้องมีแค่ 1 แถวของเอกสารใน Visit นี้ (ใบขับขี่) · ไม่มีใบลาป่วยของ Visit อื่น */
async function onlyThisVisitDoc(nurse: Page, v: Visit, tc: number, other: string) {
  await openDischarge(nurse, v, true);
  const t = await readDocTable(nurse, tcLabel(tc));
  console.log(`  ${tcLabel(tc)}: N ${t.n} · แถว ${t.rows.map(rowText).join(' / ')}`);
  expect(t.rows.filter((r) => SICK.test(`${r.type} ${r.name}`)), `ต้องไม่มีใบรับรองแพทย์ลาป่วยของ${other}`).toHaveLength(0);
  expect(t.rows, 'ต้องมี 1 แถว (ใบขับขี่ของ Visit นี้)').toHaveLength(1);
  expect(t.rows[0].name, 'แถวต้องเป็นใบรับรองแพทย์ใบขับขี่').toMatch(/Driv|ขับขี่/i);
  expect(t.n, 'N = 1').toBe(1);
  await markEvidence(expected(docTitle(nurse)), expected(t.rows[0].nameCell));
  await snapEvidence(nurse, `ตารางเอกสาร — ${rowText(t.rows[0])}`.slice(0, 60));
}

test('SBH-2758 P3 — ไม่แสดงเอกสารของ Visit อื่น 032 / 033 (Super_User + Nurse)', { tag: ['@SBH-2758', '@SBH-2758-P3', '@SBH-4769', '@SBH-4770'] }, async ({ page, browser }) => {
  test.setTimeout(120 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const stage = process.env.SBH2758_P3_STAGE ?? 'today';
  let nurseWin: { nurse: Page; print: PrintCapture } | undefined;
  let last: Visit | undefined;
  try {
    if (stage === 'today') {
      const v1env = fromEnv('SBH2758_P3V1');
      let v1: Visit;
      let existing: { hn: string; patient: NewPatient };
      if (v1env) {
        v1 = v1env;
        existing = JSON.parse(fs.readFileSync(P3_FILE, 'utf8')).existing;
      } else {
        const r = await visitWithDoc(page, authorization, print, 'TC-033-Visit1-แพทย์', 'TC-033 เตรียม Visit 1: ผู้ป่วย AUTO ใหม่ + ใบรับรองแพทย์ลาป่วย + ตรวจเสร็จ', 'SBH2758P3', undefined, { type: 'ใบรับรองแพทย์', name: CERTS.sick });
        v1 = { hn: r.v.hn, vn: r.v.vn, en: r.v.en };
        existing = { hn: r.v.hn, patient: r.v.patient };
        fs.writeFileSync(P3_FILE, JSON.stringify({ existing, v1, sick: r.saved.id }, null, 1));
      }
      nurseWin = await openNurse(browser);
      const nurse = nurseWin.nurse;
      if (!process.env.SBH2758_P3V2) {
        await startClip(nurse, 'TC-033-Visit1-พยาบาล');
        await checkStep(nurse, 'TC-033 เตรียม Visit 1: พยาบาลจำหน่าย (ตารางมีใบลาป่วย)', async () => {
          await openDischarge(nurse, v1, process.env.SBH2758_P3V1_DISCHARGED !== '1');
          const t = await readDocTable(nurse, 'TC-033-V1');
          expect(t.rows.filter((r) => SICK.test(`${r.type} ${r.name}`)), 'Visit 1 ต้องมีใบลาป่วย').toHaveLength(1);
          await markEvidence(expected(t.rows[0].nameCell));
          await snapEvidence(nurse, `Visit 1 ${v1.vn} — ${rowText(t.rows[0])}`.slice(0, 60));
        });
        await startClip(page, 'TC-033-ปิดVisit1');
        await checkStep(page, `TC-033 เตรียม: ปิด Visit 1 (${v1.vn}) ก่อนเปิด Visit 2 วันเดียวกัน`, async () => {
          console.log(`  ${await closeRegVisit(page, v1.hn, v1.vn)}`);
        });
      }
      const v2env = fromEnv('SBH2758_P3V2');
      let v2: Visit;
      if (v2env) v2 = v2env;
      else {
        const r2 = await visitWithDoc(page, authorization, print, 'TC-033-แพทย์', `${TC(33)} Visit 2 วันเดียวกัน: ใบรับรองแพทย์ใบขับขี่ + ตรวจเสร็จ`, 'SBH2758P3', existing, { type: 'ใบรับรองแพทย์', name: CERTS.driver });
        v2 = { hn: r2.v.hn, vn: r2.v.vn, en: r2.v.en };
        const saved = JSON.parse(fs.readFileSync(P3_FILE, 'utf8'));
        fs.writeFileSync(P3_FILE, JSON.stringify({ ...saved, v2, driver2: r2.saved.id }, null, 1));
      }
      last = v2;
      await startClip(nurse, 'TC-033-พยาบาล');
      await checkStep(nurse, `${TC(33)} ไม่แสดงเอกสารของ Visit อื่นในวันเดียวกันของผู้ป่วยรายเดียวกัน`, () => onlyThisVisitDoc(nurse, v2, 33, ` Visit 1 (${v1.vn})`));
    } else {
      const saved = JSON.parse(fs.readFileSync(P3_FILE, 'utf8')) as { existing: { hn: string; patient: NewPatient }; v1: Visit; v2?: Visit };
      let v3 = fromEnv('SBH2758_P3V3');
      if (!v3) {
        const r3 = await visitWithDoc(page, authorization, print, 'TC-032-แพทย์', `${TC(32)} Visit ใหม่ (วันถัดไป): ใบรับรองแพทย์ใบขับขี่ + ตรวจเสร็จ`, 'SBH2758P3', saved.existing, { type: 'ใบรับรองแพทย์', name: CERTS.driver });
        v3 = { hn: r3.v.hn, vn: r3.v.vn, en: r3.v.en };
        fs.writeFileSync(P3_FILE, JSON.stringify({ ...saved, v3, driver3: r3.saved.id }, null, 1));
      }
      last = v3;
      nurseWin = await openNurse(browser);
      await startClip(nurseWin.nurse, 'TC-032-พยาบาล');
      await checkStep(nurseWin.nurse, `${TC(32)} ไม่แสดงเอกสารของ Visit ก่อนหน้าของผู้ป่วยรายเดียวกัน`, () => onlyThisVisitDoc(nurseWin!.nurse, v3!, 32, ` Visit ก่อนหน้า (${saved.v1.vn})`));
    }
  } finally {
    if (nurseWin) {
      await finishVideo(nurseWin.nurse).catch(() => undefined);
      await nurseWin.nurse.context().close().catch(() => undefined);
    }
    if (last) console.log(`  P3 Visit ล่าสุดยังเปิด HN ${last.hn} ${last.vn} ${last.en} — ปิดก่อนรันขั้น next`);
  }
});

// ------------------------------------------------------------------------------------------------
// MOCK (ผู้ใช้สั่ง 8 ธ.ค. หลังรันเทส): ผู้ป่วย AUTO 1 ราย บน SBH Dev — เอกสาร 7 แบบ (ชุด P1 ที่บันทึกได้) + เอกสาร Co-pay
// Co-pay: สั่งยา MEGESTROL 160 (MED0000404 · UC เบิก 43 จาก 50 → ต้องชำระ 7 · แบบ SBH-1181) → ส่งคำสั่ง → ปุ่ม "พิมพ์ Co-pay" (documents/generate)
// จบที่สถานะ ตรวจเสร็จ (ผู้ใช้เลือก "รอพยาบาลจำหน่าย") · Visit เปิดไว้ · ทำต่อรายเดิม: SBH2758_MOCK=<HN>,<VN>,<EN>
const COPAY_DRUG = { code: 'MED0000404', qty: '1', name: 'MEGESTROL ACETATE 160 MG TABLET' };

test('SBH-2758 MOCK — ผู้ป่วย 1 ราย เอกสาร 7 แบบ + Co-pay (Super_User)', { tag: ['@SBH-2758-MOCK'] }, async ({ page }) => {
  test.setTimeout(90 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  let v = fromEnv('SBH2758_MOCK');
  if (!v) {
    const nv = await prepareVisit(page, authorization(), print, 'SBH2758MOCK');
    v = { hn: nv.hn, vn: nv.vn, en: nv.en };
    fs.writeFileSync(`${DUMP}/MOCK-visit.txt`, `${v.hn},${v.vn},${v.en}`);
    await screenAndFinish(page, v, 'SBH2758MOCK', false);
  }
  const visit = v;
  const done: string[] = [];
  if (process.env.SBH2758_MOCK_COPAY !== '0') {
    await gotoEmr(page, visit.hn, visit.vn, visit.en);
    await openCpoe(page);
    await page.mouse.move(400, 600);
    await selectDrug(page, COPAY_DRUG.code);
    const r = await addSelectedDrug(page, COPAY_DRUG.code, COPAY_DRUG.qty);
    if (r.alert) console.log(`  Drug Alert: ${(await answerOrderAlert(page, 'Mock SBH-2758')).text.slice(0, 120)}`);
    const signed = await signOrders(page, 'Mock SBH-2758');
    expect(signed.accepted, `ส่งคำสั่งยาไม่สำเร็จ: ${signed.error ?? ''}`).toBe(true);
    await page.waitForTimeout(3_000);
    const copay = page.getByRole('button', { name: /พิมพ์ Co-pay/ });
    await expect(copay, 'ต้องมีปุ่มพิมพ์ Co-pay').toBeVisible({ timeout: 60_000 });
    await copay.scrollIntoViewIfNeeded();
    const res = page.waitForResponse((x) => x.url().includes('/cortex-api/documents/generate'), { timeout: 60_000 });
    await copay.click();
    const g = await res;
    expect(g.status(), 'สร้างเอกสาร Co-pay ต้องสำเร็จ').toBe(200);
    done.push(`Co-pay (documents/generate ${g.status()} · index ${g.headers()['x-document-index-id'] ?? '-'})`);
    console.log(`  ${done[done.length - 1]}`);
    await snapEvidence(page, 'พิมพ์ Co-pay แล้ว');
  }
  // ทำต่อรายเดิม: SBH2758_MOCK_SKIP=3,5,7 = ข้ามเลข TC ของเอกสารที่บันทึกแล้ว
  const skip = (process.env.SBH2758_MOCK_SKIP ?? '').split(',').filter(Boolean).map(Number);
  for (const d of P1_DOCS.filter((x) => x.tc !== 15 && !skip.includes(x.tc))) {
    const saved = await createDoc(page, authorization(), visit, d.type, d.name, 'Mock SBH-2758 เอกสารหลายประเภท', d.extra);
    done.push(`${d.name} (doc ${saved.id})`);
  }
  await gotoEmr(page, visit.hn, visit.vn, visit.en);
  await setVisitStatus(page, 'ตรวจเสร็จ');
  await snapEvidence(page, 'สถานะ ตรวจเสร็จ');
  console.log(`  MOCK HN ${visit.hn} · ${visit.vn} · ${visit.en} — ตรวจเสร็จ (Visit เปิดไว้)\n    ${done.join('\n    ')}`);
});
