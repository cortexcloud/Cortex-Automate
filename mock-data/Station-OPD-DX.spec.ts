import type { Locator, Page } from '@playwright/test';
import { graphqlMutation } from '../helpers/functions/er-disposition';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { finishVideo } from '../helpers/functions/fixtures';
import { capturePrintJobs, openRoleWindow } from '../helpers/functions/print-capture';
import { BizSim } from './bizsim';
import { CONSULT_DOCTOR, OPD, answerConsultFromList, chargeItems, checkInImaging, consultListRow, gotoEmr, gotoLabWorklist, imagingTaskAction, orderHomeMed, readConsultAnswer, saveDoctorFee, saveImagingResult, setVisitStatus, type PrintCapture } from './bizsim-opd';
import { expect, test } from './fixtures';
import { DX_ISSUES, saveDxNoteRetry, checkInImagingDx, labRoomResult, rowInTab, saveDxNote, screenAndReady } from './station-dx';
import { NUR_ISSUES, addOrder, dockTab, iconColors, iconPopover, norm, openEmr, openWalkIn, rightMenu, scheduleAndCheckIn, signOrdersNow, type NurVisit } from './station-nur';
import { closeRegVisit, options } from './station-reg';
import { SYSTEM } from './uat-er';
import { requestConsult } from './uat-play';

// หมวด DX (แพทย์ตรวจ / กรอกข้อมูล Diagnosis) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 2 ธ.ค. 2026 (decisions R277-3)
// ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-DX-00x-<ลำดับ>" · Super_User = ดร. วิชัย (แพทย์เจ้าของไข้) · ผู้รับ Consult = บัญชี Doctor · พยาบาล = บัญชี Nurse
// ปิด Visit ท้ายข้อ (ยกเลิก Order ที่ค้างก่อนเสมอ) · รันทีละข้อ เปิดจอ (ต้องใส่ --grep ทุกครั้ง):
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-DX --headed --grep "@DX-001" --project=chrome --no-deps --output=.cache/run-dx

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(40 * 60_000);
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

