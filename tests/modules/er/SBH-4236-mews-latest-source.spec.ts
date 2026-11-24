import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, type ErVisit } from '../../../helpers/functions/er';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm, type VitalSigns } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { recordNotices } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';

// SBH-4236 [ER][Form] MEWS - ตัด dropdown เลือกชุดสัญญาณชีพ / แหล่ง GCS และคำนวณจากข้อมูลล่าสุดเสมอ (In Review · ไม่มี TC)
// Recheck บน SBH Prod (16 พ.ย. 2026) — ผู้ใช้อนุญาต "สร้าง AUTO 1 ราย แล้วปิด Visit" · ลงผล Comment ในการ์ด
// ไฟล์ฟอร์ม /emr-form-artifacts/mews-general-v1.js รุ่นเก่า (Dev-X 11 พ.ย.) มี select[data-source="vitals"] "ชุดข้อมูลสัญญาณชีพ / Vital signs round" ·
//   select[data-source="gcs"] "แหล่ง GCS / GCS source" · .mews-v3__recalculate "คำนวณใหม่ / Recalculate" — รุ่น Prod 16 พ.ย. 17:53 เหลือ select AVPU ตัวเดียว
// ขั้นตอน: ผู้ป่วย AUTO ใหม่ → คัดกรองรอบ 1 (VS ปกติ · GCS E4V5M6) → คัดกรองซ้ำ (= สัญญาณชีพ / GCS มากกว่า 1 ชุด)
//   ข้อ 1 ฟอร์มคัดกรองครั้งใหม่: MEWS ไม่มี dropdown ชุดสัญญาณชีพ / แหล่ง GCS
//   ข้อ 2 กรอก VS รอบ 2 + GCS E3V4M6 → MEWS คำนวณใหม่ทันทีจากค่าล่าสุด ไม่มีปุ่ม Recalculate · AVPU "คำนวณ GCS" ใช้ GCS ล่าสุด → บันทึก
//   ข้อ 3 ER Physician Note: MEWS ไม่มี dropdown และใช้ค่ารอบ 2 → แก้ PR ใน Vital signs ของฟอร์มแพทย์ → MEWS เปลี่ยนทันที (ไม่บันทึกฟอร์มแพทย์)
// ทำต่อรายเดิม SBH4236_VISIT=HN,VN,EN (ข้ามการสร้าง + คัดกรองทั้ง 2 รอบ → ทำเฉพาะข้อ 3) · SBH4236_KEEP=1 = ไม่ปิด Visit
// รัน: npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-4236( |$)"

const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-4236' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const TRIAGE_SAVED = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';
const STATE_FILE = path.join('.cache', 'SBH-4236', `visit-${SYSTEM}.json`); // แยกต่อระบบ (Retest 17 พ.ย. รัน Dev-X + Prod)
/** สัญญาณชีพของการคัดกรองซ้ำ — คะแนน SBP 1 · PR 1 · RR 2 · Temp 2 (ต่างจากรอบ 1 ที่ได้ RR 1 และรอบ 2 ของรันแรกที่ได้ 1/2/2/0) */
const VITALS_R2: VitalSigns = { systolic: '85', diastolic: '55', pr: '105', rr: '26', temp: '38.6', spo2: '96', painScore: '3' };
const R2 = { sbp: 85, pr: 105, rr: 26, temp: 38.6 };
// GCS ต่ำ ให้ AVPU ที่ "คำนวณ GCS" ต่างจากรอบก่อน (GCS 15 / 13 = A 0) — รันแรก 16 พ.ย. พบว่า "(n)" ในตัวเลือก = คะแนน AVPU ไม่ใช่เลข GCS
const GCS_R2 = { 'Eye Opening (E)': '2', 'Verbal Response (V)': '2', 'Motor Response (M)': '4' }; // = 8
const GCS_R2_TOTAL = 8;
const GCS_R2_AVPU = 3; // คะแนน AVPU ของ "คำนวณ GCS" เมื่อ GCS 8
const PN_PR = '80'; // แก้ PR ในฟอร์มแพทย์ → คะแนน PR 2 → 0

/** คะแนน MEWS ของ 4 ค่า (กฎจาก screens/er.md — ฟอร์มคัดกรอง) */
function mewsParts(v: { sbp: number; pr: number; rr: number; temp: number }) {
  const sbp = v.sbp < 70 ? 3 : v.sbp <= 80 ? 2 : v.sbp <= 100 ? 1 : v.sbp >= 200 ? 2 : 0;
  const pr = v.pr < 40 ? 2 : v.pr <= 50 ? 1 : v.pr <= 100 ? 0 : v.pr <= 110 ? 1 : v.pr <= 129 ? 2 : 3;
  const rr = v.rr < 9 ? 2 : v.rr <= 14 ? 0 : v.rr <= 20 ? 1 : v.rr <= 29 ? 2 : 3;
  const temp = v.temp < 35 || v.temp >= 38.5 ? 2 : 0;
  return { sbp, pr, rr, temp };
}

