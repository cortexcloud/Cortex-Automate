import type { Browser, Locator, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../helpers/functions/cashier';
import { confirmOpenErVisit, dismissToast, expectVisitHeader, gotoErDashboard, openVisitDialog, type ErVisit } from '../helpers/functions/er';
import { esiButton, fetchIncident, fillMemberTriage, mciUrl, memberRow, openCreateIncident, pressReady, readyButton, selectMember, submitAllButton, submitCreateIncident } from '../helpers/functions/er-mass-casualty';
import { cprButton, openCprForm, saveCprEvent } from '../helpers/functions/er-cpr';
import { chooseDispositionDiagnosis, signDisposition } from '../helpers/functions/er-disposition';
import { trackAuthorization } from '../helpers/functions/er-report';
import { fetchTreatmentTimeline } from '../helpers/functions/er-timeline';
import { admitCreateAn, ipdDischarge, putToBed } from '../helpers/functions/ipd-admit';
import { erTriagePanel } from '../helpers/functions/er-triage';
import { randomThaiId, type NewPatient } from '../helpers/functions/test-data';
import { authFile } from '../utils/env';
import { expect, test } from './fixtures';
import {
  COVERAGE_UC,
  SYSTEM,
  checkInOpdVisit,
  fetchNurseTasks,
  gotoPatient,
  nextPrefixedPatient,
  nextUatPatient,
  openErVisitForHn,
  openOpdVisit,
  recordDrugAllergy,
  recordMockPatient,
  scheduleWalkInRequest,
  submitOrders,
  type NurseTask,
} from './uat-er';
import { addMedicineToCart, careMenu, draftDischarge, gotoVisit, openPatientAs, orderOpdItems, requestConsult } from './uat-play';
import { openWalkInVisit, preAssessmentFromWalkIn } from './bizsim-opd';
import {
  GCS_COMA,
  GCS_FULL,
  TOR_CONTACT,
  TOR_ORDER_CODES,
  TOR_VITALS_CRITICAL,
  TOR_VITALS_HIGH_MEWS,
  TOR_VITALS_NORMAL,
  TorPlay,
  fillTriageFull,
  noteFilled,
  registerFull,
  saveProgressNoteFull,
  saveTriageFull,
  savePhysicianNoteFull,
  type TriageFull,
} from './uat-tor';

// Mock Data ชุด TOR — คนไข้ตั้งต้นของ Scenario UAT ER "ชีตส่งมอบ" (สกิล cortex-er-tor-uat · ชีต ER Scenario Map + Mock-Data ER)
// ผู้ใช้สั่ง 8 พ.ย. 2026 "สร้างคนไข้กลุ่มนี้ทิ้งไว้ให้หน่อย" บน SBH Prod · 1 เทส = ผู้ป่วยใหม่ 1 ราย · ลงทะเบียนกรอกครบ (เบอร์ · รูป · ที่อยู่)
//
//   @TORM-01-1  ข้อ 01 กรณี 1.1 / 1.3 — รูป + แพ้ยา + U/D + ประวัติ ER 1 ครั้ง (เปิด Visit → คัดกรองพร้อม U/D → ปิด Visit ที่การเงิน) · ไม่มี Visit ค้าง
//               ผู้ใช้เลือก "สร้างคนไข้ใหม่" แทน HN 6903952 → ไม่มีประวัติ OPD / IPD
//   @TORM-01-2  ข้อ 01 กรณี 1.2 — มี HN ยังไม่มี Visit
//   @TORM-04    ข้อ 04 — คัดกรอง ESI 3 + ER Physician Note + Order LAB / IMG รอผล
//   @TORM-05-1 / -2 / -3   ข้อ 05 — เปิด Visit ER แล้ว ยังไม่คัดกรอง (กรณีละ 1 ราย)
//   @TORM-06    ข้อ 06 — คัดกรอง ESI 3 อยู่ในโซน
//   @TORM-08    ข้อ 08 — คัดกรอง ESI 4 รอตรวจในโซน (สร้างไว้ก่อน ให้เวลารอเกินเป้า)
//   @TORM-09    ข้อ 09 — คัดกรอง + Physician Note + Order จนเกิดงานพยาบาล → กดรับ 1 งาน = "กำลังทำ" 1 + "รอรับงาน" ≥ 1 (ผู้ใช้เลือก 8 พ.ย.)
//   @TORM-10    ข้อ 10 — แพ้ยา + เปิด Visit ER ยังไม่คัดกรอง (แบบราย C · R31)
//   @TORM-11-1 / -2 / -3   ข้อ 11 — เปิด Visit ER แล้ว ยังไม่คัดกรอง (ได้เลขคิว ≥ 3 ราย)
//   @TORM-Q1 … @TORM-Q5    ชุดเรียงคิว Fast track → ESI → MEWS → LOS (TOR 4.9.8.3.1 / 4.9.8.8.2) ชื่อ "UAT SORT-xx" — **รันตามลำดับ Q1 → Q5**
//               Q1 ESI 3 + Fast Track Sepsis · Q2 ESI 2 MEWS สูง · Q3 ESI 2 MEWS ต่ำ · Q4 ESI 4 (มาก่อน LOS ยาวกว่า) · Q5 ESI 4 (มาทีหลัง)
//               ลำดับที่ควรเห็นบนรายการ: Q1 → Q2 → Q3 → Q4 → Q5
//   @TORM-HX    คนไข้มีประวัติการรักษาครบ OPD + IPD + ER — Timeline ER ทุกขั้น เปิด Visit → ลงนาม Discharge → ปิด Visit (ชื่อ "UAT HX-xx" · รายละเอียดเหนือ prepareHistory)
//   ข้อ 13 / 14 ใช้สคริปต์เดิม: npm run mock:uat-er -- --headed --grep "ราย D" · --grep "ราย E"
//
// รัน (เปิดจอ ทีละราย R31): npm run mock:tor -- --grep "@TORM-01-1"
// ผู้ป่วยที่สร้างจดที่ mock-data/created-patients.md (ราย "TOR-M xx") · ภาพทุกขั้น clips/UAT-ER-tor/TORM-xx-<เวลา>/

const TEST_TIMEOUT = 20 * 60_000;

/**
 * TORM_RESUME=1 — ทำขั้นที่ค้างต่อกับผู้ป่วยรายล่าสุดของ tag นั้นใน created-patients.md (ไม่ลงทะเบียนใหม่)
 * ใช้เมื่อฟอร์มคัดกรองล็อก "ร่างถูกแก้ไขจากที่อื่น" (SBH Prod 8 พ.ย. 2026 TORM-04) — เปิดหน้า Visit ใหม่แล้วกรอก / เลือกระดับ + โซนใหม่
 * ทำต่อได้เฉพาะรายที่มี Visit ER แล้ว · ขั้นที่ทำต่อ = คัดกรอง → Physician Note → Order → งานพยาบาล ตามแผนของ tag
 */
const RESUME = process.env.TORM_RESUME === '1';
/** ทำต่อเริ่มที่ขั้นไหน: `triage` (ตั้งต้น) · `note` (คัดกรองแล้ว) · `order` (คัดกรอง + Physician Note แล้ว) */
const RESUME_FROM = RESUME ? (process.env.TORM_RESUME_FROM ?? 'triage') : 'triage';
const SKIP_TRIAGE = ['note', 'order', 'task'].includes(RESUME_FROM);
const SKIP_NOTE = ['order', 'task'].includes(RESUME_FROM);
const SKIP_ORDER = RESUME_FROM === 'task';

/**
 * กดรับงานพยาบาล 1 งานในหน้า "รายการงานพยาบาล" → "กำลังทำ"
 * SBH Prod 8 พ.ย. 2026 23:13: ปุ่มท้ายแถวชื่อ "รับ Order" (เดิม "รับงาน" — acceptNurseTask ใน uat-er.ts ยังใช้ชื่อเดิม)
 */
async function acceptOneNurseTask(page: Page, visit: ErVisit) {
  const main = page.getByRole('main');
  await page.goto('/cortex/er/nurse-task-list');
  await main.getByText(`HN ${visit.hn} VN ${visit.vn}`, { exact: true }).click({ timeout: 60_000 });
  await expect(main.getByText(`HN ${visit.hn}`, { exact: true }).first()).toBeVisible();
  const accept = main.getByRole('button', { name: /^รับ ?(Order|งาน)$/ }).first();
  await expect(accept).toBeVisible({ timeout: 30_000 });
  const accepted = page.waitForResponse((r) => r.request().method() === 'POST' && /\/cortex-api\/er\/nurse-tasks\/[^/]+\/accept$/.test(new URL(r.url()).pathname), { timeout: 30_000 });
  await accept.click();
  const res = await accepted;
  expect(res.ok(), `รับงานพยาบาลได้ ${res.status()}`).toBe(true);
}

/**
 * เปิดแผง Order (หัว "Order") ก่อน submitOrders — ถ้าแถบแท็บด้านบนมี "One Day Order" อยู่แล้ว ให้กดแท็บ ไม่กดเมนูขวา
 * SBH Prod 9 พ.ย. 2026 01:25 (TORM-04): มีแท็บ One Day Order แล้วกดเมนูขวาซ้ำ → แถบเมนูกางค้าง จอยังเป็น Overview (แบบ showDisposition ของ UAT-ER-tor-01-02)
 * แผงเปิดแล้ว submitOrders กดเมนูซ้ำก็ไม่เปลี่ยนจอ → หัว Order ยังอยู่ ผ่านต่อได้ (ผู้ใช้อนุมัติ 9 พ.ย.)
 */
async function showOneDayOrder(page: Page) {
  const heading = page.getByRole('main').getByRole('heading', { name: 'Order', exact: true });
  const tab = page
    .getByRole('tab', { name: /^One Day Order/ })
    .or(page.getByText('One Day Order', { exact: true }).and(page.locator(':not(nav *):not([role="navigation"] *)')))
    .filter({ visible: true })
    .first();
  const menu = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: 'One Day Order' });
  await expect(async () => {
    await page.mouse.move(600, 600);
    if (await tab.isVisible().catch(() => false)) await tab.click();
    else await menu.click({ force: true });
    await expect(heading).toBeVisible({ timeout: 8_000 });
  }, 'ต้องเห็นแผง Order (One Day Order)').toPass({ timeout: 90_000 });
  await page.mouse.move(600, 600);
}

function lastRecorded(label: string): { patient: NewPatient; visit: ErVisit } {
  const file = path.join(__dirname, 'created-patients.md');
  const row = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .filter((cells) => cells[2] === SYSTEM && cells[3] === label)
    .at(-1);
  if (!row || !/^E\d/.test(row[7] ?? '')) throw new Error(`TORM_RESUME: ไม่มีผู้ป่วย "${label}" ที่มี Visit ER ใน created-patients.md`);
  const [firstName, familyName] = row[4].split(' ');
  return { patient: { citizenId: row[8], firstName, familyName, gender: 'ชาย', birthDate: '15/01/1990' }, visit: { hn: row[5], vn: row[6], en: row[7] } };
}

interface Plan {
  /** ป้ายใน created-patients.md / โฟลเดอร์ภาพ เช่น "TORM-04" */
  key: string;
  /** ข้อ UAT ที่ใช้ตั้งชื่อ "UAT ER<ข้อ>-xx" · ใส่ prefix แทนได้ (ชุดเรียงคิว "SORT-") */
  uatNo?: number;
  prefix?: string;
  /** สถานะที่ต้องการ (จดลงไฟล์) */
  goal: string;
  /** ไม่เปิด Visit ER ตอนลงทะเบียน */
  withoutVisit?: boolean;
  /** บันทึกแพ้ยาก่อนเปิด Visit (แบบราย C) แล้วค่อยเปิด Visit ER */
  allergyThenVisit?: boolean;
  triage?: TriageFull;
  physicianNote?: boolean;
  orders?: string[];
  /** กดรับงานพยาบาล 1 งาน (เหลือ "รอรับงาน" อย่างน้อย 1) */
  acceptOneTask?: boolean;
  /** บันทึกแพ้ยาหลังคัดกรอง แล้วปิด Visit ที่การเงิน (ข้อ 01 กรณี 1.1) */
  allergyThenClose?: boolean;
}

function hhmm(date: Date) {
  return date.toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
}

/** หลังเปิด Visit: หน้าผู้ป่วยโหลดเสร็จ + ฟอร์มคัดกรองรุ่นใหม่ขึ้น (แบบ expectNewTriageForm ของ UAT-ER-tor-03-06) */
async function waitTriageForm(page: Page, visit: ErVisit) {
  await expect(page.getByRole('main').getByText(`VN ${visit.vn}`, { exact: true }).filter({ visible: true }).first(), 'หน้าผู้ป่วยต้องโหลดเสร็จหลังเปิด Visit').toBeVisible({ timeout: 120_000 });
  await expectVisitHeader(page, visit);
  await expect(erTriagePanel(page).getByRole('spinbutton', { name: 'Systolic' }).first(), 'ฟอร์มคัดกรอง ER ต้องเปิดต่อทันทีหลังเปิด Visit').toBeVisible({ timeout: 90_000 });
}

async function prepare(page: Page, plan: Plan) {
  test.setTimeout(TEST_TIMEOUT);
  const play = new TorPlay(page, plan.key);
  const authorization = trackAuthorization(page);
  const done: string[] = [];
  console.log(`\n===== ${plan.key} (${SYSTEM}) — ${plan.goal} · เริ่ม ${hhmm(new Date())} =====`);

  const label = `TOR-M ${plan.key.replace('TORM-', '')}`;
  const resumed = RESUME ? lastRecorded(label) : undefined;
  await gotoErDashboard(page);
  const fresh: NewPatient = resumed?.patient ?? (plan.prefix ? await nextMockPatient(page, authorization(), plan.prefix) : await nextUatPatient(page, authorization(), plan.uatNo!));
  const name = `${fresh.firstName} ${fresh.familyName}`;
  let hn = resumed?.visit.hn ?? '';
  let visit: ErVisit | undefined = resumed?.visit;
  const record = () => {
    const failed = play.results.filter((r) => !r.ok).map((r) => r.title);
    const state = `${done.join(' · ') || '-'}${play.notes.length ? ` ‖ ข้อสังเกต: ${play.notes.join(' · ')}` : ''}${failed.length ? ` ‖ ไม่สำเร็จ: ${failed.join(' · ')}` : ''}`;
    if (hn) recordMockPatient(label, fresh, visit ?? { hn }, `${resumed ? '(ทำต่อ TORM_RESUME) ' : ''}${state}`);
  };

  try {
    const withoutVisit = plan.withoutVisit || plan.allergyThenVisit;
    if (resumed) {
      await play.step(`เปิดหน้า Visit ${resumed.visit.en} ของ ${name} ใหม่ (ทำขั้นที่ค้างต่อ)`, async () => {
        await gotoVisit(page, resumed.visit);
        await expectVisitHeader(page, resumed.visit);
      });
      play.patient('ทำต่อ', { ...resumed.visit, name });
    }
    const reg = resumed ? { filled: ['(ลงทะเบียนไว้แล้ว)'], skipped: [] as string[] } : await play.step(`ลงทะเบียน ${name} ครบข้อมูล (เบอร์ · รูป · ที่อยู่)${withoutVisit ? ' ไม่เปิด Visit' : ' + เปิด Visit ER สิทธิ UC'}`, async () => {
      const r = await registerFull(page, fresh, { withoutVisit });
      hn = r.hn;
      noteFilled(play, 'ลงทะเบียน', r.filled, r.skipped);
      if (!withoutVisit) {
        if (!r.visit) throw new Error(`ลงทะเบียนได้ HN ${r.hn} แต่ไม่ได้ Visit ER`);
        visit = r.visit;
        await waitTriageForm(page, r.visit);
      }
      return r;
    });
    if (!reg) throw new Error(`${plan.key}: ลงทะเบียนไม่สำเร็จ`);
    done.push(`ลงทะเบียนครบ (${reg.filled.length} ส่วน)`);
    console.log(`  ${plan.key}: ${name} HN ${hn}${visit ? ` · ${visit.vn} · ${visit.en}` : ''}`);

    if (plan.allergyThenVisit) {
      const allergy = await play.step('บันทึกประวัติแพ้ยาตัวอย่าง (paracetamol)', async () => {
        await gotoPatient(page, hn);
        return recordDrugAllergy(page);
      });
      if (allergy) done.push(`แพ้ยา ${allergy}`);
      await play.step('เปิด Visit ER สิทธิ UC (ขึ้น Dashboard · ยังไม่คัดกรอง)', async () => {
        await gotoErDashboard(page);
        visit = await openErVisitForHn(page, hn);
        await expectVisitHeader(page, visit);
        await dismissToast(page, 'สร้าง Visit สำเร็จ');
      });
    }
    if (visit) done.push('เปิด Visit ER สิทธิ UC');

    if (plan.triage && visit && SKIP_TRIAGE) done.push('คัดกรองไว้แล้ว (รอบก่อน)');
    if (plan.triage && visit && !SKIP_TRIAGE) {
      const zone = await play.step(`คัดกรองครบทุก Section ESI ${plan.triage.level}${plan.triage.fastTrack ? ` + Fast Track ${plan.triage.fastTrack.source}` : ''} แล้วบันทึก`, async () => {
        const r = await fillTriageFull(page, plan.triage!);
        noteFilled(play, 'คัดกรอง', r.filled, r.skipped);
        const ud = r.filled.find((f) => f.startsWith('Underlying'));
        if (plan.triage!.underlying && !ud) play.note('U/D บันทึกไม่ได้ (ดูข้อสังเกตคัดกรอง)');
        await saveTriageFull(page, visit!, `คัดกรอง ${plan.key}`);
        return { zone: r.zone, ud };
      });
      if (zone) done.push(`คัดกรอง ESI ${plan.triage.level} โซน ${zone.zone}${zone.ud ? ` · ${zone.ud}` : ''}${plan.triage.fastTrack ? ` · Fast Track ${plan.triage.fastTrack.source}` : ''}`);
      // SBH Prod 9 พ.ย. 2026 01:17 (TORM-01-1): คัดกรองพังแล้วขั้นแพ้ยา + ปิด Visit ยังทำต่อ → Visit ปิดทั้งที่ไม่มีผลคัดกรอง / U/D ทำต่อไม่ได้
      // → หยุดตรงนี้ ให้ Visit ยังเปิดอยู่ แล้วทำต่อด้วย TORM_RESUME=1 (ผู้ใช้อนุมัติ 9 พ.ย.)
      else throw new Error(`${plan.key}: คัดกรองไม่สำเร็จ — หยุด (Visit ${visit.en} ยังเปิดอยู่) · ทำต่อด้วย TORM_RESUME=1`);
    }

    if (plan.physicianNote && visit && SKIP_NOTE) done.push('ER Physician Note ไว้แล้ว (รอบก่อน)');
    if (plan.physicianNote && visit && !SKIP_NOTE) {
      const note = await play.step('แพทย์บันทึก ER Physician Note ครบ (มี Diagnosis — R21)', async () => {
        await gotoVisit(page, visit!);
        const r = await savePhysicianNoteFull(page);
        noteFilled(play, 'ER Physician Note', r.filled, r.skipped);
        return r;
      });
      if (note) done.push(`ER Physician Note (Dx ${note.dx})`);
    }

    if (plan.orders?.length && visit && SKIP_ORDER) done.push(`Order ${plan.orders.join(' + ')} ไว้แล้ว (รอบก่อน)`);
    if (plan.orders?.length && visit && !SKIP_ORDER) {
      const ok = await play.step(`สั่ง Order ${plan.orders.join(' + ')} แล้วส่งคำสั่ง (ผลยังไม่ออก)`, async () => {
        await gotoVisit(page, visit!);
        await showOneDayOrder(page);
        await submitOrders(page, plan.orders!);
        return true;
      });
      if (ok) done.push(`Order ${plan.orders.join(' + ')} รอผล`);
    }

    if (plan.acceptOneTask && visit) {
      await play.step('งานพยาบาล: กดรับ 1 งาน → "กำลังทำ" 1 + "รอรับงาน" อย่างน้อย 1', async () => {
        let tasks: NurseTask[] = [];
        // งานเกิดตามหลังการส่งคำสั่งเล็กน้อย → อ่านซ้ำจนครบ 2 งาน
        await expect(async () => {
          tasks = await fetchNurseTasks(page, authorization(), visit!.en);
          expect(tasks.length).toBeGreaterThanOrEqual(2);
        })
          .toPass({ timeout: 60_000 })
          .catch(() => undefined);
        expect(tasks.length, 'Order ที่ส่งแล้วต้องเกิดงานพยาบาลอย่างน้อย 2 งาน (รับ 1 ค้างรอรับ 1)').toBeGreaterThanOrEqual(2);
        await acceptOneNurseTask(page, visit!);
        tasks = await fetchNurseTasks(page, authorization(), visit!.en);
        await test.info().attach('งานพยาบาลของผู้ป่วย', { body: JSON.stringify(tasks, null, 2), contentType: 'application/json' });
        const count = (status: string) => tasks.filter((t) => t.status === status).length;
        done.push(`งานพยาบาล: กำลังทำ ${count('RUNNING')} · รอรับงาน ${count('PENDING')}`);
        expect(count('RUNNING'), 'ต้องมีงาน "กำลังทำ" 1 งาน').toBe(1);
        expect(count('PENDING'), 'ต้องเหลืองาน "รอรับงาน" อย่างน้อย 1 งาน').toBeGreaterThanOrEqual(1);
      });
    }

    if (plan.allergyThenClose && visit) {
      const allergy = await play.step('บันทึกประวัติแพ้ยาตัวอย่าง (paracetamol)', async () => {
        await gotoPatient(page, hn);
        return recordDrugAllergy(page);
      });
      if (allergy) done.push(`แพ้ยา ${allergy}`);
      const closed = await play.step('ปิด Visit ER ที่หน้าการเงิน (ให้เหลือประวัติ ER 1 ครั้ง ไม่มี Visit ค้าง)', () => closeVisitAtCashier(page, hn, visit!.vn));
      if (closed) done.push(`ปิด Visit ${visit.vn} ที่การเงินแล้ว (ประวัติ ER 1 ครั้ง · ไม่มี Visit ค้าง)`);
    } else if (visit && !plan.triage) {
      done.push('ยังไม่คัดกรอง');
    }
    if (plan.withoutVisit) done.push('ยังไม่มี Visit');
  } finally {
    record();
    play.finish();
  }
  const failed = play.results.filter((r) => !r.ok);
  expect(failed.map((f) => `${f.title} — ${f.detail ?? ''}`), `${plan.key}: ขั้นที่เตรียมไม่สำเร็จ`).toEqual([]);
}

