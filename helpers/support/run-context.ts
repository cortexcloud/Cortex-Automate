import { test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// ข้อมูลทดสอบที่ TC ในรอบรันเดียวกันใช้ต่อกัน (ผู้ใช้ตกลง 16 พ.ย. 2026 — 1 test = 1 TC แต่ข้อมูลต่อกันได้)
// - เก็บเป็นไฟล์ต่อรอบรัน (.cache/run-data/<CORTEX_RUN_ID>.json) — worker ที่เริ่มใหม่หลังเทส fail ยังใช้ข้อมูลเดิมต่อได้
// - TC ที่รันเดี่ยว (`--grep @TC-...`) เริ่มจาก ctx ว่าง แล้ว steps สร้างสิ่งที่ขาดเอง
// - Visit ที่ steps เปิดถูกจดใน `visitsToClose` → project `cleanup` (tests/cleanup.teardown.ts) ปิดที่การเงินตอนจบรอบ

export interface PatientRef {
  hn: string;
  name: string;
}

export interface VisitRef {
  hn: string;
  vn: string;
  en: string;
  clinic: string;
  doctor?: string;
  checkedIn?: boolean;
  /** ปิดที่การเงินแล้ว (cleanup จดให้) — Visit ที่ปิดแล้วใช้ต่อไม่ได้ */
  closed?: boolean;
}

/** ใบยาที่ห้องยาสร้างจาก Order ของ Visit ในรอบนี้ */
export interface PrescriptionRef {
  /** เลขใบยาจาก URL (`prescriptionId`) เช่น 691022-01002 */
  id: string;
  hn: string;
  vn: string;
  room: string;
  drugs: string[];
  /** สถานะล่าสุดที่ steps รู้ — ก่อนใช้ต่อ steps เช็คกับหน้าจอจริงอีกรอบ */
  status: 'ใบรอจ่าย' | 'จ่ายยาแล้ว' | 'ใช้ต่อไม่ได้';
  /** TC ที่จองใบนี้ไว้ใช้คนเดียว (เช่น TC ที่กดจ่ายยาจริง) — TC อื่นห้ามหยิบไปใช้ */
  reservedBy?: string;
}

export interface RunCtx {
  patient?: PatientRef;
  visit?: VisitRef;
  prescriptions: PrescriptionRef[];
  visitsToClose: VisitRef[];
}

export const RUN_DATA_DIR = path.resolve(__dirname, '../../.cache/run-data');

/** รหัสรอบรัน — ตั้งใน playwright.base.ts ก่อนเริ่ม worker (worker ได้ค่าเดียวกันผ่าน env) */
export function runId(): string {
  return process.env.CORTEX_RUN_ID ?? 'no-run-id';
}

function runFile(): string {
  return path.join(RUN_DATA_DIR, `${runId()}.json`);
}

export function emptyCtx(): RunCtx {
  return { prescriptions: [], visitsToClose: [] };
}

export function loadRunCtx(): RunCtx {
  const file = runFile();
  if (!fs.existsSync(file)) return emptyCtx();
  return { ...emptyCtx(), ...(JSON.parse(fs.readFileSync(file, 'utf8')) as RunCtx) };
}

/** เขียนทันทีที่ steps สร้างของใหม่ — เทสพังกลางทางก็ยังรู้ว่ามี Visit ที่ต้องปิด */
export function saveRunCtx(ctx: RunCtx) {
  fs.mkdirSync(RUN_DATA_DIR, { recursive: true });
  const file = runFile();
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(ctx, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}

/** จด Visit ที่ต้องปิดตอนจบรอบ */
export function rememberVisit(ctx: RunCtx, visit: VisitRef) {
  ctx.visit = visit;
  if (!ctx.visitsToClose.some((v) => v.vn === visit.vn)) ctx.visitsToClose.push(visit);
  saveRunCtx(ctx);
}

/**
 * ป้ายบอกที่มาของขั้น — `from` = "<การ์ด> <TC>" เช่น "SBH-1198 TC-008"
 * ชื่อ step ใน report ขึ้นต้นด้วย `[SBH-1198 TC-008]` + annotation `ที่มา` ทั้งตอนรันทีละ TC และตอนรันเป็น chain
 */
export function sourceTitle(title: string, from?: string): string {
  if (!from) return title;
  const info = test.info();
  if (!info.annotations.some((a) => a.type === 'ที่มา' && a.description === from)) info.annotations.push({ type: 'ที่มา', description: from });
  return `[${from}] ${title}`;
}

/** ชื่อ step ของขั้นเตรียมข้อมูล (ไม่ใช่ขั้นของ TC) */
export const prep = (title: string) => `[เตรียมข้อมูล] ${title}`;
