import type { Locator } from '@playwright/test';
import { alerted, checkStep, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { openNewVisitPanel, registerPatient } from '../../../helpers/functions/reception';
import { cellByHeader, squash } from '../../../helpers/functions/table';
import { openDocumentsMenu } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { openOpdVisit, scheduleWalkInRequest } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-2756 เอกสารส่งต่อไม่แสดงชื่อแพทย์ที่สร้าง + รายการเอกสารกรองแพทย์เป็นค่าตั้งต้น
// EXE SBH-5328 → TS SBH-5329 (HPY) → TC-001–004 (SBH-5330–5333) · งาน Dev SBH-4870 (cortex-api) / SBH-4871 (cortex-ui) · SBH-4872 (เอาตัวกรองออก) Canceled
// ผู้ใช้ 22 ธ.ค. 2026: เกณฑ์ผ่าน "ยึดตามที่ dev แก้" — ตัวกรองแพทย์ตั้งต้นที่ยังอยู่ = ข้อสังเกต · ผู้ป่วย "สร้าง 1 ราย ทิ้ง Visit"
// 1 flow: ผู้ป่วย AUTO ใหม่ → คำขอ Walk-in (ยังไม่มีแพทย์) → TC-003 สร้างเอกสารก่อนลงตาราง แล้วลงตาราง → TC-001 สร้างหลังลงตาราง → TC-002 รายการตั้งต้น → TC-004 อัปโหลด
// คลิปแยกต่อ TC (R61) · TC ที่ไม่ผ่านไม่หยุดเทส (soft)
// รัน SBH Dev: npm run test:sbh-dev -- --headed --grep @SBH-2756
// ทำต่อรายเดิม (ห้ามสร้างรายใหม่): SBH2756_VISIT=<HN>,<VN>,<EN> · SBH2756_ONLY=001,002,004 (ลงตารางแล้ว TC-003 เล่นซ้ำไม่ได้) · ลงทะเบียนแล้วยังไม่ได้ Visit: SBH2756_HN=<HN>

const DOC = 'แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ';
const DOCTOR = /วิชัย.*เอื้อเฟื้อ/;
const CLINIC = /อายุรกรรม/;
const ONLY = (process.env.SBH2756_ONLY ?? '').split(',').filter(Boolean);
const run = (tc: string) => !ONLY.length || ONLY.includes(tc);
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
/** PDF 1 หน้าว่างสำหรับทดสอบอัปโหลด (ไม่มีข้อมูลผู้ป่วย) */
const UPLOAD_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n' +
    '4 0 obj<</Length 52>>stream\nBT /F1 14 Tf 40 100 Td (SBH-2756 AUTO UPLOAD TEST) Tj ET\nendstream endobj\n' +
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
);

