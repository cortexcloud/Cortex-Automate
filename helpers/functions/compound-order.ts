import fs from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import { checkStep, clicked, expected, filled, markEvidence } from './evidence';
import { restartVideo } from './fixtures';
import { expectPatientInfo, fillNewPatientForm, gotoReception, newPatientButton, openNewVisitPanel, receptionFrame, saveNewPatient, saveNewPatientButton } from './reception';
import { newTestPatient } from './test-data';
import { OPD } from '../../mock-data/bizsim-opd';
import { addCoverageFirst, recordMockPatient, scheduleWalkInRequest } from '../../mock-data/uat-er';

// สั่งยาผสม (Compound) จากหน้า Order ของ EMR OPD — แยกจากสเปก SBH-2245 เพื่อใช้ซ้ำ (SBH-2247 สั่งแล้วส่งคำสั่งจริง)
// หน้า Order: "รูปแบบเดิม" (localStorage cortex.opd-order-layout.v1 = existing) — สวิตช์ยาผสมใช้ได้เฉพาะรูปแบบเดิม (R289)

export type Visit = { hn: string; vn: string; en: string };
export const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

/** ผู้ป่วย AUTO ใหม่ + Visit Walk-in อายุรกรรมโรคทั่วไป สิทธิ UC + ลงตารางแพทย์ (แบบ SBH-2245 บน SBH Dev) */
export async function preparePatient(page: Page, label: string, prefix: string, coverage = 'H03 - สิทธิ UC'): Promise<Visit> {
  const patient = newTestPatient(prefix);
  let hn = '';
  let enabled = false;
  await checkStep(page, `เตรียม ${label} ลงทะเบียนผู้ป่วย AUTO ใหม่`, async () => {
    await gotoReception(page);
    await restartVideo(page);
    await markEvidence(clicked(newPatientButton(page)));
    await fillNewPatientForm(page, patient);
    const f = receptionFrame(page);
    const save = saveNewPatientButton(page);
    await save.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await markEvidence(filled(f.getByTestId('firstName')), filled(f.getByTestId('familyName')), clicked(save));
    hn = await saveNewPatient(page);
    enabled = await expectPatientInfo(page);
  });
  recordMockPatient(label, patient, { hn }, 'ลงทะเบียนแล้ว');
  let vn = '';
  let en = '';
  await checkStep(page, `เตรียม ${label} เปิด Visit OPD สิทธิ UC`, async () => {
    if (enabled) await openNewVisitPanel(page);
    const main = page.getByRole('main');
    const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
    await clinicBox.fill('อายุรกรรมโรคทั่วไป');
    await options(page).filter({ hasText: OPD.clinic }).first().click();
    const wrow = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: OPD.clinic }).first();
    await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${OPD.clinic}`).toBeVisible({ timeout: 30_000 });
    await markEvidence(expected(await addCoverageFirst(page, coverage)), expected(wrow));
    const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
    await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
    const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
    const v = body.data?.createVisit;
    vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
    en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
    if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  });
  await checkStep(page, `เตรียม ${label} ลงตารางแพทย์ (เช็คอิน)`, async () => {
    const r = await scheduleWalkInRequest(page, hn);
    console.log(`    ${label} ลงตารางแพทย์: ${r.doctor} · ${r.slot}`);
  });
  recordMockPatient(label, patient, { hn, vn, en }, `Walk-in ${OPD.clinic} สิทธิ UC + ลงตารางแพทย์ · ทิ้ง Visit`);
  return { hn, vn, en };
}

// ---------- หน้า Order ----------

export const orderSearch = (page: Page) => page.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
const layout = (page: Page, name: string) => page.locator('.ant-segmented-item').filter({ hasText: new RegExp(`^${name}$`) }).first();

/** EMR ของ Visit → แท็บ คำสั่งการรักษา (preset opdV2) · `classic` = รูปแบบเดิม */
export async function openOrder(page: Page, v: Visit, classic = true) {
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2`);
  await expect(main.getByText(`VN ${v.vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  const cpoeTab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first();
  if (await cpoeTab.count()) await cpoeTab.click();
  await useLayout(page, classic);
}

/** สลับรูปแบบหน้า Order — รูปแบบเดิม (classic) / แบบใหม่ (ช่องค้นหา combobox "ค้นหา ยา") */
export async function useLayout(page: Page, classic: boolean) {
  const item = classic ? layout(page, 'รูปแบบเดิม') : page.locator('.ant-segmented-item').filter({ hasNotText: 'รูปแบบเดิม' }).first();
  await item.waitFor({ timeout: 60_000 });
  if (!(await item.evaluate((e) => e.className.includes('selected')))) await item.click();
  if (classic) await orderSearch(page).waitFor({ timeout: 60_000 });
  else await page.getByRole('combobox', { name: /ค้นหา ยา/ }).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1_500);
}

/** ฟอร์มรายละเอียดการสั่งยา (แผงที่มีปุ่ม เพิ่มลงตะกร้า) */
export const orderForm = (page: Page) => page.getByText('รายละเอียด การสั่งยา').locator('xpath=ancestor::div[.//button[normalize-space()="เพิ่มลงตะกร้า"]][1]').first();
const compoundSwitch = (form: Locator) => form.getByText('ยาผสม (Compound)', { exact: true }).locator('xpath=..').locator('button[role=switch]');
const presetSelect = (form: Locator) => form.locator('xpath=.//*[normalize-space(text())="Preset สูตรยาผสม (Compound)"]/following::div[contains(@class,"ant-select")][1]');
export const formulaName = (form: Locator) => form.locator('xpath=.//*[starts-with(normalize-space(text()),"ชื่อสูตรยาผสม")]/following::input[1]');
const vehicleInput = (form: Locator) => form.getByPlaceholder('ค้นหายา').nth(1);
const qtyInput = (form: Locator, i: number) => form.locator('input.ant-input-number-input').nth(i);
const productOption = (page: Page, code: string) => options(page).filter({ hasText: new RegExp(`^\\s*\\[${code}\\]`) }).first();

async function search(page: Page, q: string) {
  const s = orderSearch(page);
  await s.scrollIntoViewIfNeeded();
  await s.click();
  await s.fill(q);
  await expect(options(page).first(), `ค้น "${q}" ต้องมีผลในช่องค้นหา`).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
}

/** ค้นแล้วเลือกยา (Product) → รอฟอร์มรายละเอียดการสั่งยา (สูตร QA-* ที่มียานี้ขึ้นก่อนตัวยา — เลื่อน virtual list จนเจอ) */
export async function pickProduct(page: Page, code: string) {
  await search(page, code);
  const opt = productOption(page, code);
  for (let i = 0; i < 25 && !(await opt.isVisible().catch(() => false)); i++) {
    const box = await page.locator('.ant-select-dropdown:visible, .ant-auto-complete-dropdown:visible').first().boundingBox().catch(() => null);
    if (box) { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, 300); }
    await page.waitForTimeout(400);
  }
  await expect(opt, `ผลค้นหาต้องมียา [${code}]`).toBeVisible({ timeout: 20_000 });
  await opt.scrollIntoViewIfNeeded();
  await opt.click();
  await expect(orderForm(page), 'เลือกยาแล้วต้องเปิดฟอร์มรายละเอียดการสั่งยา').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
  return orderForm(page);
}

async function compoundOn(form: Locator) {
  const sw = compoundSwitch(form);
  const mix = form.getByText('ส่วนผสมยา', { exact: true });
  await expect(async () => {
    await expect(sw).toBeVisible({ timeout: 15_000 });
    if ((await sw.getAttribute('aria-checked')) !== 'true') await sw.click();
    await expect(mix).toBeVisible({ timeout: 10_000 });
  }, 'เปิดสวิตช์แล้วต้องเห็นส่วนผสมยา').toPass({ timeout: 60_000 });
  await settled(form);
}

async function settled(form: Locator) {
  await expect
    .poll(async () => (await form.getByPlaceholder('ค้นหายา').evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value))).every((v) => !v || v.startsWith('[')), { message: 'ช่องยาในส่วนผสมต้องโหลดชื่อครบ', timeout: 30_000 })
    .toBe(true);
  await form.page().waitForTimeout(1_000);
}

async function choosePreset(form: Locator, name: string) {
  const page = form.page();
  await expect
    .poll(async () => {
      if (!(await page.locator('.ant-select-dropdown:visible').count())) await presetSelect(form).click();
      await page.waitForTimeout(1_200);
      const n = await options(page).count();
      if (!n) await page.keyboard.press('Escape');
      return n;
    }, { message: 'รายการ Preset ต้องโหลดตัวเลือก', timeout: 40_000, intervals: [500] })
    .toBeGreaterThan(0);
  const opt = options(page).filter({ hasText: name }).first();
  await expect(opt, `รายการ Preset ต้องมี "${name}"`).toBeVisible({ timeout: 15_000 });
  await opt.click();
  const ok = page.locator('.ant-modal-confirm:visible').getByRole('button', { name: 'ตกลง' });
  if (await ok.isVisible({ timeout: 1_500 }).catch(() => false)) await ok.click();
  await expect(formulaName(form), `เลือกแล้วชื่อสูตรต้องเป็น "${name}"`).toHaveValue(name, { timeout: 15_000 });
  await settled(form);
}

async function typeQty(input: Locator, value: string) {
  await input.click({ clickCount: 3 });
  await input.page().keyboard.type(value, { delay: 60 });
  await input.page().keyboard.press('Tab');
  await input.page().waitForTimeout(800);
}

async function setMainQty(form: Locator, value: string) {
  const page = form.page();
  const q = qtyInput(form, 0);
  await typeQty(q, value);
  const unit = q.locator('xpath=following::div[contains(@class,"ant-select")][1]');
  if (!(await unit.innerText()).trim()) {
    await unit.click();
    const mg = options(page).filter({ hasText: /^mg$/ }).first();
    await ((await mg.count()) ? mg : options(page).first()).click();
    await page.waitForTimeout(800);
  }
}

async function setVehicle(form: Locator, code: string, qty: string) {
  const page = form.page();
  const v = vehicleInput(form);
  await v.scrollIntoViewIfNeeded();
  await v.click();
  await v.fill(code);
  const opt = options(page).filter({ hasText: `[${code}]` }).first();
  await expect(opt, `ค้นสารน้ำ [${code}] ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  await opt.click();
  const ok = page.locator('.ant-modal-confirm:visible').getByRole('button', { name: 'ตกลง' });
  if (await ok.isVisible({ timeout: 1_500 }).catch(() => false)) await ok.click();
  await settled(form);
  await typeQty(qtyInput(form, 1), qty);
}

async function fillUsageAndReason(form: Locator) {
  const page = form.page();
  const u = form.getByPlaceholder('วิธีการใช้');
  await u.scrollIntoViewIfNeeded();
  await u.click();
  await u.fill('1 bag iv od');
  await page.waitForTimeout(1_500);
  await page.keyboard.press('Escape');
  const reason = form.locator('xpath=.//*[normalize-space(text())="เหตุผล"]/following::div[contains(@class,"ant-select")][1]');
  if ((await reason.count()) && !(await reason.innerText()).trim().startsWith('C')) {
    await reason.click();
    await options(page).filter({ hasText: /^C - / }).click();
  }
  const rv = form.getByRole('button', { name: 'ตรวจสอบแล้ว' });
  if (await rv.isVisible().catch(() => false)) await rv.click();
  await page.waitForTimeout(500);
}

const compoundRows = (page: Page) => page.locator('tr').filter({ hasText: 'Compound' });

/**
 * ยาผสม 1 รายการลงตะกร้า (รูปแบบเดิม): `preset` = ชื่อสูตร (Preset) · ไม่ส่ง = กำหนดส่วนผสมเอง (Custom) แล้วเลือกสารน้ำ `vehicle`
 */
export async function addCompound(page: Page, drug: string, opts: { preset?: string; vehicle?: string; qty?: string; vehicleQty?: string } = {}) {
  const before = await compoundRows(page).count();
  const form = await pickProduct(page, drug);
  await compoundOn(form);
  if (opts.preset) await choosePreset(form, opts.preset);
  await setMainQty(form, opts.qty ?? '500');
  if (!opts.preset && opts.vehicle) await setVehicle(form, opts.vehicle, opts.vehicleQty ?? '250');
  await fillUsageAndReason(form);
  await form.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click();
  const alert = page.getByRole('dialog').filter({ hasText: /ยืนยันการสั่งออเดอร์/ }).last();
  await expect
    .poll(async () => (await alert.isVisible().catch(() => false)) || (await compoundRows(page).count()) > before, { timeout: 40_000, message: `เพิ่มยาผสม ${drug} ลงตะกร้าแล้วต้องมีแถว Compound ใหม่` })
    .toBe(true);
  // Drug Alert (ยาซ้ำ — ยาผสม 2 รายการของ FLUOROURACIL + NSS เดียวกัน) มีช่องเหตุผลหลายแถว — answerOrderAlert กรอกแค่แถวแรก → กรอกทุกช่องเอง
  if (await alert.isVisible().catch(() => false)) {
    console.log(`    Drug Alert ยาผสม ${drug}: ${(await alert.innerText()).replace(/\s+/g, ' ').slice(0, 160)}`);
    // แถวเรียงใหม่หลังกรอก (แถวที่มีเหตุผลเลื่อนลง) → กรอกช่องแรกที่ยังว่างวนจนครบ
    // กดยืนยันแล้วหน้าต่างอาจคำนวณใหม่ (แถวลด + ช่องเหตุผลว่าง "กรุณาระบุเหตุผล") → กรอก + ยืนยันวนจนปิด
    const boxes = alert.getByRole('textbox').filter({ visible: true });
    for (let round = 0; round < 5 && (await alert.isVisible().catch(() => false)); round++) {
      for (let i = 0; i < 6; i++) {
        const vals = await boxes.evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value)).catch(() => [] as string[]);
        const idx = vals.findIndex((v) => !v);
        if (idx < 0) break;
        await boxes.nth(idx).click();
        await boxes.nth(idx).pressSequentially('ทดสอบ SBH-2247', { delay: 20 });
        await page.waitForTimeout(800);
      }
      await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
      await alert.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
    }
    await expect(alert).toBeHidden({ timeout: 20_000 });
    await expect.poll(() => compoundRows(page).count(), { timeout: 40_000, message: `ยืนยัน Drug Alert แล้วต้องมีแถวยาผสม ${drug}` }).toBeGreaterThan(before);
  }
  await page.waitForTimeout(2_000);
}

