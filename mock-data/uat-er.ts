import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { confirmOpenErVisit, expectOk, openTriagePage, registerNewPatient, selectExistingPatient, waitForApi, type ErVisit } from '../helpers/functions/er';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { randomThaiId, type NewPatient } from '../helpers/functions/test-data';
import { envName } from '../utils/env';

// ส่วนใช้ร่วมของสคริปต์เตรียม Mock Data UAT ER (R31) — ลองบน dev-x ก่อน แล้วรันจริงบน SBH Prod
// locator ตรวจกับหน้าจอ dev-x v2.2.4 เมื่อ 3 ต.ค. 2026 (ขั้นที่ยังไม่ได้ตรวจบน SBH Prod มีหมายเหตุกำกับ)

/** ระบบที่กำลังรัน: 'dev-x' (npm run mock:uat-er:dev) หรือ 'sbh-prod' (npm run mock:uat-er) */
export const SYSTEM = (envName() ?? 'dev-x') as 'dev-x' | 'sbh-prod' | 'sbh-dev'; // sbh-dev = clone ของ Prod → ที่เช็ก `SYSTEM === 'dev-x'` ได้ค่าชุดของ Prod

/** สิทธิที่ใช้เปิด Visit ER ให้ผู้ป่วย Mock (ชื่อเต็มตามตัวเลือกใน modal เปิด Visit — เหมือนกันทั้ง 2 ระบบ) */
// env MOCK_COVERAGE เปลี่ยนสิทธิได้ เช่น 'H35 - UC ER คุณภาพ' (ชื่อเต็มตามตัวเลือกใน modal บน SBH Prod)
export const COVERAGE_UC = process.env.MOCK_COVERAGE || 'H03 - สิทธิ UC';

/**
 * ค่าที่ต่างกันต่อระบบ — รหัสของ SBH Prod มาจากชีต "Mock-Data ER" (LAB0000001 / IMG0000194 สั่งและส่งคำสั่งได้จริง 3 ต.ค. 2026)
 * `extraCodes`: บน SBH Prod Order Lab ไม่เกิดงานพยาบาล (เกิดเฉพาะ Imaging) → สั่ง Imaging เพิ่มอีก 1 รายการให้ครบ 2 งาน
 */
export const SETTINGS: { labCode: string; imagingCode: string; extraCodes: string[]; opdDoctor: { search: string; name: RegExp } } = {
  'dev-x': { labCode: 'SBHLAB399', imagingCode: 'SBHIMG1', extraCodes: [], opdDoctor: { search: 'ทดสอบ', name: /ทดสอบ มานะ/ } },
  // แพทย์ของ Visit OPD ราย D: "ดร. วิชัย รัตน์ เอื้อเฟื้อ" (ผู้ใช้กำหนด 3 ต.ค. 2026 — คือบัญชี user1 ที่ใช้เล่น UAT)
  'sbh-prod': { labCode: 'LAB0000001', imagingCode: 'IMG0000194', extraCodes: ['IMG0000420'], opdDoctor: { search: 'วิชัย', name: /วิชัย.*เอื้อเฟื้อ/ } },
}[SYSTEM === 'dev-x' ? 'dev-x' : 'sbh-prod']; // sbh-dev ใช้รหัส / แพทย์ชุดของ Prod

/** คลินิกของ Visit OPD ราย D: แผนกอายุรกรรม (R31 ข้อ 5.2) — ค้นด้วยคำนี้แล้วเลือกตัวที่ขึ้นต้น "MED - " ถ้ามี */
const OPD_CLINIC = { search: 'อายุรกรรม', prefer: /^MED - / };
/** หน่วยบริการ + ช่องบริการ ที่เลือกก่อนเข้า "รายการผู้ป่วยนอก" เพื่อลงตารางแพทย์ให้คำขอ Walk-in */
const OPD_UNIT = { name: 'แผนกอายุรกรรม', counter: 'ก่อนตรวจ' };

const VITALS = { Systolic: '120', Diastolic: '80', PR: '80', RR: '18', Temp: '37', SpO2: '98' };
const PAIN_SCORE = '3';

/** บันทึกผู้ป่วยที่สคริปต์สร้างทุกรอบ ทุกระบบ (ต่อท้ายไฟล์) — ไว้ลง HN ในชีต Mock Data */
const LOG_FILE = path.join(__dirname, 'created-patients.md');
const LOG_HEADER =
  '# ผู้ป่วย Mock Data UAT ER ที่สคริปต์สร้าง\n\n| เวลา | ระบบ | ราย | ชื่อ | HN | VN | EN | เลขบัตร | สถานะที่เตรียม |\n|---|---|---|---|---|---|---|---|---|\n';

interface SearchResult {
  data: { hn: string; firstName: string; familyName?: string | null }[];
  _metadata: { totalCount: number };
}

/** งานพยาบาล 1 งาน (GET /cortex-api/er/nurse-tasks?en=) — เกิดเองจาก Order Lab / Imaging ที่ส่งแล้ว */
export interface NurseTask {
  id: string;
  source: string;
  name: string;
  type: string;
  status: 'PENDING' | 'RUNNING' | string;
}

const uatPrefix = (uatNo: number) => `ER${String(uatNo).padStart(2, '0')}-`;

/** เลขท้ายนามสกุลที่ผู้ป่วย Mock ชื่อ "UAT" นามสกุลขึ้นต้น `prefix` (เช่น "ER04-" / "RED-") ใช้ไปแล้วในระบบ */
async function usedNumbers(page: Page, authorization: string, prefix: string): Promise<number[]> {
  // SBH Prod ตัดการเชื่อมต่อ (ECONNRESET) / ตอบ 5xx เป็นพักๆ — อ่านอย่างเดียว ลองใหม่ได้
  let data: SearchResult['data'] = [];
  await expect(async () => {
    const res = await page.request.get(`/new-demographic-api/patients?filter[name][startsWith]=${encodeURIComponent(prefix)}&perPage=1000`, {
      headers: { authorization },
    });
    await expectOk(res, `ค้นผู้ป่วย Mock เดิม "${prefix}"`);
    ({ data } = (await res.json()) as SearchResult);
  }, `ค้นผู้ป่วย Mock เดิม "${prefix}"`).toPass({ timeout: 60_000 });
  return data
    .filter((p) => p.firstName === 'UAT' && p.familyName?.startsWith(prefix))
    .map((p) => Number(p.familyName!.slice(prefix.length)))
    .filter((n) => Number.isInteger(n));
}

/**
 * เลขชุดถัดไปที่ใช้ร่วมกันได้ทุกข้อใน `uatNos` = เลขท้ายมากสุดของทุกข้อ + 1
 * ใช้กับ env `UAT_SEQ` ให้ผู้ป่วย Mock ทั้งชุดได้เลขท้ายเดียวกัน (UAT ER04-10 / ER05-10 / ER10-10 / ER13-10)
 */
export async function nextUatSetNumber(page: Page, authorization: string, uatNos: number[]): Promise<{ next: number; latest: Record<string, number> }> {
  return nextSetNumberOf(page, authorization, uatNos.map(uatPrefix));
}

/** แบบเดียวกับ `nextUatSetNumber()` แต่ระบุคำนำหน้านามสกุลเอง (เช่น ชุดผู้ป่วยตามโซน "RED-" / "YELLOW-" …) */
export async function nextSetNumberOf(page: Page, authorization: string, prefixes: string[]): Promise<{ next: number; latest: Record<string, number> }> {
  const latest: Record<string, number> = {};
  for (const prefix of prefixes) latest[prefix] = Math.max(0, ...(await usedNumbers(page, authorization, prefix)));
  return { next: Math.max(0, ...Object.values(latest)) + 1, latest };
}

/**
 * ผู้ป่วย Mock ของ UAT ข้อ `uatNo`: ชื่อ "UAT" นามสกุล "ER<ข้อ 2 หลัก>-<ลำดับ 2 หลัก>" เช่น UAT ER04-01
 * ลำดับ = เลขท้ายมากสุดที่มีในระบบ + 1 → รันซ้ำแล้วเลขเพิ่มขึ้นเรื่อยๆ
 * ตั้ง env `UAT_SEQ=<เลข>` = ใช้เลขนั้นเป็นลำดับ (ผู้ป่วยทั้งชุดได้เลขท้ายเดียวกัน) — ชื่อนั้นมีในระบบแล้วจะหยุด ไม่สร้างชื่อซ้ำ
 */
export async function nextUatPatient(page: Page, authorization: string, uatNo: number): Promise<NewPatient> {
  return nextPrefixedPatient(page, authorization, uatPrefix(uatNo));
}

