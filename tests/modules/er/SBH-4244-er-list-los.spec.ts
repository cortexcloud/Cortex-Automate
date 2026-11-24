import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { cancelErEncounter, dismissToast, expectOk, gotoErDashboard, openCarePanel, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { createAdmitRequest } from '../../../helpers/functions/er-admit';
import { acknowledgeTreatment, chooseDispositionDiagnosis, draftDisposition, graphqlMutation, signDisposition } from '../../../helpers/functions/er-disposition';
import { erDischargeButton, erDischargeConfirm, erListCell, erListRow, erListTab, filterErListByHn, gotoErPatientList, hnSearchBox, openErListTab, type ErListTabKey } from '../../../helpers/functions/er-list';
import { startPhysicianNote, waitPhysicianNoteForm } from '../../../helpers/functions/er-physician-note';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erSummarySection, fieldOf, openErSummary, readFields } from '../../../helpers/functions/er-summary';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { ipdDischarge, putToBed } from '../../../helpers/functions/ipd-admit';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit, options, pick } from '../../../mock-data/uat-play';

// SBH-4244 [ER][ER Patient List] คอลัมน์ "LOS" ในหน้ารายการผู้ป่วย ER — EXE SBH-4300 · HPY SBH-4302 (TC-001–019) · EDG SBH-4323 (TC-020–026) · Dev-X
// ตัวแก้ (dev-x 19 พ.ย. 2026 · index-D4lj4a52.js · chunk รายการ index-FPjiTKvy.js):
//   LOS (วินาที) = ยกเลิก / ไม่มี arrivedAt → "-" · ไม่มี erDepartureAt: แท็บ ส่งคลินิก / รับเป็นผู้ป่วยใน / จำหน่าย / เสร็จสิ้น → "-" อื่นๆ นับถึงตอนนี้ · มี → erDepartureAt − arrivedAt
//   รูปแบบ (locale er duration.*): < 60 วิ "< 1 นาที" · "Y นาที" · "X ชม." (นาที = 0) · "X ชม. Y นาที" · ไม่มีหน่วยวัน
//   คอลัมน์ key `los` width 110 อยู่ก่อน "สถานะ" · sorter (descend → ascend) · null อยู่ท้ายทั้ง 2 ทิศ · sort เริ่มต้น ESI → คิว
//   แผงคอลัมน์จริงคือปุ่ม "ตั้งค่าตาราง" (⋮) ปุ่มตา "ซ่อน LOS" / "แสดง LOS" · แผงขึ้น "บันทึกแล้ว" = เก็บค่าในบัญชี → TC-014 แสดงคืนเสมอ · ห้ามกด "แก้ไขค่าเริ่มต้นของโรงพยาบาล"
// คำตอบผู้ใช้ 19 พ.ย. 2026: ผ่าน = Done on dev-x · ไม่ผ่าน = Failed · TC-022 (ตั้งค่าก่อน deploy) ปรับเป็น Canceled ไม่รัน · ท้ายงานปิด Visit รายที่ยังค้างบนบอร์ด
// ผู้ป่วย AUTO (R10) เตรียมทีละราย (เทส PREP-<key>) จดลง .cache/SBH-4244/state-<ระบบ>.json:
//   A รอคัดกรอง (+ TC-023 ทันทีหลังลงทะเบียน) · B ESI 3 รอตรวจ · C กำลังตรวจ · D รอจำหน่าย · E รอเตียง · F Admit + ลงเตียง SBHAUTO (R97)
//   G จำหน่าย · H ส่งคลินิกอื่น · I ปิด Visit ไม่จำหน่าย · J ยกเลิก · K Admit มี AN ไม่ลงเตียง + ปิด Visit (SSB)
//   TC-021 (รอเตียงที่ปิด Visit) / TC-026 (เกิน 24 ชม.) ใช้ผู้ป่วย AUTO เดิมบน dev-x ที่ตรงเงื่อนไข (อ่านอย่างเดียว · เลือกจาก API ตอนรัน)
// รัน (dev-x): --grep "@SBH-4244-PREP-A( |$)" … แล้ว @SBH-4244-LOS · @SBH-4244-BOARD · @SBH-4244-B · @SBH-4244-BVA · @SBH-4244-COL · ปิด Visit ท้ายงาน @SBH-4244-CLOSE

const STATE_FILE = path.join('.cache', 'SBH-4244', `state-${SYSTEM}.json`);
// SBH Prod (ผู้ใช้อนุญาต 21 พ.ย. 2026 · R261): รายการ / บอร์ดมีผู้ป่วยจริง → ก่อนเริ่มคลิปทุก TC กรองรายการด้วย "AUTO" · บอร์ดเบลอการ์ดที่ไม่ใช่ AUTO (ผู้ใช้เลือก) · TC-021 / 026 ใช้ผู้ป่วย AUTO ของเทส (L / A) ไม่หยิบผู้ป่วยอื่น
const IS_PROD = SYSTEM === 'sbh-prod';
const ISSUE: Record<string, string> = {
  '001': 'SBH-4303', '002': 'SBH-4304', '003': 'SBH-4305', '004': 'SBH-4306', '005': 'SBH-4307', '006': 'SBH-4308', '007': 'SBH-4309', '008': 'SBH-4311',
  '009': 'SBH-4312', '010': 'SBH-4313', '011': 'SBH-4314', '012': 'SBH-4315', '013': 'SBH-4316', '014': 'SBH-4317', '015': 'SBH-4318', '016': 'SBH-4319',
  '017': 'SBH-4320', '018': 'SBH-4321', '019': 'SBH-4322', '020': 'SBH-4324', '021': 'SBH-4325', '023': 'SBH-4327', '024': 'SBH-4328', '025': 'SBH-4329', '026': 'SBH-4330',
};
const TC = (n: string) => `TC-${n} (${ISSUE[n]})`;
const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-4244' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const row = (label: string, want: string, got: string, same = want === got, result?: string): CompareRow => ({ label, values: [want, got], same, ...(result ? { result } : {}) });
const info = (label: string, value: string): CompareRow => ({ label, values: [value, value], same: true, result: 'ข้อมูล' });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- เวลา / รูปแบบ
/** รูปแบบเดียวกับแอป (wt + locale er duration.*) */
function fmtLos(seconds: number): string {
  const m = Math.floor(seconds / 60);
  if (m === 0) return '< 1 นาที';
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h === 0 ? `${r} นาที` : r === 0 ? `${h} ชม.` : `${h} ชม. ${r} นาที`;
}
/** ข้อความ LOS บนจอ → นาที (null = "-" / อ่านไม่ได้) */
function losMinutes(text: string): number | null {
  const t = norm(text);
  if (t === '< 1 นาที') return 0;
  const m = t.match(/^(?:(\d+) ชม\.)?\s*(?:(\d+) นาที)?$/);
  if (!m || (!m[1] && !m[2])) return null;
  return Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
}
const FORMAT = /^(< 1 นาที|\d+ นาที|\d+ ชม\.|\d+ ชม\. \d+ นาที)$/;
const thai = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', hour12: false, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-');
const secBetween = (a: string, b: string | number) => Math.floor(((typeof b === 'number' ? b : Date.parse(b)) - Date.parse(a)) / 1000);
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());

// ---------------------------------------------------------------- state
type Saved = ErVisit & { name: string; at: string; event?: string; eventAt?: string; ward?: string; extra?: Record<string, string> };
function loadState(): Record<string, Saved> {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; }
}
function saveState(key: string, v: Partial<Saved>) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  const all = loadState();
  all[key] = { ...(all[key] ?? {}), ...v } as Saved;
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}

// ---------------------------------------------------------------- API
type Enc = Record<string, unknown> & { en: string; hn: string; arrivedAt: string | null; erDepartureAt: string | null; patientStatus: string; latestStatusCode: string; visitClosed?: boolean; triagedAt: string | null; waitTimeLimitSeconds: number | null; admitRequestedAt?: string | null; startedTreatmentAt?: string | null; treatmentStage?: string | null; an?: string | null };
async function fetchEnc(page: Page, auth: () => string, en: string, dates: string[] = [today()]): Promise<Enc | undefined> {
  for (const q of ['scope=current_queue', ...dates.map((d) => `date=${d}`)]) {
    for (let i = 0; i < 3; i++) {
      const r = await page.request.get(`/cortex-api/er/dashboard/encounters?${q}`, { headers: { authorization: auth() } }).catch(() => undefined);
      if (!r || r.status() >= 500) { await sleep(3000); continue; }
      const hit = ((await r.json()) as Enc[]).find((e) => e.en === en);
      if (hit) return hit;
      break;
    }
  }
  return undefined;
}
async function fetchAll(page: Page, auth: () => string, q: string): Promise<Enc[]> {
  const r = await page.request.get(`/cortex-api/er/dashboard/encounters?${q}`, { headers: { authorization: auth() } });
  await expectOk(r, `อ่าน API บอร์ด ${q}`);
  return (await r.json()) as Enc[];
}
const dayOf = (iso: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date(iso));

