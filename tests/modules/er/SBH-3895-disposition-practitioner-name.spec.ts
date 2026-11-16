import { type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, openCarePanel, openVisitDialog, trackOpenedErVisits, type ErVisit } from '../../../helpers/functions/er';
import {
  chooseDispositionDiagnosis,
  closeDispositionHistory,
  closeDispositionHistoryForm,
  dispositionHistoryEntries,
  dispositionTextBoxes,
  openDispositionHistory,
  openDispositionHistoryForm,
  readDispositionHistoryForm,
  reopenDisposition,
  saveDispositionDraft,
  signDisposition,
  startDisposition,
} from '../../../helpers/functions/er-disposition';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { startClip } from '../../../helpers/functions/fixtures';
import { alerted, checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit, openPatientAs } from '../../../mock-data/uat-play';

// SBH-3895 [Bug][ER][Disposition] - ช่อง แพทย์ผู้สั่งจำหน่าย และ Practitioner แสดงเป็นตัวเลข ไม่แสดงชื่อแพทย์ (การ์ดบั๊ก ไม่มี Sub-Issue → ลงผลเป็น Comment)
//   Expected: ช่องแพทย์ในฟอร์ม Disposition แสดงชื่อแพทย์ — การวินิจฉัย Practitioner · หัตถการ Practitioner · สรุปโดย แพทย์ผู้สั่งจำหน่าย
//   (อาการเดิมบน SBH Prod: "1" / "1740" — หน้าต่าง Doctor หัตถการแสดง 1740 · หน้าต่าง Nurse / user1 แสดง 1)
// 1 เทส ผู้ป่วยรายเดียว (ผู้ใช้อนุญาต 12 พ.ย. 2026: Retest บน Dev-X ก่อน · สร้าง 1 ราย แล้วปิด Visit):
//   user1 เริ่มจำหน่าย + Dx K30 + หัตถการ 89.52 → บันทึกฉบับร่าง → โหลดหน้าใหม่ ตรวจ 3 ช่อง (ค่าที่โหลดจาก id ที่บันทึก) · คลิป clip-ITEM1-main
//   หน้าต่าง Nurse ตรวจ 3 ช่อง (video-Nurse) → หน้าต่าง Doctor ตรวจ 3 ช่อง → ลงนาม → ตรวจซ้ำ + ฟอร์มย้อนหลัง (video-Doctor)
// ระบบ: dev-x — npx playwright test --headed --grep @SBH-3895 · SBH Prod (เมื่อผู้ใช้สั่ง + เพิ่มไฟล์ใน playwright.sbh-prod.cards.config.ts)
// ทำต่อกับผู้ป่วยเดิม: SBH3895_VISIT="<HN>,<VN>,<EN>" · ไม่ปิด Visit ตอนพัง: SBH3895_KEEP=1

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const DISPOSITION_PANEL = 'สรุปการจำหน่าย';
const DX_CODE = 'K30';
// ICD9-CM: dev-x ค้น "89.52" · SBH Prod รหัสไม่มีจุด "8952 - ELETROCARDIOGRAM" (แบบสเปก SBH-2079 · รอบ Prod 13 พ.ย. 2026 ค้น 89.52 ไม่เจอ)
const PROC_CODE = SYSTEM === 'sbh-prod' ? '8952' : '89.52';
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
/** ชื่อแพทย์ = มีตัวอักษร ไม่ใช่ตัวเลขล้วน (อาการบั๊ก: "1" / "1740") */
const isName = (v: string) => v.length > 0 && !/^\d+$/.test(v) && /[ก-๙A-Za-z]/.test(v);
const ANT_SELECT = 'contains(concat(" ", normalize-space(@class), " "), " ant-select ")';

function main(page: Page): Locator {
  return page.getByRole('main');
}

