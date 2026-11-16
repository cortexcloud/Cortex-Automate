import fs from 'node:fs';
import path from 'node:path';
import type { Page, Response } from '@playwright/test';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { bangkokToday, erListCell, erListRow, erListTab, fetchErEncounterState, filterErListByHn, gotoErPatientList } from '../../../helpers/functions/er-list';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriageLevel, erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { notices, recordNotices, waitNotice } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit, options, pick } from '../../../mock-data/uat-play';

// SBH-3963 [Bug][ER][Triage] ESI 5 + โซน Observation ไม่ขึ้นให้ส่งต่อ OPD / เลือกคลินิก เหมือนโซน Isolate — การ์ดบั๊กไม่มี TC (Ready for Testing · PR cortex-ui 2775 / 2776)
// ข้อทดสอบที่ผู้ใช้เลือก (12 พ.ย. 2026 · Dev-X):
//   ข้อ 1 ESI 5 + Observation → บันทึก → หน้าต่าง "ส่งต่อไปคลินิก" ขึ้น → เลือกคลินิก (อายุรกรรม) → ส่งต่อ → ผู้ป่วยอยู่แท็บ "ส่งคลินิกอื่น" (ส่งต่อจริง)
//   ข้อ 2 ESI 5 + Observation → บันทึก → กด "ภายหลัง" → ปุ่ม "ส่งต่อไปคลินิก" ยังแสดง (รวมหลังรีเฟรช) และกดแล้วเปิดหน้าต่างเลือกคลินิกได้
//   ข้อ 3 (ควบคุม) ESI 5 + Isolation 1 → บันทึก → หน้าต่างยังขึ้นเหมือนเดิม
//   ข้อ 4 (ควบคุม) ESI 4 + Observation → บันทึก → ต้องไม่มีหน้าต่างส่งต่อ / ปุ่มส่งต่อ (เงื่อนไขเฉพาะ ESI 5)
// ผู้ป่วย AUTO ใหม่ 1 รายต่อข้อ (R10) · ไม่ปิด Visit (R11) · คลิป 1 ไฟล์ต่อข้อ (clip-itemN)
// ตัวแก้ (dev-x 12 พ.ย. 2026 · index-Ra-7QGmf.js · ErTriageForm-Dy0ed28M.js): ชุดโซนที่ส่ง OPD ได้ = [ER_GREEN_ZONE, ER_ISOLATION_2_ZONE, ER_OBSERVE_ROOM] ·
//   เปิดหน้าต่างเมื่อ greenZoneOpdReferralEnabled + ESI 5 + ยังไม่ส่งต่อ + โซนปัจจุบันอยู่ในชุด · ปุ่ม [data-testid="er-triage-referral-action"] ·
//   ส่งต่อ = PATCH /er/encounters/<EN>/opd-referral {referredClinicId} · แจ้งเตือน "ส่งต่อผู้ป่วยไปคลินิกสำเร็จ"
//   เลือกโซน Observation มีหน้าต่าง "เปลี่ยนเป็น workflow สังเกตอาการ?" (ข้อความยังบอกว่า "จะไม่เปิดขั้นตอนส่งต่อ OPD" — จดเป็นข้อสังเกต)
// ทำต่อรายเดิม (ยังไม่บันทึกคัดกรอง): SBH3963_<ข้อ>=HN,VN,EN
// รัน: npx playwright test --headed --grep @SBH-3963   (ข้อเดียว: --grep "@SBH-3963-1( |$)")

type Zone = 'Resuscitation' | 'Urgency' | 'Observation' | 'Isolation 1' | 'Isolation 2';
const ZONES: Zone[] = ['Resuscitation', 'Urgency', 'Isolation 1', 'Isolation 2', 'Observation'];
const CLINIC = 'อายุรกรรม'; // R34 · dev-x ใช้ตัวแรกที่ชื่อมี "อายุรกรรม"
const REFERRAL_TITLE = 'ส่งต่อไปคลินิก';
const OBSERVE_CONFIRM = 'เปลี่ยนเป็น workflow สังเกตอาการ?';
const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3963' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const row = (label: string, want: string, got: string, same = want === got): CompareRow => ({ label, values: [want, got], same });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);

