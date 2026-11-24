import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page, Response } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, type ErVisit } from '../../../helpers/functions/er';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, restartVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { notices, recordNotices, waitNotice } from '../../../helpers/functions/notices';
import { checkInFromOpdList, opdListRow, selectOpdUnit } from '../../../helpers/functions/opd-activity';
import { openNewVisitPanel, registerPatient } from '../../../helpers/functions/reception';
import { openOpdVisit } from '../../../mock-data/uat-er';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL } from '../../../mock-data/uat-play';
import { authFile, envName } from '../../../utils/env';

// SBH-4125 [ER] [ Form ] ช่อง "จำเป็น" ใน preset ไม่ล้อกับ required field ของฟอร์ม ER — Dev-X (ผู้ใช้สั่ง 14 พ.ย. 2026 "ทดสอบการ์ด … บน Dev-X … ลงผล + ปรับสถานะ")
// EXE SBH-4195 → HPY SBH-4196 (TC 001–010) · UHP SBH-4197 (TC 011–014) · EDG SBH-4198 (TC 015–016)
// Dev-X 14 พ.ย. (index-L5zcTW-b.js · deploy 09:56): ตัวแก้ขึ้นแล้ว แต่ preset er-triage (id 26 v1) ติ๊ก "จำเป็น" แค่ Triage level
//   → ผู้ใช้เลือก "เก็บสภาพจริงก่อน แล้วติ๊กให้": A = สภาพเดิม · B ติ๊ก ER fast track screening + ER trauma classification ตามการ์ดแล้วรันชุดเต็ม
// หน้าตั้งค่า: /cortex/setting/admin/forms (ชุดแบบฟอร์ม) → แถว "เปิด" → แถวส่วน div._slot_ (checkbox จำเป็น / ซ่อน) · Preview section[data-testid=preset-preview-section][data-concept-id]
// เครื่องหมาย *: หัวส่วน = span[role=img][aria-label=จำเป็น] (ant-typography-danger) · ช่องในฟอร์ม ER = span.er-fast-track__required / .er-trauma__required / .triage-level__required
// TC-012 / 013: ฟอร์มเติม not-suspected / Non-Trauma ให้เอง ล้างไม่ได้ → ผู้ใช้ให้ปรับเป็น Cancel + เขียนสาเหตุ (เก็บภาพประกอบเหตุผลเท่านั้น)
// 1 เทส = 1 ช่วงงาน (R9) · ผู้ป่วย AUTO ใหม่ (R10) · ฟอร์มคัดกรองใช้ Super_User แทนพยาบาล · ฟอร์มแพทย์ใช้หน้าต่าง Doctor · คลิป 1 ไฟล์ต่อ TC (R61)
//   A  @SBH-4125-A  preset เดิม: TC-001 Preview ER triage + TC-004 ฟอร์มคัดกรอง (ผู้ป่วย P1 · ไม่บันทึก)
//   B  @SBH-4125-B  ติ๊ก preset ER triage ตามการ์ด + TC-001 / 002 / 003 Preview
//   C  @SBH-4125-C  ผู้ป่วย P2: TC-004 / 005 / 011 / 012 / 013 / 006 คัดกรอง → หน้าต่าง Doctor TC-007 / 008 / 014 / 009
//   D  @SBH-4125-D  ติ๊ก Chief Complaint ใน preset ER physician note → ผู้ป่วย P3 TC-015 / 016 → เอาติ๊กออกคืน (finally)
//   CLOSE @SBH-4125-CLOSE ปิด Visit ผู้ป่วยทุกรายในไฟล์ state
// ทำต่อ: SBH4125_<P1|P2|P3>=HN,VN,EN ใช้ผู้ป่วยเดิม · SBH4125_ONLY=TC-007,TC-009 เล่นเฉพาะ TC
// SBH Prod (Retest 19 พ.ย. 2026 · ผู้ใช้สั่ง "Retest … บน Prod … สร้างคนไข้ตามที่ต้องใช้งานได้เลย" · ไฟล์แอป index-CabIpYdY.js deploy 17 พ.ย. มีตัวแก้):
//   npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-4125-B( |$)" → C → D → CLOSE (state แยก .cache/4125/state-sbh-prod.json)
//   preset Prod ตั้งตามการ์ดไว้แล้ว (B ไม่ต้องบันทึก) · ข้าม A / E / E2 · TC-010 / 012 / 013 Canceled ไม่เล่น · D ติ๊ก CC ชั่วคราวแล้วคืนค่า (ผู้ใช้เลือก "ทำ แล้วคืนค่าทันที")

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, `SBH-${4199 + i}`]));
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = (key: string, ...tcs: number[]) => ({ tag: ['@SBH-4125', `@SBH-4125-${key}`, ...tcs.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-4125'), ...tcs.map((n) => linear(ISSUE[n]))] });
const only = () => process.env.SBH4125_ONLY?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const runs = (n: number) => !(PROD && [10, 12, 13].includes(n)) && (!only() || only()!.includes(tcId(n))); // Prod: TC-010 / 012 / 013 เป็น Canceled ใน Linear — ไม่เล่น
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);
type Box = { x: number; y: number; width: number; height: number };
const box = async (l: Locator): Promise<Box> => (await l.boundingBox()) ?? { x: NaN, y: NaN, width: NaN, height: NaN };
const r0 = (n: number) => Math.round(n);
const SAVES = /clinical-form-groups\/[^/]+\/saves$/;
const TRIAGE_SAVED = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';
const DX1 = { code: 'S52.5', search: 'S525' };

const PROD = envName() === 'sbh-prod';
const ENV_LABEL = PROD ? 'SBH Prod' : 'Dev-X';
const STATE_FILE = path.resolve(PROD ? '.cache/4125/state-sbh-prod.json' : '.cache/4125/state.json'); // แยกต่อระบบ — CLOSE ปิดเฉพาะผู้ป่วยของระบบที่รัน
const readState = (): Record<string, ErVisit> => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
function remember(key: string, v: ErVisit) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ ...readState(), [key]: v }, null, 2));
}
function reuse(key: string): ErVisit | null {
  const env = process.env[`SBH4125_${key}`]?.split(',');
  return env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] } : null;
}

// ------------------------------------------------------------------------------------------------
// หา * ที่มองเห็นทั้งหมดใต้ root (ไล่ shadow DOM) → ป้ายของช่อง / หัวส่วนที่ * อยู่
async function starLabels(root: Locator): Promise<string[]> {
  return root.evaluate((r) => {
    const out: string[] = [];
    const visible = (el: Element) => { const b = (el as HTMLElement).getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const label = (el: Element) => {
      let p: Element | null = el.parentElement ?? ((el.getRootNode() as ShadowRoot).host ?? null);
      for (let i = 0; i < 4 && p; i++) {
        const t = (p.textContent ?? '').replace(/\*/g, '').replace(/·\s*เลือก\s*1/, '').replace(/\s+/g, ' ').trim();
        if (t.length > 1) return t.slice(0, 60);
        p = p.parentElement ?? ((p.getRootNode() as ShadowRoot).host ?? null);
      }
      return '?';
    };
    const walk = (s: Element | ShadowRoot) => {
      for (const el of Array.from(s.children)) {
        if (el.tagName === 'STYLE' || el.tagName === 'SCRIPT') continue;
        for (const c of Array.from(el.childNodes)) if (c.nodeType === 3 && (c.textContent ?? '').trim() === '*' && visible(el)) out.push(label(el));
        if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!);
        walk(el);
      }
    };
    walk(r);
    return [...new Set(out)];
  });
}
const hasStar = (labels: string[], name: string | RegExp) => labels.some((l) => (typeof name === 'string' ? l.startsWith(name) || l.endsWith(name) : name.test(l)));

/** ช่องในฟอร์ม ER (web component): ป้าย + เครื่องหมาย * */
const FIELD = {
  triage: { name: 'ระดับความเร่งด่วน', label: '.triage-level__label', star: '.triage-level__required' },
  fastTrack: { name: 'Suspect Fast Track Type', label: '.er-fast-track__label', star: '.er-fast-track__required' },
  trauma: { name: 'ประเภทฉุกเฉิน', label: '.er-trauma__label', star: '.er-trauma__required' },
} as const;
type FieldKey = keyof typeof FIELD;
const fieldLabel = (root: Locator, k: FieldKey) => root.locator(FIELD[k].label).filter({ visible: true }).first();
const fieldStar = (root: Locator, k: FieldKey) => root.locator(FIELD[k].star).filter({ visible: true });

/** การ์ดส่วน (ant-collapse) ตามชื่อหัว — ชั้นในสุด */
const sectionCard = (root: Locator, title: string | RegExp) => root.locator('.ant-collapse-item').filter({ has: root.page().locator('.ant-collapse-title strong').getByText(title, { exact: true }) }).last();
// ชื่อส่วน Chief Complaint: Dev-X "Chief Complaint - General" · SBH Prod "Chief complaint general" (สำรวจ 19 พ.ย.)
const CC_SLOT = PROD ? 'Chief complaint general' : 'Chief Complaint - General';
const CC_TITLE = /^Chief Complaint(\s*-\s*|\s+)General$/i;
const sectionHead = (card: Locator) => card.locator('.ant-collapse-header').first();
const headStar = (card: Locator) => sectionHead(card).getByRole('img', { name: 'จำเป็น' });

// ------------------------------------------------------------------------------------------------
// หน้าตั้งค่าชุดแบบฟอร์ม (Super_User)
// เลข preset / concept ต่างตาม env (SBH Prod อ่านจาก API 19 พ.ย. 2026: er-triage id 1 · er-physician-note id 2 · general-opd-note id 4)
const PRESET = PROD
  ? ({ triage: { code: 'er-triage', id: '1' }, phys: { code: 'er-physician-note', id: '2' }, opd: { code: 'general-opd-note', id: '4' } } as const)
  : ({ triage: { code: 'er-triage', id: '26' }, phys: { code: 'er-physician-note', id: '27' }, opd: { code: 'general-opd-note', id: '11' } } as const);
const CID = PROD
  ? ({ cc: '1', vitals: '3', gcs: '7', fastTrack: '12', triage: '9', trauma: '13', dx: '84', pe: '5' } as const)
  : ({ cc: '1', vitals: '3', gcs: '11', fastTrack: '270', triage: '20', trauma: '271', dx: '288', pe: '5' } as const);