/** select Practitioner ของแถวการวินิจฉัยที่เลือก K30 (แถว: รหัส ICD10 · ประเภท · Practitioner) */
function dxPractitioner(page: Page): Locator {
  return main(page)
    .locator('.ant-select')
    .filter({ hasText: new RegExp(`^${DX_CODE} - `) })
    .first()
    .locator(`xpath=ancestor::*[count(.//*[${ANT_SELECT}]) >= 3][1]`)
    .locator('.ant-select')
    .nth(2);
}

/** ตารางหัตถการ (หัวคอลัมน์ Type · Procedure · Practitioner · Start - End Date · Site · Settings) */
function procedureTable(page: Page): Locator {
  return main(page).locator('table').filter({ hasText: 'Practitioner' }).first();
}

function procPractitioner(page: Page): Locator {
  return procedureTable(page).locator('.ant-select').nth(2);
}

/** select `แพทย์ผู้สั่งจำหน่าย` ใต้หัวข้อ สรุปโดย */
function dischargeBy(page: Page): Locator {
  return main(page)
    .getByText(/^\*?\s*แพทย์ผู้สั่งจำหน่าย$/)
    .first()
    .locator(`xpath=ancestor::*[.//*[${ANT_SELECT}]][1]`)
    .locator('.ant-select')
    .first();
}

/** ค่าที่ select แสดง ('' = ยังไม่เลือก / แสดง placeholder) */
async function shown(sel: Locator): Promise<string> {
  // antd รุ่นเดิม `.ant-select-selection-item` · dev-x 12 พ.ย. 2026 (antd ใหม่) `.ant-select-content-value[title]` — ช่องว่างมีแค่ placeholder
  const item = sel.locator('.ant-select-selection-item, .ant-select-content-value[title]').first();
  if (!(await item.count())) return '';
  return norm((await item.getAttribute('title')) || (await item.innerText().catch(() => '')) || '');
}

/** ช่องที่ยังว่าง → เลือกตัวเลือกแรก (คืนชื่อที่เลือก) */
async function chooseIfEmpty(page: Page, sel: Locator): Promise<string | null> {
  if (await shown(sel)) return null;
  await sel.scrollIntoViewIfNeeded();
  await sel.click();
  const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
  await expect(option).toBeVisible({ timeout: 20_000 });
  const name = norm(await option.innerText());
  await option.click();
  return name;
}

/** หัตถการแถวแรก: ICD9-CM + วันเริ่ม / สิ้นสุด (วันนี้) + Site (แบบสเปก SBH-2079) */
async function fillProcedure(page: Page) {
  const table = procedureTable(page);
  await table.scrollIntoViewIfNeeded();
  const sel = table.locator('.ant-select');
  if (!(await sel.nth(1).innerText()).includes(`${PROC_CODE} - `)) {
    await sel.nth(1).click();
    await page.keyboard.type(PROC_CODE, { delay: 60 });
    const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: new RegExp(`^${PROC_CODE.replace('.', '\\.')} - `) }).first();
    await expect(option, `ค้นหัตถการ ${PROC_CODE}`).toBeVisible({ timeout: 20_000 });
    await option.click();
  }
  for (const name of ['วันเริ่มต้น', 'วันสิ้นสุด']) {
    const box = table.getByRole('textbox', { name });
    if (await box.inputValue()) continue;
    await box.click();
    const dd = page.locator('.ant-picker-dropdown:visible').last();
    await dd.locator('.ant-picker-cell-today').first().click();
    const ok = dd.locator('.ant-picker-ok button');
    if (await ok.isVisible().catch(() => false)) await ok.click();
    await page.waitForTimeout(500);
  }
  const site = table.getByRole('spinbutton').first();
  if (!(await site.inputValue())) await site.fill('1');
}

