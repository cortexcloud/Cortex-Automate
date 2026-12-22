import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { authFile } from '../../../utils/env';
import { OPD } from '../../../mock-data/bizsim-opd';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM, addCoverageFirst } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-3611 [Bug][ Setting] Setting Chief Complains ไม่ทำงาน — AC: บันทึกอาการสำคัญได้ + แยกตาม Clinic ได้
// EXE SBH-5109 · HPY SBH-5110 (TC-001 SBH-5112 · TC-002 SBH-5113 · TC-003 SBH-5114) · UHP SBH-5111 (TC-004 SBH-5115 · TC-005 SBH-5116)
// รันบน SBH Dev (ผู้ใช้สั่ง 16 ธ.ค. 2026 · สร้างผู้ป่วยได้ตามที่ต้องใช้) · ตรวจชิปที่ OPD Note แท็บ GENERAL OPD Note (ส่วน chief_complaint_suggestion_general_v1)
// สำรวจ 16 ธ.ค. (อ่านอย่างเดียว): select คลินิกแสดง "<รหัส> - <ชื่อ>" 232 รายการ · คลินิก A 00101 อายุรกรรมโรคทั่วไป = clinicId 412 มี CC ใช้งาน 8 รายการ (ลำดับ 1–8)
//   ชิปใน GENERAL OPD Note ดึง GET recommend-chief-complaints?filter[clinic_id]=<clinicId ของ Encounter> · เปิดแท็บแล้วระบบ PUT drafts เอง 1 ครั้ง (ไม่ได้กดบันทึก)
// ผู้ป่วย: p1 = Visit Walk-in คลินิก A · p2 = Visit Walk-in คลินิก B (00103 อายุรกรรมทั่วไป — ใช้ใน Station-OPD DC แล้ว) · ไม่ลงตาราง / เช็คอิน (EMR เปิดได้จาก EN ของ Visit)
// state: .cache/3611/state-sbh-dev.json — จด pending ก่อนกดลงทะเบียน ไม่รู้ผล = หยุด ไม่สร้างซ้ำ
// รัน: npm run test:sbh-dev -- --headed --grep "@SBH-3611-PREP( |$)" → "@SBH-3611( |$)" · SBH Prod (ผู้ใช้สั่ง 16 ธ.ค.): npm run card:prod -- --headed --grep … (state แยกไฟล์ state-sbh-prod.json)
// รันซ้ำเมื่อ QA3611 มีอยู่แล้ว: SBH3611_SKIP_ADD=1 (ข้าม TC-001 / TC-002)

const DIR = path.resolve('.cache/3611');
fs.mkdirSync(DIR, { recursive: true });
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
const main = (page: Page) => page.getByRole('main');
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const GROUP = 'Common chief complaints';

const CLINIC_A = { label: '00101 - คลินิกอายุรกรรมโรคทั่วไป', search: 'อายุรกรรมโรคทั่วไป', visitName: OPD.clinic };
const CLINIC_B = { label: '00103 - คลินิกอายุรกรรมทั่วไป', search: 'อายุรกรรมทั่วไป', visitName: '00103 - คลินิกอายุรกรรมทั่วไป' };
/** ตัวเลือกคลินิก: SBH Dev "00101 - คลินิก…" · SBH Prod 16 ธ.ค. "คลินิก…" (ไม่มีรหัสนำหน้า) */
const clinicRe = (label: string) => new RegExp(`^(\\d+ - )?${label.replace(/^\d+ - /, '')}$`);
const NEW_CC = { code: process.env.SBH3611_CODE ?? 'QA3611', cc: process.env.SBH3611_CC ?? 'ทดสอบ CC 3611', rank: process.env.SBH3611_RANK ?? '1' };

type Pt = { name?: string; pending?: boolean; hn?: string; vn?: string; en?: string };
type Stored = { p1?: Pt; p2?: Pt; clinicA?: number; clinicB?: number };
const readState = (): Stored => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const saveState = (v: Partial<Stored>) => fs.writeFileSync(STATE, JSON.stringify({ ...readState(), ...v }, null, 2));
const savePt = (key: 'p1' | 'p2', v: Pt) => saveState({ [key]: { ...(readState()[key] ?? {}), ...v } });

/** GET ของ API อ่านอย่างเดียว — ลองใหม่เมื่อการเชื่อมต่อหลุด (SBH Dev 16 ธ.ค.: ECONNRESET หลังหน้าหลักว่างหลายนาที) */
async function apiGet(page: Page, url: string, options: { headers: Record<string, string> }) {
  for (let i = 1; ; i++) {
    try {
      return await page.request.get(url, options);
    } catch (error) {
      if (i >= 3) throw error;
      await page.waitForTimeout(2_000 * i);
    }
  }
}

