import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow, type EvidenceMark } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-4251 [ER][ Overview ] ปรับ Fast track — Dev-X (ผู้ใช้สั่ง 19 พ.ย. 2026 "ทดสอบการ์ด SBH-4251 บน Dev-X … ลงผล+ปรับสถานะ สร้างคนไข้ตามที่ต้องใช้งานได้เลย")
// EXE SBH-4289 → HPY SBH-4290 (TC 001–007) · EDG SBH-4291 (TC 008)
// หน้าจอ Dev-X 19 พ.ย. (index-ClK3Zr40.js deploy 18:22 · ErTriageForm-CC-ij-_5.js) — การ์ด "การจำแนกผู้ป่วย" = <er-trauma-classification-v1> (radiogroup ประเภทฉุกเฉิน: Non-Trauma at0004 / Trauma at0003)
//   แล้วตามด้วย <er-fast-track-screening-v1> (select.er-fast-track__select) · ตัวเลือก Fast Track ตามประเภทมาจาก GET /cortex-api/er/fast-track-settings
//   (choicesByTraumaStatus: at0003 → [at0011 Trauma Fast Track] default at0011 · at0004 → [not-suspected, Stroke, STEMI / ACS, Sepsis] default not-suspected)
// รายการตัวเลือกของ <select> แบบ native ไม่ติดในภาพหน้าจอ → อ่านจาก option ของ select แสดงเป็นตารางเทียบ
// 1 เทส = 1 ผู้ป่วย (R9) · ผู้ป่วย AUTO ใหม่ (R10) · คลิป 1 ไฟล์ต่อ TC (R61 · หน้าต่างแพทย์ = clip-TC-0xx ใน video-Doctor) · TC ไม่ผ่านไม่หยุดเทส (soft)
//   A  @SBH-4251-A  ผู้ป่วย ER A (ยังไม่คัดกรอง) · Nurse: TC-001 → 003 → 004 → 006 → 005 → 007 (บันทึก) · Doctor: TC-007 ขั้น 4 + TC-002
//   B  @SBH-4251-B  ผู้ป่วย ER B (ยังไม่คัดกรอง) · Nurse: TC-008 (ไม่บันทึก)
// ทำต่อ: SBH4251_<A|B>=HN,VN,EN = ใช้ผู้ป่วยเดิม · SBH4251_KEEP=1 = ไม่ปิด Visit ท้ายเทส
// รัน: npx playwright test --headed --grep "@SBH-4251-A( |$)"

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = { 1: 'SBH-4292', 2: 'SBH-4293', 3: 'SBH-4294', 4: 'SBH-4295', 5: 'SBH-4296', 6: 'SBH-4297', 7: 'SBH-4298', 8: 'SBH-4299' };
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = (key: string, ...tcs: number[]) => ({ tag: ['@SBH-4251', `@SBH-4251-${key}`, ...tcs.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-4251'), ...tcs.map((n) => linear(ISSUE[n]))] });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);

const TRAUMA_FT = 'Trauma Fast Track';
const NOT_SUSPECT = 'Not Suspect Fast Track';
const OTHER_FT = ['Stroke Fast Track', 'STEMI / ACS Fast Track', 'Sepsis Fast Track'];
const SAVES = /\/cortex-api\/clinical-form-groups\/[^/]+\/saves$/;

const STATE_FILE = path.resolve(`.cache/4251/state-${SYSTEM}.json`);
const readState = (): Record<string, ErVisit> => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
function remember(key: string, v: ErVisit) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ ...readState(), [key]: v }, null, 2));
}
function reuse(key: string): ErVisit | null {
  const env = process.env[`SBH4251_${key}`]?.split(',');
  return env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] } : null;
}

// ------------------------------------------------------------------------------------------------
// ส่วนการจำแนกผู้ป่วย (ใช้ได้ทั้งแผงคัดกรอง และแผง ER Physician Note)
const typeGroup = (scope: Locator) => scope.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first();
const typeOption = (scope: Locator, name: 'Trauma' | 'Non-Trauma') => typeGroup(scope).getByText(name, { exact: true });
const ftBox = (scope: Locator) => scope.locator('.er-fast-track').first();
const ftSelect = (scope: Locator) => scope.locator('select.er-fast-track__select').first();
const classCard = (scope: Locator) => scope.locator('[class*="_groupCard_"], .ant-collapse-item').filter({ has: scope.page().getByText('การจำแนกผู้ป่วย', { exact: true }) }).last();

