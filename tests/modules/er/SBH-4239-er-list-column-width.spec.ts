import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, fetchBoard, gotoErDashboard, type ErBoardEncounter, type ErVisit } from '../../../helpers/functions/er';
import { erListCell, erListRow, erListTab, hnSearchBox, openErPatientListFromMenu } from '../../../helpers/functions/er-list';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, checkStep, clearEvidenceMarks, clicked, expected, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';

// SBH-4239 [Bug][ER][Dashboard] คอลัมน์ Order กว้างเกินไอคอน และคอลัมน์คิวแคบจนปุ่มจบคิวหลุดออกนอกช่อง (Ready for Testing · ไม่มี TC)
//   เดิม: Order 200 px (ไอคอน 5 ตัว) · คิว 76 px (เนื้อหา 60 px) ปุ่มเรียกคิวเลขยาว ~100 px → ปุ่มจบคิวหลุดนอกช่อง
//   ตัวแก้ (PR cortex-ui 2957 / 2958) ในไฟล์แอป Dev-X 18 พ.ย. 16:58 (index-Y1441oyS.js · chunk รายการ index-Bg8K9aBL.js):
//   คิว width 136 + Flex wrap · Order width = 5×24 + 4×4 + 4×2 = 144 · ผลรวม 13 คอลัมน์ default = 1,244 px
// ข้อทดสอบ (ผู้ใช้เลือก "ครบ 4 ข้อ" 18 พ.ย. 2026 · ลงผล Comment เดียว):
//   ข้อ 1–4 วัดที่จอ 1366×768 (จอที่การ์ดอ้าง) · จอ 1920 ตาราง fixed layout ยืดทุกคอลัมน์ให้เต็มกล่อง → จดเป็นข้อสังเกต
//   ข้อ 1 คอลัมน์ Order พอดีไอคอน 5 ตัว (ไม่มีที่ว่างเหลือเยอะ · ไอคอนไม่ถูกตัด)
//   ข้อ 2 คอลัมน์คิวแสดงปุ่มเรียกคิว + ปุ่มจบคิวในช่องครบ (ผู้ป่วยของเทส + ทุกแถวในแท็บที่มีปุ่ม — อ่านอย่างเดียว)
//   ข้อ 3 จอ 1366×768 คอลัมน์ default ไม่มี horizontal scroll
//   ข้อ 4 กดจบคิว → แถวขึ้น "จบคิวแล้ว" ไม่มีปุ่มจบคิว
// ข้อมูล: ผู้ป่วย AUTO ใหม่ 1 ราย เปิด Visit ER (ไม่คัดกรอง — อยู่แท็บ "ผู้ป่วยปัจจุบันใน ER" + มีเลขคิว) → เรียกคิว → ข้อ 1–4 → ปิด Visit ที่การเงินท้ายเทส
// การตั้งค่าคอลัมน์ที่จำใน localStorage (er-patient-list-prefs:v1:<userId>) ลบในเบราว์เซอร์ของเทสก่อนเริ่ม ให้เป็นคอลัมน์ default (ไม่ไปที่ server)
// รัน (dev-x): npx playwright test --headed --grep "@SBH-4239( |$)" · SBH4239_VISIT=HN,VN,EN = ใช้ผู้ป่วยเดิม · SBH4239_KEEP=1 = ไม่ปิด Visit
// SBH Prod (ผู้ใช้อนุญาต 18 พ.ย. 2026 23:05 — AUTO 1 ราย + เรียก / จบคิว แล้วปิด Visit · ไฟล์แอป Prod 17 พ.ย. มีตัวแก้):
//   npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-4239( |$)" · รอบแรก SBH4239_KEEP=1 · ผู้ป่วยจดใน .cache/SBH-4239/visit-sbh-prod.json
//   ปิด Visit: SBH4239_CLOSE="HN,VN" --grep @SBH-4239-CLOSE
//   รายการบน Prod มีผู้ป่วยจริง: ถ่ายภาพ / คลิปที่แนบเฉพาะตอนกรอง HN ผู้ป่วย AUTO · ช่วงวัดทั้งตารางอยู่ในคลิป `private-*` (ห้ามแนบ) ไม่ถ่ายภาพ

const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-4239' };
const IS_PROD = SYSTEM === 'sbh-prod';
const STATE_FILE = `.cache/SBH-4239/visit-${SYSTEM}.json`;
const ORDER_LABELS = ['แจ้งเตือนผล LAB', 'รายการยาที่ต้องดำเนินการ', 'รายการ Imaging', 'สถานะหัตถการ', 'รายการ Consult'];
const DEFAULT_HEADERS = ['คิว', 'ESI', 'ชื่อ-สกุล', 'HN', 'อายุ', 'เพศ', 'โซน', 'MEWS', 'GCS', 'Order', 'ชำระเงิน', 'แพทย์', 'สถานะ'];
const px = (n: number) => `${Math.round(n * 10) / 10} px`;