const slotRow = (page: Page, name: string) => page.locator('div[class*="_slot_"]').filter({ has: page.getByText(new RegExp(`^\\d+\\. ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)) }).first();
const requiredBox = (row: Locator) => row.locator('label.ant-checkbox-wrapper').filter({ hasText: 'จำเป็น' }).first();
const requiredInput = (row: Locator) => requiredBox(row).locator('input[type="checkbox"]');
const previewSec = (page: Page, cid: string) => page.locator(`section[data-testid="preset-preview-section"][data-concept-id="${cid}"]`).first();
const presetSave = (page: Page) => page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first();

async function openPreset(page: Page, which: keyof typeof PRESET, first = false) {
  const { code } = PRESET[which];
  await page.goto(`/cortex/setting/admin/forms?presetSearch=${code}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const row = page.getByRole('row').filter({ has: page.getByText(code, { exact: true }) }).first();
  await expect(row, `ต้องเห็นแถว ${code} ในชุดแบบฟอร์ม`).toBeVisible({ timeout: 90_000 });
  if (first) await restartVideo(page);
  await markEvidence(clicked(row.getByRole('button', { name: 'เปิด' }), `เปิด ${code}`));
  await snapEvidence(page, `ก่อนกด — เปิด ${code}`);
  await clearEvidenceMarks(page);
  await row.getByRole('button', { name: 'เปิด' }).click();
  await expect(page.getByText('ตัวอย่างการจัดแบบฟอร์ม').first(), 'ต้องเปิดรายละเอียดชุดแบบฟอร์ม').toBeVisible({ timeout: 90_000 });
  await expect(slotRow(page, CC_SLOT)).toBeVisible({ timeout: 60_000 });
  await expect(previewSec(page, CID.cc), 'Preview ต้องโหลด').toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(6_000);
  await page.evaluate(() => window.scrollTo(0, 0));
}

/** TC-010: เปิดชุดแบบฟอร์ม OPD Note (SBH GENERAL OPD NOTE) แบบอ่านอย่างเดียว → ส่วนที่ติ๊ก "จำเป็น" + * ใน Preview (ไล่ทุกส่วน) */
async function opdPreviewStars(page: Page, say: (t: string, d: string) => void, tag: string) {
  await page.goto('/cortex/setting/admin/forms?presetSearch=opd', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const row = page.getByRole('row').filter({ hasText: /GENERAL OPD NOTE/i }).first();
  await expect(row, 'ต้องเห็นชุดแบบฟอร์ม GENERAL OPD NOTE').toBeVisible({ timeout: 90_000 });
  await restartVideo(page);
  const name = norm(await row.innerText()).slice(0, 80);
  await markEvidence(clicked(row.getByRole('button', { name: 'เปิด' }), 'เปิด OPD Note'));
  await snapEvidence(page, `ก่อนกด — เปิดชุดแบบฟอร์ม OPD Note (${tag})`);
  await clearEvidenceMarks(page);
  await row.getByRole('button', { name: 'เปิด' }).click();
  await expect(page.getByText('ตัวอย่างการจัดแบบฟอร์ม').first()).toBeVisible({ timeout: 90_000 });
  const secs = page.locator('section[data-testid="preset-preview-section"]');
  await expect(secs.first(), 'Preview ต้องโหลด').toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(6_000);
  const slots = page.locator('div[class*="_slot_"]');
  const required: string[] = [];
  for (let i = 0; i < (await slots.count()); i++) {
    const s = slots.nth(i);
    if (await requiredInput(s).isChecked().catch(() => false)) required.push(norm(await s.locator('.ant-typography').first().innerText()));
  }
  const stars: string[] = [];
  for (let i = 0; i < (await secs.count()); i++) {
    await secs.nth(i).evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(1_500);
    stars.push(...(await starLabels(secs.nth(i))));
  }
  const uniq = [...new Set(stars)];
  say(`TC-010 [${tag}] ชุดแบบฟอร์ม`, `${name} · ส่วนที่ติ๊กจำเป็น: ${required.join(', ') || 'ไม่มี'} · * ใน Preview: ${uniq.join(' · ') || 'ไม่มี'}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1_000);
  const rows: CompareRow[] = [
    { label: 'ส่วนที่ติ๊ก "จำเป็น"', values: ['-', required.join(', ') || 'ไม่มี'], same: true },
    { label: 'ช่อง / ส่วนที่มี * ใน Preview', values: ['-', uniq.join(', ') || 'ไม่มี'], same: true },
  ];
  await showCompareTable(page, `${ISSUE[10]} TC-010 Preview OPD Note (${tag})`, ['', 'หน้าจอ'], rows, { side: 'left', width: '560px' });
  await markEvidence(expected(secs.first(), uniq.length ? `* ${uniq.length} จุด` : 'ไม่มี * ใน Preview'));
  await snapEvidence(page, `TC-010 Preview OPD Note (${tag})`);
  await hideCompareTable(page);
  await clearEvidenceMarks(page);
  return { preset: name, required, stars: uniq };
}

/** เลื่อนหน้าให้ Preview ส่วนนั้นอยู่กลางจอ (หน้าเลื่อนทั้งหน้า) แล้วรอ web component โหลด */
async function showPreview(page: Page, cid: string) {
  const sec = previewSec(page, cid);
  await sec.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(2_500);
  return sec;
}

async function setRequired(page: Page, name: string, want: boolean, say: (t: string, d: string) => void) {
  const row = slotRow(page, name);
  await row.scrollIntoViewIfNeeded();
  const input = requiredInput(row);
  const now = await input.isChecked();
  if (now !== want) {
    await requiredBox(row).click();
    await expect(input, `${name} "จำเป็น" ต้องเป็น ${want ? 'ติ๊ก' : 'ไม่ติ๊ก'}`).toBeChecked({ checked: want });
  }
  say(`preset ${name}`, `จำเป็น: ${now ? 'ติ๊ก' : 'ไม่ติ๊ก'} → ${want ? 'ติ๊ก' : 'ไม่ติ๊ก'}${now === want ? ' (ไม่ต้องเปลี่ยน)' : ''}`);
  return now !== want;
}

async function savePreset(page: Page, which: keyof typeof PRESET, say: (t: string, d: string) => void) {
  const save = presetSave(page);
  await expect(save, 'ปุ่มบันทึก preset ต้องกดได้หลังเปลี่ยน').toBeEnabled({ timeout: 20_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await markEvidence(clicked(save, 'บันทึก preset'));
  await snapEvidence(page, `ก่อนกด — บันทึก preset ${PRESET[which].code}`);
  await clearEvidenceMarks(page);
  const before = (await notices(page)).length;
  const resP = page.waitForResponse((r) => new RegExp(`clinical-form-presets/${PRESET[which].id}(\\?|$)`).test(r.url()) && r.request().method() !== 'GET', { timeout: 60_000 });
  await save.click();
  const res = await resP;
  const notice = norm(await waitNotice(page, before, /./, 10_000));
  say(`บันทึก preset ${PRESET[which].code}`, `${res.request().method()} → ${res.status()} · แจ้งเตือน "${notice}"`);
  expect(res.ok(), `บันทึก preset ${PRESET[which].code} → ${res.status()}`).toBe(true);
  const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
  if (await toast.isVisible().catch(() => false)) {
    await toast.hover().catch(() => undefined);
    await markEvidence(alerted(toast, notice.slice(0, 40))).catch(() => undefined);
    await snapEvidence(page, `หลังกด — บันทึก preset ${PRESET[which].code}`);
    await clearEvidenceMarks(page);
  }
}

/** ตารางสถานะ checkbox "จำเป็น" ของส่วนในหน้าตั้งค่า */
async function requiredRows(page: Page, names: [string, boolean][]): Promise<CompareRow[]> {
  const rows: CompareRow[] = [];
  for (const [name, want] of names) {
    const got = await requiredInput(slotRow(page, name)).isChecked();
    rows.push({ label: name, values: [want ? 'ติ๊ก' : 'ไม่ติ๊ก', got ? 'ติ๊ก' : 'ไม่ติ๊ก'], same: got === want });
  }
  return rows;
}

// ------------------------------------------------------------------------------------------------
// ผู้ป่วย / หน้าต่าง Doctor
async function openDoctor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(recordNotices);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Doctor');
  return page;
}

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

const pn = (p: Page) => physicianNotePanel(p);
const dxEl = (p: Page) => pn(p).locator('er-diagnosis-v1').first();
const dxRow = (p: Page) => dxEl(p).locator('[data-dx-index="0"]').first();
const headerSave = (p: Page) => p.getByRole('heading', { name: 'ER Physician Note', exact: true }).locator('xpath=ancestor::*[.//button[contains(normalize-space(),"บันทึก")]][1]').getByRole('button', { name: /บันทึก/ }).first();
const ccEl = (p: Page) => pn(p).locator('chief-complaint-suggestion-general-v1').first();

async function showPhysicianNote(p: Page) {
  await expect(pn(p).getByRole('heading', { name: 'ER Physician Note', exact: true }), 'แผงขวาต้องมีหัว ER Physician Note').toBeVisible({ timeout: 120_000 });
  await expect(dxRow(p), 'ส่วน ER diagnosis ต้องโหลดแถวรายการ').toBeVisible({ timeout: 150_000 });
  await p.waitForTimeout(3_000);
}

async function pickIcd(p: Page, dx: { code: string; search: string }): Promise<string> {
  const search = dxRow(p).getByRole('combobox', { name: 'Search ICD-10' }).first();
  await search.click();
  await p.keyboard.type(dx.search, { delay: 60 });
  const option = p.getByRole('option').filter({ visible: true }).filter({ hasText: new RegExp(`^\\s*${dx.code.replace('.', '\\.?')}\\b`) }).first();
  await expect(option, `ค้น ICD ${dx.code} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  const text = norm(await option.innerText());
  await option.click();
  await p.waitForTimeout(1_200);
  return text;
}

/** กดบันทึกฟอร์มแพทย์ → { res (POST saves หรือ undefined), notice } */
async function clickPhysicianSave(doc: Page, waitMs = 30_000): Promise<{ res?: Response; notice: string }> {
  const save = headerSave(doc);
  const before = (await notices(doc)).length;
  const resP = doc.waitForResponse((r) => r.request().method() === 'POST' && SAVES.test(r.url()), { timeout: waitMs }).catch(() => undefined);
  await save.click();
  const res = await resP;
  const notice = await waitNotice(doc, before, /./, res ? 15_000 : 3_000);
  return { res, notice: norm(notice) };
}

/** ผู้ป่วย ER AUTO ใหม่ → หน้าคัดกรอง ER (ยังไม่บันทึก) */
async function newErPatient(page: Page, key: string, say: (t: string, d: string) => void): Promise<ErVisit> {
  const old = reuse(key);
  if (old) {
    say(`ผู้ป่วย ${key}`, `ใช้รายเดิม HN ${old.hn} · ${old.vn} · ${old.en}`);
    return old;
  }
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ${key} AUTO ใหม่ → หน้าคัดกรอง ER`, async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient(`${key}4125`);
    const visit = await registerAndOpenErVisit(page, patient);
    remember(key, visit);
    say(`ผู้ป่วย ${key}`, `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ใช้ซ้ำ: SBH4125_${key}=${visit.hn},${visit.vn},${visit.en}`);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    return visit;
  });
}

async function waitTriageForm(page: Page) {
  const panel = erTriagePanel(page);
  await expect(fieldLabel(panel, 'fastTrack'), 'ฟอร์มคัดกรองต้องโหลดส่วน Suspect Fast Track Type').toBeVisible({ timeout: 120_000 });
  await expect(fieldLabel(panel, 'triage')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(4_000);
  await fieldLabel(panel, 'fastTrack').scrollIntoViewIfNeeded();
  return panel;
}

/** ตาราง * ของ 3 ช่องหลักในฟอร์ม / Preview */
async function starRows(root: Locator, want: Record<FieldKey, boolean>): Promise<CompareRow[]> {
  const rows: CompareRow[] = [];
  for (const k of Object.keys(want) as FieldKey[]) {
    const has = (await fieldStar(root, k).count()) > 0;
    rows.push({ label: FIELD[k].name, values: [want[k] ? 'มี *' : 'ไม่มี *', has ? 'มี *' : 'ไม่มี *'], same: has === want[k] });
  }
  return rows;
}
const starMarks = async (root: Locator, want: Record<FieldKey, boolean>) => {
  const marks = [];
  for (const k of Object.keys(want) as FieldKey[]) {
    const has = (await fieldStar(root, k).count()) > 0;
    const l = fieldLabel(root, k);
    if (!(await l.count())) continue;
    marks.push(expected(l, has === want[k] ? (want[k] ? `* ${FIELD[k].name}` : `ไม่มี * ${FIELD[k].name}`) : `${want[k] ? '*' : 'ไม่มี *'} · จริง: ${has ? 'มี *' : 'ไม่มี *'}`));
  }
  return marks;
};

async function closeVisits(page: Page, visits: ErVisit[]) {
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

// ================================================================================================
test.describe('SBH-4125 ช่อง "จำเป็น" ใน preset ล้อกับ required field ของฟอร์ม ER (Dev-X)', () => {
  test.describe.configure({ timeout: 2_400_000 });

  // ----------------------------------------------------------------------------------------------
  test('A: สภาพ preset เดิมบน Dev-X (ก่อน QA ติ๊ก) — TC-001 Preview ER triage + TC-004 ฟอร์มคัดกรอง (ผู้ป่วย P1)', meta('A', 1, 4), async ({ page }) => {
    test.skip(PROD, 'สภาพ preset ก่อน QA ติ๊ก — เฉพาะ Dev-X (Prod ตั้ง preset ตามการ์ดไว้แล้ว)');
    const { note, soft, finish } = makeRunner(page);
    await page.context().addInitScript(recordNotices);
    await startClip(page, 'A-TC-001');
    await soft(`${TC(1)} [preset เดิม] ขั้น 1-3 Super_User > ตั้งค่าแบบฟอร์ม > ER triage > ส่วนที่ติ๊ก "จำเป็น"`, async () => {
      await openPreset(page, 'triage', true);
      const rows = await requiredRows(page, [['ER fast track screening', true], ['Triage level general', true], ['ER trauma classification', true]]);
      note(`${TC(1)} preset เดิม`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
      await slotRow(page, 'ER fast track screening').scrollIntoViewIfNeeded();
      await showCompareTable(page, `${ISSUE[1]} ${tcId(1)} preset ER triage (สภาพเดิม Dev-X)`, ['Expected (การ์ด)', 'หน้าจอ'], rows, { side: 'right', width: '560px' });
      await markEvidence(...(await Promise.all((['ER fast track screening', 'Triage level general', 'ER trauma classification'] as const).map(async (n) => {
        const on = await requiredInput(slotRow(page, n)).isChecked();
        return expected(requiredBox(slotRow(page, n)), on ? 'ติ๊ก จำเป็น' : 'ติ๊ก · จริง: ไม่ติ๊ก');
      }))));
      expect(bad(rows), 'Expected (แนวทางแก้ในการ์ด): ER triage ติ๊ก "จำเป็น" ครบ 3 ส่วน').toEqual([]);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);
    await soft(`${TC(1)} [preset เดิม] ขั้น 4 Preview: * ที่ Triage level · Suspect Fast Track Type · ประเภทฉุกเฉิน`, async () => {
      const ft = await showPreview(page, CID.fastTrack);
      const tl = previewSec(page, CID.triage);
      const tr = previewSec(page, CID.trauma);
      const root = page.locator('[data-testid="preset-preview-section"]').first().locator('xpath=..');
      const rows = await starRows(root, { triage: true, fastTrack: true, trauma: true });
      note(`${TC(1)} [preset เดิม] * ใน Preview`, (await starLabels(root)).join(' · '));
      await showCompareTable(page, `${ISSUE[1]} ${tcId(1)} Preview ER triage (preset เดิม)`, ['Expected', 'Preview'], rows, { side: 'left', width: '560px' });
      await markEvidence(...(await starMarks(ft, { fastTrack: true } as Record<FieldKey, boolean>)), ...(await starMarks(tl, { triage: true } as Record<FieldKey, boolean>)), ...(await starMarks(tr, { trauma: true } as Record<FieldKey, boolean>)));
      expect(bad(rows), 'Expected: Preview แสดง * ครบ 3 ช่อง').toEqual([]);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);

    const visit = await newErPatient(page, 'P1', note);
    await startClip(page, 'A-TC-004');
    await soft(`${TC(4)} [preset เดิม] ขั้น 1-3 ฟอร์มคัดกรอง ER ผู้ป่วย P1 (HN ${visit.hn}): * ที่ Triage level · Suspect Fast Track Type · ประเภทฉุกเฉิน`, async () => {
      const panel = await waitTriageForm(page);
      await restartVideo(page);
      const rows = await starRows(panel, { triage: true, fastTrack: true, trauma: true });
      note(`${TC(4)} [preset เดิม] * ในฟอร์มคัดกรอง`, (await starLabels(panel)).join(' · '));
      await showCompareTable(page, `${ISSUE[4]} ${tcId(4)} ฟอร์มคัดกรอง ER (preset เดิม)`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '700px' });
      await markEvidence(...(await starMarks(panel, { triage: true, fastTrack: true, trauma: true })));
      expect(bad(rows), 'Expected: ฟอร์มคัดกรองแสดง * ครบ 3 ช่อง').toEqual([]);
    });
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });

  // ----------------------------------------------------------------------------------------------
  test('B: ติ๊ก preset ER triage ตามการ์ด + TC-001 / 002 / 003 Preview (Super_User)', meta('B', 1, 2, 3), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    await page.context().addInitScript(recordNotices);
    await startClip(page, 'B-setup');
    await test.step('เตรียมข้อมูล: ติ๊ก "จำเป็น" ให้ ER fast track screening + ER trauma classification ใน preset ER triage แล้วบันทึก (ตามแนวทางแก้ในการ์ด)', async () => {
      await openPreset(page, 'triage', true);
      let changed = false;
      for (const n of ['ER fast track screening', 'ER trauma classification', 'Triage level general']) changed = (await setRequired(page, n, true, note)) || changed;
      await slotRow(page, 'ER fast track screening').scrollIntoViewIfNeeded();
      await markEvidence(...['ER fast track screening', 'Triage level general', 'ER trauma classification'].map((n) => filled(requiredBox(slotRow(page, n)), 'ติ๊ก จำเป็น')));
      await snapEvidence(page, 'ติ๊ก จำเป็น 3 ส่วน (ER triage)');
      await clearEvidenceMarks(page);
      if (changed) await savePreset(page, 'triage', note);
    });

    if (runs(1)) {
      await startClip(page, tcId(1));
      await soft(`${TC(1)} ขั้น 1-3 Super_User > ตั้งค่าแบบฟอร์ม > ER triage: Triage level · ER fast track screening · ER trauma classification ติ๊ก "จำเป็น"`, async () => {
        await openPreset(page, 'triage', true);
        const rows = await requiredRows(page, [['ER fast track screening', true], ['Triage level general', true], ['ER trauma classification', true]]);
        await slotRow(page, 'ER fast track screening').scrollIntoViewIfNeeded();
        await showCompareTable(page, `${ISSUE[1]} ${tcId(1)} preset ER triage`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '520px' });
        await markEvidence(...['ER fast track screening', 'Triage level general', 'ER trauma classification'].map((n) => expected(requiredBox(slotRow(page, n)), 'ติ๊ก จำเป็น')));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await soft(`${TC(1)} ขั้น 4 Preview (ไม่กดบันทึก): * ที่ Triage level · Suspect Fast Track Type · ประเภทฉุกเฉิน`, async () => {
        const ft = await showPreview(page, CID.fastTrack);
        const root = page.locator('[data-testid="preset-preview-section"]').first().locator('xpath=..');
        const rows = await starRows(root, { triage: true, fastTrack: true, trauma: true });
        note(`${TC(1)} * ใน Preview`, (await starLabels(root)).join(' · '));
        await showCompareTable(page, `${ISSUE[1]} ${tcId(1)} Preview ER triage`, ['Expected', 'Preview'], rows, { side: 'left', width: '520px' });
        await markEvidence(...(await starMarks(ft, { fastTrack: true } as Record<FieldKey, boolean>)), ...(await starMarks(previewSec(page, CID.triage), { triage: true } as Record<FieldKey, boolean>)), ...(await starMarks(previewSec(page, CID.trauma), { trauma: true } as Record<FieldKey, boolean>)));
        expect(bad(rows), 'Expected: Preview แสดง * ครบ 3 ช่อง').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    }

    if (runs(2) || runs(3)) {
      await startClip(page, tcId(2));
      await soft(`${TC(2)} ขั้น 1-3 Super_User > ตั้งค่าแบบฟอร์ม > ER physician note: ER diagnosis ติ๊ก "จำเป็น"`, async () => {
        await openPreset(page, 'phys', true);
        const rows = await requiredRows(page, [['ER diagnosis', true]]);
        await slotRow(page, 'ER diagnosis').scrollIntoViewIfNeeded();
        await showCompareTable(page, `${ISSUE[2]} ${tcId(2)} preset ER physician note`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '480px' });
        await markEvidence(expected(requiredBox(slotRow(page, 'ER diagnosis')), 'ติ๊ก จำเป็น'));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await soft(`${TC(2)} ขั้น 4 Preview ส่วน Diagnosis (ไม่กดบันทึก): แสดง *`, async () => {
        const sec = await showPreview(page, CID.dx);
        const labels = await starLabels(sec);
        const head = await headStar(sec).count();
        const inside = labels.filter((l) => !/^ER diagnosis$/.test(l));
        note(`${TC(2)} * ในส่วน ER diagnosis`, labels.join(' · ') || '(ไม่มี)');
        const rows: CompareRow[] = [
          { label: 'หัวส่วน ER diagnosis', values: ['มี *', head ? 'มี *' : 'ไม่มี *'], same: head > 0 },
          { label: 'ช่องในส่วน (Search ICD-10 / Diagnosis …) — ข้อมูลประกอบ', values: ['-', inside.length ? `มี * (${inside.join(', ')})` : 'ไม่มี * (มีที่หัวส่วน)'], same: true },
        ];
        await showCompareTable(page, `${ISSUE[2]} ${tcId(2)} Preview ER diagnosis`, ['Expected', 'Preview'], rows, { side: 'left', width: '560px' });
        await markEvidence(expected(sectionHead(sec), head ? '* ER diagnosis' : '* · จริง: ไม่มี'), { target: sec.locator('[data-dx-index="0"]').first() });
        expect(bad(rows), 'Expected: Preview แสดง * ที่ field ของส่วน Diagnosis').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      await startClip(page, tcId(3));
      await soft(`${TC(3)} ขั้น 1-3 ER physician note: ER fast track screening · ER trauma classification ไม่ได้ติ๊ก "จำเป็น"`, async () => {
        const rows = await requiredRows(page, [['ER fast track screening', false], ['ER trauma classification', false]]);
        await slotRow(page, 'ER fast track screening').scrollIntoViewIfNeeded();
        await showCompareTable(page, `${ISSUE[3]} ${tcId(3)} preset ER physician note`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '480px' });
        await markEvidence(...['ER fast track screening', 'ER trauma classification'].map((n) => expected(requiredBox(slotRow(page, n)), 'ไม่ติ๊ก จำเป็น')));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await soft(`${TC(3)} ขั้น 4 Preview ส่วนการจำแนกผู้ป่วย: ไม่มี * ที่ Suspect Fast Track Type และประเภทฉุกเฉิน`, async () => {
        const ft = await showPreview(page, CID.fastTrack);
        const tr = previewSec(page, CID.trauma);
        const rows = [...(await starRows(ft, { fastTrack: false } as Record<FieldKey, boolean>)), ...(await starRows(tr, { trauma: false } as Record<FieldKey, boolean>))];
        await showCompareTable(page, `${ISSUE[3]} ${tcId(3)} Preview ER physician note`, ['Expected', 'Preview'], rows, { side: 'left', width: '520px' });
        await markEvidence(...(await starMarks(ft, { fastTrack: false } as Record<FieldKey, boolean>)));
        await snapEvidence(page, 'TC-003 Preview Fast Track');
        await clearEvidenceMarks(page);
        await tr.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(1_500);
        await markEvidence(...(await starMarks(tr, { trauma: false } as Record<FieldKey, boolean>)));
        expect(bad(rows), 'Expected: ไม่มี * ที่ 2 ช่อง').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    }
    await startClip(page, 'after');
    finish();
  });

  // ----------------------------------------------------------------------------------------------
  test('C: ผู้ป่วย P2 — คัดกรอง TC-004 / 005 / 011 / 012 / 013 / 006 → ER Physician Note TC-007 / 008 / 014 / 009', meta('C', 4, 5, 6, 7, 8, 9, 11, 12, 13, 14), async ({ page, browser }) => {
    const { note, soft, finish } = makeRunner(page);
    await page.context().addInitScript(recordNotices);
    const windows: Page[] = [];
    try {
      const visit = await newErPatient(page, 'P2', note);
      const panel = erTriagePanel(page);
      if ([4, 5, 11, 12, 13, 6].some(runs)) {
        await waitTriageForm(page);
        await restartVideo(page);
      }

      if (runs(4)) {
        await startClip(page, tcId(4));
        await soft(`${TC(4)} ขั้น 1-3 ฟอร์มคัดกรอง ER ผู้ป่วย P2 (HN ${visit.hn}): * ที่ Triage level · Suspect Fast Track Type · ประเภทฉุกเฉิน`, async () => {
          await fieldLabel(panel, 'fastTrack').scrollIntoViewIfNeeded();
          const rows = await starRows(panel, { triage: true, fastTrack: true, trauma: true });
          note(`${TC(4)} * ในฟอร์มคัดกรอง`, (await starLabels(panel)).join(' · '));
          await showCompareTable(page, `${ISSUE[4]} ${tcId(4)} ฟอร์มคัดกรอง ER`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '700px' });
          await markEvidence(...(await starMarks(panel, { triage: true, fastTrack: true, trauma: true })));
          expect(bad(rows), 'Expected: * ครบ 3 ช่อง').toEqual([]);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }

      if (runs(5)) {
        await startClip(page, tcId(5));
        await soft(`${TC(5)} ขั้น 3 section ที่ preset ER triage ไม่ได้ติ๊ก "จำเป็น" (Chief Complaint · Vital signs · GCS · MEWS ฯลฯ) ไม่มี * ที่ field`, async () => {
          const labels = await starLabels(panel);
          const allowed = [/^ระดับความเร่งด่วน/, /^Suspect Fast Track Type/, /^ประเภทฉุกเฉิน/, /^Triage level general$/, /^ER fast track screening$/, /^ER trauma classification$/];
          const zone = labels.filter((l) => /^โซน/.test(l));
          const others = labels.filter((l) => !allowed.some((re) => re.test(l)) && !/^โซน/.test(l));
          note(`${TC(5)} * ทั้งฟอร์ม`, labels.join(' · '));
          const rows: CompareRow[] = [
            { label: 'ส่วนที่ไม่ติ๊ก "จำเป็น" ที่มี *', values: ['ไม่มี', others.length ? others.join(', ') : 'ไม่มี'], same: others.length === 0 },
            { label: 'ช่องที่มี * (ส่วนที่ติ๊ก)', values: ['ระดับความเร่งด่วน · Fast Track · ประเภทฉุกเฉิน', labels.filter((l) => allowed.some((re) => re.test(l))).join(', ')], same: true },
            { label: '"โซน" (ของหน้าคัดกรอง ER ไม่ใช่ส่วนใน preset)', values: ['-', zone.length ? 'มี *' : 'ไม่มี *'], same: true },
          ];
          // ฟอร์มคัดกรองจัดเป็นกลุ่ม (ไม่ใช่ ant-collapse ของ preset) → จับหัวส่วนด้วยข้อความ
          const title = (t: string) => panel.getByText(t, { exact: true }).filter({ visible: true }).first();
          const vs = title('Vital signs general');
          const gcs = title('Glasgow Coma Scale');
          const mews = title('MEWS');
          await fieldLabel(panel, 'fastTrack').scrollIntoViewIfNeeded();
          await showCompareTable(page, `${ISSUE[5]} ${tcId(5)} ส่วนที่ไม่ติ๊ก "จำเป็น"`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '760px' });
          const marks = [];
          for (const h of [gcs, mews, vs]) if (await h.isVisible().catch(() => false)) marks.push(expected(h, 'ไม่มี *'));
          await markEvidence(...marks);
          expect(bad(rows), 'Expected: ส่วนที่ไม่ติ๊กไม่มี *').toEqual([]);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }

      if (runs(11)) {
        await startClip(page, tcId(11));
        await soft(`${TC(11)} ขั้น 3-5 Suspect Fast Track = Not Suspect Fast Track · ประเภทฉุกเฉิน = Non-Trauma (ค่าที่ฟอร์มเติมไว้) · ไม่เลือก Triage level > กดบันทึก → บันทึกไม่ได้`, async () => {
          await fieldLabel(panel, 'fastTrack').scrollIntoViewIfNeeded();
          const save = erTriageSaveButton(page);
          await markEvidence(clicked(save, 'บันทึก'), expected(fieldLabel(panel, 'triage'), 'ไม่เลือก Triage level'));
          await snapEvidence(page, 'ก่อนกด — บันทึกคัดกรอง (ไม่เลือก Triage level)');
          await clearEvidenceMarks(page);
          const before = (await notices(page)).length;
          const resP = page.waitForResponse((r) => r.request().method() === 'POST' && SAVES.test(r.url()), { timeout: 10_000 }).catch(() => undefined);
          await save.click();
          const res = await resP;
          const notice = norm(await waitNotice(page, before, /./, 5_000));
          const err = norm(await panel.locator('[class*="triage-level__error"], [class*="triage-level"] [class*="error"]').filter({ visible: true }).first().innerText().catch(() => ''));
          note(`${TC(11)} ผล`, `POST saves: ${res ? res.status() : 'ไม่ส่ง'} · แจ้งเตือน "${notice}" · ข้อความใต้ช่อง "${err}"`);
          const rows: CompareRow[] = [
            { label: 'คำสั่งบันทึก (POST saves)', values: ['ไม่ส่ง / ไม่สำเร็จ', res ? `${res.status()}` : 'ไม่ส่ง'], same: !res || !res.ok() },
            { label: 'แจ้งเตือนให้กรอก Triage level', values: ['มี', notice || err || '(ไม่มี)'], same: !!(notice || err) },
            { label: 'ผู้ป่วยยังอยู่หน้าคัดกรอง', values: ['ยังไม่คัดกรอง', (await fieldLabel(panel, 'triage').isVisible()) ? 'ยังอยู่หน้าคัดกรอง' : 'ออกจากหน้าคัดกรอง'], same: await fieldLabel(panel, 'triage').isVisible() },
          ];
          const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
          await showCompareTable(page, `${ISSUE[11]} ${tcId(11)} บันทึกโดยไม่เลือก Triage level`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '760px' });
          const errEl = panel.locator('[class*="triage-level__error"], [class*="triage-level"] [class*="error"]').filter({ visible: true }).first(); // ตัวเดียวกับที่อ่านข้อความ (getByText หาไม่เจอ)
          // ป้ายเหนือข้อความแดงทับปุ่มระดับ 4 → กรอบไม่มีป้าย (ตารางเทียบบอกข้อความ)
          const marks = [err ? { target: errEl } : expected(fieldLabel(panel, 'triage'), 'Triage level ยังว่าง')];
          if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); marks.unshift(alerted(toast, notice.slice(0, 40))); }
          await markEvidence(...marks);
          expect(bad(rows), 'Expected: บันทึกไม่ได้ + แจ้งเตือนให้กรอก Triage level').toEqual([]);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }

      // TC-012 / 013 → Cancel (ผู้ใช้สั่ง) · เก็บภาพประกอบเหตุผล: ล้างค่าไม่ได้
      if (runs(12)) {
        await startClip(page, tcId(12));
        await soft(`${TC(12)} ขั้น 3-4 Suspect Fast Track Type ถูกเติม Not Suspect Fast Track ไว้ และไม่มีตัวเลือกว่างให้ "ไม่เลือก"`, async () => {
          const sel = panel.locator('select.er-fast-track__select, [class*="er-fast-track__select"]').first();
          await sel.scrollIntoViewIfNeeded();
          const info = await sel.evaluate((s) => ({ value: (s as HTMLSelectElement).value, options: Array.from((s as HTMLSelectElement).options).map((o) => o.text) }));
          note(`${TC(12)} ตัวเลือก`, `ค่า ${info.value} · ตัวเลือก ${info.options.join(' / ')}`);
          const rows: CompareRow[] = [
            { label: 'ค่าเริ่มต้นที่ฟอร์มเติม', values: ['(ว่าง)', info.value], same: info.value === '' },
            { label: 'มีตัวเลือกว่าง', values: ['มี', info.options.some((o) => !o.trim()) ? 'มี' : `ไม่มี (${info.options.length} ตัวเลือก)`], same: info.options.some((o) => !o.trim()) },
          ];
          await showCompareTable(page, `${ISSUE[12]} ${tcId(12)} ทดสอบไม่ได้: ล้าง Suspect Fast Track Type ไม่ได้`, ['ต้องการตาม Step', 'หน้าจอ'], rows, { side: 'bottom', width: '760px' });
          await markEvidence(expected(sel, `ว่าง · จริง: ${info.options[0]}`));
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }
      if (runs(13)) {
        await startClip(page, tcId(13));
        await soft(`${TC(13)} ขั้น 3-4 ประเภทฉุกเฉิน ถูกเลือก Non-Trauma ไว้ · กด Non-Trauma ซ้ำแล้วยังถูกเลือก (ยกเลิกการเลือกไม่ได้)`, async () => {
          const group = panel.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first();
          const nt = group.getByText('Non-Trauma', { exact: true });
          await nt.scrollIntoViewIfNeeded();
          const sel = () => panel.locator('.er-trauma__option.selected').first().innerText().catch(() => '');
          const before = norm(await sel());
          await markEvidence({ target: nt });
          await snapEvidence(page, 'ก่อนกด — Non-Trauma ซ้ำ');
          await clearEvidenceMarks(page);
          await nt.click();
          await page.waitForTimeout(1_500);
          const after = norm(await sel());
          note(`${TC(13)} ผล`, `ก่อนกด "${before}" · หลังกดซ้ำ "${after}"`);
          const rows: CompareRow[] = [
            { label: 'ก่อนกด', values: ['(ไม่เลือก)', before || '(ไม่เลือก)'], same: !before },
            { label: 'หลังกด Non-Trauma ซ้ำ', values: ['(ไม่เลือก)', after || '(ไม่เลือก)'], same: !after },
          ];
          await showCompareTable(page, `${ISSUE[13]} ${tcId(13)} ทดสอบไม่ได้: ยกเลิกการเลือกประเภทฉุกเฉินไม่ได้`, ['ต้องการตาม Step', 'หน้าจอ'], rows, { side: 'bottom', width: '760px' });
          await markEvidence(expected(group, `ไม่เลือก · จริง: ${after || '-'}`));
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }

      if (runs(6)) {
        await startClip(page, tcId(6));
        await soft(`${TC(6)} ขั้น 3-5 เลือกเฉพาะ Not Suspect Fast Track · Non-Trauma · Triage level 4 (section อื่นว่าง) > กดบันทึก → บันทึกสำเร็จ ย้ายโซนตามระดับ`, async () => {
          await fieldLabel(panel, 'fastTrack').scrollIntoViewIfNeeded();
          const levels = panel.getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' });
          await levels.getByText('4', { exact: true }).click();
          await page.waitForTimeout(1_500);
          const zoneBtn = panel.locator('[class*="er-triage-zone-options"] button[aria-pressed="true"]').first();
          const zone = norm(await zoneBtn.innerText().catch(() => '')).split(' ')[0];
          await markEvidence(filled(panel.locator('select.er-fast-track__select').first(), 'Not Suspect Fast Track'), filled(panel.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first(), 'Non-Trauma'), filled(levels, 'ESI 4'), clicked(erTriageSaveButton(page), 'บันทึก'));
          await snapEvidence(page, 'ก่อนกด — บันทึกคัดกรอง ESI 4');
          await clearEvidenceMarks(page);
          const zoned = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/er/encounters/${visit.en}/triage-result`), { timeout: 150_000 }).catch(() => undefined);
          const before = (await notices(page)).length;
          await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en}`);
          const patched = await zoned;
          const notice = norm(await waitNotice(page, before, /สำเร็จ|ไม่สำเร็จ/, 20_000));
          let body = '';
          try { body = patched?.request().postData() ?? ''; } catch { body = ''; }
          note(`${TC(6)} ผล`, `แจ้งเตือน "${notice}" · triage-result ${patched ? patched.status() : '(ไม่เห็น)'} ${body.slice(0, 200)} · โซนที่ฟอร์มเลือกให้ "${zone}"`);
          const rows: CompareRow[] = [
            { label: 'แจ้งเตือน', values: [TRIAGE_SAVED, notice || '(ไม่มี)'], same: notice.includes(TRIAGE_SAVED) },
            { label: 'ส่งเข้าโซน (triage-result)', values: ['สำเร็จ', patched ? `${patched.status()} ${zone}` : '(ไม่เห็นคำสั่ง)'], same: !!patched?.ok() },
          ];
          await showCompareTable(page, `${ISSUE[6]} ${tcId(6)} บันทึกคัดกรอง (กรอกเฉพาะส่วนที่ติ๊ก)`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom', width: '760px' });
          const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: TRIAGE_SAVED }).first();
          if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); await markEvidence(expected(toast, 'บันทึกสำเร็จ')).catch(() => undefined); }
          expect(bad(rows), 'Expected: บันทึกสำเร็จ + ย้ายโซน').toEqual([]);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await soft(`${TC(6)} ผล: ER Dashboard ผู้ป่วย P2 (HN ${visit.hn}) อยู่โซนตาม Triage level`, async () => {
          await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
          await gotoErDashboard(page);
          const card = page.getByRole('main').getByText(`HN: ${visit.hn}`, { exact: true }).first();
          await expect(card, 'ต้องเห็นการ์ดผู้ป่วยบนบอร์ด').toBeVisible({ timeout: 60_000 });
          await card.scrollIntoViewIfNeeded();
          // หัวคอลัมน์โซนของการ์ด (ติดป้าย data- ไว้จับด้วย locator) — รอบแรกภาพเห็นแค่การ์ด พิสูจน์โซนไม่ได้ (Sub Agent 14 พ.ย.)
          const column = await card.evaluate((el) => {
            document.querySelectorAll('[data-x4125-col]').forEach((e) => e.removeAttribute('data-x4125-col'));
            let p: Element | null = el;
            for (let i = 0; i < 15 && p; i++) {
              const head = p.querySelector(':scope > div:first-child, :scope > header');
              const t = (head?.textContent ?? '').trim();
              if (head && /Resuscitation|Emergency|Urgency|Semi|Non|Isolation|Observation|คัดกรอง/.test(t) && t.length < 60) { head.setAttribute('data-x4125-col', '1'); return t; }
              p = p.parentElement;
            }
            return '';
          });
          const zoneName = (column.match(/[A-Za-z][A-Za-z ]+\d?/) ?? [column])[0].trim();
          note(`${TC(6)} คอลัมน์บนบอร์ด`, column || '(อ่านหัวคอลัมน์ไม่ได้)');
          const head = page.locator('[data-x4125-col]').first();
          if (await head.count()) {
            await head.scrollIntoViewIfNeeded();
            await page.waitForTimeout(800);
            const hb = await box(head);
            const cb = await box(card);
            const rows: CompareRow[] = [{ label: `การ์ด HN ${visit.hn} อยู่ใต้คอลัมน์`, values: ['Urgency (ESI 4)', `${zoneName} (x ${r0(hb.x)}–${r0(hb.x + hb.width)} · การ์ด x ${r0(cb.x)})`], same: /Urgency/.test(column) && cb.x >= hb.x - 2 && cb.x <= hb.x + hb.width }];
            await showCompareTable(page, `${ISSUE[6]} ${tcId(6)} ผู้ป่วยอยู่โซนตาม Triage level`, ['Expected', 'บอร์ด'], rows, { side: 'right', width: '560px' });
            await markEvidence(expected(head, `คอลัมน์ ${zoneName}`));
            await snapEvidence(page, 'TC-006 หัวคอลัมน์โซน');
            await clearEvidenceMarks(page);
            await card.scrollIntoViewIfNeeded();
            await page.waitForTimeout(800);
          }
          await markEvidence(expected(card, column ? `อยู่คอลัมน์ ${zoneName}` : 'ย้ายออกจากคัดกรองแล้ว'));
          await holdForClip(page, 1_500);
          await hideCompareTable(page);
        });
        await clearEvidenceMarks(page);
      }

      // ─── ER Physician Note (หน้าต่าง Doctor)
      if ([7, 8, 9, 14].some(runs)) {
        const doc = await openDoctor(browser);
        windows.push(doc);
        const d = makeRunner(doc);
        await startClip(doc, tcId(7));
        await clickPatientCard(doc, visit.hn);
        await showPhysicianNote(doc);
        const dxCard = sectionCard(pn(doc), 'ER diagnosis');

        if (runs(7)) {
          await d.soft(`${TC(7)} ขั้น 1-3 แพทย์ ห้องฉุกเฉิน > Patient Card ผู้ป่วย P2 (HN ${visit.hn}) > ER Physician Note ส่วน Diagnosis: แสดง *`, async () => {
            await dxEl(doc).evaluate((el) => el.scrollIntoView({ block: 'center' }));
            await doc.waitForTimeout(1_200);
            const labels = await starLabels(dxCard);
            const head = await headStar(dxCard).count();
            const inside = labels.filter((l) => !/^ER diagnosis$/.test(l));
            d.note(`${TC(7)} * ในส่วน ER diagnosis`, labels.join(' · ') || '(ไม่มี)');
            const rows: CompareRow[] = [
              { label: 'หัวส่วน ER diagnosis', values: ['มี *', head ? 'มี *' : 'ไม่มี *'], same: head > 0 },
              { label: 'ช่องในส่วน (Search ICD-10 / Diagnosis …) — ข้อมูลประกอบ', values: ['-', inside.length ? `มี * (${inside.join(', ')})` : 'ไม่มี * (มีที่หัวส่วน)'], same: true },
            ];
            await showCompareTable(doc, `${ISSUE[7]} ${tcId(7)} ER Physician Note ส่วน Diagnosis`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '560px' });
            await markEvidence(expected(sectionHead(dxCard), head ? '* ER diagnosis' : '* · จริง: ไม่มี'), { target: dxRow(doc) });
            await holdForClip(doc, 1_500);
            expect(bad(rows), 'Expected: แสดง * ที่หัวส่วน ER diagnosis').toEqual([]);
          });
          await hideCompareTable(doc);
          await clearEvidenceMarks(doc);
        }

        if (runs(8)) {
          await startClip(doc, tcId(8));
          await d.soft(`${TC(8)} ขั้น 3 ER Physician Note: ไม่มี * ที่ Suspect Fast Track Type · ประเภทฉุกเฉิน และ section อื่นที่ไม่ติ๊ก`, async () => {
            const labels = await starLabels(pn(doc));
            const others = labels.filter((l) => !/^ER diagnosis$/.test(l));
            d.note(`${TC(8)} * ทั้ง ER Physician Note`, labels.join(' · ') || '(ไม่มี)');
            // แผงแพทย์จัด Fast Track + ประเภทฉุกเฉินไว้ใต้กลุ่ม "การจำแนกผู้ป่วย" (ไม่มีหัว ER fast track screening) · ช่องจับด้วย class ของ web component
            const group = pn(doc).getByText('การจำแนกผู้ป่วย', { exact: true }).filter({ visible: true }).first();
            const rows: CompareRow[] = [
              ...(await starRows(pn(doc), { fastTrack: false, trauma: false } as Record<FieldKey, boolean>)),
              { label: 'ส่วนอื่นที่ไม่ติ๊ก "จำเป็น" ที่มี *', values: ['ไม่มี', others.length ? others.join(', ') : 'ไม่มี'], same: others.length === 0 },
              { label: 'ส่วนที่มี * (ติ๊ก)', values: ['ER diagnosis', labels.join(', ') || '-'], same: true },
            ];
            await fieldLabel(pn(doc), 'fastTrack').evaluate((el) => el.scrollIntoView({ block: 'center' }));
            await showCompareTable(doc, `${ISSUE[8]} ${tcId(8)} ส่วนที่ไม่ติ๊ก "จำเป็น"`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '600px' });
            await doc.waitForTimeout(1_000);
            // ป้ายเดียวที่หัวกลุ่ม + กรอบเปล่าที่ป้ายช่อง (ป้ายรายช่องทับค่าใน Select — รอบแรก 14 พ.ย.)
            const ok = bad(rows).length === 0;
            await markEvidence(expected(group, ok ? 'ไม่มี * ที่ Suspect Fast Track Type · ประเภทฉุกเฉิน' : 'ไม่มี * · จริง: มี *'), { target: fieldLabel(pn(doc), 'fastTrack') }, { target: fieldLabel(pn(doc), 'trauma') });
            expect(bad(rows), 'Expected: ไม่มี * ในส่วนที่ไม่ติ๊ก').toEqual([]);
          });
          await hideCompareTable(doc);
          await clearEvidenceMarks(doc);
        }

        if (runs(14)) {
          await startClip(doc, tcId(14));
          await d.soft(`${TC(14)} ขั้น 3-5 กรอก Chief Complaint · ไม่เลือก Diagnosis > กดบันทึก → บันทึกไม่ได้ แจ้ง "กรุณากรอกข้อมูลให้ครบ"`, async () => {
            const chip = ccEl(doc).getByRole('button').first();
            await ccEl(doc).evaluate((el) => el.scrollIntoView({ block: 'center' }));
            await chip.click();
            await doc.waitForTimeout(1_200);
            const cc = norm(await ccEl(doc).locator('textarea').first().inputValue().catch(() => ''));
            await markEvidence(filled(ccEl(doc), cc ? `Chief Complaint: ${cc.slice(0, 25)}` : 'Chief Complaint'), clicked(headerSave(doc), 'บันทึก'));
            await snapEvidence(doc, 'ก่อนกด — บันทึก (ไม่เลือก Diagnosis)');
            await clearEvidenceMarks(doc);
            const { res, notice } = await clickPhysicianSave(doc, 10_000);
            // Dev-X 14 พ.ย.: ไม่มี toast — ขึ้นข้อความแดง "กรุณาระบุ ER diagnosis" เหนือส่วน + กรอบแดงรอบส่วน
            const inlineEl = pn(doc).getByText(/^กรุณาระบุ/).filter({ visible: true }).first();
            const inline = norm(await inlineEl.innerText({ timeout: 5_000 }).catch(() => ''));
            d.note(`${TC(14)} ผล`, `CC "${cc}" · POST saves ${res ? res.status() : 'ไม่ส่ง'} · แจ้งเตือน "${notice}" · ข้อความในฟอร์ม "${inline}"`);
            const shown = [notice, inline].filter(Boolean).join(' · ');
            const rows: CompareRow[] = [
              { label: 'คำสั่งบันทึก', values: ['ไม่ส่ง / ไม่สำเร็จ', res ? `${res.status()}` : 'ไม่ส่ง'], same: !res || !res.ok() },
              { label: 'แจ้งเตือน', values: ['กรุณาระบุ ER diagnosis', shown || '(ไม่มี)'], same: shown.includes('กรุณาระบุ ER diagnosis') },
            ];
            const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
            await dxEl(doc).evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
            await showCompareTable(doc, `${ISSUE[14]} ${tcId(14)} บันทึกโดยไม่เลือก Diagnosis`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '560px' });
            const marks = [];
            if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); marks.push(alerted(toast, notice.slice(0, 40))); }
            if (inline) marks.push(alerted(inlineEl, inline));
            else marks.push(expected(sectionHead(dxCard), 'Diagnosis ยังว่าง'));
            await markEvidence(...marks);
            expect(bad(rows), 'Expected: บันทึกไม่ได้ + แจ้ง กรุณากรอกข้อมูลให้ครบ').toEqual([]);
          });
          await hideCompareTable(doc);
          await clearEvidenceMarks(doc);
        }

        if (runs(9)) {
          await startClip(doc, tcId(9));
          await d.soft(`${TC(9)} ขั้น 3-5 ล้าง Chief Complaint · เลือก Diagnosis ${DX1.code} อย่างเดียว (section อื่นว่าง) > กดบันทึก → บันทึกสำเร็จ`, async () => {
            const ta = ccEl(doc).locator('textarea').first();
            if (await ta.count()) { await ta.fill(''); await doc.waitForTimeout(800); }
            await dxEl(doc).evaluate((el) => el.scrollIntoView({ block: 'center' }));
            const picked = await pickIcd(doc, DX1);
            await markEvidence(filled(dxRow(doc), picked.slice(0, 40)), clicked(headerSave(doc), 'บันทึก'));
            await snapEvidence(doc, 'ก่อนกด — บันทึก (Diagnosis อย่างเดียว)');
            await clearEvidenceMarks(doc);
            const { res, notice } = await clickPhysicianSave(doc, 60_000);
            d.note(`${TC(9)} ผล`, `Diagnosis "${picked}" · POST saves ${res ? res.status() : 'ไม่ส่ง'} · แจ้งเตือน "${notice}"`);
            const rows: CompareRow[] = [
              { label: 'คำสั่งบันทึก', values: ['สำเร็จ (2xx)', res ? `${res.status()}` : 'ไม่ส่ง'], same: !!res?.ok() },
              { label: 'แจ้งเตือนให้กรอกข้อมูลเพิ่ม', values: ['ไม่มี', /กรุณา|ครบ|ไม่สำเร็จ/.test(notice) ? notice : 'ไม่มี'], same: !/กรุณา|ครบ|ไม่สำเร็จ/.test(notice) },
              { label: 'แจ้งเตือนที่ขึ้น', values: ['บันทึกสำเร็จ', notice || '(ไม่มี)'], same: true },
            ];
            const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
            await showCompareTable(doc, `${ISSUE[9]} ${tcId(9)} บันทึก Diagnosis อย่างเดียว`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '560px' });
            if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); await markEvidence(expected(toast, notice.slice(0, 40))).catch(() => undefined); }
            else await markEvidence(expected(dxRow(doc), `${DX1.code} บันทึกแล้ว`));
            expect(bad(rows), 'Expected: บันทึกสำเร็จ ไม่มีแจ้งเตือนให้กรอกเพิ่ม').toEqual([]);
          });
          await hideCompareTable(doc);
          await clearEvidenceMarks(doc);
        }
        await startClip(doc, 'after');
        d.finish();
      }
      await startClip(page, 'after');
      finish();
    } finally {
      for (const w of windows) {
        await finishVideo(w).catch(() => undefined);
        await w.context().close().catch(() => undefined);
      }
      await hideCompareTable(page).catch(() => undefined);
    }
  });

  // ----------------------------------------------------------------------------------------------
  test('D: TC-015 / 016 ติ๊ก "จำเป็น" ให้ Chief Complaint ใน preset ER physician note (ผู้ป่วย P3) แล้วเอาติ๊กออกคืน', meta('D', 15, 16), async ({ page, browser }) => {
    const { note, soft, finish } = makeRunner(page);
    await page.context().addInitScript(recordNotices);
    const windows: Page[] = [];
    let ticked = false;
    try {
      // ผู้ป่วย P3 คัดกรองก่อน (ยังไม่แตะ preset) ให้แพทย์ทำงานต่อได้ทันทีหลังติ๊ก
      const visit = await newErPatient(page, 'P3', note);
      if (!reuse('P3')) {
        await test.step('เตรียมข้อมูล: คัดกรองผู้ป่วย P3 (ESI 4 · Not Suspect Fast Track · Non-Trauma)', async () => {
          await waitTriageForm(page);
          await fillErTriageForm(page, { level: 4, vitals: VITALS_NORMAL, chiefComplaint: false });
          // Prod 19 พ.ย.: ออกจากหน้าก่อนแอปส่ง PATCH triage-result → ผู้ป่วยค้าง "รอคัดกรอง" แพทย์ไม่เห็น ER Physician Note → รอคำสั่งย้ายโซนก่อนแตะ preset
          const zoned = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/er/encounters/${visit.en}/triage-result`), { timeout: 150_000 });
          await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en}`);
          const z = await zoned;
          note('คัดกรอง P3', `triage-result ${z.status()}`);
          expect(z.ok(), `ส่งผู้ป่วย P3 เข้าโซน → ${z.status()}`).toBe(true);
          await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
        });
      }

      await startClip(page, `${tcId(15)}-preset`); // ชื่อต้องไม่ชนคลิปหน้าต่าง Doctor (TC-015) — โฟลเดอร์เดียวกัน
      await soft(`${TC(15)} ขั้น 1-2 Super_User > ตั้งค่าแบบฟอร์ม > ER physician note > ติ๊ก "จำเป็น" ให้ Chief Complaint - General > บันทึก preset`, async () => {
        await openPreset(page, 'phys', true);
        ticked = await setRequired(page, CC_SLOT, true, note);
        await slotRow(page, CC_SLOT).scrollIntoViewIfNeeded();
        await markEvidence(filled(requiredBox(slotRow(page, CC_SLOT)), 'ติ๊ก จำเป็น'));
        await snapEvidence(page, 'ติ๊ก จำเป็น Chief Complaint');
        await clearEvidenceMarks(page);
        if (ticked) await savePreset(page, 'phys', note);
        ticked = true;
      });

      const doc = await openDoctor(browser);
      windows.push(doc);
      const d = makeRunner(doc);
      await startClip(doc, tcId(15));
      await d.soft(`${TC(15)} ขั้น 3-5 แพทย์ > Patient Card ผู้ป่วย P3 (HN ${visit.hn}) > ER Physician Note: แสดง * ที่ Chief Complaint`, async () => {
        await clickPatientCard(doc, visit.hn);
        await showPhysicianNote(doc);
        const card = sectionCard(pn(doc), CC_TITLE);
        await card.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await doc.waitForTimeout(1_200);
        const labels = await starLabels(card);
        const head = await headStar(card).count();
        d.note(`${TC(15)} * ทั้ง ER Physician Note`, (await starLabels(pn(doc))).join(' · '));
        const rows: CompareRow[] = [
          { label: 'หัวส่วน Chief Complaint', values: ['มี *', head ? 'มี *' : 'ไม่มี *'], same: head > 0 },
          { label: 'ช่องในส่วน Chief Complaint — ข้อมูลประกอบ', values: ['-', labels.filter((l) => !CC_TITLE.test(l)).join(', ') || 'ไม่มี * (มีที่หัวส่วน)'], same: true },
        ];
        await showCompareTable(doc, `${ISSUE[15]} ${tcId(15)} ER Physician Note หลังติ๊ก Chief Complaint`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '560px' });
        await markEvidence(expected(sectionHead(card), head ? '* Chief Complaint' : '* · จริง: ไม่มี'), { target: ccEl(doc) });
        expect(bad(rows), 'Expected: แสดง * ที่หัวส่วน Chief Complaint').toEqual([]);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);

      await startClip(doc, tcId(16));
      await d.soft(`${TC(16)} ขั้น 2-4 เลือก Diagnosis ${DX1.code} · ไม่กรอก Chief Complaint > กดบันทึก → บันทึกไม่ได้ แจ้งให้กรอก Chief Complaint`, async () => {
        await dxEl(doc).evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const picked = await pickIcd(doc, DX1);
        await markEvidence(filled(dxRow(doc), picked.slice(0, 40)), clicked(headerSave(doc), 'บันทึก'));
        await snapEvidence(doc, 'ก่อนกด — บันทึก (ไม่กรอก Chief Complaint)');
        await clearEvidenceMarks(doc);
        const { res, notice } = await clickPhysicianSave(doc, 10_000);
        const card = sectionCard(pn(doc), CC_TITLE);
        await card.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await doc.waitForTimeout(800);
        const errEl = pn(doc).getByText(/^กรุณาระบุ/).filter({ visible: true }).first();
        const err = norm(await errEl.innerText({ timeout: 5_000 }).catch(() => ''));
        d.note(`${TC(16)} ผล`, `POST saves ${res ? res.status() : 'ไม่ส่ง'} · แจ้งเตือน "${notice}" · ข้อความในส่วน CC "${err}"`);
        const rows: CompareRow[] = [
          { label: 'คำสั่งบันทึก', values: ['ไม่ส่ง / ไม่สำเร็จ', res ? `${res.status()}` : 'ไม่ส่ง'], same: !res || !res.ok() },
          { label: 'แจ้งเตือนให้กรอก Chief Complaint', values: ['มี', notice || err || '(ไม่มี)'], same: !!(notice || err) },
        ];
        const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
        await showCompareTable(doc, `${ISSUE[16]} ${tcId(16)} บันทึกโดยไม่กรอก Chief Complaint`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '560px' });
        const marks = [err ? alerted(errEl, err) : expected(sectionHead(card), 'Chief Complaint ยังว่าง')];
        if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); marks.unshift(alerted(toast, notice.slice(0, 40))); }
        await markEvidence(...marks);
        expect(bad(rows), 'Expected: บันทึกไม่ได้ + แจ้งให้กรอก Chief Complaint').toEqual([]);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);
      await startClip(doc, 'after');
      d.finish();
    } finally {
      for (const w of windows) {
        await finishVideo(w).catch(() => undefined);
        await w.context().close().catch(() => undefined);
      }
      await hideCompareTable(page).catch(() => undefined);
      if (ticked) {
        await startClip(page, `${tcId(16)}-restore`).catch(() => undefined);
        await test.step(`${TC(16)} ขั้น 5 หลังเทส: Super_User เอาติ๊ก "จำเป็น" ของ Chief Complaint ออก > บันทึก preset > Preview ไม่มี * ที่ Chief Complaint`, async () => {
          await openPreset(page, 'phys', true);
          if (await setRequired(page, CC_SLOT, false, note)) await savePreset(page, 'phys', note);
          await openPreset(page, 'phys');
          const rows = await requiredRows(page, [[CC_SLOT, false], ['ER diagnosis', true]]);
          const sec = await showPreview(page, CID.cc);
          const head = await headStar(sec).count();
          rows.push({ label: 'Preview หัวส่วน Chief Complaint', values: ['ไม่มี *', head ? 'มี *' : 'ไม่มี *'], same: head === 0 });
          await showCompareTable(page, 'คืนค่า preset ER physician note', ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '520px' });
          await markEvidence(expected(sectionHead(sec), 'ไม่มี *'));
          await snapEvidence(page, 'คืนค่า preset — Chief Complaint ไม่จำเป็น');
          await hideCompareTable(page);
          await clearEvidenceMarks(page);
          expect(bad(rows), 'คืนค่า preset ไม่ครบ').toEqual([]);
        });
      }
    }
    await startClip(page, 'after');
    finish();
  });

  // ----------------------------------------------------------------------------------------------
  // TC-010 ส่วนเทียบ: SBH Dev (สำเนา Prod รุ่นก่อนแก้ — index-vUrYfEND.js ยังมี optionalFields เขียนตาย) อ่านอย่างเดียว (ผู้ใช้เลือก 14 พ.ย.)
  //   รัน: CORTEX_ENV=sbh-dev npx playwright test -c playwright.sbh-dev.config.ts --headed --grep "@SBH-4125-E0( |$)"
  test('E0: TC-010 ส่วนเทียบบน SBH Dev (รุ่นก่อนแก้ · อ่านอย่างเดียว) — * ใน Preview ของชุดแบบฟอร์ม OPD Note', meta('E0', 10), async ({ page }) => {
    test.skip(process.env.CORTEX_ENV !== 'sbh-dev', 'รันเฉพาะ SBH Dev');
    // 14 พ.ย. 17:20: รายการผู้ป่วยนอก SBH Dev วันนี้ไม่มี Visit ที่ยังไม่จำหน่าย → เทียบที่ Preview ของชุดแบบฟอร์มเดียวกัน (อ่านอย่างเดียว ไม่กดบันทึก)
    const { note, soft, finish } = makeRunner(page);
    let out: Record<string, unknown> = { at: new Date().toISOString() };
    await startClip(page, `${tcId(10)}-sbhdev`);
    await soft(`${TC(10)} [SBH Dev ก่อนแก้] ตั้งค่าแบบฟอร์ม > ชุดแบบฟอร์ม OPD Note > Preview: ช่องที่มี *`, async () => {
      out = { ...out, ...(await opdPreviewStars(page, note, 'SBH Dev ก่อนแก้')) };
    });
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(path.resolve('.cache/4125/sbhdev-opd.json'), JSON.stringify(out, null, 2));
    await startClip(page, 'after');
    finish();
  });

  test('E: TC-010 OPD Note ยังบังคับกรอก / แสดง * เหมือนก่อนแก้ (ผู้ป่วย OPD O1 · Doctor) — Dev-X', meta('E', 10), async ({ page, browser }) => {
    test.skip(process.env.CORTEX_ENV === 'sbh-dev' || PROD, 'ส่วน Dev-X (Prod: TC-010 ถูกปรับเป็น Canceled 16 พ.ย. — ไม่เล่น)');
    const { note, soft, finish } = makeRunner(page);
    const windows: Page[] = [];
    let base: { stars?: string[]; required?: string[]; preset?: string } = {};
    try { base = JSON.parse(fs.readFileSync(path.resolve('.cache/4125/sbhdev-opd.json'), 'utf8')); } catch { base = {}; }
    try {
      // เทียบ Preview ชุดแบบฟอร์มเดียวกัน: SBH Dev (ก่อนแก้ — E0) กับ Dev-X (หลังแก้)
      await startClip(page, `${tcId(10)}-preview`);
      await soft(`${TC(10)} ขั้น 3 (เทียบก่อน / หลังแก้) Preview ชุดแบบฟอร์ม OPD Note: Dev-X เทียบ SBH Dev`, async () => {
        const now = await opdPreviewStars(page, note, 'Dev-X หลังแก้');
        const sort = (a?: string[]) => JSON.stringify([...(a ?? [])].sort());
        const rows: CompareRow[] = [
          { label: 'ชุดแบบฟอร์ม', values: [base.preset ?? '(ไม่มีผล E0)', now.preset], same: true },
          { label: 'ส่วนที่ติ๊ก "จำเป็น"', values: [base.required?.join(', ') || 'ไม่มี', now.required.join(', ') || 'ไม่มี'], same: sort(base.required) === sort(now.required) },
          { label: 'ช่อง / ส่วนที่มี * ใน Preview', values: [base.stars ? base.stars.join(', ') || 'ไม่มี' : '(ไม่มีผล E0)', now.stars.join(', ') || 'ไม่มี'], same: !!base.stars && sort(base.stars) === sort(now.stars) },
        ];
        await showCompareTable(page, `${ISSUE[10]} ${tcId(10)} Preview OPD Note ก่อน / หลังแก้`, ['SBH Dev (ก่อนแก้)', 'Dev-X (หลังแก้)'], rows, { side: 'left', width: '640px' });
        await markEvidence(expected(page.locator('section[data-testid="preset-preview-section"]').first(), 'Preview OPD Note (Dev-X)'));
        expect(bad(rows), 'Expected: * ใน OPD Note ไม่เปลี่ยนจากก่อนแก้').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      let v = reuse('O1') ?? readState().O1;
      if (!v) {
        v = await test.step('เตรียมข้อมูล: ผู้ป่วย OPD O1 AUTO ใหม่ + Visit OPD แผนกอายุรกรรม + เช็คอิน', async () => {
          const reg = await registerPatient(page, 'O4125');
          await openNewVisitPanel(page);
          const opd = await openOpdVisit(page);
          const visit = { hn: reg.hn, vn: opd.vn, en: opd.en };
          remember('O1', visit);
          note('ผู้ป่วย O1', `${reg.name} · HN ${reg.hn} · ${opd.vn} · ${opd.en} · ${opd.clinic} · ${opd.doctor} · ใช้ซ้ำ: SBH4125_O1=${reg.hn},${opd.vn},${opd.en}`);
          await selectOpdUnit(page);
          const row = await opdListRow(page, reg.hn);
          await checkInFromOpdList(page, row);
          return visit;
        });
      } else if (process.env.SBH4125_CHECKIN) {
        // ทำต่อรายเดิม: เช็คอินที่รายการผู้ป่วยนอก (รอบแรก 14 พ.ย. หน้าเลือกหน่วยบริการโหลดช้าเกิน 20 วิ)
        await test.step(`เตรียมข้อมูล: เช็คอิน Visit OPD ผู้ป่วย O1 (HN ${v.hn})`, async () => {
          await page.goto('/cortex/opd/select-service-unit', { waitUntil: 'domcontentloaded', timeout: 90_000 });
          await expect(page.getByRole('main').getByRole('combobox').first()).toBeVisible({ timeout: 120_000 });
          await selectOpdUnit(page);
          const row = await opdListRow(page, v!.hn);
          if (await row.getByRole('button', { name: /เช็คอิน$/ }).isVisible().catch(() => false)) await checkInFromOpdList(page, row);
        });
      }
      const doc = await openDoctor(browser);
      windows.push(doc);
      const d = makeRunner(doc);
      const main = doc.getByRole('main');
      const noteHead = main.getByText(/OPD NOTE/i).filter({ visible: true }).last();
      const root = noteHead.locator('xpath=ancestor::*[.//button[normalize-space()="บันทึก"]][1]');
      const save = root.getByRole('button', { name: 'บันทึก', exact: true }).first();
      const dx = doc.locator('diagnosis-onset-general-v1, diagnosis-onset-general-v2, er-diagnosis-v1').first();
      let labels: string[] = [];
      await startClip(doc, tcId(10));
      await d.soft(`${TC(10)} ขั้น 1-3 แพทย์ เปิด OPD Note ผู้ป่วย O1 (HN ${v.hn} · ${v.vn}) > ช่องที่มี *`, async () => {
        await doc.goto(`/cortex/next/patients/${v!.hn}?en=${v!.en}&vn=${v!.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
        await expect(main.getByText(`HN ${v!.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
        await restartVideo(doc);
        await expect(noteHead, 'ต้องเห็นหัว OPD Note').toBeVisible({ timeout: 120_000 });
        await expect(dx.locator('[data-dx-index="0"]').first(), 'OPD Note ต้องโหลดส่วน Diagnosis').toBeVisible({ timeout: 150_000 });
        await doc.waitForTimeout(5_000);
        labels = await starLabels(root);
        d.note(`${TC(10)} Dev-X OPD Note "${norm(await noteHead.innerText())}" ช่องที่มี *`, labels.join(' · ') || '(ไม่มี)');
        const rows: CompareRow[] = [
          { label: 'ช่องที่มี * ใน OPD Note ของผู้ป่วย', values: ['ตรงกับ Preview', labels.join(', ') || 'ไม่มี'], same: true },
          { label: 'Preview ก่อนแก้ (SBH Dev)', values: ['-', base.stars ? base.stars.join(', ') || 'ไม่มี' : '(ไม่มีผล E0)'], same: true },
        ];
        await showCompareTable(doc, `${ISSUE[10]} ${tcId(10)} OPD Note ช่องที่มี *`, ['', 'หน้าจอ'], rows, { side: 'right', width: '640px' });
        await markEvidence(expected(noteHead, labels.length ? `* ${labels.length} ช่อง` : 'ไม่มีช่อง *'));
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);

      const trySave = async (what: string) => {
        await root.evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => undefined);
        await markEvidence(clicked(save, 'บันทึก'));
        await snapEvidence(doc, `ก่อนกด — ${what}`);
        await clearEvidenceMarks(doc);
        const before = (await notices(doc)).length;
        const writes: string[] = [];
        const onRes = (r: Response) => { const m = r.request().method(); if (/POST|PUT|PATCH/.test(m) && /cortex-api|clinical|contribution|graphql/.test(r.url()) && !/draft/.test(r.url())) writes.push(`${m} ${new URL(r.url()).pathname.split('/').slice(-2).join('/')} ${r.status()}`); };
        doc.on('response', onRes);
        await save.click();
        const notice = norm(await waitNotice(doc, before, /./, 15_000));
        await doc.waitForTimeout(3_000);
        doc.off('response', onRes);
        const saved = writes.some((w) => /saves|contribution/.test(w) && / 2\d\d$/.test(w));
        return { notice, writes, saved };
      };

      await d.soft(`${TC(10)} ขั้น 4 เว้นช่องที่มี * ว่าง (OPD Note ว่างทั้งหมด) > กดบันทึก`, async () => {
        const r = await trySave('บันทึก OPD Note ว่าง');
        d.note(`${TC(10)} ขั้น 4 ผล`, `${r.writes.join(' · ') || '(ไม่มีคำสั่งเขียน)'} · แจ้งเตือน "${r.notice}"`);
        const rows: CompareRow[] = [
          { label: 'ช่องที่มี *', values: ['มีช่องบังคับ', labels.join(', ') || 'ไม่มี'], same: true },
          { label: 'บันทึกโดยเว้นว่าง', values: [labels.length ? 'บันทึกไม่ได้' : '(ไม่มีช่องบังคับ)', r.saved ? 'บันทึกได้' : `บันทึกไม่ได้ — ${r.notice || '-'}`], same: labels.length ? !r.saved : true },
        ];
        const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
        await showCompareTable(doc, `${ISSUE[10]} ${tcId(10)} ขั้น 4 บันทึก OPD Note ว่าง`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '640px' });
        if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); await markEvidence(alerted(toast, r.notice.slice(0, 40))).catch(() => undefined); }
        else await markEvidence(expected(noteHead, r.saved ? 'บันทึกได้' : 'บันทึกไม่ได้'));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);

      await d.soft(`${TC(10)} ขั้น 5 เลือก Diagnosis ${DX1.code} (ช่องอื่นว่าง) > กดบันทึก → บันทึกสำเร็จ`, async () => {
        const row = dx.locator('[data-dx-index="0"]').first();
        await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const search = row.getByRole('combobox').first();
        await search.click();
        await doc.keyboard.type(DX1.search, { delay: 60 });
        const option = doc.getByRole('option').filter({ visible: true }).filter({ hasText: /^\s*S52\.?5\b/ }).first();
        await expect(option, `ค้น ICD ${DX1.code} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
        const picked = norm(await option.innerText());
        await option.click();
        await doc.waitForTimeout(1_500);
        await markEvidence(filled(row, picked.slice(0, 40)));
        await snapEvidence(doc, 'TC-010 เลือก Diagnosis');
        await clearEvidenceMarks(doc);
        const r = await trySave('บันทึก OPD Note (Diagnosis)');
        d.note(`${TC(10)} ขั้น 5 ผล`, `${r.writes.join(' · ') || '(ไม่มีคำสั่งเขียน)'} · แจ้งเตือน "${r.notice}"`);
        const rows: CompareRow[] = [{ label: 'บันทึก OPD Note', values: ['บันทึกสำเร็จ', r.saved ? `สำเร็จ ${r.notice}` : `ไม่สำเร็จ — ${r.notice || r.writes.join(' · ') || '-'}`], same: r.saved }];
        const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
        await showCompareTable(doc, `${ISSUE[10]} ${tcId(10)} ขั้น 5 บันทึก OPD Note`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '640px' });
        if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); await markEvidence(expected(toast, r.notice.slice(0, 40))).catch(() => undefined); }
        else await markEvidence(expected(row, `${DX1.code} บันทึกแล้ว`));
        expect(bad(rows)).toEqual([]);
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
    }
  });

  // ----------------------------------------------------------------------------------------------
  // ----------------------------------------------------------------------------------------------
  // TC-010 รอบ 2 (ผู้ใช้สั่ง 14 พ.ย. 2569 ~18:00): "ปรับ Preset ให้ตรงกับ Test Case แล้วลองเล่นอีกครั้ง ถ้ามี Require Field แต่ Save ได้ให้ถือเป็นบัค
  //   แต่ถ้า Save ไม่ได้ตรวจสอบว่าตรงกับ Expect ไหม ถ้าตรงก็ให้ Pass" → ติ๊ก "จำเป็น" Chief Complaint - General ใน general-opd-note (id 11) → ผู้ป่วย OPD O2 → คืนค่า preset ท้ายเทส
  test('E2: TC-010 ติ๊ก "จำเป็น" ให้ Chief Complaint ใน preset OPD Note แล้วเล่นใหม่ (ผู้ป่วย OPD O2 · Doctor) — Dev-X', meta('E2', 10), async ({ page, browser }) => {
    test.skip(process.env.CORTEX_ENV === 'sbh-dev' || PROD, 'ส่วน Dev-X (Prod: TC-010 Canceled)');
    const { note, soft, finish } = makeRunner(page);
    await page.context().addInitScript(recordNotices);
    const windows: Page[] = [];
    const CC = 'Chief Complaint - General';
    let ticked = false;
    try {
      let v = reuse('O2') ?? readState().O2;
      if (!v) {
        v = await test.step('เตรียมข้อมูล: ผู้ป่วย OPD O2 AUTO ใหม่ + Visit OPD แผนกอายุรกรรม + เช็คอิน', async () => {
          const reg = await registerPatient(page, 'Q4125');
          await openNewVisitPanel(page);
          const opd = await openOpdVisit(page);
          const visit = { hn: reg.hn, vn: opd.vn, en: opd.en };
          remember('O2', visit);
          note('ผู้ป่วย O2', `${reg.name} · HN ${reg.hn} · ${opd.vn} · ${opd.en} · ${opd.clinic} · ${opd.doctor} · ใช้ซ้ำ: SBH4125_O2=${reg.hn},${opd.vn},${opd.en}`);
          return visit;
        });
      }
      await test.step(`เตรียมข้อมูล: เช็คอิน Visit OPD ผู้ป่วย O2 (HN ${v.hn}) ที่รายการผู้ป่วยนอก`, async () => {
        // Dev-X 14 พ.ย. เย็น: หน้าเลือกหน่วยบริการโหลดช้าเกิน 20 วิของ selectOpdUnit → ลองซ้ำ
        await expect(async () => { await selectOpdUnit(page); }, 'เลือกหน่วยบริการ แผนกอายุรกรรม').toPass({ timeout: 300_000, intervals: [3_000] });
        const row = await opdListRow(page, v!.hn);
        if (await row.getByRole('button', { name: /เช็คอิน$/ }).isVisible().catch(() => false)) await checkInFromOpdList(page, row);
        else note('เช็คอิน', 'เช็คอินอยู่แล้ว');
      });

      await startClip(page, `${tcId(10)}-preset`);
      await soft(`${TC(10)} เตรียม preset: Super_User > ตั้งค่าแบบฟอร์ม > general-opd-note (SBH GENERAL OPD NOTE) > ติ๊ก "จำเป็น" ${CC} > บันทึก`, async () => {
        await openPreset(page, 'opd', true);
        ticked = await setRequired(page, CC, true, note);
        await slotRow(page, CC).scrollIntoViewIfNeeded();
        await markEvidence(filled(requiredBox(slotRow(page, CC)), 'ติ๊ก จำเป็น'));
        await snapEvidence(page, 'ติ๊ก จำเป็น Chief Complaint (OPD Note)');
        await clearEvidenceMarks(page);
        if (ticked) await savePreset(page, 'opd', note);
        ticked = true;
        await openPreset(page, 'opd');
        const sec = await showPreview(page, CID.cc);
        const head = await headStar(sec).count();
        note(`${TC(10)} Preview หลังติ๊ก`, `หัวส่วน ${CC}: ${head ? 'มี *' : 'ไม่มี *'} · * ในส่วน: ${(await starLabels(sec)).join(' · ') || '-'}`);
        await markEvidence(expected(sectionHead(sec), head ? `* ${CC}` : '* · จริง: ไม่มี'));
      });
      await clearEvidenceMarks(page);

      const doc = await openDoctor(browser);
      windows.push(doc);
      const d = makeRunner(doc);
      const main = doc.getByRole('main');
      // หัว OPD NOTE ซ้ำกับเมนูข้าง (.ant-menu-title-content) → ใช้ strong ของแผง + ค้นช่องทั้ง main (สำรวจ 14 พ.ย. 18:40)
      const noteHead = main.locator('strong').filter({ hasText: /OPD NOTE/i }).first();
      const root = main;
      const save = main.getByRole('button', { name: 'บันทึก', exact: true }).first();
      // OPD Note (Dev-X 14 พ.ย.): หัวส่วนไม่ได้อยู่ใน .ant-collapse-title แบบหน้าตั้งค่า → จับด้วยข้อความ + placeholder ของช่อง CC
      const ccTitle = main.locator('.ant-collapse-title').getByText(CC, { exact: true }).first();
      const ccCard = ccTitle;
      // Dev-X deploy 19 พ.ย. 16:21 (index-D4lj4a52.js): ช่อง CC ไม่มี placeholder "สรุปอาการและอื่น ๆ" แล้ว (ปุ่มอาการ + ช่องพิมพ์เปล่า) → จับ textarea ตัวแรกในส่วน CC
      const ccItem = ccTitle.locator('xpath=ancestor::*[contains(@class,"ant-collapse-item")][1]');
      const ccHost = ccItem.locator('sl-textarea, textarea').first();
      const ccText = ccItem.locator('textarea').first(); // getByPlaceholder ได้ตัวห่อ sl-textarea ที่ fill ไม่ได้
      const headStarOpd = async () => (await headStar(ccTitle.locator('xpath=ancestor::*[contains(@class,"ant-collapse-item")][1]')).count()) > 0;
      await startClip(doc, tcId(10));
      let labels: string[] = [];
      await d.soft(`${TC(10)} ขั้น 1-3 แพทย์ เปิด OPD Note ผู้ป่วย O2 (HN ${v.hn} · ${v.vn}) > ช่องที่มี * (ส่วน ${CC} ติ๊ก "จำเป็น")`, async () => {
        await doc.goto(`/cortex/next/patients/${v!.hn}?en=${v!.en}&vn=${v!.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
        await expect(main.getByText(`HN ${v!.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
        await restartVideo(doc);
        await expect(noteHead, 'ต้องเห็นหัว OPD Note').toBeVisible({ timeout: 120_000 });
        await expect(ccText, `OPD Note ต้องโหลดส่วน ${CC}`).toBeVisible({ timeout: 150_000 });
        await doc.waitForTimeout(5_000);
        await ccCard.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        labels = await starLabels(root);
        const head = (await headStarOpd()) ? 1 : 0;
        d.note(`${TC(10)} OPD Note ช่องที่มี *`, labels.join(' · ') || '(ไม่มี)');
        const rows: CompareRow[] = [{ label: `${CC} (ติ๊ก "จำเป็น")`, values: ['มี *', head || labels.some((l) => l.includes('Chief Complaint')) ? 'มี *' : 'ไม่มี *'], same: head > 0 || labels.some((l) => l.includes('Chief Complaint')) }];
        await showCompareTable(doc, `${ISSUE[10]} ${tcId(10)} OPD Note หลังติ๊ก ${CC}`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '600px' });
        await markEvidence(expected(ccTitle, rows[0].same ? `* ${CC}` : '* · จริง: ไม่มี *'));
        expect(bad(rows), 'Expected: ช่องที่บังคับแสดง *').toEqual([]);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);

      const trySave = async (what: string, ms = 20_000) => {
        await markEvidence(clicked(save, 'บันทึก'));
        await snapEvidence(doc, `ก่อนกด — ${what}`);
        await clearEvidenceMarks(doc);
        const before = (await notices(doc)).length;
        const writes: string[] = [];
        const onRes = (r: Response) => { const m = r.request().method(); if (/POST|PUT|PATCH/.test(m) && /saves|contribution/.test(r.url()) && !/draft/.test(r.url())) writes.push(`${m} ${new URL(r.url()).pathname.split('/').slice(-2).join('/')} ${r.status()}`); };
        doc.on('response', onRes);
        await save.click();
        const notice = norm(await waitNotice(doc, before, /./, ms));
        await doc.waitForTimeout(3_000);
        doc.off('response', onRes);
        const errEl = root.getByText(/^กรุณา/).filter({ visible: true }).first();
        const err = norm(await errEl.innerText({ timeout: 3_000 }).catch(() => ''));
        return { notice, err, errEl, writes, saved: writes.some((w) => / 2\d\d$/.test(w)) };
      };

      await d.soft(`${TC(10)} ขั้น 4 เว้นช่องที่มี * (${CC}) ว่าง > กดบันทึก → บันทึกไม่ได้ (บันทึกได้ = บั๊ก)`, async () => {
        await ccText.fill('');
        await ccCard.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const r = await trySave(`บันทึก OPD Note (${CC} ว่าง)`, 8_000);
        d.note(`${TC(10)} ขั้น 4 ผล`, `${r.writes.join(' · ') || '(ไม่มีคำสั่งบันทึก)'} · แจ้งเตือน "${r.notice}" · ข้อความในฟอร์ม "${r.err}"`);
        const rows: CompareRow[] = [
          { label: 'คำสั่งบันทึก', values: ['ไม่ส่ง / ไม่สำเร็จ', r.writes.join(' · ') || 'ไม่ส่ง'], same: !r.saved },
          { label: 'แจ้งเตือนให้กรอก', values: ['มี', [r.notice, r.err].filter(Boolean).join(' · ') || '(ไม่มี)'], same: !!(r.notice || r.err) },
        ];
        await ccCard.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await showCompareTable(doc, `${ISSUE[10]} ${tcId(10)} ขั้น 4 ${CC} ว่าง`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '600px' });
        const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
        const marks = [];
        if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); marks.push(alerted(toast, r.notice.slice(0, 40))); }
        if (r.err) marks.push(alerted(r.errEl, r.err.slice(0, 40)));
        marks.push(expected(ccTitle, r.saved ? 'บันทึกไม่ได้ · จริง: บันทึกได้' : `${CC} ว่าง`));
        await markEvidence(...marks);
        expect(bad(rows), 'Expected: บันทึกไม่ได้ + แจ้งเตือน (บันทึกได้ = บั๊ก)').toEqual([]);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);

      await d.soft(`${TC(10)} ขั้น 5 กรอก ${CC} (ช่องอื่นว่าง) > กดบันทึก → บันทึกสำเร็จ`, async () => {
        await ccCard.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await ccText.fill('ทดสอบ SBH-4125 ปวดศีรษะ');
        await doc.waitForTimeout(1_500);
        await markEvidence(filled(ccHost, 'ทดสอบ SBH-4125 ปวดศีรษะ'));
        await snapEvidence(doc, `TC-010 กรอก ${CC}`);
        await clearEvidenceMarks(doc);
        const r = await trySave('บันทึก OPD Note (กรอก Chief Complaint)', 25_000);
        d.note(`${TC(10)} ขั้น 5 ผล`, `${r.writes.join(' · ') || '(ไม่มีคำสั่งบันทึก)'} · แจ้งเตือน "${r.notice}" · ข้อความในฟอร์ม "${r.err}"`);
        const rows: CompareRow[] = [{ label: 'บันทึก OPD Note', values: ['บันทึกสำเร็จ', r.saved ? `สำเร็จ ${r.writes.join(' · ')}` : `ไม่สำเร็จ ${r.notice || r.err || ''}`], same: r.saved }];
        await showCompareTable(doc, `${ISSUE[10]} ${tcId(10)} ขั้น 5 บันทึก`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '600px' });
        const toast = doc.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
        if (await toast.isVisible().catch(() => false)) { await toast.hover().catch(() => undefined); await markEvidence(expected(toast, r.notice.slice(0, 40))).catch(() => undefined); }
        else await markEvidence(expected(ccTitle, r.saved ? 'บันทึกแล้ว' : 'บันทึกสำเร็จ · จริง: ไม่สำเร็จ'));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(doc);
      await startClip(doc, 'after');
      d.finish();
    } finally {
      for (const w of windows) {
        await finishVideo(w).catch(() => undefined);
        await w.context().close().catch(() => undefined);
      }
      await hideCompareTable(page).catch(() => undefined);
      if (ticked) {
        await startClip(page, `${tcId(10)}-restore`).catch(() => undefined);
        await test.step(`หลังเทส: Super_User เอาติ๊ก "จำเป็น" ของ ${CC} ใน general-opd-note ออก > บันทึก > ตรวจว่าคืนค่าแล้ว`, async () => {
          await openPreset(page, 'opd', true);
          if (await setRequired(page, CC, false, note)) await savePreset(page, 'opd', note);
          await openPreset(page, 'opd');
          const rows = await requiredRows(page, [[CC, false]]);
          await slotRow(page, CC).scrollIntoViewIfNeeded();
          await markEvidence(expected(requiredBox(slotRow(page, CC)), 'ไม่ติ๊ก (คืนค่า)'));
          await snapEvidence(page, 'คืนค่า preset OPD — Chief Complaint ไม่จำเป็น');
          await clearEvidenceMarks(page);
          expect(bad(rows), 'คืนค่า preset OPD ไม่สำเร็จ').toEqual([]);
        });
      }
    }
    await startClip(page, 'after');
    finish();
  });

  // ----------------------------------------------------------------------------------------------
  test('CLOSE: ปิด Visit ผู้ป่วย AUTO ทุกรายในไฟล์ state', { tag: ['@SBH-4125-CLOSE'] }, async ({ page }) => {
    const extra = (process.env.SBH4125_CLOSE_EXTRA ?? '').split(';').filter(Boolean).map((s) => { const [hn, vn, en] = s.split(','); return { hn, vn, en }; });
    await closeVisits(page, [...Object.values(readState()), ...extra]);
  });
});
