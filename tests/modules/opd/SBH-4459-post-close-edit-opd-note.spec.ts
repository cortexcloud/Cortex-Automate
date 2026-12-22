import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { FIELD_LABEL, VIEWER_GAP, captureSavedGroups, ensureGeneralFormsLoaded, ensureGeneralViewerLoaded, fillBodyChart, expectedValues, fillGeneralNoteAll, readGeneralViewer, sameValue, savedFlat, savedValues, scrollToSection, testPdf, type FilledSection, type GeneralNoteValues } from '../../../helpers/functions/opd-general-note';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { authFile } from '../../../utils/env';
import { OPD, saveDischarge, setVisitStatus } from '../../../mock-data/bizsim-opd';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { afterExamRow, clickDischarge } from '../../../mock-data/station-dc';
import { fillEmrScreening, rightMenu, scheduleAndCheckIn, type NurVisit } from '../../../mock-data/station-nur';
import { closeRegVisit, createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM, addCoverageFirst } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-4459 [Close visit] Save template ไม่ได้ — AC: ปิด Visit แล้วกลับมาแก้ไข OPD Record ได้ (รูปในการ์ด: 403 Clinical form access denied ที่ draft?postCloseEdit=true)
// EXE SBH-4916 · HPY SBH-4917 (TC-001 SBH-4920 · TC-002 SBH-4921) · EDG SBH-4918 (TC-003 SBH-4922) · UHP SBH-4919 (TC-004 SBH-4923) — รันบน SBH Dev (ผู้ใช้สั่ง 15 ธ.ค. 2026)
// OPD Note = แท็บ GENERAL OPD Note (emr-form-builder · มี draft) · แพทย์ = Doctor (เจ้าของ Note) · ผู้ป่วย AUTO 1 ราย ใช้ทุก TC (ปิด Visit คือ Pre-condition)
// state: .cache/4459/state-sbh-dev.json — เขียน pending ก่อนกดลงทะเบียน ไม่รู้ผล = หยุด ไม่สร้างซ้ำ · แต่ละขั้นจด flag ทำต่อได้
// รัน: npm run test:sbh-dev -- --headed --grep "@SBH-4459-PREP( |$)" → "@SBH-4459-EXPLORE( |$)"

const DIR = path.resolve('.cache/4459');
fs.mkdirSync(DIR, { recursive: true });
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
type Stored = { name?: string; pending?: boolean; hn?: string; vn?: string; en?: string; screened?: boolean; noted?: boolean; finished?: boolean; discharged?: boolean; closed?: boolean };
// ผู้ป่วย P = รอบแรก (แก้แค่ CC) · F = รอบกรอกครบทุกช่อง (ผู้ใช้สั่ง 15 ธ.ค. 2026) — เลือกด้วย SBH4459_KEY
const KEY = process.env.SBH4459_KEY ?? 'P';
// ผู้ป่วยรอบกรอกครบทุกช่อง: F (รอบแรก · แก้มาหลายรอบ) · G (รันใหม่ผู้ป่วยใหม่ ผู้ใช้สั่ง 15 ธ.ค. — หลักฐานสะอาด)
// H = หลักฐานบั๊กข้อ 2 (ผู้ใช้สั่ง 15 ธ.ค. 2026): แพทย์บันทึกแค่ CC + Diagnosis ก่อนปิด Visit → หลังปิดเพิ่มส่วนที่ไม่ได้กรอกไม่ได้
const PARTIAL = KEY === 'H';
const FULL = KEY !== 'P' && !PARTIAL;
const allState = (): Record<string, Stored> => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const readState = (): Stored => allState()[KEY] ?? {};
const saveState = (v: Stored) => fs.writeFileSync(STATE, JSON.stringify({ ...allState(), [KEY]: { ...readState(), ...v } }, null, 2));
const main = (page: Page) => page.getByRole('main');
export const NOTE_FIRST = 'SBH-4459 บันทึกครั้งแรก ก่อนปิด Visit';

// รอบกรอกครบทุกช่อง (ผู้ใช้สั่ง 15 ธ.ค. 2026 "ทดสอบแบบกรอกข้อมูลครบทุกช่อง ไม่ใช่แค่กรอก CC") — 0 = แพทย์ก่อนปิด Visit · 1 = TC-001/002 · 2 = TC-003 · 3 = TC-004 (กดยกเลิก)
// ข้อความไม่เป็น substring ของกัน · ตัวเลขต่างกันทุกรอบ · Document upload ต้องเป็น PDF
const ROUND_TAG = ['ก่อนปิด Visit', 'แก้ครั้งที่ 1', 'แก้ครั้งที่ 2', 'กดยกเลิก'] as const;
const pdfFor = (i: number) => testPdf(path.join(DIR, `sbh4459-doc-r${i}.pdf`), `SBH-4459 round ${i}`);
const round = (i: 0 | 1 | 2 | 3): GeneralNoteValues => {
  const t = ROUND_TAG[i];
  return {
    cc: `CC ${t}: ปวดศีรษะ (SBH-4459)`,
    pi: `PI ${t}: ปวดตื้อบริเวณขมับ ไม่มีไข้`,
    vitals: [
      { sys: '118', dia: '76', pr: '80', rr: '18', temp: '36.9', spo2: '98', pain: '3' },
      { sys: '124', dia: '82', pr: '86', rr: '20', temp: '37.4', spo2: '97', pain: '5' },
      { sys: '132', dia: '88', pr: '92', rr: '19', temp: '37.2', spo2: '96', pain: '6' },
      { sys: '128', dia: '84', pr: '76', rr: '17', temp: '36.6', spo2: '99', pain: '7' },
    ][i],
    body: [{ weight: '65', height: '170' }, { weight: '66', height: '171' }, { weight: '67', height: '172' }, { weight: '68', height: '173' }][i],
    peSummary: `PE ${t}: สรุปผลการตรวจร่างกาย`,
    peAbnormal: { row: i + 2, detail: `PE-detail ${t}` },
    bodyPoints: [[[0.2, 0.35]], [[0.45, 0.6]], [[0.65, 0.4]], [[0.85, 0.7]]][i] as [number, number][],
    docName: ['เอกสารทางการแพทย์', 'ใบรับรองแพทย์', 'รายงานสรุป', 'อื่นๆ'][i],
    docDetail: `DOC ${t}`,
    docFile: pdfFor(i),
    dxNote: `DX-note ${t}`,
    dxCode: ['K30', 'R51', 'J00', 'K30'][i],
    dxCategory: (['Principal', 'Comorbid', 'Complication', 'Principal'] as const)[i],
    dxStatus: (['Confirmed', 'Provisional', 'Confirmed', 'Provisional'] as const)[i],
    dxSeverity: (['Mild', 'Moderate', 'Severe', 'Mild'] as const)[i],
    dxOnset: ['2026-12-15T10:00', '2026-12-15T11:00', '2026-12-15T12:00', '2026-12-15T13:00'][i],
  };
};
const ROUND = [round(0), round(1), round(2), round(3)] as const;

