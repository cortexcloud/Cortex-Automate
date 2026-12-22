import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, expected, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { addDrugsToCart, openEmrCpoe, signAllOrders, unsentRowsOf, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs, hidePdf, pdfLineAt, pdfPages, showPdf } from '../../../helpers/functions/print-capture';
import { cellByHeader, headersOf, squash } from '../../../helpers/functions/table';
import type { PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { openAccount } from '../../../mock-data/station-csh';
import { openWalkIn, scheduleAndCheckIn } from '../../../mock-data/station-nur';
import { createRx, openCreatePage, openRx, printFromRx } from '../../../mock-data/station-pha';
import { coverageTable } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-2810 [CPOE][Pharmacy][สิทธิ UC] ยาเบิกได้หลายหน่วย ห้องยา / การเงินคิดเพดานต่อหน่วยเป็นเพดานทั้งรายการ (ไม่มี TC)
// Sub-Issue ของ dev: SBH-3742 (เพดานตั้งต้น = benefitLimitPerUnit × quantity) · SBH-3744 (รวมค่าใช้จ่าย (วันนี้) นับยาซ้ำ) · SBH-3903 ข้อ 1 (แก้ไข Visit ไม่บันทึกลำดับสิทธิ)
// ข้อทดสอบที่ผู้ใช้เลือก (22 ธ.ค. 2026 · SBH Dev · ผู้ป่วยใหม่ 1 ราย ทิ้ง Visit · ไม่ชำระเงิน):
//   1 LINCOMYCIN 7 vial · 2 PARACETAMOL 10 เม็ด (เบิกได้เต็ม) · 3 LINCOMYCIN 1 vial · 4 รวมค่าใช้จ่าย (วันนี้) ไม่นับยาซ้ำ · 5 แก้ไข Visit ลากสิทธิ UC เป็นลำดับ 1 แล้วลำดับคงอยู่ + ห้องยาใช้ UC
// SBH Dev: LINCOMYCIN ราคา 6.00 (การ์ด = 3.50) เพดาน UC 4.63 → 7 vial = 42.00 / 32.41 / 9.59 · PARACETAMOL 1.00 / 1.00
// ทำต่อรายเดิม: SBH2810_VISIT=<HN>,<VN>,<EN> · เฉพาะข้อ: SBH2810_ONLY=1,4 · สร้างใบยาแล้ว: SBH2810_RX<ข้อ>=<เลขใบยา> · ส่งคำสั่งแล้ว: SBH2810_SENT=<ข้อ>
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-2810-uc-multi-unit-benefit.spec.ts --headed --project=chrome --output=<นอก OneDrive>

interface Case { n: 1 | 2 | 3 | 5; code: string; name: string; qty: number; unit: string; price: number; limit: number }
const LINCO = { code: 'med0000006', name: 'UTO LINCOMYCIN', unit: 'vial', price: 6, limit: 4.63 };
const PARA = { code: 'MED0000619', name: 'PARACETAMOL', unit: 'เม็ด', price: 1, limit: 1 };
const CASES: Record<number, Case> = {
  1: { n: 1, ...LINCO, qty: 7 },
  2: { n: 2, ...PARA, qty: 10 },
  3: { n: 3, ...LINCO, qty: 1 },
  5: { n: 5, ...PARA, qty: 5 },
};
const UC = 'H03 - สิทธิ UC';
const DUMP = '.cache/2810';

interface Amount { total: number; claim: number; non: number }
const r2 = (n: number) => Math.round(n * 100) / 100;
const baht = (n: number) => (Number.isNaN(n) ? '(อ่านไม่ได้)' : n.toFixed(2));
const money = (s: string) => (/^-?$/.test(s.trim()) ? 0 : Number(s.replace(/[^\d.-]/g, '') || NaN));
const want = (c: Case): Amount => {
  const total = r2(c.price * c.qty);
  const claim = r2(Math.min(total, c.limit * c.qty));
  return { total, claim, non: r2(total - claim) };
};
const show = (a: Amount) => `${baht(a.total)} / ${baht(a.claim)} / ${baht(a.non)}`;
const same = (a: Amount, b: Amount) => ([['total'], ['claim'], ['non']] as [keyof Amount][]).every(([k]) => Math.abs(a[k] - b[k]) < 0.005);
const main = (page: Page) => page.getByRole('main');
// ไม่แยกตัวพิมพ์: ห้องยา SBH Dev แสดง med0000006 (LINCOMYCIN) เป็น [MED0000006] DEXTROSE — จับแถวให้ได้ก่อน แล้วเทียบชื่อยาแยกต่างหาก
const codeRe = (code: string) => new RegExp(`\\[${code}\\]`, 'i');
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });

