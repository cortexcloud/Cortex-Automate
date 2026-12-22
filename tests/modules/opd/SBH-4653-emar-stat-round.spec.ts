import * as fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, checkStep, clearEvidenceMarks, clicked, expected, filled, firstLine, hideCompareTable, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { dispenseRx, openEmrCpoe, selectDrugExact, signAllOrders, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { expectPatientInfo, fillNewPatientForm, gotoReception, newPatientButton, openNewVisitPanel, receptionFrame, saveNewPatient, saveNewPatientButton } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { amountDue, chargeItems, createInvoicesOnly, createPrescriptionAt, OPD, openEmar, payAllInCash } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { closeRegVisit } from '../../../mock-data/station-reg';
import { addCoverageFirst, scheduleWalkInRequest, SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-4653 [Bug][ACT-001][e-MAR] ยาฉีดที่สั่งแบบ Stat ได้รอบให้ยา 22:00 ไม่ใช่ให้ทันที — EXE SBH-5247 · HPY SBH-5249 (TC-001–004 = SBH-5251–5254) · EDG SBH-5250 (TC-005–006 = SBH-5255 / 5256)
// ตัวแก้ SBH-4700 (cortex-api PR #3608): ยา OPD ที่สั่ง Stat ได้รอบให้ยาครั้งเดียว ณ เวลาสร้างใบยา · ยา OPD ไม่ใช่ Stat / ยา IPD ไม่เปลี่ยน
// รันบน SBH Dev (ผู้ใช้สั่ง 21 ธ.ค. 2026) · Super_User · คลิปแยกต่อ TC (R61)
// ผู้ใช้ตอบ 21 ธ.ค.: ผู้ป่วย AUTO ใหม่ · ปิด Visit ท้ายงาน · TC-006 Admit + ลงเตียง SBHAUTO ได้ · ลงผล + สถานะ (ผ่าน = Done on dev-x · ไม่ผ่าน = Failed)
// ยาทดสอบ MED0000323 VINCRISTINE 2 MG/2 ML INJECTION × 1 vial (ตามการ์ด) · สร้างใบยาในเวลาที่ไม่ตรงรอบ 08 / 12 / 16 / 22
// SBH Dev 21 ธ.ค.: หน้า Order ตั้งต้น Compact (เลือกยาแล้วเข้าตะกร้าเลย "1 vial iv bid") → useExistingOrderLayout (รูปแบบเดิม · helper ของ SBH-4654) ·
//   หน้า Visit เปิดแล้วขึ้นแท็บ คำสั่งการรักษา (ไม่มีแท็บ OPD Note ที่ gotoEmr ของ bizsim รอ)
// ผู้ป่วย A = Stat วิธีใช้แบบมีโครงสร้าง (TC-001–003) · B = Stat ข้อความอิสระ (TC-004) · C = ไม่ใช่ Stat ความถี่วันละ 4 ครั้ง (TC-005) · D = IPD (TC-006 — ยังไม่เขียน)
// ทำต่อรายเดิม: SBH4653_<A|B|C>=<HN>,<VN>,<EN> · SBH4653_<L>_FROM=<rx|pay|dispense|check> · SBH4653_<L>_RX=<เลขใบยา> · SBH4653_<L>_RXTIME=<HH:mm> · SBH4653_KEEP=1 = ไม่ปิด Visit
// SBH4653_CLOSE=<HN>,<VN>;… = ปิด Visit ที่ค้างจากรอบก่อนท้ายงาน
// รัน: npm run test:sbh-dev -- --headed --grep "@SBH-4653-A( |$)"   (B / C แทน A)

const STAT = { code: 'MED0000323', name: 'VINCRISTINE SULFATE 2 MG/2 ML INJECTION', short: 'VINCRISTINE', qty: '1' };
const FREE_TEXT = 'ฉีดเข้าหลอดเลือดดำ 1 vial ทันที (ทดสอบ SBH-4653 แบบพิมพ์เอง)';
const COVERAGE = 'H03 - สิทธิ UC';
const REASON = 'ทดสอบ SBH-4653';
const PARENTS = ['SBH-4653', 'SBH-5247'];
const KEEP = process.env.SBH4653_KEEP === '1';
const STAGES = ['order', 'rx', 'pay', 'dispense', 'check'] as const;
type Stage = (typeof STAGES)[number];
type Mode = 'structured' | 'free' | 'routine';
const MODE_LABEL: Record<Mode, string> = { structured: 'Stat วิธีใช้แบบมีโครงสร้าง', free: 'Stat วิธีใช้ข้อความอิสระ', routine: 'ไม่ใช่ Stat วันละ 4 ครั้ง' };
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const main = (page: Page) => page.getByRole('main');
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const nowHm = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const ROUTINE = ['08:00', '12:00', '16:00', '22:00'];
const OUT = '.cache/4653';

type Note = (type: string, description: string) => void;
type Visit = { hn: string; vn: string; en: string; an?: string };

/** เวชระเบียน: ผู้ป่วย AUTO ใหม่ → Visit OPD (Walk-in คลินิกอายุรกรรมโรคทั่วไป · สิทธิ UC) → ลงตารางแพทย์ (แบบ SBH-4364) */
async function preparePatient(page: Page, note: Note, tag: string): Promise<Visit> {
  const patient = newTestPatient(tag);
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
    await snapEvidence(page, 'ก่อนกด — บันทึกผู้ป่วยใหม่');
    hn = await saveNewPatient(page);
    enabled = await expectPatientInfo(page);
  });
  let vn = '';
  let en = '';
  await checkStep(page, 'เตรียม เปิด Visit OPD สิทธิ UC', async () => {
    if (enabled) await openNewVisitPanel(page);
    const m = main(page);
    const clinicBox = m.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
    await clinicBox.fill('อายุรกรรมโรคทั่วไป');
    await options(page).filter({ hasText: OPD.clinic }).first().click();
    const wrow = m.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: OPD.clinic }).first();
    await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${OPD.clinic}`).toBeVisible({ timeout: 30_000 });
    await markEvidence(expected(await addCoverageFirst(page, COVERAGE)), expected(wrow));
    await snapEvidence(page, 'ก่อนกด — สร้าง Visit');
    const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
    await m.getByRole('button', { name: 'สร้าง', exact: true }).click();
    const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
    const v = body.data?.createVisit;
    vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
    en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
    if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${hn} · ${vn} · EN ${en} · ${OPD.clinic} · สิทธิ ${COVERAGE}`);
  });
  await checkStep(page, 'เตรียม ลงตารางแพทย์ (เช็คอิน)', async () => {
    const r = await scheduleWalkInRequest(page, hn);
    note('ลงตารางแพทย์', `${r.doctor} · ${r.slot}`);
  });
  return { hn, vn, en };
}