// ---------- รายการผู้ป่วย ----------

const ESI3: TriageFull = { level: 3, vitals: TOR_VITALS_NORMAL, gcs: GCS_FULL };
const ESI4: TriageFull = { level: 4, vitals: TOR_VITALS_NORMAL, gcs: GCS_FULL };
/** Lab บน Prod ไม่เกิดงานพยาบาล (เกิดจาก Imaging) — IMG0000420 ทำปุ่มส่งคำสั่งค้าง (3 ต.ค. 2026) → ใช้ Activity เป็นงานที่ 2 */
const TASK_ORDERS = [TOR_ORDER_CODES.lab, TOR_ORDER_CODES.img[0], ...TOR_ORDER_CODES.act];

const PLANS: (Plan & { title: string })[] = [
  { key: 'TORM-01-1', uatNo: 1, title: 'ข้อ 01 กรณี 1.1 / 1.3: รูป + แพ้ยา + U/D + ประวัติ ER 1 ครั้ง ไม่มี Visit ค้าง', goal: 'รูป · แพ้ยา · U/D · ประวัติ ER', triage: { ...ESI4, underlying: 'Hypertension' }, allergyThenClose: true },
  { key: 'TORM-01-2', uatNo: 1, title: 'ข้อ 01 กรณี 1.2: มี HN ยังไม่มี Visit', goal: 'มี HN ไม่มี Visit', withoutVisit: true },
  { key: 'TORM-04', uatNo: 4, title: 'ข้อ 04: คัดกรอง + Physician Note + Order LAB / IMG รอผล', goal: 'คัดกรอง · Note · LAB / IMG รอผล', triage: ESI3, physicianNote: true, orders: [TOR_ORDER_CODES.lab, TOR_ORDER_CODES.img[0]] },
  { key: 'TORM-05-1', uatNo: 5, title: 'ข้อ 05 กรณี 5.1: เปิด Visit ER ยังไม่คัดกรอง', goal: 'เปิด Visit ยังไม่คัดกรอง' },
  { key: 'TORM-05-2', uatNo: 5, title: 'ข้อ 05 กรณี 5.2: เปิด Visit ER ยังไม่คัดกรอง', goal: 'เปิด Visit ยังไม่คัดกรอง' },
  { key: 'TORM-05-3', uatNo: 5, title: 'ข้อ 05 กรณี 5.3: เปิด Visit ER ยังไม่คัดกรอง', goal: 'เปิด Visit ยังไม่คัดกรอง' },
  { key: 'TORM-06', uatNo: 6, title: 'ข้อ 06: คัดกรอง ESI 3 อยู่ในโซน', goal: 'คัดกรองแล้วอยู่ในโซน', triage: ESI3 },
  { key: 'TORM-08', uatNo: 8, title: 'ข้อ 08: คัดกรอง ESI 4 รอตรวจในโซน', goal: 'คัดกรองแล้วรอตรวจ (ให้เวลารอเกินเป้า)', triage: ESI4 },
  { key: 'TORM-09', uatNo: 9, title: 'ข้อ 09: งานพยาบาล "กำลังทำ" 1 + "รอรับงาน" ≥ 1', goal: 'งานพยาบาลกำลังทำ + รอรับงาน', triage: ESI3, physicianNote: true, orders: TASK_ORDERS, acceptOneTask: true },
  { key: 'TORM-10', uatNo: 10, title: 'ข้อ 10: แพ้ยา + เปิด Visit ER ยังไม่คัดกรอง', goal: 'แพ้ยา · เปิด Visit ยังไม่คัดกรอง', allergyThenVisit: true },
  { key: 'TORM-11-1', uatNo: 11, title: 'ข้อ 11 รายที่ 1: เปิด Visit ER ยังไม่คัดกรอง (มีเลขคิว)', goal: 'เปิด Visit ยังไม่คัดกรอง' },
  { key: 'TORM-11-2', uatNo: 11, title: 'ข้อ 11 รายที่ 2: เปิด Visit ER ยังไม่คัดกรอง (มีเลขคิว)', goal: 'เปิด Visit ยังไม่คัดกรอง' },
  { key: 'TORM-11-3', uatNo: 11, title: 'ข้อ 11 รายที่ 3: เปิด Visit ER ยังไม่คัดกรอง (มีเลขคิว)', goal: 'เปิด Visit ยังไม่คัดกรอง' },
  { key: 'TORM-Q1', prefix: 'SORT-', title: 'ชุดเรียงคิว Q1: ESI 3 + Suspect Fast Track Sepsis', goal: 'เรียงคิว อันดับ 1 (Fast Track)', triage: { ...ESI3, fastTrack: /Sepsis/ } },
  { key: 'TORM-Q2', prefix: 'SORT-', title: 'ชุดเรียงคิว Q2: ESI 2 MEWS สูง', goal: 'เรียงคิว อันดับ 2 (ESI 2 MEWS สูง)', triage: { level: 2, vitals: TOR_VITALS_HIGH_MEWS, gcs: GCS_FULL } },
  { key: 'TORM-Q3', prefix: 'SORT-', title: 'ชุดเรียงคิว Q3: ESI 2 MEWS ต่ำ', goal: 'เรียงคิว อันดับ 3 (ESI 2 MEWS ต่ำ)', triage: { level: 2, vitals: TOR_VITALS_NORMAL, gcs: GCS_FULL } },
  { key: 'TORM-Q4', prefix: 'SORT-', title: 'ชุดเรียงคิว Q4: ESI 4 มาก่อน (LOS ยาวกว่า)', goal: 'เรียงคิว อันดับ 4 (ESI 4 มาก่อน)', triage: ESI4 },
  { key: 'TORM-Q5', prefix: 'SORT-', title: 'ชุดเรียงคิว Q5: ESI 4 มาทีหลัง', goal: 'เรียงคิว อันดับ 5 (ESI 4 มาทีหลัง)', triage: ESI4 },
];

// ---------- TORM-HX คนไข้มีประวัติการรักษาครบ OPD + IPD + ER (ผู้ใช้สั่ง 9 พ.ย. 2026 · ยังไม่ได้รัน) ----------
// ผู้ใช้เลือก: IPD = Visit ER รอบแรก → Admit → AN → ลงเตียง SBHAUTO → Discharge ที่ IPD (คืนเตียง) → ปิด Visit
//             OPD = เปิด Visit + เช็คอิน + ปิด Visit · Timeline ER รอบ 2 = ทุก event แต่ Consult "ขอ" อย่างเดียว ไม่ตอบกลับ
// ลำดับ: ลงทะเบียน (ไม่เปิด Visit) → OPD → ER #1 (Admit) → IPD → ER #2 (Timeline ครบ → ลงนาม Discharge) → ปิด Visit ที่การเงิน
// ชื่อ "UAT HX-xx" · ทุก Visit ปิดหมด ไม่มี Visit ค้าง · สะดุดกลางทาง → TORM_RESUME=1 ทำต่อจากขั้นที่ค้าง (สถานะเก็บใน .cache/torm-hx-<ระบบ>.json)

interface HxState {
  patient?: NewPatient;
  hn?: string;
  opd?: { vn: string; en: string; clinic: string; doctor: string };
  er1?: ErVisit;
  an?: string;
  ward?: string;
  bed?: string;
  er2?: ErVisit;
  /** ขั้นที่ทำสำเร็จแล้ว (key ของ stage) */
  done: string[];
  /** สรุปที่จดลง created-patients.md */
  summary: string[];
}

const HX_FILE = path.join(__dirname, '..', '.cache', `torm-hx-${SYSTEM}.json`);
const HX_TIMEOUT = 60 * 60_000;
const HX_ADMISSION_METHOD = 'รับไว้รักษาต่อIPD';
const HX_DISCHARGE_METHOD = 'With Approval';
const HX_CONSULT = 'ขอปรึกษาอาการปวดท้องใต้ลิ้นปี่ (Mock TOR ประวัติครบ)';
const HX_CONSULT_DOCTOR = SYSTEM === 'dev-x' ? { search: 'มานะ', name: /ทดสอบ มานะ/ } : { search: 'เอื้อเฟื้อ', name: /วิชัย.*เอื้อเฟื้อ/ };
/** event ที่ Timeline ของ Visit ER รอบ 2 ต้องมี (ชื่อบนจอตาม SBH-1038) — ไม่รวม "Consult ตอบกลับแล้ว" ตามที่ผู้ใช้เลือก */
const HX_TIMELINE: Record<string, string> = {
  ER_VISIT_ARRIVED: 'เปิด ER Visit / ผู้ป่วยมาถึง',
  FIRST_TRIAGE: 'คัดกรองครั้งแรก',
  PHYSICIAN_TREATMENT_STARTED: 'แพทย์เริ่มการรักษา',
  PHYSICIAN_EXAM_COMPLETED: 'แพทย์ตรวจเสร็จสิ้น',
  ORDER_SENT: 'ส่ง Order',
  ER_REASSESSMENT: 'คัดกรองซ้ำ',
  CPR_STARTED: 'เริ่ม CPR',
  CPR_STOPPED: 'หยุด CPR',
  CONSULT_REQUESTED: 'ขอ Consult',
  DISPOSITION_DRAFT_SAVED: 'บันทึกร่างการจำหน่าย',
  DISPOSITION_COMPLETED: 'ลงนามการจำหน่าย',
};

function readHx(): HxState {
  if (!fs.existsSync(HX_FILE)) throw new Error(`TORM_RESUME: ไม่มีไฟล์สถานะ ${HX_FILE} — รันรอบแรกโดยไม่ใส่ TORM_RESUME`);
  return JSON.parse(fs.readFileSync(HX_FILE, 'utf8')) as HxState;
}

function saveHx(state: HxState) {
  fs.mkdirSync(path.dirname(HX_FILE), { recursive: true });
  fs.writeFileSync(HX_FILE, JSON.stringify(state, null, 2));
}

/** ปิด Visit ที่การเงิน · ระบบแจ้ง Uninvoiced = ชำระเงินสดก่อนแล้วปิดใหม่ (แบบเก็บกวาดของ SBH-2079) */
async function closeAtCashier(page: Page, hn: string, vn: string): Promise<string> {
  const once = () => closeVisitAtCashier(page, hn, vn);
  const closed = await once().catch(async (error: Error) => {
    if (!/Uninvoiced/.test(error.message)) throw error;
    await gotoCashierAccount(page, hn, vn);
    await payAllInCash(page);
    return once();
  });
  return closed.result === 'closed' ? `ปิด Visit ${vn} ที่การเงินแล้ว${closed.outstanding ? ` (ยอดค้าง ${closed.outstanding})` : ''}` : `Visit ${vn} ปิดอยู่ก่อนแล้ว`;
}

/** เปิด Visit ER สิทธิ UC ให้ HN เดิม → เปิดหน้า Visit รอฟอร์มคัดกรอง */
async function openErForHn(page: Page, hn: string): Promise<ErVisit> {
  await gotoErDashboard(page);
  const visit = await openErVisitForHn(page, hn);
  await dismissToast(page, 'สร้าง Visit สำเร็จ');
  await gotoVisit(page, visit);
  await waitTriageForm(page, visit);
  return visit;
}

/** เปิดแผง Disposition → เริ่มจำหน่าย + Improved + วิธีจำหน่าย → บันทึกฉบับร่าง (แบบ SBH-1038 TC-012) → คืนสถานะร่าง */
async function draftDisposition(page: Page, visit: ErVisit, method: string): Promise<string> {
  const main = page.getByRole('main');
  await gotoVisit(page, visit);
  await careMenu(page, 'Disposition', main.getByText('สรุปการจำหน่าย', { exact: true }).first());
  await main.getByText('สรุปการจำหน่าย', { exact: true }).first().click();
  await page.mouse.move(600, 600);
  const status = await draftDischarge(page, method);
  await chooseDispositionDiagnosis(page, 'K30').catch(() => undefined);
  return status;
}

/** เปิดแท็บ One Day Order แล้วส่งคำสั่ง (แบบ prepare) */
async function sendOrders(page: Page, visit: ErVisit, codes: string[]) {
  await gotoVisit(page, visit);
  await showOneDayOrder(page);
  await submitOrders(page, codes);
}

/** CPR Progression: กด Start CPR (Rhythm VF) · Save CPR Progress (PEA) · Stop CPR (Asystole) → คืนเวลาที่บันทึก */
async function cprEvent(page: Page, button: 'Start CPR' | 'Save CPR Progress' | 'Stop CPR'): Promise<string> {
  const form = await openCprForm(page);
  const rhythm = form.getByRole('button', { name: { 'Start CPR': 'VF', 'Save CPR Progress': 'PEA', 'Stop CPR': 'Asystole' }[button], exact: true });
  if (await rhythm.isVisible().catch(() => false)) await rhythm.click();
  const comment = form.getByRole('textbox', { name: /Add CPR comment/ });
  if (await comment.isVisible().catch(() => false)) await comment.fill(`${button} (Mock TOR ประวัติครบ)`);
  await expect(cprButton(form, button), `ต้องมีปุ่ม ${button}`).toBeVisible({ timeout: 30_000 });
  return (await saveCprEvent(page, form, button, button)).time;
}

