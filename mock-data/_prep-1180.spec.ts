import fs from 'node:fs';
import path from 'node:path';
import { closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../helpers/functions/cashier';
import { trackAuthorization } from '../helpers/functions/er-report';
import { setMedicationActiveViaEdit } from '../helpers/functions/medication-master';
import { addDrugsToCart, availableStock, createWalkInVisit, dispenseRx, openEmrCpoe, planRefillRounds, signAllOrders, useExistingOrderLayout } from '../helpers/functions/opd-order-prep';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../helpers/functions/reception';
import { newTestPatient } from '../helpers/functions/test-data';
import { amountDue, createPrescriptionAt, searchPatientByHn } from './bizsim-opd';
import { expect, test } from './fixtures';
import { recordMockPatient, scheduleWalkInRequest, SYSTEM } from './uat-er';

// เตรียมข้อมูล SBH-1180 (ยา Inactive / คลัง 0) บน SBH Dev — ผู้ใช้ตอบ 16 ธ.ค. 2026:
//   ยา A = PARACETAMOL 500 MG MED0000619 (Active มีสต็อก) · B1 = med0000008 CLINDAVID-300 · B2 = med0000007 GPO-L-ONE (ตั้ง Inactive หลังเตรียม · เปิดคืนท้ายงาน)
//   C = med0000029 PATBLU — จ่ายให้ผู้ป่วยของเราจนหมด Lot (ไม่คืนสต็อก)
// ผู้ป่วย AUTO 2 ราย (ยาทุกตัวยังปกติตอนเตรียม):
//   P2 (Refill · ทำก่อน): สั่ง A / B1 / C ครั้งละ 7 + แผน Refill 3 รอบ (A 2·0·0 · B1 2·2·0 · C 0·0·2) → ใบยาครั้งนี้ → ชำระ → จ่ายยา · Visit เปิดไว้ (รอบเติมยาใช้ใน TC-002 / 007 / 008)
//   P1 (Remed): สั่ง A 2 / B1 2 / B2 2 / C = สต็อกที่เหลือทั้งหมด → ใบยา → ชำระ → จ่ายยา → ปิด Visit → Visit ที่ 2 (ใช้ใน TC-001 / 003–006 / 009)
// ทำทีละขั้น (tag) · ข้อมูลจดใน .cache/1180/state.json — รันซ้ำทำต่อจากเดิม
//   @PREP1180-P2  @PREP1180-P1  @PREP1180-P1V2  @PREP1180-OFF (ปิด B1 / B2)  @PREP1180-ON (เปิดคืน — ท้ายงาน / เมื่อพัง)
// รัน: npx playwright test -c playwright.sbh-dev.mock.config.ts _prep-1180 --headed --no-deps --project=chrome --grep "@PREP1180-P2( |$)"

export const DRUG = {
  A: { code: 'MED0000619', id: 46524, name: 'PARACETAMOL 500 MG TABLET' },
  B1: { code: 'med0000008', id: 663, name: 'CLINDAVID-300' },
  B2: { code: 'med0000007', id: 662, name: 'GPO-L-ONE' },
  C: { code: 'med0000029', id: 683, name: 'PATBLU' },
} as const;
type Who = { hn: string; vn: string; en: string; name?: string; ordered?: boolean; rx?: string; paid?: boolean; dispensed?: boolean; closed?: boolean; vn2?: string; en2?: string; cQty?: number };
type State = { p1?: Who; p2?: Who; off?: boolean };
const STATE = path.join(__dirname, '..', '.cache', '1180', 'state.json');
const load = (): State => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const save = (s: State) => {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 1));
};

async function newPatientWithVisit(page: import('@playwright/test').Page, label: string, note: string): Promise<Who> {
  const patient = newTestPatient('Mc1180');
  await gotoReception(page);
  await page.getByRole('main').waitFor();
  await fillNewPatientForm(page, patient);
  const hn = await saveNewPatient(page);
  const enabled = await expectPatientInfo(page);
  if (enabled) await openNewVisitPanel(page);
  const v = await createWalkInVisit(page);
  recordMockPatient(`SBH-1180 ${label}`, patient, { hn, ...v }, note);
  const r = await scheduleWalkInRequest(page, hn);
  console.log(`  ${label} HN ${hn} · ${v.vn} · ${v.en} · ลงตาราง ${r.doctor} ${r.slot}`);
  return { hn, ...v, name: `${patient.firstName} ${patient.familyName}` };
}

/** สร้างใบยาจาก Order รอยืนยัน (ทุกรายการ) → ชำระ → จ่ายยา */
async function rxPayDispense(page: import('@playwright/test').Page, s: State, w: Who, label: string) {
  if (!w.rx) {
    const r = await createPrescriptionAt(page, w.hn, DRUG.A.code);
    if (r.error) throw new Error(`${label} สร้างใบยาไม่สำเร็จ: ${r.error}`);
    w.rx = r.prescriptionId;
    save(s);
    console.log(`  ${label} ใบยา ${w.rx}`);
  }
  if (!w.paid) {
    await gotoCashierAccount(page, w.hn, w.vn);
    await page.waitForTimeout(5_000);
    console.log(`  ${label} ยอดต้องชำระ ${await amountDue(page)}`);
    const paid = await payAllInCash(page);
    console.log(`  ${label} ใบแจ้งหนี้ ${paid.invoiceId} · ใบเสร็จ ${paid.receiptId || '-'} · ${paid.amount}`);
    w.paid = true;
    save(s);
  }
  if (!w.dispensed) {
    await dispenseRx(page, w.hn, w.rx!);
    w.dispensed = true;
    save(s);
    console.log(`  ${label} จ่ายยาใบ ${w.rx} แล้ว`);
  }
}

