import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { waitForApi } from '../../../helpers/functions/er';
import { thaiKey } from '../../../helpers/functions/er-discharge-summary';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { addChargeItems } from '../../../helpers/functions/cashier';
import { clearEvidenceMarks, clicked, expected, alerted, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, checkStep, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { capturePrintJobs, captureGeneratedDocs, hidePdf, pdfLineAt, pdfPages, showPdf, type GeneratedDoc } from '../../../helpers/functions/print-capture';
import { OPD, createInvoicesOnly, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { openAccount, setRowSelfPay, topSummary } from '../../../mock-data/station-csh';
import { norm } from '../../../mock-data/station-nur';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { addCoverageFirst, nextPrefixedPatient, SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-4709 [CSH-001][Cashier] กดพิมพ์ใบแจ้งหนี้แล้วแจ้ง "พิมพ์ไม่สำเร็จ" (Report not found)
// EXE SBH-5291 → HPY SBH-5292 → TC-001–003 = SBH-5293 / 5294 / 5295
// SBH Dev 21 ธ.ค. 2026 · บัญชี Super_User (user1) · ผู้ป่วย UAT ใหม่ 1 ราย (Walk-in · สิทธิ UC) → การเงินเพิ่มรายการ + ตั้งแถวเป็นชำระเอง (ให้มียอดต้องชำระ)
//   → สร้างใบแจ้งหนี้ (ยังไม่ชำระ) → TC-001 พิมพ์ (ยังไม่ชำระ) → TC-003 เทียบข้อมูลบนเอกสารกับหน้าใบแจ้งหนี้ → ชำระเงินสด → TC-002 พิมพ์ (ชำระแล้ว)
// เอกสารตรวจจาก response ของ POST /cortex-api/documents/generate (template cashier_invoice — R77) · คลิป 1 ไฟล์ต่อ TC (R61) · TC ไม่ผ่านไม่หยุดเทส (soft)
// ผู้ป่วยจดที่ .cache/4709/state-<ระบบ>.json — รันซ้ำใช้รายเดิม (ทำต่อจากขั้นที่ค้าง) · SBH4709_NEW=1 = สร้างใหม่
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-4709-invoice-print.spec.ts --headed --project=chrome --no-deps --output=<scratchpad>/run-4709

const TC = { '001': 'TC-001 (SBH-5293)', '002': 'TC-002 (SBH-5294)', '003': 'TC-003 (SBH-5295)' } as const;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const STATE = path.join(__dirname, '..', '..', '..', '.cache', '4709', `state-${SYSTEM}.json`);
/** รายการที่เพิ่มที่การเงิน (ลองตามลำดับ — ตัวแรกที่ค้นเจอ) */
const ITEMS = (process.env.SBH4709_ITEMS ?? 'MED058,MED0000619').split(',').map((s) => s.trim()).filter(Boolean);
const FAIL_TEXT = 'พิมพ์ไม่สำเร็จ';
const main = (page: Page) => page.getByRole('main');

interface State {
  hn?: string;
  vn?: string;
  en?: string;
  name?: string;
  item?: string;
  selfPay?: boolean;
  invoiceId?: string;
  paid?: boolean;
}

const save = (s: State) => {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 2));
};

/** ลงทะเบียนผู้ป่วยใหม่ → เปิด Visit Walk-in (สิทธิ UC) */
async function openWalkIn(page: Page, authorization: string, print: PrintCapture): Promise<Required<Pick<State, 'hn' | 'vn' | 'en' | 'name'>>> {
  const person = { ...(await nextPrefixedPatient(page, authorization, 'BIZSIM-SBH4709-')), gender: 'ชาย' as const };
  const { patient, hn } = await registerRegPatient(page, authorization, 'SBH4709', { person });
  await openVisitPanel(page, hn);
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  await addCoverageFirst(page, OPD.coverage);
  const visit = await createVisit(page, print, { label: 'SBH-4709', patient, hn, detail: 'Walk-in' });
  expect(visit.ens[0], 'ต้องได้ EN ของ Visit').toBeTruthy();
  return { hn, vn: visit.vn, en: visit.ens[0], name: `${patient.firstName} ${patient.familyName}` };
}

/** ปิดหน้าต่างที่ค้าง (ชำระเงิน / เพิ่มรายการ) */
async function closeDialogs(page: Page) {
  for (const d of await page.locator('.ant-modal-wrap:visible').all()) {
    await d.locator('.ant-modal-close').first().click().catch(() => page.keyboard.press('Escape'));
    await page.waitForTimeout(800);
  }
}

/** หน้าใบแจ้งหนี้ (/invoices/<id>/charge-items) */
async function gotoInvoice(page: Page, s: State) {
  await page.goto(`/cortex/cashier/patients/${s.hn}/accounts/${s.vn}/invoices/${s.invoiceId}/charge-items`);
  await expect(printButton(page)).toBeVisible({ timeout: 90_000 });
  await expect(main(page).getByText(/INV\d+/).first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3_000);
}
const printButton = (page: Page) => main(page).locator('button').filter({ hasText: /^\s*พิมพ์\s*$/ }).first();
/** แถบหัวใบแจ้งหนี้: "ใบแจ้งหนี้ INV… VN V… สถานะ … สร้างเมื่อ … สร้างโดย …" */
const invoiceHeader = (page: Page) => main(page).locator('div').filter({ hasText: /^\s*ใบแจ้งหนี้\s*INV\d+[\s\S]*สร้างโดย/ }).last();

interface InvoiceView {
  inv: string;
  vn: string;
  status: string;
  hn: string;
  name: string;
  total: string;
  due: string;
  codes: string[];
  header: Locator;
  summary: Locator;
  table: Locator;
}

/** อ่านค่าบนหน้าใบแจ้งหนี้ */
async function readInvoice(page: Page): Promise<InvoiceView> {
  const header = invoiceHeader(page);
  const h = norm(await header.innerText());
  const top = await topSummary(page);
  const table = main(page).getByRole('table').filter({ hasText: 'รหัส - ชื่อ' }).last();
  const rows = (await table.locator('tbody tr').allInnerTexts()).map(norm).filter((t) => /^[A-Z]{3}\d+/.test(t));
  const banner = norm(await main(page).locator('div').filter({ hasText: /^\s*HN \d+/ }).last().innerText().catch(() => ''));
  const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return {
    inv: h.match(/INV\d+/)?.[0] ?? '',
    vn: h.match(/V\d{6,}/)?.[0] ?? '',
    status: h.match(/สถานะ\s*(\S+)/)?.[1] ?? '',
    hn: banner.match(/HN (\d+)/)?.[1] ?? '',
    name: banner.replace(/^HN \d+\s*/, '').split(/\s+(?:ชาย|หญิง|♂|♀)/)[0].trim(),
    total: money(top.total),
    due: money(top.due),
    codes: rows.map((r) => r.match(/^[A-Z]{3}\d+/)![0]),
    header,
    summary: top.box,
    table,
  };
}

/** กดปุ่ม พิมพ์ → เอกสารจาก documents/generate + แจ้งเตือน */
async function clickPrint(page: Page, docs: { docs: GeneratedDoc[] }) {
  const notices: string[] = [];
  const watch = setInterval(async () => {
    const t = norm((await page.locator('.ant-notification-notice, .ant-message-notice').allInnerTexts().catch(() => [])).join(' | '));
    if (t && !notices.includes(t)) notices.push(t);
  }, 300);
  const popups: string[] = [];
  const onPopup = (p: Page) => popups.push(p.url());
  page.context().on('page', onPopup);
  const n0 = docs.docs.length;
  const noticeBox = page.locator('.ant-notification-notice, .ant-message-notice-content').first(); // ไม่ใช่ .ant-message-notice (กล่องแม่กว้างเต็มจอ — กรอบรอบ 21 ธ.ค. กว้างเต็มแถบบน)
  await printButton(page).click();
  // แจ้งเตือนอยู่บนจอ ~3–4 วิ (รอบ 21 ธ.ค. หายก่อนตีกรอบ) → hover ทันทีที่ขึ้น (antd หยุดนับเวลาปิด) แล้วค่อยรอผล API
  const shown = await noticeBox.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false);
  if (shown) await noticeBox.hover().catch(() => undefined);
  await expect.poll(() => docs.docs.slice(n0).some((d) => /documents\/generate/.test(d.api)), { message: 'รอ POST documents/generate', timeout: 60_000 }).toBe(true).catch(() => undefined);
  const doc = docs.docs.slice(n0).find((d) => /documents\/generate/.test(d.api));
  const pdf = doc?.files.find((f) => f.data.subarray(0, 4).toString() === '%PDF')?.data;
  const live = shown && (await noticeBox.isVisible().catch(() => false));
  if (live) notices.push(norm(await noticeBox.innerText().catch(() => '')));
  if (!shown) await page.waitForTimeout(3_000);
  clearInterval(watch);
  page.context().off('page', onPopup);
  const notice = [...new Set(notices.filter(Boolean))].join(' | ');
  return { doc, pdf, notice, noticeBox, popups, live };
}