// ---------------------------------------------------------------- หน้ารายการ
async function openList(page: Page) {
  for (let i = 1; ; i++) {
    try { await gotoErPatientList(page); return; } catch (e) { if (i >= 3) throw e; console.log(`    หน้ารายการ ER โหลดไม่ขึ้น รอบ ${i} — โหลดใหม่`); }
  }
}
/** หลักฐาน (Sub Agent 19 พ.ย.: คลิปจอขาว 6–22 วิ ตอนโหลดหน้า) — โหลดหน้ารายการในคลิป gap ให้แถวขึ้นก่อน แล้วค่อย startClip ของ TC */
async function listReady(page: Page) {
  await startClip(page, 'gap');
  await openList(page).catch(() => undefined);
  await page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).first().waitFor({ timeout: 60_000 }).catch(() => undefined);
  if (IS_PROD) await filterAuto(page);
  await page.waitForTimeout(800);
}
/** Prod: ช่องค้นหา "AUTO" ให้ตารางเหลือเฉพาะผู้ป่วย Mock (ไม่ติดผู้ป่วยจริงในภาพ / คลิป) */
async function filterAuto(page: Page) {
  await hnSearchBox(page).fill('AUTO');
  await page.waitForTimeout(1_500);
}
/** Prod: เบลอการ์ดบนบอร์ดที่ไม่ใช่ผู้ป่วย AUTO (บอร์ดไม่มีช่องค้นหา · ผู้ใช้เลือก 21 พ.ย.) — ใส่ซ้ำทุก 300 ms กัน React วาดใหม่ */
async function blurOthers(page: Page) {
  if (!IS_PROD) return;
  await page.evaluate(() => {
    const apply = () => {
      const hns = Array.from(document.querySelectorAll('main *')).filter((el) => el.childElementCount === 0 && /^HN: d+$/.test((el.textContent || '').trim()));
      for (const hn of hns) {
        let card = hn as HTMLElement;
        while (card.parentElement && (card.parentElement.textContent || '').split('HN: ').length === 2) card = card.parentElement;
        card.style.filter = /AUTO/.test(card.textContent || '') ? '' : 'blur(8px)';
      }
    };
    apply();
    const w = window as unknown as { __blur4244?: number };
    if (!w.__blur4244) w.__blur4244 = window.setInterval(apply, 300);
  });
  await page.waitForTimeout(800);
}
/** Sub Agent 19 พ.ย. (BOARD-01): นาทีเปลี่ยนระหว่างอ่านค่ากับถ่ายภาพ (ป้าย 33 · จอ 34) → ถ้าเหลือ < 20 วิจะขึ้นนาทีใหม่ รอให้ข้ามไปก่อน */
async function avoidMinuteEdge(page: Page, fromIso: string) {
  if (!fromIso) return;
  const s = Math.floor((Date.now() - Date.parse(fromIso)) / 1000) % 60;
  if (s > 40) await page.waitForTimeout((62 - s) * 1000);
}
async function boardReady(page: Page) {
  await startClip(page, 'gap');
  await openBoard(page).catch(() => undefined);
  await blurOthers(page);
}
async function headers(page: Page): Promise<string[]> {
  return (await page.getByRole('main').locator('thead').filter({ visible: true }).first().locator('th').allInnerTexts()).map((t) => norm(t)).filter(Boolean);
}
const losHeader = (page: Page) => page.getByRole('main').locator('thead').filter({ visible: true }).first().locator('th').filter({ hasText: /^\s*LOS\s*$/ }).first();
/** เปิดแท็บ + กรอง HN → แถวของ EN (รอขึ้น) */
async function findRow(page: Page, v: { hn: string; en: string }, tab: ErListTabKey): Promise<Locator> {
  await filterErListByHn(page, v.hn);
  const line = erListRow(page, v.en).first();
  await expect(async () => {
    await openErListTab(page, tab);
    await line.waitFor({ state: 'visible', timeout: 6_000 });
  }, `HN ${v.hn} (${v.en}) ต้องอยู่แท็บ ${tab}`).toPass({ timeout: 90_000 });
  return line;
}
async function readLos(page: Page, line: Locator) {
  const cell = await erListCell(page, line, 'LOS');
  const status = norm(await (await erListCell(page, line, 'สถานะ')).innerText().catch(() => ''));
  return { cell, text: norm(await cell.innerText()), status, rowText: norm(await line.innerText()) };
}

