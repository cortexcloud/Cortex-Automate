import type { Locator, Page } from '@playwright/test';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, restartVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { recordNotices, notices, waitNotice } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { authFile } from '../../../utils/env';

// SBH-4254 [ER] [Overview] เพิ่มแพทย์ผู้ร่วมรักษา (Clinical Summary แท็บ Overview)
// ชุด EXE SBH-4270 → HPY SBH-4271 · TC-001–004 = SBH-4272 · 4273 · 4275 · 4276
// AC 1 (แก้แพทย์คนแรก) ไม่ทำ TC (ผู้ใช้สั่ง 18 พ.ย. 2026) · 1 เทส = 1 ผู้ป่วย (R9): ผู้ป่วย AUTO ใหม่ ลงทะเบียน + คัดกรอง ESI 3 ด้วย Super_User → หน้าต่าง Doctor เปิดหน้า Visit
// หน้าจอ (dev-x 21 พ.ย. 2026 · สำรวจด้วย _explore-4254): Clinical Summary มีช่อง `แพทย์` (select เดี่ยว · aria-label "แพทย์") + `แพทย์ผู้ร่วมรักษา`
//   (select multiple · aria-label "แพทย์ผู้ร่วมรักษา" — TC เขียนว่า "แพทย์ร่วมทำ") · เลือกแล้ว**บันทึกเอง** POST /er/encounters/<EN>/care-team/assignments
//   {practitionerId, memberRole:"physician"} + แจ้งเตือน "เพิ่มแพทย์ผู้ร่วมรักษาแล้ว" (ไม่มีปุ่มบันทึก) · ตัวเลือกไม่รวมแพทย์ในช่อง แพทย์
// ทำต่อรายเดิม: SBH4254_VISIT=HN,VN,EN · แพทย์ C / D เลือกจากรายชื่อ Physician 17 / 16 Test (ไม่มี = ตัวเลือกแรกที่ไม่ใช่แพทย์ A)
// รัน (dev-x): npx playwright test --headed --grep "@SBH-4254( |$)"

const ISSUE: Record<number, string> = { 1: 'SBH-4272', 2: 'SBH-4273', 3: 'SBH-4275', 4: 'SBH-4276' };
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = { tag: ['@SBH-4254', ...Object.values(ISSUE).map((i) => `@${i}`)], annotation: [linear('SBH-4254'), ...Object.values(ISSUE).map(linear)] };
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);

async function preparePatient(page: Page, say: (t: string, d: string) => void): Promise<ErVisit> {
  const env = process.env.SBH4254_VISIT?.split(',');
  if (env?.length === 3) {
    const v = { hn: env[0], vn: env[1], en: env[2] };
    say('ผู้ป่วย ER A', `ใช้รายเดิม HN ${v.hn} · ${v.vn} · ${v.en}`);
    return v;
  }
  return test.step('เตรียมข้อมูล: ผู้ป่วย ER A AUTO ใหม่ + คัดกรอง ESI 3', async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient('Coop');
    const visit = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    say('ผู้ป่วย ER A', `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    const panel = erTriagePanel(page);
    await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first())).toBeEditable({ timeout: 120_000 });
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
    const saved = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
    await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en}`);
    await expectOk(await saved, `คัดกรอง ${visit.en}`);
    await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ').catch(() => undefined);
    return visit;
  });
}