async function prepareHistory(page: Page, browser: Browser) {
  test.setTimeout(HX_TIMEOUT);
  const key = 'TORM-HX';
  const play = new TorPlay(page, key);
  const authorization = trackAuthorization(page);
  const note = (t: string, d: string) => play.note(`${t}: ${d}`);
  console.log(`\n===== ${key} (${SYSTEM}) — ประวัติครบ OPD + IPD + ER · เริ่ม ${hhmm(new Date())} =====`);
  await gotoErDashboard(page);

  const st: HxState = RESUME ? readHx() : { done: [], summary: [] };
  if (!RESUME && fs.existsSync(HX_FILE)) console.log(`  ไฟล์สถานะรอบก่อนถูกเขียนทับ (รายเดิม: ${JSON.stringify(readHx().patient?.familyName ?? '-')}) — รอบนี้ลงทะเบียนผู้ป่วยใหม่`);
  st.patient ??= await nextMockPatient(page, authorization(), 'HX-');
  const patient = st.patient;
  const name = `${patient.firstName} ${patient.familyName}`;
  if (RESUME) console.log(`  ทำต่อ ${name} HN ${st.hn ?? '-'} · ทำแล้ว: ${st.done.join(', ') || '-'}`);
  saveHx(st);

  /** ทำ 1 ขั้น: ข้ามถ้าทำไว้แล้ว · พัง = หยุดทั้งเส้น (ขั้นถัดไปต้องใช้ผลขั้นนี้) ยกเว้น optional */
  const stage = async (id: string, title: string, body: () => Promise<string | void>, opts: { optional?: boolean } = {}) => {
    if (st.done.includes(id)) {
      console.log(`  – ข้าม (ทำไว้แล้ว): ${title}`);
      return;
    }
    const result = await play.step(title, async () => (await body()) ?? 'ok');
    if (result === undefined) {
      if (opts.optional) return;
      throw new Error(`${key}: ขั้น "${title}" ไม่สำเร็จ — หยุด · แก้แล้วทำต่อด้วย TORM_RESUME=1`);
    }
    if (result !== 'ok') st.summary.push(result);
    st.done.push(id);
    saveHx(st);
  };

  try {
    // ---------- ลงทะเบียน ----------
    await stage('register', `ลงทะเบียน ${name} ครบข้อมูล (เบอร์ · รูป · ที่อยู่) ไม่เปิด Visit`, async () => {
      const r = await registerFull(page, patient, { withoutVisit: true });
      st.hn = r.hn;
      noteFilled(play, 'ลงทะเบียน', r.filled, r.skipped);
      return `ลงทะเบียน HN ${r.hn}`;
    });
    const hn = st.hn!;
    console.log(`  ${key}: ${name} HN ${hn}`);

    // ---------- 1) ประวัติ OPD: เปิด Visit + เช็คอิน + ปิด Visit ----------
    await stage('opd-open', 'OPD: เปิด Visit Walk-in แผนกอายุรกรรม (แพทย์ตามราย D)', async () => {
      for (let round = 1; ; round++) {
        await gotoPatient(page, hn);
        try {
          st.opd = await openOpdVisit(page);
          break;
        } catch (error) {
          // ตารางสิทธิโหลดไม่ขึ้นเป็นบางครั้ง (ราย D) — ลองใหม่เฉพาะตอนระบบปฏิเสธการสร้าง
          if (round >= 3 || !/เปิด Visit OPD ไม่สำเร็จ/.test((error as Error).message)) throw error;
        }
      }
      return `OPD ${st.opd!.vn} ${st.opd!.clinic}`;
    });
    await stage('opd-checkin', 'OPD: ลงตารางแพทย์ (ถ้าเป็นคำขอ Walk-in) + เช็คอิน', async () => {
      const opd = st.opd!;
      if (!opd.doctor) {
        const s = await scheduleWalkInRequest(page, hn);
        opd.doctor = `${s.doctor} ${s.slot}`;
      }
      const queue = await checkInOpdVisit(page, { hn, vn: opd.vn, en: opd.en });
      return `เช็คอิน (${queue}) แพทย์ ${opd.doctor}`;
    });
    await stage('opd-close', 'OPD: ปิด Visit ที่การเงิน', () => closeAtCashier(page, hn, st.opd!.vn));

    // ---------- 2) ประวัติ IPD: ER รอบแรก → Admit → AN → ลงเตียง → Discharge IPD → ปิด Visit ----------
    await stage('er1-open', 'ER #1: เปิด Visit ER สิทธิ UC', async () => {
      st.er1 = await openErForHn(page, hn);
      return `ER #1 ${st.er1.vn} · ${st.er1.en}`;
    });
    const er1 = st.er1!;
    await stage('er1-triage', 'ER #1: คัดกรองครบทุก Section ESI 3 แล้วบันทึก', async () => {
      await gotoVisit(page, er1);
      const r = await fillTriageFull(page, ESI3);
      noteFilled(play, 'ER #1 คัดกรอง', r.filled, r.skipped);
      await saveTriageFull(page, er1, 'คัดกรอง ER #1');
      return `ER #1 ESI 3 โซน ${r.zone}`;
    });
    await stage('er1-note', 'ER #1: แพทย์บันทึก ER Physician Note (Diagnosis — R21)', async () => {
      await gotoVisit(page, er1);
      const r = await savePhysicianNoteFull(page);
      noteFilled(play, 'ER #1 Physician Note', r.filled, r.skipped);
      return `ER #1 Physician Note Dx ${r.dx}`;
    });
    await stage('er1-admit', 'ER #1: สร้าง Admit Order → ศูนย์จัดการเตียง สร้าง AN', async () => {
      await gotoVisit(page, er1);
      const r = await admitCreateAn(page, er1, authorization, note, 'ปวดท้องใต้ลิ้นปี่ อาการไม่ดีขึ้น ต้องนอนโรงพยาบาล (Mock TOR ประวัติครบ)');
      st.an = r.an;
      st.ward = r.ward;
      return `AN ${r.an} หอ ${r.ward}`;
    });
    await stage('er1-dispo', `ER #1: Disposition ${HX_ADMISSION_METHOD} → บันทึกฉบับร่าง → ลงนาม`, async () => {
      await draftDisposition(page, er1, HX_ADMISSION_METHOD);
      await signDisposition(page);
      return `ER #1 ลงนาม Disposition ${HX_ADMISSION_METHOD}`;
    });
    await stage('ipd-bed', 'IPD: รับผู้ป่วยลงเตียง SBHAUTO (R97)', async () => {
      st.bed = await putToBed(page, er1, st.ward!, note);
      return `ลงเตียง ${st.bed}`;
    });
    await stage('ipd-discharge', 'IPD: Discharge ที่หอผู้ป่วย (คืนเตียง)', () => ipdDischarge(page, hn, st.ward!));
    await stage('er1-close', 'ER #1: ปิด Visit ที่การเงิน', () => closeAtCashier(page, hn, er1.vn));

    // ---------- 3) ER รอบ 2: Timeline ทุกขั้น เปิด Visit → ลงนาม Discharge → ปิด Visit ----------
    await stage('er2-open', 'ER #2: เปิด Visit ER สิทธิ UC (event เปิด ER Visit)', async () => {
      st.er2 = await openErForHn(page, hn);
      return `ER #2 ${st.er2.vn} · ${st.er2.en}`;
    });
    const er2 = st.er2!;
    await stage('er2-triage', 'ER #2: คัดกรองครบทุก Section ESI 3 (event คัดกรองครั้งแรก)', async () => {
      await gotoVisit(page, er2);
      const r = await fillTriageFull(page, ESI3);
      noteFilled(play, 'ER #2 คัดกรอง', r.filled, r.skipped);
      await saveTriageFull(page, er2, 'คัดกรอง ER #2');
      return `ER #2 ESI 3 โซน ${r.zone}`;
    });
    await stage('er2-note', 'ER #2: ER Physician Note (event แพทย์เริ่มการรักษา + แพทย์ตรวจเสร็จสิ้น)', async () => {
      await gotoVisit(page, er2);
      const r = await savePhysicianNoteFull(page);
      noteFilled(play, 'ER #2 Physician Note', r.filled, r.skipped);
      return `ER #2 Physician Note Dx ${r.dx}`;
    });
    await stage('er2-order', `ER #2: ส่ง Order ${TOR_ORDER_CODES.lab} (event ส่ง Order)`, async () => {
      await sendOrders(page, er2, [TOR_ORDER_CODES.lab]);
      return `ER #2 Order ${TOR_ORDER_CODES.lab}`;
    });
    await stage('er2-retriage', 'ER #2: คัดกรองซ้ำ ESI 2 อาการทรุด (event คัดกรองซ้ำ)', async () => {
      const main = page.getByRole('main');
      await gotoVisit(page, er2);
      const redo = main.getByRole('button', { name: /คัดกรองซ้ำ$/ }).filter({ visible: true }).first();
      await expect(redo).toBeVisible({ timeout: 60_000 });
      await redo.scrollIntoViewIfNeeded();
      await redo.click();
      await expect(main.getByText('การคัดกรองครั้งใหม่').first(), 'ต้องเปิดฟอร์ม "การคัดกรองครั้งใหม่"').toBeVisible({ timeout: 60_000 });
      const r = await fillTriageFull(page, { level: 2, vitals: TOR_VITALS_HIGH_MEWS, gcs: GCS_FULL, chiefComplaint: false, illness: 'อาการทรุดลงระหว่างรอตรวจ หายใจเร็ว ความดันต่ำ (Mock TOR ประวัติครบ)' });
      noteFilled(play, 'ER #2 คัดกรองซ้ำ', r.filled, r.skipped);
      await saveTriageFull(page, er2, 'บันทึกคัดกรองซ้ำ ER #2');
      return `ER #2 คัดกรองซ้ำ ESI 2 โซน ${r.zone}`;
    });
    await stage('er2-cpr', 'ER #2: CPR Start (VF) → รอ 1 นาที → Stop (event เริ่ม / หยุด CPR)', async () => {
      await gotoVisit(page, er2);
      const start = await cprEvent(page, 'Start CPR');
      await page.waitForTimeout(60_000);
      const stop = await cprEvent(page, 'Stop CPR');
      return `ER #2 CPR ${start} → ${stop}`;
    });
    await stage('er2-consult', 'ER #2: ขอ Consult จากหน้าต่างบัญชี Doctor (event ขอ Consult · ไม่ตอบกลับ)', async () => {
      const doctorPage = await openPatientAs(browser, 'Doctor', er2.hn, er2);
      try {
        const target = await requestConsult(doctorPage, HX_CONSULT, { doctor: HX_CONSULT_DOCTOR });
        return `ER #2 ขอ Consult → ${target} (ยังไม่ตอบ)`;
      } finally {
        await doctorPage.context().close().catch(() => undefined);
      }
    });
    await stage('er2-draft', `ER #2: Disposition ${HX_DISCHARGE_METHOD} → บันทึกฉบับร่าง (event บันทึกร่างการจำหน่าย)`, async () => {
      const status = await draftDisposition(page, er2, HX_DISCHARGE_METHOD);
      return `ER #2 ร่างการจำหน่าย (${status || '-'})`;
    });
    await stage('er2-sign', 'ER #2: ลงนาม Disposition Discharge (event ลงนามการจำหน่าย)', async () => {
      const main = page.getByRole('main');
      if (!(await page.getByTestId('er-disposition-finalize').isVisible().catch(() => false))) {
        await gotoVisit(page, er2);
        await careMenu(page, 'Disposition', main.getByText('สรุปการจำหน่าย', { exact: true }).first());
      }
      await signDisposition(page);
      return `ER #2 ลงนาม Discharge ${HX_DISCHARGE_METHOD}`;
    });
    await stage(
      'er2-timeline',
      'ER #2: Treatment Timeline มี event ครบ (อ่าน API)',
      async () => {
        const events = await fetchTreatmentTimeline(page, authorization(), er2);
        const types = new Set(events.map((e) => e.type));
        play.note(`Timeline ${events.length} event: ${events.map((e) => `${hhmm(new Date(e.occurredAt))} ${HX_TIMELINE[e.type] ?? e.type}`).join(' → ')}`);
        const missing = Object.keys(HX_TIMELINE).filter((t) => !types.has(t)).map((t) => HX_TIMELINE[t]);
        expect(missing, 'Timeline ของ ER #2 ต้องมี event ครบ').toEqual([]);
        return `Timeline ER #2 ครบ ${Object.keys(HX_TIMELINE).length} ชนิด (${events.length} event)`;
      },
      { optional: true },
    );
    await stage('er2-close', 'ER #2: ปิด Visit ที่การเงิน (ไม่มี Visit ค้าง)', async () => {
      const closed = await closeAtCashier(page, hn, er2.vn);
      const after = await fetchTreatmentTimeline(page, authorization(), er2).catch(() => []);
      const extra = after.filter((e) => !(e.type in HX_TIMELINE)).map((e) => e.type);
      if (extra.length) play.note(`Timeline หลังปิด Visit มี event อื่น: ${[...new Set(extra)].join(', ')}`);
      return closed;
    });
  } finally {
    if (st.hn) {
      const failed = play.results.filter((r) => !r.ok).map((r) => r.title);
      const ids = st.er2 ?? st.er1 ?? { hn: st.hn };
      const state = `${RESUME ? '(ทำต่อ TORM_RESUME) ' : ''}${st.summary.join(' · ') || '-'}${play.notes.length ? ` ‖ ข้อสังเกต: ${play.notes.join(' · ')}` : ''}${failed.length ? ` ‖ ไม่สำเร็จ: ${failed.join(' · ')}` : ''}`;
      recordMockPatient('TOR-M HX', patient, ids, state);
    }
    play.finish();
  }
  const failed = play.results.filter((r) => !r.ok);
  expect(failed.map((f) => `${f.title} — ${f.detail ?? ''}`), `${key}: ขั้นที่เตรียมไม่สำเร็จ`).toEqual([]);
}

// ---------- TORM-HX-ER3 Visit ER ใหม่ของคนไข้ HX ตาม Timeline ที่ผู้ใช้กำหนด (9 พ.ย. 2026) ----------
// ผู้ใช้สั่ง: "6904931 เปิด Visit ER โดยจะ Mock Data Time line ดังนี้ Triage --> เริ่มรักษา --> Retriage --> ทำ CPR --> บันทึก CPR --> หยุด CPR --> สั่ง Order --> Disposition"
// เปิด Visit → คัดกรอง ESI 3 → ER Physician Note (เริ่มรักษา · มี Dx R21) → คัดกรองซ้ำ ESI 2 → Start CPR → Save CPR Progress → Stop CPR → Order LAB → Disposition With Approval ร่าง + ลงนาม
// ไม่ปิด Visit ที่การเงิน (ผู้ใช้ไม่ได้สั่ง) · เว้น ~1 นาทีระหว่างขั้น ให้แต่ละ event บน Timeline คนละนาที เรียงตามลำดับชัด (HXT_GAP_SEC)
// HN = TORM_HX_HN (ตั้งต้น HN ของ TORM-HX ใน .cache/torm-hx-<ระบบ>.json) · พังกลางทาง TORM_RESUME=1 ทำต่อ (สถานะ .cache/torm-hx-er3-<ระบบ>.json)

const HXT_FILE = path.join(__dirname, '..', '.cache', `torm-hx-er3-${SYSTEM}.json`);
const HXT_GAP = Number(process.env.HXT_GAP_SEC ?? 60) * 1000;
/** ลำดับ event ที่ควรเห็นบน Timeline ตามที่ผู้ใช้กำหนด (ไม่รวม event ที่ระบบลงเองระหว่างทาง เช่น แพทย์ตรวจเสร็จสิ้น / บันทึกร่าง) */
const HXT_ORDER = ['ER_VISIT_ARRIVED', 'FIRST_TRIAGE', 'PHYSICIAN_TREATMENT_STARTED', 'ER_REASSESSMENT', 'CPR_STARTED', 'CPR_STOPPED', 'ORDER_SENT', 'DISPOSITION_COMPLETED'];

async function prepareHxTimeline(page: Page) {
  test.setTimeout(HX_TIMEOUT);
  const key = 'TORM-HX-ER3';
  const play = new TorPlay(page, key);
  const authorization = trackAuthorization(page);
  const hn = process.env.TORM_HX_HN ?? (fs.existsSync(HX_FILE) ? (JSON.parse(fs.readFileSync(HX_FILE, 'utf8')) as HxState).hn : undefined);
  if (!hn) throw new Error('ไม่รู้ HN ของคนไข้ HX — ใส่ TORM_HX_HN=<HN>');
  const hx = fs.existsSync(HX_FILE) ? (JSON.parse(fs.readFileSync(HX_FILE, 'utf8')) as HxState) : undefined;
  const patient: NewPatient = hx?.hn === hn && hx.patient ? hx.patient : { citizenId: '-', firstName: 'HN', familyName: hn, gender: 'ชาย', birthDate: '-' };
  const st: { hn: string; visit?: ErVisit; done: string[]; summary: string[] } = RESUME && fs.existsSync(HXT_FILE) ? JSON.parse(fs.readFileSync(HXT_FILE, 'utf8')) : { hn, done: [], summary: [] };
  const save = () => {
    fs.mkdirSync(path.dirname(HXT_FILE), { recursive: true });
    fs.writeFileSync(HXT_FILE, JSON.stringify(st, null, 2));
  };
  console.log(`\n===== ${key} (${SYSTEM}) — ${patient.firstName} ${patient.familyName} HN ${hn} · Visit ER ใหม่ตาม Timeline · เริ่ม ${hhmm(new Date())} =====`);
  if (RESUME) console.log(`  ทำต่อ · ทำแล้ว: ${st.done.join(', ') || '-'}`);
  await gotoErDashboard(page);
  save();

  let first = true;
  const stage = async (id: string, title: string, body: () => Promise<string | void>, opts: { optional?: boolean } = {}) => {
    if (st.done.includes(id)) return console.log(`  – ข้าม (ทำไว้แล้ว): ${title}`);
    if (!first && !opts.optional) await page.waitForTimeout(HXT_GAP);
    first = false;
    const result = await play.step(title, async () => (await body()) ?? 'ok');
    if (result === undefined) {
      if (opts.optional) return;
      throw new Error(`${key}: ขั้น "${title}" ไม่สำเร็จ — หยุด (Visit ยังเปิดอยู่) · แก้แล้วทำต่อด้วย TORM_RESUME=1`);
    }
    if (result !== 'ok') st.summary.push(result);
    st.done.push(id);
    save();
  };

  try {
    await stage('open', 'เปิด Visit ER สิทธิ UC', async () => {
      st.visit = await openErForHn(page, hn);
      return `Visit ER ${st.visit.vn} · ${st.visit.en}`;
    });
    const visit = st.visit!;
    await stage('triage', '1. Triage: คัดกรองครบทุก Section ESI 3 แล้วบันทึก', async () => {
      await gotoVisit(page, visit);
      const r = await fillTriageFull(page, ESI3);
      noteFilled(play, 'คัดกรอง', r.filled, r.skipped);
      await saveTriageFull(page, visit, 'คัดกรอง HX-ER3');
      return `Triage ESI 3 โซน ${r.zone}`;
    });
    await stage('treat', '2. เริ่มรักษา: แพทย์บันทึก ER Physician Note (Dx — R21)', async () => {
      await gotoVisit(page, visit);
      const r = await savePhysicianNoteFull(page);
      noteFilled(play, 'ER Physician Note', r.filled, r.skipped);
      return `เริ่มรักษา (Physician Note Dx ${r.dx})`;
    });
    await stage('retriage', '3. Retriage: คัดกรองซ้ำ ESI 2 อาการทรุด', async () => {
      const main = page.getByRole('main');
      await gotoVisit(page, visit);
      const redo = main.getByRole('button', { name: /คัดกรองซ้ำ$/ }).filter({ visible: true }).first();
      await expect(redo).toBeVisible({ timeout: 60_000 });
      await redo.scrollIntoViewIfNeeded();
      await redo.click();
      await expect(main.getByText('การคัดกรองครั้งใหม่').first(), 'ต้องเปิดฟอร์ม "การคัดกรองครั้งใหม่"').toBeVisible({ timeout: 60_000 });
      const r = await fillTriageFull(page, { level: 2, vitals: TOR_VITALS_HIGH_MEWS, gcs: GCS_FULL, chiefComplaint: false, illness: 'อาการทรุดลง หายใจเร็ว ความดันต่ำ (Mock Timeline HX)' });
      noteFilled(play, 'คัดกรองซ้ำ', r.filled, r.skipped);
      await saveTriageFull(page, visit, 'บันทึกคัดกรองซ้ำ HX-ER3');
      return `Retriage ESI 2 โซน ${r.zone}`;
    });
    await stage('cpr-start', '4. ทำ CPR: Start CPR (Rhythm VF)', async () => {
      await gotoVisit(page, visit);
      return `Start CPR ${await cprEvent(page, 'Start CPR')}`;
    });
    await stage('cpr-save', '5. บันทึก CPR: Save CPR Progress (Rhythm PEA)', async () => `บันทึก CPR ${await cprEvent(page, 'Save CPR Progress')}`);
    await stage('cpr-stop', '6. หยุด CPR: Stop CPR (Rhythm Asystole)', async () => `Stop CPR ${await cprEvent(page, 'Stop CPR')}`);
    await stage('order', `7. สั่ง Order ${TOR_ORDER_CODES.lab} แล้วส่งคำสั่ง`, async () => {
      await sendOrders(page, visit, [TOR_ORDER_CODES.lab]);
      return `Order ${TOR_ORDER_CODES.lab}`;
    });
    await stage('dispo', `8. Disposition: ${HX_DISCHARGE_METHOD} → บันทึกฉบับร่าง → ลงนาม`, async () => {
      await draftDisposition(page, visit, HX_DISCHARGE_METHOD);
      await signDisposition(page);
      return `Disposition ลงนาม ${HX_DISCHARGE_METHOD}`;
    });
    await stage(
      'timeline',
      'ตรวจ Treatment Timeline (อ่าน API) — event เรียงตามลำดับที่กำหนด',
      async () => {
        const events = await fetchTreatmentTimeline(page, authorization(), visit);
        const sorted = [...events].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
        play.note(`Timeline ${events.length} event: ${sorted.map((e) => `${hhmm(new Date(e.occurredAt))} ${HX_TIMELINE[e.type] ?? e.type}`).join(' → ')}`);
        const got = sorted.map((e) => e.type).filter((t) => HXT_ORDER.includes(t));
        const firstOf = HXT_ORDER.map((t) => got.indexOf(t));
        const missing = HXT_ORDER.filter((_, i) => firstOf[i] < 0).map((t) => HX_TIMELINE[t] ?? t);
        expect(missing, 'Timeline ต้องมี event ครบตามลำดับที่กำหนด').toEqual([]);
        expect(firstOf, `ลำดับบน Timeline ต้องเป็น ${HXT_ORDER.map((t) => HX_TIMELINE[t] ?? t).join(' → ')}`).toEqual([...firstOf].sort((a, b) => a - b));
        return `Timeline เรียงครบ ${HXT_ORDER.length} ขั้นตามที่กำหนด`;
      },
      { optional: true },
    );
  } finally {
    const failed = play.results.filter((r) => !r.ok).map((r) => r.title);
    const state = `${RESUME ? '(ทำต่อ TORM_RESUME) ' : ''}Visit ER ใหม่ตาม Timeline: ${st.summary.join(' · ') || '-'} · ยังไม่ปิด Visit${play.notes.length ? ` ‖ ข้อสังเกต: ${play.notes.join(' · ')}` : ''}${failed.length ? ` ‖ ไม่สำเร็จ: ${failed.join(' · ')}` : ''}`;
    recordMockPatient('TOR-M HX-ER3', patient, st.visit ?? { hn }, state);
    play.finish();
  }
  const failed = play.results.filter((r) => !r.ok);
  expect(failed.map((f) => `${f.title} — ${f.detail ?? ''}`), `${key}: ขั้นที่เตรียมไม่สำเร็จ`).toEqual([]);
}

