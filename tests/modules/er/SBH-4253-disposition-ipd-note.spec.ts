import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { dismissToast, expectOk, gotoErDashboard, openCarePanel, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { chooseDispositionDiagnosis, dispositionTextBoxes, reopenDisposition, saveDispositionDraft, signDisposition, startDisposition } from '../../../helpers/functions/er-disposition';
import { DS_PDF_API, dsBand, dsCheckboxes, dsDispositionPrintButton, dsFind, dsLineBox, markPdf, readDsPdf, showDs, thaiKey, type DsLine } from '../../../helpers/functions/er-discharge-summary';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { captureGeneratedDocs, hidePdf } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit, savePhysicianNote } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-4253 [ER] [Disposition] เพิ่ม Free Text box (หลังเลือก รับไว้รักษาต่อIPD) · EXE SBH-4257 · HPY SBH-4258 (TC-001–003) · EDG SBH-4259 (TC-004–006)
// TC-006 (SBH-4361) Claude เสนอ ผู้ใช้อนุมัติ 20 พ.ย. 2026 — ช่องของ IPD ไม่บังคับ บันทึกได้ทั้งที่ว่าง
// ตัวแก้ (dev-x 20 พ.ย. 2026 · index-BTZm3mSf.js · chunk ฟอร์ม Disposition index-BgaIRmQm.js):
//   ช่องขึ้นเมื่อวิธีจำหน่ายมี isAllowNote || isRequireNote (API /generated-emr-api/discharge-types) — code 12 รับไว้รักษาต่อIPD allow / ไม่ require ·
//   code 2 ปฎิเสธการรักษา allow + require (ผู้ใช้ตอบ "ไม่ต้องสนใจ") · ที่เหลือไม่มีช่อง
//   Form.Item หัว "รายละเอียดเพิ่มเติม" (erDispositionTypeDetail) · placeholder "ระบุรายละเอียดเพิ่มเติม" · ฟิลด์ dischargeTypeNote
//   เปลี่ยนเป็นวิธีที่ไม่มีช่อง → แอปล้าง dischargeTypeNote เป็น ""
// ผู้ป่วย AUTO 1 ราย (R10 · R11): หน้าต่างหลัก Super_User = ลงทะเบียน / คัดกรอง ESI 3 / ER Physician Note (Dx K30 ตาม Pre-condition)
//   หน้าต่าง Doctor = Disposition ลำดับ TC-001 → 004 → 005 → 006 → 002 → 003 (ลงนามท้ายสุด) · คลิปต่อ TC (R61)
// รัน: npx playwright test --headed --grep @SBH-4253
//   (20 พ.ย. 2026 หลัง deploy: NO_ASSET_CACHE=1 + -c playwright.dnsfix.config.ts — แคชไฟล์แอปส่ง chunk เก่า "Unexpected Application Error" · DNS dev-x หลุด)
// ทำต่อรายเดิม (ข้ามลงทะเบียน / คัดกรอง / Note): SBH4253_RESUME=1 · เฉพาะบาง TC: SBH4253_ONLY=001,004
// SBH Prod (ผู้ใช้สั่ง 21 พ.ย. 2026 "ทดสอบบน Prod และลงผล + ปรับสถานะ สร้างคนไข้ตามที่ต้องใช้งานได้เลย" · รอ dev ตั้ง isAllowNote code 12 → ตั้งแล้ว 23 พ.ย.):
//   NO_ASSET_CACHE=1 npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-4253( |$)" · ปิด Visit ท้ายงาน --grep @SBH-4253-CLOSE
// ผลรอบ 20 พ.ย. 2026 (R259): ผ่านครบ 6 TC · ผู้ป่วย HN 6933237 / E69112034226 · รอบนั้น savePhysicianNote ล้ม (ช่อง Dx "Search ICD-10") ข้ามไป — แก้ helper แล้วบ่ายวันเดียวกัน

const STATE_FILE = path.join('.cache', 'SBH-4253', `state-${SYSTEM}.json`);
const ISSUE: Record<string, string> = { '001': 'SBH-4260', '002': 'SBH-4261', '003': 'SBH-4262', '004': 'SBH-4263', '005': 'SBH-4264', '006': 'SBH-4361' };
const TC = (n: string) => `TC-${n} (${ISSUE[n]})`;
const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-4253' };
const ONLY = (process.env.SBH4253_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const runs = (n: string) => !ONLY.length || ONLY.includes(n);

const IPD = 'รับไว้รักษาต่อIPD';
const OTHER = 'With Approval';
const NOTE_LABEL = 'รายละเอียดเพิ่มเติม';
const NOTE_PLACEHOLDER = 'ระบุรายละเอียดเพิ่มเติม';
/** ข้อความตัวอย่างใน TC-002 / 003 + ท้ายข้อความบอกการ์ด (ตรวจครบทุกตัวอักษร) */
const NOTE_TEXT = 'รับไว้ที่หอผู้ป่วยอายุรกรรมชาย 1 (ทดสอบ SBH-4253)';
const SAVED_TOAST = 'บันทึกการจำหน่ายผู้ป่วย ER แล้ว';

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const row = (label: string, want: string, got: string, same = want === got): CompareRow => ({ label, values: [want, got], same });
const info = (label: string, value: string): CompareRow => ({ label, values: [value, value], same: true, result: 'ข้อมูล' });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same && r.result !== 'ข้อมูล').map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const ANT_SELECT = 'contains(concat(" ", normalize-space(@class), " "), " ant-select ")';

