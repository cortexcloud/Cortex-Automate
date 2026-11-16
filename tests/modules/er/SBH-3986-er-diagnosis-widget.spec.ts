import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page, Response } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, restartVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { notices, recordNotices, waitNotice } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3986 [ER] [ Form ] แยก widget Diagnosis ออกมาเป็นของ ER — Dev-X (ผู้ใช้สั่ง 12 พ.ย. 2026 "ทดสอบการ์ด + แนบผล บน Dev-X")
// EXE SBH-4083 → HPY SBH-4086 (TC 001–010) · UHP SBH-4088 (TC 011) · EDG SBH-4090 (TC 012–013)
// หน้าจอ Dev-X 12 พ.ย. (index-BjX8h_m7.js · ฟอร์ม /emr-form-artifacts/er-diagnosis-v1.js 11 พ.ย.): หัวส่วน "ER diagnosis" · element <er-diagnosis-v1>
//   แถว [data-dx-index=n]: Search ICD-10 / Diagnosis / Category / Status / Severity / Onset (คำ "Onset" อยู่ในช่อง) + ปุ่มลบ → "+ Add diagnosis" → "Doctor diagnosis note" ล่างสุด
//   OPD Note ของ Dev-X (SBH GENERAL OPD NOTE) ยังใช้ <diagnosis-onset-general-v1> หัว "Diagnosis general" (Onset มีหัวแยก · "+ เพิ่มรายการ")
// 1 เทส = 1 ผู้ป่วย (R9) · TC ทำในหน้าต่าง Doctor · คลิป 1 ไฟล์ต่อ TC (R61) · TC ไม่ผ่านไม่หยุดเทส (soft)
//   A  @SBH-3986-A  ผู้ป่วย ER A (AUTO ใหม่ · คัดกรอง ESI 4 / Urgency): TC-001 → 002 → 003 → 004 บันทึก → 005 เปิดใหม่ → 006 Clinical Summary → 009 / 010 เส้นแบ่ง Overview
//   B  @SBH-3986-B  ผู้ป่วย ER B (AUTO ใหม่ · คัดกรองเหมือน A): TC-011 บันทึกโดยไม่เลือก Diagnosis → TC-012 2 รายการ → TC-013 Onset รายการที่ 2 (ไม่บันทึก)
//   C  @SBH-3986-C  ผู้ป่วย ER C (AUTO ใหม่ · คัดกรอง Trauma ESI 3): TC-007 ฟอร์มแพทย์ Trauma
//   D  @SBH-3986-D  ผู้ป่วย OPD D (AUTO · Visit OPD อายุรกรรม เช็คอินแล้ว — ผู้ใช้เลือก "สร้างผู้ป่วย OPD ใหม่" สร้างตอนสำรวจ): TC-008 OPD Note
// ทำต่อ: SBH3986_<A|B|C|D>=HN,VN,EN = ใช้ผู้ป่วยเดิม (ข้ามขั้นเตรียม) · SBH3986_KEEP=1 = ไม่ปิด Visit ท้ายเทส · SBH3986_ONLY=TC-004,TC-005 = เล่นเฉพาะ TC
// รัน: npx playwright test --headed --grep "@SBH-3986-A( |$)"

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = { 1: 'SBH-4093', 2: 'SBH-4095', 3: 'SBH-4097', 4: 'SBH-4099', 5: 'SBH-4100', 6: 'SBH-4101', 7: 'SBH-4102', 8: 'SBH-4103', 9: 'SBH-4104', 10: 'SBH-4105', 11: 'SBH-4106', 12: 'SBH-4107', 13: 'SBH-4108' };
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = (key: string, ...tcs: number[]) => ({ tag: ['@SBH-3986', `@SBH-3986-${key}`, ...tcs.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-3986'), ...tcs.map((n) => linear(ISSUE[n]))] });
const only = () => process.env.SBH3986_ONLY?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const runs = (n: number) => !only() || only()!.includes(tcId(n));
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);
const SAVES = /clinical-form-groups\/[^/]+\/saves$/;
const TRIAGE_SAVED = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';
const DX1 = { code: 'S52.5', search: 'S525' };
const DX2 = { code: 'S80.0', search: 'S800' };
const NOTE_TEXT = 'ทดสอบ SBH-3986';
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());
const ONSET_TIME = '08:00';

const STATE_FILE = path.resolve('.cache/3986/state.json');
const readState = (): Record<string, ErVisit> => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
function remember(key: string, v: ErVisit) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ ...readState(), [key]: v }, null, 2));
}
function reuse(key: string): ErVisit | null {
  const env = process.env[`SBH3986_${key}`]?.split(',');
  return env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] } : null;
}

// ------------------------------------------------------------------------------------------------
// หน้าต่าง Doctor (context แยก · อัดวิดีโอ video-Doctor.webm) — แบบ SBH-3896
async function openDoctor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(recordNotices);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Doctor');
  return page;
}

/** ER Dashboard → กด Patient Card (ข้อความ HN บนการ์ด) → รอหน้าผู้ป่วย */
async function clickPatientCard(page: Page, hn: string) {
  await gotoErDashboard(page);
  const target = page.getByRole('main').getByText(`HN: ${hn}`, { exact: true }).first();
  await expect(target, `ต้องเห็นการ์ดผู้ป่วย HN ${hn} บน ER Dashboard`).toBeVisible({ timeout: 60_000 });
  await target.scrollIntoViewIfNeeded();
  await restartVideo(page);
  await markEvidence(clicked(target, 'Patient Card'));
  await snapEvidence(page, `ก่อนกด — Patient Card ${hn}`);
  await clearEvidenceMarks(page);
  await target.click();
  await expect(page.getByRole('main').getByText(`HN ${hn}`, { exact: true }).first(), 'ต้องเปิดหน้าผู้ป่วย').toBeVisible({ timeout: 90_000 });
}

// ส่วน ER diagnosis ของฟอร์มแพทย์
const pn = (p: Page) => physicianNotePanel(p);
const dxHeader = (p: Page) => pn(p).getByText('ER diagnosis', { exact: true }).first();
const dxEl = (p: Page) => pn(p).locator('er-diagnosis-v1').first();
const dxRow = (p: Page, i: number) => dxEl(p).locator(`[data-dx-index="${i}"]`).first();
const F = {
  search: (r: Locator) => r.getByRole('combobox', { name: 'Search ICD-10' }).first(),
  desc: (r: Locator) => r.locator('mb-input[path$="clinical_description"]').first(),
  category: (r: Locator) => r.locator('mb-select[aria-label="Diagnostic category"]').first(),
  status: (r: Locator) => r.locator('mb-select[aria-label="Diagnostic status"]').first(),
  severity: (r: Locator) => r.locator('mb-text-select[aria-label="Severity"]').first(),
  onsetWrap: (r: Locator) => r.locator('.dx-date-wrap').first(),
  onset: (r: Locator) => r.getByLabel('Onset date and time').first(),
  remove: (r: Locator) => r.getByRole('button', { name: /Remove diagnosis/ }).first(),
};
const addButton = (p: Page) => dxEl(p).getByRole('button', { name: /Add diagnosis/ }).first();
const noteArea = (p: Page) => dxEl(p).locator('.diagnosis-note').first();
const noteInput = (p: Page) => dxEl(p).locator('mb-input[path$="doctor_diagnosis_note/synopsis"] textarea').first();
const headerSave = (p: Page) => p.getByRole('heading', { name: 'ER Physician Note', exact: true }).locator('xpath=ancestor::*[.//button[contains(normalize-space(),"บันทึก")]][1]').getByRole('button', { name: /บันทึก/ }).first();

