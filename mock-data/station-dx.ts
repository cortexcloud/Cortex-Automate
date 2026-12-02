import type { Locator, Page } from '@playwright/test';
import { selectOpdUnit } from '../helpers/functions/opd-activity';
import { expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import type { BugDef } from './bizsim';
import { OPD, checkInImaging, gotoLabWorklist, setVisitStatus } from './bizsim-opd';
import { expect } from './fixtures';
import { fillEmrScreening, norm, openEmr, rightMenu, dockTab, type NurVisit } from './station-nur';

// ตัวช่วยหมวด DX (แพทย์ตรวจ / กรอก Diagnosis) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 2 ธ.ค. 2026 (R277-3)
// ใช้ของหมวด NUR (openWalkIn / scheduleAndCheckIn / openEmr) + ของ BizSim (saveOpdNote / consult / Lab-IMG) ต่อ

/** ปัญหาเดิมในชีตสรุป (DX-002 / 003 / 004 / 005) + ที่พบเพิ่มรอบนี้ — เติมตอนเจอจริง */
export const DX_ISSUES = {
  labNoTask: { title: 'สั่ง Lab วันนี้แล้วไม่เกิด Task ที่ห้อง Lab', module: 'ผู้ป่วยนอก / CPOE / ห้อง Lab', type: 'Bug', priority: 'High' },
  consultNotVisible: { title: 'ส่ง Consult แล้วแพทย์ผู้รับมองไม่เห็นรายการปรึกษา', module: 'ผู้ป่วยนอก / Consult', type: 'Bug', priority: 'High' },
  iconStatus: { title: 'ไอคอนสถานะ LAB / IMG ในรายการผู้ป่วยนอกแสดงไม่ถูกต้อง', module: 'ผู้ป่วยนอก / รายการผู้ป่วยนอก', type: 'Bug', priority: 'Medium' },
  reconcileDateInvalid: { title: 'Reconcile Med: เปิดรายการที่บันทึกแล้วขึ้น Invalid input ที่ช่อง "วันที่ได้รับยา" แก้ไขแล้วกดยืนยันไม่ได้', module: 'EMR / Reconcile Med', type: 'Bug', priority: 'Medium' },
  doctorFeeNotInTotal: { title: 'บันทึกค่าตรวจแพทย์แล้ว แต่ไม่แสดงในรวมค่าใช้จ่าย (วันนี้)', module: 'ผู้ป่วยนอก / ค่าตรวจแพทย์', type: 'Bug', priority: 'Medium' },
  resultBy: { title: 'ผลภาพรังสี: ไม่พบช่อง Result by / Prelim by', module: 'ห้องรังสี / รายงานผล', type: 'Improvement', priority: 'Medium' },
} satisfies Record<string, BugDef>;

/**
 * หลังมี Visit เช็คอินแล้ว: เปิด EMR → ฟอร์มคัดกรอง (V/S + ESI) บันทึก → สถานะ "พร้อมตรวจ"
 * (พร้อมตรวจกดไม่ได้จนกว่าจะมี V/S) — ใช้เป็นขั้นเตรียมของทุกข้อ DX
 */
export async function screenAndReady(page: Page, v: NurVisit, caseId: string): Promise<string> {
  const form = page.locator('sbh-general-opd-pre-assessment-v2').filter({ visible: true }).last();
  // ฟอร์มคัดกรองบน Prod โหลดไม่ขึ้นบางรอบ (2 ธ.ค. 2026) → เปิด EMR ใหม่ได้ 2 ครั้ง
  for (let attempt = 1; ; attempt++) {
    try {
      await openEmr(page, v);
      await rightMenu(page, 'ฟอร์มคัดกรอง');
      await expect(dockTab(page, 'ฟอร์มคัดกรอง')).toBeVisible({ timeout: 60_000 });
      await fillEmrScreening(form, 'ปวดหัว 1 วัน', `ปวดหัว 1 วัน ไม่มีไข้ (${caseId})`);
      break;
    } catch (e) {
      if (attempt >= 2) throw e;
      console.log(`  ⚠ ฟอร์มคัดกรองไม่ขึ้นรอบที่ ${attempt}: ${String((e as Error).message).split('\n')[0]} — เปิด EMR ใหม่`);
      await page.goto('/cortex/apps');
      await page.waitForTimeout(3_000);
    }
  }
  const save = page.getByRole('main').getByRole('button', { name: /บันทึก/ }).filter({ visible: true }).and(page.locator('button:has-text("บันทึก")')).filter({ hasNotText: 'Note to nurse' }).first();
  await markEvidence(filled(form.getByPlaceholder('Systolic', { exact: true }).first()), expected(save));
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_pre_assessment_v2'),
    { timeout: 40_000 },
  );
  await save.click();
  const res = await saved;
  expect(res.status(), `บันทึกฟอร์มคัดกรอง ${res.status()}`).toBe(201);
  await page.waitForTimeout(3_000);
  // เปลี่ยนสถานะบน Prod เคยไม่ติดรอบเดียว (รอบ 2 ธ.ค. 2026) → โหลดหน้าใหม่แล้วลองอีก 1 ครั้ง
  await setVisitStatus(page, 'พร้อมตรวจ').catch(async (e) => {
    console.log(`  ⚠ เปลี่ยนสถานะเป็น พร้อมตรวจ ไม่ติดรอบแรก: ${String(e.message).split('\n')[0]} — ลองใหม่`);
    await page.reload();
    await expect(page.getByRole('main').locator('.ant-select[class*="status-select"]').filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(3_000);
    await setVisitStatus(page, 'พร้อมตรวจ');
  });
  await snapEvidence(page, 'พร้อมตรวจ');
  return `คัดกรอง V/S 120/80 บันทึก ${res.status()} · สถานะ พร้อมตรวจ`;
}

/** รายการผู้ป่วยนอก แท็บ "พร้อมตรวจ | พักการตรวจ" (หรือแท็บอื่นตามชื่อ) → แถวของผู้ป่วย */
export async function rowInTab(page: Page, hn: string, tab: RegExp): Promise<Locator> {
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  const main = page.getByRole('main');
  const row = main.locator('tr.ant-table-row').filter({ hasText: `HN ${hn}` }).first();
  await expect(async () => {
    await main.getByRole('tab', { name: tab }).click();
    await expect(row).toBeVisible({ timeout: 10_000 });
  }, `HN ${hn} ต้องอยู่แท็บ ${tab}`).toPass({ timeout: 90_000 });
  await page.waitForTimeout(2_500);
  return row;
}

/**
 * บันทึก OPD Note (CC + Diagnosis M545) แบบเดียวกับ saveOpdNote ของ BizSim แต่ตีกรอบเฉพาะหัว "แก้ไขล่าสุดโดย"
 * (ฟอร์มรีโหลดเป็น "Loading..." หลังบันทึก → ตีกรอบข้อความ Dx ทันทีไม่ได้) · คืนเวลาที่ใช้บันทึก + Dx
 */
export async function saveDxNote(page: Page, complaint = 'ปวดหลังส่วนล่าง 3 วัน'): Promise<{ seconds: number; dx: string; status: number }> {
  const main = page.getByRole('main');
  await main.getByRole('tab', { name: 'OPD Note' }).click();
  const form = page.locator('sbh-general-opd-note-v2').filter({ visible: true }).first();
  const search = form.getByPlaceholder('ค้นหา', { exact: true }).first();
  const dxBox = form.getByPlaceholder(OPD.dx.code, { exact: true });
  const edit = main.getByRole('button', { name: /แก้ไข$/ }).filter({ visible: true }).first();
  // ส่วน Diagnosis อยู่ท้ายฟอร์ม — เลื่อนลงให้ฟอร์มวาดส่วนท้าย (รอบ DX-002 หลังมีผล Lab / IMG หา ช่องค้น ไม่เจอ)
  await page.mouse.move(480, 700);
  await page.mouse.wheel(0, 4_000);
  await page.waitForTimeout(1_500);
  await expect(search.or(dxBox).first().or(edit)).toBeVisible({ timeout: 60_000 });
  if (!(await search.or(dxBox).first().isVisible())) await edit.click();
  await expect(search.or(dxBox).first()).toBeVisible({ timeout: 60_000 });
  const cc = form.getByPlaceholder('อาการนำ').first();
  if (await cc.isVisible()) await cc.fill(complaint);
  let dx = '';
  if (!(await dxBox.count())) {
    await search.fill(OPD.dx.code);
    const option = page.getByText(new RegExp(`^${OPD.dx.code} - `)).first();
    await option.waitFor({ timeout: 20_000 });
    dx = ((await option.textContent()) ?? '').trim();
    await option.click();
    await expect(dxBox).toBeVisible();
  }
  await markEvidence(filled(dxBox));
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_note_v2'),
    { timeout: 60_000 },
  );
  const started = Date.now();
  await main.getByRole('button', { name: /^save (สร้าง|บันทึก)$/ }).filter({ visible: true }).first().click();
  const res = await saved;
  const seconds = (Date.now() - started) / 1000;
  expect(res.status(), `บันทึก OPD Note ${res.status()} ${(await res.text().catch(() => '')).slice(0, 200)}`).toBeLessThan(300);
  const header = main.getByText(/^แก้ไขล่าสุดโดย/).filter({ visible: true }).first();
  await expect(header).toBeVisible({ timeout: 30_000 });
  await markEvidence(expected(header));
  return { seconds, dx: dx || `${OPD.dx.code} - ${OPD.dx.name}`, status: res.status() };
}

