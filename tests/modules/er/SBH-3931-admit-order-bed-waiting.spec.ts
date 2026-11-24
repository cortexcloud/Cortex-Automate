import { type Browser, type Locator, type Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, openCarePanel, trackOpenedErVisits, type ErVisit } from '../../../helpers/functions/er';
import { graphqlMutation } from '../../../helpers/functions/er-disposition';
import { erListRow, erListTab, erListTabCount, filterErListByHn, gotoErPatientList, hnSearchBox, openErListTab, type ErListTabKey } from '../../../helpers/functions/er-list';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { ipdDischarge, putToBed } from '../../../helpers/functions/ipd-admit';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { gotoVisit, openPatientAs, VITALS_NORMAL } from '../../../mock-data/uat-play';
import { authFile, envName } from '../../../utils/env';

// SBH-3931 [ER][Admit order] ผู้ป่วยรอเตียง / ผู้ป่วยใน — EXE SBH-4215 · TC-SBH-3931-001…010 (SBH-4219…4228) · Dev-X
// flag admit-request.physician-draft ต้องเปิด (ผู้ใช้เปิด 14 พ.ย. 2026) — ไม่เปิด = หอผู้ป่วยยังบังคับ
// พฤติกรรมจริงที่สำรวจ 14 พ.ย. (dev-x index-L5zcTW-b.js):
//   แพทย์ (Doctor) ส่งคำขอ → สถานะคำขอ drafted (เลือกหอหรือไม่ก็ตาม) → ผู้ป่วย patientStatus bed_waiting · ปุ่ม ⋮ เพิ่มเติม disabled
//   พยาบาล (Nurse) เลือกหอ → ส่งคำขอ (EditPatientAdmitRequest) → requested → ⋮ ยกเลิกได้ (แพทย์ก็กดได้) · ช่อง "จากแผนก" ไม่มี * แต่ต้องเลือก ไม่งั้นปุ่มส่งคำขอกดไม่ได้
// ผู้ป่วย AUTO 5 ราย (หน้าต่างหลัก = Super_User ทำขั้นเตรียม / AN / การเงิน / ลงเตียง · หน้าต่าง Doctor ทำขั้นของ TC + ดูรายการผู้ป่วย ER · หน้าต่าง Nurse ส่งคำขอ)
//   A: TC-002 → TC-003 → TC-001 · B: TC-004 → TC-005 · C: AN ไม่ลงเตียง → TC-008 → TC-010 → ปิด Visit → TC-006 · D: AN → ลงเตียง SBHAUTO (R97) → TC-007 · E: ปิด Visit → TC-009
// รัน: npx playwright test --headed --grep @SBH-3931 (รายเดียว: @SBH-3931-A … -E)
// ทำต่อรายเดิม: SBH3931_VISIT="<HN>,<VN>,<EN>" + SBH3931_FROM=<ขั้น> · ไม่ปิด Visit ตอนพัง: SBH3931_KEEP=1

const opts = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const selectAfter = (scope: Locator, label: RegExp) => scope.getByText(label).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
const FROM = Number(process.env.SBH3931_FROM ?? 0);

/** หน้ารายการผู้ป่วย ER — dev-x 14 พ.ย. ช่วงเครื่องมีเทสอื่นรันซ้อน หน้าค้างวงหมุนเกิน 60 วิ → โหลดซ้ำสูงสุด 3 รอบ */
async function openList(page: Page) {
  for (let i = 1; ; i++) {
    try {
      await gotoErPatientList(page);
      return;
    } catch (e) {
      if (i >= 3) throw e;
      console.log(`    หน้ารายการผู้ป่วย ER โหลดไม่ขึ้น รอบ ${i} — โหลดใหม่`);
    }
  }
}

/** หน้าต่าง Doctor อัดวิดีโอด้วย screencast (startClip ต่อ TC ได้) */
async function openDoctor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  return context.newPage();
}

async function openPatient(page: Page, visit: ErVisit) {
  await gotoVisit(page, visit);
  await page.waitForTimeout(2_000);
}