// ---------- TORM-REAL คนไข้ชื่อเหมือนจริง (ผู้ใช้สั่ง 9 พ.ย. 2026 · SBH Prod) ----------
// "Mock Data คนไข้ที่มี ชื่อเหมือนคนไข้จริง รูป + แพ้ยา + U/D 2 โรค + ข้อมูลเหมือนจริงไว้ 1 คน" → ผู้ใช้เลือก: ชื่อสมมติที่ Claude ตั้ง · HT + DM · แพ้ Amoxicillin · ค้าง Visit ER (คัดกรองแล้ว)
// ลงทะเบียน (ไม่เปิด Visit) → แพ้ยา Amoxicillin (ไม่เจอใช้ paracetamol) → เปิด Visit ER สิทธิ UC → คัดกรอง ESI 3 + U/D 2 โรค · ข้อมูลไม่มีคำว่า UAT
// ชื่อไม่ขึ้นต้น UAT → สคริปต์ปิด Visit กลุ่ม uat-er ไม่เก็บกวาดให้ (ดู HN ใน created-patients.md ป้าย "TOR-M REAL")
// ค้นชื่อเต็มในระบบก่อน ซ้ำ = ใช้ชื่อถัดไป · พังกลางทาง TORM_RESUME=1 ทำต่อ (สถานะ .cache/torm-real-<ระบบ>.json)

interface RealProfile {
  /** tag / ป้าย created-patients.md "TOR-M <key ตัด TORM->" */
  key: string;
  title: string;
  /** ชื่อสมมติที่จะลอง ตามลำดับ — ซ้ำในระบบ = ข้าม */
  names: Omit<NewPatient, 'citizenId'>[];
  contact: typeof TOR_CONTACT;
  /** ยาที่แพ้ (คำค้น) · ค้นไม่เจอใช้ paracetamol */
  allergy: string;
  ud: string[];
  triage: TriageFull;
  /** ทำต่อครบทุกขั้นหลังคัดกรอง จนลงนาม Disposition (ไม่ปิด Visit ที่การเงิน) */
  /** กรอกฟอร์ม Trauma Detail For Pher Plus (หน้าต่าง Nurse) หลังคัดกรอง — เปิดฟอร์มครั้งเดียวจนบันทึก (เปิดแล้วไม่บันทึก = group ว่างค้าง ลบไม่ได้) */
  pher?: 'self-fall' | 'pickup';
  full?: {
    /** รหัส ICD ใน ER Physician Note (ค้นไม่เจอใช้ K30 แล้วจดข้อสังเกต) */
    dx: string;
    noteIllness: string;
    retriage: TriageFull;
    consult: { clinic: string; problem: string };
    disposition: string;
    /** ข้อความ S O A P ของ Doctor Progress Note หลัง CPR (ไม่ใส่ = ข้อความชุด UAT เดิม) */
    soap?: [string, string, string, string];
  };
}

const REAL_PROFILES: RealProfile[] = [
  {
    key: 'TORM-REAL',
    title: 'คนไข้ชื่อเหมือนจริง: รูป + แพ้ Amoxicillin + U/D HT + DM + ค้าง Visit ER (คัดกรองแล้ว)',
    names: [
      { firstName: 'สมพงษ์', familyName: 'วงศ์ประเสริฐกุล', gender: 'ชาย', birthDate: '12/03/1964' },
      { firstName: 'บุญเลิศ', familyName: 'แก้วมณีรัตน์', gender: 'ชาย', birthDate: '05/07/1962' },
      { firstName: 'สมศรี', familyName: 'ทองประเสริฐสุข', gender: 'หญิง', birthDate: '21/11/1960' },
    ],
    contact: {
      houseNo: '45/2',
      subDistrict: 'ปากเพรียว',
      extra: [
        [/moo|villageNo/i, '3'],
        [/village(Name)?$|building/i, 'หมู่บ้านสุขสันต์'],
        [/soi|alley|lane/i, 'ซอยเทศบาล 5'],
        [/road|street/i, 'ถนนพหลโยธิน'],
      ],
    },
    allergy: 'amoxicillin',
    ud: ['Hypertension', 'Type 2 diabetes mellitus'],
    triage: {
      level: 3,
      vitals: { systolic: '168', diastolic: '96', pr: '92', rr: '20', temp: '36.8', spo2: '97', painScore: '3' },
      gcs: GCS_FULL,
      transporter: 'นางสมใจ (ภรรยา)',
      illness: 'เวียนศีรษะ อ่อนเพลีย 1 วันก่อนมา ปลายมือปลายเท้าชา รับประทานยาความดันและเบาหวานไม่สม่ำเสมอ ไม่มีไข้ ไม่มีแขนขาอ่อนแรง',
    },
  },
  // ผู้ใช้สั่ง 9 พ.ย. 2026 "Mock คนไข้แบบ สมพง อีกคนขอเป็น Trauma อีกคน" — แบบเดียวกันแต่ประเภทฉุกเฉิน Trauma (อุบัติเหตุจักรยานยนต์ · EMS นำส่ง)
  {
    key: 'TORM-REAL-TRAUMA',
    title: 'คนไข้ชื่อเหมือนจริง Trauma: รูป + แพ้ Ibuprofen + U/D HT + Dyslipidemia + EMS นำส่ง + ค้าง Visit ER (คัดกรองแล้ว)',
    names: [
      // 9 พ.ย. 12:15 ผู้ใช้สั่ง "Mock Data คนไข้ Trauma ให้ใหม่หน่อยทั้ง 2 คน … กรอกข้อมูลใน Form Trauma Detail For Pher Plus" → ชื่อใหม่ขึ้นก่อน (ธนากร ใช้แล้ว HN 6904939)
      { firstName: 'วีรพงษ์', familyName: 'จันทร์หอมกุล', gender: 'ชาย', birthDate: '02/02/1979' },
      { firstName: 'ธนากร', familyName: 'ศรีวงษ์ทอง', gender: 'ชาย', birthDate: '18/08/1981' },
      { firstName: 'วีรพงษ์', familyName: 'จันทร์หอมกุล', gender: 'ชาย', birthDate: '02/02/1979' },
      { firstName: 'ประเสริฐ', familyName: 'บุญมาวงศ์ทอง', gender: 'ชาย', birthDate: '27/06/1983' },
      { firstName: 'อดิศักดิ์', familyName: 'คงสมบูรณ์ศรี', gender: 'ชาย', birthDate: '15/09/1985' },
    ],
    contact: {
      houseNo: '128/7',
      subDistrict: 'ตะกุด',
      extra: [
        [/moo|villageNo/i, '5'],
        [/village(Name)?$|building/i, 'หมู่บ้านร่มเย็น'],
        [/soi|alley|lane/i, 'ซอยสุดบรรทัด 12'],
        [/road|street/i, 'ถนนสุดบรรทัด'],
      ],
    },
    allergy: 'ibuprofen',
    pher: 'self-fall',
    ud: ['Hypertension', 'Hyperlipidemia'],
    triage: {
      level: 3,
      vitals: { systolic: '142', diastolic: '88', pr: '108', rr: '22', temp: '36.9', spo2: '98', painScore: '7' },
      gcs: GCS_FULL,
      trauma: true,
      arrival: 'EMS',
      transporter: 'หน่วยกู้ชีพเทศบาลเมืองสระบุรี',
      preHospital: 'รับจากจุดเกิดเหตุถนนสุดบรรทัด ขับจักรยานยนต์ล้มเอง สวมหมวกกันน็อก ไม่สลบ ใส่เฝือกชั่วคราวข้อมือซ้าย BP 140/90 PR 110 ระหว่างนำส่งรู้สึกตัวดี',
      chiefComplaint: 'ปวดแขน',
      illness: 'ขับรถจักรยานยนต์ล้มเอง 30 นาทีก่อนมา สวมหมวกกันน็อก ไม่สลบ ปวดบวมข้อมือซ้าย ผิดรูปเล็กน้อย แผลถลอกแขนและเข่าซ้าย ไม่มีปวดศีรษะ ไม่อาเจียน',
    },
  },
  // ผู้ใช้สั่ง 9 พ.ย. 2026 "ขอคนไข้ 1 คนเป็น Trauma กรอกข้อมูลครบเหมือนจริงไปจนถึง Disposition แต่ยังไม่ต้องปิด Visit ที่การเงิน สั่ง Order CPR ทุกอย่างด้วย"
  // → ผู้ใช้เลือก: คนไข้ใหม่ · Disposition กลับบ้าน With Approval + ลงนาม · Order ครบ 4 ประเภท · + คัดกรองซ้ำ · Progress Note · ขอ Consult ศัลยแพทย์ · รับงานพยาบาล
  {
    key: 'TORM-REAL-FULL',
    title: 'คนไข้ชื่อเหมือนจริง Trauma ครบทุกขั้น: คัดกรอง → Note → Order 4 ประเภท → รับงานพยาบาล → คัดกรองซ้ำ → CPR → Progress Note → Consult → Disposition ลงนาม (ไม่ปิด Visit)',
    names: [
      { firstName: 'กิตติพงษ์', familyName: 'ทองสุขเจริญวงศ์', gender: 'ชาย', birthDate: '14/01/1984' },
      { firstName: 'อนุชา', familyName: 'พรหมสุวรรณศรี', gender: 'ชาย', birthDate: '09/09/1986' },
      { firstName: 'กิตติพงษ์', familyName: 'ทองสุขเจริญวงศ์', gender: 'ชาย', birthDate: '14/01/1984' },
      { firstName: 'ณัฐวุฒิ', familyName: 'แสงอรุณรุ่งโรจน์', gender: 'ชาย', birthDate: '30/04/1990' },
      { firstName: 'ภานุวัฒน์', familyName: 'ศรีสวัสดิ์มงคล', gender: 'ชาย', birthDate: '12/02/1992' },
      { firstName: 'ศุภชัย', familyName: 'ทองแสงอรุณวงศ์', gender: 'ชาย', birthDate: '19/07/1987' },
      { firstName: 'เอกชัย', familyName: 'บุญรอดสวัสดิ์กุล', gender: 'ชาย', birthDate: '08/03/1983' },
    ],
    contact: {
      houseNo: '77/15',
      subDistrict: 'ดาวเรือง',
      extra: [
        [/moo|villageNo/i, '2'],
        [/village(Name)?$|building/i, 'หมู่บ้านพฤกษาวิลล์'],
        [/soi|alley|lane/i, 'ซอยมิตรภาพ 8'],
        [/road|street/i, 'ถนนมิตรภาพ'],
      ],
    },
    allergy: 'diclofenac',
    pher: 'pickup',
    ud: ['Type 2 diabetes mellitus', 'Hyperlipidemia'],
    triage: {
      level: 2,
      vitals: { systolic: '96', diastolic: '60', pr: '124', rr: '26', temp: '36.5', spo2: '93', painScore: '8' },
      gcs: [3, 4, 5],
      trauma: true,
      arrival: 'EMS',
      transporter: 'หน่วยกู้ชีพเทศบาลเมืองสระบุรี',
      preHospital: 'รถจักรยานยนต์ชนรถกระบะบนถนนมิตรภาพ ไม่สวมหมวกกันน็อก หมดสติชั่วขณะ ที่เกิดเหตุ BP 100/60 PR 120 ใส่ Collar + Long spinal board ให้ O2 mask',
      chiefComplaint: 'ปวดขา',
      illness: 'ขับรถจักรยานยนต์ชนรถกระบะ 40 นาทีก่อนมา ไม่สวมหมวกกันน็อก หมดสติชั่วขณะ ปวดศีรษะ อาเจียน 1 ครั้ง ปวดบวมต้นขาขวาผิดรูป แผลฉีกขาดหน้าผาก',
      weight: '72',
      height: '170',
    },
    full: {
      dx: 'S06.0',
      noteIllness: 'อุบัติเหตุจักรยานยนต์ชนรถกระบะ ไม่สวมหมวกกันน็อก หมดสติชั่วขณะ ปวดศีรษะ อาเจียน ต้นขาขวาบวมผิดรูป สงสัย Fracture femur ขวา แผลฉีกขาดหน้าผาก 3 ซม.',
      retriage: {
        level: 1,
        vitals: TOR_VITALS_CRITICAL,
        gcs: GCS_COMA,
        trauma: true,
        chiefComplaint: false,
        illness: 'ระหว่างรอผล CT ซึมลง หมดสติ คลำชีพจร Carotid ไม่ได้ เริ่ม CPR',
        zone: /Resuscitation/,
        underlying: '',
      },
      soap: [
        'หลัง CPR ได้ ROSC ยังซึม ปลุกตื่นลืมตาเมื่อเรียก',
        'BP 100/62 PR 112 SpO2 95% on O2 GCS E3V3M5 ขาขวาบวมผิดรูป ใส่เฝือกชั่วคราวแล้ว',
        'Multiple trauma: Head injury (S06.0) + Closed fracture right leg s/p cardiac arrest ROSC',
        'Monitor neuro signs ทุก 1 ชม. รอผล CT brain รอ Consult ศัลยแพทย์',
      ],
      consult: { clinic: 'ศัลยกรรม', problem: 'ขอปรึกษาศัลยแพทย์: Multiple trauma จากอุบัติเหตุจักรยานยนต์ หลัง CPR ได้ ROSC สงสัย Head injury + Fracture femur ขวา' },
      disposition: 'With Approval',
    },
  },
  // ผู้ใช้สั่ง 16 พ.ย. 2026 "คนไข้ Trauma / Non-Trauma ข้อมูลครบ ชื่อเสมือนจริง สั่ง Order และ Discharge แล้ว" → ผู้ใช้เลือก
  // Trauma 1 + Non-Trauma 1 · จบที่ลงนาม Disposition ไม่ปิด Visit — Trauma ใช้ TORM-REAL-FULL · Non-Trauma = โปรไฟล์นี้ (ขั้นเดียวกัน)
  {
    key: 'TORM-REAL-FULL-NT',
    title: 'คนไข้ชื่อเหมือนจริง Non-Trauma ครบทุกขั้น: คัดกรอง STEMI → Note → Order 4 ประเภท → รับงานพยาบาล → คัดกรองซ้ำ → CPR → Progress Note → Consult → ลงนาม Disposition (ค้าง Visit)',
    names: [
      { firstName: 'วิรัตน์', familyName: 'ชัยมงคลวัฒนา', gender: 'ชาย', birthDate: '23/06/1961' },
      { firstName: 'ประยูร', familyName: 'แก้วประเสริฐศักดิ์', gender: 'ชาย', birthDate: '11/12/1958' },
      { firstName: 'สุนทร', familyName: 'ศรีบุญเรืองชัย', gender: 'ชาย', birthDate: '04/04/1963' },
    ],
    contact: {
      houseNo: '19/4',
      subDistrict: 'ตลิ่งชัน',
      extra: [
        [/moo|villageNo/i, '4'],
        [/village(Name)?$|building/i, 'หมู่บ้านเพชรสระบุรี'],
        [/soi|alley|lane/i, 'ซอยสวนพริกไทย 3'],
        [/road|street/i, 'ถนนสวนพริกไทย'],
      ],
    },
    allergy: 'amoxicillin',
    ud: ['Hypertension', 'Type 2 diabetes mellitus', 'Hyperlipidemia'],
    triage: {
      level: 2,
      vitals: { systolic: '152', diastolic: '94', pr: '106', rr: '22', temp: '36.7', spo2: '95', painScore: '8' },
      gcs: GCS_FULL,
      fastTrack: /STEMI/i,
      transporter: 'นางวันเพ็ญ (ภรรยา)',
      illness: 'เจ็บแน่นหน้าอกด้านซ้ายร้าวไปแขนซ้ายและกราม เหงื่อออก ใจสั่น คลื่นไส้ 1 ชั่วโมงก่อนมา เป็นต่อเนื่องไม่หายเมื่อพัก สูบบุหรี่วันละ 10 มวน',
      weight: '78',
      height: '168',
    },
    full: {
      dx: 'I21.0',
      noteIllness: 'เจ็บแน่นหน้าอกซ้ายร้าวไปแขนซ้ายและกราม 1 ชั่วโมงก่อนมา เหงื่อออก EKG ST elevation V1-V4 สงสัย Acute anterior STEMI ให้ Aspirin 300 mg เคี้ยว Clopidogrel 600 mg แจ้งทีม Cardio',
      retriage: {
        level: 1,
        vitals: TOR_VITALS_CRITICAL,
        gcs: GCS_COMA,
        chiefComplaint: false,
        illness: 'ระหว่างรอทีม Cardio Monitor ขึ้น VF หมดสติ คลำชีพจร Carotid ไม่ได้ เริ่ม CPR',
        zone: /Resuscitation/,
        underlying: '',
      },
      consult: { clinic: 'อายุรกรรม', problem: 'ขอปรึกษาอายุรแพทย์หัวใจ: Acute anterior STEMI หลัง CPR (VF) ได้ ROSC พิจารณา Primary PCI / ยาละลายลิ่มเลือด' },
      disposition: 'With Approval',
      soap: [
        'หลัง CPR ได้ ROSC ผู้ป่วยเริ่มรู้สึกตัว ยังเจ็บแน่นหน้าอก',
        'BP 104/66 PR 98 SpO2 96% on O2 EKG ST elevation V1-V4 คงเดิม',
        'Acute anterior STEMI s/p cardiac arrest (VF) ROSC',
        'Monitor EKG ต่อเนื่อง รอ Consult อายุรแพทย์หัวใจ เตรียมส่ง Cath lab',
      ],
    },
  },
];

