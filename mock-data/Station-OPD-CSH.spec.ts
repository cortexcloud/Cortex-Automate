import type { Browser, Locator, Page } from '@playwright/test';
import { closeCoverageWithEndpoint, gotoCashierAccount, payAllInCash } from '../helpers/functions/cashier';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { finishVideo } from '../helpers/functions/fixtures';
import { capturePrintJobs, captureGeneratedDocs } from '../helpers/functions/print-capture';
import { BizSim, type StepCtx } from './bizsim';
import {
  OPD, addProcedure, addSelectedDrug, openProcedurePanel, recordProcedure, answerOrderAlert, createPrescriptionAt, dispensePrescription, drugBadge, gotoEmr, openCpoe, openNurseWindow, planRefill,
  saveDischarge, saveDoctorFee, selectDrug, setVisitStatus, signOrders, type PrintCapture,
} from './bizsim-opd';
import { expect, test } from './fixtures';
import { STAT_INJ, activityRowIn, checkInActivity, gotoActivityRoom, markActivityDone, WOUND } from './station-act';
import { createOpdAdmitRequest, openCreateAn, submitCreateAn, cancelAdmitApi } from './station-adm';
import { ipdDischarge, putToBed } from '../helpers/functions/ipd-admit';
import {
  CSH_ISSUES, admitTransferRow, transferChargesToAn, cancelInvoiceRefund, cancelReceipt, cancelSentOrder, cartRow, cashierQueueRow, chargeRows, createCashierQueue, editSentDrugQty,
  invoiceRows, openAccount, openReceipt, paymentHistory, printInvoice, receiptRows, setRowSelfPay, sumRows, topSummary, type ChargeRow,
} from './station-csh';
import { CLINIC1, CLINIC2, addClinic2, afterExamRow, clickDischarge, printQueueTickets, scheduleClinic2 } from './station-dc';
import { saveDxNoteRetry, screenAndReady } from './station-dx';
import { XRAY, cancelCpoeRow, rejectImgTask, whereIsImgTask } from './station-img';
import { cancelLabTask, firstLabTaskId, labList } from './station-lab';
import { addOrder, norm, openEmr, openWalkIn, rightMenu, scheduleAndCheckIn, type NurVisit } from './station-nur';
import { cancelEncounter, closeRegVisit } from './station-reg';
import { SYSTEM } from './uat-er';

// หมวด CSH (การเงิน 12 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 4 ธ.ค. 2026
// ผู้ใช้อนุญาต: ชำระเงินสด / ใบเสร็จ / ยกเลิกใบเสร็จ / คืนเงิน / ปิดสิทธิ End Point (เลขสุ่ม) กับผู้ป่วย UAT ใหม่ ·
// CSH-006 สั่งหัตถการล่วงหน้าพรุ่งนี้แล้วปล่อยไว้ · CSH-011 ขั้น 4 ไม่ปิดรอบ (ลงว่ายังไม่ได้ทดสอบ) · CSH-012 ผู้ป่วยใหม่ + AN แบบ ADM · CLM-003 เช็กพร้อม CSH-004
// ผู้ป่วยใหม่แยกข้อ "UAT BIZSIM-CSH-00x" · Super_User ทำทุกบทบาท (หน้าต่าง Nurse จำหน่าย) · ปิด Visit ท้ายข้อ
// รันทีละข้อ เปิดจอ:
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-CSH --headed --grep "@CSH-001" --project=chrome --no-deps --output=.cache/run-csh

const main = (page: Page) => page.getByRole('main');
const LAB = OPD.futureLab;
const baht = (n: number) => n.toFixed(2);

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(90 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  const docs = captureGeneratedDocs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const open = new Map<string, string>();
  const h: { nw?: { nurse: Page; print: PrintCapture } } = {};
  return { run, authorization, print, docs, open, h };
}
type Case = Awaited<ReturnType<typeof startCase>>;

async function finishCase(page: Page, c: Case) {
  if (c.h.nw) {
    await finishVideo(c.h.nw.nurse).catch(() => undefined);
    await c.h.nw.nurse.context().close().catch(() => undefined);
  }
  for (const [vn, hn] of [...c.open]) {
    await c.run.step(`ปิด Visit ${vn} ท้ายข้อ`, async (s) => {
      s.note(await closeRegVisit(page, hn, vn));
      c.open.delete(vn);
    }, { pre: true });
  }
  for (const [vn, hn] of c.open) console.log(`  ⚠ Visit ยังเปิดอยู่: HN ${hn} VN ${vn}`);
  console.log(`  ผล: ${await c.run.save()}`);
}