const STATE_FILE = path.join('.cache', 'SBH-3963', `visits-${SYSTEM}.json`); // เดิม process.env.SYSTEM (ไม่มีใครตั้ง) → รอบ Prod 13 พ.ย. ข้อ 1 ลงไฟล์ dev-x
function remember(key: string, v: ErVisit & { name: string }) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  let all: Record<string, unknown> = {};
  try { all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { /* ไฟล์ใหม่ */ }
  all[key] = { ...v, at: new Date().toISOString() };
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}

// ------------------------------------------------------------------------------------------------
const zoneButtons = (page: Page) => erTriagePanel(page).locator('[class*="er-triage-zone-options"] button');
const zoneButton = (page: Page, zone: Zone) => zoneButtons(page).filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
const pressedZone = async (page: Page) => {
  const all = await zoneButtons(page).evaluateAll((els) => els.filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => (e as HTMLElement).innerText));
  return ZONES.find((z) => all.some((t) => norm(t).startsWith(z))) ?? '(ไม่มี)';
};
const suggestedText = async (page: Page) => norm(await erTriagePanel(page).getByText(/^แนะนำ:/).first().innerText({ timeout: 3_000 }).catch(() => ''));
const levelBox = (page: Page, n: number) => erTriageLevel(page, n).locator('xpath=..');
const referralDialog = (page: Page) => page.getByRole('dialog', { name: REFERRAL_TITLE });
const referralButton = (page: Page) => page.getByTestId('er-triage-referral-action');

/** ปิดแจ้งเตือนสำเร็จของการบันทึกคัดกรองที่ค้างอยู่ (ไม่ให้บังหน้าต่าง / ปุ่ม) */
async function closeNotices(page: Page) {
  const closers = page.locator('.ant-notification-notice-close');
  for (let i = (await closers.count()) - 1; i >= 0; i--) await closers.nth(i).click({ timeout: 2_000 }).catch(() => undefined);
}

/** เปิดหน้า Visit แล้วรอฟอร์มคัดกรองโหลดครบ (แบบ SBH-3969) */
async function openVisitReady(page: Page, visit: ErVisit) {
  for (let attempt = 1; ; attempt++) {
    await gotoVisit(page, visit);
    const ok = await zoneButtons(page).first().waitFor({ state: 'visible', timeout: 150_000 }).then(() => true, () => false);
    if (ok || attempt >= 2) break;
    console.log(`    ฟอร์มคัดกรองของ ${visit.en} ไม่ขึ้นใน 150 วิ → เปิดหน้า Visit ใหม่`);
  }
  await expect(zoneButtons(page).first(), 'ฟอร์มคัดกรองต้องโหลดปุ่มโซน').toBeVisible({ timeout: 30_000 });
  await expect(erTriagePanel(page).getByText(/กำลังโหลดข้อมูลต้นทาง|Loading sources/)).toHaveCount(0, { timeout: 60_000 });
  await page.waitForTimeout(3_000);
}

/** ค่าตั้งของ Encounter ที่หน้าคัดกรองใช้ตัดสิน (GET /er/encounters/<EN>) */
async function encounterFlags(page: Page, auth: () => string, en: string) {
  const res = await page.request.get(`/cortex-api/er/encounters/${en}`, { headers: { authorization: auth() } });
  await expectOk(res, `อ่าน Encounter ${en}`);
  const j = (await res.json()) as Record<string, unknown>;
  return { enabled: j.greenZoneOpdReferralEnabled, referredClinicId: j.referredClinicId ?? null, currentLocationId: j.currentLocationId ?? null, blocked: j.sendToAnotherClinicBlockedReason ?? null };
}

