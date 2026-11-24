import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, restartVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { recordNotices } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3964 [ER][Triage] ประวัติการคัดกรองแสดงชื่อผู้ประเมิน ("โดย <ชื่อ>")
// การ์ดไม่มี Sub-Issue / TC — ข้อทดสอบที่ผู้ใช้เลือก 18 พ.ย. 2026 (ลงผลเป็น Comment เดียวบนการ์ด · ผ่าน = Done on dev-x):
//   ข้อ 1 Nurse (x-nurse) คัดกรองครั้งแรก → รายการแสดง "โดย <practitioner display ของ x-nurse>" ตรง API assessedBy
//   ข้อ 2 บัญชีอื่น (Doctor phy-1 · ไม่มีปุ่มคัดกรองซ้ำ → user1) คัดกรองซ้ำ → รายการใหม่ชื่อบัญชีนั้น · รายการแรกยังชื่อพยาบาล
//   ข้อ 3 user1 กด แก้ไข เวลาที่ประเมินของรายการแรก → บันทึกได้ แต่ชื่อผู้ประเมินยังเป็นพยาบาล (version 1)
//   ข้อ 4 (อ่านอย่างเดียว · SBH3964_NOPR=HN,VN,EN) รายการที่ผู้ประเมินไม่มี practitioner → แสดงชื่อบัญชีผู้ใช้
// ผู้ป่วย AUTO ใหม่ 1 ราย (R10) ทิ้งไว้ (R11) · คลิป 1 ไฟล์ต่อ 1 ข้อ (R61: item-1 หน้าต่าง Nurse · item-2 หน้าต่าง Doctor / หน้าหลัก · item-3 หน้าหลัก)
// หน้าจอ (dev-x 18 พ.ย. 2026 · index-Y1441oyS.js · ErTriageForm-wnmwTnKV.js): รายการ [class*=_triage-history-item_] = แถวเวลา + ป้ายประเภท ·
//   "เวลาที่บันทึก: …" · "โดย {{name}}" (locale er triageHistoryRecordedBy · name = assessment.assessedBy.display · ว่าง = ไม่แสดงบรรทัดนี้)
// ทำต่อรายเดิม: SBH3964_VISIT=HN,VN,EN (เปิด Visit แล้วยังไม่คัดกรอง) · SBH3964_ONLY=1,2,3 เล่นเฉพาะข้อ
// รัน (dev-x): npx playwright test --headed --grep "@SBH-3964( |$)" --grep-invert NOPR
// SBH Prod (18 พ.ย. 2026 ผู้ใช้สั่ง "สร้างตามที่ต้องใช้งานได้เลย"): ผู้ป่วย AUTO จด mock-data/created-patients.md + ไฟล์ state (รายการ) ·
//   รอบแรกรันด้วย SBH3964_KEEP ไม่ต้อง (เทสไม่ปิด Visit เอง) · ท้ายงานปิด Visit ทุกรายในไฟล์ state: npm run card:prod -- --headed --grep "@SBH-3964-CLOSE"
//   npm run card:prod -- --headed --grep "@SBH-3964( |$)" --grep-invert "NOPR|CLOSE"

