import { type Page, type Response } from '@playwright/test';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { addChargeItems, closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../../../helpers/functions/cashier';
import { createAdmissionWithoutBed, createAdmitRequest, nurseSubmitAdmitDraft } from '../../../helpers/functions/er-admit';
import { addTreatmentNote, addVaccine, createAppointment, createPrescriptionEr, orderLabAndImaging, orderMedicine, orderThalassemia, reconcileMed } from '../../../helpers/functions/sbh3932-data';
import { finishLabTask, firstLabTaskId, labList } from '../../../mock-data/station-lab';
import { dispenseOpenRx, openPharmacy, openRx, rxStep } from '../../../mock-data/station-pha';
import { fillVaccine, openVaccineDialog } from '../../../mock-data/station-act';
import { cancelAppt, historyRows, openHistory, thaiDate } from '../../../mock-data/station-apt';
import { ipdDischarge, putToBed } from '../../../helpers/functions/ipd-admit';
import { confirmOpenErVisit, dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { physicianNotePanel, physicianNoteSaveButton, waitPhysicianNoteForm } from '../../../helpers/functions/er-physician-note';
import { fetchLinks, fetchLockStatus, fillLinkDialog, gotoPatientInfo, LINK_TEXT, openLinkDialog, submitLink, undoLink } from '../../../helpers/functions/patient-link';
import { addHighAlertFlag, addSurgicalHistory } from '../../../helpers/functions/sbh3932-data';
import { newTestPatient, type NewPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { COVERAGE_UC, SYSTEM, openErVisitForHn, recordDrugAllergy, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';
import { fillTriageFull, registerUnidentifiedFull, savePhysicianNoteFull, saveTriageFull, TOR_VITALS_NORMAL } from '../../../mock-data/uat-tor';

// SBH-3932 เตรียมผู้ป่วยใหม่บน SBH Prod (ไม่ใช่ TC) — ผู้ใช้สั่ง 30 พ.ย. 2026 "ให้สร้างคนไข้ใหม่แทน…" · แผน test-cases/drafts/SBH-3932_prod-test-plan.md
// A = P1 (มีชื่อ + เลขบัตร · แพ้ paracetamol · ไม่มี U/D) · D = S8 (มีชื่อ + เลขบัตรคนละเลข) · B = S1 (ไม่ระบุตัวตน · ข้อมูลครบสำหรับ TC + U/D)
// **ไม่สั่ง Order · ไม่สร้างใบแจ้งหนี้ · ไม่รับชำระเงิน · มียอดตอนปิด Visit = ยกเลิกแล้วหยุด** (ไฟล์นี้ไม่ import payAllInCash / closeVisitAtCashier)
// รันทีละ tag (เปิดจอ): npm run card:prod -- --headed --grep "@SBH-3932-PROD-PRE( |$)" → -A → -D → -B → (TC-033) → -CLOSE-B · กู้คืน -CLEANUP
// state: .cache/3932/state-sbh-prod.json (จด HN ทันทีที่ได้ · รันซ้ำ = ทำต่อ ไม่สร้างซ้ำ) · key อื่น (P3 P4 P5 S3 S4 S5n S11) = สำเนาให้สเปกหลักใช้

const ROOT = path.join(__dirname, '../../..');
const STATE_FILE = path.join(ROOT, '.cache/3932/state-sbh-prod.json');
const CLOSED_LOG = path.join(ROOT, 'mock-data/closed-visits.md');
type Person = { label: string; name: string; hn: string; vn?: string; en?: string; cid?: string; steps: string[]; data?: Record<string, string[]>; patient?: NewPatient };
type State = Record<string, Person>;
// Retest 15 ธ.ค. 2026: + P2 / S2a (TC-042 · HN รองตัวที่ 2 = S2b ของจริง) · S6 / S7d เป็นผู้ป่วยของตัวเอง
const ALIASES: Record<string, string[]> = { P1: ['P2', 'P3', 'P4', 'P5'], S1: ['S2a', 'S3', 'S4', 'S5n'], S8: ['S11'] };

const readState = (): State => (existsSync(STATE_FILE) ? (JSON.parse(readFileSync(STATE_FILE, 'utf8')) as State) : {});
function saveState(st: State) {
  for (const [key, aliases] of Object.entries(ALIASES)) if (st[key]?.hn) for (const a of aliases) st[a] = { ...st[key], patient: undefined };
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(st, null, 2));
}
/** ทำขั้นที่ยังไม่เคยทำ แล้วจดลง state (รันซ้ำ = ข้ามขั้นที่เสร็จ) */
async function once(st: State, key: string, step: string, body: () => Promise<Record<string, string[]> | void>) {
  if (st[key].steps.includes(step)) return;
  await test.step(`${key} ${step}`, async () => {
    const data = await body();
    if (data) st[key].data = { ...st[key].data, ...data };
    st[key].steps.push(step);
    saveState(st);
    console.log(`  ✓ ${key} ${st[key].hn} ${step}`);
  });
}
const visitOf = (p: Person) => ({ hn: p.hn, vn: p.vn!, en: p.en! }) as ErVisit;

/** ลงทะเบียน + เปิด Visit ER — จดชื่อก่อนส่ง และจด HN ทันทีที่ระบบตอบ (ล้มกลางทางแล้วไม่สร้างรายที่สอง) */
async function createPatient(page: Page, st: State, key: string, label: string, kind: 'named' | 'unidentified') {
  if (st[key]?.vn) return;
  if (st[key]) throw new Error(`${key} เริ่มลงทะเบียนไปแล้ว (${st[key].name} · HN ${st[key].hn || 'ยังไม่รู้'}) แต่ยังไม่มี Visit — ค้นชื่อในระบบก่อน ห้ามสร้างซ้ำ`);
  await gotoErDashboard(page);
  const patient = newTestPatient(label);
  st[key] = { label, name: `${patient.firstName} ${patient.familyName}`, hn: '', cid: kind === 'named' ? patient.citizenId : undefined, steps: ['prod-new'], patient };
  saveState(st);
  const capture = async (res: Response) => {
    if (res.request().method() !== 'POST' || !new URL(res.url()).pathname.endsWith('/cortex-api/patients/er-registration') || !res.ok()) return;
    const hn = ((await res.json().catch(() => ({}))) as { patient?: { data?: { hn?: string } } }).patient?.data?.hn;
    if (hn && !st[key].hn) {
      st[key].hn = hn;
      saveState(st);
      console.log(`  ${key} ได้ HN ${hn}`);
    }
  };
  page.on('response', capture);
  let visit: ErVisit;
  try {
    if (kind === 'named') visit = await registerAndOpenErVisit(page, patient);
    else {
      const { hn, dialog } = await registerUnidentifiedFull(page, patient, '35');
      const opened = await confirmOpenErVisit(page, dialog, COVERAGE_UC);
      visit = { ...opened, hn };
    }
  } finally {
    page.off('response', capture);
  }
  Object.assign(st[key], { hn: visit.hn, vn: visit.vn, en: visit.en });
  saveState(st);
  recordMockPatient(`SBH-3932 Prod ${key}`, kind === 'named' ? patient : { ...patient, citizenId: '-' }, visit, kind === 'named' ? 'ผู้ป่วยมีชื่อ · Visit ER' : 'HN รอง (ไม่ระบุตัวตน) · Visit ER');
  await dismissToast(page, 'สร้าง Visit สำเร็จ');
}

/** ปิด Visit เฉพาะบัญชีที่ไม่มียอด — สร้างใบแจ้งหนี้ได้ / มีหน้าต่างยอดค้าง = ไม่ปิด แล้วหยุดให้ถามผู้ใช้ */
async function closeZeroBalance(page: Page, p: Person) {
  const main = page.getByRole('main');
  await gotoCashierAccount(page, p.hn, p.vn!);
  const close = main.getByRole('button', { name: 'ปิด Visit' });
  const unlock = main.getByRole('button', { name: 'ปลดล็อค' });
  await expect(close.or(unlock).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(5_000);
  if (!(await close.count())) throw new Error(`${p.vn} ถูกปิดไปแล้วโดยไม่ใช่เทสนี้ — ตรวจก่อนทำต่อ`);
  const invoice = main.getByRole('button', { name: 'สร้างใบแจ้งหนี้ทั้งหมด' });
  if (await invoice.isEnabled({ timeout: 5_000 }).catch(() => false)) {
    throw new Error(`${p.vn} มีค่าใช้จ่ายรอสร้างใบแจ้งหนี้ — ไม่ปิด Visit (ถามผู้ใช้ก่อน): ${(await main.innerText()).replace(/\s+/g, ' ').slice(0, 400)}`);
  }
  const closed = waitForApi(page, 'POST', /^\/cortex-api\/accounts\/[^/]+\/close$/, 60_000);
  closed.catch(() => undefined);
  await close.click();
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'ยืนยันการปิด Visit' });
  const asked = await Promise.race([dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false), closed.then(() => false, () => false)]);
  if (asked) {
    const text = (await dialog.innerText()).replace(/\s+/g, ' ').slice(0, 300);
    await dialog.getByRole('button', { name: /ยกเลิก|ย้อนกลับ|Close/ }).first().click();
    throw new Error(`${p.vn} มีหน้าต่างยืนยัน / ยอดค้าง — ยกเลิกแล้ว ไม่ปิด Visit (ถามผู้ใช้ก่อน): ${text}`);
  }
  await expectOk(await closed, `ปิด Visit ${p.vn}`);
  await expect(unlock).toBeVisible({ timeout: 30_000 });
  const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  appendFileSync(CLOSED_LOG, `| ${now} | ${SYSTEM} | ${p.name} | ${p.hn} | ${p.vn} | ${p.en} | ปิดแล้ว (SBH-3932) |\n`);
}

/** ก่อนเขียนข้อมูลทุกเทส: flag ต้องเปิด + จดรุ่นไฟล์แอป */
async function preflight(page: Page): Promise<() => string> {
  const auth = trackAuthorization(page);
  await gotoErDashboard(page);
  await expect.poll(() => { try { return auth().length; } catch { return 0; } }, { timeout: 30_000 }).toBeGreaterThan(0);
  const asset = await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /\/cortex\/assets\/index-/.test(s)) ?? '-');
  const res = await page.request.get('/cortex-api/feature-flags?key=linked_hn_history', { headers: { authorization: auth() } });
  const flag = await res.text();
  console.log(`  ไฟล์แอป ${asset.split('/').pop()} · flag ${res.status()} ${flag.slice(0, 160)}`);
  expect(res.ok(), 'อ่าน flag ต้องสำเร็จ').toBeTruthy();
  expect(flag, 'flag linked_hn_history ต้องเปิด').toMatch(/"enabled"\s*:\s*true/);
  return auth;
}