// ---------------------------------------------------------------- state
type Saved = ErVisit & { name: string; dx?: string };
function loadState(): Record<string, Saved> {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; }
}
function saveState(key: string, v: Partial<Saved>) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  const all = loadState();
  all[key] = { ...(all[key] ?? {}), ...v } as Saved;
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}

// ---------------------------------------------------------------- ฟอร์ม Disposition
const main = (page: Page) => page.getByRole('main');
const radio = (page: Page, name: string) => main(page).getByRole('radio', { name, exact: true });
const radioLabel = (page: Page, name: string) => radio(page, name).locator('xpath=ancestor::label[1]');
/** ช่อง Free Text (Input ของ Form.Item "รายละเอียดเพิ่มเติม") */
const noteBox = (page: Page) => main(page).getByPlaceholder(NOTE_PLACEHOLDER, { exact: true });
const noteLabel = (page: Page) => main(page).getByText(NOTE_LABEL, { exact: true });
const noteItem = (page: Page) => main(page).locator('.ant-form-item').filter({ has: page.getByPlaceholder(NOTE_PLACEHOLDER, { exact: true }) }).first();
/** กลุ่มวิธีการจำหน่าย (radio) — ไว้ตีกรอบตอนไม่มีช่อง */
const typeGroup = (page: Page) => page.getByTestId('er-disposition-type');
/** ส่วนสถานะ + วิธีจำหน่าย + ช่องรายละเอียด (form layout vertical ของ Lo) */
const typeFields = (page: Page) => main(page).locator('form[class*="er-disposition-fields"]').first();

/** select `แพทย์ผู้สั่งจำหน่าย` ใต้หัวข้อ สรุปโดย (แบบสเปก SBH-3895) */
function dischargeBy(page: Page): Locator {
  return main(page).getByText(/^\*?\s*แพทย์ผู้สั่งจำหน่าย$/).first().locator(`xpath=ancestor::*[.//*[${ANT_SELECT}]][1]`).locator('.ant-select').first();
}
async function shown(sel: Locator): Promise<string> {
  const item = sel.locator('.ant-select-selection-item, .ant-select-content-value[title]').first();
  if (!(await item.count())) return '';
  return norm((await item.getAttribute('title')) || (await item.innerText().catch(() => '')) || '');
}
async function chooseIfEmpty(page: Page, sel: Locator): Promise<string> {
  const now = await shown(sel);
  if (now) return now;
  await sel.scrollIntoViewIfNeeded();
  await sel.click();
  const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
  await expect(option).toBeVisible({ timeout: 20_000 });
  const name = norm(await option.innerText());
  await option.click();
  return name;
}

async function openDispositionPanel(page: Page) {
  await openCarePanel(page, 'Disposition', main(page).getByText('สรุปการจำหน่าย', { exact: true }));
  await expect(page.getByTestId('er-disposition-start').or(page.getByTestId('er-disposition-save-draft')).or(page.getByTestId('er-disposition-reopen')).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_500); // ค่าที่โหลดจากฉบับร่าง / รายชื่อแพทย์ตามหลังฟอร์ม
  await page.mouse.move(700, 650);
}
/** ฟอร์มพร้อมแก้: ยังไม่เริ่ม → เริ่มฉบับร่าง · ลงนามแล้ว (รอบทำต่อ) → เปิดแก้ไข */
async function ensureEditable(page: Page) {
  if (await page.getByTestId('er-disposition-start').isVisible()) await startDisposition(page);
  else if (await page.getByTestId('er-disposition-reopen').isVisible()) await reopenDisposition(page);
  await expect(radio(page, IPD)).toBeEnabled({ timeout: 30_000 });
  const improved = radio(page, 'Improved');
  if (!(await improved.isChecked())) await improved.check();
}
async function choose(page: Page, name: string) {
  const r = radio(page, name);
  await r.scrollIntoViewIfNeeded();
  await r.check();
  await expect(r).toBeChecked();
  await page.waitForTimeout(600);
}
/** ช่องบังคับอื่น: ICD10 · แพทย์ผู้สั่งจำหน่าย · ข้อมูลทางคลินิก · ผลตรวจเพิ่มเติม — คืนสิ่งที่กรอก */
async function fillRequired(page: Page): Promise<{ dx: Locator; doctor: string }> {
  const dx = await chooseDispositionDiagnosis(page, 'K30');
  const doctor = await chooseIfEmpty(page, dischargeBy(page));
  const { clinical, finding } = dispositionTextBoxes(page);
  if (!(await clinical.inputValue())) await clinical.fill('ทดสอบ automate SBH-4253 ข้อมูลทางคลินิก');
  if (!(await finding.inputValue())) await finding.fill('ทดสอบ automate SBH-4253 ผลการตรวจเพิ่มเติม');
  return { dx, doctor };
}

