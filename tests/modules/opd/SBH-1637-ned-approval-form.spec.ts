import fs from 'node:fs';
import type { Locator, Page, Response } from '@playwright/test';
import { thaiKey } from '../../../helpers/functions/er-discharge-summary';
import { actualMark, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { openEmrCpoe, selectDrugExact, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs, loadPdfItems, type PdfItem } from '../../../helpers/functions/print-capture';
import { createNedDocument, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';

// การ์ด SBH-1637 [CPOE] แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ (EXE SBH-5403 · TC SBH-5406–5420) — รันบน SBH Dev (ผู้ใช้สั่ง 23 ธ.ค. 2026)
// เอกสารมาจากปุ่ม "กรอกข้อมูลเอกสาร" ในฟอร์มสั่งยา (คนละใบกับ "พิมพ์ใบยานอกบัญชี" ของ SBH-4626)
// - ปุ่มขึ้นเมื่อ medicationBenefitPlanCondition ของสิทธิผู้ป่วยมี reportIds — SBH Dev มีตัวเดียว: med0000003 PRASIKON × สิทธิข้าราชการ (CS)
// - PRASIKON เป็นยา ED → ฟอร์มสั่งยาไม่มีช่อง เหตุผล / ระบุการวินิจฉัยโรค → TC-003 / 012 / 014 ใช้ MED0000524 (NED) แล้วเติม reportIds [30] ในคำตอบ API
//   เฉพาะเบราว์เซอร์ทดสอบ (ผู้ใช้เลือก 23 ธ.ค.) ไม่แก้ Master
// - PRASIKON ติด PA → ปุ่ม เพิ่มลงตะกร้า กดไม่ได้ แต่เอกสารบันทึกแล้ว (ไม่ต้องลงตะกร้า)
// - ผู้ป่วยใน: ไม่มีปุ่มนี้ในหน้าสั่งยา / วางแผนจำหน่าย → TC-005 ใช้เมนู "สร้างเอกสาร"
// ผู้ป่วยนอก: SBH1637_O=<HN>,<VN>,<EN> (สิทธิ H20 · บันทึก OPD Note + Dx M545 แล้ว) · ผู้ป่วยใน: SBH1637_I=<HN>,<AN> · เฉพาะ TC: SBH1637_ONLY=003,012
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-1637-ned-approval-form.spec.ts --headed --project=chrome --no-deps --output=<นอก OneDrive>

const DOC = 'แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ';
const PRASIKON = { code: 'med0000003', name: 'PRASIKON', price: 7.75 };
const ATOR = { code: 'MED0000524', name: 'ATORVASTATIN', price: 17.5 };
const PRIMARY_DX = 'Low back pain';
const ISSUE = (tc: string) => `SBH-${5405 + Number(tc)}`;
const ALL = Array.from({ length: 15 }, (_, i) => String(i + 1).padStart(3, '0'));
const ONLY = (process.env.SBH1637_ONLY ?? ALL.join(',')).split(',').map((x) => x.trim());
const DUMP = '.cache/1637';
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const tags = (tcs: string[]) => ({ tag: ['@SBH-1637', ...tcs.map((t) => `@${ISSUE(t)}`)], annotation: ['SBH-1637', ...tcs.map(ISSUE)].map(linear) });
const main = (page: Page) => page.getByRole('main');
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const key = (s: string) => thaiKey(s).split(' ').join('');
const beToday = () => {
  const [y, m, d] = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }).split('-');
  return { d, m, y: String(Number(y) + 543), text: `${d}/${m}/${Number(y) + 543}` };
};

interface Doc { pdf: Buffer; items: PdfItem[]; text: string }

/** กล่องจุดพิกัด PDF (pt จากมุมซ้ายบน) */
interface Box { x: number; y: number; width: number; height: number }
const itemBox = (i: PdfItem): Box => ({ x: i.x, y: i.top, width: i.width, height: i.height });
/** ช่วงข้อความย่อยใน item (นับเฉพาะตัวที่กินความกว้าง — สระบน / ล่าง / วรรณยุกต์ไม่นับ) */
const part = (i: PdfItem, re: RegExp): Box | undefined => {
  const m = re.exec(i.text);
  if (!m) return undefined;
  const w = (s: string) => s.replace(/[ัิ-ฺ็-๎]/g, '').length;
  const unit = i.width / w(i.text);
  return { x: i.x + w(i.text.slice(0, m.index)) * unit, y: i.top, width: w(m[0]) * unit, height: i.height };
};
const union = (...b: Box[]): Box => {
  const x = Math.min(...b.map((v) => v.x));
  const y = Math.min(...b.map((v) => v.y));
  return { x, y, width: Math.max(...b.map((v) => v.x + v.width)) - x, height: Math.max(...b.map((v) => v.y + v.height)) - y };
};

