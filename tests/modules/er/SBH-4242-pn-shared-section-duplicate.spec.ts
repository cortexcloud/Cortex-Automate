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
import { SBH_PROD_HOST } from '../../../utils/env';
import { expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, careMenu, gotoVisit } from '../../../mock-data/uat-play';

// SBH-4242 [Bug][ER][ER Physician Note] MEWS / GCS / Vital signs แสดงซ้ำหลายกล่องเมื่อคัดกรองมากกว่า 1 ครั้ง (การ์ดบั๊ก · ไม่มี TC — ข้อทดสอบ = 2 ข้อใน Description)
// ตัวแก้ cortex-ui PR 2975 / 2976 "show one current box per shared section in ER forms and keep one key per record"
// ขั้นตอน: ผู้ป่วย AUTO ใหม่ → คัดกรองครั้งแรก → (ฐาน) ฟอร์มแพทย์อย่างละ 1 กล่อง → คัดกรองซ้ำ (VS ใหม่ + GCS E2V2M4) →
//   ข้อ 1 ER Physician Note: MEWS / GCS / Vital signs อย่างละ 1 กล่อง (กล่องที่เห็นแสดงค่ารอบล่าสุด)
//   ข้อ 2 แก้ PR ใน Vital signs ของฟอร์มแพทย์ (ร่าง ไม่บันทึก) → โหลดหน้าใหม่ → จำนวนกล่องไม่เปลี่ยน
// นับเฉพาะกล่องที่แสดงบนจอ (element / หัวส่วนที่มองเห็น) — dev-x ข้อมูลก่อนตัวแก้มี element ซ่อน (สูง 0) ค้างอยู่ จึงจดจำนวน element ทั้งหมดไว้ประกอบ
// ทำต่อรายเดิม SBH4242_VISIT=HN,VN,EN (ข้ามการสร้าง + คัดกรอง) · SBH4242_KEEP=1 = ไม่ปิด Visit (Prod) · dev-x ไม่ปิด Visit (R11)
// รัน dev-x:  npx playwright test tests/modules/er/SBH-4242-pn-shared-section-duplicate.spec.ts --headed --grep "@SBH-4242( |$)"
// รัน Prod:   npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-4242( |$)"

const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-4242' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const VITALS_R2: VitalSigns = { systolic: '85', diastolic: '55', pr: '105', rr: '26', temp: '38.6', spo2: '96', painScore: '3' };
const GCS_R2 = { 'Eye Opening (E)': '2', 'Verbal Response (V)': '2', 'Motor Response (M)': '4' }; // = 8

const isProd = () => String(test.info().project.use.baseURL ?? '').includes(SBH_PROD_HOST) || /sbh-prod/.test(test.info().config.configFile ?? '');
const stateFile = () => path.join('.cache', 'SBH-4242', `visit-${isProd() ? 'sbh-prod' : 'dev-x'}.json`);

async function pickGcs(panel: Locator, gcs: Record<string, string>) {
  for (const [name, score] of Object.entries(gcs)) {
    const select = panel.getByRole('combobox', { name }).first();
    const label = (await select.locator('option').allTextContents()).find((t) => t.startsWith(`${score} `));
    if (!label) throw new Error(`ไม่เจอตัวเลือก GCS ${name} คะแนน ${score}`);
    await select.selectOption({ label });
  }
}

/** ฟอร์มย่อยขึ้น "ไม่สามารถแสดงฟอร์มได้" (dev-x 17 พ.ย. หลายส่วน) → กด ดาวน์โหลดอีกครั้ง จนส่วน MEWS / GCS / Vital signs ของแผงแพทย์ขึ้น */
async function waitPnSections(page: Page) {
  const pn = physicianNotePanel(page);
  const heading = pn.getByRole('heading', { name: 'ER Physician Note', exact: true });
  if (!(await heading.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false)))
    await careMenu(page, 'ER Physician Note', page.getByRole('main').getByRole('heading', { name: 'ER Physician Note' }).first());
  await expect(heading).toBeVisible({ timeout: 150_000 });
  await expect(async () => {
    const retry = page.getByRole('main').getByText('ดาวน์โหลดอีกครั้ง');
    for (let k = await retry.count(); k > 0; k--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(pn.locator('mews-general-v1').filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });
    await expect(pn.locator('gcs-v2').filter({ visible: true }).first()).toBeVisible({ timeout: 5_000 });
    await expect(pn.locator('vital-sign-pain-score-general-v1').filter({ visible: true }).first()).toBeVisible({ timeout: 5_000 });
  }, 'แผง ER Physician Note ต้องโหลดส่วน MEWS / GCS / Vital signs').toPass({ timeout: 300_000 });
  await page.waitForTimeout(6_000); // ส่วนฟอร์มที่โหลดตามหลัง
}

