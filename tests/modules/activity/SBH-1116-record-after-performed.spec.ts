import type { Locator, Page } from '@playwright/test';
import { alerted, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { activityTaskButton } from '../../../helpers/functions/opd-activity';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { addProcedure, openCpoe, signOrders } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { checkInActivity, gotoActivityRoom } from '../../../mock-data/station-act';
import { addCoverageFirst, scheduleWalkInRequest } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-1116 [EMR][Activity] บันทึกการทำหัตถการไม่ได้ (ErrActivityTaskNotInProgress) — ไม่มี Sub-Issue / TC
// Comment ของ dev (Pum): ยังไม่ perform ที่ Activity Task List = บันทึกได้ · perform แล้ว = บันทึกไม่ได้
// ทางเดิม (ปุ่มบันทึกในเมนูหัตถการของ EMR) ไม่มีแล้วตั้งแต่ SBH-2793 → Retest ตามทางใหม่ (Modal ใน App หัตถการ) 4 ข้อที่ผู้ใช้เลือก 21 ธ.ค. 2026:
//   ข้อ 1 บันทึก Modal ตอน Task "กำลังดำเนินการ" (กรณีที่ 1 ของ dev)
//   ข้อ 2 กด "ทำแล้ว" ทั้งที่ยังบันทึกไม่ครบทุกรายการ → ต้องแจ้ง "กรุณาบันทึกหัตถการให้ครบทุกรายการก่อนกดทำแล้ว" และ Task ไม่ย้าย (พฤติกรรมใหม่ใน locale)
//   ข้อ 3 กด "ทำแล้ว" แล้วบันทึก / แก้ Modal ในแท็บทำแล้ว → สำเร็จ ไม่ขึ้น ErrActivityTaskNotInProgress (กรณีที่ 2 = ตัวบั๊ก)
//   ข้อ 4 ค่าที่บันทึกแสดงในเมนูหัตถการของ EMR (Left panel)
// SBH Dev · Super_User (user1 = ดร. วิชัย เอื้อเฟื้อ) · ผู้ป่วย AUTO ใหม่ 1 ราย ทิ้ง Visit (ผู้ใช้สั่ง)
//   Walk-in คลินิกอายุรกรรมโรคทั่วไป สิทธิ UC · ทำแผล ACT0004950 + ขูดรักษาแผล ACT0004776 ส่งไป L020 ห้องทำแผล (mock) → Task WOUND เดียว 2 รายการ
// ทำต่อกับรายเดิม: SBH1116_P=<HN>,<VN>,<EN> (ข้ามการสร้างผู้ป่วย + สั่ง Order)
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/activity/SBH-1116-record-after-performed.spec.ts --headed --project=chrome --output=<นอก OneDrive>

type Patient = { hn: string; vn: string; en: string };
const ROOM = 'ห้องทำแผล (mock)';
const CAT = 'WOUND';
const ITEM_A = { code: 'ACT0004950', name: 'การทำแผลแห้ง / แผลเย็บ' };
const ITEM_B = { code: 'ACT0004776', name: 'ขูดรักษาแผล' };
const CLINIC = { search: 'อายุรกรรมโรคทั่วไป', option: 'คลินิกอายุรกรรมโรคทั่วไป', code: '00101 - คลินิกอายุรกรรมโรคทั่วไป' };
const PERF = { q: 'วิชัย', re: /วิชัย.*เอื้อเฟื้อ/, label: 'ดร. วิชัย เอื้อเฟื้อ' };
const NOT_IN_PROGRESS = /ErrActivityTaskNotInProgress|NotInProgress/i;
const RECORD_REQUIRED = 'กรุณาบันทึกหัตถการให้ครบทุกรายการก่อนกดทำแล้ว';
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

type Values = { hh: string; mm: string; note: string };
const V1: Values = { hh: '07', mm: '10', note: 'SBH-1116 ทำแผล ก่อนทำแล้ว' };
const V2: Values = { hh: '07', mm: '20', note: 'SBH-1116 ขูดแผล ก่อนทำแล้ว' };
const V3: Values = { hh: '07', mm: '40', note: 'SBH-1116 ทำแผล แก้หลังทำแล้ว' };

function today() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const y = d.getFullYear() + 543;
  return { text: `${dd}/${mm}/${y}`, title: `${y}-${mm}-${dd}` };
}
const show = (v: Values) => `${today().text} ${v.hh}:${v.mm} · ${PERF.label} · "${v.note}"`;

