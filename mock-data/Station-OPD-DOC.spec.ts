import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { clearEvidenceMarks, expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { capturePrintJobs, pdfLineAt, pdfPages, showPdf, unzipFiles } from '../helpers/functions/print-capture';
import { gotoReception, receptionFrame } from '../helpers/functions/reception';
import { BizSim, type StepCtx } from './bizsim';
import {
  OPD, addSelectedDrug, amountDue, deleteCartRows, answerOrderAlert, chargeItems, createFormMenu, createInvoicesOnly, createPrescriptionAt, dispensePrescription, gotoEmr,
  openCpoe, payAllInCash, selectDrug, signOrders, type PrintCapture,
} from './bizsim-opd';
import { expect, test } from './fixtures';
import {
  CERTS, DOC_ISSUES, NED, PATIENT_PHONE, SARABURI, clearDoctorFilter, closePanelTab, closeViewer, docForm, fillEmpty, findDocRow, headerOf, hidePdf,
  openCertPanel, openCreateDocument, openDocVisit, saveDocument, showDoc, snapPrintMedia, viewAndPrint, type SavedDoc,
} from './station-doc';
import { norm, type NurVisit } from './station-nur';
import { closeRegVisit, options } from './station-reg';
import { SYSTEM } from './uat-er';

// หมวด DOC (เอกสารทางการแพทย์ 6 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — ผู้ใช้สั่ง 3 ธ.ค. 2026 (ทำต่อ 4 ธ.ค.)
// ผู้ใช้เลือก: Format = ต้องมีชื่อ + ตรา รพ.สระบุรี · DOC-001 ครบ 4 แบบ (ต่างด้าว / ใบขับขี่ / ลาป่วย / Fit to Fly) · DOC-002 ต่างด้าวจากเมนูเอกสาร ·
// ผู้ป่วยใหม่แยกข้อ (ลงทะเบียนพร้อมเบอร์มือถือ) ปิด Visit ท้ายข้อ · DOC-005 ATORVASTATIN เหตุผล F ส่งคำสั่งจริง + ชำระเงิน + ห้องยาจ่ายยา แล้วปิด Visit
// ใช้ Visit เดิมแทนการสร้างผู้ป่วยใหม่: DOC_VISIT=<HN>,<VN>,<EN>
// รันทีละข้อ เปิดจอ (ต้องมี NO_ASSET_CACHE=1 — ตัวแสดง PDF ใช้ worker คนละรุ่นกับไฟล์ที่ cache):
//   NO_ASSET_CACHE=1 npx playwright test -c playwright.sbh-prod.config.ts Station-OPD-DOC --headed --grep "@DOC-001" --project=chrome --no-deps --output=.cache/run-doc

const main = (page: Page) => page.getByRole('main');
const PARA = OPD.homeMed; // ยาในบัญชี (เครดิต UC) ไว้เทียบว่าเอกสาร Co-pay มีเฉพาะยาที่ชำระเอง

async function startCase(page: Page, caseId: string, title: string) {
  test.setTimeout(60 * 60_000);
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

/** เตรียม: ผู้ป่วยใหม่ (มีเบอร์มือถือ) + Visit Walk-in + ลงตาราง + เช็คอิน + คัดกรอง → เปิด EMR */
async function prepare(c: Case, page: Page, caseId: string): Promise<NurVisit | undefined> {
  let v: NurVisit | undefined;
  await c.run.step('เตรียม: ผู้ป่วยใหม่ (มีเบอร์มือถือ) + Visit + ลงตาราง + เช็คอิน + คัดกรอง', async (s) => {
    const reuse = process.env.DOC_VISIT?.split(',');
    if (reuse?.length === 3) {
      const [hn, vn, en] = reuse;
      v = { hn, vn, en, patient: { firstName: '', familyName: '' } } as unknown as NurVisit;
      s.note(`ใช้ Visit เดิม HN ${hn} · VN ${vn} · EN ${en}`);
    } else {
      const r = await openDocVisit(page, c.authorization(), c.print, caseId);
      v = r.v;
      for (const n of r.notes) s.note(n);
    }
    c.open.set(v!.vn, v!.hn);
    Object.assign(c.run.facts, { hn: v!.hn, vn: v!.vn, en: v!.en, name: `${v!.patient.firstName} ${v!.patient.familyName}` });
    s.provide('visit');
  }, { pre: true });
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

/** แสดง PDF ซ้อนบนจอ ตีกรอบบรรทัดที่ตรวจ แล้วถ่ายภาพ */
async function snapDoc(page: Page, doc: SavedDoc, caption: string, lines: (string | RegExp)[]) {
  const { marks, overlay } = await showDoc(page, doc.pdf, caption, lines);
  await markEvidence(...(marks.length ? marks : [overlay]).map((m) => expected(m)));
  await snapEvidence(page, caption);
  await hidePdf(page);
}

/** หัวเอกสารต้องมีชื่อ รพ.สระบุรี (ตามเกณฑ์ที่ผู้ใช้เลือก — ตราดูจากภาพ) */
async function checkSaraburi(s: StepCtx, page: Page, doc: SavedDoc, name: string, header: string, def = DOC_ISSUES.saraburiTemplate) {
  if (SARABURI.test(header)) {
    s.note(`${name}: หัวเอกสารมีชื่อ รพ.สระบุรี — ตรวจตราในภาพ`);
    return;
  }
  const { overlay, marks } = await showDoc(page, doc.pdf, `${name} — หัวเอกสาร`, [/ตราโรงพยาบาล|โรงพยาบาลเอชแล็บ|วันที่พิมพ์|Printed Date/]);
  await s.bug(def, `${name}: หัวเอกสารไม่มีชื่อ / ตรา รพ.สระบุรี · ข้อความหัว: "${header.slice(0, 120)}"`, { target: marks[0] ?? overlay });
  await hidePdf(page);
}

/** ใบต่างด้าว: กรอกส่วนนายจ้าง + ความเห็นแพทย์ + สรุปผล (ผลตรวจ 7 ข้อตั้งต้น = ปกติ) */
async function fillForeign(page: Page): Promise<string[]> {
  const f = docForm(page);
  const ph = (t: string) => f.getByPlaceholder(t, { exact: true });
  await ph('ชื่อนายจ้าง').fill('นายจ้างทดสอบ DOC');
  await ph('ชื่อสถานประกอบการ').fill('สถานประกอบการทดสอบ DOC');
  await ph('ที่อยู่ปัจจุบัน (นายจ้าง/สถานประกอบการ)').fill('99 ถนนทดสอบ ต.ปากเพรียว อ.เมืองสระบุรี จ.สระบุรี');
  await ph('เบอร์โทรศัพท์ (นายจ้าง/สถานประกอบการ)').fill('036123456');
  await ph('เบอร์โทรศัพท์มือถือ (นายจ้าง/สถานประกอบการ)').fill('0812345678');
  await ph('สรุปความเห็นของแพทย์').fill('สุขภาพแข็งแรง (ทดสอบ E2E DOC)');
  await f.getByText('ผ่านการตรวจสุขภาพ สามารถปฏิบัติงานได้ แต่อยู่ติดตามผลการตรวจยืนยันและให้การรักษา', { exact: true }).click();
  const rest = await fillEmpty(page, 'ทดสอบ E2E DOC');
  return ['นายจ้าง / สถานประกอบการ / ที่อยู่ / เบอร์', 'ความเห็นแพทย์', 'สรุปผล: ผ่าน ติดตามผล', ...rest];
}

/** ตรวจใบต่างด้าว (ปัญหาเดิม: แสดงผลไม่ครบ) — เบอร์มือถือผู้ป่วย · ติ๊กผลตรวจ 7 ข้อ · สรุปผลการตรวจ */
async function checkForeign(s: StepCtx, page: Page, doc: SavedDoc, where: string) {
  const t = doc.text;
  const part1 = t.split('ส่วนที่ 2')[0] ?? t;
  const ticks = (t.match(/[1-7]\. ผลการตรวจ[^X]{0,40}X/g) ?? []).length;
  const summary = /สรุปผลการตรวจ ผ่านการตรวจสุขภาพ/.test(t);
  const phone = part1.includes(PATIENT_PHONE);
  s.note(`${where}: เอกสาร ${doc.id} · เบอร์มือถือผู้ป่วย ${phone ? `แสดง ${PATIENT_PHONE}` : 'ว่าง'} · ติ๊กผลตรวจ ${ticks}/7 · สรุปผลการตรวจ ${summary ? 'แสดง' : 'ไม่แสดง'}`);
  const blanks = [/อาชีพ\s+ประเทศ/.test(t) && 'อาชีพ', /ประเทศ\s+สัญชาติ/.test(t) && 'ประเทศ', /สัญชาติ\s+ที่อยู่/.test(t) && 'สัญชาติ'].filter(Boolean);
  if (blanks.length) s.note(`${where}: ช่อง ${blanks.join(' / ')} ว่าง (ผู้ป่วยลงทะเบียนไม่ได้กรอกข้อมูลนี้)`);
  const missing = [!phone && `เบอร์มือถือผู้ป่วย (ลงทะเบียน ${PATIENT_PHONE}) ไม่แสดง`, ticks < 7 && `ติ๊กผลตรวจได้ ${ticks}/7 ข้อ`, !summary && 'ไม่แสดงสรุปผลการตรวจ'].filter(Boolean) as string[];
  if (missing.length) {
    const { overlay, marks } = await showDoc(page, doc.pdf, `${where} — ใบต่างด้าว`, [/เบอร์โทรศัพท์ \(มือถือ\)/, /สรุปผลการตรวจ/]);
    await s.bug(DOC_ISSUES.foreignIncomplete, `${where}: ${missing.join(' · ')}`, { target: marks[0] ?? overlay });
    await hidePdf(page);
  } else {
    s.fixed(DOC_ISSUES.foreignIncomplete, `${where}: เบอร์มือถือผู้ป่วย + ติ๊กผลตรวจครบ 7 ข้อ + สรุปผลการตรวจ แสดงครบ`);
    await snapDoc(page, doc, `${where} — ใบต่างด้าว`, [new RegExp(`\\(มือถือ\\) ${PATIENT_PHONE}`), /1\. ผลการตรวจวัณโรค/, /สรุปผลการตรวจ/]);
  }
  await checkSaraburi(s, page, doc, `${where} ใบต่างด้าว`, headerOf(t, /ส่วนที่ 1/));
}

/** ตรวจ Fit to Fly (ปัญหาเดิม: แสดงข้อมูลไม่ถูกต้อง) — Sex / Age / Birth Date ในเอกสารภาษาอังกฤษ */
async function checkFitToFly(s: StepCtx, page: Page, doc: SavedDoc) {
  const t = doc.text;
  const sex = t.match(/Sex\s+(\S+)/)?.[1] ?? '';
  const age = t.match(/Age\s+(.+?)\s+(?:Room|Sex)/)?.[1] ?? '';
  const birth = t.match(/Birth Date\s+(\S+)/)?.[1] ?? '';
  s.note(`Fit to Fly: เอกสาร ${doc.id} · Sex "${sex}" · Age "${age}" · Birth Date "${birth}"`);
  const wrong = [
    /^(male|female)$/.test(sex) && `Sex เป็นค่าดิบ "${sex}"`,
    /[ก-๙]/.test(age) && `Age เป็นภาษาไทย "${age}"`,
    /^\d{4}-\d{2}-\d{2}$/.test(birth) && `Birth Date รูปแบบ ${birth} (ไม่ตรงกับวันที่อื่นในเอกสารที่เป็น วว/ดด/ปปปป)`,
  ].filter(Boolean) as string[];
  if (wrong.length) {
    const { overlay, marks } = await showDoc(page, doc.pdf, 'Fit to Fly', [/Birth Date/, /Sex/]);
    await s.bug(DOC_ISSUES.fitToFly, `Fit to Fly: ${wrong.join(' · ')}`, { target: marks[0] ?? overlay });
    await hidePdf(page);
  } else {
    s.fixed(DOC_ISSUES.fitToFly, 'Fit to Fly: Sex / Age / Birth Date ถูกต้อง');
    await snapDoc(page, doc, 'Fit to Fly', [/Birth Date/, /Sex/]);
  }
  await checkSaraburi(s, page, doc, 'Fit to Fly', headerOf(t, /Patient Details/));
}

/** เมนูเอกสาร: หาแถวเอกสาร (ตัวกรองแพทย์ตั้งต้นทำให้ไม่เห็น = พบเพิ่ม) */
async function docRow(s: StepCtx, page: Page, name: string | RegExp, where: string): Promise<Locator> {
  const r = await findDocRow(page, name);
  s.note(`${where}: ตัวกรองแพทย์ตั้งต้น "${r.filterTag || '-'}" · เห็นเอกสาร ${r.visible ? 'ทันที' : 'ไม่เห็น ("ไม่มีข้อมูล")'}`);
  if (!r.visible) {
    if (r.filterTag) {
      await s.bug(DOC_ISSUES.docFilter, `${where}: เมนูเอกสารตั้งตัวกรองแพทย์ = "${r.filterTag}" ให้เอง ตาราง "ไม่มีข้อมูล" ทั้งที่เพิ่งสร้างเอกสาร (เอกสารไม่ได้บันทึกแพทย์ไว้ ช่องแพทย์ในตารางเป็น "-") → ต้องกดลบตัวกรองก่อนถึงเห็น`, { target: r.table });
      await clearDoctorFilter(page, r.tag, r.row);
    } else await expect(r.row, `${where}: ต้องเห็นเอกสาร`).toBeVisible({ timeout: 30_000 });
  }
  s.note(`${where}: แถว "${norm(await r.row.innerText()).slice(0, 140)}"`);
  return r.row;
}

/** ภาพหน้าที่จะพิมพ์ (.rpv-print__zone img) ไม่ขาว: สัดส่วนจุดที่ไม่ใช่สีขาว */
async function printZoneInk(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const img = document.querySelector('.rpv-print__zone img') as HTMLImageElement | null;
    if (!img) return -1;
    if (!img.complete) await new Promise((r) => img.addEventListener('load', r, { once: true }));
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = Math.round((300 * img.naturalHeight) / Math.max(1, img.naturalWidth));
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let ink = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && d[i] + d[i + 1] + d[i + 2] < 600) ink++;
    return ink / (d.length / 4);
  });
}