/** element เป็นกล่องสุดท้ายที่มองเห็นในฟอร์มส่วนนั้น (ไม่มีช่องอื่นอยู่ใต้) — วัดจากพี่น้องใน .form-content (กล่องนอกสุดรวมเมนู dropdown ที่ซ่อน ทำให้ขอบล่างเพี้ยน — C2 13 พ.ย.) */
const isLastBlock = (l: Locator) => l.evaluate((el) => {
  const kids = Array.from(el.parentElement?.children ?? []).filter((k) => (k as HTMLElement).getBoundingClientRect().height > 0);
  return kids[kids.length - 1] === el;
});

type Box = { x: number; y: number; width: number; height: number };
const box = async (l: Locator): Promise<Box> => (await l.boundingBox()) ?? { x: NaN, y: NaN, width: NaN, height: NaN };
const r0 = (n: number) => Math.round(n);

/** ข้อความ + ค่าในช่อง (ไล่ shadow DOM) ของ element */
async function deepRead(l: Locator): Promise<string> {
  return l.evaluate((root) => {
    const out: string[] = [];
    const walk = (s: Element | ShadowRoot) => {
      for (const el of Array.from(s.children)) {
        const r = (el as HTMLElement).getBoundingClientRect();
        if (r.width === 0 || r.height === 0) {
          if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!);
          continue;
        }
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          if (el.value && el.type !== 'hidden') out.push(el.value);
        } else {
          for (const c of Array.from(el.childNodes)) if (c.nodeType === 3 && c.textContent?.trim()) out.push(c.textContent.trim());
        }
        if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!);
        walk(el);
      }
    };
    if ((root as HTMLElement).shadowRoot) walk((root as HTMLElement).shadowRoot!);
    walk(root);
    return out.join(' | ');
  });
}

/** รอส่วน ER diagnosis โหลด (แถว 1 ขึ้น) แล้วเลื่อนให้อยู่กลางจอ */
async function showDx(p: Page) {
  await expect(pn(p).getByRole('heading', { name: 'ER Physician Note', exact: true }), 'แผงขวาต้องมีหัว ER Physician Note').toBeVisible({ timeout: 120_000 });
  await expect(dxRow(p, 0), 'ส่วน ER diagnosis ต้องโหลดแถวรายการ').toBeVisible({ timeout: 150_000 });
  await dxEl(p).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(1_200);
}

