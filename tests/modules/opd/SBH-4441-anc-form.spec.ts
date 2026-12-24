import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page, Response } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { authFile } from '../../../utils/env';
import { OPD } from '../../../mock-data/bizsim-opd';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { closeRegVisit, createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM, addCoverageFirst } from '../../../mock-data/uat-er';

// SBH-4441 [GYNE] [EMR] ANC Form Nurse & Doctor — EXE SBH-5004 · HPY SBH-5005 (TC-001–022) · UHP SBH-5006 (TC-023–029) · รันบน SBH Dev (ผู้ใช้สั่ง 15 ธ.ค. 2026)
// ผู้ใช้เลือก (15 ธ.ค.): ผู้ป่วยหญิงใหม่ 3 ราย (A 2 Visit · B 1 Visit หลายแถว · C ไม่มีเลข ANC) ทิ้ง Visit ไว้ · คลินิกสูติ(ANC) เท่านั้น · Nurse ฟอร์มลงทะเบียน / Doctor ฟอร์มตรวจครรภ์
// state: .cache/4441/state-sbh-dev.json — pending ก่อนกดลงทะเบียน ไม่รู้ผล = หยุด ไม่สร้างซ้ำ

const DIR = path.resolve('.cache/4441');
fs.mkdirSync(DIR, { recursive: true });
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
type Visit = { vn: string; en: string };
type Stored = { name?: string; pending?: boolean; hn?: string; visits?: Visit[]; flags?: Record<string, boolean | string> };
const allState = (): Record<string, Stored> => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const readState = (k: string): Stored => allState()[k] ?? {};
const saveState = (k: string, v: Stored) => fs.writeFileSync(STATE, JSON.stringify({ ...allState(), [k]: { ...readState(k), ...v } }, null, 2));
const STOP = process.env.SBH4441_STOP ?? '';
export const ANC_CLINIC = { search: process.env.SBH4441_CLINIC ?? '00306', name: process.env.SBH4441_CLINIC ?? 'คลินิกสูติกรรมฝากครรภ์ทั่วไป' }; // ผู้ใช้เลือก 15 ธ.ค.: SBH Dev ไม่มี "คลินิกสูติ(ANC)" ในแผงเปิด Visit · 00306 มี Location (แผนกอายุรกรรม) ตัวเดียวในกลุ่มฝากครรภ์

// ---------- วันที่ (คำนวณจากวันที่รัน · แสดง / พิมพ์เป็น พ.ศ.) ----------
const DAY = 86_400_000;
const todayBkk = (): Date => { const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date()); return new Date(`${s}T00:00:00Z`); };
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
/** DD/MM/YYYY พ.ศ. */
export const thDate = (d: Date) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear() + 543}`;
export const gaText = (days: number) => `${Math.floor(days / 7)}W${days % 7}D`;
/** GA บนจอ (รูปแบบอาจเป็น 28W5D / 28 สัปดาห์ 5 วัน / 28+5) → จำนวนวัน */
export const gaDays = (s: string): number | null => {
  const m = /(\d+)\s*(?:W|wk|wks|สัปดาห์|\+)\s*(\d+)?/i.exec(s);
  return m ? Number(m[1]) * 7 + Number(m[2] ?? 0) : null;
};
const TODAY = todayBkk();
export const A1 = {
  lmp: addDays(TODAY, -201), // GA 28W5D
  correctedEdc: addDays(TODAY, 100), // GA 25W5D
  doctorEdc: addDays(TODAY, 70), // GA 30W0D
  vitals: { Systolic: '112', Diastolic: '72', PR: '80', RR: '18', Temp: '36.8', SpO2: '98' },
  body: { weight: '65', height: '160' },
  gpal: { G: '2', P: '1', A: '0', L: '1' },
  edcReason: 'Ultrasound',
};
/** ค่าที่แพทย์บันทึกตรวจครรภ์ผู้ป่วย A Visit 1 (TC-018) */
export const A1EXAM = {
  hof: '2/3 มากกว่า SP', fm: 'ดิ้นมากกว่า 10 ครั้งต่อวัน', pos: 'Cephalic', fhr: '140',
  us: 'Single IUP, FHB positive, CRL 6.5 cm, AFI normal', remark: 'นัดตรวจ Anomaly scan อีก 2 สัปดาห์',
};

const mainOf = (page: Page) => page.getByRole('main');
/** EMR ของ Visit (preset opdV2) */
export async function gotoEmr(page: Page, hn: string, v: Visit) {
  await page.goto(`/cortex/next/patients/${hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(mainOf(page).getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
}

/** แท็บ ANC nurse pre-assessment (คลินิกฝากครรภ์โหลดให้เอง) → กลุ่มช่อง ANC registration header */
export async function openNurseTab(page: Page): Promise<Locator> {
  const tab = page.getByRole('tab', { name: 'ANC nurse pre-assessment' }).first();
  await expect(tab, 'EMR ต้องมีแท็บ ANC nurse pre-assessment').toBeVisible({ timeout: 120_000 });
  await tab.click();
  const group = page.getByRole('group', { name: 'ANC registration header' }).filter({ visible: true }).first();
  await expect(group, 'ต้องเห็นฟอร์ม ANC Registration Header').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  return group;
}

/** ช่องแสดงผล (status) ในกลุ่ม เช่น เลข ANC / อายุครรภ์ (GA) / สถานะการฝากครรภ์ */
export const statusOf = (scope: Locator, name: string) => scope.getByRole('status', { name, exact: true }).first();

/** ช่องวันที่ (พิมพ์ DD/MM/YYYY พ.ศ. แล้ว Tab ให้ฟอร์มรับค่า) */
export async function typeDate(box: Locator, value: string) {
  await box.click();
  await box.fill('');
  await box.pressSequentially(value, { delay: 40 });
  await box.press('Tab');
}

/** ปุ่ม บันทึก หัวแผง (ข้างชื่อ preset) */
export function panelSaveButton(page: Page, title: string): Locator {
  return mainOf(page).getByText(title, { exact: true }).filter({ visible: true }).last()
    .locator('xpath=ancestor::*[.//button[normalize-space()="บันทึก"]][1]').getByRole('button', { name: 'บันทึก', exact: true }).first();
}

/** จดคำสั่งเขียน (ไม่ใช่ GET) ของ cortex-api — ไว้ดูว่าบันทึกผ่านอะไร */
export function trackWrites(page: Page): { m: string; s: number; u: string; body: string }[] {
  const list: { m: string; s: number; u: string; body: string }[] = [];
  page.on('response', async (r: Response) => {
    const m = r.request().method();
    if (m === 'GET' || !/cortex-api|graphql/.test(r.url())) return;
    list.push({ m, s: r.status(), u: r.url().replace(/^https?:\/\/[^/]+/, ''), body: (await r.text().catch(() => '')).slice(0, 600) });
  });
  return list;
}

/** เมนูขวา สร้างฟอร์ม → เลือกฟอร์ม ANC Examination (virtual list เลื่อนหา) → แผงฟอร์มทางขวา */
export async function openExamForm(page: Page): Promise<Locator> {
  const menu = page.getByRole('menuitem', { name: 'สร้างฟอร์ม' }).last();
  await expect(menu).toBeAttached({ timeout: 60_000 });
  await menu.dispatchEvent('click');
  await page.waitForTimeout(4_000);
  await page.locator('.ant-select').filter({ hasText: 'เลือก' }).last().click();
  await page.waitForTimeout(1_500);
  const opt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: /^ANC Examination$/ }).first();
  for (let i = 0; i < 80 && !(await opt.count()); i++) {
    await page.locator('.rc-virtual-list-holder').last().evaluate((el) => { el.scrollTop += 150; });
    await page.waitForTimeout(250);
  }
  await expect(opt, 'รายการฟอร์มต้องมี ANC Examination').toBeAttached();
  await opt.click();
  const form = page.getByRole('group', { name: 'ตรวจครรภ์', exact: true }).filter({ visible: true }).first();
  const gate = page.getByText('ยังไม่มีเลข ANC ที่กำลังใช้งาน').filter({ visible: true }).first();
  await expect(form.or(gate)).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(3_000);
  return form;
}
/** ปุ่ม บันทึก ของแผงสร้างฟอร์ม (แถวเดียวกับ ลบข้อมูลฉบับร่างของฉัน) */
export const examSaveButton = (page: Page): Locator =>
  page.getByRole('button', { name: 'ลบข้อมูลฉบับร่างของฉัน' }).filter({ visible: true }).first()
    .locator('xpath=ancestor::*[.//button[normalize-space()="บันทึก"]][1]').getByRole('button', { name: 'บันทึก', exact: true }).first();
export const pregnancyInfo = (page: Page) => page.getByRole('group', { name: 'ข้อมูลการตั้งครรภ์' }).filter({ visible: true }).first();
export const visitInfo = (page: Page) => page.getByRole('group', { name: 'ข้อมูลตรวจครรภ์ครั้งนี้' }).filter({ visible: true }).first();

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

