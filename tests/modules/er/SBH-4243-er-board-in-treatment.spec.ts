import fs from 'node:fs';
import path from 'node:path';
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, openCarePanel, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { createAdmitRequest } from '../../../helpers/functions/er-admit';
import { chooseDispositionDiagnosis, dispositionTextBoxes, draftDisposition, saveDispositionDraft, signDisposition, startDisposition } from '../../../helpers/functions/er-disposition';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, careMenu, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-4243 [ER][ER Dashboard] ซ่อน "เกินเป้าหมาย" บนการ์ดเมื่อแพทย์เริ่มตรวจแล้ว และแสดง "กำลังตรวจ" แทน
// EXE SBH-4331 · HPY SBH-4332 (TC-001–003) · EDG SBH-4333 (TC-004–009) · Dev-X
// ตัวแก้ (dev-x 19 พ.ย. 2026 · index-ClK3Zr40.js · chunk index-CRvazV35.js):
//   เวลารอบนการ์ด (or): treatmentStage === in_treatment → ไม่มีแถวเวลา / alert · ยังไม่คัดกรอง → "รอคัดกรอง …" · คัดกรองแล้ว → "รอ …" + alert เทียบ waitTimeLimitSeconds
//   รอเตียง → "รอเตียงมาแล้ว …" · รอจำหน่าย → ไม่มีแถวเวลา + tag "รอจำหน่าย" · tag "กำลังตรวจ" = patientStatus current_in_er + treatmentStage in_treatment
//   ป้ายเวลาเป็นรูปแบบ duration (< 1 นาที / Y นาที / X ชม. Y นาที — SBH-4244) ไม่ใช่ mm:ss ตามคำใน TC
//   บอร์ด: การ์ด .ant-card[class*=er-patient-card] · คอลัมน์ div[class*=_column_] หัว [class*=column-header] (Triage / Resuscitation / Urgency / Observation / ED Boarding)
// เป้าหมายเวลารอ dev-x (API wait-time-settings 19 พ.ย.): ESI 1 = 60 วิ · ESI 2 = 600 · ESI 3 = 3600 · ESI 4–5 ไม่จำกัด
// คำตอบผู้ใช้ 19 พ.ย. 2026: ผ่าน = Done on dev-x · ไม่ผ่าน = Failed · TC-008 ทำทั้ง Disposition รับไว้รักษาต่อIPD + สร้าง Admit Order · ท้ายงานปิด Visit ทุกราย
// ผู้ป่วย AUTO (R10) — หน้าต่างหลัก Super_User (ขั้นพยาบาล: ลงทะเบียน / คัดกรอง) · หน้าต่าง Doctor (พิมพ์ Physician Note / บอร์ด / Disposition)
//   A ESI 3 → TC-001 · B ESI 3 → TC-002 · C ESI 1 → TC-005 → TC-006 → TC-003 · D ESI 1 → TC-004 · E ไม่คัดกรอง → TC-007 · F ESI 3 → TC-008 · G ESI 3 → TC-009
// รัน: npx playwright test --headed --grep "@SBH-4243-A( |$)" … -G · ปิด Visit ท้ายงาน --grep @SBH-4243-CLOSE
// ทำต่อรายเดิม (ข้ามลงทะเบียน / คัดกรอง): SBH4243_RESUME=1 (ใช้ผู้ป่วยในไฟล์ state ของ key นั้น)

const STATE_FILE = path.join('.cache', 'SBH-4243', `state-${SYSTEM}.json`);
const ISSUE: Record<string, string> = { '001': 'SBH-4334', '002': 'SBH-4335', '003': 'SBH-4336', '004': 'SBH-4337', '005': 'SBH-4338', '006': 'SBH-4339', '007': 'SBH-4340', '008': 'SBH-4341', '009': 'SBH-4343' };
const TC = (n: string) => `TC-${n} (${ISSUE[n]})`;
const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-4243' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const row = (label: string, want: string, got: string, same = want === got): CompareRow => ({ label, values: [want, got], same });
const info = (label: string, value: string): CompareRow => ({ label, values: [value, value], same: true, result: 'ข้อมูล' });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());
const thai = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-');
const secSince = (iso: string | null | undefined) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / 1000) : NaN);

// ---------------------------------------------------------------- SBH Prod: บอร์ดมีผู้ป่วยจริง
// (21 พ.ย. 2026) ภาพ / คลิปที่แนบต้องไม่มีข้อมูลผู้ป่วยจริง แต่บอร์ด ER ไม่มีช่องกรอง HN → เบลอการ์ดทุกใบเป็นค่าตั้งต้นตั้งแต่ก่อนหน้าโหลด
// เปิดเฉพาะการ์ดที่มี "HN: <hn>" ของผู้ป่วย AUTO ที่เทสสร้าง (allowHn) — เป็นการวาดซ้อนของสคริปต์ ไม่แก้หน้าจอของระบบ
const IS_PROD = SYSTEM === 'sbh-prod';
async function maskBoard(context: BrowserContext) {
  if (!IS_PROD) return;
  await context.addInitScript(() => {
    const w = window as unknown as { __keepHn?: string[] };
    const css = '.ant-card[class*="er-patient-card"]:not([data-keep="1"]){filter:blur(9px)!important}';
    const add = () => {
      if (document.getElementById('__mask4243')) return;
      const s = document.createElement('style');
      s.id = '__mask4243';
      s.textContent = css;
      (document.head ?? document.documentElement)?.appendChild(s);
    };
    const mark = () => {
      const keep = w.__keepHn ?? [];
      document.querySelectorAll('.ant-card[class*="er-patient-card"]').forEach((c) => {
        const t = c.textContent ?? '';
        const v = keep.some((h) => t.includes(`HN: ${h}`)) ? '1' : '0';
        if (c.getAttribute('data-keep') !== v) c.setAttribute('data-keep', v);
      });
    };
    let queued = false;
    new MutationObserver(() => {
      add();
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; mark(); });
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
}
async function allowHn(page: Page, hn: string) {
  if (!IS_PROD) return;
  await page.context().addInitScript((h) => {
    const w = window as unknown as { __keepHn?: string[] };
    w.__keepHn = [...(w.__keepHn ?? []), h];
  }, hn);
  await page.evaluate((h) => {
    const w = window as unknown as { __keepHn?: string[] };
    w.__keepHn = [...(w.__keepHn ?? []), h];
  }, hn).catch(() => undefined);
}

// ---------------------------------------------------------------- state
type Saved = ErVisit & { name: string; level: number | null; triagedAt?: string };
function loadState(): Record<string, Saved> {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; }
}
function saveState(key: string, v: Partial<Saved>) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  const all = loadState();
  all[key] = { ...(all[key] ?? {}), ...v } as Saved;
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}

