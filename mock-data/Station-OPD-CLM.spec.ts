import * as fs from 'node:fs';
import type { Browser, Locator, Page } from '@playwright/test';
import { closeCoverageWithEndpoint, closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../helpers/functions/cashier';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { finishVideo } from '../helpers/functions/fixtures';
import { capturePrintJobs } from '../helpers/functions/print-capture';
import { BizSim, type StepCtx } from './bizsim';
import { OPD, addSelectedDrug, answerOrderAlert, createPrescriptionAt, dispensePrescription, gotoEmr, openCpoe, openNurseWindow, saveDischarge, saveDoctorFee, selectDrug, setVisitStatus, signOrders, type PrintCapture } from './bizsim-opd';
import { expect, test } from './fixtures';
import { CLM_ISSUES, claimListRow, closeCsManual, closeRowButton, coverageInfo, coverageRow, openWalkInWith, tryCloseVisit, waitClaims, type ClaimApi } from './station-clm';
import { chargeRows, openAccount, topSummary, type ChargeRow } from './station-csh';
import { CLINIC1, afterExamRow, clickDischarge, printQueueTickets } from './station-dc';
import { saveDxNoteRetry, screenAndReady } from './station-dx';
import { norm, openEmr, scheduleAndCheckIn, type NurVisit } from './station-nur';
import { closeRegVisit } from './station-reg';
import { SYSTEM } from './uat-er';

// หมวด CLM (เบิกจ่ายตามสิทธิ 10 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 8 ธ.ค. 2026
// ผู้ใช้อนุญาต (8 ธ.ค.): ผู้ป่วย UAT ใหม่ต่อข้อ "UAT BIZSIM-CLM-00x" · ปิดสิทธิด้วยเลขสุ่ม (UC End Point · ข้าราชการ กรอก Approval Code เอง — ห้ามขอจากกรมบัญชีกลางจริง) ·
// แก้รายการเบิก / ตั้งลูกหนี้ / Export E-Claim เฉพาะเคลมของผู้ป่วยที่สร้างวันนี้ · **ห้ามกด ส่ง FDH** · CLM-010 ลงยังไม่ได้ทดสอบ
// ผู้ป่วย UC: CLM-001 (ยา + ค่าแพทย์) · CLM-002 (ค่าแพทย์อย่างเดียว) · CLM-003 (+CLM-004 ต่อเนื่อง: ยาในบัญชี + ยานอกบัญชีเหตุผล F)
// CLM-005 H20 ข้าราชการ · CLM-006 H12 ประกันสังคม ต้นสังกัด · CLM-007 H32 คู่สัญญา
// รันทีละข้อ เปิดจอ:
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-CLM --headed --grep "@CLM-001" --project=chrome --no-deps --output=.cache/run-clm

const main = (page: Page) => page.getByRole('main');
const baht = (n: number) => n.toFixed(2);
const LAST = '.cache/clm-last.json';
const COV = { uc: 'H03 - สิทธิ UC', cs: 'H20 - ข้าราชการ', sso: 'H12 - ประกันสังคม ต้นสังกัด', contract: 'H32 - คู่สัญญา' };

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(90 * 60_000);
  const run = new BizSim(caseId, title, page);
  const authorization = trackAuthorization(page);
  const print: PrintCapture = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  const open = new Map<string, string>();
  const h: { nw?: { nurse: Page; print: PrintCapture } } = {};
  return { run, authorization, print, open, h };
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

/** เตรียม: ผู้ป่วยใหม่ + Visit Walk-in ด้วยสิทธิที่กำหนด + ลงตาราง + เช็คอิน + คัดกรอง / พร้อมตรวจ */
async function prepare(c: Case, page: Page, caseId: string, coverage: string): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step(`เตรียม: ผู้ป่วยใหม่ + Visit สิทธิ ${coverage} + ลงตาราง + เช็คอิน`, async (s) => {
    const w = await openWalkInWith(page, c.authorization(), c.print, caseId, coverage, coverage.startsWith('H32') ? { search: 'บริษัท' } : undefined, coverage.startsWith('H32') && process.env.CLM007_ONLY === '1');
    v = w;
    if (w.debtorName) { c.run.facts.debtor = w.debtorName; s.note(`ลูกหนี้ (บังคับเลือก · ผู้ใช้ให้เลือกบริษัทแรก): ${w.debtorName}`); }
    c.open.set(w.vn, w.hn);
    Object.assign(c.run.facts, { hn: w.hn, vn: w.vn, en: w.en, name: `${w.patient.firstName} ${w.patient.familyName}`, coverage });
    s.note(`HN ${w.hn} · VN ${w.vn} · EN ${w.en} · สิทธิตอนเปิด Visit: ${w.coverageRows.join(' | ') || '-'}`);
    s.note(await scheduleAndCheckIn(page, w));
    s.provide('visit');
  }, { pre: true });
  await c.run.step('เตรียม: คัดกรอง (V/S) + สถานะ พร้อมตรวจ', async (s) => {
    s.note(await screenAndReady(page, v!, caseId));
    s.provide('ready');
  }, { pre: true, needs: ['visit'] });
  return v;
}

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
  // แผงคำสั่งการรักษาบน Prod โหลดค้างเป็นบางครั้ง (CLM-005 8 ธ.ค.) → เปิด EMR ใหม่แล้วลองอีกครั้ง
  await openCpoe(page).catch(async () => {
    await emr(page, v);
    await openCpoe(page);
  });
  await page.mouse.move(400, 600);
  await page.waitForTimeout(2_000);
}

async function sign(page: Page, reason: string) {
  await page.mouse.move(400, 600);
  const r = await signOrders(page, reason);
  expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
}

interface Cart { code: string; unit: number; total: number; credit: number; pay: number; reason: string; row?: Locator }

