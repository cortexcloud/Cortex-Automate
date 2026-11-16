import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { checkInFromOpdList, opdListRow, selectOpdUnit } from '../../../helpers/functions/opd-activity';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { admitCreateAn, ipdDischarge, putToBed } from '../../../helpers/functions/ipd-admit';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { expectPatientInfo, fillNewPatientForm, gotoReception, newPatientButton, openNewVisitPanel, receptionFrame, saveNewPatient, saveNewPatientButton } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, openErVisitForHn, openOpdVisit, recordMockPatient, registerAndOpenErVisit, scheduleWalkInRequest } from '../../../mock-data/uat-er';
import { closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../../../helpers/functions/cashier';
import { VITALS_NORMAL, gotoVisit, recordMenu } from '../../../mock-data/uat-play';

// SBH-3933 [ER][EMR] ซ่อนแท็บ "สรุปการรับบริการ" ใน EMR เมื่อเปิดจาก module ER (ซ่อนทุกกรณี · OPD / IPD / ประวัติเวชระเบียน ยังเห็น)
// EXE SBH-4007 → HPY SBH-4008 (TC-001–005 = SBH-4010–4014) · EDG SBH-4009 (TC-006 = SBH-4015) · Dev-X เท่านั้น
// คำตอบผู้ใช้ 12 พ.ย. 2026: Super_User ทุก TC · TC-005 เล่นทั้งจาก OPD และจาก ER · TC-006 ผูก "General OPD summary" ให้
//   "Clinic · ห้องตรวจแผนกฉุกเฉิน (ER)" แล้วทิ้งไว้ · ผ่าน = Done on dev-x
// 1 เทส = 1 flow (R9) ผู้ป่วย AUTO ใหม่ 1 ราย (R10) ใช้ทุก TC: เวชระเบียนลงทะเบียน + Visit OPD (เช็คอิน) → TC-003 → TC-005 (OPD)
//   → Visit ER + คัดกรอง ESI 3 → TC-001 → TC-002 → TC-005 (ER) → ผูกชุดสรุปให้ ER → TC-006 → Admit + ลงเตียง SBHAUTO (R97) → TC-004
//   → ท้ายเทส Discharge คืนเตียง (SBH3933_KEEP=1 = ไม่คืน)
// คลิป 1 ไฟล์ต่อ 1 TC (R61) · TC ที่ไม่ผ่านไม่หยุดเทส (soft)
// ตัวแก้บน dev-x (index-CjGp3MZk.js 12 พ.ย. 09:54): แผง EMR ของ patient workspace ส่ง showEncounterSummary:!isErApp
// ทำต่อรายเดิม: .cache/SBH-3933/state.json (SBH3933_RESUME=1) · SBH3933_ONLY=TC-003,TC-005 = เล่นเฉพาะ TC · SBH3933_STOP=opd|er|bind = หยุดหลังขั้นนั้น
// รัน: npx playwright test --headed --grep @SBH-3933

const ISSUE: Record<number, string> = { 1: 'SBH-4010', 2: 'SBH-4011', 3: 'SBH-4012', 4: 'SBH-4013', 5: 'SBH-4014', 6: 'SBH-4015' };
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const meta = { tag: ['@SBH-3933', ...Object.values(ISSUE).map((i) => `@${i}`)], annotation: [linear('SBH-3933'), ...Object.values(ISSUE).map(linear)] };

const SUMMARY_TAB = 'สรุปการรับบริการ';
const NO_SET = 'ยังไม่ได้ตั้งค่าชุดสรุป';
const SET_ID = '1'; // General OPD summary
const SET_NAME = 'General OPD summary';
const ER_CLINIC = 'ห้องตรวจแผนกฉุกเฉิน';
// SBH3933_ER_NEW=1 = ผู้ป่วย AUTO ใหม่ลงทะเบียนทาง ER (ไม่มี Visit OPD) ไว้เล่น TC-001 / 002 / 006 — รายหลักถูก Admit แล้วไม่อยู่บน ER Dashboard
const ER_NEW = !!process.env.SBH3933_ER_NEW;
// SBH Prod (13 พ.ย. 2026 · decisions R203): state แยกไฟล์ (กันหยิบผู้ป่วย dev-x) · ผู้ป่วย AUTO 1 ราย เพดาน 2 · ปิด Visit ด้วย @SBH-3933-CLOSE
//   TC-006 รันบน Prod ไม่ได้ (Super_User เปิดหน้า ตั้งค่า > ชุดสรุป ไม่ได้ · 403) → รันด้วย SBH3933_ONLY=TC-001,TC-002,TC-003,TC-004,TC-005
const PROD = SYSTEM !== 'dev-x';
const STATE_FILE = `.cache/SBH-3933/state${ER_NEW ? '-er' : ''}${PROD ? `-${SYSTEM}` : ''}.json`;

type State = { hn?: string; name?: string; opdVn?: string; opdEn?: string; erVn?: string; erEn?: string; triaged?: boolean; an?: string; ward?: string; bed?: string; discharged?: boolean; checkedIn?: boolean };
const readState = (): State => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as State; } catch { return {}; } };
const save = (s: State) => { fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)); };
const only = () => process.env.SBH3933_ONLY?.split(',').map((x) => x.trim()).filter(Boolean) ?? null;
const want = (n: number) => { const o = only(); return !o || o.includes(tcId(n)) || o.includes(`${tcId(n)}-OPD`) || o.includes(`${tcId(n)}-ER`); };
const wantPart = (n: number, part: string) => { const o = only(); return !o || o.includes(tcId(n)) || o.includes(`${tcId(n)}-${part}`); };
const stopAfter = (stage: string) => process.env.SBH3933_STOP === stage;

// ------------------------------------------------------------------------------------------------
// EMR workspace (data-testid="emr-workspace") — แถบแท็บชั้นบนสุดของ workspace (แท็บฟอร์ม + "สรุปการรับบริการ")
type TabInfo = { text: string; selected: boolean; key: string };
const workspaceIn = (scope: Page | Locator) => scope.locator('[data-testid="emr-workspace"]').filter({ visible: true }).last();
const tabNav = (ws: Locator) => ws.locator('.ant-tabs-nav').first();