/** ผู้ป่วยหญิง (key A / B / C) + Visit ใหม่ที่คลินิกสูติ(ANC) — คืน Visit ล่าสุด · ไม่สร้างซ้ำ */
async function prepPatient(page: Page, key: string, visitNo = 1): Promise<{ hn: string; v: Visit }> {
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  let s = readState(key);
  if (!s.hn) {
    if (s.pending) throw new Error(`"${s.name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
    const person = { ...newTestPatient(`SBH4441${key}`), gender: 'หญิง' as const, birthDate: '15/01/1996' };
    saveState(key, { name: `${person.firstName} ${person.familyName}`, pending: true });
    const { hn } = await registerRegPatient(page, authorization(), `SBH4441${key}`, { person, contact: true });
    saveState(key, { hn, pending: false, visits: [] });
    console.log(`  ${key}: ลงทะเบียน HN ${hn}`);
    s = readState(key);
  }
  const hn = s.hn!;
  const visits = s.visits ?? [];
  if (visits.length < visitNo && visitNo > 1 && !s.flags?.[`v${visitNo - 1}Closed`]) {
    const prev = visits[visitNo - 2];
    const msg = await closeRegVisit(page, hn, prev.vn);
    saveState(key, { flags: { ...(readState(key).flags ?? {}), [`v${visitNo - 1}Closed`]: true } });
    console.log(`  ${key}: ${msg}`);
    await snapEvidence(page, `${key} ปิด Visit ${visitNo - 1}`);
  }
  if (visits.length < visitNo) {
    await openVisitPanel(page, hn);
    if (STOP === 'options') {
      const box = page.getByRole('main').locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
      const out: string[] = [];
      for (const q of ['สูติ', 'ฝากครรภ์', 'นรีเวช', 'OB', 'ANC']) {
        await box.fill(q);
        await page.waitForTimeout(3_000);
        out.push(`"${q}": ${(await page.locator('.ant-select-dropdown:visible .ant-select-item-option').allInnerTexts()).join(' | ')}`);
      }
      for (const c of ['00302', '00303', '00304', '00305', '00306', '00309', '00310', '00311', '00413', '00301']) {
        await box.fill(c);
        await page.waitForTimeout(2_500);
        const o = page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
        if (!(await o.count())) continue;
        await o.click();
        await page.waitForTimeout(2_500);
        const r = page.getByRole('main').getByRole('row').filter({ hasText: c }).first();
        out.push(`แถว ${c}: ${(await r.innerText().catch(() => '-')).replace(/\s+/g, ' ')}`);
      }
      await page.screenshot({ path: path.join(DIR, 'clinic-rows.png') });
      fs.writeFileSync(path.join(DIR, 'clinic-options.txt'), out.join('\n'));
      throw new Error('หยุดหลังดูตัวเลือกคลินิก (SBH4441_STOP=options)');
    }
    const row = await pickClinic(page, ANC_CLINIC.search, ANC_CLINIC.name);
    await addCoverageFirst(page, OPD.coverage);
    await page.waitForTimeout(2_000);
    if (STOP === 'panel') {
      fs.writeFileSync(path.join(DIR, `panel-${key}.txt`), `row: ${(await row.innerText()).replace(/\s+/g, ' ')}\n\n${await page.getByRole('main').innerText()}`);
      await page.screenshot({ path: path.join(DIR, `panel-${key}.png`) });
      throw new Error('หยุดก่อนกดสร้าง Visit (SBH4441_STOP=panel)');
    }
    const person = { firstName: 'AUTO', familyName: s.name!.replace(/^AUTO /, ''), citizenId: '', gender: 'หญิง' as const, birthDate: '15/01/1996' };
    const created = await createVisit(page, print, { label: `SBH-4441 ${key}${visitNo}`, patient: person, hn, detail: `Walk-in คลินิกสูติ(ANC) Visit ${visitNo}` });
    saveState(key, { visits: [...visits, { vn: created.vn, en: created.ens[0] }] });
    console.log(`  ${key}: Visit ${visitNo} VN ${created.vn} · EN ${created.ens[0]} · ${created.status}`);
  }
  const v = readState(key).visits![visitNo - 1];
  return { hn, v };
}

test.describe('SBH-4441 ANC Form (SBH Dev)', () => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');

  test('PREP: ผู้ป่วยหญิง + Visit คลินิกสูติ(ANC)', { tag: ['@SBH-4441-PREP'] }, async ({ page }) => {
    test.setTimeout(30 * 60_000);
    const key = process.env.SBH4441_KEY ?? 'A';
    const visitNo = Number(process.env.SBH4441_VISIT ?? '1');
    const { hn, v } = await prepPatient(page, key, visitNo);
    await snapEvidence(page, `${key} Visit ${visitNo} พร้อม`);
    console.log(`  ${key}: HN ${hn} · ${v.vn} · ${v.en}`);
  });

  test('A Visit 1 พยาบาล: TC-001 / 003 / 004 ออกเลข ANC · EDC · GA จาก LMP (Nurse)', {
    tag: ['@SBH-4441', '@SBH-4441-A-NURSE', '@TC-SBH-4441-001', '@TC-SBH-4441-003', '@TC-SBH-4441-004'],
  }, async ({ browser }) => {
    test.setTimeout(30 * 60_000);
    const s = readState('A');
    if (!s.hn || !s.visits?.[0]) throw new Error('ยังไม่มีผู้ป่วย A / Visit 1 — รัน PREP ก่อน');
    if (s.flags?.nurseSaved) throw new Error('ผู้ป่วย A บันทึกฟอร์มพยาบาลแล้ว — ห้ามบันทึกซ้ำ');
    const v = s.visits[0];
    const nurse = await openRole(browser, 'Nurse');
    const { note, soft, finish } = makeRunner(nurse);
    const writes = trackWrites(nurse);
    const lmp = thDate(A1.lmp);
    const edc = thDate(addDays(A1.lmp, 280));
    note('ข้อมูล', `ผู้ป่วย A HN ${s.hn} · ${v.vn} · ${v.en} · คลินิก ${ANC_CLINIC.name} · บัญชี Nurse · วันที่ตรวจ ${thDate(TODAY)} · LMP ${lmp} (−201 วัน)`);
    try {
      await gotoEmr(nurse, s.hn, v);
      await startClip(nurse, 'TC-001');
      const group = await openNurseTab(nurse);
      const anc = statusOf(group, 'เลข ANC');
      await soft('TC-001 (SBH-5007) ขั้น 3 ก่อนบันทึก เลข ANC = รอออกเลขเมื่อบันทึก', async () => {
        await expect(anc).toHaveText(/รอออกเลขเมื่อบันทึก/);
        await markEvidence(expected(anc, 'ก่อนบันทึก: รอออกเลขเมื่อบันทึก'));
      });
      // สัญญาณชีพ + น้ำหนัก / ส่วนสูง (ส่วนอื่นของ preset เดียวกัน — ใช้กับ TC-007)
      const panel = nurse.getByRole('tabpanel', { name: 'ANC nurse pre-assessment' }).filter({ visible: true }).first();
      const scope = (await panel.count()) ? panel : mainOf(nurse);
      for (const [name, value] of Object.entries(A1.vitals)) await scope.getByRole('spinbutton', { name, exact: true }).filter({ visible: true }).first().fill(value);
      await scope.getByRole('spinbutton', { name: 'Weight (kg)' }).filter({ visible: true }).first().fill(A1.body.weight);
      await scope.getByRole('spinbutton', { name: 'Height', exact: true }).filter({ visible: true }).first().fill(A1.body.height);
      // G / P / A / L + LMP
      const gpalBox: Record<string, Locator> = {
        G: group.getByRole('spinbutton', { name: 'G (จำนวนการตั้งครรภ์)' }),
        P: group.getByRole('spinbutton', { name: 'P (จำนวนการคลอด)' }),
        A: group.getByRole('spinbutton', { name: 'A (จำนวนการแท้ง)' }),
        L: group.getByRole('spinbutton', { name: 'L (จำนวนบุตรที่มีชีวิต)' }),
      };
      for (const k of ['G', 'P', 'A', 'L'] as const) await gpalBox[k].fill(A1.gpal[k]);
      const lmpBox = group.getByRole('textbox', { name: 'LMP (วันแรกของประจำเดือนครั้งสุดท้าย)' });
      await typeDate(lmpBox, lmp);
      await nurse.waitForTimeout(2_000);
      const edcBox = group.getByRole('textbox', { name: 'EDC ตามรอบเดือน' });
      const ga = statusOf(group, 'อายุครรภ์ (GA)');
      await group.scrollIntoViewIfNeeded();
      await startClip(nurse, 'TC-003');
      await soft(`TC-003 (SBH-5009) EDC ตามรอบเดือน = LMP + 280 วัน (${edc})`, async () => {
        await expect(edcBox).toHaveValue(edc, { timeout: 15_000 });
        await markEvidence(filled(lmpBox, `LMP ${lmp}`), expected(edcBox, `EDC = ${edc} (LMP + 280 วัน)`));
      });
      await startClip(nurse, 'TC-004');
      const gaBefore = (await ga.innerText()).trim();
      note('TC-004', `GA บนจอหลังกรอก LMP (ก่อนบันทึก) = "${gaBefore}"`);
      await soft(`TC-004 (SBH-5010) GA จาก LMP = ${gaText(201)} (ก่อนบันทึก)`, async () => {
        await markEvidence(filled(lmpBox, `LMP ${lmp}`), expected(ga, `GA = ${gaText(201)} · จริง: ${gaBefore}`));
        expect(gaDays(gaBefore), `GA ต้อง ${gaText(201)} ได้ "${gaBefore}"`).toBe(201);
      });
      // กด บันทึก (TC-001 ขั้น 4)
      await startClip(nurse, 'TC-001-save');
      const save = panelSaveButton(nurse, 'ANC nurse pre-assessment');
      await markEvidence(
        filled(gpalBox.G, 'G 2 · P 1 · A 0 · L 1'),
        filled(lmpBox, `LMP ${lmp}`),
        clicked(save, 'บันทึก'),
      );
      await snapEvidence(nurse, 'ก่อนกด — บันทึกฟอร์มพยาบาล');
      if (STOP === 'presave') throw new Error('หยุดก่อนกดบันทึก (SBH4441_STOP=presave)');
      await clearEvidenceMarks(nurse);
      const from = writes.length;
      await save.click();
      await nurse.waitForTimeout(8_000);
      const after = writes.slice(from);
      fs.writeFileSync(path.join(DIR, 'A-nurse-save-writes.json'), JSON.stringify(after, null, 1));
      note('บันทึก', after.map((w) => `${w.m} ${w.s} ${w.u.split('?')[0]}`).join(' · ') || 'ไม่มีคำสั่งเขียน');
      if (after.some((w) => w.s < 300)) saveState('A', { flags: { ...(readState('A').flags ?? {}), nurseSaved: true } });
      await soft('TC-001 (SBH-5007) ขั้น 5 บันทึกสำเร็จ · เลข ANC รูปแบบ YY-NNNN · สถานะ กำลังฝากครรภ์', async () => {
        expect(after.filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.u} ${w.body}`), 'คำสั่งบันทึกต้องไม่ error').toEqual([]);
        const g2 = nurse.getByRole('group', { name: 'ANC registration header' }).filter({ visible: true }).first();
        const anc2 = statusOf(g2, 'เลข ANC');
        await expect(anc2).toHaveText(/\d{2}-\d{4}/, { timeout: 60_000 });
        const no = (await anc2.innerText()).trim();
        saveState('A', { flags: { ...(readState('A').flags ?? {}), ancNo: no } });
        note('TC-001', `เลข ANC = ${no} · GA หลังบันทึก = ${(await statusOf(g2, 'อายุครรภ์ (GA)').innerText()).trim()}`);
        const st = statusOf(g2, 'สถานะการฝากครรภ์');
        await markEvidence(expected(anc2, `เลข ANC ${no}`), expected(st, 'กำลังฝากครรภ์'));
        await expect(st).toHaveText(/กำลังฝากครรภ์/);
      });
      await snapEvidence(nurse, 'หลังบันทึก — ฟอร์มพยาบาล');
      fs.writeFileSync(path.join(DIR, 'A-nurse-after-save.txt'), await mainOf(nurse).innerText());
      fs.writeFileSync(path.join(DIR, 'A-nurse-after-save-aria.txt'), await mainOf(nurse).ariaSnapshot());
      await startClip(nurse, 'after');
    } finally {
      await nurse.context().close().catch(() => undefined);
    }
    finish();
  });

  test('A Visit 1 พยาบาล: TC-002 เปิดฟอร์มใหม่ G/P/A/L · TC-005 GA จาก Corrected EDC (Nurse)', {
    tag: ['@SBH-4441', '@SBH-4441-A-NURSE2', '@TC-SBH-4441-002', '@TC-SBH-4441-005'],
  }, async ({ browser }) => {
    test.setTimeout(30 * 60_000);
    const s = readState('A');
    if (!s.flags?.nurseSaved) throw new Error('ผู้ป่วย A ยังไม่ได้บันทึกฟอร์มพยาบาล — รัน A-NURSE ก่อน');
    const v = s.visits![0];
    const nurse = await openRole(browser, 'Nurse');
    const { note, soft, finish } = makeRunner(nurse);
    const writes = trackWrites(nurse);
    const cedc = thDate(A1.correctedEdc);
    note('ข้อมูล', `ผู้ป่วย A HN ${s.hn} · ${v.vn} · เลข ANC ${s.flags.ancNo} · บัญชี Nurse · วันที่ตรวจ ${thDate(TODAY)}`);
    try {
      // TC-002: ปิดฟอร์ม (โหลดหน้า EMR ใหม่) แล้วเปิดฟอร์มอีกครั้ง
      await gotoEmr(nurse, s.hn!, v);
      await startClip(nurse, 'TC-002');
      let group = await openNurseTab(nurse);
      await soft('TC-002 (SBH-5008) เปิดฟอร์มอีกครั้ง G 2 · P 1 · A 0 · L 1', async () => {
        const names: Record<string, string> = { G: 'G (จำนวนการตั้งครรภ์)', P: 'P (จำนวนการคลอด)', A: 'A (จำนวนการแท้ง)', L: 'L (จำนวนบุตรที่มีชีวิต)' };
        const got: string[] = [];
        for (const k of ['G', 'P', 'A', 'L'] as const) got.push(`${k} ${await group.getByRole('spinbutton', { name: names[k] }).inputValue()}`);
        note('TC-002', `บนจอ: ${got.join(' · ')}`);
        await markEvidence(...(['G', 'P', 'A', 'L'] as const).map((k) => expected(group.getByRole('spinbutton', { name: names[k] }), `${k} = ${A1.gpal[k]}`)));
        expect(got.join(' · ')).toBe('G 2 · P 1 · A 0 · L 1');
      });
      // TC-005: EDC ที่แก้ไข = วันตรวจ + 100 วัน + เหตุผล → บันทึก → GA 25W5D
      await startClip(nurse, 'TC-005');
      const cedcBox = group.getByRole('textbox', { name: 'EDC ที่แก้ไข' });
      const reason = group.getByRole('textbox', { name: 'เหตุผลการแก้ไข EDC' });
      await typeDate(cedcBox, cedc);
      await reason.fill(A1.edcReason);
      await nurse.waitForTimeout(2_000);
      const save = panelSaveButton(nurse, 'ANC nurse pre-assessment');
      await markEvidence(filled(cedcBox, `EDC ที่แก้ไข ${cedc}`), filled(reason, A1.edcReason), clicked(save, 'บันทึก'));
      await snapEvidence(nurse, 'ก่อนกด — บันทึก Corrected EDC');
      await clearEvidenceMarks(nurse);
      if (STOP === 'presave') throw new Error('หยุดก่อนกดบันทึก (SBH4441_STOP=presave)');
      const from = writes.length;
      await save.click();
      await nurse.waitForTimeout(8_000);
      const after = writes.slice(from);
      note('บันทึก', after.map((w) => `${w.m} ${w.s} ${w.u.split('?')[0]}`).join(' · ') || 'ไม่มีคำสั่งเขียน');
      if (after.some((w) => /\/saves$/.test(w.u.split('?')[0]) && w.s < 300)) saveState('A', { flags: { ...(readState('A').flags ?? {}), nurseEdc: true } });
      await soft(`TC-005 (SBH-5011) บันทึกสำเร็จ · GA = ${gaText(180)} จาก Corrected EDC (ไม่ใช่ ${gaText(201)} จาก LMP)`, async () => {
        expect(after.filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.u} ${w.body}`), 'คำสั่งบันทึกต้องไม่ error').toEqual([]);
        expect(after.some((w) => /\/saves$/.test(w.u.split('?')[0]) && w.s < 300), 'ต้องมีคำสั่งบันทึก (saves) สำเร็จ').toBe(true);
        group = nurse.getByRole('group', { name: 'ANC registration header' }).filter({ visible: true }).first();
        const ga = statusOf(group, 'อายุครรภ์ (GA)');
        const got = (await ga.innerText()).trim();
        note('TC-005', `GA หลังบันทึก = ${got} · EDC ที่แก้ไข = ${await group.getByRole('textbox', { name: 'EDC ที่แก้ไข' }).inputValue()}`);
        await markEvidence(expected(group.getByRole('textbox', { name: 'EDC ที่แก้ไข' }), `EDC ที่แก้ไข ${cedc}`), expected(ga, `GA = ${gaText(180)} · จริง: ${got}`));
        expect(gaDays(got), `GA ต้อง ${gaText(180)} ได้ "${got}"`).toBe(180);
      });
      await snapEvidence(nurse, 'หลังบันทึก — Corrected EDC');
      await startClip(nurse, 'after');
    } finally {
      await nurse.context().close().catch(() => undefined);
    }
    finish();
  });

  test('A Visit 1 แพทย์: TC-006 ข้อมูลการตั้งครรภ์ · TC-007 ข้อมูลตรวจครรภ์ครั้งนี้ · TC-008 แก้ Corrected EDC (Doctor)', {
    tag: ['@SBH-4441', '@SBH-4441-A-DOC1', '@TC-SBH-4441-006', '@TC-SBH-4441-007', '@TC-SBH-4441-008'],
  }, async ({ browser }) => {
    test.setTimeout(30 * 60_000);
    const s = readState('A');
    if (!s.flags?.nurseEdc) throw new Error('ผู้ป่วย A ยังไม่ได้บันทึก Corrected EDC — รัน A-NURSE2 ก่อน');
    const v = s.visits![0];
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const writes = trackWrites(doc);
    const cedc = thDate(A1.correctedEdc);
    note('ข้อมูล', `ผู้ป่วย A HN ${s.hn} · ${v.vn} · เลข ANC ${s.flags.ancNo} · บัญชี Doctor · วันที่ตรวจ ${thDate(TODAY)}`);
    try {
      await gotoEmr(doc, s.hn!, v);
      const skip67 = process.env.SBH4441_SKIP67 === '1';
      if (!skip67) await startClip(doc, 'TC-006');
      await openExamForm(doc);
      const preg = pregnancyInfo(doc);
      const anc = statusOf(preg, 'เลข ANC');
      note('ข้อมูลการตั้งครรภ์ตอนเปิดฟอร์ม', (await preg.innerText()).replace(/\s+/g, ' '));
      if (!skip67) await soft(`TC-006 (SBH-5012) เลข ANC ${s.flags.ancNo} · EDC ที่แก้ไข ${cedc} · GA ${gaText(180)} ตรงกับฟอร์มพยาบาล`, async () => {
        const text = (await preg.innerText()).replace(/\s+/g, ' ');
        const ga = statusOf(visitInfo(doc), 'อายุครรภ์ (GA)');
        const gaGot = (await ga.innerText()).trim();
        note('TC-006', `ข้อมูลการตั้งครรภ์: ${text} · GA ${gaGot}`);
        await markEvidence(expected(anc, `เลข ANC ${s.flags!.ancNo}`), expected(preg.getByText(cedc).first(), `EDC ที่แก้ไข ${cedc}`), expected(ga, `GA ${gaText(180)}`));
        await expect(anc).toHaveText(String(s.flags!.ancNo));
        expect(text).toMatch(new RegExp(`EDC ที่แก้ไข\\s*${cedc.replace(/\//g, '\\/')}`));
        expect(gaDays(gaGot)).toBe(180);
      });
      if (!skip67) await startClip(doc, 'TC-007');
      if (!skip67) await soft(`TC-007 (SBH-5013) วันที่ตรวจ ${thDate(TODAY)} · น้ำหนัก ${A1.body.weight} · BP ${A1.vitals.Systolic}/${A1.vitals.Diastolic} · BMI ตาม Body metric`, async () => {
        const info = visitInfo(doc);
        const text = (await info.innerText()).replace(/\s+/g, ' ');
        const bmiBanner = (await doc.getByText(/^\d+\.\d+$/).filter({ visible: true }).allInnerTexts()).join(' ');
        note('TC-007', `ข้อมูลตรวจครรภ์ครั้งนี้: ${text} · ตัวเลขบนแถบหัว: ${bmiBanner}`);
        await markEvidence(expected(info, `วันที่ตรวจ ${thDate(TODAY)} · น้ำหนัก 65 kg · BP 112/72 · BMI 25.39`));
        expect(text).toContain(`วันที่ตรวจ ${thDate(TODAY)}`);
        expect(text).toMatch(/น้ำหนัก\s*65\s*kg/);
        expect(text).toMatch(/BP\s*112\/72/);
        expect(text).toMatch(/BMI\s*25\.39/);
      });
      // TC-008: แก้ EDC ที่แก้ไข = วันตรวจ + 70 วัน → GA 30W0D
      const dedc = thDate(A1.doctorEdc);
      if (!readState('A').flags?.docEdc) {
        await startClip(doc, 'TC-008');
        const editBtn = preg.getByRole('button', { name: 'แก้ไข LMP / EDC' });
        await markEvidence(clicked(editBtn, 'แก้ไข LMP / EDC'));
        await editBtn.click();
        const dlg = doc.getByRole('dialog', { name: 'แก้ไข LMP / EDC' });
        await expect(dlg).toBeVisible({ timeout: 30_000 });
        const edcBox = dlg.getByRole('textbox', { name: 'EDC ที่แก้ไข' });
        const reason = dlg.getByRole('textbox', { name: 'เหตุผลการแก้ไข EDC' });
        await typeDate(edcBox, dedc);
        await reason.fill('แพทย์ยืนยัน EDC จาก Ultrasound');
        const ok = dlg.getByRole('button', { name: 'บันทึก LMP/EDC' });
        await markEvidence(filled(edcBox, `EDC ที่แก้ไข ${dedc}`), filled(reason, 'เหตุผล'), clicked(ok, 'บันทึก LMP/EDC'));
        await snapEvidence(doc, 'ก่อนกด — บันทึก LMP/EDC');
        await clearEvidenceMarks(doc);
        const from = writes.length;
        const dating = doc.waitForResponse((r) => /\/anc\/episodes\/[^/]+\/dating/.test(r.url()), { timeout: 150_000 }).catch(() => null);
        await ok.click();
        const dr = await dating;
        note('TC-008 dating', dr ? `${dr.request().method()} ${dr.status()}` : 'ไม่ได้รับคำตอบใน 150 วิ');
        await doc.waitForTimeout(4_000);
        const after = writes.slice(from);
        fs.writeFileSync(path.join(DIR, 'A-doc-edc-writes.json'), JSON.stringify(after, null, 1));
        note('TC-008 บันทึก', after.map((w) => `${w.m} ${w.s} ${w.u.split('?')[0]}`).join(' · ') || 'ไม่มีคำสั่งเขียน');
        if (after.some((w) => w.s < 300 && w.m !== 'GET' && !/graphql/.test(w.u))) saveState('A', { flags: { ...(readState('A').flags ?? {}), docEdc: true } });
        await soft(`TC-008 (SBH-5014) บันทึก LMP/EDC สำเร็จ · EDC ที่แก้ไข ${dedc} · GA ${gaText(210)}`, async () => {
          expect(after.filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.u} ${w.body}`), 'คำสั่งบันทึกต้องไม่ error').toEqual([]);
          await expect(dlg).toBeHidden({ timeout: 30_000 });
          const p2 = pregnancyInfo(doc);
          await expect(p2).toContainText(dedc, { timeout: 30_000 });
          const ga = statusOf(visitInfo(doc), 'อายุครรภ์ (GA)');
          const gaGot = (await ga.innerText()).trim();
          note('TC-008', `ข้อมูลการตั้งครรภ์: ${(await p2.innerText()).replace(/\s+/g, ' ')} · GA ${gaGot}`);
          await markEvidence(expected(p2.getByText(dedc).first(), `EDC ที่แก้ไข ${dedc}`), expected(ga, `GA ${gaText(210)} · จริง: ${gaGot}`));
          expect(gaDays(gaGot), `GA ต้อง ${gaText(210)} ได้ "${gaGot}"`).toBe(210);
        });
        await snapEvidence(doc, 'หลังบันทึก — LMP/EDC');
      } else note('TC-008', 'บันทึก LMP/EDC ไปแล้วรอบก่อน — ข้าม');

      // TC-018 ขั้น 1: บันทึกฟอร์มตรวจครรภ์ครั้งเดียว (ตรวจค่าที่บันทึกในเทส A-DOC1-VIEW)
      if (!readState('A').flags?.exam1) {
        await startClip(doc, 'TC-018');
        const form = doc.getByRole('group', { name: 'ตรวจครรภ์', exact: true }).filter({ visible: true }).first();
        const hof = form.getByRole('combobox', { name: 'ระดับยอดมดลูก (HOF)' });
        const fm = form.getByRole('combobox', { name: 'การดิ้นของทารก (FM)' });
        const pos = form.getByRole('combobox', { name: 'ท่าทารก' }).first();
        const fhr = form.getByRole('spinbutton', { name: 'เสียงหัวใจทารก (FHR) (ครั้ง/นาที)' });
        const us = form.getByRole('textbox', { name: 'ผล Ultrasound' });
        const rm = form.getByRole('textbox', { name: 'หมายเหตุ' });
        await hof.selectOption({ label: A1EXAM.hof });
        await fm.selectOption({ label: A1EXAM.fm });
        await pos.selectOption({ label: A1EXAM.pos });
        await fhr.fill(A1EXAM.fhr);
        await us.fill(A1EXAM.us);
        await rm.fill(A1EXAM.remark);
        await doc.waitForTimeout(1_500);
        const save = examSaveButton(doc);
        await form.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await markEvidence({ target: form, label: 'กรอก', note: `HOF ${A1EXAM.hof} · ${A1EXAM.fm} · ${A1EXAM.pos} · FHR ${A1EXAM.fhr} · Ultrasound · หมายเหตุ` }, clicked(save, 'บันทึก'));
        await snapEvidence(doc, 'ก่อนกด — บันทึกตรวจครรภ์ A1');
        await clearEvidenceMarks(doc);
        if (STOP === 'presave') throw new Error('หยุดก่อนกดบันทึก (SBH4441_STOP=presave)');
        const from = writes.length;
        await save.click();
        await doc.waitForTimeout(10_000);
        const after = writes.slice(from);
        fs.writeFileSync(path.join(DIR, 'A-doc-exam1-writes.json'), JSON.stringify(after, null, 1));
        note('TC-018 บันทึก', after.map((w) => `${w.m} ${w.s} ${w.u.split('?')[0]}`).join(' · ') || 'ไม่มีคำสั่งเขียน');
        if (after.some((w) => /\/saves$/.test(w.u.split('?')[0]) && w.s < 300)) saveState('A', { flags: { ...(readState('A').flags ?? {}), exam1: true } });
        await snapEvidence(doc, 'หลังกด — บันทึกตรวจครรภ์ A1');
        fs.writeFileSync(path.join(DIR, 'A-doc-after-exam1-aria.txt'), await doc.locator('body').ariaSnapshot());
        expect(after.filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.u} ${w.body}`), 'บันทึกตรวจครรภ์ต้องไม่ error').toEqual([]);
        expect(after.some((w) => /\/saves$/.test(w.u.split('?')[0]) && w.s < 300), 'ต้องมีคำสั่งบันทึก (saves) สำเร็จ').toBe(true);
      } else note('TC-018', 'บันทึกตรวจครรภ์ A1 ไปแล้วรอบก่อน — ข้าม');
      await startClip(doc, 'after');
    } finally {
      await doc.context().close().catch(() => undefined);
    }
    finish();
  });

  test('A Visit 1 แพทย์: TC-018 เปิด EMR ใหม่ ดูฟอร์มตรวจครรภ์ที่บันทึกแล้ว (Doctor · อ่านอย่างเดียว)', {
    tag: ['@SBH-4441', '@SBH-4441-A-VIEW', '@TC-SBH-4441-018'],
  }, async ({ browser }) => {
    test.setTimeout(20 * 60_000);
    const s = readState('A');
    if (!s.flags?.exam1) throw new Error('ผู้ป่วย A ยังไม่ได้บันทึกตรวจครรภ์ — รัน A-DOC1 ก่อน');
    const v = s.visits![0];
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const writes = trackWrites(doc);
    note('ข้อมูล', `ผู้ป่วย A HN ${s.hn} · ${v.vn} · เลข ANC ${s.flags.ancNo} · บัญชี Doctor · ออกจาก EMR (ปิดหน้าต่าง) แล้วเปิดใหม่`);
    try {
      await gotoEmr(doc, s.hn!, v);
      await startClip(doc, 'TC-018');
      const tab = doc.getByRole('tab', { name: 'ANC physician note' }).first();
      await expect(tab, 'EMR ต้องมีแท็บ ANC physician note').toBeVisible({ timeout: 120_000 });
      await tab.click();
      await doc.waitForTimeout(6_000);
      const panel = doc.getByRole('tabpanel', { name: 'ANC physician note' }).filter({ visible: true }).first();
      const scope = (await panel.count()) ? panel : mainOf(doc);
      fs.writeFileSync(path.join(DIR, 'A-view-aria.txt'), await scope.ariaSnapshot());
      fs.writeFileSync(path.join(DIR, 'A-view-text.txt'), await scope.innerText());
      if (STOP === 'view') { await doc.screenshot({ path: path.join(DIR, 'A-view.png') }); throw new Error('หยุดหลัง dump (SBH4441_STOP=view)'); }
      const form = scope.getByRole('group', { name: 'ตรวจครรภ์', exact: true }).first();
      const selText = (l: Locator) => l.evaluate((el) => (el as HTMLSelectElement).selectedOptions[0]?.text ?? '');
      const fields: { label: string; loc: Locator; want: string; read: (l: Locator) => Promise<string> }[] = [
        { label: 'HOF', loc: form.getByRole('combobox', { name: 'ระดับยอดมดลูก (HOF)' }), want: A1EXAM.hof, read: selText },
        { label: 'การดิ้นของทารก', loc: form.getByRole('combobox', { name: 'การดิ้นของทารก (FM)' }), want: A1EXAM.fm, read: selText },
        { label: 'ท่าทารก', loc: form.getByRole('combobox', { name: 'ท่าทารก' }).first(), want: A1EXAM.pos, read: selText },
        { label: 'FHR (ครั้ง/นาที)', loc: form.getByRole('spinbutton', { name: 'เสียงหัวใจทารก (FHR) (ครั้ง/นาที)' }), want: A1EXAM.fhr, read: (l) => l.inputValue() },
        { label: 'ผล Ultrasound', loc: form.getByRole('textbox', { name: 'ผล Ultrasound' }), want: A1EXAM.us, read: (l) => l.inputValue() },
        { label: 'หมายเหตุ', loc: form.getByRole('textbox', { name: 'หมายเหตุ' }), want: A1EXAM.remark, read: (l) => l.inputValue() },
      ];
      const preg = scope.getByRole('group', { name: 'ข้อมูลการตั้งครรภ์' }).first();
      const info = scope.getByRole('group', { name: 'ข้อมูลตรวจครรภ์ครั้งนี้' }).first();
      note('ข้อสังเกต', `ส่วนหัวของฟอร์มที่บันทึกแล้ว: ${(await preg.innerText().catch(() => '-')).replace(/\s+/g, ' ')} | ${(await info.innerText().catch(() => '-')).replace(/\s+/g, ' ')}`);
      await soft('TC-018 (SBH-5024) ค่าที่บันทึกแสดงครบหลังเปิด EMR ใหม่', async () => {
        const rows: { label: string; values: string[]; same: boolean }[] = [];
        for (const f of fields) { const got = (await f.read(f.loc)).trim(); rows.push({ label: f.label, values: [f.want, got], same: got === f.want }); }
        const bad = rows.filter((r) => !r.same).map((r) => `${r.label}: ต้องการ ${r.values[0]} · จริง ${r.values[1]}`);
        note('TC-018', bad.length ? `ไม่ตรง: ${bad.join(' | ')}` : 'ตรงครบ 6 ช่อง');
        await form.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await markEvidence(...fields.map((f) => ({ target: f.loc })), expected(scope.getByText('ANC Examination', { exact: true }).first(), 'ค่าที่บันทึกแสดงครบ 6 ช่อง'));
        await showCompareTable(doc, 'TC-018 ค่าที่บันทึก vs ฟอร์มที่เปิดใหม่', ['ค่าที่บันทึก', 'บนจอ'], rows, { side: 'right', width: '760px' });
        expect(bad, 'ค่าที่บันทึกต้องแสดงครบ').toEqual([]);
      });
      note('คำสั่งเขียน', writes.filter((w) => !/graphql/.test(w.u)).map((w) => `${w.m} ${w.s} ${w.u.split('?')[0]}`).join(' · ') || 'ไม่มี');
      await startClip(doc, 'after');
    } finally {
      await doc.context().close().catch(() => undefined);
    }
    finish();
  });

  test('B เตรียม: พยาบาลออกเลข ANC (LMP −201 วัน · EDC ที่แก้ไข +100 วัน) (Nurse)', {
    tag: ['@SBH-4441', '@SBH-4441-B-NURSE'],
  }, async ({ browser }) => {
    test.setTimeout(20 * 60_000);
    const s = readState('B');
    if (!s.hn || !s.visits?.[0]) throw new Error('ยังไม่มีผู้ป่วย B — รัน PREP (SBH4441_KEY=B) ก่อน');
    if (s.flags?.nurseSaved) throw new Error('ผู้ป่วย B บันทึกฟอร์มพยาบาลแล้ว');
    const nurse = await openRole(browser, 'Nurse');
    const writes = trackWrites(nurse);
    try {
      await gotoEmr(nurse, s.hn, s.visits[0]);
      const group = await openNurseTab(nurse);
      const panel = nurse.getByRole('tabpanel', { name: 'ANC nurse pre-assessment' }).filter({ visible: true }).first();
      const scope = (await panel.count()) ? panel : mainOf(nurse);
      for (const [name, value] of Object.entries(A1.vitals)) await scope.getByRole('spinbutton', { name, exact: true }).filter({ visible: true }).first().fill(value);
      await scope.getByRole('spinbutton', { name: 'Weight (kg)' }).filter({ visible: true }).first().fill(A1.body.weight);
      await scope.getByRole('spinbutton', { name: 'Height', exact: true }).filter({ visible: true }).first().fill(A1.body.height);
      await group.getByRole('spinbutton', { name: 'G (จำนวนการตั้งครรภ์)' }).fill('1');
      await group.getByRole('spinbutton', { name: 'P (จำนวนการคลอด)' }).fill('0');
      await group.getByRole('spinbutton', { name: 'A (จำนวนการแท้ง)' }).fill('0');
      await group.getByRole('spinbutton', { name: 'L (จำนวนบุตรที่มีชีวิต)' }).fill('0');
      await typeDate(group.getByRole('textbox', { name: 'LMP (วันแรกของประจำเดือนครั้งสุดท้าย)' }), thDate(A1.lmp));
      await typeDate(group.getByRole('textbox', { name: 'EDC ที่แก้ไข' }), thDate(A1.correctedEdc));
      await group.getByRole('textbox', { name: 'เหตุผลการแก้ไข EDC' }).fill(A1.edcReason);
      await nurse.waitForTimeout(2_000);
      await snapEvidence(nurse, 'B ก่อนบันทึกฟอร์มพยาบาล');
      const from = writes.length;
      await panelSaveButton(nurse, 'ANC nurse pre-assessment').click();
      await nurse.waitForTimeout(8_000);
      const after = writes.slice(from);
      console.log('    บันทึก:', after.map((w) => `${w.m} ${w.s} ${w.u.split('?')[0]}`).join(' · '));
      if (after.some((w) => /\/saves$/.test(w.u.split('?')[0]) && w.s < 300)) saveState('B', { flags: { ...(readState('B').flags ?? {}), nurseSaved: true } });
      const g2 = nurse.getByRole('group', { name: 'ANC registration header' }).filter({ visible: true }).first();
      await expect(statusOf(g2, 'เลข ANC')).toHaveText(/\d{2}-\d{4}/, { timeout: 60_000 });
      const no = (await statusOf(g2, 'เลข ANC').innerText()).trim();
      saveState('B', { flags: { ...(readState('B').flags ?? {}), ancNo: no } });
      console.log(`    B: เลข ANC ${no} · GA ${(await statusOf(g2, 'อายุครรภ์ (GA)').innerText()).trim()}`);
      await snapEvidence(nurse, 'B หลังบันทึกฟอร์มพยาบาล');
    } finally {
      await nurse.context().close().catch(() => undefined);
    }
  });

  test('B แพทย์: TC-008 แก้ Corrected EDC · TC-009–017 บันทึกตรวจครรภ์ทีละค่า (Doctor)', {
    tag: ['@SBH-4441', '@SBH-4441-B-DOC', ...[8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((n) => `@TC-SBH-4441-${String(n).padStart(3, '0')}`)],
  }, async ({ browser }) => {
    test.setTimeout(60 * 60_000);
    const s = readState('B');
    if (!s.flags?.ancNo) throw new Error('ผู้ป่วย B ยังไม่มีเลข ANC — รัน B-NURSE ก่อน');
    const v = s.visits![0];
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const writes = trackWrites(doc);
    doc.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') fs.appendFileSync(path.join(DIR, 'B-doc-console.txt'), `${new Date().toISOString().slice(11, 19)} ${m.type()} ${m.text().slice(0, 600)}\n`); });
    const only = (process.env.SBH4441_ONLY ?? '').split(',').filter(Boolean).map(Number);
    const run = (n: number) => !only.length || only.includes(n);
    note('ข้อมูล', `ผู้ป่วย B HN ${s.hn} · ${v.vn} · ${v.en} · เลข ANC ${s.flags.ancNo} · คลินิก ${ANC_CLINIC.name} · บัญชี Doctor · วันที่ตรวจ ${thDate(TODAY)}`);
    try {
      await gotoEmr(doc, s.hn!, v);
      await openExamForm(doc);
      // TC-008
      if (run(8) && !readState('B').flags?.docEdc) {
        const dedc = thDate(A1.doctorEdc);
        await startClip(doc, 'TC-008');
        const preg = pregnancyInfo(doc);
        const gaBefore = (await statusOf(visitInfo(doc), 'อายุครรภ์ (GA)').innerText()).trim();
        note('TC-008 ก่อนแก้', `${(await preg.innerText()).replace(/\s+/g, ' ')} · GA ${gaBefore}`);
        const editBtn = preg.getByRole('button', { name: 'แก้ไข LMP / EDC' });
        await markEvidence(expected(statusOf(visitInfo(doc), 'อายุครรภ์ (GA)'), `ก่อนแก้ GA ${gaBefore}`), clicked(editBtn, 'แก้ไข LMP / EDC'));
        await snapEvidence(doc, 'ก่อนกด — แก้ไข LMP / EDC');
        await clearEvidenceMarks(doc);
        await editBtn.click();
        const dlg = doc.getByRole('dialog', { name: 'แก้ไข LMP / EDC' });
        await expect(dlg).toBeVisible({ timeout: 30_000 });
        const edcBox = dlg.getByRole('textbox', { name: 'EDC ที่แก้ไข' });
        const reason = dlg.getByRole('textbox', { name: 'เหตุผลการแก้ไข EDC' });
        await typeDate(edcBox, dedc);
        await reason.fill('แพทย์ยืนยัน EDC จาก Ultrasound');
        const ok = dlg.getByRole('button', { name: 'บันทึก LMP/EDC' });
        await markEvidence(filled(edcBox, `EDC ที่แก้ไข ${dedc}`), filled(reason, 'เหตุผล'), clicked(ok, 'บันทึก LMP/EDC'));
        await snapEvidence(doc, 'ก่อนกด — บันทึก LMP/EDC');
        await clearEvidenceMarks(doc);
        const dating = doc.waitForResponse((r) => /\/anc\/episodes\/[^/]+\/dating/.test(r.url()), { timeout: 150_000 }).catch(() => null);
        await ok.click();
        const dr = await dating;
        note('TC-008 บันทึก', dr ? `${dr.request().method()} ${dr.status()} /anc/episodes/…/dating` : 'ไม่ได้รับคำตอบใน 150 วิ');
        if (dr && dr.status() < 300) saveState('B', { flags: { ...(readState('B').flags ?? {}), docEdc: true } });
        await soft(`TC-008 (SBH-5014) บันทึก LMP/EDC สำเร็จ · EDC ที่แก้ไข ${dedc} · GA ${gaText(210)}`, async () => {
          expect(dr?.status(), 'คำสั่งบันทึก LMP/EDC ต้องสำเร็จ').toBeLessThan(300);
          await expect(dlg).toBeHidden({ timeout: 30_000 });
          const p2 = pregnancyInfo(doc);
          await expect(p2).toContainText(dedc, { timeout: 30_000 });
          const ga = statusOf(visitInfo(doc), 'อายุครรภ์ (GA)');
          await expect.poll(async () => gaDays((await ga.innerText()).trim()), { timeout: 30_000 }).toBe(210);
          const gaGot = (await ga.innerText()).trim();
          note('TC-008', `หลังบันทึก: ${(await p2.innerText()).replace(/\s+/g, ' ')} · GA ${gaGot}`);
          await markEvidence(expected(p2.getByText(dedc).first(), `EDC ที่แก้ไข ${dedc}`), expected(ga, `GA ${gaText(210)} · จริง: ${gaGot}`));
        });
      }
      // TC-009–017 ทีละบันทึก
      const cases: { n: number; issue: string; vals: ExamVals; col: string; want: string; what: string }[] = [
        { n: 9, issue: 'SBH-5015', vals: { hof: '2/3 มากกว่า SP' }, col: 'ระดับยอดมดลูก (HOF)', want: '2/3 มากกว่า SP', what: 'HOF 2/3 มากกว่า SP' },
        { n: 10, issue: 'SBH-5016', vals: { hof: '27 ซม.' }, col: 'ระดับยอดมดลูก (HOF)', want: '27 ซม.', what: 'HOF 27 ซม.' },
        { n: 11, issue: 'SBH-5017', vals: { hof: 'ระดับสะดือ', fm: 'ดิ้นมากกว่า 10 ครั้งต่อวัน' }, col: 'การดิ้นของทารก (FM)', want: 'ดิ้นมากกว่า 10 ครั้งต่อวัน', what: 'การดิ้น ดิ้นมากกว่า 10 ครั้งต่อวัน' },
        { n: 12, issue: 'SBH-5018', vals: { pos: 'Cephalic' }, col: 'ท่าทารก', want: 'Cephalic', what: 'ท่าทารก Cephalic' },
        { n: 13, issue: 'SBH-5019', vals: { hof: 'ระดับสะดือ', fhr: '140' }, col: 'เสียงหัวใจทารก (FHR)', want: '140 ครั้ง/นาที', what: 'FHR 140' },
        { n: 14, issue: 'SBH-5020', vals: { hof: 'ระดับสะดือ', notFound: true }, col: 'เสียงหัวใจทารก (FHR)', want: 'ไม่พบ', what: 'FHR ไม่พบ' },
        { n: 15, issue: 'SBH-5021', vals: { hof: 'ระดับสะดือ', notDone: true }, col: 'เสียงหัวใจทารก (FHR)', want: 'ไม่ได้ตรวจ', what: 'FHR ไม่ได้ตรวจ' },
        { n: 16, issue: 'SBH-5022', vals: { hof: 'ระดับสะดือ', us: A1EXAM.us }, col: 'ผล Ultrasound', want: A1EXAM.us, what: 'ผล Ultrasound' },
        { n: 17, issue: 'SBH-5023', vals: { hof: 'ระดับสะดือ', remark: A1EXAM.remark, ...(process.env.SBH4441_T17_KEEPUS === '1' ? { us: A1EXAM.us } : {}) }, col: 'หมายเหตุ', want: A1EXAM.remark, what: process.env.SBH4441_T17_KEEPUS === '1' ? 'หมายเหตุ (คงผล Ultrasound เดิม)' : 'หมายเหตุ' },
      ];
      const done = new Set((readState('B').flags?.examDone as string | undefined)?.split(',').filter(Boolean) ?? []);
      for (const c of cases) {
        if (!run(c.n) || done.has(String(c.n))) continue;
        const tc = `TC-${String(c.n).padStart(3, '0')}`;
        const form = await ensureExamForm(doc, s.hn!, v);
        await clearEvidenceMarks(doc);
        await startClip(doc, tc);
        await fillExam(form, c.vals);
        const save = examSaveButton(doc);
        await form.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await markEvidence({ target: form, label: 'กรอก', note: c.what + (c.vals.hof && c.n > 10 && c.n !== 12 ? ' + HOF ระดับสะดือ' : '') }, clicked(save, 'บันทึก'));
        await snapEvidence(doc, `${tc} ก่อนกด — บันทึก`);
        await clearEvidenceMarks(doc);
        const saved = doc.waitForResponse((r) => /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url().split('?')[0]) && r.request().method() === 'POST', { timeout: 90_000 }).catch(() => null);
        await save.click();
        const res = await saved;
        note(`${tc} บันทึก`, res ? `POST saves ${res.status()}` : 'ไม่มีคำสั่งบันทึกใน 90 วิ');
        if (res && res.status() < 300) { done.add(String(c.n)); saveState('B', { flags: { ...(readState('B').flags ?? {}), examDone: [...done].join(',') } }); }
        await soft(`${tc} (${c.issue}) บันทึกสำเร็จ · แถวล่าสุด ${c.col} = ${c.want.length > 40 ? 'ข้อความที่กรอก' : c.want}`, async () => {
          expect(res?.status(), 'คำสั่งบันทึกต้องสำเร็จ').toBeLessThan(300);
          await doc.waitForTimeout(4_000);
          const t = await readFlowsheet(doc);
          fs.writeFileSync(path.join(DIR, `B-${tc}-table.json`), JSON.stringify(t, null, 1));
          note(tc, `ตาราง ${t.rows.length} แถว · แถวล่าสุด: ${t.rows[0]?.join(' | ') ?? '-'}`);
          const ci = t.head.indexOf(c.col);
          expect(ci, `ต้องมีคอลัมน์ ${c.col}`).toBeGreaterThanOrEqual(0);
          const cell = doc.getByRole('table', { name: 'ตารางติดตามการฝากครรภ์' }).filter({ visible: true }).first().getByRole('row').nth(1).getByRole('cell').nth(ci);
          await cell.scrollIntoViewIfNeeded();
          await markEvidence(expected(cell, `${c.col} = ${c.want.length > 30 ? 'ข้อความที่กรอก' : c.want} · จริง: ${(t.rows[0]?.[ci] ?? '').slice(0, 30)}`));
          expect(t.rows[0]?.[ci]).toBe(c.want);
        });
      }
      await startClip(doc, 'after');
    } finally {
      await doc.context().close().catch(() => undefined);
    }
    finish();
  });

  test('B แพทย์: TC-025–029 บันทึกไม่ได้เมื่อ FHR ผิดช่วง / ขัดกัน / ไม่กรอกผลตรวจ (Doctor)', {
    tag: ['@SBH-4441', '@SBH-4441-B-UHP', ...[25, 26, 27, 28, 29].map((n) => `@TC-SBH-4441-0${n}`)],
  }, async ({ browser }) => {
    test.setTimeout(40 * 60_000);
    const s = readState('B');
    if (!s.flags?.ancNo) throw new Error('ผู้ป่วย B ยังไม่มีเลข ANC');
    const v = s.visits![0];
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const only = (process.env.SBH4441_ONLY ?? '').split(',').filter(Boolean).map(Number);
    // คงผล Ultrasound / หมายเหตุ ที่บันทึกไว้ (ล้างช่องที่เคยบันทึกแล้วบันทึกไม่ได้ — ข้อสังเกต TC-017) · TC กำหนดเฉพาะ FHR + HOF
    const keep = { us: A1EXAM.us, remark: A1EXAM.remark };
    const cases: { n: number; issue: string; vals: ExamVals; msg: string; what: string }[] = [
      { n: 25, issue: 'SBH-5032', vals: { hof: 'ระดับสะดือ', fhr: '59', ...keep }, msg: 'FHR ต้องอยู่ระหว่าง 60-220 ครั้ง/นาที', what: 'FHR 59 + HOF ระดับสะดือ' },
      { n: 26, issue: 'SBH-5033', vals: { hof: 'ระดับสะดือ', fhr: '221', ...keep }, msg: 'FHR ต้องอยู่ระหว่าง 60-220 ครั้ง/นาที', what: 'FHR 221 + HOF ระดับสะดือ' },
      { n: 27, issue: 'SBH-5034', vals: { hof: 'ระดับสะดือ', fhr: '140', notFound: true, ...keep }, msg: 'ไม่พบเสียงหัวใจทารก ต้องไม่มีอัตราการเต้นหัวใจ', what: 'FHR 140 + ติ๊ก ไม่พบ + HOF ระดับสะดือ' },
      { n: 28, issue: 'SBH-5035', vals: { hof: 'ระดับสะดือ', fhr: '140', notDone: true, ...keep }, msg: 'ไม่ได้ตรวจเสียงหัวใจทารก ต้องไม่มีผลการตรวจเสียงหัวใจ', what: 'FHR 140 + ติ๊ก ไม่ได้ตรวจ + HOF ระดับสะดือ' },
      { n: 29, issue: 'SBH-5036', vals: {}, msg: 'กรุณาระบุผลการตรวจครรภ์อย่างน้อย 1 รายการ', what: 'ไม่กรอกทุกช่อง' },
    ];
    note('ข้อมูล', `ผู้ป่วย B HN ${s.hn} · ${v.vn} · เลข ANC ${s.flags.ancNo} · บัญชี Doctor · TC-025–028 คงผล Ultrasound / หมายเหตุที่บันทึกไว้`);
    try {
      await gotoEmr(doc, s.hn!, v);
      await openExamForm(doc);
      for (const c of cases) {
        if (only.length && !only.includes(c.n)) continue;
        const tc = `TC-0${c.n}`;
        const form = await ensureExamForm(doc, s.hn!, v);
        await clearEvidenceMarks(doc);
        const before = await readFlowsheet(doc);
        if (c.n === 27 || c.n === 28) {
          // FHR ตัวเลข + ติ๊ก ไม่พบ / ไม่ได้ตรวจ — ดูว่าหน้าจอยอมให้มีทั้งคู่ไหม (2 ทิศ) · ไม่กดบันทึกถ้าหน้าจอไม่ยอม
          const boxName = c.n === 27 ? 'ไม่พบ' : 'ไม่ได้ตรวจ';
          const fhr = form.getByRole('spinbutton', { name: 'เสียงหัวใจทารก (FHR) (ครั้ง/นาที)' });
          const box = form.getByRole('checkbox', { name: boxName });
          const fhrGroup = form.getByRole('group', { name: 'เสียงหัวใจทารก (FHR)' });
          await startClip(doc, tc);
          await fillExam(form, { hof: 'ระดับสะดือ', fhr: '140', ...keep });
          await fhrGroup.scrollIntoViewIfNeeded();
          await markEvidence(filled(fhr, 'FHR 140'));
          await snapEvidence(doc, `${tc} ขั้น 1 กรอก FHR 140`);
          await box.check();
          await doc.waitForTimeout(1_200);
          const a1 = { fhr: await fhr.inputValue(), on: await fhr.isEnabled(), box: await box.isChecked() };
          await clearEvidenceMarks(doc);
          await markEvidence(expected(fhrGroup, `ติ๊ก ${boxName} → ช่องตัวเลข "${a1.fhr || 'ว่าง'}"`));
          await snapEvidence(doc, `${tc} ขั้น 2 ติ๊ก ${boxName}`);
          // ทิศกลับ: ติ๊กอยู่แล้วพิมพ์ตัวเลข
          let a2 = { fhr: '', on: false, box: false };
          if (a1.on) {
            await clearEvidenceMarks(doc);
            await fhr.fill('140');
            await doc.waitForTimeout(1_200);
            a2 = { fhr: await fhr.inputValue(), on: await fhr.isEnabled(), box: await box.isChecked() };
            await markEvidence(expected(fhrGroup, `พิมพ์ 140 → ${boxName} ${a2.box ? 'ยังติ๊ก' : 'ถูกเอาติ๊กออก'}`));
            await snapEvidence(doc, `${tc} ขั้น 3 ติ๊กแล้วพิมพ์ 140`);
            await clearEvidenceMarks(doc);
          }
          note(tc, `กรอก 140 แล้วติ๊ก ${boxName}: FHR "${a1.fhr}" · ติ๊ก ${a1.box} | ติ๊กแล้วพิมพ์ 140: FHR "${a2.fhr}" · ติ๊ก ${a2.box}`);
          const both = (a1.fhr !== '' && a1.box) || (a2.fhr !== '' && a2.box);
          let res: Response | null = null; let shown = false;
          if (both) {
            const save = examSaveButton(doc);
            const saved = doc.waitForResponse((r) => /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url().split('?')[0]) && r.request().method() === 'POST', { timeout: 15_000 }).catch(() => null);
            await save.click();
            shown = await doc.getByText(c.msg).filter({ visible: true }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
            res = await saved;
            note(tc, `มีทั้งคู่ → กดบันทึก: ข้อความ ${shown ? 'ขึ้น' : 'ไม่ขึ้น'} · ${res ? `POST saves ${res.status()}` : 'ไม่มีคำสั่งบันทึก'}`);
          }
          if (!both) { await box.check(); await doc.waitForTimeout(1_200); }
          await soft(`${tc} (${c.issue}) FHR ตัวเลขกับ ${boxName} มีพร้อมกันไม่ได้ · บันทึกไม่ได้`, async () => {
            await markEvidence(expected(fhrGroup, both ? `มีทั้งคู่ → ข้อความ ${shown ? 'ขึ้น' : 'ไม่ขึ้น'}` : `ติ๊ก ${boxName} แล้วช่องตัวเลขว่าง (หน้าจอไม่ยอมให้มีทั้งคู่)`));
            if (both) { expect(res, 'ต้องไม่มีคำสั่งบันทึก').toBeNull(); expect(shown, `ต้องแจ้ง "${c.msg}"`).toBe(true); }
            else expect(a1.box && a1.fhr === '', 'ติ๊กแล้วช่องตัวเลขต้องว่าง').toBe(true);
          });
          // คืนฟอร์มเป็นค่าที่บันทึกไว้ (ไม่บันทึก)
          await box.uncheck().catch(() => undefined);
          continue;
        }
        await startClip(doc, tc);
        await fillExam(form, c.vals);
        const fhr = form.getByRole('spinbutton', { name: 'เสียงหัวใจทารก (FHR) (ครั้ง/นาที)' });
        const fhrNow = await fhr.inputValue();
        const fhrOn = await fhr.isEnabled();
        note(`${tc} ก่อนกด`, `FHR บนจอ "${fhrNow}" (${fhrOn ? 'กรอกได้' : 'ปิด'}) · ตาราง ${before.rows.length} แถว · แถวล่าสุด ${before.rows[0]?.join(' | ') ?? '-'}`);
        const save = examSaveButton(doc);
        await form.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await markEvidence({ target: form, label: 'กรอก', note: c.what }, clicked(save, 'บันทึก'));
        await snapEvidence(doc, `${tc} ก่อนกด — บันทึก`);
        await clearEvidenceMarks(doc);
        const saved = doc.waitForResponse((r) => /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url().split('?')[0]) && r.request().method() === 'POST', { timeout: 15_000 }).catch(() => null);
        await save.click();
        const msg = doc.getByText(c.msg, { exact: false }).filter({ visible: true }).first();
        const shown = await msg.waitFor({ timeout: 15_000 }).then(() => true, () => false);
        const res = await saved;
        const banner = await doc.getByText('การเตรียมแบบฟอร์มสิ้นสุดไม่ปกติ').filter({ visible: true }).count();
        note(tc, `ข้อความ "${c.msg}" ${shown ? 'ขึ้น' : 'ไม่ขึ้น'} · คำสั่งบันทึก ${res ? `POST saves ${res.status()}` : 'ไม่มี'}${banner ? ' · มีแถบแดง การเตรียมแบบฟอร์มสิ้นสุดไม่ปกติ' : ''}`);
        if (res && res.status() < 300) saveState('B', { flags: { ...(readState('B').flags ?? {}), [`uhp${c.n}Saved`]: true } });
        await soft(`${tc} (${c.issue}) แจ้ง "${c.msg.slice(0, 40)}" · บันทึกไม่ได้`, async () => {
          if (shown) { await msg.scrollIntoViewIfNeeded(); await markEvidence(alerted(msg, c.msg.length > 40 ? 'ข้อความแจ้งเตือน' : c.msg)); await holdForClip(doc, 2_500); }
          const after = await readFlowsheet(doc);
          note(`${tc} ตาราง`, `${after.rows.length} แถว · แถวล่าสุด ${after.rows[0]?.join(' | ') ?? '-'}`);
          expect(res, 'ต้องไม่มีคำสั่งบันทึก').toBeNull();
          expect(shown, `ต้องแจ้ง "${c.msg}"`).toBe(true);
          expect(after.rows.length, 'ตารางต้องไม่มีแถวใหม่').toBe(before.rows.length);
        });
        await snapEvidence(doc, `${tc} หลังกด — บันทึก`);
      }
      await startClip(doc, 'after');
    } finally {
      await doc.context().close().catch(() => undefined);
    }
    finish();
  });

  test('A Visit 2 พยาบาล: TC-019 เลข ANC เดิม + สัญญาณชีพ Visit 2 (Nurse)', {
    tag: ['@SBH-4441', '@SBH-4441-A2-NURSE', '@TC-SBH-4441-019'],
  }, async ({ browser }) => {
    test.setTimeout(20 * 60_000);
    const s = readState('A');
    const v = s.visits?.[1];
    if (!v) throw new Error('ยังไม่มี Visit 2 ของผู้ป่วย A');
    if (s.flags?.v2NurseSaved) throw new Error('บันทึกฟอร์มพยาบาล Visit 2 แล้ว');
    const nurse = await openRole(browser, 'Nurse');
    const { note, soft, finish } = makeRunner(nurse);
    const writes = trackWrites(nurse);
    const anc0 = String(s.flags!.ancNo);
    note('ข้อมูล', `ผู้ป่วย A HN ${s.hn} · Visit 2 ${v.vn} · ${v.en} (Visit 1 ${s.visits![0].vn} ปิดแล้ว) · เลข ANC Visit 1 = ${anc0} · บัญชี Nurse`);
    try {
      await gotoEmr(nurse, s.hn!, v);
      await startClip(nurse, 'TC-019');
      const group = await openNurseTab(nurse);
      const anc = statusOf(group, 'เลข ANC');
      await soft(`TC-019 (SBH-5025) ขั้น 3 ฟอร์มพยาบาล Visit 2 แสดงเลข ANC เดิม ${anc0}`, async () => {
        const got = (await anc.innerText()).trim();
        note('TC-019 พยาบาล', `เลข ANC บนจอ "${got}" · GA ${(await statusOf(group, 'อายุครรภ์ (GA)').innerText()).trim()} · สถานะ ${(await statusOf(group, 'สถานะการฝากครรภ์').innerText()).trim()}`);
        await markEvidence(expected(anc, `เลข ANC เดิม ${anc0} · จริง: ${got}`));
        expect(got).toBe(anc0);
      });
      const panel = nurse.getByRole('tabpanel', { name: 'ANC nurse pre-assessment' }).filter({ visible: true }).first();
      const scope = (await panel.count()) ? panel : mainOf(nurse);
      const vit = { Systolic: '116', Diastolic: '76', PR: '82', RR: '18', Temp: '36.7', SpO2: '98' };
      for (const [name, value] of Object.entries(vit)) await scope.getByRole('spinbutton', { name, exact: true }).filter({ visible: true }).first().fill(value);
      const wt = scope.getByRole('spinbutton', { name: 'Weight (kg)' }).filter({ visible: true }).first();
      await wt.fill('66');
      await scope.getByRole('spinbutton', { name: 'Height', exact: true }).filter({ visible: true }).first().fill('160');
      await nurse.waitForTimeout(1_500);
      const save = panelSaveButton(nurse, 'ANC nurse pre-assessment');
      await markEvidence(filled(scope.getByRole('spinbutton', { name: 'Systolic', exact: true }).first(), 'BP 116/76'), filled(wt, 'น้ำหนัก 66'), clicked(save, 'บันทึก'));
      await snapEvidence(nurse, 'ก่อนกด — บันทึกสัญญาณชีพ Visit 2');
      await clearEvidenceMarks(nurse);
      const from = writes.length;
      await save.click();
      await nurse.waitForTimeout(8_000);
      const after = writes.slice(from);
      note('บันทึก', after.map((w) => `${w.m} ${w.s} ${w.u.split('?')[0]}`).join(' · ') || 'ไม่มีคำสั่งเขียน');
      if (after.some((w) => /\/saves$/.test(w.u.split('?')[0]) && w.s < 300)) saveState('A', { flags: { ...(readState('A').flags ?? {}), v2NurseSaved: true } });
      await soft(`TC-019 (SBH-5025) หลังบันทึก Visit 2 เลข ANC ยังเป็น ${anc0} (ไม่ออกเลขใหม่)`, async () => {
        expect(after.filter((w) => w.s >= 400).map((w) => `${w.m} ${w.s} ${w.u}`), 'คำสั่งบันทึกต้องไม่ error').toEqual([]);
        const g2 = nurse.getByRole('group', { name: 'ANC registration header' }).filter({ visible: true }).first();
        const a2 = statusOf(g2, 'เลข ANC');
        const got = (await a2.innerText()).trim();
        note('TC-019 พยาบาลหลังบันทึก', `เลข ANC "${got}"`);
        await markEvidence(expected(a2, `เลข ANC ${anc0} · จริง: ${got}`));
        expect(got).toBe(anc0);
      });
      await snapEvidence(nurse, 'หลังบันทึก — Visit 2 พยาบาล');
      await startClip(nurse, 'after');
    } finally {
      await nurse.context().close().catch(() => undefined);
    }
    finish();
  });

  test('A Visit 2 พยาบาล: TC-019 ดูเลข ANC ใน Visit 2 (Nurse · อ่านอย่างเดียว)', {
    tag: ['@SBH-4441', '@SBH-4441-A2-NVIEW', '@TC-SBH-4441-019'],
  }, async ({ browser }) => {
    test.setTimeout(15 * 60_000);
    const s = readState('A');
    const v = s.visits![1];
    const anc0 = String(s.flags!.ancNo);
    const nurse = await openRole(browser, 'Nurse');
    const { note, soft, finish } = makeRunner(nurse);
    note('ข้อมูล', `ผู้ป่วย A HN ${s.hn} · Visit 2 ${v.vn} · ${v.en} · เลข ANC Visit 1 = ${anc0} · บัญชี Nurse · หลังบันทึกสัญญาณชีพ Visit 2 แล้ว`);
    try {
      await gotoEmr(nurse, s.hn!, v);
      await startClip(nurse, 'TC-019');
      const tab = nurse.getByRole('tab', { name: 'ANC nurse pre-assessment' }).first();
      await tab.click();
      await nurse.waitForTimeout(6_000);
      const panel = nurse.getByRole('tabpanel', { name: 'ANC nurse pre-assessment' }).filter({ visible: true }).first();
      const scope = (await panel.count()) ? panel : mainOf(nurse);
      fs.writeFileSync(path.join(DIR, 'A2-nurse-view.txt'), await scope.innerText());
      const head = scope.getByText('ANC Registration Header', { exact: true }).first();
      const no = scope.getByText(anc0, { exact: true }).filter({ visible: true }).first();
      await soft(`TC-019 (SBH-5025) ฟอร์มพยาบาล Visit 2 แสดงเลข ANC เดิม ${anc0}`, async () => {
        const has = await no.count();
        const body = (await scope.innerText()).replace(/\s+/g, ' ');
        note('TC-019 พยาบาล', has ? `พบเลข ${anc0}` : `ไม่พบเลข ${anc0} · ส่วนหัว: ${body.slice(body.indexOf('ANC Registration Header'), body.indexOf('ANC Registration Header') + 160)}`);
        if (has) await markEvidence(expected(no, `เลข ANC เดิม ${anc0}`));
        else await markEvidence(expected(head, `Expected: เลข ANC ${anc0} · จริง: ไม่แสดง`));
        expect(has, `ต้องเห็นเลข ANC ${anc0}`).toBeGreaterThan(0);
        expect(body).not.toMatch(/รอออกเลขเมื่อบันทึก/);
      });
      await startClip(nurse, 'after');
    } finally {
      await nurse.context().close().catch(() => undefined);
    }
    finish();
  });

  test('A Visit 2 แพทย์: TC-019 เลข ANC เดิม · TC-020–022 ตารางติดตาม 2 Visit (Doctor)', {
    tag: ['@SBH-4441', '@SBH-4441-A2-DOC', '@TC-SBH-4441-019', '@TC-SBH-4441-020', '@TC-SBH-4441-021', '@TC-SBH-4441-022'],
  }, async ({ browser }) => {
    test.setTimeout(30 * 60_000);
    const s = readState('A');
    const v = s.visits?.[1];
    if (!s.flags?.v2NurseSaved || !v) throw new Error('ยังไม่ได้บันทึกฟอร์มพยาบาล Visit 2');
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const anc0 = String(s.flags.ancNo);
    const V2 = { hof: '27 ซม.', fm: A1EXAM.fm, pos: A1EXAM.pos, fhr: '150' };
    note('ข้อมูล', `ผู้ป่วย A HN ${s.hn} · Visit 2 ${v.vn} · ${v.en} · เลข ANC ${anc0} · บัญชี Doctor · Visit 2 บันทึก HOF 27 ซม. · ดิ้นมากกว่า 10 ครั้งต่อวัน · Cephalic · FHR 150 (ครั้งเดียว)`);
    try {
      await gotoEmr(doc, s.hn!, v);
      await startClip(doc, 'TC-019-doc');
      await openExamForm(doc);
      const gate = doc.getByText('ยังไม่มีเลข ANC ที่กำลังใช้งาน').filter({ visible: true });
      const preg = pregnancyInfo(doc);
      await soft(`TC-019 (SBH-5025) ขั้น 4 ฟอร์มแพทย์ Visit 2 เลข ANC ${anc0} · เปิดฟอร์มตรวจครรภ์ได้ ไม่ติด Gate`, async () => {
        expect(await gate.count(), 'ต้องไม่มีกล่อง Gate').toBe(0);
        const anc = statusOf(preg, 'เลข ANC');
        const got = (await anc.innerText()).trim();
        note('TC-019 แพทย์', `${(await preg.innerText()).replace(/\s+/g, ' ')} | ${(await visitInfo(doc).innerText()).replace(/\s+/g, ' ')}`);
        await markEvidence(expected(anc, `เลข ANC ${anc0} · จริง: ${got}`), expected(doc.getByRole('group', { name: 'ตรวจครรภ์', exact: true }).filter({ visible: true }).first().getByRole('combobox', { name: 'ระดับยอดมดลูก (HOF)' }), 'กรอกผลตรวจได้'));
        expect(got).toBe(anc0);
      });
      // TC-022 ขั้น 1: จดแถว Visit 1 ก่อนบันทึก
      await startClip(doc, 'TC-020');
      const before = await readFlowsheet(doc);
      fs.writeFileSync(path.join(DIR, 'A2-table-before.json'), JSON.stringify(before, null, 1));
      note('ตารางก่อนบันทึก Visit 2', `${before.rows.length} แถว · ${before.rows.map((r) => r.join(' | ')).join(' // ')}`);
      if (!readState('A').flags?.exam2) {
        const form = doc.getByRole('group', { name: 'ตรวจครรภ์', exact: true }).filter({ visible: true }).first();
        await fillExam(form, V2);
        const save = examSaveButton(doc);
        await form.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await markEvidence({ target: form, label: 'กรอก', note: 'HOF 27 ซม. · ดิ้นมากกว่า 10 ครั้งต่อวัน · Cephalic · FHR 150' }, clicked(save, 'บันทึก'));
        await snapEvidence(doc, 'ก่อนกด — บันทึกตรวจครรภ์ Visit 2');
        await clearEvidenceMarks(doc);
        const saved = doc.waitForResponse((r) => /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url().split('?')[0]) && r.request().method() === 'POST', { timeout: 90_000 }).catch(() => null);
        await save.click();
        const res = await saved;
        note('บันทึก Visit 2', res ? `POST saves ${res.status()}` : 'ไม่มีคำสั่งบันทึก');
        if (res && res.status() < 300) saveState('A', { flags: { ...(readState('A').flags ?? {}), exam2: true } });
        expect(res?.status(), 'บันทึกตรวจครรภ์ Visit 2 ต้องสำเร็จ').toBeLessThan(300);
        await doc.waitForTimeout(5_000);
      }
      const t = await readFlowsheet(doc);
      fs.writeFileSync(path.join(DIR, 'A2-table-after.json'), JSON.stringify(t, null, 1));
      note('ตารางหลังบันทึก Visit 2', `${t.rows.length} แถว · หัว ${t.head.join(' | ')} · ${t.rows.map((r) => r.join(' | ')).join(' // ')}`);
      const table = doc.getByRole('table', { name: 'ตารางติดตามการฝากครรภ์' }).filter({ visible: true }).first();
      const title = doc.getByText(/ตารางติดตามการฝากครรภ์ \(\d+\)/).filter({ visible: true }).first();
      await soft('TC-020 (SBH-5026) หัวตาราง "ตารางติดตามการฝากครรภ์ (2)" · 2 แถวแยก Visit', async () => {
        await title.scrollIntoViewIfNeeded();
        const tt = (await title.innerText()).trim();
        await markEvidence(expected(title, `ตารางติดตามการฝากครรภ์ (2) · จริง: ${tt}`), { target: table });
        expect(tt).toContain('(2)');
        expect(t.rows.length).toBe(2);
      });
      const col = (r: string[], name: string) => r[t.head.indexOf(name)] ?? '';
      const v2row = t.rows.find((r) => /ครั้งนี้/.test(r[0])) ?? t.rows[0];
      const v1row = t.rows.find((r) => r !== v2row) ?? [];
      const exp1: Record<string, string> = { GA: '30W0D', BP: '112/72', 'น้ำหนักแม่': '65 kg', 'ระดับยอดมดลูก (HOF)': A1EXAM.hof, 'การดิ้นของทารก (FM)': A1EXAM.fm, 'ท่าทารก': A1EXAM.pos, 'เสียงหัวใจทารก (FHR)': '140 ครั้ง/นาที' };
      const exp2: Record<string, string> = { GA: '30W0D', BP: '116/76', 'น้ำหนักแม่': '66 kg', 'ระดับยอดมดลูก (HOF)': V2.hof, 'การดิ้นของทารก (FM)': V2.fm, 'ท่าทารก': V2.pos, 'เสียงหัวใจทารก (FHR)': '150 ครั้ง/นาที' };
      await startClip(doc, 'TC-021');
      await soft('TC-021 (SBH-5027) ค่าในแต่ละแถวตรงกับที่บันทึกของ Visit นั้น', async () => {
        const rows = Object.keys(exp1).flatMap((k) => [
          { label: `Visit 1 · ${k}`, values: [exp1[k], col(v1row, k)], same: col(v1row, k) === exp1[k] },
          { label: `Visit 2 · ${k}`, values: [exp2[k], col(v2row, k)], same: col(v2row, k) === exp2[k] },
        ]);
        await table.scrollIntoViewIfNeeded();
        await markEvidence(expected(table, 'ค่าของแต่ละแถว'));
        await showCompareTable(doc, 'TC-021 ค่าที่บันทึก vs ตารางติดตามการฝากครรภ์', ['ที่บันทึก', 'ในตาราง'], rows, { side: 'left', width: '820px', top: '160px' });
        await snapEvidence(doc, 'ตารางเทียบ — TC-021');
        expect(rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values.join(' vs ')}`)).toEqual([]);
      });
      await hideCompareTable(doc);
      await startClip(doc, 'TC-022');
      await soft('TC-022 (SBH-5029) แถว Visit 1 ไม่ถูกทับหลังบันทึก Visit 2', async () => {
        const b1 = before.rows.find((r) => /ครั้งนี้/.test(r[0]) === false) ?? before.rows[0] ?? [];
        const rows = t.head.slice(0, 8).map((h, i) => ({ label: `Visit 1 · ${h}`, values: [b1[i] ?? '-', v1row[i] ?? '-'], same: (b1[i] ?? '') === (v1row[i] ?? '') }));
        rows.push({ label: 'Visit 2 · HOF / FHR', values: ['27 ซม. / 150 ครั้ง/นาที', `${col(v2row, 'ระดับยอดมดลูก (HOF)')} / ${col(v2row, 'เสียงหัวใจทารก (FHR)')}`], same: col(v2row, 'ระดับยอดมดลูก (HOF)') === '27 ซม.' && col(v2row, 'เสียงหัวใจทารก (FHR)') === '150 ครั้ง/นาที' });
        await table.scrollIntoViewIfNeeded();
        await markEvidence(expected(table, 'แถว Visit 1 คงเดิม · แถว Visit 2 ค่าใหม่'));
        await showCompareTable(doc, 'TC-022 แถว Visit 1 ก่อน vs หลังบันทึก Visit 2', ['ก่อนบันทึก Visit 2', 'หลังบันทึก'], rows, { side: 'left', width: '820px', top: '160px' });
        expect(rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values.join(' vs ')}`)).toEqual([]);
      });
      await startClip(doc, 'after');
    } finally {
      await doc.context().close().catch(() => undefined);
    }
    finish();
  });

  test('C: TC-023 แพทย์ติด Gate เมื่อไม่มีเลข ANC (Doctor) · TC-024 LMP วันพรุ่งนี้บันทึกไม่ได้ (Nurse)', {
    tag: ['@SBH-4441', '@SBH-4441-C', '@TC-SBH-4441-023', '@TC-SBH-4441-024'],
  }, async ({ browser }) => {
    test.setTimeout(30 * 60_000);
    const s = readState('C');
    const v = s.visits?.[0];
    if (!s.hn || !v) throw new Error('ยังไม่มีผู้ป่วย C');
    if (s.flags?.nurseSaved) throw new Error('ผู้ป่วย C มีการบันทึกฟอร์มพยาบาลแล้ว');
    const only = (process.env.SBH4441_ONLY ?? '').split(',').filter(Boolean).map(Number);
    const tomorrow = thDate(addDays(TODAY, 1));
    // TC-023 (Doctor)
    if (!only.length || only.includes(23)) {
      const doc = await openRole(browser, 'Doctor');
      const r = makeRunner(doc);
      r.note('ข้อมูล', `ผู้ป่วย C HN ${s.hn} · ${v.vn} · ${v.en} · ยังไม่มีเลข ANC (พยาบาลยังไม่บันทึกฟอร์มลงทะเบียน) · บัญชี Doctor`);
      try {
        await gotoEmr(doc, s.hn, v);
        await startClip(doc, 'TC-023');
        await openExamForm(doc);
        const gate = doc.getByText('ยังไม่มีเลข ANC ที่กำลังใช้งาน', { exact: false }).filter({ visible: true }).first();
        await r.soft('TC-023 (SBH-5030) แสดงกล่องแจ้งยังไม่มีเลข ANC · ไม่มีช่องกรอกผลตรวจครรภ์', async () => {
          await expect(gate).toBeVisible({ timeout: 30_000 });
          const txt = (await gate.innerText()).replace(/\s+/g, ' ');
          const fields = await doc.getByRole('combobox', { name: 'ระดับยอดมดลูก (HOF)' }).filter({ visible: true }).count();
          r.note('TC-023', `ข้อความ: ${txt} · ช่อง HOF ที่เห็น ${fields}`);
          await markEvidence(expected(gate, 'กล่องแจ้งให้พยาบาลเปิดเลข ANC ก่อน'));
          expect(txt).toContain('กรุณาให้พยาบาลเปิดเลข ANC ก่อนทำการตรวจครรภ์');
          expect(fields, 'ต้องไม่มีช่องกรอกผลตรวจ').toBe(0);
        });
        await startClip(doc, 'after');
      } finally {
        await doc.context().close().catch(() => undefined);
      }
      r.finish();
    }
    // TC-024 (Nurse)
    if (!only.length || only.includes(24)) {
      const nurse = await openRole(browser, 'Nurse');
      const r = makeRunner(nurse);
      r.note('ข้อมูล', `ผู้ป่วย C HN ${s.hn} · ${v.vn} · บัญชี Nurse · วันนี้ ${thDate(TODAY)} · LMP ที่กรอก ${tomorrow} (พรุ่งนี้)`);
      try {
        await gotoEmr(nurse, s.hn, v);
        await startClip(nurse, 'TC-024');
        const group = await openNurseTab(nurse);
        await group.getByRole('spinbutton', { name: 'G (จำนวนการตั้งครรภ์)' }).fill('1');
        await group.getByRole('spinbutton', { name: 'P (จำนวนการคลอด)' }).fill('0');
        await group.getByRole('spinbutton', { name: 'A (จำนวนการแท้ง)' }).fill('0');
        await group.getByRole('spinbutton', { name: 'L (จำนวนบุตรที่มีชีวิต)' }).fill('0');
        const lmp = group.getByRole('textbox', { name: 'LMP (วันแรกของประจำเดือนครั้งสุดท้าย)' });
        await typeDate(lmp, tomorrow);
        await nurse.waitForTimeout(1_500);
        const save = panelSaveButton(nurse, 'ANC nurse pre-assessment');
        await markEvidence(filled(group.getByRole('spinbutton', { name: 'G (จำนวนการตั้งครรภ์)' }), 'G 1 · P 0 · A 0 · L 0'), filled(lmp, `LMP ${tomorrow} (พรุ่งนี้)`), clicked(save, 'บันทึก'));
        await snapEvidence(nurse, 'ก่อนกด — บันทึก LMP พรุ่งนี้');
        await clearEvidenceMarks(nurse);
        const saved = nurse.waitForResponse((x) => /\/clinical-form-groups\/[^/]+\/saves$/.test(x.url().split('?')[0]) && x.request().method() === 'POST', { timeout: 20_000 }).catch(() => null);
        await save.click();
        const msg = nurse.getByText('LMP ต้องไม่เกินวันนี้').filter({ visible: true }).first();
        const shown = await msg.waitFor({ timeout: 20_000 }).then(() => true, () => false);
        const res = await saved;
        r.note('TC-024', `ข้อความ ${shown ? 'ขึ้น' : 'ไม่ขึ้น'} · ${res ? `POST saves ${res.status()}` : 'ไม่มีคำสั่งบันทึก'}`);
        if (res && res.status() < 300) saveState('C', { flags: { ...(readState('C').flags ?? {}), nurseSaved: true } });
        await r.soft('TC-024 (SBH-5031) แจ้ง "LMP ต้องไม่เกินวันนี้" · บันทึกไม่ได้ · เลข ANC ยังรอออกเลข', async () => {
          const anc = statusOf(nurse.getByRole('group', { name: 'ANC registration header' }).filter({ visible: true }).first(), 'เลข ANC');
          const ancTxt = (await anc.innerText().catch(() => '-')).trim();
          r.note('TC-024 เลข ANC', ancTxt);
          const marks = [expected(anc, `เลข ANC ${ancTxt}`)];
          if (shown) marks.unshift(alerted(msg, 'LMP ต้องไม่เกินวันนี้'));
          await markEvidence(...marks);
          expect(shown, 'ต้องแจ้ง LMP ต้องไม่เกินวันนี้').toBe(true);
          expect(res, 'ต้องไม่มีคำสั่งบันทึก').toBeNull();
          expect(ancTxt).toMatch(/รอออกเลขเมื่อบันทึก/);
        });
        await startClip(nurse, 'after');
      } finally {
        await nurse.context().close().catch(() => undefined);
      }
      r.finish();
    }
  });

  // ---------- Retest การ์ดบั๊ก SBH-5053 (ผู้ป่วย key R · 3 Visit) ----------
  // ลำดับ: PREP (KEY=R VISIT=1) → @SBH-5053-ANC → @SBH-5053-BUG1 → PREP VISIT=2 → @SBH-5053-BUG2 (VISIT=2 กรอกสัญญาณชีพ) → PREP VISIT=3 → @SBH-5053-BUG2 (VISIT=3 ไม่กรอก)
  test('SBH-5053 เตรียม: พยาบาลออกเลข ANC Visit 1 (Nurse)', { tag: ['@SBH-5053-ANC'] }, async ({ browser }) => {
    test.setTimeout(15 * 60_000);
    const s = readState('R');
    if (!s.hn || !s.visits?.[0]) throw new Error('ยังไม่มีผู้ป่วย R — รัน PREP (SBH4441_KEY=R) ก่อน');
    if (s.flags?.ancNo) throw new Error(`ผู้ป่วย R มีเลข ANC ${s.flags.ancNo} แล้ว`);
    const nurse = await openRole(browser, 'Nurse');
    try {
      await gotoEmr(nurse, s.hn, s.visits[0]);
      const group = await openNurseTab(nurse);
      for (const [name, value] of [['G (จำนวนการตั้งครรภ์)', '1'], ['P (จำนวนการคลอด)', '0'], ['A (จำนวนการแท้ง)', '0'], ['L (จำนวนบุตรที่มีชีวิต)', '0']]) await group.getByRole('spinbutton', { name }).fill(value);
      await typeDate(group.getByRole('textbox', { name: 'LMP (วันแรกของประจำเดือนครั้งสุดท้าย)' }), thDate(A1.lmp));
      await fillVitals(nurse, A1.vitals, A1.body.weight);
      await waitServerClock(nurse);
      const saved = waitSaves(nurse);
      await panelSaveButton(nurse, 'ANC nurse pre-assessment').click();
      const res = await saved;
      expect(res?.status(), 'บันทึกฟอร์มพยาบาล Visit 1 ต้องสำเร็จ').toBeLessThan(300);
      const anc = statusOf(nurse.getByRole('group', { name: 'ANC registration header' }).filter({ visible: true }).first(), 'เลข ANC');
      await expect(anc).toHaveText(/\d{2}-\d{4}/, { timeout: 60_000 });
      const no = (await anc.innerText()).trim();
      saveState('R', { flags: { ...(readState('R').flags ?? {}), ancNo: no } });
      console.log(`    R: HN ${s.hn} · ${s.visits[0].vn} · เลข ANC ${no}`);
      await snapEvidence(nurse, 'R Visit 1 ได้เลข ANC');
    } finally {
      await nurse.context().close().catch(() => undefined);
    }
  });

  test('SBH-5053 ข้อ 1: แพทย์ลบผล Ultrasound ที่บันทึกแล้ว แล้วบันทึกได้ (Doctor)', { tag: ['@SBH-5053-BUG1'] }, async ({ browser }) => {
    test.setTimeout(25 * 60_000);
    const s = readState('R');
    if (!s.flags?.ancNo) throw new Error('ผู้ป่วย R ยังไม่มีเลข ANC — รัน @SBH-5053-ANC ก่อน');
    const visitNo = Number(process.env.SBH4441_VISIT ?? '1');
    const v = s.visits![visitNo - 1];
    const doc = await openRole(browser, 'Doctor');
    const { note, soft, finish } = makeRunner(doc);
    const remark = 'ลบผล Ultrasound (Retest SBH-5053)';
    const US = 'ผล Ultrasound';
    note('ข้อมูล', `ผู้ป่วย R HN ${s.hn} · ${v.vn} · ${v.en} · เลข ANC ${s.flags.ancNo} · บัญชี Doctor`);
    // แถว "ครั้งนี้" = Visit ที่กำลังตรวจ (ลำดับแถวเรียงเก่า → ใหม่ ห้ามใช้แถวแรก)
    const rowCell = async (col: string) => {
      const table = doc.getByRole('table', { name: 'ตารางติดตามการฝากครรภ์' }).filter({ visible: true }).first();
      const head = (await table.getByRole('columnheader').allInnerTexts()).map((x) => x.trim());
      const ci = head.indexOf(col);
      expect(ci, `ตารางติดตามต้องมีคอลัมน์ ${col}`).toBeGreaterThanOrEqual(0);
      const row = table.getByRole('row').filter({ hasText: 'ครั้งนี้' });
      expect(await row.count(), 'ต้องมีแถว "ครั้งนี้" 1 แถว').toBe(1);
      const cell = row.getByRole('cell').nth(ci);
      return { cell, badge: row.getByText('ครั้งนี้', { exact: true }).first(), text: (await cell.innerText()).replace(/\s+/g, ' ').trim() };
    };
    try {
      await gotoEmr(doc, s.hn!, v);
      await openExamForm(doc);
      // เตรียม: บันทึกผล Ultrasound ก่อน 1 ครั้ง
      if (!s.flags[`v${visitNo}UsSaved`]) {
        await fillExam(await ensureExamForm(doc, s.hn!, v), { hof: 'ระดับสะดือ', us: A1EXAM.us });
        await waitServerClock(doc);
        const first = waitSaves(doc);
        await examSaveButton(doc).click();
        const r0 = await first;
        if (!r0 || r0.status() >= 400) note('เตรียม — บันทึกผล Ultrasound', r0 ? `POST saves ${r0.status()} ${(await r0.text().catch(() => '')).slice(0, 300)}` : 'ไม่มีคำสั่งบันทึก');
        expect(r0?.status(), 'เตรียม: บันทึกผล Ultrasound ครั้งแรกต้องสำเร็จ').toBeLessThan(300);
        saveState('R', { flags: { ...(readState('R').flags ?? {}), [`v${visitNo}UsSaved`]: true } });
        await doc.waitForTimeout(4_000);
        await gotoEmr(doc, s.hn!, v);
        await openExamForm(doc);
      }
      const form = await ensureExamForm(doc, s.hn!, v);
      const us = form.getByRole('textbox', { name: US });
      const rm = form.getByRole('textbox', { name: 'หมายเหตุ' });
      await expect(us, 'เปิดฟอร์มใหม่ต้องเห็นผล Ultrasound ที่บันทึกไว้').toHaveValue(A1EXAM.us, { timeout: 30_000 });
      await startClip(doc, 'BUG1');
      await us.scrollIntoViewIfNeeded();
      await markEvidence(expected(us, 'ผล Ultrasound ที่บันทึกไว้แล้ว'));
      await snapEvidence(doc, 'ก่อนลบ — มีผล Ultrasound');
      await holdForClip(doc, 2_000);
      await clearEvidenceMarks(doc);
      await us.fill('');
      await rm.fill(remark);
      await doc.waitForTimeout(1_500);
      const save = examSaveButton(doc);
      await markEvidence(filled(us, 'ลบให้ว่าง'), filled(rm, 'หมายเหตุ'), clicked(save, 'บันทึก'));
      await snapEvidence(doc, 'ก่อนกด — บันทึก');
      await clearEvidenceMarks(doc);
      await waitServerClock(doc);
      const bad = doc.getByText('ไม่ได้บันทึกข้อมูลทางคลินิก').filter({ visible: true }).first();
      const saved = waitSaves(doc);
      await save.click();
      const res = await Promise.race([saved, bad.waitFor({ timeout: 90_000 }).then(() => 'แจ้งเตือน' as const, () => saved)]);
      const blocked = await bad.isVisible();
      note('ข้อ 1 บันทึก', res && typeof res !== 'string' ? `POST saves ${res.status()}` : 'ไม่มีคำสั่งบันทึก');
      if (blocked) note('ข้อ 1 ข้อความบนจอ', (await bad.locator('xpath=ancestor-or-self::*[self::div or self::section][1]').innerText()).replace(/\s+/g, ' ').slice(0, 400));
      await soft('SBH-5053 ข้อ 1 ลบผล Ultrasound แล้วบันทึกได้', async () => {
        if (blocked) await markEvidence(alerted(bad, 'บันทึกได้ · จริง: ไม่ได้บันทึก'));
        expect(blocked, 'ต้องไม่ขึ้น "ไม่ได้บันทึกข้อมูลทางคลินิก"').toBe(false);
        expect(res && typeof res !== 'string' ? res.status() : 0, 'คำสั่งบันทึกต้องสำเร็จ').toBe(200);
        const ok = doc.getByText('บันทึกข้อมูลทางคลินิกและเชื่อมโยงกลุ่มแล้ว').filter({ visible: true }).first();
        await expect(ok).toBeVisible({ timeout: 30_000 });
        await markEvidence(alerted(ok, 'บันทึกสำเร็จ'), expected(us, 'ว่าง'));
        await snapEvidence(doc, 'หลังกด — บันทึกสำเร็จ');
        await clearEvidenceMarks(doc);
        // ตารางโหลดใหม่หลังบันทึก — ระหว่างนั้นไม่มีหัวคอลัมน์
        await expect.poll(async () => rowCell('หมายเหตุ').then((x) => x.text, () => 'ตารางยังไม่พร้อม'), { timeout: 60_000 }).toBe(remark);
        const { cell, badge, text } = await rowCell(US);
        note('ข้อ 1 ตาราง', `แถว "ครั้งนี้" ${US} = "${text}"`);
        await cell.scrollIntoViewIfNeeded();
        await markEvidence({ target: cell, label: 'Expected', note: 'ว่าง' }, badge);
        expect(text, 'ผล Ultrasound ของแถวต้องว่าง').toMatch(/^[-–—]?$/);
      });
      await clearEvidenceMarks(doc);
      if (!blocked) {
        await startClip(doc, 'gap');
        await gotoEmr(doc, s.hn!, v);
        await openExamForm(doc);
        const f2 = await ensureExamForm(doc, s.hn!, v);
        await startClip(doc, 'BUG1-reopen');
        await soft('SBH-5053 ข้อ 1 เปิดฟอร์มใหม่ ผล Ultrasound ยังว่าง', async () => {
          const u2 = f2.getByRole('textbox', { name: US });
          const r2 = f2.getByRole('textbox', { name: 'หมายเหตุ' });
          await expect(r2).toHaveValue(remark, { timeout: 30_000 });
          await u2.scrollIntoViewIfNeeded();
          await markEvidence(expected(u2, 'ว่าง'), expected(r2, 'หมายเหตุที่บันทึก'));
          expect(await u2.inputValue()).toBe('');
        });
      }
      await startClip(doc, 'after');
    } finally {
      await doc.context().close().catch(() => undefined);
    }
    finish();
  });

  test('SBH-5053 ข้อ 2: พยาบาลบันทึกใน Visit ถัดไป ส่วน ANC Registration Header ไม่หาย (Nurse)', { tag: ['@SBH-5053-BUG2'] }, async ({ browser }) => {
    test.setTimeout(20 * 60_000);
    const visitNo = Number(process.env.SBH4441_VISIT ?? '2');
    const withVitals = visitNo === 2; // Visit 2 = กรอกสัญญาณชีพ · Visit 3 = กดบันทึกโดยไม่กรอก
    const s = readState('R');
    const v = s.visits?.[visitNo - 1];
    if (visitNo < 2 || !v || !s.flags?.ancNo) throw new Error(`ผู้ป่วย R ยังไม่มี Visit ${visitNo} / เลข ANC`);
    if (s.flags[`v${visitNo}NurseSaved`]) throw new Error(`Visit ${visitNo} กดบันทึกแล้ว — ห้ามใช้ซ้ำ (อาการเกิดกับการบันทึกครั้งแรกของ Visit)`);
    const anc0 = String(s.flags.ancNo);
    const how = withVitals ? 'กรอกสัญญาณชีพ' : 'ไม่กรอกอะไร';
    const nurse = await openRole(browser, 'Nurse');
    const { note, soft, finish } = makeRunner(nurse);
    note('ข้อมูล', `ผู้ป่วย R HN ${s.hn} · Visit ${visitNo} ${v.vn} · ${v.en} · เลข ANC เดิม ${anc0} · ${how} · บัญชี Nurse`);
    const panel = nurse.getByRole('tabpanel', { name: 'ANC nurse pre-assessment' }).filter({ visible: true }).first();
    const checkHeader = async () => {
      const scope = (await panel.count()) ? panel : mainOf(nurse);
      const title = scope.getByText('ANC Registration Header', { exact: true }).filter({ visible: true }).first();
      await expect(title).toBeVisible({ timeout: 60_000 });
      await title.scrollIntoViewIfNeeded();
      const anc = scope.getByText(anc0, { exact: true }).filter({ visible: true }).first(); // โหมดอ่านเป็นข้อความ ไม่ใช่ role=status
      const ok = await anc.waitFor({ timeout: 20_000 }).then(() => true, () => false);
      const got = ok ? (await anc.innerText()).trim() : 'ไม่แสดง';
      const edit = scope.getByRole('button', { name: 'แก้ไข LMP / EDC' }).filter({ visible: true }).first();
      const end = scope.getByRole('button', { name: 'สิ้นสุดการฝากครรภ์' }).filter({ visible: true }).first();
      const buttons = [await edit.isVisible(), await end.isVisible()];
      note(`ข้อ 2 (${how})`, `เลข ANC "${got}" · ปุ่ม แก้ไข LMP / EDC ${buttons[0] ? 'มี' : 'ไม่มี'} · สิ้นสุดการฝากครรภ์ ${buttons[1] ? 'มี' : 'ไม่มี'}`);
      if (ok) await markEvidence(expected(title, `เลข ANC ${anc0} · จริง: ${got}`), anc, ...[edit, end].filter((_, i) => buttons[i]));
      else await markEvidence(expected(title, `เลข ANC ${anc0} · จริง: ไม่แสดง`));
      expect(got).toBe(anc0);
      expect(buttons, 'ต้องมีปุ่ม แก้ไข LMP / EDC และ สิ้นสุดการฝากครรภ์').toEqual([true, true]);
    };
    try {
      await gotoEmr(nurse, s.hn!, v);
      await nurse.getByRole('tab', { name: 'ANC nurse pre-assessment' }).first().click({ timeout: 120_000 });
      await expect(mainOf(nurse).getByText('ANC Registration Header', { exact: true }).filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 }); // Visit ถัดไปเป็นโหมดอ่าน ไม่มี group ให้ openNurseTab รอ
      await nurse.waitForTimeout(5_000);
      const clip = withVitals ? 'BUG2-vitals' : 'BUG2-empty';
      await startClip(nurse, clip);
      const before = await soft(`SBH-5053 ข้อ 2 ก่อนบันทึก Visit ${visitNo} เห็นเลข ANC เดิม`, checkHeader);
      await clearEvidenceMarks(nurse);
      if (!before) throw new Error('ก่อนกดบันทึกยังไม่เห็นเลข ANC เดิม — ไม่ตรง Pre-condition ของบั๊ก หยุดก่อนกดบันทึก');
      const save = panelSaveButton(nurse, 'ANC nurse pre-assessment');
      if (withVitals) {
        const bp = await fillVitals(nurse, { Systolic: '116', Diastolic: '76', PR: '82', RR: '18', Temp: '36.7', SpO2: '98' }, '66');
        await markEvidence({ target: bp, label: 'กรอก', note: 'สัญญาณชีพ' }, clicked(save, 'บันทึก'));
      } else await markEvidence(clicked(save, 'บันทึก โดยไม่กรอก'));
      await snapEvidence(nurse, 'ก่อนกด — บันทึก');
      await clearEvidenceMarks(nurse);
      await waitServerClock(nurse);
      const saved = waitSaves(nurse);
      await save.click();
      const res = await saved;
      note(`ข้อ 2 (${how}) บันทึก`, res ? `POST saves ${res.status()}${res.status() >= 400 ? ` ${(await res.text().catch(() => '')).slice(0, 300)}` : ''}` : 'ไม่มีคำสั่งบันทึกใน 90 วิ');
      if (res && res.status() < 300) saveState('R', { flags: { ...(readState('R').flags ?? {}), [`v${visitNo}NurseSaved`]: true } });
      await nurse.waitForTimeout(5_000);
      await soft(`SBH-5053 ข้อ 2 หลังบันทึก (${how}) ส่วนหัว ANC ไม่หาย`, async () => {
        expect(res?.status(), 'คำสั่งบันทึกต้องสำเร็จ').toBe(200);
        await checkHeader();
      });
      await clearEvidenceMarks(nurse);
      await startClip(nurse, 'gap');
      await gotoEmr(nurse, s.hn!, v);
      await nurse.getByRole('tab', { name: 'ANC nurse pre-assessment' }).first().click({ timeout: 120_000 });
      await nurse.waitForTimeout(6_000);
      await startClip(nurse, `${clip}-reopen`);
      await soft('SBH-5053 ข้อ 2 เปิดหน้าใหม่ ส่วนหัว ANC ยังอยู่', checkHeader);
      await clearEvidenceMarks(nurse);
      await startClip(nurse, 'after');
    } finally {
      await nurse.context().close().catch(() => undefined);
    }
    finish();
  });
});

