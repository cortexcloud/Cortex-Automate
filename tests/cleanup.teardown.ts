import { test as teardown } from '@playwright/test';
import { closeVisitAtCashier } from '../helpers/functions/cashier';
import { loadRunCtx, runId, saveRunCtx } from '../helpers/support/run-context';

// จบรอบรัน: ปิด Visit ทุกรายที่ steps เปิดในรอบนี้ที่หน้าการเงิน (helpers/support/run-context.ts → visitsToClose)
// รันหลังเทสทุกตัวจบ ทั้งตอนผ่าน / พัง (project `cleanup` = teardown ของ `setup`) · ไม่มี Visit ที่ต้องปิด = จบทันที
// ปิดไม่ได้ไม่ทำให้รอบรัน fail — จดผลไว้ใน annotation `หลังรอบ` + console ให้ไปปิดเองทีหลัง

const CLOSE_VISIT_BUDGET_MS = 150_000;

teardown('ปิด Visit ที่เทสเปิดในรอบนี้', async ({ page }) => {
  const ctx = loadRunCtx();
  const open = ctx.visitsToClose.filter((v) => !v.closed);
  if (!open.length) return;
  // debug: เก็บ Visit ไว้รันซ้ำกับข้อมูลชุดเดิม (`CORTEX_RUN_ID=<รอบเดิม> KEEP_VISITS=1`) — รอบสุดท้ายต้องรันโดยไม่ใส่ เพื่อปิด Visit
  if (process.env.KEEP_VISITS) {
    console.log(`    หลังรอบ (${runId()}): KEEP_VISITS — ยังไม่ปิด ${open.length} Visit: ${open.map((v) => v.vn).join(', ')}`);
    return;
  }
  teardown.setTimeout(open.length * CLOSE_VISIT_BUDGET_MS);

  for (const visit of open) {
    const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
      (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
      (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
    );
    if (!result.startsWith('ปิด Visit ไม่สำเร็จ')) visit.closed = true;
    if (ctx.visit?.vn === visit.vn) ctx.visit.closed = visit.closed;
    saveRunCtx(ctx);
    teardown.info().annotations.push({ type: 'หลังรอบ', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
    console.log(`    หลังรอบ (${runId()}): HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
  }
});