/** หน้าต่างบัญชีอื่น (Doctor / Nurse) ของ SBH Dev + อัดวิดีโอ */
async function openRole(browser: Browser, role: 'Doctor' | 'Nurse'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const p = await context.newPage();
  await p.goto('/cortex/apps', { timeout: 180_000 });
  await expect(p.getByText('ผู้ป่วยนอก', { exact: true }).first()).toBeVisible({ timeout: 180_000 });
  await trackVideo(p, role);
  return p;
}

/** หน้า EMR ของ Visit (preset ตามสถานะ: opdV2 ระหว่างตรวจ · opdDischargedV2 หลังจำหน่าย ตามรูปในการ์ด) */
export async function gotoEmr(page: Page, v: { hn: string; vn: string; en: string }, preset = 'opdV2') {
  await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=${preset}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(main(page).getByText(`HN ${v.hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
}

/** แท็บ GENERAL OPD Note → แผงของแท็บ (SBH Dev 15 ธ.ค. 2026: ไม่มีแท็ก physical-examination-freetext-general-v1 แล้ว · หาจากชื่อส่วนบนจอ) */
export async function openGeneralNote(page: Page): Promise<Locator> {
  const tab = page.getByRole('tab', { name: /GENERAL OPD Note/i }).first();
  await expect(tab, 'หน้า EMR ต้องมีแท็บ GENERAL OPD Note').toBeVisible({ timeout: 120_000 });
  await tab.click();
  const panel = page.getByRole('tabpanel', { name: /GENERAL OPD Note/i }).filter({ visible: true }).first();
  await expect(panel.getByText('Chief complaint general', { exact: true }).first(), 'ต้องเห็นฟอร์ม GENERAL OPD Note').toBeVisible({ timeout: 120_000 });
  return panel;
}

/** ช่อง "สรุปอาการและอื่น ๆ" ของส่วน Chief complaint general — ช่องที่ใช้แก้ใน TC */
export const noteEditor = (page: Page): Locator =>
  page.getByRole('tabpanel', { name: /GENERAL OPD Note/i }).filter({ visible: true }).first()
    .locator('mb-input[path="chief_complaint_suggestion_general_v1/chief_complaint/presenting_problem"]').locator('textarea, input').first();

/** Diagnosis K30 (ถ้ายังไม่มี) + ปุ่ม บันทึก หัวฟอร์ม → POST clinical-form-groups/<id>/saves (แบบ SBH-4456 saveGeneral) */
export async function saveGeneral(page: Page): Promise<number> {
  const row = main(page).locator('[data-dx-index="0"]').first();
  await expect(row, 'ต้องเห็นแถว Diagnosis แถวแรก').toBeAttached({ timeout: 60_000 });
  await row.scrollIntoViewIfNeeded();
  if (!/K30/.test(await row.innerText())) {
    await row.getByRole('combobox').first().click();
    await page.keyboard.type('K30', { delay: 60 });
    const option = page.getByRole('option').filter({ visible: true }).filter({ hasText: /^\s*K30\b/ }).first();
    await expect(option, 'ค้น Diagnosis K30 ต้องเจอ').toBeVisible({ timeout: 20_000 });
    await option.click();
    await page.waitForTimeout(1_500);
  }
  await page.waitForTimeout(5_000);
  const save = main(page).getByText('GENERAL OPD Note', { exact: true }).filter({ visible: true }).last().locator('xpath=ancestor::*[.//button[normalize-space()="บันทึก"]][1]').getByRole('button', { name: 'บันทึก', exact: true }).first();
  await markEvidence(clicked(save, 'บันทึก'));
  await snapEvidence(page, 'ก่อนกด — บันทึก GENERAL OPD Note');
  await clearEvidenceMarks(page);
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(new URL(r.url()).pathname), { timeout: 90_000 });
  await save.click();
  const res = await saved;
  expect(res.ok(), `บันทึก GENERAL OPD Note ได้ ${res.status()} ${res.ok() ? '' : (await res.text()).slice(0, 300)}`).toBe(true);
  return res.status();
}

function visit(): NurVisit & { en: string } {
  const p = readState();
  if (!p.hn || !p.vn || !p.en) throw new Error('ยังไม่มีผู้ป่วย P ครบ HN / VN / EN — หยุด ไม่สร้างใหม่เอง');
  return { hn: p.hn, vn: p.vn, en: p.en } as NurVisit & { en: string };
}

test('PREP: ผู้ป่วย AUTO → Visit Walk-in → คัดกรอง → GENERAL OPD Note (Doctor) → ตรวจเสร็จ → จำหน่าย (Nurse) → ปิด Visit', { tag: ['@SBH-4459-PREP'] }, async ({ page, browser }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
  test.setTimeout(40 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });

  let s = readState();
  if (!s.hn) {
    if (s.pending) throw new Error(`"${s.name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
    const person = newTestPatient('SBH4459');
    saveState({ name: `${person.firstName} ${person.familyName}`, pending: true });
    const { patient, hn } = await registerRegPatient(page, authorization(), 'SBH4459', { person, contact: true });
    await openVisitPanel(page, hn);
    await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
    await addCoverageFirst(page, OPD.coverage);
    const created = await createVisit(page, print, { label: 'SBH-4459 P', patient, hn, detail: 'Walk-in' });
    saveState({ hn, vn: created.vn, en: created.ens[0], pending: false });
    const v: NurVisit = { ...created, hn, en: created.ens[0], patient };
    console.log(`  P: HN ${hn} · VN ${v.vn} · EN ${v.en}`);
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
    await fillEmrScreening(form, 'ปวดหัว 1 วัน', 'ปวดหัว 1 วัน ไม่มีไข้ (SBH-4459)');
    const save = main(page).getByRole('button', { name: /บันทึก/ }).filter({ visible: true }).and(page.locator('button:has-text("บันทึก")')).filter({ hasNotText: 'Note to nurse' }).first();
    const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_pre_assessment_v2'), { timeout: 40_000 });
    await save.click();
    expect((await saved).status(), 'บันทึกฟอร์มคัดกรอง').toBe(201);
    await page.waitForTimeout(3_000);
    await setVisitStatus(page, 'พร้อมตรวจ');
    saveState({ screened: true });
    console.log('  คัดกรองแล้ว · พร้อมตรวจ');
  }
  if (process.env.SBH4459_STOP === 'screened') { console.log(`  หยุดหลังคัดกรอง (SBH4459_STOP) · ${KEY}: HN ${v.hn} · ${v.vn} · ${v.en}`); return; }

  if (FULL && !readState().noted) {
    const doc = await openRole(browser, 'Doctor');
    try {
      await gotoEmr(doc, v);
      await openGeneralNote(doc);
      if (FULL) {
        // รอบกรอกครบทุกช่อง: แพทย์บันทึกครบทุกส่วนก่อนปิด Visit (หลังปิดแก้ได้เฉพาะส่วนที่มีข้อมูล — ปุ่ม เพิ่มข้อมูล ปิด)
        const filledAll = await fillGeneralNoteAll(doc, ROUND[0], (s) => console.log(s));
        fs.writeFileSync(path.join(DIR, 'round0-filled.txt'), filledAll.map((x) => `${x.section} · ${x.field} = ${x.value}`).join('\n'));
        await snapEvidence(doc, 'กรอก GENERAL OPD Note ครบทุกส่วน');
        await saveGeneral(doc);
        await doc.waitForTimeout(3_000);
        await snapEvidence(doc, 'หลังบันทึก GENERAL OPD Note ครั้งแรก');
        saveState({ noted: true });
        console.log('  Doctor บันทึก GENERAL OPD Note ครบทุกส่วนแล้ว');
      }
    } finally {
      await doc.context().close().catch(() => undefined);
    }
  }

  if (!FULL && !readState().noted) {
    const doc = await openRole(browser, 'Doctor');
    try {
      await gotoEmr(doc, v);
      await openGeneralNote(doc);
      if (PARTIAL) await ensureGeneralFormsLoaded(doc, (s) => console.log(s)); // ฟอร์มย่อย "ไม่สามารถแสดงฟอร์มได้" → ดาวน์โหลดอีกครั้ง
      const editor = noteEditor(doc);
      await expect(editor, 'ช่อง สรุปอาการและอื่น ๆ ต้องพิมพ์ได้').toBeVisible({ timeout: 90_000 });
      await editor.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await editor.fill(NOTE_FIRST);
      await markEvidence(filled(editor, NOTE_FIRST));
      await snapEvidence(doc, 'กรอก GENERAL OPD Note ครั้งแรก');
      await clearEvidenceMarks(doc);
      if (PARTIAL) {
        // ก่อนปิด Visit: ส่วนที่ไม่ได้กรอก (เช่น Vital signs) ยังมีช่องให้กรอก — ไว้เทียบกับหลังปิด
        const panel = notePanel(doc);
        await scrollToSection(panel, 'Vital signs general');
        const vitals = panel.getByText('Vital signs general', { exact: true }).first();
        await markEvidence(expected(vitals, 'ก่อนปิด Visit: ส่วนที่ไม่ได้กรอกยังมีช่องให้กรอก (ไม่กรอก)'));
        await snapEvidence(doc, 'ก่อนปิด Visit — ส่วนอื่นยังกรอกได้');
        await clearEvidenceMarks(doc);
      }
      await saveGeneral(doc);
      await doc.waitForTimeout(3_000);
      await snapEvidence(doc, 'หลังบันทึก GENERAL OPD Note ครั้งแรก');
      saveState({ noted: true });
      console.log(`  Doctor บันทึก GENERAL OPD Note แล้ว${PARTIAL ? ' (แค่ CC + Diagnosis)' : ''}`);
    } finally {
      await doc.context().close().catch(() => undefined);
    }
  }

  if (!readState().finished) {
    await gotoEmr(page, v);
    await expect(main(page).locator('.ant-select[class*="status-select"]').filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(3_000);
    await setVisitStatus(page, 'ตรวจเสร็จ');
    saveState({ finished: true });
    console.log('  ตรวจเสร็จ');
  }

  if (!readState().discharged) {
    const nurse = await openRole(browser, 'Nurse');
    try {
      const row = await afterExamRow(nurse, v.hn);
      await clickDischarge(nurse, row);
      const d = await saveDischarge(nurse);
      saveState({ discharged: true });
      console.log(`  จำหน่ายแล้ว (${d.dischargeTypeCode}${d.falseError ? ` · แจ้งเตือนหลอก: ${d.falseError}` : ''})`);
    } finally {
      await nurse.context().close().catch(() => undefined);
    }
  }

  if (!readState().closed) {
    console.log(`  ${await closeRegVisit(page, v.hn, v.vn)}`);
    saveState({ closed: true });
  }
});


// ------------------------------------------------------------------------------------------- TC-001–004 (Super_User)
// ผู้ใช้เลือก 15 ธ.ค. 2026: บัญชี Doctor (เจ้าของ Note) ได้ canEditAfterClose=false ทุกฟอร์ม (ไม่มีปุ่ม แก้ไข) → รันด้วย Super_User (user1 · ได้ true)
// ลำดับจริงจากโค้ดแอป: แก้ไข → แก้ข้อความ → บันทึก → หน้าต่าง "เหตุผลในการแก้ไขหลังปิด Encounter" → ตกลง / ยกเลิก (ผู้ใช้ให้แก้ Test Step ให้ตรงจริง)
const TEXT = {
  1: 'SBH-4459 แก้ไขหลังปิด Visit ครั้งที่ 1',
  2: 'SBH-4459 แก้ไขหลังปิด Visit ครั้งที่ 2',
  3: 'SBH-4459 ครั้งที่ 3 (กดยกเลิกที่หน้าต่างเหตุผล)',
} as const;
const ISSUE = { 1: 'SBH-4920', 2: 'SBH-4921', 3: 'SBH-4922', 4: 'SBH-4923' } as const;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const notePanel = (page: Page) => page.getByRole('tabpanel', { name: /GENERAL OPD Note/i }).filter({ visible: true }).first();
const presentingText = (page: Page) => notePanel(page).getByText(/^SBH-4459 /).first();

/** Super_User: หน้า EMR หลังจำหน่าย → แถบหัวแผง EMR (y ~166) → แท็บ GENERAL OPD Note */
async function openNoteAsSuper(page: Page, v: { hn: string; vn: string; en: string }) {
  await gotoEmr(page, v, 'opdDischargedV2');
  await page.waitForTimeout(8_000);
  if (!(await page.getByRole('tab', { name: /GENERAL OPD Note/i }).filter({ visible: true }).count())) {
    const boxes = await page.getByText('EMR', { exact: true }).evaluateAll((els) => els.map((e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width }; }));
    const top = boxes.filter((b) => b.w > 0 && b.y < 190).sort((a, b) => a.y - b.y)[0];
    if (!top) throw new Error('หาแถบ EMR ของแผงไม่เจอ');
    await page.mouse.click(top.x, top.y);
  }
  await openGeneralNote(page);
  await page.mouse.move(960, 700);
  await page.waitForTimeout(4_000);
}