const mewsIn = (scope: Locator) => scope.locator('mews-general-v1').first();
const status = (m: Locator) => m.getByTestId('mews-status').first();
/** สิ่งที่การ์ดให้ตัดออก + สิ่งที่ต้องเหลือ (อ่านทะลุ shadow DOM ด้วย CSS ของ Playwright) */
async function inspectMews(m: Locator) {
  await m.scrollIntoViewIfNeeded().catch(() => undefined);
  await expect(m.getByText(/กำลังโหลดข้อมูลต้นทาง|Loading sources/)).toHaveCount(0, { timeout: 45_000 }).catch(() => undefined);
  const text = norm(await m.evaluate((root) => {
    const out: string[] = [];
    const walk = (s: Element | ShadowRoot) => {
      for (const el of Array.from(s.children)) {
        for (const c of Array.from(el.childNodes)) if (c.nodeType === 3 && c.textContent?.trim()) out.push(c.textContent.trim());
        if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!);
        walk(el);
      }
    };
    if ((root as HTMLElement).shadowRoot) walk((root as HTMLElement).shadowRoot!);
    walk(root);
    return out.join(' ');
  }).catch(() => ''));
  const avpu = m.locator('select[data-mews-avpu]').first();
  const avpuText = norm(await avpu.evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.textContent ?? '').catch(() => ''));
  return {
    selects: await m.locator('select').count(),
    vitalsDropdown: await m.locator('select[data-source="vitals"]').count(),
    gcsDropdown: await m.locator('select[data-source="gcs"]').count(),
    sourceLabels: await m.locator('.mews-v3__source').count(),
    recalc: await m.locator('.mews-v3__recalculate').count(),
    // เฉพาะคำของปุ่ม / แถบ — Dev-X 18 พ.ย. เดิมนับ "Vital signs round / GCS source" รวม แถว Recalculate จึงขึ้น "แสดง" ทั้งที่จอไม่มีปุ่ม
    sourceChanged: /Source changed|Recalculate/i.test(text),
    status: norm(await status(m).innerText().catch(() => '')),
    avpu,
    avpuText,
    text,
  };
}
type Seen = Awaited<ReturnType<typeof inspectMews>>;
const noDropdownRows = (s: Seen): CompareRow[] => [
  { label: 'dropdown ชุดสัญญาณชีพ (Vital signs round)', values: ['ไม่แสดง', s.vitalsDropdown ? `แสดง ${s.vitalsDropdown}` : 'ไม่แสดง'], same: s.vitalsDropdown === 0 },
  { label: 'dropdown แหล่ง GCS (GCS source)', values: ['ไม่แสดง', s.gcsDropdown ? `แสดง ${s.gcsDropdown}` : 'ไม่แสดง'], same: s.gcsDropdown === 0 },
  { label: 'dropdown ใน MEWS ทั้งหมด', values: ['1 (AVPU)', String(s.selects)], same: s.selects === 1 },
  { label: 'ปุ่ม Recalculate / Source changed', values: ['ไม่แสดง', s.recalc || s.sourceChanged ? 'แสดง' : 'ไม่แสดง'], same: !s.recalc && !s.sourceChanged },
];
/** ตัวเลขในผล MEWS "MEWS = n (SBP:a, PR:b, RR:c, Temp:d, AVPU:e)" */
const parse = (st: string) => {
  const n = (k: string) => Number(st.match(new RegExp(`${k}\\s*:\\s*(\\d+)`))?.[1] ?? NaN);
  return { total: Number(st.match(/MEWS\s*=?\s*(\d+)/)?.[1] ?? NaN), sbp: n('SBP'), pr: n('PR'), rr: n('RR'), temp: n('Temp'), avpu: n('AVPU') };
};

async function pickGcs(panel: Locator, gcs: Record<string, string>) {
  for (const [name, score] of Object.entries(gcs)) {
    const select = panel.getByRole('combobox', { name }).first();
    const label = (await select.locator('option').allTextContents()).find((t) => t.startsWith(`${score} `));
    if (!label) throw new Error(`ไม่เจอตัวเลือก GCS ${name} คะแนน ${score}`);
    await select.selectOption({ label });
  }
}

/**
 * บันทึกฟอร์มคัดกรองครั้งใหม่ → รอ POST …/saves ของฟอร์มนี้
 * ไม่ใช้ saveErTriageForm: หน้า Visit ของ user1 มีแผง ER Physician Note อยู่ด้วย และหลังคัดกรองซ้ำแผงแพทย์ขึ้น
 * "ร่างล่าสุดยังไม่ถูกเก็บถาวร … ลองเก็บร่างอีกครั้ง" → helper กดปุ่มของแผงแพทย์วนจนเทสหมดเวลา (รันแรก 16 พ.ย. ค้าง 40 นาที ทั้งที่คัดกรองบันทึกแล้ว)
 */
