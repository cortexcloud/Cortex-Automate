import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from '@playwright/test';
import { dismissToast, gotoErDashboard, openVisitDialog, waitForApi, type ErVisit } from '../helpers/functions/er';
import { chooseDispositionDiagnosis, graphqlMutation, saveDispositionDraft, signDisposition, startDisposition } from '../helpers/functions/er-disposition';
import {
  bangkokToday, erDischargeButton, erDischargeConfirm, erListRow, erListTabCount, fetchErEncounterState, filterErListByHn, gotoErPatientList, openErListTab, type ErEncounterState,
} from '../helpers/functions/er-list';
import { trackAuthorization } from '../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { newTestPatient } from '../helpers/functions/test-data';
import { expect, test } from './fixtures';
import { recordMockPatient, registerAndOpenErVisit, savePhysicianNote, SYSTEM } from './uat-er';
import { careMenu, gotoVisit, VITALS_NORMAL } from './uat-play';
import { gotoCashierAccount } from '../helpers/functions/cashier';
import { finishVideo } from '../helpers/functions/fixtures';
import { opdListRow, selectOpdUnit } from '../helpers/functions/opd-activity';
import { openRoleWindow } from '../helpers/functions/print-capture';
import { fillNewPatientForm, gotoReception, saveNewPatient } from '../helpers/functions/reception';
import { chargeItems, OPD, openEmrFromOpdList, openWalkInVisit, orderHomeMed, pharmacyTabsWithPatient, saveDischarge, saveOpdNote, savePreAssessment, setVisitStatus } from './bizsim-opd';
import { scheduleWalkInRequest } from './uat-er';

// OPD (ผู้ใช้สั่ง 14 พ.ย. 2026 "ตรวจบน Prod" ข้อที่ยังไม่รู้ของ OPD):
//   @CTXN-12661-OPD-P  Walk-in อายุรกรรม ไม่คัดกรอง / ไม่มี OPD Note / ไม่สั่ง Order → พร้อมตรวจ → ตรวจเสร็จ → Nurse จำหน่าย → ปิด Visit
//                      (ขั้นไหนไม่ผ่าน เติมฟอร์มคัดกรอง แล้ว OPD Note ทีละใบ แล้วลองใหม่ — ดูว่าฟอร์มไหน block)
//   @CTXN-12661-OPD-Q  คัดกรอง + OPD Note + สั่งยา Home med (ห้องยาไม่สร้างใบยา) → ตรวจเสร็จ → จำหน่าย → ปิด Visit
//   ทำต่อผู้ป่วยเดิม: CTXN12661_OpdP=HN,VN,EN,นามสกุล (ข้ามลงทะเบียน / เปิด Visit / ลงตาราง)

// CTXN-12661 [Workflow][Template][SBH] ตรวจว่า Template ไหน block flow — ข้อที่ยังไม่รู้ (ผู้ใช้สั่ง 14 พ.ย. 2026 · ระบบ SBH Prod · ภาพสั้นๆ ไม่ทำคลิป):
//   @CTXN-12661-OLD  ลองปิด Visit ซ้ำที่การเงิน: ผู้ป่วยไม่คัดกรอง (U) + ผู้ป่วย MC 2 ราย (M / M2) ที่ค้างจาก SBH-3967 Prod 13 พ.ย. (เคยได้ 500 account_close_failed)
//   @CTXN-12661-B    ผู้ป่วย AUTO ใหม่: คัดกรอง + Physician Note + Disposition บันทึกฉบับร่าง (ไม่ลงนาม) → ลองปิด Visit ที่การเงิน
//   @CTXN-12661-C    ผู้ป่วย AUTO ใหม่: คัดกรอง + Physician Note · ไม่บันทึก Progress Note / Nursing Record → ลงนาม Disposition → จำหน่าย → ปิด Visit
// ไม่ fail เทสเมื่อระบบ block — จดผลลง console + ไฟล์ result.json ในโฟลเดอร์ผล (ภาพอยู่ evidence/)
// รัน (ทีละเคส เปิดจอ): npx playwright test -c playwright.sbh-prod.config.ts mock-data/CTXN-12661-template-block.spec.ts --headed --project=chrome --grep @CTXN-12661-OLD

const SBH3967_STATE = path.join('.cache', 'SBH-3967', 'state-sbh-prod.json');
const results: Record<string, unknown> = {};
const note = (key: string, value: unknown) => {
  results[key] = value;
  console.log(`    ${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`);
  fs.writeFileSync(test.info().outputPath('result.json'), JSON.stringify(results, null, 2));
};

interface CloseAttempt { result: 'closed' | 'already-closed' | 'failed' | 'no-response'; status?: number; body?: string; outstanding?: string; toast?: string }