/**
 * ห้อง Lab บน SBH Prod: ทำงาน Lab ของ HN ตั้งแต่ "รอเช็คอิน" → เช็คอิน (หน้าต่าง ประเภทคิว: เลือก เจาะเลือด) → เก็บ specimen → รับ →
 * รายละเอียด ลงผล → รายงานผลสมบูรณ์ (ต้องเข้า select-location เลือกห้องก่อน) · `step` แจ้งความคืบหน้า
 */
export async function labRoomResult(page: Page, hn: string, labTaskId: number, value: string, step: (text: string) => void = () => undefined): Promise<{ resultLabel: string }> {
  const main = page.getByRole('main');
  await gotoLabWorklist(page);
  await page.goto(`/cortex/lab/task-list?tab=initiated&hn=${hn}`);
  const search = main.getByPlaceholder('ค้นหา HN').first();
  await expect(async () => {
    await page.goto(`/cortex/lab/task-list?tab=initiated&hn=${hn}`);
    await expect(search).toHaveValue(hn, { timeout: 30_000 });
  }, `กรองรายการงานแล็บด้วย HN ${hn}`).toPass({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  const tab = (name: string) => main.getByRole('tab', { name: new RegExp(`^${name}`) });
  const dialogConfirm = async () => {
    const dialog = page.getByRole('dialog').filter({ visible: true }).last();
    if (!(await dialog.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false))) return;
    const confirm = dialog.getByRole('button', { name: /^(ยืนยัน|ตกลง|บันทึก)$/ }).last();
    const choice = dialog.locator('label.ant-radio-wrapper').first();
    if (await choice.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) {
      await expect(async () => {
        await choice.click();
        await expect(confirm).toBeEnabled({ timeout: 3_000 });
      }, 'เลือกประเภทคิว เจาะเลือด').toPass({ timeout: 30_000 });
    }
    await confirm.click();
  };
  const act = async (tabName: string, testId: string) => {
    await tab(tabName).click();
    const button = main.getByTestId(`${testId}-${labTaskId}`);
    if (!(await button.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false))) return false;
    await button.click();
    await dialogConfirm();
    step(`${tabName} → ${testId}`);
    await page.waitForTimeout(2_500);
    return true;
  };
  await act('รอเช็คอิน', 'lab-task-check-in');
  await act('รอเก็บ', 'lab-task-collect-specimen');
  await act('เก็บแล้ว', 'lab-task-receive-specimen');
  await tab('รับแล้ว').click();
  const toggle = page.getByTestId(`lab-task-toggle-${labTaskId}`);
  await expect(toggle, `งาน Lab ${labTaskId} ต้องอยู่แท็บ รับแล้ว`).toBeVisible({ timeout: 30_000 });
  await main.getByRole('button').filter({ has: toggle }).first().click();
  await page.waitForURL(/actions=labTaskDetail/, { timeout: 60_000 });
  // ตารางลงผล = ตารางที่มีหัว "ผู้รายงานผล" · ช่องผลเป็น input (textarea = หมายเหตุ · textarea ตัวแรกของหน้า = หมายเหตุผลตรวจโดยรวม ห้ามกรอก)
  const resultTable = main.locator('table').filter({ hasText: 'ผู้รายงานผล' }).first();
  const resultInput = resultTable.locator('input').first();
  await expect(resultInput, 'ส่วนลงผล Lab ต้องมีช่องกรอกผล').toBeVisible({ timeout: 60_000 });
  const resultLabel = norm(await resultInput.locator('xpath=ancestor::tr[1]').innerText());
  await resultInput.fill(value);
  await page.keyboard.press('Tab');
  await markEvidence(filled(resultInput));
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/cortex-api/lab-tasks/${labTaskId}/results`), { timeout: 30_000 });
  await main.getByRole('button', { name: /รายงานผลสมบูรณ์/ }).click();
  await dialogConfirm();
  const res = await saved;
  expect(res.status(), `ลงผล Lab ${res.status()} ${(await res.text()).slice(0, 200)}`).toBeLessThan(300);
  return { resultLabel };
}

/**
 * เช็คอินห้องรังสี = checkInImaging ของ BizSim (เลือกห้องรังสีให้เอง) + ตัวช่วยคอยกดเลือก "ประเภทคิว: รังสี" ในหน้าต่างเช็คอิน
 * (รอบ 2 ธ.ค. 2026 ตัวเลือกโหลดช้า ปุ่มยืนยันกดไม่ได้ → helper เดิมค้าง)
 */
export async function checkInImagingDx(page: Page, hn: string): Promise<string> {
  let done = false;
  const helper = (async () => {
    for (let i = 0; i < 60 && !done; i++) {
      await page.waitForTimeout(1_500);
      const dialog = page.getByRole('dialog').filter({ hasText: 'เช็คอิน' }).last();
      if (!(await dialog.isVisible().catch(() => false))) continue;
      const confirm = dialog.getByRole('button', { name: /^ยืนยัน$/ });
      if (await confirm.isDisabled().catch(() => false)) await dialog.locator('label.ant-radio-wrapper').first().click().catch(() => undefined);
    }
  })();
  try {
    const r = await checkInImaging(page, hn);
    return r.queue;
  } finally {
    done = true;
    await helper;
  }
}

/** saveDxNote ลองใหม่ 1 ครั้งถ้าช่องค้น Diagnosis โหลดไม่ทัน (เปิดแท็บ OPD Note ใหม่ก่อนลองอีกรอบ) */
export async function saveDxNoteRetry(page: Page, complaint?: string) {
  try {
    return await saveDxNote(page, complaint);
  } catch (e) {
    console.log(`  ⚠ บันทึก OPD Note รอบแรกไม่ติด: ${String((e as Error).message).split('\n')[0]} — โหลดหน้าใหม่แล้วลองอีกครั้ง`);
    await page.reload();
    await expect(page.getByRole('main').getByRole('tab', { name: 'OPD Note' })).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(4_000);
    return saveDxNote(page, complaint);
  }
}