/** ชิป CC แนะนำในฟอร์ม — SBH Dev: group "Common chief complaints" · SBH Prod (OPD Note): ปุ่มชิปใต้หัว "Chief Complaint ▾" ในส่วนเดียวกับช่อง สรุปอาการและอื่น ๆ */
async function chipArea(panel: Locator): Promise<{ area: Locator; chips: string[]; kind: 'group' | 'section' | 'none' }> {
  const group = panel.getByRole('group', { name: GROUP }).filter({ visible: true }).first();
  const header = panel.getByRole('button', { name: /^Chief Complaint/ }).first();
  await group.or(header).first().waitFor({ timeout: 45_000 }).catch(() => undefined);
  await panel.page().waitForTimeout(3_000);
  if (await group.isVisible().catch(() => false)) return { area: group, chips: (await group.getByRole('button').allInnerTexts()).map(norm).filter(Boolean), kind: 'group' };
  if (await header.isVisible().catch(() => false)) {
    const section = header.locator('xpath=ancestor::*[.//*[contains(normalize-space(.),"สรุปอาการและอื่น")]][1]');
    const chips = (await section.getByRole('button').allInnerTexts()).map(norm).filter((t) => t && !/^Chief Complaint/.test(t));
    const area = chips.length ? section.getByRole('button', { name: chips[0], exact: true }).first().locator('xpath=..') : section;
    return { area, chips, kind: 'section' };
  }
  return { area: panel, chips: [], kind: 'none' };
}

interface Recommend { id: number; code: string; cc: string; rank: number; active: boolean; clinicId: number }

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

/** แท็บ GENERAL OPD Note — คลินิก 00101 เปิดให้เอง · คลินิก 00103 (SBH Dev 16 ธ.ค.) มีแค่ สรุปการรับบริการ → เปิดจาก "+ เพิ่มฟอร์ม" › GENERAL OPD Note */
async function openGeneralNote(page: Page, viaAddForm?: (add: Locator, item: Locator) => Promise<void>): Promise<Locator> {
  const tab = page.getByRole('tab', { name: /GENERAL OPD Note/i }).first();
  // รอแท็บแรกของ EMR (SBH Dev: สรุปการรับบริการ · SBH Prod: OPD Note ในแผง OPD) ก่อน แล้วให้เวลาแท็บฟอร์มตั้งต้นขึ้นอีกไม่เกิน 10 วิ (run1 รอ 40 วิ คลิปค้างนิ่ง)
  await page.getByRole('tab', { name: /^(สรุปการรับบริการ|OPD Note)$/ }).first().waitFor({ timeout: 90_000 }).catch(() => undefined);
  const auto = await tab.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  // SBH Prod 16 ธ.ค. 2026: หน้า EMR เปิดแผง OPD แท็บ "OPD Note" (ส่วน Chief Complaint มีชิป CC แนะนำของคลินิก) ไม่มีแท็บ GENERAL OPD Note
  //   ปุ่ม เพิ่มฟอร์ม เป็น dropdown "เพิ่มฟอร์มในการมารับบริการครั้งนี้" (ไม่ใช่หน้าต่างแบบ SBH Dev) → ใช้แท็บ OPD Note
  const opdNote = page.getByRole('tab', { name: 'OPD Note', exact: true }).first();
  if (!auto && (await opdNote.isVisible().catch(() => false))) {
    await opdNote.click();
    // tabpanel "OPD Note" ของ Prod ว่าง (เนื้อหาฟอร์มอยู่นอก tabpanel ใน accessibility tree) → ใช้ main ทั้งหน้า (ส่วน Chief Complaint มีที่เดียว)
    const p = main(page);
    await expect(p.getByRole('button', { name: /^Chief Complaint/ }).first(), 'ต้องเห็นส่วน Chief Complaint ใน OPD Note').toBeVisible({ timeout: 120_000 });
    return p;
  }
  if (!auto) {
    const add = main(page).getByRole('button', { name: /เพิ่มฟอร์ม/ }).first();
    await add.click();
    // หน้าต่าง "เพิ่มฟอร์ม": รายการฟอร์มมี checkbox (กดชื่อ = ดูตัวอย่างฝั่งขวา) → ติ๊ก GENERAL OPD Note → ปุ่ม เพิ่ม
    const modal = page.locator('.ant-modal, [role="dialog"]').filter({ visible: true }).filter({ hasText: 'เพิ่มฟอร์ม' }).last();
    const item = modal.getByText('GENERAL OPD Note', { exact: true }).first();
    await expect(item, 'หน้าต่าง เพิ่มฟอร์ม ต้องมี GENERAL OPD Note').toBeVisible({ timeout: 20_000 });
    await item.scrollIntoViewIfNeeded();
    // run2: check({ force }) บน input ที่ซ่อน ไม่เปลี่ยนสถานะ → กดกล่อง checkbox ที่มองเห็น (ant-checkbox) ของแถวเดียวกัน · วนจนขึ้น "เลือกแล้ว 1 รายการ"
    const picked = modal.getByText(/เลือกแล้ว 1 รายการ/);
    const targets = [
      item.locator('xpath=ancestor::label[1]').locator('.ant-checkbox').first(),
      item.locator('xpath=preceding::*[contains(@class,"ant-checkbox")][1]'),
      modal.getByRole('checkbox', { name: 'GENERAL OPD Note', exact: true }).first(),
    ];
    await expect(async () => {
      for (const t of targets) {
        if (await picked.isVisible().catch(() => false)) return;
        if (await t.count()) await t.click({ timeout: 3_000 }).catch(() => undefined);
        await page.waitForTimeout(500);
      }
      await expect(picked).toBeVisible({ timeout: 1_000 });
    }, 'ติ๊ก GENERAL OPD Note ต้องขึ้น เลือกแล้ว 1 รายการ').toPass({ timeout: 30_000 });
    const confirm = modal.getByRole('button', { name: 'เพิ่ม', exact: true });
    if (viaAddForm) await viaAddForm(item, confirm);
    await confirm.click();
  }
  await expect(tab, 'หน้า EMR ต้องมีแท็บ GENERAL OPD Note').toBeVisible({ timeout: 120_000 });
  await tab.click();
  const panel = page.getByRole('tabpanel', { name: /GENERAL OPD Note/i }).filter({ visible: true }).first();
  await expect(panel.getByText('Chief complaint general', { exact: true }).first(), 'ต้องเห็นฟอร์ม GENERAL OPD Note').toBeVisible({ timeout: 120_000 });
  return panel;
}

