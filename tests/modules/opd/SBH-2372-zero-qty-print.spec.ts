import type { Locator, Page } from '@playwright/test';
import { actualMark, checkStep, clicked, expected, firstLine, holdForClip, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { capturePrintJobs, hidePdf, pdfLineAt, pdfPages, showPdf } from '../../../helpers/functions/print-capture';
import { addSelectedDrug, answerOrderAlert, openCpoe, selectDrug, signOrders, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { norm, openWalkIn, scheduleAndCheckIn } from '../../../mock-data/station-nur';
import { ATOR, PARA, createRx, drugTable, openCreatePage, openRx, printFromRx, rxHeader } from '../../../mock-data/station-pha';

// การ์ด SBH-2372 [Pharmacy] ระบบยังไม่สามารถพิมพ์ฉลากยา/ใบยา ที่กำหนดจำนวนเป็น "0" ได้
// EXE SBH-4812 → HPY SBH-4815 → TC-001–008 = SBH-4818 / 4821 / 4823 / 4825 / 4827 / 4830 / 4834 / 4837
// 1 เทส = 1 flow (R9): ผู้ป่วย UAT ใหม่ 1 ราย (Walk-in + ลงตาราง + เช็คอิน) → แพทย์สั่งยา A (PARACETAMOL 14) + ยา B (ATORVASTATIN 0 · บันทึกเท่านั้น) → ห้องยาสร้างใบยา
//   ใบสั่งยา + ฉลากยาพิมพ์อัตโนมัติตอนสร้างใบยา (TC-001 / 002) → รายการในใบยา (TC-005) → พิมพ์เองจากหน้าใบยา TH / EN (TC-003 / 004 / 007 / 008) → ประวัติคำสั่งยาของ Visit (TC-006)
// ตรวจเอกสารจาก PDF ที่ส่งไป print agent (localhost:8081 — R18 / R77) · คลิป 1 ไฟล์ต่อ TC (R61) · TC ไม่ผ่านไม่หยุดเทส (soft)
// สำรวจ SBH Dev 11 ธ.ค. 2026 (HN 6950066 · ใบยา 691211-01001): CPOE จำนวน 0 ติ๊ก "บันทึกเท่านั้น" ให้เอง · หน้าใบยาแสดงยา B แถว 0 tablet + ป้าย opdMedicationOrderRecordOnlyLabel (key แปลไม่ครบ)
//   หน้า EMR SBH Dev ไม่มีแท็บ "OPD Note" แล้ว (gotoEmr รอไม่เจอ) → รอแถบ VN แทน · ข้อความ PDF มี "|" คั่นวิธีใช้กับจำนวน
// session อื่นรันการ์ดบน SBH Dev พร้อมกันได้ (ล้างโฟลเดอร์ test-results-sbh-dev/ ทับ) → ใส่ --output แยกเสมอ
// ทำต่อรายเดิม (เช็คอินแล้ว ยังไม่สั่งยา): SBH2372_VISIT=<HN>,<VN>,<EN>
// รัน SBH Dev: npm run test:sbh-dev -- --headed --grep @SBH-2372 --output=.cache/run-2372

const TC = {
  1: 'TC-001 (SBH-4818)',
  2: 'TC-002 (SBH-4821)',
  3: 'TC-003 (SBH-4823)',
  4: 'TC-004 (SBH-4825)',
  5: 'TC-005 (SBH-4827)',
  6: 'TC-006 (SBH-4830)',
  7: 'TC-007 (SBH-4834)',
  8: 'TC-008 (SBH-4837)',
};
const ISSUES = ['SBH-2372', 'SBH-4812', 'SBH-4815', 'SBH-4818', 'SBH-4821', 'SBH-4823', 'SBH-4825', 'SBH-4827', 'SBH-4830', 'SBH-4834', 'SBH-4837'];
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const main = (page: Page) => page.getByRole('main');
const LABEL_URL = /printer=custom_medication_sticker/;
const RX_URL = /print\/ink-jet/;

/** ข้อความ PDF ทุกหน้า (ต่อกันด้วย " | ") */
const pdfText = async (pdf: Buffer) => norm((await pdfPages(pdf)).join(' | '));

/** เปิดหน้า `pageNo` ของ PDF ซ้อนบนจอ → ตีกรอบบรรทัดที่ตรวจ → ภาพ → ค้างให้คลิปเห็น → ปิด */
async function snapPdfPage(page: Page, pdf: Buffer, caption: string, pageNo: number, lines: (string | RegExp)[]) {
  const overlay = await showPdf(page, pdf, caption, pageNo, { fit: 'height', textLayer: true });
  // สติกเกอร์ (ตรวจหลักฐาน run4 11 ธ.ค.): กล่องข้อความบางบรรทัดกว้างเกินขอบหน้า → markEvidence เลื่อน PDF ไปซ้าย + กรอบยาวเกินกระดาษ
  // → ตัดความกว้างกล่องข้อความให้จบที่ขอบหน้า PDF ก่อนตีกรอบ
  await overlay.locator('[data-pdf-line]').evaluateAll((els) => {
    for (const el of els as HTMLElement[]) {
      const sheet = el.closest('[data-pdf-page]') as HTMLElement | null;
      if (!sheet) continue;
      const max = sheet.getBoundingClientRect().right - el.getBoundingClientRect().left;
      if (el.getBoundingClientRect().width > max) el.style.width = `${Math.max(0, max - 4)}px`;
    }
  });
  const marks: Locator[] = [];
  for (const l of lines) {
    const m = await pdfLineAt(overlay, l);
    if (m) marks.push(m);
  }
  if (marks.length) await markEvidence(...marks.map((m) => expected(m)));
  // ค้างกรอบให้คลิปเห็นก่อนถ่าย (snapEvidence ลบกรอบหลังถ่าย — ตรวจหลักฐาน run4: กรอบในคลิป TC-002 ขึ้นแค่ 0.8 วินาที)
  await holdForClip(page, 2_500);
  await snapEvidence(page, caption);
  await holdForClip(page, 1_000);
  await hidePdf(page);
  return marks.length;
}

/** หน้าของ PDF ฉลากที่มีสติกเกอร์ของยา (ชื่อยา + "(จำนวน)") */
async function stickerPage(pdf: Buffer, name: string): Promise<number> {
  const pages = await pdfPages(pdf);
  const i = pages.findIndex((t, n) => n > 0 && norm(t).includes(name));
  return i >= 0 ? i + 1 : 0;
}

/** ตรวจ PDF ฉลาก: หน้าสรุปมีทั้ง 2 ยา (14 / 0) + สติกเกอร์ยา B (0) · ภาพหน้าสรุป + หน้าสติกเกอร์ยา B */
async function checkLabel(page: Page, pdf: Buffer | undefined, title: string, lang: 'th' | 'en') {
  expect(pdf, `${title}: ต้องมีงานพิมพ์ฉลากยา (custom_medication_sticker)`).toBeTruthy();
  const text = await pdfText(pdf!);
  console.log(`    ${title} ฉลาก: ${text.slice(0, 400)}`);
  const qty = lang === 'th' ? 'จ\\S*านวน : ' : 'Qty: ';
  await snapPdfPage(page, pdf!, `${title} — ฉลากยา หน้า 1 (รายการยา)`, 1, [new RegExp(`${qty}14 tablet`), new RegExp(`${qty}0 tablet`), /PARACETAMOL 500 MG TABLET/, /ATORVASTATIN 20 MG TABLET/]);
  const bPage = await stickerPage(pdf!, 'ATORVASTATIN 20 MG TABLET (0)');
  // ตรวจหลักฐาน 11 ธ.ค.: บรรทัด "ATORVASTATIN … (0) 2/2" ในหน้าสติกเกอร์แยกเป็นหลายบรรทัด → ตีกรอบทีละส่วน
  if (bPage) await snapPdfPage(page, pdf!, `${title} — ฉลากยา หน้า ${bPage} (สติกเกอร์ยา B จำนวน 0)`, bPage, [/ATORVASTATIN 20 MG TABLET/, /\(0\)/, /2\/2/]);
  // ข้อความ PDF มี "|" คั่นระหว่างวิธีใช้กับจำนวน (… 1 สัปดาห์ | จำนวน : 14 tablet)
  expect(text, 'ฉลากมียา A จำนวน 14').toMatch(new RegExp(`PARACETAMOL 500 MG TABLET[\\s\\S]{0,250}?${qty}14 tablet`));
  expect(text, 'ฉลากมียา B จำนวน 0').toMatch(new RegExp(`ATORVASTATIN 20 MG TABLET[\\s\\S]{0,250}?${qty}0 tablet`));
  expect(bPage, 'มีสติกเกอร์ของยา B (0)').toBeGreaterThan(0);
}

/** ตรวจ PDF ใบสั่งยา: มียา A [14 tablet] และยา B [0 tablet] */
async function checkPrescription(page: Page, pdf: Buffer | undefined, title: string, lang: 'th' | 'en') {
  expect(pdf, `${title}: ต้องมีงานพิมพ์ใบสั่งยา (ink-jet A4)`).toBeTruthy();
  const text = await pdfText(pdf!);
  console.log(`    ${title} ใบสั่งยา: ${text.slice(0, 400)}`);
  await snapPdfPage(page, pdf!, `${title} — ใบสั่งยา${lang === 'en' ? ' (English)' : ''}`, 1, [/PARACETAMOL 500 MG TABLET/, /ATORVASTATIN 20 MG TABLET/, /\[14 tablet\]/, /\[0 tablet\]/]);
  expect(text, 'ใบสั่งยามียา A [14 tablet]').toMatch(/PARACETAMOL 500 MG TABLET[\s\S]{0,250}?\[14 tablet\]/);
  expect(text, 'ใบสั่งยามียา B [0 tablet]').toMatch(/ATORVASTATIN 20 MG TABLET[\s\S]{0,250}?\[0 tablet\]/);
}

test.describe('SBH-2372 พิมพ์ฉลากยา / ใบยา ที่มียาจำนวน 0', () => {
  test(
    'ผู้ป่วย UAT ใหม่: สั่งยา A 14 + ยา B 0 (บันทึกเท่านั้น) → สร้างใบยา (พิมพ์อัตโนมัติ) → พิมพ์เอง TH / EN → รายการใบยา → ประวัติคำสั่งยา (Super_User)',
    { tag: ['@SBH-2372', ...ISSUES.slice(1).map((i) => `@${i}`)], annotation: ISSUES.map(linear) },
    async ({ page }) => {
      test.setTimeout(45 * 60_000);
      const failures: string[] = [];
      const note = (type: string, description: string) => {
        test.info().annotations.push({ type, description });
        console.log(`    ${type}: ${description}`);
      };
      const soft = (title: string, body: () => Promise<void>) =>
        checkStep(page, title, body).then(
          () => true,
          (error: unknown) => {
            failures.push(`${title} — ${firstLine(error)}`);
            console.log(`    ✗ ${title} — ${firstLine(error)}`);
            return false;
          },
        );
      const authorization = trackAuthorization(page);
      const print: PrintCapture = await capturePrintJobs(page);
      await page.goto('/cortex/apps');
      await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });

      // ---------- Pre-condition ----------
      let [hn, vn, en] = (process.env.SBH2372_VISIT ?? '').split(',');
      if (!hn) {
        await checkStep(page, 'Pre-condition ผู้ป่วย UAT ใหม่ + Visit OPD (Walk-in) + ลงตารางแพทย์ + เช็คอิน', async () => {
          const v = await openWalkIn(page, authorization(), print, 'SBH2372');
          [hn, vn, en] = [v.hn, v.vn, v.en];
          note('ผู้ป่วย', `${v.patient.firstName} ${v.patient.familyName} · HN ${hn} · ${vn} · ${en}`);
          console.log(`    ทำต่อรายเดิม: SBH2372_VISIT=${hn},${vn},${en}`);
          note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, v));
        });
      }
      // คลิป Pre-condition เริ่มที่หน้าสั่งยา (ตรวจหลักฐาน 11 ธ.ค.: ช่วงลงทะเบียน / โหลดซ้ำจอว่าง 39%)
      await startClip(page, 'Pre-condition');
      await checkStep(page, 'Pre-condition แพทย์สั่งยา A จำนวน 14 + ยา B จำนวน 0 (บันทึกเท่านั้น) แล้วส่งคำสั่ง', async () => {
        await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}&fromApp=opd&preset=opdV2`);
        await expect(main(page).getByText(`VN ${vn}`).first()).toBeVisible({ timeout: 120_000 });
        await page.waitForTimeout(4_000);
        await openCpoe(page);
        await restartVideo(page);
        await selectDrug(page, PARA.code);
        let r = await addSelectedDrug(page, PARA.code, '14');
        if (r.alert) await answerOrderAlert(page, 'ทดสอบ SBH-2372');
        await selectDrug(page, ATOR.code);
        r = await addSelectedDrug(page, ATOR.code, '0');
        if (r.alert) await answerOrderAlert(page, 'ทดสอบ SBH-2372');
        await page.waitForTimeout(2_000);
        const rowA = main(page).getByRole('row').filter({ hasText: `[${PARA.code}]` }).last();
        const rowB = main(page).getByRole('row').filter({ hasText: `[${ATOR.code}]` }).last();
        const recordOnly = rowB.getByRole('checkbox', { name: /บันทึกเท่านั้น/ });
        if ((await recordOnly.count()) && !(await recordOnly.first().isChecked())) await rowB.getByText('บันทึกเท่านั้น').first().click();
        await expect(recordOnly.first(), 'ยา B จำนวน 0 ต้องติ๊ก บันทึกเท่านั้น').toBeChecked();
        note('ตะกร้า ยา A', norm(await rowA.innerText()).slice(0, 200));
        note('ตะกร้า ยา B', norm(await rowB.innerText()).slice(0, 200));
        await markEvidence(expected(rowA), expected(rowB));
        await snapEvidence(page, 'ตะกร้ายา — ยา A 14 tablet · ยา B 0 tablet (บันทึกเท่านั้น)');
        const s = await signOrders(page, 'ทดสอบ SBH-2372');
        expect(s.accepted, `ส่งคำสั่งไม่สำเร็จ: ${s.error}`).toBe(true);
        await page.waitForTimeout(3_000);
      });

      // ---------- TC-001 / TC-002: สร้างใบยา → พิมพ์อัตโนมัติ ----------
      let id = '';
      let autoLabel: Buffer | undefined;
      let autoRx: Buffer | undefined;
      await startClip(page, 'TC-001');
      await soft(`${TC[1]} สร้างใบยาแล้วฉลากยาที่พิมพ์อัตโนมัติแสดงยา A (14) และยา B (0)`, async () => {
        const p = await openCreatePage(page, hn);
        expect(p.found, `ผู้ป่วย HN ${hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
        await restartVideo(page);
        const t = await drugTable(page, [PARA.code, ATOR.code]);
        expect(t.rows.map((x) => x.code), 'หน้าสร้างใบยามียา A และ B').toEqual([PARA.code, ATOR.code]);
        const before = print.jobs.length;
        const c = await createRx(page);
        expect(c.id, `สร้างใบยาไม่สำเร็จ: ${c.status} ${c.body}`).toBeTruthy();
        id = c.id!;
        await print.next(before, 20_000);
        await page.waitForTimeout(4_000);
        const jobs = print.jobs.slice(before);
        note('สร้างใบยา', `${id} · งานพิมพ์ ${jobs.map((j) => new URL(j.url).pathname + new URL(j.url).search).join(' · ')}`);
        autoLabel = jobs.find((j) => LABEL_URL.test(j.url))?.pdf;
        autoRx = jobs.find((j) => RX_URL.test(j.url))?.pdf;
        const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /พิมพ์/ }).first();
        if (await toast.isVisible().catch(() => false)) {
          note('แจ้งเตือน', norm(await toast.innerText()));
          await markEvidence(expected(toast));
          await snapEvidence(page, `สร้างใบยา ${id} — แจ้งเตือนพิมพ์ใบสั่งยาและฉลากยา`);
        }
        await checkLabel(page, autoLabel, TC[1], 'th');
      });
      await startClip(page, 'TC-002');
      await soft(`${TC[2]} ใบสั่งยาที่พิมพ์อัตโนมัติตอนสร้างใบยาแสดงยา A (14) และยา B (0)`, async () => {
        expect(id, 'สร้างใบยาไม่สำเร็จ (TC-001) — ตรวจไม่ได้').toBeTruthy();
        await checkPrescription(page, autoRx, TC[2], 'th');
      });
      if (!id) throw new Error(`สร้างใบยาไม่สำเร็จ — หยุดก่อน TC-003 · ${failures.join(' ; ')}`);

      // ---------- TC-005: รายการในใบยา ----------
      await startClip(page, 'TC-005');
      await soft(`${TC[5]} รายการจัดยาในใบยาหลังสร้างใบยา (ยา A / ยา B จำนวน 0)`, async () => {
        await openRx(page, hn, id, 'ใบยารอจัด');
        const t = await drugTable(page, [PARA.code, ATOR.code]);
        for (const r of t.rows) note(`ใบยา แถว ${r.code}`, r.text.slice(0, 220));
        const a = t.rows.find((r) => r.code === PARA.code);
        const b = t.rows.find((r) => r.code === ATOR.code);
        // ยา B ที่ยังอยู่ในใบยาคือสิ่งที่พบ (ขัด Expected) → ป้าย Actual ไม่ใช่ Expected (ตรวจหลักฐาน 11 ธ.ค.)
        await markEvidence(expected(rxHeader(page, id)), ...(a ? [expected(a.row)] : []), ...(b ? [actualMark(b.row, 'ยา B จำนวน 0 ยังอยู่ในใบยา')] : []));
        await snapEvidence(page, `ใบยา ${id} — รายการยาที่ต้องจัด`);
        await holdForClip(page, 2_000);
        expect(a, 'ใบยาต้องมียา A').toBeTruthy();
        expect(b, 'Expected: ใบยาไม่มียา B (จำนวน 0)').toBeUndefined();
      });

      // ---------- TC-003 / 004 / 007 / 008: พิมพ์เองจากหน้าใบยา ----------
      const manual = async (n: 3 | 4 | 7 | 8, menu: string, title: string, kind: 'label' | 'rx', lang: 'th' | 'en') => {
        await startClip(page, `TC-00${n}`);
        await soft(`${TC[n]} ${title}`, async () => {
          if (!(await rxHeader(page, id).isVisible().catch(() => false))) await openRx(page, hn, id, 'ใบยารอจัด');
          // เปิดเมนูเอง → กรอบป้าย "กด" ที่เมนู → printFromRx กดต่อ (evidence=false)
          await page.mouse.move(300, 1000);
          const item = page.locator('.ant-dropdown:visible [role=menuitem]').filter({ hasText: new RegExp('^' + menu + '$') }).first();
          await main(page).getByRole('button', { name: 'พิมพ์ใบยา' }).first().click({ force: true });
          await expect(item).toBeVisible({ timeout: 10_000 });
          await markEvidence(clicked(item));
          await snapEvidence(page, `ก่อนกด — ${menu}`);
          let r = await printFromRx(page, print, menu, false);
          if (!r.pdfs.length) {
            note(`พิมพ์ ${menu}`, 'ไม่ได้งานพิมพ์ใน 15 วินาที — กดใหม่ 1 ครั้ง');
            r = await printFromRx(page, print, menu, false);
          }
          note(`พิมพ์ ${menu}`, `แจ้งเตือน: ${r.notices.join(' ; ') || '-'} · error: ${r.errs.join(' ; ') || '-'}`);
          expect(r.errs, `${menu}: API error`).toEqual([]);
          if (kind === 'label') await checkLabel(page, r.pdfs[0], TC[n], lang);
          else await checkPrescription(page, r.pdfs[0], TC[n], lang);
        });
      };
      await manual(3, 'พิมพ์ฉลากยาทั้งหมด', 'พิมพ์ฉลากยาทั้งหมดจากหน้าใบยา แสดงยา A (14) และยา B (0)', 'label', 'th');
      await manual(4, 'พิมพ์ใบยา', 'พิมพ์ใบยาจากหน้าใบยา แสดงยา A (14) และยา B (0)', 'rx', 'th');
      await manual(7, 'Print Medication Label', 'Print Medication Label (English) แสดงยา A (14) และยา B (0)', 'label', 'en');
      await manual(8, 'Print Prescription', 'Print Prescription (English) แสดงยา A (14) และยา B (0)', 'rx', 'en');

      // ---------- TC-006: ประวัติคำสั่งยาของ Visit ----------
      await startClip(page, 'TC-006');
      await soft(`${TC[6]} ยา B (0 · บันทึกเท่านั้น) ยังอยู่ในประวัติคำสั่งยาของ Visit หลังสร้างใบยา`, async () => {
        await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}&fromApp=opd&preset=opdV2`);
        await expect(main(page).getByText(`VN ${vn}`).first()).toBeVisible({ timeout: 120_000 });
        await page.waitForTimeout(4_000);
        await openCpoe(page);
        // เมนูขวา "การดำเนินการดูแลผู้ป่วย" กางค้างบังคอลัมน์ขวา (ตรวจหลักฐาน 11 ธ.ค.) → คลิกแท็บคำสั่งการรักษา + ย้ายเมาส์ออก
        await page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first().click().catch(() => undefined);
        await page.mouse.move(400, 600);
        await page.waitForTimeout(3_000);
        await restartVideo(page);
        const rowB = main(page).getByRole('row').filter({ hasText: `[${ATOR.code}]` }).first();
        await expect(rowB, 'ประวัติคำสั่งยา (คำสั่งการรักษา › Medication) ต้องมียา B').toBeVisible({ timeout: 30_000 });
        const text = norm(await rowB.innerText());
        note('คำสั่งการรักษา ยา B', text.slice(0, 220));
        await markEvidence(expected(rowB));
        await snapEvidence(page, 'คำสั่งการรักษา › Medication — ยา B 0 tablet บันทึกเท่านั้น');
        await holdForClip(page, 2_000);
        expect(text).toMatch(/ATORVASTATIN 20 MG TABLET/);
        expect(text).toMatch(/บันทึกเท่านั้น/);
        expect(text).toMatch(/\b0 tablet/);
      });

      note('สรุป', `HN ${hn} · ${vn} · ใบยา ${id} · ไม่ผ่าน ${failures.length} ขั้น`);
      expect(failures, 'ขั้นที่ไม่ผ่าน').toEqual([]);
    },
  );
});