/** เปิดรายการ "เอกสาร" (เมนูซ้าย) → View แถวบนสุด (ใหม่สุด) → รอ PDF ในหน้าต่าง */
async function viewNewest(page: Page): Promise<Doc> {
  await closeViewer(page);
  const menu = page.getByRole('menuitem').filter({ hasText: /^เอกสาร$/ }).first();
  await menu.dispatchEvent('click');
  await page.mouse.move(700, 1_000);
  const view = main(page).getByRole('button', { name: 'ดูข้อมูล' }).filter({ visible: true }).first();
  // ตัวกรอง "แพทย์" ตั้งเป็นผู้ล็อกอินให้เอง — เอกสารของผู้ป่วยในไม่ขึ้นจนกว่าจะล้างตัวกรอง (SBH Dev 23 ธ.ค. 2026)
  if (!(await view.waitFor({ timeout: 12_000 }).then(() => true, () => false))) {
    const clear = main(page).locator('.ant-select-selection-item').filter({ hasText: /ว\.\d+/ }).locator('.ant-select-selection-item-remove').filter({ visible: true }).first();
    if (await clear.count()) {
      await markEvidence(clicked(clear, 'ล้างตัวกรองแพทย์'));
      await snapEvidence(page, 'รายการว่าง — ล้างตัวกรองแพทย์');
      await clearEvidenceMarks(page);
      await clear.click();
      console.log('    แท็บเอกสารว่าง → ล้างตัวกรองแพทย์');
    }
  }
  await expect(view, `แท็บเอกสารต้องมี ${DOC}`).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
  await markEvidence(clicked(view, 'View'));
  await snapEvidence(page, 'ก่อนกด — View');
  await clearEvidenceMarks(page);
  const file = page.waitForResponse((r: Response) => /\/cortex-api\/documents\/\d+\/file/.test(r.url()) && r.ok(), { timeout: 60_000 });
  await view.click();
  const pdf = await (await file).body();
  const canvas = page.locator('.ant-modal:visible canvas').first();
  await expect(canvas, 'หน้าต่าง View ต้องแสดงเอกสาร').toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_500);
  const items = await loadPdfItems(pdf);
  // ข้อความโปร่งใสทับแต่ละบรรทัดของเอกสาร → ป้ายกรอบแดงหลบตัวหนังสือบน canvas
  await canvas.evaluate((c, items) => {
    document.querySelectorAll('[data-view-box]').forEach((e) => e.remove());
    const r = c.getBoundingClientRect();
    const s = r.width / 595.28;
    for (const i of items) {
      const el = document.createElement('span');
      el.setAttribute('data-view-box', 'text');
      el.textContent = i.text;
      Object.assign(el.style, { position: 'fixed', zIndex: '2147482000', pointerEvents: 'none', color: 'transparent', whiteSpace: 'nowrap', overflow: 'hidden', fontSize: `${i.height * s * 0.8}px`, left: `${r.x + i.x * s}px`, top: `${r.y + i.top * s}px`, width: `${i.width * s}px`, height: `${i.height * s}px` });
      document.body.appendChild(el);
    }
  }, items);
  return { pdf, items, text: items.map((i) => i.text).join(' ') };
}

async function closeViewer(page: Page) {
  await page.evaluate(() => document.querySelectorAll('[data-view-box]').forEach((e) => e.remove())).catch(() => undefined);
  const close = page.locator('.ant-modal:visible .ant-modal-close').first();
  if (await close.count()) {
    await close.click();
    await expect(page.locator('.ant-modal:visible canvas')).toHaveCount(0, { timeout: 15_000 });
  }
}

/** กล่องโปร่งใสบนเอกสารในหน้าต่าง View (ไว้ตีกรอบ) */
async function boxOn(page: Page, box: Box, name: string, pad = 0): Promise<Locator> {
  await page.locator('.ant-modal:visible canvas').first().evaluate((c, { box, name, pad }) => {
    const r = c.getBoundingClientRect();
    const s = r.width / 595.28;
    const el = document.createElement('div');
    el.setAttribute('data-view-box', name);
    Object.assign(el.style, { position: 'fixed', zIndex: '2147482001', pointerEvents: 'none', left: `${r.x + (box.x - pad) * s}px`, top: `${r.y + (box.y - pad) * s}px`, width: `${(box.width + pad * 2) * s}px`, height: `${(box.height + pad * 2) * s}px` });
    document.body.appendChild(el);
  }, { box, name, pad });
  return page.locator(`[data-view-box="${name}"]`);
}

