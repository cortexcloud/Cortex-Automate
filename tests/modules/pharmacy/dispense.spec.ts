import type { Page } from '@playwright/test';
import {
  DISPENSE_DIALOGS,
  RX_DISPENSED,
  RX_WAITING,
  backToPharmacyList,
  dispenseButton,
  dispenseDialog,
  isInPharmacyTab,
  pharmacyRows,
  rxDrugRows,
  rxHeaderCheckbox,
  rxHeaderInput,
  rxRowToggle,
  rxSelection,
  rxStatusBar,
  toastNotices,
} from '../../../helpers/functions/pharmacy';
import { ensureWaitingPrescription, openWaitingPrescription } from '../../../helpers/steps/pharmacy.steps';
import { alerted, clicked, expected, markEvidence, snapEvidence, verdict } from '../../../helpers/support/evidence';
import { expect, test } from '../../../helpers/support/fixtures';
import type { DrugOrder } from '../../../helpers/functions/order';
import type { PrescriptionRef, RunCtx } from '../../../helpers/support/run-context';
import { saveRunCtx } from '../../../helpers/support/run-context';
import { fromTc, tc, tcStep } from '../../../helpers/support/tc';

// Feature: ห้องยา — หน้าใบรอจ่าย เลือกรายการยา (ปุ่มหน้ายา / checkbox ที่ header) + ปุ่ม "จ่ายยา"
// 1 test = 1 TC · ข้อมูลใช้ต่อกันในรอบรัน (helpers/support/run-context.ts) · รันเดี่ยวได้ทุก TC
//
// SBH-1308 [Pharmacy] Checkbox เลือกรายการยาในหน้าใบยารอจ่าย — EXE SBH-2871 · SC SBH-2872 (HPY) / SBH-2873 (UHP) · TC SBH-2874–2884
//   ที่มา TC: test-cases/SBH-1308-pharmacy-dispense-checkbox.md (รันมือ 22 ต.ค. 2026: Passed 8 · Failed 3)
//   TC-005 / 006 / 008 Failed — หลัง "จ่ายยาสำเร็จ" ขึ้น "เกิดข้อผิดพลาดในระบบ" (Bug SBH-2885) → assert ตาม Expected จะ fail จนกว่า dev แก้
//   TC ที่ไม่กดจ่ายยาใช้ใบยากลางใบเดียวกัน · TC ที่กดจ่ายยาจริงใช้ผู้ป่วย + Visit + ใบยาของตัวเอง (ผู้ใช้เลือก 17 พ.ย. 2026)
//   Visit ที่มีค่ายาปิดตอนจบรอบไม่ได้ (ErrAccountHasUninvoicedItems) → ปล่อยค้าง จดใน annotation `หลังรอบ` (ผู้ใช้เลือก 17 พ.ย. 2026)
// ข้อมูล: ผู้ป่วย AUTO ใหม่ → Visit OPD คลินิก SBH - ห้องตรวจสระบุรี → ยา med0000007 + med0000008 (R25) → ห้องยาชั้น 1 · Visit ปิดตอนจบรอบ
//   ต่างจาก TC ที่ approve (ใบยา 3 รายการ): 17 พ.ย. 2026 med0000005 / 006 เพิ่มลงตะกร้าไม่ได้บน dev-x → ผู้ใช้ให้ใช้ 2 รายการ
//   สคริปต์นับแถวจากใบยาจริง ("รายการที่ 2–3" ใน TC = รายการที่เหลือ · TC-010 "เหลือ 1 รายการ" = เลือกทุกตัวยกเว้นตัวสุดท้าย)
// บัญชี: Super_User (user1)

const CARD = 'SBH-1308';
const LABEL = 'SBH1308';
const BUG = 'SBH-2885';
const DRUGS: DrugOrder[] = [{ code: 'med0000007' }, { code: 'med0000008' }];

/** ใบยาของ TC: ไม่ระบุ reserve = ใบกลาง · reserve = ใบของ TC นี้คนเดียว (จ่ายยาจริง) */
async function waitingRx(page: Page, ctx: RunCtx, reserveFor?: string): Promise<PrescriptionRef> {
  return ensureWaitingPrescription(page, ctx, { label: LABEL, reserveFor, drugs: DRUGS });
}