/** สั่งยา 1 ตัว (ยานอกบัญชีเลือกเหตุผล F ได้) → ยอดในตะกร้า รวม / เครดิต / ต้องชำระ */
async function addDrug(page: Page, code: string, qty: string, why: string, reasonF = false): Promise<Cart> {
  await selectDrug(page, code);
  let reason = '';
  if (reasonF) {
    const box = main(page).locator('.ant-form-item').filter({ has: page.locator('label', { hasText: /^เหตุผล$/ }) }).first();
    await expect(box, `${code} ต้องเป็นยานอกบัญชี (มีช่องเหตุผล)`).toBeVisible({ timeout: 20_000 });
    await box.locator('.ant-select').first().click();
    await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: /^F/ }).first().click();
    await expect(box, 'เหตุผลยานอกบัญชีต้องเป็น F').toContainText(/F - /);
    reason = norm(await box.innerText()).replace(/^เหตุผล\s*/, '');
  }
  const added = await addSelectedDrug(page, code, qty);
  if (added.alert) await answerOrderAlert(page, why);
  const text = norm(await added.row.innerText());
  const m = text.match(/(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})\s*$/);
  const [unit, total, credit, pay] = m ? m.slice(1).map((x) => Number(x.replace(/,/g, ''))) : [NaN, NaN, NaN, NaN];
  return { code, unit, total, credit, pay, reason, row: added.row };
}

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

/** แพทย์: OPD Note (Dx) → CPOE สั่งยา → ส่งคำสั่ง → ค่าแพทย์ → ตรวจเสร็จ */
async function doctorOrders(page: Page, v: NurVisit, why: string, drugs: { code: string; qty: string; reasonF?: boolean }[], snap = false): Promise<Cart[]> {
  if (!resumeNoteSaved) {
    await openEmr(page, v);
    await saveDxNoteRetry(page);
  }
  await cpoe(page, v);
  const carts: Cart[] = [];
  for (const d of drugs) carts.push(await addDrug(page, d.code, d.qty, why, d.reasonF));
  if (snap && carts.length) {
    await markEvidence(...carts.map((c) => expected(c.row!)));
    await snapEvidence(page, 'CPOE — ราคา / เครดิต / ต้องชำระ');
  }
  if (drugs.length) await sign(page, why);
  await doctorFee(page);
  await emr(page, v);
  await setVisitStatus(page, 'ตรวจเสร็จ');
  return carts;
}

async function nurseDischarge(s: StepCtx, browser: Browser, c: Case, v: NurVisit): Promise<string[]> {
  c.h.nw ??= await openNurseWindow(browser);
  const nurse = c.h.nw.nurse;
  s.shotsOn(nurse);
  const row = await afterExamRow(nurse, v.hn, CLINIC1.name);
  await clickDischarge(nurse, row);
  const tickets = await printQueueTickets(nurse, c.h.nw.print);
  await saveDischarge(nurse);
  s.shotsOn(c.run.page);
  return tickets.map((t) => t.row);
}

/** ตาราง Chart item ที่การเงิน → note + ภาพ */
async function chartStep(s: StepCtx, page: Page, v: { hn: string; vn: string }, label: string): Promise<{ rows: ChargeRow[]; top: Awaited<ReturnType<typeof topSummary>> }> {
  await openAccount(page, v.hn, v.vn);
  const { rows, table } = await chargeRows(page);
  s.note(`${label}: ${rows.length} รายการ`);
  for (const r of rows) s.note(`  ${r.name.slice(0, 60)} · ${r.qty} × ${baht(r.unit)} = ${baht(r.total)} · เครดิต ${baht(r.credit)} · เบิกได้ ${baht(r.claim)} · เบิกไม่ได้ ${baht(r.nonClaim)} · ต้องชำระ ${baht(r.due)} · สิทธิ ${r.coverage || '-'}`);
  const top = await topSummary(page);
  s.note(`ด้านบน: ราคารวม ${baht(top.total)} · เครดิต ${baht(top.credit)} · เบิกได้ ${baht(top.claim)} · เบิกไม่ได้ ${baht(top.nonClaim)} · ต้องชำระ ${baht(top.due)}`);
  await markEvidence(expected(table), expected(top.box));
  await snapEvidence(page, `การเงิน — ${label}`);
  return { rows, top };
}

/** แถวสิทธิทั้งหมดที่การเงิน (รหัส · ปุ่ม · ข้อความ) */
async function coverageNotes(s: StepCtx, page: Page, codes: string[]) {
  for (const code of codes) {
    const info = await coverageInfo(page, code).catch(() => undefined);
    s.note(info ? `แถวสิทธิ ${code}: ${info.text.slice(0, 160)} · ปุ่ม [${info.buttons.join(' / ')}]` : `ไม่พบแถวสิทธิ ${code}`);
  }
}

/** Note เดิม CLM-001: สิทธิเงินสดเบิกได้ (H02) ต้องไม่แสดงปุ่ม ปิดสิทธิ */
async function cashButtonCheck(s: StepCtx, page: Page, v: { hn: string; vn: string }) {
  await gotoCashierAccount(page, v.hn, v.vn);
  const info = await coverageInfo(page, 'H02');
  s.note(`แถว H02: ${info.text.slice(0, 160)} · ปุ่ม [${info.buttons.join(' / ')}]`);
  if (info.buttons.includes('ปิดสิทธิ')) await s.bug(CLM_ISSUES.cashCloseButton, `แถวสิทธิ H02 - เงินสด เบิกได้ ยังแสดงปุ่ม "ปิดสิทธิ" (ปุ่มในแถว: ${info.buttons.join(' / ')})`, { target: info.row.getByRole('button').filter({ hasText: /^ปิดสิทธิ$/ }) });
  else {
    s.fixed(CLM_ISSUES.cashCloseButton, `แถว H02 ไม่มีปุ่มปิดสิทธิแล้ว (ปุ่มในแถว: ${info.buttons.join(' / ') || '-'})`);
    await markEvidence(expected(info.row));
    await snapEvidence(page, 'แถว H02 — ไม่มีปุ่มปิดสิทธิ');
  }
}

/** สร้างใบแจ้งหนี้ทั้งหมด + ชำระเงินสด (ยอด 0 = สร้างแค่ใบแจ้งหนี้) */
async function payStep(s: StepCtx, page: Page, v: { hn: string; vn: string }) {
  await openAccount(page, v.hn, v.vn);
  const btn = main(page).getByRole('button', { name: /สร้างใบแจ้งหนี้ทั้งหมด/ });
  if (!(await btn.isVisible().catch(() => false)) || !(await btn.isEnabled().catch(() => false))) {
    s.note('ปุ่ม สร้างใบแจ้งหนี้ทั้งหมด กดไม่ได้ (ไม่มีรายการรอออกใบแจ้งหนี้)');
    return;
  }
  const paid = await payAllInCash(page);
  s.note(`สร้างใบแจ้งหนี้ ${paid.invoiceId} · ชำระเงินสด ${baht(paid.amount)} · ใบเสร็จ ${paid.receiptId || '-'}`);
}