/** นับกล่องในแผงแพทย์: element ที่มองเห็น + หัวส่วนที่มองเห็น + element ทั้งหมด (รวมที่ซ่อน) */
async function countPn(page: Page) {
  const pn = physicianNotePanel(page);
  const vis = (l: Locator) => l.filter({ visible: true }).count();
  const one = async (tag: string, header: string) => ({
    shown: await vis(pn.locator(tag)),
    headers: await vis(pn.getByText(header, { exact: true })),
    all: await pn.locator(tag).count(),
  });
  const mews = await one('mews-general-v1', 'MEWS');
  const gcs = await one('gcs-v2', 'Glasgow Coma Scale');
  const vitals = await one('vital-sign-pain-score-general-v1', 'Vital signs general');
  const statusOf = async (tag: string, id: string) =>
    Promise.all((await pn.locator(tag).filter({ visible: true }).all()).map((m) => m.getByTestId(id).first().innerText().then(norm).catch(() => '')));
  return { mews, gcs, vitals, mewsText: await statusOf('mews-general-v1', 'mews-status'), gcsText: await statusOf('gcs-v2', 'gcs-status') };
}
type Counts = Awaited<ReturnType<typeof countPn>>;
const countRows = (n: Counts): CompareRow[] => [
  { label: 'กล่อง MEWS ที่แสดง (หัวส่วน)', values: ['1', `${n.mews.shown} (หัว ${n.mews.headers})`], same: n.mews.shown === 1 && n.mews.headers === 1 },
  { label: 'กล่อง Glasgow Coma Scale ที่แสดง (หัวส่วน)', values: ['1', `${n.gcs.shown} (หัว ${n.gcs.headers})`], same: n.gcs.shown === 1 && n.gcs.headers === 1 },
  // หัว "Vital signs general" ของชุดเดียวหายหลังคัดกรองซ้ำ (dev-x 17 พ.ย. รุ่นตัวแก้ — หัวว่าง) → นับเฉพาะชุดที่แสดง
  { label: 'ชุด Vital signs ที่แสดง', values: ['1', String(n.vitals.shown)], same: n.vitals.shown === 1 },
];
/** ค่า PR ของ Vital signs ชุดที่แสดงทุกชุด */
const prValues = async (page: Page) => Promise.all((await physicianNotePanel(page).locator('vital-sign-pain-score-general-v1').filter({ visible: true }).all())
  .map((v) => v.getByRole('spinbutton').nth(2).inputValue().catch(() => '?')));
const summary = (n: Counts) => `MEWS ${n.mews.shown}/${n.mews.headers}/${n.mews.all} · GCS ${n.gcs.shown}/${n.gcs.headers}/${n.gcs.all} · VS ${n.vitals.shown}/${n.vitals.headers}/${n.vitals.all} (แสดง/หัว/element ทั้งหมด) · MEWS ${JSON.stringify(n.mewsText)} · GCS ${JSON.stringify(n.gcsText)}`;

/** ตีกรอบกล่องที่แสดง: Vital signs (ภาพแรก) แล้ว GCS + MEWS (ภาพถัดไป) */
async function markBoxes(page: Page, label: string) {
  const pn = physicianNotePanel(page);
  const vs = pn.locator('vital-sign-pain-score-general-v1').filter({ visible: true });
  await vs.first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(800);
  await markEvidence(...(await vs.all()).map((b, i) => expected(b, i ? `Vital signs ชุดที่ ${i + 1}` : `Vital signs ${label}`)));
  await snapEvidence(page, `${label} Vital signs`);
  await clearEvidenceMarks(page);
  const gcs = pn.locator('gcs-v2').filter({ visible: true });
  const mews = pn.locator('mews-general-v1').filter({ visible: true });
  await gcs.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  await markEvidence(
    ...(await gcs.all()).map((b, i) => expected(b, i ? `GCS กล่องที่ ${i + 1}` : `GCS ${label}`)),
    ...(await mews.all()).map((b, i) => expected(b, i ? `MEWS กล่องที่ ${i + 1}` : `MEWS ${label}`)),
  );
}