async function triage(page: Page, visit: ErVisit) {
  const panel = erTriagePanel(page);
  // dev-x 17 พ.ย. (หลัง deploy 18:21): ฟอร์มย่อยขึ้น "ไม่สามารถแสดงฟอร์มได้" ทุกส่วน → กด ดาวน์โหลดอีกครั้ง วนจนขึ้นครบ (แบบ SBH-3610)
  const main = page.getByRole('main');
  await expect(async () => {
    const retry = main.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
    for (let k = await retry.count(); k > 0; k--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first()).toBeVisible({ timeout: 15_000 });
    await expect(main.getByText('ไม่สามารถแสดงฟอร์มได้')).toHaveCount(0, { timeout: 5_000 });
  }, 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toPass({ timeout: 240_000 });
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

/** ลงทะเบียนผู้ป่วยใหม่ → Visit ER → คัดกรอง ESI 3 (หรือทำต่อรายเดิมจาก SBH3931_VISIT) */
async function preparePatient(page: Page, label: string, opened: Map<string, ErVisit>, note: (t: string, d: string) => void): Promise<ErVisit> {
  const resume = process.env.SBH3931_VISIT?.split(',').map((s) => s.trim());
  if (resume?.length === 3) {
    const visit = { hn: resume[0], vn: resume[1], en: resume[2] } as ErVisit;
    opened.set(visit.en, visit);
    note('ผู้ป่วย', `${label} ทำต่อ HN ${visit.hn} · ${visit.vn} · ${visit.en} (ขั้น ${FROM})`);
    // รายเดิมที่ล้มตอนคัดกรอง: SBH3931_TRIAGE=1 เปิดหน้า Visit แล้วคัดกรองก่อนทำต่อ
    if (process.env.SBH3931_TRIAGE) {
      await gotoVisit(page, visit);
      await triage(page, visit);
    }
    return visit;
  }
  for (let i = 1; ; i++) { try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; } }
  const patient = newTestPatient(`${label}3931`);
  const visit = await registerAndOpenErVisit(page, patient);
  opened.set(visit.en, visit);
  if (envName() === 'sbh-prod') recordMockPatient('SBH-3931', patient, visit, `SBH-3931 ผู้ป่วย ${label} · Visit ER + คัดกรอง + คำขอ Admit · จำหน่าย IPD / ปิด Visit ที่การเงินท้ายเทส (ผู้ใช้อนุญาต 17 พ.ย. 2026)`);
  note('ผู้ป่วย', `${label}: ${patient.firstName} ${patient.familyName} · HN ${visit.hn} · VN ${visit.vn} · EN ${visit.en}`);
  await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
  await triage(page, visit);
  return visit;
}

const admitPanelReady = (page: Page) => page.getByRole('main').getByText(/^(รายละเอียดการรับไว้รักษา|Admit Request Form)$/).first();
const admitStatusTag = (page: Page) => page.getByRole('main').getByText(/^(drafted|requested|booked|admitted|cancelled|rejected)$/).first();
const submitButton = (page: Page) => page.getByRole('main').getByRole('button', { name: /^check( ส่งคำขอ)?$/ }).first();
const moreButton = (page: Page) => page.getByRole('main').getByRole('button', { name: /เพิ่มเติม/ }).first();

async function openAdmitPanel(page: Page, visit: ErVisit) {
  await openPatient(page, visit);
  await openCarePanel(page, 'สร้าง Admit Order', admitPanelReady(page));
  await page.waitForTimeout(2_000);
}

/** แพทย์กรอก การวินิจฉัยเบื้องต้น (เลือก ICD K30) + อาการสำคัญ + จากแผนก — ไม่เลือกหอผู้ป่วย */
async function doctorFill(page: Page) {
  const main = page.getByRole('main');
  const dx = main.getByRole('combobox', { name: 'การวินิจฉัยเบื้องต้น' });
  await dx.fill('K30');
  const dxOpt = opts(page).filter({ hasText: /^K30 / }).first();
  await expect(dxOpt, 'ค้น ICD K30 ต้องมีตัวเลือก').toBeVisible({ timeout: 30_000 });
  await dxOpt.click();
  const cc = main.getByText(/อาการสำคัญ :/).first().locator('xpath=following::*[self::input or self::textarea][1]');
  await cc.fill('ทดสอบ SBH-3931');
  const dept = selectAfter(main, /จากแผนก :/);
  if (!(await dept.locator('.ant-select-content-value, .ant-select-selection-item').count())) {
    await dept.click();
    await expect(opts(page).first()).toBeVisible();
    const er = opts(page).filter({ hasText: /ฉุกเฉิน|ER|Emergency/i }).first();
    await ((await er.count()) ? er : opts(page).first()).click();
  }
  await page.mouse.move(960, 700);
  await page.waitForTimeout(800);
  return { dx, cc, dept, ward: selectAfter(main, /หอผู้ป่วย :/) };
}

/** กดส่งคำขอ → dialog ยืนยัน → คืน response ของ mutation ที่ส่ง */
async function submitRequest(page: Page, op: 'CreatePatientAdmitRequest' | 'EditPatientAdmitRequest') {
  const res = graphqlMutation(page, op, 40_000);
  await submitButton(page).click();
  const dialog = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
  await dialog.waitFor({ timeout: 15_000 });
  await dialog.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  const r = await res;
  const body = (await r.json()) as { data?: Record<string, { id: number; latestStatusCode: string; ward: { name: string } | null }>; errors?: { message: string }[] };
  const data = body.data ? Object.values(body.data)[0] : undefined;
  return { status: r.status(), errors: body.errors, id: data?.id, code: data?.latestStatusCode, ward: data?.ward?.name ?? null };
}

/**
 * ขั้นเตรียม: แพทย์ส่งคำขอในหน้าต่าง Doctor (flag เปิด = drafted ไม่ต้องเลือกหอ)
 * SBH3931_DOC_WARD=1 (Retest 18 พ.ย. ผู้ใช้เลือก "รัน B–E แบบแพทย์เลือกหอ" ตอน flag ปิด — หอ / วันที่บังคับ): แพทย์เลือกหอ + วันที่ก่อนส่ง
 */
async function doctorDraft(doc: Page, visit: ErVisit, note: (t: string, d: string) => void) {
  await openAdmitPanel(doc, visit);
  await doctorFill(doc);
  if (process.env.SBH3931_DOC_WARD) {
    const w = await pickWardAndDate(doc, 'แพทย์');
    note('เตรียม — แพทย์เลือกหอ', `${w} + วันที่จะรับไว้รักษา (flag ปิด หอ / วันที่บังคับ)`);
  }
  const r = await submitRequest(doc, 'CreatePatientAdmitRequest');
  expect(r.errors, 'แพทย์ส่งคำขอ Admit ต้องไม่มี error').toBeUndefined();
  note('เตรียม — แพทย์ส่งคำขอ', `คำขอ #${r.id} สถานะ ${r.code} · หอ ${r.ward ?? '(ว่าง)'}`);
  return r;
}

/** เลือกหออายุรกรรม ชาย + วันที่จะรับไว้รักษา (วันนี้) จนปุ่มส่งคำขอกดได้ — คืนชื่อหอ */
async function pickWardAndDate(page: Page, who: string): Promise<string> {
  const ward = selectAfter(page.getByRole('main'), /หอผู้ป่วย :/);
  await ward.click();
  await expect(opts(page).first()).toBeVisible();
  await page.keyboard.type('อายุรกรรม ชาย', { delay: 30 });
  await page.waitForTimeout(800);
  const pref = opts(page).filter({ hasText: /^หออายุรกรรม ชาย$/ }).first();
  const choice = (await pref.count()) ? pref : opts(page).first();
  const wardName = norm(await choice.innerText());
  await choice.click();
  await page.waitForTimeout(800);
  const date = page.getByRole('main').getByText(/วันที่จะรับไว้รักษา :/).first().locator('xpath=following::input[1]');
  await expect(async () => {
    if (await submitButton(page).isEnabled()) return;
    await date.click();
    const today = page.locator('.ant-picker-dropdown:visible .ant-picker-cell-today').first();
    if (await today.waitFor({ timeout: 3_000 }).then(() => true, () => false)) await today.click();
    else await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    await expect(submitButton(page)).toBeEnabled({ timeout: 2_000 });
  }, `${who}เลือกหอ + วันที่จะรับไว้รักษา แล้วปุ่มส่งคำขอต้องกดได้`).toPass({ timeout: 30_000 });
  await page.mouse.move(960, 700);
  await markEvidence(filled(ward, wardName), filled(date, 'วันที่จะรับไว้รักษา'), clicked(submitButton(page), `ส่งคำขอ (${who})`));
  await snapEvidence(page, `ก่อนกด — ${who}เลือกหอ ส่งคำขอ`);
  await clearEvidenceMarks(page);
  return wardName;
}

/** ขั้นเตรียม: พยาบาลเลือกหอ (ตัวเลือกแรก = หออายุรกรรม ชาย ที่มีเตียง SBHAUTO) → ส่งคำขอ → requested */
async function nurseSend(browser: Browser, visit: ErVisit, note: (t: string, d: string) => void): Promise<string> {
  const nurse = await openPatientAs(browser, 'Nurse', visit.hn, visit);
  try {
    await nurse.waitForTimeout(2_000);
    await openCarePanel(nurse, 'สร้าง Admit Order', admitPanelReady(nurse));
    await nurse.waitForTimeout(2_000);
    const ward = selectAfter(nurse.getByRole('main'), /หอผู้ป่วย :/);
    await ward.click();
    await expect(opts(nurse).first()).toBeVisible();
    await nurse.keyboard.type('อายุรกรรม ชาย', { delay: 30 });
    await nurse.waitForTimeout(800);
    // หออายุรกรรม ชาย = หอที่มีเตียง SBHAUTO ทั้ง dev-x และ SBH Prod (ตัวเลือกแรกของ Prod ไม่ใช่หอนี้)
    const pref = opts(nurse).filter({ hasText: /^หออายุรกรรม ชาย$/ }).first();
    const choice = (await pref.count()) ? pref : opts(nurse).first();
    const wardName = norm(await choice.innerText());
    await choice.click();
    await nurse.waitForTimeout(800);
    // dev-x 14 พ.ย.: สำหรับพยาบาล "วันที่จะรับไว้รักษา *" แสดงวันนี้ไว้แต่ฟอร์มยังไม่มีค่า → ปุ่มส่งคำขอ disabled จนกว่าจะกดเลือกวันเอง
    const date = nurse.getByRole('main').getByText(/วันที่จะรับไว้รักษา :/).first().locator('xpath=following::input[1]');
    await expect(async () => {
      if (await submitButton(nurse).isEnabled()) return;
      await date.click();
      const today = nurse.locator('.ant-picker-dropdown:visible .ant-picker-cell-today').first();
      if (await today.waitFor({ timeout: 3_000 }).then(() => true, () => false)) await today.click();
      else await nurse.keyboard.press('Enter');
      await nurse.waitForTimeout(800);
      await expect(submitButton(nurse)).toBeEnabled({ timeout: 2_000 });
    }, 'พยาบาลเลือกหอ + วันที่จะรับไว้รักษา แล้วปุ่มส่งคำขอต้องกดได้').toPass({ timeout: 30_000 });
    await nurse.mouse.move(960, 700);
    await markEvidence(filled(ward, wardName), filled(date, 'วันที่จะรับไว้รักษา'), clicked(submitButton(nurse), 'ส่งคำขอ (Nurse)'));
    await snapEvidence(nurse, 'ก่อนกด — Nurse เลือกหอ ส่งคำขอ');
    await clearEvidenceMarks(nurse);
    const r = await submitRequest(nurse, 'EditPatientAdmitRequest');
    expect(r.errors, 'พยาบาลส่งคำขอ Admit ต้องไม่มี error').toBeUndefined();
    expect(r.code, 'พยาบาลส่งคำขอแล้วคำขอต้องเป็น requested').toBe('requested');
    note('เตรียม — พยาบาลส่งคำขอ', `คำขอ #${r.id} → ${r.code} · หอ ${r.ward}`);
    return r.ward ?? wardName;
  } finally {
    await nurse.context().close();
  }
}

/**
 * ศูนย์จัดการเตียง → แท็บคำขอ Admit → แถว HN → `สร้าง AN` (ผูกกับคำขอ — admitRequestId) → **ไม่เลือกเลขเตียง** · ประเภทการรับ / รับ Admit จาก = ตัวเลือกแรก → ส่งข้อมูล
 * dev-x 14 พ.ย. 2026: เมนู "จัดการ Admission" ในหน้าผู้ป่วย (createAdmissionWithoutBed) ได้ AN ที่ไม่ผูกกับคำขอ / Encounter ER (an = null) — ห้ามใช้กับการ์ดนี้
 */
async function createAnNoBed(page: Page, visit: ErVisit, auth: () => string): Promise<string> {
  const main = page.getByRole('main');
  await page.goto('/cortex/admission-center/admission-management?tab=admit-request-list');
  const row = main.getByRole('row').filter({ hasText: visit.hn }).first();
  await row.waitFor({ timeout: 90_000 });
  const create = row.getByRole('button', { name: 'สร้าง AN' });
  await markEvidence(clicked(create, 'สร้าง AN'));
  await snapEvidence(page, 'ก่อนกด — ศูนย์จัดการเตียง สร้าง AN');
  await clearEvidenceMarks(page);
  await create.click();
  await page.waitForURL(/admitRequestId=/, { timeout: 60_000 });
  await main.getByText('รายละเอียด Admit').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  const sticker = main.getByRole('checkbox', { name: 'พิมพ์สติ๊กเกอร์ AN เมื่อบันทึก' });
  if (await sticker.isChecked().catch(() => false)) await sticker.uncheck();
  for (const label of [/^ประเภทการรับ Admit :/, /^รับ Admit จาก :/]) {
    const sel = selectAfter(main, label);
    if (!/^\s*เลือก\s*$/.test(await sel.innerText())) continue;
    await sel.click();
    await expect(opts(page).first()).toBeVisible({ timeout: 15_000 });
    await opts(page).first().click({ timeout: 4_000 }).catch(() => opts(page).first().click({ force: true }));
    await page.waitForTimeout(600);
  }
  const bed = selectAfter(main, /^เลขเตียง :/);
  await expect(bed, 'ไม่เลือกเลขเตียง').toContainText('เลือก');
  const submit = main.getByRole('button', { name: 'check ส่งข้อมูล' });
  await expect(submit).toBeEnabled();
  await page.mouse.move(960, 900);
  await markEvidence(expected(bed, 'ไม่เลือกเลขเตียง'), clicked(submit, 'ส่งข้อมูล'));
  await snapEvidence(page, 'ก่อนกด — สร้าง AN ไม่เลือกเตียง');
  await clearEvidenceMarks(page);
  await submit.click();
  const dialog = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
  if (await dialog.waitFor({ timeout: 15_000 }).then(() => true, () => false)) await dialog.getByRole('button', { name: /ยืนยัน/ }).first().click();
  let an = '';
  await expect.poll(async () => {
    an = (await apiState(page, auth, visit.en)).an ?? '';
    return an;
  }, { timeout: 120_000, intervals: [3_000], message: 'Encounter ER ต้องได้ AN หลังสร้าง AN จากคำขอ' }).not.toBe('');
  const head = main.getByText(new RegExp(`AN:? ?${an}`)).first();
  if (await head.isVisible().catch(() => false)) await markEvidence(expected(head, `ได้ AN ${an} (ไม่มีเตียง)`));
  await snapEvidence(page, `หลังกด — สร้าง AN ${an}`);
  await clearEvidenceMarks(page);
  return an;
}

async function apiState(page: Page, auth: () => string, en: string) {
  const r = await page.request.get(`/cortex-api/er/encounters/${en}`, { headers: { authorization: auth() } });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  const d = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());
  const b = await page.request.get(`/cortex-api/er/dashboard/encounters?date=${d}`, { headers: { authorization: auth() } });
  const row = (((await b.json().catch(() => [])) as Record<string, unknown>[]).find((x) => x.en === en) ?? {}) as Record<string, unknown>;
  return { an: (j.an ?? row.an ?? null) as string | null, patientStatus: String(row.patientStatus ?? '-'), admitRequestStatus: String(row.admitRequestStatus ?? '-'), visitClosed: String(row.visitClosed ?? '-') };
}

