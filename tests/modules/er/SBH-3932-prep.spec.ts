import { type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { addChargeItems, closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../../../helpers/functions/cashier';
import { confirmOpenErVisit, dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { fetchLinks, fillLinkDialog, gotoPatientInfo, openLinkDialog, submitLink } from '../../../helpers/functions/patient-link';
import { newTestPatient, type NewPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { COVERAGE_UC, SYSTEM, recordDrugAllergy, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { createAdmissionWithoutBed, createAdmitRequest, nurseSubmitAdmitDraft } from '../../../helpers/functions/er-admit';
import { registerUnidentifiedFull } from '../../../mock-data/uat-tor';
import { gotoVisit, VITALS_NORMAL } from '../../../mock-data/uat-play';

// SBH-3932 เตรียมข้อมูล (ไม่ใช่ TC) — Dev-X เท่านั้น · ผู้ป่วย AUTO ที่เทสสร้างเอง (R10)
// ชุด M4 (TC-044–046): P4 ผู้ป่วยมีชื่อ + เลขบัตร · Visit ER ปิดแล้ว · S4 ลงทะเบียน ER แบบไม่ระบุตัวตน · Visit ER มีคัดกรอง + Diagnosis · ปิด Visit ที่การเงิน → เชื่อมโยง S4 → P4
// รัน: npx playwright test --headed --grep @SBH-3932-PREP-M4 · ทำต่อจาก state: ข้ามขั้นที่ทำแล้วเอง (.cache/3932/state-dev-x.json)

const STATE_FILE = path.join(__dirname, '../../../.cache/3932', `state-${SYSTEM}.json`);
type Person = { label: string; name: string; hn: string; vn?: string; en?: string; cid?: string; steps: string[] };
type State = Record<string, Person>;
const readState = (): State => (existsSync(STATE_FILE) ? (JSON.parse(readFileSync(STATE_FILE, 'utf8')) as State) : {});
function saveState(state: State) {
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}
const done = (p: Person | undefined, step: string) => !!p?.steps.includes(step);
function mark(state: State, key: string, step: string) {
  state[key].steps.push(step);
  saveState(state);
  console.log(`  ✓ ${key} ${step}`);
}

async function triage(page: Page, visit: ErVisit) {
  const panel = erTriagePanel(page);
  await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first(), 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toBeVisible({ timeout: 90_000 });
  await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(3_000);
  const locked = page.getByRole('main').getByText('ร่างถูกแก้ไขจากที่อื่น', { exact: false });
  for (let i = 0; i < 3 && (await locked.isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).click();
    await page.waitForTimeout(5_000);
  }
  const zones = panel.locator('[class*="er-triage-zone-options"] button');
  await expect(zones.first(), 'ฟอร์มคัดกรองต้องมีตัวเลือกโซน').toBeVisible({ timeout: 20_000 });
  if (!(await zones.and(page.locator('[aria-pressed="true"]')).count())) {
    const zone = zones.filter({ hasText: 'แนะนำ' }).first();
    await zone.scrollIntoViewIfNeeded();
    await zone.click();
  }
  await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
  await expect(page.getByRole('main').getByText('Clinical Summary', { exact: true }), 'บันทึกคัดกรองแล้วต้องไปหน้า Overview').toBeVisible({ timeout: 90_000 });
  await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ');
}

/**
 * ER Physician Note + Diagnosis — dev-x 16 พ.ย.: หลังบันทึกคัดกรอง หน้า Overview มีแผง ER Physician Note ด้านขวา
 * และแท็บ ER Physician Note อีกชุดใน DOM (ช่อง "ประวัติเจ็บป่วยปัจจุบัน" 2 ช่อง) → กรอกในแผงที่มองเห็นอยู่
 */
async function physicianNote(page: Page, visit: ErVisit, dx = 'K30'): Promise<string> {
  await gotoVisit(page, visit);
  const main = page.getByRole('main');
  const visibleIllness = main.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').filter({ visible: true });
  if (!(await visibleIllness.first().isVisible({ timeout: 15_000 }).catch(() => false))) {
    await main.getByText('ER Physician Note', { exact: true }).first().click().catch(() => undefined);
  }
  await expect(visibleIllness.first()).toBeVisible({ timeout: 90_000 });
  // ฟอร์มคัดกรองรุ่นใหม่ก็มีส่วน Present illness general (ช่องซ้ำ) → ใช้แผงขวา "Clinical Information" ที่หัวเป็น ER Physician Note
  // Diagnosis widget รุ่น SBH-3986 (dev-x 14 พ.ย.): แถว `[data-dx-index="0"]` → combobox พิมพ์รหัสไม่มีจุด → option "K30 - …" (แบบ spec SBH-3182)
  const panel = physicianNotePanel(page);
  const retry = panel.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
  const dxRow = panel.locator('[data-dx-index="0"]').filter({ visible: true }).first();
  await expect(async () => {
    for (let i = await retry.count(); i > 0; i--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(dxRow).toBeVisible({ timeout: 15_000 });
  }, 'ฟอร์มแพทย์ต้องโหลดส่วน Diagnosis').toPass({ timeout: 120_000 });
  await panel.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').first().fill('AUTO-3932 ปวดท้องใต้ลิ้นปี่ 1 วัน ไม่มีไข้');
  const search = dxRow.getByRole('combobox').first();
  await search.scrollIntoViewIfNeeded();
  await search.click();
  await page.keyboard.type(dx.replace('.', ''), { delay: 60 });
  const option = page.getByRole('option').filter({ visible: true }).filter({ hasText: new RegExp(`^${dx.replace('.', '\\.?')} - `) }).first();
  await expect(option, `ค้น Diagnosis ${dx} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  const chosen = (await option.innerText()).replace(/\s+/g, ' ').trim();
  await option.click();
  await page.waitForTimeout(800);
  const save = panel.getByRole('button', { name: 'save บันทึก' }).filter({ visible: true }).first();
  await save.scrollIntoViewIfNeeded();
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url()), { timeout: 120_000 });
  await save.click();
  const res = await saved;
  expect(res.ok(), `บันทึก ER Physician Note ตอบ ${res.status()}`).toBeTruthy();
  return chosen;
}

async function dashboard(page: Page) {
  for (let i = 1; ; i++) {
    try {
      await gotoErDashboard(page);
      return;
    } catch (e) {
      if (i >= 3) throw e;
    }
  }
}

/** ผู้ป่วยมีชื่อ (HN หลัก) → Visit ER → ปิด Visit ที่การเงิน */
async function preparePrimary(page: Page, state: State, key: string, label: string) {
  if (!state[key]) {
    await dashboard(page);
    const patient: NewPatient = newTestPatient(label);
    const visit = await registerAndOpenErVisit(page, patient);
    state[key] = { label, name: `${patient.firstName} ${patient.familyName}`, hn: visit.hn, vn: visit.vn, en: visit.en, cid: patient.citizenId, steps: ['visit'] };
    saveState(state);
    recordMockPatient(`SBH-3932 ${key}`, patient, visit, 'HN หลัก · Visit ER');
    await dismissToast(page, 'สร้าง Visit สำเร็จ');
  }
  await closeAtCashier(page, state, key);
}

/** ผู้ป่วยระบุตัวตนไม่ได้ (HN รอง) → Visit ER (รายละเอียดเพิ่มทำใน `extra`) */
async function prepareSecondary(page: Page, state: State, key: string, label: string) {
  if (state[key]) return;
  await dashboard(page);
  const patient: NewPatient = newTestPatient(label);
  const { hn, dialog } = await registerUnidentifiedFull(page, patient, '35');
  const visit = await confirmOpenErVisit(page, dialog, COVERAGE_UC);
  state[key] = { label, name: `${patient.firstName} ${patient.familyName}`, hn, vn: visit.vn, en: visit.en, steps: ['visit'] };
  saveState(state);
  recordMockPatient(`SBH-3932 ${key}`, { ...patient, citizenId: '-' }, visit, 'HN รอง (ไม่ระบุตัวตน) · Visit ER');
  await dismissToast(page, 'สร้าง Visit สำเร็จ');
}

async function closeAtCashier(page: Page, state: State, key: string) {
  const p = state[key];
  if (done(p, 'closed')) return;
  // บัญชีที่มียอด: สร้างใบแจ้งหนี้ + ชำระเงินสดก่อน (preflight ของการเชื่อมโยงบล็อกบัญชีที่ยังไม่ปิด)
  if (!done(p, 'paid')) {
    await gotoCashierAccount(page, p.hn, p.vn!);
    const invoiceAll = page.getByRole('main').getByRole('button', { name: 'สร้างใบแจ้งหนี้ทั้งหมด' });
    await page.waitForTimeout(3_000);
    if (await invoiceAll.isEnabled().catch(() => false)) {
      const paid = await payAllInCash(page);
      console.log(`  ${key} ชำระ ${paid.amount} บาท`);
    }
    mark(state, key, 'paid');
  }
  const r = await closeVisitAtCashier(page, p.hn, p.vn!);
  console.log(`  ${key} ปิด Visit: ${r.result}${r.outstanding ? ` (คงเหลือ ${r.outstanding})` : ''}`);
  mark(state, key, 'closed');
}

async function link(page: Page, state: State, secondaryKey: string, primaryKey: string, authorization: () => string) {
  const s = state[secondaryKey];
  const p = state[primaryKey];
  if (done(s, `linked:${p.hn}`)) return;
  await gotoPatientInfo(page, s.hn);
  await openLinkDialog(page);
  await fillLinkDialog(page, { otherHn: p.hn, currentRole: 'secondary', reason: `AUTO-3932 เตรียมข้อมูล ${secondaryKey} → ${primaryKey}` });
  const res = await submitLink(page);
  const body = await res.text();
  console.log(`  เชื่อมโยง ${s.hn} → ${p.hn}: ${res.status()} ${body.slice(0, 300)}`);
  expect(res.ok(), `เชื่อมโยง ${secondaryKey} → ${primaryKey}`).toBeTruthy();
  const links = await fetchLinks(page, authorization(), p.hn);
  console.log(`  links ${p.hn}: ${JSON.stringify(links).slice(0, 400)}`);
  mark(state, secondaryKey, `linked:${p.hn}`);
}

const visitOf = (p: Person) => ({ hn: p.hn, vn: p.vn!, en: p.en! }) as ErVisit;

/** ทำขั้นใน Visit ที่ยังไม่เคยทำ (จดใน state) — ขั้น: triage · dx · allergy · close · unlock */
async function steps(page: Page, state: State, key: string, todo: ('triage' | 'dx' | 'allergy' | 'close' | 'unlock' | 'admit')[], auth: () => string, dx = 'K30') {
  const p = state[key];
  const visit = visitOf(p);
  for (const step of todo) {
    if (step === 'close') {
      await closeAtCashier(page, state, key);
      continue;
    }
    if (done(p, step)) continue;
    if (step === 'triage') {
      await gotoVisit(page, visit);
      await triage(page, visit);
    } else if (step === 'dx') {
      console.log(`  ${key} Diagnosis ${await physicianNote(page, visit, dx)}`);
    } else if (step === 'allergy') {
      await gotoVisit(page, visit);
      // ผู้ป่วยที่ยังไม่คัดกรอง: แท็บฟอร์มคัดกรองเป็นแท็บ active → กดเมนูบันทึกการแพ้แล้วต้องกดแท็บ "Create allergy history" ก่อน
      await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: 'บันทึกการแพ้' }).click({ force: true });
      await page.getByRole('main').getByText('Create allergy history', { exact: true }).first().click({ timeout: 30_000 });
      await page.mouse.move(600, 600);
      console.log(`  ${key} แพ้ยา ${await recordDrugAllergy(page, ALLERGY_DUP)}`);
    } else if (step === 'unlock') {
      // ปิด Visit แล้ว → ปุ่ม ปลดล็อค ที่หน้าบัญชี (เปิดบัญชีกลับ) — ใช้ทำ "ปิด Visit แล้ว บัญชียังค้าง" (TC-035)
      await gotoCashierAccount(page, p.hn, p.vn!);
      // dev-x 16 พ.ย.: กด ปลดล็อค แล้วหน้าบัญชีเปลี่ยนเป็นปุ่ม "ล็อค" + "Reopen Visit" (สถานะ Visit ยัง เสร็จสิ้น)
      const unlock = page.getByRole('main').getByRole('button', { name: 'ปลดล็อค' });
      const lockAgain = page.getByRole('main').getByRole('button', { name: /^(lock )?ล็อค$/ });
      await expect(unlock.or(lockAgain).first()).toBeVisible({ timeout: 60_000 });
      if (await unlock.isVisible()) {
        await unlock.click();
        const dlg = page.locator('.ant-modal:visible');
        if (await dlg.first().isVisible({ timeout: 5_000 }).catch(() => false)) {
          console.log(`  ${key} หน้าต่างปลดล็อค: ${(await dlg.first().innerText()).replace(/\s+/g, ' ').slice(0, 200)}`);
          await dlg.first().getByRole('button', { name: /ปลดล็อค|ยืนยัน|ตกลง/ }).last().click();
        }
      }
      await expect(lockAgain.first()).toBeVisible({ timeout: 30_000 });
      console.log(`  ${key} ปลดล็อคบัญชีแล้ว (มีปุ่ม ล็อค)`);
    } else if (step === 'admit') {
      await gotoVisit(page, visit);
      const req = await createAdmitRequest(page, 'AUTO-3932 ปวดท้อง', { visit, auth });
      console.log(`  ${key} คำขอ Admit ${JSON.stringify(req).slice(0, 200)}`);
      if (/drafted/i.test(JSON.stringify(req))) await nurseSubmitAdmitDraft(page, visit, auth);
      await gotoVisit(page, visit);
      console.log(`  ${key} AN ${await createAdmissionWithoutBed(page)}`);
    }
    mark(state, key, step);
  }
}

/** ยาที่ P3 / S3 แพ้ซ้ำกัน (TC-043) */
const ALLERGY_DUP = 'paracetamol';

test.describe('SBH-3932 เตรียมข้อมูล (Dev-X)', () => {
  test.skip(SYSTEM !== 'dev-x', 'สร้างผู้ป่วยเฉพาะ Dev-X');
  test.describe.configure({ timeout: 1_800_000 });

  test('ชุด M1: S1 (ผู้ป่วยไม่ระบุตัวตนที่มีข้อมูลครบจาก helpers/functions/sbh3932-data.ts) + Physician Note + ปิด Visit — P1 = P4 (Visit เก่ากว่า)', { tag: ['@SBH-3932-PREP-M1'] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const state = readState();
    expect(state.S1 && state.P1, 'ต้องจด S1 / P1 ใน state ก่อน').toBeTruthy();
    await steps(page, state, 'S1', ['dx', 'close'], auth);
  });

  test('ชุด M2: P2 + S2a / S2b (ไม่ระบุตัวตน · Diagnosis · ปิด Visit) — ยังไม่เชื่อมโยง (TC-042 เชื่อมเอง)', { tag: ['@SBH-3932-PREP-M2'] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const state = readState();
    await preparePrimary(page, state, 'P2', 'P2M3932');
    for (const [key, dx] of [['S2a', 'K30'], ['S2b', 'J00']] as const) {
      await prepareSecondary(page, state, key, `${key}M3932`);
      await steps(page, state, key, ['triage', 'dx', 'close'], auth, dx);
    }
  });

  test('ชุด M3: P3 + S3 แพ้ยาตัวเดียวกัน (ปิด Visit ทั้งคู่) — ยังไม่เชื่อมโยง (TC-043 เชื่อมเอง)', { tag: ['@SBH-3932-PREP-M3'] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const state = readState();
    if (!state.P3) {
      await dashboard(page);
      const patient: NewPatient = newTestPatient('P3M3932');
      const visit = await registerAndOpenErVisit(page, patient);
      state.P3 = { label: 'P3M3932', name: `${patient.firstName} ${patient.familyName}`, hn: visit.hn, vn: visit.vn, en: visit.en, cid: patient.citizenId, steps: ['visit'] };
      saveState(state);
      recordMockPatient('SBH-3932 P3', patient, visit, 'HN หลัก · Visit ER · แพ้ยา');
      await dismissToast(page, 'สร้าง Visit สำเร็จ');
    }
    await steps(page, state, 'P3', ['allergy', 'close'], auth);
    await prepareSecondary(page, state, 'S3', 'S3M3932');
    await steps(page, state, 'S3', ['triage', 'allergy', 'close'], auth);
  });

  test('ชุด UHP: P5 + S5 Visit เปิด · S6 Admit ค้าง · S7 บัญชีค้าง · S8 มีเลขบัตร · S11 ปิดครบ', { tag: ['@SBH-3932-PREP-UHP'] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const state = readState();
    await preparePrimary(page, state, 'P5', 'P5M3932');
    await prepareSecondary(page, state, 'S5', 'S5M3932'); // TC-033: Visit ER เปิดค้างไว้
    await prepareSecondary(page, state, 'S11', 'S11M3932'); // TC-039
    await steps(page, state, 'S11', ['close'], auth);
    await preparePrimary(page, state, 'S8', 'S8M3932'); // TC-036: ผู้ป่วยมีเลขบัตรของตัวเอง (ไม่ตรงกับ P5)
    await prepareSecondary(page, state, 'S7', 'S7M3932'); // TC-035
    await steps(page, state, 'S7', ['close', 'unlock'], auth);
    await prepareSecondary(page, state, 'S6', 'S6M3932'); // TC-034
    await steps(page, state, 'S6', ['triage', 'admit'], auth);
    console.log(JSON.stringify(readState(), null, 2));
  });

  // Retest 26 พ.ย. 2569: TC-035 แก้ Pre-condition 25 พ.ย. ตามคำตอบ BA → บัญชีต้องปิดแบบค้างชำระ (`closed-with-debt` ยอดค้าง > 0) แล้วกด ปลดล็อค
  // (S7 เดิมชำระครบ = `closed` ไม่ตรง Pre-condition ใหม่) → S7d: เพิ่มรายการ med0000005 → สร้างใบแจ้งหนี้ ไม่ชำระ → ปิด Visit (ยืนยันยอดค้าง) → ปลดล็อค
  test('ชุด S7d: HN รองบัญชีปิดแบบค้างชำระ + ปลดล็อค (TC-035 Pre-condition 25 พ.ย.)', { tag: ['@SBH-3932-PREP-S7D'] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const state = readState();
    await prepareSecondary(page, state, 'S7d', 'S7dM3932');
    const p = state.S7d;
    if (!done(p, 'debt')) {
      await gotoCashierAccount(page, p.hn, p.vn!);
      await addChargeItems(page, ['med0000005']);
      await page.waitForTimeout(3_000);
      const invoiced = waitForApi(page, 'POST', '/cortex-api/patient-invoices', 60_000);
      await page.getByRole('button', { name: /สร้างใบแจ้งหนี้ทั้งหมด/ }).click();
      const confirm = page.getByRole('dialog', { name: /ยืนยันการสร้างใบแจ้งหนี้/ });
      await expect(confirm).toBeVisible();
      await confirm.getByRole('button', { name: 'ยืนยัน' }).click();
      await expectOk(await invoiced, 'สร้างใบแจ้งหนี้ (ไม่ชำระ)');
      // ระบบเปิดหน้าต่าง ชำระเงิน เอง → ปิดโดยไม่จ่าย
      const pay = page.getByRole('dialog', { name: /^ชำระเงิน/ });
      if (await pay.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false)) {
        await pay.getByRole('button', { name: 'Close' }).or(pay.locator('.ant-modal-close')).first().click();
        await expect(pay).toBeHidden({ timeout: 15_000 });
      }
      mark(state, 'S7d', 'debt');
    }
    if (!done(p, 'closed')) {
      const r = await closeVisitAtCashier(page, p.hn, p.vn!);
      console.log(`  S7d ปิด Visit: ${r.result} (คงเหลือ ${r.outstanding ?? '-'})`);
      expect(r.outstanding, 'ปิด Visit ต้องแจ้งยอดค้างชำระ').toBeTruthy();
      mark(state, 'S7d', 'closed');
    }
    await steps(page, state, 'S7d', ['unlock'], auth);
    console.log(`  S7d หน้าบัญชี: ${(await page.getByRole('main').innerText()).replace(/\s+/g, ' ').slice(0, 600)}`);
  });

  // Retest 26 พ.ย. 2569: Visit ER ของ S5 เดิม (เปิดค้าง 16 พ.ย.) ถูกปิดไปแล้ว (encounter completed) → TC-033 ใช้ S5n ที่เปิด Visit ER ค้างใหม่
  test('ชุด S5n: HN รองมี Visit ER ที่ยังไม่ปิด (TC-033)', { tag: ['@SBH-3932-PREP-S5N'] }, async ({ page }) => {
    const state = readState();
    await prepareSecondary(page, state, 'S5n', 'S5nM3932');
    console.log(`  S5n ${JSON.stringify(readState().S5n)}`);
  });

  test('ชุด M4: P4 (มีชื่อ · Visit ER ปิด) + S4 (ไม่ระบุตัวตน · Diagnosis · ปิด Visit) → เชื่อมโยง', { tag: ['@SBH-3932-PREP-M4'] }, async ({ page }) => {
    const authorization = trackAuthorization(page);
    const state = readState();
    await preparePrimary(page, state, 'P4', 'P4M3932');
    await prepareSecondary(page, state, 'S4', 'S4M3932');
    const s4 = state.S4;
    const visit = { hn: s4.hn, vn: s4.vn!, en: s4.en! } as ErVisit;
    if (!done(s4, 'triage')) {
      await gotoVisit(page, visit);
      await triage(page, visit);
      mark(state, 'S4', 'triage');
    }
    if (!done(s4, 'dx')) {
      const dx = await physicianNote(page, visit);
      console.log(`  S4 Diagnosis ${dx}`);
      mark(state, 'S4', 'dx');
    }
    await closeAtCashier(page, state, 'S4');
    await link(page, state, 'S4', 'P4', authorization);
    console.log(JSON.stringify(readState(), null, 2));
  });
});