/** จด request ของฟอร์มกลุ่ม (draft / saves) + ข้อความ access denied */
function trackForm(page: Page) {
  const list: { m: string; s: number; u: string; denied: boolean }[] = [];
  page.on('response', async (r) => {
    const u = r.url();
    if (!/clinical-form-groups/.test(u) || r.request().method() === 'GET') return;
    const body = r.status() >= 400 ? await r.text().catch(() => '') : '';
    list.push({ m: r.request().method(), s: r.status(), u: u.replace(/^https?:\/\/[^/]+/, '').replace(/clinical-form-groups\/[^/?]+/, 'clinical-form-groups/<id>'), denied: /ACCESS_DENIED|access denied/i.test(body) });
  });
  return list;
}
const summary = (l: ReturnType<typeof trackForm>, from: number) => l.slice(from).map((x) => `${x.m} ${x.s} ${x.u}${x.denied ? ' (ACCESS_DENIED)' : ''}`).join(' · ') || '-';

const reasonDialog = (page: Page) => page.getByRole('dialog').filter({ hasText: 'เหตุผลในการแก้ไขหลังปิด Encounter' }).last();
const deniedText = (page: Page) => page.getByText(/Clinical form access denied|ACCESS_DENIED/i).filter({ visible: true });

/** กด บันทึก → หน้าต่างเหตุผล → กรอกเหตุผล */
async function openReason(page: Page, reason: string) {
  const save = notePanel(page).getByRole('button', { name: 'บันทึก', exact: true }).first();
  await expect(save).toBeEnabled({ timeout: 30_000 });
  await markEvidence(clicked(save, 'บันทึก'));
  await snapEvidence(page, 'ก่อนกด — บันทึก');
  await clearEvidenceMarks(page);
  await save.click();
  const dialog = reasonDialog(page);
  await expect(dialog, 'กดบันทึกแล้วต้องขึ้นหน้าต่างเหตุผล').toBeVisible({ timeout: 30_000 });
  const box = dialog.locator('textarea, input[type="text"], input:not([type])').first();
  await box.fill(reason);
  return { dialog, box };
}