/** หน้ารายการผู้ป่วย ER (Doctor): ค้นหา HN → กดแท็บ → ผู้ป่วยต้องอยู่ / ไม่อยู่ */
async function checkInTab(doc: Page, visit: ErVisit, key: ErListTabKey, present: boolean, why: string, extra?: { an?: string | null; state?: Record<string, string> }) {
  if (!doc.url().includes('/er/dashboard')) await openList(doc);
  await filterErListByHn(doc, visit.hn);
  await openErListTab(doc, key);
  await doc.waitForTimeout(2_500);
  const row = erListRow(doc, visit.en);
  const tab = erListTab(doc, key);
  if (present) {
    await expect(row, `ผู้ป่วย HN ${visit.hn} ต้องอยู่ในแท็บ ${await tab.innerText()}`).toBeVisible({ timeout: 30_000 });
    const anCell = extra?.an ? row.getByText(extra.an).first() : undefined;
    const anShown = anCell ? await anCell.isVisible().catch(() => false) : undefined;
    await markEvidence(filled(hnSearchBox(doc), visit.hn), clicked(tab), expected(row, why));
    if (extra?.state) await showCompareTable(doc, `สถานะจาก API · EN ${visit.en}`, ['ค่า'], Object.entries(extra.state).map(([k, v]) => ({ label: k, values: [v], same: true, result: 'ค่าจาก API' })), { side: 'bottom' });
    return { anShown };
  }
  await expect(row, `ผู้ป่วย HN ${visit.hn} ต้องไม่อยู่ในแท็บ ${await tab.innerText()}`).toHaveCount(0, { timeout: 15_000 });
  const empty = doc.getByRole('main').locator('.ant-table-placeholder').filter({ visible: true });
  await markEvidence(filled(hnSearchBox(doc), visit.hn), clicked(tab), expected((await empty.count()) ? empty : erListTabCount(doc, key), why));
  return { anShown: undefined };
}

