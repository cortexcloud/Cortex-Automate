import fs from 'node:fs';
import type { Locator, Page, Response } from '@playwright/test';
import { actualMark, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { addDrugsToCart, cartRowsOf, openEmrCpoe, signAllOrders, unsentRowsOf, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { capturePrintJobs, loadPdfItems, type PdfItem } from '../../../helpers/functions/print-capture';
import { openDocumentsMenu } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { orderAlert } from '../../../mock-data/uat-er';
import { clearDoctorFilter, docForm, fillEmpty, findDocRow, openCreateDocument } from '../../../mock-data/station-doc';

// การ์ด SBH-1240 [CPOE] ฟอร์มใบ ยส.5 (ยาเสพติดประเภท 2) — EXE SBH-5527 · TC-001–029 = SBH-5531–5559 · รันบน SBH Dev (ผู้ใช้สั่ง 23 ธ.ค. 2026)
// - SBH Dev ผูกเทมเพลต SBH_YS5 ไว้ 2 ยา: MED0000637 MORPHINE SR (ใช้ได้) · MED0000626 MORPHINE ฉีด (ติด DUE ลงตะกร้าไม่ได้)
//   → TC-009 / 028 จำลองให้ยาทั่วไป (SIM) ผูกฟอร์มเฉพาะในเบราว์เซอร์ทดสอบ (ผู้ใช้เลือก 23 ธ.ค.) ไม่แก้ Master
// - TC-026 ต้องใช้บัญชีที่ไม่มีสิทธิ์ narcotic-category2-prescription:view (role NoNarcotic ใน .env.sbh-dev) → เทสแยกท้ายไฟล์
// ผู้ป่วย: SBH1240_V=<HN>,<VN>,<EN> (Visit OPD เปิดอยู่ · ที่อยู่ปัจจุบันต่างจากทะเบียนบ้าน) · เฉพาะ TC: SBH1240_ONLY=003,012 · เอกสารที่สร้างแล้วจดใน .cache/1240/docs.json
// รัน: NO_ASSET_CACHE=1 npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-1240-narcotic-ys5-form.spec.ts --headed --project=chrome --no-deps --output=<นอก OneDrive>

const DOC = 'ใบสั่งจ่ายยาเสพติดให้โทษในประเภท ๒ (แบบ ยส.5)';
const DOC_ROW = /Narcotic|ยาเสพติด/i;
const TYPE = 'เอกสารแนบคำสั่งยา';
const MORPHINE = { code: 'MED0000637', name: 'MORPHINE 10 MG SR TABLET', unit: 'tablet' };
const PARA = { code: 'MED0000619', name: 'PARACETAMOL' };
const SIM = ['MED0001159', 'MED0001162', 'MED0000876'];
const DOCTOR = { name: 'ดร. วิชัย รัตน์ เอื้อเฟื้อ', license: 'ว.798244' };
const HOSPITAL = ['18 ถ.เทศบาล 4', 'ปากเพรียว', 'เมือง', 'สระบุรี 18000'];
const CURRENT = { houseNo: '55/7', road: 'สุดบรรทัด', villageNo: '3', city: 'ตะกุด', district: 'เมืองสระบุรี', state: 'สระบุรี' };
const DUMP = '.cache/1240';
const STORE = `${DUMP}/docs.json`;
const ISSUE = (tc: string) => `SBH-${5530 + Number(tc)}`;
const ALL = Array.from({ length: 29 }, (_, i) => String(i + 1).padStart(3, '0'));
const ONLY = (process.env.SBH1240_ONLY ?? ALL.join(',')).split(',').map((x) => x.trim());
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const main = (page: Page) => page.getByRole('main');
const key = (s: string) => s.normalize('NFC').replace(/ํา/g, 'ำ').replace(/\s+/g, '');
const THAI_MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const today = () => {
  const [y, m, d] = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }).split('-').map(Number);
  return { d: String(d), month: THAI_MONTH[m - 1], y: String(y + 543), input: `${String(d).padStart(2, '0')}-${String(m).padStart(2, '0')}-${y + 543}` };
};

interface Saved { id: string; items: PdfItem[]; printed: string; at: string }
type Box = { x: number; y: number; width: number; height: number };
const itemBox = (i: PdfItem): Box => ({ x: i.x, y: i.top, width: i.width, height: i.height });
const union = (...b: Box[]): Box => {
  const x = Math.min(...b.map((v) => v.x));
  const y = Math.min(...b.map((v) => v.y));
  return { x, y, width: Math.max(...b.map((v) => v.x + v.width)) - x, height: Math.max(...b.map((v) => v.y + v.height)) - y };
};
const store = (): Record<string, Saved> => (fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : {});
const pdfBytes = (b: Buffer) => { const i = b.indexOf('%PDF'); return i > 0 ? b.subarray(i) : b; };

/** ค่าที่อยู่ในเอกสารตามตำแหน่งของแบบฟอร์ม (พิกัด pt · หน้า 595×420) */
const at = (items: PdfItem[], top: number, from: number, to: number) => items.filter((i) => Math.abs(i.top - top) < 6 && i.x >= from && i.x < to);
const textAt = (items: PdfItem[], top: number, from: number, to: number) => at(items, top, from, to).map((i) => i.text.trim()).join(' ').trim();
const drugsOf = (items: PdfItem[]) => {
  const head = items.find((i) => i.text.trim() === 'รายการ')!;
  const end = items.find((i) => /^ให้แก่/.test(i.text))!;
  const body = items.filter((i) => i.top > head.top + 8 && i.top < end.top - 8);
  return body.filter((i) => i.x < 400).map((n) => ({ name: n.text.trim(), qty: body.filter((q) => q.x > 450 && Math.abs(q.top - n.top) < 7).map((q) => q.text.trim()).join(' '), box: itemBox(n) }));
};

