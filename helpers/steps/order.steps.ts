import { test, type Page } from '@playwright/test';
import { openPatientFromOpdList } from '../functions/opd-list';
import { DEFAULT_DRUGS, addDrugToCart, sendOrders, type DrugOrder } from '../functions/order';
import { prep, sourceTitle, type RunCtx } from '../support/run-context';

// Domain step: คำสั่งการรักษา (สั่งยา) — (page, ctx, params, from?) → ctx

/** เปิดผู้ป่วยจากรายการผู้ป่วยนอก (R50) → เพิ่มยาลงตะกร้าทีละรายการ → ส่งคำสั่ง */
export async function orderDrugs(page: Page, ctx: RunCtx, params: { drugs?: DrugOrder[] } = {}, from?: string): Promise<RunCtx> {
  if (!ctx.patient || !ctx.visit) throw new Error('orderDrugs: ctx ยังไม่มี Visit OPD — เรียก ensureOpdVisit ก่อน');
  const drugs = params.drugs ?? DEFAULT_DRUGS;
  return test.step(from ? sourceTitle(`สั่งยา ${drugs.map((d) => d.code).join(', ')}`, from) : prep(`สั่งยา ${drugs.length} รายการ`), async () => {
    await openPatientFromOpdList(page, ctx.patient!);
    for (const drug of drugs) await addDrugToCart(page, drug);
    await sendOrders(page);
    return ctx;
  });
}