// ------------------------------------------------------------------------------------------------
const main = (p: Page) => p.getByRole('main');
const physicianSelect = (p: Page) => main(p).locator('.ant-select[aria-label="แพทย์"]').first();
const coSelect = (p: Page) => main(p).locator('.ant-select[aria-label="แพทย์ผู้ร่วมรักษา"]').first();
const nurseSelect = (p: Page) => main(p).locator('.ant-select[aria-label="พยาบาล"]').first();
/** กล่องของช่อง (ป้ายชื่อ + select) — ให้กรอบแดงครอบทั้งช่อง */
const fieldOf = (select: Locator) => select.locator('xpath=ancestor::div[contains(@class,"_field_")][1]');
const dropdown = (p: Page) => p.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)').last();
const physicianValue = async (p: Page) => ((await physicianSelect(p).locator('.ant-select-content-value').first().innerText().catch(() => '')) || '').trim();
/** ชื่อแพทย์ในช่องผู้ร่วมรักษา (แท็ก) — อ่านจากข้อความของช่อง ไม่รวมตัวแทนค่าว่าง */
const coNames = async (p: Page) => (await coSelect(p).locator('.ant-select-content').innerText().catch(() => ''))
  .split('\n').map((s) => s.trim()).filter((s) => s && !/^เลือกแพทย์ผู้ร่วมรักษา$/.test(s) && s !== '×');
const sameName = (list: string[], re: RegExp) => list.some((s) => re.test(s));

async function openCo(p: Page) {
  await coSelect(p).scrollIntoViewIfNeeded();
  await coSelect(p).click();
  await expect(dropdown(p).locator('.ant-select-item-option').first(), 'ต้องมีรายชื่อแพทย์ให้เลือก').toBeVisible({ timeout: 30_000 });
}
async function closeCo(p: Page, keepMouse = false) {
  await p.keyboard.press('Escape');
  if (!keepMouse) await p.mouse.click(1000, 150).catch(() => undefined);
  await p.waitForTimeout(500);
}
/** รอตำแหน่ง + ขนาด element นิ่ง (2 ครั้งติดกันห่าง 400ms) ก่อนตีกรอบ */
async function settle(target: Locator) {
  let prev = await target.boundingBox();
  for (let i = 0; i < 20; i++) {
    await target.page().waitForTimeout(400);
    const now = await target.boundingBox();
    if (prev && now && Math.abs(prev.y - now.y) <= 1 && Math.abs(prev.x - now.x) <= 1 && Math.abs(prev.height - now.height) <= 1) return;
    prev = now;
  }
}
const toastOf = (p: Page) => p.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /เพิ่มแพทย์ผู้ร่วมรักษา/ }).first();
/** เลือกแพทย์ผู้ร่วมรักษา 1 คนจากรายการที่เปิดอยู่ — prefer = ชื่อที่อยากได้ · ไม่มี = ตัวเลือกแรกที่ไม่ใช่ exclude */
async function pickCo(p: Page, prefer: RegExp, exclude: RegExp[]): Promise<string> {
  const options = dropdown(p).locator('.ant-select-item-option');
  let texts = (await options.allInnerTexts()).map((t) => t.trim());
  let idx = texts.findIndex((t) => prefer.test(t) && !exclude.some((e) => e.test(t)));
  // สำรอง: เฉพาะแพทย์ทดสอบ (ชื่อมี Test / ทดสอบ) — ไม่เอาแพทย์จริงมาใส่ผู้ป่วย Mock
  if (idx < 0) idx = texts.findIndex((t) => /Test|ทดสอบ/.test(t) && !exclude.some((e) => e.test(t)));
  // รายการเป็นแบบเลื่อน (virtual list) อาจมีแพทย์ทดสอบนอกหน้าแรก → พิมพ์ค้น Physician / ทดสอบ
  for (const q of ['Physician', 'ทดสอบ']) {
    if (idx >= 0) break;
    await coSelect(p).locator('input').first().fill(q);
    await p.waitForTimeout(1_500);
    texts = (await options.allInnerTexts()).map((t) => t.trim());
    idx = texts.findIndex((t) => /Test|ทดสอบ/.test(t) && !exclude.some((e) => e.test(t)));
  }
  // SBH Prod ไม่มีแพทย์ทดสอบ: ผู้ใช้ตกลง 21 พ.ย. 2026 "ใช้ 2 ชื่อแรกในรายการ" → SBH4254_ANY=1
  if (idx < 0 && process.env.SBH4254_ANY) {
    await coSelect(p).locator('input').first().fill('');
    await p.waitForTimeout(1_500);
    texts = (await options.allInnerTexts()).map((t) => t.trim());
    idx = texts.findIndex((t) => !exclude.some((e) => e.test(t)));
  }
  expect(idx, `ต้องมีแพทย์ให้เลือก (รายการ: ${texts.join(' | ')})`).toBeGreaterThanOrEqual(0);
  const name = texts[idx];
  await options.nth(idx).click();
  return name;
}