/** ผู้ป่วย AUTO ใหม่ (หรือรายเดิมจาก env ที่ยังไม่บันทึกคัดกรอง) → อยู่หน้าฟอร์มคัดกรอง */
async function preparePatient(page: Page, key: string, note: (t: string, d: string) => void): Promise<ErVisit> {
  const env = process.env[`SBH3963_${key}`]?.split(',');
  if (env?.length === 3) {
    const v = { hn: env[0], vn: env[1], en: env[2] };
    note(`ผู้ป่วยข้อ ${key}`, `รายเดิม HN ${v.hn} · ${v.vn} · ${v.en}`);
    await openVisitReady(page, v);
    return v;
  }
  return test.step(`เตรียมข้อมูล: ผู้ป่วยข้อ ${key} AUTO ใหม่ + เปิด Visit ER`, async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient(`Opd3963I${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    const name = `${patient.firstName} ${patient.familyName}`;
    note(`ผู้ป่วยข้อ ${key}`, `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    remember(key, { ...visit, name });
    return visit;
  });
}

/** เลือกโซน (Observation มีหน้าต่างยืนยัน → ถ่ายภาพหน้าต่าง แล้วกด ยืนยัน) · คืนข้อความหน้าต่างยืนยัน ('' = ไม่มี) */
async function chooseZone(page: Page, zone: Zone): Promise<string> {
  const btn = zoneButton(page, zone);
  await btn.scrollIntoViewIfNeeded();
  if ((await btn.getAttribute('aria-pressed')) === 'true') return '';
  await btn.click();
  const confirm = page.getByRole('dialog', { name: OBSERVE_CONFIRM });
  let text = '';
  if (await confirm.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true, () => false)) {
    text = norm(await confirm.innerText());
    await page.waitForTimeout(600);
    await markEvidence(alerted(confirm, 'หน้าต่างยืนยันโซนสังเกตอาการ'), clicked(confirm.getByRole('button', { name: 'ยืนยัน' }), 'ยืนยัน'));
    await snapEvidence(page, `ก่อนกด — ยืนยันโซน ${zone}`);
    await clearEvidenceMarks(page);
    await confirm.getByRole('button', { name: 'ยืนยัน' }).click();
    await expect(confirm).toBeHidden();
  }
  await expect(btn, `ปุ่มโซน ${zone} ต้องถูกเลือก`).toHaveAttribute('aria-pressed', 'true');
  return text;
}

type SaveResult = { triage: { status: number; body: Record<string, unknown> }[]; toast: string };
/** กดบันทึก (saveErTriageForm) แล้วจด PATCH triage-result + แจ้งเตือน */
async function saveTriage(page: Page, visit: ErVisit, what: string): Promise<SaveResult> {
  const triage: SaveResult['triage'] = [];
  const onRes = (res: Response) => {
    const req = res.request();
    if (req.method() === 'PATCH' && new URL(res.url()).pathname === `/cortex-api/er/encounters/${visit.en}/triage-result`) {
      let body: Record<string, unknown> = {};
      try { body = JSON.parse(req.postData() ?? '{}'); } catch { /* ไม่ใช่ JSON */ }
      triage.push({ status: res.status(), body });
    }
  };
  page.on('response', onRes);
  const seen = (await notices(page)).length;
  const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
  await saveErTriageForm(page, what);
  await expectOk(await zoned, `${what}: PATCH triage-result`);
  const toast = norm(await waitNotice(page, seen, /คัดกรอง ER สำเร็จ|ไม่สำเร็จ/, 30_000).catch(() => ''));
  page.off('response', onRes);
  return { triage, toast };
}

