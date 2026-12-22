import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { checkStep, clearEvidenceMarks, clicked, expected, filled, alerted, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { expectPatientInfo, fillNewPatientForm, gotoReception, newPatientButton, openNewVisitPanel, receptionFrame, saveNewPatient, saveNewPatientButton } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { gotoPharmacy, OPD } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { addCoverageFirst, recordMockPatient, scheduleWalkInRequest, SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-2245 [CPOE] [Order] Compound medicine Improvement: Order Compound from Order note
// EXE SBH-4879 · HPY SBH-4880 (TC-001–010) · EDG SBH-4881 (TC-011–019) · UHP SBH-4882 (TC-020–023) · TC-001–023 = SBH-4883–4905
// รันบน SBH Dev (ผู้ใช้สั่ง "Retest Card SBH-2245 บน SBH Dev" 15 ธ.ค. 2026) · บัญชี Super_User · คลิปแยกต่อ TC (R61)
// ผู้ใช้ตอบ 15 ธ.ค.: ผู้ป่วย AUTO ใหม่ 1 ราย (ทิ้ง Visit) · ทำถึงเพิ่มลงตะกร้า ไม่ส่งคำสั่ง ·
//   ข้อมูลตั้งต้นที่ขาด → "สร้างสูตร QA-2245 + Vehicle ชั่วคราว" (005 / 013 / 017 / 019 / 023) แล้วปิดใช้งานสูตร / คืนค่า Vehicle ท้ายงาน (ชุด B)
// ข้อมูล SBH Dev (สำรวจ 15 ธ.ค. · index-Dr6VfabC.js): ยา compoundable = MED0000316 FLUOROURACIL 500 MG/10 ML (สูตร FML-000001 "FLUOROURACIL Test 1"
//   + FML-000002 "QA-20261123 FU 500mg default" — Drug MED0000316 + Vehicle NSS 500 mL MED0002333) · 1031095 FLUOROURACIL (ไม่มีสูตร) ·
//   Vehicle มีแค่ MED0002333 · สูตรอ่านจาก API GET /cortex-api/compound-recipe-templates ตอนรัน
// หน้า Order: ใช้ "รูปแบบเดิม" (localStorage cortex.opd-order-layout.v1 = existing) — รูปแบบ Compact (ค่าตั้งต้น) เลือกยาแล้วยาเข้าตะกร้าทันที
//   สวิตช์ยาผสมในรายการที่อยู่ในตะกร้ากดไม่ได้ → สั่งยาผสมแบบเริ่มจากยา (Product-first) ได้แค่รูปแบบเดิม
// เพิ่มลงตะกร้า = แอปบันทึก Order ฉบับร่างเอง (graphql UpsertOpdOrder · หัวแสดง "บันทึกแล้ว") · ลบแถวในตะกร้า = CancelOpdMedicationRequestById · ไม่กด "ส่งคำสั่ง"
// ต้องกรอกวิธีการใช้ (Syntax) ก่อนเพิ่มลงตะกร้า — ไม่กรอกแล้วกด หน้าเว็บ TypeError doseAndMethod.trim เงียบ (ข้อสังเกต)
// ขั้นเตรียม: SBH2245_P=<HN>,<VN>,<EN> ใช้ผู้ป่วยเดิม (ไม่สร้างใหม่) · ไฟล์ state .cache/2245/state.json · SBH2245_ONLY=TC-004,TC-010 เล่นเฉพาะ TC

const COVERAGE = 'H03 - สิทธิ UC';
const STATE = '.cache/2245/state.json';
const DRUG_A = 'MED0000316'; // compoundable + มีสูตร
const DRUG_B = '1031095'; // compoundable ไม่มีสูตร
const DRUG_D = '2072135'; // PARACETAMOL 1 G/100 ML INJECTION — compoundable = false
const VEHICLE = 'MED0002333';
const FORMULA_X = 'FML-000001';
const ONLY = (process.env.SBH2245_ONLY ?? '').split(',').filter(Boolean);
const want = (tc: string) => !ONLY.length || ONLY.includes(tc);
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

type Visit = { hn: string; vn: string; en: string };
const readState = (): Visit | null => {
  const env = (process.env.SBH2245_P ?? '').split(',');
  if (env[2]) return { hn: env[0], vn: env[1], en: env[2] };
  return fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as Visit) : null;
};

/** ผู้ป่วย AUTO ใหม่ + Visit Walk-in อายุรกรรมโรคทั่วไป สิทธิ UC + ลงตารางแพทย์ (แบบ SBH-4364 บน SBH Dev) */
async function preparePatient(page: Page): Promise<Visit> {
  const patient = newTestPatient('Cmpd2245');
  let hn = '';
  let enabled = false;
  await checkStep(page, 'เตรียม ลงทะเบียนผู้ป่วย AUTO ใหม่ที่เวชระเบียน', async () => {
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
  recordMockPatient('SBH-2245 ยาผสม', patient, { hn }, 'ลงทะเบียนแล้ว');
  let vn = '';
  let en = '';
  await checkStep(page, 'เตรียม เปิด Visit OPD สิทธิ UC', async () => {
    if (enabled) await openNewVisitPanel(page);
    const main = page.getByRole('main');
    const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
    await clinicBox.fill('อายุรกรรมโรคทั่วไป');
    await options(page).filter({ hasText: OPD.clinic }).first().click();
    const wrow = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: OPD.clinic }).first();
    await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${OPD.clinic}`).toBeVisible({ timeout: 30_000 });
    await markEvidence(expected(await addCoverageFirst(page, COVERAGE)), expected(wrow));
    const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
    await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
    const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
    const v = body.data?.createVisit;
    vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
    en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
    if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  });
  await checkStep(page, 'เตรียม ลงตารางแพทย์ (เช็คอิน)', async () => {
    const r = await scheduleWalkInRequest(page, hn);
    console.log(`    ลงตารางแพทย์: ${r.doctor} · ${r.slot}`);
  });
  recordMockPatient('SBH-2245 ยาผสม', patient, { hn, vn, en }, `Walk-in ${OPD.clinic} สิทธิ UC + ลงตารางแพทย์ · ทิ้ง Visit (ผู้ใช้เลือก)`);
  fs.mkdirSync('.cache/2245', { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify({ hn, vn, en }));
  return { hn, vn, en };
}

// ---------- หน้า Order ----------

/** EMR ของ Visit → แท็บ คำสั่งการรักษา (preset opdV2 แบบ SBH-4364) · รูปแบบเดิม */
export async function openOrder(page: Page, v: Visit) {
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2`);
  await expect(main.getByText(`VN ${v.vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  const cpoeTab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first();
  if (await cpoeTab.count()) await cpoeTab.click();
  const classic = page.locator('.ant-segmented-item').filter({ hasText: /^รูปแบบเดิม$/ }).first();
  await classic.waitFor({ timeout: 60_000 });
  if (!(await classic.evaluate((e) => e.className.includes('selected')))) await classic.click();
  await orderSearch(page).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1_500);
}

const orderSearch = (page: Page) => page.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
/** ฟอร์มรายละเอียดการสั่งยา (แผงที่มีปุ่ม เพิ่มลงตะกร้า) */
const orderForm = (page: Page) => page.getByText('รายละเอียด การสั่งยา').locator('xpath=ancestor::div[.//button[normalize-space()="เพิ่มลงตะกร้า"]][1]').first();
const compoundSwitch = (form: Locator) => form.getByText('ยาผสม (Compound)', { exact: true }).locator('xpath=..').locator('button[role=switch]');
const presetSelect = (form: Locator) => form.locator('xpath=.//*[normalize-space(text())="Preset สูตรยาผสม (Compound)"]/following::div[contains(@class,"ant-select")][1]');
const formulaName = (form: Locator) => form.locator('xpath=.//*[starts-with(normalize-space(text()),"ชื่อสูตรยาผสม")]/following::input[1]');
const block = (form: Locator, label: string) => form.getByText(label, { exact: true }).locator('xpath=ancestor::div[3]');
const mainInput = (form: Locator) => form.getByPlaceholder('ค้นหายา').nth(0);
const vehicleInput = (form: Locator) => form.getByPlaceholder('ค้นหายา').nth(1);
const qtyInput = (form: Locator, i: number) => form.locator('input.ant-input-number-input').nth(i);
const additiveSec = (form: Locator) => form.getByText('ตัวยารอง (ถ้ามี)', { exact: true }).locator('xpath=ancestor::div[1]');
const basketRows = (page: Page) => page.locator('tr').filter({ hasText: /Compound|FLUOROURACIL|PARACETAMOL/ });
const productOption = (page: Page, code: string) => options(page).filter({ hasText: new RegExp(`^\\s*\\[${code}\\]`) }).first();

async function search(page: Page, q: string) {
  const s = orderSearch(page);
  await s.scrollIntoViewIfNeeded();
  await s.click();
  await s.fill(q);
  await expect(options(page).first(), `ค้น "${q}" ต้องมีผลในช่องค้นหา`).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
}

/** ค้นแล้วเลือกยา (Product) → รอฟอร์มรายละเอียดการสั่งยา */
async function pickProduct(page: Page, code: string, mark = false) {
  await search(page, code);
  const opt = productOption(page, code);
  // สูตร QA-2246-* ที่มียานี้ขึ้นก่อนตัวยาในผลค้นหา (รายการเป็น virtual list) — เลื่อนลงจนเจอตัวยา (15 ธ.ค. หลัง SBH-2246 สร้างสูตรเพิ่ม)
  for (let i = 0; i < 25 && !(await opt.isVisible().catch(() => false)); i++) {
    const box = await page.locator('.ant-select-dropdown:visible, .ant-auto-complete-dropdown:visible').first().boundingBox().catch(() => null);
    if (box) { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, 300); }
    await page.waitForTimeout(400);
  }
  await expect(opt, `ผลค้นหาต้องมียา [${code}]`).toBeVisible({ timeout: 20_000 });
  await opt.scrollIntoViewIfNeeded();
  // กรอบ "กด" ต้องถ่ายก่อนคลิกแล้วล้างทิ้ง — ค้างไว้แล้วฟอร์มเปิด หน้าเลื่อน กรอบไปพาดไอคอน / ช่องอื่น (Sub Agent ทัก 15 ธ.ค. TC-002 / 011 / 020)
  if (mark) {
    await markEvidence(clicked(opt, `ยา [${code}]`));
    await snapEvidence(page, `ก่อนเลือกยา ${code}`);
  }
  await opt.click();
  if (mark) await clearEvidenceMarks(page);
  await expect(orderForm(page), 'เลือกยาแล้วต้องเปิดฟอร์มรายละเอียดการสั่งยา').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
  return orderForm(page);
}

async function compoundOn(form: Locator) {
  const sw = compoundSwitch(form);
  const mix = form.getByText('ส่วนผสมยา', { exact: true });
  // ฟอร์มยาโหลดซ้ำได้หลังเลือกยา (วงหมุนใต้ช่องค้นหา · B2 TC-023 15 ธ.ค.) — กดสวิตช์ซ้ำจนเห็นส่วนผสมยา
  await expect(async () => {
    await expect(sw).toBeVisible({ timeout: 15_000 });
    if ((await sw.getAttribute('aria-checked')) !== 'true') await sw.click();
    await expect(mix).toBeVisible({ timeout: 10_000 });
  }, 'เปิดสวิตช์แล้วต้องเห็นส่วนผสมยา').toPass({ timeout: 60_000 });
  await settled(form);
}

/** ช่องยาในส่วนผสมโหลดชื่อตามหลัง (แสดงรหัสดิบก่อน ~1–3 วิ) — รอให้ช่องที่มีค่าขึ้นต้นด้วย [รหัส] ครบ */
async function settled(form: Locator) {
  const page = form.page();
  await expect
    .poll(async () => (await form.getByPlaceholder('ค้นหายา').evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value))).every((v) => !v || v.startsWith('[')), { message: 'ช่องยาในส่วนผสมต้องโหลดชื่อครบ', timeout: 30_000 })
    .toBe(true);
  await page.waitForTimeout(1_000);
}

/** เปิดรายการ Preset (รายการโหลดตามหลัง — ปิด / เปิดซ้ำจนมีตัวเลือก) */
async function openPresetList(form: Locator) {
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
}

async function choosePreset(form: Locator, name: string) {
  const page = form.page();
  await openPresetList(form);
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

/** ปริมาณผสมตัวยาหลัก + หน่วยผสม (สูตรที่ไม่ได้ตั้งหน่วยไว้ ช่องหน่วยว่าง — เลือก mg) */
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

/** ตัวยารอง: กด เพิ่มตัวยารอง → ค้นยา → กรอกปริมาณ + หน่วยผสม */
async function addAdditive(form: Locator, code: string, qty: string) {
  const page = form.page();
  const sec = additiveSec(form);
  const before = await sec.getByPlaceholder('ค้นหายา').count();
  await sec.getByRole('button', { name: 'เพิ่มตัวยารอง' }).click();
  await expect(sec.getByPlaceholder('ค้นหายา')).toHaveCount(before + 1);
  const inp = sec.getByPlaceholder('ค้นหายา').last();
  await inp.click();
  await inp.fill(code);
  const opt = options(page).filter({ hasText: `[${code}]` }).first();
  await expect(opt, `ค้นตัวยารอง ${code} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  await opt.click();
  await page.waitForTimeout(1_200);
  const q = sec.locator('input.ant-input-number-input').nth(before);
  await typeQty(q, qty);
  const unit = sec.locator('.ant-select:not(.ant-select-auto-complete)').nth(before);
  if (!(await unit.innerText()).trim()) {
    await unit.click();
    await options(page).first().click();
  }
  return sec;
}

/** วิธีการใช้ (Syntax) + เหตุผล แล้วกด เพิ่มลงตะกร้า — ต้องกรอก Syntax ก่อน (ไม่งั้น TypeError เงียบ) */
async function fillUsageAndReason(form: Locator) {
  const page = form.page();
  const u = form.getByPlaceholder('วิธีการใช้');
  await u.scrollIntoViewIfNeeded();
  await u.click();
  await u.fill('1 bag iv od');
  await page.waitForTimeout(1_500);
  await page.keyboard.press('Escape');
  const reason = form.locator('xpath=.//*[normalize-space(text())="เหตุผล"]/following::div[contains(@class,"ant-select")][1]');
  if (!(await reason.innerText()).trim().startsWith('C')) {
    await reason.click();
    await options(page).filter({ hasText: /^C - / }).click();
  }
  const rv = form.getByRole('button', { name: 'ตรวจสอบแล้ว' });
  if (await rv.isVisible().catch(() => false)) await rv.click();
  await page.waitForTimeout(500);
}

/** ลบแถวในตะกร้าที่เทสเพิ่ม (Order ร่างของ Visit นี้) */
async function clearBasket(page: Page) {
  // ลบแล้ว (แจ้งเตือน "ยกเลิกรายการยาสำเร็จ") แถวยังค้างบนจอได้หลายวินาที — รอให้จำนวนแถวลด · ไม่ลดใน 15 วิ = โหลดหน้าใหม่
  for (let i = 0; i < 6; i++) {
    const n = await basketRows(page).count();
    const row = basketRows(page).first();
    if (!n || !(await row.isVisible().catch(() => false))) return;
    await row.locator('button').last().click();
    const ok = page.locator('.ant-popover:visible').getByRole('button', { name: 'ยืนยัน' });
    if (!(await ok.isVisible({ timeout: 5_000 }).catch(() => false))) {
      await page.keyboard.press('Escape');
      await page.reload();
      await orderSearch(page).waitFor({ timeout: 90_000 }).catch(() => undefined);
      await page.waitForTimeout(3_000);
      continue;
    }
    await ok.click();
    const dropped = await expect(basketRows(page)).toHaveCount(n - 1, { timeout: 15_000 }).then(() => true, () => false);
    if (!dropped) {
      await page.reload();
      await orderSearch(page).waitFor({ timeout: 90_000 }).catch(() => undefined);
      await page.waitForTimeout(3_000);
    }
    await page.waitForTimeout(1_000);
  }
}

// ---------- สูตรจาก API ----------

type Comp = { role: string; productCode: string; qty: number | null; unit: string | null; allowed: { code: string; isDefault: boolean }[] };
type Tpl = { id: number; code: string; name: string; active: boolean; comps: Comp[] };

// สารน้ำ (VEHICLE) ใน allowedProducts มีแค่ productId ไม่มีรหัส (SBH Dev 15 ธ.ค.) — แปลง id เป็นรหัสยาที่ใช้ในชุดนี้
const PRODUCT_ID: Record<number, string> = { 48230: 'MED0002333', 47103: 'MED0001198' };
async function loadRecipes(page: Page, auth: () => string): Promise<Tpl[]> {
  const res = await page.evaluate(async (a) => {
    const r = await fetch('/cortex-api/compound-recipe-templates', { headers: { authorization: a } });
    return { s: r.status, b: await r.text() };
  }, auth());
  expect(res.s, 'API compound-recipe-templates').toBe(200);
  type Raw = { id: number; code: string; active: boolean; info?: { th?: { name?: string } }; versions?: { status: string; active: boolean; components: { componentRole: string; productCode: string; defaultQuantity: number | null; defaultQuantityUnit: string | null; allowedProducts?: { productCode: string | null; productId?: number; isDefault: boolean }[] }[] }[] };
  const data = (JSON.parse(res.b) as { data: Raw[] }).data;
  fs.mkdirSync('.cache/2245', { recursive: true });
  fs.writeFileSync('.cache/2245/recipes-run.json', res.b);
  return data.map((t) => {
    const v = (t.versions ?? []).filter((x) => x.status === 'PUBLISHED' && x.active).at(-1) ?? t.versions?.at(-1);
    return {
      id: t.id,
      code: t.code,
      name: t.info?.th?.name ?? t.code,
      active: t.active,
      comps: (v?.components ?? []).map((c) => ({ role: c.componentRole, productCode: c.productCode, qty: c.defaultQuantity, unit: c.defaultQuantityUnit, allowed: (c.allowedProducts ?? []).map((p) => ({ code: p.productCode ?? PRODUCT_ID[p.productId ?? 0] ?? `id${p.productId}`, isDefault: p.isDefault })) })),
    };
  });
}
const formulasFor = (all: Tpl[], code: string) => all.filter((t) => t.active && t.comps.some((c) => c.role === 'DRUG' && c.allowed.some((p) => p.code === code)));
const defaultOf = (c?: Comp) => c?.allowed.find((p) => p.isDefault)?.code ?? c?.productCode ?? '';
const row = (label: string, want: string, got: string, same = want === got): CompareRow => ({ label, values: [want, got], same });

// ---------- เทส ----------

test.describe('SBH-2245 ยาผสม Compound (SBH Dev)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cortex.opd-order-layout.v1', 'existing'));
  });

  test('เตรียม ผู้ป่วย AUTO + Visit OPD', { tag: ['@SBH-2245-PREP'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(900_000);
    await startClip(page, 'เตรียม');
    const v = readState() ?? (await preparePatient(page));
    await openOrder(page, v);
    await snapEvidence(page, 'หน้า Order พร้อม');
  });

  test('ชุด A ยาที่มีสูตร (MED0000316) — HPY + EDG-018 + UHP-021/022', { tag: ['@SBH-2245', '@SBH-2245-A'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(45 * 60_000);
    const v = readState();
    expect(v, 'ต้องมีผู้ป่วยจากขั้นเตรียม (@SBH-2245-PREP)').toBeTruthy();
    const visit = v as Visit;
    let auth = '';
    page.on('request', (r) => { const a = r.headers()['authorization']; if (a && /cortex-api/.test(r.url())) auth = a; });
    const { note, soft, finish } = makeRunner(page);
    note('ผู้ป่วย', `HN ${visit.hn} · ${visit.vn} · ${visit.en}`);

    await openOrder(page, visit);
    await restartVideo(page);
    await clearBasket(page);
    const all = await loadRecipes(page, () => auth);
    const fx = all.find((t) => t.code === FORMULA_X);
    expect(fx, `ต้องมีสูตร ${FORMULA_X}`).toBeTruthy();
    const X = fx as Tpl;
    const drugX = X.comps.find((c) => c.role === 'DRUG');
    const vehX = X.comps.find((c) => c.role === 'VEHICLE');
    const listA = formulasFor(all, DRUG_A);
    note('สูตร', `${X.code} "${X.name}" · DRUG ${defaultOf(drugX)} qty ${drugX?.qty ?? '-'} · VEHICLE ${defaultOf(vehX)} ${vehX?.qty ?? '-'} ${vehX?.unit ?? ''} · สูตรของ ${DRUG_A}: ${listA.map((t) => t.name).join(' / ')}`);

    /** เริ่ม TC ใหม่: โหลดหน้า Order ใหม่ (ฟอร์มสะอาด) แล้วเริ่มคลิป */
    const fresh = async (tc: string) => {
      await openOrder(page, visit);
      await clearBasket(page);
      await startClip(page, tc);
    };
    /** เลือกยา A → เปิดสวิตช์ → เลือกสูตร X */
    const formulaForm = async () => {
      const form = await pickProduct(page, DRUG_A);
      await compoundOn(form);
      await choosePreset(form, X.name);
      return form;
    };

    if (want('TC-001')) {
      await fresh('TC-001');
      await soft('TC-001 (SBH-4883) ค้นหายาจากช่องค้นหาเดียว ไม่มีช่อง Search Compound แยก', async () => {
        await search(page, 'FLUOROURACIL');
        const texts = (await options(page).allInnerTexts()).map((t) => t.split('\n')[0].trim());
        const products = texts.filter((t) => /^\[/.test(t));
        const compoundBoxes = await page.getByPlaceholder(/compound|ยาผสม|สูตร/i).count();
        const searchBoxes = await orderSearch(page).count();
        await showCompareTable(page, 'TC-001 ช่องค้นหาที่หน้า Order', ['Expected', 'หน้าจอ'], [
          row('ค้น Product ยาได้', 'มี [MED0000316] / [1031095]', products.join(' · ') || '-', products.some((t) => t.startsWith(`[${DRUG_A}]`))),
          row('ช่องค้นหาคำสั่ง', '1 ช่อง', `${searchBoxes} ช่อง`, searchBoxes === 1),
          row('ช่อง Search Compound แยก', 'ไม่มี', compoundBoxes ? `มี ${compoundBoxes}` : 'ไม่มี', compoundBoxes === 0),
        ], { side: 'bottom' });
        await markEvidence(filled(orderSearch(page), 'ช่องค้นหาเดียว'), expected(productOption(page, DRUG_A), 'ค้นเจอยา'));
        expect(products.some((t) => t.startsWith(`[${DRUG_A}]`)), 'ค้นเจอยา A').toBe(true);
        expect(searchBoxes).toBe(1);
        expect(compoundBoxes, 'ไม่มีช่อง Search Compound แยก').toBe(0);
      });
      await hideCompareTable(page);
      await page.keyboard.press('Escape');
    }

    if (want('TC-002') || want('TC-003')) {
      await fresh('TC-002');
      let form = orderForm(page);
      await soft('TC-002 (SBH-4884) เลือกยา Compoundable + มีสูตร แล้วเห็นสวิตช์ Compound', async () => {
        form = await pickProduct(page, DRUG_A, true);
        const sw = compoundSwitch(form);
        await expect(sw, 'ฟอร์มยาต้องมีสวิตช์ ยาผสม (Compound)').toBeVisible();
        await markEvidence(expected(sw.locator('xpath=..'), 'มีสวิตช์ยาผสม (Compound)'));
      });
      if (want('TC-003')) {
        await startClip(page, 'TC-003');
        await soft('TC-003 (SBH-4885) เปิดสวิตช์แล้วแสดงรายการ Active Formula ทั้งหมดก่อน Prefill', async () => {
          await compoundOn(form);
          const nameBefore = await formulaName(form).inputValue();
          const mainQty = await qtyInput(form, 0).inputValue();
          await openPresetList(form);
          const shown = (await options(page).allInnerTexts()).map((t) => t.trim());
          const wantNames = listA.map((t) => t.name);
          await showCompareTable(page, 'TC-003 รายการ Preset สูตรยาผสม (เทียบ API สูตร Active ที่มียา MED0000316)', ['Expected', 'หน้าจอ'], [
            ...wantNames.map((n) => row(`สูตร ${n}`, 'แสดง', shown.includes(n) ? 'แสดง' : 'ไม่แสดง')),
            row('จำนวนสูตรในรายการ', String(wantNames.length), String(shown.length)),
            row('ก่อนเลือก: ชื่อสูตรยาผสม', 'ว่าง (ยังไม่ Prefill)', nameBefore || 'ว่าง', !nameBefore),
            row('ก่อนเลือก: ปริมาณผสมตัวยาหลัก', 'ว่าง', mainQty || 'ว่าง', !mainQty),
          ], { side: 'right', width: '700px', top: '600px' });
          // กรอบเดียวที่ dropdown — ช่องชื่อสูตรอยู่ใต้ dropdown กรอบของมันพาดตัวอักษรสูตรสุดท้าย (Sub Agent ทัก 15 ธ.ค.) · ชื่อสูตรว่างดูจากตารางเทียบ
          await markEvidence(expected(page.locator('.ant-select-dropdown:visible').first(), `รายการสูตร ${shown.length} สูตร`));
          expect(shown.sort()).toEqual([...wantNames].sort());
          expect(nameBefore).toBe('');
        });
        await page.keyboard.press('Escape');
        await hideCompareTable(page);
      }
    }

    if (want('TC-004')) {
      await fresh('TC-004');
      await soft('TC-004 (SBH-4886) เลือกสูตรแล้ว Prefill ส่วนประกอบ + ปริมาณตาม Formula Setup', async () => {
        const form = await pickProduct(page, DRUG_A);
        await compoundOn(form);
        await openPresetList(form);
        const opt = options(page).filter({ hasText: X.name }).first();
        await markEvidence(clicked(opt, `สูตร ${X.name}`));
        await snapEvidence(page, 'TC-004 ก่อนเลือกสูตร');
        await opt.click();
        await clearEvidenceMarks(page);
        await expect(formulaName(form)).toHaveValue(X.name, { timeout: 15_000 });
        await settled(form);
        const got = {
          main: await mainInput(form).inputValue(),
          mainQty: await qtyInput(form, 0).inputValue(),
          veh: await vehicleInput(form).inputValue(),
          vehQty: await qtyInput(form, 1).inputValue(),
          adds: await additiveSec(form).getByPlaceholder('ค้นหายา').count(),
        };
        const wantAdds = X.comps.filter((c) => c.role === 'ADDITIVE').length;
        await showCompareTable(page, `TC-004 Prefill เทียบ Formula Setup ${X.code} (API)`, ['Formula Setup', 'หน้าจอ'], [
          row('ตัวยาหลัก (Drug)', defaultOf(drugX), got.main, got.main.includes(`[${defaultOf(drugX)}]`)),
          row('ปริมาณผสมตัวยาหลัก', drugX?.qty == null ? 'ไม่ได้ตั้ง (ว่าง)' : String(drugX.qty), got.mainQty || 'ว่าง', String(drugX?.qty ?? '') === got.mainQty),
          row('สารน้ำผสมยา (Vehicle)', defaultOf(vehX), got.veh, got.veh.includes(`[${defaultOf(vehX)}]`)),
          row('ปริมาณผสมสารน้ำ', `${vehX?.qty ?? '-'} ${vehX?.unit ?? ''}`, got.vehQty, String(vehX?.qty ?? '') === got.vehQty),
          row('ตัวยารอง (Additive)', `${wantAdds} รายการ`, `${got.adds} รายการ`, wantAdds === got.adds),
        ], { side: 'right', width: '700px', top: '840px' });
        await markEvidence(expected(block(form, 'ตัวยาหลัก'), 'Drug ตามสูตร'), expected(block(form, 'สารน้ำผสมยา'), `Vehicle ${vehX?.qty} ${vehX?.unit}`));
        expect(got.main).toContain(`[${defaultOf(drugX)}]`);
        expect(got.veh).toContain(`[${defaultOf(vehX)}]`);
        expect(got.vehQty).toBe(String(vehX?.qty ?? ''));
        expect(got.mainQty).toBe(String(drugX?.qty ?? ''));
        expect(got.adds).toBe(wantAdds);
      });
      await hideCompareTable(page);
    }

    if (want('TC-006') || want('TC-007')) {
      await fresh('TC-006');
      const form = orderForm(page);
      await soft('TC-006 (SBH-4888) ค้นชื่อสูตรในช่องเดียวกันแล้วเลือก (Compound-first) → Default Product ทุกส่วน', async () => {
        await search(page, X.name);
        const opt = options(page).filter({ hasText: new RegExp(`^\\s*${X.name}`) }).first();
        await expect(opt, `ผลค้นหาต้องมีสูตร ${X.name}`).toBeVisible();
        await markEvidence(filled(orderSearch(page), 'ค้นชื่อสูตร'), clicked(opt, 'สูตรยาผสม'));
        await snapEvidence(page, 'TC-006 ก่อนเลือกสูตร');
        await opt.click();
        await clearEvidenceMarks(page);
        await expect(formulaName(form)).toHaveValue(X.name, { timeout: 30_000 });
        await settled(form);
        const main = await mainInput(form).inputValue();
        const veh = await vehicleInput(form).inputValue();
        const vehQty = await qtyInput(form, 1).inputValue();
        const sw = await compoundSwitch(form).getAttribute('aria-checked');
        await showCompareTable(page, `TC-006 Compound-first เทียบ Default Product ใน ${X.code}`, ['Formula Setup', 'หน้าจอ'], [
          row('สวิตช์ยาผสม', 'เปิด', sw === 'true' ? 'เปิด' : 'ปิด'),
          row('ชื่อสูตรยาผสม', X.name, await formulaName(form).inputValue()),
          row('ตัวยาหลัก (Default)', defaultOf(drugX), main, main.includes(`[${defaultOf(drugX)}]`)),
          row('สารน้ำผสมยา (Default)', defaultOf(vehX), veh, veh.includes(`[${defaultOf(vehX)}]`)),
          row('ปริมาณผสมสารน้ำ', String(vehX?.qty ?? ''), vehQty),
        ], { side: 'right', width: '700px', top: '840px' });
        await markEvidence(expected(formulaName(form), 'ชื่อสูตร'), expected(block(form, 'ตัวยาหลัก'), 'Default Drug'), expected(block(form, 'สารน้ำผสมยา'), 'Default Vehicle'));
        expect(sw).toBe('true');
        expect(main).toContain(`[${defaultOf(drugX)}]`);
        expect(veh).toContain(`[${defaultOf(vehX)}]`);
      });
      await hideCompareTable(page);
      if (want('TC-007')) {
        await startClip(page, 'TC-007');
        await soft('TC-007 (SBH-4889) Instruction / Dose อยู่ระดับ Order ไม่ถูกดึงจากสูตร กรอกเองได้', async () => {
          const usage = form.getByPlaceholder('วิธีการใช้');
          const dose = form.getByPlaceholder('ขนาดยา');
          const th = form.locator('xpath=.//*[normalize-space(text())="วิธีใช้ภาษาไทย"]/following::textarea[1]');
          await usage.scrollIntoViewIfNeeded();
          const before = { usage: await usage.inputValue(), dose: await dose.inputValue(), th: await th.inputValue() };
          await markEvidence(expected(usage, 'ว่าง'), expected(dose, 'ว่าง'), expected(th, 'ว่าง'));
          await snapEvidence(page, 'TC-007 ก่อนกรอก ช่องว่าง');
          await usage.click();
          await usage.fill('1 bag iv od');
          await page.waitForTimeout(1_500);
          await page.keyboard.press('Escape');
          const after = { usage: await usage.inputValue(), dose: await dose.inputValue() };
          await showCompareTable(page, 'TC-007 ช่อง Instruction / Dose', ['Expected', 'หน้าจอ'], [
            row('หลังเลือกสูตร: วิธีการใช้ (Syntax)', 'ว่าง', before.usage || 'ว่าง', !before.usage),
            row('หลังเลือกสูตร: ขนาดยา', 'ว่าง', before.dose || 'ว่าง', !before.dose),
            row('หลังเลือกสูตร: วิธีใช้ภาษาไทย', 'ว่าง', before.th || 'ว่าง', !before.th),
            row('กรอก Syntax "1 bag iv od"', 'กรอกได้', after.usage, after.usage === '1 bag iv od'),
            row('ขนาดยาหลังกรอก', 'มีค่า', after.dose || 'ว่าง', !!after.dose),
          ], { side: 'right', width: '700px', top: '840px' });
          await markEvidence(filled(usage, '1 bag iv od'), expected(dose, `ขนาดยา ${after.dose}`));
          expect(before).toEqual({ usage: '', dose: '', th: '' });
          expect(after.usage).toBe('1 bag iv od');
        });
        await hideCompareTable(page);
      }
    }

    if (want('TC-008') || want('TC-009')) {
      await fresh('TC-008');
      const form = orderForm(page);
      await soft('TC-008 (SBH-4890) เพิ่ม Additive ในยาผสมแบบสูตร', async () => {
        await formulaForm();
        const sec = await addAdditive(form, DRUG_B, '100');
        const r1 = sec.getByPlaceholder('ค้นหายา').first();
        const q = await sec.locator('input.ant-input-number-input').first().inputValue();
        const nameAfter = await formulaName(form).inputValue();
        note('TC-008 ชื่อสูตรหลังเพิ่ม Additive', nameAfter || '(ว่าง — สูตรถูกเคลียร์)');
        await sec.scrollIntoViewIfNeeded();
        await markEvidence(clicked(sec.getByRole('button', { name: 'เพิ่มตัวยารอง' })), expected(sec, `ตัวยารอง [${DRUG_B}] ปริมาณ ${q} mg`));
        await expect(r1).toHaveValue(new RegExp(`\\[${DRUG_B}\\]`));
        expect(q).toBe('100');
      });
      if (want('TC-009')) {
        await startClip(page, 'TC-009');
        await soft('TC-009 (SBH-4891) ลบ Additive แล้ว Drug หลัก + Vehicle ยังอยู่', async () => {
          const sec = additiveSec(form);
          const del = sec.getByRole('button', { name: 'ลบตัวยารอง' }).first();
          await markEvidence(clicked(del, 'ลบตัวยารอง'));
          await del.click();
          const pop = page.locator('.ant-popover:visible');
          await expect(pop).toContainText('ลบตัวยารองนี้?');
          await markEvidence(alerted(pop), clicked(pop.getByRole('button', { name: 'ยืนยัน' })));
          await snapEvidence(page, 'TC-009 ก่อนกดยืนยันลบ');
          await pop.getByRole('button', { name: 'ยืนยัน' }).click();
          await page.waitForTimeout(1_200);
          await expect(sec.getByPlaceholder('ค้นหายา')).toHaveCount(0);
          await expect(mainInput(form)).toHaveValue(new RegExp(`\\[${DRUG_A}\\]`));
          await expect(vehicleInput(form)).toHaveValue(new RegExp(`\\[${VEHICLE}\\]`));
          await markEvidence(expected(sec, 'ไม่มีตัวยารองแล้ว'), expected(block(form, 'ตัวยาหลัก'), 'Drug หลักยังอยู่'), expected(block(form, 'สารน้ำผสมยา'), 'Vehicle ยังอยู่'));
        });
      }
    }

    if (want('TC-010')) {
      await fresh('TC-010');
      await soft('TC-010 (SBH-4892) เพิ่มยาผสมแบบสูตรลงตะกร้า', async () => {
        const form = await formulaForm();
        await setMainQty(form, '500');
        await fillUsageAndReason(form);
        const add = form.getByRole('button', { name: 'เพิ่มลงตะกร้า' });
        await markEvidence(filled(qtyInput(form, 0).locator('xpath=ancestor::div[contains(@class,"ant-space") or contains(@class,"ant-row")][1]'), '500 mg'), filled(form.getByPlaceholder('วิธีการใช้')), clicked(add));
        await snapEvidence(page, 'TC-010 ก่อนกดเพิ่มลงตะกร้า');
        await add.click();
        const r = page.locator('tr').filter({ hasText: 'Compound' }).filter({ hasText: X.name });
        await expect(r, 'ตะกร้าต้องมีรายการยาผสม').toHaveCount(1, { timeout: 30_000 });
        await page.waitForTimeout(2_000);
        const text = (await r.innerText()).replace(/\s+/g, ' ');
        note('TC-010 แถวในตะกร้า', text);
        await r.scrollIntoViewIfNeeded();
        await markEvidence(expected(r, `Compound · ${X.name}`));
        expect(await page.locator('tr').filter({ hasText: 'Compound' }).count(), 'ยาผสม 1 รายการ').toBe(1);
      });
    }

    if (want('TC-018')) {
      await fresh('TC-018');
      await soft('TC-018 (SBH-4900) แก้ปริมาณ Vehicle ให้ต่างจาก Default → ชื่อสูตรถูกเคลียร์เป็น Custom', async () => {
        const form = await formulaForm();
        const vq = qtyInput(form, 1);
        const old = await vq.inputValue();
        await typeQty(vq, '150');
        await page.waitForTimeout(1_500);
        const name = await formulaName(form).inputValue();
        const preset = (await presetSelect(form).innerText()).trim();
        await showCompareTable(page, 'TC-018 แก้ปริมาณสารน้ำ (Decision 7 ต.ค.: แก้ Quantity → เคลียร์เป็น Custom)', ['Expected', 'หน้าจอ'], [
          row('ปริมาณผสมสารน้ำ', `${old} → 150 (แก้ได้)`, `${old} → ${await vq.inputValue()}`, (await vq.inputValue()) === '150'),
          row('ชื่อสูตรยาผสม', 'ว่าง (Custom)', name || 'ว่าง', !name),
          row('Preset สูตรยาผสม', 'ว่าง (Custom)', preset, !preset || /เลือก Preset/.test(preset)),
        ], { side: 'right', width: '700px', top: '840px' });
        await markEvidence(filled(vq, '150 mL'), expected(formulaName(form), name ? `ชื่อสูตรว่าง (Custom) · จริง: ${name}` : 'ชื่อสูตรว่าง (Custom)'));
        expect(await vq.inputValue()).toBe('150');
        expect(name, 'ชื่อสูตรต้องถูกเคลียร์เป็น Custom').toBe('');
      });
      await hideCompareTable(page);
    }

    if (want('TC-021') || want('TC-022')) {
      await fresh('TC-021');
      const form = orderForm(page);
      const tryClear = async (label: string, inp: Locator, tc: string) => {
        const b = block(form, label);
        const trash = await b.locator('.anticon-delete, button[aria-label*="ลบ"]').count();
        await inp.scrollIntoViewIfNeeded();
        await markEvidence(expected(b, `ไม่มีปุ่มลบแถว${label}`));
        await snapEvidence(page, `${tc} แถว${label} ไม่มีปุ่มลบ`);
        await inp.hover();
        const x = inp.locator('xpath=ancestor::span[contains(@class,"ant-input-affix-wrapper")][1]').locator('.ant-input-clear-icon');
        const hasX = await x.isVisible().catch(() => false);
        let cleared = '';
        let errs: string[] = [];
        if (hasX) {
          await markEvidence(clicked(x, 'ปุ่ม ✕ ล้างช่อง'));
          await snapEvidence(page, `${tc} ก่อนกด ✕`);
          await x.click();
          await page.waitForTimeout(1_000);
          cleared = await inp.inputValue();
          const add = form.getByRole('button', { name: 'เพิ่มลงตะกร้า' });
          await add.click();
          await page.waitForTimeout(1_500);
          errs = await form.locator('.ant-form-item-explain-error').allInnerTexts();
        }
        const inBasket = await page.locator('tr').filter({ hasText: 'Compound' }).count();
        await showCompareTable(page, `${tc} ลบ${label}`, ['Expected', 'หน้าจอ'], [
          row(`ปุ่มลบแถว${label}`, 'ไม่มี', trash ? `มี ${trash}` : 'ไม่มี', trash === 0),
          row(`แถว${label}`, 'ยังอยู่', (await b.isVisible()) ? 'ยังอยู่' : 'หายไป', await b.isVisible()),
          ...(hasX ? [
            row('กดปุ่ม ✕ ในช่องยา', '(ข้อสังเกต)', cleared ? `ช่องยังมีค่า` : 'ช่องยาว่าง', true),
            row('กดเพิ่มลงตะกร้าหลังช่องว่าง', 'บันทึกไม่ได้', errs.length ? `แจ้ง: ${errs.join(' · ')}` : 'ไม่มีแจ้ง', errs.length > 0),
            row('รายการเข้าตะกร้า', 'ไม่มี', `${inBasket} รายการ`, inBasket === 0),
          ] : []),
        ], { side: 'right', width: '700px', top: '840px' });
        const err = form.locator('.ant-form-item-explain-error').first();
        await markEvidence(expected(b, hasX ? `${label}: ช่องว่างแล้วบันทึกไม่ได้` : `ไม่มีปุ่มลบ${label}`), ...(errs.length ? [alerted(err)] : []));
        note(`${tc} ปุ่ม ✕ ในช่อง${label}`, hasX ? `กดแล้วช่องว่าง "${cleared}" · แจ้ง ${errs.join(' · ') || '-'} · ตะกร้า ${inBasket}` : 'ไม่มี');
        expect(trash, `ไม่มีปุ่มลบแถว${label}`).toBe(0);
        expect(inBasket, 'ไม่มีรายการเข้าตะกร้า').toBe(0);
      };
      await soft('TC-021 (SBH-4903) ลบ Drug Component หลักออกจากยาผสมไม่ได้', async () => {
        await formulaForm();
        await tryClear('ตัวยาหลัก', mainInput(form), 'TC-021');
      });
      await hideCompareTable(page);
      if (want('TC-022')) {
        await fresh('TC-022');
        await soft('TC-022 (SBH-4904) ลบ Vehicle ออกจากยาผสมไม่ได้', async () => {
          await formulaForm();
          await setMainQty(form, '500');
          await tryClear('สารน้ำผสมยา', vehicleInput(form), 'TC-022');
        });
        await hideCompareTable(page);
      }
    }

    await startClip(page, 'after');
    await openOrder(page, visit);
    await clearBasket(page);
    finish();
  });

  test('ชุด A ยาไม่มีสูตร (1031095) + ยาที่ผสมไม่ได้ — EDG 011/012/014–016 + UHP 020', { tag: ['@SBH-2245', '@SBH-2245-A2'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(30 * 60_000);
    const visit = readState() as Visit;
    expect(visit, 'ต้องมีผู้ป่วยจากขั้นเตรียม').toBeTruthy();
    let auth = '';
    page.on('request', (r) => { const a = r.headers()['authorization']; if (a && /cortex-api/.test(r.url())) auth = a; });
    const { note, soft, finish } = makeRunner(page);
    note('ผู้ป่วย', `HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    await openOrder(page, visit);
    await restartVideo(page);
    await clearBasket(page);
    const all = await loadRecipes(page, () => auth);
    const listB = all.filter((t) => t.comps.some((c) => c.role === 'DRUG' && c.allowed.some((p) => p.code === DRUG_B)));
    note('สูตรที่มี 1031095', listB.length ? listB.map((t) => `${t.code} active=${t.active}`).join(' / ') : 'ไม่มี');
    const fresh = async (tc: string) => {
      await openOrder(page, visit);
      await clearBasket(page);
      await startClip(page, tc);
    };
    const form = orderForm(page);

    if (want('TC-011') || want('TC-012') || want('TC-014') || want('TC-015') || want('TC-016')) {
      await fresh('TC-011');
      await soft('TC-011 (SBH-4893) เลือกยา Compoundable ที่ไม่มีสูตร แล้วเห็นสวิตช์ Compound', async () => {
        expect(listB.filter((t) => t.active), `ยา ${DRUG_B} ต้องไม่มีสูตร Active (Pre-condition)`).toHaveLength(0);
        await pickProduct(page, DRUG_B, true);
        const sw = compoundSwitch(form);
        await expect(sw).toBeVisible();
        await markEvidence(expected(sw.locator('xpath=..'), 'มีสวิตช์ยาผสม (Compound)'));
      });
      if (want('TC-012') || want('TC-014') || want('TC-015') || want('TC-016')) {
        await startClip(page, 'TC-012');
        await soft('TC-012 (SBH-4894) ยาไม่มีสูตร → Custom อัตโนมัติ ไม่มีชื่อสูตร มีแค่ Drug หลัก', async () => {
          await compoundOn(form);
          await page.waitForTimeout(1_500);
          const name = await formulaName(form).inputValue();
          const main = await mainInput(form).inputValue();
          const veh = await vehicleInput(form).inputValue();
          const adds = await additiveSec(form).getByPlaceholder('ค้นหายา').count();
          await presetSelect(form).click();
          await page.waitForTimeout(1_200);
          const dd = page.locator('.ant-select-dropdown:visible').first();
          const ddText = (await dd.innerText().catch(() => '')).trim();
          await showCompareTable(page, 'TC-012 ยาผสมของยาที่ไม่มีสูตร', ['Expected', 'หน้าจอ'], [
            row('รายการ Preset สูตร', 'ไม่มีสูตรให้เลือก', ddText || '-', /ไม่มีข้อมูล/.test(ddText)),
            row('ชื่อสูตรยาผสม', 'ว่าง (Custom)', name || 'ว่าง', !name),
            row('ตัวยาหลัก', `[${DRUG_B}]`, main, main.includes(`[${DRUG_B}]`)),
            row('สารน้ำผสมยา', 'ยังไม่มี (ช่องว่าง)', veh || 'ว่าง', !veh),
            row('ตัวยารอง', '0 รายการ', `${adds} รายการ`, adds === 0),
          ], { side: 'right', width: '700px', top: '840px' });
          await markEvidence(expected(dd, 'ไม่มีสูตร'), expected(formulaName(form), 'ชื่อสูตรว่าง'), expected(block(form, 'ตัวยาหลัก'), 'Drug หลัก 1 ตัว'));
          expect(name).toBe('');
          expect(main).toContain(`[${DRUG_B}]`);
          expect(veh).toBe('');
          expect(adds).toBe(0);
        });
        await page.keyboard.press('Escape');
        await hideCompareTable(page);
      }
      if (want('TC-014')) {
        await startClip(page, 'TC-014');
        await soft('TC-014 (SBH-4896) เพิ่ม Vehicle เองในยาผสม Custom', async () => {
          const v = vehicleInput(form);
          await v.scrollIntoViewIfNeeded();
          await v.click();
          await v.fill('NSS');
          const opt = options(page).filter({ hasText: `[${VEHICLE}]` }).first();
          await expect(opt).toBeVisible({ timeout: 20_000 });
          await markEvidence(filled(v, 'NSS'), clicked(opt));
          await snapEvidence(page, 'TC-014 เลือกสารน้ำ');
          await opt.click();
          await page.waitForTimeout(1_200);
          await typeQty(qtyInput(form, 1), '250');
          await expect(v).toHaveValue(new RegExp(`\\[${VEHICLE}\\]`));
          expect(await qtyInput(form, 1).inputValue()).toBe('250');
          await markEvidence(expected(block(form, 'สารน้ำผสมยา'), `Vehicle [${VEHICLE}] 250 mL`));
        });
      }
      if (want('TC-015') || want('TC-016')) {
        await startClip(page, 'TC-015');
        await soft('TC-015 (SBH-4897) เพิ่ม Additive เองในยาผสม Custom', async () => {
          const sec = await addAdditive(form, DRUG_A, '100');
          const r1 = sec.getByPlaceholder('ค้นหายา').first();
          await sec.scrollIntoViewIfNeeded();
          await markEvidence(clicked(sec.getByRole('button', { name: 'เพิ่มตัวยารอง' })), expected(sec, `ตัวยารอง [${DRUG_A}] 100 mg`));
          await expect(r1).toHaveValue(new RegExp(`\\[${DRUG_A}\\]`));
          expect(await sec.locator('input.ant-input-number-input').first().inputValue()).toBe('100');
        });
        if (want('TC-016')) {
          await startClip(page, 'TC-016');
          await soft('TC-016 (SBH-4898) ลบ Additive ในยาผสม Custom แล้ว Drug หลักยังอยู่', async () => {
            const sec = additiveSec(form);
            const del = sec.getByRole('button', { name: 'ลบตัวยารอง' }).first();
            await markEvidence(clicked(del, 'ลบตัวยารอง'));
            await del.click();
            const pop = page.locator('.ant-popover:visible');
            await expect(pop).toContainText('ลบตัวยารองนี้?');
            await markEvidence(alerted(pop), clicked(pop.getByRole('button', { name: 'ยืนยัน' })));
            await snapEvidence(page, 'TC-016 ก่อนกดยืนยันลบ');
            await pop.getByRole('button', { name: 'ยืนยัน' }).click();
            await page.waitForTimeout(1_200);
            await expect(sec.getByPlaceholder('ค้นหายา')).toHaveCount(0);
            await expect(mainInput(form)).toHaveValue(new RegExp(`\\[${DRUG_B}\\]`));
            await markEvidence(expected(sec, 'ไม่มีตัวยารองแล้ว'), expected(block(form, 'ตัวยาหลัก'), 'Drug หลักยังอยู่'));
          });
        }
      }
    }

    if (want('TC-020')) {
      await fresh('TC-020');
      await soft('TC-020 (SBH-4902) ยาที่ Compoundable = No ไม่มีสวิตช์ Compound', async () => {
        await pickProduct(page, DRUG_D, true);
        const head = page.getByText('รายละเอียด การสั่งยา').locator('xpath=..');
        const sw = await form.getByText('ยาผสม (Compound)', { exact: true }).count();
        const switches = await form.locator('button[role=switch]').evaluateAll((es) => es.map((e) => (e.parentElement?.textContent ?? '').trim().slice(0, 20)));
        await showCompareTable(page, `TC-020 ฟอร์มยา [${DRUG_D}] (Compoundable = No)`, ['Expected', 'หน้าจอ'], [
          row('สวิตช์ ยาผสม (Compound)', 'ไม่มี', sw ? 'มี' : 'ไม่มี', sw === 0),
          row('สวิตช์ในฟอร์ม', '-', switches.join(' · ') || '-', true),
        ], { side: 'right', width: '700px', top: '840px' });
        await markEvidence(expected(head, 'ไม่มีสวิตช์ยาผสม'));
        expect(sw).toBe(0);
      });
      await hideCompareTable(page);
    }

    await startClip(page, 'after');
    finish();
  });

  // ---------- ชุด B: สูตร QA-2245 ชั่วคราว (ผู้ใช้เลือก 15 ธ.ค. "สร้างสูตร QA + Vehicle ชั่วคราว") ----------
  // Vehicle ตัวที่ 2 = MED0001198 NSS 0.9% 500 ML ขวดใส — session SBH-2246 ติ๊ก Vehicle ใน TC-003 ของการ์ดนั้น และผู้ใช้ให้ "ทิ้งไว้ให้ SBH-2245/2247 ใช้ต่อ" (R293 / R293-2)
  //   → ชุดนี้ไม่แก้ทะเบียนยาเอง · ถ้ายังไม่เป็น Vehicle ขั้นเตรียมจะหยุด
  // สูตร QA-2245-<HHMM>: ยาหลัก MED0000316 (ค่าตั้งต้น) + 1031095 · สารน้ำ MED0002333 500 mL (ค่าตั้งต้น) + MED0001198 500 mL → TC-005 / 019 / 023 · TC-017 ใช้ FML-000001
  //   แล้วปิดใช้งานสูตร (ลบไม่ได้) → TC-013

  test('ชุด B เตรียม สร้างสูตร QA-2245', { tag: ['@SBH-2245', '@SBH-2245-B1'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(15 * 60_000);
    const a = trackRecipeAuth(page);
    const { note, soft, finish } = makeRunner(page);
    await gotoPharmacy(page);
    await gotoRecipeList(page);
    await restartVideo(page);
    await startClip(page, 'เตรียม-QA-2245');
    const veh2 = await medOf(page, a.auth, VEH2_ID);
    note('Vehicle ตัวที่ 2', `${VEH2} vehicle=${veh2.vehicle} compoundable=${veh2.compoundable}`);
    expect(veh2.vehicle, `${VEH2} ต้องเป็น Vehicle (ตั้งโดย SBH-2246 TC-003) ก่อนสร้างสูตร QA-2245`).toBe(true);
    const old = readB();
    if (old) {
      const r = (await recipeTemplates(page, a.auth)).find((t) => t.code === old.code);
      if (r?.active) {
        note('สูตร', `ใช้สูตรเดิม ${old.code} ${old.name}`);
        finish();
        return;
      }
    }
    const hhmm = new Date().toTimeString().slice(0, 5).replace(':', '');
    const name = `QA-2245-${hhmm}`;
    await soft(`เตรียม สร้างสูตร ${name}`, async () => {
      await newRecipeForm(page);
      await page.getByPlaceholder('ระบุชื่อสูตรยา').fill(name);
      await page.getByPlaceholder('ระบุชื่อที่แสดงบนฉลาก').fill(`${name} label`);
      const unit = page.locator('.ant-select').filter({ hasText: 'เลือกหน่วยจ่าย' }).first();
      await unit.click();
      await page.keyboard.type('bag', { delay: 40 });
      await page.waitForTimeout(800);
      const bag = options(page).filter({ hasText: /^bag$/ });
      if (await bag.count()) await bag.first().click();
      else { await page.keyboard.press('Escape'); await unit.click(); await options(page).first().click(); }
      await addRecipeProduct(page, 0, 'FLUORO', DRUG_A);
      await addRecipeProduct(page, 0, 'FLUORO', DRUG_B);
      await addRecipeProduct(page, 2, 'NSS', VEHICLE);
      await recipeQty(page, VEHICLE).fill('500');
      await recipeQty(page, VEHICLE).press('Tab');
      await addRecipeProduct(page, 2, 'NSS', VEH2);
      await recipeQty(page, VEH2).fill('500');
      await recipeQty(page, VEH2).press('Tab');
      const save = page.getByRole('button', { name: 'บันทึก', exact: true });
      await markEvidence(filled(page.getByPlaceholder('ระบุชื่อสูตรยา'), name), filled(recipeSection(page, 0), `ยาหลัก ${DRUG_A} (ค่าตั้งต้น) + ${DRUG_B}`), filled(recipeSection(page, 2), `สารน้ำ ${VEHICLE} (ค่าตั้งต้น) + ${VEH2}`), clicked(save));
      await snapEvidence(page, 'เตรียม ก่อนบันทึกสูตร QA-2245');
      const resp = page.waitForResponse((r) => r.request().method() !== 'GET' && /cortex-api/.test(r.url()) && /compound|recipe/i.test(r.url()), { timeout: 15_000 });
      await save.click();
      const r = await resp;
      const body = await r.text().catch(() => '');
      note('บันทึกสูตร', `${r.status()} ${body.slice(0, 200)}`);
      expect(r.status(), 'บันทึกสูตร QA-2245').toBeLessThan(300);
      await page.waitForTimeout(2_000);
      const t = (await recipeTemplates(page, a.auth)).find((x) => x.name === name);
      expect(t, `ต้องเจอสูตร ${name} ใน API`).toBeTruthy();
      const tpl = t as Tpl;
      fs.writeFileSync(STATE_B, JSON.stringify({ code: tpl.code, name, id: tpl.id }));
      const d = tpl.comps.find((c) => c.role === 'DRUG');
      const v = tpl.comps.find((c) => c.role === 'VEHICLE');
      note('สูตร', `${tpl.code} ${name} · DRUG ${d?.allowed.map((p) => p.code + (p.isDefault ? '*' : '')).join('/')} · VEHICLE ${v?.allowed.map((p) => p.code + (p.isDefault ? '*' : '')).join('/')}`);
      expect(d?.allowed.map((p) => p.code).sort()).toEqual([DRUG_A, DRUG_B].sort());
      expect(v?.allowed.map((p) => p.code).sort()).toEqual([VEHICLE, VEH2].sort());
      expect(defaultOf(d)).toBe(DRUG_A);
    });
    finish();
  });

  test('ชุด B สูตร QA-2245 — TC-005 / 019 / 023 / 017', { tag: ['@SBH-2245', '@SBH-2245-B2'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(30 * 60_000);
    const visit = readState() as Visit;
    const qa = readB();
    expect(visit, 'ต้องมีผู้ป่วยจากขั้นเตรียม').toBeTruthy();
    expect(qa, 'ต้องสร้างสูตร QA-2245 ก่อน (@SBH-2245-B1)').toBeTruthy();
    const QA = qa as { code: string; name: string };
    let auth = '';
    page.on('request', (r) => { const h = r.headers()['authorization']; if (h && /cortex-api/.test(r.url())) auth = h; });
    const { note, soft, finish } = makeRunner(page);
    note('ผู้ป่วย', `HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    await openOrder(page, visit);
    await restartVideo(page);
    await clearBasket(page);
    const all = await loadRecipes(page, () => auth);
    const qaT = all.find((t) => t.code === QA.code);
    expect(qaT?.active, `สูตร ${QA.code} ต้องเปิดใช้งาน`).toBe(true);
    const X = all.find((t) => t.code === FORMULA_X) as Tpl;
    const listB = formulasFor(all, DRUG_B);
    note('สูตร', `${QA.code} ${QA.name} · สูตร Active ที่มี ${DRUG_B}: ${listB.map((t) => t.name).join(' / ')}`);
    const fresh = async (tc: string) => {
      await openOrder(page, visit);
      await clearBasket(page);
      await startClip(page, tc);
    };
    const form = orderForm(page);

    if (want('TC-005')) {
      await fresh('TC-005');
      await soft('TC-005 (SBH-4887) เลือกสูตรจากยา (Product-first) แล้วคงยาที่เลือกเป็น Drug หลัก', async () => {
        await pickProduct(page, DRUG_B, true);
        await compoundOn(form);
        await openPresetList(form);
        const opt = options(page).filter({ hasText: QA.name }).first();
        await markEvidence(clicked(opt, `สูตร ${QA.name}`));
        await snapEvidence(page, 'TC-005 ก่อนเลือกสูตร');
        await opt.click();
        await clearEvidenceMarks(page);
        const ok = page.locator('.ant-modal-confirm:visible').getByRole('button', { name: 'ตกลง' });
        if (await ok.isVisible({ timeout: 1_500 }).catch(() => false)) await ok.click();
        await expect(formulaName(form)).toHaveValue(QA.name, { timeout: 15_000 });
        await settled(form);
        const main = await mainInput(form).inputValue();
        await showCompareTable(page, `TC-005 Product-first: เลือกยา [${DRUG_B}] แล้วเลือกสูตร ${QA.name}`, ['Expected', 'หน้าจอ'], [
          row('ยาที่ค้นและเลือก', `[${DRUG_B}]`, `[${DRUG_B}]`),
          row('ค่าตั้งต้น (Default) ของสูตร', DRUG_A, defaultOf(qaT?.comps.find((c) => c.role === 'DRUG'))),
          row('ตัวยาหลักหลังเลือกสูตร', `[${DRUG_B}] (ไม่ถูกแทนด้วย ${DRUG_A})`, main, main.includes(`[${DRUG_B}]`)),
          row('ชื่อสูตรยาผสม', QA.name, await formulaName(form).inputValue()),
        ], { side: 'right', width: '700px', top: '840px' });
        await markEvidence(expected(block(form, 'ตัวยาหลัก'), `คงยา [${DRUG_B}]`), expected(formulaName(form), QA.name));
        expect(main).toContain(`[${DRUG_B}]`);
      });
      await hideCompareTable(page);
    }

    if (want('TC-019')) {
      await fresh('TC-019');
      await soft('TC-019 (SBH-4901) เปลี่ยน Vehicle เป็นยาใน Registered Products ของสูตร', async () => {
        await pickProduct(page, DRUG_A);
        await compoundOn(form);
        await choosePreset(form, QA.name);
        const before = await vehicleInput(form).inputValue();
        await changeVehicle(form, VEH2);
        const after = await vehicleInput(form).inputValue();
        const name = await formulaName(form).inputValue();
        const preset = (await presetSelect(form).innerText()).trim();
        await showCompareTable(page, `TC-019 เปลี่ยนสารน้ำเป็น [${VEH2}] (ลงทะเบียนในสูตร ${QA.name}) · Decision 7 ต.ค. → เคลียร์เป็น Custom`, ['Expected', 'หน้าจอ'], [
          row('สารน้ำผสมยา', `${before} → [${VEH2}] (เปลี่ยนได้)`, `→ ${after}`, after.includes(`[${VEH2}]`)),
          row('ชื่อสูตรยาผสม', 'ว่าง (Custom)', name || 'ว่าง', !name),
          row('Preset สูตรยาผสม', 'ว่าง (Custom)', preset || 'ว่าง', !preset || /เลือก Preset/.test(preset)),
        ], { side: 'right', width: '700px', top: '840px' });
        await markEvidence(filled(block(form, 'สารน้ำผสมยา'), `เปลี่ยนเป็น [${VEH2}]`), expected(formulaName(form), name ? `ชื่อสูตรว่าง (Custom) · จริง: ${name}` : 'ชื่อสูตรว่าง (Custom)'));
        expect(after).toContain(`[${VEH2}]`);
        expect(name, 'ชื่อสูตรต้องถูกเคลียร์เป็น Custom').toBe('');
      });
      await hideCompareTable(page);
    }

    if (want('TC-023')) {
      await fresh('TC-023');
      await soft('TC-023 (SBH-4905) รายการสูตรแสดงเฉพาะสูตรที่ยานั้นลงทะเบียนเป็น Drug Component', async () => {
        await pickProduct(page, DRUG_B, true);
        await compoundOn(form);
        await openPresetList(form);
        const shown = (await options(page).allInnerTexts()).map((t) => t.trim());
        const wantNames = listB.map((t) => t.name);
        const others = formulasFor(all, DRUG_A).filter((t) => !t.comps.some((c) => c.role === 'DRUG' && c.allowed.some((p) => p.code === DRUG_B))).map((t) => t.name);
        await showCompareTable(page, `TC-023 รายการ Preset ของยา [${DRUG_B}] (เทียบ API สูตร Active)`, ['Expected', 'หน้าจอ'], [
          ...wantNames.map((n) => row(`สูตร ${n} (มี ${DRUG_B})`, 'แสดง', shown.includes(n) ? 'แสดง' : 'ไม่แสดง')),
          ...others.map((n) => row(`สูตร ${n} (ไม่มี ${DRUG_B})`, 'ไม่แสดง', shown.includes(n) ? 'แสดง' : 'ไม่แสดง')),
          row('จำนวนสูตรในรายการ', String(wantNames.length), String(shown.length)),
        ], { side: 'right', width: '700px', top: '600px' });
        await markEvidence(expected(page.locator('.ant-select-dropdown:visible').first(), `รายการสูตร ${shown.length} สูตร`));
        expect(shown.sort()).toEqual([...wantNames].sort());
        for (const n of others) expect(shown).not.toContain(n);
      });
      await page.keyboard.press('Escape');
      await hideCompareTable(page);
    }

    if (want('TC-017')) {
      await fresh('TC-017');
      await soft(`TC-017 (SBH-4899) เปลี่ยน Vehicle เป็นยานอก Registered Products ของสูตร ${FORMULA_X}`, async () => {
        const regs = X.comps.find((c) => c.role === 'VEHICLE')?.allowed.map((p) => p.code) ?? [];
        expect(regs, `[${VEH2}] ต้องไม่อยู่ในสารน้ำของ ${FORMULA_X} (Pre-condition)`).not.toContain(VEH2);
        await pickProduct(page, DRUG_A);
        await compoundOn(form);
        await choosePreset(form, X.name);
        const before = await vehicleInput(form).inputValue();
        await changeVehicle(form, VEH2);
        const after = await vehicleInput(form).inputValue();
        const name = await formulaName(form).inputValue();
        const preset = (await presetSelect(form).innerText()).trim();
        await showCompareTable(page, `TC-017 เปลี่ยนสารน้ำเป็น [${VEH2}] (ไม่อยู่ในสูตร ${X.name} — ลงทะเบียน ${regs.join(', ')})`, ['Expected', 'หน้าจอ'], [
          row('สารน้ำผสมยา', `${before} → [${VEH2}]`, `→ ${after}`, after.includes(`[${VEH2}]`)),
          row('ชื่อสูตรยาผสม', 'ว่าง (Custom)', name || 'ว่าง', !name),
          row('Preset สูตรยาผสม', 'ว่าง (Custom)', preset || 'ว่าง', !preset || /เลือก Preset/.test(preset)),
        ], { side: 'right', width: '700px', top: '840px' });
        await markEvidence(filled(block(form, 'สารน้ำผสมยา'), `เปลี่ยนเป็น [${VEH2}]`), expected(formulaName(form), name ? `ชื่อสูตรว่าง (Custom) · จริง: ${name}` : 'ชื่อสูตรว่าง (Custom)'));
        expect(after).toContain(`[${VEH2}]`);
        expect(name, 'ชื่อสูตรต้องถูกเคลียร์เป็น Custom').toBe('');
      });
      await hideCompareTable(page);
    }

    await startClip(page, 'after');
    finish();
  });

  // TC-013: ยา 1031095 มีสูตร QA-2246-A1-F005 ของ session SBH-2246 เปิดใช้งานอยู่ → ผู้ใช้เลือก (15 ธ.ค.) "สูตร QA ใหม่กับยาอีกตัว":
  //   สร้างสูตร QA-2245-013-<HHMM> ยาหลัก medtest0000001 "ยาทดสอบ" (Compoundable · ไม่เป็นยาหลักของสูตรใด) + NSS → ปิดใช้งาน → TC-013 · ไม่แตะสูตรของ 2246
  //   ท้ายเทสปิดใช้งานสูตร QA-2245-1518 (ชุด B) ด้วย (ลบสูตรไม่ได้)
  test('ชุด B สูตร Inactive — TC-013 + ปิดใช้งานสูตร QA-2245', { tag: ['@SBH-2245', '@SBH-2245-B3'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(25 * 60_000);
    const visit = readState() as Visit;
    const QA = readB() as { code: string; name: string };
    expect(QA, 'ต้องสร้างสูตร QA-2245 ก่อน').toBeTruthy();
    const a = trackRecipeAuth(page);
    const { note, soft, finish } = makeRunner(page);
    await gotoPharmacy(page);
    await gotoRecipeList(page);
    await restartVideo(page);
    await startClip(page, 'เตรียม-TC-013');

    let qc = fs.existsSync(STATE_C) ? (JSON.parse(fs.readFileSync(STATE_C, 'utf8')) as { code: string; name: string }) : null;
    await soft(`เตรียม สร้างสูตร QA-2245-013 (ยาหลัก ${DRUG_C}) แล้วปิดใช้งาน`, async () => {
      if (!qc) {
        const others = (await recipeTemplates(page, a.auth)).filter((t) => t.comps.some((c) => c.role === 'DRUG' && c.allowed.some((p) => p.code === DRUG_C)));
        expect(others, `${DRUG_C} ต้องยังไม่เป็นยาหลักของสูตรใด`).toHaveLength(0);
        const name = `QA-2245-013-${new Date().toTimeString().slice(0, 5).replace(':', '')}`;
        await newRecipeForm(page);
        await fillRecipeHeader(page, name);
        await addRecipeProduct(page, 0, 'medtest', DRUG_C);
        await addRecipeProduct(page, 2, 'NSS', VEHICLE);
        await recipeQty(page, VEHICLE).fill('500');
        await recipeQty(page, VEHICLE).press('Tab');
        const r = await saveRecipeNow(page, 'เตรียม ก่อนบันทึกสูตร QA-2245-013');
        note('บันทึกสูตร 013', `${r.status} ${r.body.slice(0, 160)}`);
        expect(r.status, 'บันทึกสูตร QA-2245-013').toBeLessThan(300);
        const t = (await recipeTemplates(page, a.auth)).find((x) => x.name === name);
        expect(t, `ต้องเจอสูตร ${name} ใน API`).toBeTruthy();
        qc = { code: (t as Tpl).code, name };
        fs.writeFileSync(STATE_C, JSON.stringify(qc));
      }
      note('สูตร 013', `${qc.code} ${qc.name}`);
      await setRecipeActive(page, a.auth, qc.code, false, 'เตรียม ปิดใช้งาน QA-2245-013');
    });

    if (want('TC-013')) {
      let auth = '';
      page.on('request', (r) => { const h = r.headers()['authorization']; if (h && /cortex-api/.test(r.url())) auth = h; });
      await openOrder(page, visit);
      await clearBasket(page);
      const all = await loadRecipes(page, () => auth);
      const withC = all.filter((t) => t.comps.some((c) => c.role === 'DRUG' && c.allowed.some((p) => p.code === DRUG_C)));
      note(`สูตรที่มี ${DRUG_C}`, withC.map((t) => `${t.code} ${t.name} active=${t.active}`).join(' / '));
      const form = orderForm(page);
      await startClip(page, 'TC-013');
      await soft('TC-013 (SBH-4895) ยามีแต่สูตรที่ Inactive → ไม่แสดงสูตร · เป็น Custom', async () => {
        expect(withC.filter((t) => t.active), `ยา ${DRUG_C} ต้องมีแต่สูตร Inactive (Pre-condition)`).toHaveLength(0);
        expect(withC.length, 'ต้องมีสูตร Inactive ของยานี้อย่างน้อย 1').toBeGreaterThan(0);
        await pickProduct(page, DRUG_C, true);
        await compoundOn(form);
        await presetSelect(form).click();
        await page.waitForTimeout(2_500);
        const dd = page.locator('.ant-select-dropdown:visible').first();
        const ddText = (await dd.innerText().catch(() => '')).trim();
        const name = await formulaName(form).inputValue();
        const main = await mainInput(form).inputValue();
        await showCompareTable(page, `TC-013 ยา [${DRUG_C}] มีแต่สูตร Inactive (${withC.map((t) => `${t.name} ปิดใช้งาน`).join(', ')})`, ['Expected', 'หน้าจอ'], [
          ...withC.map((t) => row(`สูตร ${t.name} (ปิดใช้งาน)`, 'ไม่แสดง', ddText.includes(t.name) ? 'แสดง' : 'ไม่แสดง')),
          row('รายการ Preset', 'ไม่มีสูตรให้เลือก', ddText || '-', /ไม่มีข้อมูล/.test(ddText)),
          row('ชื่อสูตรยาผสม', 'ว่าง (Custom)', name || 'ว่าง', !name),
          row('ตัวยาหลัก', `[${DRUG_C}]`, main, main.includes(`[${DRUG_C}]`)),
        ], { side: 'right', width: '700px', top: '600px' });
        await markEvidence(expected(dd, 'ไม่แสดงสูตร Inactive'));
        await snapEvidence(page, 'TC-013 รายการ Preset');
        await page.keyboard.press('Escape');
        await clearEvidenceMarks(page);
        await markEvidence(expected(formulaName(form), 'ชื่อสูตรว่าง (Custom)'), expected(block(form, 'ตัวยาหลัก'), `ยา [${DRUG_C}]`));
        for (const t of withC) expect(ddText).not.toContain(t.name);
        expect(name).toBe('');
      });
      await hideCompareTable(page);
      await startClip(page, 'after');
    }

    await soft(`เก็บกวาด ปิดใช้งานสูตร ${QA.code} ${QA.name}`, async () => {
      await gotoPharmacy(page);
      await gotoRecipeList(page);
      await setRecipeActive(page, a.auth, QA.code, false, 'เก็บกวาด ปิดใช้งาน QA-2245');
    });
    finish();
  });
});

// ---------- ส่วนของชุด B ----------
const VEH2 = 'MED0001198'; // NSS 0.9% 500 ML ขวดใส
const VEH2_ID = 47103;
const STATE_B = '.cache/2245/stateB.json';
const readB = (): { code: string; name: string; id: number } | null => (fs.existsSync(STATE_B) ? JSON.parse(fs.readFileSync(STATE_B, 'utf8')) : null);
function trackRecipeAuth(page: Page) {
  const s = { auth: '' };
  page.on('request', (r) => { const h = r.headers()['authorization']; if (h && /cortex-api/.test(r.url())) s.auth = h; });
  return s;
}
async function apiJson<T>(page: Page, auth: string, url: string): Promise<T> {
  return page.evaluate(async ([u, h]) => { const x = await fetch(u, { headers: { authorization: h } }); return x.json(); }, [url, auth] as const) as Promise<T>;
}
const medOf = async (page: Page, auth: string, id: number) => ((await apiJson<{ data: { medicationData: { vehicle?: boolean; compoundable?: boolean } } }>(page, auth, `/cortex-api/medications/${id}`)).data.medicationData ?? {});
const recipeTemplates = (page: Page, auth: string) => loadRecipes(page, () => auth);
const RECIPE_LABELS = ['เพิ่มยาหลัก:', 'เพิ่มยารอง:', 'เพิ่มสารน้ำสำหรับผสมยา:'];
const recipeAddBox = (page: Page, i: number) => page.locator('div[class*="_addControl"]').filter({ hasText: RECIPE_LABELS[i] });
const recipeAdder = (page: Page, i: number) => recipeAddBox(page, i).locator('.ant-select').first();
const recipeSection = (page: Page, i: number) => page.locator('div[class*="_sectionBody"]').filter({ has: recipeAddBox(page, i) });
const recipeRow = (page: Page, i: number, code: string) => recipeSection(page, i).locator('tr.ant-table-row').filter({ hasText: code }).first();
const recipeQty = (page: Page, code: string) => recipeRow(page, 2, code).locator('input[role="spinbutton"]');
async function gotoRecipeList(page: Page) {
  await page.goto('/cortex/pharmacy/medication-master/compound-iv-recipes');
  await page.getByRole('button', { name: /สร้างสูตรยา/ }).waitFor({ timeout: 60_000 });
  await page.locator('tr.ant-table-row').first().waitFor({ timeout: 60_000 });
}
async function newRecipeForm(page: Page) {
  await page.getByRole('button', { name: /สร้างสูตรยา/ }).click();
  await recipeAdder(page, 2).waitFor({ timeout: 30_000 });
  await page.waitForTimeout(1_000);
}
async function addRecipeProduct(page: Page, i: number, word: string, code: string) {
  await page.keyboard.press('Escape');
  await recipeAdder(page, i).click();
  const resp = page.waitForResponse((r) => /graphql/.test(r.url()) && /SearchOrderItems/.test(r.request().postData() ?? ''), { timeout: 30_000 }).catch(() => null);
  await page.keyboard.type(word, { delay: 40 });
  await resp;
  await page.waitForTimeout(1_500);
  const o = options(page).filter({ hasText: `[${code}]` }).first();
  await o.waitFor({ timeout: 20_000 });
  await o.click();
  await recipeRow(page, i, code).waitFor({ timeout: 15_000 });
  await page.waitForTimeout(500);
}
/** เปลี่ยนยาในช่องสารน้ำผสมยา (ล้างด้วย ✕ แล้วค้นรหัส) */
async function changeVehicle(form: Locator, code: string) {
  const page = form.page();
  const v = vehicleInput(form);
  await v.scrollIntoViewIfNeeded();
  await v.click();
  await v.fill('');
  await v.fill(code);
  const opt = options(page).filter({ hasText: `[${code}]` }).first();
  await expect(opt, `ค้นสารน้ำ [${code}] ต้องเจอ (ต้องเป็น Vehicle)`).toBeVisible({ timeout: 20_000 });
  await markEvidence(filled(v, code), clicked(opt));
  await snapEvidence(page, `เลือกสารน้ำ ${code}`);
  await opt.click();
  await clearEvidenceMarks(page);
  const ok = page.locator('.ant-modal-confirm:visible').getByRole('button', { name: 'ตกลง' });
  if (await ok.isVisible({ timeout: 1_500 }).catch(() => false)) await ok.click();
  await settled(form);
}

// ---------- TC-013 (ยาอีกตัว) ----------
const DRUG_C = 'medtest0000001'; // "ยาทดสอบ" — Compoundable (SBH-2246 เปิดไว้ · R293) · ไม่เป็นยาหลักของสูตรใด
const STATE_C = '.cache/2245/stateC.json';
async function fillRecipeHeader(page: Page, name: string) {
  await page.getByPlaceholder('ระบุชื่อสูตรยา').fill(name);
  await page.getByPlaceholder('ระบุชื่อที่แสดงบนฉลาก').fill(`${name} label`);
  const unit = page.locator('.ant-select').filter({ hasText: 'เลือกหน่วยจ่าย' }).first();
  await unit.click();
  await page.keyboard.type('bag', { delay: 40 });
  await page.waitForTimeout(800);
  const bag = options(page).filter({ hasText: /^bag$/ });
  if (await bag.count()) await bag.first().click();
  else { await page.keyboard.press('Escape'); await unit.click(); await options(page).first().click(); }
  await page.waitForTimeout(400);
}
/** ตีกรอบปุ่มบันทึก + ถ่ายก่อนกด แล้วกดบันทึก รอคำสั่งเขียนสูตร */
async function saveRecipeNow(page: Page, shot: string) {
  const save = page.getByRole('button', { name: 'บันทึก', exact: true });
  await markEvidence(clicked(save));
  await snapEvidence(page, shot);
  const resp = page.waitForResponse((r) => r.request().method() !== 'GET' && /cortex-api/.test(r.url()) && /compound|recipe/i.test(r.url()), { timeout: 15_000 });
  await save.click();
  const r = await resp;
  await clearEvidenceMarks(page);
  await page.waitForTimeout(2_000);
  return { status: r.status(), body: await r.text().catch(() => '') };
}
/** เปิดหน้าแก้ไขสูตรจากรายการ แล้วตั้งสวิตช์เปิด / ปิดใช้งาน + บันทึก (ข้ามถ้าเป็นค่านั้นอยู่แล้ว) — ต้องอยู่หน้ารายการสูตร */
async function setRecipeActive(page: Page, auth: string, code: string, to: boolean, shot: string) {
  const cur = (await recipeTemplates(page, auth)).find((x) => x.code === code);
  expect(cur, `ต้องเจอสูตร ${code}`).toBeTruthy();
  if (cur?.active === to) return;
  const box = page.getByPlaceholder('ค้นหา รหัส, ชื่อสูตร, ชื่อที่แสดงบนฉลาก');
  await box.fill(code);
  const lr = page.locator('tr.ant-table-row').filter({ hasText: code }).first();
  await lr.waitFor({ timeout: 30_000 });
  await lr.getByRole('button', { name: 'แก้ไข' }).click();
  await recipeAdder(page, 2).waitFor({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  const sw = page.getByRole('switch').first();
  await expect(sw).toHaveAttribute('aria-checked', String(!to));
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', String(to));
  await markEvidence(filled(sw, to ? 'เปิดใช้งาน' : 'ปิดใช้งาน'));
  const r = await saveRecipeNow(page, shot);
  expect(r.status, `บันทึก${to ? 'เปิด' : 'ปิด'}ใช้งาน ${code}`).toBeLessThan(300);
  const after = (await recipeTemplates(page, auth)).find((x) => x.code === code);
  expect(after?.active, `สูตร ${code} ต้องเป็น${to ? 'เปิด' : 'ปิด'}ใช้งาน`).toBe(to);
  await gotoRecipeList(page);
}