/** ปิดสิทธิ UC ด้วย End Point สุ่ม (ยอดเบิกได้ 0 → ปุ่ม ปิดสิทธิ ในแถว) → คืนวิธีที่ใช้ */
async function closeUc(s: StepCtx, page: Page, v: { hn: string; vn: string }): Promise<'endpoint' | 'row' | 'none'> {
  await gotoCashierAccount(page, v.hn, v.vn);
  await page.waitForTimeout(3_000);
  const row = coverageRow(page, 'H03');
  const btn = row.getByRole('button', { name: 'ระบุเลข End Point' }).or(main(page).getByRole('button', { name: 'ระบุเลข End Point' })).first();
  if (!(await btn.isVisible().catch(() => false))) {
    if (await closeRowButton(page, 'H03')) {
      s.note('แถว H03 ไม่มีปุ่ม ระบุเลข End Point → ปิดด้วยปุ่ม ปิดสิทธิ ในแถว');
      return 'row';
    }
    s.note('แถว H03 ไม่มีปุ่ม ระบุเลข End Point / ปิดสิทธิ (ปิดแล้ว)');
    return 'none';
  }
  await markEvidence(expected(btn));
  await snapEvidence(page, 'ก่อนกด — ระบุเลข End Point');
  const ep = await closeCoverageWithEndpoint(page, { cardType: '60' }).catch(async (e: Error) => {
    if (!/ปุ่มยืนยันปิดสิทธิต้องกดได้/.test(e.message)) throw e;
    const dialog = page.getByRole('dialog', { name: /^ปิดสิทธิ/ });
    s.note(`หน้าต่าง End Point: ${norm(await dialog.innerText()).slice(0, 200)}`);
    await markEvidence(expected(dialog.getByRole('button', { name: 'ยืนยัน' })));
    await snapEvidence(page, 'หน้าต่าง End Point — ปุ่มยืนยันกดไม่ได้');
    await dialog.getByRole('button', { name: 'ยกเลิก' }).click().catch(() => page.keyboard.press('Escape'));
    return undefined;
  });
  if (!ep) {
    await closeRowButton(page, 'H03');
    s.note('ยอดเบิกได้ UC = 0 → หน้าต่าง End Point กดยืนยันไม่ได้ → ปิดด้วยปุ่ม ปิดสิทธิ ในแถว');
    return 'row';
  }
  s.note(`ปิดสิทธิ UC ด้วย End Point (สุ่ม) Terminal ${ep.terminalId} · Trace ${ep.trace} · End Point ${ep.endPoint}`);
  return 'endpoint';
}

/** สิทธิในแถวปิดแล้วหรือยัง (ปุ่มเปลี่ยนเป็น เปิดสิทธิ) + ภาพ */
async function expectClosed(s: StepCtx, page: Page, code: string, label: string) {
  await page.reload();
  const info = await coverageInfo(page, code);
  await markEvidence(expected(info.row));
  await snapEvidence(page, label);
  s.note(`หลังปิด แถว ${code}: ${info.text.slice(0, 160)} · ปุ่ม [${info.buttons.join(' / ')}]`);
  if (!info.closed) throw new Error(`แถวสิทธิ ${code} ปุ่มยังไม่เปลี่ยนเป็น เปิดสิทธิ (ปุ่ม: ${info.buttons.join(' / ')})`);
}

async function rxStep(s: StepCtx, page: Page, hn: string, code: string): Promise<string | undefined> {
  const rx = await createPrescriptionAt(page, hn, code);
  if (rx.error) {
    s.note(`สร้างใบยา ${code} ไม่สำเร็จ: ${rx.error}`);
    return undefined;
  }
  s.note(`ห้องยาสร้างใบยา ${rx.prescriptionId} (${code})`);
  return rx.prescriptionId;
}

async function dispenseStep(s: StepCtx, page: Page, hn: string, rx: string) {
  for (const n of await dispensePrescription(page, hn, rx)) s.note(n);
  s.note(`จ่ายยาใบ ${rx} แล้ว`);
}

/** ปิดทุกสิทธิที่ยังเปิด (UC ใช้ End Point · H20 กรอก Approval Code เอง · อื่นๆ ปุ่ม ปิดสิทธิ) */
async function closeAllCoverages(s: StepCtx, page: Page, v: { hn: string; vn: string }) {
  await gotoCashierAccount(page, v.hn, v.vn);
  const rows = main(page).getByRole('row').filter({ hasText: /H\d\d - / });
  await expect(rows.first()).toBeVisible({ timeout: 60_000 });
  const codes = [...new Set((await rows.allInnerTexts()).map((t) => t.match(/H\d\d(?= - )/)?.[0]).filter(Boolean) as string[])];
  for (const code of codes) {
    const info = await coverageInfo(page, code);
    if (info.closed) continue;
    if (code === 'H03') await closeUc(s, page, v);
    else if (info.buttons.includes('ขอ Approval Code')) {
      const r = await closeCsManual(page, code);
      s.note(`${code} ปิดสิทธิ CS (กรอก Approval Code เอง ค่าสุ่ม ${Object.entries(r.values).map(([k, x]) => `${k} ${x}`).join(' · ')})${r.error ? ` → ${r.error}` : ''}`);
    } else if (await closeRowButton(page, code)) s.note(`${code} กด ปิดสิทธิ ในแถว`);
    await gotoCashierAccount(page, v.hn, v.vn);
  }
}

/** ปิด Visit ที่การเงิน → เอา VN ออกจากรายการที่ต้องปิดท้ายข้อ */
async function closeVisitStep(s: StepCtx, c: Case, page: Page, v: { hn: string; vn: string }) {
  const r = await closeVisitAtCashier(page, v.hn, v.vn);
  c.open.delete(v.vn);
  s.note(`ปิด Visit ${v.vn}: ${r.result}${r.outstanding ? ` (คงเหลือ ${r.outstanding})` : ''}`);
  await markEvidence(expected(main(page).getByRole('button', { name: 'ปลดล็อค' })));
  await snapEvidence(page, 'การเงิน — ปิด Visit แล้ว');
}