/** เตรียมฟอร์ม: กรอกช่องบังคับ + ระดับ → (เริ่มคลิป) → เลือกโซน → ภาพก่อนกดบันทึก → บันทึก */
async function triageAndSave(page: Page, c: Ctx, visit: ErVisit, item: string, level: 4 | 5, zone: Zone) {
  await fillErTriageForm(page, { level, vitals: VITALS_NORMAL });
  await startClip(page, `item${item}`);
  const suggest = await suggestedText(page);
  c.note(`ข้อ ${item} โซนที่ระบบแนะนำ`, `${suggest || '(ไม่มีข้อความแนะนำ)'} · ปุ่มที่ถูกเลือกก่อนกด: ${await pressedZone(page)}`);
  let confirmText = '';
  let saved: SaveResult | undefined;
  await c.soft(`ข้อ ${item} ขั้น 1 คัดกรอง ESI ${level} + เลือกโซน ${zone} แล้วกดบันทึก`, async () => {
    confirmText = await chooseZone(page, zone);
    if (confirmText) c.note(`ข้อ ${item} หน้าต่างยืนยันโซน`, confirmText);
    await erTriageLevel(page, level).scrollIntoViewIfNeeded();
    await markEvidence(filled(levelBox(page, level), `ESI ${level}`), filled(zoneButton(page, zone), `โซน ${zone}`), clicked(erTriageSaveButton(page), 'บันทึก'));
    await snapEvidence(page, `ก่อนกด — บันทึก ESI ${level} · ${zone}`);
    await clearEvidenceMarks(page);
    saved = await saveTriage(page, visit, `ข้อ ${item} บันทึกคัดกรอง ESI ${level} / ${zone}`);
    const p = saved.triage.at(-1);
    c.note(`ข้อ ${item} คำสั่งที่ส่ง`, `PATCH triage-result ${JSON.stringify(saved.triage.map((x) => ({ status: x.status, ...x.body })))} · แจ้งเตือน "${saved.toast}"`);
    expect(p?.status, 'PATCH triage-result ต้องได้ 200').toBe(200);
    expect(Number(p?.body.triageLevel), `ESI ที่ส่งต้องเป็น ${level}`).toBe(level);
  });
  return { confirmText, saved };
}

type Ctx = ReturnType<typeof makeRunner> & { auth: () => string; cmp: (title: string, rows: CompareRow[], side?: 'left' | 'right' | 'bottom') => Promise<unknown> };
function ctx(page: Page): Ctx {
  const r = makeRunner(page);
  const auth = trackAuthorization(page);
  const cmp = (title: string, rows: CompareRow[], side: 'left' | 'right' | 'bottom' = 'right') => showCompareTable(page, `SBH-3963 ${title}`, ['Expected', 'จริง'], rows, { side });
  return { ...r, auth, cmp };
}

/** ตรวจว่าหน้าต่างส่งต่อขึ้นหลังบันทึก — ภาพหน้าต่าง + ตารางเทียบ */
async function expectReferralDialog(page: Page, c: Ctx, visit: ErVisit, item: string, zone: Zone) {
  const dialog = referralDialog(page);
  const shown = await dialog.waitFor({ state: 'visible', timeout: 45_000 }).then(() => true, () => false);
  const flags = await encounterFlags(page, c.auth, visit.en);
  c.note(`ข้อ ${item} Encounter (API)`, JSON.stringify(flags));
  const text = shown ? norm(await dialog.innerText()) : '';
  const rows = [
    row('หน้าต่าง "ส่งต่อไปคลินิก"', 'ขึ้น', shown ? 'ขึ้น' : 'ไม่ขึ้น (รอ 45 วิ)'),
    row('ข้อความในหน้าต่าง', 'ผู้ป่วยมีระดับคัดกรอง 5 กรุณาเลือกคลินิกปลายทาง…', shown ? text.slice(0, 60) : '-', /ระดับคัดกรอง 5/.test(text)),
    row('ช่องเลือกคลินิกปลายทาง', 'มี', shown && (await dialog.getByRole('combobox').count()) ? 'มี' : 'ไม่มี'),
    row('โซนที่บันทึก (ปุ่มที่เลือก)', zone, await pressedZone(page)),
  ];
  await closeNotices(page);
  await c.cmp(`ข้อ ${item} หลังบันทึก`, rows, 'bottom');
  if (shown) await markEvidence(expected(dialog, 'หน้าต่างส่งต่อไปคลินิก'));
  else await markEvidence(expected(zoneButton(page, zone), `Expected: หน้าต่างส่งต่อ · จริง: ไม่ขึ้น`));
  expect(bad(rows)).toEqual([]);
}