/** ผู้ป่วย Mock ชื่อ "UAT" นามสกุล `<prefix><ลำดับ 2 หลัก>` — กติกาลำดับ / `UAT_SEQ` เหมือน `nextUatPatient()` */
export async function nextPrefixedPatient(page: Page, authorization: string, prefix: string): Promise<NewPatient> {
  const used = await usedNumbers(page, authorization, prefix);
  let next = Math.max(0, ...used) + 1;
  if (process.env.UAT_SEQ) {
    next = Number(process.env.UAT_SEQ);
    if (!Number.isInteger(next) || next < 1) throw new Error(`UAT_SEQ ต้องเป็นเลขจำนวนเต็มตั้งแต่ 1 ขึ้นไป (ได้ "${process.env.UAT_SEQ}")`);
    if (used.includes(next)) {
      throw new Error(`[${SYSTEM}] มีผู้ป่วย "UAT ${prefix}${String(next).padStart(2, '0')}" ในระบบแล้ว — เปลี่ยนเลข UAT_SEQ (เลขล่าสุดของ "${prefix}" คือ ${Math.max(...used)})`);
    }
  }
  return {
    citizenId: randomThaiId(),
    firstName: 'UAT',
    familyName: `${prefix}${String(next).padStart(2, '0')}`,
    gender: 'ชาย',
    birthDate: '15/01/1990',
  };
}

/**
 * ลงทะเบียนผู้ป่วยใหม่ที่หน้าคัดกรอง ER แล้วเปิด Visit ER สิทธิ UC
 * SBH Prod: modal เปิด Visit บางครั้งค้างโหลด (query ImagingOrdersForRegistrationByHN ไม่ตอบ) ปุ่มยืนยันกดไม่ได้
 * → โหลดหน้าใหม่ ค้นผู้ป่วยด้วย HN ที่เพิ่งได้ แล้วเปิด Visit อีกครั้ง
 */
export async function registerAndOpenErVisit(page: Page, patient: NewPatient): Promise<ErVisit> {
  await openTriagePage(page);
  const { hn, dialog } = await registerMockPatient(page, patient);
  if (dialog) return confirmUcVisit(page, hn, dialog);
  await page.reload();
  // ระบบช้าตอนที่ modal ไม่ขึ้น (dev-x 12 ต.ค. 2026: โหลดหน้าใหม่เกิน 20 วินาที) → รอหน้าคัดกรองโหลดเสร็จก่อนค้น HN
  await expect(page.getByRole('heading', { name: '1. ข้อมูลผู้ป่วย' })).toBeVisible({ timeout: 60_000 });
  return confirmUcVisit(page, hn, await selectExistingPatient(page, hn));
}

/**
 * ลงทะเบียนผู้ป่วยใหม่ที่หน้าคัดกรอง ER (อยู่หน้านั้นแล้ว) → HN + modal เปิด Visit
 * SBH Prod: ลงทะเบียนสำเร็จแล้วบางครั้ง modal เปิด Visit ไม่ขึ้น (6 ต.ค. 2026) → คืน HN อย่างเดียว ให้ผู้เรียกทำต่อกับ HN นี้ ไม่ลงทะเบียนซ้ำ
 */
export async function registerMockPatient(page: Page, patient: NewPatient, beforeSubmit?: (submit: Locator) => Promise<void>): Promise<{ hn: string; dialog?: Locator }> {
  let hn: string | undefined;
  const capture = async (res: Response) => {
    if (res.request().method() !== 'POST' || !new URL(res.url()).pathname.endsWith('/cortex-api/patients/er-registration') || !res.ok()) return;
    hn = ((await res.json().catch(() => ({}))) as { patient?: { data?: { hn?: string } } }).patient?.data?.hn;
  };
  page.on('response', capture);
  try {
    return await registerNewPatient(page, patient, beforeSubmit);
  } catch (error) {
    if (!hn) throw error;
    console.log(`[${SYSTEM}] ลงทะเบียน ${patient.firstName} ${patient.familyName} ได้ HN ${hn} แล้ว แต่ modal เปิด Visit ไม่ขึ้น — ทำต่อกับ HN นี้`);
    return { hn };
  } finally {
    page.off('response', capture);
  }
}

/** เปิด Visit ER สิทธิ UC ให้ผู้ป่วยที่มี HN แล้ว (เริ่มจากหน้า ER Dashboard) — ค้างโหลดก็ลองใหม่แบบเดียวกับ `registerAndOpenErVisit()` */
export async function openErVisitForHn(page: Page, hn: string): Promise<ErVisit> {
  await openTriagePage(page);
  return confirmUcVisit(page, hn, await selectExistingPatient(page, hn));
}

async function confirmUcVisit(page: Page, hn: string, dialog: Locator): Promise<ErVisit> {
  try {
    return await confirmOpenErVisit(page, dialog, COVERAGE_UC);
  } catch (error) {
    // ลองใหม่เฉพาะตอนที่ยังกดยืนยันไม่ได้ (ยังไม่ได้ส่งคำขอเปิด Visit) — พังหลังส่งแล้วให้เทสพังตามเดิม
    if (!(await dialog.getByTestId('create-visit-submit').isDisabled().catch(() => false))) throw error;
    console.log(`[${SYSTEM}] modal เปิด Visit ของ HN ${hn} ค้างโหลด — โหลดหน้าใหม่แล้วลองอีกครั้ง`);
    await page.reload();
    return confirmOpenErVisit(page, await selectExistingPatient(page, hn), COVERAGE_UC);
  }
}

/** จดผู้ป่วยที่เตรียมเสร็จ: ลงรายงาน (annotation) + console + ต่อท้าย created-patients.md */
export function recordMockPatient(label: string, patient: NewPatient, ids: Partial<ErVisit> & { hn: string }, state: string) {
  const name = `${patient.firstName} ${patient.familyName}`;
  const numbers = [`HN ${ids.hn}`, ids.vn && `VN ${ids.vn}`, ids.en && `EN ${ids.en}`].filter(Boolean).join(' · ');
  const line = `[${SYSTEM}] ${label}: ${name} · ${numbers} · เลขบัตร ${patient.citizenId} — ${state}`;
  test.info().annotations.push({ type: 'Mock Data', description: line });
  console.log(line);

  const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, LOG_HEADER);
  fs.appendFileSync(LOG_FILE, `| ${now} | ${SYSTEM} | ${label} | ${name} | ${ids.hn} | ${ids.vn ?? '-'} | ${ids.en ?? '-'} | ${patient.citizenId} | ${state} |\n`);
}

/** ตัวเลือกใน dropdown ของ Ant Design ที่เปิดอยู่ (ตัวเลือกของ Order / ยา ไม่มี title จึงจับด้วยข้อความ) */
function openOptions(page: Page): Locator {
  return page.locator('.ant-select-dropdown:visible .ant-select-item-option');
}

/** เลือกตัวเลือกที่ตรง `prefer` ถ้ามี ไม่งั้นเลือกตัวแรก → คืนข้อความของตัวที่เลือก */
async function pickOption(page: Page, prefer?: RegExp): Promise<string> {
  const options = openOptions(page);
  await expect(options.first()).toBeVisible();
  const preferred = prefer ? options.filter({ hasText: prefer }).first() : options.first();
  const target = prefer && (await preferred.count()) ? preferred : options.first();
  const text = (await target.textContent())?.trim() ?? '';
  // dropdown ที่อยู่ชิดขอบล่างของจอขยับตามการเลื่อนหน้า ตัวเลือกจึงไม่นิ่งให้กด (หน้าผู้ป่วยของ Visit ER) → กดแบบไม่รอให้นิ่ง
  await target.click({ timeout: 5_000 }).catch(() => target.click({ force: true }));
  return text;
}

/**
 * เมนูในแถบขวา "การดำเนินการดูแลผู้ป่วย" ของหน้าผู้ป่วย → รอ `ready` ขึ้น แล้วคลิกมันให้แถบเมนูหุบ
 * (แถบกางค้างหลังกดเมนู แล้วบังปุ่มมุมขวาบน เช่น "ส่งคำสั่ง")
 */
async function openCareMenu(page: Page, name: string, ready: Locator) {
  await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name }).click({ force: true });
  await expect(ready).toBeVisible({ timeout: 45_000 });
  await ready.click();
  await page.mouse.move(600, 600);
}

/** เปิดหน้าผู้ป่วยตาม HN (ไม่ผูก Visit) — ใช้กับผู้ป่วยที่ยังไม่มี Visit */
export async function gotoPatient(page: Page, hn: string) {
  // SBH Prod: หน้าผู้ป่วยบางครั้งโหลดไม่ขึ้น (API ตอบ 500 / 502 เป็นพักๆ) → เปิดใหม่อีกรอบ
  await expect(async () => {
    await page.goto(`/cortex/next/patients/${hn}`);
    await expect(page.getByRole('main').getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 45_000 });
  }, `เปิดหน้าผู้ป่วย HN ${hn}`).toPass({ timeout: 150_000 });
}

