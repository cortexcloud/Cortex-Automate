import type { Locator, Page } from '@playwright/test';
import { actualMark, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, alerted, type CompareRow } from '../../../helpers/functions/evidence';
import { gotoCashierAccount, payAllInCash } from '../../../helpers/functions/cashier';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { amountDue, chargeItems, openCpoe, signOrders, addProcedure } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { checkInActivity, gotoActivityRoom, markActivityDone } from '../../../mock-data/station-act';
import { addCoverageFirst, scheduleWalkInRequest } from '../../../mock-data/uat-er';

// การ์ด SBH-2793 [Activity] บันทึกการทำหัตถการ (Modal ใน App หัตถการ → แสดงที่ Left panel) + ห้องหัตถการรวม + Filter คลินิก + ไม่บังคับ "ส่งไป"
// EXE SBH-4667 → HPY SBH-4668 · UHP SBH-4669 · EDG SBH-4670 · TC-001–025 = SBH-4671–4695 (ชุด Anirut SBH-4633 ห้ามแตะ)
// รันบน SBH Dev (8 ธ.ค. 2026 · index-Cixvdu5O) · บัญชี Super_User (user1 = ดร. วิชัย เอื้อเฟื้อ) ทำทั้งบทแพทย์ (CPOE / Left panel) และเจ้าหน้าที่หัตถการ (App หัตถการ)
// ผู้ป่วย AUTO ใหม่ 3 ราย (ผู้ใช้สั่ง "สร้างคนไข้ตามที่ต้องใช้งานได้เลย"):
//   A = คลินิกอายุรกรรมโรคทั่วไป (00101) สิทธิ UC · ทำแผล ACT0004950 → L020 ห้องทำแผล · พ่นยา ACT0004939 → L021 ห้องฉีดยาฯ · ฉีดยา IM ACT0004970 ไม่ระบุส่งไป
//   B = คลินิกอายุรกรรมทั่วไป (00103) สิทธิ UC · ทำแผล 2 รายการใน Task เดียว (ACT0004950 + ACT0004776 → L020)
//   C = คลินิกอายุรกรรมโรคทั่วไป สิทธิเงินสด (ยอดต้องชำระไม่เป็น 0) · ทำแผล + พ่นยา → ทำแล้ว → ลบ Order
// คลิปแยกต่อ TC (startClip · R61) · ขั้นไม่ผ่านเล่นต่อ (makeRunner.soft) จบเทสค่อย fail พร้อมรายการ
// ทำต่อกับรายเดิม: SBH2793_A / _B / _C=<HN>,<VN>,<EN>
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/activity/SBH-2793-procedure-record-modal.spec.ts --headed --project=chrome --grep <tag> --output=<นอก OneDrive>

type Patient = { hn: string; vn: string; en: string };
const ITEM = {
  wound: { code: 'ACT0004950', name: 'การทำแผลแห้ง / แผลเย็บ', cat: 'WOUND', to: /L020/, room: 'ห้องทำแผล (mock)' },
  neb: { code: 'ACT0004939', name: 'การพ่นยาขยายหลอดลม', cat: 'NURSING', to: /L021/, room: 'ห้องฉีดยาและให้สารน้ำ (mock)' },
  im: { code: 'ACT0004970', name: 'การฉีดยา IM', cat: 'PHARMACY' },
  curet: { code: 'ACT0004776', name: 'ขูดรักษาแผล', cat: 'WOUND', to: /L020/, room: 'ห้องทำแผล (mock)' },
} as const;
const ROOM_ALL = 'ห้องหัตถการรวม';
const CLINIC_X = { search: 'อายุรกรรมโรคทั่วไป', option: 'คลินิกอายุรกรรมโรคทั่วไป', code: '00101 - คลินิกอายุรกรรมโรคทั่วไป' };
const CLINIC_Y = { search: 'อายุรกรรมทั่วไป', option: '00103 - คลินิกอายุรกรรมทั่วไป', code: '00103 - คลินิกอายุรกรรมทั่วไป' };
/** ผู้ทำหัตถการ: user ที่ Log-in (user1) และ user อื่น */
const PERF = {
  self: { q: 'วิชัย', re: /วิชัย.*เอื้อเฟื้อ/, label: 'ดร. วิชัย เอื้อเฟื้อ (user ที่ Log-in)' },
  other: { q: 'อารี', re: /อารี สืบสมบัติ/, label: 'นาง อารี สืบสมบัติ (user อื่น)' },
} as const;
type Perf = keyof typeof PERF;
const TC = (n: number) => `TC-${String(n).padStart(3, '0')} (SBH-${4670 + n})`;
const tags = (...n: number[]) => ['@SBH-2793', ...n.map((x) => `@SBH-${4670 + x}`)];
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const shared: { a?: Patient } = {};
/** SBH2793_ONLY=11,19 → เทส B รันเฉพาะ TC ที่ระบุ (19 = 019 + 020) */
const ONLY = process.env.SBH2793_ONLY?.split(',').map(Number);
const want = (n: number) => !ONLY || ONLY.includes(n);

/** วันที่ พ.ศ.: ข้อความ dd/mm/yyyy และ title ของช่องปฏิทิน yyyy-mm-dd */
function beDay(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const y = d.getFullYear() + 543;
  return { text: `${dd}/${mm}/${y}`, title: `${y}-${mm}-${dd}` };
}
type ModalValues = { day: number; hh: string; mm: string; perf: Perf; note: string };
const show = (v: ModalValues) => `${beDay(v.day).text} ${v.hh}:${v.mm} · ${PERF[v.perf].label} · "${v.note}"`;

// ───────── ผู้ป่วย / CPOE ─────────