/** ตัวแสดง PDF → Print → ตรวจหน้าพิมพ์ไม่ขาว (ปัญหาเดิม DOC-003) */
async function previewAndPrint(s: StepCtx, page: Page, row: Locator, where: string) {
  const p = await viewAndPrint(page, row);
  if (p.error) throw new Error(`${where}: ตัวแสดงเอกสารขึ้น error "${p.error}"`);
  s.note(`${where}: ตัวแสดงเอกสาร "${p.viewerText.slice(0, 100)}"`);
  const ink = await printZoneInk(page);
  s.note(`${where}: กด Print → เรียกหน้าต่างพิมพ์ ${p.printCalls} ครั้ง · ภาพหน้าที่จะพิมพ์ ${p.printImages.join(', ') || '-'} · มีเนื้อหา ${(ink * 100).toFixed(1)}% ของหน้า`);
  if (ink < 0.005) await s.bug(DOC_ISSUES.printPreviewBlank, `${where}: กด Print ในตัวแสดงเอกสาร → หน้าที่ส่งไปพิมพ์เป็นหน้าขาว (เนื้อหา ${(ink * 100).toFixed(2)}%)`, { target: p.viewer });
  else {
    s.fixed(DOC_ISSUES.printPreviewBlank, `${where}: หน้าที่ส่งไปพิมพ์มีเนื้อหา (${(ink * 100).toFixed(1)}%)`);
    await snapPrintMedia(page, `${where} — หน้าที่ส่งไปพิมพ์`);
  }
  await closeViewer(page);
}

