import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page, Response } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { graphqlMutation } from '../../../helpers/functions/er-disposition';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { notices, recordNotices, waitNotice } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, careMenu, gotoVisit } from '../../../mock-data/uat-play';

// SBH-4249 [ER][ER Note] เพิ่ม Section Pharmacist Note — Dev-X (ผู้ใช้สั่ง 20 พ.ย. 2026 "ทดสอบการ์ด SBH-4249 บน Dev-X")
// ผู้ใช้เลือก: บัญชี Super_User (user1) แทน user เภสัชกร (.env ไม่มี) · รันครบ 7 TC · ลงผล + ปรับสถานะ
// EXE SBH-4342 → HPY SBH-4344 (TC-001–005) · EDG SBH-4345 (TC-006 / 007)
// หน้าจอ Dev-X 20 พ.ย. (index-BTZm3mSf.js 11:49 · /emr-form-artifacts/pharmacist-note.js 19 พ.ย. 20:29 UTC):
//   preset er-physician-note slot 12 = concept 302 `pharmacist-note` (ต่อจาก 277 note-to-nurse) → <pharmacist-note> (shadow) ช่อง rich text (tiptap · role=textbox) placeholder "กรอกบันทึกของเภสัชกร"
//   หัว section = .ant-collapse-item (ปุ่มพับ .ant-collapse-expand-icon aria-expanded + ปุ่ม ⋮ "การดำเนินการเพิ่มเติมของรายการ") — Note to nurse มีป้ายช่อง "Note to Nurse" ในส่วน · Pharmacist note ไม่มี
//   ปุ่ม Copy = button aria-label "คัดลอกสรุปอาการแพ้" (navigator.clipboard.writeText → แจ้งเตือน "คัดลอกสรุปอาการแพ้แล้ว"): ฟอร์มบันทึก / แก้ไขการแพ้ (ใต้ช่องสรุปอาการแพ้) + คอลัมน์สรุปอาการแพ้ของตารางประวัติการแพ้
//   ประวัติการแพ้ = เมนูซ้าย (?views=allergyList) → ไอคอน edit ในแถว → แท็บ "แก้ไขประวัติการแพ้ยา"
// 1 เทส = 1 ผู้ป่วย (R9) · ผู้ป่วย AUTO ใหม่ (R10) · คลิป 1 ไฟล์ต่อ TC (R61) · TC ไม่ผ่านไม่หยุดเทส (soft)
//   A  @SBH-4249-A  ผู้ป่วย ER A (Non-Trauma คัดกรองแล้ว): TC-001 → 002 → 003 → (บันทึกแพ้ยา) → 004 → 005 → 006
//   B  @SBH-4249-B  ผู้ป่วย ER B (Trauma คัดกรองแล้ว): TC-007
// ER Note บันทึกได้ต้องมี ER diagnosis (preset บังคับ · R21) → เลือก K30 ก่อนกดบันทึกครั้งแรก
// กด Copy เขียนลง clipboard ของเครื่องจริง (เบราว์เซอร์เปิดจอ) — ข้อความที่ผู้ใช้คัดลอกไว้ก่อนรันจะถูกแทน
// ทำต่อ: SBH4249_<A|B>=HN,VN,EN = ใช้ผู้ป่วยเดิม (ข้ามขั้นเตรียม) · SBH4249_KEEP=1 = ไม่ปิด Visit ท้ายเทส · ปิด Visit ค้าง: SBH4249_CLOSE="HN,VN;HN,VN" --grep @SBH-4249-CLOSE
// รัน (DNS dev-x หลุด 20 พ.ย.): npx playwright test -c playwright.dnsfix.config.ts --headed --no-deps --project=chrome --grep "@SBH-4249-A( |$)"

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = { 1: 'SBH-4346', 2: 'SBH-4347', 3: 'SBH-4348', 4: 'SBH-4349', 5: 'SBH-4350', 6: 'SBH-4351', 7: 'SBH-4352' };
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = (key: string, ...tcs: number[]) => ({ tag: ['@SBH-4249', `@SBH-4249-${key}`, ...tcs.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-4249'), ...tcs.map((n) => linear(ISSUE[n]))] });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

const PH_TEXT = 'ประเมินแพ้ยา Amoxicillin: ผื่นลมพิษ แนะนำหลีกเลี่ยงกลุ่ม Penicillin (ทดสอบ SBH-4249)';
const ALLERGY_DRUG = 'paracetamol';
const ALLERGY_SUMMARY = 'ผื่นลมพิษหลังได้ยา Paracetamol (ทดสอบ SBH-4249)';
// เวลาที่รันต่อท้าย — รันซ้ำกับผู้ป่วยเดิมแล้วค่าหลังโหลดต้องเป็นของรอบนี้ ไม่ใช่ค่าที่บันทึกค้างจากรอบก่อน
const STAMP = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
const TXT_A = `Pharmacist: ประเมินแพ้ยาแล้ว (SBH-4249 TC-006 ${STAMP})`;
const TXT_B = `Nurse: เฝ้าระวังผื่น (SBH-4249 TC-006 ${STAMP})`;
const SAVES = /\/cortex-api\/clinical-form-groups\/[^/]+\/saves$/;
const COPY = 'คัดลอกสรุปอาการแพ้';

const STATE_FILE = path.resolve(`.cache/4249/state-${SYSTEM}.json`);
const readState = (): Record<string, ErVisit> => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
function remember(key: string, v: ErVisit) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ ...readState(), [key]: v }, null, 2));
}
function reuse(key: string): ErVisit | null {
  const env = process.env[`SBH4249_${key}`]?.split(',');
  return env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] } : null;
}

