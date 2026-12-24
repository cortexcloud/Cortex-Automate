import fs from 'node:fs';
import type { Locator, Page, Response } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip } from '../../../helpers/functions/fixtures';
import { notices, recordNotices, waitNotice } from '../../../helpers/functions/notices';
import { addDrugsToCart, cartRowsOf, openEmrCpoe, planRefillRounds, signAllOrders, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { headersOf, squash } from '../../../helpers/functions/table';
import { openDoctorWindow } from '../../../helpers/functions/windows';
import type { PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { openWalkIn, scheduleAndCheckIn } from '../../../mock-data/station-nur';
import { createRx, openCreatePage, openRx } from '../../../mock-data/station-pha';

// การ์ดบั๊ก SBH-2784 แก้แผน Refill หลังส่งคำสั่ง → ตะกร้า / หน้ารับออเดอร์ / ใบยา ต้องตรงแผนใหม่ + หน้าต่าง Refill ล็อกหลังสร้างใบยา
// EXE SBH-5421 → HPY SBH-5422 (TC 001–005 = SBH-5424–5428) · UHP SBH-5423 (TC 006–007 = SBH-5429–5430)
// แพทย์ = Doctor (หน้าต่างแยก) · เภสัช = Super_User (หน้าหลัก) · ผู้ป่วยใหม่ 1 ราย Visit OPD ทิ้งไว้
// ยา A = ATORVASTATIN MED0000524 ยอด 28 · Refill 3 รอบ รอบละ 7 → รอบ 3 = 5 (จ่ายครั้งนี้ 9) → รอบ 1 = 10 (จ่ายครั้งนี้ 6)
// ทำต่อรายเดิม (ยังไม่สั่งยา): SBH2784_VISIT=<HN>,<VN>,<EN> · ยาอื่น: SBH2784_DRUG=<รหัส>,<ชื่อ>
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-2784-refill-plan-after-send.spec.ts --headed --project=chrome --output=<นอก OneDrive>

const [CODE, NAME] = (process.env.SBH2784_DRUG ?? 'MED0000524,ATORVASTATIN').split(',');
const TOTAL = 28;
const DUMP = '.cache/2784';
const TC = {
  '001': 'TC-001 (SBH-5424)', '002': 'TC-002 (SBH-5425)', '003': 'TC-003 (SBH-5426)', '004': 'TC-004 (SBH-5427)',
  '005': 'TC-005 (SBH-5428)', '006': 'TC-006 (SBH-5429)', '007': 'TC-007 (SBH-5430)',
} as const;
const ISSUES = ['SBH-2784', 'SBH-5421', 'SBH-5424', 'SBH-5425', 'SBH-5426', 'SBH-5427', 'SBH-5428', 'SBH-5429', 'SBH-5430'];

const main = (p: Page) => p.getByRole('main');
const num = (s: string) => Number((s.match(/-?[\d,]+(\.\d+)?/)?.[0] ?? 'NaN').replace(/,/g, ''));
const baht = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '(อ่านไม่ได้)');
const near = (a: number, b: number) => Math.abs(a - b) < 0.005;
const isRefillSave = (r: Response) => r.url().endsWith('/cortex-api/graphql') && /CreateMedicationRefills/i.test(r.request().postData() ?? '');
const dump = (name: string, text: string) => {
  fs.mkdirSync(DUMP, { recursive: true });
  fs.writeFileSync(`${DUMP}/${name}.txt`, text);
};

/** ช่องของแถวตามหัวคอลัมน์ (หัวแรกที่ตรง) */
async function col(row: Locator, head: RegExp): Promise<{ cell: Locator; text: string }> {
  const heads = await headersOf(row);
  const i = heads.findIndex((h) => head.test(h));
  if (i < 0) throw new Error(`ไม่มีคอลัมน์ ${head} — มี ${heads.join(' | ')}`);
  const cell = row.locator('td').filter({ visible: true }).nth(i);
  return { cell, text: squash(await cell.innerText()) };
}
/** จำนวนในช่อง: ช่องกรอก (หน้ารับออเดอร์) หรือข้อความ */
async function qtyOf(cell: Locator): Promise<number> {
  const input = cell.locator('input:not([type="checkbox"]):not([role="combobox"])').first();
  return num((await input.count()) ? await input.inputValue() : squash(await cell.innerText()));
}

test.describe('SBH-2784 แก้แผน Refill หลังส่งคำสั่ง', () => {
  test(
    'แพทย์แก้แผน Refill หลังส่งคำสั่ง → ตะกร้า หน้ารับออเดอร์ ใบยา ตรงแผนใหม่ → สร้างใบยาแล้วแก้แผนไม่ได้ (Doctor + Super_User)',
    { tag: ISSUES.map((id) => `@${id}`), annotation: ISSUES.map((id) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` })) },
    async ({ page, browser }) => {
      test.setTimeout(40 * 60_000);
      const ph = makeRunner(page);
      const { note } = ph;
      const authorization = trackAuthorization(page);
      const print: PrintCapture = await capturePrintJobs(page);
      await page.addInitScript(recordNotices);
      await page.goto('/cortex/apps');
      await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });

      let [hn, vn, en] = (process.env.SBH2784_VISIT ?? '').split(',');
      if (!hn) {
        await checkStep(page, 'เตรียมข้อมูล ผู้ป่วยใหม่ + Visit OPD + เช็คอิน', async () => {
          const v = await openWalkIn(page, authorization(), print, 'SBH2784');
          [hn, vn, en] = [v.hn, v.vn, v.en];
          note('ผู้ป่วย', `${v.patient.firstName} ${v.patient.familyName} · HN ${hn} · ${vn} · ${en}`);
          console.log(`    ทำต่อรายเดิม: SBH2784_VISIT=${hn},${vn},${en}`);
          note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, v));
        });
      }
      const visit = { hn, vn, en };

      // ── หน้าต่างแพทย์ ──
      const doc = await openDoctorWindow(browser, { goto: { waitUntil: 'domcontentloaded', timeout: 120_000 } });
      await useExistingOrderLayout(doc);
      const dr = makeRunner(doc);
      const dialog = doc.getByRole('dialog').filter({ hasText: 'จัดการการเติมยา' }).last();
      const refillButton = main(doc).getByRole('button', { name: /^refill \(\d+\)$/ });
      const confirm = dialog.getByRole('button', { name: 'ยืนยัน', exact: true });
      const planRow = dialog.locator('tbody tr').filter({ hasText: NAME }).first();
      const nowBox = planRow.locator('input[disabled]').first();
      /** 3 ช่องสุดท้ายของแถว = จำนวนของรอบ 1–3 (ก่อนหน้าเป็นจ่ายครั้งนี้ / จำนวนยาที่จ่ายทั้งหมด) */
      const roundBox = async (n: 1 | 2 | 3) => {
        const all = planRow.locator('input');
        return all.nth((await all.count()) - 4 + n);
      };
      const dateBoxes = dialog.locator('.ant-picker input');
      const cartRow = () => cartRowsOf(doc, CODE).filter({ visible: true }).first();
      const readPlan = async () => {
        const all = await planRow.locator('input').evaluateAll((els) => els.map((el) => ({ v: (el as HTMLInputElement).value, off: (el as HTMLInputElement).disabled })));
        const last = all.slice(-3).map((x) => Number(x.v));
        return { now: Number(all[0]?.v), rounds: last, raw: all.map((x) => `${x.v}${x.off ? '(ล็อก)' : ''}`).join(' · ') };
      };
      const openRefill = async (shot?: string) => {
        await expect(refillButton).toBeVisible({ timeout: 60_000 });
        if (shot) {
          await markEvidence(clicked(refillButton));
          await snapEvidence(doc, shot);
          await clearEvidenceMarks(doc);
        }
        await refillButton.click();
        await expect(dialog, 'กดปุ่ม refill แล้วต้องเปิดหน้าต่างจัดการการเติมยา').toBeVisible({ timeout: 20_000 });
        await expect(planRow).toBeVisible({ timeout: 20_000 });
        // แผนเดิมเติมตามหลังหน้าต่างเปิด — ครบเมื่อมี 5 ช่อง: จ่ายครั้งนี้ · จำนวนยาที่จ่ายทั้งหมด · รอบ 1–3 (รอบซ้อม 23 ธ.ค. กรอกก่อนครบแล้วไปโดนช่องที่ล็อก)
        await expect(planRow.locator('input'), 'แผนเดิมต้องโหลดครบ 3 รอบ').toHaveCount(5, { timeout: 30_000 });
        await doc.waitForTimeout(2_000);
      };
      const editRound = async (tc: string, n: 1 | 2 | 3, from: string, to: string, now: string) => {
        await openRefill(`${tc} ก่อนกด — ปุ่ม refill`);
        const box = await roundBox(n);
        await expect(box, `รอบ ${n} ก่อนแก้`).toHaveValue(from);
        await box.fill(to);
        await box.press('Tab');
        await expect(nowBox, 'จ่ายครั้งนี้ในหน้าต่าง').toHaveValue(now);
        await markEvidence(filled(box), clicked(confirm));
        await snapEvidence(doc, `${tc} ก่อนกด — รอบ ${n} ${from} เป็น ${to} แล้วยืนยัน`);
        await clearEvidenceMarks(doc);
        const before = (await notices(doc)).length;
        const saved = doc.waitForResponse(isRefillSave, { timeout: 60_000 });
        await confirm.click();
        const body = (await (await saved).text()).slice(0, 400);
        note(`${tc} CreateMedicationRefills`, body);
        note(`${tc} แจ้งเตือน`, (await waitNotice(doc, before, /refill|เติมยา|ผิดพลาด/i, 15_000)) || '(ไม่เห็น)');
        expect(body, 'บันทึกแผนต้องสำเร็จ').not.toContain('"errors"');
        await expect(dialog).toBeHidden({ timeout: 20_000 });
      };
      let unit = NaN;
      const readCart = async () => {
        const row = cartRow();
        await expect(row).toBeVisible({ timeout: 60_000 });
        const icon = row.locator('[aria-label="Remed"]').first();
        await expect(icon).toBeVisible({ timeout: 30_000 });
        const qtyCell = row.locator('td').filter({ has: doc.locator('[aria-label="Remed"]') }).first();
        const total = await col(row, /^รวม$/);
        const qty = await qtyOf(qtyCell);
        await icon.hover();
        const tip = doc.locator('.ant-tooltip:visible').filter({ hasText: /\d+\s*\/\s*\d+/ }).first();
        const tipText = (await tip.waitFor({ timeout: 8_000 }).then(() => true, () => false)) ? squash(await tip.innerText()) : '(ไม่ขึ้น)';
        return { row, qtyCell, totalCell: total.cell, qty, total: num(total.text), tip, tipText };
      };
      /** ตะกร้าต้องแสดงจ่ายครั้งนี้ = want ราคา = want × ราคาต่อหน่วย (รออัปเดตได้ 15 วินาที) */
      const checkCart = async (title: string, want: number, tooltip: boolean) => {
        await expect.poll(async () => qtyOf(cartRow().locator('td').filter({ has: doc.locator('[aria-label="Remed"]') }).first()), { timeout: 15_000 }).toBe(want).catch(() => undefined);
        const c = await readCart();
        dump(`cart-${title.slice(0, 6)}`, `${(await headersOf(c.row)).join(' | ')}\n${squash(await c.row.innerText())}\ntooltip ${c.tipText}`);
        note(`${title} ตะกร้า`, `จำนวน ${c.qty} · ราคา ${baht(c.total)} · tooltip ${c.tipText}`);
        const rows: CompareRow[] = [
          { label: 'จ่ายครั้งนี้', values: [String(want), String(c.qty)], same: c.qty === want },
          { label: `ราคารวม (${baht(unit)} ต่อหน่วย)`, values: [baht(want * unit), baht(c.total)], same: near(c.total, want * unit) },
        ];
        if (tooltip) rows.push({ label: 'tooltip', values: [`${want} / ${TOTAL}`, c.tipText], same: new RegExp(`^${want}\\s*/\\s*${TOTAL}(\\D|$)`).test(c.tipText) });
        await showCompareTable(doc, `${title} แถวยาในตะกร้า`, ['ที่ควรเป็น', 'หน้าจอ'], rows, { side: 'left' });
        // เลื่อนตารางให้ช่อง รวม พ้นคอลัมน์ที่ตรึงไว้ด้านขวา (รอบแรกกรอบไปตกบนคอลัมน์ ขยาย)
        await c.totalCell.evaluate((td) => {
          const row = td.parentElement!;
          const pinned = [...row.children].filter((x) => getComputedStyle(x).position === 'sticky' && getComputedStyle(x).right !== 'auto').map((x) => x.getBoundingClientRect().left);
          let box = td.parentElement as HTMLElement | null;
          while (box && box.scrollWidth <= box.clientWidth + 1) box = box.parentElement;
          const edge = Math.min(...pinned, box ? box.getBoundingClientRect().right : Infinity);
          if (box) box.scrollLeft += Math.max(0, td.getBoundingClientRect().right - edge + 4);
        });
        await doc.waitForTimeout(500);
        await c.row.locator('[aria-label="Remed"]').first().hover();
        await markEvidence(c.qtyCell, c.totalCell);
        await holdForClip(doc, 2_500);
        expect(rows.filter((r) => !r.same).map((r) => `${r.label} ต้องเป็น ${r.values[0]} จริง ${r.values[1]}`), 'ตะกร้าต้องตรงแผนใหม่').toEqual([]);
      };

      await checkStep(doc, 'เตรียมข้อมูล แพทย์สั่งยา A ยอด 28 Refill 3 รอบ รอบละ 7 แล้วส่งคำสั่ง', async () => {
        await openEmrCpoe(doc, visit);
        await addDrugsToCart(doc, [{ code: CODE, qty: String(TOTAL) }]);
        dump('plan-dialog', await planRefillRounds(doc, '7', { [NAME]: ['7', '7', '7'] }));
        await doc.waitForTimeout(3_000);
        const c = await readCart();
        unit = c.total / c.qty;
        note('ตะกร้าก่อนแก้แผน', `จำนวน ${c.qty} · ราคา ${baht(c.total)} (${baht(unit)} ต่อหน่วย) · tooltip ${c.tipText}`);
        expect(c.qty, 'จ่ายครั้งนี้ก่อนแก้แผน').toBe(7);
        const s = await signAllOrders(doc, 'ทดสอบ SBH-2784');
        if (s.dialogs.length) note('หน้าต่างตอนส่งคำสั่ง', s.dialogs.join(' ‖ '));
      });

      // ── TC-001 ──
      await openEmrCpoe(doc, visit);
      await startClip(doc, 'TC-001');
      const t1 = await dr.soft(`${TC['001']} แก้รอบ 3 จาก 7 เป็น 5 ตะกร้าแสดง 9`, async () => {
        await editRound('TC-001', 3, '7', '5', '9');
        await checkCart('TC-001', 9, true);
      });
      await hideCompareTable(doc);

      // ── TC-002 ──
      await clearEvidenceMarks(doc);
      await startClip(doc, 'TC-002');
      const t2 = await dr.soft(`${TC['002']} แก้รอบ 1 จาก 7 เป็น 10 ตะกร้าแสดง 6`, async () => {
        await editRound('TC-002', 1, '7', '10', '6');
        await checkCart('TC-002', 6, true);
      });
      await hideCompareTable(doc);

      // ── TC-003 ──
      await clearEvidenceMarks(doc);
      await startClip(doc, 'TC-003');
      await dr.soft(`${TC['003']} โหลดหน้าใหม่ ตะกร้ายังแสดง 6`, async () => {
        await openEmrCpoe(doc, visit);
        await checkCart('TC-003', 6, false);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);
      await startClip(doc, 'gap-1');
      note('ผล TC-001 และ TC-002', `${t1} ${t2}`);

      // ── TC-004 หน้ารับออเดอร์ (เภสัช) ──
      const phRow = () => main(page).locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: `[${CODE}]` }).first();
      let rounds: number[] = [];
      await page.bringToFront();
      const opened = await openCreatePage(page, hn);
      expect(opened.found, `HN ${hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
      await startClip(page, 'TC-004');
      await ph.soft(`${TC['004']} หน้ารับออเดอร์แสดง 6 และราคาของ 6`, async () => {
        const row = phRow();
        await expect(row).toBeVisible({ timeout: 30_000 });
        await expect.poll(async () => (await col(row, /^ราคารวม$/)).text, { timeout: 30_000 }).toMatch(/\d/);
        await page.waitForTimeout(3_000);
        const heads = await headersOf(row);
        const qtyCell = row.locator('td').filter({ visible: true }).nth(heads.findIndex((h) => /^จำนวน/.test(h)));
        const total = await col(row, /^ราคารวม$/);
        const qty = await qtyOf(qtyCell);
        // กางรอบเติมยาทั้ง 3 รอบแล้วอ่านจำนวน
        const items = main(page).locator('.ant-collapse-item').filter({ hasText: /เติมยาครั้งที่ \d+\/\d+/ }).filter({ visible: true });
        const n = await items.count();
        const detail: string[] = [];
        rounds = [];
        for (let i = 0; i < n; i++) {
          const item = items.nth(i);
          const header = item.locator('.ant-collapse-header').first();
          if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click({ position: { x: 15, y: 15 } }).catch(() => undefined);
          await page.waitForTimeout(1_200);
          detail.push(squash(await item.innerText()));
          const r = item.locator('tr.ant-table-row').filter({ hasText: `[${CODE}]` }).first();
          if (await r.count()) {
            const h = await headersOf(r);
            rounds.push(await qtyOf(r.locator('td').filter({ visible: true }).nth(h.findIndex((x) => /^จำนวน/.test(x)))));
          }
        }
        dump('pharmacy-create', `${heads.join(' | ')}\n${squash(await row.innerText())}\nจำนวน ${qty}\n\n${detail.join('\n\n')}\n\n${squash(await main(page).innerText())}`);
        note('TC-004 หน้ารับออเดอร์', `จำนวน ${qty} · ราคารวม ${total.text} · รอบ ${rounds.join(' / ')}`);
        const rows: CompareRow[] = [
          { label: 'จำนวน', values: ['6', String(qty)], same: qty === 6 },
          { label: `ราคารวม (${baht(unit)} ต่อหน่วย)`, values: [baht(6 * unit), baht(num(total.text))], same: near(num(total.text), 6 * unit) },
          { label: 'รอบเติมยา 1 · 2 · 3', values: ['10 · 7 · 5', rounds.join(' · ')], same: rounds.join() === '10,7,5' },
        ];
        await row.scrollIntoViewIfNeeded();
        await showCompareTable(page, 'TC-004 หน้ารับออเดอร์ (ห้องยา)', ['ที่ควรเป็น', 'หน้าจอ'], rows, { side: 'bottom' });
        await markEvidence(qtyCell, total.cell);
        await holdForClip(page, 2_500);
        expect(rows.filter((r) => !r.same).map((r) => `${r.label} ต้องเป็น ${r.values[0]} จริง ${r.values[1]}`), 'หน้ารับออเดอร์ต้องตรงแผนใหม่').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ── TC-005 ขั้น 2: แพทย์เปิดหน้าต่าง Refill ค้างไว้ ──
      await openRefill();
      const stale = await readPlan();
      note('หน้าต่าง Refill ที่เปิดค้าง', stale.raw);
      await page.bringToFront();
      await startClip(page, 'TC-005');
      let rx = '';
      let rxQty = NaN;
      await ph.soft(`${TC['005']} สร้างใบยาแล้วใบยาออก 6`, async () => {
        const auto = main(page).getByRole('checkbox', { name: 'Print ฉลากยาอัตโนมัติ' });
        if (await auto.isChecked().catch(() => false)) await auto.uncheck();
        const req = page.waitForRequest((r) => r.method() === 'POST' && new URL(r.url()).pathname === '/cortex-api/opd/prescriptions', { timeout: 120_000 });
        const made = await createRx(page);
        dump('create-rx', `${(await req).postData() ?? ''}\n\n${made.status} ${made.body}`);
        expect(made.id, `สร้างใบยาไม่สำเร็จ: ${made.status} ${made.body}`).toBeTruthy();
        rx = made.id!;
        note('ใบยา', rx);
        await clearEvidenceMarks(page);
        await openRx(page, hn, rx, 'ใบยารอจัด');
        const row = phRow();
        const heads = await headersOf(row);
        const qtyCell = row.locator('td').filter({ visible: true }).nth(heads.findIndex((h) => /^จำนวน/.test(h)));
        const total = await col(row, /^ราคารวม$/);
        rxQty = await qtyOf(qtyCell);
        const icon = row.locator('[aria-label="Remed"], [aria-label*="efill"]').first();
        let tipText = '(ไม่มีไอคอน)';
        if (await icon.count()) {
          await icon.hover();
          const tip = page.locator('.ant-tooltip:visible').filter({ hasText: /\d+\s*\/\s*\d+/ }).first();
          tipText = (await tip.waitFor({ timeout: 8_000 }).then(() => true, () => false)) ? squash(await tip.innerText()) : '(ไม่ขึ้น)';
        }
        dump('rx-page', `${heads.join(' | ')}\n${squash(await row.innerText())}\ntooltip ${tipText}\n\n${squash(await main(page).innerText())}`);
        const api = await page.request.get(`/generated-emr-api/medication-refill-with-detail?filter[hn][equals]=${hn}`, { headers: { authorization: authorization() } });
        dump('refill-api', await api.text());
        const sum = rxQty + rounds.reduce((a, b) => a + b, 0);
        note('TC-005 หน้าใบยา', `จำนวน ${rxQty} · ราคารวม ${total.text} · tooltip ${tipText} · รวมรอบ ${sum}`);
        const rows: CompareRow[] = [
          { label: 'จำนวนในใบยา', values: ['6', String(rxQty)], same: rxQty === 6 },
          { label: `ราคารวม (${baht(unit)} ต่อหน่วย)`, values: [baht(6 * unit), baht(num(total.text))], same: near(num(total.text), 6 * unit) },
          { label: `ใบยา + รอบเติมยา ${rounds.join(' + ')}`, values: [String(TOTAL), String(sum)], same: sum === TOTAL },
        ];
        await page.mouse.move(700, 660);
        await page.waitForTimeout(800);
        await showCompareTable(page, `TC-005 ใบยา ${rx}`, ['ที่ควรเป็น', 'หน้าจอ'], rows, { side: 'bottom' });
        await markEvidence(qtyCell, total.cell);
        await holdForClip(page, 2_500);
        expect(rows.filter((r) => !r.same).map((r) => `${r.label} ต้องเป็น ${r.values[0]} จริง ${r.values[1]}`), 'ใบยาต้องตรงแผนใหม่').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await startClip(page, 'gap-2');
      expect(rx, 'ไม่มีใบยา — ทำ TC-006 และ TC-007 ต่อไม่ได้').toBeTruthy();

      // ── TC-006 ยืนยันจากหน้าต่างที่เปิดค้าง ──
      await doc.bringToFront();
      await startClip(doc, 'TC-006');
      await dr.soft(`${TC['006']} ยืนยันจากหน้าต่างที่เปิดค้างไว้ แผนไม่เปลี่ยน`, async () => {
        let result = '';
        if (!(await dialog.isVisible())) result = 'หน้าต่างถูกปิดเองหลังสร้างใบยา';
        else {
          const box = await roundBox(1);
          if (await box.isDisabled()) {
            result = 'ช่องจำนวนถูกล็อกเองหลังสร้างใบยา';
            await markEvidence(box, confirm);
            await snapEvidence(doc, 'TC-006 หน้าต่างที่เปิดค้างถูกล็อกเอง');
          } else {
            await box.fill('5');
            await box.press('Tab');
            await markEvidence(filled(box), clicked(confirm));
            await snapEvidence(doc, 'TC-006 ก่อนกด — รอบ 1 จาก 10 เป็น 5 แล้วยืนยัน');
            await clearEvidenceMarks(doc);
            if (await confirm.isDisabled()) result = 'แก้ช่องได้แต่ปุ่มยืนยันกดไม่ได้';
            else {
              const before = (await notices(doc)).length;
              const saved = doc.waitForResponse(isRefillSave, { timeout: 20_000 }).catch(() => undefined);
              await confirm.click();
              const res = await saved;
              const toast = doc.locator('.ant-message-notice, .ant-notification-notice').first();
              if (await toast.waitFor({ timeout: 6_000 }).then(() => true, () => false)) {
                await toast.hover().catch(() => undefined);
                await markEvidence(toast).catch(() => undefined);
                await snapEvidence(doc, 'TC-006 หลังกด — แจ้งเตือน');
                await clearEvidenceMarks(doc);
              }
              const text = await waitNotice(doc, before, /.+/, 3_000);
              result = `แจ้งเตือน "${text || '-'}" · ${res ? squash(await res.text()).slice(0, 260) : 'ไม่ส่งคำขอ'}`;
            }
          }
        }
        note('TC-006 ผลหลังยืนยัน', result);
        await openEmrCpoe(doc, visit);
        await openRefill();
        await expect(dialog.getByText('กำลังตรวจสอบยาคงเหลือ')).toHaveCount(0, { timeout: 30_000 });
        const plan = await readPlan();
        await page.reload();
        const rxRow = phRow();
        await expect(rxRow).toBeVisible({ timeout: 90_000 });
        const rxHeads = await headersOf(rxRow);
        const rxAfter = await qtyOf(rxRow.locator('td').filter({ visible: true }).nth(rxHeads.findIndex((h) => /^จำนวน/.test(h))));
        note('TC-006 หลังโหลดใหม่', `แผน ${plan.raw} · ใบยาก่อน ${rxQty} หลัง ${rxAfter}`);
        const rows: CompareRow[] = [
          { label: 'จ่ายครั้งนี้ในแผน', values: ['6', String(plan.now)], same: plan.now === 6 },
          { label: 'รอบเติมยา 1 · 2 · 3', values: ['10 · 7 · 5', plan.rounds.join(' · ')], same: plan.rounds.join() === '10,7,5' },
          { label: `จำนวนในใบยา ${rx} (ก่อนกดยืนยันเป็น ${rxQty})`, values: [`${rxQty} (ไม่เปลี่ยน)`, String(rxAfter)], same: rxAfter === rxQty },
        ];
        await showCompareTable(doc, 'TC-006 แผนและใบยาหลังโหลดหน้าใหม่', ['ที่ควรเป็น', 'หน้าจอ'], rows, { side: 'bottom' });
        await markEvidence(nowBox, await roundBox(1), await roundBox(2), await roundBox(3));
        await holdForClip(doc, 2_500);
        expect(rows.filter((r) => !r.same).map((r) => `${r.label} ต้องเป็น ${r.values[0]} จริง ${r.values[1]}`), 'แผนต้องไม่เปลี่ยน').toEqual([]);
      });
      await hideCompareTable(doc);
      await clearEvidenceMarks(doc);

      // ── TC-007 หน้าต่าง Refill ต้องล็อก ──
      await startClip(doc, 'gap-3');
      await openEmrCpoe(doc, visit);
      await startClip(doc, 'TC-007');
      await dr.soft(`${TC['007']} หน้าต่าง Refill ถูกล็อกหลังสร้างใบยา`, async () => {
        await expect(refillButton).toBeVisible({ timeout: 60_000 });
        if (await refillButton.isDisabled()) {
          note('TC-007', 'ปุ่ม refill กดไม่ได้');
          await markEvidence(refillButton);
          await holdForClip(doc, 2_500);
          return;
        }
        await openRefill('TC-007 ก่อนกด — ปุ่ม refill');
        dump('dialog-locked', await dialog.evaluate((el) => el.outerHTML));
        const boxes = [await roundBox(1), await roundBox(2), await roundBox(3)];
        const editable = async (l: Locator) => (await l.count()) > 0 && (await l.isEditable().catch(() => false)) && (await l.isEnabled());
        const add = dialog.getByRole('button', { name: /เพิ่มครั้ง/ }).first();
        const del = dialog.locator('button').filter({ has: doc.locator('[aria-label="delete"]') });
        const openQty = (await Promise.all(boxes.map(editable))).filter(Boolean).length;
        const dates = await dateBoxes.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).disabled));
        const openDate = dates.filter((d) => !d).length;
        const addOpen = (await add.count()) > 0 && (await add.isEnabled());
        let delOpen = 0;
        for (const b of await del.all()) if (await b.isEnabled()) delOpen++;
        const okOpen = (await confirm.count()) > 0 && (await confirm.isEnabled());
        const lock = (open: boolean | number) => (open ? `แก้ได้${typeof open === 'number' ? ` ${open} ช่อง` : ''}` : 'ล็อก');
        const rows: CompareRow[] = [
          { label: 'ช่องจำนวนรอบ 1–3', values: ['ล็อก', lock(openQty)], same: !openQty },
          { label: 'ช่องวันที่', values: ['ล็อก', lock(openDate)], same: !openDate },
          { label: 'ปุ่มเพิ่มครั้ง', values: ['กดไม่ได้', addOpen ? 'กดได้' : 'กดไม่ได้'], same: !addOpen },
          { label: 'ปุ่มลบรอบ', values: ['กดไม่ได้', delOpen ? `กดได้ ${delOpen} ปุ่ม` : 'กดไม่ได้'], same: !delOpen },
          { label: 'ปุ่มยืนยัน', values: ['กดไม่ได้', okOpen ? 'กดได้' : 'กดไม่ได้'], same: !okOpen },
        ];
        note('TC-007 สถานะหน้าต่าง', rows.map((r) => `${r.label} ${r.values[1]}`).join(' · '));
        await showCompareTable(doc, 'TC-007 หน้าต่าง Refill หลังสร้างใบยา', ['ที่ควรเป็น', 'หน้าจอ'], rows, { side: 'bottom' });
        await markEvidence(...boxes, dateBoxes.nth(1), dateBoxes.nth(2), dateBoxes.nth(3), ...((await confirm.count()) ? [confirm] : []));
        await holdForClip(doc, 2_500);
        expect(rows.filter((r) => !r.same).map((r) => `${r.label} ต้อง${r.values[0]} จริง ${r.values[1]}`), 'หน้าต่างต้องถูกล็อก').toEqual([]);
      });
      await hideCompareTable(doc);
      await startClip(doc, 'gap-4');

      note('สรุป', `HN ${hn} · ${vn} · ${en} · ใบยา ${rx}`);
      await finishVideo(doc);
      await doc.context().close();
      const all = [dr, ph].map((r) => {
        try {
          r.finish();
          return '';
        } catch (e) {
          return String((e as Error).message);
        }
      }).filter(Boolean);
      expect(all, all.join('\n')).toEqual([]);
    },
  );
});