// ---------------------------------------------------------------- เตรียมผู้ป่วย
async function triageEsi(page: Page, visit: ErVisit, level: 3 | 5 = 3, zone?: string) {
  const panel = erTriagePanel(page);
  const main = page.getByRole('main');
  await expect(async () => {
    const retry = main.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
    for (let k = await retry.count(); k > 0; k--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first()).toBeVisible({ timeout: 15_000 });
    await expect(main.getByText('ไม่สามารถแสดงฟอร์มได้')).toHaveCount(0, { timeout: 5_000 });
  }, 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toPass({ timeout: 240_000 });
  await fillErTriageForm(page, { level, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(3_000);
  const locked = main.getByText('ร่างถูกแก้ไขจากที่อื่น', { exact: false });
  for (let i = 0; i < 3 && (await locked.isVisible().catch(() => false)); i++) {
    // ปุ่มหมุนโหลด (disabled) ระหว่างระบบเก็บร่างเอง → กดเมื่อกดได้ ไม่งั้นข้าม (B2 19 พ.ย.)
    await page.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).first().click({ timeout: 60_000 }).catch(() => undefined);
    await page.waitForTimeout(5_000);
  }
  const zones = panel.locator('[class*="er-triage-zone-options"] button');
  await expect(zones.first(), 'ฟอร์มคัดกรองต้องมีตัวเลือกโซน').toBeVisible({ timeout: 20_000 });
  if (zone) {
    const btn = zones.filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
    await btn.scrollIntoViewIfNeeded();
    if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  } else if (!(await zones.and(page.locator('[aria-pressed="true"]')).count())) {
    const z = zones.filter({ hasText: 'แนะนำ' }).first();
    await z.scrollIntoViewIfNeeded();
    await z.click();
  }
  const saved = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
  await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
  await expectOk(await saved, `PATCH triage-result ${visit.en}`);
}

async function newVisit(page: Page, key: string, note: (t: string, d: string) => void): Promise<ErVisit> {
  for (let i = 1; ; i++) { try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; } }
  const patient = newTestPatient(`L${key}4244`);
  const visit = await registerAndOpenErVisit(page, patient);
  await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
  const name = `${patient.firstName} ${patient.familyName}`;
  saveState(key, { ...visit, name, at: new Date().toISOString() });
  if (IS_PROD) recordMockPatient('SBH-4244', patient, visit, `SBH-4244 ผู้ป่วย ${key} · Visit ER คอลัมน์ LOS · ปิด Visit ท้ายงาน (A ค้างถึงวันถัดไปสำหรับ TC-026) — ผู้ใช้อนุญาต 21 พ.ย. 2026`);
  note(`ผู้ป่วย ${key}`, `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
  return visit;
}

/** ศูนย์จัดการเตียง → คำขอ Admit ของ HN → สร้าง AN ไม่เลือกเตียง (แบบ SBH-3931 createAnNoBed) */
async function createAnNoBed(page: Page, visit: ErVisit, auth: () => string): Promise<string> {
  const main = page.getByRole('main');
  const selectAfter = (label: RegExp) => main.getByText(label).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
  const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
  await page.goto('/cortex/admission-center/admission-management?tab=admit-request-list');
  const line = main.getByRole('row').filter({ hasText: visit.hn }).first();
  await line.waitFor({ timeout: 90_000 });
  await line.getByRole('button', { name: 'สร้าง AN' }).click();
  await page.waitForURL(/admitRequestId=/, { timeout: 60_000 });
  await main.getByText('รายละเอียด Admit').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  const sticker = main.getByRole('checkbox', { name: 'พิมพ์สติ๊กเกอร์ AN เมื่อบันทึก' });
  if (await sticker.isChecked().catch(() => false)) await sticker.uncheck();
  for (const label of [/^ประเภทการรับ Admit :/, /^รับ Admit จาก :/]) {
    const sel = selectAfter(label);
    if (!/^\s*เลือก\s*$/.test(await sel.innerText())) continue;
    await sel.click();
    await expect(opts.first()).toBeVisible({ timeout: 15_000 });
    await opts.first().click({ timeout: 4_000 }).catch(() => opts.first().click({ force: true }));
    await page.waitForTimeout(600);
  }
  await main.getByRole('button', { name: 'check ส่งข้อมูล' }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
  if (await dialog.waitFor({ timeout: 15_000 }).then(() => true, () => false)) await dialog.getByRole('button', { name: /ยืนยัน/ }).first().click();
  let an = '';
  await expect.poll(async () => {
    const r = await page.request.get(`/cortex-api/er/encounters/${visit.en}`, { headers: { authorization: auth() } });
    an = String(((await r.json().catch(() => ({}))) as { an?: string }).an ?? '');
    return an;
  }, { timeout: 120_000, intervals: [3_000], message: 'Encounter ER ต้องได้ AN' }).not.toBe('');
  return an;
}

/** แท็บ รอจำหน่าย → ปุ่ม จำหน่าย → ยืนยัน (แบบ SBH-3182 dischargeFromEr) · คืนเวลาที่ได้ response */
async function dischargeFromEr(page: Page, visit: ErVisit): Promise<string> {
  await openList(page);
  const line = await findRow(page, visit, 'waiting-for-discharge');
  // Prod 21 พ.ย.: ตั้งค่าตารางของบัญชี user1 (ใช้ร่วมทั้งทีม) ซ่อนคอลัมน์ "จัดการ" → ไม่มีปุ่ม จำหน่าย · แสดงชั่วคราวแล้วซ่อนคืน
  const shown = !(await headers(page)).includes('จัดการ');
  if (shown) await toggleColumn(page, 'จัดการ', true);
  try {
    await erDischargeButton(line).click();
    const confirm = erDischargeConfirm(page);
    const discharged = graphqlMutation(page, 'DischargeEncounterStatus', 40_000);
    await confirm.getByRole('button', { name: 'จำหน่าย', exact: true }).click();
    await expectOk(await discharged, 'จำหน่ายผู้ป่วยออกจาก ER');
    return new Date().toISOString();
  } finally {
    if (shown) await toggleColumn(page, 'จัดการ', false).catch((e: Error) => console.log(`    ซ่อนคอลัมน์ จัดการ คืนไม่สำเร็จ — ${e.message.split('\n')[0]}`));
  }
}
/** แผงตั้งค่าตาราง → ปุ่มตา แสดง / ซ่อน <คอลัมน์> (ค่าถูกเก็บในบัญชี) */
async function toggleColumn(page: Page, name: string, show: boolean) {
  await page.getByRole('main').getByRole('button', { name: 'ตั้งค่าตาราง' }).filter({ visible: true }).first().click();
  const pop = page.locator('.ant-popover:visible').filter({ hasText: 'ตั้งค่าตาราง' }).first();
  await expect(pop).toBeVisible();
  const eye = pop.getByRole('button', { name: `${show ? 'แสดง' : 'ซ่อน'} ${name}`, exact: true });
  await eye.scrollIntoViewIfNeeded();
  await eye.click();
  await page.waitForTimeout(800);
  await page.mouse.click(960, 1000);
  await expect(pop).toBeHidden({ timeout: 5_000 }).catch(() => page.keyboard.press('Escape'));
  await expect.poll(async () => (await headers(page)).includes(name), { message: `คอลัมน์ ${name} ต้อง${show ? 'แสดง' : 'ซ่อน'}` }).toBe(show);
}

async function disposeAndSign(page: Page, visit: ErVisit) {
  await gotoVisit(page, visit);
  await openCarePanel(page, 'Disposition', page.getByRole('main').getByText('สรุปการจำหน่าย', { exact: true }));
  await draftDisposition(page, 'With Approval', 'ทดสอบ automate SBH-4244');
  await chooseDispositionDiagnosis(page).catch(() => undefined);
  return signDisposition(page);
}

// ================================================================================================
test.describe('SBH-4244 คอลัมน์ LOS — เตรียมผู้ป่วย (dev-x)', () => {
  test.describe.configure({ timeout: 1_200_000 });

  test('ผู้ป่วย A รอคัดกรอง + TC-023 LOS "< 1 นาที" ทันทีหลังลงทะเบียน', { tag: ['@SBH-4244-PREP-A', '@SBH-4327'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    for (let i = 1; ; i++) { try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; } }
    await startClip(page, 'TC-023');
    const visit = await newVisit(page, 'A', note);
    const t0 = Date.now();
    await soft(`${TC('023')} ลงทะเบียนแล้วภายใน 1 นาที รายการแสดง LOS "< 1 นาที"`, async () => {
      await openList(page);
      const line = await findRow(page, visit, 'current');
      const r = await readLos(page, line);
      const enc = await fetchEnc(page, auth, visit.en);
      const age = enc?.arrivedAt ? secBetween(enc.arrivedAt, Date.now()) : NaN;
      note('TC-023', `LOS "${r.text}" · มาถึง ${thai(enc?.arrivedAt)} · อ่านเมื่อผ่านไป ${age} วิ (หลังได้ Visit ${Math.round((Date.now() - t0) / 1000)} วิ) · สถานะ ${r.status}`);
      const rows = [
        info('เวลามาถึง (API arrivedAt)', thai(enc?.arrivedAt)),
        row('อ่านค่าเมื่อผ่านไปจากเวลามาถึง', '< 60 วินาที', `${age} วินาที`, age < 60),
        row('LOS บนรายการ', '< 1 นาที', r.text),
        info('สถานะในแถว', r.status),
      ];
      await markEvidence(filled(hnSearchBox(page), visit.hn), expected(r.cell, `< 1 นาที · จริง: ${r.text}`));
      await showCompareTable(page, `${TC('023')} LOS ผู้ป่วยเพิ่งมาถึง`, ['Expected', 'จริง'], rows, { side: 'bottom' });
      await snapEvidence(page, 'ผล TC-023 LOS น้อยกว่า 1 นาที');
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });

  test('ผู้ป่วย B คัดกรอง ESI 3 (รอตรวจ)', { tag: ['@SBH-4244-PREP-B'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await newVisit(page, 'B', note);
    await triageEsi(page, visit, 3);
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('B', { event: 'คัดกรอง', eventAt: enc?.triagedAt ?? new Date().toISOString() });
    note('B', `คัดกรอง ESI ${enc?.triageLevel} เวลา ${thai(enc?.triagedAt)} · เป้า ${enc?.waitTimeLimitSeconds} วิ · ${enc?.patientStatus}`);
  });

  // B2 (19 พ.ย. 19:25): B คัดกรองหลังมาถึง 39 วิ → LOS กับเวลารอบนการ์ดเท่ากัน พิสูจน์ "นับจากมาถึง ไม่ใช่คัดกรอง" ไม่ชัด → คัดกรองหลังมาถึง 10 นาที (ตามตัวอย่าง Acceptance)
  test('ผู้ป่วย B2 มาถึงแล้วรอ 10 นาทีค่อยคัดกรอง ESI 3', { tag: ['@SBH-4244-PREP-B2'], annotation: [linear] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    // SBH4244_B2_RESUME=1: รายเดิม (รอบ 19:31 คัดกรองล้มที่ปุ่ม ลองเก็บร่างอีกครั้ง ยังโหลด)
    const s0 = loadState().B2;
    const visit = process.env.SBH4244_B2_RESUME && s0 ? s0 : await newVisit(page, 'B2', note);
    if (process.env.SBH4244_B2_RESUME) await openList(page);
    const arr = Date.parse((await fetchEnc(page, auth, visit.en))?.arrivedAt ?? new Date().toISOString());
    const at = arr + 10 * 60_000 - 60_000; // เปิดฟอร์มก่อน ~1 นาที (กรอก + บันทึกใช้เวลา)
    if (Date.now() < at) await page.waitForTimeout(at - Date.now());
    await gotoVisit(page, visit);
    await triageEsi(page, visit, 3);
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('B2', { event: 'คัดกรอง', eventAt: enc?.triagedAt ?? '' });
    note('B2', `มาถึง ${thai(enc?.arrivedAt)} · คัดกรอง ESI ${enc?.triageLevel} ${thai(enc?.triagedAt)} · เป้า ${enc?.waitTimeLimitSeconds} วิ`);
  });

  test('ผู้ป่วย C กำลังตรวจ (แพทย์เริ่ม Physician Note)', { tag: ['@SBH-4244-PREP-C'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    // SBH4244_C_RESUME=1: ทำต่อรายเดิม (คัดกรองแล้ว) — รอบแรก 19 พ.ย. physician-activity ได้ 502
    const s0 = loadState().C;
    const resume = !!process.env.SBH4244_C_RESUME && !!s0;
    const visit = resume ? s0 : await newVisit(page, 'C', note);
    if (!resume) await triageEsi(page, visit, 3);
    await gotoVisit(page, visit);
    await waitPhysicianNoteForm(page);
    let enc = await fetchEnc(page, auth, visit.en);
    if (!enc?.startedTreatmentAt) {
      for (let i = 1; i <= 3; i++) {
        const ok = await startPhysicianNote(page, visit, i === 1 ? 'ทดสอบ SBH-4244' : ' ').then(() => true, (e: Error) => (note('C', `physician-activity รอบ ${i} — ${e.message.split('\n')[0].slice(0, 160)}`), false));
        if (ok) break;
        await page.waitForTimeout(5_000);
      }
    }
    await page.waitForTimeout(3_000);
    enc = await fetchEnc(page, auth, visit.en);
    if (!enc?.startedTreatmentAt) {
      await acknowledgeTreatment(page, visit).catch((e: Error) => note('C', `Acknowledge ไม่สำเร็จ — ${e.message.split('\n')[0]}`));
      enc = await fetchEnc(page, auth, visit.en);
    }
    saveState('C', { event: 'แพทย์เริ่มตรวจ', eventAt: enc?.startedTreatmentAt ?? '' });
    note('C', `startedTreatmentAt ${thai(enc?.startedTreatmentAt)} · treatmentStage ${enc?.treatmentStage} · ${enc?.patientStatus}`);
    expect(enc?.startedTreatmentAt, 'ผู้ป่วย C ต้องมีเวลาเริ่มตรวจ').toBeTruthy();
  });

  test('ผู้ป่วย D รอจำหน่าย (Disposition ลงนาม)', { tag: ['@SBH-4244-PREP-D'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await newVisit(page, 'D', note);
    await triageEsi(page, visit, 3);
    const s = await disposeAndSign(page, visit);
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('D', { event: 'ลงนาม Disposition', eventAt: s.completedAt ?? '' });
    note('D', `ลงนาม ${thai(s.completedAt)} · ${enc?.patientStatus} · erDepartureAt ${enc?.erDepartureAt}`);
    expect(enc?.patientStatus).toBe('waiting_for_discharge');
  });

  test('ผู้ป่วย E รอเตียง (คำขอ Admit)', { tag: ['@SBH-4244-PREP-E'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await newVisit(page, 'E', note);
    await triageEsi(page, visit, 3);
    await gotoVisit(page, visit);
    const req = await createAdmitRequest(page, 'ทดสอบ SBH-4244', { visit, auth });
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('E', { event: 'ขอ Admit', eventAt: enc?.admitRequestedAt ?? '', ward: req.ward });
    note('E', `คำขอ ${req.status} หอ ${req.ward} · admitRequestedAt ${thai(enc?.admitRequestedAt)} · ${enc?.patientStatus}`);
    expect(enc?.patientStatus).toBe('bed_waiting');
  });

  test('ผู้ป่วย F Admit + ลงเตียง SBHAUTO', { tag: ['@SBH-4244-PREP-F'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const s0 = loadState().F;
    const visit = process.env.SBH4244_F_RESUME && s0 ? s0 : await newVisit(page, 'F', note);
    if (!process.env.SBH4244_F_RESUME) {
      await triageEsi(page, visit, 3);
      await gotoVisit(page, visit);
      const req = await createAdmitRequest(page, 'ทดสอบ SBH-4244', { visit, auth });
      saveState('F', { ward: req.ward });
      const an = await createAnNoBed(page, visit, auth);
      saveState('F', { extra: { AN: an } });
      note('F', `คำขอ ${req.status} หอ ${req.ward} · AN ${an}`);
    }
    const ward = loadState().F.ward || 'หออายุรกรรม ชาย';
    const bed = await putToBed(page, visit, ward, note);
    const at = new Date().toISOString();
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('F', { event: `ลงเตียง ${bed}`, eventAt: at });
    note('F', `ลงเตียง ${bed} (${thai(at)}) · ${enc?.patientStatus} · erDepartureAt ${thai(enc?.erDepartureAt)}`);
    expect(enc?.patientStatus).toBe('admitted');
  });

  test('ผู้ป่วย G จำหน่ายจาก ER', { tag: ['@SBH-4244-PREP-G'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    // SBH4244_G_RESUME=1: รายเดิม (Prod 21 พ.ย. ลงนามแล้วแต่แถวรอจำหน่ายไม่มีปุ่ม จำหน่าย ตอนเปิดรายการทันที) → อ่าน canDischargeFromEr ก่อนกด
    const s0 = loadState().G;
    const resume = !!process.env.SBH4244_G_RESUME && !!s0;
    const visit = resume ? s0 : await newVisit(page, 'G', note);
    if (!resume) {
      await triageEsi(page, visit, 3);
      await disposeAndSign(page, visit);
    } else await openList(page);
    await expect.poll(async () => {
      const e = await fetchEnc(page, auth, visit.en);
      note('G canDischargeFromEr', `${e?.canDischargeFromEr} · ${e?.patientStatus} · ${e?.latestStatusCode}`);
      return e?.canDischargeFromEr;
    }, { timeout: 120_000, intervals: [10_000], message: 'API ต้องให้จำหน่ายจาก ER ได้ (canDischargeFromEr)' }).toBe(true);
    const at = await dischargeFromEr(page, visit);
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('G', { event: 'ยืนยันจำหน่าย', eventAt: at });
    note('G', `ยืนยันจำหน่าย ${thai(at)} · ${enc?.patientStatus} · erDepartureAt ${thai(enc?.erDepartureAt)}`);
    expect(enc?.patientStatus).toBe('discharged');
  });

  test('ผู้ป่วย H ส่งคลินิกอื่น (ESI 5 + Isolation 1 → ส่งต่อ)', { tag: ['@SBH-4244-PREP-H'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await newVisit(page, 'H', note);
    await triageEsi(page, visit, 5, 'Isolation 1');
    const dialog = page.getByRole('dialog', { name: 'ส่งต่อไปคลินิก' });
    if (!(await dialog.waitFor({ timeout: 45_000 }).then(() => true, () => false))) {
      await gotoVisit(page, visit);
      await page.getByTestId('er-triage-referral-action').click({ timeout: 60_000 });
      await dialog.waitFor({ timeout: 20_000 });
    }
    await dialog.getByRole('combobox').first().click();
    await page.keyboard.type('อายุรกรรม');
    const target = options(page).filter({ hasText: 'อายุรกรรม' }).first();
    await expect(target).toBeVisible({ timeout: 20_000 });
    const clinic = norm(await target.innerText());
    await pick(target);
    const sent = page.waitForResponse((r) => r.request().method() === 'PATCH' && new URL(r.url()).pathname === `/cortex-api/er/encounters/${visit.en}/opd-referral`, { timeout: 45_000 });
    await dialog.getByRole('button', { name: 'ส่งต่อ', exact: true }).click();
    await expectOk(await sent, 'ส่งต่อคลินิก');
    const at = new Date().toISOString();
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('H', { event: `ส่งคลินิก ${clinic}`, eventAt: at });
    note('H', `ส่ง ${clinic} ${thai(at)} · ${enc?.patientStatus} · erDepartureAt ${thai(enc?.erDepartureAt)}`);
    expect(enc?.patientStatus).toBe('sent_to_clinic');
  });

  test('ผู้ป่วย I ปิด Visit ที่การเงิน โดยไม่ยืนยันจำหน่าย', { tag: ['@SBH-4244-PREP-I'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await newVisit(page, 'I', note);
    await triageEsi(page, visit, 3);
    const c = await closeVisitAtCashier(page, visit.hn, visit.vn);
    const at = new Date().toISOString();
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('I', { event: 'ปิด Visit ที่การเงิน', eventAt: at });
    note('I', `ปิด Visit ${c.result} ${thai(at)} · ${enc?.patientStatus} · erDepartureAt ${thai(enc?.erDepartureAt)}`);
    expect(enc?.patientStatus).toBe('finished');
  });

  test('ผู้ป่วย J ยกเลิก Encounter', { tag: ['@SBH-4244-PREP-J'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await newVisit(page, 'J', note);
    await gotoErDashboard(page);
    await cancelErEncounter(page, visit, 'ทดสอบ SBH-4244');
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('J', { event: 'ยกเลิก Encounter', eventAt: new Date().toISOString() });
    note('J', `${enc?.patientStatus} · ${enc?.latestStatusCode}`);
  });

  // SBH Prod (21 พ.ย.): ไม่มีผู้ป่วย Mock ที่รอเตียง + ปิด Visit แล้ว → สร้างเอง (แบบ SBH-3931 ผู้ป่วย E: คำขอ Admit แล้วปิด Visit โดยยังไม่มี AN)
  test('ผู้ป่วย L รอเตียง (คำขอ Admit) + ปิด Visit แล้ว', { tag: ['@SBH-4244-PREP-L'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await newVisit(page, 'L', note);
    await triageEsi(page, visit, 3);
    await gotoVisit(page, visit);
    const req = await createAdmitRequest(page, 'ทดสอบ SBH-4244', { visit, auth });
    const c = await closeVisitAtCashier(page, visit.hn, visit.vn);
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('L', { event: 'ปิด Visit (รอเตียง)', eventAt: new Date().toISOString(), ward: req.ward });
    note('L', `คำขอ ${req.status} หอ ${req.ward} · ปิด Visit ${c.result} · ${enc?.patientStatus} · visitClosed=${enc?.visitClosed} · erDepartureAt ${enc?.erDepartureAt}`);
    expect(enc?.patientStatus).toBe('bed_waiting');
  });

  test('ผู้ป่วย K Admit มี AN ไม่ลงเตียง + ปิด Visit (SSB)', { tag: ['@SBH-4244-PREP-K'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await newVisit(page, 'K', note);
    await triageEsi(page, visit, 3);
    await gotoVisit(page, visit);
    const req = await createAdmitRequest(page, 'ทดสอบ SBH-4244', { visit, auth });
    const an = await createAnNoBed(page, visit, auth);
    const c = await closeVisitAtCashier(page, visit.hn, visit.vn);
    const at = new Date().toISOString();
    const enc = await fetchEnc(page, auth, visit.en);
    saveState('K', { event: 'ปิด Visit ที่การเงิน (มี AN ไม่มีเตียง)', eventAt: at, ward: req.ward, extra: { AN: an } });
    note('K', `AN ${an} · ปิด Visit ${c.result} ${thai(at)} · ${enc?.patientStatus} · erDepartureAt ${thai(enc?.erDepartureAt)}`);
    expect(enc?.patientStatus).toBe('admitted');
  });
});

// ================================================================================================
type Item = { n: string; title: string; key?: string; pick?: 'closedBedWaiting' | 'over24h'; tab: ErListTabKey; mode: 'running' | 'stopped' | 'dash' };
const ITEMS: Item[] = [
  { n: '001', key: 'A', tab: 'current', mode: 'running', title: 'ผู้ป่วยรอคัดกรอง LOS นับจากเวลามาถึงและเพิ่มขึ้น' },
  { n: '004', key: 'C', tab: 'current', mode: 'running', title: 'ผู้ป่วยกำลังตรวจ LOS ยังนับต่อ' },
  { n: '005', key: 'D', tab: 'waiting-for-discharge', mode: 'running', title: 'ผู้ป่วยรอจำหน่าย LOS ยังนับต่อ' },
  { n: '006', key: 'E', tab: 'bed-waiting', mode: 'running', title: 'ผู้ป่วยรอเตียง LOS ยังนับต่อ' },
  { n: '007', key: 'F', tab: 'admitted', mode: 'stopped', title: 'ผู้ป่วยรับเป็นผู้ป่วยใน LOS หยุดที่เวลาได้เตียงครั้งแรก' },
  { n: '009', key: 'G', tab: 'discharged', mode: 'stopped', title: 'ผู้ป่วยจำหน่าย LOS หยุดที่เวลายืนยันจำหน่าย' },
  { n: '010', key: 'H', tab: 'sent-to-clinic', mode: 'stopped', title: 'ผู้ป่วยส่งคลินิกอื่น LOS หยุดที่เวลาส่งคลินิก' },
  { n: '011', key: 'I', tab: 'finished', mode: 'stopped', title: 'ผู้ป่วยเสร็จสิ้นไม่ยืนยันจำหน่าย LOS หยุดที่เวลาปิด Visit' },
  { n: '012', key: 'J', tab: 'cancelled', mode: 'dash', title: 'แท็บยกเลิก LOS แสดง "-"' },
  { n: '020', key: 'K', tab: 'admitted', mode: 'stopped', title: 'ผู้ป่วยใน (ปิด Visit ขณะ Admission เปิด · SSB) LOS หยุดที่เวลาปิด Visit' },
  { n: '021', pick: 'closedBedWaiting', tab: 'bed-waiting', mode: 'running', title: 'ผู้ป่วยรอเตียงที่ปิด Visit แล้ว LOS ยังนับต่อ' },
  { n: '026', pick: 'over24h', tab: 'current', mode: 'running', title: 'LOS เกิน 24 ชม. แสดงเป็นชั่วโมงไม่มีหน่วยวัน' },
];

test.describe('SBH-4244 คอลัมน์ LOS — ตรวจค่าตามสถานะ (dev-x)', () => {
  test.describe.configure({ timeout: 2_400_000 });

  test('TC-001 / 004–007 / 009–012 / 020 / 021 / 026 ค่า LOS ตามสถานะ (อ่าน → รอ 2 นาที → อ่านซ้ำ)', { tag: ['@SBH-4244-LOS'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    const only = process.env.SBH4244_ONLY?.split(',');
    const state = loadState();
    await openList(page);
    const live = await fetchAll(page, auth, 'scope=current_queue');
    const visits: Record<string, { hn: string; en: string; vn?: string; label: string }> = {};
    for (const it of ITEMS) {
      if (only && !only.includes(it.n)) continue;
      if (it.key) {
        const s = state[it.key];
        if (s) visits[it.n] = { hn: s.hn, en: s.en, vn: s.vn, label: `ผู้ป่วย ${it.key} (${s.name})` };
      } else if (IS_PROD) {
        const key = it.pick === 'closedBedWaiting' ? 'L' : 'A';
        const s = state[key];
        if (s) visits[it.n] = { hn: s.hn, en: s.en, vn: s.vn, label: `ผู้ป่วย ${key} (${s.name})${key === 'L' ? ' รอเตียง + ปิด Visit แล้ว' : ' Visit เปิดค้าง'}` };
      } else if (it.pick === 'closedBedWaiting') {
        const e = live.find((x) => x.patientStatus === 'bed_waiting' && x.visitClosed === true && !x.erDepartureAt);
        if (e) visits[it.n] = { hn: e.hn, en: e.en, label: `ผู้ป่วยเดิมบน dev-x รอเตียง + ปิด Visit แล้ว` };
      } else if (it.pick === 'over24h') {
        const e = live.filter((x) => x.patientStatus === 'current_in_er' && x.arrivedAt && secBetween(x.arrivedAt, Date.now()) > 24 * 3600 && !x.visitClosed).sort((a, b) => Date.parse(a.arrivedAt!) - Date.parse(b.arrivedAt!))[0];
        if (e) visits[it.n] = { hn: e.hn, en: e.en, label: `ผู้ป่วยเดิมบน dev-x Visit เปิดค้างเกิน 24 ชม.` };
      }
    }
    const first: Record<string, { text: string; at: number; enc?: Enc }> = {};
    const items = ITEMS.filter((it) => visits[it.n]);
    for (const it of ITEMS.filter((x) => (!only || only.includes(x.n)) && !visits[x.n])) note(`${TC(it.n)} ตรวจไม่ได้`, 'ไม่มีผู้ป่วยตามเงื่อนไข (ยังไม่เตรียม / ไม่มีบน dev-x)');

    // ---- รอบ 1: อ่านค่า + เทียบกับเวลามาถึง / เวลาออกจาก ER
    for (const it of items) {
      const v = visits[it.n];
      await listReady(page);
      await startClip(page, `TC-${it.n}`);
      await soft(`${TC(it.n)} ขั้น 1–2 ${it.title} — อ่าน LOS / เวลามาถึง / เวลาออกจาก ER`, async () => {
        const line = await findRow(page, v, it.tab);
        const r = await readLos(page, line);
        const enc = await fetchEnc(page, auth, v.en, it.key ? [today()] : []);
        const at = Date.now();
        first[it.n] = { text: r.text, at, enc };
        const ev = it.key ? state[it.key] : undefined;
        const arrived = enc?.arrivedAt ?? '';
        const rows: CompareRow[] = [info(v.label, `HN ${v.hn} · ${v.en}`), info('แท็บ / สถานะในแถว', `${norm(await erListTab(page, it.tab).innerText())} / ${r.status}`), info('เวลามาถึง (API arrivedAt)', thai(arrived))];
        if (it.mode === 'dash') {
          rows.push(row('LOS บนรายการ', '-', r.text));
        } else if (it.mode === 'running') {
          const sec = secBetween(arrived, at);
          const want = Math.floor(sec / 60);
          const got = losMinutes(r.text);
          rows.push(info('เวลาออกจาก ER (API erDepartureAt)', enc?.erDepartureAt ? thai(enc.erDepartureAt) : '- (ยังไม่ออก)'));
          rows.push(row('LOS = ตอนนี้ − เวลามาถึง', fmtLos(sec), r.text, got !== null && Math.abs(got - want) <= 1, got !== null && got !== want ? 'ต่าง ≤ 1 นาที (จังหวะอ่าน)' : undefined));
          rows.push(row('รูปแบบ (ไม่มีวินาที / ไม่มีหน่วยวัน)', 'X ชม. Y นาที / Y นาที', r.text, FORMAT.test(r.text) && !/วัน|วินาที/.test(r.text)));
          if (it.n === '021') rows.push(row('Visit ปิดแล้ว (API visitClosed)', 'true', String(enc?.visitClosed)));
          if (it.n === '026') rows.push(row('อยู่ใน ER เกิน 24 ชม.', 'ใช่', `${(sec / 3600).toFixed(1)} ชม.`, sec > 86400));
        } else {
          const dep = enc?.erDepartureAt ?? '';
          const sec = dep ? secBetween(arrived, dep) : NaN;
          rows.push(info(`${ev?.event ?? 'เหตุการณ์'} (เวลาที่เทสทำ)`, thai(ev?.eventAt)));
          rows.push(row('เวลาออกจาก ER (API erDepartureAt) ใกล้เวลาเหตุการณ์', `≈ ${thai(ev?.eventAt)}`, dep ? thai(dep) : '- (ไม่มี)', !!dep && !!ev?.eventAt && Math.abs(Date.parse(dep) - Date.parse(ev.eventAt)) < 180_000));
          rows.push(row('LOS = เวลาออกจาก ER − เวลามาถึง', dep ? fmtLos(sec) : '-', r.text, !!dep && r.text === fmtLos(sec)));
        }
        await markEvidence(filled(hnSearchBox(page), v.hn), clicked(erListTab(page, it.tab)), expected(r.cell, `LOS ${r.text}`));
        await showCompareTable(page, `${TC(it.n)} รอบที่ 1 (${new Date(at).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour12: false })})`, ['Expected', 'จริง'], rows, { side: 'bottom' });
        await snapEvidence(page, `TC-${it.n} รอบ 1 LOS ${r.text}`);
        note(`${TC(it.n)} รอบ 1`, `${v.label} HN ${v.hn} · LOS "${r.text}" · ${rows.map((x) => `${x.label}=${x.values[1]}`).join(' · ')}`);
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    }

    // ---- รอ 2 นาที
    await startClip(page, 'wait');
    const waitUntil = Object.keys(first).length ? Math.min(...Object.values(first).map((f) => f.at)) + 125_000 : 0; // รันเฉพาะ TC-008 = ไม่มีรอบ 1 ไม่ต้องรอ
    if (Date.now() < waitUntil) await page.waitForTimeout(waitUntil - Date.now());

    // ---- รอบ 2: โหลดหน้าใหม่ อ่านซ้ำ
    for (const it of items) {
      const v = visits[it.n];
      const f = first[it.n];
      if (!f) continue;
      await listReady(page);
      await startClip(page, `TC-${it.n}-2`);
      await soft(`${TC(it.n)} ขั้น 3 รอ 2 นาที โหลดหน้าใหม่ แล้วดู LOS อีกครั้ง`, async () => {
        const line = await findRow(page, v, it.tab);
        const r = await readLos(page, line);
        const mins = Math.round((Date.now() - f.at) / 60_000 * 10) / 10;
        const a = losMinutes(f.text);
        const b = losMinutes(r.text);
        const rows: CompareRow[] = [info(v.label, `HN ${v.hn} · ${v.en}`), info('รอบที่ 1', f.text), info('เวลาที่ผ่านไปจากรอบที่ 1', `${mins} นาที`)];
        if (it.mode === 'running') {
          const arrived = f.enc?.arrivedAt ?? '';
          const sec = secBetween(arrived, Date.now());
          rows.push(row('ค่าเพิ่มขึ้นตามเวลา', `เพิ่มขึ้นตามเวลาที่ผ่านไป ~${Math.round(mins)} นาที (${fmtLos(sec)})`, r.text, a !== null && b !== null && b - a >= 1 && Math.abs(b - a - mins) <= 1.5));
        } else {
          rows.push(row('ค่าไม่เปลี่ยนหลังเวลาผ่านไป', f.text, r.text));
        }
        await markEvidence(expected(r.cell, it.mode === 'running' ? `เพิ่มขึ้น: ${f.text} → ${r.text}` : `ไม่เปลี่ยน: ${r.text}`));
        await showCompareTable(page, `${TC(it.n)} รอบที่ 2 (หลัง ${mins} นาที)`, ['Expected', 'จริง'], rows, { side: 'bottom' });
        await snapEvidence(page, `TC-${it.n} รอบ 2 LOS ${r.text}`);
        note(`${TC(it.n)} รอบ 2`, `${f.text} → ${r.text} (ผ่านไป ${mins} นาที)`);
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    }

    // ---- TC-008: ผู้ป่วย F LOS บนรายการ = เวลาออกจาก ER − เวลามาถึง ตาม ER Summary
    const F = state.F;
    if (F && (!only || only.includes('008'))) {
      await listReady(page);
      await startClip(page, 'TC-008');
      let listText = '';
      await soft(`${TC('008')} ขั้น 1–2 จด LOS ผู้ป่วย F ในแท็บ รับเป็นผู้ป่วยใน`, async () => {
        const line = await findRow(page, F, 'admitted');
        const r = await readLos(page, line);
        listText = r.text;
        await markEvidence(filled(hnSearchBox(page), F.hn), clicked(erListTab(page, 'admitted')), expected(r.cell, `LOS ${r.text}`));
        await snapEvidence(page, `TC-008 รายการ LOS ${r.text}`);
      });
      await clearEvidenceMarks(page);
      // ช่วงเปิดหน้า Visit / ER Summary (จอขาว) อยู่ในคลิป gap · ต่อ TC-008 + TC-008-2 ทีหลัง
      await startClip(page, 'gap');
      await gotoVisit(page, F).catch(() => undefined);
      await openErSummary(page, F).catch(() => undefined);
      await startClip(page, 'TC-008-2');
      await soft(`${TC('008')} ขั้น 3 ER Summary เวลามาถึง / ออกจาก ER ตรงกับ LOS บนรายการ`, async () => {
        const s = erSummarySection(page, 'treatment');
        await s.scrollIntoViewIfNeeded();
        const f = await readFields(s);
        const p = (t: string) => { const m = t.match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/); return m ? Date.UTC(+m[3] - 543, +m[2] - 1, +m[1], +m[4] - 7, +m[5]) : NaN; };
        const arr = p(f['มาถึง'] ?? '');
        const dep = p(f['ออกจาก ER'] ?? '');
        const summaryMin = Math.round((dep - arr) / 60_000);
        const got = losMinutes(listText);
        note('TC-008', `ER Summary มาถึง ${f['มาถึง']} · ออกจาก ER ${f['ออกจาก ER']} · เวลาใน ER ${f['เวลาใน ER'] ?? '-'} · รายการ LOS ${listText}`);
        const rows = [
          info('ER Summary: มาถึง', f['มาถึง'] ?? '-'),
          info('ER Summary: ออกจาก ER', f['ออกจาก ER'] ?? '-'),
          info('ER Summary: เวลาใน ER', f['เวลาใน ER'] ?? '-'),
          // Sub Agent 21 พ.ย. (Prod LOS-24): Expected "2 นาที" กับจริง "1 นาที" ขึ้น ✓ อ่านสะดุด → Expected เป็นช่วงตามเวลาที่ ER Summary ตัดวินาที + แถว เวลาใน ER
          row('เวลาใน ER (ER Summary) = LOS บนรายการ', listText, f['เวลาใน ER'] ?? '-', norm(f['เวลาใน ER']) === listText),
          row('LOS บนรายการ อยู่ในช่วง ออกจาก ER − มาถึง (ER Summary แสดงถึงนาที ตัดวินาที)', `${Math.max(0, summaryMin - 1)}–${summaryMin} นาที`, listText, got !== null && Number.isFinite(summaryMin) && Math.abs(got - summaryMin) <= 1),
        ];
        // ป้าย 3 อันชิดกันชนกัน (Prod 21 พ.ย.) → กรอบเปล่าที่ มาถึง / ออกจาก ER + ป้ายเดียวที่ เวลาใน ER
        await markEvidence(fieldOf(s, 'มาถึง'), fieldOf(s, 'ออกจาก ER'), expected(fieldOf(s, 'เวลาใน ER'), `มาถึง ${(f['มาถึง'] ?? '').slice(-5)} → ออก ${(f['ออกจาก ER'] ?? '').slice(-5)} · เวลาใน ER ${f['เวลาใน ER']} = LOS ${listText}`));
        await showCompareTable(page, `${TC('008')} ER Summary เทียบ LOS บนรายการ`, ['Expected (ER Summary)', 'จริง (รายการ)'], rows, { side: 'bottom' });
        await snapEvidence(page, 'TC-008 ER Summary เทียบ LOS');
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    }
    await startClip(page, 'after');
    finish();
  });
});

// ================================================================================================
/** การ์ดบนบอร์ด: div ชั้นในสุดที่มี HN + ข้อความเวลา */
function boardCard(page: Page, hn: string, text: RegExp): Locator {
  return page.getByRole('main').locator('div').filter({ has: page.getByText(`HN: ${hn}`, { exact: true }) }).filter({ hasText: text }).last();
}
async function openBoard(page: Page) {
  for (let i = 1; ; i++) {
    try {
      await page.goto('/cortex/er/dashboard?view=board');
      await expect(page.getByRole('main').getByText(/HN: \d+/).first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(2_000);
      return;
    } catch (e) { if (i >= 3) throw e; }
  }
}

test.describe('SBH-4244 การ์ดบนบอร์ด / ผู้ป่วยรอตรวจ (dev-x)', () => {
  test.describe.configure({ timeout: 2_400_000 });

  test('TC-018 / TC-019 รูปแบบเวลาบนการ์ดบอร์ด (รอคัดกรอง · รอเตียงมาแล้ว)', { tag: ['@SBH-4244-BOARD'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    const st = loadState();
    await openBoard(page);
    const cases = [
      { n: '018', key: 'A', label: 'รอคัดกรอง', re: /รอคัดกรอง\s*(< 1 นาที|\d+ ชม\.(?: \d+ นาที)?|\d+ นาที)/, from: (e?: Enc) => e?.arrivedAt, fromLabel: 'เวลามาถึง' },
      { n: '019', key: 'E', label: 'รอเตียงมาแล้ว', re: /รอเตียงมาแล้ว\s*(< 1 นาที|\d+ ชม\.(?: \d+ นาที)?|\d+ นาที)/, from: (e?: Enc) => e?.admitRequestedAt, fromLabel: 'เวลาขอ Admit' },
    ];
    for (const c of cases) {
      const v = st[c.key];
      if (!v) { note(`${TC(c.n)} ตรวจไม่ได้`, `ยังไม่มีผู้ป่วย ${c.key}`); continue; }
      await boardReady(page);
      const enc0 = await fetchEnc(page, auth, v.en);
      await avoidMinuteEdge(page, c.from(enc0) ?? '');
      await startClip(page, `TC-${c.n}`);
      await soft(`${TC(c.n)} การ์ดผู้ป่วย ${c.key} แสดง "${c.label}" แบบ X ชม. Y นาที / Y นาที ไม่มีวินาที`, async () => {
        const hnText = page.getByText(`HN: ${v.hn}`, { exact: true });
        await hnText.scrollIntoViewIfNeeded();
        const card = boardCard(page, v.hn, new RegExp(c.label));
        await expect(card).toBeVisible({ timeout: 30_000 });
        const text = norm(await card.innerText());
        const m = text.match(c.re);
        const enc = enc0;
        const from = c.from(enc) ?? '';
        const sec = secBetween(from, Date.now());
        const got = losMinutes(m?.[1] ?? '');
        const timeEl = card.getByText(new RegExp(`^${c.label}`)).first();
        const rows = [
          info(`ผู้ป่วย ${c.key}`, `HN ${v.hn} · ${v.en}`),
          info(`${c.fromLabel} (API)`, thai(from)),
          row(`ข้อความเวลาบนการ์ด`, `${c.label} ${fmtLos(sec)}`, m ? `${c.label} ${m[1]}` : text.slice(0, 60), !!m && got !== null && Math.abs(got - Math.floor(sec / 60)) <= 1),
          row('ไม่มีวินาที (ไม่ใช่ mm:ss)', 'ไม่มี', /\d+:\d{2}|วินาที/.test(text) ? 'มี' : 'ไม่มี'),
        ];
        note(`${TC(c.n)}`, `การ์ด: ${text.slice(0, 160)}`);
        await markEvidence(expected((await timeEl.count()) ? timeEl : card, `${c.label} ${m?.[1] ?? '?'}`));
        await showCompareTable(page, `${TC(c.n)} เวลาบนการ์ดบอร์ด`, ['Expected', 'จริง'], rows, { side: 'bottom' });
        await snapEvidence(page, `TC-${c.n} การ์ดบอร์ด ${c.label}`);
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    }
    // TC-019 เพิ่ม: การ์ดรอเตียงที่เกิน 1 ชม. (ผู้ป่วยเดิมบน dev-x) ให้เห็นรูปแบบ "X ชม. Y นาที"
    await soft(`${TC('019')} เพิ่มเติม การ์ดรอเตียงที่เกิน 1 ชม. แสดง X ชม. Y นาที`, async () => {
      const live = await fetchAll(page, auth, 'scope=current_queue');
      const e = live.find((x) => x.patientStatus === 'bed_waiting' && x.admitRequestedAt && secBetween(x.admitRequestedAt, Date.now()) > 3600 && (!IS_PROD || /AUTO/.test(`${(x as any).patient?.firstName ?? ''} ${(x as any).patient?.familyName ?? ''}`)));
      if (!e) { note('TC-019 เพิ่มเติม', 'ไม่มีการ์ดรอเตียงเกิน 1 ชม.'); return; }
      await avoidMinuteEdge(page, e.admitRequestedAt!);
      await startClip(page, 'TC-019-hours');
      const hnText = page.getByText(`HN: ${e.hn}`, { exact: true });
      await hnText.scrollIntoViewIfNeeded();
      const card = boardCard(page, e.hn, /รอเตียงมาแล้ว/);
      const text = norm(await card.innerText());
      const m = text.match(/รอเตียงมาแล้ว\s*(\d+ ชม\.(?: \d+ นาที)?|\d+ นาที)/);
      const sec = secBetween(e.admitRequestedAt!, Date.now());
      const got = losMinutes(m?.[1] ?? '');
      const rows = [info('ผู้ป่วยเดิมบน dev-x', `HN ${e.hn} · ${e.en}`), info('เวลาขอ Admit (API)', thai(e.admitRequestedAt)), row('ข้อความเวลาบนการ์ด', `รอเตียงมาแล้ว ${fmtLos(sec)}`, m ? `รอเตียงมาแล้ว ${m[1]}` : text.slice(0, 60), got !== null && Math.abs(got - Math.floor(sec / 60)) <= 1)];
      await markEvidence(expected(card.getByText(/^รอเตียงมาแล้ว/).first(), `รอเตียงมาแล้ว ${m?.[1] ?? '?'}`));
      await showCompareTable(page, `${TC('019')} การ์ดรอเตียงเกิน 1 ชม.`, ['Expected', 'จริง'], rows, { side: 'bottom' });
      await snapEvidence(page, 'TC-019 การ์ดรอเตียงเกิน 1 ชม');
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });

  test('TC-002 / TC-003 ผู้ป่วยรอตรวจ ESI 3 เกินเป้า: LOS นับจากเวลามาถึง · การ์ดนับจากคัดกรอง + เกินเป้าหมาย', { tag: ['@SBH-4244-B'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    const bKey = process.env.SBH4244_B_KEY ?? 'B'; // B2 = คัดกรองหลังมาถึง 10 นาที
    const B = loadState()[bKey];
    test.skip(!B, `ยังไม่มีผู้ป่วย ${bKey}`);
    note('ผู้ป่วยที่ใช้', `${bKey} HN ${B.hn} · ${B.en}`);
    await openList(page);
    let enc = await fetchEnc(page, auth, B.en);
    const limit = (enc?.waitTimeLimitSeconds ?? 1800) * 1000;
    const ready = Date.parse(enc?.triagedAt ?? B.eventAt ?? new Date().toISOString()) + limit + 90_000;
    if (Date.now() < ready) {
      console.log(`    รอผู้ป่วย B เกินเป้า (${Math.round((ready - Date.now()) / 60_000)} นาที)`);
      await page.waitForTimeout(ready - Date.now());
    }
    enc = await fetchEnc(page, auth, B.en);
    let listText = '';
    await listReady(page);
    await avoidMinuteEdge(page, enc?.arrivedAt ?? '');
    await startClip(page, 'TC-002');
    await soft(`${TC('002')} LOS ผู้ป่วยรอตรวจนับจากเวลามาถึง เฉพาะตัวเลข ไม่มีแท็กเกินเป้าหมาย`, async () => {
      const line = await findRow(page, B, 'current');
      const r = await readLos(page, line);
      listText = r.text;
      const now = Date.now();
      const fromArr = secBetween(enc!.arrivedAt!, now);
      const fromTri = secBetween(enc!.triagedAt!, now);
      const got = losMinutes(r.text);
      const tagInRow = /เกินเป้าหมาย/.test(r.rowText);
      const rows = [
        info('เวลามาถึง / คัดกรอง (API)', `${thai(enc!.arrivedAt)} / ${thai(enc!.triagedAt)}`),
        info('ESI / เป้าเวลารอ', `${enc!.triageLevel} / ${Math.round((enc!.waitTimeLimitSeconds ?? 0) / 60)} นาที`),
        row('LOS นับจากเวลามาถึง', fmtLos(fromArr), r.text, got !== null && Math.abs(got - Math.floor(fromArr / 60)) <= 1),
        row('ไม่ใช่นับจากเวลาคัดกรอง', `≠ ${fmtLos(fromTri)}`, r.text, got !== null && Math.abs(got - Math.floor(fromTri / 60)) >= 1 && Math.floor(fromArr / 60) !== Math.floor(fromTri / 60)),
        row('ช่อง LOS ไม่มีคำนำหน้า (เฉพาะตัวเลข)', 'ขึ้นต้นด้วยตัวเลข / <', r.text, /^(<|\d)/.test(r.text)),
        row('ไม่มีแท็ก "เกินเป้าหมาย" ในแถว', 'ไม่มี', tagInRow ? 'มี' : 'ไม่มี'),
        info('สถานะในแถว', r.status),
      ];
      note('TC-002', `LOS ${r.text} · จากมาถึง ${fmtLos(fromArr)} · จากคัดกรอง ${fmtLos(fromTri)} · แถว: ${r.rowText.slice(0, 160)}`);
      await markEvidence(filled(hnSearchBox(page), B.hn), expected(r.cell, `LOS ${r.text}`));
      await showCompareTable(page, `${TC('002')} ผู้ป่วยรอตรวจ ESI 3 เกินเป้า`, ['Expected', 'จริง'], rows, { side: 'bottom' });
      await snapEvidence(page, `TC-002 LOS ${r.text}`);
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);
    await boardReady(page);
    await avoidMinuteEdge(page, enc?.triagedAt ?? '');
    await startClip(page, 'TC-003');
    await soft(`${TC('003')} การ์ดบอร์ดนับรอจากเวลาคัดกรอง + เกินเป้าหมาย · น้อยกว่า LOS เท่าช่วงมาถึง → คัดกรอง`, async () => {
      await page.getByText(`HN: ${B.hn}`, { exact: true }).scrollIntoViewIfNeeded();
      const card = boardCard(page, B.hn, /รอ /);
      const text = norm(await card.innerText());
      const now = Date.now();
      const fromTri = secBetween(enc!.triagedAt!, now);
      const lim = enc!.waitTimeLimitSeconds ?? 1800;
      const wait = text.match(/(?:^|\s)รอ\s+(\d+ ชม\.(?: \d+ นาที)?|\d+ นาที|< 1 นาที)/)?.[1] ?? '';
      const over = text.match(/เกินเป้าหมาย\s+(\d+ ชม\.(?: \d+ นาที)?|\d+ นาที|< 1 นาที)/)?.[1] ?? '';
      const wm = losMinutes(wait);
      const om = losMinutes(over);
      const lm = losMinutes(listText);
      const gap = Math.floor((Date.parse(enc!.triagedAt!) - Date.parse(enc!.arrivedAt!)) / 60_000);
      const rows = [
        row('เวลารอบนการ์ด (นับจากคัดกรอง)', `รอ ${fmtLos(fromTri)}`, wait ? `รอ ${wait}` : text.slice(0, 50), wm !== null && Math.abs(wm - Math.floor(fromTri / 60)) <= 1),
        row('เกินเป้าหมาย = เวลารอ − เป้า ESI 3', `เกินเป้าหมาย ${fmtLos(fromTri - lim)}`, over ? `เกินเป้าหมาย ${over}` : '(ไม่มีแท็ก)', om !== null && Math.abs(om - Math.floor((fromTri - lim) / 60)) <= 1),
        row('LOS (รายการ) − เวลารอ (การ์ด) = มาถึง → คัดกรอง', `${gap} นาที`, lm !== null && wm !== null ? `${lm - wm} นาที (${listText} − ${wait})` : '-', lm !== null && wm !== null && Math.abs(lm - wm - gap) <= 2),
      ];
      note('TC-003', `การ์ด: ${text.slice(0, 200)}`);
      const overEl = card.getByText(/เกินเป้าหมาย/).first();
      // Sub Agent 19 พ.ย. (B-02): 2 กรอบชิดกัน ป้ายบนถูกเส้นกรอบล่างพาด → กรอบเดียวรอบบรรทัด "รอ …" + "เกินเป้าหมาย …" ป้ายเดียว
      const waitEl = card.getByText(/^รอ /).first();
      // Sub Agent 21 พ.ย. (Prod B-02): ป้ายพูดถึงเกินเป้าหมายแต่ไม่มีกรอบ → กรอบเปล่าที่ "รอ …" + กรอบมีป้ายที่แท็ก "เกินเป้าหมาย …" (แท็กอยู่ล่าง ป้ายลงใต้แท็ก ไม่พาดกรอบบน)
      await markEvidence(waitEl, ...((await overEl.count()) ? [expected(overEl, `รอ ${wait} · เกินเป้าหมาย ${over}`)] : [expected(waitEl, `รอ ${wait}`)]));
      await showCompareTable(page, `${TC('003')} การ์ดบอร์ด ผู้ป่วย B`, ['Expected', 'จริง'], rows, { side: 'bottom' });
      await snapEvidence(page, 'TC-003 การ์ดบอร์ด รอตรวจเกินเป้า');
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });

  test('TC-024 / TC-025 LOS ขอบ 1 ชั่วโมง (Y นาที · X ชม. Y นาที)', { tag: ['@SBH-4244-BVA'], annotation: [linear] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    const st = loadState();
    await openList(page);
    const cands: { key: string; v: Saved; tab: ErListTabKey; arr: number }[] = [];
    for (const [key, tab] of [['A', 'current'], ['B', 'current'], ['B2', 'current'], ['C', 'current'], ['D', 'waiting-for-discharge'], ['E', 'bed-waiting']] as [string, ErListTabKey][]) {
      const v = st[key];
      if (!v) continue;
      const enc = await fetchEnc(page, auth, v.en);
      if (enc?.arrivedAt && !enc.erDepartureAt) cands.push({ key, v, tab, arr: Date.parse(enc.arrivedAt) });
    }
    const onlyBva = process.env.SBH4244_BVA?.split(',');
    for (const c of [{ n: '024', lo: 50, hi: 59, re: /^\d+ นาที$/, want: 'Y นาที (50–59 นาที)' }, { n: '025', lo: 60, hi: 70, re: /^1 ชม\.( \d+ นาที)?$/, want: 'X ชม. Y นาที (1 ชม. 0–10 นาที)' }].filter((x) => !onlyBva || onlyBva.includes(x.n))) {
      const now = Date.now();
      const inRange = cands.find((x) => (now - x.arr) / 60_000 >= c.lo + 0.3 && (now - x.arr) / 60_000 < c.hi + 0.7);
      const next = inRange ?? cands.filter((x) => (now - x.arr) / 60_000 < c.lo).sort((a, b) => b.arr - a.arr)[0] ?? cands.sort((a, b) => b.arr - a.arr)[0];
      if (!next) { note(`${TC(c.n)} ตรวจไม่ได้`, 'ไม่มีผู้ป่วยที่ LOS ยังเดิน'); continue; }
      const startAt = next.arr + (c.lo + 0.4) * 60_000;
      if (!inRange && startAt > Date.now()) {
        console.log(`    ${TC(c.n)} รอผู้ป่วย ${next.key} ครบ ${c.lo} นาที (${Math.round((startAt - Date.now()) / 60_000)} นาที)`);
        await page.waitForTimeout(startAt - Date.now());
      }
      await listReady(page);
      await startClip(page, `TC-${c.n}`);
      await soft(`${TC(c.n)} LOS ผู้ป่วย ${next.key} แสดง ${c.want}`, async () => {
        const line = await findRow(page, next.v, next.tab);
        const r = await readLos(page, line);
        const sec = Math.floor((Date.now() - next.arr) / 1000);
        const got = losMinutes(r.text);
        const rows = [
          info(`ผู้ป่วย ${next.key}`, `HN ${next.v.hn} · มาถึง ${thai(new Date(next.arr).toISOString())}`),
          row('อยู่ใน ER (ตอนนี้ − เวลามาถึง)', `${c.lo}–${c.hi} นาที`, `${Math.floor(sec / 60)} นาที`, Math.floor(sec / 60) >= c.lo && Math.floor(sec / 60) <= c.hi),
          row('LOS บนรายการ', fmtLos(sec), r.text, got !== null && Math.abs(got - Math.floor(sec / 60)) <= 1),
          row('รูปแบบ', c.want, r.text, c.re.test(r.text) && !/วินาที/.test(r.text)),
        ];
        await markEvidence(filled(hnSearchBox(page), next.v.hn), expected(r.cell, `LOS ${r.text}`));
        await showCompareTable(page, `${TC(c.n)} ขอบ 1 ชั่วโมง`, ['Expected', 'จริง'], rows, { side: 'bottom' });
        await snapEvidence(page, `TC-${c.n} LOS ${r.text}`);
        note(TC(c.n), `ผู้ป่วย ${next.key} LOS ${r.text} (${Math.floor(sec / 60)} นาที)`);
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    }
    await startClip(page, 'after');
    finish();
  });
});

// ================================================================================================
async function tableRows(page: Page): Promise<{ esi: string; queue: string; los: string; hn: string }[]> {
  const out: { esi: string; queue: string; los: string; hn: string }[] = [];
  // รอบแรก 19 พ.ย.: อ่านทันทีหลังเปิดหน้า / กดแท็บ ได้ 0 แถวทั้งที่บนจอมี 7 แถว → รอแถวหรือข้อความตารางว่างขึ้นก่อน แล้วรอจำนวนแถวนิ่ง
  const rowsLoc = page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true });
  await expect(rowsLoc.first().or(page.getByRole('main').locator('.ant-table-placeholder').filter({ visible: true })).first()).toBeVisible({ timeout: 30_000 });
  let prev = -1;
  for (let k = 0; k < 10; k++) { const n = await rowsLoc.count(); if (n === prev) break; prev = n; await page.waitForTimeout(1_000); }
  const h = await headers(page);
  const idx = (name: string) => h.indexOf(name);
  const pager = page.getByRole('main').locator('.ant-pagination').filter({ visible: true }).first();
  const pages = (await pager.count()) ? await pager.locator('.ant-pagination-item').count() : 1;
  for (let p = 1; p <= Math.max(1, pages); p++) {
    if (pages > 1) { await pager.locator(`.ant-pagination-item-${p}`).click(); await page.waitForTimeout(800); }
    const rows = await page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).evaluateAll((trs, ix) => trs.map((tr) => {
      const td = Array.from(tr.querySelectorAll('td')).map((c) => (c as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
      return { esi: td[ix.esi] ?? '', queue: td[ix.queue] ?? '', los: td[ix.los] ?? '', hn: td[ix.hn] ?? '' };
    }), { esi: idx('ESI'), queue: idx('คิว'), los: idx('LOS'), hn: idx('HN') });
    out.push(...rows);
  }
  if (pages > 1) { await pager.locator('.ant-pagination-item-1').click(); await page.waitForTimeout(800); }
  return out;
}
const settingsPopover = (page: Page) => page.locator('.ant-popover:visible').filter({ hasText: 'ตั้งค่าตาราง' }).first();
async function openSettings(page: Page) {
  const btn = page.getByRole('main').getByRole('button', { name: 'ตั้งค่าตาราง' }).filter({ visible: true }).first();
  await btn.click();
  await expect(settingsPopover(page)).toBeVisible();
  return btn;
}
async function closeSettings(page: Page) {
  await page.mouse.click(960, 1000);
  await expect(settingsPopover(page)).toBeHidden({ timeout: 5_000 }).catch(() => page.keyboard.press('Escape'));
}

test.describe('SBH-4244 คอลัมน์ LOS — ตำแหน่ง / ซ่อน / เรียง (dev-x)', () => {
  test.describe.configure({ timeout: 900_000 });

  test('TC-013 / 017 / 014 / 015 / 016 คอลัมน์ LOS ค่าเริ่มต้น · sort เริ่มต้น · ซ่อน · เรียง', { tag: ['@SBH-4244-COL'], annotation: [linear] }, async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    await openList(page);
    const main = page.getByRole('main');

    await listReady(page);
    await startClip(page, 'TC-013');
    await soft(`${TC('013')} มีคอลัมน์ LOS โดยไม่ต้องตั้งค่า อยู่ติดหน้าคอลัมน์ สถานะ`, async () => {
      const h = await headers(page);
      const i = h.indexOf('LOS');
      const rows = [
        info('หัวคอลัมน์ทั้งหมด', h.join(' | ')),
        row('มีคอลัมน์ LOS', 'มี', i >= 0 ? 'มี' : 'ไม่มี'),
        row('คอลัมน์ถัดจาก LOS', 'สถานะ', h[i + 1] ?? '-'),
      ];
      const status = main.locator('thead').filter({ visible: true }).first().locator('th').filter({ hasText: /^\s*สถานะ\s*$/ }).first();
      await markEvidence(expected(losHeader(page), 'LOS'), expected(status, 'ถัดไป: สถานะ'));
      await showCompareTable(page, `${TC('013')} หัวคอลัมน์ค่าเริ่มต้น`, ['Expected', 'จริง'], rows, { side: 'bottom' });
      await snapEvidence(page, 'TC-013 หัวคอลัมน์ LOS ก่อน สถานะ');
      note('TC-013', `หัวคอลัมน์: ${h.join(' | ')}`);
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);

    await listReady(page);
    await startClip(page, 'TC-017');
    await soft(`${TC('017')} เปิดใหม่ไม่กดเรียง แถวเรียง ESI น้อย → มาก แล้วตามคิว · หัว LOS ไม่อยู่ในสถานะเรียง`, async () => {
      // ตารางขึ้น "ว่าง" ชั่วครู่ก่อนข้อมูลมา → รอแถวผู้ป่วยจริง (แท็บนี้มีผู้ป่วย A / B / C ของเทสอยู่เสมอ)
      await expect(main.locator('tr.ant-table-row').filter({ visible: true }).first()).toBeVisible({ timeout: 60_000 });
      const list = await tableRows(page);
      expect(list.length, 'ต้องอ่านแถวได้').toBeGreaterThan(0);
      const esiN = (s: string) => (/^[1-5]$/.test(s) ? Number(s) : 6);
      const sorted = list.every((r, k) => k === 0 || esiN(list[k - 1].esi) < esiN(r.esi) || (esiN(list[k - 1].esi) === esiN(r.esi) && (list[k - 1].queue === '' || r.queue === '' || list[k - 1].queue.split(' ')[0].localeCompare(r.queue.split(' ')[0], 'th', { numeric: true }) <= 0)));
      const ariaSort = (await losHeader(page).getAttribute('aria-sort')) ?? '(ไม่มี)';
      const rows = [
        info('ESI · คิว ตามลำดับแถว', list.map((r) => `${r.esi}·${r.queue.split(' ')[0]}`).join(' , ')),
        row('เรียง ESI น้อย → มาก แล้วตามคิว', 'ใช่', sorted ? 'ใช่' : 'ไม่ใช่'),
        row('หัว LOS ไม่อยู่ในสถานะเรียง (aria-sort)', '(ไม่มี)', ariaSort),
      ];
      await markEvidence(expected(main.locator('thead').filter({ visible: true }).first().locator('th').filter({ hasText: /^\s*ESI\s*$/ }).first(), 'ESI → คิว'), expected(losHeader(page), 'ไม่เรียง'));
      await showCompareTable(page, `${TC('017')} sort เริ่มต้น`, ['Expected', 'จริง'], rows, { side: 'bottom' });
      await snapEvidence(page, 'TC-017 sort เริ่มต้น ESI คิว');
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);

    await startClip(page, 'TC-014');
    let hidden = false;
    try {
      await soft(`${TC('014')} ขั้น 2 ตั้งค่าตาราง → ซ่อน LOS → ปิดแผง → คอลัมน์ LOS หายจากตาราง`, async () => {
        const btn = await openSettings(page);
        const eye = settingsPopover(page).getByRole('button', { name: 'ซ่อน LOS', exact: true });
        await eye.scrollIntoViewIfNeeded();
        await markEvidence(clicked(btn, 'ตั้งค่าตาราง'), clicked(eye, 'ซ่อน LOS'));
        await snapEvidence(page, 'ก่อนกด — ตั้งค่าตาราง ซ่อน LOS');
        await clearEvidenceMarks(page);
        await eye.click();
        hidden = true;
        await page.waitForTimeout(800);
        await closeSettings(page);
        await expect.poll(async () => (await headers(page)).includes('LOS'), { message: 'คอลัมน์ LOS ต้องหาย' }).toBe(false);
        const h = await headers(page);
        const status = main.locator('thead').filter({ visible: true }).first().locator('th').filter({ hasText: /^\s*สถานะ\s*$/ }).first();
        await markEvidence(expected(status, 'ไม่มี LOS ก่อน สถานะ'));
        await showCompareTable(page, `${TC('014')} หลังซ่อน`, ['Expected', 'จริง'], [row('คอลัมน์ LOS ในตาราง', 'ไม่มี', h.includes('LOS') ? 'มี' : 'ไม่มี'), info('หัวคอลัมน์', h.join(' | '))], { side: 'bottom' });
        await snapEvidence(page, 'TC-014 หลังซ่อน LOS');
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await soft(`${TC('014')} ขั้น 3 ตั้งค่าตาราง → แสดง LOS → คอลัมน์ LOS แสดงอีกครั้ง`, async () => {
        const btn = await openSettings(page);
        const eye = settingsPopover(page).getByRole('button', { name: 'แสดง LOS', exact: true });
        await eye.scrollIntoViewIfNeeded();
        await markEvidence(clicked(btn, 'ตั้งค่าตาราง'), clicked(eye, 'แสดง LOS'));
        await snapEvidence(page, 'ก่อนกด — ตั้งค่าตาราง แสดง LOS');
        await clearEvidenceMarks(page);
        await eye.click();
        await page.waitForTimeout(800);
        await closeSettings(page);
        await expect.poll(async () => (await headers(page)).includes('LOS'), { message: 'คอลัมน์ LOS ต้องกลับมา' }).toBe(true);
        hidden = false;
        const h = await headers(page);
        await markEvidence(expected(losHeader(page), 'LOS แสดงอีกครั้ง'));
        await showCompareTable(page, `${TC('014')} หลังแสดงคืน`, ['Expected', 'จริง'], [row('คอลัมน์ LOS ในตาราง', 'มี', h.includes('LOS') ? 'มี' : 'ไม่มี'), row('ตำแหน่ง', 'ก่อน สถานะ', h[h.indexOf('LOS') + 1] === 'สถานะ' ? 'ก่อน สถานะ' : h.join('|'))], { side: 'bottom' });
        await snapEvidence(page, 'TC-014 หลังแสดง LOS คืน');
      });
    } finally {
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      if (hidden || !(await headers(page)).includes('LOS')) {
        await openSettings(page).catch(() => undefined);
        await settingsPopover(page).getByRole('button', { name: 'แสดง LOS', exact: true }).click().catch(() => undefined);
        await closeSettings(page).catch(() => undefined);
        note('หลังเทส', `แสดงคอลัมน์ LOS คืน: ${(await headers(page)).includes('LOS') ? 'สำเร็จ' : 'ไม่สำเร็จ'}`);
      }
    }

    // TC-015 / 016 เลือกแท็บ: แท็บที่มีทั้งค่า LOS และ "-" ปน (ถ้ามี) ไม่งั้นแท็บที่มีแถวค่า LOS มากสุด
    const tabs: ErListTabKey[] = ['current', 'refer-in', 'sent-to-clinic', 'bed-waiting', 'admitted', 'waiting-for-discharge', 'discharged', 'finished', 'cancelled'];
    let chosen: ErListTabKey = 'bed-waiting';
    let best = -1;
    const survey: string[] = [];
    await openList(page);
    if (IS_PROD) await filterAuto(page);
    for (const t of tabs) {
      await openErListTab(page, t);
      await page.waitForTimeout(1_500);
      const list = await tableRows(page);
      const dash = list.filter((r) => r.los === '-').length;
      const val = list.length - dash;
      survey.push(`${t}: ${val} ค่า / ${dash} "-"`);
      const score = (dash > 0 && val > 0 ? 1000 : 0) + val;
      if (score > best) { best = score; chosen = t; }
    }
    note('TC-015 / 016 แท็บที่สำรวจ', `${survey.join(' · ')} → ใช้แท็บ ${chosen}`);
    for (const c of [{ n: '015', dir: 'ascending' as const, label: 'น้อย → มาก' }, { n: '016', dir: 'descending' as const, label: 'มาก → น้อย' }]) {
      await startClip(page, `TC-${c.n}`);
      await soft(`${TC(c.n)} กดหัว LOS จนเรียง ${c.label} แถว "-" อยู่ท้ายสุด`, async () => {
        await openErListTab(page, chosen);
        await page.waitForTimeout(1_000);
        for (let k = 0; k < 4 && (await losHeader(page).getAttribute('aria-sort')) !== c.dir; k++) {
          await losHeader(page).click();
          await page.waitForTimeout(800);
        }
        // Sub Agent 19 พ.ย.: tooltip ของหัวคอลัมน์ค้าง (เมาส์ยังชี้) ป้าย "กด" ทับ → ย้ายเมาส์ออก · แถวหายระหว่างอ่านกับถ่าย → อ่านซ้ำจนจำนวนแถวนิ่ง
        await page.mouse.move(960, 950);
        await page.waitForTimeout(1_500);
        const aria = (await losHeader(page).getAttribute('aria-sort')) ?? '-';
        let list = await tableRows(page);
        for (let k = 0; k < 3; k++) { await page.waitForTimeout(1_500); const again = await tableRows(page); if (again.map((r) => r.hn).join() === list.map((r) => r.hn).join()) break; list = again; }
        const vals = list.map((r) => losMinutes(r.los));
        const firstDash = vals.findIndex((x) => x === null);
        const dashLast = firstDash < 0 || vals.slice(firstDash).every((x) => x === null);
        const nums = vals.filter((x): x is number => x !== null);
        const ordered = nums.every((x, k) => k === 0 || (c.dir === 'ascending' ? nums[k - 1] <= x : nums[k - 1] >= x));
        const rows = [
          info(`แท็บ ${norm(await erListTab(page, chosen).innerText())}`, `${list.length} แถว (ค่า ${nums.length} · "-" ${list.length - nums.length})`),
          info('LOS ตามลำดับแถว', list.map((r) => r.los).join(' , ').slice(0, 300)),
          row('หัว LOS (aria-sort)', c.dir, aria),
          row(`เรียง ${c.label}`, 'ใช่', ordered ? 'ใช่' : 'ไม่ใช่'),
          row('แถว "-" อยู่ท้ายสุด', list.length - nums.length ? 'ใช่' : 'ใช่ (แท็บนี้ไม่มีแถว "-")', dashLast ? (list.length - nums.length ? 'ใช่' : 'ใช่ (แท็บนี้ไม่มีแถว "-")') : 'ไม่ใช่'),
        ];
        // Sub Agent 19 พ.ย.: ตาราง side right ลอยบังหัว LOS + 3 แถวแรก กรอบไปตกในตาราง → ตารางล่าง · กรอบหัว + คอลัมน์ LOS ทุกแถว (ไม่มีป้าย)
        await markEvidence(clicked(losHeader(page), `เรียง ${c.label}`), ...(await Promise.all((await main.locator('tr.ant-table-row').filter({ visible: true }).all()).map((tr) => erListCell(page, tr, 'LOS')))));
        await showCompareTable(page, `${TC(c.n)} เรียง LOS ${c.label}`, ['Expected', 'จริง'], rows, { side: 'bottom' });
        await snapEvidence(page, `TC-${c.n} เรียง LOS ${c.label}`);
        note(TC(c.n), `${chosen}: ${list.map((r) => r.los).join(' , ')}`);
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    }
    await startClip(page, 'after');
    finish();
  });
});

// ================================================================================================
test('ปิด Visit ผู้ป่วยของการ์ดนี้ที่ยังค้างบนบอร์ด', { tag: ['@SBH-4244-CLOSE'], annotation: [linear] }, async ({ page }) => {
  test.setTimeout(1_800_000);
  const auth = trackAuthorization(page);
  await gotoErDashboard(page);
  const st = loadState();
  for (const key of (process.env.SBH4244_CLOSE ?? 'A,B,C,D,E').split(',')) {
    const v = st[key];
    if (!v) continue;
    const enc = await fetchEnc(page, auth, v.en);
    if (enc?.visitClosed) { console.log(`    ${key} HN ${v.hn}: Visit ปิดอยู่แล้ว`); continue; }
    const r = await closeVisitAtCashier(page, v.hn, v.vn).then((c) => c.result, (e: Error) => `ไม่สำเร็จ — ${e.message.split('\n')[0]}`);
    console.log(`    ${key} HN ${v.hn} · ${v.vn}: ${r}`);
    test.info().annotations.push({ type: `ปิด Visit ${key}`, description: `HN ${v.hn} · ${v.vn}: ${r}` });
  }
});

// SBH Prod (ผู้ใช้เลือก 21 พ.ย. "ปิด Visit ทุกราย + จำหน่าย IPD F/K"): จำหน่าย IPD ผู้ป่วยที่ได้ AN (คืนเตียง SBHAUTO)
test('จำหน่าย IPD ผู้ป่วยของการ์ดนี้ที่ได้ AN (F / K)', { tag: ['@SBH-4244-IPD'], annotation: [linear] }, async ({ page }) => {
  test.setTimeout(1_800_000);
  const st = loadState();
  await gotoErDashboard(page);
  for (const key of (process.env.SBH4244_IPD ?? 'F,K').split(',')) {
    const v = st[key];
    if (!v) continue;
    const r = await ipdDischarge(page, v.hn, v.ward || 'หออายุรกรรม ชาย').then((s) => `จำหน่าย IPD แล้ว ${s}`, (e: Error) => `ไม่สำเร็จ — ${e.message.split('\n')[0]}`);
    console.log(`    ${key} HN ${v.hn}: ${r}`);
    test.info().annotations.push({ type: `จำหน่าย IPD ${key}`, description: `HN ${v.hn}: ${r}` });
  }
});

void alerted; void holdForClip;