async function saveRetriage(page: Page, en: string) {
  const panel = erTriagePanel(page);
  await expect(panel.getByText(/กำลังโหลดข้อมูลต้นทาง|Loading sources/)).toHaveCount(0, { timeout: 45_000 });
  await page.waitForTimeout(3_000); // ให้ร่างของช่องที่เพิ่งกรอกเก็บเสร็จ
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url()), { timeout: 150_000 });
  await erTriageSaveButton(page).click();
  const res = await saved;
  expect(res.status(), `บันทึกคัดกรองซ้ำ ${en} → ${res.status()} ${(await res.text().catch(() => '')).slice(0, 200)}`).toBeLessThan(300);
  // คัดกรองซ้ำ: POST triage-assessments (kind reassessment) เกิดตอนกดปุ่ม "คัดกรองซ้ำ" ไม่ใช่ตอนบันทึก (รันที่ 3 16 พ.ย. รอ 150 วิไม่มา) → รอร่าง / คำสั่งตามหลังให้นิ่ง 10 วิ
  await page.waitForTimeout(10_000);
  return `saves ${res.status()}`;
}

/**
 * หลัง POST saves แอปยังต้องส่ง POST …/triage-assessments (ประวัติการคัดกรอง) + PATCH …/triage-result (โซน) —
 * รันที่ 2 (16 พ.ย.) เปลี่ยนหน้า 3 วิหลัง saves → Timeline มี ER_REASSESSMENT แต่ triage-assessments / ประวัติการคัดกรองไม่มีรอบนั้น
 */
function triageAnchors(page: Page, en: string): Promise<string> {
  const wait = (method: string, suffix: string) => page
    .waitForResponse((r) => r.request().method() === method && r.url().endsWith(`/er/encounters/${en}/${suffix}`), { timeout: 150_000 })
    .then((r) => { expect(r.status(), `${method} ${suffix} → ${r.status()}`).toBeLessThan(300); return `${method} ${suffix} ${r.status()}`; });
  return Promise.all([wait('POST', 'triage-assessments'), wait('PATCH', 'triage-result')]).then((x) => x.join(' · '));
}

/** นับส่วนฟอร์มในแผง ER Physician Note (อ่านอย่างเดียว) */
async function countPn(page: Page) {
  const pn = physicianNotePanel(page);
  await expect(pn.getByRole('heading', { name: 'ER Physician Note', exact: true })).toBeVisible({ timeout: 150_000 });
  await expect(pn.locator('mews-general-v1').first()).toBeAttached({ timeout: 150_000 });
  await page.waitForTimeout(8_000); // ส่วนฟอร์มโหลดตามหลัง
  const c = async (sel: string) => pn.locator(sel).count();
  return { mews: await c('mews-general-v1'), gcs: await c('gcs-v2'), vitals: await c('vital-sign-pain-score-general-v1') };
}
const countRows = (n: { mews: number; gcs: number; vitals: number }, want: string, prefix = ''): CompareRow[] => [
  { label: `${prefix}จำนวนกล่อง MEWS ในฟอร์มแพทย์`, values: [want, String(n.mews)], same: n.mews === 1 },
  { label: `${prefix}จำนวนกล่อง Glasgow Coma Scale`, values: ['(ดูประกอบ)', String(n.gcs)], same: true },
  { label: `${prefix}จำนวนชุด Vital signs`, values: ['(ดูประกอบ)', String(n.vitals)], same: true },
];

/** Vital signs ชุดสุดท้ายในแผงแพทย์ — ช่องตัวเลขเรียง SBP, DBP, PR, RR, Temp, SpO2 */
const lastVs = (pn: Locator) => pn.locator('vital-sign-pain-score-general-v1').last();
async function latestVs(pn: Locator) {
  const sb = lastVs(pn).getByRole('spinbutton');
  const val = async (i: number) => Number(await sb.nth(i).inputValue().catch(() => 'NaN'));
  return { sbp: await val(0), pr: await val(2), rr: await val(3), temp: await val(4) };
}

/**
 * รอฟอร์มย่อยในหน้าโหลดครบ — Dev-X 17 พ.ย. ค่ำ (เน็ตไป Dev-X ~100 KB/s) ทุกส่วนของฟอร์มคัดกรองขึ้น
 * "ไม่สามารถแสดงฟอร์มได้ · ดาวน์โหลดอีกครั้ง" → วนกดดาวน์โหลดอีกครั้ง (แบบ SBH-1678 waitFormReady · ไม่โหลดหน้าใหม่)
 */
async function waitSubFormsReady(page: Page, note: (t: string, d: string) => void, what: string) {
  const main = page.getByRole('main');
  const broken = main.getByText('ไม่สามารถแสดงฟอร์มได้');
  for (let attempt = 1; attempt <= 6; attempt++) {
    await page.waitForTimeout(attempt === 1 ? 5_000 : 10_000);
    const n = await broken.count();
    if (!n) return;
    const retry = main.getByRole('button', { name: /ดาวน์โหลดอีกครั้ง/ });
    note(`${what} ฟอร์มโหลดไม่ครบ`, `รอบ ${attempt}: ${n} ส่วนขึ้น "ไม่สามารถแสดงฟอร์มได้" → กดดาวน์โหลดอีกครั้ง ${await retry.count()} ปุ่ม`);
    for (const b of await retry.all()) await b.click({ timeout: 5_000 }).catch(() => undefined);
  }
  if (await broken.count()) throw new Error(`${what}: ฟอร์มย่อยโหลดไม่ครบหลังกดดาวน์โหลดอีกครั้ง 6 รอบ (ไม่สามารถแสดงฟอร์มได้)`);
}