/** ลองปิด Visit ที่หน้าการเงิน — ไม่ throw เมื่อระบบตอบไม่สำเร็จ · ถ่ายภาพก่อนกด / หลังกด */
async function tryCloseVisit(page: Page, v: ErVisit, label: string): Promise<CloseAttempt> {
  const main = page.getByRole('main');
  await expect(async () => {
    await page.goto(`/cortex/cashier/patients/${v.hn}/accounts/${v.vn}/charge-items`);
    await expect(main.getByText(v.vn, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
  }, `เปิดหน้าบัญชี ${v.vn}`).toPass({ timeout: 180_000 });
  const close = main.getByRole('button', { name: 'ปิด Visit' });
  const unlock = main.getByRole('button', { name: 'ปลดล็อค' });
  await expect(close.or(unlock).first()).toBeVisible({ timeout: 30_000 });
  if (!(await close.count())) {
    await markEvidence(expected(unlock, 'Visit ปิดอยู่แล้ว'));
    await snapEvidence(page, `${label} — Visit ปิดอยู่แล้ว`);
    await clearEvidenceMarks(page);
    return { result: 'already-closed' };
  }
  await markEvidence(expected(main.getByText(/สถานะ Visit/).first(), 'สถานะ Visit ก่อนปิด'), clicked(close, 'ปิด Visit'));
  await snapEvidence(page, `${label} — ก่อนกด ปิด Visit`);
  await clearEvidenceMarks(page);

  const closed = waitForApi(page, 'POST', /^\/cortex-api\/accounts\/[^/]+\/close$/, 60_000);
  await close.click();
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'ยืนยันการปิด Visit' });
  let outstanding: string | undefined;
  const asked = await Promise.race([dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false), closed.then(() => false, () => false)]);
  if (asked) {
    outstanding = (await dialog.textContent())?.match(/คงเหลือ:\s*([\d,.]+)/)?.[1];
    await markEvidence(alerted(dialog), clicked(dialog.getByRole('button', { name: 'ปิด Visit' })));
    await snapEvidence(page, `${label} — ยืนยันการปิด Visit (ยอดค้าง ${outstanding ?? '-'})`);
    await clearEvidenceMarks(page);
    await dialog.getByRole('button', { name: 'ปิด Visit' }).click();
  }
  const res = await closed.catch(() => null);
  const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).last();
  const toastShown = await toast.waitFor({ timeout: 8_000 }).then(() => true, () => false);
  const toastText = toastShown ? ((await toast.textContent()) ?? '').replace(/\s+/g, ' ').trim() : undefined;
  if (toastShown) await markEvidence(alerted(toast)).catch(() => undefined);
  if (res?.ok()) await expect(unlock).toBeVisible({ timeout: 30_000 }).catch(() => undefined);
  await markEvidence(expected(main.getByText(/สถานะ Visit/).first(), res?.ok() ? 'ปิดแล้ว' : 'ยังไม่ปิด')).catch(() => undefined);
  await snapEvidence(page, `${label} — หลังกด ปิด Visit (${res ? res.status() : 'ไม่มี response'})`);
  await clearEvidenceMarks(page);
  if (!res) return { result: 'no-response', outstanding, toast: toastText };
  const body = (await res.text().catch(() => '')).slice(0, 600);
  return { result: res.ok() ? 'closed' : 'failed', status: res.status(), body, outstanding, toast: toastText };
}