/**
 * ER Physician Note: Vital Signs (ฟอร์มบังคับ) + Present Illness + Diagnosis K30 (R21) → บันทึก
 * ผู้ป่วยที่คัดกรองโดยไม่กรอกสัญญาณชีพ บันทึก Note บน dev-x ได้ 500 (3 ต.ค. 2026) → ราย A จึงกรอกสัญญาณชีพตั้งแต่ขั้นคัดกรอง
 */
/**
 * รหัส Diagnosis ที่ใช้หมุนเวียนตามเลขชุด (ผู้ใช้ขอ 8 ต.ค. 2026: Diagnosis ของแต่ละชุดไม่ซ้ำกัน) — ชุดที่เลขติดกัน 10 ชุดได้รหัสไม่ซ้ำ
 * รหัสที่ค้นไม่เจอในระบบนั้นจะข้ามไปตัวถัดไป (ดูรหัสที่ได้จริงจากค่าที่ `savePhysicianNote()` คืน)
 */
// SBH Prod (8 ต.ค. 2026): ช่องค้นหา Dx ของ Physician Note เจอเฉพาะรหัส 3 ตัวอักษร (J02.9 / R10.4 / M54.5 / N39.0 ค้นไม่เจอ) · K30 J00 R51 R42 R05 R11 ค้นเจอ — ที่เหลือยังไม่ได้ลอง
const DX_CODES = ['K30', 'J00', 'R51', 'R42', 'R05', 'R55', 'R21', 'J22', 'R17', 'R11'];

/** รหัส Dx ของชุดเลข `seq` — env `MOCK_DX` กำหนดเองได้ */
export function dxForSet(seq: number): string {
  return process.env.MOCK_DX || DX_CODES[(Number.isInteger(seq) ? seq : 0) % DX_CODES.length];
}

/** บันทึก ER Physician Note ด้วย Diagnosis `dx` (ตั้งต้น K30) → คืนข้อความ Dx ที่เลือกจริง เช่น "K30 - Functional dyspepsia" */
export async function savePhysicianNote(page: Page, dx = 'K30', options: { panel?: Locator } = {}): Promise<string> {
  // `panel` = บันทึกในแผงที่เปิดอยู่แล้ว (เช่น แผงขวาของหน้า Overview — SBH-2436) ไม่กดเมนูขวาเปิดเป็นแท็บใหม่
  const pageMain = page.getByRole('main');
  const ILLNESS = 'textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]';
  if (!options.panel) await openCareMenu(page, 'ER Physician Note', pageMain.getByRole('heading', { name: 'ER Physician Note' }));
  // dev-x 20 พ.ย. 2026 (index-DHSylwN9.js · SBH-4253): กดเมนูแล้วเปิดแท็บ Overview = ฟอร์มคัดกรอง (ซ้าย) + ฟอร์ม Note (ขวา) ในหน้าเดียว
  // ช่อง "ประวัติเจ็บป่วยปัจจุบัน" / Systolic … มีอย่างละ 2 ช่อง → จำกัดทุกช่องในแผง ER Physician Note (div ชั้นในสุดที่มีหัว + ช่องประวัติ — แบบสเปก SBH-4243)
  const main =
    options.panel ??
    pageMain.locator('div').filter({ has: page.getByRole('heading', { name: 'ER Physician Note', exact: true }) }).filter({ has: page.locator(ILLNESS) }).last();
  const illness = main.locator(ILLNESS).first();
  // SBH Prod 14 พ.ย. 2026: ส่วนประกอบฟอร์มขึ้น "Loading Present illness general..." เกิน 20 วิ · dev-x หลัง deploy ฟอร์มย่อย "ไม่สามารถแสดงฟอร์มได้" → กด ดาวน์โหลดอีกครั้ง
  await expect(async () => {
    const retry = pageMain.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
    for (let k = await retry.count(); k > 0; k--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(illness).toBeVisible({ timeout: 15_000 });
  }, 'ฟอร์ม ER Physician Note ต้องโหลดเสร็จ').toPass({ timeout: 120_000 });

  // ช่องสัญญาณชีพ: รุ่นที่มีชื่อช่อง (spinbutton ชื่อ Systolic …) หรือรุ่นที่ไม่มีชื่อ (ผูกด้วย data-path แบบฟอร์มคัดกรอง SBH-3966)
  const VITAL_PATH: Record<string, string> = { Systolic: '/blood_pressure/systolic', Diastolic: '/blood_pressure/diastolic', PR: '/pulse_heart_beat/rate', RR: '/respiration/rate', Temp: '/body_temperature/temperature', SpO2: '/pulse_oximetry/spo' };
  for (const [name, value] of Object.entries(VITALS)) {
    const byName = main.getByRole('spinbutton', { name }).last();
    await ((await byName.count()) ? byName : main.locator(`[data-path$="${VITAL_PATH[name]}"] input, [path$="${VITAL_PATH[name]}"] input`).last()).fill(value);
  }
  // SBH Prod (v2.8.1): ฟอร์มมีหัวข้อ Pain Score — เว้นว่างแล้ว API ตอบ 400 "pain_scale … Observation contains no results"
  // ช่องเป็นปุ่ม radio 0–10 หรือ <select> แล้วแต่ความกว้างของฟอร์ม · dev-x ไม่มีหัวข้อนี้
  const pain = main.locator('[data-path*="pain_scale_vas"][data-path$="overall_score"]').last();
  if (await pain.count()) {
    const select = pain.locator('select');
    if (await select.count()) await select.selectOption(PAIN_SCORE);
    else await pain.locator(`label:has(input[type="radio"][value="${PAIN_SCORE}"])`).click();
  }
  await illness.fill('ปวดท้องใต้ลิ้นปี่ 1 วัน ไม่มีไข้ (Mock Data UAT)');
  // SBH Prod 14 พ.ย. 2026: ส่วน Diagnosis general มีช่อง "Doctor diagnosis note" บังคับ (ไม่กรอก → "Doctor diagnosis note is required" บันทึกไม่ได้)
  // ช่องไม่มีชื่อ และจับด้วย locator ชั้นแม่ไม่ได้ → คลิกกล่องข้อความที่อยู่ใต้ป้าย (~40px) แล้วพิมพ์
  const dxNoteLabel = main.getByText('Doctor diagnosis note', { exact: true }).first();
  if (await dxNoteLabel.count()) {
    await dxNoteLabel.scrollIntoViewIfNeeded();
    const box = await dxNoteLabel.boundingBox();
    if (box) {
      await page.mouse.click(box.x + 60, box.y + box.height + 30);
      await page.keyboard.press('Control+A');
      await page.keyboard.type('Functional dyspepsia (Mock Data UAT)');
    }
  }
  // ลองรหัสที่ขอก่อน ค้นไม่เจอ (ระบบนั้นไม่มีรหัสนี้) ค่อยไล่ตัวถัดไปใน DX_CODES
  const candidates = [dx, ...DX_CODES.filter((code) => code !== dx)];
  let chosen = '';
  // ช่องค้นหา Dx: placeholder "ค้นหา" → เลือกแล้ว placeholder เป็นรหัสที่เลือก — จับด้วย placeholder เพราะ role ต่างกันต่อเวอร์ชันฟอร์ม
  // (dev-x / SBH Prod ถึง 7 ต.ค. 2026 = textbox · SBH Prod 8 ต.ค. 2026 = combobox ทำให้ getByRole('textbox') หาไม่เจอ)
  for (const code of candidates) {
    const selected = main.getByPlaceholder(code, { exact: true });
    if (await selected.count()) {
      chosen = code; // เลือกไว้แล้วจากรอบก่อน (draft)
      break;
    }
    // dev-x 20 พ.ย. 2026: ช่องค้นหาเป็น combobox placeholder "Search ICD-10" (เดิม "ค้นหา") — fill() รอจนหมดเวลา 20 วิ → คลิกแล้วพิมพ์ทีละตัว
    const search = main.getByPlaceholder('ค้นหา', { exact: true }).or(main.getByPlaceholder('Search ICD-10', { exact: true })).first();
    await search.scrollIntoViewIfNeeded();
    await search.click();
    await search.fill('').catch(() => undefined);
    await page.keyboard.type(code, { delay: 60 });
    const option = page.getByText(new RegExp(`^${code.replace('.', '\\.')} - `)).first();
    if (!(await option.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false))) continue;
    chosen = ((await option.textContent()) ?? code).trim();
    await option.click();
    await expect(selected).toBeVisible();
    break;
  }
  expect(chosen, `ต้องเลือก Diagnosis ได้ (ลองรหัส ${candidates.join(', ')})`).not.toBe('');

  // กดบันทึกเร็วไปหลังเลือก Dx ฟอร์มจะยังไม่ส่ง (เงียบ ไม่มีข้อความ) → กดซ้ำจนเห็น API บันทึกของฟอร์มนี้
  // SBH Prod 14 พ.ย. 2026: ท้ายฟอร์มมีส่วน "Verified Underlying Disease" ที่มีปุ่ม "save บันทึก" ของตัวเอง (disabled จนเลือกโรค) → เลือกเฉพาะปุ่มที่กดได้
  const save = main.getByRole('button', { name: 'save บันทึก', disabled: false }).filter({ visible: true }).last();
  // SBH Prod 14 พ.ย. 2026: ฟอร์มบันทึกผ่าน clinical-form-groups (ไม่ใช่ contribution) → ถือว่าสำเร็จเมื่อหัวฟอร์มขึ้น "บันทึกจากแบบฟอร์มนี้: <เวลา> โดย <ผู้ใช้>"
  const savedLine = main.getByText(/บันทึกจากแบบฟอร์มนี้/).first();
  const readSaved = async () => (await savedLine.textContent({ timeout: 1_000 }).catch(() => null)) ?? '';
  const before = await readSaved();
  // dev-x 20 พ.ย. 2026: บันทึกตอบช้ากว่า 8 วิ → รอบเดิมกดซ้ำแต่ปุ่มกลายเป็น disabled (บันทึกไปแล้ว ไม่มีอะไรเปลี่ยน) ล้มทั้งที่สำเร็จ
  // → ถือว่าสำเร็จเมื่อเห็นแจ้งเตือน "บันทึก ER Physician Note สำเร็จ" หรือบรรทัด "บันทึกจากแบบฟอร์มนี้" เปลี่ยน · เช็คก่อนกดซ้ำทุกรอบ
  const toast = page.getByText('บันทึก ER Physician Note สำเร็จ').first();
  const isSaved = async () => (await toast.isVisible().catch(() => false)) || (await readSaved()) !== before;
  let saved: Response | undefined;
  await expect(async () => {
    if (await isSaved()) return;
    const contribution = page.waitForResponse(
      (res) => res.request().method() === 'POST' && /\/contribution$/.test(new URL(res.url()).pathname) && (res.request().postData() ?? '').includes('sbh_er_physician_note'),
      { timeout: 30_000 },
    );
    contribution.catch(() => undefined);
    await save.click({ timeout: 5_000 });
    const changed = expect.poll(isSaved, { timeout: 30_000 }).toBe(true).then(() => undefined);
    saved = await Promise.race([contribution, changed]);
  }, 'กดบันทึกแล้วฟอร์มต้องส่งข้อมูล (ถ้าไม่ส่ง ดูข้อความ "กรุณากรอกข้อมูล" ในฟอร์ม)').toPass({ timeout: 90_000 });
  if (saved) await expectOk(saved, 'บันทึก ER Physician Note');
  return chosen;
}