test.describe('SBH-1240 ฟอร์มใบ ยส.5 (ยาเสพติดประเภท 2)', () => {
  const run = ONLY.filter((t) => t !== '026');
  test('ผู้ป่วยนอก — สั่งยาเสพติด ออกใบ ยส.5 บันทึก เรียกดู พิมพ์ (Super_User = ดร. วิชัย)', { tag: ['@SBH-1240', ...ALL.filter((t) => t !== '026').map((t) => `@${ISSUE(t)}`)], annotation: ['SBH-1240', ...ALL.map(ISSUE)].map(linear) }, async ({ page }) => {
    test.skip(!run.length, 'ไม่มี TC ของเทสนี้ใน SBH1240_ONLY');
    test.setTimeout(100 * 60_000);
    const [hn, vn, en] = (process.env.SBH1240_V ?? '').split(',');
    expect(en, 'ต้องระบุ SBH1240_V=<HN>,<VN>,<EN>').toBeTruthy();
    const v = { hn, vn, en };
    fs.mkdirSync(DUMP, { recursive: true });
    const { note, soft, finish } = makeRunner(page);
    const print = await capturePrintJobs(page);
    await useExistingOrderLayout(page);
    let simulate = false;
    let simulated = 0;
    // จำลองการผูกฟอร์ม: ขอคำตอบของ MORPHINE SR จากระบบจริง แล้วเปลี่ยนรหัสยากลับ (เฉพาะเบราว์เซอร์นี้)
    await page.route(/\/cortex-api\/medication-authorization(-form-assignments\?|\/resolve)/, async (route) => {
      const req = route.request();
      const hit = simulate ? SIM.find((c) => req.url().includes(c) || (req.postData() ?? '').includes(c)) : undefined;
      if (!hit) return route.fallback();
      const res = await route.fetch({ url: req.url().replace(hit, MORPHINE.code), postData: req.postData()?.replaceAll(hit, MORPHINE.code) });
      simulated++;
      await route.fulfill({ response: res, body: (await res.text()).replaceAll(MORPHINE.code, hit) });
    });

    await openEmrCpoe(page, v);
    note('ไฟล์แอป', await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /assets\/index-/.test(s))?.split('/').pop() ?? '-'));
    const banner = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    const patientName = banner.match(new RegExp(`HN ${hn} (.+?) วันเกิด`))?.[1]?.trim() ?? '';
    note('ผู้ป่วย', `${patientName} · HN ${hn} · ${vn} · ${en}`);
    const now = today();

    // ---------- ตัวช่วย ----------
    const tc = async (no: string, title: string, prep: (() => Promise<void>) | undefined, body: () => Promise<void>) => {
      if (!run.includes(no)) return;
      const ready = prep ? await prep().then(() => '', (e: Error) => e.message.split('\n')[0]) : '';
      await startClip(page, `TC-${no}`);
      await soft(`TC-${no} (${ISSUE(no)}) ${title}`, async () => {
        if (ready) throw new Error(`เตรียมข้อมูลไม่สำเร็จ: ${ready}`);
        await body();
      });
      await holdForClip(page, 800);
      await startClip(page, `gap-${no}`);
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await closeViewer();
    };
    const judge = (rows: CompareRow[]) => {
      const bad = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[0]} (ต้องเป็น ${r.values[1]})`);
      expect(bad, bad.join(' · ')).toEqual([]);
    };
    const table = (title: string, rows: CompareRow[], side: 'left' | 'right' | 'bottom' = 'left') => showCompareTable(page, title, ['ที่เห็นจริง', 'Expected'], rows, side === 'bottom' ? { side } : { side, width: '480px' });
    const closeViewer = async () => {
      await page.evaluate(() => document.querySelectorAll('[data-view-box]').forEach((e) => e.remove())).catch(() => undefined);
      const close = page.locator('.ant-modal:visible .ant-modal-close').first();
      if (await close.count()) {
        await close.click();
        await expect(page.locator('.ant-modal:visible canvas')).toHaveCount(0, { timeout: 15_000 });
      }
    };
    /** ปุ่มบันทึกของแผงเอกสาร (ขวาสุดของแถบบน) */
    const saveButton = async (): Promise<Locator> => {
      const buttons = main(page).getByRole('button', { name: /^(save )?บันทึก$/ }).filter({ visible: true });
      let best = { i: -1, x: -1 };
      for (let i = 0; i < (await buttons.count()); i++) {
        const b = await buttons.nth(i).boundingBox();
        if (b && b.y < 280 && b.x > best.x) best = { i, x: b.x };
      }
      expect(best.i, 'ต้องมีปุ่มบันทึกของแผงเอกสาร').toBeGreaterThanOrEqual(0);
      return buttons.nth(best.i);
    };
    const field = (placeholder: string) => docForm(page).getByPlaceholder(placeholder, { exact: true });
    const dateInput = () => docForm(page).locator('.ant-picker input').first();
    const pad = () => docForm(page).locator('canvas[aria-label="prescriber-signature"]');
    const setDate = async (day?: string) => {
      await dateInput().scrollIntoViewIfNeeded();
      await dateInput().click();
      const dd = page.locator('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)').filter({ visible: true }).last();
      await expect(dd).toBeVisible();
      if (day) await dd.locator('.ant-picker-cell-in-view').filter({ hasText: new RegExp(`^${day}$`) }).click();
      else await dd.locator('.ant-picker-cell-today').first().click();
      await expect(dateInput()).not.toHaveValue('');
      await page.waitForTimeout(500);
    };
    const sign = async () => {
      await pad().scrollIntoViewIfNeeded();
      const b = (await pad().boundingBox())!;
      const w = Math.min(b.width, 420);
      const pt = (i: number) => [b.x + 30 + (i / 40) * (w - 60), b.y + b.height * (0.5 - 0.3 * Math.sin(i / 3) * Math.cos(i / 11))] as const;
      await page.mouse.move(...pt(0));
      await page.mouse.down();
      for (let i = 1; i <= 40; i++) await page.mouse.move(...pt(i), { steps: 2 });
      await page.mouse.up();
      await page.waitForTimeout(500);
    };
    /** บันทึกแบบฟอร์มที่กรอกแล้ว → จดเลขเอกสาร + ข้อความใน PDF ที่ระบบสร้าง + PDF ที่ส่งเครื่องพิมพ์ */
    const save = async (name: string, evidence = false): Promise<Saved> => {
      const button = await saveButton();
      const before = print.jobs.length;
      if (evidence) {
        await markEvidence(filled(dateInput(), 'วันที่'), filled(pad(), 'ลายมือชื่อ'), clicked(button));
        await snapEvidence(page, `ก่อนกด — บันทึก ${name}`);
        await clearEvidenceMarks(page);
      }
      const generated = page.waitForResponse((r: Response) => r.request().method() === 'POST' && r.url().includes('/cortex-api/reports/generate'), { timeout: 60_000 });
      await button.click();
      const res = await generated;
      expect(res.status(), 'บันทึกเอกสารต้องสำเร็จ').toBe(200);
      const id = res.headers()['x-document-id'];
      if (evidence) {
        const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /สำเร็จ/ }).first();
        await toast.waitFor({ timeout: 15_000 });
        await toast.hover();
        await markEvidence(expected(toast, 'แจ้งสร้างเอกสารสำเร็จ'));
        await snapEvidence(page, `หลังกด — บันทึก ${name}`);
        await clearEvidenceMarks(page);
      }
      // อ่าน PDF หลังจับแจ้งเตือน — แจ้งเตือนหายใน ~4.5 วินาที (23 ธ.ค. เครื่องช้าแล้วพลาด)
      const pdf = pdfBytes(await res.body());
      fs.writeFileSync(`${DUMP}/${name}.pdf`, pdf);
      const items = await loadPdfItems(pdf);
      const job = await print.next(before, 15_000);
      const printed = job ? (await loadPdfItems(pdfBytes(job.pdf))).map((i) => i.text).join(' ') : '';
      const saved = { id, items, printed, at: new Date().toISOString() };
      fs.writeFileSync(STORE, JSON.stringify({ ...store(), [name]: saved }));
      note(`เอกสาร ${name}`, `เลขที่ ${id} · ยา ${drugsOf(items).map((d) => `${d.name} × ${d.qty}`).join(' / ') || '(ว่าง)'}`);
      return saved;
    };
    /** ส่งคำสั่งยา → รอฟอร์ม ยส.5 เปิดเอง */
    const order = async (drugs: { code: string; qty: string }[], evidence = false) => {
      await addDrugsToCart(page, drugs);
      if (evidence) {
        const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
        await markEvidence(filled(unsentRowsOf(page, drugs[0].code).last(), 'ยาในตะกร้า'), clicked(send));
        await snapEvidence(page, 'ก่อนกด — ส่งคำสั่ง');
        await clearEvidenceMarks(page);
      }
      const s = await signAllOrders(page);
      if (s.dialogs.length) note('หน้าต่างตอนส่งคำสั่ง', s.dialogs.join(' ‖ '));
    };
    const formOpen = async () => {
      await expect(docForm(page), 'ฟอร์ม ยส.5 ต้องเปิดเองหลังส่งคำสั่ง').toBeVisible({ timeout: 60_000 });
      await expect(main(page).getByText(DOC, { exact: true }).last()).toBeVisible();
      await expect(field('รายการยา แถวที่ 1')).not.toHaveValue('', { timeout: 30_000 });
      await page.waitForTimeout(2_500);
    };
    const fresh = () => openEmrCpoe(page, v);
    const rows = () => main(page).locator('tr.ant-table-row').filter({ hasText: DOC_ROW }).filter({ visible: true });
    /** เมนูเอกสาร → เปิดดูเอกสารเลขที่ `id` */
    const view = async (saved: Saved, evidence = true): Promise<PdfItem[]> => {
      await closeViewer();
      let r = await findDocRow(page, DOC_ROW);
      if (!r.visible && r.filterTag) { await clearDoctorFilter(page, r.tag, r.row); r = await findDocRow(page, DOC_ROW); }
      for (let i = 0; i < (await rows().count()); i++) {
        const eye = rows().nth(i).getByRole('button', { name: 'ดูข้อมูล' });
        await eye.scrollIntoViewIfNeeded();
        if (evidence && i === 0) { await markEvidence(clicked(eye, 'ดูข้อมูล')); await clearEvidenceMarks(page); }
        const file = page.waitForResponse((x: Response) => /\/cortex-api\/documents\/\d+\/file/.test(x.url()) && x.ok(), { timeout: 60_000 });
        await eye.click();
        const res = await file;
        if (res.url().includes(`/documents/${saved.id}/`)) {
          const items = await loadPdfItems(pdfBytes(await res.body()));
          await expect(page.locator('.ant-modal:visible canvas').first()).toBeVisible({ timeout: 60_000 });
          await page.waitForTimeout(2_500);
          return items;
        }
        await closeViewer();
      }
      throw new Error(`ไม่พบเอกสารเลขที่ ${saved.id} ในรายการเอกสาร`);
    };
    /** กล่องโปร่งใสบนเอกสารในตัวแสดง (ไว้ตีกรอบ) */
    const boxOn = async (box: Box, name: string, grow = 1.5): Promise<Locator> => {
      await page.locator('.ant-modal:visible canvas').first().evaluate((c, { box, name, grow }) => {
        const r = c.getBoundingClientRect();
        const s = r.width / 595;
        const el = document.createElement('div');
        el.setAttribute('data-view-box', name);
        Object.assign(el.style, { position: 'fixed', zIndex: '2147482001', pointerEvents: 'none', left: `${r.x + (box.x - grow) * s}px`, top: `${r.y + (box.y - grow) * s}px`, width: `${(box.width + grow * 2) * s}px`, height: `${(box.height + grow * 2) * s}px` });
        document.body.appendChild(el);
      }, { box, name, grow });
      return page.locator(`[data-view-box="${name}"]`);
    };
    /** ตารางเทียบ + กรอบบนเอกสาร แล้วตัดสิน */
    const check = async (no: string, box: Box, list: CompareRow[], label: string) => {
      await table(`TC-${no}`, list);
      await markEvidence(expected(await boxOn(box, `tc${no}`), label));
      await holdForClip(page, 2_500);
      judge(list);
    };
    const need = (name: string): Saved => {
      const s = store()[name];
      if (!s) throw new Error(`ยังไม่มีเอกสาร ${name} (ขั้นสร้างเอกสารไม่สำเร็จ)`);
      return s;
    };
    const row = (label: string, got: string, want: string, same = key(got) === key(want)): CompareRow => ({ label, values: [got || '(ว่าง)', want], same });

    // ---------- เอกสารใบที่ 1 (D1): MORPHINE SR × 7 ----------
    await tc('001', 'ฟอร์มเปิดเองหลังส่งคำสั่งยาเสพติด', undefined, async () => {
      await order([{ code: MORPHINE.code, qty: '7' }], true);
      await formOpen();
      const title = main(page).getByText(DOC, { exact: true }).last();
      await markEvidence({ target: cartRowsOf(page, MORPHINE.code).last().getByText(MORPHINE.name) }, expected(title, 'ส่งคำสั่งแล้ว ฟอร์มเปิดเอง'));
      await holdForClip(page, 2_000);
    });
    await tc('006', 'วันที่ตั้งต้นเป็นวันนี้', async () => {
      if (!(await docForm(page).isVisible().catch(() => false))) { await fresh(); await order([{ code: MORPHINE.code, qty: '7' }]); }
      await formOpen();
    }, async () => {
      await dateInput().scrollIntoViewIfNeeded();
      const got = await dateInput().inputValue();
      const list = [row('วันที่ออกใบสั่งยา (ยังไม่กรอก)', got, now.input)];
      await table('TC-006', list);
      await markEvidence(expected(dateInput(), `${now.input} · จริง: ${got || 'ว่าง'}`));
      await holdForClip(page, 2_500);
      judge(list);
    });
    await tc('014', 'บันทึกแล้วแสดงในรายการเอกสาร', async () => {
      if (!(await docForm(page).isVisible().catch(() => false))) { await fresh(); await order([{ code: MORPHINE.code, qty: '7' }]); }
      await formOpen();
    }, async () => {
      await setDate();
      await sign();
      const saved = await save('D1', true);
      await findDocRow(page, DOC_ROW);
      const r = rows().first();
      const text = (await r.innerText()).replace(/\s+/g, ' ');
      const list = [
        row('แถวบนสุดเป็นใบ ยส.5', DOC_ROW.test(text) ? 'ใช่' : 'ไม่ใช่', 'ใช่'),
        row('วันที่สร้าง', text.match(/\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}/)?.[0] ?? '', `${now.input.replace(/-/g, '/')} (เวลาที่บันทึก)`, text.includes(now.input.replace(/-/g, '/'))),
        row('สร้างโดย', /user1 example/.test(text) ? 'user1 example' : '', 'user1 example'),
      ];
      await markEvidence(expected(r.locator('td').nth(1), 'ใบ ยส.5 ที่บันทึก'));
      await snapEvidence(page, 'แถวใบ ยส.5 ในรายการเอกสาร');
      await clearEvidenceMarks(page);
      await r.locator('td').last().scrollIntoViewIfNeeded();
      await table(`TC-014 · เอกสารเลขที่ ${saved.id}`, list, 'right');
      await markEvidence({ target: r });
      await holdForClip(page, 2_500);
      judge(list);
    });

    await tc('003', 'ชื่อผู้สั่งจ่าย', undefined, async () => {
      const d = await view(need('D1'));
      const i = d.find((x) => /^ข้าพเจ้า/.test(x.text))!;
      await check('003', itemBox(i), [row('ข้าพเจ้า', i.text.replace(/^ข้าพเจ้า\s*/, ''), DOCTOR.name)], 'ชื่อแพทย์ที่สั่งยา');
    });
    await tc('004', 'เลขที่ใบอนุญาต', undefined, async () => {
      const d = await view(need('D1'));
      const i = d.find((x) => /เลขที่\s*ว\./.test(x.text)) ?? d.find((x) => /บำบัดโรคสัตว์/.test(x.text))!;
      await check('004', itemBox(i), [row('ใบอนุญาต เลขที่', i.text.match(/ว\.\S+/)?.[0] ?? '', DOCTOR.license)], `เลข ว. ของแพทย์ ${DOCTOR.license}`);
    });
    await tc('005', 'ที่อยู่โรงพยาบาลสระบุรี', undefined, async () => {
      const d = await view(need('D1'));
      const parts = d.filter((x) => x.top > 80 && x.top < 112);
      const text = parts.map((x) => x.text).join(' ');
      await check('005', union(...parts.map(itemBox)), HOSPITAL.map((h, n) => row(['อยู่เลขที่', 'ตำบล/แขวง', 'อำเภอ/เขต', 'จังหวัด'][n], parts.find((x) => key(x.text) === key(h))?.text ?? '', h)), 'ที่อยู่ รพ.สระบุรี');
      note('ที่อยู่ผู้สั่งจ่าย', text);
    });
    await tc('008', 'รายการยาตรงกับคำสั่งยา', undefined, async () => {
      const d = await view(need('D1'));
      const g = drugsOf(d);
      const [name, qty] = [g[0]?.name ?? '', g[0]?.qty ?? ''];
      await check('008', { x: 8, y: 134, width: 582, height: 36 }, [
        row('ชื่อยา', name, MORPHINE.name),
        row('จำนวน', qty.match(/\d+/)?.[0] ?? '', '7'),
        row('หน่วย', qty.replace(/[\d\s]+/, ''), MORPHINE.unit),
      ], `มีหน่วย ${MORPHINE.unit} · จริง: ${/[a-zก-ฮ]/i.test(qty) ? qty : 'ไม่มีหน่วย'}`);
    });
    await tc('010', 'ชื่อผู้รับการรักษา', undefined, async () => {
      const d = await view(need('D1'));
      const i = at(d, d.find((x) => /^ให้แก่/.test(x.text))!.top, 200, 595)[0];
      await check('010', itemBox(i), [row('ให้แก่', i?.text ?? '', patientName)], 'ตรงกับแถบข้อมูลผู้ป่วย');
    });
    await tc('011', 'ที่อยู่ปัจจุบันของผู้ป่วย', undefined, async () => {
      const d = await view(need('D1'));
      const top = d.find((x) => /^ให้แก่/.test(x.text))!.top;
      const area = d.filter((x) => x.top > top + 10 && x.top < top + 68);
      const value = (label: RegExp) => area.find((x) => label.test(x.text.trim()))?.text.trim().replace(label, '').trim() ?? '';
      const list = [
        row('อยู่เลขที่', value(/^อยู่เลขที่/), CURRENT.houseNo),
        row('ถนน', value(/^ถนน/), CURRENT.road),
        row('หมู่ที่', value(/^หมู่ที่/), CURRENT.villageNo),
        row('ตำบล/แขวง', value(/^ตำบล\/แขวง/), CURRENT.city),
        row('อำเภอ/เขต', value(/^อำเภอ\/เขต/), CURRENT.district),
        row('จังหวัด', value(/^จังหวัด/), CURRENT.state),
      ];
      // ค่าที่พิมพ์เป็นชิ้นแยกจากป้าย → หาในข้อความทั้งส่วนซ้ำอีกชั้นกันตกหล่น
      const all = key(area.map((x) => x.text).join(' '));
      for (const r of list) if (!r.same && r.values[1].length > 1 && all.includes(key(r.values[1]))) { r.values[0] = r.values[1]; r.same = true; }
      await check('011', { x: 8, y: top + 15, width: 580, height: 60 }, list, `ที่อยู่ปัจจุบัน · จริง: ${list.every((r) => r.same) ? 'ครบ' : 'ว่าง'}`);
    });
    await tc('012', 'ลายมือชื่อ', undefined, async () => {
      const d = await view(need('D1'));
      const l = d.find((x) => /ลายมือชื่อ/.test(x.text))!;
      const box: Box = { x: 392, y: l.top - 28, width: 126, height: 34 };
      const ink = await page.locator('.ant-modal:visible canvas').first().evaluate((el, b) => {
        const c = el as HTMLCanvasElement;
        const s = c.width / 595;
        const p = c.getContext('2d')!.getImageData(b.x * s, b.y * s, b.width * s, (b.height - 9) * s).data;
        let n = 0;
        for (let i = 0; i < p.length; i += 4) if (p[i] < 215 && p[i + 1] < 215 && p[i + 2] < 215) n++;
        return n;
      }, box);
      await check('012', box, [row('ภาพลายเซ็นเหนือเส้น (ลายมือชื่อ)', ink > 40 ? 'มี' : 'ไม่มี', 'มี')], 'ลายเซ็นที่ลงในแบบฟอร์ม');
    });
    await tc('013', 'ชื่อผู้ออกใบสั่ง', undefined, async () => {
      const d = await view(need('D1'));
      const l = d.find((x) => /ลายมือชื่อ/.test(x.text))!;
      const near = d.filter((x) => x.top > l.top - 34 && x.top < l.top + 18 && x.x > 300 && !/ลายมือชื่อ|ผู้ออกใบสั่ง|สร้างเอกสาร/.test(x.text));
      const got = near.map((x) => x.text).join(' ').trim();
      await check('013', { x: 340, y: l.top - 30, width: 250, height: 44 }, [row('ชื่อหน้าคำว่า "ผู้ออกใบสั่ง"', got, DOCTOR.name)], `${DOCTOR.name} · จริง: ${got || 'ไม่มีชื่อ'}`);
    });
    await tc('015', 'เรียกดูย้อนหลัง', async () => { need('D1'); }, async () => {
      await page.goto('/cortex/apps');
      await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 120_000 });
      await snapEvidence(page, 'ออกจากหน้าผู้ป่วย');
      await fresh();
      const saved = need('D1');
      const d = await view(saved);
      const pick = (it: PdfItem[]) => ({ drug: drugsOf(it).map((x) => `${x.name} × ${x.qty}`).join(' / '), date: it.filter((x) => x.x > 340 && x.top > 308 && x.top < 324).map((x) => x.text.trim()).join(' ') });
      const [a, b] = [pick(d), pick(saved.items)];
      await check('015', { x: 8, y: 118, width: 580, height: 258 }, [
        row('รายการยา', a.drug, b.drug),
        row('วันที่', a.date, b.date),
        row('ข้อความทั้งใบ', key(d.map((x) => x.text).join('')) === key(saved.items.map((x) => x.text).join('')) ? 'ตรงกับตอนบันทึก' : 'ต่าง', 'ตรงกับตอนบันทึก'),
      ], 'ข้อมูลตรงกับที่บันทึก');
    });
    await tc('016', 'ดาวน์โหลด', undefined, async () => {
      const saved = need('D1');
      await findDocRow(page, DOC_ROW);
      // แถวเรียงใหม่สุดก่อน — หาแถวของ D1 จากไฟล์ที่ดาวน์โหลดได้
      let got: PdfItem[] = [];
      let name = '';
      for (let i = 0; i < (await rows().count()); i++) {
        const b = rows().nth(i).getByRole('button', { name: 'ดาวน์โหลด' });
        await b.scrollIntoViewIfNeeded();
        await markEvidence(clicked(b, 'ดาวน์โหลด'));
        await snapEvidence(page, 'ก่อนกด — ดาวน์โหลด');
        await clearEvidenceMarks(page);
        const dl = page.waitForEvent('download', { timeout: 30_000 });
        await b.click();
        const f = await dl;
        name = f.suggestedFilename();
        await f.saveAs(`${DUMP}/TC-016.pdf`);
        got = await loadPdfItems(fs.readFileSync(`${DUMP}/TC-016.pdf`));
        if (key(got.map((x) => x.text).join('')) === key(saved.items.map((x) => x.text).join(''))) break;
      }
      const d = await view(saved, false);
      await check('016', { x: 8, y: 8, width: 580, height: 388 }, [
        row('ไฟล์ที่ได้', name, 'ไฟล์ .pdf ที่เปิดได้', /\.pdf$/.test(name) && got.length > 10),
        row('ข้อความในไฟล์เทียบกับที่ดูในระบบ', key(got.map((x) => x.text).join('')) === key(d.map((x) => x.text).join('')) ? 'ตรงกัน' : 'ต่าง', 'ตรงกัน'),
      ], 'ไฟล์ที่ดาวน์โหลดตรงกับเอกสารนี้');
    });
    /** กดพิมพ์ในตัวแสดง → หน้าต่างพิมพ์ของเบราว์เซอร์ (แทนด้วยตัวนับ เพราะหน้าต่างจริงบังจอ) */
    const pressPrint = async () => {
      await page.evaluate(() => { const w = window as unknown as { __p: number }; w.__p = 0; window.print = () => { w.__p++; }; });
      const b = page.locator('.ant-modal:visible').getByRole('button', { name: 'Print', exact: true });
      await markEvidence(clicked(b, 'พิมพ์'));
      await snapEvidence(page, 'ก่อนกด — พิมพ์');
      await clearEvidenceMarks(page);
      await b.click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __p: number }).__p), { timeout: 60_000, message: 'กดพิมพ์แล้วต้องเรียกหน้าต่างพิมพ์' }).toBeGreaterThan(0);
      return page.evaluate(() => { const i = document.querySelector('.rpv-print__zone img') as HTMLImageElement | null; return { w: i?.naturalWidth ?? 0, h: i?.naturalHeight ?? 0, n: document.querySelectorAll('.rpv-print__zone img').length }; });
    };
    await tc('018', 'รูปแบบตามแบบฟอร์ม', undefined, async () => {
      const d = await view(need('D1'));
      await pressPrint();
      const order = [/^แบบ\s*ย\.?ส/, /^ข้าพเจ้า/, /รายการยาเสพติดให้โทษที่สั่งจ่ายและจำนวน/, /^ให้แก่/, /^วันที่/, /ลายมือชื่อ/];
      const tops = order.map((re) => d.find((x) => re.test(x.text))?.top ?? -1);
      const title = d.find((x) => /ใบสั่งจ่ายยาเสพติด/.test(x.text))?.text ?? '';
      await check('018', { x: 8, y: 8, width: 580, height: 388 }, [
        row('หัวข้อ', d.find((x) => order[0].test(x.text))?.text ?? '', 'แบบ ย.ส. 5', tops[0] >= 0),
        row('ชื่อเอกสาร', title, 'ใบสั่งจ่ายยาเสพติดให้โทษในประเภท 2', key(title.replace('๒', '2')) === key('ใบสั่งจ่ายยาเสพติดให้โทษในประเภท 2')),
        row('ลำดับส่วน ผู้สั่งจ่าย → ยา → ผู้รับ → วันที่ → ลายมือชื่อ', tops.every((t) => t >= 0) && tops.every((t, i) => !i || t >= tops[i - 1]) ? 'ครบ เรียงตามแบบ' : `ไม่ครบ (${tops.map(Math.round).join(',')})`, 'ครบ เรียงตามแบบ'),
      ], 'รูปแบบตามแบบ ย.ส. 5');
    });
    await tc('019', 'ขนาดครึ่ง A4', undefined, async () => {
      await view(need('D1'));
      const z = await pressPrint();
      const m = fs.readFileSync(`${DUMP}/D1.pdf`).toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/);
      const mm = (pt: number) => Math.round((pt * 25.4) / 72);
      const [w, h] = [mm(Number(m?.[1] ?? 0)), mm(Number(m?.[2] ?? 0))];
      await check('019', { x: 1, y: 1, width: 592, height: 417 }, [
        row('ขนาดหน้า (มม.)', `${w} × ${h}`, '210 × 148 (ครึ่ง A4)', Math.abs(w - 210) <= 1 && Math.abs(h - 148) <= 1),
        row('จำนวนหน้าที่ส่งพิมพ์', String(z.n), '1'),
      ], `ครึ่ง A4 · ${w} × ${h} มม.`);
    });

    // ---------- เอกสารใบที่ 2 (D2): ระบบเติม 6 → แก้เป็น 4 · วันที่ 31 ธ.ค. ----------
    const DAY = '31';
    await tc('007', 'วันที่ตามที่แก้', async () => { await fresh(); }, async () => {
      await order([{ code: MORPHINE.code, qty: '6' }], true);
      await formOpen();
      note('จำนวนที่ระบบเติมใน D2', await field('จำนวน แถวที่ 1').inputValue());
      await field('จำนวน แถวที่ 1').fill('4');
      await setDate(DAY);
      await sign();
      await save('D2', true);
      const d = await view(need('D2'));
      const line = d.filter((x) => x.x > 340 && x.top > 308 && x.top < 324);
      const v2 = (a: number, b: number) => line.filter((x) => x.x >= a && x.x < b).map((x) => x.text.trim()).join('');
      await check('007', union(...line.map(itemBox)), [row('วันที่', v2(375, 405), DAY), row('เดือน', v2(440, 505), now.month), row('พ.ศ.', v2(535, 595), now.y)], `${DAY} ${now.month} ${now.y}`);
    });
    await tc('020', 'วันที่ออกเอกสารที่ส่วนท้าย', undefined, async () => {
      const d = await view(need('D2'));
      const i = d.find((x) => /สร้างเอกสารวันที่/.test(x.text));
      const want = `${now.d} ${now.month} ${now.y}`;
      await check('020', i ? itemBox(i) : { x: 400, y: 380, width: 190, height: 14 }, [
        row('ส่วนท้าย "สร้างเอกสารวันที่"', i?.text.replace(/^.*วันที่\s*/, '') ?? '', want),
        row('วันที่ในแบบฟอร์ม (ที่แก้)', `${DAY} ${now.month} ${now.y}`, 'ต่างจากวันที่สร้าง', DAY !== now.d),
      ], `วันที่สร้างจริง ${want}`);
    });
    await tc('021', 'พิมพ์ด้วยข้อมูลล่าสุดที่บันทึก', undefined, async () => {
      const saved = need('D2');
      const d = await view(saved);
      await pressPrint();
      const g = drugsOf(d)[0];
      await check('021', { x: 8, y: g.box.y - 3, width: 580, height: 15 }, [
        row('จำนวนที่ระบบเติมตอนแรก', '6', 'ไม่ใช้ค่านี้', g.qty !== '6'),
        row('จำนวนในเอกสารที่พิมพ์จากรายการเอกสาร', g.qty, '4'),
        row('จำนวนในงานพิมพ์อัตโนมัติตอนบันทึก', saved.printed.match(/MORPHINE 10 MG SR TABLET\s*(\d+)/)?.[1] ?? '-', '4'),
      ], 'จำนวน 4 ที่แก้ล่าสุด');
    });

    // ---------- เมนูสร้างเอกสาร / ช่องบังคับ ----------
    await tc('002', 'สร้างจากเมนูสร้างเอกสาร', async () => { await fresh(); await openDocumentsMenu(page); }, async () => {
      const type = await openCreateDocument(page, TYPE, DOC);
      await page.waitForTimeout(2_000);
      const title = main(page).getByText(DOC, { exact: true }).last();
      note('หมวดเอกสารในเมนู', (await type.innerText().catch(() => TYPE)) || TYPE);
      await expect(field('ชื่อผู้ป่วย')).toBeEditable();
      await markEvidence(expected(title, 'เลือกได้จากเมนูสร้างเอกสาร'), expected(field('ชื่อผู้ป่วย'), 'กรอกได้'));
      await holdForClip(page, 2_000);
    });
    /** กรอกครบทุกช่อง ยกเว้นที่ระบุ → กดบันทึก → ต้องไม่บันทึก + มีข้อความ */
    const required = async (no: string, what: string, clear: string[], opt: { sign: boolean }) => {
      const before = await rows().count();
      await fillEmpty(page, 'ทดสอบ SBH-1240');
      await field('ชื่อผู้ป่วย').fill(patientName);
      for (const n of [2, 3]) for (const p of ['รายการยา', 'จำนวน']) await field(`${p} แถวที่ ${n}`).fill('');
      await field('รายการยา แถวที่ 1').fill(MORPHINE.name);
      await field('จำนวน แถวที่ 1').fill('7');
      for (const c of clear) await field(c).fill('');
      await setDate();
      if (opt.sign) await sign();
      const target = clear.length ? field(clear[0]) : pad();
      const button = await saveButton();
      await target.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(500);
      // ช่องกับปุ่มบันทึกอยู่ห่างกันเกินจอ (ปุ่มเลื่อนไปกับฟอร์ม) → แยก 2 ภาพ
      await markEvidence(filled(target, `เว้นว่าง: ${what}`));
      await snapEvidence(page, `เว้นว่าง — ${what}`);
      await clearEvidenceMarks(page);
      await markEvidence(clicked(button));
      await snapEvidence(page, `ก่อนกด — บันทึก ไม่ระบุ${what}`);
      await clearEvidenceMarks(page);
      const res = page.waitForResponse((r: Response) => r.request().method() === 'POST' && r.url().includes('/cortex-api/reports/generate'), { timeout: 12_000 }).catch(() => undefined);
      await button.click();
      const err = main(page).getByText(/RequiredError|กรุณา|โปรดระบุ/).filter({ visible: true }).first();
      const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /สำเร็จ/ }).first();
      await err.or(toast).first().waitFor({ timeout: 12_000 }).catch(() => undefined);
      const savedToast = await toast.isVisible().catch(() => false);
      if (savedToast) { await toast.hover(); await markEvidence(expected(toast, `ต้องบันทึกไม่ได้ · จริง: บันทึกสำเร็จ`)); await snapEvidence(page, `หลังกด — ไม่ระบุ${what}`); await clearEvidenceMarks(page); }
      const r = await res;
      const msg = (await err.isVisible().catch(() => false)) ? (await err.innerText()).trim() : '';
      await findDocRow(page, DOC_ROW);
      const after = await rows().count();
      note(`TC-${no}`, `generate ${r?.status() ?? 'ไม่ถูกเรียก'} ${r?.headers()['x-document-id'] ?? ''} · ข้อความ "${msg}" · แถว ${before} → ${after}`);
      const list = [
        row('ผลการบันทึก', r?.ok() ? `บันทึกได้ (เอกสารเลขที่ ${r.headers()['x-document-id']})` : 'บันทึกไม่ได้', 'บันทึกไม่ได้'),
        row('ข้อความแจ้ง', msg, `แจ้งให้ระบุ${what}`, !!msg),
        row('เอกสารใหม่ในรายการ', r?.ok() ? 'มี' : 'ไม่มี', 'ไม่มี'),
      ];
      await table(`TC-${no} ไม่ระบุ${what}`, list, 'bottom');
      if (msg) await markEvidence(expected(err, `แจ้งให้ระบุ${what}`));
      else await markEvidence(actualMark(rows().first().locator('td').nth(1), 'เอกสารใหม่ที่ถูกบันทึก'));
      await holdForClip(page, 2_500);
      judge(list);
    };
    const openBlank = async () => { await fresh(); await findDocRow(page, DOC_ROW); await openCreateDocument(page, TYPE, DOC); await page.waitForTimeout(1_500); };
    await tc('022', 'ไม่ระบุรายการยา', openBlank, () => required('022', 'รายการยา', ['รายการยา แถวที่ 1'], { sign: true }));
    await tc('023', 'ไม่ระบุจำนวนยา', openBlank, () => required('023', 'จำนวน', ['จำนวน แถวที่ 1'], { sign: true }));
    await tc('024', 'ไม่ลงลายมือชื่อ', openBlank, () => required('024', 'ลายมือชื่อ', [], { sign: false }));

    // ---------- ยาทั่วไป / ยาปนกัน ----------
    await tc('025', 'สั่งยาทั่วไป ฟอร์มไม่เปิด', fresh, async () => {
      await order([{ code: PARA.code, qty: '10' }], true);
      await page.waitForTimeout(15_000);
      const open = await docForm(page).isVisible().catch(() => false);
      const list = [row('ส่งคำสั่งยา', 'สำเร็จ', 'สำเร็จ'), row('ฟอร์ม ยส.5 (รอ 15 วินาที)', open ? 'เปิด' : 'ไม่เปิด', 'ไม่เปิด')];
      await table('TC-025', list, 'right');
      await markEvidence(expected(cartRowsOf(page, PARA.code).last().getByText(/PARACETAMOL/).first(), 'ส่งแล้ว ฟอร์มไม่เปิด'));
      await holdForClip(page, 2_500);
      judge(list);
    });
    await tc('027', 'ยาเสพติดร่วมกับยาทั่วไป', fresh, async () => {
      await order([{ code: MORPHINE.code, qty: '3' }, { code: PARA.code, qty: '12' }], true);
      await formOpen();
      await setDate();
      await sign();
      await save('D5', true);
      const d = await view(need('D5'));
      const names = drugsOf(d).map((x) => x.name);
      await check('027', { x: 8, y: 134, width: 580, height: 74 }, [
        row('ยาเสพติดในเอกสาร', names.filter((n) => /MORPHINE/.test(n)).join(' / '), MORPHINE.name),
        row('ยาทั่วไป (PARACETAMOL)', names.some((n) => /PARACETAMOL/i.test(n)) ? 'มี' : 'ไม่มี', 'ไม่มี'),
      ], 'มีเฉพาะยาเสพติด');
    });

    // ---------- ส่ง 2 ครั้งใน Visit เดียว ----------
    await tc('029', 'ส่ง 2 ครั้งได้ 2 ใบ', fresh, async () => {
      await order([{ code: MORPHINE.code, qty: '8' }], true);
      await formOpen();
      await setDate();
      await sign();
      const a = await save('D6A', true);
      await order([{ code: MORPHINE.code, qty: '9' }], true);
      await expect(field('จำนวน แถวที่ 1'), 'ฟอร์มใบที่ 2 ต้องเปิดด้วยจำนวนของคำสั่งครั้งที่ 2').toHaveValue('9', { timeout: 60_000 });
      await page.waitForTimeout(2_000);
      await setDate();
      await sign();
      const b = await save('D6B', true);
      const list: CompareRow[] = [row('จำนวนเอกสาร', a.id !== b.id ? '2 ใบ' : '1 ใบ', '2 ใบ')];
      for (const [s, q, n] of [[a, '8', '1'], [b, '9', '2']] as const) {
        const d = await view(s, false);
        const got = drugsOf(d).map((x) => `${x.name} × ${x.qty}`).join(' / ');
        list.push(row(`ใบของคำสั่งครั้งที่ ${n}`, got, `${MORPHINE.name} × ${q}`));
        await table('TC-029', list);
        await markEvidence(expected(await boxOn({ x: 8, y: 134, width: 580, height: 74 }, `tc029-${n}`), `เฉพาะยาของครั้งที่ ${n}`));
        await snapEvidence(page, `ใบที่ ${n}`);
        await holdForClip(page, 1_500);
      }
      await markEvidence(expected(await boxOn({ x: 8, y: 134, width: 580, height: 74 }, 'tc029-end'), 'เฉพาะยาของครั้งที่ 2'));
      judge(list);
    });

    // ---------- ลบเอกสาร ----------
    await tc('017', 'ลบเอกสาร', async () => { await fresh(); await findDocRow(page, DOC_ROW); }, async () => {
      const r = rows().first();
      const last = r.locator('td').last();
      await last.scrollIntoViewIfNeeded();
      const names = await r.getByRole('button').evaluateAll((e) => e.map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim() ?? ''));
      const create = await openDocumentsMenu(page);
      await create.click();
      const more = main(page).locator('button:has(.anticon-more)').filter({ visible: true }).first();
      await more.click();
      const menu = page.locator('.ant-dropdown:visible .ant-dropdown-menu').first();
      await expect(menu).toBeVisible();
      const items = await menu.locator('.ant-dropdown-menu-item').allInnerTexts();
      const list = [
        row('ปุ่มในแถวรายการเอกสาร', names.join(' / '), 'มีปุ่มลบ', names.some((n) => /ลบ/.test(n))),
        row('เมนู ⋮ ในแผงเอกสารที่สร้างแล้ว', items.map((x) => x.trim()).join(' / '), 'มีลบเอกสาร', items.some((x) => /ลบ/.test(x))),
      ];
      await last.scrollIntoViewIfNeeded();
      await table('TC-017', list, 'bottom');
      await markEvidence(expected(last, `มีปุ่มลบ · จริง: ${names.join(' / ')}`), actualMark(menu, 'ไม่มีลบเอกสาร'));
      await holdForClip(page, 2_500);
      expect(list.some((x) => x.same), `ไม่มีทางลบเอกสารที่บันทึกแล้ว (แถว: ${names.join(' / ')} · เมนู ⋮: ${items.join(' / ')})`).toBe(true);
    });

    // ---------- เกิน 3 รายการ → ลดเหลือ 3 (จำลองการผูกฟอร์มในเบราว์เซอร์) ----------
    const four = [{ code: MORPHINE.code, qty: '2' }, ...SIM.map((code) => ({ code, qty: '10' }))];
    await tc('028', 'ยาเสพติดเกิน 3 รายการ', async () => {
      simulate = true;
      await fresh();
      await addDrugsToCart(page, four.slice(0, 3));
    }, async () => {
      await addDrugsToCart(page, four.slice(3));
      const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
      await markEvidence(...four.map((d) => ({ target: unsentRowsOf(page, d.code).last() })), clicked(send));
      await snapEvidence(page, 'ก่อนกด — ส่งคำสั่ง 4 รายการ');
      await clearEvidenceMarks(page);
      let signed = 0;
      const onReq = (r: import('@playwright/test').Request) => { if (/SignOPDOrders/.test(r.postData() ?? '')) signed++; };
      page.on('request', onReq);
      await send.evaluate((el) => (el as HTMLElement).click());
      const msg = page.getByText(/เกินความจุ/).filter({ visible: true }).first();
      for (let i = 0; i < 40 && !(await msg.isVisible().catch(() => false)); i++) {
        const a = orderAlert(page);
        if (await a.isVisible().catch(() => false)) { for (const b of await a.getByRole('textbox').all()) await b.fill('ทดสอบ automate'); await a.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click(); }
        await page.waitForTimeout(400);
      }
      const shown = await msg.isVisible().catch(() => false);
      const text = shown ? (await msg.innerText()).trim() : '';
      if (shown) { await msg.hover().catch(() => undefined); await markEvidence(expected(msg, 'แจ้งว่ารองรับ 3 รายการ')); await snapEvidence(page, 'หลังกด — แจ้งเตือนเกินความจุ'); await clearEvidenceMarks(page); }
      await page.waitForTimeout(3_000);
      page.off('request', onReq);
      const left = (await Promise.all(four.map((d) => unsentRowsOf(page, d.code).count()))).filter(Boolean).length;
      const want = 'รายการยามีจำนวนเกินความจุของแบบฟอร์ม ซึ่งรองรับ 3 รายการ';
      const list = [
        row('ข้อความแจ้ง', text, want, key(text).includes(key(want))),
        row('คำสั่งที่ถูกส่ง (SignOPDOrders)', String(signed), '0'),
        row('ยาที่ยังไม่ส่งในตะกร้า', `${left} รายการ`, '4 รายการ'),
      ];
      note('จำลองการผูกฟอร์ม', `${SIM.join(', ')} · แก้คำตอบ API ${simulated} ครั้ง (เฉพาะเบราว์เซอร์ทดสอบ)`);
      await table('TC-028 (ยา 3 ตัวจำลองว่าผูกฟอร์มในเบราว์เซอร์)', list, 'bottom');
      await markEvidence(...four.map((d) => ({ target: unsentRowsOf(page, d.code).last() })));
      await holdForClip(page, 2_500);
      judge(list);
    });
    await tc('009', 'ยา 3 รายการในใบเดียว', async () => {
      simulate = true;
      if (!(await unsentRowsOf(page, MORPHINE.code).count().catch(() => 0))) { await fresh(); await addDrugsToCart(page, four.slice(0, 3)); }
      // เอารายการที่ 4 ที่ยังไม่ส่งออก (ถังขยะของแถวที่ยังไม่ส่ง)
      const extra = main(page).getByRole('row').filter({ hasText: `[${four[3].code}]` }).last();
      if (await extra.count()) {
        await extra.getByRole('button', { name: /ลบ|ยกเลิก/ }).last().evaluate((el) => (el as HTMLElement).click());
        const ok = page.locator('.ant-popover:visible, .ant-modal:visible').getByRole('button', { name: /ยืนยัน|ตกลง|ลบ|OK/ }).last();
        if (await ok.waitFor({ timeout: 4_000 }).then(() => true, () => false)) await ok.click();
        await expect(unsentRowsOf(page, four[3].code)).toHaveCount(0, { timeout: 30_000 });
      }
    }, async () => {
      const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
      await markEvidence(...four.slice(0, 3).map((d) => ({ target: unsentRowsOf(page, d.code).last() })), clicked(send));
      await snapEvidence(page, 'ก่อนกด — ส่งคำสั่ง 3 รายการ');
      await clearEvidenceMarks(page);
      await signAllOrders(page);
      await formOpen();
      const before = Object.values(store()).length;
      await setDate();
      await sign();
      await save('D3', true);
      const d = await view(need('D3'));
      const g = drugsOf(d);
      const names = await Promise.all(four.slice(0, 3).map(async (x) => ({ ...x, name: (await cartRowsOf(page, x.code).last().innerText()).match(new RegExp(`\\[${x.code}\\]\\s*([^\\n]+)`))?.[1]?.trim() ?? x.code })));
      const list = [row('จำนวนเอกสาร', `${Object.values(store()).length - before} ใบ`, '1 ใบ'), ...names.map((n, i) => {
        const hit = g.find((x) => key(x.name) === key(n.name));
        return row(`ยารายการที่ ${i + 1}`, hit ? `${hit.name} × ${hit.qty}` : '', `${n.name} × ${n.qty}`);
      })];
      await check('009', { x: 8, y: 134, width: 580, height: 74 }, list, 'ครบ 3 รายการในใบเดียว');
    });
    simulate = false;
    finish();
  });
});