/** หลักฐาน "ได้เอกสาร": แสดง PDF ซ้อนจอ + ตีกรอบบรรทัดเลขที่ใบแจ้งหนี้ / HN */
async function snapPdf(page: Page, pdf: Buffer, caption: string, lines: RegExp[]) {
  const overlay = await showPdf(page, pdf, caption, 1, { fit: 'height', textLayer: true });
  const marks: Locator[] = [];
  for (const l of lines) {
    const m = await pdfLineAt(overlay, l);
    if (m) marks.push(m);
  }
  if (marks.length) await markEvidence(...marks.map((m) => expected(m)));
  await holdForClip(page, 2_500);
  await snapEvidence(page, caption);
  return { overlay, marked: marks.length };
}

/** ชำระเงินสดจากหน้าใบแจ้งหนี้ (ปุ่ม จ่าย → หน้าต่างชำระเงิน — แบบเดียวกับ payAllInCash) */
async function payInvoiceInCash(page: Page): Promise<{ receiptId: string; amount: string }> {
  const pay = main(page).locator('button').filter({ hasText: /^\s*จ่าย\s*$/ }).first();
  await expect(pay).toBeEnabled({ timeout: 30_000 });
  await markEvidence(clicked(pay));
  await snapEvidence(page, 'ก่อนกด — จ่าย');
  await pay.click();
  const dialog = page.getByRole('dialog', { name: /^ชำระเงิน/ });
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  if (!(await dialog.getByText('เงินสด', { exact: true }).count())) {
    await dialog.getByRole('combobox', { name: /วิธีการชำระเงิน/ }).click();
    await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: /^เงินสด$/ }).first().click();
  }
  const due = (await dialog.innerText()).match(/จำนวนเงินที่ต้องชำระ\s*([\d,.]+)/)?.[1]?.replace(/,/g, '') ?? '';
  if (due) await dialog.getByRole('spinbutton', { name: '* จำนวนเงินที่ได้รับ' }).fill(due);
  const paid = waitForApi(page, 'POST', '/cortex-api/invoice-payment-intents', 60_000);
  await dialog.getByRole('button', { name: 'จ่าย' }).click();
  const receipt = page.getByRole('dialog', { name: /ยืนยันการพิมพ์ใบเสร็จ/ });
  await expect(receipt).toBeVisible({ timeout: 20_000 });
  await receipt.getByRole('button', { name: /^ยืนยัน/ }).click();
  const res = await paid;
  expect(res.ok(), `ชำระเงิน ${res.status()}`).toBe(true);
  const body = (await res.json()) as { latestStatusCode?: string; receiptId?: string };
  expect(body.latestStatusCode, `ชำระเงินไม่สำเร็จ: ${JSON.stringify(body)}`).toBe('succeeded');
  await page.waitForTimeout(3_000);
  return { receiptId: body.receiptId ?? '', amount: due };
}