const tag = { tag: ['@SBH-3964'], annotation: [{ type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3964' }] };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);
const only = () => process.env.SBH3964_ONLY?.split(',').map((s) => s.trim()) ?? null;
const run = (n: number) => !only() || only()!.includes(String(n));
const TRIAGE_SAVED = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';
const STATE_FILE = path.join('.cache', 'SBH-3964', `visit-${SYSTEM}.json`);

type Saved = ErVisit & { name: string; at: string; closed?: string };
/** ไฟล์ state = รายการผู้ป่วยที่เทสสร้าง (รุ่นแรกเป็น object เดียว) */
const readState = (): Saved[] => {
  try {
    const j = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Saved | Saved[];
    return Array.isArray(j) ? j : [j];
  } catch {
    return [];
  }
};

type Zone = 'Resuscitation' | 'Urgency' | 'Observation';
type Tri = { level: 1 | 2 | 3 | 4 | 5; zone: Zone };
type Assessment = { versionUid: string; kind: string; assessedAt: string; committedAt: string; assessedBy?: { userId?: string; practitionerId?: number | null; display?: string } | null };

// ------------------------------------------------------------------------------------------------
async function pickZone(page: Page, zone: Zone) {
  const panel = erTriagePanel(page);
  const button = panel.locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  const observe = page.getByRole('dialog').filter({ hasText: 'workflow สังเกตอาการ' });
  if (await observe.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) {
    await observe.getByRole('button', { name: 'ยืนยัน' }).click();
    await expect(observe).toBeHidden();
  }
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
  return button;
}

/** กรอกคัดกรอง + โซน → ภาพก่อนกดบันทึก → บันทึก → รอ PATCH triage-result */
async function triageAndSave(page: Page, visit: ErVisit, t: Tri, first: boolean, evidence: string) {
  await ensureFormsLoaded(page);
  await fillErTriageForm(page, { level: t.level, vitals: VITALS_NORMAL, chiefComplaint: first });
  const zoneButton = await pickZone(page, t.zone);
  await markEvidence(filled(erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }), `ระดับความเร่งด่วน ${t.level}`), filled(zoneButton, `โซน ${t.zone}`), clicked(erTriageSaveButton(page)));
  await snapEvidence(page, evidence);
  await clearEvidenceMarks(page);
  const created = waitForApi(page, 'POST', `/cortex-api/er/encounters/${visit.en}/triage-assessments`, 150_000).catch(() => null);
  const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
  await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en} (ESI ${t.level} · ${t.zone})`);
  await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน ${t.zone}`);
  const post = await created;
  return post ? post.status() : 0;
}

async function fetchAssessments(page: Page, auth: () => string, en: string): Promise<Assessment[]> {
  const res = await page.request.get(`/cortex-api/er/encounters/${en}/triage-assessments`, { headers: { authorization: auth() } });
  await expectOk(res, `อ่านประวัติการคัดกรอง ${en}`);
  return (await res.json()) as Assessment[];
}
/** practitioner ของ user (generated-emr-api) — ไม่มี = null */
async function practitionerOf(page: Page, auth: () => string, userId: string): Promise<{ id: number; display: string } | null> {
  const res = await page.request.get(`/generated-emr-api/practitioners?filter[userId][equals]=${userId}&page=1&perPage=1`, { headers: { authorization: auth() } });
  await expectOk(res, `อ่าน practitioner ของ user ${userId}`);
  const row = ((await res.json()) as { data?: { id: number; display: string; deletedAt?: string | null }[] }).data?.[0];
  return row ? { id: row.id, display: row.display } : null;
}
/** user ที่ล็อกอินในหน้านั้น (จาก Bearer token ที่แอปส่ง) */
function whoAmI(auth: () => string) {
  const claims = JSON.parse(Buffer.from(auth().replace(/^Bearer\s+/i, '').split('.')[1], 'base64url').toString()) as { sub: string; preferred_username?: string };
  return { sub: claims.sub, username: claims.preferred_username ?? '' };
}

// ------------------------------------------------------------------------------------------------
async function openAs(browser: Browser, role: 'Nurse' | 'Doctor'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(recordNotices);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, role);
  return page;
}
async function closeWindow(page: Page | undefined) {
  if (!page) return;
  await hideCompareTable(page).catch(() => undefined);
  await finishVideo(page).catch(() => undefined);
  await page.context().close().catch(() => undefined);
}

const history = (page: Page) => page.getByRole('main').locator('[class*="_triage-history_"]').first();
const historyItems = (page: Page) => history(page).locator('[class*="_triage-history-item_"]');
const historyItem = (page: Page, kind: RegExp) => historyItems(page).filter({ hasText: kind }).first();
// dev-x: "โดย <ชื่อ>" เป็นบรรทัดแยก · SBH Prod (18 พ.ย. 2026): ต่อท้ายบรรทัดเวลา "เวลาที่บันทึก: … · โดย <ชื่อ>"
const byLine = (item: Locator) => item.getByText(/(^|·)\s*โดย\s/).last();
const FIRST = /การคัดกรองครั้งแรก/;
const REASSESS = /การประเมินซ้ำ/;
const readBy = async (item: Locator) => norm((await byLine(item).innerText({ timeout: 5_000 }).catch(() => '')).match(/(?:^|·)\s*โดย\s*(.+?)\s*$/)?.[1]);