/** ผู้ป่วย AUTO ใหม่ → เปิด Visit ER → คัดกรอง ESI 3 (โซนแนะนำ) → Physician Note (Dx) */
async function newTriagedVisit(page: Page, label: string, purpose: string): Promise<ErVisit> {
  // ทำต่อผู้ป่วยเดิมที่คัดกรองแล้ว: CTXN12661_TplB=HN,VN,EN (ข้ามลงทะเบียน + คัดกรอง)
  const resume = process.env[`CTXN12661_${label}`]?.split(',');
  if (resume?.length === 3) {
    const visit: ErVisit = { hn: resume[0], vn: resume[1], en: resume[2] };
    note(`ผู้ป่วย ${label} (ทำต่อ)`, `HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    await gotoVisit(page, visit);
    // CTXN12661_SKIP_NOTE=1 = Physician Note บันทึกแล้วในรอบก่อน
    if (process.env.CTXN12661_SKIP_NOTE === '1') note(`${label} Physician Note`, 'บันทึกแล้วในรอบก่อน (ข้าม)');
    else note(`${label} Physician Note Dx`, await savePhysicianNote(page));
    return visit;
  }
  await gotoErDashboard(page);
  const patient = newTestPatient(label);
  const visit = await registerAndOpenErVisit(page, patient).catch(async (error: Error) => {
    const full = await openVisitDialog(page).getByText(/\(Full\)|ไม่พบเวลาที่สามารถลงได้/).first().isVisible().catch(() => false);
    throw full ? new Error(`เปิด Visit ER ไม่ได้ — ช่วงเวลาแพทย์วันนี้เต็ม (${patient.familyName} ลงทะเบียนแล้วไม่มี Visit)`) : error;
  });
  if (SYSTEM === 'sbh-prod') recordMockPatient(`CTXN-12661 ${label}`, patient, visit, purpose);
  note(`ผู้ป่วย ${label}`, `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
  await dismissToast(page, 'สร้าง Visit สำเร็จ');

  const panel = erTriagePanel(page);
  await expect(panel.getByRole('spinbutton').first(), 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toBeVisible({ timeout: 90_000 });
  await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(3_000);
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

  await gotoVisit(page, visit);
  note(`${label} Physician Note Dx`, await savePhysicianNote(page));
  return visit;
}

/** เปิดแท็บจำหน่าย → เริ่มจำหน่าย → Improved / With Approval / ข้อความบังคับ / Dx → บันทึกฉบับร่าง */
async function fillDispositionDraft(page: Page, label: string) {
  const main = page.getByRole('main');
  // Prod 14 พ.ย. ช้า: openDisposition กดเมนูครั้งเดียวแล้วแผงไม่ขึ้นใน 20 วิ → careMenu กดซ้ำจนขึ้น (รอได้ 60 วิ)
  await careMenu(page, 'Disposition', main.getByText('สรุปการจำหน่าย', { exact: true }));
  if (await page.getByTestId('er-disposition-start').isVisible().catch(() => false)) await startDisposition(page);
  await main.getByRole('radio', { name: 'Improved', exact: true }).check();
  await main.getByRole('radio', { name: 'With Approval', exact: true }).check();
  await main.getByRole('textbox', { name: 'ระบุข้อมูลทางคลินิกและการดำเนินโรค' }).fill('ทดสอบ CTXN-12661');
  await main.getByRole('textbox', { name: 'ระบุผลการตรวจเพิ่มเติม' }).fill('ทดสอบ CTXN-12661');
  await chooseDispositionDiagnosis(page).catch((e: Error) => note(`${label} เลือก ICD10 ใน Disposition`, `ไม่สำเร็จ: ${e.message.split('\n')[0]}`));
  const draft = await saveDispositionDraft(page);
  note(`${label} Disposition`, `บันทึกฉบับร่างแล้ว (${draft.statusCode})`);
  await markEvidence(expected(page.getByTestId('er-disposition-finalize'), 'ยังไม่กดลงนาม'));
  await snapEvidence(page, `${label} — Disposition บันทึกฉบับร่าง ยังไม่ลงนาม`);
  await clearEvidenceMarks(page);
}

async function stateOf(page: Page, auth: () => string, en: string, day = bangkokToday()): Promise<ErEncounterState | string> {
  return fetchErEncounterState(page, auth(), en, day).catch((e: Error) => `อ่านสถานะไม่ได้: ${e.message.split('\n')[0]}`);
}

// ================================================================================================
test('CTXN-12661 ลองปิด Visit ซ้ำ ผู้ป่วยไม่คัดกรอง + ผู้ป่วย MC (ค้างจาก SBH-3967)', { tag: ['@CTXN-12661-OLD'] }, async ({ page }) => {
  test.setTimeout(30 * 60_000);
  const auth = trackAuthorization(page);
  const all = JSON.parse(fs.readFileSync(SBH3967_STATE, 'utf8')) as Record<string, ErVisit>;
  await gotoErDashboard(page);
  for (const [key, label] of [['U', 'ไม่คัดกรอง (U)'], ['M', 'MC รายที่ 1'], ['M2', 'MC รายที่ 2']] as const) {
    const v = all[key];
    note(`${label} ก่อนปิด`, { hn: v.hn, vn: v.vn, en: v.en, state: await stateOf(page, auth, v.en, '2026-11-13') });
    await test.step(`ปิด Visit ${label} HN ${v.hn} · ${v.vn}`, async () => {
      note(`${label} ผลปิด Visit`, await tryCloseVisit(page, v, label).catch((e: Error) => `พัง: ${e.message.split('\n')[0]}`));
    });
  }
});

test('CTXN-12661 Disposition ฉบับร่าง (ไม่ลงนาม) → ปิด Visit ที่การเงิน', { tag: ['@CTXN-12661-B'] }, async ({ page }) => {
  test.setTimeout(30 * 60_000);
  const auth = trackAuthorization(page);
  const v = await newTriagedVisit(page, 'TplB', 'CTXN-12661 เคส B · คัดกรอง + Physician Note + Disposition ฉบับร่าง (ไม่ลงนาม) แล้วลองปิด Visit ที่การเงิน');
  await gotoVisit(page, v);
  await fillDispositionDraft(page, 'เคส B');
  note('เคส B สถานะหลังบันทึกฉบับร่าง', await stateOf(page, auth, v.en));
  note('เคส B ผลปิด Visit', await tryCloseVisit(page, v, 'เคส B'));
  note('เคส B สถานะหลังลองปิด Visit', await stateOf(page, auth, v.en));
});

test('CTXN-12661 ไม่มี Progress Note / Nursing Record → ลงนาม → จำหน่าย → ปิด Visit', { tag: ['@CTXN-12661-C'] }, async ({ page }) => {
  test.setTimeout(30 * 60_000);
  const auth = trackAuthorization(page);
  const v = await newTriagedVisit(page, 'TplC', 'CTXN-12661 เคส C · คัดกรอง + Physician Note ไม่มี Progress / Nursing → ลงนาม Disposition → จำหน่าย → ปิด Visit');
  await gotoVisit(page, v);
  await fillDispositionDraft(page, 'เคส C');

  await test.step('ลงนาม Disposition (ไม่มี Progress Note / Nursing Record)', async () => {
    const finalize = page.getByTestId('er-disposition-finalize');
    const enabled = await finalize.isEnabled();
    note('เคส C ปุ่มลงนามกดได้', enabled ? 'ใช่' : 'ไม่ (disabled)');
    await markEvidence(clicked(finalize, enabled ? 'ลงนาม' : 'ลงนาม (disabled)'));
    await snapEvidence(page, 'เคส C — ก่อนกด ลงนาม Disposition');
    await clearEvidenceMarks(page);
    if (!enabled) return;
    const signed = await signDisposition(page);
    note('เคส C ลงนาม', signed.statusCode);
    await snapEvidence(page, 'เคส C — หลังกด ลงนาม Disposition');
  });
  note('เคส C สถานะหลังลงนาม', await stateOf(page, auth, v.en));

  await test.step('รายการ ER แท็บ รอจำหน่าย → กด จำหน่าย → ยืนยัน', async () => {
    await gotoErPatientList(page);
    await filterErListByHn(page, v.hn);
    // ตัวนับยังไม่อัปเดตทันทีหลังกรอง HN (Prod 14 พ.ย. อ่านได้ 0 ทั้งที่จอขึ้น 1) → รอให้เป็น 1 ก่อนอ่าน
    await expect(erListTabCount(page, 'waiting-for-discharge')).toHaveText('1', { timeout: 30_000 }).catch(() => undefined);
    const waiting = await erListTabCount(page, 'waiting-for-discharge').textContent({ timeout: 30_000 }).catch(() => '?');
    note('เคส C แท็บรอจำหน่าย (กรอง HN)', waiting);
    if (waiting?.trim() !== '1') { await snapEvidence(page, 'เคส C — ไม่อยู่แท็บรอจำหน่าย'); return; }
    await openErListTab(page, 'waiting-for-discharge');
    const row = erListRow(page, v.en);
    const button = erDischargeButton(row);
    await markEvidence(expected(row, 'รอจำหน่าย'), clicked(button, 'จำหน่าย'));
    await snapEvidence(page, 'เคส C — ก่อนกด จำหน่าย');
    await clearEvidenceMarks(page);
    await button.click();
    const confirm = erDischargeConfirm(page);
    await expect(confirm).toBeVisible();
    const discharged = graphqlMutation(page, 'DischargeEncounterStatus', 40_000);
    await confirm.getByRole('button', { name: 'จำหน่าย', exact: true }).click();
    const body = await (await discharged).text();
    note('เคส C ผลกดจำหน่าย', body.slice(0, 300));
    await page.waitForTimeout(1_500);
    await snapEvidence(page, 'เคส C — หลังกด จำหน่าย');
  });
  note('เคส C สถานะหลังจำหน่าย', await stateOf(page, auth, v.en));
  note('เคส C ผลปิด Visit', await tryCloseVisit(page, v, 'เคส C'));
  note('เคส C สถานะหลังปิด Visit', await stateOf(page, auth, v.en));
});

// ================================================================================================
// OPD
// ================================================================================================

interface OpdCase extends ErVisit { familyName: string }

const short = (e: unknown) => (e instanceof Error ? e.message : String(e)).split('\n')[0].slice(0, 300);
const visibleToast = async (page: Page) => {
  const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).last();
  return (await toast.isVisible().catch(() => false)) ? ((await toast.textContent()) ?? '').replace(/\s+/g, ' ').trim() : undefined;
};

/** เก็บชื่อฟอร์ม (template / preset → ชื่อที่แสดง) จาก response ของ API ฟอร์มที่หน้าเปิดระหว่างเทส */
function collectFormNames(page: Page) {
  const names = new Map<string, string>();
  const urls = new Set<string>();
  page.on('response', async (res) => {
    const url = new URL(res.url());
    if (!/clinical-form|form-template|form-preset|emr-form|forms\b/i.test(url.pathname)) return;
    if (!(res.headers()['content-type'] ?? '').includes('json')) return;
    if (urls.size < 40) urls.add(url.pathname);
    const body = await res.json().catch(() => undefined);
    const text = (v: unknown): string | undefined => {
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const r = v as Record<string, unknown>;
        return text(r.th ?? r['th-TH'] ?? r.en ?? r.value);
      }
      return undefined;
    };
    const walk = (o: unknown, depth: number): void => {
      if (!o || typeof o !== 'object' || depth > 7) return;
      if (Array.isArray(o)) {
        o.slice(0, 300).forEach((x) => walk(x, depth + 1));
        return;
      }
      const r = o as Record<string, unknown>;
      const key = [r.templateId, r.template_id, r.templateKey, r.formKey, r.key, r.code, r.slug, r.tagName].find(
        (v): v is string => typeof v === 'string' && /sbh|opd|triage|note|assessment|discharge|consult|refer|certificate/i.test(v),
      );
      const name = text(r.name) ?? text(r.title) ?? text(r.displayName) ?? text(r.label);
      if (key && name && !names.has(key)) names.set(key, name);
      Object.values(r).forEach((v) => walk(v, depth + 1));
    };
    walk(body, 0);
  });
  return { names, urls };
}

/** ตัวเลือกในช่องสถานะบนแถบหัวของ Visit (เปิดแล้วอ่าน แล้วปิด — ไม่เลือก) */
async function statusOptions(page: Page): Promise<string> {
  const status = page.getByRole('main').locator('.ant-select[class*="status-select"]').filter({ visible: true }).first();
  await expect(status).toBeVisible({ timeout: 120_000 });
  const current = ((await status.textContent()) ?? '').trim();
  const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
  let texts = ['(เปิดตัวเลือกไม่ได้ — ช่องสถานะอาจถูกปิด)'];
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Escape');
    const closers = page.locator('.ant-notification-notice-close').filter({ visible: true });
    for (let n = await closers.count(); n > 0; n--) await closers.first().click().catch(() => undefined);
    await status.click({ timeout: 5_000 }).catch(() => undefined);
    if (await opts.first().isVisible({ timeout: 4_000 }).catch(() => false)) {
      texts = await opts.evaluateAll((els) => els.map((el) => `${(el.textContent ?? '').trim()}${el.classList.contains('ant-select-item-option-disabled') ? ' (disabled)' : ''}`));
      break;
    }
  }
  await page.keyboard.press('Escape');
  return `ปัจจุบัน ${current} · ตัวเลือก: ${texts.join(' / ')}`;
}