/** Precondition ร่วม: เปิดใบรอจ่าย ทุกรายการยังไม่เลือก (เทา) + ปุ่ม "จ่ายยา" กดไม่ได้ */
async function openGrayPrescription(page: Page, rx: PrescriptionRef, from: string) {
  await openWaitingPrescription(page, rx);
  await tcStep(page, from, `Precondition: ใบรอจ่าย ${rx.id} ทุกรายการยังไม่เลือก`, async () => {
    await expect(rxDrugRows(page)).toHaveCount(rx.drugs.length);
    expect(await rxSelection(page), 'ทุกรายการต้องเป็นเทา (aria-pressed=false)').toEqual(rx.drugs.map(() => false));
    await expect(dispenseButton(page)).toBeDisabled();
    await expect(rxStatusBar(page)).toContainText(RX_WAITING);
    await markEvidence(expected(rxDrugRows(page).first()), expected(rxStatusBar(page)), expected(dispenseButton(page)));
  });
}

async function expectSelection(page: Page, want: boolean[]) {
  await expect.poll(() => rxSelection(page), { message: `สถานะเลือกของแต่ละรายการ (true = เขียว)` }).toEqual(want);
}

/** กดจ่ายยาที่ปุ่มที่ disabled: บังคับคลิก แล้วต้องไม่มี dialog ขึ้น และใบยายังเป็นใบรอจ่าย */
async function expectDispenseBlocked(page: Page, from: string, title: string) {
  await tcStep(page, from, title, async () => {
    await expect(dispenseButton(page)).toBeDisabled();
    await dispenseButton(page).click({ force: true });
    for (const t of DISPENSE_DIALOGS) await expect(dispenseDialog(page, t), `ต้องไม่ขึ้น dialog "${t}"`).toBeHidden({ timeout: 3_000 });
    await expect(rxStatusBar(page)).toContainText(RX_WAITING);
    await markEvidence(expected(dispenseButton(page)), expected(rxStatusBar(page)));
  });
}

/** กด "จ่ายยา" → ยืนยัน 2 dialog → ต้องขึ้น "จ่ายยาสำเร็จ" และไม่มี "เกิดข้อผิดพลาดในระบบ" (soft — ให้ตรวจ Expected ข้ออื่นต่อ) */
async function dispenseWithDialogs(page: Page, ctx: RunCtx, rx: PrescriptionRef, from: string) {
  await tcStep(page, from, 'กด "จ่ายยา"', async () => {
    await expect(dispenseButton(page)).toBeEnabled();
    await markEvidence(clicked(dispenseButton(page)));
    await snapEvidence(page, 'ก่อนกด จ่ายยา');
    await dispenseButton(page).click();
  });
  for (const title of DISPENSE_DIALOGS) {
    await tcStep(page, from, `dialog "${title}" → ยืนยัน`, async () => {
      const dialog = dispenseDialog(page, title);
      await expect(dialog).toBeVisible({ timeout: 15_000 });
      await markEvidence(alerted(dialog), clicked(dialog.getByRole('button', { name: 'ยืนยัน' })));
      await snapEvidence(page, `ก่อนกด ยืนยัน (${title})`);
      await dialog.getByRole('button', { name: 'ยืนยัน' }).click();
      await expect(dialog).toBeHidden();
    });
  }
  rx.status = 'จ่ายยาแล้ว';
  saveRunCtx(ctx);
  // error ของ Bug ให้ step นี้ fail (ภาพหลักฐานชื่อ "Error — …") แต่เทสยังตรวจ Expected ข้อถัดไปต่อ แล้ว fail ตอนจบเทส
  let errors = 0;
  await tcStep(page, from, 'ขึ้น "จ่ายยาสำเร็จ" ไม่มีข้อความ error', async () => {
    const success = toastNotices(page).filter({ hasText: 'จ่ายยาสำเร็จ' });
    const error = toastNotices(page).filter({ hasText: 'เกิดข้อผิดพลาดในระบบ' });
    await expect(success.first()).toBeVisible({ timeout: 15_000 });
    // error ขึ้นตามหลัง success ไม่กี่ร้อย ms (รอบรันมือ 22 ต.ค. 2026) → รอดูสักพักก่อนสรุป
    await page.waitForTimeout(2_000);
    errors = await error.count();
    await markEvidence(alerted(success.first()), ...(errors ? [alerted(error.first(), false)] : []));
    if (errors) throw new Error(`หลัง "จ่ายยาสำเร็จ" ขึ้น "เกิดข้อผิดพลาดในระบบ" (Bug ${BUG})`);
  }).catch((error: Error) => {
    if (!errors) throw error;
  });
  expect.soft(errors, `ต้องไม่ขึ้น "เกิดข้อผิดพลาดในระบบ" หลังจ่ายยา (Bug ${BUG})`).toBe(0);
}