/**
 * One Day Order: เพิ่มรายการตามรหัสลงตะกร้า → ส่งคำสั่ง (รายการรังสีมีแบบฟอร์ม Imaging ให้บันทึกก่อน แล้วกดส่งอีกครั้ง)
 * จบแล้วทุกรายการต้องเป็น "ส่งแล้ว" — ผลยังไม่ออก จึงค้างเป็น "รอผล" และเกิดงานพยาบาลรายการละ 1 งาน
 */
/** หน้าต่างเตือนของ Order ("Drug Alert" / "Lab Alert" … เช่นรายการซ้ำ — เด้งตอนเพิ่มลงตะกร้าหรือตอนส่งคำสั่ง) */
export function orderAlert(page: Page): Locator {
  return page.getByRole('dialog', { name: /(Drug|Lab|Imaging|Order) Alert/ }).last();
}

/** หน้าต่างเตือนของ Order: ระบุเหตุผลทุกแถว → "ยืนยันการสั่งออเดอร์" */
export async function confirmOrderAlert(page: Page) {
  const alert = orderAlert(page);
  console.log(`    ${(await alert.innerText()).replace(/\s+/g, ' ').slice(0, 300)}`);
  for (const reason of await alert.getByRole('textbox').all()) await reason.fill('ทดสอบระบบ (สคริปต์ UAT ER)');
  await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
  await expect(alert).toBeHidden();
}

/**
 * กด บันทึก ในหน้าต่างแบบฟอร์ม Imaging แล้วรอ `PUT imaging-order-form-compositions`
 * dev-x 3–4 พ.ย. 2026 (แบบฟอร์ม GENERAL X-RAY รุ่นใหม่ `imaging-order-general-xray-form-v1`): บางครั้ง `POST …/flat-to-json` ตอบ 503 แล้วแบบฟอร์มไม่ส่ง PUT ไม่แจ้งเตือน หน้าต่างค้าง (บั๊ก — Reproduce 4 พ.ย.) →
 * กดซ้ำอีก 1 ครั้ง · ยังค้าง = คืน false ให้ผู้เรียกปิดหน้าต่างแล้วกดส่งคำสั่งใหม่ (SBH-3158 Retest — ผู้ใช้เลือก "เพิ่มการลองใหม่ใน helper")
 */
async function saveImagingForm(page: Page, form: Locator): Promise<boolean> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const formSaved = waitForApi(page, 'PUT', '/cortex-api/imaging-order-form-compositions', 20_000);
    await form.getByRole('button', { name: 'save บันทึก' }).click({ timeout: 10_000 }).catch(() => undefined);
    const res = await formSaved.catch(() => undefined);
    if (res) {
      await expectOk(res, 'บันทึกแบบฟอร์ม Imaging');
      await expect(form).toBeHidden();
      return true;
    }
    console.log(`    แบบฟอร์ม Imaging: กดบันทึกครั้งที่ ${attempt} แล้วไม่ส่งคำสั่งบันทึกใน 20 วิ`);
    if (!(await form.isVisible())) return false;
  }
  return false;
}

/** ปิดหน้าต่างแบบฟอร์ม Imaging ที่ค้าง (ยกเลิก → ปุ่ม X → Escape) */
async function closeImagingForm(page: Page, form: Locator) {
  await expect(async () => {
    if (!(await form.isVisible())) return;
    const cancel = form.getByRole('button', { name: 'ยกเลิก', exact: true });
    if (await cancel.isEnabled().catch(() => false)) await cancel.click({ timeout: 3_000 }).catch(() => undefined);
    else await form.getByRole('button', { name: 'Close' }).click({ timeout: 3_000 }).catch(() => page.keyboard.press('Escape'));
    await expect(form).toBeHidden({ timeout: 5_000 });
  }, 'ปิดหน้าต่างแบบฟอร์ม Imaging ที่ค้าง').toPass({ timeout: 30_000 });
}

/**
 * ค้นรหัสในช่อง One Day Order → ข้อความที่ใช้จับตัวเลือก / แถวของรายการ
 * ปกติ = "[รหัส]" · รุ่นที่ตัวเลือก Lab แสดงแค่ชื่อ (SBH Dev / SBH Prod ธ.ค. 2026) = ชื่อของรหัสนั้นจาก graphql SearchOrderItems
 */
async function searchOrderText(page: Page, search: Locator, code: string): Promise<string> {
  const coded = openOptions(page).filter({ hasText: `[${code}]` }).first();
  const found = page
    .waitForResponse((r) => r.url().endsWith('/graphql') && /query SearchOrderItems/.test(r.request().postData() ?? '') && (r.request().postData() ?? '').includes(code), { timeout: 15_000 })
    .then(async (r) => ((await r.json()) as { data?: { searchOrderItems?: { data?: { value: string; label: string }[] } } }).data?.searchOrderItems?.data ?? [])
    .catch(() => []);
  await search.fill('');
  await search.fill(code);
  const label = (await found).find((item) => item.value === code)?.label?.replace(/^\[[^\]]+\]\s*/, '').trim();
  if (await coded.waitFor({ state: 'visible', timeout: label ? 3_000 : 20_000 }).then(() => true, () => false)) return `[${code}]`;
  if (!label) throw new Error(`ต้องค้นเจอรายการรหัส ${code}`);
  console.log(`    ค้น ${code}: ตัวเลือกไม่แสดงรหัส → ใช้ชื่อ "${label}"`);
  return label;
}

