import type { Browser, Locator, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../helpers/functions/cashier';
import { dismissToast, expectOk, expectVisitHeader, gotoErDashboard, openTriagePage, selectExistingPatient, waitForApi, type ErVisit } from '../helpers/functions/er';
import { createAdmitRequest } from '../helpers/functions/er-admit';
import { chooseDispositionDiagnosis, signDisposition } from '../helpers/functions/er-disposition';
import {
  GRAPHICAL_SHEET_RECORD,
  chooseRecordType,
  openNursingRecords,
  sheetSaveButton,
  sheetConsciousness,
  sheetInput,
  sheetPainButton,
  sheetRecordButton,
} from '../helpers/functions/er-nursing-records';
import { physicianNotePanel, waitPhysicianNoteForm } from '../helpers/functions/er-physician-note';
import { trackAuthorization } from '../helpers/functions/er-report';
import { erTriagePanel } from '../helpers/functions/er-triage';
import { addNurseNote, addOrderItem } from '../helpers/functions/sbh3932-data';
import type { NewPatient } from '../helpers/functions/test-data';
import { expect, test } from './fixtures';
import { VITALS, gotoEmr, openWalkInVisit, preAssessmentFromWalkIn } from './bizsim-opd';
import { CASES, bp, dar, gcs, num, phone, readCase, soap, type CaseData, type CasePlan } from './er-8cases-data';
import { SYSTEM, checkInOpdVisit, gotoPatient, recordMockPatient, registerMockPatient, scheduleWalkInRequest, submitOrders } from './uat-er';
import { addMedicineToCart, careMenu, gotoVisit, nextMutation, openPatientAs, options, pick, requestConsult } from './uat-play';
import { TorPlay, fillRegistrationExtras, fillTriageFull, noteFilled, saveProgressNoteFull, saveTriageFull, savePhysicianNoteFull, type TriageFull } from './uat-tor';

// Mock ER 8 ราย ตามไฟล์ ER_Test_Patients_8_cases.xlsx — ผู้ใช้สั่ง 24 พ.ย. 2026 บน SBH Prod:
//   "ยึดตามไฟล์" (ทุกขั้นของ Visit ER วันนี้) · ผล Lab / Imaging ข้าม · "เพิ่มประวัติเก่าๆ ด้วย ไม่ต้องย้อนตามวันที่" (ชีต 06 → Visit OPD วันนี้ 2 ครั้ง ก่อน Visit ER)
// 1 เทส = 1 ราย (tag @ER8-1 … @ER8-8) · รันเปิดจอทีละราย (R31):
//   npx playwright test -c playwright.sbh-prod.config.ts ER-8cases-mock --headed --grep "@ER8-1 " --output=.cache/run-er8
// ขั้น: ลงทะเบียน (ชื่อ / คำนำหน้า / เลขบัตร / วันเกิด / เบอร์ / ที่อยู่ตามไฟล์) → แพ้ยา → ประวัติเดิม OPD 2 Visit (คัดกรอง V/S · OPD Note Dx · ปิด Visit) →
//   เปิด Visit ER ตามสิทธิ → คัดกรอง V/S แรกรับ + ESI + โซน + U/D → V/S ติดตาม (Graphical Sheet) → ER Physician Note (PI / PE / Dx) → Order →
//   Nurse Focus Note (D-A-R) → Doctor Progress Note (SOAP) → Consult → คำขอ Admit (ไม่ลงเตียง) → Disposition ลงนาม · **ไม่ปิด Visit ER**
// ขั้นหลัก (ลงทะเบียน · เปิด Visit ER · คัดกรอง) พัง = หยุด · ขั้นอื่นพัง = จดข้อสังเกตแล้วไปต่อ · ทำต่อ: ER8_RESUME=1 (สถานะ .cache/er8-<n>-<ระบบ>.json)
// ผู้ป่วยที่สร้างจด mock-data/created-patients.md (ป้าย "ER8-n") · ภาพทุกขั้น clips/UAT-ER-tor/ER8-n-<เวลา>/

const TEST_TIMEOUT = 120 * 60_000;
const RESUME = process.env.ER8_RESUME === '1';
const ADMIT_METHOD = 'รับไว้รักษาต่อIPD';
const DISCHARGE_METHOD = 'With Approval';

interface State {
  patient?: NewPatient;
  hn?: string;
  history: { vn: string; en: string }[];
  visit?: ErVisit;
  done: string[];
  summary: string[];
}

// ---------- ตัวช่วย ----------

/** ช่อง CC "สรุปอาการและอื่น ๆ" ในแผงคัดกรอง / Physician Note (textarea หรือ contenteditable) — พิมพ์ทับด้วย CC ตามไฟล์ */
async function fillCc(panel: Locator, cc: string): Promise<string> {
  const ta = panel.locator('textarea[placeholder="สรุปอาการและอื่น ๆ"]').first();
  await expect(ta, 'ต้องมีช่อง CC (สรุปอาการและอื่น ๆ)').toBeVisible({ timeout: 60_000 });
  await ta.fill(cc);
  await expect(ta).toHaveValue(cc);
  return `CC: ${cc}`;
}

function hhmm(date = new Date()) {
  return date.toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
}

async function nameTaken(page: Page, authorization: string, p: Pick<NewPatient, 'firstName' | 'familyName'>): Promise<boolean> {
  const res = await page.request.get(`/new-demographic-api/patients?filter[name][startsWith]=${encodeURIComponent(p.firstName)}&perPage=1000`, { headers: { authorization } });
  expect(res.ok(), `ค้นชื่อ ${p.firstName} ได้ ${res.status()}`).toBe(true);
  const { data } = (await res.json()) as { data: { firstName?: string; familyName?: string }[] };
  return data.some((x) => x.firstName === p.firstName && x.familyName === p.familyName);
}

async function closeAtCashier(page: Page, hn: string, vn: string): Promise<string> {
  const once = () => closeVisitAtCashier(page, hn, vn);
  const closed = await once().catch(async (error: Error) => {
    if (!/Uninvoiced/.test(error.message)) throw error;
    await gotoCashierAccount(page, hn, vn);
    await payAllInCash(page);
    return once();
  });
  return closed.result === 'closed' ? `ปิด Visit ${vn}${closed.outstanding ? ` (ยอดค้าง ${closed.outstanding})` : ''}` : `Visit ${vn} ปิดอยู่ก่อนแล้ว`;
}

async function showOneDayOrder(page: Page) {
  await careMenu(page, 'One Day Order', page.getByRole('main').getByRole('heading', { name: 'Order', exact: true }));
  await expect(page.getByRole('combobox', { name: /ค้นหา ยา/ })).toBeVisible({ timeout: 45_000 });
}

/** แพ้ยา: ลองคำค้นตามลำดับ · สรุปอาการตามไฟล์ */
async function recordAllergy(page: Page, searches: string[], summary: string): Promise<string> {
  const main = page.getByRole('main');
  const panel = main.getByRole('tabpanel', { name: 'แพ้ยา' });
  await careMenu(page, 'บันทึกการแพ้', panel.getByRole('heading', { name: 'การแพ้ยา' }));
  const drug = panel.getByRole('combobox', { name: '* ชื่อยา' });
  let chosen = '';
  for (const search of searches) {
    await drug.click();
    await drug.fill(search);
    const option = options(page).filter({ hasText: new RegExp(search, 'i') });
    if (!(await option.first().waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false))) continue;
    const single = options(page).filter({ hasText: new RegExp(`^${search} \\(`, 'i') }).first();
    const target = (await single.count()) ? single : option.first();
    chosen = ((await target.textContent()) ?? search).trim();
    await pick(target);
    break;
  }
  if (!chosen) throw new Error(`ค้นยาที่แพ้ไม่เจอ: ${searches.join(' / ')}`);
  const choose = async (name: string, prefer: RegExp) => {
    await panel.getByRole('combobox', { name }).click();
    await expect(options(page).first()).toBeVisible();
    const p = options(page).filter({ hasText: prefer }).first();
    await pick((await p.count()) ? p : options(page).first());
  };
  await choose('* ประเภทของการแพ้ยา', /ผื่น|ลมพิษ|หอบ|คัน/);
  await panel.getByRole('textbox', { name: '* สรุปอาการแพ้' }).fill(summary);
  const assessment = panel.locator('.ant-select').filter({ hasText: 'เลือกผลการประเมิน' }).getByRole('combobox');
  if (await assessment.isVisible().catch(() => false)) {
    await assessment.click();
    await pick(options(page).filter({ hasText: /^Confirmed$/ }).first());
  }
  await choose('* Severity', /^Moderate$/);
  await choose('* การแจ้งข้อมูลการแพ้ยาคนไข้', /ผป\.ให้ประวัติเอง/);
  const created = nextMutation(page, /mutation CreateMedicationAllergy/);
  await panel.getByRole('button', { name: 'save บันทึก' }).click();
  const res = await created;
  await expectOk(res, 'บันทึกประวัติแพ้ยา');
  const body = (await res.json()) as { data?: { createMedicationAllergy?: { compositionUid?: string } }; errors?: { message: string }[] };
  expect(body.data?.createMedicationAllergy?.compositionUid, `บันทึกแพ้ยาไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBeTruthy();
  return chosen;
}

/** เปิด Visit ER ให้ HN เดิม ด้วยสิทธิตามไฟล์ (ค้นไม่เจอ = H03 UC) → หน้า Visit + ฟอร์มคัดกรอง */
async function openErVisit(page: Page, hn: string, cov: CasePlan['coverage'], note: (t: string) => void): Promise<{ visit: ErVisit; coverage: string }> {
  await gotoErDashboard(page);
  await openTriagePage(page);
  const dialog = await selectExistingPatient(page, hn);
  const box = dialog.locator('.ant-select').filter({ hasText: 'สิทธิการรักษา' }).getByRole('combobox');
  const tryPick = async (search: string, prefer: RegExp): Promise<string | undefined> => {
    await box.fill(search);
    const all = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
    if (!(await all.first().waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false))) return undefined;
    const titles = await all.evaluateAll((els) => els.map((el) => el.getAttribute('title') ?? (el.textContent ?? '').trim()));
    console.log(`    สิทธิที่ค้น "${search}": ${titles.slice(0, 8).join(' | ')}`);
    const title = titles.find((t) => prefer.test(t));
    if (!title) return undefined;
    await all.filter({ hasText: title }).first().click();
    return title;
  };
  let coverage = await tryPick(cov.search, cov.prefer);
  if (!coverage) {
    note(`ไม่พบสิทธิ "${cov.search}" ในตัวเลือก → ใช้ H03 - สิทธิ UC`);
    await box.fill('');
    coverage = await tryPick('H03', /^H03 - สิทธิ UC$/);
  }
  if (!coverage) throw new Error('เลือกสิทธิการรักษาไม่ได้');
  await expect(dialog.getByRole('cell', { name: coverage, exact: true })).toBeVisible();
  await dialog.getByText('เปิด Visit ER', { exact: true }).click();
  const created = waitForApi(page, 'POST', '/cortex-api/er/visits', 60_000);
  created.catch(() => undefined);
  await dialog.getByTestId('create-visit-submit').click();
  const res = await created;
  await expectOk(res, 'เปิด Visit ER');
  const body = (await res.json()) as { registration?: ErVisit };
  if (!body.registration) throw new Error(`ไม่เจอ registration ใน response เปิด Visit: ${JSON.stringify(body).slice(0, 300)}`);
  const visit = { hn: body.registration.hn, vn: body.registration.vn, en: body.registration.en };
  await dismissToast(page, 'สร้าง Visit สำเร็จ');
  await gotoVisit(page, visit);
  await expectVisitHeader(page, visit);
  await expect(erTriagePanel(page).getByRole('spinbutton', { name: 'Systolic' }).first(), 'ฟอร์มคัดกรอง ER ต้องเปิด').toBeVisible({ timeout: 120_000 });
  return { visit, coverage };
}

/** Graphical Sheet Record 1 แถว (ค่าว่าง = ไม่กรอก) */
async function saveVitalRow(page: Page, row: { BT?: string; SBP?: string; DBP?: string; PR?: string; RR?: string; SpO2?: string; pain?: string }) {
  await sheetRecordButton(page).click();
  for (const label of ['BT', 'SBP', 'DBP', 'PR', 'RR', 'SpO2'] as const) {
    const value = row[label];
    if (value) await sheetInput(page, label).fill(value);
  }
  if (row.pain) {
    const even = String(Math.min(10, Math.round(Number(row.pain) / 2) * 2));
    await sheetPainButton(page, even).click().catch(() => undefined);
  }
  const consciousness = sheetConsciousness(page);
  await consciousness.scrollIntoViewIfNeeded();
  await consciousness.click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: /^Alert$/ }).first().click();
  await page.mouse.move(700, 700);
  // SBH Prod 24 พ.ย. 2026 (ER8-2): มีแถวจากคัดกรองเวลาใกล้กัน → หน้าต่าง "มีบันทึกใกล้เวลานี้" ต้องกด "บันทึกเพิ่ม" ก่อนระบบจะบันทึก
  const saved = page.waitForResponse((res) => res.request().method() === 'POST' && /\/rest\/openehr\/v1\/ehr\/[^/]+\/contribution$/.test(new URL(res.url()).pathname), { timeout: 60_000 });
  saved.catch(() => undefined);
  await sheetSaveButton(page).click();
  const near = page.getByRole('dialog').filter({ hasText: 'มีบันทึกใกล้เวลานี้' }).or(page.locator('.ant-modal-confirm').filter({ hasText: 'มีบันทึกใกล้เวลานี้' })).first();
  if (await near.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true, () => false)) await near.getByRole('button', { name: 'บันทึกเพิ่ม' }).click();
  const res = await saved;
  await expectOk(res, 'บันทึก Graphical Sheet Record');
  return res.status();
}

/** OPD Note: อาการนำ + Dx (ลองรหัสตามลำดับ) → บันทึก (แบบ saveOpdNote ของ BizSim แต่ใช้ค่าจากไฟล์) */
async function saveOpdNoteFrom(page: Page, complaint: string, codes: string[]): Promise<string> {
  const main = page.getByRole('main');
  await main.getByRole('tab', { name: 'OPD Note' }).click();
  const form = page.locator('sbh-general-opd-note-v2');
  const search = form.getByPlaceholder('ค้นหา', { exact: true }).first();
  await expect(search).toBeVisible({ timeout: 60_000 });
  const cc = form.getByPlaceholder('อาการนำ').first();
  if (await cc.isVisible()) await cc.fill(complaint.slice(0, 250));
  let dx = '';
  // SBH Prod 24 พ.ย. 2026: I10 / M545 ค้นเจอ แต่ N300 ไม่เจอ → ลองรูปแบบมีจุด (N30.0) ด้วย
  const variants = [...new Set(codes.flatMap((c) => (c.length > 3 && !c.includes('.') ? [c, `${c.slice(0, 3)}.${c.slice(3)}`] : [c])))];
  for (const code of variants) {
    await search.fill(code);
    const option = page.getByText(new RegExp(`^${code.replace('.', '\\.')}\\s*-\\s`)).first();
    if (!(await option.waitFor({ timeout: 20_000 }).then(() => true, () => false))) continue;
    dx = ((await option.textContent()) ?? code).trim();
    await option.click();
    break;
  }
  if (!dx) throw new Error(`ค้น Dx ${codes.join(' / ')} ใน OPD Note ไม่เจอ`);
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_note_v2'), { timeout: 60_000 });
  await main.getByRole('button', { name: /^save (สร้าง|บันทึก)$/ }).filter({ visible: true }).first().click();
  await expectOk(await saved, 'บันทึก OPD Note');
  return dx;
}

/** Disposition: เริ่มจำหน่าย → Improved + วิธี → ข้อความทางคลินิกตามไฟล์ → Dx → บันทึกฉบับร่าง (แบบ draftDischarge) */
async function draftDisposition(page: Page, visit: ErVisit, method: string, clinical: string, results: string, dx: string): Promise<string> {
  const main = page.getByRole('main');
  await gotoVisit(page, visit);
  await careMenu(page, 'Disposition', main.getByText('สรุปการจำหน่าย', { exact: true }).first());
  await main.getByText('สรุปการจำหน่าย', { exact: true }).first().click();
  await page.mouse.move(600, 600);
  if (!(await main.getByRole('radio', { name: 'Improved', exact: true }).isEnabled())) {
    const started = nextMutation(page, /mutation StartErDischarge/);
    await page.getByTestId('er-disposition-start').click();
    await expectOk(await started, 'เริ่มจำหน่าย');
  }
  await main.getByRole('radio', { name: 'Improved', exact: true }).check();
  await main.getByRole('radio', { name: method, exact: true }).check();
  await main.getByRole('textbox', { name: 'ระบุข้อมูลทางคลินิกและการดำเนินโรค' }).fill(clinical.slice(0, 1000));
  await main.getByRole('textbox', { name: 'ระบุผลการตรวจเพิ่มเติม' }).fill(results.slice(0, 1000));
  const suggested = main.getByRole('button', { name: 'ใช้รหัสโรคที่แนะนำ' });
  if ((await suggested.isVisible()) && (await main.getByText('ค้นหา ICD10', { exact: true }).first().isVisible())) await suggested.click();
  const saved = nextMutation(page, /mutation SaveErDischargeDraft/);
  await main.getByRole('button', { name: 'บันทึกฉบับร่าง' }).click();
  const res = await saved;
  await expectOk(res, 'บันทึกฉบับร่างการจำหน่าย');
  await chooseDispositionDiagnosis(page, dx).catch(() => undefined);
  return method;
}

// ---------- ราย ----------

async function prepareCase(page: Page, browser: Browser, plan: CasePlan) {
  test.setTimeout(TEST_TIMEOUT);
  const key = `ER8-${plan.no}`;
  const data: CaseData = await readCase(plan.fileHn);
  const P = data.patient;
  const C = data.clinical;
  const STATE_FILE = path.join(__dirname, '..', '.cache', `er8-${plan.no}-${SYSTEM}.json`);
  const st: State = RESUME && fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : { history: [], done: [], summary: [] };
  const save = () => {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(st, null, 2));
  };
  const play = new TorPlay(page, key);
  const authorization = trackAuthorization(page);
  const name = `${P['ชื่อ']} ${P['นามสกุล']}`;
  console.log(`\n===== ${key} (${SYSTEM}) — ${P['ชื่อ-สกุล']} (ไฟล์ HN ${plan.fileHn}) · เริ่ม ${hhmm()} =====`);
  await gotoErDashboard(page);

  st.patient ??= {
    firstName: P['ชื่อ'],
    familyName: P['นามสกุล'],
    gender: P['เพศ'] === 'หญิง' ? 'หญิง' : 'ชาย',
    birthDate: P['วันเกิด (พ.ศ.)'],
    citizenId: P['เลขบัตรประชาชน (ทดสอบ)'].replace(/\D/g, ''),
    prefix: plan.prefix,
  };
  const patient = st.patient;
  save();

  /** fatal = พังแล้วหยุดทั้งราย · ไม่ fatal = จดข้อสังเกต ไปต่อ (รันใหม่ด้วย ER8_RESUME=1 จะลองขั้นนั้นอีก) */
  const stage = async (id: string, title: string, body: () => Promise<string | void>, fatal = false) => {
    if (st.done.includes(id)) return console.log(`  – ข้าม (ทำไว้แล้ว): ${title}`);
    const result = await play.step(title, async () => (await body()) ?? 'ok');
    if (result === undefined) {
      if (fatal) throw new Error(`${key}: ขั้น "${title}" ไม่สำเร็จ — หยุด · ทำต่อด้วย ER8_RESUME=1`);
      return;
    }
    if (result !== 'ok') st.summary.push(result);
    st.done.push(id);
    save();
  };

  try {
    await stage(
      'register',
      `ลงทะเบียน ${plan.prefix}${name} (${patient.gender} เกิด ${patient.birthDate} · บัตร ${P['เลขบัตรประชาชน (ทดสอบ)']}) เบอร์ + ที่อยู่ตามไฟล์ ไม่เปิด Visit`,
      async () => {
        if (await nameTaken(page, authorization(), patient)) throw new Error(`มีผู้ป่วยชื่อ ${name} ในระบบแล้ว — ไม่สร้างซ้ำ (ให้ผู้ใช้ตัดสิน)`);
        await openTriagePage(page);
        let extras = { filled: [] as string[], skipped: [] as string[] };
        const { hn, dialog } = await registerMockPatient(page, patient, async () => {
          const mobile = page.getByRole('main').getByRole('textbox', { name: /มือถือ|โทรศัพท์/ }).first();
          if (await mobile.isVisible().catch(() => false)) await mobile.fill(phone(P['โทรศัพท์']).slice(1));
          extras = await fillRegistrationExtras(page, { mobile: false, photo: false, contact: plan.address });
        });
        st.hn = hn;
        const modal = dialog;
        if (modal && (await modal.isVisible().catch(() => false))) {
          await modal.getByRole('button', { name: 'ยกเลิก' }).click();
          await expect(modal).toBeHidden();
        }
        noteFilled(play, 'ลงทะเบียน', [`เบอร์ ${P['โทรศัพท์']}`, ...extras.filled], extras.skipped);
        play.note(`ผู้ติดต่อกรณีฉุกเฉิน "${P['ผู้ติดต่อกรณีฉุกเฉิน']}" · สัญชาติ / ศาสนา / สถานภาพ / อาชีพ / หมู่เลือด — ฟอร์มลงทะเบียน ER ไม่มีช่อง (ไม่ได้กรอก)`);
        return `ลงทะเบียน HN ${hn}`;
      },
      true,
    );
    const hn = st.hn!;
    console.log(`  ${key}: ${name} HN ${hn}`);

    if (plan.allergy) {
      await stage('allergy', `ประวัติแพ้ยา: ${P['ประวัติแพ้ยา']}`, async () => {
        await gotoPatient(page, hn);
        const drug = await recordAllergy(page, plan.allergy!, P['ประวัติแพ้ยา'].replace(/^⚠\s*/, ''));
        return `แพ้ยา ${drug}`;
      });
    }

    // ---------- ประวัติเดิม 2 Visit (ชีต 06) → Visit OPD วันนี้ ----------
    for (const [i, h] of data.history.entries()) {
      const n = i + 1;
      const label = `ประวัติเดิม Visit ${n} (ไฟล์ ${h['วันที่ (พ.ศ.)']} ${h['แผนก/คลินิก']})`;
      await stage(`hx${n}`, `${label}: เปิด Visit OPD Walk-in → คัดกรอง V/S + อาการ → ลงตาราง + เช็คอิน → OPD Note Dx → ปิด Visit`, async () => {
        const vs = h['Vital signs'];
        const [sbp, dbp] = bp(vs) ?? ['', ''];
        Object.assign(VITALS, {
          Systolic: sbp,
          Diastolic: dbp,
          PR: num(vs.match(/PR\s*\d+/)?.[0]) ?? '',
          RR: num(vs.match(/RR\s*\d+/)?.[0]) ?? '',
          Temp: num(vs.match(/T\s*\d+(\.\d+)?/)?.[0]) ?? '',
          SpO2: num(vs.match(/SpO2\s*\d+/)?.[0]) ?? '',
          Weight: num(vs.match(/BW\s*\d+/)?.[0]) ?? P['น้ำหนัก (kg)'],
          Height: P['ส่วนสูง (cm)'],
        });
        let v = st.history[i];
        if (!v) {
          await gotoPatient(page, hn);
          const opened = await openWalkInVisit(page, hn);
          v = st.history[i] = { vn: opened.vn, en: opened.en };
          save();
        }
        const steps: string[] = [`Visit ${v.vn}`];
        const tryPart = async (what: string, body: () => Promise<string | void>) => {
          try {
            const r = await body();
            steps.push(r || what);
          } catch (error) {
            play.note(`${label} ${what} ไม่สำเร็จ: ${(error as Error).message.split('\n')[0].slice(0, 160)}`);
            const shot = await page.screenshot().catch(() => undefined);
            if (shot) {
              fs.mkdirSync(play.evidenceDir, { recursive: true });
              fs.writeFileSync(path.join(play.evidenceDir, `hx${n}-${what}-ERROR.png`), shot);
            }
            await page.keyboard.press('Escape').catch(() => undefined);
          }
        };
        await tryPart('คัดกรอง', () => preAssessmentFromWalkIn(page, hn, `${h['Chief complaint']} — ${h['Present illness']}`).then(() => `คัดกรอง ${vs}`));
        await tryPart('ลงตารางแพทย์', async () => {
          const s = await scheduleWalkInRequest(page, hn);
          return `ลงตาราง ${s.doctor}`;
        });
        // ER8-1 (24 พ.ย. 2026): ลงตารางแล้วไม่เช็คอิน → ปิด Visit แล้วนัด "ข้อมูลนัดหมาย" ยังค้าง → เปิด Visit ER ได้ 422 "requires exactly one encounter"
        // (TORM-HX ที่ผ่านมีเช็คอินก่อนปิด) → เช็คอินทุกครั้ง
        await tryPart('เช็คอิน', async () => `เช็คอิน (${await checkInOpdVisit(page, { hn, vn: v.vn, en: v.en })})`);
        await tryPart('OPD Note', async () => {
          await gotoEmr(page, hn, v.vn, v.en);
          return `OPD Note ${await saveOpdNoteFrom(page, h['Chief complaint'], plan.historyDx[i])}`;
        });
        await tryPart('ปิด Visit', () => closeAtCashier(page, hn, v.vn));
        play.note(`${label}: ใช้คลินิกอายุรกรรมโรคทั่วไป สิทธิ UC (สคริปต์ OPD รองรับคลินิกนี้) · ยาเดิม "${h['ยาที่ได้รับ'].slice(0, 80)}…" / ผล Lab / แผนนัด ไม่ได้ลง`);
        return `${label}: ${steps.join(' · ')}`;
      });
    }

    // ---------- Visit ER ----------
    await stage(
      'open',
      `เปิด Visit ER สิทธิ ${P['สิทธิการรักษา']}`,
      async () => {
        const r = await openErVisit(page, hn, plan.coverage, (t) => play.note(t));
        st.visit = r.visit;
        return `Visit ER ${r.visit.vn} · ${r.visit.en} · สิทธิ ${r.coverage}`;
      },
      true,
    );
    const visit = st.visit!;

    const t0 = data.triage[0];
    const level = Number(t0['Triage level'].match(/ESI\s*(\d)/)?.[1] ?? 3) as TriageFull['level'];
    const [sbp, dbp] = bp(t0['BP (mmHg)']) ?? ['120', '80'];
    const story = `${C['Present illness (PI)']} ${t0['หมายเหตุ Triage'] ?? ''}`;
    const ems = /EMS|1669|กู้ชีพ|รถพยาบาล/.test(story);
    const triage: TriageFull = {
      level,
      vitals: {
        systolic: sbp,
        diastolic: dbp,
        pr: num(t0['PR (/min)']) ?? '80',
        rr: num(t0['RR (/min)']) ?? '20',
        temp: num(t0['BT (°C)']) ?? '37',
        spo2: num(t0['SpO2']) ?? '98',
        painScore: num(t0['Pain score']) ?? '0',
      },
      gcs: gcs(t0['GCS'] ?? ''),
      arrival: ems ? 'EMS' : 'Walk-in',
      transporter: ems ? 'หน่วยกู้ชีพ (EMS)' : P['ผู้ติดต่อกรณีฉุกเฉิน'].replace(/\s*0[\d-]+$/, ''),
      preHospital: ems ? story.slice(0, 300) : undefined,
      fastTrack: plan.fastTrack,
      trauma: /S\d/.test(plan.dx[0]),
      // 25 พ.ย. 2026: ปุ่ม Common chief complaints ของ Prod มีแค่ 2 ปุ่ม (ปวดหัวตัวร้อน / ไข้สูง) → ไม่กดปุ่ม แล้วพิมพ์ CC ตามไฟล์ลงช่อง "สรุปอาการและอื่น ๆ" เอง (ดู fillCc)
      chiefComplaint: false,
      illness: C['Present illness (PI)'],
      weight: P['น้ำหนัก (kg)'],
      height: P['ส่วนสูง (cm)'],
      underlying: plan.ud.length ? plan.ud : '',
      zone: plan.zone === 'observation' ? 'suggested' : plan.zone,
    };
    await stage(
      'triage',
      `คัดกรอง ${t0['Triage level']} · V/S ${t0['BP (mmHg)']} PR ${t0['PR (/min)']} RR ${t0['RR (/min)']} T ${t0['BT (°C)']} SpO2 ${t0['SpO2']} · ${t0['GCS']} · โซนตามไฟล์ ${P['โซน']}`,
      async () => {
        await gotoVisit(page, visit);
        const r = await fillTriageFull(page, triage);
        r.filled.push(await fillCc(erTriagePanel(page), C['Chief complaint (CC)']));
        let zone = r.zone;
        if (plan.zone === 'observation') {
          const panel = erTriagePanel(page);
          const button = panel.locator('[class*="er-triage-zone-options"] button').filter({ hasText: /Observation|สังเกต/ }).first();
          await button.scrollIntoViewIfNeeded();
          await button.click();
          const confirm = page.getByRole('dialog', { name: /workflow สังเกตอาการ/ });
          if (await confirm.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) {
            await confirm.getByRole('button', { name: 'ยืนยัน' }).click();
            await expect(confirm).toBeHidden();
          }
          await expect(button, 'ต้องเลือกโซน Observation ได้').toHaveAttribute('aria-pressed', 'true');
          zone = ((await button.innerText()) ?? '').replace(/แนะนำ|ใช้\s*\d+/g, ' ').replace(/\s+/g, ' ').trim();
        }
        noteFilled(play, 'คัดกรอง', r.filled, r.skipped);
        if (t0['DTX (mg/dL)']) play.note(`DTX แรกรับ ${t0['DTX (mg/dL)']} mg/dL — ฟอร์มคัดกรองไม่มีช่อง DTX`);
        await saveTriageFull(page, visit, `คัดกรอง ${key}`);
        const ud = r.filled.filter((f) => f.startsWith('Underlying'));
        return `คัดกรอง ESI ${level} โซน ${zone}${ems ? ' · EMS' : ''}${plan.ud.length ? ` · U/D บันทึกได้ ${ud.length}/${plan.ud.length}` : ''}`;
      },
      true,
    );

    const follow = data.triage.slice(1);
    if (follow.length) {
      await stage('vitals', `V/S ติดตาม ${follow.length} ครั้ง (${follow.map((r) => r['วัน-เวลา'].slice(-5)).join(' · ')}) → Graphical Sheet Record`, async () => {
        await gotoVisit(page, visit);
        await openNursingRecords(page);
        await chooseRecordType(page, GRAPHICAL_SHEET_RECORD);
        let saved = 0;
        for (const r of follow) {
          const [s, d] = bp(r['BP (mmHg)'] ?? '') ?? ['', ''];
          await saveVitalRow(page, { BT: num(r['BT (°C)']), SBP: s, DBP: d, PR: num(r['PR (/min)']), RR: num(r['RR (/min)']), SpO2: num(r['SpO2']), pain: num(r['Pain score']) });
          saved++;
        }
        play.note(`V/S ติดตาม: เวลาที่บันทึก = เวลาที่สคริปต์รัน (ไม่ใช่เวลาในไฟล์) · DTX ติดตามไม่มีช่องใน Graphical Sheet`);
        return `V/S ติดตาม ${saved} แถว`;
      });
    }

    const pe = C['Physical examination (PE)'];
    const dxNote = `${C['Principal diagnosis']}${C['Secondary Dx / Comorbidity (ICD-10)'] && C['Secondary Dx / Comorbidity (ICD-10)'] !== '—' ? ` · Secondary: ${C['Secondary Dx / Comorbidity (ICD-10)']}` : ''}${C['Clinical score'] && C['Clinical score'] !== '—' ? ` · ${C['Clinical score']}` : ''}`;
    await stage('note', `ER Physician Note: PI · PE · Dx ${C['ICD-10']} ${C['Principal diagnosis']}`, async () => {
      let last: Error | undefined;
      for (const code of plan.dx) {
        await gotoVisit(page, visit);
        try {
          await waitPhysicianNoteForm(page);
          const cc = await fillCc(physicianNotePanel(page), C['Chief complaint (CC)']);
          const r = await savePhysicianNoteFull(page, {
            dx: code,
            chip: false,
            illness: C['Present illness (PI)'],
            diagnosisNote: dxNote,
            texts: [
              [/PE|Physical|ตรวจร่างกาย|General appearance|การตรวจ/i, pe],
              [/อาการสำคัญ|Chief/i, C['Chief complaint (CC)']],
              [/Past|อดีต|Personal|Family/i, C['Past / Personal / Family history']],
              [/Impression|สรุป|Assessment/i, dxNote],
              [/Plan|แผน/i, C['Disposition']],
            ],
            otherText: '',
          });
          r.filled.unshift(cc);
          noteFilled(play, 'ER Physician Note', r.filled, r.skipped);
          if (code !== plan.dx[0]) play.note(`Dx ${plan.dx[0]} ค้นไม่เจอ → ใช้ ${code}`);
          return `Physician Note Dx ${r.dx}`;
        } catch (error) {
          last = error as Error;
        }
      }
      throw last ?? new Error('บันทึก Physician Note ไม่สำเร็จ');
    });

    await stage('order', `Order ${plan.orders.length} รายการตามชีต 09 (Lab / Imaging / หัตถการ / ยา) → ส่งคำสั่ง`, async () => {
      await gotoVisit(page, visit);
      await showOneDayOrder(page);
      const ok: string[] = [];
      for (const o of plan.orders) {
        try {
          // กันค้าง: ER8-5 รอบ 24 พ.ย. 2026 ค้างในขั้นนี้ ~2 ชม. ไม่มี error → จำกัด 4 นาทีต่อรายการ
          let timer: NodeJS.Timeout | undefined;
          const guard = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('ใส่ตะกร้าเกิน 4 นาที (ค้าง)')), 4 * 60_000); });
          await Promise.race([guard, (async () => {
          if (o.kind === 'item') await addOrderItem(page, o.code);
          else
            await addMedicineToCart(page, o.code, async () => {
              const main = page.getByRole('main');
              if (o.homeMed) {
                const home = main.locator('.ant-radio-wrapper, .ant-radio-button-wrapper').filter({ hasText: /^Home med$/ }).filter({ visible: true }).first();
                if ((await home.count()) && !(await home.locator('input').isChecked())) await home.click();
              }
              if (o.qty) await main.getByRole('spinbutton', { name: /จำนวนที่จ่าย/ }).fill(o.qty).catch(() => undefined);
            });
          })()]).finally(() => clearTimeout(timer));
          ok.push(o.code);
        } catch (error) {
          play.note(`Order ${o.code} ${o.item} ใส่ตะกร้าไม่ได้: ${(error as Error).message.split('\n')[0].slice(0, 140)}`);
          await page.keyboard.press('Escape').catch(() => undefined);
        }
      }
      if (!ok.length) throw new Error('ไม่มีรายการเข้าตะกร้าเลย');
      await submitOrders(page, []);
      if (plan.missing.length) play.note(`Order ในไฟล์ที่ไม่ได้สั่ง: ${plan.missing.join(' · ')}`);
      return `Order ส่งแล้ว ${ok.length}/${plan.orders.length} รายการ`;
    });

    for (const [i, n] of data.nurse.entries()) {
      const d = dar(n['Nurse note (D: Data, A: Action, R: Response)']);
      await stage(`nurse${i + 1}`, `Nurse Focus Note ${i + 1}/${data.nurse.length} (${n['วัน-เวลา'].slice(-5)}) Focus: ${n['Focus']}`, async () => {
        await addNurseNote(page, visit, { focus: n['Focus'].slice(0, 200), assessment: `D: ${d.D}`, intervention: `A: ${d.A}`, evaluation: `R: ${d.R}` });
        return `Nurse Note ${n['Focus'].slice(0, 40)}`;
      });
    }

    for (const [i, p] of data.progress.entries()) {
      await stage(`progress${i + 1}`, `Doctor Progress Note ${i + 1}/${data.progress.length} (${p['วัน-เวลา'].slice(-5)})`, async () => {
        await gotoVisit(page, visit);
        const r = await saveProgressNoteFull(page, i + 1, undefined, soap(p['Progress note (SOAP)']));
        return `Progress Note ${i + 1}${r.performTime ? ` (${r.performTime})` : ''}`;
      });
    }

    if (plan.consult) {
      const consult = plan.consult;
      await stage('consult', `ขอ Consult คลินิก${consult.clinic} (หน้าต่างบัญชี Doctor · ไม่ตอบกลับ)`, async () => {
        const doctorPage = await openPatientAs(browser, 'Doctor', visit.hn, visit);
        try {
          return `Consult → ${await requestConsult(doctorPage, consult.problem, { clinic: consult.clinic })}`;
        } finally {
          await doctorPage.context().close().catch(() => undefined);
        }
      });
    }

    const lastPlan = data.progress.length ? soap(data.progress[data.progress.length - 1]['Progress note (SOAP)']) : undefined;
    const clinical = `${C['Principal diagnosis']} (${C['ICD-10']}). ${lastPlan ? `A: ${lastPlan[2]} P: ${lastPlan[3]}` : ''}`;
    const results = `${C['Clinical score'] !== '—' ? C['Clinical score'] : ''} ${C['Disposition']}`.trim();
    if (plan.dispo.type === 'admit') {
      const ward = plan.dispo.ward;
      await stage('admit', `คำขอ Admit (${C['Disposition']}) — ไม่สร้าง AN / ไม่ลงเตียง`, async () => {
        await gotoVisit(page, visit);
        const r = await createAdmitRequest(page, C['Chief complaint (CC)'], { visit, auth: authorization, ward, diagnosis: `${C['ICD-10']} ${C['Principal diagnosis']}` });
        if (!ward.test(r.ward)) play.note(`หอตามไฟล์ (${C['Disposition']}) ไม่มีในตัวเลือก — SBH Prod 24 พ.ย. 2026 มีหอให้เลือกหอเดียว → ได้ ${r.ward}`);
        return `คำขอ Admit หอ ${r.ward} (${r.status ?? '-'})`;
      });
    }
    const method = plan.dispo.type === 'admit' ? ADMIT_METHOD : DISCHARGE_METHOD;
    await stage('dispo', `Disposition ${method} (${C['Disposition']}) → บันทึกฉบับร่าง → ลงนาม · ไม่ปิด Visit ER`, async () => {
      await draftDisposition(page, visit, method, clinical, results, plan.dx[plan.dx.length - 1]);
      await signDisposition(page);
      return `Disposition ลงนาม ${method}`;
    });
  } finally {
    const failed = play.results.filter((r) => !r.ok).map((r) => r.title);
    const state = `${RESUME ? '(ทำต่อ ER8_RESUME) ' : ''}ไฟล์ ER_Test_Patients_8_cases ${plan.fileHn}: ${st.summary.join(' · ') || '-'} · ค้าง Visit ER${play.notes.length ? ` ‖ ข้อสังเกต: ${play.notes.join(' · ')}` : ''}${failed.length ? ` ‖ ไม่สำเร็จ: ${failed.join(' · ')}` : ''}`;
    if (st.hn) recordMockPatient(key, patient, st.visit ?? { hn: st.hn }, state.replace(/\|/g, '/'));
    play.finish();
  }
  const failed = play.results.filter((r) => !r.ok);
  expect(failed.map((f) => `${f.title} — ${f.detail ?? ''}`), `${key}: ขั้นที่ไม่สำเร็จ (ดูข้อสังเกตใน created-patients.md)`).toEqual([]);
}

test.describe('Mock ER 8 ราย ตามไฟล์ ER_Test_Patients_8_cases', () => {
  for (const plan of CASES) {
    test(`ER8-${plan.no} ไฟล์ HN ${plan.fileHn} `, { tag: [`@ER8-${plan.no}`] }, async ({ page, browser }) => prepareCase(page, browser, plan));
  }
});

/** ผู้ใช้สั่ง 25 พ.ย. 2026: หลังทำ 8 รายเสร็จ เพิ่มคนไข้ 2 คนไว้ใน "รอ Triage" — ลงทะเบียน + เปิด Visit ER (UC) แล้วไม่บันทึกคัดกรอง */
const WAITING: (NewPatient & { key: string; address: { houseNo: string; subDistrict: string; district: string; extra: [RegExp, string][] } })[] = [
  { key: 'ER8-W1', prefix: 'นาย', firstName: 'สมศักดิ์', familyName: 'ทดสอบรอคัด', gender: 'ชาย', birthDate: '12/03/2516', citizenId: '9999900001091', address: { houseNo: '45/2', subDistrict: 'ปากเพรียว', district: 'เมืองสระบุรี', extra: [] } },
  { key: 'ER8-W2', prefix: 'นางสาว', firstName: 'สุดารัตน์', familyName: 'ทดสอบรอคัด', gender: 'หญิง', birthDate: '05/11/2541', citizenId: '9999900001104', address: { houseNo: '19', subDistrict: 'ดาวเรือง', district: 'เมืองสระบุรี', extra: [] } },
];

test.describe('Mock ER ผู้ป่วยรอ Triage 2 ราย', () => {
  for (const w of WAITING) {
    test(`${w.key} รอ Triage ${w.firstName} ${w.familyName}`, { tag: ['@ER8-wait', `@${w.key}`] }, async ({ page }) => {
      test.setTimeout(20 * 60_000);
      const play = new TorPlay(page, w.key);
      const authorization = trackAuthorization(page);
      const { key, address, ...patient } = w;
      let hn: string | undefined;
      let visit: ErVisit | undefined;
      try {
        await gotoErDashboard(page);
        await play.step(`ลงทะเบียน ${w.prefix}${w.firstName} ${w.familyName} (${w.gender} เกิด ${w.birthDate})`, async () => {
          if (await nameTaken(page, authorization(), patient)) throw new Error(`มีผู้ป่วยชื่อ ${w.firstName} ${w.familyName} ในระบบแล้ว — ไม่สร้างซ้ำ`);
          await openTriagePage(page);
          const r = await registerMockPatient(page, patient, async () => {
            await fillRegistrationExtras(page, { mobile: true, photo: false, contact: address });
          });
          hn = r.hn;
          if (r.dialog && (await r.dialog.isVisible().catch(() => false))) {
            await r.dialog.getByRole('button', { name: 'ยกเลิก' }).click();
            await expect(r.dialog).toBeHidden();
          }
          return `HN ${hn}`;
        });
        if (!hn) throw new Error('ลงทะเบียนไม่สำเร็จ');
        await play.step('เปิด Visit ER สิทธิ UC — ไม่บันทึกคัดกรอง (ค้างคอลัมน์ รอ Triage)', async () => {
          const r = await openErVisit(page, hn!, { search: 'H03', prefer: /^H03 - สิทธิ UC$/ }, (t) => play.note(t));
          visit = r.visit;
          await gotoErDashboard(page);
          return `Visit ER ${visit.vn} · ${visit.en} · ${r.coverage}`;
        });
      } finally {
        if (hn) recordMockPatient(key, patient, visit ?? { hn }, `ผู้ใช้สั่งเพิ่มคนไข้ "รอ Triage" หลังทำ ER8 ครบ: ${visit ? `เปิด Visit ER ${visit.vn} ไม่คัดกรอง` : 'ลงทะเบียนแล้ว ยังไม่เปิด Visit'}`);
        play.finish();
      }
      expect(play.results.filter((r) => !r.ok).map((r) => r.title)).toEqual([]);
    });
  }
});


// ───────────── ประวัติเดิมรอบ 2 (ผู้ใช้สั่ง 25 พ.ย. 2026) ─────────────
// Visit ประวัติรอบแรก (24 พ.ย.) ปิดแล้วมีแค่ Dx · เติมย้อนไม่ได้ (หน้าจอ / API contribution / Reopen Visit = 403 "clinical form access denied")
// → สร้าง Visit OPD ใหม่ต่อแถวชีต 06 แล้วกรอก OPD Note ให้ครบ (CC · PI · V/S · PE · Dx ทุกตัว) + Note to nurse (ผล Lab / ยา / แผน / แพทย์ตามไฟล์) ก่อนปิด Visit
// รัน: --grep "@ER8-HX-1$" · ทำต่อ ER8_RESUME=1 (state .cache/er8hx-<n>-sbh-prod.json)

/** แปลงช่อง Diagnosis ของชีต 06 เป็นรหัสไม่มีจุด เช่น "I10 Essential hypertension; E78.5 Hyperlipidemia" → ['I10','E785'] */
function hxCodes(dx: string): string[] {
  return [...dx.matchAll(/\b([A-Z]\d{2}(?:\.\d{1,2})?)\b/g)].map((m) => m[1].replace('.', ''));
}

async function fillOpdNoteFull(page: Page, h: Record<string, string>): Promise<{ filled: string[]; skipped: string[] }> {
  const main = page.getByRole('main');
  await main.getByRole('tab', { name: 'OPD Note' }).click();
  const form = page.locator('sbh-general-opd-note-v2');
  // Visit ที่มี OPD Note แล้ว ช่อง Dx มีค่า (ไม่มี placeholder ค้นหา) → รอช่อง CC แทน
  await expect(form.locator('[data-path$="widget_chief_complaint_general_v1/presenting_problem"]').first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  const filled: string[] = [];
  const skipped: string[] = [];
  const sectionTitle: Record<string, string> = { CC: 'Chief Complaint', PI: 'Present Illness', PE: 'Physical Examination' };
  const rich = async (pathEnd: string, text: string, label: string) => {
    const box = form.locator(`[data-path$="${pathEnd}"] [contenteditable=true]`).first();
    // ER8-HX-1 25 พ.ย. 2026: ช่อง PI หาไม่เจอ (หัวข้อหุบอยู่ / ยังไม่ render) → เลื่อนไปที่หัวข้อแล้วกางก่อน
    if (text && !(await box.count()) && sectionTitle[label]) {
      const header = form.getByText(sectionTitle[label], { exact: true }).first();
      await header.scrollIntoViewIfNeeded().catch(() => undefined);
      await page.waitForTimeout(800);
      if (!(await box.count())) {
        await header.click().catch(() => undefined);
        await page.waitForTimeout(1_000);
      }
    }
    if (!text || !(await box.count())) return skipped.push(label);
    // 25 พ.ย. 2026: insertText ใน CC / PI ไม่ถูกบันทึก (PE บันทึก) → พิมพ์ทีละตัวแล้ว Tab ออกจากช่อง
    await box.scrollIntoViewIfNeeded();
    await box.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Delete');
    await page.keyboard.type(text, { delay: 5 });
    await page.keyboard.press('Tab');
    await page.waitForTimeout(500);
    filled.push(label);
  };
  await rich('widget_chief_complaint_general_v1/presenting_problem', h['Chief complaint'], 'CC');
  await rich('widget_present_illness_general_v1/story', h['Present illness'], 'PI');
  // V/S: spinbutton ตามลำดับ SBP · DBP · PR · RR · T · SpO2
  const vs = h['Vital signs'] ?? '';
  const [sbp, dbp] = bp(vs) ?? ['', ''];
  const values = [sbp, dbp, num(vs.match(/PR\s*\d+/)?.[0]), num(vs.match(/RR\s*\d+/)?.[0]), num(vs.match(/\bT\s*\d+(\.\d+)?/)?.[0]), num(vs.match(/SpO2\s*\d+/)?.[0])];
  const spins = form.getByRole('spinbutton');
  if (!(await spins.first().isVisible().catch(() => false))) await form.getByText('Vital Signs', { exact: true }).first().click().catch(() => undefined);
  for (const [i, v] of values.entries()) if (v) await spins.nth(i).fill(String(v)).catch(() => undefined);
  filled.push(`V/S ${vs}`);
  await rich('any_event:0/description', h['PE'], 'PE');
  // Dx ทุกตัว: แถวแรกใช้ช่องที่มีอยู่ · ตัวต่อไปกด + เพิ่มรายการ
  const codes = hxCodes(h['Diagnosis (ICD-10)'] ?? '');
  const dxSec = form.locator('div').filter({ has: page.getByText('Diagnosis', { exact: true }) }).filter({ has: page.locator('[data-path$="problem_diagnosis_name"]') }).last();
  let row = 0;
  for (const code of codes) {
    const rows = form.locator('[data-path$="problem_diagnosis_name"] input');
    if ((await rows.count()) <= row) {
      await dxSec.getByRole('button', { name: '+ เพิ่มรายการ' }).last().click();
      await page.waitForTimeout(1_000);
    }
    const input = rows.nth(row);
    await input.click();
    await input.fill('');
    await input.pressSequentially(code, { delay: 60 });
    const option = page.getByText(new RegExp(`^${code}\\s-\\s`)).filter({ visible: true }).first();
    if (!(await option.waitFor({ timeout: 15_000 }).then(() => true, () => false))) {
      skipped.push(`Dx ${code} (ค้นไม่เจอ)`);
      await input.fill('');
      await page.keyboard.press('Escape');
      continue;
    }
    filled.push(`Dx ${(await option.innerText()).trim()}`);
    await option.click();
    await page.waitForTimeout(800);
    row++;
  }
  if (!row) throw new Error(`ค้น Dx ${codes.join(' / ')} ไม่เจอเลย`);
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_note_v2'), { timeout: 60_000 });
  await main.getByRole('button', { name: /^save (สร้าง|บันทึก)$/ }).filter({ visible: true }).first().click();
  await expectOk(await saved, 'บันทึก OPD Note');
  return { filled, skipped };
}

/** อ่าน OPD Note ที่บันทึกจริง (openEHR FLAT) แล้วเทียบกับแถวชีต 06: CC · PI · SBP/DBP/PR · PE · Dx ทุกตัว */
async function verifyOpdNote(page: Page, auth: string, hn: string, v: { vn: string; en: string }, h: Record<string, string>): Promise<{ ok: string[]; missing: string[] }> {
  const res = await page.evaluate(async ({ hn, en, vn, auth }) => {
    const p = await (await fetch(`/new-demographic-api/patients/${hn}`, { headers: { authorization: auth } })).json();
    const ehr = p.data.ehrId;
    const q = 'query($en:String!,$visitId:String,$template:String!,$pagination:PaginationInput){ getEncounterCompositionsByTemplate(en:$en, visitId:$visitId, template:$template, pagination:$pagination){ data{ compositionUid } } }';
    const g = await (await fetch('/cortex-api/graphql', { method: 'POST', headers: { 'content-type': 'application/json', authorization: auth }, body: JSON.stringify({ query: q, variables: { en, visitId: vn, template: 'sbh_general_opd_note_v2', pagination: { page: 1, perPage: 1 } } }) })).json();
    const uid = g.data?.getEncounterCompositionsByTemplate?.data?.[0]?.compositionUid;
    if (!uid) return {};
    return (await fetch(`/cortex-api/clinical-form-legacy/rest/openehr/v1/ehr/${ehr}/composition/${uid}?format=FLAT`, { headers: { authorization: auth, accept: 'application/json' } })).json();
  }, { hn, en: v.en, vn: v.vn, auth });
  const val = (re: RegExp) => Object.entries(res as Record<string, unknown>).filter(([k]) => re.test(k)).map(([, x]) => String(x));
  const ok: string[] = [];
  const missing: string[] = [];
  const check = (label: string, cond: boolean) => (cond ? ok : missing).push(label);
  const vs = h['Vital signs'] ?? '';
  const [sbp, dbp] = bp(vs) ?? ['', ''];
  check('CC', val(/presenting_problem$/).some((x) => x.trim() === h['Chief complaint'].trim()));
  check('PI', val(/present_illness_general_v1\/story$/).some((x) => x.trim() === h['Present illness'].trim()));
  if (sbp) check(`BP ${sbp}/${dbp}`, val(/systolic\|magnitude$/).includes(String(Number(sbp))) && val(/diastolic\|magnitude$/).includes(String(Number(dbp))));
  const pr = num(vs.match(/PR\s*\d+/)?.[0]);
  if (pr) check(`PR ${pr}`, val(/pulse_heart_beat\/rate\|magnitude$/).includes(String(Number(pr))));
  check('PE', val(/any_event:0\/description$/).some((x) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim() === (h['PE'] ?? '').trim()));
  const codes = val(/problem_diagnosis_name\|code$/);
  for (const c of hxCodes(h['Diagnosis (ICD-10)'] ?? '')) check(`Dx ${c}`, codes.includes(c));
  return { ok, missing };
}

/** Note to nurse (แผงคำสั่งการรักษา) — ข้อมูลในไฟล์ที่ OPD Note ไม่มีช่อง */
async function saveNoteToNurse(page: Page, text: string): Promise<void> {
  const main = page.getByRole('main');
  const btn = main.getByRole('button', { name: /บันทึก Note to nurse/ }).first();
  await expect(btn).toBeAttached({ timeout: 60_000 });
  const box = main.locator('div').filter({ has: page.getByText('Note to nurse', { exact: true }) }).filter({ has: btn }).last().locator('[contenteditable=true]').first();
  await box.click();
  await page.keyboard.insertText(text);
  await expect(btn).toBeEnabled({ timeout: 10_000 });
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /graphql|contribution/.test(r.url()) && /[Nn]ote/.test(r.request().postData() ?? ''), { timeout: 30_000 });
  await btn.click();
  const res = await saved;
  const body = await res.text();
  if (res.status() >= 300 || /"errors"/.test(body)) throw new Error(`บันทึก Note to nurse ${res.status()} ${body.slice(0, 160)}`);
}

test.describe('ER8 ประวัติเดิมรอบ 2 — Visit OPD ใหม่ กรอกครบตามชีต 06', () => {
  for (const plan of CASES) {
    test(`ER8-HX-${plan.no} ไฟล์ HN ${plan.fileHn}`, { tag: [`@ER8-HX-${plan.no}`] }, async ({ page }) => {
      test.setTimeout(60 * 60_000);
      const key = `ER8-HX-${plan.no}`;
      const data = await readCase(plan.fileHn);
      const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.cache', `er8-${plan.no}-${SYSTEM}.json`), 'utf8')) as State;
      const hn = base.hn!;
      const STATE_FILE = path.join(__dirname, '..', '.cache', `er8hx-${plan.no}-${SYSTEM}.json`);
      const st: { history: { vn: string; en: string }[]; done: string[]; summary: string[] } = RESUME && fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : { history: [], done: [], summary: [] };
      const save = () => fs.writeFileSync(STATE_FILE, JSON.stringify(st, null, 2));
      const play = new TorPlay(page, key);
      const authorization = trackAuthorization(page);
      console.log(`\n===== ${key} (${SYSTEM}) — ${data.patient['ชื่อ-สกุล']} HN ${hn} · เริ่ม ${hhmm()} =====`);
      try {
        for (const [i, h] of data.history.entries()) {
          const n = i + 1;
          const label = `ประวัติ Visit ${n} (ไฟล์ ${h['วันที่ (พ.ศ.)']} ${h['แผนก/คลินิก']})`;
          const doPart = async (id: string, title: string, body: () => Promise<string>) => {
            if (st.done.includes(id)) return console.log(`  – ข้าม (ทำไว้แล้ว): ${title}`);
            const r = await play.step(title, body);
            if (r !== undefined) {
              st.done.push(id);
              st.summary.push(`${label} ${r}`);
              save();
            }
          };
          await doPart(`v${n}-open`, `${label}: เปิด Visit OPD Walk-in`, async () => {
            await gotoPatient(page, hn);
            const opened = await openWalkInVisit(page, hn);
            st.history[i] = { vn: opened.vn, en: opened.en };
            save();
            return `Visit ${opened.vn} · ${opened.en}`;
          });
          const v = st.history[i];
          if (!v) continue;
          await doPart(`v${n}-pre`, `${label}: คัดกรอง (ก่อนตรวจ) CC + PI`, async () => {
            await preAssessmentFromWalkIn(page, hn, `${h['Chief complaint']} — ${h['Present illness']}`);
            return 'คัดกรอง';
          });
          await doPart(`v${n}-sched`, `${label}: ลงตารางแพทย์`, async () => `ลงตาราง ${(await scheduleWalkInRequest(page, hn)).doctor}`);
          await doPart(`v${n}-checkin`, `${label}: เช็คอิน`, async () => `เช็คอิน (${await checkInOpdVisit(page, { hn, vn: v.vn, en: v.en })})`);
          await doPart(`v${n}-note`, `${label}: OPD Note CC · PI · V/S · PE · Dx ตามไฟล์`, async () => {
            await gotoEmr(page, hn, v.vn, v.en);
            const r = await fillOpdNoteFull(page, h);
            if (r.skipped.length) play.note(`${label} OPD Note ข้าม: ${r.skipped.join(' · ')}`);
            const check = await verifyOpdNote(page, authorization(), hn, v, h);
            if (check.missing.length) throw new Error(`OPD Note ที่บันทึกไม่ตรงไฟล์: ${check.missing.join(' · ')}`);
            return `OPD Note ${r.filled.join(' · ')} · ตรวจเทียบไฟล์ผ่าน (${check.ok.join(' · ')})`;
          });
          // Note to nurse: Prod ไม่มีฟอร์ม note_to_nurse (UpsertOpdOrder error 25 พ.ย. 2026) → ไม่ทำ · Lab / ยา / EKG / แผนการรักษา ทำด้วยมือ (ดู changelog) ก่อนปิด
          if (!st.done.includes(`v${n}-close`) && process.env.ER8_HX_CLOSE !== '1') {
            play.note(`${label}: ยังไม่ปิด Visit ${v.vn} (รอสั่ง Lab / ยา / EKG + แผนการรักษา) — ปิดด้วย ER8_HX_CLOSE=1`);
            break;
          }
          // ปิด Visit เฉพาะเมื่อ OPD Note ผ่าน (ตรวจเทียบไฟล์แล้ว) — ไม่งั้นค้างไว้แก้ก่อน (ปิดแล้วเติมไม่ได้)
          if (!st.done.includes(`v${n}-note`)) {
            play.note(`${label}: OPD Note ยังไม่ผ่าน → ไม่ปิด Visit ${v.vn} (ค้างไว้แก้)`);
            break;
          }
          await doPart(`v${n}-close`, `${label}: ปิด Visit ที่การเงิน`, () => closeAtCashier(page, hn, v.vn));
        }
      } finally {
        const failed = play.results.filter((r) => !r.ok).map((r) => r.title);
        recordMockPatient(key, base.patient!, { hn }, `ประวัติเดิมรอบ 2 (Visit ใหม่ กรอกครบตามชีต 06): ${st.summary.join(' · ') || '-'}${play.notes.length ? ` ‖ ข้อสังเกต: ${play.notes.join(' · ')}` : ''}${failed.length ? ` ‖ ไม่สำเร็จ: ${failed.join(' · ')}` : ''}`.replace(/\|/g, '/'));
        play.finish();
      }
      expect(play.results.filter((r) => !r.ok).map((r) => r.title)).toEqual([]);
    });
  }
});