/** ฉบับล่าสุดจาก API (ประวัติ Disposition — query อ่านอย่างเดียว แบบสเปก SBH-3895) */
async function apiLatest(page: Page, auth: () => string, en: string): Promise<{ version: number; dischargeTypeCode: string | null; dischargeTypeNote: string | null } | undefined> {
  const query = 'query ErDischargeSummaryHistory($en: String!) { erDischargeSummaryHistory(en: $en) { action occurredAt snapshot { version dischargeTypeCode dischargeTypeNote } } }';
  const res = await page.request.post('/cortex-api/graphql', { headers: { authorization: auth() }, data: { operationName: 'ErDischargeSummaryHistory', query, variables: { en } } }).catch(() => null);
  const body = (await res?.json().catch(() => ({}))) as { data?: { erDischargeSummaryHistory?: { snapshot?: { version: number; dischargeTypeCode: string | null; dischargeTypeNote: string | null } | null }[] } } | undefined;
  const snaps = (body?.data?.erDischargeSummaryHistory ?? []).map((r) => r.snapshot).filter((s): s is NonNullable<typeof s> => !!s);
  return snaps.sort((a, b) => b.version - a.version)[0];
}
const shownNote = (n: string | null | undefined) => (n === null || n === undefined ? 'null' : n === '' ? '"" (ว่าง)' : `"${n}"`);

/** ตีกรอบ + ตารางเทียบ แล้ว expect (ตารางขึ้นก่อน expect — ภาพ Error เห็นแถวที่ไม่ตรง) */
async function verdict(page: Page, title: string, rows: CompareRow[], side: 'left' | 'right' = 'right') {
  await showCompareTable(page, title, ['Expected', 'จริง'], rows, { side });
  expect(bad(rows)).toEqual([]);
}
async function reset(page: Page) {
  await hideCompareTable(page).catch(() => undefined);
  await hidePdf(page).catch(() => undefined);
  await clearEvidenceMarks(page).catch(() => undefined);
}

// ---------------------------------------------------------------- เตรียมผู้ป่วย (หน้าต่างหลัก)
async function triage(page: Page, visit: ErVisit) {
  const panel = erTriagePanel(page);
  const m = main(page);
  await expect(async () => {
    const retry = m.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
    for (let k = await retry.count(); k > 0; k--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first())).toBeVisible({ timeout: 15_000 });
    await expect(m.getByText('ไม่สามารถแสดงฟอร์มได้')).toHaveCount(0, { timeout: 5_000 });
  }, 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toPass({ timeout: 240_000 });
  await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(3_000);
  const locked = m.getByText('ร่างถูกแก้ไขจากที่อื่น', { exact: false });
  for (let i = 0; i < 3 && (await locked.isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).click();
    await page.waitForTimeout(5_000);
  }
  const zones = panel.locator('[class*="er-triage-zone-options"] button');
  await expect(zones.first(), 'ฟอร์มคัดกรองต้องมีตัวเลือกโซน').toBeVisible({ timeout: 20_000 });
  if (!(await zones.and(page.locator('[aria-pressed="true"]')).count())) {
    const z = zones.filter({ hasText: 'แนะนำ' }).first();
    await z.scrollIntoViewIfNeeded();
    await z.click();
  }
  const saved = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
  await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
  await expectOk(await saved, `PATCH triage-result ${visit.en}`);
}

/**
 * Pre-condition ของ SC-HPY: แพทย์บันทึก ER Physician Note (มี Diagnosis) แล้ว
 * dev-x 20 พ.ย. 2026 หลัง deploy index-DHSylwN9.js: แท็บ ER Physician Note ค้างโครงเทา + คลิกเมนูค้าง 20 วิ → ลอง 2 รอบ (โหลดหน้าใหม่ระหว่างรอบ)
 * ยังไม่ได้ = จดไว้แล้วไปต่อ (ฟอร์ม Disposition มีช่อง ICD10 ของตัวเอง) — เขียนในผล
 */