// ---------------- PREP ----------------
test('PREP: ผู้ป่วย AUTO 2 ราย — ราย 1 Visit คลินิก A · ราย 2 Visit คลินิก B', { tag: ['@SBH-3611-PREP'] }, async ({ page }) => {
  test.skip(SYSTEM === 'dev-x', 'ผู้ใช้สั่งรันบน SBH Dev / SBH Prod');
  test.setTimeout(30 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  for (const [key, clinic] of [['p1', CLINIC_A], ['p2', CLINIC_B]] as const) {
    const s = readState()[key] ?? {};
    if (s.en) { console.log(`  ${key}: มีแล้ว HN ${s.hn} · ${s.vn} · ${s.en}`); continue; }
    if (s.pending) throw new Error(`"${s.name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
    let hn = s.hn;
    let patient = s.name ? { ...newTestPatient('Cc3611'), firstName: 'AUTO', familyName: s.name.replace(/^AUTO /, '') } : undefined;
    if (!hn) {
      const person = newTestPatient(`Cc3611${key === 'p1' ? 'A' : 'B'}`);
      savePt(key, { name: `${person.firstName} ${person.familyName}`, pending: true });
      const r = await registerRegPatient(page, authorization(), `SBH3611${key}`, { person, contact: true });
      hn = r.hn;
      patient = r.patient;
      savePt(key, { hn, pending: false });
    }
    await openVisitPanel(page, hn);
    await pickClinic(page, clinic.search, clinic.visitName);
    await addCoverageFirst(page, OPD.coverage);
    const created = await createVisit(page, print, { label: `SBH-3611 ${key}`, patient: patient!, hn, detail: `Walk-in ${clinic.label}` });
    savePt(key, { vn: created.vn, en: created.ens[0] });
    console.log(`  ${key} (${clinic.label}): HN ${hn} · ${created.vn} · ${created.ens[0]}`);
  }
});

// ---------------- OFF: ปิดใช้งาน CC ทดสอบท้ายงาน (ผู้ใช้เลือก "ปิดใช้งาน" 16 ธ.ค. 2026) ----------------
test('OFF: ปิดใช้งาน CC ทดสอบ QA3611 ของคลินิก A', { tag: ['@SBH-3611-OFF'] }, async ({ page }) => {
  test.skip(SYSTEM === 'dev-x', 'ผู้ใช้สั่งรันบน SBH Dev / SBH Prod');
  test.setTimeout(10 * 60_000);
  const authorization = trackAuthorization(page);
  await page.goto('/cortex/setting/admin/ehr-recommendations');
  const select = main(page).locator('.ant-select').first();
  await expect(select).toBeVisible({ timeout: 90_000 });
  await select.click();
  await page.keyboard.type(CLINIC_A.search, { delay: 40 });
  await page.locator('.ant-select-dropdown .ant-select-item-option').filter({ hasText: clinicRe(CLINIC_A.label) }).first().click();
  await expect(page).toHaveURL(/clinicId=\d+/, { timeout: 20_000 });
  const clinicA = Number(new URL(page.url()).searchParams.get('clinicId'));
  const active = async () => {
    const res = await apiGet(page, `/generated-emr-api/recommend-chief-complaints?page=1&perPage=100&filter[clinic_id][equals]=${clinicA}&filter[active][equals]=true&sort=rank.asc`, { headers: { authorization: authorization() } });
    return ((await res.json()) as { data: Recommend[] }).data;
  };
  const table = main(page).locator('.ant-table').filter({ visible: true }).last();
  const row = table.locator('tr.ant-table-row').filter({ hasText: NEW_CC.code });
  await expect(row).toBeVisible({ timeout: 30_000 });
  const sw = row.getByRole('switch');
  await markEvidence(clicked(sw, 'ปิดใช้งาน'));
  await snapEvidence(page, 'ก่อนกด — ปิดใช้งาน QA3611');
  await clearEvidenceMarks(page);
  await sw.click();
  const confirm = page.locator('.ant-popover, .ant-modal').filter({ visible: true }).getByRole('button', { name: /ยืนยัน|ตกลง|OK/ }).first();
  if (await confirm.isVisible({ timeout: 3_000 }).catch(() => false)) await confirm.click();
  await expect.poll(async () => (await active()).some((r) => r.code === NEW_CC.code), { timeout: 30_000 }).toBe(false);
  await main(page).getByRole('tab', { name: 'ไม่ใช้งาน', exact: true }).click();
  const off = table.locator('tr.ant-table-row').filter({ hasText: NEW_CC.code });
  await expect(off).toBeVisible({ timeout: 30_000 });
  await markEvidence(expected(off, 'QA3611 อยู่แท็บ ไม่ใช้งาน'));
  await snapEvidence(page, 'หลังกด — QA3611 ไม่ใช้งาน');
  console.log(`  ปิดใช้งาน ${NEW_CC.code} คลินิก ${clinicA} แล้ว · CC ใช้งานเหลือ ${(await active()).length} รายการ`);
});

// ---------------- CHECK (อ่านอย่างเดียว · ก่อนเพิ่ม CC) ----------------
test('CHECK: Doctor เปิด GENERAL OPD Note ของ p1 / p2 ได้ + ชิปตั้งต้นของคลินิก A / B', { tag: ['@SBH-3611-CHECK'] }, async ({ page, browser }) => {
  test.skip(SYSTEM === 'dev-x', 'ผู้ใช้สั่งรันบน SBH Dev / SBH Prod');
  test.setTimeout(15 * 60_000);
  const st = readState();
  if (!st.p1?.en || !st.p2?.en) throw new Error('ยังไม่มีผู้ป่วย p1 / p2 — รัน PREP ก่อน');
  const authorization = trackAuthorization(page);
  await page.goto('/cortex/setting/admin/ehr-recommendations');
  await expect(main(page).locator('.ant-select').first()).toBeVisible({ timeout: 90_000 });
  const out: Record<string, unknown> = {};
  const doc = await openRole(browser, 'Doctor');
  try {
    for (const key of ['p1', 'p2'] as const) {
      const v = st[key]!;
      const calls: string[] = [];
      const onReq = (r: import('@playwright/test').Request) => { if (/recommend-chief-complaints/.test(r.url())) calls.push(decodeURIComponent(r.url()).replace(/^.*\?/, '')); };
      doc.on('request', onReq);
      await gotoEmr(doc, { hn: v.hn!, vn: v.vn!, en: v.en! });
      const panel = await openGeneralNote(doc);
      const ca = await chipArea(panel);
      const hasGroup = ca.kind;
      doc.off('request', onReq);
      const enc = await apiGet(page, `/generated-emr-api/encounters?filter[en][equals]=${v.en}`, { headers: { authorization: authorization() } });
      const clinicId = ((await enc.json().catch(() => ({}))) as { data?: { clinicId?: number }[] }).data?.[0]?.clinicId ?? 0;
      const res = await apiGet(page, `/generated-emr-api/recommend-chief-complaints?page=1&perPage=100&filter[clinic_id][equals]=${clinicId}&filter[active][equals]=true&sort=rank.asc`, { headers: { authorization: authorization() } });
      const active = res.ok() ? ((await res.json()) as { data: Recommend[] }).data.map((r) => `${r.rank}.${r.code}:${r.cc}`) : [];
      const chips = ca.chips;
      out[key] = { clinicId, hasGroup, chips, active, calls, enText: norm(await main(doc).getByText(`EN ${v.en}`, { exact: false }).first().innerText().catch(() => '-')) };
      await doc.screenshot({ path: path.join(DIR, `check-${key}.png`) });
      console.log(`  ${key}: clinicId ${clinicId} · กลุ่มชิป ${hasGroup} · ชิป ${chips.length} · API ${active.length} · calls ${calls.length}`);
    }
  } finally {
    fs.writeFileSync(path.join(DIR, 'check.json'), JSON.stringify(out, null, 2));
    await finishVideo(doc).catch(() => undefined);
    await doc.context().close().catch(() => undefined);
  }
});

// ---------------- TC-001 – 005 ----------------
test('TC-001–005: บันทึก CC แนะนำของคลินิก A · หลังโหลดใหม่ · ชิปใน GENERAL OPD Note คลินิก A / B · หน้าตั้งค่าคลินิก B', { tag: ['@SBH-3611', '@SBH-5112', '@SBH-5113', '@SBH-5114', '@SBH-5115', '@SBH-5116'] }, async ({ page, browser }) => {
  test.skip(SYSTEM === 'dev-x', 'ผู้ใช้สั่งรันบน SBH Dev / SBH Prod');
  test.setTimeout(30 * 60_000);
  const st = readState();
  const p1 = st.p1, p2 = st.p2;
  if (!p1?.en || !p2?.en) throw new Error('ยังไม่มีผู้ป่วย p1 / p2 ครบ — รัน @SBH-3611-PREP ก่อน');
  const { note: say, soft, finish } = makeRunner(page);
  const authorization = trackAuthorization(page);

  const api = async (clinicId: number, active: boolean): Promise<Recommend[]> => {
    const res = await apiGet(page, `/generated-emr-api/recommend-chief-complaints?page=1&perPage=100&filter[clinic_id][equals]=${clinicId}&filter[active][equals]=${active}&sort=rank.asc`, { headers: { authorization: authorization() } });
    expect(res.ok(), `อ่าน CC แนะนำ ${res.status()}`).toBeTruthy();
    return ((await res.json()) as { data: Recommend[] }).data;
  };
  const ccTable = () => main(page).locator('.ant-table').filter({ visible: true }).last();
  const rowsText = async () => (await ccTable().locator('tr.ant-table-row').allInnerTexts()).map(norm);
  const subTab = (name: 'ใช้งาน' | 'ไม่ใช้งาน') => main(page).getByRole('tab', { name, exact: true });
  /** เลือกคลินิกที่ตัวกรอง → clinicId จาก URL · รอคำขอรายการ CC ของคลินิกนั้น */
  async function selectClinic(clinic: typeof CLINIC_A): Promise<number> {
    const select = main(page).locator('.ant-select').first();
    await expect(select).toBeVisible({ timeout: 90_000 });
    if (clinicRe(clinic.label).test(norm(await select.innerText())) && /clinicId=\d+/.test(page.url())) {
      // เลือกคลินิกนี้อยู่แล้ว (เช่น หลังโหลดหน้าใหม่ URL ยังมี clinicId) — เลือกซ้ำแล้วไม่มีคำขอใหม่
      await expect(ccTable()).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(2_000);
      return Number(new URL(page.url()).searchParams.get('clinicId'));
    }
    await select.click();
    await page.keyboard.type(clinic.search, { delay: 40 });
    const option = page.locator('.ant-select-dropdown .ant-select-item-option').filter({ hasText: clinicRe(clinic.label) }).first();
    await expect(option, `ต้องมีตัวเลือก ${clinic.label}`).toBeVisible({ timeout: 20_000 });
    const listed = page.waitForResponse((r) => /recommend-chief-complaints/.test(r.url()) && r.request().method() === 'GET', { timeout: 30_000 }).catch(() => undefined);
    await option.click();
    await expect(page).toHaveURL(/clinicId=\d+/, { timeout: 20_000 });
    await listed;
    await page.waitForTimeout(2_000);
    const top = page.getByRole('main').getByRole('tab', { name: 'อาการสำคัญแนะนำ' });
    if (await top.count()) await top.first().click();
    return Number(new URL(page.url()).searchParams.get('clinicId'));
  }
  async function openSetting() {
    await page.goto('/cortex/setting/admin/ehr-recommendations');
    await expect(main(page).locator('.ant-select').first()).toBeVisible({ timeout: 90_000 });
    await page.waitForTimeout(1_500);
  }
  const rowOf = () => ccTable().locator('tr.ant-table-row').filter({ hasText: NEW_CC.code });
  async function rowCells(): Promise<string[]> {
    return (await rowOf().first().locator('td').allInnerTexts()).map(norm);
  }

  await openSetting();
  const clinicA = await selectClinic(CLINIC_A);
  say('คลินิก A', `${CLINIC_A.label} (clinicId ${clinicA})`);
  const existing = [...(await api(clinicA, true)), ...(await api(clinicA, false))].find((r) => r.code === NEW_CC.code || r.cc === NEW_CC.cc);
  const skipAdd = !!process.env.SBH3611_SKIP_ADD;
  if (existing && !skipAdd) throw new Error(`คลินิก A มี CC "${existing.cc}" (${existing.code}) อยู่แล้ว id ${existing.id} active ${existing.active} — ตรวจก่อนรันซ้ำ (SBH3611_SKIP_ADD=1 ข้าม TC-001/002)`);

  // ---------------- TC-001 ----------------
  let postRejected = '';
  if (!skipAdd) {
    await startClip(page, 'TC-001');
    await soft('TC-001 (SBH-5112) บันทึกอาการสำคัญแนะนำให้คลินิก A', async () => {
      await markEvidence(expected(main(page).locator('.ant-select').first(), 'คลินิก A'), expected(ccTable(), 'แท็บ ใช้งาน ก่อนเพิ่ม'));
      await snapEvidence(page, 'ก่อนเพิ่ม — คลินิก A แท็บใช้งาน');
      await clearEvidenceMarks(page);
      const add = main(page).getByRole('button', { name: /เพิ่มอาการสำคัญ/ });
      await markEvidence(clicked(add, 'เพิ่มอาการสำคัญ'));
      await snapEvidence(page, 'ก่อนกด — เพิ่มอาการสำคัญ');
      await clearEvidenceMarks(page);
      await add.click();
      const modal = page.locator('.ant-modal').filter({ visible: true }).last();
      await expect(modal.locator('#cc')).toBeVisible({ timeout: 20_000 });
      await modal.locator('#code').fill(NEW_CC.code);
      await modal.locator('#cc').fill(NEW_CC.cc);
      await modal.locator('#rank').fill(NEW_CC.rank);
      const save = modal.getByRole('button', { name: 'บันทึก' });
      await markEvidence(filled(modal.locator('#code'), NEW_CC.code), filled(modal.locator('#cc'), NEW_CC.cc), filled(modal.locator('#rank'), NEW_CC.rank), clicked(save, 'บันทึก'));
      await snapEvidence(page, 'ก่อนกด — บันทึก CC ใหม่');
      await clearEvidenceMarks(page);
      const res = page.waitForResponse((r) => r.request().method() === 'POST' && /recommend-chief-complaints/.test(r.url()), { timeout: 30_000 });
      await save.click();
      const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
      const r = await res;
      say('POST recommend-chief-complaints', `${r.status()}`);
      await toast.waitFor({ timeout: 10_000 }).catch(() => undefined);
      await toast.hover({ timeout: 3_000 }).catch(() => undefined); // antd หยุดนับเวลาปิดเมื่อเมาส์อยู่บน toast
      const toastText = (await toast.isVisible().catch(() => false)) ? norm(await toast.innerText().catch(() => '')) : '';
      say('ข้อความแจ้ง', toastText || '(ไม่เห็น)');
      if (!r.ok()) {
        postRejected = `${r.status()} ${(await r.text().catch(() => '')).slice(0, 300)}`;
        await markEvidence(...(toastText ? [alerted(toast, toastText)] : [])).catch(() => undefined);
        await snapEvidence(page, 'หลังกด — บันทึกไม่สำเร็จ');
      }
      expect(r.ok(), `บันทึก CC ได้ ${r.status()} ${postRejected}`).toBeTruthy();
      await expect(rowOf()).toBeVisible({ timeout: 30_000 });
      const cells = await rowCells();
      const rows: CompareRow[] = [
        { label: 'ข้อความแจ้ง', values: ['เพิ่มอาการสำคัญสำเร็จ', toastText || '(ไม่เห็น)'], same: /เพิ่มอาการสำคัญสำเร็จ/.test(toastText) },
        { label: 'รหัส', values: [NEW_CC.code, cells[0] ?? '-'], same: cells[0] === NEW_CC.code },
        { label: 'อาการสำคัญ', values: [NEW_CC.cc, cells[1] ?? '-'], same: cells[1] === NEW_CC.cc },
        { label: 'ลำดับ', values: [NEW_CC.rank, cells[2] ?? '-'], same: cells[2] === NEW_CC.rank },
      ];
      if (toastText && (await toast.isVisible().catch(() => false))) await markEvidence(alerted(toast, toastText)).catch(() => undefined);
      await markEvidence(expected(rowOf().first(), 'แถวใหม่ แท็บ ใช้งาน คลินิก A'));
      await showCompareTable(page, 'TC-001 — แถวที่บันทึก เทียบค่าที่กรอก', ['ที่กรอก / Expected', 'บนจอ'], rows, { side: 'right', top: '640px' });
      await snapEvidence(page, 'หลังกด — แถวใหม่ในแท็บใช้งาน');
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      expect(rows.filter((x) => !x.same).map((x) => `${x.label}: ${x.values.join(' / ')}`)).toEqual([]);
    });

    // ระบบไม่รับการบันทึก (เช่น ลำดับซ้ำ) → หยุดทั้งเทสแล้วถามผู้ใช้ก่อนลงผล (ไม่เล่น TC ที่พึ่ง TC-001 ต่อ)
    if (postRejected) throw new Error(`หยุด: บันทึก CC ไม่สำเร็จ ${postRejected} — ถามผู้ใช้ก่อนลงผล`);

    // ---------------- TC-002 ----------------
    await startClip(page, 'TC-002');
    await soft('TC-002 (SBH-5113) หลังโหลดหน้าใหม่ แถวที่บันทึกยังอยู่', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(main(page).locator('.ant-select').first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(2_000);
      await selectClinic(CLINIC_A);
      await subTab('ใช้งาน').click();
      await page.waitForTimeout(1_500);
      await expect(rowOf()).toBeVisible({ timeout: 30_000 });
      const cells = await rowCells();
      const fromApi = (await api(clinicA, true)).find((r) => r.code === NEW_CC.code);
      const rows: CompareRow[] = [
        { label: 'รหัส', values: [NEW_CC.code, cells[0] ?? '-', fromApi?.code ?? '-'], same: cells[0] === NEW_CC.code && fromApi?.code === NEW_CC.code },
        { label: 'อาการสำคัญ', values: [NEW_CC.cc, cells[1] ?? '-', fromApi?.cc ?? '-'], same: cells[1] === NEW_CC.cc && fromApi?.cc === NEW_CC.cc },
        { label: 'ลำดับ', values: [NEW_CC.rank, cells[2] ?? '-', String(fromApi?.rank ?? '-')], same: cells[2] === NEW_CC.rank && String(fromApi?.rank) === NEW_CC.rank },
      ];
      await markEvidence(expected(main(page).locator('.ant-select').first(), 'คลินิก A'), expected(rowOf().first(), 'แถวยังอยู่หลังโหลดใหม่'));
      await showCompareTable(page, 'TC-002 — หลังโหลดหน้าใหม่', ['บันทึกไว้', 'บนจอ', 'API'], rows, { side: 'right', top: '640px' });
      await snapEvidence(page, 'หลังโหลดใหม่ — แถวยังอยู่');
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      expect(rows.filter((x) => !x.same).map((x) => `${x.label}: ${x.values.join(' / ')}`)).toEqual([]);
    });
  }

  // ---------------- TC-004 (หน้าตั้งค่า) ----------------
  await openSetting();
  await startClip(page, 'TC-004');
  let clinicB = 0;
  await soft('TC-004 (SBH-5115) เปลี่ยนเป็นคลินิก B แล้วไม่มีแถว QA3611', async () => {
    await selectClinic(CLINIC_A);
    await subTab('ใช้งาน').click();
    await expect(rowOf()).toBeVisible({ timeout: 30_000 });
    await markEvidence(expected(main(page).locator('.ant-select').first(), 'คลินิก A'), expected(rowOf().first(), 'คลินิก A มี QA3611'));
    await snapEvidence(page, 'คลินิก A — มีแถว QA3611');
    await clearEvidenceMarks(page);
    clinicB = await selectClinic(CLINIC_B);
    saveState({ clinicA, clinicB });
    say('คลินิก B', `${CLINIC_B.label} (clinicId ${clinicB})`);
    const seen: Record<string, string[]> = {};
    for (const tab of ['ใช้งาน', 'ไม่ใช้งาน'] as const) {
      await subTab(tab).click();
      await page.waitForTimeout(2_500);
      seen[tab] = await rowsText();
      say(`คลินิก B แท็บ ${tab}`, seen[tab].length ? `${seen[tab].length} แถว` : 'ไม่มีข้อมูล');
      const has = seen[tab].some((t) => t.includes(NEW_CC.code) || t.includes(NEW_CC.cc));
      await markEvidence(expected(main(page).locator('.ant-select').first(), 'คลินิก B'), expected(subTab(tab), `แท็บ ${tab}`), expected(ccTable(), has ? `ต้องไม่มี QA3611 · จริง: มี` : `ไม่มีแถว QA3611 (${seen[tab].length} แถว)`));
      await snapEvidence(page, `คลินิก B — แท็บ${tab}`);
      await clearEvidenceMarks(page);
    }
    const apiB = [...(await api(clinicB, true)), ...(await api(clinicB, false))];
    const rows: CompareRow[] = (['ใช้งาน', 'ไม่ใช้งาน'] as const).map((tab) => {
      const has = seen[tab].some((t) => t.includes(NEW_CC.code) || t.includes(NEW_CC.cc));
      return { label: `คลินิก B แท็บ ${tab}`, values: ['ไม่มี QA3611', `${seen[tab].length} แถว · ${has ? 'มี QA3611' : 'ไม่มี QA3611'}`], same: !has };
    });
    rows.push({ label: 'API คลินิก B (ทั้ง 2 สถานะ)', values: ['ไม่มี QA3611', `${apiB.length} รายการ · ${apiB.some((r) => r.code === NEW_CC.code) ? 'มี QA3611' : 'ไม่มี QA3611'}`], same: !apiB.some((r) => r.code === NEW_CC.code) });
    await subTab('ใช้งาน').click();
    await page.waitForTimeout(1_500);
    await markEvidence(expected(main(page).locator('.ant-select').first(), 'คลินิก B'), expected(ccTable(), 'ไม่มีแถว QA3611'));
    await showCompareTable(page, 'TC-004 — หน้าตั้งค่าคลินิก B', ['Expected', 'จริง'], rows, { side: 'right', top: '640px' });
    await snapEvidence(page, 'คลินิก B — สรุปไม่มี QA3611');
    await hideCompareTable(page);
    await clearEvidenceMarks(page);
    expect(rows.filter((x) => !x.same).map((x) => `${x.label}: ${x.values.join(' / ')}`)).toEqual([]);
  });

  await startClip(page, 'gap');

  // ---------------- TC-003 / TC-005 (GENERAL OPD Note · Doctor) ----------------
  const doc = await openRole(browser, 'Doctor');
  const docRunner = makeRunner(doc);
  const chipCheck = async (v: Pt, clinicId: number, clinicLabel: string, wantNew: boolean, tc: string) => {
    const calls: string[] = [];
    const onReq = (r: import('@playwright/test').Request) => { if (/recommend-chief-complaints/.test(r.url())) calls.push(decodeURIComponent(r.url()).replace(/^.*\?/, '')); };
    doc.on('request', onReq);
    await startClip(doc, `load-${tc}`);
    await gotoEmr(doc, { hn: v.hn!, vn: v.vn!, en: v.en! });
    await doc.waitForTimeout(2_000);
    await startClip(doc, tc); // เริ่มคลิปของ TC หลังหน้า EMR ของผู้ป่วยขึ้นแล้ว (run1 จอว่างต้นคลิป 5–7 วิ)
    const panel = await openGeneralNote(doc, async (item, confirm) => {
      say(`${tc} เปิดฟอร์ม`, 'คลินิกนี้ไม่เปิดแท็บ GENERAL OPD Note ให้เอง → + เพิ่มฟอร์ม › ติ๊ก GENERAL OPD Note › เพิ่ม');
      await markEvidence(clicked(item, 'เลือก GENERAL OPD Note'), clicked(confirm, 'เพิ่ม'));
      await snapEvidence(doc, `${tc} ก่อนกด — เพิ่มฟอร์ม`);
      await clearEvidenceMarks(doc);
    });
    // คลินิกที่ไม่มี CC แนะนำ อาจไม่มีกลุ่มชิปเลย → ใช้ส่วน Chief complaint general ทั้งส่วนเป็นกรอบหลักฐาน
    // SBH Dev: group "Common chief complaints" · SBH Prod: ชิปใต้หัว Chief Complaint ของแท็บ OPD Note
    const ca = await chipArea(panel);
    const group = ca.area;
    doc.off('request', onReq);
    const chips = ca.chips;
    if (ca.kind !== 'group') say(`${tc} กลุ่มชิป`, ca.kind === 'section' ? 'ชิปอยู่ใต้หัว Chief Complaint (แท็บ OPD Note)' : 'ไม่พบชิปบนฟอร์ม');
    const active = await api(clinicId, true);
    say(`${tc} ชิป`, chips.join(' | ') || '(ไม่มี)');
    say(`${tc} ฟอร์มขอรายการ`, calls.join(' · ') || '(ไม่เห็นคำขอ)');
    const hasNew = chips.includes(NEW_CC.cc);
    // คลินิกของ Visit พิสูจน์จาก API Encounter (clinicId) · บนจอตีกรอบบรรทัด EN ถ้าหาเจอ
    const enc = await apiGet(page, `/generated-emr-api/encounters?filter[en][equals]=${v.en}`, { headers: { authorization: authorization() } });
    const encClinic = ((await enc.json().catch(() => ({}))) as { data?: { clinicId?: number }[] }).data?.[0]?.clinicId;
    // SBH Dev: filter[clinic_id][equals]=<id> · SBH Prod (OPD Note): filter[clinicId][equals]=<id>
    const asked = calls.some((c) => new RegExp(`filter\\[clinic_?[iI]d\\]\\[equals\\]=${clinicId}(&|$)`).test(c));
    const sameList = active.length === chips.length && active.every((r) => chips.includes(r.cc));
    const enLine = main(doc).getByText(`EN ${v.en}`, { exact: false }).filter({ hasText: clinicLabel.replace(/^\d+ - /, '') }).first();
    const rows: CompareRow[] = [
      { label: 'คลินิกของ Visit (API Encounter)', values: [`${clinicLabel} · clinicId ${clinicId}`, `clinicId ${encClinic ?? '?'}`], same: encClinic === clinicId },
      { label: `ชิป "${NEW_CC.cc}"`, values: [wantNew ? 'แสดง' : 'ไม่แสดง', hasNew ? 'แสดง' : 'ไม่แสดง'], same: hasNew === wantNew },
      { label: 'ฟอร์มขอรายการของคลินิกนี้', values: [`clinic_id=${clinicId}`, asked ? `clinic_id=${clinicId}` : calls.join(' · ') || '(ไม่เห็นคำขอ)'], same: true, result: asked ? '✓ ข้อมูลประกอบ' : '— ข้อมูลประกอบ' },
      { label: 'ชิปทั้งหมดเทียบ CC ใช้งานของคลินิก (API)', values: [active.map((r) => r.cc).join(' › ') || '(ไม่มี)', chips.join(' › ') || '(ไม่มี)'], same: true, result: sameList ? '✓ ข้อมูลประกอบ' : '— ข้อมูลประกอบ (ไม่ตรง)' },
    ];
    say(`${tc} เทียบ`, `encounter clinicId ${encClinic} · ขอรายการคลินิกนี้ ${asked} · ชิปตรง API ${sameList}`);
    await group.scrollIntoViewIfNeeded();
    const marks = (await enLine.count()) ? [expected(enLine, `Visit ${clinicLabel.replace(/^\d+ - /, '')}`)] : [];
    // ป้ายอยู่ที่กลุ่มชิปทั้งกลุ่ม (ป้ายบนชิปเดี่ยวทับชื่อชิปแถวถัดไป — run1 TC-003) · ชิปที่พิสูจน์ = กรอบไม่มีป้าย
    if (hasNew) marks.push(expected(group, wantNew ? `มีชิป "${NEW_CC.cc}"` : `ต้องไม่มีชิป "${NEW_CC.cc}" · จริง: มี`));
    else marks.push(expected(group, wantNew ? `ต้องมีชิป "${NEW_CC.cc}" · จริง: ไม่มี` : `ไม่มีชิป "${NEW_CC.cc}"`));
    await markEvidence(...marks, ...(hasNew ? [group.getByRole('button', { name: NEW_CC.cc, exact: true })] : []));
    await showCompareTable(doc, `${tc} — ชิป Chief Complaint เทียบค่าตั้งคลินิก`, ['Expected / ค่าตั้ง', 'ฟอร์ม'], rows, { side: 'right' });
    await snapEvidence(doc, `${tc} ชิป CC ${clinicLabel.slice(0, 5)}`);
    await hideCompareTable(doc);
    await clearEvidenceMarks(doc);
    expect(rows.filter((x) => !x.same).map((x) => `${x.label}: ${x.values.join(' / ')}`)).toEqual([]);
  };
  try {
    await docRunner.soft('TC-003 (SBH-5114) ผู้ป่วยคลินิก A — GENERAL OPD Note มีชิป "ทดสอบ CC 3611"', async () => {
      await chipCheck(p1, clinicA, CLINIC_A.label, true, 'TC-003');
    });
    await docRunner.soft('TC-005 (SBH-5116) ผู้ป่วยคลินิก B — GENERAL OPD Note ไม่มีชิป "ทดสอบ CC 3611"', async () => {
      await chipCheck(p2, clinicB || readState().clinicB || 0, CLINIC_B.label, false, 'TC-005');
    });
    await startClip(doc, 'after-doc');
  } finally {
    await finishVideo(doc).catch(() => undefined);
    await doc.context().close().catch(() => undefined);
  }
  await startClip(page, 'after');
  docRunner.finish();
  finish();
});
