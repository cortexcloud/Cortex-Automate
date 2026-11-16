import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriageLevel, erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, restartVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { recordNotices } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH Prod (13 พ.ย. 2026 · R207 · ผู้ใช้อนุญาต "สร้าง 7 ราย แล้วปิด Visit"): ER1–ER7 สร้างใหม่ + จดลง mock-data/created-patients.md ·
//   ER8 = AUTO Badge3967N (SBH-3967 · HN 6904982 · คัดกรอง ESI 3 / Urgency 11:24 ก่อน deploy 17:29) อ่านอย่างเดียว ·
//   ท้ายงานปิด Visit ER1–ER7 ที่การเงิน: npm run card:prod -- --headed --grep "@SBH-3966-CLOSE"
const IS_PROD = SYSTEM === 'sbh-prod';

// SBH-3966 ปรับประวัติคัดกรอง ER: แสดง ESI และ Zone ใน section ระดับความเร่งด่วน
// ชุด EXE SBH-4016 → HPY SBH-4017 (TC-001–015) · EDG SBH-4018 (TC-016) · TC-001 = SBH-4019 … TC-016 = SBH-4034 (เลขต่อกัน)
// 1 เทส = 1 กลุ่มผู้ป่วย (R9) · ผู้ป่วย AUTO ใหม่ (R10) · ลงทะเบียน + คัดกรองตั้งต้นด้วยหน้าหลัก (Super_User) · TC ทำในหน้าต่าง Nurse (Test Step: user พยาบาล ER) ·
// คลิป 1 ไฟล์ต่อ 1 TC (R61 · clip-TC-0xx ของหน้าต่าง Nurse) · TC ที่ไม่ผ่านไม่หยุดเทส (soft) · ไม่ปิด Visit (R11 — ผู้ป่วย AUTO)
// หน้าจอ (dev-x 12 พ.ย. 2026 · index-CjGp3MZk.js · ErTriageForm-B4KwZhuC.js): ประวัติการคัดกรอง [class*=_triage-history-item_] ปุ่ม ดู / แก้ไข ·
//   ดู = ฟอร์มสลับเป็นโหมดอ่าน [class*=_assessment-view_]: แถวเวลา [class*=_assessment-meta_] (ป้ายประเภท · "เวลาที่ประเมิน: …" · "เวลาที่บันทึก: …") ·
//   section [class*=_level-view_] = <strong>ระดับความเร่งด่วน</strong> + "ESI n" + "โซน: <ชื่อ>" (locale th ใช้คำ "โซน" · en "Zone")
// ผู้ป่วยตาม "ข้อมูลตั้งต้น" ใน TC: ER1 1/Resuscitation · ER2 2/Urgency · ER3 3/Urgency · ER4 4/Observation · ER5 5/Observation ·
//   ER6 3/Urgency → คัดกรองซ้ำ 2/Resuscitation · ER7 4/Observation (TC-013 คัดกรองซ้ำเป็น 3/Urgency) ·
//   ER8 = ผู้ป่วย AUTO ที่คัดกรองก่อนตัวแก้ขึ้น (ตั้งต้น AUTO TvQA · SBH-1719 · 7 พ.ย. 2026 · ESI 3 / Urgency — อ่านอย่างเดียว · SBH3966_ER8=HN,VN,EN เปลี่ยนได้)
// ทำต่อรายเดิม: ไฟล์ .cache/SBH-3966/visits-<ระบบ>.json จดผู้ป่วยที่คัดกรองครบแล้ว — SBH3966_RESUME=1 ใช้รายในไฟล์ (ไม่สร้างใหม่) · SBH3966_<KEY>=HN,VN,EN = ระบุเอง
// SBH3966_ONLY=TC-003,TC-004 = เล่นเฉพาะ TC
// รัน (dev-x): npx playwright test --headed --grep @SBH-3966   (เทสเดียว: --grep "@SBH-4019" ฯลฯ)

const ISSUE: Record<number, string> = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, `SBH-${4019 + i}`]));
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = (...tcs: number[]) => ({ tag: ['@SBH-3966', ...tcs.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-3966'), ...tcs.map((n) => linear(ISSUE[n]))] });

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TRIAGE_SAVED = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';

type Zone = 'Resuscitation' | 'Urgency' | 'Observation';
type Tri = { level: 1 | 2 | 3 | 4 | 5; zone: Zone };
type Key = 'ER1' | 'ER2' | 'ER3' | 'ER4' | 'ER5' | 'ER6' | 'ER7';
const PLAN: Record<Key, Tri[]> = {
  ER1: [{ level: 1, zone: 'Resuscitation' }],
  ER2: [{ level: 2, zone: 'Urgency' }],
  ER3: [{ level: 3, zone: 'Urgency' }],
  ER4: [{ level: 4, zone: 'Observation' }],
  ER5: [{ level: 5, zone: 'Observation' }],
  ER6: [{ level: 3, zone: 'Urgency' }, { level: 2, zone: 'Resuscitation' }],
  ER7: [{ level: 4, zone: 'Observation' }],
};
/** ชื่อระดับเดิม (ก่อนแก้ — "Level <ชื่อ>") ไว้ตรวจว่าไม่แสดงแล้ว */
const OLD_LEVEL: Record<number, string> = { 1: 'Resuscitation', 2: 'Emergency', 3: 'Urgency', 4: 'Semi', 5: 'Non' };

// ------------------------------------------------------------------------------------------------
// ไฟล์จดผู้ป่วย (ทำต่อรายเดิมเมื่อเทสล้มหลังคัดกรองครบ)
const STATE_FILE = path.join('.cache', 'SBH-3966', `visits-${SYSTEM}.json`);
type Saved = ErVisit & { key: string; name: string; at: string };
const readState = (): Saved[] => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Saved[]; } catch { return []; } };
function remember(v: Saved) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify([...readState().filter((x) => x.key !== v.key), v], null, 2));
}
function reuse(key: string): ErVisit | null {
  const env = process.env[`SBH3966_${key}`]?.split(',');
  if (env?.length === 3) return { hn: env[0], vn: env[1], en: env[2] };
  if (process.env.SBH3966_RESUME) return readState().find((x) => x.key === key) ?? null;
  return null;
}
const onlyFilter = () => process.env.SBH3966_ONLY?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;

// ------------------------------------------------------------------------------------------------
// ขั้นเตรียม (หน้าหลัก Super_User)
async function pickZone(page: Page, zone: Zone) {
  const panel = erTriagePanel(page);
  const button = panel.locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  // โซน Observation ถามยืนยัน "เปลี่ยนเป็น workflow สังเกตอาการ?" (dev-x 31 ต.ค. 2026)
  const observe = page.getByRole('dialog').filter({ hasText: 'workflow สังเกตอาการ' });
  if (await observe.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) {
    await observe.getByRole('button', { name: 'ยืนยัน' }).click();
    await expect(observe).toBeHidden();
  }
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
  return button;
}