async function saveRetriage(page: Page, en: string) {
  const panel = erTriagePanel(page);
  await expect(panel.getByText(/กำลังโหลดข้อมูลต้นทาง|Loading sources/)).toHaveCount(0, { timeout: 45_000 });
  await page.waitForTimeout(3_000);
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url()), { timeout: 150_000 });
  await erTriageSaveButton(page).click();
  const res = await saved;
  expect(res.status(), `บันทึกคัดกรองซ้ำ ${en} → ${res.status()}`).toBeLessThan(300);
  await page.waitForTimeout(10_000);
}

/** หลัง POST saves แอปยังต้องส่ง POST triage-assessments + PATCH triage-result (โซน) — เปลี่ยนหน้าเร็ว = ผู้ป่วยค้างสถานะ Triage ไม่มีแผงแพทย์ (dev-x 17 พ.ย. รันแรก) */
function triageAnchors(page: Page, en: string): Promise<string> {
  const wait = (method: string, suffix: string) => page
    .waitForResponse((r) => r.request().method() === method && r.url().endsWith(`/er/encounters/${en}/${suffix}`), { timeout: 150_000 })
    .then((r) => { expect(r.status(), `${method} ${suffix} → ${r.status()}`).toBeLessThan(300); return `${method} ${suffix} ${r.status()}`; });
  return Promise.all([wait('POST', 'triage-assessments'), wait('PATCH', 'triage-result')]).then((x) => x.join(' · '));
}

/** dev-x 18 พ.ย. (แอป 10:31): ฟอร์มย่อยของฟอร์มคัดกรอง (ระดับความเร่งด่วน / MEWS) ขึ้น "ไม่สามารถแสดงฟอร์มได้" → erTriagePanel หาไม่เจอ · กด ดาวน์โหลดอีกครั้ง จนครบ */
async function waitTriageSubforms(page: Page) {
  const main = page.getByRole('main');
  await expect(async () => {
    const retry = main.getByText('ดาวน์โหลดอีกครั้ง');
    for (let k = await retry.count(); k > 0; k--) await retry.first().click({ timeout: 3_000 }).catch(() => undefined);
    await expect(main.getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }).first()).toBeVisible({ timeout: 15_000 });
    await expect(main.locator('mews-general-v1').first()).toBeVisible({ timeout: 5_000 });
  }, 'ฟอร์มคัดกรองต้องโหลดฟอร์มย่อยครบ (ระดับความเร่งด่วน / MEWS)').toPass({ timeout: 300_000 });
}