/** เปลี่ยนสถานะ Visit — ไม่ throw · คืน "ได้" หรือ "ไม่ได้: <เหตุผล>" พร้อมภาพ */
async function tryVisitStatus(page: Page, name: string, label: string): Promise<string> {
  try {
    await setVisitStatus(page, name);
    await snapEvidence(page, `${label} — เปลี่ยนสถานะเป็น ${name} ได้`);
    await clearEvidenceMarks(page);
    return 'ได้';
  } catch (e) {
    const toast = await visibleToast(page);
    await snapEvidence(page, `${label} — เปลี่ยนสถานะเป็น ${name} ไม่ได้`).catch(() => undefined);
    await clearEvidenceMarks(page).catch(() => undefined);
    await page.keyboard.press('Escape').catch(() => undefined);
    return `ไม่ได้: ${short(e)}${toast ? ` · แจ้งเตือน "${toast}"` : ''}`;
  }
}

/** ผู้ป่วย AUTO ใหม่ → Visit Walk-in คลินิกอายุรกรรมโรคทั่วไป (สิทธิ UC) → ลงตารางแพทย์ (= เช็คอิน) */
async function newWalkInPatient(page: Page, label: string, purpose: string): Promise<OpdCase> {
  const resume = process.env[`CTXN12661_${label}`]?.split(',');
  if (resume?.length === 4) {
    const v = { hn: resume[0], vn: resume[1], en: resume[2], familyName: resume[3] };
    note(`ผู้ป่วย ${label} (ทำต่อ)`, `HN ${v.hn} · ${v.vn} · ${v.en}`);
    return v;
  }
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const patient = newTestPatient(label);
  await gotoReception(page);
  await fillNewPatientForm(page, patient);
  const hn = await saveNewPatient(page);
  const visit = await openWalkInVisit(page, hn);
  const v = { hn, vn: visit.vn, en: visit.en, familyName: patient.familyName };
  if (SYSTEM === 'sbh-prod') recordMockPatient(`CTXN-12661 ${label}`, patient, v, purpose);
  note(`ผู้ป่วย ${label}`, `${patient.firstName} ${patient.familyName} · HN ${hn} · ${v.vn} · ${v.en}`);
  const scheduled = await scheduleWalkInRequest(page, hn);
  note(`${label} ลงตารางแพทย์`, `${scheduled.doctor} ช่วง ${scheduled.slot}`);
  return v;
}

