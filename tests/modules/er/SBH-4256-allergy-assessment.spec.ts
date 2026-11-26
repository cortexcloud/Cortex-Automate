import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, openErVisitForHn, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-4256 [ER] [ Allergy Assessment ] — Dev-X (ผู้ใช้สั่ง 25 พ.ย. 2026 "ทดสอบการ์ดบน Dev-X ให้หน่อย เดฟแจ้งว่าขึ้นมาให้แล้ว")
// EXE SBH-4378 → HPY SBH-4379 (TC 001–011) · EDG SBH-4380 (TC 012–014 · 017–018) · UHP SBH-4396 (TC 015–016)
// 1 เทส = 1 ผู้ป่วย AUTO ใหม่ (R9 · R10) · หน้าต่างหลัก = Super_User (ลงทะเบียน / ปิด Visit) · หน้าต่าง Nurse = ทำ TC · คลิป 1 ไฟล์ต่อ TC (R61)
//   A  @SBH-4256-A  ผู้ป่วย A ยังไม่คัดกรอง: TC-001 · 002 · 015 · 016 · 003 · 004 · 005
//   B  @SBH-4256-B  ผู้ป่วย B: TC-006 (ติ๊กปฏิเสธ → NKDA) → TC-017 (Visit ใหม่ต้องกรอกใหม่)
//   C  @SBH-4256-C  ผู้ป่วย C: TC-007 (ติ๊กไม่ทราบ → Unknown) · TC-008 (Prefilled ที่เมนูบันทึกการแพ้) → TC-018 (Visit ใหม่)
//   D  @SBH-4256-D  ผู้ป่วย D: TC-009 (ติ๊กไม่ทราบที่เมนูบันทึกการแพ้ → Unknown)
//   E  @SBH-4256-E  ผู้ป่วย E: TC-010 (Type A → Side effect) · TC-012 · 013 · 014 (มีประวัติแพ้ยาเดิม)
//   F  @SBH-4256-F  ผู้ป่วย F: TC-011 (Type B → แพ้ยา)
// ทำต่อ: SBH4256_<A…F>=HN,VN,EN = ใช้ผู้ป่วยเดิม · SBH4256_KEEP=1 = ไม่ปิด Visit ท้ายเทส · SBH4256_ONLY=TC-006,TC-017 = เล่นเฉพาะ TC
// รัน: npx playwright test --headed --grep "@SBH-4256-A( |$)"

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = {
  1: 'SBH-4381', 2: 'SBH-4382', 3: 'SBH-4383', 4: 'SBH-4384', 5: 'SBH-4385', 6: 'SBH-4386', 7: 'SBH-4387', 8: 'SBH-4388', 9: 'SBH-4389',
  10: 'SBH-4390', 11: 'SBH-4391', 12: 'SBH-4392', 13: 'SBH-4393', 14: 'SBH-4394', 15: 'SBH-4399', 16: 'SBH-4400', 17: 'SBH-4397', 18: 'SBH-4398',
};
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = (key: string, ...tcs: number[]) => ({ tag: ['@SBH-4256', `@SBH-4256-${key}`, ...tcs.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-4256'), ...tcs.map((n) => linear(ISSUE[n]))] });
const only = () => process.env.SBH4256_ONLY?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const runs = (n: number) => !only() || only()!.includes(tcId(n));
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

const NKDA = 'ปฏิเสธการแพ้ยา';
const UNKNOWN = 'ไม่ทราบประวัติแพ้ยา';
const DRUG = 'clindamycin';
// อาการแพ้ (ช่อง "ประเภทของการแพ้ยา") เป็น master data ต่างกันตาม env — SBH Prod ไม่มี "อาการคัน" (26 พ.ย. 2026) ใช้ตัวที่ความหมายเดียวกัน
const REACTION = SYSTEM === 'dev-x' ? { label: 'อาการคัน', search: 'อาการคัน' } : { label: 'Contact dermatitis/ Pruritus', search: 'Pruritus' };

// state แยกระบบ — ผู้ป่วยที่สร้างไว้ (ใช้ทำต่อเมื่อเทสล้มกลางทาง ไม่สร้างรายใหม่)
const STATE_FILE = path.resolve(`.cache/4256/state-${SYSTEM}.json`);
const readState = (): Record<string, ErVisit> => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
function remember(key: string, v: ErVisit) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ ...readState(), [key]: v }, null, 2));
}
function reuse(key: string): ErVisit | null {
  const env = process.env[`SBH4256_${key}`]?.split(',');
  return env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] } : null;
}

// ------------------------------------------------------------------------------------------------
/** หน้าต่างบัญชีที่ 2 (context แยก · อัดวิดีโอ video-<Role>.webm) */
async function openAs(browser: Browser, role: 'Nurse' | 'Doctor'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, role);
  return page;
}

/**
 * เริ่มคลิปของ TC โดยหน้าพร้อมแล้ว — ช่วงเตรียมหน้า (เปิดผู้ป่วย / โหลดฟอร์มที่จอขาวนาน) ไปอยู่ในคลิป `clip-prep-<TC>` ที่ไม่แนบ Linear
 * (25 พ.ย. ตัวตรวจพบคลิป 12 ใบขึ้นต้นด้วยจอขาว) · เตรียมไม่สำเร็จไม่ล้มเทส — ขั้นของ TC เปิดหน้าซ้ำเองแล้วค่อยล้ม
 */
async function beginClip(page: Page, tc: string, prep?: () => Promise<void>) {
  if (prep) {
    await startClip(page, `prep-${tc}`);
    await prep().catch((e: Error) => console.log(`    เตรียมหน้า ${tc} ไม่สำเร็จ (ขั้นของ TC จะเปิดซ้ำ): ${e.message.split('\n')[0]}`));
  }
  await startClip(page, tc);
}
/** จบคลิปของ TC — ช่วงรอหลังจากนี้ (หน้าต่างอื่นทำงานต่อ) ไปอยู่ในคลิป `clip-after-<TC>` ที่ไม่แนบ ไม่ให้คลิป TC ลากหางนิ่ง */
async function endClip(page: Page, tc: string) {
  await holdForClip(page, 1_000);
  await startClip(page, `after-${tc}`);
}
/** ขั้นเตรียม / ปิด Visit ที่ไม่ใช่ Expected ของ TC — ไม่แนบภาพ "ผ่าน —" (ไม่ใช้ checkStep) · พังแล้วบันทึกไว้ ขั้นถัดไปของ TC จะล้มเอง */
async function setupStep(title: string, body: () => Promise<void>): Promise<boolean> {
  try {
    await test.step(title, body);
    return true;
  } catch (e) {
    const msg = (e as Error).message.split('\n')[0];
    test.info().annotations.push({ type: 'ขั้นเตรียมไม่สำเร็จ', description: `${title} — ${msg}` });
    console.log(`    ✗ ${title} — ${msg}`);
    return false;
  }
}

async function pickZone(page: Page, zone: string) {
  const button = erTriagePanel(page).locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
}

/** ผู้ป่วย AUTO ใหม่ + Visit ER (ยังไม่คัดกรอง) */
async function prepare(page: Page, key: string, say: (t: string, d: string) => void): Promise<ErVisit> {
  const old = reuse(key);
  if (old) {
    say(`ผู้ป่วย ER ${key}`, `ใช้รายเดิม HN ${old.hn} · ${old.vn} · ${old.en}`);
    return old;
  }
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ER ${key} AUTO ใหม่ (ไม่มีประวัติแพ้ยา · ยังไม่คัดกรอง)`, async () => {
    for (let i = 1; ; i++) {
      try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; await page.waitForTimeout(5_000); }
    }
    const patient = newTestPatient(`Al${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    remember(key, visit);
    say(`ผู้ป่วย ER ${key}`, `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ใช้ซ้ำ: SBH4256_${key}=${visit.hn},${visit.vn},${visit.en}`);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    await gotoErDashboard(page).catch(() => undefined); // ออกจากฟอร์มคัดกรองของหน้าหลัก (กันร่างชนกับหน้าต่าง Nurse)
    return visit;
  });
}

async function closeAll(page: Page, visits: ErVisit[]) {
  if (process.env.SBH4256_KEEP) {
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

async function closeWindows(windows: Page[]) {
  for (const w of windows) {
    await hideCompareTable(w).catch(() => undefined);
    await finishVideo(w).catch(() => undefined);
    await w.context().close().catch(() => undefined);
  }
}

// ------------------------------------------------------------------------------------------------
// ฟอร์มคัดกรอง ER
const triageHost = (page: Page) => erTriagePanel(page).locator('allergy-preassessment-general').first();
const triageBox = (page: Page, name: string) => erTriagePanel(page).getByRole('checkbox', { name }).first();

/** หน้าผู้ป่วย → ฟอร์มคัดกรอง ER พร้อมใช้ (หัวแผง + กลุ่มระดับความเร่งด่วน) */
async function openTriage(page: Page, visit: ErVisit) {
  await gotoVisit(page, visit);
  const group = () => erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }).first();
  if (!(await group().isVisible().catch(() => false))) {
    const tab = page.getByRole('main').getByText('คัดกรอง ER', { exact: true }).first();
    if (await tab.isVisible().catch(() => false)) await tab.click();
  }
  await expect(group(), 'ฟอร์มคัดกรอง ER ต้องโหลดเสร็จ').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(6_000); // ร่างของฟอร์มนิ่ง
}

