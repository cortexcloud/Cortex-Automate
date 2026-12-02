import type { Locator, Page } from '@playwright/test';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { capturePrintJobs } from '../helpers/functions/print-capture';
import { BizSim } from './bizsim';
import { OPD, gotoLabWorklist, viewResult, type PrintCapture } from './bizsim-opd';
import { expect, test } from './fixtures';
import {
  NUR_ISSUES,
  addOrder,
  bannerText,
  bannerVitals,
  checkedInRow,
  dockTab,
  fillEmrScreening,
  fillWalkInScreening,
  iconColors,
  iconPopover,
  nextGroupSave,
  norm,
  openEmr,
  openWalkIn,
  rightMenu,
  scheduleAndCheckIn,
  signOrdersNow,
  walkInRequestRow,
  type NurVisit,
} from './station-nur';
import { closeRegVisit, options } from './station-reg';
import { SYSTEM } from './uat-er';

// หมวด NUR (พยาบาลคัดกรอง / Walk-in) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 1 ธ.ค. 2026 (decisions R277)
// ผู้ใช้เลือก: ครบ 6 ข้อ (รวมที่เคย Skip) · Super_User อย่างเดียว · NUR-005 ทำจนมีผล · NUR-003 กรณีไม่มี Slot ตรวจแค่หน้าลงตาราง (ไม่สร้างนัด)
// หมวดนี้ไม่มี Note ปัญหาเดิม · ยังไม่ลงผลชีต / Linear (รอผู้ใช้สั่ง) · ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-NUR-00x-<ลำดับ>" ปิด Visit ท้ายข้อ
// NUR-005 = ส่วนแรก (สั่ง + เทียบสถานะก่อนเช็คอิน) ไม่ปิด Visit — ทำต่อจนมีผลด้วยตัวสำรวจ nur-explore (ผลจริงลบไม่ได้ จึงไม่รันซ้ำ)
// รันทีละข้อ เปิดจอ (ต้องใส่ --grep ทุกครั้ง):
//   PLAYWRIGHT_HTML_OUTPUT_DIR=.cache/nur-report npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-NUR --headed --grep "@NUR-001" --project=chrome --no-deps --output=.cache/run-nur

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(30 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const open = new Map<string, string>();
  return { run, authorization, print, open };
}

async function finishCase(page: Page, run: BizSim, open: Map<string, string>) {
  for (const [vn, hn] of [...open]) {
    await run.step(`ปิด Visit ${vn} ท้ายข้อ`, async (s) => {
      s.note(await closeRegVisit(page, hn, vn));
      open.delete(vn);
    }, { pre: true });
  }
  for (const [vn, hn] of open) console.log(`  ⚠ Visit ยังเปิดอยู่: HN ${hn} VN ${vn}`);
  console.log(`  ผล: ${await run.save()}`);
}