/** Nurse: รายการผู้ป่วยนอก ช่อง "หลังตรวจ" → ปุ่ม จำหน่าย → แบบฟอร์ม Discharge → บันทึก — ไม่ throw */
async function tryOpdDischarge(nurse: Page, hn: string, label: string): Promise<Record<string, unknown>> {
  const main = nurse.getByRole('main');
  await selectOpdUnit(nurse, OPD.unit, 'หลังตรวจ');
  const row = await opdListRow(nurse, hn).catch(() => undefined);
  if (!row) {
    await snapEvidence(nurse, `${label} — ไม่พบผู้ป่วยในรายการผู้ป่วยนอก (หลังตรวจ)`);
    return { result: 'ไม่พบแถวของผู้ป่วยในรายการผู้ป่วยนอก (หลังตรวจ)' };
  }
  const rowText = ((await row.innerText()) ?? '').replace(/\s+/g, ' ').slice(0, 250);
  const button = main.locator('tr').filter({ hasText: hn }).getByRole('button', { name: 'จำหน่าย' }).first();
  if (!(await button.isVisible({ timeout: 20_000 }).catch(() => false))) {
    await markEvidence(expected(row, 'ไม่มีปุ่มจำหน่าย'));
    await snapEvidence(nurse, `${label} — แถวผู้ป่วยไม่มีปุ่มจำหน่าย`);
    await clearEvidenceMarks(nurse);
    return { result: 'ไม่มีปุ่มจำหน่าย', row: rowText };
  }
  await markEvidence(clicked(button, 'จำหน่าย'));
  await snapEvidence(nurse, `${label} — ก่อนกด จำหน่าย`);
  await clearEvidenceMarks(nurse);
  const discharged = graphqlMutation(nurse, 'DischargeEncounterStatus', 60_000);
  await button.click();
  const body = (await (await discharged).json()) as { data?: { dischargeEncounterStatus?: { accepted?: boolean } }; errors?: { message: string }[] };
  if (!body.data?.dischargeEncounterStatus?.accepted) {
    await nurse.waitForTimeout(1_500);
    const toast = await visibleToast(nurse);
    await snapEvidence(nurse, `${label} — กดจำหน่ายไม่สำเร็จ`);
    return { result: 'กดจำหน่ายไม่สำเร็จ', errors: body.errors?.map((e) => e.message).join(' · '), toast, row: rowText };
  }
  await nurse.waitForURL(/actions=dischargeForm/, { timeout: 90_000 });
  await expect(main.getByRole('combobox', { name: /จำหน่ายรูปแบบอื่น/ })).toBeVisible({ timeout: 90_000 });
  await snapEvidence(nurse, `${label} — แบบฟอร์ม Discharge`);
  const saved = await saveDischarge(nurse).then(
    (s) => ({ statusCode: 'COMPLETE', dischargeTypeCode: s.dischargeTypeCode, falseError: s.falseError }),
    (e: unknown) => ({ error: short(e) }),
  );
  await snapEvidence(nurse, `${label} — หลังบันทึก Discharge`);
  return { result: 'statusCode' in saved ? 'จำหน่าย + บันทึก Discharge แล้ว' : 'กดจำหน่ายได้ แต่บันทึก Discharge ไม่สำเร็จ', ...saved };
}

