import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { graphqlMutation } from '../../../helpers/functions/er-disposition';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { capturePrintJobs, hidePdf, pdfBox, showPdf, type PrintJob } from '../../../helpers/functions/print-capture';
import { fillNewPatientForm, gotoReception, saveNewPatient } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { OPD } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { dayFromNow, historyRows, openCreatePanel, openHistory, thaiDate } from '../../../mock-data/station-apt';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-1547 [Bug][EMR] ใบนัดภาษาไทยดึงข้อมูลไม่ครบ / ผิดประเภท · EXE SBH-4906 → HPY SBH-4907 → TC-001–004 = SBH-4912–4915
// รันบน SBH Dev (15 ธ.ค. 2026 · index-Dr6VfabC.js) — ผู้ใช้ตอบ (decisions R290 / R295):
//   ผู้ป่วย AUTO ใหม่ 1 ราย (ไม่เปิด Visit) · นัด / Order ล่วงหน้าที่สร้างทิ้งไว้ได้ · ลงผลแทนหัว Dev-X ด้วย SBH Dev
//   ยาสั่งแบบนัดหมายไม่ได้ (สั่งแบบ Refill เท่านั้น · แสดงในใบยา Refill ไม่ใช่ใบนัด) → ไม่ทดสอบยา: TC-003 ไม่มีขั้นในสเปกนี้ · TC-004 ตรวจ Lab / Imaging / Procedure
//   หัตถการในหน้าต่าง "Order สำหรับนัดหมาย" ไม่ดึงราคาต่อหน่วย (บั๊กเดิม SBH-4656) → กรอกราคาตาม master (ECG 180)
// ข้อมูล: นัด A (+7 วัน) Order ECG อย่างเดียว → TC-001 / TC-002 · นัด B (+8 วัน) ECG + Lab (Lab Checklist) → TC-004
//   Imaging: SBH Dev ใส่ในนัดไม่ได้ทุกรายการ / ทุกความเร่งด่วน → ลองใส่แล้วเก็บภาพแจ้งเตือน · TC-004 ส่วน Imaging ลง "ตรวจไม่ได้" (ผู้ใช้เลือก 15 ธ.ค.)
// พิมพ์ตาม Test Step: ประวัติการนัดหมาย → ติ๊กนัด → พิมพ์ที่เลือก → "พิมพ์แยกใบต่อรายการ (TH)" (= documents/generate default_appointment_slip · ใบ A5)
//   ("พิมพ์รวมใบเดียว (TH)" เป็นใบนัดหมายรวมที่ไม่มีรายการ Order — ไม่ใช่ใบในการ์ด)
// ตรวจใบนัดจากตำแหน่งบรรทัดของ PDF ที่ showPdf วาด (หัวหมวดที่อยู่เหนือรายการในคอลัมน์เดียวกัน)
// รันซ้ำกับข้อมูลเดิม (อ่านอย่างเดียว ไม่สร้างใหม่): SBH1547_REUSE='<HN>,<วันนัด A>,<วันนัด B>' (วันที่ YYYY-MM-DD)
// รัน: npx playwright test -c playwright.sbh-dev.config.ts SBH-1547 --headed --project=chrome --no-deps --output=<scratchpad>

const TC = {
  '001': 'TC-001 (SBH-4912)',
  '002': 'TC-002 (SBH-4913)',
  '004': 'TC-004 (SBH-4915)',
};
// หัตถการสำรอง (เช่น Submit ล้มด้วย ErrActivityCategoryAppointmentNotAllowed — SBH-4655): SBH1547_PROC='ACT0004970|ฉีดยา|60'
const procEnv = process.env.SBH1547_PROC?.split('|');
const PROC = procEnv?.length === 3 ? { code: procEnv[0], name: procEnv[1], price: procEnv[2] } : { code: OPD.procFuture.code, name: OPD.procFuture.name, price: '180' };
// ไฟล์ทำต่อ: จด HN / นัดที่สร้างแล้ว — รันซ้ำแล้วข้ามขั้นที่ทำไปแล้ว (ไม่สร้างผู้ป่วยเกิน 1 ราย) · ลบไฟล์เมื่อจะเริ่มรายใหม่
const STATE = '.cache/1547/state-sbh-dev.json';
interface SavedAppt {
  id: string;
  date: string;
  time: string;
  priceFilled: boolean;
  proc: string;
  /** ความเร่งด่วนของ Imaging ที่เลือก (SBH Prod แบบเดิม) */
  imgUrgency?: string;
  /** Lab ที่เข้าตะกร้าจาก Lab Checklist: รหัส + ประเภท (วันนี้ / วันอื่น) */
  labCode?: string;
  labType?: string;
  /** ข้อความที่ระบบตอบเมื่อลองใส่ Imaging ในนัด (SBH Dev 15 ธ.ค.: สั่งไม่ได้) */
  imgBlocked?: string;
}
interface State {
  hn?: string;
  patient?: string;
  a?: SavedAppt;
  b?: SavedAppt;
}
const loadState = (): State => (fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as State) : {});
const saveState = (s: State) => fs.writeFileSync(STATE, JSON.stringify(s, null, 1));
// Lab ของนัด — SBH Dev 15 ธ.ค.: ช่องค้น Order บังคับ "ตำแหน่งร่างกาย" ที่ไม่มีตัวเลือก (Glucose LAB0000001 / CBC LAB0000399 ใส่ไม่ได้)
//   → ใส่ทาง Lab Checklist (ช่องตำแหน่งร่างกายเป็นข้อความ ไม่บังคับ) · เลือกรายการตามชื่อ: SBH1547_LAB_CHECK='<คำค้น>|<ชื่อรายการ>'
const labCheckEnv = process.env.SBH1547_LAB_CHECK?.split('|');
const LAB_CHECK = labCheckEnv?.length === 2 ? { keyword: labCheckEnv[0], name: labCheckEnv[1] } : { keyword: 'Urine Glucose', name: 'Urine Glucose (Random) (32203)' };
// Imaging ของนัด: SBH1547_IMG='IMG0000493|US : Chest' (XR บน SBH Dev สั่งในนัดไม่ได้ทุกความเร่งด่วน — ซ้อม 15 ธ.ค.)
const imgEnv = process.env.SBH1547_IMG?.split('|');
const IMG = imgEnv?.length === 2 ? { code: imgEnv[0], name: imgEnv[1] } : OPD.futureImg;
const CLINIC_QSU = 4; // หน่วยบริการของคลินิกอายุรกรรมโรคทั่วไป (SBH-694)
const OUT = '.cache/1547';
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const squash = (text: string) => text.normalize('NFC').replace(/\u0e4d\u0e32/g, '\u0e33').replace(/\s+/g, '');
const splitLines = (text: string | null | undefined) => (text ?? '').split(/\\n|\n/).map((s) => s.trim()).filter(Boolean);
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