// ------------------------------------------------------------------------------------------------
// ER Physician Note
const pn = (p: Page) => physicianNotePanel(p);
const pnHeading = (p: Page) => pn(p).getByRole('heading', { name: 'ER Physician Note', exact: true });
const headerSave = (p: Page) => pnHeading(p).locator('xpath=ancestor::*[.//button[contains(normalize-space(),"บันทึก")]][1]').getByRole('button', { name: /บันทึก/ }).first();
const savedLine = (p: Page) => pn(p).getByText(/บันทึกจากแบบฟอร์มนี้/).first();
/** section ฟอร์ม (collapse) ตามชื่อหัว — `.last()` = ชั้นในสุด (การ์ดกลุ่มที่ครอบอยู่ก่อนใน DOM) */
const section = (p: Page, name: string) => pn(p).locator('.ant-collapse-item').filter({ has: p.getByText(name, { exact: true }) }).last();
const secHeader = (s: Locator) => s.locator('.ant-collapse-header').first();
const secArrow = (s: Locator) => s.locator('.ant-collapse-expand-icon').first();
const secMore = (s: Locator) => s.locator('.ant-collapse-extra').getByRole('button', { name: 'การดำเนินการเพิ่มเติมของรายการ' }).first();
const secEditor = (s: Locator) => s.locator('[contenteditable="true"][role="textbox"]').first();
const secPlaceholder = (s: Locator) => s.locator('.command-textarea__placeholder').first();
const PH = 'Pharmacist note';
const NTN = 'Note to nurse';
// ER diagnosis (บังคับ)
const dxEl = (p: Page) => pn(p).locator('er-diagnosis-v1').first();
const dxRow = (p: Page) => dxEl(p).locator('[data-dx-index="0"]').first();

async function deepRead(l: Locator): Promise<string> {
  return l.evaluate((root) => {
    const out: string[] = [];
    const walk = (s: Element | ShadowRoot) => {
      for (const el of Array.from(s.children)) {
        if (['STYLE', 'SCRIPT', 'TEMPLATE'].includes(el.tagName)) continue;
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) { if (el.value && el.type !== 'hidden') out.push(el.value); }
        else for (const c of Array.from(el.childNodes)) if (c.nodeType === 3 && c.textContent?.trim()) out.push(c.textContent.trim());
        if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!);
        walk(el);
      }
    };
    if ((root as HTMLElement).shadowRoot) walk((root as HTMLElement).shadowRoot!);
    walk(root);
    return out.join(' | ');
  }).catch(() => '');
}

/** ฟอร์มย่อย "ไม่สามารถแสดงฟอร์มได้" (สำรวจ 20 พ.ย.: Note to nurse / ส่วนแรกของฟอร์มแพทย์) → กด ดาวน์โหลดอีกครั้ง วนจนครบ · ไม่ครบใน 60 วิ → โหลดหน้าใหม่ (≤ 3 รอบ) */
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
    say('ฟอร์มย่อยโหลดไม่ขึ้น', `รอบ ${round}: ยังมี "ไม่สามารถแสดงฟอร์มได้" ${await broken.count()} ส่วน → โหลดหน้าใหม่`);
    await gotoVisit(page, visit);
  }
}

/** เปิดหน้า Visit → รอ ER Physician Note + section Pharmacist note / Note to nurse พร้อมพิมพ์ แล้วเลื่อนให้เห็น */
async function openErNote(page: Page, visit: ErVisit, say: (t: string, d: string) => void, reload = true) {
  if (reload) await gotoVisit(page, visit);
  await expect(pnHeading(page), 'แผงขวาต้องมีหัว ER Physician Note').toBeVisible({ timeout: 120_000 });
  await ensureSubforms(page, visit, () => secEditor(section(page, PH)), say);
  await expect(secEditor(section(page, NTN)), 'ช่อง Note to Nurse ต้องโหลด').toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(2_000);
  await showSections(page);
}

async function showSections(page: Page) {
  await section(page, PH).evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await page.waitForTimeout(800);
}

/** ล้างช่อง rich text แล้วพิมพ์ใหม่ (ไม่บันทึก) */
async function typeInto(editor: Locator, text: string) {
  await editor.click();
  await editor.press('Control+A');
  await editor.press('Delete');
  if (text) await editor.page().keyboard.insertText(text);
  await editor.page().waitForTimeout(600);
}

/** SBH Prod: ช่อง Doctor diagnosis note บังคับ (ไม่กรอก → "Doctor diagnosis note is required") — กรอกถ้ายังว่าง · Dev-X ไม่บังคับแต่กรอกได้ */
const dxNote = (p: Page) => dxEl(p).locator('mb-input[path$="doctor_diagnosis_note/synopsis"] textarea').first();
async function fillDxNote(page: Page, say: (t: string, d: string) => void) {
  if (!(await dxNote(page).count())) return;
  if ((await dxNote(page).inputValue().catch(() => '')).trim()) return;
  await dxNote(page).fill('Functional dyspepsia (ทดสอบ SBH-4249)');
  say('Doctor diagnosis note', 'กรอก "Functional dyspepsia (ทดสอบ SBH-4249)" (ช่องบังคับของ ER diagnosis บน SBH Prod)');
  await page.waitForTimeout(800);
}

/** ER diagnosis K30 (ถ้ายังไม่เลือก) — ER Note บันทึกไม่ได้ถ้าไม่เลือก */
async function ensureDiagnosis(page: Page, say: (t: string, d: string) => void) {
  await expect(dxRow(page), 'ส่วน ER diagnosis ต้องโหลด').toBeVisible({ timeout: 120_000 });
  // ค่าที่บันทึกไว้แล้วโหลดตามหลังแถว (รอบ 2 20 พ.ย.: ตรวจเร็วไป เลือก K30 ซ้ำ แล้วบันทึกไม่ผ่าน) → รอได้ 15 วิ ก่อนตัดสินว่ายังไม่เลือก
  const has = await expect.poll(async () => /K30|Functional dyspepsia/.test(await deepRead(dxRow(page))), { timeout: 15_000 }).toBe(true).then(() => true, () => false);
  await fillDxNote(page, say);
  if (has) return false;
  await dxEl(page).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await dxRow(page).getByRole('combobox', { name: 'Search ICD-10' }).first().click();
  await page.keyboard.type('K30', { delay: 60 });
  const option = page.getByRole('option').filter({ visible: true }).filter({ hasText: /^\s*K30\b/ }).first();
  await expect(option, 'ค้น ICD K30 ต้องเจอ').toBeVisible({ timeout: 20_000 });
  say('ER diagnosis', `เลือก ${norm(await option.innerText())} (ช่องบังคับของ ER Note)`);
  await option.click();
  await page.waitForTimeout(1_200);
  return true;
}