async function readTabs(ws: Locator): Promise<{ tabs: TabInfo[]; more: boolean }> {
  const nav = tabNav(ws);
  await expect(nav.getByRole('tab').first(), 'EMR ต้องมีแถบแท็บ').toBeVisible({ timeout: 90_000 });
  // แท็บโหลดตามหลัง (ฟอร์มที่ลงทะเบียน / ชุดสรุป) — รอจำนวนนิ่ง 3 วิ
  let last = -1;
  await expect.poll(async () => { const n = await nav.getByRole('tab').count(); const stable = n === last; last = n; return stable; }, { timeout: 30_000, intervals: [3_000] }).toBe(true);
  const tabs = await nav.getByRole('tab').evaluateAll((els) =>
    els.map((e) => ({ text: (e.textContent ?? '').replace(/\s+/g, ' ').trim(), selected: e.getAttribute('aria-selected') === 'true', key: (e.id ?? '').replace(/^.*-tab-/, '') })),
  );
  const more = await nav.locator('.ant-tabs-nav-more').isVisible().catch(() => false);
  return { tabs, more };
}
const tabList = (r: { tabs: TabInfo[]; more: boolean }) => `${r.tabs.map((t) => `${t.selected ? '[เลือก] ' : ''}${t.text}`).join(' · ')}${r.more ? ' (มีเมนู ⋯)' : ''}`;
/** เนื้อหาของแท็บที่เลือกในแถบชั้นบนสุดของ workspace (ไม่ใช่แท็บซ้อนในฟอร์ม) */
const activePane = (ws: Locator) => ws.locator('.ant-tabs').first().locator(':scope > .ant-tabs-content-holder > .ant-tabs-content > .ant-tabs-tabpane-active');
/** กลุ่มแท็บจริง (ไม่รวมพื้นที่ว่างท้ายแถบ) — ตีกรอบที่นี่แทนทั้งแถบ กันกรอบลากข้ามเมนูขวาที่ปักหมุดค้าง (Sub Agent ทัก 12 พ.ย.) */
const tabListBox = (ws: Locator) => tabNav(ws).locator('.ant-tabs-nav-list').first();
const summaryTab = (ws: Locator) => tabNav(ws).getByRole('tab', { name: SUMMARY_TAB });

/** แท็บล้นเข้าเมนู ⋯: เปิดเมนูอ่านรายการแล้วปิด */
async function overflowItems(page: Page, ws: Locator): Promise<string[]> {
  const more = tabNav(ws).locator('.ant-tabs-nav-more');
  if (!(await more.isVisible().catch(() => false))) return [];
  await more.hover();
  const items = page.locator('.ant-tabs-dropdown:not(.ant-tabs-dropdown-hidden) .ant-tabs-dropdown-menu-item');
  await items.first().waitFor({ timeout: 5_000 }).catch(() => undefined);
  const texts = (await items.allInnerTexts()).map((t) => t.trim());
  await page.mouse.move(900, 700);
  return texts;
}

/** ตรวจว่า "มีแท็บ สรุปการรับบริการ และกดเปิดได้" (OPD / IPD / ประวัติ) — คืนแถวตารางเทียบ */
async function expectSummaryTabOpens(page: Page, ws: Locator, where: string): Promise<CompareRow[]> {
  const r = await readTabs(ws);
  const has = r.tabs.some((t) => t.text === SUMMARY_TAB);
  const rows: CompareRow[] = [
    { label: 'แท็บทั้งหมดใน EMR (ก่อนกด)', values: ['-', tabList(r)], same: true, result: 'ข้อมูล' },
    { label: `แท็บ "${SUMMARY_TAB}"`, values: ['มี', has ? 'มี' : 'ไม่มี'], same: has },
  ];
  if (has) {
    const tab = summaryTab(ws);
    // แถบแท็บ OPD ยาว (ฟอร์มหลายแท็บ) — แท็บที่เลื่อนพ้นจออยู่ในเมนู ⋯ → เลือกจากเมนู (antd เลื่อนแถบให้แท็บที่เลือกขึ้นจอเอง)
    const inView = await tab.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const nav = el.closest('.ant-tabs-nav-wrap')?.getBoundingClientRect();
      return !!nav && r.left >= nav.left - 1 && r.right <= nav.right + 1 && r.width > 0;
    });
    if (inView) {
      await markEvidence(clicked(tab, SUMMARY_TAB));
      await snapEvidence(page, `ก่อนกด — แท็บ ${SUMMARY_TAB} (${where})`);
      await clearEvidenceMarks(page);
      await tab.click();
    } else {
      const more = tabNav(ws).locator('.ant-tabs-nav-more');
      await more.hover();
      const item = page.locator('.ant-tabs-dropdown:not(.ant-tabs-dropdown-hidden) .ant-tabs-dropdown-menu-item').filter({ hasText: SUMMARY_TAB }).first();
      await expect(item, `แท็บ ${SUMMARY_TAB} ล้นอยู่ในเมนู ⋯`).toBeVisible({ timeout: 10_000 });
      rows.push({ label: 'ตำแหน่งแท็บ', values: ['-', 'ล้นอยู่ในเมนู ⋯ ของแถบแท็บ'], same: true, result: 'ข้อมูล' });
      await markEvidence(clicked(more, 'เมนู ⋯'), clicked(item, SUMMARY_TAB));
      await snapEvidence(page, `ก่อนกด — แท็บ ${SUMMARY_TAB} ในเมนู ⋯ (${where})`);
      await clearEvidenceMarks(page);
      await item.click();
      await page.mouse.move(900, 700);
    }
    await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 15_000 });
    const pane = activePane(ws);
    await expect(pane).toBeVisible();
    await page.waitForTimeout(3_000);
    const text = (await pane.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    const content = text.includes(NO_SET) ? `แสดง "${NO_SET}"` : text ? `แสดงชุดสรุป (${text.slice(0, 60)}…)` : '(ว่าง)';
    rows.push({ label: 'กดแท็บแล้ว', values: ['เปิดได้ (แท็บถูกเลือก + แสดงเนื้อหา)', `ถูกเลือก · ${content}`], same: !!text });
    await showCompareTable(page, `${where} — แท็บใน EMR`, ['Expected', 'จริง'], rows, { side: 'bottom' });
    await markEvidence(expected(tab, `${SUMMARY_TAB} มี + เปิดได้`), expected(pane, content.slice(0, 40)));
    await holdForClip(page, 3_000);
  } else {
    await showCompareTable(page, `${where} — แท็บใน EMR`, ['Expected', 'จริง'], rows, { side: 'bottom' });
    await markEvidence(expected(tabNav(ws), `มีแท็บ ${SUMMARY_TAB} · จริง: ไม่มี`));
  }
  expect(rows.filter((x) => !x.same).map((x) => x.label), `${where}: ต้องมีแท็บ ${SUMMARY_TAB} และเปิดได้`).toEqual([]);
  return rows;
}

// ------------------------------------------------------------------------------------------------
async function pickZone(page: Page, zone: string) {
  const panel = erTriagePanel(page);
  const button = panel.locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
  return button;
}

/** ER Dashboard → กด Patient Card (ข้อความ HN บนการ์ด) → หน้าผู้ป่วย ER */
async function clickPatientCard(page: Page, hn: string) {
  await gotoErDashboard(page);
  const target = page.getByRole('main').getByText(`HN: ${hn}`, { exact: true }).first();
  await expect(target, `ต้องเห็นการ์ดผู้ป่วย HN ${hn} บน ER Dashboard`).toBeVisible({ timeout: 60_000 });
  await target.scrollIntoViewIfNeeded();
  await markEvidence(clicked(target, 'Patient Card'));
  await snapEvidence(page, `ก่อนกด — Patient Card ${hn}`);
  await clearEvidenceMarks(page);
  await target.click();
  await expect(page.getByRole('main').getByText(`HN ${hn}`, { exact: true }).first(), 'ต้องเปิดหน้าผู้ป่วย').toBeVisible({ timeout: 90_000 });
}

