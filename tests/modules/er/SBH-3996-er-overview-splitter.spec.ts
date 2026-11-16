import type { Browser, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { physicianNoteIllness, startPhysicianNote, waitPhysicianNoteForm } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, restartVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { recordNotices } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3996 [ER] [Overview] เพิ่ม Splitter ที่ คัดกรอง + Overview
// ชุด EXE SBH-4080 → HPY SBH-4081 (TC-001–003) · EDG SBH-4082 (TC-004–009)
// TC → Issue: 001=4084 · 002=4085 · 003=4087 · 004=4089 · 005=4091 · 006=4092 · 007=4094 · 008=4096 · 009=4098
// 1 เทส = 1 ผู้ป่วย (R9) · ผู้ป่วย AUTO ใหม่ (R10) ลงทะเบียน + คัดกรอง Non-Trauma ESI 3 / Urgency ด้วยหน้าหลัก (Super_User) ·
// TC-001–008 ในหน้าต่าง Nurse (Test Step: user พยาบาล ER) · TC-009 ในหน้าต่าง Doctor · คลิป 1 ไฟล์ต่อ 1 TC (R61) · TC ที่ไม่ผ่านไม่หยุดเทส (soft) · ไม่ปิด Visit (R11)
// หน้าจอ (dev-x 12 พ.ย. 2026 · index-BjX8h_m7.js · สำรวจด้วย _explore-3996): หน้า Overview = [class*=_overview_] > .ant-splitter (แนวนอน) 2 แผง
//   ซ้าย "Clinical Summary" + ประวัติการคัดกรอง + ฟอร์มคัดกรอง ER · ขวา "Clinical Information" / ER Physician Note · ตั้งต้น 50/50 (911 / 911 ที่ 1920px)
//   ตัวลาก .ant-splitter-bar-dragger (กว้าง 6px · cursor col-resize) · ขั้นต่ำแผงละ ~547px · โหลดหน้าใหม่กลับ 50/50
//   หน้าต่าง ≤ 960px: [class*=_overview_] ได้ class _stacked_ → แผงเรียงบน-ล่าง + ตัวลาก 0×0 (1024px ยังซ้าย-ขวา)
// ทำต่อรายเดิม: SBH3996_VISIT=HN,VN,EN (ผู้ป่วยที่คัดกรองแล้ว) · SBH3996_ONLY=TC-001,TC-007 = เล่นเฉพาะ TC
// รัน (dev-x): npx playwright test --headed --grep "@SBH-3996( |$)"
// รัน (SBH Prod · ผู้ใช้อนุญาต 1 ราย แล้วปิด Visit): npm run card:prod -- --headed --grep "@SBH-3996( |$)" · ปิด Visit: SBH3996_VISIT=HN,VN,EN --grep "@SBH-3996-CLOSE"
//   Prod ยังไม่มีตัวแก้ (13 พ.ย. 2026) → โหมด splitOn = false เก็บหลักฐานว่าไม่มี Splitter (ผู้ใช้เลือก "รันเก็บหลักฐาน + Fail")

const ISSUE: Record<number, string> = { 1: 'SBH-4084', 2: 'SBH-4085', 3: 'SBH-4087', 4: 'SBH-4089', 5: 'SBH-4091', 6: 'SBH-4092', 7: 'SBH-4094', 8: 'SBH-4096', 9: 'SBH-4098' };
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const meta = { tag: ['@SBH-3996', ...ALL.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-3996'), ...ALL.map((n) => linear(ISSUE[n]))] };

const WIDE = { width: 1920, height: 1080 };
const NARROW = { width: 960, height: 1080 };
const DRAG = 200;
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);
const only = () => process.env.SBH3996_ONLY?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const px = (n: number) => `${Math.round(n)} px`;

// ------------------------------------------------------------------------------------------------
// เตรียมผู้ป่วย (หน้าหลัก Super_User)
async function pickZone(page: Page, zone: string) {
  const button = erTriagePanel(page).locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
}

async function preparePatient(page: Page, say: (t: string, d: string) => void): Promise<ErVisit> {
  const env = process.env.SBH3996_VISIT?.split(',');
  if (env?.length === 3) {
    const v = { hn: env[0], vn: env[1], en: env[2] };
    say('ผู้ป่วย ER 1', `ใช้รายเดิม HN ${v.hn} · ${v.vn} · ${v.en}`);
    return v;
  }
  return test.step('เตรียมข้อมูล: ผู้ป่วย ER 1 AUTO ใหม่ + คัดกรอง Non-Trauma ESI 3 / Urgency', async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient('Split');
    const visit = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    say('ผู้ป่วย ER 1', `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    const panel = erTriagePanel(page);
    await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first())).toBeEditable({ timeout: 120_000 });
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
    await pickZone(page, 'Urgency');
    const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
    await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en} (ESI 3 · Urgency)`);
    await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน Urgency`);
    await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ').catch(() => undefined);
    return visit;
  });
}

// ------------------------------------------------------------------------------------------------
// หน้าต่างของบัญชีอื่น (context แยก · อัดวิดีโอ video-<role>.webm)
async function openAs(browser: Browser, role: 'Nurse' | 'Doctor'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: WIDE, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(recordNotices);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, role);
  return page;
}
async function closeWin(page: Page | undefined) {
  if (!page) return;
  await hideCompareTable(page).catch(() => undefined);
  await finishVideo(page).catch(() => undefined);
  await page.context().close().catch(() => undefined);
}

// ------------------------------------------------------------------------------------------------
// หน้า Overview
const overview = (page: Page) => page.getByRole('main').locator('[class*="_overview_"]').first();
const splitter = (page: Page) => overview(page).locator(':scope > .ant-splitter').first();
const panel = (page: Page, i: 0 | 1) => splitter(page).locator(':scope > .ant-splitter-panel').nth(i);
const dragger = (page: Page) => splitter(page).locator(':scope > .ant-splitter-bar .ant-splitter-bar-dragger').first();
// SBH Prod 13 พ.ย. 2026 (index-B0kdRxf5.js) ยังไม่มีตัวแก้ — หน้า Overview ไม่มี .ant-splitter / [class*=_overview_] →
// splitOn = false: หา 2 แผงจากหัวคัดกรอง ER + หัว ER Physician Note (บรรพบุรุษร่วมชั้นใกล้สุด) แล้วลองลากที่รอยต่อด้วยเมาส์จริง (ผู้ใช้เลือก "รันเก็บหลักฐาน + Fail")
let splitOn = true;
const summaryHead = (page: Page) => panel(page, 0).getByText('Clinical Summary', { exact: true }).first();
const triageHead = (page: Page) =>
  splitOn ? panel(page, 0).getByRole('heading', { name: /คัดกรอง ER/ }).first() : erTriagePanel(page).getByRole('heading', { name: /คัดกรอง ER|การคัดกรองครั้งใหม่/ }).first();
const noteHead = (page: Page) =>
  (splitOn ? panel(page, 1) : page.getByRole('main')).getByRole('heading', { name: 'ER Physician Note', exact: true }).first();

type Layout = { stacked: boolean; p0: DOMRect; p1: DOMRect; bar: { w: number; h: number; x: number; visible: boolean; cursor: string }; vw: number; pageScrollX: boolean; gy?: number };
/** โหมดไม่มี Splitter: 2 แผง = ลูกของบรรพบุรุษร่วมที่ครอบหัวคัดกรอง ER กับหัว ER Physician Note · bar.x = กลางรอยต่อ · cursor = ที่รอยต่อ */
async function looseLayout(page: Page): Promise<Layout> {
  const t = await triageHead(page).elementHandle({ timeout: 30_000 });
  const n = await noteHead(page).elementHandle({ timeout: 30_000 });
  return page.evaluate((els) => {
    const [t, n] = els as Element[];
    const chain = (e: Element) => { const a: Element[] = []; for (let x: Element | null = e; x; x = x.parentElement) a.push(x); return a; };
    const nn = new Set(chain(n));
    const lca = chain(t).find((x) => nn.has(x))!;
    const childOf = (e: Element) => { let x = e; while (x.parentElement && x.parentElement !== lca) x = x.parentElement; return x; };
    const a = childOf(t).getBoundingClientRect();
    const b = childOf(n).getBoundingClientRect();
    const rect = (x: DOMRect) => ({ x: x.x, y: x.y, width: x.width, height: x.height, top: x.top, left: x.left, right: x.right, bottom: x.bottom }) as DOMRect;
    const sideBySide = a.right <= b.left + 1 && Math.abs(a.top - b.top) < 40;
    const gx = sideBySide ? (a.right + b.left) / 2 : 0;
    const top = Math.max(a.top, b.top, 0);
    const gy = Math.min(top + 250, Math.max(top + 20, (top + Math.min(a.bottom, b.bottom, innerHeight)) / 2));
    const hit = sideBySide ? document.elementFromPoint(gx, gy) : null;
    return {
      stacked: !sideBySide,
      p0: rect(a),
      p1: rect(b),
      bar: { w: 0, h: 0, x: gx, visible: false, cursor: hit ? getComputedStyle(hit).cursor : '-' },
      vw: document.documentElement.clientWidth,
      pageScrollX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      gy,
    };
  }, [t, n]);
}
/** กรอบตรงรอยต่อ 2 แผง (โหมดไม่มี Splitter) — div โปร่งใส position fixed ให้ markEvidence ตีกรอบได้ */
async function gapBox(page: Page): Promise<Locator> {
  const l = await layout(page);
  await page.evaluate(({ x, y }) => {
    let d = document.getElementById('sbh3996-gap');
    if (!d) { d = document.createElement('div'); d.id = 'sbh3996-gap'; document.body.appendChild(d); }
    Object.assign(d.style, { position: 'fixed', left: `${x - 22}px`, top: `${y - 70}px`, width: '44px', height: '140px', pointerEvents: 'none', zIndex: '1' });
  }, { x: l.bar.x || l.vw / 2, y: l.gy ?? 400 });
  return page.locator('#sbh3996-gap');
}
/** กรอบ Expected ที่ Splitter — ไม่มี Splitter = กรอบที่รอยต่อ + ป้าย "<ที่ต้องการ> · จริง: ไม่มี Splitter" */
async function splitMark(page: Page, note: string) {
  return splitOn ? expected(dragger(page), note) : expected(await gapBox(page), 'Splitter · จริง: ไม่มี Splitter');
}
async function dragMark(page: Page, note: string) {
  return splitOn ? clicked(dragger(page), note) : clicked(await gapBox(page), `${note} (ที่รอยต่อ 2 แผง)`);
}
const splitRow = (l: Layout, label = 'Splitter บนหน้า Overview'): CompareRow =>
  ({ label, values: ['มี', l.bar.visible ? 'มี' : 'ไม่มี (ไม่มี .ant-splitter / ตัวลาก)'], same: l.bar.visible });

async function layout(page: Page): Promise<Layout> {
  if (!splitOn) return looseLayout(page);
  return overview(page).evaluate((ov) => {
    const sp = ov.querySelector(':scope > .ant-splitter')!;
    const [a, b] = [...sp.querySelectorAll(':scope > .ant-splitter-panel')] as HTMLElement[];
    const d = sp.querySelector(':scope > .ant-splitter-bar .ant-splitter-bar-dragger') as HTMLElement | null;
    const r = d?.getBoundingClientRect();
    const cs = d ? getComputedStyle(d) : null;
    const rect = (e: Element) => { const x = e.getBoundingClientRect(); return { x: x.x, y: x.y, width: x.width, height: x.height, top: x.top, left: x.left, right: x.right, bottom: x.bottom } as DOMRect; };
    return {
      stacked: /_stacked_/.test(ov.className),
      p0: rect(a),
      p1: rect(b),
      bar: { w: r?.width ?? 0, h: r?.height ?? 0, x: (r?.x ?? 0) + (r?.width ?? 0) / 2, visible: !!r && r.width > 0 && r.height > 0 && cs?.display !== 'none' && cs?.visibility !== 'hidden', cursor: cs?.cursor ?? '-' },
      vw: document.documentElement.clientWidth,
      pageScrollX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    };
  });
}
const side = (l: Layout) => !l.stacked && l.p0.right <= l.p1.left + 1 && Math.abs(l.p0.top - l.p1.top) < 2;

/** Test Step 1–2: เมนู ห้องฉุกเฉิน → กด Patient Card → หน้า Overview (ไม่เห็นการ์ดใน 60 วิ → เปิดด้วย URL + จดไว้) */
async function openFromBoard(page: Page, visit: ErVisit, say: (t: string, d: string) => void) {
  await gotoErDashboard(page);
  const card = page.getByRole('main').locator('div').filter({ has: page.getByText(`HN: ${visit.hn}`, { exact: true }) }).filter({ hasText: /รอ|ESI|คัดกรอง/ }).last();
  if (await card.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false)) {
    await card.scrollIntoViewIfNeeded();
    const target = card.getByText(`HN: ${visit.hn}`, { exact: true });
    await markEvidence(clicked(target, 'Patient Card'));
    await snapEvidence(page, `ก่อนกด — Patient Card ${visit.hn}`);
    await clearEvidenceMarks(page);
    await target.click();
    await expect(page.getByRole('main').getByText(`HN ${visit.hn}`, { exact: true }).first(), 'ต้องเปิดหน้าผู้ป่วย').toBeVisible({ timeout: 90_000 });
  } else {
    say('หมายเหตุ', `ไม่เห็นการ์ด HN ${visit.hn} บน ER Dashboard ใน 60 วิ → เปิดหน้าผู้ป่วยด้วย URL`);
    await gotoVisit(page, visit);
  }
  await waitPanels(page, say);
}
/** Test Step 3: รอแผงคัดกรอง ER (ซ้าย) และแผง ER Physician Note (ขวา) โหลดครบ */
async function waitPanels(page: Page, say?: (t: string, d: string) => void) {
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'ER Physician Note', exact: true }).first(), 'ต้องมีแผง ER Physician Note').toBeVisible({ timeout: 150_000 });
  await page.waitForTimeout(2_000);
  splitOn = (await main.locator('.ant-splitter').count()) > 0;
  // หน้าต่าง Doctor เห็นฟอร์มคัดกรองแบบอ่านอย่างเดียว (ไม่มีปุ่มระดับความเร่งด่วน) → erTriagePanel ใช้เฉพาะโหมดไม่มี Splitter (SBH Prod 13 พ.ย. รอบแรก TC-009 ล้มที่นี่)
  if (!splitOn) await expect(erTriagePanel(page), 'ต้องมีฟอร์มคัดกรอง ER').toBeVisible({ timeout: 150_000 });
  if (splitOn) {
    await expect(splitter(page), 'หน้า Overview ต้องมี Splitter').toBeVisible({ timeout: 120_000 });
    await expect(summaryHead(page), 'แผงซ้ายต้องมี Clinical Summary').toBeVisible({ timeout: 120_000 });
  } else {
    const app = await page.evaluate(() => [...document.scripts].map((s) => s.src.match(/index-[\w-]+\.js/)?.[0]).find(Boolean) ?? '-');
    say?.('ระบบไม่มี Splitter', `หน้า Overview ไม่มี .ant-splitter (ไฟล์แอป ${app}) → หาแผงจากหัวคัดกรอง ER / ER Physician Note แล้วลองลากที่รอยต่อ`);
  }
  await expect(triageHead(page), 'แผงซ้ายต้องมีฟอร์มคัดกรอง ER').toBeVisible({ timeout: 150_000 });
  await expect(noteHead(page), 'แผงขวาต้องมี ER Physician Note').toBeVisible({ timeout: 150_000 });
  await page.waitForTimeout(3_000);
  await page.mouse.move(700, 1000);
}

/** ลากตัวลากไปที่ x ปลายทาง (เมาส์จริง) */
async function dragTo(page: Page, toX: number) {
  let y: number;
  let fromX: number;
  if (splitOn) {
    const box = (await dragger(page).boundingBox())!;
    y = box.y + Math.min(400, box.height / 2);
    fromX = box.x + box.width / 2;
  } else {
    const l = await layout(page);
    y = l.gy ?? 400;
    fromX = l.bar.x || l.vw / 2;
  }
  await page.mouse.move(fromX, y);
  await page.mouse.down();
  await page.mouse.move((fromX + toX) / 2, y, { steps: 12 });
  await page.mouse.move(toX, y, { steps: 12 });
  await page.mouse.up();
  // ลากถึงขอบจอแล้วเมาส์ค้างบนแถบเมนูซ้าย / ขวาของแอป → เมนูกางทับแผง (รอบแรก TC-004 / 005) → ย้ายเมาส์มากลางจอให้เมนูหุบ
  const vw = page.viewportSize()?.width ?? 1920;
  await page.mouse.move(vw / 2, 1050, { steps: 5 });
  await page.waitForTimeout(1_200);
}
/** รอตำแหน่ง element นิ่ง (2 ครั้งติดกันห่าง 400ms ต่างไม่เกิน 1px · สูงสุด ~8 วิ) ก่อนตีกรอบ */
async function settle(target: Locator) {
  let prev = await target.boundingBox();
  for (let i = 0; i < 20; i++) {
    await target.page().waitForTimeout(400);
    const now = await target.boundingBox();
    if (prev && now && Math.abs(prev.y - now.y) <= 1 && Math.abs(prev.x - now.x) <= 1) return;
    prev = now;
  }
}
/** คืนตำแหน่งกลาง (50/50) ด้วยการลากกลับ — ไม่โหลดหน้า */
async function center(page: Page) {
  if (!splitOn) return;
  const l = await layout(page);
  const mid = (l.p0.left + l.p1.right) / 2;
  if (Math.abs(l.bar.x - mid) > 2) await dragTo(page, mid);
}

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3996 Splitter ระหว่างแผงคัดกรอง ER และ ER Physician Note บนหน้า Overview', () => {
  test.setTimeout(30 * 60_000);
  let wins: Page[] = [];
  test.afterEach(async () => {
    for (const p of wins) await closeWin(p);
    wins = [];
  });

  function runner(page: Page) {
    const r = makeRunner(page);
    const list = only();
    const run = (n: number) => !list || list.includes(tcId(n));
    const soft = (n: number, title: string, body: () => Promise<void>) =>
      !run(n) ? Promise.resolve(true) : r.soft(`${TC(n)} ${title}`, async () => {
        await body();
        await holdForClip(page, 1_500);
      });
    return { ...r, soft, run };
  }
  const compare = (page: Page, n: number, rows: CompareRow[], where: 'left' | 'right' | 'bottom' = 'bottom') =>
    showCompareTable(page, `${ISSUE[n]} ${tcId(n)}`, ['Expected', 'หน้าจอ'], rows, { side: where });
  const reset = async (page: Page) => {
    await hideCompareTable(page).catch(() => undefined);
    await clearEvidenceMarks(page).catch(() => undefined);
  };

  test('ผู้ป่วย ER 1 (Non-Trauma ESI 3 / Urgency): TC-001–009', meta, async ({ page, browser }) => {
    const main = makeRunner(page);
    const visit = await preparePatient(page, main.note);
    console.log(`  ผู้ป่วย: HN ${visit.hn} · ${visit.vn} · ${visit.en}`);

    // ============================== หน้าต่าง Nurse (TC-001–008) ==============================
    const nurse = await openAs(browser, 'Nurse');
    wins.push(nurse);
    const R = runner(nurse);
    R.note('ผู้ป่วยที่ใช้', `ER 1 · HN ${visit.hn} · ${visit.vn} · ${visit.en} · Non-Trauma ESI 3 / Urgency`);
    let opened = false;
    const ensureOpen = async () => {
      if (opened) return;
      await openFromBoard(nurse, visit, R.note);
      opened = true;
    };
    let initial: Layout | undefined;

    // ---------------- TC-001 แสดง Splitter ----------------
    await startClip(nurse, tcId(1));
    await R.soft(1, 'แสดง Splitter ระหว่างแผงคัดกรอง ER และแผง ER Physician Note บนหน้า Overview', async () => {
      await ensureOpen();
      await restartVideo(nurse);
      initial = await layout(nurse);
      R.note('TC-001 ตำแหน่งตั้งต้น', `แผงซ้าย ${px(initial.p0.width)} · แผงขวา ${px(initial.p1.width)} · ตัวลาก x ${px(initial.bar.x)} · cursor ${initial.bar.cursor}`);
      await triageHead(nurse).scrollIntoViewIfNeeded().catch(() => undefined);
      if (splitOn) await dragger(nurse).hover();
      else { const g = await layout(nurse); await nurse.mouse.move(g.bar.x || g.vw / 2, g.gy ?? 400, { steps: 5 }); }
      await nurse.waitForTimeout(600);
      const l = await layout(nurse);
      const hasTriage = await triageHead(nurse).isVisible();
      const hasNote = await noteHead(nurse).isVisible();
      const rows: CompareRow[] = [
        { label: 'Splitter คั่นกลาง 2 แผง', values: ['มี', l.bar.visible && side(l) && l.bar.x >= l.p0.right - 4 && l.bar.x <= l.p1.left + 4 ? `มี (x ${px(l.bar.x)})` : 'ไม่มี'], same: l.bar.visible && side(l) && l.bar.x >= l.p0.right - 4 && l.bar.x <= l.p1.left + 4 },
        { label: 'แผงซ้าย', values: ['คัดกรอง ER', hasTriage ? `Clinical Summary + คัดกรอง ER (${px(l.p0.width)})` : '(ไม่พบฟอร์มคัดกรอง)'], same: hasTriage },
        { label: 'แผงขวา', values: ['ER Physician Note', hasNote ? `ER Physician Note (${px(l.p1.width)})` : '(ไม่พบ)'], same: hasNote },
        { label: 'เคอร์เซอร์ที่ Splitter', values: ['ลากซ้าย-ขวา (col-resize)', l.bar.cursor], same: /col-resize|ew-resize/.test(l.bar.cursor) },
      ];
      await compare(nurse, 1, rows);
      await markEvidence(
        await splitMark(nurse, 'Splitter · cursor col-resize'),
        expected(triageHead(nurse), 'แผงซ้าย คัดกรอง ER'),
        expected(noteHead(nurse), 'แผงขวา ER Physician Note'),
      );
      expect(bad(rows)).toEqual([]);
    });

    // ---------------- TC-002 / 003 ลากขวา / ซ้าย ----------------
    for (const [n, dir] of [[2, 1], [3, -1]] as const) {
      await reset(nurse);
      await ensureOpen();
      await center(nurse);
      await startClip(nurse, tcId(n));
      const title = dir > 0 ? 'ลาก Splitter ไปทางขวาเพื่อขยายแผงคัดกรอง ER' : 'ลาก Splitter ไปทางซ้ายเพื่อขยายแผง ER Physician Note';
      await R.soft(n, title, async () => {
        const before = await layout(nurse);
        R.note(`${tcId(n)} ก่อนลาก`, `แผงซ้าย ${px(before.p0.width)} · แผงขวา ${px(before.p1.width)}`);
        await markEvidence(await dragMark(nurse, dir > 0 ? `ลากไปขวา ~${DRAG}px` : `ลากไปซ้าย ~${DRAG}px`));
        await snapEvidence(nurse, `ก่อนลาก — ${tcId(n)}`);
        await clearEvidenceMarks(nurse);
        await dragTo(nurse, before.bar.x + dir * DRAG);
        const after = await layout(nurse);
        const d0 = after.p0.width - before.p0.width;
        const d1 = after.p1.width - before.p1.width;
        const grow = dir > 0 ? d0 : d1;
        const shrink = dir > 0 ? d1 : d0;
        const rows: CompareRow[] = [
          splitRow(before),
          { label: dir > 0 ? 'แผงคัดกรอง ER (ซ้าย)' : 'แผง ER Physician Note (ขวา)', values: ['กว้างขึ้น', `${px((dir > 0 ? before.p0 : before.p1).width)} → ${px((dir > 0 ? after.p0 : after.p1).width)} (+${Math.round(grow)})`], same: grow > DRAG * 0.8 },
          { label: dir > 0 ? 'แผง ER Physician Note (ขวา)' : 'แผงคัดกรอง ER (ซ้าย)', values: ['แคบลงตามระยะที่ลาก', `${px((dir > 0 ? before.p1 : before.p0).width)} → ${px((dir > 0 ? after.p1 : after.p0).width)} (${Math.round(shrink)})`], same: shrink < -DRAG * 0.8 && Math.abs(grow + shrink) <= 2 },
          { label: 'ระยะที่ลาก', values: [`~${DRAG} px`, px(Math.abs(after.bar.x - before.bar.x))], same: Math.abs(Math.abs(after.bar.x - before.bar.x) - DRAG) <= 20 },
          { label: '2 แผงไม่ทับกัน', values: ['ไม่ทับ', side(after) ? 'ไม่ทับ (อยู่ซ้าย-ขวา)' : 'ทับ / เรียงบน-ล่าง'], same: side(after) },
          { label: 'เลื่อนแนวนอนทั้งหน้า', values: ['ไม่มี', after.pageScrollX ? 'มี' : 'ไม่มี'], same: !after.pageScrollX },
        ];
        await compare(nurse, n, rows);
        await markEvidence(
          ...(splitOn
            ? [
                expected(dir > 0 ? triageHead(nurse) : noteHead(nurse), `กว้างขึ้น +${Math.round(grow)}px`),
                expected(dir > 0 ? noteHead(nurse) : triageHead(nurse), `แคบลง ${Math.round(shrink)}px`),
              ]
            : [
                await splitMark(nurse, ''),
                expected(dir > 0 ? triageHead(nurse) : noteHead(nurse), `กว้างขึ้น · จริง: ${grow >= 0 ? '+' : ''}${Math.round(grow)}px`),
              ]),
        );
        expect(bad(rows)).toEqual([]);
      });
    }

    // ---------------- TC-004 / 005 ลากสุดทาง ----------------
    for (const [n, dir] of [[4, -1], [5, 1]] as const) {
      await reset(nurse);
      await ensureOpen();
      await center(nurse);
      await startClip(nurse, tcId(n));
      const title = dir < 0 ? 'ตรวจสอบแผงคัดกรอง ER ไม่ยุบหายเมื่อลาก Splitter ไปทางซ้ายสุด' : 'ตรวจสอบแผง ER Physician Note ไม่ยุบหายเมื่อลาก Splitter ไปทางขวาสุด';
      await R.soft(n, title, async () => {
        const before = await layout(nurse);
        const edge = dir < 0 ? 5 : before.vw - 5;
        await markEvidence(await dragMark(nurse, dir < 0 ? 'ลากไปซ้ายสุด' : 'ลากไปขวาสุด'));
        await snapEvidence(nurse, `ก่อนลาก — ${tcId(n)}`);
        await clearEvidenceMarks(nurse);
        await dragTo(nurse, edge);
        const first = await layout(nurse);
        // ลากซ้ำไปทางเดิมอีกครั้ง — ต้องไม่เลื่อนต่อ (หยุดที่ขั้นต่ำ)
        await dragTo(nurse, edge);
        const after = await layout(nurse);
        const target = dir < 0 ? after.p0 : after.p1;
        const head = dir < 0 ? triageHead(nurse) : noteHead(nurse);
        await head.scrollIntoViewIfNeeded().catch(() => undefined);
        const headVisible = await head.isVisible();
        const name = dir < 0 ? 'แผงคัดกรอง ER (ซ้าย)' : 'แผง ER Physician Note (ขวา)';
        const rows: CompareRow[] = [
          splitRow(before),
          { label: 'Splitter ไปถึงขอบจอ', values: ['ไม่ถึง (หยุดที่ขั้นต่ำ)', `x ${px(after.bar.x)} (ขอบ ${px(edge)})`], same: Math.abs(after.bar.x - edge) > 50 },
          { label: 'ลากซ้ำไปทางเดิม', values: ['ไม่เลื่อนต่อ', Math.abs(after.bar.x - first.bar.x) <= 2 ? 'ไม่เลื่อนต่อ' : `เลื่อน ${px(after.bar.x - first.bar.x)}`], same: Math.abs(after.bar.x - first.bar.x) <= 2 },
          { label: `ความกว้าง${name}`, values: ['ไม่ยุบเป็น 0', `${px((dir < 0 ? before.p0 : before.p1).width)} → ${px(target.width)}`], same: target.width > 100 },
          { label: `หัว${dir < 0 ? 'ฟอร์มคัดกรอง ER' : ' ER Physician Note'}`, values: ['ยังแสดง', headVisible ? 'แสดง' : 'ไม่แสดง'], same: headVisible },
        ];
        await compare(nurse, n, rows, dir < 0 ? 'right' : 'left');
        // กรอบที่ Splitter (เส้นสูงทั้งแนว) ตัดผ่านป้ายของหัวแผง (รอบแรก TC-005) → ตีกรอบเฉพาะหัวแผง · ตำแหน่ง Splitter อยู่ในตารางเทียบ
        await markEvidence(
          ...(splitOn
            ? [expected(head, `ยังแสดง · กว้าง ${px(target.width)} · Splitter หยุดที่ขั้นต่ำ`)]
            : [await splitMark(nurse, ''), expected(head, `Splitter หยุดที่ขั้นต่ำ · จริง: ไม่มี Splitter (แผงกว้าง ${px(target.width)} เท่าเดิม)`)]),
        );
        await holdForClip(nurse, 2_000); // รอบ 2: กรอบ + ตารางอยู่บนคลิป TC-005 แค่ ~1 วิ
        expect(bad(rows)).toEqual([]);
      });
    }

    // ---------------- TC-006 ไม่จำขนาดหลังโหลดหน้าใหม่ ----------------
    await reset(nurse);
    await ensureOpen();
    await center(nurse);
    await startClip(nurse, tcId(6));
    await R.soft(6, 'แสดงความกว้างแผงตามค่าตั้งต้นหลังโหลดหน้า Overview ใหม่', async () => {
      const base = initial ?? (await layout(nurse));
      R.note('TC-006 ค่าตั้งต้น (จดตอนเปิดหน้า)', `แผงซ้าย ${px(base.p0.width)} · แผงขวา ${px(base.p1.width)}`);
      const before = await layout(nurse);
      await markEvidence(await dragMark(nurse, `ลากไปขวา ~${DRAG}px`));
      await snapEvidence(nurse, 'ก่อนลาก — TC-006');
      await clearEvidenceMarks(nurse);
      await dragTo(nurse, before.bar.x + DRAG);
      const dragged = await layout(nurse);
      R.note('TC-006 หลังลาก', `แผงซ้าย ${px(dragged.p0.width)} · แผงขวา ${px(dragged.p1.width)}`);
      await snapEvidence(nurse, 'หลังลาก — ก่อนโหลดหน้าใหม่');
      await nurse.reload();
      await expect(nurse.getByRole('main').getByText(`HN ${visit.hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
      await waitPanels(nurse);
      const after = await layout(nurse);
      const moved = Math.abs(dragged.p0.width - before.p0.width) > 2;
      const rows: CompareRow[] = [
        splitRow(before),
        { label: 'แผงซ้าย', values: [`ค่าตั้งต้น ${px(base.p0.width)}`, `${px(after.p0.width)} (หลังลาก ${px(dragged.p0.width)})`], same: Math.abs(after.p0.width - base.p0.width) <= 2 },
        { label: 'แผงขวา', values: [`ค่าตั้งต้น ${px(base.p1.width)}`, `${px(after.p1.width)} (หลังลาก ${px(dragged.p1.width)})`], same: Math.abs(after.p1.width - base.p1.width) <= 2 },
        { label: 'ขนาดที่ลากไว้', values: ['ไม่ถูกจำ', !moved ? 'ลากไม่ได้ (ขนาดไม่เปลี่ยนตั้งแต่ก่อนโหลดใหม่)' : Math.abs(after.p0.width - dragged.p0.width) <= 2 ? 'ถูกจำ' : 'ไม่ถูกจำ'], same: moved && Math.abs(after.p0.width - dragged.p0.width) > 2 },
      ];
      await compare(nurse, 6, rows);
      if (splitOn) await markEvidence(expected(dragger(nurse), 'กลับค่าตั้งต้น'), expected(triageHead(nurse), `ซ้าย ${px(after.p0.width)}`), expected(noteHead(nurse), `ขวา ${px(after.p1.width)}`));
      else await markEvidence(await splitMark(nurse, ''), expected(triageHead(nurse), `ซ้าย ${px(after.p0.width)}`), expected(noteHead(nurse), `ขวา ${px(after.p1.width)}`));
      expect(bad(rows)).toEqual([]);
    });

    // ---------------- TC-007 จอแคบ ซ่อน Splitter ----------------
    await reset(nurse);
    await ensureOpen();
    await nurse.setViewportSize(WIDE);
    await startClip(nurse, tcId(7));
    await R.soft(7, 'ซ่อน Splitter เมื่อหน้าจอแคบจนแผงคัดกรอง ER และ ER Physician Note เรียงเป็นคอลัมน์เดียว', async () => {
      const before = await layout(nurse);
      await snapEvidence(nurse, `ก่อนย่อ — ${before.vw}px`);
      await nurse.setViewportSize(NARROW);
      await nurse.waitForTimeout(2_500);
      const l = await layout(nurse);
      // Prod รอบแรก: block center แล้วหัว ER Physician Note ไปอยู่ล่างจอหลังตารางเทียบ → เลื่อนหัวขึ้นบน (เห็นท้ายแผงคัดกรองเหนือหัว = เรียงบน-ล่าง)
      await noteHead(nurse).evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await nurse.mouse.wheel(0, -260);
      await nurse.waitForTimeout(800);
      await settle(noteHead(nurse));
      const rows: CompareRow[] = [
        splitRow(before, `Splitter ก่อนย่อจอ (${px(before.vw)})`),
        { label: 'ความกว้างหน้าต่าง', values: [`${NARROW.width} px (เรียงคอลัมน์เดียว)`, px(l.vw)], same: l.vw <= NARROW.width },
        { label: 'การเรียง 2 แผง', values: ['บน-ล่าง (คอลัมน์เดียว)', l.stacked && l.p1.top >= l.p0.bottom - 1 ? `บน-ล่าง (ขวาเริ่ม y ${px(l.p1.top)} ≥ ซ้ายจบ ${px(l.p0.bottom)})` : 'ซ้าย-ขวา'], same: l.stacked && l.p1.top >= l.p0.bottom - 1 },
        { label: 'Splitter', values: ['ไม่แสดง', l.bar.visible ? `แสดง (${px(l.bar.w)}×${px(l.bar.h)})` : `ไม่แสดง (${px(l.bar.w)}×${px(l.bar.h)})`], same: !l.bar.visible },
      ];
      // Prod: แผง ER Physician Note อยู่ท้ายหน้า เลื่อนขึ้นไม่ได้ → ตารางด้านล่างบังหัวแผง (รอบ 1 / 3) — วางตารางด้านขวา
      await compare(nurse, 7, rows, 'right');
      await settle(noteHead(nurse));
      await markEvidence(
        expected(
          noteHead(nurse),
          splitOn ? 'อยู่ใต้แผงคัดกรอง · ไม่มี Splitter' :`ซ่อน Splitter เมื่อจอแคบ · จริง: ไม่มี Splitter ตั้งแต่ก่อนย่อ · ${l.stacked ? 'เรียงบน-ล่าง' : 'ยังซ้าย-ขวา'}`,
        ),
      );
      expect(bad(rows)).toEqual([]);
    });
    await reset(nurse);
    await nurse.setViewportSize(WIDE);
    await nurse.waitForTimeout(2_000);

    // ---------------- TC-008 ข้อมูลที่กรอกค้างในฟอร์มคัดกรอง ----------------
    await startClip(nurse, tcId(8));
    await R.soft(8, 'ตรวจสอบข้อมูลที่กรอกค้างในฟอร์มคัดกรอง ER ไม่หายเมื่อย่อจอจนเรียงเป็นคอลัมน์เดียว', async () => {
      await ensureOpen();
      const tp = erTriagePanel(nurse);
      const named = tp.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').first();
      const field = (await named.count()) > 0 ? named : tp.locator('textarea:not([placeholder*="ความคิดเห็น"])').first();
      const placeholder = (await field.getAttribute('placeholder')) ?? '(ไม่มี placeholder)';
      const text = `SBH3996 ข้อมูลค้างคัดกรอง ${Date.now() % 100000}`;
      await field.scrollIntoViewIfNeeded();
      await field.click();
      await field.press('End');
      await field.pressSequentially(` ${text}`, { delay: 20 });
      const typed = await field.inputValue();
      await field.evaluate((el) => { (el as HTMLElement & { __sbh3996?: boolean }).__sbh3996 = true; });
      await markEvidence(filled(field, `กรอก (ไม่บันทึก): ${text}`));
      await snapEvidence(nurse, 'กรอกค้าง — ฟอร์มคัดกรอง 1920px');
      await clearEvidenceMarks(nurse);
      const pre = await layout(nurse);
      await nurse.setViewportSize(NARROW);
      await nurse.waitForTimeout(2_500);
      const l = await layout(nurse);
      await field.scrollIntoViewIfNeeded();
      const now = await field.inputValue();
      const same = await field.evaluate((el) => (el as HTMLElement & { __sbh3996?: boolean }).__sbh3996 === true).catch(() => false);
      R.note('TC-008 ช่องที่กรอก', `${placeholder} · ค่าก่อนย่อ "${typed}" · หลังย่อ "${now}" · องค์ประกอบเดิม ${same}`);
      const rows: CompareRow[] = [
        splitRow(pre, `Splitter ก่อนย่อจอ (${px(pre.vw)})`),
        { label: 'เรียงเป็นคอลัมน์เดียว', values: ['ใช่', l.stacked ? `ใช่ (${px(l.vw)})` : 'ไม่ใช่'], same: l.stacked },
        { label: `ข้อความในช่อง Present illness general (${placeholder})`, values: [`มี "${text}"`, now.includes(text) ? `มี "${text}"` : `ไม่มี (${now.slice(-40) || 'ว่าง'})`], same: now.includes(text) },
        { label: 'ช่องเดิม ไม่ถูกสร้างใหม่ (ข้อมูล)', values: ['-', same ? 'ช่องเดิม' : 'สร้างใหม่'], same: true },
      ];
      await compare(nurse, 8, rows, 'bottom');
      await markEvidence(expected(field, `ข้อความยังอยู่: ${text}`));
      expect(bad(rows)).toEqual([]);
    });
    await reset(nurse);
    await nurse.setViewportSize(WIDE);
    await nurse.waitForTimeout(1_500);
    // ผลของหน้าต่าง Nurse เก็บไว้ก่อน — TC-009 (Doctor) ยังเล่นต่อแม้ TC ก่อนหน้าไม่ผ่าน
    let nurseError = '';
    try { R.finish(); } catch (e) { nurseError = String(e).slice(0, 600); }
    await closeWin(nurse);
    wins = wins.filter((p) => p !== nurse);

    // ============================== หน้าต่าง Doctor (TC-009) ==============================
    if (!R.run(9)) {
      expect(nurseError, 'TC-001–008').toBe('');
      return;
    }
    const doc = await openAs(browser, 'Doctor');
    wins.push(doc);
    const D = runner(doc);
    await startClip(doc, tcId(9));
    await D.soft(9, 'ตรวจสอบข้อมูลที่กรอกค้างใน ER Physician Note ไม่หายเมื่อย่อจอจนเรียงเป็นคอลัมน์เดียว', async () => {
      await openFromBoard(doc, visit, D.note);
      await restartVideo(doc);
      await waitPhysicianNoteForm(doc);
      const field = physicianNoteIllness(doc);
      const text = `SBH3996 ข้อมูลค้าง Physician Note ${Date.now() % 100000}`;
      await field.scrollIntoViewIfNeeded();
      await startPhysicianNote(doc, visit, text);
      const typed = await field.inputValue();
      await field.evaluate((el) => { (el as HTMLElement & { __sbh3996?: boolean }).__sbh3996 = true; });
      await markEvidence(filled(field, `กรอก (ไม่บันทึก): ${text}`));
      await snapEvidence(doc, 'กรอกค้าง — Present Illness 1920px');
      await clearEvidenceMarks(doc);
      const pre = await layout(doc);
      await doc.setViewportSize(NARROW);
      await doc.waitForTimeout(2_500);
      const l = await layout(doc);
      await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await doc.waitForTimeout(600);
      const now = await field.inputValue();
      const same = await field.evaluate((el) => (el as HTMLElement & { __sbh3996?: boolean }).__sbh3996 === true).catch(() => false);
      D.note('TC-009 ช่อง Present Illness', `ค่าก่อนย่อ "${typed}" · หลังย่อ "${now}" · องค์ประกอบเดิม ${same}`);
      const rows: CompareRow[] = [
        splitRow(pre, `Splitter ก่อนย่อจอ (${px(pre.vw)})`),
        { label: 'เรียงเป็นคอลัมน์เดียว', values: ['ใช่', l.stacked ? `ใช่ (${px(l.vw)})` : 'ไม่ใช่'], same: l.stacked },
        { label: 'ข้อความในช่อง Present Illness', values: [`มี "${text}"`, now.includes(text) ? `มี "${text}"` : `ไม่มี (${now.slice(-40) || 'ว่าง'})`], same: now.includes(text) },
        { label: 'ช่องเดิม ไม่ถูกสร้างใหม่ (ข้อมูล)', values: ['-', same ? 'ช่องเดิม' : 'สร้างใหม่'], same: true },
      ];
      await compare(doc, 9, rows, 'bottom');
      await settle(field); // Prod รอบ 2: กรอบเยื้องลง ~30px เพราะช่องยังขยับหลังเลื่อน
      await markEvidence(expected(field, `ข้อความยังอยู่: ${text}`));
      expect(bad(rows)).toEqual([]);
    });
    await reset(doc);
    await doc.setViewportSize(WIDE);
    let docError = '';
    try { D.finish(); } catch (e) { docError = String(e).slice(0, 600); }
    expect({ nurse: nurseError, doctor: docError }, 'ขั้นที่ไม่ผ่าน').toEqual({ nurse: '', doctor: '' });
  });

  // SBH Prod: ผู้ใช้ตกลง "สร้าง 1 ราย แล้วปิด Visit" → หลังเก็บหลักฐานปิด Visit ด้วย --grep "@SBH-3996-CLOSE" + SBH3996_VISIT
  test('ปิด Visit ของผู้ป่วยใน SBH3996_VISIT ที่การเงิน', { tag: ['@SBH-3996-CLOSE'] }, async ({ page }) => {
    const [hn, vn, en] = (process.env.SBH3996_VISIT ?? '').split(',');
    test.skip(!hn || !vn, 'ต้องใส่ SBH3996_VISIT=<HN>,<VN>,<EN>');
    const closed = await closeVisitAtCashier(page, hn, vn);
    console.log(`    ปิด Visit HN ${hn} · ${vn} · ${en ?? '-'}: ${closed.result}`);
  });
});