/** สถานที่ให้บริการของหน่วยบริการ (master data · graphql queueServiceUnits · อ่านอย่างเดียว) */
async function fetchLocation(page: Page, authorization: string, id: number): Promise<{ name: string; location: string[] }> {
  const res = await page.request.post('/cortex-api/graphql', {
    headers: { authorization, 'content-type': 'application/json' },
    data: { query: `query{ queueServiceUnits(ids:[${id}]){ data{ id info{ th{ name } } locationDescription locationDescriptionInfo{ th } } } }` },
  });
  const body = (await res.json()) as { data?: { queueServiceUnits?: { data: { info?: { th?: { name?: string } }; locationDescription?: string; locationDescriptionInfo?: { th?: string } }[] } } };
  const u = body.data?.queueServiceUnits?.data?.[0];
  return { name: u?.info?.th?.name ?? '', location: splitLines(u?.locationDescriptionInfo?.th ?? u?.locationDescription) };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** ค้นในช่องของหน้าต่าง Order สำหรับนัดหมาย → ตัวเลือก (Lab แสดงชื่อไม่มีรหัส · หัตถการ / รังสีมี [รหัส]) */
async function searchOrder(page: Page, dialog: Locator, code: string, name: string) {
  const box = dialog.getByPlaceholder(/ค้นหา/);
  await box.click();
  await box.fill('');
  await page.keyboard.type(code, { delay: 30 });
  const option = options(page).filter({ hasText: new RegExp(`${escapeRe(code)}|${escapeRe(name.slice(0, 20))}`) }).first();
  await expect(option, `ค้นหา ${code} ต้องเจอรายการ`).toBeVisible({ timeout: 30_000 });
  await option.click();
}

/** ชนิด Order ของนัด · `imgProbe` = ลองใส่ Imaging แล้วเก็บภาพเมื่อระบบไม่ให้ใส่ (ไปต่อโดยไม่มี Imaging) */
type OrderKind = 'lab' | 'img' | 'imgProbe' | 'proc';
/** สร้างนัด (คลินิกอายุรกรรมโรคทั่วไป · ติดตามอาการ) วันที่ `date` พร้อม Order ล่วงหน้า → Submit */
async function createAppt(page: Page, hn: string, date: string, orders: OrderKind[], label: string, dry = false): Promise<SavedAppt | undefined> {
  const main = page.getByRole('main');
  await openCreatePanel(page, hn, OPD.service, date);
  const slot = main.locator('.ant-radio-wrapper').filter({ hasText: /\d\d:\d\d - \d\d:\d\d/ }).filter({ visible: true });
  const checked = slot.filter({ has: page.locator('.ant-radio-checked') });
  if (!(await checked.count())) await slot.filter({ hasNot: page.locator('.ant-radio-disabled') }).first().click();
  const time = (await checked.first().innerText()).match(/\d\d:\d\d - \d\d:\d\d/)![0];
  await main.getByRole('button', { name: /เพิ่ม Order/ }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Order สำหรับนัดหมาย' });
  await expect(dialog).toBeVisible();
  const day = String(Number(date.slice(8)));
  const rows: Locator[] = [];
  let priceFilled = false;
  let imgUrgency: string | undefined;
  let labCode: string | undefined;
  let labType: string | undefined;
  let imgBlocked: string | undefined;
  if (orders.includes('lab')) {
    // SBH Dev 15 ธ.ค.: ทาง Lab Checklist → ติ๊กรายการ → วันที่ต้องการผล "วันอื่น" = วันนัด → เพิ่มลงตะกร้า
    await dialog.getByRole('button', { name: /Lab Checklist/ }).click();
    const chk = page.getByRole('dialog').filter({ hasText: 'Lab Group Checklist' });
    await expect(chk).toBeVisible();
    await chk.getByPlaceholder('ค้นหารายการ Order').fill(LAB_CHECK.keyword);
    const item = chk.locator('label.ant-checkbox-wrapper').filter({ hasText: LAB_CHECK.name }).first();
    await expect(item, `Lab Checklist ต้องมี ${LAB_CHECK.name}`).toBeVisible({ timeout: 30_000 });
    await item.click();
    await expect(item.locator('.ant-checkbox-input')).toBeChecked();
    await chk.getByText('วันอื่น', { exact: true }).click();
    const due = chk.locator('.ant-picker input').first();
    await expect(due).toBeEnabled();
    if ((await due.inputValue()).trim() !== thaiDate(date)) {
      await due.click();
      await due.fill(thaiDate(date));
      await page.keyboard.press('Enter');
    }
    await expect(due, 'วันที่ต้องการผลของ Lab = วันนัด').toHaveValue(thaiDate(date));
    const addLab = chk.getByRole('button', { name: /เพิ่มลงตะกร้า/ });
    await markEvidence(clicked(item, 'Lab'), filled(due, 'วันที่ต้องการผล = วันนัด'), clicked(addLab));
    await snapEvidence(page, `ก่อนกด — Lab Checklist ${label}`);
    await clearEvidenceMarks(page);
    await addLab.click();
    await expect(chk).toBeHidden();
    const labRow = dialog.getByRole('row').filter({ hasText: /LAB\d{7}/ }).first();
    await expect(labRow, 'Lab ต้องเข้าตะกร้าของนัด').toBeVisible({ timeout: 20_000 });
    const labText = (await labRow.innerText()).replace(/\s+/g, ' ');
    labCode = labText.match(/LAB\d{7}/)![0];
    labType = labText.match(/วันนี้|วันอื่น/)?.[0];
    rows.push(labRow);
  }
  if (orders.includes('imgProbe')) {
    // SBH Dev 15 ธ.ค.: Imaging ทุกรายการ (XR / US) ทุกความเร่งด่วนขึ้น "…ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมาย…" + กดเพิ่มแล้วได้ "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"
    await searchOrder(page, dialog, IMG.code, IMG.name);
    const warn = dialog.locator('.ant-alert').filter({ hasText: /ไม่เปิดให้สั่ง/ });
    const add = dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ });
    if (await warn.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
      await add.click();
      const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /ไม่ได้/ }).first();
      const hasToast = await toast.waitFor({ timeout: 5_000 }).then(() => true, () => false);
      if (hasToast) await toast.hover().catch(() => undefined);
      await markEvidence(alerted(warn, 'สั่ง Imaging ในนัดไม่ได้'), ...(hasToast ? [alerted(toast)] : []));
      await snapEvidence(page, `Imaging ใส่ในนัดไม่ได้ ${label}`);
      await clearEvidenceMarks(page);
      imgBlocked = [(await warn.innerText()).trim(), hasToast ? (await toast.innerText().catch(() => '')).trim() : ''].filter(Boolean).join(' · ');
      await expect(dialog.getByRole('row').filter({ hasText: IMG.code }), 'Imaging ต้องไม่เข้าตะกร้า').toHaveCount(0);
    } else {
      await add.click();
      rows.push(dialog.getByRole('row').filter({ hasText: IMG.name.slice(0, 20) }));
      await expect(rows.at(-1)!, 'Imaging ต้องเข้าตะกร้าของนัด').toBeVisible({ timeout: 20_000 });
    }
  }
  if (orders.includes('img')) {
    await searchOrder(page, dialog, IMG.code, IMG.name);
    await page.waitForTimeout(1_500);
    const room = dialog.locator('.ant-form-item').filter({ hasText: 'ห้องตรวจ' }).first();
    if (await room.count()) {
      // แบบ SBH Prod: ปุ่มปฏิทินของช่องห้องตรวจ → หน้าต่าง "เลือกห้อง Imaging"
      await room.getByRole('button').first().click();
      const imgAppt = page.getByRole('dialog').filter({ hasText: 'เลือกห้อง Imaging' });
      await expect(imgAppt).toBeVisible();
      await imgAppt.getByText(day, { exact: true }).first().click();
      await imgAppt.getByRole('button', { name: /^เลือก$/ }).click();
      await expect(room, 'ช่องห้องตรวจต้องได้วันนัดรังสี').toContainText(/\d\d\/\d\d\/\d{4}/);
    } else {
      // แบบ SBH Dev 15 ธ.ค.: ไม่มีห้องตรวจ · ขึ้นคำเตือน "XR ไม่เปิดให้สั่ง…สำหรับความเร่งด่วนนี้" ที่ Routine → ไล่ความเร่งด่วนจนคำเตือนหาย
      const warn = dialog.locator('.ant-alert').filter({ hasText: /ไม่เปิดให้สั่ง/ });
      const urgency = dialog.locator('.ant-form-item').filter({ hasText: 'ความเร่งด่วน' }).locator('.ant-select').first();
      const log: string[] = [];
      await warn.waitFor({ timeout: 8_000 }).catch(() => undefined); // คำเตือนขึ้นตามหลังฟอร์ม ~2–5 วิ
      if (await warn.count()) {
        await urgency.click();
        const names = (await options(page).allInnerTexts()).map((t) => t.trim());
        await page.keyboard.press('Escape');
        log.push(`ความเร่งด่วน: ${names.join(' / ')}`);
        for (const name of process.env.SBH1547_IMG_URGENCY ? [process.env.SBH1547_IMG_URGENCY] : names.filter((n) => n !== 'Routine')) {
          await urgency.click();
          await options(page).filter({ hasText: new RegExp(`^${escapeRe(name)}$`) }).first().click();
          await page.waitForTimeout(1_500);
          const still = await warn.count();
          log.push(`${name}: ${still ? `ยังเตือน ${await warn.first().innerText()}` : 'ไม่เตือน'}`);
          if (!still) break;
        }
      }
      fs.writeFileSync(`${OUT}/img-urgency.txt`, log.join('\n'));
      fs.writeFileSync(`${OUT}/img-form.html`, await dialog.evaluate((el) => el.outerHTML));
      await expect(warn, `Imaging ต้องสั่งได้ (${log.join(' · ')})`).toHaveCount(0);
      imgUrgency = (await urgency.innerText()).trim();
    }
    await dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
    rows.push(dialog.getByRole('row').filter({ hasText: IMG.name.slice(0, 20) }));
    await expect(rows.at(-1)!, 'Imaging ต้องเข้าตะกร้าของนัด').toBeVisible({ timeout: 20_000 });
  }
  if (orders.includes('proc')) {
    await searchOrder(page, dialog, PROC.code, PROC.name);
    const price = dialog.locator('.ant-form-item').filter({ hasText: 'ราคาต่อหน่วย' }).locator('input').first();
    await expect(price).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(1_500);
    if (!(await price.inputValue()).trim()) {
      // SBH-4656: ไม่ดึงราคาต่อหน่วยของหัตถการ → กรอกตามราคา master (ผู้ใช้อนุญาต 15 ธ.ค. 2026)
      await price.fill(PROC.price);
      priceFilled = true;
      await markEvidence(filled(price, `ราคาต่อหน่วย ${PROC.price} (ระบบไม่ดึงให้ — SBH-4656)`));
      await snapEvidence(page, `กรอกราคาหัตถการ ${label}`);
      await clearEvidenceMarks(page);
    }
    await dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
    rows.push(dialog.getByRole('row').filter({ hasText: PROC.name }));
    await expect(rows.at(-1)!, 'หัตถการต้องเข้าตะกร้าของนัด').toBeVisible({ timeout: 20_000 });
  }
  await markEvidence(...rows.map((r) => expected(r)));
  await snapEvidence(page, `Order ของ${label}`);
  await clearEvidenceMarks(page);
  if (dry) fs.writeFileSync(`${OUT}/dry-cart.html`, await dialog.evaluate((el) => el.outerHTML));
  await dialog.getByRole('button', { name: /^ยืนยัน$/ }).click();
  await expect(main.getByRole('button', { name: new RegExp(`เพิ่ม Order \\(${rows.length}\\)`) })).toBeVisible();
  if (dry) return undefined; // ซ้อม: ไม่กด Submit (Order บันทึกเมื่อสร้างนัดเท่านั้น)
  const submit = main.getByRole('button', { name: /Submit/ }).filter({ visible: true }).first();
  await markEvidence(expected(main.getByRole('button', { name: /เพิ่ม Order \(/ })), expected(checked.first()), clicked(submit));
  await snapEvidence(page, `ก่อนกด — Submit ${label}`);
  const created = graphqlMutation(page, 'CreatePhysicianAppointment', 90_000);
  await submit.click();
  const duplicate = page.getByRole('button', { name: 'ยืนยันทำนัดหมายซ้ำ' });
  if (await duplicate.waitFor({ timeout: 6_000 }).then(() => true, () => false)) await duplicate.click();
  const body = (await (await created).json()) as { data?: { createPhysicianAppointment?: { id: string } }; errors?: { message: string }[] };
  const id = body.data?.createPhysicianAppointment?.id;
  if (!id) throw new Error(`สร้าง${label}ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  await clearEvidenceMarks(page);
  return { id, date, time, priceFilled, proc: PROC.code, imgUrgency, labCode, labType, imgBlocked };
}

/** แถวของนัดวันที่ `date` ในประวัติการนัดหมาย (ตารางนัดแพทย์) */
const apptRow = (page: Page, date: string) => historyRows(page).filter({ hasText: `${thaiDate(date)},` }).first();

/** ตาม Test Step: ติ๊กนัดในประวัติการนัดหมาย → พิมพ์ที่เลือก → พิมพ์แยกใบต่อรายการ (TH) → PDF ที่ส่งไปเครื่องพิมพ์ */
async function printSelected(page: Page, print: Awaited<ReturnType<typeof capturePrintJobs>>, date: string, label: string): Promise<PrintJob> {
  const main = page.getByRole('main');
  // ล้างแถวที่ติ๊กค้างจาก TC ก่อน
  for (const cb of await main.locator('tr.ant-table-row .ant-checkbox-input:checked').all()) await cb.uncheck({ force: true });
  const row = apptRow(page, date);
  await expect(row, `ประวัติการนัดหมายต้องมี${label} (${thaiDate(date)})`).toBeVisible({ timeout: 30_000 });
  await row.scrollIntoViewIfNeeded();
  await row.locator('.ant-checkbox-input').first().check({ force: true });
  const btn = main.getByRole('button', { name: /พิมพ์ที่เลือก/ });
  await btn.click();
  const item = page.getByText('พิมพ์แยกใบต่อรายการ (TH)', { exact: true }).filter({ visible: true });
  await expect(item).toBeVisible({ timeout: 10_000 });
  await markEvidence(clicked(row.locator('.ant-checkbox').first(), label), clicked(btn), clicked(item));
  await snapEvidence(page, `ก่อนกด — พิมพ์${label}`);
  await clearEvidenceMarks(page);
  const before = print.jobs.length;
  await item.click();
  const job = await print.next(before, 30_000);
  expect(job, 'กดพิมพ์ใบนัดแล้วต้องมีงานพิมพ์').toBeTruthy();
  await page.mouse.move(900, 900);
  return job!;
}

const findLine = (lines: PdfLine[], re: RegExp) => lines.find((l) => re.test(l.text));
interface PdfLine {
  page: number;
  text: string;
  /** พิกัดบนหน้า PDF (viewport scale 1 แบบเดียวกับ showPdf) */
  x: number;
  y: number;
  w: number;
  h: number;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pdfjsNode: Promise<any> | undefined;
/**
 * บรรทัดข้อความทุกหน้าของใบนัด — แยกเองแทน `[data-pdf-line]` ของ showPdf
 * (ใบ A5 หมุนแกน: ชิ้นข้อความบนเส้นฐานต่างกันเศษจุดถูกเรียงข้ามคอลัมน์ หัว "Lab" ไปรวมกับข้อความคอลัมน์ซ้าย — ซ้อมกับ HN 6903473 15 ธ.ค. 2026)
 */
async function slipLines(pdf: Buffer): Promise<PdfLine[]> {
  pdfjsNode ??= import(pathToFileURL(path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs')).href);
  const pdfjs = await pdfjsNode;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), disableFontFace: true }).promise;
  const out: PdfLine[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pg = await doc.getPage(p);
    const vp = pg.getViewport({ scale: 1 });
    const pieces: { text: string; size: number; x: number; base: number; width: number }[] = [];
    for (const it of (await pg.getTextContent()).items as { str?: string; transform: number[]; width: number }[]) {
      if (!it.str?.trim()) continue;
      const tx = pdfjs.Util.transform(vp.transform, it.transform) as number[];
      pieces.push({ text: it.str, size: Math.hypot(tx[2], tx[3]), x: tx[4], base: tx[5], width: Math.abs(it.width) });
    }
    // แถว = เส้นฐานห่างกันไม่เกิน 2 จุด · ในแถวเรียงตาม x แล้วตัดเป็นบรรทัดเมื่อช่องว่างเกิน 1.5 เท่าของขนาดตัวอักษร
    pieces.sort((a, b) => a.base - b.base);
    const rows: (typeof pieces)[] = [];
    for (const pc of pieces) {
      const row = rows.at(-1);
      if (row && Math.abs(row[0].base - pc.base) < 2) row.push(pc);
      else rows.push([pc]);
    }
    for (const row of rows) {
      row.sort((a, b) => a.x - b.x);
      let cur: (typeof pieces)[number] | undefined;
      const flush = () => {
        if (!cur) return;
        const lift = /[ัิ-ื็-๎]/.test(cur.text) ? cur.size * 0.25 : 0;
        out.push({ page: p, text: cur.text.replace(/\s+/g, ' ').trim(), x: cur.x, y: cur.base - cur.size * 0.85 - lift, w: cur.width, h: cur.size * 1.15 + lift });
      };
      for (const pc of row) {
        if (cur && pc.x - (cur.x + cur.width) < cur.size * 1.5) {
          cur.text += ` ${pc.text}`;
          cur.width = Math.max(cur.width, pc.x + pc.width - cur.x);
        } else {
          flush();
          cur = { ...pc };
        }
      }
      flush();
    }
  }
  return out;
}

/**
 * หัวหมวดในคอลัมน์ "รายการที่สั่ง / รายละเอียด" — จับจากตำแหน่ง ไม่ใช่รายชื่อคำ (ใบจริงอาจใช้คำอื่น เช่น Activity):
 * บรรทัดที่ชิดซ้ายเท่าหัวคอลัมน์ (x ≈ 310 · รายการ [รหัส] เยื้องเข้าไป x ≈ 326) ใต้หัวคอลัมน์ ยกเว้น "หมายเหตุ :" / เลขหน้า
 * (ซ้อมกับใบนัด HN 6903473 15 ธ.ค. 2026: Lab / Imaging x 310 · รายการ x 326 · หมายเหตุ x 310)
 */
function headings(lines: PdfLine[]): PdfLine[] {
  const col = findLine(lines, /^รายการที่สั่ง/);
  if (!col) return [];
  return lines.filter(
    (l) =>
      Math.abs(l.x - col.x) < 3 &&
      (l.page > col.page || l.y > col.y) &&
      l.y < 380 &&
      !/^(รายการที่สั่ง|หมายเหตุ|หน้า \d|\[)/.test(l.text),
  );
}
/** หมวดของบรรทัด = หัวหมวดล่าสุดที่อยู่เหนือบรรทัด · ข้ามหน้าได้ (หมวดต่อจากหน้าก่อน) */
function sectionOf(lines: PdfLine[], target: PdfLine): PdfLine | undefined {
  return headings(lines)
    .filter((h) => h.page < target.page || (h.page === target.page && h.y < target.y))
    .sort((a, b) => a.page - b.page || a.y - b.y)
    .at(-1);
}

/** เปิดหน้า `pageNo` ของใบนัดซ้อนจอ แล้วตีกรอบบรรทัดของหน้านั้น (กรอบไม่มีป้าย — ข้อความบน PDF เป็นภาพ ป้ายจะทับ) */
async function showSlipPage(page: Page, pdf: Buffer, caption: string, pageNo: number, marks: PdfLine[]) {
  const overlay = await showPdf(page, pdf, caption, pageNo, { fit: 'height' });
  const boxes: Locator[] = [];
  for (const [i, l] of marks.filter((m) => m.page === pageNo).entries()) boxes.push(await pdfBox(overlay, { x: l.x, y: l.y, width: l.w, height: l.h }, `m${i}`));
  if (boxes.length) await markEvidence(...boxes);
  return overlay;
}

test.describe('SBH-1547 ใบนัดภาษาไทย — สถานที่ให้บริการ / หมวด Procedure / Lab / Imaging', () => {
  test(
    'ผู้ป่วย AUTO: นัด A (ECG) สถานที่ให้บริการ + หมวด Procedure · นัด B (ECG + Lab + Imaging) แยกหมวด — พิมพ์จากประวัติการนัดหมาย',
    {
      tag: ['@SBH-1547', '@SBH-4912', '@SBH-4913', '@SBH-4915'],
      annotation: ['SBH-1547', 'SBH-4906', 'SBH-4912', 'SBH-4913', 'SBH-4915'].map(linear),
    },
    async ({ page }) => {
      test.skip(SYSTEM !== 'sbh-dev', 'ชุดนี้รันบน SBH Dev (รหัส Order / คลินิกของชุด SBH)');
      test.setTimeout(1_200_000);
      fs.mkdirSync(OUT, { recursive: true });
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      let hn = '';
      let dateA = dayFromNow(7);
      let dateB = dayFromNow(8);
      let location: { name: string; location: string[] } = { name: '', location: [] };

      let state: State = {};
      let reused = false;
      await checkStep(page, 'Pre-condition ผู้ป่วย AUTO ใหม่ + นัด A (ECG)', async () => {
        const dry = process.env.SBH1547_DRY; // ซ้อมตะกร้านัด B กับผู้ป่วยเดิม (ไม่กด Submit)
        if (dry) {
          const net: string[] = [];
          page.on('response', async (r) => {
            if (!/cortex-api|graphql|fhir|terminology|valueset/i.test(r.url()) || /\.js$/.test(r.url())) return;
            const op = (r.request().postData() ?? '').match(/"operationName":"(\w+)"/)?.[1] ?? '';
            const vars = (r.request().postData() ?? '').match(/"variables":(\{.{0,200})/)?.[1] ?? '';
            net.push(`${r.status()} ${r.request().method()} ${r.url().slice(0, 160)} ${op} ${vars} => ${(await r.text().catch(() => '')).slice(0, 300)}`);
            fs.writeFileSync(`${OUT}/dry-net.txt`, net.join('\n'));
          });
        }
        if (dry) {
          const dryOrders = (process.env.SBH1547_DRY_ORDERS ?? 'lab,imgProbe,proc').split(',') as OrderKind[];
          await createAppt(page, dry, dateB, dryOrders, 'นัด B (ซ้อม)', true);
          note('ซ้อม', `HN ${dry} ใส่ ${dryOrders.join(' + ')} ลงตะกร้าได้ · ไม่กด Submit`);
          return;
        }
        const reuse = process.env.SBH1547_REUSE?.split(',').map((x) => x.trim());
        if (reuse?.length === 3) {
          [hn, dateA, dateB] = reuse;
          reused = true;
          note('ผู้ป่วย (ใช้รายเดิม · อ่านอย่างเดียว)', `HN ${hn} · นัด A ${dateA} · นัด B ${dateB}`);
          return;
        }
        state = loadState();
        if (!state.hn) {
          const patient = newTestPatient('Appt1547');
          await gotoReception(page);
          await fillNewPatientForm(page, patient);
          state.hn = await saveNewPatient(page);
          state.patient = `${patient.firstName} ${patient.familyName}`;
          saveState(state);
        }
        hn = state.hn;
        note('ผู้ป่วย', `${state.patient} · HN ${hn} (ไม่เปิด Visit)`);
        state.a ??= await createAppt(page, hn, dateA, ['proc'], 'นัด A');
        saveState(state);
        const a = state.a!;
        dateA = a.date;
        note('นัด A', `${a.id} · ${thaiDate(a.date)} ${a.time} · Order ${a.proc}${a.priceFilled ? ` (กรอกราคาต่อหน่วยเอง — SBH-4656)` : ''}`);
      });

      if (process.env.SBH1547_DRY) return;

      // นัด B แยกขั้น (soft) — สร้างไม่สำเร็จแล้ว TC-001 / 002 ยังรันต่อ · TC-004 ลง "ตรวจไม่ได้"
      if (!reused) {
        await soft('Pre-condition นัด B (ECG + Lab · ลอง Imaging)', async () => {
          state.b ??= await createAppt(page, hn, dateB, ['lab', 'imgProbe', 'proc'], 'นัด B');
          saveState(state);
          const b = state.b!;
          dateB = b.date;
          note(
            'นัด B',
            `${b.id} · ${thaiDate(b.date)} ${b.time} · Order ${b.labCode ?? '-'} (Lab ประเภท ${b.labType ?? '-'}) + ${b.proc}${b.priceFilled ? ' (กรอกราคาหัตถการเอง)' : ''}` +
              (b.imgBlocked ? ` · Imaging ${IMG.code} ใส่ไม่ได้: ${b.imgBlocked}` : ''),
          );
        });
      }
      const bReady = reused || !!state.b;

      await checkStep(page, 'Pre-condition เปิดประวัติการนัดหมาย', async () => {
        const h = await openHistory(page, hn);
        if (h.alerts.length || h.errors.length) note('ประวัติการนัดหมาย', `แจ้งเตือน ${h.alerts.join(' · ') || '-'} · error ${h.errors.join(' · ') || '-'}`);
        location = await fetchLocation(page, auth(), CLINIC_QSU);
        note('Master data หน่วยบริการ', `${CLINIC_QSU} ${location.name}: สถานที่ ${location.location.join(' / ') || '-'}`);
      });

      const slipCache: Record<string, PdfLine[]> = {};
      const readSlip = async (job: PrintJob, key: string, caption: string) => {
        await test.info().attach(`${caption}.pdf`, { body: job.pdf, contentType: 'application/pdf' });
        fs.writeFileSync(`${OUT}/slip-${key}.pdf`, job.pdf);
        const lines = await slipLines(job.pdf);
        slipCache[key] = lines;
        fs.writeFileSync(`${OUT}/slip-${key}-lines.json`, JSON.stringify(lines, null, 1));
        await test.info().attach(`${caption} (บรรทัด)`, { body: JSON.stringify(lines, null, 1), contentType: 'application/json' });
        return lines;
      };
      /** แสดงทุกหน้าที่มีบรรทัดที่ตีกรอบ (ไม่มีเลย = หน้า 1) · หน้าก่อนสุดท้ายถ่ายภาพไว้ แล้วหน้าสุดท้ายค้างจอให้ภาพผ่าน / Error ของ step */
      const showMarked = async (pdf: Buffer, caption: string, marks: PdfLine[]) => {
        const pages = [...new Set(marks.map((m) => m.page))].sort();
        if (!pages.length) pages.push(1);
        for (const [i, p] of pages.entries()) {
          await clearEvidenceMarks(page);
          await showSlipPage(page, pdf, `${caption} — หน้า ${p}`, p, marks);
          if (i < pages.length - 1) await snapEvidence(page, `${caption} หน้า ${p}`);
        }
      };

      // ── TC-001 สถานที่ให้บริการ ──
      await startClip(page, 'TC-001');
      await soft(`${TC['001']} ใบนัด → สถานที่ให้บริการ`, async () => {
        const job = await printSelected(page, print, dateA, 'นัด A');
        const caption = `ใบนัด (TH) นัด A ${thaiDate(dateA)}`;
        const lines = await readSlip(job, 'A', caption);
        const head = findLine(lines, /^สถานที่ให้บริการ/);
        // ค่าอยู่บรรทัดเดียวกับหัว (หลัง ":") หรือบรรทัดถัดลงมาในคอลัมน์เดียวกัน
        const inline = head ? head.text.replace(/^สถานที่ให้บริการ\s*:?\s*/, '').trim() : '';
        // บรรทัดถัดลงมาในคอลัมน์เดียวกันที่ห่างกันไม่เกิน 24 จุด จนถึงหัวข้อถัดไป (คำแนะนำการให้บริการ / นัดหมายอื่นๆ)
        const below: PdfLine[] = [];
        if (head) {
          const col = lines.filter((l) => l.page === head.page && l.y > head.y && Math.abs(l.x - head.x) < 30).sort((a, b) => a.y - b.y);
          let prevY = head.y;
          for (const l of col) {
            if (l.y - prevY > 24 || /^(คำแนะนำ|นัดหมายอื่น|วันนัด|นัดพบ|คลินิก$)/.test(l.text)) break;
            below.push(l);
            prevY = l.y;
          }
        }
        const value = [inline, ...below.map((l) => l.text)].filter(Boolean).join(' ').trim();
        const want = location.location.join(' ');
        const rows: CompareRow[] = [
          { label: 'หัวข้อสถานที่ให้บริการ', values: ['มี', head ? 'มี' : 'ไม่มี'], same: !!head },
          { label: 'ค่าที่แสดง', values: ['ไม่ใช่ "-"', value || '-'], same: !!value && value.replace(/^•\s*/, '') !== '-' },
          { label: `ตรงกับ master data (${location.name})`, values: [want || '-', value || '-'], same: !!want && squash(value).includes(squash(want)) },
        ];
        await showCompareTable(page, `${TC['001']} ใบนัด: สถานที่ให้บริการ`, ['Expected', 'ใบนัด (PDF)'], rows, { side: 'left', width: '535px', top: '300px' });
        await showMarked(job.pdf, caption, [head, ...below].filter((l): l is PdfLine => !!l));
        await holdForClip(page);
        note(`${TC['001']} ใบนัด`, lines.map((l) => l.text).join(' | ').slice(0, 700));
        expect(rows.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
      });
      await hideCompareTable(page);
      await hidePdf(page);

      // ── TC-002 หมวด Procedure ──
      await startClip(page, 'TC-002');
      await soft(`${TC['002']} ใบนัด → หัตถการอยู่หมวด Procedure`, async () => {
        const job = await printSelected(page, print, dateA, 'นัด A');
        const caption = `ใบนัด (TH) นัด A ${thaiDate(dateA)}`;
        const lines = await readSlip(job, 'A2', caption);
        const proc = findLine(lines, new RegExp(`\\[${PROC.code}\\]`)) ?? findLine(lines, new RegExp(escapeRe(PROC.name.slice(0, 12))));
        const procHead = lines.find((l) => /^Procedure$/i.test(l.text));
        const sec = proc ? sectionOf(lines, proc) : undefined;
        const rows: CompareRow[] = [
          { label: 'หัวหมวด Procedure', values: ['มี', procHead ? 'มี' : 'ไม่มี'], same: !!procHead },
          { label: `รายการหัตถการ ${PROC.code}`, values: ['แสดงบนใบนัด', proc?.text ?? 'ไม่พบ'], same: !!proc },
          { label: 'หมวดของรายการ', values: ['Procedure', sec?.text ?? '-'], same: /^Procedure$/i.test(sec?.text ?? '') },
        ];
        await showCompareTable(page, `${TC['002']} ใบนัด: หมวด Procedure`, ['Expected', 'ใบนัด (PDF)'], rows, { side: 'left', width: '535px', top: '300px' });
        await showMarked(job.pdf, caption, [procHead, proc].filter((l): l is PdfLine => !!l));
        await holdForClip(page);
        note(`${TC['002']} ใบนัด`, lines.map((l) => l.text).join(' | ').slice(0, 700));
        expect(rows.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
      });
      await hideCompareTable(page);
      await hidePdf(page);

      // ── TC-004 แยกหมวด Lab / Imaging / Procedure ──
      await startClip(page, 'TC-004');
      if (!bReady) note(`${TC['004']} ตรวจไม่ได้`, 'สร้างนัด B ไม่สำเร็จ (ดูขั้น Pre-condition นัด B)');
      else await soft(`${TC['004']} ใบนัด → Lab / Procedure อยู่หมวดของตัวเอง`, async () => {
        const job = await printSelected(page, print, dateB, 'นัด B');
        const caption = `ใบนัด (TH) นัด B ${thaiDate(dateB)}`;
        const lines = await readSlip(job, 'B', caption);
        const labCode = state.b?.labCode ?? process.env.SBH1547_LAB_CODE ?? 'LAB';
        const items = [
          { label: `Lab ${labCode}`, want: 'Lab', line: findLine(lines, new RegExp(`\\[${labCode}\\]`)) ?? findLine(lines, new RegExp(escapeRe(LAB_CHECK.name.slice(0, 15)))) },
          { label: `หัตถการ ${PROC.code}`, want: 'Procedure', line: findLine(lines, new RegExp(`\\[${PROC.code}\\]`)) ?? findLine(lines, new RegExp(escapeRe(PROC.name.slice(0, 12)))) },
        ].map((it) => ({ ...it, sec: it.line ? sectionOf(lines, it.line) : undefined }));
        const rows: CompareRow[] = items.map((it) => ({
          label: it.label,
          values: [it.want, it.line ? `${it.sec?.text ?? 'ไม่มีหัวหมวด'} · ${it.line.text}` : 'ไม่พบบนใบนัด'],
          same: !!it.line && it.sec?.text.toLowerCase() === it.want.toLowerCase(),
        }));
        // Imaging: SBH Dev ใส่ Imaging ในนัดไม่ได้ (ผู้ใช้ให้ลง "ตรวจไม่ได้" 15 ธ.ค.) — แถวแสดงอย่างเดียว ไม่นับเป็นผ่าน / ไม่ผ่าน
        const imgLine = findLine(lines, /^\[IMG\d{7}\]/);
        const imgRow: CompareRow = {
          label: `Imaging ${IMG.code}`,
          values: ['Imaging', imgLine ? `${sectionOf(lines, imgLine)?.text ?? 'ไม่มีหัวหมวด'} · ${imgLine.text}` : 'ไม่มีในนัด — SBH Dev สั่ง Imaging ในนัดไม่ได้'],
          same: true,
          result: 'ตรวจไม่ได้',
        };
        const heads = headings(lines);
        await showCompareTable(page, `${TC['004']} ใบนัด: หมวดของแต่ละรายการ`, ['Expected (หมวด)', 'ใบนัด (หมวด · รายการ)'], [...rows, imgRow], { side: 'left', width: '535px', top: '300px' });
        note(`${TC['004']} หัวหมวดบนใบนัด`, heads.map((h) => `หน้า ${h.page} ${h.text}`).join(' · ') || '-');
        await showMarked(job.pdf, caption, [...heads, ...items.map((it) => it.line)].filter((l): l is PdfLine => !!l));
        await holdForClip(page);
        note(`${TC['004']} ใบนัด`, lines.map((l) => l.text).join(' | ').slice(0, 900));
        expect(rows.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
      });
      await hideCompareTable(page);
      await hidePdf(page);
      await startClip(page, 'after');
      note('ข้อมูลที่ทิ้งไว้', `HN ${hn} · นัด A ${dateA} · นัด B ${dateB} (ผู้ใช้อนุญาตทิ้งนัด / Order ล่วงหน้าไว้บน SBH Dev)`);
      finish();
    },
  );
});