// ---------- ชื่อเสมือนจริง (ผู้ใช้สั่ง 16 พ.ย. 2026: ชุดเรียงคิว Q1–Q5 · HX · MC · OPD ใช้ชื่อเสมือนจริง) ----------
// ชื่อสมมติทั้งหมด — ก่อนใช้ค้นในระบบก่อน ชื่อ-นามสกุลซ้ำ = ข้าม (R15) · หมดรายชื่อ = เพิ่มใน REALISTIC_NAMES
/** TORM_REAL_NAMES=1 — ชุดเรียงคิว (Q1–Q5) / TORM-HX / TORM-MC ใช้ชื่อเสมือนจริงแทน "UAT <prefix>xx" */
const REAL_NAMES_MODE = process.env.TORM_REAL_NAMES === '1';

const REALISTIC_NAMES: Omit<NewPatient, 'citizenId'>[] = [
  { firstName: 'ศักดิ์ชัย', familyName: 'พึ่งบุญประเสริฐ', gender: 'ชาย', birthDate: '17/02/1975' },
  { firstName: 'อรอุมา', familyName: 'ทรัพย์สมบูรณ์ชัย', gender: 'หญิง', birthDate: '08/10/1982' },
  { firstName: 'ธีรศักดิ์', familyName: 'มั่นคงวิริยกุล', gender: 'ชาย', birthDate: '29/05/1969' },
  { firstName: 'จันทร์เพ็ญ', familyName: 'สุขเกษมวัฒนา', gender: 'หญิง', birthDate: '03/03/1958' },
  { firstName: 'ปิยะพงษ์', familyName: 'ศรีเมืองแก้วกุล', gender: 'ชาย', birthDate: '12/07/1991' },
  { firstName: 'กาญจนา', familyName: 'บุญยืนยงสกุล', gender: 'หญิง', birthDate: '25/11/1987' },
  { firstName: 'สุรชัย', familyName: 'อ่อนน้อมวิเศษ', gender: 'ชาย', birthDate: '06/01/1966' },
  { firstName: 'นงลักษณ์', familyName: 'เพชรรัตนโชติ', gender: 'หญิง', birthDate: '19/09/1973' },
  { firstName: 'อำนาจ', familyName: 'ทองดีศรีสุข', gender: 'ชาย', birthDate: '14/04/1952' },
  { firstName: 'รัชนี', familyName: 'แสงจันทร์วิไล', gender: 'หญิง', birthDate: '30/06/1995' },
  { firstName: 'เกรียงไกร', familyName: 'ประเสริฐพงษ์วงศ์', gender: 'ชาย', birthDate: '21/08/1984' },
  { firstName: 'สายสุนีย์', familyName: 'มีโชคชัยสกุล', gender: 'หญิง', birthDate: '02/12/1963' },
  { firstName: 'ไพโรจน์', familyName: 'เรืองศรีวิไลกุล', gender: 'ชาย', birthDate: '10/03/1978' },
  { firstName: 'วันวิสา', familyName: 'ชื่นบุญเจริญสุข', gender: 'หญิง', birthDate: '27/01/1999' },
  { firstName: 'ชาตรี', familyName: 'นิลวงศ์ประเสริฐ', gender: 'ชาย', birthDate: '05/05/1971' },
  { firstName: 'บุษบา', familyName: 'แก้วกาญจนวิไล', gender: 'หญิง', birthDate: '16/08/1980' },
  { firstName: 'ณรงค์ศักดิ์', familyName: 'ศรีอุดมพันธุ์กุล', gender: 'ชาย', birthDate: '09/11/1960' },
  { firstName: 'ปราณี', familyName: 'สุวรรณโชติกุล', gender: 'หญิง', birthDate: '22/04/1955' },
  { firstName: 'ธนวัฒน์', familyName: 'จิตรมั่นคงชัย', gender: 'ชาย', birthDate: '18/10/1993' },
  { firstName: 'เยาวลักษณ์', familyName: 'บุญเกิดรุ่งเรือง', gender: 'หญิง', birthDate: '07/07/1976' },
  { firstName: 'สมชาย', familyName: 'พันธ์วิไลศักดิ์', gender: 'ชาย', birthDate: '13/02/1968' },
  { firstName: 'ศิริพร', familyName: 'เจริญศรีวัฒนกุล', gender: 'หญิง', birthDate: '28/12/1989' },
  // เพิ่ม 23 พ.ย. 2026 (Mock รอบ 2 — ชื่อชุดแรกใช้ไป 12 ชื่อ)
  { firstName: 'วิชัย', familyName: 'บุญประเสริฐสุขกุล', gender: 'ชาย', birthDate: '03/09/1962' },
  { firstName: 'ลำดวน', familyName: 'ศรีทองคำวงศ์', gender: 'หญิง', birthDate: '14/05/1959' },
  { firstName: 'พงศกร', familyName: 'แสงทองประเสริฐ', gender: 'ชาย', birthDate: '21/02/1988' },
  { firstName: 'สุนันทา', familyName: 'วงศ์ไพบูลย์สุข', gender: 'หญิง', birthDate: '09/10/1977' },
  { firstName: 'ประวิทย์', familyName: 'มณีรัตน์ศรีกุล', gender: 'ชาย', birthDate: '30/07/1970' },
  { firstName: 'อัญชลี', familyName: 'ทองสุขวิไลวงศ์', gender: 'หญิง', birthDate: '18/03/1994' },
  { firstName: 'บรรจง', familyName: 'เพ็ชรสุวรรณกุล', gender: 'ชาย', birthDate: '11/11/1957' },
  { firstName: 'จิราพร', familyName: 'ศรีเจริญพรวงศ์', gender: 'หญิง', birthDate: '05/06/1985' },
  { firstName: 'ทวีศักดิ์', familyName: 'ขจรศรีวัฒนา', gender: 'ชาย', birthDate: '24/12/1974' },
  { firstName: 'มยุรี', familyName: 'แก้วบุญเรืองกุล', gender: 'หญิง', birthDate: '16/01/1968' },
  { firstName: 'กิตติศักดิ์', familyName: 'พึ่งทองวิไล', gender: 'ชาย', birthDate: '07/08/1990' },
  { firstName: 'สมจิตร', familyName: 'นาคสุวรรณวงศ์', gender: 'หญิง', birthDate: '29/04/1953' },
  { firstName: 'ชัยวัฒน์', familyName: 'ประเสริฐศรีโชติ', gender: 'ชาย', birthDate: '12/12/1981' },
  { firstName: 'ปัณณิตา', familyName: 'สุขสวัสดิ์มงคล', gender: 'หญิง', birthDate: '22/09/1998' },
  { firstName: 'สุพจน์', familyName: 'ทองดีวิริยะกุล', gender: 'ชาย', birthDate: '01/06/1966' },
];

/** ชื่อ-นามสกุลนี้มีในระบบแล้วหรือไม่ (ค้นด้วยชื่อต้น · อ่านอย่างเดียว) */
async function nameTaken(page: Page, authorization: string, candidate: Pick<NewPatient, 'firstName' | 'familyName'>): Promise<boolean> {
  const res = await page.request.get(`/new-demographic-api/patients?filter[name][startsWith]=${encodeURIComponent(candidate.firstName)}&perPage=1000`, { headers: { authorization } });
  expect(res.ok(), `ค้นชื่อ ${candidate.firstName} ได้ ${res.status()}`).toBe(true);
  const { data } = (await res.json()) as { data: { firstName?: string; familyName?: string }[] };
  const dup = data.some((p) => p.firstName === candidate.firstName && p.familyName === candidate.familyName);
  console.log(`  ค้นชื่อ ${candidate.firstName} ${candidate.familyName}: ${dup ? 'มีในระบบแล้ว — ข้าม' : 'ไม่ซ้ำ'} (ชื่อต้นนี้มี ${data.length} คน)`);
  return dup;
}

/** ผู้ป่วยใหม่ชื่อเสมือนจริงตัวแรกใน REALISTIC_NAMES ที่ยังไม่มีในระบบ */
async function nextRealisticPatient(page: Page, authorization: string): Promise<NewPatient> {
  for (const candidate of REALISTIC_NAMES) {
    if (!(await nameTaken(page, authorization, candidate))) return { ...candidate, citizenId: randomThaiId() };
  }
  throw new Error('ชื่อเสมือนจริงทุกชื่อมีในระบบแล้ว — เพิ่มชื่อใน REALISTIC_NAMES');
}

/** ชุดเรียงคิว / HX / MC: TORM_REAL_NAMES=1 → ชื่อเสมือนจริง · ไม่ตั้ง → "UAT <prefix>xx" แบบเดิม */
async function nextMockPatient(page: Page, authorization: string, prefix: string): Promise<NewPatient> {
  return REAL_NAMES_MODE ? nextRealisticPatient(page, authorization) : nextPrefixedPatient(page, authorization, prefix);
}

async function prepareRealPatient(page: Page, profile: RealProfile, browser?: Browser) {
  test.setTimeout(TEST_TIMEOUT);
  const { key } = profile;
  const REAL_FILE = path.join(__dirname, '..', '.cache', `${key.toLowerCase()}-${SYSTEM}.json`);
  const REAL_NAMES = profile.names;
  const REAL_CONTACT = profile.contact;
  const REAL_UD = profile.ud;
  const REAL_TRIAGE: TriageFull = { ...profile.triage, underlying: REAL_UD };
  const play = new TorPlay(page, key);
  const authorization = trackAuthorization(page);
  const st: { patient?: NewPatient; hn?: string; visit?: ErVisit; done: string[]; summary: string[] } =
    RESUME && fs.existsSync(REAL_FILE) ? JSON.parse(fs.readFileSync(REAL_FILE, 'utf8')) : { done: [], summary: [] };
  const save = () => {
    fs.mkdirSync(path.dirname(REAL_FILE), { recursive: true });
    fs.writeFileSync(REAL_FILE, JSON.stringify(st, null, 2));
  };
  console.log(`\n===== ${key} (${SYSTEM}) — คนไข้ชื่อเหมือนจริง · เริ่ม ${hhmm(new Date())} =====`);
  await gotoErDashboard(page);

  if (!st.patient) {
    // ชื่อต้องไม่ซ้ำกับคนที่มีในระบบ (R15) — ค้นด้วยชื่อต้น (อ่านอย่างเดียว) แล้วเทียบชื่อ-สกุล
    for (const candidate of REAL_NAMES) {
      if (!(await nameTaken(page, authorization(), candidate))) {
        st.patient = { ...candidate, citizenId: randomThaiId() };
        break;
      }
    }
    if (!st.patient) throw new Error('ชื่อสมมติทุกชื่อมีในระบบแล้ว — เพิ่มชื่อใน REAL_NAMES');
  }
  const patient = st.patient;
  const name = `${patient.firstName} ${patient.familyName}`;
  save();

  const stage = async (id: string, title: string, body: () => Promise<string | void>) => {
    if (st.done.includes(id)) return console.log(`  – ข้าม (ทำไว้แล้ว): ${title}`);
    const result = await play.step(title, async () => (await body()) ?? 'ok');
    if (result === undefined) throw new Error(`${key}: ขั้น "${title}" ไม่สำเร็จ — หยุด · ทำต่อด้วย TORM_RESUME=1`);
    if (result !== 'ok') st.summary.push(result);
    st.done.push(id);
    save();
  };

  try {
    await stage('register', `ลงทะเบียน ${name} (${patient.gender} เกิด ${patient.birthDate}) ครบข้อมูล: เบอร์ · รูป · ที่อยู่ ไม่เปิด Visit`, async () => {
      const r = await registerFull(page, patient, { withoutVisit: true, extras: { contact: REAL_CONTACT } });
      st.hn = r.hn;
      noteFilled(play, 'ลงทะเบียน', r.filled, r.skipped);
      return `ลงทะเบียน HN ${r.hn}`;
    });
    const hn = st.hn!;
    console.log(`  ${key}: ${name} HN ${hn}`);
    await stage('allergy', `บันทึกประวัติแพ้ยา ${profile.allergy} (ค้นไม่เจอใช้ paracetamol)`, async () => {
      await gotoPatient(page, hn);
      const drug = await recordDrugAllergy(page, profile.allergy).catch(async (error: Error) => {
        play.note(`แพ้ยา ${profile.allergy} บันทึกไม่ได้ (${error.message.split('\n')[0].slice(0, 120)}) → ใช้ paracetamol`);
        await gotoPatient(page, hn);
        return recordDrugAllergy(page, 'paracetamol');
      });
      return `แพ้ยา ${drug}`;
    });
    await stage('open', 'เปิด Visit ER สิทธิ UC', async () => {
      st.visit = await openErForHn(page, hn);
      (st as { openedAt?: string }).openedAt = new Date().toISOString();
      return `Visit ER ${st.visit.vn} · ${st.visit.en}`;
    });
    const visit = st.visit!;
    await stage('triage', `คัดกรองครบทุก Section ESI ${REAL_TRIAGE.level}${REAL_TRIAGE.trauma ? ' Trauma' : ''}${REAL_TRIAGE.arrival === 'EMS' ? ' EMS นำส่ง' : ''} + U/D ${REAL_UD.join(' + ')} แล้วบันทึก`, async () => {
      await gotoVisit(page, visit);
      const r = await fillTriageFull(page, REAL_TRIAGE);
      noteFilled(play, 'คัดกรอง', r.filled, r.skipped);
      const ud = r.filled.filter((f) => f.startsWith('Underlying'));
      if (ud.length < REAL_UD.length) play.note(`U/D บันทึกได้ ${ud.length} / ${REAL_UD.length} โรค (ดูข้อสังเกตคัดกรอง)`);
      await saveTriageFull(page, visit, `คัดกรอง ${key}`);
      const cc = r.filled.find((f) => f.startsWith('Chief Complaint'));
      return `คัดกรอง ESI ${REAL_TRIAGE.level}${REAL_TRIAGE.trauma ? ' Trauma' : ''} โซน ${r.zone}${cc ? ` · ${cc}` : ''} · ${ud.join(' · ') || 'U/D ไม่ได้'}`;
    });

    if (profile.pher) {
      const story = PHER_STORIES[profile.pher];
      await stage('pher', 'ฟอร์ม Trauma Detail For Pher Plus (หน้าต่าง Nurse): กรอกครบ 3 ส่วน → บันทึก', async () => {
        if (!browser) throw new Error('ต้องส่ง browser สำหรับหน้าต่าง Nurse');
        // เปิดฟอร์มแล้วไม่บันทึก = group ว่างค้าง ลบไม่ได้ (9 พ.ย.) → ถ้ามี group ของฟอร์มนี้อยู่แล้ว ไม่เปิดซ้ำ
        const res = await page.request.get(`/cortex-api/clinical-form-groups?encounterId=${visit.en}&mode=committed&page=1&pageSize=100`, { headers: { authorization: authorization() } });
        const groups = res.ok() ? (((await res.json()) as { items?: { structure?: { name?: string }; occurrences?: unknown[] }[] }).items ?? []).filter((g) => g.structure?.name === 'Trauma Detail For Pher Plus') : [];
        if (groups.some((g) => (g.occurrences?.length ?? 0) > 0)) return 'ฟอร์ม PHER+ บันทึกไว้แล้ว';
        if (groups.length) throw new Error('มี group ฟอร์ม PHER+ ว่างค้างอยู่ — ไม่เปิดซ้ำ (จะเกิดแท็บซ้ำ) · ให้ผู้ใช้ตัดสิน');
        const arrival = new Date((st as { openedAt?: string }).openedAt ?? Date.now());
        const c: PherCase = {
          ...story,
          visit,
          label: name,
          arrivalAt: bangkokLocal(arrival),
          injuryAt: bangkokLocal(new Date(arrival.getTime() - story.injuryMinutesBefore * 60_000)),
        };
        const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
        try {
          const nurse = await context.newPage();
          await gotoVisit(nurse, visit);
          return await fillPherForm(nurse, c, (t) => play.note(t));
        } finally {
          await context.close().catch(() => undefined);
        }
      });
    }

    const full = profile.full;
    if (full) {
      await stage('note', `แพทย์เริ่มรักษา: ER Physician Note ครบ (Dx ${full.dx})`, async () => {
        await gotoVisit(page, visit);
        const r = await savePhysicianNoteFull(page, { dx: full.dx, illness: full.noteIllness }).catch(async (error: Error) => {
          play.note(`Dx ${full.dx} ใช้ไม่ได้ (${error.message.split('\n')[0].slice(0, 120)}) → ใช้ K30`);
          await gotoVisit(page, visit);
          return savePhysicianNoteFull(page, { illness: full.noteIllness });
        });
        noteFilled(play, 'ER Physician Note', r.filled, r.skipped);
        return `Physician Note Dx ${r.dx}`;
      });
      const codes = [TOR_ORDER_CODES.lab, TOR_ORDER_CODES.img[0], ...TOR_ORDER_CODES.act];
      await stage('order', `สั่ง One Day Order ครบ 4 ประเภท: ยา ${TOR_ORDER_CODES.med} + ${codes.join(' + ')}`, async () => {
        await gotoVisit(page, visit);
        await showOneDayOrder(page);
        await addMedicineToCart(page, TOR_ORDER_CODES.med);
        await submitOrders(page, codes);
        await expect(page.getByRole('main').getByRole('row', { name: new RegExp(`^(ส่งแล้ว|กำลังดำเนินการ) \\[${TOR_ORDER_CODES.med}\\]`) }).first(), 'ยาต้องถูกส่งคำสั่ง').toBeVisible({ timeout: 60_000 });
        return `Order ยา ${TOR_ORDER_CODES.med} + ${codes.join(' + ')}`;
      });
      await stage('task', 'งานพยาบาล: กดรับ 1 งาน ("กำลังทำ")', async () => {
        let tasks: NurseTask[] = [];
        await expect(async () => {
          tasks = await fetchNurseTasks(page, authorization(), visit.en);
          expect(tasks.length).toBeGreaterThanOrEqual(1);
        })
          .toPass({ timeout: 90_000 })
          .catch(() => undefined);
        expect(tasks.length, 'Order ที่ส่งแล้วต้องเกิดงานพยาบาล').toBeGreaterThanOrEqual(1);
        await acceptOneNurseTask(page, visit);
        tasks = await fetchNurseTasks(page, authorization(), visit.en);
        const count = (s: string) => tasks.filter((t) => t.status === s).length;
        return `งานพยาบาล กำลังทำ ${count('RUNNING')} · รอรับงาน ${count('PENDING')}`;
      });
      await stage('retriage', `คัดกรองซ้ำ ESI ${full.retriage.level} อาการทรุด (หมดสติ)`, async () => {
        const main = page.getByRole('main');
        await gotoVisit(page, visit);
        const redo = main.getByRole('button', { name: /คัดกรองซ้ำ$/ }).filter({ visible: true }).first();
        await expect(redo).toBeVisible({ timeout: 60_000 });
        await redo.scrollIntoViewIfNeeded();
        await redo.click();
        await expect(main.getByText('การคัดกรองครั้งใหม่').first(), 'ต้องเปิดฟอร์ม "การคัดกรองครั้งใหม่"').toBeVisible({ timeout: 60_000 });
        const r = await fillTriageFull(page, full.retriage);
        noteFilled(play, 'คัดกรองซ้ำ', r.filled, r.skipped);
        await saveTriageFull(page, visit, `คัดกรองซ้ำ ${key}`);
        return `คัดกรองซ้ำ ESI ${full.retriage.level} โซน ${r.zone}`;
      });
      await stage('cpr-start', 'CPR: Start CPR (Rhythm VF)', async () => {
        await gotoVisit(page, visit);
        return `Start CPR ${await cprEvent(page, 'Start CPR')}`;
      });
      await page.waitForTimeout(60_000);
      await stage('cpr-save', 'CPR: บันทึก Save CPR Progress (Rhythm PEA)', async () => `บันทึก CPR ${await cprEvent(page, 'Save CPR Progress')}`);
      await page.waitForTimeout(60_000);
      await stage('cpr-stop', 'CPR: Stop CPR (ได้ ROSC)', async () => `Stop CPR ${await cprEvent(page, 'Stop CPR')}`);
      await stage('progress', 'Doctor Progress Note หลัง CPR (SOAP)', async () => {
        await gotoVisit(page, visit);
        const r = await saveProgressNoteFull(page, 1, undefined, full.soap);
        return `Progress Note${r.performTime ? ` (Perform time ${r.performTime})` : ''}`;
      });
      await stage('consult', `ขอ Consult คลินิก${full.consult.clinic} (หน้าต่างบัญชี Doctor · ไม่ตอบกลับ)`, async () => {
        if (!browser) throw new Error('ต้องส่ง browser สำหรับหน้าต่างบัญชี Doctor');
        const ask = async (to: Parameters<typeof requestConsult>[2]) => {
          const doctorPage = await openPatientAs(browser, 'Doctor', visit.hn, visit);
          try {
            return await requestConsult(doctorPage, full.consult.problem, to);
          } finally {
            await doctorPage.context().close().catch(() => undefined);
          }
        };
        const target = await ask({ clinic: full.consult.clinic }).catch(async (error: Error) => {
          play.note(`Consult คลินิก${full.consult.clinic} ไม่สำเร็จ (${error.message.split('\n')[0].slice(0, 120)}) → ขอถึง ${HX_CONSULT_DOCTOR.search}`);
          return ask({ doctor: HX_CONSULT_DOCTOR });
        });
        return `ขอ Consult → ${target}`;
      });
      await stage('dispo', `Disposition ${full.disposition} → บันทึกฉบับร่าง → ลงนาม (ไม่ปิด Visit ที่การเงิน)`, async () => {
        await draftDisposition(page, visit, full.disposition);
        await signDisposition(page);
        return `Disposition ลงนาม ${full.disposition}`;
      });
      await stage(
        'timeline',
        'ตรวจ Treatment Timeline (อ่าน API)',
        async () => {
          const events = await fetchTreatmentTimeline(page, authorization(), visit);
          const sorted = [...events].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
          play.note(`Timeline ${events.length} event: ${sorted.map((e) => `${hhmm(new Date(e.occurredAt))} ${HX_TIMELINE[e.type] ?? e.type}`).join(' → ')}`);
          return `Timeline ${events.length} event`;
        },
      );
    }
  } finally {
    const failed = play.results.filter((r) => !r.ok).map((r) => r.title);
    const state = `${RESUME ? '(ทำต่อ TORM_RESUME) ' : ''}คนไข้ชื่อเหมือนจริง: ${st.summary.join(' · ') || '-'} · ค้าง Visit ER${play.notes.length ? ` ‖ ข้อสังเกต: ${play.notes.join(' · ')}` : ''}${failed.length ? ` ‖ ไม่สำเร็จ: ${failed.join(' · ')}` : ''}`;
    if (st.hn) recordMockPatient(`TOR-M ${key.replace('TORM-', '')}`, patient, st.visit ?? { hn: st.hn }, state);
    play.finish();
  }
  const failed = play.results.filter((r) => !r.ok);
  expect(failed.map((f) => `${f.title} — ${f.detail ?? ''}`), `${key}: ขั้นที่เตรียมไม่สำเร็จ`).toEqual([]);
}

