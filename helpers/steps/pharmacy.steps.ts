import { expect, test, type Page } from '@playwright/test';
import type { DrugOrder } from '../functions/order';
import { DEFAULT_DRUGS } from '../functions/order';
import {
  DISPENSE_DIALOGS,
  PHARMACY_ROOM,
  backToPharmacyList,
  disableAutoLabelPrint,
  dispenseButton,
  dispenseDialog,
  gotoPharmacy,
  isInPharmacyTab,
  openPharmacyRow,
  rxHeaderCheckbox,
  rxStatusBar,
  toastNotices,
  waitForRx,
} from '../functions/pharmacy';
import { prep, saveRunCtx, sourceTitle, type PrescriptionRef, type RunCtx } from '../support/run-context';
import { newPatient } from './patient.steps';
import { orderDrugs } from './order.steps';
import { ensureOpdVisit, openOpdVisit, type OpdVisitParams } from './opd-visit.steps';

// Domain step: ห้องยา — (page, ctx, params, from?) → ctx

/** prescriptionId จาก URL ของหน้าใบยา */
function prescriptionIdOf(page: Page): string {
  const id = new URL(page.url()).searchParams.get('prescriptionId');
  if (!id) throw new Error(`ไม่เจอ prescriptionId ใน URL ${page.url()}`);
  return id;
}

async function pressAndWaitToast(page: Page, button: string) {
  const before = await toastNotices(page).count();
  await page.getByRole('button', { name: button, exact: true }).click();
  await expect(async () => expect(await toastNotices(page).count()).toBeGreaterThan(before), `กด "${button}" แล้วต้องมีข้อความตอบกลับ`).toPass({ timeout: 20_000 });
}

/**
 * Order ของผู้ป่วยใน ctx ที่ห้องยา → ใบรอจ่าย: Order รอยืนยัน → "สร้างใบยา" → ใบยารอจัด → "จัดยาแล้ว" → ใบยาจัดแล้ว → "ยืนยันรอจ่าย"
 * ใบยาใหม่ถูกเพิ่มท้าย ctx.prescriptions (ตัวล่าสุด = `ctx.prescriptions.at(-1)`)
 */
export async function prepareWaitingPrescription(
  page: Page,
  ctx: RunCtx,
  params: { room?: string; drugs?: DrugOrder[]; reserveFor?: string } = {},
  from?: string,
): Promise<RunCtx> {
  if (!ctx.patient || !ctx.visit) throw new Error('prepareWaitingPrescription: ctx ยังไม่มี Visit OPD');
  const { hn } = ctx.patient;
  const room = params.room ?? PHARMACY_ROOM;
  return test.step(from ? sourceTitle('ห้องยา: Order → ใบรอจ่าย', from) : prep(`ห้องยา (${room}): สร้างใบยา → จัดยา → ยืนยันรอจ่าย`), async () => {
    await gotoPharmacy(page, room);
    await openPharmacyRow(page, 'Order รอยืนยัน', hn);
    await disableAutoLabelPrint(page);
    await pressAndWaitToast(page, 'สร้างใบยา');

    await backToPharmacyList(page);
    await openPharmacyRow(page, 'ใบยารอจัด', hn);
    const id = prescriptionIdOf(page);
    await pressAndWaitToast(page, 'จัดยาแล้ว');

    await backToPharmacyList(page);
    await openPharmacyRow(page, 'ใบยาจัดแล้ว', hn, id);
    await pressAndWaitToast(page, 'ยืนยันรอจ่าย');

    const rx: PrescriptionRef = {
      id,
      hn,
      vn: ctx.visit!.vn,
      room,
      drugs: (params.drugs ?? DEFAULT_DRUGS).map((d) => d.code),
      status: 'ใบรอจ่าย',
      reservedBy: params.reserveFor,
    };
    ctx.prescriptions.push(rx);
    saveRunCtx(ctx);
    test.info().annotations.push({ type: 'ข้อมูลทดสอบ', description: `ใบยา ${id} (${rx.drugs.join(', ')}) HN ${hn} → ใบรอจ่าย` });
    return ctx;
  });
}

/**
 * ใบยาที่อยู่ "ใบยารอจ่าย" สำหรับ TC นี้ → คืนใบยาที่ได้
 * - ไม่ระบุ `reserveFor` = ใบกลางร่วมกับ TC อื่น (TC ที่ไม่กดจ่ายยา) บนผู้ป่วย / Visit กลางของรอบ
 * - ระบุ `reserveFor` = ใบของ TC นั้นคนเดียว (TC ที่กดจ่ายยาจริง) บน**ผู้ป่วย + Visit ใหม่ของ TC เอง**
 *   (ผู้ใช้เลือก 17 พ.ย. 2026: สั่งยาซ้ำใน Visit เดิมแล้วใบยารวมรายการเก่า + ติด popup Drug Duplication)
 * ใบที่จะใช้ต่อต้องอยู่ใน Visit ที่ยังไม่ปิด และเช็คกับแท็บ "ใบยารอจ่าย" จริงก่อน · ไม่อยู่แล้ว = ติดป้าย "ใช้ต่อไม่ได้" แล้วสร้างใหม่
 */