test.describe('ห้องยา: ใบรอจ่าย — เลือกรายการยา + จ่ายยา', () => {
  // TC ที่ต้องเตรียมข้อมูลเอง (ผู้ป่วย → Visit → สั่งยา → ห้องยา) ใช้หลายนาที
  test.describe.configure({ timeout: 15 * 60_000 });
  // ---------- TC ที่ไม่กดจ่ายยา (ใช้ใบยากลาง) ----------

  test('TC-SBH-1308-001 คลิกหน้ารายการยาที่ยังไม่เลือก → เปลี่ยนเป็นเลือก (เขียว)', tc(CARD, '001', 'SBH-2874'), async ({ page, ctx }) => {
    const from = fromTc(CARD, '001');
    const rx = await waitingRx(page, ctx);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิกปุ่มหน้ารายการยาที่ 1', async () => {
      await rxRowToggle(page, 0).click();
      await expectSelection(page, rx.drugs.map((_, i) => i === 0));
      await markEvidence(expected(rxRowToggle(page, 0)), ...rx.drugs.slice(1).map((_, i) => rxRowToggle(page, i + 1)));
    });
  });

  test('TC-SBH-1308-002 คลิกหน้ารายการยาที่เลือกอยู่ → กลับเป็นไม่เลือก (เทา)', tc(CARD, '002', 'SBH-2875'), async ({ page, ctx }) => {
    const from = fromTc(CARD, '002');
    const rx = await waitingRx(page, ctx);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิกหน้ารายการยาที่ 1 ให้เป็นเขียวก่อน', async () => {
      await rxRowToggle(page, 0).click();
      await expectSelection(page, rx.drugs.map((_, i) => i === 0));
      await markEvidence(clicked(rxRowToggle(page, 0)));
    });
    await tcStep(page, from, 'คลิกหน้ารายการยาที่ 1 ซ้ำ', async () => {
      await rxRowToggle(page, 0).click();
      await expectSelection(page, rx.drugs.map(() => false));
      await markEvidence(expected(rxRowToggle(page, 0)));
    });
  });

  test('TC-SBH-1308-003 คลิก checkbox ที่ header → ทุกรายการถูกเลือก', tc(CARD, '003', 'SBH-2876'), async ({ page, ctx }) => {
    const from = fromTc(CARD, '003');
    const rx = await waitingRx(page, ctx);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิก checkbox ที่ header', async () => {
      await rxHeaderCheckbox(page).click();
      await expectSelection(page, rx.drugs.map(() => true));
      await expect(rxHeaderInput(page)).toBeChecked();
      await markEvidence(clicked(rxHeaderCheckbox(page)), ...rx.drugs.map((_, i) => expected(rxRowToggle(page, i))));
    });
  });

  test('TC-SBH-1308-004 คลิก checkbox ที่ header ซ้ำ → ทุกรายการกลับเป็นไม่เลือก', tc(CARD, '004', 'SBH-2877'), async ({ page, ctx }) => {
    const from = fromTc(CARD, '004');
    const rx = await waitingRx(page, ctx);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิก checkbox ที่ header ให้เลือกครบก่อน', async () => {
      await rxHeaderCheckbox(page).click();
      await expectSelection(page, rx.drugs.map(() => true));
      await markEvidence(clicked(rxHeaderCheckbox(page)));
    });
    await tcStep(page, from, 'คลิก checkbox ที่ header ซ้ำ', async () => {
      await rxHeaderCheckbox(page).click();
      await expectSelection(page, rx.drugs.map(() => false));
      await expect(rxHeaderInput(page)).not.toBeChecked();
      await markEvidence(clicked(rxHeaderCheckbox(page)), ...rx.drugs.map((_, i) => expected(rxRowToggle(page, i))));
    });
  });

  test('TC-SBH-1308-009 ยังไม่เลือกรายการยาเลย → ปุ่ม "จ่ายยา" กดไม่ได้', tc(CARD, '009', 'SBH-2882'), async ({ page, ctx }) => {
    const from = fromTc(CARD, '009');
    const rx = await waitingRx(page, ctx);
    await openGrayPrescription(page, rx, from);
    await expectDispenseBlocked(page, from, 'กดปุ่ม "จ่ายยา" ตอนยังไม่เลือก → ไม่มีอะไรเกิดขึ้น');
  });

  test('TC-SBH-1308-010 เลือกไม่ครบ (เหลือ 1 รายการ) → ปุ่ม "จ่ายยา" กดไม่ได้', tc(CARD, '010', 'SBH-2883'), async ({ page, ctx }) => {
    const from = fromTc(CARD, '010');
    const rx = await waitingRx(page, ctx);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิกหน้ายาทุกรายการ ยกเว้นรายการสุดท้าย', async () => {
      for (let i = 0; i < rx.drugs.length - 1; i++) await rxRowToggle(page, i).click();
      await expectSelection(page, rx.drugs.map((_, i) => i < rx.drugs.length - 1));
      await markEvidence(...rx.drugs.slice(0, -1).map((_, i) => clicked(rxRowToggle(page, i))), expected(rxRowToggle(page, rx.drugs.length - 1)));
    });
    await expectDispenseBlocked(page, from, 'กดปุ่ม "จ่ายยา" ตอนเลือกไม่ครบ → ไม่มีอะไรเกิดขึ้น');
  });

  test('TC-SBH-1308-011 เลือกครบแล้วยกเลิก 1 รายการ → ปุ่ม "จ่ายยา" กลับเป็นกดไม่ได้', tc(CARD, '011', 'SBH-2884'), async ({ page, ctx }) => {
    const from = fromTc(CARD, '011');
    const rx = await waitingRx(page, ctx);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิก checkbox ที่ header → เลือกครบ ปุ่ม "จ่ายยา" กดได้', async () => {
      await rxHeaderCheckbox(page).click();
      await expectSelection(page, rx.drugs.map(() => true));
      await expect(dispenseButton(page)).toBeEnabled();
      await markEvidence(clicked(rxHeaderCheckbox(page)), expected(dispenseButton(page)));
    });
    await tcStep(page, from, 'คลิกหน้ารายการยาที่ 2 ยกเลิกการเลือก', async () => {
      await rxRowToggle(page, 1).click();
      await expectSelection(page, rx.drugs.map((_, i) => i !== 1));
      await markEvidence(clicked(rxRowToggle(page, 1)));
    });
    await expectDispenseBlocked(page, from, 'ปุ่ม "จ่ายยา" กลับเป็นกดไม่ได้');
  });

  test('TC-SBH-1308-007 เลือกครบแต่ไม่กด "จ่ายยา" → ใบยายังอยู่แท็บ "ใบรอจ่าย"', tc(CARD, '007', 'SBH-2880'), async ({ page, ctx }) => {
    const from = fromTc(CARD, '007');
    const rx = await waitingRx(page, ctx);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิก checkbox ที่ header ให้เลือกครบ', async () => {
      await rxHeaderCheckbox(page).click();
      await expectSelection(page, rx.drugs.map(() => true));
      await markEvidence(clicked(rxHeaderCheckbox(page)), expected(dispenseButton(page)));
    });
    await tcStep(page, from, 'ออกจากใบยาโดยไม่กดจ่ายยา → ใบยาอยู่แท็บ "ใบรอจ่าย"', async () => {
      await backToPharmacyList(page);
      expect(await isInPharmacyTab(page, 'ใบยารอจ่าย', rx.hn, rx.id), `ใบยา ${rx.id} ต้องอยู่แท็บ "ใบรอจ่าย"`).toBe(true);
      await markEvidence(expected(pharmacyRows(page, rx.hn, rx.id).first()));
    });
    await tcStep(page, from, 'แท็บ "จ่ายยาแล้ว" ไม่มีใบยานี้', async () => {
      expect(await isInPharmacyTab(page, 'ใบยาจ่ายแล้ว', rx.hn, rx.id), `ใบยา ${rx.id} ต้องไม่อยู่แท็บ "จ่ายยาแล้ว"`).toBe(false);
    });
    await openWaitingPrescription(page, rx, from);
    await tcStep(page, from, 'เปิดใบยาซ้ำ สถานะยังเป็น "ใบรอจ่าย"', async () => {
      await expect(rxStatusBar(page)).toContainText(RX_WAITING);
      await markEvidence(expected(rxStatusBar(page)));
    });
  });

  // ---------- TC ที่กดจ่ายยาจริง (ใบยาของ TC เอง) ----------

  test('TC-SBH-1308-005 ติ๊กหน้ายาครบทีละตัว → กด "จ่ายยา" ได้', tc(CARD, '005', 'SBH-2878', { bug: BUG }), async ({ page, ctx }) => {
    const from = fromTc(CARD, '005');
    const rx = await waitingRx(page, ctx, from);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิกหน้ารายการยาทีละตัวจนครบ → ปุ่ม "จ่ายยา" กดได้', async () => {
      for (let i = 0; i < rx.drugs.length; i++) await rxRowToggle(page, i).click();
      await expectSelection(page, rx.drugs.map(() => true));
      await expect(dispenseButton(page)).toBeEnabled();
      await markEvidence(...rx.drugs.map((_, i) => clicked(rxRowToggle(page, i))), expected(dispenseButton(page)));
    });
    await dispenseWithDialogs(page, ctx, rx, from);
  });

  test('TC-SBH-1308-006 เลือกครบด้วย checkbox ที่ header → กด "จ่ายยา" ได้', tc(CARD, '006', 'SBH-2879', { bug: BUG }), async ({ page, ctx }) => {
    const from = fromTc(CARD, '006');
    const rx = await waitingRx(page, ctx, from);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิก checkbox ที่ header → ปุ่ม "จ่ายยา" กดได้', async () => {
      await rxHeaderCheckbox(page).click();
      await expectSelection(page, rx.drugs.map(() => true));
      await expect(dispenseButton(page)).toBeEnabled();
      await markEvidence(clicked(rxHeaderCheckbox(page)), expected(dispenseButton(page)));
    });
    await dispenseWithDialogs(page, ctx, rx, from);
  });

  test('TC-SBH-1308-008 จ่ายยาหลังเลือกครบ → สถานะใบยาเปลี่ยนตาม flow เดิม', tc(CARD, '008', 'SBH-2881', { bug: BUG }), async ({ page, ctx }) => {
    const from = fromTc(CARD, '008');
    const rx = await waitingRx(page, ctx, from);
    await openGrayPrescription(page, rx, from);
    await tcStep(page, from, 'คลิก checkbox ที่ header ให้เลือกครบ', async () => {
      await rxHeaderCheckbox(page).click();
      await expectSelection(page, rx.drugs.map(() => true));
      await markEvidence(clicked(rxHeaderCheckbox(page)));
    });
    await dispenseWithDialogs(page, ctx, rx, from);
    await tcStep(page, from, 'แท็บ "ใบรอจ่าย" ไม่มีใบยานี้แล้ว', async () => {
      await backToPharmacyList(page);
      expect(await isInPharmacyTab(page, 'ใบยารอจ่าย', rx.hn, rx.id), `ใบยา ${rx.id} ต้องไม่อยู่แท็บ "ใบรอจ่าย"`).toBe(false);
    });
    await tcStep(page, from, 'ใบยาย้ายไปแท็บ "จ่ายยาแล้ว"', async () => {
      const found = await isInPharmacyTab(page, 'ใบยาจ่ายแล้ว', rx.hn, rx.id);
      expect(found, `ใบยา ${rx.id} ต้องอยู่แท็บ "จ่ายยาแล้ว"`).toBe(true);
      await markEvidence(verdict(pharmacyRows(page, rx.hn, rx.id).first(), found));
    });
    await tcStep(page, from, 'เปิดใบยา สถานะเป็น "จ่ายยาแล้ว"', async () => {
      await pharmacyRows(page, rx.hn, rx.id).first().locator('td').first().click();
      await expect(rxStatusBar(page)).toContainText(RX_DISPENSED, { timeout: 60_000 });
      await markEvidence(expected(rxStatusBar(page)));
    });
  });
});