/** กรอกคัดกรอง (ครั้งแรก / คัดกรองซ้ำ) + โซน → บันทึก → รอ PATCH triage-result (ส่งเข้าโซน) · ESI 5 ตอบ "ภายหลัง" ที่หน้าต่างส่งต่อคลินิก */
async function triageAndSave(page: Page, visit: ErVisit, t: Tri, first: boolean, evidence?: string) {
  await fillErTriageForm(page, { level: t.level, vitals: VITALS_NORMAL, chiefComplaint: first });
  const zoneButton = await pickZone(page, t.zone);
  if (evidence) {
    await markEvidence(filled(erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }), `ระดับความเร่งด่วน ${t.level}`), filled(zoneButton, `โซน ${t.zone}`), clicked(erTriageSaveButton(page)));
    await snapEvidence(page, evidence);
    await clearEvidenceMarks(page);
  }
  const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
  const later = page.getByRole('button', { name: 'ภายหลัง' }).first();
  const clickLater = async () => {
    if (await later.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) await later.click();
  };
  await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en} (ESI ${t.level} · ${t.zone})`);
  const res = await Promise.race([zoned, (t.level === 5 ? clickLater() : new Promise<void>(() => undefined)).then(() => null)]);
  await expectOk(res ?? (await zoned), `ส่ง ${visit.en} เข้าโซน ${t.zone}`);
  if (t.level === 5) await clickLater().catch(() => undefined);
  await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
}

async function preparePatient(page: Page, key: Key, say: (t: string, d: string) => void): Promise<ErVisit> {
  const old = reuse(key);
  if (old) {
    say(`ผู้ป่วย ${key}`, `ใช้รายเดิม HN ${old.hn} · ${old.vn} · ${old.en}`);
    return old;
  }
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ${key} AUTO ใหม่ + คัดกรอง ${PLAN[key].map((t) => `ESI ${t.level} / ${t.zone}`).join(' → คัดกรองซ้ำ ')}`, async () => {
    // SBH3966_<KEY>_VISIT=HN,VN,EN = ผู้ป่วยที่สร้าง + เปิด Visit แล้วแต่ยังไม่คัดกรอง (ขั้นเตรียมล้มรอบก่อน) → คัดกรองต่อ ไม่สร้างใหม่
    const open = process.env[`SBH3966_${key}_VISIT`]?.split(',');
    let visit: ErVisit;
    let name: string;
    if (open?.length === 3) {
      visit = { hn: open[0], vn: open[1], en: open[2] };
      name = '(รายเดิม)';
      await gotoVisit(page, visit);
    } else {
      await gotoErDashboard(page);
      const patient = newTestPatient(`Esi${key}`);
      visit = await registerAndOpenErVisit(page, patient);
      await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
      name = `${patient.firstName} ${patient.familyName}`;
      // จดไฟล์ state ทันทีหลังเปิด Visit (คัดกรองล้มกลางทาง = ยังปิด Visit ท้ายงานได้ · ทำต่อด้วย SBH3966_<KEY>_VISIT)
      remember({ ...visit, key: `${key}-open`, name, at: new Date().toISOString() });
      if (IS_PROD) recordMockPatient(`SBH-3966 ${key}`, patient, visit, `SBH-3966 Prod R207 · ผู้ป่วย ${key} · Visit ER + คัดกรอง ${PLAN[key].map((t) => `ESI ${t.level} / ${t.zone}`).join(' → คัดกรองซ้ำ ')} (ปิด Visit ท้ายงานด้วย @SBH-3966-CLOSE)`);
    }
    say(`ผู้ป่วย ${key}`, `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    console.log(`  ผู้ป่วย ${key}: ${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    for (const [i, t] of PLAN[key].entries()) {
      if (i > 0) {
        const redo = page.getByRole('main').getByRole('button', { name: 'redo คัดกรองซ้ำ' }).first();
        await expect(redo).toBeVisible({ timeout: 90_000 });
        await redo.click();
        await expect(page.getByRole('main').getByRole('heading', { name: 'การคัดกรองครั้งใหม่' }).first()).toBeVisible({ timeout: 60_000 });
      } else {
        const panel = erTriagePanel(page);
        await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first())).toBeEditable({ timeout: 120_000 });
      }
      await triageAndSave(page, visit, t, i === 0);
      await page.waitForTimeout(3_000);
    }
    remember({ ...visit, key, name, at: new Date().toISOString() });
    return visit;
  });
}