/** เมนูขวา "การดำเนินการดูแลผู้ป่วย" หมวด EMR → ปุ่ม EMR (menuitem ไม่มีชื่อ accessible — จับด้วยข้อความ) → workspace ของแผง EMR */
async function openEmrFromCareMenu(page: Page): Promise<Locator> {
  const item = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem').filter({ hasText: /^\s*EMR\s*$/ }).first();
  await expect(item, 'ต้องมีเมนู EMR ในแถบขวา').toBeAttached({ timeout: 60_000 });
  const ws = workspaceIn(page);
  await expect(async () => {
    await item.click({ force: true });
    await expect(ws).toBeVisible({ timeout: 10_000 });
  }, 'กดเมนู EMR แล้วต้องเปิดแผง EMR').toPass({ timeout: 60_000 });
  await page.mouse.move(900, 700);
  return ws;
}

/**
 * เมนูซ้าย ประวัติการรักษา → แถว EN → แถบแท็บของแถว (dev-x 12 พ.ย. 2026: แถว OPD = Encounter summary · OPD Summary · OPD Pre-Assessment · Timeline · EMR · ค่าใช้จ่าย)
 * แท็บ "Encounter summary" (id …-tab-configured-summary-state) = สรุปการรับบริการของ Visit ในหน้าประวัติ · แท็บ "EMR" ของแถวเป็นตัวดูเอกสาร (ไม่มีแถบแท็บของ EMR workspace)
 */
async function openHistoryRow(page: Page, en: string): Promise<{ item: Locator; nav: Locator }> {
  const main = page.getByRole('main');
  await recordMenu(page, 'ประวัติการรักษา');
  const item = main.getByRole('button').filter({ hasText: en }).first();
  await expect(item, `ต้องเห็นแถว ${en} ในประวัติการรักษา`).toBeVisible({ timeout: 90_000 });
  // แถบเมนูซ้ายกางค้างบังรายการ → ย้ายเมาส์ออกแล้วกดด้วย dispatchEvent (screens/er.md ประวัติการรักษา)
  await page.mouse.move(1300, 700);
  await page.waitForTimeout(1_000);
  await item.dispatchEvent('click');
  const nav = main.locator('.ant-tabs-nav').filter({ has: page.locator('[role="tab"][id$="-tab-opdSummary"]') }).first();
  await expect(nav, `แถว ${en} ต้องมีแถบแท็บของ Visit OPD`).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  return { item, nav };
}