async function openDispositionPanel(page: Page) {
  await openCarePanel(page, 'Disposition', main(page).getByText(DISPOSITION_PANEL, { exact: true }));
  await expect(page.getByTestId('er-disposition-start').or(page.getByTestId('er-disposition-save-draft')).or(page.getByTestId('er-disposition-reopen')).first()).toBeVisible({ timeout: 60_000 });
  // ช่องแพทย์โหลดรายชื่อตามหลังฟอร์ม → รอให้ select แพทย์ผู้สั่งจำหน่ายแสดงค่าที่นิ่ง
  await page.waitForTimeout(3_000);
}

/** summarizedByPractitionerId ของฉบับล่าสุดจาก API (query อ่านอย่างเดียว) */
async function apiDischargePractitionerId(page: Page, authorization: () => string, en: string): Promise<string> {
  const query = 'query ErDischargeSummaryHistory($en: String!) { erDischargeSummaryHistory(en: $en) { action occurredAt snapshot { version summarizedByPractitionerId } } }';
  const res = await page.request.post('/cortex-api/graphql', { headers: { authorization: authorization() }, data: { operationName: 'ErDischargeSummaryHistory', query, variables: { en } } }).catch(() => null);
  const body = (await res?.json().catch(() => ({}))) as { data?: { erDischargeSummaryHistory?: { snapshot?: { version: number; summarizedByPractitionerId?: number | string | null } | null }[] } } | undefined;
  const records = body?.data?.erDischargeSummaryHistory ?? [];
  const latest = [...records].sort((a, b) => (b.snapshot?.version ?? 0) - (a.snapshot?.version ?? 0))[0];
  const id = latest?.snapshot?.summarizedByPractitionerId;
  return id === null || id === undefined ? '-' : String(id);
}

/** ช่อง Systolic ของฟอร์มคัดกรอง — รุ่นเดิม spinbutton ชื่อ Systolic · dev-x 12 พ.ย. 2026 เป็น mb-quantity ไม่มีชื่อช่อง (แบบสเปก SBH-3966) */
function systolicBox(page: Page): Locator {
  const panel = erTriagePanel(page);
  return panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first());
}

/** ฟอร์มคัดกรอง ER รุ่นใหม่ → ESI 3 + สัญญาณชีพ → โซนที่ระบบแนะนำ → บันทึก (แบบสเปก SBH-2362) */
async function triage(page: Page, visit: ErVisit, chiefComplaint: boolean) {
  const panel = erTriagePanel(page);
  await expect(systolicBox(page), 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toBeVisible({ timeout: 90_000 });
  await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint });
  await page.waitForTimeout(3_000);
  const locked = main(page).getByText('ร่างถูกแก้ไขจากที่อื่น', { exact: false });
  for (let i = 0; i < 3 && (await locked.isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).click();
    await page.waitForTimeout(5_000);
  }
  const zones = panel.locator('[class*="er-triage-zone-options"] button');
  await expect(zones.first(), 'ฟอร์มคัดกรองต้องมีตัวเลือกโซน').toBeVisible({ timeout: 20_000 });
  if (!(await zones.and(page.locator('[aria-pressed="true"]')).count())) {
    const zone = zones.filter({ hasText: 'แนะนำ' }).first();
    await expect(zone, 'ต้องมีโซนที่ระบบแนะนำ').toBeVisible({ timeout: 20_000 });
    await zone.scrollIntoViewIfNeeded();
    await zone.click();
    await expect(zone).toHaveAttribute('aria-pressed', 'true');
  }
  await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
  await expect(main(page).getByText('Clinical Summary', { exact: true }), 'บันทึกคัดกรองแล้วต้องไปหน้า Overview').toBeVisible({ timeout: 90_000 });
  await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ');
}

/**
 * Expected ของการ์ด: 3 ช่องแพทย์แสดงชื่อ ไม่ใช่เลข id
 * ภาพ 1 = การวินิจฉัย + หัตถการ · ภาพ 2 (ภาพท้าย step) = แพทย์ผู้สั่งจำหน่าย · ตารางเทียบแสดงก่อน expect
 */