/** ขั้นเตรียม: ผู้ป่วยใหม่ + Visit Walk-in (checkIn = ลงตาราง + เช็คอินด้วย) */
async function prepare(c: Awaited<ReturnType<typeof startCase>>, page: Page, caseId: string, checkIn: boolean): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step(`เตรียม: ผู้ป่วยใหม่ + Visit Walk-in${checkIn ? ' + ลงตาราง + เช็คอิน' : ''}`, async (s) => {
    v = await openWalkIn(page, c.authorization(), c.print, caseId);
    c.open.set(v.vn, v.hn);
    Object.assign(c.run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}`, gender: v.patient.gender });
    s.note(`HN ${v.hn} · VN ${v.vn} · EN ${v.en} · ${v.patient.gender}`);
    if (checkIn) s.note(await scheduleAndCheckIn(page, v));
    s.provide('visit');
  }, { pre: true });
  return v;
}

test(`NUR-001 คัดกรองก่อนพบแพทย์ V/S + ฟอร์มคัดกรอง (${SYSTEM})`, { tag: '@NUR-001' }, async ({ page }) => {
  const c = await startCase(page, 'NUR-001', 'คัดกรองก่อนพบแพทย์ (V/S + ฟอร์มคัดกรอง)');
  const { run } = c;
  const complaint = 'ปวดหัว 1 วัน';
  const illness = 'ปวดหัว 1 วัน ไม่มีไข้ (NUR-001)';
  try {
    const v = await prepare(c, page, 'NUR-001', true);
    const form = page.locator('sbh-general-opd-pre-assessment-v2').filter({ visible: true }).last();
    await run.step('1 เปิดผู้ป่วยจากรายการผู้ป่วยนอก', async (s) => {
      const row = await checkedInRow(page, v!.hn);
      await markEvidence(expected(row));
      await snapEvidence(page, 'รายการผู้ป่วยนอก ก่อนคัดกรอง');
      s.note(`ไอคอนก่อนคัดกรอง ${JSON.stringify(await iconColors(row))}`);
      await openEmr(page, v!);
      await markEvidence(expected(dockTab(page, 'OPD')), expected(bannerVitals(page)));
      s.note(`แถบหัวก่อนคัดกรอง: ${await bannerText(page)}`);
      s.provide('emr');
    }, { needs: ['visit'] });
    await run.step('2-4 เมนูขวา ฟอร์มคัดกรอง, กรอก V/S + คัดกรอง แล้วบันทึก', async (s) => {
      await rightMenu(page, 'ฟอร์มคัดกรอง');
      await expect(dockTab(page, 'ฟอร์มคัดกรอง')).toBeVisible({ timeout: 60_000 });
      await fillEmrScreening(form, complaint, illness);
      await form.getByPlaceholder('Systolic', { exact: true }).first().scrollIntoViewIfNeeded();
      const save = page.getByRole('main').getByRole('button', { name: /บันทึก/ }).filter({ visible: true }).and(page.locator('button:has-text("บันทึก")')).filter({ hasNotText: 'Note to nurse' }).first();
      await markEvidence(filled(form.getByPlaceholder('Systolic', { exact: true }).first()), expected(save));
      await snapEvidence(page, 'ก่อนกด — บันทึกฟอร์มคัดกรอง');
      const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_pre_assessment_v2'), { timeout: 40_000 });
      await save.click();
      const res = await saved;
      expect(res.status(), `บันทึกฟอร์มคัดกรอง ${res.status()} ${(await res.text().catch(() => '')).slice(0, 200)}`).toBe(201);
      const by = page.getByText(/^แก้ไขล่าสุดโดย:/).filter({ visible: true }).last();
      await expect(by).toBeVisible({ timeout: 20_000 });
      await markEvidence(expected(by), expected(form.getByPlaceholder('Systolic', { exact: true }).first()));
      s.note(`บันทึก ${res.status()}`);
      s.provide('saved');
    }, { needs: ['emr'] });
    await run.step('5 V/S แสดงบน Patient Banner', async (s) => {
      await page.reload();
      await expect(bannerVitals(page)).toHaveAttribute('aria-label', /120\/80/, { timeout: 60_000 });
      const text = await bannerText(page);
      for (const want of ['120/80', 'ชีพจร 78', 'หายใจ 18', '36.8', '98%', 'ปวด 2']) expect(text, `แถบหัวต้องมี ${want}`).toContain(want);
      await markEvidence(expected(bannerVitals(page)), expected(page.getByText('22.49', { exact: true }).first()));
      s.note(`โหลดหน้าใหม่แล้วแถบหัวแสดง ${text} · BMI 22.49`);
    }, { needs: ['saved'] });
    await run.step('ตรวจเพิ่ม: ข้อมูลคัดกรองขึ้นใน OPD Note และไอคอนในรายการผู้ป่วยนอก', async (s) => {
      const note = page.locator('sbh-general-opd-note-v2').filter({ visible: true }).first();
      // placeholder ซ้ำหลายชั้น (ตัวห่อไม่มีค่า) → อ่านค่าจาก textarea ทุกตัว
      const cc = note.locator('textarea[placeholder="สรุปอาการและอื่น ๆ"]').filter({ visible: true }).last();
      await expect.poll(() => note.locator('textarea').evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value)), { message: 'OPD Note ต้องดึง Chief Complaint จากฟอร์มคัดกรอง', timeout: 60_000 }).toContain(complaint);
      await markEvidence(expected(cc));
      await snapEvidence(page, 'OPD Note ดึงข้อมูลคัดกรอง');
      const row = await checkedInRow(page, v!.hn);
      const colors = await iconColors(row);
      await markEvidence(expected(row.locator('[data-kind="triage"]')), expected(row.locator('[data-kind="vital-sign"]')));
      s.note(`OPD Note ได้ Chief Complaint "${complaint}" · ไอคอน ${JSON.stringify(colors)}`);
      expect(colors.triage).toBe('เขียว');
      expect(colors['vital-sign']).toBe('เขียว');
    }, { needs: ['saved'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`NUR-002 Pre-assessment จากคำขอ Walk-in SBH-2699 (${SYSTEM})`, { tag: '@NUR-002' }, async ({ page }) => {
  const c = await startCase(page, 'NUR-002', 'เปิด Pre-assessment form จากหน้าคำขอ Walk-in (SBH-2699)');
  const { run } = c;
  const drawer = page.getByRole('dialog').filter({ hasText: 'แบบคัดกรอง' }).filter({ visible: true }).first();
  const openDrawer = async (hn: string): Promise<Locator> => {
    const { row } = await walkInRequestRow(page, hn);
    const button = row.getByRole('button', { name: 'แบบคัดกรอง' });
    await markEvidence(expected(button));
    await snapEvidence(page, 'ปุ่มคัดกรองของแถว');
    const state = (await button.getAttribute('class'))?.match(/pre-assessment-button--(\w+?)_/)?.[1] ?? '-';
    await button.click();
    await expect(drawer.getByText('Vital signs general').first()).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(4_000);
    run.facts.buttonState = state;
    return button;
  };
  try {
    const v = await prepare(c, page, 'NUR-002', false);
    await run.step('1-3 กดคัดกรองในแท็บคำขอ Walk-in แล้วเปิดฟอร์มของ Visit นี้', async (s) => {
      const { row } = await walkInRequestRow(page, v!.hn);
      const raw = page.getByRole('columnheader', { name: 'referInLabel' }).first();
      if (await raw.isVisible().catch(() => false)) await s.bug(NUR_ISSUES.rawLabel, 'หัวคอลัมน์ของแท็บคำขอ Walk-in แสดงคำว่า referInLabel', { target: raw });
      await expect(row).toBeVisible();
      await openDrawer(v!.hn);
      const en = drawer.getByText(new RegExp(`EN\\s*${v!.en}`)).first();
      await expect(en, 'ฟอร์มต้องเป็นของ Visit นี้').toBeVisible();
      await markEvidence(expected(en));
      s.note(`เปิดฟอร์มรุ่นใหม่ General OPD pre-assessment ของ ${v!.en} · สถานะปุ่ม ${run.facts.buttonState}`);
      s.provide('form');
    }, { needs: ['visit'] });
    await run.step('ตรวจส่วนของฟอร์มตามเพศผู้ป่วย', async (s) => {
      const female = drawer.getByText('Female screening general').first();
      if (v!.patient.gender === 'ชาย' && (await female.count())) {
        await female.scrollIntoViewIfNeeded();
        await s.bug(NUR_ISSUES.femaleForMale, 'ผู้ป่วยเพศชาย แต่ฟอร์มมีส่วน Female screening general', { target: female });
      } else s.note(`ผู้ป่วยเพศ${v!.patient.gender}`);
    }, { needs: ['form'] });
    await run.step('4 กรอก V/S + ข้อมูลคัดกรอง แล้วบันทึก', async (s) => {
      await fillWalkInScreening(page, drawer, 'ปวดหัว 1 วัน', 'ปวดหัว 1 วัน ไม่มีไข้ (NUR-002)');
      const save = drawer.getByRole('button', { name: 'บันทึก', exact: true }).first();
      await save.scrollIntoViewIfNeeded();
      await markEvidence(expected(save));
      // แถบ "ร่างถูกแก้ไขจากที่อื่น" ทำให้กดบันทึกแล้วไม่ส่ง /saves → ใช้ปุ่มที่ระบบให้ก่อน (สูงสุด 3 ครั้ง)
      const conflict = drawer.getByText('ร่างถูกแก้ไขจากที่อื่น').first();
      if (await conflict.isVisible().catch(() => false)) {
        await s.bug(NUR_ISSUES.draftConflict, 'กรอกฟอร์มคนเดียว แต่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" ต้องกดลองเก็บร่างอีกครั้งก่อนบันทึก', { target: conflict });
        for (let i = 0; i < 3 && (await conflict.isVisible().catch(() => false)); i++) {
          const retry = drawer.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).first();
          if (!(await retry.isVisible().catch(() => false))) break;
          await retry.click();
          await page.waitForTimeout(5_000);
        }
        s.note(`หลังลองเก็บร่าง: ${(await drawer.locator('.ant-alert').allInnerTexts()).map(norm).join(' / ')}`);
        await markEvidence(expected(save));
      }
      await snapEvidence(page, 'ก่อนกด — บันทึกแบบคัดกรอง');
      const saved = nextGroupSave(page);
      await save.click();
      const res = await saved;
      const body = (await res?.text().catch(() => '')) ?? '';
      const alert = drawer.locator('.ant-alert').first();
      await expect(alert).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(2_000);
      s.note(`saves ${res?.status() ?? 'ไม่ถูกส่ง'} · แถบ: ${(await drawer.locator('.ant-alert').allInnerTexts()).map(norm).join(' / ')}`);
      if (!res?.ok()) {
        await s.bug(NUR_ISSUES.walkInSave503, `กดบันทึกแล้วไม่สำเร็จ (${res?.status() ?? 'ไม่มีคำขอ'} ${body.match(/"errorCode":"(\w+)"/)?.[1] ?? ''}) ขึ้น "${norm(await alert.innerText())}"`, { target: alert });
        s.provide('saveFailed');
      } else {
        await markEvidence(expected(alert));
        s.provide('saved');
      }
    }, { needs: ['form'] });
    await run.step('5 สถานะคัดกรองในแท็บคำขอ Walk-in และเปิดฟอร์มซ้ำ', async (s) => {
      await page.goto('/cortex/apps');
      const button = await openDrawer(v!.hn);
      const alert = drawer.locator('.ant-alert').first();
      await expect(alert).toBeVisible({ timeout: 20_000 });
      await markEvidence(expected(alert));
      s.note(`ปุ่มคัดกรองหลังเปิดหน้าใหม่ = ${run.facts.buttonState} · แถบ "${norm(await alert.innerText())}" · Systolic = "${await drawer.locator('input[placeholder="Systolic"]').first().inputValue()}"`);
      await expect(button).toBeAttached();
      s.provide('reopened');
      if (run.has('saveFailed')) s.note('สถานะไม่เปลี่ยนเป็นคัดกรองแล้ว เพราะบันทึกไม่สำเร็จ');
    }, { needs: ['form'] });
    await run.step('6 ลงตารางแล้วตรวจข้อมูลคัดกรองใน EMR', async (s) => {
      await page.goto('/cortex/apps');
      s.note(await scheduleAndCheckIn(page, v!));
      await openEmr(page, v!);
      await rightMenu(page, 'ฟอร์มคัดกรอง');
      const old = page.locator('sbh-general-opd-pre-assessment-v2').filter({ visible: true }).last();
      await expect(old.getByPlaceholder('Systolic', { exact: true }).first()).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(3_000);
      const systolic = await old.getByPlaceholder('Systolic', { exact: true }).first().inputValue();
      s.note(`แถบหัว: ${await bannerText(page)} · ฟอร์มคัดกรองใน EMR Systolic = "${systolic}"`);
      await s.bug(NUR_ISSUES.formMismatch, `เมนูฟอร์มคัดกรองใน EMR เปิดฟอร์มเดิม (มีระดับความเร่งด่วน) ไม่ใช่ General OPD pre-assessment ที่คำขอ Walk-in ใช้ และไม่มีข้อมูลที่กรอกไว้ (บันทึกจากคำขอ Walk-in ${run.has('saved') ? 'สำเร็จ' : 'ไม่สำเร็จ'})`, { target: dockTab(page, 'ฟอร์มคัดกรอง') });
    }, { needs: ['reopened'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`NUR-003 จัดการคำขอ Walk-in และ assign แพทย์ (${SYSTEM})`, { tag: '@NUR-003' }, async ({ page }) => {
  const c = await startCase(page, 'NUR-003', 'จัดการคำขอ Walk-in และ assign แพทย์');
  const { run } = c;
  const main = page.getByRole('main');
  try {
    const v = await prepare(c, page, 'NUR-003', false);
    await run.step('1-2 รายการคำขอ Walk-in แสดงคนไข้ที่เพิ่งเปิด Visit', async (s) => {
      const { tab, row } = await walkInRequestRow(page, v!.hn);
      await page.getByRole('button', { name: 'ขยายแถบนำทาง' }).click();
      const menu = page.getByText('รายการผู้ป่วยนอก', { exact: true }).filter({ visible: true }).first();
      await expect(menu).toBeVisible();
      await markEvidence(expected(menu));
      await snapEvidence(page, 'เมนูนำทาง (มุมซ้ายบน)');
      s.note(`เมนู Walk-in request แยก = ${await page.getByText(/รายการผู้ป่วย Walk-in request/).count()} รายการ (อยู่เป็นแท็บคำขอ Walk-in ในรายการผู้ป่วยนอก)`);
      await page.keyboard.press('Escape');
      await page.mouse.click(1_200, 900);
      await markEvidence(expected(tab), expected(row));
      s.note(norm(await row.innerText()));
      s.provide('listed');
    }, { needs: ['visit'] });
    await run.step('4 แพทย์ไม่มีตารางวันนี้ ตรวจว่าทำนัดหมายต่อได้ไหม', async (s) => {
      const { row } = await walkInRequestRow(page, v!.hn);
      await row.getByRole('button', { name: 'ลงตาราง' }).click();
      const dialog = page.getByRole('dialog', { name: 'ลงตารางแพทย์' });
      await expect(dialog.getByText(`HN ${v!.hn}`, { exact: true })).toBeVisible();
      const select = dialog.locator('.ant-select').filter({ has: page.locator('#physician-select') });
      await select.click();
      await page.locator('#physician-select').fill('load-test');
      await options(page).filter({ hasText: 'load-test' }).first().click();
      const empty = dialog.getByText('ไม่พบตารางตรวจ');
      await expect(empty).toBeVisible({ timeout: 20_000 });
      const save = dialog.getByRole('button', { name: 'บันทึก' });
      await expect(save, 'ไม่มี Slot ต้องบันทึกไม่ได้').toBeDisabled();
      const actions = (await dialog.getByRole('button').allInnerTexts()).map(norm).filter(Boolean);
      s.note(`ไม่พบตารางตรวจ · บันทึกกดไม่ได้ · ปุ่มในหน้าต่าง: ${actions.join(' / ')}`);
      if (!actions.some((t) => /นัดหมาย/.test(t)) && !(await dialog.getByText(/ทำนัด|สร้างนัด/).count())) {
        await s.bug(NUR_ISSUES.noAppointmentLink, 'แพทย์ไม่มีตารางตรวจวันนี้ หน้าลงตารางขึ้น "ไม่พบตารางตรวจ" และบันทึกไม่ได้ แต่ไม่มีปุ่มไปทำนัดหมาย มีแค่ลิงก์เปิดหน้าตารางตรวจพิเศษแพทย์', { target: empty });
      }
      await dialog.getByRole('button', { name: 'ยกเลิก' }).click();
      await expect(dialog).toBeHidden();
    }, { needs: ['listed'] });
    await run.step('3 assign แพทย์ แล้วคนไข้ย้ายไปแท็บเช็คอิน', async (s) => {
      s.note(await scheduleAndCheckIn(page, v!));
      const row = await checkedInRow(page, v!.hn);
      await expect(row, 'แถวต้องแสดงแพทย์ที่ assign').toContainText('วิชัย');
      await markEvidence(expected(row));
      s.note(norm(await row.innerText()));
      await snapEvidence(page, 'แท็บเช็คอิน หลัง assign แพทย์');
      await main.getByRole('tab', { name: /^(คำขอ Walk-in|walk-in-request)/ }).click();
      await page.waitForTimeout(4_000);
      expect(await main.locator('tr.ant-table-row').filter({ hasText: `HN ${v!.hn}` }).count(), 'ต้องไม่อยู่ในคำขอ Walk-in แล้ว').toBe(0);
      await markEvidence(expected(main.getByRole('tab', { name: /^(คำขอ Walk-in|walk-in-request)/ })));
    }, { needs: ['listed'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`NUR-004 บันทึกประวัติการแพ้ยา (${SYSTEM})`, { tag: '@NUR-004' }, async ({ page }) => {
  const c = await startCase(page, 'NUR-004', 'บันทึกประวัติการแพ้ยา');
  const { run } = c;
  const panel = page.getByRole('main').getByRole('tabpanel', { name: 'แพ้ยา' });
  const openPanel = async () => {
    await rightMenu(page, 'บันทึกการแพ้');
    await expect(panel.getByText('ปฏิเสธการแพ้ยา', { exact: true })).toBeVisible({ timeout: 60_000 });
  };
  const save = async () => {
    const created = graphqlMutation(page, 'CreateMedicationAllergy', 40_000);
    await panel.getByRole('button', { name: /บันทึก/ }).click();
    const body = (await (await created).json()) as { data?: { createMedicationAllergy?: unknown }; errors?: { message: string }[] };
    expect(body.errors, `บันทึกไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBeUndefined();
  };
  try {
    const v = await prepare(c, page, 'NUR-004', true);
    await run.step('1ก ระบุว่าไม่มีประวัติแพ้ยา', async (s) => {
      await openEmr(page, v!);
      await openPanel();
      const deny = panel.getByText('ปฏิเสธการแพ้ยา', { exact: true });
      await deny.click();
      await markEvidence(filled(deny));
      await snapEvidence(page, 'ก่อนกด — ปฏิเสธการแพ้ยา');
      await save();
      const nkda = page.getByText('NKDA', { exact: true }).first();
      await expect(nkda, 'แถบหัวต้องขึ้น NKDA').toBeVisible({ timeout: 30_000 });
      await markEvidence(expected(nkda));
      s.note('Patient Banner ขึ้น NKDA');
      s.provide('nkda');
    }, { needs: ['visit'] });
    await run.step('1ข บันทึกการแพ้ยา แล้วแสดงบน Patient Banner', async (s) => {
      await openPanel();
      const drug = panel.getByRole('combobox', { name: '* ชื่อยา' });
      await drug.click();
      await drug.fill('ibuprofen');
      const option = options(page).filter({ hasText: /^ibuprofen \(/i }).first();
      await expect(option).toBeVisible({ timeout: 20_000 });
      const name = norm(await option.innerText());
      await option.click();
      await panel.getByRole('combobox', { name: '* ประเภทของการแพ้ยา' }).click();
      await expect(options(page).first()).toBeVisible();
      const rash = options(page).filter({ hasText: /คัน|ผื่น|rash|urticaria/i }).first();
      await ((await rash.count()) ? rash : options(page).first()).click();
      await panel.getByText('บันทึกประวัติการแพ้', { exact: true }).click();
      await panel.getByRole('textbox', { name: '* สรุปอาการแพ้' }).fill('ผื่นคันหลังกินยา (NUR-004)');
      // 1 ธ.ค. 2026: ผลการประเมินเป็นช่องบังคับให้เลือกเอง (ต.ค. ล็อกเป็น Unconfirmed)
      await panel.locator('.ant-select').filter({ has: page.locator('#evaluationResult') }).click(); // ช่องนี้ไม่มีชื่อกำกับ
      await expect(options(page).first()).toBeVisible({ timeout: 15_000 });
      s.note(`ผลการประเมินที่เลือกได้: ${(await options(page).allInnerTexts()).map(norm).join(' / ')}`);
      const assess = options(page).filter({ hasText: /unconfirm|possible/i }).first();
      await ((await assess.count()) ? assess : options(page).first()).click();
      await panel.getByRole('combobox', { name: '* Severity' }).click();
      await options(page).filter({ hasText: /^Mild$/ }).first().click();
      await panel.getByRole('combobox', { name: '* การแจ้งข้อมูลการแพ้ยาคนไข้' }).click();
      await options(page).filter({ hasText: /ให้ประวัติเอง/ }).first().click();
      await markEvidence(filled(drug));
      await snapEvidence(page, 'ก่อนกด — บันทึกการแพ้ยา');
      await save();
      await page.waitForTimeout(3_000);
      await page.reload();
      const banner = page.getByText(/ibuprofen/i).filter({ visible: true }).first();
      await expect(banner, 'แถบหัวต้องแสดงยาที่แพ้').toBeVisible({ timeout: 60_000 });
      const nkda = await page.getByText('NKDA', { exact: true }).filter({ visible: true }).count();
      await markEvidence(expected(banner));
      s.note(`บันทึก ${name} · แถบหัวแสดง "${norm(await banner.innerText())}" · ยังมี NKDA ค้าง = ${nkda ? 'มี' : 'ไม่มี'}`);
      expect(nkda, 'บันทึกแพ้ยาแล้วต้องไม่ขึ้น NKDA').toBe(0);
    }, { needs: ['nkda'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ส่วนแรกของ NUR-005: สั่ง Lab + X-ray แล้วเทียบสถานะก่อนเช็คอิน (จบแล้ว Visit ยังเปิด — ทำต่อด้วย nur-explore)
test(`NUR-005 เช็คสถานะผล Lab / IMG — ก่อนเช็คอินห้อง (${SYSTEM})`, { tag: '@NUR-005' }, async ({ page }) => {
  const c = await startCase(page, 'NUR-005', 'เช็คสถานะผล Lab / IMG ก่อนส่งเข้าห้องตรวจ');
  const { run } = c;
  const main = page.getByRole('main');
  const lab = OPD.futureLab.code;
  const img = OPD.futureImg.code;
  try {
    const v = await prepare(c, page, 'NUR-005', true);
    await run.step('เตรียม: สั่ง Lab + X-ray วันนี้', async (s) => {
      await openEmr(page, v!);
      const labRow = await addOrder(page, lab);
      const imgRow = await addOrder(page, img);
      await signOrdersNow(page);
      await page.waitForTimeout(4_000);
      await markEvidence(expected(labRow), expected(imgRow));
      s.note(`ส่งคำสั่งแล้ว: ${norm(await labRow.innerText())} / ${norm(await imgRow.innerText())}`);
      s.provide('ordered');
    }, { needs: ['visit'], pre: true });
    await run.step('1 เมนูซ้าย Lab result / Imaging result ก่อนมีผล', async (s) => {
      for (const menu of ['Lab result', 'Imaging result'] as const) s.note(`${menu}: ${(await viewResult(page, menu)).empty ? 'No data' : 'มีข้อมูล'}`);
    }, { needs: ['ordered'] });
    await run.step('2ก สถานะที่ห้อง Lab ก่อนเช็คอิน', async (s) => {
      await gotoLabWorklist(page);
      await page.goto(`/cortex/lab/task-list?tab=initiated&hn=${v!.hn}`);
      await expect(main.getByPlaceholder('ค้นหา HN').first()).toHaveValue(v!.hn, { timeout: 30_000 });
      const toggle = main.locator('[data-testid^="lab-task-toggle-"]').first();
      await expect(toggle, 'ต้องมีงานที่ห้อง Lab').toBeVisible({ timeout: 40_000 });
      await expect(main.getByText(`HN ${v!.hn}`).first()).toBeVisible();
      run.facts.labTaskId = (await toggle.getAttribute('data-testid'))!.replace(/\D/g, '');
      const status = main.getByText('รอเช็คอิน', { exact: true }).filter({ visible: true }).last();
      await markEvidence(expected(main.getByText(`HN ${v!.hn}`).first()), expected(status));
      s.note(`งาน Lab ${run.facts.labTaskId} · รอเช็คอิน · ${(await main.innerText()).match(/LIS: \w+/)?.[0] ?? ''}`);
      s.provide('labTask');
    }, { needs: ['ordered'] });
    await run.step('2ข สถานะในรายการผู้ป่วยนอกเทียบกับห้อง Lab', async (s) => {
      const row = await checkedInRow(page, v!.hn);
      s.note(`ไอคอน ${JSON.stringify(await iconColors(row))}`);
      const imaging = await iconPopover(page, row, 'imaging');
      await markEvidence(expected(imaging.popover));
      await snapEvidence(page, 'หน้าต่าง IMG ก่อนเช็คอิน');
      s.note(`IMG: ${imaging.text}`);
      await page.mouse.click(1_200, 900);
      await page.waitForTimeout(1_000);
      const labPop = await iconPopover(page, row, 'lab');
      s.note(`LAB: ${labPop.text}`);
      if (/ยังไม่ตรวจ/.test(labPop.text) && /รายงานผล:\s*\d/.test(labPop.text)) {
        await s.bug(NUR_ISSUES.labReportedTime, `ยังไม่มีผล (ห้อง Lab รอเช็คอิน) แต่หน้าต่าง LAB แสดง "${labPop.text.match(/รายงานผล:[^ด]*/)?.[0]?.trim()}" ซึ่งเป็นเวลาสั่ง`, { target: labPop.popover });
      } else await markEvidence(expected(labPop.popover));
    }, { needs: ['labTask'] });
  } finally {
    console.log(`  ⚠ ยังไม่ปิด Visit (ทำต่อจนมีผล): ${JSON.stringify(run.facts)}`);
    console.log(`  ผล: ${await run.save()}`);
  }
});

test(`NUR-006 Med reconcile บันทึกยาเดิม (${SYSTEM})`, { tag: '@NUR-006' }, async ({ page }) => {
  const c = await startCase(page, 'NUR-006', 'ทำ Med reconcile (บันทึกยาเดิม)');
  const { run } = c;
  const main = page.getByRole('main');
  const remark = 'ยาจากร้านยา (NUR-006)';
  try {
    const v = await prepare(c, page, 'NUR-006', true);
    await run.step('1-2 เมนูขวา Reconcile Med แล้วกรอกยาจากที่อื่น', async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'Reconcile Med');
      await expect(main.getByText('ประวัติการใช้ยา', { exact: true })).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(2_000);
      await main.getByText(/ยาที่ได้รับก่อนเข้ารักษาในโรงพยาบาล/).locator('xpath=following::label[1]').click();
      const row = main.locator('table').filter({ hasText: 'รายการยา' }).filter({ visible: true }).last().locator('tbody tr').filter({ has: page.getByRole('textbox', { name: 'Remark' }) }).first();
      await row.locator('.ant-select').first().click();
      await page.keyboard.type('paracetamol 500', { delay: 40 });
      const first = options(page).filter({ hasText: /paracetamol/i }).first();
      await expect(first).toBeVisible({ timeout: 20_000 });
      const labels = (await options(page).allInnerTexts()).map(norm);
      const cut = await options(page).evaluateAll((els) => els.filter((e) => [e, ...Array.from(e.querySelectorAll('*'))].some((n) => n.scrollWidth > n.clientWidth + 1)).length);
      s.note(`ค้นเจอ ${labels.length} รายการ เช่น ${labels[0]}`);
      if (cut > 1) await s.bug(NUR_ISSUES.reconcileTruncated, `ค้น "paracetamol 500" เจอ ${labels.length} รายการ แต่ชื่อยาถูกตัดเหลือ "PARA…" ${cut} รายการ จึงแยกไม่ออกว่าเป็นยาตัวไหน`, { target: page.locator('.ant-select-dropdown').filter({ visible: true }).last() });
      await first.click();
      await row.getByRole('textbox', { name: 'ระบุ' }).fill('1 เม็ด เมื่อปวด ทุก 6 ชม.');
      await row.getByRole('spinbutton', { name: 'ระบุ' }).fill('10');
      await row.locator('.ant-select').nth(1).click();
      await expect(options(page).first()).toBeVisible();
      await options(page).first().click();
      await row.getByRole('textbox', { name: 'Continue / Change / Hold / Stop' }).fill('Continue');
      await row.getByRole('textbox', { name: 'Remark' }).fill(remark);
      await markEvidence(filled(row));
      s.provide('filled');
      run.facts.drug = labels[0];
    }, { needs: ['visit'] });
    await run.step('3 กดยืนยัน แล้วเปิดดูซ้ำข้อมูลครบ', async (s) => {
      const confirm = main.getByRole('button').filter({ hasText: 'ยืนยัน' }).filter({ visible: true }).first();
      await markEvidence(expected(confirm));
      await snapEvidence(page, 'ก่อนกด — ยืนยัน Reconcile Med');
      const saved = graphqlMutation(page, 'UpsertOpdMedicationReconcile', 40_000);
      await confirm.click();
      const body = (await (await saved).json()) as { errors?: { message: string }[] };
      expect(body.errors, `Reconcile Med ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBeUndefined();
      await page.waitForTimeout(3_000);
      await page.reload();
      await expect(dockTab(page, 'OPD')).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(4_000);
      await rightMenu(page, 'Reconcile Med');
      const remarkBox = main.getByRole('textbox', { name: 'Remark' }).filter({ visible: true }).first();
      await expect(remarkBox, 'เปิดซ้ำต้องเห็นยาที่บันทึก').toHaveValue(remark, { timeout: 60_000 });
      const by = main.getByText('ยืนยันโดย', { exact: true }).filter({ visible: true }).first();
      await markEvidence(expected(remarkBox), expected(by));
      s.note(`บันทึกแล้วเปิดซ้ำข้อมูลครบ · ยืนยันโดย ${norm((await main.locator('table').filter({ hasText: 'อัพเดทล่าสุด' }).filter({ visible: true }).last().innerText()).replace(/ชื่อ|บทบาท|อัพเดทล่าสุด/g, ''))}`);
      s.note('ยังไม่ได้ทดสอบยาจากโรงพยาบาล (ผู้ป่วยใหม่ไม่มีประวัติยา)');
    }, { needs: ['filled'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});