/**
 * คัดกรอง ESI 3 (120/80) แล้วรอ PATCH …/triage-result ก่อนไปหน้าอื่น (screens/er.md — แอปส่งตามหลังบันทึก ~20 วิ)
 * 30 พ.ย. 2026: รอบแรกไม่ได้รอ → B มี ESI 3 แต่ triagedAt = null และ POST physician-activity ได้ 409 ER_TREATMENT_START_NOT_TRIAGED
 */
async function triageAndWait(page: Page, visit: ErVisit, systolic = '120', diastolic = '80') {
  await gotoVisit(page, visit);
  await fillTriageFull(page, { level: 3, vitals: { ...TOR_VITALS_NORMAL, systolic, diastolic }, escort: /ญาติ|พลเมือง|เจ้าหน้าที่|อื่น|ไม่มี/, underlying: '' });
  const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 180_000);
  zoned.catch(() => undefined);
  await saveTriageFull(page, visit);
  await expectOk(await zoned, `ส่งเข้าโซน (triage-result) ${visit.en}`);
}

/** ยืนยันจาก API ว่าคัดกรองเสร็จจริง (triagedAt มีค่า) + พิมพ์ traumaStatus ไว้เทียบช่องประเภทฉุกเฉิน */
async function expectTriaged(page: Page, authorization: string, en: string) {
  const res = await page.request.get(`/cortex-api/er/encounters/${en}`, { headers: { authorization } });
  expect(res.ok(), 'อ่าน Visit ต้องสำเร็จ').toBeTruthy();
  const text = await res.text();
  const pick = (key: string) => new RegExp(`"${key}"\\s*:\\s*("[^"]*"|null)`).exec(text)?.[1] ?? 'ไม่มีฟิลด์';
  console.log(`  ${en} triagedAt ${pick('triagedAt')} · traumaStatus ${pick('traumaStatus')}`);
  expect(text, 'ต้องคัดกรองเสร็จ (triagedAt มีค่า)').toMatch(/"triagedAt"\s*:\s*"[^"]+"/);
}

/** เปิดหน้า Visit ด้วย URL (ได้แท็บ "คัดกรอง ER") → กดเมนูขวา Overview ครั้งเดียว (เมนู ER Physician Note เปิดแท็บแยก · กดซ้ำ = ฟอร์มอาจโหลดใหม่) */
async function openNoteOverview(page: Page, visit: ErVisit) {
  await gotoVisit(page, visit);
  const overview = page.getByRole('main').getByText('Clinical Information', { exact: true }).first();
  if (await overview.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false)) return;
  await page.waitForTimeout(5_000);
  await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /Overview$/ }).first().click({ force: true });
  await page.mouse.move(900, 600);
  await expect(overview, 'กดเมนูขวา Overview แล้วต้องมีแผง Clinical Information').toBeVisible({ timeout: 60_000 });
}

/** ER Physician Note บน Prod (ตามที่ผ่านใน Retest SBH-4505 1 ธ.ค.): กรอก PE + GA ก่อน → Diagnosis K30 → บันทึก 1 ครั้ง */
const TRIAGE_ILLNESS = 'ปวดท้องใต้ลิ้นปี่ 2 ชั่วโมงก่อนมา คลื่นไส้ ไม่มีไข้ (UAT)';
async function noteWithPe(page: Page, visit: ErVisit): Promise<Record<string, string[]>> {
  const text = { illness: 'AUTO-3932 ปวดท้องใต้ลิ้นปี่ 1 วัน ไม่มีไข้', pe: 'AUTO-3932 PE หน้าท้องนุ่ม กดเจ็บใต้ลิ้นปี่เล็กน้อย', ga: 'AUTO-3932 GA รู้สึกตัวดี', dxNote: 'AUTO-3932 สรุปวินิจฉัย อาหารไม่ย่อย' };
  const panel = physicianNotePanel(page);
  const pe = panel.locator('physical-examination-freetext-general-v1').first();
  const editor = pe.locator('[contenteditable="true"]').first();
  const cells = pe.locator('input:not([type="file"]):not([type="color"]):not([type="checkbox"])');
  await openNoteOverview(page, visit);
  await waitPhysicianNoteForm(page);
  await expect(editor, 'ช่องข้อความ PE ต้องขึ้น').toBeVisible({ timeout: 60_000 });
  await expect(cells.nth(1), 'แถว GA ต้องขึ้น').toBeVisible({ timeout: 30_000 });
  await editor.click();
  await page.keyboard.type(text.pe, { delay: 25 });
  await cells.nth(1).click();
  await cells.nth(1).pressSequentially(text.ga, { delay: 25 });
  await page.keyboard.press('Tab');
  await expect(editor).toContainText(text.pe);
  await page.waitForTimeout(3_000);
  const r = await savePhysicianNoteFull(page, { dx: 'K30', chip: false, illness: text.illness, diagnosisNote: text.dxNote, otherText: '', saveTries: 1 });
  console.log(`  Physician Note บันทึกแล้ว · Diagnosis ${r.dx}`);
  await page.waitForTimeout(5_000);
  // Present illness ใช้ช่องเดียวกับฟอร์มคัดกรอง — คัดกรองเติมไว้แล้ว ฟอร์มแพทย์จึงข้าม ("มีค่าเดิม") → ค่าที่บันทึกจริง = ข้อความของคัดกรอง (Prod 15 ธ.ค. TC-009)
  return { diagnosis: ['K30'], notes: [TRIAGE_ILLNESS, text.pe] };
}