export async function ensureWaitingPrescription(
  page: Page,
  ctx: RunCtx,
  params: OpdVisitParams & { label: string; reserveFor?: string; room?: string; drugs?: DrugOrder[] },
): Promise<PrescriptionRef> {
  const room = params.room ?? PHARMACY_ROOM;
  const visitOpen = (vn: string) => ctx.visitsToClose.some((v) => v.vn === vn && !v.closed);
  const candidate = [...ctx.prescriptions].reverse().find(
    (rx) => rx.status === 'ใบรอจ่าย' && rx.room === room && rx.reservedBy === params.reserveFor && visitOpen(rx.vn),
  );
  if (candidate) {
    const stillWaiting = await test.step(prep(`เช็คว่าใบยา ${candidate.id} ยังอยู่แท็บ "ใบยารอจ่าย"`), async () => {
      await gotoPharmacy(page, room);
      return isInPharmacyTab(page, 'ใบยารอจ่าย', candidate.hn, candidate.id);
    });
    if (stillWaiting) return candidate;
    candidate.status = 'ใช้ต่อไม่ได้';
    saveRunCtx(ctx);
  }
  if (params.reserveFor) {
    // ผู้ป่วย / Visit ของ TC นี้แยกจากของกลาง — ใช้รายการใบยา / Visit ที่ต้องปิดร่วมกับ ctx หลัก
    const own: RunCtx = { prescriptions: ctx.prescriptions, visitsToClose: ctx.visitsToClose };
    await newPatient(page, own, params);
    await openOpdVisit(page, own, params);
    await orderDrugs(page, own, { drugs: params.drugs });
    await prepareWaitingPrescription(page, own, { room, drugs: params.drugs, reserveFor: params.reserveFor });
    saveRunCtx(ctx);
    return ctx.prescriptions.at(-1)!;
  }
  await ensureOpdVisit(page, ctx, params);
  await orderDrugs(page, ctx, { drugs: params.drugs });
  await prepareWaitingPrescription(page, ctx, { room, drugs: params.drugs });
  return ctx.prescriptions.at(-1)!;
}

/** ห้องยา → แท็บ "ใบรอจ่าย" → เปิดใบยา `rx` → รอแถวยาครบ (ทุกรายการเริ่มที่ไม่เลือก — สถานะติ๊กไม่ถูกเก็บ) */
export async function openWaitingPrescription(page: Page, rx: PrescriptionRef, from?: string) {
  await test.step(from ? sourceTitle(`เปิดใบรอจ่าย ${rx.id}`, from) : prep(`เปิดใบรอจ่าย ${rx.id}`), async () => {
    await gotoPharmacy(page, rx.room);
    await openPharmacyRow(page, 'ใบยารอจ่าย', rx.hn, rx.id);
    await waitForRx(page);
    expect(prescriptionIdOf(page), 'เปิดใบยาถูกใบ').toBe(rx.id);
  });
}

/**
 * จ่ายยาทั้งใบสำหรับ chain: เลือกครบด้วย checkbox ที่ header → "จ่ายยา" → ยืนยัน dialog ที่ขึ้น (ทบทวน / ก่อนชำระเงิน)
 * คืนข้อความแจ้งเตือนที่ขึ้นหลังยืนยัน · ใบยาเปลี่ยนเป็น "จ่ายยาแล้ว" ใน ctx
 */
export async function dispenseAll(page: Page, ctx: RunCtx, params: { rx: PrescriptionRef }, from?: string): Promise<RunCtx> {
  return test.step(sourceTitle(`จ่ายยาใบ ${params.rx.id}`, from), async () => {
    await openWaitingPrescription(page, params.rx);
    await rxHeaderCheckbox(page).click();
    await expect(dispenseButton(page)).toBeEnabled();
    await dispenseButton(page).click();
    for (const title of DISPENSE_DIALOGS) {
      const dialog = dispenseDialog(page, title);
      if (await dialog.waitFor({ timeout: 15_000 }).then(() => true, () => false)) await dialog.getByRole('button', { name: 'ยืนยัน' }).click();
    }
    await expect(toastNotices(page).first()).toBeVisible();
    await expect(rxStatusBar(page)).toBeVisible();
    params.rx.status = 'จ่ายยาแล้ว';
    saveRunCtx(ctx);
    return ctx;
  });
}