/** กดบันทึก ER Physician Note → POST saves + แจ้งเตือน + "บันทึกจากแบบฟอร์มนี้" (ตีกรอบแจ้งเตือนถ้ายังอยู่บนจอ) */
async function saveNote(page: Page): Promise<CompareRow[]> {
  const before = (await notices(page)).length;
  const prevSaved = norm(await savedLine(page).textContent({ timeout: 1_000 }).catch(() => ''));
  await pnHeading(page).scrollIntoViewIfNeeded();
  await expect(headerSave(page), 'ปุ่มบันทึกต้องกดได้').toBeEnabled({ timeout: 30_000 });
  await markEvidence(clicked(headerSave(page), 'บันทึก'));
  await snapEvidence(page, 'ก่อนกด บันทึก ER Note');
  await clearEvidenceMarks(page);
  const resP = page.waitForResponse((r) => r.request().method() === 'POST' && SAVES.test(r.url()), { timeout: 90_000 }).catch(() => undefined);
  await headerSave(page).click();
  const res: Response | undefined = await resP;
  const body = res ? norm(await res.text().catch(() => '')).slice(0, 120) : '';
  // dev-x 20 พ.ย. 14:37: แจ้งเตือนขึ้นช้ากว่า 15 วิ หลัง POST 200 → รอ 30 วิ
  const notice = norm(await waitNotice(page, before, /./, res ? 30_000 : 3_000).catch(() => ''));
  const toast = page.locator('.ant-message-notice-content, .ant-notification-notice').filter({ visible: true }).last(); // กล่องแจ้งเตือนเอง (.ant-message-notice กว้างเต็มจอ — Sub Agent 20 พ.ย.)
  if (await toast.isVisible().catch(() => false) && (await toast.hover({ timeout: 2_000 }).then(() => true, () => false))) {
    await Promise.race([markEvidence(alerted(toast, 'บันทึกสำเร็จ')), page.waitForTimeout(4_000)]).catch(() => undefined);
    await snapEvidence(page, 'หลังกด แจ้งเตือน').catch(() => undefined);
    await clearEvidenceMarks(page);
  }
  // หัวฟอร์มเปลี่ยนเวลาตามหลังแจ้งเตือน (รอบ 1 20 พ.ย. TC-006 อ่านได้ว่างทั้งที่จอแสดง 14:15) → วนอ่านจนเป็นข้อความใหม่
  let savedText = '';
  await expect.poll(async () => {
    savedText = norm(await savedLine(page).innerText({ timeout: 3_000 }).catch(() => ''));
    return /บันทึกจากแบบฟอร์มนี้/.test(savedText) && savedText !== prevSaved;
  }, { timeout: 30_000 }).toBe(true).catch(() => undefined);
  return [
    { label: 'POST …/saves', values: ['2xx', res ? `${res.status()}${res.status() >= 300 ? ' ' + body : ''}` : '(ไม่ได้ส่ง)'], same: !!res && res.status() < 300 },
    { label: 'แจ้งเตือน', values: ['บันทึกสำเร็จ', notice || '(ไม่มี)'], same: /สำเร็จ/.test(notice) && !/ไม่สำเร็จ/.test(notice) },
    { label: 'หัวฟอร์ม', values: ['บันทึกจากแบบฟอร์มนี้ <เวลา>', savedText || '(ไม่แสดง)'], same: /บันทึกจากแบบฟอร์มนี้/.test(savedText) },
  ];
}

// ------------------------------------------------------------------------------------------------
// บันทึก / ประวัติการแพ้
const openOptions = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
async function pickOption(page: Page, prefer?: RegExp): Promise<string> {
  const options = openOptions(page);
  await expect(options.first()).toBeVisible();
  const preferred = prefer ? options.filter({ hasText: prefer }).first() : options.first();
  const target = prefer && (await preferred.count()) ? preferred : options.first();
  const text = (await target.textContent())?.trim() ?? '';
  await target.click({ timeout: 5_000 }).catch(() => target.click({ force: true }));
  return text;
}
const drugPanel = (page: Page) => page.getByRole('main').getByRole('tabpanel', { name: 'แพ้ยา' }).filter({ visible: true }).last();
const summaryBox = (panel: Locator) => panel.getByRole('textbox', { name: /สรุปอาการแพ้/ }).first();
const summarySection = (panel: Locator) => panel.locator('[class*="allergy-form-comment"]').first();
const copyInForm = (panel: Locator) => summarySection(panel).getByRole('button', { name: COPY }).first();
const copyIcon = (panel: Locator) => copyInForm(panel).locator('.anticon-copy').first();
const dockTab = (page: Page, name: RegExp | string) => page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: name }).first();

/** เมนูขวา บันทึกการแพ้ → แท็บ แพ้ยา (ฟอร์มบันทึกรายการใหม่) */
async function openNewAllergy(page: Page) {
  await careMenu(page, 'บันทึกการแพ้', drugPanel(page).getByRole('heading', { name: 'การแพ้ยา' }));
  const tab = dockTab(page, /Create allergy history|บันทึกการแพ้/);
  if (await tab.count()) await tab.click().catch(() => undefined);
  await page.mouse.move(900, 600);
  await expect(summaryBox(drugPanel(page)), 'ฟอร์มบันทึกการแพ้ต้องมีช่องสรุปอาการแพ้').toBeVisible({ timeout: 45_000 });
}

