import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { recordNotices } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { openDoctorWindow } from '../../../helpers/functions/windows';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3935 [ER][Triage] ER Arrival ไม่แสดงใน Overview และประวัติการคัดกรอง (การ์ดบั๊ก · ตัวแก้ cortex-ui PR 2873)
// ชุด EXE SBH-4109 → HPY SBH-4110 (TC-001–006) · EDG SBH-4111 (TC-007–010) · TC-001 = SBH-4112 … TC-010 = SBH-4121 (เลขต่อกัน)
// 1 เทส = 1 ผู้ป่วย (R9) · ผู้ป่วย AUTO ใหม่ (R10 · ทิ้งไว้ R11) · คลิป 1 ไฟล์ต่อ 1 TC (R61) · TC ไม่ผ่านไม่หยุดเทส (soft)
//   ผู้ป่วย A (ยังไม่คัดกรอง): หน้าต่าง Nurse เล่น TC-006 → 001 (คัดกรอง) → 002 → 008 → 004 → 005 → 003 (003 ไว้ท้ายเพราะเปลี่ยนวิธีมาถึงเป็นรับ Refer)
//   ผู้ป่วย B: เตรียมด้วยหน้าหลัก (EMS · ALS → คัดกรอง → คัดกรองซ้ำ) → หน้าต่าง Nurse TC-007
//   ผู้ป่วย C: เตรียมด้วยหน้าหลัก (EMS · ALS → คัดกรอง) → หน้าต่าง Nurse TC-009 → หน้าต่าง Doctor TC-010 (ใช้แทน "ผู้ป่วย ER D" — เงื่อนไขเดียวกัน)
// หน้าจอ (dev-x 12 พ.ย. 2026 · สำรวจ mock-data/_explore-3935-*.spec.ts): region "ER Arrival" · ปุ่ม ant radio button (กดที่ label) ·
//   วิธีการมาถึง Walk-in / EMS / รับ Refer · ระดับความเร่งด่วน EMS ไม่ระบุ / ALS / BLS / ILS / FR · ผู้นำส่ง (Ant Select) · ข้อมูลก่อนถึงโรงพยาบาล (textarea · เก็บตอน blur) ·
//   เปลี่ยนค่า = PATCH /er/encounters/<EN>/registration-details ทันที · Doctor มี er:manage ไม่มี er-triage:edit
// ทำต่อรายเดิม: SBH3935_A / _B / _C = HN,VN,EN (A = คัดกรองแล้ว — ข้าม TC-006 / 001) · SBH3935_ONLY=TC-004,TC-005
// รัน (dev-x): npx playwright test --headed --grep @SBH-3935