/** เตรียม: ผู้ป่วยใหม่ + Visit Walk-in + ลงตาราง + เช็คอิน (+ คัดกรอง / พร้อมตรวจ) */
async function prepare(c: Case, page: Page, caseId: string, screen = true): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step('เตรียม: ผู้ป่วยใหม่ + Visit + ลงตาราง + เช็คอิน', async (s) => {
    v = await openWalkIn(page, c.authorization(), c.print, caseId);
    c.open.set(v.vn, v.hn);
    Object.assign(c.run.facts, { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}` });
    s.note(`HN ${v.hn} · VN ${v.vn} · EN ${v.en}`);
    s.note(await scheduleAndCheckIn(page, v));
    s.provide('visit');
  }, { pre: true });
  if (screen)
    await c.run.step('เตรียม: คัดกรอง (V/S) + สถานะ พร้อมตรวจ', async (s) => {
      s.note(await screenAndReady(page, v!, caseId));
      s.provide('ready');
    }, { pre: true, needs: ['visit'] });
  return v;
}

/** เปิด EMR (Prod โหลดช้าเป็นช่วง) → ลองใหม่ 1 ครั้ง */
async function emr(page: Page, v: { hn: string; vn: string; en: string }) {
  await gotoEmr(page, v.hn, v.vn, v.en).catch(async () => {
    await page.goto('/cortex/apps');
    await page.waitForTimeout(3_000);
    await gotoEmr(page, v.hn, v.vn, v.en);
  });
  await page.waitForTimeout(3_000);
}

async function cpoe(page: Page, v: { hn: string; vn: string; en: string }) {
  await emr(page, v);
  await openCpoe(page);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(2_000);
}

/** ส่งคำสั่ง (กดผ่าน DOM) */
async function sign(page: Page, reason: string) {
  await page.mouse.move(400, 600);
  const r = await signOrders(page, reason);
  expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
}

/** สั่งยา 1 ตัวในตะกร้า (ตอบหน้าต่างเตือนได้) → แถวตะกร้า */
async function addDrug(page: Page, code: string, qty: string, reason: string): Promise<Locator> {
  await selectDrug(page, code);
  const added = await addSelectedDrug(page, code, qty);
  if (added.alert) await answerOrderAlert(page, reason);
  return added.row;
}

/** ค่าแพทย์: แผงค่าแพทย์อยู่ขวาสุด ถูกแผง OPD Note ดันจนปุ่มบันทึกล้นจอ (CSH-002 4 ธ.ค.) → กดผ่าน DOM */
async function doctorFee(page: Page): Promise<string> {
  try {
    return await saveDoctorFee(page);
  } catch {
    const head = main(page).getByText('ค่าแพทย์', { exact: true }).filter({ visible: true }).first();
    const panel = head.locator('xpath=ancestor::*[.//button][2]');
    const amount = await panel.getByRole('spinbutton').first().inputValue();
    if (!(await panel.getByText('บันทึกแล้ว').count())) {
      const saved = page.waitForResponse((r) => r.url().includes('/graphql') && (r.request().postData() ?? '').includes('UpsertDoctorFee'), { timeout: 60_000 });
      await panel.getByRole('button', { name: /บันทึก$/ }).first().evaluate((el) => (el as HTMLElement).click());
      expect((await saved).status()).toBe(200);
    }
    await expect(panel.getByText('บันทึกแล้ว')).toBeAttached({ timeout: 30_000 });
    return amount;
  }
}

/** ตรวจเสร็จ (บันทึก OPD Note ก่อน — แพทย์ต้องมี Dx) */
async function examDone(page: Page, v: NurVisit) {
  await emr(page, v);
  await setVisitStatus(page, 'ตรวจเสร็จ');
}

/** Nurse: รายการผู้ป่วยนอก หลังตรวจ → จำหน่าย → พิมพ์บัตรคิว → บันทึก Discharge → คืนชื่อคิว */
async function nurseDischarge(s: StepCtx, browser: Browser, c: Case, v: NurVisit, clinic = CLINIC1.name): Promise<string[]> {
  c.h.nw ??= await openNurseWindow(browser);
  const nurse = c.h.nw.nurse;
  s.shotsOn(nurse);
  const row = await afterExamRow(nurse, v.hn, clinic);
  await clickDischarge(nurse, row);
  const tickets = await printQueueTickets(nurse, c.h.nw.print);
  const grid = nurse.getByRole('main').locator('[class*="discharge-display-queue-grid"]').first();
  await markEvidence(expected(grid));
  await snapEvidence(nurse, 'การจัดการหลังตรวจ — บัตรคิว');
  await saveDischarge(nurse);
  s.shotsOn(c.run.page);
  return tickets.map((t) => t.row);
}

/** ขั้นคิวการเงิน: หาแถวผู้ป่วยในคิว รอรับบริการ · ไม่มี → ข้อสังเกต / สร้างคิวเอง (ทางที่ทีมสรุป: การเงินออกคิวให้) */
async function queueStep(s: StepCtx, page: Page, hn: string, opts: { create?: boolean; bug?: typeof CSH_ISSUES[keyof typeof CSH_ISSUES]; why?: string } = {}): Promise<boolean> {
  const q = await cashierQueueRow(page, hn, 30_000);
  if (q.row) {
    await markEvidence(expected(q.row));
    await snapEvidence(page, 'คิวการเงิน — แถวผู้ป่วย');
    s.note(`คิวการเงิน รอรับบริการ: ${q.text.slice(0, 160)}`);
    if (opts.bug) s.fixed(opts.bug, `${opts.why ?? ''} ผู้ป่วยขึ้นคิวการเงินเอง: ${q.text.slice(0, 100)}`);
    return true;
  }
  await markEvidence(expected(q.table));
  await snapEvidence(page, 'คิวการเงิน — ไม่พบผู้ป่วย');
  s.note(`ผู้ป่วย HN ${hn} ไม่อยู่ในคิวการเงิน รอรับบริการ${opts.why ? ` (${opts.why})` : ''}`);
  if (opts.create) {
    const made = await createCashierQueue(page, hn);
    s.note(`การเงินกด สร้างคิว (ทางที่ทีมสรุปในชีตสรุป): ${made.text.slice(0, 160)}${made.notice ? ` · แจ้งเตือน "${made.notice.slice(0, 100)}"` : ''}`);
    if (made.row) {
      await markEvidence(expected(made.row));
      await snapEvidence(page, 'คิวการเงิน — สร้างคิวเอง');
    }
  }
  return false;
}

/** ตาราง Chart item → note + ภาพ + ตรวจยอดด้านบน (SBH-4229) + ผู้ปฏิบัติงาน + ยาซ้ำ MEDSupply */
async function chartStep(s: StepCtx, page: Page, v: { hn: string; vn: string }, label: string, opts: { checkOperator?: boolean; checkDup?: string[] } = {}): Promise<ChargeRow[]> {
  await openAccount(page, v.hn, v.vn);
  const { rows, encounters, table } = await chargeRows(page);
  s.note(`${label}: ${encounters.join(' / ') || '-'} · ${rows.length} รายการ`);
  for (const r of rows) s.note(`  ${r.name.slice(0, 70)} · ${r.qty} × ${baht(r.unit)} = ${baht(r.total)} · เครดิต ${baht(r.credit)} · เบิกได้ ${baht(r.claim)} · เบิกไม่ได้ ${baht(r.nonClaim)} · ต้องชำระ ${baht(r.due)} · ${r.status} · สิทธิ ${r.coverage || '-'} · ผู้ปฏิบัติงาน ${r.operator || '-'}`);
  await markEvidence(expected(table));
  await snapEvidence(page, `การเงิน — ${label}`);
  const top = await topSummary(page);
  const sum = sumRows(rows);
  s.note(`ด้านบน: ราคารวม ${baht(top.total)} · เครดิต ${baht(top.credit)} · เบิกได้ ${baht(top.claim)} · เบิกไม่ได้ ${baht(top.nonClaim)} · ส่วนลด ${baht(top.discount)} · ต้องชำระ ${baht(top.due)} | ผลรวมตาราง: ${baht(sum.total)} / ${baht(sum.credit)} / ${baht(sum.claim)} / ${baht(sum.nonClaim)} / ${baht(sum.discount)} / ${baht(sum.due)}`);
  const off = (['total', 'credit', 'due'] as const).filter((k) => Math.abs(top[k] - sum[k]) > 0.009);
  if (off.length) await s.bug(CSH_ISSUES.topSummary, `${label}: ด้านบน ${off.map((k) => `${k} ${baht(top[k])}`).join(' · ')} แต่ผลรวมตาราง ${off.map((k) => `${k} ${baht(sum[k])}`).join(' · ')}`, { target: top.box });
  else s.fixed(CSH_ISSUES.topSummary, `${label}: ราคารวม / เครดิต / ต้องชำระ ด้านบนตรงกับผลรวมตาราง (${baht(sum.total)} / ${baht(sum.credit)} / ${baht(sum.due)})`);
  if (opts.checkOperator) {
    const empty = rows.filter((r) => !r.operator || r.operator === '-' || /ค้นหาผู้ปฏิบัติงาน/.test(r.operator));
    if (empty.length) await s.bug(CSH_ISSUES.operator, `ช่องผู้ปฏิบัติงานว่าง ${empty.length}/${rows.length} แถว: ${empty.map((r) => r.code || r.name.slice(0, 20)).join(', ')}`, { target: empty[0].row });
    else if (rows.length) s.fixed(CSH_ISSUES.operator, `ช่องผู้ปฏิบัติงานแสดงชื่อครบ ${rows.length} แถว (${[...new Set(rows.map((r) => r.operator))].join(', ')})`);
  }
  for (const code of opts.checkDup ?? []) {
    const same = rows.filter((r) => r.code === code);
    if (same.length > 1) await s.bug(CSH_ISSUES.medSupplyDup, `${code} ขึ้น ${same.length} แถว: ${same.map((r) => `${r.name.slice(0, 40)} ${baht(r.total)}`).join(' | ')}`, { target: same[1].row });
    else if (same.length === 1) s.fixed(CSH_ISSUES.medSupplyDup, `${code} มีแถวเดียว (${baht(same[0].total)})`);
  }
  return rows;
}

/** ให้มียอดชำระ: แถวยา → ไม่ใช้สิทธิ (ผู้ป่วยชำระเอง) */
async function selfPayStep(s: StepCtx, page: Page, v: { hn: string; vn: string }, code: string) {
  await openAccount(page, v.hn, v.vn);
  const r = await setRowSelfPay(page, code);
  s.note(`แก้สิทธิแถว ${code} → ไม่ใช้สิทธิ (ผู้ป่วยชำระเอง) → บันทึก ${r.status}`);
  await openAccount(page, v.hn, v.vn);
  const top = await topSummary(page);
  await markEvidence(expected(top.box));
  await snapEvidence(page, `การเงิน — หลังแก้สิทธิ ${code}`);
  s.note(`ยอดหลังแก้: ราคารวม ${baht(top.total)} · เครดิต ${baht(top.credit)} · ต้องชำระ ${baht(top.due)}`);
}

interface Paid { invoiceId: string; receiptId: string; amount: number }

/** สร้างใบแจ้งหนี้ทั้งหมด + ชำระเงินสด */
async function payStep(s: StepCtx, page: Page, v: { hn: string; vn: string }): Promise<Paid> {
  await openAccount(page, v.hn, v.vn);
  const top = await topSummary(page);
  await markEvidence(expected(main(page).getByRole('button', { name: /สร้างใบแจ้งหนี้ทั้งหมด/ })), expected(top.box));
  await snapEvidence(page, 'ก่อนกด — สร้างใบแจ้งหนี้ทั้งหมด');
  const paid = await payAllInCash(page);
  s.note(`สร้างใบแจ้งหนี้ ${paid.invoiceId} · ชำระเงินสด ${baht(paid.amount)} · ใบเสร็จ ${paid.receiptId || '-'}`);
  const inv = await invoiceRows(page, v.hn, v.vn);
  await markEvidence(expected(inv.table));
  await snapEvidence(page, 'แท็บ ใบแจ้งหนี้');
  s.note(`ใบแจ้งหนี้: ${inv.rows.map((r) => r.slice(0, 120)).join(' | ')}`);
  return paid;
}

/** พิมพ์ใบแจ้งหนี้ (bug เดิม CSH-001 ข้อ 1) */
async function printInvoiceStep(s: StepCtx, page: Page, c: Case, v: { hn: string; vn: string }, inv: string) {
  const r = await printInvoice(page, v.hn, v.vn, inv, c.docs);
  const ok = r.doc && r.doc.status < 400 && !/ไม่สำเร็จ/.test(r.notice);
  if (ok) {
    s.fixed(CSH_ISSUES.invoicePrint, `กดพิมพ์ใบแจ้งหนี้ ${inv} ได้เอกสาร (${r.doc!.api} ${r.doc!.status})`);
    await markEvidence(expected(r.button));
    await snapEvidence(page, 'พิมพ์ใบแจ้งหนี้ได้');
  } else await s.bug(CSH_ISSUES.invoicePrint, `กดพิมพ์ใบแจ้งหนี้ ${inv} → "${r.notice || '-'}" · ${r.doc ? `${r.doc.api} ${r.doc.status} ${(r.doc.error ?? '').slice(0, 160)}` : 'ไม่มีการเรียกเอกสาร'}`, { target: r.notice ? r.noticeBox : r.button });
}

/** เปิดหน้ารายละเอียดใบเสร็จ (bug เดิม CSH-001 ข้อ 3 / CSH-010 / CSH-011) */
async function receiptStep(s: StepCtx, page: Page, v: { hn: string; vn: string }, rep: string): Promise<boolean> {
  const r = await openReceipt(page, v.hn, v.vn, rep);
  if (!r.ok) {
    await s.bug(CSH_ISSUES.receiptPage, `ชำระแล้ว (ใบเสร็จ ${rep}) แต่กด ดูใบเสร็จ แล้วหน้ารายละเอียดไม่ขึ้น (${r.url})`, { target: main(page) });
    return false;
  }
  await markEvidence(expected(r.head));
  await snapEvidence(page, `หน้าใบเสร็จ ${rep}`);
  s.fixed(CSH_ISSUES.receiptPage, `หน้ารายละเอียดใบเสร็จ ${rep} โหลดได้: ${r.header.slice(0, 160)}`);
  return true;
}

/** ปิดสิทธิ UC ผ่าน End Point (เลขสุ่ม) */
async function endPointStep(s: StepCtx, page: Page, v: { hn: string; vn: string }) {
  await gotoCashierAccount(page, v.hn, v.vn);
  await page.waitForTimeout(3_000);
  const btn = main(page).getByRole('button', { name: 'ระบุเลข End Point' });
  if (!(await btn.isVisible().catch(() => false))) {
    s.note('ไม่มีปุ่ม ระบุเลข End Point (สิทธิปิดแล้ว / ไม่มีสิทธิ UC)');
    return;
  }
  await markEvidence(expected(btn));
  await snapEvidence(page, 'ก่อนกด — ระบุเลข End Point');
  const ep = await closeCoverageWithEndpoint(page, { cardType: '60' }).catch(async (e: Error) => {
    // ยอดเบิกได้ UC = 0 → ปุ่มยืนยันในหน้าต่าง End Point กดไม่ได้ (พฤติกรรมเดิม) → ปิดด้วยปุ่ม ปิดสิทธิ ในแถว
    if (!/ปุ่มยืนยันปิดสิทธิต้องกดได้/.test(e.message)) throw e;
    const dialog = page.getByRole('dialog', { name: /^ปิดสิทธิ/ });
    await markEvidence(expected(dialog.getByRole('button', { name: 'ยืนยัน' })));
    await snapEvidence(page, 'หน้าต่าง End Point — ปุ่มยืนยันกดไม่ได้ (ยอดเบิกได้ 0)');
    await dialog.getByRole('button', { name: 'ยกเลิก' }).click().catch(() => page.keyboard.press('Escape'));
    const row = main(page).getByRole('row').filter({ hasText: /H03 - / }).first();
    await row.getByRole('button').filter({ hasText: /^ปิดสิทธิ$/ }).click();
    await expect(row.getByRole('button').filter({ hasText: /^เปิดสิทธิ$/ })).toBeVisible({ timeout: 20_000 });
    s.note('ยอดเบิกได้สิทธิ UC = 0 → หน้าต่าง End Point กดยืนยันไม่ได้ → ปิดสิทธิด้วยปุ่ม ปิดสิทธิ ในแถวแทน (ตาม CLM-001 ข้อ 5)');
    return { terminalId: '-', trace: '-', endPoint: 'ไม่ใช้ (ยอดเบิกได้ 0)' };
  });
  await page.waitForTimeout(2_000);
  const row = main(page).getByRole('row').filter({ hasText: /H03 - / }).first();
  await markEvidence(expected(row));
  await snapEvidence(page, 'ปิดสิทธิ UC แล้ว');
  s.note(`ปิดสิทธิ UC ด้วย End Point (สุ่ม) Terminal ${ep.terminalId} · Trace ${ep.trace} · End Point ${ep.endPoint} → แถวสิทธิ: ${norm(await row.innerText()).slice(0, 140)}`);
}

/** ห้องยาสร้างใบยา */
async function rxStep(s: StepCtx, page: Page, hn: string, code: string): Promise<string | undefined> {
  const rx = await createPrescriptionAt(page, hn, code);
  if (rx.error) {
    s.note(`สร้างใบยา ${code} ไม่สำเร็จ: ${rx.error}`);
    return undefined;
  }
  s.note(`ห้องยาสร้างใบยา ${rx.prescriptionId} (${code})`);
  return rx.prescriptionId;
}

/** เก็บกวาด: จ่ายยาที่ชำระแล้วให้จบ (ใบยาไม่ค้างห้องยา) */
async function dispenseStep(s: StepCtx, page: Page, hn: string, rx: string) {
  for (const n of await dispensePrescription(page, hn, rx)) s.note(n);
  s.note(`จ่ายยาใบ ${rx} แล้ว`);
}

/** ห้องทำแผล: รอ Check-in → เช็คอิน → แพทย์ / พยาบาลบันทึกหัตถการที่แผงหัตถการ → กำลังดำเนินการ → ทำแล้ว (แบบ ACT-004) */
async function finishWound(s: StepCtx, page: Page, v: { hn: string; vn: string; en: string }) {
  await gotoActivityRoom(page);
  const row = await activityRowIn(page, v.hn, 'รอ Check-in', 60_000);
  if (row) s.note(`ห้องทำแผล เช็คอิน ${(await checkInActivity(page, row)).status}`);
  else s.note('ห้องทำแผล: ไม่พบแถวแท็บ รอ Check-in');
  await openProcedurePanel(page, v.hn, v.vn, v.en);
  const rec = await recordProcedure(page, WOUND.name);
  s.note(rec.error ? `บันทึกหัตถการไม่สำเร็จ: ${rec.error}` : `บันทึกหัตถการแล้ว (ผู้ทำ ${rec.performer})`);
  await gotoActivityRoom(page);
  const doing = await activityRowIn(page, v.hn, 'กำลังดำเนินการ', 60_000);
  if (doing) s.note(`ห้องทำแผล ทำแล้ว ${(await markActivityDone(page, doing)).status}`);
  else s.note('ห้องทำแผล: ไม่พบแถวแท็บ กำลังดำเนินการ');
  const after = await activityRowIn(page, v.hn, 'ทำแล้ว', 30_000);
  if (after) {
    await markEvidence(expected(after));
    await snapEvidence(page, 'ห้องทำแผล — ทำแล้ว');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
const WITH_XRAY = process.env.CSH001_XRAY !== '0';
test(`CSH-001 รับชำระเงินปกติ (Chart item > invoice > ใบเสร็จ > ปิดสิทธิ์) (${SYSTEM})`, { tag: '@CSH-001' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-001', 'รับชำระเงินปกติ (ตรวจ Chart item > invoice > ใบเสร็จ > ปิดสิทธิ์)');
  const { run } = c;
  let v: NurVisit | undefined;
  let rx: string | undefined;
  let paid: Paid | undefined;
  try {
    v = await prepare(c, page, 'CSH-001');
    await run.step(`เตรียม: แพทย์สั่ง ยา ${OPD.homeMed.code} + Lab ${LAB.code} + X-Ray ${XRAY.code} + หัตถการ ${WOUND.code} + ค่าแพทย์ → ตรวจเสร็จ`, async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      await addDrug(page, OPD.homeMed.code, OPD.homeMed.qty, 'CSH-001');
      await sign(page, 'CSH-001');
      s.provide('ordered');
      await rightMenu(page, 'คำสั่งการรักษา');
      await addOrder(page, LAB.code);
      if (WITH_XRAY) await addOrder(page, XRAY.code);
      await sign(page, 'CSH-001');
      await addProcedure(page, WOUND.code, { location: OPD.procToday.location });
      await sign(page, 'CSH-001');
      const df = await doctorFee(page);
      s.note(`สั่ง ${OPD.homeMed.code} × ${OPD.homeMed.qty} · ${LAB.code} ${LAB.name} · ${XRAY.code} ${XRAY.name} · ${WOUND.code} ${WOUND.name} · ค่าแพทย์ ${df} บาท · ส่งคำสั่งแล้ว`);
      await examDone(page, v!);
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    await run.step('เตรียม: พยาบาลจำหน่าย (พิมพ์บัตรคิว) + ห้องยาสร้างใบยา', async (s) => {
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      rx = await rxStep(s, page, v!.hn, OPD.homeMed.code);
      s.provide('discharged');
    }, { pre: true, needs: ['done'] });
    await run.step(`เตรียม: ห้องทำแผลทำหัตถการ ${WOUND.code} (เช็คอิน → เสร็จสิ้น — ค่าหัตถการเกิดเมื่อทำจริง)`, async (s) => {
      await finishWound(s, page, v!);
    }, { pre: true, needs: ['done'] });
    await run.step('1 เข้าหน้าการเงินแล้วเปิดรายการของผู้ป่วยจากคิวการเงิน', async (s) => {
      await queueStep(s, page, v!.hn, { create: true });
      s.provide('queue');
    }, { needs: ['discharged'] });
    let rows: ChargeRow[] = [];
    await run.step('2 Chart item ครบตามที่สั่ง (ค่าบริการ / ยา / Lab / IMG / หัตถการ / ค่าแพทย์) ราคาถูกต้อง', async (s) => {
      rows = await chartStep(s, page, v!, 'Chart item หลังสั่ง', { checkOperator: true, checkDup: [OPD.homeMed.code] });
      const want = [OPD.homeMed.code, LAB.code, ...(WITH_XRAY ? [XRAY.code] : []), WOUND.code];
      if (!WITH_XRAY) s.note(`รอบนี้ไม่สั่ง X-Ray (CSH001_XRAY=0 — ยกเลิก X-Ray หลังเกิดค่าใช้จ่ายไม่ได้ 429 ErrAccountNotOpen ค้าง Prod · รอบ 2 HN 6905794 ตรวจแล้วว่า ${XRAY.code} ขึ้นใน Chart item)`);
      const missing = want.filter((code) => !rows.some((r) => r.code === code));
      const df = rows.find((r) => /แพทย์|DF/i.test(r.name));
      s.note(`ค่าแพทย์: ${df ? df.name.slice(0, 60) : 'ไม่พบแถวค่าแพทย์'} · ค่าบริการ: ${rows.filter((r) => /บริการ/.test(r.name)).map((r) => r.name.slice(0, 40)).join(', ') || '-'} · ค่าธรรมเนียมเอกสาร: ไม่ได้สร้างเอกสาร (ไม่ทดสอบ)`);
      const badPrice = rows.filter((r) => Math.abs(r.unit * r.qty - r.total) > 0.009);
      if (badPrice.length) throw new Error(`ราคารวมไม่เท่ากับ ต่อหน่วย × จำนวน: ${badPrice.map((r) => `${r.code} ${r.qty}×${r.unit}≠${r.total}`).join(', ')}`);
      if (missing.length) throw new Error(`Chart item ไม่มีรายการที่สั่ง: ${missing.join(', ')}`);
      s.provide('chart');
    }, { needs: ['queue'] });
    await run.step('เตรียม: ยกเลิก Lab / X-Ray ก่อนออกใบแจ้งหนี้ (ไม่ต้องทำงานห้อง Lab / รังสีจริง)', async (s) => {
      await cpoe(page, v!);
      s.note(`ยกเลิก ${LAB.code}: ${(await cancelSentOrder(page, LAB.code)) ? 'แถวหาย' : 'ยังอยู่'}`);
      if (WITH_XRAY) s.note(`ยกเลิก ${XRAY.code}: ${await cancelCpoeRow(page, XRAY.code)}`);
      await sign(page, 'CSH-001 ยกเลิก').catch(() => undefined);
      if (WITH_XRAY) {
        const where = await whereIsImgTask(page, v!.hn, XRAY.short);
        if (where.tab === 'รอ Check-in') s.note(await rejectImgTask(page, v!.hn, 'INITIATED', XRAY.short));
        s.note(`งานรังสีอยู่แท็บ ${(await whereIsImgTask(page, v!.hn, XRAY.short)).tab}`);
      }
      await labList(page, v!.hn).catch(() => undefined);
      const id = await firstLabTaskId(page, 20_000).catch(() => undefined);
      if (id) s.note(await cancelLabTask(page, v!.hn, v!.en, id));
      s.provide('cleaned');
    }, { pre: true, needs: ['queue'] });
    await run.step('3 ตรวจสอบ / แก้ไขสิทธิการรักษา และส่วนลด', async (s) => {
      await selfPayStep(s, page, v!, OPD.homeMed.code);
      const rows2 = await chartStep(s, page, v!, 'Chart item หลังแก้สิทธิ');
      const drug = rows2.find((r) => r.code === OPD.homeMed.code);
      s.note(`ส่วนลด: ไม่ได้ใส่ (ช่องส่วนลดรวม ${baht(sumRows(rows2).discount)})`);
      if (!drug || drug.due <= 0) throw new Error(`แก้สิทธิแถวยาแล้ว ยอดต้องชำระของยายังเป็น ${drug ? baht(drug.due) : '-'}`);
      s.provide('coverage');
    }, { needs: ['cleaned'] });
    await run.step('4 สร้าง invoice รับชำระเงินและออกใบเสร็จ', async (s) => {
      paid = await payStep(s, page, v!);
      if (!paid.receiptId) throw new Error('ชำระแล้วไม่ได้เลขใบเสร็จ');
      await printInvoiceStep(s, page, c, v!, paid.invoiceId);
      const ok = await receiptStep(s, page, v!, paid.receiptId);
      if (ok) {
        const text = norm(await main(page).innerText());
        s.note(`หน้าใบเสร็จ: สถานะ ${text.match(/สถานะ\s*(\S+)/)?.[1] ?? '-'} · เล่มที่ / เลขที่ ${text.match(/เล่มที่\s*\/?\s*เลขที่\s*(\S+)/)?.[1] ?? '-'}`);
      }
      s.provide('paid');
    }, { needs: ['coverage'] });
    await run.step('5 ปิดสิทธิ์ผ่าน EDC / End point', async (s) => {
      await endPointStep(s, page, v!);
    }, { needs: ['paid'] });
    await run.step('เก็บกวาด: จ่ายยา', async (s) => {
      if (rx) await dispenseStep(s, page, v!.hn, rx);
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-002 ชำระเฉพาะค่าบริการ (ไม่มียา) (${SYSTEM})`, { tag: '@CSH-002' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-002', 'ชำระเฉพาะค่าบริการ (ไม่มียา)');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'CSH-002');
    await run.step('เตรียม: แพทย์บันทึก OPD Note + ค่าแพทย์ (ไม่สั่งยา / Order) → ตรวจเสร็จ → พยาบาลจำหน่าย', async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      s.note(`ค่าแพทย์ ${await doctorFee(page)} บาท`);
      await examDone(page, v!);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || 'ไม่มี'}`);
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 ผู้ป่วยขึ้นคิวการเงินได้แม้ไม่มีใบยา (ทางที่ทีมสรุป: การเงินสร้างคิวให้)', async (s) => {
      const auto = await queueStep(s, page, v!.hn, { create: true, why: 'ไม่มียา / Order' });
      s.note(auto ? 'ขึ้นคิวการเงินเอง' : 'ไม่ขึ้นคิวเอง → การเงินกดสร้างคิวได้ (ตรงข้อสรุปในชีตสรุป "สร้างคิวที่การเงิน")');
      const after = await cashierQueueRow(page, v!.hn, 30_000);
      if (!after.row) await s.bug(CSH_ISSUES.noQueueNoDrug, 'ไม่มียา / Order และกดสร้างคิวที่การเงินแล้ว ยังไม่มีแถวผู้ป่วยในคิว', { target: after.table });
      s.provide('queue');
    }, { needs: ['done'] });
    await run.step('2 Chart item มีเฉพาะค่าบริการ ไม่มีค่ายา', async (s) => {
      const rows = await chartStep(s, page, v!, 'Chart item ไม่มียา', { checkOperator: true });
      const meds = rows.filter((r) => /^MED\d{7}$/.test(r.code));
      if (meds.length) throw new Error(`มีค่ายาใน Chart item: ${meds.map((r) => r.name.slice(0, 40)).join(', ')}`);
      if (!rows.length) throw new Error('Chart item ไม่มีรายการ (ไม่มีค่าบริการ / ค่าแพทย์)');
      s.provide('chart');
    }, { needs: ['queue'] });
    await run.step('3 สร้าง invoice และรับชำระเงิน', async (s) => {
      await openAccount(page, v!.hn, v!.vn);
      const top = await topSummary(page);
      if (top.due <= 0) {
        const first = (await chargeRows(page)).rows[0];
        s.note(`ยอดต้องชำระ 0.00 (สิทธิ UC ครอบคลุม) → แก้สิทธิแถว ${first.code || first.name.slice(0, 30)} เป็นไม่ใช้สิทธิ เพื่อทดสอบรับชำระ`);
        await selfPayStep(s, page, v!, first.code || first.name.slice(0, 20));
      }
      const paid = await payStep(s, page, v!);
      if (paid.receiptId) await receiptStep(s, page, v!, paid.receiptId);
      s.provide('paid');
    }, { needs: ['chart'] });
    await run.step('4 ปิดสิทธิ์ผ่าน EDC / End point', async (s) => {
      await endPointStep(s, page, v!);
    }, { needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-003 ชำระค่ายา Stat ก่อน แล้วชำระส่วนที่เหลือไม่เก็บซ้ำ (${SYSTEM})`, { tag: '@CSH-003' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-003', 'ชำระค่ายา Stat ก่อนรับบริการ และชำระส่วนที่เหลือไม่เก็บซ้ำ');
  const { run } = c;
  let v: NurVisit | undefined;
  let statRx: string | undefined;
  let rx: string | undefined;
  try {
    v = await prepare(c, page, 'CSH-003');
    await run.step(`เตรียม: แพทย์สั่งยา Stat ${STAT_INJ.code} → ห้องยาสร้างใบยา Stat`, async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      await selectDrug(page, STAT_INJ.code);
      await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(2_000);
      const label = main(page).locator('label').filter({ hasText: /^\s*STAT\s*$/ }).filter({ visible: true }).first();
      await label.click();
      await expect(label.locator('input[type=checkbox]'), 'ช่อง STAT ต้องถูกติ๊ก').toBeChecked({ timeout: 10_000 });
      const added = await addSelectedDrug(page, STAT_INJ.code, STAT_INJ.qty);
      if (added.alert) await answerOrderAlert(page, 'CSH-003');
      await sign(page, 'CSH-003 Stat');
      s.note(`สั่ง ${STAT_INJ.code} ${STAT_INJ.name} × ${STAT_INJ.qty} (STAT) · ส่งคำสั่งแล้ว`);
      statRx = await rxStep(s, page, v!.hn, STAT_INJ.code);
      if (!statRx) throw new Error('ห้องยาสร้างใบยา Stat ไม่ได้ — ค่ายาจะไม่ขึ้นหน้าการเงิน');
      s.provide('stat');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 เปิดรายการของผู้ป่วยที่หน้าการเงิน', async (s) => {
      await queueStep(s, page, v!.hn, { create: true, why: 'ชำระค่ายา Stat ก่อนพบแพทย์' });
      s.provide('queue');
    }, { needs: ['stat'] });
    let statPaid: Paid | undefined;
    await run.step('2 ค่ายา Stat แสดงใน Chart item แล้วรับชำระเฉพาะค่ายา Stat', async (s) => {
      const rows = await chartStep(s, page, v!, 'Chart item ยา Stat');
      if (!rows.some((r) => r.code === STAT_INJ.code)) throw new Error(`ค่ายา Stat ${STAT_INJ.code} ไม่แสดงใน Chart item`);
      await selfPayStep(s, page, v!, STAT_INJ.code);
      statPaid = await payStep(s, page, v!);
      if (!statPaid.receiptId) throw new Error('ชำระค่ายา Stat แล้วไม่ได้ใบเสร็จ');
      s.provide('statPaid');
    }, { needs: ['queue'] });
    await run.step(`เตรียม: ห้องยาจ่ายยา Stat → แพทย์สั่งยากลับบ้าน ${OPD.homeMed.code} → ตรวจเสร็จ → จำหน่าย → ใบยา`, async (s) => {
      if (statRx) await dispenseStep(s, page, v!.hn, statRx);
      await cpoe(page, v!);
      await addDrug(page, OPD.homeMed.code, OPD.homeMed.qty, 'CSH-003');
      await sign(page, 'CSH-003');
      await examDone(page, v!);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      rx = await rxStep(s, page, v!.hn, OPD.homeMed.code);
      s.provide('home');
    }, { pre: true, needs: ['statPaid'] });
    await run.step('3 หลังพบแพทย์ ค่ายา Stat ที่ชำระแล้วไม่ถูกเรียกเก็บซ้ำ', async (s) => {
      const rows = await chartStep(s, page, v!, 'Chart item หลังพบแพทย์', { checkDup: [STAT_INJ.code] });
      const stat = rows.filter((r) => r.code === STAT_INJ.code);
      const unpaidStat = stat.filter((r) => r.due > 0 && !/ชำระแล้ว/.test(r.status));
      s.note(`ค่ายา Stat ${stat.length} แถว: ${stat.map((r) => `${r.status} ต้องชำระ ${baht(r.due)}`).join(' | ')}`);
      if (stat.length > 1 || unpaidStat.length) await s.bug(CSH_ISSUES.statDouble, `ชำระค่ายา Stat แล้ว (${statPaid?.receiptId}) แต่ Chart item มี Stat ${stat.length} แถว ค้างชำระ ${unpaidStat.length} แถว`, { target: (unpaidStat[0] ?? stat[1]).row });
      else s.fixed(CSH_ISSUES.statDouble, `ค่ายา Stat แถวเดียว สถานะ ${stat[0]?.status ?? '-'} (ไม่เก็บซ้ำ)`);
      if (!rows.some((r) => r.code === OPD.homeMed.code)) throw new Error(`ค่ายากลับบ้าน ${OPD.homeMed.code} ไม่อยู่ใน Chart item`);
      s.provide('chart2');
    }, { needs: ['home'] });
    await run.step('4 สร้าง invoice ส่วนที่เหลือและรับชำระเงิน', async (s) => {
      await selfPayStep(s, page, v!, OPD.homeMed.code);
      const paid = await payStep(s, page, v!);
      if (paid.receiptId) await receiptStep(s, page, v!, paid.receiptId);
      const reps = await receiptRows(page, v!.hn, v!.vn);
      await markEvidence(expected(reps.table));
      await snapEvidence(page, 'ใบเสร็จ 2 ใบ (Stat + ส่วนที่เหลือ)');
      s.note(`ใบเสร็จ: ${reps.rows.map((r) => r.slice(0, 100)).join(' | ')}`);
      s.provide('paid');
    }, { needs: ['chart2'] });
    await run.step('5 ปิดสิทธิ์ผ่าน EDC / End point', async (s) => {
      await endPointStep(s, page, v!);
    }, { needs: ['paid'] });
    await run.step('เก็บกวาด: จ่ายยากลับบ้าน', async (s) => {
      if (rx) await dispenseStep(s, page, v!.hn, rx);
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-004 ส่วนร่วมจ่าย / ยานอกบัญชี (Co-pay) + CLM-003 (${SYSTEM})`, { tag: '@CSH-004' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-004', 'ส่วนร่วมจ่าย / ยานอกบัญชี (Co-pay) + CLM-003 ยอดเบิกได้ / เบิกไม่ได้');
  const { run } = c;
  const { code, name, qty } = OPD.ned;
  let v: NurVisit | undefined;
  let rx: string | undefined;
  const cart = { unit: 0, total: 0, credit: 0, pay: 0, reason: '' };
  try {
    v = await prepare(c, page, 'CSH-004');
    await run.step(`เตรียม: แพทย์สั่งยานอกบัญชี ${code} × ${qty} (จดยอดเครดิต / ต้องชำระ หน้า CPOE) → ตรวจเสร็จ → จำหน่าย → ใบยา`, async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      await selectDrug(page, code);
      cart.reason = (await drugBadge(page, /^[A-F] - /).innerText().catch(() => '')).trim();
      const added = await addSelectedDrug(page, code, qty);
      if (added.alert) await answerOrderAlert(page, 'CSH-004');
      const text = norm(await added.row.innerText());
      const m = text.match(/(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s*$/);
      if (m) [cart.unit, cart.total, cart.credit, cart.pay] = m.slice(1).map((x) => Number(x.replace(/,/g, '')));
      await markEvidence(expected(added.row));
      await snapEvidence(page, `CPOE — ${code} ราคา / เครดิต / ต้องชำระ`);
      s.note(`CPOE ${code} ${name}: ${qty} × ${baht(cart.unit)} = ${baht(cart.total)} · เครดิต ${baht(cart.credit)} · ต้องชำระ ${baht(cart.pay)} · เหตุผลยานอกบัญชี "${cart.reason || '-'}"`);
      await sign(page, 'CSH-004');
      await examDone(page, v!);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      rx = await rxStep(s, page, v!.hn, code);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    let drug: ChargeRow | undefined;
    await run.step('1 ราคายานอกบัญชี / Co-pay คำนวณตามสิทธิถูกต้อง (เทียบ CPOE กับหน้าการเงิน — CLM-003 / SBH-4123)', async (s) => {
      await queueStep(s, page, v!.hn, { create: true });
      const rows = await chartStep(s, page, v!, 'Chart item ยานอกบัญชี', { checkDup: [code] });
      drug = rows.find((r) => r.code === code);
      if (!drug) throw new Error(`ค่ายา ${code} ไม่อยู่ใน Chart item`);
      const same = Math.abs(drug.total - cart.total) < 0.01 && Math.abs(drug.credit - cart.credit) < 0.01 && Math.abs(drug.due - cart.pay) < 0.01;
      s.note(`CPOE: รวม ${baht(cart.total)} เครดิต ${baht(cart.credit)} ต้องชำระ ${baht(cart.pay)} | การเงิน: รวม ${baht(drug.total)} เครดิต ${baht(drug.credit)} เบิกได้ ${baht(drug.claim)} เบิกไม่ได้ ${baht(drug.nonClaim)} ต้องชำระ ${baht(drug.due)} · สิทธิ ${drug.coverage}`);
      if (!same) await s.bug(CSH_ISSUES.copayMismatch, `${code} CPOE เครดิต ${baht(cart.credit)} / ต้องชำระ ${baht(cart.pay)} แต่หน้าการเงิน เครดิต ${baht(drug.credit)} / ต้องชำระ ${baht(drug.due)}`, { target: drug.row });
      else s.fixed(CSH_ISSUES.copayMismatch, `${code} ยอดรวม / เครดิต / ต้องชำระ หน้า CPOE ตรงกับหน้าการเงิน (${baht(drug.total)} / ${baht(drug.credit)} / ${baht(drug.due)})`);
      s.provide('chart');
    }, { needs: ['ordered'] });
    await run.step('2 เหตุผลการสั่งยานอกบัญชีแสดงที่หน้าการเงิน', async (s) => {
      await openAccount(page, v!.hn, v!.vn);
      const text = norm(await drug!.row.innerText());
      const letter = cart.reason.match(/^([A-F])/)?.[1];
      await drug!.row.hover();
      await page.waitForTimeout(1_500);
      const tip = norm((await page.locator('.ant-tooltip:visible, .ant-popover:visible').allInnerTexts()).join(' '));
      s.note(`แถวการเงิน: ${text.slice(0, 200)}${tip ? ` · tooltip "${tip.slice(0, 120)}"` : ''}`);
      await markEvidence(expected(drug!.row));
      await snapEvidence(page, `การเงิน — แถว ${code} (เหตุผลยานอกบัญชี)`);
      const shown = (letter && new RegExp(`\\b${letter}\\b|เหตุผล|NED`).test(`${text} ${tip}`)) || (cart.reason && `${text} ${tip}`.includes(cart.reason.slice(4, 20)));
      if (!shown) throw new Error(`หน้าการเงินไม่แสดงเหตุผลยานอกบัญชี "${cart.reason}" (แถว: ${text.slice(0, 120)})`);
    }, { needs: ['chart'] });
    await run.step('3 สร้าง invoice และรับชำระเงิน', async (s) => {
      await openAccount(page, v!.hn, v!.vn);
      if ((await topSummary(page)).due <= 0) await selfPayStep(s, page, v!, code);
      const paid = await payStep(s, page, v!);
      if (paid.receiptId) await receiptStep(s, page, v!, paid.receiptId);
      s.provide('paid');
    }, { needs: ['chart'] });
    await run.step('4 ปิดสิทธิ์ผ่าน EDC / End point', async (s) => {
      await endPointStep(s, page, v!);
    }, { needs: ['paid'] });
    await run.step('เก็บกวาด: จ่ายยา', async (s) => {
      if (rx) await dispenseStep(s, page, v!.hn, rx);
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-005 ค่ายา Refill: เก็บเฉพาะงวดที่จ่ายจริง (${SYSTEM})`, { tag: '@CSH-005' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-005', 'ค่ายา Refill: เก็บเฉพาะงวดที่จ่ายจริง');
  const { run } = c;
  const drug = OPD.refill;
  const now = Number(drug.total) - drug.rounds.reduce((a, b) => a + Number(b), 0);
  let v: NurVisit | undefined;
  let rx: string | undefined;
  try {
    v = await prepare(c, page, 'CSH-005');
    await run.step(`เตรียม: แพทย์สั่ง ${drug.code} ยอด ${drug.total} แบ่ง Refill (ครั้งนี้ ${now} + ${drug.rounds.join(' + ')}) → ตรวจเสร็จ → จำหน่าย → ใบยา`, async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      await addDrug(page, drug.code, drug.total, 'CSH-005');
      const plan = await planRefill(page, drug);
      s.note(`Refill: tooltip "${plan.tooltip}" · ${plan.button}`);
      await sign(page, 'CSH-005 Refill');
      await examDone(page, v!);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      rx = await rxStep(s, page, v!.hn, drug.code);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 เปิดรายการของผู้ป่วยจากคิวการเงิน', async (s) => {
      await queueStep(s, page, v!.hn, { create: true });
      s.provide('queue');
    }, { needs: ['ordered'] });
    await run.step(`2 เรียกเก็บเฉพาะค่ายางวดที่จ่ายจริง (${now}) ไม่ใช่ทั้งแผน (${drug.total})`, async (s) => {
      const rows = await chartStep(s, page, v!, 'Chart item ยา Refill', { checkDup: [drug.code] });
      const r = rows.filter((x) => x.code === drug.code);
      const qty = r.reduce((a, x) => a + x.qty, 0);
      s.note(`${drug.code} ใน Chart item: ${r.map((x) => `${x.qty} × ${baht(x.unit)} = ${baht(x.total)}`).join(' | ') || '-'} (รวมจำนวน ${qty})`);
      if (!r.length) throw new Error(`ค่ายา ${drug.code} ไม่อยู่ใน Chart item`);
      if (qty !== now) await s.bug(CSH_ISSUES.refillAll, `แผน Refill ${drug.total} (ครั้งนี้ ${now}) แต่การเงินเรียกเก็บ ${qty}`, { target: r[0].row });
      else s.fixed(CSH_ISSUES.refillAll, `การเงินเรียกเก็บ ${qty} = งวดที่จ่ายครั้งนี้ (ไม่ใช่ทั้งแผน ${drug.total})`);
      s.provide('chart');
    }, { needs: ['queue'] });
    await run.step('3 สร้าง invoice และรับชำระเงิน', async (s) => {
      await selfPayStep(s, page, v!, drug.code);
      const paid = await payStep(s, page, v!);
      if (paid.receiptId) await receiptStep(s, page, v!, paid.receiptId);
      s.provide('paid');
    }, { needs: ['chart'] });
    await run.step('เก็บกวาด: จ่ายยา + ปิดสิทธิ End Point', async (s) => {
      if (rx) await dispenseStep(s, page, v!.hn, rx);
      await endPointStep(s, page, v!);
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ECG (OPD.procFuture) ฟอร์มบน Prod ไม่ขึ้นราคา / ช่องวันที่ทำไม่เปิด (CSH-006 รอบ 1–4 · 4 ธ.ค.) → ใช้ล้างแผลในช่องปาก (มีราคา 400)
const FUTURE = { code: 'ACT0004775', name: 'ล้างแผลในช่องปาก' };
test(`CSH-006 ค่าหัตถการ: เก็บเฉพาะที่ทำในวันนั้น (${SYSTEM})`, { tag: '@CSH-006' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-006', 'ค่าหัตถการ: เก็บเฉพาะที่ทำในวันนั้น');
  const { run } = c;
  let v: NurVisit | undefined;
  let future = '';
  try {
    v = await prepare(c, page, 'CSH-006');
    await run.step(`เตรียม: แพทย์สั่งหัตถการวันนี้ ${WOUND.code} + หัตถการล่วงหน้าพรุ่งนี้ ${FUTURE.code} (ไม่มียา) → ตรวจเสร็จ → จำหน่าย`, async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      const today = await addProcedure(page, WOUND.code, { location: OPD.procToday.location });
      await sign(page, 'CSH-006');
      s.provide('woundOrdered');
      // ฟอร์มค้างค่าจากรายการก่อน → ช่องวันที่ทำไม่เปิด (CSH-006 4 ธ.ค.) → เปิด CPOE ใหม่ก่อนสั่งหัตถการล่วงหน้า
      await cpoe(page, v!);
      const fut = await addProcedure(page, FUTURE.code, { daysAhead: 1, anyLocation: true });
      future = fut.date;
      await sign(page, 'CSH-006 ล่วงหน้า');
      s.note(`วันนี้ ${WOUND.code} ${WOUND.name} (${today.date}) · ล่วงหน้า ${FUTURE.code} ${FUTURE.name} วันที่ ${future} (ผู้ใช้ให้ปล่อยไว้)`);
      await examDone(page, v!);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || 'ไม่มี'}`);
      s.provide('ordered');
    }, { pre: true, needs: ['ready'] });
    await run.step('ตรวจเพิ่ม: สั่ง Order Activity อย่างเดียว เกิดคิวการเงินไหม (บั๊กเดิม)', async (s) => {
      const auto = await queueStep(s, page, v!.hn, { create: true, bug: CSH_ISSUES.activityNoQueue, why: 'สั่ง Activity อย่างเดียว' });
      if (!auto) s.note('ข้อสรุปทีม (ชีตสรุปแถว 189): ให้ไปรับคิวการเงินที่ Cashier (ออกโดย Cashier) → การเงินกดสร้างคิวแล้ว');
      s.provide('queue');
    }, { needs: ['ordered'] });
    await run.step('เตรียม: ห้องทำแผล เช็คอิน → เสร็จสิ้น (ทำหัตถการวันนี้จริง)', async (s) => {
      await finishWound(s, page, v!);
      s.provide('woundDone');
    }, { pre: true, needs: ['ordered'] });
    await run.step('1 ค่าหัตถการที่ทำภายในวันแสดงใน Chart item', async (s) => {
      const rows = await chartStep(s, page, v!, 'Chart item หัตถการ', { checkOperator: true });
      const w = rows.find((r) => r.code === WOUND.code);
      if (!w) throw new Error(`ค่าหัตถการวันนี้ ${WOUND.code} ไม่แสดงใน Chart item`);
      s.note(`${WOUND.code}: ${w.qty} × ${baht(w.unit)} = ${baht(w.total)} · ${w.status}`);
      run.facts.rows = JSON.stringify(rows.map((r) => r.code));
      s.provide('chart');
    }, { needs: ['queue'] });
    await run.step('2 หัตถการที่สั่งล่วงหน้ายังไม่ถูกเรียกเก็บในวันที่สั่ง (เก็บวันที่ทำจริง = ปล่อยไว้ตรวจพรุ่งนี้)', async (s) => {
      await openAccount(page, v!.hn, v!.vn);
      const { rows, table } = await chargeRows(page);
      const f = rows.find((r) => r.code === FUTURE.code);
      if (f) await s.bug(CSH_ISSUES.futureCharged, `สั่ง ${FUTURE.code} ล่วงหน้าวันที่ ${future} แต่ Chart item วันนี้มีแถว ${baht(f.total)} (${f.status})`, { target: f.row });
      else {
        await markEvidence(expected(table));
        await snapEvidence(page, `Chart item ไม่มีหัตถการล่วงหน้า ${FUTURE.code}`);
        s.note(`วันนี้ไม่มีค่า ${FUTURE.code} ใน Chart item ✓ · "ถูกเก็บในวันที่ทำจริง" ยังไม่ได้ทดสอบ (หัตถการล่วงหน้าวันที่ ${future} ผู้ใช้ให้ปล่อยไว้)`);
      }
      s.provide('future');
    }, { needs: ['chart'] });
    await run.step('ตรวจเพิ่ม: หัตถการราคา 0 บาทแสดงที่หน้าการเงิน (SBH-4129)', async (s) => {
      s.na('ยังไม่ได้เลือกหัตถการราคา 0 บาทบน Prod (ต้องหารหัสหัตถการที่ราคา 0 ก่อน) — ตรวจแยก');
    }, { needs: ['chart'] });
    await run.step('3 สร้าง invoice และรับชำระเงิน', async (s) => {
      await selfPayStep(s, page, v!, WOUND.code);
      const paid = await payStep(s, page, v!);
      if (paid.receiptId) await receiptStep(s, page, v!, paid.receiptId);
      s.provide('paid');
    }, { needs: ['chart'] });
    await run.step('4 ปิดสิทธิ์ผ่าน EDC / End point', async (s) => {
      await endPointStep(s, page, v!);
    }, { needs: ['paid'] });
    await run.step(`เก็บกวาด: หัตถการวันนี้ยังไม่ได้ทำ → ยกเลิก Order ${WOUND.code} ก่อนปิด Visit`, async (s) => {
      if (run.has('woundDone')) return s.note('ทำหัตถการแล้ว ไม่ต้องยกเลิก');
      await cpoe(page, v!);
      s.note(`ยกเลิก ${WOUND.code}: ${(await cancelSentOrder(page, WOUND.code)) ? 'แถวหาย' : 'ยังอยู่'}`);
      await sign(page, 'CSH-006 เก็บกวาด').catch((e: Error) => s.note(`ส่งคำสั่ง: ${e.message.split('\n')[0]}`));
    }, { pre: true, needs: ['woundOrdered'] });
  } finally {
    // ผู้ใช้: หัตถการล่วงหน้าปล่อยไว้ → ปิด Visit ได้ตามปกติ (Order ล่วงหน้าผูกวันพรุ่งนี้)
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-007 รวมค่าใช้จ่ายจากหลายคลินิกในวันเดียว (${SYSTEM})`, { tag: '@CSH-007' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-007', 'รวมค่าใช้จ่ายจากหลายคลินิกในวันเดียว');
  const { run } = c;
  let v: NurVisit | undefined;
  let en2 = '';
  const rxs: string[] = [];
  try {
    v = await prepare(c, page, 'CSH-007');
    await run.step(`เตรียม: คลินิกที่ 1 สั่งยา ${OPD.homeMed.code} + ค่าแพทย์ → ตรวจเสร็จ`, async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      await addDrug(page, OPD.homeMed.code, OPD.homeMed.qty, 'CSH-007');
      await sign(page, 'CSH-007');
      s.note(`คลินิกที่ 1: ${OPD.homeMed.code} × ${OPD.homeMed.qty} · ค่าแพทย์ ${await doctorFee(page)}`);
      await examDone(page, v!);
      s.provide('done1');
    }, { pre: true, needs: ['ready'] });
    await run.step(`เตรียม: คลินิกที่ 2 (${CLINIC2.option}) สั่งยานอกบัญชี ${OPD.ned.code} + ค่าแพทย์ → ตรวจเสร็จ → จำหน่ายทั้ง 2 คลินิก → ใบยา`, async (s) => {
      const add = await addClinic2(page, c.print, v!.hn, v!.vn);
      s.note(`เพิ่มคลินิกที่ 2: ${norm(await add.row.innerText()).slice(0, 120)}`);
      const sc = await scheduleClinic2(page, v!.hn, v!.vn);
      en2 = sc.en;
      run.facts.en2 = en2;
      const v2 = { ...v!, en: en2 };
      await cpoe(page, v2);
      await addDrug(page, OPD.ned.code, OPD.ned.qty, 'CSH-007 คลินิกที่ 2');
      await sign(page, 'CSH-007 คลินิกที่ 2');
      s.note(`คลินิกที่ 2 (${en2}): ${OPD.ned.code} × ${OPD.ned.qty} · ค่าแพทย์ ${await doctorFee(page)}`);
      await emr(page, v2);
      await setVisitStatus(page, 'พร้อมตรวจ');
      await setVisitStatus(page, 'ตรวจเสร็จ');
      s.note(`จำหน่ายคลินิก 1: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      s.note(`จำหน่ายคลินิก 2: ${(await nurseDischarge(s, browser, c, v2 as NurVisit, CLINIC2.name)).join(' / ') || '-'}`);
      for (const code of [OPD.homeMed.code, OPD.ned.code]) {
        const id = await rxStep(s, page, v!.hn, code).catch((e: Error) => (s.note(`ใบยา ${code}: ${e.message.split('\n')[0]}`), undefined));
        if (id) rxs.push(id);
      }
      s.provide('done2');
    }, { pre: true, needs: ['done1'] });
    await run.step('1 เปิดรายการของผู้ป่วยจากคิวการเงิน', async (s) => {
      await queueStep(s, page, v!.hn, { create: true });
      s.provide('queue');
    }, { needs: ['done2'] });
    await run.step('2 Chart item รวมค่าใช้จ่ายจากทุกคลินิก (+ ยอดด้านบนตรงกับตาราง SBH-4229)', async (s) => {
      await openAccount(page, v!.hn, v!.vn);
      const { encounters } = await chargeRows(page);
      const rows = await chartStep(s, page, v!, 'Chart item 2 คลินิก', { checkOperator: true });
      const has = (code: string) => rows.some((r) => r.code === code);
      s.note(`Encounter ในบัญชี: ${encounters.join(' / ')} · ${v!.en} + ${en2}`);
      const miss = [OPD.homeMed.code, OPD.ned.code].filter((x) => !has(x));
      const enMiss = [v!.en, en2].filter((e) => !encounters.some((t) => t.includes(e)));
      if (miss.length || enMiss.length) await s.bug(CSH_ISSUES.multiClinic, `Chart item ขาด ${[...miss, ...enMiss].join(', ')}`, { target: (await chargeRows(page)).table });
      else s.fixed(CSH_ISSUES.multiClinic, `Chart item รวม 2 Encounter (${v!.en} / ${en2}) ครบ`);
      s.provide('chart');
    }, { needs: ['queue'] });
    await run.step('3 สร้าง invoice และรับชำระเงิน', async (s) => {
      await selfPayStep(s, page, v!, OPD.homeMed.code);
      const paid = await payStep(s, page, v!);
      if (paid.receiptId) await receiptStep(s, page, v!, paid.receiptId);
      s.provide('paid');
    }, { needs: ['chart'] });
    await run.step('4 ปิดสิทธิ์ผ่าน EDC / End point', async (s) => {
      await endPointStep(s, page, v!);
    }, { needs: ['paid'] });
    await run.step('เก็บกวาด: จ่ายยา', async (s) => {
      for (const id of rxs) await dispenseStep(s, page, v!.hn, id).catch((e: Error) => s.note(`จ่ายยา ${id}: ${e.message.split('\n')[0]}`));
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-008 Order ที่ยกเลิกต้องไม่ถูกเรียกเก็บ (${SYSTEM})`, { tag: '@CSH-008' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-008', 'Order ที่ยกเลิกต้องไม่ถูกเรียกเก็บ');
  const { run } = c;
  const keep = OPD.homeMed;
  const drop = OPD.ned;
  const newQty = '20';
  let v: NurVisit | undefined;
  let rx: string | undefined;
  try {
    v = await prepare(c, page, 'CSH-008');
    await run.step(`เตรียม: แพทย์สั่งยา ${keep.code} × ${keep.qty} + ${drop.code} × ${drop.qty} → ยกเลิก ${drop.code} → แก้ ${keep.code} เป็น ${newQty}`, async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      await addDrug(page, keep.code, keep.qty, 'CSH-008');
      await addDrug(page, drop.code, drop.qty, 'CSH-008');
      await sign(page, 'CSH-008');
      s.note('ส่งคำสั่งยา 2 ตัวแล้ว');
      s.provide('ordered');
      await cpoe(page, v!);
      s.note(`ยกเลิก ${drop.code}: ${(await cancelSentOrder(page, drop.code)) ? 'แถวหาย' : 'ยังอยู่'}`);
      s.note(`แก้ ${keep.code} → ${newQty}: ${(await editSentDrugQty(page, keep.code, newQty)).slice(0, 160)}`);
      await sign(page, 'CSH-008 ยกเลิก / แก้ไข');
      await markEvidence(expected(cartRow(page, keep.code)));
      await snapEvidence(page, 'CPOE หลังยกเลิก / แก้จำนวน');
      await examDone(page, v!);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      rx = await rxStep(s, page, v!.hn, keep.code);
      s.provide('edited');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 เปิดรายการของผู้ป่วยจากคิวการเงิน', async (s) => {
      await queueStep(s, page, v!.hn, { create: true });
      s.provide('queue');
    }, { needs: ['edited'] });
    await run.step(`2 Chart item ไม่มีรายการที่ยกเลิก (${drop.code}) และยาที่แก้ไขใช้ราคาตามจำนวนล่าสุด (${newQty})`, async (s) => {
      const rows = await chartStep(s, page, v!, 'Chart item หลังยกเลิก / แก้ไข', { checkDup: [keep.code] });
      const d = rows.filter((r) => r.code === drop.code);
      const k = rows.filter((r) => r.code === keep.code);
      const qty = k.reduce((a, r) => a + r.qty, 0);
      const problems: string[] = [];
      if (d.length) problems.push(`ยังมี ${drop.code} ที่ยกเลิก ${d.map((r) => `${r.qty} ${baht(r.total)} ${r.status}`).join(' | ')}`);
      if (qty !== Number(newQty)) problems.push(`${keep.code} คิด ${qty} ไม่ใช่ ${newQty}`);
      if (problems.length) await s.bug(CSH_ISSUES.cancelledCharged, problems.join(' · '), { target: (d[0] ?? k[0])?.row });
      else s.fixed(CSH_ISSUES.cancelledCharged, `ไม่มี ${drop.code} · ${keep.code} คิด ${qty} × ${baht(k[0].unit)} = ${baht(k[0].total)}`);
      s.provide('chart');
    }, { needs: ['queue'] });
    await run.step('3 สร้าง invoice และรับชำระเงิน', async (s) => {
      await selfPayStep(s, page, v!, keep.code);
      const paid = await payStep(s, page, v!);
      if (paid.receiptId) await receiptStep(s, page, v!, paid.receiptId);
      s.provide('paid');
    }, { needs: ['chart'] });
    await run.step('เก็บกวาด: จ่ายยา + ปิดสิทธิ End Point', async (s) => {
      if (rx) await dispenseStep(s, page, v!.hn, rx);
      await endPointStep(s, page, v!);
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-009 ไม่มีค่าใช้จ่ายค้าง (ยกเลิก Visit / Walk in ไม่ได้ตรวจ) (${SYSTEM})`, { tag: '@CSH-009' }, async ({ page }) => {
  const c = await startCase(page, 'CSH-009', 'ไม่มีค่าใช้จ่ายค้าง (ยกเลิก Visit / ไม่มาตามนัด / Walk in ไม่ได้ตรวจ)');
  const { run } = c;
  let a: NurVisit | undefined;
  let b: NurVisit | undefined;
  try {
    await run.step('เตรียม: ผู้ป่วย A เปิด Visit + เช็คอิน แล้วยกเลิก Visit', async (s) => {
      a = await openWalkIn(page, c.authorization(), c.print, 'CSH-009');
      c.open.set(a.vn, a.hn);
      s.note(`A: HN ${a.hn} · VN ${a.vn} · EN ${a.en}`);
      s.note(await scheduleAndCheckIn(page, a));
      const r = await cancelEncounter(page, a, 'ทดสอบ E2E Station-OPD CSH-009 ยกเลิก Visit');
      s.note(`ยกเลิก Encounter ${a.en}: ${r.notice || 'สำเร็จ'}`);
      c.open.delete(a.vn); // ยกเลิกแล้วไม่มีบัญชีการเงิน → ไม่ต้องปิด Visit ท้ายข้อ
      s.provide('a');
    }, { pre: true });
    await run.step('เตรียม: ผู้ป่วย B Walk-in เช็คอิน คัดกรองแล้วไม่ได้พบแพทย์', async (s) => {
      b = await openWalkIn(page, c.authorization(), c.print, 'CSH-009');
      c.open.set(b.vn, b.hn);
      s.note(`B: HN ${b.hn} · VN ${b.vn} · EN ${b.en}`);
      s.note(await scheduleAndCheckIn(page, b));
      s.note(await screenAndReady(page, b, 'CSH-009'));
      s.provide('b');
    }, { pre: true });
    await run.step('1-2 ค้นหาผู้ป่วยที่หน้าการเงิน · Visit ที่ยกเลิก / ไม่ได้ตรวจ ไม่อยู่ในคิวการเงิน', async (s) => {
      const problems: string[] = [];
      for (const [label, v] of [['A ยกเลิก Visit', a], ['B ไม่ได้ตรวจ', b]] as const) {
        if (!v) continue;
        const q = await cashierQueueRow(page, v.hn, 20_000);
        await markEvidence(expected(q.row ?? q.table));
        await snapEvidence(page, `คิวการเงิน — ${label}`);
        s.note(`${label} (HN ${v.hn}): ${q.row ? `อยู่ในคิว ✗ ${q.text.slice(0, 100)}` : 'ไม่อยู่ในคิวการเงิน ✓'}`);
        if (q.row) problems.push(`${label} HN ${v.hn} อยู่ในคิว`);
      }
      s.note('ผู้ป่วยไม่มาตามนัด: ไม่ได้สร้างนัดวันนี้แยก (นัดที่ไม่มาไม่มี Visit → ไม่มีบัญชีการเงิน) — ใช้กรณียกเลิก Visit แทน');
      if (problems.length) await s.bug(CSH_ISSUES.cancelledVisitQueue, problems.join(' · '), { target: main(page) });
    }, { needs: ['b'] });
    await run.step('3 ไม่มีค่าใช้จ่ายค้าง หรือมีเฉพาะค่าธรรมเนียมที่เกิดขึ้นจริง', async (s) => {
      const problems: string[] = [];
      for (const [label, v] of [['A ยกเลิก Visit', a], ['B ไม่ได้ตรวจ', b]] as const) {
        if (!v) continue;
        await page.goto(`/cortex/cashier/patients/${v.hn}/accounts/${v.vn}/charge-items`);
        const none = page.getByText(/ไม่พบบัญชี/).first();
        const hasTable = page.getByText('ราคารวม', { exact: true }).first();
        await expect(none.or(hasTable)).toBeVisible({ timeout: 90_000 });
        if (await none.isVisible().catch(() => false)) {
          await markEvidence(expected(none.locator('xpath=..')));
          await snapEvidence(page, `การเงิน — ${label} (ไม่พบบัญชี)`);
          s.note(`${label} (HN ${v.hn} · ${v.vn}): หน้าการเงินแสดง "ไม่พบข้อมูล · ไม่พบบัญชี" = ไม่มีค่าใช้จ่ายค้าง ✓`);
          continue;
        }
        await openAccount(page, v.hn, v.vn);
        const { rows, table } = await chargeRows(page);
        const top = await topSummary(page);
        await markEvidence(expected(table), expected(top.box));
        await snapEvidence(page, `การเงิน — ${label}`);
        s.note(`${label}: ${rows.length} รายการ ${rows.map((r) => `${r.name.slice(0, 40)} ${baht(r.total)}`).join(' | ') || '-'} · ต้องชำระ ${baht(top.due)}`);
        if (top.due > 0) problems.push(`${label} มียอดต้องชำระ ${baht(top.due)}`);
      }
      if (problems.length) await s.bug(CSH_ISSUES.cancelledVisitQueue, problems.join(' · '), { target: main(page) });
    }, { needs: ['b'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
/** เตรียมผู้ป่วยที่ชำระแล้ว 1 รอบ (ยา PARACETAMOL ไม่ใช้สิทธิ + ค่าแพทย์) — CSH-010 / 011 */
async function preparePaid(c: Case, page: Page, browser: Browser, caseId: string): Promise<{ v?: NurVisit; paid?: Paid; rx?: string }> {
  const out: { v?: NurVisit; paid?: Paid; rx?: string } = {};
  out.v = await prepare(c, page, caseId);
  await c.run.step(`เตรียม: แพทย์สั่งยา ${OPD.homeMed.code} + ค่าแพทย์ → ตรวจเสร็จ → จำหน่าย → ใบยา → ชำระเงินสด (ยาไม่ใช้สิทธิ)`, async (s) => {
    const v = out.v!;
    await openEmr(page, v);
    await saveDxNoteRetry(page);
    await cpoe(page, v);
    await addDrug(page, OPD.homeMed.code, OPD.homeMed.qty, caseId);
    await sign(page, caseId);
    s.note(`ค่าแพทย์ ${await doctorFee(page)}`);
    await examDone(page, v);
    s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v)).join(' / ') || '-'}`);
    out.rx = await rxStep(s, page, v.hn, OPD.homeMed.code);
    await queueStep(s, page, v.hn, { create: true });
    await selfPayStep(s, page, v, OPD.homeMed.code);
    out.paid = await payStep(s, page, v);
    if (!out.paid.receiptId) throw new Error('ชำระแล้วไม่ได้เลขใบเสร็จ');
    s.provide('paid');
  }, { pre: true, needs: ['ready'] });
  return out;
}

test(`CSH-010 ยกเลิกใบเสร็จ และออกใบเสร็จใหม่ (${SYSTEM})`, { tag: '@CSH-010' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-010', 'ยกเลิกใบเสร็จ และออกใบเสร็จใหม่');
  const { run } = c;
  let p: Awaited<ReturnType<typeof preparePaid>> = {};
  try {
    p = await preparePaid(c, page, browser, 'CSH-010');
    const v = () => p.v!;
    await run.step('1 ค้นหาใบเสร็จที่ต้องการยกเลิก', async (s) => {
      const reps = await receiptRows(page, v().hn, v().vn);
      const row = reps.table.getByRole('row').filter({ hasText: p.paid!.receiptId }).first();
      await markEvidence(expected(row));
      await snapEvidence(page, `แท็บ ใบเสร็จ — ${p.paid!.receiptId}`);
      s.note(`ใบเสร็จ: ${reps.rows.join(' | ').slice(0, 200)}`);
      if (!(await receiptStep(s, page, v(), p.paid!.receiptId))) throw new Error('เปิดหน้าใบเสร็จไม่ได้');
      s.provide('found');
    }, { needs: ['paid'] });
    await run.step('2 กดยกเลิกใบเสร็จ ระบุเหตุผล แล้วกดยืนยัน', async (s) => {
      const r = await cancelReceipt(page, 'receipt', /แก้ไขข้อมูลการคิดเงิน/, 'ทดสอบ E2E Station-OPD CSH-010 ยกเลิกใบเสร็จ');
      s.note(`เหตุผลให้เลือก: ${r.reasons.join(' / ')} · เลือก "แก้ไขข้อมูลการคิดเงิน" · หน้าต่าง: ${r.dialogText.slice(0, 160)}`);
      s.provide('cancelled');
    }, { needs: ['found'] });
    await run.step('3 สถานะใบเสร็จเป็น ยกเลิก และยอดค้างชำระกลับมา', async (s) => {
      const reps = await receiptRows(page, v().hn, v().vn);
      const row = reps.table.getByRole('row').filter({ hasText: p.paid!.receiptId }).first();
      const rowText = norm(await row.innerText());
      await markEvidence(expected(row));
      await snapEvidence(page, 'ใบเสร็จหลังยกเลิก');
      s.note(`ใบเสร็จ: ${rowText.slice(0, 160)}`);
      const inv = await invoiceRows(page, v().hn, v().vn);
      s.note(`ใบแจ้งหนี้: ${inv.rows.join(' | ').slice(0, 200)}`);
      await openAccount(page, v().hn, v().vn);
      const top = await topSummary(page);
      const { rows } = await chargeRows(page);
      const drug = rows.find((r) => r.code === OPD.homeMed.code);
      s.note(`หลังยกเลิกใบเสร็จ: ยอดต้องชำระด้านบน ${baht(top.due)} · แถวยา ${drug?.status ?? '-'} ต้องชำระ ${drug ? baht(drug.due) : '-'}`);
      const cancelled = /ยกเลิก/.test(rowText);
      // ยอดด้านบนอย่างเดียวไม่พอ (รวมรายการที่ออกใบแจ้งหนี้แล้วด้วย — SBH-4229) → ต้องมีแถวรอชำระ หรือปุ่มสร้างใบแจ้งหนี้กดได้
      const canInvoice = await main(page).getByRole('button', { name: /สร้างใบแจ้งหนี้ทั้งหมด/ }).isEnabled().catch(() => false);
      const invPaid = inv.rows.some((r) => r.includes(p.paid!.invoiceId) && /ชำระแล้ว/.test(r));
      s.note(`ปุ่มสร้างใบแจ้งหนี้ทั้งหมด ${canInvoice ? 'กดได้' : 'กดไม่ได้'} · ใบแจ้งหนี้ ${p.paid!.invoiceId} ${invPaid ? 'ยัง ชำระแล้ว' : 'ไม่ใช่ ชำระแล้ว'} · แถวในตาราง ${rows.length}`);
      const back = (top.due > 0 && canInvoice) || /รอชำระ/.test(drug?.status ?? '');
      if (!cancelled) throw new Error(`สถานะใบเสร็จไม่เป็น ยกเลิก: ${rowText.slice(0, 120)}`);
      if (!back) await s.bug(CSH_ISSUES.receiptCancel, `ยกเลิกใบเสร็จ ${p.paid!.receiptId} แล้ว ใบเสร็จเป็น ยกเลิก แต่ใบแจ้งหนี้ยัง ${invPaid ? 'ชำระแล้ว' : '-'} · ด้านบนต้องชำระ ${baht(top.due)} แต่ตารางรายการ ${rows.length ? 'ไม่มีแถวรอชำระ' : 'ว่าง'} และปุ่มสร้างใบแจ้งหนี้ทั้งหมดกดไม่ได้ (ออกใบเสร็จใหม่ไม่ได้)`, { target: top.box });
      else s.fixed(CSH_ISSUES.receiptCancel, `ยอดค้างชำระกลับมา ${baht(top.due)}`);
      s.provide('checked');
    }, { needs: ['cancelled'] });
    await run.step('4 แก้ไข Chart item / ส่วนลด แล้วสร้าง invoice ใหม่และรับชำระเงิน', async (s) => {
      await openAccount(page, v().hn, v().vn);
      let top = await topSummary(page);
      const createAll = main(page).getByRole('button', { name: /สร้างใบแจ้งหนี้ทั้งหมด/ });
      const canInvoice = await createAll.isEnabled().catch(() => false);
      if (top.due <= 0 || !canInvoice) {
        // ยกเลิกใบเสร็จแล้ว ด้านบนขึ้นยอดต้องชำระ แต่ตารางว่าง + ปุ่มสร้างใบแจ้งหนี้กดไม่ได้ (ใบแจ้งหนี้ยัง ชำระแล้ว · 4 ธ.ค.)
        // → ใช้ ยกเลิกใบแจ้งหนี้ / คืนเงิน เพื่อปลดรายการกลับเป็นรอชำระ (ทางเดียวที่ออกใบเสร็จใหม่ได้)
        await markEvidence(expected(top.box), expected(createAll));
        await snapEvidence(page, `หลังยกเลิกใบเสร็จ — ต้องชำระ ${baht(top.due)} แต่สร้างใบแจ้งหนี้ไม่ได้`);
        s.note(`หลังยกเลิกใบเสร็จ: ด้านบนต้องชำระ ${baht(top.due)} · ปุ่มสร้างใบแจ้งหนี้ทั้งหมด ${canInvoice ? 'กดได้' : 'กดไม่ได้'} → ต้องยกเลิกใบแจ้งหนี้ / คืนเงินก่อน`);
        const r = await cancelInvoiceRefund(page, v().hn, v().vn, p.paid!.invoiceId);
        s.note(`ยอดไม่กลับ → ยกเลิกใบแจ้งหนี้ / คืนเงิน ${p.paid!.invoiceId}: ${r.status} · หน้าต่าง "${r.before.slice(0, 120)}"`);
        await openAccount(page, v().hn, v().vn);
        top = await topSummary(page);
      }
      const { rows } = await chargeRows(page);
      const drug = rows.find((r) => r.code === OPD.homeMed.code);
      if (drug) {
        const qty = drug.row.locator('td').nth(3).locator('input').first();
        if (await qty.isEditable().catch(() => false)) {
          await qty.fill('5');
          await page.keyboard.press('Tab');
          await markEvidence(expected(qty));
          await snapEvidence(page, `ก่อนกด — บันทึก (แก้จำนวน ${OPD.homeMed.code} เป็น 5)`);
          await main(page).getByRole('button', { name: 'บันทึก', exact: true }).last().click();
          await page.waitForTimeout(4_000);
          s.note(`แก้จำนวน ${OPD.homeMed.code} ใน Chart item เป็น 5`);
        } else s.note('ช่องจำนวนแก้ไม่ได้ — ไม่แก้ Chart item');
      }
      const paid = await payStep(s, page, v());
      run.facts.newReceipt = paid.receiptId;
      if (!paid.receiptId) throw new Error('ชำระใหม่แล้วไม่ได้ใบเสร็จ');
      p.paid = { ...p.paid!, ...{ newReceipt: paid.receiptId } } as Paid;
      s.provide('repaid');
      run.facts.newAmount = String(paid.amount);
    }, { needs: ['checked'] });
    await run.step('5 ออกใบเสร็จเลขที่ใหม่ และยอดถูกต้อง', async (s) => {
      const reps = await receiptRows(page, v().hn, v().vn);
      await markEvidence(expected(reps.table));
      await snapEvidence(page, 'ใบเสร็จเดิม (ยกเลิก) + ใบเสร็จใหม่');
      s.note(`ใบเสร็จ: ${reps.rows.join(' | ').slice(0, 300)}`);
      const fresh = String(run.facts.newReceipt);
      if (fresh === p.paid!.receiptId) throw new Error('ใบเสร็จใหม่ใช้เลขเดิม');
      await receiptStep(s, page, v(), fresh);
      s.note(`ใบเสร็จใหม่ ${fresh} (เดิม ${p.paid!.receiptId}) · ยอด ${run.facts.newAmount}`);
    }, { needs: ['repaid'] });
    await run.step('เก็บกวาด: จ่ายยา + ปิดสิทธิ End Point', async (s) => {
      if (p.rx) await dispenseStep(s, page, v().hn, p.rx).catch((e: Error) => s.note(`จ่ายยา: ${e.message.split('\n')[0]}`));
      await endPointStep(s, page, v());
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-011 คืนเงินคนไข้ (Refund) (${SYSTEM})`, { tag: '@CSH-011' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CSH-011', 'คืนเงินคนไข้ (Refund)');
  const { run } = c;
  let p: Awaited<ReturnType<typeof preparePaid>> = {};
  let refund = { before: '', after: '', status: 0, body: '' };
  try {
    p = await preparePaid(c, page, browser, 'CSH-011');
    const v = () => p.v!;
    await run.step('1 ทำรายการคืนเงิน (ยกเลิกใบแจ้งหนี้ / คืนเงิน)', async (s) => {
      if (!(await receiptStep(s, page, v(), p.paid!.receiptId))) s.note('หน้าใบเสร็จเปิดไม่ได้');
      // ใบแจ้งหนี้ที่ชำระแล้ว ปุ่ม ยกเลิก กดไม่ได้จนกว่าจะยกเลิกใบเสร็จก่อน (CSH-011 4 ธ.ค.) → ยกเลิกใบเสร็จ แล้วค่อย ยกเลิกใบแจ้งหนี้ / คืนเงิน
      const rc = await cancelReceipt(page, 'receipt', /ผู้ป่วยร้องขอยกเลิก/, 'ทดสอบ E2E Station-OPD CSH-011 คืนเงิน');
      s.note(`ยกเลิกใบเสร็จ ${p.paid!.receiptId} ก่อน (ปุ่มยกเลิกใบแจ้งหนี้กดไม่ได้ถ้ายังมีใบเสร็จ) · เหตุผล ผู้ป่วยร้องขอยกเลิก · ${rc.dialogText.slice(0, 100)}`);
      const r = await cancelInvoiceRefund(page, v().hn, v().vn, p.paid!.invoiceId);
      refund = r;
      s.note(`ยกเลิกใบแจ้งหนี้ / คืนเงิน ${p.paid!.invoiceId} → ${r.status} · หน้าต่างก่อนยืนยัน: "${r.before.slice(0, 200)}" · หลัง: "${r.after.slice(0, 200)}"`);
      const issues: string[] = [];
      if (/ไม่ทราบสถานะ/.test(`${r.before} ${r.after}`)) issues.push('สถานะ "ไม่ทราบสถานะ"');
      const uuid = `${r.before} ${r.after}`.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/)?.[0];
      if (uuid) issues.push(`ผู้ดำเนินการเป็น uuid ${uuid}`);
      if (issues.length) await s.bug(CSH_ISSUES.cancelDialog, `หน้าต่างยกเลิกใบแจ้งหนี้ / คืนเงิน ${issues.join(' · ')}`, { target: r.dialog });
      if (r.status >= 300) throw new Error(`คืนเงินไม่สำเร็จ ${r.status} ${r.body.slice(0, 160)}`);
      s.provide('refunded');
    }, { needs: ['paid'] });
    await run.step('2 ยอดคืนเงินตรงกับรายการที่คืน', async (s) => {
      const h = await paymentHistory(page, v().hn, v().vn, p.paid!.invoiceId);
      await markEvidence(expected(h.table));
      await snapEvidence(page, 'ประวัติการชำระเงิน — คืนเงิน');
      s.note(`ประวัติการชำระเงิน: ${h.rows.join(' | ').slice(0, 300)}`);
      const amt = baht(p.paid!.amount);
      if (!h.rows.some((r) => r.includes(amt.replace(/\B(?=(\d{3})+(?!\d))/g, ',')) || r.includes(amt))) throw new Error(`ประวัติไม่พบยอดคืน ${amt}`);
      if (!h.rows.some((r) => /คืน|เงินสด/.test(r))) throw new Error('ประวัติการชำระเงินไม่แสดงวิธีคืนเงิน');
      s.note(`ยอดที่ชำระ / คืน ${amt} · รายการกลับเป็น รอชำระ (ตรวจด้านล่าง)`);
      await openAccount(page, v().hn, v().vn);
      const { rows, table } = await chargeRows(page);
      await markEvidence(expected(table));
      await snapEvidence(page, 'Chart item หลังคืนเงิน');
      s.note(`Chart item หลังคืนเงิน: ${rows.map((r) => `${r.code} ${r.status} ${baht(r.due)}`).join(' | ')}`);
    }, { needs: ['refunded'] });
    await run.step('3 เลือกช่องทางการคืนเงิน และพิมพ์เอกสารคืนเงิน', async (s) => {
      s.note(`ช่องทางคืนเงิน: ${/cash|เงินสด/i.test(`${refund.before} ${refund.body}`) ? 'เงินสด' : refund.before.slice(0, 80)}`);
      const credit = await page.goto(`/cortex/cashier/patients/${v().hn}/accounts/${v().vn}/credit-notes`).then(() => true, () => false);
      const t = norm(await main(page).innerText().catch(() => ''));
      await snapEvidence(page, 'แท็บ ใบลดหนี้ [F6]');
      s.note(`แท็บ ใบลดหนี้: ${credit ? t.slice(0, 200) : 'เปิดไม่ได้'}`);
      const printBtn = main(page).getByRole('button', { name: /พิมพ์.*คืนเงิน|พิมพ์ใบคืนเงิน|พิมพ์ใบลดหนี้/ });
      if (!(await printBtn.count())) await s.bug(CSH_ISSUES.refundDoc, 'คืนเงิน (ยกเลิกใบแจ้งหนี้ / คืนเงิน) แล้วไม่มีเอกสารคืนเงิน / ใบลดหนี้ให้พิมพ์ (แท็บใบลดหนี้ไม่มีรายการ · หน้าต่างคืนเงินไม่มีปุ่มพิมพ์)', { target: main(page) });
      else s.fixed(CSH_ISSUES.refundDoc, 'มีปุ่มพิมพ์เอกสารคืนเงิน');
    }, { needs: ['refunded'] });
    await run.step('4 ยอดสรุปของรอบการเงิน (จัดการรอบ) ถูกต้อง', async (s) => {
      s.na('ผู้ใช้เลือก 4 ธ.ค. "ไม่ปิดรอบ ลงว่ายังไม่ได้ทดสอบ" (ประวัติรอบสรุปเฉพาะรอบที่ปิดแล้ว — การปิดรอบ user1 กระทบงานการเงินจริง)');
    }, { needs: ['refunded'] });
    await run.step('เก็บกวาด: ชำระใหม่ + จ่ายยา + ปิดสิทธิ End Point', async (s) => {
      await openAccount(page, v().hn, v().vn);
      if ((await topSummary(page)).due > 0) await payStep(s, page, v());
      if (p.rx) await dispenseStep(s, page, v().hn, p.rx).catch((e: Error) => s.note(`จ่ายยา: ${e.message.split('\n')[0]}`));
      await endPointStep(s, page, v());
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CSH-012 ย้ายค่าใช้จ่ายจาก OPD ไป IPD (Admit) (${SYSTEM})`, { tag: '@CSH-012' }, async ({ page }) => {
  const c = await startCase(page, 'CSH-012', 'ย้ายค่าใช้จ่ายจาก OPD ไป IPD (Admit)');
  const { run } = c;
  let v: NurVisit | undefined;
  let admitId = 0;
  let an = '';
  let rx: string | undefined;
  try {
    v = await prepare(c, page, 'CSH-012');
    await run.step(`เตรียม: แพทย์สั่งยา ${OPD.homeMed.code} + ค่าแพทย์ + ส่ง Admit → สร้าง AN (Admission Center)`, async (s) => {
      await openEmr(page, v!);
      await saveDxNoteRetry(page);
      await cpoe(page, v!);
      await addDrug(page, OPD.homeMed.code, OPD.homeMed.qty, 'CSH-012');
      await sign(page, 'CSH-012');
      s.note(`ค่าแพทย์ ${await doctorFee(page)}`);
      // ค่าใช้จ่าย OPD ต้องเกิดก่อน Admit (รอบ 1 HN 6905844: ไม่ตรวจเสร็จ / ไม่สร้างใบยา → Chart item OPD 0 แถว → ไม่มีแถวรอย้าย)
      await examDone(page, v!);
      rx = await rxStep(s, page, v!.hn, OPD.homeMed.code).catch((e: Error) => (s.note(`ใบยา: ${e.message.split('\n')[0]}`), undefined));
      await openEmr(page, v!); // หลังสร้างใบยาอยู่หน้าห้องยา → กลับ EMR ก่อนเปิดเมนู สร้าง Admit Order
      const req = await createOpdAdmitRequest(page, c.authorization, v!.en);
      admitId = req.id;
      s.note(`ส่ง Admit #${req.id} สถานะ ${req.status} หอ ${req.ward}`);
      s.provide('admitReq');
      const cov = await openCreateAn(page, v!.hn);
      s.note(`หน้าสร้าง AN: สิทธิ "${cov.coverage}"`);
      if (!/UC|H03/.test(cov.coverage)) await s.bug(CSH_ISSUES.admitCoverage, `สร้าง AN สิทธิตั้งต้นเป็น "${cov.coverage}" ไม่ใช่สิทธิ UC ของ OPD`, { target: cov.coverageRow });
      else s.fixed(CSH_ISSUES.admitCoverage, `สร้าง AN สิทธิตั้งต้นเป็น "${cov.coverage}"`);
      const made = await submitCreateAn(page, { opdCharges: process.env.CSH012_OPD !== '0' });
      s.note(`ช่อง มีค่าใช้จ่าย OPD: ${process.env.CSH012_OPD !== '0' ? 'ติ๊ก' : 'ไม่ติ๊ก'}`);
      an = made.an;
      run.facts.an = an;
      s.note(`สร้าง AN ${an} เตียง ${made.bed || '-'} · ${made.toast.slice(0, 100)}`);
      s.provide('an');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 เปิดรายการของ Visit OPD และตรวจสอบ Chart item ที่เกิดขึ้นก่อน Admit', async (s) => {
      await chartStep(s, page, v!, 'Chart item OPD ก่อนย้าย');
      s.provide('chart');
    }, { needs: ['an'] });
    let before: string[] = [];
    await run.step('2 เลือกรายการที่ต้องย้าย แล้วทำรายการย้ายไปยัง AN', async (s) => {
      const r = await admitTransferRow(page, v!.vn);
      if (!r.row) {
        await markEvidence(expected(r.table));
        await snapEvidence(page, 'รายการรอย้ายค่าใช้จ่ายผู้ป่วย Admit — ไม่พบ VN');
        throw new Error(`รายการรอย้ายค่าใช้จ่ายผู้ป่วย Admit ไม่มี VN ${v!.vn} (AN ${an})`);
      }
      await markEvidence(expected(r.row));
      await snapEvidence(page, 'รายการรอย้ายค่าใช้จ่ายผู้ป่วย Admit');
      s.note(`แถว: ${r.text.slice(0, 200)}`);
      await r.row.click();
      await page.waitForTimeout(6_000);
      await main(page).getByRole('tab', { name: 'รายการ [F2]' }).click().catch(() => undefined);
      const cr = await chargeRows(page);
      before = cr.rows.map((x) => x.code || x.name.slice(0, 20));
      s.note(`รายการก่อนย้าย: ${cr.rows.map((x) => `${x.name.slice(0, 40)} ${x.total}`).join(' · ')}`);
      const t = await transferChargesToAn(page, an);
      s.note(`หน้าต่างย้าย: ${t.dialogText.slice(0, 400)}`);
      s.note(`ผล: HTTP ${t.status} ${t.body.slice(0, 200)} · แจ้งเตือน "${t.toast}"`);
      if (t.status >= 400) throw new Error(`ย้ายรายการไม่สำเร็จ HTTP ${t.status} ${t.body.slice(0, 200)}`);
      s.provide('moved');
    }, { needs: ['chart'] });
    await run.step('3 ตรวจสอบว่ารายการหายจากฝั่ง OPD และไปปรากฏที่ฝั่ง IPD', async (s) => {
      await openAccount(page, v!.hn, v!.vn);
      const opd = await chargeRows(page);
      const left = opd.rows.filter((x) => before.includes(x.code || x.name.slice(0, 20)));
      s.note(`ฝั่ง OPD หลังย้าย: ${opd.rows.map((x) => `${x.name.slice(0, 40)} ${x.status}`).join(' · ') || 'ไม่มีรายการ'}`);
      await markEvidence(expected(opd.table));
      await snapEvidence(page, `ฝั่ง OPD ${v!.vn} หลังย้าย`);
      await gotoCashierAccount(page, v!.hn, an);
      await page.waitForTimeout(5_000);
      await main(page).getByRole('tab', { name: 'รายการ [F2]' }).click().catch(() => undefined);
      const ipd = await chargeRows(page);
      s.note(`ฝั่ง IPD AN ${an}: ${ipd.rows.map((x) => `${x.name.slice(0, 40)} ${x.total}`).join(' · ') || 'ไม่มีรายการ'}`);
      await markEvidence(expected(ipd.table));
      await snapEvidence(page, `ฝั่ง IPD AN ${an} หลังย้าย`);
      const arrived = before.filter((c) => ipd.rows.some((x) => (x.code || x.name.slice(0, 20)) === c));
      if (left.length) throw new Error(`รายการยังค้างฝั่ง OPD: ${left.map((x) => x.name.slice(0, 40)).join(', ')}`);
      if (arrived.length < before.length) throw new Error(`ฝั่ง IPD มีแค่ ${arrived.join(', ') || '-'} จาก ${before.join(', ')}`);
      run.facts.ipdTotal = String(sumRows(ipd.rows).total);
      s.provide('checked');
    }, { needs: ['moved'] });
    await run.step('4 ตรวจสอบยอดค้างชำระฝั่ง OPD หลังย้าย และไม่มีการเรียกเก็บซ้ำทั้ง 2 ฝั่ง', async (s) => {
      await openAccount(page, v!.hn, v!.vn);
      const top = await topSummary(page);
      s.note(`OPD ด้านบน: ${top.text.slice(0, 200)}`);
      await markEvidence(expected(top.box));
      await snapEvidence(page, `ยอดฝั่ง OPD หลังย้าย`);
      if (top.total > 0) throw new Error(`ฝั่ง OPD ยังมีราคารวม ${top.total} หลังย้ายครบ (เรียกเก็บซ้ำ)`);
      await gotoCashierAccount(page, v!.hn, an);
      await page.waitForTimeout(5_000);
      const ipdTop = await topSummary(page);
      s.note(`IPD ด้านบน: ${ipdTop.text.slice(0, 200)} · ผลรวมรายการที่ย้าย ${run.facts.ipdTotal}`);
      await markEvidence(expected(ipdTop.box));
      await snapEvidence(page, `ยอดฝั่ง IPD AN ${an}`);
    }, { needs: ['checked'] });
    await run.step('เก็บกวาด: จ่ายยา OPD', async (s) => {
      if (rx) await dispenseStep(s, page, v!.hn, rx).catch((e: Error) => s.note(`จ่ายยา: ${e.message.split('\n')[0]}`));
    }, { pre: true, needs: ['an'] });
    await run.step('เก็บกวาด: IPD เพิ่มผู้ป่วยลงเตียง SBHAUTO', async (s) => {
      const bed = await putToBed(page, v!, 'หออายุรกรรม ชาย', (t, d) => s.note(`${t}: ${d}`));
      s.note(`ลงเตียง ${bed}`);
      s.provide('bedded');
    }, { pre: true, needs: ['an'] });
    await run.step('เก็บกวาด: IPD จำหน่ายผู้ป่วย (คืนเตียง)', async (s) => {
      s.note(await ipdDischarge(page, v!.hn, 'หออายุรกรรม ชาย'));
    }, { pre: true, needs: ['bedded'] });
  } finally {
    if (admitId && !an) await cancelAdmitApi(page, c.authorization, admitId).catch(() => undefined);
    await finishCase(page, c);
  }
});