/** เติม reportIds [30] ให้ยา NED สิทธิ CS ในคำตอบ graphql (เฉพาะเบราว์เซอร์นี้) */
async function simulateFormOnNed(page: Page, note: (t: string, d: string) => void) {
  let done = 0;
  await page.route('**/cortex-api/graphql', async (route) => {
    if (!/medicationBenefitPlanCondition/.test(route.request().postData() ?? '')) return route.fallback();
    const res = await route.fetch();
    const json = await res.json().catch(() => null);
    if (!json) return route.fulfill({ response: res });
    const walk = (o: unknown): void => {
      if (!o || typeof o !== 'object') return;
      const p = o as { code?: string; medicationBenefitPlanCondition?: { benefitPlanId: string; reportIds: number[]; requireDocument: boolean }[] };
      if (p.code === ATOR.code && Array.isArray(p.medicationBenefitPlanCondition)) {
        for (const c of p.medicationBenefitPlanCondition) if (c.benefitPlanId === 'CS') { c.reportIds = [30]; c.requireDocument = true; done++; }
      }
      Object.values(o).forEach(walk);
    };
    walk(json);
    await route.fulfill({ response: res, json });
  });
  return () => note('จำลองการผูกแบบฟอร์ม', `เติม reportIds [30] ให้ ${ATOR.code} สิทธิ CS ในคำตอบ API ${done} ครั้ง (เฉพาะเบราว์เซอร์ทดสอบ)`);
}

const formItem = (page: Page, label: RegExp) => main(page).locator('.ant-form-item').filter({ has: page.locator('label', { hasText: label }) }).filter({ visible: true }).first();

interface Order { drug: typeof PRASIKON; qty: string; reason?: string; dx?: string }

/** CPOE → เลือกยา → จำนวน / เหตุผล / วินิจฉัย → กรอกข้อมูลเอกสาร → บันทึก */
async function createDoc(page: Page, o: Order, note: (t: string, d: string) => void): Promise<{ reasonText: string; dxText: string }> {
  await selectDrugExact(page, o.drug.code);
  const qty = main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
  await qty.fill(o.qty);
  await qty.press('Tab');
  await page.waitForTimeout(1_500);
  const marks = [filled(qty, `จำนวน ${o.qty}`)];
  let reasonText = '';
  let dxText = '';
  if (o.reason) {
    const item = formItem(page, /^\s*\*?\s*เหตุผล\s*$/);
    await item.locator('.ant-select').first().click();
    const opt = options(page).filter({ hasText: new RegExp(`^${o.reason} - `) }).first();
    await expect(opt).toBeVisible({ timeout: 20_000 });
    reasonText = (await opt.innerText()).trim();
    await opt.click();
    await expect(item).toContainText(new RegExp(`${o.reason} - `));
    marks.push(filled(item.locator('.ant-select').first(), `เหตุผล ${o.reason}`));
    const dx = formItem(page, /ระบุการวินิจฉัยโรค/);
    const input = dx.locator('input').first();
    if (o.dx) {
      await input.click();
      await input.fill(o.dx);
      const d = options(page).filter({ hasText: new RegExp(`^${o.dx}\\b`) }).first();
      await expect(d, `ค้นวินิจฉัย ${o.dx} ต้องเจอ`).toBeVisible({ timeout: 30_000 });
      dxText = (await d.innerText()).trim();
      await d.click();
      await page.waitForTimeout(1_000);
      marks.push(filled(dx.locator('.ant-select, input').first(), 'ระบุการวินิจฉัยโรค'));
    } else marks.push(filled(dx.locator('.ant-select, input').first(), 'เว้นว่าง'));
  }
  const btn = main(page).getByRole('button', { name: /กรอกข้อมูลเอกสาร/ });
  await expect(btn, `ฟอร์มสั่ง ${o.drug.name} ต้องมีปุ่ม กรอกข้อมูลเอกสาร`).toBeVisible({ timeout: 30_000 });
  await btn.scrollIntoViewIfNeeded();
  await markEvidence(...marks, clicked(btn));
  await snapEvidence(page, `ก่อนกด — กรอกข้อมูลเอกสาร ${o.drug.name}`);
  await clearEvidenceMarks(page);
  await btn.click();
  const panel = page.locator('[class*="opd-medication-document-container"]').first();
  await expect(panel).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(4_000);
  await panel.getByText(/ใช้ในข้อบ่งใช้ตามที่ได้รับการขึ้นทะเบียน/).click();
  await panel.getByText('ผู้ป่วยชำระเงินเอง ไม่นำไปเบิก').click();
  const save = panel.getByRole('button', { name: 'บันทึก' }).first();
  await markEvidence(clicked(save));
  await snapEvidence(page, `ก่อนกด — บันทึกแบบฟอร์ม ${o.drug.name}`);
  await clearEvidenceMarks(page);
  const generated = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/cortex-api/reports/generate'), { timeout: 120_000 });
  await save.click();
  const res = await generated;
  expect(res.status(), 'บันทึกแบบฟอร์มต้องสำเร็จ').toBe(200);
  const sent = (JSON.parse(res.request().postData() ?? '{}') as { externalData?: Record<string, unknown> }).externalData ?? {};
  note(`สร้างเอกสาร ${o.drug.name} × ${o.qty}`, JSON.stringify({ diagnosis: sent.diagnosis, reason: sent.reason, total: sent.total_price, en: sent.en }));
  await expect(btn).toContainText('(1/1)', { timeout: 30_000 });
  await page.waitForTimeout(1_500);
  return { reasonText, dxText };
}

