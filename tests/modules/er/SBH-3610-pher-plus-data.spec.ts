import fs from 'node:fs';
import { type Browser, type FrameLocator, type Locator, type Page, type Response } from '@playwright/test';
import { dismissToast, gotoErDashboard, type ErVisit } from '../../../helpers/functions/er';
import { erTriagePanel, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { ADDRESS_BLOCKS, fillAddress, openListbox, SARABURI_PAKPHRIAO, textField } from '../../../helpers/functions/reception-address';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { careMenu, gotoVisit, options } from '../../../mock-data/uat-play';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { authFile, envName } from '../../../utils/env';

// SBH-3610 [ER][PherPlus] หน้า UI แสดงข้อมูล PHER+ ที่ Prefill ก่อนส่ง — แผง "ข้อมูล PHER+" (PherPlusDataPanel · สิทธิ์ pher-plus:view · GET /cortex-api/pher-plus/by-vn/<VN>)
// ชุด EXE SBH-3850 → HPY SBH-3853 (TC-001–014) · EDG SBH-3855 (TC-015) — เลข Issue ใน ISSUE ด้านล่าง
// 1 เทส = 1 flow (R9) · ผู้ป่วย AUTO ใหม่ 1 ราย (R10 · ปีเกิด พ.ศ. — newTestPatient ตั้ง 15/01/1990 ซึ่งช่องวันเกิดตีเป็น พ.ศ. → อายุ 579 ปี) ·
// เตรียมข้อมูล: คัดกรอง Trauma + ER Arrival แบบ EMS (Super_User · R17) → กรอกทะเบียน สัญชาติ / อาชีพ / เบอร์ / ที่อยู่ ที่เวชระเบียน → Nurse บันทึกฟอร์ม Trauma Detail For Pher Plus
// ตรวจทุก TC ที่แผง "ข้อมูล PHER+" ด้วย Super_User (user1) · คลิป 1 ไฟล์ต่อ 1 TC (R61) · TC ที่ไม่ผ่านไม่หยุดเทส (soft)
// คำตอบผู้ใช้ 12 พ.ย. 2026: TC-006 ให้ใช้วันเกิดแทนอายุได้ · TC-007 กรอกทะเบียนที่เวชระเบียนก่อน · TC-009 กรอก ER Arrival ตอนคัดกรอง · แก้ Test Step ทางเข้าหน้า (เมนูขวา › ER › ข้อมูล PHER+)
// หน้าจอ (dev-x 12 พ.ย. 2026 · index-CjGp3MZk.js · แผง index-BUkGeiVh.js Last-Modified 02:54 GMT): แผงอ่านอย่างเดียว 3 ส่วน (antd Descriptions `pher-plus-section-<patient|arrival|trauma>`) ·
//   ไม่มี badge รหัส field (SBH-3972) · ช่องไม่มีต้นทาง (noSource) / required ว่าง = ช่องว่าง · optional ว่าง = "-" · ค่า "รหัส - ชื่อ" เฉพาะช่องที่ traumaDetail.labels มีชื่อ
// หลังเทส: ไม่ปิด Visit (R11) · ทำต่อรายเดิม (ข้ามขั้นเตรียม): SBH3610_VISIT=<HN>,<VN>,<EN> (ค่าที่กรอกอ่านจาก .cache/3610/prep.json)
// รัน (dev-x): npx playwright test --headed --grep "@SBH-3610( |$)"
// SBH Prod (ผู้ใช้อนุญาต 16 พ.ย. 2026 "สร้าง 1 ราย แล้วปิด Visit" — R237): npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-3610( |$)"
//   แล้วปิด Visit: SBH3610_CLOSE=<HN>,<VN> … --grep "@SBH-3610-CLOSE" · ไฟล์ค่าที่กรอก / API / ค่าแผง แยกตามระบบ (.cache/3610/prep-sbh-prod.json)

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = {
  1: 'SBH-3858', 2: 'SBH-3860', 3: 'SBH-3862', 4: 'SBH-3864', 5: 'SBH-3866', 6: 'SBH-3869', 7: 'SBH-3870', 8: 'SBH-3871',
  9: 'SBH-3872', 10: 'SBH-3873', 11: 'SBH-3874', 12: 'SBH-3875', 13: 'SBH-3876', 14: 'SBH-3877', 15: 'SBH-3878',
};
const ALL = Object.keys(ISSUE).map(Number);
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;

const MENU = 'ข้อมูล PHER+';
const ENV_SUFFIX = envName() ? `-${envName()}` : '';
const PREP_FILE = `.cache/3610/prep${ENV_SUFFIX}.json`;
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const show = (s: string) => (s === '' ? '(ว่าง)' : s);

/** ค่าที่กรอกตอนเตรียม (ใช้เป็นฝั่ง "ต้นทาง" ของตารางเทียบ) */
interface Prep {
  arrival: { method: string; level: string; escort: string; transporter: string };
  registry: { nationality: string; occupation: string; phone: string; houseNo: string; location: typeof SARABURI_PAKPHRIAO };
  form: Record<string, string>;
  formSaved: string;
}

// ---------- ฟอร์ม Trauma Detail For Pher Plus (shadow DOM — แบบเดียวกับ spec SBH-2952) ----------
function traumaForm(page: Page) {
  const root = page.locator('er-trauma-detail-pher-plus-v1').first();
  const group = (name: string) => root.getByRole('radiogroup', { name, exact: true });
  return {
    root,
    summary: (card: 'transport' | 'trauma' | 'diagnosis') => root.locator(`details[data-card="${card}"] > summary`),
    combo: (name: string) => root.getByRole('combobox', { name, exact: true }),
    detail: (name: string) => root.getByRole('textbox', { name: `${name} รายละเอียด`, exact: true }),
    group,
    choice: (name: string, label: string) => group(name).locator('label').filter({ hasText: new RegExp(`^\\s*${esc(label)}\\s*$`) }).first(),
    path: (suffix: string) => root.locator(`[data-path$="${suffix}"]`).first(),
    hours: root.locator('[data-path$="loss_of_consciousness_hours"]').first(),
    minutes: root.locator('[data-path$="loss_of_consciousness_minutes"]').first(),
    rows: root.locator('.pher__injury'),
    remove: (n: number) => root.getByRole('button', { name: `ลบรายการ ${n}`, exact: true }),
  };
}
type TraumaForm = ReturnType<typeof traumaForm>;

async function choose(page: Page, f: TraumaForm, combo: Locator, prefix: string, query?: string): Promise<string> {
  await combo.scrollIntoViewIfNeeded();
  await combo.click();
  if (query !== undefined) await combo.fill(query);
  await page.waitForTimeout(900);
  const id = await combo.getAttribute('aria-controls');
  const option = f.root.locator(`[id="${id}"] [role=option]`).filter({ hasText: new RegExp(`^\\s*${esc(prefix)}`) }).first();
  await expect(option, `ต้องมีตัวเลือก "${prefix}"`).toBeVisible({ timeout: 20_000 });
  await option.click();
  await page.waitForTimeout(500);
  return norm(await combo.inputValue());
}

// ---------- เวชระเบียน (iframe) ----------
async function pickSearchbox(page: Page, f: FrameLocator, id: string, query: string, match: RegExp): Promise<string> {
  await f.getByTestId(`searchbox-trigger-${id}-searchbox`).click();
  const list = openListbox(f);
  await expect(list.getByRole('option').first(), `${id}: รายการต้องเปิด`).toBeVisible({ timeout: 20_000 });
  const input = f.locator('[cmdk-input]').filter({ visible: true }).last();
  if (await input.isVisible().catch(() => false)) {
    await input.fill(query);
    await page.waitForTimeout(1_200);
  }
  const option = list.getByRole('option').filter({ hasText: match }).first();
  await expect(option, `${id}: ต้องมีตัวเลือก ${match}`).toBeVisible({ timeout: 20_000 });
  const text = norm(await option.innerText());
  await option.click();
  await page.waitForTimeout(500);
  return text;
}

// ---------- แผง ข้อมูล PHER+ ----------
function pherPanel(page: Page) {
  const section = (id: 'patient' | 'arrival' | 'trauma') => page.getByTestId(`pher-plus-section-${id}`);
  const label = (id: 'patient' | 'arrival' | 'trauma', name: string) =>
    section(id).locator('.ant-descriptions-item-label').filter({ hasText: new RegExp(`^\\s*${esc(name)}\\s*$`) }).first();
  const value = (id: 'patient' | 'arrival' | 'trauma', name: string) => label(id, name).locator('xpath=following-sibling::*[1]');
  return {
    section,
    title: (id: 'patient' | 'arrival' | 'trauma') => section(id).locator('.ant-descriptions-title, h5').first(),
    label,
    value,
    /** แถว (ป้าย + ค่า) ของช่องนั้น — ใช้ตีกรอบ */
    cell: (id: 'patient' | 'arrival' | 'trauma', name: string) => label(id, name).locator('xpath=..'),
    read: async (id: 'patient' | 'arrival' | 'trauma', name: string) => norm(await value(id, name).innerText().catch(() => '(ไม่มีช่อง)')),
    tab: page.locator('[data-testid="patient-dockview-tab"][data-panel-id="pherPlusData"]').first(),
    /** ส่วนที่ 3 ไม่มีฟอร์ม Trauma Detail → แสดง "ยังไม่มีฟอร์ม Trauma Detail" แทนตาราง */
    traumaEmpty: section('trauma').getByText('ยังไม่มีฟอร์ม Trauma Detail'),
  };
}

async function openPher(page: Page): Promise<Response | undefined> {
  const res = page.waitForResponse((r) => /\/pher-plus\/by-vn\//.test(r.url()), { timeout: 60_000 }).catch(() => undefined);
  await careMenu(page, esc(MENU), page.getByTestId('pher-plus-section-patient'));
  await page.mouse.move(900, 650);
  return res;
}

async function roleWindow(browser: Browser, role: string, visit: ErVisit): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const page = await context.newPage();
  await gotoVisit(page, visit);
  await page.waitForTimeout(3_000);
  return page;
}

test.describe('SBH-3610 ข้อมูล PHER+', () => {
  test.describe.configure({ timeout: 2_400_000 });

  test(
    'TC-001…015: แผง ข้อมูล PHER+ แสดงข้อมูล Prefill จากทะเบียน / คัดกรอง ER / ฟอร์ม Trauma Detail (Super_User)',
    { tag: ['@SBH-3610', ...ALL.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-3610'), ...ALL.map((n) => linear(ISSUE[n]))] },
    async ({ page, browser }) => {
      fs.mkdirSync('.cache/3610', { recursive: true });
      const setup = makeRunner(page);
      let visit: ErVisit | undefined;
      let prep: Prep = { arrival: { method: '', level: '', escort: '', transporter: '' }, registry: { nationality: '', occupation: '', phone: '', houseNo: '', location: SARABURI_PAKPHRIAO }, form: {}, formSaved: '' };
      const resume = process.env.SBH3610_VISIT?.split(',');

      if (resume) {
        visit = { hn: resume[0], vn: resume[1], en: resume[2] } as ErVisit;
        prep = JSON.parse(fs.readFileSync(PREP_FILE, 'utf8')) as Prep;
        setup.note('ผู้ป่วย (ทำต่อ)', `HN ${visit.hn} · ${visit.vn} · ${visit.en} — ไม่สร้างผู้ป่วยใหม่`);
        if (process.env.SBH3610_REGSHOT) {
          // ถ่ายหน้าทะเบียนหลังบันทึกซ้ำแบบอ่านอย่างเดียว (หลักฐาน TC-007 เมื่อรอบเตรียมตีกรอบไม่สำเร็จ)
          const f = page.frameLocator('iframe[title="iframe"]');
          await page.goto(`/cortex/next/patients/${visit.hn}?views=patientInfo`);
          const occ = f.getByText(/คนขับรถรับจ้าง/).first();
          await expect(occ).toBeVisible({ timeout: 120_000 });
          await page.waitForTimeout(1_500);
          await markEvidence(expected(f.getByText(/^ไทย$/).first(), 'สัญชาติ ไทย'), expected(occ, 'อาชีพ'), expected(f.getByText(/^36\/10( หมู่)? 3, ปากเพรียว/).first(), 'ที่อยู่'), expected(f.getByText('0812343610').first(), 'เบอร์มือถือ'));
          await snapEvidence(page, 'ทะเบียนผู้ป่วย — หลังบันทึก');
          await clearEvidenceMarks(page);
        }
      } else {
        await startClip(page, 'setup');
        // ---------- เตรียม 1: ผู้ป่วย AUTO + Visit ER + คัดกรอง Trauma + ER Arrival EMS ----------
        await setup.soft('เตรียมข้อมูล 1: ผู้ป่วย AUTO ใหม่ + Visit ER + คัดกรอง Trauma + ER Arrival แบบ EMS', async () => {
          await gotoErDashboard(page);
          const patient = { ...newTestPatient('Pher3610'), birthDate: '15/01/2533' };
          const v = await registerAndOpenErVisit(page, patient);
          visit = v;
          recordMockPatient('SBH-3610', patient, v, 'SBH-3610 · ผู้ป่วย AUTO · Visit ER + คัดกรอง Trauma ESI 3 + ER Arrival EMS + ทะเบียน + ฟอร์ม Trauma Detail (Nurse)' + (envName() === 'sbh-prod' ? ' · ปิด Visit ที่การเงินท้ายงาน (R237)' : ' · ไม่ปิด Visit (R11)'));
          setup.note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${v.hn} · ${v.vn} · ${v.en}`);
          const panel = erTriagePanel(page);
          // dev-x 12 พ.ย. (หลัง deploy 12:37): ฟอร์มย่อยขึ้น "ไม่สามารถแสดงฟอร์มได้" → กด ดาวน์โหลดอีกครั้ง จนฟอร์มขึ้นครบ (R177)
          await expect(async () => {
            const retry = panel.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
            for (const b of await retry.all()) await b.click().catch(() => undefined);
            await expect(panel.getByRole('combobox', { name: 'Eye Opening (E)' }).first()).toBeVisible({ timeout: 15_000 });
            await expect(panel.getByText('ไม่สามารถแสดงฟอร์มได้')).toHaveCount(0, { timeout: 5_000 });
          }, 'ฟอร์มคัดกรอง ER ต้องโหลดครบ').toPass({ timeout: 180_000 });
          await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
          const emergency = panel.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first();
          await emergency.getByText('Trauma', { exact: true }).click();
          // ER Arrival: EMS + ระดับ ALS + ชื่อผู้นำส่ง (เก็บลง Encounter ทันที — PATCH registration-details)
          const arrival = panel.getByRole('region', { name: 'ER Arrival' });
          await arrival.scrollIntoViewIfNeeded();
          await arrival.getByText('EMS', { exact: true }).click();
          await page.waitForTimeout(1_500);
          const als = arrival.getByText('ALS', { exact: true }).first();
          if (await als.isVisible().catch(() => false)) await als.click();
          const escort = arrival.locator('.ant-select').first();
          if (/เลือกผู้นำส่ง/.test(norm(await escort.innerText()))) {
            await escort.click();
            await options(page).filter({ hasText: /EMS/ }).first().click();
          }
          const transporter = arrival.getByRole('textbox', { name: 'ระบุชื่อผู้นำส่ง, ชื่อหน่วยงาน, มูลนิธิ' });
          await transporter.fill('มูลนิธิทดสอบ 3610');
          await transporter.press('Tab');
          await page.waitForTimeout(1_500);
          const levelChecked = norm(await arrival.locator('label').filter({ has: page.locator('input:checked') }).allInnerTexts().then((t) => t.join(' · ')));
          prep.arrival = { method: 'EMS', level: levelChecked, escort: norm(await escort.innerText()), transporter: 'มูลนิธิทดสอบ 3610' };
          setup.note('ER Arrival ที่กรอก', JSON.stringify(prep.arrival));
          await markEvidence(filled(arrival, `EMS · ${prep.arrival.escort} · ${prep.arrival.transporter}`));
          await snapEvidence(page, 'คัดกรอง — ER Arrival EMS');
          await clearEvidenceMarks(page);
          const levels = panel.getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }).first();
          await levels.scrollIntoViewIfNeeded();
          await levels.getByText('3', { exact: true }).click();
          await saveErTriageForm(page, 'คัดกรอง Trauma');
          // toast อาจหายก่อนจับได้ (รอบ 4) — ไม่ถือว่าเตรียมไม่สำเร็จ (ค่าคัดกรองตรวจที่แผง PHER+ อีกที)
          await page.getByText('กรอกข้อมูล คัดกรอง ER สำเร็จ', { exact: true }).first().waitFor({ state: 'visible', timeout: 30_000 }).catch(() => setup.note('คัดกรอง', 'ไม่เห็น toast สำเร็จ'));
        });
        expect(visit, 'เตรียมผู้ป่วยไม่สำเร็จ — รัน TC ไม่ได้').toBeTruthy();
        if (!visit) return;
        fs.writeFileSync('.cache/3610/visit.txt', `${visit.hn},${visit.vn},${visit.en}`);

        // ---------- เตรียม 2: ทะเบียนผู้ป่วย (เวชระเบียน → แก้ไขข้อมูลผู้ป่วย) ----------
        await setup.soft('เตรียมข้อมูล 2: เวชระเบียน แก้ไขข้อมูลผู้ป่วย — สัญชาติ / อาชีพ / เบอร์มือถือ / ที่อยู่', async () => {
          const f = page.frameLocator('iframe[title="iframe"]');
          await page.goto(`/cortex/next/patients/${visit!.hn}?views=patientInfo`);
          const edit = f.getByRole('button', { name: 'แก้ไขข้อมูลผู้ป่วย' });
          await expect(edit).toBeVisible({ timeout: 120_000 });
          await edit.click();
          await page.waitForURL(/actions=patientEdit/, { timeout: 60_000 });
          await expect(f.getByTestId('searchbox-trigger-nationality-searchbox')).toBeVisible({ timeout: 90_000 });
          prep.registry.nationality = await pickSearchbox(page, f, 'nationality', 'ไทย', /ไทย/);
          prep.registry.occupation = await pickSearchbox(page, f, 'occupation', 'รับจ้าง', /รับจ้าง/);
          prep.registry.phone = '0812343610';
          const phone = f.getByTestId('mobile-phone-input').first();
          await phone.fill(prep.registry.phone);
          prep.registry.houseNo = '36/10 หมู่ 3';
          // dev-x 12 พ.ย.: ที่อยู่เป็นช่องเดียว "บ้านเลขที่/หมู่/ซอย/ถนน" + ปุ่ม ค้นหาที่อยู่ (dialog) + "บ้านเดียวกัน" ของที่อยู่ปัจจุบัน
          const addressLine = f.getByTestId('address.officialAddressLine');
          if (await addressLine.count()) {
            await addressLine.fill(prep.registry.houseNo);
            const dialog = f.getByRole('dialog');
            await expect(async () => {
              await f.getByTestId('address-form-official').getByRole('button', { name: 'ค้นหาที่อยู่' }).click();
              await expect(dialog.getByRole('combobox')).toBeVisible({ timeout: 3_000 });
            }, 'ช่องค้นหาที่อยู่ต้องเปิด').toPass({ timeout: 30_000 });
            await dialog.getByRole('combobox').pressSequentially('ปากเพรียว', { delay: 50 });
            await dialog.getByRole('option', { name: /^ปากเพรียว เมืองสระบุรี สระบุรี 18000$/ }).first().click();
            await f.getByTestId('address-form-current').getByTestId('copy-address-form-button').click();
            await expect(f.getByTestId('address.currentAddressLine')).toHaveValue(prep.registry.houseNo);
          } else {
            // SBH Prod 16 พ.ย.: ฟอร์มแยกช่อง บ้านเลขที่ / หมู่ → ทะเบียนแสดง "36/10 3, ปากเพรียว …" · API houseno "36/10" + moo "3"
            const address = { houseNo: '36/10', villageNo: '3', location: SARABURI_PAKPHRIAO };
            prep.registry.houseNo = address.houseNo;
            await fillAddress(f, ADDRESS_BLOCKS.official, address);
            if (await textField(f, ADDRESS_BLOCKS.current, 'houseNo').isVisible().catch(() => false)) await fillAddress(f, ADDRESS_BLOCKS.current, address);
          }
          setup.note('ทะเบียนที่กรอก', JSON.stringify(prep.registry));
          await f.getByTestId('searchbox-trigger-nationality-searchbox').scrollIntoViewIfNeeded();
          await markEvidence(filled(f.getByTestId('searchbox-trigger-nationality-searchbox'), prep.registry.nationality), filled(f.getByTestId('searchbox-trigger-occupation-searchbox'), prep.registry.occupation));
          await snapEvidence(page, 'เวชระเบียน — สัญชาติ อาชีพ');
          await clearEvidenceMarks(page);
          await f.getByTestId('address-form-official').scrollIntoViewIfNeeded();
          await markEvidence(filled(f.getByTestId('address-form-official'), `${prep.registry.houseNo} · ปากเพรียว เมืองสระบุรี สระบุรี`), filled(phone, prep.registry.phone));
          await snapEvidence(page, 'เวชระเบียน — เบอร์ ที่อยู่');
          await clearEvidenceMarks(page);
          const submit = f.getByTestId('submit-button');
          await submit.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const updated = page.waitForResponse((res) => res.request().method() !== 'GET' && /\/new-demographic-api\/patients\/[^/?]+$/.test(new URL(res.url()).pathname), { timeout: 60_000 });
          await submit.click();
          const res = await updated;
          expect(res.ok(), `บันทึกทะเบียน → ${res.status()} ${(await res.text().catch(() => '')).slice(0, 300)}`).toBeTruthy();
          await expect(f.getByRole('heading', { name: 'ข้อมูลผู้ป่วย' })).toBeVisible({ timeout: 60_000 });
          // หน้าข้อมูลผู้ป่วยหลังบันทึก = ค่าต้นทางของ TC-007 (Sub Agent 12 พ.ย.: ภาพเดิมถ่ายเร็วไป ยังเป็นฟอร์มแก้ไข)
          const occ = f.getByText(/คนขับรถรับจ้าง/).first();
          await expect(occ).toBeVisible({ timeout: 60_000 });
          await page.waitForTimeout(1_500);
          await markEvidence(expected(f.getByText(/^ไทย$/).first(), 'สัญชาติ ไทย'), expected(occ, 'อาชีพ'), expected(f.getByText(/^36\/10( หมู่)? 3, ปากเพรียว/).first(), 'ที่อยู่'), expected(f.getByText('0812343610').first(), 'เบอร์มือถือ'));
          await snapEvidence(page, 'ทะเบียนผู้ป่วย — หลังบันทึก');
          await clearEvidenceMarks(page);
        });

        // ---------- เตรียม 3: Nurse บันทึกฟอร์ม Trauma Detail For Pher Plus ----------
        await setup.soft('เตรียมข้อมูล 3: Nurse บันทึกฟอร์ม Trauma Detail For Pher Plus', async () => {
          const nurse = await roleWindow(browser, 'Nurse', visit!);
          try {
            const main = nurse.getByRole('main');
            await careMenu(nurse, 'สร้างฟอร์ม', main.getByText('เลือกฟอร์ม', { exact: true }).first());
            const formSelect = main.getByText('เลือกฟอร์ม', { exact: true }).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
            const holder = nurse.locator('.ant-select-dropdown:visible .rc-virtual-list-holder').first();
            const option = options(nurse).filter({ hasText: /^Trauma Detail For Pher Plus$/ }).first();
            // dev-x 12 พ.ย.: dropdown หุบเองระหว่างเลื่อน (รายการโหลดใหม่) → เปิดใหม่ทุกครั้งที่หุบ
            await expect(async () => {
              if (!(await holder.isVisible().catch(() => false))) await formSelect.click();
              await expect.poll(() => holder.evaluate((el) => el.scrollHeight - el.clientHeight), { timeout: 15_000 }).toBeGreaterThan(400);
              for (let i = 0; i < 80 && !(await option.isVisible().catch(() => false)); i++) {
                await holder.evaluate((el) => (el.scrollTop += Math.max(60, el.clientHeight / 2)), undefined, { timeout: 3_000 });
                await nurse.waitForTimeout(350);
              }
              await expect(option).toBeVisible({ timeout: 2_000 });
            }).toPass({ timeout: 120_000 });
            await option.click();
            const f = traumaForm(nurse);
            await expect(f.combo('ดูแลการหายใจ')).toBeVisible({ timeout: 60_000 });
            await nurse.waitForTimeout(2_000);
            const form = prep.form;
            for (const [name, prefix] of [['ดูแลการหายใจ', '1 - '], ['ห้ามเลือด', '2 - '], ['Splint/Slap C-Spine', '0 - '], ['Splint/Slap อื่นๆ', '3 - '], ['IV Fluid', 'N - ']] as const) form[name] = await choose(nurse, f, f.combo(name), prefix);
            await f.detail('ดูแลการหายใจ').fill('O2 mask 3610');
            form['รายละเอียดดูแลทางหายใจ'] = 'O2 mask 3610';
            await f.summary('transport').scrollIntoViewIfNeeded();
            await snapEvidence(nurse, 'ฟอร์ม Trauma — การดูแลระหว่างนำส่ง');
            await f.path('date_and_time_of_injury').fill('2026-11-12T08:30');
            await f.path('date_and_time_of_hospital_arrival').fill('2026-11-12T09:15');
            form['วันเวลาที่เกิดเหตุ'] = '2026-11-12T08:30';
            form['วันเวลาที่มาถึง รพ.'] = '2026-11-12T09:15';
            await f.path('transport_accident').check();
            form['จังหวัดที่เกิดเหตุ'] = await choose(nurse, f, f.combo('จังหวัดที่เกิดเหตุ'), 'สระบุรี', 'สระบุรี');
            form['อำเภอที่เกิดเหตุ'] = await choose(nurse, f, f.combo('อำเภอ'), 'เมืองสระบุรี', 'เมืองสระบุรี');
            form['ตำบลที่เกิดเหตุ'] = await choose(nurse, f, f.combo('ตำบล'), 'ปากเพรียว', 'ปากเพรียว');
            form['ประเภทจุดเกิดเหตุ'] = await choose(nurse, f, f.combo('ประเภทจุดเกิดเหตุ'), '5 - ');
            await f.choice('บาดเจ็บจากการทำงาน', 'ไม่ใช่').click();
            form['ประเภทผู้บาดเจ็บ'] = await choose(nurse, f, f.combo('ประเภทผู้บาดเจ็บ'), '2 - ');
            form['ยานพาหนะผู้ป่วย'] = await choose(nurse, f, f.combo('ยานพาหนะผู้ป่วย'), '05 - ');
            form['ยานพาหนะคู่กรณี'] = await choose(nurse, f, f.combo('ยานพาหนะคู่กรณี'), '02 - ');
            form['ส่งตรวจแอลกอฮอล์'] = await choose(nurse, f, f.combo('ส่งตรวจแอลกอฮอล์'), '2 - ');
            await f.choice('แอลกอฮอล์ผู้บาดเจ็บ', 'ใช้').click();
            form['แอลกอฮอล์ผู้บาดเจ็บ'] = 'ใช้';
            await f.path('blood_alcohol_level').fill('80');
            await f.choice('หมวกนิรภัย', 'ไม่ใช้').click();
            form['หมวกนิรภัย'] = 'ไม่ใช้';
            await f.choice('โทรศัพท์', 'ใช้').click();
            form['โทรศัพท์'] = 'ใช้';
            await f.choice('เข็มขัดนิรภัย', 'ใช้ Belt').click();
            form['เข็มขัดนิรภัย'] = 'ใช้ Belt';
            form['กลไกการบาดเจ็บ'] = await choose(nurse, f, f.combo('กลไกการบาดเจ็บ'), '05 - ');
            await choose(nurse, f, f.combo('เหตุการณ์และกิจกรรมขณะเกิดเหตุ'), '1 - ');
            await choose(nurse, f, f.combo('ลักษณะการบาดเจ็บ'), '1 - ');
            await f.choice('ประวัติสลบตั้งแต่เกิดเหตุ', 'ไม่สลบ').click();
            await f.summary('trauma').evaluate((el) => el.scrollIntoView({ block: 'start' }));
            await snapEvidence(nurse, 'ฟอร์ม Trauma — วันเวลา สถานที่');
            await f.group('หมวกนิรภัย').scrollIntoViewIfNeeded();
            await snapEvidence(nurse, 'ฟอร์ม Trauma — ปัจจัยเสี่ยง');
            await choose(nurse, f, f.combo('ICD10 สาเหตุ (V, W, X, Y)'), 'V234 - ', 'V23.4');
            for (let n = await f.rows.count(); n > 1; n--) await f.remove(n).click();
            await choose(nurse, f, f.combo('ICD10 1'), 'S060 - ', 'S06.0');
            await choose(nurse, f, f.combo('AIS 1'), '2 - ');
            setup.note('ฟอร์ม Trauma Detail ที่กรอก', JSON.stringify(form));
            const save = main.getByRole('button', { name: /^(save )?บันทึก$/ }).filter({ visible: true }).first();
            await save.scrollIntoViewIfNeeded();
            await markEvidence(clicked(save, 'บันทึก'));
            await snapEvidence(nurse, 'ฟอร์ม Trauma — ก่อนกดบันทึก');
            await clearEvidenceMarks(nurse);
            const response = nurse.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url()), { timeout: 60_000 });
            await save.click();
            const res = await response;
            prep.formSaved = `POST …/saves → ${res.status()} · x-request-id ${res.headers()['x-request-id'] ?? '-'}`;
            setup.note('บันทึกฟอร์ม Trauma Detail', `${prep.formSaved} ${res.status() === 200 ? '' : (await res.text().catch(() => '')).slice(0, 400)}`);
            if (res.status() !== 200) {
              // dev-x 12 พ.ย. (สำรวจ): บันทึกครั้งแรกได้ 503 → กดตรวจสอบผล แล้วลองบันทึกอีก 1 ครั้ง
              await nurse.waitForTimeout(5_000);
              const check = main.getByRole('button', { name: /ตรวจสอบผลการบันทึก/ }).first();
              if (await check.isVisible().catch(() => false)) await check.click();
              await nurse.waitForTimeout(5_000);
              if (await save.isEnabled().catch(() => false)) {
                const again = nurse.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url()), { timeout: 60_000 });
                await save.click();
                const r2 = await again;
                prep.formSaved += ` · ลองซ้ำ → ${r2.status()}`;
                setup.note('บันทึกฟอร์ม Trauma Detail (ลองซ้ำ)', `${r2.status()} ${(await r2.text().catch(() => '')).slice(0, 300)}`);
              }
            }
            const savedBanner = main.getByText('บันทึกข้อมูลทางคลินิกและเชื่อมโยงกลุ่มแล้ว', { exact: true }).first();
            if (!(await savedBanner.isVisible().catch(() => false))) {
              // ภาพหน้าต่าง Nurse ตอนบันทึกไม่สำเร็จ (ภาพ Error ของ step ถ่ายจากหน้าต่าง Super_User)
              const banner = main.locator('.ant-alert').filter({ hasText: /ยังไม่ทราบผล|ไม่สำเร็จ|ตรวจสอบ/ }).first();
              await nurse.waitForTimeout(1_500);
              if (await banner.isVisible().catch(() => false)) await markEvidence(alerted(banner, `บันทึกไม่สำเร็จ · ${prep.formSaved}`));
              await snapEvidence(nurse, 'ฟอร์ม Trauma — หลังกดบันทึก (ไม่สำเร็จ)');
              await clearEvidenceMarks(nurse);
            }
            await expect(savedBanner, 'ต้องขึ้นแถบบันทึกสำเร็จ').toBeVisible({ timeout: 30_000 });
            await snapEvidence(nurse, 'ฟอร์ม Trauma — บันทึกแล้ว');
          } finally {
            await nurse.context().close();
          }
        });
        fs.writeFileSync(PREP_FILE, JSON.stringify(prep, null, 2));
      }
      if (!visit) return;

      // ---------- TC ทั้งหมดที่แผง ข้อมูล PHER+ (Super_User) ----------
      const runner = makeRunner(page);
      const { note, soft, finish } = runner;
      const p = pherPanel(page);
      const compare = (n: number, rows: CompareRow[], cols = ['Expected', 'หน้าจอ'], side: 'left' | 'right' | 'bottom' = 'right') => showCompareTable(page, `${ISSUE[n]} ${tcId(n)}`, cols, rows, { side });
      const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values.join(' | ')}`);
      let api: Record<string, unknown> = {};

      // ---------- TC-001 เปิดหน้า ----------
      await gotoVisit(page, visit);
      await page.waitForTimeout(3_000);
      await startClip(page, tcId(1));
      await soft(`${TC(1)} ขั้น 2–3 เปิด Visit → เมนูขวา ER › ${MENU} → แสดงแท็บและหัวแถบ`, async () => {
        const item = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: new RegExp(`${esc(MENU)}$`) }).first();
        await item.hover();
        await markEvidence(clicked(item, MENU));
        await snapEvidence(page, `ก่อนกด — เมนู ${MENU}`);
        await clearEvidenceMarks(page);
        const res = await openPher(page);
        note(`${TC(1)} API`, `GET /pher-plus/by-vn/${visit!.vn} → ${res?.status() ?? '-'}`);
        if (res) {
          api = (await res.json().catch(() => ({}))) as Record<string, unknown>;
          fs.writeFileSync(`.cache/3610/api-run${ENV_SUFFIX}.json`, JSON.stringify(api, null, 2));
        }
        await expect(p.section('patient')).toBeVisible({ timeout: 30_000 });
        const tab = norm(await p.tab.innerText());
        // หัวแผงเหนือส่วนที่ 1 (ตัวแก้ SBH-4078): Dev-X = <h4> ข้อความล้วน · SBH Prod = ป้ายสีฟ้ามีไอคอน → หาด้วยข้อความ · ไม่มี = แผงเริ่มที่ "1. ข้อมูลผู้ป่วย"
        const headEl = page.getByText(/^\s*ตรวจสอบส่ง PHER\+/).filter({ visible: true }).first();
        const headText = (await headEl.count()) ? norm(await headEl.innerText()) : '';
        // Expected แก้ 16 พ.ย. 2026 (ผู้ใช้ตัดสิน Pass + แก้ Expected · R235) — เดิม แท็บ "ตรวจสอบส่ง PHER+" · หัว "… (สำหรับเจ้าหน้าที่ธุรการ)"
        const TAB = 'ข้อมูล PHER+';
        const HEAD = 'ตรวจสอบส่ง PHER+';
        const rows: CompareRow[] = [
          { label: 'แท็บ', values: [TAB, tab], same: tab === TAB },
          { label: 'หัวแผง', values: [HEAD, headText ? headText : '(ไม่มีหัวแผง — แผงเริ่มที่ "1. ข้อมูลผู้ป่วย")'], same: headText === HEAD },
        ];
        await compare(1, rows, ['Expected (แก้ 16 พ.ย.)', 'หน้าจอ']);
        await markEvidence(
          expected(p.tab, rows[0].same ? `แท็บ ${TAB}` : `แท็บ ${TAB} · จริง: ${tab}`),
          headText ? expected(headEl, rows[1].same ? `หัวแผง ${HEAD}` : `หัวแผง ${HEAD} · จริง: ${headText}`) : expected(p.title('patient'), 'หัวแรกของแผง (ไม่มีหัวแผง)'),
        );
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-002 / 003 หัวส่วน ----------
      const SECTION_EXP: Record<number, { id: 'arrival' | 'trauma'; head: string; source: string }> = {
        2: { id: 'arrival', head: '2. ข้อมูลการมาโรงพยาบาลและการดูแลก่อนถึง รพ. (PHER+ ลำดับที่ 47, 56–73)', source: 'แหล่งข้อมูล: พยาบาลคัดกรอง (ER Arrival & Triage)' },
        3: { id: 'trauma', head: '3. ข้อมูลการเกิดเหตุและปัจจัยเสี่ยง Trauma Detail (PHER+ ลำดับที่ 28, 30–46, 48–55, 74–87)', source: 'แหล่งข้อมูล: พยาบาลคัดกรอง / ฟอร์ม Trauma Detail' },
      };
      for (const n of [2, 3]) {
        const e = SECTION_EXP[n];
        await startClip(page, tcId(n));
        await soft(`${TC(n)} ขั้น 3 หัวส่วนที่ ${n} + ลำดับ PHER+ + แหล่งข้อมูล`, async () => {
          await p.title(e.id).evaluate((el) => el.scrollIntoView({ block: 'start' }));
          await page.mouse.wheel(0, -60);
          const head = norm(await p.title(e.id).innerText());
          const source = await p.section(e.id).getByText(/แหล่งข้อมูล/).count();
          const rows: CompareRow[] = [
            { label: 'หัวส่วน', values: [e.head, head], same: head === e.head },
            { label: 'ป้ายแหล่งข้อมูล', values: [e.source, source ? 'มี' : '(ไม่มีป้าย)'], same: source > 0 },
          ];
          await compare(n, rows, undefined, 'bottom');
          await markEvidence(expected(p.title(e.id), rows[0].same ? 'หัวส่วน' : 'มี (PHER+ ลำดับที่ …) + ป้ายแหล่งข้อมูล · จริง: ไม่มีทั้งคู่'));
          expect(bad(rows)).toEqual([]);
        });
        await hideCompareTable(page);
      }

      // ---------- TC-004 ป้ายชื่อช่อง: รหัส field + ไอคอน (i) ----------
      await startClip(page, tcId(4));
      // ผู้ใช้ตัดสิน 12 พ.ย.: SBH-3972 ลบ badge รหัสทุกช่องโดยตั้งใจ → Pass + แก้ Expected = ป้ายชื่อช่องไม่มี [รหัส field] และไม่มีไอคอน (i)
      await soft(`${TC(4)} ขั้น 3 ป้ายชื่อช่องไม่มี [รหัส field] / ไอคอน (i) ตาม SBH-3972`, async () => {
        await p.section('patient').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        const labels = page.locator('[data-testid^="pher-plus-section-"] .ant-descriptions-item-label');
        const texts = (await labels.allInnerTexts()).map(norm);
        const withCode = texts.filter((t) => /\[[^\]]+\]/.test(t)).length;
        const icons = await page.locator('[data-testid^="pher-plus-section-"] .ant-descriptions-item-label').locator('svg, [role="img"], .anticon').count();
        const rows: CompareRow[] = [
          { label: 'ป้ายที่มี [รหัส field]', values: [`0 / ${texts.length}`, `${withCode} / ${texts.length} (เช่น "${texts[0]}" · "${texts[1]}" · "${texts[2]}")`], same: texts.length > 0 && withCode === 0 },
          { label: 'ไอคอน (i) ที่ป้าย', values: ['0', `${icons}`], same: icons === 0 },
        ];
        await compare(4, rows, ['Expected (แก้ตาม SBH-3972)', 'หน้าจอ'], 'bottom');
        await markEvidence(expected(p.title('patient'), `ป้ายชื่อช่องไม่มี [รหัส] / (i) · ${withCode} จาก ${texts.length} ป้าย`), p.label('patient', 'HN'), p.label('patient', 'เลขบัตรประชาชน'), p.label('patient', 'สัญชาติ'), p.label('patient', 'เบอร์โทรศัพท์'));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-005 ค่า "รหัส - ชื่อ" ----------
      await startClip(page, tcId(5));
      await soft(`${TC(5)} ขั้น 3 ค่าในช่องแบบเลือกแสดง "รหัส - ชื่อ"`, async () => {
        const fields: ['patient' | 'arrival', string][] = [['patient', 'สัญชาติ'], ['patient', 'ประเภทที่อยู่'], ['patient', 'รหัสอาชีพ'], ['patient', 'สิทธิการรักษา 1'], ['arrival', 'ประเภทการมาโรงพยาบาล']];
        const rows: CompareRow[] = [];
        for (const [id, name] of fields) {
          const v = await p.read(id, name);
          rows.push({ label: name, values: ['รหัส - ชื่อ', show(v)], same: /^\S+ - \S/.test(v) });
        }
        await p.section('patient').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await compare(5, rows, undefined, 'bottom');
        // retest 16 พ.ย. (SBH-4078): API ส่ง labels มาแล้ว → ป้ายตามผลจริง
        const fmtBad = bad(rows).length;
        await markEvidence(expected(p.title('patient'), fmtBad ? `"รหัส - ชื่อ" · จริง: ไม่ตรง ${fmtBad} ช่อง (${rows.filter((r) => !r.same).map((r) => r.values[1]).join(' · ')})` : `"รหัส - ชื่อ" ครบ ${rows.length} ช่อง`), ...fields.map(([id, name]) => p.value(id, name)));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-006 อายุ / วันเกิด ----------
      await startClip(page, tcId(6));
      await soft(`${TC(6)} ขั้น 2–3 วันเกิด (แทนอายุ) ตรงกับหน้า Visit`, async () => {
        // หัวผู้ป่วย: "วันเกิด 15 ม.ค. 2533 (36 ปี 9 เดือน 28 วัน)" — วันที่กับอายุอยู่คนละ element → จับกล่องที่มีทั้งคู่ (ไม่นับตารางเทียบที่สคริปต์วาด)
        const headerAge = page.locator('div:not([data-compare-overlay] *):not([data-compare-overlay]), span:not([data-compare-overlay] *)').filter({ hasText: /\d{1,2} \S+\. \d{4}/ }).filter({ hasText: /\(\d+ ปี \d+ เดือน \d+ วัน\)/ }).last();
        const headerText = norm(await headerAge.innerText());
        const dob = await p.read('patient', 'วันเกิด');
        const age = await p.label('patient', 'อายุ').count();
        // หัว Visit: "15 ม.ค. 2533 (36 ปี …)" · แผง: "15/01/2533"
        const [d, m, y] = dob.split('/');
        const TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
        const dobAsHeader = d && m && y ? `${Number(d)} ${TH_MONTH[Number(m) - 1]} ${y}` : dob;
        const rows: CompareRow[] = [
          { label: 'ช่องอายุ ปี / เดือน / วัน', values: ['มีช่องอายุ', age ? 'มี' : '(ไม่มี — แสดงวันเกิดแทน)'], same: true, result: age ? '✓' : 'ผู้ใช้ยอมรับวันเกิด' },
          { label: 'วันเกิด', values: [headerText, show(dob)], same: headerText.includes(dobAsHeader) },
        ];
        await p.section('patient').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await compare(6, rows, ['หน้า Visit (หัวผู้ป่วย)', 'แผง PHER+'], 'bottom');
        await markEvidence(expected(headerAge, 'วันเกิดหน้า Visit'), expected(p.value('patient', 'วันเกิด'), `วันเกิด ${dob}`));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-007 ทะเบียน ----------
      await startClip(page, tcId(7));
      await soft(`${TC(7)} ขั้น 2–3 สัญชาติ อาชีพ เบอร์ ที่อยู่ ตรงทะเบียน`, async () => {
        const r = prep.registry;
        const code = (s: string) => s.split(' - ')[0]?.trim() ?? s;
        const name = (s: string) => s.split(' - ').slice(1).join(' - ').trim() || s;
        const got = {
          nation: await p.read('patient', 'สัญชาติ'),
          occ: await p.read('patient', 'รหัสอาชีพ'),
          occT: await p.read('patient', 'ขยายอาชีพ'),
          tel: await p.read('patient', 'เบอร์โทรศัพท์'),
          changwat: await p.read('patient', 'จังหวัด'),
          ampur: await p.read('patient', 'อำเภอ'),
          tambon: await p.read('patient', 'ตำบล'),
          house: await p.read('patient', 'บ้านเลขที่'),
        };
        const has = (v: string, ...want: string[]) => v !== '' && want.some((w) => w && (v.includes(w) || w.includes(v)));
        const rows: CompareRow[] = [
          { label: 'สัญชาติ', values: [r.nationality, show(got.nation)], same: has(got.nation, code(r.nationality), name(r.nationality)) },
          { label: 'รหัสอาชีพ', values: [r.occupation, show(got.occ)], same: has(got.occ, code(r.occupation), name(r.occupation)) },
          // ทะเบียนไม่มีข้อความขยายอาชีพ (occu_t ว่าง) → แผงแสดง "-" ได้ · ไม่ใช่ข้อที่ TC ตรวจ
          { label: 'ขยายอาชีพ', values: ['(ทะเบียนไม่มีข้อความขยาย)', show(got.occT)], same: true, result: 'ดูประกอบ' },
          { label: 'เบอร์โทรศัพท์', values: [r.phone, show(got.tel)], same: got.tel.replace(/\D/g, '').endsWith(r.phone.replace(/\D/g, '').slice(1)) },
          { label: 'จังหวัด', values: [r.location.state, show(got.changwat)], same: has(got.changwat, r.location.state) || /^\d{2}$/.test(got.changwat) },
          { label: 'อำเภอ', values: [r.location.district, show(got.ampur)], same: has(got.ampur, r.location.district) || /^\d{2,4}$/.test(got.ampur) },
          { label: 'ตำบล', values: [r.location.city, show(got.tambon)], same: has(got.tambon, r.location.city) || /^\d{2,6}$/.test(got.tambon) },
          { label: 'บ้านเลขที่', values: [r.houseNo, show(got.house)], same: got.house.includes(r.houseNo) },
        ];
        // SBH Prod: ทะเบียนแยกช่องหมู่ (API moo) — แผงไม่มีช่องหมู่ → แสดงไว้ประกอบ ไม่นับผ่าน / ไม่ผ่าน
        const moo = (api.address as Record<string, string> | undefined)?.moo ?? '';
        if (moo && !new RegExp(`หมู่\\s*${esc(moo)}`).test(got.house)) rows.push({ label: 'หมู่ (API moo)', values: [moo, '(แผงไม่มีช่องหมู่)'], same: true, result: 'ดูประกอบ' });
        await p.section('patient').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await compare(7, rows, ['ทะเบียน (กรอกที่เวชระเบียน)', 'แผง PHER+'], 'bottom');
        const badRows = rows.filter((x) => !x.same).map((x) => `${x.label} ${x.values[0]} · จริง: ${x.values[1]}`).join(' / ');
        await markEvidence(expected(p.title('patient'), badRows || 'ตรงทะเบียนทุกช่อง'), ...['สัญชาติ', 'รหัสอาชีพ', 'ขยายอาชีพ', 'เบอร์โทรศัพท์', 'จังหวัด', 'อำเภอ', 'ตำบล', 'บ้านเลขที่'].map((n) => p.value('patient', n)));
        await holdForClip(page, 3_000); // Sub Agent Prod 16 พ.ย.: คลิป TC-007 กรอบอยู่ 1.2 วินาที (P3)
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-008 สิทธิการรักษา 1 ----------
      await startClip(page, tcId(8));
      await soft(`${TC(8)} ขั้น 2–3 สิทธิการรักษา 1 ตรงกับสิทธิ์หลักของ Visit`, async () => {
        const right = page.getByText(/^สิทธิ\s+\S+/).first();
        const visitRight = norm(await right.innerText()).replace(/^สิทธิ\s*/, '');
        const pttype = await p.read('patient', 'สิทธิการรักษา 1');
        const rows: CompareRow[] = [{ label: 'สิทธิการรักษา 1', values: [`สิทธิ ${visitRight}`, show(pttype)], same: pttype !== '' && (pttype === visitRight || pttype.startsWith(visitRight)) }];
        await p.section('patient').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await compare(8, rows, ['หน้า Visit', 'แผง PHER+'], 'bottom');
        await markEvidence(expected(right, `สิทธิ Visit ${visitRight}`), expected(p.value('patient', 'สิทธิการรักษา 1'), `สิทธิ 1 = ${show(pttype)}`));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-009 การมาโรงพยาบาลจากคัดกรอง ----------
      await startClip(page, tcId(9));
      await soft(`${TC(9)} ขั้น 2–3 ประเภทการมา ผู้นำส่ง ระดับชุด ตรงคัดกรอง ER`, async () => {
        const a = prep.arrival;
        const got = { pmi: await p.read('arrival', 'ประเภทการมาโรงพยาบาล'), atohosp: await p.read('arrival', 'ผู้นำส่ง'), atohospT: await p.read('arrival', 'ชื่อผู้นำส่ง / หน่วยงาน / มูลนิธิ'), ems: await p.read('arrival', 'ระดับชุดปฏิบัติการฉุกเฉิน') };
        const code = (s: string) => s.split(' - ')[0]?.trim();
        const rows: CompareRow[] = [
          // Expected: Walk-in / EMS → "2" · Refer → "3" (retest 16 พ.ย. เช็ครหัสตรงตัว)
          { label: 'ประเภทการมาโรงพยาบาล', values: [`วิธีการมาถึง ${a.method} → ${/refer/i.test(a.method) ? '3' : '2'}`, show(got.pmi)], same: got.pmi.split(' - ')[0]?.trim() === (/refer/i.test(a.method) ? '3' : '2') },
          { label: 'ผู้นำส่ง', values: [a.escort, show(got.atohosp)], same: got.atohosp !== '' && got.atohosp !== '-' && (a.escort.includes(got.atohosp) || got.atohosp.startsWith(code(a.escort) ?? '#')) },
          { label: 'ชื่อผู้นำส่ง / หน่วยงาน', values: [a.transporter, show(got.atohospT)], same: got.atohospT === a.transporter },
          { label: 'ระดับชุดปฏิบัติการฉุกเฉิน', values: [a.level || 'ALS', show(got.ems)], same: got.ems !== '' && got.ems !== '-' },
        ];
        await p.section('arrival').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await compare(9, rows, ['คัดกรอง ER (ER Arrival)', 'แผง PHER+'], 'bottom');
        const badRows = rows.filter((x) => !x.same).map((x) => `${x.label} ${x.values[0]} · จริง: ${x.values[1]}`).join(' / ');
        await markEvidence(expected(p.title('arrival'), badRows || 'ตรงคัดกรองทุกช่อง'), ...['ประเภทการมาโรงพยาบาล', 'ผู้นำส่ง', 'ชื่อผู้นำส่ง / หน่วยงาน / มูลนิธิ', 'ระดับชุดปฏิบัติการฉุกเฉิน'].map((n) => p.value('arrival', n)));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      /** ฟอร์ม Trauma Detail บันทึกไม่ได้ (ส่วนที่ 3 = "ยังไม่มีฟอร์ม Trauma Detail") → ตีกรอบส่วนที่ 3 (+ แถวของ TC ถ้าให้มา) แล้วหยุด TC นั้นด้วยเหตุผลชัด */
      const requireTrauma = async (n: number, cells: Locator[] = []) => {
        if (!(await p.traumaEmpty.isVisible().catch(() => false))) return;
        await (cells[0] ?? p.section('trauma')).evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await page.mouse.wheel(0, -80);
        await compare(n, [{ label: 'ส่วนที่ 3', values: ['มีข้อมูลจากฟอร์ม Trauma Detail', 'ยังไม่มีฟอร์ม Trauma Detail'], same: false }, { label: 'บันทึกฟอร์ม (Nurse)', values: ['200', prep.formSaved || '-'], same: false }], ['ต้องเป็น', 'จริง'], 'bottom');
        await markEvidence(...cells, expected(p.traumaEmpty, 'มีข้อมูลจากฟอร์ม · จริง: ยังไม่มีฟอร์ม Trauma Detail'));
        throw new Error(`ตรวจไม่ได้ — ส่วนที่ 3 แสดง "ยังไม่มีฟอร์ม Trauma Detail" เพราะบันทึกฟอร์มไม่สำเร็จ (${prep.formSaved || '-'})`);
      };

      // ---------- TC-010 การดูแลระหว่างนำส่ง ----------
      const formIs = (want: string | undefined, got: string) => !!want && got !== '' && (got === want || got.startsWith(want.split(' - ')[0] + ' -') || got === want.split(' - ')[0]);
      await startClip(page, tcId(10));
      await soft(`${TC(10)} ขั้น 2–3 การดูแลระหว่างนำส่ง 5 หัวข้อ + รายละเอียด ตรงฟอร์ม`, async () => {
        await requireTrauma(10, ['ดูแลทางหายใจ', 'รายละเอียดดูแลทางหายใจ', 'ห้ามเลือด', 'รายละเอียดห้ามเลือด', 'Splint/Slap C-Spine', 'รายละเอียด Splint/Slap C-Spine', 'Splint/Slap อื่นๆ', 'รายละเอียด Splint/Slap อื่นๆ', 'IV Fluid', 'รายละเอียด IV Fluid'].map((n) => p.value('arrival', n)));
        const items: [string, string][] = [['ดูแลทางหายใจ', 'ดูแลการหายใจ'], ['ห้ามเลือด', 'ห้ามเลือด'], ['Splint/Slap C-Spine', 'Splint/Slap C-Spine'], ['Splint/Slap อื่นๆ', 'Splint/Slap อื่นๆ'], ['IV Fluid', 'IV Fluid']];
        const rows: CompareRow[] = [];
        for (const [panelName, formName] of items) {
          const v = await p.read('arrival', panelName);
          rows.push({ label: panelName, values: [prep.form[formName] ?? '-', show(v)], same: formIs(prep.form[formName], v) });
        }
        const detail = await p.read('arrival', 'รายละเอียดดูแลทางหายใจ');
        rows.push({ label: 'รายละเอียดดูแลทางหายใจ', values: [prep.form['รายละเอียดดูแลทางหายใจ'] ?? '-', show(detail)], same: detail === prep.form['รายละเอียดดูแลทางหายใจ'] });
        await p.cell('arrival', 'ดูแลทางหายใจ').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await page.mouse.wheel(0, -120);
        await compare(10, rows, ['ฟอร์ม Trauma Detail (Nurse)', 'แผง PHER+'], 'bottom');
        await markEvidence(expected(p.title('arrival'), bad(rows).length ? 'การดูแลระหว่างนำส่งตรงฟอร์ม · จริง: ไม่ตรงบางช่อง' : 'การดูแลระหว่างนำส่ง 5 หัวข้อ + รายละเอียด ตรงฟอร์ม'), ...items.map(([n]) => p.value('arrival', n)), p.value('arrival', 'รายละเอียดดูแลทางหายใจ'));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-011 วันเวลาเกิดเหตุ / มาถึง ----------
      const thDate = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-'); return [`${d}/${m}/${Number(y) + 543}`, `${d}/${m}/${y}`]; };
      await startClip(page, tcId(11));
      await soft(`${TC(11)} ขั้น 2–3 วันเวลาเกิดเหตุ / มาถึง รพ. ตรงฟอร์ม`, async () => {
        await requireTrauma(11, [p.title('trauma')]);
        const inj = prep.form['วันเวลาที่เกิดเหตุ'] ?? '';
        const arr = prep.form['วันเวลาที่มาถึง รพ.'] ?? '';
        const got = { adate: await p.read('trauma', 'วันที่เกิดเหตุ'), atime: await p.read('trauma', 'เวลาเกิดเหตุ'), hdate: await p.read('trauma', 'วันที่มาถึง รพ.'), htime: await p.read('trauma', 'เวลาที่มาถึง รพ.') };
        const rows: CompareRow[] = [
          { label: 'วันที่เกิดเหตุ', values: [thDate(inj)[0], show(got.adate)], same: thDate(inj).includes(got.adate) },
          { label: 'เวลาเกิดเหตุ', values: [inj.slice(11, 16), show(got.atime)], same: got.atime.startsWith(inj.slice(11, 16)) || got.atime.replace(':', '').startsWith(inj.slice(11, 16).replace(':', '')) },
          { label: 'วันที่มาถึง รพ.', values: [thDate(arr)[0], show(got.hdate)], same: thDate(arr).includes(got.hdate) },
          { label: 'เวลาที่มาถึง รพ.', values: [arr.slice(11, 16), show(got.htime)], same: got.htime.startsWith(arr.slice(11, 16)) || got.htime.replace(':', '').startsWith(arr.slice(11, 16).replace(':', '')) },
        ];
        await p.section('trauma').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await compare(11, rows, ['ฟอร์ม Trauma Detail (Nurse)', 'แผง PHER+'], 'bottom');
        await markEvidence(expected(p.title('trauma'), bad(rows).length ? 'วันเวลาตรงฟอร์ม · จริง: ไม่ตรงบางช่อง' : `เกิดเหตุ ${got.adate} ${got.atime} · มาถึง ${got.hdate} ${got.htime}`), ...['วันที่เกิดเหตุ', 'เวลาเกิดเหตุ', 'วันที่มาถึง รพ.', 'เวลาที่มาถึง รพ.'].map((n) => p.value('trauma', n)));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-012 สถานที่เกิดเหตุ ----------
      await startClip(page, tcId(12));
      await soft(`${TC(12)} ขั้น 2–3 จังหวัด อำเภอ ตำบล ที่เกิดเหตุ ตรงฟอร์ม`, async () => {
        await requireTrauma(12, [p.title('trauma')]);
        const pairs: [string, string, string][] = [['จังหวัดที่เกิดเหตุ', 'จังหวัดที่เกิดเหตุ', 'สระบุรี'], ['อำเภอที่เกิดเหตุ', 'อำเภอที่เกิดเหตุ', 'เมืองสระบุรี'], ['ตำบลที่เกิดเหตุ', 'ตำบลที่เกิดเหตุ', 'ปากเพรียว']];
        const rows: CompareRow[] = [];
        for (const [panelName, formName, word] of pairs) {
          const v = await p.read('trauma', panelName);
          rows.push({ label: panelName, values: [prep.form[formName] ?? word, show(v)], same: v.includes(word) || formIs(prep.form[formName], v) });
        }
        await p.cell('trauma', 'จังหวัดที่เกิดเหตุ').evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await compare(12, rows, ['ฟอร์ม Trauma Detail (Nurse)', 'แผง PHER+'], 'bottom');
        await markEvidence(expected(p.title('trauma'), bad(rows).length ? 'สถานที่เกิดเหตุตรงฟอร์ม · จริง: ไม่ตรงบางช่อง' : 'จังหวัด / อำเภอ / ตำบล ตรงฟอร์ม'), ...pairs.map(([n]) => p.value('trauma', n)));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-013 ปัจจัยเสี่ยง ----------
      await startClip(page, tcId(13));
      await soft(`${TC(13)} ขั้น 2–3 แอลกอฮอล์ เข็มขัด หมวก โทรศัพท์ ตรงฟอร์ม`, async () => {
        await requireTrauma(13, [p.title('trauma')]);
        const names = ['แอลกอฮอล์ผู้บาดเจ็บ', 'เข็มขัดนิรภัย', 'หมวกนิรภัย', 'โทรศัพท์'];
        const rows: CompareRow[] = [];
        for (const n of names) {
          const v = await p.read('trauma', n);
          const want = prep.form[n] ?? '';
          // retest 12 พ.ย. 14:25: แผงแสดงชื่อตัวเลือกเป็นภาษาอังกฤษ (labels ของ API) ขณะที่ฟอร์มเป็นไทย → เทียบความหมาย ไม่เทียบตัวอักษร
          const EN: Record<string, string> = { ใช้: 'Used', ไม่ใช้: 'Not used', 'ใช้ Belt': 'Seat belt used', ไม่ทราบ: 'Unknown' };
          const same = want !== '' && (new RegExp(`(^|- )${esc(want)}$`).test(v) || (!!EN[want] && new RegExp(`- ${esc(EN[want])}$`).test(v)));
          rows.push({ label: n, values: [want, show(v)], same, result: same && !v.endsWith(want) ? '✓ ตรง (ชื่ออังกฤษ)' : undefined });
        }
        // ตารางเทียบด้านล่างบังแถวโทรศัพท์ (retest 12 พ.ย. · แผงเลื่อนต่อไม่ได้) → ตีกรอบ 4 ช่องแล้วถ่ายภาพก่อนขึ้นตาราง
        await p.cell('trauma', 'แอลกอฮอล์ผู้บาดเจ็บ').evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await markEvidence(expected(p.title('trauma'), 'ปัจจัยเสี่ยง 4 ช่องในแผง'), ...names.map((n) => p.value('trauma', n)));
        await snapEvidence(page, 'TC-013 ค่าปัจจัยเสี่ยงในแผง');
        await clearEvidenceMarks(page);
        await compare(13, rows, ['ฟอร์ม Trauma Detail (Nurse)', 'แผง PHER+'], 'bottom');
        await markEvidence(expected(p.title('trauma'), bad(rows).length ? 'ปัจจัยเสี่ยงตรงฟอร์ม · จริง: ไม่ตรงบางช่อง' : 'ปัจจัยเสี่ยงตรงฟอร์ม (แผงแสดงชื่อเป็นอังกฤษ)'), ...names.map((n) => p.value('trauma', n)));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-014 อุบัติเหตุหมู่ ----------
      await startClip(page, tcId(14));
      // ผู้ใช้ตัดสิน 16 พ.ย. (Retest SBH-4078): Pass + แก้ Expected = ส่วนที่ 2 แสดง "0 - ไม่ใช่ Mass Casualty" (รหัส - ชื่อ) ตาม Visit
      // (Expected เดิม: ส่วนที่ 3 แสดง "ไม่เป็นอุบัติเหตุหมู่ (รหัส 0)")
      await soft(`${TC(14)} ขั้น 3 อุบัติเหตุหมู่ = 0 - ไม่ใช่ Mass Casualty ตาม Visit`, async () => {
        const inArrival = await p.label('arrival', 'อุบัติเหตุหมู่ (จาก Visit)').count();
        const sectionName = inArrival ? 'arrival' : 'trauma';
        const v = await p.read(sectionName, 'อุบัติเหตุหมู่ (จาก Visit)');
        const visitMc = String((api.service as Record<string, string> | undefined)?.mass_casualty ?? '?');
        const rows: CompareRow[] = [
          { label: 'ค่า', values: ['0 - ไม่ใช่ Mass Casualty', show(v)], same: v === '0 - ไม่ใช่ Mass Casualty' },
          { label: 'รหัสตาม Visit (API mass_casualty)', values: ['0', visitMc], same: visitMc === '0' && v.startsWith(`${visitMc} -`) },
          { label: 'อยู่ในส่วน', values: ['ส่วนที่ 2', inArrival ? 'ส่วนที่ 2' : 'ส่วนที่ 3'], same: inArrival > 0 },
        ];
        await p.cell(sectionName, 'อุบัติเหตุหมู่ (จาก Visit)').evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await compare(14, rows, ['Expected (แก้ 16 พ.ย.)', 'หน้าจอ'], 'bottom');
        await markEvidence(expected(p.value(sectionName, 'อุบัติเหตุหมู่ (จาก Visit)'), rows[0].same ? 'ไม่ใช่ Mass Casualty (0)' : `0 - ไม่ใช่ Mass Casualty · จริง: ${show(v)}`), p.label(sectionName, 'อุบัติเหตุหมู่ (จาก Visit)'));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);

      // ---------- TC-015 สิทธิ 2 / 3 ว่าง ----------
      await startClip(page, tcId(15));
      await soft(`${TC(15)} ขั้น 3 สิทธิการรักษา 2 / 3 ว่าง แสดง - ไม่มีค่าเติมเอง (SBH-3972)`, async () => {
        const v2 = await p.read('patient', 'สิทธิการรักษา 2');
        const v3 = await p.read('patient', 'สิทธิการรักษา 3');
        const rows: CompareRow[] = [
          { label: 'สิทธิการรักษา 2', values: ['-', show(v2)], same: v2 === '-' },
          { label: 'สิทธิการรักษา 3', values: ['-', show(v3)], same: v3 === '-' },
          { label: 'ไม่มีค่าเติมมาเอง (API pttype2 / pttype3)', values: ['ว่าง', JSON.stringify([(api.service as Record<string, string> | undefined)?.pttype2 ?? '?', (api.service as Record<string, string> | undefined)?.pttype3 ?? '?'])], same: !(api.service as Record<string, string> | undefined)?.pttype2 && !(api.service as Record<string, string> | undefined)?.pttype3 },
        ];
        await p.section('patient').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await compare(15, rows, ['Expected (แก้ตาม SBH-3972)', 'หน้าจอ'], 'bottom');
        await markEvidence(expected(p.title('patient'), `สิทธิ 2 / 3 ว่าง แสดง "-" · จริง: ${show(v2)} / ${show(v3)}`), p.value('patient', 'สิทธิการรักษา 2'), p.value('patient', 'สิทธิการรักษา 3'));
        await holdForClip(page, 3_000); // Sub Agent Prod 16 พ.ย.: กรอบ + ตารางอยู่พร้อมกันไม่ถึง 1.2 วินาที
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
      await holdForClip(page, 1_500);
      await startClip(page, 'after');

      // จดค่าทุกช่องของแผงไว้ประกอบผล
      const all: string[] = [];
      for (const id of ['patient', 'arrival', 'trauma'] as const) {
        const labels = (await p.section(id).locator('.ant-descriptions-item-label').allInnerTexts()).map(norm);
        for (const l of labels) all.push(`${id}.${l}=${await p.read(id, l)}`);
      }
      fs.writeFileSync(`.cache/3610/panel-run${ENV_SUFFIX}.txt`, all.join('\n'));
      note('ค่าทุกช่องในแผง', all.join(' | ').slice(0, 3000));
      finish();
    },
  );

  test('ปิด Visit ของผู้ป่วยใน SBH3610_CLOSE ที่การเงิน (SBH Prod ท้ายงาน)', { tag: ['@SBH-3610-CLOSE'] }, async ({ page }) => {
    const [hn, vn] = (process.env.SBH3610_CLOSE ?? '').split(',');
    test.skip(!hn || !vn, 'ต้องใส่ SBH3610_CLOSE=<HN>,<VN>');
    const closed = await closeVisitAtCashier(page, hn, vn);
    console.log(`    ปิด Visit HN ${hn} · ${vn}: ${closed.result}`);
  });
});