test.describe('SBH-2756 เอกสารของ Visit คำขอ Walk-in แสดงชื่อแพทย์', () => {
  test(
    'คำขอ Walk-in: เอกสารก่อน / หลังลงตารางแพทย์ + อัปโหลด แสดงชื่อแพทย์ในเมนูเอกสาร (Super_User)',
    { tag: ['@SBH-2756', '@SBH-5330', '@SBH-5331', '@SBH-5332', '@SBH-5333'], annotation: ['SBH-2756', 'SBH-5328', 'SBH-5330', 'SBH-5331', 'SBH-5332', 'SBH-5333'].map(linear) },
    async ({ page }) => {
      test.setTimeout(600_000);
      const main = page.getByRole('main');
      const { note, soft, finish } = makeRunner(page);
      const listed: string[] = [];
      page.on('response', async (r) => {
        if (!r.url().includes('/document-with-types')) return;
        const body = (await r.json().catch(() => ({}))) as { data?: unknown[] };
        listed.push(`${decodeURIComponent(r.url()).includes('documentIndexPractitionerId') ? 'กรองแพทย์' : 'ไม่กรองแพทย์'} → ${body.data?.length ?? '?'} รายการ ${JSON.stringify(body.data ?? []).slice(0, 1_800)}`);
      });

      let [hn, vn, en] = (process.env.SBH2756_VISIT ?? '').split(',');
      if (!hn) {
        hn = process.env.SBH2756_HN ?? '';
        await checkStep(page, 'Pre-condition ผู้ป่วย AUTO ใหม่ + คำขอ Walk-in อายุรกรรม', async () => {
          let enabled = false;
          if (!hn) {
            const p = await registerPatient(page, 'Doc2756');
            hn = p.hn;
            enabled = p.newVisitEnabled;
            note('ผู้ป่วย', `${p.name} · HN ${hn}`);
          } else await page.goto(`/cortex/next/patients/${hn}?actions=createVisit`);
          if (enabled) await openNewVisitPanel(page);
          const visit = await openOpdVisit(page);
          vn = visit.vn;
          en = visit.en;
          note('Visit', `HN ${hn} · ${vn} · ${en} · ${visit.clinic} · แพทย์ ${visit.doctor || '(คำขอ Walk-in ยังไม่มีแพทย์)'}`);
          console.log(`    ทำต่อรายเดิม: SBH2756_VISIT=${hn},${vn},${en}`);
          expect(visit.doctor, 'Pre-condition: Visit ต้องเป็นคำขอ Walk-in ที่ยังไม่มีแพทย์').toBe('');
        });
      }

      const rows = main.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: /\d{2}\/\d{2}\/\d{4}/ });
      const doctorFilter = main.locator('.ant-select').filter({ visible: true }).filter({ has: page.locator('.ant-select-selection-item-remove') }).first();
      const emptyTable = main.locator('.ant-table-placeholder').filter({ visible: true }).first();

      /** เปิด EMR ใหม่ → เมนูเอกสาร (ตัวกรองตั้งต้นของระบบ) · clip = ชื่อคลิปที่เริ่มหลังหน้าโหลด */
      const openDocs = async (clip?: string) => {
        if (clip) await startClip(page, `gap-${clip}`);
        await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}&fromApp=opd`);
        await expect(main.getByText(`VN ${vn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
        if (clip) await startClip(page, clip);
        const loaded = page.waitForResponse((r) => r.url().includes('/document-with-types'), { timeout: 60_000 });
        await openDocumentsMenu(page);
        await page.mouse.click(560, 650); // เมนูซ้ายกางค้างบังรายการ
        await loaded;
        await page.waitForTimeout(1_500); // ให้ตารางวาดแถวเสร็จ
      };
      /** ค่าในแถวเอกสาร + กรอบ */
      const readRow = async (row: Locator) => {
        const doctor = await cellByHeader(row, 'แพทย์');
        const clinic = await cellByHeader(row, 'คลินิก/Ward');
        const type = await cellByHeader(row, 'ประเภท');
        return { doctor, clinic, type, text: squash(await row.innerText()) };
      };
      const filterText = async () => ((await doctorFilter.count()) ? squash(await doctorFilter.innerText()) : '(ไม่มีตัวกรองแพทย์)');

      /** สร้างเอกสารส่งต่อ (กรอกช่องบังคับ) → บันทึก → ต้องสำเร็จ */
      const createReferral = async (tag: string) => {
        await main.getByRole('button', { name: /สร้างเอกสาร/ }).filter({ visible: true }).first().click();
        const search = main.locator('.ant-select').filter({ visible: true }).filter({ hasText: 'ค้นหาเอกสารที่ต้องการสร้าง' }).last();
        await expect(search).toBeVisible({ timeout: 30_000 });
        await search.click();
        await search.getByRole('combobox').fill('ส่งผู้ป่วย');
        const dropdown = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
        await dropdown.filter({ hasText: DOC }).first().click({ timeout: 20_000 });
        const reason = main.getByPlaceholder('สาเหตุการส่งต่อ').filter({ visible: true }).last();
        await expect(reason).toBeVisible({ timeout: 30_000 });
        const autoPrint = main.getByRole('checkbox', { name: 'พิมพ์อัตโนมัติเมื่อบันทึก' }).last();
        if (await autoPrint.isChecked().catch(() => false)) await autoPrint.click();
        const hospital = main.getByPlaceholder('สถานพยาบาลปลายทาง').filter({ visible: true }).last();
        await hospital.click();
        await hospital.fill('โรงพยาบาล');
        await dropdown.first().click({ timeout: 20_000 });
        const type = main.getByRole('radio', { name: 'รับไว้รักษาต่อ' }).last();
        await type.check();
        const dx = main.getByPlaceholder('การวินิจฉัยโรคขั้นต้น').filter({ visible: true }).last();
        await dx.click();
        await dx.fill('K30');
        await dropdown.first().click({ timeout: 20_000 });
        await reason.fill(`AUTO 2756 ${tag}`);
        // ช่องบังคับท้ายฟอร์ม: ระบบเติมแพทย์ของ Visit ให้ · คำขอ Walk-in ที่ยังไม่ลงตารางว่างอยู่ ต้องเลือกเอง (22 ธ.ค. 2026)
        const signer = main.getByPlaceholder('แพทย์ผู้ลงนาม').filter({ visible: true }).last();
        if (!(await signer.inputValue())) {
          await signer.click();
          await signer.fill('วิชัย');
          await dropdown.filter({ hasText: DOCTOR }).first().click({ timeout: 20_000 });
          await expect(signer).toHaveValue(DOCTOR);
          await markEvidence(filled(signer));
          await snapEvidence(page, `ก่อนกด — แพทย์ผู้ลงนาม ${tag}`);
        }
        note(`แพทย์ผู้ลงนาม ${tag}`, await signer.inputValue());
        const panel = main.locator('div').filter({ has: page.getByText('เอกสารที่สร้างแล้ว') }).filter({ has: page.getByRole('button', { name: /บันทึก$/ }) }).last();
        const save = panel.getByRole('button', { name: /บันทึก$/ }).first();
        await markEvidence(filled(hospital), filled(dx), filled(reason), clicked(save));
        await snapEvidence(page, `ก่อนกด — บันทึกเอกสาร ${tag}`);
        const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/cortex-api/reports/generate'), { timeout: 120_000 });
        await save.click();
        const res = await saved;
        const toast = page.locator('.ant-notification-notice, .ant-message-notice-content').filter({ hasText: /สำเร็จ/ }).first();
        const toastText = await toast.waitFor({ timeout: 15_000 }).then(async () => squash(await toast.innerText()), () => '');
        if (toastText) {
          await toast.hover({ trial: true }).catch(() => undefined);
          await markEvidence(alerted(toast)).catch(() => undefined);
          await snapEvidence(page, `หลังกด — บันทึกเอกสาร ${tag}`);
        }
        note(`บันทึกเอกสาร ${tag}`, `${res.status()} · index ${res.headers()['x-document-index-id'] ?? '-'} · document ${res.headers()['x-document-id'] ?? '-'} · แจ้งเตือน "${toastText || '-'}" · ${(res.request().postData() ?? '').match(/"documentIndexParams":\{[^}]*\}/)?.[0] ?? ''}`);
        expect(res.status(), 'บันทึกเอกสารต้องสำเร็จ').toBe(200);
      };

      // ── TC-003 สร้างเอกสารก่อนลงตารางแพทย์ → ลงตาราง → เอกสารเดิมต้องได้ชื่อแพทย์ ──
      if (run('003')) {
        let before = '';
        const created = await soft('TC-003 (SBH-5332) ขั้น 2–3 สร้างเอกสารก่อนลงตารางแพทย์', async () => {
          await openDocs('TC-003');
          await createReferral('ก่อนลงตาราง');
          await openDocs();
          note('TC-003 รายการตั้งต้นก่อนลงตาราง', `${await rows.count()} แถว · ตัวกรอง ${await filterText()}`);
          if (await doctorFilter.count()) {
            const reloaded = page.waitForResponse((r) => r.url().includes('/document-with-types') && !decodeURIComponent(r.url()).includes('documentIndexPractitionerId'), { timeout: 30_000 });
            await doctorFilter.locator('.ant-select-selection-item-remove').first().click();
            await reloaded;
          }
          await expect(rows, 'เอาตัวกรองออกแล้วต้องเห็นเอกสาร 1 รายการ').toHaveCount(1, { timeout: 30_000 });
          const row = await readRow(rows.first());
          before = row.doctor.text;
          note('TC-003 ก่อนลงตาราง', row.text);
          expect(before, 'ก่อนลงตารางต้องยังไม่มีชื่อแพทย์').not.toMatch(DOCTOR);
          await markEvidence(expected(row.doctor.cell, `ยังไม่มีแพทย์ (${before})`));
          await snapEvidence(page, 'ก่อนลงตาราง — ช่องแพทย์ของเอกสาร');
        });
        // สร้างเอกสารไม่ได้ = หยุดก่อนลงตาราง (ลงตารางแล้วผู้ป่วยรายนี้เล่น TC-003 ซ้ำไม่ได้)
        if (!created) return finish();
        const scheduled = await soft('TC-003 (SBH-5332) ขั้น 4 ลงตารางแพทย์ให้คำขอ Walk-in', async () => {
          const s = await scheduleWalkInRequest(page, hn);
          note('ลงตารางแพทย์', `${s.doctor} · ${s.slot}`);
        });
        if (scheduled)
          await soft('TC-003 (SBH-5332) ขั้น 5 เอกสารเดิมแสดงชื่อแพทย์ที่ลงตาราง', async () => {
            await openDocs();
            const visible = await rows.count();
            const row = visible ? await readRow(rows.first()) : undefined;
            note('TC-003 หลังลงตาราง', row?.text ?? `ไม่มีแถว · ตัวกรอง ${await filterText()}`);
            await showCompareTable(page, 'TC-003 เอกสารที่สร้างก่อนลงตารางแพทย์', ['ก่อนลงตาราง', 'หลังลงตาราง'], [{ label: 'ช่อง "แพทย์"', values: [before, row?.doctor.text ?? 'ไม่มีข้อมูล'], same: DOCTOR.test(row?.doctor.text ?? ''), result: '✓ ผ่าน' }], { side: 'bottom' });
            await markEvidence(row ? expected(row.doctor.cell, 'ชื่อแพทย์ที่ลงตาราง') : expected(emptyTable, 'เห็นเอกสาร · จริง: ไม่มีข้อมูล'));
            await holdForClip(page, 2_000);
            expect(row?.doctor.text ?? '', 'เอกสารเดิมต้องแสดงชื่อแพทย์ที่ลงตาราง').toMatch(DOCTOR);
          });
        await hideCompareTable(page);
      }

      // ── TC-001 สร้างเอกสารหลังลงตารางแพทย์ → ช่องแพทย์มีชื่อ ──
      if (run('001')) {
        await soft('TC-001 (SBH-5330) เอกสารที่สร้างหลังลงตารางแสดงชื่อแพทย์', async () => {
          await openDocs('TC-001');
          const count = await rows.count();
          await createReferral('หลังลงตาราง');
          await openDocs();
          const after = await rows.count();
          const row = after ? await readRow(rows.first()) : undefined;
          note('TC-001 แถวล่าสุด', `${count} → ${after} แถว · ${row?.text ?? 'ไม่มีข้อมูล'}`);
          await showCompareTable(page, 'TC-001 เอกสารที่สร้างหลังลงตารางแพทย์', ['ที่ควรเป็น', 'จริง'], [
            { label: 'ช่อง "แพทย์"', values: ['ดร. วิชัย รัตน์ เอื้อเฟื้อ', row?.doctor.text ?? 'ไม่มีข้อมูล'], same: DOCTOR.test(row?.doctor.text ?? '') },
            { label: 'จำนวนเอกสารในรายการ', values: [String(count + 1), String(after)], same: after === count + 1 },
          ], { side: 'bottom' });
          await markEvidence(row ? expected(row.doctor.cell, 'ชื่อแพทย์ของ Visit') : expected(emptyTable, 'เห็นเอกสาร · จริง: ไม่มีข้อมูล'));
          await holdForClip(page, 2_000);
          expect(after, 'ต้องมีเอกสารเพิ่ม 1 รายการ').toBe(count + 1);
          expect(row?.doctor.text ?? '', 'ช่องแพทย์ต้องเป็นแพทย์ที่ลงตาราง').toMatch(DOCTOR);
        });
        await hideCompareTable(page);
      }

      // ── TC-002 เปิดเมนูเอกสารโดยไม่แก้ตัวกรอง → เห็นเอกสารทันที ──
      if (run('002')) {
        await soft('TC-002 (SBH-5331) เปิดเมนูเอกสารเห็นเอกสารทันที', async () => {
          await openDocs('TC-002');
          const filter = await filterText();
          const n = await rows.count();
          note('TC-002 รายการตั้งต้น', `${n} แถว · ตัวกรองแพทย์ที่ระบบตั้งให้: ${filter}`);
          note('TC-002 ข้อสังเกต', (await doctorFilter.count()) ? `ระบบยังตั้งตัวกรองแพทย์ = ${filter} (SBH-4872 Canceled)` : 'ไม่มีตัวกรองแพทย์ตั้งต้น');
          const row = n ? await readRow(rows.first()) : undefined;
          await markEvidence(row ? expected(rows.first().getByRole('cell').nth(1), 'เห็นเอกสารโดยไม่แก้ตัวกรอง') : expected(emptyTable, 'เห็นเอกสาร · จริง: ไม่มีข้อมูล'));
          await holdForClip(page, 2_500);
          expect(n, 'รายการตั้งต้นต้องแสดงเอกสารที่สร้าง').toBeGreaterThan(0);
        });
      }

      // ── TC-004 อัปโหลดเอกสารจากเมนูเอกสาร → แพทย์ + คลินิกของ Visit ──
      if (run('004')) {
        await soft('TC-004 (SBH-5333) เอกสารที่อัปโหลดแสดงแพทย์และคลินิก', async () => {
          await openDocs('TC-004');
          const count = await rows.count();
          await main.getByRole('button', { name: /อัปโหลด/ }).filter({ visible: true }).first().click();
          const dialog = page.getByRole('dialog').filter({ hasText: 'อัปโหลดเอกสาร' }).filter({ visible: true }).last();
          await expect(dialog).toBeVisible({ timeout: 20_000 });
          const select = dialog.locator('.ant-select').first();
          await select.click();
          const options = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
          await expect(options.first(), 'ต้องมีประเภทเอกสารให้เลือก').toBeVisible({ timeout: 20_000 });
          note('TC-004 ประเภทที่มี (ส่วนที่แสดง)', (await options.allInnerTexts()).map(squash).join(' | '));
          const wanted = process.env.SBH2756_TYPE ?? '';
          const option = wanted ? options.filter({ hasText: wanted }).first() : options.first();
          const typeName = squash(await option.innerText());
          await option.click();
          await dialog.locator('input[type=file]').setInputFiles({ name: 'SBH-2756-upload-test.pdf', mimeType: 'application/pdf', buffer: UPLOAD_PDF });
          const send = dialog.getByRole('button', { name: /อัปโหลด$/ }).last();
          await expect(dialog).toContainText('SBH-2756-upload-test.pdf', { timeout: 15_000 });
          await expect(send).toBeEnabled();
          await markEvidence(filled(select), clicked(send));
          await snapEvidence(page, 'ก่อนกด — อัปโหลดเอกสาร');
          const uploaded = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/documents/upload'), { timeout: 60_000 });
          await send.click();
          const res = await uploaded;
          const sent = (res.request().postDataBuffer()?.toString('latin1') ?? '').match(/name="(hn|en|an|documentTypeCode|visitClassCode)"\r\n\r\n[^\r]*/g)?.map((s) => s.replace(/name="|"\r\n\r\n/g, (m) => (m === 'name="' ? '' : '='))) ?? [];
          note('TC-004 อัปโหลด', `${typeName} · ${res.status()} · ส่ง ${sent.join(' · ') || '(อ่านไม่ได้)'} · ${(await res.text().catch(() => '')).slice(0, 400)}`);
          expect(res.status(), 'อัปโหลดต้องสำเร็จ').toBeLessThan(300);
          await openDocs();
          const after = await rows.count();
          const row = after ? await readRow(rows.first()) : undefined;
          note('TC-004 แถวล่าสุด', `${count} → ${after} แถว · ${row?.text ?? 'ไม่มีข้อมูล'}`);
          await showCompareTable(page, 'TC-004 เอกสารที่อัปโหลด', ['ที่ควรเป็น', 'จริง'], [
            { label: 'ช่อง "แพทย์"', values: ['ดร. วิชัย รัตน์ เอื้อเฟื้อ', row?.doctor.text ?? 'ไม่มีข้อมูล'], same: DOCTOR.test(row?.doctor.text ?? '') },
            { label: 'ช่อง "คลินิก/Ward"', values: ['คลินิกอายุรกรรมโรคทั่วไป', row?.clinic.text ?? 'ไม่มีข้อมูล'], same: CLINIC.test(row?.clinic.text ?? '') },
            { label: 'จำนวนเอกสารในรายการ', values: [String(count + 1), String(after)], same: after === count + 1 },
          ], { side: 'bottom' });
          await markEvidence(...(row ? [expected(row.clinic.cell), expected(row.doctor.cell)] : [expected(emptyTable, 'เห็นเอกสาร · จริง: ไม่มีข้อมูล')]));
          await holdForClip(page, 2_000);
          expect(after, 'ต้องมีเอกสารเพิ่ม 1 รายการ').toBe(count + 1);
          expect(row?.doctor.text ?? '', 'ช่องแพทย์ต้องเป็นแพทย์ของ Visit').toMatch(DOCTOR);
          expect(row?.clinic.text ?? '', 'ช่องคลินิกต้องเป็นคลินิกของ Visit').toMatch(CLINIC);
        });
        await hideCompareTable(page);
      }

      await startClip(page, 'end');
      await test.info().attach('document-with-types', { body: listed.join('\n\n'), contentType: 'text/plain' });
      finish();
    },
  );
});