test.describe('เตรียมข้อมูล SBH-1180 บน SBH Dev', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'เตรียมข้อมูลบน SBH Dev เท่านั้น');
    test.setTimeout(60 * 60_000);
    await useExistingOrderLayout(page);
  });

  test('P2 Refill: AUTO ใหม่ + สั่ง A / B1 / C + แผน Refill 3 รอบ → ใบยา → ชำระ → จ่ายยา', { tag: '@PREP1180-P2' }, async ({ page }) => {
    const s = load();
    if (!s.p2) {
      s.p2 = await newPatientWithVisit(page, 'P2 (Refill)', 'SBH-1180 P2 · Refill A / B1 / C 3 รอบ · Visit เปิดไว้');
      save(s);
    }
    const w = s.p2;
    if (!w.ordered) {
      await openEmrCpoe(page, w);
      await addDrugsToCart(page, [{ code: DRUG.A.code, qty: '7' }, { code: DRUG.B1.code, qty: '7' }, { code: DRUG.C.code, qty: '7' }]);
      const text = await planRefillRounds(page, '1', { [DRUG.A.name]: ['2', '0', '0'], [DRUG.B1.name]: ['2', '2', '0'], [DRUG.C.name]: ['0', '0', '2'] });
      console.log(`  แผน Refill: ${text.slice(0, 400)}`);
      const sign = await signAllOrders(page);
      if (sign.dialogs.length) console.log(`  หน้าต่างระหว่างส่งคำสั่ง: ${sign.dialogs.join(' || ')}`);
      w.ordered = true;
      save(s);
    }
    await rxPayDispense(page, s, w, 'P2');
  });

  test('P1 Remed: AUTO ใหม่ + สั่ง A / B1 / B2 / C(ที่เหลือทั้งหมด) → ใบยา → ชำระ → จ่ายยา → ปิด Visit', { tag: '@PREP1180-P1' }, async ({ page }) => {
    const s = load();
    expect(s.p2?.dispensed, 'ต้องเตรียม P2 ให้จ่ายยาเสร็จก่อน (ยา C จะถูกจ่ายหมดที่ P1)').toBe(true);
    const auth = trackAuthorization(page);
    if (!s.p1) {
      s.p1 = await newPatientWithVisit(page, 'P1 (Remed)', 'SBH-1180 P1 · Remed A / B1 / B2 / C · ปิด Visit 1 แล้วเปิด Visit 2');
      save(s);
    }
    const w = s.p1;
    if (!w.ordered) {
      await openEmrCpoe(page, w);
      const left = await availableStock(page, auth(), DRUG.C.code);
      expect(left, 'ยอดคงคลัง PATBLU ต้องอ่านได้และมากกว่า 0').toBeGreaterThan(0);
      w.cQty = left!;
      save(s);
      console.log(`  PATBLU คงเหลือ ${left} → สั่งทั้งหมดให้ P1`);
      await addDrugsToCart(page, [{ code: DRUG.A.code, qty: '2' }, { code: DRUG.B1.code, qty: '2' }, { code: DRUG.B2.code, qty: '2' }, { code: DRUG.C.code, qty: String(left) }]);
      const sign = await signAllOrders(page);
      if (sign.dialogs.length) console.log(`  หน้าต่างระหว่างส่งคำสั่ง: ${sign.dialogs.join(' || ')}`);
      w.ordered = true;
      save(s);
    }
    await rxPayDispense(page, s, w, 'P1');
    console.log(`  PATBLU คงเหลือหลังจ่าย ${await availableStock(page, auth(), DRUG.C.code)}`);
    if (!w.closed) {
      const c = await closeVisitAtCashier(page, w.hn, w.vn);
      console.log(`  ปิด Visit ${w.vn}: ${c.result}${c.outstanding ? ` คงเหลือ ${c.outstanding}` : ''}`);
      w.closed = true;
      save(s);
    }
  });

  test('P1 Visit ที่ 2 (สำหรับ Remed / สั่งยาปกติ)', { tag: '@PREP1180-P1V2' }, async ({ page }) => {
    const s = load();
    const w = s.p1!;
    expect(w.closed, 'Visit แรกของ P1 ต้องปิดแล้ว').toBe(true);
    if (w.vn2) return console.log(`  มี Visit 2 แล้ว ${w.vn2} / ${w.en2}`);
    await searchPatientByHn(page, w.hn);
    await openNewVisitPanel(page);
    const v = await createWalkInVisit(page);
    w.vn2 = v.vn;
    w.en2 = v.en;
    save(s);
    const r = await scheduleWalkInRequest(page, w.hn);
    console.log(`  P1 Visit 2 ${v.vn} / ${v.en} · ลงตาราง ${r.doctor} ${r.slot}`);
  });

  test('ปิดการใช้งานยา B1 / B2', { tag: '@PREP1180-OFF' }, async ({ page }) => {
    const s = load();
    for (const d of [DRUG.B1, DRUG.B2]) {
      const r = await setMedicationActiveViaEdit(page, d.id, false);
      console.log(`  ปิด ${d.code} ${d.name}: ${r.method} ${r.status}`);
      expect(r.status).toBe(200);
    }
    s.off = true;
    save(s);
  });

  test('เปิดการใช้งานยา B1 / B2 คืน', { tag: '@PREP1180-ON' }, async ({ page }) => {
    const s = load();
    for (const d of [DRUG.B1, DRUG.B2]) {
      const r = await setMedicationActiveViaEdit(page, d.id, true);
      console.log(`  เปิด ${d.code} ${d.name}: ${r.method} ${r.status}`);
      expect(r.status).toBe(200);
    }
    s.off = false;
    save(s);
  });
});