/** ฟอร์มคัดกรอง ER ของผู้ป่วยนี้พร้อมอยู่แล้วก็ไม่เปิดซ้ำ (ขั้นเตรียมก่อนตัดคลิปเปิดไว้แล้ว) */
async function ensureTriage(page: Page, visit: ErVisit) {
  const ready = page.url().includes(`/patients/${visit.hn}`) && (await erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }).first().isVisible().catch(() => false));
  if (!ready) await openTriage(page, visit);
}

/** แถว "ประวัติแพ้ยา" ทั้งแถวในฟอร์มคัดกรองของผู้ป่วยที่มีประวัติเดิม (ป้ายซ้าย + หัว ประวัติแพ้ยาเดิม + ตาราง) — ไม่พบแถวใช้หัวแทน */
async function allergyHistoryRow(page: Page): Promise<Locator> {
  // แถว = พ่อของก้อน "ประวัติแพ้ยาเดิม" (ป้าย "ประวัติแพ้ยา" ซ้าย + ก้อนค่าขวา) — ตรวจจากภาพ TC-012 ว่าก้อนค่าเป็นกรอบเดียวกับที่ครอบหัว + ตารางพอดี
  const cell = await allergyHistoryCell(page);
  const row = cell.locator('xpath=..');
  return (await row.count()) ? row : cell;
}
/** ส่วน "ประวัติแพ้ยาเดิม" ทั้งก้อน (หัว + คำอธิบาย + ตารางรายการ) — ไม่พบใช้ตารางแล้วค่อยหัว */
async function allergyHistoryCell(page: Page): Promise<Locator> {
  const heading = triageHost(page).getByText('ประวัติแพ้ยาเดิม').first();
  const cell = heading.locator('xpath=ancestor::*[.//table][1]');
  if (await cell.count()) return cell;
  const table = triageHost(page).getByRole('table').first();
  return (await table.count()) ? table : heading;
}

/** เลื่อนไปที่ section Allergy preassessment general แล้วรอ checkbox ขึ้น */
async function gotoAllergySection(page: Page, boxes = [NKDA, UNKNOWN]) {
  await triageHost(page).scrollIntoViewIfNeeded();
  for (const b of boxes) await expect(triageBox(page, b), `ต้องมี Check box "${b}"`).toBeVisible({ timeout: 60_000 });
  await page.mouse.move(900, 500);
}

/** กรอบรอบ checkbox ในฟอร์มคัดกรอง — กลุ่ม "สถานะการแพ้ยา" ถ้ามี ไม่งั้นตัว checkbox */
async function boxFrame(page: Page, name = NKDA): Promise<Locator> {
  const group = erTriagePanel(page).getByRole('group', { name: 'สถานะการแพ้ยา' }).first();
  return (await group.count()) ? group : triageBox(page, name);
}

/** ติ๊ก → ภาพ → เอาติ๊กออก (ฟอร์มคัดกรอง) */
async function tickThenUntick(page: Page, name: string) {
  await gotoAllergySection(page);
  const box = triageBox(page, name);
  await expect(box, `"${name}" ต้องยังไม่ติ๊ก`).not.toBeChecked();
  await markEvidence(expected(await boxFrame(page, name), `มี Check box ${name}`));
  await holdForClip(page, 2_000);
  await snapEvidence(page, `ก่อนติ๊ก — ${name}`);
  await clearEvidenceMarks(page);
  await box.check();
  await expect(box).toBeChecked();
  await markEvidence(filled(box, 'ติ๊ก'), expected(await boxFrame(page, name), 'ติ๊กได้'));
  await holdForClip(page, 2_500);
  await snapEvidence(page, `ติ๊กแล้ว — ${name}`);
  await clearEvidenceMarks(page);
  await box.uncheck();
  await expect(box).not.toBeChecked();
  await page.waitForTimeout(2_000); // ร่างนิ่ง
  await markEvidence(expected(await boxFrame(page, name), 'เอาติ๊กออกได้'));
  await holdForClip(page, 2_500);
}

/** ติ๊ก `first` แล้วติ๊ก `second` ต่อ → ต้องเหลือติ๊กอยู่ช่องเดียว (TC-015 / 016) */
async function tickBothOrders(page: Page, first: string, second: string) {
  await gotoAllergySection(page);
  const a = triageBox(page, first);
  const b = triageBox(page, second);
  await expect(a).not.toBeChecked();
  await expect(b).not.toBeChecked();
  await a.check();
  await expect(a).toBeChecked();
  await page.waitForTimeout(1_000);
  await markEvidence(filled(a, `ติ๊ก ${first}`));
  await snapEvidence(page, `ติ๊ก ${first} ก่อน`);
  await clearEvidenceMarks(page);
  await b.check();
  await page.waitForTimeout(1_500);
  const state = { [first]: await a.isChecked(), [second]: await b.isChecked() };
  const count = Object.values(state).filter(Boolean).length;
  const rows: CompareRow[] = [
    { label: `ช่อง "${first}" (ติ๊กก่อน)`, values: ['ติ๊กอยู่ได้เพียง 1 ช่อง', state[first] ? 'ติ๊กอยู่' : 'ไม่ติ๊ก'], same: true },
    { label: `ช่อง "${second}" (ติ๊กทีหลัง)`, values: ['ติ๊กอยู่ได้เพียง 1 ช่อง', state[second] ? 'ติ๊กอยู่' : 'ไม่ติ๊ก'], same: true },
    { label: 'จำนวนช่องที่ติ๊กอยู่พร้อมกัน', values: ['ไม่เกิน 1', String(count)], same: count <= 1 },
  ];
  // ภาพผลของ TC (checkStep ถ่าย "ผ่าน — …" ตอนจบขั้น) ต้องมีกรอบ + ตารางเทียบค้างอยู่ → เก็บค้างไว้ ไปเอาติ๊กออกใน resetTicks() หลังจบขั้น
  await markEvidence(filled(b, `ติ๊ก ${second} ต่อ`), expected(await boxFrame(page, first), `ติ๊กอยู่ได้ช่องเดียว · จริง: ติ๊กอยู่ ${count} ช่อง (${state[first] ? first : second})`));
  await showCompareTable(page, 'สถานะ Check box หลังติ๊กช่องที่สอง', ['Expected', 'จริง'], rows, { side: 'right' });
  await holdForClip(page, 3_000);
  expect(count, `Expected: ติ๊กอยู่ได้เพียง 1 ช่อง · จริง: ติ๊กอยู่ ${count} ช่อง (${JSON.stringify(state)})`).toBeLessThanOrEqual(1);
}
/** คืนค่าหลัง TC-015 / 016: ปิดตารางเทียบ + เอาติ๊กออกทั้งหมด (ร่างไม่ค้าง) */
async function resetTicks(page: Page, names: string[]) {
  await hideCompareTable(page).catch(() => undefined);
  await clearEvidenceMarks(page).catch(() => undefined);
  for (const n of names) if (await triageBox(page, n).isChecked().catch(() => false)) await triageBox(page, n).uncheck();
  await page.waitForTimeout(2_000);
}

