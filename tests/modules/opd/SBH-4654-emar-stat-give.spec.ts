import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, checkStep, clearEvidenceMarks, clicked, expected, filled, firstLine, hideCompareTable, holdForClip, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { dispenseRx, openEmrCpoe, selectDrugExact, signAllOrders, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { amountDue, chargeItems, createInvoicesOnly, createPrescriptionAt, openEmar, payAllInCash, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { STAT_INJ, emarTaskMenu } from '../../../mock-data/station-act';
import { norm, openWalkIn, scheduleAndCheckIn } from '../../../mock-data/station-nur';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-4654 [Bug][ACT-001][e-MAR] กดยืนยันให้ยาไม่ได้ ขึ้น "ไม่สามารถเปลี่ยน task นี้ได้แล้ว ระบบโหลดสถานะล่าสุดให้แล้ว" (ตัวแก้ SBH-4700)
// EXE SBH-5241 → HPY SBH-5242 (TC-001 SBH-5244 · TC-002 SBH-5245 · TC-003 SBH-5246) · EDG SBH-5243 (TC-004 SBH-5248)
// 1 เทส = 1 flow (R9) · ผู้ป่วย UAT ใหม่ต่อเทส (Walk-in + ลงตาราง + เช็คอิน) → แพทย์สั่ง VINCRISTINE MED0000323 (ยาฉีด) STAT จำนวน 1 vial → ห้องยาสร้างใบยา → ชำระ → จัด / จ่ายยา
//   เทส A วิธีใช้แบบมีโครงสร้าง → e-MAR ให้ยา (TC-001) → ประวัติการให้ยา (TC-002) → โหลดหน้าใหม่ (TC-004)
//   เทส B วิธีใช้ "ข้อความอิสระ" (= แบบพิมพ์เองใน Comment ของ Dev) → e-MAR ให้ยา (TC-003)
// สำรวจ SBH Dev 21 ธ.ค. 2026 (HN 6950130): หน้า Order ตั้งต้น Compact → useExistingOrderLayout · รูปแบบวิธีใช้ยา = แบบมีโครงสร้าง / ข้อความอิสระ (#freeTextInstruction) + ช่อง STAT · คงเหลือ VINCRISTINE 10,046 vial
// คลิป 1 ไฟล์ต่อ TC (R61) · TC ไม่ผ่านไม่หยุดเทส (soft) · dump e-MAR ลง .cache/4654/
// ทำต่อรายเดิม: SBH4654_A / SBH4654_B = <HN>,<VN>,<EN> · SBH4654_FROM=give (ข้ามสั่งยา / ห้องยา) · verify (ข้ามถึงหลังให้ยา — TC-002 / 004 อ่านอย่างเดียว)
// รัน SBH Dev: npm run test:sbh-dev -- --headed --grep @SBH-4654 --output=<scratchpad>

const TC = { 1: 'TC-001 (SBH-5244)', 2: 'TC-002 (SBH-5245)', 3: 'TC-003 (SBH-5246)', 4: 'TC-004 (SBH-5248)' };
const ISSUES = ['SBH-4654', 'SBH-5241', 'SBH-5242', 'SBH-5243', 'SBH-5244', 'SBH-5245', 'SBH-5246', 'SBH-5248'];
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const main = (page: Page) => page.getByRole('main');
const OUT = '.cache/4654';
const BLOCKED = /ไม่สามารถเปลี่ยน task นี้ได้แล้ว/;
const GIVEN = /ให้ยาแล้ว/;
const FREE_TEXT = 'ฉีดเข้าหลอดเลือดดำ 1 vial ทันที (ทดสอบ SBH-4654 แบบพิมพ์เอง)';

const now = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function dump(name: string, text: string) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/${name}`, text);
}

interface Visit { hn: string; vn: string; en: string }

/** ผู้ป่วย UAT ใหม่ + Walk-in + ลงตาราง + เช็คอิน (หรือรายเดิมจาก env) */
async function prepareVisit(page: Page, key: 'A' | 'B', note: (t: string, d: string) => void, authorization: () => string, print: PrintCapture): Promise<Visit> {
  const env = process.env[`SBH4654_${key}`];
  if (env) {
    const [hn, vn, en] = env.split(',');
    note(`ผู้ป่วย ${key} (รายเดิม)`, `HN ${hn} · ${vn} · ${en}`);
    // ล้มหลังเปิด Visit (หน้าเลือกหน่วยบริการโหลดช้า — ผู้ป่วย B 21 ธ.ค.) → ลงตาราง + เช็คอินต่อ: SBH4654_SCHEDULE=1
    if (process.env.SBH4654_SCHEDULE)
      await checkStep(page, `Pre-condition ผู้ป่วย ${key}: ลงตารางแพทย์ + เช็คอิน (ทำต่อรายเดิม)`, async () => {
        note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, { hn, vn, en } as Parameters<typeof scheduleAndCheckIn>[1]));
      });
    return { hn, vn, en };
  }
  let v: Visit | undefined;
  await checkStep(page, `Pre-condition ผู้ป่วย ${key}: ผู้ป่วย UAT ใหม่ + Visit OPD (Walk-in) + ลงตารางแพทย์ + เช็คอิน`, async () => {
    const w = await openWalkIn(page, authorization(), print, `SBH4654${key}`);
    v = { hn: w.hn, vn: w.vn, en: w.en };
    note(`ผู้ป่วย ${key}`, `${w.patient.firstName} ${w.patient.familyName} · HN ${w.hn} · ${w.vn} · ${w.en}`);
    console.log(`    ทำต่อรายเดิม: SBH4654_${key}=${w.hn},${w.vn},${w.en}`);
    note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, w));
  });
  return v!;
}

/** แพทย์สั่ง VINCRISTINE แบบ STAT 1 vial (วิธีใช้แบบมีโครงสร้างตามที่ระบบเสนอ / ข้อความอิสระ) แล้วส่งคำสั่ง */
async function orderStat(page: Page, v: Visit, mode: 'structured' | 'free', note: (t: string, d: string) => void) {
  await checkStep(page, `Pre-condition แพทย์สั่ง ${STAT_INJ.name} แบบ STAT 1 vial (${mode === 'free' ? 'วิธีใช้ข้อความอิสระ' : 'วิธีใช้แบบมีโครงสร้าง'}) แล้วส่งคำสั่ง`, async () => {
    await openEmrCpoe(page, v);
    await selectDrugExact(page, STAT_INJ.code);
    await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(1_500);
    const statLabel = main(page).locator('label').filter({ hasText: /^\s*STAT\s*$/ }).filter({ visible: true }).first();
    let usageBox: Locator;
    if (mode === 'free') {
      await main(page).getByText('ข้อความอิสระ', { exact: true }).click();
      usageBox = main(page).locator('#freeTextInstruction');
      await expect(usageBox).toBeVisible({ timeout: 10_000 });
      await usageBox.fill(FREE_TEXT);
    } else usageBox = main(page).getByRole('textbox', { name: /^\* วิธีใช้/ });
    if (!(await statLabel.locator('input[type=checkbox]').isChecked())) await statLabel.click();
    await expect(statLabel.locator('input[type=checkbox]'), 'ช่อง STAT ต้องถูกติ๊ก').toBeChecked({ timeout: 10_000 });
    await page.waitForTimeout(1_000);
    const usage = await usageBox.inputValue();
    expect(usage, 'วิธีใช้ต้องไม่ว่าง').not.toBe('');
    const checked = main(page).getByRole('button', { name: 'ตรวจสอบแล้ว' });
    if (await checked.isVisible().catch(() => false)) await checked.click();
    await main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ }).fill(STAT_INJ.qty);
    await page.waitForTimeout(600);
    await markEvidence(filled(statLabel, 'STAT'), filled(usageBox, mode === 'free' ? 'ข้อความอิสระ' : 'แบบมีโครงสร้าง'), filled(main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ }), '1 vial'));
    await snapEvidence(page, `ก่อนกด — เพิ่มลงตะกร้า (${mode === 'free' ? 'ข้อความอิสระ' : 'มีโครงสร้าง'})`);
    const rows = main(page).getByRole('row').filter({ hasText: `[${STAT_INJ.code}]` });
    const before = await rows.count();
    await main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
    await expect.poll(() => rows.count(), { timeout: 30_000, message: 'เพิ่มยาลงตะกร้าแล้วต้องมีแถวใหม่' }).toBeGreaterThan(before);
    note('วิธีใช้', `${mode === 'free' ? 'ข้อความอิสระ' : 'แบบมีโครงสร้าง'}: "${usage.slice(0, 120)}"`);
    const s = await signAllOrders(page, 'ทดสอบ SBH-4654');
    if (s.dialogs.length) note('หน้าต่างระหว่างส่งคำสั่ง', s.dialogs.join(' ‖ ').slice(0, 300));
    note('แถวตะกร้า', norm(await rows.last().innerText()).slice(0, 200));
    await markEvidence(expected(rows.last(), 'ส่งคำสั่งแล้ว'));
  });
}

/** ห้องยาสร้างใบยา → ชำระเงิน / ใบแจ้งหนี้ → จัดยา → ยืนยันรอจ่าย → จ่ายยา */
async function pharmacyDispense(page: Page, v: Visit, note: (t: string, d: string) => void): Promise<string> {
  let rx = '';
  await checkStep(page, 'Pre-condition ห้องยาสร้างใบยา + ชำระเงิน + จ่ายยา', async () => {
    const r = await createPrescriptionAt(page, v.hn, STAT_INJ.code);
    expect(r.prescriptionId, `สร้างใบยาไม่สำเร็จ: ${r.error}`).toBeTruthy();
    rx = r.prescriptionId!;
    const created = now();
    note('ใบยา', `${rx} (สร้างเวลา ~${created})`);
    note('รายการค่าใช้จ่าย', (await chargeItems(page, v.hn, v.vn)).join(' | ').slice(0, 200));
    if ((await amountDue(page)) > 0) {
      const paid = await payAllInCash(page);
      note('ชำระเงิน', `${paid.amount.toFixed(2)} (${paid.receiptId})`);
    } else note('ชำระเงิน', `ยอดต้องชำระ 0.00 → ใบแจ้งหนี้ ${await createInvoicesOnly(page)}`);
    await dispenseRx(page, v.hn, rx);
    note('จ่ายยา', `ใบยา ${rx} จ่ายยาแล้ว`);
  });
  return rx;
}

/** EMR ของ Visit → e-MAR (คืนแถว task ของยา) */
async function gotoEmar(page: Page, v: Visit) {
  await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2`);
  await expect(main(page).getByText(`VN ${v.vn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  const emar = await openEmar(page);
  await page.waitForTimeout(1_500);
  return emar;
}

/** แถว / บล็อก task ของรอบให้ยาใน e-MAR (ปุ่ม "เมนู task เวลา HH:MM") */
const taskBlock = (menu: Locator) => menu.locator('xpath=ancestor::*[contains(@class,"ant-flex")][1]');
/** แถวยาใน e-MAR (ชื่อยา) */
const drugCell = (page: Page) => main(page).getByText(STAT_INJ.name.split(' ')[0]).filter({ visible: true }).first();

/**
 * e-MAR → เมนู task → ให้ยา → กรอกหมายเหตุ (เวลาที่ให้ยาจริง / จำนวน ระบบเติมให้) → ยืนยันให้ยา
 * คืนผล: หน้าต่างปิดไหม · ข้อความแจ้งในหน้าต่าง · ค่าที่กรอก · คำขอที่ส่ง
 */
async function giveDrug(page: Page, tc: string, remark: string) {
  const menu = emarTaskMenu(page);
  await expect(menu, 'e-MAR ต้องมี task ของยา Stat').toBeVisible({ timeout: 30_000 });
  const time = ((await menu.getAttribute('aria-label')) ?? '').replace('เมนู task เวลา ', '');
  const at = now();
  await markEvidence(expected(taskBlock(menu), `รอบให้ยา ${time}`), clicked(menu));
  await snapEvidence(page, `${tc} ก่อนกด — เมนู task รอบ ${time}`);
  await menu.click();
  const give = page.locator('.ant-dropdown:visible .ant-dropdown-menu-item').filter({ hasText: /^ให้ยา$/ });
  await expect(give).toBeVisible({ timeout: 10_000 });
  await markEvidence(clicked(give));
  await snapEvidence(page, `${tc} ก่อนกด — ให้ยา`);
  await give.click();
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'บันทึกการให้ยาจริง' }).last();
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1_500);
  const confirm = dialog.getByRole('button', { name: /ยืนยันให้ยา/ });
  // SBH Dev 21 ธ.ค. (ผู้ป่วย B · วิธีใช้ข้อความอิสระ): "ไม่สามารถให้ยาได้: ไม่มีข้อมูลขนาดยาที่รองรับ กรุณาตรวจสอบคำสั่งยา" · ทุกช่อง + ปุ่มยืนยันให้ยา disabled
  const stop = dialog.locator('.ant-alert-error').filter({ visible: true }).first();
  if ((await stop.isVisible().catch(() => false)) && (await confirm.isDisabled().catch(() => false))) {
    const banner = norm(await stop.innerText());
    dump(`${tc.slice(0, 6)}-dialog.txt`, norm(await dialog.innerText()));
    return { time, at: now(), administeredAt: '', qty: '', unit: '', closed: false, banner, blocked: true, blockedNotice: stop, dialog, sent: [] as string[], disabled: true, confirm };
  }
  const note = dialog.locator('#note');
  // SBH Dev 21 ธ.ค.: "จำนวนที่ให้จริง" ว่างตั้งต้น (บังคับ) · หน่วยจ่ายล็อกตามคำสั่งยา → กรอก 1 ตามการ์ด (จำนวน 1 vial)
  const qtyBox = dialog.locator('#administeredQuantity');
  if (!(await qtyBox.inputValue().catch(() => ''))) await qtyBox.fill(STAT_INJ.qty);
  await note.fill(remark);
  await page.waitForTimeout(500);
  const administeredAt = await dialog.locator('#administeredAt').inputValue().catch(() => '');
  const qty = await qtyBox.inputValue().catch(() => '');
  const unit = norm(await dialog.locator('.ant-select').filter({ visible: true }).last().innerText().catch(() => ''));
  dump(`${tc.slice(0, 6)}-dialog.txt`, norm(await dialog.innerText()));
  await markEvidence(filled(dialog.locator('#administeredAt'), administeredAt), filled(qtyBox, `${qty} ${unit}`), filled(note), clicked(confirm));
  await snapEvidence(page, `${tc} ก่อนกด — ยืนยันให้ยา`);
  const sent: string[] = [];
  const watch = async (r: import('@playwright/test').Response) => {
    const req = r.request();
    if (req.method() === 'GET' || !['fetch', 'xhr'].includes(req.resourceType())) return;
    const body = req.postData() ?? '';
    if (/getMyOrderToApproveGroup|GetMedicationStock|notification/i.test(body)) return;
    const op = body.match(/"operationName":"(\w+)"/)?.[1] ?? '';
    sent.push(`${req.method()} ${new URL(r.url()).pathname.split('/').slice(-3).join('/')}${op ? ` ${op}` : ''} → ${r.status()}`);
  };
  page.on('response', watch);
  let closed = false;
  let banner = '';
  try {
    await confirm.click();
    closed = await expect(dialog).toBeHidden({ timeout: 20_000 }).then(() => true, () => false);
    if (!closed) banner = norm(await dialog.locator('.ant-alert, .ant-form-item-explain-error').filter({ visible: true }).first().innerText().catch(() => ''));
    await page.waitForTimeout(2_500);
  } finally {
    page.off('response', watch);
  }
  const blockedNotice = page.getByText(BLOCKED).filter({ visible: true }).first();
  const blocked = (await blockedNotice.isVisible().catch(() => false)) || BLOCKED.test(banner);
  return { time, at, administeredAt, qty, unit, closed, banner, blocked, blockedNotice, dialog, sent, disabled: false, confirm };
}

/** สถานะ task ของยาใน e-MAR (ป้าย / ข้อความในบล็อก) */
async function taskStatus(page: Page) {
  const panel = (await openEmarPanel(page)).panel;
  const tag = panel.locator('.ant-tag').filter({ hasText: GIVEN }).filter({ visible: true }).first();
  const anyGiven = panel.getByText(GIVEN).filter({ visible: true }).first();
  const target = (await tag.isVisible().catch(() => false)) ? tag : anyGiven;
  return { panel, target, given: await target.isVisible().catch(() => false), text: norm(await panel.innerText()) };
}

/** แผง e-MAR ที่เปิดอยู่ (ไม่คลิกเมนูซ้ำ) */
async function openEmarPanel(page: Page) {
  const header = main(page).getByText('รายการยา / รอบยา').first();
  const panel = header.locator('xpath=ancestor::*[contains(@class,"ant-spin-nested-loading")][1]');
  await expect(panel.locator('.ant-spin-spinning')).toHaveCount(0, { timeout: 60_000 });
  return { panel };
}

test.describe('SBH-4654 e-MAR ยืนยันให้ยา Stat', () => {
  const run = (key: 'A' | 'B', title: string, body: (page: Page, v: Visit, soft: (t: string, b: () => Promise<void>) => Promise<boolean>, note: (t: string, d: string) => void) => Promise<void>) =>
    test(title, { tag: ['@SBH-4654', `@SBH-4654-${key}`, ...ISSUES.slice(1).map((i) => `@${i}`)], annotation: ISSUES.map(linear) }, async ({ page }) => {
      test.skip(SYSTEM !== 'sbh-dev', 'ชุดนี้รันบน SBH Dev (ผู้ใช้สั่ง 21 ธ.ค. 2026)');
      test.setTimeout(45 * 60_000);
      const failures: string[] = [];
      const note = (type: string, description: string) => {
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
      const authorization = trackAuthorization(page);
      const print: PrintCapture = await capturePrintJobs(page);
      await page.goto('/cortex/apps');
      await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
      const v = await prepareVisit(page, key, note, authorization, print);
      const from = process.env.SBH4654_FROM ?? '';
      if (!from) {
        await orderStat(page, v, key === 'A' ? 'structured' : 'free', note);
        await pharmacyDispense(page, v, note);
      }
      await body(page, v, soft, note);
      expect(failures, `TC ที่ไม่ผ่าน:\n${failures.join('\n')}`).toEqual([]);
    });

  run('A', 'ผู้ป่วย A: ยา Stat วิธีใช้แบบมีโครงสร้าง → ห้องยาจ่าย → e-MAR ยืนยันให้ยา → ประวัติการให้ยา → โหลดหน้าใหม่ (Super_User)', async (page, v, soft, note) => {
    const from = process.env.SBH4654_FROM ?? '';
    // ---------- TC-001 ----------
    let give: Awaited<ReturnType<typeof giveDrug>> | undefined;
    if (from !== 'verify') {
      await gotoEmar(page, v);
      await startClip(page, 'TC-001');
      await restartVideo(page);
      await soft(`${TC[1]} บันทึกการให้ยา Stat ใน e-MAR สำเร็จเมื่อกดยืนยันให้ยา`, async () => {
        dump('A-emar-before.txt', norm(await (await openEmarPanel(page)).panel.innerText()));
        give = await giveDrug(page, 'TC-001', 'ทดสอบ SBH-4654 TC-001 ฉีดยา Stat แล้ว');
        note('รอบให้ยาใน e-MAR', `${give.time} · กดให้ยาเวลา ${give.at} (ห่าง ${Math.abs(minutes(give.time) - minutes(give.at))} นาที)`);
        note('ผลกดยืนยันให้ยา', `${give.closed ? 'หน้าต่างปิด' : `หน้าต่างค้าง "${give.banner}"`} · คำขอ: ${give.sent.join(' | ') || 'ไม่มี'}`);
        if (give.blocked || !give.closed) {
          if (give.disabled) {
          await markEvidence(alerted(give.blockedNotice, 'ให้ยาได้ · จริง: ไม่สามารถให้ยาได้'), expected(give.confirm, 'กดยืนยันให้ยาได้ · จริง: กดไม่ได้'));
          throw new Error(`หน้าต่างให้ยาบันทึกไม่ได้ (ปุ่มยืนยันให้ยากดไม่ได้): ${give.banner}`);
        }
        await markEvidence(alerted(give.closed ? give.blockedNotice : give.dialog.locator('.ant-alert, .ant-form-item-explain-error').filter({ visible: true }).first(), `ต้องไม่ขึ้นข้อความนี้ · จริง: ${give.banner || 'ไม่สามารถเปลี่ยน task นี้ได้แล้ว'}`));
          throw new Error(`ยืนยันให้ยาไม่สำเร็จ: ${give.banner || 'ขึ้น ไม่สามารถเปลี่ยน task นี้ได้แล้ว'}`);
        }
        const st = await taskStatus(page);
        dump('A-emar-after.txt', st.text);
        dump('A-emar-after.html', await st.panel.evaluate((e) => e.outerHTML));
        expect(st.given, 'task ต้องเปลี่ยนเป็น "ให้ยาแล้ว"').toBe(true);
        await markEvidence(expected(st.target, 'task = ให้ยาแล้ว · ไม่มีข้อความ ไม่สามารถเปลี่ยน task'));
        // ตรวจหลักฐาน 21 ธ.ค.: กรอบผลลัพธ์อยู่ในคลิปแค่ ~0.5 วิ → ค้างจอให้คลิปเห็น
        await holdForClip(page, 2_500);
      });
    } else note('TC-001', 'ข้าม (SBH4654_FROM=verify)');

    // ---------- TC-002 ----------
    await clearEvidenceMarks(page);
    await startClip(page, 'TC-002');
    await soft(`${TC[2]} ตรวจสอบประวัติการให้ยาแสดงใน Visit หลังยืนยันให้ยา Stat`, async () => {
      if (from === 'verify') await gotoEmar(page, v);
      const { panel } = await openEmarPanel(page);
      await restartVideo(page); // ตรวจหลักฐาน 21 ธ.ค.: คลิป TC-002 จอโหลด 15 วิแรก
      // ประวัติการให้ยา: คลิกที่ task / เวลาที่ให้ยาแล้ว → popover (รูปแบบจริงยืนยันจาก dump รอบแรก)
      // SBH Dev 21 ธ.ค.: ช่อง task ในเส้นเวลา ([data-testid=e-mar-timeline-dose-task-<id>] · ป้ายเขียว ให้ยาแล้ว) → วางเมาส์ = popover ประวัติการให้ยา
      const event = panel.locator('[data-testid^="e-mar-timeline-dose-task"]').filter({ hasText: GIVEN }).first();
      await event.scrollIntoViewIfNeeded();
      const pop = page.locator('.ant-popover:visible').last();
      await expect(async () => {
        await page.mouse.move(10, 600);
        await event.hover();
        await expect(pop).toBeVisible({ timeout: 4_000 });
      }).toPass({ timeout: 30_000 }).catch(() => undefined);
      const shown = await pop.isVisible().catch(() => false);
      const text = shown ? norm(await pop.innerText()) : norm(await panel.innerText());
      dump('A-history.txt', text);
      if (shown) dump('A-history.html', await pop.evaluate((e) => e.outerHTML));
      note('ประวัติการให้ยา', text.slice(0, 300));
      const remark = 'ทดสอบ SBH-4654 TC-001 ฉีดยา Stat แล้ว';
      // SBH Dev 21 ธ.ค.: popover = "เวลาตามแผน · เวลาที่ให้จริง: DD/MM/พ.ศ., HH:mm · ผู้ให้ยา · ได้รับจริง: 1 mL · เวลาบันทึก · ผู้บันทึก · หมายเหตุ" (หน่วยในหน้าต่างให้ยาล็อกเป็น mL)
      const real = (text.match(/เวลาที่ให้จริง:\s*([\d/]+,\s*\d{2}:\d{2})/) ?? [])[1] ?? '';
      const givenAt = give?.administeredAt || process.env.SBH4654_GIVEN_AT || '';
      const got = (text.match(/ได้รับจริง:\s*([\d.]+)\s*(\S+)/) ?? []) as string[];
      const rows: CompareRow[] = [
        { label: 'ยา', values: [STAT_INJ.name, text.includes(STAT_INJ.name) ? STAT_INJ.name : 'ไม่พบ'], same: text.includes(STAT_INJ.name) },
        { label: 'เวลาที่ให้ยาจริง', values: [givenAt ? `${givenAt} (ที่กรอกใน TC-001)` : '(ที่กรอกใน TC-001)', real || 'ไม่พบ'], same: !!real && (!givenAt || real.replace(/\s/g, '') === givenAt.replace(/\s/g, '')) },
        { label: 'จำนวน', values: ['1', got[1] ?? 'ไม่พบ'], same: Number(got[1]) === 1 },
        { label: 'หน่วย', values: ['vial (คำสั่งยา)', got[2] ?? 'ไม่พบ'], same: /vial/i.test(got[2] ?? '') },
        { label: 'หมายเหตุ', values: [remark, text.includes(remark) ? remark : 'ไม่พบ'], same: text.includes(remark) },
      ];
      await showCompareTable(page, 'TC-002 ประวัติการให้ยา', ['Expected', 'ที่แสดง'], rows, { side: 'left', top: '150px', width: '700px' });
      if (shown) await markEvidence(expected(pop, 'ประวัติการให้ยา'));
      await snapEvidence(page, 'TC-002 ประวัติการให้ยา');
      await hideCompareTable(page);
      expect(rows.filter((r) => !r.same).map((r) => r.label), 'ประวัติการให้ยาต้องแสดงครบ').toEqual([]);
    });
    await page.keyboard.press('Escape').catch(() => undefined);

    // ---------- TC-004 ----------
    await clearEvidenceMarks(page);
    await startClip(page, 'TC-004');
    await soft(`${TC[4]} ตรวจสอบสถานะให้ยาแล้วยังคงอยู่หลังโหลดหน้า e-MAR ใหม่`, async () => {
      await page.reload();
      await expect(main(page).getByText(`VN ${v.vn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
      await page.waitForTimeout(3_000);
      await openEmar(page);
      await page.waitForTimeout(2_000);
      await restartVideo(page); // ตรวจหลักฐาน 21 ธ.ค.: คลิป TC-004 จอโหลด 12 วิแรก
      const st = await taskStatus(page);
      dump('A-emar-reload.txt', st.text);
      const count = (st.text.match(GIVEN) ?? []).length;
      const pending = /รอให้ยา/.test(st.text);
      note('e-MAR หลังโหลดใหม่', `ป้าย "ให้ยาแล้ว" ${count} จุด · ${pending ? 'มี รอให้ยา' : 'ไม่มี รอให้ยา'} · ${st.text.slice(0, 200)}`);
      expect(st.given, 'หลังโหลดใหม่ task ต้องยังเป็น "ให้ยาแล้ว"').toBe(true);
      await markEvidence(expected(st.target, 'ยังเป็น ให้ยาแล้ว'), expected(drugCell(page)));
    });
  });

  run('B', 'ผู้ป่วย B: ยา Stat วิธีใช้ข้อความอิสระ → ห้องยาจ่าย → e-MAR ยืนยันให้ยา (Super_User)', async (page, v, soft, note) => {
    await gotoEmar(page, v);
    await startClip(page, 'TC-003');
    await restartVideo(page);
    await soft(`${TC[3]} บันทึกการให้ยา Stat ที่พิมพ์วิธีใช้เองใน e-MAR สำเร็จ`, async () => {
      dump('B-emar-before.txt', norm(await (await openEmarPanel(page)).panel.innerText()));
      const give = await giveDrug(page, 'TC-003', 'ทดสอบ SBH-4654 TC-003 ฉีดยา Stat แล้ว');
      note('รอบให้ยาใน e-MAR', `${give.time} · กดให้ยาเวลา ${give.at}`);
      note('ผลกดยืนยันให้ยา', `${give.closed ? 'หน้าต่างปิด' : `หน้าต่างค้าง "${give.banner}"`} · คำขอ: ${give.sent.join(' | ') || 'ไม่มี'}`);
      if (give.blocked || !give.closed) {
        if (give.disabled) {
          await markEvidence(alerted(give.blockedNotice, 'ให้ยาได้ · จริง: ไม่สามารถให้ยาได้'), expected(give.confirm, 'กดยืนยันให้ยาได้ · จริง: กดไม่ได้'));
          throw new Error(`หน้าต่างให้ยาบันทึกไม่ได้ (ปุ่มยืนยันให้ยากดไม่ได้): ${give.banner}`);
        }
        await markEvidence(alerted(give.closed ? give.blockedNotice : give.dialog.locator('.ant-alert, .ant-form-item-explain-error').filter({ visible: true }).first(), `ต้องไม่ขึ้นข้อความนี้ · จริง: ${give.banner || 'ไม่สามารถเปลี่ยน task นี้ได้แล้ว'}`));
        throw new Error(`ยืนยันให้ยาไม่สำเร็จ: ${give.banner || 'ขึ้น ไม่สามารถเปลี่ยน task นี้ได้แล้ว'}`);
      }
      const st = await taskStatus(page);
      dump('B-emar-after.txt', st.text);
      expect(st.given, 'task ต้องเปลี่ยนเป็น "ให้ยาแล้ว"').toBe(true);
      await markEvidence(expected(st.target, 'task = ให้ยาแล้ว'));
    });
  });
});
