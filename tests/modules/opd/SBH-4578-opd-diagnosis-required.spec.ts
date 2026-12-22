import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, makeRunner, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { CC_PATH, byPath, ensureGeneralFormsLoaded, generalPanel, scrollToSection } from '../../../helpers/functions/opd-general-note';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { authFile } from '../../../utils/env';
import { OPD, setVisitStatus } from '../../../mock-data/bizsim-opd';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { fillEmrScreening, rightMenu, scheduleAndCheckIn, type NurVisit } from '../../../mock-data/station-nur';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM, addCoverageFirst } from '../../../mock-data/uat-er';

// SBH-4578 [EMR][Diagnosis] Diagnosis เป็น Required field ฝั่ง OPD + กติกาลงรหัส 43 แฟ้ม (Dev Note 1a / 1b / 2 / 3 / 4)
// EXE SBH-5183 · HPY SBH-5184 (TC-001–007) · UHP SBH-5185 (TC-008–015) · EDG SBH-5186 (TC-016–019) — รันบน SBH Dev (ผู้ใช้สั่ง 20 ธ.ค. 2026)
// ฟอร์ม Diagnosis = /emr-form-artifacts/diagnosis-onset-general-v2.js (SBH Dev deploy 17 ธ.ค. 2026 · ข้อความแจ้งเตือนตรงกับ Dev Note ทุกข้อ)
// state: .cache/4578/state-sbh-dev.json — เขียน pending ก่อนกดลงทะเบียน ไม่รู้ผล = หยุด ไม่สร้างซ้ำ
// รัน: SBH4578_KEY=A|B|C npm run test:sbh-dev -- --headed --grep "@SBH-4578-PREP( |$)" (สร้างผู้ป่วย) → "@SBH-4578-B( |$)" / "@SBH-4578-A( |$)" · สำรวจหน้าจอ (ลบแล้ว) ผลอยู่ .cache/4578/explore*

const DIR = path.resolve('.cache/4578');
fs.mkdirSync(DIR, { recursive: true });
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
type Stored = { name?: string; pending?: boolean; hn?: string; vn?: string; en?: string; screened?: boolean };
const KEY = process.env.SBH4578_KEY ?? 'A';
const allState = (): Record<string, Stored> => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const readState = (): Stored => allState()[KEY] ?? {};
const saveState = (v: Stored) => fs.writeFileSync(STATE, JSON.stringify({ ...allState(), [KEY]: { ...readState(), ...v } }, null, 2));
const main = (page: Page) => page.getByRole('main');

function visit(): NurVisit & { en: string } {
  const p = readState();
  if (!p.hn || !p.vn || !p.en) throw new Error(`ยังไม่มีผู้ป่วย ${KEY} ครบ HN / VN / EN — รัน PREP ก่อน`);
  return { hn: p.hn, vn: p.vn, en: p.en } as NurVisit & { en: string };
}

/** หน้าต่างบัญชีอื่น (Doctor) ของ SBH Dev + อัดวิดีโอ */
async function openRole(browser: Browser, role: 'Doctor' | 'Nurse'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const p = await context.newPage();
  await p.goto('/cortex/apps', { timeout: 180_000 });
  await expect(p.getByText('ผู้ป่วยนอก', { exact: true }).first()).toBeVisible({ timeout: 180_000 });
  await trackVideo(p, role);
  return p;
}