/**
 * แผง "ตั้งค่าตาราง" (ปุ่ม ⋮ ท้ายหัวตาราง · aria-label ตั้งค่าตาราง — dev-x 14 พ.ย. รุ่นใหม่กว่าแผง "คอลัมน์" ของ SBH-3181) → ปุ่มตา `แสดง AN` / `ซ่อน AN`
 * แผงขึ้น "บันทึกแล้ว" = ค่าถูกเก็บเป็นของบัญชี → ซ่อนคืนหลังตรวจ · ห้ามกด "แก้ไขค่าเริ่มต้นของโรงพยาบาล"
 * ห้ามจับปุ่มด้วย /คอลัมน์/ — ชนปุ่ม "แก้ไขสถานะคอลัมน์ ชำระเงิน ด้วยตนเอง" ในแถวผู้ป่วยคนอื่น (เปิดหน้าต่างทำเครื่องหมาย — ไม่ได้บันทึก 14 พ.ย.)
 */
async function setAnColumn(page: Page, show: boolean, evidence = true) {
  const main = page.getByRole('main');
  const headers = async () => (await main.locator('thead').filter({ visible: true }).first().locator('th').allInnerTexts()).map((t) => t.trim());
  if ((await headers()).includes('AN') === show) return;
  const btn = main.getByRole('button', { name: 'ตั้งค่าตาราง' }).filter({ visible: true }).first();
  await btn.click();
  const pop = page.locator('.ant-popover:visible').filter({ hasText: 'ตั้งค่าตาราง' }).first();
  await expect(pop).toBeVisible();
  const eye = pop.getByRole('button', { name: show ? 'แสดง AN' : 'ซ่อน AN', exact: true });
  await eye.scrollIntoViewIfNeeded();
  if (evidence) {
    await markEvidence(clicked(btn, 'ตั้งค่าตาราง'), clicked(eye, 'แสดง AN'));
    await snapEvidence(page, 'ก่อนกด — ตั้งค่าตาราง แสดง AN');
    await clearEvidenceMarks(page);
  }
  await eye.click();
  await page.waitForTimeout(800);
  await page.mouse.click(960, 950);
  await expect(pop).toBeHidden({ timeout: 5_000 }).catch(() => page.keyboard.press('Escape'));
  await expect.poll(async () => (await headers()).includes('AN'), { message: `คอลัมน์ AN ต้อง${show ? 'แสดง' : 'ซ่อน'}` }).toBe(show);
}