async function physicianNote(page: Page, visit: Saved, note: (t: string, d: string) => void) {
  let last = '';
  for (let i = 1; i <= 2; i++) {
    try {
      await gotoVisit(page, visit);
      await page.waitForTimeout(3_000);
      const dx = await savePhysicianNote(page, 'K30');
      saveState('A', { dx });
      note('ER Physician Note', `บันทึกแล้ว · Diagnosis ${dx}${i > 1 ? ` (รอบที่ ${i})` : ''}`);
      return;
    } catch (e) {
      last = (e as Error).message.split('\n')[0].slice(0, 160);
      note(`ER Physician Note รอบ ${i}`, `ไม่สำเร็จ — ${last}`);
      await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
    }
  }
  note('ER Physician Note', `บันทึกไม่ได้ 2 รอบ (${last}) — ไปต่อ: Diagnosis ใช้ช่อง ICD10 ของฟอร์ม Disposition`);
}

async function prepare(page: Page, note: (t: string, d: string) => void): Promise<Saved> {
  const s0 = loadState().A;
  if (process.env.SBH4253_RESUME && s0) {
    note('ผู้ป่วย', `ทำต่อรายเดิม ${s0.name} · HN ${s0.hn} · ${s0.vn} · ${s0.en}`);
    if (!s0.dx) await physicianNote(page, s0, note);
    return loadState().A;
  }
  for (let i = 1; ; i++) { try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; } }
  const patient = newTestPatient('A4253');
  const visit = await registerAndOpenErVisit(page, patient);
  await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
  const name = `${patient.firstName} ${patient.familyName}`;
  saveState('A', { ...visit, name });
  if (SYSTEM === 'sbh-prod') recordMockPatient('SBH-4253', patient, visit, 'Visit ER + Triage ESI 3 + Physician Note + Disposition รับไว้รักษาต่อIPD ลงนาม (เทสการ์ด · ปิด Visit ท้ายงาน @SBH-4253-CLOSE)');
  note('ผู้ป่วย', `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
  await triage(page, visit);
  note('คัดกรอง', 'ESI 3 · บันทึกแล้ว');
  await physicianNote(page, loadState().A, note);
  return loadState().A;
}

// ---------------------------------------------------------------- หน้าต่าง Doctor
async function openDoctor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Doctor');
  return page;
}
async function closeWindow(page: Page | undefined) {
  if (!page) return;
  await reset(page);
  await finishVideo(page).catch(() => undefined);
  await page.context().close().catch(() => undefined);
}

// ================================================================================================
test.describe(`SBH-4253 Disposition ช่อง Free Text หลังเลือก รับไว้รักษาต่อIPD (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 1_500_000 });
  test.skip(SYSTEM === 'sbh-dev', 'ผู้ใช้สั่งรัน Dev-X (20 พ.ย.) + SBH Prod (21 พ.ย. 2026) เท่านั้น');
  let doc: Page | undefined;
  test.beforeEach(() => { doc = undefined; });
  test.afterEach(async ({ page }) => {
    await hideCompareTable(page).catch(() => undefined);
    await closeWindow(doc);
  });

  test('ผู้ป่วย A — TC-001 → 004 → 005 → 006 → 002 → 003 (Doctor)', { tag: ['@SBH-4253', ...Object.values(ISSUE).map((i) => `@${i}`)], annotation: [linear] }, async ({ page, browser }) => {
    const r = makeRunner(page);
    const v = await prepare(page, r.note);
    doc = await openDoctor(browser);
    const d = makeRunner(doc);
    const dAuth = trackAuthorization(doc);
    const docs = captureGeneratedDocs(doc);
    await gotoVisit(doc, v);
    await openDispositionPanel(doc);
    await ensureEditable(doc);
    const dc = doc;

    // ---------------- TC-001 ช่องแสดงหลังเลือก IPD
    if (runs('001')) {
      await startClip(dc, 'TC-001');
      await d.soft(`${TC('001')} ขั้น 2 วิธีจำหน่าย เลือก ${IPD} → มีช่อง Free Text`, async () => {
        await reset(dc);
        if (await radio(dc, IPD).isChecked()) await choose(dc, OTHER); // รอบทำต่อ: เริ่มจากวิธีอื่น ให้เห็นช่องขึ้นตอนเลือก
        await typeGroup(dc).scrollIntoViewIfNeeded();
        await markEvidence(clicked(radioLabel(dc, IPD), IPD));
        await snapEvidence(dc, 'TC-001 ก่อนกด — เลือก IPD');
        await clearEvidenceMarks(dc);
        await choose(dc, IPD);
        const visible = await noteBox(dc).isVisible();
        const ph = visible ? norm(await noteBox(dc).getAttribute('placeholder')) : '-';
        const editable = visible ? await noteBox(dc).isEditable() : false;
        const rows = [
          row('ช่อง Free Text', 'แสดง', visible ? 'แสดง' : 'ไม่แสดง'),
          row('พิมพ์ได้', 'ได้', editable ? 'ได้' : 'ไม่ได้'),
          info('หัวช่อง', visible ? norm(await noteLabel(dc).first().innerText().catch(() => '')) || '-' : '-'),
          info('placeholder', ph),
        ];
        await markEvidence(expected(radioLabel(dc, IPD), `เลือก ${IPD}`), expected(visible ? noteItem(dc) : typeFields(dc), visible ? 'มีช่อง "รายละเอียดเพิ่มเติม"' : 'มีช่อง Free Text · จริง: ไม่มี'));
        await verdict(dc, `${TC('001')} หลังเลือก ${IPD}`, rows);
      });
    }

    // ---------------- TC-004 วิธีอื่นไม่มีช่อง
    if (runs('004')) {
      await startClip(dc, 'TC-004');
      await d.soft(`${TC('004')} ขั้น 2 วิธีจำหน่าย เลือก ${OTHER} → ไม่มีช่อง Free Text`, async () => {
        await reset(dc);
        await typeGroup(dc).scrollIntoViewIfNeeded();
        await markEvidence(clicked(radioLabel(dc, OTHER), OTHER));
        await holdForClip(dc, 1_500);
        await snapEvidence(dc, 'TC-004 ก่อนกด — เลือก With Approval');
        await clearEvidenceMarks(dc);
        await choose(dc, OTHER);
        const count = await noteBox(dc).count();
        const label = await noteLabel(dc).count();
        const rows = [row('ช่อง Free Text (placeholder "ระบุรายละเอียดเพิ่มเติม")', 'ไม่แสดง', count ? 'แสดง' : 'ไม่แสดง'), row('หัวช่อง "รายละเอียดเพิ่มเติม"', 'ไม่มี', label ? 'มี' : 'ไม่มี')];
        await markEvidence(expected(typeFields(dc), count ? 'ไม่มีช่อง Free Text · จริง: มีช่อง' : `เลือก ${OTHER} · ไม่มีช่อง Free Text`));
        await verdict(dc, `${TC('004')} หลังเลือก ${OTHER}`, rows);
      });
    }

    // ---------------- TC-005 ช่องหายเมื่อเปลี่ยนจาก IPD
    if (runs('005')) {
      await startClip(dc, 'TC-005');
      await d.soft(`${TC('005')} ขั้น 2 เลือก ${IPD} → ช่อง Free Text แสดง`, async () => {
        await reset(dc);
        await choose(dc, IPD);
        const visible = await noteBox(dc).isVisible();
        await markEvidence(expected(radioLabel(dc, IPD), `เลือก ${IPD}`), expected(visible ? noteItem(dc) : typeFields(dc), visible ? 'ช่อง Free Text แสดง' : 'ช่อง Free Text แสดง · จริง: ไม่มี'));
        await snapEvidence(dc, 'TC-005 ขั้น 2 ช่องแสดง');
        expect(visible, 'เลือก IPD แล้วต้องมีช่อง Free Text').toBe(true);
        await clearEvidenceMarks(dc);
        await markEvidence(clicked(radioLabel(dc, OTHER), `เปลี่ยนเป็น ${OTHER}`));
      });
      await d.soft(`${TC('005')} ขั้น 3 เปลี่ยนเป็น ${OTHER} → ช่อง Free Text หายไป`, async () => {
        await snapEvidence(dc, 'TC-005 ก่อนกด — เปลี่ยนเป็น With Approval');
        await clearEvidenceMarks(dc);
        await choose(dc, OTHER);
        const count = await noteBox(dc).count();
        const rows = [row('ช่อง Free Text', 'หายไป', count ? 'ยังแสดง' : 'หายไป'), row('วิธีจำหน่ายที่เลือก', OTHER, (await radio(dc, OTHER).isChecked()) ? OTHER : '-')];
        await markEvidence(expected(typeFields(dc), count ? 'ช่อง Free Text หายไป · จริง: ยังแสดง' : `เปลี่ยนเป็น ${OTHER} · ช่อง Free Text หายไป`));
        await verdict(dc, `${TC('005')} หลังเปลี่ยนจาก IPD`, rows);
      });
    }

    // ---------------- TC-006 ไม่กรอกช่องก็บันทึกฉบับร่างได้
    if (runs('006')) {
      await startClip(dc, 'TC-006');
      let saved = false;
      await d.soft(`${TC('006')} ขั้น 2–3 เลือก ${IPD} เว้นช่อง Free Text ว่าง + ช่องบังคับอื่น → บันทึกฉบับร่าง`, async () => {
        await reset(dc);
        await choose(dc, IPD);
        await expect(noteBox(dc)).toBeVisible();
        if (await noteBox(dc).inputValue()) await noteBox(dc).fill('');
        const { dx, doctor } = await fillRequired(dc);
        d.note('TC-006 ช่องบังคับ', `Dx K30 · แพทย์ผู้สั่งจำหน่าย ${doctor}`);
        await noteItem(dc).scrollIntoViewIfNeeded();
        await markEvidence(filled(radioLabel(dc, IPD), IPD), filled(noteItem(dc), 'เว้นว่าง'), clicked(dc.getByTestId('er-disposition-save-draft'), 'บันทึกฉบับร่าง'));
        await snapEvidence(dc, 'TC-006 ก่อนกด — ช่องว่าง');
        await clearEvidenceMarks(dc);
        await dx.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await markEvidence(filled(dx, 'ICD10 K30'));
        await snapEvidence(dc, 'TC-006 กรอก — ICD10');
        await clearEvidenceMarks(dc);
        await saveDispositionDraft(dc);
        saved = true;
      });
      await d.soft(`${TC('006')} Expected บันทึกสำเร็จ · ไม่มีข้อความบังคับกรอกที่ช่อง · ปุ่ม ลงนาม กดได้`, async () => {
        const toast = dc.getByText(SAVED_TOAST).first();
        const toastSeen = await toast.waitFor({ timeout: 8_000 }).then(() => true, () => false);
        if (toastSeen) await toast.hover({ trial: true }).catch(() => undefined);
        const err = noteItem(dc).locator('.ant-form-item-explain-error');
        const errText = (await err.count()) ? norm(await err.first().innerText()) : '';
        const finalize = dc.getByTestId('er-disposition-finalize');
        const canSign = await finalize.isEnabled();
        const api = await apiLatest(dc, dAuth, v.en);
        const rows = [
          row('บันทึกฉบับร่าง', 'สำเร็จ', saved ? 'สำเร็จ' : 'ไม่สำเร็จ'),
          row('แจ้งเตือน', SAVED_TOAST, toastSeen ? SAVED_TOAST : 'ไม่เห็น'),
          row('ข้อความบังคับกรอกที่ช่อง Free Text', 'ไม่มี', errText || 'ไม่มี'),
          row('ปุ่ม ลงนาม', 'กดได้', canSign ? 'กดได้' : 'กดไม่ได้'),
          info('API dischargeTypeCode / dischargeTypeNote', `${api?.dischargeTypeCode ?? '-'} / ${shownNote(api?.dischargeTypeNote)}`),
        ];
        await markEvidence(...(toastSeen ? [alerted(toast, SAVED_TOAST)] : []), expected(noteItem(dc), errText ? `ไม่มีข้อความบังคับ · จริง: ${errText}` : 'ช่องว่าง ไม่มีข้อความบังคับ'), expected(finalize, canSign ? 'ปุ่ม ลงนาม กดได้' : 'ลงนามกดได้ · จริง: กดไม่ได้'));
        await verdict(dc, `${TC('006')} บันทึกโดยไม่กรอกช่อง`, rows, 'left');
      });
    }

    // ---------------- TC-002 บันทึกพร้อมข้อความ แล้วเปิดใหม่ข้อความเดิม
    if (runs('002')) {
      await startClip(dc, 'TC-002');
      let saved = false;
      await d.soft(`${TC('002')} ขั้น 2–3 เลือก ${IPD} พิมพ์ข้อความ + ช่องบังคับ → บันทึกฉบับร่าง`, async () => {
        await reset(dc);
        await choose(dc, IPD);
        await fillRequired(dc);
        await noteBox(dc).scrollIntoViewIfNeeded();
        await noteBox(dc).click();
        await noteBox(dc).fill('');
        await noteBox(dc).pressSequentially(NOTE_TEXT, { delay: 30 });
        await expect(noteBox(dc)).toHaveValue(NOTE_TEXT);
        await markEvidence(filled(noteItem(dc), 'ข้อความ Free Text'), clicked(dc.getByTestId('er-disposition-save-draft'), 'บันทึกฉบับร่าง'));
        await snapEvidence(dc, 'TC-002 ก่อนกด — พิมพ์ข้อความ');
        await clearEvidenceMarks(dc);
        await saveDispositionDraft(dc);
        saved = true;
        const toast = dc.getByText(SAVED_TOAST).first();
        await toast.waitFor({ timeout: 8_000 });
        await toast.hover({ trial: true }).catch(() => undefined);
        await markEvidence(alerted(toast, SAVED_TOAST));
        await snapEvidence(dc, 'TC-002 หลังกด — บันทึกสำเร็จ');
      });
      await d.soft(`${TC('002')} ขั้น 4 โหลดหน้าใหม่ เปิด Disposition — ช่อง Free Text แสดงข้อความเดิมครบ`, async () => {
        await reset(dc);
        await dc.reload({ waitUntil: 'domcontentloaded' });
        await expect(main(dc).getByText(`HN ${v.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
        await openDispositionPanel(dc);
        const visible = await noteBox(dc).isVisible();
        const value = visible ? await noteBox(dc).inputValue() : '';
        const api = await apiLatest(dc, dAuth, v.en);
        const rows = [
          row('บันทึกฉบับร่าง', 'สำเร็จ', saved ? 'สำเร็จ' : 'ไม่สำเร็จ'),
          row('วิธีจำหน่ายหลังเปิดใหม่', IPD, (await radio(dc, IPD).isChecked()) ? IPD : 'ไม่ใช่ IPD'),
          row('ข้อความในช่อง Free Text', NOTE_TEXT, visible ? value || '(ว่าง)' : 'ไม่มีช่อง'),
          row('จำนวนตัวอักษร', String(NOTE_TEXT.length), String(value.length)),
          info('API dischargeTypeNote', shownNote(api?.dischargeTypeNote)),
        ];
        if (visible) await noteItem(dc).scrollIntoViewIfNeeded();
        await markEvidence(expected(visible ? noteItem(dc) : typeFields(dc), value === NOTE_TEXT ? 'ข้อความเดิมครบ' : `ข้อความเดิม · จริง: ${value || 'ว่าง'}`));
        await holdForClip(dc, 2_000); // รอบ 4: กรอบท้ายคลิปอยู่แค่ 0.5 วิ (Sub Agent) — ช่วงโหลดหน้าใหม่จอขาว ~23 วิ ตัดด้วย trim-clip ก่อนแนบ
        await verdict(dc, `${TC('002')} หลังโหลดหน้าใหม่`, rows, 'left');
      });
    }

    // ---------------- TC-003 ลงนาม → พิมพ์สรุปการจำหน่าย → PDF มีข้อความ
    if (runs('003')) {
      await startClip(dc, 'TC-003');
      let pdf: Buffer | undefined;
      await d.soft(`${TC('003')} ขั้น 2–3 ${IPD} + ข้อความ Free Text + ช่องบังคับ → ลงนาม`, async () => {
        await reset(dc);
        if (await dc.getByTestId('er-disposition-reopen').isVisible()) await reopenDisposition(dc);
        await choose(dc, IPD);
        await fillRequired(dc);
        if ((await noteBox(dc).inputValue()) !== NOTE_TEXT) {
          await noteBox(dc).fill('');
          await noteBox(dc).pressSequentially(NOTE_TEXT, { delay: 30 });
        }
        await noteBox(dc).scrollIntoViewIfNeeded();
        const sign = dc.getByTestId('er-disposition-finalize');
        await expect(sign).toBeEnabled({ timeout: 30_000 });
        await markEvidence(filled(noteItem(dc), 'ข้อความ Free Text'), clicked(sign, 'ลงนาม'));
        await snapEvidence(dc, 'TC-003 ก่อนกด — ลงนาม');
        await clearEvidenceMarks(dc);
        await signDisposition(dc);
        const toast = dc.getByText('ลงนามการจำหน่ายผู้ป่วย ER แล้ว').first();
        await toast.hover({ trial: true }).catch(() => undefined);
        await markEvidence(alerted(toast, 'ลงนามแล้ว')).catch(() => undefined);
        await snapEvidence(dc, 'TC-003 หลังกด — ลงนามสำเร็จ');
      });
      await d.soft(`${TC('003')} ขั้น 4 กด พิมพ์สรุปการจำหน่าย → PDF`, async () => {
        await reset(dc);
        const print = dsDispositionPrintButton(dc);
        await print.scrollIntoViewIfNeeded();
        await expect(print).toBeEnabled({ timeout: 30_000 });
        await markEvidence(clicked(print, 'พิมพ์สรุปการจำหน่าย'));
        await snapEvidence(dc, 'TC-003 ก่อนกด — พิมพ์สรุปการจำหน่าย');
        await clearEvidenceMarks(dc);
        const since = Date.now();
        await print.click();
        const got = await docs.next(DS_PDF_API, since, 90_000);
        expect(got.error, 'สร้าง PDF ต้องไม่ error').toBeUndefined();
        pdf = got.files[0].data;
        fs.writeFileSync(test.info().outputPath('discharge-summary.pdf'), pdf);
      });
      await d.soft(`${TC('003')} Expected PDF แสดงวิธีการจำหน่าย ${IPD} + ข้อความ Free Text ครบ`, async () => {
        expect(pdf, 'ต้องได้ PDF จากขั้นก่อน').toBeTruthy();
        const ds = await readDsPdf(pdf!);
        fs.writeFileSync(test.info().outputPath('discharge-summary-lines.txt'), ds.lines.map((l) => `p${l.page} y${l.y}  ${l.text}`).join('\n'));
        // ข้อความไทยจาก PDF วรรณยุกต์เพี้ยน → เทียบด้วย thaiKey · ข้อความยาวอาจตัดขึ้นบรรทัดใหม่ → ลองรวม 2 บรรทัดติดกัน
        const key = thaiKey(NOTE_TEXT).replace(/\s/g, '');
        // ค้นทีละบรรทัดก่อน (รอบ 4: ค้นแบบรวม 2 บรรทัดก่อนแล้วได้บรรทัดก่อนหน้า "[ ] เสียชีวิต …" แทนบรรทัดจริง y788)
        let hit: DsLine | undefined = ds.lines.find((l) => l.key.replace(/\s/g, '').includes(key));
        for (let i = 0; i < ds.lines.length && !hit; i++) {
          const two = ds.lines[i].key.replace(/\s/g, '') + (ds.lines[i + 1]?.key.replace(/\s/g, '') ?? '');
          if (two.includes(key)) hit = ds.lines[i + 1] ?? ds.lines[i];
        }
        const noteShown = hit ? norm(hit.text.replace(/^.*?:\s*/, '')) : '';
        const typeLine = dsFind(ds, /วิธีการจ.?าหน่าย|วิธีจ.?าหน่าย/);
        const ipdLine = dsFind(ds, thaiKey(IPD).replace(/\s/g, '')) ?? dsFindLoose(ds, 'IPD');
        const ipdBox = ipdLine ? dsCheckboxes([ipdLine]).find((c) => /IPD|Admit/i.test(c.label)) : undefined;
        const ipdChecked = !!ipdBox?.checked;
        d.note('PDF', `${ds.pages} หน้า · บรรทัดข้อความ Free Text: ${hit ? `p${hit.page} y${hit.y} "${hit.text}"` : 'ไม่พบ'} · บรรทัด IPD: ${ipdLine ? `"${ipdLine.text}"` : 'ไม่พบ'}`);
        const overlay = await showDs(dc, pdf!, 'สรุปการจำหน่าย (PDF จากปุ่ม พิมพ์สรุปการจำหน่าย)', (hit ?? ipdLine ?? typeLine)?.page ?? 1, hit ?? ipdLine ?? typeLine);
        // กรอบบน PDF: ตัวเลือก IPD ตีที่ชิ้นข้อความที่มีคำ IPD · บรรทัดหมายเหตุตีเป็นแถบตามตำแหน่ง y (ชื่อชิ้นข้อความใน overlay ไม่ตรงกับบรรทัดที่รวมแล้ว)
        const marks: [Locator | undefined, string][] = [];
        if (ipdLine) marks.push([(await dsLineBox(overlay, /\[X\]\s*.*IPD/)) ?? (await dsLineBox(overlay, /IPD/)) ?? (await dsBand(overlay, ipdLine.y - 11, ipdLine.y + 4, 'ipd')), `[X] ${IPD}`]);
        if (hit) marks.push([await dsBand(overlay, hit.y - 11, hit.y + 4, 'note', 18, 420), 'หมายเหตุวิธีการจำหน่าย = ข้อความ Free Text']);
        await markPdf(overlay, marks);
        const rows = [
          row('วิธีการจำหน่ายใน PDF', `[X] ${IPD}`, ipdLine ? (ipdChecked ? `[X] ${IPD}` : norm(ipdLine.text).slice(0, 60)) : 'ไม่พบ', ipdChecked),
          row('ข้อความ Free Text ใน PDF', NOTE_TEXT, hit ? noteShown : 'ไม่พบ', !!hit),
          info('หัวบรรทัดใน PDF', hit ? norm(hit.text.split(':')[0]) : '-'),
          info('หน้า / ตำแหน่ง', hit ? `หน้า ${hit.page} · y ${hit.y}` : '-'),
          info('หมายเหตุการเทียบ', 'ข้อความไทยจาก PDF วรรณยุกต์ / สระเพี้ยน (ฟอนต์) — เทียบแบบตัดวรรณยุกต์ · ภาพ PDF ด้านขวาแสดงข้อความจริง'),
        ];
        await verdict(dc, `${TC('003')} เอกสารสรุปการจำหน่าย`, rows, 'left');
      });
    }

    await startClip(dc, 'after');
    r.finish();
    d.finish();
  });

  // ท้ายงาน: ปิด Visit ผู้ป่วยในไฟล์ state ที่การเงิน (แบบการ์ด Prod ก่อนหน้า — หลังเก็บหลักฐานครบ)
  test('ปิด Visit ผู้ป่วย AUTO ของ SBH-4253 ท้ายงาน', { tag: ['@SBH-4253-CLOSE'], annotation: [linear] }, async ({ page }) => {
    const { note } = makeRunner(page);
    for (const [key, v] of Object.entries(loadState())) {
      const r = await closeVisitAtCashier(page, v.hn, v.vn).then((c) => c.result, (e: Error) => `ไม่สำเร็จ — ${e.message.split('\n')[0]}`);
      note(`ปิด Visit ${key}`, `HN ${v.hn} · ${v.vn} — ${r}`);
    }
  });
});

/** หาแบบหลวม (ไม่ตัดวรรณยุกต์) เผื่อชื่อตัวเลือกใน PDF เป็นอังกฤษ */
function dsFindLoose(ds: { lines: DsLine[] }, text: string): DsLine | undefined {
  return ds.lines.find((l) => l.text.includes(text));
}