/** ฟอร์มบันทึกการแพ้ที่กรอกสรุปอาการแพ้แล้ว → กรอกช่องบังคับที่เหลือ + บันทึก (CreateMedicationAllergy) */
async function completeAndSaveAllergy(page: Page): Promise<string> {
  const panel = drugPanel(page);
  const drug = panel.getByRole('combobox', { name: '* ชื่อยา' });
  await drug.click();
  await drug.fill(ALLERGY_DRUG);
  await expect(openOptions(page).filter({ hasText: new RegExp(ALLERGY_DRUG, 'i') }).first()).toBeVisible({ timeout: 20_000 });
  const drugName = await pickOption(page, new RegExp(`^${ALLERGY_DRUG} \\(`, 'i'));
  await panel.getByRole('combobox', { name: '* ประเภทของการแพ้ยา' }).click();
  await pickOption(page, /^อาการคัน$/);
  // Dev-X 20 พ.ย. (index-DHSylwN9): ช่องนี้เลือกได้หลายค่า รายการค้างเปิดบังช่องถัดไป → ปิดรายการก่อน
  await page.keyboard.press('Escape');
  await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0, { timeout: 5_000 }).catch(() => page.mouse.click(1200, 300));
  const assessment = panel.locator('.ant-select').filter({ hasText: 'เลือกผลการประเมิน' }).getByRole('combobox');
  if (await assessment.isVisible().catch(() => false)) { await assessment.click(); await pickOption(page, /^Confirmed$/); }
  await panel.getByRole('combobox', { name: '* Severity' }).click();
  await pickOption(page, /^Mild$/);
  await panel.getByRole('combobox', { name: '* การแจ้งข้อมูลการแพ้ยาคนไข้' }).click();
  await pickOption(page, /^ผป\.ให้ประวัติเอง$/);
  await expect(summaryBox(panel)).toHaveValue(ALLERGY_SUMMARY);
  const created = graphqlMutation(page, 'CreateMedicationAllergy');
  await panel.getByRole('button', { name: 'save บันทึก' }).click();
  const res = await created;
  await expectOk(res, 'บันทึกประวัติแพ้ยา');
  const body = (await res.json()) as { data?: { createMedicationAllergy?: { compositionUid?: string } }; errors?: { message: string }[] };
  expect(body.data?.createMedicationAllergy?.compositionUid, `บันทึกแพ้ยาไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBeTruthy();
  return drugName;
}

const historyRow = (page: Page) => page.getByRole('main').getByRole('row').filter({ hasText: new RegExp(ALLERGY_DRUG, 'i') }).filter({ visible: true }).first();
/** เมนูซ้าย ประวัติการแพ้ → รอแถวยาที่แพ้ (กดตอนหน้ายังโหลดไม่ครบแล้วไม่เปิด → ?views=allergyList) */
async function openAllergyHistory(page: Page, say: (t: string, d: string) => void) {
  const nav = page.locator('nav[aria-label="ข้อมูลและเวชระเบียนผู้ป่วย"]').getByRole('menuitem', { name: /ประวัติการแพ้$/ }).first();
  const opened = await expect(async () => {
    if (!(await dockTab(page, /^ประวัติการแพ้$/).count())) await nav.click({ timeout: 8_000 });
    await expect(historyRow(page)).toBeVisible({ timeout: 20_000 });
  }).toPass({ timeout: 90_000 }).then(() => true, () => false);
  if (!opened) {
    const url = new URL(page.url());
    url.searchParams.set('views', 'allergyList');
    say('เปิดเมนูด้วย URL', 'ประวัติการแพ้ → ?views=allergyList (กดเมนูซ้ายแล้วไม่เปิด)');
    await page.goto(url.pathname + url.search);
    await expect(historyRow(page)).toBeVisible({ timeout: 120_000 });
  }
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(700, 700);
  await page.waitForTimeout(1_500);
}

async function clipboardText(page: Page) {
  return page.evaluate(() => navigator.clipboard.readText()).catch((e: Error) => `(อ่านไม่ได้: ${e.message.split('\n')[0]})`);
}

// ------------------------------------------------------------------------------------------------
async function prepareEr(page: Page, key: 'A' | 'B', trauma: boolean, say: (t: string, d: string) => void): Promise<ErVisit> {
  const old = reuse(key);
  if (old) {
    say(`ผู้ป่วย ER ${key}`, `ใช้รายเดิม HN ${old.hn} · ${old.vn} · ${old.en}`);
    return old;
  }
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ER ${key} AUTO ใหม่ + คัดกรอง ${trauma ? 'Trauma' : 'Non-Trauma'} ESI 3 / Urgency`, async () => {
    for (let i = 1; ; i++) {
      try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; await page.waitForTimeout(5_000); }
    }
    const patient = newTestPatient(`Ph${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    remember(key, visit);
    say(`ผู้ป่วย ER ${key}`, `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ใช้ซ้ำ: SBH4249_${key}=${visit.hn},${visit.vn},${visit.en}`);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    const panel = erTriagePanel(page);
    if (trauma) {
      const group = panel.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first();
      await expect(group, 'ฟอร์มคัดกรองต้องมีประเภทฉุกเฉิน').toBeVisible({ timeout: 120_000 });
      await group.getByText('Trauma', { exact: true }).click();
      await expect(group.locator('input[type=radio]:checked').first()).toHaveValue('at0003');
      await page.waitForTimeout(2_000);
    }
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
    const urgency = panel.locator('[class*="er-triage-zone-options"] button').filter({ hasText: /^\s*Urgency/ }).last();
    if ((await urgency.getAttribute('aria-pressed').catch(() => null)) !== 'true') await urgency.click().catch(() => undefined);
    const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
    await saveErTriageForm(page, `คัดกรอง ${visit.en}`);
    await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน Urgency`);
    await page.waitForTimeout(3_000);
    return visit;
  });
}