test.describe('SBH-3931 ตรวจซ้ำอ่านอย่างเดียว (dev-x)', () => {
  test.describe.configure({ timeout: 900_000 });
  test('TC-006 / 007 เลข AN ในแท็บ รับเป็นผู้ป่วยใน · TC-010 ถ่ายใหม่ — ผู้ป่วย C / D เดิม', { tag: ['@SBH-3931-AN'] }, async ({ page, browser }) => {
    test.skip(!process.env.SBH3931_AN_VISITS && !process.env.SBH3931_TC010 && !process.env.SBH3931_DRAFT, 'ต้องระบุ SBH3931_AN_VISITS="TC-006:<HN>,<VN>,<EN>;TC-007:…" / SBH3931_TC010 / SBH3931_DRAFT="<HN>,<VN>,<EN>"');
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    await gotoErDashboard(page);
    const doc = await openDoctor(browser);
    await openList(doc);
    await trackVideo(doc, 'Doctor');
    const d = makeRunner(doc);
    try {
      // TC-004 (ผู้ใช้ตัดสิน Fail 14 พ.ย.): แพทย์ส่งคำขอแล้วได้ drafted → ปุ่ม ⋮ ยกเลิก กดไม่ได้ — ถ่ายจากผู้ป่วย A (คำขอยัง drafted) อ่านอย่างเดียว
      const draft = process.env.SBH3931_DRAFT?.split(',');
      if (draft?.length === 3) {
        const visit = { hn: draft[0], vn: draft[1], en: draft[2] } as ErVisit;
        await d.soft('TC-004 (SBH-4222) แพทย์ส่งคำขอแล้ว (drafted) ปุ่ม ⋮ ยกเลิกคำขอ กดไม่ได้', async () => {
          await openAdmitPanel(doc, visit);
          await admitPanelReady(doc).click().catch(() => undefined);
          await doc.mouse.move(700, 700);
          await doc.waitForTimeout(1_500);
          await startClip(doc, 'TC-004-draft');
          const tag = admitStatusTag(doc);
          await expect(tag).toBeVisible({ timeout: 20_000 });
          const more = moreButton(doc);
          const disabled = await more.isDisabled();
          const by = norm(await doc.getByRole('main').getByText(/สร้างโดย:/).first().locator('xpath=..').innerText().catch(() => ''));
          note('TC-004', `แพทย์ (HN ${visit.hn}) ป้าย ${await tag.innerText()} · ปุ่ม เพิ่มเติม disabled=${disabled} · ${by}`);
          await markEvidence(tag, expected(more.locator('xpath=..'), disabled ? `ยกเลิกได้ · จริง: ${await tag.innerText()} ปุ่ม ⋮ กดไม่ได้` : 'ยกเลิกได้ · จริง: กดได้'));
          await showCompareTable(doc, 'แพทย์ยกเลิกคำขอที่ส่งเอง', ['ค่า'], [
            { label: 'ป้ายสถานะคำขอหลังแพทย์กด ส่งคำขอ', values: [await tag.innerText()], same: true, result: 'ค่าบนจอ' },
            { label: 'ปุ่ม ⋮ เพิ่มเติม (เมนู ยกเลิกคำขอ Admit) disabled', values: [String(disabled)], same: !disabled },
          ], { side: 'bottom' });
          expect(disabled, 'แพทย์ต้องยกเลิกคำขอที่ส่งแล้วได้ (ปุ่ม ⋮ ต้องกดได้)').toBe(false);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }
      for (const item of (process.env.SBH3931_AN_VISITS ?? '').split(';').filter(Boolean)) {
        const [tc, ids] = item.split(':');
        const [hn, , en] = ids.split(',');
        await d.soft(`${tc} ตรวจซ้ำ แท็บ รับเป็นผู้ป่วยใน แสดงเลข AN`, async () => {
          await openList(doc);
          await startClip(doc, `${tc}-AN`);
          await setAnColumn(doc, true);
          const st = await apiState(page, auth, en);
          note(tc, `ตรวจซ้ำ (HN ${hn}) API: ${JSON.stringify(st)}`);
          await filterErListByHn(doc, hn);
          await openErListTab(doc, 'admitted');
          await doc.waitForTimeout(2_500);
          const row = erListRow(doc, en);
          await expect(row, `HN ${hn} ต้องอยู่แท็บ รับเป็นผู้ป่วยใน`).toBeVisible({ timeout: 30_000 });
          const cell = row.getByText(st.an ?? '-', { exact: true }).first();
          await expect(cell, `แถวต้องแสดง AN ${st.an}`).toBeVisible();
          await markEvidence(filled(hnSearchBox(doc), hn), clicked(erListTab(doc, 'admitted')), expected(row, 'อยู่แท็บ รับเป็นผู้ป่วยใน'), expected(cell, `AN ${st.an}`));
        });
        await clearEvidenceMarks(doc);
      }
      const tc010 = process.env.SBH3931_TC010?.split(',');
      if (tc010?.length === 3) {
        const visit = { hn: tc010[0], vn: tc010[1], en: tc010[2] } as ErVisit;
        await d.soft('TC-010 (SBH-4228) ถ่ายใหม่ คำขอได้ AN แล้ว ปุ่ม ⋮ เพิ่มเติม กดไม่ได้', async () => {
          await openAdmitPanel(doc, visit);
          // เมนูขวากางค้างบังป้ายสถานะ (Sub Agent 14 พ.ย. C-06) → คลิกหัวส่วนในแผงให้หุบ แล้วรอให้นิ่ง
          await admitPanelReady(doc).click().catch(() => undefined);
          await doc.mouse.move(700, 700);
          await doc.waitForTimeout(1_500);
          await startClip(doc, 'TC-010');
          const tag = admitStatusTag(doc);
          await expect(tag).toBeVisible({ timeout: 20_000 });
          const more = moreButton(doc);
          const disabled = await more.isDisabled();
          const st = await apiState(page, auth, visit.en);
          note('TC-010', `ถ่ายใหม่ (HN ${visit.hn}) ป้าย ${await tag.innerText()} · ปุ่ม เพิ่มเติม disabled=${disabled} · API ${JSON.stringify(st)}`);
          await markEvidence(expected(more.locator('xpath=..'), disabled ? 'ปุ่ม ⋮ กดไม่ได้' : 'ปุ่ม ⋮ กดไม่ได้ · จริง: กดได้'));
          await showCompareTable(doc, 'สถานะปุ่ม / คำขอ', ['ค่า'], [
            { label: 'ป้ายสถานะคำขอ (หัวแผง)', values: [await tag.innerText()], same: true, result: 'ค่าบนจอ' },
            { label: 'AN ของ Encounter (API)', values: [st.an ?? '-'], same: !!st.an },
            { label: 'ปุ่ม ⋮ เพิ่มเติม disabled', values: [String(disabled)], same: disabled },
          ], { side: 'bottom' });
          expect(disabled, 'ได้ AN แล้วปุ่ม ⋮ เพิ่มเติม ต้องกดไม่ได้').toBe(true);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }
    } finally {
      await startClip(doc, 'restore');
      await openList(doc).catch(() => undefined);
      await setAnColumn(doc, false, false).then(() => note('หลังเทส', 'ซ่อนคอลัมน์ AN คืนให้บัญชี Doctor แล้ว'), (e: Error) => note('หลังเทส', `ซ่อนคอลัมน์ AN คืนไม่สำเร็จ — ${e.message.split('\n')[0]}`));
      await finishVideo(doc);
      await doc.context().close();
    }
    d.finish();
  });
});

test.describe('SBH-3931 Admit Order: ผู้ป่วยรอเตียง / รับเป็นผู้ป่วยใน (dev-x)', () => {


  test.describe.configure({ timeout: 1_800_000 });
  let opened: Map<string, ErVisit>;
  let bedWard: { hn: string; ward: string } | undefined;

  test.beforeEach(({ page }) => {
    opened = trackOpenedErVisits(page);
    bedWard = undefined;
  });

  test.afterEach(async ({ page }, info) => {
    if (info.status !== info.expectedStatus && process.env.SBH3931_KEEP) {
      for (const v of opened.values()) console.log(`    หลังเทส: ไม่ปิด Visit (SBH3931_KEEP) — SBH3931_VISIT="${v.hn},${v.vn},${v.en}"`);
      return;
    }
    await startClip(page, 'after');
    if (bedWard) {
      const r = await ipdDischarge(page, bedWard.hn, bedWard.ward).then((s) => `จำหน่าย IPD แล้ว ${s}`, (e: Error) => `จำหน่าย IPD ไม่สำเร็จ — ${e.message.split('\n')[0]}`);
      info.annotations.push({ type: 'หลังเทส', description: `HN ${bedWard.hn}: ${r}` });
      console.log(`    หลังเทส: HN ${bedWard.hn}: ${r}`);
    }
    for (const visit of opened.values()) {
      const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
        (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
      );
      info.annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
      console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
    }
  });

  test('ผู้ป่วย A: หอผู้ป่วยไม่บังคับ → ส่งคำขอโดยไม่เลือกหอ → ผู้ป่วยรอเตียง', { tag: ['@SBH-3931', '@SBH-3931-A', '@SBH-4220', '@SBH-4221', '@SBH-4219'] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const { note } = makeRunner(page);
    const visit = await preparePatient(page, 'A', opened, note);
    const doc = await openDoctor(browser);
    await openPatient(doc, visit);
    await trackVideo(doc, 'Doctor');
    const d = makeRunner(doc);
    const main = doc.getByRole('main');

    await d.soft('TC-002 (SBH-4220) ป้ายหอผู้ป่วยไม่มีเครื่องหมาย * (role แพทย์)', async () => {
      await startClip(doc, 'TC-002');
      await openCarePanel(doc, 'สร้าง Admit Order', admitPanelReady(doc));
      await doc.waitForTimeout(2_000);
      const ward = main.locator('label[title="หอผู้ป่วย :"]');
      const dxLabel = main.locator('label[title="การวินิจฉัยเบื้องต้น :"]');
      await expect(ward).toBeVisible();
      const wardRequired = /ant-form-item-required/.test((await ward.getAttribute('class')) ?? '');
      const dxRequired = /ant-form-item-required/.test((await dxLabel.getAttribute('class')) ?? '');
      note('TC-002', `ป้ายหอผู้ป่วย required=${wardRequired} · (เทียบ การวินิจฉัยเบื้องต้น required=${dxRequired})`);
      await markEvidence(expected(ward.locator('xpath=ancestor::div[contains(@class,"ant-form-item")][1]'), 'หอผู้ป่วย : ไม่มี * นำหน้า'));
      await showCompareTable(doc, 'เครื่องหมายบังคับกรอก (class ant-form-item-required)', ['มี *'], [
        { label: 'หอผู้ป่วย :', values: [wardRequired ? 'มี' : 'ไม่มี'], same: !wardRequired },
        { label: 'การวินิจฉัยเบื้องต้น : (เทียบ)', values: [dxRequired ? 'มี' : 'ไม่มี'], same: true },
      ], { side: 'bottom' });
      expect(wardRequired, 'ป้ายหอผู้ป่วยต้องไม่มีเครื่องหมาย *').toBe(false);
    });
    await hideCompareTable(doc);
    await clearEvidenceMarks(doc);

    await d.soft('TC-003 (SBH-4221) ส่งคำขอ Admit Order ได้โดยไม่เลือกหอผู้ป่วย', async () => {
      await startClip(doc, 'TC-003');
      const f = await doctorFill(doc);
      await expect(f.ward, 'ช่องหอผู้ป่วยต้องว่าง').toContainText('เลือก');
      await markEvidence(filled(f.dx, 'K30'), filled(f.cc), filled(f.dept, 'จากแผนก'), expected(f.ward, 'หอผู้ป่วย ว่าง'), clicked(submitButton(doc), 'ส่งคำขอ'));
      await snapEvidence(doc, 'ก่อนกด — ส่งคำขอโดยไม่เลือกหอ');
      await clearEvidenceMarks(doc);
      const r = await submitRequest(doc, 'CreatePatientAdmitRequest');
      note('TC-003', `CreatePatientAdmitRequest ${r.status} · คำขอ #${r.id} สถานะ ${r.code} · หอ ${r.ward ?? '(ว่าง)'} · errors ${r.errors ? JSON.stringify(r.errors) : 'ไม่มี'}`);
      await doc.waitForTimeout(2_000);
      const err = main.locator('.ant-form-item-explain-error').filter({ visible: true });
      const errCount = await err.count();
      const tag = admitStatusTag(doc);
      await expect(tag, 'ส่งคำขอแล้วหัวแผงต้องมีป้ายสถานะคำขอ').toBeVisible({ timeout: 20_000 });
      await markEvidence(expected(tag, `ส่งคำขอสำเร็จ (สถานะ ${await tag.innerText()})`), expected(f.ward, 'ไม่มีข้อความให้กรอกหอผู้ป่วย'));
      await showCompareTable(doc, 'ผลการส่งคำขอ', ['ค่า'], [
        { label: 'CreatePatientAdmitRequest', values: [`HTTP ${r.status} · errors ${r.errors ? 'มี' : 'ไม่มี'}`], same: r.status === 200 && !r.errors },
        { label: 'เลขคำขอ / สถานะ', values: [`#${r.id} · ${r.code}`], same: !!r.id },
        { label: 'หอผู้ป่วยในคำขอ', values: [r.ward ?? '(ว่าง)'], same: !r.ward },
        { label: 'ข้อความแจ้งให้กรอก', values: [errCount ? `${errCount} ข้อความ` : 'ไม่มี'], same: !errCount },
      ], { side: 'bottom' });
      expect(r.errors, 'ส่งคำขอต้องไม่มี error').toBeUndefined();
      expect(errCount, 'ต้องไม่มีข้อความแจ้งให้กรอก').toBe(0);
    });
    await hideCompareTable(doc);
    await clearEvidenceMarks(doc);

    await d.soft('TC-001 (SBH-4219) ผู้ป่วยแสดงในแท็บ ผู้ป่วยรอเตียง', async () => {
      // Retest 19 พ.ย. (flag ปิด · ผู้ใช้ "รันครบ 10 TC ตาม Flag ปิด"): TC-003 ส่งคำขอไม่ได้ → TC-001 ขั้น 2–3 ให้แพทย์เลือกหอ + วันที่แล้วส่งคำขอ (SBH3931_DOC_WARD)
      if (process.env.SBH3931_DOC_WARD && ['-', 'null', ''].includes((await apiState(page, auth, visit.en)).admitRequestStatus)) {
        await startClip(doc, 'TC-001-send');
        await openAdmitPanel(doc, visit);
        await doctorFill(doc);
        const w = await pickWardAndDate(doc, 'แพทย์');
        const r = await submitRequest(doc, 'CreatePatientAdmitRequest');
        note('TC-001', `ยังไม่มีคำขอ (TC-003 ส่งไม่ได้) → แพทย์เลือก ${w} + วันที่ แล้วส่ง: HTTP ${r.status} · คำขอ #${r.id} ${r.code} · errors ${r.errors ? JSON.stringify(r.errors) : 'ไม่มี'}`);
        expect(r.errors, 'แพทย์ส่งคำขอ (เลือกหอ) ต้องไม่มี error').toBeUndefined();
        const tag = admitStatusTag(doc);
        await expect(tag).toBeVisible({ timeout: 20_000 });
        await markEvidence(expected(tag, `ส่งคำขอสำเร็จ (สถานะ ${await tag.innerText()})`));
        await snapEvidence(doc, 'หลังกด — แพทย์ส่งคำขอ (เลือกหอ)');
        await clearEvidenceMarks(doc);
      }
      await openList(doc);
      await startClip(doc, 'TC-001');
      const st = await apiState(page, auth, visit.en);
      note('TC-001', `API: ${JSON.stringify(st)}`);
      await checkInTab(doc, visit, 'bed-waiting', true, 'อยู่ในแท็บ ผู้ป่วยรอเตียง', { state: { patientStatus: st.patientStatus, admitRequestStatus: st.admitRequestStatus } });
    });
    await hideCompareTable(doc);
    await clearEvidenceMarks(doc);
    await finishVideo(doc);
    await doc.context().close();
    d.finish();
  });

  test('ผู้ป่วย B: ยกเลิก Admit Order → กลับเป็นผู้ป่วยปัจจุบันใน ER', { tag: ['@SBH-3931', '@SBH-3931-B', '@SBH-4222', '@SBH-4223'] }, async ({ page, browser }) => {
    const { note } = makeRunner(page);
    const visit = await preparePatient(page, 'B', opened, note);
    const doc = await openDoctor(browser);
    await openPatient(doc, visit);
    await trackVideo(doc, 'Doctor');
    const d = makeRunner(doc);
    if (FROM <= 1) await doctorDraft(doc, visit, note);
    // Retest 17 พ.ย. (หลังแก้ SBH-4231): ทำตาม Test Step ตรงๆ — แพทย์ส่งคำขอแล้วยกเลิกเอง ไม่ให้พยาบาลส่งก่อน · รอบ 14 พ.ย. ใช้ SBH3931_B_NURSE=1
    if (FROM <= 2 && process.env.SBH3931_B_NURSE) await nurseSend(browser, visit, note);

    await d.soft('TC-004 (SBH-4222) ยกเลิก Admit Order ที่ส่งคำขอแล้ว (ยังไม่มี AN)', async () => {
      await openAdmitPanel(doc, visit);
      // คลิปเริ่มหลังแผงพร้อม (Sub Agent 14 พ.ย.: รอบแรกจอขาว / วงหมุน ~29 วิต้นคลิป)
      await admitPanelReady(doc).click().catch(() => undefined);
      await doc.mouse.move(700, 700);
      await startClip(doc, 'TC-004');
      const tag = admitStatusTag(doc);
      await expect(tag).toHaveText(/^(drafted|requested)$/, { timeout: 20_000 });
      const status = await tag.innerText();
      const more = moreButton(doc);
      const enabled = await more.isEnabled();
      note('TC-004', `ป้ายสถานะคำขอ ${status} · ปุ่ม เพิ่มเติม enabled=${enabled}`);
      if (!enabled) {
        await markEvidence(expected(tag, `สถานะคำขอ ${status}`), expected(more, 'ปุ่ม ⋮ กดได้ · จริง: กดไม่ได้'));
        await snapEvidence(doc, 'ไม่ผ่าน — ปุ่ม เพิ่มเติม กดไม่ได้');
      }
      await expect(more, `คำขอ ${status} ปุ่ม ⋮ เพิ่มเติม ต้องกดได้`).toBeEnabled();
      await markEvidence(expected(tag, `คำขอส่งแล้ว (${status})`), clicked(more, 'เพิ่มเติม'));
      await snapEvidence(doc, 'ก่อนกด — ปุ่ม เพิ่มเติม');
      await clearEvidenceMarks(doc);
      await more.click();
      const item = doc.locator('.ant-dropdown:visible').getByText('ยกเลิกคำขอ Admit').first();
      await expect(item).toBeVisible();
      await markEvidence(clicked(item, 'ยกเลิกคำขอ Admit'));
      await snapEvidence(doc, 'ก่อนกด — เมนู ยกเลิกคำขอ Admit');
      await clearEvidenceMarks(doc);
      await item.click();
      const modal = doc.locator('.ant-modal:visible').filter({ hasText: 'ยกเลิกคำขอ Admit' }).first();
      await expect(modal).toBeVisible();
      const reason = modal.getByPlaceholder(/ระบุเหตุผล/).first();
      await reason.fill('ทดสอบยกเลิก SBH-3931');
      const ok = modal.getByRole('button', { name: 'ยกเลิกคำขอ Admit' });
      await expect(ok).toBeEnabled();
      await markEvidence(filled(reason, 'เหตุผล'), clicked(ok, 'ยกเลิกคำขอ Admit'));
      await snapEvidence(doc, 'ก่อนกด — ยืนยันยกเลิกคำขอ');
      await clearEvidenceMarks(doc);
      const res = graphqlMutation(doc, 'CancelPatientAdmitRequest', 30_000);
      await ok.click();
      const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /ยกเลิกคำขอ Admit #\d+ แล้ว/ }).first();
      await toast.waitFor({ timeout: 15_000 });
      // กรอบที่ตัวข้อความ (.ant-message-notice-content) ไม่ใช่แถบ notice ทั้งแถว (รอบแรกกรอบกว้างทั้งหัวจอ) · hover ให้ toast ค้าง + ค้างจอ 2.5 วิ
      const content = toast.locator('.ant-message-notice-content, .ant-notification-notice-message').first();
      const box = (await content.count()) ? content : toast;
      await box.hover().catch(() => undefined);
      await markEvidence(expected(box, 'ยกเลิกคำขอ Admit #<เลข> แล้ว'));
      await snapEvidence(doc, 'หลังกด — แจ้งยกเลิกคำขอสำเร็จ');
      await holdForClip(doc, 2_500);
      const r = await res;
      const body = await r.text();
      note('TC-004', `CancelPatientAdmitRequest ${r.status()} · ${body.slice(0, 200)} · toast "${norm(await toast.innerText())}"`);
      expect(body).not.toContain('"errors"');
    });
    await clearEvidenceMarks(doc);

    await d.soft('TC-005 (SBH-4223) หลังยกเลิก ไม่อยู่แท็บ ผู้ป่วยรอเตียง และอยู่แท็บ ผู้ป่วยปัจจุบันใน ER', async () => {
      await openList(doc);
      await startClip(doc, 'TC-005');
      await checkInTab(doc, visit, 'bed-waiting', false, 'ไม่อยู่แท็บ ผู้ป่วยรอเตียง');
      await snapEvidence(doc, 'ผลแท็บ ผู้ป่วยรอเตียง');
      await clearEvidenceMarks(doc);
      await checkInTab(doc, visit, 'current', true, 'อยู่ในแท็บ ผู้ป่วยปัจจุบันใน ER');
    });
    await hideCompareTable(doc);
    await clearEvidenceMarks(doc);
    await finishVideo(doc);
    await doc.context().close();
    d.finish();
  });

  test('ผู้ป่วย C: มี AN (ไม่ลงเตียง) Visit เปิด → ยังรอเตียง · ยกเลิกไม่ได้ · ปิด Visit → รับเป็นผู้ป่วยใน', { tag: ['@SBH-3931', '@SBH-3931-C', '@SBH-4226', '@SBH-4228', '@SBH-4224'] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    const visit = await preparePatient(page, 'C', opened, note);
    const doc = await openDoctor(browser);
    await openPatient(doc, visit);
    await trackVideo(doc, 'Doctor');
    const d = makeRunner(doc);
    const dr = FROM <= 1 ? await doctorDraft(doc, visit, note) : undefined;
    if (FROM <= 2 && dr?.code !== 'requested') await nurseSend(browser, visit, note);
    let an = (await apiState(page, auth, visit.en)).an ?? '';

    if (FROM <= 3) await soft('TC-008 (SBH-4226) ขั้น 2 สร้าง AN โดยไม่ลงเตียง (ศูนย์จัดการเตียง)', async () => {
      await page.goto('/cortex/admission-center/admission-management?tab=admit-request-list');
      await page.getByRole('main').getByRole('row').filter({ hasText: visit.hn }).first().waitFor({ timeout: 90_000 });
      await startClip(page, 'TC-008-AN');
      an = await createAnNoBed(page, visit, auth);
      note('TC-008', `สร้าง AN ${an} จากคำขอ (ไม่เลือกเลขเตียง)`);
    });

    await d.soft('TC-008 (SBH-4226) มี AN แต่ Visit ยังเปิด → ยังอยู่แท็บ ผู้ป่วยรอเตียง', async () => {
      await openList(doc);
      await startClip(doc, 'TC-008');
      const st = await apiState(page, auth, visit.en);
      an = st.an ?? an;
      note('TC-008', `API: ${JSON.stringify(st)}`);
      expect(st.an, 'Encounter ต้องมี AN แล้ว').toBeTruthy();
      await checkInTab(doc, visit, 'bed-waiting', true, `ยังอยู่แท็บ ผู้ป่วยรอเตียง (มี AN ${st.an})`, { state: { AN: st.an ?? '-', 'Visit ปิดแล้ว': st.visitClosed, patientStatus: st.patientStatus } });
      await snapEvidence(doc, 'ผลแท็บ ผู้ป่วยรอเตียง');
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);
      await checkInTab(doc, visit, 'admitted', false, 'ไม่อยู่แท็บ รับเป็นผู้ป่วยใน');
    });
    await clearEvidenceMarks(doc);

    await d.soft('TC-010 (SBH-4228) คำขอได้ AN แล้ว ปุ่ม ⋮ เพิ่มเติม กดไม่ได้', async () => {
      await startClip(doc, 'TC-010');
      await openAdmitPanel(doc, visit);
      const tag = admitStatusTag(doc);
      await expect(tag).toBeVisible({ timeout: 20_000 });
      const more = moreButton(doc);
      const disabled = await more.isDisabled();
      note('TC-010', `ป้ายสถานะคำขอ ${await tag.innerText()} · ปุ่ม เพิ่มเติม disabled=${disabled}`);
      await markEvidence(expected(tag, `สถานะคำขอ ${await tag.innerText()} (มี AN)`), expected(more, disabled ? 'ปุ่ม ⋮ กดไม่ได้ (disabled)' : 'ปุ่ม ⋮ กดไม่ได้ · จริง: กดได้'));
      await expect(more, 'ได้ AN แล้วปุ่ม ⋮ เพิ่มเติม ต้องกดไม่ได้').toBeDisabled();
    });
    await clearEvidenceMarks(doc);

    if (FROM <= 6) await soft('TC-006 (SBH-4224) ขั้น 2 ปิด Visit ที่การเงิน', async () => {
      await startClip(page, 'TC-006-cashier');
      const c = await closeVisitAtCashier(page, visit.hn, visit.vn);
      const unlock = page.getByRole('main').getByRole('button', { name: 'ปลดล็อค' });
      await markEvidence(expected(unlock, 'ปิด Visit แล้ว (ปุ่ม ปลดล็อค)'));
      await snapEvidence(page, 'หลังกด — ปิด Visit ที่การเงิน');
      note('TC-006', `ปิด Visit ${visit.vn}: ${c.result}`);
    });

    await d.soft('TC-006 (SBH-4224) มี AN (ไม่ลงเตียง) + ปิด Visit → แท็บ รับเป็นผู้ป่วยใน', async () => {
      await openList(doc);
      await startClip(doc, 'TC-006');
      const st = await apiState(page, auth, visit.en);
      note('TC-006', `API: ${JSON.stringify(st)}`);
      const res = await checkInTab(doc, visit, 'admitted', true, `อยู่แท็บ รับเป็นผู้ป่วยใน (AN ${st.an})`, { an: st.an, state: { AN: st.an ?? '-', 'Visit ปิดแล้ว': st.visitClosed, patientStatus: st.patientStatus } });
      note('TC-006', `เลข AN บนแถวของรายการ: ${res.anShown ? 'แสดง' : 'ไม่แสดง'}`);
      await snapEvidence(doc, 'ผลแท็บ รับเป็นผู้ป่วยใน');
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);
      await checkInTab(doc, visit, 'bed-waiting', false, 'ไม่ค้างแท็บ ผู้ป่วยรอเตียง');
    });
    await hideCompareTable(doc);
    await clearEvidenceMarks(doc);
    await finishVideo(doc);
    await doc.context().close();
    finish();
    d.finish();
  });

  test('ผู้ป่วย D: มี AN + ลงเตียงใน IPD → รับเป็นผู้ป่วยใน', { tag: ['@SBH-3931', '@SBH-3931-D', '@SBH-4225'] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    const visit = await preparePatient(page, 'D', opened, note);
    const doc = await openDoctor(browser);
    await openPatient(doc, visit);
    await trackVideo(doc, 'Doctor');
    const d = makeRunner(doc);
    const dr = FROM <= 1 ? await doctorDraft(doc, visit, note) : undefined;
    let ward = 'หออายุรกรรม ชาย';
    if (FROM <= 2 && dr?.code !== 'requested') ward = await nurseSend(browser, visit, note);
    if (FROM <= 3) {
      const an = await createAnNoBed(page, visit, auth);
      note('เตรียม — สร้าง AN', `AN ${an} จากคำขอ (ไม่เลือกเลขเตียง)`);
    }
    if (FROM <= 4) await soft('TC-007 (SBH-4225) ขั้น 2 IPD เพิ่มผู้ป่วยลงเตียง', async () => {
      await startClip(page, 'TC-007-bed');
      const bed = await putToBed(page, visit, ward, note);
      bedWard = { hn: visit.hn, ward };
      note('TC-007', `ลงเตียง ${bed} หอ ${ward}`);
    });
    await d.soft('TC-007 (SBH-4225) มี AN + ลงเตียง → แท็บ รับเป็นผู้ป่วยใน', async () => {
      await openList(doc);
      await startClip(doc, 'TC-007');
      const st = await apiState(page, auth, visit.en);
      note('TC-007', `API: ${JSON.stringify(st)}`);
      const res = await checkInTab(doc, visit, 'admitted', true, `อยู่แท็บ รับเป็นผู้ป่วยใน (AN ${st.an})`, { an: st.an, state: { AN: st.an ?? '-', 'Visit ปิดแล้ว': st.visitClosed, patientStatus: st.patientStatus } });
      note('TC-007', `เลข AN บนแถวของรายการ: ${res.anShown ? 'แสดง' : 'ไม่แสดง'}`);
    });
    await hideCompareTable(doc);
    await clearEvidenceMarks(doc);
    await finishVideo(doc);
    await doc.context().close();
    finish();
    d.finish();
  });

  test('ผู้ป่วย E: ส่งคำขอแล้ว ปิด Visit โดยยังไม่มี AN → ยังรอเตียง', { tag: ['@SBH-3931', '@SBH-3931-E', '@SBH-4227'] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    const visit = await preparePatient(page, 'E', opened, note);
    const doc = await openDoctor(browser);
    await openPatient(doc, visit);
    await trackVideo(doc, 'Doctor');
    const d = makeRunner(doc);
    const dr = FROM <= 1 ? await doctorDraft(doc, visit, note) : undefined;
    if (FROM <= 2 && dr?.code !== 'requested') await nurseSend(browser, visit, note);
    if (FROM <= 3) await soft('TC-009 (SBH-4227) ขั้น 2 ปิด Visit ที่การเงิน (ยังไม่มี AN)', async () => {
      await startClip(page, 'TC-009-cashier');
      const c = await closeVisitAtCashier(page, visit.hn, visit.vn);
      const unlock = page.getByRole('main').getByRole('button', { name: 'ปลดล็อค' });
      await markEvidence(expected(unlock, 'ปิด Visit แล้ว (ปุ่ม ปลดล็อค)'));
      await snapEvidence(page, 'หลังกด — ปิด Visit ที่การเงิน');
      note('TC-009', `ปิด Visit ${visit.vn}: ${c.result}`);
    });
    await d.soft('TC-009 (SBH-4227) ปิด Visit แต่ยังไม่มี AN → ยังอยู่แท็บ ผู้ป่วยรอเตียง', async () => {
      await openList(doc);
      await startClip(doc, 'TC-009');
      const st = await apiState(page, auth, visit.en);
      note('TC-009', `API: ${JSON.stringify(st)}`);
      await checkInTab(doc, visit, 'bed-waiting', true, 'ยังอยู่แท็บ ผู้ป่วยรอเตียง (ไม่มี AN · ปิด Visit แล้ว)', { state: { AN: st.an ?? '-', 'Visit ปิดแล้ว': st.visitClosed, patientStatus: st.patientStatus, admitRequestStatus: st.admitRequestStatus } });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);
      await checkInTab(doc, visit, 'admitted', false, 'ไม่อยู่แท็บ รับเป็นผู้ป่วยใน');
    });
    await hideCompareTable(doc);
    await clearEvidenceMarks(doc);
    await finishVideo(doc);
    await doc.context().close();
    finish();
    d.finish();
  });
});