/** รอคำสั่งบันทึกฟอร์ม (POST clinical-form-groups/…/saves) — เรียกก่อนกดบันทึก · ไม่มาใน 90 วิ = null */
const waitSaves = (page: Page): Promise<Response | null> =>
  page.waitForResponse((r) => /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url().split('?')[0]) && r.request().method() === 'POST', { timeout: 90_000 }).catch(() => null);
/**
 * นาฬิกาเครื่องเทสเร็วกว่าเซิร์ฟเวอร์ → clinicalTime ของฟอร์มเป็นอนาคต → POST saves ได้ 400 INVALID_SNAPSHOT (22 ธ.ค. 2026 เครื่องเร็ว 39.6 วิ)
 * วัดจาก header Date แล้วรอให้เวลาเซิร์ฟเวอร์ตามทันก่อนกดบันทึก · ต่างไม่เกิน 2 วิ = ไม่รอ
 */
async function waitServerClock(page: Page) {
  const skew = await page.evaluate(async () => {
    const r = await fetch('/cortex/', { method: 'HEAD', cache: 'no-store' });
    return Date.now() - Date.parse(r.headers.get('date') ?? '');
  });
  if (!Number.isFinite(skew)) throw new Error('อ่านเวลาเซิร์ฟเวอร์ไม่ได้');
  if (skew <= 2_000) return;
  console.log(`    นาฬิกาเครื่องเร็วกว่าเซิร์ฟเวอร์ ${(skew / 1000).toFixed(1)} วิ — รอก่อนกดบันทึก`);
  await page.waitForTimeout(skew + 5_000);
}
/** กรอกสัญญาณชีพ + น้ำหนัก / ส่วนสูง 160 ในแท็บ ANC nurse pre-assessment — คืนช่อง Systolic */
async function fillVitals(page: Page, vitals: Record<string, string>, weight: string): Promise<Locator> {
  const panel = page.getByRole('tabpanel', { name: 'ANC nurse pre-assessment' }).filter({ visible: true }).first();
  const scope = (await panel.count()) ? panel : mainOf(page);
  for (const [name, value] of Object.entries(vitals)) await scope.getByRole('spinbutton', { name, exact: true }).filter({ visible: true }).first().fill(value);
  await scope.getByRole('spinbutton', { name: 'Weight (kg)' }).filter({ visible: true }).first().fill(weight);
  await scope.getByRole('spinbutton', { name: 'Height', exact: true }).filter({ visible: true }).first().fill('160');
  await page.waitForTimeout(1_500);
  return scope.getByRole('spinbutton', { name: 'Systolic', exact: true }).filter({ visible: true }).first();
}