// ---------------------------------------------------------------- API บอร์ด
type Enc = { en: string; hn: string; arrivedAt: string | null; triagedAt: string | null; triageLevel: number | null; waitTimeLimitSeconds: number | null; startedTreatmentAt: string | null; treatmentStage: string | null; patientStatus: string; admitRequestStatus?: string | null; admitRequestedAt?: string | null };
async function fetchEnc(page: Page, auth: () => string, en: string): Promise<Enc | undefined> {
  for (const q of ['scope=current_queue', `date=${today()}`]) {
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

// ---------------------------------------------------------------- บอร์ด / การ์ด
const WAIT_RE = /^รอ(คัดกรอง|เตียงมาแล้ว)?\s*(< 1 นาที|\d+ ชม\.(?: \d+ นาที)?|\d+ นาที|\d+:\d{2} นาที)$/;
const ALERT_RE = /^(เกินเป้าหมาย|ถึงเวลาเป้าหมาย|ถึงเป้าหมาย)/;
async function openBoard(page: Page) {
  for (let i = 1; ; i++) {
    try {
      // SBH Prod 21 พ.ย.: แอปเปลี่ยนหน้าซ้ำ URL เดิมเองระหว่าง goto → "interrupted by another navigation" = เปิดหน้าแล้ว รอการ์ดต่อ
      await page.goto('/cortex/er/dashboard?view=board', { timeout: 90_000 }).catch((e: Error) => {
        if (!/interrupted by another navigation/.test(e.message)) throw e;
      });
      await expect(page.getByRole('main').getByText(/HN: \d+/).first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(2_000);
      return;
    } catch (e) { if (i >= 3) throw e; }
  }
}
function boardCard(page: Page, hn: string): Locator {
  return page.getByRole('main').locator('.ant-card').filter({ has: page.getByText(`HN: ${hn}`, { exact: true }) }).first();
}
const inTreatmentTag = (card: Locator) => card.locator('.ant-tag').filter({ hasText: /^\s*กำลังตรวจ\s*$/ });
const dischargeTag = (card: Locator) => card.locator('.ant-tag').filter({ hasText: /^\s*รอจำหน่าย\s*$/ });
const waitLabel = (card: Locator) => card.getByText(WAIT_RE);
const alertLabel = (card: Locator) => card.getByText(ALERT_RE);
const columnHeader = (card: Locator) => card.locator('xpath=ancestor::div[contains(@class,"_column_")][1]').locator('[class*="column-header"]').first();

type CardState = { visible: boolean; column: string; tag: boolean; discharge: boolean; wait: string; alert: string; text: string };
async function readCard(page: Page, hn: string): Promise<CardState> {
  const card = boardCard(page, hn);
  const visible = await card.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  if (!visible) return { visible, column: '-', tag: false, discharge: false, wait: '', alert: '', text: '' };
  await card.scrollIntoViewIfNeeded();
  const first = async (l: Locator) => ((await l.count()) ? norm(await l.first().innerText()) : '');
  return {
    visible,
    column: norm((await columnHeader(card).innerText().catch(() => '')).replace(/\s*\d+\s*$/, '')),
    tag: (await inTreatmentTag(card).count()) > 0,
    discharge: (await dischargeTag(card).count()) > 0,
    wait: await first(waitLabel(card)),
    alert: await first(alertLabel(card)),
    text: norm(await card.innerText()),
  };
}
/** "รอ 3 นาที" / "รอ < 1 นาที" / "รอ 1 ชม. 2 นาที" → นาที */
function waitMinutes(label: string): number {
  const t = label.replace(/^รอ(คัดกรอง|เตียงมาแล้ว)?\s*/, '');
  if (t === '< 1 นาที') return 0;
  const m = t.match(/^(?:(\d+) ชม\.)?\s*(?:(\d+) นาที)?$/);
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : NaN;
}
const stateRows = (s: CardState): CompareRow[] => [info('คอลัมน์', s.column || '-'), info('ข้อความบนการ์ด (ท้าย)', s.text.slice(-90))];

// ---------------------------------------------------------------- เตรียมผู้ป่วย (หน้าต่างหลัก = ขั้นพยาบาล)
async function triage(page: Page, visit: ErVisit, level: 1 | 3) {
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

/** ลงทะเบียนผู้ป่วยใหม่ + Visit ER (+ คัดกรองตามระดับ) หรือใช้รายเดิมจากไฟล์ state (SBH4243_RESUME) */
async function prepare(page: Page, key: string, level: 1 | 3 | null, note: (t: string, d: string) => void, auth: () => string, triageNow = true): Promise<Saved> {
  const s0 = loadState()[key];
  if (process.env.SBH4243_RESUME && s0) {
    note(`ผู้ป่วย ${key}`, `ทำต่อรายเดิม ${s0.name} · HN ${s0.hn} · ${s0.vn} · ${s0.en}`);
    await allowHn(page, s0.hn);
    return s0;
  }
  // dev-x 19 พ.ย. ค่ำ: คำขอไป Dev-X ช้า 15–26 วิเป็นช่วงๆ — gotoErDashboard รอหัวหน้า 20 วิไม่พอ → รอบอร์ดเอง 90 วิ แล้วค่อยเรียก helper (แอปอยู่ในแคชแล้ว)
  await openBoard(page);
  for (let i = 1; ; i++) { try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; } }
  const patient = newTestPatient(`${key}4243`);
  const visit = await registerAndOpenErVisit(page, patient);
  await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
  const name = `${patient.firstName} ${patient.familyName}`;
  saveState(key, { ...visit, name, level });
  note(`ผู้ป่วย ${key}`, `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
  await allowHn(page, visit.hn);
  if (IS_PROD) recordMockPatient('SBH-4243', patient, visit, `SBH-4243 ผู้ป่วย ${key} · Visit ER${level ? ` + คัดกรอง ESI ${level}` : ''} · ปิด Visit ที่การเงินท้ายงาน (ผู้ใช้อนุญาต 21 พ.ย. 2026 "สร้างคนไข้ตามที่ต้องใช้งานได้เลย")`);
  if (level && triageNow) await triageSaved(page, key, visit, level, note, auth);
  return loadState()[key];
}
async function triageSaved(page: Page, key: string, visit: ErVisit, level: 1 | 3, note: (t: string, d: string) => void, auth: () => string) {
  // dev-x 19 พ.ย. ค่ำ (ผู้ป่วย C): บันทึกติดแล้วแต่ helper กดบันทึกซ้ำหลังแจ้ง "ร่างถูกแก้ไขจากที่อื่น" → ปุ่มหาย ล้ม → เช็ค API ก่อนถือว่าพัง
  await triage(page, visit, level).catch(async (e: Error) => {
    const enc = await fetchEnc(page, auth, visit.en);
    if (!enc?.triagedAt) throw e;
    note(`คัดกรอง ${key}`, `helper ล้ม (${e.message.split('\n')[0].slice(0, 80)}) แต่ API บันทึกแล้ว — ไปต่อ`);
  });
  const enc = await fetchEnc(page, auth, visit.en);
  saveState(key, { triagedAt: enc?.triagedAt ?? new Date().toISOString() });
  note(`คัดกรอง ${key}`, `ESI ${enc?.triageLevel} เวลา ${thai(enc?.triagedAt)} · เป้าหมาย ${enc?.waitTimeLimitSeconds} วิ · ${enc?.patientStatus} / ${enc?.treatmentStage}`);
}

// ---------------------------------------------------------------- หน้าต่าง Doctor
async function openDoctor(browser: Browser, hn: string): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await maskBoard(context);
  const page = await context.newPage();
  // context ที่สร้างเองไม่ได้ actionTimeout / navigationTimeout ของ config → คำสั่งค้างไม่มีกำหนด (SBH Prod 21 พ.ย. ผู้ป่วย F ค้าง 25 นาทีที่ขั้น Disposition)
  page.setDefaultTimeout(30_000);
  page.setDefaultNavigationTimeout(90_000);
  await allowHn(page, hn);
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Doctor');
  return page;
}
async function closeWindow(page: Page | undefined) {
  if (!page) return;
  await hideCompareTable(page).catch(() => undefined);
  await finishVideo(page).catch(() => undefined);
  await page.context().close().catch(() => undefined);
}

// หัวแผง: ผู้ป่วยคัดกรองแล้ว = heading ใต้ "Clinical Information" (ไม่ใช่ level 3) · ยังไม่คัดกรอง = heading level 3 (SBH-4235)
const pnHeading = (page: Page) => page.getByRole('main').getByRole('heading', { name: 'ER Physician Note', exact: true }).first();
// filter({ has }) ต้องใช้ locator ที่ไม่ผูก main (ไม่งั้นค้น main ซ้อนในแผง = ไม่เจอ) · ช่องข้อความอยู่ใน shadow DOM (CSS ทะลุให้)
const pnPanel = (page: Page) => page.getByRole('main').locator('div').filter({ has: page.getByRole('heading', { name: 'ER Physician Note', exact: true }) }).filter({ has: page.locator('textarea') }).last();
/** ช่องที่พิมพ์: ประวัติเจ็บป่วยปัจจุบัน (Present illness) — ไม่มีให้ใช้ textarea แรกที่ไม่ใช่ช่องความคิดเห็น Fast Track */
const pnText = (page: Page) => pnPanel(page).locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').or(pnPanel(page).locator('textarea:not([placeholder*="ความคิดเห็น"])')).first();
const pnMenu = (page: Page) => page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /ER Physician Note$/ }).first();

/** แพทย์เปิดหน้าผู้ป่วย → เมนู ER Physician Note → รอฟอร์มพร้อม (ยังไม่พิมพ์) */
async function openPhysicianNote(doc: Page, visit: ErVisit) {
  await gotoVisit(doc, visit);
  await doc.waitForTimeout(3_000);
  if (!(await pnHeading(doc).isVisible().catch(() => false))) {
    await markEvidence(clicked(pnMenu(doc), 'ER Physician Note')).catch(() => undefined);
    await snapEvidence(doc, 'ก่อนกด — เมนู ER Physician Note');
    await clearEvidenceMarks(doc).catch(() => undefined);
    await careMenu(doc, 'ER Physician Note', pnHeading(doc));
  }
  const main = doc.getByRole('main');
  await expect(async () => {
    const retry = main.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
    for (let k = await retry.count(); k > 0; k--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(pnText(doc)).toBeVisible({ timeout: 15_000 });
  }, 'ฟอร์ม ER Physician Note ต้องโหลดเสร็จ').toPass({ timeout: 180_000 });
  await doc.waitForTimeout(2_000);
}

/** แพทย์พิมพ์ข้อความในฟอร์ม → รอ POST physician-activity (ไม่บันทึกฟอร์ม) — คืน status (0 = ไม่มีคำขอใน 30 วิ) */
async function typePhysicianNote(doc: Page, visit: ErVisit, note: (t: string, d: string) => void): Promise<number> {
  const illness = pnPanel(doc).locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').first();
  const box = (await illness.count()) ? illness : pnText(doc);
  const act = doc.waitForResponse((r) => r.url().includes(`/er/encounters/${visit.en}/physician-activity`) && r.request().method() === 'POST', { timeout: 30_000 }).then((r) => r.status(), () => 0);
  await box.scrollIntoViewIfNeeded();
  await box.click();
  await box.press('End');
  await box.pressSequentially(' แพทย์ตรวจ SBH-4243', { delay: 40 });
  const status = await act;
  note('physician-activity', `${visit.en} POST ${status || 'ไม่มีคำขอใน 30 วิ'}`);
  await markEvidence(filled(box, `แพทย์พิมพ์ · physician-activity ${status || '-'}`));
  return status;
}

// ---------------------------------------------------------------- ขั้นที่ใช้ร่วม
/** ขั้นดูการ์ดบนบอร์ด (โหลดใหม่) ก่อนแพทย์เริ่มตรวจ — ต้องมีแถวรอ ไม่มี tag */
async function checkBefore(run: ReturnType<typeof makeRunner>, page: Page, v: Saved, tc: string, step: string, extra?: (s: CardState) => CompareRow[]) {
  return run.soft(`${TC(tc)} ขั้น ${step} บอร์ด ER การ์ดก่อนแพทย์เริ่มตรวจ`, async () => {
    await openBoard(page);
    const s = await readCard(page, v.hn);
    const card = boardCard(page, v.hn);
    const rows = [row('การ์ดบนบอร์ด', 'แสดง', s.visible ? 'แสดง' : 'ไม่พบ'), row('แถวเวลารอ', 'แสดง', s.wait || 'ไม่มี', !!s.wait), row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'), ...(extra ? extra(s) : []), ...stateRows(s)];
    await markEvidence(expected(s.wait ? waitLabel(card).first() : card, `ก่อนเริ่มตรวจ: ${s.wait || 'ไม่มีแถวรอ'}${s.alert ? ` · ${s.alert}` : ''}`));
    await showCompareTable(page, `${TC(tc)} ก่อนแพทย์เริ่มตรวจ`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
    expect(bad(rows)).toEqual([]);
  });
}
/** แพทย์เปิด Physician Note + พิมพ์ */
async function doctorStarts(run: ReturnType<typeof makeRunner>, doc: Page, v: Saved, tc: string, step: string, statusOut: { s: number }) {
  return run.soft(`${TC(tc)} ขั้น ${step} แพทย์เปิด ER Physician Note แล้วพิมพ์ข้อความ`, async () => {
    await hideCompareTable(doc).catch(() => undefined);
    await clearEvidenceMarks(doc).catch(() => undefined);
    await openPhysicianNote(doc, v);
    statusOut.s = await typePhysicianNote(doc, v, run.note);
    expect(statusOut.s, 'POST physician-activity ต้องสำเร็จ').toBeGreaterThanOrEqual(200);
    expect(statusOut.s).toBeLessThan(300);
  });
}
/** กลับบอร์ด โหลดใหม่ → อ่านการ์ด + API */
async function afterState(page: Page, v: Saved, auth: () => string) {
  await hideCompareTable(page).catch(() => undefined);
  await clearEvidenceMarks(page).catch(() => undefined);
  await openBoard(page);
  const s = await readCard(page, v.hn);
  const enc = await fetchEnc(page, auth, v.en);
  return { s, enc, card: boardCard(page, v.hn) };
}
const apiRows = (enc: Enc | undefined): CompareRow[] => [
  info('API triagedAt', thai(enc?.triagedAt)),
  info('API startedTreatmentAt', thai(enc?.startedTreatmentAt)),
  info('API patientStatus / treatmentStage', `${enc?.patientStatus ?? '-'} / ${enc?.treatmentStage ?? '-'}`),
];

// ================================================================================================
test.describe('SBH-4243 การ์ดบอร์ด ER แสดง กำลังตรวจ แทนเวลารอ (dev-x)', () => {
  test.describe.configure({ timeout: 1_500_000 });
  let doc: Page | undefined;
  test.beforeEach(async ({ page }) => {
    doc = undefined;
    await maskBoard(page.context());
  });
  test.afterEach(async ({ page }) => {
    await hideCompareTable(page).catch(() => undefined);
    await closeWindow(doc);
  });

  /** A / B: แพทย์เริ่มตรวจผู้ป่วย ESI 3 ที่ยังไม่เกินเป้าหมาย → TC-001 (tag) / TC-002 (ไม่มีแถวรอ) */
  for (const c of [
    { key: 'A', tc: '001', title: 'การ์ดแสดง tag กำลังตรวจ' },
    { key: 'B', tc: '002', title: 'การ์ดไม่มีแถว รอ … นาที' },
  ]) {
    test(`ผู้ป่วย ${c.key} ${TC(c.tc)} ${c.title}`, { tag: ['@SBH-4243', `@SBH-4243-${c.key}`, `@${ISSUE[c.tc]}`], annotation: [linear] }, async ({ page, browser }) => {
      const auth = trackAuthorization(page);
      const main = makeRunner(page);
      const v = await prepare(page, c.key, 3, main.note, auth);
      doc = await openDoctor(browser, v.hn);
      const d = makeRunner(doc);
      const dAuth = trackAuthorization(doc);
      await openBoard(doc);
      await startClip(doc, `TC-${c.tc}`);
      await checkBefore(d, doc, v, c.tc, '1', (s) => [row('alert เกินเป้าหมาย (ESI 3 เป้า 60 นาที)', 'ไม่มี', s.alert || 'ไม่มี')]);
      const st = { s: 0 };
      await doctorStarts(d, doc, v, c.tc, '2', st);
      await d.soft(`${TC(c.tc)} ขั้น 3 กลับบอร์ด ER โหลดหน้าใหม่ — ${c.title}`, async () => {
        const { s, enc, card } = await afterState(doc!, v, dAuth);
        const rows: CompareRow[] =
          c.tc === '001'
            ? [row('tag กำลังตรวจ', 'มี', s.tag ? 'มี' : 'ไม่มี'), info('แถวเวลารอ', s.wait || 'ไม่มี'), info('alert', s.alert || 'ไม่มี')]
            : [row('แถว รอ … นาที', 'ไม่มี', s.wait || 'ไม่มี'), info('tag กำลังตรวจ', s.tag ? 'มี' : 'ไม่มี'), info('alert', s.alert || 'ไม่มี')];
        rows.push(...apiRows(enc), ...stateRows(s));
        if (c.tc === '001') await markEvidence(expected(s.tag ? inTreatmentTag(card).first() : card, s.tag ? 'tag "กำลังตรวจ"' : 'tag "กำลังตรวจ" · จริง: ไม่มี'));
        else await markEvidence(expected(card, s.wait ? `ไม่มีแถว "รอ … นาที" · จริง: ${s.wait}` : 'ไม่มีแถว "รอ … นาที"'));
        await showCompareTable(doc!, `${TC(c.tc)} หลังแพทย์เริ่มตรวจ`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
        expect(bad(rows)).toEqual([]);
      });
      await startClip(doc, 'after');
      main.finish();
      d.finish();
    });
  }

  test('ผู้ป่วย C ESI 1 — TC-005 เวลารอนับต่อ · TC-006 alert เกินเป้าหมาย · TC-003 แพทย์เริ่มตรวจแล้ว alert หาย', { tag: ['@SBH-4243', '@SBH-4243-C', '@SBH-4338', '@SBH-4339', '@SBH-4336'], annotation: [linear] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const main = makeRunner(page);
    const v = await prepare(page, 'C', 1, main.note, auth);
    // เปิดหน้าต่าง Doctor ไว้ระหว่างรอ (โหลดแอปช้า) — ยังไม่แตะผู้ป่วย
    doc = await openDoctor(browser, v.hn);
    await openBoard(page);
    await startClip(page, 'TC-005');
    let first = '';
    let firstAge = 0;
    await main.soft(`${TC('005')} ขั้น 2 การ์ดผู้ป่วยที่คัดกรองแล้ว (ไม่เปิด Physician Note) แสดงแถวรอ — จดเวลา`, async () => {
      const s = await readCard(page, v.hn);
      first = s.wait;
      firstAge = secSince(v.triagedAt);
      main.note('TC-005 ครั้งที่ 1', `${s.wait || 'ไม่มีแถวรอ'} · หลังคัดกรอง ${firstAge} วิ`);
      await markEvidence(expected(s.wait ? waitLabel(boardCard(page, v.hn)).first() : boardCard(page, v.hn), `ครั้งที่ 1: ${s.wait || 'ไม่มีแถวรอ'}`));
      const rows = [row('แถวเวลารอ', 'แสดง', s.wait || 'ไม่มี', !!s.wait), row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'), info('ผ่านไปจากคัดกรอง', `${firstAge} วิ`), ...stateRows(s)];
      await showCompareTable(page, `${TC('005')} ครั้งที่ 1`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
      expect(bad(rows)).toEqual([]);
    });
    await main.soft(`${TC('005')} ขั้น 3 รอ 1 นาที ดูการ์ดอีกครั้ง — เวลาเพิ่มขึ้น ไม่มี tag กำลังตรวจ`, async () => {
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await page.waitForTimeout(65_000);
      await openBoard(page);
      const s = await readCard(page, v.hn);
      const age = secSince(v.triagedAt);
      main.note('TC-005 ครั้งที่ 2', `${s.wait || 'ไม่มีแถวรอ'} · หลังคัดกรอง ${age} วิ`);
      const m1 = waitMinutes(first);
      const m2 = waitMinutes(s.wait);
      const rows = [
        info('ครั้งที่ 1', `${first || '-'} (คัดกรองแล้ว ${firstAge} วิ)`),
        row('ครั้งที่ 2 (หลังรอ 65 วิ)', 'แสดง + มากกว่าครั้งที่ 1', `${s.wait || 'ไม่มี'} (คัดกรองแล้ว ${age} วิ)`, !!s.wait && m2 > m1),
        row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'),
        ...stateRows(s),
      ];
      await markEvidence(expected(s.wait ? waitLabel(boardCard(page, v.hn)).first() : boardCard(page, v.hn), `ครั้งที่ 2: ${s.wait || 'ไม่มีแถวรอ'} (เดิม ${first})`));
      await showCompareTable(page, `${TC('005')} เวลารอเพิ่มขึ้น`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);
    await startClip(page, 'TC-006');
    await main.soft(`${TC('006')} ขั้น 2 รอเกิน 2 นาทีหลังคัดกรอง ESI 1 — alert เกินเป้าหมาย N นาที`, async () => {
      const wait = 130 - secSince(v.triagedAt);
      if (wait > 0) await page.waitForTimeout(wait * 1000);
      await openBoard(page);
      const s = await readCard(page, v.hn);
      const age = secSince(v.triagedAt);
      const rows = [
        row('alert', 'เกินเป้าหมาย N นาที', s.alert || 'ไม่มี', /^เกินเป้าหมาย \d+( ชม\.)?( \d+ นาที)?$/.test(s.alert) || /^เกินเป้าหมาย \d+ นาที$/.test(s.alert)),
        info('แถวเวลารอ', s.wait || 'ไม่มี'),
        row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'),
        info('ผ่านไปจากคัดกรอง (เป้า ESI 1 = 60 วิ)', `${age} วิ`),
        ...stateRows(s),
      ];
      await markEvidence(expected(s.alert ? alertLabel(boardCard(page, v.hn)).first() : boardCard(page, v.hn), s.alert ? `alert: ${s.alert}` : 'alert เกินเป้าหมาย N นาที · จริง: ไม่มี'));
      await showCompareTable(page, `${TC('006')} ยังไม่เริ่มตรวจ`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'after');

    // TC-003 (หน้าต่าง Doctor)
    const d = makeRunner(doc);
    const dAuth = trackAuthorization(doc);
    await openBoard(doc);
    await startClip(doc, 'TC-003');
    await d.soft(`${TC('003')} ขั้น 2 การ์ดมี alert เกินเป้าหมาย N นาที (ก่อนแพทย์เริ่มตรวจ)`, async () => {
      const s = await readCard(doc!, v.hn);
      const rows = [row('alert', 'เกินเป้าหมาย N นาที', s.alert || 'ไม่มี', /^เกินเป้าหมาย \d+/.test(s.alert)), row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'), info('แถวเวลารอ', s.wait || 'ไม่มี'), ...stateRows(s)];
      await markEvidence(expected(s.alert ? alertLabel(boardCard(doc!, v.hn)).first() : boardCard(doc!, v.hn), s.alert ? `ก่อนเริ่มตรวจ: ${s.alert}` : 'alert เกินเป้าหมาย · จริง: ไม่มี'));
      await showCompareTable(doc!, `${TC('003')} ก่อนแพทย์เริ่มตรวจ`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
      expect(bad(rows)).toEqual([]);
    });
    const st = { s: 0 };
    await doctorStarts(d, doc, v, '003', '3', st);
    await d.soft(`${TC('003')} ขั้น 4 กลับบอร์ด ER โหลดหน้าใหม่ — alert หาย และแสดง tag กำลังตรวจ`, async () => {
      const { s, enc, card } = await afterState(doc!, v, dAuth);
      const rows = [row('alert เกินเป้าหมาย', 'ไม่มี', s.alert || 'ไม่มี'), row('tag กำลังตรวจ', 'มี', s.tag ? 'มี' : 'ไม่มี'), info('แถวเวลารอ', s.wait || 'ไม่มี'), ...apiRows(enc), ...stateRows(s)];
      await markEvidence(expected(s.tag ? inTreatmentTag(card).first() : card, s.tag && !s.alert ? 'tag "กำลังตรวจ" · ไม่มี alert' : `ไม่มี alert + tag กำลังตรวจ · จริง: ${s.alert || 'ไม่มี alert'} / ${s.tag ? 'มี tag' : 'ไม่มี tag'}`));
      await showCompareTable(doc!, `${TC('003')} หลังแพทย์เริ่มตรวจ`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
      expect(bad(rows)).toEqual([]);
    });
    await startClip(doc, 'after');
    main.finish();
    d.finish();
  });

  test('ผู้ป่วย D ESI 1 — TC-004 แพทย์เริ่มตรวจในนาทีแรกที่เกินเป้าหมาย alert < 1 นาที หาย', { tag: ['@SBH-4243', '@SBH-4243-D', '@SBH-4337'], annotation: [linear] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const main = makeRunner(page);
    const v0 = await prepare(page, 'D', 1, main.note, auth, false);
    // ขั้น 1: แพทย์ (แท็บ 1) เปิดหน้าผู้ป่วยรอไว้ · พยาบาล (หน้าต่างหลัก) คัดกรอง ESI 1
    doc = await openDoctor(browser, v0.hn);
    const d = makeRunner(doc);
    const dAuth = trackAuthorization(doc);
    await gotoVisit(doc, v0);
    if (!v0.triagedAt) await triageSaved(page, 'D', v0, 1, main.note, auth);
    const v = loadState().D;
    await openPhysicianNote(doc, v); // ฟอร์มพร้อม ยังไม่พิมพ์
    main.note('TC-004', `ฟอร์มแพทย์พร้อมเมื่อคัดกรองแล้ว ${secSince(v.triagedAt)} วิ`);
    await openBoard(page);
    await startClip(page, 'TC-004-board');
    let seen = '';
    await main.soft(`${TC('004')} ขั้น 2 รอจนการ์ดขึ้น alert "เกินเป้าหมาย < 1 นาที"`, async () => {
      const card = boardCard(page, v.hn);
      const until = Date.parse(v.triagedAt!) + 112_000;
      while (Date.now() < until) {
        const s = await readCard(page, v.hn);
        if (/^เกินเป้าหมาย < 1 นาที$/.test(s.alert)) { seen = s.alert; break; }
        await page.waitForTimeout(4_000);
        if (secSince(v.triagedAt) > 55) await openBoard(page).catch(() => undefined);
      }
      const age = secSince(v.triagedAt);
      main.note('TC-004 alert', `${seen || 'ไม่เห็น'} · หลังคัดกรอง ${age} วิ`);
      const s = await readCard(page, v.hn);
      const rows = [row('alert', 'เกินเป้าหมาย < 1 นาที', seen || s.alert || 'ไม่มี', !!seen), info('ผ่านไปจากคัดกรอง (เป้า 60 วิ)', `${age} วิ`), row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'), ...stateRows(s)];
      await markEvidence(expected(seen ? alertLabel(card).first() : card, seen ? `alert: ${seen}` : 'เกินเป้าหมาย < 1 นาที · จริง: ไม่เห็น'));
      await snapEvidence(page, 'TC-004 alert น้อยกว่า 1 นาที');
      await showCompareTable(page, `${TC('004')} ก่อนแพทย์เริ่มตรวจ`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
      expect(bad(rows)).toEqual([]);
    });
    // ขั้น 3: ภายในนาทีเดียวกัน แพทย์พิมพ์ (ไม่โหลดหน้าแพทย์ใหม่)
    await startClip(doc, 'TC-004');
    let st = 0;
    await d.soft(`${TC('004')} ขั้น 3 ภายในนาทีเดียวกัน แพทย์พิมพ์ข้อความใน ER Physician Note`, async () => {
      if (secSince(v.triagedAt) >= 118) throw new Error(`เลยนาทีแรกหลังเกินเป้าหมายแล้ว (${secSince(v.triagedAt)} วิ) — ไม่พิมพ์`);
      st = await typePhysicianNote(doc!, v, d.note);
      expect(st).toBeGreaterThanOrEqual(200);
      expect(st).toBeLessThan(300);
    });
    await d.soft(`${TC('004')} ขั้น 4 กลับบอร์ด ER โหลดหน้าใหม่ — alert หาย และแสดง tag กำลังตรวจ`, async () => {
      const { s, enc, card } = await afterState(doc!, v, dAuth);
      const gap = enc?.startedTreatmentAt && enc.triagedAt ? Math.floor((Date.parse(enc.startedTreatmentAt) - Date.parse(enc.triagedAt)) / 1000) : NaN;
      const rows = [
        row('แพทย์เริ่มตรวจหลังคัดกรอง (API)', '60–119 วิ (นาทีแรกที่เกินเป้าหมาย)', `${gap} วิ`, gap >= 60 && gap < 120),
        row('alert เกินเป้าหมาย', 'ไม่มี', s.alert || 'ไม่มี'),
        row('tag กำลังตรวจ', 'มี', s.tag ? 'มี' : 'ไม่มี'),
        info('แถวเวลารอ', s.wait || 'ไม่มี'),
        ...apiRows(enc),
        ...stateRows(s),
      ];
      await markEvidence(expected(s.tag ? inTreatmentTag(card).first() : card, s.tag && !s.alert ? 'tag "กำลังตรวจ" · ไม่มี alert' : `ไม่มี alert + tag · จริง: ${s.alert || 'ไม่มี alert'} / ${s.tag ? 'มี tag' : 'ไม่มี tag'}`));
      await showCompareTable(doc!, `${TC('004')} หลังแพทย์เริ่มตรวจ`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
      expect(bad(rows)).toEqual([]);
    });
    await startClip(doc, 'after');
    await startClip(page, 'after');
    main.finish();
    d.finish();
  });

  test('ผู้ป่วย E ไม่คัดกรอง — TC-007 แพทย์เริ่ม Physician Note ก่อนคัดกรอง การ์ดยังรอคัดกรอง', { tag: ['@SBH-4243', '@SBH-4243-E', '@SBH-4340'], annotation: [linear] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const main = makeRunner(page);
    const v = await prepare(page, 'E', null, main.note, auth);
    doc = await openDoctor(browser, v.hn);
    const d = makeRunner(doc);
    const dAuth = trackAuthorization(doc);
    await openBoard(doc);
    await startClip(doc, 'TC-007');
    await checkBefore(d, doc, v, '007', '1', (s) => [row('คอลัมน์', 'Triage (คัดกรอง)', s.column, /^Triage$|คัดกรอง/.test(s.column)), row('ป้าย', 'รอคัดกรอง …', s.wait || 'ไม่มี', /^รอคัดกรอง/.test(s.wait))]);
    const st = { s: 0 };
    await d.soft(`${TC('007')} ขั้น 2 แพทย์เปิด ER Physician Note ของผู้ป่วยที่ยังไม่คัดกรอง แล้วพิมพ์ข้อความ`, async () => {
      await hideCompareTable(doc!).catch(() => undefined);
      await clearEvidenceMarks(doc!).catch(() => undefined);
      await openPhysicianNote(doc!, v);
      st.s = await typePhysicianNote(doc!, v, d.note);
      await snapEvidence(doc!, 'TC-007 แพทย์พิมพ์ในฟอร์ม');
    });
    await d.soft(`${TC('007')} ขั้น 3 กลับบอร์ด ER โหลดหน้าใหม่ — การ์ดอยู่คอลัมน์คัดกรอง แสดงรอคัดกรอง ไม่มี tag`, async () => {
      const { s, enc, card } = await afterState(doc!, v, dAuth);
      const rows = [
        row('คอลัมน์', 'Triage (คัดกรอง)', s.column, /^Triage$|คัดกรอง/.test(s.column)),
        row('ป้ายเวลา', 'รอคัดกรอง …', s.wait || 'ไม่มี', /^รอคัดกรอง/.test(s.wait)),
        row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'),
        info('physician-activity', String(st.s || 'ไม่มีคำขอ')),
        ...apiRows(enc),
        ...stateRows(s),
      ];
      // การ์ดท้ายคอลัมน์: ป้ายเวลาตกขอบจอ / ตารางขวาบังคอลัมน์ ED Boarding → เลื่อนป้ายเข้ากลางจอ ตีกรอบการ์ด + ป้าย · ตารางฝั่งตรงข้ามการ์ด
      if (s.wait) await waitLabel(card).first().evaluate((el) => el.scrollIntoView({ block: "center" })).catch(() => undefined);
      await doc!.waitForTimeout(600);
      const bx = await card.boundingBox();
      const side = bx && bx.x + bx.width / 2 > 960 ? ("left" as const) : ("right" as const);
      await markEvidence(expected(card, `การ์ดผู้ป่วย (คอลัมน์ ${s.column}) · ไม่มี tag กำลังตรวจ`), expected(s.wait ? waitLabel(card).first() : card, s.wait ? `${s.wait} · ไม่มี tag` : 'รอคัดกรอง … · จริง: ไม่มี'));
      await showCompareTable(doc!, `${TC('007')} หลังแพทย์เริ่ม (ยังไม่คัดกรอง)`, ['Expected', 'บนการ์ด'], rows, { side });
      expect(bad(rows)).toEqual([]);
    });
    await startClip(doc, 'after');
    main.finish();
    d.finish();
  });

  test('ผู้ป่วย F ESI 3 — TC-008 กำลังตรวจ → Disposition รับไว้รักษาต่อIPD + Admit Order → รอเตียง ไม่มี tag', { tag: ['@SBH-4243', '@SBH-4243-F', '@SBH-4341'], annotation: [linear] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const main = makeRunner(page);
    const v = await prepare(page, 'F', 3, main.note, auth);
    doc = await openDoctor(browser, v.hn);
    const d = makeRunner(doc);
    const dAuth = trackAuthorization(doc);
    await openBoard(doc);
    await startClip(doc, 'TC-008');
    const st = { s: 0 };
    await doctorStarts(d, doc, v, '008', '2.1', st);
    await d.soft(`${TC('008')} ขั้น 2.2 บอร์ดการ์ดขึ้น tag กำลังตรวจ`, async () => {
      const { s, card } = await afterState(doc!, v, dAuth);
      await markEvidence(expected(s.tag ? inTreatmentTag(card).first() : card, s.tag ? 'tag "กำลังตรวจ"' : 'tag กำลังตรวจ · จริง: ไม่มี'));
      await snapEvidence(doc!, 'TC-008 กำลังตรวจก่อน Admit');
      expect(s.tag, 'การ์ดต้องขึ้น tag กำลังตรวจ').toBe(true);
    });
    await d.soft(`${TC('008')} ขั้น 3.1 เมนู Disposition เลือก รับไว้รักษาต่อIPD แล้วบันทึก`, async () => {
      await clearEvidenceMarks(doc!).catch(() => undefined);
      const m = doc!.getByRole('main');
      await gotoVisit(doc!, v);
      await openCarePanel(doc!, 'Disposition', m.getByText('สรุปการจำหน่าย', { exact: true }));
      await startDisposition(doc!);
      await m.getByRole('radio', { name: 'Improved', exact: true }).check();
      const admit = m.getByRole('radio', { name: 'รับไว้รักษาต่อIPD', exact: true });
      await admit.check();
      await chooseDispositionDiagnosis(doc!, 'K30');
      const { clinical, finding } = dispositionTextBoxes(doc!);
      await clinical.fill('ทดสอบ SBH-4243 รับไว้รักษาต่อ IPD');
      await finding.fill('ทดสอบ SBH-4243 รับไว้รักษาต่อ IPD');
      await markEvidence(filled(admit.locator('xpath=ancestor::label[1]'), 'รับไว้รักษาต่อIPD'), clicked(doc!.getByTestId('er-disposition-save-draft'), 'บันทึก'));
      await snapEvidence(doc!, 'ก่อนกด — Disposition รับไว้รักษาต่อIPD');
      await saveDispositionDraft(doc!);
      await clearEvidenceMarks(doc!).catch(() => undefined);
      const enc = await fetchEnc(doc!, dAuth, v.en);
      d.note('TC-008 หลัง Disposition', `${enc?.patientStatus} / ${enc?.treatmentStage}`);
    });
    await d.soft(`${TC('008')} ขั้น 3.2 สร้าง Admit Order (คำขอ Admit)`, async () => {
      await gotoVisit(doc!, v);
      const req = await createAdmitRequest(doc!, 'ทดสอบ SBH-4243', { visit: v, auth: dAuth }).catch(async (e: Error) => {
        d.note('Admit Order (Doctor)', `ไม่สำเร็จ — ${e.message.split('\n')[0].slice(0, 160)} → ทำในหน้าต่างหลัก (Super_User)`);
        await gotoVisit(page, v);
        return createAdmitRequest(page, 'ทดสอบ SBH-4243', { visit: v, auth });
      });
      const enc = await fetchEnc(doc!, dAuth, v.en);
      d.note('TC-008 Admit Order', `คำขอ ${req.status} หอ ${req.ward} · ${enc?.patientStatus} / ${enc?.treatmentStage}`);
      expect(enc?.patientStatus, 'ผู้ป่วยต้องเป็นรอเตียง').toBe('bed_waiting');
    });
    await d.soft(`${TC('008')} ขั้น 4 กลับบอร์ด ER โหลดหน้าใหม่ — การ์ดอยู่คอลัมน์รอเตียง ไม่มี tag กำลังตรวจ`, async () => {
      const { s, enc, card } = await afterState(doc!, v, dAuth);
      const rows = [
        row('คอลัมน์', 'ED Boarding (รอเตียง)', s.column, /ED Boarding|รอเตียง/.test(s.column)),
        row('ป้ายเวลา (แบบเดิมของรอเตียง)', 'รอเตียงมาแล้ว …', s.wait || 'ไม่มี', /^รอเตียงมาแล้ว/.test(s.wait)),
        row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'),
        ...apiRows(enc),
        ...stateRows(s),
      ];
      // การ์ดท้ายคอลัมน์: ป้ายเวลาตกขอบจอ / ตารางขวาบังคอลัมน์ ED Boarding → เลื่อนป้ายเข้ากลางจอ ตีกรอบการ์ด + ป้าย · ตารางฝั่งตรงข้ามการ์ด
      if (s.wait) await waitLabel(card).first().evaluate((el) => el.scrollIntoView({ block: "center" })).catch(() => undefined);
      await doc!.waitForTimeout(600);
      const bx = await card.boundingBox();
      const side = bx && bx.x + bx.width / 2 > 960 ? ("left" as const) : ("right" as const);
      await markEvidence(expected(card, `การ์ดผู้ป่วย (คอลัมน์ ${s.column}) · ไม่มี tag กำลังตรวจ`), expected(s.wait ? waitLabel(card).first() : card, s.wait ? `${s.wait} · ไม่มี tag กำลังตรวจ` : `รอเตียงมาแล้ว … · จริง: ไม่มี`));
      await showCompareTable(doc!, `${TC('008')} หลังสั่ง Admit`, ['Expected', 'บนการ์ด'], rows, { side });
      expect(bad(rows)).toEqual([]);
    });
    await startClip(doc, 'after');
    main.finish();
    d.finish();
  });

  test('ผู้ป่วย G ESI 3 — TC-009 กำลังตรวจ → Disposition With Approval ลงนาม → รอจำหน่าย ไม่มี tag', { tag: ['@SBH-4243', '@SBH-4243-G', '@SBH-4343'], annotation: [linear] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const main = makeRunner(page);
    const v = await prepare(page, 'G', 3, main.note, auth);
    doc = await openDoctor(browser, v.hn);
    const d = makeRunner(doc);
    const dAuth = trackAuthorization(doc);
    await openBoard(doc);
    await startClip(doc, 'TC-009');
    const st = { s: 0 };
    await doctorStarts(d, doc, v, '009', '2.1', st);
    await d.soft(`${TC('009')} ขั้น 2.2 บอร์ดการ์ดขึ้น tag กำลังตรวจ`, async () => {
      const { s, card } = await afterState(doc!, v, dAuth);
      await markEvidence(expected(s.tag ? inTreatmentTag(card).first() : card, s.tag ? 'tag "กำลังตรวจ"' : 'tag กำลังตรวจ · จริง: ไม่มี'));
      await snapEvidence(doc!, 'TC-009 กำลังตรวจก่อนจำหน่าย');
      expect(s.tag, 'การ์ดต้องขึ้น tag กำลังตรวจ').toBe(true);
    });
    await d.soft(`${TC('009')} ขั้น 3 เมนู Disposition เลือก With Approval แล้วลงนาม`, async () => {
      await clearEvidenceMarks(doc!).catch(() => undefined);
      await gotoVisit(doc!, v);
      await openCarePanel(doc!, 'Disposition', doc!.getByRole('main').getByText('สรุปการจำหน่าย', { exact: true }));
      await draftDisposition(doc!, 'With Approval', 'ทดสอบ automate SBH-4243');
      await chooseDispositionDiagnosis(doc!).catch(() => undefined);
      const s = await signDisposition(doc!);
      const enc = await fetchEnc(doc!, dAuth, v.en);
      d.note('TC-009 ลงนาม', `${thai(s.completedAt)} · ${enc?.patientStatus} / ${enc?.treatmentStage}`);
      expect(enc?.patientStatus, 'ผู้ป่วยต้องเป็นรอจำหน่าย').toBe('waiting_for_discharge');
    });
    await d.soft(`${TC('009')} ขั้น 4 กลับบอร์ด ER โหลดหน้าใหม่ — การ์ดแสดงรอจำหน่าย ไม่มี tag กำลังตรวจ`, async () => {
      const { s, enc, card } = await afterState(doc!, v, dAuth);
      const rows = [
        row('การ์ดบนบอร์ด', 'แสดง', s.visible ? 'แสดง' : 'ไม่พบ'),
        row('tag รอจำหน่าย (แบบเดิม)', 'มี', s.discharge ? 'มี' : 'ไม่มี'),
        row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'),
        info('แถวเวลารอ', s.wait || 'ไม่มี'),
        ...apiRows(enc),
        ...stateRows(s),
      ];
      if (s.visible) await markEvidence(expected(s.discharge ? dischargeTag(card).first() : card, s.discharge ? 'tag "รอจำหน่าย" · ไม่มี tag กำลังตรวจ' : 'รอจำหน่าย · จริง: ไม่มี tag'));
      await showCompareTable(doc!, `${TC('009')} หลังลงนาม Disposition`, ['Expected', 'บนการ์ด'], rows, { side: 'right' });
      expect(bad(rows)).toEqual([]);
    });
    await startClip(doc, 'after');
    main.finish();
    d.finish();
  });

  // ถ่ายซ้ำแบบอ่านอย่างเดียว (19 พ.ย.): ภาพผลรอบแรก TC-007 ป้าย "รอคัดกรอง …" ตกขอบจอ · TC-008 ตารางเทียบด้านขวาบังคอลัมน์ ED Boarding
  // → เลื่อนป้ายเวลาเข้ากลางจอ + วางตารางฝั่งตรงข้ามการ์ด (หน้าต่าง Doctor · ไม่เขียนข้อมูล สถานะไม่เปลี่ยน)
  for (const c of [
    { key: 'E', tc: '007', col: /^Triage$|คัดกรอง/, colWant: 'Triage (คัดกรอง)', wait: /^รอคัดกรอง/, waitWant: 'รอคัดกรอง …' },
    { key: 'F', tc: '008', col: /ED Boarding|รอเตียง/, colWant: 'ED Boarding (รอเตียง)', wait: /^รอเตียงมาแล้ว/, waitWant: 'รอเตียงมาแล้ว …' },
  ]) {
    test(`ถ่ายซ้ำ ${TC(c.tc)} การ์ดผู้ป่วย ${c.key} บนบอร์ด (อ่านอย่างเดียว)`, { tag: [`@SBH-4243-SHOT-${c.key}`], annotation: [linear] }, async ({ browser }) => {
      const v = loadState()[c.key];
      doc = await openDoctor(browser, v.hn);
      const d = makeRunner(doc);
      const dAuth = trackAuthorization(doc);
      await openBoard(doc);
      await startClip(doc, `TC-${c.tc}-shot`);
      await d.soft(`${TC(c.tc)} ถ่ายซ้ำ การ์ดผู้ป่วย ${c.key} บนบอร์ด`, async () => {
        const { s, enc, card } = await afterState(doc!, v, dAuth);
        const label = waitLabel(card).first();
        await label.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await doc!.waitForTimeout(800);
        const box = await card.boundingBox();
        const rows = [
          row('คอลัมน์', c.colWant, s.column, c.col.test(s.column)),
          row('ป้ายเวลา', c.waitWant, s.wait || 'ไม่มี', c.wait.test(s.wait)),
          row('tag กำลังตรวจ', 'ไม่มี', s.tag ? 'มี' : 'ไม่มี'),
          ...apiRows(enc),
        ];
        await markEvidence(expected(card, `การ์ดผู้ป่วย ${c.key} (คอลัมน์ ${s.column}) · ไม่มี tag กำลังตรวจ`), expected(label, s.wait));
        await showCompareTable(doc!, `${TC(c.tc)} ถ่ายซ้ำ (อ่านอย่างเดียว)`, ['Expected', 'บนการ์ด'], rows, { side: box && box.x + box.width / 2 > 960 ? 'left' : 'right' });
        expect(bad(rows)).toEqual([]);
      });
      await startClip(doc, 'after');
      d.finish();
    });
  }

  // ท้ายงาน (ผู้ใช้เลือก 19 พ.ย. 2026): ปิด Visit ผู้ป่วย AUTO ทุกรายในไฟล์ state ที่การเงิน
  test('ปิด Visit ผู้ป่วย AUTO ของ SBH-4243 ท้ายงาน', { tag: ['@SBH-4243-CLOSE'], annotation: [linear] }, async ({ page }) => {
    const { note } = makeRunner(page);
    const auth = trackAuthorization(page);
    await openBoard(page);
    // ผู้ป่วย F (TC-008) มีคำขอ Admit — ปิด Visit แล้วยังค้างบอร์ดเป็นรอเตียง → ยกเลิกคำขอของ EN นี้เท่านั้นก่อน (ล็อก EN เดียว · กับดัก R155)
    const f = loadState().F;
    if (f) {
      const gql = async (query: string, variables: Record<string, unknown>) =>
        (await (await page.request.post('/cortex-api/graphql', { headers: { authorization: auth() }, data: { query, variables } })).json()) as { data?: Record<string, { id: number; latestStatusCode: string } | null>; errors?: { message: string }[] };
      const r = await gql('query Q($en: String!) { latestPatientAdmitRequest(en: $en) { id latestStatusCode } }', { en: f.en });
      const req = r.data?.latestPatientAdmitRequest;
      if (req?.id && ['requested', 'drafted'].includes(req.latestStatusCode)) {
        const c = await gql('mutation C($id: Int!, $input: CancelPatientAdmitRequestInput!) { cancelPatientAdmitRequest(id: $id, input: $input) { id latestStatusCode } }', { id: req.id, input: { reason: 'ล้างข้อมูลทดสอบ SBH-4243 — ปิด Visit แล้ว (QA Automate)' } });
        note('ยกเลิกคำขอ Admit F', `${f.en} คำขอ ${req.id} → ${c.data?.cancelPatientAdmitRequest?.latestStatusCode ?? c.errors?.[0]?.message}`);
      } else note('ยกเลิกคำขอ Admit F', `${f.en} สถานะคำขอ ${req?.latestStatusCode ?? 'ไม่มี'} — ข้าม`);
    }
    for (const [key, v] of Object.entries(loadState())) {
      const r = await closeVisitAtCashier(page, v.hn, v.vn).then((c) => c.result, (e: Error) => `ไม่สำเร็จ — ${e.message.split('\n')[0]}`);
      note(`ปิด Visit ${key}`, `HN ${v.hn} · ${v.vn} — ${r}`);
    }
    const q = await fetchEnc(page, auth, loadState().A?.en ?? '');
    note('หลังปิด', q ? `A ยังอยู่ ${q.patientStatus}` : 'ตรวจเฉพาะ A — ไม่อยู่ในคิวแล้ว');
  });
});