async function gotoEmr(page: Page, v: { hn: string; vn: string; en: string }, preset = 'opdV2') {
  await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=${preset}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(main(page).getByText(`HN ${v.hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
}

async function openGeneralNote(page: Page): Promise<Locator> {
  const tab = page.getByRole('tab', { name: /GENERAL OPD Note/i }).first();
  await expect(tab, 'หน้า EMR ต้องมีแท็บ GENERAL OPD Note').toBeVisible({ timeout: 120_000 });
  await tab.click();
  const panel = generalPanel(page);
  await expect(panel.getByText('Chief complaint general', { exact: true }).first(), 'ต้องเห็นฟอร์ม GENERAL OPD Note').toBeVisible({ timeout: 120_000 });
  await ensureGeneralFormsLoaded(page, (s) => console.log(s));
  return panel;
}

// ------------------------------------------------------------------------------------------- PREP
test('PREP: ผู้ป่วย AUTO → Visit Walk-in → คัดกรอง → พร้อมตรวจ', { tag: ['@SBH-4578-PREP'] }, async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
  test.setTimeout(30 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });

  let s = readState();
  if (!s.hn) {
    if (s.pending) throw new Error(`"${s.name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
    const person = newTestPatient('SBH4578');
    saveState({ name: `${person.firstName} ${person.familyName}`, pending: true });
    const { patient, hn } = await registerRegPatient(page, authorization(), 'SBH4578', { person, contact: true });
    await openVisitPanel(page, hn);
    await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
    await addCoverageFirst(page, OPD.coverage);
    const created = await createVisit(page, print, { label: `SBH-4578 ${KEY}`, patient, hn, detail: 'Walk-in' });
    saveState({ hn, vn: created.vn, en: created.ens[0], pending: false });
    const v: NurVisit = { ...created, hn, en: created.ens[0], patient };
    console.log(`  ${KEY}: HN ${hn} · VN ${v.vn} · EN ${v.en}`);
    console.log(`  ${await scheduleAndCheckIn(page, v)}`);
    s = readState();
  }
  const v = visit();
  if (!s.screened) {
    await gotoEmr(page, v);
    await expect(main(page).locator('.ant-select[class*="status-select"]').filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(3_000);
    const form = page.locator('sbh-general-opd-pre-assessment-v2').filter({ visible: true }).last();
    await rightMenu(page, 'ฟอร์มคัดกรอง');
    await fillEmrScreening(form, 'ปวดท้อง 1 วัน', 'ปวดท้องใต้ลิ้นปี่ 1 วัน ไม่มีไข้ (SBH-4578)');
    const save = main(page).getByRole('button', { name: /บันทึก/ }).filter({ visible: true }).and(page.locator('button:has-text("บันทึก")')).filter({ hasNotText: 'Note to nurse' }).first();
    const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_pre_assessment_v2'), { timeout: 40_000 });
    await save.click();
    expect((await saved).status(), 'บันทึกฟอร์มคัดกรอง').toBe(201);
    await page.waitForTimeout(3_000);
    await setVisitStatus(page, 'พร้อมตรวจ');
    saveState({ screened: true });
    console.log('  คัดกรองแล้ว · พร้อมตรวจ');
  }
  console.log(`  พร้อม: ${KEY} HN ${v.hn} · ${v.vn} · ${v.en}`);
});

// =========================================================================================== TC จริง (บัญชี Doctor)
// ผู้ป่วย B (ยังไม่มี OPD Note) = TC-008 → TC-001 · ผู้ป่วย A (บันทึก K30 Principal ไว้แล้วตอนสำรวจ) = TC ที่เหลือ
// รหัสใน Master ของ SBH Dev ไม่มีจุด: V01 → V010 · S00 → S000 · T98 → T980 · W19 → W190 (Y98 / S610 / K30 / I10 / E119 / J00 / R51 มีตรงตัว)
// ฟอร์ม diagnosis-onset-general-v2: แถวละ ค้นหา · Diagnosis · Category · Onset · ถังขยะ (ไม่มี Status / Severity แล้ว) · ค่าทุกช่องอยู่ใน shadow DOM
// รัน: SBH4578_KEY=B PREP ก่อน → npm run test:sbh-dev -- --headed --grep "@SBH-4578-B( |$)" → "@SBH-4578-A( |$)" · รันบาง TC: SBH4578_ONLY=TC-003,TC-010
const ISSUE: Record<string, string> = {
  'TC-001': 'SBH-5187', 'TC-002': 'SBH-5188', 'TC-003': 'SBH-5189', 'TC-004': 'SBH-5191', 'TC-005': 'SBH-5193', 'TC-006': 'SBH-5195', 'TC-007': 'SBH-5197',
  'TC-008': 'SBH-5198', 'TC-009': 'SBH-5199', 'TC-010': 'SBH-5200', 'TC-011': 'SBH-5201', 'TC-012': 'SBH-5202', 'TC-013': 'SBH-5203', 'TC-014': 'SBH-5206',
  'TC-015': 'SBH-5208', 'TC-016': 'SBH-5210', 'TC-017': 'SBH-5212', 'TC-018': 'SBH-5214', 'TC-019': 'SBH-5216',
};
const ONLY = (process.env.SBH4578_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const want = (tc: string) => !ONLY.length || ONLY.includes(tc);
const CAT: Record<string, string> = { at0064: 'Principal diagnosis', at0066: 'Comorbid', at0076: 'Complication', OTHER: 'Other', EXTERNAL_CAUSE: 'External cause' };
type CatId = 'at0064' | 'at0066' | 'at0076' | 'OTHER' | 'EXTERNAL_CAUSE';
const MSG = {
  noCategory: 'ต้องเลือก Category',
  noPrincipal: 'ต้องมี Principal diagnosis 1 รายการ',
  injury: 'มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (V01-Y98) อย่างน้อย 1 รายการ',
};
type V = { hn: string; vn: string; en: string };
const CC_TEXT = 'SBH-4578 TC-008 ปวดท้องใต้ลิ้นปี่ (ไม่ใส่ Diagnosis)';
type Note = (type: string, description: string) => void;

const dxPanel = (doc: Page) => generalPanel(doc);
const rowOf = (doc: Page, i: number) => dxPanel(doc).locator(`[data-dx-index="${i}"]`).first();
const dxBody = (doc: Page) => rowOf(doc, 0).locator('xpath=ancestor::tbody[1]');
const catOf = (doc: Page, i: number) => dxPanel(doc).locator(`[path$="problem_diagnosis:${i}/problem_diagnosis_qualifier/diagnostic_category"]`).first();
const searchOf = (doc: Page, i: number) => rowOf(doc, i).getByRole('combobox').first();
const saveBtn = (doc: Page) => main(doc).getByText('GENERAL OPD Note', { exact: true }).filter({ visible: true }).last().locator('xpath=ancestor::*[.//button[normalize-space()="บันทึก"]][1]').getByRole('button', { name: 'บันทึก', exact: true }).first();
const dxSection = (doc: Page) => dxPanel(doc).getByText('Diagnosis general', { exact: true }).first().locator('xpath=ancestor::*[contains(@class,"ant-collapse-item")][1]');
const errorBox = (doc: Page) => dxPanel(doc).getByText(/Diagnosis general: บันทึกไม่สำเร็จ/).first();

/** ค่าของแถว: รหัส (ช่องค้นหา) · ชื่อโรค · ประเภท (value + label) · ประเภทล็อกไหม · ตัวเลือกประเภทที่แอปแสดง */
async function rowInfo(doc: Page, i: number) {
  const r = await rowOf(doc, i).evaluate((row) => {
    const vals: string[] = [];
    const walk = (n: Element | ShadowRoot) => { for (const c of Array.from(n.children)) { if (c instanceof HTMLInputElement || c instanceof HTMLTextAreaElement) vals.push(c.value); if (c.shadowRoot) walk(c.shadowRoot); walk(c); } };
    walk(row);
    return vals.filter((x) => x !== '');
  });
  const c = await catOf(doc, i).evaluate((e) => {
    const root = e.shadowRoot ?? e;
    const sel = root.querySelector('sl-select') as (HTMLElement & { value?: string }) | null;
    return { value: String(sel?.value ?? ''), disabled: !!sel?.hasAttribute('disabled'), items: Array.from(root.querySelectorAll('sl-menu-item')).map((m) => m.textContent?.trim() ?? '') };
  });
  return { code: r[0] ?? '', name: r[1] ?? '', cat: c.value, catLabel: CAT[c.value] ?? c.value, catDisabled: c.disabled, items: c.items };
}

async function addRow(doc: Page) {
  const before = await dxPanel(doc).locator('[data-dx-index]').count();
  await dxPanel(doc).getByRole('button', { name: '+ เพิ่มรายการ' }).last().click();
  await expect(dxPanel(doc).locator('[data-dx-index]')).toHaveCount(before + 1, { timeout: 10_000 });
  return before;
}

async function typeSearch(doc: Page, i: number, code: string) {
  await rowOf(doc, i).scrollIntoViewIfNeeded();
  await searchOf(doc, i).click();
  await doc.keyboard.press('Control+A');
  await doc.keyboard.press('Backspace');
  await doc.keyboard.type(code, { delay: 80 });
  await doc.waitForTimeout(2_500);
}

async function pickCode(doc: Page, i: number, code: string) {
  await typeSearch(doc, i, code);
  const option = doc.getByRole('option').filter({ visible: true }).filter({ hasText: new RegExp(`^\\s*${code} - `) }).first();
  await expect(option, `ค้น ${code} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  await option.click();
  await expect.poll(async () => (await rowInfo(doc, i)).code, { timeout: 10_000 }).toBe(code);
  await doc.waitForTimeout(800);
}

async function openCatMenu(doc: Page, i: number) {
  const cat = catOf(doc, i);
  await cat.scrollIntoViewIfNeeded();
  const items = cat.locator('sl-menu-item').filter({ visible: true });
  for (let k = 0; k < 3 && !(await items.count()); k++) {
    await cat.click({ position: { x: 20, y: 15 } });
    await items.first().waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined);
  }
  return items;
}

async function setCategory(doc: Page, i: number, id: CatId) {
  if ((await rowInfo(doc, i)).cat === id) return;
  await openCatMenu(doc, i);
  await catOf(doc, i).locator(`sl-menu-item#select-${id}`).click();
  await expect.poll(async () => (await rowInfo(doc, i)).cat, { timeout: 8_000 }).toBe(id);
  await doc.waitForTimeout(600);
}

async function clearCategory(doc: Page, i: number) {
  const cat = catOf(doc, i);
  await cat.hover();
  await cat.locator('[part~="clear-button"]').first().click();
  await expect.poll(async () => (await rowInfo(doc, i)).cat, { timeout: 8_000 }).toBe('');
  await doc.waitForTimeout(600);
}

/** เปิด GENERAL OPD Note ใหม่ (ล้างแจ้งเตือนของ TC ก่อน) → เลื่อนถึงส่วน Diagnosis general */
async function openFresh(doc: Page, v: V) {
  await gotoEmr(doc, v);
  await openGeneralNote(doc);
  await scrollToSection(dxPanel(doc), 'Diagnosis general');
  await expect(rowOf(doc, 0)).toBeAttached({ timeout: 30_000 });
  await doc.waitForTimeout(1_500);
}

/** แถว 1 = K30 Principal · ลบแถวอื่นทิ้ง (ร่างของ TC ก่อนค้าง) */
async function baseline(doc: Page) {
  for (let k = 0; k < 8 && (await dxPanel(doc).locator('[data-dx-index]').count()) > 1; k++) {
    await dxPanel(doc).locator('[data-dx-index]').last().getByRole('button', { name: 'remove diagnosis' }).click();
    await doc.waitForTimeout(700);
  }
  if ((await rowInfo(doc, 0)).code !== 'K30') await pickCode(doc, 0, 'K30');
  await setCategory(doc, 0, 'at0064');
  await scrollToSection(dxPanel(doc), 'Diagnosis general');
}

/** กดบันทึก → คืน status ของ POST saves (null = ไม่ส่งคำสั่งบันทึกภายใน 30 วิ · SBH Dev 20 ธ.ค. บันทึกช้าถึง ~13 วิ — 12 วิเดิมนับพลาด) */
async function trySave(doc: Page): Promise<number | null> {
  let status: number | null = null;
  const on = (r: import('@playwright/test').Response) => { if (r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(new URL(r.url()).pathname)) status = r.status(); };
  doc.on('response', on);
  try {
    await saveBtn(doc).click();
    // จบเมื่อ: ได้คำสั่งบันทึก หรือ กล่องแดง "บันทึกไม่สำเร็จ" ขึ้น (แล้วเฝ้าต่อ 3 วิ ว่าไม่มีคำสั่งบันทึกตามมา) · เพดาน 30 วิ
    // (รอบแรกรอเต็ม 30 วิ ทุกข้อที่บันทึกไม่ผ่าน → คลิปจอนิ่ง ~30 วิ · Sub Agent ทัก)
    const t0 = Date.now();
    while (Date.now() - t0 < 30_000 && status === null) {
      if (await errorBox(doc).isVisible().catch(() => false)) { await doc.waitForTimeout(3_000); break; }
      await doc.waitForTimeout(500);
    }
    await doc.waitForTimeout(1_500);
    return status;
  } finally {
    doc.off('response', on);
  }
}

/** ก่อนกดบันทึก: วงช่องที่กรอก + ปุ่มบันทึก แล้วถ่าย */
async function snapBeforeSave(doc: Page, tc: string, items: Parameters<typeof markEvidence>) {
  await markEvidence(...items, clicked(saveBtn(doc), 'บันทึก'));
  await snapEvidence(doc, `ก่อนกด — ${tc} บันทึก`);
  await clearEvidenceMarks(doc);
}

/** บันทึกต้องไม่ผ่าน: ไม่มีคำสั่งบันทึก + ข้อความที่ Expected ระบุ */
async function expectBlocked(doc: Page, status: number | null, message: string | null, note: Note) {
  note('save', `POST saves = ${status ?? 'ไม่ส่ง'}`);
  expect(status, 'ต้องบันทึกไม่ได้ (ไม่มีคำสั่งบันทึก)').toBeNull();
  if (message) {
    const msg = dxPanel(doc).getByText(message, { exact: true }).filter({ visible: true }).first();
    await expect(msg, `ต้องเห็นข้อความ "${message}"`).toBeVisible({ timeout: 10_000 });
    await msg.scrollIntoViewIfNeeded();
    // ข้อความอยู่ใต้ช่องในแถว — ป้ายบนกรอบทับค่าในแถว (รอบ 1 ทับ Comorbid / S610) → กรอบไม่มีป้าย · ป้าย Expected อยู่ที่กล่องแดงแทน
    await markEvidence(expected(errorBox(doc), `บันทึกไม่ได้ · ข้อความใต้ช่อง: ${message}`), { target: msg });
  }
}

function readKey(k: string): V {
  const p = allState()[k];
  if (!p?.hn || !p.vn || !p.en || !p.screened) throw new Error(`ผู้ป่วย ${k} ยังไม่พร้อม — รัน PREP (SBH4578_KEY=${k}) ก่อน`);
  return { hn: p.hn, vn: p.vn, en: p.en };
}

test.describe('SBH-4578 Diagnosis บังคับ + กติกาลงรหัส (Doctor · SBH Dev)', () => {
  test('ผู้ป่วย B: TC-008 ไม่ใส่ Diagnosis บันทึกไม่ได้ → TC-001 K30 Principal บันทึกได้', { tag: ['@SBH-4578', '@SBH-4578-B'] }, async ({ browser }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.setTimeout(30 * 60_000);
    const v = readKey(process.env.SBH4578_BKEY ?? 'B');
    console.log(`  ผู้ป่วย B: HN ${v.hn} · ${v.vn} · ${v.en}`);
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    try {
      if (want('TC-008')) {
        await openFresh(doc, v);
        await startClip(doc, 'TC-008');
        await soft('TC-008 (SBH-5198) ยังไม่ใส่ Diagnosis กดบันทึกไม่ได้', async () => {
          const r0 = await rowInfo(doc, 0);
          note('ก่อนกด', `แถว 1: รหัส "${r0.code}" ประเภท "${r0.catLabel}"`);
          expect(r0.code, 'ผู้ป่วยต้องยังไม่มี Diagnosis').toBe('');
          // ขั้น 2 กรอกส่วนอื่น (สรุปอาการ) ยกเว้น Diagnosis — รอบผู้ป่วย B ไม่ได้กรอก ระบบบันทึกกลุ่มฟอร์มเปล่า (version 1) โดยไม่มีแจ้งเตือน
          const ccSection = dxPanel(doc).getByText('Chief complaint general', { exact: true }).first().locator('xpath=ancestor::*[contains(@class,"ant-collapse-item")][1]');
          const cc = byPath(dxPanel(doc), CC_PATH);
          if (process.env.SBH4578_CC !== '0') {
            await cc.evaluate((el) => el.scrollIntoView({ block: 'center' }));
            await cc.click();
            await cc.fill(CC_TEXT);
            await cc.press('Tab').catch(() => undefined);
            await doc.waitForTimeout(1_000);
            await markEvidence(filled(cc, CC_TEXT));
            await snapEvidence(doc, 'กรอก — TC-008 สรุปอาการ');
            await clearEvidenceMarks(doc);
            await scrollToSection(dxPanel(doc), 'Diagnosis general');
          }
          await snapBeforeSave(doc, 'TC-008', [expected(rowOf(doc, 0), 'Diagnosis ว่าง')]);
          const s = await trySave(doc);
          if (s !== null) {
            // ระบบรับบันทึก: แสดงหลักฐานที่ส่วนสรุปอาการ (แก้ไขล่าสุด…โดย) + ส่วน Diagnosis ยังว่าง
            note('save', `POST saves = ${s} — ระบบบันทึก OPD Note โดยไม่มี Diagnosis`);
            await scrollToSection(dxPanel(doc), 'Chief complaint general');
            const ccLast = ccSection.getByText(/แก้ไขล่าสุด .* โดย /).first();
            const seen = await ccLast.waitFor({ state: 'visible', timeout: 20_000 }).then(() => ccLast.innerText()).catch(() => '(ไม่เห็นแก้ไขล่าสุด)');
            note('หลังกดบันทึก — Chief complaint', `${seen} · ค่า "${await cc.inputValue().catch(() => '')}"`);
            await markEvidence(expected(ccSection, `บันทึกไม่ได้ · จริง: บันทึกแล้ว (${seen})`));
            await snapEvidence(doc, 'หลังกด — TC-008 สรุปอาการ');
            await clearEvidenceMarks(doc);
            await scrollToSection(dxPanel(doc), 'Diagnosis general');
            await markEvidence(expected(dxBody(doc), 'Diagnosis ยังว่าง · ไม่มีแจ้งเตือน'));
          }
          await expectBlocked(doc, s, null, note);
          await expect(errorBox(doc), 'ต้องมีแจ้งเตือนบันทึกไม่สำเร็จ').toBeVisible({ timeout: 10_000 });
          note('ข้อความในส่วน Diagnosis', (await dxSection(doc).innerText()).replace(/\s+/g, ' ').slice(0, 300));
          note('ข้อความแจ้งเตือนที่เห็น', JSON.stringify(await dxPanel(doc).getByText(/ต้อง|กรุณา|required/i).filter({ visible: true }).allInnerTexts()));
          await errorBox(doc).scrollIntoViewIfNeeded();
          await markEvidence(alerted(errorBox(doc), 'บันทึกไม่สำเร็จ'), expected(rowOf(doc, 0), 'บันทึกไม่ได้ · Diagnosis ว่าง'));
          await expect(dxSection(doc).getByText(/แก้ไขล่าสุด/), 'ต้องไม่มี "แก้ไขล่าสุด…โดย" ใหม่').toHaveCount(0);
        });
      }
      if (want('TC-001')) {
        await openFresh(doc, v);
        await startClip(doc, 'TC-001');
        await soft('TC-001 (SBH-5187) เลือก K30 เป็น Principal แล้วบันทึกสำเร็จ', async () => {
          await pickCode(doc, 0, 'K30');
          await setCategory(doc, 0, 'at0064');
          await snapBeforeSave(doc, 'TC-001', [filled(rowOf(doc, 0), 'K30 · Principal diagnosis')]);
          const s = await trySave(doc);
          note('save', `POST saves = ${s}`);
          expect(s, 'ต้องบันทึกสำเร็จ').toBe(200);
          await scrollToSection(dxPanel(doc), 'Diagnosis general');
          const last = dxSection(doc).getByText(/แก้ไขล่าสุด .* โดย /).first();
          await expect(last, 'ต้องเห็น "แก้ไขล่าสุด…โดย"').toBeVisible({ timeout: 20_000 });
          const r0 = await rowInfo(doc, 0);
          note('หลังบันทึก', `แถว 1: ${r0.code} · ${r0.name} · ${r0.catLabel} · ${await last.innerText()}`);
          expect(r0.code).toBe('K30');
          expect(r0.cat).toBe('at0064');
          await markEvidence(expected(last, 'แก้ไขล่าสุด…โดย'), expected(rowOf(doc, 0), 'K30 · Principal diagnosis'));
        });
      }
    } finally {
      await startClip(doc, 'after-B');
      await finishVideo(doc).catch(() => undefined);
      await doc.context().close().catch(() => undefined);
    }
    finish();
  });

  test('ผู้ป่วย A: TC-002–007 · 009–019 กติกาลงรหัส', { tag: ['@SBH-4578', '@SBH-4578-A'] }, async ({ browser }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.setTimeout(90 * 60_000);
    const v = readKey('A');
    console.log(`  ผู้ป่วย A: HN ${v.hn} · ${v.vn} · ${v.en}`);
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const run = async (tc: string, title: string, body: () => Promise<void>) => {
      if (!want(tc)) return;
      await clearEvidenceMarks(doc);
      await openFresh(doc, v);
      await startClip(doc, tc);
      await soft(`${tc} (${ISSUE[tc]}) ${title}`, body);
      // ค้างกรอบ Expected ให้คนดูคลิปอ่านทัน แล้วตัดคลิปจบที่ท้าย TC (รอบแรกท้ายคลิปติดจอโหลดของ TC ถัดไป — Sub Agent ทัก)
      await doc.waitForTimeout(2_000);
      await startClip(doc, `gap-${tc}`);
      await doc.keyboard.press('Escape').catch(() => undefined);
      await clearEvidenceMarks(doc);
    };
    try {
      // ---------- ตรวจหน้าจอ (ไม่บันทึก)
      await run('TC-002', 'ตัวเลือกประเภทของรหัสโรคทั่วไปมี Other', async () => {
        await baseline(doc);
        const shown = (await (await openCatMenu(doc, 0)).allInnerTexts()).map((s) => s.trim());
        note('ตัวเลือกประเภท K30', JSON.stringify(shown));
        await markEvidence(filled(searchOf(doc, 0), 'K30'), expected(catOf(doc, 0).locator('sl-menu').first(), 'Principal · Comorbid · Complication · Other'));
        expect(shown).toEqual(['Principal diagnosis', 'Comorbid', 'Complication', 'Other']);
      });

      await run('TC-003', 'รหัส V010 ได้ประเภท External cause อัตโนมัติ', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        await pickCode(doc, i, 'V010');
        const r = await rowInfo(doc, i);
        note('แถว V010', `ประเภท ${r.catLabel} · ล็อก ${r.catDisabled}`);
        await markEvidence(filled(searchOf(doc, i), 'V010'), expected(catOf(doc, i), 'External cause อัตโนมัติ'));
        expect(r.cat).toBe('EXTERNAL_CAUSE');
      });

      await run('TC-010', 'ช่องค้นหาไม่แสดงรหัสที่ลงไปแล้ว', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        // แถวอยู่ล่างสุดของฟอร์ม กล่องผลค้นเปิดลงล่างหลุดจอ → เติมระยะว่างใต้ส่วน (เฉพาะหน้าจอ ไม่แตะข้อมูล) แล้วเลื่อนแถวมากลางจอ
        await dxSection(doc).evaluate((el) => { (el as HTMLElement).style.marginBottom = '420px'; });
        await rowOf(doc, i).evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await doc.waitForTimeout(800);
        await typeSearch(doc, i, 'K30');
        const opts = await doc.getByRole('option').filter({ visible: true }).allInnerTexts();
        note('ผลค้น K30 แถว 2', JSON.stringify(opts));
        const popup = doc.getByRole('listbox').filter({ visible: true }).first();
        note('กล่องผลค้น', (await popup.innerText().catch(() => '(ไม่มี listbox)')).replace(/\s+/g, ' ').slice(0, 120));
        await markEvidence(filled(searchOf(doc, 0), 'K30 (แถว 1)'), filled(searchOf(doc, i), 'ค้น K30'), expected((await popup.count()) ? popup : searchOf(doc, i), 'ผลค้นไม่มี K30'));
        expect(opts.filter((o) => /^\s*K30 - /.test(o))).toEqual([]);
      });

      await run('TC-012', 'แถวอื่นเลือก Principal ไม่ได้เมื่อมี Principal แล้ว', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        await pickCode(doc, i, 'I10');
        const shown = await (await openCatMenu(doc, i)).allInnerTexts();
        note('ตัวเลือกประเภท I10', JSON.stringify(shown));
        await markEvidence(expected(catOf(doc, i).locator('sl-menu').first(), 'แถว I10: ไม่มี Principal ให้เลือก')); // ป้ายแถว K30 ทับตัวเลือกในรอบแรก → ป้ายเดียว
        expect(shown.some((s) => /Principal/.test(s))).toBe(false);
        expect((await rowInfo(doc, i)).cat).not.toBe('at0064');
      });

      await run('TC-013', 'รหัสนอกช่วง V01–Y98 ไม่มีตัวเลือก External cause', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        await pickCode(doc, i, 'I10');
        const shown = await (await openCatMenu(doc, i)).allInnerTexts();
        note('ตัวเลือกประเภท I10', JSON.stringify(shown));
        await markEvidence(filled(searchOf(doc, i), 'I10'), expected(catOf(doc, i).locator('sl-menu').first(), 'ไม่มี External cause'));
        expect(shown.some((s) => /External cause/.test(s))).toBe(false);
      });

      await run('TC-014', 'รหัส V010 เปลี่ยนประเภทจาก External cause ไม่ได้', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        await pickCode(doc, i, 'V010');
        await markEvidence(clicked(catOf(doc, i), 'เลือก Comorbid'));
        await snapEvidence(doc, 'ก่อนกด — TC-014 ประเภท');
        await clearEvidenceMarks(doc);
        await catOf(doc, i).click({ position: { x: 20, y: 15 }, force: true }).catch(() => undefined);
        await doc.waitForTimeout(1_500);
        const opened = await catOf(doc, i).locator('sl-menu-item').filter({ visible: true }).count();
        if (opened) await catOf(doc, i).locator('sl-menu-item#select-at0066').click({ timeout: 3_000 }).catch(() => undefined);
        await doc.keyboard.press('Escape').catch(() => undefined);
        const r = await rowInfo(doc, i);
        note('แถว V010', `เมนูเปิด ${opened} ตัวเลือก · ประเภท ${r.catLabel} · ล็อก ${r.catDisabled}`);
        await markEvidence(expected(catOf(doc, i), 'คง External cause · เปลี่ยนไม่ได้'));
        expect(r.cat).toBe('EXTERNAL_CAUSE');
        expect(r.catDisabled).toBe(true);
      });

      await run('TC-016', 'รหัส Y98 ได้ประเภท External cause อัตโนมัติ', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        await pickCode(doc, i, 'Y98');
        const r = await rowInfo(doc, i);
        note('แถว Y98', `ประเภท ${r.catLabel} · ล็อก ${r.catDisabled}`);
        await markEvidence(filled(searchOf(doc, i), 'Y98'), expected(catOf(doc, i), 'External cause อัตโนมัติ'));
        expect(r.cat).toBe('EXTERNAL_CAUSE');
      });

      // ---------- บันทึกไม่ผ่าน
      await run('TC-009', 'แถวมีรหัสแต่ไม่เลือก Category บันทึกไม่ได้', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        await pickCode(doc, i, 'I10');
        note('ประเภทหลังเลือก I10', (await rowInfo(doc, i)).catLabel);
        await clearCategory(doc, i);
        await snapBeforeSave(doc, 'TC-009', [filled(rowOf(doc, i), 'I10 · ประเภทว่าง')]);
        await expectBlocked(doc, await trySave(doc), MSG.noCategory, note);
      });

      await run('TC-011', 'ไม่มี Principal บันทึกไม่ได้', async () => {
        await baseline(doc);
        await setCategory(doc, 0, 'at0066');
        await snapBeforeSave(doc, 'TC-011', [filled(rowOf(doc, 0), 'K30 · Comorbid')]);
        await expectBlocked(doc, await trySave(doc), MSG.noPrincipal, note);
      });

      await run('TC-015', 'มีรหัส S000 แต่ไม่มีรหัสสาเหตุภายนอก บันทึกไม่ได้', async () => {
        await baseline(doc);
        await pickCode(doc, 0, 'S000');
        await setCategory(doc, 0, 'at0064');
        await snapBeforeSave(doc, 'TC-015', [filled(rowOf(doc, 0), 'S000 · Principal')]);
        await expectBlocked(doc, await trySave(doc), MSG.injury, note);
      });

      await run('TC-017', 'มีรหัส T980 แต่ไม่มีรหัสสาเหตุภายนอก บันทึกไม่ได้', async () => {
        await baseline(doc);
        await pickCode(doc, 0, 'T980');
        await setCategory(doc, 0, 'at0064');
        await snapBeforeSave(doc, 'TC-017', [filled(rowOf(doc, 0), 'T980 · Principal')]);
        await expectBlocked(doc, await trySave(doc), MSG.injury, note);
      });

      await run('TC-018', 'S610 เป็น Comorbid และไม่มีรหัสสาเหตุภายนอก บันทึกไม่ได้', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        await pickCode(doc, i, 'S610');
        await setCategory(doc, i, 'at0066');
        await snapBeforeSave(doc, 'TC-018', [filled(rowOf(doc, 0), 'K30 · Principal'), filled(rowOf(doc, i), 'S610 · Comorbid')]);
        await expectBlocked(doc, await trySave(doc), MSG.injury, note);
      });

      // ---------- บันทึกผ่าน
      await run('TC-004', 'Principal 1 + ประเภทอื่นหลายรายการ บันทึกได้', async () => {
        await baseline(doc);
        const plan: [string, CatId][] = [['I10', 'at0066'], ['E119', 'at0066'], ['J00', 'at0076'], ['R51', 'OTHER']];
        for (const [code, cat] of plan) { const i = await addRow(doc); await pickCode(doc, i, code); await setCategory(doc, i, cat); }
        await scrollToSection(dxPanel(doc), 'Diagnosis general');
        await snapBeforeSave(doc, 'TC-004', [filled(dxBody(doc), 'K30 P · I10 / E119 Comorbid · J00 Complication · R51 Other')]);
        const s = await trySave(doc);
        note('save', `POST saves = ${s}`);
        expect(s, 'ต้องบันทึกสำเร็จ').toBe(200);
        const rows = [];
        for (let i = 0; i < 5; i++) rows.push(await rowInfo(doc, i));
        note('หลังบันทึก', rows.map((r) => `${r.code}=${r.catLabel}`).join(' · '));
        await scrollToSection(dxPanel(doc), 'Diagnosis general');
        await markEvidence(expected(dxBody(doc), 'บันทึกแล้ว 5 แถว: Principal 1 · Comorbid 2 · Complication 1 · Other 1'));
        expect(rows.map((r) => `${r.code}=${r.cat}`)).toEqual(['K30=at0064', 'I10=at0066', 'E119=at0066', 'J00=at0076', 'R51=OTHER']);
      });

      await run('TC-005', 'S610 พร้อมรหัสสาเหตุภายนอก W190 บันทึกได้', async () => {
        await baseline(doc);
        await pickCode(doc, 0, 'S610');
        await setCategory(doc, 0, 'at0064');
        const i = await addRow(doc);
        await pickCode(doc, i, 'W190');
        await snapBeforeSave(doc, 'TC-005', [filled(rowOf(doc, 0), 'S610 · Principal'), filled(rowOf(doc, i), 'W190 · External cause')]);
        const s = await trySave(doc);
        note('save', `POST saves = ${s}`);
        expect(s, 'ต้องบันทึกสำเร็จ').toBe(200);
        await expect(dxPanel(doc).getByText(MSG.injury)).toHaveCount(0);
        const r0 = await rowInfo(doc, 0);
        const r1 = await rowInfo(doc, i);
        note('หลังบันทึก', `${r0.code}=${r0.catLabel} · ${r1.code}=${r1.catLabel}`);
        await markEvidence(expected(dxBody(doc), 'S610 Principal · W190 External cause · ไม่มีแจ้งเตือน')); // รอบแรกป้ายแถว 2 ทับ Category แถว 1 → กรอบเดียว
        expect([r0.code, r0.cat, r1.code, r1.cat]).toEqual(['S610', 'at0064', 'W190', 'EXTERNAL_CAUSE']);
      });

      await run('TC-006', 'รหัสสาเหตุภายนอกที่ไม่มีรหัส S/T คู่ บันทึกได้', async () => {
        await baseline(doc);
        const i = await addRow(doc);
        await pickCode(doc, i, 'W190');
        await snapBeforeSave(doc, 'TC-006', [filled(rowOf(doc, 0), 'K30 · Principal'), filled(rowOf(doc, i), 'W190 · External cause')]);
        const s = await trySave(doc);
        note('save', `POST saves = ${s}`);
        expect(s, 'ต้องบันทึกสำเร็จ').toBe(200);
        const r0 = await rowInfo(doc, 0);
        const r1 = await rowInfo(doc, i);
        note('หลังบันทึก', `${r0.code}=${r0.catLabel} · ${r1.code}=${r1.catLabel}`);
        await markEvidence(expected(rowOf(doc, 0), 'K30 · Principal'), expected(rowOf(doc, i), 'W190 · External cause'));
        expect([r0.code, r0.cat, r1.code, r1.cat]).toEqual(['K30', 'at0064', 'W190', 'EXTERNAL_CAUSE']);
      });

      await run('TC-007', 'ประเภทที่บันทึกยังถูกต้องหลังโหลดหน้าใหม่', async () => {
        await baseline(doc);
        let i = await addRow(doc);
        await pickCode(doc, i, 'R51');
        await setCategory(doc, i, 'OTHER');
        i = await addRow(doc);
        await pickCode(doc, i, 'W190');
        await scrollToSection(dxPanel(doc), 'Diagnosis general');
        await snapBeforeSave(doc, 'TC-007', [filled(dxBody(doc), 'K30 Principal · R51 Other · W190')]);
        const s = await trySave(doc);
        note('save', `POST saves = ${s}`);
        expect(s, 'ต้องบันทึกสำเร็จ').toBe(200);
        await openFresh(doc, v);
        const rows = [];
        for (let k = 0; k < 3; k++) rows.push(await rowInfo(doc, k));
        note('หลังโหลดใหม่', rows.map((r) => `${r.code}=${r.catLabel}`).join(' · '));
        await markEvidence(expected(dxBody(doc), 'หลังโหลดใหม่: K30 Principal · R51 Other · W190 External cause'));
        expect(rows.map((r) => `${r.code}=${r.cat}`)).toEqual(['K30=at0064', 'R51=OTHER', 'W190=EXTERNAL_CAUSE']);
      });

      // ---------- แก้ไข OPD Note ที่บันทึกแล้ว ลบ Diagnosis ออกหมด
      if (want('TC-019')) {
        // Pre-condition: บันทึก K30 Principal 1 แถว (ก่อนเริ่มคลิปของ TC)
        await openFresh(doc, v);
        await baseline(doc);
        note('TC-019 เตรียม', `บันทึก K30 Principal 1 แถว: POST saves = ${await trySave(doc)}`);
        await run('TC-019', 'ลบ Diagnosis ออกหมดแล้วบันทึกการแก้ไขไม่ได้', async () => {
          expect((await rowInfo(doc, 0)).code, 'ก่อนลบต้องมี K30').toBe('K30');
          const i = await addRow(doc); // แถวเดียวกดถังขยะไม่ได้ → เพิ่มแถวว่าง แล้วลบแถว K30
          const trash = rowOf(doc, 0).getByRole('button', { name: 'remove diagnosis' });
          await markEvidence(clicked(trash, 'ลบแถว K30'));
          await snapEvidence(doc, 'ก่อนกด — TC-019 ลบแถว K30');
          await clearEvidenceMarks(doc);
          await trash.click();
          await expect(dxPanel(doc).locator('[data-dx-index]')).toHaveCount(i, { timeout: 10_000 });
          note('หลังลบ', `แถว: ${await dxPanel(doc).locator('[data-dx-index]').count()} · แถว 1 รหัส "${(await rowInfo(doc, 0)).code}"`);
          await snapBeforeSave(doc, 'TC-019', [filled(rowOf(doc, 0), 'ไม่มีรหัสเหลือ')]);
          await expectBlocked(doc, await trySave(doc), null, note);
          await expect(errorBox(doc), 'ต้องมีแจ้งเตือนบันทึกไม่สำเร็จ').toBeVisible({ timeout: 10_000 });
          note('ข้อความแจ้งเตือนที่เห็น', JSON.stringify(await dxPanel(doc).getByText(/ต้อง|กรุณา|required/i).filter({ visible: true }).allInnerTexts()));
          await errorBox(doc).scrollIntoViewIfNeeded();
          await markEvidence(alerted(errorBox(doc), 'บันทึกไม่สำเร็จ'));
          await snapEvidence(doc, 'หลังกด — TC-019 บันทึก');
          await clearEvidenceMarks(doc);
          await openFresh(doc, v);
          const r0 = await rowInfo(doc, 0);
          note('หลังโหลดใหม่', `แถว: ${await dxPanel(doc).locator('[data-dx-index]').count()} · แถว 1 ${r0.code} · ${r0.catLabel} · ${(await dxSection(doc).innerText()).replace(/\s+/g, ' ').slice(0, 160)}`);
          await doc.waitForTimeout(3_000); // รอแถว / หัวส่วนโหลดครบก่อนตีกรอบ (รอบแรกกรอบอยู่บนจอ ~0.5 วิ)
          const lastSaved = dxSection(doc).getByText(/แก้ไขล่าสุด .* โดย /).first();
          const draftBadge = main(doc).getByText('Draft', { exact: true }).filter({ visible: true }).first();
          note('หัวส่วนหลังโหลดใหม่', `${await lastSaved.innerText().catch(() => '-')} · ป้ายสถานะ: ${(await draftBadge.count()) ? 'Draft' : '-'}`);
          const seen = r0.code === 'K30' ? `K30 ${r0.catLabel}` : `แถวว่าง · ${r0.catLabel || 'ไม่มีประเภท'} (ร่าง)`;
          await markEvidence(expected(rowOf(doc, 0), `K30 Principal เดิม · จริง: ${seen}`), { target: lastSaved }, { target: draftBadge });
          await doc.waitForTimeout(2_000);
          expect([r0.code, r0.cat]).toEqual(['K30', 'at0064']);
        });
      }
    } finally {
      await startClip(doc, 'after-A');
      await finishVideo(doc).catch(() => undefined);
      await doc.context().close().catch(() => undefined);
    }
    finish();
  });
});