// ───────── ผู้ป่วย / CPOE (แบบ SBH-2793) ─────────

async function createPatient(page: Page): Promise<Patient & { name: string }> {
  const patient = newTestPatient('Act1116');
  await gotoReception(page);
  await restartVideo(page);
  await fillNewPatientForm(page, patient);
  const hn = await saveNewPatient(page);
  if (await expectPatientInfo(page)) await openNewVisitPanel(page);
  const main = page.getByRole('main');
  const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
  await clinicBox.fill(CLINIC.search);
  await options(page).filter({ hasText: CLINIC.option }).first().click();
  const wrow = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: CLINIC.option }).first();
  await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${CLINIC.option}`).toBeVisible({ timeout: 30_000 });
  await addCoverageFirst(page, 'H03 - สิทธิ UC');
  await markEvidence(expected(wrow));
  await snapEvidence(page, 'ก่อนกด — สร้าง Visit');
  const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
  const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
  const v = body.data?.createVisit;
  const vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
  const en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
  if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  await scheduleWalkInRequest(page, hn);
  return { hn, vn, en, name: `${patient.firstName} ${patient.familyName}` };
}

async function gotoEmr(page: Page, p: Patient) {
  await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`);
  await expect(page.getByRole('main').getByText(`VN ${p.vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
}
async function focusCpoe(page: Page) {
  const cpoeTab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first();
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  if (await cpoeTab.count()) {
    await cpoeTab.click();
    if (!(await search.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false))) await openCpoe(page);
  } else await openCpoe(page);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(1_500);
}

// ───────── Left panel (เมนูหัตถการ) ─────────

const PANEL_COLS = ['เวลาที่สั่ง', 'หัตถการ', 'Priority', 'สถานะชำระเงิน', 'แพทย์ผู้สั่ง', 'หมายเหตุ', 'ผู้ทำหัตถการ', 'วันที่/เวลาทำหัตถการ', 'Note', 'สถานะบันทึก'];
const procPanel = (page: Page) => page.locator('.dv-view').filter({ hasText: 'สถานะบันทึก' }).first();
async function openLeftPanel(page: Page, p: Patient): Promise<Locator> {
  await gotoEmr(page, p);
  const menu = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' }).locator('[data-menu-id$="-activityTask"]').first();
  await markEvidence(clicked(menu));
  await menu.click({ force: true });
  const panel = procPanel(page);
  await expect(panel).toBeVisible({ timeout: 60_000 });
  // เมนูซ้ายกางค้างบังแผง (SBH-2793) → คลิกที่ว่างบนแถบแท็บจนชื่อเมนูหาย
  const navLabel = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' }).getByText('ประวัติการแพ้').first();
  for (let i = 0; i < 4; i++) {
    await page.mouse.move(1_300, 950);
    await page.waitForTimeout(1_000);
    if (!(await navLabel.isVisible().catch(() => false))) break;
    await page.mouse.click(620, 168);
  }
  await page.waitForTimeout(1_500);
  return panel;
}
const panelRow = (panel: Locator, name: string) => panel.locator('[class*="_data-row_"]').filter({ hasText: name }).first();
async function panelCells(row: Locator) {
  const cells = row.locator(':scope > *');
  const n = await cells.count();
  const out: Record<string, { cell: Locator; text: string }> = {};
  for (let i = 0; i < Math.min(n, PANEL_COLS.length); i++) out[PANEL_COLS[i]] = { cell: cells.nth(i), text: squash(await cells.nth(i).innerText()) };
  return out;
}
async function panelNote(page: Page, row: Locator): Promise<{ text: string; tip: Locator }> {
  const icon = row.locator('[aria-label="Treatment Note"]').first();
  const tip = page.locator('.ant-tooltip:visible').last();
  if (!(await icon.count())) return { text: '', tip };
  await icon.hover();
  await expect(tip).toBeVisible({ timeout: 10_000 });
  return { text: squash(await tip.innerText()), tip };
}

// ───────── App หัตถการ ─────────

async function clearClinicFilter(page: Page) {
  const wrap = page.getByRole('main').locator('.ant-select').filter({ has: page.getByRole('combobox', { name: 'คลินิกที่สั่ง' }) }).first();
  if (!(await wrap.count())) return;
  if (!(await wrap.locator('.ant-select-content-value').count())) return;
  await wrap.hover();
  await wrap.locator('.ant-select-clear').click({ force: true });
  await page.waitForTimeout(2_500);
}
async function room(page: Page) {
  await gotoActivityRoom(page, ROOM);
  await clearClinicFilter(page);
}
async function openTab(page: Page, tab: string) {
  const t = page.getByRole('main').getByRole('tab', { name: new RegExp(`^${tab}`) });
  await t.click();
  await page.waitForTimeout(2_500);
  return t;
}
const taskRow = (page: Page, hn: string) => page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: hn }).filter({ hasText: CAT }).first();
async function findTask(page: Page, hn: string, tab: string, timeout = 60_000): Promise<Locator> {
  const row = taskRow(page, hn);
  const deadline = Date.now() + timeout;
  for (;;) {
    await openTab(page, tab);
    if (await row.isVisible().catch(() => false)) return row;
    if (Date.now() > deadline) throw new Error(`ไม่พบ Task ${CAT} ของ HN ${hn} ในแท็บ ${tab}`);
    await page.reload();
    await expect(page.getByRole('main').getByRole('tab').first()).toBeVisible({ timeout: 60_000 });
    await clearClinicFilter(page);
  }
}
async function expand(row: Locator): Promise<Locator> {
  const sub = row.locator('xpath=following-sibling::tr[1]');
  if (!(await sub.evaluate((e) => e.classList.contains('ant-table-expanded-row')).catch(() => false))) {
    await row.locator('.ant-table-row-expand-icon').first().click();
  }
  await expect(sub).toHaveClass(/ant-table-expanded-row/, { timeout: 15_000 });
  await row.page().waitForTimeout(1_000);
  return sub;
}
const itemRow = (sub: Locator, name: string) => sub.locator('tbody tr').filter({ hasText: name }).last();
const modal = (page: Page) => page.locator('.ant-popover:visible').filter({ hasText: 'บันทึกการทำหัตถการ' }).last();

async function openModal(page: Page, item: Locator): Promise<Locator> {
  const btn = item.getByRole('button', { name: /บันทึกหัตถการ|บันทึกแล้ว/ }).first();
  await markEvidence(clicked(btn));
  await btn.click();
  const dlg = modal(page);
  await expect(dlg).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(800);
  return dlg;
}
async function readModal(dlg: Locator) {
  const perf = dlg.locator('.ant-select-content-value, .ant-select-selection-item').first();
  return {
    date: await dlg.locator('#performedDate').inputValue(),
    time: await dlg.locator('#performedTime').inputValue(),
    perf: (await perf.count()) ? squash(await perf.innerText()) : '',
    note: await dlg.locator('#treatmentNote').inputValue(),
  };
}
async function fillModal(page: Page, dlg: Locator, v: Values) {
  await dlg.locator('#performedDate').click();
  await page.locator('.ant-picker-dropdown:visible').last().locator(`td[title="${today().title}"]`).click();
  await expect(dlg.locator('#performedDate')).toHaveValue(today().text);
  await dlg.locator('#performedTime').click();
  const tp = page.locator('.ant-picker-dropdown:visible').last();
  await tp.locator('.ant-picker-time-panel-column').nth(0).locator('li').filter({ hasText: new RegExp(`^${v.hh}$`) }).click();
  await tp.locator('.ant-picker-time-panel-column').nth(1).locator('li').filter({ hasText: new RegExp(`^${v.mm}$`) }).click();
  const ok = tp.getByRole('button', { name: 'ตกลง' });
  if (await ok.isVisible().catch(() => false)) await ok.click();
  await expect(dlg.locator('#performedTime')).toHaveValue(`${v.hh}:${v.mm}`);
  if (!PERF.re.test((await readModal(dlg)).perf)) {
    const wrap = dlg.getByRole('combobox').locator('xpath=ancestor::div[contains(@class,"ant-select ")][1]');
    await wrap.click();
    await page.keyboard.type(PERF.q, { delay: 50 });
    const opt = options(page).filter({ hasText: PERF.re }).first();
    await expect(opt, `ช่องผู้ทำหัตถการ ค้น "${PERF.q}" ต้องมี ${PERF.label}`).toBeVisible({ timeout: 20_000 });
    await opt.click();
  }
  await dlg.locator('#treatmentNote').fill(v.note);
  await page.waitForTimeout(500);
}

/** กดบันทึกของ Modal → คืนผลของ RecordActivityProcedure + แจ้งเตือนที่ขึ้น (ไม่ assert ในนี้ — ข้อ 3 ต้องแสดงตารางเทียบก่อน) */
async function saveModal(page: Page, dlg: Locator, label: string) {
  const save = dlg.getByRole('button', { name: 'บันทึก', exact: true });
  await markEvidence(filled(dlg.locator('#performedDate')), filled(dlg.locator('#performedTime')), filled(dlg.getByRole('combobox')), filled(dlg.locator('#treatmentNote')), clicked(save));
  await snapEvidence(page, `ก่อนกด — บันทึก ${label}`);
  const res = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /RecordActivityProcedure/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await save.click();
  const r = await res;
  const text = await r.text().catch(() => '');
  let errors = '';
  try {
    const j = JSON.parse(text) as { errors?: { message: string; extensions?: unknown }[] };
    errors = (j.errors ?? []).map((e) => `${e.message} ${JSON.stringify(e.extensions ?? '')}`).join(' · ');
  } catch {
    errors = r.status() === 200 ? '' : text.slice(0, 200);
  }
  const notice = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).last();
  let noticeText = '';
  if (await notice.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) {
    await notice.hover().catch(() => undefined);
    noticeText = squash(await notice.innerText().catch(() => ''));
    await markEvidence(alerted(notice));
    await snapEvidence(page, `หลังกด — บันทึก ${label}`);
  }
  await expect(dlg).toBeHidden({ timeout: 15_000 }).catch(() => undefined);
  await page.waitForTimeout(2_000);
  return { status: r.status(), errors, noticeText, ok: r.status() === 200 && !errors };
}
async function checkModalValues(page: Page, item: Locator, v: Values, title: string) {
  const dlg = await openModal(page, item);
  const got = await readModal(dlg);
  const rows: CompareRow[] = [
    { label: 'วันที่ทำหัตถการ', values: [got.date, today().text], same: got.date === today().text },
    { label: 'เวลาทำหัตถการ', values: [got.time, `${v.hh}:${v.mm}`], same: got.time === `${v.hh}:${v.mm}` },
    { label: 'ผู้ทำหัตถการ', values: [got.perf || '(ว่าง)', PERF.label], same: PERF.re.test(got.perf) },
    { label: 'Treatment note', values: [got.note, v.note], same: got.note === v.note },
  ];
  await showCompareTable(page, title, ['Modal', 'Expected'], rows, { side: 'left' });
  await markEvidence(expected(dlg.locator('#performedDate'), 'วันที่'), expected(dlg.locator('#performedTime'), 'เวลา'), expected(dlg.getByRole('combobox').locator('xpath=ancestor::div[contains(@class,"ant-select ")][1]'), 'ผู้ทำ'), expected(dlg.locator('#treatmentNote'), 'Note'));
  await holdForClip(page, 2_000);
  await snapEvidence(page, `${rows.every((r) => r.same) ? 'ผ่าน' : 'ไม่ผ่าน'} — ${title}`);
  await hideCompareTable(page);
  await dlg.getByRole('button', { name: 'ปิด' }).click().catch(() => page.keyboard.press('Escape'));
  for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
}

// ───────────────────────────────────────────────────────

test.describe('SBH-1116 บันทึกการทำหัตถการหลังกดทำแล้ว (Retest การ์ดบั๊ก)', () => {
  test('ผู้ป่วย 1 ราย: ข้อ 1 บันทึกตอนกำลังดำเนินการ · ข้อ 2 ทำแล้วก่อนบันทึกครบ · ข้อ 3 บันทึกหลังทำแล้ว · ข้อ 4 Left panel', { tag: ['@SBH-1116'] }, async ({ page }) => {
    test.setTimeout(2_400_000);
    const { note, soft, finish } = makeRunner(page);
    const main = page.getByRole('main');
    const [hn0, vn0, en0] = (process.env.SBH1116_P ?? '').split(',');
    let p: Patient | undefined = hn0 ? { hn: hn0, vn: vn0, en: en0 } : undefined;
    // SBH Dev 21 ธ.ค.: หน้า Order ตั้งต้นเป็น Compact (เลือกแล้วเข้าตะกร้าร่างทันที ไม่มีฟอร์ม "ส่งไป") → ใช้รูปแบบเดิม
    await useExistingOrderLayout(page);
    /** ผู้ป่วยเดิมที่ยังไม่ได้สั่ง Order (รอบแรกล้มที่ CPOE Compact) → SBH1116_ORDER=1 */
    const needOrder = !p || process.env.SBH1116_ORDER === '1';
    /** SBH1116_ONLY=2 → สั่งชุดใหม่ใน Visit เดิม แล้วเก็บหลักฐานเฉพาะข้อ 2 (ข้อ 1 ทำแค่ Check-in + บันทึกรายการแรก) */
    const ONLY2 = process.env.SBH1116_ONLY === '2';

    // ── เตรียม: ผู้ป่วย + สั่งหัตถการ 2 รายการ ส่งไปห้องทำแผล → Sign
    await startClip(page, 'เตรียม');
    if (p) note('ผู้ป่วย', `ผู้ป่วยเดิม HN ${p.hn} · ${p.vn} · EN ${p.en}`);
    else
      await soft('เตรียม: ผู้ป่วย AUTO ใหม่ · Walk-in คลินิกอายุรกรรมโรคทั่วไป สิทธิ UC', async () => {
        const c = await createPatient(page);
        p = c;
        note('ผู้ป่วย', `${c.name} · HN ${c.hn} · ${c.vn} · EN ${c.en} · ${CLINIC.code} · สิทธิ UC`);
        console.log(`    ทำต่อกับรายเดิม: SBH1116_P=${c.hn},${c.vn},${c.en}`);
      });
    if (!p) return finish();
    if (needOrder) {
      const P = p;
      const ok = await soft(`เตรียม: CPOE สั่ง ${ITEM_A.code} + ${ITEM_B.code} ส่งไป L020 แล้วส่งคำสั่ง`, async () => {
        await gotoEmr(page, P);
        await focusCpoe(page);
        // ห้ามลบแถว [ACT…] ใน CPOE เอง: รอบ 3 (21 ธ.ค.) ลบ Order ที่ส่งแล้วของรอบก่อน → Task ที่ทำแล้วถูกยกเลิก (#259) · ร่าง Compact ค้างให้ล้างมือ
        await addProcedure(page, ITEM_A.code, { location: /L020/ });
        await addProcedure(page, ITEM_B.code, { location: /L020/ });
        const s = await signOrders(page, 'ทดสอบ SBH-1116');
        expect(s.error ?? '', 'ส่งคำสั่งต้องไม่มี error').toBe('');
        expect(s.accepted, 'SignOPDOrders accepted').toBe(true);
      });
      if (!ok) return finish();
    }
    const P = p!;

    // ── ข้อ 1: Check-in → บันทึก Modal รายการ A ตอน "กำลังดำเนินการ"
    await startClip(page, 'ข้อ-1');
    let item: Locator | undefined;
    const ok1 = await soft(`ข้อ 1 ขั้น 1 ${ROOM} Check-in Task ${CAT}`, async () => {
      await room(page);
      const row = await findTask(page, P.hn, 'รอ Check-in');
      const r = await checkInActivity(page, row);
      expect(r.status, `Check-in: ${r.body}`).toBe(200);
      const inProg = await findTask(page, P.hn, 'กำลังดำเนินการ');
      item = itemRow(await expand(inProg), ITEM_A.name);
      await markEvidence(expected(main.getByRole('tab', { name: /^กำลังดำเนินการ/ }), 'Task กำลังดำเนินการ'), expected(item.getByRole('button', { name: /บันทึกหัตถการ/ })));
    });
    let r1 = { ok: false, status: 0, errors: '', noticeText: '' };
    if (ok1)
      await soft(`ข้อ 1 ขั้น 2 บันทึก Modal ${ITEM_A.name} (${show(V1)})`, async () => {
        const dlg = await openModal(page, item!);
        await fillModal(page, dlg, V1);
        r1 = await saveModal(page, dlg, ITEM_A.name);
        note('ข้อ 1 RecordActivityProcedure', `HTTP ${r1.status} · errors: ${r1.errors || '-'} · แจ้งเตือน: ${r1.noticeText || '-'}`);
        expect(r1.ok, `บันทึกไม่สำเร็จ: ${r1.errors}`).toBe(true);
      });
    if (r1.ok && !ONLY2)
      await soft(`ข้อ 1 ขั้น 3 เปิด Modal อีกครั้ง ค่าที่บันทึกถูกเก็บไว้`, async () => {
        const row = await findTask(page, P.hn, 'กำลังดำเนินการ');
        await checkModalValues(page, itemRow(await expand(row), ITEM_A.name), V1, 'ข้อ 1 Modal หลังบันทึก');
      });

    // ── ข้อ 2: กด "ทำแล้ว" ทั้งที่รายการ B ยังไม่บันทึก
    await startClip(page, 'ข้อ-2');
    await soft(`ข้อ 2 กด "ทำแล้ว" ขณะ ${ITEM_B.name} ยังไม่บันทึก → แจ้งให้บันทึกครบ · Task ไม่ย้าย`, async () => {
      const row = await findTask(page, P.hn, 'กำลังดำเนินการ');
      const sub = await expand(row);
      const b = itemRow(sub, ITEM_B.name);
      const btn = activityTaskButton(row, 'ทำแล้ว');
      await expect(btn, 'แถว Task ต้องมีปุ่มทำแล้ว').toBeVisible({ timeout: 15_000 });
      const disabled = await btn.isDisabled();
      const posts: string[] = [];
      const onReq = (rq: import('@playwright/test').Request) => {
        if (rq.method() === 'POST' && rq.url().endsWith('/activity-tasks/status')) posts.push(rq.postData() ?? '');
      };
      page.on('request', onReq);
      await markEvidence(expected(b.getByRole('button', { name: /บันทึกหัตถการ/ }).first(), 'ยังไม่บันทึก'), clicked(btn));
      await snapEvidence(page, 'ก่อนกด — ทำแล้ว (บันทึกไม่ครบ)');
      let msgText = '';
      let msg: Locator | undefined;
      if (disabled) {
        // ปุ่ม disabled → tooltip ขึ้นช้าหลัง hover (รอบ 2: isVisible ไม่รอ จับไม่ทัน ทั้งที่ภาพมี tooltip)
        await btn.hover({ force: true });
        const tip = page.locator('.ant-tooltip').filter({ hasText: RECORD_REQUIRED }).last();
        if (await tip.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) {
          msg = tip;
          msgText = squash(await tip.innerText());
        }
      } else {
        await btn.click();
        const cand = page.getByText(RECORD_REQUIRED).filter({ visible: true }).last();
        if (await cand.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) {
          msg = cand;
          await cand.hover().catch(() => undefined);
          msgText = squash(await cand.innerText());
        }
        const dlg = page.getByRole('dialog', { name: 'ทำแล้ว' });
        if (!msg && (await dlg.isVisible().catch(() => false))) {
          // หน้าต่างยืนยันขึ้นแปลว่าระบบไม่กัน — ไม่กดยืนยัน (เก็บไว้ทดสอบข้อ 3) · ปิดหน้าต่าง
          msgText = `หน้าต่างยืนยัน "ทำแล้ว" ขึ้น: ${squash(await dlg.innerText()).slice(0, 120)}`;
          await markEvidence(alerted(dlg));
          await snapEvidence(page, 'ข้อ 2 หน้าต่างยืนยันขึ้น');
          await dlg.getByRole('button', { name: /ยกเลิก|ปิด/ }).last().click().catch(() => page.keyboard.press('Escape'));
        }
      }
      await page.waitForTimeout(2_000);
      page.off('request', onReq);
      const still = await row.isVisible().catch(() => false);
      note('ข้อ 2 ปุ่มทำแล้ว', `${disabled ? 'กดไม่ได้ (disabled)' : 'กดได้'} · แจ้งเตือน: ${msgText || '-'} · ส่งคำสั่งเปลี่ยนสถานะ ${posts.length} ครั้ง · Task ยังอยู่แท็บกำลังดำเนินการ: ${still}`);
      const rows: CompareRow[] = [
        { label: 'ปุ่มทำแล้ว', values: [disabled ? 'กดไม่ได้ (disabled)' : 'กดได้', 'กันไม่ให้ทำแล้ว'], same: disabled || !!msgText },
        { label: 'แจ้งเตือน', values: [msgText || '(ไม่มี)', RECORD_REQUIRED], same: msgText.replace(/\s/g, '').includes(RECORD_REQUIRED.replace(/\s/g, '')) },
        { label: 'ส่งคำสั่งเปลี่ยนสถานะ', values: [`${posts.length} ครั้ง`, '0 ครั้ง'], same: posts.length === 0 },
        { label: 'Task ยังอยู่กำลังดำเนินการ', values: [still ? 'อยู่' : 'ไม่อยู่', 'อยู่'], same: still },
      ];
      await showCompareTable(page, 'ข้อ 2 กดทำแล้วก่อนบันทึกครบ', ['จริง', 'Expected'], rows, { side: 'bottom' });
      // ป้ายบนแถวไปทับบรรทัดล่างของ tooltip (รอบ 2) → กรอบแถวไม่มีป้าย + ป้ายที่แท็บกำลังดำเนินการ
      await markEvidence(...(msg ? [expected(msg, 'แจ้งให้บันทึกครบ')] : []), expected(main.getByRole('tab', { name: /^กำลังดำเนินการ/ }), 'Task ยังกำลังดำเนินการ'), row);
      await holdForClip(page, 2_000);
      await snapEvidence(page, `${rows.every((x) => x.same) ? 'ผ่าน' : 'ไม่ผ่าน'} — ข้อ 2 ผล`);
      for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} · ต้องเป็น ${r.values[1]}`).toBe(true);
    });
    await hideCompareTable(page).catch(() => undefined);
    if (ONLY2) {
      await startClip(page, 'จบ');
      return finish();
    }

    // ── ข้อ 3: บันทึกรายการ B → ทำแล้ว → บันทึก / แก้ Modal รายการ A ในแท็บทำแล้ว (ตัวบั๊ก)
    await startClip(page, 'ข้อ-3');
    const ok3 = await soft(`ข้อ 3 ขั้น 1 บันทึก Modal ${ITEM_B.name} (${show(V2)}) ให้ครบทุกรายการ`, async () => {
      const row = await findTask(page, P.hn, 'กำลังดำเนินการ');
      const dlg = await openModal(page, itemRow(await expand(row), ITEM_B.name));
      await fillModal(page, dlg, V2);
      const r = await saveModal(page, dlg, ITEM_B.name);
      note('ข้อ 3 บันทึกรายการ B', `HTTP ${r.status} · errors: ${r.errors || '-'} · แจ้งเตือน: ${r.noticeText || '-'}`);
      expect(r.ok, `บันทึกไม่สำเร็จ: ${r.errors}`).toBe(true);
    });
    const ok3b =
      ok3 &&
      (await soft(`ข้อ 3 ขั้น 2 กด "ทำแล้ว" → Task ย้ายไปแท็บทำแล้ว`, async () => {
        const row = await findTask(page, P.hn, 'กำลังดำเนินการ');
        const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/activity-tasks/status'), { timeout: 60_000 });
        const btn = activityTaskButton(row, 'ทำแล้ว');
        await markEvidence(clicked(btn));
        await snapEvidence(page, 'ก่อนกด — ทำแล้ว');
        await btn.click();
        const dialog = page.getByRole('dialog', { name: 'ทำแล้ว' });
        if (await dialog.isVisible({ timeout: 3_000 }).catch(() => false)) await dialog.getByRole('button', { name: /^(ยืนยัน|ตกลง|ทำแล้ว)$/ }).last().click();
        const r = await res;
        expect(r.status(), `ทำแล้ว: ${(await r.text().catch(() => '')).slice(0, 300)}`).toBe(200);
        const done = await findTask(page, P.hn, 'ทำแล้ว');
        await markEvidence(expected(main.getByRole('tab', { name: /^ทำแล้ว/ }), 'แท็บทำแล้ว'), expected(done, 'Task ทำแล้ว'));
      }));
    if (ok3b)
      await soft(`ข้อ 3 ขั้น 3 แท็บทำแล้ว แก้ Modal ${ITEM_A.name} (${show(V3)}) > บันทึก → สำเร็จ ไม่ขึ้น ErrActivityTaskNotInProgress`, async () => {
        const row = await findTask(page, P.hn, 'ทำแล้ว');
        const dlg = await openModal(page, itemRow(await expand(row), ITEM_A.name));
        await fillModal(page, dlg, V3);
        const r = await saveModal(page, dlg, `${ITEM_A.name} หลังทำแล้ว`);
        note('ข้อ 3 RecordActivityProcedure หลังทำแล้ว', `HTTP ${r.status} · errors: ${r.errors || '-'} · แจ้งเตือน: ${r.noticeText || '-'}`);
        const bug = NOT_IN_PROGRESS.test(`${r.errors} ${r.noticeText}`);
        const rows: CompareRow[] = [
          { label: 'คำสั่งบันทึก', values: [r.ok ? `HTTP ${r.status} ไม่มี error` : `HTTP ${r.status} · ${r.errors.slice(0, 80)}`, 'สำเร็จ'], same: r.ok },
          { label: 'แจ้งเตือน', values: [r.noticeText || '(ไม่มี)', 'ไม่ใช่ ErrActivityTaskNotInProgress'], same: !bug },
        ];
        await showCompareTable(page, 'ข้อ 3 บันทึกหลังทำแล้ว', ['จริง', 'Expected'], rows, { side: 'bottom' });
        const tab = main.getByRole('tab', { name: /^ทำแล้ว/ });
        await markEvidence(expected(tab, 'Task ทำแล้ว'));
        await holdForClip(page, 2_000);
        await snapEvidence(page, `${rows.every((x) => x.same) ? 'ผ่าน' : 'ไม่ผ่าน'} — ข้อ 3 ผลบันทึก`);
        await hideCompareTable(page);
        for (const x of rows) expect(x.same, `${x.label}: ได้ ${x.values[0]} · ต้องเป็น ${x.values[1]}`).toBe(true);
        const again = await findTask(page, P.hn, 'ทำแล้ว', 20_000);
        await checkModalValues(page, itemRow(await expand(again), ITEM_A.name), V3, 'ข้อ 3 Modal หลังแก้ (แท็บทำแล้ว)');
      });

    // ── ข้อ 4: เมนูหัตถการใน EMR แสดงค่าที่บันทึก
    await startClip(page, 'ข้อ-4');
    await soft('ข้อ 4 เมนูหัตถการใน EMR (Left panel) แสดงค่าที่บันทึกของทั้ง 2 รายการ', async () => {
      const panel = await openLeftPanel(page, P);
      const rows: CompareRow[] = [];
      const marks = [];
      for (const [it, v] of [[ITEM_A, V3], [ITEM_B, V2]] as const) {
        const row = panelRow(panel, it.name);
        await expect(row, `Left panel ต้องมีแถว ${it.name}`).toBeVisible({ timeout: 30_000 });
        const c = await panelCells(row);
        const n = await panelNote(page, row);
        const when = `${today().text}, ${v.hh}:${v.mm}`;
        const who = c['ผู้ทำหัตถการ']?.text ?? '-';
        const at = c['วันที่/เวลาทำหัตถการ']?.text ?? '-';
        const st = c['สถานะบันทึก']?.text ?? '-';
        rows.push(
          { label: `${it.name}: ผู้ทำ`, values: [who, PERF.label], same: PERF.re.test(who) },
          { label: `${it.name}: วันเวลา`, values: [at, when], same: at.includes(when) },
          { label: `${it.name}: Note`, values: [n.text || '-', v.note], same: n.text.includes(v.note) },
          { label: `${it.name}: สถานะบันทึก`, values: [st, 'บันทึกแล้ว'], same: /บันทึกแล้ว/.test(st) },
        );
        await page.mouse.move(1_300, 950);
        marks.push(expected(c['วันที่/เวลาทำหัตถการ']?.cell ?? row, it === ITEM_A ? 'ค่าที่แก้หลังทำแล้ว' : undefined), expected(c['สถานะบันทึก']?.cell ?? row));
      }
      await showCompareTable(page, 'ข้อ 4 Left panel', ['Left panel', 'ค่าที่บันทึก'], rows, { side: 'bottom' });
      await markEvidence(...marks);
      await holdForClip(page, 2_000);
      for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} · ต้องเป็น ${r.values[1]}`).toBe(true);
    });
    await startClip(page, 'จบ');
    finish();
  });
});
