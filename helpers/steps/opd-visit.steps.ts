import { test, type Page } from '@playwright/test';
import { openOpdWalkInVisit } from '../flows/opd.flows';
import { checkInFromOpdList } from '../functions/opd-list';
import { OPD_UNIT, SBH_CLINIC } from '../functions/opd-visit';
import { prep, rememberVisit, sourceTitle, type RunCtx } from '../support/run-context';
import { ensurePatient } from './patient.steps';

// Domain step: Visit OPD — (page, ctx, params, from?) → ctx

export interface OpdVisitParams {
  /** คลินิกของ Walk-in — ตั้งต้น SBH - ห้องตรวจสระบุรี (Location แผนกอายุรกรรม · ใบยาขึ้นห้องยาชั้น 1) */
  clinic?: { search: string; prefer: RegExp };
  unit?: { name: string; counter: string };
}

/**
 * เปิด Visit OPD Walk-in ให้ผู้ป่วยใน ctx → ลงตารางแพทย์ (ถ้าได้ "คำขอ Walk-in") → เช็คอินจากรายการผู้ป่วยนอก
 * Visit ถูกจดไว้ปิดที่การเงินตอนจบรอบ (tests/cleanup.teardown.ts)
 */
export async function openOpdVisit(page: Page, ctx: RunCtx, params: OpdVisitParams = {}, from?: string): Promise<RunCtx> {
  if (!ctx.patient) throw new Error('openOpdVisit: ctx ยังไม่มีผู้ป่วย — เรียก newPatient / ensurePatient ก่อน');
  const { hn } = ctx.patient;
  return test.step(from ? sourceTitle('เปิด Visit OPD + เช็คอิน', from) : prep('เปิด Visit OPD + ลงตารางแพทย์ + เช็คอิน'), async () => {
    const unit = params.unit ?? OPD_UNIT;
    const visit = await openOpdWalkInVisit(page, hn, { clinic: params.clinic ?? SBH_CLINIC, unit });
    rememberVisit(ctx, { hn, vn: visit.vn, en: visit.en, clinic: visit.clinic, doctor: visit.doctor });
    await checkInFromOpdList(page, hn, unit);
    rememberVisit(ctx, { ...ctx.visit!, checkedIn: true });
    test.info().annotations.push({ type: 'ข้อมูลทดสอบ', description: `Visit OPD HN ${hn} · ${visit.vn} · ${visit.en} · ${visit.clinic}` });
    return ctx;
  });
}

/** มี Visit ที่เช็คอินแล้วและยังไม่ปิดใช้ต่อ ไม่มีก็สร้าง (ผู้ป่วยด้วย ถ้ายังไม่มี) */
export async function ensureOpdVisit(page: Page, ctx: RunCtx, params: OpdVisitParams & { label: string }): Promise<RunCtx> {
  await ensurePatient(page, ctx, params);
  if (ctx.visit && !ctx.visit.closed && ctx.visit.checkedIn) return ctx;
  return openOpdVisit(page, ctx, params);
}