// ------------------------------------------------------------------------------------------- API (อ่านอย่างเดียว) — ข้อมูล OPD Note ที่บันทึกแล้ว + ประวัติของแต่ละส่วน
test('API: อ่านกลุ่มฟอร์มที่บันทึกแล้วของผู้ป่วย (SBH4578_KEY)', { tag: ['@SBH-4578-API'] }, async ({ page }) => {
  const v = visit();
  const authorization = trackAuthorization(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  await expect.poll(() => authorization(), { timeout: 60_000 }).toBeTruthy();
  const get = async (u: string) => { const r = await page.request.get(u, { headers: { authorization: authorization() } }); return { status: r.status(), body: await r.json().catch(() => null) }; };
  const committed = await get(`/cortex-api/clinical-form-groups?encounterId=${v.en}&mode=committed&page=1&pageSize=100`);
  const out: Record<string, unknown> = { committed };
  const ids = new Set<string>();
  JSON.stringify(committed.body, (k, val) => { if (k === 'compositionId' || k === 'compositionUid') ids.add(String(val)); return val; });
  const gid = JSON.stringify(committed.body).match(/"groupId"\s*:\s*"?(\d+)/)?.[1] ?? JSON.stringify(committed.body).match(/"id"\s*:\s*(\d+)/)?.[1];
  for (const id of ids) out[`history ${id}`] = await get(`/cortex-api/clinical-form-groups/${gid}/compositions/${id.split('::')[0]}/history?attribution=true`);
  // อ่าน path เพิ่ม (เช่น preset ของ GENERAL OPD Note) — SBH4578_GET=/cortex-api/clinical-form-presets/2,…
  for (const p of (process.env.SBH4578_GET ?? '').split(',').filter(Boolean)) out[`GET ${p}`] = await get(p);
  fs.writeFileSync(path.join(DIR, `api-${KEY}.json`), JSON.stringify(out, null, 2));
  console.log(`  committed ${committed.status} · group ${gid} · compositions ${ids.size} → .cache/4578/api-${KEY}.json`);
});