type Rect = { x: number; y: number; w: number; h: number };
type ButtonFit = { label: string; rect: Rect; inside: boolean; onTop: boolean };
type CellFit = { cell: Rect; contentW: number; buttons: ButtonFit[]; overflow: number; text: string };

/** วัดปุ่มในช่องตาราง: ขอบปุ่มอยู่ในขอบช่อง (หลังหัก padding ไม่ได้บังคับ — ใช้ขอบช่องจริง) + จุดกลางปุ่มไม่ถูกช่องอื่นบัง (elementFromPoint) */
async function measureCell(cell: Locator): Promise<CellFit> {
  return cell.evaluate((td) => {
    const r = td.getBoundingClientRect();
    const cs = getComputedStyle(td);
    const contentW = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const buttons = Array.from(td.querySelectorAll('button')).map((b) => {
      const br = b.getBoundingClientRect();
      const cx = br.x + br.width / 2;
      const cy = br.y + br.height / 2;
      const top = document.elementFromPoint(cx, cy);
      return {
        label: b.getAttribute('aria-label') ?? b.textContent?.trim() ?? '',
        rect: { x: br.x, y: br.y, w: br.width, h: br.height },
        inside: br.left >= r.left - 0.5 && br.right <= r.right + 0.5 && br.top >= r.top - 0.5 && br.bottom <= r.bottom + 0.5,
        onTop: !!top && (top === b || b.contains(top)),
      };
    });
    return { cell: { x: r.x, y: r.y, w: r.width, h: r.height }, contentW, buttons, overflow: td.scrollWidth - td.clientWidth, text: (td as HTMLElement).innerText.replace(/\s+/g, ' ').trim() };
  });
}

/** สถานะ scroll แนวนอนของตาราง + หน้า */
async function readScroll(page: Page) {
  return page.getByRole('main').locator('.ant-table-wrapper').filter({ visible: true }).first().evaluate((wrap) => {
    const boxes = Array.from(wrap.querySelectorAll<HTMLElement>('.ant-table-content, .ant-table-body, .ant-table-header'));
    const worst = boxes.map((b) => ({ cls: b.className.split(' ')[0], extra: b.scrollWidth - b.clientWidth, client: b.clientWidth, scroll: b.scrollWidth }))
      .sort((a, b) => b.extra - a.extra)[0];
    // ความกว้างที่ระบบตั้ง (colgroup ของตาราง body) — ตาราง fixed layout ยืดคอลัมน์ตามสัดส่วนเมื่อกล่องกว้างกว่าผลรวม
    const bodyTable = wrap.querySelector<HTMLTableElement>('.ant-table-body table, .ant-table-content table') ?? wrap.querySelector<HTMLTableElement>('table');
    const declared = Array.from(bodyTable?.querySelectorAll<HTMLElement>('colgroup col') ?? []).map((c) => parseFloat(c.style.width || c.getAttribute('width') || '0'));
    const tableStyleWidth = bodyTable?.style.width ?? '';
    const sticky = wrap.querySelector<HTMLElement>('.ant-table-sticky-scroll');
    const stickyBar = sticky?.querySelector<HTMLElement>('.ant-table-sticky-scroll-bar');
    const ths = Array.from(wrap.querySelectorAll<HTMLElement>('thead th')).filter((th) => th.offsetParent !== null && th.getBoundingClientRect().height > 0);
    const seen = new Set<string>();
    const cols = ths.map((th) => ({ text: th.innerText.trim(), w: th.getBoundingClientRect().width, right: th.getBoundingClientRect().right }))
      .filter((c) => (seen.has(c.text + c.w) ? false : (seen.add(c.text + c.w), true)));
    const wrapRect = wrap.getBoundingClientRect();
    return {
      table: worst ?? { cls: '-', extra: 0, client: 0, scroll: 0 },
      stickyBar: !!stickyBar && stickyBar.getBoundingClientRect().width > 0 && getComputedStyle(sticky!).display !== 'none',
      page: { extra: document.documentElement.scrollWidth - document.documentElement.clientWidth, inner: window.innerWidth },
      cols,
      declared,
      tableStyleWidth,
      wrapRight: wrapRect.right,
      wrapWidth: wrapRect.width,
    };
  });
}

