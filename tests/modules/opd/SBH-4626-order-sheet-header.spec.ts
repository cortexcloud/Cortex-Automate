import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { thaiKey } from '../../../helpers/functions/er-discharge-summary';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, expected, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { addDrugsToCart, openEmrCpoe, signAllOrders, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs, hidePdf, pdfBox, pdfLineAt, pdfPages, showPdf } from '../../../helpers/functions/print-capture';
import { addProcedure, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { openWalkIn, scheduleAndCheckIn } from '../../../mock-data/station-nur';

// การ์ดบั๊ก SBH-4626 เอกสารที่พิมพ์จากคำสั่งการรักษา หัวเป็น "โรงพยาบาลเอชแล็บ" (EXE SBH-5339 · TC SBH-5349–5354)
// ตัวแก้ SBH-4704: GET /emr-api/users/branches ไม่คืน branch ที่ปิดใช้งาน (หน้าจอใช้ branch แรกของผู้ใช้)
// ผู้ป่วยใหม่ 1 ราย Visit เดียวครบ 6 TC · ลำดับ 006 (ใบรังสี = ตัวเทียบ) → 001 → 002 → 003 → 004 → 005
// ทำต่อรายเดิม: SBH4626_VISIT=<HN>,<VN>,<EN> · เฉพาะ TC: SBH4626_ONLY=005 · สั่งไว้แล้ว ไม่สั่งซ้ำ: SBH4626_ORDERED=006,001
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-4626-order-sheet-header.spec.ts --headed --project=chrome --output=<นอก OneDrive>

const LAB = { code: 'LAB0000001', key: 'Glucose', option: 'Glucose in XXX specimen (32203)' }; // ตัวเลือก Lab บน SBH Dev แสดงแค่ชื่อ ไม่มีรหัส
const PROC = { code: 'ACT0004950', location: /ห้องทำแผล/, key: 'แผล' };
const MED = { code: 'MED0000619', qty: '10', key: 'PARACETAMOL' };
const NED = { code: 'MED0000524', qty: '10', key: 'ATORVASTATIN' };
const IMG = { code: process.env.SBH4626_IMG ?? 'IMG0000194' };
const DUMP = '.cache/4626';

const ISSUE: Record<string, string> = { '001': 'SBH-5349', '002': 'SBH-5350', '003': 'SBH-5351', '004': 'SBH-5352', '005': 'SBH-5353', '006': 'SBH-5354' };
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const main = (page: Page) => page.getByRole('main');
/** ข้อความไทยจาก PDF วรรณยุกต์ / สระเพี้ยนได้ → เทียบแบบตัดวรรณยุกต์ (thaiKey) + ตัดช่องว่าง */
const key = (s: string) => thaiKey(s).split(' ').join('');

interface Sheet { pdf: Buffer; page: number; text: string }

test.describe('SBH-4626 หัวเอกสารที่พิมพ์จากคำสั่งการรักษาเป็นโรงพยาบาลสระบุรี', () => {
  test(
    'ใบรังสี / Lab / หัตถการ / ยา / ยานอกบัญชี หัวเอกสารเป็น รพ.สระบุรี (Super_User)',
    { tag: ['@SBH-4626', ...Object.values(ISSUE).map((i) => `@${i}`)], annotation: ['SBH-4626', ...Object.values(ISSUE)].map(linear) },
    async ({ page }) => {
      test.setTimeout(40 * 60_000);
      fs.mkdirSync(DUMP, { recursive: true });
      const { note, soft, finish } = makeRunner(page);
      const only = (process.env.SBH4626_ONLY ?? '006,001,002,003,004,005').split(',').map((x) => x.trim());
      const ordered = (process.env.SBH4626_ORDERED ?? '').split(',').map((x) => x.trim());
      const authorization = trackAuthorization(page);
      const print: PrintCapture = await capturePrintJobs(page);
      const branches: string[] = [];
      page.on('response', async (r) => {
        if (!r.url().includes('/emr-api/users/branches') || !r.ok()) return;
        const list = (await r.json().catch(() => [])) as { id: number; hospitalCode: string; info: { th: { name: string } } }[];
        branches.push(list.map((b) => `${b.id} ${b.info.th.name} (${b.hospitalCode})`).join(' , '));
      });
      await useExistingOrderLayout(page);
      await page.goto('/cortex/apps');
      await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
      note('ไฟล์แอป', await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /assets\/index-/.test(s))?.split('/').pop() ?? '-'));

      let [hn, vn, en] = (process.env.SBH4626_VISIT ?? '').split(',');
      if (!hn) {
        await checkStep(page, 'เตรียมข้อมูล ผู้ป่วยใหม่ + Visit OPD + เช็คอิน', async () => {
          const v = await openWalkIn(page, authorization(), print, 'SBH4626');
          [hn, vn, en] = [v.hn, v.vn, v.en];
          note('ผู้ป่วย', `${v.patient.firstName} ${v.patient.familyName} · HN ${hn} · ${vn} · ${en}`);
          console.log(`    ทำต่อรายเดิม: SBH4626_VISIT=${hn},${vn},${en}`);
          note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, v));
        });
      }

      const save = (name: string, s: Sheet) => fs.writeFileSync(`${DUMP}/${hn}-${name}.pdf`, s.pdf);

      /** สั่ง Lab / รังสี แบบ "วันนี้" → ตะกร้า */
      const addInvestigation = async (code: string, option = `[${code}]`) => {
        const box = main(page).getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
        await box.click();
        await box.fill('');
        await page.keyboard.type(code, { delay: 30 });
        await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: option }).first().click();
        const form = main(page).locator('form').filter({ hasText: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
        await expect(form).toBeVisible({ timeout: 30_000 });
        await page.waitForTimeout(2_000);
        const type = form.locator('.ant-form-item').filter({ hasText: 'ประเภท' }).first();
        if (!(await type.locator('input[type=radio][value="today"]').isChecked().catch(() => true))) await type.getByText('วันนี้', { exact: true }).click();
        // Lab ที่ไม่ระบุสิ่งส่งตรวจ (XXX) บังคับช่อง "ตำแหน่งร่างกาย" (SBH Dev 22 ธ.ค. 2026)
        const site = form.locator('.ant-form-item').filter({ hasText: 'ตำแหน่งร่างกาย' }).locator('input').first();
        if ((await site.count()) && (await site.isEditable()) && !(await site.inputValue())) await site.fill('แขนซ้าย');
        const rows = main(page).getByRole('row').filter({ hasText: option });
        const before = await rows.count();
        await form.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
        await expect.poll(() => rows.count(), { timeout: 40_000, message: `${code} ต้องเข้าตะกร้า` }).toBeGreaterThan(before);
      };

      /** กดปุ่มพิมพ์ → รองานพิมพ์ครบ (นิ่ง 4 วิ) → แยกเป็นรายหน้า */
      const printSheets = async (tc: string, name: string): Promise<Sheet[]> => {
        const button = main(page).locator('button').filter({ hasText: name }).filter({ visible: true }).last();
        await button.scrollIntoViewIfNeeded();
        if (!(await expect(button).toBeEnabled({ timeout: 20_000 }).then(() => true, () => false))) {
          await openEmrCpoe(page, { hn, vn, en });
          await button.scrollIntoViewIfNeeded();
          await expect(button, `ปุ่ม ${name} ต้องกดได้`).toBeEnabled({ timeout: 30_000 });
        }
        await page.mouse.move(400, 600);
        await markEvidence(clicked(button));
        await snapEvidence(page, `TC-${tc} ก่อนกด — ${name}`);
        await clearEvidenceMarks(page);
        const before = print.jobs.length;
        await button.dispatchEvent('click');
        await expect.poll(() => print.jobs.length, { timeout: 60_000, message: `กด ${name} แล้วต้องมีงานพิมพ์` }).toBeGreaterThan(before);
        for (let n = 0; n !== print.jobs.length; ) {
          n = print.jobs.length;
          await page.waitForTimeout(4_000);
        }
        const sheets: Sheet[] = [];
        for (const j of print.jobs.slice(before)) (await pdfPages(j.pdf)).forEach((text, i) => sheets.push({ pdf: j.pdf, page: i + 1, text }));
        note(`TC-${tc} งานพิมพ์`, `${print.jobs.length - before} งาน · ${sheets.map((s) => s.text.slice(0, 70)).join(' ‖ ')}`);
        fs.writeFileSync(`${DUMP}/${hn}-${tc}-text.txt`, sheets.map((s) => `--- หน้า ${s.page}\n${s.text}`).join('\n\n'));
        return sheets;
      };

      const pick = (sheets: Sheet[], what: string, ...words: string[]) => {
        const hit = sheets.find((s) => words.every((w) => key(s.text).includes(key(w))));
        if (!hit) throw new Error(`ไม่พบ ${what} ในงานพิมพ์ — ได้ ${sheets.map((s) => s.text.slice(0, 60)).join(' ‖ ')}`);
        return hit;
      };

      /** เปิดเอกสารบนจอ → ตารางเทียบชื่อ / ที่อยู่ → กรอบ → ตัดสิน */
      const checkHeader = async (tc: string, title: string, s: Sheet, withAddress: boolean, extra: CompareRow[] = []) => {
        save(tc, s);
        const all = key(s.text);
        const overlay = await showPdf(page, s.pdf, title, s.page, { fit: 'width', textLayer: true });
        await page.mouse.move(400, 900);
        const heads = await overlay.locator('[data-pdf-line]').evaluateAll((els) =>
          els.filter((e) => (e as HTMLElement).offsetTop < 240).map((e) => (e as HTMLElement).title));
        fs.writeFileSync(`${DUMP}/${hn}-${tc}-head.txt`, heads.join('\n'));
        note(`TC-${tc} หัวเอกสาร`, heads.slice(0, 8).join(' | '));
        const has = (w: string) => all.includes(key(w));
        const rows: CompareRow[] = [
          { label: 'ชื่อ "โรงพยาบาลสระบุรี"', values: [has('โรงพยาบาลสระบุรี') ? 'มี' : 'ไม่มี', 'มี'], same: has('โรงพยาบาลสระบุรี') },
          ...(withAddress
            ? ['18 ถ.เทศบาล 4', 'ปากเพรียว', '18000'].map((w) => ({ label: `ที่อยู่ "${w}"`, values: [has(w) ? 'มี' : 'ไม่มี', 'มี'], same: has(w) }))
            : []),
          ...['โรงพยาบาลเอชแล็บ', '2/4 รองเมือง'].map((w) => ({ label: `ข้อความ "${w}"`, values: [has(w) ? 'มี' : 'ไม่มี', 'ไม่มี'], same: !has(w) })),
          ...extra,
        ];
        await showCompareTable(page, `${title} — เทียบข้อความในเอกสาร`, ['ในเอกสาร', 'Expected'], rows, { side: 'left', width: '620px' });
        const nameLine = (await pdfLineAt(overlay, /โรงพยาบาล/)) ?? (await pdfLineAt(overlay, /./));
        const address = (await pdfLineAt(overlay, /เทศบาล/)) ?? (await pdfLineAt(overlay, /2\/4/));
        const marks = [nameLine, withAddress ? address : undefined].filter((l): l is Locator => !!l);
        if (marks.length) await markEvidence(...marks);
        await holdForClip(page, 2_500);
        const bad = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[0]} (ต้อง${r.values[1]})`);
        expect(bad, `หัวเอกสาร ${title} ไม่ตรง Expected: ${bad.join(' · ')}`).toEqual([]);
      };

      /** 1 TC: สั่ง → ส่งคำสั่ง → พิมพ์ → ตรวจหัวเอกสาร */
      const flow = async (tc: string, step: string, add: () => Promise<void>, verify: () => Promise<void>) => {
        if (!only.includes(tc)) return;
        await openEmrCpoe(page, { hn, vn, en });
        await startClip(page, `TC-${tc}`);
        await soft(`TC-${tc} (${ISSUE[tc]}) ${step}`, async () => {
          if (!ordered.includes(tc)) {
            await add();
            await clearEvidenceMarks(page);
            const r = await signAllOrders(page, 'ทดสอบ SBH-4626');
            if (r.dialogs.length) note(`TC-${tc} หน้าต่างตอนส่งคำสั่ง`, r.dialogs.join(' ‖ '));
          }
          await verify();
        });
        await startClip(page, `gap-${tc}`);
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await hidePdf(page);
      };

      await flow('006', 'ใบคำสั่งตรวจทางรังสีวิทยายังเป็น รพ.สระบุรี', () => addInvestigation(IMG.code), async () => {
        const s = pick(await printSheets('006', 'พิมพ์ใบคำสั่ง'), 'ใบคำสั่งตรวจทางรังสีวิทยา', 'รังสีวิทยา');
        // แบบฟอร์มใบรังสีมีแค่ชื่อโรงพยาบาล ไม่มีบรรทัดที่อยู่ / ตรา (22 ธ.ค. 2026) → แสดงเป็นข้อสังเกต ไม่ตัดสิน
        const address = key(s.text).includes(key('เทศบาล'));
        await checkHeader('006', 'ใบคำสั่งตรวจทางรังสีวิทยา', s, false, [{ label: 'บรรทัดที่อยู่', values: [address ? 'มี' : 'แบบฟอร์มนี้ไม่มีบรรทัดที่อยู่', '-'], same: true, result: 'ข้อสังเกต' }]);
      });
      await flow('001', 'หัวใบคำสั่งของผู้ป่วย (Lab)', () => addInvestigation(LAB.code, LAB.option), async () => {
        const s = pick(await printSheets('001', 'พิมพ์ใบคำสั่ง'), 'ใบคำสั่งของผู้ป่วย (Lab)', 'ใบคำสั่งของผู้ป่วย', LAB.key);
        await checkHeader('001', 'ใบคำสั่งของผู้ป่วย (Lab)', s, true);
      });
      await flow('002', 'หัวใบคำสั่งของผู้ป่วย (หัตถการ)', async () => { await addProcedure(page, PROC.code, { location: PROC.location }); }, async () => {
        const s = pick(await printSheets('002', 'พิมพ์ใบคำสั่ง'), 'ใบคำสั่งของผู้ป่วย (หัตถการ)', 'ใบคำสั่งของผู้ป่วย', PROC.key);
        await checkHeader('002', 'ใบคำสั่งของผู้ป่วย (หัตถการ)', s, true);
      });
      await flow('003', 'หัวใบคำสั่งยาของผู้ป่วย', () => addDrugsToCart(page, [MED]), async () => {
        const s = pick(await printSheets('003', 'พิมพ์ใบคำสั่ง'), 'ใบคำสั่งยาของผู้ป่วย', 'ใบคำสั่งยา', MED.key);
        await checkHeader('003', 'ใบคำสั่งยาของผู้ป่วย', s, true);
      });
      await flow('004', 'หัวใบยานอกบัญชี', () => addDrugsToCart(page, [NED]), async () => {
        const s = pick(await printSheets('004', 'พิมพ์ใบยานอกบัญชี'), 'หนังสือรับรองยานอกบัญชี', 'นอกบัญชี');
        await checkHeader('004', 'หนังสือรับรอง ยานอกบัญชียาหลักแห่งชาติ', s, false);
      });

      if (only.includes('005')) {
        await openEmrCpoe(page, { hn, vn, en });
        await startClip(page, 'TC-005');
        await soft(`TC-005 (${ISSUE['005']}) ตราบนหัวใบคำสั่งเป็นตรา รพ.สระบุรี`, async () => {
          const s = pick(await printSheets('005', 'พิมพ์ใบคำสั่ง'), 'ใบคำสั่งของผู้ป่วย', 'ใบคำสั่งของผู้ป่วย', LAB.key);
          save('005', s);
          const overlay = await showPdf(page, s.pdf, 'ใบคำสั่งของผู้ป่วย — ตราที่มุมซ้ายบน', s.page, { fit: 'width', textLayer: true });
          await page.mouse.move(400, 900);
          // ตราอยู่ซ้ายของบรรทัดชื่อโรงพยาบาล: วัดสีของพื้นที่นั้น (ตรา รพ.สระบุรี สีเขียว · ตรามหิดลเดิมเป็นขาวดำ) — ลวดลาย / ตัวอักษรในตรายืนยันด้วยการเปิดดูภาพ
          const green = await overlay.locator('[data-pdf-page]').evaluate((sheet) => {
            const scale = Number((sheet as HTMLElement).dataset.scale) * 2;
            const c = sheet.querySelector('canvas')!;
            const d = c.getContext('2d')!.getImageData(14 * scale, 22 * scale, 38 * scale, 36 * scale).data;
            let g = 0;
            let ink = 0;
            for (let i = 0; i < d.length; i += 4) {
              const [r, gr, b] = [d[i], d[i + 1], d[i + 2]];
              if (r < 235 || gr < 235 || b < 235) ink++;
              if (gr > r + 40 && gr > b + 10) g++;
            }
            return { ink, share: ink ? g / ink : 0 };
          });
          note('TC-005 สีของตรา', `สีเขียว ${(green.share * 100).toFixed(0)}% ของพื้นที่ตรา`);
          await markEvidence(await pdfBox(overlay, { x: 16, y: 25, width: 34, height: 34 }, 'logo', 1));
          await holdForClip(page, 2_500);
          expect(green.ink, 'หัวเอกสารต้องมีตรา').toBeGreaterThan(200);
          expect(green.share, 'ตราต้องเป็นสีเขียวของ รพ.สระบุรี').toBeGreaterThan(0.4);
        });
        await startClip(page, 'gap-005');
        await hidePdf(page);
      }

      note('branch ของผู้ใช้ (GET /emr-api/users/branches)', [...new Set(branches)].join(' ‖ ') || 'ไม่พบคำขอ');
      note('สรุป', `HN ${hn} · ${vn} · ${en}`);
      finish();
    },
  );
});