// ---------- TORM-MC เหตุการณ์หมู่ 5 ราย กรอกครบ ยังไม่ส่งเหตุการณ์ (ผู้ใช้สั่ง 9 พ.ย. 2026 · SBH Prod) ----------
// "Mock Data คนไข้ MC ไว้ 1 ชุดกรอกข้อมูลครบแต่ยังไม่ส่งเหตุการณ์ คนไข้ 5 คน"
// ลงทะเบียนครบ 5 ราย (UAT MC-xx · ไม่เปิด Visit) → สร้างเหตุการณ์ (EMS · ALS · ผู้นำส่ง) → ค้น HN เพิ่มเข้าเหตุการณ์ (เปิด Visit UC) →
// ฟอร์มรายคน V/S · Pain · Present illness · GCS · Trauma + ESI 1–5 + โซนที่แนะนำ → "พร้อมส่งและไปคนถัดไป" ทุกราย (READY) → **ไม่กด "ส่ง Triage ทั้งเหตุการณ์"**
// ฟังก์ชันเพิ่มคนไข้ / ฟอร์มรายคน คัดลอกจาก UAT-ER-tor-07-10 (import ข้ามไฟล์สเปกไม่ได้) · ข้อความไม่มีคำว่า UAT ยกเว้นชื่อคนไข้
// พังกลางทาง TORM_RESUME=1 ทำต่อ (สถานะ .cache/torm-mc-<ระบบ>.json — เหตุการณ์ + HN ที่ลงทะเบียนแล้ว)

const MC_FILE = path.join(__dirname, '..', '.cache', `torm-mc-${SYSTEM}.json`);
const MC_CC = 'อุบัติเหตุรถโดยสารชนรถบรรทุก';
const MC_LOCATION = 'ถนนพหลโยธิน ขาเข้ากรุงเทพฯ หน้าตลาดสดเทศบาล ต.ปากเพรียว';
const MC_TRANSPORTER = 'หน่วยกู้ชีพเทศบาลเมืองสระบุรี';
const MC_PLAN: { level: 1 | 2 | 3 | 4 | 5; vitals: typeof TOR_VITALS_NORMAL; gcs: [number, number, number]; illness: string; fallbackZone: string }[] = [
  { level: 1, vitals: TOR_VITALS_CRITICAL, gcs: [1, 2, 4], illness: 'ผู้โดยสารแถวหน้า กระเด็นออกนอกรถ หมดสติ หายใจเฮือก แผลฉีกขาดศีรษะ', fallbackZone: 'Resuscitation' },
  { level: 2, vitals: TOR_VITALS_HIGH_MEWS, gcs: [3, 4, 6], illness: 'คนขับรถโดยสาร ติดในซากรถ ปวดหน้าอก หายใจหอบ ปวดสะโพกขวา', fallbackZone: 'Resuscitation' },
  { level: 3, vitals: { systolic: '132', diastolic: '84', pr: '102', rr: '22', temp: '37.0', spo2: '96', painScore: '6' }, gcs: [4, 5, 6], illness: 'ผู้โดยสาร ปวดบวมแขนซ้ายผิดรูป แผลถลอกหน้าผาก ไม่สลบ', fallbackZone: 'Urgency' },
  { level: 4, vitals: TOR_VITALS_NORMAL, gcs: [4, 5, 6], illness: 'ผู้โดยสาร แผลถลอกเข่าและข้อศอกทั้งสองข้าง เดินได้ ปวดคอเล็กน้อย', fallbackZone: 'Urgency' },
  { level: 5, vitals: { systolic: '124', diastolic: '78', pr: '84', rr: '18', temp: '36.8', spo2: '99', painScore: '2' }, gcs: [4, 5, 6], illness: 'ผู้โดยสาร แผลถลอกเล็กน้อยที่มือขวา ไม่มีอาการอื่น', fallbackZone: 'Urgency' },
];

async function mcTry(filled: string[], skipped: string[], name: string, body: () => Promise<unknown>) {
  try {
    const result = await body();
    if (result === false) skipped.push(`${name} (ไม่พบช่องบนจอ)`);
    else filled.push(typeof result === 'string' ? `${name}: ${result}` : name);
  } catch (error) {
    skipped.push(`${name} (${(error as Error).message.split('\n')[0].slice(0, 160)})`);
  }
}

/** ER Arrival ระดับเหตุการณ์ (EMS · ALS · ผู้นำส่ง EMS · ชื่อผู้นำส่ง) — แบบ fillIncidentArrival ของ UAT-ER-07 */
async function mcIncidentArrival(page: Page, dialog: Locator): Promise<{ filled: string[]; skipped: string[] }> {
  const filled: string[] = [];
  const skipped: string[] = [];
  const opt = (name: string) => dialog.locator('label').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).first();
  await mcTry(filled, skipped, 'วิธีการมาถึง EMS', async () => {
    if (!(await opt('EMS').isVisible().catch(() => false))) return false;
    await opt('EMS').click();
    return 'EMS';
  });
  await mcTry(filled, skipped, 'ระดับความเร่งด่วน EMS', async () => {
    if (!(await opt('ALS').waitFor({ timeout: 5_000 }).then(() => true, () => false))) return false;
    await opt('ALS').click();
    return 'ALS';
  });
  await mcTry(filled, skipped, 'ผู้นำส่ง', async () => {
    const escort = dialog.locator('.ant-select').first();
    if (!(await escort.isVisible().catch(() => false))) return false;
    await escort.click();
    const option = mcOptions(page).filter({ hasText: /EMS/ }).first();
    const text = ((await option.textContent()) ?? '').trim();
    await option.click();
    return text;
  });
  await mcTry(filled, skipped, 'ชื่อผู้นำส่ง', async () => {
    const box = dialog.getByRole('textbox', { name: 'ระบุชื่อผู้นำส่ง, ชื่อหน่วยงาน, มูลนิธิ' });
    if (!(await box.isVisible().catch(() => false)) || !(await box.isEditable())) return false;
    await box.fill(MC_TRANSPORTER);
    return MC_TRANSPORTER;
  });
  return { filled, skipped };
}
const mcOptions = (page: Page) => page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option');

/** ค้น HN ในหน้าเหตุการณ์ → เลือก → หน้าต่างเปิด Visit ER → สิทธิ UC (แบบ addMemberByHn ของ UAT-ER-07) */
async function mcAddMember(page: Page, hn: string): Promise<ErVisit | undefined> {
  const search = page.getByRole('main').getByRole('combobox', { name: 'ค้นหาผู้ป่วยด้วย HN หรือชื่อ' });
  await search.fill(hn);
  const option = mcOptions(page).filter({ hasText: hn }).first();
  await expect(option, `ต้องค้นเจอ HN ${hn}`).toBeVisible({ timeout: 30_000 });
  await option.click();
  const dialog = openVisitDialog(page);
  let visit: ErVisit | undefined;
  if (await dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) visit = await confirmOpenErVisit(page, dialog, COVERAGE_UC);
  await expect(memberRow(page, hn), `HN ${hn} ต้องขึ้นในรายการของเหตุการณ์`).toBeVisible({ timeout: 45_000 });
  return visit;
}

/** ฟอร์มรายคน (แผงขวา): V/S · Pain · Present illness · GCS · Trauma (แบบ fillMemberExtras ของ UAT-ER-07) */
async function mcMemberExtras(page: Page, plan: (typeof MC_PLAN)[number]): Promise<{ filled: string[]; skipped: string[] }> {
  const main = page.getByRole('main');
  const filled: string[] = [];
  const skipped: string[] = [];
  const v = plan.vitals;
  await mcTry(filled, skipped, 'Vital signs', async () => {
    if (!(await main.getByRole('spinbutton', { name: 'Systolic' }).last().isVisible().catch(() => false))) return false;
    for (const [name, value] of [['Systolic', v.systolic], ['Diastolic', v.diastolic], ['PR', v.pr], ['RR', v.rr], ['Temp', v.temp], ['SpO2', v.spo2]] as const) {
      await main.getByRole('spinbutton', { name }).last().fill(value);
    }
    return `${v.systolic}/${v.diastolic} PR ${v.pr} RR ${v.rr} T ${v.temp} SpO2 ${v.spo2}`;
  });
  await mcTry(filled, skipped, 'Pain score', async () => {
    const select = main.getByRole('combobox').filter({ has: page.getByRole('option', { name: 'Pain score' }) }).last();
    if (!(await select.isVisible().catch(() => false))) return false;
    await select.selectOption(v.painScore);
    return v.painScore;
  });
  await mcTry(filled, skipped, 'Present illness', async () => {
    const box = main.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').last();
    if (!(await box.isVisible().catch(() => false))) return false;
    if (await box.inputValue()) return 'มีค่าเดิม';
    await box.fill(plan.illness);
    return plan.illness;
  });
  await mcTry(filled, skipped, 'GCS', async () => {
    const eye = main.getByRole('combobox', { name: 'Eye Opening (E)' }).last();
    if (!(await eye.isVisible().catch(() => false))) return false;
    const [e, vv, m] = plan.gcs;
    for (const [name, score] of [['Eye Opening (E)', e], ['Verbal Response (V)', vv], ['Motor Response (M)', m]] as const) {
      const select = main.getByRole('combobox', { name }).last();
      const label = (await select.locator('option').allTextContents()).find((t) => new RegExp(`^${score} `).test(t));
      if (!label) throw new Error(`ไม่มีตัวเลือก ${name} ${score}`);
      await select.selectOption({ label });
    }
    return `E${e}V${vv}M${m}`;
  });
  await mcTry(filled, skipped, 'ประเภทฉุกเฉิน Trauma', async () => {
    const group = main.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).last();
    const option = (await group.isVisible().catch(() => false)) ? group.getByText('Trauma', { exact: true }) : main.locator('label').filter({ hasText: /^\s*Trauma\s*$/ }).last();
    if (!(await option.isVisible().catch(() => false))) return false;
    await option.click();
    return 'Trauma';
  });
  return { filled, skipped };
}