type Assessment = { kind: string; assessedAt: string; committedAt: string; zone?: { name?: string } | null };
async function fetchAssessments(page: Page, auth: () => string, en: string): Promise<Assessment[]> {
  const res = await page.request.get(`/cortex-api/er/encounters/${en}/triage-assessments`, { headers: { authorization: auth() } });
  await expectOk(res, `อ่านประวัติการคัดกรอง ${en}`);
  return (await res.json()) as Assessment[];
}
/** ISO → "dd/mm/yyyy(พ.ศ.) HH:mm" เวลาไทย (รูปแบบบนจอ) */
const thaiTime = (iso: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${Number(p.year) + 543} ${p.hour}:${p.minute}`;
};

// ------------------------------------------------------------------------------------------------
// หน้าต่าง Nurse (context แยก · session .auth/Nurse.json · อัดวิดีโอ video-Nurse.webm)
async function openNurse(browser: Browser, viewport = { width: 1920, height: 1080 }): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(recordNotices);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, viewport.width < 1920 ? `Nurse-${viewport.width}` : 'Nurse');
  return page;
}
async function closeNurse(page: Page | undefined) {
  if (!page) return;
  await hideCompareTable(page).catch(() => undefined);
  await finishVideo(page).catch(() => undefined);
  await page.context().close().catch(() => undefined);
}

const boardCard = (page: Page, hn: string) => page.getByRole('main').locator('div').filter({ has: page.getByText(`HN: ${hn}`, { exact: true }) }).filter({ hasText: /รอ|ESI|คัดกรอง/ }).last();
/** Test Step 1–2: เมนู ห้องฉุกเฉิน (ER Dashboard) → กด Patient Card → หน้า Overview (ไม่เห็นการ์ดใน 60 วิ → เปิดด้วย URL + จดไว้) */
async function openFromBoard(page: Page, visit: ErVisit, say: (t: string, d: string) => void) {
  await gotoErDashboard(page);
  const card = boardCard(page, visit.hn);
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
  await expect(historyItems(page).first(), 'ต้องเห็นประวัติการคัดกรอง').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(2_000);
}

const history = (page: Page) => page.getByRole('main').locator('[class*="_triage-history_"]').first();
const historyItems = (page: Page) => history(page).locator('[class*="_triage-history-item_"]');
/** รายการประวัติตามประเภท ("การคัดกรองครั้งแรก" / "การประเมินซ้ำ") */
const historyItem = (page: Page, kind: RegExp) => historyItems(page).filter({ hasText: kind }).first();
const backButton = (page: Page) => page.getByRole('button', { name: /กลับไปการคัดกรองปัจจุบัน/ }).first();

/** กด "ดู" ของรายการ → อ่าน section ระดับความเร่งด่วน + แถวเวลา (โหมดอ่าน) */
async function openView(page: Page, item: Locator, label: string) {
  await item.scrollIntoViewIfNeeded();
  const view = item.getByRole('button', { name: /ดู/ }).first();
  await markEvidence(clicked(view, 'ดู'));
  await snapEvidence(page, `ก่อนกด — ดู ${label}`);
  await clearEvidenceMarks(page);
  await view.click();
  return readView(page);
}
async function readView(page: Page) {
  await expect(backButton(page), 'กด "ดู" แล้วต้องเข้าโหมดอ่านรายการคัดกรอง').toBeVisible({ timeout: 60_000 });
  const view = page.locator('[class*="_assessment-view_"]').first();
  const level = view.locator('[class*="_level-view_"]').first();
  const metaRow = view.locator('[class*="_assessment-meta_"]').first();
  await expect(level, 'ต้องมี section ระดับความเร่งด่วน').toBeVisible({ timeout: 60_000 });
  // ESI โหลดตามหลัง (spinner) → รอข้อความ ESI / ไม่ระบุ
  await expect(level.getByText(/^(ESI \d|ไม่ระบุ|Not recorded)/).first()).toBeVisible({ timeout: 60_000 }).catch(() => undefined);
  await page.waitForTimeout(1_500);
  const lines = (await level.locator(':scope > span').allInnerTexts()).map(norm);
  const heads = (await level.locator('strong').allInnerTexts()).map(norm);
  const levelText = norm(await level.innerText());
  const metaText = norm(await metaRow.innerText());
  const viewText = norm(await view.innerText());
  return {
    view, level, metaRow, lines, heads, levelText, metaText, viewText,
    esiLine: level.getByText(/^ESI /).first(),
    zoneLine: level.getByText(/^(โซน|Zone)\s*:/).first(),
    esi: lines.find((l) => /^ESI /.test(l)) ?? '',
    zone: lines.find((l) => /^(โซน|Zone)\s*:/.test(l)) ?? '',
  };
}
type View = Awaited<ReturnType<typeof readView>>;
/** โซนในบรรทัด "โซน: X" / "Zone: X" */
const zoneName = (line: string) => line.replace(/^(โซน|Zone)\s*:\s*/, '').trim();

/** ค่าใน Clinical Summary (หัวช่องแสดงตัวใหญ่ด้วย CSS — ข้อความจริง "Triage level" / "Triage zone") */
async function summaryValue(page: Page, label: RegExp) {
  return norm(
    await page.getByRole('main').evaluate((root, src) => {
      const re = new RegExp(src, 'i');
      const lab = [...root.querySelectorAll('*')].find((el) => el.children.length === 0 && re.test((el.textContent ?? '').trim()));
      let box: Element | null | undefined = lab?.parentElement;
      for (let i = 0; i < 3 && box; i++, box = box.parentElement) {
        const input = box.querySelector('input') as HTMLInputElement | null;
        if (input?.value) return input.value;
        const rest = (box.textContent ?? '').replace(lab?.textContent ?? '', '').trim();
        if (rest) return rest;
      }
      return '';
    }, label.source),
  );
}
const summaryBox = (page: Page, label: RegExp) => page.getByRole('main').getByText(label).first().locator('xpath=..');

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3966 ประวัติคัดกรอง ER แสดง ESI และ Zone ใน section ระดับความเร่งด่วน', () => {
  test.setTimeout(30 * 60_000);
  let nurses: Page[] = [];
  test.afterEach(async () => {
    for (const p of nurses) await closeNurse(p);
    nurses = [];
  });

  function runner(page: Page) {
    const r = makeRunner(page);
    const only = onlyFilter();
    const run = (n: number) => !only || only.includes(tcId(n));
    const soft = (n: number, title: string, body: () => Promise<void>) =>
      !run(n) ? Promise.resolve(true) : r.soft(`${TC(n)} ${title}`, async () => {
        await body();
        await holdForClip(page, 1_500);
      });
    return { ...r, soft, run };
  }
  const compare = (page: Page, n: number, rows: CompareRow[], side: 'left' | 'right' | 'bottom' = 'right') => showCompareTable(page, `${ISSUE[n]} ${tcId(n)}`, ['Expected', 'หน้าจอ'], rows, { side });

  /** แถวเทียบมาตรฐานของ section ระดับความเร่งด่วน (ESI n · โซน) */
  function esiRows(v: View, t: Tri): CompareRow[] {
    return [
      { label: 'ESI ใน section', values: [`ESI ${t.level}`, v.esi || '(ไม่แสดง)'], same: v.esi === `ESI ${t.level}` },
      { label: `"Level ${OLD_LEVEL[t.level]}…" (แบบเดิม)`, values: ['ไม่แสดง', /\bLevel\b/i.test(v.levelText) ? `แสดง (${v.levelText})` : 'ไม่แสดง'], same: !/\bLevel\b/i.test(v.levelText) },
      { label: 'โซนใต้ ESI', values: [`โซน / Zone: ${t.zone}`, v.zone || '(ไม่แสดง)'], same: zoneName(v.zone) === t.zone },
    ];
  }

  /** TC ESI ระดับเดียว (TC-002–006): เปิดจากบอร์ด → ดู → ESI n + ไม่มี Level */
  async function esiLevelTc(nurse: Page, R: ReturnType<typeof runner>, n: number, visit: ErVisit, t: Tri, prepared?: View) {
    let v = prepared;
    await R.soft(n, `แสดง ESI ${t.level} ในประวัติที่บันทึกระดับความเร่งด่วน ${t.level} (${t.zone})`, async () => {
      if (!v) {
        await openFromBoard(nurse, visit, R.note);
        await restartVideo(nurse);
        v = await openView(nurse, historyItem(nurse, /การคัดกรองครั้งแรก/), `ESI ${t.level}`);
      }
      R.note(`${tcId(n)} section ระดับความเร่งด่วน`, `${v.lines.join(' | ')}`);
      const rows: CompareRow[] = [
        { label: 'ESI ใน section', values: [`ESI ${t.level}`, v.esi || '(ไม่แสดง)'], same: v.esi === `ESI ${t.level}` },
        { label: t.level <= 3 ? `"Level ${OLD_LEVEL[t.level]}"` : 'คำว่า "Level" นำหน้าชื่อระดับ', values: ['ไม่แสดง', /\bLevel\b/i.test(v.levelText) ? `แสดง (${v.levelText})` : 'ไม่แสดง'], same: !/\bLevel\b/i.test(v.levelText) },
      ];
      await v.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await compare(nurse, n, rows);
      await markEvidence(expected(v.esiLine, rows[0].same ? `ESI ${t.level}` : `ESI ${t.level} · จริง: ${v.esi || 'ไม่แสดง'}`));
      expect(bad(rows)).toEqual([]);
    });
    return v;
  }

  // ================================================================================================
  test('ผู้ป่วย ER1 (ESI 1 / Resuscitation): TC-001 002 007 008 009 + จอแคบ TC-016', meta(1, 2, 7, 8, 9, 16), async ({ page, browser }) => {
    const main = makeRunner(page);
    const visit = await preparePatient(page, 'ER1', main.note);
    const auth = trackAuthorization(page);
    await gotoVisit(page, visit);
    const saved = await fetchAssessments(page, auth, visit.en);
    main.note('ประวัติที่บันทึก (API)', saved.map((a) => `${a.kind} assessed ${a.assessedAt} committed ${a.committedAt} zone ${a.zone?.name}`).join(' | '));
    const t = PLAN.ER1[0];

    const nurse = await openNurse(browser);
    nurses.push(nurse);
    const R = runner(nurse);
    R.note('ผู้ป่วยที่ใช้', `ER1 · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ESI 1 / Resuscitation`);

    let v: View | undefined;
    await startClip(nurse, tcId(1));
    await R.soft(1, 'section ระดับความเร่งด่วนไม่มีหัวข้อ Triage level ซ้ำ', async () => {
      await openFromBoard(nurse, visit, R.note);
      await restartVideo(nurse);
      v = await openView(nurse, historyItem(nurse, /การคัดกรองครั้งแรก/), 'การคัดกรองครั้งแรก');
      R.note('TC-001 section ระดับความเร่งด่วน', v.lines.join(' | '));
      const urgentHeads = v.heads.filter((h) => h === 'ระดับความเร่งด่วน').length;
      const triageLevel = /triage level/i.test(v.levelText);
      const rows: CompareRow[] = [
        { label: 'หัวข้อ "ระดับความเร่งด่วน"', values: ['1 หัว', `${urgentHeads} หัว`], same: urgentHeads === 1 },
        { label: 'หัวข้อ "Triage level" ใน section', values: ['ไม่มี', triageLevel ? 'มี' : 'ไม่มี'], same: !triageLevel },
        { label: 'หัวข้อทั้งหมดใน section (ข้อมูล)', values: ['-', v.heads.join(' · ') || '-'], same: true },
      ];
      await v.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await compare(nurse, 1, rows);
      await markEvidence(expected(v.level.locator('strong').first(), 'หัวข้อ ระดับความเร่งด่วน 1 หัว · ไม่มี Triage level'));
      expect(bad(rows)).toEqual([]);
    });

    await startClip(nurse, tcId(2));
    if (!v && R.run(2)) {
      await openFromBoard(nurse, visit, R.note);
      v = await openView(nurse, historyItem(nurse, /การคัดกรองครั้งแรก/), 'การคัดกรองครั้งแรก');
    }
    await hideCompareTable(nurse);
    await clearEvidenceMarks(nurse);
    await esiLevelTc(nurse, R, 2, visit, t, v);

    await startClip(nurse, tcId(7));
    await R.soft(7, 'Zone ใต้ ESI ใน section ระดับความเร่งด่วน', async () => {
      await hideCompareTable(nurse);
      v ??= await (async () => { await openFromBoard(nurse, visit, R.note); return openView(nurse, historyItem(nurse, /การคัดกรองครั้งแรก/), 'การคัดกรองครั้งแรก'); })();
      const iEsi = v.lines.findIndex((l) => /^ESI /.test(l));
      const iZone = v.lines.findIndex((l) => /^(โซน|Zone)\s*:/.test(l));
      const [boxEsi, boxZone] = [await v.esiLine.boundingBox(), await v.zoneLine.boundingBox()];
      const below = !!boxEsi && !!boxZone && boxZone.y >= boxEsi.y + boxEsi.height - 1;
      const inside = await v.zoneLine.evaluate((el) => !!el.closest('[class*="_level-view_"]')).catch(() => false);
      const rows: CompareRow[] = [
        { label: 'บรรทัดโซน', values: ['Zone: Resuscitation', v.zone || '(ไม่แสดง)'], same: zoneName(v.zone) === 'Resuscitation' },
        { label: 'ตำแหน่ง', values: ['บรรทัดถัดจาก ESI 1', iZone === iEsi + 1 && below ? `บรรทัดถัดจาก ${v.esi}` : `ลำดับ ${v.lines.join(' → ')}`], same: iEsi >= 0 && iZone === iEsi + 1 && below },
        { label: 'อยู่ใน section ระดับความเร่งด่วน', values: ['ใช่', inside ? 'ใช่' : 'ไม่ใช่'], same: inside },
      ];
      await v.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await compare(nurse, 7, rows);
      await markEvidence(expected(v.level, `ESI 1 → ${v.zone || 'โซน'} (บรรทัดถัดไป)`));
      expect(bad(rows)).toEqual([]);
    });

    await startClip(nurse, tcId(8));
    await R.soft(8, 'แถวเวลาประเมินของประวัติการคัดกรองไม่แสดง Zone', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      v ??= await (async () => { await openFromBoard(nurse, visit, R.note); return openView(nurse, historyItem(nurse, /การคัดกรองครั้งแรก/), 'การคัดกรองครั้งแรก'); })();
      await v.metaRow.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const metaText = norm(await v.metaRow.innerText());
      const hasZone = /โซน|zone|Resuscitation/i.test(metaText);
      // ส่วนหัวโหมดอ่านทั้งหมดก่อน "ข้อมูลที่ผูกกับการประเมิน" (ปุ่มกลับ + แถวเวลา)
      const headText = norm(v.viewText.split('ข้อมูลที่ผูกกับการประเมิน')[0]);
      const rows: CompareRow[] = [
        { label: 'แถวเวลาประเมิน', values: ['ไม่มี "โซน : …" / "Zone"', hasZone ? `มี (${metaText})` : 'ไม่มี'], same: !hasZone },
        { label: 'ส่วนหัวโหมดอ่าน (ก่อนข้อมูลที่ผูก)', values: ['ไม่มีโซน', /โซน|zone/i.test(headText) ? `มี (${headText})` : 'ไม่มี'], same: !/โซน|zone/i.test(headText) },
        { label: 'ข้อความแถวเวลา (ข้อมูล)', values: ['-', metaText], same: true },
      ];
      await compare(nurse, 8, rows, 'bottom');
      await markEvidence(expected(v.metaRow, 'แถวเวลา ไม่มีโซน'));
      expect(bad(rows)).toEqual([]);
    });

    await startClip(nurse, tcId(9));
    await R.soft(9, 'แถวเวลายังแสดงประเภทการคัดกรอง เวลาประเมิน เวลาบันทึก', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      v ??= await (async () => { await openFromBoard(nurse, visit, R.note); return openView(nurse, historyItem(nurse, /การคัดกรองครั้งแรก/), 'การคัดกรองครั้งแรก'); })();
      await v.metaRow.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const metaText = norm(await v.metaRow.innerText());
      const a = saved.find((x) => x.kind === 'first_triage') ?? saved[0];
      const kindTag = norm(await v.metaRow.locator('.ant-tag').first().innerText().catch(() => ''));
      const assessed = metaText.match(/เวลาที่ประเมิน:\s*([\d/]+ \d{2}:\d{2})/)?.[1] ?? '';
      const committed = metaText.match(/เวลาที่บันทึก:\s*([\d/]+ \d{2}:\d{2})/)?.[1] ?? '';
      const rows: CompareRow[] = [
        { label: 'ประเภทการคัดกรอง', values: ['การคัดกรองครั้งแรก', kindTag || '(ไม่แสดง)'], same: kindTag === 'การคัดกรองครั้งแรก' },
        { label: 'เวลาที่ประเมิน (API assessedAt)', values: [a ? thaiTime(a.assessedAt) : '-', assessed || '(ไม่แสดง)'], same: !!a && assessed === thaiTime(a.assessedAt) },
        { label: 'เวลาที่บันทึก (API committedAt)', values: [a ? thaiTime(a.committedAt) : '-', committed || '(ไม่แสดง)'], same: !!a && committed === thaiTime(a.committedAt) },
      ];
      await compare(nurse, 9, rows, 'bottom');
      await markEvidence(expected(v.metaRow, 'ประเภท · เวลาที่ประเมิน · เวลาที่บันทึก'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(nurse);
    await clearEvidenceMarks(nurse);
    await closeNurse(nurse);
    nurses = nurses.filter((p) => p !== nurse);

    // ---------------- TC-016 จอแคบ 1024px (หน้าต่าง Nurse ใหม่ 1024×768) ----------------
    if (!R.run(16)) return R.finish();
    const narrow = await openNurse(browser, { width: 1024, height: 768 });
    nurses.push(narrow);
    const N = runner(narrow);
    await startClip(narrow, tcId(16));
    await N.soft(16, 'ESI และ Zone อ่านได้ครบบนจอแคบ 1024px', async () => {
      const vp = narrow.viewportSize();
      N.note('TC-016 ขนาดหน้าต่าง', `${vp?.width}×${vp?.height}`);
      await openFromBoard(narrow, visit, N.note);
      await restartVideo(narrow);
      const w = await openView(narrow, historyItem(narrow, /การคัดกรองครั้งแรก/), 'การคัดกรองครั้งแรก (1024px)');
      await w.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await narrow.waitForTimeout(800);
      const fit = await w.level.evaluate((root) => {
        const spans = [...root.querySelectorAll(':scope > span')] as HTMLElement[];
        const vw = document.documentElement.clientWidth;
        const vh = document.documentElement.clientHeight;
        const rects = spans.map((s) => s.getBoundingClientRect());
        const each = spans.map((s, i) => {
          const r = rects[i];
          const cs = getComputedStyle(s);
          const hit = document.elementFromPoint(Math.min(r.left + 4, vw - 1), r.top + r.height / 2);
          return {
            text: (s.innerText ?? '').trim(),
            clipped: s.scrollWidth > s.clientWidth + 1 || cs.textOverflow === 'ellipsis' && s.scrollWidth > s.clientWidth,
            hidden: cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0,
            inView: r.left >= 0 && r.right <= vw && r.top >= 0 && r.bottom <= vh,
            onTop: !!hit && (hit === s || s.contains(hit)),
          };
        });
        const overlap = rects.slice(1).some((r, i) => r.top < rects[i].bottom - 1 && r.left < rects[i].right && rects[i].left < r.right);
        // กล่องเลื่อนของแผง (ชั้นแรกที่ overflow) — มี scroll แนวนอนไหม
        let box: HTMLElement | null = root.parentElement;
        let panelScroll = false;
        while (box) {
          const s = getComputedStyle(box);
          if (/(auto|scroll)/.test(s.overflowX) && box.scrollWidth > box.clientWidth + 1) { panelScroll = true; break; }
          box = box.parentElement;
        }
        return { each, overlap, pageScroll: document.documentElement.scrollWidth > vw + 1, panelScroll, vw };
      });
      N.note('TC-016 วัดจากหน้าจอ', JSON.stringify(fit));
      const esi = fit.each.find((e) => /^ESI /.test(e.text));
      const zone = fit.each.find((e) => /^(โซน|Zone)\s*:/.test(e.text));
      const ok = (e?: { clipped: boolean; hidden: boolean; inView: boolean; onTop: boolean }) => !!e && !e.clipped && !e.hidden && e.inView && e.onTop;
      const rows: CompareRow[] = [
        { label: 'ความกว้างหน้าต่าง', values: ['1024 px', `${fit.vw} px`], same: fit.vw <= 1024 },
        { label: '"ESI 1" แสดงครบ', values: ['ไม่ถูกตัด / ทับ / ซ่อน', esi ? `${esi.text}${ok(esi) ? ' ครบ' : ` (ตัด ${esi.clipped} · ซ่อน ${esi.hidden} · ในจอ ${esi.inView} · ถูกทับ ${!esi.onTop})`}` : '(ไม่พบ)'], same: ok(esi) && esi?.text === 'ESI 1' },
        { label: '"Zone: Resuscitation" แสดงครบ', values: ['ไม่ถูกตัด / ทับ / ซ่อน', zone ? `${zone.text}${ok(zone) ? ' ครบ' : ` (ตัด ${zone.clipped} · ซ่อน ${zone.hidden} · ในจอ ${zone.inView} · ถูกทับ ${!zone.onTop})`}` : '(ไม่พบ)'], same: ok(zone) && zoneName(zone?.text ?? '') === 'Resuscitation' },
        { label: 'ESI / โซนซ้อนกัน', values: ['ไม่ซ้อน', fit.overlap ? 'ซ้อน' : 'ไม่ซ้อน'], same: !fit.overlap },
        { label: 'ต้องเลื่อนแนวนอน', values: ['ไม่ต้อง', fit.pageScroll || fit.panelScroll ? `ต้อง (${fit.pageScroll ? 'ทั้งหน้า' : 'ในแผง'})` : 'ไม่ต้อง'], same: !fit.pageScroll && !fit.panelScroll },
      ];
      await compare(narrow, 16, rows, 'right');
      await markEvidence(expected(w.level, 'ESI 1 · โซน อ่านได้ครบที่ 1024px'));
      expect(bad(rows)).toEqual([]);
    });
    // ผลของ TC-016 (runner หน้าต่าง 1024) รวมกับของหน้าต่างแรก — เทสล้มถ้าข้อใดไม่ผ่าน
    let narrowError = '';
    try { N.finish(); } catch (e) { narrowError = String(e).slice(0, 300); }
    if (narrowError) R.note('TC-016 ไม่ผ่าน', narrowError);
    R.finish();
    expect(narrowError, 'TC-016').toBe('');
  });

  // ================================================================================================
  test('ผู้ป่วย ER2–ER5 (ESI 2–5): TC-003 004 005 006', meta(3, 4, 5, 6), async ({ page, browser }) => {
    const main = makeRunner(page);
    const keys: [Key, number][] = [['ER2', 3], ['ER3', 4], ['ER4', 5], ['ER5', 6]];
    const only = onlyFilter();
    const visits: Partial<Record<Key, ErVisit>> = {};
    for (const [key, n] of keys) if (!only || only.includes(tcId(n))) visits[key] = await preparePatient(page, key, main.note);

    const nurse = await openNurse(browser);
    nurses.push(nurse);
    const R = runner(nurse);
    for (const [key, n] of keys) {
      const visit = visits[key];
      if (!visit) continue;
      R.note(`ผู้ป่วยที่ใช้ ${tcId(n)}`, `${key} · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ESI ${PLAN[key][0].level} / ${PLAN[key][0].zone}`);
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      await startClip(nurse, tcId(n));
      await esiLevelTc(nurse, R, n, visit, PLAN[key][0]);
    }
    await hideCompareTable(nurse);
    R.finish();
  });

  // ================================================================================================
  test('ผู้ป่วย ER6 (ESI 3/Urgency → คัดกรองซ้ำ ESI 2/Resuscitation): TC-010 011 012 014', meta(10, 11, 12, 14), async ({ page, browser }) => {
    const main = makeRunner(page);
    const visit = await preparePatient(page, 'ER6', main.note);
    const auth = trackAuthorization(page);
    await gotoVisit(page, visit);
    const saved = await fetchAssessments(page, auth, visit.en);
    main.note('ประวัติที่บันทึก (API)', saved.map((a) => `${a.kind} assessed ${a.assessedAt} zone ${a.zone?.name}`).join(' | '));
    const [first, re] = PLAN.ER6;

    const nurse = await openNurse(browser);
    nurses.push(nurse);
    const R = runner(nurse);
    R.note('ผู้ป่วยที่ใช้', `ER6 · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ครั้งแรก ESI 3 / Urgency · คัดกรองซ้ำ ESI 2 / Resuscitation`);
    const FIRST = /การคัดกรองครั้งแรก/;
    const REASSESS = /การประเมินซ้ำ|คัดกรองซ้ำ/;

    await startClip(nurse, tcId(10));
    await R.soft(10, 'ดูประวัติครั้งแรกหลังคัดกรองซ้ำ แสดง ESI / Zone ของครั้งแรก', async () => {
      await openFromBoard(nurse, visit, R.note);
      await restartVideo(nurse);
      R.note('TC-010 รายการประวัติ', (await historyItems(nurse).allInnerTexts()).map(norm).join(' || '));
      const v = await openView(nurse, historyItem(nurse, FIRST), 'การคัดกรองครั้งแรก');
      const rows: CompareRow[] = [
        ...esiRows(v, first),
        { label: 'ค่าครั้งปัจจุบัน (ESI 2 / Resuscitation)', values: ['ไม่แสดง', /ESI 2|Resuscitation/.test(v.levelText) ? `แสดง (${v.levelText})` : 'ไม่แสดง'], same: !/ESI 2|Resuscitation/.test(v.levelText) },
      ];
      await v.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await compare(nurse, 10, rows);
      await markEvidence(expected(v.level, rows.every((r) => r.same) ? 'ESI 3 · โซน Urgency (ค่าครั้งแรก)' : `ESI 3 · Urgency · จริง: ${v.lines.slice(1).join(' / ')}`));
      expect(bad(rows)).toEqual([]);
    });

    await startClip(nurse, tcId(11));
    await R.soft(11, 'สลับไปดูรายการประเมินซ้ำ แสดง ESI / Zone ของรายการนั้น', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      if (!(await backButton(nurse).isVisible().catch(() => false))) {
        await openFromBoard(nurse, visit, R.note);
        await openView(nurse, historyItem(nurse, FIRST), 'การคัดกรองครั้งแรก');
      }
      await historyItems(nurse).first().scrollIntoViewIfNeeded();
      const v = await openView(nurse, historyItem(nurse, REASSESS), 'การประเมินซ้ำ');
      const metaKind = norm(await v.metaRow.locator('.ant-tag').first().innerText().catch(() => ''));
      const rows: CompareRow[] = [
        { label: 'รายการที่แสดง (ป้ายแถวเวลา)', values: ['การประเมินซ้ำ', metaKind || '-'], same: REASSESS.test(metaKind) },
        ...esiRows(v, re),
        { label: 'ค่าค้างของรายการก่อน (ESI 3 / Urgency)', values: ['ไม่แสดง', /ESI 3|Urgency/.test(v.levelText) ? `แสดง (${v.levelText})` : 'ไม่แสดง'], same: !/ESI 3|Urgency/.test(v.levelText) },
      ];
      await v.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await compare(nurse, 11, rows);
      await markEvidence(expected(v.level, rows.every((r) => r.same) ? 'ESI 2 · โซน Resuscitation (รายการประเมินซ้ำ)' : `ESI 2 · Resuscitation · จริง: ${v.lines.slice(1).join(' / ')}`));
      expect(bad(rows)).toEqual([]);
    });

    await startClip(nurse, tcId(12));
    await R.soft(12, 'กด กลับไปการคัดกรองปัจจุบัน แสดงฟอร์มปัจจุบัน ESI 2 / Resuscitation', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      if (!(await backButton(nurse).isVisible().catch(() => false))) {
        await openFromBoard(nurse, visit, R.note);
        await openView(nurse, historyItem(nurse, FIRST), 'การคัดกรองครั้งแรก');
      } else {
        // Test Step 3: ดูรายการครั้งแรก แล้วกดกลับ
        await historyItems(nurse).first().scrollIntoViewIfNeeded();
        await openView(nurse, historyItem(nurse, FIRST), 'การคัดกรองครั้งแรก');
      }
      const back = backButton(nurse);
      await back.scrollIntoViewIfNeeded();
      await markEvidence(clicked(back, 'กลับไปการคัดกรองปัจจุบัน'));
      await snapEvidence(nurse, 'ก่อนกด — กลับไปการคัดกรองปัจจุบัน');
      await clearEvidenceMarks(nurse);
      await back.click();
      const levels = erTriagePanel(nurse).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' });
      await expect(levels, 'ต้องกลับมาฟอร์มคัดกรองปัจจุบัน').toBeVisible({ timeout: 60_000 });
      await nurse.waitForTimeout(3_000);
      const stillView = await nurse.locator('[class*="_assessment-view_"]').first().isVisible().catch(() => false);
      const level2 = await erTriageLevel(nurse, 2).isChecked().catch(() => false);
      const checked = norm(await levels.getByRole('radio', { checked: true }).first().getAttribute('aria-label').catch(() => '') ?? '') ||
        norm(await levels.locator('input:checked').first().evaluate((el) => (el as HTMLInputElement).value).catch(() => ''));
      const pressed = erTriagePanel(nurse).locator('[class*="er-triage-zone-options"] button[aria-pressed="true"]').last();
      const zone = norm(await pressed.innerText().catch(() => ''));
      const sumLevel = await summaryValue(nurse, /^triage level$/i);
      const sumZone = await summaryValue(nurse, /^triage zone$/i);
      const rows: CompareRow[] = [
        { label: 'โหมดอ่าน', values: ['ออกแล้ว', stillView ? 'ยังอยู่' : 'ออกแล้ว'], same: !stillView },
        { label: 'ระดับความเร่งด่วน (ฟอร์ม)', values: ['2', level2 ? '2' : checked || '(ไม่ได้เลือก)'], same: level2 },
        { label: 'โซน (ฟอร์ม)', values: ['Resuscitation', zone || '(ไม่มีปุ่มที่เลือก)'], same: new RegExp(`^${esc('Resuscitation')}`).test(zone) },
        { label: 'Clinical Summary (ข้อมูล)', values: ['ESI 2 / Resuscitation', `${sumLevel || '-'} / ${sumZone || '-'}`], same: true },
      ];
      await levels.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await nurse.waitForTimeout(500);
      await compare(nurse, 12, rows, 'right');
      // รอบแรก: ป้ายของ 2 กรอบไปทับหัว "* ระดับความเร่งด่วน" / ลอยไปคอลัมน์ซ้าย → ป้ายเดียวที่ระดับ + กรอบโซนไม่มีป้าย
      const label = level2 && /^Resuscitation/.test(zone) ? 'ระดับ 2 · โซน Resuscitation (ปัจจุบัน)' : `ระดับ 2 / Resuscitation · จริง: ${checked || '-'} / ${zone || '-'}`;
      await markEvidence(expected(levels, label), ...((await pressed.count()) ? [pressed] : []));
      expect(bad(rows)).toEqual([]);
    });

    await startClip(nurse, tcId(14));
    await R.soft(14, 'แก้ไขเวลาที่ประเมินของรายการครั้งแรก บันทึกได้ ESI / Zone ไม่เปลี่ยน', async () => {
      await hideCompareTable(nurse);
      await clearEvidenceMarks(nurse);
      if (await backButton(nurse).isVisible().catch(() => false)) await backButton(nurse).click();
      if (!(await historyItems(nurse).first().isVisible().catch(() => false))) {
        await openFromBoard(nurse, visit, R.note);
        await restartVideo(nurse);
      }
      const item = historyItem(nurse, FIRST);
      await item.scrollIntoViewIfNeeded();
      const edit = item.getByRole('button', { name: /แก้ไข/ }).first();
      await markEvidence(clicked(edit, 'แก้ไข'));
      await snapEvidence(nurse, 'ก่อนกด — แก้ไข');
      await clearEvidenceMarks(nurse);
      await edit.click();
      const dialog = nurse.getByRole('dialog').last();
      await expect(dialog).toBeVisible({ timeout: 30_000 });
      const picker = dialog.locator('.ant-picker input').first();
      const old = await picker.inputValue();
      const m = old.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
      if (!m) throw new Error(`อ่านเวลาที่ประเมินไม่ได้: "${old}"`);
      const be = Number(m[1]) > 2400 ? 543 : 0;
      const d = new Date(Number(m[1]) - be, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]) - 5, Number(m[6] ?? 0));
      const p2 = (x: number) => String(x).padStart(2, '0');
      const next = old.replace(m[0], `${d.getFullYear() + be}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}${m[6] !== undefined ? `:${p2(d.getSeconds())}` : ''}`);
      await picker.click();
      await picker.press('Control+a');
      await picker.pressSequentially(next, { delay: 30 });
      await picker.press('Enter');
      await nurse.waitForTimeout(800);
      const ok = dialog.getByRole('button', { name: /บันทึก|ยืนยัน|ตกลง/ }).last();
      await markEvidence(filled(picker, `เวลาที่ประเมิน ${next}`), clicked(ok, 'บันทึก'));
      await snapEvidence(nurse, 'ก่อนกด — บันทึกเวลาที่ประเมินใหม่');
      await clearEvidenceMarks(nurse);
      const put = waitForApi(nurse, 'PUT', /\/cortex-api\/er\/encounters\/[^/]+\/triage-assessments\//, 60_000).catch(() => null);
      await ok.click();
      const res = await put;
      const status = res ? `${res.status()} ${(await res.text().catch(() => '')).slice(0, 160)}` : '(ไม่มีคำขอ)';
      const toast = nurse.getByText('อัปเดตการประเมินแล้ว').first();
      const toastShown = await toast.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false);
      const notices = norm((await nurse.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).allInnerTexts()).join(' | '));
      if (toastShown) {
        await toast.hover().catch(() => undefined);
        await markEvidence(alerted(toast, 'อัปเดตการประเมินแล้ว'));
      } else if (notices) {
        await markEvidence(alerted(nurse.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).first(), `อัปเดตการประเมินแล้ว · จริง: ${notices.slice(0, 60)}`));
      }
      await snapEvidence(nurse, 'หลังกด — บันทึกเวลาที่ประเมินใหม่');
      await clearEvidenceMarks(nurse);
      await expect(dialog).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
      R.note('TC-014 คำขอ PUT triage-assessments', status);
      R.note('TC-014 แจ้งเตือน', notices || '(ไม่มี)');
      await nurse.waitForTimeout(3_000);
      const v = await openView(nurse, historyItem(nurse, FIRST), 'การคัดกรองครั้งแรก หลังแก้เวลา');
      const hhmm = next.match(/\d{2}:\d{2}/)?.[0] ?? '';
      const assessed = v.metaText.match(/เวลาที่ประเมิน:\s*([\d/]+ \d{2}:\d{2})/)?.[1] ?? '';
      const rows: CompareRow[] = [
        { label: 'แจ้งเตือน', values: ['อัปเดตการประเมินแล้ว', toastShown ? 'อัปเดตการประเมินแล้ว' : notices || '(ไม่มี)'], same: toastShown },
        { label: 'คำขอบันทึก (ข้อมูล)', values: ['2xx', status.slice(0, 60)], same: true },
        { label: 'เวลาประเมินบนแถวเวลา', values: [`… ${hhmm} (เดิม ${old.match(/\d{2}:\d{2}/)?.[0]})`, assessed || '(ไม่แสดง)'], same: !!hhmm && assessed.endsWith(hhmm) },
        ...esiRows(v, first).filter((r) => !/Level/.test(r.label)),
      ];
      // แถวเวลา (บนสุดของโหมดอ่าน) กับ section ระดับความเร่งด่วน (ล่าง) อยู่ห่างกันเกินจอ → แยก 2 ภาพ (รอบแรก 12 พ.ย. กรอบแถวเวลาลอยหลุดขอบบน)
      await v.metaRow.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await nurse.waitForTimeout(500);
      await markEvidence(expected(v.metaRow, rows[2].same ? `เวลาที่ประเมิน ${assessed}` : `เวลาที่ประเมิน …${hhmm} · จริง: ${assessed || 'ไม่แสดง'}`));
      await snapEvidence(nurse, `TC-014 แถวเวลาหลังแก้ ${hhmm.replace(':', '')}`);
      await clearEvidenceMarks(nurse);
      await v.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await nurse.waitForTimeout(500);
      await compare(nurse, 14, rows, 'right');
      await markEvidence(expected(v.level, 'ESI 3 · โซน Urgency ไม่เปลี่ยน'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(nurse);
    R.finish();
  });

  // ================================================================================================
  test('ผู้ป่วย ER7 (ESI 4 / Observation): TC-013 คัดกรองซ้ำ ESI 3 / Urgency', meta(13), async ({ page, browser }) => {
    const main = makeRunner(page);
    const visit = await preparePatient(page, 'ER7', main.note);
    const nurse = await openNurse(browser);
    nurses.push(nurse);
    const R = runner(nurse);
    R.note('ผู้ป่วยที่ใช้', `ER7 · HN ${visit.hn} · ${visit.vn} · ${visit.en} · คัดกรองแล้ว ESI 4 / Observation`);
    const t: Tri = { level: 3, zone: 'Urgency' };

    await startClip(nurse, tcId(13));
    await R.soft(13, 'คัดกรองซ้ำด้วยระดับ 3 / โซน Urgency บันทึกได้ตามเดิม', async () => {
      await openFromBoard(nurse, visit, R.note);
      await restartVideo(nurse);
      const before = await historyItems(nurse).count();
      const redo = nurse.getByRole('main').getByRole('button', { name: 'redo คัดกรองซ้ำ' }).first();
      await expect(redo).toBeVisible({ timeout: 60_000 });
      await redo.scrollIntoViewIfNeeded();
      await markEvidence(clicked(redo, 'คัดกรองซ้ำ'));
      await snapEvidence(nurse, 'ก่อนกด — คัดกรองซ้ำ');
      await clearEvidenceMarks(nurse);
      await redo.click();
      await expect(nurse.getByRole('main').getByRole('heading', { name: 'การคัดกรองครั้งใหม่' }).first()).toBeVisible({ timeout: 60_000 });
      const toast = nurse.getByText(TRIAGE_SAVED).first();
      await triageAndSave(nurse, visit, t, false, 'ก่อนกด — บันทึกคัดกรองซ้ำ ESI 3 / Urgency');
      const toastShown = await toast.isVisible().catch(() => false) || (await nurse.evaluate((txt) => JSON.stringify((window as unknown as { __notices?: unknown[] }).__notices ?? []).includes(txt), TRIAGE_SAVED).catch(() => false));
      await expect.poll(() => historyItems(nurse).count(), { timeout: 30_000 }).toBeGreaterThan(before).catch(() => undefined);
      const after = await historyItems(nurse).count();
      await nurse.waitForTimeout(3_000);
      const sumLevel = await summaryValue(nurse, /^triage level$/i);
      const sumZone = await summaryValue(nurse, /^triage zone$/i);
      const rows: CompareRow[] = [
        { label: 'แจ้งบันทึกสำเร็จ', values: [TRIAGE_SAVED, toastShown ? 'ขึ้น' : '(ไม่เห็น)'], same: toastShown },
        { label: 'จำนวนรายการประวัติ', values: [`${before + 1} (เพิ่ม 1)`, String(after)], same: after === before + 1 },
        { label: 'Clinical Summary · Triage level', values: ['ESI 3', sumLevel || '-'], same: sumLevel === 'ESI 3' },
        { label: 'Clinical Summary · Triage zone', values: ['Urgency', sumZone || '-'], same: sumZone === 'Urgency' },
      ];
      await history(nurse).evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await compare(nurse, 13, rows, 'right');
      await markEvidence(expected(summaryBox(nurse, /^triage level$/i), `Triage level ${sumLevel || '-'}`), expected(summaryBox(nurse, /^triage zone$/i), `Triage zone ${sumZone || '-'}`), expected(historyItems(nurse).first(), `ประวัติ ${after} รายการ`));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(nurse);
    R.finish();
  });

  // ================================================================================================
  test('ผู้ป่วย ER8 (คัดกรองก่อนปรับหน้าจอ): TC-015 อ่านอย่างเดียว', meta(15), async ({ page, browser }) => {
    const env = process.env.SBH3966_ER8?.split(',');
    const visit: ErVisit = env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] }
      : IS_PROD ? { hn: '6904982', vn: 'V6911135141', en: 'E6911135846' } // AUTO Badge3967N (SBH-3967) คัดกรอง 13 พ.ย. 11:24 ก่อน deploy 17:29
      : { hn: '6932842', vn: 'V69110728538', en: 'E69110733624' }; // AUTO TvQA (SBH-1719) คัดกรอง 7 พ.ย.
    const auth = trackAuthorization(page);
    await gotoVisit(page, visit);
    const saved = await fetchAssessments(page, auth, visit.en);
    const enc = await page.request.get(`/cortex-api/er/encounters/${visit.en}`, { headers: { authorization: auth() } });
    const level = ((await enc.json()) as { clinicalDetails?: { triageLevel?: number } }).clinicalDetails?.triageLevel;
    const firstTri = saved.find((a) => a.kind === 'first_triage') ?? saved[0];
    const nurse = await openNurse(browser);
    nurses.push(nurse);
    const R = runner(nurse);
    R.note('ผู้ป่วยที่ใช้', `ER8 · ${IS_PROD ? 'AUTO Badge3967N (SBH-3967)' : 'AUTO TvQA (SBH-1719)'} · HN ${visit.hn} · ${visit.vn} · ${visit.en} · บันทึก ${firstTri?.assessedAt} (ก่อนตัวแก้ขึ้น${IS_PROD ? ' Prod 13 พ.ย. 17:29' : ' · การ์ดสร้าง 9 พ.ย.'}) · API ESI ${level} / ${firstTri?.zone?.name}`);
    const writes: string[] = [];
    nurse.on('request', (r) => { if (['PUT', 'PATCH', 'DELETE'].includes(r.method()) && !/\/draft/.test(r.url())) writes.push(`${r.method()} ${r.url()}`); });

    await startClip(nurse, tcId(15));
    await R.soft(15, 'ประวัติที่บันทึกก่อนปรับหน้าจอ แสดง ESI / Zone ตรงกับที่บันทึกไว้', async () => {
      await openFromBoard(nurse, visit, R.note);
      await restartVideo(nurse);
      const errors: string[] = [];
      nurse.on('pageerror', (e) => errors.push(e.message));
      const v = await openView(nurse, historyItem(nurse, /การคัดกรองครั้งแรก/), 'การคัดกรองครั้งแรก (ก่อนปรับ)');
      const alerts = norm((await v.view.locator('.ant-alert-error').allInnerTexts()).join(' | '));
      const rows: CompareRow[] = [
        { label: 'ESI (API triageLevel)', values: [`ESI ${level}`, v.esi || '(ไม่แสดง)'], same: v.esi === `ESI ${level}` },
        { label: 'โซน (API zone)', values: [firstTri?.zone?.name ?? '-', v.zone || '(ไม่แสดง)'], same: !!firstTri?.zone?.name && zoneName(v.zone) === firstTri.zone.name },
        { label: 'error ในโหมดอ่าน', values: ['ไม่มี', alerts || (errors.length ? errors.join(' | ').slice(0, 80) : 'ไม่มี')], same: !alerts && !errors.length },
      ];
      await v.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await compare(nurse, 15, rows);
      await markEvidence(expected(v.level, `ESI ${level} · โซน ${firstTri?.zone?.name ?? ''} ตรงกับที่บันทึก`));
      expect(bad(rows)).toEqual([]);
    });
    R.note('คำสั่งเขียนข้อมูล (PUT/PATCH/DELETE ยกเว้นร่าง)', writes.join(' | ') || '(ไม่มี)');
    await hideCompareTable(nurse);
    R.finish();
  });
});

// ปิด Visit ผู้ป่วย ER1–ER7 ที่เทสสร้าง (อ่านจากไฟล์ state ของระบบที่รัน · SBH Prod R207) — ER8 ไม่แตะ
test('SBH-3966 ปิด Visit ผู้ป่วยของเทสที่การเงิน', { tag: ['@SBH-3966-CLOSE'] }, async ({ page }) => {
  test.setTimeout(30 * 60_000);
  const keys = (process.env.SBH3966_CLOSE_KEYS ?? 'ER1,ER2,ER3,ER4,ER5,ER6,ER7').split(',');
  const state = readState();
  const failed: string[] = [];
  for (const key of keys) {
    const v = state.find((x) => x.key === key) ?? state.find((x) => x.key === `${key}-open`);
    if (!v?.hn || !v?.vn) { console.log(`    ${key}: ไม่มีในไฟล์ state — ข้าม`); continue; }
    await test.step(`ปิด Visit ${key} HN ${v.hn} · ${v.vn}`, async () => {
      try {
        const closed = await closeVisitAtCashier(page, v.hn, v.vn);
        console.log(`    ปิด Visit ${key} HN ${v.hn} · ${v.vn} · ${v.en}: ${closed.result}`);
      } catch (e) {
        failed.push(key);
        console.log(`    ปิด Visit ${key} HN ${v.hn} · ${v.vn} ไม่สำเร็จ: ${String((e as Error).message).split('\n')[0].slice(0, 220)}`);
      }
    });
  }
  expect(failed, 'ผู้ป่วยที่ปิด Visit ไม่สำเร็จ').toEqual([]);
});