/** ปิด Visit OPD: ลองปิดก่อนปิดสิทธิ → ถ้าไม่ได้ กดปิดสิทธิทุกแถวแล้วลองอีกครั้ง */
async function closeOpdVisit(page: Page, v: OpdCase, label: string): Promise<Record<string, unknown>> {
  const first = await tryCloseVisit(page, v, `${label} ยังไม่ปิดสิทธิ`);
  if (first.result === 'closed' || first.result === 'already-closed') return { ก่อนปิดสิทธิ: first };
  await gotoCashierAccount(page, v.hn, v.vn);
  const rows = page.getByRole('main').getByRole('row').filter({ hasText: /H\d\d - / });
  await expect(rows.first()).toBeVisible({ timeout: 60_000 });
  const closed: string[] = [];
  for (let i = 0; i < (await rows.count()); i++) {
    const button = rows.nth(i).getByRole('button').filter({ hasText: /^ปิดสิทธิ$/ });
    if (!(await button.count())) continue;
    closed.push((await rows.nth(i).innerText()).match(/H\d\d - [^\t\n]+/)?.[0]?.trim() ?? `แถว ${i + 1}`);
    await button.click();
    await expect(rows.nth(i).getByRole('button').filter({ hasText: /^เปิดสิทธิ$/ })).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
  }
  await snapEvidence(page, `${label} — ปิดสิทธิแล้ว (${closed.join(', ') || 'ไม่มีแถวให้ปิด'})`);
  const second = await tryCloseVisit(page, v, `${label} ปิดสิทธิแล้ว`);
  return { ก่อนปิดสิทธิ: first, ปิดสิทธิ: closed, หลังปิดสิทธิ: second };
}

async function withNurse<T>(browser: Browser, run: (nurse: Page) => Promise<T>): Promise<T> {
  const nurse = await openRoleWindow(browser, 'Nurse');
  try {
    return await run(nurse);
  } finally {
    await finishVideo(nurse).catch(() => undefined);
    await nurse.context().close().catch(() => undefined);
  }
}

const STATUS_ORDER = ['รอเช็คอิน', 'เช็คอิน', 'พร้อมตรวจ', 'ตรวจเสร็จ'];