export async function submitOrders(page: Page, codes: string[], options: { resume?: boolean } = {}) {
  const main = page.getByRole('main');
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  await openCareMenu(page, 'One Day Order', main.getByRole('heading', { name: 'Order', exact: true }));
  await expect(search).toBeVisible();

  // `resume` = ทำต่อจากรอบที่ส่งคำสั่งไม่สำเร็จ: รายการที่ค้างในตะกร้า / ส่งไปแล้ว ไม่เพิ่มซ้ำ (เพิ่มซ้ำจะได้รายการซ้อน + หน้าต่างเตือนรายการซ้ำ)
  const orderText = new Map<string, string>(); // รหัส → ข้อความในแถว (ชื่อรายการ เมื่อหน้าจอไม่แสดงรหัส)
  const sentRow = (code: string) => {
    const text = orderText.get(code) ?? `[${code}]`;
    return main.getByRole('row', { name: new RegExp(`^(ส่งแล้ว|กำลังดำเนินการ).*${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) });
  };
  if (options.resume) {
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
    // codes ว่าง (ส่งเฉพาะยาที่ค้างในตะกร้า) ต้องไปกดส่งคำสั่งต่อ ไม่ออกก่อน
    if (codes.length && (await Promise.all(codes.map((code) => sentRow(code).count()))).every((n) => n > 0)) return;
  }

  for (const code of codes) {
    let rows = main.getByRole('row').filter({ hasText: `[${code}]` });
    let before = await rows.count();
    if (options.resume && before) continue;
    const text = await searchOrderText(page, search, code);
    if (text !== `[${code}]`) {
      orderText.set(code, text);
      rows = main.getByRole('row').filter({ hasText: text });
      before = await rows.count();
      if (options.resume && before) continue;
    }
    // SBH Prod (5 ต.ค. 2026): กดเพิ่มแล้ว API ตอบสำเร็จ แต่บางครั้งแถวไม่ขึ้นในตะกร้า → ค้นแล้วเพิ่มใหม่จนแถวขึ้น
    await expect(async () => {
      if ((await rows.count()) <= before) {
        await search.fill(code);
        const option = openOptions(page).filter({ hasText: text }).first();
        await expect(option, `ต้องค้นเจอรายการรหัส ${code}`).toBeVisible();
        await option.click();
        // Lab ที่ไม่ระบุสิ่งส่งตรวจ (XXX) บังคับช่อง "ตำแหน่งร่างกาย" (แบบ spec SBH-4626)
        const site = main.locator('.ant-form-item').filter({ hasText: 'ตำแหน่งร่างกาย' }).locator('input').first();
        if (!/^(MED|IMG|ACT)/.test(code) && (await site.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) && !(await site.inputValue())) {
          await site.fill('แขนซ้าย');
          await site.press('Tab');
        }
        // ฟอร์มของรายการยังเติมค่าตั้งต้นไม่เสร็จ กดเพิ่มแล้วเงียบ → กดซ้ำจนเห็น API เพิ่มรายการ
        let added: Response | undefined;
        await expect(async () => {
          const upserted = graphqlMutation(page, 'UpsertOpdOrder', 8_000);
          upserted.catch(() => undefined); // ปุ่มกดไม่ได้ก่อน (เช่น หน้าต่างบัง) → promise นี้หมดเวลาทีหลัง ไม่ให้กลายเป็น unhandled rejection ที่ล้มทั้งเทส
          await page.getByRole('button', { name: 'plus เพิ่มลงตะกร้า' }).click();
          added = await upserted;
        }, `กด "เพิ่มลงตะกร้า" ของ ${code} แล้วต้องมีการบันทึกรายการ`).toPass({ timeout: 40_000 });
        await expectOk(added!, `เพิ่ม ${code} ลงตะกร้า`);
        if (await orderAlert(page).isVisible()) await confirmOrderAlert(page);
      }
      await expect(rows, `รายการ ${code} ต้องขึ้นในตะกร้า`).toHaveCount(before + 1, { timeout: 15_000 });
    }).toPass({ timeout: 150_000 });
  }

  const submit = main.getByRole('button', { name: 'save ส่งคำสั่ง' });
  // ปุ่ม ส่งคำสั่ง อยู่มุมขวาบน ใต้แจ้งเตือน antd ("บันทึกแบบฟอร์ม Imaging สำเร็จ" ซ้อนหลายอัน) → คลิกโดนแจ้งเตือนบัง และเมาส์ที่ค้างบนแจ้งเตือนทำให้ไม่ปิดเอง
  // (dev-x 4 พ.ย. 2026 SBH-3158: กดส่ง 6 ครั้งหมดเวลาทุกครั้ง — ไม่ใช่บัคของระบบ) → ปิดแจ้งเตือน + ย้ายเมาส์ออกก่อนกดทุกครั้ง
  const pressSubmit = async (timeout: number) => {
    const close = page.locator('.ant-notification-notice-close');
    for (let i = 0; i < 6 && (await close.first().isVisible().catch(() => false)); i++) await close.first().click({ timeout: 2_000 }).catch(() => undefined);
    await page.mouse.move(600, 600);
    await submit.click({ timeout }).catch(() => undefined);
  };
  const imagingForm = page.getByRole('dialog', { name: /แบบฟอร์ม Imaging/ });
  // 300 วิ: รอบที่ต้องลองแบบฟอร์มรังสีใหม่ / โหลดหน้าใหม่ (ด้านล่าง) กินเวลาเกิน 2 นาทีได้
  let signed = graphqlMutation(page, 'SignOPDOrders', 300_000);
  signed.catch(() => undefined); // พังก่อนถึงบรรทัดที่รอ จะได้ไม่มี unhandled rejection
  let idle = 0; // จำนวนรอบติดกันที่กดส่งแล้วไม่เกิดอะไร
  // รายการรังสีที่มีแบบฟอร์ม: กดส่งครั้งแรกเด้งแบบฟอร์ม (ไม่บังคับกรอกช่องใด) → บันทึก → กดส่งอีกครั้ง
  // กดส่งทันทีหลังเพิ่มรายการ บางครั้งค้างที่ "กำลังตรวจสอบแบบฟอร์ม Imaging" ไม่เด้งอะไร (dev-x 3 ต.ค. 2026) → กดซ้ำ
  // กดส่งแล้วอาจเด้งหน้าต่างเตือน ("Drug Alert" / "Lab Alert" เช่นรายการซ้ำ) ที่ต้องระบุเหตุผลทุกแถวก่อนกด "ยืนยันการสั่งออเดอร์"
  const drugAlert = orderAlert(page);
  const remaining = page.getByRole('dialog', { name: 'พบยาที่ผู้ป่วยยังใช้ไม่หมด' });
  const shown = (dialog: Locator, name: string) => dialog.waitFor({ state: 'visible', timeout: 10_000 }).then(() => name, () => 'nothing');
  let outcome = 'nothing';
  await submit.click();
  for (let round = 0; round < 14 && outcome !== 'signed'; round++) {
    outcome = await Promise.race([shown(imagingForm, 'form'), shown(drugAlert, 'alert'), shown(remaining, 'remaining'), signed.then(() => 'signed', () => 'nothing')]);
    idle = outcome === 'nothing' ? idle + 1 : 0;
    if (outcome === 'form') {
      if (!(await saveImagingForm(page, imagingForm))) {
        // ค้าง: ปิดหน้าต่าง แล้วกดส่งคำสั่งใหม่ → ระบบเด้งแบบฟอร์มของรายการที่ยังไม่บันทึกให้อีกครั้ง
        await closeImagingForm(page, imagingForm);
      }
      // หน้าต่างถัดไป (แบบฟอร์มของรายการอื่น / Drug Alert) อาจเด้งมาบังปุ่มก่อนกดทัน → กดไม่ได้ก็วนไปดูหน้าต่างต่อ
      await pressSubmit(5_000);
    } else if (outcome === 'nothing' && idle >= 3) {
      // dev-x 4 พ.ย. 2026: บันทึกแบบฟอร์มรังสีครบแล้ว แต่กดส่งคำสั่งซ้ำหลายรอบก็ไม่ส่ง SignOPDOrders → โหลดหน้าใหม่ (แบบฟอร์มที่บันทึกแล้วอยู่ที่ server) แล้วกดส่งใหม่
      console.log('    กดส่งคำสั่งแล้วเงียบ 3 รอบ → โหลดหน้าใหม่แล้วกดส่งคำสั่งอีกครั้ง');
      idle = 0;
      await page.reload();
      // หน้าเพิ่งโหลดเปิดแผงตั้งต้น (Overview) ตามหลังแล้วทับแท็บ One Day Order → กดเมนูซ้ำจนช่องค้นหาอยู่ต่อ 3 วิ
      await expect(async () => {
        if (!(await search.isVisible())) {
          await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: 'One Day Order' }).click({ force: true, timeout: 10_000 });
        }
        await expect(search).toBeVisible({ timeout: 15_000 });
        await page.waitForTimeout(3_000);
        await expect(search).toBeVisible({ timeout: 1_000 });
      }, 'เปิด One Day Order หลังโหลดหน้าใหม่').toPass({ timeout: 150_000 });
      await page.mouse.move(600, 600);
      await expect(submit).toBeVisible({ timeout: 45_000 });
      await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
      await pressSubmit(10_000);
    } else if (outcome === 'alert') {
      await confirmOrderAlert(page);
    } else if (outcome === 'remaining' && (await remaining.isVisible())) {
      // ผู้ป่วยที่เคยได้ยาตัวเดียวกันและยังใช้ไม่หมด (SBH Prod 19 ต.ค. 2026 — ไม่กดแล้ว SignOPDOrders ตอบ "medication remaining sign review is required")
      console.log(`    ${(await remaining.innerText()).replace(/\s+/g, ' ').slice(0, 300)}`);
      // คำสั่งแรกที่ตอบ error มาก่อนหน้าต่างนี้ → รอคำสั่งใหม่ที่ส่งหลังกดยืนยัน
      await signed.catch(() => undefined);
      signed = graphqlMutation(page, 'SignOPDOrders', 120_000);
      signed.catch(() => undefined);
      await remaining.getByRole('button', { name: 'ยืนยันสั่งต่อ' }).click();
      await expect(remaining).toBeHidden();
    } else if (outcome === 'nothing') {
      await pressSubmit(5_000);
    } else if (outcome === 'signed') {
      // ยาที่ผู้ป่วยยังใช้ไม่หมด: คำสั่งแรกตอบ error "medication remaining sign review is required" แล้วหน้าเว็บเด้งหน้าต่างให้ยืนยัน → กด "ยืนยันสั่งต่อ" = ส่งคำสั่งใหม่
      const first = (await (await signed).text()).includes('medication remaining sign review is required');
      if (first) {
        await expect(remaining).toBeVisible({ timeout: 20_000 });
        console.log(`    ${(await remaining.innerText()).replace(/\s+/g, ' ').slice(0, 300)}`);
        signed = graphqlMutation(page, 'SignOPDOrders', 120_000);
        signed.catch(() => undefined);
        await remaining.getByRole('button', { name: 'ยืนยันสั่งต่อ' }).click();
        await expect(remaining).toBeHidden({ timeout: 20_000 });
        outcome = 'remaining-confirmed';
      }
    }
  }
  expect(outcome, 'กดส่งคำสั่งแล้วต้องส่งคำสั่งสำเร็จ').toBe('signed');
  const res = await signed;
  await expectOk(res, 'ส่งคำสั่ง');
  const body = (await res.json()) as { data?: { signOPDOrders?: { accepted?: boolean } }; errors?: { message: string }[] };
  expect(body.data?.signOPDOrders?.accepted, `ส่งคำสั่งไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body)}`).toBe(true);
  // สถานะหน้ารายการหลังส่ง: dev-x "ส่งแล้ว" · SBH Prod "กำลังดำเนินการ"
  // .first(): รอบที่แถวขึ้นช้าแล้วถูกเพิ่มซ้ำ จะมี 2 แถวรหัสเดียวกัน
  for (const code of codes) await expect(sentRow(code).first()).toBeVisible({ timeout: 60_000 }); // SBH Prod: สถานะแถวเปลี่ยนช้ากว่า 20 วินาทีได้ (7 ต.ค. 2026)
}

/** งานพยาบาลของ Encounter (หน้า "รายการงานพยาบาล" ใช้ข้อมูลชุดนี้) */
export async function fetchNurseTasks(page: Page, authorization: string, en: string): Promise<NurseTask[]> {
  const res = await page.request.get(`/cortex-api/er/nurse-tasks?en=${en}`, { headers: { authorization } });
  await expectOk(res, `อ่านงานพยาบาลของ ${en}`);
  return ((await res.json()) as { data: NurseTask[] }).data;
}

/**
 * กดรับงานพยาบาล 1 งานของผู้ป่วยในหน้า "รายการงานพยาบาล" → งานนั้นเปลี่ยนจาก "รอรับงาน" เป็น "กำลังทำ"
 * ตอนนี้ไม่มีรายไหนเรียกใช้ — ผู้ใช้ให้ราย A ไม่กดรับงาน (3 ต.ค. 2026) · เก็บไว้เผื่อปรับกลับ
 * (SBH Prod 3 ต.ค. 2026: เลือกผู้ป่วยจากรายชื่อฝั่งซ้าย → ปุ่ม `รับงาน` ท้ายแถว → `POST …/nurse-tasks/<id>/accept` → `{status:"RUNNING"}` ไม่มี dialog / toast)
 */
export async function acceptNurseTask(page: Page, visit: ErVisit) {
  const main = page.getByRole('main');
  await page.goto('/cortex/er/nurse-task-list');
  await main.getByRole('button', { name: new RegExp(`HN ${visit.hn} `) }).click({ timeout: 60_000 });
  await expect(main.getByText(`HN ${visit.hn}`, { exact: true })).toBeVisible();
  const accepted = waitForApi(page, 'POST', /^\/cortex-api\/er\/nurse-tasks\/[^/]+\/accept$/);
  await main.getByRole('button', { name: 'รับงาน', exact: true }).first().click();
  const res = await accepted;
  await expectOk(res, 'รับงานพยาบาล');
  expect(((await res.json()) as { status?: string }).status, 'รับงานแล้วสถานะต้องเป็น RUNNING (กำลังทำ)').toBe('RUNNING');
}

/**
 * บันทึกประวัติแพ้ยาตัวอย่าง (paracetamol · อาการคัน · Mild · ผู้ป่วยให้ประวัติเอง) จากเมนูขวา "บันทึกการแพ้" — ไม่ต้องมี Visit
 * บันทึกแล้วแถบหัวผู้ป่วยต้องขึ้นชื่อยาที่ช่อง "แพ้:" · `drugSearch` = คำค้นชื่อยา (ตั้งต้น paracetamol)
 */
export async function recordDrugAllergy(page: Page, drugSearch = 'paracetamol'): Promise<string> {
  const drugPattern = new RegExp(drugSearch, 'i');
  const main = page.getByRole('main');
  const panel = main.getByRole('tabpanel', { name: 'แพ้ยา' });
  await openCareMenu(page, 'บันทึกการแพ้', panel.getByRole('heading', { name: 'การแพ้ยา' }));

  const drug = panel.getByRole('combobox', { name: '* ชื่อยา' });
  await drug.click();
  await drug.fill(drugSearch);
  await expect(openOptions(page).filter({ hasText: drugPattern }).first()).toBeVisible();
  // ตัวเลือกยาผสม (เช่น paracetamol + tramadol) จะบันทึกแพ้ทุกตัวยา → เลือกยาเดี่ยว
  const drugName = await pickOption(page, new RegExp(`^${drugSearch} \\(`, 'i'));
  await panel.getByRole('combobox', { name: '* ประเภทของการแพ้ยา' }).click();
  await pickOption(page, /^อาการคัน$/);
  await panel.getByRole('textbox', { name: '* สรุปอาการแพ้' }).fill('ผื่นคันหลังกินยา (Mock Data UAT)');
  // SBH Prod (3 พ.ย. 2026 · v2.8.1): ผลการประเมินคำนวณจาก Naranjo — ช่องแสดง "Unconfirmed" และ disabled (ไม่มีข้อความ "เลือกผลการประเมิน") → ข้าม
  const assessment = panel.locator('.ant-select').filter({ hasText: 'เลือกผลการประเมิน' }).getByRole('combobox');
  if (await assessment.isVisible().catch(() => false)) {
    await assessment.click();
    await pickOption(page, /^Confirmed$/);
  }
  await panel.getByRole('combobox', { name: '* Severity' }).click();
  await pickOption(page, /^Mild$/);
  await panel.getByRole('combobox', { name: '* การแจ้งข้อมูลการแพ้ยาคนไข้' }).click();
  await pickOption(page, /^ผป\.ให้ประวัติเอง$/);

  const created = graphqlMutation(page, 'CreateMedicationAllergy');
  await panel.getByRole('button', { name: 'save บันทึก' }).click();
  const res = await created;
  await expectOk(res, 'บันทึกประวัติแพ้ยา');
  const body = (await res.json()) as { data?: { createMedicationAllergy?: { compositionUid?: string } }; errors?: { message: string }[] };
  expect(body.data?.createMedicationAllergy?.compositionUid, `บันทึกแพ้ยาไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBeTruthy();
  await expect(main.locator('div').filter({ hasText: /^แพ้(ยา)?:/ }).last(), 'แถบหัวผู้ป่วยต้องแสดงยาที่แพ้').toContainText(drugPattern);
  return drugName;
}

/** ตารางสิทธิในแผงเปิด Visit (หัวตารางมี "ลูกหนี้") */
export function coverageTable(page: Page): Locator {
  return page.getByRole('main').getByRole('table').filter({ hasText: 'ลูกหนี้' });
}

/**
 * แผงเปิด Visit: เพิ่มสิทธิจากช่อง "สิทธิการรักษา" แล้วลากขึ้นเป็นลำดับ 1 → คืนแถวของสิทธินั้น
 * แถวเงินสดที่ระบบใส่มาลบไม่ได้ (SBH Prod H02 · dev-x H01 — ตรวจ 19–20 ต.ค. 2026) · ลากด้วยปุ่ม `holder`
 */
export async function addCoverageFirst(page: Page, coverage: string): Promise<Locator> {
  const main = page.getByRole('main');
  const box = main.getByText('สิทธิการรักษา', { exact: true }).locator('xpath=following::input[@role="combobox"][1]');
  await box.click();
  await box.fill(coverage.split(' - ')[1] ?? coverage);
  await openOptions(page).filter({ hasText: new RegExp(`^${coverage}$`) }).first().click();
  const rows = coverageTable(page).getByRole('row').filter({ has: page.getByRole('button', { name: 'holder' }) });
  const added = rows.filter({ hasText: coverage });
  await expect(added).toBeVisible();
  if (!(await rows.first().innerText()).includes(coverage)) {
    const a = (await added.getByRole('button', { name: 'holder' }).boundingBox())!;
    const b = (await rows.first().getByRole('button', { name: 'holder' }).boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + ((b.y - a.y - 8) * i) / 10);
    await page.mouse.up();
  }
  await expect(rows.first(), `สิทธิ ${coverage} ต้องเป็นลำดับ 1`).toContainText(coverage);
  return rows.first();
}

/**
 * เปิด Visit OPD แบบ Walk-in ที่แผนกอายุรกรรม จากเมนูขวา "จัดการ Visit" โดยระบุแพทย์ตาม `SETTINGS.opdDoctor`
 * (สิทธิใช้ค่าที่ฟอร์มใส่มาให้) → คืน VN / EN / ชื่อคลินิก / ชื่อแพทย์ · Visit ที่ได้สถานะ "รอเช็คอิน" — เช็คอินต่อด้วย `checkInOpdVisit()`
 * SBH Prod: คลินิกอายุรกรรมได้แถวประเภท "คำขอ Walk-in" (ไม่มีช่องแพทย์) → คืน `doctor: ''` ให้ไปลงตารางแพทย์ต่อด้วย `scheduleWalkInRequest()`
 */
export async function openOpdVisit(page: Page, opts: { anyDoctor?: boolean; clinic?: { search: string; prefer: RegExp } } = {}): Promise<{ vn: string; en: string; clinic: string; doctor: string }> {
  const main = page.getByRole('main');
  // เปิดจากปุ่ม "Visit ใหม่" ของเวชระเบียนมาแล้ว (แผงจัดการ Visit เปิดอยู่) → ไม่ต้องกดเมนูซ้ำ
  const panel = main.getByText(/^รายการเข้ารับบริการ/);
  if (!(await panel.isVisible())) await openCareMenu(page, 'จัดการ Visit', panel);

  // คลินิกตั้งต้น = อายุรกรรม (MED) · การ์ดที่กำหนดคลินิกเอง ส่ง `clinic` (เช่น SBH-2233: SBH - ห้องตรวจสระบุรี)
  const target = opts.clinic ?? OPD_CLINIC;
  const clinic = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
  await clinic.fill(target.search);
  await expect(openOptions(page).filter({ hasText: target.search }).first()).toBeVisible();
  const clinicName = await pickOption(page, target.prefer);

  // แพทย์: ตัวเลือกมีเฉพาะแพทย์ที่มีตารางออกตรวจของคลินิกนั้น — ไม่เจอชื่อที่ต้องการให้พังพร้อมรายชื่อที่มี (ไม่เลือกคนอื่นแทน)
  const row = main.getByRole('row').filter({ hasText: 'Walk-in' }).first();
  await expect(row).toBeVisible();
  let doctorName = '';
  if (!(await row.getByText('คำขอ Walk-in').count()) && opts.anyDoctor) {
    // การ์ดที่ไม่ขึ้นกับแพทย์ (SBH-1566): ใช้แพทย์ที่ระบบเลือกให้ในแถว — แพทย์ใน SETTINGS อาจตารางเต็ม "(Full)" ช่วงบ่าย (dev-x 20 ต.ค. 2026)
    doctorName = (await row.locator('.ant-select').first().innerText()).trim();
  } else if (!(await row.getByText('คำขอ Walk-in').count())) {
    await row.locator('.ant-select').first().click();
    await expect(openOptions(page).first()).toBeVisible();
    const available = await openOptions(page).allTextContents();
    await row.getByRole('combobox').first().fill(SETTINGS.opdDoctor.search);
    const doctorOption = openOptions(page).filter({ hasText: SETTINGS.opdDoctor.name }).first();
    await expect(doctorOption, `คลินิก ${clinicName} ไม่มีแพทย์ ${SETTINGS.opdDoctor.name} ให้เลือก — ที่มี: ${available.join(' · ')}`).toBeVisible();
    doctorName = (await doctorOption.textContent())?.trim() ?? '';
    await doctorOption.click();
    await expect(row).toContainText(doctorName);
  }

  const created = graphqlMutation(page, 'CreateVisit');
  await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
  const res = await created;
  await expectOk(res, 'เปิด Visit OPD');
  const body = (await res.json()) as {
    data?: { createVisit?: { visit?: { vn: string; encounters: { en: string; latestStatusCode: string }[] } } };
    errors?: { message: string }[];
  };
  const visit = body.data?.createVisit?.visit;
  if (!visit?.encounters?.length) throw new Error(`เปิด Visit OPD ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  await test.info().attach('CreateVisit (OPD)', { body: JSON.stringify(body.data, null, 2), contentType: 'application/json' });
  await expect(main.getByRole('row').filter({ hasText: 'Walk-in' }).first()).toBeVisible();
  return { vn: visit.vn, en: visit.encounters[0].en, clinic: clinicName, doctor: doctorName };
}

/**
 * ลงตารางแพทย์ให้ "คำขอ Walk-in" (SBH Prod): โมดูลผู้ป่วยนอก → เลือกหน่วยบริการ + ช่องบริการ → แท็บ "คำขอ Walk-in"
 * → ปุ่ม `ลงตาราง` ในแถวของผู้ป่วย → dialog "ลงตารางแพทย์": เลือกแพทย์ตาม `SETTINGS.opdDoctor` + ช่วงเวลา → บันทึก → คืนชื่อแพทย์ + ช่วงเวลา
 */
export async function scheduleWalkInRequest(page: Page, hn: string): Promise<{ doctor: string; slot: string }> {
  const main = page.getByRole('main');
  // หน่วยบริการที่เลือกเก็บในเบราว์เซอร์ (localStorage) — เบราว์เซอร์ของเทสเริ่มใหม่ทุกครั้งจึงต้องเลือกเสมอ
  await page.goto('/cortex/opd/select-service-unit');
  await main.getByRole('combobox').first().fill(OPD_UNIT.name);
  await openOptions(page).filter({ hasText: new RegExp(`^${OPD_UNIT.name}$`) }).first().click(); // dev-x 9 ธ.ค. 2026: "แผนกอายุรกรรม" ซ้ำ 2 ตัว
  await main.getByRole('combobox').nth(1).click();
  await openOptions(page).filter({ hasText: new RegExp(`^${OPD_UNIT.counter}$`) }).first().click();
  await page.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/\/opd\/patient-list/);

  // กดแท็บก่อนรายการโหลดเสร็จ แท็บไม่เปลี่ยน หรือเปลี่ยนแล้วเด้งกลับแท็บตั้งต้น (เช็คอิน) → กดซ้ำจนเห็นปุ่ม "ลงตาราง" ของผู้ป่วย
  const schedule = main.getByRole('row').filter({ hasText: `HN ${hn}` }).getByRole('button', { name: 'ลงตาราง' });
  // SBH Prod ช่วงที่ช้า รายการขึ้นหลังตัวนับบนแท็บหลายวินาที (5 ต.ค. 2026: แท็บนับ 1 แต่ตารางยัง "ไม่มีข้อมูล") — กดถี่ไปรายการจะโหลดใหม่ไม่จบ → รอรอบละ 20 วินาที
  // รอบเดียวกับที่เพิ่งเปิด Visit OPD ตารางว่างค้างอยู่อย่างนั้น (5–6 ต.ค. 2026) เปิดเบราว์เซอร์ใหม่แล้วเห็น → รอบที่ 2 เป็นต้นไปโหลดหน้าใหม่ก่อน
  let rounds = 0;
  await expect(async () => {
    if (rounds++) {
      await page.reload();
      // SBH Dev 23 ธ.ค. 2026: ตัวกรองคลินิกที่จำไว้ของบัญชีไม่มีคลินิกที่เปิด Visit → ตารางว่าง · รอบที่ 2 เป็นต้นไปกด "ล้าง" ตัวกรองก่อนค้น
      await main.getByRole('button', { name: /ล้าง/ }).click({ timeout: 15_000 }).catch(() => undefined);
    }
    // SBH Prod 14 ต.ค. 2026: ชื่อแท็บแสดงเป็นคีย์ "walk-in-request" (คำแปลไม่โหลด) + คำขอวันนั้น 50 รายการแบ่งหน้า → ค้นด้วย HN ก่อน
    await main.getByRole('tab', { name: /คำขอ Walk-in|walk-in-request/ }).click();
    const search = main.getByPlaceholder('ค้นหา HN');
    if (await search.count()) {
      await search.fill(hn);
      await search.press('Enter');
    }
    await expect(schedule).toBeVisible({ timeout: 20_000 });
  }, `ต้องเห็นคำขอ Walk-in ของ HN ${hn} ในแท็บ "คำขอ Walk-in"`).toPass({ timeout: 150_000 });
  await schedule.click();

  const dialog = page.getByRole('dialog', { name: 'ลงตารางแพทย์' });
  await expect(dialog.getByText(`HN ${hn}`, { exact: true })).toBeVisible();
  const doctorBox = dialog.getByRole('combobox', { name: '*แพทย์ :' });
  await doctorBox.click();
  await expect(openOptions(page).first()).toBeVisible();
  const available = await openOptions(page).allTextContents();
  // รายชื่อเป็น virtual list เรียงตามชื่อ — วันที่มีแพทย์ออกตรวจหลายคน ชื่อท้ายๆ ยังไม่ถูกวาด (SBH Prod จันทร์ 5 ต.ค. 2026) → พิมพ์ค้นก่อนเลือก
  await doctorBox.fill(SETTINGS.opdDoctor.search);
  const doctorOption = openOptions(page).filter({ hasText: SETTINGS.opdDoctor.name }).first();
  await expect(doctorOption, `ค้น "${SETTINGS.opdDoctor.search}" แล้วไม่มีแพทย์ ${SETTINGS.opdDoctor.name} ให้เลือก — รายชื่อช่วงแรก: ${available.join(' · ')}`).toBeVisible();
  const doctor = (await doctorOption.textContent())?.trim() ?? '';
  await doctorOption.click();

  // ช่วงเวลา: เลือกช่วงที่ครอบเวลาปัจจุบัน ถ้าไม่มีใช้ช่วงแรก
  const radios = dialog.getByRole('radio');
  await expect(radios.first(), `แพทย์ ${doctor} ไม่มีตารางตรวจวันนี้`).toBeVisible();
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const pad = (n: number) => String(n).padStart(2, '0');
  // ช่วงที่เต็มแล้ว ("มีนัดอยู่ 10/10 คน") เลือกไม่ได้ (SBH Prod 14 ต.ค. 2026: ดร. วิชัย เต็ม 07:00–17:00) → ไล่จากชั่วโมงปัจจุบันหาช่วงแรกที่ยังว่าง
  let slot = '';
  for (let h = hour; h < 24 && !slot; h++) {
    const label = `${pad(h)}:00 - ${pad(h + 1)}:00`;
    const radio = dialog.getByRole('radio', { name: new RegExp(`^${label}`) }).first();
    if ((await radio.count()) && (await radio.isEnabled())) {
      await radio.check();
      slot = label;
    }
  }
  if (!slot) {
    const free = dialog.getByRole('radio', { disabled: false });
    await expect(free.first(), `แพทย์ ${doctor} ไม่มีช่วงว่างวันนี้ (เต็มทุกช่วง)`).toBeAttached();
    await free.first().check();
    slot = 'ช่วงว่างแรกของตาราง';
  }
  // ไม่พิมพ์บัตรคิว (ไม่ให้มีหน้าต่างพิมพ์ค้างระหว่างรันสคริปต์)
  await dialog.getByRole('checkbox', { name: 'Print บัตรคิวอัตโนมัติ' }).uncheck();

  const saved = page.waitForResponse((res) => new URL(res.url()).pathname.endsWith('/graphql') && /mutation\s/.test(res.request().postData() ?? ''));
  await dialog.getByRole('button', { name: 'บันทึก' }).click();
  const res = await saved;
  await expectOk(res, 'ลงตารางแพทย์');
  const body = (await res.json()) as { errors?: { message: string }[] };
  const operation = (res.request().postData() ?? '').match(/mutation\s+(\w+)/)?.[1] ?? '?';
  await test.info().attach(`ลงตารางแพทย์ (${operation})`, { body: JSON.stringify(body, null, 2), contentType: 'application/json' });
  console.log(`    ลงตารางแพทย์: ${operation} → ${JSON.stringify(body).slice(0, 400)}`);
  expect(body.errors, `ลงตารางแพทย์ไม่สำเร็จ (${operation}): ${body.errors?.map((e) => e.message).join(' · ')}`).toBeUndefined();
  await expect(dialog).toBeHidden();
  return { doctor, slot };
}

/**
 * เช็คอิน Visit OPD: หน้าผู้ป่วยของ Visit → ช่อง "สถานะ" บนแถบหัว (รอเช็คอิน / เช็คอิน / ยกเลิก) → "เช็คอิน"
 * → ผู้ป่วยย้ายจากแท็บ "รอเช็คอิน" ไปแท็บ "เช็คอิน" ของรายการผู้ป่วยนอก และได้เลขคิวตรวจ (คืนเลขคิว)
 */
export async function checkInOpdVisit(page: Page, visit: ErVisit): Promise<string> {
  await page.goto(`/cortex/next/patients/${visit.hn}?en=${visit.en}&vn=${visit.vn}`);
  // หน้าจอมีช่องสถานะซ่อนอยู่อีกตัว → ใช้ตัวที่มองเห็น
  const status = page.getByRole('main').locator('.ant-select[class*="status-select"]').filter({ visible: true }).first();
  await expect(status).toHaveText(/^(รอเช็คอิน|เช็คอิน)$/, { timeout: 60_000 });
  if ((await status.textContent()) === 'เช็คอิน') return 'เช็คอินอยู่แล้ว';
  // หน้า Visit OPD เปิดแผงตั้งต้น (OPD Note / Order) ตามหลัง → คลิกช่องสถานะช่วงนั้นแล้ว dropdown ไม่เปิด (dev-x 16 ต.ค. 2026) → กดซ้ำจนตัวเลือกขึ้น
  const checkInOption = openOptions(page).filter({ hasText: /^เช็คอิน$/ });
  await expect(async () => {
    await page.keyboard.press('Escape');
    await status.click();
    await expect(checkInOption).toBeVisible({ timeout: 5_000 });
  }, 'เปิดตัวเลือกของช่องสถานะ Visit').toPass({ timeout: 60_000 });
  // SBH Prod 4 ธ.ค. 2026 14:07: เช็คอินคลินิกที่ 2 ตอบช้าเกิน 20 วินาที (ค่าตั้งต้น) → รอ 60 วินาที
  const checkedIn = graphqlMutation(page, 'CheckInEncounterStatus', 60_000);
  await checkInOption.click();
  const res = await checkedIn;
  await expectOk(res, 'เช็คอิน Visit OPD');
  const body = (await res.json()) as { data?: { checkInEncounterStatus?: { accepted?: boolean; queue?: { qDisplay?: string } | null } }; errors?: { message: string }[] };
  expect(body.data?.checkInEncounterStatus?.accepted, `เช็คอินไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`).toBe(true);
  await expect(status).toHaveText('เช็คอิน');
  return body.data?.checkInEncounterStatus?.queue?.qDisplay ?? '-';
}

/**
 * สร้างใบยาที่ห้องยา (SBH Prod 16 ต.ค. 2026): `/cortex/pharmacy/select-location` → ห้องยา + ช่องบริการ → `ส่ง`
 * → แท็บ "Order รอยืนยัน" แถว `HN <HN>` → คลิกชื่อผู้ป่วย (หน้าผู้ป่วย preset=pharmacyCreatePrescription) → ปุ่ม `สร้างใบยา`
 * (ไม่ใช้ "ตัดสต็อกติดลบและสร้างใบยา" — กระทบสต็อกจริง) → `POST /cortex-api/opd/prescriptions` → {prescriptionId}
 */
export async function createPrescription(page: Page, hn: string, room = { name: 'ห้องยาชั้น 1', counter: '1' }): Promise<string> {
  const main = page.getByRole('main');
  await page.goto('/cortex/pharmacy/select-location');
  await main.getByRole('combobox').first().click();
  await openOptions(page).filter({ hasText: room.name }).first().click();
  await main.getByRole('combobox').nth(1).click();
  // dropdown ห้องยายังค้างอยู่ตอนเปิดตัวที่ 2 → เลือกตัวเลือกในรายการล่าสุด
  await openOptions(page).filter({ hasText: new RegExp(`^${room.counter}$`) }).last().click({ force: true });
  await page.getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/\/pharmacy\/opd\/medication-orders/, { timeout: 60_000 });
  const row = main.getByRole('row').filter({ hasText: `HN ${hn}` }).first();
  await expect(row, `ผู้ป่วย HN ${hn} ต้องอยู่แท็บ "Order รอยืนยัน" ของ${room.name}`).toBeVisible({ timeout: 60_000 });
  await row.locator('td').nth(4).click();
  const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
  await expect(create).toBeVisible({ timeout: 60_000 });
  const created = waitForApi(page, 'POST', '/cortex-api/opd/prescriptions', 60_000);
  await create.click();
  const res = await created;
  await expectOk(res, 'สร้างใบยา');
  const body = (await res.json()) as { prescriptionId?: string; warnings?: unknown[] };
  if (!body.prescriptionId) throw new Error(`ไม่ได้เลขใบยา: ${JSON.stringify(body).slice(0, 300)}`);
  return body.prescriptionId;
}