type Classification = { type: string; ft: string; options: string[] };
async function readClassification(scope: Locator): Promise<Classification> {
  const checked = typeGroup(scope).locator('input[type=radio]:checked').first();
  const type = await checked.evaluate((el) => (el.closest('label')?.textContent ?? '').trim()).catch(() => '(ไม่มี)');
  const ft = await ftSelect(scope).evaluate((el) => { const s = el as HTMLSelectElement; return s.options[s.selectedIndex]?.text?.trim() ?? '(ไม่มี)'; }).catch(() => '(อ่านไม่ได้)');
  const options = (await ftSelect(scope).locator('option').allTextContents().catch(() => [] as string[])).map((s) => s.trim()).filter(Boolean);
  return { type: type || '(ไม่มี)', ft, options };
}

/** ตำแหน่ง ประเภทฉุกเฉิน เทียบกับ Suspect Fast Track Type (บนจอ + ลำดับใน DOM) */
async function orderRows(scope: Locator): Promise<CompareRow[]> {
  const t = await typeGroup(scope).boundingBox();
  const f = await ftBox(scope).boundingBox();
  const domFirst = await scope.locator('er-trauma-classification-v1').first().evaluate((tr) => {
    const ft = document.querySelector('er-fast-track-screening-v1');
    // หา er-fast-track-screening-v1 ที่อยู่การ์ดเดียวกัน
    const card = tr.closest('[class*="_groupCard_"], .ant-collapse-item') ?? tr.parentElement;
    const own = card?.querySelector('er-fast-track-screening-v1') ?? ft;
    return own ? !!(tr.compareDocumentPosition(own) & Node.DOCUMENT_POSITION_FOLLOWING) : false;
  }).catch(() => false);
  const left = !!t && !!f && t.x + t.width <= f.x + 1 && Math.abs(t.y + t.height / 2 - (f.y + f.height / 2)) < 60;
  const pos = (b: { x: number; y: number } | null) => (b ? `x ${Math.round(b.x)} · y ${Math.round(b.y)}` : '-');
  return [
    { label: 'ตำแหน่งบนจอ', values: ['ประเภทฉุกเฉิน อยู่ซ้าย (ก่อน) Fast Track', `ประเภทฉุกเฉิน ${pos(t)} · Fast Track ${pos(f)} → ${left ? 'ซ้าย (ก่อน)' : 'ไม่ได้อยู่ก่อน'}`], same: left },
    { label: 'ลำดับในฟอร์ม', values: ['er-trauma-classification ก่อน er-fast-track-screening', domFirst ? 'trauma-classification → fast-track-screening' : 'fast-track-screening มาก่อน'], same: domFirst },
  ];
}

/** ตัวเลือก Fast Track เทียบกับที่ต้องมี / ต้องไม่มี */
function optionRows(c: Classification, must: string[], mustNot: string[]): CompareRow[] {
  return [
    ...must.map((o) => ({ label: `มี "${o}"`, values: ['มี', c.options.includes(o) ? 'มี' : 'ไม่มี'], same: c.options.includes(o) })),
    ...mustNot.map((o) => ({ label: `ไม่มี "${o}"`, values: ['ไม่มี', c.options.includes(o) ? 'มี' : 'ไม่มี'], same: !c.options.includes(o) })),
    { label: 'ตัวเลือกทั้งหมดในรายการ', values: ['-', c.options.join(' · ') || '(ว่าง)'], same: true },
  ];
}

async function markInView(first: EvidenceMark, ...rest: EvidenceMark[]) {
  await first.target.first().evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await first.target.page().waitForTimeout(800);
  // ตำแหน่งทุกกรอบต้องนิ่ง (ต่างกันไม่เกิน 1 px ใน 2 ครั้งที่อ่านห่าง 500 ms) ก่อนวาด
  const boxes = async () => Promise.all([first, ...rest].map((m) => m.target.first().boundingBox().catch(() => null)));
  let prev = await boxes();
  for (let i = 0; i < 12; i++) {
    await first.target.page().waitForTimeout(500);
    const now = await boxes();
    const same = now.every((b, k) => { const p = prev[k]; return (!b && !p) || (!!b && !!p && Math.abs(b.y - p.y) <= 1 && Math.abs(b.height - p.height) <= 1); });
    prev = now;
    if (same) break;
  }
  await markEvidence(first, ...rest);
}

// ------------------------------------------------------------------------------------------------
async function openAs(browser: Browser, role: 'Nurse' | 'Doctor'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, role);
  return page;
}