test.describe('SBH-4254 เพิ่มแพทย์ผู้ร่วมรักษาใน Clinical Summary (Overview)', () => {
  test.setTimeout(30 * 60_000);
  let wins: Page[] = [];
  test.afterEach(async () => {
    for (const p of wins) {
      await hideCompareTable(p).catch(() => undefined);
      await finishVideo(p).catch(() => undefined);
      await p.context().close().catch(() => undefined);
    }
    wins = [];
  });

  test('ผู้ป่วย ER A (คัดกรอง ESI 3): TC-001–004', meta, async ({ page, browser }) => {
    const m = makeRunner(page);
    const visit = await preparePatient(page, m.note);
    console.log(`  ผู้ป่วย: HN ${visit.hn} · ${visit.vn} · ${visit.en}`);

    const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
    await cacheAppAssets(context);
    await context.addInitScript(recordNotices);
    const doc = await context.newPage();
    wins.push(doc);
    await doc.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await trackVideo(doc, 'Doctor');
    const R = makeRunner(doc);
    const only = process.env.SBH4254_ONLY?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
    const soft = (n: number, title: string, body: () => Promise<void>) =>
      only && !only.includes(tcId(n)) ? Promise.resolve(true) : R.soft(`${TC(n)} ${title}`, async () => { await body(); await holdForClip(doc, 1_500); });
    const reset = async () => { await hideCompareTable(doc).catch(() => undefined); await clearEvidenceMarks(doc).catch(() => undefined); };
    const compare = (n: number, rows: CompareRow[], side: 'left' | 'right' | 'bottom' = 'bottom') => showCompareTable(doc, `${ISSUE[n]} ${tcId(n)}`, ['Expected', 'หน้าจอ'], rows, { side });
    R.note('ผู้ป่วยที่ใช้', `ER A · HN ${visit.hn} · ${visit.vn} · ${visit.en} · คัดกรอง ESI 3 · เปิดหน้า Visit ด้วยบัญชี Doctor`);

    // ---------------- TC-001 แสดงช่อง ----------------
    await startClip(doc, tcId(1));
    await soft(1, 'แสดงช่องแพทย์ผู้ร่วมรักษาแยกจากช่องแพทย์ใน Clinical Summary', async () => {
      await gotoVisit(doc, visit);
      await expect(main(doc).getByText('Clinical Summary', { exact: true }).first()).toBeVisible({ timeout: 120_000 });
      await expect(coSelect(doc), 'ต้องมีช่องแพทย์ผู้ร่วมรักษา').toBeVisible({ timeout: 120_000 });
      await restartVideo(doc);
      await doc.waitForTimeout(2_000);
      await coSelect(doc).scrollIntoViewIfNeeded();
      const a = await physicianValue(doc);
      const before = await coNames(doc);
      const cls = (await coSelect(doc).getAttribute('class')) ?? '';
      const nurseCls = (await nurseSelect(doc).getAttribute('class').catch(() => '')) ?? '';
      const boxCo = (await fieldOf(coSelect(doc)).boundingBox())!;
      const boxA = (await fieldOf(physicianSelect(doc)).boundingBox())!;
      const separate = Math.abs(boxCo.x - boxA.x) > 20 || Math.abs(boxCo.y - boxA.y) > 20;
      await openCo(doc);
      const options = (await dropdown(doc).locator('.ant-select-item-option').allInnerTexts()).map((t) => t.trim());
      m.note('TC-001 ค่าที่อ่านได้', `แพทย์ = ${a} · แพทย์ผู้ร่วมรักษา (ก่อนเลือก) = ${before.join(', ') || 'ว่าง'} · ตัวเลือก ${options.length} รายการ: ${options.slice(0, 6).join(' | ')}`);
      const sameKind = /multiple/.test(cls) === /multiple/.test(nurseCls) && /ant-select-show-search/.test(cls) === /ant-select-show-search/.test(nurseCls);
      const rows: CompareRow[] = [
        { label: 'ช่อง แพทย์ผู้ร่วมรักษา แยกจากช่อง แพทย์', values: ['มี 2 ช่องแยกกัน', separate ? 'มี 2 ช่องแยกกัน' : 'ซ้อนกัน'], same: separate },
        { label: 'ลักษณะ dropdown เหมือนช่อง พยาบาล', values: ['เหมือน', sameKind ? `เหมือน (multiple ${/multiple/.test(cls)})` : `ต่าง (${cls.includes('multiple') ? 'multiple' : 'single'} / พยาบาล ${nurseCls.includes('multiple') ? 'multiple' : 'single'})`], same: sameKind },
        { label: 'ยังไม่มีชื่อแพทย์', values: ['ว่าง', before.length === 0 ? 'ว่าง' : before.join(', ')], same: before.length === 0 },
        { label: 'กดแล้วแสดงรายชื่อแพทย์ให้เลือก', values: ['มีรายชื่อ', options.length > 0 ? `มี ${options.length} ชื่อ` : 'ไม่มี'], same: options.length > 0 },
      ];
      await compare(1, rows, 'left');
      await markEvidence(expected(fieldOf(physicianSelect(doc)), `แพทย์ = ${a}`), clicked(fieldOf(coSelect(doc)), 'แพทย์ผู้ร่วมรักษา (กดแล้วเห็นรายชื่อ)'), expected(dropdown(doc), 'รายชื่อแพทย์ให้เลือก'));
      expect(bad(rows)).toEqual([]);
    });
    await closeCo(doc);
    await reset();

    // ---------------- TC-002 เพิ่ม 1 คน (แพทย์ C) · TC-003 เพิ่ม D ----------------
    // รันข้าม TC-001 (SBH4254_ONLY) → หน้ายังว่าง เปิดหน้า Visit ก่อนอ่านค่าแพทย์ A
    if (!(await coSelect(doc).isVisible().catch(() => false))) {
      await gotoVisit(doc, visit);
      await expect(coSelect(doc)).toBeVisible({ timeout: 120_000 });
      await expect.poll(() => physicianValue(doc), { timeout: 60_000 }).not.toBe('');
    }
    const A = await physicianValue(doc);
    const aRe = new RegExp(A.replace(/\s*\(.*\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    let cName = '';
    await startClip(doc, tcId(2));
    await soft(2, 'ตรวจสอบการเพิ่มแพทย์ผู้ร่วมรักษา 1 คน', async () => {
      await gotoVisit(doc, visit);
      await expect(coSelect(doc)).toBeVisible({ timeout: 120_000 });
      await restartVideo(doc);
      const posted = waitForApi(doc, 'POST', `/cortex-api/er/encounters/${visit.en}/care-team/assignments`, 60_000);
      const n0 = (await notices(doc)).length;
      await openCo(doc);
      await markEvidence(clicked(fieldOf(coSelect(doc)), 'เลือกแพทย์ C'));
      cName = await pickCo(doc, /Physician 17 Test/, [aRe]);
      const res = await posted;
      const notice = await waitNotice(doc, n0, /เพิ่มแพทย์ผู้ร่วมรักษา/, 20_000);
      const toast = toastOf(doc);
      await toast.hover({ timeout: 3_000 }).catch(() => undefined); // เมาส์ค้างบน toast ให้ antd หยุดนับเวลา จนถ่ายภาพเสร็จ
      await closeCo(doc, true);
      await expect.poll(async () => (await coNames(doc)).length, { timeout: 15_000 }).toBeGreaterThan(0);
      const names = await coNames(doc);
      const a2 = await physicianValue(doc);
      m.note('TC-002 ค่าที่อ่านได้', `เลือก "${cName}" → POST ${res.status()} · แจ้งเตือน "${notice}" · ช่องผู้ร่วมรักษา = ${names.join(', ')} · ช่องแพทย์ = ${a2}`);
      const cRe = new RegExp(cName.replace(/\s*\(.*\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const rows: CompareRow[] = [
        { label: 'บันทึกสำเร็จ (แจ้งเตือน + API)', values: ['สำเร็จ', res.ok() && notice ? `สำเร็จ (${res.status()} · ${notice})` : `ไม่สำเร็จ (${res.status()} · ${notice || 'ไม่มีแจ้งเตือน'})`], same: res.ok() && !!notice },
        { label: 'ช่อง แพทย์ผู้ร่วมรักษา แสดงแพทย์ C', values: [cName, names.join(', ') || 'ว่าง'], same: sameName(names, cRe) && names.length === 1 },
        { label: 'ช่อง แพทย์ ยังเป็นแพทย์ A', values: [A, a2], same: a2 === A },
      ];
      await compare(2, rows, 'left');
      await markEvidence(expected(fieldOf(coSelect(doc)), `แพทย์ผู้ร่วมรักษา = ${cName.replace(/\s*\(.*\)$/, '')}`), expected(fieldOf(physicianSelect(doc)), `แพทย์ = ${A}`), ...(await toast.isVisible() ? [alerted(toast)] : []));
      expect(bad(rows)).toEqual([]);
    });
    await reset();

    let dName = '';
    await startClip(doc, tcId(3));
    await soft(3, 'ตรวจสอบการเพิ่มแพทย์ผู้ร่วมรักษามากกว่า 1 คน', async () => {
      await doc.waitForTimeout(500);
      const posted = waitForApi(doc, 'POST', `/cortex-api/er/encounters/${visit.en}/care-team/assignments`, 60_000);
      const n0 = (await notices(doc)).length;
      await openCo(doc);
      await markEvidence(clicked(fieldOf(coSelect(doc)), 'เลือกแพทย์ D เพิ่ม (ไม่เอาแพทย์ C ออก)'));
      const cRe0 = new RegExp((cName || 'ไม่มี').replace(/\s*\(.*\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      dName = await pickCo(doc, /Physician 16 Test/, [aRe, cRe0]);
      const res = await posted;
      const notice = await waitNotice(doc, n0, /เพิ่มแพทย์ผู้ร่วมรักษา/, 20_000);
      const toast = toastOf(doc);
      await toast.hover({ timeout: 3_000 }).catch(() => undefined); // เมาส์ค้างบน toast ให้ antd หยุดนับเวลา จนถ่ายภาพเสร็จ
      await closeCo(doc, true);
      await expect.poll(async () => (await coNames(doc)).length, { timeout: 15_000 }).toBeGreaterThan(1);
      const names = await coNames(doc);
      const a2 = await physicianValue(doc);
      m.note('TC-003 ค่าที่อ่านได้', `เพิ่ม "${dName}" → POST ${res.status()} · แจ้งเตือน "${notice}" · ช่องผู้ร่วมรักษา = ${names.join(', ')} · ช่องแพทย์ = ${a2}`);
      const cRe = new RegExp(cName.replace(/\s*\(.*\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const dRe = new RegExp(dName.replace(/\s*\(.*\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const rows: CompareRow[] = [
        { label: 'บันทึกสำเร็จ (แจ้งเตือน + API)', values: ['สำเร็จ', res.ok() && notice ? `สำเร็จ (${res.status()} · ${notice})` : `ไม่สำเร็จ (${res.status()} · ${notice || 'ไม่มีแจ้งเตือน'})`], same: res.ok() && !!notice },
        { label: 'ผู้ร่วมรักษาแสดงแพทย์ C และ D ครบ', values: [`${cName} · ${dName}`, names.join(' · ') || 'ว่าง'], same: sameName(names, cRe) && sameName(names, dRe) && names.length === 2 },
        { label: 'ช่อง แพทย์ ยังเป็นแพทย์ A', values: [A, a2], same: a2 === A },
      ];
      await compare(3, rows, 'left');
      await clearEvidenceMarks(doc);
      await settle(coSelect(doc));
      await markEvidence(expected(fieldOf(coSelect(doc)), 'ผู้ร่วมรักษา = C และ D'), expected(fieldOf(physicianSelect(doc)), `แพทย์ = ${A}`), ...(await toast.isVisible() ? [alerted(toast)] : []));
      expect(bad(rows)).toEqual([]);
    });
    await reset();

    // ---------------- TC-004 โหลดหน้าใหม่ ----------------
    await startClip(doc, tcId(4));
    await soft(4, 'ตรวจสอบแพทย์ผู้ร่วมรักษาทุกคนยังคงแสดงหลังโหลดหน้าใหม่', async () => {
      await doc.reload({ waitUntil: 'domcontentloaded' });
      await expect(main(doc).getByText('Clinical Summary', { exact: true }).first()).toBeVisible({ timeout: 120_000 });
      await expect(coSelect(doc)).toBeVisible({ timeout: 120_000 });
      await restartVideo(doc);
      await expect.poll(async () => (await coNames(doc)).length, { timeout: 60_000, message: 'ช่องผู้ร่วมรักษาต้องโหลดค่าที่บันทึกไว้' }).toBeGreaterThan(0);
      await doc.waitForTimeout(2_000);
      await coSelect(doc).scrollIntoViewIfNeeded();
      const names = await coNames(doc);
      const a2 = await physicianValue(doc);
      m.note('TC-004 ค่าที่อ่านได้', `หลังโหลดหน้าใหม่: ผู้ร่วมรักษา = ${names.join(', ')} · ช่องแพทย์ = ${a2}`);
      const cRe = new RegExp((cName || 'ไม่มี').replace(/\s*\(.*\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const dRe = new RegExp((dName || 'ไม่มี').replace(/\s*\(.*\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const rows: CompareRow[] = [
        { label: 'ผู้ร่วมรักษาแสดงแพทย์ C และ D ครบ', values: [`${cName} · ${dName}`, names.join(' · ') || 'ว่าง'], same: sameName(names, cRe) && sameName(names, dRe) && names.length === 2 },
        { label: 'ช่อง แพทย์ ยังเป็นแพทย์ A', values: [A, a2], same: a2 === A },
      ];
      await compare(4, rows, 'left');
      await clearEvidenceMarks(doc);
      await coSelect(doc).scrollIntoViewIfNeeded();
      await settle(coSelect(doc));
      await markEvidence(expected(fieldOf(coSelect(doc)), 'ผู้ร่วมรักษา = C และ D (หลังโหลดหน้า)'), expected(fieldOf(physicianSelect(doc)), `แพทย์ = ${A}`));
      expect(bad(rows)).toEqual([]);
    });
    await reset();
    R.finish();
  });

  // SBH Prod: ผู้ใช้ตกลงสร้างผู้ป่วยแล้วปิด Visit → หลังเก็บหลักฐาน: SBH4254_VISIT=HN,VN,EN --grep "@SBH-4254-CLOSE"
  test('ปิด Visit ของผู้ป่วยใน SBH4254_VISIT ที่การเงิน', { tag: ['@SBH-4254-CLOSE'] }, async ({ page }) => {
    const [hn, vn, en] = (process.env.SBH4254_VISIT ?? '').split(',');
    test.skip(!hn || !vn, 'ต้องใส่ SBH4254_VISIT=<HN>,<VN>,<EN>');
    const closed = await closeVisitAtCashier(page, hn, vn);
    console.log(`    ปิด Visit HN ${hn} · ${vn} · ${en ?? '-'}: ${closed.result}`);
  });
});