/** หลังปิด Visit: รายการเบิกของ VN (API) → หน้ารายการเบิกตามสิทธิ ค้น VN → Total Credit เทียบยอดเบิกได้ที่การเงิน */
async function claimStep(s: StepCtx, c: Case, page: Page, v: { hn: string; vn: string }, claimable: number, opts: { expectRoute?: RegExp } = {}): Promise<ClaimApi | undefined> {
  const claims = await waitClaims(page, c.authorization(), v.vn);
  if (!claims.length) {
    await s.bug(CLM_ISSUES.claimMissing, `ปิด Visit ${v.vn} แล้ว 90 วินาที ยังไม่มีรายการเบิก (API claims ว่าง)`);
    return undefined;
  }
  for (const k of claims) s.note(`รายการเบิก id ${k.id} · ${k.exportType} · สถานะ ${k.latestStatusCode} · Total Credit ${baht(k.totalCredit)} · หมวด ${k.credits.map((x) => `${x.productCategoryCode}:${baht(x.credit)}`).join(', ') || '-'} · งวด ${k.claimGroupId ?? '-'} · Approval ${k.approvalCode ?? '-'}`);
  const claim = claims[0];
  const list = await claimListRow(page, claim, v.vn);
  s.note(`หน้า /claim/${list.route} แท็บ ${list.tab}: ${list.text.slice(0, 220)}`);
  await markEvidence(expected(list.row));
  await snapEvidence(page, `รายการเบิก ${list.route} — ${v.vn}`);
  if (opts.expectRoute && !opts.expectRoute.test(list.route)) s.note(`⚠ รายการเบิกไปอยู่หน้า ${list.route} (คาดว่า ${opts.expectRoute})`);
  const total = claims.reduce((a, k) => a + k.totalCredit, 0);
  if (Math.abs(total - claimable) > 0.009) await s.bug(CLM_ISSUES.claimCredit, `Total Credit รายการเบิก ${baht(total)} แต่ยอดเครดิต (เบิกได้) ที่การเงิน ${baht(claimable)}`, { target: list.row });
  else s.note(`Total Credit ${baht(total)} ตรงกับยอดเครดิต (เบิกได้) ที่การเงิน ${baht(claimable)}`);
  return claim;
}