// ─────────────────────────────────────────────────────────────────────────────
test(`DOC-001 สร้างใบรับรองแพทย์จากหน้า ใบรับรองแพทย์ (${SYSTEM})`, { tag: '@DOC-001' }, async ({ page }) => {
  const c = await startCase(page, 'DOC-001', 'สร้างใบรับรองแพทย์จากหน้า ใบรับรองแพทย์');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'DOC-001');
    const certs: [keyof typeof CERTS, string][] = [['foreign', 'ใบต่างด้าว'], ['driver', 'ใบขับขี่'], ['sick', 'ใบลาป่วย'], ['fly', 'Fit to Fly']];
    for (const [key, short] of certs) {
      await run.step(`${short}: เมนูขวา ใบรับรองแพทย์ → กรอกข้อมูล → บันทึก`, async (s) => {
        await emr(page, v!);
        await openCertPanel(page, CERTS[key]);
        let fills: string[];
        if (key === 'foreign') fills = await fillForeign(page);
        else if (key === 'fly') {
          const f = docForm(page);
          await f.getByText('เดินทางโดยสารบนเครื่องบินได้ตามปกติ', { exact: true }).click();
          await f.getByText('ไม่มี', { exact: true }).click();
          await f.getByText('ชั้นประหยัด', { exact: true }).click();
          await f.getByPlaceholder('ความต้องการพิเศษอื่นๆ').fill('ทดสอบ E2E DOC Fit to Fly');
          fills = ['เดินทางได้ตามปกติ', 'รถเข็น ไม่มี', 'ชั้นประหยัด', 'ความต้องการพิเศษ', ...(await fillEmpty(page, 'ทดสอบ E2E DOC'))];
        } else fills = await fillEmpty(page, `ทดสอบ E2E DOC ${short}`);
        s.note(`${short}: กรอก ${fills.join(' · ').slice(0, 260)}`);
        const doc = await saveDocument(page, c.authorization(), CERTS[key]);
        s.note(`${short}: บันทึกได้ เอกสาร ${doc.id} · ข้อความ "${doc.text.slice(0, 160)}"`);
        expect(doc.text, 'เอกสารต้องเป็นของผู้ป่วย Visit นี้').toContain(`HN ${v!.hn}`);
        if (key === 'foreign') await checkForeign(s, page, doc, 'DOC-001');
        else if (key === 'fly') await checkFitToFly(s, page, doc);
        else {
          await snapDoc(page, doc, short, [new RegExp(`HN ${v!.hn}`), /ความเห็น|วินิจฉัย/]);
          await checkSaraburi(s, page, doc, short, doc.text.slice(0, 160));
        }
        await closePanelTab(page, 'ใบรับรองแพทย์');
      }, { needs: ['visit'] });
    }
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DOC-002 สร้างใบรับรองแพทย์จากหน้า Document (${SYSTEM})`, { tag: '@DOC-002' }, async ({ page }) => {
  const c = await startCase(page, 'DOC-002', 'สร้างใบรับรองแพทย์จากหน้า Document (เลือกชนิดเอกสาร)');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'DOC-002');
    await run.step('1–3 เมนูเอกสาร (ซ้าย) → สร้างเอกสาร → ประเภท ใบรับรองแพทย์ → ใบต่างด้าว', async (s) => {
      await emr(page, v!);
      const type = await openCreateDocument(page, 'ใบรับรองแพทย์', CERTS.foreign);
      await markEvidence(expected(type), expected(docForm(page)));
      await snapEvidence(page, 'สร้างเอกสาร — ใบรับรองแพทย์ต่างด้าว');
      s.note(`ประเภท "${(await type.innerText()).trim()}" → ${CERTS.foreign}`);
      s.provide('form');
    }, { needs: ['visit'] });
    await run.step('4 กรอกข้อมูล แล้วกดบันทึก', async (s) => {
      s.note(`กรอก ${(await fillForeign(page)).join(' · ').slice(0, 200)}`);
      const doc = await saveDocument(page, c.authorization(), CERTS.foreign);
      s.note(`บันทึกได้ เอกสาร ${doc.id}`);
      expect(doc.text, 'เอกสารต้องเป็นของผู้ป่วย Visit นี้').toContain(`HN ${v!.hn}`);
      await checkForeign(s, page, doc, 'DOC-002');
      await closePanelTab(page, 'สร้างเอกสาร');
    }, { needs: ['form'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DOC-003 พิมพ์ใบรับรองแพทย์ (${SYSTEM})`, { tag: '@DOC-003' }, async ({ page }) => {
  const c = await startCase(page, 'DOC-003', 'พิมพ์ใบรับรองแพทย์');
  const { run } = c;
  let doc: SavedDoc | undefined;
  let row: Locator | undefined;
  try {
    const v = await prepare(c, page, 'DOC-003');
    await run.step('เตรียม: สร้างใบรับรองแพทย์ใบขับขี่ (เมนูขวา)', async (s) => {
      await emr(page, v!);
      await openCertPanel(page, CERTS.driver);
      s.note(`กรอก ${(await fillEmpty(page, 'ทดสอบ E2E DOC-003')).join(' · ').slice(0, 160)}`);
      doc = await saveDocument(page, c.authorization(), CERTS.driver);
      s.note(`เอกสาร ${doc.id}`);
      await closePanelTab(page, 'ใบรับรองแพทย์');
      s.provide('doc');
    }, { pre: true, needs: ['visit'] });
    await run.step('1 เลือกดูเมนู เอกสาร ที่ Side bar ทางซ้ายมือ', async (s) => {
      row = await docRow(s, page, /ใบขับขี่|Driv/i, 'EMR');
      await markEvidence(expected(row));
      await snapEvidence(page, 'เมนูเอกสาร — แถวใบรับรองแพทย์');
      s.provide('row');
    }, { needs: ['doc'] });
    await run.step('2 คลิกพิมพ์เอกสาร (Preview Print)', async (s) => {
      await previewAndPrint(s, page, row!, 'EMR');
    }, { needs: ['row'] });
    await run.step('3 ตรวจสอบข้อมูลบนเอกสารว่าตรงกับ Visit', async (s) => {
      const t = doc!.text;
      const name = `${v!.patient.firstName} ${v!.patient.familyName}`.trim();
      const checks = { [`HN ${v!.hn}`]: t.includes(`HN ${v!.hn}`), [`ชื่อ ${name}`]: !name || t.includes(name), 'แพทย์ ดร. วิชัย': /วิชัย/.test(t) };
      s.note(`ข้อมูลบนเอกสาร: ${Object.entries(checks).map(([k, ok]) => `${k} ${ok ? '✓' : '✗'}`).join(' · ')}`);
      await snapDoc(page, doc!, 'ใบขับขี่ — ข้อมูลตรงกับ Visit', [new RegExp(`HN ${v!.hn}`), /วิชัย/]);
      expect(Object.values(checks).every(Boolean), 'ข้อมูลบนเอกสารต้องตรงกับ Visit').toBe(true);
      await checkSaraburi(s, page, doc!, 'ใบขับขี่', t.slice(0, 160));
    }, { needs: ['doc'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DOC-004 ออกใบรับรองแพทย์ย้อนหลัง (เวชระเบียน) (${SYSTEM})`, { tag: '@DOC-004' }, async ({ page }) => {
  const c = await startCase(page, 'DOC-004', 'ออกใบรับรองแพทย์ย้อนหลัง (เวชระเบียน)');
  const { run } = c;
  let row: Locator | undefined;
  try {
    const v = await prepare(c, page, 'DOC-004');
    await run.step('เตรียม: สร้างใบรับรองแพทย์ลาป่วย (เมนูขวา) แล้วปิด Visit', async (s) => {
      await emr(page, v!);
      await openCertPanel(page, CERTS.sick);
      s.note(`กรอก ${(await fillEmpty(page, 'ทดสอบ E2E DOC-004')).join(' · ').slice(0, 160)}`);
      const doc = await saveDocument(page, c.authorization(), CERTS.sick);
      s.note(`เอกสาร ${doc.id}`);
      await closePanelTab(page, 'ใบรับรองแพทย์');
      s.note(await closeRegVisit(page, v!.hn, v!.vn));
      c.open.delete(v!.vn);
      s.provide('doc');
    }, { pre: true, needs: ['visit'] });
    await run.step('1 ค้นหาผู้ป่วยที่แอพ เวชระเบียน', async (s) => {
      await gotoReception(page);
      const box = receptionFrame(page).getByRole('textbox').first();
      await box.fill(v!.hn);
      await markEvidence(filled(box));
      await snapEvidence(page, 'ก่อนกด — ค้นหา HN');
      await box.press('Enter');
      await page.waitForURL(new RegExp(`/patients/${v!.hn}`), { timeout: 90_000 });
      await expect(page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' })).toBeVisible({ timeout: 120_000 });
      s.note(`หน้าผู้ป่วย ${page.url().replace(/^https?:\/\/[^/]+/, '')}`);
      s.provide('patient');
    }, { needs: ['doc'] });
    await run.step('2–3 เลือก เอกสาร ที่ Side bar ซ้ายมือ → เลือกเอกสารที่ต้องการ', async (s) => {
      row = await docRow(s, page, /ลาป่วย|Sick/i, 'เวชระเบียน');
      await markEvidence(expected(row));
      await snapEvidence(page, 'เวชระเบียน — เมนูเอกสาร');
      s.provide('row');
    }, { needs: ['patient'] });
    await run.step('4 พิมพ์เอกสาร', async (s) => {
      await previewAndPrint(s, page, row!, 'เวชระเบียน');
    }, { needs: ['row'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

/** ตะกร้า: แก้เหตุผลยานอกบัญชีเป็น F (ชำระเอง) */
async function setNedReasonF(page: Page): Promise<string> {
  const row = main(page).getByRole('row').filter({ hasText: `[${NED.code}]` }).first();
  await row.locator('[aria-label="edit"]').first().click();
  const item = main(page).locator('.ant-form-item').filter({ has: page.locator('label', { hasText: /^เหตุผล$/ }) }).first();
  await expect(item).toBeVisible({ timeout: 30_000 });
  const before = norm(await item.innerText()).replace(/^เหตุผล\s*/, '');
  await item.locator('.ant-select').first().click();
  await options(page).filter({ hasText: /^F/ }).first().click();
  await markEvidence(filled(item));
  await snapEvidence(page, 'ก่อนกด — เหตุผล F ชำระเอง');
  await main(page).locator('button').filter({ hasText: /^\s*บันทึก\s*$/ }).filter({ visible: true }).first().click();
  await page.waitForTimeout(4_000);
  return before;
}

/** แถบเมนูขวาค้างกางบังปุ่มของแผงคำสั่งการรักษา → คลิกหัวแท็บแผงเพื่อหุบ (ห้ามกดปักหมุด — screens/er.md) */
async function collapseCareMenu(page: Page) {
  await page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first().click().catch(() => undefined);
  await page.mouse.move(400, 600);
  await page.waitForTimeout(1_000);
}

test(`DOC-005 ออกเอกสารร่วมจ่าย (Co-pay) (${SYSTEM})`, { tag: '@DOC-005' }, async ({ page }) => {
  const c = await startCase(page, 'DOC-005', 'ออกเอกสารร่วมจ่าย (Co-pay)');
  const { run } = c;
  let pdfText = '';
  let pdf: Buffer | undefined;
  let rx: string | undefined;
  try {
    const v = await prepare(c, page, 'DOC-005');
    await run.step(`เตรียม: สั่งยานอกบัญชี ${NED.code} (เหตุผล F ชำระเอง) + ยาในบัญชี ${PARA.code}`, async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await page.mouse.move(400, 600);
      for (const d of [NED, PARA]) {
        await selectDrug(page, d.code);
        await page.waitForTimeout(2_000);
        const r = await addSelectedDrug(page, d.code, d.qty);
        if (r.alert) await answerOrderAlert(page, 'DOC-005');
        await page.mouse.move(400, 600);
      }
      s.note(`เหตุผลเดิมของ ${NED.code}: "${(await setNedReasonF(page)).slice(0, 80)}" → แก้เป็น F (ชำระเอง)`);
      const total = main(page).getByText('รวมค่าใช้จ่าย (วันนี้)').locator('xpath=following::table[1]');
      s.note(`รวมค่าใช้จ่าย (วันนี้): ${norm(await total.innerText().catch(() => '')).slice(0, 160)}`);
      s.provide('cart');
    }, { pre: true, needs: ['visit'] });
    await run.step('1–2 เมนู สร้างฟอร์ม (Side bar ขวา) / ปุ่ม พิมพ์ Co-pay → เลือกประเภทฟอร์ม', async (s) => {
      // เมนูขวาที่เปิดจาก "สร้างฟอร์ม" ค้างบังปุ่ม พิมพ์ Co-pay (รอบแรก 3 ธ.ค.) → กด Co-pay ก่อน แล้วค่อยดูเมนูสร้างฟอร์มท้าย step
      await emr(page, v!);
      await openCpoe(page);
      await collapseCareMenu(page);
      const btn = main(page).getByRole('button', { name: /พิมพ์ Co-pay/ }).first();
      await expect(btn, 'ต้องมีปุ่ม พิมพ์ Co-pay เมื่อมียาชำระเอง').toBeVisible({ timeout: 30_000 });
      await btn.scrollIntoViewIfNeeded();
      await markEvidence(expected(btn));
      await snapEvidence(page, 'ก่อนกด — พิมพ์ Co-pay');
      const gen = page.waitForResponse((r) => r.request().method() === 'POST' && /documents\/generate/.test(r.url()), { timeout: 60_000 });
      await btn.click({ timeout: 8_000 }).catch(() => btn.dispatchEvent('click'));
      const res = await gen;
      expect(res.status(), 'สร้างเอกสาร Co-pay').toBeLessThan(300);
      let body = await res.body();
      if (body.subarray(0, 2).toString() === 'PK') body = unzipFiles(body)[0].data;
      pdf = body;
      pdfText = norm((await pdfPages(body)).join(' '));
      s.note(`เอกสาร Co-pay: "${pdfText.slice(0, 200)}"`);
      s.provide('copay');
      const forms = await createFormMenu(page);
      s.note(`เมนูสร้างฟอร์ม มี ${forms.forms.join(' / ')} (ไม่มีฟอร์ม Co-pay → ใช้ปุ่ม พิมพ์ Co-pay ในหน้าคำสั่งการรักษา)`);
      await page.mouse.move(400, 600);
    }, { needs: ['cart'] });
    await run.step('3–4 ตรวจสอบว่าเอกสารมีเฉพาะยาที่ต้องชำระเอง', async (s) => {
      const doc = { id: 'co-pay', pdf: pdf!, text: pdfText, notice: page.locator('body') } as SavedDoc;
      const hasNed = /ATORVASTATIN/.test(pdfText);
      const hasPara = /PARACETAMOL/.test(pdfText);
      s.note(`ATORVASTATIN (ชำระเอง) ${hasNed ? 'อยู่ในเอกสาร' : 'ไม่อยู่'} · PARACETAMOL (เครดิต UC) ${hasPara ? 'อยู่ในเอกสาร ✗' : 'ไม่อยู่ ✓'}`);
      await snapDoc(page, doc, 'Co-pay — รายการยา', [/ATORVASTATIN/, /หนังสือแสดงความประสงค์/]);
      expect(hasNed && !hasPara, 'เอกสารต้องมีเฉพาะยาที่ชำระเอง').toBe(true);
      const header = headerOf(pdfText, /1\. ข้อมูลผู้ป่วย/);
      if (SARABURI.test(header)) s.fixed(DOC_ISSUES.copayTemplate, 'หัวเอกสาร Co-pay เป็น รพ.สระบุรี');
      else {
        const { overlay, marks } = await showDoc(page, pdf!, 'Co-pay — หัวเอกสาร', [/หนังสือแสดงความประสงค์/]);
        await s.bug(DOC_ISSUES.copayTemplate, `หัวเอกสาร Co-pay: "${header.slice(0, 120)}"`, { target: marks[0] ?? overlay });
        await hidePdf(page);
      }
    }, { needs: ['copay'] });
    await run.step('เตรียมปิด Visit: ส่งคำสั่ง → ห้องยาสร้างใบยา → ชำระเงิน → จ่ายยา', async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await collapseCareMenu(page);
      const r = await signOrders(page, 'Station-OPD DOC-005');
      expect(r.accepted, `ส่งคำสั่งไม่สำเร็จ: ${r.error}`).toBe(true);
      const p = await createPrescriptionAt(page, v!.hn, NED.code);
      if (!p.prescriptionId) throw new Error(`สร้างใบยาไม่สำเร็จ: ${p.error}`);
      rx = p.prescriptionId;
      s.note(`ใบยา ${rx}`);
      s.note(`รายการค่าใช้จ่าย: ${(await chargeItems(page, v!.hn, v!.vn)).join(' | ').slice(0, 220)}`);
      if ((await amountDue(page)) > 0) {
        const paid = await payAllInCash(page);
        s.note(`ชำระ ${paid.amount.toFixed(2)} (${paid.receiptId})`);
      } else s.note(`ยอดต้องชำระ 0.00 → สร้างใบแจ้งหนี้ ${await createInvoicesOnly(page)}`);
      for (const n of await dispensePrescription(page, v!.hn, rx)) s.note(n);
    }, { pre: true, needs: ['cart'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

test(`DOC-006 ออกเอกสาร Refer Out (ใบส่งตัว) (${SYSTEM})`, { tag: '@DOC-006' }, async ({ page }) => {
  const c = await startCase(page, 'DOC-006', 'ออกเอกสาร Refer Out (ใบส่งตัว)');
  const { run } = c;
  let doc: SavedDoc | undefined;
  const REFER = 'แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ';
  try {
    const v = await prepare(c, page, 'DOC-006');
    await run.step('1 เลือกเมนูสร้างเอกสาร Refer Out (เอกสาร → สร้างเอกสาร → ส่งไปรักษาต่อ)', async (s) => {
      await emr(page, v!);
      const type = await openCreateDocument(page, 'ส่งไปรักษาต่อ', REFER);
      await markEvidence(expected(type), expected(docForm(page)));
      await snapEvidence(page, 'สร้างเอกสาร — ใบส่งตัว');
      s.note(`ประเภท ส่งไปรักษาต่อ → ${REFER}`);
      s.provide('form');
    }, { needs: ['visit'] });
    await run.step('2 กรอกสถานพยาบาลปลายทาง เหตุผลการส่งต่อ และสรุปการรักษา', async (s) => {
      const f = docForm(page);
      const dest = f.getByPlaceholder('สถานพยาบาลปลายทาง');
      await dest.click();
      await dest.fill('พระพุทธบาท');
      await options(page).filter({ hasText: /^โรงพยาบาลพระพุทธบาท$/ }).first().click();
      await f.getByText('รับไว้รักษาต่อ', { exact: true }).click();
      const dx = f.getByPlaceholder('การวินิจฉัยโรคขั้นต้น');
      await dx.click();
      await dx.fill('J00');
      await expect(options(page).first()).toBeVisible({ timeout: 20_000 });
      await options(page).first().click();
      await f.getByPlaceholder('สาเหตุการส่งต่อ').fill('ส่งต่อเพื่อรับการรักษาต่อเนื่องใกล้บ้าน (ทดสอบ E2E DOC)');
      await f.getByPlaceholder('ประวัติการเจ็บป่วยปัจจุบัน').fill('ปวดศีรษะ 1 วัน ไม่มีไข้');
      await f.getByPlaceholder('การรักษาที่ได้ให้ไว้แล้ว').fill('ซักประวัติ ตรวจร่างกาย ให้ยาบรรเทาอาการ');
      const values = await f.locator('input,textarea').evaluateAll((es) => es.map((e) => { const i = e as HTMLInputElement; return i.type === 'radio' ? (i.checked ? 'รับไว้รักษาต่อ' : '') : i.value ? `${i.placeholder}=${i.value}` : ''; }).filter(Boolean));
      s.note(`กรอก ${values.join(' · ').slice(0, 300)}`);
      s.provide('filled');
    }, { needs: ['form'] });
    await run.step('3 กดบันทึก และพิมพ์ใบส่งตัว', async (s) => {
      const before = c.print.jobs.length;
      doc = await saveDocument(page, c.authorization(), REFER);
      const job = await c.print.next(before, 15_000);
      s.note(`บันทึกได้ เอกสาร ${doc.id} · ส่งพิมพ์อัตโนมัติ ${job ? 'มี' : 'ไม่มี'} · ข้อความ "${doc.text.slice(0, 220)}"`);
      expect(doc.text, 'ใบส่งตัวต้องมีปลายทาง').toContain('โรงพยาบาลพระพุทธบาท');
      const from = doc.text.match(/จาก\s+(\S+)/)?.[1] ?? '';
      const logo = /ตราโรงพยาบาล/.test(doc.text);
      s.note(`ช่อง "จาก" = "${from === 'ถึง' ? '' : from}" · ${logo ? 'หัวเอกสารเป็นข้อความ "ตราโรงพยาบาล" (ไม่ใช่ตราจริง)' : 'ไม่มีข้อความแทนตรา'}`);
      await snapDoc(page, doc, 'ใบส่งตัว', [/ใบส่งต่อผู้ป่วย/, /โรงพยาบาลพระพุทธบาท/]);
      if (!SARABURI.test(doc.text.slice(0, 120)) || logo || from === 'ถึง') {
        const { overlay, marks } = await showDoc(page, doc.pdf, 'ใบส่งตัว — หัวเอกสาร', [/ตราโรงพยาบาล/, /^จาก/]);
        await s.bug(DOC_ISSUES.referTemplate, `ใบส่งตัว: ${[logo && 'หัวเอกสารมีแค่ข้อความ "ตราโรงพยาบาล"', from === 'ถึง' && 'ช่อง "จาก" ว่าง', !SARABURI.test(doc.text.slice(0, 120)) && 'ไม่มีชื่อ รพ.สระบุรี'].filter(Boolean).join(' · ')}`, { target: marks[0] ?? overlay });
        await hidePdf(page);
      } else s.fixed(DOC_ISSUES.referTemplate, 'ใบส่งตัวมีชื่อ + ตรา รพ.สระบุรี และช่อง "จาก"');
      await closePanelTab(page, 'สร้างเอกสาร');
    }, { needs: ['filled'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});

// ภาพหัวเอกสาร Co-pay แบบไม่มีป้าย "Expected" สำหรับการ์ดบั๊ก (ผู้ใช้เลือก "รัน Co-pay ใหม่" 4 ธ.ค.) — ผู้ป่วยใหม่ → สั่งยา F → พิมพ์ Co-pay → ลบ Order ร่าง → ปิด Visit
test(`DOC-005 ภาพ Co-pay ไม่มีป้าย (${SYSTEM})`, { tag: '@DOC-005-IMG' }, async ({ page }) => {
  const c = await startCase(page, 'DOC-005-IMG', 'ภาพหัวเอกสาร Co-pay (ไม่มีป้าย)');
  const { run } = c;
  try {
    const v = await prepare(c, page, 'DOC-005-IMG');
    await run.step(`เตรียม: สั่งยานอกบัญชี ${NED.code} (เหตุผล F) + ${PARA.code}`, async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await page.mouse.move(400, 600);
      for (const d of [NED, PARA]) {
        await selectDrug(page, d.code);
        await page.waitForTimeout(2_000);
        const r = await addSelectedDrug(page, d.code, d.qty);
        if (r.alert) await answerOrderAlert(page, 'DOC-005');
        await page.mouse.move(400, 600);
      }
      s.note(`เหตุผลเดิม "${(await setNedReasonF(page)).slice(0, 60)}" → F`);
      s.provide('cart');
    }, { pre: true, needs: ['visit'] });
    await run.step('พิมพ์ Co-pay → ภาพหัวเอกสาร (ไม่มีป้าย)', async (s) => {
      await collapseCareMenu(page);
      const btn = main(page).getByRole('button', { name: /พิมพ์ Co-pay/ }).first();
      await expect(btn).toBeVisible({ timeout: 30_000 });
      const gen = page.waitForResponse((r) => r.request().method() === 'POST' && /documents\/generate/.test(r.url()), { timeout: 60_000 });
      await btn.click({ timeout: 8_000 }).catch(() => btn.dispatchEvent('click'));
      let body = await (await gen).body();
      if (body.subarray(0, 2).toString() === 'PK') body = unzipFiles(body)[0].data;
      const overlay = await showPdf(page, body, 'เอกสาร Co-pay (DOC-005)', 1, { fit: 'height', textLayer: true });
      const head = await pdfLineAt(overlay, /หนังสือแสดงความประสงค์/);
      const drug = await pdfLineAt(overlay, /ATORVASTATIN/);
      for (const [name, marks] of [['DOC-005 Co-pay หัวเอกสารโรงพยาบาลเอชแล็บ', [head]], ['DOC-005 Co-pay มีเฉพาะยาชำระเอง', [drug]]] as const) {
        await markEvidence(...marks.filter((m): m is Locator => !!m));
        await page.waitForTimeout(500);
        await page.screenshot({ path: `clips/BizSim sbh-prod 2026-12-03/clean/${name}.png` });
        await clearEvidenceMarks(page);
        s.note(`ภาพ ${name}.png`);
      }
      await hidePdf(page);
    }, { needs: ['cart'] });
    await run.step('ลบ Order ร่าง (ไม่ส่งคำสั่ง)', async (s) => {
      await emr(page, v!);
      await openCpoe(page);
      await collapseCareMenu(page);
      for (const d of [NED, PARA]) await deleteCartRows(page, d.code);
      s.note('ลบ ATORVASTATIN + PARACETAMOL ออกจากตะกร้าแล้ว');
    }, { pre: true, needs: ['cart'] });
  } finally {
    await finishCase(page, run, c.open);
  }
});