type ExamVals = { hof?: string; fm?: string; pos?: string; fhr?: string; notFound?: boolean; notDone?: boolean; us?: string; remark?: string };
/** ตั้งทุกช่องของฟอร์มตรวจครรภ์ให้ตรงค่าที่ให้ (ช่องที่ไม่ให้ = ไม่ระบุ / ว่าง / ไม่ติ๊ก) */
export async function fillExam(form: Locator, v: ExamVals) {
  await form.getByRole('combobox', { name: 'ระดับยอดมดลูก (HOF)' }).selectOption({ label: v.hof ?? 'ไม่ระบุ' });
  await form.getByRole('combobox', { name: 'การดิ้นของทารก (FM)' }).selectOption({ label: v.fm ?? 'ไม่ระบุ' });
  await form.getByRole('combobox', { name: 'ท่าทารก' }).first().selectOption({ label: v.pos ?? 'ไม่ระบุ' });
  const nf = form.getByRole('checkbox', { name: 'ไม่พบ' });
  const nd = form.getByRole('checkbox', { name: 'ไม่ได้ตรวจ' });
  if (!v.notFound && (await nf.isChecked())) await nf.uncheck();
  if (!v.notDone && (await nd.isChecked())) await nd.uncheck();
  const fhr = form.getByRole('spinbutton', { name: 'เสียงหัวใจทารก (FHR) (ครั้ง/นาที)' });
  if (await fhr.isEnabled()) await fhr.fill(v.fhr ?? '');
  if (v.notFound) await nf.check();
  if (v.notDone) await nd.check();
  await form.getByRole('textbox', { name: 'ผล Ultrasound' }).fill(v.us ?? '');
  await form.getByRole('textbox', { name: 'หมายเหตุ' }).fill(v.remark ?? '');
  await form.page().waitForTimeout(1_200);
}
/** ฟอร์มตรวจครรภ์ที่กรอกได้ — ถ้าช่อง HOF กรอกไม่ได้ (หลังบันทึก) เปิด EMR + สร้างฟอร์มใหม่ */
export async function ensureExamForm(page: Page, hn: string, v: Visit): Promise<Locator> {
  const form = page.getByRole('group', { name: 'ตรวจครรภ์', exact: true }).filter({ visible: true }).first();
  const hof = form.getByRole('combobox', { name: 'ระดับยอดมดลูก (HOF)' });
  if ((await hof.count()) && (await hof.isEnabled())) return form;
  await gotoEmr(page, hn, v);
  await openExamForm(page);
  return page.getByRole('group', { name: 'ตรวจครรภ์', exact: true }).filter({ visible: true }).first();
}
/** ตารางติดตามการฝากครรภ์ที่เห็นบนจอ (แถว 0 = ล่าสุด) */
export async function readFlowsheet(page: Page): Promise<{ head: string[]; rows: string[][] }> {
  const table = page.getByRole('table', { name: 'ตารางติดตามการฝากครรภ์' }).filter({ visible: true }).first();
  const head = (await table.getByRole('columnheader').allInnerTexts()).map((x) => x.trim());
  const rows: string[][] = [];
  const trs = table.getByRole('row');
  for (let i = 1; i < (await trs.count()); i++) rows.push((await trs.nth(i).getByRole('cell').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim()));
  return { head, rows };
}