async function preparePatient(page: Page, note: (t: string, d: string) => void): Promise<ErVisit> {
  return test.step('เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ + คัดกรองครั้งแรก (VS ปกติ · ESI 3)', async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient('Pn4242');
    const v = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${v.hn} · ${v.vn} · ${v.en}`);
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(stateFile(), JSON.stringify({ ...v, name: `${patient.firstName} ${patient.familyName}`, stage: 'created', at: new Date().toISOString() }, null, 2));
    console.log(`    ผู้ป่วย ${patient.firstName} ${patient.familyName} HN ${v.hn} · ${v.vn} · ${v.en} (จดใน ${stateFile()})`);
    await waitTriageSubforms(page);
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
    const anchors = triageAnchors(page, v.en);
    await saveErTriageForm(page, `คัดกรองครั้งแรก ${v.en}`);
    note('บันทึกคัดกรองครั้งแรก', await anchors);
    await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ').catch(() => undefined);
    await page.waitForTimeout(5_000);
    return v;
  });
}

test.describe('SBH-4242 ER Physician Note ไม่แสดงกล่อง MEWS / GCS / Vital signs ซ้ำเมื่อคัดกรองมากกว่า 1 ครั้ง', () => {
  test.setTimeout(40 * 60_000);

  test('คัดกรอง 2 ครั้ง → ฟอร์มแพทย์อย่างละ 1 กล่อง · แก้ VS แล้วโหลดใหม่จำนวนไม่เปลี่ยน', { tag: ['@SBH-4242'], annotation: [linear] }, async ({ page }) => {
    const r = makeRunner(page);
    await page.context().addInitScript(recordNotices);
    const env = process.env.SBH4242_VISIT?.split(',');
    const visit: ErVisit = env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] } : await preparePatient(page, r.note);
    if (env) r.note('ผู้ป่วย', `รายเดิม HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    const writes: string[] = [];
    page.on('request', (q) => { if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(q.method()) && /cortex-api/.test(q.url())) writes.push(`${q.method()} ${new URL(q.url()).pathname}`); });

    try {
      if (!env) {
        // ─── ฐาน: หลังคัดกรองครั้งแรก
        await gotoVisit(page, visit);
        await waitPnSections(page);
        await restartVideo(page);
        await startClip(page, 'base');
        await r.soft('ฐาน หลังคัดกรองครั้งแรก: ER Physician Note มี MEWS / GCS / Vital signs อย่างละ 1 กล่อง', async () => {
          const n = await countPn(page);
          r.note('ฐาน หลังคัดกรองครั้งแรก', summary(n));
          await markBoxes(page, 'ครั้งแรก');
          await showCompareTable(page, 'SBH-4242 ฐาน: ER Physician Note หลังคัดกรองครั้งแรก', ['Expected', 'จริง'], countRows(n), { side: 'left', width: '600px' });
          await holdForClip(page, 1_500);
          expect(bad(countRows(n))).toEqual([]);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);

        // ─── คัดกรองซ้ำ (ขั้นเตรียมของข้อ 1)
        await startClip(page, 'retriage');
        await test.step('คัดกรองซ้ำ: VS ใหม่ (BP 85/55 · PR 105 · RR 26 · T 38.6) + GCS E2V2M4 → บันทึก', async () => {
          const redo = page.getByRole('main').getByRole('button', { name: /^(redo )?คัดกรองซ้ำ$/ }).first();
          await expect(redo).toBeVisible({ timeout: 150_000 });
          await redo.scrollIntoViewIfNeeded();
          await redo.click();
          await expect(page.getByRole('main').getByRole('heading', { name: 'การคัดกรองครั้งใหม่' }).first()).toBeVisible({ timeout: 60_000 });
          await waitTriageSubforms(page);
          await fillErTriageForm(page, { level: 3, vitals: VITALS_R2, chiefComplaint: false });
          await pickGcs(erTriagePanel(page), GCS_R2);
          await saveRetriage(page, visit.en);
          await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ').catch(() => undefined);
          fs.writeFileSync(stateFile(), JSON.stringify({ ...visit, stage: 'retriaged', at: new Date().toISOString() }, null, 2));
        });
      }

      // ─── ข้อ 1
      await startClip(page, 'gap');
      await gotoVisit(page, visit);
      await waitPnSections(page);
      await restartVideo(page);
      await startClip(page, 'item-1');
      let before: Counts | undefined;
      await r.soft('ข้อ 1 หลังคัดกรองซ้ำ: ER Physician Note มี MEWS / GCS / Vital signs อย่างละ 1 กล่อง (ค่ารอบล่าสุด)', async () => {
        const n = await countPn(page);
        before = n;
        r.note('ข้อ 1 หลังคัดกรองซ้ำ', summary(n));
        const rows: CompareRow[] = [
          ...countRows(n),
          { label: 'GCS ที่แสดง = รอบล่าสุด (GCS 8)', values: ['GCS 8', n.gcsText.join(' | ') || '(อ่านไม่ได้)'], same: n.gcsText.length > 0 && n.gcsText.every((t) => /GCS\s*8\b/.test(t)) },
        ];
        await markBoxes(page, 'หลังคัดกรองซ้ำ');
        await showCompareTable(page, 'SBH-4242 ข้อ 1: ER Physician Note หลังคัดกรองซ้ำ (คัดกรอง 2 ครั้ง)', ['Expected', 'จริง'], rows, { side: 'left', width: '600px' });
        await holdForClip(page, 2_000);
        expect(bad(rows), 'Expected: อย่างละ 1 กล่องไม่ว่าคัดกรองกี่ครั้ง').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ─── ข้อ 2
      await startClip(page, 'item-2');
      await r.soft('ข้อ 2 แก้ PR ใน Vital signs ของฟอร์มแพทย์ (ร่าง ไม่บันทึก) → โหลดหน้าใหม่ → จำนวนกล่องไม่เปลี่ยน', async () => {
        const pn = physicianNotePanel(page);
        const pr = pn.locator('vital-sign-pain-score-general-v1').filter({ visible: true }).last().getByRole('spinbutton').nth(2);
        await pr.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(800);
        const old = await pr.inputValue();
        const next = old === '80' ? '115' : '80';
        await pr.fill(next);
        await pr.press('Tab').catch(() => undefined);
        await page.waitForTimeout(2_500);
        // ระหว่างแก้ (ยังไม่โหลดใหม่) — รันที่ 2 (17 พ.ย.) Vital signs ชุดคัดกรองครั้งแรกโผล่กลับมาเป็น 2 ชุด
        const mid = await countPn(page);
        const midPr = await prValues(page);
        r.note('ข้อ 2 ระหว่างแก้ PR (ยังไม่โหลดใหม่)', `${summary(mid)} · PR ทุกชุดที่แสดง ${JSON.stringify(midPr)}`);
        await markEvidence(filled(pr, `PR ${old || '(ว่าง)'} → ${next} (ร่าง)`));
        await snapEvidence(page, `ข้อ 2 แก้ PR ${old} เป็น ${next}`);
        await clearEvidenceMarks(page);
        await markBoxes(page, 'ระหว่างแก้');
        const midRows = countRows(mid).map((x) => ({ ...x, label: `ระหว่างแก้: ${x.label}` }));
        await showCompareTable(page, 'SBH-4242 ข้อ 2 (ก): หลังแก้ PR ในฟอร์มแพทย์ (ร่าง · ยังไม่โหลดหน้าใหม่)', ['Expected', 'จริง'], midRows, { side: 'left', width: '600px' });
        await holdForClip(page, 2_000);
        await snapEvidence(page, 'ข้อ 2 ระหว่างแก้ จำนวนกล่อง');
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        r.note('ข้อ 2 แก้ PR ในฟอร์มแพทย์', `${old || '(ว่าง)'} → ${next} · รอร่างเก็บ 12 วิ แล้วโหลดหน้าใหม่`);
        await page.waitForTimeout(12_000);
        await gotoVisit(page, visit);
        await waitPnSections(page);
        const n = await countPn(page);
        const afterPr = await prValues(page);
        r.note('ข้อ 2 หลังโหลดหน้าใหม่', `${summary(n)} · PR ทุกชุดที่แสดง ${JSON.stringify(afterPr)}`);
        const b = before;
        if (b) r.note('ข้อ 2 element ทั้งหมด (รวมที่ซ่อน) ก่อน → หลังโหลดใหม่', `MEWS ${b.mews.all}→${n.mews.all} · GCS ${b.gcs.all}→${n.gcs.all} · VS ${b.vitals.all}→${n.vitals.all}`);
        const countOnly: CompareRow[] = [...midRows, ...countRows(n).map((x) => ({ ...x, label: `หลังโหลดใหม่: ${x.label}` }))];
        // PR ที่แก้เป็นร่าง — ประกอบ (การ์ดไม่ได้กำหนด) ไม่นับในผลข้อ 2
        const prRow: CompareRow = { label: 'ประกอบ: PR ที่แสดงหลังโหลดใหม่ (แก้เป็นร่างไว้)', values: [next, afterPr.join(' / ') || '?'], same: afterPr.length === 1 && afterPr[0] === next };
        const rows: CompareRow[] = [...countOnly, prRow];
        // PR ที่แสดงหลังโหลดใหม่ (ประกอบ — การ์ดไม่ได้กำหนด) ตีกรอบไว้ให้เห็นค่า
        const shownPr = physicianNotePanel(page).locator('vital-sign-pain-score-general-v1').filter({ visible: true }).last().getByRole('spinbutton').nth(2);
        await shownPr.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(800);
        await markEvidence(filled(shownPr, `PR หลังโหลดใหม่ = ${afterPr.join(' / ')} (ร่างที่แก้ = ${next})`));
        await snapEvidence(page, 'ข้อ 2 PR หลังโหลดใหม่');
        await clearEvidenceMarks(page);
        await markBoxes(page, 'หลังโหลดใหม่');
        await showCompareTable(page, 'SBH-4242 ข้อ 2: หลังแก้ PR ในฟอร์มแพทย์แล้วโหลดหน้าใหม่', ['Expected', 'จริง'], rows, { side: 'left', width: '600px' });
        await holdForClip(page, 2_000);
        expect(bad(countOnly), 'Expected: จำนวนกล่องไม่เปลี่ยนถ้าไม่ได้คัดกรองเพิ่ม').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await startClip(page, 'after');
    } finally {
      test.info().annotations.push({ type: 'คำสั่งเขียนข้อมูล', description: [...new Set(writes)].join('\n') || '(ไม่มี)' });
      if (isProd() && !process.env.SBH4242_KEEP) {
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