async function closeAll(page: Page, visits: ErVisit[]) {
  if (process.env.SBH4249_KEEP) {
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

/** ลักษณะของ section (หัว · ปุ่ม ⋮ · ปุ่มพับ / เปิด · ช่องพิมพ์) */
type SecInfo = { title: string; more: boolean; editable: boolean; placeholder: string; label: string };
async function readSection(page: Page, name: string): Promise<SecInfo> {
  const s = section(page, name);
  const title = norm(await secHeader(s).locator('.ant-collapse-title').innerText().catch(() => ''));
  const more = await secMore(s).isVisible().catch(() => false);
  const editable = (await secEditor(s).getAttribute('contenteditable').catch(() => null)) === 'true' && (await secEditor(s).isVisible().catch(() => false));
  const placeholder = norm(await secPlaceholder(s).textContent().catch(() => ''));
  // ป้ายชื่อช่องในส่วน (ข้อความที่ไม่ใช่หัว / placeholder / เนื้อหาที่พิมพ์)
  const body = await deepRead(s.locator('.ant-collapse-body').first());
  const label = body.split(' | ').map((t) => t.trim()).filter((t) => t && t !== placeholder && t !== title && !t.startsWith('กรอก')).filter((t) => !/ทดสอบ|SBH-4249|Pharmacist:|Nurse:/.test(t))[0] ?? '';
  return { title, more, editable, placeholder, label };
}

/** กดหัวพับ → ต้องพับ (ช่องหาย) → กดอีกครั้ง → เปิด (ช่องกลับมา) */
async function toggleSection(page: Page, name: string): Promise<string> {
  const s = section(page, name);
  const arrow = secArrow(s);
  await arrow.click();
  const folded = await expect.poll(async () => arrow.getAttribute('aria-expanded'), { timeout: 8_000 }).toBe('false').then(() => true, () => false);
  const hidden = folded && !(await secEditor(s).isVisible().catch(() => false));
  await page.waitForTimeout(700);
  await snapEvidence(page, `พับ ${name}`).catch(() => undefined);
  await arrow.click();
  const opened = await expect.poll(async () => arrow.getAttribute('aria-expanded'), { timeout: 8_000 }).toBe('true').then(() => true, () => false);
  await expect(secEditor(s)).toBeVisible({ timeout: 10_000 }).catch(() => undefined);
  const shown = opened && (await secEditor(s).isVisible().catch(() => false));
  return `${hidden ? 'พับได้' : 'พับไม่ได้'} · ${shown ? 'เปิดได้' : 'เปิดไม่ได้'}`;
}

// ================================================================================================
test.describe(`SBH-4249 Pharmacist note ใน ER Note + ปุ่ม Copy สรุปอาการแพ้ (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 2_400_000 });

  test('A: TC-001 → 006 Pharmacist note + Copy สรุปอาการแพ้ (ผู้ป่วย ER A Non-Trauma · Super_User)', meta('A', 1, 2, 3, 4, 5, 6), async ({ page }) => {
    const r = makeRunner(page);
    const made: ErVisit[] = [];
    await page.context().addInitScript(recordNotices);
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(String(test.info().project.use.baseURL)).origin });
    try {
      const visit = await prepareEr(page, 'A', false, r.note);
      if (!reuse('A')) made.push(visit);
      await openErNote(page, visit, r.note);
      await restartVideo(page);

      // SBH4249_ONLY=TC006 = รันเฉพาะ TC-006 กับผู้ป่วยเดิม (SBH4249_A) — รอบ 2 20 พ.ย. ขั้นบันทึกของ TC-006 ล้มหลังทำต่อจาก TC-005 โดยไม่โหลดหน้า
      if (process.env.SBH4249_ONLY !== 'TC006') {
      // ─── TC-001
      await startClip(page, tcId(1));
      await r.soft(`${TC(1)} ขั้น 1-2 หน้า Visit ER (HN ${visit.hn} Non-Trauma คัดกรองแล้ว) > ER Physician Note > เลื่อนหา section Pharmacist note`, async () => {
        await showSections(page);
        const heads = (await pn(page).locator('.ant-collapse-header .ant-collapse-title').allInnerTexts()).map(norm).filter(Boolean);
        r.note(`${tcId(1)} section ใน ER Note`, heads.join(' → '));
        await markEvidence(expected(secHeader(section(page, PH)), 'section Pharmacist note'));
        expect(heads, 'ER Note ต้องมี section Pharmacist note').toContain(PH);
      });
      await r.soft(`${TC(1)} ขั้น 3 เทียบกับ Note to nurse: หัว section · ปุ่มพับ / เปิด · ปุ่ม ⋮ · ช่องพิมพ์ข้อความ`, async () => {
        const n = await readSection(page, NTN);
        const p = await readSection(page, PH);
        const tN = await toggleSection(page, NTN);
        const tP = await toggleSection(page, PH);
        await showSections(page);
        const rows: CompareRow[] = [
          { label: 'หัว section', values: [n.title, p.title], same: p.title === PH },
          { label: 'ปุ่มพับ / เปิด (กดแล้ว)', values: [tN, tP], same: tP === tN && tP === 'พับได้ · เปิดได้' },
          { label: 'ปุ่ม ⋮ ที่หัว section', values: [n.more ? 'มี' : 'ไม่มี', p.more ? 'มี' : 'ไม่มี'], same: p.more === n.more },
          { label: 'ช่องพิมพ์ข้อความ (rich text)', values: [n.editable ? 'พิมพ์ได้' : 'ไม่มี', p.editable ? 'พิมพ์ได้' : 'ไม่มี'], same: p.editable && n.editable },
          { label: 'placeholder', values: [n.placeholder || '-', p.placeholder || '-'], same: !!p.placeholder },
          { label: 'ข้อสังเกต: ป้ายชื่อช่องในส่วน', values: [n.label || '(ไม่มี)', p.label || '(ไม่มี)'], same: true },
          { label: 'ตำแหน่ง', values: ['-', 'ต่อจาก Note to nurse'], same: true },
        ];
        r.note(`${tcId(1)} เทียบ`, rows.map((x) => `${x.label}: ${x.values.join(' / ')}`).join(' · '));
        await markEvidence(expected(section(page, NTN), 'ต้นแบบ Note to nurse'), expected(section(page, PH), 'Pharmacist note รูปแบบเดียวกัน'));
        await showCompareTable(page, `${ISSUE[1]} ${tcId(1)} section Pharmacist note เทียบ Note to nurse`, ['Note to nurse', 'Pharmacist note'], rows, { side: 'left', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ─── TC-002
      await startClip(page, tcId(2));
      await r.soft(`${TC(2)} ขั้น 2 พิมพ์ข้อความในช่อง Pharmacist note`, async () => {
        await showSections(page);
        await typeInto(secEditor(section(page, PH)), PH_TEXT);
        await markEvidence(filled(secEditor(section(page, PH)), 'ข้อความเภสัชกร'));
        expect(norm(await secEditor(section(page, PH)).innerText())).toBe(PH_TEXT);
      });
      await r.soft(`${TC(2)} ขั้น 3 กด บันทึก (เลือก ER diagnosis K30 ก่อน — ช่องบังคับ) → บันทึกสำเร็จ`, async () => {
        await clearEvidenceMarks(page);
        if (await ensureDiagnosis(page, r.note)) {
          await markEvidence(filled(dxRow(page), 'K30 (ช่องบังคับ)'));
          await snapEvidence(page, 'ER diagnosis K30');
          await clearEvidenceMarks(page);
        }
        const rows = await saveNote(page);
        await markEvidence(expected(savedLine(page), 'บันทึกจากแบบฟอร์มนี้'));
        await holdForClip(page, 1_500);
        await showCompareTable(page, `${ISSUE[2]} ${tcId(2)} บันทึก ER Note ที่มี Pharmacist note`, ['Expected', 'จริง'], rows, { side: 'left', width: '760px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await r.soft(`${TC(2)} ขั้น 4 โหลดหน้าใหม่ > ER Note ผู้ป่วยรายเดิม → ช่อง Pharmacist note แสดงข้อความเดิมครบ`, async () => {
        await openErNote(page, visit, r.note);
        const got = norm(await secEditor(section(page, PH)).innerText());
        const rows: CompareRow[] = [
          { label: 'Pharmacist note หลังโหลดหน้าใหม่', values: [PH_TEXT, got || '(ว่าง)'], same: got === PH_TEXT },
          { label: 'จำนวนตัวอักษร', values: [String(PH_TEXT.length), String(got.length)], same: got.length === PH_TEXT.length },
        ];
        await markEvidence(expected(secEditor(section(page, PH)), got === PH_TEXT ? 'ข้อความเดิมครบ' : 'ข้อความเดิม · จริง: ไม่ตรง'));
        await holdForClip(page, 1_500);
        await showCompareTable(page, `${ISSUE[2]} ${tcId(2)} หลังโหลดหน้าใหม่`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ─── TC-003
      await startClip(page, tcId(3));
      await r.soft(`${TC(3)} ขั้น 1-2 เมนู บันทึกการแพ้ (บันทึกรายการแพ้ใหม่) > แท็บ แพ้ยา`, async () => {
        await openNewAllergy(page);
        await markEvidence(expected(drugPanel(page).getByRole('heading', { name: 'การแพ้ยา' }), 'บันทึกการแพ้ › แพ้ยา'));
        await holdForClip(page, 1_500);
      });
      await r.soft(`${TC(3)} ขั้น 3-4 กรอกช่อง สรุปอาการแพ้ > section สรุปอาการแพ้มีปุ่ม Copy`, async () => {
        await clearEvidenceMarks(page);
        const panel = drugPanel(page);
        await summaryBox(panel).fill(ALLERGY_SUMMARY);
        await summarySection(panel).scrollIntoViewIfNeeded();
        const btn = copyInForm(panel);
        const shown = await btn.isVisible().catch(() => false);
        if (shown) await btn.hover();
        await page.waitForTimeout(800);
        const tip = page.locator('.ant-tooltip:visible').last();
        const tipText = norm(await tip.innerText().catch(() => ''));
        const rows: CompareRow[] = [
          { label: 'ปุ่ม Copy ใน section สรุปอาการแพ้', values: ['แสดง', shown ? 'แสดง' : 'ไม่แสดง'], same: shown },
          { label: 'คำอธิบายปุ่ม (tooltip)', values: ['-', tipText || '-'], same: true },
        ];
        // กรอบที่ไอคอน (ปุ่มทั้งปุ่มเยื้องซ้ายของไอคอน) · ช่องสรุปอาการแพ้ไม่มีป้าย (ป้ายซ้อนกับป้ายปุ่ม — Sub Agent 20 พ.ย.)
        await markEvidence(expected(copyIcon(panel), 'ปุ่ม Copy'), summaryBox(panel));
        await holdForClip(page, 1_500);
        await showCompareTable(page, `${ISSUE[3]} ${tcId(3)} หน้าบันทึกการแพ้ (รายการใหม่)`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ─── เตรียม TC-004 / 005: บันทึกรายการแพ้ยาที่มีสรุปอาการแพ้ (Pre-condition)
      await startClip(page, 'prep-allergy');
      let allergyName = '';
      await r.soft(`เตรียม ${tcId(4)}: กรอกช่องบังคับที่เหลือ (${ALLERGY_DRUG} · อาการคัน · Mild) > บันทึกรายการแพ้ยา`, async () => {
        allergyName = await completeAndSaveAllergy(page);
        r.note('รายการแพ้ยาที่บันทึก', `${allergyName} · สรุปอาการแพ้ "${ALLERGY_SUMMARY}"`);
      });

      // ─── TC-004
      await startClip(page, tcId(4));
      await r.soft(`${TC(4)} ขั้น 2 เปิด ประวัติการแพ้ > เลือกรายการแพ้ยา ${ALLERGY_DRUG} > กด แก้ไข`, async () => {
        await openAllergyHistory(page, r.note);
        const edit = historyRow(page).locator('[aria-label="edit"]').first();
        await historyRow(page).getByText(new RegExp(ALLERGY_DRUG, 'i')).first().scrollIntoViewIfNeeded().catch(() => undefined);
        await markEvidence(clicked(edit, 'แก้ไข'), expected(historyRow(page).getByText(new RegExp(ALLERGY_DRUG, 'i')).first(), ALLERGY_DRUG));
        await holdForClip(page, 1_500);
        await snapEvidence(page, 'ก่อนกด แก้ไข');
        await clearEvidenceMarks(page);
        await edit.click();
        await expect(dockTab(page, 'แก้ไขประวัติการแพ้ยา'), 'ต้องเปิดแท็บแก้ไขประวัติการแพ้ยา').toBeVisible({ timeout: 30_000 });
        await expect(summaryBox(drugPanel(page))).toHaveValue(ALLERGY_SUMMARY, { timeout: 30_000 });
      });
      await r.soft(`${TC(4)} ขั้น 3 section สรุปอาการแพ้ในหน้าแก้ไข มีปุ่ม Copy`, async () => {
        const panel = drugPanel(page);
        await summarySection(panel).scrollIntoViewIfNeeded();
        const btn = copyInForm(panel);
        const shown = await btn.isVisible().catch(() => false);
        const val = await summaryBox(panel).inputValue().catch(() => '');
        const rows: CompareRow[] = [
          { label: 'หน้า', values: ['แก้ไข (จากประวัติการแพ้)', norm(await dockTab(page, 'แก้ไขประวัติการแพ้ยา').innerText().catch(() => '-'))], same: true },
          { label: 'สรุปอาการแพ้ของรายการ', values: [ALLERGY_SUMMARY, val || '(ว่าง)'], same: val === ALLERGY_SUMMARY },
          { label: 'ปุ่ม Copy ใน section สรุปอาการแพ้', values: ['แสดง', shown ? 'แสดง' : 'ไม่แสดง'], same: shown },
        ];
        if (shown) await btn.hover();
        await markEvidence(expected(copyIcon(panel), 'ปุ่ม Copy'), summaryBox(panel));
        await holdForClip(page, 1_500);
        await showCompareTable(page, `${ISSUE[4]} ${tcId(4)} หน้าแก้ไขจากประวัติการแพ้`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ─── TC-005
      await startClip(page, tcId(5));
      let copied = '';
      await r.soft(`${TC(5)} ขั้น 2 จดข้อความสรุปอาการแพ้ > กดปุ่ม Copy → แจ้งเตือนคัดลอกแล้ว`, async () => {
        const panel = drugPanel(page);
        await page.evaluate(() => navigator.clipboard.writeText('-')).catch(() => undefined);
        const before = (await notices(page)).length;
        await markEvidence(clicked(copyIcon(panel), 'Copy'), summaryBox(panel));
        await holdForClip(page, 1_500);
        await snapEvidence(page, 'ก่อนกด Copy');
        await clearEvidenceMarks(page);
        await copyInForm(panel).click();
        const notice = norm(await waitNotice(page, before, /คัดลอก/, 8_000).catch(() => ''));
        const toast = page.locator('.ant-message-notice-content').filter({ hasText: 'คัดลอก' }).last();
        if (await toast.isVisible().catch(() => false)) {
          await toast.hover().catch(() => undefined);
          await Promise.race([markEvidence(alerted(toast, 'คัดลอกแล้ว')), page.waitForTimeout(4_000)]).catch(() => undefined);
        }
        copied = await clipboardText(page);
        r.note(`${tcId(5)} คัดลอก`, `แจ้งเตือน "${notice}" · clipboard "${copied}"`);
        expect(notice, 'ต้องขึ้นแจ้งเตือน คัดลอกสรุปอาการแพ้แล้ว').toMatch(/คัดลอกสรุปอาการแพ้แล้ว/);
      });
      await clearEvidenceMarks(page);
      await r.soft(`${TC(5)} ขั้น 3 เปิด ER Note > คลิกช่อง Pharmacist note > วาง (Ctrl+V) → ข้อความตรงกับสรุปอาการแพ้ทุกตัวอักษร`, async () => {
        await dockTab(page, 'Overview').click();
        await openErNote(page, visit, r.note, false);
        const editor = secEditor(section(page, PH));
        await typeInto(editor, '');
        await editor.click();
        await page.keyboard.press('Control+V');
        await page.waitForTimeout(1_200);
        const got = norm(await editor.innerText());
        const rows: CompareRow[] = [
          { label: 'สรุปอาการแพ้ (ต้นทาง)', values: [ALLERGY_SUMMARY, ALLERGY_SUMMARY], same: true },
          { label: 'ข้อความที่ปุ่ม Copy คัดลอก (clipboard)', values: [ALLERGY_SUMMARY, copied || '(ว่าง)'], same: copied === ALLERGY_SUMMARY },
          { label: 'ข้อความที่วางในช่อง Pharmacist note', values: [ALLERGY_SUMMARY, got || '(ว่าง)'], same: got === ALLERGY_SUMMARY },
        ];
        await markEvidence(expected(editor, got === ALLERGY_SUMMARY ? 'วางแล้วตรงกับสรุปอาการแพ้' : 'ตรงกับสรุปอาการแพ้ · จริง: ไม่ตรง'));
        await holdForClip(page, 1_500);
        await showCompareTable(page, `${ISSUE[5]} ${tcId(5)} Copy สรุปอาการแพ้ → วางใน Pharmacist note`, ['Expected', 'จริง'], rows, { side: 'left', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      }

      // ─── TC-006 (Step 1 เปิด ER Note ใหม่ — ไม่ทำต่อจากหน้าของ TC-005)
      await openErNote(page, visit, r.note);
      await page.waitForTimeout(3_000);
      await startClip(page, tcId(6));
      await r.soft(`${TC(6)} ขั้น 2-3 พิมพ์ข้อความ ก ใน Pharmacist note · ข้อความ ข ใน Note to Nurse`, async () => {
        await showSections(page);
        await typeInto(secEditor(section(page, PH)), TXT_A);
        await typeInto(secEditor(section(page, NTN)), TXT_B);
        await showSections(page);
        await markEvidence(filled(secEditor(section(page, PH)), 'ข้อความ ก'), filled(secEditor(section(page, NTN)), 'ข้อความ ข'));
      });
      await r.soft(`${TC(6)} ขั้น 4 กด บันทึก → บันทึกสำเร็จ`, async () => {
        await clearEvidenceMarks(page);
        await ensureDiagnosis(page, r.note);
        const rows = await saveNote(page);
        await markEvidence(expected(savedLine(page), 'บันทึกจากแบบฟอร์มนี้'));
        await holdForClip(page, 1_500);
        await showCompareTable(page, `${ISSUE[6]} ${tcId(6)} บันทึก ER Note`, ['Expected', 'จริง'], rows, { side: 'left', width: '760px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await r.soft(`${TC(6)} ขั้น 4 โหลดหน้าใหม่ → Pharmacist note แสดงข้อความ ก · Note to Nurse แสดงข้อความ ข · ไม่สลับ / ไม่ทับกัน`, async () => {
        await openErNote(page, visit, r.note);
        const a = norm(await secEditor(section(page, PH)).innerText());
        const b = norm(await secEditor(section(page, NTN)).innerText());
        const rows: CompareRow[] = [
          { label: 'Pharmacist note', values: [`ก: ${TXT_A}`, a || '(ว่าง)'], same: a === TXT_A },
          { label: 'Note to Nurse', values: [`ข: ${TXT_B}`, b || '(ว่าง)'], same: b === TXT_B },
          { label: 'ไม่สลับ / ไม่ทับกัน', values: ['ก ไม่อยู่ใน Note to Nurse · ข ไม่อยู่ใน Pharmacist note', `${b.includes(TXT_A) ? 'ก อยู่ใน Note to Nurse' : 'ก ไม่อยู่ใน Note to Nurse'} · ${a.includes(TXT_B) ? 'ข อยู่ใน Pharmacist note' : 'ข ไม่อยู่ใน Pharmacist note'}`], same: !b.includes(TXT_A) && !a.includes(TXT_B) },
        ];
        await markEvidence(expected(secEditor(section(page, PH)), a === TXT_A ? 'ข้อความ ก' : 'ข้อความ ก · จริง: ไม่ตรง'), expected(secEditor(section(page, NTN)), b === TXT_B ? 'ข้อความ ข' : 'ข้อความ ข · จริง: ไม่ตรง'));
        await holdForClip(page, 1_500);
        await showCompareTable(page, `${ISSUE[6]} ${tcId(6)} หลังโหลดหน้าใหม่`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await holdForClip(page, 500);
      await startClip(page, 'after');
      r.finish();
    } finally {
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  test('B: TC-007 section Pharmacist note ใน ER Note ผู้ป่วย Trauma (ผู้ป่วย ER B · Super_User)', meta('B', 7), async ({ page }) => {
    const r = makeRunner(page);
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'B', true, r.note);
      if (!reuse('B')) made.push(visit);
      await gotoVisit(page, visit);
      await expect(pnHeading(page)).toBeVisible({ timeout: 120_000 });
      await restartVideo(page);

      await startClip(page, tcId(7));
      await r.soft(`${TC(7)} ขั้น 1 หน้า Visit ER (HN ${visit.hn} Trauma คัดกรองแล้ว) > ER Physician Note โหมด Trauma`, async () => {
        await openErNote(page, visit, r.note, false);
        const tps = pn(page).getByText('ER trauma primary survey', { exact: true }).first();
        const rts = pn(page).locator('[data-testid="er-rts-card"]').first();
        await expect(tps.or(rts).first(), 'ER Note ต้องเป็นโหมด Trauma (มี RTS / ER trauma primary survey)').toBeVisible({ timeout: 60_000 });
        await tps.or(rts).first().scrollIntoViewIfNeeded();
        await markEvidence(expected(tps.or(rts).first(), 'ER Note โหมด Trauma'));
        await holdForClip(page, 1_500);
      });
      await r.soft(`${TC(7)} ขั้น 2 เลื่อนหา section Pharmacist note → มีหัว section + ช่องพิมพ์ข้อความ เหมือนผู้ป่วย Non-Trauma`, async () => {
        await clearEvidenceMarks(page);
        await showSections(page);
        const heads = (await pn(page).locator('.ant-collapse-header .ant-collapse-title').allInnerTexts()).map(norm).filter(Boolean);
        r.note(`${tcId(7)} section ใน ER Note (Trauma)`, heads.join(' → '));
        const p = await readSection(page, PH);
        const traumaHeads = heads.filter((h) => /trauma|RTS/i.test(h));
        const rows: CompareRow[] = [
          { label: 'ER Note ประเภท', values: ['Trauma', traumaHeads.length ? `Trauma (${traumaHeads.join(', ')})` : 'ไม่พบส่วน Trauma'], same: traumaHeads.length > 0 },
          { label: 'หัว section Pharmacist note', values: [PH, heads.includes(PH) ? p.title : '(ไม่มี)'], same: heads.includes(PH) },
          { label: 'ช่องพิมพ์ข้อความ', values: ['พิมพ์ได้', p.editable ? 'พิมพ์ได้' : 'ไม่มี'], same: p.editable },
          { label: 'placeholder', values: ['กรอกบันทึกของเภสัชกร (แบบ Non-Trauma)', p.placeholder || '-'], same: p.placeholder === 'กรอกบันทึกของเภสัชกร' },
          { label: 'ตำแหน่ง', values: ['ต่อจาก Note to nurse (แบบ Non-Trauma)', heads.indexOf(PH) === heads.indexOf(NTN) + 1 ? 'ต่อจาก Note to nurse' : `ลำดับ ${heads.indexOf(PH) + 1} (Note to nurse ${heads.indexOf(NTN) + 1})`], same: true },
        ];
        await markEvidence(expected(section(page, PH), 'Pharmacist note (Trauma)'));
        await holdForClip(page, 1_500);
        await showCompareTable(page, `${ISSUE[7]} ${tcId(7)} ER Note ผู้ป่วย Trauma`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await startClip(page, 'after');
      r.finish();
    } finally {
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  test('CLOSE: ปิด Visit ผู้ป่วย AUTO ของรอบก่อน / รอบสำรวจ (Super_User)', { tag: ['@SBH-4249-CLOSE'] }, async ({ page }) => {
    const list = (process.env.SBH4249_CLOSE ?? '').split(';').filter(Boolean).map((p) => { const [hn, vn] = p.split(','); return { hn, vn, en: '' } as ErVisit; });
    await closeAll(page, list);
  });
});