async function prepareMassCasualty(page: Page) {
  test.setTimeout(45 * 60_000);
  const key = 'TORM-MC';
  const play = new TorPlay(page, key);
  const authorization = trackAuthorization(page);
  const main = page.getByRole('main');
  type Person = { patient: NewPatient; hn: string; visit?: ErVisit; zone?: string; ready?: boolean };
  const st: { eventName?: string; incidentId?: string; people: Person[] } = RESUME && fs.existsSync(MC_FILE) ? JSON.parse(fs.readFileSync(MC_FILE, 'utf8')) : { people: [] };
  const save = () => {
    fs.mkdirSync(path.dirname(MC_FILE), { recursive: true });
    fs.writeFileSync(MC_FILE, JSON.stringify(st, null, 2));
  };
  console.log(`\n===== ${key} (${SYSTEM}) — เหตุการณ์หมู่ ${MC_PLAN.length} ราย กรอกครบ ไม่ส่งเหตุการณ์ · เริ่ม ${hhmm(new Date())} =====`);
  if (RESUME) console.log(`  ทำต่อ · เหตุการณ์ ${st.incidentId ?? '-'} · ลงทะเบียนแล้ว ${st.people.length} ราย · READY ${st.people.filter((p) => p.ready).length} ราย`);
  const stop = (what: string) => new Error(`${key}: ${what} ไม่สำเร็จ — หยุด · ทำต่อด้วย TORM_RESUME=1`);

  try {
    // 1) ลงทะเบียนครบทุกช่อง 5 ราย (ยังไม่เปิด Visit — เปิดในเหตุการณ์)
    for (let i = st.people.length; i < MC_PLAN.length; i++) {
      const ok = await play.step(`ลงทะเบียนรายที่ ${i + 1} ครบทุกช่อง (ยังไม่เปิด Visit)`, async () => {
        await gotoErDashboard(page);
        const fresh = await nextMockPatient(page, authorization(), 'MC-');
        const reg = await registerFull(page, fresh, { withoutVisit: true });
        noteFilled(play, `ลงทะเบียนรายที่ ${i + 1} (${fresh.firstName} ${fresh.familyName} HN ${reg.hn})`, reg.filled, reg.skipped);
        st.people.push({ patient: fresh, hn: reg.hn });
        save();
        console.log(`  รายที่ ${i + 1}: ${fresh.firstName} ${fresh.familyName} HN ${reg.hn}`);
        return true;
      });
      if (!ok) throw stop(`ลงทะเบียนรายที่ ${i + 1}`);
    }

    // 2) สร้างเหตุการณ์
    if (!st.incidentId) {
      const stamp = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', timeStyle: 'short' }).format(new Date());
      st.eventName = `${MC_CC} ${stamp}`;
      const ok = await play.step(`สร้างเหตุการณ์ "${st.eventName}" (สถานที่ · อาการสำคัญร่วม · EMS ALS · ผู้นำส่ง)`, async () => {
        const { dialog } = await openCreateIncident(page, { name: st.eventName!, location: MC_LOCATION, chiefComplaint: MC_CC });
        const arrival = await mcIncidentArrival(page, dialog);
        noteFilled(play, 'การมาถึงระดับเหตุการณ์', arrival.filled, arrival.skipped);
        const created = await submitCreateIncident(page, dialog);
        st.incidentId = created.id;
        save();
        play.note(`เหตุการณ์ "${st.eventName}" id ${created.id} (${created.created.displayCode})`);
        return true;
      });
      if (!ok) throw stop('สร้างเหตุการณ์');
    } else {
      await page.goto(mciUrl(st.incidentId));
    }
    await expect(submitAllButton(page), 'หน้าเหตุการณ์ต้องโหลด').toBeVisible({ timeout: 60_000 });

    // 3) เพิ่มผู้ป่วยเข้าเหตุการณ์ (ค้น HN → เปิด Visit UC)
    const added = await play.step(`เพิ่มผู้ป่วย ${MC_PLAN.length} รายเข้าเหตุการณ์ (ค้น HN → เปิด Visit ER สิทธิ UC)`, async () => {
      for (const [i, p] of st.people.entries()) {
        if (await memberRow(page, p.hn).isVisible().catch(() => false)) continue;
        p.visit = await mcAddMember(page, p.hn);
        if (!p.visit) {
          const m = (await fetchIncident(page, authorization, st.incidentId!)).members.find((x) => x.hn === p.hn);
          if (m) p.visit = { hn: m.hn, vn: m.vn, en: m.en };
        }
        save();
        console.log(`  เพิ่มรายที่ ${i + 1} HN ${p.hn} → ${p.visit?.vn ?? '-'} ${p.visit?.en ?? ''}`);
      }
      const incident = await fetchIncident(page, authorization, st.incidentId!);
      for (const p of st.people) {
        const m = incident.members.find((x) => x.hn === p.hn);
        if (m && !p.visit?.en) p.visit = { hn: m.hn, vn: m.vn, en: m.en };
      }
      save();
      expect(st.people.every((p) => incident.members.some((m) => m.hn === p.hn)), 'ทุกรายต้องอยู่ในเหตุการณ์').toBe(true);
      return true;
    });
    if (!added) throw stop('เพิ่มผู้ป่วยเข้าเหตุการณ์');

    // 4) ฟอร์มรายคน + ESI / โซน → พร้อมส่ง (READY) — ไม่กดส่งทั้งเหตุการณ์
    for (const [i, p] of st.people.entries()) {
      const plan = MC_PLAN[i];
      if (p.ready || (await memberRow(page, p.hn).filter({ hasText: 'READY' }).count())) {
        p.ready = true;
        continue;
      }
      const ok = await play.step(`รายที่ ${i + 1} HN ${p.hn}: กรอก V/S · Pain · ประวัติ · GCS · Trauma + ESI ${plan.level} + โซน → "พร้อมส่งและไปคนถัดไป"`, async () => {
        await selectMember(page, p.hn);
        await page.waitForTimeout(3_000); // ฟอร์ม + ร่างของรายนี้โหลดตามหลัง
        let ready = false;
        for (let round = 1; round <= 3 && !ready; round++) {
          const extras = await mcMemberExtras(page, plan);
          if (round === 1) noteFilled(play, `ฟอร์มรายที่ ${i + 1}`, extras.filled, extras.skipped);
          const esi = esiButton(page, plan.level);
          if ((await esi.getAttribute('aria-pressed')) !== 'true') await esi.click();
          const suggested = main.getByRole('button', { name: /\sแนะนำ$/ }).last();
          p.zone = (await suggested.waitFor({ timeout: 5_000 }).then(() => true, () => false))
            ? ((await suggested.textContent()) ?? '').replace(/\s*แนะนำ\s*$/, '').replace(/\s*ใช้\s*\d+\s*$/, '').trim() || plan.fallbackZone
            : plan.fallbackZone;
          await fillMemberTriage(page, plan.level, p.zone);
          await page.waitForTimeout(3_000);
          if ((await esi.getAttribute('aria-pressed')) !== 'true' || !(await readyButton(page).isEnabled())) continue; // ร่างล้างค่า → กรอกซ้ำ
          const status = await pressReady(page, plan.level, p.zone);
          ready = status < 300 && (await memberRow(page, p.hn).filter({ hasText: 'READY' }).waitFor({ timeout: 20_000 }).then(() => true, () => false));
          console.log(`  พร้อมส่ง รายที่ ${i + 1} (ESI ${plan.level} · ${p.zone}) รอบ ${round}: HTTP ${status} · ${ready ? 'READY' : 'ยังไม่ READY'}`);
        }
        expect(ready, `รายที่ ${i + 1} ต้องเป็น READY`).toBe(true);
        p.ready = true;
        save();
        return true;
      });
      if (!ok) throw stop(`ฟอร์มรายที่ ${i + 1}`);
    }

    await play.step('ตรวจ: ทุกรายพร้อมส่ง · ปุ่ม "ส่ง Triage ทั้งเหตุการณ์" กดได้ แต่ไม่กด (ยังไม่ส่งเหตุการณ์)', async () => {
      const incident = await fetchIncident(page, authorization, st.incidentId!);
      for (const [i, p] of st.people.entries()) {
        const m = incident.members.find((x) => x.hn === p.hn);
        play.note(`รายที่ ${i + 1} HN ${p.hn}: ${m?.status} · ESI ${m?.triageLevel} · โซน ${p.zone}`);
      }
      play.note(`ปุ่มส่ง Triage ทั้งเหตุการณ์: ${(await submitAllButton(page).isEnabled()) ? 'กดได้ (ไม่ได้กด)' : 'กดไม่ได้'}`);
      return true;
    });
  } finally {
    const failed = play.results.filter((r) => !r.ok).map((r) => r.title);
    for (const [i, p] of st.people.entries()) {
      const plan = MC_PLAN[i];
      recordMockPatient(
        `TOR-M MC (${i + 1})`,
        p.patient,
        p.visit ?? { hn: p.hn },
        `${RESUME ? '(ทำต่อ TORM_RESUME) ' : ''}เหตุการณ์ "${st.eventName ?? '-'}" (${st.incidentId ?? '-'}) · ESI ${plan.level} · โซน ${p.zone ?? '-'} · ${p.ready ? 'READY (พร้อมส่ง)' : 'ยังไม่พร้อมส่ง'} · ยังไม่ส่งเหตุการณ์${failed.length ? ` ‖ ไม่สำเร็จ: ${failed.join(' · ')}` : ''}`,
      );
    }
    play.finish();
  }
  const failed = play.results.filter((r) => !r.ok);
  expect(failed.map((f) => `${f.title} — ${f.detail ?? ''}`), `${key}: ขั้นที่เตรียมไม่สำเร็จ`).toEqual([]);
}

// ---------- TORM-PHER ฟอร์ม Trauma Detail For Pher Plus ให้คนไข้ Trauma ชื่อเหมือนจริง (ผู้ใช้สั่ง 9 พ.ย. 2026 · SBH Prod) ----------
// "คนไข้ที่เป็น Trauma ให้ไปเพิ่ม Form Trauma Detail For Pher Plus เหมือนจริงไว้หน่อย" → HN 6904939 (จักรยานยนต์ล้มเอง) · HN 6904940 (จักรยานยนต์ชนรถกระบะ)
// กรอกในหน้าต่าง Nurse (user1 ไม่เห็นฟอร์มนี้ — screens/sbh-prod.md) · locator / ลำดับกรอก จาก SBH-2952 (screens/er-trauma-detail-form.md)
// ตัวเลือกเลือกตามข้อความ (สำรวจ 9 พ.ย. `_explore-trauma-options.spec.ts`) · ฟอร์ม 1 ฉบับต่อ Encounter — บันทึกแล้วข้าม
// SBH Prod 6 พ.ย. บันทึกได้ 503 STATE_UNAVAILABLE (บั๊ก SBH-3918) → จดผลตามจริง ไม่กดซ้ำ · เลือกรายด้วย TORM_PHER_HN=<HN>

interface PherCase {
  visit: ErVisit;
  label: string;
  care: [string, RegExp, string?][];
  injuryAt: string;
  arrivalAt: string;
  province: string;
  district: string;
  subDistrict: string;
  village: string;
  place: RegExp;
  victim: RegExp;
  vehicle: RegExp;
  counterpart?: RegExp;
  plate: string;
  alcoholTest: RegExp;
  alcohol: string;
  alcoholLevel?: string;
  drug: string;
  helmet: string;
  phone: string;
  mechanism: RegExp;
  activity: RegExp;
  injuryType: RegExp;
  loc: string;
  locMinutes?: string;
  cause: [string, string];
  icd: [string, string, RegExp][];
}

const PHER_CASES: PherCase[] = [
  {
    visit: { hn: '6904939', vn: 'V6911095079', en: 'E6911095756' },
    label: 'นาย ธนากร ศรีวงษ์ทอง — จักรยานยนต์ล้มเอง สวมหมวก ข้อมือซ้ายหัก',
    care: [
      ['ดูแลการหายใจ', /^3 - /],
      ['ห้ามเลือด', /^1 - /, 'ปิดแผลถลอกแขนและเข่าซ้าย'],
      ['Splint/Slap C-Spine', /^3 - /],
      ['Splint/Slap อื่นๆ', /^1 - /, 'Splint ข้อมือซ้าย'],
      ['IV Fluid', /^0 - /],
    ],
    injuryAt: '2026-11-09T09:15',
    arrivalAt: '2026-11-09T09:46',
    province: 'สระบุรี',
    district: 'เมืองสระบุรี',
    subDistrict: 'ตะกุด',
    village: 'ถนนสุดบรรทัด หน้าหมู่บ้านร่มเย็น',
    place: /^502 - /,
    victim: /^2 - /,
    vehicle: /^02 - /,
    plate: '1กข 4821 สระบุรี',
    alcoholTest: /^1 - /,
    alcohol: 'ไม่ใช้',
    drug: 'ไม่ใช้',
    helmet: 'ใช้',
    phone: 'ไม่ใช้',
    mechanism: /ล้มเอง|ไม่มีคู่กรณี|ตกจาก/,
    activity: /^1 - /,
    injuryType: /^1 - /,
    loc: 'ไม่สลบ',
    cause: ['V28.4', 'V284 - '],
    icd: [
      ['S52.5', 'S525 - ', /^2 - /],
      ['S80.0', 'S800 - ', /^1 - /],
    ],
  },
  {
    visit: { hn: '6904940', vn: 'V6911095080', en: 'E6911095757' },
    label: 'HN 6904940 — จักรยานยนต์ชนรถกระบะ ไม่สวมหมวก สลบ ดื่มสุรา Head injury + ต้นขาขวาหัก',
    care: [
      ['ดูแลการหายใจ', /^1 - /, 'O2 mask 10 LPM'],
      ['ห้ามเลือด', /^1 - /, 'ผ้าก๊อซกดแผลหน้าผาก'],
      ['Splint/Slap C-Spine', /^1 - /, 'Hard collar + Long spinal board'],
      ['Splint/Slap อื่นๆ', /^1 - /, 'Splint ต้นขาขวา'],
      ['IV Fluid', /^1 - /, 'NSS 1,000 ml'],
    ],
    injuryAt: '2026-11-09T09:15',
    arrivalAt: '2026-11-09T09:56',
    province: 'สระบุรี',
    district: 'เมืองสระบุรี',
    subDistrict: 'ดาวเรือง',
    village: 'ถนนมิตรภาพ ใกล้หมู่บ้านพฤกษาวิลล์',
    place: /^5 - /,
    victim: /^2 - /,
    vehicle: /^02 - /,
    counterpart: /^05 - /,
    plate: '3กค 5678 สระบุรี',
    alcoholTest: /^2 - /,
    alcohol: 'ใช้',
    alcoholLevel: '120',
    drug: 'ไม่ทราบ',
    helmet: 'ไม่ใช้',
    phone: 'ไม่ใช้',
    mechanism: /^05 - /,
    activity: /^1 - /,
    injuryType: /^1 - /,
    loc: 'สลบ',
    locMinutes: '5',
    cause: ['V23.4', 'V234 - '],
    icd: [
      ['S06.0', 'S060 - ', /^2 - /],
      ['S72.3', 'S723 - ', /^3 - /],
      ['S01.8', 'S018 - ', /^1 - /],
    ],
  },
];

/** เรื่องราว PHER+ ที่ผูกกับโปรไฟล์คนไข้ชื่อเหมือนจริง (RealProfile.pher) — เวลาเกิดเหตุ / มาถึง คิดจากเวลาเปิด Visit ตอนรัน */
type PherStory = Omit<PherCase, 'visit' | 'label' | 'injuryAt' | 'arrivalAt'> & { injuryMinutesBefore: number };
function toStory(c: PherCase, minutes: number): PherStory {
  const { visit: _visit, label: _label, injuryAt: _injury, arrivalAt: _arrival, ...rest } = c;
  return { ...rest, injuryMinutesBefore: minutes };
}
const PHER_STORIES: Record<'self-fall' | 'pickup', PherStory> = {
  'self-fall': toStory(PHER_CASES[0], 30),
  pickup: toStory(PHER_CASES[1], 40),
};
const bangkokLocal = (d: Date) => d.toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 16).replace(' ', 'T');

async function fillPherForm(nurse: Page, c: PherCase, note: (t: string) => void): Promise<string> {
  const main = nurse.getByRole('main');
  const filledList: string[] = [];
  const skippedList: string[] = [];
  const attemptP = async (name: string, body: () => Promise<unknown>) => {
    try {
      const r = await body();
      if (r === false) skippedList.push(`${name} (ไม่พบช่อง)`);
      else filledList.push(typeof r === 'string' ? `${name}: ${r}` : name);
    } catch (error) {
      skippedList.push(`${name} (${(error as Error).message.split('\n')[0].slice(0, 100)})`);
    }
  };
  // เปิดฟอร์ม (virtual list ~70 ฟอร์ม — รอโหลดครบแล้วเลื่อนหา)
  const root = nurse.locator('er-trauma-detail-pher-plus-v1').first();
  const combo = (name: string) => root.getByRole('combobox', { name, exact: true });
  if (!(await root.isVisible().catch(() => false))) {
    await careMenu(nurse, 'สร้างฟอร์ม', main.getByText('เลือกฟอร์ม', { exact: true }).first());
    const formSelect = main.getByText('เลือกฟอร์ม', { exact: true }).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
    const option = mcOptions(nurse).filter({ hasText: /^Trauma Detail For Pher Plus$/ }).first();
    const holder = nurse.locator('.ant-select-dropdown:visible .rc-virtual-list-holder').first();
    // dropdown หุบเองระหว่างเลื่อน (รายการโหลดใหม่ — SBH Prod 16 พ.ย. 2026 · dev-x 12 พ.ย.) → เปิดใหม่ทุกครั้งที่หุบ (แบบ spec SBH-3610)
    await expect(async () => {
      if (!(await holder.isVisible().catch(() => false))) await formSelect.click();
      await expect.poll(() => holder.evaluate((el) => el.scrollHeight - el.clientHeight), { message: 'รายการฟอร์มต้องโหลดครบ', timeout: 15_000 }).toBeGreaterThan(400);
      for (let i = 0; i < 80 && !(await option.isVisible().catch(() => false)); i++) {
        await holder.evaluate((el) => { el.scrollTop += Math.max(60, el.clientHeight / 2); }, undefined, { timeout: 3_000 });
        await nurse.waitForTimeout(350);
      }
      await expect(option, 'ต้องมีฟอร์ม Trauma Detail For Pher Plus').toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 120_000 });
    await option.click();
  }
  await expect(combo('ดูแลการหายใจ'), 'ฟอร์มต้องโหลดขึ้น').toBeVisible({ timeout: 60_000 });
  await nurse.waitForTimeout(5_000); // แถบ "กำลังรอการเชื่อมต่อตัวกรอกข้อมูล" ~4 วิ
  const pick = async (name: string, pattern: RegExp, query?: string) => {
    const box = combo(name);
    await box.scrollIntoViewIfNeeded();
    await box.click();
    if (query !== undefined) {
      const searched = nurse.waitForResponse((r) => /diagnosis-search/.test(r.url()), { timeout: 20_000 }).catch(() => undefined);
      await box.fill(query);
      await searched;
    }
    await nurse.waitForTimeout(800);
    const id = await box.getAttribute('aria-controls');
    const option = root.locator(`[id="${id}"] [role=option]`).filter({ hasText: pattern }).first();
    await expect(option, `ช่อง ${name} ต้องมีตัวเลือก ${pattern}`).toBeVisible({ timeout: 30_000 });
    await option.click();
    await nurse.waitForTimeout(500);
    return box.inputValue();
  };
  const radio = (group: string, label: string) =>
    root.getByRole('radiogroup', { name: group, exact: true }).locator('label').filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).first().click().then(() => label);
  const text = async (name: string, value: string) => {
    const box = root.getByRole('textbox', { name, exact: true });
    if (!(await box.isVisible().catch(() => false))) return false;
    await box.fill(value);
    return value;
  };

  // ส่วนที่ 1 การดูแลระหว่างนำส่ง
  for (const [name, pattern, detail] of c.care) {
    await attemptP(name, async () => {
      const v = await pick(name, pattern);
      if (detail) {
        const box = root.getByRole('textbox', { name: `${name} รายละเอียด`, exact: true });
        if (await box.isVisible().catch(() => false)) await box.fill(detail);
      }
      return `${v}${detail ? ` (${detail})` : ''}`;
    });
  }
  // ส่วนที่ 2 Trauma Detail
  await attemptP('วันเวลาเกิดเหตุ', async () => {
    await root.locator('[data-path$="date_and_time_of_injury"]').first().fill(c.injuryAt);
    return c.injuryAt;
  });
  await attemptP('วันเวลามาถึง รพ.', async () => {
    await root.locator('[data-path$="date_and_time_of_hospital_arrival"]').first().fill(c.arrivalAt);
    return c.arrivalAt;
  });
  await attemptP('อุบัติเหตุขนส่ง', async () => {
    await root.locator('[data-path$="transport_accident"]').first().check();
    return 'ใช่';
  });
  await attemptP('จังหวัด / อำเภอ / ตำบล', async () => {
    await pick('จังหวัดที่เกิดเหตุ', new RegExp(`^\\s*${c.province}`), c.province);
    await expect(combo('อำเภอ')).toBeEnabled({ timeout: 60_000 });
    await pick('อำเภอ', new RegExp(`^\\s*${c.district}`), c.district);
    await expect(combo('ตำบล')).toBeEnabled({ timeout: 60_000 });
    await pick('ตำบล', new RegExp(`^\\s*${c.subDistrict}`), c.subDistrict);
    return `${c.province} / ${c.district} / ${c.subDistrict}`;
  });
  await attemptP('ชื่อหมู่บ้านที่เกิดเหตุ', () => text('ชื่อหมู่บ้านที่เกิดเหตุ', c.village));
  await attemptP('ประเภทจุดเกิดเหตุ', () => pick('ประเภทจุดเกิดเหตุ', c.place));
  await attemptP('บาดเจ็บจากการทำงาน', () => radio('บาดเจ็บจากการทำงาน', 'ไม่ใช่'));
  await attemptP('ประเภทผู้บาดเจ็บ', () => pick('ประเภทผู้บาดเจ็บ', c.victim));
  await attemptP('ยานพาหนะผู้ป่วย', () => pick('ยานพาหนะผู้ป่วย', c.vehicle));
  await attemptP('ทะเบียนรถ', () => text('ทะเบียนรถ', c.plate));
  if (c.counterpart) await attemptP('ยานพาหนะคู่กรณี', () => pick('ยานพาหนะคู่กรณี', c.counterpart!));
  await attemptP('ส่งตรวจแอลกอฮอล์', () => pick('ส่งตรวจแอลกอฮอล์', c.alcoholTest));
  await attemptP('แอลกอฮอล์ผู้บาดเจ็บ', () => radio('แอลกอฮอล์ผู้บาดเจ็บ', c.alcohol));
  if (c.alcoholLevel) {
    await attemptP('ปริมาณแอลกอฮอล์ (mg%)', async () => {
      await root.locator('[data-path$="blood_alcohol_level"]').first().fill(c.alcoholLevel!);
      return c.alcoholLevel!;
    });
  }
  await attemptP('ยา/วัตถุออกฤทธิ์ต่อจิตประสาท', () => radio('ยา/วัตถุออกฤทธิ์ต่อจิตประสาท', c.drug));
  await attemptP('หมวกนิรภัย', () => radio('หมวกนิรภัย', c.helmet));
  await attemptP('โทรศัพท์', () => radio('โทรศัพท์', c.phone));
  await attemptP('กลไกการบาดเจ็บ', () => pick('กลไกการบาดเจ็บ', c.mechanism));
  await attemptP('เหตุการณ์และกิจกรรมขณะเกิดเหตุ', () => pick('เหตุการณ์และกิจกรรมขณะเกิดเหตุ', c.activity));
  await attemptP('ลักษณะการบาดเจ็บ', () => pick('ลักษณะการบาดเจ็บ', c.injuryType));
  await attemptP('ประวัติสลบ', async () => {
    await radio('ประวัติสลบตั้งแต่เกิดเหตุ', c.loc);
    if (c.locMinutes) {
      await root.locator('[data-path$="loss_of_consciousness_hours"]').first().fill('0');
      await root.locator('[data-path$="loss_of_consciousness_minutes"]').first().fill(c.locMinutes);
    }
    return `${c.loc}${c.locMinutes ? ` 0 ชม. ${c.locMinutes} นาที` : ''}`;
  });
  // ส่วนที่ 3 ICD10 สาเหตุ + ICD10 / BR / AIS
  await attemptP('ICD10 สาเหตุ', () => pick('ICD10 สาเหตุ (V, W, X, Y)', new RegExp(`^\\s*${c.cause[1]}`), c.cause[0]));
  for (const [i, [code, prefix, ais]] of c.icd.entries()) {
    const n = i + 1;
    await attemptP(`ICD10 ${n}`, async () => {
      if (!(await combo(`ICD10 ${n}`).isVisible().catch(() => false))) await root.getByRole('button', { name: /เพิ่มรายการ/ }).click();
      const icd = await pick(`ICD10 ${n}`, new RegExp(`^\\s*${prefix}`), code);
      const a = await pick(`AIS ${n}`, ais);
      const br = await combo(`BR ${n}`).inputValue().catch(() => '');
      return `${icd} · BR ${br || '-'} · AIS ${a}`;
    });
  }
  note(`ฟอร์ม PHER+ กรอกแล้ว: ${filledList.join(' · ')}`);
  if (skippedList.length) note(`ฟอร์ม PHER+ กรอกไม่ได้ / ข้าม: ${skippedList.join(' · ')}`);

  // บันทึก — 503 ไม่กดซ้ำ (ข้อความระบบ "ห้ามส่งคำขอซ้ำ")
  const save = main.getByRole('button', { name: /^(save )?บันทึก$/ }).filter({ visible: true }).first();
  await save.scrollIntoViewIfNeeded();
  await expect(save, 'ปุ่มบันทึกต้องกดได้').toBeEnabled({ timeout: 30_000 });
  const response = nurse.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(r.url()), { timeout: 60_000 });
  await save.click();
  const res = await response;
  if (res.status() !== 200) {
    const body = (await res.text().catch(() => '')).slice(0, 300);
    throw new Error(`บันทึกฟอร์มได้ ${res.status()} ${body} (ไม่กดซ้ำ — ร่างยังอยู่)`);
  }
  await expect(main.getByText('บันทึกข้อมูลทางคลินิกและเชื่อมโยงกลุ่มแล้ว', { exact: true }).first(), 'ต้องขึ้นแถบบันทึกสำเร็จ').toBeVisible({ timeout: 30_000 });
  return `ฟอร์ม Trauma Detail For Pher Plus บันทึกแล้ว (${filledList.length} ช่อง${skippedList.length ? ` · ข้าม ${skippedList.length}` : ''})`;
}