test.describe('SBH-4239 ความกว้างคอลัมน์ Order / คิว ในรายการผู้ป่วย ER', () => {
  test.describe.configure({ timeout: 900_000 });

  test('ปิด Visit ผู้ป่วยของการ์ดนี้ที่การเงิน', { tag: ['@SBH-4239-CLOSE'], annotation: [linear] }, async ({ page }) => {
    const list = (process.env.SBH4239_CLOSE ?? '').split(';').map((s) => s.split(',')).filter((x) => x.length === 2);
    test.skip(!list.length, 'ต้องระบุ SBH4239_CLOSE="HN,VN"');
    for (const [hn, vn] of list) {
      const result = await closeVisitAtCashier(page, hn, vn).then(
        (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
      );
      console.log(`    HN ${hn} · ${vn}: ${result}`);
    }
  });

  let visit: ErVisit | undefined;
  test.afterEach(async ({ page }) => {
    await hideCompareTable(page).catch(() => undefined);
    if (process.env.SBH4239_KEEP || !visit) return;
    await page.setViewportSize({ width: 1920, height: 1080 }).catch(() => undefined);
    const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
      (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
      (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
    );
    test.info().annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
    console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
  });

  test(
    'คอลัมน์ Order พอดีไอคอน · ปุ่มเรียกคิว / จบคิวอยู่ในช่อง · จอ 1366 ไม่มี scroll แนวนอน (Super_User)',
    { tag: ['@SBH-4239'], annotation: [linear] },
    async ({ page }) => {
      const main = page.getByRole('main');
      const authorization = trackAuthorization(page);
      const { note, soft, finish } = makeRunner(page);
      const writes: string[] = [];
      page.on('request', (q) => {
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(q.method()) && /cortex-api/.test(q.url())) writes.push(`${q.method()} ${new URL(q.url()).pathname}`);
      });

      // ---------- เตรียมข้อมูล ----------
      const reuse = process.env.SBH4239_VISIT?.split(',');
      await page.goto('/cortex/er/dashboard');
      await expect(main.getByText('แดชบอร์ด / คิว')).toBeVisible({ timeout: 150_000 });
      await gotoErDashboard(page);
      if (reuse?.length === 3) {
        visit = { hn: reuse[0], vn: reuse[1], en: reuse[2] };
      } else {
        await checkStep(page, 'เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ เปิด Visit ER', async () => {
          const patient = newTestPatient('Q4239');
          visit = await registerAndOpenErVisit(page, patient);
          await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
          note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
          fs.mkdirSync('.cache/SBH-4239', { recursive: true });
          fs.writeFileSync(STATE_FILE, JSON.stringify({ ...visit, name: `${patient.firstName} ${patient.familyName}`, at: new Date().toISOString() }, null, 2));
          console.log(`    ผู้ป่วย ${patient.firstName} ${patient.familyName} HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
        });
      }
      const v = visit!;
      note('ใช้ผู้ป่วยเดิมรอบถัดไป', `SBH4239_VISIT=${v.hn},${v.vn},${v.en} SBH4239_KEEP=1`);
      const board = (await fetchBoard(page, authorization)) as (ErBoardEncounter & { queueExam?: { qDisplay?: string; canComplete?: boolean } | null })[];
      const queue = board.find((e) => e.en === v.en)?.queueExam?.qDisplay;
      if (!queue) throw new Error(`ผู้ป่วย ${v.en} ไม่มีเลขคิว`);
      note('เลขคิว', `${queue} (${queue.length} ตัวอักษร)`);

      // คอลัมน์ default: ลบการตั้งค่าคอลัมน์ที่จำในเบราว์เซอร์ของเทส (localStorage เท่านั้น)
      const prefs = await page.evaluate(() => {
        const keys = Object.keys(localStorage).filter((k) => k.startsWith('er-patient-list-prefs'));
        const values = keys.map((k) => `${k}=${localStorage.getItem(k)}`);
        keys.forEach((k) => localStorage.removeItem(k));
        return values;
      });
      note('การตั้งค่าคอลัมน์ที่จำไว้ (ลบก่อนเริ่ม)', prefs.join(' · ') || '(ไม่มี — ใช้ค่าเริ่มต้นอยู่แล้ว)');

      const row = () => erListRow(page, v.en);
      const queueCell = async () => erListCell(page, row(), 'คิว');
      const orderCell = async () => erListCell(page, row(), 'Order');
      const callBtn = async () => (await queueCell()).getByRole('button', { name: `เรียกคิว ${queue}`, exact: true });
      const completeBtn = async () => (await queueCell()).getByRole('button', { name: `จบคิว ${queue}`, exact: true });

      // อยู่หน้ารายการแล้วไม่กดเมนูซ้ำ (รอบ 18 พ.ย. 22:10: กดเมนู แดชบอร์ด / คิว ซ้ำจากหน้ารายการแล้วกลับไปมุมมองบอร์ด)
      const openList = async (filter = true) => {
        if (!(await hnSearchBox(page).isVisible().catch(() => false))) await openErPatientListFromMenu(page);
        const tab = erListTab(page, 'current');
        await tab.click();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        // กรองด้วย HN อยู่แล้ว → ไม่ล้างช่องค้นหา (Prod: ล้างแล้วรายการผู้ป่วยจริงโผล่ในคลิป)
        if (filter && (await hnSearchBox(page).inputValue()) === v.hn && (await row().isVisible().catch(() => false))) {
          await page.mouse.move(700, 600);
          return;
        }
        await hnSearchBox(page).clear();
        if (filter) await hnSearchBox(page).fill(v.hn);
        if (filter) await expect(row()).toBeVisible({ timeout: 60_000 });
        else await expect(main.locator('tr.ant-table-row').filter({ visible: true }).nth(1)).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(1_500);
        await page.mouse.move(700, 600); // ไม่ให้ tooltip เลขคิวค้างบังหัวคอลัมน์
      };
      const colIndex = async (name: string) => (await main.locator('thead').filter({ visible: true }).first().locator('th').allInnerTexts()).map((t) => t.trim()).indexOf(name);

      await checkStep(page, `เตรียมข้อมูล: เรียกคิว ${queue} (ให้มีปุ่มจบคิว)`, async () => {
        await openList();
        const btn = await callBtn();
        await expect(btn).toBeVisible();
        const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/er/encounters/${v.en}/queue-call`), { timeout: 30_000 });
        await btn.click();
        expect((await res).ok(), `เรียกคิว ${queue}`).toBeTruthy();
        await page.getByText(`ส่งคิว ${queue} ไปยังจอ ER แล้ว`, { exact: true }).first().waitFor({ timeout: 30_000 }).catch(() => undefined);
        await expect(await completeBtn()).toBeVisible({ timeout: 30_000 });
        await page.locator('.ant-message-notice, .ant-notification-notice').first().waitFor({ state: 'detached', timeout: 20_000 }).catch(() => undefined);
      });

      // ค่าที่จอ 1920 (ข้อสังเกต): ตาราง fixed layout ยืดทุกคอลัมน์ตามสัดส่วนให้เต็มกล่อง
      await page.mouse.move(700, 600);
      const wide = await measureCell(await orderCell());
      const wideOrderTh = (await main.locator('thead th').filter({ visible: true }).filter({ hasText: /^Order$/ }).first().boundingBox())?.width ?? 0;
      const wideIcons = wide.buttons.filter((b) => ORDER_LABELS.some((l) => b.label.startsWith(l)));
      const wideIconsW = Math.max(...wideIcons.map((b) => b.rect.x + b.rect.w)) - Math.min(...wideIcons.map((b) => b.rect.x));
      const wideScroll = await readScroll(page);
      note('จอ 1920 (ข้อสังเกต)', `ตารางกว้าง ${px(wideScroll.wrapWidth)} · table style width "${wideScroll.tableStyleWidth}" · Order แสดง ${px(wideOrderTh)} ว่างเหลือ ${px(wide.contentW - wideIconsW)} · คิวแสดง ${px(wideScroll.cols[0]?.w ?? 0)}`);

      // ข้อ 1–3 วัดที่จอ 1366×768 (จอที่การ์ดอ้าง — ตารางกว้างใกล้ผลรวมคอลัมน์ ไม่ยืดมาก)
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.waitForTimeout(2_000);
      await page.mouse.move(700, 600);

      // ---------- ข้อ 1 คอลัมน์ Order ----------
      await startClip(page, 'item1');
      await soft('ข้อ 1 — คอลัมน์ Order กว้างพอดีไอคอน 5 ตัว (จอ 1366)', async () => {
        const cell = await orderCell();
        const fit = await measureCell(cell);
        const s = await readScroll(page);
        const idx = await colIndex('Order');
        const declared = s.declared[idx] ?? 0;
        const th = main.locator('thead th').filter({ visible: true }).filter({ hasText: /^Order$/ }).first();
        const thW = (await th.boundingBox())?.width ?? 0;
        const icons = fit.buttons.filter((b) => ORDER_LABELS.some((l) => b.label.startsWith(l)));
        const iconsW = Math.max(...icons.map((b) => b.rect.x + b.rect.w)) - Math.min(...icons.map((b) => b.rect.x));
        const padding = thW - fit.contentW;
        const spareDeclared = declared - padding - iconsW;
        const spare = fit.contentW - iconsW;
        note('ข้อ 1 ช่อง Order (จอ 1366)', `ความกว้างที่ระบบตั้ง (colgroup) ${px(declared)} · แสดงจริง ${px(thW)} · padding ${px(padding)} · ไอคอน ${icons.length} ตัวกว้างรวม ${px(iconsW)} · ที่ว่างตามค่าที่ตั้ง ${px(spareDeclared)} · ที่ว่างบนจอ ${px(spare)} · colgroup ${s.declared.join(',')}`);
        const rows: CompareRow[] = [
          { label: 'ความกว้างที่ระบบตั้ง (colgroup)', values: ['พอดีไอคอน 5 ตัว (เดิม 200 px)', `${px(declared)} (ไอคอน ${px(iconsW)} + padding ${px(padding)})`], same: declared > 0 && declared < 200 && spareDeclared >= -0.5 && spareDeclared < 24 },
          { label: 'ไอคอน Order ที่แสดง', values: ['5 ตัว (Lab · ยา · Imaging · หัตถการ · Consult)', `${icons.length} ตัว`], same: icons.length === 5 },
          { label: 'ไอคอนอยู่ในขอบช่องครบ', values: ['ครบ 5 ตัว', `${icons.filter((b) => b.inside && b.onTop).length} ตัว`], same: icons.length === 5 && icons.every((b) => b.inside && b.onTop) },
          { label: 'ที่ว่างเหลือในช่องบนจอ 1366', values: ['ไม่เหลือเยอะ (< 1 ไอคอน 24 px)', `${px(spare)} (ช่องแสดง ${px(thW)})`], same: spare < 24 },
          { label: 'จอ 1920 (ตารางยืดเต็มจอ)', values: ['-', `ช่องแสดง ${px(wideOrderTh)} · ว่าง ${px(wide.contentW - wideIconsW)}`], same: true, result: 'ข้อสังเกต' },
        ];
        await showCompareTable(page, `SBH-4239 ข้อ 1 คอลัมน์ Order (จอ 1366 · HN ${v.hn})`, ['Expected', 'จริง'], rows, { side: 'bottom' });
        await markEvidence(expected(th, `ตั้ง ${Math.round(declared)} px (เดิม 200)`), expected(cell, `ไอคอน ${icons.length} ตัว พอดีช่อง`));
        await holdForClip(page, 2_000); // รอบ 5 กรอบอยู่ในคลิปแค่ 1.1 วิ (Sub Agent ทัก)
        const failed = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]}`);
        expect(failed, 'Expected: คอลัมน์ Order พอดีไอคอน 5 ตัว').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ---------- ข้อ 2 คอลัมน์คิว ----------
      await startClip(page, 'item2');
      await soft(`ข้อ 2 — ปุ่มเรียกคิว + จบคิว (${queue}) อยู่ในช่องคิว (จอ 1366)`, async () => {
        await page.mouse.move(700, 600);
        const cell = await queueCell();
        const fit = await measureCell(cell);
        const s = await readScroll(page);
        const declared = s.declared[await colIndex('คิว')] ?? 0;
        const th = main.locator('thead th').filter({ visible: true }).first();
        const thW = (await th.boundingBox())?.width ?? 0;
        const call = fit.buttons.find((b) => b.label === `เรียกคิว ${queue}`);
        const done = fit.buttons.find((b) => b.label === `จบคิว ${queue}`);
        const wrapped = !!call && !!done && done.rect.y > call.rect.y + call.rect.h / 2;
        const need = call && done ? done.rect.x + done.rect.w - call.rect.x : 0;
        note('ข้อ 2 ช่องคิว (จอ 1366)', `ความกว้างที่ระบบตั้ง ${px(declared)} · แสดง ${px(thW)} · เนื้อหา ${px(fit.contentW)} · ปุ่มเรียกคิว ${call ? px(call.rect.w) : '-'} · ปุ่มจบคิว ${done ? px(done.rect.w) : '-'} · 2 ปุ่มใช้ ${px(need)} · ${wrapped ? 'ปุ่มจบคิวขึ้นบรรทัดใหม่' : 'อยู่บรรทัดเดียวกัน'}`);
        const rows: CompareRow[] = [
          { label: 'ความกว้างคอลัมน์คิว', values: ['พอสำหรับ 2 ปุ่ม (เดิม 76 px)', `ตั้ง ${px(declared)} · แสดง ${px(thW)}`], same: declared > 76 },
          { label: `ปุ่มเรียกคิว ${queue}`, values: ['แสดงในช่อง', call ? (call.inside && call.onTop ? 'แสดงในช่อง' : 'หลุดนอกช่อง / ถูกบัง') : 'ไม่พบ'], same: !!call && call.inside && call.onTop },
          { label: `ปุ่มจบคิว ${queue}`, values: ['แสดงในช่อง', done ? (done.inside && done.onTop ? 'แสดงในช่อง' : 'หลุดนอกช่อง / ถูกบัง') : 'ไม่พบ'], same: !!done && done.inside && done.onTop },
          { label: 'การวางปุ่ม', values: ['บรรทัดเดียว / ขึ้นบรรทัดใหม่ถ้าไม่พอ', wrapped ? 'จบคิวขึ้นบรรทัดใหม่' : `บรรทัดเดียวกัน (ใช้ ${px(need)} จาก ${px(fit.contentW)})`], same: true, result: 'ข้อมูล' },
        ];
        await showCompareTable(page, `SBH-4239 ข้อ 2 คอลัมน์คิว (จอ 1366 · HN ${v.hn} · คิว ${queue})`, ['Expected', 'จริง'], rows, { side: 'bottom' });
        await markEvidence(expected(cell, 'ปุ่มเรียกคิว + จบคิว อยู่ในช่อง'));
        // ภาพขยายช่องคิว + ช่องถัดไปของแถว (ปุ่มในภาพเต็มจอเล็ก)
        const box = await row().boundingBox();
        if (box) {
          const zoom = await page.screenshot({ clip: { x: 0, y: Math.max(0, box.y - 70), width: 700, height: box.height + 110 }, scale: 'css' });
          await test.info().attach('ขยาย — ข้อ 2 ช่องคิว', { body: zoom, contentType: 'image/png' });
          fs.mkdirSync(test.info().outputPath('evidence'), { recursive: true });
          fs.writeFileSync(test.info().outputPath('evidence', 'zz ขยาย ข้อ2.png'), zoom);
        }
        const failed = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]}`);
        expect(failed, 'Expected: ปุ่มเรียกคิวและจบคิวแสดงในช่องคิว').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ข้อ 2 เพิ่มเติม (อ่านอย่างเดียว): ทุกแถวในหน้าแรกของแท็บผู้ป่วยปัจจุบันที่มีปุ่มในช่องคิว
      if (IS_PROD) await startClip(page, 'private-item2-all');
      await soft('ข้อ 2 — ทุกแถวในแท็บที่มีปุ่มคิว: ปุ่มอยู่ในช่อง (จอ 1366)', async () => {
        await openList(false);
        const rowsAll = main.locator('tr.ant-table-row').filter({ visible: true });
        const n = await rowsAll.count();
        const results: { q: string; fit: CellFit; i: number }[] = [];
        // แถวใต้ขอบจอ 768: จุดกลางปุ่มอยู่นอกจอ elementFromPoint คืน null (รอบ 22:15 ติดธงปลอม 2 แถว) → เลื่อนแถวเข้าจอก่อนวัด
        for (let i = 0; i < n; i++) {
          await rowsAll.nth(i).scrollIntoViewIfNeeded();
          const fit = await measureCell(await erListCell(page, rowsAll.nth(i), 'คิว'));
          if (fit.buttons.length) results.push({ q: `${fit.text} (แถว ${i + 1})`, fit, i });
        }
        await hnSearchBox(page).scrollIntoViewIfNeeded(); // กลับขึ้นบนสุด ให้เห็นช่องค้นหา + หัวตาราง
        await page.mouse.move(700, 600);
        const bad = results.filter((r) => r.fit.buttons.some((b) => !b.inside || !b.onTop));
        const two = results.filter((r) => r.fit.buttons.length >= 2);
        const longest = results.map((r) => r.fit.text).sort((a, b) => b.length - a.length)[0] ?? '-';
        note('ข้อ 2 ทุกแถว', `แถวในหน้า ${n} · มีปุ่มคิว ${results.length} แถว (2 ปุ่ม ${two.length}) · เลขคิวยาวสุด "${longest}" · ปุ่มหลุด / ถูกบัง ${bad.length} แถว${bad.length ? `: ${bad.map((r) => `${r.q} ${r.fit.buttons.map((b) => `${b.label} inside=${b.inside} onTop=${b.onTop}`).join(' / ')}`).join(', ')}` : ''}`);
        const okTwo = two.filter((r) => !bad.includes(r)).length;
        if (IS_PROD) {
          // Prod: รายการมีผู้ป่วยจริง → วัดอย่างเดียว ไม่ถ่ายภาพ / ไม่ขึ้นตาราง (ช่วงนี้อยู่ในคลิป private ที่ไม่แนบ)
          expect(bad.map((r) => r.q), 'Expected: ทุกแถวปุ่มคิวอยู่ในช่อง').toEqual([]);
          return;
        }
        // รอบ 5 กรอบล้อมแค่หัวคอลัมน์ (Sub Agent ทัก) → กรอบเดียวรอบช่องคิวของทุกแถวที่เห็นบนจอ (td แรกของ tbody = คอลัมน์คิว) · ป้ายใต้กรอบ
        const firstCells = main.locator('tbody').filter({ visible: true }).first().locator('tr.ant-table-row td:first-child');
        const colBox = await firstCells.evaluateAll((tds) => {
          const rs = tds.map((td) => td.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < window.innerHeight);
          return rs.length ? { x: Math.min(...rs.map((r) => r.left)), y: Math.min(...rs.map((r) => r.top)), w: Math.max(...rs.map((r) => r.right)) - Math.min(...rs.map((r) => r.left)), h: Math.min(window.innerHeight - 4, Math.max(...rs.map((r) => r.bottom))) - Math.min(...rs.map((r) => r.top)) } : null;
        });
        if (colBox) {
          await page.evaluate((b) => {
            const d = document.createElement('div');
            d.id = 'sbh4239-colbox';
            Object.assign(d.style, { position: 'fixed', left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, pointerEvents: 'none', zIndex: '2147483000' });
            document.body.appendChild(d);
          }, colBox);
        }
        const colTarget = colBox ? page.locator('#sbh4239-colbox') : main.locator('thead th').filter({ visible: true }).first();
        await markEvidence(expected(colTarget, bad.length ? `อยู่ในช่องครบ · จริง: หลุด ${bad.length} แถว` : `${okTwo}/${two.length} แถว 2 ปุ่มอยู่ในช่อง`));
        await holdForClip(page, 1_500);
        await snapEvidence(page, 'ข้อ 2 ทุกแถว ก่อนขึ้นตาราง');
        await clearEvidenceMarks(page);
        await page.evaluate(() => document.getElementById('sbh4239-colbox')?.remove());
        await showCompareTable(page, 'SBH-4239 ข้อ 2 ทุกแถวในแท็บผู้ป่วยปัจจุบันใน ER (หน้าแรก · จอ 1366)', ['Expected', 'จริง'], [
          { label: 'แถวที่มีปุ่มในช่องคิว', values: ['-', `${results.length} แถว (มี 2 ปุ่ม ${two.length})`], same: true, result: 'ข้อมูล' },
          { label: 'เลขคิวยาวสุดที่เห็น', values: ['-', longest], same: true, result: 'ข้อมูล' },
          { label: 'แถวที่ปุ่มหลุดนอกช่อง / ถูกบัง', values: ['0', `${bad.length}`], same: bad.length === 0 },
        ], { side: 'bottom' });
        await snapEvidence(page, 'ข้อ 2 ทุกแถว ตารางเทียบ'); // checkStep ไม่ถ่ายภาพผ่านเมื่อขั้นมี snapEvidence แล้ว
        expect(bad.map((r) => r.q), 'Expected: ทุกแถวปุ่มคิวอยู่ในช่อง').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ---------- ข้อ 3 จอ 1366 ไม่มี scroll แนวนอน ----------
      await startClip(page, IS_PROD ? 'private-item3' : 'item3');
      await soft('ข้อ 3 — จอ 1366×768 คอลัมน์ default ไม่มี scroll แนวนอน', async () => {
        await openList(false);
        const s = await readScroll(page);
        // Prod: วัดทั้งตาราง (ผู้ป่วยจริง) แล้วกรองเหลือแถว AUTO ก่อนเริ่มคลิป / ถ่ายภาพ
        if (IS_PROD) {
          const rowsAll = await main.locator('tr.ant-table-row').filter({ visible: true }).count();
          note('ข้อ 3 Prod วัดทั้งตาราง (ไม่ถ่ายภาพ)', `แถวในหน้า ${rowsAll} · scrollWidth ${s.table.scroll} / clientWidth ${s.table.client}`);
          await openList(true);
          await startClip(page, 'item3');
          await page.waitForTimeout(800);
        }
        const named = s.cols.filter((c) => c.text);
        const headers = named.map((c) => c.text);
        // ความกว้างรวมที่ตารางตั้ง = style width ของ table (scroll.x) · col ของคอลัมน์ปุ่มตั้งค่าไม่มี style width (รอบ 22:15 ได้ NaN)
        const declaredSum = parseFloat(s.tableStyleWidth) || 0;
        const declaredNamed = s.declared.slice(0, named.length).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
        const last = named[named.length - 1];
        note('ข้อ 3 จอ 1366', `innerWidth ${s.page.inner} · ตารางกว้าง ${px(s.wrapWidth)} · table style width "${s.tableStyleWidth}" · colgroup ${s.declared.join(' + ')} = ${declaredSum} (13 คอลัมน์ข้อมูล ${declaredNamed} + คอลัมน์ปุ่มตั้งค่า ${declaredSum - declaredNamed}) · แสดง ${s.cols.map((c) => `${c.text || '⋮'} ${Math.round(c.w)}`).join(' · ')} · ${s.table.cls} scrollWidth ${s.table.scroll} / clientWidth ${s.table.client} · แถบ scroll sticky ${s.stickyBar ? 'มี' : 'ไม่มี'} · หน้าเลื่อนแนวนอน ${s.page.extra} px`);
        const rows: CompareRow[] = [
          { label: 'คอลัมน์ที่แสดง', values: ['default 13 คอลัมน์ (+ ปุ่มตั้งค่าคอลัมน์)', `${headers.length} คอลัมน์: ${headers.join(' · ')}`], same: JSON.stringify(headers) === JSON.stringify(DEFAULT_HEADERS) },
          { label: 'ความกว้างรวมที่ตารางตั้ง (table width)', values: ['ไม่เกิน 1,300 px', `${px(declaredSum)} (13 คอลัมน์ข้อมูล ${px(declaredNamed)} + ปุ่มตั้งค่าคอลัมน์ ${px(declaredSum - declaredNamed)})`], same: declaredSum > 0 && declaredSum <= 1300 },
          { label: 'ตารางเลื่อนแนวนอน', values: ['ไม่มี', s.table.extra > 1 || s.stickyBar ? `มี (เกิน ${s.table.extra} px)` : 'ไม่มี'], same: s.table.extra <= 1 && !s.stickyBar },
          { label: 'หน้าเลื่อนแนวนอน', values: ['ไม่มี', s.page.extra > 1 ? `มี (เกิน ${s.page.extra} px)` : 'ไม่มี'], same: s.page.extra <= 1 },
          { label: `คอลัมน์สุดท้าย (${last?.text ?? '-'}) เห็นครบ`, values: ['ครบ', last && last.right <= s.wrapRight + 0.5 ? 'ครบ' : 'เกินขอบ'], same: !!last && last.right <= s.wrapRight + 0.5 },
        ];
        const thead = main.locator('thead').filter({ visible: true }).first();
        const lastTh = main.locator('thead th').filter({ visible: true }).filter({ hasText: /^สถานะ$/ }).first();
        await markEvidence(expected(lastTh, 'คอลัมน์สุดท้ายเห็นครบ'), thead);
        await snapEvidence(page, 'ข้อ 3 จอ 1366 ตารางเต็ม');
        await clearEvidenceMarks(page);
        await showCompareTable(page, 'SBH-4239 ข้อ 3 จอ 1366×768 (คอลัมน์ default)', ['Expected', 'จริง'], rows, { side: 'bottom' });
        await snapEvidence(page, 'ข้อ 3 ตารางเทียบ');
        const failed = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]}`);
        expect(failed, 'Expected: จอ 1366 ไม่มี scroll แนวนอน').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ---------- ข้อ 4 จบคิว (จอ 1366) ----------
      await startClip(page, 'item4');
      await soft(`ข้อ 4 — กดจบคิว ${queue} แล้วแถวขึ้น "จบคิวแล้ว" ไม่มีปุ่มจบคิว`, async () => {
        await openList();
        const btn = await completeBtn();
        await checkStep(page, `ข้อ 4 ก่อนกด — จบคิว ${queue}`, async () => {
          await markEvidence(clicked(btn, `จบคิว ${queue}`));
        });
        await clearEvidenceMarks(page);
        const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/er/encounters/${v.en}/queue-complete`), { timeout: 30_000 });
        await btn.click();
        expect((await res).ok(), `จบคิว ${queue}`).toBeTruthy();
        const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: 'จบคิวแล้ว' }).first();
        await toast.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => undefined);
        await toast.hover({ trial: true, timeout: 3_000 }).catch(() => undefined);
        const cell = await queueCell();
        await expect(cell).toContainText('จบคิวแล้ว', { timeout: 30_000 });
        const fit = await measureCell(cell);
        note('ข้อ 4 ช่องคิวหลังจบคิว', `"${fit.text}" · ปุ่มในช่อง ${fit.buttons.length}`);
        const marks = [expected(cell, fit.buttons.length ? `ไม่มีปุ่ม · จริง: มี ${fit.buttons.length} ปุ่ม` : 'จบคิวแล้ว ไม่มีปุ่มจบคิว')];
        if (await toast.isVisible().catch(() => false)) marks.unshift(alerted(toast));
        await markEvidence(...marks);
        expect(fit.text).toContain('จบคิวแล้ว');
        expect(fit.buttons.map((b) => b.label), 'Expected: แถวที่จบคิวแล้วไม่มีปุ่มจบคิว').toEqual([]);
      });
      await clearEvidenceMarks(page);
      await page.setViewportSize({ width: 1920, height: 1080 });
      await startClip(page, 'after');
      note('คำสั่งเขียนข้อมูลระหว่างเทส (ไม่นับ graphql)', writes.filter((w) => !/graphql|\/(contributions|drafts?)\b/.test(w)).join(' · ') || '(ไม่มี)');
      finish();
    },
  );
});
