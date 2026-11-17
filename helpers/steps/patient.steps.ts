import { expect, test, type Page } from '@playwright/test';
import { gotoErDashboard, openTriagePage, registerNewPatient } from '../functions/er';
import { newTestPatient } from '../data/test-data';
import { prep, saveRunCtx, sourceTitle, type RunCtx } from '../support/run-context';

// Domain step: ผู้ป่วย — signature เดียวกันทุก step: (page, ctx, params, from?) → ctx

/**
 * ผู้ป่วย AUTO ใหม่ (R10): ลงทะเบียนที่หน้าคัดกรอง ER แล้วกด "ยกเลิก" ที่ modal เปิด Visit ER → ได้ HN ไม่มี Visit
 * ใช้ ER เฉพาะขั้นเตรียมข้อมูล (R50) · `label` ต่อท้ายนามสกุล เช่น SBH1308 → "AUTO SBH13081117…"
 */
export async function newPatient(page: Page, ctx: RunCtx, params: { label: string }, from?: string): Promise<RunCtx> {
  return test.step(from ? sourceTitle('สร้างผู้ป่วยใหม่', from) : prep('สร้างผู้ป่วย AUTO ใหม่'), async () => {
    const patient = { ...newTestPatient(params.label), namePrefix: 'นาย' };
    await gotoErDashboard(page);
    await openTriagePage(page);
    const { hn, dialog } = await registerNewPatient(page, patient);
    await dialog.getByRole('button', { name: 'ยกเลิก', exact: true }).click();
    await expect(dialog).toBeHidden();
    ctx.patient = { hn, name: `${patient.firstName} ${patient.familyName}` };
    ctx.visit = undefined;
    saveRunCtx(ctx);
    test.info().annotations.push({ type: 'ข้อมูลทดสอบ', description: `ผู้ป่วยใหม่ HN ${hn} (${ctx.patient.name})` });
    return ctx;
  });
}

/** มีผู้ป่วยของรอบนี้แล้วใช้ต่อ ไม่มีก็สร้าง */
export async function ensurePatient(page: Page, ctx: RunCtx, params: { label: string }): Promise<RunCtx> {
  return ctx.patient ? ctx : newPatient(page, ctx, params);
}
