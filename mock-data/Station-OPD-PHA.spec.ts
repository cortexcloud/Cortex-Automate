import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { actualMark, alerted, expected, filled, hideCompareTable, holdForClip, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../helpers/functions/evidence';
import { capturePrintJobs, pdfPages } from '../helpers/functions/print-capture';
import { BizSim, type StepCtx } from './bizsim';
import {
  OPD, addSelectedDrug, amountDue, answerOrderAlert, chargeItems, createInvoicesOnly, deleteCartRows, gotoEmr, openCpoe, payAllInCash, pharmacyTabsWithPatient,
  selectDrug, signOrders, type PrintCapture,
} from './bizsim-opd';
import { expect, test } from './fixtures';
import { STAT_INJ } from './station-act';
import { dayFromNow, openCreatePanel } from './station-apt';
import { CLINIC2, addClinic2, scheduleClinic2 } from './station-dc';
import { screenAndReady } from './station-dx';
import { norm, openWalkIn, scheduleAndCheckIn, type NurVisit } from './station-nur';
import {
  ASA, ATOR, PARA, PHA_ISSUES, callQueue, cancelInvoice, cellOf, closeRefillDialog, confirmCancelRx, createRx, dayPlusBe, dispenseOpenRx, drugTable,
  openCancelRx, openCreatePage, openPharmacy, openRx, peekRefillDialogAtPharmacy, planRefillRounds, printFromRx, refillSections, refillTasks, revertRx, rxHeader, rxHeaderText,
  rxNo, rxStep, searchApptOrder, snapPdf, tabRow, taskToCreatePage,
} from './station-pha';
import { hidePdf, showDoc } from './station-doc';
import { cancelSentOrder } from './station-csh';
import { closeRegVisit, createVisit, openVisitPanel, options, pickClinic, pickService, registerRegPatient } from './station-reg';
import { SYSTEM, addCoverageFirst } from './uat-er';
import type { NewPatient } from '../helpers/functions/test-data';

// หมวด PHA (ห้องยา 17 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 4 ธ.ค. 2026
// ผู้ใช้เลือก: จ่ายยาจริง + รับชำระ · ผู้ป่วยรวมตาม Flow · ทำข้อ Skip เดิมด้วย (004 / 009 / 012 — 012 ไม่มี Compound = ลง NOTE) · PHA-010 ผู้ป่วยต่างชาติใหม่ (ใช้ต่อ PHA-011)
// เทส (ผู้ป่วยใหม่ "UAT BIZSIM-PHA-…" รายละ 1 เทส · ปิด Visit ท้ายเทส) — รันทีละเทส เปิดจอ:
//   @PHA-001 = 001 / 008 / 009 / 002 / 012 · @PHA-003 = 003 / 004 · @PHA-005 = 005 / 006 · @PHA-007 · @PHA-010 = 010 / 011 · @PHA-013 = 013 / 014 / 015 · @PHA-016 · @PHA-017
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-PHA --headed --grep "@PHA-001" --project=chrome --no-deps --output=.cache/run-pha

const main = (page: Page) => page.getByRole('main');
const cartRow = (page: Page, code: string): Locator => main(page).getByRole('row').filter({ hasText: `[${code}]` }).first();
const thaiWords = (text: string) => [...new Set(text.match(/[\u0E00-\u0E7F]+/g) ?? [])];

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(90 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const open = new Map<string, string>();
  return { run, authorization, print, open };
}
type Case = Awaited<ReturnType<typeof startCase>>;

async function finishCase(page: Page, run: BizSim, open: Map<string, string>) {
  for (const [vn, hn] of [...open]) {
    await run.step(`ปิด Visit ${vn} ท้ายข้อ`, async (s) => {
      s.note(await closeRegVisit(page, hn, vn));
      open.delete(vn);
    }, { pre: true });
  }
  for (const [vn, hn] of open) console.log(`  ⚠ Visit ยังเปิดอยู่: HN ${hn} VN ${vn}`);
  console.log(`  ผล: ${await run.save()}`);
}

/** เตรียม: ผู้ป่วยใหม่ + Visit Walk-in + ลงตาราง + เช็คอิน + คัดกรอง / พร้อมตรวจ */
async function prepare(c: Case, page: Page, caseId: string): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step('เตรียม: ผู้ป่วยใหม่ + Visit + ลงตาราง + เช็คอิน', async (s) => {
    v = await openWalkIn(page, c.authorization(), c.print, caseId);
    c.open.set(v.vn, v.hn);
    Object.assign(c.run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}` });
    s.note(`HN ${v.hn} · VN ${v.vn} · EN ${v.en}`);
    s.note(await scheduleAndCheckIn(page, v));
    s.provide('visit');
  }, { pre: true });
  await c.run.step('เตรียม: คัดกรอง (V/S) + สถานะ พร้อมตรวจ', async (s) => {
    s.note(await screenAndReady(page, v!, caseId));
    s.provide('ready');
  }, { pre: true, needs: ['visit'] });
  return v;
}

/** เปิด EMR (Prod โหลดช้าเกิน 2 นาทีเป็นช่วง) → ลองใหม่ 1 ครั้ง */
async function emr(page: Page, v: { hn: string; vn: string; en: string }) {
  await gotoEmr(page, v.hn, v.vn, v.en).catch(async () => {
    await page.goto('/cortex/apps');
    await page.waitForTimeout(3_000);
    await gotoEmr(page, v.hn, v.vn, v.en);
  });
}

/** แถบเมนูขวา "การดำเนินการดูแลผู้ป่วย" กางทับปุ่มส่งคำสั่ง → คลิกแท็บคำสั่งการรักษา + ย้ายเมาส์ออก */
async function collapseCareMenu(page: Page) {
  await page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first().click().catch(() => undefined);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(1_000);
}

/** CPOE: เพิ่มยาทีละตัว (Home med) → คืนชื่อยาในตะกร้าต่อรหัส */
async function addDrugs(page: Page, drugs: { code: string; qty: string }[], reason: string): Promise<Record<string, string>> {
  const names: Record<string, string> = {};
  for (const d of drugs) {
    await page.mouse.move(400, 600);
    await selectDrug(page, d.code);
    await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
    const r = await addSelectedDrug(page, d.code, d.qty);
    if (r.alert) await answerOrderAlert(page, reason);
    const text = norm(await cartRow(page, d.code).innerText());
    names[d.code] = text.match(new RegExp(`\\[${d.code}\\]\\s*(.+?)\\s+(รับประทาน|ฉีด|ใช้|ทา|หยอด|พ่น|อม)`))?.[1] ?? '';
  }
  return names;
}

async function sign(page: Page, reason: string) {
  await collapseCareMenu(page);
  const r = await signOrders(page, reason);
  expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
}

/** การเงิน: ยอด > 0 ชำระเงินสด · ยอด 0 สร้างใบแจ้งหนี้ */
async function payOrInvoice(page: Page, hn: string, vn: string): Promise<string> {
  const items = (await chargeItems(page, hn, vn)).join(' | ').slice(0, 220);
  if ((await amountDue(page)) > 0) {
    const paid = await payAllInCash(page);
    return `ค่าใช้จ่าย: ${items} · ชำระเงินสด ${paid.amount.toFixed(2)} (ใบเสร็จ ${paid.receiptId})`;
  }
  return `ค่าใช้จ่าย: ${items} · ยอดต้องชำระ 0.00 → ใบแจ้งหนี้ ${await createInvoicesOnly(page)}`;
}

/** ใบยารอจัด → จัดยาแล้ว → ใบยาจัดแล้ว → ยืนยันรอจ่าย */
async function packVerify(s: StepCtx, page: Page, hn: string, id: string) {
  await openRx(page, hn, id, 'ใบยารอจัด');
  const packed = await rxStep(page, id, 'จัดยาแล้ว', 'pack');
  expect(packed, 'จัดยาแล้ว (pack)').toBeLessThan(300);
  await openRx(page, hn, id, 'ใบยาจัดแล้ว');
  const verified = await rxStep(page, id, 'ยืนยันรอจ่าย', 'verify');
  expect(verified, 'ยืนยันรอจ่าย (verify)').toBeLessThan(300);
  s.note(`ใบยา ${id}: จัดยาแล้ว ${packed} · ยืนยันรอจ่าย ${verified}`);
}

/** ใบรอจ่าย → เรียกคิว → เปิดใบยา (หัวใบยา คิว / ช่อง) → จ่ายยา → แท็บ จ่ายยาแล้ว */
async function callAndDispense(s: StepCtx, page: Page, hn: string, id: string): Promise<{ header: string }> {
  const call = await callQueue(page, hn, id);
  s.note(`เรียกคิว (tooltip "${call.tooltip}") → ${call.status} ${call.body}`);
  expect(call.status, 'เรียกคิว').toBeLessThan(300);
  await openRx(page, hn, id, 'ใบรอจ่าย');
  const header = await rxHeaderText(page, id);
  s.note(`หัวใบยาหลังเรียกคิว: ${header.slice(0, 200)}`);
  // หลักฐาน PHA-002: คิว / ช่องบนหัวใบยา เทียบช่องที่เลือกตอนเข้าห้องยา (ตรวจหลักฐาน 4 ธ.ค.: กรอบเดิมอยู่ที่เลขใบยา ไม่ใช่คิว / ช่อง)
  const queueNo = header.match(/คิว: ?(\S+)/)?.[1] ?? '-';
  const counterNo = header.match(/ช่อง: ?(\S+)/)?.[1] ?? '-';
  await showCompareTable(page, `หัวใบยา ${id.split('-').pop()} หลังเรียกคิว`, ['หัวใบยา', 'ค่าที่ควรเป็น'], [
    { label: 'คิว', values: [queueNo, 'มีเลขคิว'], same: /^[A-Z]\d+/.test(queueNo), result: '✓ มี' },
    { label: 'ช่อง', values: [counterNo, `${OPD.pharmacy.counter} (ช่องที่เลือกตอนเข้าห้องยา)`], same: counterNo === OPD.pharmacy.counter },
  ], { side: 'bottom' });
  const queueEl = main(page).getByText(queueNo, { exact: true }).filter({ visible: true }).first();
  const counterEl = main(page).getByText(/^ช่อง: ?\S+$/).filter({ visible: true }).first();
  const extra = [];
  if (await queueEl.isVisible().catch(() => false)) extra.push(expected(queueEl));
  if (await counterEl.isVisible().catch(() => false)) extra.push(expected(counterEl));
  await markEvidence(expected(rxHeader(page, id)), ...extra);
  await snapEvidence(page, `หัวใบยาหลังเรียกคิว — คิว ${queueNo} ช่อง ${counterNo}`);
  await hideCompareTable(page);
  const d = await dispenseOpenRx(page, id);
  s.note(`จ่ายยา → ${d.status} (หน้าต่าง "${d.review.slice(0, 60)}")`);
  expect(d.status, 'จ่ายยา (dispense)').toBeLessThan(300);
  const row = await tabRow(page, 'จ่ายยาแล้ว', hn, id.split('-').pop());
  expect(row, `ใบยา ${id} ต้องอยู่แท็บ จ่ายยาแล้ว`).toBeTruthy();
  await markEvidence(expected(row!));
  await snapEvidence(page, `ห้องยา — จ่ายยาแล้ว (${id})`);
  return { header };
}

/** สร้างใบยาจาก Order รอยืนยัน (เปิดหน้าใหม่) → เลขใบยา */
async function createFromPending(page: Page, hn: string): Promise<string> {
  const p = await openCreatePage(page, hn);
  expect(p.found, `ผู้ป่วย HN ${hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
  const r = await createRx(page);
  expect(r.id, `สร้างใบยาไม่สำเร็จ: ${r.status} ${r.body}`).toBeTruthy();
  return r.id!;
}

/** ตรวจข้อความฉลากยา: ชื่อผู้ป่วย / HN / ชื่อยา / จำนวน / วิธีใช้ / วันที่จ่าย */
function labelChecks(text: string, v: NurVisit, names: string[], lang: 'TH' | 'EN'): { ok: boolean; parts: string[] } {
  const today = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Bangkok' }).split('/');
  const dateBe = `${today[0]}/${today[1]}/${Number(today[2]) + 543}`;
  const checks: [string, boolean][] = [
    ['ชื่อ-สกุล', text.includes(v.patient.firstName)],
    ['HN', text.includes(v.hn)],
    ...names.map((n): [string, boolean] => [`ชื่อยา ${n.slice(0, 30)}`, text.includes(n)]),
    ['จำนวน', lang === 'TH' ? /จ\S*นวน \[\d+/.test(text) || /\(\d+\) tablet/.test(text) : /Qty \[\d+/.test(text)],
    ['วิธีใช้', lang === 'TH' ? /รับประทาน/.test(text) : /Take orally/i.test(text)],
    ['วันที่จ่าย', text.includes(dateBe)],
  ];
  return { ok: checks.every(([, x]) => x), parts: checks.map(([k, x]) => `${k} ${x ? '✓' : '✗'}`) };
}

// ─────────────────────────────────────────────────────────────────────────────
test(`PHA-001 สร้างใบยา + ฉลากยา TH (008 / 009) + จัดยา เรียกคิว จ่ายยา (002) (${SYSTEM})`, { tag: '@PHA-001' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-001', 'สร้างใบยา / ฉลากยาภาษาไทย / พิมพ์ฉลากซ้ำ / จัดยา เรียกคิว จ่ายยา / Compound');
  const { run } = c;
  let v: NurVisit | undefined;
  let rx: string | undefined;
  let cpoeNames: Record<string, string> = {};
  let firstLabel = '';
  try {
    v = await prepare(c, page, 'PHA-001');
    await run.step(`เตรียม: แพทย์สั่งยา 2 รายการ (${PARA.code} + ${ASA.code}) แล้วส่งคำสั่ง`, async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      cpoeNames = await addDrugs(page, [PARA, ASA], 'Station-OPD PHA-001');
      await sign(page, 'Station-OPD PHA-001');
      await markEvidence(expected(cartRow(page, PARA.code)), expected(cartRow(page, ASA.code)));
      await snapEvidence(page, 'CPOE — ส่งคำสั่งยา 2 รายการ');
      s.note(`ชื่อยาใน CPOE: ${Object.entries(cpoeNames).map(([k, n]) => `[${k}] ${n}`).join(' · ')}`);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('PHA-001 ขั้น 1-2 เมนูห้องยา > ห้องยาชั้น 1 > เลือกคนไข้ (Order รอยืนยัน) > หน้าสร้างใบยา', async (s) => {
      const p = await openCreatePage(page, v!.hn);
      expect(p.found, `HN ${v!.hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
      const t = await drugTable(page, [PARA.code, ASA.code]);
      s.note(`หัวตารางยา: ${t.heads.filter(Boolean).join(' | ')}`);
      for (const r of t.rows) s.note(`แถว ${r.code}: ${r.text.slice(0, 200)}`);
      const top = norm(await main(page).innerText()).slice(0, 900);
      // ปัญหาเดิม 1: ชื่อยาไม่ตรง CPOE
      const mismatch = t.rows.filter((r) => cpoeNames[r.code] && !r.text.includes(cpoeNames[r.code]));
      if (mismatch.length) await s.bug(PHA_ISSUES.rxNameMismatch, `ชื่อยาหน้าสร้างใบยาไม่ตรง CPOE: ${mismatch.map((r) => `${r.code} CPOE "${cpoeNames[r.code]}" / ห้องยา "${r.text.slice(0, 80)}"`).join(' · ')}`, { target: mismatch[0].row });
      else s.fixed(PHA_ISSUES.rxNameMismatch, `ชื่อยาตรง CPOE ครบ ${t.rows.length} รายการ`);
      // ปัญหาเดิม 2: EN
      const en = main(page).getByText(v!.en).first();
      if (await en.isVisible().catch(() => false)) {
        s.fixed(PHA_ISSUES.rxNoEn, `แสดง ${v!.en}`);
        await markEvidence(expected(en));
      } else await s.bug(PHA_ISSUES.rxNoEn, `หน้าสร้างใบยาไม่มี EN ${v!.en}`, { target: t.table });
      // ปัญหาเดิม 3: สถานะผู้ป่วย
      const status = main(page).getByText(/^(พร้อมตรวจ|รอตรวจ|กำลังตรวจ|ตรวจเสร็จ|รอผล)$/).filter({ visible: true }).first();
      if (await status.isVisible().catch(() => false)) {
        s.fixed(PHA_ISSUES.rxNoStatus, `แสดงสถานะ "${norm(await status.innerText())}"`);
        await markEvidence(expected(status));
      } else await s.bug(PHA_ISSUES.rxNoStatus, `หน้าสร้างใบยาไม่แสดงสถานะผู้ป่วย (ข้อความหัว: ${top.slice(0, 160)})`, { target: t.table });
      // ปัญหาเดิม 4: ราคาต่อหน่วย
      const prices = t.rows.map((r) => ({ r, p: cellOf(r, /ราคาต่อหน่วย|ราคา\/หน่วย/) }));
      const noPrice = prices.filter(({ p }) => !p || !/\d/.test(p));
      s.note(`ราคาต่อหน่วย: ${prices.map(({ r, p }) => `${r.code} "${p ?? 'ไม่มีคอลัมน์'}"`).join(' · ')}`);
      if (noPrice.length) {
        // หลักฐาน: วงเฉพาะช่องราคาต่อหน่วย + ตารางเทียบ ราคารวม ÷ จำนวน (ตรวจหลักฐาน 4 ธ.ค.: กรอบเดิมล้อมทั้งแถว)
        const idx = t.heads.findIndex((h) => /ราคาต่อหน่วย|ราคา\/หน่วย/.test(h));
        const cell = (r: (typeof t.rows)[number]) => r.row.locator(':scope > td').nth(idx);
        const num = (x?: string) => Number((x ?? '').replace(/,/g, '').match(/[\d.]+/)?.[0] ?? NaN);
        const qIdx = t.heads.findIndex((h) => /^จำนวน/.test(h));
        const qtyOf = new Map<string, number>();
        for (const { r } of prices) {
          const qc = r.row.locator(':scope > td').nth(qIdx);
          const v = qIdx >= 0 ? await qc.locator('input').first().inputValue().catch(() => '') : '';
          qtyOf.set(r.code, num(v || cellOf(r, /จำนวน/)));
        }
        const rows: CompareRow[] = prices.map(({ r, p }) => {
          const total = num(cellOf(r, /ราคารวม/));
          // จำนวนอยู่ในช่องกรอก (innerText ของเซลล์มีแค่ "tablet คงเหลือ 81,392" — ตรวจหลักฐาน 4 ธ.ค. หารผิด)
          const qty = qtyOf.get(r.code) ?? NaN;
          return { label: r.code, values: [p ?? 'ไม่มีคอลัมน์', qty ? `${(total / qty).toFixed(2)} (${total.toFixed(2)} ÷ ${qty})` : '-'], same: !!p && /\d/.test(p) };
        });
        await showCompareTable(page, 'ราคาต่อหน่วย: หน้าสร้างใบยา เทียบ ราคารวม ÷ จำนวน', ['หน้าสร้างใบยา', 'ราคารวม ÷ จำนวน'], rows, { side: 'bottom' });
        if (idx >= 0) await markEvidence(...noPrice.slice(1).map(({ r }) => expected(cell(r))));
        await s.bug(PHA_ISSUES.rxNoUnitPrice, `หน้าสร้างใบยา คอลัมน์ราคาต่อหน่วยแสดง ${noPrice.map(({ r, p }) => `${r.code} "${p ?? 'ไม่มีคอลัมน์'}"`).join(' · ')} (ราคารวม ÷ จำนวน = ${rows.map((x) => x.values[1]).join(' · ')})`, { target: idx >= 0 ? cell(noPrice[0].r) : noPrice[0].r.row });
        await hideCompareTable(page);
      } else s.fixed(PHA_ISSUES.rxNoUnitPrice, prices.map(({ r, p }) => `${r.code} ${p}`).join(' · '));
      // ปัญหาเดิม 5: เบิกไม่ได้
      const nonClaim = t.heads.find((h) => /เบิกไม่ได้/.test(h));
      if (nonClaim) {
        s.fixed(PHA_ISSUES.rxNoNonClaim, `มีคอลัมน์ "${nonClaim}" (${t.rows.map((r) => `${r.code} ${cellOf(r, /เบิกไม่ได้/)}`).join(' · ')})`);
        await markEvidence(expected(t.table.locator('thead th').filter({ hasText: 'เบิกไม่ได้' }).first()));
      } else await s.bug(PHA_ISSUES.rxNoNonClaim, `หัวตารางไม่มีคอลัมน์เบิกไม่ได้ (${t.heads.filter(Boolean).join(' | ')})`, { target: t.table.locator('thead').first() });
      await markEvidence(...t.rows.map((r) => expected(r.row)));
      await snapEvidence(page, 'หน้าสร้างใบยา — รายการยา / EN / สถานะ / ราคา');
      s.provide('createPage');
    }, { needs: ['ordered'] });
    await run.step('PHA-001 ขั้น 3-4 กดสร้างใบยา → ใบยามีรายการครบตาม Order', async (s) => {
      const r = await createRx(page);
      s.note(`POST /opd/prescriptions → ${r.status} ${r.body.slice(0, 160)}`);
      expect(r.id, 'ต้องได้เลขใบยา').toBeTruthy();
      rx = r.id!;
      c.run.facts.rx = rx;
      await openRx(page, v!.hn, rx, 'ใบยารอจัด');
      const t = await drugTable(page, [PARA.code, ASA.code]);
      s.note(`ใบยา ${rx}: ${t.rows.map((r) => r.text.slice(0, 120)).join(' ‖ ')}`);
      expect(t.rows.map((r) => r.code), 'ใบยาต้องมียาครบ 2 รายการตาม Order').toEqual([PARA.code, ASA.code]);
      await markEvidence(expected(rxHeader(page, rx)), ...t.rows.map((r) => expected(r.row)));
      await snapEvidence(page, `ใบยา ${rx} — รายการครบตาม Order`);
      s.provide('rx');
    }, { needs: ['createPage'] });
    await run.step('PHA-008 พิมพ์ฉลากยาภาษาไทย (พิมพ์ฉลากยาทั้งหมด) → ตรวจข้อมูลบนฉลาก', async (s) => {
      const p = await printFromRx(page, c.print, 'พิมพ์ฉลากยาทั้งหมด');
      s.note(`งานพิมพ์ ${p.texts.length} ชุด${p.errs.length ? ` · API error: ${p.errs.join(' | ')}` : ''}${p.notices.length ? ` · แจ้งเตือน: ${p.notices.join(' | ')}` : ''}`);
      if (!p.texts.length) {
        await s.bug(PHA_ISSUES.labelPrint, `ใบยา ${rx} → พิมพ์ใบยา ▾ → พิมพ์ฉลากยาทั้งหมด → ไม่มีงานพิมพ์ ${p.errs.join(' | ') || '(ไม่มีข้อความบนจอ)'}`, { target: rxHeader(page, rx!) });
        return;
      }
      s.fixed(PHA_ISSUES.labelPrint, `พิมพ์ฉลากยาภาษาไทยได้ (${p.texts.length} งานพิมพ์)`);
      firstLabel = p.texts.join(' ‖ ');
      const names = [PARA.name, cpoeNames[ASA.code] || ASA.name];
      const chk = labelChecks(firstLabel, v!, names, 'TH');
      s.note(`ตรวจฉลาก: ${chk.parts.join(' · ')} · คำเตือน: ${/คำเตือน|ระวัง|ห้าม/.test(firstLabel) ? 'มี' : 'ไม่มีบนฉลาก'}`);
      s.note(`ข้อความฉลาก: ${firstLabel.slice(0, 600)}`);
      await snapPdf(page, p.pdfs[0], 'ฉลากยาภาษาไทย (พิมพ์ฉลากยาทั้งหมด)', [v!.hn, PARA.name, /รับประทาน/, /จ\S*นวน/]);
      expect(chk.ok, `ฉลากยาต้องมีข้อมูลครบ: ${chk.parts.join(' · ')}`).toBe(true);
      s.provide('label');
    }, { needs: ['rx'] });
    await run.step('PHA-009 สั่งพิมพ์ฉลากซ้ำจากใบยาเดิม → ข้อมูลตรงกับครั้งแรก', async (s) => {
      const p = await printFromRx(page, c.print, 'พิมพ์ฉลากยาทั้งหมด');
      expect(p.texts.length, `พิมพ์ซ้ำต้องได้งานพิมพ์ ${p.errs.join(' | ')}`).toBeGreaterThan(0);
      const again = p.texts.join(' ‖ ');
      const same = again === firstLabel;
      s.note(`พิมพ์ซ้ำ ${p.texts.length} งานพิมพ์ · ข้อความ${same ? 'ตรงกับครั้งแรกทุกตัวอักษร' : 'ต่างจากครั้งแรก'}`);
      if (!same) s.note(`ครั้งที่ 2: ${again.slice(0, 400)}`);
      await snapPdf(page, p.pdfs[0], 'ฉลากยาพิมพ์ซ้ำ (ครั้งที่ 2)', [v!.hn, PARA.name]);
      expect(same, 'ฉลากที่พิมพ์ซ้ำต้องตรงกับครั้งแรก').toBe(true);
    }, { needs: ['label'] });
    await run.step('PHA-002 ขั้น 1-2 กดจัดยาแล้ว → ยืนยันรอจ่าย', async (s) => {
      await packVerify(s, page, v!.hn, rx!);
      s.provide('verified');
    }, { needs: ['rx'] });
    await run.step('เตรียม: การเงินชำระ / สร้างใบแจ้งหนี้', async (s) => {
      s.note(await payOrInvoice(page, v!.hn, v!.vn));
      s.provide('paid');
    }, { pre: true, needs: ['verified'] });
    await run.step('PHA-002 ขั้น 3-5 เรียกคิวที่ห้องยา → ช่องรับยา → ยืนยันจ่ายยา → สถานะจ่ายแล้ว', async (s) => {
      const { header } = await callAndDispense(s, page, v!.hn, rx!);
      const counter = header.match(/ช่อง: ?(\S+)/)?.[1] ?? '';
      if (counter === OPD.pharmacy.counter) s.fixed(PHA_ISSUES.counterWrong, `หัวใบยาหลังเรียกคิว "ช่อง: ${counter}" ตรงกับช่องที่เลือกตอนเข้าห้องยา (ช่อง ${OPD.pharmacy.counter})`);
      else await s.bug(PHA_ISSUES.counterWrong, `เข้าห้องยาชั้น 1 ช่อง ${OPD.pharmacy.counter} → เรียกคิว → หัวใบยาแสดง "ช่อง: ${counter || '-'}"`, { target: rxHeader(page, rx!) });
    }, { needs: ['paid'] });
    await run.step('PHA-012 สร้างใบยา Compound + พิมพ์ฉลาก Compound', async (s) => {
      s.na('SBH Prod ยังไม่มีการสั่งยา Compound ใน CPOE (สำรวจ 4 ธ.ค. — ไม่มีตัวเลือก / ปุ่ม Compound) → ทดสอบไม่ได้ (ผู้ใช้ให้ลง NOTE)');
    });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`PHA-003 จ่ายยา Stat ให้หน่วยบริการ + PHA-004 ยาฉีดตามนัด (${SYSTEM})`, { tag: '@PHA-003' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-003', 'จ่ายยา Stat ให้หน่วยบริการ / จ่ายยาที่ใช้ฉีดตามนัด');
  const { run } = c;
  let v: NurVisit | undefined;
  const rxs: string[] = [];
  try {
    v = await prepare(c, page, 'PHA-003');
    await run.step(`เตรียม: แพทย์สั่งยาฉีด Stat ${STAT_INJ.code} + ยากลับบ้าน ${PARA.code} แล้วส่งคำสั่ง`, async (s) => {
      Object.assign(OPD.stat, STAT_INJ);
      await emr(page, v!);
      await openCpoe(page);
      await page.mouse.move(400, 600);
      await selectDrug(page, STAT_INJ.code);
      await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(2_000);
      const label = main(page).locator('label').filter({ hasText: /^\s*STAT\s*$/ }).filter({ visible: true }).first();
      await label.click();
      await expect(label.locator('input[type=checkbox]'), 'ช่อง STAT ต้องถูกติ๊ก').toBeChecked({ timeout: 10_000 });
      const added = await addSelectedDrug(page, STAT_INJ.code, STAT_INJ.qty);
      if (added.alert) await answerOrderAlert(page, 'Station-OPD PHA-003');
      await addDrugs(page, [PARA], 'Station-OPD PHA-003');
      await sign(page, 'Station-OPD PHA-003');
      await markEvidence(expected(cartRow(page, STAT_INJ.code)), expected(cartRow(page, PARA.code)));
      await snapEvidence(page, 'CPOE — ยาฉีด Stat + ยากลับบ้าน');
      s.note(`STAT: ${norm(await cartRow(page, STAT_INJ.code).innerText()).slice(0, 160)}`);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('PHA-003 ขั้น 1 สร้างใบยาของ Order Stat (Order รอยืนยัน)', async (s) => {
      for (let i = 0; i < 3; i++) {
        const p = await openCreatePage(page, v!.hn);
        if (!p.found) break;
        const t = await drugTable(page, [STAT_INJ.code, PARA.code]);
        s.note(`หน้าสร้างใบยารอบ ${i + 1}: ${t.rows.map((r) => r.text.slice(0, 110)).join(' ‖ ')}`);
        const r = await createRx(page);
        s.note(`สร้างใบยา → ${r.status} ${r.body.slice(0, 160)}`);
        expect(r.id, 'ต้องได้เลขใบยา').toBeTruthy();
        for (const id of (r.body.match(/\d{6}-\d{5}/g) ?? [r.id!])) if (!rxs.includes(id)) rxs.push(id);
      }
      c.run.facts.rx = rxs.join(', ');
      expect(rxs.length, 'ต้องได้ใบยาอย่างน้อย 1 ใบ').toBeGreaterThan(0);
      s.provide('rx');
    }, { needs: ['ordered'] });
    await run.step('PHA-003 ขั้น 4 กรณีมีใบยามากกว่า 1 ใบ ทุกใบมีเลขคิว', async (s) => {
      await tabRow(page, 'ใบยารอจัด', v!.hn);
      const rows = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: v!.hn });
      const texts = (await rows.allInnerTexts()).map(norm);
      s.note(`ใบยารอจัดของ HN ${v!.hn}: ${texts.length} ใบ — ${texts.map((t) => t.slice(0, 70)).join(' ‖ ')}`);
      const noQueue = texts.filter((t) => !/^[A-Z]\d{3}/.test(t));
      await markEvidence(...(await rows.all()).map((r) => expected(r.locator('td').first())));
      await snapEvidence(page, 'ใบยารอจัด — เลขคิวของทุกใบ');
      if (texts.length < 2) s.note('ระบบรวม Stat + ยากลับบ้านเป็นใบเดียว (ไม่มีใบยามากกว่า 1 ใบให้ตรวจ)');
      expect(noQueue, 'ทุกใบยาต้องมีเลขคิว').toEqual([]);
    }, { needs: ['rx'] });
    await run.step('PHA-003 ขั้น 2 จัดยาและยืนยันรอจ่าย', async (s) => {
      for (const id of rxs) await packVerify(s, page, v!.hn, id);
      s.provide('verified');
    }, { needs: ['rx'] });
    await run.step('เตรียม: การเงินชำระ / สร้างใบแจ้งหนี้', async (s) => {
      s.note(await payOrInvoice(page, v!.hn, v!.vn));
      s.provide('paid');
    }, { pre: true, needs: ['verified'] });
    await run.step('PHA-003 ขั้น 3 จ่ายยา Stat ให้หน่วยบริการ / คนไข้', async (s) => {
      for (const id of rxs) await callAndDispense(s, page, v!.hn, id);
    }, { needs: ['paid'] });
    await run.step('PHA-004 ยาฉีดตามนัด: สร้างนัด → เพิ่ม Order → ค้นหายาฉีด (ไม่กดสร้างนัด)', async (s) => {
      await openCreatePanel(page, v!.hn, OPD.service, dayFromNow(1));
      const slot = main(page).locator('.ant-radio-wrapper').filter({ hasText: /\d\d:\d\d - \d\d:\d\d/ }).filter({ visible: true });
      if (!(await slot.filter({ has: page.locator('.ant-radio-checked') }).count())) await slot.filter({ hasNot: page.locator('.ant-radio-disabled') }).first().click();
      await main(page).getByRole('button', { name: /เพิ่ม Order/ }).click();
      const dialog = page.getByRole('dialog').filter({ hasText: 'Order สำหรับนัดหมาย' });
      await expect(dialog).toBeVisible({ timeout: 20_000 });
      const found: string[] = [];
      const searched: CompareRow[] = [];
      const box = dialog.getByPlaceholder(/ค้นหา/).first();
      for (const k of [STAT_INJ.code, 'vincristine', PARA.code]) {
        const opts = await searchApptOrder(page, dialog, k);
        s.note(`ค้น "${k}": ${opts.length ? opts.slice(0, 4).join(' | ') : 'ไม่พบตัวเลือก'}`);
        const drugs = opts.filter((o) => /\[MED\d+\]/.test(o));
        found.push(...drugs);
        searched.push({ label: `ค้น "${k}"`, values: [opts.length ? opts.slice(0, 2).join(' | ') : 'ไม่พบตัวเลือก (รายการว่าง)', 'พบยา [MED…]'], same: drugs.length > 0 });
        // หลักฐานทีละคำค้น: ช่องค้นหา + รายการผลค้น (ว่าง) ค้างไว้ในภาพ (ตรวจหลักฐาน 4 ธ.ค.: ภาพเดิมไม่เห็นผลค้น)
        const drop = page.locator('.ant-select-dropdown:visible, .ant-empty:visible').last();
        await markEvidence(filled(box), ...((await drop.isVisible().catch(() => false)) ? [expected(drop)] : []));
        await snapEvidence(page, `Order สำหรับนัดหมาย — ค้น ${k} → ${drugs.length ? 'พบยา' : 'ไม่พบ'}`);
      }
      const tabs = (await dialog.locator('.ant-tabs-tab, .ant-segmented-item, .ant-radio-button-wrapper').allInnerTexts()).map(norm).filter(Boolean);
      s.note(`ตัวเลือกในหน้าต่าง: ${tabs.join(' | ')}`);
      await showCompareTable(page, 'Order สำหรับนัดหมาย: ผลค้นยา', ['ผลค้นที่ระบบแสดง', 'ค่าที่ควรเป็น'], searched, { side: 'bottom' });
      if (!found.length) await s.bug(PHA_ISSUES.apptNoDrug, `สร้างนัด (${OPD.service}) → เพิ่ม Order → "Order สำหรับนัดหมาย" ค้น ${STAT_INJ.code} / vincristine / ${PARA.code} ไม่พบยา (ค้น Lab พบ) → สั่งยาฉีดล่วงหน้าตามนัดไม่ได้ จึงไม่มี Order ยาฉีดไปห้องยาเมื่อมาตามนัด`, { target: dialog.getByPlaceholder(/ค้นหา/).first() });
      else s.note(`พบยา: ${found.slice(0, 3).join(' | ')} (ยังไม่ทดสอบต่อถึงห้องยา — ถามผู้ใช้)`);
      await hideCompareTable(page);
      await page.keyboard.press('Escape');
      await dialog.locator('.ant-modal-close').click().catch(() => undefined);
    }, { needs: ['visit'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

/**
 * Visit มารับยา Refill — Prod ไม่มีบริการ "รับยาต่อเนื่อง (Refill)" (4 ธ.ค.) → ลอง "ยากลาง" ก่อน
 * เปิดไม่ได้ → เก็บภาพ + ละทิ้งคำขอ แล้วเปิด Walk-in คลินิกอายุรกรรมแทน
 */
async function refillVisit(s: StepCtx, c: Case, page: Page, hn: string, patient: NewPatient): Promise<string> {
  const record = { label: 'Station-OPD PHA Refill', patient, hn };
  await openVisitPanel(page, hn);
  try {
    const row = await pickService(page, 'ยากลาง');
    s.note(`แถวบริการ: ${norm(await row.innerText()).slice(0, 160)}`);
    await addCoverageFirst(page, OPD.coverage);
    const v = await createVisit(page, c.print, { ...record, detail: 'มารับยา Refill (บริการ ยากลาง)' });
    s.note(`Visit บริการ "ยากลาง" ${v.vn} · EN ${v.ens.join(', ')}`);
    return v.vn;
  } catch (error) {
    s.note(`เปิด Visit บริการ "ยากลาง" ไม่ได้: ${(error as Error).message.split(/\r?\n/)[0].slice(0, 200)}`);
    await snapEvidence(page, 'Visit บริการ ยากลาง เปิดไม่ได้');
    const discard = main(page).getByRole('button', { name: 'ละทิ้งคำขอ' });
    if (await discard.count()) {
      await discard.click();
      const ok = page.locator('[role=dialog]:visible, .ant-popconfirm:visible, .ant-modal-confirm:visible').getByRole('button', { name: /ละทิ้ง|ยืนยัน|ตกลง/ }).first();
      if (await ok.waitFor({ timeout: 2_000 }).then(() => true, () => false)) await ok.click();
      await page.waitForTimeout(1_500);
    }
  }
  // ละทิ้งคำขอแล้วแผงยังจำแถว "ยากลาง" + สิทธิเดิมไว้ (4 ธ.ค.) → ลบแถวยากลาง · สิทธิมีแล้วไม่ต้องเพิ่มซ้ำ
  const svc = main(page).getByRole('row').filter({ hasText: 'ยากลาง' }).filter({ hasText: 'Walk-in' }).first();
  if (await svc.count()) {
    await svc.locator('td').last().locator('button, .anticon, svg').first().click();
    const ok = page.locator('.ant-popconfirm:visible, .ant-modal-confirm:visible, [role=dialog]:visible').getByRole('button', { name: /ลบ|ยืนยัน|ตกลง|OK/ }).first();
    if (await ok.waitFor({ timeout: 2_000 }).then(() => true, () => false)) await ok.click();
    await expect(svc).toBeHidden({ timeout: 10_000 });
  }
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  const covered = main(page).getByRole('row').filter({ hasText: OPD.coverage }).first();
  if (!(await covered.count())) await addCoverageFirst(page, OPD.coverage);
  else s.note(`สิทธิ ${OPD.coverage} อยู่ในแผงแล้ว (จากคำขอเดิม)`);
  const v = await createVisit(page, c.print, { ...record, detail: 'Walk-in มารับยา Refill' });
  s.note(`Visit Walk-in (มารับยา Refill) ${v.vn} · EN ${v.ens.join(', ')}`);
  return v.vn;
}

// ─────────────────────────────────────────────────────────────────────────────
test(`PHA-005 Refill จ่ายยางวดแรก (${SYSTEM})`, { tag: '@PHA-005' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-005', 'Refill: จ่ายยางวดแรก / จ่ายยางวดที่ถึงกำหนด (มาตรงวัน)');
  const { run } = c;
  let v: NurVisit | undefined;
  let rx: string | undefined;
  try {
    v = await prepare(c, page, 'PHA-005');
    // รันซ้ำ 4 ธ.ค. ~19:30 (ผู้ใช้สั่งหลังทัก SBH-4721): รอบแรกเดิมตั้งวันที่ = วันนี้เอง (dayOffsets [0]) ซึ่งตรงกับวันจ่ายครั้งนี้
    // → หน้าสร้างใบยาติ๊กรอบนั้นให้ตามแผน ไม่ใช่บั๊ก · ผู้ใช้เล่นเองด้วยวันที่ตามระบบแล้วไม่ติ๊ก → ใช้วันที่ตามที่ระบบคำนวณ (ไม่แก้วันที่)
    await run.step(`เตรียม: แพทย์สั่ง ${PARA.code} 30 เม็ด + แผน Refill 2 รอบ × 10 ทุก 7 วัน (วันที่รอบตามที่ระบบคำนวณ) แล้วส่งคำสั่ง`, async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await addDrugs(page, [{ code: PARA.code, qty: '30' }], 'Station-OPD PHA-005');
      const plan = await planRefillRounds(page, PARA, '7', ['10', '10']);
      s.note(`วันที่รอบ: ${plan.dates}`);
      await sign(page, 'Station-OPD PHA-005 Refill');
      await markEvidence(expected(cartRow(page, PARA.code)));
      await snapEvidence(page, 'CPOE — ยา Refill ส่งคำสั่งแล้ว');
      s.note(`ตะกร้า: ${norm(await cartRow(page, PARA.code).innerText()).slice(0, 160)}`);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('PHA-005 ขั้น 1 + 3 สร้างใบยาของงวดแรก · ตรวจจำนวนเบิกได้ / จ่าย / คงเหลือของแต่ละงวด', async (s) => {
      const p = await openCreatePage(page, v!.hn);
      expect(p.found, `HN ${v!.hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
      const t = await drugTable(page, [PARA.code]);
      s.note(`แถวจ่ายครั้งนี้: ${t.rows[0]?.text.slice(0, 200)}`);
      const sections = await refillSections(page);
      s.note(`ส่วนยา Refill: ${sections.join(' ‖ ') || 'ไม่พบ'}`);
      // SBH-4721: รอบ Refill ที่ยังไม่ถึงกำหนดต้องไม่ถูกติ๊กรวมในใบยาครั้งนี้
      const ticked = await main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่ \d+\/\d+/ }).evaluateAll((hs) =>
        hs.map((h) => `${(h as HTMLElement).innerText.replace(/\s+/g, ' ').trim()} = ${(h.querySelector('input[type=checkbox]') as HTMLInputElement | null)?.checked ? 'ติ๊ก' : 'ไม่ติ๊ก'}`));
      s.note(`ติ๊กรอบ Refill (SBH-4721): ${ticked.join(' ‖ ') || 'ไม่มีส่วน Refill'}`);
      await markEvidence(...t.rows.map((r) => expected(r.row)), expected(main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่/ }).first()));
      await snapEvidence(page, 'หน้าสร้างใบยา — จ่ายครั้งนี้ + รอบ Refill');
      // ปัญหาเดิม 2 + 3: หน้าต่างจัดการการเติมยาที่ห้องยา
      const peek = await peekRefillDialogAtPharmacy(page);
      if (peek) {
        s.note(`หน้าต่าง Refill (ห้องยา): ${peek.text.slice(0, 300)} · รูปโหลดไม่สำเร็จ ${peek.brokenImages}`);
        const hasName = peek.text.includes(v!.patient.firstName);
        const hasCoverage = /สิทธิ|UC|บัตรทอง/.test(peek.text);
        // ค่าของช่องจริง ไม่ใช่แค่หัวช่อง (รอบแรก: "HN 6905793 -" / "สิทธิการรักษา: -") → ตารางเทียบกับข้อมูลผู้ป่วย + วงเฉพาะ 2 ช่อง
        // ค่าระหว่างหัวช่อง (ตรวจหลักฐาน 4 ธ.ค. รอบ 2: regex เดิมกินคำของหัวช่องถัดไป → ตารางเทียบแสดง "- สิทธิการรักษา: -")
        const nameValue = peek.text.match(new RegExp(`HN\\s*${v!.hn}\\s*(.*?)\\s*สิทธิ`))?.[1]?.trim() || '-';
        const coverageValue = peek.text.match(/สิทธิ(?:์)?การรักษา\s*:?\s*(.*?)\s*(?:ระยะเวลา|พิมพ์|$)/)?.[1]?.trim() || '-';
        const nameOk = peek.text.includes(v!.patient.firstName) && peek.text.includes(v!.patient.familyName);
        const coverageOk = !/^-/.test(coverageValue) && /สิทธิ|UC|บัตรทอง|เงินสด/.test(coverageValue);
        if (nameOk && coverageOk) s.fixed(PHA_ISSUES.refillModalInfo, `หน้าต่างแสดงชื่อผู้ป่วย + สิทธิการรักษา (${coverageValue})`);
        else {
          await showCompareTable(page, 'หน้าต่างจัดการการเติมยา (ห้องยา) เทียบข้อมูลผู้ป่วย', ['ค่าบนหน้าต่าง', 'ข้อมูลผู้ป่วย (Visit)'], [
            { label: 'ชื่อผู้ป่วย', values: [nameOk ? `${v!.patient.firstName} ${v!.patient.familyName}` : nameValue, `${v!.patient.firstName} ${v!.patient.familyName}`], same: nameOk },
            { label: 'สิทธิการรักษา', values: [coverageValue, OPD.coverage], same: coverageOk },
          ], { side: 'bottom' });
          const hnEl = peek.dialog.getByText(new RegExp(`HN\\s*${v!.hn}`)).first();
          const covEl = peek.dialog.getByText(/สิทธิ(?:์)?การรักษา/).first();
          if (!nameOk && (await hnEl.isVisible().catch(() => false))) await markEvidence(expected(hnEl));
          await s.bug(PHA_ISSUES.refillModalInfo, `หน้าสร้างใบยา → ปุ่ม refill → หน้าต่างจัดการการเติมยา ${nameOk ? '' : `ชื่อผู้ป่วยแสดง "${nameValue}" `}${coverageOk ? '' : `สิทธิการรักษาแสดง "${coverageValue}"`}`.trim(), { target: (await covEl.isVisible().catch(() => false)) && !coverageOk ? covEl : hnEl });
          await hideCompareTable(page);
        }
        if (peek.brokenImages) await s.bug(PHA_ISSUES.refillIcon, `หน้าต่างจัดการการเติมยา มีรูป / ไอคอนยาโหลดไม่สำเร็จ ${peek.brokenImages} รูป`, { target: peek.dialog });
        else s.fixed(PHA_ISSUES.refillIcon, 'ไอคอน / รูปในหน้าต่างโหลดครบ');
        await closeRefillDialog(page);
      } else s.note('หน้าสร้างใบยาไม่มีปุ่ม refill');
      const r = await createRx(page);
      s.note(`สร้างใบยา → ${r.status} ${r.body.slice(0, 160)}`);
      expect(r.id, 'ต้องได้เลขใบยา').toBeTruthy();
      rx = r.id!;
      c.run.facts.rx = rx;
      c.run.facts.refillTicked = ticked.join(' ‖ ');
      s.provide('rx');
    }, { needs: ['ordered'] });
    await run.step('PHA-005 ขั้น 2 จัดยาและยืนยันรอจ่าย', async (s) => {
      await packVerify(s, page, v!.hn, rx!);
      s.provide('verified');
    }, { needs: ['rx'] });
    await run.step('PHA-005 ใบ Refill ยา (พิมพ์จากห้องยา) — หัวโรงพยาบาล / Logo / สิทธิ', async (s) => {
      // ยืนยันรอจ่ายแล้วแอปกลับหน้ารายการ → เปิดใบยาก่อนพิมพ์ (รอบแรก 4 ธ.ค. หาปุ่มพิมพ์ไม่เจอ)
      await refillSlip(s, c, page, v!.hn, rx!, 'ใบรอจ่าย');
    }, { needs: ['verified'] });
    await run.step('เตรียม: การเงินชำระ / สร้างใบแจ้งหนี้', async (s) => {
      s.note(await payOrInvoice(page, v!.hn, v!.vn));
      s.provide('paid');
    }, { pre: true, needs: ['verified'] });
    await run.step('PHA-005 ขั้น 4 เรียกคิวคนไข้ และยืนยันจ่ายยา', async (s) => {
      await callAndDispense(s, page, v!.hn, rx!);
      s.provide('dispensed');
    }, { needs: ['paid'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

/** งานพิมพ์ที่แอปส่งออกเองตั้งแต่ before → "ชนิด: ข้อความต้นเอกสาร" (ไว้ดูว่ามีบัตรคิวไหม — SBH-3190) */
async function printedDocs(c: Case, before: number): Promise<string> {
  const out: string[] = [];
  for (const j of c.print.jobs.slice(before)) {
    const text = (await pdfPages(j.pdf).catch(() => [] as string[]))[0] ?? '';
    out.push(`${j.url.split('/print/')[1] ?? j.url}: ${norm(text).slice(0, 90)}`);
  }
  return out.join(' ‖ ') || 'ไม่มี';
}

/** ใบ Refill ยา (พิมพ์จากห้องยา): หัวโรงพยาบาล / สิทธิ (Logo ดูจากภาพ) — ช่อง "สิทธิ์การรักษา" ต้องมีค่า ไม่ใช่แค่หัวช่อง */
async function refillSlip(s: StepCtx, c: Case, page: Page, hn: string, rx: string, tab: string) {
  // รอบ 4 ธ.ค.: รายการแท็บโหลดไม่ทัน ("ไม่มีข้อมูล") → เปิดห้องยาใหม่แล้วลองอีกครั้ง
  await openRx(page, hn, rx, tab).catch(async () => {
    await openPharmacy(page);
    await openRx(page, hn, rx, tab);
  });
  const p = await printFromRx(page, c.print, 'พิมพ์ใบ Refill ยา');
  if (!p.texts.length) {
    await s.bug(PHA_ISSUES.refillSlipHeader, `พิมพ์ใบ Refill ยาไม่ได้ ${p.errs.join(' | ')}`, { target: rxHeader(page, rx) });
    return;
  }
  const text = p.texts[0];
  s.note(`ใบ Refill: ${text.slice(0, 500)}`);
  const hospital = /โรงพยาบาลสระบุรี/.test(text);
  const coverageValue = text.match(/สิทธิ์?การรักษา\s*(.*?)\s*คลินิก/)?.[1]?.trim() ?? '';
  s.note(`หัวโรงพยาบาล ${hospital ? '✓' : '✗'} · ค่าสิทธิ์การรักษา "${coverageValue || 'ว่าง'}" · Logo ดูจากภาพ`);
  // เอกสารเปิดค้างไว้ระหว่างถ่ายภาพ Fail + ตารางเทียบ (ตรวจหลักฐาน 4 ธ.ค.: ภาพเดิมไม่เห็นเอกสาร)
  const doc = await showDoc(page, p.pdfs[0], 'ใบ Refill ยา (พิมพ์จากห้องยา)', [/สิทธิ/]);
  const cov = doc.marks[0];
  const hosp = doc.overlay.getByText(/โรงพยาบาลสระบุรี/).first();
  await showCompareTable(page, 'ใบ Refill ยา (ข้อความจาก PDF) เทียบข้อมูล Visit', ['ใบ Refill ยา', 'ข้อมูล Visit'], [
    { label: 'หัวโรงพยาบาล', values: [hospital ? 'โรงพยาบาลสระบุรี' : 'ไม่มี', 'โรงพยาบาลสระบุรี'], same: hospital },
    { label: 'สิทธิ์การรักษา', values: [coverageValue || 'ว่าง (มีแค่หัวช่อง)', OPD.coverage], same: !!coverageValue },
  ], { side: 'left', width: '620px' }); // ฝั่งซ้าย (ทับหน้าใบยา) — ตรวจหลักฐาน 4 ธ.ค. รอบ 2: ฝั่งขวาบังหัวเอกสาร
  if (await hosp.isVisible().catch(() => false)) await markEvidence(expected(hosp));
  if (!coverageValue || !hospital) await s.bug(PHA_ISSUES.refillSlipHeader, `ใบ Refill ยา (พิมพ์จากห้องยา) ${hospital ? '' : 'ไม่มีหัวโรงพยาบาล '}${coverageValue ? '' : 'ช่อง "สิทธิ์การรักษา" ว่าง (มีแค่หัวช่อง)'}`.trim(), { target: cov ?? doc.overlay });
  else {
    if (cov) await markEvidence(expected(cov));
    await snapEvidence(page, 'ใบ Refill ยา (พิมพ์จากห้องยา)');
  }
  await hideCompareTable(page);
  await hidePdf(page);
}

/** หน้าสร้างใบยา: เอาติ๊กส่วน "เติมยาครั้งที่ n" ที่ระบบติ๊กให้เอง (ถึงกำหนด / เลยกำหนด) ออก → จ่ายเฉพาะยาครั้งนี้ */
async function uncheckRefillSections(page: Page): Promise<string[]> {
  const boxes = main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่ \d+\/\d+/ }).locator('input[type=checkbox]');
  const done: string[] = [];
  // รันใหม่ 4 ธ.ค. 16:02 (HN 6905832): เอาติ๊กรอบ 1/3 ออกแล้วกลับมาติ๊กเองหลังเอารอบ 2/3 ออก → ใบแรกจ่ายรอบเลยกำหนดไปด้วย
  // → วนจนทุกกล่องไม่ติ๊ก (สูงสุด 4 รอบ) แล้วยืนยันอีกครั้งก่อนคืนค่า
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 0; i < (await boxes.count()); i++) {
      const box = boxes.nth(i);
      if ((await box.isChecked()) && (await box.isEnabled())) {
        await box.uncheck({ force: true });
        await page.waitForTimeout(1_500);
        changed = true;
        const t = norm(await main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่ \d+\/\d+/ }).nth(i).innerText());
        if (!done.includes(t)) done.push(t);
      }
    }
    if (!changed) break;
    await page.waitForTimeout(1_500);
  }
  const still: string[] = [];
  for (let i = 0; i < (await boxes.count()); i++) if (await boxes.nth(i).isChecked()) still.push(norm(await main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่ \d+\/\d+/ }).nth(i).innerText()));
  if (still.length) throw new Error(`เอาติ๊กรอบ Refill ออกไม่ได้ (ยังติ๊ก: ${still.join(' ‖ ')})`);
  return done;
}

/** แถว Task ของรอบ n (เช่น "2/3") — ข้อความแถวติดกัน (TABLET2/304/12/…) ใช้ \b ไม่ได้ → หาเซลล์ที่เป็น n พอดี */
const round = (rows: Locator, n: string) => rows.filter({ has: rows.page().getByText(n, { exact: true }) }).first();

// ─────────────────────────────────────────────────────────────────────────────
// รอบแรก 4 ธ.ค.: แผน Refill รอบที่ 1 = วันนี้ → หน้าสร้างใบยาติ๊กรอบที่ถึงกำหนดให้เอง → จ่ายรวมในใบยาแรก (ผู้ป่วย PHA-005)
// จึงทดสอบ 006 / 007 ด้วยผู้ป่วยใหม่: แผน 3 รอบ (เลยกำหนด −3 วัน · ตรงวัน = วันนี้ · ก่อนกำหนด +5 วัน) · ใบยาแรกเอาติ๊กรอบ Refill ออก
// → ปิด Visit → Visit มารับยา → Order เติมยา: รอบตรงวัน (006) · รอบก่อนกำหนด ดูแจ้งเตือน (007) · รอบเลยกำหนด จ่าย (007)
test(`PHA-006 Refill มาตรงวัน + PHA-007 มาก่อน / เลยกำหนด (${SYSTEM})`, { tag: ['@PHA-006', '@PHA-007'] }, async ({ page }) => {
  const c = await startCase(page, 'PHA-006', 'Refill: จ่ายยางวดที่ถึงกำหนด (มาตรงวัน) / คนไข้มาก่อน - เลยกำหนด');
  const { run } = c;
  let v: NurVisit | undefined;
  let vnR = '';
  const label: Record<'late' | 'due' | 'early', string> = { late: '1/3', due: '2/3', early: '3/3' };
  // ทำต่อจากผู้ป่วยเดิม (จ่ายใบยาแรกแล้ว · ปิด Visit แรกแล้ว): PHA006_HN=<HN> → ข้ามขั้นเตรียมถึงจ่ายยาครั้งแรก
  const resumeHn = process.env.PHA006_HN;
  try {
    if (resumeHn) {
      const patient: NewPatient = { citizenId: '-', firstName: 'UAT', familyName: process.env.PHA006_NAME ?? 'BIZSIM-PHA-006-01', gender: 'ชาย', birthDate: '15/01/1990' };
      v = { hn: resumeHn, vn: '', en: '', patient } as unknown as NurVisit;
      Object.assign(c.run.facts, { hn: resumeHn, name: `${patient.firstName} ${patient.familyName}`, resumed: 'ทำต่อจากรอบก่อน (จ่ายใบยาแรกแล้ว · ปิด Visit แรกแล้ว)' });
      await run.step('เตรียม: Visit มารับยา Refill (ทำต่อผู้ป่วยเดิม)', async (s) => {
        vnR = await refillVisit(s, c, page, resumeHn, patient);
        c.open.set(vnR, resumeHn);
        c.run.facts.vnRefill = vnR;
        s.provide('refillVisit');
      }, { pre: true });
    } else v = await prepare(c, page, 'PHA-006');
    if (!resumeHn) await run.step(`เตรียม: แพทย์สั่ง ${PARA.code} 40 เม็ด + แผน Refill 3 รอบ × 10 (−3 วัน · วันนี้ · +5 วัน) แล้วส่งคำสั่ง`, async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await addDrugs(page, [{ code: PARA.code, qty: '40' }], 'Station-OPD PHA-006');
      const plan = await planRefillRounds(page, PARA, '7', ['10', '10', '10'], [-3, 0, 5]);
      s.note(`วันที่รอบ: ${plan.dates}`);
      c.run.facts.refillDates = plan.dates;
      await sign(page, 'Station-OPD PHA-006 Refill');
      await markEvidence(expected(cartRow(page, PARA.code)));
      await snapEvidence(page, 'CPOE — ยา Refill 3 รอบ ส่งคำสั่งแล้ว');
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    if (!resumeHn) await run.step('เตรียม: ห้องยาจ่ายเฉพาะยาครั้งนี้ (เอาติ๊กรอบ Refill ออก) + ชำระ + จ่ายยา', async (s) => {
      const p = await openCreatePage(page, v!.hn);
      expect(p.found, `HN ${v!.hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
      s.note(`ส่วนยา Refill (ก่อน): ${(await refillSections(page)).join(' ‖ ')}`);
      const off = await uncheckRefillSections(page);
      s.note(`เอาติ๊กออก: ${off.join(' ‖ ') || 'ไม่มีรอบที่ติ๊กไว้'}`);
      await markEvidence(...(await main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่/ }).all()).map((h) => filled(h)));
      await snapEvidence(page, 'หน้าสร้างใบยา — จ่ายเฉพาะครั้งนี้ (ไม่ติ๊กรอบ Refill)');
      const r = await createRx(page);
      s.note(`สร้างใบยา → ${r.status} ${r.body.slice(0, 160)}`);
      expect(r.id, 'ต้องได้เลขใบยา').toBeTruthy();
      c.run.facts.rx = r.id!;
      await packVerify(s, page, v!.hn, r.id!);
      s.note(await payOrInvoice(page, v!.hn, v!.vn));
      await callAndDispense(s, page, v!.hn, r.id!);
      s.provide('dispensed');
    }, { pre: true, needs: ['ordered'] });
    if (!resumeHn) await run.step('เตรียม: ปิด Visit แรก + Visit มารับยา Refill', async (s) => {
      s.note(await closeRegVisit(page, v!.hn, v!.vn));
      c.open.delete(v!.vn);
      vnR = await refillVisit(s, c, page, v!.hn, v!.patient);
      c.open.set(vnR, v!.hn);
      c.run.facts.vnRefill = vnR;
      s.provide('refillVisit');
    }, { pre: true, needs: ['dispensed'] });
    await run.step('PHA-006 ขั้น 1-2 ค้นหาใบยา Refill (แท็บ Order เติมยา) · งวดที่ถึงกำหนดตรงกับวันที่มารับ', async (s) => {
      const t = await refillTasks(page, v!.hn);
      s.note(`Task: ${t.texts.map((x) => x.slice(0, 170)).join(' ‖ ') || 'ไม่พบ'}`);
      expect(t.texts.length, 'ต้องมี Task เติมยา 3 รอบ').toBeGreaterThanOrEqual(3);
      const due = round(t.rows, label.due);
      await markEvidence(...(await t.rows.all()).map((r) => expected(r)));
      await snapEvidence(page, 'Order เติมยา — 3 รอบ (เลยกำหนด / วันนี้ / ยังไม่ถึง)');
      expect(norm(await due.innerText()), `รอบ ${label.due} ต้องเป็นวันนี้ (${dayPlusBe(0).th})`).toContain(dayPlusBe(0).th);
      s.provide('task');
    }, { needs: ['refillVisit'] });
    let rxDue: string | undefined;
    await run.step('PHA-006 ขั้น 3 สร้างใบยา > จัดยา > ยืนยันรอจ่าย (+ บัตรคิวหลังสร้างใบยา)', async (s) => {
      const t = await refillTasks(page, v!.hn);
      await taskToCreatePage(page, round(t.rows, label.due));
      const sections = await refillSections(page);
      s.note(`หน้าสร้างใบยา: ${sections.join(' ‖ ')}`);
      // เลือก Task ตรงวันอย่างเดียว — ถ้าระบบติ๊กรอบเลยกำหนดมาด้วย ให้เอาออก (ไว้ทดสอบ 007)
      const boxes = main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่/ }).filter({ hasText: label.late }).locator('input[type=checkbox]');
      if ((await boxes.count()) && (await boxes.first().isChecked())) { await boxes.first().uncheck({ force: true }); s.note(`เอาติ๊กรอบ ${label.late} ออก`); }
      await markEvidence(...(await main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่/ }).all()).map((h) => expected(h)));
      await snapEvidence(page, `หน้าสร้างใบยา — รอบ ${label.due} (ตรงวัน)`);
      const before = c.print.jobs.length;
      const r = await createRx(page);
      s.note(`สร้างใบยา → ${r.status} ${r.body.slice(0, 160)}`);
      expect(r.id, 'ต้องได้เลขใบยา').toBeTruthy();
      rxDue = r.id!;
      c.run.facts.rxRefill = rxDue;
      await page.waitForTimeout(4_000);
      const jobs = c.print.jobs.slice(before).map((j) => j.url.split('printer=')[1] ?? j.url);
      const docs = (await printedDocs(c, before)).split(' ‖ ');
      s.note(`งานพิมพ์หลังสร้างใบยา: ${jobs.join(', ') || 'ไม่มี'} · ${docs.join(' ‖ ')}`);
      await openRx(page, v!.hn, rxDue, 'ใบยารอจัด');
      // รอหน้าใบยาโหลดครบ (ภาพรอบแรกยังเป็น Loading / spinner)
      await expect(page.locator('.ant-spin-spinning').filter({ visible: true }).first()).toBeHidden({ timeout: 60_000 }).catch(() => undefined);
      await expect(main(page).getByText(/Loading/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
      // ปุ่ม "พิมพ์คิวรับยา" (ไอคอนเครื่องพิมพ์ข้างเลขคิว · aria-label) — สำรวจ 4 ธ.ค. 16:17: กดแล้วพิมพ์บัตรคิว "การเงิน - ห้องยา" ได้
      // SBH-3190 (Todo) ขอให้พิมพ์บัตรคิวอัตโนมัติขณะสร้างใบยา → เกณฑ์ = มีงานพิมพ์บัตรคิวตอนกดสร้างใบยา
      const queueBtn = main(page).getByRole('button', { name: 'พิมพ์คิวรับยา' }).filter({ visible: true }).first();
      const header = await rxHeaderText(page, rxDue);
      const hasBtn = await queueBtn.isVisible().catch(() => false);
      s.note(`หัวใบยา: ${header.slice(0, 160)} · ปุ่มพิมพ์คิวรับยา ${hasBtn ? 'มี' : 'ไม่มี'}`);
      const ticket = jobs.some((j) => /thermal|queue|ticket/i.test(j)) || docs.some((d) => /บัตรคิว|คิวรับยา|การเงิน - ห้องยา/.test(d));
      if (!ticket) {
        // พิมพ์เองจากปุ่ม → ยืนยันว่าบัตรคิวมีอยู่ แต่ไม่ออกอัตโนมัติ
        let manual = '';
        if (hasBtn) {
          const n0 = c.print.jobs.length;
          await queueBtn.click();
          const j = await c.print.next(n0, 15_000);
          manual = j ? (await pdfPages(j.pdf).catch(() => [''])).join(' ').replace(/\s+/g, ' ').slice(0, 90) : 'กดแล้วไม่มีงานพิมพ์';
          s.note(`กดปุ่มพิมพ์คิวรับยาเอง: ${manual}`);
        }
        await showCompareTable(page, `บัตรคิวหลังสร้างใบยา Refill ${rxDue.split('-').pop()}`, ['ที่ระบบทำ', 'ค่าที่ควรเป็น (SBH-3190)'], [
          ...docs.map((d, i): CompareRow => ({ label: `งานพิมพ์ตอนสร้างใบยา ${i + 1}`, values: [d.slice(0, 90), '-'], same: true, result: 'พิมพ์ออก' })),
          { label: 'บัตรคิวอัตโนมัติ', values: ['ไม่มีงานพิมพ์บัตรคิวตอนสร้างใบยา', 'พิมพ์บัตรคิวห้องยา-การเงินอัตโนมัติขณะสร้างใบยา'], same: false },
          { label: 'ปุ่มพิมพ์คิวรับยา (พิมพ์เอง)', values: [hasBtn ? `มี · ${manual}` : 'ไม่มี', '-'], same: true, result: hasBtn ? 'พิมพ์เองได้' : '-' },
        ], { side: 'bottom' });
        if (hasBtn) await markEvidence(expected(queueBtn));
        await s.bug(PHA_ISSUES.refillQueueTicket, `ผู้ป่วยมารับยา Refill (Visit ${vnR}) → Order เติมยา → นำไปสร้างใบยา → สร้างใบยา ${rxDue} → ไม่มีบัตรคิวพิมพ์ออกอัตโนมัติ (งานพิมพ์: ${docs.join(' ‖ ') || 'ไม่มี'})${hasBtn ? ` · พิมพ์เองได้จากปุ่มพิมพ์คิวรับยา (${manual})` : ''}`, { target: rxHeader(page, rxDue) });
        await hideCompareTable(page);
      } else s.fixed(PHA_ISSUES.refillQueueTicket, `มีบัตรคิวตอนสร้างใบยา (${jobs.join(', ')})`);
      await packVerify(s, page, v!.hn, rxDue);
      s.provide('rxDue');
    }, { needs: ['task'] });
    await run.step('PHA-006 ขั้น 4 ชำระ + เรียกคิวและยืนยันจ่ายยา', async (s) => {
      s.note(await payOrInvoice(page, v!.hn, vnR));
      await callAndDispense(s, page, v!.hn, rxDue!);
      s.provide('dueDispensed');
    }, { needs: ['rxDue'] });
    await run.step('PHA-006 ขั้น 5 งวดถัดไปยังคงเหลือในแผน Refill', async (s) => {
      const t = await refillTasks(page, v!.hn);
      s.note(`Task: ${t.texts.map((x) => x.slice(0, 170)).join(' ‖ ')}`);
      await markEvidence(...(await t.rows.all()).map((r) => expected(r)));
      await snapEvidence(page, `Order เติมยา — หลังจ่ายรอบ ${label.due}`);
      expect(norm(await round(t.rows, label.due).innerText()), `รอบ ${label.due} ต้องเติมยาแล้ว`).toMatch(/เติมยาแล้ว|กำลังเติมยา/);
      expect(norm(await round(t.rows, label.early).innerText()), `รอบ ${label.early} ต้องยังไม่เติม`).toContain('ยังไม่เติม');
    }, { needs: ['dueDispensed'] });
    await run.step(`PHA-007 ขั้น 1-3 มาก่อนกำหนด: รอบ ${label.early} → นำไปสร้างใบยา · ระบบแจ้งเตือน / อนุญาต (ไม่สร้างใบยา)`, async (s) => {
      const t = await refillTasks(page, v!.hn);
      await taskToCreatePage(page, round(t.rows, label.early));
      const sections = await refillSections(page);
      const warn = main(page).getByText(/ยังไม่ถึงวันนัดเติมยา|ก่อนกำหนด|เลยกำหนด/).filter({ visible: true }).first();
      const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
      s.note(`มาก่อนกำหนด: ${sections.join(' ‖ ')} · ป้าย/แจ้งเตือน: ${(await warn.innerText().catch(() => '')) || 'ไม่มี'} · ปุ่มสร้างใบยา ${(await create.isEnabled().catch(() => false)) ? 'กดได้' : 'กดไม่ได้'}`);
      if (await warn.isVisible().catch(() => false)) await markEvidence(expected(warn));
      await snapEvidence(page, `หน้าสร้างใบยา — รอบ ${label.early} มาก่อนกำหนด`);
      s.provide('early');
    }, { needs: ['refillVisit'] });
    await run.step(`PHA-007 ขั้น 4 เลยกำหนด: รอบ ${label.late} สร้างใบยา > จัดยา > ยืนยันรอจ่าย > ชำระ > จ่ายยา`, async (s) => {
      const t = await refillTasks(page, v!.hn);
      const late = round(t.rows, label.late);
      s.note(`Task รอบ ${label.late}: ${norm(await late.innerText()).slice(0, 170)}`);
      await taskToCreatePage(page, late);
      s.note(`หน้าสร้างใบยา (เลยกำหนด): ${(await refillSections(page)).join(' ‖ ')}`);
      await markEvidence(...(await main(page).locator('.ant-collapse-header').filter({ hasText: /เติมยาครั้งที่/ }).filter({ hasText: label.late }).all()).map((h) => expected(h)));
      await snapEvidence(page, `หน้าสร้างใบยา — รอบ ${label.late} เลยกำหนด`);
      const r = await createRx(page);
      s.note(`สร้างใบยา → ${r.status} ${r.body.slice(0, 160)}`);
      expect(r.id, 'ต้องได้เลขใบยา').toBeTruthy();
      c.run.facts.rxLate = r.id!;
      await packVerify(s, page, v!.hn, r.id!);
      s.note(await payOrInvoice(page, v!.hn, vnR));
      await callAndDispense(s, page, v!.hn, r.id!);
      s.provide('lateDispensed');
    }, { needs: ['refillVisit'] });
    await run.step('PHA-007 ขั้น 5 จำนวนคงเหลือของแผน Refill ถูกปรับถูกต้อง', async (s) => {
      const t = await refillTasks(page, v!.hn);
      s.note(`Task: ${t.texts.map((x) => x.slice(0, 170)).join(' ‖ ')}`);
      await markEvidence(...(await t.rows.all()).map((r) => expected(r)));
      await snapEvidence(page, 'Order เติมยา — หลังจ่ายรอบเลยกำหนด');
      expect(norm(await round(t.rows, label.late).innerText()), `รอบ ${label.late} ต้องเติมยาแล้ว`).toMatch(/เติมยาแล้ว|กำลังเติมยา/);
      expect(norm(await round(t.rows, label.early).innerText()), `รอบ ${label.early} ต้องยังไม่เติม`).toContain('ยังไม่เติม');
    }, { needs: ['lateDispensed'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
/** ผู้ป่วยต่างชาติ: ลงทะเบียนด้วยหนังสือเดินทาง → Visit Walk-in (สิทธิตั้งต้น) → ลงตาราง + เช็คอิน */
async function openForeignWalkIn(c: Case, page: Page, caseId: string, s?: StepCtx): Promise<NurVisit> {
  const r = await registerRegPatient(page, c.authorization(), caseId, { passport: true });
  await openVisitPanel(page, r.hn);
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  // PHA-011: การรับยาทางไปรษณีย์ตั้งที่แผงเปิด Visit (หน้าสร้างใบยาไม่มีตัวเลือก — สำรวจ 4 ธ.ค.)
  const postal = main(page).getByRole('checkbox', { name: /ต้องการรับยาทางไปรษณีย์/ }).or(main(page).locator('.ant-checkbox-wrapper').filter({ hasText: /ต้องการรับยาทางไปรษณีย์/ }).locator('input')).first();
  if (await postal.count()) {
    if (!(await postal.isChecked())) await postal.check({ force: true });
    const box = main(page).locator('.ant-checkbox-wrapper').filter({ hasText: /ต้องการรับยาทางไปรษณีย์/ }).first();
    await markEvidence(filled(box));
    await snapEvidence(page, 'แผงเปิด Visit — ติ๊ก ต้องการรับยาทางไปรษณีย์');
    s?.note(`แผงเปิด Visit: ติ๊ก "ต้องการรับยาทางไปรษณีย์" → ${(await postal.isChecked()) ? 'ติ๊กแล้ว' : 'ติ๊กไม่ได้'}`);
  } else s?.note('แผงเปิด Visit ไม่พบช่อง "ต้องการรับยาทางไปรษณีย์"');
  const visit = await createVisit(page, c.print, { label: `Station-OPD ${caseId}`, patient: r.patient, hn: r.hn, detail: 'ต่างชาติ Walk-in' });
  const en = visit.ens[0];
  expect(en, 'ต้องได้ EN ของ Visit').toBeTruthy();
  return { ...visit, hn: r.hn, en, patient: r.patient };
}

test(`PHA-010 ฉลากยาภาษาอังกฤษ (ต่างชาติ) + PHA-011 ส่งยาทางไปรษณีย์ (${SYSTEM})`, { tag: '@PHA-010' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-010', 'พิมพ์ฉลากยาภาษาอังกฤษ / พิมพ์ใบส่งไปรษณีย์');
  const { run } = c;
  let v: NurVisit | undefined;
  let rx: string | undefined;
  try {
    await run.step('เตรียม: ผู้ป่วยต่างชาติใหม่ (หนังสือเดินทาง) + Visit + ลงตาราง + เช็คอิน', async (s) => {
      v = await openForeignWalkIn(c, page, 'PHA-010', s);
      c.open.set(v.vn, v.hn);
      Object.assign(c.run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}` });
      s.note(`HN ${v.hn} · VN ${v.vn} · EN ${v.en}`);
      s.note(await scheduleAndCheckIn(page, v));
      s.note(await screenAndReady(page, v, 'PHA-010'));
      s.provide('ready');
    }, { pre: true });
    await run.step(`เตรียม: แพทย์สั่งยา ${PARA.code} + ${ASA.code} แล้วส่งคำสั่ง`, async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await addDrugs(page, [PARA, ASA], 'Station-OPD PHA-010');
      await sign(page, 'Station-OPD PHA-010');
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('PHA-011 ขั้น 1-2 เลือกการรับยาเป็น ส่งทางไปรษณีย์ · ตรวจที่อยู่จัดส่ง → สร้างใบยา (PHA-010 ขั้น 1)', async (s) => {
      const p = await openCreatePage(page, v!.hn);
      expect(p.found, `HN ${v!.hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
      const postal = main(page).locator('label, .ant-checkbox-wrapper, .ant-radio-wrapper, .ant-switch, .ant-segmented-item').filter({ hasText: /ไปรษณีย์/ }).filter({ visible: true }).first();
      const has = await postal.isVisible().catch(() => false);
      s.note(`ตัวเลือกส่งทางไปรษณีย์บนหน้าสร้างใบยา: ${has ? norm(await postal.innerText()) : 'ไม่พบ'}`);
      if (has) {
        // ติ๊กที่แผง Visit แล้ว ช่องนี้อาจติ๊กมาให้แล้ว → check (ไม่ใช่ click ที่สลับกลับ)
        const input = postal.locator('input[type=checkbox]');
        if (await input.count()) {
          s.note(`ช่อง "${norm(await postal.innerText())}" ก่อนติ๊ก: ${(await input.isChecked()) ? 'ติ๊กอยู่แล้ว' : 'ไม่ติ๊ก'} · ${(await input.isEnabled()) ? 'กดได้' : 'กดไม่ได้'}`);
          if (!(await input.isChecked()) && (await input.isEnabled())) await input.check({ force: true });
        } else await postal.click();
        await page.waitForTimeout(2_000);
        // หน้าสร้างใบยาไม่แสดงที่อยู่ (4 ธ.ค.) — มีป้าย "ต้องการส่งไปรษณีย์" ที่หัว + "ส่งไปรษณีย์" ทุกรายการ · ที่อยู่ตรวจจากใบส่งไปรษณีย์ (ขั้น 3)
        const addr = main(page).getByText(/ที่อยู่/).filter({ visible: true }).first();
        const hasAddr = await addr.isVisible().catch(() => false);
        const tags = main(page).getByText(/^(ต้องการส่งไปรษณีย์|ส่งไปรษณีย์)$/).filter({ visible: true });
        s.note(`ป้ายไปรษณีย์บนหน้า: ${(await tags.allInnerTexts()).map(norm).join(' · ') || 'ไม่มี'} · ที่อยู่บนหน้า: ${hasAddr ? norm(await addr.locator('xpath=..').innerText()).slice(0, 200) : 'ไม่แสดง (ดูในใบส่งไปรษณีย์)'}`);
        await markEvidence(filled(postal), ...(await tags.all()).slice(0, 3).map((t) => expected(t)), ...(hasAddr ? [expected(addr)] : []));
        await snapEvidence(page, 'หน้าสร้างใบยา — ส่งทางไปรษณีย์');
      } else {
        await snapEvidence(page, 'หน้าสร้างใบยา — ไม่พบตัวเลือกส่งทางไปรษณีย์');
      }
      const body = page.waitForRequest((r) => r.method() === 'POST' && new URL(r.url()).pathname === '/cortex-api/opd/prescriptions', { timeout: 90_000 }).then((r) => r.postData() ?? '').catch(() => '');
      const before = c.print.jobs.length;
      const r = await createRx(page);
      await page.waitForTimeout(4_000);
      s.note(`งานพิมพ์หลังสร้างใบยา: ${await printedDocs(c, before)}`);
      s.note(`สร้างใบยา → ${r.status} ${r.body.slice(0, 160)} · isPostalDispense ${(await body).match(/"isPostalDispense":(\w+)/)?.[1] ?? '-'}`);
      expect(r.id, 'ต้องได้เลขใบยา').toBeTruthy();
      rx = r.id!;
      c.run.facts.rx = rx;
      if (!has) s.note('หน้าสร้างใบยาไม่มีตัวเลือกส่งทางไปรษณีย์ — ตั้งที่แผงเปิด Visit แล้ว (ดู isPostalDispense)');
    }, { needs: ['ordered'] });
    await run.step('PHA-010 ขั้น 2-3 พิมพ์ฉลากยาภาษาอังกฤษ (Print Medication Label) → ไม่มีภาษาไทยหลงเหลือ', async (s) => {
      expect(rx, 'ต้องมีใบยา').toBeTruthy();
      await openRx(page, v!.hn, rx!, 'ใบยารอจัด');
      const p = await printFromRx(page, c.print, 'Print Medication Label');
      if (!p.texts.length) {
        await s.bug(PHA_ISSUES.labelPrint, `ใบยา ${rx} → Print Medication Label → ไม่มีงานพิมพ์ ${p.errs.join(' | ')}`, { target: rxHeader(page, rx!) });
        return;
      }
      s.fixed(PHA_ISSUES.labelPrint, 'พิมพ์ฉลากยาภาษาอังกฤษได้');
      const text = p.texts.join(' ‖ ');
      const chk = labelChecks(text, v!, [PARA.name], 'EN');
      const thai = thaiWords(text);
      s.note(`ตรวจฉลาก EN: ${chk.parts.join(' · ')} · คำภาษาไทยที่เหลือ: ${thai.join(', ') || 'ไม่มี'}`);
      s.note(`ข้อความฉลาก: ${text.slice(0, 500)}`);
      if (!thai.length) {
        await snapPdf(page, p.pdfs[0], 'ฉลากยาภาษาอังกฤษ (Print Medication Label)', [/Take orally/, /Qty/]);
        s.note('ฉลากภาษาอังกฤษไม่มีคำภาษาไทย');
      } else {
        // หลักฐาน: วงคำไทย (เช่น "นาย") บนฉลาก + ตารางเทียบ (ตรวจหลักฐาน 4 ธ.ค.: กรอบเดิมล้อมทั้งบรรทัด ไม่มีตารางเทียบ)
        const doc = await showDoc(page, p.pdfs[0], 'ฉลากยาภาษาอังกฤษ (Print Medication Label)', [/Take orally/]);
        const word = doc.overlay.getByText(new RegExp(thai[0])).first();
        if (doc.marks.length) await markEvidence(...doc.marks.map((m) => expected(m)));
        await showCompareTable(page, 'ฉลากยาภาษาอังกฤษ (ข้อความจาก PDF)', ['บนฉลาก', 'ค่าที่ควรเป็น'], [
          { label: 'คำภาษาไทย', values: [thai.join(', '), 'ไม่มี (ฉลากภาษาอังกฤษทั้งหมด)'], same: false },
          { label: 'คำนำหน้าชื่อ', values: [thai.find((w) => /^(นาย|นาง|นางสาว|เด็กชาย|เด็กหญิง)$/.test(w)) ?? '-', 'Mr. / Mrs. / Ms.'], same: false },
          { label: 'วิธีใช้', values: [/Take orally/i.test(text) ? 'Take orally …' : '-', 'ภาษาอังกฤษ'], same: /Take orally/i.test(text) },
        ], { side: 'right', width: '560px' });
        await s.bug(PHA_ISSUES.labelEnThai, `ใบยา ${rx} → พิมพ์ใบยา ▾ → Print Medication Label → ฉลากภาษาอังกฤษยังมีคำภาษาไทย "${thai.join(', ')}" (${text.slice(0, 80)})`, { target: (await word.isVisible().catch(() => false)) ? word : doc.overlay });
        await hideCompareTable(page);
        await hidePdf(page);
      }
      expect(chk.ok, `ฉลากต้องมีข้อมูลครบ: ${chk.parts.join(' · ')}`).toBe(true);
    }, { needs: ['ordered'] });
    await run.step('PHA-011 ขั้น 3 พิมพ์ใบส่งไปรษณีย์ (TH / EN) → ชื่อ / ที่อยู่ / เบอร์โทร', async (s) => {
      expect(rx, 'ต้องมีใบยา').toBeTruthy();
      const results: string[] = [];
      let failed = '';
      for (const name of ['พิมพ์ที่อยู่ส่งไปรษณีย์', 'Print Shipping Label']) {
        const p = await printFromRx(page, c.print, name, name === 'พิมพ์ที่อยู่ส่งไปรษณีย์');
        if (p.texts.length) {
          results.push(`${name}: ${p.texts[0].slice(0, 200)}`);
          await snapPdf(page, p.pdfs[0], name, [v!.patient.firstName, /\d{9,10}/]);
        } else {
          results.push(`${name}: ไม่มีงานพิมพ์ ${p.errs.join(' | ') || '(ไม่มีข้อความบนจอ)'} · แจ้งเตือน ${p.notices.join(' | ') || 'ไม่มี'}`);
          failed ||= `${name} → ${p.errs.join(' | ') || 'ไม่มีงานพิมพ์ ไม่มีข้อความบนจอ'}`;
        }
      }
      for (const r of results) s.note(r);
      if (failed) {
        // แอปไม่แสดงข้อความ error บนจอ → ตารางผลจาก API + เปิดเมนูพิมพ์ค้างไว้ วงเมนูที่กด (ตรวจหลักฐาน 4 ธ.ค.: ภาพเดิมไม่เห็น 422)
        await showCompareTable(page, 'พิมพ์ใบส่งไปรษณีย์ (ผลจาก API เมื่อกดเมนู)', ['ผลที่ได้', 'ค่าที่ควรเป็น'], results.map((r): CompareRow => {
          const [name, ...rest] = r.split(': ');
          const ok = !/ไม่มีงานพิมพ์/.test(r);
          return { label: name, values: [rest.join(': ').slice(0, 160), 'ได้ PDF ใบปะหน้า (ชื่อ / ที่อยู่ / เบอร์โทร)'], same: ok };
        }), { side: 'bottom' });
        await main(page).getByRole('button', { name: 'พิมพ์ใบยา' }).first().click({ force: true }).catch(() => undefined);
        const item = page.locator('.ant-dropdown:visible [role=menuitem]').filter({ hasText: /^พิมพ์ที่อยู่ส่งไปรษณีย์$/ }).first();
        await item.waitFor({ timeout: 10_000 }).catch(() => undefined);
        await s.bug(PHA_ISSUES.shippingLabel, `ใบยา ${rx} → พิมพ์ใบยา ▾ → ${failed}`, { target: (await item.isVisible().catch(() => false)) ? item : rxHeader(page, rx!) });
        await page.keyboard.press('Escape').catch(() => undefined);
        await hideCompareTable(page);
      } else s.fixed(PHA_ISSUES.shippingLabel, 'พิมพ์ที่อยู่ส่งไปรษณีย์ TH / EN ได้');
    }, { needs: ['ordered'] });
    await run.step('PHA-011 ขั้น 4 ยืนยันจ่ายยา', async (s) => {
      expect(rx, 'ต้องมีใบยา').toBeTruthy();
      await packVerify(s, page, v!.hn, rx!);
      s.note(await payOrInvoice(page, v!.hn, v!.vn));
      await callAndDispense(s, page, v!.hn, rx!);
    }, { needs: ['ordered'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ทำต่อ PHA-011 ขั้น 4 (4 ธ.ค.): ใบยาส่งไปรษณีย์ชำระแล้ว แต่สคริปต์ไม่รู้จักหน้าต่าง "กรอกเลขติดตามพัสดุ" → จ่ายยาต่อ
test(`PHA-011 ขั้น 4 ยืนยันจ่ายยาส่งไปรษณีย์ (ทำต่อ) (${SYSTEM})`, { tag: '@PHA-011R' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-011R', 'ส่งยาทางไปรษณีย์: ยืนยันจ่ายยา (ทำต่อจาก PHA-010)');
  const hn = process.env.PHA011_HN ?? '6905802';
  const rx = process.env.PHA011_RX ?? '691204-01010';
  Object.assign(c.run.facts, { hn, rx, resumed: 'ทำต่อจาก PHA-010 รอบ 2 (ชำระแล้ว · ใบรอจ่าย)' });
  try {
    await c.run.step(`PHA-011 ขั้น 4 ยืนยันจ่ายยา (ใบยา ${rx} ต้องการส่งไปรษณีย์) — กรอกเลขติดตามพัสดุ`, async (s) => {
      await callAndDispense(s, page, hn, rx);
    });
  } finally {
    await finishCase(page, c.run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
/** CPOE: ปุ่มในแถว (แก้ไข) → ฟอร์มยา → จำนวนที่จ่าย → บันทึก */
async function editDrugQty(page: Page, code: string, qty: string): Promise<string> {
  const b = cartRow(page, code).getByRole('button', { name: 'แก้ไข' });
  if (!(await b.isEnabled().catch(() => false))) throw new Error(`ปุ่มแก้ไขของ ${code} กดไม่ได้`);
  await b.evaluate((el) => (el as HTMLElement).click());
  await page.mouse.move(400, 600);
  const qtyBox = main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
  await expect(qtyBox).toBeVisible({ timeout: 30_000 });
  await expect(qtyBox).not.toHaveValue('', { timeout: 20_000 }).catch(() => undefined);
  await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(3_000);
  await main(page).getByText('ประเภทการใช้', { exact: true }).click().catch(() => undefined);
  await qtyBox.fill(qty);
  await page.waitForTimeout(800);
  const save = main(page).locator('button').filter({ hasText: /^\s*บันทึก\s*$/ }).filter({ visible: true }).first();
  await markEvidence(filled(qtyBox), expected(save));
  await snapEvidence(page, `ก่อนกด — บันทึกแก้ไข ${code} จำนวน ${qty}`);
  await save.click();
  await page.waitForTimeout(5_000);
  return norm(await cartRow(page, code).innerText());
}

test(`PHA-013 เภสัชย้อนกลับใบยา + PHA-014 ใบยาใหม่ + PHA-015 รับคืนยา (${SYSTEM})`, { tag: '@PHA-013' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-013', 'เภสัชย้อนกลับใบยาไปแก้ไข / สร้างใบยาใหม่ตาม Order ที่แก้ไข / รับคืนยา');
  const { run } = c;
  let v: NurVisit | undefined;
  let rx1: string | undefined;
  let rx2: string | undefined;
  try {
    v = await prepare(c, page, 'PHA-013');
    await run.step(`เตรียม: แพทย์สั่ง ${PARA.code} × 10 แล้วส่งคำสั่ง + ห้องยาสร้างใบยา`, async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await addDrugs(page, [PARA], 'Station-OPD PHA-013');
      await sign(page, 'Station-OPD PHA-013');
      rx1 = await createFromPending(page, v!.hn);
      c.run.facts.rx1 = rx1;
      s.note(`ใบยา ${rx1}`);
      s.provide('rx1');
    }, { pre: true, needs: ['ready'] });
    await run.step('PHA-013 ขั้น 1-2 เปิดใบยา > ย้อนกลับ > ย้อนกลับ ไปแก้ไข > ยืนยัน', async (s) => {
      await openRx(page, v!.hn, rx1!, 'ใบยารอจัด');
      const status = await revertRx(page, rx1!);
      s.note(`ย้อนกลับ ไปแก้ไข → POST decompose ${status}`);
      expect(status, 'ย้อนกลับไปแก้ไข').toBeLessThan(300);
      s.provide('reverted');
    }, { needs: ['rx1'] });
    await run.step('PHA-013 ขั้น 3 สถานะใบยาหลังย้อนกลับ + แพทย์แก้ไข Order ได้ (จำนวน 10 → 20)', async (s) => {
      const still = await tabRow(page, 'ใบยารอจัด', v!.hn, rx1!.split('-').pop(), 10_000);
      const back = await tabRow(page, 'Order รอยืนยัน', v!.hn);
      s.note(`หลังย้อนกลับ: ใบยา ${rx1} ${still ? 'ยังอยู่ใบยารอจัด' : 'ไม่อยู่ใบยารอจัดแล้ว'} · Order รอยืนยัน ${back ? 'มีผู้ป่วย' : 'ไม่มี'}`);
      if (back) await markEvidence(expected(back));
      await snapEvidence(page, 'ห้องยา — Order กลับมารอยืนยัน');
      expect(still, 'ใบยาเดิมต้องไม่อยู่ใบยารอจัด').toBeFalsy();
      await emr(page, v!);
      await openCpoe(page);
      await editDrugQty(page, PARA.code, '20');
      await sign(page, 'Station-OPD PHA-013 แก้ไข');
      // แถวในตะกร้าอัปเดตช้ากว่ายอดรวม (รอบ 2 4 ธ.ค. อ่านได้ 10 ทั้งที่บันทึก 20 แล้ว) → รอให้แถวขึ้น 20
      await expect.poll(async () => norm(await cartRow(page, PARA.code).innerText()), { timeout: 30_000, message: 'จำนวนต้องเป็น 20' }).toMatch(/\b20 tablet/);
      const row = norm(await cartRow(page, PARA.code).innerText());
      s.note(`แก้ไขแล้ว: ${row.slice(0, 160)}`);
      await markEvidence(expected(cartRow(page, PARA.code)));
      await snapEvidence(page, 'CPOE — แก้จำนวนเป็น 20 แล้วส่งคำสั่ง');
      s.provide('edited');
    }, { needs: ['reverted'] });
    await run.step('PHA-014 ขั้น 1-2 สร้างใบยาใหม่ → รายการตรงกับ Order ที่แพทย์แก้ไข', async (s) => {
      const p = await openCreatePage(page, v!.hn);
      expect(p.found, 'ต้องมี Order รอยืนยันใหม่').toBe(true);
      const t = await drugTable(page, [PARA.code]);
      s.note(`หน้าสร้างใบยา: ${t.rows[0]?.text.slice(0, 160)}`);
      await markEvidence(...t.rows.map((r) => expected(r.row)));
      await snapEvidence(page, 'หน้าสร้างใบยา — จำนวนตาม Order ที่แก้ไข');
      expect(t.rows[0]?.text ?? '', 'จำนวนต้องเป็น 20').toMatch(/\b20\b/);
      const r = await createRx(page);
      expect(r.id, `สร้างใบยาใหม่ไม่สำเร็จ ${r.body}`).toBeTruthy();
      rx2 = r.id!;
      c.run.facts.rx2 = rx2;
      s.note(`ใบยาใหม่ ${rx2} (ใบเดิม ${rx1})`);
      s.provide('rx2');
    }, { needs: ['edited'] });
    await run.step('PHA-014 ขั้น 3 ใบยาเดิมไม่ถูกนำมาจ่ายซ้ำ', async (s) => {
      const lists: string[] = [];
      for (const tab of ['ใบยารอจัด', 'ใบยาจัดแล้ว', 'ใบรอจ่าย']) {
        const old = await tabRow(page, tab, v!.hn, rx1!.split('-').pop(), 5_000);
        lists.push(`${tab}: ใบเดิม ${old ? 'มี' : 'ไม่มี'}`);
        expect(old, `ใบเดิม ${rx1} ต้องไม่อยู่แท็บ ${tab}`).toBeFalsy();
      }
      const now = await tabRow(page, 'ใบยารอจัด', v!.hn, rx2!.split('-').pop());
      s.note(lists.join(' · '));
      if (now) await markEvidence(expected(now));
      await snapEvidence(page, 'ใบยารอจัด — มีแต่ใบใหม่');
      await packVerify(s, page, v!.hn, rx2!);
      s.note(await payOrInvoice(page, v!.hn, v!.vn));
      await callAndDispense(s, page, v!.hn, rx2!);
      s.provide('dispensed');
    }, { needs: ['rx2'] });
    await run.step('PHA-015 ขั้น 1-2 เปิดใบยาที่จ่ายแล้ว → เลือกรายการยาและจำนวนที่คืน', async (s) => {
      await openRx(page, v!.hn, rx2!, 'จ่ายยาแล้ว');
      const buttons = (await main(page).getByRole('button').filter({ visible: true }).allInnerTexts()).map(norm).filter((b) => /คืน|return/i.test(b));
      s.note(`ปุ่มเกี่ยวกับการคืนยา: ${buttons.join(', ') || 'ไม่มี'}`);
      // ภาพ Fail = เมนู ย้อนกลับ ▾ ของใบยาที่จ่ายแล้ว (ไม่เบลอ เห็นสถานะ + เมนูที่ไม่มีรับคืน) + ตารางเทียบ
      // (ตรวจหลักฐาน 4 ธ.ค. รอบ 2: ภาพเดิมติดป้าย Expected ที่กล่อง error · พื้นหลังเบลอ · ไม่มีตารางเทียบ)
      await page.mouse.move(300, 1000);
      await main(page).getByRole('button', { name: /ย้อนกลับ/ }).filter({ visible: true }).last().click({ force: true });
      const menu = page.locator('.ant-dropdown:visible').last();
      await expect(menu).toBeVisible({ timeout: 10_000 });
      const items = (await menu.locator('[role=menuitem]').allInnerTexts()).map(norm).filter(Boolean);
      s.note(`เมนูย้อนกลับ ▾: ${items.join(' | ')}`);
      const hasReturn = buttons.length > 0 || items.some((i) => /คืน/.test(i));
      const statusEl = main(page).getByText('จ่ายยาแล้ว', { exact: true }).filter({ visible: true }).first();
      if (!hasReturn) {
        await showCompareTable(page, `ใบยา ${rxNo(rx2!)} (จ่ายยาแล้ว) — รับคืนยา`, ['บนหน้าจอ', 'ค่าที่ควรเป็น'], [
          { label: 'เมนูรับคืนยา', values: [`ไม่มี (เมนู: ${items.join(' / ')})`, 'มีเมนูรับคืนยา'], same: false },
          { label: 'เลือกรายการ / จำนวนที่คืน', values: ['ไม่มี', 'เลือกรายการยา + จำนวนที่คืนได้'], same: false },
        ], { side: 'bottom' });
        await markEvidence(actualMark(menu), expected(rxHeader(page, rx2!)), ...((await statusEl.isVisible().catch(() => false)) ? [expected(statusEl)] : []));
        await holdForClip(page, 2_000);
        await s.bug(PHA_ISSUES.returnNoItem, `ใบยา ${rx2} (จ่ายยาแล้ว) ไม่มีเมนูรับคืนยาเป็นรายการ / จำนวน · เมนูย้อนกลับ ▾ มีแค่ ${items.join(' / ')}`);
        await hideCompareTable(page);
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(800);
      const c1 = await openCancelRx(page, rx2!);
      s.note(`ย้อนกลับ ▾ → ยกเลิกใบยา: ${c1.text.slice(0, 200)}`);
      // ภาพประกอบ: ยกเลิกใบยาที่ชำระแล้วไม่ได้ (ระบบแจ้งเตือน — ไม่ใช่ Expected)
      await markEvidence(alerted(c1.dialog));
      await holdForClip(page, 2_000);
      await snapEvidence(page, `ใบยาที่จ่ายแล้ว — ยกเลิกใบยา (${c1.blocked ? 'ระบบแจ้งยกเลิกไม่ได้ ต้องยกเลิกการชำระก่อน' : 'เปิดหน้าต่างยกเลิก'})`);
      await page.keyboard.press('Escape');
      await c1.dialog.getByRole('button', { name: /ปิด|ยกเลิก/ }).first().click().catch(() => undefined);
      s.provide('blocked');
    }, { needs: ['dispensed'] });
    await run.step('PHA-015 ขั้น 3-4 ยกเลิกการชำระเงิน → ยกเลิกใบยา (เลือกเหตุผล) → สถานะหลังรับคืน', async (s) => {
      const inv = await cancelInvoice(page, v!.hn, v!.vn);
      s.note(`ยกเลิกใบแจ้งหนี้: ${inv.status ?? '-'} ${inv.error ?? ''} · ${inv.text.slice(0, 200)}`);
      expect(inv.error, 'ยกเลิกใบแจ้งหนี้').toBeFalsy();
      await openRx(page, v!.hn, rx2!, 'จ่ายยาแล้ว');
      const c2 = await openCancelRx(page, rx2!);
      s.note(`หน้าต่างยกเลิกใบยา: ${c2.text.slice(0, 200)} · เหตุผล: ${c2.reasons.join(' | ') || 'ไม่มี'}`);
      if (c2.blocked) throw new Error(`ยกเลิกการชำระแล้วยังยกเลิกใบยาไม่ได้: ${c2.text.slice(0, 160)}`);
      if (!c2.reasons.length) {
        await s.bug(PHA_ISSUES.returnNoReason, `ใบยา ${rx2} → ยกเลิกใบยา → ช่องเหตุผลไม่มีตัวเลือก`, { target: c2.dialog });
        return;
      }
      s.fixed(PHA_ISSUES.returnNoReason, `มีเหตุผล ${c2.reasons.length} ตัวเลือก: ${c2.reasons.join(' | ')}`);
      // หลักฐาน: รายการเหตุผลกางครบทุกข้อก่อนเลือก (ตรวจหลักฐาน 4 ธ.ค.: ภาพเดิมเห็นแค่ค่าที่เลือก)
      // กรอบเดียวรอบรายการ dropdown + ตารางเทียบ (ตรวจหลักฐาน 4 ธ.ค. รอบ 2: กรอบ 5 อันซ้อน ป้ายเลื่อนแถว)
      const reasonList = page.locator('.ant-select-dropdown:visible').last();
      if (await reasonList.isVisible().catch(() => false)) {
        await showCompareTable(page, `เหตุผลที่ยกเลิกใบยา ${rxNo(rx2!)}`, ['บนหน้าจอ', 'ค่าที่ควรเป็น'], [
          { label: 'จำนวนตัวเลือก', values: [`${c2.reasons.length} ข้อ`, 'มีตัวเลือกเหตุผล'], same: c2.reasons.length > 0 },
          ...c2.reasons.map((r, i) => ({ label: `ข้อ ${i + 1}`, values: [r, 'เลือกได้'], same: true, result: '✓' })),
        ], { side: 'left', width: '560px' });
        await markEvidence(expected(reasonList, `เหตุผล ${c2.reasons.length} ข้อ`));
        await holdForClip(page, 2_000);
        await snapEvidence(page, `ยกเลิกใบยา — เหตุผล ${c2.reasons.length} ตัวเลือก`);
        await hideCompareTable(page);
      }
      const status = await confirmCancelRx(page, c2.dialog, rx2!, c2.reasons[0]);
      s.note(`ยกเลิกใบยา (${c2.reasons[0]}) → ${status}`);
      expect(status, 'ยกเลิกใบยา').toBeLessThan(300);
      const tabs = await pharmacyTabsWithPatient(page, v!.hn);
      s.note(`หลังยกเลิก ผู้ป่วยอยู่แท็บ: ${tabs.found.join(', ') || 'ไม่มี'} (Order รอยืนยัน → จ่ายยาแล้ว)`);
      // หลักฐานสถานะหลังยกเลิก = แท็บ "ยกเลิกใบยา" ค้น HN แล้วเห็นแถวใบยา (ตรวจหลักฐาน 4 ธ.ค. รอบ 2: ภาพเดิมเป็นแท็บอื่นที่ว่าง ไม่พิสูจน์)
      const cancelTab = main(page).getByRole('tab', { name: /ยกเลิกใบยา/ });
      await cancelTab.click();
      await page.waitForTimeout(1_500);
      const search = main(page).getByPlaceholder('ค้นหา VN, HN');
      await search.fill(v!.hn);
      await search.press('Enter');
      await page.waitForTimeout(3_000);
      const cancelRow = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `HN ${v!.hn}` }).filter({ hasText: rxNo(rx2!) }).first();
      const inCancelTab = await cancelRow.waitFor({ timeout: 20_000 }).then(() => true, () => false);
      s.note(`แท็บ ยกเลิกใบยา ค้น HN ${v!.hn}: ${inCancelTab ? `พบใบยา ${rxNo(rx2!)}` : 'ไม่พบ'}`);
      expect(inCancelTab, `ใบยา ${rx2} อยู่แท็บ ยกเลิกใบยา`).toBeTruthy();
      await showCompareTable(page, `สถานะใบยา ${rxNo(rx2!)} หลังยกเลิก`, ['บนหน้าจอ', 'ค่าที่ควรเป็น'], [
        { label: 'แท็บที่พบใบยา', values: ['ยกเลิกใบยา', 'ยกเลิกใบยา'], same: true },
        { label: 'แท็บจ่ายยาแล้ว', values: [tabs.found.includes('จ่ายยาแล้ว') ? 'ยังพบ' : 'ไม่พบแล้ว', 'ไม่พบแล้ว'], same: !tabs.found.includes('จ่ายยาแล้ว') },
      ], { side: 'bottom' });
      await markEvidence(expected(cancelTab), filled(search), expected(cancelRow));
      await holdForClip(page, 2_000);
      await snapEvidence(page, `ห้องยา — แท็บยกเลิกใบยา พบใบยา ${rxNo(rx2!)}`);
      await hideCompareTable(page);
    }, { needs: ['blocked'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ทำต่อ PHA-015 ขั้น 3-4 (4 ธ.ค.): สคริปต์หาปุ่ม "ยกเลิกใบแจ้งหนี้ / คืนเงิน" ไม่เจอ → ยกเลิกใบแจ้งหนี้ + ยกเลิกใบยาต่อ (Visit ปิดแล้ว)
test(`PHA-015 ขั้น 3-4 ยกเลิกการชำระ → ยกเลิกใบยา (ทำต่อ) (${SYSTEM})`, { tag: '@PHA-015R' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-015R', 'รับคืนยา: ยกเลิกการชำระเงิน → ยกเลิกใบยา (ทำต่อจาก PHA-013)');
  const hn = process.env.PHA015_HN ?? '6905804';
  const vn = process.env.PHA015_VN ?? 'V6912046305';
  const rx = process.env.PHA015_RX ?? '691204-01014';
  Object.assign(c.run.facts, { hn, vn, rx, resumed: 'ทำต่อจาก PHA-013 (จ่ายยาแล้ว · ปิด Visit แล้ว)' });
  try {
    await c.run.step('PHA-015 ขั้น 3-4 ยกเลิกการชำระเงิน → ยกเลิกใบยา (เลือกเหตุผล) → สถานะหลังรับคืน', async (s) => {
      const inv = await cancelInvoice(page, hn, vn);
      s.note(`ยกเลิกใบแจ้งหนี้: ${inv.status ?? '-'} ${inv.error ?? ''} · ${inv.text.slice(0, 200)}`);
      expect(inv.error, 'ยกเลิกใบแจ้งหนี้').toBeFalsy();
      await openRx(page, hn, rx, 'จ่ายยาแล้ว');
      const c2 = await openCancelRx(page, rx);
      s.note(`หน้าต่างยกเลิกใบยา: ${c2.text.slice(0, 200)} · เหตุผล: ${c2.reasons.join(' | ') || 'ไม่มี'}`);
      if (c2.blocked) throw new Error(`ยกเลิกการชำระแล้วยังยกเลิกใบยาไม่ได้: ${c2.text.slice(0, 160)}`);
      if (!c2.reasons.length) {
        await s.bug(PHA_ISSUES.returnNoReason, `ใบยา ${rx} → ยกเลิกใบยา → ช่องเหตุผลไม่มีตัวเลือก`, { target: c2.dialog });
        return;
      }
      s.fixed(PHA_ISSUES.returnNoReason, `มีเหตุผล ${c2.reasons.length} ตัวเลือก: ${c2.reasons.slice(0, 4).join(' | ')}`);
      const status = await confirmCancelRx(page, c2.dialog, rx, c2.reasons[0]);
      s.note(`ยกเลิกใบยา (${c2.reasons[0]}) → ${status}`);
      expect(status, 'ยกเลิกใบยา').toBeLessThan(300);
      const tabs = await pharmacyTabsWithPatient(page, hn);
      s.note(`หลังยกเลิก ผู้ป่วยอยู่แท็บ: ${tabs.found.join(', ') || 'ไม่มี'}`);
      await snapEvidence(page, 'ห้องยา — สถานะหลังยกเลิกใบยา');
    });
  } finally {
    await finishCase(page, c.run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`PHA-016 จ่ายยาที่สั่งจากหลายคลินิกในวันเดียว (${SYSTEM})`, { tag: '@PHA-016' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-016', 'จ่ายยาที่สั่งจากหลายคลินิกในวันเดียว');
  const { run } = c;
  let v: NurVisit | undefined;
  let en2 = '';
  const rxs: string[] = [];
  try {
    v = await prepare(c, page, 'PHA-016');
    await run.step(`เตรียม: คลินิกที่ 1 สั่ง ${PARA.code} · เพิ่มคลินิกที่ 2 (${CLINIC2.option}) สั่ง ${ATOR.code}`, async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await addDrugs(page, [PARA], 'Station-OPD PHA-016 คลินิก 1');
      await sign(page, 'Station-OPD PHA-016 คลินิก 1');
      const add = await addClinic2(page, c.print, v!.hn, v!.vn);
      s.note(`เพิ่มคลินิกที่ 2: ${norm(await add.row.innerText()).slice(0, 120)}`);
      const sc = await scheduleClinic2(page, v!.hn, v!.vn);
      en2 = sc.en;
      c.run.facts.en2 = en2;
      s.note(`คลินิกที่ 2: ${sc.note}`);
      await emr(page, { hn: v!.hn, vn: v!.vn, en: en2 });
      await openCpoe(page);
      await addDrugs(page, [ATOR], 'Station-OPD PHA-016 คลินิก 2');
      await sign(page, 'Station-OPD PHA-016 คลินิก 2');
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('PHA-016 ขั้น 1 รายการยาจากทุกคลินิกแสดงที่ห้องยา', async (s) => {
      const p = await openCreatePage(page, v!.hn);
      expect(p.found, `HN ${v!.hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
      const t = await drugTable(page, [PARA.code, ATOR.code]);
      const encs = (await main(page).getByText(/^E\d{10}$/).allInnerTexts()).map(norm);
      s.note(`Encounter: ${encs.join(' · ') || '-'} · ยา: ${t.rows.map((r) => r.text.slice(0, 90)).join(' ‖ ')}`);
      await markEvidence(...t.rows.map((r) => expected(r.row)));
      await snapEvidence(page, 'หน้าสร้างใบยา — ยาจาก 2 คลินิก');
      if (t.rows.length < 2) {
        const rows = (await main(page).locator('tr.ant-table-row').allInnerTexts()).map(norm);
        s.note(`(หน้าสร้างใบยาแสดงไม่ครบ) แถวอื่นในหน้า: ${rows.slice(0, 4).join(' ‖ ')}`);
      }
      expect(t.rows.map((r) => r.code).sort(), 'ต้องเห็นยาจากทั้ง 2 คลินิก').toEqual([PARA.code, ATOR.code].sort());
      s.provide('listed');
    }, { needs: ['ordered'] });
    await run.step('PHA-016 ขั้น 2 สร้างใบยา > จัดยา > ยืนยันรอจ่าย', async (s) => {
      const r = await createRx(page);
      s.note(`สร้างใบยา → ${r.status} ${r.body.slice(0, 200)}`);
      expect(r.id, 'ต้องได้เลขใบยา').toBeTruthy();
      for (const id of (r.body.match(/\d{6}-\d{5}/g) ?? [r.id!])) if (!rxs.includes(id)) rxs.push(id);
      const more = await tabRow(page, 'Order รอยืนยัน', v!.hn, undefined, 8_000);
      if (more) {
        s.note('ยังมี Order รอยืนยันอีก → สร้างใบยาอีกใบ');
        rxs.push(await createFromPending(page, v!.hn));
      }
      c.run.facts.rx = rxs.join(', ');
      for (const id of rxs) await packVerify(s, page, v!.hn, id);
      s.provide('verified');
    }, { needs: ['listed'] });
    await run.step('PHA-016 ขั้น 3 เรียกคิวคนไข้ และยืนยันจ่ายยา', async (s) => {
      s.note(await payOrInvoice(page, v!.hn, v!.vn));
      for (const id of rxs) await callAndDispense(s, page, v!.hn, id);
    }, { needs: ['verified'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`PHA-017 คนไข้ไม่มียา ต้องไม่มีรายการที่ห้องยา (${SYSTEM})`, { tag: '@PHA-017' }, async ({ page }) => {
  const c = await startCase(page, 'PHA-017', 'คนไข้ไม่มียา ต้องไม่มีรายการที่ห้องยา');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'PHA-017');
    await run.step('PHA-017 ขั้น 1-3 เมนูห้องยา → ค้นหาผู้ป่วย → ไม่มี Order / ใบยาของ Visit นี้', async (s) => {
      const r = await pharmacyTabsWithPatient(page, v!.hn);
      s.note(`ผู้ป่วยไม่มียา: พบในแท็บ ${r.found.join(', ') || 'ไม่มี'}`);
      await snapEvidence(page, 'ห้องยา — ไม่มีรายการของผู้ป่วยที่ไม่มียา');
      expect(r.found, 'ผู้ป่วยที่ไม่มียาต้องไม่อยู่ในห้องยา').toEqual([]);
    }, { needs: ['ready'] });
    await run.step('PHA-017 (Note เดิม) แพทย์สั่งยาแล้วยกเลิก → ผู้ป่วยต้องไม่ค้างที่ห้องยา', async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await addDrugs(page, [PARA], 'Station-OPD PHA-017');
      await sign(page, 'Station-OPD PHA-017');
      const before = await pharmacyTabsWithPatient(page, v!.hn);
      s.note(`หลังส่งคำสั่ง: พบในแท็บ ${before.found.join(', ') || 'ไม่มี'}`);
      await snapEvidence(page, 'ห้องยา — หลังแพทย์ส่งคำสั่งยา');
      await emr(page, v!);
      await openCpoe(page);
      // รันใหม่ 4 ธ.ค. 16:45: เมนูขวากางค้างทับปุ่มยกเลิก → ป๊อปยืนยันไม่ขึ้น → ใช้ตัวช่วยที่ปิดเมนู + กดซ้ำจนป๊อปขึ้น (CSH-008)
      await cancelSentOrder(page, PARA.code);
      await page.waitForTimeout(4_000);
      const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
      if (await send.isEnabled().catch(() => false)) await sign(page, 'Station-OPD PHA-017 ยกเลิก');
      await deleteCartRows(page, PARA.code).catch(() => undefined);
      s.note(`CPOE หลังยกเลิก: ${norm(await cartRow(page, PARA.code).innerText().catch(() => 'ไม่มีแถว')).slice(0, 140)}`);
      await snapEvidence(page, 'CPOE — ยกเลิกยาแล้ว');
      const after = await pharmacyTabsWithPatient(page, v!.hn);
      s.note(`หลังยกเลิกยา: พบในแท็บ ${after.found.join(', ') || 'ไม่มี'}`);
      if (after.found.length) await s.bug(PHA_ISSUES.cancelledStillListed, `สั่ง ${PARA.code} → ส่งคำสั่ง → ยกเลิกยา → ส่งคำสั่ง → ห้องยายังแสดงผู้ป่วยในแท็บ ${after.found.join(', ')}`, { target: after.target });
      else {
        s.fixed(PHA_ISSUES.cancelledStillListed, 'ยกเลิกยาแล้วผู้ป่วยไม่แสดงที่ห้องยา');
        await snapEvidence(page, 'ห้องยา — หลังยกเลิกยาไม่มีผู้ป่วย');
      }
    }, { needs: ['ready'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