/** ค้น ICD ในแถว แล้วเลือกตัวเลือกแรกที่ขึ้นต้นด้วยรหัส */
async function pickIcd(p: Page, row: Locator, dx: { code: string; search: string }): Promise<string> {
  const search = F.search(row);
  await search.click();
  await p.keyboard.type(dx.search, { delay: 60 });
  const re = new RegExp(`^\\s*${dx.code.replace('.', '\\.?')}\\b`);
  const option = p.getByRole('option').filter({ visible: true }).filter({ hasText: re }).first();
  await expect(option, `ค้น ICD ${dx.code} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  const text = norm(await option.innerText());
  await option.click();
  await p.waitForTimeout(1_200);
  return text;
}

/**
 * เลือกตัวเลือกของ select ในฟอร์ม (mb-select / mb-text-select → sl-dropdown + sl-menu-item ไม่ใช่ role=option) — name = ตัวเลือกที่ต้องการ / undefined = ตัวเลือกแรก
 * Dev-X 13 พ.ย. 2026: คลิกเมาส์ที่ช่อง Category / Status รายการไม่กาง (Severity กาง) · กด Enter ที่ช่องแล้วกาง → คลิกก่อน ไม่กางค่อยกด Enter · คืนวิธีที่กางได้
 */
async function pickSelect(p: Page, field: Locator, name?: RegExp): Promise<{ text: string; how: string }> {
  const combo = field.getByRole('combobox').first();
  const items = field.locator('sl-menu-item');
  const open = () => items.first().evaluate((e) => e.getBoundingClientRect().width > 0).catch(() => false);
  let how = 'คลิก';
  await combo.click();
  await p.waitForTimeout(700);
  if (!(await open())) {
    how = 'กด Enter (คลิกแล้วรายการไม่กาง)';
    await combo.focus();
    await p.keyboard.press('Enter');
    await expect.poll(open, { message: 'รายการตัวเลือกต้องกาง', timeout: 10_000 }).toBe(true);
  }
  const item = name ? items.filter({ hasText: name }).first() : items.first();
  const text = norm(await item.innerText());
  await item.click();
  await p.waitForTimeout(600);
  return { text, how };
}

/** ตำแหน่งช่องในแถว: top / bottom ของกล่องช่อง (ไม่รวมป้ายหัว) */
async function rowLayout(row: Locator) {
  const fields = {
    'Search ICD-10': await box(F.search(row).locator('xpath=..')),
    Diagnosis: await box(F.desc(row)),
    Category: await box(F.category(row)),
    Status: await box(F.status(row)),
    Severity: await box(F.severity(row)),
    Onset: await box(F.onsetWrap(row)),
  };
  const hint = await box(F.onsetWrap(row).locator('.dx-date-hint'));
  return { fields, hint };
}

// ------------------------------------------------------------------------------------------------
// ขั้นเตรียม (หน้าหลัก Super_User แทนพยาบาล)
async function pickZone(page: Page, zone: string) {
  const button = erTriagePanel(page).locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
}

async function prepareEr(page: Page, key: 'A' | 'B' | 'C', trauma: boolean, say: (t: string, d: string) => void): Promise<ErVisit> {
  const old = reuse(key);
  if (old) {
    say(`ผู้ป่วย ER ${key}`, `ใช้รายเดิม HN ${old.hn} · ${old.vn} · ${old.en}`);
    return old;
  }
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ER ${key} AUTO ใหม่ + คัดกรอง ${trauma ? 'Trauma ESI 3' : 'Non-Trauma ESI 4'} / Urgency`, async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient(`Dx${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    remember(key, visit);
    say(`ผู้ป่วย ER ${key}`, `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ใช้ซ้ำ: SBH3986_${key}=${visit.hn},${visit.vn},${visit.en}`);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    const panel = erTriagePanel(page);
    if (trauma) {
      await expect(panel.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first()).toBeVisible({ timeout: 90_000 });
      await panel.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first().getByText('Trauma', { exact: true }).click();
    }
    await fillErTriageForm(page, { level: trauma ? 3 : 4, vitals: VITALS_NORMAL, chiefComplaint: true });
    await pickZone(page, 'Urgency');
    const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
    await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en}`);
    await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน Urgency`);
    await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
    return visit;
  });
}

async function closeAll(page: Page, visits: ErVisit[]) {
  if (process.env.SBH3986_KEEP) {
    for (const v of visits) console.log(`    หลังเทส: ไม่ปิด Visit (KEEP) HN ${v.hn} · ${v.vn} · ${v.en}`);
    return;
  }
  for (const v of visits) {
    await startClip(page, 'cleanup').catch(() => undefined);
    const result = await closeVisitAtCashier(page, v.hn, v.vn).then(
      (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
      (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
    );
    test.info().annotations.push({ type: 'หลังเทส', description: `HN ${v.hn} · ${v.vn} · ${v.en}: ${result}` });
    console.log(`    หลังเทส: HN ${v.hn} · ${v.vn} · ${v.en}: ${result}`);
  }
}

/** กดบันทึกฟอร์มแพทย์ → { res (POST saves หรือ undefined), notice } */
async function clickSave(doc: Page, waitMs = 30_000): Promise<{ res?: Response; notice: string }> {
  const save = headerSave(doc);
  const before = (await notices(doc)).length;
  const resP = doc.waitForResponse((r) => r.request().method() === 'POST' && SAVES.test(r.url()), { timeout: waitMs }).catch(() => undefined);
  await save.click();
  const res = await resP;
  const notice = await waitNotice(doc, before, /./, res ? 15_000 : 3_000);
  return { res, notice: norm(notice) };
}

test.describe('SBH-3986 ER diagnosis แยกเป็นของ ER (Dev-X)', () => {
  test.describe.configure({ timeout: 1_800_000 });

  // ================================================================================================
  test('A: TC-001–006 · 009 · 010 ส่วน ER diagnosis + บันทึก + Clinical Summary + เส้นแบ่ง Overview (ผู้ป่วย ER A · Doctor)', meta('A', 1, 2, 3, 4, 5, 6, 9, 10), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'A', false, note);
      if (!reuse('A')) made.push(visit);
      const doc = await openDoctor(browser);
      windows.push(doc);
      const d = makeRunner(doc);
      const row = dxRow(doc, 0);

      // ─── TC-001
      if (runs(1)) {
        await startClip(doc, tcId(1));
        await d.soft(`${TC(1)} ขั้น 1-3 แพทย์ ห้องฉุกเฉิน > กด Patient Card ผู้ป่วย ER A (HN ${visit.hn}) > ER Physician Note`, async () => {
          await clickPatientCard(doc, visit.hn);
          await showDx(doc);
          await markEvidence(expected(pn(doc).getByRole('heading', { name: 'ER Physician Note', exact: true }), 'ER Physician Note'));
        });
        await d.soft(`${TC(1)} ขั้น 4 ส่วน ER diagnosis: ช่อง Search ICD-10 / Diagnosis / Category / Status / Severity / Onset / Doctor diagnosis note + ปุ่ม + Add diagnosis`, async () => {
          await clearEvidenceMarks(doc);
          await showDx(doc);
          const broken = await pn(doc).getByText('ไม่สามารถแสดงฟอร์มได้').count();
          const vis = async (l: Locator) => ((await l.isVisible().catch(() => false)) ? 'แสดง' : 'ไม่แสดง');
          const rows: CompareRow[] = [
            { label: 'หัวส่วน', values: ['ER diagnosis', (await dxHeader(doc).isVisible()) ? 'ER diagnosis' : '(ไม่พบ)'], same: await dxHeader(doc).isVisible() },
            { label: '"ไม่สามารถแสดงฟอร์มได้"', values: ['ไม่แสดง', broken ? 'แสดง' : 'ไม่แสดง'], same: broken === 0 },
            ...([['Search ICD-10', F.search(row)], ['Diagnosis', F.desc(row)], ['Category', F.category(row)], ['Status', F.status(row)], ['Severity', F.severity(row)], ['Onset', F.onsetWrap(row)]] as const).map(([k, l]) => ({ label: k, values: ['แสดง', ''], same: false, l })),
            { label: 'Doctor diagnosis note (Free Text)', values: ['แสดง', await vis(noteInput(doc))], same: (await vis(noteInput(doc))) === 'แสดง' },
            { label: '+ Add diagnosis', values: ['แสดง', await vis(addButton(doc))], same: (await vis(addButton(doc))) === 'แสดง' },
          ] as (CompareRow & { l?: Locator })[];
          for (const r of rows as (CompareRow & { l?: Locator })[]) if (r.l) { r.values[1] = await vis(r.l); r.same = r.values[1] === 'แสดง'; delete r.l; }
          d.note(`${TC(1)} ข้อความในส่วน`, await deepRead(dxEl(doc)));
          await showCompareTable(doc, `${ISSUE[1]} ${tcId(1)} ส่วน ER diagnosis`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '560px' });
          await markEvidence(expected(dxHeader(doc), 'ER diagnosis'), expected(row, 'ช่องครบในแถว'), expected(addButton(doc)), expected(noteArea(doc), 'Doctor diagnosis note'));
          expect(bad(rows), 'Expected: ส่วน ER diagnosis แสดงช่อง / ปุ่มครบ').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      } else {
        await clickPatientCard(doc, visit.hn);
        await showDx(doc);
      }

      // ─── TC-002 Free Text ล่างสุด
      if (runs(2)) {
        await startClip(doc, tcId(2));
        await d.soft(`${TC(2)} ขั้น 3-4 ตำแหน่งกล่อง Free Text (Doctor diagnosis note): ล่างสุดของส่วน ใต้รายการ Diagnosis`, async () => {
          await showDx(doc);
          const rowB = await box(row);
          const addB = await box(addButton(doc));
          const noteB = await box(noteArea(doc));
          const secB = await box(dxEl(doc));
          const below = noteB.y >= rowB.y + rowB.height - 1 && noteB.y >= addB.y + addB.height - 1;
          const last = Math.abs(noteB.y + noteB.height - (secB.y + secB.height)) <= 24;
          const rows: CompareRow[] = [
            { label: 'Free Text อยู่ใต้แถวรายการ', values: ['ใต้แถว', `แถว y ${r0(rowB.y)}–${r0(rowB.y + rowB.height)} · Free Text y ${r0(noteB.y)}`], same: below },
            { label: 'Free Text อยู่ใต้ + Add diagnosis', values: ['ใต้ปุ่ม', `ปุ่ม y ${r0(addB.y)} · Free Text y ${r0(noteB.y)}`], same: noteB.y >= addB.y + addB.height - 1 },
            { label: 'ไม่มีช่องอื่นใต้ Free Text', values: ['ล่างสุด', `ขอบล่าง Free Text ${r0(noteB.y + noteB.height)} · ขอบล่างส่วน ${r0(secB.y + secB.height)}`], same: last },
          ];
          await showCompareTable(doc, `${ISSUE[2]} ${tcId(2)} ตำแหน่ง Free Text`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '560px' });
          await markEvidence(expected(noteArea(doc), 'Free Text ล่างสุด'), { target: row });
          expect(bad(rows), 'Expected: Free Text อยู่ล่างสุดของส่วน ใต้รายการ Diagnosis').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }

      // ─── TC-003 Onset เส้นเดียวกับช่องอื่น
      if (runs(3)) {
        await startClip(doc, tcId(3));
        await d.soft(`${TC(3)} ขั้น 3-4 ช่อง Onset ของรายการที่ 1 อยู่แนวเส้นเดียวกับช่องอื่นในแถว`, async () => {
          await showDx(doc);
          const { fields, hint } = await rowLayout(row);
          const on = fields.Onset;
          const rows: CompareRow[] = Object.entries(fields).filter(([k]) => k !== 'Onset' && k !== 'Search ICD-10').map(([k, b]) => ({
            label: `เทียบ ${k}`,
            values: ['ขอบบน / ล่างตรงกัน', `${k} ${r0(b.y)}–${r0(b.y + b.height)} · Onset ${r0(on.y)}–${r0(on.y + on.height)}`],
            same: Math.abs(b.y - on.y) <= 2 && Math.abs(b.y + b.height - (on.y + on.height)) <= 2,
          }));
          rows.push({ label: 'หัว "Onset"', values: ['อยู่ในช่อง (ไม่ดันช่องลง)', hint.y >= on.y - 1 && hint.y + hint.height <= on.y + on.height + 1 ? 'อยู่ในช่อง' : `แยกบรรทัด y ${r0(hint.y)}`], same: hint.y >= on.y - 1 && hint.y + hint.height <= on.y + on.height + 1 });
          d.note(`${TC(3)} พิกัดช่อง`, Object.entries(fields).map(([k, b]) => `${k} x${r0(b.x)} y${r0(b.y)} w${r0(b.width)} h${r0(b.height)}`).join(' · '));
          await showCompareTable(doc, `${ISSUE[3]} ${tcId(3)} Onset แนวเดียวกับช่องอื่น`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '600px' });
          await markEvidence(expected(F.onsetWrap(row), 'Onset'), { target: F.status(row) }, { target: F.severity(row) });
          expect(bad(rows), 'Expected: Onset อยู่แนวเส้นเดียวกับช่องอื่นในแถว').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }

      // ─── TC-004 บันทึก
      if (runs(4)) {
        await startClip(doc, tcId(4));
        await d.soft(`${TC(4)} ขั้น 3-4 เลือก ${DX1.code} · Status Confirmed · Severity ตัวเลือกแรก · Onset วันนี้ ${ONSET_TIME} · Free Text "${NOTE_TEXT}"`, async () => {
          await showDx(doc);
          const icd = await pickIcd(doc, row, DX1);
          const statusNow = norm(await deepRead(F.status(row)));
          const st = /Confirmed/.test(statusNow) ? { text: 'Confirmed', how: 'ระบบใส่ให้' } : await pickSelect(doc, F.status(row), /^Confirmed$/);
          const sevPick = await pickSelect(doc, F.severity(row));
          const sev = sevPick.text;
          d.note(`${TC(4)} วิธีเลือก`, `Status ${st.text} (${st.how}) · Severity ${sev} (${sevPick.how})`);
          await F.onset(row).fill(`${today()}T${ONSET_TIME}`);
          await noteInput(doc).fill(NOTE_TEXT);
          await doc.waitForTimeout(800);
          d.note(`${TC(4)} ค่าที่กรอก`, `ICD ${icd} · Severity ${sev} · Onset ${today()} ${ONSET_TIME} · แถว: ${await deepRead(row)}`);
          await dxEl(doc).evaluate((el) => el.scrollIntoView({ block: 'center' }));
          await markEvidence(filled(F.search(row).locator('xpath=..'), DX1.code), filled(F.status(row), 'Confirmed'), filled(F.severity(row), sev), filled(F.onsetWrap(row)), filled(noteInput(doc), NOTE_TEXT));
          await snapEvidence(doc, 'TC-004 ค่าที่กรอก');
          await clearEvidenceMarks(doc);
        });
        await d.soft(`${TC(4)} ขั้น 5 กดบันทึก → บันทึกสำเร็จ ขึ้น "บันทึกจากแบบฟอร์มนี้: (วันเวลา) โดย (ชื่อแพทย์)"`, async () => {
          await pn(doc).getByRole('heading', { name: 'ER Physician Note', exact: true }).scrollIntoViewIfNeeded();
          await markEvidence(clicked(headerSave(doc), 'บันทึก'));
          await snapEvidence(doc, 'ก่อนกด — บันทึก ER Physician Note');
          await clearEvidenceMarks(doc);
          const { res, notice } = await clickSave(doc);
          d.note(`${TC(4)} ผลบันทึก`, `POST saves ${res ? res.status() : '(ไม่ได้ส่ง)'} · แจ้งเตือน "${notice}"`);
          const saved = pn(doc).getByText(/บันทึกจากแบบฟอร์มนี้/).first();
          await saved.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
          const savedText = (await saved.isVisible().catch(() => false)) ? norm(await saved.innerText()) : '';
          const rows: CompareRow[] = [
            { label: 'POST saves', values: ['2xx', res ? String(res.status()) : '(ไม่ได้ส่ง)'], same: !!res && res.status() < 300 },
            { label: 'แจ้งเตือน', values: ['บันทึกสำเร็จ', notice || '(ไม่มี)'], same: /สำเร็จ/.test(notice) && !/ไม่สำเร็จ/.test(notice) },
            { label: 'บันทึกจากแบบฟอร์มนี้', values: ['(วันเวลา) โดย (ชื่อแพทย์)', savedText || '(ไม่แสดง)'], same: /บันทึกจากแบบฟอร์มนี้.*โดย/.test(savedText) },
          ];
          await showCompareTable(doc, `${ISSUE[4]} ${tcId(4)} บันทึก ER Physician Note`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '600px' });
          if (savedText) await markEvidence(expected(saved, 'บันทึกจากแบบฟอร์มนี้'));
          expect(bad(rows), 'Expected: บันทึกสำเร็จ').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }

      // ─── TC-005 เปิดใหม่ ค่าครบ
      if (runs(5)) {
        await startClip(doc, tcId(5));
        await d.soft(`${TC(5)} ขั้น 2 รีเฟรช > กด Patient Card ผู้ป่วย ER A > ER Physician Note`, async () => {
          await doc.reload({ waitUntil: 'domcontentloaded' });
          await clickPatientCard(doc, visit.hn);
          await showDx(doc);
          await markEvidence(expected(dxHeader(doc), 'ER diagnosis'));
        });
        await d.soft(`${TC(5)} ขั้น 3 ค่าในส่วน Diagnosis: ${DX1.code} · Confirmed · Severity · Onset วันนี้ ${ONSET_TIME} · Free Text "${NOTE_TEXT}"`, async () => {
          await clearEvidenceMarks(doc);
          await showDx(doc);
          const all = await deepRead(dxEl(doc));
          const onsetVal = await F.onset(row).inputValue().catch(() => '');
          const noteVal = await noteInput(doc).inputValue().catch(() => '');
          const rowText = await deepRead(row);
          const rows: CompareRow[] = [
            { label: 'ICD', values: [DX1.code, (rowText.match(/S52\.?5[^|]*/)?.[0] ?? '(ไม่พบ)').slice(0, 60)], same: /S52\.?5/.test(rowText) },
            { label: 'Category', values: ['Principal', /Principal/.test(rowText) ? 'Principal' : '(ไม่พบ)'], same: /Principal/.test(rowText) },
            { label: 'Status', values: ['Confirmed', /Confirmed/.test(rowText) ? 'Confirmed' : '(ไม่พบ)'], same: /Confirmed/.test(rowText) },
            { label: 'Severity', values: ['มีค่า (ตัวเลือกแรก)', (await deepRead(F.severity(row))) || '(ว่าง)'], same: !!norm(await deepRead(F.severity(row))) && !/^Severity$/.test(norm(await deepRead(F.severity(row)))) },
            { label: 'Onset', values: [`${today()}T${ONSET_TIME}`, onsetVal || '(ว่าง)'], same: onsetVal === `${today()}T${ONSET_TIME}` },
            { label: 'Free Text', values: [NOTE_TEXT, noteVal || '(ว่าง)'], same: noteVal === NOTE_TEXT },
          ];
          d.note(`${TC(5)} ข้อความในส่วน`, all);
          await showCompareTable(doc, `${ISSUE[5]} ${tcId(5)} ค่าที่บันทึกแสดงกลับ`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '600px' });
          await markEvidence(expected(row, `${DX1.code} · Confirmed · Onset`), expected(noteArea(doc), NOTE_TEXT));
          expect(bad(rows), 'Expected: ค่าที่บันทึกแสดงกลับครบ').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }

      // ─── TC-006 Clinical Summary
      if (runs(6)) {
        await startClip(doc, tcId(6));
        await d.soft(`${TC(6)} ขั้น 2 ช่อง "การวินิจฉัยหลัก (PRINCIPAL DIAGNOSIS)" ใน Clinical Summary แสดง ${DX1.code}`, async () => {
          const label = doc.getByRole('main').getByText(/การวินิจฉัยหลัก/).first();
          await expect(label).toBeVisible({ timeout: 60_000 });
          const field = label.locator('xpath=following::*[self::input or self::textarea or contains(@class,"ant-input") or self::div][1]');
          await label.evaluate((el) => el.scrollIntoView({ block: 'center' }));
          let value = '';
          await expect.poll(async () => {
            value = norm(await label.locator('xpath=..').evaluate((el) => {
              const vals = Array.from(el.querySelectorAll('input,textarea')).map((i) => (i as HTMLInputElement).value);
              return [...vals, (el as HTMLElement).innerText].join(' ');
            }));
            return /S52\.?5|lower end of radius/i.test(value);
          }, { timeout: 30_000, intervals: [2_000] }).toBe(true).catch(() => undefined);
          const shown = value.replace(/การวินิจฉัยหลัก\s*\(PRINCIPAL DIAGNOSIS\)/i, '').trim();
          const rows: CompareRow[] = [{ label: 'การวินิจฉัยหลัก', values: [`${DX1.code} (ไม่ใช่ "-")`, shown || '(ว่าง)'], same: /S52\.?5|lower end of radius/i.test(shown) }];
          d.note(`${TC(6)} ค่าในช่อง`, shown);
          await showCompareTable(doc, `${ISSUE[6]} ${tcId(6)} Clinical Summary`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '560px' });
          await markEvidence(expected(field.first(), `การวินิจฉัยหลัก ${shown.slice(0, 40)}`));
          expect(bad(rows), 'Expected: การวินิจฉัยหลักแสดง ICD ที่บันทึก').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }

      // ─── TC-009 / 010 เส้นแบ่ง Overview
      const splitter = doc.getByRole('main').locator('.ant-splitter').first();
      const panels = splitter.locator(':scope > .ant-splitter-panel');
      const dragger = splitter.locator('.ant-splitter-bar-dragger').first();
      const widths = async () => ({ left: await box(panels.nth(0)), right: await box(panels.nth(1)) });
      const drag = async (dx: number) => {
        const b = await box(dragger);
        const x = b.x + b.width / 2;
        const y = b.y + Math.min(b.height / 2, 400);
        await doc.mouse.move(x, y);
        await doc.mouse.down();
        await doc.mouse.move(x + dx, y, { steps: 20 });
        await doc.mouse.up();
        await doc.waitForTimeout(1_200);
      };
      for (const [n, dx, dir] of [[9, 250, 'ขวา'], [10, -500, 'ซ้าย']] as const) {
        if (!runs(n)) continue;
        await startClip(doc, tcId(n));
        await d.soft(`${TC(n)} ขั้น 3 ลากเส้นแบ่งระหว่าง Clinical Summary กับ Clinical Information ไปทาง${dir}`, async () => {
          await doc.getByRole('main').getByText('Clinical Summary', { exact: true }).first().scrollIntoViewIfNeeded();
          await expect(dragger, 'ต้องมีเส้นแบ่งแผง').toBeVisible({ timeout: 30_000 });
          const before = await widths();
          await markEvidence(clicked(dragger, `ลากไปทาง${dir}`));
          await snapEvidence(doc, `ก่อนลาก — ${tcId(n)}`);
          await clearEvidenceMarks(doc);
          await drag(dx);
          const after = await widths();
          const overlap = after.left.x + after.left.width > after.right.x + 2;
          const wider = n === 9;
          const rows: CompareRow[] = [
            { label: 'แผงซ้าย (Clinical Summary)', values: [wider ? 'กว้างขึ้น' : 'แคบลง', `${r0(before.left.width)} → ${r0(after.left.width)} px`], same: wider ? after.left.width > before.left.width + 50 : after.left.width < before.left.width - 50 },
            { label: 'แผงขวา (Clinical Information)', values: [wider ? 'แคบลง' : 'กว้างขึ้น', `${r0(before.right.width)} → ${r0(after.right.width)} px`], same: wider ? after.right.width < before.right.width - 50 : after.right.width > before.right.width + 50 },
            { label: 'เนื้อหา 2 แผงทับกัน', values: ['ไม่ทับ', overlap ? 'ทับ' : `ไม่ทับ (ซ้ายจบ ${r0(after.left.x + after.left.width)} · ขวาเริ่ม ${r0(after.right.x)})`], same: !overlap },
          ];
          await showCompareTable(doc, `${ISSUE[n]} ${tcId(n)} ลากเส้นแบ่งไปทาง${dir}`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom' });
          await markEvidence(expected(panels.nth(0).getByText('Clinical Summary', { exact: true }).first(), wider ? 'แผงซ้ายกว้างขึ้น' : 'แผงซ้ายแคบลง'), expected(pn(doc).getByRole('heading', { name: 'ER Physician Note', exact: true }), wider ? 'แผงขวาแคบลง' : 'แผงขวากว้างขึ้น'));
          expect(bad(rows), `Expected: ลากไปทาง${dir} แผงเปลี่ยนขนาด ไม่ทับกัน`).toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }
      await startClip(doc, 'after');
      d.finish();
      finish();
    } finally {
      for (const w of windows) {
        await finishVideo(w).catch(() => undefined);
        await w.context().close().catch(() => undefined);
      }
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  test('B: TC-011 บันทึกไม่เลือก Diagnosis · TC-012 Free Text 2 รายการ · TC-013 Onset รายการที่ 2 (ผู้ป่วย ER B · Doctor)', meta('B', 11, 12, 13), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'B', false, note);
      if (!reuse('B')) made.push(visit);
      const doc = await openDoctor(browser);
      windows.push(doc);
      const d = makeRunner(doc);

      // ─── TC-011
      if (runs(11)) {
        await startClip(doc, tcId(11));
        // Retest 13 พ.ย.: จดค่า required ของส่วน ER diagnosis จากโครงฟอร์ม (รอบแรก required:false)
        const reqSeen = new Set<string>();
        doc.on('response', async (r) => {
          if (!/clinical-form-groups/.test(r.url()) || r.request().method() !== 'GET') return;
          const body = await r.text().catch(() => '');
          for (const m of body.matchAll(/"templateId":"er_diagnosis_v1"[^{}]*?"required":(true|false)/g)) reqSeen.add(m[1]);
        });
        await d.soft(`${TC(11)} ขั้น 1-3 แพทย์ ห้องฉุกเฉิน > กด Patient Card ผู้ป่วย ER B (HN ${visit.hn}) > ER Physician Note ไม่เลือก Diagnosis`, async () => {
          await clickPatientCard(doc, visit.hn);
          await showDx(doc);
          const rowText = norm(await deepRead(dxRow(doc, 0)));
          d.note(`${TC(11)} แถว 1 ก่อนกด`, rowText);
          await markEvidence(expected(dxRow(doc, 0), 'ยังไม่เลือก Diagnosis'));
        });
        await d.soft(`${TC(11)} ขั้น 4 กดบันทึก → บันทึกไม่สำเร็จ · ส่วน Diagnosis มีข้อความให้ระบุ Diagnosis`, async () => {
          await clearEvidenceMarks(doc);
          await pn(doc).getByRole('heading', { name: 'ER Physician Note', exact: true }).scrollIntoViewIfNeeded();
          await markEvidence(clicked(headerSave(doc), 'บันทึก'));
          await snapEvidence(doc, 'ก่อนกด — บันทึก (ไม่เลือก Diagnosis)');
          await clearEvidenceMarks(doc);
          // Dev-X 13 พ.ย. รอบแรก: กดบันทึกแล้วปุ่มหมุน ~20 วิ ก่อนขึ้น "บันทึก ER Physician Note สำเร็จ" (รอ 10 วิไม่พอ) → รอ 60 วิ
          const save = headerSave(doc);
          const before = (await notices(doc)).length;
          const resP = doc.waitForResponse((r) => r.request().method() === 'POST' && SAVES.test(r.url()), { timeout: 60_000 }).catch(() => undefined);
          await save.click();
          const res = await resP;
          const notice = norm(await waitNotice(doc, before, /บันทึก|กรุณา|ไม่สำเร็จ|Diagnosis/i, res ? 20_000 : 5_000));
          const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
          if (await toast.isVisible().catch(() => false)) {
            await toast.hover({ timeout: 3_000 }).catch(() => undefined);
            await markEvidence(alerted(toast, `ไม่ควรบันทึกได้ · จริง: ${notice.slice(0, 40)}`)).catch(() => undefined);
            await snapEvidence(doc, 'หลังกด — แจ้งเตือนหลังบันทึก (ไม่เลือก Diagnosis)');
            await clearEvidenceMarks(doc);
          }
          await doc.mouse.move(1300, 600);
          await doc.waitForTimeout(1_500);
          // ข้อความเตือนในฟอร์ม (shadow DOM) + ขอบแดงของส่วน
          const msgs = await pn(doc).evaluate((root) => {
            const out = new Set<string>();
            const walk = (s: Element | ShadowRoot) => {
              for (const el of Array.from(s.querySelectorAll('*'))) {
                const own = Array.from(el.childNodes).filter((c) => c.nodeType === 3).map((c) => c.textContent ?? '').join('').trim();
                if (own && /กรุณา|required|Enter a diagnosis|ระบุ/i.test(own) && (el as HTMLElement).getBoundingClientRect().width > 0) out.add(own);
                if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!);
              }
            };
            walk(root);
            return [...out];
          });
          const savedLine = pn(doc).getByText(/บันทึกจากแบบฟอร์มนี้/).first();
          const saved = await savedLine.count();
          const savedText = saved ? norm(await savedLine.innerText().catch(() => '')) : '';
          d.note(`${TC(11)} โครงฟอร์ม`, `er_diagnosis_v1 required: ${[...reqSeen].join(',') || '(ไม่เห็น)'}`);
          d.note(`${TC(11)} ผล`, `POST saves ${res ? res.status() : '(ไม่ได้ส่ง)'} · แจ้งเตือน "${notice}" · ข้อความในฟอร์ม: ${msgs.join(' | ') || '(ไม่มี)'}`);
          const rows: CompareRow[] = [
            { label: 'บันทึก (POST saves)', values: ['ไม่สำเร็จ / ไม่ส่ง', res ? String(res.status()) : 'ไม่ได้ส่ง'], same: !res || res.status() >= 400 },
            { label: 'ข้อความให้ระบุ Diagnosis', values: ['แสดง', [notice, ...msgs].filter(Boolean).join(' · ').slice(0, 90) || '(ไม่มี)'], same: [notice, ...msgs].some((t) => /diagnosis|วินิจฉัย/i.test(t)) },
            { label: '"บันทึกจากแบบฟอร์มนี้" ใหม่', values: ['ไม่มี', saved ? savedText.slice(0, 60) : 'ไม่มี'], same: saved === 0 },
          ];
          if (saved) {
            await savedLine.scrollIntoViewIfNeeded().catch(() => undefined);
            await showCompareTable(doc, `${ISSUE[11]} ${tcId(11)} บันทึกโดยไม่เลือก Diagnosis`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '600px' });
            await markEvidence(alerted(savedLine, `ไม่ควรบันทึกได้ · จริง: บันทึกแล้ว`)).catch(() => undefined);
            await snapEvidence(doc, 'TC-011 บรรทัดบันทึกจากแบบฟอร์มนี้');
            await clearEvidenceMarks(doc);
            await hideCompareTable(doc);
          }
          await dxEl(doc).evaluate((el) => el.scrollIntoView({ block: 'center' }));
          await doc.waitForTimeout(600);
          await showCompareTable(doc, `${ISSUE[11]} ${tcId(11)} บันทึกโดยไม่เลือก Diagnosis`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '600px' });
          const msgEl = dxEl(doc).getByText(/กรุณา|required|Enter a diagnosis|ระบุ/i).filter({ visible: true }).first();
          if (await msgEl.count()) await markEvidence(alerted(msgEl, 'ให้ระบุ Diagnosis'), { target: dxRow(doc, 0) });
          else await markEvidence(expected(dxEl(doc), 'ส่วน Diagnosis'));
          expect(bad(rows), 'Expected: บันทึกไม่สำเร็จ + ข้อความให้ระบุ Diagnosis').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      } else {
        await clickPatientCard(doc, visit.hn);
        await showDx(doc);
      }

      // ─── TC-012 สองรายการ
      if (runs(12)) {
        await startClip(doc, tcId(12));
        let ok = true;
        await d.soft(`${TC(12)} ขั้น 3-4 เลือก ${DX1.code} รายการที่ 1 > กด + Add diagnosis > เลือก ${DX2.code} รายการที่ 2`, async () => {
          await showDx(doc);
          const icd1 = await pickIcd(doc, dxRow(doc, 0), DX1);
          await markEvidence(clicked(addButton(doc), '+ Add diagnosis'), filled(F.search(dxRow(doc, 0)).locator('xpath=..'), DX1.code));
          await snapEvidence(doc, 'ก่อนกด — + Add diagnosis');
          await clearEvidenceMarks(doc);
          await addButton(doc).click();
          await expect(dxRow(doc, 1), 'ต้องมีรายการที่ 2').toBeVisible({ timeout: 20_000 });
          const icd2 = await pickIcd(doc, dxRow(doc, 1), DX2);
          d.note(`${TC(12)} ICD`, `1: ${icd1} · 2: ${icd2}`);
          await markEvidence(filled(F.search(dxRow(doc, 1)).locator('xpath=..'), DX2.code));
        }).then((r) => (ok = r));
        if (ok) await d.soft(`${TC(12)} ขั้น 5 Free Text อยู่ใต้รายการที่ 2 (ล่างสุดของส่วน) · ไม่แทรกระหว่างรายการ`, async () => {
          await clearEvidenceMarks(doc);
          await showDx(doc);
          const b1 = await box(dxRow(doc, 0));
          const b2 = await box(dxRow(doc, 1));
          const nb = await box(noteArea(doc));
          const sec = await box(dxEl(doc));
          const rows: CompareRow[] = [
            { label: 'Free Text ใต้รายการที่ 2', values: ['ใต้', `รายการ 2 จบ y ${r0(b2.y + b2.height)} · Free Text y ${r0(nb.y)}`], same: nb.y >= b2.y + b2.height - 1 },
            { label: 'ไม่แทรกระหว่างรายการ 1–2', values: ['ไม่แทรก', nb.y > b1.y && nb.y < b2.y ? 'แทรก' : 'ไม่แทรก'], same: !(nb.y > b1.y && nb.y < b2.y) },
            { label: 'ล่างสุดของส่วน', values: ['ล่างสุด', `ขอบล่าง Free Text ${r0(nb.y + nb.height)} · ส่วน ${r0(sec.y + sec.height)}`], same: Math.abs(nb.y + nb.height - (sec.y + sec.height)) <= 24 },
          ];
          await showCompareTable(doc, `${ISSUE[12]} ${tcId(12)} Free Text เมื่อมี 2 รายการ`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '600px' });
          await markEvidence(expected(noteArea(doc), 'Free Text ล่างสุด'), { target: dxRow(doc, 0) }, { target: dxRow(doc, 1) });
          expect(bad(rows), 'Expected: Free Text อยู่ใต้รายการที่ 2').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }

      // ─── TC-013 Onset รายการที่ 2 — เริ่มจาก 1 รายการ (ลบรายการที่ 2 ของ TC-012 ก่อนเริ่มคลิป · ยังไม่บันทึก)
      if (runs(13)) {
        if (await dxRow(doc, 1).isVisible().catch(() => false)) {
          await F.remove(dxRow(doc, 1)).click();
          await expect(dxRow(doc, 1)).toBeHidden({ timeout: 10_000 });
        }
        await startClip(doc, tcId(13));
        await d.soft(`${TC(13)} ขั้น 3 ที่ส่วน Diagnosis กด + Add diagnosis`, async () => {
          await showDx(doc);
          await markEvidence(clicked(addButton(doc), '+ Add diagnosis'));
          await snapEvidence(doc, 'ก่อนกด — + Add diagnosis (TC-013)');
          await clearEvidenceMarks(doc);
          await addButton(doc).click();
          await expect(dxRow(doc, 1), 'ต้องมีรายการที่ 2').toBeVisible({ timeout: 20_000 });
          await markEvidence(expected(dxRow(doc, 1), 'รายการที่ 2'));
        });
        await d.soft(`${TC(13)} ขั้น 4 ช่อง Onset ของรายการที่ 2 อยู่แนวเส้นเดียวกับช่องอื่นในแถว เหมือนรายการที่ 1`, async () => {
          await clearEvidenceMarks(doc);
          await showDx(doc);
          const two = await rowLayout(dxRow(doc, 1));
          const one = await rowLayout(dxRow(doc, 0));
          const on = two.fields.Onset;
          const rows: CompareRow[] = Object.entries(two.fields).filter(([k]) => k !== 'Onset' && k !== 'Search ICD-10').map(([k, b]) => ({
            label: `รายการ 2 เทียบ ${k}`,
            values: ['ขอบบน / ล่างตรงกัน', `${k} ${r0(b.y)}–${r0(b.y + b.height)} · Onset ${r0(on.y)}–${r0(on.y + on.height)}`],
            same: Math.abs(b.y - on.y) <= 2 && Math.abs(b.y + b.height - (on.y + on.height)) <= 2,
          }));
          const sameAs1 = Math.abs(one.fields.Onset.x - on.x) <= 2 && Math.abs(one.fields.Onset.width - on.width) <= 2;
          rows.push({ label: 'ตำแหน่งเหมือนรายการที่ 1', values: ['เหมือน', `x ${r0(one.fields.Onset.x)}/${r0(on.x)} · w ${r0(one.fields.Onset.width)}/${r0(on.width)}`], same: sameAs1 });
          rows.push({ label: 'หัว "Onset"', values: ['อยู่ในช่อง', two.hint.y >= on.y - 1 && two.hint.y + two.hint.height <= on.y + on.height + 1 ? 'อยู่ในช่อง' : 'แยกบรรทัด'], same: two.hint.y >= on.y - 1 && two.hint.y + two.hint.height <= on.y + on.height + 1 });
          await showCompareTable(doc, `${ISSUE[13]} ${tcId(13)} Onset รายการที่ 2`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '600px' });
          await markEvidence(expected(F.onsetWrap(dxRow(doc, 1)), 'Onset รายการ 2'), { target: F.severity(dxRow(doc, 1)) }, { target: F.onsetWrap(dxRow(doc, 0)) });
          expect(bad(rows), 'Expected: Onset รายการที่ 2 อยู่แนวเดียวกับช่องอื่น').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }
      await startClip(doc, 'after');
      d.finish();
      finish();
    } finally {
      for (const w of windows) {
        await finishVideo(w).catch(() => undefined);
        await w.context().close().catch(() => undefined);
      }
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  test('C: TC-007 ส่วน ER diagnosis ในฟอร์มแพทย์ Trauma (ผู้ป่วย ER C · Doctor)', meta('C', 7), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'C', true, note);
      if (!reuse('C')) made.push(visit);
      const doc = await openDoctor(browser);
      windows.push(doc);
      const d = makeRunner(doc);
      const artifacts: string[] = [];
      doc.on('response', (r) => { if (r.url().includes('/emr-form-artifacts/')) artifacts.push(`${r.url().split('/').pop()} ${r.status()}`); });
      await startClip(doc, tcId(7));
      await d.soft(`${TC(7)} ขั้น 1-3 แพทย์ ห้องฉุกเฉิน > กด Patient Card ผู้ป่วย ER C (คัดกรอง Trauma · HN ${visit.hn}) > ฟอร์มแพทย์ Trauma > ส่วน Diagnosis`, async () => {
        await clickPatientCard(doc, visit.hn);
        await showDx(doc);
        // หัว Trauma Primary Survey อยู่บนสุดของฟอร์ม (นอกจอหลังเลื่อนไปส่วน Diagnosis) → เช็คว่ามีในฟอร์ม ไม่ใช่ว่ามองเห็น
        await expect.poll(() => pn(doc).getByText(/Trauma Primary Survey/).count(), { message: 'ฟอร์มแพทย์ต้องเป็นโหมด Trauma (มีส่วน Trauma Primary Survey)', timeout: 60_000 }).toBeGreaterThan(0);
        await markEvidence(expected(dxHeader(doc), 'ER diagnosis (ฟอร์ม Trauma)'));
      });
      await d.soft(`${TC(7)} ส่วน Diagnosis ในฟอร์ม Trauma จัดวางแบบเดียวกับ Non-Trauma: Free Text ล่างสุด · Onset อยู่เส้นเดียวกับช่องอื่น`, async () => {
        await clearEvidenceMarks(doc);
        await showDx(doc);
        const row = dxRow(doc, 0);
        const { fields, hint } = await rowLayout(row);
        const on = fields.Onset;
        const rowB = await box(row);
        const nb = await box(noteArea(doc));
        const sec = await box(dxEl(doc));
        const aligned = ['Diagnosis', 'Category', 'Status', 'Severity'].every((k) => Math.abs(fields[k as keyof typeof fields].y - on.y) <= 2);
        const trauma = await pn(doc).getByText(/Trauma Primary Survey/).count();
        const dxArtifacts = artifacts.filter((a) => /diagnosis/i.test(a));
        const rows: CompareRow[] = [
          { label: 'ฟอร์มแพทย์โหมด Trauma', values: ['ใช่', trauma ? 'มี Trauma Primary Survey' : 'ไม่ใช่'], same: trauma > 0 },
          { label: 'ส่วน Diagnosis ที่ใช้', values: ['ER diagnosis (er-diagnosis-v1)', `${(await dxHeader(doc).isVisible()) ? 'ER diagnosis' : '(ไม่พบหัว)'} · ${dxArtifacts.join(', ') || '-'}`], same: (await dxHeader(doc).isVisible()) && (await dxEl(doc).count()) > 0 },
          { label: 'Free Text ล่างสุด', values: ['ใต้รายการ · ช่องสุดท้ายของส่วน', `รายการจบ ${r0(rowB.y + rowB.height)} · Free Text ${r0(nb.y)}–${r0(nb.y + nb.height)} · ${(await isLastBlock(noteArea(doc))) ? 'ไม่มีช่องอื่นใต้ Free Text' : 'มีช่องอื่นใต้ Free Text'}`], same: nb.y >= rowB.y + rowB.height - 1 && (await isLastBlock(noteArea(doc))) },
          { label: 'Onset เส้นเดียวกับช่องอื่น', values: ['ตรงกัน', `Onset y ${r0(on.y)} · Status y ${r0(fields.Status.y)} · Severity y ${r0(fields.Severity.y)}`], same: aligned },
          { label: 'หัว "Onset"', values: ['อยู่ในช่อง', hint.y >= on.y - 1 && hint.y + hint.height <= on.y + on.height + 1 ? 'อยู่ในช่อง' : 'แยกบรรทัด'], same: hint.y >= on.y - 1 && hint.y + hint.height <= on.y + on.height + 1 },
        ];
        await showCompareTable(doc, `${ISSUE[7]} ${tcId(7)} ฟอร์มแพทย์ Trauma`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '620px' });
        await markEvidence(expected(noteArea(doc), 'Free Text ล่างสุด'), expected(F.onsetWrap(row), 'Onset'), { target: row });
        expect(bad(rows), 'Expected: ฟอร์ม Trauma ใช้ส่วน Diagnosis ของ ER จัดวางแบบเดียวกัน').toEqual([]);
      });
      await hideCompareTable(doc);
      await startClip(doc, 'after');
      d.finish();
      finish();
    } finally {
      for (const w of windows) {
        await finishVideo(w).catch(() => undefined);
        await w.context().close().catch(() => undefined);
      }
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  // เก็บกวาดแยก: SBH3986_CLOSE="HN,VN;HN,VN" = ปิด Visit ที่การเงิน (ผู้ป่วยของรอบสำรวจ / รอบที่ KEEP)
  test('CLOSE: ปิด Visit ผู้ป่วย AUTO ของรอบก่อน (Super_User)', { tag: ['@SBH-3986-CLOSE'] }, async ({ page }) => {
    const list = (process.env.SBH3986_CLOSE ?? '').split(';').filter(Boolean).map((p) => { const [hn, vn] = p.split(','); return { hn, vn, en: '' } as ErVisit; });
    await closeAll(page, list);
  });

  // ================================================================================================
  test('D: TC-008 OPD Note ส่วน Diagnosis general ไม่เปลี่ยนตามการจัดวางของ ER (ผู้ป่วย OPD D · Doctor)', meta('D', 8), async ({ page, browser }) => {
    const { finish } = makeRunner(page);
    const windows: Page[] = [];
    const v = reuse('D') ?? readState().D;
    expect(v, 'ต้องมีผู้ป่วย OPD D (SBH3986_D=HN,VN,EN)').toBeTruthy();
    try {
      const doc = await openDoctor(browser);
      windows.push(doc);
      const d = makeRunner(doc);
      const main = doc.getByRole('main');
      const dx = doc.locator('diagnosis-onset-general-v1, diagnosis-onset-general-v2, er-diagnosis-v1').first();
      const row = dx.locator('[data-dx-index="0"]').first();
      await startClip(doc, tcId(8));
      await d.soft(`${TC(8)} ขั้น 1-2 แพทย์ เปิด EMR ของ Visit OPD ผู้ป่วย OPD D (HN ${v!.hn} · ${v!.vn}) > SBH GENERAL OPD NOTE > ส่วน Diagnosis general`, async () => {
        await doc.goto(`/cortex/next/patients/${v!.hn}?en=${v!.en}&vn=${v!.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
        await expect(main.getByText(`HN ${v!.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
        await restartVideo(doc);
        await expect(row, 'OPD Note ต้องมีแถว Diagnosis').toBeVisible({ timeout: 150_000 });
        await doc.waitForTimeout(3_000);
        await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await doc.waitForTimeout(800);
        await markEvidence(expected(main.getByText('Diagnosis general', { exact: true }).first(), 'Diagnosis general (OPD)'));
      });
      await d.soft(`${TC(8)} ขั้น 3 ตำแหน่ง Doctor diagnosis note และช่อง Onset ของ OPD Note: แบบเดิม (ไม่ใช่ ER diagnosis · Onset มีหัวแยก)`, async () => {
        await clearEvidenceMarks(doc);
        const tag = (await dx.evaluate((el) => el.tagName.toLowerCase())) as string;
        const onsetLabel = row.getByText('Onset', { exact: true }).first();
        const onsetInput = row.locator('input[type="datetime-local"]').first();
        const lb = await box(onsetLabel);
        const ib = await box(onsetInput);
        const status = await box(row.locator('mb-select').nth(1));
        const note = await dx.getByText('Doctor diagnosis note', { exact: true }).count();
        const add = dx.getByText(/เพิ่มรายการ/).filter({ visible: true }).first();
        const rows: CompareRow[] = [
          { label: 'ฟอร์ม Diagnosis ของ OPD', values: ['ไม่ใช่ของ ER (er-diagnosis-v1)', tag], same: tag !== 'er-diagnosis-v1' },
          { label: 'หัว "Onset" แยกจากช่อง (แบบเดิม)', values: ['หัวอยู่เหนือช่อง', `หัว y ${r0(lb.y)}–${r0(lb.y + lb.height)} · ช่อง y ${r0(ib.y)}`], same: lb.y + lb.height <= ib.y + 2 },
          { label: 'Onset ต่ำกว่าแถวช่องอื่น (แบบเดิม)', values: ['ต่ำกว่า', `ช่อง Onset y ${r0(ib.y)} · Status y ${r0(status.y)}`], same: ib.y > status.y + 10 },
          { label: 'Doctor diagnosis note ในส่วนนี้', values: ['บนสุด (แบบเดิม)', note ? 'มี' : 'ไม่มีช่องนี้ใน Diagnosis general ของ OPD (Dev-X)'], same: note > 0 },
          { label: 'ปุ่มเพิ่มรายการ', values: ['+ เพิ่มรายการ (แบบเดิม)', (await add.count()) ? norm(await add.innerText()) : '(ไม่พบ)'], same: (await add.count()) > 0 },
        ];
        await showCompareTable(doc, `${ISSUE[8]} ${tcId(8)} OPD Note ไม่เปลี่ยนตาม ER`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '620px' });
        await markEvidence(expected(onsetLabel, 'Onset หัวแยก'), { target: onsetInput }, ...((await add.count()) ? [expected(add)] : []));
        expect(bad(rows), 'Expected: OPD Note ยังแสดงแบบเดิม').toEqual([]);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);
      await d.soft(`${TC(8)} ขั้น 4 เลือก Diagnosis ${DX1.code} > กดบันทึก → บันทึกได้ตามเดิม`, async () => {
        await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const search = row.getByRole('combobox').first();
        await search.click();
        await doc.keyboard.type(DX1.search, { delay: 60 });
        const option = doc.getByRole('option').filter({ visible: true }).filter({ hasText: /^\s*S52\.?5\b/ }).first();
        await expect(option, `ค้น ICD ${DX1.code} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
        const picked = norm(await option.innerText());
        await option.click();
        await doc.waitForTimeout(1_500);
        const noteHead = main.getByText('SBH GENERAL OPD NOTE', { exact: true }).filter({ visible: true }).last();
        const save = noteHead.locator('xpath=ancestor::*[.//button[normalize-space()="บันทึก"]][1]').getByRole('button', { name: 'บันทึก', exact: true }).first();
        await markEvidence(filled(search.locator('xpath=..'), picked.slice(0, 40)));
        await snapEvidence(doc, 'TC-008 เลือก Diagnosis');
        await clearEvidenceMarks(doc);
        await markEvidence(clicked(save, 'บันทึก'));
        await snapEvidence(doc, 'ก่อนกด — บันทึก OPD Note');
        await clearEvidenceMarks(doc);
        const before = (await notices(doc)).length;
        const writes: string[] = [];
        const onRes = (r: Response) => { const m = r.request().method(); if (/POST|PUT|PATCH/.test(m) && /cortex-api|clinical|contribution|graphql/.test(r.url())) writes.push(`${m} ${new URL(r.url()).pathname.split('/').slice(-2).join('/')} ${r.status()}`); };
        doc.on('response', onRes);
        await save.click();
        const notice = norm(await waitNotice(doc, before, /./, 20_000));
        await doc.waitForTimeout(3_000);
        doc.off('response', onRes);
        const errors = writes.filter((w) => !/ 2\d\d$/.test(w));
        d.note(`${TC(8)} ผลบันทึก`, `${writes.join(' · ') || '(ไม่มีคำสั่งเขียน)'} · แจ้งเตือน "${notice}"`);
        const rows: CompareRow[] = [
          { label: 'คำสั่งบันทึก', values: ['สำเร็จ (2xx)', writes.length ? (errors.length ? errors.join(' · ') : `${writes.length} คำสั่ง 2xx`) : '(ไม่มี)'], same: writes.length > 0 && errors.length === 0 },
          { label: 'แจ้งเตือน', values: ['บันทึกสำเร็จ', notice || '(ไม่มี)'], same: !/ไม่สำเร็จ|error|ผิดพลาด/i.test(notice) && (!!notice || writes.length > 0) },
        ];
        const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
        await showCompareTable(doc, `${ISSUE[8]} ${tcId(8)} บันทึก OPD Note`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '620px' });
        if (await toast.isVisible().catch(() => false)) await markEvidence(expected(toast, notice.slice(0, 40))).catch(() => undefined);
        else await markEvidence(expected(row, `${DX1.code} บันทึกแล้ว`));
        expect(bad(rows), 'Expected: บันทึกได้ตามเดิม').toEqual([]);
      });
      await hideCompareTable(doc);
      await startClip(doc, 'after');
      d.finish();
      finish();
    } finally {
      for (const w of windows) {
        await finishVideo(w).catch(() => undefined);
        await w.context().close().catch(() => undefined);
      }
      await hideCompareTable(page).catch(() => undefined);
      if (v && !process.env.SBH3986_KEEP && process.env.SBH3986_CLOSE_D) await closeAll(page, [v]);
    }
  });
});