/** เปลี่ยนสถานะไปข้างหน้าเท่านั้น — สถานะปัจจุบันถึงแล้ว / เลยไปแล้ว = ข้าม (กันย้อนสถานะตอนทำต่อผู้ป่วยเดิม) */
async function forwardStatus(page: Page, name: string, label: string): Promise<string> {
  const status = page.getByRole('main').locator('.ant-select[class*="status-select"]').filter({ visible: true }).first();
  await expect(status).toBeVisible({ timeout: 120_000 });
  const current = ((await status.textContent()) ?? '').trim();
  const at = STATUS_ORDER.indexOf(current);
  if (at < 0 || at >= STATUS_ORDER.indexOf(name)) return `ข้าม (สถานะปัจจุบัน ${current})`;
  const out = await tryVisitStatus(page, name, label);
  // เช็คอินบน Prod ตอบช้าเกิน 60 วิ แต่สถานะเปลี่ยนจริง → อ่านซ้ำ
  if (out !== 'ได้' && ((await status.textContent()) ?? '').trim() === name) return `ได้ (ตอบช้า: ${out})`;
  return out;
}

const saved = (p: Promise<unknown>) => p.then(() => 'บันทึกแล้ว', (e: unknown) => `บันทึกไม่ได้: ${short(e)}`);