/** ER Dashboard → กด Patient Card → หน้าผู้ป่วย · ไม่เห็นการ์ดใน 60 วิ → เปิดด้วย URL + จด */
async function openFromBoard(page: Page, visit: ErVisit, say: (t: string, d: string) => void) {
  for (let i = 1; ; i++) {
    try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; await page.waitForTimeout(5_000); }
  }
  const target = page.getByRole('main').getByText(`HN: ${visit.hn}`, { exact: true }).first();
  if (await target.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false)) {
    await target.scrollIntoViewIfNeeded();
    await markEvidence(clicked(target, 'Patient Card'));
    await snapEvidence(page, `ก่อนกด — Patient Card ${visit.hn}`);
    await clearEvidenceMarks(page);
    await target.click();
    await expect(page.getByRole('main').getByText(`HN ${visit.hn}`, { exact: true }).first(), 'ต้องเปิดหน้าผู้ป่วย').toBeVisible({ timeout: 90_000 });
  } else {
    say('หมายเหตุ', `ไม่เห็นการ์ด HN ${visit.hn} บน ER Dashboard ใน 60 วิ → เปิดหน้าผู้ป่วยด้วย URL`);
    await gotoVisit(page, visit);
  }
}

/**
 * ฟอร์มย่อยขึ้น "ไม่สามารถแสดงฟอร์มได้" (dev-x 19 พ.ย. 19:04 รอบ 3: GCS / MEWS / ระดับความเร่งด่วน + แถบ "กำลังรอการเชื่อมต่อตัวกรอกข้อมูล…")
 * → กด ดาวน์โหลดอีกครั้ง วนจนครบ · 60 วิยังไม่ครบ → โหลดหน้า Visit ใหม่ (ไม่เกิน 3 รอบ) · จดลง annotation
 */
async function ensureSubforms(page: Page, visit: ErVisit, ready: () => Locator, say: (t: string, d: string) => void) {
  const main = page.getByRole('main');
  const broken = main.getByText('ไม่สามารถแสดงฟอร์มได้');
  for (let round = 1; round <= 3; round++) {
    const ok = await expect(async () => {
      const retry = main.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
      for (let i = await retry.count(); i > 0; i--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
      await expect(broken).toHaveCount(0, { timeout: 8_000 });
      await expect(ready()).toBeVisible({ timeout: 8_000 });
    }).toPass({ timeout: 60_000 }).then(() => true, () => false);
    if (ok) {
      if (round > 1) say('ฟอร์มย่อยโหลดไม่ขึ้น', `โหลดหน้าใหม่ ${round - 1} รอบแล้วขึ้นครบ`);
      return;
    }
    say('ฟอร์มย่อยโหลดไม่ขึ้น', `รอบ ${round}: ยังมี "ไม่สามารถแสดงฟอร์มได้" ${await broken.count()} ส่วน หลังกด ดาวน์โหลดอีกครั้ง 60 วิ → โหลดหน้าใหม่`);
    await gotoVisit(page, visit);
  }
}

/** หน้าต่าง Nurse: รอฟอร์มคัดกรอง ER โหลดส่วนการจำแนกผู้ป่วย + ฟอร์มย่อยครบ */
async function waitTriageForm(nurse: Page, visit: ErVisit, say: (t: string, d: string) => void) {
  await ensureSubforms(nurse, visit, () => erTriagePanel(nurse).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }), say);
  const panel = erTriagePanel(nurse);
  if (!(await typeGroup(panel).isVisible().catch(() => false))) {
    const tab = nurse.getByRole('main').getByText('คัดกรอง ER', { exact: true }).first();
    if (await tab.isVisible().catch(() => false)) await tab.click();
  }
  await expect(typeGroup(panel), 'ฟอร์มคัดกรอง ER ต้องโหลดส่วนประเภทฉุกเฉิน').toBeVisible({ timeout: 120_000 });
  await expect(ftSelect(panel), 'ฟอร์มคัดกรอง ER ต้องโหลดส่วน Suspect Fast Track Type').toBeVisible({ timeout: 120_000 });
  await expect(ftSelect(panel).locator('option').first(), 'ตัวเลือก Fast Track ต้องโหลด').toBeAttached({ timeout: 60_000 });
  await nurse.waitForTimeout(2_500);
  return panel;
}

/** ผู้ป่วย AUTO ใหม่ + Visit ER (ยังไม่คัดกรอง) — แล้วกลับ ER Dashboard (กันร่างชนกับหน้าต่าง Nurse) */
async function prepareEr(page: Page, key: 'A' | 'B', say: (t: string, d: string) => void): Promise<ErVisit> {
  const old = reuse(key);
  if (old) {
    say(`ผู้ป่วย ER ${key}`, `ใช้รายเดิม HN ${old.hn} · ${old.vn} · ${old.en}`);
    return old;
  }
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ER ${key} AUTO ใหม่ + เปิด Visit ER (ยังไม่คัดกรอง)`, async () => {
    for (let i = 1; ; i++) {
      try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; await page.waitForTimeout(5_000); }
    }
    const patient = newTestPatient(`Ft${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    remember(key, visit);
    say(`ผู้ป่วย ER ${key}`, `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ยังไม่คัดกรอง · ใช้ซ้ำ: SBH4251_${key}=${visit.hn},${visit.vn},${visit.en}`);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    await gotoErDashboard(page).catch(() => undefined);
    return visit;
  });
}