/** กด แก้ไข → ป้าย กำลังแก้ไข → กรอกใหม่ครบทุกส่วนตาม ROUND[r] (ภาพต่อส่วน) */
async function beginEditAll(page: Page, r: 1 | 2 | 3, shots: boolean) {
  const panel = notePanel(page);
  const edit = panel.getByRole('button', { name: 'แก้ไข', exact: true }).first();
  await expect(panel.getByText('ปิด Encounter แล้ว — อ่านอย่างเดียว').first(), 'ก่อนแก้ต้องเป็นแบบอ่านอย่างเดียว').toBeVisible({ timeout: 60_000 });
  await expect(edit, 'ต้องมีปุ่ม แก้ไข').toBeVisible({ timeout: 60_000 });
  await markEvidence(expected(panel.getByText('ปิด Encounter แล้ว — อ่านอย่างเดียว').first(), 'ปิด Visit แล้ว'), clicked(edit, 'แก้ไข'));
  await snapEvidence(page, 'ก่อนกด — แก้ไข');
  await clearEvidenceMarks(page);
  await edit.click();
  const banner = panel.getByText('กำลังแก้ไขรายการเดิมหลังปิด Encounter').first();
  await expect(banner, 'หลังกดแก้ไขต้องขึ้น กำลังแก้ไขรายการเดิมหลังปิด Encounter').toBeVisible({ timeout: 30_000 });
  await expect(noteEditor(page), 'ช่องสรุปอาการต้องแก้ได้').toBeEditable({ timeout: 60_000 });
  const filledList = await fillGeneralNoteAll(page, ROUND[r], (s) => console.log(s), { skipBody: SKIP_BODY });
  await page.waitForTimeout(5_000); // รอระบบเก็บร่าง (PUT draft?postCloseEdit=true)
  if (shots) {
    // ภาพต่อส่วน: กรอบเปล่าทุกช่องของส่วน + ป้ายเดียวที่ช่องแรก (ช่องชิดกัน ป้ายทับกันเอง)
    const sections = [...new Set(filledList.map((x) => x.section))];
    for (const sec of sections) {
      const items = filledList.filter((x) => x.section === sec);
      await items[0].target.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await page.waitForTimeout(500);
      await markEvidence(filled(items[0].target, `${sec}`), ...items.slice(1).map((x) => x.target));
      await snapEvidence(page, `กรอก — ${sec.replace(/ general$/, '')}`);
      await clearEvidenceMarks(page);
    }
  }
  return { banner, filledList };
}

/** โหลดหน้าใหม่ (Super_User) → รอหน้าอ่านอย่างเดียว → อ่านค่าบนจอ + ข้อมูลที่บันทึก (GET clinical-form-groups) แล้วเทียบกับ ROUND[want]
 *  Body chart เทียบรหัสภาพวาดที่บันทึก: chart = 'changed' (ต้องต่างจาก prevChart) / 'same' (ต้องเท่าเดิม)
 *  ช่องที่หน้าอ่านอย่างเดียวไม่แสดง (VIEWER_GAP) ตัดสินจากข้อมูลที่บันทึก + เขียนในช่องผล */
async function reloadAndCompare(page: Page, v: { hn: string; vn: string; en: string }, want: 0 | 1 | 2, opt: { prevChart?: string; chart?: 'changed' | 'same'; docFile?: string } = {}) {
  const cap = captureSavedGroups(page);
  await openNoteAsSuper(page, v);
  await ensureGeneralViewerLoaded(page, (s) => console.log(s));
  for (let i = 0; i < 30 && !cap.get(); i++) await page.waitForTimeout(1_000);
  cap.stop();
  const flat = savedFlat(cap.get());
  const row = ROUND[want].peAbnormal.row;
  const api = savedValues(flat, row);
  const { values: view, version, sections } = await readGeneralViewer(page, row);
  const exp = expectedValues(ROUND[want]);
  const rows: { label: string; values: string[]; same: boolean; result?: string }[] = Object.keys(exp).map((k) => {
    const okApi = sameValue(k, api[k], exp[k], 'api');
    const gap = VIEWER_GAP.includes(k);
    const okView = gap || sameValue(k, view[k], exp[k], 'viewer');
    return { label: FIELD_LABEL[k] ?? k, values: [exp[k], view[k] || '-', api[k] || '-'], same: okApi && okView, ...(gap && okApi ? { result: '✓ บันทึกแล้ว (จอไม่แสดง)' } : {}) };
  });
  if (opt.docFile) rows.push({ label: FIELD_LABEL.docFile, values: [opt.docFile, view.docFile || '-', api.docFile || '-'], same: view.docFile.includes(opt.docFile) && api.docFile.includes(opt.docFile) });
  if (opt.chart) {
    const ok = opt.chart === 'changed' ? !!api.bodyChart && api.bodyChart !== opt.prevChart : api.bodyChart === opt.prevChart;
    rows.push({ label: FIELD_LABEL.bodyChart, values: [opt.chart === 'changed' ? `ภาพใหม่ (≠ ${short(opt.prevChart)})` : `ภาพเดิม ${short(opt.prevChart)}`, view.bodyChart || '-', short(api.bodyChart)], same: ok, ...(ok ? { result: '✓ ตรง (จอไม่แสดงภาพ)' } : {}) });
  }
  const bad = rows.filter((x) => !x.same).map((x) => `${x.label}: ต้องการ ${x.values[0]} · บนจอ ${x.values[1]} · บันทึก ${x.values[2]}`);
  return { rows, bad, api, view, version, sections, flat };
}
const short = (id?: string) => (id ? `…${id.slice(-6)}` : '-');

// รอบแยกปัญหา: แก้ทุกส่วนยกเว้น Body chart (วาดหลังปิด Visit → 400 แล้วร่างค้าง Saving Draft)
const SKIP_BODY = process.env.SBH4459_SKIP_BODY === '1';
const TEXT_KEYS = ['cc', 'pi', 'peSummary', 'peDetail', 'docDetail', 'dxNote'];
const verNum = (s?: string) => Number((s ?? '').match(/\d+/)?.[0] ?? 0);
const verText = (v: Record<string, string>) => Object.entries(v).filter(([, x]) => x).map(([k, x]) => `${k.replace(/ general$/, '')} ${x}`).join(' · ');

/** ภาพหลักฐานหลังโหลดหน้าใหม่ต่อส่วน (Expected · ไม่มีป้ายซ้อนช่อง) */
async function snapSections(page: Page, label: string) {
  const panel = notePanel(page);
  for (const sec of ['Chief complaint general', 'Vital signs general', 'Physical examination general', 'Body chart', 'Document upload general', 'Diagnosis general']) {
    const h = await scrollToSection(panel, sec);
    await markEvidence(expected(h, `${label}`));
    await snapEvidence(page, `${label} — ${sec.replace(/ general$/, '')}`);
    await clearEvidenceMarks(page);
  }
}