async function createPatient(page: Page, label: string, clinic: typeof CLINIC_X, cash: boolean): Promise<Patient & { name: string }> {
  const patient = newTestPatient(label);
  await gotoReception(page);
  await restartVideo(page);
  await fillNewPatientForm(page, patient);
  const hn = await saveNewPatient(page);
  if (await expectPatientInfo(page)) await openNewVisitPanel(page);
  const main = page.getByRole('main');
  const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
  await clinicBox.fill(clinic.search);
  await options(page).filter({ hasText: clinic.option }).first().click();
  const wrow = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: clinic.option }).first();
  await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${clinic.option}`).toBeVisible({ timeout: 30_000 });
  if (cash) {
    // SBH Dev: แผงใส่ "H02 - เงินสด เบิกได้" ให้เอง → H01 - เงินสด ลำดับ 1 แล้วนำ H02 ออก (แบบ SBH-1181)
    await addCoverageFirst(page, 'H01 - เงินสด');
    const h02 = main.getByRole('row').filter({ has: page.getByRole('button', { name: 'holder' }) }).filter({ hasText: 'H02 - เงินสด' }).first();
    if (await h02.isVisible().catch(() => false)) {
      await h02.getByRole('button').last().click();
      const ok = page.locator('.ant-popover:visible, .ant-popconfirm:visible, .ant-modal:visible').last().getByRole('button', { name: /ยืนยัน|ตกลง|ใช่/ });
      if (await ok.isVisible({ timeout: 3_000 }).catch(() => false)) await ok.click();
      await expect(h02).toBeHidden({ timeout: 10_000 });
    }
  } else await addCoverageFirst(page, 'H03 - สิทธิ UC');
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

const fromEnv = (key: string): Patient | undefined => {
  const [hn, vn, en] = (process.env[key] ?? '').split(',');
  return hn ? { hn, vn, en } : undefined;
};

/** EMR (preset opdV2) → แท็บ คำสั่งการรักษา (CPOE) */
async function openEmrCpoe(page: Page, p: Patient) {
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`);
  await expect(main.getByText(`VN ${p.vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  await focusCpoe(page);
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
const cpoeRow = (page: Page, code: string) => page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `[${code}]` }).first();

/** CPOE: ปุ่ม ยกเลิก ของแถวหัตถการ → "ยกเลิกรายการนี้?" → ยืนยัน → CancelActivityRequestById */
async function cancelOrder(page: Page, code: string) {
  const row = cpoeRow(page, code);
  await expect(row, `CPOE ต้องมีแถว ${code}`).toBeVisible({ timeout: 30_000 });
  const btn = row.getByRole('button', { name: 'ยกเลิก' });
  await markEvidence(expected(row), clicked(btn));
  await snapEvidence(page, `ก่อนกด — ยกเลิก ${code}`);
  await btn.click({ force: true });
  const conf = page.locator('.ant-popover:visible, .ant-popconfirm:visible').filter({ hasText: 'ยกเลิกรายการนี้?' }).last();
  await expect(conf).toBeVisible({ timeout: 10_000 });
  const ok = conf.getByRole('button', { name: 'ยืนยัน' });
  await markEvidence(alerted(conf), clicked(ok));
  await snapEvidence(page, `ยืนยันยกเลิก ${code}`);
  const res = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CancelActivityRequestById/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await ok.click();
  const body = (await (await res).json()) as { data?: { cancelActivityRequestById?: { accepted: boolean } }; errors?: { message: string }[] };
  expect(body.errors, `ลบ Order ${code} ไม่สำเร็จ: ${JSON.stringify(body.errors ?? '').slice(0, 300)}`).toBeFalsy();
  expect(body.data?.cancelActivityRequestById?.accepted, `ลบ Order ${code}: accepted`).toBe(true);
  await expect(cpoeRow(page, code), `ลบแล้วแถว ${code} ต้องหายจาก CPOE`).toBeHidden({ timeout: 30_000 });
}

/** ถ่ายภาพหลักฐานตอนตารางเทียบ + กรอบยังอยู่ (ภาพจบ step ถ่ายหลังปิด Modal / ซ่อนตาราง = กรอบลอยบนพื้นว่าง — ตรวจหลักฐาน 8 ธ.ค.) */
async function snapTable(page: Page, title: string, rows: CompareRow[]) {
  await holdForClip(page, 2_000);
  await snapEvidence(page, `${rows.every((r) => r.same) ? 'ผ่าน' : 'ไม่ผ่าน'} — ${title}`);
}

// ───────── Left panel (เมนูหัตถการ) ─────────

const PANEL_COLS = ['เวลาที่สั่ง', 'หัตถการ', 'Priority', 'สถานะชำระเงิน', 'แพทย์ผู้สั่ง', 'หมายเหตุ', 'ผู้ทำหัตถการ', 'วันที่/เวลาทำหัตถการ', 'Note', 'สถานะบันทึก'];
const procPanel = (page: Page) => page.locator('.dv-view').filter({ hasText: 'สถานะบันทึก' }).first();
/** เปิดเมนูหัตถการใน Left panel (reload = true เปิดหน้า EMR ใหม่ก่อน — แผงไม่รีเฟรชเอง) */
async function openLeftPanel(page: Page, p: Patient, reload = true): Promise<Locator> {
  if (reload) {
    await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`);
    await expect(page.getByRole('main').getByText(`VN ${p.vn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(3_000);
  }
  const menu = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' }).locator('[data-menu-id$="-activityTask"]').first();
  await markEvidence(clicked(menu));
  await menu.click({ force: true });
  const panel = procPanel(page);
  await expect(panel).toBeVisible({ timeout: 60_000 });
  // เมนูซ้ายกางเมื่อเมาส์ค้างบนเมนู → บังชื่อหัตถการ + กรอบยาวข้ามจอ (ตรวจหลักฐาน A-06 / 09 / 41) → ย้ายเมาส์ออกให้หุบ
  // ตอนเปิด EMR ครั้งแรกเมนูกางค้างแม้ย้ายเมาส์ออก (รันใหม่ A-06 / 09) → คลิกที่ว่างบนแถบแท็บของแผงซ้าย (R188) จนชื่อเมนูหาย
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
/** Note ของ Left panel เป็นไอคอน — ชี้แล้ว tooltip แสดงข้อความ */
async function panelNote(page: Page, row: Locator): Promise<{ text: string; tip: Locator }> {
  const icon = row.locator('[aria-label="Treatment Note"]').first();
  const tip = page.locator('.ant-tooltip:visible').last();
  if (!(await icon.count())) return { text: '', tip };
  await icon.hover();
  await expect(tip).toBeVisible({ timeout: 10_000 });
  return { text: squash(await tip.innerText()), tip };
}
/** เทียบแถวของ Left panel กับค่าที่บันทึก */
async function checkPanelRow(page: Page, panel: Locator, item: string, v: ModalValues, title: string, old?: ModalValues) {
  const row = panelRow(panel, item);
  await expect(row, `Left panel ต้องมีแถว ${item}`).toBeVisible({ timeout: 30_000 });
  const c = await panelCells(row);
  const note = await panelNote(page, row);
  const when = `${beDay(v.day).text}, ${v.hh}:${v.mm}`;
  const rows: CompareRow[] = [
    { label: 'ผู้ทำหัตถการ', values: [c['ผู้ทำหัตถการ']?.text ?? '-', PERF[v.perf].label], same: PERF[v.perf].re.test(c['ผู้ทำหัตถการ']?.text ?? '') },
    { label: 'วันที่/เวลาทำ', values: [c['วันที่/เวลาทำหัตถการ']?.text ?? '-', when], same: (c['วันที่/เวลาทำหัตถการ']?.text ?? '').includes(when) },
    { label: 'Note (ชี้ไอคอน)', values: [note.text || '-', v.note], same: note.text.includes(v.note) },
    { label: 'สถานะบันทึก', values: [c['สถานะบันทึก']?.text ?? '-', 'บันทึกแล้ว'], same: /บันทึกแล้ว/.test(c['สถานะบันทึก']?.text ?? '') },
  ];
  if (old) {
    const rowText = squash(await row.innerText());
    const oldWhen = `${beDay(old.day).text}, ${old.hh}:${old.mm}`;
    rows.push({ label: 'ไม่แสดงค่าเดิม', values: [rowText.includes(oldWhen) || note.text.includes(old.note) ? `ยังมี ${oldWhen} / "${old.note}"` : 'ไม่มีค่าเดิม', 'ไม่มีค่าเดิม'], same: !rowText.includes(oldWhen) && !note.text.includes(old.note) });
  }
  await showCompareTable(page, title, ['Left panel', 'ค่าที่บันทึก'], rows, { side: 'bottom' });
  await markEvidence(expected(c['ผู้ทำหัตถการ']?.cell ?? row, 'ผู้ทำหัตถการ'), expected(c['วันที่/เวลาทำหัตถการ']?.cell ?? row, 'วันเวลา'), ...(note.text ? [expected(note.tip, 'Note')] : []), expected(c['สถานะบันทึก']?.cell ?? row));
  await snapTable(page, title, rows);
  await hideCompareTable(page);
  for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
}

// ───────── App หัตถการ ─────────

async function room(page: Page, name: string) {
  await gotoActivityRoom(page, name);
  await clearClinicFilter(page);
}
/** ตัวกรอง "คลินิกที่สั่ง" ค้างข้ามห้อง / ข้ามการโหลดหน้า (สำรวจ 8 ธ.ค.) → ล้างก่อนใช้ทุกครั้ง */
async function clearClinicFilter(page: Page) {
  const wrap = page.getByRole('main').locator('.ant-select').filter({ has: page.getByRole('combobox', { name: 'คลินิกที่สั่ง' }) }).first();
  if (!(await wrap.count())) return;
  if (!(await wrap.locator('.ant-select-content-value').count())) return;
  await wrap.hover();
  await wrap.locator('.ant-select-clear').click({ force: true });
  await page.waitForTimeout(2_500);
}
async function openTab(page: Page, tab: string) {
  const t = page.getByRole('main').getByRole('tab', { name: new RegExp(`^${tab}`) });
  await t.click();
  await page.waitForTimeout(2_500);
  return t;
}
const taskRow = (page: Page, hn: string, cat: string) => page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: hn }).filter({ hasText: cat }).first();
/** แถว Task ในแท็บ (โหลดหน้าใหม่จนเจอ) */
async function findTask(page: Page, hn: string, cat: string, tab: string, timeout = 60_000): Promise<Locator> {
  const row = taskRow(page, hn, cat);
  const deadline = Date.now() + timeout;
  for (;;) {
    await openTab(page, tab);
    if (await row.isVisible().catch(() => false)) return row;
    if (Date.now() > deadline) throw new Error(`ไม่พบ Task ${cat} ของ HN ${hn} ในแท็บ ${tab}`);
    await page.reload();
    await expect(page.getByRole('main').getByRole('tab').first()).toBeVisible({ timeout: 60_000 });
    await clearClinicFilter(page);
  }
}
/** กางแถว Task → แถวรายการย่อย */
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
async function fillModal(page: Page, dlg: Locator, v: ModalValues, only?: (keyof ModalValues)[]) {
  const want = (k: keyof ModalValues) => !only || only.includes(k);
  if (want('day')) {
    await dlg.locator('#performedDate').click();
    const picker = page.locator('.ant-picker-dropdown:visible').last();
    await picker.locator(`td[title="${beDay(v.day).title}"]`).click();
    await expect(dlg.locator('#performedDate')).toHaveValue(beDay(v.day).text);
  }
  if (want('hh') || want('mm')) {
    await dlg.locator('#performedTime').click();
    const tp = page.locator('.ant-picker-dropdown:visible').last();
    await tp.locator('.ant-picker-time-panel-column').nth(0).locator('li').filter({ hasText: new RegExp(`^${v.hh}$`) }).click();
    await tp.locator('.ant-picker-time-panel-column').nth(1).locator('li').filter({ hasText: new RegExp(`^${v.mm}$`) }).click();
    const ok = tp.getByRole('button', { name: 'ตกลง' });
    if (await ok.isVisible().catch(() => false)) await ok.click();
    await expect(dlg.locator('#performedTime')).toHaveValue(`${v.hh}:${v.mm}`);
  }
  if (want('perf')) {
    const p = PERF[v.perf];
    // ช่องที่มีค่าแล้ว input ค้นหาซ่อนอยู่ (กดตรง input ไม่ได้ — TC-004 รอบแรก) → กดกรอบของ select แล้วพิมพ์
    const wrap = dlg.getByRole('combobox').locator('xpath=ancestor::div[contains(@class,"ant-select ")][1]');
    await wrap.click();
    await page.keyboard.type(p.q, { delay: 50 });
    const opt = options(page).filter({ hasText: p.re }).first();
    await expect(opt, `ช่องผู้ทำหัตถการ ค้น "${p.q}" ต้องมี ${p.label}`).toBeVisible({ timeout: 20_000 });
    await opt.click();
  }
  if (want('note')) await dlg.locator('#treatmentNote').fill(v.note);
  await page.waitForTimeout(500);
}
/** กดบันทึกของ Modal → RecordActivityProcedure ต้องไม่มี error */
async function saveModal(page: Page, dlg: Locator, label: string) {
  const save = dlg.getByRole('button', { name: 'บันทึก', exact: true });
  await markEvidence(filled(dlg.locator('#performedDate')), filled(dlg.locator('#performedTime')), filled(dlg.getByRole('combobox')), filled(dlg.locator('#treatmentNote')), clicked(save));
  await snapEvidence(page, `ก่อนกด — บันทึก Modal ${label}`);
  const res = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /RecordActivityProcedure/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await save.click();
  const r = await res;
  const body = (await r.json().catch(() => ({}))) as { errors?: { message: string }[] };
  expect(r.status(), `บันทึก Modal ${label}: HTTP`).toBe(200);
  expect(body.errors, `บันทึก Modal ${label}: ${JSON.stringify(body.errors ?? '').slice(0, 300)}`).toBeFalsy();
  const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /บันทึกแล้ว|สำเร็จ/ }).last();
  if (await toast.isVisible({ timeout: 5_000 }).catch(() => false)) {
    await markEvidence(alerted(toast));
    await snapEvidence(page, `หลังกด — บันทึก Modal ${label}`);
  }
  await expect(dlg).toBeHidden({ timeout: 15_000 }).catch(() => undefined);
  await page.waitForTimeout(2_000);
}
/** เปิด Modal ของรายการแล้วเทียบค่าทั้ง 4 field */
async function checkModalValues(page: Page, item: Locator, v: ModalValues | 'empty', title: string) {
  const dlg = await openModal(page, item);
  const got = await readModal(dlg);
  const rows: CompareRow[] =
    v === 'empty'
      ? [
          { label: 'วันที่ทำหัตถการ', values: [got.date || '(ว่าง)', '(ว่าง)'], same: !got.date },
          { label: 'เวลาทำหัตถการ', values: [got.time || '(ว่าง)', '(ว่าง)'], same: !got.time },
          { label: 'ผู้ทำหัตถการ', values: [got.perf || '(ว่าง)', '(ว่าง)'], same: !got.perf },
          { label: 'Treatment note', values: [got.note || '(ว่าง)', '(ว่าง)'], same: !got.note },
        ]
      : [
          { label: 'วันที่ทำหัตถการ', values: [got.date, beDay(v.day).text], same: got.date === beDay(v.day).text },
          { label: 'เวลาทำหัตถการ', values: [got.time, `${v.hh}:${v.mm}`], same: got.time === `${v.hh}:${v.mm}` },
          { label: 'ผู้ทำหัตถการ', values: [got.perf || '(ว่าง)', PERF[v.perf].label], same: PERF[v.perf].re.test(got.perf) },
          { label: 'Treatment note', values: [got.note, v.note], same: got.note === v.note },
        ];
  await showCompareTable(page, title, ['Modal', 'Expected'], rows, { side: 'left' });
  await expect(dlg).toBeVisible();
  await markEvidence(expected(dlg.locator('#performedDate'), 'วันที่'), expected(dlg.locator('#performedTime'), 'เวลา'), expected(dlg.getByRole('combobox').locator('xpath=ancestor::div[contains(@class,"ant-select ")][1]'), 'ผู้ทำ'), expected(dlg.locator('#treatmentNote'), 'Note'));
  await snapTable(page, title, rows);
  await hideCompareTable(page);
  await dlg.getByRole('button', { name: 'ปิด' }).click().catch(() => page.keyboard.press('Escape'));
  for (const r of rows) expect(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
}
/** แท็บที่ Task อยู่ + สถานะรายการ */
async function taskState(page: Page, hn: string, cat: string, item: string) {
  const row = await findTask(page, hn, cat, 'กำลังดำเนินการ', 20_000).catch(() => undefined);
  if (!row) return { tab: 'ไม่อยู่แท็บกำลังดำเนินการ', status: '-', row: undefined, item: undefined };
  const sub = await expand(row);
  const it = itemRow(sub, item);
  const status = squash(await it.innerText()).match(/รอ Check-in|กำลังดำเนินการ|ทำแล้ว|ยกเลิก|พักไว้/)?.[0] ?? '-';
  return { tab: 'กำลังดำเนินการ', status, row, item: it };
}
/** Check-in ในห้องตาม "ส่งไป" → แท็บกำลังดำเนินการ → รายการ */
async function checkIn(page: Page, p: Patient, it: { cat: string; room: string; name: string }) {
  await room(page, it.room);
  const row = await findTask(page, p.hn, it.cat, 'รอ Check-in');
  const r = await checkInActivity(page, row);
  expect(r.status, `Check-in ${it.cat}: ${r.body}`).toBe(200);
  const inProg = await findTask(page, p.hn, it.cat, 'กำลังดำเนินการ');
  return itemRow(await expand(inProg), it.name);
}

// ───────────────────────────────────────────────────────

test.describe('SBH-2793 บันทึกการทำหัตถการ (Modal → Left panel) + ห้องหัตถการรวม', () => {
  test(
    'ผู้ป่วย A: TC-014 · 012 · 001 · 009 · 010 · 021 · 016 · 002–008 · 017 · 018 · 015 · 013',
    { tag: tags(14, 12, 1, 9, 10, 21, 16, 2, 3, 4, 5, 6, 7, 8, 17, 18, 15, 13), annotation: ['SBH-2793', 'SBH-4667'].map(linear) },
    async ({ page }) => {
      test.setTimeout(3_600_000);
      const { note, soft, finish } = makeRunner(page);
      const main = page.getByRole('main');
      let a = fromEnv('SBH2793_A');

      await startClip(page, 'เตรียมผู้ป่วย-A');
      if (a) note('ผู้ป่วย A', `ผู้ป่วยเดิม HN ${a.hn} · ${a.vn} · EN ${a.en}`);
      else
        await soft('เตรียม: ผู้ป่วย A AUTO ใหม่ · Walk-in คลินิกอายุรกรรมโรคทั่วไป สิทธิ UC · ลงตารางแพทย์', async () => {
          const p = await createPatient(page, 'Act2793A', CLINIC_X, false);
          a = p;
          note('ผู้ป่วย A', `${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en} · ${CLINIC_X.code} · สิทธิ UC`);
          console.log(`    ทำต่อกับรายเดิม: SBH2793_A=${p.hn},${p.vn},${p.en}`);
        });
      if (!a) return finish();
      const A = a;
      shared.a = A;

      // TC-014 — ยังไม่ Sign ไม่แสดงใน Left panel
      await startClip(page, 'TC-014');
      await soft(`${TC(14)} ขั้น 1–2 CPOE เพิ่มหัตถการลงตะกร้า (ยังไม่ Sign)`, async () => {
        await openEmrCpoe(page, A);
        await addProcedure(page, ITEM.wound.code, { location: ITEM.wound.to });
        await addProcedure(page, ITEM.neb.code, { location: ITEM.neb.to });
        await addProcedure(page, ITEM.im.code, {});
        const cart = main.getByRole('row').filter({ hasText: /\[ACT/ });
        await expect(cart).toHaveCount(3, { timeout: 30_000 });
        await markEvidence(expected(cart.first(), 'ในตะกร้า ยังไม่ Sign'), expected(cart.nth(1)), expected(cart.nth(2)), expected(main.getByRole('button', { name: /ส่งคำสั่ง/ }).first(), 'ยังไม่กด'));
      });
      await soft(`${TC(14)} ขั้น 3 เมนูหัตถการใน Left panel ไม่แสดงรายการที่ยังไม่ Sign`, async () => {
        const panel = await openLeftPanel(page, A, false);
        const empty = panel.getByText('ไม่มีข้อมูล').first();
        await expect(empty, 'Left panel ต้องไม่มีรายการ (ไม่มีข้อมูล)').toBeVisible({ timeout: 30_000 });
        for (const it of [ITEM.wound, ITEM.neb, ITEM.im]) await expect(panel.getByText(it.name), `ต้องไม่แสดง ${it.name}`).toHaveCount(0);
        // "ไม่มีข้อมูล" อยู่ในช่องว่างของตารางที่กว้างเกินแผง (กรอบยาวข้ามจอ — ตรวจหลักฐาน A-06) → ครอบเฉพาะตัวข้อความด้วย span แล้วตีกรอบที่ span (แค่ชี้ในภาพ ไม่แก้ข้อมูล)
        await empty.evaluate((el) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (n.textContent?.trim() !== 'ไม่มีข้อมูล') continue;
            const span = document.createElement('span');
            span.setAttribute('data-ev-empty', '');
            n.parentNode!.insertBefore(span, n);
            span.appendChild(n);
            break;
          }
        });
        const word = panel.locator('[data-ev-empty]').first();
        await markEvidence(expected((await word.count()) ? word : empty, 'ไม่แสดงรายการที่ยังไม่ Sign'));
        await holdForClip(page, 2_000);
      });

      // TC-012 — ส่งคำสั่งโดยไม่เลือก "ส่งไป"
      await startClip(page, 'TC-012');
      await soft(`${TC(12)} ขั้น 2 รายการ ${ITEM.im.code} ไม่ได้เลือก "ส่งไป"`, async () => {
        await focusCpoe(page);
        const row = cpoeRow(page, ITEM.im.code);
        await expect(row).toBeVisible({ timeout: 30_000 });
        await markEvidence(expected(row, 'ฉีดยา IM ไม่ระบุส่งไป'), clicked(main.getByRole('button', { name: /ส่งคำสั่ง/ }).first()));
      });
      await soft(`${TC(12)} ขั้น 3 กดส่งคำสั่ง → สำเร็จ ไม่มีข้อความให้กรอก "ส่งไป"`, async () => {
        const s = await signOrders(page, 'ทดสอบ SBH-2793');
        expect(s.error ?? '', 'ส่งคำสั่งต้องไม่มี error').toBe('');
        expect(s.accepted, 'SignOPDOrders accepted').toBe(true);
        await page.waitForTimeout(3_000);
        const err = page.locator('.ant-form-item-explain-error, .ant-notification-notice, .ant-message-notice').filter({ hasText: /ส่งไป/ });
        expect(await err.count(), 'ต้องไม่มีข้อความให้กรอก "ส่งไป"').toBe(0);
        const row = cpoeRow(page, ITEM.im.code);
        await expect(row, 'รายการหัตถการต้องแสดงในรายการคำสั่ง').toBeVisible({ timeout: 30_000 });
        note(`${TC(12)} ส่งคำสั่ง`, 'SignOPDOrders accepted = true · ไม่มีข้อความเรื่อง "ส่งไป"');
        await markEvidence(expected(row, 'ส่งคำสั่งแล้ว แสดงในรายการคำสั่ง'));
      });

      // TC-001 — Sign แล้วแสดงใน Left panel
      await startClip(page, 'TC-001');
      await soft(`${TC(1)} ขั้น 3 เมนูหัตถการใน Left panel แสดงรายการที่ Sign แล้ว`, async () => {
        const panel = await openLeftPanel(page, A);
        const marks = [];
        for (const it of [ITEM.wound, ITEM.neb, ITEM.im]) {
          const r = panelRow(panel, it.name);
          await expect(r, `Left panel ต้องแสดง ${it.name}`).toBeVisible({ timeout: 30_000 });
          marks.push(expected((await panelCells(r))['หัตถการ']?.cell ?? r));
        }
        marks[0] = { ...marks[0], note: 'รายการที่ Sign แล้ว 3 รายการ' };
        await markEvidence(...marks);
        await holdForClip(page, 2_000);
      });

      // รันซ้ำเฉพาะช่วงต้น (SBH2793_ONLY=14,12,1 — แก้ภาพ TC-014 / 001 8 ธ.ค.) → หยุดหลัง TC-001
      if (ONLY && !want(9)) {
        await startClip(page, 'จบ');
        return finish();
      }

      // TC-009 — มีห้องหัตถการรวม
      await startClip(page, 'TC-009');
      await soft(`${TC(9)} ขั้น 2 หน้าเลือกห้องหัตถการมี "${ROOM_ALL}"`, async () => {
        await page.goto('/cortex/activity/select-location');
        const combo = main.getByRole('combobox').first();
        await combo.waitFor({ timeout: 120_000 });
        await combo.click();
        await combo.fill('หัตถการรวม');
        const opt = options(page).filter({ hasText: ROOM_ALL }).first();
        await expect(opt).toBeVisible({ timeout: 20_000 });
        await markEvidence(expected(opt, 'มีห้องหัตถการรวม'));
        await holdForClip(page, 2_000);
        await snapEvidence(page, `ผ่าน — ${TC(9)} ตัวเลือก ${ROOM_ALL}`);
        await opt.click();
        await markEvidence(clicked(page.getByRole('button', { name: 'ส่ง' })));
      });
      await soft(`${TC(9)} ขั้น 3 เลือกแล้วเข้าหน้ารายการงานหัตถการของห้องหัตถการรวม`, async () => {
        await page.getByRole('button', { name: 'ส่ง' }).click();
        await page.waitForURL(/\/activity\/task-list/, { timeout: 60_000 });
        const tab = main.getByRole('tab', { name: /^รอ Check-in/ });
        await expect(tab).toBeVisible({ timeout: 60_000 });
        await clearClinicFilter(page);
        const label = page.getByText(ROOM_ALL).first();
        await markEvidence(expected(tab, 'หน้ารายการงานหัตถการ'), ...((await label.isVisible().catch(() => false)) ? [expected(label)] : []));
        await holdForClip(page, 2_000);
      });

      // TC-010 — Task ส่งไปห้อง A / B แสดงในห้องหัตถการรวม
      await startClip(page, 'TC-010');
      await soft(`${TC(10)} ขั้น 3 ห้องหัตถการรวม แท็บรอ Check-in มี Task ที่ส่งไป ${ITEM.wound.room} และ ${ITEM.neb.room}`, async () => {
        await room(page, ROOM_ALL);
        const w = await findTask(page, A.hn, ITEM.wound.cat, 'รอ Check-in');
        const n = taskRow(page, A.hn, ITEM.neb.cat);
        await expect(n, 'ต้องมี Task NURSING ด้วย').toBeVisible();
        const ws = itemRow(await expand(w), ITEM.wound.name);
        const ns = itemRow(await expand(n), ITEM.neb.name);
        await expect(ws).toContainText('ห้องทำแผล');
        await expect(ns).toContainText('ห้องฉีดยา');
        await markEvidence(expected(w, 'ห้อง A'), expected(ws.getByText(/ห้องทำแผล/).first(), 'ส่งไป ห้องทำแผล'), expected(n, 'ห้อง B'), expected(ns.getByText(/ห้องฉีดยา/).first(), 'ส่งไป ห้องฉีดยา'));
      });

      // TC-021 — Task ไม่ระบุส่งไป แสดงในห้องหัตถการรวม
      await startClip(page, 'TC-021');
      await soft(`${TC(21)} ขั้น 3 ห้องหัตถการรวม แท็บรอ Check-in มี Task ${ITEM.im.code} ที่ไม่ระบุส่งไป`, async () => {
        await room(page, ROOM_ALL);
        const r = await findTask(page, A.hn, ITEM.im.cat, 'รอ Check-in');
        const it = itemRow(await expand(r), ITEM.im.name);
        await expect(it).toContainText('ยังไม่กำหนดสถานที่');
        await markEvidence(expected(r, 'Task ไม่ระบุส่งไป'), expected(it.getByText('ยังไม่กำหนดสถานที่').first()));
      });

      // TC-016 — รอ Check-in บันทึก Modal ไม่ได้
      await startClip(page, 'TC-016');
      await soft(`${TC(16)} ขั้น 2–3 ${ITEM.wound.room} แท็บรอ Check-in ไม่มีปุ่มบันทึกหัตถการ`, async () => {
        await room(page, ITEM.wound.room);
        const r = await findTask(page, A.hn, ITEM.wound.cat, 'รอ Check-in');
        const it = itemRow(await expand(r), ITEM.wound.name);
        const rec = it.getByRole('button', { name: /บันทึกหัตถการ|บันทึกแล้ว/ });
        const n = await rec.count();
        const enabled = n ? await rec.first().isEnabled() : false;
        note(`${TC(16)} ปุ่มของรายการ`, `${(await it.getByRole('button').allInnerTexts()).join(' / ') || 'ไม่มีปุ่ม'} · ปุ่มบันทึกหัตถการ ${n ? (enabled ? 'กดได้' : 'กดไม่ได้') : 'ไม่มี'}`);
        await markEvidence(expected(it, 'ไม่มีปุ่มบันทึกหัตถการ'));
        await holdForClip(page, 2_000);
        expect(n === 0 || !enabled, 'Task รอ Check-in ต้องไม่มีปุ่มบันทึก หรือปุ่มกดไม่ได้').toBe(true);
      });

      // TC-002 — บันทึก Modal หลัง Check-in แล้วเปิดใหม่ค่าเดิม
      const W1: ModalValues = { day: 0, hh: '10', mm: '30', perf: 'self', note: 'SBH-2793 ทำแผล ครั้งที่ 1' };
      const W2: ModalValues = { day: -1, hh: '09', mm: '15', perf: 'other', note: 'SBH-2793 ทำแผล แก้ไข' };
      const W3: ModalValues = { day: 0, hh: '08', mm: '05', perf: 'self', note: 'SBH-2793 ทำแผล แก้หลังทำแล้ว' };
      await startClip(page, 'TC-002');
      let woundItem: Locator | undefined;
      await soft(`${TC(2)} ขั้น 2–3 ${ITEM.wound.room} Check-in Task ${ITEM.wound.cat}`, async () => {
        woundItem = await checkIn(page, A, ITEM.wound);
        await markEvidence(expected(woundItem, 'กำลังดำเนินการ'), expected(woundItem.getByRole('button', { name: 'บันทึกหัตถการ' })));
      });
      await soft(`${TC(2)} ขั้น 4 เปิด Modal กรอก 4 field (${show(W1)}) > บันทึก`, async () => {
        const dlg = await openModal(page, woundItem!);
        await fillModal(page, dlg, W1);
        await saveModal(page, dlg, 'ทำแผล');
      });
      await soft(`${TC(2)} ขั้น 5 เปิด Modal อีกครั้ง ข้อมูลที่กรอกถูกเก็บไว้`, async () => {
        const r = await findTask(page, A.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        woundItem = itemRow(await expand(r), ITEM.wound.name);
        await checkModalValues(page, woundItem, W1, `${TC(2)} เปิด Modal อีกครั้ง`);
      });

      // TC-003 — Left panel แสดงครบ 4 field
      await startClip(page, 'TC-003');
      await soft(`${TC(3)} ขั้น 3 Left panel แสดง 4 field ตรงกับที่บันทึกใน App`, async () => {
        const panel = await openLeftPanel(page, A);
        await checkPanelRow(page, panel, ITEM.wound.name, W1, `${TC(3)} Left panel — ${ITEM.wound.name}`);
      });

      // TC-004 — แก้ทั้ง 4 field แล้ว Left panel แสดงค่าใหม่
      await startClip(page, 'TC-004');
      await soft(`${TC(4)} ขั้น 2 App หัตถการ แก้ Modal เป็นค่าใหม่ทั้ง 4 field (${show(W2)})`, async () => {
        await room(page, ITEM.wound.room);
        const r = await findTask(page, A.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        const dlg = await openModal(page, itemRow(await expand(r), ITEM.wound.name));
        await fillModal(page, dlg, W2);
        await saveModal(page, dlg, 'ทำแผล แก้ไข');
      });
      await soft(`${TC(4)} ขั้น 3 Left panel แสดงค่าใหม่ทั้ง 4 field ไม่แสดงค่าเดิม`, async () => {
        const panel = await openLeftPanel(page, A);
        await checkPanelRow(page, panel, ITEM.wound.name, W2, `${TC(4)} Left panel หลังแก้`, W1);
      });

      // TC-005 / 006 / 007 — พ่นยา (NURSING) ที่ห้องฉีดยาฯ
      const N1: ModalValues = { day: 0, hh: '11', mm: '00', perf: 'self', note: 'SBH-2793 พ่นยา ครั้งที่ 1' };
      const N2: ModalValues = { ...N1, note: 'SBH-2793 พ่นยา แก้ Note' };
      const N3: ModalValues = { ...N2, perf: 'other' };
      await startClip(page, 'TC-005');
      let before = { tab: '', status: '' };
      await soft(`${TC(5)} ขั้น 1–2 ${ITEM.neb.room} Check-in Task ${ITEM.neb.cat} · จดสถานะก่อนบันทึก`, async () => {
        const it = await checkIn(page, A, ITEM.neb);
        const s = await taskState(page, A.hn, ITEM.neb.cat, ITEM.neb.name);
        before = { tab: s.tab, status: s.status };
        note(`${TC(5)} ก่อนบันทึก`, `แท็บ ${s.tab} · สถานะรายการ ${s.status}`);
        await markEvidence(expected(s.item ?? it, `ก่อนบันทึก: ${s.status}`));
      });
      await soft(`${TC(5)} ขั้น 3 เปิด Modal กรอกครบ > บันทึก (${show(N1)})`, async () => {
        const r = await findTask(page, A.hn, ITEM.neb.cat, 'กำลังดำเนินการ');
        const dlg = await openModal(page, itemRow(await expand(r), ITEM.neb.name));
        await fillModal(page, dlg, N1);
        await saveModal(page, dlg, 'พ่นยา');
      });
      await soft(`${TC(5)} ขั้น 4 Task ยังอยู่แท็บกำลังดำเนินการ · สถานะรายการเหมือนก่อนบันทึก`, async () => {
        await checkSameState(page, A.hn, ITEM.neb, before, `${TC(5)} หลังบันทึก Modal`);
      });

      await startClip(page, 'TC-006');
      await soft(`${TC(6)} ขั้น 2–3 จดสถานะ แล้วแก้ Treatment note > บันทึก ("${N2.note}")`, async () => {
        const s = await taskState(page, A.hn, ITEM.neb.cat, ITEM.neb.name);
        before = { tab: s.tab, status: s.status };
        note(`${TC(6)} ก่อนแก้`, `แท็บ ${s.tab} · สถานะรายการ ${s.status}`);
        await markEvidence(expected(s.item!, `ก่อนแก้: ${s.status}`));
        await snapEvidence(page, 'สถานะก่อนแก้');
        const dlg = await openModal(page, s.item!);
        await fillModal(page, dlg, N2, ['note']);
        await saveModal(page, dlg, 'พ่นยา แก้ Note');
      });
      await soft(`${TC(6)} ขั้น 4 Task ยังอยู่แท็บกำลังดำเนินการ · สถานะรายการเหมือนก่อนแก้`, async () => {
        await checkSameState(page, A.hn, ITEM.neb, before, `${TC(6)} หลังแก้ Modal`);
      });

      await startClip(page, 'TC-007');
      await soft(`${TC(7)} ขั้น 2–3 Log-in user1 (ดร. วิชัย) เลือกผู้ทำหัตถการเป็น ${PERF.other.label} > บันทึก`, async () => {
        const s = await taskState(page, A.hn, ITEM.neb.cat, ITEM.neb.name);
        const dlg = await openModal(page, s.item!);
        await fillModal(page, dlg, N3, ['perf']);
        const chosen = (await readModal(dlg)).perf;
        expect(chosen, 'เลือกผู้ทำหัตถการที่ไม่ใช่ user ที่ Log-in ได้').toMatch(PERF.other.re);
        await saveModal(page, dlg, 'พ่นยา ผู้ทำ user อื่น');
      });
      await soft(`${TC(7)} ขั้น 4 คอลัมน์ "ผู้ทำ" แสดง ${PERF.other.label}`, async () => {
        const s = await taskState(page, A.hn, ITEM.neb.cat, ITEM.neb.name);
        const header = s.row!.locator('xpath=following-sibling::tr[1]').locator('thead th');
        const heads = (await header.allInnerTexts()).map(squash);
        const idx = heads.indexOf('ผู้ทำ');
        const cell = idx >= 0 ? s.item!.locator('td').nth(idx) : s.item!;
        const text = squash(await cell.innerText());
        note(`${TC(7)} คอลัมน์ผู้ทำ`, text);
        await markEvidence(expected(cell, 'ผู้ทำ = user อื่น'));
        expect(text, 'คอลัมน์ผู้ทำต้องเป็น user อื่น').toMatch(PERF.other.re);
      });

      // TC-008 — Left panel แสดงผู้ทำเป็น user อื่น
      await startClip(page, 'TC-008');
      await soft(`${TC(8)} ขั้น 2–3 Left panel ผู้ทำหัตถการของ ${ITEM.neb.name} เป็น ${PERF.other.label}`, async () => {
        const panel = await openLeftPanel(page, A);
        const row = panelRow(panel, ITEM.neb.name);
        await expect(row).toBeVisible({ timeout: 30_000 });
        const c = await panelCells(row);
        const t = c['ผู้ทำหัตถการ']?.text ?? '';
        note(`${TC(8)} ผู้ทำหัตถการ`, t);
        // แผงแคบกว่าตาราง — คอลัมน์ชื่อหัตถการกับผู้ทำโชว์พร้อมกันไม่ได้ (กรอบ "รายการ" ตกขอบซ้ายว่างเปล่า — ตรวจหลักฐาน R4 8 ธ.ค.) → ชื่อรายการไปอยู่ในตารางเทียบ กรอบเฉพาะผู้ทำ
        const name = (await row.innerText()).includes(ITEM.neb.name) ? ITEM.neb.name : (c['หัตถการ']?.text ?? '');
        await showCompareTable(page, `${TC(8)} Left panel — ${ITEM.neb.name}`, ['Left panel', 'Expected'], [
          { label: 'หัตถการ (แถวที่ตรวจ)', values: [name || '-', ITEM.neb.name], same: name === ITEM.neb.name },
          { label: 'ผู้ทำหัตถการ', values: [t, PERF.other.label], same: PERF.other.re.test(t) },
          { label: 'ไม่ใช่ user ที่ Log-in', values: [PERF.self.re.test(t) ? 'เป็น ดร. วิชัย' : 'ไม่ใช่', 'ไม่ใช่'], same: !PERF.self.re.test(t) },
        ], { side: 'bottom' });
        await markEvidence(expected(c['ผู้ทำหัตถการ']?.cell ?? row, 'ผู้ทำ = user อื่น'));
        await snapTable(page, `${TC(8)} Left panel`, [{ label: '', values: [], same: PERF.other.re.test(t) && !PERF.self.re.test(t) }]);
        await hideCompareTable(page);
        expect(t).toMatch(PERF.other.re);
        expect(t).not.toMatch(PERF.self.re);
      });

      // TC-017 — ทำแล้วแก้ Modal ได้
      await startClip(page, 'TC-017');
      await soft(`${TC(17)} ขั้น 1 ${ITEM.wound.room} กด "ทำแล้ว" Task ${ITEM.wound.cat}`, async () => {
        await room(page, ITEM.wound.room);
        const r = await findTask(page, A.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        const d = await markActivityDone(page, r);
        expect(d.status, `ทำแล้ว: ${d.body}`).toBe(200);
        const done = await findTask(page, A.hn, ITEM.wound.cat, 'ทำแล้ว');
        await markEvidence(expected(done, 'ทำแล้ว'));
      });
      await soft(`${TC(17)} ขั้น 2–3 แท็บทำแล้ว เปิด Modal แก้ 4 field (${show(W3)}) > บันทึก`, async () => {
        const r = await findTask(page, A.hn, ITEM.wound.cat, 'ทำแล้ว');
        const dlg = await openModal(page, itemRow(await expand(r), ITEM.wound.name));
        await fillModal(page, dlg, W3);
        await saveModal(page, dlg, 'ทำแผล หลังทำแล้ว');
      });
      await soft(`${TC(17)} ผล: บันทึกสำเร็จ · Task ยังอยู่แท็บทำแล้ว`, async () => {
        const r = await findTask(page, A.hn, ITEM.wound.cat, 'ทำแล้ว', 20_000);
        const it = itemRow(await expand(r), ITEM.wound.name);
        await markEvidence(expected(main.getByRole('tab', { name: /^ทำแล้ว/ }), 'ยังอยู่แท็บทำแล้ว'), expected(r), expected(it.getByRole('button', { name: /บันทึกแล้ว/ })));
        await snapEvidence(page, 'แท็บทำแล้ว หลังแก้');
        await checkModalValues(page, it, W3, `${TC(17)} Modal หลังแก้ (แท็บทำแล้ว)`);
      });

      // TC-018 — Left panel แสดงค่าที่แก้หลังทำแล้ว
      await startClip(page, 'TC-018');
      await soft(`${TC(18)} ขั้น 2 Left panel แสดงค่าใหม่ 4 field ตามที่แก้`, async () => {
        const panel = await openLeftPanel(page, A);
        await checkPanelRow(page, panel, ITEM.wound.name, W3, `${TC(18)} Left panel หลังแก้ (ทำแล้ว)`, W2);
      });

      // TC-015 — Left panel ไม่มีช่องทางบันทึก / แก้ ทุกสถานะ (ทำแผล = ทำแล้ว · พ่นยา = กำลังดำเนินการ บันทึกแล้ว · ฉีดยา = รอ Check-in)
      await startClip(page, 'TC-015');
      await soft(`${TC(15)} ขั้น 2–3 Left panel ทุกสถานะไม่มีปุ่ม / ช่องทางเปิด Modal บันทึกหรือแก้ไข`, async () => {
        const panel = await openLeftPanel(page, A);
        const rows: CompareRow[] = [];
        const marks = [];
        for (const [it, st] of [[ITEM.wound, 'ทำแล้ว'], [ITEM.neb, 'กำลังดำเนินการ (บันทึก Modal แล้ว)'], [ITEM.im, 'รอ Check-in']] as const) {
          const r = panelRow(panel, it.name);
          await expect(r).toBeVisible({ timeout: 30_000 });
          const btns = (await r.getByRole('button').allInnerTexts()).map(squash).filter(Boolean);
          const links = await r.locator('a').count();
          // คลิกชื่อหัตถการ → ต้องไม่มี Modal บันทึกการทำหัตถการ
          await r.locator('[data-testid^="activity-task-item-"]').first().click().catch(() => undefined);
          await page.waitForTimeout(1_500);
          const opened = await modal(page).isVisible().catch(() => false);
          if (opened) await page.keyboard.press('Escape');
          const ok = !btns.some((b) => /บันทึก|แก้ไข|edit/i.test(b)) && links === 0 && !opened;
          rows.push({ label: `${it.name.slice(0, 18)} (${st})`, values: [`ปุ่ม ${btns.join('/') || 'ไม่มี'} · ลิงก์ ${links} · คลิกชื่อ ${opened ? 'เปิด Modal' : 'ไม่เปิด'}`, 'ไม่มีช่องทางบันทึก / แก้'], same: ok });
          const cells = await panelCells(r);
          marks.push(expected(cells['หัตถการ']?.cell ?? r, marks.length ? undefined : 'ไม่มีปุ่ม / ลิงก์'), expected(cells['สถานะบันทึก']?.cell ?? r));
        }
        await showCompareTable(page, `${TC(15)} Left panel ทุกสถานะ`, ['Left panel', 'Expected'], rows, { side: 'bottom' });
        await markEvidence(...marks);
        await snapTable(page, `${TC(15)} Left panel ทุกสถานะ`, rows);
        await hideCompareTable(page);
        for (const r of rows) expect(r.same, `${r.label}: ${r.values[0]}`).toBe(true);
      });

      // TC-013 — ลบ Order ที่บันทึก Modal แล้วก่อนทำแล้ว (พ่นยา · กำลังดำเนินการ)
      await startClip(page, 'TC-013');
      await soft(`${TC(13)} ขั้น 2 CPOE ลบ Order ${ITEM.neb.code} (Task กำลังดำเนินการ บันทึก Modal แล้ว)`, async () => {
        await openEmrCpoe(page, A);
        await cancelOrder(page, ITEM.neb.code);
      });
      await soft(`${TC(13)} ขั้น 3 ห้องหัตถการรวม แท็บยกเลิกมี Task ${ITEM.neb.cat}`, async () => {
        await room(page, ROOM_ALL);
        const r = await findTask(page, A.hn, ITEM.neb.cat, 'ยกเลิก');
        await markEvidence(expected(main.getByRole('tab', { name: /^ยกเลิก/ }), 'แท็บยกเลิก'), expected(r, 'Task ย้ายมาแท็บยกเลิก'));
      });

      await startClip(page, 'จบ');
      finish();
    },
  );

  test(
    'ผู้ป่วย B: TC-011 · 019 · 020 + TC-022 (รายการไม่ระบุส่งไปของผู้ป่วย A)',
    { tag: tags(11, 19, 20, 22), annotation: ['SBH-2793', 'SBH-4667'].map(linear) },
    async ({ page }) => {
      test.setTimeout(2_400_000);
      const { note, soft, finish } = makeRunner(page);
      const main = page.getByRole('main');
      let b = fromEnv('SBH2793_B');
      const A = fromEnv('SBH2793_A') ?? shared.a;

      await startClip(page, 'เตรียมผู้ป่วย-B');
      if (b) note('ผู้ป่วย B', `ผู้ป่วยเดิม HN ${b.hn} · ${b.vn} · EN ${b.en}`);
      else
        await soft('เตรียม: ผู้ป่วย B AUTO ใหม่ · Walk-in คลินิกอายุรกรรมทั่วไป (00103) สิทธิ UC · สั่งทำแผล 2 รายการ > Sign', async () => {
          const p = await createPatient(page, 'Act2793B', CLINIC_Y, false);
          b = p;
          note('ผู้ป่วย B', `${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en} · ${CLINIC_Y.code} · สิทธิ UC`);
          console.log(`    ทำต่อกับรายเดิม: SBH2793_B=${p.hn},${p.vn},${p.en}`);
          await openEmrCpoe(page, p);
          await addProcedure(page, ITEM.wound.code, { location: ITEM.wound.to });
          await addProcedure(page, ITEM.curet.code, { location: ITEM.curet.to });
          const s = await signOrders(page, 'ทดสอบ SBH-2793');
          expect(s.accepted, `Sign: ${s.error ?? ''}`).toBe(true);
        });
      if (!b) return finish();
      const B = b;

      // TC-011 — Filter by Clinic
      if (want(11)) {
      await startClip(page, 'TC-011');
      await soft(`${TC(11)} ขั้น 2 ห้องหัตถการรวม (ยังไม่กรอง) มี Task ของคลินิก X (00103) และคลินิกอื่น`, async () => {
        await room(page, ROOM_ALL);
        const r = await findTask(page, B.hn, ITEM.wound.cat, 'รอ Check-in');
        const others = main.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasNotText: CLINIC_Y.option.replace(/^\d+ - /, '') });
        const n = await others.count();
        note(`${TC(11)} ก่อนกรอง`, `Task ในแท็บรอ Check-in ${await main.locator('tr.ant-table-row').filter({ visible: true }).count()} แถว · คลินิกอื่น ${n} แถว`);
        expect(n, 'ก่อนกรองต้องมี Task ของคลินิกอื่น (คลินิก Y) ให้เทียบ').toBeGreaterThan(0);
        await markEvidence(expected(r, 'คลินิก X'), expected(others.first(), 'คลินิก Y'));
      });
      await soft(`${TC(11)} ขั้น 3 Filter คลินิกที่สั่ง = ${CLINIC_Y.code} → เหลือเฉพาะ Task ของคลินิกนั้น`, async () => {
        const box = main.getByRole('combobox', { name: 'คลินิกที่สั่ง' });
        await box.click({ force: true });
        await box.fill('00103');
        const opt = options(page).filter({ hasText: CLINIC_Y.code }).first();
        await expect(opt).toBeVisible({ timeout: 15_000 });
        await markEvidence(filled(opt));
        await snapEvidence(page, 'เลือกคลินิกที่สั่ง');
        await opt.click();
        await page.keyboard.press('Escape');
        await page.waitForTimeout(3_000);
        const rows = main.locator('tr.ant-table-row').filter({ visible: true });
        const texts = (await rows.allInnerTexts()).map(squash);
        const wrong = texts.filter((t) => !t.includes('คลินิกอายุรกรรมทั่วไป'));
        note(`${TC(11)} หลังกรอง`, `${texts.length} แถว · ไม่ใช่คลินิก 00103 ${wrong.length} แถว`);
        await showCompareTable(page, `${TC(11)} กรองคลินิก 00103`, ['หน้าจอ', 'Expected'], [
          { label: `Task ของ HN ${B.hn}`, values: [texts.some((t) => t.includes(B.hn)) ? 'แสดง' : 'ไม่แสดง', 'แสดง'], same: texts.some((t) => t.includes(B.hn)) },
          { label: 'Task คลินิกอื่น', values: [`${wrong.length} แถว`, '0 แถว'], same: wrong.length === 0 },
        ], { side: 'bottom' });
        const cf = box.locator('xpath=ancestor::div[contains(@class,"ant-select ")][1]');
        const shown = Math.min(await rows.count(), 6);
        const rowMarks = [];
        for (let i = 0; i < shown; i++) rowMarks.push(expected(rows.nth(i), i ? undefined : `เฉพาะคลินิก X (${texts.length} แถว)`));
        await markEvidence(filled(cf, 'คลินิกที่สั่ง'), ...rowMarks);
        await snapTable(page, `${TC(11)} กรองคลินิก 00103`, [{ label: '', values: [], same: texts.some((t) => t.includes(B.hn)) && wrong.length === 0 }]);
        await hideCompareTable(page);
        expect(texts.some((t) => t.includes(B.hn)), `ต้องเห็น Task ของ HN ${B.hn}`).toBe(true);
        expect(wrong, 'ต้องไม่มี Task ของคลินิกอื่น').toEqual([]);
      });
      await clearClinicFilter(page);
      }

      // TC-019 / 020 — 2 รายการใน Task เดียว
      if (want(19)) {
      const X1: ModalValues = { day: 0, hh: '10', mm: '45', perf: 'self', note: 'SBH-2793 รายการ A' };
      const X2: ModalValues = { day: -1, hh: '13', mm: '20', perf: 'other', note: 'SBH-2793 รายการ B' };
      await startClip(page, 'TC-019');
      await soft(`${TC(19)} ขั้น 1 ${ITEM.wound.room} Check-in Task ${ITEM.wound.cat} (2 รายการ)`, async () => {
        await checkIn(page, B, ITEM.wound);
        const r = await findTask(page, B.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        const sub = await expand(r);
        await markEvidence(expected(itemRow(sub, ITEM.wound.name), 'รายการ A'), expected(itemRow(sub, ITEM.curet.name), 'รายการ B'));
      });
      await soft(`${TC(19)} ขั้น 2 Modal รายการ A (${ITEM.wound.name}) กรอกครบ > บันทึก (${show(X1)})`, async () => {
        const r = await findTask(page, B.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        const dlg = await openModal(page, itemRow(await expand(r), ITEM.wound.name));
        await fillModal(page, dlg, X1);
        await saveModal(page, dlg, 'รายการ A');
      });
      await soft(`${TC(19)} ขั้น 3 Modal รายการ B (${ITEM.curet.name}) ยังว่างทุก field`, async () => {
        const r = await findTask(page, B.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        await checkModalValues(page, itemRow(await expand(r), ITEM.curet.name), 'empty', `${TC(19)} Modal รายการ B`);
      });

      await startClip(page, 'TC-020');
      await soft(`${TC(20)} ขั้น 2 Modal รายการ B กรอกค่าต่างจาก A ทุก field > บันทึก (${show(X2)})`, async () => {
        const r = await findTask(page, B.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        const dlg = await openModal(page, itemRow(await expand(r), ITEM.curet.name));
        await fillModal(page, dlg, X2);
        await saveModal(page, dlg, 'รายการ B');
      });
      await soft(`${TC(20)} ขั้น 3 เปิด Modal รายการ B = ค่าที่บันทึก`, async () => {
        const r = await findTask(page, B.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        await checkModalValues(page, itemRow(await expand(r), ITEM.curet.name), X2, `${TC(20)} Modal รายการ B`);
      });
      await soft(`${TC(20)} ขั้น 3 เปิด Modal รายการ A ยังเป็นค่าเดิม`, async () => {
        const r = await findTask(page, B.hn, ITEM.wound.cat, 'กำลังดำเนินการ');
        await checkModalValues(page, itemRow(await expand(r), ITEM.wound.name), X1, `${TC(20)} Modal รายการ A (ค่าเดิม)`);
      });

      }

      // TC-022 — รายการไม่ระบุส่งไป (ผู้ป่วย A · ฉีดยา IM): กำหนดห้อง → Check-in → บันทึก Modal
      const I1: ModalValues = { day: 0, hh: '12', mm: '00', perf: 'other', note: 'SBH-2793 ฉีดยา IM ไม่ระบุส่งไป' };
      await startClip(page, 'TC-022');
      if (!want(22)) note(`${TC(22)}`, 'ข้าม (SBH2793_ONLY)');
      else if (!A) note(`${TC(22)}`, 'ไม่มีผู้ป่วย A (เทสแรกไม่ได้สร้าง) — ข้าม');
      else {
        await soft(`${TC(22)} ขั้น 2 ห้องหัตถการรวม กำหนดห้องของรายการ ${ITEM.im.code} เป็น ${ROOM_ALL}`, async () => {
          await room(page, ROOM_ALL);
          const r = await findTask(page, A.hn, ITEM.im.cat, 'รอ Check-in');
          const it = itemRow(await expand(r), ITEM.im.name);
          const sel = it.locator('[data-testid^="activity-task-location-select-"]').first();
          await sel.click();
          await options(page).filter({ hasText: ROOM_ALL }).first().click();
          const btn = it.locator('[data-testid^="activity-task-assign-location-"]').first();
          await expect(btn).toBeEnabled({ timeout: 10_000 });
          await markEvidence(filled(sel), clicked(btn));
          await snapEvidence(page, 'ก่อนกด — กำหนดห้อง');
          const res = page.waitForResponse((x) => x.url().endsWith('/cortex-api/graphql') && /AssignActivityTaskItemLocation/.test(x.request().postData() ?? ''), { timeout: 60_000 });
          await btn.click();
          const body = (await (await res).json()) as { errors?: { message: string }[] };
          expect(body.errors, `กำหนดห้อง: ${JSON.stringify(body.errors ?? '').slice(0, 300)}`).toBeFalsy();
          const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /กำหนดสถานที่/ }).last();
          await expect(toast).toBeVisible({ timeout: 10_000 });
          await markEvidence(alerted(toast), expected(it.getByText(ROOM_ALL).first(), 'ส่งไป ห้องหัตถการรวม'));
        });
        await soft(`${TC(22)} ขั้น 2 กด Check-in`, async () => {
          const r = await findTask(page, A.hn, ITEM.im.cat, 'รอ Check-in', 20_000);
          const c = await checkInActivity(page, r);
          expect(c.status, `Check-in: ${c.body}`).toBe(200);
          const ip = await findTask(page, A.hn, ITEM.im.cat, 'กำลังดำเนินการ');
          await markEvidence(expected(ip, 'Check-in แล้ว'));
        });
        await soft(`${TC(22)} ขั้น 3 เปิด Modal กรอกครบ 4 field > บันทึก (${show(I1)}) → สำเร็จ`, async () => {
          const r = await findTask(page, A.hn, ITEM.im.cat, 'กำลังดำเนินการ');
          const dlg = await openModal(page, itemRow(await expand(r), ITEM.im.name));
          await fillModal(page, dlg, I1);
          await saveModal(page, dlg, 'ฉีดยา IM');
          const r2 = await findTask(page, A.hn, ITEM.im.cat, 'กำลังดำเนินการ', 20_000);
          const it = itemRow(await expand(r2), ITEM.im.name);
          await expect(it.getByRole('button', { name: /บันทึกแล้ว/ })).toBeVisible({ timeout: 15_000 });
          await markEvidence(expected(it.getByRole('button', { name: /บันทึกแล้ว/ }), 'บันทึก Modal สำเร็จ'));
        });
      }

      await startClip(page, 'จบ');
      finish();
    },
  );

  test(
    'ผู้ป่วย C (เงินสด): TC-024 · 023 · 025 ลบ Order หลังทำแล้ว',
    { tag: tags(24, 23, 25), annotation: ['SBH-2793', 'SBH-4667'].map(linear) },
    async ({ page }) => {
      test.setTimeout(2_400_000);
      const { note, soft, finish } = makeRunner(page);
      const main = page.getByRole('main');
      let c = fromEnv('SBH2793_C');
      const WC: ModalValues = { day: 0, hh: '09', mm: '40', perf: 'other', note: 'SBH-2793 ก่อนลบ Order (ทำแผล)' };
      const NC: ModalValues = { day: 0, hh: '09', mm: '50', perf: 'self', note: 'SBH-2793 ก่อนลบ Order (พ่นยา)' };

      await startClip(page, 'เตรียมผู้ป่วย-C');
      if (c) note('ผู้ป่วย C', `ผู้ป่วยเดิม HN ${c.hn} · ${c.vn} · EN ${c.en}`);
      else
        await soft('เตรียม: ผู้ป่วย C AUTO ใหม่ สิทธิเงินสด · ทำแผล + พ่นยา > Sign > Check-in > บันทึก Modal > ทำแล้ว', async () => {
          const p = await createPatient(page, 'Act2793C', CLINIC_X, true);
          c = p;
          note('ผู้ป่วย C', `${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en} · ${CLINIC_X.code} · สิทธิเงินสด`);
          console.log(`    ทำต่อกับรายเดิม: SBH2793_C=${p.hn},${p.vn},${p.en}`);
          await openEmrCpoe(page, p);
          await addProcedure(page, ITEM.wound.code, { location: ITEM.wound.to });
          await addProcedure(page, ITEM.neb.code, { location: ITEM.neb.to });
          const s = await signOrders(page, 'ทดสอบ SBH-2793');
          expect(s.accepted, `Sign: ${s.error ?? ''}`).toBe(true);
          for (const [it, v] of [[ITEM.wound, WC], [ITEM.neb, NC]] as const) {
            const item = await checkIn(page, p, it);
            const dlg = await openModal(page, item);
            await fillModal(page, dlg, v);
            await saveModal(page, dlg, it.name);
            const r = await findTask(page, p.hn, it.cat, 'กำลังดำเนินการ');
            const d = await markActivityDone(page, r);
            expect(d.status, `ทำแล้ว ${it.cat}: ${d.body}`).toBe(200);
            await findTask(page, p.hn, it.cat, 'ทำแล้ว');
          }
          note('เตรียม ผู้ป่วย C', `ทำแผล: ${show(WC)} · พ่นยา: ${show(NC)} · ทั้ง 2 Task ทำแล้ว`);
        });
      if (!c) return finish();
      const C = c;

      // TC-024 — ค่าใช้จ่ายถูกยกเลิกเมื่อลบ Order ที่ทำแล้ว (พ่นยา)
      await startClip(page, 'TC-024');
      let dueBefore = 0;
      await soft(`${TC(24)} ขั้น 2 รายการค่าใช้จ่ายของ Visit มี ${ITEM.neb.code}`, async () => {
        const rows = await chargeItems(page, C.hn, C.vn);
        dueBefore = await amountDue(page);
        note(`${TC(24)} ก่อนลบ`, `${rows.filter((r) => r.includes('[ACT')).join(' | ')} · ที่ต้องชำระ ${dueBefore}`);
        const line = main.getByRole('row').filter({ hasText: `[${ITEM.neb.code}]` }).first();
        await expect(line, `ค่าใช้จ่ายต้องมี ${ITEM.neb.code}`).toBeVisible();
        await markEvidence(expected(line, 'ค่าใช้จ่ายพ่นยา'), expected(main.getByText(/ที่ต้องชำระ/).first(), `ที่ต้องชำระ ${dueBefore}`));
      });
      await soft(`${TC(24)} ขั้น 3 CPOE ลบ Order ${ITEM.neb.code} (ทำแล้ว)`, async () => {
        await openEmrCpoe(page, C);
        await cancelOrder(page, ITEM.neb.code);
      });
      await soft(`${TC(24)} ขั้น 4 ค่าใช้จ่ายของรายการที่ลบไม่อยู่ในยอดที่ต้องชำระ`, async () => {
        const rows = await chargeItems(page, C.hn, C.vn);
        const due = await amountDue(page);
        const still = rows.filter((r) => r.includes(`[${ITEM.neb.code}]`));
        note(`${TC(24)} หลังลบ`, `${rows.filter((r) => r.includes('[ACT')).join(' | ') || 'ไม่มีรายการหัตถการ'} · ที่ต้องชำระ ${due}`);
        await showCompareTable(page, `${TC(24)} ค่าใช้จ่ายหลังลบ Order`, ['หน้าจอ', 'Expected'], [
          { label: `รายการ ${ITEM.neb.code}`, values: [still.length ? still[0].slice(0, 60) : 'ไม่มี', 'ไม่มี / ยกเลิก'], same: still.length === 0 || still.every((s) => /ยกเลิก/.test(s)) },
          { label: 'ที่ต้องชำระ', values: [`${dueBefore} → ${due}`, `ลดลง 130.00`], same: Math.abs(dueBefore - due - 130) < 0.01 },
        ], { side: 'bottom' });
        await markEvidence(expected(main.getByText(/ที่ต้องชำระ/).first(), `ที่ต้องชำระ ${due}`));
        await snapTable(page, `${TC(24)} ค่าใช้จ่ายหลังลบ Order`, [{ label: '', values: [], same: still.every((x) => /ยกเลิก/.test(x)) && Math.abs(dueBefore - due - 130) < 0.01 }]);
        await hideCompareTable(page);
        expect(still.every((s) => /ยกเลิก/.test(s)), `ต้องไม่มีค่าใช้จ่าย ${ITEM.neb.code}`).toBe(true);
        expect(dueBefore - due, 'ยอดที่ต้องชำระต้องลดลงเท่าค่าพ่นยา').toBeCloseTo(130, 2);
      });

      // TC-023 — ลบ Order หลังทำแล้ว → แท็บยกเลิก (ทำแผล)
      await startClip(page, 'TC-023');
      await soft(`${TC(23)} ขั้น 2 CPOE ลบ Order ${ITEM.wound.code} (Task ทำแล้ว)`, async () => {
        await openEmrCpoe(page, C);
        await cancelOrder(page, ITEM.wound.code);
      });
      await soft(`${TC(23)} ขั้น 3 ห้องหัตถการรวม แท็บยกเลิกมี Task ${ITEM.wound.cat}`, async () => {
        await room(page, ROOM_ALL);
        const r = await findTask(page, C.hn, ITEM.wound.cat, 'ยกเลิก');
        await markEvidence(expected(main.getByRole('tab', { name: /^ยกเลิก/ }), 'แท็บยกเลิก'), expected(r, 'Task ย้ายมาแท็บยกเลิก'));
      });

      // TC-025 — เปิดดู Modal ในแท็บยกเลิก
      await startClip(page, 'TC-025');
      await soft(`${TC(25)} ขั้น 2 แท็บยกเลิก เปิด Modal ของรายการ ${ITEM.wound.name} → แสดง 4 field ค่าก่อนลบ`, async () => {
        const r = await findTask(page, C.hn, ITEM.wound.cat, 'ยกเลิก');
        const sub = await expand(r);
        const it = itemRow(sub, ITEM.wound.name);
        const btns = (await it.getByRole('button').allInnerTexts()).map(squash).filter(Boolean);
        note(`${TC(25)} ปุ่มของรายการในแท็บยกเลิก`, btns.join(' / ') || 'ไม่มีปุ่ม');
        note(`${TC(25)} แถวรายการ`, squash(await it.innerText()));
        const open = it.getByRole('button', { name: /บันทึก/ }).first();
        if (!(await open.count())) {
          await showCompareTable(page, `${TC(25)} แท็บยกเลิก`, ['หน้าจอ', 'Expected'], [
            { label: 'ปุ่มเปิด Modal', values: [btns.join(' / ') || 'ไม่มีปุ่ม', 'เปิดดู Modal ได้'], same: false },
            { label: 'ผู้ทำ (แถว)', values: [/อารี/.test(await it.innerText()) ? 'นาง อารี สืบสมบัติ' : '-', PERF[WC.perf].label], same: PERF[WC.perf].re.test(await it.innerText()) },
            { label: 'Treatment note (แถว)', values: [(await it.innerText()).includes(WC.note) ? WC.note : '-', WC.note], same: (await it.innerText()).includes(WC.note) },
          ], { side: 'bottom' });
          await markEvidence(actualMark(it, 'ไม่มีปุ่มเปิด Modal'));
          await holdForClip(page, 2_500);
          await snapEvidence(page, `ไม่ผ่าน — ${TC(25)} แท็บยกเลิก ไม่มีปุ่มเปิด Modal`);
          await hideCompareTable(page);
          throw new Error(`แท็บยกเลิก: รายการ ${ITEM.wound.name} ไม่มีปุ่มเปิด Modal (ปุ่มที่มี: ${btns.join(' / ') || 'ไม่มี'})`);
        }
        await checkModalValues(page, it, WC, `${TC(25)} Modal ในแท็บยกเลิก`);
      });

      await startClip(page, 'จบ');
      finish();
    },
  );

  // 9 ธ.ค. 2026 ผู้ใช้สั่ง "Mock คนไข้สัก 1 คนไว้ … ลองเล่นตาม AC" → เลือก สั่งหัตถการ + ส่งคำสั่ง · เงินสด · SBH Dev
  // หยุดที่ Task รอ Check-in (ไม่ Check-in / ไม่บันทึก Modal) ให้ผู้ใช้เล่นต่อเอง · ไม่ลง Linear
  test('MOCK ผู้ป่วยให้ผู้ใช้เล่นตาม AC: เงินสด · ทำแผล → ห้องทำแผล · พ่นยา → ห้องฉีดยาฯ · ฉีดยา IM ไม่ระบุส่งไป · ส่งคำสั่งแล้ว', { tag: ['@SBH-2793-MOCK'] }, async ({ page }) => {
    test.setTimeout(1_200_000);
    const { note, soft, finish } = makeRunner(page);
    const p = await createPatient(page, 'Act2793M', CLINIC_X, true);
    note('ผู้ป่วย Mock', `${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en} · ${CLINIC_X.code} · สิทธิเงินสด`);
    console.log(`    ผู้ป่วย Mock: ${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en}`);
    await openEmrCpoe(page, p);
    await addProcedure(page, ITEM.wound.code, { location: ITEM.wound.to });
    await addProcedure(page, ITEM.neb.code, { location: ITEM.neb.to });
    await addProcedure(page, ITEM.im.code, {});
    const s = await signOrders(page, 'Mock SBH-2793');
    expect(s.accepted, `ส่งคำสั่ง: ${s.error ?? ''}`).toBe(true);
    console.log('    ส่งคำสั่งหัตถการ 3 รายการแล้ว');
    await room(page, ROOM_ALL);
    for (const it of [ITEM.wound, ITEM.neb, ITEM.im])
      await soft(`ห้องหัตถการรวม แท็บรอ Check-in มีงาน ${it.cat} (${it.name})`, async () => {
        await findTask(page, p.hn, it.cat, 'รอ Check-in');
        console.log(`    พบงาน ${it.cat} ในแท็บรอ Check-in`);
      });
    finish();
  });

  // 9 ธ.ค. 2026 ผู้ใช้สั่ง "ตีบั๊ค … แก้ไข Treatment Note อย่างเดียวพบว่าระบบไม่ Sync ไปที่ Note Left panel · ก่อนตีบั๊คให้ไปลองเล่นก่อน"
  // ทำซ้ำ: บันทึก 4 field (ตั้งต้น) → แก้ Note อย่างเดียว → แก้ Note + เวลา (เทียบ) · ดู Left panel หลังโหลดหน้าใหม่ทุกครั้ง · ดัก GraphQL ไว้ทำ Technical Details
  test('BUG แก้ Treatment Note อย่างเดียว → Left panel ไม่ Sync', { tag: ['@SBH-2793-BUGNOTE'] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const { note, soft, finish } = makeRunner(page);
    const V1: ModalValues = { day: 0, hh: '10', mm: '10', perf: 'self', note: 'BUG Note เดิม v1' };
    const V2: ModalValues = { ...V1, note: 'BUG แก้เฉพาะ Note v2' };
    const V3: ModalValues = { ...V1, mm: '20', note: 'BUG แก้ Note + เวลา v3' };
    const it = ITEM.wound;
    // ดัก GraphQL: request ของการบันทึก Modal + response ที่มีข้อความ Note (ใช้ดูว่าแผงอ่านค่าจากไหน)
    page.on('request', (r) => {
      const d = r.postData() ?? '';
      if (r.url().endsWith('/cortex-api/graphql') && /RecordActivityProcedure/.test(d)) console.log(`    [REQ RecordActivityProcedure] ${d.replace(/\s+/g, ' ').slice(0, 900)}`);
    });
    page.on('response', async (r) => {
      if (!r.url().endsWith('/cortex-api/graphql')) return;
      const body = await r.text().catch(() => '');
      const hit = [V1, V2, V3].map((v) => v.note).filter((n) => body.includes(n));
      if (!hit.length) return;
      const op = (r.request().postData() ?? '').match(/"operationName":"(\w+)"/)?.[1] ?? '?';
      console.log(`    [RES ${op}] มี Note: ${hit.join(' | ')} · ${body.replace(/\s+/g, ' ').slice(0, 600)}`);
    });

    await startClip(page, 'BUG-เตรียม');
    const p = await createPatient(page, 'Act2793N', CLINIC_X, false);
    note('ผู้ป่วย', `${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en} · ${CLINIC_X.code} · สิทธิ UC`);
    console.log(`    ผู้ป่วย: ${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en}`);
    await openEmrCpoe(page, p);
    await addProcedure(page, it.code, { location: it.to });
    const s = await signOrders(page, 'BUG SBH-2793 Note');
    expect(s.accepted, `ส่งคำสั่ง: ${s.error ?? ''}`).toBe(true);
    const item0 = await checkIn(page, p, it);

    const reopen = async () => {
      await room(page, ROOM_ALL);
      const row = await findTask(page, p.hn, it.cat, 'กำลังดำเนินการ');
      return itemRow(await expand(row), it.name);
    };

    await soft(`1 บันทึก Modal ครบ 4 field: ${show(V1)}`, async () => {
      const dlg = await openModal(page, item0);
      await fillModal(page, dlg, V1);
      await saveModal(page, dlg, 'ตั้งต้น');
    });
    await soft('1 Left panel แสดงค่าตั้งต้น', async () => {
      const panel = await openLeftPanel(page, p);
      await checkPanelRow(page, panel, it.name, V1, 'Left panel หลังบันทึกครั้งแรก');
    });

    await startClip(page, 'BUG-แก้Note');
    await soft(`2 แก้ Treatment Note อย่างเดียว → "${V2.note}"`, async () => {
      const dlg = await openModal(page, await reopen());
      await fillModal(page, dlg, V2, ['note']);
      await saveModal(page, dlg, 'แก้ Note อย่างเดียว');
    });
    await soft('2 Modal เปิดใหม่ได้ Note ใหม่ (บันทึกจริง)', async () => {
      await checkModalValues(page, await reopen(), V2, 'Modal หลังแก้ Note อย่างเดียว');
    });
    await soft('2 Left panel ต้องแสดง Note ใหม่', async () => {
      const panel = await openLeftPanel(page, p);
      await checkPanelRow(page, panel, it.name, V2, 'Left panel หลังแก้ Note อย่างเดียว');
    });

    await startClip(page, 'BUG-แก้Note+เวลา');
    await soft(`3 (เทียบ) แก้ Note + เวลา → ${V3.hh}:${V3.mm} "${V3.note}"`, async () => {
      const dlg = await openModal(page, await reopen());
      await fillModal(page, dlg, V3, ['hh', 'mm', 'note']);
      await saveModal(page, dlg, 'แก้ Note + เวลา');
    });
    await soft('3 Left panel ต้องแสดง Note + เวลาใหม่', async () => {
      const panel = await openLeftPanel(page, p);
      await checkPanelRow(page, panel, it.name, V3, 'Left panel หลังแก้ Note + เวลา', V1);
    });
    await startClip(page, 'จบ');
    finish();
  });

  // รอบ 2 (9 ธ.ค.): รอบแรกโหลดหน้าใหม่ทุกครั้งแล้วไม่เกิดอาการ → (ก) อ่านผู้ป่วยที่ผู้ใช้เล่น (อ่านอย่างเดียว · เปิด Modal แล้วปิด ไม่กดบันทึก)
  // (ข) ผู้ป่วยของเทส BUGNOTE: EMR เปิดค้าง (ไม่โหลดหน้า) แก้ใน App อีกแท็บ — Note อย่างเดียว vs Note + เวลา
  // SBH2793_USER=<HN>,<VN>,<EN> (ผู้ใช้) · SBH2793_N=<HN>,<VN>,<EN> (ของเทส)
  test('BUG แก้ Note อย่างเดียว รอบ 2: ผู้ป่วยผู้ใช้ (อ่าน) + EMR เปิดค้างไม่โหลดหน้า', { tag: ['@SBH-2793-BUGNOTE2'] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const { note, soft, finish } = makeRunner(page);
    const readPanel = async (pg: Page, name: string) => {
      const panel = procPanel(pg);
      const rows = panel.locator('[class*="_data-row_"]').filter({ hasText: name });
      const out: string[] = [];
      for (let i = 0; i < (await rows.count()); i++) {
        const c = await panelCells(rows.nth(i));
        const n = await panelNote(pg, rows.nth(i));
        out.push(`ผู้ทำ ${c['ผู้ทำหัตถการ']?.text ?? '-'} · เวลา ${c['วันที่/เวลาทำหัตถการ']?.text ?? '-'} · Note "${n.text || '-'}"`);
        await pg.mouse.move(1_300, 950);
      }
      return out.join(' || ') || 'ไม่พบแถว';
    };

    const U = fromEnv('SBH2793_USER');
    if (U)
      await soft(`ก ผู้ป่วยผู้ใช้ HN ${U.hn}: Left panel เทียบ Modal ใน App (อ่านอย่างเดียว)`, async () => {
        await startClip(page, 'BUG2-ผู้ป่วยผู้ใช้');
        await openLeftPanel(page, U);
        for (const it of [ITEM.wound, ITEM.neb, ITEM.im]) note(`ก Left panel ${it.name}`, await readPanel(page, it.name));
        await snapEvidence(page, `ผู้ป่วยผู้ใช้ HN ${U.hn} — Left panel`);
        await room(page, ROOM_ALL);
        for (const tab of ['กำลังดำเนินการ', 'ทำแล้ว', 'ยกเลิก'])
          for (const it of [ITEM.wound, ITEM.neb, ITEM.im]) {
            await openTab(page, tab);
            const row = taskRow(page, U.hn, it.cat);
            if (!(await row.isVisible().catch(() => false))) continue;
            const item = itemRow(await expand(row), it.name);
            const btn = item.getByRole('button', { name: /บันทึกหัตถการ|บันทึกแล้ว/ }).first();
            if (!(await btn.count())) { note(`ก App ${tab} ${it.name}`, `ไม่มีปุ่ม Modal · แถว: ${squash(await item.innerText()).slice(0, 150)}`); continue; }
            await btn.click();
            const dlg = modal(page);
            await expect(dlg).toBeVisible({ timeout: 15_000 });
            await page.waitForTimeout(800);
            const v = await readModal(dlg);
            note(`ก App ${tab} ${it.name}`, `Modal: ${v.date} ${v.time} · ${v.perf} · Note "${v.note}"`);
            await snapEvidence(page, `ผู้ป่วยผู้ใช้ — Modal ${tab} ${it.cat}`);
            await dlg.getByRole('button', { name: 'ปิด' }).click().catch(() => page.keyboard.press('Escape'));
            await page.waitForTimeout(800);
          }
      });

    const N = fromEnv('SBH2793_N');
    if (N) {
      const it = ITEM.wound;
      const app = await page.context().newPage();
      await app.setViewportSize({ width: 1920, height: 1080 });
      const editInApp = async (v: ModalValues, only: (keyof ModalValues)[], label: string) => {
        await app.bringToFront();
        await room(app, ROOM_ALL);
        const row = await findTask(app, N.hn, it.cat, 'กำลังดำเนินการ');
        const dlg = await openModal(app, itemRow(await expand(row), it.name));
        await fillModal(app, dlg, v, only);
        await saveModal(app, dlg, label);
        await page.bringToFront();
      };
      const V4: ModalValues = { day: 0, hh: '10', mm: '20', perf: 'self', note: 'BUG2 แก้เฉพาะ Note v4' };
      const V5: ModalValues = { ...V4, mm: '30', note: 'BUG2 แก้ Note + เวลา v5' };
      await startClip(page, 'BUG2-EMRเปิดค้าง');
      await soft('ข EMR เปิดค้าง: Left panel ก่อนแก้', async () => {
        await openLeftPanel(page, N);
        note('ข ก่อนแก้', await readPanel(page, it.name));
      });
      await soft(`ข แก้ Note อย่างเดียวใน App อีกแท็บ → "${V4.note}" แล้วกลับมาดู EMR (ไม่โหลดหน้า)`, async () => {
        await editInApp(V4, ['note'], 'แก้ Note อย่างเดียว (EMR เปิดค้าง)');
        note('ข หลังแก้ Note — ยังไม่ทำอะไร', await readPanel(page, it.name));
        await snapEvidence(page, 'EMR เปิดค้าง — หลังแก้ Note อย่างเดียว (ไม่กดเมนู)');
        await openLeftPanel(page, N, false);
        note('ข หลังแก้ Note — กดเมนูหัตถการซ้ำ', await readPanel(page, it.name));
        await snapEvidence(page, 'EMR เปิดค้าง — หลังแก้ Note อย่างเดียว (กดเมนูซ้ำ)');
      });
      await soft(`ข แก้ Note + เวลา ใน App อีกแท็บ → ${V5.hh}:${V5.mm} "${V5.note}" แล้วกลับมาดู EMR (ไม่โหลดหน้า)`, async () => {
        await editInApp(V5, ['hh', 'mm', 'note'], 'แก้ Note + เวลา (EMR เปิดค้าง)');
        note('ข หลังแก้ Note + เวลา — ยังไม่ทำอะไร', await readPanel(page, it.name));
        await openLeftPanel(page, N, false);
        note('ข หลังแก้ Note + เวลา — กดเมนูหัตถการซ้ำ', await readPanel(page, it.name));
        await snapEvidence(page, 'EMR เปิดค้าง — หลังแก้ Note + เวลา (กดเมนูซ้ำ)');
        await openLeftPanel(page, N, true);
        note('ข หลังแก้ Note + เวลา — โหลดหน้าใหม่', await readPanel(page, it.name));
      });
      await app.close();
    }
    finish();
  });

  // รอบ 3 (9 ธ.ค.): ผู้ใช้เลือก "สถานะทำแล้ว / เงื่อนไขอื่น" → Task ทำแล้ว แล้วแก้ Note อย่างเดียวในแท็บทำแล้ว · โหลดหน้า EMR ใหม่ทุกครั้ง
  test('BUG แก้ Note อย่างเดียว รอบ 3: หลัง Task ทำแล้ว', { tag: ['@SBH-2793-BUGNOTE3'] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const { note, soft, finish } = makeRunner(page);
    const N = fromEnv('SBH2793_N');
    if (!N) throw new Error('ต้องใส่ SBH2793_N');
    const it = ITEM.wound;
    page.on('request', (r) => {
      const d = r.postData() ?? '';
      if (r.url().endsWith('/cortex-api/graphql') && /RecordActivityProcedure/.test(d)) console.log(`    [REQ RecordActivityProcedure] ${JSON.stringify(JSON.parse(d).variables)}`);
    });
    const V5: ModalValues = { day: 0, hh: '10', mm: '30', perf: 'self', note: 'BUG2 แก้ Note + เวลา v5' };
    const V6: ModalValues = { ...V5, note: 'BUG3 ทำแล้ว แก้เฉพาะ Note v6' };
    const V7: ModalValues = { ...V5, mm: '40', note: 'BUG3 ทำแล้ว แก้ Note + เวลา v7' };
    const doneItem = async () => {
      await room(page, ROOM_ALL);
      const row = await findTask(page, N.hn, it.cat, 'ทำแล้ว');
      return itemRow(await expand(row), it.name);
    };

    await startClip(page, 'BUG3-ทำแล้ว');
    await soft('3 กด Task เป็นทำแล้ว', async () => {
      await room(page, ROOM_ALL);
      const row = await findTask(page, N.hn, it.cat, 'กำลังดำเนินการ', 20_000).catch(() => undefined);
      if (row) {
        const d = await markActivityDone(page, row);
        expect(d.status, `ทำแล้ว: ${d.body}`).toBe(200);
      }
      await findTask(page, N.hn, it.cat, 'ทำแล้ว');
    });
    await soft('3 Left panel ก่อนแก้ (ค่า v5)', async () => {
      const panel = await openLeftPanel(page, N);
      await checkPanelRow(page, panel, it.name, V5, 'Left panel ก่อนแก้ (Task ทำแล้ว)');
    });
    await soft(`3 แท็บทำแล้ว แก้ Treatment Note อย่างเดียว → "${V6.note}"`, async () => {
      const dlg = await openModal(page, await doneItem());
      await fillModal(page, dlg, V6, ['note']);
      await saveModal(page, dlg, 'แก้ Note อย่างเดียว (ทำแล้ว)');
    });
    await soft('3 Modal เปิดใหม่ได้ Note ใหม่', async () => {
      await checkModalValues(page, await doneItem(), V6, 'Modal หลังแก้ Note อย่างเดียว (ทำแล้ว)');
    });
    await soft('3 Left panel ต้องแสดง Note ใหม่ (โหลดหน้าใหม่)', async () => {
      const panel = await openLeftPanel(page, N);
      await checkPanelRow(page, panel, it.name, V6, 'Left panel หลังแก้ Note อย่างเดียว (ทำแล้ว)');
    });
    await startClip(page, 'BUG3-ทำแล้ว-Note+เวลา');
    await soft(`3 (เทียบ) แท็บทำแล้ว แก้ Note + เวลา → ${V7.hh}:${V7.mm} "${V7.note}"`, async () => {
      const dlg = await openModal(page, await doneItem());
      await fillModal(page, dlg, V7, ['hh', 'mm', 'note']);
      await saveModal(page, dlg, 'แก้ Note + เวลา (ทำแล้ว)');
    });
    await soft('3 Left panel ต้องแสดง Note + เวลาใหม่', async () => {
      const panel = await openLeftPanel(page, N);
      await checkPanelRow(page, panel, it.name, V7, 'Left panel หลังแก้ Note + เวลา (ทำแล้ว)', V6);
    });
    note('ผู้ป่วย', `HN ${N.hn} · ${N.vn} · EN ${N.en}`);
    finish();
  });

  // SBH-4797 แก้ตาม BA (9 ธ.ค.): แท็บยกเลิกไม่มี Modal = ถูก · แต่ Left panel ต้องยังแสดงรายการที่ยกเลิก + สถานะบันทึก "ยกเลิก"
  // อ่านอย่างเดียว: SBH2793_C=<HN>,<VN>,<EN> (ผู้ป่วย C ของ TC-025 — บันทึก Modal แล้วลบ Order)
  test('BUG SBH-4797: Left panel รายการที่ยกเลิก (อ่านอย่างเดียว)', { tag: ['@SBH-2793-BUG4797'] }, async ({ page }) => {
    test.setTimeout(600_000);
    const { note, soft, finish } = makeRunner(page);
    const C = fromEnv('SBH2793_C');
    if (!C) throw new Error('ต้องใส่ SBH2793_C');
    const it = ITEM.wound;
    await startClip(page, 'BUG4797-left-panel-cancel');
    await soft('App ห้องหัตถการรวม แท็บยกเลิก มีรายการที่ลบ Order', async () => {
      await room(page, ROOM_ALL);
      const row = await findTask(page, C.hn, it.cat, 'ยกเลิก', 20_000);
      const item = itemRow(await expand(row), it.name);
      note('App แท็บยกเลิก', squash(await item.innerText()).slice(0, 200));
      await markEvidence(expected(item));
      await holdForClip(page, 2_000);
      await snapEvidence(page, 'App แท็บยกเลิก — รายการการทำแผล');
    });
    await soft('Left panel เมนูหัตถการ (โหลดหน้าใหม่)', async () => {
      const panel = await openLeftPanel(page, C);
      const rows = panel.locator('[class*="_data-row_"]');
      const n = await rows.count();
      const out: string[] = [];
      for (let i = 0; i < n; i++) out.push(squash(await rows.nth(i).innerText()).slice(0, 160));
      note('Left panel แถว', `${n} แถว ${out.join(' || ')}`);
      note('Left panel ข้อความ', squash(await panel.innerText()).slice(0, 400));
      await markEvidence(actualMark(panel));
      await holdForClip(page, 2_500);
      await snapEvidence(page, 'Left panel — ไม่มีรายการที่ยกเลิก');
    });
    finish();
  });

  // SBH-4797 รูปเข้าใจยาก (ผู้ใช้ 9 ธ.ค.) → ทำใหม่บนผู้ป่วยเดียว: Left panel ก่อน / หลังลบ Order (แผงเดียวกัน ไม่เลื่อนตาราง) + แท็บยกเลิก · ภาพดิบ (ไม่มีกรอบ) ไว้ตัดต่อ
  test('BUG SBH-4797 ภาพก่อน / หลังลบ Order (Left panel)', { tag: ['@SBH-2793-BUG4797B'] }, async ({ page }, info) => {
    test.setTimeout(1_200_000);
    const { note, soft, finish } = makeRunner(page);
    const raw = async (name: string, boxes: Record<string, Locator>) => {
      const b: Record<string, unknown> = {};
      for (const [k, l] of Object.entries(boxes)) b[k] = await l.boundingBox().catch(() => null);
      await page.mouse.move(1_300, 1_000);
      await page.waitForTimeout(800);
      await page.screenshot({ path: info.outputPath(`raw-${name}.png`) });
      console.log(`    [RAW ${name}] ${JSON.stringify(b)}`);
    };
    await startClip(page, 'BUG4797B');
    const p = await createPatient(page, 'Act2793X', CLINIC_X, false);
    note('ผู้ป่วย', `${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en}`);
    console.log(`    ผู้ป่วย: ${p.name} · HN ${p.hn} · ${p.vn} · EN ${p.en}`);
    await openEmrCpoe(page, p);
    await addProcedure(page, ITEM.wound.code, { location: ITEM.wound.to });
    await addProcedure(page, ITEM.neb.code, { location: ITEM.neb.to });
    const s = await signOrders(page, 'BUG SBH-4797');
    expect(s.accepted, `ส่งคำสั่ง: ${s.error ?? ''}`).toBe(true);
    await soft('ก่อนลบ: Left panel มี 2 แถว', async () => {
      const panel = await openLeftPanel(page, p);
      const w = panelRow(panel, ITEM.wound.name);
      await expect(w).toBeVisible({ timeout: 30_000 });
      await holdForClip(page, 2_000);
      await raw('before', { panel, wound: w, neb: panelRow(panel, ITEM.neb.name) });
    });
    await soft('CPOE ลบ Order ทำแผล', async () => {
      await openEmrCpoe(page, p);
      await cancelOrder(page, ITEM.wound.code);
      await raw('cpoe-after', { main: page.getByRole('main') });
    });
    await soft('App แท็บยกเลิก มีรายการทำแผล', async () => {
      await room(page, ROOM_ALL);
      const row = await findTask(page, p.hn, ITEM.wound.cat, 'ยกเลิก');
      const sub = await expand(row);
      const item = itemRow(sub, ITEM.wound.name);
      note('App แท็บยกเลิก', squash(await item.innerText()).slice(0, 200));
      await holdForClip(page, 2_000);
      await raw('app-cancel', { row, item });
    });
    await soft('หลังลบ: Left panel', async () => {
      const panel = await openLeftPanel(page, p);
      const rows = panel.locator('[class*="_data-row_"]');
      const out: string[] = [];
      for (let i = 0; i < (await rows.count()); i++) out.push(squash(await rows.nth(i).innerText()).slice(0, 120));
      note('Left panel หลังลบ', out.join(' || '));
      await holdForClip(page, 2_500);
      await raw('after', { panel, neb: panelRow(panel, ITEM.neb.name) });
      expect(await panelRow(panel, ITEM.wound.name).isVisible(), 'Left panel หลังลบต้องยังมีแถวทำแผล (สถานะยกเลิก)').toBe(true);
    });
    finish();
  });

  // อ่านอย่างเดียว: สถานะการเงินของ Visit หลังชำระ (ใบแจ้งหนี้ / ประวัติการชำระเงิน / รายการทั้งหมด) — SBH2793_P
  test('BUG ชำระเงิน: ตรวจสถานะฝั่งการเงิน (อ่านอย่างเดียว)', { tag: ['@SBH-2793-BUGPAYCHK'] }, async ({ page }) => {
    test.setTimeout(600_000);
    const p = fromEnv('SBH2793_P') as Patient;
    await gotoCashierAccount(page, p.hn, p.vn);
    const main = page.getByRole('main');
    for (const t of [/ใบแจ้งหนี้/, /ประวัติการชำระเงิน/, /ใบเสร็จ/, /^รายการ/]) {
      await main.getByRole('tab', { name: t }).first().click();
      await page.waitForTimeout(2_500);
      if (String(t) === String(/^รายการ/)) {
        await main.getByRole('button', { name: /ล้าง/ }).first().click().catch(() => {});
        await page.waitForTimeout(2_500);
      }
      const tbl = main.getByRole('table').last();
      console.log(`    [${t}] ${squash(await tbl.innerText()).slice(0, 400)}`);
      await snapEvidence(page, `การเงิน ${String(t).replace(/[\/^]/g, '')}`);
    }
  });

  // 9 ธ.ค. ผู้ใช้แจ้ง: ชำระเงินแล้ว หน้าหัตถการ (App) + Left panel ยังแสดง "ยังไม่ชำระ" → Reproduce (ผู้ป่วย AUTO เงินสดรายใหม่ · ชำระเงินสดเต็มจำนวนที่การเงิน)
  // ทำต่อกับรายเดิม: SBH2793_P=<HN>,<VN>,<EN> (ข้ามการสร้าง + สั่ง)
  test('BUG ชำระเงินแล้ว App หัตถการ + Left panel ยังแสดงยังไม่ชำระ', { tag: ['@SBH-2793-BUGPAY'] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const { note, soft, finish } = makeRunner(page);
    const it = ITEM.wound;
    page.on('response', async (r) => {
      if (!r.url().endsWith('/cortex-api/graphql')) return;
      const op = (r.request().postData() ?? '').match(/"operationName":"(\w+)"/)?.[1] ?? '?';
      if (!/activityTask|ActivityTask/i.test(op)) return;
      const body = await r.text().catch(() => '');
      const m = body.match(/"[a-zA-Z]*[pP]ay[a-zA-Z]*"\s*:\s*("[^"]*"|true|false|null|\{[^}]*\})/g);
      if (m) console.log(`    [RES ${op}] ${[...new Set(m)].slice(0, 8).join(' · ')}`);
    });
    const TABS = ['รอ Check-in', 'กำลังดำเนินการ', 'ทำแล้ว'];
    /** แท็บที่ Task อยู่ตอนนี้ (ห้องหัตถการรวม) */
    const whereTask = async () => {
      await room(page, ROOM_ALL);
      for (let round = 0; round < 3; round++) {
        for (const t of TABS) {
          await openTab(page, t);
          if (await taskRow(page, p.hn, it.cat).isVisible().catch(() => false)) return t;
        }
        await page.reload();
        await clearClinicFilter(page);
      }
      throw new Error(`ไม่พบ Task ${it.cat} ของ HN ${p.hn}`);
    };
    const appPay = async (title: string) => {
      const tab = await whereTask();
      const row = taskRow(page, p.hn, it.cat);
      const item = itemRow(await expand(row), it.name);
      const txt = squash(await item.innerText());
      note(`App ${title}`, `แท็บ ${tab} · ${txt.slice(0, 220)}`);
      const badge = item.getByText(/ชำระ/).first();
      await markEvidence((title.startsWith('หลัง') ? actualMark : expected)(badge.or(item).first()));
      await holdForClip(page, 2_000);
      await snapEvidence(page, `App ${tab} — ${title}`);
      return txt;
    };
    const panelPay = async (title: string) => {
      const panel = await openLeftPanel(page, p);
      const row = panelRow(panel, it.name);
      await expect(row, `Left panel ต้องมีแถว ${it.name}`).toBeVisible({ timeout: 30_000 });
      const c = await panelCells(row);
      const v = c['สถานะชำระเงิน']?.text ?? '';
      note(`Left panel ${title}`, `สถานะชำระเงิน "${v}" · ${squash(await row.innerText()).slice(0, 200)}`);
      await markEvidence((title.startsWith('หลัง') ? actualMark : expected)(c['สถานะชำระเงิน']?.cell ?? row));
      await holdForClip(page, 2_000);
      await snapEvidence(page, `Left panel — ${title}`);
      return v;
    };

    await startClip(page, 'BUGPAY-เตรียม');
    let p = fromEnv('SBH2793_P') as Patient;
    if (!p) {
      const c = await createPatient(page, 'Act2793P', CLINIC_X, true);
      p = c;
      note('ผู้ป่วย', `${c.name} · HN ${p.hn} · ${p.vn} · EN ${p.en} · ${CLINIC_X.code} · สิทธิเงินสด`);
      console.log(`    ผู้ป่วย: ${c.name} · HN ${p.hn} · ${p.vn} · EN ${p.en}`);
      await openEmrCpoe(page, p);
      await addProcedure(page, it.code, { location: it.to });
      const s = await signOrders(page, 'BUG SBH-2793 ชำระเงิน');
      expect(s.accepted, `ส่งคำสั่ง: ${s.error ?? ''}`).toBe(true);
    }
    await soft('ก่อนชำระ: App + Left panel', async () => {
      await appPay('ก่อนชำระเงิน');
      await panelPay('ก่อนชำระเงิน');
    });
    // SBH Dev 9 ธ.ค.: สั่ง + Sign / Check-in แล้วบัญชีการเงินยังไม่มีรายการ (ที่ต้องชำระ 0) — ค่าหัตถการเกิดเมื่อกด "ทำแล้ว" (แบบผู้ป่วย C) → ทำให้ถึง ทำแล้ว ก่อนชำระ
    await soft('ให้เกิดค่าหัตถการ (Check-in → ทำแล้ว ถ้ายังไม่มียอด)', async () => {
      await gotoCashierAccount(page, p.hn, p.vn);
      await page.waitForTimeout(2_000);
      let due = await amountDue(page);
      note('การเงิน ก่อนทำแล้ว', `ที่ต้องชำระ ${due}`);
      if (due > 0) return;
      let tab = await whereTask();
      if (tab === 'รอ Check-in') {
        await room(page, it.room);
        const r = await checkInActivity(page, await findTask(page, p.hn, it.cat, 'รอ Check-in'));
        expect(r.status, `Check-in: ${r.body}`).toBe(200);
        tab = 'กำลังดำเนินการ';
      }
      if (tab === 'กำลังดำเนินการ') {
        await room(page, ROOM_ALL);
        const d = await markActivityDone(page, await findTask(page, p.hn, it.cat, 'กำลังดำเนินการ'));
        expect(d.status, `ทำแล้ว: ${d.body}`).toBe(200);
      }
      await appPay('ก่อนชำระเงิน (ทำแล้ว)');
      await panelPay('ก่อนชำระเงิน (ทำแล้ว)');
      await gotoCashierAccount(page, p.hn, p.vn);
      await page.waitForTimeout(2_000);
      due = await amountDue(page);
      note('การเงิน หลังทำแล้ว', `ที่ต้องชำระ ${due}`);
      expect(due, 'หลังทำแล้วต้องมียอดค่าหัตถการ').toBeGreaterThan(0);
    });
    await startClip(page, 'BUGPAY-ชำระเงิน');
    await soft('การเงิน: สร้างใบแจ้งหนี้ + ชำระเงินสดเต็มจำนวน', async () => {
      const rows = await chargeItems(page, p.hn, p.vn);
      note('การเงิน รายการ', rows.filter((r) => r.includes('ACT')).join(' | ') || rows.join(' | ').slice(0, 200));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'การเงิน — ก่อนชำระเงิน');
      const paid = await payAllInCash(page);
      note('ชำระเงิน', `ใบแจ้งหนี้ ${paid.invoiceId} · ใบเสร็จ ${paid.receiptId} · ${paid.amount} บาท`);
      console.log(`    ชำระเงิน ${paid.amount} บาท · ใบเสร็จ ${paid.receiptId}`);
      expect(paid.amount, 'ยอดชำระต้องมากกว่า 0').toBeGreaterThan(0);
      await page.waitForTimeout(3_000);
      await gotoCashierAccount(page, p.hn, p.vn);
      await page.getByRole('main').getByRole('tab', { name: /ใบเสร็จ/ }).first().click().catch(() => {});
      await page.waitForTimeout(2_000);
      await holdForClip(page, 2_000);
      await snapEvidence(page, 'การเงิน — หลังชำระเงิน (ใบเสร็จ)');
    });
    await startClip(page, 'BUGPAY-หลังชำระ');
    await soft('หลังชำระ: App ต้องแสดงชำระแล้ว', async () => {
      const t = await appPay('หลังชำระเงิน');
      expect(t, 'App หลังชำระ').not.toContain('ยังไม่ชำระ');
    });
    await soft('หลังชำระ: Left panel ต้องแสดงชำระแล้ว', async () => {
      const v = await panelPay('หลังชำระเงิน');
      expect(v, 'Left panel สถานะชำระเงิน หลังชำระ').not.toContain('ยังไม่ชำระ');
    });
    note('ผู้ป่วย', `HN ${p.hn} · ${p.vn} · EN ${p.en}`);
    finish();
  });
});

/** ปุ่มระดับแถว Task (เช็คอิน / ปฏิเสธ / ทำแล้ว …) */
function activityRowButtons(row: Locator): Locator {
  return row.locator('td').last();
}

/** Task ยังอยู่แท็บกำลังดำเนินการ และสถานะรายการเหมือนก่อน */
async function checkSameState(page: Page, hn: string, it: { cat: string; name: string }, before: { tab: string; status: string }, title: string) {
  const s = await taskState(page, hn, it.cat, it.name);
  const rows: CompareRow[] = [
    { label: 'แท็บที่ Task อยู่', values: [s.tab, before.tab], same: s.tab === before.tab && s.tab === 'กำลังดำเนินการ' },
    { label: 'สถานะรายการ', values: [s.status, before.status], same: s.status === before.status },
  ];
  await showCompareTable(page, title, ['หลัง', 'ก่อน'], rows, { side: 'bottom' });
  await markEvidence(expected(page.getByRole('main').getByRole('tab', { name: /^กำลังดำเนินการ/ }), 'แท็บกำลังดำเนินการ'), ...(s.item ? [expected(s.item, `สถานะ ${s.status}`)] : []));
  await snapTable(page, title, rows);
  await hideCompareTable(page);
  for (const r of rows) expect(r.same, `${r.label}: หลัง ${r.values[0]} ก่อน ${r.values[1]}`).toBe(true);
}
