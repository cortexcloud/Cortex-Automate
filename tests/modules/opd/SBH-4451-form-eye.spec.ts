import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page, Response } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, makeRunner, markEvidence, showCompareTable, hideCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { authFile } from '../../../utils/env';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { addDrugsToCart, dispenseRx, openEmrCpoe, signAllOrders, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { OPD, amountDue, chargeItems, createInvoicesOnly, createPrescriptionAt, payAllInCash } from '../../../mock-data/bizsim-opd';
import { closeRegVisit, createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM, addCoverageFirst } from '../../../mock-data/uat-er';

// SBH-4451 [EYE] [EMR] Form Eye — EXE SBH-5070 · HPY SBH-5071 · UHP SBH-5072 · EDG SBH-5073 · TC-001–035 = SBH-(5073+n) · TC-036–064 = SBH-5128–5156
// รันบน SBH Dev (ผู้ใช้สั่ง 21 ธ.ค. 2026 "Dev แจ้งว่าเอาขึ้นแล้ว" · คลินิก 519 คลินิกจักษุวิทยาทั่วไป ตามที่ Dev แจ้ง) · สร้างผู้ป่วยได้
// หน้าจอจริง (สำรวจ 21 ธ.ค.): VA อยู่ในแม่แบบ "จักษุ · ซักประวัติ" / "จักษุ · OPD Note" (ไม่ใช่ฟอร์มคัดกรอง) · ประวัติ = แท็บ "ประวัติค่าสายตา" ·
//   PE = "Physical examination eye" 12 แถว ปกติ / ไม่ปกติ / ล้าง + ช่องรายละเอียด · เอกสารเครื่องมือตา = หน้า OPD (เมนูซ้าย) ชิปเครื่องมือ + อัปโหลดเอกสาร
// state: .cache/4451/state-sbh-dev.json — pending ก่อนกดลงทะเบียน ไม่รู้ผล = หยุด ไม่สร้างซ้ำ

const DIR = path.resolve('.cache/4451');
const FILES = path.join(DIR, 'files');
fs.mkdirSync(DIR, { recursive: true });
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
type Visit = { vn: string; en: string };
type Stored = { name?: string; pending?: boolean; hn?: string; visits?: Visit[]; flags?: Record<string, boolean | string> };
const allState = (): Record<string, Stored> => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
export const readState = (k: string): Stored => allState()[k] ?? {};
export const saveState = (k: string, v: Stored) => fs.writeFileSync(STATE, JSON.stringify({ ...allState(), [k]: { ...readState(k), ...v } }, null, 2));
const setFlag = (k: string, f: string, v: boolean | string = true) => saveState(k, { flags: { ...(readState(k).flags ?? {}), [f]: v } });
const STOP = process.env.SBH4451_STOP ?? '';
export const EYE_CLINIC = { search: '00701', name: 'คลินิกจักษุวิทยาทั่วไป' };

// ---------- ค่า VA ของผู้ป่วย ก. (V2 = ค่าตั้งต้นของ TC เทียบครั้งก่อน) ----------
type Va = { value: string; letter?: string };
export type VaSet = Partial<Record<'OD sc' | 'OS sc' | 'OD pinhole' | 'OS pinhole' | 'OD glasses' | 'OS glasses', Va>>;
export const VA: Record<'V1' | 'V2' | 'V3', VaSet> = {
  V1: { 'OD sc': { value: '20/50' }, 'OS sc': { value: '20/25' }, 'OD pinhole': { value: '20/50' }, 'OS pinhole': { value: '20/63' } },
  // V2: TC-015 / 056 (sc OD 20/40) · 016 (sc OS 20/20) · 031 (pinhole OD 20/40 -2) · 057 (pinhole OS 20/50) · glasses OS 20/40 ใช้แทน 056 (แถว sc OD ใช้กับ 015 แล้ว) · glasses OD ว่างทุก Visit (032)
  V2: { 'OD sc': { value: '20/40' }, 'OS sc': { value: '20/20' }, 'OD pinhole': { value: '20/40', letter: '-2' }, 'OS pinhole': { value: '20/50' }, 'OS glasses': { value: '20/40' } },
  V3: { 'OD sc': { value: '20/20' }, 'OS sc': { value: '20/40' }, 'OD pinhole': { value: '20/50', letter: '-1' }, 'OS pinhole': { value: '20/40' }, 'OS glasses': { value: '20/50' } },
};

const mainOf = (page: Page) => page.getByRole('main');
/** EMR ของ Visit (preset opdV2) */
export async function gotoEmr(page: Page, hn: string, v: Visit) {
  await page.goto(`/cortex/next/patients/${hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(mainOf(page).getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 180_000 });
  await page.waitForTimeout(6_000);
}

/** หน้าต่างบัญชีอื่น (Doctor / Nurse) ของ SBH Dev + อัดวิดีโอ */
export async function openRole(browser: Browser, role: 'Doctor' | 'Nurse'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const p = await context.newPage();
  await p.goto('/cortex/apps', { timeout: 180_000 });
  await expect(p.getByText('ผู้ป่วยนอก', { exact: true }).first()).toBeVisible({ timeout: 180_000 });
  await trackVideo(p, role);
  return p;
}

/** จดคำสั่งเขียน (ไม่ใช่ GET) ของ cortex-api */
export function trackWrites(page: Page): { m: string; s: number; u: string; body: string }[] {
  const list: { m: string; s: number; u: string; body: string }[] = [];
  page.on('response', async (r: Response) => {
    const m = r.request().method();
    if (m === 'GET' || !/cortex-api|graphql/.test(r.url())) return;
    if (m === 'POST' && /graphql/.test(r.url()) && !/mutation/.test(r.request().postData() ?? '')) return;
    list.push({ m, s: r.status(), u: r.url().replace(/^https?:\/\/[^/]+/, ''), body: (await r.text().catch(() => '')).slice(0, 600) });
  });
  return list;
}

// ---------- แท็บ EMR ----------
export async function openTab(page: Page, name: string | RegExp): Promise<Locator> {
  const tab = page.getByRole('tab', { name }).filter({ visible: true }).first();
  await expect(tab, `EMR ต้องมีแท็บ ${name}`).toBeVisible({ timeout: 120_000 });
  await tab.click();
  await page.waitForTimeout(5_000);
  return tab;
}
/** ส่วนฟอร์ม (การ์ด) ตามชื่อหัว เช่น "Visual acuity test - 1" / "Physical examination eye" */
export function formSection(page: Page, title: string | RegExp): Locator {
  return page.locator('strong').filter({ hasText: title }).filter({ visible: true }).first()
    .locator('xpath=ancestor::*[.//table][1]');
}
/** ตาราง VA / PE อยู่ใน shadow DOM (xpath ancestor มองไม่เห็น) → จับด้วย CSS ที่ทะลุ shadow */
export const vaTable = (page: Page) => page.locator('table').filter({ has: page.getByRole('combobox', { name: 'OD sc value', exact: true }) }).filter({ visible: true }).first();
export const vaTitle = (page: Page) => page.locator('strong').filter({ hasText: /^Visual acuity test/ }).filter({ visible: true }).first();
export const peTable = (page: Page) => page.locator('table').filter({ has: page.locator('th.eye-exam__system') }).filter({ visible: true }).first();
export const histTable = (page: Page) => mainOf(page).getByRole('table').filter({ hasText: 'VA (sc) OD' }).filter({ visible: true }).first();
/** ปุ่ม บันทึก หัวแผงของแท็บที่เปิดอยู่ */
export const tabSaveButton = (page: Page) => mainOf(page).getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first();

/** เลือกค่า VA ลงส่วน Visual acuity test (select ของจริงเป็น native select) */
export async function fillVa(section: Locator, set: VaSet) {
  for (const [k, v] of Object.entries(set) as [keyof VaSet, Va][]) {
    await section.getByRole('combobox', { name: `${k} value`, exact: true }).selectOption(v.value);
    const letter = section.getByRole('combobox', { name: `${k} letter`, exact: true });
    if (await letter.isEnabled()) await letter.selectOption(v.letter ?? '-');
    else if (v.letter) throw new Error(`ช่อง ± ของ ${k} ถูกปิด (ค่า ${v.value}) เลือก ${v.letter} ไม่ได้`);
  }
}
/** ค่า logMAR ที่แสดงในช่อง (cell) ของแถว/ตา */
export async function vaCellText(section: Locator, key: keyof VaSet): Promise<string> {
  const box = section.getByRole('combobox', { name: `${key} value`, exact: true });
  return (await box.locator('xpath=ancestor::*[self::td or @role="cell"][1]').innerText()).replace(/\s+/g, ' ').trim();
}

// ---------- เอกสารเครื่องมือตา (หน้า OPD เมนูซ้าย) ----------
/** เมนูซ้ายกางค้างหลังกดเมนู OPD → คลิกพื้นที่ว่างของเนื้อหาให้หุบ */
export async function closeSideMenu(page: Page) {
  const pinned = page.getByRole('menuitem', { name: 'ประวัติ Custom Form' }).filter({ visible: true }).first();
  for (let i = 0; i < 3 && (await pinned.isVisible().catch(() => false)); i++) {
    await page.mouse.click(640, 330);
    await page.waitForTimeout(1_000);
  }
  await page.mouse.move(960, 600);
  await page.waitForTimeout(500);
}
export async function openOpdSummary(page: Page): Promise<Locator> {
  const item = page.getByRole('menuitem', { name: 'file-text OPD' }).first();
  await item.click();
  const up = page.getByRole('button', { name: /อัปโหลดเอกสาร/ }).filter({ visible: true }).first();
  await expect(up, 'หน้า OPD ต้องมีปุ่ม อัปโหลดเอกสาร (เอกสารเครื่องมือตา)').toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(3_000);
  await closeSideMenu(page);
  return up;
}
export const uploadModal = (page: Page) => page.locator('.ant-modal').filter({ hasText: 'อัปโหลดเอกสารจากเครื่องมือตรวจตา' }).filter({ visible: true }).first();
export async function uploadDoc(page: Page, o: { device: string; eye?: string; files: string[]; note?: string; snap?: string }) {
  const up = page.getByRole('button', { name: /อัปโหลดเอกสาร/ }).filter({ visible: true }).first();
  await up.click();
  const m = uploadModal(page);
  await expect(m).toBeVisible({ timeout: 20_000 });
  const sel = m.locator('.ant-form-item').filter({ hasText: 'เครื่องมือ' }).locator('.ant-select').first();
  await sel.click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: o.device }).first().click();
  if (o.eye) {
    await m.locator('.ant-form-item').filter({ hasText: /^\*?\s*ตา/ }).locator('.ant-select').first().click();
    await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: o.eye }).first().click();
  }
  const date = m.locator('.ant-form-item').filter({ hasText: 'วันเวลาที่วัด' }).locator('input').first();
  await date.click();
  const now = page.locator('.ant-picker-dropdown:visible').getByText(/ตอนนี้|Now|วันนี้|Today/).first();
  if (await now.count()) await now.click();
  const okBtn = page.locator('.ant-picker-dropdown:visible').getByRole('button', { name: /ตกลง|OK/ }).first();
  if (await okBtn.isVisible().catch(() => false)) await okBtn.click({ timeout: 5_000 }).catch(() => {});
  if (o.note) await m.locator('textarea').first().fill(o.note);
  await m.locator('input[type=file]').setInputFiles(o.files.map((f) => path.join(FILES, f)));
  await page.waitForTimeout(1_500);
  if (o.snap) {
    await markEvidence(filled(sel, o.device), clicked(m.getByRole('button', { name: 'อัปโหลด', exact: true }), 'อัปโหลด'));
    await snapEvidence(page, o.snap);
    await clearEvidenceMarks(page);
  }
  const done = page.waitForResponse((r) => r.request().method() !== 'GET' && /document|upload|file|attachment/i.test(r.url()), { timeout: 60_000 }).catch(() => null);
  await m.getByRole('button', { name: 'อัปโหลด', exact: true }).click();
  const r = await done;
  if (r && r.status() >= 400) {
    const body = (await r.text().catch(() => '')).slice(0, 500);
    await page.waitForTimeout(3_000);
    await snapEvidence(page, `อัปโหลดไม่สำเร็จ ${r.status()}`);
    throw new Error(`อัปโหลด ${o.files.join(', ')} ได้ ${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} · ${body}`);
  }
  await expect(m).toBeHidden({ timeout: 60_000 });
  await page.waitForTimeout(2_500);
  return r ? `${r.request().method()} ${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '').split('?')[0]}` : 'ไม่เห็นคำสั่งอัปโหลด';
}

// ---------- เตรียมผู้ป่วย ----------
async function prepPatient(page: Page, key: string, visitNo = 1, clinic = EYE_CLINIC): Promise<{ hn: string; v: Visit }> {
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  let s = readState(key);
  if (!s.hn) {
    if (s.pending) throw new Error(`"${s.name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
    const person = { ...newTestPatient(`SBH4451${key}`), birthDate: '15/01/1975' };
    saveState(key, { name: `${person.firstName} ${person.familyName}`, pending: true });
    const { hn } = await registerRegPatient(page, authorization(), `SBH4451${key}`, { person, contact: true });
    saveState(key, { hn, pending: false, visits: [] });
    console.log(`  ${key}: ลงทะเบียน HN ${hn}`);
    s = readState(key);
  }
  const hn = s.hn!;
  const visits = s.visits ?? [];
  if (visits.length < visitNo && visitNo > 1 && !s.flags?.[`v${visitNo - 1}Closed`]) {
    const prev = visits[visitNo - 2];
    const msg = await closeRegVisit(page, hn, prev.vn);
    setFlag(key, `v${visitNo - 1}Closed`);
    console.log(`  ${key}: ${msg}`);
  }
  if (visits.length < visitNo) {
    await openVisitPanel(page, hn);
    await pickClinic(page, clinic.search, clinic.name);
    await addCoverageFirst(page, OPD.coverage);
    await page.waitForTimeout(2_000);
    const person = { firstName: 'AUTO', familyName: s.name!.replace(/^AUTO /, ''), citizenId: '', gender: 'ชาย' as const, birthDate: '15/01/1975' };
    const created = await createVisit(page, print, { label: `SBH-4451 ${key}${visitNo}`, patient: person, hn, detail: `Walk-in ${clinic.name} Visit ${visitNo}` });
    saveState(key, { visits: [...visits, { vn: created.vn, en: created.ens[0] }] });
    console.log(`  ${key}: Visit ${visitNo} VN ${created.vn} · EN ${created.ens[0]} · ${created.status}`);
  }
  const v = readState(key).visits![visitNo - 1];
  return { hn, v };
}