/** ขั้นเตรียม: ผู้ป่วยใหม่ + Visit Walk-in + ลงตาราง + เช็คอิน + คัดกรอง + พร้อมตรวจ */
async function prepare(c: Awaited<ReturnType<typeof startCase>>, page: Page, caseId: string): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step('เตรียม: ผู้ป่วยใหม่ + Visit + ลงตาราง + เช็คอิน', async (s) => {
    v = await openWalkIn(page, c.authorization(), c.print, caseId);
    c.open.set(v.vn, v.hn);
    Object.assign(c.run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}`, gender: v.patient.gender });
    s.note(`HN ${v.hn} · VN ${v.vn} · EN ${v.en} · ${v.patient.gender}`);
    s.note(await scheduleAndCheckIn(page, v));
    s.provide('visit');
  }, { pre: true });
  await c.run.step('เตรียม: คัดกรอง (V/S) + สถานะ พร้อมตรวจ', async (s) => {
    s.note(await screenAndReady(page, v!, caseId));
    s.provide('ready');
  }, { pre: true, needs: ['visit'] });
  return v;
}

/** แผงคำสั่งการรักษา → แถวของรายการสั่ง (ข้อความ) */
const orderRow = (page: Page, code: string): Locator => page.getByRole('main').getByRole('row').filter({ hasText: `[${code}]` }).first();

/** ยกเลิก Order ยาที่ค้างในแผงคำสั่งการรักษา (ปุ่ม ยกเลิก ในแถว → ยืนยัน) */
async function cancelOrderRow(page: Page, code: string): Promise<boolean> {
  const row = orderRow(page, code);
  if (!(await row.isVisible().catch(() => false))) return false;
  await row.getByRole('button', { name: 'ยกเลิก' }).click();
  await page.locator('.ant-popover:visible, .ant-popconfirm:visible, .ant-modal:visible').getByRole('button', { name: 'ยืนยัน' }).click();
  await expect(row).toBeHidden({ timeout: 30_000 });
  return true;
}

test(`DX-001 เรียกคิว ลง OPD Note + Diagnosis และกดตรวจเสร็จ (${SYSTEM})`, { tag: '@DX-001' }, async ({ page }) => {
  const c = await startCase(page, 'DX-001', 'เรียกคิว ลง OPD Note + Diagnosis และกดตรวจเสร็จ');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'DX-001');
    await run.step('1 กดเลือกคนไข้จากรายการผู้ป่วยนอกที่สถานะพร้อมตรวจ', async (s) => {
      const row = await rowInTab(page, v!.hn, /^พร้อมตรวจ/);
      await markEvidence(expected(row));
      await snapEvidence(page, 'รายการผู้ป่วยนอก — พร้อมตรวจ');
      s.note(`แถวในรายการ: ${norm(await row.innerText()).slice(0, 160)} · ไอคอน ${JSON.stringify(await row.locator('[data-kind]').evaluateAll((els) => els.map((e) => e.getAttribute('data-kind'))))}`);
      await openEmr(page, v!);
      s.provide('emr');
    }, { needs: ['ready'] });
    await run.step('2 ระบบแสดง OPD Note', async (s) => {
      const tab = page.getByRole('main').getByRole('tab', { name: 'OPD Note' });
      await tab.click();
      const form = page.locator('sbh-general-opd-note-v2').filter({ visible: true }).first();
      await expect(form).toBeVisible({ timeout: 60_000 });
      await markEvidence(expected(tab), expected(form));
      s.note('แสดงแท็บ OPD Note + ฟอร์ม sbh-general-opd-note-v2');
    }, { needs: ['emr'] });
    await run.step('3-4 ลงข้อมูลการรักษา + Diagnosis (ICD-10) แล้วบันทึก', async (s) => {
      const note = await saveDxNoteRetry(page);
      s.note(`บันทึก OPD Note สำเร็จใน ${note.seconds.toFixed(1)} วินาที · Dx ${note.dx}`);
      await page.reload();
      await expect(dockTab(page, 'OPD')).toBeVisible({ timeout: 90_000 });
      await page.getByRole('main').getByRole('tab', { name: 'OPD Note' }).click();
      const dx = page.locator('sbh-general-opd-note-v2').filter({ visible: true }).first().getByPlaceholder(OPD.dx.code, { exact: true }).first();
      await dx.scrollIntoViewIfNeeded({ timeout: 60_000 }).catch(() => undefined);
      await expect(dx, 'โหลดหน้าใหม่แล้วต้องเห็น Diagnosis ที่บันทึก').toBeVisible({ timeout: 60_000 });
      await markEvidence(expected(dx));
      await snapEvidence(page, 'โหลดใหม่ — เห็น Diagnosis');
      s.note('โหลดหน้าใหม่แล้วเห็น Diagnosis ที่บันทึก');
      s.provide('noteSaved');
    }, { needs: ['emr'] });
    await run.step('5 กดปุ่มตรวจเสร็จ', async (s) => {
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.note('สถานะ Visit = ตรวจเสร็จ (TransitionEncounterStatus accepted)');
    }, { needs: ['noteSaved'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DX-009 เพิ่มค่าตรวจแพทย์ (Doctor Fee) (${SYSTEM})`, { tag: '@DX-009' }, async ({ page }) => {
  const c = await startCase(page, 'DX-009', 'เพิ่มค่าตรวจแพทย์ (Doctor Fee)');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'DX-009');
    await run.step('1-3 เมนูค่าตรวจแพทย์ เลือกรายการ / จำนวน แล้วบันทึก', async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'ค่าตรวจแพทย์');
      const amount = await saveDoctorFee(page);
      run.facts.fee = amount;
      s.note(`ค่าแพทย์ ${amount} บาท · บันทึกแล้ว (UpsertDoctorFee accepted)`);
      s.provide('fee');
    }, { needs: ['ready'] });
    await run.step('4 รายการแสดงในส่วนรวมค่าใช้จ่าย (วันนี้)', async (s) => {
      await rightMenu(page, 'คำสั่งการรักษา');
      const main = page.getByRole('main');
      const title = main.getByText(/รวมค่าใช้จ่าย \(วันนี้\)/).filter({ visible: true }).first();
      // ยังไม่มี Order ใด → ส่วนนี้อาจไม่แสดง (สังเกต) · ใส่ยา 1 รายการให้ส่วนนี้ขึ้นแล้วเช็คว่ามีค่าแพทย์ด้วย
      const before = await title.isVisible({ timeout: 8_000 }).catch(() => false);
      s.note(`ก่อนมี Order: ส่วน รวมค่าใช้จ่าย (วันนี้) ${before ? 'แสดง' : 'ไม่แสดง'}`);
      if (!before) await snapEvidence(page, 'ยังไม่มี Order — ไม่มีส่วน รวมค่าใช้จ่าย (วันนี้)');
      await orderHomeMed(page);
      s.provide('medOrdered');
      await expect(title).toBeVisible({ timeout: 60_000 });
      await title.scrollIntoViewIfNeeded();
      const table = title.locator('xpath=following::table[1]');
      await markEvidence(expected(table));
      await snapEvidence(page, 'รวมค่าใช้จ่าย (วันนี้)');
      const text = norm(await table.innerText());
      s.note(`รวมค่าใช้จ่าย (วันนี้) หลังสั่งยา + บันทึกค่าแพทย์: ${text.slice(0, 220)}`);
      if (!/ค่าแพทย์|DOCTOR|แพทย์|PROFESSIONAL/i.test(text)) {
        await s.bug(DX_ISSUES.doctorFeeNotInTotal, `บันทึกค่าแพทย์ ${run.facts.fee ?? ''} บาท (บันทึกแล้ว) แต่ส่วน รวมค่าใช้จ่าย (วันนี้) ไม่มีรายการค่าแพทย์: ${text.slice(0, 120)}`, { target: table });
      }
    }, { needs: ['fee'] });
    await run.step('ตรวจเพิ่ม: ค่าแพทย์ไปอยู่ที่หน้าการเงินหรือไม่ (รายการค่าใช้จ่ายของ Visit)', async (s) => {
      const items = await chargeItems(page, v!.hn, v!.vn);
      s.note(`หน้าการเงิน รายการค่าใช้จ่าย: ${items.join(' | ').slice(0, 300)}`);
      s.note(items.some((r) => /ค่าแพทย์|DOCTOR|แพทย์/i.test(r)) ? 'ค่าแพทย์อยู่ในรายการของหน้าการเงิน' : 'ไม่พบค่าแพทย์ในรายการของหน้าการเงิน');
    }, { pre: true, needs: ['fee'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await rightMenu(page, 'คำสั่งการรักษา');
      s.note((await cancelOrderRow(page, OPD.homeMed.code)) ? 'ยกเลิก Order ยาแล้ว' : 'ไม่พบ Order ยา');
    }, { pre: true, needs: ['medOrdered'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DX-008 ตรวจสอบยาเดิม (Med reconcile) ระบุยาที่ใช้ต่อ / หยุด (${SYSTEM})`, { tag: '@DX-008' }, async ({ page }) => {
  const c = await startCase(page, 'DX-008', 'ตรวจสอบยาเดิม (Med reconcile) และระบุยาที่ใช้ต่อ / หยุด');
  const { run } = c;
  const main = page.getByRole('main');
  const remark = 'ยาจากร้านยา (DX-008)';
  try {
    const v = await prepare(c, page, 'DX-008');
    await run.step('1 เปิดเมนู Reconcile Med แล้วบันทึกยาเดิม (ใช้ต่อ)', async (s) => {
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
      await first.click();
      await row.getByRole('textbox', { name: 'ระบุ' }).fill('1 เม็ด เมื่อปวด ทุก 6 ชม.');
      await row.getByRole('spinbutton', { name: 'ระบุ' }).fill('10');
      await row.locator('.ant-select').nth(1).click();
      await expect(options(page).first()).toBeVisible();
      await options(page).first().click();
      await row.getByRole('textbox', { name: 'Continue / Change / Hold / Stop' }).fill('Continue');
      await row.getByRole('textbox', { name: 'Remark' }).fill(remark);
      await markEvidence(filled(row));
      const confirm = main.getByRole('button').filter({ hasText: 'ยืนยัน' }).filter({ visible: true }).first();
      const saved = graphqlMutation(page, 'UpsertOpdMedicationReconcile', 40_000);
      await confirm.click();
      const body = (await (await saved).json()) as { errors?: { message: string }[] };
      expect(body.errors, `Reconcile Med ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBeUndefined();
      s.note('บันทึกยาเดิม paracetamol · Continue');
      s.provide('reconciled');
    }, { needs: ['ready'] });
    await run.step('2 ระบุยาที่ใช้ต่อ / หยุดใช้ แล้วบันทึก', async (s) => {
      await page.waitForTimeout(3_000);
      await page.reload();
      await expect(dockTab(page, 'OPD')).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(4_000);
      await rightMenu(page, 'Reconcile Med');
      const decision = main.getByRole('textbox', { name: 'Continue / Change / Hold / Stop' }).filter({ visible: true }).first();
      await expect(decision, 'เปิดซ้ำต้องเห็นยาที่บันทึก').toHaveValue('Continue', { timeout: 60_000 });
      await decision.fill('Stop');
      await page.keyboard.press('Tab');
      await markEvidence(filled(decision));
      const confirm = main.getByRole('button').filter({ hasText: 'ยืนยัน' }).filter({ visible: true }).first();
      const first = graphqlMutation(page, 'UpsertOpdMedicationReconcile', 40_000);
      first.catch(() => undefined);
      await confirm.click();
      await page.waitForTimeout(4_000);
      let saved = first;
      // ตรวจสอบ (validation) ทำตอนกดยืนยัน — ถ้าขึ้น Invalid input = ไม่ส่งบันทึก
      const invalid = main.getByText('Invalid input').filter({ visible: true }).first();
      if (await invalid.isVisible().catch(() => false)) {
        await s.bug(DX_ISSUES.reconcileDateInvalid, 'เปิดรายการที่บันทึกแล้ว (ครั้งแรกบันทึกได้โดยไม่ต้องกรอกวันที่) แก้เป็น Stop แล้วกดยืนยัน ช่อง "วันที่ได้รับยา" ขึ้น Invalid input สีแดง และไม่บันทึก', { target: invalid });
        const dateBox = main.locator('.ant-picker').filter({ visible: true }).first();
        await dateBox.click();
        await page.locator('.ant-picker-dropdown:visible .ant-picker-cell-today').first().click();
        await page.waitForTimeout(1_000);
        saved = graphqlMutation(page, 'UpsertOpdMedicationReconcile', 40_000);
        await confirm.click();
      }
      const body = (await (await saved).json()) as { errors?: { message: string }[] };
      expect(body.errors, `Reconcile Med ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBeUndefined();
      await page.waitForTimeout(3_000);
      await page.reload();
      await expect(dockTab(page, 'OPD')).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(4_000);
      await rightMenu(page, 'Reconcile Med');
      const after = main.getByRole('textbox', { name: 'Continue / Change / Hold / Stop' }).filter({ visible: true }).first();
      await expect(after, 'เปิดซ้ำต้องเป็น Stop').toHaveValue('Stop', { timeout: 60_000 });
      const by = main.getByText('ยืนยันโดย', { exact: true }).filter({ visible: true }).first();
      await markEvidence(expected(after), expected(by));
      await snapEvidence(page, 'Reconcile Med — Stop');
      s.note('เปลี่ยนเป็น Stop แล้วบันทึก · เปิดซ้ำเห็น Stop');
    }, { needs: ['reconciled'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DX-010 ยืนยันคำสั่ง รคส. ที่พยาบาลสั่งแทน (${SYSTEM})`, { tag: '@DX-010' }, async ({ page, browser }) => {
  const c = await startCase(page, 'DX-010', 'ยืนยันคำสั่ง รคส. ที่พยาบาลสั่งแทน');
  const { run } = c;
  let nurse: Page | undefined;
  try {
    const v = await prepare(c, page, 'DX-010');
    await run.step('เตรียม: พยาบาลสั่งยาแทนแพทย์ (รคส.)', async (s) => {
      nurse = await openRoleWindow(browser, 'Nurse');
      s.shotsOn(nurse);
      await gotoEmr(nurse, v!.hn, v!.vn, v!.en);
      await orderHomeMed(nurse);
      await nurse.waitForTimeout(3_000);
      s.note(`พยาบาลสั่ง ${OPD.homeMed.code} ${OPD.homeMed.name} × ${OPD.homeMed.qty} (แพทย์ผู้สั่ง ดร. วิชัย) · ส่งคำสั่ง accepted`);
      s.provide('nurseOrder');
    }, { pre: true, needs: ['ready'] });
    if (nurse) {
      await finishVideo(nurse);
      await nurse.context().close();
    }
    await run.step('1-2 แพทย์เปิดเมนูผู้ใช้งาน > คำสั่งรอยืนยัน ตรวจสอบรายการ รคส. ของคนไข้', async (s) => {
      await page.goto('/cortex/my/order-to-approve?tab=PENDING');
      const row = page.getByRole('row').filter({ hasText: v!.hn }).first();
      await expect(row, 'ต้องเห็นคำสั่งรอยืนยันของผู้ป่วยรายนี้').toBeVisible({ timeout: 90_000 });
      await markEvidence(expected(row));
      await snapEvidence(page, 'คำสั่งรอยืนยัน');
      s.note(`แถว: ${norm(await row.innerText()).slice(0, 200)}`);
      s.provide('pending');
    }, { needs: ['nurseOrder'] });
    await run.step('3-4 กด รับออเดอร์ (Approve) แล้วสถานะเปลี่ยนเป็นยืนยันแล้ว', async (s) => {
      const row = page.getByRole('row').filter({ hasText: v!.hn }).first();
      await row.getByRole('button', { name: 'View' }).click();
      const dialog = page.getByRole('dialog').filter({ hasText: 'คำสั่งรอยืนยัน' }).filter({ visible: true }).last();
      await expect(dialog.getByText(OPD.homeMed.code)).toBeVisible({ timeout: 30_000 });
      const approve = dialog.getByRole('button', { name: 'รับออเดอร์' });
      await markEvidence(expected(dialog.getByText(OPD.homeMed.code).first()), expected(approve));
      await snapEvidence(page, 'ก่อนกด — รับออเดอร์');
      await approve.click();
      await page.waitForTimeout(3_000);
      const dlg = page.getByRole('dialog').filter({ visible: true }).last();
      if (await dlg.getByRole('button', { name: /^(ยืนยัน|ตกลง)$/ }).isVisible().catch(() => false)) await dlg.getByRole('button', { name: /^(ยืนยัน|ตกลง)$/ }).click();
      await page.waitForTimeout(3_000);
      await page.goto('/cortex/my/order-to-approve?tab=APPROVED');
      const done = page.getByRole('row').filter({ hasText: v!.hn }).first();
      await expect(done, 'หลังรับออเดอร์ต้องอยู่แท็บ ยืนยันแล้ว').toBeVisible({ timeout: 60_000 });
      await markEvidence(expected(done));
      await snapEvidence(page, 'แท็บ ยืนยันแล้ว');
      s.note(`แท็บ ยืนยันแล้ว: ${norm(await done.innerText()).slice(0, 160)}`);
      s.provide('approved');
    }, { needs: ['pending'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await rightMenu(page, 'คำสั่งการรักษา');
      s.note((await cancelOrderRow(page, OPD.homeMed.code)) ? 'ยกเลิก Order ยาแล้ว' : 'ไม่พบ Order ยาในแผง (ไม่ต้องยกเลิก)');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

/** เปิดเมนูซ้าย Lab result / Imaging result ของ EMR → ข้อความของแผงผล */
async function openResultPanel(page: Page, menu: 'Lab result' | 'Imaging result'): Promise<string> {
  await page.getByRole('menuitem', { name: new RegExp(`${menu}$`) }).dispatchEvent('click');
  await page.mouse.move(900, 600);
  const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: menu });
  await expect(tab).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(5_000);
  return norm(await page.getByRole('main').innerText());
}

test(`DX-002 ดูผล Lab / IMG แล้วสรุปการรักษา (${SYSTEM})`, { tag: '@DX-002' }, async ({ page }) => {
  const c = await startCase(page, 'DX-002', 'ดูผล Lab / IMG แล้วสรุปการรักษา');
  const { run } = c;
  const main = page.getByRole('main');
  const lab = OPD.futureLab.code;
  const img = OPD.futureImg.code;
  let labTaskId = 0;
  try {
    const v = await prepare(c, page, 'DX-002');
    await run.step('เตรียม: แพทย์สั่ง Lab + X-ray วันนี้', async (s) => {
      await openEmr(page, v!);
      await rightMenu(page, 'คำสั่งการรักษา');
      const labRow = await addOrder(page, lab);
      const imgRow = await addOrder(page, img);
      await signOrdersNow(page);
      await page.waitForTimeout(4_000);
      await markEvidence(expected(labRow), expected(imgRow));
      s.note(`ส่งคำสั่งแล้ว: ${norm(await labRow.innerText()).slice(0, 80)} / ${norm(await imgRow.innerText()).slice(0, 80)}`);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('ปัญหาเดิมข้อ 1: ไอคอนสถานะ LAB / IMG ในรายการผู้ป่วยนอก (ก่อนมีผล)', async (s) => {
      const row = await rowInTab(page, v!.hn, /^พร้อมตรวจ/);
      s.note(`ไอคอนในแถว: ${JSON.stringify(await row.locator('[data-kind]').evaluateAll((els) => els.map((e) => e.getAttribute('data-kind'))))}`);
      const labPop = await iconPopover(page, row, 'lab');
      s.note(`LAB: ${labPop.text}`);
      if (/ยังไม่ตรวจ/.test(labPop.text) && /รายงานผล:\s*\d/.test(labPop.text)) {
        await s.bug(NUR_ISSUES.labReportedTime, `ยังไม่มีผล (ห้อง Lab รอเช็คอิน) แต่หน้าต่าง LAB แสดง "${labPop.text.match(/รายงานผล:[^ด]*/)?.[0]?.trim()}"`, { target: labPop.popover });
      } else await markEvidence(expected(labPop.popover));
      await page.mouse.click(1_200, 900);
      await page.waitForTimeout(1_000);
      const imgPop = await iconPopover(page, row, 'imaging');
      s.note(`IMG: ${imgPop.text}`);
      await markEvidence(expected(imgPop.popover));
      await snapEvidence(page, 'หน้าต่าง IMG ก่อนเช็คอิน');
      await page.mouse.click(1_200, 900);
    }, { needs: ['ordered'] });
    await run.step('ปัญหาเดิมข้อ 2: สั่ง Lab แล้วเกิด Task ที่ห้อง Lab', async (s) => {
      await gotoLabWorklist(page);
      await page.goto(`/cortex/lab/task-list?tab=initiated&hn=${v!.hn}`);
      await expect(main.getByPlaceholder('ค้นหา HN').first()).toHaveValue(v!.hn, { timeout: 30_000 });
      const toggle = main.locator('[data-testid^="lab-task-toggle-"]').first();
      const found = await toggle.waitFor({ timeout: 40_000 }).then(() => true, () => false);
      if (!found) {
        await s.bug(DX_ISSUES.labNoTask, `สั่ง ${lab} แล้วที่ห้อง Lab (HN ${v!.hn}) ไม่มีงานในแท็บ รอเช็คอิน`);
        return;
      }
      labTaskId = Number((await toggle.getAttribute('data-testid'))!.replace(/\D/g, ''));
      await markEvidence(expected(main.getByText(`HN ${v!.hn}`).first()), expected(main.getByText('รอเช็คอิน', { exact: true }).filter({ visible: true }).last()));
      s.note(`มีงานที่ห้อง Lab ${labTaskId} · รอเช็คอิน · ${(await main.innerText()).match(/LIS: \w+/)?.[0] ?? ''}`);
      s.fixed(DX_ISSUES.labNoTask, `สั่ง ${lab} แล้วเกิดงานที่ห้อง Lab ${labTaskId}`);
      s.provide('labTask');
    }, { needs: ['ordered'] });
    await run.step('ห้อง Lab: เช็คอิน → เก็บ specimen → รับ → ลงผล → รายงานผลสมบูรณ์', async (s) => {
      const r = await labRoomResult(page, v!.hn, labTaskId, '95', (text) => s.note(text));
      s.note(`ลงผล ${r.resultLabel} = 95`);
      s.provide('labResult');
    }, { needs: ['labTask'] });
    await run.step('ห้องรังสี: เช็คอิน → ถ่ายภาพ → ลงผลรายงานรังสี', async (s) => {
      const queue = await checkInImagingDx(page, v!.hn);
      s.note(`IMG: เช็คอิน คิว ${queue}`);
      await imagingTaskAction(page, v!.hn, 'IN_PROGRESS', 'เริ่มถ่ายภาพ');
      await imagingTaskAction(page, v!.hn, 'PERFORMING', 'ถ่ายภาพแล้ว');
      const res = await saveImagingResult(page, v!.hn);
      if (res.error) throw new Error(`บันทึกผลรังสีไม่สำเร็จ ${res.error}`);
      s.note(`IMG: บันทึกผลแล้ว · ${res.status}`);
      s.provide('imgResult');
    }, { needs: ['ordered'] });
    await run.step('2-3 เมนูซ้าย Lab result / Imaging result ตรวจว่าผลตรงกับที่ห้อง Lab / X-ray ส่งมา', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await openResultPanel(page, 'Lab result');
      await expect(main.getByText('DTX').first()).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(2_000);
      const labText = norm(await main.innerText());
      await markEvidence(expected(main.getByText('DTX').first()));
      await snapEvidence(page, 'Lab result');
      s.note(`Lab result: ${labText.match(/DTX\s+\S+\s+\S+/)?.[0] ?? '(ไม่พบ DTX)'}`);
      expect(labText, 'Lab result ต้องมีค่า 95 ที่ห้อง Lab ลง').toMatch(/DTX\s+95/);
      await openResultPanel(page, 'Imaging result');
      await page.getByText(/^xr: /).first().click();
      await expect(main.getByText('No fracture or dislocation').first()).toBeVisible({ timeout: 30_000 });
      await markEvidence(expected(main.getByText('No fracture or dislocation').first()));
      await snapEvidence(page, 'Imaging result');
      s.note('Imaging result: เห็น Findings ที่ห้องรังสีลง');
      s.provide('viewed');
    }, { needs: ['labResult', 'imgResult'] });
    await run.step('ปัญหาเดิมข้อ 3: ช่อง Result by / Prelim by ของผลภาพ', async (s) => {
      const text = norm(await main.innerText());
      const field = (label: string) => text.match(new RegExp(`${label}\\s+(.*?)(?=\\s+(Request by|Result by|Prelim by|Finalized by|หมายเหตุ)\\b|$)`))?.[1]?.trim() ?? '(ไม่พบช่อง)';
      const reqBy = field('Request by');
      const resBy = field('Result by');
      const preBy = field('Prelim by');
      const finBy = field('Finalized by');
      s.note(`Request by: ${reqBy} · Result by: ${resBy} · Prelim by: ${preBy} · Finalized by: ${finBy}`);
      const target = main.getByText('Result by').first();
      await target.scrollIntoViewIfNeeded().catch(() => undefined);
      if (/^-?$/.test(resBy) || /^-?$/.test(preBy)) {
        await s.bug(DX_ISSUES.resultBy, `หน้ารายละเอียดรังสีไม่มีช่องกำหนด Result by / Prelim by (มีแค่ "แพทย์" ต่อรายการ) · หลังลงผลจนสถานะ Final ที่ Imaging result ยังเป็น Result by: ${resBy} · Prelim by: ${preBy} (Request by / Finalized by = ${reqBy} / ${finBy})`, { target });
      } else await markEvidence(expected(target));
    }, { needs: ['viewed'] });
    await run.step('4 ลง Diagnosis เพิ่มเติมใน OPD Note', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en); // แท็บ Lab / Imaging result ทับแท็บ OPD Note → โหลด EMR ใหม่
      const note = await saveDxNoteRetry(page);
      s.note(`บันทึก OPD Note ใช้ ${note.seconds.toFixed(1)} วินาที · Dx ${note.dx}`);
      s.provide('dx');
    }, { needs: ['viewed'] });
    await run.step('5 สั่งยากลับบ้าน แล้วกดปุ่มตรวจเสร็จ', async (s) => {
      await orderHomeMed(page);
      s.note(`${OPD.homeMed.code} ${OPD.homeMed.name} × ${OPD.homeMed.qty} (Home med) · ส่งคำสั่งแล้ว (ไม่ทำนัด FU — ไม่เก็บนัดค้างบน Prod)`);
      s.provide('med');
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.note('สถานะ Visit = ตรวจเสร็จ');
    }, { needs: ['dx'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await rightMenu(page, 'คำสั่งการรักษา');
      s.note((await cancelOrderRow(page, OPD.homeMed.code)) ? 'ยกเลิก Order ยาแล้ว' : 'ไม่พบ Order ยา');
      s.note('Lab / X-ray ที่ลงผลแล้วยกเลิกไม่ได้ (เป็นข้อมูลทดสอบ)');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DX-003/004/005 Consult ส่ง → รับ+ตอบ → ดูคำตอบ (${SYSTEM})`, { tag: ['@DX-003', '@DX-004', '@DX-005'] }, async ({ page, browser }) => {
  const c = await startCase(page, 'DX-003', 'Consult: ส่ง → รับและตอบกลับ → ดูผลที่ตอบกลับ');
  const { run } = c;
  const problem = `DX-003 ขอปรึกษา (${Date.now().toString(36)})`;
  const answer = 'อ่านแล้ว แนะนำให้รักษาตามอาการ (DX-004)';
  const reverse = `DX-003 ขอปรึกษาถึง user1 (${Date.now().toString(36)})`;
  let win: Page | undefined;
  try {
    const v = await prepare(c, page, 'DX-003');
    await run.step('DX-003 ส่ง Consult ให้แพทย์ท่านอื่น (บัญชี Doctor)', async (s) => {
      await openEmr(page, v!);
      const target = await requestConsult(page, problem, { doctor: CONSULT_DOCTOR }, null);
      s.note(`ขอปรึกษา ${target} · Consult Problem "${problem}"`);
      const row = await consultListRow(page, v!.hn, 'send', problem);
      await expect(row, 'คำขอ Consult ต้องมีสถานะ รอตอบกลับ').toContainText('รอตอบกลับ');
      await markEvidence(expected(row));
      await snapEvidence(page, 'ส่ง Consult — รอตอบกลับ');
      s.note('รายการปรึกษาแพทย์ (ส่ง Consult): สถานะ รอตอบกลับ');
      s.provide('consult');
    }, { needs: ['ready'] });
    await run.step('DX-004 แพทย์ผู้รับ (บัญชี Doctor) เห็นรายการ รับ Consult และตอบกลับ', async (s) => {
      win = await openRoleWindow(browser, 'Doctor');
      s.shotsOn(win);
      let seen = true;
      try {
        await consultListRow(win, v!.hn, 'receive', problem);
      } catch {
        seen = false;
      }
      if (!seen) {
        await s.bug(DX_ISSUES.consultNotVisible, `ส่ง Consult ไปยัง ${CONSULT_DOCTOR.search} แล้ว บัญชีผู้รับ (Doctor) ไม่เห็นรายการในแท็บรับ Consult (HN ${v!.hn})`);
        return;
      }
      const res = await answerConsultFromList(win, v!.hn, problem, answer);
      s.note(`รับ Consult → ตอบกลับ (CompleteConsultRequest ${res.status}) · สถานะ ตอบแล้ว`);
      s.provide('answered');
    }, { needs: ['consult'] });
    if (win) {
      await finishVideo(win);
      await win.context().close();
      win = undefined;
    }
    await run.step('DX-005 แพทย์เจ้าของไข้ดูผลที่ตอบกลับ ลง Diagnosis สั่งยา และตรวจเสร็จ', async (s) => {
      const text = await readConsultAnswer(page, v!.hn, problem, answer);
      s.note(`เห็นคำตอบ Consult: ${(text.match(/คำตอบ\s*โดย:.*?(?=ข้อแนะนำ)/)?.[0] ?? text.slice(-120)).slice(0, 120)}`);
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      const note = await saveDxNoteRetry(page);
      s.note(`ลง Diagnosis เพิ่ม · Dx ${note.dx}`);
      await orderHomeMed(page);
      s.note(`สั่งยากลับบ้าน ${OPD.homeMed.code} (ไม่ทำนัด FU — ไม่เก็บนัดค้างบน Prod)`);
      s.provide('med');
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.note('สถานะ Visit = ตรวจเสร็จ');
    }, { needs: ['answered'] });
    await run.step('ตรวจเพิ่ม: Consult ที่ส่งถึง user1 (บัญชี Super_User) เห็นในแท็บรับหรือไม่', async (s) => {
      const doctorWin = await openRoleWindow(browser, 'Doctor');
      s.shotsOn(doctorWin);
      await gotoEmr(doctorWin, v!.hn, v!.vn, v!.en);
      const target = await requestConsult(doctorWin, reverse, { doctor: { search: 'วิชัย', name: /ดร. วิชัย เอื้อเฟื้อ/ } }, null);
      s.note(`บัญชี Doctor ขอปรึกษา ${target}`);
      await finishVideo(doctorWin);
      await doctorWin.context().close();
      let seen = true;
      try {
        await consultListRow(page, v!.hn, 'receive', reverse);
      } catch {
        seen = false;
      }
      if (!seen) {
        await s.bug(DX_ISSUES.consultNotVisible, `Consult ที่ส่งถึง ดร. วิชัย (บัญชี user1 / Super_User) ไม่ขึ้นในแท็บรับ Consult ของ user1 (HN ${v!.hn})`);
      } else {
        await markEvidence(expected(await consultListRow(page, v!.hn, 'receive', reverse)));
        s.note('user1 เห็นรายการในแท็บรับ Consult');
      }
    }, { needs: ['answered'] });
    await run.step('เก็บกวาด: ยกเลิก Order ยาก่อนปิด Visit', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await rightMenu(page, 'คำสั่งการรักษา');
      s.note((await cancelOrderRow(page, OPD.homeMed.code)) ? 'ยกเลิก Order ยาแล้ว' : 'ไม่พบ Order ยา');
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DX-006 ตรวจคนไข้ที่คลินิกที่ 2 — ย้ายแพทย์แล้วแพทย์ท่านที่ 2 เห็นข้อมูลท่านแรก (${SYSTEM})`, { tag: '@DX-006' }, async ({ page, browser }) => {
  const c = await startCase(page, 'DX-006', 'ตรวจคนไข้ที่คลินิกที่ 2 (เห็นข้อมูลจากคลินิกแรก)');
  const { run } = c;
  let win: Page | undefined;
  try {
    const v = await prepare(c, page, 'DX-006');
    await run.step('คลินิกแรก: ลง OPD Note + Diagnosis และสั่งยา', async (s) => {
      await openEmr(page, v!);
      const note = await saveDxNoteRetry(page);
      s.note(`OPD Note Dx ${note.dx}`);
      await orderHomeMed(page);
      s.note(`สั่งยา ${OPD.homeMed.code} ${OPD.homeMed.name} × ${OPD.homeMed.qty} · ส่งคำสั่งแล้ว`);
      s.provide('first');
    }, { needs: ['ready'] });
    await run.step('ส่งต่อไปแพทย์ท่านที่ 2 (ปุ่ม ย้ายแพทย์ ในรายการผู้ป่วยนอก)', async (s) => {
      const row = await rowInTab(page, v!.hn, /^พร้อมตรวจ/);
      await row.getByRole('button', { name: 'ย้ายแพทย์' }).click();
      const dialog = page.getByRole('dialog').filter({ hasText: 'ย้ายแพทย์' }).filter({ visible: true }).last();
      await dialog.locator('.ant-select').first().click();
      await page.keyboard.type('สวนทวี', { delay: 40 });
      const option = options(page).filter({ hasText: /กันตวิทย์/ }).first();
      await expect(option).toBeVisible({ timeout: 20_000 });
      await option.click();
      await markEvidence(filled(dialog.locator('.ant-select').first()));
      await snapEvidence(page, 'ก่อนกด — ย้ายแพทย์');
      await dialog.getByRole('button', { name: 'ยืนยัน' }).click();
      await page.waitForTimeout(4_000);
      const moved = await rowInTab(page, v!.hn, /^พร้อมตรวจ/);
      await expect(moved, 'แถวผู้ป่วยต้องแสดงแพทย์ท่านที่ 2').toContainText(/กันตวิทย์/, { timeout: 30_000 });
      await markEvidence(expected(moved));
      s.note(`ย้ายแพทย์เป็น นาย กันตวิทย์ สวนทวี · แถว: ${norm(await moved.innerText()).slice(0, 160)}`);
      s.provide('moved');
    }, { needs: ['first'] });
    await run.step('แพทย์ท่านที่ 2 เปิดผู้ป่วย เห็นข้อมูล + ยาที่ท่านแรกสั่ง สั่งยาเพิ่ม และตรวจเสร็จ', async (s) => {
      win = await openRoleWindow(browser, 'Doctor');
      s.shotsOn(win);
      await gotoEmr(win, v!.hn, v!.vn, v!.en);
      const wm = win.getByRole('main');
      const medRow = wm.getByText(`[${OPD.homeMed.code}]`).first();
      await expect(medRow, 'ต้องเห็นยาที่แพทย์ท่านแรกสั่ง').toBeVisible({ timeout: 90_000 });
      await markEvidence(expected(medRow));
      await snapEvidence(win, 'แพทย์ท่านที่ 2 — เห็นยาของท่านแรก');
      s.note(`แพทย์ท่านที่ 2 เห็นยา ${OPD.homeMed.code} ที่ท่านแรกสั่ง`);
      const cc = wm.getByText('ปวดหัว 1 วัน').first();
      const ccSeen = await cc.isVisible({ timeout: 60_000 }).catch(() => false);
      s.note(ccSeen ? 'แพทย์ท่านที่ 2 เห็น Chief Complaint ของท่านแรกใน OPD Note' : 'OPD Note ของแพทย์ท่านที่ 2 ยังแสดง Loading… (ไม่เห็น Chief Complaint ภายใน 60 วินาที)');
      if (!ccSeen) await snapEvidence(win, 'OPD Note ของแพทย์ท่านที่ 2 ยังโหลดไม่ขึ้น');
      let alertNote = 'ไม่มีแจ้งเตือนยาซ้ำ';
      try {
        await orderHomeMed(win);
        const alert = win.locator('.ant-modal:visible, .ant-notification-notice:visible').filter({ hasText: /ซ้ำ|duplicate/i }).first();
        if (await alert.isVisible({ timeout: 3_000 }).catch(() => false)) alertNote = `แจ้งเตือนยาซ้ำ: ${norm(await alert.innerText()).slice(0, 120)}`;
      } catch (e) {
        alertNote = `สั่งยาซ้ำไม่สำเร็จ: ${String((e as Error).message).split('\n')[0].slice(0, 150)}`;
      }
      s.note(alertNote);
      await setVisitStatus(win, 'ตรวจเสร็จ');
      s.note('แพทย์ท่านที่ 2 กดตรวจเสร็จ');
      s.provide('second');
    }, { needs: ['moved'] });
    if (win) {
      await finishVideo(win);
      await win.context().close();
    }
    await run.step('เก็บกวาด: ยกเลิก Order ยาทุกแถวก่อนปิด Visit', async (s) => {
      await gotoEmr(page, v!.hn, v!.vn, v!.en);
      await rightMenu(page, 'คำสั่งการรักษา');
      let n = 0;
      while (await cancelOrderRow(page, OPD.homeMed.code).catch(() => false)) n++;
      s.note(`ยกเลิก Order ยา ${n} แถว`);
    }, { pre: true, needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DX-007 ดูข้อมูลใบส่งตัว (Refer เข้า) ในมุมแพทย์ OPD (${SYSTEM})`, { tag: '@DX-007' }, async ({ page }) => {
  const c = await startCase(page, 'DX-007', 'ดูข้อมูลใบส่งตัว (Refer เข้า)');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'DX-007');
    await run.step('1-2 แพทย์เปิดดูข้อมูลใบส่งตัว / แถบ MOPH Refer', async (s) => {
      await openEmr(page, v!);
      const names = await page.getByRole('menuitem').evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()));
      const refer = names.filter((n) => /refer|ส่งตัว|moph/i.test(n));
      s.note(`เมนูใน EMR OPD ที่เกี่ยวกับ Refer: ${refer.length ? refer.join(' / ') : 'ไม่มี'}`);
      s.note(`ข้อความในหน้า EMR มีคำว่า MOPH Refer: ${/MOPH Refer/i.test(await page.getByRole('main').innerText()) ? 'มี' : 'ไม่มี'}`);
      await snapEvidence(page, 'EMR OPD — ค้นหาแถบ MOPH Refer');
      if (!refer.length) s.na('EMR OPD ไม่มีเมนู / แถบ MOPH Refer และไม่มีผู้ป่วย Refer เข้าที่เปิด Visit ผ่าน OPD ให้ทดสอบ (ทีมระบุว่า "ของ ER ไม่เกี่ยวกับ OPD")');
    }, { needs: ['ready'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});