/** SBH Prod: ฟอร์มย่อยขึ้น "ไม่สามารถแสดงฟอร์มได้" → กด ดาวน์โหลดอีกครั้ง วนจนขึ้นครบ (แบบ SBH-3931 / SBH-3610) */
async function ensureFormsLoaded(page: Page) {
  const main = page.getByRole('main');
  const panel = erTriagePanel(page);
  await expect(async () => {
    const retry = main.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
    for (let k = await retry.count(); k > 0; k--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first())).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText('ไม่สามารถแสดงฟอร์มได้')).toHaveCount(0, { timeout: 5_000 });
  }, 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toPass({ timeout: 240_000 });
}

/** รอแถบ "กำลังรอการเชื่อมต่อ…" ของหน้า Visit หาย + layout นิ่ง ก่อนตีกรอบ (รอบแรก 18 พ.ย. กรอบปุ่ม คัดกรองซ้ำ เยื้อง ~60 px เพราะแถบโผล่หลังวาดกรอบ) */
async function settle(page: Page, target: Locator) {
  await page.getByText(/กำลังรอการเชื่อมต่อ/).first().waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => undefined);
  let last = '';
  for (let i = 0; i < 20; i++) {
    const box = await target.boundingBox().catch(() => null);
    const now = box ? `${Math.round(box.x)},${Math.round(box.y)}` : '';
    if (now && now === last) break;
    last = now;
    await page.waitForTimeout(500);
  }
}