// ─────────────────────────────────────────────────────────────────────────────
test(`CLM-001 ปิดสิทธิ UC ผ่าน End Point / EDC ที่การเงิน (${SYSTEM})`, { tag: '@CLM-001' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CLM-001', 'ปิดสิทธิ UC ผ่าน End Point / EDC ที่การเงิน');
  const { run } = c;
  let v: NurVisit | undefined;
  let rx: string | undefined;
  try {
    v = await prepare(c, page, 'CLM-001', COV.uc);
    await run.step(`เตรียม: แพทย์สั่งยา ${OPD.homeMed.code} + ค่าแพทย์ → ตรวจเสร็จ → พยาบาลจำหน่าย → ห้องยาสร้างใบยา`, async (s) => {
      await doctorOrders(page, v!, 'CLM-001', [OPD.homeMed]);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      rx = await rxStep(s, page, v!.hn, OPD.homeMed.code);
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    await run.step('1 เปิดรายการของผู้ป่วยสิทธิ UC ที่หน้าการเงิน', async (s) => {
      const { top } = await chartStep(s, page, v!, 'Chart item สิทธิ UC');
      await coverageNotes(s, page, ['H03', 'H02']);
      if (top.claim <= 0) s.note('⚠ ยอดเบิกได้ 0 — หน้าต่าง End Point อาจกดยืนยันไม่ได้');
      s.provide('chart');
    }, { needs: ['done'] });
    await run.step('Note เดิม: สิทธิเงินสดเบิกได้ (H02) ต้องไม่แสดงปุ่มปิดสิทธิ', async (s) => {
      await cashButtonCheck(s, page, v!);
    }, { needs: ['chart'] });
    await run.step('เตรียม: สร้างใบแจ้งหนี้ / ชำระส่วนที่ต้องชำระ', async (s) => {
      await payStep(s, page, v!);
      s.provide('paid');
    }, { pre: true, needs: ['chart'] });
    await run.step('2–3 กด ระบุเลข End Point ที่แถว UC → กรอก Terminal ID / Trace / End Point → ยืนยัน', async (s) => {
      const how = await closeUc(s, page, v!);
      if (how !== 'endpoint') throw new Error(`ปิดสิทธิ UC ด้วย End Point ไม่ได้ (ใช้วิธี: ${how})`);
      s.provide('closed');
    }, { needs: ['paid'] });
    await run.step('4 สิทธิแสดงสถานะปิดแล้ว (ปุ่มเปลี่ยนเป็น เปิดสิทธิ)', async (s) => {
      await expectClosed(s, page, 'H03', 'แถว UC — ปิดสิทธิแล้ว');
    }, { needs: ['closed'] });
    await run.step('5 กรณียอดเบิกได้ 0 ยังปิดสิทธิได้', async (s) => {
      s.note('ทดสอบกับผู้ป่วย CLM-002 (สั่งเฉพาะค่าแพทย์) — ดูผลข้อ CLM-002 ขั้น 3');
    });
    await run.step('เก็บกวาด: จ่ายยา', async (s) => {
      if (rx) await dispenseStep(s, page, v!.hn, rx);
    }, { pre: true, needs: ['paid'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CLM-002 ปิด Visit ได้เมื่อปิดสิทธิครบทุกแถว (${SYSTEM})`, { tag: '@CLM-002' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CLM-002', 'ปิด Visit ได้เมื่อปิดสิทธิครบทุกแถว');
  const { run } = c;
  let v: NurVisit | undefined;
  try {
    v = await prepare(c, page, 'CLM-002', COV.uc);
    await run.step('เตรียม: แพทย์บันทึก OPD Note + ค่าแพทย์ (ไม่สั่งยา) → ตรวจเสร็จ → พยาบาลจำหน่าย → สร้างใบแจ้งหนี้', async (s) => {
      await doctorOrders(page, v!, 'CLM-002', []);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      const { top } = await chartStep(s, page, v!, 'Chart item ค่าแพทย์');
      c.run.facts.claim = baht(top.claim);
      await payStep(s, page, v!);
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    await run.step('1–2 ลองปิด Visit ขณะยังมีสิทธิที่เปิดอยู่ → ระบบไม่ให้ปิด และแจ้งให้ปิดสิทธิก่อน', async (s) => {
      await gotoCashierAccount(page, v!.hn, v!.vn);
      await coverageNotes(s, page, ['H03', 'H02']);
      const r = await tryCloseVisit(page, v!.hn, v!.vn);
      s.note(`กด ปิด Visit → ${r.closed ? 'ปิดได้' : 'ปิดไม่ได้'} · API ${r.status ?? '-'} ${r.body ?? ''} · ข้อความ "${r.message || '-'}"`);
      if (r.notice) await markEvidence(expected(r.notice));
      else await markEvidence(expected(main(page).getByRole('button', { name: /ปิด Visit|ปลดล็อค/ }).first()));
      await snapEvidence(page, 'ปิด Visit ขณะสิทธิยังเปิด');
      if (r.closed) {
        c.open.delete(v!.vn);
        await s.bug(CLM_ISSUES.closeWithOpenCoverage, `สิทธิ H03 / H02 ยังเปิดอยู่ แต่กด ปิด Visit แล้วปิดได้ (API ${r.status})`, { target: main(page) });
        s.note('Visit ปิดไปแล้ว (ระบบปิดสิทธิ H03 / H02 ให้เองโดยไม่ถามเลข End Point) — ขั้น 3–4 ทดสอบต่อไม่ได้กับผู้ป่วยรายนี้');
        return;
      }
      if (!/สิทธิ/.test(`${r.message} ${r.body}`)) throw new Error(`ปิดไม่ได้ แต่ข้อความไม่บอกให้ปิดสิทธิก่อน: "${r.message || r.body}"`);
      s.provide('blocked');
    }, { needs: ['done'] });
    await run.step('3 ปิดสิทธิให้ครบทุกแถว (H03 UC + H02 เงินสด) — รวมกรณียอดเบิกได้ 0 (CLM-001 ข้อ 5)', async (s) => {
      s.note(`ยอดเบิกได้ที่การเงิน ${c.run.facts.claim}`);
      const how = await closeUc(s, page, v!);
      s.note(`H03 ปิดด้วย: ${how}`);
      await gotoCashierAccount(page, v!.hn, v!.vn);
      s.note(`H02: ${(await closeRowButton(page, 'H02')) ? 'กด ปิดสิทธิ ในแถว' : 'ไม่มีปุ่มปิดสิทธิ'}`);
      await expectClosed(s, page, 'H03', 'ปิดสิทธิครบทุกแถว');
      s.provide('closed');
    }, { needs: ['blocked'] });
    await run.step('4 ปิด Visit อีกครั้ง และตรวจสอบว่าปิดได้', async (s) => {
      await closeVisitStep(s, c, page, v!);
    }, { needs: ['closed'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Retest 8 ธ.ค. บ่าย (ผู้ใช้สั่งหลัง QA Claim ตอบ): SBH-4730 แก้ที่ Data Insurance_plan → แถว H02 ต้องไม่มีปุ่มปิดสิทธิ ·
// SBH-4731 ไม่ใช่บั๊กเมื่อไม่มียอดเครดิต แต่ถ้ามีเครดิตต้องแจ้งให้ปิดสิทธิก่อน → ผู้ป่วย UC รายใหม่ สั่งยาที่มีเครดิต (PARACETAMOL) + ค่าแพทย์
//   npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-CLM --headed --grep "@CLM-RT" --project=chrome --no-deps --output=.cache/run-clm
test(`CLM-RT Retest SBH-4730 / SBH-4731 (${SYSTEM})`, { tag: '@CLM-RT' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CLM-RT', 'Retest SBH-4730 (H02 ปุ่มปิดสิทธิ) / SBH-4731 (ปิด Visit ขณะสิทธิที่มีเครดิตยังเปิด)');
  const { run } = c;
  // Visit ค้างจากรอบก่อน (เบราว์เซอร์ถูกปิดกลางทาง) → ปิดท้ายรอบ: CLM_RT_CLOSE="HN:VN"
  for (const x of (process.env.CLM_RT_CLOSE ?? '').split(',').filter(Boolean)) { const [hn, vn] = x.split(':'); c.open.set(vn, hn); }
  let v: NurVisit | undefined;
  let rx: string | undefined;
  try {
    v = await prepare(c, page, 'CLM-RT', COV.uc);
    await run.step(`เตรียม: แพทย์สั่งยา ${OPD.homeMed.code} (มีเครดิต) + ค่าแพทย์ → ตรวจเสร็จ → พยาบาลจำหน่าย → ห้องยาสร้างใบยา`, async (s) => {
      await doctorOrders(page, v!, 'CLM-RT', [OPD.homeMed]);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      rx = await rxStep(s, page, v!.hn, OPD.homeMed.code);
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    await run.step('เตรียม: Chart item ที่การเงิน (ยอดเครดิต UC)', async (s) => {
      const { top } = await chartStep(s, page, v!, 'Chart item สิทธิ UC');
      c.run.facts.credit = baht(top.credit);
      await coverageNotes(s, page, ['H03', 'H02']);
      if (top.credit <= 0) throw new Error('ยอดเครดิต UC เป็น 0 — ทดสอบ SBH-4731 กรณีมีเครดิตไม่ได้');
      s.provide('chart');
    }, { pre: true, needs: ['done'] });
    await run.step('SBH-4730 แถวสิทธิ H02 - เงินสด เบิกได้ ต้องไม่แสดงปุ่ม ปิดสิทธิ', async (s) => {
      await cashButtonCheck(s, page, v!);
    }, { needs: ['chart'] });
    await run.step('เตรียม: ชำระส่วนที่ต้องชำระ + จ่ายยา (เหลือแค่สิทธิ UC ที่มีเครดิตยังเปิด)', async (s) => {
      await payStep(s, page, v!);
      if (rx) await dispenseStep(s, page, v!.hn, rx);
      s.provide('paid');
    }, { pre: true, needs: ['chart'] });
    await run.step('SBH-4731 กด ปิด Visit ขณะสิทธิ UC (มีเครดิต) ยังเปิด → ระบบต้องแจ้งให้ปิดสิทธิก่อน', async (s) => {
      await gotoCashierAccount(page, v!.hn, v!.vn);
      await coverageNotes(s, page, ['H03', 'H02']);
      s.note(`ยอดเครดิต UC ${c.run.facts.credit}`);
      const r = await tryCloseVisit(page, v!.hn, v!.vn);
      s.note(`กด ปิด Visit → ${r.closed ? 'ปิดได้' : 'ปิดไม่ได้'} · API ${r.status ?? '-'} ${r.body ?? ''} · ข้อความ "${r.message || '-'}"`);
      if (r.notice) await markEvidence(expected(r.notice));
      else await markEvidence(expected(main(page).getByRole('button', { name: /ปิด Visit|ปลดล็อค/ }).first()));
      await snapEvidence(page, 'ปิด Visit ขณะสิทธิ UC มีเครดิตยังเปิด');
      if (r.closed) {
        c.open.delete(v!.vn);
        await s.bug(CLM_ISSUES.closeWithOpenCoverage, `สิทธิ UC มีเครดิต ${c.run.facts.credit} ยังเปิดอยู่ แต่กด ปิด Visit แล้วปิดได้ (API ${r.status})`, { target: main(page) });
        return;
      }
      if (!/สิทธิ/.test(`${r.message} ${r.body}`)) throw new Error(`ปิดไม่ได้ แต่ข้อความไม่บอกให้ปิดสิทธิก่อน: "${r.message || r.body}"`);
      s.fixed(CLM_ISSUES.closeWithOpenCoverage, `มีเครดิต ${c.run.facts.credit} → ปิด Visit ไม่ได้ ข้อความ "${r.message || r.body}"`);
      s.provide('blocked');
    }, { needs: ['paid'] });
    await run.step('เก็บกวาด: ปิดสิทธิ UC ด้วย End Point → ปิด Visit', async (s) => {
      s.note(`H03 ปิดด้วย: ${await closeUc(s, page, v!)}`);
      await gotoCashierAccount(page, v!.hn, v!.vn);
      if (await closeRowButton(page, 'H02')) s.note('H02 กด ปิดสิทธิ ในแถว');
      await closeVisitStep(s, c, page, v!);
    }, { pre: true, needs: ['blocked'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
test(`CLM-003 ยอดเบิกได้ / เบิกไม่ได้ + CLM-004 รายการเบิกหลังปิด Visit (${SYSTEM})`, { tag: '@CLM-003' }, async ({ page, browser }) => {
  const c = await startCase(page, 'CLM-003', 'ยอดเบิกได้ / เบิกไม่ได้ ตามสิทธิ + CLM-004 รายการเบิกเกิดหลังปิด Visit');
  const { run } = c;
  let v: NurVisit | undefined;
  const rx: string[] = [];
  let carts: Cart[] = [];
  let claimable = 0;
  // รันต่อกับผู้ป่วยเดิม (รอบแรกพังหลังสั่งยา / ใบยาแล้ว): CLM003_RESUME=<ไฟล์ json { v, carts, rx, facts }>
  const resume = process.env.CLM003_RESUME ? JSON.parse(fs.readFileSync(process.env.CLM003_RESUME, 'utf8')) : undefined;
  try {
    if (resume) {
      v = resume.v as NurVisit;
      carts = resume.carts;
      rx.push(...resume.rx);
      c.open.set(v.vn, v.hn);
      Object.assign(run.facts, resume.facts);
      await run.step('เตรียม: ผู้ป่วยเดิมจากรอบแรก (สั่งยา / จำหน่าย / ใบยาแล้ว — รอบแรกสคริปต์พังที่ขั้นหาใบยาใบที่ 2)', async (s) => {
        s.note(`HN ${v!.hn} · VN ${v!.vn} · EN ${v!.en} · ใบยา ${rx.join(', ')}`);
        for (const k of carts) s.note(`CPOE ${k.code} (รอบแรก): ${baht(k.unit)} · รวม ${baht(k.total)} · เครดิต ${baht(k.credit)} · ต้องชำระ ${baht(k.pay)}${k.reason ? ` · เหตุผล "${k.reason}"` : ''}`);
        await cpoe(page, v!);
        const sent = carts.map((k) => main(page).getByRole('row').filter({ hasText: k.code }).first());
        for (const [i, row] of sent.entries()) if (await row.count()) s.note(`CPOE แถว ${carts[i].code}: ${norm(await row.innerText()).slice(0, 200)}`);
        const visible = [];
        for (const row of sent) if (await row.isVisible().catch(() => false)) visible.push(expected(row));
        if (visible.length) await markEvidence(...visible);
        await snapEvidence(page, 'CPOE — รายการยาที่สั่ง (ราคา / เครดิต / ต้องชำระ)');
        s.provide('done');
      }, { pre: true });
    } else {
      v = await prepare(c, page, 'CLM-003', COV.uc);
      await run.step(`เตรียม: แพทย์สั่ง ${OPD.homeMed.code} (ในบัญชี) + ${OPD.ned.code} (ยานอกบัญชี เหตุผล F) + ค่าแพทย์ → ตรวจเสร็จ → จำหน่าย → ใบยา`, async (s) => {
        carts = await doctorOrders(page, v!, 'CLM-003', [OPD.homeMed, { ...OPD.ned, reasonF: true }], true);
        for (const k of carts) s.note(`CPOE ${k.code}: ${baht(k.unit)} · รวม ${baht(k.total)} · เครดิต ${baht(k.credit)} · ต้องชำระ ${baht(k.pay)}${k.reason ? ` · เหตุผล "${k.reason}"` : ''}`);
        s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
        // ห้องยาสร้างใบยาเดียวรวมทุกรายการของ Visit (8 ธ.ค.) → สร้างครั้งเดียว
        const id = await rxStep(s, page, v!.hn, carts[0].code);
        if (id) rx.push(id);
        s.provide('done');
      }, { pre: true, needs: ['ready'] });
    }
    let rows: ChargeRow[] = [];
    await run.step('CLM-003 ข้อ 1–2 หน้าการเงิน: เครดิต (เบิกได้) / ต้องชำระ แต่ละรายการตามสิทธิ ตรงกับ CPOE', async (s) => {
      const r = await chartStep(s, page, v!, 'Chart item สิทธิ UC');
      rows = r.rows;
      claimable = r.top.credit;
      const off: string[] = [];
      for (const k of carts) {
        const row = rows.find((x) => x.code === k.code);
        if (!row) {
          off.push(`${k.code} ไม่อยู่ใน Chart item`);
          continue;
        }
        s.note(`${k.code} CPOE รวม ${baht(k.total)} เครดิต ${baht(k.credit)} ต้องชำระ ${baht(k.pay)} | การเงิน รวม ${baht(row.total)} เครดิต ${baht(row.credit)} เบิกได้ ${baht(row.claim)} เบิกไม่ได้ ${baht(row.nonClaim)} ต้องชำระ ${baht(row.due)}`);
        if (Math.abs(row.total - k.total) > 0.009 || Math.abs(row.credit - k.credit) > 0.009 || Math.abs(row.due - k.pay) > 0.009)
          off.push(`${k.code} CPOE เครดิต ${baht(k.credit)} / ต้องชำระ ${baht(k.pay)} แต่การเงิน เครดิต ${baht(row.credit)} / ต้องชำระ ${baht(row.due)}`);
      }
      if (off.length) await s.bug(CLM_ISSUES.cpoeMismatch, off.join(' · '), { target: rows.find((x) => off[0].startsWith(x.code))?.row });
      else s.fixed(CLM_ISSUES.cpoeMismatch, `ยอดรวม / เครดิต / ต้องชำระ ของ ${carts.map((k) => k.code).join(' / ')} หน้า CPOE ตรงกับหน้าการเงิน (SBH-4123)`);
      s.provide('chart');
    }, { needs: ['done'] });
    await run.step(`CLM-003 ข้อ 3 ยานอกบัญชีเหตุผล F (${OPD.ned.code}) ต้องเบิกไม่ได้ (เครดิต 0)`, async (s) => {
      const row = rows.find((x) => x.code === OPD.ned.code);
      if (!row) throw new Error(`${OPD.ned.code} ไม่อยู่ใน Chart item`);
      await openAccount(page, v!.hn, v!.vn);
      const fresh = (await chargeRows(page)).rows.find((x) => x.code === OPD.ned.code)!;
      await markEvidence(expected(fresh.row));
      await snapEvidence(page, `การเงิน — ${OPD.ned.code} เหตุผล F`);
      s.note(`${OPD.ned.code}: เครดิต ${baht(fresh.credit)} · เบิกได้ ${baht(fresh.claim)} · เบิกไม่ได้ ${baht(fresh.nonClaim)} · ต้องชำระ ${baht(fresh.due)}`);
      if (fresh.credit > 0.009 || fresh.claim > 0.009) await s.bug(CLM_ISSUES.nedFCredit, `${OPD.ned.code} เหตุผล F เครดิต ${baht(fresh.credit)} / เบิกได้ ${baht(fresh.claim)} (ต้องเป็น 0)`, { target: fresh.row });
    }, { needs: ['chart'] });
    await run.step('เตรียม: ชำระส่วนที่ต้องชำระ → ปิดสิทธิ (UC End Point + H02) → จ่ายยา', async (s) => {
      await payStep(s, page, v!);
      await closeAllCoverages(s, page, v!);
      for (const id of rx) await dispenseStep(s, page, v!.hn, id);
      s.provide('paid');
    }, { pre: true, needs: ['chart'] });
    await run.step('CLM-004 ข้อ 1 ปิด Visit ที่หน้าการเงิน', async (s) => {
      await closeVisitStep(s, c, page, v!);
      s.provide('closedVisit');
    }, { needs: ['paid'] });
    await run.step('CLM-004 ข้อ 2–4 + CLM-003 ข้อ 4 หน้ารายการเบิก (FDH / E-Claim OPD) ค้นด้วย VN → มีรายการ และ Total Credit ตรงยอดเบิกได้ที่การเงิน', async (s) => {
      const claim = await claimStep(s, c, page, v!, claimable, { expectRoute: /fdh|eclaim/ });
      if (claim) fs.writeFileSync(LAST, JSON.stringify({ hn: v!.hn, vn: v!.vn, claimId: claim.id, exportType: claim.exportType, status: claim.latestStatusCode, claimable }, null, 1));
    }, { needs: ['closedVisit'] });
  } finally {
    await finishCase(page, c);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
/** CLM-005 / 006 / 007: เปิด Visit ด้วยสิทธิอื่น → ยา + ค่าแพทย์ → ยอดตามสิทธิ → ปิดสิทธิ → ชำระส่วนเกิน → ปิด Visit → หน้าเคลม */
/** รันต่อกับผู้ป่วยเดิม (รอบแรกพังหลังลงทะเบียน / คัดกรอง / OPD Note แล้ว): CLM_RESUME=<ไฟล์ json { v, facts }> */
const resumeFile = process.env.CLM_RESUME;
const resumeNoteSaved = !!resumeFile;

async function coverageCase(page: Page, browser: Browser, id: string, title: string, coverage: string, steps: { s1: string; s2: string; s3: string; s4: string }, expectRoute: RegExp) {
  const c = await startCase(page, id, title);
  const { run } = c;
  let v: NurVisit | undefined;
  let rx: string | undefined;
  let claimable = 0;
  const code = coverage.slice(0, 3);
  try {
    if (resumeFile) {
      const r = JSON.parse(fs.readFileSync(resumeFile, 'utf8'));
      v = r.v as NurVisit;
      c.open.set(v.vn, v.hn);
      Object.assign(run.facts, r.facts);
      await run.step('เตรียม: ผู้ป่วยเดิมจากรอบแรก (ลงทะเบียน / เปิด Visit / คัดกรอง / OPD Note แล้ว — รอบแรกแผง CPOE โหลดไม่ขึ้น)', async (s) => {
        s.note(`HN ${v!.hn} · VN ${v!.vn} · EN ${v!.en}`);
        s.provide('visit');
        s.provide('ready');
      }, { pre: true });
    } else v = await prepare(c, page, id, coverage);
    await run.step(steps.s1, async (s) => {
      await gotoCashierAccount(page, v!.hn, v!.vn);
      await coverageNotes(s, page, [code, 'H02']);
      const info = await coverageInfo(page, code);
      await markEvidence(expected(info.row));
      await snapEvidence(page, `แถวสิทธิ ${coverage}`);
      s.provide('cov');
    }, { needs: ['visit'] });
    const resumed = resumeFile ? JSON.parse(fs.readFileSync(resumeFile, 'utf8')) : {};
    if (resumed.rx) rx = resumed.rx;
    await run.step(`เตรียม: แพทย์สั่งยา ${OPD.homeMed.code} + ค่าแพทย์ → ตรวจเสร็จ → พยาบาลจำหน่าย → ห้องยาสร้างใบยา`, async (s) => {
      if (resumed.ordered) {
        s.note(`รอบแรกสั่งยา / จำหน่าย / ใบยา ${rx ?? '-'} แล้ว${resumed.paid ? ` · ชำระแล้ว ${resumed.paid}` : ''}${resumed.note ? ` · ${resumed.note}` : ''}`);
        s.provide('done');
        return;
      }
      await doctorOrders(page, v!, id, [OPD.homeMed]);
      s.note(`บัตรคิวหน้า Discharge: ${(await nurseDischarge(s, browser, c, v!)).join(' / ') || '-'}`);
      rx = await rxStep(s, page, v!.hn, OPD.homeMed.code);
      s.provide('done');
    }, { pre: true, needs: ['ready'] });
    await run.step(steps.s2, async (s) => {
      const { rows, top } = await chartStep(s, page, v!, `Chart item สิทธิ ${coverage}`);
      claimable = top.credit;
      const other = rows.filter((r) => r.coverage && !r.coverage.includes(code));
      if (other.length) s.note(`⚠ แถวที่ไม่ได้ใช้สิทธิ ${code}: ${other.map((r) => `${r.name.slice(0, 30)} (${r.coverage})`).join(', ')}`);
      s.provide('chart');
    }, { needs: ['done'] });
    await run.step(steps.s3, async (s) => {
      await payStep(s, page, v!);
      await gotoCashierAccount(page, v!.hn, v!.vn);
      const info = await coverageInfo(page, code);
      s.note(`ปุ่มแถว ${code}: [${info.buttons.join(' / ')}]`);
      if (info.buttons.includes('ขอ Approval Code')) {
        const r = await closeCsManual(page, code, async (dialog) => {
          await markEvidence(expected(dialog));
          await snapEvidence(page, 'หน้าต่างปิดสิทธิ — กรอก Approval Code เอง');
        });
        s.note(`หน้าต่างปิดสิทธิ: ${r.dialogText.slice(0, 240)}`);
        s.note(`กรอกเอง (ค่าสุ่ม): ${Object.entries(r.values).map(([k, x]) => `${k} ${x}`).join(' · ')} · API ${r.calls.join(' | ') || '-'}`);
        if (r.error) throw new Error(`ปิดสิทธิ ${code} ไม่ได้: ${r.error}`);
        // ได้ Approval Code แล้วแถวยังเปิดอยู่ (ปุ่ม ขอ Approval Code หาย · แสดงเลขอนุมัติ) → กด ปิดสิทธิ ต่อ (8 ธ.ค.)
        await gotoCashierAccount(page, v!.hn, v!.vn);
        const got = await coverageInfo(page, code);
        await markEvidence(expected(got.row));
        await snapEvidence(page, `แถว ${code} — ได้ Approval Code แล้ว`);
        s.note(`หลังกรอก Approval Code แถว ${code}: ${got.text.slice(0, 160)} · ปุ่ม [${got.buttons.join(' / ')}]`);
        if (!got.closed && (await closeRowButton(page, code))) s.note(`กด ปิดสิทธิ แถว ${code}`);
      } else if (!(await closeRowButton(page, code)) && !info.closed) throw new Error(`แถว ${code} ไม่มีปุ่มปิดสิทธิ (ปุ่ม: ${info.buttons.join(' / ')})`);
      await expectClosed(s, page, code, `ปิดสิทธิ ${code} แล้ว`);
      await closeAllCoverages(s, page, v!);
      if (rx) await dispenseStep(s, page, v!.hn, rx);
      await gotoCashierAccount(page, v!.hn, v!.vn);
      await closeVisitStep(s, c, page, v!);
      s.provide('closedVisit');
    }, { needs: ['chart'] });
    await run.step(steps.s4, async (s) => {
      await claimStep(s, c, page, v!, claimable, { expectRoute });
    }, { needs: ['closedVisit'] });
  } finally {
    await finishCase(page, c);
  }
}

test(`CLM-005 สิทธิข้าราชการ: เบิกจ่ายตรง (${SYSTEM})`, { tag: '@CLM-005' }, async ({ page, browser }) => {
  await coverageCase(page, browser, 'CLM-005', 'สิทธิข้าราชการ: เบิกจ่ายตรง', COV.cs, {
    s1: '1 เปิด Visit ด้วยสิทธิข้าราชการ (เบิกจ่ายตรง) และยืนยันสิทธิ',
    s2: '2 ที่การเงิน ตรวจสอบยอดเบิกได้ / ต้องชำระ ตามสิทธิ',
    s3: '3 ขอเลขอนุมัติ / ปิดสิทธิเบิกจ่ายตรง (กรอก Approval Code เอง — ไม่ขอจากกรมบัญชีกลางจริง) → ปิด Visit',
    s4: '4 ปิด Visit แล้วรายการไปอยู่หน้ารายการเบิกจ่ายตรง (CSOP)',
  }, /csop/);
});

test(`CLM-006 สิทธิประกันสังคม (${SYSTEM})`, { tag: '@CLM-006' }, async ({ page, browser }) => {
  await coverageCase(page, browser, 'CLM-006', 'สิทธิประกันสังคม', COV.sso, {
    s1: '1 เปิด Visit ด้วยสิทธิประกันสังคม และตรวจสอบโรงพยาบาลตามสิทธิ',
    s2: '2 ที่การเงิน ตรวจสอบยอดเบิกได้ / ต้องชำระ ตามสิทธิ',
    s3: '3 ปิดสิทธิ และปิด Visit',
    s4: '4 ตรวจสอบรายการเบิกของสิทธิประกันสังคม (SSOP)',
  }, /ssop|social/);
});

test(`CLM-007 ประกันเอกชน / บริษัทคู่สัญญา (${SYSTEM})`, { tag: '@CLM-007' }, async ({ page, browser }) => {
  await coverageCase(page, browser, 'CLM-007', 'ประกันเอกชน / บริษัทคู่สัญญา', COV.contract, {
    s1: '1 เปิด Visit ด้วยสิทธิบริษัทคู่สัญญา',
    s2: '2 ที่การเงิน ตรวจสอบยอดที่บริษัทรับผิดชอบ และส่วนเกินที่คนไข้ต้องชำระ',
    s3: '3 รับชำระส่วนเกิน และปิด Visit',
    s4: '4 ตรวจสอบการออกใบแจ้งหนี้ / วางบิลให้บริษัท (Fax Claim OPD)',
  }, /manual/);
});

// CLM-008 / 009 ใช้เคลมของ CLM-003 (.cache/clm-last.json) — เขียนหลังสำรวจหน้าแก้รายการเบิกกับเคลมจริงของเรา

