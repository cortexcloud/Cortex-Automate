import type { Locator, Page } from '@playwright/test';
import { clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { activityTaskButton } from '../../../helpers/functions/opd-activity';
import { useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { addProcedure, openCpoe, signOrders } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { checkInActivity, gotoActivityRoom } from '../../../mock-data/station-act';
import { addCoverageFirst, scheduleWalkInRequest } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-2327 [OPD][Activity Tasklist] แสดงข้อมูลไม่ถูกต้องเมื่อเทียบกับ Treatment Note
// EXE SBH-5385 → HPY SBH-5386 (TC-001–003 = SBH-5389–5391) · UHP SBH-5387 (TC-004 = SBH-5392) · EDG SBH-5388 (TC-005 / 006 = SBH-5393 / 5394)
// dev: ข้อมูลเก่า (รายการหัตถการเคยถูกสร้างก่อน Sign) ไม่ได้แก้โค้ด → ทดสอบด้วยข้อมูลใหม่ทั้งหมด
// SBH Dev · Super_User (user1 = ดร. วิชัย เอื้อเฟื้อ) · ผู้ป่วย AUTO ใหม่ 4 ราย ทิ้ง Visit (ผู้ใช้สั่ง "ใช้คนไข้ตามที่ต้องใช้งานได้เลย")
// ไม่เลือก "ส่งไป" ตอนสั่ง → กำหนดห้อง + Check-in ที่ห้องหัตถการรวมตาม Test Step (งานที่ส่งไปห้องอื่น Check-in จากห้องรวมได้ 400 ErrActivityQueueServiceUnitNotMatchEncounter — แต่ละห้องมีคิวของตัวเองตั้งแต่ SBH-4708)
//   A = TC-001 → 002 → 006 (ทำแผล) · B = TC-003 (3 หัตถการ) · C = TC-004 (ไม่ Sign) · D = TC-005 (ทำแผล 2 Order)
// 2 หน้าที่เทียบ: แผง "หัตถการ" (เมนูซ้าย EMR · graphql ActivityTasks) กับหน้าต่าง "Treatment Note" (ปุ่มบนแผง · graphql ActivityTaskItems)
// ทำต่อกับรายเดิม: SBH2327_<A|B|C|D>=<HN>,<VN>,<EN> · สั่ง Order แล้ว: SBH2327_ORDERED=1 · บันทึกหัตถการแล้ว: SBH2327_RECORDED=1
// รัน: SBH_DEV_IP=192.168.101.214 npx playwright test -c playwright.sbh-dev.config.ts tests/modules/activity/SBH-2327-tasklist-vs-treatment-note.spec.ts --headed --output=<นอก OneDrive>

type Patient = { hn: string; vn: string; en: string };
type Item = { code: string; name: string; cat: string };
type Plan = { item: Item; hh: string; mm: string; note: string; perf?: Perf };

const ROOM_ALL = 'ห้องหัตถการรวม';
const ITEM = {
  wound: { code: 'ACT0004950', name: 'การทำแผลแห้ง / แผลเย็บ', cat: 'WOUND' },
  neb: { code: 'ACT0004939', name: 'การพ่นยาขยายหลอดลม', cat: 'NURSING' },
  im: { code: 'ACT0004970', name: 'การฉีดยา IM', cat: 'PHARMACY' },
  curet: { code: 'ACT0004776', name: 'ขูดรักษาแผล', cat: 'WOUND' },
} satisfies Record<string, Item>;
const CLINIC = { search: 'อายุรกรรมโรคทั่วไป', option: 'คลินิกอายุรกรรมโรคทั่วไป' };
/** ผู้ทำหัตถการ: user ที่ Log-in และ user อื่น (ให้ต่างจากแพทย์ผู้สั่ง) */
const PERF = {
  self: { q: 'วิชัย', re: /วิชัย.*เอื้อเฟื้อ/ },
  other: { q: 'อารี', re: /อารี.*สืบสมบัติ/ },
} as const;
type Perf = keyof typeof PERF;

const TC = (n: number) => `TC-00${n} (SBH-${5388 + n})`;
const tags = (...ns: number[]) => ['@SBH-2327', ...ns.map((n) => `@SBH-${5388 + n}`)];
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const isGql = (url: string) => url.endsWith('/cortex-api/graphql');
const errorsOf = (body: { errors?: { message: string }[] }) => (body.errors ?? []).map((e) => e.message).join(' · ');

function today() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const y = d.getFullYear() + 543;
  return { text: `${dd}/${mm}/${y}`, title: `${y}-${mm}-${dd}` };
}

// ───────── ผู้ป่วย / CPOE ─────────

async function createPatient(page: Page, label: string): Promise<Patient & { name: string }> {
  const patient = newTestPatient(label);
  await gotoReception(page);
  await restartVideo(page);
  await fillNewPatientForm(page, patient);
  const hn = await saveNewPatient(page);
  console.log(`    ลงทะเบียนแล้ว HN ${hn}`);
  if (await expectPatientInfo(page)) await openNewVisitPanel(page);
  const main = page.getByRole('main');
  const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
  await clinicBox.fill(CLINIC.search);
  await options(page).filter({ hasText: CLINIC.option }).first().click();
  await expect(main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: CLINIC.option }).first()).toBeVisible({ timeout: 30_000 });
  await addCoverageFirst(page, 'H03 - สิทธิ UC');
  const created = page.waitForResponse((r) => isGql(r.url()) && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
  const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
  const v = body.data?.createVisit;
  const vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
  const en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
  if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${errorsOf(body)}`);
  await scheduleWalkInRequest(page, hn);
  return { hn, vn, en, name: `${patient.firstName} ${patient.familyName}` };
}

async function gotoEmr(page: Page, p: Patient) {
  await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`);
  await expect(page.getByRole('main').getByText(`VN ${p.vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
}
async function focusCpoe(page: Page) {
  const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first();
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  if (await tab.count()) {
    await tab.click();
    if (!(await search.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false))) await openCpoe(page);
  } else await openCpoe(page);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(1_500);
}
const cpoeRow = (page: Page, code: string) => page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `[${code}]` });
async function sign(page: Page) {
  const s = await signOrders(page, 'ทดสอบ SBH-2327');
  expect(s.error ?? '', 'ส่งคำสั่งต้องไม่มี error').toBe('');
  expect(s.accepted, 'SignOPDOrders accepted').toBe(true);
  await page.waitForTimeout(3_000);
}

// ───────── App หัตถการ (ห้องหัตถการรวม) ─────────

async function clearClinicFilter(page: Page) {
  const wrap = page.getByRole('main').locator('.ant-select').filter({ has: page.getByRole('combobox', { name: 'คลินิกที่สั่ง' }) }).first();
  if (!(await wrap.count()) || !(await wrap.locator('.ant-select-content-value').count())) return;
  await wrap.hover();
  await wrap.locator('.ant-select-clear').click({ force: true });
  await page.waitForTimeout(2_500);
}
async function openTab(page: Page, tab: string) {
  await page.getByRole('main').getByRole('tab', { name: new RegExp(`^${tab}`) }).click();
  await page.waitForTimeout(2_500);
}
const taskRows = (page: Page, hn: string, cat: string) => page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: hn }).filter({ hasText: cat });
async function findTasks(page: Page, hn: string, cat: string, tab: string, timeout = 60_000): Promise<Locator> {
  const rows = taskRows(page, hn, cat);
  const deadline = Date.now() + timeout;
  for (;;) {
    await openTab(page, tab);
    if (await rows.first().isVisible().catch(() => false)) return rows;
    if (Date.now() > deadline) throw new Error(`ไม่พบ Task ${cat} ของ HN ${hn} ในแท็บ ${tab}`);
    await page.reload();
    await expect(page.getByRole('main').getByRole('tab').first()).toBeVisible({ timeout: 60_000 });
    await clearClinicFilter(page);
  }
}
async function expand(row: Locator): Promise<Locator> {
  const sub = row.locator('xpath=following-sibling::tr[1]');
  if (!(await sub.evaluate((e) => e.classList.contains('ant-table-expanded-row')).catch(() => false))) await row.locator('.ant-table-row-expand-icon').first().click();
  await expect(sub).toHaveClass(/ant-table-expanded-row/, { timeout: 15_000 });
  await row.page().waitForTimeout(1_000);
  return sub;
}

/** กำหนดห้องหัตถการรวมให้ทุกรายการของ Task ที่ยังไม่มีห้อง (ไม่มีห้อง = ปุ่มเช็คอินกดไม่ได้) */
async function assignRoom(page: Page, hn: string, item: Item) {
  for (let k = 0; k < 6; k++) {
    const row = (await findTasks(page, hn, item.cat, 'รอ Check-in')).first();
    const it = (await expand(row)).locator('tbody tr').filter({ hasText: 'ยังไม่กำหนดสถานที่' }).last();
    if (!(await it.isVisible().catch(() => false))) return;
    const sel = it.locator('[data-testid^="activity-task-location-select-"]').first();
    await sel.click();
    await options(page).filter({ hasText: ROOM_ALL }).first().click();
    const btn = it.locator('[data-testid^="activity-task-assign-location-"]').first();
    await expect(btn).toBeEnabled({ timeout: 10_000 });
    await markEvidence(filled(sel), clicked(btn));
    await snapEvidence(page, 'ก่อนกด — กำหนดห้อง');
    const res = page.waitForResponse((x) => isGql(x.url()) && /AssignActivityTaskItemLocation/.test(x.request().postData() ?? ''), { timeout: 60_000 });
    await btn.click();
    expect(errorsOf((await (await res).json()) as { errors?: { message: string }[] }), 'กำหนดห้อง').toBe('');
    await page.waitForTimeout(2_000);
  }
}
/** Check-in ทุก Task ของหมวดนี้ที่ห้องหัตถการรวม */
async function checkInAll(page: Page, hn: string, item: Item, count: number) {
  for (let i = 0; i < count; i++) {
    await assignRoom(page, hn, item);
    const row = (await findTasks(page, hn, item.cat, 'รอ Check-in')).first();
    await expect(activityTaskButton(row, 'เช็คอิน'), 'กำหนดห้องครบแล้วปุ่มเช็คอินต้องกดได้').toBeEnabled({ timeout: 15_000 });
    const r = await checkInActivity(page, row);
    expect(r.status, `Check-in ${item.cat}: ${r.body}`).toBeLessThan(300);
    await page.waitForTimeout(2_500);
  }
}

const modal = (page: Page) => page.locator('.ant-popover:visible').filter({ hasText: 'บันทึกการทำหัตถการ' }).last();
/** เปิดบันทึกหัตถการของรายการ (state: ยังไม่บันทึก / บันทึกแล้ว) ในแท็บกำลังดำเนินการ — ไล่ทุก Task ของหมวด */
async function openRecord(page: Page, hn: string, item: Item, state: 'บันทึกหัตถการ' | 'บันทึกแล้ว'): Promise<Locator> {
  const rows = await findTasks(page, hn, item.cat, 'กำลังดำเนินการ');
  const n = await rows.count();
  for (let i = 0; i < n; i++) {
    const sub = await expand(rows.nth(i));
    const btn = sub.locator('tbody tr').filter({ hasText: item.name }).getByRole('button', { name: new RegExp(state) }).first();
    if (!(await btn.isVisible().catch(() => false))) continue;
    await markEvidence(clicked(btn));
    await btn.click();
    const dlg = modal(page);
    await expect(dlg).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(800);
    return dlg;
  }
  throw new Error(`ไม่พบรายการ ${item.name} ที่ปุ่มเป็น "${state}" (HN ${hn})`);
}
async function fillAndSave(page: Page, dlg: Locator, v: Plan) {
  await dlg.locator('#performedDate').click();
  await page.locator('.ant-picker-dropdown:visible').last().locator(`td[title="${today().title}"]`).click();
  await expect(dlg.locator('#performedDate')).toHaveValue(today().text);
  await dlg.locator('#performedTime').click();
  const tp = page.locator('.ant-picker-dropdown:visible').last();
  await tp.locator('.ant-picker-time-panel-column').nth(0).locator('li').filter({ hasText: new RegExp(`^${v.hh}$`) }).click();
  await tp.locator('.ant-picker-time-panel-column').nth(1).locator('li').filter({ hasText: new RegExp(`^${v.mm}$`) }).click();
  const okBtn = tp.getByRole('button', { name: 'ตกลง' });
  if (await okBtn.isVisible().catch(() => false)) await okBtn.click();
  await expect(dlg.locator('#performedTime')).toHaveValue(`${v.hh}:${v.mm}`);
  const perf = PERF[v.perf ?? 'self'];
  const cur = dlg.locator('.ant-select-content-value, .ant-select-selection-item').first();
  if (!perf.re.test((await cur.count()) ? await cur.innerText() : '')) {
    await dlg.getByRole('combobox').locator('xpath=ancestor::div[contains(@class,"ant-select ")][1]').click();
    await page.keyboard.type(perf.q, { delay: 50 });
    const opt = options(page).filter({ hasText: perf.re }).first();
    await expect(opt, `ช่องผู้ทำหัตถการ ค้น "${perf.q}"`).toBeVisible({ timeout: 20_000 });
    await opt.click();
  }
  await dlg.locator('#treatmentNote').fill(v.note);
  await page.waitForTimeout(500);
  const save = dlg.getByRole('button', { name: 'บันทึก', exact: true });
  await markEvidence(filled(dlg.locator('#performedDate')), filled(dlg.locator('#performedTime')), filled(dlg.getByRole('combobox')), filled(dlg.locator('#treatmentNote')), clicked(save));
  await snapEvidence(page, `ก่อนกด — บันทึก ${v.note}`);
  const res = page.waitForResponse((r) => isGql(r.url()) && /RecordActivityProcedure/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await save.click();
  const r = await res;
  expect(r.status(), 'บันทึกหัตถการ HTTP').toBe(200);
  expect(errorsOf((await r.json()) as { errors?: { message: string }[] }), `บันทึกหัตถการ "${v.note}"`).toBe('');
  await expect(dlg).toBeHidden({ timeout: 15_000 }).catch(() => undefined);
  await page.waitForTimeout(2_000);
}
/** ขั้น 2 ของ TC: ห้องหัตถการรวม → Check-in ทุกงาน → บันทึกทุกรายการ */
async function checkInAndRecord(page: Page, p: Patient, plans: Plan[]) {
  await gotoActivityRoom(page, ROOM_ALL);
  await clearClinicFilter(page);
  const byCat = new Map<string, Plan[]>();
  for (const v of plans) byCat.set(v.item.cat, [...(byCat.get(v.item.cat) ?? []), v]);
  for (const list of byCat.values()) {
    await findTasks(page, p.hn, list[0].item.cat, 'รอ Check-in');
    await checkInAll(page, p.hn, list[0].item, await taskRows(page, p.hn, list[0].item.cat).count());
  }
  for (const v of plans) await fillAndSave(page, await openRecord(page, p.hn, v.item, 'บันทึกหัตถการ'), v);
}

// ───────── EMR: แผงหัตถการ + หน้าต่าง Treatment Note ─────────

type TaskRow = { row: Locator; name: string; orderedDate: string; orderedTime: string; doctor: string; remark: string; performer: string; performedAt: string; note: string; status: string };
type NoteCard = { card: Locator; name: string; orderedDate: string; doctor: string; remark: string; performer: string; performedAt: string; note: string };

const procPanel = (page: Page) => page.locator('.dv-view').filter({ hasText: 'สถานะบันทึก' }).first();
const drawer = (page: Page) => page.locator('.ant-drawer.ant-drawer-open').filter({ hasText: 'บันทึกหัตถการ' }).last();
const dataRows = (page: Page) => procPanel(page).locator('[class*="_data-row_"]');
const noteCards = (page: Page) => drawer(page).locator('[class*="_note-card_"]');
const cell = (row: Locator, label: string) => row.locator(`[data-label="${label}"]`).first();

async function openTaskList(page: Page, p: Patient) {
  await gotoEmr(page, p);
  const nav = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' });
  const menu = nav.locator('[data-menu-id$="-activityTask"]').first();
  await markEvidence(clicked(menu));
  await menu.click({ force: true });
  await expect(procPanel(page)).toBeVisible({ timeout: 60_000 });
  // เมนูซ้ายกางค้างบังแผง (SBH-2793) → คลิกที่ว่างบนแถบแท็บจนชื่อเมนูหาย
  for (let i = 0; i < 4; i++) {
    await page.mouse.move(1_100, 950);
    await page.waitForTimeout(1_000);
    if (!(await nav.getByText('ประวัติการแพ้').first().isVisible().catch(() => false))) break;
    await page.mouse.click(620, 168);
  }
  await page.waitForTimeout(2_500);
}
async function openTreatmentNote(page: Page) {
  const btn = procPanel(page).getByRole('button', { name: /Treatment Note/ });
  await markEvidence(clicked(btn));
  await snapEvidence(page, 'ก่อนกด — ปุ่ม Treatment Note');
  const res = page.waitForResponse((r) => isGql(r.url()) && /ActivityTaskItems/.test(r.request().postData() ?? ''), { timeout: 30_000 }).catch(() => undefined);
  await btn.click();
  await expect(drawer(page)).toBeVisible({ timeout: 20_000 });
  await res;
  await page.waitForTimeout(2_000);
}
/** อ่านทุกแถวของแผงหัตถการ (Note เป็นไอคอน — ชี้แล้วอ่าน tooltip) */
async function readTasks(page: Page): Promise<TaskRow[]> {
  const out: TaskRow[] = [];
  for (const row of await dataRows(page).all()) {
    const get = async (label: string) => squash(await cell(row, label).innerText());
    // วันที่สั่งอยู่ที่หัวกลุ่มวันที่ (แถวฟ้า) ที่ใกล้ที่สุดเหนือแถว
    const orderedDate = await row.evaluate((el) => {
      for (let n: Element | null = el.parentElement; n; n = n.parentElement) {
        const d = n.querySelector(':scope > [class*="_date-row_"]');
        if (d) return (d.textContent ?? '').match(/\d\d\/\d\d\/\d{4}/)?.[0] ?? '';
      }
      return '';
    });
    const icon = row.locator('[aria-label="Treatment Note"]').first();
    let note = '';
    if (await icon.count()) {
      await icon.hover();
      const tip = page.locator('.ant-tooltip:visible').last();
      await expect(tip).toBeVisible({ timeout: 10_000 });
      note = squash(await tip.innerText());
      await page.mouse.move(1_100, 950);
      await expect(page.locator('.ant-tooltip:visible')).toHaveCount(0, { timeout: 10_000 });
    }
    out.push({
      row, orderedDate, note,
      name: await get('หัตถการ'), orderedTime: await get('เวลาที่สั่ง'), doctor: await get('แพทย์ผู้สั่ง'), remark: await get('หมายเหตุ'),
      performer: await get('ผู้ทำหัตถการ'), performedAt: await get('วันที่/เวลาทำหัตถการ'), status: await get('สถานะบันทึก'),
    });
  }
  return out;
}
async function readNotes(page: Page): Promise<NoteCard[]> {
  const out: NoteCard[] = [];
  for (const card of await noteCards(page).all()) {
    const title = (await card.locator('[class*="_note-card-title_"] > span').allInnerTexts()).map(squash);
    const meta = (await card.locator('[class*="_note-meta_"] > span').allInnerTexts()).map(squash);
    const of = (k: string) => (meta.find((m) => m.startsWith(k)) ?? '').replace(/^[^:]*:\s*/, '');
    out.push({
      card, name: (title[0] ?? '').replace(/,$/, ''), performedAt: `${title[1] ?? ''} ${title[2] ?? ''}`.trim(), performer: title[3] ?? '',
      orderedDate: of('วันที่สั่ง'), doctor: of('ผู้สั่ง'), remark: of('หมายเหตุ'), note: squash(await card.locator('[class*="_note-text_"]').innerText()),
    });
  }
  return out;
}
/** เลื่อนตารางของแผงแนวนอน (คอลัมน์ขวาอยู่นอกแผง) */
async function scrollPanel(page: Page, x: number) {
  await dataRows(page).first().evaluate((el, x) => {
    for (let n: Element | null = el.parentElement; n; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 5 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return void (n.scrollLeft = x);
  }, x);
  await page.waitForTimeout(600);
}
/** กล่องใสทับ "ตัวข้อความ" ของช่อง — ตีกรอบที่กล่องนี้แทนทั้งช่อง (ช่องกว้างเกินแผง กรอบล้นไปทับหน้าต่างขวา) · ไม่แก้ DOM ของแอป */
let boxNo = 0;
async function textBox(target: Locator): Promise<Locator> {
  const id = `ev-${++boxNo}`;
  await target.evaluate((el, id) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    const box = document.createElement('div');
    box.setAttribute('data-ev-box', id);
    Object.assign(box.style, { position: 'fixed', left: `${r.left - 2}px`, top: `${r.top - 1}px`, width: `${r.width + 4}px`, height: `${r.height + 2}px`, pointerEvents: 'none' });
    document.body.appendChild(box);
  }, id);
  return target.page().locator(`[data-ev-box="${id}"]`);
}
const clearBoxes = (page: Page) => page.evaluate(() => document.querySelectorAll('[data-ev-box]').forEach((n) => n.remove())).catch(() => undefined);
async function resultShot(page: Page, title: string, rows: CompareRow[]) {
  await holdForClip(page, 2_500);
  await snapEvidence(page, `${rows.every((r) => r.same) ? 'ผ่าน' : 'ไม่ผ่าน'} — ${title}`);
  await clearBoxes(page);
}
function assertRows(rows: CompareRow[]) {
  for (const r of rows) expect.soft(r.same, `${r.label}: ${r.values.join(' | ')}`).toBe(true);
  expect(rows.filter((r) => !r.same).map((r) => r.label), 'แถวที่ไม่ตรง').toEqual([]);
}
const samePerf = (a: string, b: string) => a.replace(/[,\s]/g, '') === b.replace(/[,\s]/g, '');

/** เทียบจำนวน + ชื่อ + Note ของทั้ง 2 หน้า กับที่บันทึก (TC-001 / 003 / 005) */
async function compareLists(page: Page, title: string, plans: Plan[], note: (t: string, d: string) => void) {
  const tasks = await readTasks(page);
  await openTreatmentNote(page);
  const notes = await readNotes(page);
  note(`${title} รายการหัตถการ`, tasks.map((t) => `${t.orderedDate} ${t.orderedTime} ${t.name} · ทำ ${t.performedAt} · "${t.note}" · ${t.status}`).join(' | ') || '(ว่าง)');
  note(`${title} Treatment Note`, notes.map((n) => `${n.orderedDate} ${n.name} · ทำ ${n.performedAt} · ${n.performer} · "${n.note}"`).join(' | ') || '(ว่าง)');
  const rows: CompareRow[] = [{ label: 'จำนวนรายการ', values: [`${tasks.length}`, `${notes.length}`, `${plans.length}`], same: tasks.length === plans.length && notes.length === plans.length }];
  for (const v of plans) {
    const t = tasks.find((x) => x.name.startsWith(v.item.name) && x.note === v.note);
    const n = notes.find((x) => x.name.startsWith(v.item.name) && x.note === v.note);
    rows.push({ label: `"${v.note}"`, values: [t ? `${t.name} · ${t.performedAt}` : 'ไม่มี', n ? `${n.name} · ${n.performedAt}` : 'ไม่มี', `${v.item.name} · ${today().text}, ${v.hh}:${v.mm}`], same: !!t && !!n && t.name === n.name && samePerf(t.performedAt, n.performedAt) && samePerf(t.performedAt, `${today().text}${v.hh}:${v.mm}`) });
  }
  await scrollPanel(page, 0);
  await showCompareTable(page, title, ['รายการหัตถการ', 'Treatment Note', 'ที่บันทึก'], rows, { side: 'bottom' });
  const marks = [];
  for (const t of tasks) marks.push({ target: await textBox(cell(t.row, 'หัตถการ')) });
  await markEvidence(...marks.map((m, i) => (i ? m : expected(m.target, `${tasks.length} รายการ`))), ...notes.map((n, i) => (i ? n.card : expected(n.card, `${notes.length} รายการ`))));
  await resultShot(page, title, rows);
  await hideCompareTable(page);
  return { tasks, notes, rows };
}

/** เทียบทุกช่องของหัตถการเดียวกันระหว่าง 2 หน้า (TC-002 / 006) — ภาพ 2 ช่วง: ช่องซ้าย / เลื่อนขวา */
async function compareDetail(page: Page, title: string, v: Plan, note: (t: string, d: string) => void, old?: Plan) {
  const [t] = await readTasks(page);
  await openTreatmentNote(page);
  const [n] = await readNotes(page);
  expect(t, 'รายการหัตถการต้องมีแถว').toBeTruthy();
  expect(n, 'Treatment Note ต้องมีการ์ด').toBeTruthy();
  note(`${title} ผู้ทำหัตถการ (นอก Expected)`, `รายการหัตถการ "${t.performer}" · ชื่อท้ายหัวการ์ด Treatment Note "${n.performer}"`);
  const when = `${today().text}, ${v.hh}:${v.mm}`;
  const left: CompareRow[] = [
    { label: 'ชื่อหัตถการ', values: [t.name, n.name], same: t.name === n.name && n.name === v.item.name },
    { label: 'วันที่สั่ง', values: [t.orderedDate, n.orderedDate], same: !!t.orderedDate && t.orderedDate === n.orderedDate },
    { label: 'แพทย์ผู้สั่ง', values: [t.doctor, n.doctor], same: !!t.doctor && t.doctor !== '-' && t.doctor === n.doctor },
    { label: 'หมายเหตุ', values: [t.remark, n.remark], same: t.remark === n.remark }, // Order กรอก "แขนซ้าย" แต่ได้ "-" ทั้ง 2 หน้า: remark ถูกเก็บใน treatmentNote ของงาน แล้วโดนบันทึกหัตถการทับ (ข้อสังเกต)
  ];
  const right: CompareRow[] = [
    { label: 'วันที่ / เวลาทำหัตถการ', values: [t.performedAt, n.performedAt], same: samePerf(t.performedAt, n.performedAt) && samePerf(t.performedAt, when) },
    { label: 'ข้อความ Note', values: [t.note, n.note], same: t.note === n.note && t.note === v.note },
  ];
  if (old) right.push({ label: 'ไม่แสดงค่าเดิม', values: [t, n].map((x) => (x.note === old.note || x.performedAt.includes(`${old.hh}:${old.mm}`) ? `ยังเป็น ${x.performedAt} "${x.note}"` : 'ไม่มีค่าเดิม')), same: [t, n].every((x) => x.note !== old.note && !x.performedAt.includes(`${old.hh}:${old.mm}`)) });
  const meta = (k: string) => n.card.locator('[class*="_note-meta_"] > span').filter({ hasText: k }).first();
  const cols = ['รายการหัตถการ', 'Treatment Note'];
  if (!old) {
    await scrollPanel(page, 0); // เลื่อน 50 แล้วหัววันที่สั่งโดนขอบซ้ายตัด (รอบ 2)
    await showCompareTable(page, `${title} — ช่องข้อมูลการสั่ง`, cols, left, { side: 'bottom' });
    const dateRow = procPanel(page).locator('[class*="_date-row_"]').first();
    const spots = [dateRow, cell(t.row, 'หัตถการ'), cell(t.row, 'แพทย์ผู้สั่ง'), cell(t.row, 'หมายเหตุ')];
    const boxes: Locator[] = [];
    for (const s of spots) boxes.push(await textBox(s));
    await markEvidence(...boxes, n.card.locator('[class*="_note-card-title-main_"]'), meta('วันที่สั่ง'), meta('ผู้สั่ง'), meta('หมายเหตุ'));
    await resultShot(page, `${title} ข้อมูลการสั่ง`, left);
    await hideCompareTable(page);
  }
  await scrollPanel(page, 2_000);
  await showCompareTable(page, `${title} — ช่องข้อมูลการทำ`, cols, right, { side: 'bottom' });
  const icon = t.row.locator('[aria-label="Treatment Note"]').first();
  await icon.hover();
  const tip = page.locator('.ant-tooltip:visible').last();
  await expect(tip).toBeVisible({ timeout: 10_000 });
  await markEvidence(await textBox(cell(t.row, 'วันที่/เวลาทำหัตถการ')), tip, n.card.locator('[class*="_note-card-title_"] > span').nth(1), n.card.locator('[class*="_note-card-title_"] > span').nth(2), n.card.locator('[class*="_note-text_"]'));
  await resultShot(page, `${title} ข้อมูลการทำ`, right);
  await hideCompareTable(page);
  assertRows([...(old ? [] : left), ...right]);
}

// ───────────────────────────────────────────────────────

test.describe('SBH-2327 รายการหัตถการเทียบกับ Treatment Note', () => {
  const ORDERED = process.env.SBH2327_ORDERED === '1' || process.env.SBH2327_RECORDED === '1';
  const RECORDED = process.env.SBH2327_RECORDED === '1';

  /** ผู้ป่วยของเทส: ใช้รายเดิมจาก env หรือสร้าง AUTO ใหม่ */
  async function prepare(page: Page, key: 'A' | 'B' | 'C' | 'D', r: ReturnType<typeof makeRunner>): Promise<Patient | undefined> {
    await useExistingOrderLayout(page);
    page.on('response', async (res) => {
      if (!isGql(res.url()) || !/query ActivityTaskItems|query ActivityTasks/.test(res.request().postData() ?? '')) return;
      const m = (await res.text().catch(() => '')).match(/"(activityTaskItems|activityTasks)":\{"metadata":\{[^}]*"totalCount":(\d+)/);
      if (m) console.log(`    [API] ${m[1]} totalCount ${m[2]}`);
    });
    const [hn, vn, en] = (process.env[`SBH2327_${key}`] ?? '').split(',');
    if (hn) {
      r.note(`ผู้ป่วย ${key}`, `ผู้ป่วยเดิม HN ${hn} · ${vn} · EN ${en}`);
      return { hn, vn, en };
    }
    let p: Patient | undefined;
    await r.soft(`เตรียม: ผู้ป่วย ${key} AUTO ใหม่ Walk-in สิทธิ UC`, async () => {
      const c = await createPatient(page, `Act2327${key}`);
      p = c;
      r.note(`ผู้ป่วย ${key}`, `${c.name} · HN ${c.hn} · ${c.vn} · EN ${c.en} · ${CLINIC.option} · สิทธิ UC`);
      console.log(`    ทำต่อกับรายเดิม: SBH2327_${key}=${c.hn},${c.vn},${c.en}`);
    });
    return p;
  }

  test('ผู้ป่วย A: TC-001 · 002 · 006 (ทำแผล 1 รายการ)', { tag: [...tags(1, 2, 6), '@SBH-2327-A'] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const r = makeRunner(page);
    const p = await prepare(page, 'A', r);
    if (!p) return r.finish();
    const V1: Plan = { item: ITEM.wound, hh: '09', mm: '10', note: 't1', perf: 'other' };
    const V2: Plan = { ...V1, hh: '10', mm: '25', note: 't1 แก้ไข' };

    await startClip(page, 'TC-001');
    const ok1 = ORDERED || (await r.soft(`${TC(1)} ขั้น 1 สั่ง ${ITEM.wound.code} แล้วส่งคำสั่ง (Sign)`, async () => {
      await gotoEmr(page, p);
      await focusCpoe(page);
      await addProcedure(page, ITEM.wound.code, { remark: 'แขนซ้าย' });
      await sign(page);
      await markEvidence(expected(cpoeRow(page, ITEM.wound.code).first(), 'ส่งคำสั่งแล้ว'));
    }));
    if (!ok1) return r.finish();
    const ok2 = RECORDED || (await r.soft(`${TC(1)} ขั้น 2 Check-in แล้วบันทึกหัตถการ Note t1`, async () => checkInAndRecord(page, p, [V1])));
    if (!ok2) return r.finish();
    await r.soft(`${TC(1)} ขั้น 3 หัตถการแสดงทั้ง 2 หน้า`, async () => {
      await openTaskList(page, p);
      const { rows } = await compareLists(page, 'TC-001 หัตถการที่บันทึกแล้ว', [V1], r.note);
      assertRows(rows);
    });

    await startClip(page, 'TC-002');
    await r.soft(`${TC(2)} ขั้น 2–3 รายละเอียดตรงกันทั้ง 2 หน้า`, async () => {
      await openTaskList(page, p);
      await compareDetail(page, 'TC-002', V1, r.note);
    });

    await startClip(page, 'TC-006');
    const ok6 = await r.soft(`${TC(6)} ขั้น 2 แก้ Note และเวลาทำหัตถการ`, async () => {
      await gotoActivityRoom(page, ROOM_ALL);
      await clearClinicFilter(page);
      await fillAndSave(page, await openRecord(page, p.hn, ITEM.wound, 'บันทึกแล้ว'), V2);
    });
    if (ok6)
      await r.soft(`${TC(6)} ขั้น 3 ทั้ง 2 หน้าแสดงค่าล่าสุดตรงกัน`, async () => {
        await openTaskList(page, p);
        await compareDetail(page, 'TC-006', V2, r.note, V1);
      });
    await startClip(page, 'จบ');
    r.finish();
  });

  test('ผู้ป่วย B: TC-003 (3 หัตถการ)', { tag: [...tags(3), '@SBH-2327-B'] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const r = makeRunner(page);
    const p = await prepare(page, 'B', r);
    if (!p) return r.finish();
    const plans: Plan[] = [
      { item: ITEM.wound, hh: '09', mm: '10', note: 't1' },
      { item: ITEM.neb, hh: '09', mm: '20', note: 't2' },
      { item: ITEM.im, hh: '09', mm: '30', note: 't3' },
    ];
    await startClip(page, 'TC-003');
    const ok1 = ORDERED || (await r.soft(`${TC(3)} ขั้น 1 สั่ง 3 หัตถการ แล้วส่งคำสั่ง (Sign)`, async () => {
      await gotoEmr(page, p);
      await focusCpoe(page);
      for (const v of plans) await addProcedure(page, v.item.code);
      await sign(page);
      await markEvidence(...plans.map((v, i) => (i ? cpoeRow(page, v.item.code).first() : expected(cpoeRow(page, v.item.code).first(), 'ส่งคำสั่งแล้ว 3 รายการ'))));
    }));
    if (!ok1) return r.finish();
    const ok2 = RECORDED || (await r.soft(`${TC(3)} ขั้น 2 Check-in แล้วบันทึกครบ 3 รายการ`, async () => checkInAndRecord(page, p, plans)));
    if (!ok2) return r.finish();
    await r.soft(`${TC(3)} ขั้น 3 ทั้ง 2 หน้ามีครบ 3 รายการ`, async () => {
      await openTaskList(page, p);
      const { rows } = await compareLists(page, 'TC-003 บันทึก 3 หัตถการ', plans, r.note);
      assertRows(rows);
    });
    await startClip(page, 'จบ');
    r.finish();
  });

  test('ผู้ป่วย C: TC-004 (ไม่ Sign)', { tag: [...tags(4), '@SBH-2327-C'] }, async ({ page }) => {
    test.setTimeout(1_200_000);
    const r = makeRunner(page);
    const p = await prepare(page, 'C', r);
    if (!p) return r.finish();
    const it = ITEM.curet;
    await startClip(page, 'TC-004');
    const ok1 = ORDERED || (await r.soft(`${TC(4)} ขั้น 1 เพิ่ม ${it.code} ลงตะกร้า ไม่กดส่งคำสั่ง`, async () => {
      await gotoEmr(page, p);
      await focusCpoe(page);
      await addProcedure(page, it.code);
      await expect(page.getByRole('main').getByText('บันทึกแล้ว', { exact: true }).first()).toBeVisible({ timeout: 30_000 }).catch(() => undefined);
      await markEvidence(expected(cpoeRow(page, it.code).first(), 'อยู่ในตะกร้า ยังไม่ส่งคำสั่ง'));
    }));
    if (!ok1) return r.finish();
    await r.soft(`${TC(4)} ขั้น 2–3 ทั้ง 2 หน้าไม่มี ${it.name}`, async () => {
      await openTaskList(page, p);
      const panel = procPanel(page);
      const emptyL = panel.getByText('ไม่มีข้อมูล', { exact: true }).filter({ visible: true }).first();
      const tasks = (await dataRows(page).count()) ? await readTasks(page) : [];
      await openTreatmentNote(page);
      const notes = await readNotes(page);
      const emptyR = drawer(page).getByText(/ไม่มีข้อมูล|ไม่พบ|No data/i).filter({ visible: true }).first();
      const draft = await cpoeRow(page, it.code).count();
      r.note('TC-004', `รายการหัตถการ ${tasks.length} · Treatment Note ${notes.length} · แถวในตะกร้าหลังโหลดหน้าใหม่ ${draft} · ข้อความ Treatment Note: ${squash(await drawer(page).innerText()).slice(0, 200)}`);
      const has = (l: { name: string }[]) => (l.some((x) => x.name.includes(it.name)) ? 'มี' : 'ไม่มี');
      const rows: CompareRow[] = [
        { label: it.name, values: [has(tasks), has(notes), 'ไม่มีทั้ง 2 หน้า'], same: has(tasks) === 'ไม่มี' && has(notes) === 'ไม่มี' },
        { label: 'จำนวนรายการ', values: [`${tasks.length}`, `${notes.length}`, '0 (ผู้ป่วยใหม่)'], same: tasks.length === 0 && notes.length === 0 },
      ];
      await showCompareTable(page, 'TC-004 หัตถการที่ยังไม่ Sign', ['รายการหัตถการ', 'Treatment Note', 'Expected'], rows, { side: 'bottom' });
      const marks = [];
      if (await emptyL.count()) marks.push(expected(await textBox(emptyL), 'ไม่มีขูดรักษาแผล'));
      if (await emptyR.count()) marks.push(expected(await textBox(emptyR), 'ไม่มีขูดรักษาแผล'));
      await markEvidence(...marks);
      await resultShot(page, 'TC-004 ไม่แสดงทั้ง 2 หน้า', rows);
      await hideCompareTable(page);
      assertRows(rows);
    });
    await r.soft(`${TC(4)} ยืนยัน Order ยังอยู่ในตะกร้า (ไม่ Sign)`, async () => {
      await drawer(page).getByRole('button', { name: 'ปิด' }).click();
      await focusCpoe(page);
      const row = cpoeRow(page, it.code).first();
      if (!(await row.isVisible().catch(() => false))) await page.getByRole('main').getByRole('tab', { name: /Investigate/ }).click().catch(() => undefined);
      await expect(row, 'Order ต้องยังอยู่ในตะกร้า').toBeVisible({ timeout: 20_000 });
      await markEvidence(expected(row, 'ยังอยู่ในตะกร้า ไม่ Sign'));
    });
    await startClip(page, 'จบ');
    r.finish();
  });

  test('ผู้ป่วย D: TC-005 (ทำแผล 2 Order)', { tag: [...tags(5), '@SBH-2327-D'] }, async ({ page }) => {
    test.setTimeout(1_800_000);
    const r = makeRunner(page);
    const p = await prepare(page, 'D', r);
    if (!p) return r.finish();
    const plans: Plan[] = [
      { item: ITEM.wound, hh: '09', mm: '10', note: 'ครั้งที่ 1' },
      { item: ITEM.wound, hh: '11', mm: '40', note: 'ครั้งที่ 2' },
    ];
    await startClip(page, 'TC-005');
    const ok1 = ORDERED || (await r.soft(`${TC(5)} ขั้น 1 สั่ง ${ITEM.wound.code} 2 ครั้ง คนละ Order`, async () => {
      await gotoEmr(page, p);
      await focusCpoe(page);
      for (let i = 1; i <= 2; i++) {
        await addProcedure(page, ITEM.wound.code);
        await sign(page);
        await expect(cpoeRow(page, ITEM.wound.code), `ส่งคำสั่งครั้งที่ ${i}`).toHaveCount(i, { timeout: 30_000 });
      }
      await markEvidence(expected(cpoeRow(page, ITEM.wound.code).first(), 'ส่งคำสั่งแล้ว 2 Order'), cpoeRow(page, ITEM.wound.code).nth(1));
    }));
    if (!ok1) return r.finish();
    const ok2 = RECORDED || (await r.soft(`${TC(5)} ขั้น 2 Check-in แล้วบันทึกทั้ง 2 ครั้ง`, async () => checkInAndRecord(page, p, plans)));
    if (!ok2) return r.finish();
    await r.soft(`${TC(5)} ขั้น 3 ทั้ง 2 หน้ามีครบ 2 ครั้ง`, async () => {
      await openTaskList(page, p);
      const { rows } = await compareLists(page, 'TC-005 หัตถการเดียวกัน 2 ครั้ง', plans, r.note);
      assertRows(rows);
    });
    await startClip(page, 'จบ');
    r.finish();
  });
});