const dump = (name: string, text: string) => {
  fs.mkdirSync(DUMP, { recursive: true });
  fs.writeFileSync(`${DUMP}/${name}.txt`, text);
};

/** ช่องแรกที่หัวคอลัมน์ตรงกับชื่อใดชื่อหนึ่ง */
async function cell(row: Locator, ...names: string[]) {
  const heads = await headersOf(row);
  const name = names.find((n) => heads.includes(n));
  if (!name) throw new Error(`ไม่มีคอลัมน์ ${names.join(' / ')} — มี ${heads.join(' | ')}`);
  return cellByHeader(row, name);
}

test.describe('SBH-2810 ยอดเบิกได้ของยาหลายหน่วย สิทธิ UC ตรงกันทุกหน้า', () => {
  test(
    'CPOE → ห้องยา → เอกสารใบยา → การเงิน ยอดเบิกได้ / เบิกไม่ได้ตรงกัน + ไม่นับยาซ้ำ + ลำดับสิทธิคงอยู่ (Super_User)',
    { tag: ['@SBH-2810', '@SBH-3742', '@SBH-3744', '@SBH-3903'], annotation: ['SBH-2810', 'SBH-3742', 'SBH-3744', 'SBH-3903'].map(linear) },
    async ({ page }) => {
      test.setTimeout(45 * 60_000);
      const { note, soft, finish } = makeRunner(page);
      const only = (process.env.SBH2810_ONLY ?? '1,2,3,4,5').split(',').map((x) => x.trim());
      const sent = (process.env.SBH2810_SENT ?? '').split(',');
      const authorization = trackAuthorization(page);
      const print: PrintCapture = await capturePrintJobs(page);
      await useExistingOrderLayout(page);
      await page.goto('/cortex/apps');
      await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });

      let [hn, vn, en] = (process.env.SBH2810_VISIT ?? '').split(',');
      if (!hn) {
        await checkStep(page, 'เตรียมข้อมูล ผู้ป่วยใหม่ + Visit OPD สิทธิ UC ลำดับ 1 + เช็คอิน', async () => {
          const v = await openWalkIn(page, authorization(), print, 'SBH2810');
          [hn, vn, en] = [v.hn, v.vn, v.en];
          note('ผู้ป่วย', `${v.patient.firstName} ${v.patient.familyName} · HN ${hn} · ${vn} · ${en}`);
          console.log(`    ทำต่อรายเดิม: SBH2810_VISIT=${hn},${vn},${en}`);
          note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, v));
        });
      }

      /** ตาราง "รวมค่าใช้จ่าย (วันนี้)" ใน CPOE */
      const costTable = () => page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'รายการค่าใช้จ่าย' }) }).filter({ visible: true }).last();

      /** 1 ข้อ: สั่งยา → ห้องยา → ใบยา / เอกสาร → การเงิน · แต่ละหน้าเป็นขั้นของตัวเอง ไม่ผ่านแล้วเล่นต่อ */
      const flow = async (c: Case) => {
        const W = want(c);
        const T = `ข้อ ${c.n}`;
        // ค่าที่อ่านได้ของรอบก่อน (ทำต่อรายเดิม) เก็บในไฟล์ ให้ตารางเทียบครบทุกหน้า
        const state = `${DUMP}/got-${hn}-${c.n}.json`;
        const got: { place: string; a: Amount }[] = fs.existsSync(state) ? JSON.parse(fs.readFileSync(state, 'utf8')) : [];
        const put = (place: string, a: Amount) => {
          const i = got.findIndex((g) => g.place === place);
          if (i < 0) got.push({ place, a });
          else got[i] = { place, a };
          fs.mkdirSync(DUMP, { recursive: true });
          fs.writeFileSync(state, JSON.stringify(got));
          note(`${T} ${place}`, `รวม / เบิกได้ / เบิกไม่ได้ = ${show(a)} · Expected ${show(W)}`);
        };
        const check = (place: string, a: Amount) => expect(same(a, W), `${place}: ได้ ${show(a)} · ต้องเป็น ${show(W)}`).toBe(true);
        let rx = process.env[`SBH2810_RX${c.n}`] ?? '';

        if (!rx && !sent.includes(String(c.n))) {
          await openEmrCpoe(page, { hn, vn, en });
          await startClip(page, `T${c.n}`);
          let ordered = false;
          await soft(`${T} CPOE สั่ง ${c.name} ${c.qty} ${c.unit}`, async () => {
            await addDrugsToCart(page, [{ code: c.code, qty: String(c.qty) }]);
            await page.waitForTimeout(3_000);
            const row = unsentRowsOf(page, c.code).first().locator('xpath=ancestor::tr[1]');
            await expect(row).toBeVisible();
            dump(`T${c.n}-cpoe`, `${(await headersOf(row)).join(' | ')}\n${squash(await row.innerText())}`);
            const [t, cr, pay] = [await cell(row, 'รวม'), await cell(row, 'เครดิต'), await cell(row, 'ต้องชำระ', 'จ่าย')];
            const a = { total: money(t.text), claim: money(cr.text), non: money(pay.text) };
            put('CPOE', a);
            await markEvidence(t.cell, cr.cell, pay.cell, clicked(main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first()));
            await snapEvidence(page, `${T} ก่อนกด — CPOE ส่งคำสั่ง`);
            const s = await signAllOrders(page, 'ทดสอบ SBH-2810');
            ordered = s.accepted;
            if (s.dialogs.length) note(`${T} หน้าต่างตอนส่งคำสั่ง`, s.dialogs.join(' ‖ '));
            await clearEvidenceMarks(page);
            check('CPOE', a);
          });
          if (!ordered) throw new Error(`${T}: ส่งคำสั่งยาไม่สำเร็จ — ทำต่อไม่ได้`);
        } else await startClip(page, `T${c.n}`);

        if (!rx) {
          await soft(`${T} ห้องยา ยอดก่อนสร้างใบยา`, async () => {
            const p = await openCreatePage(page, hn);
            expect(p.found, `HN ${hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
            const row = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: codeRe(c.code) }).first();
            await expect(row).toBeVisible({ timeout: 30_000 });
            await expect.poll(async () => (await cell(row, 'ราคารวม')).text, { timeout: 30_000 }).toMatch(/\d/);
            await page.waitForTimeout(3_000);
            dump(`T${c.n}-pharmacy`, `${(await headersOf(row)).join(' | ')}\n${squash(await row.innerText())}`);
            const shown = squash(await row.innerText()).match(/\[MED\d+\][^(]*/i)?.[0].trim() ?? '';
            const [t, cr, nc, cov] = [await cell(row, 'ราคารวม'), await cell(row, 'เบิกได้', 'เครดิต'), await cell(row, 'เบิกไม่ได้'), await cell(row, 'สิทธิ')];
            const a = { total: money(t.text), claim: money(cr.text), non: money(nc.text) };
            put('ห้องยา (ก่อนสร้างใบยา)', a);
            note(`${T} ห้องยา สิทธิของแถวยา`, cov.text);
            note(`${T} ห้องยา ชื่อยาที่แสดง`, `${shown} · หมอสั่ง [${c.code}] ${c.name}`);
            const auto = main(page).getByRole('checkbox', { name: 'Print ฉลากยาอัตโนมัติ' });
            if (await auto.isChecked().catch(() => false)) await auto.uncheck();
            await markEvidence(row.getByText(codeRe(c.code)).first(), cov.cell, t.cell, cr.cell, nc.cell);
            await snapEvidence(page, `${T} ห้องยา ยอดตามสิทธิ`);
            const req = page.waitForRequest((r) => r.method() === 'POST' && new URL(r.url()).pathname === '/cortex-api/opd/prescriptions', { timeout: 120_000 });
            const made = await createRx(page);
            expect(made.id, `สร้างใบยาไม่สำเร็จ: ${made.status} ${made.body}`).toBeTruthy();
            rx = made.id!;
            const body = (await req).postData() ?? '';
            dump(`T${c.n}-create-rx-request`, body);
            note(`${T} ใบยา`, `${rx} · totalCredit ที่ส่ง ${[...body.matchAll(/"totalCredit":\s*([\d.]+|null)/g)].map((m) => m[1]).join(', ') || '-'} · ทำต่อ: SBH2810_RX${c.n}=${rx}`);
            if (c.n === 5) expect(cov.text, 'ห้องยาต้องใช้สิทธิ UC เป็นค่าตั้งต้น').toMatch(/UC/);
            expect.soft(shown.includes(c.name), `ห้องยาต้องแสดงยาตัวที่หมอสั่ง [${c.code}] ${c.name} · จริง: ${shown}`).toBe(true);
            check('ห้องยา', a);
          });
          if (!rx) throw new Error(`${T}: สร้างใบยาไม่สำเร็จ — ทำต่อไม่ได้`);
        }

        await soft(`${T} เอกสารข้อมูลใบยา`, async () => {
          await openRx(page, hn, rx, 'ใบยารอจัด');
          dump(`T${c.n}-rx-page`, squash(await main(page).innerText()));
          const row = main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: codeRe(c.code) }).first();
          const [t, cr, pay] = [await cell(row, 'ราคารวม'), await cell(row, 'เบิก', 'เครดิต', 'เบิกได้'), await cell(row, 'ชำระ', 'เบิกไม่ได้')];
          const onPage = { total: money(t.text), claim: money(cr.text), non: money(pay.text) };
          put('หน้าใบยา (หลังสร้าง)', onPage);
          await markEvidence(t.cell, cr.cell, pay.cell);
          await snapEvidence(page, `${T} หน้าใบยา ${rx}`);
          await clearEvidenceMarks(page);
          const p = await printFromRx(page, print, 'พิมพ์ใบยา', false);
          expect(p.pdfs.length, `พิมพ์ใบยาไม่ได้เอกสาร · ${p.errs.join(' ; ')}`).toBeGreaterThan(0);
          const text = squash((await pdfPages(p.pdfs[0])).join(' '));
          dump(`T${c.n}-pdf`, text);
          const m = text.match(/เบิกได้\s*([\d,]+\.\d{2})\s*เบิกไม่ได้\s*([\d,]+\.\d{2})/);
          const claim = m ? money(m[1]) : NaN;
          const non = m ? money(m[2]) : NaN;
          const sum = text.match(/([\d,]+\.\d{2})\s*รวม \d+ รายการ/);
          const a = { total: sum ? money(sum[1]) : NaN, claim, non };
          put('เอกสารข้อมูลใบยา', a);
          await page.mouse.move(900, 800);
          const overlay = await showPdf(page, p.pdfs[0], `ข้อมูลใบยา ${rx}`, 1, { fit: 'width', textLayer: true });
          const line = (await pdfLineAt(overlay, /เบิกไม่ได้/)) ?? (await pdfLineAt(overlay, /เบิกได้/));
          if (line) await markEvidence(line);
          await snapEvidence(page, `${T} เอกสารข้อมูลใบยา ${rx}`);
          await hidePdf(page);
          check('หน้าใบยา', onPage);
          check('เอกสารข้อมูลใบยา', a);
        });
        await hidePdf(page);

        await soft(`${T} การเงิน + เทียบทุกหน้า`, async () => {
          await openAccount(page, hn, vn);
          const rows = main(page).getByRole('row').filter({ visible: true }).filter({ hasText: new RegExp(c.code, 'i') });
          await expect(rows.first()).toBeVisible({ timeout: 60_000 });
          // ยาตัวเดียวกันมีหลายแถวได้ (7 vial / 1 vial) → เลือกแถวที่ยอดรวมตรงกับที่สั่ง
          const all: string[] = [];
          let hit: Locator | undefined;
          for (let i = 0; i < (await rows.count()); i++) {
            const row = rows.nth(i);
            const total = (await cell(row, 'รวม')).text;
            all.push(squash(await row.innerText()));
            if (!hit && Math.abs(money(total) - W.total) < 0.005) hit = row;
          }
          dump(`T${c.n}-cashier`, `${(await headersOf(rows.first())).join(' | ')}\n${all.join('\n')}`);
          expect(hit, `การเงินต้องมีแถว ${c.name} ยอดรวม ${baht(W.total)} — มี ${all.join(' ‖ ')}`).toBeTruthy();
          const [t, cr, nc, due] = [await cell(hit!, 'รวม'), await cell(hit!, 'เครดิต', 'เบิกได้'), await cell(hit!, 'เบิกไม่ได้'), await cell(hit!, 'ต้องชำระ')];
          const a = { total: money(t.text), claim: money(cr.text), non: money(nc.text) };
          put('การเงิน', a);
          note(`${T} การเงิน ต้องชำระ`, due.text);
          const table: CompareRow[] = got.map((g) => ({ label: g.place, values: [baht(g.a.total), baht(g.a.claim), baht(g.a.non), show(W)], same: same(g.a, W) }));
          await showCompareTable(page, `${T} ${c.name} ${c.qty} ${c.unit} (ราคา ${baht(c.price)} · เพดาน UC ${baht(c.limit)} ต่อหน่วย)`, ['รวม', 'เบิกได้', 'เบิกไม่ได้ / ต้องชำระ', 'Expected (รวม / เบิกได้ / เบิกไม่ได้)'], table, { side: 'bottom' });
          await markEvidence(t.cell, cr.cell, nc.cell, due.cell);
          await holdForClip(page, 2_500);
          check('การเงิน', a);
          expect(money(due.text), 'การเงิน ต้องชำระ').toBeCloseTo(W.non, 2);
        });
        await hideCompareTable(page);
      };

      if (only.includes('1')) await flow(CASES[1]);

      if (only.includes('4')) {
        await openEmrCpoe(page, { hn, vn, en });
        await startClip(page, 'T4');
        await soft('ข้อ 4 รวมค่าใช้จ่าย (วันนี้) ไม่นับยาซ้ำหลังสร้างใบยา', async () => {
          const table = costTable();
          await expect(table).toBeVisible({ timeout: 60_000 });
          await table.scrollIntoViewIfNeeded();
          await page.waitForTimeout(4_000);
          const heads = (await table.locator('thead th').allInnerTexts()).map(squash);
          const lines: string[][] = [];
          for (const tr of await table.locator('tbody tr, tfoot tr').filter({ visible: true }).all()) lines.push((await tr.locator('td').allInnerTexts()).map(squash));
          dump('T4-cost', [heads.join(' | '), ...lines.map((l) => l.join(' | '))].join('\n'));
          const med = lines.filter((l) => l.some((x) => /^MEDICATION|^ยา/i.test(x)));
          const supply = lines.filter((l) => l.some((x) => /INSTRUMENT|MED SUPPLY/i.test(x)));
          note('ข้อ 4 รวมค่าใช้จ่าย (วันนี้)', lines.map((l) => l.join(' | ')).join(' ‖ '));
          const W = want(CASES[1]);
          const sum = lines.find((l) => l.some((x) => /^รวมทั้งหมด/.test(x)));
          const nums = (l?: string[]) => (l ?? []).filter((x) => /^[\d,]+\.\d{2}$/.test(x)).map(money);
          const cmp: CompareRow[] = [
            { label: 'จำนวนแถวหมวดยา', values: [String(med.length), '1'], same: med.length === 1 },
            { label: 'แถว INSTRUMENT / MED SUPPLY', values: [supply.length ? supply.map((l) => l.join(' ')).join(' ; ') : 'ไม่มี', 'ไม่มี'], same: supply.length === 0 },
            { label: 'ยอดแถวยา (รวม / เครดิต / ต้องชำระ)', values: [nums(med[0]).map(baht).join(' / '), show(W)], same: nums(med[0]).slice(-3).join() === [W.total, W.claim, W.non].join() },
            { label: 'รวมทั้งหมด', values: [nums(sum).map(baht).join(' / '), show(W)], same: nums(sum).slice(-3).join() === [W.total, W.claim, W.non].join() },
          ];
          await showCompareTable(page, 'ข้อ 4 รวมค่าใช้จ่าย (วันนี้) หลังสร้างใบยา LINCOMYCIN 7 vial', ['หน้าจอ', 'Expected'], cmp, { side: 'left', width: '760px' });
          await markEvidence(expected(table));
          await holdForClip(page, 2_500);
          for (const r of cmp) expect.soft(r.same, `${r.label}: ได้ ${r.values[0]} ต้องเป็น ${r.values[1]}`).toBe(true);
          expect(cmp.every((r) => r.same), 'รวมค่าใช้จ่าย (วันนี้) ต้องไม่นับยาซ้ำ').toBe(true);
        });
        await hideCompareTable(page);
      }

      if (only.includes('2')) await flow(CASES[2]);
      if (only.includes('3')) await flow(CASES[3]);

      if (only.includes('5')) {
        const holders = () => coverageTable(page).getByRole('row').filter({ has: page.getByRole('button', { name: 'holder' }) });
        const order = async () => (await holders().allInnerTexts()).map((t) => t.match(/H\d+ - [^\n\t]+/)?.[0].trim() ?? squash(t));
        const openEdit = async () => {
          await page.goto(`/cortex/next/patients/${hn}?actions=editVisit&vn=${vn}&editVN=${vn}`);
          await expect(holders().first()).toBeVisible({ timeout: 120_000 });
          await page.waitForTimeout(4_000);
        };
        const dragLastToFirst = async () => {
          const a = (await holders().last().getByRole('button', { name: 'holder' }).boundingBox())!;
          const b = (await holders().first().getByRole('button', { name: 'holder' }).boundingBox())!;
          const x = a.x + a.width / 2;
          const y = a.y + a.height / 2;
          await page.mouse.move(x, y);
          await page.mouse.down();
          for (let i = 1; i <= 10; i++) await page.mouse.move(x, y + ((b.y - a.y - 8) * i) / 10);
          await page.mouse.up();
          await page.waitForTimeout(1_000);
        };
        const save = async (shot: string) => {
          const button = main(page).locator('button.ant-btn-primary:not([disabled])').filter({ visible: true, hasText: /^\s*บันทึก\s*$/ }).last();
          await markEvidence(holders().first(), clicked(button));
          await snapEvidence(page, shot);
          const res = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /UpdateVisit|EditVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
          res.catch(() => {});
          await button.click();
          const r = await res;
          const post = r.request().postData() ?? '';
          dump(`T5-save-${Date.now()}`, `${post}\n\n${(await r.text()).slice(0, 4000)}`);
          note('ข้อ 5 priority ที่ส่ง', [...post.matchAll(/"priority":\s*(\d+|null)/g)].map((m) => m[1]).join(', ') || '(ไม่ส่ง priority)');
          await page.waitForTimeout(3_000);
        };
        await openEdit();
        await startClip(page, 'T5-visit');
        await soft('ข้อ 5 แก้ไข Visit ลากสิทธิ UC เป็นลำดับ 1 แล้วลำดับคงอยู่', async () => {
          const before = await order();
          note('ข้อ 5 ลำดับสิทธิตอนเริ่ม', before.join(' › '));
          expect(before.length, 'ต้องมีสิทธิอย่างน้อย 2 รายการ').toBeGreaterThan(1);
          if (before[0].startsWith('H03')) {
            await dragLastToFirst();
            expect((await order())[0], 'ลากสิทธิอื่นขึ้นลำดับ 1').not.toContain('H03');
            await save('ข้อ 5 ก่อนกด — บันทึก (สิทธิอื่นลำดับ 1)');
            await openEdit();
            const mid = await order();
            note('ข้อ 5 เปิดใหม่ครั้งที่ 1', mid.join(' › '));
            expect(mid[0], 'เปิดใหม่ สิทธิอื่นต้องยังเป็นลำดับ 1').not.toContain('H03');
          }
          await dragLastToFirst();
          expect((await order())[0], 'ลากสิทธิ UC ขึ้นลำดับ 1').toContain('H03');
          await save('ข้อ 5 ก่อนกด — บันทึก (UC ลำดับ 1)');
          await openEdit();
          const after = await order();
          note('ข้อ 5 เปิดใหม่ครั้งที่ 2', after.join(' › '));
          await markEvidence(expected(holders().first(), 'UC ลำดับ 1 หลังเปิดใหม่'));
          await holdForClip(page, 2_000);
          expect(after[0], `เปิดใหม่ ${UC} ต้องยังเป็นลำดับ 1`).toContain('H03');
        });
        await flow(CASES[5]);
      }

      await startClip(page, 'after');
      note('สรุป', `HN ${hn} · ${vn} · ${en}`);
      finish();
    },
  );
});
