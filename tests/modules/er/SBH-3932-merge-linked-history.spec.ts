import { type Browser, type Locator, type Page } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import {
  fetchLinks,
  fetchLockStatus,
  fillLinkDialog,
  gotoPatientInfo,
  LINK_TEXT,
  linkDialog,
  openLinkDialog,
  openManageLinks,
  receptionFrameOf,
  submitLink,
  submitUnlink,
  undoLink,
} from '../../../helpers/functions/patient-link';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { openOpdVisit, SYSTEM } from '../../../mock-data/uat-er';
import { addMedicineToCart, careMenu } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3932 [ER][Merge] แสดงประวัติของ HN รองใน HN หลัก — EXE SBH-4131 · TC-SBH-3932-001…046 (SBH-4135…4180 · TC-nnn = SBH-(4134+nnn)) · Dev-X
// ข้อมูลเตรียมโดย tests/modules/er/SBH-3932-prep.spec.ts → .cache/3932/state-dev-x.json (HN / VN / EN ของ P1…P5 · S1…S11 + ค่าที่บันทึกใน S1 `data`)
// หน้าต่างหลัก = Super_User ("user เวชระเบียน" มี patient:merge) · หน้าต่าง Doctor ("user แพทย์ ER" ไม่มี patient:merge) ทำขั้นของ EMR
// รัน: npx playwright test --headed --grep @SBH-3932-<กลุ่ม>  (A = TC-001 · B = 002–026 + 029 + 040 · C = 030 / 041 / 031 / 032 · D = 028 + 027 · U = 033–039 · E = 042–046)
// รันเฉพาะ TC: SBH3932_ONLY="TC-011,TC-012"