/** TC-001 / TC-002: กดพิมพ์ → ไม่ขึ้น "พิมพ์ไม่สำเร็จ" + ได้เอกสาร PDF */
async function printTc(page: Page, docs: { docs: GeneratedDoc[] }, tc: string, label: string, note: (t: string, d: string) => void) {
  const view = await readInvoice(page);
  await markEvidence(expected(view.header, `สถานะ ${view.status}`), clicked(printButton(page)));
  await snapEvidence(page, `ก่อนกด — พิมพ์ (${label})`);
  const r = await clickPrint(page, docs);
  const status = r.doc ? `${r.doc.status}${r.doc.error ? ` ${r.doc.error.slice(0, 160)}` : ''}` : 'ไม่มีการเรียก';
  note(tc, `${view.inv} (${view.status}) กดพิมพ์ → documents/generate ${status} · แจ้งเตือน "${r.notice || '-'}" · ไฟล์ ${r.doc?.files.map((f) => `${f.name} ${f.data.length} byte`).join(', ') || '-'} · หน้าต่างใหม่ ${r.popups.length}`);
  if (r.notice || r.doc?.error) {
    // ผลหลังกด: แจ้งเตือน (ค้างด้วย hover) + ตารางผล API ที่สคริปต์ดักได้ (ไม่ใช่หน้าจอของระบบ)
    const rows: CompareRow[] = [
      { label: 'แจ้งเตือนบนจอ', values: ['ไม่ขึ้น "พิมพ์ไม่สำเร็จ"', r.notice || '-'], same: !r.notice.includes(FAIL_TEXT) },
      { label: 'POST documents/generate', values: ['2xx', r.doc ? `${r.doc.status} ${r.doc.error?.match(/"class":"(\w+)"/)?.[1] ?? ''}`.trim() : 'ไม่มีการเรียก'], same: !!r.doc && !r.doc.error },
      { label: 'ข้อความจาก API', values: ['-', r.doc?.error?.match(/"message":"([^"]+)"/)?.[1] ?? '-'], same: !r.doc?.error },
      { label: 'เอกสาร PDF', values: ['ได้เอกสารใบแจ้งหนี้', r.pdf ? `ได้ (${r.pdf.length} byte)` : 'ไม่ได้'], same: !!r.pdf },
    ];
    await showCompareTable(page, `${tc} ผลหลังกดพิมพ์ ${view.inv} (${label})`, ['Expected', 'จริง'], rows, { side: 'right', width: '640px', top: '300px' });
    if (r.live) await markEvidence(alerted(r.noticeBox, r.notice.includes(FAIL_TEXT) ? `ไม่ขึ้น "${FAIL_TEXT}" · จริง: ${r.notice}` : r.notice));
    await snapEvidence(page, `หลังกด — แจ้งเตือน + ผล API (${label})`);
    await holdForClip(page, 1_500);
    await hideCompareTable(page);
  }
  expect(r.notice, `ต้องไม่ขึ้น "${FAIL_TEXT}"`).not.toContain(FAIL_TEXT);
  expect(r.doc?.error, 'documents/generate ต้องสำเร็จ').toBeFalsy();
  expect(r.pdf, 'ต้องได้เอกสาร PDF ใบแจ้งหนี้').toBeTruthy();
  const text = norm((await pdfPages(r.pdf!)).join(' | '));
  note(`${tc} PDF`, text.slice(0, 500));
  const shown = await snapPdf(page, r.pdf!, `ผ่าน — เอกสารใบแจ้งหนี้ ${view.inv} (${label})`, [new RegExp(view.inv), new RegExp(view.hn)]);
  await hidePdf(page);
  return { view, pdf: r.pdf!, text, marked: shown.marked };
}

test.describe('SBH-4709 พิมพ์ใบแจ้งหนี้ที่การเงิน (Retest บั๊ก "พิมพ์ไม่สำเร็จ" Report not found)', () => {
  test(
    'ผู้ป่วย UAT ใหม่: ใบแจ้งหนี้ยังไม่ชำระ → พิมพ์ + เทียบข้อมูลบนเอกสาร → ชำระเงินสด → พิมพ์ใบที่ชำระแล้ว',
    {
      tag: ['@SBH-4709', '@SBH-5293', '@SBH-5294', '@SBH-5295'],
      annotation: ['SBH-4709', 'SBH-5291', 'SBH-5292', 'SBH-5293', 'SBH-5294', 'SBH-5295'].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(1_500_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      const docs = captureGeneratedDocs(page);
      const s: State = fs.existsSync(STATE) && !process.env.SBH4709_NEW ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};

      await checkStep(page, 'Pre-condition ผู้ป่วย UAT ใหม่ + Visit Walk-in + รายการค่าใช้จ่ายที่ต้องชำระ + ใบแจ้งหนี้ (ยังไม่ชำระ)', async () => {
        if (!s.hn) {
          await page.goto('/cortex/apps');
          await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
          Object.assign(s, await openWalkIn(page, auth(), print));
          save(s);
        }
        note('ผู้ป่วย', `${s.name} · HN ${s.hn} · VN ${s.vn} · EN ${s.en}`);
        if (!s.item) {
          await openAccount(page, s.hn!, s.vn!);
          for (const code of ITEMS) {
            const ok = await addChargeItems(page, [code]).then(() => true, (e: Error) => (console.log(`    เพิ่ม ${code} ไม่ได้: ${e.message.split('\n')[0]}`), false));
            if (ok) {
              s.item = code;
              break;
            }
            await closeDialogs(page);
          }
          expect(s.item, `เพิ่มรายการที่การเงินไม่ได้ (${ITEMS.join(', ')})`).toBeTruthy();
          await closeDialogs(page);
          save(s);
        }
        if (!s.selfPay) {
          await openAccount(page, s.hn!, s.vn!);
          const r = await setRowSelfPay(page, s.item!);
          expect(r.status, 'บันทึกสิทธิแถว').toBeLessThan(300);
          s.selfPay = true;
          save(s);
        }
        if (!s.invoiceId) {
          await openAccount(page, s.hn!, s.vn!);
          const top = await topSummary(page);
          note('ยอดก่อนสร้างใบแจ้งหนี้', top.text);
          expect(top.due, 'ต้องมียอดที่ต้องชำระ').toBeGreaterThan(0);
          s.invoiceId = await createInvoicesOnly(page);
          save(s);
          await page.waitForTimeout(3_000);
          await closeDialogs(page); // ยอด > 0 ระบบเปิดหน้าต่างชำระเงินเอง — ปิดไว้ (TC-001 ต้องเป็นใบที่ยังไม่ชำระ)
        }
        note('ใบแจ้งหนี้', `id ${s.invoiceId} · รายการ ${s.item} (ชำระเอง)`);
      });

      let first: Awaited<ReturnType<typeof printTc>> | undefined;
      if (!s.paid) {
        await gotoInvoice(page, s);
        await startClip(page, 'TC-001');
        await soft(`${TC['001']} พิมพ์ใบแจ้งหนี้ที่สร้างใหม่ (ยังไม่ชำระ) ได้เอกสารใบแจ้งหนี้`, async () => {
          first = await printTc(page, docs, 'TC-001', 'ยังไม่ชำระ', note);
          expect(first.view.status, 'ใบแจ้งหนี้ต้องยังไม่ชำระ').not.toMatch(/ชำระแล้ว/);
        });

        await gotoInvoice(page, s);
        await startClip(page, 'TC-003');
        await soft(`${TC['003']} ตรวจสอบข้อมูลบนเอกสารใบแจ้งหนี้ตรงกับใบแจ้งหนี้ที่กดพิมพ์`, async () => {
          const view = await readInvoice(page);
          await markEvidence(expected(view.header, 'เลขที่ใบแจ้งหนี้ · VN'), expected(view.summary, 'ยอด'), expected(view.table, 'รายการ'));
          await snapEvidence(page, `หน้าใบแจ้งหนี้ ${view.inv} (ค่าที่จะเทียบ)`);
          await clearEvidenceMarks(page);
          const r =
            first ??
            (await printTc(page, docs, 'TC-003', 'สำหรับเทียบ', note).catch((e: Error) => {
              throw new Error(`ตรวจไม่ได้ — กดพิมพ์แล้วไม่ได้เอกสารใบแจ้งหนี้ให้เทียบ (${e.message.split('\n')[0]})`);
            }));
          const key = thaiKey(r.text);
          const has = (v: string) => !!v && (r.text.includes(v) || key.includes(thaiKey(v)));
          const rows: CompareRow[] = [
            { label: 'เลขที่ใบแจ้งหนี้', values: [view.inv, has(view.inv) ? view.inv : 'ไม่พบ'], same: has(view.inv) },
            { label: 'HN', values: [view.hn, has(view.hn) ? view.hn : 'ไม่พบ'], same: has(view.hn) },
            { label: 'ชื่อผู้ป่วย', values: [view.name, has(view.name) ? view.name : 'ไม่พบ'], same: has(view.name) },
            { label: 'VN', values: [view.vn, has(view.vn) ? view.vn : 'ไม่พบ'], same: has(view.vn) },
            ...view.codes.map((c) => ({ label: `รายการ ${c}`, values: [c, has(c) ? c : 'ไม่พบ'], same: has(c) })),
            { label: 'ราคารวม', values: [view.total, has(view.total) ? view.total : 'ไม่พบ'], same: has(view.total) },
          ];
          note('TC-003 เทียบ', rows.map((x) => `${x.label} ${x.values.join(' / ')} ${x.same ? '✓' : '✗'}`).join(' · '));
          const overlay = await showPdf(page, r.pdf, `เอกสารใบแจ้งหนี้ ${view.inv} (PDF จาก documents/generate)`, 1, { fit: 'height', textLayer: true });
          const marks: Locator[] = [];
          for (const v of [view.inv, view.hn, view.vn, view.total, ...view.codes]) {
            const m = v ? await pdfLineAt(overlay, new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))) : undefined;
            if (m) marks.push(m);
          }
          await showCompareTable(page, 'TC-003 เทียบหน้าใบแจ้งหนี้ กับ เอกสาร PDF', ['หน้าใบแจ้งหนี้', 'บนเอกสาร'], rows, { side: 'right', width: '560px' });
          if (marks.length) await markEvidence(...marks.map((m) => expected(m)));
          await holdForClip(page, 2_500);
          await snapEvidence(page, `ผ่าน — ข้อมูลบนเอกสารตรงกับใบแจ้งหนี้ ${view.inv}`);
          expect(rows.filter((x) => !x.same).map((x) => x.label), 'ข้อมูลบนเอกสารต้องตรงกับหน้าใบแจ้งหนี้').toEqual([]);
          await hideCompareTable(page);
          await hidePdf(page);
        });
        await hideCompareTable(page);
        await hidePdf(page);

        await startClip(page, 'pay');
        await checkStep(page, 'เตรียม TC-002: ชำระเงินสดครบยอดจากหน้าใบแจ้งหนี้', async () => {
          await gotoInvoice(page, s);
          const p = await payInvoiceInCash(page);
          note('ชำระเงิน', `เงินสด ${p.amount} บาท · ใบเสร็จ ${p.receiptId}`);
          s.paid = true;
          save(s);
        });
      }

      await gotoInvoice(page, s);
      await startClip(page, 'TC-002');
      await soft(`${TC['002']} พิมพ์ใบแจ้งหนี้ที่ชำระแล้ว ได้เอกสารใบแจ้งหนี้`, async () => {
        const r = await printTc(page, docs, 'TC-002', 'ชำระแล้ว', note);
        expect(r.view.status, 'ใบแจ้งหนี้ต้องชำระแล้ว').toMatch(/ชำระแล้ว/);
      });
      await startClip(page, 'after');
      finish();
    },
  );
});