/** ข้อ 1 ขั้น 4: หน้ารายการ ER → ผู้ป่วยอยู่แท็บ "ส่งคลินิกอื่น" สถานะ "ส่งต่อ OPD แล้ว" (อ่านอย่างเดียว)
 *  Prod 13 พ.ย.: เปิดหน้ารายการแล้วแอปหมุนโหลดค้าง > 60 วิ → เปิดใหม่สูงสุด 3 รอบ */
async function checkSentToClinic(page: Page, c: Ctx, visit: ErVisit, clip: string) {
  for (let attempt = 1; ; attempt++) {
    const ok = await gotoErPatientList(page).then(() => true, () => false);
    if (ok) break;
    if (attempt >= 3) await gotoErPatientList(page); // รอบสุดท้ายให้ล้มพร้อม error เดิม
    console.log(`    หน้ารายการ ER ไม่พร้อมใน 60 วิ (รอบ ${attempt}) → เปิดใหม่`);
  }
  await filterErListByHn(page, visit.hn);
  await startClip(page, clip);
  await c.soft('ข้อ 1 ขั้น 4 หน้ารายการ ER: ผู้ป่วยอยู่แท็บ "ส่งคลินิกอื่น"', async () => {
    const tab = erListTab(page, 'sent-to-clinic');
    const line = erListRow(page, visit.en).first();
    await expect(async () => {
      await tab.click();
      await line.waitFor({ state: 'visible', timeout: 5_000 });
    }).toPass({ timeout: 90_000 });
    const text = norm(await line.innerText());
    const status = norm(await (await erListCell(page, line, 'สถานะ')).innerText().catch(() => ''));
    const state = await fetchErEncounterState(page, c.auth(), visit.en, bangkokToday()).catch(() => undefined);
    c.note('ข้อ 1 แถวแท็บส่งคลินิกอื่น', `${text.slice(0, 300)} · API patientStatus=${state?.patientStatus} (${state?.latestStatusCode})`);
    const rows = [
      row('แท็บที่พบผู้ป่วย', 'ส่งคลินิกอื่น', 'ส่งคลินิกอื่น'),
      row('สถานะในแถว', 'ส่งต่อ OPD แล้ว', status || text.slice(0, 40), /ส่งต่อ OPD แล้ว/.test(status || text)),
      row('สถานะ Encounter (API)', 'sent_to_clinic', String(state?.patientStatus ?? '-')),
    ];
    await c.cmp('ข้อ 1 หน้ารายการ ER', rows, 'bottom');
    await markEvidence(expected(tab, 'แท็บ ส่งคลินิกอื่น'), expected(line, `HN ${visit.hn} · ส่งต่อ OPD แล้ว`));
    expect(bad(rows)).toEqual([]);
  });
  await hideCompareTable(page);
}