const STATE_FILE = path.join(__dirname, '../../../.cache/3932', `state-${SYSTEM}.json`);
type Person = { label: string; name: string; hn: string; vn?: string; en?: string; cid?: string; steps: string[]; data?: Record<string, string[]> };
/** SBH3932_S1_VISIT=<key> = ใช้ Visit อื่นของ HN รอง S1 / S4 (เช่น B2 B3) — อ่านอย่างเดียว ใช้ได้เฉพาะ SBH3932_ONLY ใน VISIT_OK (ไม่มีกลุ่ม D ที่เขียน state กลับ) */
const VISIT_OK = ['BASE', 'TC-005', 'TC-009', 'TC-010', 'TC-045'];
const readState = (): Record<string, Person> => {
  const st: Record<string, Person> = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {};
  const key = process.env.SBH3932_S1_VISIT;
  if (!key) return st;
  const only = (process.env.SBH3932_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!only.length || only.some((tc) => !VISIT_OK.includes(tc))) throw new Error(`SBH3932_S1_VISIT ใช้ได้เฉพาะ SBH3932_ONLY = ${VISIT_OK.join(' / ')}`);
  const v = st[key];
  if (!v?.en || !v.vn || v.hn !== st.S1?.hn || !v.data?.vitals?.length) throw new Error(`state ${key} ต้องเป็น Visit ของ S1 และมีค่า vitals`);
  if (only.some((tc) => tc !== 'TC-010') && !(v.steps.includes('note') && v.data.diagnosis?.length && v.data.notes?.length)) throw new Error(`state ${key} ต้องบันทึก ER Physician Note แล้ว (diagnosis + notes)`);
  if (only.includes('TC-045') && st.S4?.hn !== v.hn) throw new Error(`S4 ต้องเป็น HN เดียวกับ ${key}`);
  const use = (p: Person): Person => ({ ...p, vn: v.vn, en: v.en, data: { ...p.data, ...v.data } });
  return { ...st, S1: use(st.S1), ...(st.S4?.hn === v.hn ? { S4: use(st.S4) } : {}) };
};
const ONLY = (process.env.SBH3932_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const run = (tc: string) => !ONLY.length || ONLY.includes(tc);
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
/** U/D ใน state "K30 - Functional dyspepsia (FUNCTIONAL DYSPEPSIA)" → ชื่อที่หน้าประวัติทางการแพทย์แสดง "Functional dyspepsia" */
const udName = (u: string) => (u.split(' - ').slice(1).join(' - ') || u).replace(/\s+\([A-Z][^a-z]*\)$/, '').trim();
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const issue = (tc: number) => `SBH-${4134 + tc}`;
const tags = (tcs: number[]) => ['@SBH-3932', ...tcs.map((n) => `@${issue(n)}`)];

async function openRole(browser: Browser, role: 'Doctor' | 'Super_User'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(() => {
    // จดข้อความแจ้งเตือนที่หายเร็ว (antd + toast อื่น) ลง window.__notes
    const w = window as unknown as { __notes: string[] };
    w.__notes = [];
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('.ant-notification-notice:not([data-n]), .ant-message-notice:not([data-n]), [role="status"]:not([data-n]), [role="alert"]:not([data-n]), [data-sonner-toast]:not([data-n])')) {
        el.setAttribute('data-n', '1');
        const t = (el.textContent ?? '').trim();
        if (t) w.__notes.push(t);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  const page = await context.newPage();
  await trackVideo(page, role);
  return page;
}
const notes = (page: Page) => page.evaluate(() => (window as unknown as { __notes?: string[] }).__notes ?? []).catch(() => [] as string[]);

/** หน้า EMR ของผู้ป่วย (ไม่มี Visit = ไม่มีพารามิเตอร์) */
async function gotoEmr(page: Page, hn: string, visit?: { vn?: string; en?: string }) {
  const q = visit?.en ? `?en=${visit.en}&vn=${visit.vn}` : '';
  await expect(async () => {
    await page.goto(`/cortex/next/patients/${hn}${q}`);
    await expect(page.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
  }, `เปิดหน้าผู้ป่วย HN ${hn}`).toPass({ timeout: 200_000 });
  await page.waitForTimeout(3_000);
}

const leftNav = (page: Page) => page.locator('nav[aria-label="ข้อมูลและเวชระเบียนผู้ป่วย"]');
/** เมนูซ้ายตามชื่อ — บางเมนู accessible name มีชื่อไอคอนนำหน้า (เช่น "medicine-box Drug profile") จึงเทียบที่ข้อความของเมนู */
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// แบบเดียวกับเทสสำรวจที่เปิดได้ครบ 14 เมนู: role name ไม่ตรงตัว (ชื่อไอคอนนำหน้า) · ไม่ใช้ force
const navItem = (page: Page, name: string) => leftNav(page).getByRole('menuitem', { name: new RegExp(`${escapeRe(name)}$`) }).first();
const bannerAllergy = (page: Page) => page.getByText('แพ้ยา:', { exact: true }).first().locator('xpath=..');

/** key ของหน้า (?views=) ตามเมนูซ้าย — จากไฟล์แอป dev-x index-_MmgBqEp.js 16 พ.ย. */
const VIEW_KEY: Record<string, string> = {
  'ประวัติการแพ้': 'allergyList', 'รายการคัดกรอง': 'screeningHistory', 'ประวัติการรักษา': 'medicalRecordHistory', 'ประวัติการนัดหมาย': 'appointmentHistory',
  'ประวัติทางการแพทย์': 'patientHistory', 'Drug profile': 'drugProfile', 'ประวัติใบยา': 'prescriptionHistory', 'ประวัติ Reconcile Med': 'medicationComparison',
  'ประวัติวัคซีน': 'vaccineHistory', 'Lab result': 'labResult', 'ประวัติ Patho': 'labPathologyResult', 'รายการคำสั่ง pathology': 'pathologyOrderHistory',
  'ประวัติคำสั่งธาลัสซีเมีย': 'thalassemiaOrderHistory', 'รายการเก็บ Specimen': 'labSpecimenCollection', 'ข้อควรระวัง': 'flag',
};
/** เมนูซ้ายของหน้า EMR → รอเนื้อหาโหลด · ย้ายเมาส์ออกให้แถบเมนูหุบ */
async function openLeftMenu(page: Page, name: string) {
  await clearEvidenceMarks(page);
  // dev-x 16 พ.ย.: กดเมนูตอนหน้ายังโหลดไม่ครบแล้วไม่เปิดแท็บ (จอว่าง) → กดซ้ำจนแท็บชื่อเมนูขึ้น
  // ชื่อแท็บไม่ตรงชื่อเมนูทุกเมนู (วัคซีน / Patho) → รอให้มีแท็บเพิ่มขึ้น
  const tabs = page.locator('[data-testid="patient-dockview-tab"]');
  const named = tabs.filter({ hasText: name });
  if (await named.count()) await named.first().click().catch(() => undefined);
  else {
    const before = await tabs.count();
    const opened = await expect(async () => {
      if ((await tabs.count()) <= before) await navItem(page, name).click({ timeout: 8_000 });
      await expect.poll(() => tabs.count(), { timeout: 8_000 }).toBeGreaterThan(before);
    }, `เปิดเมนูซ้าย ${name}`).toPass({ timeout: 30_000 }).then(() => true, () => false);
    // ทางสำรอง: เมนูที่ accessible name ว่าง (วัคซีน / Drug profile ฯลฯ) กดแล้วไม่เปิดแท็บ → เปิดหน้าเดียวกันด้วย ?views=<key> ของแอป
    if (!opened && VIEW_KEY[name]) {
      const url = new URL(page.url());
      url.searchParams.set('views', VIEW_KEY[name]);
      console.log(`    เมนู ${name}: กดแล้วไม่เปิดแท็บ → เปิดด้วย ?views=${VIEW_KEY[name]}`);
      test.info().annotations.push({ type: 'เปิดเมนูด้วย URL', description: `${name} → ?views=${VIEW_KEY[name]} (กดเมนูซ้ายแล้วไม่เปิดแท็บ)` });
      await page.goto(url.pathname + url.search);
      await expect(tabs.first(), `เปิดหน้า ?views=${VIEW_KEY[name]}`).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(8_000);
    } else if (!opened) throw new Error(`เปิดเมนูซ้าย ${name} ไม่ได้`);
  }
  // แถบเมนูซ้ายกางค้างตามโฟกัส / เมาส์ บังคอลัมน์แรกของตาราง → เอาโฟกัสออกแล้วย้ายเมาส์ไปกลางจอ
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(1100, 700);
  await page.waitForTimeout(800);
  await page.mouse.move(1150, 720);
  await page.waitForTimeout(1_000);
  await page.getByRole('main').getByText(/กำลังโหลด|Loading/).first().waitFor({ state: 'hidden', timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(6_000);
}

/** แถว Encounter ฝั่งซ้ายของหน้าประวัติการรักษา (ข้อความ EN ตรงตัว) */
const encounterRow = (page: Page, en: string) => page.getByRole('main').getByText(en, { exact: true }).first();

async function historyEns(page: Page): Promise<string[]> {
  const text = await page.getByRole('main').innerText();
  // Dev-X = E + 11 หลัก · SBH Prod = E + 10 หลัก (30 พ.ย. 2026)
  return [...new Set(text.match(/\bE\d{10,11}\b/g) ?? [])];
}

/** ติ๊ก OPD / IPD / ER ให้ครบ (ตัวกรองหน้าประวัติการรักษา) */
async function tickAllCareSettings(page: Page): Promise<Locator[]> {
  const boxes: Locator[] = [];
  for (const name of ['OPD', 'IPD', 'ER']) {
    const box = page.getByRole('main').getByRole('checkbox', { name, exact: true }).first();
    if (await box.count()) {
      if (!(await box.isChecked())) await box.check();
      boxes.push(box);
    }
  }
  return boxes;
}

/** banner ผู้ป่วย (แถบหัว HN / แพ้ยา / U/D / Flag) — ชื่อยาที่แพ้ / High Alert / U/D ซ้ำกับเนื้อหาเมนู ต้องไม่นับ */
const BANNER_BOTTOM = 118;
/** ข้อความของรายการที่ต้องเจอ (token) ในเนื้อหาใต้ banner — คืน token ที่เจอ */
async function findTokens(page: Page, tokens: string[]): Promise<string[]> {
  // ตารางบางเมนูโหลดช้ากว่า 6 วิ → อ่านซ้ำได้นานสุด 15 วิ (เจอครบแล้วหยุด)
  let found: string[] = [];
  const end = Date.now() + 15_000;
  do {
    found = [];
    for (const t of tokens) if (await tokenLocAsync(page, t)) found.push(t);
    if (found.length === tokens.length) break;
    await page.waitForTimeout(1_500);
  } while (Date.now() < end);
  return found;
}
/** element ที่มี token และอยู่ใต้ banner (y > BANNER_BOTTOM) · ไม่เจอ = undefined */
async function tokenLocAsync(page: Page, token: string): Promise<Locator | undefined> {
  const all = page.getByRole('main').getByText(token, { exact: false }).filter({ visible: true });
  const n = Math.min(await all.count(), 30);
  for (let i = 0; i < n; i++) {
    const box = await all.nth(i).boundingBox().catch(() => null);
    if (box && box.y > BANNER_BOTTOM) return all.nth(i);
  }
  return undefined;
}
/** เก็บข้อความทั้งแท็บ ER Summary ลงไฟล์ (ตัดเลข 13 หลัก) — ใช้เทียบ HN ตัวเอง / HN หลัก / หลังยกเลิก · เฉพาะตอนใช้ SBH3932_S1_VISIT */
async function dumpSummary(page: Page, name: string) {
  if (!process.env.SBH3932_S1_VISIT) return;
  const text = (await page.getByRole('main').innerText()).replace(/\d{13}/g, '(เลข)');
  writeFileSync(test.info().outputPath(`summary-${name}.txt`), text);
}
/** กรอบทั้งแถว Diagnosis / ทั้งส่วน PE — กรอบเฉพาะข้อความทับตัวอักษรข้างๆ (Prod 1 ธ.ค. 2026) · ไม่เจอ = คืนตัวข้อความเดิม */
async function roomyBox(text: Locator, xpath: string): Promise<Locator> {
  const box = text.locator(`xpath=${xpath}`);
  return (await box.count()) ? box.first() : text;
}
const tokenLoc = (page: Page, token: string) => page.getByRole('main').getByText(token, { exact: false }).filter({ visible: true }).last();

test.describe(`SBH-3932 เชื่อมโยง HN รอง → HN หลัก แสดงประวัติรวม (${SYSTEM})`, () => {
  // SBH Prod (30 พ.ย. 2026 · ผู้ใช้สั่งใช้ผู้ป่วยใหม่ทั้งหมด): ใช้ state ของ SBH-3932-prod-prep.spec.ts และต้องระบุ SBH3932_ONLY ทุกครั้ง · คู่ที่เชื่อมโยงได้ถูกจำกัดใน patient-link.ts
  test.skip(!['dev-x', 'sbh-prod'].includes(SYSTEM), 'ชุดนี้รันบน Dev-X / SBH Prod (เฉพาะผู้ป่วยใหม่ของเทส)');
  test.skip(SYSTEM === 'sbh-prod' && !ONLY.length, 'SBH Prod ต้องระบุ SBH3932_ONLY');
  test.describe.configure({ timeout: 3_600_000 });

  // ───────────── A: TC-001 เชื่อมโยง S1 → P1 ─────────────
  test('A · TC-001 เชื่อมโยง HN รอง S1 เข้ากับ HN หลัก P1 (user เวชระเบียน)', { tag: [...tags([1]), '@SBH-3932-A'], annotation: [linear('SBH-3932'), linear(issue(1))] }, async ({ page }) => {
    const st = readState();
    const { P1, S1 } = st;
    expect(P1 && S1, 'ต้องเตรียมชุด M1 ก่อน (SBH-3932-prep @SBH-3932-PREP-M1)').toBeTruthy();
    const auth = trackAuthorization(page);
    const r = makeRunner(page);
    r.note('ผู้ป่วย', `P1 ${P1.name} HN ${P1.hn} · S1 ${S1.name} HN ${S1.hn} (${S1.vn} / ${S1.en})`);
    await gotoPatientInfo(page, S1.hn);
    const fr = receptionFrameOf(page);
    await startClip(page, 'TC-001');
    await r.soft('TC-001 (SBH-4135) ขั้น 1-3 เวชระเบียน HN รอง S1 → ⋮ เชื่อมโยงผู้ป่วย → ระบุ HN หลัก P1 → เลือก รอง (Secondary) → ข้อความยืนยัน', async () => {
      await openLinkDialog(page);
      await fillLinkDialog(page, { otherHn: P1.hn, currentRole: 'secondary', reason: 'AUTO-3932 ยืนยันตัวตนผู้ป่วย ER ได้' });
      const dlg = linkDialog(page);
      const summary = dlg.getByText(LINK_TEXT.summary(P1.hn, S1.hn), { exact: false }).first();
      await expect(summary, 'ข้อความ HN P1 คงเป็นหลัก · HN S1 จะถูกล็อก').toBeVisible();
      await markEvidence(filled(dlg.getByTestId('link-patient-search')), clicked(dlg.getByTestId('role-secondary')), expected(summary, 'HN หลัก / HN รอง ถูกต้อง'), filled(dlg.getByTestId('merge-reason')), clicked(dlg.getByTestId('confirm-button')));
      await snapEvidence(page, 'ก่อนกด — เชื่อมโยง S1 → P1');
    });
    await r.soft('TC-001 (SBH-4135) ขั้น 4-5 กด เชื่อมโยง → หน้า HN รอง S1 ถูกล็อก + ปุ่ม แก้ไข / Visit ใหม่ กดไม่ได้', async () => {
      const res = await submitLink(page);
      const body = await res.text();
      r.note('POST /patient/merge', `${res.status()} ${body.slice(0, 200)}`);
      expect(res.ok(), `เชื่อมโยงต้องสำเร็จ (ได้ ${res.status()})`).toBeTruthy();
      const banner = fr.getByTestId('link-banner-secondary');
      await expect(banner).toContainText(LINK_TEXT.secondaryLocked(P1.hn), { timeout: 60_000 });
      const edit = fr.getByTestId('edit-button');
      const newVisit = fr.getByRole('button', { name: /Visit ใหม่/ }).first();
      await expect(edit).toBeDisabled();
      await expect(newVisit).toBeDisabled();
      const lock = await fetchLockStatus(page, auth(), S1.hn);
      r.note('lock-status S1', JSON.stringify(lock));
      await markEvidence(expected(banner, `ถูกล็อก · ผู้ป่วยหลัก HN ${P1.hn}`), expected(edit, 'กดไม่ได้'), expected(newVisit, 'กดไม่ได้'));
    });
    await startClip(page, 'after');
    r.finish();
  });

  // ───────────── BASE: Encounter ของ S1 เปิดจาก HN ตัวเองก่อนเชื่อมโยง (อ่านอย่างเดียว · ไม่ใช่ TC) — ใช้เทียบ TC-005 / 009 / 045 ─────────────
  test('BASE · Encounter ของ S1 เปิดจาก HN ตัวเองก่อนเชื่อมโยง (user แพทย์ ER)', { tag: ['@SBH-3932-BASE'] }, async ({ page, browser }) => {
    test.skip(!process.env.SBH3932_S1_VISIT || !ONLY.includes('BASE'), 'ใช้กับ SBH3932_S1_VISIT + SBH3932_ONLY=BASE เท่านั้น');
    const { S1 } = readState();
    const auth = trackAuthorization(page);
    await gotoEmr(page, S1.hn);
    expect((await fetchLinks(page, auth(), S1.hn)).role, 'ต้องยังไม่เชื่อมโยง').toBe('NONE');
    const doc = await openRole(browser, 'Doctor');
    await gotoEmr(doc, S1.hn);
    await openLeftMenu(doc, 'ประวัติการรักษา');
    await tickAllCareSettings(doc);
    await encounterRow(doc, S1.en!).click();
    await doc.waitForTimeout(8_000);
    const tokens = [...(S1.data?.diagnosis ?? []), ...(S1.data?.notes ?? [])];
    const found = await findTokens(doc, tokens);
    const text = (await doc.getByRole('main').innerText()).replace(/\d{13}/g, '(เลข)');
    for (const t of tokens) console.log(`    ${found.includes(t) ? 'แสดง   ' : 'ไม่แสดง'} ${t}`);
    console.log(text.slice(text.indexOf(S1.en!)).slice(0, 3_500));
    await dumpSummary(doc, 'own');
    await doc.screenshot({ path: test.info().outputPath('base-1.png') });
    for (const [i, t] of found.entries()) {
      await tokenLoc(doc, t).scrollIntoViewIfNeeded().catch(() => undefined);
      await doc.waitForTimeout(1_000);
      await doc.screenshot({ path: test.info().outputPath(`base-${i + 2}.png`) });
    }
    await doc.context().close();
    expect(found, 'ค่าที่บันทึกต้องแสดงครบเมื่อเปิดจาก HN ตัวเอง').toEqual(tokens);
  });

  // ───────────── B: EMR ของ HN หลัก P1 (Doctor) ─────────────
  test('B · TC-002–026 · 029 · 040 HN หลัก P1 แสดงประวัติของ HN รอง S1 (user แพทย์ ER)', { tag: [...tags([...Array.from({ length: 25 }, (_, i) => i + 2), 29, 40]), '@SBH-3932-B'], annotation: [linear('SBH-3932')] }, async ({ browser, page }) => {
    const st = readState();
    const { P1, S1 } = st;
    expect(P1 && S1, 'ต้องเตรียมชุด M1 ก่อน').toBeTruthy();
    const auth = trackAuthorization(page);
    await gotoEmr(page, readState().P1.hn); // หน้าแอปยิง cortex-api → trackAuthorization ได้ token
    const doc = await openRole(browser, 'Doctor');
    const r = makeRunner(doc);
    const data = S1.data ?? {};
    r.note('ผู้ป่วย', `P1 HN ${P1.hn} (${P1.en}) · S1 HN ${S1.hn} (${S1.en}) · links P1 = ${JSON.stringify(await fetchLinks(page, auth(), P1.hn))}`);

    // ── ประวัติการรักษา: TC-002 / 003 / 004 ──
    const s1Row = () => encounterRow(doc, S1.en!);
    const p1Row = () => encounterRow(doc, P1.en!);
    const histApi = async (hn: string) => {
      const res = await page.request.get(`/cortex-api/medication-record-history-index?hn=${hn}&page=1&perPage=50&visitClassCode=OPD&visitClassCode=IPD&careSettingCode=OPD&careSettingCode=IPD&careSettingCode=ER`, { headers: { authorization: auth() } });
      return ((await res.json()) as { data: { en: string; createdAt: string; sourceHn?: string }[] }).data;
    };
    const openHistory = async () => {
      await gotoEmr(doc, P1.hn);
      await openLeftMenu(doc, 'ประวัติการรักษา');
      return tickAllCareSettings(doc);
    };
    if (run('TC-002') || run('TC-003') || run('TC-004')) {
      await gotoEmr(doc, P1.hn);
      await startClip(doc, 'TC-002');
      await r.soft('TC-002 (SBH-4136) ขั้น 1-3 HN หลัก P1 → ประวัติการรักษา (OPD / IPD / ER) → รายการ Encounter มี Visit ของ P1 + Visit ER ของ S1', async () => {
        const boxes = await openHistory();
        const ens = await historyEns(doc);
        const api = await histApi(P1.hn);
        const rows: CompareRow[] = [
          { label: `Visit ของ P1 (${P1.en})`, values: ['มี', ens.includes(P1.en!) ? 'มี' : 'ไม่มี', api.some((d) => d.en === P1.en) ? 'มี' : 'ไม่มี'], same: ens.includes(P1.en!) },
          { label: `Visit ER ของ S1 (${S1.en})`, values: ['มี', ens.includes(S1.en!) ? 'มี' : 'ไม่มี', api.some((d) => d.en === S1.en) ? 'มี' : 'ไม่มี'], same: ens.includes(S1.en!) },
        ];
        await showCompareTable(doc, `ประวัติการรักษาของ HN หลัก ${P1.hn}`, ['Expected', 'หน้าจอ', 'API'], rows, { side: 'right', width: '640px' });
        const marks = [...boxes.map((b) => clicked(b)), expected(p1Row(), `Visit ของ P1`)];
        if (ens.includes(S1.en!)) marks.push(expected(s1Row(), `Visit ER ของ S1`));
        else marks.push(expected(doc.getByRole('main').getByText(P1.en!, { exact: true }).first(), `ต้องมี Visit ของ S1 ${S1.en} · จริง: มีแค่ ${ens.join(', ') || '-'}`));
        await markEvidence(...marks);
        expect(ens, `รายการต้องมี ${S1.en} ของ HN รอง`).toContain(S1.en);
      });
      await hideCompareTable(doc);
      await startClip(doc, 'TC-003');
      await r.soft('TC-003 (SBH-4137) ขั้น 1-3 ลำดับรายการ Encounter ใหม่ → เก่า (Visit ของ S1 ใหม่กว่า อยู่บน Visit ของ P1)', async () => {
        await openHistory();
        const ens = await historyEns(doc);
        const api = [...(await histApi(P1.hn)), ...(await histApi(S1.hn))];
        const date = (en: string) => api.find((d) => d.en === en)?.createdAt ?? '-';
        // Retest 16 พ.ย.: นับทุกรายการบนจอ (รวม Visit OPD ใหม่ของ P1 จาก TC-028) — เทียบว่าเวลาเปิด Visit เรียงใหม่ → เก่า ทีละแถว
        const owner = (en: string) => (en === S1.en ? `S1 (จาก HN ${S1.hn})` : 'P1');
        const bkk = (iso: string) => (iso === '-' ? '-' : new Date(iso).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' }));
        await showCompareTable(doc, 'ลำดับรายการ (บนลงล่าง) — ต้องใหม่ → เก่า', ['ลำดับบนจอ', 'เวลาเปิด Visit'], ens.map((en, i) => ({
          label: `${owner(en)} ${en}`,
          values: [String(i + 1), bkk(date(en))],
          same: i === 0 || date(ens[i - 1]) >= date(en),
        })), { side: 'right', width: '640px' });
        await markEvidence(...(ens.includes(S1.en!) ? [expected(s1Row(), 'S1 ใหม่กว่า อยู่บน'), expected(p1Row(), 'P1 เก่ากว่า อยู่ล่าง')] : [expected(p1Row(), `ต้องมี S1 อยู่บน P1 · จริง: ไม่มี S1`)]));
        expect(ens.includes(S1.en!), `ต้องมี ${S1.en} ในรายการก่อนตรวจลำดับ`).toBeTruthy();
        expect(ens.indexOf(S1.en!), 'Visit ของ S1 (ใหม่กว่า) ต้องอยู่บน Visit ของ P1').toBeLessThan(ens.indexOf(P1.en!));
      });
      await hideCompareTable(doc);
      await startClip(doc, 'TC-004');
      await r.soft('TC-004 (SBH-4138) ขั้น 1-3 รายการของ HN รองมีป้าย HN ต้นทาง (จาก HN S1) · รายการของ P1 ไม่มีป้าย', async () => {
        await openHistory();
        const has = await s1Row().isVisible().catch(() => false);
        // Retest 26 พ.ย.: banner มีชิป "จาก HN <S1>" ของ Flag ด้วย (หลังแก้ TC-026) → หาป้ายใต้ banner ในรายการ Visit เท่านั้น
        const badge = (await tokenLocAsync(doc, `จาก HN ${S1.hn}`)) ?? doc.getByRole('main').getByText(new RegExp(`HN\\s*${S1.hn}`)).filter({ visible: true }).last();
        if (!has) {
          await markEvidence(expected(p1Row(), `ต้องมีรายการของ S1 พร้อมป้าย "จาก HN ${S1.hn}" · จริง: ไม่มีรายการของ S1`));
          throw new Error(`ไม่มีรายการ Encounter ของ S1 (${S1.en}) ให้ตรวจป้าย`);
        }
        await expect(badge, `ต้องมีป้าย HN ต้นทาง ${S1.hn}`).toBeVisible();
        await markEvidence(expected(badge, `ป้าย HN ต้นทาง ${S1.hn}`), expected(p1Row(), 'ของ P1 ไม่มีป้าย'));
      });
    }

    // ── รายละเอียด Encounter ของ S1 ที่เปิดจาก P1: TC-005–010 · 040 ──
    const detail: [number, string, string, string[]][] = [
      [5, 'SBH-4139', 'Diagnosis', data.diagnosis ?? ['K30']],
      [6, 'SBH-4140', 'Order ยา', data.medication ?? []],
      [7, 'SBH-4141', 'Lab', data.lab ?? []],
      [8, 'SBH-4142', 'Imaging', data.imaging ?? []],
      // TC-009 แก้ Expected 25 พ.ย. 2569 ตามคำตอบ BA: เหลือ ER Physician Note อย่างเดียว (Nurse Note แยกไป SBH-4408) → ไม่ตรวจข้อความของ Nurse Note ("I: …")
      [9, 'SBH-4143', 'ER Physician Note', (data.notes ?? []).filter((t) => !/\bI:/.test(t))],
      [10, 'SBH-4144', 'Vital signs', data.vitals ?? ['120/80']],
    ];
    for (const [n, id, what, tokens] of detail) {
      const tc = `TC-${String(n).padStart(3, '0')}`;
      if (!run(tc)) continue;
      await gotoEmr(doc, P1.hn);
      await startClip(doc, tc);
      await r.soft(`${tc} (${id}) ขั้น 1-3 HN หลัก P1 → ประวัติการรักษา → กด Encounter ER ของ S1 → ส่วน ${what}`, async () => {
        await openHistory();
        if (!(await s1Row().isVisible().catch(() => false))) {
          const ens = await historyEns(doc);
          await markEvidence(expected(p1Row(), `ต้องมี Encounter ของ S1 ให้กดดู ${what} · จริง: มีแค่ ${ens.join(', ')}`));
          throw new Error(`ไม่มี Encounter ของ S1 (${S1.en}) ในประวัติการรักษาของ P1 — เปิดดู ${what} ไม่ได้`);
        }
        await s1Row().click();
        await doc.waitForTimeout(6_000);
        // Retest 26 พ.ย.: ตาราง Vital signs อยู่ท้าย ER Summary (นอกจอ) กรอบไปตกที่ว่าง → เลื่อนหัว Vital signs ขึ้นบนสุดก่อนอ่าน / ตีกรอบ
        let vitalRow: Locator | undefined;
        if (n === 10) {
          const head = doc.getByRole('main').getByText('Vital signs', { exact: true }).filter({ visible: true }).first();
          await head.evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => undefined);
          await doc.waitForTimeout(2_000);
          vitalRow = head.locator('xpath=following::tr[td][1]');
          r.note('TC-010 แถว Vital signs', norm(await vitalRow.innerText().catch(() => '')).slice(0, 200));
        }
        const found = await findTokens(doc, tokens);
        if (n === 9 && found.length) {
          // 1 ธ.ค.: PE อยู่ท้าย ER Summary (นอกจอ) → เลื่อนให้เห็นก่อนตีกรอบ
          await dumpSummary(doc, 'linked');
          await tokenLoc(doc, found[found.length - 1]).scrollIntoViewIfNeeded();
          await doc.waitForTimeout(2_500);
        }
        if (vitalRow && found.length === tokens.length && (await vitalRow.count())) {
          await markEvidence(clicked(s1Row()), expected(vitalRow, `Vital signs ของ S1 (${tokens.join(', ')})`));
          expect(norm(await vitalRow.innerText()), `แถว Vital signs ต้องมีค่า BP ของ S1 (${tokens[0]})`).toMatch(new RegExp(`\\b${tokens[0].split('/').map((x) => x.trim()).join('\\s*/\\s*')}\\b`));
          return;
        }
        if (found.length < tokens.length) {
          // Retest 16 พ.ย.: มีบางค่าไม่แสดง (TC-009 Nurse Note) → ตารางเทียบทุกค่า + ล้อมแถบแท็บของ Encounter ว่าไม่มีค่านั้น
          await showCompareTable(doc, `${what} ของ S1 (Encounter ${S1.en})`, ['Expected', 'หน้าจอ'], tokens.map((t) => ({ label: t, values: ['แสดง', found.includes(t) ? 'แสดง' : 'ไม่แสดง (ทุกแท็บ)'], same: found.includes(t) })), { side: 'right', width: '640px' });
          const tabs = doc.getByRole('main').getByText('ER Summary', { exact: true }).filter({ visible: true }).first().locator('xpath=../..');
          await markEvidence(clicked(s1Row()), ...found.map((t) => expected(tokenLoc(doc, t), 'แสดง')), expected(tabs, `ไม่มี ${tokens.filter((t) => !found.includes(t)).join(', ')}`));
        } else if (n === 5) await markEvidence(clicked(s1Row()), expected(await roomyBox(tokenLoc(doc, tokens[0]), 'ancestor::tr[1]'), what));
        else if (n === 9 && process.env.SBH3932_S1_VISIT) await markEvidence(clicked(s1Row()), expected(await roomyBox(tokenLoc(doc, tokens[0]), 'ancestor::section[1]'), `${what} (PE)`));
        else await markEvidence(clicked(s1Row()), ...found.map((t) => expected(tokenLoc(doc, t), what)));
        expect(found, `${what} ของ S1 ต้องแสดง: ${tokens.join(', ')}`).toEqual(tokens);
      });
      await hideCompareTable(doc);
    }

    // ── เมนูข้อ G: TC-011–024 ──
    const menus: [number, string, string, string[]][] = [
      [11, 'SBH-4145', 'ประวัติการแพ้', data.allergy ?? []],
      [12, 'SBH-4146', 'รายการคัดกรอง', data.screening ?? []],
      [13, 'SBH-4147', 'ประวัติการนัดหมาย', data.appointment ?? []],
      // Retest 15 ธ.ค.: + ชื่อ U/D ของ S1 (I10 · จอแสดงชื่อโรค ไม่แสดงรหัส) ให้ตรวจทั้งประวัติผ่าตัดและโรคประจำตัว
      [14, 'SBH-4148', 'ประวัติทางการแพทย์', [...(data.medicalHistory ?? []), ...(data.underlying ?? []).map(udName)]],
      [15, 'SBH-4149', 'หัตถการ', data.procedure ?? []],
      [16, 'SBH-4150', 'Drug profile', data.drugProfile ?? data.medication ?? []],
      [17, 'SBH-4151', 'ประวัติใบยา', data.prescription ?? []],
      [18, 'SBH-4152', 'ประวัติ Reconcile Med', data.reconcile ?? []],
      [19, 'SBH-4153', 'ประวัติวัคซีน', data.vaccine ?? []],
      [20, 'SBH-4154', 'Lab result', data.labResult ?? []],
      [21, 'SBH-4155', 'ประวัติ Patho', data.pathoResult ?? []],
      [22, 'SBH-4156', 'รายการคำสั่ง pathology', data.pathoOrder ?? []],
      [23, 'SBH-4157', 'ประวัติคำสั่งธาลัสซีเมีย', data.thalassemia ?? []],
      [24, 'SBH-4158', 'รายการเก็บ Specimen', data.specimen ?? []],
    ];
      // Doctor ไม่มีสิทธิเข้าหน้า รายการคำสั่ง pathology ("คุณไม่มีสิทธิเข้าถึงหน้านี้" dev-x 16 พ.ย.) → SBH3932_G_SUPER=1 ใช้หน้าต่าง Super_User
      const gv = process.env.SBH3932_G_SUPER ? page : doc;
      const rg = process.env.SBH3932_G_SUPER ? makeRunner(page) : r;
    for (const [n, id, menu, tokens] of menus) {
      const tc = `TC-${String(n).padStart(3, '0')}`;
      if (!run(tc)) continue;
      if (!tokens.length) {
        rg.note('ตรวจไม่ได้', `${tc} ${menu}: ไม่มีข้อมูลชนิดนี้ใน S1 (สร้างบน Dev-X ไม่ได้)`);
        continue;
      }
      // เมนู "หัตถการ" มีเฉพาะตอนเปิดใน Visit → เปิดด้วย Visit ของผู้ป่วยนั้น
      const inVisit = menu === 'หัตถการ';
      await gotoEmr(gv, S1.hn, inVisit ? S1 : undefined);
      await startClip(gv, tc);
      let ref: string[] = [];
      const openMenu = async () => {
        await openLeftMenu(gv, menu);
        // รายการเก็บ Specimen: ตั้งต้นแท็บ "ยังไม่เก็บ" — ของ S1 เก็บ + ลงผลแล้ว → ดูแท็บ "เก็บแล้ว"
        if (menu === 'รายการเก็บ Specimen') {
          await gv.getByRole('main').getByText('เก็บแล้ว', { exact: true }).first().click();
          await gv.waitForTimeout(4_000);
        }
        // Retest 26 พ.ย.: Drug profile ตั้งต้นกรองสถานะ "ยังรับประทานอยู่ / ไม่ทราบ" — ยาของ S1 (จ่าย 16 พ.ย.) พ้นช่วงใช้แล้วไม่อยู่ในตัวกรอง → ลบตัวกรองสถานะให้แสดงทุกสถานะ
        if (menu === 'Drug profile') {
          // เปิด dropdown สถานะแล้วติ๊กตัวเลือกที่ยังไม่ได้เลือกให้ครบ (ลบ tag ออกหมดแล้วระบบคืนค่าตั้งต้น)
          await gv.getByRole('main').locator('.ant-select').filter({ hasText: /ไม่ทราบ|ยังรับประทานอยู่/ }).first().click();
          const opts = gv.locator('.ant-select-dropdown:visible .ant-select-item-option');
          await opts.first().waitFor({ timeout: 10_000 });
          const all: string[] = [];
          for (let i = 0; i < (await opts.count()); i++) {
            const o = opts.nth(i);
            all.push(norm(await o.innerText()));
            if (!/selected/.test((await o.getAttribute('class')) ?? '')) await o.click();
            await gv.waitForTimeout(500);
          }
          await gv.keyboard.press('Escape');
          test.info().annotations.push({ type: 'Drug profile', description: `ตัวกรองสถานะเลือกครบทุกสถานะ: ${all.join(', ')} (ค่าตั้งต้น ยังรับประทานอยู่ / ไม่ทราบ)` });
          console.log(`    Drug profile ตัวกรองสถานะ: ${all.join(', ')}`);
          await gv.mouse.move(1150, 720);
          await gv.waitForTimeout(4_000);
        }
      };
      await rg.soft(`${tc} (${id}) ขั้นอ้างอิง HN รอง S1 → ${menu} (ข้อมูลของ S1 เอง)`, async () => {
        await openMenu();
        ref = await findTokens(gv, tokens);
        const marks = [];
        for (const t of ref) marks.push(expected((await tokenLocAsync(gv, t))!, `ข้อมูลของ S1 ${S1.hn}`));
        if (marks.length) await markEvidence(...marks);
        else await markEvidence(expected(gv.locator('[data-testid="patient-dockview-tab"]').first(), `ข้อมูลของ S1 (${tokens.join(', ')}) · จริง: S1 เองก็ไม่แสดง`));
      });
      if (!ref.length) {
        rg.note('ตรวจไม่ได้', `${tc} ${menu}: หน้า ${menu} ของ S1 ${S1.hn} เองไม่แสดง ${tokens.join(', ')} — ข้อมูลตาม Pre-condition ไม่ขึ้นในเมนูนี้บน Dev-X`);
        await hideCompareTable(gv);
        continue;
      }
      await gotoEmr(gv, P1.hn, inVisit ? P1 : undefined);
      await rg.soft(`${tc} (${id}) ขั้น 1-2 HN หลัก P1 → ${menu} → แสดงข้อมูลของ HN รอง S1`, async () => {
        await openMenu();
        const found = await findTokens(gv, tokens);
        // Retest 15 ธ.ค. (TC-014): P1 มีประวัติของตัวเอง (state P1.data จาก -T14-HIST) → ต้องแสดงรวมกับของ S1
        const own = n === 14 ? [...(P1.data?.medicalHistory ?? []), ...(P1.data?.underlying ?? []).map(udName)] : [];
        const ownFound = own.length ? await findTokens(gv, own) : [];
        await showCompareTable(gv, own.length ? `${menu} — ข้อมูลของ S1 รวมกับของ P1` : `${menu} — ข้อมูลของ S1`, ['ที่ S1 เอง', `ที่ P1 ${P1.hn}`], [
          ...tokens.map((t) => ({ label: `${t} (S1)`, values: [ref.includes(t) ? 'มี' : 'ไม่มี', found.includes(t) ? 'มี' : 'ไม่มี'], same: found.includes(t) })),
          ...own.map((t) => ({ label: `${t} (P1 เอง)`, values: ['-', ownFound.includes(t) ? 'มี' : 'ไม่มี'], same: ownFound.includes(t) })),
        ], { side: 'right', width: '600px' });
        const marks = [];
        for (const t of found) marks.push(expected((await tokenLocAsync(gv, t))!, `ข้อมูลของ S1`));
        for (const t of ownFound) marks.push(expected((await tokenLocAsync(gv, t))!, `ข้อมูลของ P1 เอง`));
        if (marks.length) await markEvidence(...marks);
        else {
          // Retest 16 พ.ย.: ล้อมข้อความว่างของตาราง (+ ข้อความแจ้งของระบบถ้ามี) แทนชื่อแท็บ
          const empty = gv.getByRole('main').getByText(/^(ไม่มีข้อมูล|ไม่พบ.*|No data)$/).filter({ visible: true }).first();
          const info = gv.getByRole('main').getByText(/ข้อมูล.*จาก HN \d+ ที่ผูกไว้/).filter({ visible: true }).first();
          const m = [];
          if (await empty.isVisible().catch(() => false)) m.push(expected(empty, `ต้องแสดง ${ref.join(', ')} ของ S1 · จริง: ว่าง`));
          if (await info.isVisible().catch(() => false)) m.push(expected(info, 'ข้อความของระบบ'));
          await markEvidence(...(m.length ? m : [expected(gv.locator('[data-testid="patient-dockview-tab"]').first(), `ต้องแสดง ${ref.join(', ')} ของ S1 · จริง: ไม่พบ`)]));
        }
        expect(found, `${menu} ของ P1 ต้องแสดงข้อมูลของ S1`).toEqual(expect.arrayContaining(ref));
        if (own.length) expect(ownFound, `${menu} ของ P1 ต้องแสดงข้อมูลของ P1 เองด้วย (${own.join(', ')})`).toEqual(own);
      });
      await hideCompareTable(gv);
    }

    // ── banner: TC-025 แพ้ยา · TC-026 High Alert · TC-029 ไอคอนเชื่อมโยง ──
    if (run('TC-025') && (data.allergy ?? []).length) {
      await gotoEmr(doc, P1.hn);
      await startClip(doc, 'TC-025');
      await r.soft('TC-025 (SBH-4159) ขั้น 1-2 HN หลัก P1 → ช่องแพ้ยาบน banner แสดงยาที่ HN รอง S1 แพ้', async () => {
        const box = bannerAllergy(doc);
        const text = norm(await box.innerText());
        const want = data.allergy![0];
        await markEvidence(expected(box, text.toLowerCase().includes(want.toLowerCase()) ? `แพ้ ${want} (จาก S1)` : `ต้องแสดง ${want} · จริง: ${text}`));
        await holdForClip(doc, 2_500); // Retest 26 พ.ย.: คลิปกรอบอยู่บนจอสั้น (evidence-checker)
        expect(text.toLowerCase(), `banner แพ้ยาของ P1 ต้องมี ${want}`).toContain(want.toLowerCase());
      });
    }
    if (run('TC-026') && (data.highAlert ?? []).length) {
      const want = data.highAlert![0];
      await gotoEmr(doc, S1.hn);
      await startClip(doc, 'TC-026');
      let where = '';
      await r.soft('TC-026 (SBH-4160) ขั้นอ้างอิง HN รอง S1 → High Alert ที่บันทึก (Flag High Priority) แสดงที่หน้าผู้ป่วย S1', async () => {
        const loc = doc.getByText(want, { exact: false }).filter({ visible: true }).first();
        if (await loc.isVisible({ timeout: 10_000 }).catch(() => false)) {
          where = 'หน้าผู้ป่วย';
          await markEvidence(expected(loc, `High Alert ของ S1`));
        } else await markEvidence(expected(doc.getByText(`HN ${S1.hn}`, { exact: true }).first(), `High Alert "${want}" · จริง: ไม่เห็นบนหน้าผู้ป่วยของ S1 เอง`));
      });
      await gotoEmr(doc, P1.hn);
      await r.soft('TC-026 (SBH-4160) ขั้น 1-2 HN หลัก P1 → banner แสดง High Alert ของ HN รอง S1 + ป้าย "จาก HN <S1>"', async () => {
        const loc = doc.getByText(want, { exact: false }).filter({ visible: true }).first();
        const ok = await loc.isVisible({ timeout: 10_000 }).catch(() => false);
        if (ok) {
          // Expected แก้ 25 พ.ย. 2569 (คำตอบ BA): ต้องมีป้าย "จาก HN <HN รอง>" ต่อจาก Flag — หาป้ายในแถวเดียวกับ Flag (y ใกล้กัน · อยู่บน banner)
          const fromLabel = `จาก HN ${S1.hn}`;
          const flagBox = await loc.boundingBox();
          const labels = doc.getByText(fromLabel, { exact: false }).filter({ visible: true });
          let label: Locator | undefined;
          for (let i = 0; i < Math.min(await labels.count(), 20); i++) {
            const b = await labels.nth(i).boundingBox().catch(() => null);
            if (b && flagBox && Math.abs(b.y + b.height / 2 - (flagBox.y + flagBox.height / 2)) < 24 && b.y < 260) { label = labels.nth(i); break; }
          }
          const rowText = norm(await loc.locator('xpath=..').innerText().catch(() => ''));
          r.note('TC-026 แถว Flag', rowText.slice(0, 200));
          // ตีกรอบก่อนขึ้นตารางเทียบ — ตารางมีทั้งคำ High Alert และ "จาก HN …" ทำให้ container ร่วมไปจับตารางแทน banner (Retest 26 พ.ย. รอบแรก)
          const both = label ? doc.locator('div, span').filter({ has: loc }).filter({ has: label }).last() : undefined;
          if (both && (await both.count())) await markEvidence(expected(both, `High Alert ของ S1 + ป้าย "${fromLabel}"`));
          else await markEvidence(expected(loc, label ? 'High Alert ของ S1' : `High Alert ของ S1 · ต้องมีป้าย "${fromLabel}" · จริง: ไม่มี`));
          await showCompareTable(doc, `High Alert ของ S1 ที่ banner ของ P1 ${P1.hn}`, ['Expected', 'หน้าจอ'], [
            { label: want, values: ['แสดง', 'แสดง'], same: true },
            { label: 'ป้ายแหล่งที่มา', values: [fromLabel, label ? fromLabel : 'ไม่มี'], same: !!label },
          ], { side: 'right', width: '600px' });
          expect(label, `ต้องมีป้าย "${fromLabel}" ต่อจาก High Alert`).toBeTruthy();
        } else {
          // Retest 16 พ.ย.: ล้อมแถวไอคอนใต้ชื่อ (ที่ S1 แสดง Flag) + ตารางเทียบ แทนกรอบที่ HN
          await showCompareTable(doc, `High Alert ของ S1 ที่ banner ของ P1 ${P1.hn}`, ['Expected', 'หน้าจอ'], [{ label: want, values: ['แสดง (ที่ S1 แสดงใต้ชื่อ)', 'ไม่แสดง'], same: false }], { side: 'right', width: '600px' });
          const iconRow = doc.getByRole('button', { name: 'ผู้ป่วยที่เชื่อมโยง' }).first().locator('xpath=..');
          await markEvidence(expected(iconRow, 'ไม่มี High Alert ของ S1'));
        }
        expect(ok, `banner / หน้าผู้ป่วยของ P1 ต้องแสดง High Alert "${want}"`).toBeTruthy();
      });
      await hideCompareTable(doc);
    }
    if (run('TC-029')) {
      await gotoEmr(doc, P1.hn);
      await startClip(doc, 'TC-029');
      await r.soft('TC-029 (SBH-4163) ขั้น 1-2 HN หลัก P1 → ชี้ไอคอนเชื่อมโยง → แสดง HN รอง S1 + ชื่อ / วันเกิด / เพศ + ปุ่ม ดูเวชระเบียน', async () => {
        const icon = doc.getByRole('button', { name: 'ผู้ป่วยที่เชื่อมโยง' }).first();
        await expect(icon, 'ต้องมีไอคอน ผู้ป่วยที่เชื่อมโยง').toBeVisible();
        await icon.hover();
        await doc.waitForTimeout(1_500);
        let pop = doc.locator('.ant-popover:visible, [role="tooltip"]:visible, [role="dialog"]:visible').filter({ hasText: S1.hn }).first();
        if (!(await pop.isVisible().catch(() => false))) {
          await icon.click();
          await doc.waitForTimeout(1_500);
          pop = doc.locator('.ant-popover:visible, [role="tooltip"]:visible, [role="dialog"]:visible').filter({ hasText: S1.hn }).first();
        }
        await expect(pop, `ต้องแสดง HN รอง ${S1.hn}`).toBeVisible();
        const view = pop.getByText('ดูเวชระเบียน').first();
        r.note('TC-029 popover', norm(await pop.innerText()));
        await markEvidence(clicked(icon), expected(pop, `HN รอง ${S1.hn}`), expected(view, 'ปุ่ม ดูเวชระเบียน'));
        await holdForClip(doc, 2_500); // Retest 26 พ.ย.: คลิปกรอบอยู่บนจอสั้น
        await expect(view).toBeVisible();
      });
      await doc.keyboard.press('Escape');
    }
    if (run('TC-040')) {
      await gotoEmr(doc, P1.hn);
      await startClip(doc, 'TC-040');
      await r.soft('TC-040 (SBH-4174) ขั้น 1-3 HN หลัก P1 → ประวัติการรักษา → Encounter ของ S1 → ไม่มีปุ่มแก้ไข / ลบ ที่ Diagnosis · Order ยา · Notes', async () => {
        await openHistory();
        if (!(await s1Row().isVisible().catch(() => false))) {
          await markEvidence(expected(p1Row(), `ต้องมี Encounter ของ S1 ให้ตรวจปุ่มแก้ไข / ลบ · จริง: ไม่มี`));
          throw new Error(`ไม่มี Encounter ของ S1 (${S1.en}) ในประวัติการรักษาของ P1 — ตรวจปุ่มแก้ไข / ลบ ไม่ได้`);
        }
        await s1Row().click();
        await doc.waitForTimeout(6_000);
        const editButtons = doc.getByRole('main').getByRole('button', { name: /แก้ไข|ลบ|edit|delete/i }).filter({ visible: true });
        r.note('TC-040 ปุ่มแก้ไข / ลบ', `${await editButtons.count()} ปุ่ม: ${(await editButtons.allInnerTexts()).join(' | ')}`);
        // Retest 16 พ.ย.: ล้อมข้อความ "ดูได้อย่างเดียว" + ส่วน Diagnosis (ไม่มีปุ่มแก้ไข / ลบ) ไม่ใช่แค่ EN
        const readOnly = doc.getByRole('main').getByText(/ดูได้อย่างเดียว/).filter({ visible: true }).first();
        const dx = doc.getByRole('main').getByText('Diagnosis / Order & Note to nurse', { exact: true }).filter({ visible: true }).first().locator('xpath=..');
        const marks = [clicked(s1Row())];
        if (await readOnly.isVisible().catch(() => false)) marks.push(expected(readOnly, 'ดูได้อย่างเดียว'));
        if (await dx.isVisible().catch(() => false)) marks.push(expected(dx, `ไม่มีปุ่มแก้ไข / ลบ (${await editButtons.count()} ปุ่ม)`));
        await markEvidence(...marks);
        await expect(editButtons, 'ต้องไม่มีปุ่มแก้ไข / ลบ').toHaveCount(0);
      });
    }
    await startClip(doc, 'after');
    await finishVideo(doc);
    await doc.context().close();
    if (process.env.SBH3932_G_SUPER) rg.finish();
    r.finish();
  });

  // ───────────── C: TC-030 / 041 (เวชระเบียน) · TC-031 / 032 (ค้นหา HN รอง · Doctor) ─────────────
  test('C · TC-030 · 041 · 031 · 032 หน้าเวชระเบียนของ HN รอง + ค้นหา HN รอง', { tag: [...tags([30, 41, 31, 32]), '@SBH-3932-C'], annotation: [linear('SBH-3932')] }, async ({ browser, page }) => {
    const { P1, S1 } = readState();
    const auth = trackAuthorization(page);
    const r = makeRunner(page);
    const fr = receptionFrameOf(page);
    await gotoPatientInfo(page, S1.hn);
    if (run('TC-030')) {
      await startClip(page, 'TC-030');
      await r.soft('TC-030 (SBH-4164) ขั้น 1-2 เวชระเบียน HN รอง S1 → สัญลักษณ์การเชื่อมโยงระบุ HN หลัก P1', async () => {
        const banner = fr.getByTestId('link-banner-secondary');
        await expect(banner).toContainText(P1.hn);
        await markEvidence(expected(banner, `ชี้ไป HN หลัก ${P1.hn}`));
      });
    }
    if (run('TC-041')) {
      await startClip(page, 'TC-041');
      await r.soft('TC-041 (SBH-4175) ขั้น 1-2 เวชระเบียน HN รอง S1 → ปุ่ม Visit ใหม่ กดไม่ได้ · ไม่มี Visit ใหม่เกิดบน S1', async () => {
        const btn = fr.getByRole('button', { name: /Visit ใหม่/ }).first();
        await expect(btn).toBeDisabled();
        await btn.click({ force: true, timeout: 3_000 }).catch(() => undefined);
        await page.waitForTimeout(3_000);
        const res = await page.request.get(`/cortex-api/medication-record-history-index?hn=${S1.hn}&page=1&perPage=50&careSettingCode=OPD&careSettingCode=IPD&careSettingCode=ER`, { headers: { authorization: auth() } });
        const ens = ((await res.json()) as { data: { en: string }[] }).data.map((d) => d.en);
        r.note('TC-041 Encounter ของ S1 หลังกด', ens.join(', '));
        await markEvidence(expected(btn, 'กดไม่ได้ (disabled)'));
        expect(page.url(), 'ต้องไม่เปิดแผงสร้าง Visit').not.toMatch(/actions=createVisit/);
        expect(ens, 'S1 ต้องมีแค่ Visit เดิม').toEqual([S1.en]);
      });
    }
    await startClip(page, 'after');
    if (run('TC-031') || run('TC-032')) {
      const doc = await openRole(browser, 'Doctor');
      const rd = makeRunner(doc);
      await doc.goto('/cortex/apps');
      const search = doc.getByPlaceholder('ค้นหาผู้ป่วย');
      await expect(search).toBeVisible({ timeout: 60_000 });
      await doc.waitForTimeout(3_000);
      await startClip(doc, 'TC-031');
      let shown: string[] = [];
      await rd.soft('TC-031 (SBH-4165) ขั้น 1-2 ช่องค้นหาผู้ป่วยมุมขวาบน → พิมพ์ HN รอง S1 → เลือกผู้ป่วย → แจ้ง HN นี้ถูกผูกกับ HN หลัก', async () => {
        await search.click();
        await markEvidence(filled(search, `พิมพ์ HN รอง ${S1.hn}`));
        await snapEvidence(doc, 'ก่อนพิมพ์ — ช่องค้นหาผู้ป่วย');
        // dev-x 16 พ.ย.: พิมพ์ HN ของ HN รองที่ถูกล็อกแล้วระบบพาไปหน้า HN หลักทันที (ไม่มีตัวเลือกให้กด) — มีตัวเลือกค่อยกด
        await search.pressSequentially(S1.hn, { delay: 60 });
        const option = doc.getByRole('option').filter({ hasText: S1.hn }).first();
        const moved = doc.waitForURL(new RegExp(`/patients/${P1.hn}`), { timeout: 30_000 }).then(() => true, () => false);
        const msg = doc.getByText(LINK_TEXT.redirected(P1.hn), { exact: false }).first();
        // toast ขึ้นทันทีที่ระบบพาไปหน้า HN หลัก แล้วจางหายใน ~3 วิ → รอพร้อมกัน แล้วชี้เมาส์ค้างไว้ (antd หยุดนับเวลา) ก่อนตีกรอบ
        const seenP = msg.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
        if (await option.isVisible({ timeout: 3_000 }).catch(() => false)) await option.click();
        const seen = await seenP;
        // Retest 26 พ.ย.: แจ้งเตือนหายก่อนตีกรอบ (ภาพผ่านกรอบลอยทับ banner) → ถ่ายทันทีที่เห็น + ตีกรอบใน try ก่อน แล้วค่อย hover
        if (seen) {
          // แจ้งเตือนเข้าจอแบบ fade-in (ภาพแรกถ่ายตอนยังโปร่งใส) → รอความทึบของแจ้งเตือน + ancestor ≥ 0.9 ก่อน (สูงสุด 2 วิ)
          await expect
            .poll(() => msg.evaluate((el) => { let o = 1; for (let e: Element | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; }).catch(() => 0), { timeout: 800, intervals: [100] })
            .toBeGreaterThan(0.9)
            .catch(() => undefined);
          // ant-message ไม่หยุดนับเวลาเมื่อชี้เมาส์ (~3 วิ) · markEvidence ค้างจอ 1.2 วิหลังวาดกรอบ → ถ่ายระหว่างค้างจอ ไม่รอให้จบ
          await Promise.all([
            markEvidence(alerted(msg, `ผูกกับ HN หลัก ${P1.hn}`)).catch(() => undefined),
            doc.waitForTimeout(350).then(() => snapEvidence(doc, 'หลังพิมพ์ — แจ้ง HN ถูกผูกกับ HN หลัก')),
          ]);
          await msg.hover().catch(() => undefined);
        }
        rd.note('TC-031 พาไปหน้า HN หลัก', `${await moved} · ${doc.url()}`);
        shown = await notes(doc);
        rd.note('TC-031 แจ้งเตือนที่จับได้', shown.join(' | ') || '-');
        if (seen) {
          await clearEvidenceMarks(doc);
          // ภาพท้าย step: ถ้าแจ้งเตือนยังอยู่ตีกรอบที่แจ้งเตือน · หายแล้วตีกรอบ HN หลักบน banner (แจ้งเตือนอยู่ในภาพ "หลังพิมพ์")
          if (await msg.isVisible().catch(() => false)) await markEvidence(alerted(msg, `ผูกกับ HN หลัก ${P1.hn}`)).catch(() => undefined);
          else await markEvidence(expected(doc.getByText(`HN ${P1.hn}`, { exact: true }).first(), `พามาหน้า HN หลัก ${P1.hn}`));
        } else await markEvidence(expected(doc.getByText(/^HN \d+$/).first(), `ต้องแจ้ง "${LINK_TEXT.redirected(P1.hn)}" · จริง: ${shown.join(' | ') || 'ไม่มีข้อความ'}`));
        expect(seen || shown.some((t) => t.includes(LINK_TEXT.redirected(P1.hn))), `ต้องแจ้ง "${LINK_TEXT.redirected(P1.hn)}"`).toBeTruthy();
      });
      await startClip(doc, 'TC-032');
      await rd.soft('TC-032 (SBH-4166) ขั้น 3 หน้าที่เปิดขึ้นเป็นของ HN หลัก P1 (banner HN P1) · HN รอง S1 ยังถูกล็อก', async () => {
        const hnTag = doc.getByText(`HN ${P1.hn}`, { exact: true }).first();
        await expect(hnTag, `banner ต้องเป็น HN ${P1.hn}`).toBeVisible({ timeout: 60_000 });
        const lock = await fetchLockStatus(page, auth(), S1.hn);
        await showCompareTable(doc, 'หลังเลือก HN รอง', ['Expected', 'จริง'], [
          { label: 'URL หน้าผู้ป่วย', values: [`/patients/${P1.hn}`, new URL(doc.url()).pathname], same: doc.url().includes(`/patients/${P1.hn}`) },
          { label: `S1 ${S1.hn} ถูกล็อก`, values: ['locked', `${lock.locked ? 'locked' : 'ไม่ล็อก'} → ${lock.primaryHn ?? '-'}`], same: !!lock.locked },
        ], { side: 'right', width: '600px' });
        await markEvidence(expected(hnTag, `หน้า HN หลัก ${P1.hn}`));
        await holdForClip(doc, 2_500); // Retest 26 พ.ย.: คลิปกรอบอยู่บนจอสั้น
        expect(lock.locked).toBeTruthy();
      });
      await startClip(doc, 'after');
      await finishVideo(doc);
      await doc.context().close();
      rd.finish();
    }
    r.finish();
  });

  // ───────────── D: TC-028 Visit ใหม่บน HN หลัก · TC-027 CDSS แพ้ยาของ HN รอง ─────────────
  test('D · TC-028 เปิด Visit ใหม่บน HN หลัก P1 · TC-027 สั่งยาที่ HN รองแพ้ให้ P1 → แจ้งเตือนแพ้ยา', { tag: [...tags([28, 27]), '@SBH-3932-D'], annotation: [linear('SBH-3932')] }, async ({ browser, page }) => {
    const st = readState();
    // SBH Prod 15 ธ.ค. 2026 (R292 "ครบทุกใบจริงๆ"): เปิด Visit OPD ใหม่ให้ A ได้ · ปิด Visit นี้ใน @SBH-3932-PROD-CLEANUP
    const { P1, S1 } = st;
    const r = makeRunner(page);
    const fr = receptionFrameOf(page);
    let visit = st.P1v2;
    if (run('TC-028') && !visit) {
      await gotoPatientInfo(page, P1.hn);
      await startClip(page, 'TC-028');
      await r.soft(`TC-028 (SBH-4162) ขั้น 1-2 เวชระเบียน HN หลัก P1 ${P1.hn} → Visit ใหม่ → กรอกข้อมูล Visit → บันทึก → ได้ VN ใหม่`, async () => {
        const btn = fr.getByRole('button', { name: /Visit ใหม่/ }).first();
        await expect(btn, 'ปุ่ม Visit ใหม่ ของ HN หลักต้องกดได้').toBeEnabled({ timeout: 30_000 });
        await markEvidence(clicked(btn, 'HN หลัก'));
        await snapEvidence(page, 'ก่อนกด — Visit ใหม่ ของ P1');
        await btn.click();
        await page.waitForURL(/actions=createVisit/, { timeout: 60_000 });
        await expect(page.getByRole('main').getByText(/^รายการเข้ารับบริการ/)).toBeVisible({ timeout: 60_000 });
        const opened = await openOpdVisit(page);
        r.note('TC-028 Visit ใหม่', `${opened.vn} / ${opened.en} · ${opened.clinic} · ${opened.doctor}`);
        visit = { label: 'P1 Visit ใหม่ (TC-028)', name: P1.name, hn: P1.hn, vn: opened.vn, en: opened.en, steps: [] };
        const s = readState();
        s.P1v2 = visit;
        writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
        const vnTag = page.getByText(opened.vn, { exact: false }).filter({ visible: true }).first();
        await markEvidence(expected(vnTag, `VN ใหม่ ${opened.vn}`));
        expect(opened.vn).toMatch(/^V\d+/);
        expect(opened.vn).not.toBe(P1.vn);
      });
      await startClip(page, 'after');
    }
    if (run('TC-028') && visit && !process.env.SBH3932_SKIP_028_VERIFY) {
      // เปิด Visit ไปแล้ว (state P1v2) → ตรวจซ้ำแบบอ่านอย่างเดียวที่ ประวัติการรับบริการ ของ P1 (ไม่เปิด Visit ซ้ำ)
      await gotoEmr(page, P1.hn);
      await startClip(page, 'TC-028-verify');
      await r.soft(`TC-028 (SBH-4162) ขั้นตรวจผล (อ่านอย่างเดียว) HN หลัก P1 → ประวัติการรับบริการ มี VN ใหม่ ${visit.vn}`, async () => {
        const url = new URL(page.url());
        url.searchParams.set('views', 'serviceHistory');
        await page.goto(url.pathname + url.search);
        const row = page.getByRole('main').getByText(visit!.vn!, { exact: false }).filter({ visible: true }).first();
        await expect(row, `ต้องมี VN ${visit!.vn}`).toBeVisible({ timeout: 60_000 });
        const old = page.getByRole('main').getByText(P1.vn!, { exact: false }).filter({ visible: true }).first();
        await markEvidence(expected(row, `VN ใหม่ ${visit!.vn}`), ...((await old.isVisible().catch(() => false)) ? [expected(old, 'VN เดิม')] : []));
      });
      await startClip(page, 'after');
    }
    if (run('TC-027') && visit) {
      const doc = await openRole(browser, 'Doctor');
      const rd = makeRunner(doc);
      const allergy = S1.data?.allergy?.[0] ?? 'lincomycin';
      await gotoEmr(doc, P1.hn, visit);
      await startClip(doc, 'TC-027');
      await rd.soft(`TC-027 (SBH-4161) ขั้น 1-2 user แพทย์ ER → Visit ปัจจุบันของ P1 (${visit.vn}) → สั่งยา med0000006 (${allergy} — S1 แพ้ · P1 ไม่ได้บันทึกแพ้) → แจ้งเตือนแพ้ยา`, async () => {
        const banner = norm(await bannerAllergy(doc).innerText().catch(() => ''));
        rd.note('TC-027 banner แพ้ยาของ P1', banner);
        // Visit OPD (จาก TC-028): แผง "คำสั่งการรักษา" เปิดเองพร้อมช่องค้นหา (ไม่มีเมนู One Day Order ของ ER)
        const search = doc.getByRole('combobox', { name: /ค้นหา ยา/ }).or(doc.getByPlaceholder(/ค้นหา ยา/)).first();
        if (!(await search.isVisible({ timeout: 15_000 }).catch(() => false))) {
          await careMenu(doc, 'คำสั่งการรักษา', search).catch(() => careMenu(doc, 'One Day Order', search));
        }
        await expect(search).toBeVisible({ timeout: 60_000 });
        await search.fill('med0000006');
        const option = doc.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '[med0000006]' }).first();
        await expect(option, 'ต้องค้นเจอยา med0000006').toBeVisible({ timeout: 30_000 });
        await markEvidence(filled(search), clicked(option, allergy));
        await snapEvidence(doc, 'ก่อนกด — เลือกยา med0000006');
        await option.click();
        // Retest 16 พ.ย. 20:20 (flag linked_hn_history เปิด): CDSS เตือนแพ้ยาที่ปุ่ม "การแพ้ยา" ในแถบไอคอนของรายละเอียดการสั่งยา (ตัวเลขแดง) → กดแล้วขึ้นรายการแพ้
        const cdss = doc.getByRole('button', { name: 'การแพ้ยา', exact: true }).first();
        await doc.waitForTimeout(6_000);
        rd.note('TC-027 ปุ่ม การแพ้ยา', `${await cdss.count()} ปุ่ม · เห็น ${await cdss.isVisible().catch(() => false)}`);
        if (await cdss.isVisible().catch(() => false)) {
          await cdss.click();
          await doc.waitForTimeout(2_000);
          const overlays = doc.locator('.ant-popover:visible, .ant-tooltip:visible, [role="tooltip"]:visible, [role="dialog"]:visible');
          rd.note('TC-027 หลังกด การแพ้ยา', JSON.stringify(await overlays.allInnerTexts()).slice(0, 400));
          const pop = overlays.filter({ hasText: new RegExp(allergy, 'i') }).last();
          if (await pop.isVisible({ timeout: 10_000 }).catch(() => false)) {
            rd.note('TC-027 CDSS การแพ้ยา', norm(await pop.innerText()));
            await markEvidence(clicked(cdss, 'การแพ้ยา (1)'), alerted(pop, `แพ้ ${allergy} (จาก S1)`));
            return;
          }
        }
        const alertBox = doc.getByRole('dialog').filter({ hasText: new RegExp(`แพ้|Allergy|${allergy}`, 'i') }).or(doc.locator('.ant-alert, [role="alert"]').filter({ hasText: new RegExp(`แพ้|Allergy|${allergy}`, 'i') })).first();
        let seen = await alertBox.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false);
        if (!seen) {
          // บางรุ่นเตือนตอนกดเพิ่มลงตะกร้า → ลองกรอกแล้วกดเพิ่ม (ยังไม่ส่งคำสั่ง)
          await addMedicineToCart(doc, 'med0000006').catch((e) => rd.note('TC-027 เพิ่มลงตะกร้า', String(e).split('\n')[0]));
          seen = await alertBox.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false);
        }
        const shown = (await notes(doc)).join(' | ');
        rd.note('TC-027 แจ้งเตือน', seen ? norm(await alertBox.innerText()).slice(0, 300) : `ไม่มีหน้าต่างเตือนแพ้ยา · แจ้งเตือนอื่น: ${shown || '-'}`);
        if (seen) await markEvidence(alerted(alertBox, `แพ้ ${allergy} (จาก S1)`));
        else await markEvidence(expected(doc.getByRole('main').getByText('[med0000006]').first(), `ต้องแจ้งเตือนแพ้ ${allergy} · จริง: ไม่มีการแจ้งเตือน`));
        expect(seen, `ต้องแจ้งเตือนแพ้ยา ${allergy} เหมือนเป็นการแพ้ของ P1`).toBeTruthy();
      });
      await startClip(doc, 'after');
      await finishVideo(doc);
      await doc.context().close();
      rd.finish();
    }
    r.finish();
  });

  // ───────────── U: TC-033–039 เชื่อมโยงไม่ได้ตามเงื่อนไข ─────────────
  test('U · TC-033–039 เชื่อมโยงไม่ได้ (Visit / Admission / บัญชี / CID / สาขา / chain / ไม่มีสิทธิ์)', { tag: [...tags([33, 34, 35, 36, 37, 38, 39]), '@SBH-3932-U'], annotation: [linear('SBH-3932')] }, async ({ browser, page }) => {
    const st = readState();
    let abort = false; // SBH Prod: เชื่อมโยงสำเร็จทั้งที่ควรถูกปฏิเสธ → ยกเลิกคู่นั้นแล้วหยุดทั้งเทส
    const auth = trackAuthorization(page);
    await gotoEmr(page, readState().P1.hn); // หน้าแอปยิง cortex-api → trackAuthorization ได้ token
    const r = makeRunner(page);
    const cases: { n: number; key: string; what: string; texts: (s: Person) => string[] }[] = [
      // Retest 26 พ.ย.: Visit ของ S5 เดิมถูกปิดไปแล้ว → ใช้ S5n (SBH-3932-prep @SBH-3932-PREP-S5N) ถ้ามี
      { n: 33, key: st.S5n ? 'S5n' : 'S5', what: 'HN รองมี Visit ที่ยังไม่ปิด', texts: (s) => [LINK_TEXT.blockerHeading, LINK_TEXT.openVisit(s.vn!)] },
      { n: 34, key: 'S6', what: 'HN รองมี Admission ที่ยังไม่จำหน่าย', texts: () => [LINK_TEXT.blockerHeading, 'Admission ที่ยังไม่จำหน่าย (AN:'] },
      // TC-035 Pre-condition แก้ 25 พ.ย. 2569 (คำตอบ BA): บัญชีปิดแบบค้างชำระ (closed-with-debt) + ปลดล็อค → ใช้ S7d (SBH-3932-prep @SBH-3932-PREP-S7D) · ไม่มี S7d ใช้ S7 เดิม
      { n: 35, key: st.S7d ? 'S7d' : 'S7', what: 'HN รองมีบัญชีค่าใช้จ่ายที่ยังไม่ปิด (ปิดแบบค้างชำระ + ปลดล็อค)', texts: () => [LINK_TEXT.blockerHeading, LINK_TEXT.openAccount] },
      { n: 36, key: 'S8', what: 'เลขบัตรประชาชนไม่ตรงกัน', texts: () => [LINK_TEXT.differentCid] },
      { n: 37, key: 'S9', what: 'ต่างสาขา', texts: () => [LINK_TEXT.crossBranch] },
      { n: 38, key: 'P1', what: 'HN ที่เลือกเป็นรองเป็น HN หลักของ S1 อยู่แล้ว (chain)', texts: () => [LINK_TEXT.chainNotAllowed] },
    ];
    for (const c of cases) {
      const tc = `TC-${String(c.n).padStart(3, '0')}`;
      if (!run(tc)) continue;
      // TC-038 บน Prod: A (P1) → D (S8) เพราะ P5 = A (Dev-X ใช้ P5 คนละรายกับ P1)
      const P5 = SYSTEM === 'sbh-prod' && c.n === 38 ? st.S8 : st.P5;
      const s = st[c.key];
      if (!s) {
        r.note('ตรวจไม่ได้', `${tc} ${c.what}: ไม่มีผู้ป่วย ${c.key} (เตรียมบน Dev-X ไม่ได้)`);
        continue;
      }
      await gotoPatientInfo(page, s.hn);
      await startClip(page, tc);
      const before = await fetchLinks(page, auth(), s.hn);
      if (c.n !== 38 && before.role === 'SECONDARY') {
        // TC-035 รอบแรก (16 พ.ย. 13:58) ระบบเชื่อมโยง S7 → P5 สำเร็จ (200) แล้ว → ตรวจผลซ้ำแบบอ่านอย่างเดียว ไม่กดเชื่อมโยงอีก
        await r.soft(`${tc} (${issue(c.n)}) ขั้นตรวจผล (อ่านอย่างเดียว) ${c.key} HN ${s.hn} ถูกเชื่อมโยงเข้า P5 ${P5.hn} แล้ว — ระบบไม่บล็อกตามเงื่อนไข ${c.what}`, async () => {
          const chip = receptionFrameOf(page).getByTestId('link-banner-secondary');
          await expect(chip).toBeVisible({ timeout: 30_000 });
          await showCompareTable(page, `${tc} ผลการเชื่อมโยง`, ['Expected', 'จริง'], [
            { label: 'POST /patient/merge', values: ['ไม่สำเร็จ + ข้อความบัญชีค้าง', '200 เชื่อมโยงสำเร็จแล้ว'], same: false },
            { label: `${c.key} ถูกล็อก`, values: ['ไม่ล็อก', `ล็อก → HN หลัก ${before.primary?.hn ?? '-'}`], same: false },
          ], { side: 'right', width: '640px' });
          await markEvidence(expected(chip, `ต้องเชื่อมโยงไม่ได้ (บัญชีค้าง) · จริง: เชื่อมโยงแล้ว ถูกล็อก`));
          throw new Error(`${c.key} เชื่อมโยงสำเร็จ — ระบบไม่บล็อก ${c.what}`);
        });
        await hideCompareTable(page);
        continue;
      }
      await r.soft(`${tc} (${issue(c.n)}) ขั้น 1-3 ${c.what}: ${c.key} HN ${s.hn} → เชื่อมโยงเป็นรองของ P5 ${P5.hn} → กด เชื่อมโยง → เชื่อมโยงไม่ได้ + ข้อความระบุสาเหตุ`, async () => {
        await openLinkDialog(page);
        await fillLinkDialog(page, { otherHn: P5.hn, currentRole: 'secondary', reason: `AUTO-3932 ${tc}` });
        const dlg = linkDialog(page);
        const confirm = dlg.getByTestId('confirm-button');
        await markEvidence(filled(dlg.getByTestId('link-patient-search')), clicked(dlg.getByTestId('role-secondary')), filled(dlg.getByTestId('merge-reason')), clicked(confirm));
        await snapEvidence(page, `ก่อนกด — ${tc} เชื่อมโยง`);
        let status = 'ไม่ได้ส่ง (ปุ่มกดไม่ได้)';
        if (await confirm.isEnabled()) {
          const res = await submitLink(page).catch(() => undefined);
          status = res ? `${res.status()} ${(await res.text()).slice(0, 300)}` : 'ไม่มีคำตอบ';
        }
        r.note(`${tc} POST /patient/merge`, status);
        await page.waitForTimeout(2_000);
        const after = await fetchLinks(page, auth(), s.hn);
        const lock = await fetchLockStatus(page, auth(), s.hn);
        const want = c.texts(s);
        const dialogText = norm(await dlg.innerText().catch(() => ''));
        const notesText = (await notes(page)).join(' | ');
        r.note(`${tc} ข้อความ`, `dialog: ${dialogText.slice(0, 400)} · แจ้งเตือน: ${notesText || '-'}`);
        const shown = want.map((t) => dialogText.includes(t) || notesText.includes(t));
        await showCompareTable(page, `${tc} หลังกด เชื่อมโยง`, ['Expected', 'จริง'], [
          ...want.map((t, i) => ({ label: 'ข้อความ', values: [t, shown[i] ? 'แสดง' : 'ไม่แสดง'], same: shown[i] })),
          { label: `${c.key} ถูกล็อก`, values: [c.n === 38 ? 'ไม่เกิดการเชื่อมโยงใหม่' : 'ไม่ล็อก', c.n === 38 ? `role ${after.role}` : lock.locked ? `ล็อก (${lock.reasons?.join(',')})` : 'ไม่ล็อก'], same: c.n === 38 ? after.role === before.role : !lock.locked },
          { label: 'POST /patient/merge', values: ['ไม่สำเร็จ (4xx)', status.slice(0, 40)], same: !/^2\d\d/.test(status) },
        ], { side: 'right', width: '640px' });
        const msg = dlg.getByText(want[want.length - 1], { exact: false }).first();
        // ข้อความบล็อกอยู่ท้ายหน้าต่าง (นอกจอเมื่อหน้าต่างยาว) → เลื่อนมาในจอก่อนตีกรอบ (U-04 รอบแรกกรอบตกที่ว่าง)
        await msg.scrollIntoViewIfNeeded().catch(() => undefined);
        await page.waitForTimeout(500);
        if (await msg.isVisible().catch(() => false)) await markEvidence(alerted(msg, c.what));
        else await markEvidence(expected(dlg, `ต้องแสดง "${want[want.length - 1]}" · จริง: ไม่แสดง`));
        expect(shown, `ต้องแสดงข้อความ: ${want.join(' / ')}`).toEqual(want.map(() => true));
        expect(status, 'ต้องเชื่อมโยงไม่สำเร็จ').not.toMatch(/^2\d\d/);
        expect(status, 'ต้องได้คำตอบจาก POST /patient/merge').not.toBe('ไม่มีคำตอบ');
        if (c.n !== 38) expect(lock.locked, `${c.key} ต้องไม่ถูกล็อก`).toBeFalsy();
      });
      await hideCompareTable(page);
      await page.keyboard.press('Escape');
      if (SYSTEM === 'sbh-prod' && (await fetchLinks(page, auth(), s.hn)).role === 'SECONDARY') {
        r.note('กู้คืน', `${tc}: ${await undoLink(page, auth(), s.hn, `AUTO-3932 กู้คืน ${tc}`)} → หยุด`);
        abort = true;
        break;
      }
    }
    await startClip(page, 'after');

    if (!abort && run('TC-039') && st.S11) {
      const S11 = st.S11;
      const P5 = st.P5;
      const doc = await openRole(browser, 'Doctor');
      const rd = makeRunner(doc);
      await doc.goto('/cortex/apps');
      await doc.waitForTimeout(3_000);
      await startClip(doc, 'TC-039');
      await rd.soft(`TC-039 (SBH-4173) ขั้น 1-2 user ไม่มีสิทธิ์ patient:merge (Doctor) → เวชระเบียน S11 HN ${S11.hn} → ⋮ เชื่อมโยงผู้ป่วย → เชื่อมโยงไม่สำเร็จ · S11 ไม่ถูกล็อก`, async () => {
        await gotoPatientInfo(doc, S11.hn);
        const fr = receptionFrameOf(doc);
        await fr.getByTestId('popover-trigger-btn').first().click();
        const item = fr.getByText('เชื่อมโยงผู้ป่วย', { exact: true }).first();
        const visible = await item.isVisible({ timeout: 5_000 }).catch(() => false);
        let status = 'เมนูไม่แสดง';
        if (visible) {
          await markEvidence(clicked(item));
          await snapEvidence(doc, 'ก่อนกด — Doctor เมนูเชื่อมโยงผู้ป่วย');
          await item.click();
          await fillLinkDialog(doc, { otherHn: P5.hn, currentRole: 'secondary', reason: 'AUTO-3932 TC-039' });
          const confirm = linkDialog(doc).getByTestId('confirm-button');
          if (await confirm.isEnabled()) {
            const res = await submitLink(doc).catch(() => undefined);
            status = res ? `${res.status()} ${(await res.text()).slice(0, 200)}` : 'ไม่มีคำตอบ';
          } else status = 'ปุ่มเชื่อมโยงกดไม่ได้';
        } else {
          await markEvidence(expected(fr.locator('[role="menu"], .ant-dropdown, .ant-popover').filter({ visible: true }).first(), 'ไม่มีเมนู เชื่อมโยงผู้ป่วย'));
        }
        await doc.waitForTimeout(2_000);
        const lock = await fetchLockStatus(page, auth(), S11.hn);
        const shown = (await notes(doc)).join(' | ');
        rd.note('TC-039', `POST /patient/merge: ${status} · แจ้งเตือน: ${shown || '-'} · S11 lock ${JSON.stringify(lock)}`);
        await showCompareTable(doc, 'TC-039 Doctor (ไม่มี patient:merge)', ['Expected', 'จริง'], [
          { label: 'ผลการเชื่อมโยง', values: ['ปฏิเสธสิทธิ์ (403) / ไม่มีเมนู', status.slice(0, 60)], same: !/^2\d\d/.test(status) },
          { label: `S11 ${S11.hn} ถูกล็อก`, values: ['ไม่ล็อก', lock.locked ? 'ล็อก' : 'ไม่ล็อก'], same: !lock.locked },
        ], { side: 'right', width: '600px' });
        if (visible) await markEvidence(expected(linkDialog(doc).or(doc.getByText(/HN \d+/).first()).first(), `ผล: ${status.slice(0, 50)}`));
        expect(status, 'ต้องเชื่อมโยงไม่สำเร็จ').not.toMatch(/^2\d\d/);
        expect(status, 'ต้องได้คำตอบจาก POST /patient/merge').not.toBe('ไม่มีคำตอบ');
        if (SYSTEM === 'sbh-prod' && visible && status !== 'ปุ่มเชื่อมโยงกดไม่ได้') expect(status, 'ไม่มีสิทธิ์ต้องได้ 403').toMatch(/^403/);
        expect(lock.locked).toBeFalsy();
      });
      if (SYSTEM === 'sbh-prod' && (await fetchLinks(page, auth(), S11.hn)).role === 'SECONDARY') {
        rd.note('กู้คืน', `TC-039: ${await undoLink(page, auth(), S11.hn, 'AUTO-3932 กู้คืน TC-039')}`);
      }
      await startClip(doc, 'after');
      await finishVideo(doc);
      await doc.context().close();
      rd.finish();
    }
    r.finish();
  });

  // ───────────── E: TC-042–046 ─────────────
  test('E · TC-042 HN รอง 2 ตัว · TC-043 แพ้ยาซ้ำ · TC-044–046 ยกเลิกการเชื่อมโยง', { tag: [...tags([42, 43, 44, 45, 46]), '@SBH-3932-E'], annotation: [linear('SBH-3932')] }, async ({ browser, page }) => {
    const st = readState();
    const auth = trackAuthorization(page);
    await gotoEmr(page, readState().P1.hn); // หน้าแอปยิง cortex-api → trackAuthorization ได้ token
    const r = makeRunner(page);
    const fr = receptionFrameOf(page);
    const linkTo = async (tc: string, sKey: string, pKey: string) => {
      const s = st[sKey];
      const p = st[pKey];
      await gotoPatientInfo(page, s.hn);
      const links = await fetchLinks(page, auth(), s.hn);
      if (links.role === 'SECONDARY') {
        r.note(tc, `${sKey} ${s.hn} เชื่อมโยงอยู่แล้ว (${JSON.stringify(links)})`);
        return;
      }
      await openLinkDialog(page);
      const dlg = await fillLinkDialog(page, { otherHn: p.hn, currentRole: 'secondary', reason: `AUTO-3932 ${tc} ${sKey} → ${pKey}` });
      await markEvidence(filled(dlg.getByTestId('link-patient-search')), clicked(dlg.getByTestId('role-secondary')), expected(dlg.getByText(LINK_TEXT.summary(p.hn, s.hn), { exact: false }).first(), `${sKey} → ${pKey}`), clicked(dlg.getByTestId('confirm-button')));
      await snapEvidence(page, `ก่อนกด — เชื่อมโยง ${sKey}`);
      const res = await submitLink(page);
      r.note(`${tc} เชื่อมโยง ${sKey} → ${pKey}`, `${res.status()} ${(await res.text()).slice(0, 160)}`);
      expect(res.ok(), `เชื่อมโยง ${sKey} → ${pKey}`).toBeTruthy();
      await expect(fr.getByTestId('link-banner-secondary')).toContainText(p.hn, { timeout: 60_000 });
    };
    const historyOf = async (pg: Page, hn: string) => {
      await gotoEmr(pg, hn);
      await openLeftMenu(pg, 'ประวัติการรักษา');
      await tickAllCareSettings(pg);
      return historyEns(pg);
    };

    if (run('TC-042') && st.P2 && st.S2a && st.S2b) {
      const { P2, S2a, S2b } = st;
      await startClip(page, 'TC-042');
      await r.soft('TC-042 (SBH-4176) ขั้น 1 เชื่อมโยง S2a และ S2b เข้ากับ HN หลัก P2', async () => {
        await linkTo('TC-042', 'S2a', 'P2');
        await linkTo('TC-042', 'S2b', 'P2');
        const links = await fetchLinks(page, auth(), P2.hn);
        r.note('TC-042 links P2', JSON.stringify(links));
        await gotoPatientInfo(page, P2.hn);
        const count = fr.getByText(LINK_TEXT.primaryCount(2), { exact: false }).first();
        await markEvidence(expected(count, 'P2 เชื่อมโยง 2 ราย'));
        await expect(count).toBeVisible();
      });
      await r.soft('TC-042 (SBH-4176) ขั้น 2 HN หลัก P2 → ประวัติการรักษา → Visit ของ P2 + S2a + S2b ครบ · ป้าย HN ต้นทางถูกตัว', async () => {
        const ens = await historyOf(page, P2.hn);
        const want: [string, Person][] = [['P2', P2], ['S2a', S2a], ['S2b', S2b]];
        await showCompareTable(page, `ประวัติการรักษาของ P2 ${P2.hn}`, ['Expected', 'หน้าจอ'], want.map(([k, p]) => ({ label: `${k} ${p.hn} · ${p.en}`, values: ['มี', ens.includes(p.en!) ? 'มี' : 'ไม่มี'], same: ens.includes(p.en!) })), { side: 'right', width: '640px' });
        await markEvidence(...want.filter(([, p]) => ens.includes(p.en!)).map(([k, p]) => expected(encounterRow(page, p.en!), k)));
        expect(ens, 'ต้องมี Visit ของ P2 + S2a + S2b').toEqual(expect.arrayContaining([P2.en, S2a.en, S2b.en]));
      });
      await hideCompareTable(page);
    }

    if (run('TC-043') && st.P3 && st.S3) {
      const { P3 } = st;
      await startClip(page, 'TC-043');
      await r.soft('TC-043 (SBH-4177) ขั้น 1 เชื่อมโยง S3 เข้ากับ HN หลัก P3 (แพ้ยาตัวเดียวกันทั้งคู่)', async () => {
        await linkTo('TC-043', 'S3', 'P3');
      });
      await r.soft('TC-043 (SBH-4177) ขั้น 2 HN หลัก P3 → banner แพ้ยา + ประวัติการแพ้: ยาที่แพ้ซ้ำแสดง 1 รายการ + ระบุแหล่งที่มา', async () => {
        await gotoEmr(page, P3.hn);
        const box = bannerAllergy(page);
        const bannerText = norm(await box.innerText());
        await openLeftMenu(page, 'ประวัติการแพ้');
        const text = norm(await page.getByRole('main').innerText());
        const count = (text.match(/paracetamol/gi) ?? []).length;
        r.note('TC-043', `banner: ${bannerText} · ประวัติการแพ้ พบคำ paracetamol ${count} ครั้ง`);
        // นับแถวในตารางประวัติการแพ้ (ไม่นับคำบน banner)
        const rows = page.getByRole('main').getByRole('row').filter({ hasText: /paracetamol/i });
        await showCompareTable(page, `แพ้ยาซ้ำ (P3 ${P3.hn} + S3 ${st.S3.hn})`, ['Expected', 'จริง'], [
          { label: 'banner แพ้ยา', values: ['paracetamol 1 รายการ', bannerText], same: (bannerText.match(/paracetamol/gi) ?? []).length === 1 },
          { label: 'ประวัติการแพ้', values: ['1 รายการ + แหล่งที่มา', `${await rows.count()} แถว`], same: (await rows.count()) === 1 },
        ], { side: 'right', width: '640px' });
        await markEvidence(...(await rows.count() ? [expected(rows.first(), 'ยาที่แพ้ซ้ำ')] : []));
        expect(await rows.count(), 'ยาที่แพ้ซ้ำต้องแสดง 1 รายการ').toBe(1);
        expect(text, 'ต้องระบุแหล่งที่มา (HN ของ S3)').toContain(st.S3.hn);
      });
      await hideCompareTable(page);
      // Retest 16 พ.ย. 20:10 (flag linked_hn_history เปิด): แหล่งที่มาอยู่ที่ tooltip ของชิปแพ้ยาบน banner ("จาก HN <S3>")
      await r.soft('TC-043 (SBH-4177) ขั้น 2 ชี้ชิปแพ้ยา paracetamol บน banner ของ P3 → tooltip ระบุแหล่งที่มา (HN ของ S3)', async () => {
        const chip = bannerAllergy(page).getByText(/paracetamol/i).first();
        await chip.hover();
        const tip = page.locator('.ant-tooltip:visible, .ant-popover:visible, [role="tooltip"]:visible').filter({ hasText: st.S3.hn }).first();
        await expect(tip, `tooltip ต้องมี "จาก HN ${st.S3.hn}"`).toBeVisible({ timeout: 10_000 });
        r.note('TC-043 tooltip', norm(await tip.innerText()));
        await markEvidence(expected(chip, 'ยาที่แพ้ 1 รายการ'), expected(tip, `แหล่งที่มา HN ${st.S3.hn}`));
      });
    }

    if ((run('TC-044') || run('TC-045') || run('TC-046')) && st.P4 && st.S4) {
      const { P4, S4 } = st;
      const doc = await openRole(browser, 'Doctor');
      const rd = makeRunner(doc);
      await startClip(page, 'TC-044');
      await r.soft('TC-044 (SBH-4178) ขั้น 1-2 เวชระเบียน HN หลัก P4 → ⋮ จัดการการเชื่อมโยง → ยกเลิกการเชื่อมโยงกับ S4 → ยืนยัน', async () => {
        const links = await fetchLinks(page, auth(), P4.hn);
        r.note('TC-044 links P4 ก่อน', JSON.stringify(links));
        await gotoPatientInfo(page, P4.hn);
        if (!(links.secondaries ?? []).some((x) => x.hn === S4.hn)) throw new Error(`P4 ไม่ได้เชื่อมโยงกับ S4 อยู่แล้ว (${JSON.stringify(links)})`);
        const dlg = await openManageLinks(page);
        const row = dlg.locator('div, li, tr').filter({ hasText: S4.hn }).filter({ has: fr.getByRole('button', { name: 'ยกเลิกการเชื่อมโยง' }) }).last();
        const unlink = row.getByRole('button', { name: 'ยกเลิกการเชื่อมโยง' });
        await markEvidence(expected(row, `HN รอง ${S4.hn}`), clicked(unlink));
        await snapEvidence(page, 'ก่อนกด — ยกเลิกการเชื่อมโยง S4');
        await unlink.click();
        const ud = fr.getByRole('dialog').filter({ hasText: 'เหตุผลในการยกเลิกการเชื่อมโยง' });
        await expect(ud).toBeVisible({ timeout: 20_000 });
        await ud.getByRole('textbox').last().fill('AUTO-3932 TC-044 ยกเลิกการเชื่อมโยง');
        await markEvidence(filled(ud.getByRole('textbox').last()), clicked(ud.getByRole('button', { name: 'ยกเลิกการเชื่อมโยง', exact: true })));
        await snapEvidence(page, 'ก่อนกด — ยืนยันยกเลิกการเชื่อมโยง');
        const { response } = await submitUnlink(page, 'AUTO-3932 TC-044 ยกเลิกการเชื่อมโยง');
        r.note('POST /patient/unmerge', `${response.status()} ${(await response.text()).slice(0, 200)}`);
        expect(response.ok(), 'ยกเลิกการเชื่อมโยงต้องสำเร็จ').toBeTruthy();
        const after = await fetchLinks(page, auth(), P4.hn);
        r.note('TC-044 links P4 หลัง', JSON.stringify(after));
        await page.waitForTimeout(2_000);
        // Retest 16 พ.ย.: ล้อมข้อความในหน้าต่างหลังยกเลิก (ไม่ใช่หัวข้อหลังฉากมืด)
        const done = fr.getByText(/ไม่มีผู้ป่วยที่เชื่อมโยง|ยกเลิกการเชื่อมโยงผู้ป่วยสำเร็จ/).filter({ visible: true }).first();
        await markEvidence(expected((await done.isVisible().catch(() => false)) ? done : fr.getByText(/ข้อมูลผู้ป่วย/).first(), `ยกเลิกแล้ว · P4 role ${after.role}`));
      });
      await rd.soft('TC-044 (SBH-4178) ขั้น 3 user แพทย์ ER → HN หลัก P4 → ประวัติการรักษา → เฉพาะ Visit ของ P4 ไม่มี Visit ของ S4', async () => {
        await startClip(doc, 'TC-044-doctor');
        const ens = await historyOf(doc, P4.hn);
        await showCompareTable(doc, `ประวัติการรักษาของ P4 ${P4.hn} หลังยกเลิก`, ['Expected', 'หน้าจอ'], [
          { label: `P4 ${P4.en}`, values: ['มี', ens.includes(P4.en!) ? 'มี' : 'ไม่มี'], same: ens.includes(P4.en!) },
          { label: `S4 ${S4.en}`, values: ['ไม่มี', ens.includes(S4.en!) ? 'มี' : 'ไม่มี'], same: !ens.includes(S4.en!) },
        ], { side: 'right', width: '600px' });
        await markEvidence(expected(encounterRow(doc, P4.en!), 'เฉพาะ Visit ของ P4'));
        expect(ens).toContain(P4.en);
        expect(ens).not.toContain(S4.en);
      });
      await hideCompareTable(doc);
      await startClip(doc, 'TC-045');
      await rd.soft('TC-045 (SBH-4179) ขั้น 2-3 HN รอง S4 → ประวัติการรักษา → Encounter ER ของ S4 → Diagnosis เดิม (K30) ไม่สูญหาย', async () => {
        const ens = await historyOf(doc, S4.hn);
        expect(ens, `ต้องมี Visit ER ของ S4 ${S4.en}`).toContain(S4.en);
        await encounterRow(doc, S4.en!).click();
        await doc.waitForTimeout(6_000);
        // Prod 30 พ.ย. 2026: บันทึก ER Physician Note ไม่ได้ (ไฟล์ฟอร์ม 404) → B ไม่มี Diagnosis → ตรวจบางส่วนด้วยสัญญาณชีพเดิม
        const partial = SYSTEM === 'sbh-prod' && !S4.data?.diagnosis?.length;
        if (partial) rd.note('TC-045 ตรวจบางส่วน', 'B ไม่มี Diagnosis (บันทึก Physician Note ไม่ได้) → ดูสัญญาณชีพ 120/80 แทน');
        const dx = tokenLoc(doc, partial ? '120/80' : 'K30');
        await dumpSummary(doc, 'after-unlink');
        await markEvidence(clicked(encounterRow(doc, S4.en!)), expected(partial ? dx : await roomyBox(dx, 'ancestor::tr[1]'), partial ? 'สัญญาณชีพเดิม 120/80' : 'Diagnosis K30 เดิม'));
        await expect(dx).toBeVisible();
      });
      await startClip(doc, 'after');
      await finishVideo(doc);
      await doc.context().close();
      await startClip(page, 'TC-046');
      await r.soft('TC-046 (SBH-4180) ขั้น 2 เวชระเบียน HN รอง S4 → ไม่มีป้ายถูกล็อก · ปุ่ม แก้ไขข้อมูลผู้ป่วย / Visit ใหม่ กดได้', async () => {
        await gotoPatientInfo(page, S4.hn);
        const banner = fr.getByTestId('link-banner-secondary');
        const edit = fr.getByTestId('edit-button');
        const newVisit = fr.getByRole('button', { name: /Visit ใหม่/ }).first();
        await expect(edit).toBeEnabled({ timeout: 30_000 });
        await expect(newVisit).toBeEnabled();
        await expect(banner).toHaveCount(0);
        const lock = await fetchLockStatus(page, auth(), S4.hn);
        r.note('TC-046 lock-status S4', JSON.stringify(lock));
        await markEvidence(expected(fr.getByText('ข้อมูลผู้ป่วย', { exact: true }).first(), 'ไม่มีป้าย ถูกล็อก'), expected(edit, 'กดได้'), expected(newVisit, 'กดได้'));
      });
      rd.finish();
    }
    await startClip(page, 'after');
    r.finish();
  });
});