/** ผู้ป่วย AUTO ใหม่ + คัดกรองรอบ 1 */
async function preparePatient(page: Page, note: (t: string, d: string) => void): Promise<ErVisit> {
  return test.step('เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ + คัดกรองรอบ 1 (VS ปกติ · GCS E4V5M6 · ESI 3)', async () => {
    // Dev-X ช้าหลัง deploy (17 พ.ย. ค่ำ บอร์ดโหลดเกิน 20 วิ → gotoErDashboard ล้ม) — อุ่นแอปให้โหลดครบก่อน แล้วค่อยเปิดบอร์ดตาม helper
    await page.goto('/cortex/er/dashboard');
    await expect(page.getByRole('main').getByText('แดชบอร์ด / คิว')).toBeVisible({ timeout: 150_000 });
    await gotoErDashboard(page);
    const patient = newTestPatient('Mw4236');
    const v = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${v.hn} · ${v.vn} · ${v.en}`);
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify({ ...v, name: `${patient.firstName} ${patient.familyName}`, at: new Date().toISOString() }, null, 2));
    console.log(`    ผู้ป่วย ${patient.firstName} ${patient.familyName} HN ${v.hn} · ${v.vn} · ${v.en} (จดใน ${STATE_FILE})`);
    await waitSubFormsReady(page, note, 'คัดกรองรอบ 1');
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
    const r1 = inspectMews(mewsIn(erTriagePanel(page)));
    note('รอบ 1 ผล MEWS ก่อนบันทึก', (await r1).status);
    const anchors = triageAnchors(page, v.en);
    await saveErTriageForm(page, `คัดกรองรอบ 1 ${v.en}`);
    note('บันทึกคัดกรองรอบ 1', await anchors);
    await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
    await page.waitForTimeout(3_000);
    return v;
  });
}

test.describe('SBH-4236 MEWS ไม่มี dropdown เลือกชุดสัญญาณชีพ / แหล่ง GCS เมื่อคัดกรองมากกว่า 1 ครั้ง (Recheck บน SBH Prod)', () => {
  test.setTimeout(30 * 60_000);

  // ปิด Visit ผู้ป่วยของการ์ดนี้ที่การเงิน: SBH4236_CLOSE="HN,VN;HN,VN"
  test('ปิด Visit ผู้ป่วยของการ์ดนี้ที่การเงิน', { tag: ['@SBH-4236-CLOSE'], annotation: [linear] }, async ({ page }) => {
    const list = (process.env.SBH4236_CLOSE ?? '').split(';').map((s) => s.split(',')).filter((x) => x.length === 2);
    test.skip(!list.length, 'ต้องระบุ SBH4236_CLOSE');
    for (const [hn, vn] of list) {
      const result = await closeVisitAtCashier(page, hn, vn).then(
        (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
      );
      console.log(`    HN ${hn} · ${vn}: ${result}`);
    }
  });

  // สำรวจอ่านอย่างเดียว (ไม่คลิกในฟอร์มแพทย์ · จดคำสั่งเขียน) — นับส่วนฟอร์มซ้ำในแผงแพทย์ / คัดกรอง · ผลลง .cache/SBH-4236/explore-*.json + ภาพ
  test('สำรวจ: นับกล่อง MEWS / GCS / Vital signs ในแผงแพทย์หลังคัดกรองหลายครั้ง (อ่านอย่างเดียว)', { tag: ['@SBH-4236-EXPLORE'], annotation: [linear] }, async ({ page }) => {
    const env = process.env.SBH4236_VISIT?.split(',');
    test.skip(env?.length !== 3, 'ต้องระบุ SBH4236_VISIT');
    const visit: ErVisit = { hn: env![0], vn: env![1], en: env![2] };
    const writes: string[] = [];
    page.on('request', (q) => { if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(q.method()) && /cortex-api/.test(q.url())) writes.push(`${q.method()} ${new URL(q.url()).pathname}`); });
    await gotoVisit(page, visit);
    const pn = physicianNotePanel(page);
    await expect(pn.getByRole('heading', { name: 'ER Physician Note', exact: true })).toBeVisible({ timeout: 150_000 });
    await expect(pn.locator('mews-general-v1').first()).toBeAttached({ timeout: 150_000 });
    await page.waitForTimeout(15_000);
    // SBH4236_EDIT_PR=1: แก้ PR ใน Vital signs ชุดสุดท้ายของฟอร์มแพทย์ (ร่าง ไม่บันทึก) → รอร่างเก็บ → โหลดหน้าใหม่ แล้วค่อยนับ (ดูว่ากล่อง MEWS เพิ่มเองไหม)
    if (process.env.SBH4236_EDIT_PR) {
      const before = { mews: await pn.locator('mews-general-v1').count(), gcs: await pn.locator('gcs-v2').count(), vitals: await pn.locator('vital-sign-pain-score-general-v1').count() };
      const pr = lastVs(pn).getByRole('spinbutton').nth(2);
      await pr.scrollIntoViewIfNeeded();
      const old = await pr.inputValue();
      await pr.fill(old === '80' ? '115' : '80');
      await pr.press('Tab');
      await page.waitForTimeout(12_000);
      console.log(`ก่อนโหลดใหม่ ${JSON.stringify(before)} · PR ${old} → ${await pr.inputValue()}`);
      await gotoVisit(page, visit);
      await expect(pn.getByRole('heading', { name: 'ER Physician Note', exact: true })).toBeVisible({ timeout: 150_000 });
      await expect(pn.locator('mews-general-v1').first()).toBeAttached({ timeout: 150_000 });
      await page.waitForTimeout(15_000);
    }
    const dump = async (scope: Locator) => scope.evaluate((root) => {
      const tags: Record<string, number> = {};
      const headers: string[] = [];
      const paths: Record<string, number> = {};
      const walk = (s: Element | ShadowRoot) => {
        for (const el of Array.from(s.children)) {
          const t = el.tagName.toLowerCase();
          if (t.includes('-')) tags[t] = (tags[t] ?? 0) + 1;
          if (el.classList.contains('ant-collapse-header')) headers.push((el as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
          const p = el.getAttribute('path');
          if (p && /pulse_heart_beat\/rate|blood_pressure\/systolic/.test(p)) paths[p] = (paths[p] ?? 0) + 1;
          if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!);
          walk(el);
        }
      };
      walk(root);
      return { tags, headers, paths };
    });
    const out = { at: new Date().toISOString(), visit, pn: await dump(pn), triage: await dump(page.getByRole('main').locator('div').filter({ has: page.getByRole('heading', { name: /คัดกรอง ER|การคัดกรองครั้งใหม่/ }) }).filter({ has: page.getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }) }).last()).catch((e: Error) => e.message) };
    const mews = pn.locator('mews-general-v1');
    const n = await mews.count();
    const boxes: unknown[] = [];
    for (let i = 0; i < n; i++) {
      const m = mews.nth(i);
      boxes.push({
        i, visible: await m.isVisible(), status: norm(await status(m).innerText().catch(() => '')),
        section: norm(await m.evaluate((el) => { let p: Element | null = el; while (p && !p.classList?.contains('ant-collapse-item')) p = (p.parentNode as Element) ?? (p.getRootNode() as ShadowRoot).host; return p ? ((p.querySelector('.ant-collapse-header') as HTMLElement)?.innerText ?? '') + ' | ' + (p.getAttribute('class') ?? '') : ''; }).catch(() => '')),
        attrs: await m.evaluate((el) => Array.from(el.attributes).map((a) => `${a.name}=${a.value.slice(0, 80)}`).join(' ')).catch(() => ''),
      });
    }
    fs.mkdirSync(path.join('.cache', 'SBH-4236'), { recursive: true });
    fs.writeFileSync(path.join('.cache', 'SBH-4236', `explore-${Date.now()}.json`), JSON.stringify({ ...out, mewsBoxes: boxes, writes }, null, 2));
    console.log(JSON.stringify({ pnTags: out.pn.tags, pnHeaders: out.pn.headers, pnPaths: out.pn.paths, mewsBoxes: boxes, writes }, null, 1));
    await mews.first().scrollIntoViewIfNeeded().catch(() => undefined);
    await page.screenshot({ path: path.join('.cache', 'SBH-4236', 'explore-pn.png') });
  });

  test('คัดกรอง 2 รอบ → MEWS ในฟอร์มคัดกรองครั้งใหม่ + ER Physician Note ใช้ค่าล่าสุด ไม่มี dropdown', { tag: ['@SBH-4236'], annotation: [linear] }, async ({ page }) => {
    const r = makeRunner(page);
    await page.context().addInitScript(recordNotices);
    const env = process.env.SBH4236_VISIT?.split(',');
    const visit: ErVisit = env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] } : await preparePatient(page, r.note);
    if (env) r.note('ผู้ป่วย', `รายเดิม HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    const writes: string[] = [];
    page.on('request', (q) => { if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(q.method()) && /cortex-api/.test(q.url())) writes.push(`${q.method()} ${new URL(q.url()).pathname}`); });
    let r2: ReturnType<typeof parse> | undefined;

    try {
      if (!env || process.env.SBH4236_RETRIAGE) {
        // ─── ข้อ 0 ฐาน: ฟอร์มแพทย์หลังคัดกรองครั้งแรก (นับกล่อง MEWS / GCS / Vital signs)
        await gotoVisit(page, visit);
        if (!env) {
          await restartVideo(page);
          await startClip(page, 'pn-first');
          await r.soft('ข้อ 0 หลังคัดกรองครั้งแรก: ER Physician Note มีกล่อง MEWS 1 กล่อง (ฐานเทียบ)', async () => {
            const n = await countPn(page);
            r.note('ข้อ 0 ฟอร์มแพทย์หลังคัดกรองครั้งแรก', JSON.stringify(n));
            const m0 = mewsIn(physicianNotePanel(page));
            await m0.scrollIntoViewIfNeeded();
            const rows = countRows(n, '1');
            await showCompareTable(page, 'SBH-4236 ข้อ 0 ER Physician Note หลังคัดกรองครั้งแรก', ['Expected', 'จริง'], rows, { side: 'left', width: '640px' });
            await markEvidence(expected(m0, `MEWS ${n.mews} กล่อง`));
            await holdForClip(page, 1_500);
            expect(bad(rows), 'ฐาน: MEWS 1 กล่อง').toEqual([]);
          });
          await hideCompareTable(page);
          await clearEvidenceMarks(page);
        }
        // ─── ข้อ 1–2 คัดกรองซ้ำ
        const redo = page.getByRole('main').getByRole('button', { name: /^(redo )?คัดกรองซ้ำ$/ }).first();
        await expect(redo).toBeVisible({ timeout: 150_000 });
        await redo.scrollIntoViewIfNeeded();
        await restartVideo(page);
        await startClip(page, 'retriage');
        await r.soft('ข้อ 1 คัดกรองซ้ำ → ฟอร์ม "การคัดกรองครั้งใหม่": MEWS ไม่มี dropdown ชุดสัญญาณชีพ / แหล่ง GCS', async () => {
          await redo.click();
          await expect(page.getByRole('main').getByRole('heading', { name: 'การคัดกรองครั้งใหม่' }).first()).toBeVisible({ timeout: 60_000 });
          await waitSubFormsReady(page, r.note, 'คัดกรองซ้ำ');
          const m = mewsIn(erTriagePanel(page));
          await expect(m, 'ฟอร์มคัดกรองครั้งใหม่ต้องมีส่วน MEWS').toBeVisible({ timeout: 150_000 });
          await page.waitForTimeout(2_000);
          const s = await inspectMews(m);
          r.note('ข้อ 1 MEWS ฟอร์มครั้งใหม่ (ก่อนกรอก)', `${s.status} · AVPU "${s.avpuText}" · select ${s.selects} · ข้อความ: ${s.text.slice(0, 300)}`);
          const rows = noDropdownRows(s);
          await showCompareTable(page, 'SBH-4236 ข้อ 1 MEWS ในฟอร์มคัดกรองครั้งใหม่ (คัดกรองรอบ 2)', ['Expected', 'จริง'], rows, { side: 'left', width: '640px' });
          await markEvidence(expected(m, 'MEWS ไม่มี dropdown ชุดสัญญาณชีพ / แหล่ง GCS'));
          await holdForClip(page, 1_500);
          expect(bad(rows), 'Expected: ไม่มี dropdown เลือกชุดสัญญาณชีพ / แหล่ง GCS').toEqual([]);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);

        await r.soft(`ข้อ 2 กรอกสัญญาณชีพใหม่ + GCS E2V2M4 (${GCS_R2_TOTAL}) → MEWS คำนวณใหม่ทันทีจากค่าล่าสุด (ไม่มี Recalculate)`, async () => {
          await fillErTriageForm(page, { level: 3, vitals: VITALS_R2, chiefComplaint: false });
          const panel = erTriagePanel(page);
          await pickGcs(panel, GCS_R2);
          const m = mewsIn(panel);
          const want = mewsParts(R2);
          await expect.poll(async () => parse(await status(m).innerText().catch(() => '')).temp, { timeout: 20_000, message: 'MEWS ต้องคำนวณ Temp ใหม่เอง' }).toBe(want.temp).catch(() => undefined);
          await page.waitForTimeout(1_500);
          const s = await inspectMews(m);
          const got = parse(s.status);
          r2 = got;
          const gcsText = norm(await panel.getByTestId('gcs-status').first().innerText().catch(() => ''));
          const avpuN = Number(s.avpuText.match(/\((\d+)\)/)?.[1] ?? NaN);
          r.note('ข้อ 2 MEWS หลังกรอกค่าใหม่', `${s.status} · AVPU "${s.avpuText}" · GCS "${gcsText}" · select ${s.selects}`);
          // AVPU ตาม AC = คะแนนจาก GCS ล่าสุด (GCS 8 → 3) ไม่ใช่ค่าที่จอแสดง (Dev-X 18 พ.ย. ใช้ค่าบนจอ 0 → แถว MEWS รวมขึ้น ✓ ปลอม)
          const wantTotal = want.sbp + want.pr + want.rr + want.temp + GCS_R2_AVPU;
          const rows: CompareRow[] = [
            ...noDropdownRows(s),
            { label: `SBP ${R2.sbp} / PR ${R2.pr} / RR ${R2.rr} / Temp ${R2.temp}`, values: [`${want.sbp} / ${want.pr} / ${want.rr} / ${want.temp}`, `${got.sbp} / ${got.pr} / ${got.rr} / ${got.temp}`], same: got.sbp === want.sbp && got.pr === want.pr && got.rr === want.rr && got.temp === want.temp },
            { label: `GCS ล่าสุดบนจอ`, values: [`GCS ${GCS_R2_TOTAL}`, gcsText || '(อ่านไม่ได้)'], same: new RegExp(`GCS\\s*${GCS_R2_TOTAL}\\b`).test(gcsText) },
            { label: 'AVPU = คำนวณ GCS (คะแนนจาก GCS ล่าสุด · รอบก่อน GCS 13 = 0)', values: ['คำนวณ GCS (n > 0) · AVPU ใน MEWS = n', `${s.avpuText || '(ว่าง)'} · AVPU:${got.avpu}`], same: /คำนวณ GCS/.test(s.avpuText) && avpuN > 0 && avpuN === got.avpu },
            { label: 'MEWS รวม (คำนวณใหม่เอง)', values: [String(wantTotal), Number.isNaN(got.total) ? s.status : String(got.total)], same: got.total === wantTotal },
          ];
          await showCompareTable(page, 'SBH-4236 ข้อ 2 MEWS หลังกรอกสัญญาณชีพ / GCS ใหม่ (ไม่ได้กด Recalculate · ยังไม่บันทึก)', ['Expected', 'จริง'], rows, { side: 'left', width: '640px' });
          await markEvidence(expected(status(m), got.total === wantTotal ? `MEWS = ${wantTotal}` : `MEWS = ${wantTotal} · จริง: ${Number.isNaN(got.total) ? '?' : got.total}`), filled(s.avpu, 'AVPU คำนวณ GCS'));
          await holdForClip(page, 1_500);
          expect(bad(rows), 'Expected: MEWS ใช้สัญญาณชีพ / GCS ล่าสุด คำนวณใหม่ทันที ไม่มี dropdown').toEqual([]);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await test.step('บันทึกคัดกรองซ้ำ (POST saves)', async () => {
          const code = await saveRetriage(page, visit.en);
          r.note('บันทึกคัดกรองซ้ำ', code);
          await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await page.waitForTimeout(3_000);
      }

      // ─── ข้อ 3 ER Physician Note
      await startClip(page, 'gap');
      await gotoVisit(page, visit);
      const pn = physicianNotePanel(page);
      const m = mewsIn(pn);
      await expect(pn.getByRole('heading', { name: 'ER Physician Note', exact: true })).toBeVisible({ timeout: 150_000 });
      await waitSubFormsReady(page, r.note, 'ER Physician Note');
      await expect(m, 'ER Physician Note ต้องมีส่วน MEWS').toBeAttached({ timeout: 150_000 });
      await m.scrollIntoViewIfNeeded();
      await page.waitForTimeout(2_000);
      await restartVideo(page);
      await startClip(page, 'pn');
      await r.soft('ข้อ 3.1 เปิด ER Physician Note: MEWS ไม่มี dropdown และใช้สัญญาณชีพ / GCS ล่าสุด (คัดกรองซ้ำครั้งล่าสุด)', async () => {
        const n = await countPn(page);
        await m.scrollIntoViewIfNeeded();
        const s = await inspectMews(m);
        const got = parse(s.status);
        const all = await Promise.all(Array.from({ length: n.mews }, (_, i) => status(pn.locator('mews-general-v1').nth(i)).innerText().then(norm).catch(() => '')));
        r.note('ข้อ 3.1 MEWS ฟอร์มแพทย์', `${s.status} · AVPU "${s.avpuText}" · select ${s.selects} · นับ ${JSON.stringify(n)} · ทุกกล่อง ${JSON.stringify(all)}`);
        // ค่าที่แสดงบนจอ = Vital signs ชุดล่าสุดของฟอร์มแพทย์ (ฉบับร่างก่อน ถ้าไม่มีใช้ที่บันทึก — ตามการ์ด)
        const v = await latestVs(pn);
        const want = mewsParts(v);
        r.note('ข้อ 3.1 Vital signs ชุดล่าสุดบนจอ', JSON.stringify(v));
        const rows: CompareRow[] = [
          ...noDropdownRows(s),
          { label: `คะแนนจาก Vital signs ชุดล่าสุดบนจอ (SBP ${v.sbp} · PR ${v.pr} · RR ${v.rr} · Temp ${v.temp})`, values: [`${want.sbp} / ${want.pr} / ${want.rr} / ${want.temp}`, `${got.sbp} / ${got.pr} / ${got.rr} / ${got.temp}`], same: got.sbp === want.sbp && got.pr === want.pr && got.rr === want.rr && got.temp === want.temp },
          { label: 'AVPU จาก GCS ล่าสุด (GCS 8)', values: ['คำนวณ GCS (3)', s.avpuText || '(ว่าง)'], same: /คำนวณ GCS\s*\(3\)/.test(s.avpuText) },
          ...(r2 ? [{ label: 'MEWS รวม เท่ากับฟอร์มคัดกรองล่าสุด', values: [String(r2.total), String(got.total)], same: got.total === r2.total }] : []),
          ...countRows(n, '1', 'ข้อสังเกต: '),
        ];
        await showCompareTable(page, 'SBH-4236 ข้อ 3.1 MEWS ใน ER Physician Note', ['Expected', 'จริง'], rows, { side: 'left', width: '640px' });
        await markEvidence(expected(m, 'MEWS ไม่มี dropdown · ค่าคัดกรองล่าสุด'));
        await holdForClip(page, 1_500);
        expect(bad(rows), 'Expected: MEWS ฟอร์มแพทย์ไม่มี dropdown ใช้ค่าล่าสุด').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      await r.soft('ข้อ 3.2 แก้ PR ใน Vital signs ชุดล่าสุดของ ER Physician Note → MEWS คำนวณใหม่ทันที ไม่มี "Source changed" / Recalculate', async () => {
        const before = parse(norm(await status(m).innerText().catch(() => '')));
        const vs = lastVs(pn);
        const prInput = vs.getByRole('spinbutton').nth(2);
        await prInput.scrollIntoViewIfNeeded({ timeout: 20_000 });
        await page.waitForTimeout(800);
        const old = await prInput.inputValue().catch(() => '');
        // ร่างฟอร์มแพทย์เก็บค่าที่แก้รอบก่อนไว้ (ใช้ฉบับร่างก่อน) → สลับค่าให้คะแนน PR เปลี่ยนเสมอ
        const next = old === PN_PR ? '115' : PN_PR;
        const nextScore = mewsParts({ sbp: 120, pr: Number(next), rr: 12, temp: 37 }).pr;
        r.note('ข้อ 3.2 PR ในฟอร์มแพทย์', `${old || '(ว่าง)'} → ${next}`);
        await prInput.fill(next);
        await prInput.press('Tab').catch(() => undefined);
        await expect.poll(async () => parse(await status(m).innerText().catch(() => '')).pr, { timeout: 20_000, message: 'MEWS ต้องคำนวณ PR ใหม่เอง' }).toBe(nextScore).catch(() => undefined);
        await page.waitForTimeout(800);
        await markEvidence(filled(prInput, `PR ${old} → ${next}`));
        await snapEvidence(page, `ข้อ 3.2 แก้ PR ${old} เป็น ${next}`);
        await clearEvidenceMarks(page);
        // กลับไปที่กล่อง MEWS ให้เห็นผลที่คำนวณใหม่
        await status(m).evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(1_200);
        const s = await inspectMews(m);
        await status(m).evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(800);
        const got = parse(s.status);
        const boxes = pn.locator('mews-general-v1');
        const all = await Promise.all(Array.from({ length: await boxes.count() }, (_, i) => status(boxes.nth(i)).innerText().then(norm).catch(() => '')));
        r.note('ข้อ 3.2 MEWS หลังแก้ PR', `${s.status} · ทุกกล่อง ${JSON.stringify(all)}`);
        const wantTotal = before.total - (before.pr || 0) + nextScore;
        const rows: CompareRow[] = [
          { label: `PR ในฟอร์มแพทย์ ${old || '?'} → ${next}`, values: [`คะแนน PR ${nextScore}`, Number.isNaN(got.pr) ? s.status : `คะแนน PR ${got.pr}`], same: got.pr === nextScore },
          { label: 'MEWS รวม (คำนวณใหม่เอง)', values: [Number.isNaN(before.total) ? '(ก่อนแก้อ่านไม่ได้)' : `${wantTotal} (เดิม ${before.total})`, Number.isNaN(got.total) ? s.status : String(got.total)], same: !Number.isNaN(before.total) && got.total === wantTotal },
          ...noDropdownRows(s),
        ];
        await showCompareTable(page, 'SBH-4236 ข้อ 3.2 แก้สัญญาณชีพในฟอร์มแพทย์ (ไม่กด Recalculate · ไม่บันทึก)', ['Expected', 'จริง'], rows, { side: 'left', width: '640px' });
        // ตีกรอบทั้งกล่อง MEWS (ป้ายไปอยู่บนหัวกล่อง) — กรอบที่แถบผลทำให้ป้ายทับ dropdown AVPU (รันที่ 5)
        // ป้าย fail ต้องเป็น "<ที่ต้องการ> · จริง: <ที่เห็น>" (Dev-X 18 พ.ย. ป้ายเดิม "MEWS = 6 คำนวณใหม่เอง" อ่านเหมือน Expected = 6)
        const ok32 = got.total === wantTotal && got.pr === nextScore;
        await markEvidence(expected(m, ok32 ? `MEWS = ${got.total} คำนวณใหม่เอง` : `MEWS = ${wantTotal} คำนวณใหม่เอง · จริง: ${Number.isNaN(got.total) ? '?' : got.total}`));
        await holdForClip(page, 2_000);
        expect(bad(rows), 'Expected: แก้สัญญาณชีพแล้ว MEWS คำนวณใหม่ทันที').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await startClip(page, 'after');
    } finally {
      test.info().annotations.push({ type: 'คำสั่งเขียนข้อมูล', description: writes.join('\n') || '(ไม่มี)' });
      if (!process.env.SBH4236_KEEP) {
        const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
          (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
          (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
        );
        test.info().annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
        console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
      } else {
        console.log(`    หลังเทส: ไม่ปิด Visit HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
      }
    }
    r.finish();
  });
});