/** เปิดหน้า Visit แล้วรอประวัติการคัดกรองครบตามจำนวน */
async function openHistory(page: Page, visit: ErVisit, count: number) {
  await gotoVisit(page, visit);
  await expect(async () => {
    await expect(historyItems(page)).toHaveCount(count, { timeout: 10_000 });
  }, `ประวัติการคัดกรองต้องมี ${count} รายการ`).toPass({ timeout: 150_000 });
  await historyItems(page).first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(2_000);
}

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3964 ประวัติการคัดกรองแสดงชื่อผู้ประเมิน', () => {
  test.setTimeout(30 * 60_000);
  const windows: Page[] = [];
  test.afterEach(async () => {
    for (const p of windows.splice(0)) await closeWindow(p);
  });

  test('ผู้ป่วย AUTO: Nurse คัดกรองครั้งแรก → บัญชีอื่นคัดกรองซ้ำ → user1 แก้ไขเวลาที่ประเมิน', tag, async ({ page, browser }) => {
    const main = makeRunner(page);
    const authMain = trackAuthorization(page);

    // ---------- เตรียม: ผู้ป่วย AUTO ใหม่ + เปิด Visit ER (ยังไม่คัดกรอง) ด้วย user1
    let visit: ErVisit;
    const env = process.env.SBH3964_VISIT?.split(',');
    if (env?.length === 3) {
      visit = { hn: env[0], vn: env[1], en: env[2] };
      main.note('ผู้ป่วย', `รายเดิม HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    } else {
      visit = await test.step('เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ + เปิด Visit ER (ยังไม่คัดกรอง) — user1', async () => {
        await gotoErDashboard(page);
        const patient = newTestPatient('Assessor3964');
        const v = await registerAndOpenErVisit(page, patient);
        await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
        fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
        fs.writeFileSync(STATE_FILE, JSON.stringify([...readState(), { ...v, name: `${patient.firstName} ${patient.familyName}`, at: new Date().toISOString() }], null, 2));
        if (SYSTEM !== 'dev-x') recordMockPatient('SBH-3964', patient, v, `SBH-3964 ${SYSTEM} · Visit ER + Nurse คัดกรอง + คัดกรองซ้ำ + แก้เวลาที่ประเมิน (ปิด Visit ท้ายงานด้วย @SBH-3964-CLOSE)`);
        main.note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${v.hn} · ${v.vn} · ${v.en}`);
        return v;
      });
    }
    const users: Record<string, { sub: string; username: string; practitioner: { id: number; display: string } | null }> = {};

    // ================================================================================== ข้อ 1
    const nurse = await openAs(browser, 'Nurse');
    windows.push(nurse);
    const N = makeRunner(nurse);
    const authNurse = trackAuthorization(nurse);
    if (run(1)) {
      await startClip(nurse, 'item-1');
      await N.soft('ข้อ 1 (SBH-3964) Nurse คัดกรองครั้งแรก → ประวัติแสดง "โดย <ชื่อพยาบาล>"', async () => {
        await gotoVisit(nurse, visit);
        const panel = erTriagePanel(nurse);
        await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first())).toBeEditable({ timeout: 150_000 });
        await restartVideo(nurse);
        const me = whoAmI(authNurse);
        users.Nurse = { ...me, practitioner: await practitionerOf(nurse, authNurse, me.sub) };
        N.note('ข้อ 1 ผู้ใช้', `x-nurse: user ${me.username} · practitioner ${users.Nurse.practitioner?.display ?? '(ไม่มี)'}`);
        const post = await triageAndSave(nurse, visit, { level: 3, zone: 'Urgency' }, true, 'ก่อนกด — Nurse บันทึกคัดกรอง ESI 3 Urgency');
        N.note('ข้อ 1 POST triage-assessments', String(post));
        const toast = nurse.getByText(TRIAGE_SAVED).first();
        if (await toast.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false)) {
          await toast.hover().catch(() => undefined);
          await markEvidence(alerted(toast, TRIAGE_SAVED)).catch(() => undefined);
          await snapEvidence(nurse, 'หลังกด — บันทึกคัดกรองสำเร็จ');
          await clearEvidenceMarks(nurse);
        }
        await dismissToast(nurse, TRIAGE_SAVED).catch(() => undefined);
        await expect(historyItems(nurse).first(), 'หลังบันทึกต้องเห็นประวัติการคัดกรอง').toBeVisible({ timeout: 150_000 });
        await expect(byLine(historyItem(nurse, FIRST)), 'รายการครั้งแรกต้องมีบรรทัด "โดย …"').toBeVisible({ timeout: 30_000 }).catch(() => undefined);
        await nurse.waitForTimeout(1_500);
        const item = historyItem(nurse, FIRST);
        await item.scrollIntoViewIfNeeded();
        await settle(nurse, item);
        const shown = await readBy(item);
        const api = await fetchAssessments(nurse, authNurse, visit.en);
        const first = api.find((a) => a.kind === 'first_triage');
        N.note('ข้อ 1 API assessedBy', JSON.stringify(first?.assessedBy ?? null));
        N.note('ข้อ 1 รายการบนจอ', (await historyItems(nurse).allInnerTexts()).map(norm).join(' || '));
        const exp = users.Nurse.practitioner?.display ?? users.Nurse.username;
        const rows: CompareRow[] = [
          { label: 'จำนวนรายการ', values: ['1 (การคัดกรองครั้งแรก)', String(await historyItems(nurse).count())], same: (await historyItems(nurse).count()) === 1 },
          { label: 'ชื่อบนรายการ', values: [`โดย ${exp}`, shown ? `โดย ${shown}` : '(ไม่แสดง)'], same: shown === exp },
          { label: 'API assessedBy.display', values: [exp, first?.assessedBy?.display ?? '(ไม่มี)'], same: first?.assessedBy?.display === exp },
          { label: 'API assessedBy.userId', values: [`x-nurse (${me.sub.slice(0, 8)}…)`, first?.assessedBy?.userId ? `${first.assessedBy.userId.slice(0, 8)}…` : '(ไม่มี)'], same: first?.assessedBy?.userId === me.sub },
          { label: 'API assessedBy.practitionerId', values: [String(users.Nurse.practitioner?.id ?? '-'), String(first?.assessedBy?.practitionerId ?? '-')], same: first?.assessedBy?.practitionerId === (users.Nurse.practitioner?.id ?? null) },
        ];
        await showCompareTable(nurse, 'SBH-3964 ข้อ 1', ['Expected', 'จริง'], rows, { side: 'right' });
        await markEvidence(expected(byLine(item).or(item).first(), rows[1].same ? `โดย ${exp}` : `โดย ${exp} · จริง: ${shown || 'ไม่แสดง'}`));
        await holdForClip(nurse, 2_500);
        expect(bad(rows)).toEqual([]);
      });
      await holdForClip(nurse, 1_500);
      await hideCompareTable(nurse);
    }

    // ================================================================================== ข้อ 2
    let R2: ReturnType<typeof makeRunner> | undefined;
    let reWindow: Page = page;
    let reRole = 'user1 (Super_User)';
    let authRe = authMain;
    if (run(2)) {
      const doctor = await openAs(browser, 'Doctor');
      windows.push(doctor);
      const authDoctor = trackAuthorization(doctor);
      await openHistory(doctor, visit, 1);
      const redoDoctor = doctor.getByRole('main').getByRole('button', { name: 'redo คัดกรองซ้ำ' }).first();
      const doctorCan = await redoDoctor.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
      if (doctorCan) {
        reWindow = doctor;
        reRole = `Doctor (${whoAmI(authDoctor).username})`;
        authRe = authDoctor;
      } else {
        main.note('ข้อ 2 หมายเหตุ', `บัญชี Doctor (${whoAmI(authDoctor).username}) ไม่เห็นปุ่ม คัดกรองซ้ำ ใน 30 วิ → ใช้ user1 คัดกรองซ้ำแทน`);
        await gotoVisit(page, visit);
      }
      const R = makeRunner(reWindow);
      await startClip(reWindow, 'item-2');
      await R.soft(`ข้อ 2 (SBH-3964) ${reRole} คัดกรองซ้ำ → รายการใหม่ชื่อบัญชีนั้น รายการแรกยังชื่อพยาบาล`, async () => {
        if (reWindow === page) await openHistory(page, visit, 1);
        await restartVideo(reWindow);
        const me = whoAmI(authRe);
        users.Re = { ...me, practitioner: await practitionerOf(reWindow, authRe, me.sub) };
        R.note('ข้อ 2 ผู้ใช้', `${reRole}: user ${me.username} · practitioner ${users.Re.practitioner?.display ?? '(ไม่มี)'}`);
        const before = await readBy(historyItem(reWindow, FIRST));
        const redo = reWindow.getByRole('main').getByRole('button', { name: 'redo คัดกรองซ้ำ' }).first();
        await expect(redo).toBeVisible({ timeout: 60_000 });
        await redo.scrollIntoViewIfNeeded();
        await settle(reWindow, redo);
        await markEvidence(expected(byLine(historyItem(reWindow, FIRST)), `ก่อนคัดกรองซ้ำ: โดย ${before || '-'}`), clicked(redo, 'คัดกรองซ้ำ'));
        await snapEvidence(reWindow, 'ก่อนกด — คัดกรองซ้ำ');
        await clearEvidenceMarks(reWindow);
        await redo.click();
        await expect(reWindow.getByRole('main').getByRole('heading', { name: 'การคัดกรองครั้งใหม่' }).first()).toBeVisible({ timeout: 60_000 });
        const post = await triageAndSave(reWindow, visit, { level: 2, zone: 'Resuscitation' }, false, 'ก่อนกด — บันทึกคัดกรองซ้ำ ESI 2 Resuscitation');
        R.note('ข้อ 2 POST triage-assessments', String(post));
        await dismissToast(reWindow, TRIAGE_SAVED).catch(() => undefined);
        await expect(async () => {
          await expect(historyItems(reWindow)).toHaveCount(2, { timeout: 10_000 });
          await expect(byLine(historyItem(reWindow, REASSESS))).toBeVisible({ timeout: 5_000 });
        }, 'หลังคัดกรองซ้ำต้องมี 2 รายการ').toPass({ timeout: 150_000 });
        await reWindow.waitForTimeout(1_500);
        await historyItems(reWindow).first().scrollIntoViewIfNeeded();
        await settle(reWindow, historyItem(reWindow, REASSESS));
        const re = await readBy(historyItem(reWindow, REASSESS));
        const first = await readBy(historyItem(reWindow, FIRST));
        const api = await fetchAssessments(reWindow, authRe, visit.en);
        const aRe = api.find((a) => a.kind === 'reassessment');
        const aFirst = api.find((a) => a.kind === 'first_triage');
        R.note('ข้อ 2 API assessedBy', api.map((a) => `${a.kind}: ${JSON.stringify(a.assessedBy)}`).join(' | '));
        R.note('ข้อ 2 รายการบนจอ', (await historyItems(reWindow).allInnerTexts()).map(norm).join(' || '));
        const expRe = users.Re.practitioner?.display ?? users.Re.username;
        const expFirst = users.Nurse?.practitioner?.display ?? aFirst?.assessedBy?.display ?? '';
        const rows: CompareRow[] = [
          { label: 'การประเมินซ้ำ (บนจอ)', values: [`โดย ${expRe}`, re ? `โดย ${re}` : '(ไม่แสดง)'], same: re === expRe },
          { label: 'การคัดกรองครั้งแรก (บนจอ)', values: [`โดย ${expFirst}`, first ? `โดย ${first}` : '(ไม่แสดง)'], same: first === expFirst },
          { label: 'API การประเมินซ้ำ', values: [expRe, aRe?.assessedBy?.display ?? '(ไม่มี)'], same: aRe?.assessedBy?.display === expRe && aRe?.assessedBy?.userId === me.sub },
          { label: 'API ครั้งแรก', values: [expFirst, aFirst?.assessedBy?.display ?? '(ไม่มี)'], same: aFirst?.assessedBy?.display === expFirst },
        ];
        await showCompareTable(reWindow, 'SBH-3964 ข้อ 2', ['Expected', 'จริง'], rows, { side: 'right' });
        await markEvidence(
          expected(byLine(historyItem(reWindow, REASSESS)), rows[0].same ? `ประเมินซ้ำ โดย ${expRe}` : `โดย ${expRe} · จริง: ${re || 'ไม่แสดง'}`),
          expected(byLine(historyItem(reWindow, FIRST)), rows[1].same ? `ครั้งแรก โดย ${expFirst}` : `โดย ${expFirst} · จริง: ${first || 'ไม่แสดง'}`),
        );
        await holdForClip(reWindow, 2_500);
        expect(bad(rows)).toEqual([]);
      });
      await holdForClip(reWindow, 1_500);
      await hideCompareTable(reWindow);
      R2 = R;
    }

    // ================================================================================== ข้อ 3
    if (run(3)) {
      await startClip(page, 'item-3');
      await main.soft('ข้อ 3 (SBH-3964) user1 แก้ไขเวลาที่ประเมินของรายการแรก → ชื่อผู้ประเมินไม่เปลี่ยน', async () => {
        const count = (await fetchAssessments(page, authMain, visit.en).catch(() => [])).length || (run(2) ? 2 : 1);
        await openHistory(page, visit, count);
        await restartVideo(page);
        const me = whoAmI(authMain);
        users.Editor = { ...me, practitioner: await practitionerOf(page, authMain, me.sub) };
        main.note('ข้อ 3 ผู้ใช้', `user ${me.username} · practitioner ${users.Editor.practitioner?.display ?? '(ไม่มี)'}`);
        const apiBefore = await fetchAssessments(page, authMain, visit.en);
        const firstBefore = apiBefore.find((a) => a.kind === 'first_triage');
        const item = historyItem(page, FIRST);
        await item.scrollIntoViewIfNeeded();
        const shownBefore = await readBy(item);
        const edit = item.getByRole('button', { name: /แก้ไข/ }).first();
        await expect(edit, 'user1 ต้องเห็นปุ่ม แก้ไข ของรายการครั้งแรก').toBeVisible({ timeout: 30_000 });
        await settle(page, edit);
        await markEvidence(expected(byLine(item), `ก่อนแก้: โดย ${shownBefore || '-'}`), clicked(edit, 'แก้ไข'));
        await snapEvidence(page, 'ก่อนกด — แก้ไขรายการครั้งแรก');
        await clearEvidenceMarks(page);
        await edit.click();
        const dialog = page.getByRole('dialog').last();
        await expect(dialog).toBeVisible({ timeout: 30_000 });
        const picker = dialog.locator('.ant-picker input').first();
        const old = await picker.inputValue();
        const m = old.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
        if (!m) throw new Error(`อ่านเวลาที่ประเมินไม่ได้: "${old}"`);
        const be = Number(m[1]) > 2400 ? 543 : 0;
        const d = new Date(Number(m[1]) - be, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]) - 5, Number(m[6] ?? 0));
        const p2 = (x: number) => String(x).padStart(2, '0');
        const next = old.replace(m[0], `${d.getFullYear() + be}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}${m[6] !== undefined ? `:${p2(d.getSeconds())}` : ''}`);
        await picker.click();
        await picker.press('Control+a');
        await picker.pressSequentially(next, { delay: 30 });
        await picker.press('Enter');
        await page.waitForTimeout(800);
        const ok = dialog.getByRole('button', { name: /บันทึก|ยืนยัน|ตกลง/ }).last();
        await markEvidence(filled(picker, `เวลาที่ประเมิน ${next}`), clicked(ok, 'บันทึก'));
        await snapEvidence(page, 'ก่อนกด — บันทึกเวลาที่ประเมินใหม่');
        await clearEvidenceMarks(page);
        const put = waitForApi(page, 'PUT', /\/cortex-api\/er\/encounters\/[^/]+\/triage-assessments\//, 60_000).catch(() => null);
        await ok.click();
        const res = await put;
        const status = res ? `${res.status()}` : '(ไม่มีคำขอ)';
        const toast = page.getByText('อัปเดตการประเมินแล้ว').first();
        const toastShown = await toast.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false);
        if (toastShown) {
          await toast.hover().catch(() => undefined);
          await markEvidence(alerted(toast, 'อัปเดตการประเมินแล้ว')).catch(() => undefined);
          await snapEvidence(page, 'หลังกด — อัปเดตการประเมินแล้ว');
          await clearEvidenceMarks(page);
        }
        await expect(dialog).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
        main.note('ข้อ 3 PUT triage-assessments', status);
        await dismissToast(page, 'อัปเดตการประเมินแล้ว').catch(() => undefined);
        // รอรายการวาดใหม่ด้วยเวลาที่แก้ (HH:mm)
        const hhmm = next.match(/\d{2}:\d{2}(?=(:\d{2})?$)/)?.[0] ?? '';
        await expect(historyItem(page, FIRST)).toContainText(hhmm, { timeout: 30_000 }).catch(() => undefined);
        await page.waitForTimeout(1_500);
        const apiAfter = await fetchAssessments(page, authMain, visit.en);
        const firstAfter = apiAfter.find((a) => a.kind === 'first_triage');
        main.note('ข้อ 3 API ครั้งแรก ก่อน / หลัง', `${JSON.stringify({ at: firstBefore?.assessedAt, by: firstBefore?.assessedBy })} → ${JSON.stringify({ at: firstAfter?.assessedAt, by: firstAfter?.assessedBy })}`);
        const after = historyItem(page, FIRST);
        await after.scrollIntoViewIfNeeded();
        const shownAfter = await readBy(after);
        const lineText = norm(await after.innerText());
        main.note('ข้อ 3 รายการบนจอหลังแก้', (await historyItems(page).allInnerTexts()).map(norm).join(' || '));
        const editorName = users.Editor.practitioner?.display ?? users.Editor.username;
        const rows: CompareRow[] = [
          { label: 'บันทึกแก้ไข', values: ['อัปเดตการประเมินแล้ว', toastShown ? `อัปเดตการประเมินแล้ว (${status})` : `ไม่มีแจ้งเตือน (${status})`], same: toastShown },
          { label: 'เวลาที่ประเมินบนรายการ', values: [`… ${hhmm}`, lineText.match(/\d{2}\/\d{2}\/\d{4},? \d{2}:\d{2}/)?.[0] ?? lineText.slice(0, 30)], same: !!hhmm && lineText.includes(hhmm) },
          { label: 'ชื่อผู้ประเมิน (บนจอ)', values: [`โดย ${shownBefore} (ไม่เปลี่ยน)`, shownAfter ? `โดย ${shownAfter}` : '(ไม่แสดง)'], same: !!shownBefore && shownAfter === shownBefore },
          { label: `ไม่เป็นชื่อผู้แก้ (${editorName})`, values: ['ไม่ใช่', shownAfter === editorName ? 'ใช่' : 'ไม่ใช่'], same: shownAfter !== editorName },
          { label: 'API assessedBy ครั้งแรก', values: [firstBefore?.assessedBy?.display ?? '-', firstAfter?.assessedBy?.display ?? '-'], same: JSON.stringify(firstBefore?.assessedBy) === JSON.stringify(firstAfter?.assessedBy) },
        ];
        await showCompareTable(page, 'SBH-3964 ข้อ 3', ['Expected', 'จริง'], rows, { side: 'right' });
        await markEvidence(expected(byLine(after).or(after).first(), rows[2].same && rows[3].same ? `หลังแก้ยังเป็น โดย ${shownAfter}` : `โดย ${shownBefore} · จริง: ${shownAfter || 'ไม่แสดง'}`));
        await holdForClip(page, 2_500);
        expect(bad(rows)).toEqual([]);
      });
      await holdForClip(page, 1_500);
      await hideCompareTable(page);
    }

    N.finish();
    R2?.finish();
    main.finish();
  });

  // ================================================================================== ข้อ 4 (อ่านอย่างเดียว)
  test('ข้อ 4 รายการที่ผู้ประเมินไม่มี practitioner แสดงชื่อบัญชีผู้ใช้ (อ่านอย่างเดียว)', { tag: ['@SBH-3964', '@SBH-3964-NOPR'] }, async ({ page }) => {
    const env = process.env.SBH3964_NOPR?.split(',');
    test.skip(env?.length !== 3, 'ไม่มีผู้ป่วยตัวอย่าง (SBH3964_NOPR=HN,VN,EN)');
    const visit = { hn: env![0], vn: env![1], en: env![2] };
    const R = makeRunner(page);
    const auth = trackAuthorization(page);
    await startClip(page, 'item-4');
    await R.soft('ข้อ 4 (SBH-3964) ผู้ประเมินไม่มี practitioner → แสดงชื่อบัญชีผู้ใช้', async () => {
      await gotoVisit(page, visit);
      await expect(historyItems(page).first()).toBeVisible({ timeout: 150_000 });
      await restartVideo(page);
      await page.waitForTimeout(2_000);
      const api = await fetchAssessments(page, auth, visit.en);
      const target = api.find((a) => a.assessedBy?.practitionerId == null && a.assessedBy?.userId);
      if (!target) throw new Error('ไม่พบรายการที่ assessedBy ไม่มี practitionerId');
      const pr = await practitionerOf(page, auth, target.assessedBy!.userId!);
      R.note('ข้อ 4 API', `${target.kind} ${target.committedAt} assessedBy ${JSON.stringify(target.assessedBy)} · practitioner ของ user = ${pr ? pr.display : '(ไม่มี)'}`);
      const items = historyItems(page);
      const texts = (await items.allInnerTexts()).map(norm);
      R.note('ข้อ 4 รายการบนจอ', texts.join(' || '));
      const idx = texts.findIndex((t) => t.includes(`โดย ${target.assessedBy!.display}`));
      const item = idx >= 0 ? items.nth(idx) : items.filter({ hasText: target.kind === 'first_triage' ? FIRST : REASSESS }).first();
      await item.scrollIntoViewIfNeeded();
      const shown = await readBy(item);
      const rows: CompareRow[] = [
        { label: 'practitioner ของ user', values: ['ไม่มี', pr ? pr.display : 'ไม่มี'], same: !pr },
        { label: 'API assessedBy.display', values: ['ชื่อบัญชีผู้ใช้', target.assessedBy?.display ?? '-'], same: !!target.assessedBy?.display },
        { label: 'ชื่อบนรายการ', values: [`โดย ${target.assessedBy?.display}`, shown ? `โดย ${shown}` : '(ไม่แสดง)'], same: shown === target.assessedBy?.display },
      ];
      await showCompareTable(page, 'SBH-3964 ข้อ 4', ['Expected', 'จริง'], rows, { side: 'right' });
      await markEvidence(expected(byLine(item).or(item).first(), rows[2].same ? `โดย ${shown} (ชื่อบัญชี)` : `ชื่อบัญชี · จริง: ${shown || 'ไม่แสดง'}`));
      await holdForClip(page, 2_500);
      expect(bad(rows)).toEqual([]);
    });
    await holdForClip(page, 1_500);
    R.finish();
  });
});

// ปิด Visit ผู้ป่วยที่เทสสร้าง (อ่านจากไฟล์ state ของระบบที่รัน · ข้ามรายที่ปิดแล้ว) — SBH Prod 18 พ.ย. 2026
test('SBH-3964 ปิด Visit ผู้ป่วยของเทสที่การเงิน', { tag: ['@SBH-3964-CLOSE'] }, async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const state = readState();
  const failed: string[] = [];
  for (const v of state.filter((x) => !x.closed)) {
    await test.step(`ปิด Visit HN ${v.hn} · ${v.vn}`, async () => {
      try {
        const closed = await closeVisitAtCashier(page, v.hn, v.vn);
        v.closed = `${new Date().toISOString()} ${closed.result}`;
        console.log(`    ปิด Visit HN ${v.hn} · ${v.vn} · ${v.en}: ${closed.result}`);
      } catch (e) {
        failed.push(v.hn);
        console.log(`    ปิด Visit HN ${v.hn} · ${v.vn} ไม่สำเร็จ: ${String((e as Error).message).split('\n')[0].slice(0, 220)}`);
      }
    });
  }
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  expect(failed, 'ผู้ป่วยที่ปิด Visit ไม่สำเร็จ').toEqual([]);
});