async function checkPractitioners(page: Page, who: string, apiId: string, file: string) {
  await expect(dxPractitioner(page), 'ต้องเห็นแถวการวินิจฉัย K30').toBeVisible({ timeout: 30_000 });
  // ค่ารายชื่อแพทย์อาจโหลดตามหลัง → รอจนทั้ง 3 ช่องมีค่า (ไม่ได้รอให้เป็นชื่อ — ถ้าเป็นเลขให้เห็นตามจริง)
  await expect.poll(async () => (await Promise.all([shown(dxPractitioner(page)), shown(procPractitioner(page)), shown(dischargeBy(page))])).every(Boolean), { timeout: 30_000 }).toBe(true).catch(() => undefined);
  const values = {
    dx: await shown(dxPractitioner(page)),
    proc: await shown(procPractitioner(page)),
    by: await shown(dischargeBy(page)),
  };
  fs.writeFileSync(test.info().outputPath(`${file}.html`), await main(page).innerHTML().catch(() => ''));
  test.info().annotations.push({ type: `ช่องแพทย์ — ${who}`, description: `การวินิจฉัย "${values.dx}" · หัตถการ "${values.proc}" · แพทย์ผู้สั่งจำหน่าย "${values.by}" · summarizedByPractitionerId (API) ${apiId}` });
  console.log(`    ${who}: Dx "${values.dx}" · หัตถการ "${values.proc}" · แพทย์ผู้สั่งจำหน่าย "${values.by}" · API id ${apiId}`);
  await showCompareTable(page, `ช่องแพทย์ในฟอร์ม Disposition — ${who}`, ['บนหน้าจอ', 'ต้องเป็น'], [
    { label: 'การวินิจฉัย Practitioner', values: [values.dx || '(ว่าง)', 'ชื่อแพทย์ ไม่ใช่เลข id'], same: isName(values.dx) },
    { label: 'หัตถการ Practitioner', values: [values.proc || '(ว่าง)', 'ชื่อแพทย์ ไม่ใช่เลข id'], same: isName(values.proc) },
    { label: 'แพทย์ผู้สั่งจำหน่าย', values: [values.by || '(ว่าง)', `ชื่อแพทย์ (id ใน API = ${apiId})`], same: isName(values.by) },
  ], { side: 'right' });

  await dxPractitioner(page).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500);
  await markEvidence(expected(dxPractitioner(page), 'Practitioner = ชื่อแพทย์'), expected(procPractitioner(page), 'Practitioner = ชื่อแพทย์'));
  await snapEvidence(page, `${who} — การวินิจฉัย + หัตถการ`);
  await clearEvidenceMarks(page);
  await dischargeBy(page).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500);
  await markEvidence(expected(dischargeBy(page), 'แพทย์ผู้สั่งจำหน่าย = ชื่อแพทย์'));
  await holdForClip(page, 1_500);

  const wrong = [
    ['การวินิจฉัย Practitioner', values.dx],
    ['หัตถการ Practitioner', values.proc],
    ['แพทย์ผู้สั่งจำหน่าย', values.by],
  ].filter(([, v]) => !isName(v)).map(([label, v]) => `${label} = "${v}"`);
  expect(wrong, `${who}: ช่องแพทย์ต้องแสดงชื่อแพทย์ ไม่ใช่เลข id`).toEqual([]);
}