test.describe('SBH-1637 แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ', () => {
  test('ผู้ป่วยนอก — ข้อมูลในเอกสารครบตามผู้ป่วยและรายการยา (Super_User = ดร. วิชัย)', tags(ALL.filter((t) => t !== '005')), async ({ page }) => {
    const run = ONLY.filter((t) => t !== '005');
    test.skip(!run.length, 'ไม่มี TC ของผู้ป่วยนอกใน SBH1637_ONLY');
    test.setTimeout(60 * 60_000);
    const [hn, vn, en] = (process.env.SBH1637_O ?? '').split(',');
    expect(en, 'ต้องระบุ SBH1637_O=<HN>,<VN>,<EN>').toBeTruthy();
    fs.mkdirSync(DUMP, { recursive: true });
    const { note, soft, finish } = makeRunner(page);
    await capturePrintJobs(page);
    await useExistingOrderLayout(page);
    const simulated = await simulateFormOnNed(page, note);
    await openEmrCpoe(page, { hn, vn, en });
    note('ไฟล์แอป', await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /assets\/index-/.test(s))?.split('/').pop() ?? '-'));
    // แถบหัวผู้ป่วย = ค่าอ้างอิงของ ชื่อ / อายุ / HN
    const banner = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    const age = banner.match(/\((\d+) ปี (\d+) เดือน (\d+) วัน\)/);
    const name = banner.match(new RegExp(`HN ${hn} (.+?) วันเกิด`))?.[1]?.trim() ?? '';
    note('แถบหัวผู้ป่วย', `${name} · ${age?.[0]} · HN ${hn} · ${vn}`);
    const today = beToday();

    let current = '';
    let made = { reasonText: '', dxText: '' };
    /** สร้างเอกสารชุดที่ TC ใช้ (ถ้ายังไม่ใช่ใบล่าสุด) แล้วเปิด View */
    const open = async (docKey: string, order: Order): Promise<Doc> => {
      if (current !== docKey) {
        made = await createDoc(page, order, note);
        current = docKey;
      }
      const doc = await viewNewest(page);
      expect(key(doc.text), `เอกสารที่เปิดต้องเป็นของ ${order.drug.name} จำนวน ${order.qty}`).toContain(key(`จำนวนที่ต้องการใช้ ${order.qty}`));
      expect(doc.text).toContain(order.drug.name);
      fs.writeFileSync(`${DUMP}/${hn}-${docKey}.pdf`, doc.pdf);
      return doc;
    };
    const base = () => open('D1', { drug: PRASIKON, qty: '7' });
    const find = (doc: Doc, re: RegExp) => {
      const i = doc.items.find((x) => re.test(x.text));
      if (!i) throw new Error(`ไม่พบ ${re.source} ในเอกสาร`);
      return i;
    };
    const table = (title: string, rows: CompareRow[]) => showCompareTable(page, title, ['ในเอกสาร', 'Expected'], rows, { side: 'left', width: '480px' });
    const judge = (rows: CompareRow[]) => {
      const bad = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[0]} (ต้องเป็น ${r.values[1]})`);
      expect(bad, bad.join(' · ')).toEqual([]);
    };
    /** ใบที่แต่ละ TC ใช้ (ไม่ระบุ = D1) — ต้องสร้างใหม่ → เปิด CPOE ให้พร้อมก่อนเริ่มคลิป (ไม่ให้คลิปมีจอโหลด) */
    const DOC_OF: Record<string, string> = { '003': 'D2', '012': 'D2', '014': 'D3', '015': 'D4' };
    const tc = async (no: string, title: string, body: () => Promise<void>) => {
      if (!run.includes(no)) return;
      await closeViewer(page);
      if (current !== (DOC_OF[no] ?? 'D1')) await openEmrCpoe(page, { hn, vn, en });
      await startClip(page, `TC-${no}`);
      await soft(`TC-${no} (${ISSUE(no)}) ${title}`, body);
      await startClip(page, `gap-${no}`);
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
    };
    /** ค่าเดียวในเอกสารเทียบ Expected + กรอบ */
    const checkValue = async (no: string, box: Box, rows: CompareRow[], label: string) => {
      await table(`TC-${no}`, rows);
      await markEvidence(expected(await boxOn(page, box, `tc${no}`), label));
      await holdForClip(page, 2_500);
      judge(rows);
    };

    await tc('001', 'หัวเอกสารมีโลโก้ รพ.สระบุรี', async () => {
      await base();
      const box: Box = { x: 36, y: 29, width: 40, height: 41 };
      const c = await page.locator('.ant-modal:visible canvas').first().evaluate((el, b) => {
        const cv = el as HTMLCanvasElement;
        const s = cv.width / 595.28;
        const d = cv.getContext('2d')!.getImageData(b.x * s, b.y * s, b.width * s, b.height * s).data;
        let ink = 0;
        let green = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) ink++;
          if (d[i + 1] > d[i] + 40 && d[i + 1] > d[i + 2] + 10) green++;
        }
        return { ink, share: ink ? green / ink : 0 };
      }, box);
      note('TC-001 สีของตรา', `เขียว ${(c.share * 100).toFixed(0)}% ของพื้นที่ตรา`);
      const doc = await loadedText(page);
      const rows: CompareRow[] = [
        { label: 'ภาพตราที่หัวเอกสาร', values: [c.ink > 200 && c.share > 0.4 ? 'มี (ตราสีเขียว)' : 'ไม่มี', 'มี'], same: c.ink > 200 && c.share > 0.4 },
        { label: 'คำว่า "LOGO"', values: [/LOGO/.test(doc) ? 'มี' : 'ไม่มี', 'ไม่มี'], same: !/LOGO/.test(doc) },
      ];
      await checkValue('001', box, rows, 'โลโก้ รพ.สระบุรี');
    });
    await tc('002', 'วันที่สร้างเอกสาร DD/MM/YYYY', async () => {
      const d = await base();
      const i = d.items.filter((x) => x.top < 80 && x.x > 480 && /\//.test(x.text))[0];
      const v = i?.text.trim() ?? '(ว่าง)';
      await checkValue('002', i ? itemBox(i) : { x: 480, y: 30, width: 90, height: 30 }, [{ label: 'วันที่', values: [v, today.text], same: v === today.text }], `วันที่สร้าง ${v}`);
    });
    await tc('004', 'ผู้ป่วยนอก + VN', async () => {
      const d = await base();
      const out = find(d, /ผู้ป่วยนอก/);
      const inn = find(d, /^ผู้ป่วยใน/);
      const vnItem = find(d, /^VN/);
      const ticked = (y: number) => d.items.some((x) => x.text.trim() === '✓' && Math.abs(x.top + x.height / 2 - y) < 7 && x.x < 140);
      const rows: CompareRow[] = [
        { label: 'ช่อง ผู้ป่วยนอก', values: [ticked(out.top + out.height / 2) ? 'เลือก' : 'ไม่เลือก', 'เลือก'], same: ticked(out.top + out.height / 2) },
        { label: 'VN', values: [vnItem.text.replace(/^VN\s*/, '').trim(), vn], same: vnItem.text.includes(vn) },
        { label: 'ช่อง ผู้ป่วยใน', values: [ticked(inn.top + inn.height / 2) ? 'เลือก' : 'ไม่เลือก', 'ไม่เลือก'], same: !ticked(inn.top + inn.height / 2) },
      ];
      await checkValue('004', union({ x: 122, y: out.top, width: 14, height: out.height }, itemBox(out), itemBox(vnItem)), rows, `ผู้ป่วยนอก + VN ${vn}`);
    });
    await tc('006', 'ชื่อ-นามสกุล', async () => {
      const d = await base();
      const i = find(d, /ชื่อ-สกุล/);
      const v = i.text.replace(/^.*ชื่อ-สกุล\s*/, '').trim();
      await checkValue('006', part(i, /(?<=ชื่อ-สกุล\s*)\S.*$/) ?? itemBox(i), [{ label: 'ชื่อ-สกุล', values: [v, name], same: key(v) === key(name) }], 'ชื่อ-สกุล ตรงแถบหัว');
    });
    await tc('007', 'อายุ', async () => {
      const d = await base();
      const i = find(d, /^อายุ/);
      const v = i.text.replace(/^อายุ\s*/, '').replace(/\s*HN.*$/, '').trim();
      const want = `${age?.[1]} ปี`;
      await checkValue('007', part(i, /^อายุ.*?(?=\s*ปี\s*HN)/) ?? itemBox(i), [{ label: 'อายุ', values: [v, want], same: v === want }], `${want} · จริง: ${v}`);
    });
    await tc('008', 'HN', async () => {
      const d = await base();
      const i = find(d, /HN\s/);
      const v = i.text.match(/HN\s*(\S+)/)?.[1] ?? '-';
      await checkValue('008', part(i, /(?<=HN\s*)\d+/) ?? itemBox(i), [{ label: 'HN', values: [v, hn], same: v === hn }], `HN ${hn}`);
    });
    await tc('009', 'ชื่อแพทย์ที่รักษา', async () => {
      const d = await base();
      const i = find(d, /^\(\s*\S+.*(วิชัย)/);
      const v = i.text.replace(/^\(\s*/, '').trim();
      await checkValue('009', itemBox(i), [{ label: 'แพทย์ผู้รักษา', values: [v, 'ดร.วิชัย เอื้อเฟื้อ'], same: key(v) === key('ดร.วิชัย เอื้อเฟื้อ') }], 'ชื่อแพทย์ที่รักษา');
    });
    await tc('010', 'รหัสเจ้าหน้าที่ของแพทย์', async () => {
      const d = await base();
      const i = find(d, /รหัสเจ้าหน้าที่/);
      const v = i.text.replace(/^.*รหัสเจ้าหน้าที่\s*/, '').trim() || '-';
      // ข้อมูลผู้ใช้ของ ดร. วิชัย: medicalCertificateCode ว.798244 · employeeCode 001 (GET practitioners)
      await checkValue('010', itemBox(i), [{ label: 'รหัสเจ้าหน้าที่', values: [v, 'ว.798244 (เลขใบประกอบวิชาชีพ)'], same: v === 'ว.798244' }], `รหัสของแพทย์ ${v}`);
    });
    await tc('011', 'วันที่ในส่วนลงนาม', async () => {
      const d = await base();
      const code = find(d, /รหัสเจ้าหน้าที่/);
      const line = d.items.filter((x) => x.top > code.top + 8 && x.top < code.top + 30 && x.x > 320).sort((a, b) => a.x - b.x);
      const v = line.map((x) => x.text).join(' ').replace(/\s+/g, '');
      await checkValue('011', line.length ? union(...line.map(itemBox)) : itemBox(code), [{ label: 'วัน / เดือน / ปี', values: [v || '-', today.text], same: v === today.text }], `วันที่ ${v}`);
    });
    /** บรรทัดราคา: หา "บาท" ของรวมมูลค่า เทียบกับบรรทัดรวมมูลค่า และบรรทัดจำนวน */
    const priceRows = (d: Doc) => {
      const q = find(d, /จำนวนที่ต้องการใช้/);
      const t = find(d, /รวมมูลค่า/);
      const same = (a: PdfItem, b: PdfItem) => Math.abs(a.top - b.top) < 4;
      const baht = d.items.filter((x) => /บาท/.test(x.text) && same(x, t) && x.x >= t.x).at(-1);
      const total = t.text.replace(/^.*รวมมูลค่า\s*/, '').trim();
      const rows: CompareRow[] = [
        { label: `"บาท" อยู่บรรทัดเดียวกับ รวมมูลค่า ${total}`, values: [baht ? 'ใช่' : 'ไม่ใช่', 'ใช่'], same: !!baht },
        { label: 'รวมมูลค่า อยู่บรรทัดเดียวกับ จำนวน / หน่วย / ราคาต่อหน่วย', values: [same(q, t) ? 'ใช่' : 'ไม่ใช่ (ขึ้นบรรทัดใหม่)', 'ใช่'], same: same(q, t) },
      ];
      const lines = d.items.filter((x) => (same(x, q) || same(x, t)) && x.x < 560);
      return { rows, total, box: union(...lines.map(itemBox)) };
    };
    await tc('013', 'หน่วยบาทอยู่บรรทัดเดียวกับรายการ', async () => {
      const p = priceRows(await base());
      await checkValue('013', p.box, p.rows, p.rows[1].same ? 'บรรทัดเดียวกัน' : 'บรรทัดเดียวกัน · จริง: ขึ้นบรรทัดใหม่');
    });

    const ned = { drug: ATOR, qty: '10', reason: 'C', dx: 'U071' };
    const dxItem = (d: Doc) => {
      const h = find(d, /^การวินิจฉัยโรค/);
      const next = find(d, /^รายละเอียด\/เหตุผล/);
      const v = d.items.filter((x) => x.top > h.top + 5 && x.top < next.top - 4);
      return { text: v.map((x) => x.text).join(' ').trim() || '(ว่าง)', box: v.length ? union(...v.map(itemBox)) : itemBox(h) };
    };
    await tc('003', 'วินิจฉัยตามที่กรอกตอนสั่งยา', async () => {
      const d = await open('D2', ned);
      const v = dxItem(d);
      // ฟอร์มสั่งยาแสดง "U071 <ชื่อโรค>" · เอกสารแสดงเฉพาะชื่อโรค (Diagnosis หลักก็ไม่มีรหัสเหมือนกัน) → เทียบชื่อโรค
      const want = made.dxText.replace(/^U071\s*/, '') || '2019 nCov virus disease(Covid-19 disease)';
      const rows: CompareRow[] = [
        { label: 'การวินิจฉัยโรค', values: [v.text, want], same: key(v.text) === key(want) },
        { label: `Diagnosis หลัก "${PRIMARY_DX}"`, values: [v.text.includes(PRIMARY_DX) ? 'แสดง' : 'ไม่แสดง', 'ไม่แสดง'], same: !v.text.includes(PRIMARY_DX) },
      ];
      await checkValue('003', v.box, rows, 'วินิจฉัยที่กรอกตอนสั่งยา');
    });
    await tc('012', 'เหตุผลที่ไม่สามารถใช้ยาในบัญชี (C)', async () => {
      const d = await open('D2', ned);
      const h = find(d, /^เหตุผลที่ทำให้ไม่สามารถใช้ยา/);
      const n = find(d, /^หมายเหตุเพิ่มเติม/);
      const lines = d.items.filter((x) => x.top > h.top + 5 && x.top < n.top - 4);
      const v = lines.map((x) => x.text).join(' ').trim() || '(ว่าง)';
      const want = made.reasonText || 'C - ไม่มียาในบัญชียาหลักแห่งชาติให้ใช้ฯ';
      await checkValue('012', lines.length ? union(...lines.map(itemBox)) : itemBox(h), [{ label: 'เหตุผล', values: [v, want], same: key(v) === key(want) }], 'เหตุผลข้อ C ตามที่เลือก');
    });
    await tc('014', 'ไม่กรอกวินิจฉัย ใช้ Diagnosis หลัก', async () => {
      const d = await open('D3', { drug: ATOR, qty: '10', reason: 'C' });
      const v = dxItem(d);
      await checkValue('014', v.box, [{ label: 'การวินิจฉัยโรค', values: [v.text, `${PRIMARY_DX} (Diagnosis หลัก)`], same: v.text === PRIMARY_DX }], 'Diagnosis หลักของ Visit');
    });
    await tc('015', 'รวมมูลค่าหลักพัน บาทไม่ตกบรรทัด', async () => {
      const d = await open('D4', { drug: PRASIKON, qty: '200' });
      const p = priceRows(d);
      const q = find(d, /จำนวนที่ต้องการใช้/);
      const total = Number(p.total.replace(/,/g, ''));
      const rows: CompareRow[] = [...p.rows, { label: 'ตัวเลขครบ', values: [`${q.text.replace(/^\D+/, '')} · ${p.total}`, '200 · 1550'], same: total === 1550 && /200/.test(q.text) }];
      await checkValue('015', p.box, rows, p.rows[1].same ? 'บรรทัดเดียวกัน' : 'บรรทัดเดียวกัน · จริง: ขึ้นบรรทัดใหม่');
    });
    await closeViewer(page);
    simulated();
    note('สรุป', `HN ${hn} · ${vn} · ${en}`);
    finish();
  });

  test('ผู้ป่วยใน — ประเภทผู้ป่วยใน + AN (เมนู สร้างเอกสาร)', tags(['005']), async ({ page }) => {
    test.skip(!ONLY.includes('005'), 'ไม่มี TC-005 ใน SBH1637_ONLY');
    test.setTimeout(20 * 60_000);
    const [hn, an] = (process.env.SBH1637_I ?? '').split(',');
    expect(an, 'ต้องระบุ SBH1637_I=<HN>,<AN>').toBeTruthy();
    const { note, soft, finish } = makeRunner(page);
    const print: PrintCapture = await capturePrintJobs(page);
    await page.goto(`/cortex/next/patients/${hn}?an=${an}&fromApp=ipd`);
    await expect(page.getByText(`AN ${an}`).first()).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(6_000);
    note('ไฟล์แอป', await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /assets\/index-/.test(s))?.split('/').pop() ?? '-'));
    await startClip(page, 'TC-005');
    await soft(`TC-005 (${ISSUE('005')}) ผู้ป่วยใน + AN`, async () => {
      if (process.env.SBH1637_VIEWONLY !== '1') {
        const generated = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/cortex-api/reports/generate'), { timeout: 180_000 });
        generated.catch(() => undefined);
        await createNedDocument(page, print, { name: 'PRASIKON (praziquantel 600 mg) film-coated tablet', qty: '7', unitPrice: 7.75 }, /ผู้ป่วยชำระเงินเอง ไม่นำไปเบิก/);
        const res = await generated;
        expect(res.status()).toBe(200);
        note('ข้อมูลที่หน้าเว็บส่ง', JSON.stringify((JSON.parse(res.request().postData() ?? '{}') as { externalData?: unknown }).externalData));
        await clearEvidenceMarks(page);
        await page.waitForTimeout(2_000);
      }
      const d = await viewNewest(page);
      fs.writeFileSync(`${DUMP}/${hn}-IPD.pdf`, d.pdf);
      const at = (re: RegExp) => d.items.find((x) => re.test(x.text))!;
      const [inn, out, anItem] = [at(/^ผู้ป่วยใน/), at(/ผู้ป่วยนอก/), at(/^AN/)];
      const ticked = (i: PdfItem) => d.items.some((x) => x.text.trim() === '✓' && Math.abs(x.top + x.height / 2 - (i.top + i.height / 2)) < 7 && x.x < 140);
      const rows: CompareRow[] = [
        { label: 'ช่อง ผู้ป่วยใน', values: [ticked(inn) ? 'เลือก' : 'ไม่เลือก', 'เลือก'], same: ticked(inn) },
        { label: 'AN', values: [anItem.text.replace(/^AN\s*/, '').trim(), an], same: anItem.text.includes(an) },
        { label: 'ช่อง ผู้ป่วยนอก', values: [ticked(out) ? 'เลือก' : 'ไม่เลือก', 'ไม่เลือก'], same: !ticked(out) },
      ];
      await showCompareTable(page, 'TC-005', ['ในเอกสาร', 'Expected'], rows, { side: 'left', width: '480px' });
      await markEvidence(expected(await boxOn(page, union({ x: 122, y: inn.top, width: 14, height: inn.height }, itemBox(inn), itemBox(anItem)), 'tc005'), `ผู้ป่วยใน + AN ${an}`));
      await holdForClip(page, 2_500);
      note('ช่องอื่นในเอกสารผู้ป่วยใน (ข้อสังเกต)', d.items.filter((x) => /ชื่อ-สกุล|^อายุ|HN|\/\/|รหัสเจ้าหน้าที่/.test(x.text)).map((x) => x.text).join(' | '));
      const bad = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[0]}`);
      expect(bad, bad.join(' · ')).toEqual([]);
    });
    await startClip(page, 'gap-005');
    await clearEvidenceMarks(page);
    await hideCompareTable(page);
    await snapBlankFields(page);
    await closeViewer(page);
    finish();
  });

  test('นอก TC: ผู้ป่วยนอกสร้างแบบฟอร์มจากเมนู สร้างเอกสาร (SBH1637_MENU=1)', { tag: ['@SBH-1637-MENU'] }, async ({ page }) => {
    test.skip(process.env.SBH1637_MENU !== '1', 'รันเมื่อระบุ SBH1637_MENU=1');
    test.setTimeout(10 * 60_000);
    const [hn, vn, en] = (process.env.SBH1637_O ?? '').split(',');
    const print: PrintCapture = await capturePrintJobs(page);
    await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}&fromApp=opd&preset=opdV2`);
    await expect(main(page).getByText(`VN ${vn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(5_000);
    if (process.env.SBH1637_VIEWONLY !== '1') await createNedDocument(page, print, { name: 'PRASIKON (praziquantel 600 mg) film-coated tablet', qty: '7', unitPrice: 7.75 }, /ผู้ป่วยชำระเงินเอง ไม่นำไปเบิก/);
    await clearEvidenceMarks(page);
    const d = await viewNewest(page);
    fs.writeFileSync(`${DUMP}/${hn}-OPD-menu.pdf`, d.pdf);
    console.log('    ในเอกสาร:', d.items.filter((x) => x.top < 185 || /รหัสเจ้าหน้าที่|วิชัย/.test(x.text)).map((x) => x.text).join(' | '));
    await snapBlankFields(page);
  });
});

/** ภาพข้อสังเกต (นอก TC): ช่อง วันที่ / ชื่อ / อายุ / HN / วินิจฉัย ของเอกสารที่สร้างจากเมนู สร้างเอกสาร */
async function snapBlankFields(page: Page) {
  await markEvidence(actualMark(await boxOn(page, { x: 34, y: 100, width: 345, height: 10 }, 'obs1'), 'ชื่อ / อายุ / HN'), actualMark(await boxOn(page, { x: 34, y: 171, width: 300, height: 21 }, 'obs2'), 'วินิจฉัยโรค'), actualMark(await boxOn(page, { x: 510, y: 29, width: 58, height: 26 }, 'obs3'), 'วันที่'));
  await snapEvidence(page, 'ข้อสังเกต — ข้อมูลในเอกสารจากเมนู สร้างเอกสาร');
  await clearEvidenceMarks(page);
}

/** ข้อความของเอกสารที่เปิดอยู่ (จากชั้นข้อความโปร่งใส) */
async function loadedText(page: Page): Promise<string> {
  return (await page.locator('[data-view-box="text"]').allTextContents()).join(' ');
}