/** ติ๊ก (ถ้าระบุ) แล้วกรอกฟอร์มคัดกรองให้ครบ → เลือกโซน → บันทึก (รอร่างนิ่งทุกขั้นตามที่สำรวจ 25 พ.ย.) */
async function fillAndSaveTriage(page: Page, visit: ErVisit, tick: string | null, what: string) {
  if (tick) {
    await gotoAllergySection(page);
    await triageBox(page, tick).check();
    await expect(triageBox(page, tick)).toBeChecked();
    await page.waitForTimeout(6_000);
  }
  await fillErTriageForm(page, { level: 4, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(10_000);
  await pickZone(page, 'Urgency');
  await page.waitForTimeout(8_000);
  if (tick) await expect(triageBox(page, tick), `"${tick}" ต้องยังติ๊กอยู่ก่อนบันทึก`).toBeChecked();
  await markEvidence(clicked(erTriageSaveButton(page), 'บันทึก'));
  await snapEvidence(page, `ก่อนกด — บันทึกฟอร์มคัดกรอง${tick ? ` (ติ๊ก ${tick})` : ''}`);
  await clearEvidenceMarks(page);
  const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
  await saveErTriageForm(page, what);
  await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน Urgency`);
  await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ').catch(() => undefined);
}

// ------------------------------------------------------------------------------------------------
// Patient banner — แถวของช่อง "แพ้ยา:" และ "Side effect:" (class `_patient-allergy-row_`)
const bannerRowsLoc = (page: Page) => page.getByRole('main').locator('[class*="_patient-allergy-row_"]');
async function bannerRows(page: Page): Promise<string[]> {
  return (await bannerRowsLoc(page).allInnerTexts()).map(norm).filter(Boolean);
}
/** แถวแรกของ banner มีทั้ง "แพ้ยา: …" และ "Side effect: …" ใน element เดียว → แยกค่า */
function parseBanner(rows: string[]): { drug: string; side: string; text: string } {
  const text = rows.join(' ');
  const drug = text.match(/แพ้ยา:\s*(.*?)(?=\s*Side effect\s*:|\s*U\/D\s*:|\s*เชื้อดื้อยา|$)/)?.[1]?.trim() ?? '';
  const side = text.match(/Side effect\s*:\s*(.*?)(?=\s*U\/D\s*:|\s*เชื้อดื้อยา|$)/i)?.[1]?.trim() ?? '';
  return { drug, side, text };
}
async function waitBanner(page: Page, re: RegExp, what: string): Promise<string[]> {
  await expect.poll(async () => (await bannerRows(page)).join(' | '), { message: what, timeout: 60_000, intervals: [1_000] }).toMatch(re);
  return bannerRows(page);
}

/** อยู่หน้า Visit ของผู้ป่วยนี้แล้วหรือยัง — ยังไม่ใช่ (เช่น รันด้วย ONLY ที่ข้าม TC ที่เปิดหน้า) ให้เปิดก่อน */
async function ensureVisit(page: Page, visit: ErVisit) {
  if (!page.url().includes(`/patients/${visit.hn}`)) await gotoVisit(page, visit);
}

// ------------------------------------------------------------------------------------------------
// เมนู "บันทึกการแพ้" (แท็บ Create allergy history) → แท็บ "แพ้ยา"
const allergyPanel = (page: Page) => page.getByRole('main').getByRole('tabpanel', { name: 'แพ้ยา' });
async function openAllergyMenu(page: Page): Promise<Locator> {
  const main = page.getByRole('main');
  const panel = allergyPanel(page);
  // แบบเดียวกับ helper ที่เปิดแผงนี้ได้ (sbh3932-data): กดเมนูขวาเฉพาะเมื่อยังไม่มีแท็บ แล้วกดแท็บ dockview (ผู้ป่วยที่ยังไม่คัดกรอง แท็บคัดกรองเป็นแท็บ active)
  const menu = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /บันทึกการแพ้$/ }).first();
  const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: /Create allergy history|บันทึกการแพ้|ลงประวัติการแพ้/ });
  await expect(async () => {
    if (!(await tab.count())) await menu.click({ force: true });
    await page.mouse.move(600, 600);
    await tab.first().click({ timeout: 5_000 });
    await expect(panel.getByRole('heading', { name: 'การแพ้ยา' })).toBeVisible({ timeout: 8_000 });
  }, 'เปิดเมนู บันทึกการแพ้ แท็บ แพ้ยา').toPass({ timeout: 90_000 });
  void main;
  await page.mouse.move(900, 600);
  await page.waitForTimeout(1_500);
  return panel;
}
const menuBox = (page: Page, name: string) => allergyPanel(page).getByRole('checkbox', { name }).first();
const openOptions = (page: Page) => page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option');
const adrBox = (page: Page) => allergyPanel(page).getByRole('combobox', { name: /ADR Classification/ }).first();

async function adrOptionTexts(page: Page): Promise<string[]> {
  await adrBox(page).scrollIntoViewIfNeeded();
  await adrBox(page).click();
  await expect(openOptions(page).first()).toBeVisible({ timeout: 15_000 });
  return (await openOptions(page).allInnerTexts()).map(norm);
}

/** กรอกฟอร์มแพ้ยา (ยา clindamycin · อาการคัน · Mild · ผป.ให้ประวัติเอง · Confirmed) + เลือก ADR → บันทึก */
async function saveDrugAllergy(page: Page, adr: 'Type A' | 'Type B') {
  const panel = allergyPanel(page);
  const drug = panel.getByRole('combobox', { name: '* ชื่อยา' });
  await drug.click();
  await drug.fill(DRUG);
  await expect(openOptions(page).filter({ hasText: new RegExp(DRUG, 'i') }).first()).toBeVisible({ timeout: 30_000 });
  await openOptions(page).filter({ hasText: new RegExp(`^${DRUG} \\(`, 'i') }).first().click();
  const reaction = panel.getByRole('combobox', { name: '* ประเภทของการแพ้ยา' });
  await reaction.click();
  await reaction.fill(REACTION.search).catch(() => undefined); // รายการยาว (virtual list) — ค้นก่อนเลือก
  await openOptions(page).filter({ hasText: REACTION.label }).first().click();
  await page.keyboard.press('Escape');
  await panel.getByRole('textbox', { name: '* สรุปอาการแพ้' }).fill('ผื่นคันหลังกินยา (SBH-4256 AUTO)');
  await adrBox(page).click();
  await openOptions(page).filter({ hasText: new RegExp(`^${adr}`) }).first().click();
  const assessment = panel.locator('.ant-select').filter({ hasText: 'เลือกผลการประเมิน' }).getByRole('combobox');
  if (await assessment.isVisible().catch(() => false)) {
    await assessment.click();
    await openOptions(page).filter({ hasText: /^Confirmed$/ }).first().click();
  }
  await panel.getByRole('combobox', { name: '* Severity' }).click();
  await openOptions(page).filter({ hasText: /^Mild$/ }).first().click();
  await panel.getByRole('combobox', { name: '* การแจ้งข้อมูลการแพ้ยาคนไข้' }).click();
  await openOptions(page).filter({ hasText: /^ผป\.ให้ประวัติเอง$/ }).first().click();
  await markEvidence(filled(adrBox(page), `ADR Classification = ${adr}`), clicked(panel.getByRole('button', { name: 'save บันทึก' }), 'บันทึก'));
  await snapEvidence(page, `ก่อนกด — บันทึกแพ้ยา ${adr}`);
  await clearEvidenceMarks(page);
  await clickSaveAllergy(page);
}

/** กดบันทึกในเมนูบันทึกการแพ้ → รอ mutation CreateMedicationAllergy สำเร็จ */
const note4256 = (d: string) => { test.info().annotations.push({ type: 'บันทึกแพ้ยา', description: d }); console.log(`    บันทึกแพ้ยา: ${d}`); };
async function clickSaveAllergy(page: Page, needUid = true) {
  const created = page.waitForResponse((r) => r.request().method() === 'POST' && /graphql/.test(r.url()) && /CreateMedicationAllergy/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await allergyPanel(page).getByRole('button', { name: 'save บันทึก' }).click();
  const res = await created;
  const body = (await res.json().catch(() => ({}))) as { data?: { createMedicationAllergy?: { compositionUid?: string } }; errors?: { message: string }[] };
  expect(body.errors ?? [], `บันทึกแพ้ยาไม่สำเร็จ (HTTP ${res.status()}): ${JSON.stringify(body).slice(0, 300)}`).toEqual([]);
  if (needUid) expect(body.data?.createMedicationAllergy?.compositionUid, `บันทึกแพ้ยาไม่สำเร็จ: ไม่มี compositionUid`).toBeTruthy();
  note4256(`บันทึกแพ้ยา HTTP ${res.status()} ${JSON.stringify(body.data ?? {}).slice(0, 120)}`);
}

// ================================================================================================
test.describe(`SBH-4256 [ER] Allergy Assessment — ปฏิเสธ / ไม่ทราบประวัติแพ้ยา · NKDA / Unknown / Side effect (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 2_400_000 });

  // ----------------------------------------------------------------------------------------------
  test('A: TC-001 · 002 · 015 · 016 · 003 · 004 · 005 ผู้ป่วย A ยังไม่คัดกรอง (Nurse)', meta('A', 1, 2, 15, 16, 3, 4, 5), async ({ page, browser }) => {
    const m = makeRunner(page); // หน้าต่างหลัก Super_User — ใช้กับ TC-004 / 005 (ช่อง ADR Classification แก้ได้เฉพาะบัญชีที่มีสิทธิ์เภสัชกร)
    const { note, finish } = m;
    const extra: ReturnType<typeof makeRunner>[] = [];
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepare(page, 'A', note);
      if (!reuse('A')) made.push(visit);
      const nurse = await openAs(browser, 'Nurse');
      windows.push(nurse);
      const n = makeRunner(nurse);

      // ─── TC-001
      if (runs(1)) {
        await beginClip(nurse, tcId(1), () => ensureTriage(nurse, visit));
        await n.soft(`${TC(1)} ขั้น 1-2 เปิดผู้ป่วย A (HN ${visit.hn}) > ฟอร์ม "คัดกรอง ER" > section Allergy preassessment general`, async () => {
          await ensureTriage(nurse, visit);
          await gotoAllergySection(nurse);
          await markEvidence(expected(await boxFrame(nurse, NKDA), `section Allergy preassessment general มี "${NKDA}"`));
          await holdForClip(nurse, 2_500);
        });
        await n.soft(`${TC(1)} ขั้น 3-4 ดู Check box "${NKDA}" > ติ๊ก > เอาติ๊กออก`, () => tickThenUntick(nurse, NKDA));
      }
      // ─── TC-002
      if (runs(2)) {
        await startClip(nurse, tcId(2));
        await n.soft(`${TC(2)} ขั้น 1-4 ฟอร์ม "คัดกรอง ER" > Allergy preassessment general > ดู Check box "${UNKNOWN}" > ติ๊ก > เอาติ๊กออก`, () => tickThenUntick(nurse, UNKNOWN));
      }
      // ─── TC-015
      if (runs(15)) {
        await startClip(nurse, tcId(15));
        await n.soft(`${TC(15)} ขั้น 1-4 ติ๊ก "${NKDA}" > ติ๊ก "${UNKNOWN}" ต่อ > ดูสถานะ Check box ทั้งสองช่อง`, () => tickBothOrders(nurse, NKDA, UNKNOWN));
        await resetTicks(nurse, [NKDA, UNKNOWN]);
      }
      // ─── TC-016
      if (runs(16)) {
        await startClip(nurse, tcId(16));
        await n.soft(`${TC(16)} ขั้น 1-4 ติ๊ก "${UNKNOWN}" > ติ๊ก "${NKDA}" ต่อ > ดูสถานะ Check box ทั้งสองช่อง`, () => tickBothOrders(nurse, UNKNOWN, NKDA));
        await resetTicks(nurse, [NKDA, UNKNOWN]);
        await endClip(nurse, tcId(16));
      }
      // ─── TC-003 (หน้าต่าง Doctor — บัญชี Nurse ไม่มีเมนู "บันทึกการแพ้" · Doctor มี)
      if (runs(3)) {
        const doc = await openAs(browser, 'Doctor');
        windows.push(doc);
        const d = makeRunner(doc);
        extra.push(d);
        const nurse = doc;
        const n = d;
        await beginClip(nurse, tcId(3), async () => { await ensureVisit(nurse, visit); await openAllergyMenu(nurse); });
        await n.soft(`${TC(3)} ขั้น 1-2 เมนู "บันทึกการแพ้" (Create allergy history) > แท็บ "แพ้ยา"`, async () => {
          await ensureVisit(nurse, visit);
          await openAllergyMenu(nurse);
          // กรอบที่แท็บ "แพ้ยา" (ชื่อแท็บในเมนูบันทึกการแพ้) ตาม Expected — ไม่ใช่หัวข้อ การแพ้ยา
          const tabLabel = nurse.getByRole('main').getByRole('tab', { name: 'แพ้ยา' }).first();
          await markEvidence(expected((await tabLabel.count()) ? tabLabel : allergyPanel(nurse).getByRole('heading', { name: 'การแพ้ยา' }), 'แท็บ แพ้ยา ของเมนูบันทึกการแพ้'));
          await holdForClip(nurse, 2_500);
        });
        await n.soft(`${TC(3)} ขั้น 3-4 ดู Check box "${UNKNOWN}" > ติ๊ก > เอาติ๊กออก`, async () => {
          const box = menuBox(nurse, UNKNOWN);
          const frame = () => box.locator('xpath=ancestor::label[1]');
          await expect(box, `ต้องมี Check box "${UNKNOWN}" ในเมนูบันทึกการแพ้`).toBeVisible({ timeout: 30_000 });
          await expect(box).not.toBeChecked();
          await markEvidence(expected(frame(), `มี Check box ${UNKNOWN}`));
          await snapEvidence(nurse, `ก่อนติ๊ก — ${UNKNOWN} (เมนูบันทึกการแพ้)`);
          await clearEvidenceMarks(nurse);
          await box.check();
          await expect(box).toBeChecked();
          await markEvidence(filled(frame(), 'ติ๊ก'), expected(frame(), 'ติ๊กได้'));
          await snapEvidence(nurse, `ติ๊กแล้ว — ${UNKNOWN} (เมนูบันทึกการแพ้)`);
          await clearEvidenceMarks(nurse);
          await box.uncheck();
          await expect(box).not.toBeChecked();
          await markEvidence(expected(frame(), 'เอาติ๊กออกได้'));
          await holdForClip(nurse, 2_500);
        });
        await endClip(nurse, tcId(3));
      }
      // ─── TC-004 / 005 — ชื่อตัวเลือก ADR Classification (หน้าต่างหลัก Super_User — ช่อง ADR ของ Doctor / Nurse ถูกล็อก)
      {
      const nurse = page;
      const n = m;
      const adrCheck = async (adr: 'Type A' | 'Type B', want: string, issueNo: number) => {
        await n.soft(`${TC(issueNo)} ขั้น 1-2 เปิดรายการ ADR Classification > ดูชื่อตัวเลือกแบบ ${adr}`, async () => {
          await ensureVisit(nurse, visit);
          await openAllergyMenu(nurse);
          const texts = await adrOptionTexts(nurse);
          const actual = texts.find((t) => t.startsWith(adr)) ?? '(ไม่พบ)';
          const loose = new RegExp(`^${adr}\\s*\\(\\s*${adr === 'Type A' ? 'Side effect' : 'Allergy'}\\s*\\)$`).test(actual);
          const exact = actual === want;
          const rows: CompareRow[] = [
            { label: `ตัวเลือก ${adr}`, values: [want, actual], same: loose },
            { label: 'ไม่แสดงเป็นชื่อเดิมคำเดียว', values: [`ไม่ใช่ "${adr}" เฉยๆ`, actual === adr ? 'ใช่ (ยังเป็นชื่อเดิม)' : 'ไม่ใช่'], same: actual !== adr },
            { label: 'ช่องว่างในวงเล็บตรงตาม AC ทุกตัวอักษร', values: [want, actual], same: exact },
          ];
          if (loose && !exact) test.info().annotations.push({ type: 'ข้อสังเกต', description: `${tcId(issueNo)}: AC เขียน "${want}" แต่จอแสดง "${actual}" (ต่างกันเฉพาะช่องว่างในวงเล็บ)` });
          const option = openOptions(nurse).filter({ hasText: new RegExp(`^${adr}`) }).first();
          await markEvidence(expected(option, `${adr} = ${actual}`));
          await showCompareTable(nurse, `ชื่อตัวเลือก ADR Classification ${adr}`, ['Expected (AC)', 'จริงบนจอ'], rows, { side: 'right' });
          await holdForClip(nurse, 3_000);
          expect(loose && actual !== adr, `Expected: ตัวเลือก ${want} ไม่ใช่ ${adr} เฉยๆ · จริง: ${actual} · ตัวเลือกทั้งหมด: ${texts.join(' | ')}`).toBe(true);
          await hideCompareTable(nurse);
          await nurse.keyboard.press('Escape');
        });
      };
      if (runs(4)) { await beginClip(nurse, tcId(4), async () => { await ensureVisit(nurse, visit); await openAllergyMenu(nurse); }); await adrCheck('Type A', 'Type A ( Side effect )', 4); }
      if (runs(5)) { await startClip(nurse, tcId(5)); await adrCheck('Type B', 'Type B ( Allergy )', 5); await endClip(nurse, tcId(5)); }
      }

      await startClip(nurse, 'after');
      n.finish();
      for (const e of extra) e.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ----------------------------------------------------------------------------------------------
  test('B: TC-006 ติ๊กปฏิเสธ → NKDA · TC-017 Visit ใหม่ต้องกรอกใหม่ (ผู้ป่วย B · Nurse)', meta('B', 6, 17), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepare(page, 'B', note);
      if (!reuse('B')) made.push(visit);
      const nurse = await openAs(browser, 'Nurse');
      windows.push(nurse);
      const n = makeRunner(nurse);

      if (runs(6)) {
        await beginClip(nurse, tcId(6), () => ensureTriage(nurse, visit));
        await n.soft(`${TC(6)} ขั้น 1-2 ฟอร์ม "คัดกรอง ER" > ติ๊ก "${NKDA}" ใน Allergy preassessment general`, async () => {
          await ensureTriage(nurse, visit);
          await gotoAllergySection(nurse);
          await triageBox(nurse, NKDA).check();
          await expect(triageBox(nurse, NKDA)).toBeChecked();
          await markEvidence(filled(triageBox(nurse, NKDA), `ติ๊ก ${NKDA}`));
          await holdForClip(nurse, 2_500);
        });
        await n.soft(`${TC(6)} ขั้น 3 กรอกฟอร์มให้ครบ > กดบันทึก`, async () => {
          await fillAndSaveTriage(nurse, visit, NKDA, `บันทึกคัดกรอง ${visit.en} (ติ๊ก ${NKDA})`);
        });
        await n.soft(`${TC(6)} ขั้น 4 ดูช่อง "แพ้ยา" ใน Patient banner`, async () => {
          const rows = await waitBanner(nurse, /แพ้ยา:\s*NKDA/, 'banner ต้องขึ้น NKDA');
          await nurse.waitForTimeout(1_500);
          await markEvidence(expected(bannerRowsLoc(nurse).first(), `จริง: ${rows[0]}`));
          await holdForClip(nurse, 2_500);
          expect(rows[0], 'Expected: ช่อง "แพ้ยา" แสดง NKDA').toMatch(/NKDA/);
        });
      }

      // ─── TC-017: Visit A (ของ TC-006) → ปิด Visit → Visit B ของผู้ป่วยคนเดิม
      // คลิป 2 ท่อน (ตัดช่วงรอปิด Visit / เปิด Visit ใหม่ที่หน้านิ่งทิ้ง): TC-017-a (Visit A) + TC-017-b (Visit B) → ต่อเป็น TC-017 ด้วย join-clips.cjs ตอนเก็บหลักฐาน
      if (runs(17)) {
        const visitB: { v?: ErVisit } = {};
        await beginClip(nurse, 'TC-017-a', async () => { await gotoVisit(nurse, visit); await waitBanner(nurse, /แพ้ยา:\s*NKDA/, 'Visit A ต้องมี NKDA ที่ banner'); });
        await n.soft(`${TC(17)} ขั้น 1 Visit A ของผู้ป่วย B (HN ${visit.hn}) ติ๊ก "${NKDA}" และบันทึกแล้ว (banner แสดง NKDA)`, async () => {
          await ensureVisit(nurse, visit);
          const rows = await waitBanner(nurse, /แพ้ยา:\s*NKDA/, 'Visit A ต้องมี NKDA ที่ banner');
          await markEvidence(expected(bannerRowsLoc(nurse).first(), `Visit A: ${rows[0]}`));
          await holdForClip(nurse, 3_000);
        });
        await startClip(nurse, 'mid-TC-017'); // ช่วงเตรียม — ไม่แนบ
        await setupStep(`เตรียม TC-017: ปิด Visit A > เปิด Visit ER ใหม่ (Visit B) ให้ผู้ป่วยคนเดิม (ขั้น 2-3)`, async () => {
          await nurse.goto('/cortex/', { waitUntil: 'domcontentloaded' }).catch(() => undefined);
          await closeVisitAtCashier(page, visit.hn, visit.vn);
          await gotoErDashboard(page);
          visitB.v = await openErVisitForHn(page, visit.hn);
          remember('B2', visitB.v);
          made.push(visitB.v);
          note('Visit B', `HN ${visitB.v.hn} · ${visitB.v.vn} · ${visitB.v.en}`);
          await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
          await gotoErDashboard(page).catch(() => undefined);
        });
        await beginClip(nurse, 'TC-017-b', async () => { if (visitB.v) await ensureTriage(nurse, visitB.v); });
        await n.soft(`${TC(17)} ขั้น 4-5 Visit B > ฟอร์ม "คัดกรอง ER" > ดูสถานะ Check box "${NKDA}" และ "${UNKNOWN}"`, async () => {
          expect(visitB.v, 'ต้องมี Visit B จากขั้นก่อนหน้า').toBeTruthy();
          await ensureTriage(nurse, visitB.v!);
          await gotoAllergySection(nurse);
          const st: Record<string, boolean> = { [NKDA]: await triageBox(nurse, NKDA).isChecked(), [UNKNOWN]: await triageBox(nurse, UNKNOWN).isChecked() };
          const rows: CompareRow[] = [NKDA, UNKNOWN].map((name) => ({ label: `Check box "${name}" ของ Visit B`, values: ['ไม่ติ๊ก', st[name] ? 'ติ๊กอยู่' : 'ไม่ติ๊ก'], same: !st[name] }));
          await markEvidence(expected(await boxFrame(nurse, NKDA), 'Visit B ไม่มีช่องใดติ๊กไว้'));
          await showCompareTable(nurse, 'สถานะ Check box ของ Visit B (ผู้ป่วยคนเดิม)', ['Expected', 'จริง'], rows, { side: 'right' });
          await holdForClip(nurse, 3_000);
          expect(st, `Expected: Visit B ไม่มี Check box ใดติ๊กไว้ · จริง: ${JSON.stringify(st)}`).toEqual({ [NKDA]: false, [UNKNOWN]: false });
          await hideCompareTable(nurse);
        });
      }

      await startClip(nurse, 'after');
      n.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ----------------------------------------------------------------------------------------------
  test('C: TC-007 ติ๊กไม่ทราบ → Unknown · TC-008 Prefilled ที่เมนูบันทึกการแพ้ · TC-018 Visit ใหม่ต้องกรอกใหม่ (ผู้ป่วย C · Nurse)', meta('C', 7, 8, 18), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const extra: ReturnType<typeof makeRunner>[] = [];
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepare(page, 'C', note);
      if (!reuse('C')) made.push(visit);
      const nurse = await openAs(browser, 'Nurse');
      windows.push(nurse);
      const n = makeRunner(nurse);

      if (runs(7)) {
        await beginClip(nurse, tcId(7), () => ensureTriage(nurse, visit));
        await n.soft(`${TC(7)} ขั้น 1-2 ฟอร์ม "คัดกรอง ER" > ติ๊ก "${UNKNOWN}" ใน Allergy preassessment general`, async () => {
          await ensureTriage(nurse, visit);
          await gotoAllergySection(nurse);
          await triageBox(nurse, UNKNOWN).check();
          await expect(triageBox(nurse, UNKNOWN)).toBeChecked();
          await markEvidence(filled(triageBox(nurse, UNKNOWN), `ติ๊ก ${UNKNOWN}`));
          await holdForClip(nurse, 2_500);
        });
        await n.soft(`${TC(7)} ขั้น 3 กรอกฟอร์มให้ครบ > กดบันทึก`, async () => {
          await fillAndSaveTriage(nurse, visit, UNKNOWN, `บันทึกคัดกรอง ${visit.en} (ติ๊ก ${UNKNOWN})`);
        });
        await n.soft(`${TC(7)} ขั้น 4 ดูช่อง "แพ้ยา" ใน Patient banner`, async () => {
          const rows = await waitBanner(nurse, /แพ้ยา:\s*Unknown/, 'banner ต้องขึ้น Unknown');
          await nurse.waitForTimeout(1_500);
          await markEvidence(expected(bannerRowsLoc(nurse).first(), `จริง: ${rows[0]}`));
          await holdForClip(nurse, 2_500);
          expect(rows[0], 'Expected: ช่อง "แพ้ยา" แสดง Unknown').toMatch(/Unknown/);
        });
        await endClip(nurse, tcId(7));
      }

      if (runs(8)) {
        // TC-008 ใช้หน้าต่าง Doctor — บัญชี Nurse ไม่มีเมนู "บันทึกการแพ้"
        const doc = await openAs(browser, 'Doctor');
        windows.push(doc);
        const d = makeRunner(doc);
        extra.push(d);
        const nurse = doc;
        const n = d;
        await beginClip(nurse, tcId(8), async () => { await gotoVisit(nurse, visit); await waitBanner(nurse, /แพ้ยา:\s*Unknown/, 'ต้องบันทึกคัดกรองแล้ว (banner Unknown)'); });
        await n.soft(`${TC(8)} ขั้น 1-3 (ผู้ป่วย C ติ๊ก "${UNKNOWN}" และบันทึกคัดกรองแล้ว) > เปิดเมนู "บันทึกการแพ้" แท็บ "แพ้ยา" > ดู Check box "${UNKNOWN}"`, async () => {
          await ensureVisit(nurse, visit);
          await waitBanner(nurse, /แพ้ยา:\s*Unknown/, 'ต้องบันทึกคัดกรองแล้ว (banner Unknown)');
          await markEvidence(expected(bannerRowsLoc(nurse).first(), 'คัดกรองบันทึกแล้ว: Unknown'));
          await holdForClip(nurse, 2_500);
          await snapEvidence(nurse, 'ก่อนเปิดเมนู — banner Unknown ของผู้ป่วย C');
          await clearEvidenceMarks(nurse);
          await openAllergyMenu(nurse);
          const box = menuBox(nurse, UNKNOWN);
          await expect(box, `ต้องมี Check box "${UNKNOWN}"`).toBeVisible({ timeout: 30_000 });
          await markEvidence(expected(box.locator('xpath=ancestor::label[1]'), `จริง: ${await box.isChecked() ? 'ติ๊กไว้ให้อัตโนมัติ' : 'ยังไม่ติ๊ก'}`));
          await holdForClip(nurse, 3_000);
          expect(await box.isChecked(), `Expected: "${UNKNOWN}" ถูก Prefilled (ติ๊กไว้ให้) ที่เมนูบันทึกการแพ้`).toBe(true);
        });
        await endClip(nurse, tcId(8));
      }

      // ─── TC-018
      if (runs(18)) {
        // คลิป 2 ท่อน TC-018-a (Visit A) + TC-018-b (Visit B) → ต่อเป็น TC-018 ตอนเก็บหลักฐาน (เหตุผลเดียวกับ TC-017)
        const visitB: { v?: ErVisit } = {};
        await beginClip(nurse, 'TC-018-a', async () => { await gotoVisit(nurse, visit); await waitBanner(nurse, /แพ้ยา:\s*Unknown/, 'Visit A ต้องมี Unknown ที่ banner'); });
        await n.soft(`${TC(18)} ขั้น 1 Visit A ของผู้ป่วย C (HN ${visit.hn}) ติ๊ก "${UNKNOWN}" และบันทึกแล้ว (banner แสดง Unknown)`, async () => {
          await ensureVisit(nurse, visit);
          const rows = await waitBanner(nurse, /แพ้ยา:\s*Unknown/, 'Visit A ต้องมี Unknown ที่ banner');
          await markEvidence(expected(bannerRowsLoc(nurse).first(), `Visit A: ${rows[0]}`));
          await holdForClip(nurse, 3_000);
        });
        await startClip(nurse, 'mid-TC-018'); // ช่วงเตรียม — ไม่แนบ
        await setupStep(`เตรียม TC-018: ปิด Visit A > เปิด Visit ER ใหม่ (Visit B) ให้ผู้ป่วยคนเดิม (ขั้น 2-3)`, async () => {
          await nurse.goto('/cortex/', { waitUntil: 'domcontentloaded' }).catch(() => undefined);
          await closeVisitAtCashier(page, visit.hn, visit.vn);
          await gotoErDashboard(page);
          visitB.v = await openErVisitForHn(page, visit.hn);
          remember('C2', visitB.v);
          made.push(visitB.v);
          note('Visit B', `HN ${visitB.v.hn} · ${visitB.v.vn} · ${visitB.v.en}`);
          await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
          await gotoErDashboard(page).catch(() => undefined);
        });
        await beginClip(nurse, 'TC-018-b', async () => { if (visitB.v) await ensureTriage(nurse, visitB.v); });
        await n.soft(`${TC(18)} ขั้น 4-5 Visit B > ฟอร์ม "คัดกรอง ER" > ดูสถานะ Check box "${NKDA}" และ "${UNKNOWN}"`, async () => {
          expect(visitB.v, 'ต้องมี Visit B จากขั้นก่อนหน้า').toBeTruthy();
          await ensureTriage(nurse, visitB.v!);
          await gotoAllergySection(nurse);
          const st: Record<string, boolean> = { [NKDA]: await triageBox(nurse, NKDA).isChecked(), [UNKNOWN]: await triageBox(nurse, UNKNOWN).isChecked() };
          const rows: CompareRow[] = [NKDA, UNKNOWN].map((name) => ({ label: `Check box "${name}" ของ Visit B`, values: ['ไม่ติ๊ก', st[name] ? 'ติ๊กอยู่' : 'ไม่ติ๊ก'], same: !st[name] }));
          await markEvidence(expected(await boxFrame(nurse, NKDA), 'Visit B ไม่มีช่องใดติ๊กไว้'));
          await showCompareTable(nurse, 'สถานะ Check box ของ Visit B (ผู้ป่วยคนเดิม)', ['Expected', 'จริง'], rows, { side: 'right' });
          await holdForClip(nurse, 3_000);
          expect(st, `Expected: Visit B ไม่มี Check box ใดติ๊กไว้ · จริง: ${JSON.stringify(st)}`).toEqual({ [NKDA]: false, [UNKNOWN]: false });
          await hideCompareTable(nurse);
        });
      }

      await startClip(nurse, 'after');
      n.finish();
      for (const e of extra) e.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ----------------------------------------------------------------------------------------------
  test('D: TC-009 ติ๊กไม่ทราบที่เมนูบันทึกการแพ้ → Unknown (ผู้ป่วย D · Nurse)', meta('D', 9), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepare(page, 'D', note);
      if (!reuse('D')) made.push(visit);
      const nurse = await openAs(browser, 'Doctor');
      windows.push(nurse);
      const n = makeRunner(nurse);

      if (runs(9)) {
        await beginClip(nurse, tcId(9), async () => { await gotoVisit(nurse, visit); await waitBanner(nurse, /แพ้ยา:/, 'banner ต้องโหลด'); });
        await n.soft(`${TC(9)} ขั้น 1-2 เมนู "บันทึกการแพ้" แท็บ "แพ้ยา" > ติ๊ก "${UNKNOWN}"`, async () => {
          await ensureVisit(nurse, visit);
          await waitBanner(nurse, /แพ้ยา:/, 'banner ต้องโหลด');
          await markEvidence(expected(bannerRowsLoc(nurse).first(), 'ก่อนติ๊ก: แพ้ยา ยังไม่มีข้อมูล'));
          await holdForClip(nurse, 2_500);
          await snapEvidence(nurse, 'ก่อนติ๊ก — banner ของผู้ป่วย D');
          await clearEvidenceMarks(nurse);
          await openAllergyMenu(nurse);
          const box = menuBox(nurse, UNKNOWN);
          await box.check();
          await expect(box).toBeChecked();
          await markEvidence(filled(box.locator('xpath=ancestor::label[1]'), `ติ๊ก ${UNKNOWN}`));
          await holdForClip(nurse, 2_500);
        });
        await n.soft(`${TC(9)} ขั้น 3 กดบันทึก`, async () => {
          const save = allergyPanel(nurse).getByRole('button', { name: 'save บันทึก' });
          await markEvidence(clicked(save, 'บันทึก'));
          await holdForClip(nurse, 2_000);
          await snapEvidence(nurse, 'ก่อนกด — บันทึก (ติ๊กไม่ทราบประวัติแพ้ยา)');
          await clearEvidenceMarks(nurse);
          await clickSaveAllergy(nurse, false);
        });
        await n.soft(`${TC(9)} ขั้น 4 ดูช่อง "แพ้ยา" ใน Patient banner`, async () => {
          const rows = await waitBanner(nurse, /แพ้ยา:\s*Unknown/, 'banner ต้องขึ้น Unknown');
          await nurse.waitForTimeout(1_500);
          await markEvidence(expected(bannerRowsLoc(nurse).first(), `จริง: ${rows[0]}`));
          await holdForClip(nurse, 2_500);
          expect(rows[0], 'Expected: ช่อง "แพ้ยา" แสดง Unknown').toMatch(/Unknown/);
        });
      }

      await startClip(nurse, 'after');
      n.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await closeAll(page, made);
    }
  });

  // ----------------------------------------------------------------------------------------------
  test('E: TC-010 Type A → Side effect · TC-012 · 013 · 014 มีประวัติแพ้ยาเดิม (ผู้ป่วย E · Nurse)', meta('E', 10, 12, 13, 14), async ({ page, browser }) => {
    const m = makeRunner(page);
    const { note, finish } = m;
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepare(page, 'E', note);
      if (!reuse('E')) made.push(visit);
      const nurse = await openAs(browser, 'Nurse');
      windows.push(nurse);
      const n = makeRunner(nurse);

      if (runs(10)) {
        // TC-010 ใช้หน้าต่างหลัก Super_User (ช่อง ADR Classification แก้ได้เฉพาะบัญชีที่มีสิทธิ์เภสัชกร)
        const nurse = page;
        const n = m;
        await beginClip(nurse, tcId(10), async () => { await gotoVisit(nurse, visit); await waitBanner(nurse, /แพ้ยา:/, 'banner ต้องโหลด'); });
        await n.soft(`${TC(10)} ขั้น 1-3 เมนู "บันทึกการแพ้" แท็บ "แพ้ยา" > กรอก ${DRUG} · ADR Classification "Type A" > กดบันทึก`, async () => {
          await ensureVisit(nurse, visit);
          await waitBanner(nurse, /แพ้ยา:/, 'banner ต้องโหลด');
          await openAllergyMenu(nurse);
          await saveDrugAllergy(nurse, 'Type A');
          await dismissToast(nurse, 'สำเร็จ').catch(() => undefined);
        });
        await n.soft(`${TC(10)} ขั้น 4 ดู Patient banner (แพ้ยา / Side effect)`, async () => {
          const rows = await waitBanner(nurse, /Side effect/i, 'banner ต้องมีข้อความ Side effect');
          await nurse.waitForTimeout(1_500);
          const { drug: drugRow, side: sideRow } = parseBanner(rows);
          const tableRows: CompareRow[] = [
            { label: 'มีข้อความ "Side effect" ใต้ "แพ้ยา"', values: ['มี', sideRow ? 'มี' : 'ไม่มี'], same: !!sideRow },
            { label: 'ชื่อยาแสดงที่ Side effect', values: [DRUG, sideRow || '(ไม่มี)'], same: new RegExp(DRUG, 'i').test(sideRow) },
            { label: 'ไม่แสดงที่ "แพ้ยา"', values: ['ไม่มีชื่อยา', drugRow || '(ไม่มี)'], same: !new RegExp(DRUG, 'i').test(drugRow) },
          ];
          await markEvidence(expected(bannerRowsLoc(nurse).first(), `จริง: แพ้ยา: ${drugRow} · Side effect: ${sideRow || '-'}`));
          await showCompareTable(nurse, 'Patient banner หลังบันทึกแพ้ยา Type A', ['Expected', 'จริง'], tableRows, { side: 'right' });
          await holdForClip(nurse, 3_000);
          expect(tableRows.filter((r) => !r.same).map((r) => r.label), `Expected: Side effect แสดง ${DRUG} · แพ้ยาไม่แสดง · จริง: ${rows.join(' | ')}`).toEqual([]);
          await hideCompareTable(nurse);
        });
        await endClip(nurse, tcId(10));
      }

      // ─── TC-012 / 013 / 014 ฟอร์มคัดกรองของผู้ป่วยที่มีประวัติแพ้ยาเดิม
      if (runs(12) || runs(13) || runs(14)) {
        await beginClip(nurse, tcId(12), async () => { await ensureTriage(nurse, visit); await triageHost(nurse).scrollIntoViewIfNeeded(); await waitBanner(nurse, /Side effect/i, 'banner ต้องมี Side effect (ผู้ป่วย E มีประวัติแพ้ยาแล้ว)'); });
        await n.soft(`${TC(12)} ขั้น 1-3 เปิดผู้ป่วย E (มีประวัติแพ้ ${DRUG} Type A) > ฟอร์ม "คัดกรอง ER" > Allergy preassessment general`, async () => {
          await ensureTriage(nurse, visit);
          await triageHost(nurse).scrollIntoViewIfNeeded();
          await expect(triageHost(nurse).getByText('ประวัติแพ้ยาเดิม').first(), 'ต้องแสดงหัว ประวัติแพ้ยาเดิม').toBeVisible({ timeout: 60_000 });
          const section = triageHost(nurse);
          const text = norm(await section.evaluate((el) => (el as HTMLElement).shadowRoot?.textContent ?? el.textContent ?? ''));
          const has = (re: RegExp) => re.test(text);
          const rows: CompareRow[] = [
            { label: 'ชื่อยา', values: [DRUG, has(new RegExp(DRUG, 'i')) ? DRUG : '(ไม่พบ)'], same: has(new RegExp(DRUG, 'i')) },
            { label: 'อาการแพ้', values: [REACTION.label, text.includes(REACTION.search) ? REACTION.label : '(ไม่พบ)'], same: text.includes(REACTION.search) },
            { label: 'ประเภท (ADR classification)', values: ['Type A', has(/Type A/) ? 'Type A' : '(ไม่พบ)'], same: has(/Type A/) },
          ];
          // กรอบล้อมทั้งก้อน "ประวัติแพ้ยาเดิม" (หัว + คำอธิบาย + ตารางรายการ) — เห็นชื่อยา / อาการแพ้ / ADR / ความแน่นอนที่ Expected พูดถึง
          await markEvidence(expected(await allergyHistoryCell(nurse), 'ประวัติแพ้ยาเดิมถูก Prefilled (ชื่อยา · อาการแพ้ · ADR)'));
          await showCompareTable(nurse, 'รายการแพ้ยาเดิมใน Allergy preassessment general', ['Expected', 'จริง'], rows, { side: 'right' });
          await holdForClip(nurse, 3_500);
          expect(rows.filter((r) => !r.same).map((r) => r.label), `Expected: แสดงรายการแพ้ยาเดิมครบ (ประเภท / ชื่อยา / อาการแพ้) · ข้อความในส่วนนี้: ${text.slice(0, 300)}`).toEqual([]);
          await hideCompareTable(nurse);
        });
        // TC-013 / 014: กรอบล้อมทั้งแถว "ประวัติแพ้ยา" (ที่ปกติมี Check box) แล้วค้างให้เห็นว่าไม่มี Check box ในแถว
        const noBox = (tc: number, name: string) => async () => {
          await triageHost(nurse).scrollIntoViewIfNeeded();
          await expect(triageHost(nurse).getByText('ประวัติแพ้ยาเดิม').first()).toBeVisible({ timeout: 60_000 });
          const count = await triageBox(nurse, name).count();
          const rows: CompareRow[] = [{ label: `Check box "${name}"`, values: ['ไม่แสดง', count ? `แสดง ${count} ช่อง` : 'ไม่แสดง'], same: count === 0 }];
          await markEvidence(expected(await allergyHistoryRow(nurse), `ไม่แสดง Check box ${name} · จริง: ${count} ช่อง`));
          await showCompareTable(nurse, `Check box ในแถวประวัติแพ้ยา (${tcId(tc)})`, ['Expected', 'จริง'], rows, { side: 'right' });
          await holdForClip(nurse, 3_500);
          expect(count, `Expected: ไม่แสดง Check box "${name}" · จริง: พบ ${count} ช่อง`).toBe(0);
          await hideCompareTable(nurse);
        };
        if (runs(13)) {
          await startClip(nurse, tcId(13));
          await n.soft(`${TC(13)} ขั้น 1-3 ฟอร์ม "คัดกรอง ER" ของผู้ป่วยที่มีประวัติแพ้ยาเดิม > ดู Check box "${NKDA}"`, noBox(13, NKDA));
        }
        if (runs(14)) {
          await startClip(nurse, tcId(14));
          await n.soft(`${TC(14)} ขั้น 1-3 ฟอร์ม "คัดกรอง ER" ของผู้ป่วยที่มีประวัติแพ้ยาเดิม > ดู Check box "${UNKNOWN}"`, noBox(14, UNKNOWN));
        }
      }

      await startClip(nurse, 'after');
      n.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await closeAll(page, made);
    }
  });

  // ----------------------------------------------------------------------------------------------
  test('F: TC-011 Type B → ชื่อยาแสดงที่แพ้ยา (ผู้ป่วย F · Nurse)', meta('F', 11), async ({ page, browser }) => {
    const m = makeRunner(page);
    const { note, finish } = m;
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepare(page, 'F', note);
      if (!reuse('F')) made.push(visit);
      const nurse = page;
      // TC-011 ใช้หน้าต่างหลัก Super_User (ช่อง ADR Classification แก้ได้เฉพาะบัญชีที่มีสิทธิ์เภสัชกร)
      const n = m;

      if (runs(11)) {
        await beginClip(nurse, tcId(11), async () => { await gotoVisit(nurse, visit); await waitBanner(nurse, /แพ้ยา:/, 'banner ต้องโหลด'); });
        await n.soft(`${TC(11)} ขั้น 1-3 เมนู "บันทึกการแพ้" แท็บ "แพ้ยา" > กรอก ${DRUG} · ADR Classification "Type B" > กดบันทึก`, async () => {
          await ensureVisit(nurse, visit);
          await waitBanner(nurse, /แพ้ยา:/, 'banner ต้องโหลด');
          await openAllergyMenu(nurse);
          await saveDrugAllergy(nurse, 'Type B');
          await dismissToast(nurse, 'สำเร็จ').catch(() => undefined);
        });
        await n.soft(`${TC(11)} ขั้น 4 ดู Patient banner (แพ้ยา / Side effect)`, async () => {
          const rows = await waitBanner(nurse, new RegExp(`แพ้ยา:.*${DRUG}`, 'i'), `banner ต้องมีชื่อยา ${DRUG} ที่ช่อง แพ้ยา`);
          await nurse.waitForTimeout(1_500);
          const { drug: drugRow, side: sideRow } = parseBanner(rows);
          const tableRows: CompareRow[] = [
            { label: 'ชื่อยาแสดงที่ "แพ้ยา"', values: [DRUG, drugRow || '(ไม่มี)'], same: new RegExp(DRUG, 'i').test(drugRow) },
            { label: 'ไม่แสดงที่ Side effect', values: ['ไม่มีชื่อยา', sideRow || '(ไม่มีบรรทัด Side effect)'], same: !new RegExp(DRUG, 'i').test(sideRow) },
          ];
          await markEvidence(expected(bannerRowsLoc(nurse).first(), `จริง: แพ้ยา: ${drugRow} · Side effect: ${sideRow || '-'}`));
          await showCompareTable(nurse, 'Patient banner หลังบันทึกแพ้ยา Type B', ['Expected', 'จริง'], tableRows, { side: 'right' });
          await holdForClip(nurse, 3_000);
          expect(tableRows.filter((r) => !r.same).map((r) => r.label), `Expected: ชื่อยาแสดงที่ แพ้ยา ไม่แสดงที่ Side effect · จริง: ${rows.join(' | ')}`).toEqual([]);
          await hideCompareTable(nurse);
        });
      }

      await startClip(nurse, 'after');
      n.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await closeAll(page, made);
    }
  });

  // ----------------------------------------------------------------------------------------------
  // BUG (ผู้ใช้สั่ง 26 พ.ย. 2026 "ช่วยสร้างการ์ดบั๊ค … Prefill ให้แค่ครั้งแรกพอปิดแล้วเปิดใหม่ระบบไม่ Prefill แล้ว" · เลือกให้ Claude รันเก็บภาพบน Dev-X)
  //   ผู้ป่วย G ติ๊กปฏิเสธ · H ติ๊กไม่ทราบ → Doctor เปิดเมนู "บันทึกการแพ้" ครั้งที่ 1 → ปิดแท็บ → เปิดครั้งที่ 2 (ภาพทั้งสองจังหวะ)
  //   ผู้ป่วย I (Super_User · Type A) = ภาพหน้าจอปัจจุบันสำหรับการ์ดปรับปรุง 3 ข้อของ BA (เมนูบันทึกการแพ้ · banner Side effect · ฟอร์มคัดกรอง ประวัติแพ้ยาเดิม)
  test('BUG: เมนูบันทึกการแพ้ Prefill เฉพาะเปิดครั้งแรก + ภาพปัจจุบันสำหรับการ์ดปรับปรุง', { tag: ['@SBH-4256-BUG'] }, async ({ page, browser }) => {
    const m = makeRunner(page);
    const { note, finish } = m;
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    const want = (k: string) => !process.env.SBH4256_BUG || process.env.SBH4256_BUG.split(',').includes(k);
    const tab = (p: Page) => p.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: /Create allergy history|บันทึกการแพ้|ลงประวัติการแพ้/ });
    async function closeAllergyTab(p: Page) {
      const t = tab(p).first();
      console.log(`    แท็บเมนู: ${(await t.evaluate((el) => el.outerHTML).catch(() => '(ไม่พบ)')).slice(0, 1500)}`);
      await t.hover();
      const x = t.locator('[class*="action"], [class*="close"], [aria-label*="close" i], [aria-label*="ปิด"], button').last();
      await x.click();
      await expect(tab(p), 'แท็บ Create allergy history ต้องปิด').toHaveCount(0, { timeout: 15_000 });
      await p.waitForTimeout(1_500);
    }
    const menuStatusBox = (p: Page, re: RegExp) => allergyPanel(p).getByRole('checkbox', { name: re }).first();
    try {
      const nurse = await openAs(browser, 'Nurse');
      windows.push(nurse);
      const doc = await openAs(browser, 'Doctor');
      windows.push(doc);
      const d = makeRunner(doc);

      for (const c of [{ key: 'G', tick: NKDA, re: /ปฏิเสธ/, banner: /แพ้ยา:\s*NKDA/ }, { key: 'H', tick: UNKNOWN, re: /ไม่ทราบ/, banner: /แพ้ยา:\s*Unknown/ }]) {
        if (!want(c.key)) continue;
        const visit = await prepare(page, c.key, note);
        if (!reuse(c.key)) made.push(visit);
        await setupStep(`ผู้ป่วย ${c.key}: Nurse ติ๊ก "${c.tick}" > บันทึกคัดกรอง`, async () => {
          await ensureTriage(nurse, visit);
          await fillAndSaveTriage(nurse, visit, c.tick, `บันทึกคัดกรอง ${visit.en} (ติ๊ก ${c.tick})`);
          await waitBanner(nurse, c.banner, `banner ต้องขึ้นตาม ${c.tick}`);
        });
        await beginClip(doc, `BUG-${c.key}`, async () => { await gotoVisit(doc, visit); await waitBanner(doc, c.banner, 'banner ต้องโหลด'); });
        await d.soft(`BUG ผู้ป่วย ${c.key} (${c.tick}) เปิดเมนู "บันทึกการแพ้" ครั้งที่ 1 → ปิดแท็บ → เปิดครั้งที่ 2`, async () => {
          await ensureVisit(doc, visit);
          const rows = await waitBanner(doc, c.banner, 'banner ต้องโหลด');
          await markEvidence(expected(bannerRowsLoc(doc).first(), `บันทึกคัดกรองแล้ว: ${rows[0]}`));
          await holdForClip(doc, 2_000);
          await snapEvidence(doc, `${c.key}-0 banner หลังบันทึกคัดกรอง (${c.tick})`);
          await clearEvidenceMarks(doc);
          const states: boolean[] = [];
          for (const round of [1, 2]) {
            await openAllergyMenu(doc);
            const box = menuStatusBox(doc, c.re);
            await expect(box, `ต้องมี Check box ${c.re}`).toBeVisible({ timeout: 30_000 });
            await doc.waitForTimeout(2_000);
            const on = await box.isChecked();
            states.push(on);
            note(`ผู้ป่วย ${c.key} เปิดครั้งที่ ${round}`, `แท็บ "${norm(await tab(doc).first().innerText().catch(() => '?'))}" · Check box ${c.re.source}: ${on ? 'ติ๊กไว้ให้ (Prefill)' : 'ไม่ติ๊ก'}`);
            await markEvidence(expected(box.locator('xpath=ancestor::label[1]'), `เปิดครั้งที่ ${round}: ${on ? 'Prefill ติ๊กไว้ให้' : 'ไม่ Prefill (ไม่ติ๊ก)'}`));
            await holdForClip(doc, 3_000);
            await snapEvidence(doc, `${c.key}-${round} เปิดเมนูครั้งที่ ${round}`);
            await clearEvidenceMarks(doc);
            if (round === 1) {
              await markEvidence(clicked(tab(doc).first(), 'ปิดแท็บ'));
              await holdForClip(doc, 1_500);
              await snapEvidence(doc, `${c.key}-1b ก่อนปิดแท็บ`);
              await clearEvidenceMarks(doc);
              await closeAllergyTab(doc);
            }
          }
          expect(states, `Expected: เปิดเมนูทุกครั้งต้อง Prefill "${c.tick}" · จริง: ครั้งที่ 1 ${states[0]} · ครั้งที่ 2 ${states[1]}`).toEqual([true, true]);
        });
        await endClip(doc, `BUG-${c.key}`);
      }

      if (want('I')) {
        const visit = await prepare(page, 'I', note);
        if (!reuse('I')) made.push(visit);
        await startClip(page, 'IMP-I');
        await m.soft('IMP ผู้ป่วย I: ภาพเมนูบันทึกการแพ้ (ลำดับ Check box) → บันทึก Type A → banner Side effect', async () => {
          await gotoVisit(page, visit);
          await waitBanner(page, /แพ้ยา:/, 'banner ต้องโหลด');
          await openAllergyMenu(page);
          const heading = allergyPanel(page).getByRole('heading', { name: 'การแพ้ยา' });
          const boxes = allergyPanel(page).getByRole('checkbox');
          note('เมนูบันทึกการแพ้ ลำดับ checkbox', (await boxes.evaluateAll((els) => els.map((e) => (e.closest('label')?.textContent ?? '').trim()))).join(' | '));
          await markEvidence(expected(heading, 'เมนูบันทึกการแพ้'), expected(menuStatusBox(page, /ไม่ทราบ/).locator('xpath=ancestor::label[1]'), 'ไม่ทราบประวัติแพ้ยา (ตำแหน่งปัจจุบัน)'));
          await holdForClip(page, 2_000);
          await snapEvidence(page, 'I-1 เมนูบันทึกการแพ้ ตำแหน่ง ไม่ทราบประวัติแพ้ยา');
          await clearEvidenceMarks(page);
          await saveDrugAllergy(page, 'Type A');
          await dismissToast(page, 'สำเร็จ').catch(() => undefined);
          await waitBanner(page, /Side effect/i, 'banner ต้องมี Side effect');
          await page.waitForTimeout(1_500);
          await markEvidence(expected(bannerRowsLoc(page).first(), 'Side effect (พื้นปัจจุบัน)'));
          await holdForClip(page, 2_000);
          await snapEvidence(page, 'I-2 banner Side effect');
          await clearEvidenceMarks(page);
          const bg = await bannerRowsLoc(page).first().evaluate((el) => {
            const out: string[] = [];
            el.querySelectorAll('*').forEach((c) => { const s = getComputedStyle(c); if (/Side effect/i.test(c.textContent ?? '') && s.backgroundColor !== 'rgba(0, 0, 0, 0)') out.push(`${c.tagName}.${(c as HTMLElement).className} bg=${s.backgroundColor}`); });
            return out.slice(0, 6).join(' || ');
          });
          note('banner Side effect พื้นหลัง', bg || '(ไม่พบพื้นหลังในลูก)');
        });
        await startClip(nurse, 'IMP-I-triage');
        await m.soft('IMP ผู้ป่วย I: ภาพฟอร์มคัดกรอง ประวัติแพ้ยาเดิม (ตำแหน่งรายชื่อยา)', async () => {
          await ensureTriage(nurse, visit);
          await triageHost(nurse).scrollIntoViewIfNeeded();
          await expect(triageHost(nurse).getByText('ประวัติแพ้ยาเดิม').first()).toBeVisible({ timeout: 60_000 });
          await markEvidence(expected(await allergyHistoryRow(nurse), 'รายชื่อยาที่แพ้ (ตำแหน่งปัจจุบัน)'));
          await holdForClip(nurse, 2_000);
          await snapEvidence(nurse, 'I-3 ฟอร์มคัดกรอง ประวัติแพ้ยาเดิม');
          await clearEvidenceMarks(nurse);
        });
      }

      await startClip(doc, 'after');
      d.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await closeAll(page, made);
    }
  });

  // ----------------------------------------------------------------------------------------------
  test('CLOSE: ปิด Visit ผู้ป่วย AUTO ของรอบก่อน (Super_User)', { tag: ['@SBH-4256-CLOSE'] }, async ({ page }) => {
    const left = Object.entries(readState()).map(([k, v]) => ({ k, ...v }));
    test.skip(!left.length, 'ไม่มีผู้ป่วยค้างใน state');
    await closeAll(page, left);
  });
});