test.describe(`SBH-3895 Disposition: ช่องแพทย์แสดงชื่อ ไม่ใช่เลข id (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 900_000 });

  let opened: Map<string, ErVisit>;
  let others: { role: string; page: Page }[];

  test.beforeEach(({ page }) => {
    opened = trackOpenedErVisits(page);
    others = [];
  });

  test.afterEach(async ({ page }, info) => {
    for (const other of others) {
      const video = other.page.video();
      await other.page.context().close().catch(() => undefined);
      const file = await video?.path().catch(() => undefined);
      if (!file || !fs.existsSync(file)) continue;
      const target = info.outputPath(`video-${other.role}.webm`);
      fs.copyFileSync(file, target);
      await info.attach(`video-${other.role}`, { path: target, contentType: 'video/webm' });
    }
    await hideCompareTable(page);
    await startClip(page, 'after');
    if (info.status !== info.expectedStatus && process.env.SBH3895_KEEP) {
      for (const v of opened.values()) console.log(`    หลังเทส: ไม่ปิด Visit (SBH3895_KEEP) — SBH3895_VISIT="${v.hn},${v.vn},${v.en}"`);
      return;
    }
    // ผู้ใช้เลือกให้ปิด Visit หลังเก็บหลักฐาน (12 พ.ย. 2026)
    for (const visit of opened.values()) {
      const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
        (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
      );
      info.annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
      console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
    }
  });

  /** ผู้ป่วย AUTO ใหม่ → Visit ER → Triage ESI 3 (หรือใช้ Visit เดิมจาก SBH3895_VISIT) */
  async function prepareVisit(page: Page): Promise<ErVisit> {
    const resume = process.env.SBH3895_VISIT?.split(',').map((s) => s.trim());
    if (resume?.length === 3) {
      const visit = { hn: resume[0], vn: resume[1], en: resume[2] } as ErVisit;
      opened.set(visit.en, visit);
      test.info().annotations.push({ type: 'ผู้ป่วย', description: `ใช้ Visit เดิม HN ${visit.hn} · ${visit.vn} · ${visit.en}` });
      await gotoVisit(page, visit);
      const summary = main(page).getByText('Clinical Summary', { exact: true });
      const systolic = systolicBox(page);
      await expect(summary.or(systolic).first()).toBeVisible({ timeout: 90_000 });
      if (!(await summary.isVisible())) await triage(page, visit, false);
      return visit;
    }
    await gotoErDashboard(page);
    const patient = newTestPatient('Dispo');
    const visit = await registerAndOpenErVisit(page, patient).catch(async (error: Error) => {
      const full = await openVisitDialog(page).getByText(/\(Full\)|ไม่พบเวลาที่สามารถลงได้/).first().isVisible().catch(() => false);
      if (!full) throw error;
      throw new Error(`เปิด Visit ER ไม่ได้ — ช่วงเวลาออกตรวจของแพทย์วันนี้เต็ม (${patient.firstName} ${patient.familyName} ลงทะเบียนแล้วแต่ไม่มี Visit)`);
    });
    const state = `SBH-3895 · เปิด Visit ER + Triage ESI 3 + Disposition (Dx ${DX_CODE} + หัตถการ ${PROC_CODE}) ลงนาม (เทสการ์ด ปิด Visit ท้ายเทส)`;
    if (SYSTEM === 'sbh-prod') recordMockPatient('SBH-3895', patient, visit, state);
    console.log(`    ผู้ป่วย: ${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    test.info().annotations.push({ type: 'ผู้ป่วย', description: `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · VN ${visit.vn} · EN ${visit.en}` });
    await expect(main(page).getByRole('heading', { name: 'คัดกรอง ER', exact: true })).toBeVisible({ timeout: 60_000 });
    await dismissToast(page, 'สร้าง Visit สำเร็จ');
    await triage(page, visit, true);
    return visit;
  }

  test(
    'ช่องแพทย์ของ การวินิจฉัย / หัตถการ / แพทย์ผู้สั่งจำหน่าย แสดงชื่อแพทย์ (user1 · Nurse · Doctor ก่อนและหลังลงนาม)',
    { tag: ['@SBH-3895'], annotation: [linear('SBH-3895')] },
    async ({ page, browser }) => {
      const authorization = trackAuthorization(page);
      let visit!: ErVisit;

      await test.step('เตรียมผู้ป่วย: Visit ER + Triage ESI 3', async () => {
        visit = await prepareVisit(page);
      });

      await openDispositionPanel(page);
      await startClip(page, 'ITEM1-main');

      await checkStep(page, 'SBH-3895 ขั้น 1 user1 เริ่มจำหน่าย + การวินิจฉัย K30 + หัตถการ 89.52', async () => {
        if (await page.getByTestId('er-disposition-start').isVisible()) await startDisposition(page);
        else if (await page.getByTestId('er-disposition-reopen').isVisible()) await reopenDisposition(page);
        await main(page).getByRole('radio', { name: 'Improved', exact: true }).check();
        await main(page).getByRole('radio', { name: 'With Approval', exact: true }).check();
        const diagnosis = await chooseDispositionDiagnosis(page, DX_CODE);
        await fillProcedure(page);
        const picked: string[] = [];
        for (const [label, sel] of [['การวินิจฉัย Practitioner', dxPractitioner(page)], ['หัตถการ Practitioner', procPractitioner(page)], ['แพทย์ผู้สั่งจำหน่าย', dischargeBy(page)]] as const) {
          const name = await chooseIfEmpty(page, sel);
          if (name) picked.push(`${label}: ว่าง → เลือก "${name}"`);
        }
        test.info().annotations.push({ type: 'ช่องแพทย์ตอนเริ่ม (user1)', description: picked.length ? picked.join(' · ') : 'ระบบเติมค่าตั้งต้นให้ครบ 3 ช่อง' });
        const { clinical, finding } = dispositionTextBoxes(page);
        await clinical.fill('ทดสอบ automate SBH-3895');
        await finding.fill('ทดสอบ automate SBH-3895');
        await diagnosis.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await markEvidence(filled(diagnosis, `การวินิจฉัย ${DX_CODE}`), filled(procedureTable(page).locator('.ant-select').nth(1), `หัตถการ ${PROC_CODE}`));
        await holdForClip(page);
        await snapEvidence(page, 'กรอก — การวินิจฉัย + หัตถการ');
        await clearEvidenceMarks(page);
      });

      await checkStep(page, 'SBH-3895 ขั้น 2 user1 กด บันทึกฉบับร่าง แล้วโหลดหน้าใหม่', async () => {
        await markEvidence(clicked(page.getByTestId('er-disposition-save-draft')));
        await holdForClip(page);
        await snapEvidence(page, 'ก่อนกด — บันทึกฉบับร่าง');
        await saveDispositionDraft(page);
        const toast = page.getByText('บันทึกการจำหน่ายผู้ป่วย ER แล้ว');
        await expect(toast).toBeVisible();
        await markEvidence(alerted(toast));
        await holdForClip(page);
        await snapEvidence(page, 'หลังกด — บันทึกฉบับร่างสำเร็จ');
        await clearEvidenceMarks(page);
        await gotoVisit(page, visit);
        await openDispositionPanel(page);
      });

      const apiId = await apiDischargePractitionerId(page, authorization, visit.en);
      await checkStep(page, 'SBH-3895 Expected user1 หลังโหลดหน้า: ช่องแพทย์ 3 ช่องแสดงชื่อ', async () => {
        await checkPractitioners(page, 'user1 หลังบันทึกฉบับร่าง', apiId, 'dispo-user1');
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ---------- หน้าต่าง Nurse ----------
      const nurse = await openPatientAs(browser, 'Nurse', visit.hn, visit);
      others.push({ role: 'Nurse', page: nurse });
      await openDispositionPanel(nurse);
      await checkStep(nurse, 'SBH-3895 Expected Nurse เปิดฟอร์ม: ช่องแพทย์ 3 ช่องแสดงชื่อ', async () => {
        await checkPractitioners(nurse, 'Nurse', apiId, 'dispo-nurse');
      });
      await hideCompareTable(nurse);
      await nurse.context().close().catch(() => undefined);

      // ---------- หน้าต่าง Doctor ----------
      const doctor = await openPatientAs(browser, 'Doctor', visit.hn, visit);
      others.push({ role: 'Doctor', page: doctor });
      const doctorAuth = trackAuthorization(doctor);
      await openDispositionPanel(doctor);
      await checkStep(doctor, 'SBH-3895 Expected Doctor เปิดฟอร์ม: ช่องแพทย์ 3 ช่องแสดงชื่อ', async () => {
        await checkPractitioners(doctor, 'Doctor ก่อนลงนาม', apiId, 'dispo-doctor');
      });
      await hideCompareTable(doctor);
      await clearEvidenceMarks(doctor);

      await checkStep(doctor, 'SBH-3895 ขั้น 3 Doctor กด ลงนาม แล้วโหลดหน้าใหม่', async () => {
        await expect(doctor.getByTestId('er-disposition-finalize')).toBeEnabled({ timeout: 60_000 });
        await markEvidence(clicked(doctor.getByTestId('er-disposition-finalize')));
        await holdForClip(doctor);
        await snapEvidence(doctor, 'ก่อนกด — Doctor ลงนาม');
        await signDisposition(doctor);
        const toast = doctor.getByText('ลงนามการจำหน่ายผู้ป่วย ER แล้ว');
        await toast.hover({ trial: true }).catch(() => undefined);
        await markEvidence(alerted(toast), expected(doctor.getByTestId('er-disposition-reopen'))).catch(() => markEvidence(expected(doctor.getByTestId('er-disposition-reopen'))));
        await holdForClip(doctor);
        await snapEvidence(doctor, 'หลังกด — ลงนามสำเร็จ');
        await clearEvidenceMarks(doctor);
        await doctor.reload();
        await expect(doctor.getByRole('main').getByText(`HN ${visit.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
        await openDispositionPanel(doctor);
      });

      const signedId = await apiDischargePractitionerId(doctor, doctorAuth, visit.en);
      await checkStep(doctor, 'SBH-3895 Expected Doctor หลังลงนาม: ช่องแพทย์ 3 ช่องแสดงชื่อ', async () => {
        await expect(doctor.getByTestId('er-disposition-reopen')).toBeVisible();
        await checkPractitioners(doctor, 'Doctor หลังลงนาม', signedId, 'dispo-doctor-signed');
      });
      await hideCompareTable(doctor);
      await clearEvidenceMarks(doctor);

      await checkStep(doctor, 'SBH-3895 อ้างอิง ฟอร์มย้อนหลังฉบับลงนาม: แพทย์ผู้สั่งจำหน่าย', async () => {
        const popover = await openDispositionHistory(doctor);
        const entry = dispositionHistoryEntries(popover).filter({ hasText: 'ฉบับที่ลงนามล่าสุด' }).first();
        const dialog = await openDispositionHistoryForm(doctor, entry);
        const fields = await readDispositionHistoryForm(dialog);
        fs.writeFileSync(test.info().outputPath('history-form.json'), JSON.stringify(fields, null, 2));
        const formValue = await shown(dischargeBy(doctor)).catch(() => '');
        const historyValue = fields['แพทย์ผู้สั่งจำหน่าย'] ?? '';
        test.info().annotations.push({ type: 'ฟอร์มย้อนหลังฉบับลงนาม', description: `แพทย์ผู้สั่งจำหน่าย "${historyValue}" · ในฟอร์มหลัก "${formValue}" · id ${signedId}` });
        const row = dialog.locator('tr.ant-descriptions-row').filter({ hasText: 'แพทย์ผู้สั่งจำหน่าย' }).first();
        await row.scrollIntoViewIfNeeded();
        await markEvidence(expected(row, 'ชื่อแพทย์ในฉบับที่ลงนาม'));
        await holdForClip(doctor, 2_000);
        expect(isName(historyValue), `ฟอร์มย้อนหลัง: แพทย์ผู้สั่งจำหน่าย ต้องเป็นชื่อ (ได้ "${historyValue}")`).toBe(true);
      });
      await closeDispositionHistoryForm(doctor);
      await closeDispositionHistory(doctor).catch(() => undefined);
    },
  );
});