const ISSUE: Record<number, string> = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, `SBH-${4112 + i}`]));
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = (...tcs: number[]) => ({ tag: ['@SBH-3935', ...tcs.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-3935'), ...tcs.map((n) => linear(ISSUE[n]))] });

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const TRIAGE_SAVED = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';
const T3 = '3 - หน่วยบริการการแพทย์ฉุกเฉิน (EMS ขึ้นทะเบียน)';
const T9 = /^\s*9 -/;
const PRE1 = 'AUTO-3935 ให้ O2 ระหว่างนำส่ง';
const PRE2 = 'AUTO-3935 แก้ไขจาก Overview';
/** ชื่อผู้นำส่งไม่มีรหัสนำหน้า (โหมดอ่านอาจไม่แสดงรหัส) */
const bare = (s: string) => s.replace(/^\s*\d+\s*-\s*/, '').trim();

const STATE_FILE = path.join('.cache', 'SBH-3935', `visits-${process.env.CORTEX_ENV ?? 'dev-x'}.json`);
function remember(key: string, v: ErVisit, name: string) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  let all: Record<string, unknown> = {};
  try { all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { /* ไฟล์ใหม่ */ }
  all[key] = { ...v, name, at: new Date().toISOString() };
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}
const fromEnv = (key: string): ErVisit | null => {
  const p = process.env[`SBH3935_${key}`]?.split(',');
  return p?.length === 3 ? { hn: p[0], vn: p[1], en: p[2] } : null;
};
const only = () => process.env.SBH3935_ONLY?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const runs = (n: number) => { const o = only(); return !o || o.includes(tcId(n)); };

// ------------------------------------------------------------------------------------------------
// ER Arrival
const arrivalRegion = (p: Page) => p.getByRole('main').getByRole('region', { name: 'ER Arrival' }).first();
const arrivalLabel = (region: Locator, name: string) => region.locator('label').filter({ hasText: new RegExp(`^\\s*${esc(name)}\\s*$`) }).first();
const regPatch = (p: Page, en: string, timeout = 30_000) =>
  p.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/er/encounters/${en}/registration-details`), { timeout });

type Arrival = { method: string; level: string; transporter: string; pre: string };
async function arrivalState(p: Page): Promise<Arrival> {
  const region = arrivalRegion(p);
  const checked = (await region.locator('label[class*="radio-button-wrapper-checked"]').allInnerTexts()).map(norm);
  const transporter = norm(await region.locator('.ant-select').first().innerText().catch(() => ''));
  const pre = norm(await region.locator('textarea').first().inputValue().catch(() => ''));
  return { method: checked[0] ?? '', level: checked[1] ?? '', transporter, pre };
}
/** กดตัวเลือก (วิธีการมาถึง / ระดับ EMS) → รอ PATCH registration-details สำเร็จ */
async function chooseArrival(p: Page, en: string, name: string) {
  const label = arrivalLabel(arrivalRegion(p), name);
  await label.scrollIntoViewIfNeeded();
  if (/checked/.test((await label.getAttribute('class')) ?? '')) return label;
  const patch = regPatch(p, en);
  await label.click();
  await expectOk(await patch, `ER Arrival เลือก ${name}`);
  await p.waitForTimeout(800);
  return label;
}
async function fillPre(p: Page, en: string, text: string) {
  const box = arrivalRegion(p).locator('textarea').first();
  await box.scrollIntoViewIfNeeded();
  const patch = regPatch(p, en);
  await box.fill(text);
  await box.press('Tab');
  await expectOk(await patch, 'ER Arrival ข้อมูลก่อนถึงโรงพยาบาล');
  return box;
}
async function chooseTransporter(p: Page, en: string, option: RegExp) {
  const select = arrivalRegion(p).locator('.ant-select').first();
  await select.scrollIntoViewIfNeeded();
  await select.click();
  const item = p.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option').filter({ hasText: option }).first();
  await expect(item, 'ต้องมีตัวเลือกผู้นำส่ง').toBeVisible({ timeout: 15_000 });
  const patch = regPatch(p, en);
  await item.click();
  await expectOk(await patch, 'ER Arrival ผู้นำส่ง');
  await p.waitForTimeout(800);
  return select;
}

// ------------------------------------------------------------------------------------------------
// คัดกรอง (ขั้นเตรียม / TC-001)
async function pickZone(p: Page, zone: string) {
  const button = erTriagePanel(p).locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  const observe = p.getByRole('dialog').filter({ hasText: 'workflow สังเกตอาการ' });
  if (await observe.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) await observe.getByRole('button', { name: 'ยืนยัน' }).click();
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
  return button;
}
async function waitFormReady(p: Page) {
  const panel = erTriagePanel(p);
  await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first())).toBeEditable({ timeout: 150_000 });
}
/** กรอกคัดกรอง ESI 3 + โซน Urgency → บันทึก → รอ POST triage-assessments + PATCH triage-result */
async function triage(p: Page, visit: ErVisit, first: boolean, beforeSave?: () => Promise<void>) {
  await fillErTriageForm(p, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: first });
  const zone = await pickZone(p, 'Urgency');
  if (beforeSave) {
    await markEvidence(filled(erTriagePanel(p).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }), 'ระดับความเร่งด่วน 3'), filled(zone, 'โซน Urgency'), clicked(erTriageSaveButton(p)));
    await beforeSave();
    await clearEvidenceMarks(p);
  }
  const anchor = p.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith(`/er/encounters/${visit.en}/triage-assessments`), { timeout: 150_000 });
  const zoned = p.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().endsWith(`/er/encounters/${visit.en}/triage-result`), { timeout: 150_000 });
  anchor.catch(() => undefined);
  zoned.catch(() => undefined);
  await saveErTriageForm(p, `บันทึกคัดกรอง ${visit.en}`);
  await expectOk(await anchor, `บันทึกประวัติการคัดกรอง ${visit.en}`);
  await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน`);
}

/** หน้าหลัก (Super_User): ลงทะเบียน AUTO ใหม่ + ER Arrival EMS · ALS + คัดกรอง (+ คัดกรองซ้ำ) */
async function prepare(page: Page, key: string, retriage: boolean, note: (t: string, d: string) => void): Promise<ErVisit> {
  const old = fromEnv(key);
  if (old) { note(`ผู้ป่วย ${key}`, `ใช้รายเดิม HN ${old.hn} · ${old.vn} · ${old.en}`); return old; }
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ${key} AUTO ใหม่ · EMS ALS · คัดกรอง${retriage ? ' + คัดกรองซ้ำ' : ''}`, async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient(`Arr${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    const name = `${patient.firstName} ${patient.familyName}`;
    note(`ผู้ป่วย ${key}`, `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    remember(key, visit, name);
    await expect(arrivalRegion(page)).toBeVisible({ timeout: 150_000 });
    await chooseArrival(page, visit.en, 'EMS');
    await chooseArrival(page, visit.en, 'ALS');
    await waitFormReady(page);
    await triage(page, visit, true);
    await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
    if (retriage) {
      await page.waitForTimeout(3_000);
      await gotoVisit(page, visit);
      const redo = page.getByRole('main').getByRole('button', { name: /^(redo )?คัดกรองซ้ำ$/ }).first();
      await expect(redo).toBeVisible({ timeout: 150_000 });
      await redo.click();
      await expect(page.getByRole('main').getByRole('heading', { name: 'การคัดกรองครั้งใหม่' }).first()).toBeVisible({ timeout: 60_000 });
      await waitFormReady(page);
      await triage(page, visit, false);
      await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
    }
    remember(key, visit, `${name} (คัดกรองครบ)`);
    return visit;
  });
}

// ------------------------------------------------------------------------------------------------
// หน้าต่างบัญชีอื่น
async function openNurse(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(recordNotices);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Nurse');
  return page;
}
async function closeWindow(p: Page | undefined) {
  if (!p) return;
  await hideCompareTable(p).catch(() => undefined);
  await finishVideo(p).catch(() => undefined);
  await p.context().close().catch(() => undefined);
}

const boardCard = (p: Page, hn: string) => p.getByRole('main').locator('div').filter({ has: p.getByText(`HN: ${hn}`, { exact: true }) }).filter({ hasText: /รอ|ESI|คัดกรอง/ }).last();
const history = (p: Page) => p.getByRole('main').locator('[class*="_triage-history_"]').first();
const historyItems = (p: Page) => history(p).locator('[class*="_triage-history-item_"]');
const backButton = (p: Page) => p.getByRole('button', { name: /กลับไปการคัดกรองปัจจุบัน/ }).first();

/** Test Step: เมนู ห้องฉุกเฉิน → กด Patient Card → รอการ์ด ER Arrival (+ ประวัติการคัดกรองเมื่อคัดกรองแล้ว) */
async function openFromBoard(p: Page, visit: ErVisit, note: (t: string, d: string) => void, triaged = true, snap = true) {
  await clearEvidenceMarks(p);
  await gotoErDashboard(p);
  const card = boardCard(p, visit.hn);
  if (await card.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false)) {
    await card.scrollIntoViewIfNeeded();
    const target = card.getByText(`HN: ${visit.hn}`, { exact: true });
    if (snap) {
      await markEvidence(clicked(target, 'Patient Card'));
      await snapEvidence(p, `ก่อนกด — Patient Card ${visit.hn}`);
      await clearEvidenceMarks(p);
    }
    await target.click();
    await expect(p.getByRole('main').getByText(`HN ${visit.hn}`, { exact: true }).first(), 'ต้องเปิดหน้าผู้ป่วย').toBeVisible({ timeout: 90_000 });
  } else {
    note('หมายเหตุ', `ไม่เห็นการ์ด HN ${visit.hn} บน ER Dashboard ใน 60 วิ → เปิดหน้าผู้ป่วยด้วย URL`);
    await gotoVisit(p, visit);
  }
  if (triaged) await expect(historyItems(p).first(), 'ต้องเห็นประวัติการคัดกรอง (หน้า Overview)').toBeVisible({ timeout: 150_000 });
  await expect(arrivalRegion(p), 'ต้องเห็นการ์ด ER Arrival').toBeVisible({ timeout: 150_000 });
  await p.waitForTimeout(2_500);
}

/** ค่าที่เลือกในส่วน ER Arrival ของโหมดดู: วิธีการมาถึง · ระดับ · ผู้นำส่ง · ข้อมูลก่อนถึงโรงพยาบาล */
async function blockText(block: Locator) {
  const checked = (await block.locator('label[class*="radio-button-wrapper-checked"]').allInnerTexts()).map(norm);
  const transporter = norm(await block.locator('.ant-select').first().innerText().catch(() => ''));
  const pre = norm(await block.locator('textarea').first().inputValue().catch(() => ''));
  return [...checked, transporter, pre].filter(Boolean).join(' · ');
}

/** กด "ดู" ของรายการประวัติ → โหมดอ่าน · หาบล็อก ER Arrival ที่มองเห็น (อ่านอย่างเดียว) */
async function openView(p: Page, item: Locator, label: string) {
  await item.scrollIntoViewIfNeeded();
  const view = item.getByRole('button', { name: /ดู/ }).first();
  await markEvidence(clicked(view, `ดู ${label}`));
  await snapEvidence(p, `ก่อนกด — ดู ${label}`);
  await clearEvidenceMarks(p);
  await view.click();
  await expect(backButton(p), 'กด "ดู" แล้วต้องเข้าโหมดอ่าน').toBeVisible({ timeout: 60_000 });
  const box = p.locator('[class*="_assessment-view_"]').first();
  await expect(box).toBeVisible({ timeout: 60_000 });
  await p.waitForTimeout(4_000);
  // dev-x 12 พ.ย. 2026: โหมดดูแสดง ER Arrival เป็น section._er-registration-details_ (ตัวควบคุม disabled) เหนือแถวเวลา — ไม่มีหัว "ER Arrival" กำกับ
  const sections = p.getByRole('main').locator('section[class*="_er-registration-details_"]').filter({ visible: true });
  const found = (await sections.count()) > 0;
  const block = sections.first();
  const head = block;
  const text = found ? await blockText(block) : '';
  const meta = box.locator('[class*="_assessment-meta_"]').first();
  const [hb, mb] = [found ? await block.boundingBox() : null, await meta.boundingBox().catch(() => null)];
  const above = !!hb && !!mb && hb.y + hb.height <= mb.y + 2;
  const beforeDom = found ? await block.evaluate((el, other) => !!other && !!(el.compareDocumentPosition(other as Node) & Node.DOCUMENT_POSITION_FOLLOWING), await meta.elementHandle()).catch(() => false) : false;
  const viewText = norm(await box.innerText().catch(() => ''));
  return { found, head, block, text, box, meta, above, beforeDom, viewText };
}

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3935 ER Arrival ใน Overview และประวัติการคัดกรอง', () => {
  test.setTimeout(40 * 60_000);
  let windows: Page[] = [];
  test.afterEach(async () => {
    for (const w of windows) await closeWindow(w);
    windows = [];
  });

  const compare = (p: Page, n: number, rows: CompareRow[], side: 'left' | 'right' | 'bottom' = 'right') => showCompareTable(p, `${ISSUE[n]} ${tcId(n)}`, ['Expected', 'หน้าจอ'], rows, { side });
  function runner(p: Page) {
    const r = makeRunner(p);
    const soft = (n: number, title: string, body: () => Promise<void>) =>
      !runs(n) ? Promise.resolve(true) : r.soft(`${TC(n)} ${title}`, async () => {
        await body();
        await holdForClip(p, 1_500);
      });
    return { ...r, soft };
  }
  async function permissions(p: Page, auth: () => string) {
    const res = await p.request.get('/cortex-api/permissions/me', { headers: { authorization: auth() } });
    const keys = [...new Set([...(await res.text()).matchAll(/"([a-z-]+:[a-z-]+)"/g)].map((m) => m[1]))];
    return { manage: keys.includes('er:manage'), triageEdit: keys.includes('er-triage:edit') };
  }

  // ================================================================================================
  test('ผู้ป่วย A: TC-006 001 002 008 004 005 003 (พยาบาล ER)', meta(6, 1, 2, 8, 4, 5, 3), async ({ page, browser }) => {
    const main = makeRunner(page);
    let visit = fromEnv('A');
    const triaged = !!visit;
    if (!visit) {
      visit = await test.step('เตรียมข้อมูล: ผู้ป่วย A AUTO ใหม่ (ยังไม่คัดกรอง)', async () => {
        await gotoErDashboard(page);
        const patient = newTestPatient('ArrA');
        const v = await registerAndOpenErVisit(page, patient);
        await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
        main.note('ผู้ป่วย A', `${patient.firstName} ${patient.familyName} · HN ${v.hn} · ${v.vn} · ${v.en}`);
        remember('A', v, `${patient.firstName} ${patient.familyName}`);
        return v;
      });
    }
    const v = visit;
    const nurse = await openNurse(browser);
    windows.push(nurse);
    const R = runner(nurse);
    const nAuth = trackAuthorization(nurse);
    R.note('ผู้ป่วยที่ใช้', `A · HN ${v.hn} · ${v.vn} · ${v.en}`);

    // ---------- TC-006 panel ER triage ก่อนคัดกรอง ----------
    if (!triaged) {
      await startClip(nurse, tcId(6));
      await R.soft(6, 'panel ER triage ก่อนคัดกรองแสดง ER Arrival', async () => {
        await openFromBoard(nurse, v, R.note, false);
        const perm = await permissions(nurse, nAuth);
        R.note('สิทธิ์ Nurse', `er:manage ${perm.manage} · er-triage:edit ${perm.triageEdit}`);
        const region = arrivalRegion(nurse);
        await region.scrollIntoViewIfNeeded();
        const before = await arrivalState(nurse);
        await markEvidence(expected(region, 'การ์ด ER Arrival ใน panel ER triage'));
        await snapEvidence(nurse, 'TC-006 panel ก่อนเลือก');
        await clearEvidenceMarks(nurse);
        const ems = await chooseArrival(nurse, v.en, 'EMS');
        const als = await chooseArrival(nurse, v.en, 'ALS');
        const pre = await fillPre(nurse, v.en, PRE1);
        const s = await arrivalState(nurse);
        const rows: CompareRow[] = [
          { label: 'การ์ด ER Arrival ก่อนคัดกรอง', values: ['แสดง', 'แสดง'], same: true },
          { label: 'วิธีการมาถึง (ค่าตั้งต้น → เลือก)', values: ['เลือก EMS ได้', `${before.method || '-'} → ${s.method || '-'}`], same: s.method === 'EMS' },
          { label: 'ระดับความเร่งด่วน EMS', values: ['เลือก ALS ได้', s.level || '-'], same: s.level === 'ALS' },
          { label: 'ผู้นำส่ง', values: ['เลือก / เติมได้', s.transporter || '-'], same: !!s.transporter && !/เลือกผู้นำส่ง/.test(s.transporter) },
          { label: 'ข้อมูลก่อนถึงโรงพยาบาล', values: [PRE1, s.pre || '-'], same: s.pre === PRE1 },
        ];
        await compare(nurse, 6, rows);
        await markEvidence(filled(ems, 'EMS'), filled(als, 'ALS'), expected(region.locator('.ant-select').first(), s.transporter), filled(pre, PRE1));
        expect(bad(rows)).toEqual([]);
      });

      // ---------- TC-001 คัดกรอง → เปิดใหม่ → Overview มี ER Arrival ----------
      await startClip(nurse, tcId(1));
      await R.soft(1, 'Overview แสดงการ์ด ER Arrival หลังคัดกรอง', async () => {
        await hideCompareTable(nurse);
        await clearEvidenceMarks(nurse);
        const want = await arrivalState(nurse);
        R.note('ER Arrival ที่กรอกก่อนคัดกรอง', JSON.stringify(want));
        await waitFormReady(nurse);
        await triage(nurse, v, true, () => snapEvidence(nurse, 'TC-001 ก่อนกด — บันทึกคัดกรอง'));
        const toast = nurse.getByText(TRIAGE_SAVED).first();
        if (await toast.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) {
          await toast.hover().catch(() => undefined);
          await markEvidence(alerted(toast, TRIAGE_SAVED)).catch(() => undefined);
          await snapEvidence(nurse, 'TC-001 หลังกด — คัดกรองสำเร็จ');
          await clearEvidenceMarks(nurse);
        }
        await dismissToast(nurse, TRIAGE_SAVED).catch(() => undefined);
        await nurse.waitForTimeout(3_000);
        await openFromBoard(nurse, v, R.note);
        const region = arrivalRegion(nurse);
        await region.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const got = await arrivalState(nurse);
        const rows: CompareRow[] = [
          { label: 'หน้า Overview (มีประวัติการคัดกรอง)', values: ['ใช่', (await historyItems(nurse).count()) > 0 ? 'ใช่' : 'ไม่ใช่'], same: (await historyItems(nurse).count()) > 0 },
          { label: 'การ์ด ER Arrival', values: ['แสดง', (await region.isVisible()) ? 'แสดง' : 'ไม่แสดง'], same: await region.isVisible() },
          { label: 'วิธีการมาถึง', values: ['EMS', got.method || '-'], same: got.method === 'EMS' },
          { label: 'ระดับความเร่งด่วน EMS', values: ['ALS', got.level || '-'], same: got.level === 'ALS' },
          { label: 'ผู้นำส่ง', values: [want.transporter || T3, got.transporter || '-'], same: !!got.transporter && got.transporter === want.transporter },
          { label: 'ข้อมูลก่อนถึงโรงพยาบาล', values: [PRE1, got.pre || '-'], same: got.pre === PRE1 },
        ];
        await compare(nurse, 1, rows);
        await markEvidence(expected(region, 'ER Arrival แสดงค่าที่กรอกไว้'));
        expect(bad(rows)).toEqual([]);
      });
    } else {
      R.note('ข้าม', 'TC-006 / TC-001 (ผู้ป่วย A คัดกรองแล้ว — SBH3935_A)');
      await openFromBoard(nurse, v, R.note, true, false);
    }

    // ---------- TC-002 แก้ ER Arrival บน Overview ----------
    await startClip(nurse, tcId(2));
    await R.soft(2, 'แก้ไข ER Arrival จาก Overview แล้วค่าถูกบันทึก', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      const bls = await chooseArrival(nurse, v.en, 'BLS');
      const pre = await fillPre(nurse, v.en, PRE2);
      await markEvidence(filled(bls, 'BLS'), filled(pre, PRE2));
      await snapEvidence(nurse, 'TC-002 แก้ BLS + ข้อมูลก่อนถึง');
      await clearEvidenceMarks(nurse);
      await openFromBoard(nurse, v, R.note);
      const region = arrivalRegion(nurse);
      await region.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const got = await arrivalState(nurse);
      const rows: CompareRow[] = [
        { label: 'ระดับความเร่งด่วน EMS (เปิดใหม่)', values: ['BLS', got.level || '-'], same: got.level === 'BLS' },
        { label: 'ข้อมูลก่อนถึงโรงพยาบาล (เปิดใหม่)', values: [PRE2, got.pre || '-'], same: got.pre === PRE2 },
      ];
      await compare(nurse, 2, rows);
      await markEvidence(expected(arrivalLabel(region, 'BLS'), 'BLS'), expected(region.locator('textarea').first(), PRE2));
      expect(bad(rows)).toEqual([]);
    });

    // ---------- TC-008 แก้เป็น ILS → record ล่าสุดแสดง ILS ----------
    await startClip(nurse, tcId(8));
    let latest: Awaited<ReturnType<typeof openView>> | undefined;
    await R.soft(8, 'record ล่าสุดแสดง ER Arrival ค่าใหม่หลังแก้ไข', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      if (await backButton(nurse).isVisible().catch(() => false)) await backButton(nurse).click();
      const ils = await chooseArrival(nurse, v.en, 'ILS');
      await markEvidence(filled(ils, 'ILS'));
      await snapEvidence(nurse, 'TC-008 แก้เป็น ILS');
      await clearEvidenceMarks(nurse);
      latest = await openView(nurse, historyItems(nurse).first(), 'record ล่าสุด');
      R.note('TC-008 โหมดอ่าน ER Arrival', latest.found ? latest.text : '(ไม่พบ)');
      const hasIls = /\bILS\b/.test(latest.text);
      const hasAls = /\bALS\b/.test(latest.text);
      const rows: CompareRow[] = [
        { label: 'ส่วน ER Arrival ใน record ล่าสุด', values: ['แสดง', latest.found ? 'แสดง' : 'ไม่แสดง'], same: latest.found },
        { label: 'ระดับความเร่งด่วน EMS', values: ['ILS (ค่าที่แก้ใหม่)', hasIls ? 'ILS' : hasAls ? 'ALS' : latest.text || '-'], same: hasIls && !hasAls },
      ];
      if (latest.found) await latest.block.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await compare(nurse, 8, rows);
      await markEvidence(expected(latest.found ? latest.block : latest.box, rows[1].same ? 'ILS' : `ILS · จริง: ${rows[1].values[1]}`));
      expect(bad(rows)).toEqual([]);
    });

    // ---------- TC-004 record ล่าสุดแสดง ER Arrival เหนือรายละเอียด ----------
    await startClip(nurse, tcId(4));
    await R.soft(4, 'record ล่าสุดแสดง ER Arrival เหนือรายละเอียดการคัดกรอง', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      if (await backButton(nurse).isVisible().catch(() => false)) await backButton(nurse).click();
      await expect(arrivalRegion(nurse)).toBeVisible({ timeout: 60_000 });
      const cur = await arrivalState(nurse);
      R.note('TC-004 ER Arrival ปัจจุบัน (Overview)', JSON.stringify(cur));
      const w = await openView(nurse, historyItems(nurse).first(), 'record ล่าสุด');
      latest = w;
      const has = (s: string) => !!s && w.text.includes(s);
      const rows: CompareRow[] = [
        { label: 'ส่วน ER Arrival ในโหมดดู', values: ['แสดง', w.found ? 'แสดง' : 'ไม่แสดง'], same: w.found },
        { label: 'ตำแหน่ง', values: ['เหนือรายละเอียดการคัดกรอง', w.above || w.beforeDom ? 'เหนือรายละเอียด' : w.found ? 'ไม่อยู่เหนือรายละเอียด' : '-'], same: w.above || w.beforeDom },
        { label: 'วิธีการมาถึง', values: [cur.method, has(cur.method) ? cur.method : '(ไม่พบ)'], same: has(cur.method) },
        { label: 'ระดับความเร่งด่วน EMS', values: [cur.level, has(cur.level) ? cur.level : '(ไม่พบ)'], same: has(cur.level) },
        { label: 'ผู้นำส่ง', values: [cur.transporter, has(bare(cur.transporter)) ? cur.transporter : '(ไม่พบ)'], same: has(bare(cur.transporter)) },
        { label: 'ข้อมูลก่อนถึงโรงพยาบาล', values: [cur.pre, has(cur.pre) ? cur.pre : '(ไม่พบ)'], same: has(cur.pre) },
      ];
      if (w.found) await w.block.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await compare(nurse, 4, rows);
      await markEvidence(expected(w.found ? w.block : w.box, 'ER Arrival เหนือรายละเอียดการคัดกรอง'));
      expect(bad(rows)).toEqual([]);
    });

    // ---------- TC-005 ER Arrival ในโหมดดูอ่านอย่างเดียว ----------
    await startClip(nurse, tcId(5));
    await R.soft(5, 'ER Arrival ในประวัติการคัดกรองเป็นแบบอ่านอย่างเดียว', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      if (!latest || !(await backButton(nurse).isVisible().catch(() => false))) latest = await openView(nurse, historyItems(nurse).first(), 'record ล่าสุด');
      const w = latest;
      expect(w.found, 'ต้องมีส่วน ER Arrival ในโหมดดู (ตรวจ TC-004)').toBe(true);
      await w.block.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const controls = await w.block.evaluate((el) => [...el.querySelectorAll('input:not([type=hidden]),textarea,select,[role=combobox],[role=radio],button')].map((e) => {
        const x = e as HTMLInputElement;
        const off = x.disabled || x.readOnly || e.getAttribute('aria-disabled') === 'true' || !!e.closest('[class*="disabled"]');
        return `${e.tagName.toLowerCase()}${off ? ':ro' : ':rw'}`;
      }));
      const editable = controls.filter((c) => c.endsWith(':rw'));
      const textBefore = w.text;
      let patched = 0;
      const onReq = (r: { method(): string; url(): string }) => { if (r.method() === 'PATCH' && r.url().includes('registration-details')) patched++; };
      nurse.on('request', onReq);
      for (const word of ['Walk-in', 'รับ Refer', 'FR']) {
        const t = w.block.getByText(word, { exact: true }).first();
        if (await t.isVisible().catch(() => false)) await t.click({ timeout: 3_000 }).catch(() => undefined);
      }
      const area = w.block.locator('textarea, input:not([type=hidden])').first();
      if (await area.isVisible().catch(() => false)) await area.click({ timeout: 3_000 }).catch(() => undefined);
      await nurse.waitForTimeout(3_000);
      nurse.off('request', onReq);
      const textAfter = await blockText(w.block);
      R.note('TC-005 ค่าก่อน / หลังกด', `${textBefore} → ${textAfter}`);
      const rows: CompareRow[] = [
        { label: 'ตัวควบคุมที่แก้ได้ (radio / ช่องเลือก / ช่องพิมพ์ / ปุ่ม)', values: ['0', `${editable.length}${controls.length ? ` จาก ${controls.length} (${controls.join(', ')})` : ''}`], same: editable.length === 0 },
        { label: 'กดตัวเลือก / ช่องแล้วค่าเปลี่ยน', values: ['ไม่เปลี่ยน', textAfter === textBefore ? 'ไม่เปลี่ยน' : 'เปลี่ยน'], same: textAfter === textBefore },
        { label: 'คำขอบันทึก ER Arrival หลังกด', values: ['0', String(patched)], same: patched === 0 },
      ];
      await compare(nurse, 5, rows);
      await markEvidence(expected(w.block, 'อ่านอย่างเดียว ไม่มีช่องแก้'));
      expect(bad(rows)).toEqual([]);
    });

    // ---------- TC-003 Overview: รับ Refer แล้วบันทึกคัดกรองได้ ----------
    await startClip(nurse, tcId(3));
    await R.soft(3, 'ปุ่มบันทึกคัดกรองบน Overview ไม่ถูกล็อกตาม ER Arrival', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      if (await backButton(nurse).isVisible().catch(() => false)) await backButton(nurse).click();
      await expect(arrivalRegion(nurse)).toBeVisible({ timeout: 60_000 });
      const refer = await chooseArrival(nurse, v.en, 'รับ Refer');
      await arrivalRegion(nurse).evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await nurse.waitForTimeout(1_500);
      await markEvidence(filled(refer, 'รับ Refer'));
      await snapEvidence(nurse, 'TC-003 เลือกรับ Refer');
      await clearEvidenceMarks(nurse);
      const cc =erTriagePanel(nurse).getByRole('group', { name: 'Common chief complaints' }).getByRole('button');
      const pick = cc.nth(1);
      await pick.scrollIntoViewIfNeeded();
      await pick.click();
      const save = erTriageSaveButton(nurse);
      const enabled = await save.isEnabled();
      // ภาพก่อนกด: อาการสำคัญ + ปุ่มบันทึก (กรอบ "รับ Refer" ถ่ายแยกภาพก่อนหน้า — ส่วน ER Arrival หลุดจอเมื่อกดอาการสำคัญ)
      await nurse.waitForTimeout(1_000);
      await markEvidence(filled(pick, 'อาการสำคัญเพิ่ม'), clicked(save, enabled ? 'บันทึก (กดได้)' : 'บันทึก · จริง: ล็อก'));
      await holdForClip(nurse, 2_000);
      await snapEvidence(nurse, 'TC-003 ก่อนกด — บันทึก');
      await clearEvidenceMarks(nurse);
      const zoned = nurse.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().endsWith(`/er/encounters/${v.en}/triage-result`), { timeout: 150_000 });
      zoned.catch(() => undefined);
      await saveErTriageForm(nurse, `บันทึกคัดกรองบน Overview ${v.en}`);
      const toast = nurse.getByText(TRIAGE_SAVED).first();
      const ok = await toast.waitFor({ state: 'visible', timeout: 150_000 }).then(() => true, () => false);
      if (ok) await toast.hover().catch(() => undefined);
      const res = await Promise.race([zoned, nurse.waitForTimeout(5_000).then(() => null)]);
      R.note('TC-003 PATCH triage-result', res ? String(res.status()) : '(ไม่เห็นใน 5 วิหลังแจ้งเตือน)');
      const rows: CompareRow[] = [
        { label: 'วิธีการมาถึง', values: ['รับ Refer', (await arrivalState(nurse)).method || '-'], same: (await arrivalState(nurse)).method === 'รับ Refer' },
        { label: 'ปุ่มบันทึกหัวฟอร์มคัดกรอง', values: ['กดได้', enabled ? 'กดได้' : 'ล็อก'], same: enabled },
        { label: 'แจ้งเตือนหลังบันทึก', values: [TRIAGE_SAVED, ok ? TRIAGE_SAVED : '(ไม่ขึ้น)'], same: ok },
      ];
      if (ok) await arrivalRegion(nurse).evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
      if (ok) await toast.hover().catch(() => undefined);
      if (ok) await markEvidence(alerted(toast, TRIAGE_SAVED), expected(arrivalLabel(arrivalRegion(nurse), 'รับ Refer'), 'รับ Refer')).catch(() => undefined);
      await compare(nurse, 3, rows);
      await holdForClip(nurse, 2_000);
      if (!ok) await markEvidence(expected(save, `${TRIAGE_SAVED} · จริง: ไม่ขึ้น`));
      expect(bad(rows)).toEqual([]);
    });
    await startClip(nurse, 'after');
    R.finish();
  });

  // ================================================================================================
  test('ผู้ป่วย B (คัดกรองซ้ำ): TC-007', meta(7), async ({ page, browser }) => {
    const main = makeRunner(page);
    const visit = await prepare(page, 'B', true, main.note);
    const nurse = await openNurse(browser);
    windows.push(nurse);
    const R = runner(nurse);
    R.note('ผู้ป่วยที่ใช้', `B · HN ${visit.hn} · ${visit.vn} · ${visit.en} · EMS ALS · คัดกรอง + คัดกรองซ้ำ`);
    await startClip(nurse, tcId(7));
    await R.soft(7, 'record การคัดกรองเก่าไม่แสดง ER Arrival หลังคัดกรองซ้ำ', async () => {
      await openFromBoard(nurse, visit, R.note);
      const items = await historyItems(nurse).allInnerTexts();
      R.note('TC-007 ประวัติ', items.map(norm).join(' | '));
      const first = historyItems(nurse).filter({ hasText: /การคัดกรองครั้งแรก/ }).first();
      const w = await openView(nurse, first, 'การคัดกรองครั้งแรก');
      R.note('TC-007 โหมดอ่าน', w.viewText.slice(0, 300));
      const rows: CompareRow[] = [
        { label: 'จำนวนรายการประวัติ', values: ['2 (ครั้งแรก + ประเมินซ้ำ)', String(items.length)], same: items.length >= 2 },
        { label: 'ส่วน ER Arrival ใน record การคัดกรองครั้งแรก', values: ['ไม่แสดง', w.found ? `แสดง (${w.text.slice(0, 60)})` : 'ไม่แสดง'], same: !w.found },
        { label: 'รายละเอียดการคัดกรอง', values: ['แสดง', (await w.box.isVisible()) ? 'แสดง' : 'ไม่แสดง'], same: await w.box.isVisible() },
      ];
      await w.meta.evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => undefined);
      await compare(nurse, 7, rows);
      await markEvidence(expected(w.meta, w.found ? 'ไม่มี ER Arrival · จริง: มี' : 'การคัดกรองครั้งแรก — ไม่มี ER Arrival'));
      expect(bad(rows)).toEqual([]);
    });
    await startClip(nurse, 'after');
    R.finish();
  });

  // ================================================================================================
  test('ผู้ป่วย C: TC-009 (พยาบาล ER) + TC-010 (แพทย์ ER)', meta(9, 10), async ({ page, browser }) => {
    const main = makeRunner(page);
    const visit = await prepare(page, 'C', false, main.note);

    const nurse = await openNurse(browser);
    windows.push(nurse);
    const R = runner(nurse);
    R.note('ผู้ป่วยที่ใช้', `C · HN ${visit.hn} · ${visit.vn} · ${visit.en} · EMS ALS · คัดกรองแล้ว`);
    await startClip(nurse, tcId(9));
    await R.soft(9, 'เปิดผู้ป่วยซ้ำแล้ว ER Arrival ไม่ถูกเติมค่าเริ่มต้นทับ', async () => {
      await openFromBoard(nurse, visit, R.note);
      const sel = await chooseTransporter(nurse, visit.en, T9);
      const chosen = (await arrivalState(nurse)).transporter;
      await markEvidence(filled(sel, chosen));
      await snapEvidence(nurse, 'TC-009 เปลี่ยนผู้นำส่ง');
      await clearEvidenceMarks(nurse);
      const seen: string[] = [];
      const onReq = (r: { method(): string; url(): string }) => { if (r.method() === 'PATCH' && r.url().includes(`/er/encounters/${visit.en}/registration-details`)) seen.push(r.url()); };
      nurse.on('request', onReq);
      await openFromBoard(nurse, visit, R.note, true, false);
      const once = (await arrivalState(nurse)).transporter;
      await openFromBoard(nurse, visit, R.note, true, true);
      nurse.off('request', onReq);
      const twice = (await arrivalState(nurse)).transporter;
      const region = arrivalRegion(nurse);
      await region.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const rows: CompareRow[] = [
        { label: 'ผู้นำส่งหลังเปิดครั้งที่ 1', values: [chosen, once || '-'], same: once === chosen },
        { label: 'ผู้นำส่งหลังเปิดครั้งที่ 2', values: [chosen, twice || '-'], same: twice === chosen },
        { label: 'คำขอบันทึก ER Arrival ตอนเปิดหน้า (ตรวจเสริม)', values: ['0', String(seen.length)], same: seen.length === 0 },
      ];
      await compare(nurse, 9, rows);
      await markEvidence(expected(region.locator('.ant-select').first(), rows[1].same ? chosen : `${chosen} · จริง: ${twice}`));
      expect(bad(rows)).toEqual([]);
    });
    await startClip(nurse, 'after');
    await closeWindow(nurse);
    windows = windows.filter((w) => w !== nurse);

    const doc = await openDoctorWindow(browser, { goto: { waitUntil: 'domcontentloaded', timeout: 90_000 } });
    windows.push(doc);
    const D = runner(doc);
    const dAuth = trackAuthorization(doc);
    await startClip(doc, tcId(10));
    await D.soft(10, 'ผู้ไม่มีสิทธิ์แก้ไขการคัดกรองแก้ ER Arrival ได้', async () => {
      await openFromBoard(doc, visit, D.note);
      const perm = await permissions(doc, dAuth);
      D.note('สิทธิ์ Doctor', `er:manage ${perm.manage} · er-triage:edit ${perm.triageEdit}`);
      const saveVisible = await erTriageSaveButton(doc).isVisible().catch(() => false);
      const redoVisible = await doc.getByRole('main').getByRole('button', { name: /^(redo )?คัดกรองซ้ำ$/ }).first().isVisible().catch(() => false);
      const bls = await chooseArrival(doc, visit.en, 'BLS');
      await markEvidence(filled(bls, 'BLS'));
      await snapEvidence(doc, 'TC-010 แพทย์เลือก BLS');
      await clearEvidenceMarks(doc);
      await openFromBoard(doc, visit, D.note);
      const region = arrivalRegion(doc);
      await region.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const got = await arrivalState(doc);
      const rows: CompareRow[] = [
        { label: 'สิทธิ์แก้ไขการคัดกรอง (ปุ่มบันทึก / คัดกรองซ้ำ)', values: ['ไม่มี', saveVisible || redoVisible ? `มี (บันทึก ${saveVisible} · คัดกรองซ้ำ ${redoVisible})` : 'ไม่มี'], same: !saveVisible && !redoVisible },
        { label: 'ระดับความเร่งด่วน EMS หลังเปิดใหม่', values: ['BLS', got.level || '-'], same: got.level === 'BLS' },
      ];
      await compare(doc, 10, rows);
      await markEvidence(expected(arrivalLabel(region, 'BLS'), rows[1].same ? 'BLS' : `BLS · จริง: ${got.level}`));
      expect(bad(rows)).toEqual([]);
    });
    await startClip(doc, 'after');
    R.finish();
    D.finish();
  });
});

// ปิด Visit ผู้ป่วย A / B / C ของเทสที่การเงิน — อ่านจากไฟล์ state ของระบบที่รัน (SBH Prod 13 พ.ย. 2026 ผู้ใช้ "สร้าง 3 ราย แล้วปิด Visit")
// รัน: --grep "@SBH-3935-CLOSE" · เลือกบางรายด้วย SBH3935_CLOSE_KEYS=A,C
test('SBH-3935 ปิด Visit ผู้ป่วยของเทสที่การเงิน', { tag: ['@SBH-3935-CLOSE'] }, async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Record<string, ErVisit>;
  const keys = (process.env.SBH3935_CLOSE_KEYS ?? 'A,B,C').split(',');
  const failed: string[] = [];
  for (const key of keys) {
    const v = all[key];
    if (!v?.hn || !v?.vn) { console.log(`    ${key}: ไม่มีในไฟล์ state — ข้าม`); continue; }
    await test.step(`ปิด Visit ${key} HN ${v.hn} · ${v.vn}`, async () => {
      try {
        const closed = await closeVisitAtCashier(page, v.hn, v.vn);
        console.log(`    ปิด Visit ${key} HN ${v.hn} · ${v.vn} · ${v.en}: ${closed.result}`);
      } catch (e) {
        failed.push(key);
        console.log(`    ปิด Visit ${key} HN ${v.hn} · ${v.vn} ไม่สำเร็จ: ${String((e as Error).message).split('\n')[0].slice(0, 220)}`);
      }
    });
  }
  expect(failed, 'ผู้ป่วยที่ปิด Visit ไม่สำเร็จ').toEqual([]);
});