async function closeAll(page: Page, visits: ErVisit[]) {
  if (process.env.SBH4251_KEEP) {
    for (const v of visits) console.log(`    หลังเทส: ไม่ปิด Visit (KEEP) HN ${v.hn} · ${v.vn} · ${v.en}`);
    return;
  }
  for (const v of visits) {
    const result = await closeVisitAtCashier(page, v.hn, v.vn).then(
      (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
      (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
    );
    test.info().annotations.push({ type: 'หลังเทส', description: `HN ${v.hn} · ${v.vn} · ${v.en}: ${result}` });
    console.log(`    หลังเทส: HN ${v.hn} · ${v.vn} · ${v.en}: ${result}`);
  }
}

async function closeWindows(windows: Page[]) {
  for (const w of windows) {
    await hideCompareTable(w).catch(() => undefined);
    await finishVideo(w).catch(() => undefined);
    await w.context().close().catch(() => undefined);
  }
}

/** เลือกประเภทฉุกเฉิน (คลิกที่ป้าย) แล้วรอค่า Fast Track เปลี่ยนนิ่ง */
async function chooseType(scope: Locator, name: 'Trauma' | 'Non-Trauma') {
  await typeOption(scope, name).click();
  await expect(typeGroup(scope).locator('input[type=radio]:checked').first(), `ต้องเลือก ${name} ได้`).toHaveValue(name === 'Trauma' ? 'at0003' : 'at0004');
  await scope.page().waitForTimeout(2_000);
  await settle(scope);
}

/**
 * รอกล่องประเภทฉุกเฉิน / Fast Track หยุดขยับ — เลือก Trauma แล้วช่อง "คัดกรองพิเศษ" โผล่ การ์ดขยายตามหลัง
 * (รอบ 1 / 4 วันที่ 19 พ.ย.: ตีกรอบ TC-003 ขั้น 4 ระหว่างการ์ดยังขยาย → กรอบสูงเกินช่อง ป้ายทับคำ "Trauma")
 */
async function settle(scope: Locator) {
  const read = async () => JSON.stringify([await typeGroup(scope).boundingBox().catch(() => null), await ftBox(scope).boundingBox().catch(() => null)]);
  let last = await read();
  for (let i = 0; i < 20; i++) {
    await scope.page().waitForTimeout(400);
    const now = await read();
    if (now === last) return;
    last = now;
  }
}

// ================================================================================================
test.describe(`SBH-4251 Fast Track ตามประเภทฉุกเฉิน Trauma / Non-Trauma (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 1_800_000 });

  test('A: TC-001 · 003 · 004 · 006 · 005 · 007 · 002 ฟอร์มคัดกรอง ER + ER Physician Note (ผู้ป่วย ER A)', meta('A', 1, 3, 4, 6, 5, 7, 2), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'A', note);
      if (!reuse('A')) made.push(visit);
      const nurse = await openAs(browser, 'Nurse');
      windows.push(nurse);
      const n = makeRunner(nurse);
      const panel = () => erTriagePanel(nurse);

      // ─── TC-001
      await startClip(nurse, tcId(1));
      await n.soft(`${TC(1)} ขั้น 1 พยาบาล ห้องฉุกเฉิน > กด Patient Card ผู้ป่วย ER A (ยังไม่คัดกรอง · HN ${visit.hn}) > ฟอร์มคัดกรอง ER`, async () => {
        await openFromBoard(nurse, visit, n.note);
        await waitTriageForm(nurse, visit, n.note);
        await markInView(expected(classCard(panel()), 'การจำแนกผู้ป่วย'));
      });
      await n.soft(`${TC(1)} ขั้น 2 ประเภทฉุกเฉิน Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type`, async () => {
        const rows = await orderRows(panel());
        await typeGroup(panel()).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await nurse.waitForTimeout(600);
        const ok = rows.every((r) => r.same);
        await markEvidence(expected(typeGroup(panel()), ok ? '1. ประเภทฉุกเฉิน (ก่อน)' : 'อยู่ก่อน Fast Track · จริง: ไม่ได้อยู่ก่อน'), expected(ftBox(panel()), ok ? '2. Suspect Fast Track Type' : undefined));
        await showCompareTable(nurse, `${ISSUE[1]} ${tcId(1)} ลำดับในส่วนการจำแนกผู้ป่วย (ฟอร์มคัดกรอง ER)`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '1100px' });
        expect(bad(rows), 'ประเภทฉุกเฉินต้องอยู่ก่อน Suspect Fast Track Type').toEqual([]);
      });
      await hideCompareTable(nurse);

      // ─── TC-003
      await startClip(nurse, tcId(3));
      await n.soft(`${TC(3)} ขั้น 2 ค่าตั้งต้น ประเภท Non-Trauma · Suspect Fast Track Type = Not Suspect Fast Track`, async () => {
        const c = await readClassification(panel());
        await markInView(filled(typeGroup(panel()), `ตั้งต้น ${c.type}`), filled(ftBox(panel()), `ตั้งต้น ${c.ft}`));
        expect(c.type, 'ค่าตั้งต้นประเภทฉุกเฉิน').toBe('Non-Trauma');
        expect(c.ft, 'ค่าตั้งต้น Fast Track').toBe(NOT_SUSPECT);
      });
      await n.soft(`${TC(3)} ขั้น 3 เลือกประเภทฉุกเฉิน Trauma`, async () => {
        await markInView(clicked(typeOption(panel(), 'Trauma'), 'Trauma'));
        await snapEvidence(nurse, 'ก่อนกด — Trauma');
        await clearEvidenceMarks(nurse);
        await chooseType(panel(), 'Trauma');
      });
      await n.soft(`${TC(3)} ขั้น 4 Suspect Fast Track Type เปลี่ยนเป็น Trauma Fast Track เอง`, async () => {
        const c = await readClassification(panel());
        const rows: CompareRow[] = [
          { label: 'ประเภทฉุกเฉิน', values: ['Trauma', c.type], same: c.type === 'Trauma' },
          { label: 'Suspect Fast Track Type', values: [TRAUMA_FT, c.ft], same: c.ft === TRAUMA_FT },
        ];
        await markInView(expected(ftBox(panel()), c.ft === TRAUMA_FT ? TRAUMA_FT : `${TRAUMA_FT} · จริง: ${c.ft}`), clicked(typeGroup(panel()), 'Trauma'));
        await showCompareTable(nurse, `${ISSUE[3]} ${tcId(3)} หลังเลือก Trauma (ไม่ได้เลือก Fast Track เอง)`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(nurse);

      // ─── TC-004
      await startClip(nurse, tcId(4));
      await n.soft(`${TC(4)} ขั้น 1-2 ประเภท Trauma > รายการ Suspect Fast Track Type มีแค่ Trauma Fast Track`, async () => {
        const c = await readClassification(panel());
        const rows = [{ label: 'ประเภทฉุกเฉิน', values: ['Trauma', c.type], same: c.type === 'Trauma' }, ...optionRows(c, [TRAUMA_FT], OTHER_FT)];
        await ftSelect(panel()).focus();
        await markInView(expected(ftBox(panel()), bad(rows).length ? `ไม่มี Fast Track อื่น · จริง: ${c.options.join(', ')}` : `ตัวเลือก: ${c.options.join(', ')}`), filled(typeGroup(panel()), 'Trauma'));
        await showCompareTable(nurse, `${ISSUE[4]} ${tcId(4)} ตัวเลือกใน Suspect Fast Track Type (อ่านจากรายการของช่อง)`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '1000px' });
        expect(bad(rows)).toEqual([]);
        n.note(`${tcId(4)} ตัวเลือก`, `ประเภท Trauma → ${c.options.join(' · ')}`);
      });
      await hideCompareTable(nurse);

      // ─── TC-006
      await startClip(nurse, tcId(6));
      await n.soft(`${TC(6)} ขั้น 1 ต่อจาก TC-004: ประเภท Trauma · Fast Track = Trauma Fast Track`, async () => {
        const c = await readClassification(panel());
        await markInView(filled(typeGroup(panel()), c.type), filled(ftBox(panel()), c.ft));
        expect(c.ft).toBe(TRAUMA_FT);
      });
      await n.soft(`${TC(6)} ขั้น 2 เลือกประเภทฉุกเฉิน Non-Trauma`, async () => {
        await markInView(clicked(typeOption(panel(), 'Non-Trauma'), 'Non-Trauma'));
        await snapEvidence(nurse, 'ก่อนกด — Non-Trauma');
        await clearEvidenceMarks(nurse);
        await chooseType(panel(), 'Non-Trauma');
      });
      await n.soft(`${TC(6)} ขั้น 3 Suspect Fast Track Type กลับเป็น Not Suspect Fast Track`, async () => {
        const c = await readClassification(panel());
        const rows: CompareRow[] = [
          { label: 'ประเภทฉุกเฉิน', values: ['Non-Trauma', c.type], same: c.type === 'Non-Trauma' },
          { label: 'Suspect Fast Track Type', values: [`${NOT_SUSPECT} (เดิม ${TRAUMA_FT})`, c.ft], same: c.ft === NOT_SUSPECT },
        ];
        await markInView(expected(ftBox(panel()), c.ft === NOT_SUSPECT ? NOT_SUSPECT : `${NOT_SUSPECT} · จริง: ${c.ft}`), clicked(typeGroup(panel()), 'Non-Trauma'));
        await showCompareTable(nurse, `${ISSUE[6]} ${tcId(6)} หลังเปลี่ยน Trauma → Non-Trauma`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(nurse);

      // ─── TC-005
      await startClip(nurse, tcId(5));
      await n.soft(`${TC(5)} ขั้น 1-2 ต่อจาก TC-006 ประเภท Non-Trauma > รายการ Suspect Fast Track Type ไม่มี Trauma Fast Track`, async () => {
        const c = await readClassification(panel());
        const rows = [{ label: 'ประเภทฉุกเฉิน', values: ['Non-Trauma', c.type], same: c.type === 'Non-Trauma' }, ...optionRows(c, [NOT_SUSPECT, ...OTHER_FT], [TRAUMA_FT])];
        await ftSelect(panel()).focus();
        await markInView(expected(ftBox(panel()), bad(rows).length ? `ไม่มี Trauma Fast Track · จริง: ${c.options.join(', ')}` : `ไม่มี ${TRAUMA_FT}`), filled(typeGroup(panel()), 'Non-Trauma'));
        await showCompareTable(nurse, `${ISSUE[5]} ${tcId(5)} ตัวเลือกใน Suspect Fast Track Type หลังกลับเป็น Non-Trauma (อ่านจากรายการของช่อง)`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '1100px' });
        expect(bad(rows)).toEqual([]);
        n.note(`${tcId(5)} ตัวเลือก`, `ประเภท Non-Trauma → ${c.options.join(' · ')}`);
      });
      await hideCompareTable(nurse);

      // ─── TC-007 (Nurse ขั้น 1–3)
      await startClip(nurse, tcId(7));
      let savedBody = '';
      await n.soft(`${TC(7)} ขั้น 1 เลือกประเภทฉุกเฉิน Trauma (Fast Track ตั้งเป็น Trauma Fast Track เอง)`, async () => {
        await chooseType(panel(), 'Trauma');
        const c = await readClassification(panel());
        await markInView(clicked(typeGroup(panel()), 'Trauma'), expected(ftBox(panel()), c.ft === TRAUMA_FT ? TRAUMA_FT : `${TRAUMA_FT} · จริง: ${c.ft}`));
        expect(c.ft).toBe(TRAUMA_FT);
      });
      await n.soft(`${TC(7)} ขั้น 2 กรอกสัญญาณชีพครบชุด · GCS · Triage level 3 · โซน Urgency > กด บันทึก`, async () => {
        await fillErTriageForm(nurse, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
        const urgency = panel().locator('[class*="er-triage-zone-options"] button').filter({ hasText: /^\s*Urgency/ }).last();
        await urgency.scrollIntoViewIfNeeded();
        if ((await urgency.getAttribute('aria-pressed').catch(() => null)) !== 'true') await urgency.click();
        await expect(urgency).toHaveAttribute('aria-pressed', 'true');
        const save = panel().getByRole('button', { name: 'save บันทึก' }).first();
        await markInView(filled(classCard(panel()), 'Trauma · Trauma Fast Track'), clicked(save, 'บันทึก'));
        await snapEvidence(nurse, 'ก่อนกด — บันทึกคัดกรอง');
        await clearEvidenceMarks(nurse);
        const body = nurse.waitForRequest((r) => r.method() === 'POST' && SAVES.test(r.url()), { timeout: 150_000 }).then((r) => r.postData() ?? '').catch(() => '');
        const zoned = waitForApi(nurse, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
        await saveErTriageForm(nurse, `บันทึกคัดกรอง ${visit.en}`);
        await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน Urgency`);
        savedBody = await body;
        const toast = nurse.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /สำเร็จ/ }).last();
        // แจ้งเตือนอยู่บนจอสั้น (รอบ 2: หายระหว่าง hover → markEvidence ค้าง 20 วิ ขั้นล้มทั้งที่บันทึกได้) → ตีกรอบเฉพาะตอน hover ติด · พลาดไม่ทำให้ขั้นล้ม
        if (await toast.isVisible().catch(() => false) && (await toast.hover({ timeout: 2_000 }).then(() => true, () => false))) {
          await Promise.race([markEvidence(alerted(toast, 'บันทึกสำเร็จ')), nurse.waitForTimeout(4_000)]).catch(() => undefined);
        }
      });
      await n.soft(`${TC(7)} ขั้น 3 ข้อมูลคัดกรองที่บันทึก: ประเภท Trauma · Suspect Fast Track Type = Trauma Fast Track`, async () => {
        await clearEvidenceMarks(nurse);
        await nurse.waitForTimeout(3_000);
        const c = await readClassification(panel());
        const code = (k: string) => savedBody.match(new RegExp(`${k}\\|code":"([^"]+)"`))?.[1] ?? '-';
        const value = (k: string) => savedBody.match(new RegExp(`${k}\\|value":"([^"]+)"`))?.[1] ?? '-';
        const tCode = code('trauma_status'), tVal = value('trauma_status'), fCode = code('fast_track_type'), fVal = value('fast_track_type');
        const savedLine = panel().getByText(/บันทึกจากแบบฟอร์มนี้/).first();
        const rows: CompareRow[] = [
          { label: 'ฟอร์มหลังบันทึก: ประเภทฉุกเฉิน', values: ['Trauma', c.type], same: c.type === 'Trauma' },
          { label: 'ฟอร์มหลังบันทึก: Suspect Fast Track Type', values: [TRAUMA_FT, c.ft], same: c.ft === TRAUMA_FT },
          { label: 'ข้อมูลที่ส่งบันทึก: trauma_status', values: ['Trauma (at0003)', `${tVal} (${tCode})`], same: tCode === 'at0003' },
          { label: 'ข้อมูลที่ส่งบันทึก: fast_track_type', values: [`${TRAUMA_FT} (at0011)`, `${fVal} (${fCode})`], same: fCode === 'at0011' },
        ];
        await markInView(expected(classCard(panel()), 'บันทึกแล้ว: Trauma · Trauma Fast Track'), expected(savedLine, 'บันทึกจากแบบฟอร์มนี้'));
        await showCompareTable(nurse, `${ISSUE[7]} ${tcId(7)} ข้อมูลคัดกรองที่บันทึก (ฟอร์ม + POST …/saves)`, ['Expected', 'จริง'], rows, { side: 'bottom', width: '1100px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(nurse);
      await startClip(nurse, 'after');

      // ─── หน้าต่าง Doctor: TC-007 ขั้น 4 + TC-002
      const doc = await openAs(browser, 'Doctor');
      windows.push(doc);
      const d = makeRunner(doc);
      const pn = () => physicianNotePanel(doc);
      // ชื่อคลิปต้องไม่ซ้ำกับของหน้าต่าง Nurse (ไฟล์อยู่โฟลเดอร์เดียวกัน — รอบแรก 19 พ.ย. clip-TC-007 ของ Doctor เขียนทับของ Nurse)
      await startClip(doc, `${tcId(7)}-doctor`);
      await d.soft(`${TC(7)} ขั้น 4 แพทย์ ห้องฉุกเฉิน > เปิดผู้ป่วยรายเดิม (HN ${visit.hn}) > ER Physician Note ส่วนการจำแนกผู้ป่วย = Trauma · Trauma Fast Track`, async () => {
        await openFromBoard(doc, visit, d.note);
        await expect(pn().getByRole('heading', { name: 'ER Physician Note', exact: true }), 'แผงขวาต้องมีหัว ER Physician Note').toBeVisible({ timeout: 120_000 });
        await ensureSubforms(doc, visit, () => typeGroup(pn()), d.note);
        await expect(typeGroup(pn()), 'ER Physician Note ต้องโหลดส่วนการจำแนกผู้ป่วย').toBeVisible({ timeout: 150_000 });
        await expect(ftSelect(pn()).locator('option').first()).toBeAttached({ timeout: 60_000 });
        await doc.waitForTimeout(3_000);
        const c = await readClassification(pn());
        const rows: CompareRow[] = [
          { label: 'ER Physician Note: ประเภทฉุกเฉิน', values: ['Trauma', c.type], same: c.type === 'Trauma' },
          { label: 'ER Physician Note: Suspect Fast Track Type', values: [TRAUMA_FT, c.ft], same: c.ft === TRAUMA_FT },
        ];
        await markInView(expected(typeGroup(pn()), c.type === 'Trauma' ? 'Trauma' : `Trauma · จริง: ${c.type}`), expected(ftBox(pn()), c.ft === TRAUMA_FT ? TRAUMA_FT : `${TRAUMA_FT} · จริง: ${c.ft}`));
        await showCompareTable(doc, `${ISSUE[7]} ${tcId(7)} ER Physician Note แสดงค่าเดียวกับที่คัดกรอง`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '760px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);

      // ─── TC-002
      await startClip(doc, tcId(2));
      await d.soft(`${TC(2)} ขั้น 1-2 ER Physician Note (ผู้ป่วยคัดกรองแล้ว HN ${visit.hn}) > ส่วนการจำแนกผู้ป่วย: ประเภทฉุกเฉิน อยู่ก่อน Suspect Fast Track Type`, async () => {
        const rows = await orderRows(pn());
        await typeGroup(pn()).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await doc.waitForTimeout(600);
        const ok = rows.every((r) => r.same);
        await markEvidence(expected(typeGroup(pn()), ok ? '1. ประเภทฉุกเฉิน (ก่อน)' : 'อยู่ก่อน Fast Track · จริง: ไม่ได้อยู่ก่อน'), expected(ftBox(pn()), ok ? '2. Suspect Fast Track Type' : undefined));
        await showCompareTable(doc, `${ISSUE[2]} ${tcId(2)} ลำดับในส่วนการจำแนกผู้ป่วย (ER Physician Note)`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
        expect(bad(rows), 'ประเภทฉุกเฉินต้องอยู่ก่อน Suspect Fast Track Type').toEqual([]);
      });
      await hideCompareTable(doc);
      await startClip(doc, 'after-doctor');
      n.finish();
      d.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  // ปิด Visit ผู้ป่วย AUTO ที่ค้างจากรอบก่อน: SBH4251_CLOSE="HN,VN;HN,VN"
  test('CLOSE: ปิด Visit ผู้ป่วย AUTO ของรอบก่อน (Super_User)', { tag: ['@SBH-4251-CLOSE'] }, async ({ page }) => {
    const list = (process.env.SBH4251_CLOSE ?? '').split(';').filter(Boolean).map((p) => { const [hn, vn] = p.split(','); return { hn, vn, en: '' } as ErVisit; });
    await closeAll(page, list);
  });

  // ================================================================================================
  test('B: TC-008 เลือก Stroke Fast Track ไว้แล้วเปลี่ยนเป็น Trauma (ผู้ป่วย ER B)', meta('B', 8), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'B', note);
      if (!reuse('B')) made.push(visit);
      const nurse = await openAs(browser, 'Nurse');
      windows.push(nurse);
      const n = makeRunner(nurse);
      const panel = () => erTriagePanel(nurse);

      await startClip(nurse, tcId(8));
      await n.soft(`${TC(8)} ขั้น 1 พยาบาล ห้องฉุกเฉิน > กด Patient Card ผู้ป่วย ER B (ยังไม่คัดกรอง · HN ${visit.hn}) > ฟอร์มคัดกรอง ER`, async () => {
        await openFromBoard(nurse, visit, n.note);
        await waitTriageForm(nurse, visit, n.note);
        await markInView(expected(classCard(panel()), 'การจำแนกผู้ป่วย'));
      });
      await n.soft(`${TC(8)} ขั้น 2 ประเภท Non-Trauma > Suspect Fast Track Type เลือก Stroke Fast Track`, async () => {
        const c0 = await readClassification(panel());
        expect(c0.type, 'ค่าตั้งต้นประเภทฉุกเฉิน').toBe('Non-Trauma');
        await ftSelect(panel()).selectOption({ label: 'Stroke Fast Track' });
        await nurse.waitForTimeout(2_000);
        const c = await readClassification(panel());
        await markInView(filled(typeGroup(panel()), 'Non-Trauma'), filled(ftBox(panel()), c.ft));
        expect(c.ft).toBe('Stroke Fast Track');
      });
      await n.soft(`${TC(8)} ขั้น 3 เลือกประเภทฉุกเฉิน Trauma`, async () => {
        await clearEvidenceMarks(nurse);
        await markInView(clicked(typeOption(panel(), 'Trauma'), 'Trauma'), filled(ftBox(panel()), 'เดิม Stroke Fast Track'));
        await snapEvidence(nurse, 'ก่อนกด — Trauma');
        await clearEvidenceMarks(nurse);
        await chooseType(panel(), 'Trauma');
      });
      await n.soft(`${TC(8)} ขั้น 4 Suspect Fast Track Type เปลี่ยนจาก Stroke Fast Track เป็น Trauma Fast Track · ไม่เหลือ Stroke ค้าง`, async () => {
        const c = await readClassification(panel());
        const rows: CompareRow[] = [
          { label: 'ประเภทฉุกเฉิน', values: ['Trauma', c.type], same: c.type === 'Trauma' },
          { label: 'Suspect Fast Track Type', values: [`${TRAUMA_FT} (เดิม Stroke Fast Track)`, c.ft], same: c.ft === TRAUMA_FT },
          { label: 'ไม่เหลือ Stroke Fast Track ในรายการ', values: ['ไม่มี', c.options.includes('Stroke Fast Track') ? 'มี' : 'ไม่มี'], same: !c.options.includes('Stroke Fast Track') },
          { label: 'ตัวเลือกทั้งหมดในรายการ', values: ['-', c.options.join(' · ')], same: true },
        ];
        await markInView(expected(ftBox(panel()), c.ft === TRAUMA_FT ? TRAUMA_FT : `${TRAUMA_FT} · จริง: ${c.ft}`), clicked(typeGroup(panel()), 'Trauma'));
        await showCompareTable(nurse, `${ISSUE[8]} ${tcId(8)} Stroke Fast Track → เปลี่ยนประเภทเป็น Trauma`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '1000px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(nurse);
      await startClip(nurse, 'after');
      n.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });
});