// ---------- แท็บ ประวัติค่าสายตา ----------
export const HIST_ROWS = ['VA (sc) OD', 'VA (sc) OS', 'VA with pinhole OD', 'VA with pinhole OS', 'VA with glasses OD', 'VA with glasses OS'] as const;
export const histRow = (page: Page, label: string) => mainOf(page).getByRole('row').filter({ hasText: label }).filter({ visible: true }).first();
export async function openVaHistory(page: Page, refresh = false): Promise<Locator> {
  await openTab(page, 'ประวัติค่าสายตา');
  if (refresh) {
    const b = mainOf(page).getByRole('button', { name: /รีเฟรช/ }).filter({ visible: true }).first();
    await markEvidence(clicked(b, 'รีเฟรช'));
    await b.click();
    await page.waitForTimeout(4_000);
  }
  const t = mainOf(page).getByText('ประวัติค่าสายตา (VA)').filter({ visible: true }).first();
  await expect(t).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  return t.locator('xpath=following::table[1]');
}
const txt = async (l: Locator) => (await l.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
/** ส่วนท้ายของแถว (คอลัมน์เทียบครั้งก่อน) */
export async function histCompare(page: Page, label: string): Promise<{ text: string; last: Locator }> {
  const row = histRow(page, label);
  const last = row.getByRole('cell').last();
  return { text: await txt(last), last };
}

/** ยาที่มีผลข้างเคียงต่อการมองเห็น ต่อผู้ป่วย */
const EYE_DRUGS: Record<string, string[]> = { B: ['MED0001028'], C: ['MED0000185'], D: ['MED0001028', 'MED0000185'] };

test.describe('SBH-4451 Form Eye (SBH Dev)', () => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');

  test('PREP: ผู้ป่วย + Visit คลินิกจักษุ 519', { tag: ['@SBH-4451-PREP'] }, async ({ page }) => {
    test.setTimeout(30 * 60_000);
    const key = process.env.SBH4451_KEY ?? 'A';
    const visitNo = Number(process.env.SBH4451_VISIT ?? '1');
    const { hn, v } = await prepPatient(page, key, visitNo);
    console.log(`  ${key}: HN ${hn} · ${v.vn} · ${v.en}`);
  });

  /** ผู้ป่วย ก. V1 / V2: พยาบาลกรอก VA ในแม่แบบ จักษุ · ซักประวัติ + อัปโหลดเอกสาร (ก่อนปิด Visit ตอน PREP Visit ถัดไป) */
  test('PREP-A-DATA: VA + เอกสารของ V1 / V2 (Nurse)', { tag: ['@SBH-4451-PREP-DATA'] }, async ({ browser }) => {
    test.setTimeout(30 * 60_000);
    const visitNo = Number(process.env.SBH4451_VISIT ?? '1') as 1 | 2;
    const s = readState('A');
    const v = s.visits?.[visitNo - 1];
    if (!s.hn || !v) throw new Error(`ยังไม่มีผู้ป่วย A Visit ${visitNo} — รัน PREP ก่อน`);
    const nurse = await openRole(browser, 'Nurse');
    const writes = trackWrites(nurse);
    await gotoEmr(nurse, s.hn, v);
    if (!s.flags?.[`v${visitNo}Va`]) {
      await openTab(nurse, /จักษุ · ซักประวัติ/);
      const sec = formSection(nurse, /^Visual acuity test/);
      await sec.scrollIntoViewIfNeeded();
      await fillVa(sec, VA[`V${visitNo}`]);
      await nurse.waitForTimeout(1_500);
      await snapEvidence(nurse, `ก่อนกด — VA V${visitNo}`);
      if (STOP === 'presave') throw new Error('หยุดก่อนกดบันทึก');
      const from = writes.length;
      await tabSaveButton(nurse).click();
      await nurse.waitForTimeout(8_000);
      const after = writes.slice(from);
      fs.writeFileSync(path.join(DIR, `A-v${visitNo}-va-writes.json`), JSON.stringify(after, null, 1));
      await snapEvidence(nurse, `หลังกด — บันทึก VA V${visitNo}`);
      expect(after.filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.u} ${w.body}`), 'บันทึก VA ต้องไม่ error').toEqual([]);
      expect(after.length, 'ต้องมีคำสั่งบันทึก').toBeGreaterThan(0);
      setFlag('A', `v${visitNo}Va`);
    }
    await openOpdSummary(nurse);
    if (process.env.SBH4451_TRYALL) {
      const m = uploadModal(nurse);
      await nurse.getByRole('button', { name: /อัปโหลดเอกสาร/ }).filter({ visible: true }).first().click();
      await m.locator('.ant-form-item').filter({ hasText: 'เครื่องมือ' }).locator('.ant-select').first().click();
      const devices = (await nurse.locator('.ant-select-dropdown:visible .ant-select-item-option').allInnerTexts()).map((t) => t.trim()).filter((t) => t && t !== 'System');
      await nurse.keyboard.press('Escape');
      await m.getByRole('button', { name: 'ยกเลิก' }).click();
      const out: string[] = [`devices: ${devices.join(' | ')}`];
      for (const d of devices) {
        const res = await uploadDoc(nurse, { device: d, files: ['IOP-V1.pdf'] }).then((x) => `OK ${x}`, (e: Error) => e.message.split('\n')[0]);
        out.push(`${d}: ${res}`);
        if (await m.isVisible()) { await m.getByRole('button', { name: 'ยกเลิก' }).click(); await nurse.waitForTimeout(1_000); }
      }
      fs.writeFileSync(path.join(DIR, 'upload-tryall.txt'), out.join('\n'));
      console.log(out.join('\n'));
      return;
    }
    const docs: [string, string][] = visitNo === 1 ? [['IOP', 'IOP-V1.pdf']] : [['IOP', 'IOP-V2.pdf'], ['OCT จอประสาทตาส่วนกลาง', 'OCT-Macula-V2.pdf']];
    for (const [device, file] of docs) {
      if (readState('A').flags?.[`v${visitNo}Doc-${file}`]) continue;
      if (process.env.SBH4451_NODOCS) { console.log(`  A V${visitNo} ข้ามอัปโหลด ${file} (SBH Dev: document type not found 21 ธ.ค.)`); continue; }
      const r = await uploadDoc(nurse, { device, files: [file], snap: `ก่อนกด — อัปโหลด ${file}` });
      console.log(`  A V${visitNo} อัปโหลด ${file}: ${r}`);
      setFlag('A', `v${visitNo}Doc-${file}`);
      await snapEvidence(nurse, `หลังอัปโหลด ${file}`);
    }
    await nurse.context().close();
  });

  /**
   * ผู้ป่วย ก. V3: พยาบาลกรอก VA (จักษุ · ซักประวัติ) + แพทย์ดูแท็บ ประวัติค่าสายตา
   * TC-036 037 012 010 058 009 → (บันทึกค่าเทียบ) 014 015 016 031 032 056 057 → 038 → 011
   */
  test('A V3: VA + ประวัติค่าสายตา (Nurse + Doctor)', {
    tag: ['@SBH-4451', '@SBH-4451-VA', ...['009', '010', '011', '012', '014', '015', '016', '031', '032', '036', '037', '038', '056', '057', '058'].map((n) => `@TC-SBH-4451-${n}`)],
  }, async ({ browser }) => {
    test.setTimeout(60 * 60_000);
    const s = readState('A');
    const v = s.visits?.[2];
    if (!s.hn || !v) throw new Error('ยังไม่มีผู้ป่วย A Visit 3 — รัน PREP VISIT=3 ก่อน');
    const ONLY = (process.env.SBH4451_ONLY ?? '').split(',').filter(Boolean);
    const want = (stage: string) => !ONLY.length || ONLY.includes(stage);
    const nurse = await openRole(browser, 'Nurse');
    const { note, soft, finish } = makeRunner(nurse);
    const writes = trackWrites(nurse);
    note('ข้อมูล', `ผู้ป่วย ก. HN ${s.hn} · V3 ${v.vn} / ${v.en} · คลินิก 519 ${EYE_CLINIC.name} · V1 / V2 ปิดแล้ว (VA ตั้งต้นตาม VA.V1 / V2) · Nurse กรอก VA ในแท็บ จักษุ · ซักประวัติ`);
    await gotoEmr(nurse, s.hn, v);
    await openTab(nurse, /จักษุ · ซักประวัติ/);
    const sec = () => formSection(nurse, /^Visual acuity test/);
    const save = async (label: string) => {
      const from = writes.length;
      await markEvidence(clicked(tabSaveButton(nurse), 'บันทึก'));
      await snapEvidence(nurse, `ก่อนกด — บันทึก ${label}`);
      const toast = nurse.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
      await tabSaveButton(nurse).click();
      const toastText = await toast.waitFor({ timeout: 20_000 }).then(async () => { const t = await txt(toast); await toast.hover({ trial: true }).catch(() => {}); await markEvidence(alerted(toast, t)).catch(() => {}); await snapEvidence(nurse, `หลังกด — ${label}`); return t; }, async () => { await snapEvidence(nurse, `หลังกด — ${label} (ไม่มีแจ้งเตือน)`); return ''; });
      await expect.poll(() => writes.slice(from).some((w) => /\/saves/.test(w.u)), { timeout: 60_000 }).toBe(true);
      await nurse.waitForTimeout(4_000);
      const after = writes.slice(from);
      note(`บันทึก ${label}`, after.map((w) => `${w.m} ${w.s} ${w.u.split('?')[0].replace(/[0-9a-f-]{36}/g, '…')}`).join(' · '));
      expect(after.filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.u} ${w.body}`), 'บันทึกต้องไม่ error').toEqual([]);
      return toastText;
    };
    /** ร่างเก่าของบัญชีนี้ค้าง แต่บัญชีอื่นบันทึกรุ่นใหม่ไปแล้ว → แถบ Version mismatch ปุ่ม บันทึก กดไม่ได้ จนกว่าจะกด Refresh data */
    const refreshStale = async () => {
      const b = mainOf(nurse).getByRole('button', { name: 'Refresh data' }).filter({ visible: true });
      for (let i = 0; i < 5 && (await b.count()); i++) { await b.first().click(); await nurse.locator('.ant-popconfirm, .ant-popover').getByRole('button', { name: 'ตกลง' }).filter({ visible: true }).first().click(); await nurse.waitForTimeout(3_000); }
    };
    await nurse.waitForTimeout(3_000);
    await refreshStale();
    const reopen = async () => {
      await gotoEmr(nurse, s.hn!, v);
      await openTab(nurse, /จักษุ · ซักประวัติ/);
      await nurse.waitForTimeout(3_000);
      await refreshStale();
      await sec().scrollIntoViewIfNeeded();
    };

    // 22 ธ.ค. 2026: BA ให้ยึดตามที่ Dev ทำ — Expected ของ 009 010 012 036 037 038 058 (และ 017) ปรับแล้ว · 013 039–047 059–064 ยกเลิก
    const cellOf = (k: keyof VaSet) => vaTable(nurse).getByRole('combobox', { name: `${k} value`, exact: true }).locator('xpath=ancestor::*[self::td or @role="cell"][1]');
    const logmar = async (k: keyof VaSet) => /logMAR\s*(-?[\d.]+)/.exec(await vaCellText(sec(), k))?.[1] ?? 'ไม่แสดง';
    const optText = (l: Locator) => l.evaluate((el: HTMLSelectElement) => el.options[el.selectedIndex]?.text ?? '');
    const method = () => sec().getByRole('combobox', { name: 'วิธีวัด' });
    const savedTag = () => mainOf(nurse).getByText('Saved', { exact: true }).filter({ visible: true }).first();
    /** บันทึกแล้วรอป้าย Saved ข้างปุ่ม บันทึก (ระบบไม่มี toast) */
    const saveTag = async (tc: string) => {
      const from = writes.length;
      await tabSaveButton(nurse).click();
      const failTag = mainOf(nurse).getByText('Save failed', { exact: true }).filter({ visible: true }).first();
      await savedTag().or(failTag).first().waitFor({ timeout: 60_000 });
      if (await failTag.isVisible()) {
        const banner = mainOf(nurse).getByText(/^Visual acuity test: บันทึกไม่สำเร็จ/).filter({ visible: true }).first();
        const t = await txt(banner);
        note(tc, `บันทึกไม่สำเร็จ: ${t} · คำขอ saves: ${writes.slice(from).filter((w) => /\/saves/.test(w.u)).map((w) => w.s).join(',') || 'ไม่ถูกส่ง'}`);
        await markEvidence({ target: banner }, expected(failTag, 'บันทึกสำเร็จ · จริง: Save failed'));
        await nurse.waitForTimeout(1_500);
        throw new Error(`บันทึกไม่สำเร็จ — ${t}`);
      }
      expect(writes.slice(from).filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.body}`), 'บันทึกต้องไม่ error').toEqual([]);
      await expect(savedTag(), 'ต้องขึ้นป้าย Saved').toBeVisible({ timeout: 30_000 });
      note(tc, 'บันทึกสำเร็จ (POST saves 200) · ป้าย Saved');
      await markEvidence(expected(savedTag(), 'ขึ้นป้าย Saved'));
    };
    if (want('nurse1')) {
      await startClip(nurse, 'TC-036');
      await soft('TC-036 (SBH-5128) ลำดับหัวข้อ VA อยู่ถัดจาก Present illness', async () => {
        const panel = mainOf(nurse).getByRole('tabpanel').filter({ visible: true }).first();
        const titles = (await panel.locator('strong').allInnerTexts()).map((t) => t.trim()).filter((t) => /general|Visual acuity/i.test(t));
        const got = titles.slice(0, titles.findIndex((t) => /^Visual acuity/.test(t)) + 1);
        const exp = ['Arrival care needs general', 'Vital signs general', 'Body metric general', 'Chief complaint general', 'Present illness general', 'Visual acuity test'];
        note('TC-036', got.join(' → '));
        await vaTitle(nurse).scrollIntoViewIfNeeded();
        await markEvidence({ target: nurse.locator('strong').filter({ hasText: /^Present illness general/ }).filter({ visible: true }).first() }, expected(vaTitle(nurse), 'ถัดจาก Present illness'));
        await showCompareTable(nurse, 'TC-036 ลำดับหัวข้อ', ['Expected', 'จริง'], exp.map((e, i) => ({ label: `ลำดับ ${i + 1}`, values: [e, got[i] ?? '-'], same: (got[i] ?? '').replace(/ - 1$/, '') === e })), { side: 'right', width: '700px' });
        await nurse.waitForTimeout(1_500);
        expect(got.map((g) => g.replace(/ - 1$/, ''))).toEqual(exp);
        await expect(sec().getByRole('textbox', { name: 'เวลาที่วัด' })).toBeVisible();
        for (const r of ['VA (sc)', 'VA with pinhole', 'VA with glasses']) await expect(vaTable(nurse).getByRole('rowheader').filter({ hasText: r })).toHaveCount(1);
      });
      await hideCompareTable(nurse);

      await startClip(nurse, 'TC-037');
      await soft('TC-037 (SBH-5129) วิธีวัด ค่าเริ่มต้น Snellen · มี Snellen / Allen', async () => {
        const opts = (await method().locator('option').allInnerTexts()).map((t) => t.trim());
        const cur = await optText(method());
        note('TC-037', `ค่าเริ่มต้น ${cur} · ตัวเลือก ${opts.join(' / ')}`);
        await markEvidence(expected(method(), `ค่าเริ่มต้น ${cur}`));
        await showCompareTable(nurse, 'TC-037 วิธีวัด', ['Expected', 'จริง'], [{ label: 'ค่าเริ่มต้น', values: ['Snellen chart', cur], same: cur === 'Snellen chart' }, { label: 'ตัวเลือก', values: ['Snellen chart / Allen card', opts.join(' / ')], same: opts.join() === 'Snellen chart,Allen card' }], { side: 'right', width: '700px' });
        await nurse.waitForTimeout(1_500);
        expect(cur).toBe('Snellen chart');
        expect(opts).toEqual(['Snellen chart', 'Allen card']);
      });
      await hideCompareTable(nurse);

      const four = async (tc: string, set: VaSet, exp: [keyof VaSet, string, string][], title: string) => {
        await fillVa(sec(), set);
        await nurse.waitForTimeout(1_000);
        const rows = [];
        for (const [k, label, e] of exp) { const g = await logmar(k); rows.push({ label: `${k} ${label}`, values: [e, g], same: e === 'ไม่แสดง' ? g === e : Number(g) === Number(e) }); }
        note(tc, rows.map((r) => `${r.label}=${r.values[1]}`).join(' · '));
        await markEvidence(...exp.map(([k]) => ({ target: cellOf(k) })));
        await showCompareTable(nurse, title, ['Expected logMAR', 'จริง'], rows, { side: 'right', width: '700px' });
        await nurse.waitForTimeout(1_500);
        expect(rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]}`)).toEqual([]);
      };
      await startClip(nurse, 'TC-010');
      await soft('TC-010 (SBH-5083) logMAR 20-50-1 0.42 · 20-32 0.20 · 20-40 0.30 · 20-20 0', async () => {
        await four('TC-010', { 'OD sc': { value: '20/50', letter: '-1' }, 'OS sc': { value: '20/32' }, 'OD pinhole': { value: '20/40' }, 'OS pinhole': { value: '20/20' } },
          [['OD sc', '20/50 -1', '0.42'], ['OS sc', '20/32', '0.20'], ['OD pinhole', '20/40', '0.30'], ['OS pinhole', '20/20', '0']], 'TC-010 logMAR ตามค่า Snellen');
      });
      await hideCompareTable(nurse);
      await startClip(nurse, 'TC-058');
      await soft('TC-058 (SBH-5150) CF · HM · LP · NLP ไม่แสดง logMAR และช่อง ± ถูกปิด', async () => {
        const ks = ['OD sc', 'OS sc', 'OD pinhole', 'OS pinhole'] as const;
        await four('TC-058', { 'OD sc': { value: 'CF' }, 'OS sc': { value: 'HM' }, 'OD pinhole': { value: 'LP' }, 'OS pinhole': { value: 'NLP' } },
          [['OD sc', 'CF', 'ไม่แสดง'], ['OS sc', 'HM', 'ไม่แสดง'], ['OD pinhole', 'LP', 'ไม่แสดง'], ['OS pinhole', 'NLP', 'ไม่แสดง']], 'TC-058 ค่าที่ไม่ใช่เศษส่วน (ช่อง ± ถูกปิดทุกช่อง)');
        for (const k of ks) await expect(sec().getByRole('combobox', { name: `${k} letter`, exact: true })).toBeDisabled();
      });
      await hideCompareTable(nurse);

      // บันทึก → เปิดใหม่ → เทียบค่า (TC-009 Snellen · TC-012 Allen card)
      const saveAndReopen = async (tc: string, id: string, kind: 'Snellen chart' | 'Allen card', time: string, set: VaSet) => {
        await startClip(nurse, `TC-${tc}`);
        const ok = await soft(`TC-${tc} (${id}) ${kind} กรอกแล้วบันทึก ขึ้นป้าย Saved`, async () => {
          await method().selectOption(kind);
          await nurse.waitForTimeout(800);
          const first = (await vaTable(nurse).getByRole('rowheader').first().innerText()).trim();
          if (kind === 'Allen card') expect(first).toBe('VA by Allen card');
          await sec().getByRole('textbox', { name: 'เวลาที่วัด' }).fill(time);
          await fillVa(sec(), set);
          await nurse.waitForTimeout(1_000);
          await markEvidence(filled(method(), kind), { target: vaTable(nurse) });
          await snapEvidence(nurse, `TC-${tc} ก่อนบันทึก`);
          await saveTag(`TC-${tc}`);
        });
        if (!ok) { await startClip(nurse, 'gap'); await reopen(); return; }
        await startClip(nurse, 'gap');
        await reopen();
        await startClip(nurse, `TC-${tc}-reopen`);
        await soft(`TC-${tc} (${id}) เปิดใหม่ ค่าตรงกับที่กรอก`, async () => {
          const rows = [];
          const m = await optText(method());
          rows.push({ label: 'วิธีวัด', values: [kind, m], same: m === kind });
          const t = await sec().getByRole('textbox', { name: 'เวลาที่วัด' }).inputValue();
          rows.push({ label: 'เวลาที่วัด', values: [time, t], same: t.startsWith(time) });
          for (const [k, val] of Object.entries(set) as [keyof VaSet, Va][]) {
            const g = await optText(sec().getByRole('combobox', { name: `${k} value`, exact: true }));
            const l = await optText(sec().getByRole('combobox', { name: `${k} letter`, exact: true }));
            const e = `${val.value} ${val.letter ?? '-'}`;
            rows.push({ label: k, values: [e, `${g} ${l}`], same: e === `${g} ${l}` });
          }
          note(`TC-${tc}`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
          await markEvidence(expected(vaTable(nurse), 'ค่าหลังเปิดใหม่ตรงที่กรอก'));
          await showCompareTable(nurse, `TC-${tc} เปิดใหม่`, ['กรอก', 'เปิดใหม่'], rows, { side: 'right', width: '640px' });
          await nurse.waitForTimeout(1_500);
          expect(rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]}`)).toEqual([]);
        });
        await hideCompareTable(nurse);
      };
      await saveAndReopen('012', 'SBH-5085', 'Allen card', '09:10', { 'OD sc': { value: '20/250' }, 'OS sc': { value: '20/250' }, 'OD pinhole': { value: '-' }, 'OS pinhole': { value: '-' } });
      await saveAndReopen('009', 'SBH-5082', 'Snellen chart', '09:20', { 'OD sc': { value: '20/40' }, 'OS sc': { value: '20/32' }, 'OD pinhole': { value: '20/32' }, 'OS pinhole': { value: '20/20' }, 'OD glasses': { value: '20/32' }, 'OS glasses': { value: '20/20' } });
      await startClip(nurse, 'gap2');
    }

    // บันทึกค่าเทียบของ V3 (ไม่ใช่ TC) แล้วแพทย์ดูแท็บประวัติ
    if (want('compare')) {
      await reopen();
      await fillVa(sec(), { ...VA.V3, 'OD glasses': { value: '-' } });
      // เวลาที่วัดต้องหลัง V1 / V2 (ทุก Visit เป็นวันนี้ · แท็บประวัติเรียงคอลัมน์ตามเวลาที่วัด)
      const now = '18:14'; // วันที่วัด = วันของ Visit (21/12) → ต้องหลัง V2 12:33 เสมอ ไม่ว่าจะรันกี่โมง
      await nurse.getByRole('textbox', { name: 'เวลาที่วัด' }).first().fill(now);
      note('ค่าเทียบ V3', `เวลาที่วัด ${now} · ค่า ${JSON.stringify(VA.V3)}`);
      const occ: string[] = [];
      nurse.on('request', (r) => { if (r.method() === 'PUT' && /draft\/occurrences/.test(r.url())) occ.push(r.postData() ?? ''); });
      await nurse.waitForTimeout(1_000);
      await save('VA ค่าเทียบ V3');
      await snapEvidence(nurse, 'บันทึกค่า VA V3 สำหรับเทียบครั้งก่อน');
      fs.writeFileSync(path.join(DIR, 'va-v3-occurrences.json'), occ.join('\n'));
    }
    const doc = await openRole(browser, 'Doctor');
    const D = makeRunner(doc);
    await gotoEmr(doc, s.hn, v);
    if (want('history')) {
      await startClip(doc, 'TC-014');
      await openVaHistory(doc);
      await D.soft('TC-014 (SBH-5087) ตาราง: แถว sc / pinhole / glasses × ตา · คอลัมน์ V1 V2 V3 + วันเวลา', async () => {
        const table = mainOf(doc).getByRole('table').filter({ hasText: 'VA (sc) OD' }).first();
        const head = await txt(table.getByRole('row').first());
        const labels = [] as string[];
        for (const l of HIST_ROWS) if (await histRow(doc, l).count()) labels.push(l);
        const cells: { label: string; values: string[]; same: boolean }[] = [];
        for (const l of HIST_ROWS) cells.push({ label: l, values: [await txt(histRow(doc, l))], same: labels.includes(l) });
        D.note('TC-014', `หัวตาราง: ${head} · ${cells.map((c) => `${c.label}=${c.values[0]}`).join(' | ')}`);
        await markEvidence(expected(table.getByRole('row').first(), `หัวคอลัมน์: ${head.slice(0, 80)}`), expected(table, 'แถว sc / pinhole / glasses × OD / OS'));
        expect(labels.length, 'ต้องมี 6 แถว').toBe(6);
        expect(head, 'ต้องมีคอลัมน์ V1 / V2 / V3').toMatch(/V1[\s\S]*V2[\s\S]*V3/);
        expect(head, 'คอลัมน์ท้าย sparkline / ส่วนต่าง').toMatch(/เทียบ/);
      });
      const cmp = async (tc: string, id: string, label: string, exp: RegExp, expText: string) => {
        await startClip(doc, `TC-${tc}`);
        await D.soft(`TC-${tc} (${id}) ${label} ${expText}`, async () => {
          const { text, last } = await histCompare(doc, label);
          D.note(`TC-${tc}`, `${label} เทียบครั้งก่อน = "${text}" · แถว: ${await txt(histRow(doc, label))}`);
          const extra = label === 'VA with glasses OS' ? [expected(histRow(doc, 'VA with glasses OD'), `ค่าที่กรอก OS มาขึ้นแถว OD: ${(await histCompare(doc, 'VA with glasses OD')).text}`)] : [];
          await markEvidence(expected(last, `${expText} · จริง: ${text}`), ...extra);
          expect(text).toMatch(exp);
        });
      };
      await cmp('015', 'SBH-5088', 'VA (sc) OD', /-0\.30\s*ดีขึ้น/, '-0.30 ดีขึ้น');
      await cmp('016', 'SBH-5089', 'VA (sc) OS', /\+0\.30\s*แย่ลง/, '+0.30 แย่ลง');
      await cmp('031', 'SBH-5104', 'VA with pinhole OD', /\+0\.08\s*คงที่/, '+0.08 คงที่');
      await cmp('057', 'SBH-5149', 'VA with pinhole OS', /-0\.10\s*ดีขึ้น/, '-0.10 ดีขึ้น (เกณฑ์พอดี)');
      await cmp('056', 'SBH-5148', 'VA with glasses OS', /\+0\.10\s*แย่ลง/, '+0.10 แย่ลง (เกณฑ์พอดี)');
      await startClip(doc, 'TC-032');
      await D.soft('TC-032 (SBH-5105) แถวที่ไม่ได้ตรวจแสดง "ไม่ได้ตรวจ" · เทียบ "—"', async () => {
        const row = histRow(doc, 'VA with glasses OD');
        const t = await txt(row);
        D.note('TC-032', `VA with glasses OD (ไม่กรอกทุก Visit) = "${t}"`);
        await markEvidence(expected(row, `ไม่ได้ตรวจทุก Visit · — · จริง: ${/\d\/\d/.test(t.replace('VA with glasses OD', '')) ? 'มีค่า (ค่าของ OS)' : 'ไม่ได้ตรวจ'}`), { target: histRow(doc, 'VA with glasses OS') });
        expect(t).toMatch(/ไม่ได้ตรวจ/);
        expect((await histCompare(doc, 'VA with glasses OD')).text).toMatch(/^[—-]$/);
      });
    }

    // TC-038 แก้ค่าวันนี้ → แท็บประวัติกด รีเฟรช แล้วเป็นค่าใหม่
    if (want('038')) {
      await reopen();
      await fillVa(sec(), { 'OD sc': { value: '20/40' } });
      await saveTag('TC-038 (20/40)');
      await openVaHistory(doc, true);
      await startClip(doc, 'TC-038');
      D.note('TC-038', `ก่อนแก้: ${await txt(histRow(doc, 'VA (sc) OD'))}`);
      await markEvidence(expected(histRow(doc, 'VA (sc) OD'), 'ก่อนแก้ V3 = 20/40 ±0.00'));
      await snapEvidence(doc, 'TC-038 ก่อนแก้');
      await startClip(nurse, 'TC-038-nurse');
      await fillVa(sec(), { 'OD sc': { value: '20/63' } });
      await markEvidence(filled(cellOf('OD sc'), '20/63'));
      await snapEvidence(nurse, 'TC-038 แก้ VA sc OD เป็น 20-63');
      await saveTag('TC-038 (20/63)');
      await snapEvidence(nurse, 'TC-038 บันทึกแล้ว');
      await openVaHistory(doc, true);
      await D.soft('TC-038 (SBH-5130) กดรีเฟรช ค่าวันนี้เป็น 20-63 (0.50) +0.20 แย่ลง', async () => {
        const row = await txt(histRow(doc, 'VA (sc) OD'));
        D.note('TC-038', `หลังแก้: ${row}`);
        await markEvidence(expected(histRow(doc, 'VA (sc) OD'), '20/63 0.50 · +0.20 แย่ลง'));
        expect(row).toMatch(/20\/63 0\.50 \+0\.20\s*แย่ลง/);
      });
    }

    // TC-011 ตัวอักษร -2 / +2
    if (want('011')) {
      await startClip(nurse, 'TC-011');
      await reopen();
      await soft('TC-011 (SBH-5084) ขั้น 3 logMAR 20/40 -2 = 0.34 · 20/20 +2 = -0.04', async () => {
        await fillVa(sec(), { 'OD sc': { value: '20/40', letter: '-2' }, 'OS glasses': { value: '20/20', letter: '+2' } });
        await nurse.waitForTimeout(800);
        const a = await vaCellText(sec(), 'OD sc');
        const b = await vaCellText(sec(), 'OS glasses');
        note('TC-011', `OD sc: ${a} · OS glasses: ${b}`);
        await markEvidence(
          expected(sec().getByRole('combobox', { name: 'OD sc letter' }).locator('xpath=ancestor::*[self::td or @role="cell"][1]'), `0.34 · จริง: ${/logMAR\s*(-?[\d.]+)/.exec(a)?.[1]}`),
          expected(sec().getByRole('combobox', { name: 'OS glasses letter' }).locator('xpath=ancestor::*[self::td or @role="cell"][1]'), `-0.04 · จริง: ${/logMAR\s*(-?[\d.]+)/.exec(b)?.[1]}`),
        );
        expect(Number(/logMAR\s*(-?[\d.]+)/.exec(a)?.[1])).toBe(0.34);
        expect(Number(/logMAR\s*(-?[\d.]+)/.exec(b)?.[1])).toBe(-0.04);
      });
      await save('VA TC-011');
      await soft('TC-011 (SBH-5084) ขั้น 4 เปิดใหม่ ± แสดง -2 / +2', async () => {
        await reopen();
        const a = await sec().getByRole('combobox', { name: 'OD sc letter' }).evaluate((el: HTMLSelectElement) => el.options[el.selectedIndex]?.text ?? '');
        const b = await sec().getByRole('combobox', { name: 'OS glasses letter' }).evaluate((el: HTMLSelectElement) => el.options[el.selectedIndex]?.text ?? '');
        await markEvidence(expected(sec().getByRole('combobox', { name: 'OD sc letter' }), `-2 · จริง: ${a}`), expected(sec().getByRole('combobox', { name: 'OS glasses letter' }), `+2 · จริง: ${b}`));
        expect([a, b]).toEqual(['-2', '+2']);
      });
      await startClip(doc, 'TC-011-doctor');
      await openVaHistory(doc, true);
      await D.soft('TC-011 (SBH-5084) ขั้น 5 สรุปค่าสายตาแสดง 20/40⁻² และ 20/20⁺²', async () => {
        const a = await txt(histRow(doc, 'VA (sc) OD'));
        const b = await txt(histRow(doc, 'VA with glasses OS'));
        D.note('TC-011', `แท็บประวัติ (แทนกล่องสรุป): sc OD ${a} · glasses OS ${b}`);
        await markEvidence(expected(histRow(doc, 'VA (sc) OD'), '20/40⁻²'), expected(histRow(doc, 'VA with glasses OS'), '20/20⁺²'));
        expect(a).toMatch(/20\/40\s*-\s*2/);
        expect(b).toMatch(/20\/20\s*\+\s*2/);
      });
    }
    await startClip(doc, 'after').catch(() => {});
    await startClip(nurse, 'after').catch(() => {});
    await doc.context().close().catch(() => {});
    await nurse.context().close().catch(() => {});
    D.finish();
    finish();
  });

  /** ผู้ป่วย ก. V3: แพทย์ ฟอร์ม Physical examination eye (แท็บ จักษุ · OPD Note) */
  test('A V3: PE ตา (Doctor)', {
    tag: ['@SBH-4451', '@SBH-4451-PE', ...['017', '018', '019', '020', '021', '022', '023', '024', '025'].map((n) => `@TC-SBH-4451-${n}`)],
  }, async ({ browser }) => {
    test.setTimeout(60 * 60_000);
    const s = readState('A');
    const v = s.visits?.[2];
    if (!s.hn || !v) throw new Error('ยังไม่มีผู้ป่วย A Visit 3');
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const writes = trackWrites(doc);
    note('ข้อมูล', `ผู้ป่วย ก. HN ${s.hn} · V3 ${v.vn} / ${v.en} · บัญชี Doctor · แท็บ จักษุ · OPD Note ส่วน Physical examination eye`);
    await gotoEmr(doc, s.hn, v);
    await openTab(doc, /จักษุ · OPD Note/);
    const pe = () => formSection(doc, /^Physical examination eye/);
    const btn = (eye: 'OD' | 'OS', row: string, kind: 'ปกติ' | 'ไม่ปกติ' | 'ล้าง') => pe().getByRole('button', { name: `${eye} ${row} ${kind}`, exact: true });
    const all = (eye: 'OD' | 'OS', kind: 'ปกติทั้งหมด' | 'ไม่ปกติทั้งหมด' | 'ล้างทั้งหมด') => pe().getByRole('button', { name: `${eye} ${kind}`, exact: true });
    const detail = (eye: 'OD' | 'OS', row: string) => pe().getByRole('textbox', { name: `${eye} ${row} detail`, exact: true });
    await pe().scrollIntoViewIfNeeded();
    const ROWS = (await doc.locator('th.eye-exam__system').filter({ visible: true }).allInnerTexts()).map((t) => t.trim()).filter((t) => t && t !== 'System');
    note('PE', `แถวในฟอร์ม (${ROWS.length}): ${ROWS.join(' · ')}`);
    fs.writeFileSync(path.join(DIR, 'pe-cornea-row.html'), await pe().getByRole('row').filter({ hasText: 'Cornea' }).first().evaluate((e) => e.outerHTML));
    /** สถานะของแถว: ปกติ / ไม่ปกติ / ว่าง จากปุ่มที่ถูกเลือก + ข้อความในช่องรายละเอียด */
    const state = async (eye: 'OD' | 'OS', row: string) => {
      const pick = async (k: 'ปกติ' | 'ไม่ปกติ') => (await btn(eye, row, k).getAttribute('aria-pressed', { timeout: 5_000 })) === 'true';
      const n = (await pick('ปกติ')) ? 'ปกติ' : (await pick('ไม่ปกติ')) ? 'ไม่ปกติ' : 'ว่าง';
      const d = await detail(eye, row).inputValue().catch(() => '');
      const ph = await detail(eye, row).getAttribute('placeholder').catch(() => '');
      return `${n}${d ? ` "${d}"` : ''}${ph ? ` (ตัวเทา: ${ph})` : ''}`;
    };
    const snapshot = async (eye: 'OD' | 'OS') => { const o: Record<string, string> = {}; for (const r of ROWS) o[r] = await state(eye, r); return o; };
    const compareRows = (title: string, before: Record<string, string>, after: Record<string, string>, expect1: (r: string) => string) =>
      ROWS.map((r) => ({ label: r, values: [expect1(r), before[r], after[r]], same: after[r].startsWith(expect1(r).split(' ')[0]) }));

    const PE_ONLY = (process.env.SBH4451_ONLY ?? '').split(',').filter(Boolean); // เช่น 018,021
    if (!PE_ONLY.length || PE_ONLY.includes('017')) {
    await startClip(doc, 'TC-017');
    await soft('TC-017 (SBH-5090) คอลัมน์ OD / OS · 12 รายการ · ปุ่ม 3 ปุ่มแยกตา', async () => {
      const want = ['General appearance', 'Eyelid', 'Conjunctiva', 'Conj. discharge', 'Cornea', 'Anterior chamber', 'Iris', 'Pupil', 'Lens', 'Vitreous', 'Retina', 'Optic disc'];
      const head = peTable(doc).getByRole('row').first();
      await head.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await markEvidence({ target: head });
      await showCompareTable(doc, 'TC-017 รายการ PE 12 แถว แยก OD / OS', ['Expected', 'จริง'], want.map((w, i) => ({ label: `แถว ${i + 1}`, values: [w, ROWS[i] ?? '-'], same: ROWS[i] === w })), { side: 'right', width: '620px' });
      await doc.waitForTimeout(2_500);
      for (const e of ['OD', 'OS'] as const) for (const k of ['ปกติทั้งหมด', 'ไม่ปกติทั้งหมด', 'ล้างทั้งหมด'] as const) await expect(all(e, k)).toBeVisible();
      expect(ROWS).toEqual(want);
    });
    // เลื่อนลงให้เห็นแถวที่เหลือจากหน้าจอจริง (Sub Agent ทัก 22 ธ.ค.: ภาพแรกเห็นถึง Conj. discharge)
    for (const [from, to] of [['Cornea', 'Optic disc']] as const) {
      await clearEvidenceMarks(doc);
      const th = (n: string) => doc.locator('th.eye-exam__system').filter({ visible: true, hasText: new RegExp(`^\\s*${n.replace('.', '\\.')}\\s*$`) }).first();
      await th(ROWS[ROWS.indexOf(from) - 1]).evaluate((e) => e.scrollIntoView({ block: 'start' })); // แถวก่อนหน้าอยู่ใต้แถบเครื่องมือที่ลอยทับ
      await doc.waitForTimeout(800);
      const seen: string[] = [];
      for (const r of ROWS.slice(ROWS.indexOf(from), ROWS.indexOf(to) + 1)) { await expect(th(r)).toBeInViewport({ ratio: 0.3 }); seen.push(r); }
      note('TC-017', `เห็นบนจอ: ${seen.join(' · ')}`);
      await markEvidence(...seen.map((r) => ({ target: th(r) })));
      await snapEvidence(doc, `TC-017 แถว ${from} ถึง ${to}`);
    }
    await clearEvidenceMarks(doc);
    await hideCompareTable(doc);
    }
    if (process.env.SBH4451_ONLY === '017') { await startClip(doc, 'after'); await doc.context().close(); finish(); return; }

    // TC-018: ล้างทั้งหมด 2 ตา → Cornea OD ปกติ
    await all('OD', 'ล้างทั้งหมด').click();
    await all('OS', 'ล้างทั้งหมด').click();
    await doc.waitForTimeout(1_000);
    await startClip(doc, 'TC-018');
    await soft('TC-018 (SBH-5091) Cornea OD ปกติ เติม "Clear" ในช่อง · แถวอื่นไม่เปลี่ยน', async () => {
      const bOD = await snapshot('OD');
      const bOS = await snapshot('OS');
      await btn('OD', 'Cornea', 'ปกติ').click();
      await doc.waitForTimeout(1_000);
      const aOD = await snapshot('OD');
      const aOS = await snapshot('OS');
      const val = await detail('OD', 'Cornea').inputValue();
      note('TC-018', `Cornea OD หลังกดปกติ: ${aOD.Cornea} · ช่องรายละเอียด "${val}" · แถวอื่นที่เปลี่ยน: ${ROWS.filter((r) => r !== 'Cornea' && aOD[r] !== bOD[r]).join(', ') || '-'} · OS เปลี่ยน: ${ROWS.filter((r) => aOS[r] !== bOS[r]).join(', ') || '-'}`);
      await markEvidence(clicked(btn('OD', 'Cornea', 'ปกติ'), 'ปกติ'), expected(detail('OD', 'Cornea'), `เติมข้อความ "Clear" · จริง: "${val}"`));
      await snapEvidence(doc, 'TC-018 Cornea OD เติม Clear');
      const want = (r: string) => (r === 'Cornea' ? 'ปกติ "Clear"' : 'ว่าง');
      await showCompareTable(doc, 'TC-018 หลังกด ปกติ ที่ Cornea OD', ['Expected OD', 'จริง OD', 'Expected OS', 'จริง OS'], ROWS.map((r) => ({ label: r, values: [want(r), aOD[r], 'ว่าง', aOS[r]], same: aOD[r] === want(r) && aOS[r] === 'ว่าง' })), { side: 'right', width: '760px' });
      await doc.waitForTimeout(1_500);
      expect(val).toBe('Clear');
      for (const r of ROWS) { expect(aOD[r], `OD ${r}`).toBe(want(r)); expect(aOS[r], `OS ${r}`).toBe('ว่าง'); }
    });
    await hideCompareTable(doc);

    if (!PE_ONLY.length) {
    await startClip(doc, 'TC-019');
    await soft('TC-019 (SBH-5092) Lens OD ไม่ปกติ → chip NS1+ … Aphakia · กด NS2+ / Cortical', async () => {
      await btn('OD', 'Lens', 'ไม่ปกติ').click();
      await doc.waitForTimeout(1_000);
      const row = pe().getByRole('row').filter({ hasText: 'Lens' }).first();
      const chips = ['NS1+', 'NS2+', 'NS3+', 'Cortical', 'PSC', 'PCIOL', 'Aphakia'];
      const found: string[] = [];
      for (const c of chips) if (await doc.getByText(c, { exact: true }).filter({ visible: true }).count()) found.push(c);
      note('TC-019', `chip ที่เห็นหลังเลือก Lens OD ไม่ปกติ: ${found.join(', ') || 'ไม่มี'} · แถว: ${await txt(row)}`);
      await markEvidence(clicked(btn('OD', 'Lens', 'ไม่ปกติ'), 'ไม่ปกติ'), expected(row, `chip NS1+ … Aphakia · จริง: ${found.join(', ') || 'ไม่มี chip'}`));
      await snapEvidence(doc, 'TC-019 chip ของ Lens');
      expect(found).toEqual(chips);
      const chip = (c: string) => row.getByText(c, { exact: true }).filter({ visible: true }).first();
      await chip('NS2+').click();
      await chip('Cortical').click();
      await doc.waitForTimeout(1_000);
      const val = await detail('OD', 'Lens').inputValue();
      note('TC-019', `ช่องรายละเอียดหลังกด NS2+ / Cortical: "${val}"`);
      await markEvidence({ target: chip('NS2+') }, { target: chip('Cortical') }, expected(detail('OD', 'Lens'), `"NS2+, Cortical" · จริง: "${val}"`));
      expect(val).toBe('NS2+, Cortical');
    });

    await startClip(doc, 'TC-020');
    await soft('TC-020 (SBH-5093) ไม่ปกติแล้วพิมพ์รายละเอียดเอง ข้อความคงอยู่', async () => {
      await btn('OD', 'Conjunctiva', 'ไม่ปกติ').click();
      await detail('OD', 'Conjunctiva').fill('Injected 2+');
      await pe().getByRole('rowheader').first().click();
      await doc.waitForTimeout(1_500);
      const val = await detail('OD', 'Conjunctiva').inputValue();
      await markEvidence(clicked(btn('OD', 'Conjunctiva', 'ไม่ปกติ'), 'ไม่ปกติ'), expected(detail('OD', 'Conjunctiva'), `ข้อความคงอยู่: ${val}`));
      expect(val).toBe('Injected 2+');
    });

    await startClip(doc, 'TC-024');
    await soft('TC-024 (SBH-5097) ล้างรายแถว: เฉพาะแถวที่ล้างว่าง', async () => {
      const b = await snapshot('OD');
      await btn('OD', 'Conjunctiva', 'ล้าง').click();
      await doc.waitForTimeout(1_000);
      const a = await snapshot('OD');
      const changed = ROWS.filter((r) => a[r] !== b[r]);
      note('TC-024', `ก่อน Conjunctiva ${b.Conjunctiva} · หลัง ${a.Conjunctiva} · แถวที่เปลี่ยน ${changed.join(', ')}`);
      await markEvidence(clicked(btn('OD', 'Conjunctiva', 'ล้าง'), 'ล้าง'), expected(detail('OD', 'Conjunctiva'), `ว่าง · จริง: ${a.Conjunctiva}`));
      expect(a.Conjunctiva).toMatch(/^ว่าง/);
      expect(changed).toEqual(['Conjunctiva']);
    });

    }

    // TC-021: ล้างทั้งหมด → Lens OD ไม่ปกติ → ปกติทั้งหมด (OD) เติมเฉพาะแถวที่ยังว่าง (ยึดตามที่ Dev ทำ 22 ธ.ค.)
    await clearEvidenceMarks(doc);
    await startClip(doc, 'TC-021');
    await soft('TC-021 (SBH-5094) ปกติทั้งหมดของ OD เติมเฉพาะแถวที่ว่าง', async () => {
      await all('OD', 'ล้างทั้งหมด').click();
      await all('OS', 'ล้างทั้งหมด').click();
      await doc.waitForTimeout(1_000);
      await btn('OD', 'Lens', 'ไม่ปกติ').click();
      await detail('OD', 'Lens').fill('NS2+, Cortical');
      await pe().getByRole('rowheader').first().click();
      await doc.waitForTimeout(1_000);
      const bOD = await snapshot('OD'); const bOS = await snapshot('OS');
      await markEvidence(clicked(btn('OD', 'Lens', 'ไม่ปกติ'), 'ไม่ปกติ'), filled(detail('OD', 'Lens'), 'NS2+, Cortical'));
      await snapEvidence(doc, 'TC-021 ก่อนกด Lens OD ไม่ปกติ');
      await clearEvidenceMarks(doc);
      await all('OD', 'ปกติทั้งหมด').click();
      await doc.waitForTimeout(1_200);
      const aOD = await snapshot('OD'); const aOS = await snapshot('OS');
      note('TC-021', `OD: ${ROWS.map((r) => `${r} ${bOD[r]} → ${aOD[r]}`).join(' · ')}`);
      await markEvidence(clicked(all('OD', 'ปกติทั้งหมด'), 'ปกติทั้งหมด (OD)'));
      const ok = (r: string) => (r === 'Lens' ? aOD[r] === bOD[r] && aOD[r].startsWith('ไม่ปกติ') : /^ปกติ ".+"/.test(aOD[r]));
      await showCompareTable(doc, 'TC-021 หลังกด ปกติทั้งหมด ของ OD', ['Expected OD', 'OD ก่อน', 'OD หลัง', 'OS หลัง'], ROWS.map((r) => ({ label: r, values: [r === 'Lens' ? 'คงเดิม' : 'ปกติ + ข้อความ', bOD[r], aOD[r], aOS[r]], same: ok(r) && aOS[r] === bOS[r] })), { side: 'right', width: '900px' });
      await doc.waitForTimeout(2_000);
      expect(bOD.Lens).toBe('ไม่ปกติ "NS2+, Cortical"');
      expect(ROWS.filter((r) => !ok(r)).map((r) => `${r}: ${aOD[r]}`)).toEqual([]);
      expect(ROWS.filter((r) => aOS[r] !== 'ว่าง'), 'OS ต้องยังว่าง').toEqual([]);
    });
    await hideCompareTable(doc);
    if (PE_ONLY.length) {
      // ภาพหน้าจอจริงหลังกด ไม่มีตารางเทียบทับ
      await clearEvidenceMarks(doc);
      await doc.locator('th.eye-exam__system').filter({ visible: true, hasText: /^\s*Conj\. discharge\s*$/ }).first().evaluate((e) => e.scrollIntoView({ block: 'start' }));
      await doc.waitForTimeout(800);
      await markEvidence(expected(detail('OD', 'Lens'), 'แถวที่เลือกไว้ไม่เปลี่ยน'));
      await snapEvidence(doc, 'TC-021 หลังกด แถวที่ว่างเติมข้อความ Lens คงเดิม');
      await startClip(doc, 'after');
      await doc.context().close();
      finish();
      return;
    }

    await startClip(doc, 'TC-022');
    await soft('TC-022 (SBH-5095) ไม่ปกติทั้งหมดของ OS · OD ไม่เปลี่ยน', async () => {
      const bOD = await snapshot('OD'); const bOS = await snapshot('OS');
      await all('OS', 'ไม่ปกติทั้งหมด').click();
      await doc.waitForTimeout(1_200);
      const aOD = await snapshot('OD'); const aOS = await snapshot('OS');
      await markEvidence(clicked(all('OS', 'ไม่ปกติทั้งหมด'), 'ไม่ปกติทั้งหมด (OS)'));
      await showCompareTable(doc, 'TC-022 OS หลังกดไม่ปกติทั้งหมด', ['Expected', 'ก่อน', 'หลัง'], compareRows('', bOS, aOS, () => 'ไม่ปกติ'), { side: 'right', width: '760px' });
      await doc.waitForTimeout(1_500);
      expect(ROWS.filter((r) => !aOS[r].startsWith('ไม่ปกติ'))).toEqual([]);
      expect(ROWS.filter((r) => aOD[r] !== bOD[r]), 'OD ต้องไม่เปลี่ยน').toEqual([]);
    });
    await hideCompareTable(doc);

    await startClip(doc, 'TC-023');
    await soft('TC-023 (SBH-5096) ล้างทั้งหมดของ OD · OS ไม่เปลี่ยน', async () => {
      const bOD = await snapshot('OD'); const bOS = await snapshot('OS');
      await all('OD', 'ล้างทั้งหมด').click();
      await doc.waitForTimeout(1_200);
      const aOD = await snapshot('OD'); const aOS = await snapshot('OS');
      await markEvidence(clicked(all('OD', 'ล้างทั้งหมด'), 'ล้างทั้งหมด (OD)'));
      await showCompareTable(doc, 'TC-023 OD หลังกดล้างทั้งหมด', ['Expected', 'ก่อน', 'หลัง'], compareRows('', bOD, aOD, () => 'ว่าง'), { side: 'right', width: '760px' });
      await doc.waitForTimeout(1_500);
      expect(ROWS.filter((r) => !aOD[r].startsWith('ว่าง'))).toEqual([]);
      expect(ROWS.filter((r) => aOS[r] !== bOS[r]), 'OS ต้องไม่เปลี่ยน').toEqual([]);
    });
    await hideCompareTable(doc);

    // TC-025 บันทึก + เปิดใหม่ (ใช้ค่าที่ฟอร์มรองรับ: ปกติ / ไม่ปกติ + รายละเอียด · ไม่มี C/D / TBUT / Dry eye)
    await startClip(doc, 'TC-025');
    const want25: Record<'OD' | 'OS', Record<string, string>> = { OD: { Lens: 'NS2+, Cortical', Retina: 'Glaucomatous cupping' }, OS: { Lens: 'NS1+', Conjunctiva: 'Injected 2+' } };
    await soft('TC-025 (SBH-5098) ขั้น 3–6 ปกติทั้งหมด + ไม่ปกติตามขั้น 4–5 แล้วบันทึก', async () => {
      await all('OD', 'ปกติทั้งหมด').click();
      await all('OS', 'ปกติทั้งหมด').click();
      for (const e of ['OD', 'OS'] as const) for (const [r, t] of Object.entries(want25[e])) { await btn(e, r, 'ไม่ปกติ').click(); await detail(e, r).fill(t); }
      await doc.waitForTimeout(1_000);
      // ช่องบังคับของแท็บ: CC + Diagnosis
      const cc = formSection(doc, /^Chief complaint general/);
      const ccChip = doc.getByText('ตามัว/มองไม่ชัด', { exact: true }).filter({ visible: true }).first();
      if (await ccChip.count()) await ccChip.click();
      const dxBox = doc.getByRole('combobox', { name: 'Problem/Diagnosis name' }).filter({ visible: true }).first();
      if (await dxBox.count()) {
        await dxBox.scrollIntoViewIfNeeded();
        if (!/H52/.test(await txt(dxBox.locator('xpath=ancestor::*[@data-dx-index][1]')))) {
          await dxBox.click();
          await doc.keyboard.type('H52', { delay: 60 });
          const opt = doc.getByRole('option').filter({ visible: true }).filter({ hasText: /H52/ }).first();
          await expect(opt).toBeVisible({ timeout: 20_000 });
          await opt.click();
          await doc.waitForTimeout(1_500);
        }
      }
      void cc;
      await pe().scrollIntoViewIfNeeded();
      await markEvidence(filled(peTable(doc), 'OD Lens NS2+, Cortical · Retina Glaucomatous cupping · OS Lens NS1+ · Conjunctiva Injected 2+ (ไม่มีช่อง C/D / TBUT / Dry eye)'));
      await snapEvidence(doc, 'TC-025 ก่อนบันทึก');
      const from = writes.length;
      await tabSaveButton(doc).click();
      await expect.poll(() => writes.slice(from).some((w) => /\/saves/.test(w.u)), { timeout: 60_000, message: 'ต้องมีคำสั่งบันทึก /saves' }).toBe(true);
      await doc.waitForTimeout(4_000);
      const after = writes.slice(from);
      note('TC-025 บันทึก', after.map((w) => `${w.m} ${w.s} ${w.u.split('?')[0].replace(/[0-9a-f-]{36}/g, '…')}`).join(' · '));
      await snapEvidence(doc, 'TC-025 หลังบันทึก');
      expect(after.filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.body}`)).toEqual([]);
    });
    await soft('TC-025 (SBH-5098) เปิดใหม่ทุกช่อง OD / OS ตรงที่บันทึก', async () => {
      await gotoEmr(doc, s.hn!, v);
      await openTab(doc, /จักษุ · OPD Note/);
      await pe().scrollIntoViewIfNeeded();
      const aOD = await snapshot('OD'); const aOS = await snapshot('OS');
      const rows = (['OD', 'OS'] as const).flatMap((e) => ROWS.map((r) => {
        const w = want25[e][r];
        const exp = w ? `ไม่ปกติ "${w}"` : 'ปกติ';
        const got = (e === 'OD' ? aOD : aOS)[r];
        return { label: `${e} ${r}`, values: [exp, got], same: w ? got.startsWith(`ไม่ปกติ "${w}"`) : got.startsWith('ปกติ') };
      }));
      await markEvidence(expected(peTable(doc), 'ค่าหลังเปิดใหม่'));
      await showCompareTable(doc, 'TC-025 เปิดใหม่', ['บันทึก', 'เปิดใหม่'], rows, { side: 'right', width: '760px' });
      await doc.waitForTimeout(1_500);
      expect(rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]}`)).toEqual([]);
    });
    await hideCompareTable(doc);
    await startClip(doc, 'after').catch(() => {});
    await doc.context().close().catch(() => {});
    finish();
  });

  /** ผู้ป่วย ก. V3: เอกสารเครื่องมือตา (หน้า OPD) — SBH Dev อัปโหลดได้ 400 document type not found ทุกเครื่องมือ (21 ธ.ค.) */
  test('A V3: เอกสารเครื่องมือตา (Doctor)', {
    tag: ['@SBH-4451', '@SBH-4451-DOC', ...['001', '002', '003', '004', '005', '006', '007', '008', '028', '029', '048', '049', '050', '051', '052', '053', '054', '055'].map((n) => `@TC-SBH-4451-${n}`)],
  }, async ({ browser }) => {
    test.setTimeout(45 * 60_000);
    const s = readState('A');
    const v = s.visits?.[2];
    if (!s.hn || !v) throw new Error('ยังไม่มีผู้ป่วย A Visit 3');
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const uploads: string[] = [];
    doc.on('response', async (r) => { if (/documents\/upload/.test(r.url())) uploads.push(`${r.request().method()} ${r.status()} ${(await r.text().catch(() => '')).slice(0, 160)}`); });
    note('ข้อมูล', `ผู้ป่วย ก. HN ${s.hn} · V3 ${v.vn} / ${v.en} · บัญชี Doctor · เอกสารเครื่องมือตาอยู่หน้า OPD (เมนูซ้าย) · SBH Dev อัปโหลดได้ 400 "document type not found" ทุกเครื่องมือ`);
    await gotoEmr(doc, s.hn, v);
    const m = uploadModal(doc);
    const panel = () => doc.getByRole('button', { name: /อัปโหลดเอกสาร/ }).filter({ visible: true }).first().locator('xpath=ancestor::*[.//*[contains(text(),"ทั้งหมด (")]][1]');
    const openModal = async () => {
      if (await m.isVisible()) { await m.getByRole('button', { name: 'ยกเลิก' }).click(); await doc.waitForTimeout(800); }
      await doc.getByRole('button', { name: /อัปโหลดเอกสาร/ }).filter({ visible: true }).first().click();
      await expect(m).toBeVisible({ timeout: 20_000 });
    };
    const field = (label: string) => m.locator('.ant-form-item').filter({ hasText: label }).first();
    const pickDevice = async (d = 'IOP') => { await field('เครื่องมือ').locator('.ant-select').first().click(); await doc.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: d }).first().click(); };
    const pickNow = async () => {
      await field('วันเวลาที่วัด').locator('input').first().click();
      const now = doc.locator('.ant-picker-dropdown:visible').getByText(/ตอนนี้|Now|วันนี้|Today/).first();
      if (await now.count()) await now.click();
      await doc.waitForTimeout(500);
      const inp = field('วันเวลาที่วัด').locator('input').first();
      if (!(await inp.inputValue())) {
        const d = new Date(Date.now() + 7 * 3600_000);
        const p = (n: number) => String(n).padStart(2, '0');
        await inp.fill(`${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear() + 543} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`);
        await inp.press('Enter');
      }
      if (await doc.locator('.ant-picker-dropdown:visible').count()) await doc.keyboard.press('Escape');
      await doc.waitForTimeout(500);
      expect(await inp.inputValue(), 'วันเวลาที่วัดต้องมีค่า').not.toBe('');
    };
    const addFiles = (files: string[]) => m.locator('input[type=file]').setInputFiles(files.map((f) => path.join(FILES, f)));
    const pending = () => m.locator('.ant-upload-list-item').filter({ visible: true });
    const submit = m.getByRole('button', { name: 'อัปโหลด', exact: true });

    const DOC_ONLY = (process.env.SBH4451_ONLY ?? '').split(',').filter(Boolean); // เช่น 053,054,055
    await startClip(doc, 'TC-001');
    await openOpdSummary(doc);
    if (!DOC_ONLY.length) await soft('TC-001 (SBH-5074) Visit คลินิกตามีส่วนเอกสารเครื่องมือตา · เปิดได้', async () => {
      const chips = (await panel().locator('label, .ant-radio-button-wrapper').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
      note('TC-001', `หน้า OPD: ชิป ${chips.join(' · ')} · ปุ่ม อัปโหลดเอกสาร`);
      await markEvidence(expected(panel(), 'มีส่วนเอกสารเครื่องมือตา'));
      expect(chips.some((c) => /ทั้งหมด/.test(c))).toBe(true);
    });

    const err = async (re: RegExp) => txt(m.locator('.ant-form-item-explain-error, .ant-upload + div, [role=alert]').filter({ hasText: re }).first());
    // ข้อความและกรอบตามที่ Dev ทำ (ผู้ใช้ให้ยึดตาม Dev 22 ธ.ค.) — ช่องไฟล์ไม่มีกรอบแดง มีแค่ข้อความสีแดง
    const RED = /rgb\(2[0-9]{2}, ?(\d{1,2}|1[01]\d), ?(\d{1,2}|1[01]\d)\)/;
    for (const [tc, id, miss, wantMsg, border] of [
      ['053', 'SBH-5145', 'เครื่องมือ', 'กรุณาเลือกเครื่องมือ', '.ant-select-selector, .ant-select'],
      ['054', 'SBH-5146', 'วันเวลาที่วัด', 'กรุณาเลือกวันเวลาที่วัด', '.ant-picker'],
      ['055', 'SBH-5147', 'ไฟล์', 'กรุณาเพิ่มไฟล์อย่างน้อย 1 ไฟล์', ''],
    ] as const) {
      await openModal();
      await startClip(doc, `TC-${tc}`);
      await soft(`TC-${tc} (${id}) ไม่ระบุ ${miss} → อัปโหลดไม่ได้ + ข้อความแจ้ง`, async () => {
        if (miss !== 'เครื่องมือ') await pickDevice();
        if (miss !== 'วันเวลาที่วัด') await pickNow();
        if (miss !== 'ไฟล์') await addFiles(['IOP-V3.pdf']);
        const before = uploads.length;
        await markEvidence(clicked(submit, 'อัปโหลด'));
        await snapEvidence(doc, `TC-${tc} ก่อนกด อัปโหลด (ไม่ระบุ ${miss})`);
        await clearEvidenceMarks(doc);
        await submit.click();
        await doc.waitForTimeout(2_500);
        const msgs = (await m.getByText(/^\s*กรุณา/).filter({ visible: true }).allInnerTexts()).map((t) => t.trim());
        const color = border ? await field(miss).locator(border).first().evaluate((e) => getComputedStyle(e).borderTopColor) : 'ไม่ตรวจ (ช่องไฟล์มีแค่ข้อความ)';
        const msgLoc = m.getByText(wantMsg, { exact: true }).filter({ visible: true }).first();
        const msgColor = await msgLoc.evaluate((e) => getComputedStyle(e).color, undefined, { timeout: 5_000 }).catch(() => '-');
        note(`TC-${tc}`, `ข้อความ: ${msgs.join(' | ') || '-'} (สี ${msgColor}) · ขอบช่อง ${color} · คำขออัปโหลดที่ส่ง ${uploads.length - before} · หน้าต่างยังเปิด ${await m.isVisible()}`);
        await snapEvidence(doc, `TC-${tc} หลังกด (ไม่มีกรอบของสคริปต์)`);
        expect(msgs, 'มีข้อความแจ้งของช่องที่ขาดช่องเดียว').toEqual([wantMsg]);
        await markEvidence(expected(msgLoc, `"${wantMsg}"`));
        expect(uploads.length - before, 'ต้องไม่ส่งคำขออัปโหลด').toBe(0);
        expect(msgColor).toMatch(RED);
        if (border) expect(color, 'ขอบช่องสีแดง').toMatch(RED);
      });
    }
    if (DOC_ONLY.length) { await startClip(doc, 'after'); await doc.context().close(); finish(); return; }
    void err;

    for (const [tc, id, file, what] of [['028', 'SBH-5101', 'Report.docx', '.docx ไม่รองรับ'], ['029', 'SBH-5102', 'Big-21MB.pdf', 'ไฟล์ 21 MB เกิน 20 MB']] as const) {
      await startClip(doc, `TC-${tc}`);
      await openModal();
      await soft(`TC-${tc} (${id}) ${what} → ไม่ถูกรับเข้ารายการรอส่ง`, async () => {
        await pickDevice();
        await pickNow();
        await addFiles([file]);
        await doc.waitForTimeout(2_000);
        const names = (await pending().allInnerTexts()).map((t) => t.trim());
        const alert = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
        const alertText = await txt(alert);
        note(`TC-${tc}`, `รายการรอส่งหลังเลือก ${file}: ${names.join(' | ') || 'ว่าง'} · แจ้งเตือน: ${alertText || '-'}`);
        await markEvidence(expected(m.locator('.ant-upload-drag, .ant-upload').first(), `${file} ไม่ถูกรับ · จริง: ${names.length ? `รับเข้ารายการ (${names.join(', ')})` : 'ไม่อยู่ในรายการรอส่ง'}`));
        if (alertText) await markEvidence(alerted(alert, alertText)).catch(() => {});
        await snapEvidence(doc, `TC-${tc} หลังเลือกไฟล์`);
        expect(names.filter((n) => n.includes(file.split('.')[0])), `${file} ต้องไม่อยู่ในรายการรอส่ง`).toEqual([]);
      });
    }

    await startClip(doc, 'TC-048');
    await openModal();
    await soft('TC-048 (SBH-5140) รายการรอส่งมีชื่อ + ขนาด · กด ✕ เอาไฟล์ออก · อัปโหลดเฉพาะที่เหลือ', async () => {
      await pickDevice();
      await pickNow();
      await addFiles(['Remove-before-upload.pdf', 'Multi-1.pdf']);
      await doc.waitForTimeout(1_500);
      const before = (await pending().allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
      note('TC-048', `รายการรอส่ง: ${before.join(' | ')}`);
      const item = pending().filter({ hasText: 'Remove-before-upload' }).first();
      await item.hover();
      const del = item.locator('.anticon-delete').first();
      await markEvidence(clicked(del, 'ถังขยะ เอาออก'), { target: pending().last() });
      note('TC-048', `Expected รายการรอส่งแสดงชื่อ + ขนาด · จริง: ${before.join(' | ')}`);
      await snapEvidence(doc, 'TC-048 ก่อนกดเอาไฟล์ออก');
      await del.click();
      await doc.waitForTimeout(1_000);
      const after = (await pending().allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
      note('TC-048', `หลังเอาออก: ${after.join(' | ')}`);
      await markEvidence(expected(pending().first(), `ชื่อ + ขนาด · จริง: เหลือ ${after.join(', ')} (ไม่มีขนาดไฟล์)`));
      expect(after.some((t) => /Remove-before-upload/.test(t)), 'ไฟล์ที่กด ✕ ต้องออก').toBe(false);
      expect(after.some((t) => /Multi-1/.test(t))).toBe(true);
      expect(before.join(' '), 'รายการรอส่งต้องแสดงขนาดไฟล์').toMatch(/\d+(\.\d+)?\s*(B|KB|MB|ไบต์)/i);
      const from = uploads.length;
      await submit.click();
      await expect.poll(() => uploads.length, { timeout: 30_000 }).toBeGreaterThan(from);
      await doc.waitForTimeout(2_000);
      note('TC-048', `อัปโหลด: ${uploads.slice(from).join(' · ')}`);
      await markEvidence(expected(m, `อัปโหลดเฉพาะ Multi-1.pdf · จริง: ${uploads.slice(from).join(' · ').slice(0, 80)}`));
      expect(uploads.slice(from).every((u) => /\s2\d\d\s/.test(u)), 'อัปโหลดต้องสำเร็จ').toBe(true);
    });

    for (const [tc, id, files, what] of [['002', 'SBH-5075', ['IOP-V3.pdf'], 'อัปโหลด PDF 1 ไฟล์'], ['049', 'SBH-5141', ['Multi-1.pdf', 'Multi-2.pdf'], 'อัปโหลด 2 ไฟล์พร้อมกัน']] as const) {
      await startClip(doc, `TC-${tc}`);
      await openModal();
      await soft(`TC-${tc} (${id}) ${what} → ขึ้นในกลุ่ม Visit วันนี้`, async () => {
        await pickDevice();
        await pickNow();
        await addFiles([...files]);
        await doc.waitForTimeout(1_000);
        await markEvidence(filled(field('เครื่องมือ'), 'วัดความดันตา (IOP)'), filled(field('วันเวลาที่วัด'), 'ตอนนี้'), filled(pending().first(), files.join(', ')), clicked(submit, 'อัปโหลด'));
        await snapEvidence(doc, `TC-${tc} ก่อนกด อัปโหลด`);
        const from = uploads.length;
        await submit.click();
        await expect.poll(() => uploads.length, { timeout: 30_000 }).toBeGreaterThan(from);
        await doc.waitForTimeout(5_000);
        note(`TC-${tc}`, `อัปโหลด: ${uploads.slice(from).join(' · ')} · หน้าต่างยังเปิด ${await m.isVisible()}`);
        await markEvidence(expected(submit, 'สำเร็จ · จริง: 400 (จอไม่แจ้ง)'));
        expect(uploads.slice(from).every((u) => /\s2\d\d\s/.test(u)), 'อัปโหลดต้องสำเร็จ').toBe(true);
      });
    }
    if (await m.isVisible()) await m.getByRole('button', { name: 'ยกเลิก' }).click();
    await doc.waitForTimeout(1_000);

    // TC ที่ต้องมีไฟล์ในระบบก่อน — รายการว่างเพราะอัปโหลดไม่ได้
    for (const [tc, id, what] of [
      ['003', 'SBH-5076', 'รายการแยกกลุ่มตาม Visit'], ['004', 'SBH-5077', 'กรองตามเครื่องมือ'], ['005', 'SBH-5078', 'ประวัติไฟล์เครื่องมือเดียวกันทุก Visit'],
      ['006', 'SBH-5079', 'เปิดดู PDF'], ['007', 'SBH-5080', 'เปิดดู JPG'], ['008', 'SBH-5081', 'ลบไฟล์หลังยืนยัน'],
      ['050', 'SBH-5142', 'ปุ่มก่อนหน้า / ถัดไปในหน้าต่างดูไฟล์'], ['051', 'SBH-5143', 'ปิดหน้าต่างดูไฟล์'], ['052', 'SBH-5144', 'เปิดดูไฟล์ DICOM'],
    ] as const) {
      await startClip(doc, `TC-${tc}`);
      await soft(`TC-${tc} (${id}) ${what} — ต้องมีไฟล์ในรายการ`, async () => {
        const total = await txt(panel().getByText(/^ทั้งหมด \(\d+\)$/).first());
        note(`TC-${tc}`, `รายการเอกสาร: ${total} · ไม่มีไฟล์ให้ทดสอบเพราะอัปโหลดบน SBH Dev ได้ 400 document type not found`);
        await markEvidence(expected(panel(), `มีไฟล์ · จริง: ${total}`));
        expect(total, 'ต้องมีไฟล์ในรายการ').not.toMatch(/\(0\)/);
      });
    }
    await doc.waitForTimeout(1_500);
    await startClip(doc, 'after').catch(() => {});
    await doc.context().close().catch(() => {});
    finish();
  });

  /**
   * ผู้ป่วย จ.: Visit 1 คลินิกอายุรกรรม + Paracetamol (สั่ง → ใบยา → ชำระ → จ่ายยาจริง) → TC-034 (Visit คลินิกอื่นไม่มีเอกสารเครื่องมือตา)
   * → Visit 2 คลินิกจักษุ 519 → TC-030 (ไม่มีแจ้งเตือนยา) · Hydroxychloroquine / Chloroquine มี Stock คลังยา A แล้ว (22 ธ.ค.) → TC-026 / 027 / 033 / 035 อยู่เทส PREP-B / C / D + ALERT
   */
  test('E: Paracetamol + Visit คลินิกอื่น / คลินิกตา', { tag: ['@SBH-4451', '@SBH-4451-E', '@TC-SBH-4451-030', '@TC-SBH-4451-034'] }, async ({ page, browser }) => {
    test.setTimeout(60 * 60_000);
    const MED = { clinic: { search: 'อายุรกรรมโรคทั่วไป', name: OPD.clinic }, code: 'MED0000619', qty: '10' };
    const { hn, v: v1 } = await prepPatient(page, 'E', 1, MED.clinic);
    const st = () => readState('E').flags ?? {};
    if (!st().dispensed) {
      await useExistingOrderLayout(page);
      await openEmrCpoe(page, { hn, vn: v1.vn, en: v1.en });
      if (!st().signed) {
        await addDrugsToCart(page, [{ code: MED.code, qty: MED.qty }]);
        const sg = await signAllOrders(page);
        console.log(`  E: ส่งคำสั่ง ${JSON.stringify(sg).slice(0, 200)}`);
        setFlag('E', 'signed');
      }
      let rx = String(st().rx ?? '');
      if (!rx) {
        const r = await createPrescriptionAt(page, hn, MED.code);
        if (!r.prescriptionId) throw new Error(`สร้างใบยาไม่สำเร็จ: ${r.error}`);
        rx = r.prescriptionId;
        setFlag('E', 'rx', rx);
      }
      if (!st().paid) {
        console.log(`  E: ค่าใช้จ่าย ${(await chargeItems(page, hn, v1.vn)).join(' | ').slice(0, 160)}`);
        if ((await amountDue(page)) > 0) console.log(`  E: ชำระ ${JSON.stringify(await payAllInCash(page))}`);
        else console.log(`  E: ใบแจ้งหนี้ ${await createInvoicesOnly(page)}`);
        setFlag('E', 'paid');
      }
      await dispenseRx(page, hn, rx);
      setFlag('E', 'dispensed');
      await snapEvidence(page, 'ผู้ป่วย จ. ห้องยาจ่าย Paracetamol แล้ว');
    }
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    note('ข้อมูล', `ผู้ป่วย จ. HN ${hn} · Visit 1 ${v1.vn} คลินิก ${OPD.clinic} · PARACETAMOL 500 MG [${MED.code}] ${MED.qty} เม็ด จ่ายยาแล้ว (ใบยา ${st().rx})`);
    await gotoEmr(doc, hn, v1);
    await startClip(doc, 'TC-034');
    await soft('TC-034 (SBH-5107) Visit คลินิกอื่นไม่มีเอกสารเครื่องมือตา', async () => {
      const tabs = (await doc.getByRole('tab').allInnerTexts()).map((t) => t.trim());
      await doc.getByRole('menuitem', { name: 'file-text OPD' }).first().click();
      await doc.waitForTimeout(8_000);
      await closeSideMenu(doc);
      const up = await doc.getByRole('button', { name: /อัปโหลดเอกสาร/ }).filter({ visible: true }).count();
      const chip = await doc.getByText(/วัดความดันตา \(IOP\)/).filter({ visible: true }).count();
      note('TC-034', `แท็บ EMR: ${tabs.join(' · ')} · หน้า OPD: ปุ่มอัปโหลดเอกสารตา ${up} · ชิป IOP ${chip}`);
      await markEvidence({ target: mainOf(doc).getByText(new RegExp(OPD.clinic)).filter({ visible: true }).first() }, expected(doc.getByRole('button', { name: /เพิ่มฟอร์ม/ }).filter({ visible: true }).first().locator('xpath=ancestor::*[2]'), `ไม่มีแถบเอกสารเครื่องมือตา · จริง: ${up + chip ? 'มี' : 'ไม่มี'}`));
      expect(up + chip).toBe(0);
      expect(tabs.filter((t) => /ประวัติค่าสายตา|จักษุ/.test(t))).toEqual([]);
    });
    const { v: v2 } = await prepPatient(page, 'E', 2);
    await gotoEmr(doc, hn, v2);
    await startClip(doc, 'TC-030');
    await soft('TC-030 (SBH-5103) ยาอื่น (Paracetamol) ไม่มีกรอบแจ้งเตือนยา', async () => {
      await openOpdSummary(doc);
      const alert = doc.getByText(/chloroquin|คลอโรคว[ิี]น|retinotoxic/i).filter({ visible: true });
      const n = await alert.count();
      note('TC-030', `ข้อความที่ตรง: ${(await alert.allInnerTexts()).join(' | ').slice(0, 200) || '-'}`);
      note('TC-030', `Visit 2 ${v2.vn} คลินิกจักษุ · ข้อความแจ้งเตือนยา ${n} จุด`);
      await markEvidence(expected(doc.getByRole('button', { name: /อัปโหลดเอกสาร/ }).filter({ visible: true }).first().locator('xpath=ancestor::*[.//*[contains(text(),"ทั้งหมด (")]][2]'), `ไม่มีกรอบแจ้งเตือนยา · จริง: ${n ? 'มี' : 'ไม่มี'}`));
      expect(n).toBe(0);
    });
    await doc.waitForTimeout(1_500);
    await startClip(doc, 'after');
    await doc.context().close().catch(() => {});
    finish();
  });

  /**
   * ผู้ป่วย ข. (B) Hydroxychloroquine · ค. (C) Chloroquine · ง. (D) ทั้ง 2 ยา — Visit 1 คลินิกอายุรกรรม (Stock คลังยา A เพิ่มใน HiVentory 22 ธ.ค. 2026 Lot QA4451)
   * สั่ง → ใบยา → ชำระ → จ่ายยา = Pre-condition ของ TC-026 / 027 / 033 / 035 · ขั้นที่ทำแล้วไม่ทำซ้ำ (flags ใน state)
   */
  for (const [key, codes] of Object.entries(EYE_DRUGS)) test(`PREP-${key}: สั่ง + จ่าย ${codes.join(' + ')}`, { tag: [`@SBH-4451-PREP-${key}`] }, async ({ page }) => {
    test.setTimeout(30 * 60_000);
    const drugs = codes.map((code) => ({ code, qty: '30' }));
    const { hn, v } = await prepPatient(page, key, 1, { search: 'อายุรกรรมโรคทั่วไป', name: OPD.clinic });
    const st = () => readState(key).flags ?? {};
    console.log(`  ${key}: HN ${hn} · Visit 1 ${v.vn}`);
    if (!st().signed) {
      await useExistingOrderLayout(page);
      await openEmrCpoe(page, { hn, vn: v.vn, en: v.en });
      await addDrugsToCart(page, drugs);
      await snapEvidence(page, `${key} ยา 2 ตัวในตะกร้า`);
      console.log(`  ${key}: ส่งคำสั่ง ${JSON.stringify(await signAllOrders(page)).slice(0, 300)}`);
      setFlag(key, 'signed');
    }
    if (!st().rx) {
      const r = await createPrescriptionAt(page, hn, drugs[0].code);
      if (!r.prescriptionId) throw new Error(`สร้างใบยาไม่สำเร็จ: ${r.error}`);
      setFlag(key, 'rx', r.prescriptionId);
      await snapEvidence(page, `${key} ใบยา`);
    }
    console.log(`  ${key}: ใบยา ${st().rx}`);
    if (!st().paid) {
      console.log(`  ${key}: ค่าใช้จ่าย ${(await chargeItems(page, hn, v.vn)).join(' | ').slice(0, 300)}`);
      if ((await amountDue(page)) > 0) console.log(`  ${key}: ชำระ ${JSON.stringify(await payAllInCash(page))}`);
      else console.log(`  ${key}: ใบแจ้งหนี้ ${await createInvoicesOnly(page)}`);
      setFlag(key, 'paid');
    }
    if (!st().dispensed) {
      await dispenseRx(page, hn, String(st().rx));
      setFlag(key, 'dispensed');
      await snapEvidence(page, `${key} จ่ายยาแล้ว`);
    }
    console.log(`  ${key}: จ่ายยาแล้ว`);
  });

  /**
   * แจ้งเตือนยาที่มีผลต่อการมองเห็น (หน้า OPD ของ Visit คลินิกตา · บัญชี Doctor) — B: TC-026 · C: TC-027 · D: TC-033
   * เทียบกับใบยาจริง (GET /cortex-api/prescriptions/<id>) · ต้องรัน PREP-<key> ก่อน
   */
  for (const [key, codes] of Object.entries(EYE_DRUGS)) test(`ALERT-${key}: แจ้งเตือนยา ${codes.join(' + ')}`, { tag: ['@SBH-4451', `@SBH-4451-ALERT-${key}`] }, async ({ page, browser }) => {
    test.setTimeout(20 * 60_000);
    const st = readState(key);
    test.skip(!st.flags?.dispensed, `ต้องรัน PREP-${key} ก่อน`);
    const NAME: Record<string, string> = { MED0001028: 'HYDROXYCHLOROQUIN 200 MG TABLET', MED0000185: 'CHLOROQUINE PHOSPHATE 250 MG TABLET' };
    const hn = st.hn!;
    const rx = String(st.flags!.rx);
    const doc = await openRole(browser, 'Doctor');
    const authorization = trackAuthorization(doc);
    const { note, soft, finish } = makeRunner(doc);
    const box = doc.getByRole('alert').filter({ hasText: 'ยาที่มีผลข้างเคียงต่อการมองเห็น' }).filter({ visible: true });

    const tc = { B: ['026', 'SBH-5099'], C: ['027', 'SBH-5100'], D: ['033', 'SBH-5106'] }[key]!;
    const { v: v2 } = await prepPatient(page, key, 2);
    await gotoEmr(doc, hn, v2);
    await startClip(doc, `TC-${tc[0]}`);
    await soft(`TC-${tc[0]} (${tc[1]}) กรอบแจ้งเตือนยา ${codes.length} รายการ`, async () => {
      await openOpdSummary(doc);
      await expect(box.first()).toBeVisible({ timeout: 30_000 });
      const boxes = await box.count();
      const title = await txt(box.first().locator('.ant-alert-title'));
      const heads = (await box.first().locator('thead th').allInnerTexts()).map((t) => t.trim());
      const rows: string[][] = [];
      for (const r of await box.first().locator('tbody tr.ant-table-row').all()) rows.push((await r.locator('td').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()));
      note(`TC-${tc[0]}`, `HN ${hn} · Visit 2 ${v2.vn} · ${title} · คอลัมน์ ${heads.join(' / ')} · ${rows.map((r) => r.join(' | ')).join(' || ')}`);
      const base = new URL(doc.url()).origin;
      const res = await fetch(`${base}/cortex-api/prescriptions/${rx}`, { headers: { authorization: authorization() } });
      const raw = await res.text();
      fs.writeFileSync(path.join(DIR, `rx-${key}.json`), raw);
      expect(res.status, 'อ่านใบยาได้').toBe(200);
      const strings: string[] = [];
      const walk = (o: unknown): void => { if (typeof o === 'string') strings.push(o.replace(/\s+/g, ' ').trim()); else if (o && typeof o === 'object') Object.values(o).forEach(walk); };
      walk(JSON.parse(raw));
      expect(strings, 'ใบยาที่จ่ายจริง').toContain(rx);
      const table: { label: string; values: string[]; same: boolean }[] = [];
      for (const code of codes) {
        const row = rows.find((r) => r[0] === NAME[code]) ?? ['ไม่พบ', '-', '-', '-'];
        const rxUse = strings.find((t) => t === row[1]) ?? strings.find((t) => t.includes('รับประทาน')) ?? 'ไม่พบ';
        table.push({ label: 'ชื่อยา', values: [row[0], strings.find((t) => t === NAME[code]) ?? 'ไม่พบ'], same: row[0] === NAME[code] && strings.includes(NAME[code]) });
        table.push({ label: 'วิธีใช้ (มีขนาดต่อครั้ง)', values: [row[1], rxUse], same: row[1] === rxUse });
        // สั่ง 1 สัปดาห์ เริ่มวันนี้ = ทานมาแล้ว 0 วัน · เหลือ 6 วัน (ไม่นับวันนี้)
        table.push({ label: 'ทานมาแล้ว / คงเหลือ', values: [`${row[2]} / ${row[3]}`, 'เริ่ม 22 ธ.ค. · 1 สัปดาห์ = 0 วัน / อีก 6 วัน'], same: row[2] === '0 วัน' && row[3] === 'อีก 6 วัน' });
      }
      await markEvidence({ target: box.first() });
      await snapEvidence(doc, `${tc[0]} alert`);
      await showCompareTable(doc, `TC-${tc[0]} Expected: กรอบเดียว ${codes.length} รายการ · จริง: ${boxes} กรอบ ${rows.length} รายการ · เทียบกับใบยา ${rx}`, ['กรอบแจ้งเตือน', 'ใบยา'], table, { side: 'bottom' });
      await snapEvidence(doc, `${tc[0]} compare`);
      expect(boxes).toBe(1);
      expect(title).toContain('ผู้ป่วยอยู่ระหว่างใช้ยาที่มีผลข้างเคียงต่อการมองเห็น');
      expect(title).toContain(`${codes.length} รายการ`);
      expect(rows.length).toBe(codes.length);
      expect(table.filter((t) => !t.same).map((t) => `${t.label}: ${t.values.join(' ≠ ')}`)).toEqual([]);
    });
    await doc.waitForTimeout(1_500);
    await startClip(doc, 'after');
    await doc.context().close().catch(() => {});
    finish();
  });

  /** ผู้ป่วย ข. (ใช้ Hydroxychloroquine อยู่) Visit 3 คลินิกอายุรกรรม → ไม่มีกรอบแจ้งเตือน · เช็ค API ว่ายายัง ACTIVE (ไม่ใช่ไม่ขึ้นเพราะหมดยา) · รันหลัง ALERT-B */
  test('ALERT-OTHER: Visit คลินิกอื่นไม่มีกรอบแจ้งเตือนยา', { tag: ['@SBH-4451', '@SBH-4451-ALERT-OTHER', '@TC-SBH-4451-035'] }, async ({ page, browser }) => {
    test.setTimeout(20 * 60_000);
    const { hn, v } = await prepPatient(page, 'B', 3, { search: 'อายุรกรรมโรคทั่วไป', name: OPD.clinic });
    const doc = await openRole(browser, 'Doctor');
    const authorization = trackAuthorization(doc);
    const { note, soft, finish } = makeRunner(doc);
    await gotoEmr(doc, hn, v);
    await startClip(doc, 'TC-035');
    await soft('TC-035 (SBH-5108) ไม่มีกรอบแจ้งเตือนยา', async () => {
      await doc.getByRole('menuitem', { name: 'file-text OPD' }).first().click();
      const head = doc.locator('strong').filter({ hasText: OPD.clinic }).filter({ visible: true }).first();
      await expect(head).toBeVisible({ timeout: 60_000 });
      await closeSideMenu(doc);
      // ฟอร์ม OPD Note ขึ้น "Loading …" ช้า ~10–30 วิ และบางรอบขึ้น "ไม่สามารถแสดงฟอร์มได้" → กด ดาวน์โหลดอีกครั้ง แล้วรอนิ่ง (กันสรุปว่าไม่มีกรอบทั้งที่หน้ายังโหลด)
      const loading = doc.getByText(/Loading sbh-/).filter({ visible: true });
      const retry = doc.getByText('ดาวน์โหลดอีกครั้ง').filter({ visible: true }).first();
      let calm = 0, retried = 0, seen = false;
      for (let i = 0; i < 60 && calm < 3; i++) {
        await doc.waitForTimeout(2_000);
        if (await loading.count()) { seen = true; calm = 0; }
        else if ((await retry.isVisible().catch(() => false)) && retried < 4) { retried++; calm = 0; await retry.click().catch(() => {}); }
        else if (seen || i > 30) calm++;
      }
      note('TC-035', `ฟอร์ม OPD Note: กดโหลดใหม่ ${retried} ครั้ง · ${(await retry.isVisible().catch(() => false)) ? 'ยังแสดงไม่ได้' : 'แสดงแล้ว'}`);
      const n = await doc.getByRole('alert').filter({ hasText: /การมองเห็น/ }).filter({ visible: true }).count();
      const words = await doc.getByText(/chloroquin|คลอโรคว[ิี]น|retinopathy/i).filter({ visible: true }).count();
      const res = await fetch(`${new URL(doc.url()).origin}/cortex-api/patients/${hn}/drug-profile?statuses=ACTIVE,UNKNOWN&page=1&pageSize=50`, { headers: { authorization: authorization() } });
      const items = ((await res.json()) as { items: { medicationItemId: string; medicationName: string; status: string; endDate: string }[] }).items;
      const hcq = items.find((t) => t.medicationItemId === 'MED0001028');
      note('TC-035', `HN ${hn} · Visit 3 ${v.vn} ${OPD.clinic} · กรอบแจ้งเตือน ${n} · ข้อความชื่อยา ${words} · Drug profile ${hcq?.medicationName} ${hcq?.status} ถึง ${hcq?.endDate}`);
      await markEvidence({ target: head });
      await showCompareTable(doc, 'TC-035 Expected: ไม่มีกรอบแจ้งเตือนยาใต้หัวคลินิก', ['Expected', 'จริง'], [
        { label: 'กรอบแจ้งเตือนยา', values: ['ไม่มี', n ? `มี ${n}` : 'ไม่มี'], same: n === 0 },
        { label: 'ยาที่ผู้ป่วยกำลังใช้ (Drug profile)', values: ['HYDROXYCHLOROQUIN 200 MG TABLET · ACTIVE', `${hcq?.medicationName ?? 'ไม่พบ'} · ${hcq?.status ?? '-'}`], same: hcq?.status === 'ACTIVE' },
      ], { side: 'bottom' });
      await snapEvidence(doc, '035 no alert');
      expect(hcq?.status).toBe('ACTIVE');
      expect(n).toBe(0);
      expect(words).toBe(0);
    });
    await doc.waitForTimeout(1_500);
    await startClip(doc, 'after');
    await doc.context().close().catch(() => {});
    finish();
  });
});