test.describe('SBH-3932 เตรียมผู้ป่วยใหม่ (SBH Prod)', () => {
  test.skip(SYSTEM !== 'sbh-prod', 'เฉพาะ SBH Prod (Dev-X ใช้ SBH-3932-prep.spec.ts)');
  test.describe.configure({ timeout: 1_200_000 });

  test('ช่วง 0: เช็ก flag + รุ่นไฟล์แอป (อ่านอย่างเดียว)', { tag: ['@SBH-3932-PROD-PRE'] }, async ({ page }) => {
    await preflight(page);
    console.log(`  state: ${existsSync(STATE_FILE) ? Object.keys(readState()).join(', ') : 'ยังไม่มี (ยังไม่สร้างผู้ป่วย)'}`);
  });

  test('A (P1) HN หลัก: มีชื่อ · แพ้ paracetamol · ปิด Visit', { tag: ['@SBH-3932-PROD-A'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    await createPatient(page, st, 'P1', 'A3932P', 'named');
    await once(st, 'P1', 'allergy', async () => {
      await gotoVisit(page, visitOf(st.P1));
      // ยังไม่คัดกรอง: แท็บคัดกรองเป็นแท็บ active → กดเมนูแล้วต้องเลือกแท็บ "Create allergy history"
      await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: 'บันทึกการแพ้' }).click({ force: true });
      await page.getByRole('main').getByText('Create allergy history', { exact: true }).first().click({ timeout: 30_000 });
      await page.mouse.move(600, 600);
      console.log(`  แพ้ยา ${await recordDrugAllergy(page, 'paracetamol')}`);
    });
    await once(st, 'P1', 'closed', () => closeZeroBalance(page, st.P1));
  });

  test('D (S8): มีชื่อ · เลขบัตรไม่ตรงกับ A · ปิด Visit', { tag: ['@SBH-3932-PROD-D'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.P1?.steps ?? [], 'ต้องสร้าง A และปิด Visit ก่อน').toContain('closed');
    await createPatient(page, st, 'S8', 'D3932P', 'named');
    expect(st.S8.cid, 'เลขบัตร A / D ต้องไม่ตรงกัน').not.toBe(st.P1.cid);
    await once(st, 'S8', 'closed', () => closeZeroBalance(page, st.S8));
  });

  test('B (S1) HN รอง: ไม่ระบุตัวตน · คัดกรอง · Physician Note · แพ้ยา · Flag · ประวัติผ่าตัด + U/D (Visit ยังเปิด)', { tag: ['@SBH-3932-PROD-B'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.P1?.steps ?? [], 'Visit ของ A ต้องเก่ากว่า B').toContain('closed');
    await createPatient(page, st, 'S1', 'B3932P', 'unidentified');
    const visit = visitOf(st.S1);
    await once(st, 'S1', 'triage', async () => {
      await triageAndWait(page, visit);
      return { vitals: ['120/80'] };
    });
    // 30 พ.ย. 2026: ไฟล์ /emr-form-artifacts/er-physical-examination-system-v1.js 404 + ปุ่มบันทึก ER Physician Note disabled (SBH-4505 · ยืนยันซ้ำกับ D2)
    // → ข้ามขั้นนี้ (TC-005 / 009 ตรวจไม่ได้ · TC-045 ตรวจบางส่วน) · SBH-4505 แก้แล้วใส่ SBH3932_DX=1
    if (process.env.SBH3932_DX) await once(st, 'S1', 'dx', async () => {
      // เปิดหน้าด้วย URL ได้แท็บ "คัดกรอง ER" → กดเมนูขวา Overview (มีแผง Clinical Information > ER Physician Note)
      // Prod 30 พ.ย. 2026 (index-DXnWbH6h.js): เมนู ER Physician Note เปิดแท็บแยก ไม่ใช่ Overview · กดครั้งเดียวแล้วรอ (กดซ้ำ = ฟอร์มอาจโหลดใหม่)
      await openNoteOverview(page, visit);
      const r = await savePhysicianNoteFull(page, { dx: 'K30', chip: false, illness: 'AUTO-3932 ปวดท้องใต้ลิ้นปี่ 1 วัน ไม่มีไข้', otherText: '' });
      console.log(`  Diagnosis ${r.dx}`);
      return { diagnosis: ['K30'], notes: ['AUTO-3932 ปวดท้องใต้ลิ้นปี่'] };
    });
    for (const drug of ['lincomycin', 'paracetamol']) {
      await once(st, 'S1', `allergy-${drug}`, async () => {
        await gotoVisit(page, visit);
        console.log(`  แพ้ยา ${await recordDrugAllergy(page, drug)}`);
        return { allergy: ['lincomycin'] };
      });
    }
    await once(st, 'S1', 'flag', async () => {
      const flag = await addHighAlertFlag(page, visit, { detail: 'AUTO-3932 High Alert' });
      console.log(`  Flag ${flag.category} · ${flag.detail} · ${flag.priority}`);
      return { highAlert: ['AUTO-3932 High Alert'] };
    });
    await once(st, 'S1', 'history-ud', async () => {
      const h = await addSurgicalHistory(page, visit, { note: 'AUTO-3932 ประวัติผ่าตัด', underlying: 'I10' });
      console.log(`  ประวัติผ่าตัด ${h.surgery.name} · U/D ${h.underlyingDisease}`);
      return { medicalHistory: [h.surgery.name], underlying: [h.underlyingDisease ?? 'I10'] };
    });
  });

  // Retest 15 ธ.ค. 2026 (R292 "ครบทุกใบจริงๆ"): B ได้ข้อมูลครบข้อ G บน Prod — สั่งจริง (ยา / Lab / Imaging / ธาลัสซีเมีย / หัตถการ) + ลงผล Lab + ใบยา
  // รหัสค้นยืนยันบน Prod 15 ธ.ค. (graphql SearchOrderItems): ASPIRIN MED0000489 · CBC H001 · CHEST IMG0000012 · Hb Typing H021 · ทำแผล ACT0004950 (ECG ACT0005224 ไม่มีหน่วยปลายทางบน Prod)
  // Patho: Prod ไม่มีหมวดสั่ง (SBH-1638) → ไม่สั่ง (TC-022 ตรวจไม่ได้ · TC-021 Canceled) · ขั้นล้ม = จดแล้วทำขั้นถัดไป · ขั้นที่ส่งคำสั่งจด `<ขั้น>-started` ก่อนกด (รันซ้ำไม่สั่งซ้ำ)
  test('B (S1) ข้อมูลครบข้อ G: Physician Note · วัคซีน · Reconcile · นัด · ยา · Lab + ผล · Imaging · ธาลัสซีเมีย · หัตถการ · ใบยา (Visit ยังเปิด)', { tag: ['@SBH-3932-PROD-B2'] }, async ({ page }) => {
    test.setTimeout(3_600_000);
    const auth = await preflight(page);
    const st = readState();
    expect(st.S1?.steps ?? [], 'ต้องเตรียม B ส่วนแรก (-B) ก่อน').toContain('history-ud');
    expect(st.S1.steps, 'Visit ของ B ต้องยังเปิด').not.toContain('closed');
    const visit = visitOf(st.S1);
    const failed: string[] = [];
    const stage = async (step: string, body: () => Promise<Record<string, string[]> | void>, opts: { needs?: string[]; guard?: boolean } = {}) => {
      if (st.S1.steps.includes(step)) return;
      const missing = (opts.needs ?? []).filter((n) => !st.S1.steps.includes(n));
      if (missing.length) return void failed.push(`${step}: รอ ${missing.join(', ')}`);
      if (opts.guard && st.S1.steps.includes(`${step}-started`)) return void failed.push(`${step}: เคยเริ่มส่งแล้ว ไม่รู้ผล — ตรวจในระบบก่อน ห้ามส่งซ้ำ`);
      try {
        await once(st, 'S1', step, async () => {
          if (opts.guard) {
            st.S1.steps.push(`${step}-started`);
            saveState(st);
          }
          return body();
        });
      } catch (e) {
        const message = String((e as Error).message ?? e).replace(/\[[0-9;]*m/g, '').split('\n')[0].slice(0, 300);
        console.log(`  ✗ ${step}: ${message}`);
        failed.push(`${step}: ${message}`);
        await page.screenshot({ path: path.join(ROOT, `.cache/3932/prod-b2-error-${step}.png`) }).catch(() => undefined);
      }
    };
    await expectTriaged(page, auth(), visit.en);
    await stage('note', async () => noteWithPe(page, visit), { guard: true });
    await stage('vaccine', async () => {
      // Prod 15 ธ.ค. 2026: ชื่อวัคซีนพิมพ์เอง · ตำแหน่งที่ฉีด / วิธีฉีด ไม่มีตัวเลือก → ใช้ตัวกรอกของหมวด ACT (Station-OPD ACT-003 บันทึกผ่านบน Prod)
      await gotoVisit(page, visit);
      const dialog = await openVaccineDialog(page);
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());
      await fillVaccine(page, dialog, `${Number(today.slice(0, 4)) + 543}/${today.slice(5, 7)}/${today.slice(8)}`);
      const name = 'Influenza AUTO-3932';
      await dialog.locator('#vaccineName').fill(name);
      await dialog.locator('#note').fill('AUTO-3932 วัคซีน');
      const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/patients\/\d+\/vaccines/.test(r.url()), { timeout: 60_000 });
      await dialog.getByRole('button', { name: /^บันทึก$/ }).click();
      const saved = await res;
      expect(saved.status(), `บันทึกวัคซีน ${saved.status()} ${(await saved.text().catch(() => '')).slice(0, 200)}`).toBeLessThan(300);
      console.log(`  วัคซีน ${name} · ${today}`);
      return { vaccine: [name] };
    }, { guard: true });
    await stage('reconcile', async () => {
      // Prod 15 ธ.ค.: TMT ค้น "aspirin 81" ไม่เจอ → ลองหลายคำ (ล้มก่อนกดยืนยัน = ไม่มีอะไรบันทึก)
      let r: Awaited<ReturnType<typeof reconcileMed>> | undefined;
      for (const drugSearch of ['aspirin', 'ASPENT', 'amlodipine', 'AMLOPINE']) {
        r = await reconcileMed(page, visit, { drugSearch, remark: 'AUTO-3932 Reconcile' }).catch((e: Error) => {
          if (!/ใน TMT ต้องเจอ/.test(e.message)) throw e;
          console.log(`    Reconcile ค้น "${drugSearch}" ไม่เจอ`);
          return undefined;
        });
        if (r) break;
      }
      if (!r) throw new Error('Reconcile: ค้นยาใน TMT ไม่เจอทุกคำ');
      console.log(`  Reconcile ${r.drug}`);
      return { reconcile: [r.drug.split(/\s+/)[0]] };
    }, { guard: true });
    await stage('appointment', async () => {
      const a = await createAppointment(page, visit, { note: 'AUTO-3932 นัดติดตามอาการ' });
      console.log(`  นัด ${a.appointmentId} · ${a.date} ${a.slot} · ${a.clinic}`);
      return { appointment: ['AUTO-3932 นัดติดตามอาการ'] };
    }, { guard: true });
    await stage('medication', async () => {
      const m = await orderMedicine(page, visit, 'MED0000489');
      console.log(`  ยา ${m.row}`);
      return { medication: ['ASPIRIN'], drugProfile: ['ASPIRIN'] };
    }, { guard: true, needs: ['note'] });
    await stage('lab-imaging', async () => {
      const o = await orderLabAndImaging(page, visit, ['H001', 'IMG0000012']);
      console.log(`  Lab / Imaging ${o.items.map((i) => `${i.code} ${i.label}`).join(' · ')} · Specimen ${JSON.stringify(o.specimens).slice(0, 200)}`);
      return { lab: ['Complete blood count'], imaging: ['CHEST'] };
    }, { guard: true, needs: ['note'] });
    // Prod 15 ธ.ค. 2026: schema graphql ไม่มีฟิลด์ Lab.isThalassemia (สั่งธาลัสซีเมียไม่ได้ · H021 ไม่ใช่ธาลัส) · API ประวัติธาลัสตอบ items ว่าง → ไม่สั่ง (TC ข้อธาลัสตรวจไม่ได้)
    if (process.env.SBH3932_THAL) await stage('thalassemia', async () => {
      const t = await orderThalassemia(page, visit, { code: process.env.SBH3932_THAL, note: 'AUTO-3932 Thalassemia' });
      console.log(`  ธาลัสซีเมีย ${t.code} ${t.name} · ${JSON.stringify(t.history).slice(0, 200)}`);
      return { thalassemia: [t.code] };
    }, { guard: true, needs: ['note'] });
    await stage('procedure', async () => {
      const t = await addTreatmentNote(page, visit, { code: 'ACT0004950', room: 'ห้องทำแผล (mock)', note: 'AUTO-3932 ทำแผลแห้ง', urgency: /^(Routine|ปกติ|Urgent|Stat)/i, ...(st.S1.steps.includes('procedure-ordered') ? { ordered: 'การทำแผล' } : {}) });
      console.log(`  หัตถการ ${t.procedure} · ${t.room} · ${t.performedAt}`);
      return { procedure: [t.procedure.split(/\s+/)[0]] };
    }, { needs: ['note'] }); // 15 ธ.ค.: รอบแรกสั่งแล้ว (procedure-ordered) ค้างหน้าเลือกห้อง → ทำต่อโดยไม่สั่งซ้ำ
    // Prod 15 ธ.ค. 2026: เช็คอินงาน Lab แล้วขึ้น "LIS: INTERNAL_ERROR" ปุ่ม เก็บแล้ว กดไม่ได้ → ลงผล Lab ไม่ได้ (ใส่ SBH3932_LABRESULT=1 เมื่อ LIS กลับมา)
    if (process.env.SBH3932_LABRESULT) await stage('lab-result', async () => {
      await labList(page, visit.hn);
      const id = await firstLabTaskId(page);
      if (!id) throw new Error(`ไม่พบงาน Lab ของ HN ${visit.hn} ในแท็บ รอเช็คอิน`);
      const r = await finishLabTask(page, visit.hn, id, {});
      console.log(`  งาน Lab ${id}: ${r}`);
      const sp = await page.request.get(`/cortex-api/lab-tasks/specimen-containers?hn=${visit.hn}&status=collected`, { headers: { authorization: auth() } });
      console.log(`  Specimen ที่เก็บแล้ว ${sp.status()} ${(await sp.text()).slice(0, 400)}`);
      return { labTask: [String(id)] };
    }, { guard: true, needs: ['lab-imaging'] });
    await stage('prescription', async () => {
      const rx = await createPrescriptionEr(page, visit.hn, 'ห้องยาชั้น 1');
      console.log(`  ใบยา ${rx.prescriptionId} · ${rx.room} ช่อง ${rx.counter}`);
      return { prescriptionId: [rx.prescriptionId] };
    }, { guard: true, needs: ['medication'] });
    console.log(`\n===== B ${visit.hn} เสร็จ: ${st.S1.steps.join(', ')}${failed.length ? `\n===== ค้าง:\n  ${failed.join('\n  ')}` : ''}`);
    expect(failed, 'ขั้นที่ยังไม่สำเร็จ').toEqual([]);
  });

  // ปิด Visit ของ B หลัง TC-033: มียอด = ชำระเงินสด ≤ 500 บาท (R292) → จ่ายยาที่ห้องยาชั้น 1 → ปิด Visit
  test('ปิด Visit ของ B (หลัง TC-033)', { tag: ['@SBH-3932-PROD-CLOSE-B'] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const auth = await preflight(page);
    const st = readState();
    expect(st.S1?.steps ?? [], 'ต้องเตรียม B ครบก่อน').toContain('history-ud');
    expect((await fetchLinks(page, auth(), st.S1.hn)).role, 'B ต้องยังไม่เชื่อมโยง').toBe('NONE');
    const p = st.S1;
    await once(st, 'S1', 'paid', async () => {
      await gotoCashierAccount(page, p.hn, p.vn!);
      await page.waitForTimeout(5_000);
      const invoiceAll = page.getByRole('main').getByRole('button', { name: 'สร้างใบแจ้งหนี้ทั้งหมด' });
      if (!(await invoiceAll.isEnabled().catch(() => false))) return console.log('  B ไม่มีรายการรอสร้างใบแจ้งหนี้');
      const paid = await payAllInCash(page, { maxAmount: 500 });
      console.log(`  B ชำระเงินสด ${paid.amount} บาท · ใบเสร็จ ${paid.receiptId}`);
      return { paid: [String(paid.amount)] };
    });
    const rx = p.data?.prescriptionId?.[0];
    if (rx) await once(st, 'S1', 'dispensed', async () => {
      await openPharmacy(page);
      await openRx(page, p.hn, rx, 'ใบยารอจัด');
      console.log(`  จัดยา ${await rxStep(page, rx, 'จัดยาแล้ว', 'pack')}`);
      await openRx(page, p.hn, rx, 'ใบยาจัดแล้ว');
      console.log(`  ยืนยันรอจ่าย ${await rxStep(page, rx, 'ยืนยันรอจ่าย', 'verify')}`);
      await openRx(page, p.hn, rx, 'ใบรอจ่าย');
      const d = await dispenseOpenRx(page, rx);
      console.log(`  จ่ายยา ${d.status} · ${d.review}`);
      expect(d.status, 'จ่ายยาต้องสำเร็จ').toBeLessThan(300);
    });
    await once(st, 'S1', 'closed', async () => {
      const r = await closeVisitAtCashier(page, p.hn, p.vn!);
      console.log(`  B ปิด Visit: ${r.result}${r.outstanding ? ` (คงเหลือ ${r.outstanding})` : ''}`);
      expect(r.outstanding ?? '0', 'ปิด Visit ของ B ต้องไม่มียอดค้าง').toMatch(/^0(\.0+)?$/);
      const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
      appendFileSync(CLOSED_LOG, `| ${now} | ${SYSTEM} | ${p.name} | ${p.hn} | ${p.vn} | ${p.en} | ปิดแล้ว (SBH-3932 Retest 15 ธ.ค. · ชำระ ${p.data?.paid?.[0] ?? 0} บาท) |\n`);
    });
  });

  // S2 (key S2b) = HN รองตัวที่ 2 ของ A (TC-042 · S2a = B) — ไม่ระบุตัวตน · คัดกรอง · ปิด Visit (ไม่มียอด)
  test('S2 (S2b) HN รองตัวที่ 2: ไม่ระบุตัวตน · คัดกรอง · ปิด Visit', { tag: ['@SBH-3932-PROD-S2'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect(st.P1?.steps ?? [], 'ต้องสร้าง A ก่อน').toContain('closed');
    await createPatient(page, st, 'S2b', 'S23932P', 'unidentified');
    await once(st, 'S2b', 'triage', async () => {
      await triageAndWait(page, visitOf(st.S2b), '122', '78');
      await expectTriaged(page, auth(), st.S2b.en!);
      return { vitals: ['122/78'] };
    });
    await once(st, 'S2b', 'closed', () => closeZeroBalance(page, st.S2b));
  });

  // S6 = TC-034 HN รองมี Admission ที่ยังไม่จำหน่าย (ไม่ลงเตียง) — ท้ายงานยกเลิก / จำหน่าย Admission นี้อย่างเดียว (R292 เก็บกวาด)
  test('S6 TC-034: ไม่ระบุตัวตน · คัดกรอง · คำขอ Admit → AN (ไม่ลงเตียง)', { tag: ['@SBH-3932-PROD-S6'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    await createPatient(page, st, 'S6', 'S63932P', 'unidentified');
    const visit = visitOf(st.S6);
    await once(st, 'S6', 'triage', async () => {
      await triageAndWait(page, visit, '124', '76');
      await expectTriaged(page, auth(), visit.en);
    });
    if (st.S6.steps.includes('admit-started') && !st.S6.steps.includes('admit')) throw new Error('เคยเริ่ม Admit แล้ว ไม่รู้ผล — ตรวจ Admission Management ก่อน ห้ามทำซ้ำ');
    await once(st, 'S6', 'admit-started', async () => undefined);
    await once(st, 'S6', 'admit', async () => {
      await gotoVisit(page, visit);
      const req = await createAdmitRequest(page, 'AUTO-3932 ปวดท้อง', { visit, auth });
      console.log(`  S6 คำขอ Admit ${JSON.stringify(req).slice(0, 200)}`);
      if (/drafted/i.test(JSON.stringify(req))) await nurseSubmitAdmitDraft(page, visit, auth);
      await gotoVisit(page, visit);
      const an = await createAdmissionWithoutBed(page);
      console.log(`  S6 AN ${an}`);
      return { an: [String(an)] };
    });
  });

  // S7d = TC-035 บัญชีปิดแบบค้างชำระ + ปลดล็อค (ผู้ใช้ 15 ธ.ค. "ทำปกติได้เลยไม่ต้องทำยอดเล็กก็ได้" · ยอดค้างปล่อยไว้)
  test('S7d TC-035: ไม่ระบุตัวตน · เพิ่มค่าใช้จ่าย → ใบแจ้งหนี้ไม่ชำระ → ปิด Visit ค้างชำระ → ปลดล็อค', { tag: ['@SBH-3932-PROD-S7'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    await createPatient(page, st, 'S7d', 'S73932P', 'unidentified');
    const p = st.S7d;
    // Prod 15 ธ.ค. 2026: หน้าต่าง "เพิ่มรายการ" ของการเงินค้นรายการไม่ได้ (graphql SearchProducts error "failed to count products")
    // → สร้างค่าใช้จ่ายด้วยการสั่ง Imaging CHEST (IMG0000012) จาก ER (One Day Order ใช้ SearchOrderItems ซึ่งยังใช้ได้ · B ค้างจ่าย 100 บาทจากรายการนี้)
    await once(st, 'S7d', 'triage', async () => {
      await triageAndWait(page, visitOf(p), '118', '76');
      return { vitals: ['118/76'] };
    });
    await once(st, 'S7d', 'note', async () => noteWithPe(page, visitOf(p)));
    if (p.steps.includes('order-started') && !p.steps.includes('order')) throw new Error('เคยเริ่มสั่ง Imaging แล้ว ไม่รู้ผล — ตรวจ Order Summary ก่อน ห้ามสั่งซ้ำ');
    await once(st, 'S7d', 'order-started', async () => undefined);
    await once(st, 'S7d', 'order', async () => {
      const o = await orderLabAndImaging(page, visitOf(p), ['IMG0000012']);
      console.log(`  S7d สั่ง ${o.items.map((i) => `${i.code} ${i.label}`).join(' · ')}`);
      return { imaging: ['CHEST'] };
    });
    if (p.steps.includes('debt-started') && !p.steps.includes('debt')) throw new Error('เคยเริ่มสร้างใบแจ้งหนี้แล้ว ไม่รู้ผล — ตรวจหน้าบัญชีก่อน');
    await once(st, 'S7d', 'debt-started', async () => undefined);
    await once(st, 'S7d', 'debt', async () => {
      await gotoCashierAccount(page, p.hn, p.vn!);
      await page.waitForTimeout(3_000);
      const invoiced = waitForApi(page, 'POST', '/cortex-api/patient-invoices', 60_000);
      await page.getByRole('button', { name: /สร้างใบแจ้งหนี้ทั้งหมด/ }).click();
      const confirm = page.getByRole('dialog', { name: /ยืนยันการสร้างใบแจ้งหนี้/ });
      await expect(confirm).toBeVisible();
      await confirm.getByRole('button', { name: 'ยืนยัน' }).click();
      await expectOk(await invoiced, 'สร้างใบแจ้งหนี้ (ไม่ชำระ)');
      const pay = page.getByRole('dialog', { name: /^ชำระเงิน/ });
      const asked = await pay.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
      if (!asked) throw new Error('สร้างใบแจ้งหนี้แล้วไม่มีหน้าต่างชำระเงิน = ยอดที่ต้องชำระ 0 (สิทธิรับทั้งหมด) — ไม่มียอดค้าง ถามผู้ใช้ก่อนเพิ่มรายการอื่น');
      const due = (await pay.innerText()).match(/จำนวนเงินที่ต้องชำระ\s*([\d,.]+)/)?.[1] ?? '-';
      await pay.getByRole('button', { name: 'Close' }).or(pay.locator('.ant-modal-close')).first().click();
      await expect(pay).toBeHidden({ timeout: 15_000 });
      console.log(`  S7d ใบแจ้งหนี้ไม่ชำระ ยอด ${due} บาท`);
      return { debt: [due] };
    });
    await once(st, 'S7d', 'closed', async () => {
      const r = await closeVisitAtCashier(page, p.hn, p.vn!);
      console.log(`  S7d ปิด Visit: ${r.result} (คงเหลือ ${r.outstanding ?? '-'})`);
      expect(r.outstanding, 'ปิด Visit ต้องแจ้งยอดค้างชำระ').toBeTruthy();
      const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
      appendFileSync(CLOSED_LOG, `| ${now} | ${SYSTEM} | ${p.name} | ${p.hn} | ${p.vn} | ${p.en} | ปิดแบบค้างชำระ ${r.outstanding} บาท + ปลดล็อค (SBH-3932 TC-035) |\n`);
    });
    await once(st, 'S7d', 'unlock', async () => {
      await gotoCashierAccount(page, p.hn, p.vn!);
      const unlock = page.getByRole('main').getByRole('button', { name: 'ปลดล็อค' });
      const lockAgain = page.getByRole('main').getByRole('button', { name: /^(lock )?ล็อค$/ });
      await expect(unlock.or(lockAgain).first()).toBeVisible({ timeout: 60_000 });
      if (await unlock.isVisible()) {
        await unlock.click();
        const dlg = page.locator('.ant-modal:visible');
        if (await dlg.first().isVisible({ timeout: 5_000 }).catch(() => false)) {
          console.log(`  S7d หน้าต่างปลดล็อค: ${(await dlg.first().innerText()).replace(/\s+/g, ' ').slice(0, 200)}`);
          await dlg.first().getByRole('button', { name: /ปลดล็อค|ยืนยัน|ตกลง/ }).last().click();
        }
      }
      await expect(lockAgain.first()).toBeVisible({ timeout: 30_000 });
      console.log('  S7d ปลดล็อคบัญชีแล้ว (มีปุ่ม ล็อค)');
    });
  });

  // ผู้ใช้สั่ง 30 พ.ย. 2026 "เรื่องบันทึก ER Physician Note ไม่ได้ลองดูอีกที" → Visit ใหม่ของ D (เทสสร้างเอง · ไม่เชื่อมโยง) ไม่สร้าง HN เพิ่ม
  test('Note 1: เปิด Visit ER ใหม่ให้ D + คัดกรองให้ครบ', { tag: ['@SBH-3932-PN-OPEN'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect(st.S8?.steps ?? [], 'D ต้องเป็นผู้ป่วยที่เทสสร้าง และ Visit เดิมปิดแล้ว').toEqual(expect.arrayContaining(['prod-new', 'closed']));
    expect((await fetchLinks(page, auth(), st.S8.hn)).role, 'D ต้องไม่ได้เชื่อมโยง').toBe('NONE');
    if (st.D2 && !st.D2.vn) throw new Error('เคยเริ่มเปิด Visit ให้ D แล้ว (ไม่รู้ผล) — ตรวจ Visit ของ D ก่อน ห้ามเปิดซ้ำ');
    if (!st.D2) {
      st.D2 = { label: 'D Visit 2 (ER Physician Note)', name: st.S8.name, hn: st.S8.hn, steps: ['prod-new'] };
      saveState(st);
      const opened = await openErVisitForHn(page, st.S8.hn);
      expect(opened.hn, 'Visit ใหม่ต้องเป็นของ D').toBe(st.S8.hn);
      Object.assign(st.D2, { vn: opened.vn, en: opened.en });
      saveState(st);
      console.log(`  D2 เปิด Visit ${opened.vn} / ${opened.en} ให้ HN ${opened.hn}`);
    }
    const visit = visitOf(st.D2);
    if (!st.D2.steps.includes('triage') && st.D2.steps.includes('triage-started')) throw new Error('เคยเริ่มคัดกรอง D แล้ว (ไม่รู้ผล) — ตรวจก่อน ห้ามบันทึกซ้ำ');
    await once(st, 'D2', 'triage-started', async () => undefined);
    await once(st, 'D2', 'triage', async () => {
      await triageAndWait(page, visit);
    });
    const res = await page.request.get(`/cortex-api/er/encounters/${visit.en}`, { headers: { authorization: auth() } });
    expect(res.ok(), 'อ่าน Visit ต้องสำเร็จ').toBeTruthy();
    const text = await res.text();
    console.log(`  triagedAt: ${/"triagedAt"\s*:\s*("[^"]*"|null)/.exec(text)?.[1] ?? 'ไม่มีฟิลด์'}`);
    expect(text, 'ต้องคัดกรองเสร็จ (triagedAt มีค่า)').toMatch(/"triagedAt"\s*:\s*"[^"]+"/);
  });

  // ดูปุ่มบันทึกก่อนกรอก 3 นาที → มีส่วนที่โหลดไม่ขึ้น = กด "ดาวน์โหลดอีกครั้ง" 1 ครั้ง → กรอก + บันทึก (ไม่สั่ง Order)
  test('Note 2: ตรวจปุ่มบันทึก ER Physician Note แล้วบันทึก', { tag: ['@SBH-3932-PN-SAVE'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.D2?.steps ?? [], 'ต้องเปิด Visit + คัดกรอง D ครบก่อน').toContain('triage');
    expect(st.D2.steps, 'Note ของ Visit นี้ยังไม่เคยบันทึก').not.toContain('note');
    const visit = visitOf(st.D2);
    const dir = path.join(ROOT, 'clips/SBH-3932 Prod 2026-11-30 Note-retest');
    mkdirSync(dir, { recursive: true });
    const log: string[] = [];
    const t0 = Date.now();
    const say = (text: string) => {
      const line = `[${String(Math.round((Date.now() - t0) / 1000)).padStart(3)} วิ] ${text}`;
      log.push(line);
      console.log(`  ${line}`);
      writeFileSync(path.join(dir, 'log.txt'), log.join('\n'));
    };
    page.on('response', async (res) => {
      const p = new URL(res.url()).pathname;
      const method = res.request().method();
      const form = /emr-form-artifacts/.test(p) && res.status() !== 200;
      const write = method !== 'GET' && /clinical-form-groups|physician-activity|treatment-complete/.test(p);
      if (!form && !write) return;
      const body = res.status() >= 400 && write ? (await res.text().catch(() => '')).replace(/\d{13}/g, '(เลข)').slice(0, 300) : '';
      say(`${method} ${p.replace('/cortex-api/', '')} → ${res.status()} ${body}`);
    });
    const panel = physicianNotePanel(page);
    const save = physicianNoteSaveButton(page);
    const failed = panel.getByText('ไม่สามารถแสดงฟอร์มได้', { exact: false });
    const status = async () =>
      `ปุ่มบันทึก ${(await save.count()) ? ((await save.isEnabled().catch(() => false)) ? 'กดได้' : 'กดไม่ได้') : 'ยังไม่มี'} · ส่วนที่โหลดไม่ขึ้น ${await failed.count()} · แถบ "กำลังรอการเชื่อมต่อ" ${await page.getByText(/กำลังรอการเชื่อมต่อตัวกรอกข้อมูล/).filter({ visible: true }).count()}`;
    const watch = async (seconds: number, label: string) => {
      let last = '';
      const end = Date.now() + seconds * 1000;
      while (Date.now() < end) {
        const now = await status();
        if (now !== last) say(`${label}: ${now}`);
        last = now;
        await page.waitForTimeout(5_000);
      }
      say(`${label} ครบ ${seconds} วิ: ${last}`);
    };

    await openNoteOverview(page, visit);
    await waitPhysicianNoteForm(page);
    await watch(180, 'ก่อนกรอก');
    await page.screenshot({ path: path.join(dir, '1-before.png') });
    if (await failed.count()) {
      await failed.first().scrollIntoViewIfNeeded();
      const around = await failed.first().evaluate((el) => {
        let node: Element | null = el;
        for (let i = 0; node && i < 8 && (node.textContent ?? '').length < 70; i++) node = node.parentElement;
        return (node?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 160);
      });
      say(`ส่วนที่โหลดไม่ขึ้นอยู่ใกล้ข้อความ: ${around}`);
      await page.screenshot({ path: path.join(dir, '2-failed-section.png') });
      await panel.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ }).first().click();
      say('กด ดาวน์โหลดอีกครั้ง 1 ครั้ง');
      await watch(60, 'หลังกดดาวน์โหลดอีกครั้ง');
      await page.screenshot({ path: path.join(dir, '3-after-retry.png') });
    }
    try {
      const r = await savePhysicianNoteFull(page, { dx: 'K30', chip: false, illness: 'AUTO-3932 ปวดท้องใต้ลิ้นปี่ 1 วัน ไม่มีไข้', otherText: '' });
      say(`บันทึกสำเร็จ · Diagnosis ${r.dx} · กรอก: ${r.filled.join(' | ')} · ข้าม: ${r.skipped.join(' | ') || '-'}`);
      st.D2.steps.push('note');
      saveState(st);
    } catch (error) {
      say(`บันทึกไม่สำเร็จ: ${(error as Error).message.split('\n')[0]} · ${await status()}`);
      throw error;
    } finally {
      await page.screenshot({ path: path.join(dir, '4-end.png') }).catch(() => undefined);
    }
    await page.waitForTimeout(10_000);
    await page.screenshot({ path: path.join(dir, '5-saved.png') });
  });

  // เปิดดูอย่างเดียวด้วยบัญชีแพทย์ (ไม่กรอก ไม่กดบันทึก) — ปุ่มบันทึกเป็นแบบเดียวกับ User1 ไหม
  test.describe('บัญชีแพทย์', () => {
    test.use({ storageState: authFile('Doctor') });
    test('Note 2b: ดูปุ่มบันทึก ER Physician Note (Doctor · ไม่กรอก)', { tag: ['@SBH-3932-PN-DOCTOR'] }, async ({ page }) => {
      const st = readState();
      expect(st.D2?.steps ?? [], 'ต้องเปิด Visit + คัดกรอง D แล้ว และยังไม่ปิด').toContain('triage');
      expect(st.D2.steps).not.toContain('closed');
      const dir = path.join(ROOT, 'clips/SBH-3932 Prod 2026-11-30 Note-retest');
      page.on('response', (res) => {
        const p = new URL(res.url()).pathname;
        const method = res.request().method();
        if ((/emr-form-artifacts/.test(p) && res.status() !== 200) || (method !== 'GET' && /clinical-form-groups|physician-activity|\/drafts/.test(p))) {
          console.log(`  ${method} ${p.replace('/cortex-api/', '')} → ${res.status()}`);
        }
      });
      await openNoteOverview(page, visitOf(st.D2));
      await waitPhysicianNoteForm(page);
      const save = physicianNoteSaveButton(page);
      const failed = physicianNotePanel(page).getByText('ไม่สามารถแสดงฟอร์มได้', { exact: false });
      for (let i = 0; i <= 9; i++) {
        if (i % 3 === 0) console.log(`  Doctor ${i * 10} วิ: ปุ่มบันทึก ${(await save.count()) ? ((await save.isEnabled()) ? 'กดได้' : 'กดไม่ได้') : 'ไม่มีปุ่ม'} · ส่วนที่โหลดไม่ขึ้น ${await failed.count()}`);
        if (i < 9) await page.waitForTimeout(10_000);
      }
      if (await failed.count()) await failed.first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(dir, '6-doctor-view.png') });
    });
  });

  test('Note 3: ปิด Visit ใหม่ของ D', { tag: ['@SBH-3932-PN-CLOSE'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.D2?.vn, 'ต้องมี Visit ใหม่ของ D').toBeTruthy();
    await once(st, 'D2', 'closed', () => closeZeroBalance(page, st.D2));
  });

  // ผู้ใช้สั่ง 30 พ.ย. 2026 "เพิ่ม CDSS ด้วยเหมือจะมีปัญหา" → ต้องมี Visit เปิดที่ HN หลัก A เพื่อเลือกยาดูการแจ้งเตือน (ไม่สั่งยา) · key A2 = Visit ใหม่ของ A
  test('เปิด Visit ER ใหม่ให้ A (ใช้เช็ก CDSS)', { tag: ['@SBH-3932-PROD-OPEN-A2'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect((await fetchLinks(page, auth(), st.P1.hn)).role, 'A ต้องเป็น HN หลักอยู่').toBe('PRIMARY');
    if (st.A2?.vn) return;
    if (st.A2) throw new Error('เคยเริ่มเปิด Visit ให้ A แล้ว (ไม่รู้ผล) — ตรวจ Visit ของ A ก่อน ห้ามเปิดซ้ำ');
    st.A2 = { label: 'A Visit 2 (CDSS)', name: st.P1.name, hn: st.P1.hn, steps: ['prod-new'] };
    saveState(st);
    const visit = await openErVisitForHn(page, st.P1.hn);
    expect(visit.hn, 'Visit ใหม่ต้องเป็นของ A').toBe(st.P1.hn);
    Object.assign(st.A2, { vn: visit.vn, en: visit.en });
    saveState(st);
    console.log(`  A2 เปิด Visit ${visit.vn} / ${visit.en} ให้ HN ${visit.hn}`);
  });

  test('ปิด Visit ใหม่ของ A (หลังเช็ก CDSS)', { tag: ['@SBH-3932-PROD-CLOSE-A2'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.A2?.vn, 'ต้องมี Visit ใหม่ของ A').toBeTruthy();
    await once(st, 'A2', 'closed', () => closeZeroBalance(page, st.A2));
  });

  // ผู้ใช้สั่ง 30 พ.ย. 2026 "ทดสอบ TC-010" (ซ้ำ) — Visit เดิมของ B (E6911306396) triagedAt ว่าง → Visit ใหม่ของ B ที่คัดกรองครบ ไม่สร้าง HN เพิ่ม
  // ลำดับ: -T10-OPEN → -T10-CLOSE → -T10-LINK → สเปกหลัก (SBH3932_S1_VISIT=B2 SBH3932_ONLY=TC-010 --grep @SBH-4144) → -CLEANUP (ยกเลิกการเชื่อมโยง)
  // BP 118/76 ต่างจาก Visit เดิม (120/80) เพื่อยืนยันว่าค่าที่เห็นเป็นของ Visit ใหม่
  test('TC-010 ซ้ำ 1: เปิด Visit ER ใหม่ให้ B + คัดกรองให้ครบ (118/76)', { tag: ['@SBH-3932-T10-OPEN'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect(st.S1?.steps ?? [], 'B ต้องเป็นผู้ป่วยที่เทสสร้าง และ Visit เดิมปิดแล้ว').toEqual(expect.arrayContaining(['prod-new', 'closed']));
    for (const key of ['S1', 'P1']) expect((await fetchLinks(page, auth(), st[key].hn)).role, `${key} ต้องไม่ได้เชื่อมโยง`).toBe('NONE');
    if (st.B2 && !st.B2.vn) throw new Error('เคยเริ่มเปิด Visit ให้ B แล้ว (ไม่รู้ผล) — ตรวจ Visit ของ B ก่อน ห้ามเปิดซ้ำ');
    if (!st.B2) {
      st.B2 = { label: 'B Visit 2 (TC-010 ซ้ำ)', name: st.S1.name, hn: st.S1.hn, steps: ['prod-new'] };
      saveState(st);
      const opened = await openErVisitForHn(page, st.S1.hn);
      expect(opened.hn, 'Visit ใหม่ต้องเป็นของ B').toBe(st.S1.hn);
      Object.assign(st.B2, { vn: opened.vn, en: opened.en });
      saveState(st);
      console.log(`  B2 เปิด Visit ${opened.vn} / ${opened.en} ให้ HN ${opened.hn}`);
    }
    const visit = visitOf(st.B2);
    if (!st.B2.steps.includes('triage') && st.B2.steps.includes('triage-started')) throw new Error('เคยเริ่มคัดกรอง B แล้ว (ไม่รู้ผล) — ตรวจก่อน ห้ามบันทึกซ้ำ');
    await once(st, 'B2', 'triage-started', async () => undefined);
    await once(st, 'B2', 'triage', async () => {
      await triageAndWait(page, visit, '118', '76');
      return { vitals: ['118/76'] };
    });
    await expectTriaged(page, auth(), visit.en);
  });

  test('TC-010 ซ้ำ 2: ปิด Visit ใหม่ของ B', { tag: ['@SBH-3932-T10-CLOSE'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.B2?.steps ?? [], 'ต้องเปิด Visit + คัดกรอง B ครบก่อน').toContain('triage');
    // ฟอร์มคัดกรองเคยล็อกแล้วเปิดใหม่ → ยืนยัน BP ที่บันทึกจริงจาก banner ของ B ก่อนปิด (ไม่ตรง = ไม่ปิด)
    await gotoPatientInfo(page, st.B2.hn);
    await expect(page.getByText('118/76', { exact: false }).first(), 'banner ของ B ต้องแสดง BP 118/76 ของ Visit ใหม่').toBeVisible({ timeout: 30_000 });
    console.log('  banner ของ B แสดง BP 118/76');
    await once(st, 'B2', 'closed', () => closeZeroBalance(page, st.B2));
  });

  test('TC-010 ซ้ำ 3: เชื่อมโยง B (รอง) เข้า A (หลัก)', { tag: ['@SBH-3932-T10-LINK'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect(st.B2?.steps ?? [], 'Visit ใหม่ของ B ต้องคัดกรองครบและปิดแล้ว').toEqual(expect.arrayContaining(['triage', 'closed']));
    if (st.B2.steps.includes('link-started')) throw new Error('เคยเริ่มเชื่อมโยงแล้ว — เช็ก links ก่อน ห้ามเชื่อมซ้ำ (กู้คืนด้วย -CLEANUP)');
    await expectTriaged(page, auth(), st.B2.en!);
    const { S1, P1 } = st;
    for (const p of [S1, P1]) expect((await fetchLinks(page, auth(), p.hn)).role, `${p.hn} ต้องไม่ได้เชื่อมโยง`).toBe('NONE');
    await gotoPatientInfo(page, S1.hn);
    await openLinkDialog(page);
    const dlg = await fillLinkDialog(page, { otherHn: P1.hn, currentRole: 'secondary', reason: 'AUTO-3932 ทดสอบ TC-010 ซ้ำ' });
    await expect(dlg.getByText(LINK_TEXT.summary(P1.hn, S1.hn), { exact: false }).first(), 'ต้องเป็น B รอง → A หลัก').toBeVisible();
    await once(st, 'B2', 'link-started', async () => undefined);
    await expectOk(await submitLink(page), `เชื่อมโยง ${S1.hn} → ${P1.hn}`);
    await expect.poll(async () => (await fetchLinks(page, auth(), S1.hn)).role, { message: 'B ต้องเป็น HN รอง', timeout: 30_000 }).toBe('SECONDARY');
    const primary = await fetchLinks(page, auth(), P1.hn);
    expect(primary.role, 'A ต้องเป็น HN หลัก').toBe('PRIMARY');
    expect((primary.secondaries ?? []).map((s) => s.hn), 'A ต้องมี HN รองแค่ B').toEqual([S1.hn]);
    await once(st, 'B2', 'linked', async () => undefined);
  });

  // ผู้ใช้สั่ง 15 ธ.ค. 2026 "ทดสอบเลย" (TC-014 ซ้ำ) — รอบ Retest เดิม P1 ไม่มีประวัติทางการแพทย์ของตัวเอง พิสูจน์ "แสดงรวมกับของ HN หลัก" ไม่ได้
  // ใช้คู่เดิม A (P1) / B (S1) ไม่สร้าง HN เพิ่ม · key A3 = Visit ใหม่ของ A ไว้เพิ่มประวัติ (ประวัติผ่าตัดคนละชื่อกับ Ablation ของ S1 + U/D K30 คนละรหัสกับ I10 ของ S1)
  // ลำดับ: -T14-HIST → -T14-CLOSE → -T14-LINK → สเปกหลัก (SBH3932_ONLY=TC-014 --grep @SBH-4148) → -CLEANUP (ยกเลิกการเชื่อมโยง)
  test('TC-014 ซ้ำ 1: เปิด Visit ER ใหม่ให้ A + เพิ่มประวัติผ่าตัด / U/D ของ A เอง', { tag: ['@SBH-3932-T14-HIST'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    for (const key of ['S1', 'P1']) expect((await fetchLinks(page, auth(), st[key].hn)).role, `${key} ต้องไม่ได้เชื่อมโยง`).toBe('NONE');
    if (st.A3 && !st.A3.vn) throw new Error('เคยเริ่มเปิด Visit ให้ A แล้ว (ไม่รู้ผล) — ตรวจ Visit ของ A ก่อน ห้ามเปิดซ้ำ');
    if (!st.A3) {
      st.A3 = { label: 'A Visit 3 (TC-014 ซ้ำ)', name: st.P1.name, hn: st.P1.hn, steps: ['prod-new'] };
      saveState(st);
      const opened = await openErVisitForHn(page, st.P1.hn);
      expect(opened.hn, 'Visit ใหม่ต้องเป็นของ A').toBe(st.P1.hn);
      Object.assign(st.A3, { vn: opened.vn, en: opened.en });
      saveState(st);
      console.log(`  A3 เปิด Visit ${opened.vn} / ${opened.en} ให้ HN ${opened.hn}`);
    }
    if (!st.A3.steps.includes('history') && st.A3.steps.includes('history-started')) throw new Error('เคยเริ่มบันทึกประวัติของ A แล้ว (ไม่รู้ผล) — ดูเมนูประวัติทางการแพทย์ของ A ก่อน ห้ามบันทึกซ้ำ');
    await once(st, 'A3', 'history-started', async () => undefined);
    await once(st, 'A3', 'history', async () => {
      const h = await addSurgicalHistory(page, visitOf(st.A3), { surgery: 'Appendectomy', note: 'AUTO-3932 ประวัติผ่าตัดของ HN หลัก', underlying: 'K30' });
      console.log(`  A ประวัติผ่าตัด ${h.surgery.name} · U/D ${h.underlyingDisease}`);
      expect(h.surgery.name.toLowerCase(), 'ประวัติผ่าตัดของ A ต้องไม่ซ้ำกับของ S1 (Ablation)').not.toContain('ablation');
      // จดไว้ที่ P1 ด้วย ให้สเปกหลักใช้เป็นข้อมูลของ HN หลักเอง
      const own = { medicalHistory: [h.surgery.name], underlying: [h.underlyingDisease ?? 'K30'] };
      st.P1.data = { ...st.P1.data, ...own };
      return own;
    });
  });

  test('TC-014 ซ้ำ 2: ปิด Visit ใหม่ของ A', { tag: ['@SBH-3932-T14-CLOSE'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.A3?.steps ?? [], 'ต้องเพิ่มประวัติของ A ครบก่อน').toContain('history');
    await once(st, 'A3', 'closed', () => closeZeroBalance(page, st.A3));
  });

  test('TC-014 ซ้ำ 3: เชื่อมโยง B (รอง) เข้า A (หลัก)', { tag: ['@SBH-3932-T14-LINK'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect(st.A3?.steps ?? [], 'Visit ใหม่ของ A ต้องปิดแล้ว').toEqual(expect.arrayContaining(['history', 'closed']));
    if (st.A3.steps.includes('link-started')) throw new Error('เคยเริ่มเชื่อมโยงแล้ว — เช็ก links ก่อน ห้ามเชื่อมซ้ำ (กู้คืนด้วย -CLEANUP)');
    const { S1, P1 } = st;
    for (const p of [S1, P1]) expect((await fetchLinks(page, auth(), p.hn)).role, `${p.hn} ต้องไม่ได้เชื่อมโยง`).toBe('NONE');
    await gotoPatientInfo(page, S1.hn);
    await openLinkDialog(page);
    const dlg = await fillLinkDialog(page, { otherHn: P1.hn, currentRole: 'secondary', reason: 'AUTO-3932 ทดสอบ TC-014 ซ้ำ' });
    await expect(dlg.getByText(LINK_TEXT.summary(P1.hn, S1.hn), { exact: false }).first(), 'ต้องเป็น B รอง → A หลัก').toBeVisible();
    await once(st, 'A3', 'link-started', async () => undefined);
    await expectOk(await submitLink(page), `เชื่อมโยง ${S1.hn} → ${P1.hn}`);
    await expect.poll(async () => (await fetchLinks(page, auth(), S1.hn)).role, { message: 'B ต้องเป็น HN รอง', timeout: 30_000 }).toBe('SECONDARY');
    const primary = await fetchLinks(page, auth(), P1.hn);
    expect(primary.role, 'A ต้องเป็น HN หลัก').toBe('PRIMARY');
    expect((primary.secondaries ?? []).map((s) => s.hn), 'A ต้องมี HN รองแค่ B').toEqual([S1.hn]);
    await once(st, 'A3', 'linked', async () => undefined);
  });

  // ───────────── Retest SBH-4505 (ผู้ใช้สั่ง 1 ธ.ค. 2026"ลอง Retest ใหม่บน Prod อีกที Dev แก้ในส่วนของ PE ให้แล้ว") ─────────────
  // ใช้ B (6905192) Visit ใหม่ key B3 (ไม่สร้าง HN เพิ่ม · ไม่สั่ง Order · ไม่เชื่อมโยง) — Visit นี้มี Diagnosis แล้วใช้ตรวจ TC-045 / 005 / 009 ต่อได้
  // ลำดับ: -R-OPEN → -R-LOOK (ไม่กรอก) → -R-SAVE → -R-CLOSE
  test('Retest SBH-4505 1: เปิด Visit ER ใหม่ให้ B + คัดกรองให้ครบ (116/74)', { tag: ['@SBH-4505-R-OPEN'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect(st.S1?.steps ?? [], 'B ต้องเป็นผู้ป่วยที่เทสสร้าง').toEqual(expect.arrayContaining(['prod-new', 'closed']));
    expect(st.B2?.steps ?? [], 'Visit ก่อนหน้าของ B ต้องปิดแล้ว').toContain('closed');
    expect((await fetchLinks(page, auth(), st.S1.hn)).role, 'B ต้องไม่ได้เชื่อมโยง').toBe('NONE');
    if (st.B3 && !st.B3.vn) throw new Error('เคยเริ่มเปิด Visit ให้ B แล้ว (ไม่รู้ผล) — ตรวจ Visit ของ B ก่อน ห้ามเปิดซ้ำ');
    if (!st.B3) {
      st.B3 = { label: 'B Visit 3 (Retest SBH-4505)', name: st.S1.name, hn: st.S1.hn, steps: ['prod-new'] };
      saveState(st);
      const opened = await openErVisitForHn(page, st.S1.hn);
      expect(opened.hn, 'Visit ใหม่ต้องเป็นของ B').toBe(st.S1.hn);
      Object.assign(st.B3, { vn: opened.vn, en: opened.en });
      saveState(st);
      console.log(`  B3 เปิด Visit ${opened.vn} / ${opened.en} ให้ HN ${opened.hn}`);
    }
    const visit = visitOf(st.B3);
    if (!st.B3.steps.includes('triage') && st.B3.steps.includes('triage-started')) throw new Error('เคยเริ่มคัดกรอง B แล้ว (ไม่รู้ผล) — ตรวจก่อน ห้ามบันทึกซ้ำ');
    await once(st, 'B3', 'triage-started', async () => undefined);
    await once(st, 'B3', 'triage', async () => {
      await triageAndWait(page, visit, '116', '74');
      return { vitals: ['116/74'] };
    });
    await expectTriaged(page, auth(), visit.en);
    await gotoPatientInfo(page, visit.hn);
    await expect(page.getByText('116/74', { exact: false }).first(), 'banner ของ B ต้องแสดง BP 116/74').toBeVisible({ timeout: 30_000 });
    console.log('  banner ของ B แสดง BP 116/74');
  });

  // ไม่กรอก ไม่กดบันทึก (แอปอาจส่ง PUT draft เอง) — ดูว่าฟอร์มใช้ไฟล์ไหน ส่วนใดล้ม ปุ่มบันทึกกดได้ไหม และ PE มีช่องอะไรบ้าง
  test('Retest SBH-4505 2: ดูฟอร์ม ER Physician Note (ไม่กรอก)', { tag: ['@SBH-4505-R-LOOK'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.B3?.steps ?? [], 'ต้องเปิด Visit + คัดกรองครบก่อน').toContain('triage');
    expect(st.B3.steps).not.toContain('closed');
    const dir = path.join(ROOT, 'clips/SBH-4505 Prod 2026-12-01 Retest');
    mkdirSync(dir, { recursive: true });
    const artifacts = new Map<string, number>();
    const writes: string[] = [];
    const templates = new Set<string>();
    page.on('response', async (res) => {
      const p = new URL(res.url()).pathname;
      const method = res.request().method();
      if (/emr-form-artifacts/.test(p)) artifacts.set(p.split('/').pop()!, res.status());
      if (method !== 'GET' && /clinical-form-groups|physician-activity|\/drafts/.test(p)) writes.push(`${method} ${p.replace('/cortex-api/', '').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '<id>')} → ${res.status()}`);
      if (method === 'GET' && /clinical-form-template-versions\/(available|\d+\/component-context)/.test(p) && res.ok()) {
        const text = await res.text().catch(() => '');
        for (const m of text.matchAll(/"templateVersionId":"(\d+)","templateId":"([^"]*physical_exam[^"]*)"[^]{0,900}?"editor":\{[^{}]*?"customElementName":"([^"]+)","scriptPath":"([^"]+)"/g)) templates.add(`${m[2]} (version ${m[1]}) → ${m[3]} · ${m[4]}`);
      }
    });
    await openNoteOverview(page, visitOf(st.B3));
    await waitPhysicianNoteForm(page);
    const save = physicianNoteSaveButton(page);
    const panel = physicianNotePanel(page);
    const failed = panel.getByText('ไม่สามารถแสดงฟอร์มได้', { exact: false });
    let last = '';
    for (let i = 0; i <= 12; i++) {
      const now = `ปุ่มบันทึก ${(await save.count()) ? ((await save.isEnabled()) ? 'กดได้' : 'กดไม่ได้') : 'ไม่มีปุ่ม'} · ส่วนที่โหลดไม่ขึ้น ${await failed.count()} · แถบรอการเชื่อมต่อ ${await page.getByText(/กำลังรอการเชื่อมต่อตัวกรอกข้อมูล/).filter({ visible: true }).count()}`;
      if (now !== last || i === 12) console.log(`  ${i * 5} วิ: ${now}`);
      last = now;
      if (i < 12) await page.waitForTimeout(5_000);
    }
    const pe = panel.getByText(/physical examination/i).filter({ visible: true });
    console.log(`  หัวที่มีคำว่า physical examination: ${JSON.stringify(await pe.allInnerTexts())}`);
    if (await pe.count()) await pe.last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1_500);
    await page.screenshot({ path: path.join(dir, '1-look-pe.png') });
    // ไล่ทะลุ shadow DOM: ชื่อ custom element ในแผง + ช่องของ element ที่เป็น PE
    const dump = await panel.evaluate((root) => {
      const tags: string[] = [];
      const controls: string[] = [];
      const walk = (node: Element | ShadowRoot, inPe: boolean) => {
        for (const el of Array.from(node.children)) {
          const tag = el.tagName.toLowerCase();
          const isPe = inPe || (tag.includes('-') && /physical|exam/.test(tag));
          if (tag.includes('-') && !tag.startsWith('mb-') && !tags.includes(tag)) tags.push(tag);
          if (isPe && (/^(input|select|textarea|button)$/.test(tag) || el.getAttribute('role') === 'radiogroup')) {
            const text = /^(button|select)$/.test(tag) ? (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) : '';
            controls.push([tag, el.getAttribute('type') ?? el.getAttribute('role') ?? '', el.getAttribute('aria-label') ?? el.getAttribute('placeholder') ?? el.getAttribute('name') ?? '', text].filter(Boolean).join(' | '));
          }
          if (el.shadowRoot) walk(el.shadowRoot, isPe);
          walk(el, isPe);
        }
      };
      walk(root, false);
      return { tags, controls: controls.slice(0, 60), total: controls.length };
    });
    const report = { templates: [...templates], artifacts: Object.fromEntries(artifacts), writes, ...dump };
    writeFileSync(path.join(dir, 'look.json'), JSON.stringify(report, null, 2));
    console.log(`  PE template: ${[...templates].join(' ; ') || '(ไม่พบใน response ที่ดัก)'}`);
    console.log(`  ไฟล์ฟอร์มไม่ใช่ 200: ${[...artifacts].filter(([, s]) => s !== 200).map(([f, s]) => `${f}=${s}`).join(', ') || 'ไม่มี'} (รวม ${artifacts.size} ไฟล์)`);
    console.log(`  แอปเขียนเอง: ${writes.join(' ; ') || 'ไม่มี'}`);
    console.log(`  custom element: ${dump.tags.join(', ')}`);
    console.log(`  ช่องใน PE (${dump.total}): ${dump.controls.join(' ; ')}`);
  });

  // กรอก PE (ช่องข้อความ + แถว GA) + Present illness + Diagnosis K30 แล้วกดบันทึก**ครั้งเดียว** → โหลดใหม่ (ไม่กรอก) ดูว่าค่ายังอยู่
  test('Retest SBH-4505 3: กรอก PE แล้วบันทึก ER Physician Note', { tag: ['@SBH-4505-R-SAVE'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect(st.B3?.steps ?? [], 'ต้องเปิด Visit + คัดกรองครบก่อน').toContain('triage');
    for (const step of ['closed', 'note', 'note-started']) expect(st.B3.steps, `B3 ต้องยังไม่มีขั้น ${step} (เคยเริ่มบันทึกแล้วให้ตรวจก่อน ห้ามบันทึกซ้ำ)`).not.toContain(step);
    const visit = visitOf(st.B3);
    await expectTriaged(page, auth(), visit.en);
    const dir = path.join(ROOT, 'clips/SBH-4505 Prod 2026-12-01 Retest');
    mkdirSync(dir, { recursive: true });
    const text = {
      illness: 'AUTO-4505 ปวดท้องใต้ลิ้นปี่ 1 วัน ไม่มีไข้',
      pe: 'AUTO-4505 PE หน้าท้องนุ่ม กดเจ็บใต้ลิ้นปี่เล็กน้อย',
      ga: 'AUTO-4505 GA รู้สึกตัวดี',
      dxNote: 'AUTO-4505 สรุปวินิจฉัย อาหารไม่ย่อย',
    };
    const log: string[] = [];
    const t0 = Date.now();
    const say = (line: string) => {
      log.push(`[${String(Math.round((Date.now() - t0) / 1000)).padStart(3)} วิ] ${line}`);
      console.log(`  ${log.at(-1)}`);
      writeFileSync(path.join(dir, 'save-log.txt'), log.join('\n'));
    };
    page.on('response', async (res) => {
      const p = new URL(res.url()).pathname;
      const method = res.request().method();
      const form = /emr-form-artifacts/.test(p) && res.status() !== 200;
      const write = method !== 'GET' && /clinical-form-groups|physician-activity|treatment-complete/.test(p);
      if (!form && !write) return;
      const body = res.status() >= 400 && write ? (await res.text().catch(() => '')).replace(/\d{13}/g, '(เลข)').slice(0, 300) : '';
      say(`${method} ${p.replace('/cortex-api/', '')} → ${res.status()} ${body}`);
    });
    const panel = physicianNotePanel(page);
    const save = physicianNoteSaveButton(page);
    const pe = panel.locator('physical-examination-freetext-general-v1').first();
    const editor = pe.locator('[contenteditable="true"]').first();
    const cells = pe.locator('input:not([type="file"]):not([type="color"]):not([type="checkbox"])');
    const peReady = async () => {
      await waitPhysicianNoteForm(page);
      await expect(editor, 'ช่องข้อความ PE ต้องขึ้น').toBeVisible({ timeout: 60_000 });
      await expect(cells.nth(1), 'แถว GA ต้องขึ้น').toBeVisible({ timeout: 30_000 });
      expect(await cells.nth(0).getAttribute('placeholder'), 'แถวแรกต้องเป็น GA').toBe('GA');
    };

    await openNoteOverview(page, visit);
    await peReady();
    say(`ก่อนกรอก: ปุ่มบันทึก ${(await save.isEnabled()) ? 'กดได้' : 'กดไม่ได้'} · PE "${(await editor.innerText()).trim()}" · GA "${await cells.nth(1).inputValue()}"`);
    expect((await editor.innerText()).trim(), 'PE ต้องยังว่าง').toBe('');
    await editor.click();
    await page.keyboard.type(text.pe, { delay: 25 });
    await cells.nth(1).click();
    await cells.nth(1).pressSequentially(text.ga, { delay: 25 });
    await page.keyboard.press('Tab');
    await expect(editor).toContainText(text.pe);
    await expect(cells.nth(1)).toHaveValue(text.ga);
    await page.waitForTimeout(3_000);
    await page.screenshot({ path: path.join(dir, '2-pe-filled.png') });
    await once(st, 'B3', 'note-started', async () => undefined);
    try {
      const r = await savePhysicianNoteFull(page, { dx: 'K30', chip: false, illness: text.illness, diagnosisNote: text.dxNote, otherText: '', saveTries: 1 });
      say(`บันทึกสำเร็จ (กด 1 ครั้ง) · Diagnosis ${r.dx} · กรอก: ${r.filled.join(' | ')} · ข้าม: ${r.skipped.join(' | ') || '-'}`);
    } catch (error) {
      say(`บันทึกไม่สำเร็จ: ${(error as Error).message.split('\n')[0]} · ปุ่มบันทึก ${(await save.isEnabled().catch(() => false)) ? 'กดได้' : 'กดไม่ได้'}`);
      throw error;
    } finally {
      await page.screenshot({ path: path.join(dir, '3-after-save.png') }).catch(() => undefined);
    }
    await once(st, 'B3', 'note', async () => ({ diagnosis: ['K30'], notes: [text.illness, text.pe, text.ga, text.dxNote] }));
    await page.waitForTimeout(8_000);
    await page.screenshot({ path: path.join(dir, '4-saved.png') });

    await openNoteOverview(page, visit);
    await peReady();
    await page.waitForTimeout(8_000);
    await editor.scrollIntoViewIfNeeded();
    const savedLine = (await panel.getByText(/บันทึกจากแบบฟอร์มนี้/).allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim());
    say(`หลังโหลดใหม่: PE "${(await editor.innerText()).trim()}" · GA "${await cells.nth(1).inputValue()}" · บรรทัดบันทึก ${JSON.stringify(savedLine)}`);
    await page.screenshot({ path: path.join(dir, '5-reload-pe.png') });
    const dx = panel.locator('er-diagnosis-v1 [data-dx-index="0"]').first();
    await dx.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1_500);
    say(`หลังโหลดใหม่: แถว Diagnosis "${(await dx.innerText()).replace(/\s+/g, ' ').slice(0, 160)}"`);
    await page.screenshot({ path: path.join(dir, '6-reload-diagnosis.png') });
    await expect(editor).toContainText(text.pe);
    await expect(cells.nth(1)).toHaveValue(text.ga);
  });

  test('Retest SBH-4505 4: ปิด Visit ของ B', { tag: ['@SBH-4505-R-CLOSE'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.B3?.vn, 'ต้องมี Visit ใหม่ของ B').toBeTruthy();
    await once(st, 'B3', 'closed', () => closeZeroBalance(page, st.B3));
  });

  // ผู้ใช้สั่ง 1 ธ.ค. 2026 "ถ้าบันทึกได้ ทดสอบ TC-045, 005, 009 ต่อเลย" → เชื่อมโยง 1 ครั้งหลังบันทึก Note ผ่าน + ปิด Visit แล้ว
  test('TC-005 / 009 / 045: เชื่อมโยง B (รอง) เข้า A (หลัก)', { tag: ['@SBH-3932-N45-LINK'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    expect(st.B3?.steps ?? [], 'B3 ต้องคัดกรองครบ + บันทึก Note แล้ว + ปิดแล้ว').toEqual(expect.arrayContaining(['triage', 'note', 'closed']));
    if (st.B3.steps.includes('link-started')) throw new Error('เคยเริ่มเชื่อมโยงแล้ว — เช็ก links ก่อน ห้ามเชื่อมซ้ำ (กู้คืนด้วย -CLEANUP)');
    await expectTriaged(page, auth(), st.B3.en!);
    const { S1, P1 } = st;
    for (const p of [S1, P1]) {
      expect((await fetchLinks(page, auth(), p.hn)).role, `${p.hn} ต้องไม่ได้เชื่อมโยง`).toBe('NONE');
      expect((await fetchLockStatus(page, auth(), p.hn)).locked, `${p.hn} ต้องไม่ถูกล็อก`).toBeFalsy();
    }
    await gotoPatientInfo(page, S1.hn);
    await openLinkDialog(page);
    const dlg = await fillLinkDialog(page, { otherHn: P1.hn, currentRole: 'secondary', reason: 'AUTO-3932 ทดสอบ TC-005 / 009 / 045' });
    await expect(dlg.getByText(LINK_TEXT.summary(P1.hn, S1.hn), { exact: false }).first(), 'ต้องเป็น B รอง → A หลัก').toBeVisible();
    await once(st, 'B3', 'link-started', async () => undefined);
    await expectOk(await submitLink(page), `เชื่อมโยง ${S1.hn} → ${P1.hn}`);
    await expect.poll(async () => (await fetchLinks(page, auth(), S1.hn)).role, { message: 'B ต้องเป็น HN รอง', timeout: 30_000 }).toBe('SECONDARY');
    const primary = await fetchLinks(page, auth(), P1.hn);
    expect(primary.role, 'A ต้องเป็น HN หลัก').toBe('PRIMARY');
    expect((primary.secondaries ?? []).map((s) => s.hn), 'A ต้องมี HN รองแค่ B').toEqual([S1.hn]);
    await once(st, 'B3', 'linked', async () => undefined);
  });

  // ปิด Visit OPD ใหม่ของ A ที่ TC-028 เปิด (state P1v2) — รันหลังกลุ่ม D ก่อนกลุ่ม E (R292 เก็บกวาด) · มียอด = หยุดถาม
  test('ปิด Visit ใหม่ของ A (P1v2 จาก TC-028)', { tag: ['@SBH-3932-PROD-CLOSE-P1V2'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.P1v2?.vn, 'ยังไม่มี P1v2 (รันกลุ่ม D ก่อน)').toBeTruthy();
    if (!st.P1v2.steps) st.P1v2.steps = [];
    await once(st, 'P1v2', 'closed', () => closeZeroBalance(page, st.P1v2));
  });

  // เก็บกวาด (R292 "เก็บกวาดให้หมด"): ยกเลิกนัด 16 ธ.ค. ของ B (สร้างที่ขั้น appointment) — นัดไม่มี Order
  test('เก็บกวาด: ยกเลิกนัดของ B', { tag: ['@SBH-3932-PROD-CLEAN-APPT'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    const date = process.env.SBH3932_APPT_DATE ?? '2026-12-16';
    await once(st, 'S1', 'appointment-cancelled', async () => {
      const h = await openHistory(page, st.S1.hn);
      console.log(`  ประวัตินัด: ${JSON.stringify(h)}`);
      const rows = historyRows(page).filter({ hasText: `${thaiDate(date)},` }).filter({ hasText: 'AUTO-3932' });
      const all = await rows.allInnerTexts();
      console.log(`  แถวนัด ${date}: ${all.map((t) => t.replace(/\s+/g, ' ')).join(' | ')}`);
      expect(all.length, `ต้องเจอนัด ${date} ของ B 1 แถว`).toBe(1);
      const time = all[0].match(/(\d\d:\d\d - \d\d:\d\d)/)?.[1];
      expect(time, 'อ่านเวลานัดไม่ได้').toBeTruthy();
      const res = await cancelAppt(page, rows.first(), { date, time: time! }, 'none');
      console.log(`  ยกเลิกนัด ${date} ${time}: ${JSON.stringify(res)}`);
    });
  });

  // เก็บกวาด: S6 มี AN ไม่มีเตียง — cancelPatientAdmission บน Prod ถูกปฏิเสธ (ipd-bed.md) → ลงเตียง SBHAUTO → Discharge → ปิด Visit ER
  test('เก็บกวาด: S6 ลงเตียง SBHAUTO → จำหน่าย → ปิด Visit', { tag: ['@SBH-3932-PROD-CLEAN-S6'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    const ward = 'หออายุรกรรม ชาย';
    const v = visitOf(st.S6);
    await once(st, 'S6', 'bed', async () => {
      const bed = await putToBed(page, v, ward, (t, d) => console.log(`  ${t}: ${d}`));
      return { bed: [bed] };
    });
    await once(st, 'S6', 'discharged', async () => {
      console.log(`  ${await ipdDischarge(page, st.S6.hn, ward)}`);
    });
    await once(st, 'S6', 'closed', () => closeZeroBalance(page, st.S6));
  });

  test('กู้คืน: ยกเลิกการเชื่อมโยงที่เทสทำ + รายงานสถานะทุก HN', { tag: ['@SBH-3932-PROD-CLEANUP'] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    await gotoErDashboard(page);
    const st = readState();
    for (const key of ['S8', 'S1', 'S2b', 'S6', 'S7d', 'P1']) if (st[key]?.hn) console.log(`  ${key} ${st[key].hn}: ${await undoLink(page, auth(), st[key].hn, 'AUTO-3932 กู้คืนหลังทดสอบ')}`);
    for (const key of ['P1', 'S1', 'S2b', 'S6', 'S7d', 'S8']) {
      if (!st[key]?.hn) continue;
      const links = await fetchLinks(page, auth(), st[key].hn);
      const lock = await fetchLockStatus(page, auth(), st[key].hn);
      console.log(`  ${key} ${st[key].hn}: role ${links.role} · locked ${lock.locked} · ขั้น ${st[key].steps.join(', ')}`);
      expect(links.role, `${key} ต้องไม่เชื่อมโยง`).toBe('NONE');
    }
  });

});