/**
 * ยาปกติ 1 รายการ (รูปแบบ Compact — SBH Dev 16 ธ.ค.: เลือกยาแล้วแถวเข้าตะกร้าทันที "ข้อมูลที่ต้องระบุ: จำนวนจ่าย") → กรอกจำนวนในแถว
 * `name` = ข้อความในแถว (แถวแสดงชื่อยา ไม่แสดงรหัส) · มีแถวค้างจากรอบก่อน = กรอกจำนวนอย่างเดียว
 */
export async function addNormal(page: Page, code: string, name: string, qty = '10') {
  await useLayout(page, false).catch(() => undefined);
  const row = page.getByRole('main').getByRole('row').filter({ hasText: name }).first();
  if (!(await row.isVisible().catch(() => false))) {
    const s = orderSearch(page);
    await s.click();
    await s.fill(code);
    const opt = options(page).filter({ hasText: `[${code}]` }).filter({ hasNotText: 'แพ็กเกจ' }).first();
    await expect(opt, `ค้นยา [${code}] ต้องเจอ`).toBeVisible({ timeout: 30_000 });
    await opt.click();
    await expect(row, `เลือก ${code} แล้วต้องมีแถวในตะกร้า`).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(2_000);
  }
  const q = row.locator('input.ant-input-number-input, input[role="spinbutton"]').first();
  if (!(await q.inputValue().catch(() => ''))) {
    await q.click();
    await q.fill(qty);
    await page.keyboard.press('Tab');
  }
  await expect(row.getByText(/ข้อมูลที่ต้องระบุ/), `แถว ${name} ต้องกรอกครบ`).toHaveCount(0, { timeout: 15_000 });
  await page.mouse.move(400, 600);
  await page.waitForTimeout(2_000);
}

/** ปุ่ม ส่ง Order (Compact) / ส่งคำสั่ง (รูปแบบเดิม) → graphql SignOPDOrders · หน้าต่างเตือนที่เด้งกรอกเหตุผลให้ */
export async function sendOrders(page: Page) {
  const main = page.getByRole('main');
  const signed = page.waitForResponse((r) => r.url().endsWith('/graphql') && /SignOPDOrders/i.test(r.request().postData() ?? ''), { timeout: 90_000 });
  await main.getByRole('button', { name: /ส่ง Order|ส่งคำสั่ง/ }).first().click();
  const alert = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }) }).last();
  if (await alert.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) {
    for (const box of await alert.getByRole('textbox').all()) await box.fill('ทดสอบ SBH-2247');
    await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
  }
  const body = (await (await signed).json()) as { data?: { signOPDOrders?: { accepted?: boolean } }; errors?: { message: string }[] };
  expect(!!body.data?.signOPDOrders?.accepted, `ส่งคำสั่งไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`).toBe(true);
  await page.waitForTimeout(3_000);
}

export function saveState<T>(file: string, data: T) {
  fs.mkdirSync(file.replace(/[/\\][^/\\]+$/, ''), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}