async function preparePher(page: Page, browser: Browser) {
  test.setTimeout(30 * 60_000);
  const key = 'TORM-PHER';
  const play = new TorPlay(page, key);
  const authorization = trackAuthorization(page);
  await gotoErDashboard(page);
  const only = process.env.TORM_PHER_HN;
  for (const c of PHER_CASES.filter((x) => !only || x.visit.hn === only)) {
    // ฟอร์ม 1 ฉบับต่อ Encounter — บันทึกแล้วข้าม
    const res = await page.request.get(`/cortex-api/clinical-form-groups?encounterId=${c.visit.en}&mode=committed&page=1&pageSize=100`, { headers: { authorization: authorization() } });
    // SBH Prod 9 พ.ย.: เปิดหน้าฟอร์มแล้วมี group "Trauma Detail For Pher Plus" ใน committed แต่ occurrences ว่าง (ยังไม่มีข้อมูล) → ข้ามเฉพาะที่มี occurrence
    const groups = res.ok() ? (((await res.json()) as { items?: { structure?: { name?: string }; occurrences?: unknown[] }[] }).items ?? []) : [];
    if (groups.some((g) => g.structure?.name === 'Trauma Detail For Pher Plus' && (g.occurrences?.length ?? 0) > 0)) {
      console.log(`  – ข้าม HN ${c.visit.hn}: มีฟอร์ม Trauma Detail For Pher Plus ที่บันทึกแล้ว`);
      continue;
    }
    const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
    const nurse = await context.newPage();
    const nursePlay = new TorPlay(nurse, `${key}-${c.visit.hn}`);
    const notes: string[] = [];
    let result: string | undefined;
    try {
      result = await nursePlay.step(`HN ${c.visit.hn} (${c.label}): หน้าต่าง Nurse → สร้างฟอร์ม Trauma Detail For Pher Plus → กรอกครบ 3 ส่วน → บันทึก`, async () => {
        await gotoVisit(nurse, c.visit);
        return fillPherForm(nurse, c, (t) => {
          notes.push(t);
          nursePlay.note(t);
        });
      });
    } finally {
      nursePlay.finish();
      await context.close().catch(() => undefined);
    }
    const failed = nursePlay.results.filter((r) => !r.ok).map((r) => `${r.title} — ${r.detail ?? ''}`);
    play.note(`HN ${c.visit.hn}: ${result ?? `ไม่สำเร็จ ${failed.join(' · ').slice(0, 300)}`}`);
    recordMockPatient(`TOR-M PHER`, { citizenId: '-', firstName: 'HN', familyName: c.visit.hn, gender: 'ชาย', birthDate: '-' }, c.visit, `${c.label} · ${result ?? 'บันทึกฟอร์มไม่สำเร็จ'} ‖ ${notes.join(' ‖ ').slice(0, 1500)}${failed.length ? ` ‖ ไม่สำเร็จ: ${failed.join(' · ').slice(0, 400)}` : ''}`);
  }
  play.finish();
  const failed = play.notes.filter((n) => /ไม่สำเร็จ/.test(n));
  expect(failed, `${key}: ฟอร์มที่บันทึกไม่สำเร็จ`).toEqual([]);
}

// ---------- TORM-OPD คนไข้ OPD ชื่อเสมือนจริง คัดกรองแล้ว (ผู้ใช้สั่ง 16 พ.ย. 2026 "คนไข้ OPD 1 คนสร้างทิ้งไว้ คัดกรองแล้ว") ----------
// ลงทะเบียนครบ (ไม่เปิด Visit ER) → เปิด Visit Walk-in คลินิกอายุรกรรมโรคทั่วไป → แบบคัดกรอง (แท็บคำขอ Walk-in) → ลงตารางแพทย์ (= เช็คอิน รอตรวจ)
// ไม่ลง OPD Note · ไม่ปิด Visit — ใช้ helper ชุดเดียวกับ BizSim OPD
// TORM_OPD_ILLNESS="<อาการ>" — เปลี่ยนอาการต่อราย (คำ 2 คำแรกใช้เป็นสรุปอาการ) · ผู้ใช้สั่ง 27 พ.ย. 2026 Mock 5 รายบน SBH Dev
// @TORM-OPD-ORDER (ผู้ใช้สั่ง 27 พ.ย. 2026 "Mock Data คนไข้ OPD แบบครบๆ สัก 1 คน" → SBH Dev · สั่ง Order ครบ ทิ้ง Visit ค้าง · ชื่อเสมือนจริง)
//   ขั้นเดียวกับ TORM-OPD + เช็คอิน (SBH Dev ลงตารางแล้วยัง "รอเช็คอิน") + แพทย์ (Super_User) สั่ง ยา / Lab / Imaging / หัตถการ แล้วส่งคำสั่ง · ไม่ลง OPD Note · ไม่จำหน่าย · ไม่ปิด Visit
//   รหัสตั้งต้น: ยา PARACETAMOL (ยา OPD ของ BizSim) + Lab / Imaging / หัตถการ ชุด Prod · เปลี่ยนด้วย TORM_OPD_ORDERS="MED0000619,LAB0000001,IMG0000012,ACT0005224" (IMG0000194 = X-ray ข้อเท้า ไม่เข้ากับอาการ → ใช้ CHEST)
const OPD_ORDERS = (process.env.TORM_OPD_ORDERS || (SYSTEM === 'dev-x' ? 'med0000008,SBHLAB76,SBHIMG1,89.52' : 'MED0000619,LAB0000001,IMG0000012,ACT0005224'))
  .split(',').map((c) => c.trim()).filter(Boolean);
const OPD_ORDER_ILLNESS = 'ไข้ ไอมีเสมหะสีเหลือง 4 วัน เจ็บหน้าอกเวลาไอ เหนื่อยเล็กน้อยเวลาเดินขึ้นบันได เบื่ออาหาร ซื้อยาลดไข้กินเองไม่ดีขึ้น';
const OPD_ILLNESS = process.env.TORM_OPD_ILLNESS || 'ปวดหลังส่วนล่างร้าวลงขาซ้าย 3 วัน หลังยกกระสอบข้าวสาร ปวดมากเวลาก้ม ไม่มีชา ไม่มีอ่อนแรง ปัสสาวะอุจจาระปกติ';

async function prepareOpdPatient(page: Page, opts: { orders?: boolean } = {}) {
  test.setTimeout(TEST_TIMEOUT);
  const key = opts.orders ? 'TORM-OPD-ORDER' : 'TORM-OPD';
  const illness = opts.orders ? process.env.TORM_OPD_ILLNESS || OPD_ORDER_ILLNESS : OPD_ILLNESS;
  const play = new TorPlay(page, key);
  const authorization = trackAuthorization(page);
  console.log(`\n===== ${key} (${SYSTEM}) — คนไข้ OPD ชื่อเสมือนจริง ${opts.orders ? 'สั่ง Order ครบ' : 'คัดกรองแล้ว'} · เริ่ม ${hhmm(new Date())} =====`);
  await gotoErDashboard(page);
  // TORM_RESUME=1 — ทำขั้นที่ค้างต่อกับคนไข้รายล่าสุด (สถานะใน .cache/torm-opd-<ระบบ>.json)
  const OPD_FILE = path.join(__dirname, '..', '.cache', `${key.toLowerCase()}-${SYSTEM}.json`);
  type OpdState = { patient: NewPatient; hn: string; visit: { vn?: string; en?: string }; done: string[]; summary: string[] };
  const st: Partial<OpdState> & { done: string[]; summary: string[] } =
    RESUME && fs.existsSync(OPD_FILE) ? JSON.parse(fs.readFileSync(OPD_FILE, 'utf8')) : { done: [], summary: [] };
  st.patient ??= await nextRealisticPatient(page, authorization());
  st.visit ??= {};
  const patient = st.patient;
  const name = `${patient.firstName} ${patient.familyName}`;
  const save = () => {
    fs.mkdirSync(path.dirname(OPD_FILE), { recursive: true });
    fs.writeFileSync(OPD_FILE, JSON.stringify(st, null, 2));
  };
  save();
  const must = async (id: string, title: string, body: () => Promise<string>) => {
    if (st.done.includes(id)) return console.log(`  – ข้าม (ทำไว้แล้ว): ${title}`);
    const result = await play.step(title, body);
    if (result === undefined) throw new Error(`${key}: ขั้น "${title}" ไม่สำเร็จ — หยุด · ทำต่อด้วย TORM_RESUME=1`);
    st.summary.push(result);
    st.done.push(id);
    save();
  };
  try {
    await must('register', `ลงทะเบียน ${name} (${patient.gender} เกิด ${patient.birthDate}) ครบข้อมูล ไม่เปิด Visit`, async () => {
      const r = await registerFull(page, patient, { withoutVisit: true });
      st.hn = r.hn;
      noteFilled(play, 'ลงทะเบียน', r.filled, r.skipped);
      return `ลงทะเบียน HN ${r.hn}`;
    });
    const hn = st.hn!;
    await must('open', 'เปิด Visit Walk-in คลินิกอายุรกรรมโรคทั่วไป', async () => {
      const v = await openWalkInVisit(page, hn);
      st.visit = { vn: v.vn, en: v.en };
      return `Visit OPD ${v.vn} · ${v.en}`;
    });
    // TORM_OPD_NO_SCREEN=1 — จบที่เปิด Visit Walk-in ไม่กรอกแบบคัดกรอง (ผู้ใช้สั่ง 27 พ.ย. 2026 "เอาไว้ถึงแค่ Walk-In พอ")
    if (process.env.TORM_OPD_NO_SCREEN !== '1') await must('screen','คัดกรอง (แบบคัดกรอง แท็บคำขอ Walk-in): การมาถึง · สัญญาณชีพ · น้ำหนัก / ส่วนสูง · อาการสำคัญ · ประวัติเจ็บป่วยปัจจุบัน', async () => {
      await preAssessmentFromWalkIn(page, hn, illness);
      return 'คัดกรองแล้ว';
    });
    // TORM_OPD_NO_SCHEDULE=1 — จบที่คัดกรอง ค้างแท็บคำขอ Walk-in (ผู้ใช้สั่ง 27 พ.ย. 2026 "ไม่ต้องลงตาราง")
    if (process.env.TORM_OPD_NO_SCHEDULE !== '1') await must('schedule', 'ลงตารางแพทย์ (= เช็คอิน รอตรวจ)', async () => {
      const s = await scheduleWalkInRequest(page, hn);
      return `ลงตาราง ${s.doctor} ช่วง ${s.slot} (รอตรวจ)`;
    });
    if (opts.orders) {
      await must('checkin', 'เช็คอิน Visit OPD (ช่องสถานะบนแถบหัว)', async () => {
        const q = await checkInOpdVisit(page, { hn, vn: st.visit!.vn!, en: st.visit!.en! } as ErVisit);
        return `เช็คอิน คิว ${q}`;
      });
      await must('orders', `แพทย์สั่ง Order ${OPD_ORDERS.join(' + ')} แล้วส่งคำสั่ง`, async () => {
        const { vn, en } = st.visit!;
        await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('main').getByText(`VN ${vn}`, { exact: true }).first(), 'เปิดหน้า EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
        await page.waitForTimeout(3_000);
        const cart = await orderOpdItems(page, OPD_ORDERS);
        return `ส่งคำสั่ง ${cart.map((t) => t.match(/\[[^\]]+\][^|]*/)?.[0]?.slice(0, 50) ?? t.slice(0, 50)).join(' / ')}`;
      });
    }
  } finally {
    if (st.hn) recordMockPatient(opts.orders ? 'TOR-M OPD ORDER' : 'TOR-M OPD', patient, { hn: st.hn, ...st.visit }, `${RESUME ? '(ทำต่อ TORM_RESUME) ' : ''}คนไข้ OPD ชื่อเสมือนจริง: ${st.summary.join(' · ')} · ยังไม่ตรวจ ค้าง Visit OPD${play.notes.length ? ` ‖ ข้อสังเกต: ${play.notes.join(' ‖ ')}` : ''}`);
    play.finish();
  }
  const failed = play.results.filter((r) => !r.ok);
  expect(failed.map((f) => `${f.title} — ${f.detail ?? ''}`), `${key}: ขั้นที่เตรียมไม่สำเร็จ`).toEqual([]);
}

test.describe(`Mock Data ชุด TOR (${SYSTEM})`, () => {
  test('TORM-OPD คนไข้ OPD ชื่อเสมือนจริง คัดกรองแล้ว รอตรวจ (ไม่ปิด Visit)', { tag: ['@TORM-OPD'] }, async ({ page }) => prepareOpdPatient(page));
  test('TORM-OPD-ORDER คนไข้ OPD ชื่อเสมือนจริง คัดกรอง + เช็คอิน + สั่ง Order ยา / Lab / Imaging / หัตถการ (ไม่ปิด Visit)', { tag: ['@TORM-OPD-ORDER'] }, async ({ page }) => prepareOpdPatient(page, { orders: true }));
  for (const plan of PLANS) {
    test(`${plan.key} ${plan.title}`, { tag: [`@${plan.key}`] }, async ({ page }) => prepare(page, plan));
  }
  test('TORM-HX คนไข้มีประวัติการรักษาครบ OPD + IPD + ER (Timeline ER ทุกขั้น เปิด Visit → Discharge)', { tag: ['@TORM-HX'] }, async ({ page, browser }) => prepareHistory(page, browser));
  test('TORM-HX-ER3 คนไข้ HX เปิด Visit ER ใหม่ Timeline: Triage → เริ่มรักษา → Retriage → CPR เริ่ม / บันทึก / หยุด → Order → Disposition', { tag: ['@TORM-HX-ER3'] }, async ({ page }) => prepareHxTimeline(page));
  test('TORM-PHER ฟอร์ม Trauma Detail For Pher Plus ให้คนไข้ Trauma ชื่อเหมือนจริง 2 ราย (Nurse)', { tag: ['@TORM-PHER'] }, async ({ page, browser }) => preparePher(page, browser));
  test('TORM-MC เหตุการณ์หมู่ 5 ราย กรอกครบทุกราย (READY) ยังไม่ส่งเหตุการณ์', { tag: ['@TORM-MC'] }, async ({ page }) => prepareMassCasualty(page));
  for (const profile of REAL_PROFILES) {
    test(`${profile.key} ${profile.title}`, { tag: [`@${profile.key}`] }, async ({ page, browser }) => prepareRealPatient(page, profile, browser));
  }
});