// ================================================================================================
test.describe('SBH-3963 ESI 5 + โซน Observation ส่งต่อ OPD / เลือกคลินิกได้ (Retest การ์ดบั๊ก)', () => {
  test.setTimeout(30 * 60_000);

  test('ข้อ 1: ESI 5 + Observation → หน้าต่างส่งต่อ → เลือกคลินิก → ส่งต่อ OPD', { tag: ['@SBH-3963', '@SBH-3963-1'], annotation: [linear] }, async ({ page }) => {
    const c = ctx(page);
    await page.addInitScript(recordNotices);
    // ตรวจขั้น 4 ซ้ำแบบอ่านอย่างเดียวกับรายที่ส่งต่อแล้ว (Prod 13 พ.ย.: หน้ารายการ ER โหลดแอปค้าง > 60 วิ ขั้น 4 ล้ม) — SBH3963_1_LIST=HN,VN,EN
    const listOnly = process.env.SBH3963_1_LIST?.split(',');
    if (listOnly?.length === 3) {
      const v = { hn: listOnly[0], vn: listOnly[1], en: listOnly[2] };
      c.note('ผู้ป่วยข้อ 1 (ตรวจขั้น 4 ซ้ำ อ่านอย่างเดียว)', `HN ${v.hn} · ${v.vn} · ${v.en}`);
      await checkSentToClinic(page, c, v, 'item1-list');
      c.finish();
      return;
    }
    const visit = await preparePatient(page, '1', c.note);
    await triageAndSave(page, c, visit, '1', 5, 'Observation');
    await c.soft('ข้อ 1 ขั้น 2 หลังบันทึก: หน้าต่าง "ส่งต่อไปคลินิก" ขึ้น', () => expectReferralDialog(page, c, visit, '1', 'Observation'));
    await hideCompareTable(page);
    let clinic = '';
    let sentOk = false;
    await c.soft(`ข้อ 1 ขั้น 3 เลือกคลินิก (${CLINIC}) แล้วกด ส่งต่อ`, async () => {
      const dialog = referralDialog(page);
      await expect(dialog).toBeVisible();
      await dialog.getByRole('combobox').first().click();
      await page.keyboard.type(CLINIC);
      const target = options(page).filter({ hasText: CLINIC }).first();
      await expect(target, `ต้องมีคลินิกที่ชื่อมี "${CLINIC}"`).toBeVisible({ timeout: 20_000 });
      clinic = norm(await target.innerText());
      await pick(target);
      const ok = dialog.getByRole('button', { name: 'ส่งต่อ', exact: true });
      await expect(ok).toBeEnabled();
      await markEvidence(filled(dialog.locator('.ant-select').first(), `คลินิก ${clinic}`), clicked(ok, 'ส่งต่อ'));
      await snapEvidence(page, 'ก่อนกด — ส่งต่อ');
      await clearEvidenceMarks(page);
      const seen = (await notices(page)).length;
      const sent = page.waitForResponse((r) => r.request().method() === 'PATCH' && new URL(r.url()).pathname === `/cortex-api/er/encounters/${visit.en}/opd-referral`, { timeout: 45_000 });
      await ok.click();
      const res = await sent;
      const toast = norm(await waitNotice(page, seen, /ส่งต่อผู้ป่วย/, 30_000).catch(() => ''));
      c.note('ข้อ 1 ส่งต่อ', `คลินิก ${clinic} · PATCH opd-referral ${res.status()} ${res.request().postData() ?? ''} · แจ้งเตือน "${toast}"`);
      const toastLoc = page.locator('.ant-notification-notice').filter({ hasText: /ส่งต่อผู้ป่วย/ }).last();
      if (await toastLoc.isVisible().catch(() => false)) {
        await toastLoc.hover({ timeout: 3_000 }).catch(() => undefined);
        await markEvidence(alerted(toastLoc, toast.slice(0, 40)));
      }
      const rows = [
        row('PATCH opd-referral', '200', String(res.status())),
        row('แจ้งเตือน', 'ส่งต่อผู้ป่วยไปคลินิกสำเร็จ', toast || '(ไม่มี)', toast.includes('ส่งต่อผู้ป่วยไปคลินิกสำเร็จ')),
        row('หน้าต่างส่งต่อ', 'ปิด', (await dialog.isVisible()) ? 'ยังเปิด' : 'ปิด'),
      ];
      await c.cmp('ข้อ 1 ส่งต่อ', rows, 'bottom');
      sentOk = res.status() === 200;
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    if (sentOk) {
      await startClip(page, 'gap');
      await checkSentToClinic(page, c, visit, 'item1-list');
    }
    await startClip(page, 'after');
    c.finish();
  });

  test('ข้อ 2: ESI 5 + Observation → กด ภายหลัง → ปุ่มส่งต่อไปคลินิกยังแสดง', { tag: ['@SBH-3963', '@SBH-3963-2'], annotation: [linear] }, async ({ page }) => {
    const c = ctx(page);
    await page.addInitScript(recordNotices);
    const visit = await preparePatient(page, '2', c.note);
    await triageAndSave(page, c, visit, '2', 5, 'Observation');
    await c.soft('ข้อ 2 ขั้น 2 หลังบันทึก: หน้าต่าง "ส่งต่อไปคลินิก" ขึ้น', () => expectReferralDialog(page, c, visit, '2', 'Observation'));
    await hideCompareTable(page);
    await c.soft('ข้อ 2 ขั้น 3 กด ภายหลัง → หน้าต่างปิด · ปุ่ม "ส่งต่อไปคลินิก" แสดงในหน้าคัดกรอง', async () => {
      const dialog = referralDialog(page);
      await expect(dialog).toBeVisible();
      const later = dialog.getByRole('button', { name: 'ภายหลัง' });
      await markEvidence(clicked(later, 'ภายหลัง'));
      await snapEvidence(page, 'ก่อนกด — ภายหลัง');
      await clearEvidenceMarks(page);
      await later.click();
      await expect(dialog).toBeHidden();
      const shown = await referralButton(page).waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
      const rows = [row('หน้าต่างส่งต่อ', 'ปิด', (await dialog.isVisible()) ? 'ยังเปิด' : 'ปิด'), row('ปุ่ม "ส่งต่อไปคลินิก"', 'แสดง', shown ? 'แสดง' : 'ไม่แสดง')];
      if (shown) {
        const disabled = await referralButton(page).getByRole('button').isDisabled().catch(() => false);
        rows.push(row('ปุ่มกดได้', 'ใช่', disabled ? 'ไม่ (disabled)' : 'ใช่'));
        await referralButton(page).scrollIntoViewIfNeeded();
      }
      await c.cmp('ข้อ 2 หลังกดภายหลัง', rows, 'bottom');
      await markEvidence(shown ? expected(referralButton(page), 'ปุ่มส่งต่อไปคลินิก') : expected(zoneButton(page, 'Observation'), 'Expected: ปุ่มส่งต่อ · จริง: ไม่แสดง'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'gap');
    await openVisitReady(page, visit);
    await startClip(page, 'item2-reload');
    await c.soft('ข้อ 2 ขั้น 4 รีเฟรช: ปุ่มยังแสดง → กดแล้วเปิดหน้าต่างเลือกคลินิก', async () => {
      const shown = await referralButton(page).waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
      const rows = [row('ปุ่ม "ส่งต่อไปคลินิก" หลังรีเฟรช', 'แสดง', shown ? 'แสดง' : 'ไม่แสดง')];
      if (shown) {
        await referralButton(page).scrollIntoViewIfNeeded();
        await markEvidence(clicked(referralButton(page), 'ส่งต่อไปคลินิก'));
        await snapEvidence(page, 'ก่อนกด — ปุ่มส่งต่อไปคลินิก (หลังรีเฟรช)');
        await clearEvidenceMarks(page);
        await referralButton(page).getByRole('button').click();
        const dialog = referralDialog(page);
        const open = await dialog.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
        rows.push(row('กดปุ่มแล้วหน้าต่างเลือกคลินิกเปิด', 'เปิด', open ? 'เปิด' : 'ไม่เปิด'));
        if (open) {
          await dialog.getByRole('combobox').first().click();
          const count = await options(page).first().waitFor({ state: 'visible', timeout: 20_000 }).then(() => options(page).count(), () => 0);
          rows.push(row('รายชื่อคลินิกปลายทาง', 'มีให้เลือก', count ? `มี (${count} รายการที่เห็น)` : 'ไม่มี', count > 0));
          await c.cmp('ข้อ 2 หลังรีเฟรช', rows, 'bottom');
          await markEvidence(expected(dialog, 'หน้าต่างเลือกคลินิก'));
          await snapEvidence(page, 'ผ่าน — หน้าต่างเลือกคลินิกจากปุ่ม');
          await page.keyboard.press('Escape'); // ปิดรายการ dropdown
          await clearEvidenceMarks(page);
          await hideCompareTable(page);
          // ไม่ส่งต่อในข้อนี้ → กด ภายหลัง ปิดหน้าต่าง (ปุ่มต้องยังแสดง)
          await dialog.getByRole('button', { name: 'ภายหลัง' }).click();
          await expect(dialog).toBeHidden();
          rows.push(row('กดภายหลังอีกครั้ง → ปุ่มยังแสดง', 'แสดง', (await referralButton(page).isVisible()) ? 'แสดง' : 'ไม่แสดง'));
        }
      }
      await c.cmp('ข้อ 2 หลังรีเฟรช', rows, 'bottom');
      await markEvidence(shown ? expected(referralButton(page), 'ปุ่มส่งต่อไปคลินิก') : expected(zoneButton(page, 'Observation'), 'Expected: ปุ่มส่งต่อ · จริง: ไม่แสดง'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    c.finish();
  });

  test('ข้อ 3: ESI 5 + Isolation 1 → หน้าต่างส่งต่อยังขึ้น (ควบคุม)', { tag: ['@SBH-3963', '@SBH-3963-3'], annotation: [linear] }, async ({ page }) => {
    const c = ctx(page);
    await page.addInitScript(recordNotices);
    const visit = await preparePatient(page, '3', c.note);
    await triageAndSave(page, c, visit, '3', 5, 'Isolation 1');
    await c.soft('ข้อ 3 ขั้น 2 หลังบันทึก: หน้าต่าง "ส่งต่อไปคลินิก" ขึ้น', () => expectReferralDialog(page, c, visit, '3', 'Isolation 1'));
    await hideCompareTable(page);
    await c.soft('ข้อ 3 ขั้น 3 กด ภายหลัง → ปุ่ม "ส่งต่อไปคลินิก" แสดง', async () => {
      const dialog = referralDialog(page);
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'ภายหลัง' }).click();
      await expect(dialog).toBeHidden();
      const shown = await referralButton(page).waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
      const rows = [row('ปุ่ม "ส่งต่อไปคลินิก"', 'แสดง', shown ? 'แสดง' : 'ไม่แสดง')];
      if (shown) await referralButton(page).scrollIntoViewIfNeeded();
      await c.cmp('ข้อ 3 หลังกดภายหลัง', rows, 'bottom');
      await markEvidence(shown ? expected(referralButton(page), 'ปุ่มส่งต่อไปคลินิก') : expected(zoneButton(page, 'Isolation 1'), 'Expected: ปุ่มส่งต่อ · จริง: ไม่แสดง'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    c.finish();
  });

  test('ข้อ 4: ESI 4 + Observation → ไม่มีหน้าต่าง / ปุ่มส่งต่อ (ควบคุม)', { tag: ['@SBH-3963', '@SBH-3963-4'], annotation: [linear] }, async ({ page }) => {
    const c = ctx(page);
    await page.addInitScript(recordNotices);
    const visit = await preparePatient(page, '4', c.note);
    await triageAndSave(page, c, visit, '4', 4, 'Observation');
    await c.soft('ข้อ 4 ขั้น 2 หลังบันทึก (รอ 20 วิ): ไม่มีหน้าต่างส่งต่อ · ไม่มีปุ่มส่งต่อไปคลินิก', async () => {
      const dialogShown = await referralDialog(page).waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
      const buttonShown = await referralButton(page).isVisible().catch(() => false);
      const flags = await encounterFlags(page, c.auth, visit.en);
      c.note('ข้อ 4 Encounter (API)', JSON.stringify(flags));
      const rows = [
        row('หน้าต่าง "ส่งต่อไปคลินิก"', 'ไม่ขึ้น', dialogShown ? 'ขึ้น' : 'ไม่ขึ้น'),
        row('ปุ่ม "ส่งต่อไปคลินิก"', 'ไม่แสดง', buttonShown ? 'แสดง' : 'ไม่แสดง'),
        row('ระดับที่บันทึก', 'ESI 4', (await erTriageLevel(page, 4).isChecked().catch(() => false)) ? 'ESI 4' : '?'),
        row('โซนที่บันทึก', 'Observation', await pressedZone(page)),
      ];
      await closeNotices(page);
      // รอบแรก (run3) ตารางเทียบ bottom บังปุ่มโซน Observation (หน้า Overview แผงคัดกรองแคบ) → เลื่อนปุ่มมากลางจอ + ตารางด้านขวา
      await zoneButton(page, 'Observation').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(800);
      await c.cmp('ข้อ 4 หลังบันทึก', rows, 'right');
      await markEvidence(expected(levelBox(page, 4), 'ESI 4'), expected(zoneButton(page, 'Observation'), 'Observation · ไม่มีหน้าต่างส่งต่อ'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    c.finish();
  });
});