test('CTXN-12661 OPD ไม่คัดกรอง / ไม่มี OPD Note / ไม่สั่ง Order → ตรวจเสร็จ → จำหน่าย → ปิด Visit', { tag: ['@CTXN-12661-OPD-P'] }, async ({ page, browser }) => {
  test.setTimeout(60 * 60_000);
  trackAuthorization(page);
  const forms = collectFormNames(page);
  try {
    const v = await newWalkInPatient(page, 'OpdP', 'CTXN-12661 OPD เคส P · ไม่คัดกรอง / ไม่มี OPD Note / ไม่สั่ง Order → ตรวจเสร็จ → จำหน่าย → ปิด Visit');
    // CTXN12661_CLOSE_ONLY=1 = จำหน่ายแล้วในรอบก่อน (Prod 14 พ.ย. รอบ 2 ล้มตอนปิดหน้าต่าง Nurse หลังจำหน่ายสำเร็จ) → ถ่ายภาพหน้าผู้ป่วย แล้วไปปิด Visit
    if (process.env.CTXN12661_CLOSE_ONLY === '1') {
      await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdDischargedV2`);
      const status = page.getByRole('main').locator('.ant-select[class*="status-select"]').filter({ visible: true }).first();
      await expect(status).toBeVisible({ timeout: 120_000 });
      await page.getByRole('main').getByText('Chief Complaint', { exact: true }).first().waitFor({ timeout: 90_000 }).catch(() => undefined);
      note('P สถานะก่อนปิด Visit', ((await status.textContent()) ?? '').trim());
      await markEvidence(expected(status, 'จำหน่ายแล้ว'), expected(page.getByRole('main').getByText('Chief Complaint', { exact: true }).first(), 'OPD Note ว่าง'));
      await snapEvidence(page, 'P — จำหน่ายแล้ว ทั้งที่ไม่มีฟอร์มคัดกรอง / OPD Note / Order');
      await clearEvidenceMarks(page);
      note('P ห้องยา', (await pharmacyTabsWithPatient(page, v.hn).catch((e: unknown) => ({ found: [`อ่านไม่ได้: ${short(e)}`] }))).found);
      note('P ผลปิด Visit', await closeOpdVisit(page, v, 'P'));
      return;
    }
    await openEmrFromOpdList(page, v.hn, v.familyName).catch(() => openEmrFromOpdList(page, v.hn, v.familyName, 'หลังตรวจ'));
    await page.waitForTimeout(3_000);
    await snapEvidence(page, 'P — EMR (ยังไม่มีฟอร์มคัดกรอง / OPD Note)');
    note('P สถานะตอนเปิด EMR', await statusOptions(page));
    // ลงตารางช่วงเวลาถัดไป (ไม่ใช่ชั่วโมงปัจจุบัน) ได้ "รอเช็คอิน" (Prod 14 พ.ย. 20:00–21:00) → เช็คอินก่อน · ทำต่อผู้ป่วยเดิม: เดินหน้าอย่างเดียว ไม่ย้อนสถานะ
    note('P เช็คอิน (ไม่คัดกรอง)', await forwardStatus(page, 'เช็คอิน', 'P ไม่คัดกรอง'));
    note('P พร้อมตรวจ (ไม่คัดกรอง)', await forwardStatus(page, 'พร้อมตรวจ', 'P ไม่คัดกรอง'));
    note('P สถานะหลังพร้อมตรวจ', await statusOptions(page));

    const added: string[] = [];
    const addForm = async (name: string, save: () => Promise<unknown>) => {
      note(`P เติม${name}`, await saved(save()));
      added.push(name);
    };
    let done = await forwardStatus(page, 'ตรวจเสร็จ', 'P ไม่มีคัดกรอง / Note / Order');
    note('P ตรวจเสร็จ (ไม่มีคัดกรอง / Note / Order)', done);
    if (done.startsWith('ข้าม') || done.startsWith('ได้')) done = 'ได้';
    if (done !== 'ได้') {
      await addForm('ฟอร์มคัดกรอง', () => savePreAssessment(page));
      done = await tryVisitStatus(page, 'ตรวจเสร็จ', 'P มีคัดกรอง ไม่มี Note');
      note('P ตรวจเสร็จ หลังเติมฟอร์มคัดกรอง', done);
    }
    if (done !== 'ได้') {
      await addForm('OPD Note', () => saveOpdNote(page));
      done = await tryVisitStatus(page, 'ตรวจเสร็จ', 'P มีคัดกรอง + Note');
      note('P ตรวจเสร็จ หลังเติม OPD Note', done);
    }

    let discharge = await withNurse(browser, (nurse) => tryOpdDischarge(nurse, v.hn, 'P'));
    note(`P จำหน่าย (ฟอร์มที่มี: ${added.join(' + ') || 'ไม่มีเลย'})`, discharge);
    // จำหน่ายไม่ได้ และยังมีฟอร์มที่ไม่ได้บันทึก → เติมทีละใบแล้วลองจำหน่ายใหม่
    const pending: [string, () => Promise<unknown>][] = [['ฟอร์มคัดกรอง', () => savePreAssessment(page)], ['OPD Note', () => saveOpdNote(page)]];
    for (const [name, save] of pending) {
      if (/บันทึก Discharge แล้ว/.test(String(discharge.result)) || added.includes(name)) continue;
      await openEmrFromOpdList(page, v.hn, v.familyName, 'หลังตรวจ').catch(() => openEmrFromOpdList(page, v.hn, v.familyName));
      await addForm(name, save);
      discharge = await withNurse(browser, (nurse) => tryOpdDischarge(nurse, v.hn, `P เติม${name}แล้ว`));
      note(`P จำหน่าย หลังเติม${name}`, discharge);
    }

    note('P ห้องยา', (await pharmacyTabsWithPatient(page, v.hn).catch((e: unknown) => ({ found: [`อ่านไม่ได้: ${short(e)}`] }))).found);
    note('P ผลปิด Visit', await closeOpdVisit(page, v, 'P'));
  } finally {
    note('ชื่อฟอร์มที่พบ (P)', Object.fromEntries(forms.names));
    note('API ฟอร์มที่หน้าเรียก (P)', [...forms.urls]);
  }
});

test('CTXN-12661 OPD สั่งยา แต่ห้องยาไม่สร้างใบยา → จำหน่าย → ปิด Visit', { tag: ['@CTXN-12661-OPD-Q'] }, async ({ page, browser }) => {
  test.setTimeout(60 * 60_000);
  trackAuthorization(page);
  const forms = collectFormNames(page);
  try {
    const v = await newWalkInPatient(page, 'OpdQ', 'CTXN-12661 OPD เคส Q · คัดกรอง + OPD Note + สั่งยา (ไม่สร้างใบยา) → จำหน่าย → ปิด Visit');
    await openEmrFromOpdList(page, v.hn, v.familyName);
    note('Q เช็คอิน', await forwardStatus(page, 'เช็คอิน', 'Q'));
    note('Q พร้อมตรวจ', await forwardStatus(page, 'พร้อมตรวจ', 'Q'));
    note('Q ฟอร์มคัดกรอง', await saved(savePreAssessment(page)));
    note('Q OPD Note', await saved(saveOpdNote(page)));
    note('Q สั่งยา Home med', await orderHomeMed(page).then(() => `ส่งคำสั่ง ${OPD.homeMed.code} แล้ว`, (e: unknown) => `ส่งคำสั่งไม่ได้: ${short(e)}`));
    await snapEvidence(page, 'Q — สั่งยาแล้ว (ยังไม่มีใบยา)');
    note('Q ตรวจเสร็จ', await forwardStatus(page, 'ตรวจเสร็จ', 'Q'));
    note('Q จำหน่าย', await withNurse(browser, (nurse) => tryOpdDischarge(nurse, v.hn, 'Q')));
    const pharmacy = await pharmacyTabsWithPatient(page, v.hn).catch((e: unknown) => ({ found: [`อ่านไม่ได้: ${short(e)}`] }));
    note('Q ห้องยา ก่อนปิด Visit', pharmacy.found);
    await snapEvidence(page, `Q — ห้องยา ก่อนปิด Visit (${pharmacy.found.join(', ') || 'ไม่มีรายการ'})`);
    note('Q รายการค่าใช้จ่าย', await chargeItems(page, v.hn, v.vn).catch((e: unknown) => `อ่านไม่ได้: ${short(e)}`));
    note('Q ผลปิด Visit', await closeOpdVisit(page, v, 'Q'));
    const after = await pharmacyTabsWithPatient(page, v.hn).catch((e: unknown) => ({ found: [`อ่านไม่ได้: ${short(e)}`] }));
    note('Q ห้องยา หลังปิด Visit', after.found);
    await snapEvidence(page, `Q — ห้องยา หลังปิด Visit (${after.found.join(', ') || 'ไม่มีรายการ'})`);
  } finally {
    note('ชื่อฟอร์มที่พบ (Q)', Object.fromEntries(forms.names));
    note('API ฟอร์มที่หน้าเรียก (Q)', [...forms.urls]);
  }
});