/** ฟอร์มยาที่เลือกไว้ → dump ข้อความ / HTML ลง .cache/4653 */
async function dumpMain(page: Page, name: string) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/${name}.txt`, await main(page).innerText().catch(() => ''));
  fs.writeFileSync(`${OUT}/${name}.html`, await main(page).evaluate((el) => el.outerHTML).catch(() => ''));
}

/** แพทย์สั่ง VINCRISTINE 1 vial (Stat แบบมีโครงสร้าง / Stat ข้อความอิสระ / ไม่ใช่ Stat วันละ 4 ครั้ง) แล้วส่งคำสั่ง — แบบ orderStat ของ SBH-4654 */
async function orderDrug(page: Page, v: Visit, mode: Mode, note: Note, step: string) {
  await checkStep(page, step, async () => {
    await openEmrCpoe(page, v);
    await selectDrugExact(page, STAT.code);
    const m = main(page);
    await expect(m.getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(1_500);
    await dumpMain(page, `${mode}-form`);
    const statLabel = m.locator('label').filter({ hasText: /^\s*STAT\s*$/ }).filter({ visible: true }).first();
    const statBox = statLabel.locator('input[type=checkbox]');
    let usageBox: Locator = m.getByRole('textbox', { name: /^\* วิธีใช้/ });
    const marks = [];
    if (mode === 'free') {
      await m.getByText('ข้อความอิสระ', { exact: true }).click();
      usageBox = m.locator('#freeTextInstruction');
      await expect(usageBox).toBeVisible({ timeout: 10_000 });
      await usageBox.fill(FREE_TEXT);
    }
    if (mode === 'routine') {
      if (await statBox.isChecked().catch(() => false)) await statLabel.click();
      await expect(statBox, 'ไม่ใช่ Stat — ช่อง STAT ต้องไม่ถูกติ๊ก').not.toBeChecked({ timeout: 10_000 });
      // ความถี่ = spinbutton ตัวแรกหลังป้าย "ความถี่" (แบบ addSelectedDrug) → 4 (วันละ 4 ครั้ง)
      const freq = m.getByText('ความถี่', { exact: true }).locator('xpath=following::input[@role="spinbutton"][1]');
      await freq.fill('4');
      await page.keyboard.press('Tab');
      await page.waitForTimeout(1_500);
      marks.push(filled(freq, 'วันละ 4 ครั้ง'));
      // SBH Dev 21 ธ.ค.: ไม่ติ๊ก STAT แล้วประเภทการใช้ตั้งต้นเป็น Home med (ยากลับบ้าน ไม่ขึ้นใน e-MAR — รอบแรก HN 6950138 "ไม่พบรายการ e-MAR") → เลือก In hospital
      const inHosp = m.getByText('In hospital', { exact: true }).filter({ visible: true }).first();
      await inHosp.click();
      await page.waitForTimeout(800);
      marks.push(filled(inHosp, 'In hospital'));
    } else {
      if (!(await statBox.isChecked())) await statLabel.click();
      await expect(statBox, 'ช่อง STAT ต้องถูกติ๊ก').toBeChecked({ timeout: 10_000 });
      marks.push(filled(statLabel, 'STAT'));
    }
    await page.waitForTimeout(1_000);
    const usage = await usageBox.inputValue();
    expect(usage, 'วิธีใช้ต้องไม่ว่าง').not.toBe('');
    if (mode === 'routine') expect(usage, `วิธีใช้ต้องเป็นวันละ 4 ครั้ง (ได้ "${usage}")`).toMatch(/วันละ\s*4\s*ครั้ง/);
    const checked = m.getByRole('button', { name: 'ตรวจสอบแล้ว' });
    if (await checked.isVisible().catch(() => false)) await checked.click();
    const qty = m.getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
    await qty.fill(STAT.qty);
    await page.waitForTimeout(600);
    await markEvidence(...marks, filled(usageBox, MODE_LABEL[mode]), filled(qty, '1 vial'));
    await snapEvidence(page, `ก่อนกด — เพิ่มลงตะกร้า (${MODE_LABEL[mode]})`);
    const rows = m.getByRole('row').filter({ hasText: `[${STAT.code}]` });
    const before = await rows.count();
    await m.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
    await expect.poll(() => rows.count(), { timeout: 30_000, message: 'เพิ่มยาลงตะกร้าแล้วต้องมีแถวใหม่' }).toBeGreaterThan(before);
    note('วิธีใช้', `${MODE_LABEL[mode]}: "${usage.slice(0, 140)}"`);
    const s = await signAllOrders(page, REASON);
    if (s.dialogs.length) note('หน้าต่างระหว่างส่งคำสั่ง', s.dialogs.join(' ‖ ').slice(0, 300));
    note('แถวตะกร้า', squash(await rows.last().innerText()).slice(0, 200));
    await markEvidence(expected(rows.last(), 'ส่งคำสั่งแล้ว'));
  });
}

/** ห้องยา IPD (`/cortex/pharmacy/ipd/medication-orders` · ห้องยาผู้ป่วยใน) → แท็บ → ค้น HN → แถวของผู้ป่วย (แบบ SBH-4573 ipdTab) */
async function ipdPharmacyRow(page: Page, hn: string, tab: RegExp, note: Note): Promise<Locator> {
  await page.goto('/cortex/pharmacy/ipd/medication-orders');
  const pick = main(page).getByRole('heading', { name: 'เลือกห้องยา' });
  const tabs = main(page).getByRole('tab').first();
  await expect(pick.or(tabs).first()).toBeVisible({ timeout: 90_000 });
  if (await pick.isVisible().catch(() => false)) {
    await main(page).getByRole('combobox').first().click();
    await expect(options(page).first()).toBeVisible({ timeout: 20_000 });
    const opt = options(page).filter({ hasText: /ผู้ป่วยใน|IPD/ }).first();
    note('ห้องยา IPD', squash(await ((await opt.count()) ? opt : options(page).first()).innerText()));
    await ((await opt.count()) ? opt : options(page).first()).click();
    await page.waitForTimeout(1_500);
    const submit = page.getByRole('button', { name: 'ส่ง' });
    if (!(await submit.isEnabled().catch(() => false))) {
      await main(page).getByRole('combobox').nth(1).click({ force: true });
      await expect(options(page).first()).toBeVisible({ timeout: 20_000 });
      await options(page).first().evaluate((el) => (el as HTMLElement).click());
    }
    await expect(submit).toBeEnabled({ timeout: 15_000 });
    await submit.click();
  }
  await expect(tabs).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(2_000);
  await main(page).getByRole('tab', { name: tab }).first().click();
  await page.waitForTimeout(2_000);
  const search = main(page).getByPlaceholder(/ค้นหา AN, HN|ค้นหา/).first();
  await search.fill(hn);
  await search.press('Enter');
  await page.waitForTimeout(3_500);
  const row = main(page).locator('tr.ant-table-row').filter({ hasText: hn }).first();
  await expect(row, `ต้องมีแถวของ HN ${hn} ในแท็บ ${tab.source}`).toBeVisible({ timeout: 60_000 });
  return row;
}

/** หน้า Visit (OPD) / หน้า AN (IPD เมื่อมี an) → e-MAR */
async function gotoEmar(page: Page, v: Visit) {
  if (v.an) {
    await page.goto(`/cortex/next/patients/${v.hn}?an=${v.an}&fromApp=ipd`);
    await expect(main(page).getByText(`AN ${v.an}`).first(), 'เปิดหน้า AN แล้วต้องเห็นแถบ AN').toBeVisible({ timeout: 120_000 });
  } else {
    await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2`);
    await expect(main(page).getByText(`VN ${v.vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  }
  await page.waitForTimeout(3_000);
  const emar = await openEmar(page);
  await page.waitForTimeout(1_500);
  return emar;
}

/** ปุ่ม task ของ e-MAR ("เมนู task เวลา HH:mm") */
const taskButtons = (scope: Locator) => scope.getByRole('button', { name: /^เมนู task เวลา / });
const taskBlock = (menu: Locator) => menu.locator('xpath=ancestor::*[contains(@class,"ant-flex")][1]');
async function taskTimes(scope: Locator): Promise<string[]> {
  const labels = await taskButtons(scope).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
  return labels.map((l) => l.replace('เมนู task เวลา ', '').trim());
}

/**
 * e-MAR (OPD) เป็นแถบเวลาเลื่อนแนวนอน (ชั่วโมงละ ~300px · จอเห็น ~1.3 ชม.) → ชิปรอบอื่นอยู่นอกจอ (Sub Agent ตรวจภาพ 21 ธ.ค.: C-09 / C-10 เห็นแค่ชิปแรก)
 * ถ่ายทีละรอบ: ปุ่มชั่วโมงลัด (00 04 08 12 16 20 23) ≤ รอบ → เลื่อนชิปเข้าจอ → กรอบเฉพาะเวลา + ป้ายสถานะ (ไม่ใช่กล่อง event ที่กว้าง 4 ชม.) → ภาพ
 * เลื่อนเมาส์ออกจากขอบขวาก่อน (เมนูข้างกางค้างทับคอลัมน์ Note — A-09)
 */
async function snapTasks(page: Page, scope: Locator, title: string) {
  await page.mouse.move(1300, 900);
  await page.waitForTimeout(800);
  for (const b of await taskButtons(scope).all()) {
    const t = ((await b.getAttribute('aria-label')) ?? '').replace('เมนู task เวลา ', '').trim();
    const h = Number(t.slice(0, 2));
    const quick = [23, 20, 16, 12, 8, 4, 0].find((q) => q <= h) ?? 0;
    await main(page).getByRole('button', { name: String(quick).padStart(2, '0'), exact: true }).first().click().catch(() => undefined);
    await page.waitForTimeout(800);
    const chip = taskBlock(b);
    await chip.locator('strong').first().evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' })).catch(() => undefined);
    await page.mouse.move(1300, 900);
    await page.waitForTimeout(800);
    await markEvidence(expected(chip.locator('.ant-tag').first(), `รอบ ${t} ${squash(await chip.locator('.ant-tag').first().innerText().catch(() => ''))}`), { target: chip.locator('strong').first() });
    await snapEvidence(page, `${title} ${t}`);
    await clearEvidenceMarks(page);
  }
}

/** ทำ Visit ให้ถึงขั้น e-MAR: สั่งยา → สร้างใบยา (จดเวลา) → ชำระ / ใบแจ้งหนี้ → จ่ายยา (ข้ามขั้นตาม FROM) */
async function prepareThroughDispense(page: Page, key: string, v: Visit, mode: Mode, tc: string, note: Note): Promise<{ rx: string; rxTime: string }> {
  const from: Stage = (process.env[`SBH4653_${key}_FROM`] as Stage) || 'order';
  const run = (s: Stage) => STAGES.indexOf(s) >= STAGES.indexOf(from);
  let rx = process.env[`SBH4653_${key}_RX`] ?? '';
  let rxTime = process.env[`SBH4653_${key}_RXTIME`] ?? '';
  if (run('order')) await orderDrug(page, v, mode, note, `${tc} ขั้น 1 แพทย์สั่งยา VINCRISTINE 1 vial (${MODE_LABEL[mode]}) แล้วส่งคำสั่ง`);
  if (run('rx'))
    await checkStep(page, `${tc} ขั้น 2 ห้องยาสร้างใบยา (จดเวลาสร้างใบยา)`, async () => {
      const before = nowHm();
      const r = await createPrescriptionAt(page, v.hn, STAT.code);
      const after = nowHm();
      if (!r.prescriptionId) throw new Error(`สร้างใบยาไม่สำเร็จ: ${r.error}`);
      rx = r.prescriptionId;
      rxTime = after;
      note('ใบยา', `${rx} · สร้างระหว่าง ${before}–${after}`);
      console.log(`    ทำต่อ: SBH4653_${key}_RX=${rx} SBH4653_${key}_RXTIME=${rxTime}`);
      expect(ROUTINE.includes(rxTime), `สร้างใบยาตรงรอบ ${rxTime} พอดี — พิสูจน์ไม่ได้ ให้รันใหม่นอกเวลารอบ`).toBe(false);
    });
  if (run('pay'))
    await checkStep(page, `${tc} ขั้น 2 ชำระเงิน / ใบแจ้งหนี้`, async () => {
      note('รายการค่าใช้จ่าย', (await chargeItems(page, v.hn, v.vn)).join(' | ').slice(0, 200));
      if ((await amountDue(page)) > 0) {
        const paid = await payAllInCash(page);
        note('ชำระเงิน', `${paid.amount.toFixed(2)} (${paid.receiptId})`);
      } else note('ชำระเงิน', `ยอดต้องชำระ 0.00 → ใบแจ้งหนี้ ${await createInvoicesOnly(page)}`);
    });
  if (run('dispense'))
    await checkStep(page, `${tc} ขั้น 2 ห้องยาจัดยา → ยืนยันรอจ่าย → จ่ายยา`, async () => {
      await dispenseRx(page, v.hn, rx);
      note('จ่ายยา', `ใบยา ${rx} จ่ายยาแล้ว`);
      await snapEvidence(page, 'ห้องยา — จ่ายยาแล้ว');
    });
  return { rx, rxTime };
}

/** e-MAR: รอบให้ยาของยา → ตารางเทียบ (Stat: 1 รอบ = เวลาสร้างใบยา · routine: 08 / 12 / 16 / 22) */
async function checkRounds(page: Page, v: Visit, mode: Mode, rxTime: string, tc: string, note: Note) {
  await checkStep(page, `${tc} ขั้น 3 พยาบาลเปิด e-MAR — ${mode === 'routine' ? 'รอบให้ยาตามความถี่เดิม 08 / 12 / 16 / 22' : 'รอบให้ยา 1 รอบ เวลาตามแผน = เวลาสร้างใบยา'}`, async () => {
    const emar = await gotoEmar(page, v);
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(`${OUT}/${mode}-emar.html`, await emar.panel.evaluate((el) => el.outerHTML));
    note('e-MAR', emar.text.slice(0, 300));
    expect(emar.empty, 'e-MAR ต้องมีรายการยา').toBe(false);
    const name = emar.panel.getByText(STAT.short, { exact: false }).filter({ visible: true }).first();
    await expect(name).toBeVisible({ timeout: 30_000 });
    const times = await taskTimes(emar.panel);
    const first = taskButtons(emar.panel).first();
    const block = (await first.count()) ? taskBlock(first) : emar.panel;
    note('รอบให้ยา', `e-MAR ${times.join(', ') || '-'} · ใบยาสร้าง ${rxTime}`);
    let rows: CompareRow[];
    if (mode === 'routine') {
      // วันนี้: รอบตามตาราง 08 / 12 / 16 / 22 ที่อยู่หลังเวลาสร้างใบยา (รอบก่อนหน้าผ่านไปแล้ว — SBH Dev 21 ธ.ค. ใบยา 11:34 ได้ 12 / 16 / 22)
      const todayExp = ROUTINE.filter((t) => toMin(t) > toMin(rxTime));
      const single = times.length === 1 && Math.abs(toMin(times[0]) - toMin(rxTime)) <= 1;
      rows = [
        { label: 'รอบให้ยาวันนี้', values: [times.join(', ') || '-', `${todayExp.join(', ')} (รอบ 08 / 12 / 16 / 22 หลังสร้างใบยา ${rxTime})`], same: todayExp.every((t) => times.includes(t)) && times.every((t) => ROUTINE.includes(t)) },
        { label: 'รอบเดียวตามเวลาสร้างใบยา', values: [single ? `ใช่ (${times[0]})` : 'ไม่ใช่', 'ไม่ใช่'], same: !single },
      ];
      await page.mouse.click(1400, 850); // คลิกพื้นที่ว่างใต้ตาราง e-MAR ให้เมนูข้างที่กางค้างหุบ (เลื่อนเมาส์อย่างเดียวไม่หุบ)
      await page.waitForTimeout(800);
      await markEvidence(expected(name, 'ยา VINCRISTINE (ไม่ใช่ Stat)'));
    } else {
      const diff = rxTime && times[0] ? Math.abs(toMin(times[0]) - toMin(rxTime)) : NaN;
      rows = [
        { label: 'จำนวนรอบให้ยา', values: [`${times.length} รอบ`, '1 รอบ'], same: times.length === 1 },
        { label: 'เวลาตามแผน', values: [times.join(', ') || '-', `เวลาสร้างใบยา ${rxTime || '?'}`], same: times.length >= 1 && diff <= 1 },
        { label: 'รอบ 08 / 12 / 16 / 22', values: [times.filter((t) => ROUTINE.includes(t)).join(', ') || 'ไม่มี', 'ไม่มี'], same: !times.some((t) => ROUTINE.includes(t)) },
      ];
      await page.mouse.click(1400, 850); // คลิกพื้นที่ว่างใต้ตาราง e-MAR ให้เมนูข้างที่กางค้างหุบ (เลื่อนเมาส์อย่างเดียวไม่หุบ)
      await page.waitForTimeout(800);
      await markEvidence(expected(name, 'ยา VINCRISTINE (Stat)'), expected(block.locator('.ant-tag').first(), `รอบให้ยา ${times.join(', ') || '-'}`), { target: block.locator('strong').first() });
    }
    await showCompareTable(page, `${tc.split(' ')[0]} รอบให้ยาใน e-MAR`, ['e-MAR', 'Expected'], rows, { side: 'left', width: '900px', top: '440px' });
    await snapEvidence(page, 'e-MAR — รอบให้ยา');
    for (const r of rows) expect(r.same, `${r.label}: ${r.values[0]} (Expected ${r.values[1]})`).toBe(true);
  });
  await hideCompareTable(page);
  await clearEvidenceMarks(page);
  await snapTasks(page, main(page), 'e-MAR — รอบ');
  if (mode !== 'routine') return;
  await checkStep(page, `${tc} ขั้น 3 e-MAR เปลี่ยนวันที่เป็นวันถัดไป — รอบให้ยา 08 / 12 / 16 / 22 ครบ`, async () => {
    const dateBox = main(page).getByRole('textbox', { name: 'เลือกวันที่' }).first();
    const today = await dateBox.inputValue();
    const [d, mth, y] = today.split('/').map(Number);
    const next = new Date(Date.UTC(y - 543, mth - 1, d + 1));
    const nextText = `${String(next.getUTCDate()).padStart(2, '0')}/${String(next.getUTCMonth() + 1).padStart(2, '0')}/${next.getUTCFullYear() + 543}`;
    // ช่องวันที่เป็น readonly (antd DatePicker) → เปิดปฏิทินแล้วคลิกวันถัดไป (ข้ามเดือนกดปุ่มเดือนถัดไปก่อน)
    await dateBox.click();
    const dropdown = page.locator('.ant-picker-dropdown:visible').last();
    await expect(dropdown).toBeVisible({ timeout: 10_000 });
    if (next.getUTCMonth() !== mth - 1) await dropdown.locator('.ant-picker-header-next-btn').first().click();
    await dropdown.locator('td.ant-picker-cell-in-view').filter({ has: page.locator('.ant-picker-cell-inner', { hasText: new RegExp(`^${next.getUTCDate()}$`) }) }).first().click();
    await page.mouse.move(1300, 700);
    await expect(dateBox).toHaveValue(nextText, { timeout: 10_000 });
    const header = main(page).getByText('รายการยา / รอบยา').first();
    const panel = header.locator('xpath=ancestor::*[contains(@class,"ant-spin-nested-loading")][1]');
    await expect(panel.locator('.ant-spin-spinning')).toHaveCount(0, { timeout: 60_000 });
    await page.waitForTimeout(2_000);
    const times = await taskTimes(panel);
    note('รอบให้ยาวันถัดไป', `${nextText}: ${times.join(', ') || '-'}`);
    const rows: CompareRow[] = [{ label: `รอบให้ยา ${nextText}`, values: [times.join(', ') || '-', ROUTINE.join(', ')], same: ROUTINE.every((t) => times.includes(t)) }];
    await markEvidence(filled(dateBox, nextText));
    await showCompareTable(page, `${tc.split(' ')[0]} รอบให้ยาวันถัดไป`, ['e-MAR', 'Expected'], rows, { side: 'left', width: '900px', top: '440px' });
    await snapEvidence(page, 'e-MAR — รอบให้ยาวันถัดไป');
    expect(rows[0].same, `รอบวันถัดไป ${times.join(', ')} ต้องมี ${ROUTINE.join(', ')}`).toBe(true);
  });
  await hideCompareTable(page);
  await clearEvidenceMarks(page);
  await snapTasks(page, main(page), 'e-MAR — วันถัดไป รอบ');
}

/**
 * TC-006 e-MAR ของ AN (IPD · SBH Dev 21 ธ.ค. 2026): หน้า "ประวัติการได้รับยา" ไม่ใช่ตาราง "รายการยา / รอบยา" แบบ OPD
 * ยา Continue วันละ 4 ครั้งที่จ่ายแล้ว = schedule HELD ("พัก schedule") ไม่มีรอบ (slots / tasks ว่าง) → พยาบาลกำหนดเวลาเองที่ ⋮ › จัดการรอบยาและบันทึกการให้ยา
 * ผู้ใช้ตัดสิน 21 ธ.ค.: "Pass + ข้อสังเกต" (แก้ Expected) — ข้อที่ต้องผ่านคือ ไม่ได้รอบเดียวตามเวลาสร้างใบยาแบบยา Stat
 * ⚠ เมนู ⋮ "ปลดพัก schedule" ทำงานทันทีไม่มีหน้าต่างยืนยัน — ห้ามกด (สำรวจ 21 ธ.ค. โดนกับ HN 6950142)
 */
async function checkRoundsIpd(page: Page, v: Visit, rxTime: string, tc: string, note: Note) {
  const m = main(page);
  const head = m.getByRole('heading', { name: 'ประวัติการได้รับยา' });
  await checkStep(page, `${tc} ขั้น 3 พยาบาลเปิด e-MAR ของ AN (ดูตาราง)`, async () => {
    await page.goto(`/cortex/next/patients/${v.hn}?an=${v.an}&fromApp=ipd`);
    await expect(m.getByText(`AN ${v.an}`).first(), 'เปิดหน้า AN แล้วต้องเห็นแถบ AN').toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(3_000);
    const item = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /e-MAR$/ }).first();
    await expect(async () => {
      await item.click({ force: true });
      await expect(head).toBeVisible({ timeout: 8_000 });
    }, 'เปิด e-MAR ของ AN').toPass({ timeout: 60_000 });
    await page.mouse.click(1400, 800); // คลิกพื้นที่ว่างใต้ตาราง e-MAR ให้เมนูข้างที่กางค้างหุบ (D-15 รอบแรกบังคอลัมน์ขวา)
    await page.waitForTimeout(5_000);
    const row = m.getByRole('row').filter({ hasText: STAT.name }).first();
    await expect(row, 'e-MAR ต้องมีแถว VINCRISTINE').toBeVisible({ timeout: 60_000 });
    const text = squash(await row.innerText());
    note('e-MAR ดูตาราง', text.slice(0, 250));
    const sched = row.locator('td').nth(1);
    await markEvidence(expected(row.locator('td').first(), 'VINCRISTINE วันละ 4 ครั้ง (Continue)'), expected(sched, `เวลาตามกำหนด: ${squash(await sched.innerText()).slice(0, 40)}`));
  });
  await clearEvidenceMarks(page);
  let single = false;
  await checkStep(page, `${tc} ขั้น 3 e-MAR บันทึกให้ยา — ไม่ได้รอบเดียวตามเวลาสร้างใบยา`, async () => {
    await m.getByText('บันทึกให้ยา', { exact: true }).first().click();
    await page.waitForTimeout(5_000);
    const row = m.getByRole('row').filter({ hasText: STAT.short }).filter({ hasText: 'Continue' }).first();
    await expect(row, 'มุมมองบันทึกให้ยาต้องมีแถว VINCRISTINE').toBeVisible({ timeout: 60_000 });
    const times = await taskTimes(m);
    const tag = squash((await row.getByText(/schedule|กำลังใช้งาน/).first().innerText().catch(() => '')) || '-');
    single = times.length === 1 && Math.abs(toMin(times[0]) - toMin(rxTime)) <= 1;
    note('e-MAR บันทึกให้ยา', `สถานะ ${tag} · task ${times.join(', ') || 'ไม่มี'} · ใบยาสร้าง ${rxTime}`);
    const rows: CompareRow[] = [
      { label: 'รอบเดียวตามเวลาสร้างใบยา (แบบยา Stat)', values: [single ? `ใช่ (${times[0]})` : `ไม่ใช่ (ใบยาสร้าง ${rxTime})`, 'ไม่ใช่'], same: !single },
      { label: 'รอบให้ยาที่ระบบสร้าง', values: [times.join(', ') || `ไม่มี · ${tag}`, 'ตามที่พยาบาลกำหนด (IPD ไม่เปลี่ยน)'], same: true },
    ];
    await markEvidence(expected(row, `สถานะ ${tag} · task ${times.join(', ') || 'ไม่มี'}`));
    await showCompareTable(page, `${tc.split(' ')[0]} รอบให้ยาใน e-MAR ของ AN`, ['e-MAR', 'Expected'], rows, { side: 'left', width: '900px', top: '480px' });
    await snapEvidence(page, 'e-MAR (AN) — บันทึกให้ยา');
    expect(single, `ยา IPD ต้องไม่ได้รอบเดียวตามเวลาสร้างใบยา ${rxTime} (ได้ ${times.join(', ')})`).toBe(false);
  });
  await hideCompareTable(page);
  await clearEvidenceMarks(page);
  await checkStep(page, `${tc} ขั้น 3 จัดการรอบยา — ช่องเวลาตามกำหนด 4 ช่องให้พยาบาลเลือก (ดูแล้วยกเลิก)`, async () => {
    const row = m.getByRole('row').filter({ hasText: STAT.short }).filter({ hasText: 'Continue' }).first();
    await row.locator('.anticon-more').first().click();
    const items = page.locator('.ant-dropdown:visible .ant-dropdown-menu-item');
    await expect(items.first()).toBeVisible({ timeout: 10_000 });
    note('เมนู ⋮ ของแถวยา', (await items.allInnerTexts()).map((t) => t.trim()).join(' · '));
    await items.filter({ hasText: /^จัดการรอบยาและบันทึกการให้ยา$/ }).first().click();
    const dlg = page.locator('.ant-modal:visible').filter({ hasText: 'จัดการรอบยาและบันทึกการให้ยา' }).last();
    await expect(dlg).toBeVisible({ timeout: 20_000 });
    await dlg.getByText('จัดการรอบยา', { exact: true }).first().click();
    const slots = dlg.getByRole('textbox', { name: /^เวลาตามกำหนด ครั้งที่/ });
    await expect(slots.first()).toBeVisible({ timeout: 15_000 });
    const vals = await slots.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    note('จัดการรอบยา', `ช่องเวลาตามกำหนด ${vals.length} ช่อง: ${vals.map((x) => x || 'ว่าง').join(', ')}`);
    await markEvidence(expected(dlg.getByText(/วันละ 4 ครั้ง/).first(), 'วันละ 4 ครั้ง'), expected(slots.first(), `ช่องเวลา ${vals.length} ช่อง: ${vals.map((x) => x || 'ว่าง').join(' / ')}`), ...(await slots.all()).slice(1).map((s) => ({ target: s })));
    await snapEvidence(page, 'จัดการรอบยา (AN) — ก่อนกดยกเลิก');
    await clearEvidenceMarks(page);
    await dlg.getByRole('button', { name: 'ยกเลิก', exact: true }).first().click();
    await expect(dlg).toBeHidden({ timeout: 10_000 });
  });
}

async function closeAll(page: Page, open: Map<string, string>, note: Note) {
  if (KEEP) {
    for (const [vn, hn] of open) note('Visit คงไว้ (KEEP)', `HN ${hn} ${vn}`);
    return;
  }
  for (const [vn, hn] of [...open]) {
    await checkStep(page, `ท้ายงาน ปิด Visit ${vn}`, async () => {
      note('ปิด Visit', await closeRegVisit(page, hn, vn));
      open.delete(vn);
    }).catch((e) => note('ปิด Visit ไม่สำเร็จ', `HN ${hn} ${vn}: ${firstLine(e)}`));
  }
}

test.describe(`SBH-4653 รอบให้ยา Stat ใน e-MAR (${SYSTEM === 'sbh-prod' ? 'SBH Prod' : 'SBH Dev'})`, () => {
  const run = (key: 'A' | 'B' | 'C', title: string, tags: string[], mode: Mode, body: (page: Page, v: Visit, ctx: { rx: string; rxTime: string; note: Note; soft: (t: string, b: () => Promise<void>) => Promise<boolean> }) => Promise<void>) =>
    test(title, { tag: ['@SBH-4653', `@SBH-4653-${key}`, ...tags], annotation: PARENTS.map(linear) }, async ({ page }) => {
      test.skip(SYSTEM === 'dev-x', 'ผู้ใช้สั่งรันบน SBH Dev');
      test.setTimeout(45 * 60_000);
      const failures: string[] = [];
      const note: Note = (type, description) => {
        test.info().annotations.push({ type, description });
        console.log(`    ${type}: ${description}`);
      };
      const soft = (t: string, b: () => Promise<void>) =>
        checkStep(page, t, b).then(
          () => true,
          (error: unknown) => {
            failures.push(`${t} — ${firstLine(error)}`);
            console.log(`    ✗ ${t} — ${firstLine(error)}`);
            return false;
          },
        );
      await useExistingOrderLayout(page);
      trackAuthorization(page);
      const open = new Map<string, string>();
      for (const pair of (process.env.SBH4653_CLOSE ?? '').split(';').filter(Boolean)) {
        const [hn, vn] = pair.split(',');
        open.set(vn, hn);
      }
      try {
        await startClip(page, 'เตรียม');
        let [hn, vn, en] = (process.env[`SBH4653_${key}`] ?? '').split(',');
        if (hn) note('ผู้ป่วย', `ผู้ป่วยเดิม HN ${hn} · ${vn} · EN ${en}`);
        else {
          await page.goto('/cortex/apps');
          ({ hn, vn, en } = await preparePatient(page, note, `Stat4653${key}`));
        }
        const v = { hn, vn, en };
        open.set(vn, hn);
        console.log(`    ทำต่อกับรายเดิม: SBH4653_${key}=${hn},${vn},${en}`);
        const tc = { A: 'TC-001 (SBH-5251)', B: 'TC-004 (SBH-5254)', C: 'TC-005 (SBH-5255)' }[key];
        await startClip(page, tc.slice(0, 6));
        const { rx, rxTime } = await prepareThroughDispense(page, key, v, mode, tc, note);
        // SBH4653_ONLY_CHECK=1 + FROM=check = ถ่ายภาพ e-MAR ซ้ำแบบอ่านอย่างเดียว (ไม่ให้ยา · 21 ธ.ค. ถ่าย A-09 / C-09 / C-10 ใหม่)
        if (process.env.SBH4653_ONLY_CHECK === '1') await checkRounds(page, v, mode, rxTime, tc, note);
        else await body(page, v, { rx, rxTime, note, soft });
        await startClip(page, 'after');
      } finally {
        await closeAll(page, open, note);
      }
      expect(failures, `TC ที่ไม่ผ่าน:\n${failures.join('\n')}`).toEqual([]);
    });

  run('A', 'ผู้ป่วย A: TC-001 รอบให้ยา Stat ครั้งเดียว → TC-002 หน้าต่างบันทึกการให้ยา → TC-003 ยืนยันให้ยา', ['@SBH-5251', '@SBH-5252', '@SBH-5253'], 'structured', async (page, v, { rxTime, note, soft }) => {
    await checkRounds(page, v, 'structured', rxTime, 'TC-001 (SBH-5251)', note);

    await startClip(page, 'TC-002');
    let dialog: Locator | undefined;
    const ok2 = await soft('TC-002 (SBH-5252) e-MAR › เมนู task › ให้ยา — หน้าต่างแสดงรอบให้ยาตามเวลาสร้างใบยา', async () => {
      const menu = taskButtons(main(page)).first();
      await menu.click();
      const give = page.locator('.ant-dropdown:visible .ant-dropdown-menu-item').filter({ hasText: /^ให้ยา$/ });
      await expect(give).toBeVisible({ timeout: 10_000 });
      await markEvidence(clicked(menu), clicked(give));
      await snapEvidence(page, 'ก่อนกด — เมนู task → ให้ยา');
      await give.click();
      dialog = page.locator('.ant-modal:visible').filter({ hasText: 'บันทึกการให้ยาจริง' }).last();
      await expect(dialog).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(1_000);
      const text = squash(await dialog.innerText());
      fs.writeFileSync(`${OUT}/A-give-dialog.html`, await dialog.evaluate((el) => el.outerHTML));
      note('หน้าต่างบันทึกการให้ยาจริง', text.slice(0, 300));
      const round = text.match(/รอบให้ยา\s*([0-9/]+),?\s*(\d{2}:\d{2})/);
      const roundTime = round?.[2] ?? '';
      const roundEl = dialog.getByText(/รอบให้ยา/).first();
      const ok = !!roundTime && Math.abs(toMin(roundTime) - toMin(rxTime)) <= 1;
      await markEvidence(expected(roundEl, ok ? `รอบให้ยา ${round?.[1]}, ${roundTime}` : `เวลาสร้างใบยา ${rxTime} · จริง: ${roundTime || 'ไม่พบ'}`));
      await snapEvidence(page, 'หน้าต่าง — รอบให้ยา');
      expect(ok, `รอบให้ยาในหน้าต่าง "${round?.[0] ?? 'ไม่พบ'}" ต้องเป็นเวลาสร้างใบยา ${rxTime}`).toBe(true);
    });

    await startClip(page, 'TC-003');
    await soft('TC-003 (SBH-5253) กรอกเวลาให้ยาจริง / จำนวน / หมายเหตุ → ยืนยันให้ยา → task เป็น ให้ยาแล้ว', async () => {
      if (!ok2 || !dialog || !(await dialog.isVisible().catch(() => false))) {
        await page.keyboard.press('Escape').catch(() => undefined);
        const menu = taskButtons(main(page)).first();
        await menu.click();
        await page.locator('.ant-dropdown:visible .ant-dropdown-menu-item').filter({ hasText: /^ให้ยา$/ }).click();
        dialog = page.locator('.ant-modal:visible').filter({ hasText: 'บันทึกการให้ยาจริง' }).last();
        await expect(dialog).toBeVisible({ timeout: 15_000 });
      }
      const d = dialog;
      const qty = d.locator('#administeredQuantity');
      if ((await qty.inputValue().catch(() => '')) === '') await qty.fill('1');
      const remark = d.locator('#note');
      await remark.fill('ทดสอบ SBH-4653 ให้ยา Stat');
      const confirm = d.getByRole('button', { name: /ยืนยันให้ยา/ });
      await markEvidence(filled(d.locator('#administeredAt')), filled(qty), filled(remark), clicked(confirm));
      await snapEvidence(page, 'ก่อนกด — ยืนยันให้ยา');
      const sent: string[] = [];
      const watch = (r: import('@playwright/test').Response) => {
        const req = r.request();
        if (req.method() !== 'GET' && ['fetch', 'xhr'].includes(req.resourceType()) && !/notification|getMyOrderToApprove/i.test(req.postData() ?? ''))
          sent.push(`${req.method()} ${new URL(r.url()).pathname.split('/').slice(-3).join('/')} → ${r.status()}`);
      };
      page.on('response', watch);
      await confirm.click();
      const closed = await expect(d).toBeHidden({ timeout: 20_000 }).then(() => true, () => false);
      await page.waitForTimeout(2_000);
      page.off('response', watch);
      note('คำขอหลังยืนยัน', sent.join(' | ') || 'ไม่มี');
      const err = page.getByText('ไม่สามารถเปลี่ยน task นี้ได้แล้ว').filter({ visible: true }).first();
      if (!closed || (await err.isVisible().catch(() => false))) {
        const banner = d.locator('.ant-alert').filter({ visible: true }).first();
        const errShown = await err.isVisible().catch(() => false);
        const msg = squash(errShown ? await err.innerText().catch(() => '') : await banner.innerText().catch(() => ''));
        await markEvidence(alerted(errShown ? err : banner, `ให้ยาแล้ว · จริง: ${msg.slice(0, 60)}`));
        throw new Error(`ยืนยันให้ยาไม่สำเร็จ: "${msg}"`);
      }
      const header = main(page).getByText('รายการยา / รอบยา').first();
      const panel = header.locator('xpath=ancestor::*[contains(@class,"ant-spin-nested-loading")][1]');
      await expect(panel.locator('.ant-spin-spinning')).toHaveCount(0, { timeout: 60_000 });
      const tag = panel.locator('.ant-tag').filter({ hasText: /ให้ยาแล้ว/ }).filter({ visible: true }).first();
      const any = panel.getByText(/ให้ยาแล้ว/).filter({ visible: true }).first();
      await expect(any, 'task ต้องเปลี่ยนเป็น "ให้ยาแล้ว"').toBeVisible({ timeout: 30_000 });
      note('e-MAR หลังให้ยา', squash(await panel.innerText()).slice(0, 300));
      await markEvidence(expected((await tag.isVisible().catch(() => false)) ? tag : any, 'ให้ยาแล้ว'));
      await snapEvidence(page, 'e-MAR — ให้ยาแล้ว');
    });
  });

  run('B', 'ผู้ป่วย B: TC-004 ยา Stat วิธีใช้ข้อความอิสระ → รอบให้ยาครั้งเดียวตามเวลาสร้างใบยา', ['@SBH-5254'], 'free', async (page, v, { rxTime, note }) => {
    await checkRounds(page, v, 'free', rxTime, 'TC-004 (SBH-5254)', note);
  });

  run('C', 'ผู้ป่วย C: TC-005 ยา OPD ไม่ใช่ Stat วันละ 4 ครั้ง → รอบให้ยาตามความถี่เดิม', ['@SBH-5255'], 'routine', async (page, v, { rxTime, note }) => {
    await checkRounds(page, v, 'routine', rxTime, 'TC-005 (SBH-5255)', note);
  });

  // ผู้ป่วย D (TC-006): Visit OPD → แพทย์ส่ง Admit Request (station-adm) → ศูนย์จัดการเตียงสร้าง AN (เตียง SBHAUTO · ผู้ใช้อนุญาต 21 ธ.ค.) → IPD ลงเตียง →
  //   Physician Order › Continue Order VINCRISTINE วันละ 4 ครั้ง → Sign → e-MAR ของ AN → ท้ายงาน จำหน่าย IPD (คืนเตียง) แล้วปิด Visit
  // ทำต่อ: SBH4653_D=<HN>,<VN>,<EN> · SBH4653_D_AN=<AN> · SBH4653_D_FROM=<admit|an|bed|order|pharmacy|dispense|check> · SBH4653_D_RX / _RXTIME = ใบยา IPD รอบก่อน · SBH4653_D_EXPLORE=1 = กรอกฟอร์มยา IPD แล้วหยุดก่อนเพิ่มออเดอร์
  test('ผู้ป่วย D: TC-006 ยา IPD วันละ 4 ครั้ง → รอบให้ยาตามความถี่เดิม', { tag: ['@SBH-4653', '@SBH-4653-D', '@SBH-5256'], annotation: PARENTS.map(linear) }, async ({ page }) => {
    test.skip(SYSTEM === 'dev-x', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(45 * 60_000);
    const note: Note = (type, description) => {
      test.info().annotations.push({ type, description });
      console.log(`    ${type}: ${description}`);
    };
    const { createOpdAdmitRequest, openCreateAn, submitCreateAn } = await import('../../../mock-data/station-adm');
    const { putToBed, ipdDischarge } = await import('../../../helpers/functions/ipd-admit');
    const auth = trackAuthorization(page);
    const open = new Map<string, string>();
    const STAGES_D = ['admit', 'an', 'bed', 'order', 'pharmacy', 'dispense', 'check'] as const;
    const from = (process.env.SBH4653_D_FROM as (typeof STAGES_D)[number]) || 'admit';
    const runD = (s: (typeof STAGES_D)[number]) => STAGES_D.indexOf(s) >= STAGES_D.indexOf(from);
    const WARD = 'หออายุรกรรม ชาย';
    let an = process.env.SBH4653_D_AN ?? '';
    let bedded = !runD('bed');
    let rxD = process.env.SBH4653_D_RX ?? '';
    let rxTimeD = process.env.SBH4653_D_RXTIME ?? '';
    try {
      await startClip(page, 'เตรียม');
      let [hn, vn, en] = (process.env.SBH4653_D ?? '').split(',');
      if (hn) note('ผู้ป่วย', `ผู้ป่วยเดิม HN ${hn} · ${vn} · EN ${en}`);
      else {
        await page.goto('/cortex/apps');
        ({ hn, vn, en } = await preparePatient(page, note, 'Stat4653D'));
      }
      const v = { hn, vn, en };
      open.set(vn, hn);
      console.log(`    ทำต่อกับรายเดิม: SBH4653_D=${hn},${vn},${en}`);
      const ev = v as unknown as Parameters<typeof putToBed>[1];
      if (runD('admit'))
        await checkStep(page, 'เตรียม แพทย์ส่ง Admit Request (หออายุรกรรม ชาย)', async () => {
          await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}&fromApp=opd&preset=opdV2`);
          await expect(main(page).getByText(`VN ${vn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
          await page.waitForTimeout(3_000);
          const r = await createOpdAdmitRequest(page, auth, en);
          note('Admit Request', `${r.id} ${r.status} · ${r.ward}`);
          expect(r.status).toBe('requested');
        });
      if (runD('an'))
        await checkStep(page, 'เตรียม ศูนย์จัดการเตียงสร้าง AN (เตียง SBHAUTO)', async () => {
          await openCreateAn(page, hn);
          const r = await submitCreateAn(page);
          an = r.an;
          note('AN', `${an} · เตียง ${r.bed}`);
          console.log(`    ทำต่อ: SBH4653_D_AN=${an}`);
        });
      if (runD('bed'))
        await checkStep(page, 'เตรียม IPD ลงเตียง SBHAUTO', async () => {
          note('ลงเตียง', await putToBed(page, ev, WARD, note));
          bedded = true;
        });

      await startClip(page, 'TC-006');
      if (runD('order'))
        await checkStep(page, 'TC-006 (SBH-5256) ขั้น 1 แพทย์สั่งยา VINCRISTINE (Continue Order) วันละ 4 ครั้ง แล้ว Sign', async () => {
          await page.goto(`/cortex/next/patients/${hn}?an=${an}&fromApp=ipd`);
          await expect(main(page).getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
          const menu = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /Physician Order$/ }).first();
          // Compact = "ค้นหา ยา, เวชภัณฑ์, …" · รูปแบบเดิม = "ค้นหายาหรือหัตถการ…" (SBH Dev 21 ธ.ค.)
          const search = main(page).getByRole('combobox', { name: /ค้นหา ยา, เวชภัณฑ์|ค้นหายาหรือหัตถการ/ }).filter({ visible: true }).first();
          // SBH Dev 21 ธ.ค.: แผงเปิดเป็น Compact (แท็บ One Day / Continue) → สลับ "รูปแบบเดิม" แล้วเลือกประเภท Continue Order (แบบ SBH-4623 openPO)
          await expect(async () => {
            if (!(await search.isVisible().catch(() => false))) await menu.click({ force: true });
            await page.mouse.move(700, 700);
            await expect(search).toBeVisible({ timeout: 8_000 });
          }, 'เปิด Physician Order').toPass({ timeout: 120_000 });
          const classic = main(page).getByText('รูปแบบเดิม', { exact: true }).filter({ visible: true }).last();
          if (await classic.isVisible().catch(() => false)) {
            await classic.click();
            await page.waitForTimeout(2_500);
          }
          const cont = main(page).getByText('Continue Order', { exact: true }).filter({ visible: true }).last();
          await cont.click({ timeout: 20_000 });
          await page.waitForTimeout(1_500);
          await expect(search).toBeVisible({ timeout: 30_000 });
          await search.click();
          await search.pressSequentially(STAT.code, { delay: 40 });
          const opt = options(page).filter({ hasText: `[${STAT.code}]` }).first();
          await expect(opt).toBeVisible({ timeout: 20_000 });
          await opt.click();
          await page.waitForTimeout(3_000);
          const m = main(page);
          // รายการแนะนำ Dosage ("1 vial iv bid" …) เปิดเองบังฟอร์ม → คลิกหัว Order Search ให้ปิด (Escape ล้างยาที่เลือก — SBH-4623)
          if (await page.getByText('ระบุวิธีใช้เอง', { exact: true }).filter({ visible: true }).count()) await m.getByText('Order Search', { exact: true }).filter({ visible: true }).first().click();
          await page.mouse.move(1300, 950);
          const dose = m.getByRole('spinbutton', { name: 'ขนาดยา' }).filter({ visible: true }).first();
          await dose.fill('1');
          const statBox = m.getByRole('checkbox', { name: 'STAT' }).first();
          if (await statBox.isChecked().catch(() => false)) await m.getByText('STAT', { exact: true }).filter({ visible: true }).first().click();
          await expect(statBox, 'ไม่ใช่ Stat — ช่อง STAT ต้องไม่ถูกติ๊ก').not.toBeChecked();
          await m.getByText('ครั้งต่อวัน', { exact: true }).filter({ visible: true }).first().click();
          const freq = m.getByText('ความถี่', { exact: true }).filter({ visible: true }).first().locator('xpath=following::input[@role="spinbutton"][1]');
          await freq.fill('4');
          await page.keyboard.press('Tab');
          await page.waitForTimeout(2_000);
          const thai = m.getByRole('textbox', { name: '* วิธีใช้ภาษาไทย' });
          let usage = squash(await thai.inputValue().catch(() => ''));
          if (!/วันละ\s*4\s*ครั้ง/.test(usage)) {
            note('วิธีใช้ภาษาไทย (ระบบสร้าง)', usage || '-');
            await thai.fill('ฉีดเข้าหลอดเลือดดำครั้งละ 1 ไวอัล วันละ 4 ครั้ง');
            usage = squash(await thai.inputValue());
          }
          const qty = m.getByRole('spinbutton', { name: '* จำนวนจ่าย' });
          await qty.fill('4');
          await page.keyboard.press('Tab');
          await page.waitForTimeout(800);
          fs.mkdirSync(OUT, { recursive: true });
          fs.writeFileSync(`${OUT}/ipd-form-filled.yml`, await m.ariaSnapshot().catch(() => ''));
          note('ฟอร์มยา IPD', `Continue Order · ขนาดยา ${await dose.inputValue()} vial · วันละ ${await freq.inputValue()} ครั้ง · วิธีใช้ "${usage}" · จำนวนจ่าย 4`);
          const add = m.getByRole('button', { name: /เพิ่มออเดอร์/ }).filter({ visible: true }).last();
          await freq.scrollIntoViewIfNeeded();
          await markEvidence(filled(m.getByText('Continue Order', { exact: true }).filter({ visible: true }).last(), 'Continue Order'), filled(freq, 'วันละ 4 ครั้ง'), { target: statBox.locator('xpath=ancestor::label[1]'), note: 'ไม่ติ๊ก STAT' });
          await snapEvidence(page, 'ก่อนกด — ความถี่วันละ 4 ครั้ง (IPD)');
          await clearEvidenceMarks(page);
          await add.scrollIntoViewIfNeeded();
          await markEvidence(filled(thai, usage.slice(0, 40)), filled(qty, '4 vial'), clicked(add));
          await snapEvidence(page, 'ก่อนกด — เพิ่มออเดอร์ (IPD)');
          await clearEvidenceMarks(page);
          if (process.env.SBH4653_D_EXPLORE === '1') throw new Error('EXPLORE: กรอกฟอร์มยา IPD แล้วหยุดก่อนเพิ่มออเดอร์');
          const save = m.getByRole('button', { name: /^(save )?บันทึก$/ }).filter({ visible: true }).first();
          await expect(async () => {
            await add.scrollIntoViewIfNeeded();
            await add.click();
            await expect(save).toBeEnabled({ timeout: 6_000 });
          }, 'เพิ่มออเดอร์แล้วปุ่มบันทึกต้องกดได้').toPass({ timeout: 45_000 });
          const saved = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /UpsertIpdOrder/.test(r.request().postData() ?? ''), { timeout: 60_000 });
          await markEvidence(clicked(save));
          await snapEvidence(page, 'ก่อนกด — บันทึก Continue Order');
          await clearEvidenceMarks(page);
          await save.click();
          const body = await (await saved).text();
          if (/"errors"/.test(body)) throw new Error(`บันทึก Continue Order ไม่สำเร็จ: ${body.slice(0, 200)}`);
          await page.waitForTimeout(3_000);
          const sign = m.getByRole('button', { name: /^Sign( Order)?$/ }).filter({ visible: true }).first();
          await expect(sign).toBeVisible({ timeout: 30_000 });
          const signed = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /SignIPDOrdersByIds/.test(r.request().postData() ?? ''), { timeout: 90_000 });
          await markEvidence(clicked(sign));
          await snapEvidence(page, 'ก่อนกด — Sign Continue Order');
          await clearEvidenceMarks(page);
          await sign.dispatchEvent('click');
          const sb = await (await signed).text();
          if (/"errors"/.test(sb)) throw new Error(`Sign ไม่สำเร็จ: ${sb.slice(0, 200)}`);
          note('Sign', `${nowHm()} ${sb.slice(0, 160)}`);
          await page.waitForTimeout(3_000);
          const row = m.getByText(STAT.name, { exact: false }).filter({ visible: true }).first();
          await markEvidence(expected(row, 'Continue Order วันละ 4 ครั้ง Sign แล้ว'));
        });
      await clearEvidenceMarks(page);
      if (runD('pharmacy'))
        await checkStep(page, 'TC-006 (SBH-5256) ขั้น 2 รับทราบคำสั่ง → ห้องยา IPD สร้างใบยา', async () => {
          await page.goto(`/cortex/next/patients/${hn}?an=${an}&fromApp=ipd`);
          await expect(main(page).getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
          // Order IPD ที่ Sign แล้ว = "รอพยาบาลรับ" → กด "รับทราบคำสั่ง" ก่อน Order จึงไปห้องยา (SBH-4573 · SBH Dev 21 ธ.ค.)
          const ack = main(page).getByRole('button', { name: 'รับทราบคำสั่ง' }).first();
          if (await ack.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false)) {
            const done = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /Acknowledge/i.test(r.request().postData() ?? ''), { timeout: 60_000 }).catch(() => undefined);
            await markEvidence(clicked(ack));
            await snapEvidence(page, 'ก่อนกด — รับทราบคำสั่ง');
            await clearEvidenceMarks(page);
            await ack.click();
            const ok = page.locator('.ant-modal:visible').getByRole('button', { name: /ยืนยัน|ตกลง|รับทราบ/ }).last();
            if (await ok.isVisible({ timeout: 5_000 }).catch(() => false)) await ok.click();
            const r = await done;
            note('รับทราบคำสั่ง', r ? `${r.status()} ${(await r.text()).slice(0, 120)}` : 'ไม่เห็นคำสั่ง Acknowledge');
            await page.waitForTimeout(4_000);
          } else note('รับทราบคำสั่ง', 'ไม่มีปุ่ม (รับแล้ว)');
          const row = await ipdPharmacyRow(page, hn, /Order รอยืนยัน/, note);
          await row.locator('td').nth(2).click();
          const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
          await expect(create).toBeVisible({ timeout: 90_000 });
          await page.waitForTimeout(4_000);
          fs.writeFileSync(`${OUT}/ipd-create.yml`, await main(page).ariaSnapshot().catch(() => ''));
          await markEvidence(expected(main(page).getByText(STAT.name, { exact: false }).filter({ visible: true }).first(), 'VINCRISTINE วันละ 4 ครั้ง'), clicked(create));
          await snapEvidence(page, 'ก่อนกด — สร้างใบยา IPD');
          await clearEvidenceMarks(page);
          const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/cortex-api\/(ipd\/)?prescriptions/.test(r.url()), { timeout: 90_000 });
          const before = nowHm();
          await create.click();
          const r = await res;
          const body = await r.text();
          expect(r.status(), `สร้างใบยา IPD: ${body.slice(0, 200)}`).toBeLessThan(300);
          rxD = body.match(/\d{6}-\d{5}/)?.[0] ?? 'created';
          rxTimeD = nowHm();
          note('ใบยา IPD', `${rxD} · สร้างระหว่าง ${before}–${rxTimeD}`);
          console.log(`    ทำต่อ: SBH4653_D_RX=${rxD} SBH4653_D_RXTIME=${rxTimeD}`);
          await page.waitForTimeout(3_000);
          const wait = await ipdPharmacyRow(page, hn, /ใบยารอจัด/, note);
          await markEvidence(expected(wait, `ใบยา ${rxD} อยู่แท็บใบยารอจัด`));
        });
      await clearEvidenceMarks(page);
      if (runD('dispense'))
        await checkStep(page, 'TC-006 (SBH-5256) ขั้น 2 ห้องยา IPD จัดยา → ยืนยันรอจ่าย → จ่ายยา', async () => {
          // แบบ dispenseRx (OPD) — ปุ่มบนหน้าใบยาของแต่ละแท็บ · ใบยาเปิดแล้วหมุนโหลดนาน (SBH Dev 21 ธ.ค. > 6 วิ) → รอปุ่ม 90 วิ
          const steps: [RegExp, RegExp][] = [
            [/ใบยารอจัด/, /^จัดยาแล้ว$/],
            [/ใบยาจัดแล้ว/, /^ยืนยันรอจ่าย$/],
            [/ใบ(ยา)?รอจ่าย/, /^จ่ายยา$/],
          ];
          for (const [tab, name] of steps) {
            const row = await ipdPharmacyRow(page, hn, tab, note);
            await row.locator('td').nth(2).click();
            const btn = page.getByRole('button', { name }).filter({ visible: true }).first();
            if (!(await btn.waitFor({ state: 'visible', timeout: 90_000 }).then(() => true, () => false))) {
              fs.writeFileSync(`${OUT}/ipd-rx-${tab.source.replace(/\W/g, '')}.yml`, await main(page).ariaSnapshot().catch(() => ''));
              await page.screenshot({ path: `${OUT}/ipd-rx-step.png` });
              throw new Error(`ไม่พบปุ่ม ${name.source} ในใบยาแท็บ ${tab.source}`);
            }
            await page.waitForTimeout(1_500);
            if (/จ่ายยา/.test(name.source)) await main(page).getByRole('checkbox', { name: 'เลือกยาทั้งหมด' }).check().catch(() => undefined);
            const done = page.waitForResponse((r) => r.request().method() === 'POST' && /prescriptions\/[^/]+\/(pack|verify|dispense)/.test(r.url()), { timeout: 60_000 });
            await markEvidence(clicked(btn));
            await snapEvidence(page, `ก่อนกด — ${name.source.replace(/[\^$]/g, '')} (IPD)`);
            await clearEvidenceMarks(page);
            await btn.click();
            const review = page.getByRole('dialog', { name: /ยืนยันการทบทวนก่อนจ่ายยา/ });
            if (await review.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) await review.getByRole('button', { name: /^ยืนยัน/ }).click();
            const r = await done;
            note(`ห้องยา IPD ${name.source.replace(/[\^$]/g, '')}`, `${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`);
            expect(r.status(), `${name.source} ใบยา ${rxD}: ${(await r.text()).slice(0, 200)}`).toBeLessThan(300);
            await page.waitForTimeout(2_000);
          }
          const doneRow = await ipdPharmacyRow(page, hn, /ใบยาจ่ายแล้ว/, note);
          await markEvidence(expected(doneRow, `ใบยา ${rxD} จ่ายยาแล้ว`));
        });
      await clearEvidenceMarks(page);
      if (runD('check')) await checkRoundsIpd(page, { hn, vn, en, an }, rxTimeD, 'TC-006 (SBH-5256)', note);
    } finally {
      if (!KEEP) {
        if (bedded)
          await checkStep(page, 'ท้ายงาน IPD จำหน่ายผู้ป่วย (คืนเตียง)', async () => {
            note('จำหน่าย IPD', await ipdDischarge(page, open.values().next().value ?? '', WARD));
          }).catch((e) => note('จำหน่าย IPD ไม่สำเร็จ', firstLine(e)));
        await closeAll(page, open, note);
      } else for (const [vn, hn] of open) note('Visit คงไว้ (KEEP)', `HN ${hn} ${vn} · AN ${an}`);
    }
  });
});