/** แท็บของแถวในประวัติ: ต้องมี "Encounter summary" (สรุปการรับบริการของ Visit) และกดเปิดได้ — คืนแถวตารางเทียบ */
async function checkHistoryRow(page: Page, nav: Locator, where: string): Promise<CompareRow[]> {
  const tabs = await nav.getByRole('tab').evaluateAll((els) =>
    els.map((e) => ({ text: (e.textContent ?? '').replace(/\s+/g, ' ').trim(), disabled: e.getAttribute('aria-disabled') === 'true', key: (e.id ?? '').replace(/^.*-tab-/, '') })),
  );
  const enc = tabs.find((t) => t.key === 'configured-summary-state');
  const encTab = nav.locator('[role="tab"][id$="-tab-configured-summary-state"]');
  const rows: CompareRow[] = [
    { label: 'แท็บทั้งหมดของแถว', values: ['-', tabs.map((t) => `${t.text}${t.disabled ? ' (กดไม่ได้)' : ''}`).join(' · ')], same: true, result: 'ข้อมูล' },
    { label: 'แท็บสรุปการรับบริการของ Visit', values: ['มี', enc ? `มี ("${enc.text}")` : 'ไม่มี'], same: !!enc },
  ];
  if (enc && !enc.disabled) {
    await encTab.click();
    await page.waitForTimeout(4_000);
    rows.push({ label: 'กดแท็บแล้ว', values: ['เปิดได้', 'เปิดได้'], same: true });
  } else if (enc) {
    // ผู้ใช้ตัดสิน 12 พ.ย. 2026: Pass + ข้อสังเกต — แท็บเป็นแท็บแรกที่ถูกเลือกอยู่และแสดงเนื้อหา แต่ disabled เพราะคลินิกของ Visit ไม่มีชุดสรุป
    const shown = enc.key && (await nav.locator('[role="tab"][aria-selected="true"]').first().getAttribute('id').catch(() => ''))?.endsWith('-tab-configured-summary-state');
    rows.push({ label: 'สถานะแท็บ', values: ['เปิดได้', `${shown ? 'ถูกเลือกอยู่ (แสดง "No summary sets configured")' : 'ไม่ได้ถูกเลือก'} · disabled เพราะคลินิกของ Visit ไม่มีชุดสรุป`], same: true, result: 'ข้อสังเกต' });
  }
  await showCompareTable(page, `${where} — แท็บของแถว Visit OPD`, ['Expected', 'จริง'], rows, { side: 'bottom' });
  await markEvidence(enc ? expected(encTab, enc.disabled ? `มีแท็บ ${enc.text} (disabled)` : `มีแท็บ ${enc.text} + เปิดได้`) : expected(nav, 'มีแท็บสรุปการรับบริการ · จริง: ไม่มี'));
  await holdForClip(page, 3_000);
  expect(rows.filter((x) => !x.same).map((x) => `${x.label}: ${x.values[1]}`), `${where}: ต้องมีแท็บสรุปการรับบริการและเปิดได้`).toEqual([]);
  return rows;
}

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3933 ซ่อนแท็บ สรุปการรับบริการ ใน EMR ของ ER', () => {
  test.describe.configure({ timeout: 2_400_000 });

  test('ผู้ป่วย AUTO รายเดียว: OPD (TC-003 · 005) → ER (TC-001 · 002 · 005 · 006) → IPD (TC-004)', meta, async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const main = page.getByRole('main');
    const auth = trackAuthorization(page);
    const s: State = process.env.SBH3933_RESUME ? readState() : {};
    const api = async (p: string) => {
      if (!/^https?:/.test(page.url())) await gotoErDashboard(page); // ทำต่อแบบข้ามทุก TC — เปิดหน้าแอปก่อนให้มี Authorization
      const res = await page.request.get(`/cortex-api${p}`, { headers: { authorization: auth() } });
      return { status: res.status(), body: (await res.json().catch(() => ({}))) as unknown };
    };

    // ─── เตรียม 1: เวชระเบียนลงทะเบียน + Visit OPD + เช็คอิน
    if (ER_NEW && !s.hn) {
      const patient = newTestPatient('ErB3933');
      await checkStep(page, 'เตรียมข้อมูล: ลงทะเบียนผู้ป่วย AUTO ใหม่ + เปิด Visit ER (= ผู้ป่วย ER A)', async () => {
        await gotoErDashboard(page);
        const v = await registerAndOpenErVisit(page, patient);
        Object.assign(s, { hn: v.hn, name: `${patient.firstName} ${patient.familyName}`, erVn: v.vn, erEn: v.en });
        save(s);
        if (PROD) recordMockPatient('SBH-3933 ER', patient, v, 'SBH-3933 Prod R203 · Visit ER (ปิด Visit ท้ายงานด้วย @SBH-3933-CLOSE)');
      });
      await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    }
    if (!s.hn) {
      const patient = newTestPatient('Emr3933');
      await checkStep(page, 'เตรียมข้อมูล: ลงทะเบียนผู้ป่วย AUTO ใหม่ที่เวชระเบียน', async () => {
        await gotoReception(page);
        await markEvidence(clicked(newPatientButton(page)));
        await fillNewPatientForm(page, patient);
        const f = receptionFrame(page);
        const btn = saveNewPatientButton(page);
        await btn.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
        await markEvidence(filled(f.getByTestId('firstName')), filled(f.getByTestId('familyName')), clicked(btn));
        await snapEvidence(page, 'ก่อนกด — บันทึกผู้ป่วยใหม่');
        s.hn = await saveNewPatient(page);
        s.name = `${patient.firstName} ${patient.familyName}`;
        save(s);
        if (PROD) recordMockPatient('SBH-3933', patient, { hn: s.hn }, 'SBH-3933 Prod R203 · ลงทะเบียน → Visit OPD + Visit ER + Admit SBHAUTO (Discharge + ปิด Visit ท้ายงานด้วย @SBH-3933-CLOSE)');
        await expectPatientInfo(page);
      });
    }
    if (!s.opdEn && !ER_NEW) {
      await checkStep(page, 'เตรียมข้อมูล: เปิด Visit OPD แผนกอายุรกรรม + เช็คอิน (= ผู้ป่วย OPD B)', async () => {
        await openNewVisitPanel(page);
        const opd = await openOpdVisit(page);
        s.opdVn = opd.vn;
        s.opdEn = opd.en;
        save(s);
        note('Visit OPD', `${opd.vn} · ${opd.en} · ${opd.clinic} · ${opd.doctor}`);
      });
    }
    // เช็คอินแยกขั้น (ทำต่อรายเดิมได้) · SBH Prod 13 พ.ย.: Visit OPD อายุรกรรมได้แถว "คำขอ Walk-in" (ไม่มีแพทย์ · ไม่อยู่แท็บ ทั้งหมด)
    //   → ลงตารางแพทย์ (scheduleWalkInRequest = เช็คอินของ Prod) ก่อน · รายการผู้ป่วยนอกกรองแพทย์ของบัญชี login → anyDoctor
    if (s.opdEn && !s.checkedIn && !ER_NEW) {
      await checkStep(page, 'เตรียมข้อมูล: เช็คอิน Visit OPD ที่รายการผู้ป่วยนอก', async () => {
        if (PROD) {
          const sch = await scheduleWalkInRequest(page, s.hn!);
          note('ลงตารางแพทย์', `${sch.doctor} · ${sch.slot}`);
        }
        await selectOpdUnit(page);
        const row = await opdListRow(page, s.hn!, { anyDoctor: PROD });
        if (!PROD || (await row.getByRole('button', { name: /เช็คอิน$/ }).isVisible().catch(() => false))) await checkInFromOpdList(page, row);
        s.checkedIn = true;
        save(s);
        await markEvidence(expected(row, 'เช็คอินแล้ว'));
      });
    }
    note('ผู้ป่วย', `${s.name ?? '(รายเดิม)'} · HN ${s.hn} · OPD ${s.opdVn} / ${s.opdEn}${s.erEn ? ` · ER ${s.erVn} / ${s.erEn}` : ''}${s.an ? ` · AN ${s.an}` : ''} · ทำต่อ: SBH3933_RESUME=1`);
    console.log(`    ผู้ป่วย HN ${s.hn} · OPD ${s.opdVn} / ${s.opdEn}`);

    // ─── TC-003 OPD: รายการผู้ป่วยนอก → คลิกชื่อผู้ป่วยในแถว → EMR
    if (want(3)) {
      await selectOpdUnit(page);
      const row = await opdListRow(page, s.hn!, { anyDoctor: PROD });
      await startClip(page, tcId(3));
      await soft(`${TC(3)} ขั้น 1-2 รายการผู้ป่วยนอก > คลิกชื่อผู้ป่วยในแถว > หน้า EMR`, async () => {
        const name = row.getByText(/AUTO/).first();
        await markEvidence(clicked(name, 'ชื่อผู้ป่วย'));
        await snapEvidence(page, 'ก่อนกด — ชื่อผู้ป่วย OPD');
        await clearEvidenceMarks(page);
        await name.click();
        await expect(main.getByText(`HN ${s.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
        // SBH Prod 13 พ.ย. 2026: คลิกชื่อแล้วเปิดหน้า OPD แผงฟอร์ม SBH (opd-summary-form-tabs: OPD Note · ฟอร์มคัดกรอง) ไม่มี EMR workspace
        //   → กด EMR ที่เมนูขวา "การดำเนินการดูแลผู้ป่วย" (แบบหน้า ER) จึงได้ EMR workspace
        const direct = await workspaceIn(page).waitFor({ timeout: PROD ? 25_000 : 90_000 }).then(() => true, () => false);
        if (!direct) {
          const formTabs = page.getByTestId('opd-summary-form-tabs').first();
          if (await formTabs.isVisible().catch(() => false)) await markEvidence(expected(formTabs, 'หน้า OPD: OPD Note · ฟอร์มคัดกรอง (ไม่ใช่ EMR)'));
          const item = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem').filter({ hasText: /^\s*EMR\s*$/ }).first();
          await item.hover({ force: true }).catch(() => undefined);
          await markEvidence(clicked(item, 'EMR'));
          await snapEvidence(page, 'ก่อนกด — EMR (OPD)');
          await clearEvidenceMarks(page);
          await openEmrFromCareMenu(page);
          note(`${tcId(3)} ทางเข้า`, 'คลิกชื่อผู้ป่วยแล้วได้หน้า OPD (แผง OPD Note · ฟอร์มคัดกรอง) → กด EMR ที่เมนูขวา จึงเปิด EMR workspace');
        }
        await markEvidence(expected(tabNav(workspaceIn(page)), 'EMR ของ Visit OPD'));
      });
      await soft(`${TC(3)} ขั้น 3 ดูแท็บใน EMR ของ OPD — มีแท็บ ${SUMMARY_TAB} และกดเปิดได้`, async () => {
        const ws = workspaceIn(page);
        const extra = await overflowItems(page, ws);
        if (extra.length) note(`${tcId(3)} เมนู ⋯`, extra.join(' · '));
        const rows = await expectSummaryTabOpens(page, ws, 'EMR จาก OPD');
        note(`${tcId(3)} แท็บ`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' | '));
      });
      await hideCompareTable(page);
    }

    // ─── TC-005 (OPD): ประวัติการรักษา (เมนูซ้าย) จากหน้าผู้ป่วย OPD → แถว Visit OPD → แท็บ EMR
    if (wantPart(5, 'OPD')) {
      await page.goto(`/cortex/next/patients/${s.hn}?en=${s.opdEn}&vn=${s.opdVn}`);
      await expect(main.getByText(`HN ${s.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(5_000);
      await startClip(page, `${tcId(5)}-OPD`);
      let opened: { item: Locator; nav: Locator } | undefined;
      await soft(`${TC(5)} (OPD) ขั้น 1-2 หน้าผู้ป่วย OPD > ประวัติการรักษา > เลือก Visit OPD ${s.opdEn}`, async () => {
        opened = await openHistoryRow(page, s.opdEn!);
        await markEvidence(expected(opened.nav, `แท็บของ Visit OPD ${s.opdEn}`)); // ไม่ตีกรอบแถวรายการ — เมนูซ้ายปักหมุดค้างบังรายการ (Sub Agent ทัก 12 พ.ย.)
      });
      if (opened) {
        await soft(`${TC(5)} (OPD) ขั้น 3 ดูแท็บของ Visit ในประวัติ — มีแท็บสรุปการรับบริการ และกดเปิดได้`, async () => {
          const rows = await checkHistoryRow(page, opened!.nav, 'ประวัติการรักษา (บริบท OPD)');
          note(`${tcId(5)} (OPD) แท็บ`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' | '));
        });
      }
      await hideCompareTable(page);
    }
    if (stopAfter('opd')) return;

    // ─── เตรียม 2: Visit ER + คัดกรอง ESI 3 / Urgency (= ผู้ป่วย ER A)
    if (!s.erEn) {
      await startClip(page, 'prep-er');
      const visit = await checkStep(page, 'เตรียมข้อมูล: เปิด Visit ER ให้ผู้ป่วยรายเดิม (HN เดิม)', async () => {
        await gotoErDashboard(page);
        return openErVisitForHn(page, s.hn!);
      });
      s.erVn = visit.vn;
      s.erEn = visit.en;
      save(s);
      await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    }
    const er: ErVisit = { hn: s.hn!, vn: s.erVn!, en: s.erEn! };
    if (!s.triaged) {
      await checkStep(page, `เตรียมข้อมูล: คัดกรอง ESI 3 / Urgency ให้ ${er.en}`, async () => {
        if (!(await erTriageSaveButton(page).isVisible().catch(() => false))) await gotoVisit(page, er);
        await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
        const zone = await pickZone(page, 'Urgency');
        await markEvidence(filled(zone, 'โซน Urgency'), clicked(erTriageSaveButton(page)));
        await snapEvidence(page, 'ก่อนกด — บันทึกคัดกรอง');
        await clearEvidenceMarks(page);
        const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${er.en}/triage-result`, 150_000);
        await saveErTriageForm(page, `บันทึกคัดกรอง ${er.en}`);
        await expectOk(await zoned, `ส่ง ${er.en} เข้าโซน Urgency`);
        s.triaged = true;
        save(s);
      });
    }
    note('Visit ER', `${er.vn} · ${er.en} (คัดกรอง ESI 3 / Urgency)`);
    if (stopAfter('er')) return;

    // ─── TC-001 / TC-002 ER: ER Dashboard > Patient Card > แท็บ EMR
    let erWs: Locator | undefined;
    if (want(1) || want(2)) {
      await gotoErDashboard(page);
      await restartVideo(page);
      // คลิปแรกหลัง restartVideo ได้ไฟล์เปล่า 5457 byte ซ้ำหลายรอบ (Dev-X 12 พ.ย. · Prod 13 พ.ย.) → เปิดคลิปกันไว้ 1 ช่วงก่อน TC-001
      await startClip(page, 'pre-001');
      await page.waitForTimeout(1_500);
      await startClip(page, tcId(1));
      await soft(`${TC(1)} ขั้น 1-3 เมนูห้องฉุกเฉิน > Patient Card ของผู้ป่วย ER A > กด EMR`, async () => {
        await clickPatientCard(page, er.hn);
        await page.waitForTimeout(5_000);
        const item = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem').filter({ hasText: /^\s*EMR\s*$/ }).first();
        await item.hover({ force: true }).catch(() => undefined);
        await markEvidence(clicked(item, 'EMR'));
        await snapEvidence(page, 'ก่อนกด — EMR (ER)');
        await clearEvidenceMarks(page);
        erWs = await openEmrFromCareMenu(page);
      });
      if (erWs && want(1)) {
        await soft(`${TC(1)} ขั้น 4 ดูแท็บทั้งหมดใน EMR (รวมเมนู ⋯) — ไม่มีแท็บ ${SUMMARY_TAB} และไม่แสดง "${NO_SET}"`, async () => {
          const r = await readTabs(erWs!);
          const extra = await overflowItems(page, erWs!);
          const all = [...r.tabs.map((t) => t.text), ...extra];
          const noSetShown = await erWs!.getByText(NO_SET).isVisible().catch(() => false);
          const rows: CompareRow[] = [
            { label: 'แท็บทั้งหมดใน EMR', values: ['-', tabList(r) + (extra.length ? ` · ⋯ ${extra.join(', ')}` : '')], same: true, result: 'ข้อมูล' },
            { label: `แท็บ "${SUMMARY_TAB}"`, values: ['ไม่มี', all.includes(SUMMARY_TAB) ? 'มี' : 'ไม่มี'], same: !all.includes(SUMMARY_TAB) },
            { label: `หน้าว่าง "${NO_SET}"`, values: ['ไม่แสดง', noSetShown ? 'แสดง' : 'ไม่แสดง'], same: !noSetShown },
            { label: 'แท็บล้นเข้าเมนู ⋯', values: ['-', r.more ? `มี (${extra.join(', ')})` : 'ไม่มี (ไม่มีปุ่ม ⋯)'], same: true, result: 'ข้อมูล' },
          ];
          note(`${tcId(1)} แท็บ`, rows.map((x) => `${x.label}: ${x.values[1]}`).join(' | '));
          await showCompareTable(page, 'EMR จาก ER — แท็บ', ['Expected', 'จริง'], rows, { side: 'bottom' });
          await markEvidence(expected(tabListBox(erWs!), `ไม่มี ${SUMMARY_TAB}`));
          await holdForClip(page, 3_000);
          expect(rows.filter((x) => !x.same).map((x) => x.label)).toEqual([]);
        });
        await hideCompareTable(page);
      }
      if (want(2)) {
        // TC-002 เล่นขั้น 1-3 ซ้ำในคลิปของตัวเอง ให้เห็นจังหวะกด EMR แล้วแท็บแรกถูกเลือกทันที (Sub Agent ทัก: คลิปที่ต่อจาก TC-001 ไม่เห็นจังหวะเปิด)
        await gotoErDashboard(page);
        await restartVideo(page);
        await startClip(page, tcId(2));
        erWs = undefined;
        await soft(`${TC(2)} ขั้น 1-3 เมนูห้องฉุกเฉิน > Patient Card ของผู้ป่วย ER A > กด EMR`, async () => {
          await clickPatientCard(page, er.hn);
          await page.waitForTimeout(5_000);
          const item = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem').filter({ hasText: /^\s*EMR\s*$/ }).first();
          // Prod 13 พ.ย.: หน้า Overview ยังโหลด ("Loading…") ตอนถ่าย + กรอบ กด EMR อยู่บนคลิปแค่ 0.8 วิ → รอ Overview นิ่ง + ค้างกรอบ
          await page.getByText('Loading…').first().waitFor({ state: 'hidden', timeout: 30_000 }).catch(() => undefined);
          await item.hover({ force: true }).catch(() => undefined);
          await markEvidence(clicked(item, 'EMR'));
          await holdForClip(page, 1_500);
          await snapEvidence(page, 'ก่อนกด — EMR (ER) TC-002');
          await clearEvidenceMarks(page);
          erWs = await openEmrFromCareMenu(page);
        });
      }
      if (erWs && want(2)) {
        await soft(`${TC(2)} ขั้น 4 ดูแท็บที่ถูกเลือก + เนื้อหาทันทีหลังเปิด (ไม่กดแท็บเพิ่ม)`, async () => {
          const r = await readTabs(erWs!);
          const first = r.tabs[0];
          const selected = r.tabs.find((t) => t.selected);
          const pane = activePane(erWs!);
          // SBH Prod 13 พ.ย.: ฟอร์ม ER triage อยู่ใน shadow DOM ของ custom element → innerText ของแผงว่าง ทั้งที่จอแสดงฟอร์ม
          //   → อ่านข้อความแบบไล่ shadowRoot ด้วย (รอฟอร์มโหลดสูงสุด 60 วิ)
          const paneTarget = (await pane.count()) ? pane : erWs!; // ไม่เจอแผงที่เลือก → อ่านทั้ง workspace (ผลในตารางเขียนว่าอ่านจากไหน)
          if (paneTarget !== pane) note(`${tcId(2)} อ่านเนื้อหา`, 'ไม่พบแผงของแท็บที่เลือก → อ่านจากทั้ง EMR workspace');
          const deepText = () => paneTarget.evaluate((root) => {
            const out: string[] = [];
            const walk = (n: Node) => {
              if (n.nodeType === 3) out.push(n.textContent ?? '');
              const el = n as Element;
              if (el.shadowRoot) el.shadowRoot.childNodes.forEach(walk);
              n.childNodes.forEach(walk);
            };
            walk(root);
            return out.join(' ');
          }).catch(() => '');
          let paneText = '';
          await expect.poll(async () => (paneText = (await deepText()).replace(/\s+/g, ' ').trim()).length, { timeout: 60_000, intervals: [2_000] }).toBeGreaterThan(20).catch(() => undefined);
          const rows: CompareRow[] = [
            { label: 'แท็บแรกของรายการ', values: ['แท็บฟอร์ม (เช่น ER triage)', first?.text ?? '-'], same: !!first && first.text !== SUMMARY_TAB },
            { label: 'แท็บที่ถูกเลือก', values: [first?.text ?? '-', selected?.text ?? '(ไม่มี)'], same: !!selected && selected.text === first?.text },
            { label: 'เนื้อหาที่แสดง', values: ['ฟอร์มของแท็บแรก', paneText ? `${paneText.slice(0, 50)}…` : '(ว่าง)'], same: paneText.length > 0 && !paneText.includes(NO_SET) },
          ];
          note(`${tcId(2)} ผล`, rows.map((x) => `${x.label}: ${x.values[1]}`).join(' | '));
          await showCompareTable(page, 'EMR จาก ER — แท็บที่เปิดให้อัตโนมัติ', ['Expected', 'จริง'], rows, { side: 'bottom' });
          // กรอบที่แท็บเดี่ยว (ชิดซ้าย) ป้ายไปทับช่องวันที่ (Prod 13 พ.ย. Sub Agent ทัก) → ตีกรอบกลุ่มแท็บ ป้ายไปขวาแบบ TC-001
          await markEvidence(expected(tabListBox(erWs!), `แท็บแรกถูกเลือกเอง: ${selected?.text ?? '-'}`));
          await holdForClip(page, 3_000);
          expect(rows.filter((x) => !x.same).map((x) => x.label)).toEqual([]);
        });
        await hideCompareTable(page);
      }
    }

    // ─── TC-005 (ER): ประวัติการรักษา จากหน้าผู้ป่วย ER (fromApp=er) → Visit OPD เดิม → แท็บของแถว
    if (wantPart(5, 'ER')) {
      await gotoVisit(page, er);
      await page.waitForTimeout(5_000);
      await startClip(page, `${tcId(5)}-ER`);
      let opened: { item: Locator; nav: Locator } | undefined;
      await soft(`${TC(5)} (ER) ขั้น 1-2 หน้าผู้ป่วย ER > ประวัติการรักษา > เลือก Visit OPD ${s.opdEn}`, async () => {
        opened = await openHistoryRow(page, s.opdEn!);
        await markEvidence(expected(opened.nav, `แท็บของ Visit OPD ${s.opdEn}`)); // ไม่ตีกรอบแถวรายการ — เมนูซ้ายปักหมุดค้างบังรายการ (Sub Agent ทัก 12 พ.ย.)
      });
      if (opened) {
        await soft(`${TC(5)} (ER) ขั้น 3 ดูแท็บของ Visit ในประวัติ (บริบท ER) — มีแท็บสรุปการรับบริการ และกดเปิดได้`, async () => {
          const rows = await checkHistoryRow(page, opened!.nav, 'ประวัติการรักษา (บริบท ER)');
          note(`${tcId(5)} (ER) แท็บ`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' | '));
        });
      }
      await hideCompareTable(page);
    }

    // ─── เตรียม 3 (TC-006 ขั้น 1): ผูก General OPD summary ให้ห้องตรวจแผนกฉุกเฉิน (ผู้ใช้สั่ง "ผูกแล้วทิ้งไว้")
    const summaryOf = async () => {
      const r = await api(`/clinical-form-summary?usage=ENCOUNTER&scope=ENCOUNTER&encounterId=${er.en}`);
      return (r.body as { sets?: { name?: string; set?: { name?: string } }[] }).sets ?? [];
    };
    if (want(6)) {
      const before = await summaryOf();
      note(`${tcId(6)} ชุดสรุปของ ${er.en} ก่อนผูก`, before.length ? JSON.stringify(before).slice(0, 200) : 'ไม่มี (sets: [])');
      await startClip(page, `${tcId(6)}-setup`);
      if (!before.length) {
        await checkStep(page, `${TC(6)} ขั้น 1 (เตรียม) ตั้งค่าชุดสรุป ${SET_NAME} usage ENCOUNTER ให้ ${ER_CLINIC}`, async () => {
          await page.goto(`/cortex/setting/admin/forms/summary-sets/${SET_ID}/edit`);
          const tab = page.getByRole('tab', { name: 'การกำหนดใช้งาน' });
          await expect(tab).toBeVisible({ timeout: 90_000 });
          await page.waitForTimeout(3_000);
          await tab.click();
          const add = page.getByRole('button', { name: /เพิ่มการกำหนดใช้งาน/ });
          await expect(add).toBeVisible();
          const n = await page.getByRole('combobox', { name: 'หน่วยงานที่ใช้งาน' }).count();
          await add.click();
          const target = page.getByRole('combobox', { name: 'หน่วยงานที่ใช้งาน' }).nth(n);
          await expect(target).toBeAttached();
          await target.click({ force: true });
          await page.keyboard.type('ฉุกเฉิน');
          const option = page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option').filter({ hasText: ER_CLINIC }).first();
          await expect(option).toBeVisible({ timeout: 15_000 });
          await option.click();
          const rowBox = target.locator('xpath=ancestor::div[contains(@class,"ant-select")][1]');
          await expect(rowBox).toContainText(ER_CLINIC);
          // API บังคับ 1 ชุดเริ่มต้นต่อหน่วยงาน (400 "summary usage requires one default") → ติ๊ก ชุดเริ่มต้น ของแถวใหม่
          const isDefault = page.getByRole('checkbox', { name: 'ชุดเริ่มต้น' }).nth(n);
          await isDefault.check({ force: true });
          await expect(isDefault).toBeChecked();
          const saveBtn = page.getByRole('button', { name: 'บันทึก', exact: true }).first();
          await markEvidence(filled(rowBox, `ENCOUNTER · ${ER_CLINIC}`), filled(isDefault, "ชุดเริ่มต้น"), clicked(saveBtn));
          await snapEvidence(page, 'ก่อนกด — บันทึกชุดสรุป');
          await clearEvidenceMarks(page);
          const put = page.waitForResponse((r) => /clinical-form-summary-sets/.test(r.url()) && ['PUT', 'PATCH', 'POST'].includes(r.request().method()), { timeout: 60_000 });
          await saveBtn.click();
          const res = await put;
          await test.info().attach('บันทึกชุดสรุป', { body: `${res.request().method()} ${res.url()} → ${res.status()}\n${await res.text().catch(() => '')}`.slice(0, 4000), contentType: 'text/plain' });
          expect(res.status(), 'บันทึกชุดสรุปต้องสำเร็จ').toBeLessThan(300);
          await page.waitForTimeout(3_000);
          await markEvidence(expected(rowBox, `ผูก ${ER_CLINIC} แล้ว`));
        });
      }
      const after = await summaryOf();
      note(`${tcId(6)} ชุดสรุปของ ${er.en} หลังผูก`, JSON.stringify(after).slice(0, 300));
    }
    if (stopAfter('bind')) return;

    // ─── TC-006 ER (มีชุดสรุปแล้ว): Patient Card > EMR → ยังไม่มีแท็บ
    if (want(6)) {
      await gotoErDashboard(page);
      await restartVideo(page);
      await startClip(page, tcId(6));
      let ws: Locator | undefined;
      await soft(`${TC(6)} ขั้น 2-4 เมนูห้องฉุกเฉิน > Patient Card ของผู้ป่วย ER A > กด EMR`, async () => {
        await clickPatientCard(page, er.hn);
        await page.waitForTimeout(5_000);
        ws = await openEmrFromCareMenu(page);
      });
      if (ws) {
        await soft(`${TC(6)} ขั้น 5 ดูแท็บทั้งหมดใน EMR — ยังไม่มีแท็บ ${SUMMARY_TAB} แม้มีชุดสรุปตั้งค่าแล้ว`, async () => {
          const sets = await summaryOf();
          const r = await readTabs(ws!);
          const extra = await overflowItems(page, ws!);
          const all = [...r.tabs.map((t) => t.text), ...extra];
          const names = sets.map((x) => x.name ?? x.set?.name ?? '?').join(', ');
          const rows: CompareRow[] = [
            { label: `ชุดสรุปของ Encounter ${er.en} (API)`, values: ['มีชุดสรุป', sets.length ? `มี (${names})` : 'ไม่มี'], same: sets.length > 0 },
            { label: 'แท็บทั้งหมดใน EMR', values: ['-', tabList(r) + (extra.length ? ` · ⋯ ${extra.join(', ')}` : '')], same: true, result: 'ข้อมูล' },
            { label: `แท็บ "${SUMMARY_TAB}"`, values: ['ไม่มี', all.includes(SUMMARY_TAB) ? 'มี' : 'ไม่มี'], same: !all.includes(SUMMARY_TAB) },
            { label: 'แท็บล้นเข้าเมนู ⋯', values: ['-', r.more ? `มี (${extra.join(', ')})` : 'ไม่มี (ไม่มีปุ่ม ⋯)'], same: true, result: 'ข้อมูล' },
          ];
          note(`${tcId(6)} ผล`, rows.map((x) => `${x.label}: ${x.values[1]}`).join(' | '));
          await showCompareTable(page, 'EMR จาก ER (ห้องตรวจแผนกฉุกเฉินมีชุดสรุปแล้ว)', ['Expected', 'จริง'], rows, { side: 'bottom' });
          await markEvidence(expected(tabListBox(ws!), `ไม่มี ${SUMMARY_TAB}`));
          await holdForClip(page, 3_000);
          expect(rows.filter((x) => !x.same).map((x) => x.label)).toEqual([]);
        });
        await hideCompareTable(page);
      }
    }

    // ─── เตรียม 4: Admit + ลงเตียง SBHAUTO (R97) → ผู้ป่วย IPD C
    if (want(4)) {
      if (!s.an) {
        await startClip(page, 'prep-ipd');
        await checkStep(page, 'เตรียมข้อมูล: Admit Order → สร้าง AN (= ผู้ป่วย IPD C)', async () => {
          await gotoVisit(page, er);
          const { an, ward } = await admitCreateAn(page, er, auth, note, 'ทดสอบ SBH-3933');
          s.an = an;
          s.ward = ward;
          save(s);
        });
      }
      if (!s.bed) {
        // ลงเตียงทันทีหลังสร้าง AN ถูกปฏิเสธได้ (SBH-2947) → แยกขั้น ทำต่อกับ AN เดิมได้
        await startClip(page, 'prep-bed');
        await checkStep(page, `เตรียมข้อมูล: ลงเตียง SBHAUTO ให้ AN ${s.an} (${s.ward})`, async () => {
          s.bed = await putToBed(page, er, s.ward!, note);
          save(s);
        });
      }
      note('IPD', `AN ${s.an} · ${s.ward} · ${s.bed ?? '-'}`);

      // ─── TC-004 IPD: ผู้ป่วยใน > หอผู้ป่วย > เลือกผู้ป่วย > EMR
      await page.goto('/cortex/ipd/select-ward');
      await startClip(page, tcId(4));
      let ws: Locator | undefined;
      await soft(`${TC(4)} ขั้น 1-3 ผู้ป่วยใน > ${s.ward} > เลือกผู้ป่วย AN ${s.an} > กด EMR`, async () => {
        await main.locator('.ant-select').first().click();
        const opts = page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option');
        await expect(opts.first()).toBeVisible({ timeout: 30_000 });
        await opts.filter({ hasText: s.ward! }).first().click();
        await markEvidence(filled(main.locator('.ant-select').first(), s.ward!), clicked(main.getByRole('button', { name: 'ส่ง' })));
        await snapEvidence(page, 'ก่อนกด — เลือกหอผู้ป่วย');
        await clearEvidenceMarks(page);
        await main.getByRole('button', { name: 'ส่ง' }).click();
        await page.waitForURL(/ipd\/bed-list/, { timeout: 60_000 });
        // dev-x 12 พ.ย. 2026 ~13:05 เป็นต้นไป: หน้ารายการเตียงค้างวงหมุน (API ตอบ 200 ไม่มีคำขอค้าง) → รอ 90 วิ ถ้ายังค้างเปิดหน้าผู้ป่วยบริบท IPD ตรง
        const spinning = page.locator('.ant-spin-spinning');
        const ready = await expect.poll(async () => (await spinning.count()) === 0 && (await main.locator('tr').count()) > 1, { timeout: 90_000, intervals: [2_000] }).toBe(true).then(() => true, () => false);
        if (ready) {
          // ตัวกรองแพทย์เจ้าของไข้ค้าง → ล้างตัวกรอง + แท็บ เตียงทั้งหมด
          await main.getByRole('button', { name: /ล้างตัวกรอง/ }).click().catch(() => undefined);
          // SBH Prod: ตัวกรองแพทย์ตั้งเป็นแพทย์ของบัญชี login — ล้างด้วย × ของช่อง (screens/ipd-bed.md SBH-2079 E)
          const phys = main.locator('[class*="_physician-select_"]').first();
          if (await phys.isVisible().catch(() => false)) {
            await phys.hover().catch(() => undefined);
            await phys.locator('.ant-select-clear').click({ timeout: 3_000 }).catch(() => undefined);
          }
          await main.getByText('เตียงทั้งหมด', { exact: true }).first().click().catch(() => undefined);
          await page.waitForTimeout(3_000);
        }
        const row = main.locator('tr').filter({ hasText: `HN ${s.hn}` }).first();
        if (ready && (await row.isVisible().catch(() => false))) {
          const name = row.getByText(/AUTO/).first();
          await name.scrollIntoViewIfNeeded();
          await markEvidence(clicked(name, 'ผู้ป่วย IPD C'));
          await snapEvidence(page, 'ก่อนกด — ผู้ป่วย IPD');
          await clearEvidenceMarks(page);
          await name.click();
        } else {
          await snapEvidence(page, 'รายการเตียง — ค้างโหลด / ไม่เห็นผู้ป่วย');
          note(`${tcId(4)} ทางเข้า`, ready ? `รายการเตียงไม่เห็น HN ${s.hn} (ตัวกรองแพทย์ค้าง)` : 'รายการเตียงค้างวงหมุนเกิน 90 วิ' + ` → เปิดหน้าผู้ป่วยบริบท IPD ตรง (fromApp=ipd&an=${s.an})`);
          await page.goto(`/cortex/next/patients/${s.hn}?an=${s.an}&fromApp=ipd`);
        }
        await expect(main.getByText(`HN ${s.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
        await page.waitForTimeout(5_000);
        note(`${tcId(4)} URL`, page.url().replace(/^https?:\/\/[^/]+/, ''));
        ws = await openEmrFromCareMenu(page);
      });
      if (ws) {
        await soft(`${TC(4)} ขั้น 4 ดูแท็บใน EMR ของ IPD — มีแท็บ ${SUMMARY_TAB} และกดเปิดได้`, async () => {
          const rows = await expectSummaryTabOpens(page, ws!, 'EMR จาก IPD');
          note(`${tcId(4)} แท็บ`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' | '));
        });
        await hideCompareTable(page);
      }
      await holdForClip(page, 1_500);
    }

    // ─── ท้ายเทส: คืนเตียง SBHAUTO
    await startClip(page, 'after');
    if (s.an && s.ward && !process.env.SBH3933_KEEP) {
      await checkStep(page, `เก็บกวาด: Discharge AN ${s.an} คืนเตียง ${s.bed ?? ''}`, async () => {
        await ipdDischarge(page, s.hn!, s.ward!);
        s.discharged = true;
        save(s);
      }).catch((e: unknown) => note('เก็บกวาด', `Discharge ไม่สำเร็จ: ${String(e).slice(0, 200)}`));
    }
    finish();
  });

  // ─── ท้ายงานบน SBH Prod (R203): Discharge คืนเตียง (ถ้ายัง) + ปิด Visit OPD / ER ที่การเงิน (ค้างใบแจ้งหนี้ → ชำระเงินสดแล้วปิดอีกครั้ง)
  test('ท้ายงาน: คืนเตียง + ปิด Visit ของผู้ป่วยที่เทสสร้าง (SBH Prod)', { tag: ['@SBH-3933-CLOSE'] }, async ({ page }) => {
    test.skip(!PROD, 'dev-x ทิ้ง Visit ไว้ได้ (R11)');
    test.setTimeout(1_200_000);
    const s = readState();
    expect(s.hn, `ไม่มีผู้ป่วยใน ${STATE_FILE}`).toBeTruthy();
    if (s.an && s.bed && !s.discharged) {
      const d = await ipdDischarge(page, s.hn!, s.ward ?? '');
      s.discharged = true;
      save(s);
      test.info().annotations.push({ type: 'คืนเตียง', description: `HN ${s.hn} · AN ${s.an} · ${s.bed}: ${d}` });
    }
    const failed: string[] = [];
    for (const [label, vn] of [['OPD', s.opdVn], ['ER', s.erVn]] as const) {
      if (!vn) continue;
      const closeOnce = () => closeVisitAtCashier(page, s.hn!, vn);
      const result = await closeOnce()
        .catch(async (e: Error) => {
          if (!/Uninvoiced/.test(e.message)) throw e;
          await gotoCashierAccount(page, s.hn!, vn);
          await payAllInCash(page);
          return closeOnce();
        })
        .then(
          (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
          (e: Error) => { failed.push(label); return `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`; },
        );
      console.log(`    ${label} HN ${s.hn} · ${vn}: ${result}`);
      test.info().annotations.push({ type: 'ปิด Visit', description: `${label} HN ${s.hn} · ${vn}: ${result}` });
    }
    expect(failed, 'ปิด Visit ไม่สำเร็จ').toEqual([]);
  });
});