const saveResponse = (page: Page) => page.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(new URL(r.url()).pathname), { timeout: 90_000 });

test.describe('SBH-4459 แก้ไข OPD Note หลังปิด Visit (Super_User)', () => {
  test.use({ storageState: authFile('Super_User') });
  test('TC-001–004: แก้ไข GENERAL OPD Note ครบทุกช่องหลังปิด Visit · บันทึก 2 ครั้ง · กดยกเลิกที่หน้าต่างเหตุผล', {
    tag: ['@SBH-4459', '@SBH-4459-TC', ...Object.values(ISSUE).map((i) => `@${i}`)],
    annotation: [linear('SBH-4459'), ...Object.values(ISSUE).map(linear)],
  }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.skip(!FULL, 'รอบกรอกครบทุกช่องใช้ผู้ป่วย F / G (SBH4459_KEY)');
    test.setTimeout(45 * 60_000);
    if (!readState().closed) throw new Error('ยังไม่ได้ปิด Visit — รัน PREP ก่อน');
    const v = visit();
    const { note, soft, finish } = makeRunner(page);
    const form = trackForm(page);
    note('ข้อมูล', `HN ${v.hn} · ${v.vn} · ${v.en} (แพทย์บันทึกครบทุกส่วน แล้วปิด Visit ที่การเงิน) · บัญชี Super_User`);
    const only = (process.env.SBH4459_ONLY ?? '1,2,3,4').split(',').map(Number);
    const files: Record<number, string> = {};

    // ค่าที่แพทย์บันทึกก่อนปิด Visit (ตั้งต้น · รหัสภาพ Body chart · VERSION)
    const base = await reloadAndCompare(page, v, 0);
    let chart = base.api.bodyChart;
    let prevVer = verNum(base.version['Chief complaint general']);
    note('ข้อมูลก่อนแก้', `ค่าที่แพทย์บันทึกก่อนปิด Visit ตรง ${base.rows.length - base.bad.length}/${base.rows.length}${base.bad.length ? ` · ไม่ตรง: ${base.bad.join(' | ')}` : ''} · ${verText(base.version)}`);
    fs.writeFileSync(path.join(DIR, 'base-read.json'), JSON.stringify({ api: base.api, view: base.view, version: base.version }, null, 1));
    let ok1 = false;
    if (only.includes(1)) {
      await startClip(page, 'TC-001');
      ok1 = await soft(`TC-001 (${ISSUE[1]}) กดแก้ไข → แก้ครบทุกช่อง → ไม่มี Clinical form access denied`, async () => {
        const from = form.length;
        const { banner, filledList } = await beginEditAll(page, 1, true);
        files[1] = filledList.find((x) => x.field === 'เอกสารแนบ')?.value ?? '';
        const bad = form.slice(from).filter((x) => x.s >= 400);
        note('TC-001', `แก้ ${filledList.length} ช่อง (${[...new Set(filledList.map((x) => x.section))].join(' · ')}) · คำสั่ง: ${summary(form, from)}`);
        await banner.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await markEvidence(expected(banner, `เข้าโหมดแก้ไขหลังปิด · แก้ ${filledList.length} ช่อง`));
        expect(await deniedText(page).count(), 'ต้องไม่มีข้อความ Clinical form access denied').toBe(0);
        expect(bad.map((x) => `${x.m} ${x.s} ${x.u}`), 'คำสั่งเก็บร่างต้องไม่ถูกปฏิเสธ').toEqual([]);
      });
    }

    if (only.includes(2)) {
      if (only.includes(1) && !ok1) note('TC-002', 'ตรวจไม่ได้ เพราะ TC-001 แก้ไขไม่สำเร็จ');
      else {
        if (!only.includes(1)) files[1] = (await beginEditAll(page, 1, false)).filledList.find((x) => x.field === 'เอกสารแนบ')?.value ?? '';
        await startClip(page, 'TC-002');
        await soft(`TC-002 (${ISSUE[2]}) บันทึก + เหตุผล → สำเร็จ · โหลดหน้าใหม่แล้วทุกช่องเป็นค่าที่แก้`, async () => {
          const from = form.length;
          const { dialog, box } = await openReason(page, 'ทดสอบ SBH-4459 แก้ไขครบทุกช่อง ครั้งที่ 1');
          const ok = dialog.getByRole('button', { name: /ตก\s*ลง/ }).first();
          await markEvidence(expected(dialog.getByText('เหตุผลในการแก้ไขหลังปิด Encounter').first(), 'หน้าต่างเหตุผล'), filled(box, 'เหตุผล'), clicked(ok, 'ตกลง'));
          await snapEvidence(page, 'ก่อนกด — ตกลง (ครั้งที่ 1)');
          await clearEvidenceMarks(page);
          const saved = saveResponse(page);
          await ok.click();
          const res = await saved;
          note('TC-002', `บันทึก: POST saves ${res.status()} · ${summary(form, from)}`);
          expect(res.ok(), `บันทึกต้องสำเร็จ ได้ ${res.status()}`).toBe(true);
          await expect(dialog).toBeHidden({ timeout: 30_000 });
          await page.waitForTimeout(4_000);
          expect(await deniedText(page).count(), 'ต้องไม่มีข้อความ access denied').toBe(0);
          await snapEvidence(page, 'หลังกด — ตกลง (ครั้งที่ 1)');
          const r1 = await reloadAndCompare(page, v, 1, { prevChart: chart, chart: SKIP_BODY ? 'same' : 'changed', docFile: files[1] });
          chart = r1.api.bodyChart || chart;
          const ver = verNum(r1.version['Chief complaint general']);
          r1.rows.push({ label: 'VERSION (Chief complaint)', values: [`มากกว่า ${prevVer}`, String(ver), '-'], same: ver > prevVer });
          prevVer = ver || prevVer;
          const bad = r1.rows.filter((x) => !x.same).map((x) => `${x.label}: ต้องการ ${x.values[0]} · บนจอ ${x.values[1]} · บันทึก ${x.values[2]}`);
          note('TC-002', `หลังโหลดหน้าใหม่: ตรง ${r1.rows.length - bad.length}/${r1.rows.length}${bad.length ? ` · ไม่ตรง: ${bad.join(' | ')}` : ''} · ${verText(r1.version)}`);
          fs.writeFileSync(path.join(DIR, 'tc002-read.json'), JSON.stringify({ api: r1.api, view: r1.view, version: r1.version }, null, 1));
          await snapSections(page, 'หลังโหลดหน้าใหม่');
          await showCompareTable(page, 'TC-002 ค่าที่แก้ครั้งที่ 1 vs หน้าอ่านอย่างเดียว / ข้อมูลที่บันทึก (โหลดหน้าใหม่)', ['ค่าที่แก้', 'บนจอ', 'ข้อมูลที่บันทึก'], r1.rows);
          await snapEvidence(page, 'ตารางเทียบ — ครั้งที่ 1');
          expect(bad, 'ทุกช่องต้องแสดงค่าที่แก้หลังโหลดหน้าใหม่').toEqual([]);
        });
        await hideCompareTable(page);
      }
    }

    if (only.includes(3)) {
      await startClip(page, 'TC-003');
      await soft(`TC-003 (${ISSUE[3]}) แก้ครบทุกช่องครั้งที่ 2 หลังโหลดหน้าใหม่ → บันทึกได้ · ค่าล่าสุด · ไม่ซ้ำ`, async () => {
        const from = form.length;
        files[2] = (await beginEditAll(page, 2, true)).filledList.find((x) => x.field === 'เอกสารแนบ')?.value ?? '';
        const { dialog, box } = await openReason(page, 'ทดสอบ SBH-4459 แก้ไขครบทุกช่อง ครั้งที่ 2');
        const ok = dialog.getByRole('button', { name: /ตก\s*ลง/ }).first();
        await markEvidence(filled(box, 'เหตุผล'), clicked(ok, 'ตกลง'));
        await snapEvidence(page, 'ก่อนกด — ตกลง (ครั้งที่ 2)');
        await clearEvidenceMarks(page);
        const saved = saveResponse(page);
        await ok.click();
        const res = await saved;
        note('TC-003', `บันทึกครั้งที่ 2: POST saves ${res.status()} · ${summary(form, from)}`);
        expect(res.ok(), `บันทึกครั้งที่ 2 ต้องสำเร็จ ได้ ${res.status()}`).toBe(true);
        await expect(dialog).toBeHidden({ timeout: 30_000 });
        await page.waitForTimeout(4_000);
        const r2 = await reloadAndCompare(page, v, 2, { prevChart: chart, chart: SKIP_BODY ? 'same' : 'changed', docFile: files[2] });
        chart = r2.api.bodyChart || chart;
        const e1 = expectedValues(ROUND[1]);
        const old = TEXT_KEYS.filter((k) => r2.view[k].includes(e1[k]) || r2.api[k].includes(e1[k])).map((k) => FIELD_LABEL[k]);
        const ccCount = (r2.sections['Chief complaint general'] ?? []).filter((x) => x === 'Presenting problem').length;
        const dxCount = Object.keys(r2.flat).some((k) => /problem_diagnosis:1\//.test(k)) ? 2 : 1;
        const docCount = Object.keys(r2.flat).filter((k) => /document_uploads\/document:\d+\/file_name$/.test(k)).length;
        const ver = verNum(r2.version['Chief complaint general']);
        r2.rows.push({ label: 'ค่าครั้งที่ 1 ค้างในช่องข้อความ', values: ['ไม่มี', old.join(', ') || 'ไม่มี', '-'], same: old.length === 0 });
        r2.rows.push({ label: 'จำนวน CC / Diagnosis / เอกสาร', values: ['1 / 1 / 1', `${ccCount} / ${dxCount} / ${docCount}`, '-'], same: ccCount === 1 && dxCount === 1 });
        r2.rows.push({ label: 'VERSION (Chief complaint)', values: [`มากกว่า ${prevVer}`, String(ver), '-'], same: ver > prevVer });
        prevVer = ver || prevVer;
        const bad = r2.rows.filter((x) => !x.same).map((x) => `${x.label}: ต้องการ ${x.values[0]} · บนจอ ${x.values[1]} · บันทึก ${x.values[2]}`);
        note('TC-003', `หลังโหลดหน้าใหม่: ตรง ${r2.rows.length - bad.length}/${r2.rows.length}${bad.length ? ` · ไม่ตรง: ${bad.join(' | ')}` : ''} · ${verText(r2.version)}`);
        fs.writeFileSync(path.join(DIR, 'tc003-read.json'), JSON.stringify({ api: r2.api, view: r2.view, version: r2.version }, null, 1));
        await snapSections(page, 'หลังโหลดหน้าใหม่ (ครั้งที่ 2)');
        await showCompareTable(page, 'TC-003 ค่าที่แก้ครั้งที่ 2 vs หน้าอ่านอย่างเดียว / ข้อมูลที่บันทึก (โหลดหน้าใหม่)', ['ค่าที่แก้', 'บนจอ', 'ข้อมูลที่บันทึก'], r2.rows);
        await snapEvidence(page, 'ตารางเทียบ — ครั้งที่ 2');
        expect(bad, 'ทุกช่องต้องเป็นค่าที่แก้ครั้งที่ 2 · ไม่เหลือค่าครั้งที่ 1 · ไม่ซ้ำ · VERSION เพิ่ม').toEqual([]);
      });
      await hideCompareTable(page);
    }

    if (only.includes(4)) {
      await startClip(page, 'TC-004');
      await soft(`TC-004 (${ISSUE[4]}) แก้ครบทุกช่อง → กดยกเลิกที่หน้าต่างเหตุผล → ไม่บันทึก · ข้อมูลเดิมไม่เปลี่ยน`, async () => {
        const before: 1 | 2 = only.includes(3) ? 2 : 1;
        const from = form.length;
        await beginEditAll(page, 3, false);
        await snapEvidence(page, 'กรอกครบทุกช่อง (ค่าที่จะกดยกเลิก)');
        const { dialog, box } = await openReason(page, 'ทดสอบ SBH-4459 กดยกเลิก');
        const cancel = dialog.getByRole('button', { name: /ยกเลิก/ }).first();
        await markEvidence(filled(box, 'เหตุผล'), clicked(cancel, 'ยกเลิก'));
        await snapEvidence(page, 'ก่อนกด — ยกเลิก (หน้าต่างเหตุผล)');
        await clearEvidenceMarks(page);
        await cancel.click();
        await expect(dialog, 'กดยกเลิกแล้วหน้าต่างต้องปิด').toBeHidden({ timeout: 30_000 });
        await page.waitForTimeout(3_000);
        const saves = form.slice(from).filter((x) => x.m === 'POST' && /\/saves$/.test(x.u));
        note('TC-004', `หลังกดยกเลิก: POST saves ${saves.length} ครั้ง · ${summary(form, from)}`);
        await snapEvidence(page, 'หลังกด — ยกเลิก (หน้าต่างเหตุผล)');
        expect(saves.length, 'กดยกเลิกต้องไม่บันทึก').toBe(0);
        const r3 = await reloadAndCompare(page, v, before, { prevChart: chart, chart: 'same', docFile: files[before] });
        const e3 = expectedValues(ROUND[3]);
        const leaked = TEXT_KEYS.filter((k) => r3.view[k].includes(e3[k]) || r3.api[k].includes(e3[k])).map((k) => FIELD_LABEL[k]);
        const ver = verNum(r3.version['Chief complaint general']);
        const retained = await notePanel(page).getByText(/เก็บการแก้ไขที่ยังไม่บันทึกไว้/).count();
        r3.rows.push({ label: 'ค่าที่กดยกเลิกโผล่', values: ['ไม่มี', leaked.join(', ') || 'ไม่มี', '-'], same: leaked.length === 0 });
        r3.rows.push({ label: 'VERSION (Chief complaint)', values: [`เท่าเดิม ${prevVer}`, String(ver), '-'], same: ver === prevVer });
        const bad = r3.rows.filter((x) => !x.same).map((x) => `${x.label}: ต้องการ ${x.values[0]} · บนจอ ${x.values[1]} · บันทึก ${x.values[2]}`);
        note('TC-004', `หลังโหลดหน้าใหม่: ค่าเดิม (ครั้งที่ ${before}) ตรง ${r3.rows.length - bad.length}/${r3.rows.length}${bad.length ? ` · ไม่ตรง: ${bad.join(' | ')}` : ''} · แถบเก็บร่าง ${retained} · ${verText(r3.version)}`);
        fs.writeFileSync(path.join(DIR, 'tc004-read.json'), JSON.stringify({ api: r3.api, view: r3.view, version: r3.version }, null, 1));
        await snapSections(page, 'หลังโหลดหน้าใหม่ (หลังกดยกเลิก)');
        await showCompareTable(page, `TC-004 ค่าที่บันทึกล่าสุด (ครั้งที่ ${before}) vs หน้าอ่านอย่างเดียว / ข้อมูลที่บันทึก หลังกดยกเลิก`, ['ค่าเดิม', 'บนจอ', 'ข้อมูลที่บันทึก'], r3.rows);
        await snapEvidence(page, 'ตารางเทียบ — หลังกดยกเลิก');
        expect(bad, 'ทุกช่องต้องเป็นค่าเดิม · ค่าที่กดยกเลิกไม่ถูกบันทึก · VERSION เท่าเดิม').toEqual([]);
      });
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    // เก็บกวาด: ถ้ายังมีโหมดแก้ไขค้าง กด ยกเลิกการแก้ไข + ยืนยัน (นอกคลิป TC)
    const cancelEdit = notePanel(page).getByRole('button', { name: 'ยกเลิกการแก้ไข' }).first();
    if (await cancelEdit.isVisible().catch(() => false)) {
      await cancelEdit.click();
      const confirm = page.locator('.ant-popover:visible, .ant-popconfirm:visible').getByRole('button', { name: /ตก\s*ลง|ยืนยัน|OK|Yes/ }).first();
      if (await confirm.isVisible().catch(() => false)) await confirm.click();
      await page.waitForTimeout(3_000);
      note('เก็บกวาด', `กด ยกเลิกการแก้ไข (ร่างค้างจาก TC-004) · ${summary(form, form.length - 3)}`);
    }
    fs.writeFileSync(path.join(DIR, 'tc-requests-full.txt'), form.map((x) => `${x.m} ${x.s} ${x.u}${x.denied ? ' ACCESS_DENIED' : ''}`).join('\n'));
    finish();
  });
});

// หลักฐานบั๊ก (ผู้ใช้สั่ง 15 ธ.ค. 2026 "ร่างการ์ดบั๊กให้ดูก่อน"): แก้ Body chart หลังปิด Visit → POST body-chart-annotation 400
// "Invalid attachment encounter context" → ร่างค้าง Saving Draft · ปุ่ม บันทึก / ยกเลิกการแก้ไข กดไม่ได้ — รันหลังเทส TC (ทิ้งร่างค้างไว้)
test.describe('SBH-4459 บั๊ก Body chart หลังปิด Visit (Super_User)', () => {
  test.use({ storageState: authFile('Super_User') });
  test('Body chart: กดแก้ไขหลังปิด Visit → วาด → เก็บภาพวาดไม่ได้ · ร่างค้าง · บันทึกไม่ได้', { tag: ['@SBH-4459', '@SBH-4459-BODY'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.skip(!FULL, 'ใช้ผู้ป่วยรอบกรอกครบทุกช่อง (SBH4459_KEY)');
    test.setTimeout(15 * 60_000);
    if (!readState().closed) throw new Error('ยังไม่ได้ปิด Visit — รัน PREP ก่อน');
    const v = visit();
    const { note, soft, finish } = makeRunner(page);
    const upload: { s: number; body: string }[] = [];
    page.on('response', async (r) => {
      if (r.request().method() === 'POST' && /body-chart-annotation/.test(r.url())) upload.push({ s: r.status(), body: (await r.text().catch(() => '')).slice(0, 200) });
    });
    note('ข้อมูล', `HN ${v.hn} · ${v.vn} · ${v.en} (ปิด Visit แล้ว) · บัญชี Super_User`);
    await openNoteAsSuper(page, v);
    await startClip(page, 'BUG');
    await soft('BUG Body chart: กดแก้ไข → วาด Body chart → เก็บภาพวาดไม่ได้ · ร่างค้าง · บันทึกไม่ได้', async () => {
      const panel = notePanel(page);
      const edit = panel.getByRole('button', { name: 'แก้ไข', exact: true }).first();
      await expect(edit, 'ต้องมีปุ่ม แก้ไข').toBeVisible({ timeout: 60_000 });
      await markEvidence(clicked(edit, 'แก้ไข'));
      await snapEvidence(page, 'ก่อนกด — แก้ไข');
      await clearEvidenceMarks(page);
      await edit.click();
      await expect(panel.getByText('กำลังแก้ไขรายการเดิมหลังปิด Encounter').first()).toBeVisible({ timeout: 30_000 });
      await ensureGeneralFormsLoaded(page, (s) => console.log(s));
      const out: FilledSection[] = [];
      await fillBodyChart(page, ROUND[1], out, (s) => console.log(s));
      await markEvidence(filled(out[0].target, 'วาด Body chart'));
      await snapEvidence(page, 'วาด — Body chart');
      await clearEvidenceMarks(page);
      await expect.poll(() => upload.length, { message: 'ต้องมีคำสั่งเก็บภาพวาด', timeout: 60_000 }).toBeGreaterThan(0);
      await page.waitForTimeout(20_000); // ให้เห็นว่าค้างจริง ไม่ใช่กำลังเก็บ
      await scrollToSection(panel, 'Chief complaint general');
      const saving = panel.getByText(/^Saving Draft$/).first();
      const save = panel.getByRole('button', { name: 'บันทึก', exact: true }).first();
      const cancelEdit = panel.getByRole('button', { name: 'ยกเลิกการแก้ไข' }).first();
      const savingVisible = await saving.isVisible().catch(() => false);
      const saveEnabled = await save.isEnabled().catch(() => false);
      const cancelEnabled = await cancelEdit.isEnabled().catch(() => false);
      note('BUG', `POST body-chart-annotation: ${upload.map((u) => `${u.s} ${u.body}`).join(' | ')} · หลัง 20 วิ: Saving Draft ${savingVisible ? 'ค้าง' : 'ไม่ค้าง'} · ปุ่มบันทึก ${saveEnabled ? 'กดได้' : 'กดไม่ได้'} · ยกเลิกการแก้ไข ${cancelEnabled ? 'กดได้' : 'กดไม่ได้'}`);
      await markEvidence(...[savingVisible ? expected(saving, 'ค้าง Saving Draft') : null, expected(save, saveEnabled ? 'บันทึก กดได้' : 'บันทึก กดไม่ได้')].filter((x): x is NonNullable<typeof x> => !!x));
      await showCompareTable(page, 'บั๊ก Body chart หลังปิด Visit — ที่ควรเป็น vs ที่เกิดจริง', ['ที่ควรเป็น', 'ที่เกิดจริง'], [
        { label: 'เก็บภาพวาด (POST body-chart-annotation)', values: ['สำเร็จ (2xx)', `${upload[0].s} ${upload[0].body}`], same: upload[0].s < 400 },
        { label: 'สถานะร่าง (หลังวาด 20 วิ)', values: ['Saved', savingVisible ? 'Saving Draft ค้าง' : 'ไม่ค้าง'], same: !savingVisible },
        { label: 'ปุ่ม บันทึก', values: ['กดได้', saveEnabled ? 'กดได้' : 'กดไม่ได้'], same: saveEnabled },
        { label: 'ปุ่ม ยกเลิกการแก้ไข', values: ['กดได้', cancelEnabled ? 'กดได้' : 'กดไม่ได้'], same: cancelEnabled },
      ], { side: 'bottom' });
      await snapEvidence(page, 'ผล — Body chart หลังปิด Visit');
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });
});

// หลักฐานบั๊กข้อ 2 (ผู้ใช้สั่ง 15 ธ.ค. 2026 "ในกรณีที่เราไม่ได้กรอกข้อมูลมาก่อนและมาแก้ไขตอนหลังพบว่าไม่สามารถแก้ไขได้ … ถือว่าบั๊ค"):
// ผู้ป่วย H (แพทย์บันทึกแค่ CC + Diagnosis) → ปิด Visit → Super_User กดแก้ไข → ส่วนอื่นขึ้น "ยังไม่มีรายการในส่วนนี้" ไม่มีช่องกรอก · ปุ่ม เพิ่มข้อมูล กดไม่ได้
// อ่านอย่างเดียว: ไม่พิมพ์อะไร ไม่กดบันทึก
test.describe('SBH-4459 บั๊ก ส่วนที่ไม่ได้กรอกก่อนปิด Visit แก้ทีหลังไม่ได้ (Super_User)', () => {
  test.use({ storageState: authFile('Super_User') });
  test('ส่วนว่าง: กดแก้ไขหลังปิด Visit → ส่วนที่ไม่ได้กรอกไม่มีช่องกรอก · เพิ่มข้อมูล กดไม่ได้', { tag: ['@SBH-4459', '@SBH-4459-EMPTY'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.skip(!PARTIAL, 'ใช้ผู้ป่วย H (SBH4459_KEY=H)');
    test.setTimeout(15 * 60_000);
    if (!readState().closed) throw new Error('ยังไม่ได้ปิด Visit — รัน PREP ก่อน');
    const v = visit();
    const { note, soft, finish } = makeRunner(page);
    const writes: string[] = [];
    page.on('request', (r) => { if (r.method() !== 'GET' && /clinical-form-groups/.test(r.url())) writes.push(`${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '').replace(/clinical-form-groups\/[^/?]+/, 'clinical-form-groups/<id>')}`); });
    note('ข้อมูล', `HN ${v.hn} · ${v.vn} · ${v.en} (ปิด Visit แล้ว · แพทย์บันทึกแค่ CC + Diagnosis) · บัญชี Super_User`);
    await openNoteAsSuper(page, v);
    await startClip(page, 'EMPTY');
    await soft('BUG ส่วนว่าง: กดแก้ไข → ส่วนที่ไม่ได้กรอกก่อนปิด Visit ไม่มีช่องกรอก · เพิ่มข้อมูล กดไม่ได้', async () => {
      const panel = notePanel(page);
      const edit = panel.getByRole('button', { name: 'แก้ไข', exact: true }).first();
      await expect(edit, 'ต้องมีปุ่ม แก้ไข').toBeVisible({ timeout: 60_000 });
      await markEvidence(clicked(edit, 'แก้ไข'));
      await snapEvidence(page, 'ก่อนกด — แก้ไข');
      await page.waitForTimeout(2_000); // ให้คนดูคลิปอ่านกรอบทัน (evidence-checker P3)
      await clearEvidenceMarks(page);
      await edit.click();
      await expect(panel.getByText('กำลังแก้ไขรายการเดิมหลังปิด Encounter').first()).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(8_000);
      const empty = panel.getByText('ยังไม่มีรายการในส่วนนี้', { exact: true }).filter({ visible: true });
      await expect(empty.first(), 'ส่วนที่ไม่ได้กรอกต้องขึ้น ยังไม่มีรายการในส่วนนี้').toBeVisible({ timeout: 60_000 });
      const n = await empty.count();
      const names: string[] = [];
      for (let i = 0; i < n; i++) {
        names.push(await empty.nth(i).evaluate((el) => {
          const p = el.parentElement;
          const own = (p?.textContent ?? '').replace('ยังไม่มีรายการในส่วนนี้', '').trim();
          const prev = (el.previousElementSibling?.textContent ?? p?.previousElementSibling?.textContent ?? '').trim();
          return (own || prev).slice(0, 60);
        }));
      }
      const add = panel.getByRole('button', { name: 'เพิ่มข้อมูล' }).first();
      const addEnabled = await add.isEnabled().catch(() => false);
      note('BUG', `ส่วนที่ขึ้น "ยังไม่มีรายการในส่วนนี้" ${n} ส่วน: ${names.join(' · ')} · ปุ่ม เพิ่มข้อมูล ${addEnabled ? 'กดได้' : 'กดไม่ได้'}`);
      await empty.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(1_500);
      await markEvidence(
        expected(empty.first(), 'ควรมีช่องให้กรอก · จริง: ยังไม่มีรายการในส่วนนี้'),
        ...Array.from({ length: n - 1 }, (_, i) => empty.nth(i + 1)),
        expected(add, addEnabled ? 'เพิ่มข้อมูล กดได้' : 'ควรกดได้ · จริง: เพิ่มข้อมูล กดไม่ได้'),
      );
      await snapEvidence(page, 'หลังกด — แก้ไข: ส่วนที่ไม่ได้กรอกไม่มีช่องกรอก');
      await page.waitForTimeout(3_000); // ค้างกรอบส่วนว่างในคลิป
      await clearEvidenceMarks(page);
      if (addEnabled) await add.click(); else await add.click({ force: true, timeout: 5_000 }).catch(() => undefined);
      await page.waitForTimeout(2_000);
      const menuOpen = await page.getByRole('menu').filter({ visible: true }).count();
      await showCompareTable(page, 'บั๊ก ส่วนที่ไม่ได้กรอกก่อนปิด Visit — ที่ควรเป็น vs ที่เกิดจริง', ['ที่ควรเป็น', 'ที่เกิดจริง'], [
        ...names.map((name) => ({ label: name || '(ส่วนที่ไม่ได้กรอก)', values: ['มีช่องให้กรอก / เพิ่มรายการได้', '"ยังไม่มีรายการในส่วนนี้" ไม่มีช่องกรอก'], same: false })),
        { label: 'ปุ่ม เพิ่มข้อมูล', values: ['กดได้', addEnabled ? 'กดได้' : `กดไม่ได้${menuOpen ? '' : ' (กดแล้วไม่มีเมนู)'}`], same: addEnabled },
      ], { side: 'bottom' });
      await snapEvidence(page, 'ผล — ส่วนที่ไม่ได้กรอกหลังปิด Visit');
      await page.waitForTimeout(4_000); // ค้างตารางเทียบในคลิป
      note('คำสั่งเขียนข้อมูล', writes.length ? writes.join(' | ') : 'ไม่มี');
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });
});
