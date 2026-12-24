import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, expected, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { gotoPharmacy } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-1304 [Pharmacy] Med History เทียบยาปัจจุบัน — ประวัติใบยาแบบเดิม (v1 · ปุ่มสลับ "Med compare v2" ปิด)
// EXE SBH-5479 · HPY SBH-5481 (TC-001–011) · UHP SBH-5483 (TC-012) · EDG SBH-5485 (TC-013–015)
// รันบน SBH Dev (ผู้ใช้สั่ง 23 ธ.ค. 2026) · บัญชี Super_User · อ่านอย่างเดียว · คลิปแยกต่อ TC (R61)
//   ผู้ป่วย ก. = HN 6904553 (ใบยาจ่ายแล้ว 29 ต.ค. / 15 ธ.ค. + Order รอยืนยัน มียา A และ C)
//   ผู้ป่วย N / ข. / ค. = AUTO ใหม่จาก mock-data/_prep-1304.spec.ts → .cache/1304/state.json
//     N = ยา A มีหมายเหตุ (TC-008) · ข. = เคยได้ ASPIRIN ไม่เคยได้ A (TC-013) · ค. = ยังไม่เคยมีใบยา (TC-014)
// TC-015 (เก่ากว่า 1 ปี) ไม่รัน — SBH Dev ไม่มีใบยาที่เก่ากว่า 1 ปี (เก่าสุด 24 ธ.ค. 2025)
// รัน: npx playwright test -c playwright.sbh-dev.config.ts SBH-1304 --headed --no-deps --project=chrome

const STATE = path.join(__dirname, '..', '..', '..', '.cache', '1304', 'state.json');
type Who = { hn: string; vn: string; en: string; rx: { id: string }[] };
const state = (): { n2?: Who; b?: Who; c?: Who } => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const HN_A = '6904553';
const A = { code: 'MED0000619', name: 'PARACETAMOL 500 MG TABLET' };
const C = { code: 'MED0001637', name: 'CLOPIDOGREL 75 MG TABLET (R)' };
const ASP = 'MED0000489';
const REMARK = 'ทดสอบหมายเหตุ SBH-1304 สังเกตอาการแพ้';
const ISSUE: Record<string, string> = Object.fromEntries(
  ['5487', '5489', '5491', '5493', '5495', '5496', '5499', '5501', '5503', '5505', '5506', '5508', '5510', '5512', '5514'].map((n, i) => [String(i + 1).padStart(3, '0'), `SBH-${n}`]),
);
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const PARENTS = ['SBH-1304', 'SBH-5479'];
const ONLY = (process.env.SBH1304_ONLY ?? '').split(',').filter(Boolean);
const run = (tc: string) => !ONLY.length || ONLY.includes(tc);

type ApiRx = { id: string; no: string; createdAt: string; vn: string; codes: string[] };
type ApiDetail = { items: { code: string; name: string; qty: string; unit: string; usage: string; by: string }[] };
type Card = { no: string; date: string; vn: string; en: string; text: string };

const main = (page: Page) => page.getByRole('main');
const panel = (page: Page) => main(page).locator('[class*="_prescription-history-container"]').filter({ visible: true }).first();
const cards = (page: Page) => panel(page).locator('button[class*="_prescription-card"]');
const card = (page: Page, no: string) => cards(page).filter({ hasText: `เลขที่ใบยา: ${no}` }).first();
const detail = (page: Page) => panel(page).locator('[class*="_prescription-table-wrapper"]').first();
const sw = (page: Page) => panel(page).getByRole('switch', { name: 'Med compare v2' });
const drugFilter = (page: Page) => panel(page).locator('.ant-select[aria-label="ค้นหาด้วยชื่อยา"], [aria-label="ค้นหาด้วยชื่อยา"]').first().locator('xpath=ancestor-or-self::div[contains(concat(" ",@class," ")," ant-select ")][1]');
const filterText = async (page: Page) => (await drugFilter(page).innerText()).replace(/\s+/g, ' ').trim();
const banner = (page: Page) => panel(page).getByText(/กำลังแสดงใบยาทั้งหมดที่มี/).first();
const drugLink = (page: Page, code: string) => main(page).locator('button[class*="medication-history-link"]').filter({ hasText: new RegExp(`\\[${code}\\]`, 'i') }).first();

async function readCards(page: Page): Promise<Card[]> {
  const texts = await cards(page).allInnerTexts();
  return texts.map((t) => {
    const text = t.replace(/\s+/g, ' ').trim();
    return {
      no: text.match(/เลขที่ใบยา:\s*(\d+)/)?.[1] ?? '',
      date: text.match(/\d\d\/\d\d\/\d{4}/)?.[0] ?? '',
      vn: text.match(/VN:\s*(\S+)/)?.[1] ?? '',
      en: text.match(/EN:\s*(\S+)/)?.[1] ?? '',
      text,
    };
  });
}

/** ใบยาที่จ่ายแล้วทั้งหมดของผู้ป่วย จาก API ของแผง v2 (คนละเส้นทางกับหน้า v1 ที่กำลังทดสอบ) */
async function apiRx(page: Page, auth: () => string, hn: string): Promise<ApiRx[]> {
  const res = await page.request.get(`/cortex-api/prescriptions/medication-compare?hn=${hn}&includeLinkedHns=true&page=1&perPage=20`, { headers: { authorization: auth() } });
  expect(res.status(), 'GET ใบยาของผู้ป่วย').toBe(200);
  const b = await res.json();
  return ((b.prescriptions ?? b.data?.prescriptions ?? []) as { id?: string; prescriptionId?: string; createdAt?: string; date?: string; vn?: string; items?: { productCode: string }[] }[]).map((p) => {
    const id = String(p.id ?? p.prescriptionId);
    return { id, no: id.split('-').pop() ?? id, createdAt: String(p.createdAt ?? p.date ?? ''), vn: String(p.vn ?? ''), codes: (p.items ?? []).map((i) => i.productCode) };
  });
}
async function apiDetail(page: Page, auth: () => string, id: string): Promise<ApiDetail> {
  const res = await page.request.get(`/cortex-api/prescriptions/${id}`, { headers: { authorization: auth() } });
  expect(res.status(), `GET ใบยา ${id}`).toBe(200);
  const b = (await res.json()) as { medications: { productCode: string; medicationItemName: string; dispenseAmount: { dispenseAmount: number; dispenseUnit: string }; overallDirectionDescription: string; orderedBy: { display: string } }[] };
  return { items: b.medications.map((m) => ({ code: m.productCode, name: m.medicationItemName, qty: String(m.dispenseAmount?.dispenseAmount ?? ''), unit: m.dispenseAmount?.dispenseUnit ?? '', usage: m.overallDirectionDescription ?? '', by: m.orderedBy?.display ?? '' })) };
}

/** แถวของตารางรายละเอียด v1 เป็น object ตามชื่อหัวคอลัมน์ */
async function readDetail(page: Page): Promise<Record<string, string>[]> {
  return detail(page).evaluate((root) => {
    const heads = Array.from(root.querySelectorAll('thead th')).map((e) => (e.textContent ?? '').trim());
    return Array.from(root.querySelectorAll('tbody tr.ant-table-row')).map((tr) =>
      Object.fromEntries(Array.from(tr.querySelectorAll('td')).map((td, i) => [heads[i] ?? String(i), (td.textContent ?? '').trim()])),
    );
  });
}
/** สีพื้นของข้อความชื่อยาในแถว (ตัวเอง / ลูก) — ไฮไลต์เหลือง = มีสีที่ไม่ใช่ขาว / โปร่งใส */
async function highlightOf(row: Locator): Promise<string> {
  return row.locator('td').first().evaluate((td) => {
    for (const el of [td, ...Array.from(td.querySelectorAll('*'))]) {
      const bg = getComputedStyle(el).backgroundColor;
      const [r, g, b, a = 1] = (bg.match(/[\d.]+/g) ?? []).map(Number);
      if (a > 0 && r >= 230 && g >= 190 && r - b >= 8) return bg;
    }
    return '';
  });
}
const column = (page: Page, head: string) =>
  detail(page).evaluate((root, h) => Array.from(root.querySelectorAll('thead th')).findIndex((e) => (e.textContent ?? '').trim() === h), head);
/** ช่องของแถวยา + คอลัมน์ เลื่อนมากลางตาราง (ตารางกว้างเกินแผง) */
async function cell(page: Page, drug: string, head: string): Promise<Locator> {
  const td = detail(page).locator('tbody tr.ant-table-row').filter({ hasText: drug }).first().locator('td').nth(await column(page, head));
  await td.evaluate((e) => e.scrollIntoView({ block: 'nearest', inline: 'center' }));
  await page.waitForTimeout(800);
  return td;
}
const scrollDetail = async (page: Page, to: 'left' | 'right') => {
  await detail(page).locator('.ant-table-content, .ant-table-body').first().evaluate((e, dir) => e.scrollTo(dir === 'right' ? e.scrollWidth : 0, 0), to);
  await page.waitForTimeout(800);
};

/** ห้องยา > Order รอยืนยัน > ผู้ป่วย > หน้ารับออเดอร์ (แท็บสร้างใบยา) — Visit เปิดวันก่อน จึงถอยวันเริ่ม 10 วัน */
async function widenDate(page: Page) {
  const d = new Date(Date.now() - 10 * 86_400_000);
  const from = `${d.getFullYear() + 543}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const start = main(page).locator('.ant-picker-range input').first();
  // หน้าห้องยาเติมช่วงวันที่ = วันนี้ หลังโหลดเสร็จ — กรอกเร็วไปจะถูกทับ จึงรอแล้วยืนยันค่าในช่อง
  await expect(async () => {
    await page.waitForTimeout(3_000);
    await start.click();
    await start.fill(from);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1_500);
    await expect(start).toHaveValue(from, { timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
}
async function openCreatePage(page: Page, hn: string) {
  await gotoPharmacy(page);
  await widenDate(page);
  await main(page).getByPlaceholder('ค้นหา VN, HN').first().fill(hn);
  await page.keyboard.press('Enter');
  const row = main(page).getByRole('row').filter({ hasText: `HN ${hn}` }).first();
  await expect(row, `ผู้ป่วย HN ${hn} ต้องอยู่ใน Order รอยืนยัน`).toBeVisible({ timeout: 90_000 });
  // กดตอนรายการยังโหลดอยู่ หน้าไม่เปลี่ยน — กดซ้ำจนเข้าหน้ารับออเดอร์
  await expect(async () => {
    await page.waitForTimeout(1_500);
    if (!/pharmacyCreatePrescription/.test(page.url())) await row.locator('td').nth(4).click();
    await page.waitForURL(/pharmacyCreatePrescription/, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await waitCreatePage(page);
}
async function waitCreatePage(page: Page) {
  const btn = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
  for (let i = 0; i < 2 && !(await btn.waitFor({ timeout: 60_000 }).then(() => true, () => false)); i++) await page.reload();
  await expect(btn).toBeVisible({ timeout: 90_000 });
  await expect(drugLink(page, A.code)).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
}
/** โหลดหน้ารับออเดอร์ใหม่โดยตัดสถานะแผงประวัติใบยาใน URL (prescriptionHistory*) */
let gaps = 0;
/** ตัดช่วงโหลดหน้าออกจากคลิปของ TC ก่อนหน้า */
const gap = (page: Page) => startClip(page, `gap-${++gaps}`);
async function freshPage(page: Page) {
  await clearEvidenceMarks(page);
  await gap(page);
  const u = new URL(page.url());
  for (const k of [...u.searchParams.keys()]) if (k.startsWith('prescriptionHistory')) u.searchParams.delete(k);
  await page.goto(u.toString());
  await waitCreatePage(page);
  await expect(panel(page)).toHaveCount(0);
}
async function settle(page: Page) {
  await page.waitForTimeout(3_000);
  await expect(panel(page).locator('.ant-skeleton-active, .ant-spin-spinning')).toHaveCount(0, { timeout: 45_000 });
  await page.waitForTimeout(1_000);
}
async function clickDrug(page: Page, code: string) {
  await drugLink(page, code).click();
  // เลื่อนเมาส์ออกจากชื่อยา กัน tooltip "ดูประวัติใบยาที่มี …" ค้างในภาพ
  await page.mouse.move(1400, 620);
  await expect(panel(page)).toBeVisible({ timeout: 30_000 });
  await settle(page);
  // ทุก TC ของการ์ดนี้ทดสอบแบบเดิม (v1) — ปุ่มสลับ v2 ต้องปิด
  if (await sw(page).count()) await expect(sw(page)).toHaveAttribute('aria-checked', 'false');
}
const row = (label: string, screen: string, ref: string, same = screen === ref): CompareRow => ({ label, values: [screen, ref], same });
const num = (s: string) => Number(s.replace(/,/g, ''));
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

test.describe('SBH-1304 Med History เทียบยาปัจจุบัน (ประวัติใบยา v1) — SBH Dev', () => {
  test.beforeEach(() => test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev'));

  test(
    'ผู้ป่วย ก.: TC-001–007 · 009–012',
    { tag: ['@SBH-1304', '@SBH-1304-A', ...['001', '002', '003', '004', '005', '006', '007', '009', '010', '011', '012'].map((t) => `@${ISSUE[t]}`)], annotation: PARENTS.map(linear) },
    async ({ page }) => {
      test.setTimeout(2_400_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      note('ผู้ป่วย', `ผู้ป่วย ก. HN ${HN_A}`);

      await startClip(page, 'เตรียม');
      await openCreatePage(page, HN_A);
      const all = await apiRx(page, auth, HN_A);
      const withA = all.filter((r) => r.codes.includes(A.code));
      const withoutA = all.filter((r) => !r.codes.includes(A.code));
      const withC = all.filter((r) => r.codes.includes(C.code));
      note('ข้อมูลอ้างอิง', `ใบยาจ่ายแล้ว ${all.length} ใบ · มียา A ${withA.length} · มียา C ${withC.length} · ไม่มียา A ${withoutA.map((r) => r.no).join(', ')}`);
      const nos = (list: { no: string }[]) => list.map((r) => r.no).sort().join(', ');

      if (run('001')) {
        await freshPage(page);
        await startClip(page, 'TC-001');
        await soft(`TC-001 (${ISSUE['001']}) คลิกยา A แล้วเปิดหน้าประวัติใบยาด้านซ้าย`, async () => {
          await markEvidence(clicked(drugLink(page, A.code), 'ยา A ในรายการยาปัจจุบัน'));
          await snapEvidence(page, 'ก่อนกด — ยังไม่เปิดประวัติใบยา');
          await clearEvidenceMarks(page);
          await clickDrug(page, A.code);
          const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'ประวัติใบยา' }).first();
          const create = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'สร้างใบยา' }).first();
          await expect(tab).toBeVisible();
          await expect(create).toBeVisible();
          const [l, r, p] = [await tab.boundingBox(), await create.boundingBox(), await panel(page).boundingBox()];
          expect(l!.x, 'ประวัติใบยาอยู่ซ้ายของสร้างใบยา').toBeLessThan(r!.x);
          expect(p!.x + p!.width, 'แผงประวัติใบยาอยู่ครึ่งซ้าย').toBeLessThan(1_100);
          await markEvidence(expected(tab, 'เปิดครึ่งซ้าย'), expected(create, 'สร้างใบยายังอยู่ด้านขวา'));
        });
      } else await clickDrug(page, A.code);

      if (run('002')) {
        await freshPage(page);
        await startClip(page, 'TC-002');
        await soft(`TC-002 (${ISSUE['002']}) ค้นหายา A ให้อัตโนมัติ`, async () => {
          await clickDrug(page, A.code);
          const list = await readCards(page);
          await showCompareTable(page, 'ใบยาที่แสดง เทียบกับใบยาที่จ่ายแล้วที่มียา A (API)', ['หน้าจอ', 'API'], [
            row('ช่องค้นหาด้วยชื่อยา', await filterText(page), A.name),
            row('เลขที่ใบยาที่แสดง', nos(list), nos(withA)),
          ], { side: 'bottom' });
          expect(await filterText(page)).toBe(A.name);
          expect(nos(list)).toBe(nos(withA));
          await markEvidence(expected(drugFilter(page), 'ใส่ชื่อยา A ให้เอง'), expected(banner(page), 'ไม่ได้พิมพ์ค้นหาเอง'));
        });
        await hideCompareTable(page);
      }

      if (run('003')) {
        await freshPage(page);
        await startClip(page, 'TC-003');
        await soft(`TC-003 (${ISSUE['003']}) เรียงตาม Visit ล่าสุดไปเก่าสุด`, async () => {
          await clickDrug(page, A.code);
          const list = await readCards(page);
          const byTime = [...withA].sort((x, y) => Date.parse(y.createdAt.replace(' ', 'T')) - Date.parse(x.createdAt.replace(' ', 'T')));
          await showCompareTable(page, 'ลำดับใบยาบนจอ เทียบเวลาที่สร้างใบยาจากใหม่ไปเก่า (API)', ['หน้าจอ (บนลงล่าง)', 'เรียงจากใหม่สุด'], [
            row('เลขที่ใบยา', list.map((c) => c.no).join(' → '), byTime.map((r) => r.no).join(' → ')),
            row('Visit', [...new Set(list.map((c) => c.vn))].join(' → '), [...new Set(byTime.map((r) => r.vn))].join(' → ')),
          ], { side: 'right', width: '46%' });
          expect(list.map((c) => c.no)).toEqual(byTime.map((r) => r.no));
          await markEvidence(expected(card(page, list[0].no), `บนสุด ${list[0].date}`));
          await snapEvidence(page, 'บนสุด — Visit ล่าสุด');
          await clearEvidenceMarks(page);
          const last = list[list.length - 1];
          await card(page, last.no).scrollIntoViewIfNeeded();
          await page.waitForTimeout(800);
          await markEvidence(expected(card(page, last.no), `ล่างสุด ${last.date}`));
        });
        await hideCompareTable(page);
      }

      if (run('004')) {
        await freshPage(page);
        await startClip(page, 'TC-004');
        await soft(`TC-004 (${ISSUE['004']}) คลิกยา C โดยไม่ปิดประวัติใบยา — ค้นหาใหม่ตามยาที่เลือก`, async () => {
          await clickDrug(page, A.code);
          await panel(page).evaluate((e) => e.setAttribute('data-qa-same-panel', '1'));
          await markEvidence(clicked(drugLink(page, C.code), 'ยา C'), expected(drugFilter(page), 'ตอนนี้เป็นยา A'));
          await snapEvidence(page, 'ก่อนกด — ค้นหายา A อยู่');
          await clearEvidenceMarks(page);
          await clickDrug(page, C.code);
          expect(await filterText(page)).toBe(C.name);
          await expect(panel(page), 'หน้าประวัติใบยาไม่ถูกปิดแล้วเปิดใหม่').toHaveAttribute('data-qa-same-panel', '1');
          const list = await readCards(page);
          await showCompareTable(page, 'ใบยาที่แสดง เทียบกับใบยาที่มียา C (API)', ['หน้าจอ', 'API'], [
            row('ช่องค้นหาด้วยชื่อยา', await filterText(page), C.name),
            row('เลขที่ใบยาที่แสดง', nos(list), nos(withC)),
          ], { side: 'bottom' });
          expect(nos(list)).toBe(nos(withC));
          await hideCompareTable(page);
          await markEvidence(expected(drugFilter(page), 'เปลี่ยนเป็นยา C'), expected(panel(page).locator('[class*="_prescription-list-wrapper"]').first(), 'รายการเป็นใบยาที่มียา C'));
        });
        await hideCompareTable(page);
      }

      if (run('005')) {
        await freshPage(page);
        await startClip(page, 'TC-005');
        await soft(`TC-005 (${ISSUE['005']}) เปลี่ยน Visit แล้วแสดงรายละเอียดของ Visit ที่เลือก`, async () => {
          await clickDrug(page, A.code);
          const list = await readCards(page);
          const first = list[0];
          const other = list.find((c) => c.vn !== first.vn)!;
          expect(other, 'ต้องมีใบยาของ Visit อื่น').toBeTruthy();
          await markEvidence(expected(detail(page).locator('tbody tr.ant-table-row').first().locator('td').first(), `เดิม ${first.date}`), clicked(card(page, other.no), 'ใบยาของ Visit อื่น'));
          await snapEvidence(page, 'ก่อนกด — รายละเอียด Visit ล่าสุด');
          await clearEvidenceMarks(page);
          await card(page, other.no).click();
          await settle(page);
          const ref = await apiDetail(page, auth, all.find((r) => r.no === other.no && r.vn === other.vn)!.id);
          const shown = await readDetail(page);
          const headText = flat(await panel(page).locator('[class*="_prescription-section"]').first().innerText().catch(() => panel(page).innerText()));
          expect(headText).toContain(other.date);
          expect(headText).toContain(other.en);
          const api = await (await page.request.get(`/cortex-api/prescriptions/${all.find((r) => r.no === other.no && r.vn === other.vn)!.id}`, { headers: { authorization: auth() } })).json();
          const apiDay = new Date(api.prescription.createdAt.replace(' ', 'T')).toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Bangkok' });
          const apiEn = String(api.medications[0].en?.en ?? '');
          await showCompareTable(page, `ใบยา ${other.no} (${other.vn}) บนจอ เทียบ API`, ['หน้าจอ', 'ใบยาจริง (API)'], [
            row('วันที่ / EN', `${other.date} · ${other.en}`, `${apiDay} · ${apiEn}`),
            row('ยา', shown.map((r) => r['ยา/เวชภัณฑ์']).join(' · '), ref.items.map((i) => i.name).join(' · ')),
            row('วิธีใช้', shown.map((r) => r['วิธีใช้']).join(' · '), ref.items.map((i) => i.usage).join(' · ')),
          ], { side: 'right', width: '48%' });
          expect(`${other.date} · ${other.en}`).toBe(`${apiDay} · ${apiEn}`);
          expect(shown.map((r) => r['ยา/เวชภัณฑ์'])).toEqual(ref.items.map((i) => i.name));
          expect(shown.map((r) => flat(r['วิธีใช้']))).toEqual(ref.items.map((i) => flat(i.usage)));
          await snapEvidence(page, 'หลังกด — เทียบกับใบยาจริง');
          await hideCompareTable(page);
          await clearEvidenceMarks(page);
          const head = panel(page).getByText(other.en, { exact: true }).last();
          await markEvidence(expected(head, `${other.date} ${other.en}`), expected(detail(page).locator('tbody tr.ant-table-row').first().locator('td').first(), 'ยาของ Visit นี้'));
          await snapEvidence(page, 'หัวรายละเอียดของ Visit ที่เลือก');
          await clearEvidenceMarks(page);
          await card(page, other.no).scrollIntoViewIfNeeded();
          await page.waitForTimeout(800);
          await markEvidence(expected(card(page, other.no), 'Visit ที่เลือก'));
        });
        await hideCompareTable(page);
      }

      if (run('007') || run('009')) {
        await freshPage(page);
      }
      if (run('007')) {
        await startClip(page, 'TC-007');
        await soft(`TC-007 (${ISSUE['007']}) ชื่อยา วิธีใช้ จำนวน ผู้สั่ง ตรงกับใบยาจริง`, async () => {
          await clickDrug(page, A.code);
          const list = await readCards(page);
          const pick = list[0];
          await card(page, pick.no).click();
          await settle(page);
          const ref = (await apiDetail(page, auth, all.find((r) => r.no === pick.no && r.vn === pick.vn)!.id)).items.find((i) => i.code === A.code)!;
          const shown = (await readDetail(page)).find((r) => r['ยา/เวชภัณฑ์'] === A.name)!;
          expect(shown, 'ต้องมีแถวยา A').toBeTruthy();
          await showCompareTable(page, `ยา A ในใบยา ${pick.no} บนจอ เทียบใบยาจริง`, ['หน้าจอ', 'ใบยาจริง (API)'], [
            row('ชื่อยา', shown['ยา/เวชภัณฑ์'], ref.name),
            row('วิธีใช้', flat(shown['วิธีใช้']), flat(ref.usage)),
            row('จำนวน', `${shown['จำนวน']} ${shown['หน่วย']}`, `${ref.qty} ${ref.unit}`, num(shown['จำนวน']) === num(ref.qty)),
            row('ผู้สั่ง', shown['ผู้สั่ง'], ref.by),
          ], { side: 'bottom' });
          expect.soft(flat(shown['วิธีใช้']), 'วิธีใช้').toBe(flat(ref.usage));
          expect.soft(num(shown['จำนวน']), 'จำนวน').toBe(num(ref.qty));
          expect.soft(shown['ผู้สั่ง'], 'ผู้สั่ง').toBe(ref.by);
          await snapEvidence(page, 'เทียบกับข้อมูลใบยาจริง');
          await holdForClip(page, 2_500);
          await hideCompareTable(page);
          const aRow = detail(page).locator('tbody tr.ant-table-row').filter({ hasText: A.name }).first();
          await markEvidence(expected(aRow.locator('td').first(), 'ชื่อยา'));
          await snapEvidence(page, 'แถวยา A — ชื่อยา');
          await clearEvidenceMarks(page);
          const usage = await cell(page, A.name, 'วิธีใช้');
          await markEvidence(expected(usage, 'วิธีใช้'));
          await snapEvidence(page, 'แถวยา A — วิธีใช้');
          await clearEvidenceMarks(page);
          const by = await cell(page, A.name, 'ผู้สั่ง');
          const qty = aRow.locator('td').nth(await column(page, 'จำนวน'));
          await markEvidence(expected(qty, 'จำนวน'), expected(by, 'ผู้สั่ง'));
          await snapEvidence(page, 'แถวยา A — จำนวน ผู้สั่ง');
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }

      if (run('009')) {
        await freshPage(page);
        await startClip(page, 'TC-009');
        await soft(`TC-009 (${ISSUE['009']}) ไฮไลต์เฉพาะชื่อยา A`, async () => {
          await clickDrug(page, A.code);
          const list = await readCards(page);
          const pick = list.find((c) => all.find((r) => r.no === c.no && r.vn === c.vn)!.codes.includes(ASP))!;
          await card(page, pick.no).click();
          await settle(page);
          const rows = detail(page).locator('tbody tr.ant-table-row');
          const aRow = rows.filter({ hasText: A.name }).first();
          const others = rows.filter({ hasNotText: A.name });
          await expect(aRow).toBeVisible();
          expect(await others.count(), 'ใบยานี้ต้องมียาอื่นด้วย').toBeGreaterThan(0);
          const hiA = await highlightOf(aRow);
          const hiOthers: string[] = [];
          for (let i = 0; i < (await others.count()); i++) hiOthers.push(await highlightOf(others.nth(i)));
          expect(hiA, 'ยา A ถูกไฮไลต์').not.toBe('');
          expect(hiOthers.filter(Boolean), 'ยาอื่นไม่ถูกไฮไลต์').toEqual([]);
          await markEvidence(expected(aRow.locator('td').first(), 'ยา A ไฮไลต์'), expected(others.first().locator('td').first(), 'ยาอื่นไม่ไฮไลต์'));
        });
      }

      if (run('011')) {
        await freshPage(page);
        await startClip(page, 'TC-011');
        await soft(`TC-011 (${ISSUE['011']}) กดแสดงรายการใบยาทั้งหมด — ล้างการค้นหายา`, async () => {
          await clickDrug(page, A.code);
          const btn = panel(page).getByText('แสดงรายการใบยาทั้งหมด', { exact: true });
          await markEvidence(clicked(btn, 'แสดงรายการใบยาทั้งหมด'), expected(drugFilter(page), 'ค้นหายา A อยู่'));
          await snapEvidence(page, 'ก่อนกด — ค้นหายา A');
          await clearEvidenceMarks(page);
          await btn.click();
          await settle(page);
          await expect(banner(page)).toHaveCount(0);
          const list = await readCards(page);
          expect(await filterText(page), 'ช่องค้นหาด้วยชื่อยาว่าง').not.toContain(A.name);
          for (const r of withoutA) expect(list.map((c) => c.no), `ใบยา ${r.no} กลับมาแสดง`).toContain(r.no);
          await markEvidence(expected(drugFilter(page), 'ช่องค้นหาว่าง'));
          await snapEvidence(page, 'หลังกด — ช่องค้นหาว่าง');
          await clearEvidenceMarks(page);
          await card(page, withoutA[withoutA.length - 1].no).evaluate((e) => e.scrollIntoView({ block: 'center' }));
          await card(page, withoutA[0].no).scrollIntoViewIfNeeded();
          await page.waitForTimeout(800);
          await markEvidence(...withoutA.map((r) => expected(card(page, r.no), `${r.no} ไม่มียา A กลับมาแสดง`)));
        });
      }

      if (run('012')) {
        await freshPage(page);
        await startClip(page, 'TC-012');
        await soft(`TC-012 (${ISSUE['012']}) ใบยาที่ไม่มียา A ไม่แสดง`, async () => {
          await clickDrug(page, A.code);
          const list = await readCards(page);
          await showCompareTable(page, 'ใบยาที่ไม่มียา A ต้องไม่อยู่ในรายการ', ['หน้าจอ', 'ที่ต้องการ'], [
            row(`ใบยาไม่มียา A (${withoutA.map((r) => r.no).join(', ')}) ที่พบในรายการ`, withoutA.filter((r) => list.some((c) => c.no === r.no)).map((r) => r.no).join(', ') || 'ไม่พบ', 'ไม่พบ'),
            row('จำนวนใบในรายการ', String(list.length), String(withA.length)),
          ], { side: 'bottom' });
          for (const r of withoutA) expect(list.map((c) => c.no)).not.toContain(r.no);
          expect(list.length).toBe(withA.length);
          await markEvidence(expected(panel(page).locator('[class*="_prescription-list-wrapper"]').first(), 'มีเฉพาะใบยาที่มียา A'));
        });
        await hideCompareTable(page);
      }

      if (run('006')) {
        await clearEvidenceMarks(page);
        await gap(page);
        await page.goto(`/cortex/next/patients/${HN_A}?fromApp=opd&preset=opdV2`);
        const menu = page.locator('li.ant-menu-item').filter({ hasText: /^ประวัติใบยา$/ }).first();
        await expect(menu).toBeVisible({ timeout: 90_000 });
        await page.waitForTimeout(6_000);
        await startClip(page, 'TC-006');
        await soft(`TC-006 (${ISSUE['006']}) ค้นหายาด้วยช่องค้นหาในหน้าประวัติใบยา`, async () => {
          await menu.hover();
          await page.waitForTimeout(1_000);
          await markEvidence(clicked(menu, 'เมนู ประวัติใบยา'));
          await snapEvidence(page, 'ก่อนกด — เมนูประวัติใบยา');
          await clearEvidenceMarks(page);
          await menu.click();
          // เมนูซ้ายกางค้างทับแผง — คลิกที่ว่างบนแถบแท็บให้หุบ
          await page.mouse.click(700, 168);
          await page.mouse.move(1400, 620);
          await expect.poll(async () => (await menu.boundingBox())?.width ?? 0, { message: 'เมนูซ้ายหุบแล้ว', timeout: 15_000 }).toBeLessThan(80);
          await expect(panel(page)).toBeVisible({ timeout: 90_000 });
          await settle(page);
          expect(await filterText(page), 'เปิดจากเมนู ช่องค้นหายาต้องว่าง').not.toContain(A.name);
          if (await sw(page).count()) await expect(sw(page)).toHaveAttribute('aria-checked', 'false');
          await markEvidence(clicked(drugFilter(page), 'ช่องค้นหาด้วยชื่อยา'));
          await snapEvidence(page, 'ก่อนกด — ยังไม่ค้นหา');
          await clearEvidenceMarks(page);
          await drugFilter(page).click();
          await page.keyboard.type('PARACETAMOL');
          const opt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: A.name }).first();
          await expect(opt).toBeVisible({ timeout: 30_000 });
          await markEvidence(clicked(opt, 'เลือกยา A'));
          await snapEvidence(page, 'ก่อนกด — เลือกยา A จากรายการ');
          await clearEvidenceMarks(page);
          await opt.click();
          await page.mouse.move(1400, 620);
          await settle(page);
          const list = await readCards(page);
          await showCompareTable(page, 'ใบยาที่แสดง เทียบกับใบยาที่มียา A (API)', ['หน้าจอ', 'API'], [row('เลขที่ใบยาที่แสดง', nos(list), nos(withA))], { side: 'bottom' });
          expect(nos(list)).toBe(nos(withA));
          await snapEvidence(page, 'เทียบกับข้อมูลใบยาจริง');
          await holdForClip(page, 2_500);
          await hideCompareTable(page);
          await markEvidence(expected(drugFilter(page), 'ค้นหายา A'), expected(card(page, list[0].no), 'ใบยาที่มียา A'));
        });
        await hideCompareTable(page);
      }

      if (run('010')) {
        await clearEvidenceMarks(page);
        await gotoPharmacy(page);
        await main(page).getByRole('tab', { name: /ใบยาจ่ายแล้ว/ }).click();
        await widenDate(page);
        await main(page).getByPlaceholder('ค้นหา VN, HN').first().fill(HN_A);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(4_000);
        const rxWithA = withA[0];
        const listRow = main(page).getByRole('row').filter({ hasText: `HN ${HN_A}` }).filter({ has: page.getByRole('cell', { name: rxWithA.no, exact: true }) }).first();
        await expect(listRow).toBeVisible({ timeout: 90_000 });
        await startClip(page, 'TC-010');
        await soft(`TC-010 (${ISSUE['010']}) คลิกชื่อยาในหน้าใบยาแล้วเปิดประวัติใบยา`, async () => {
          await markEvidence(clicked(listRow, `ใบยา ${rxWithA.no} (มียา A)`));
          await snapEvidence(page, 'ก่อนกด — ใบยาจ่ายแล้ว');
          await clearEvidenceMarks(page);
          await listRow.locator('td').filter({ hasText: /^\d{5} - / }).first().click();
          await expect(drugLink(page, A.code)).toBeVisible({ timeout: 90_000 });
          await page.waitForTimeout(3_000);
          await expect(panel(page)).toHaveCount(0);
          await markEvidence(clicked(drugLink(page, A.code), 'ยา A ในใบยา'));
          await snapEvidence(page, 'ก่อนกด — หน้าใบยา');
          await clearEvidenceMarks(page);
          await clickDrug(page, A.code);
          expect(await filterText(page)).toBe(A.name);
          const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'ประวัติใบยา' }).first();
          const rx = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: /Prescription|ใบยา/ }).filter({ hasNotText: 'ประวัติ' }).first();
          expect((await tab.boundingBox())!.x, 'ประวัติใบยาอยู่ด้านซ้าย').toBeLessThan((await rx.boundingBox())!.x);
          await markEvidence(expected(tab, 'เปิดด้านซ้าย'), expected(drugFilter(page), 'ค้นหายา A'));
        });
      }

      await startClip(page, 'จบ');
      finish();
    },
  );

  test(
    'ผู้ป่วย N: TC-008 หมายเหตุของยา',
    { tag: ['@SBH-1304', '@SBH-1304-N', `@${ISSUE['008']}`], annotation: PARENTS.map(linear) },
    async ({ page }) => {
      test.setTimeout(900_000);
      const w = state().n2;
      expect(w?.hn, 'ไม่มีผู้ป่วย N — รัน _prep-1304 ก่อน').toBeTruthy();
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      note('ผู้ป่วย', `ผู้ป่วย N HN ${w!.hn} · ${w!.vn} · EN ${w!.en} · ใบยา ${w!.rx[0]?.id}`);
      await startClip(page, 'เตรียม');
      await openCreatePage(page, w!.hn);
      const ref = (await apiDetail(page, auth, w!.rx[0].id)).items.find((i) => i.code === A.code)!;
      const raw = await (await page.request.get(`/cortex-api/prescriptions/${w!.rx[0].id}`, { headers: { authorization: auth() } })).json();
      note('ข้อมูลใบยาที่บันทึก', `remark = ${JSON.stringify(raw.medications[0].remark)} · additionalDirectionDescription = ${JSON.stringify(raw.medications[0].additionalDirectionDescription)}`);
      await freshPage(page);
      await startClip(page, 'TC-008');
      await soft(`TC-008 (${ISSUE['008']}) หมายเหตุของยา A ตรงกับที่แพทย์สั่ง`, async () => {
        await clickDrug(page, A.code);
        await card(page, w!.rx[0].id.split('-').pop()!).click();
        await settle(page);
        const shown = (await readDetail(page)).find((r) => r['ยา/เวชภัณฑ์'] === A.name)!;
        expect(shown, 'ต้องมีแถวยา A').toBeTruthy();
        note('TC-008 แถวบนจอ', JSON.stringify(shown));
        const extra = await cell(page, A.name, 'วิธีใช้เพิ่มเติม');
        await markEvidence(expected(extra, 'วิธีใช้เพิ่มเติม'));
        await holdForClip(page, 2_000);
        await snapEvidence(page, 'คอลัมน์วิธีใช้เพิ่มเติม');
        await clearEvidenceMarks(page);
        await showCompareTable(page, 'หมายเหตุของยา A บนประวัติใบยา เทียบที่แพทย์สั่ง', ['หน้าจอ', 'ที่สั่ง'], [
          row('หมายเหตุ', shown['หมายเหตุ'] || '(ว่าง)', REMARK),
          row('วิธีใช้เพิ่มเติม', shown['วิธีใช้เพิ่มเติม'] || '(ว่าง)', 'ดื่มน้ำตามมากๆ (ทดสอบ SBH-1304)'),
          row('ชื่อยา', shown['ยา/เวชภัณฑ์'], ref.name),
        ], { side: 'bottom' });
        const noteCell = await cell(page, A.name, 'หมายเหตุ');
        await markEvidence(expected(noteCell, `ต้องมีหมายเหตุ · จอแสดง ${shown['หมายเหตุ'] || '(ว่าง)'}`));
        await holdForClip(page, 2_000);
        expect(shown['หมายเหตุ']).toBe(REMARK);
      });
      await hideCompareTable(page);
      await startClip(page, 'จบ');
      finish();
    },
  );

  for (const [key, tc, label] of [
    ['b', '013', 'ผู้ป่วย ข.: TC-013 ไม่เคยได้รับยาที่เลือก'],
    ['c', '014', 'ผู้ป่วย ค.: TC-014 ไม่มีประวัติใบยาเลย'],
  ] as const) {
    test(label, { tag: ['@SBH-1304', `@SBH-1304-${key.toUpperCase()}`, `@${ISSUE[tc]}`], annotation: PARENTS.map(linear) }, async ({ page }) => {
      test.setTimeout(900_000);
      const w = state()[key];
      expect(w?.hn, `ไม่มีผู้ป่วย ${key} — รัน _prep-1304 ก่อน`).toBeTruthy();
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const failed: string[] = [];
      page.on('response', (r) => {
        if (/cortex-api|generated-emr-api/.test(r.url()) && r.status() >= 500) failed.push(`${r.status()} ${r.url()}`);
      });
      await startClip(page, 'เตรียม');
      await openCreatePage(page, w!.hn);
      const all = await apiRx(page, auth, w!.hn);
      note('ผู้ป่วย', `HN ${w!.hn} · ${w!.vn} · ใบยาจ่ายแล้ว ${all.length} ใบ (${all.flatMap((r) => r.codes).join(', ') || '-'})`);
      expect(all.some((r) => r.codes.includes(A.code)), 'ต้องไม่เคยได้ยา A').toBe(false);
      expect(all.length > 0, key === 'b' ? 'ต้องเคยได้ยาอื่น' : 'ต้องไม่มีใบยา').toBe(key === 'b');
      await freshPage(page);
      await startClip(page, `TC-${tc}`);
      await soft(`TC-${tc} (${ISSUE[tc]}) คลิกยา A — ไม่แสดงใบยาใด ไม่มี Error`, async () => {
        await markEvidence(clicked(drugLink(page, A.code), 'ยา A'));
        await snapEvidence(page, `ก่อนกด — ผู้ป่วย ${key === 'b' ? 'ข' : 'ค'}`);
        await clearEvidenceMarks(page);
        await clickDrug(page, A.code);
        await expect(cards(page)).toHaveCount(0);
        await expect(page.locator('.ant-message-error, .ant-notification-notice-error, .ant-result-error')).toHaveCount(0);
        expect(failed, 'ไม่มีคำขอที่ตอบ 5xx').toEqual([]);
        const text = panel(page).getByText(/ไม่พบใบยาที่มี|ไม่มีข้อมูล/).filter({ visible: true }).first();
        const target = (await text.count()) ? text : panel(page);
        await markEvidence(expected(target, 'ไม่แสดงใบยาใด · ไม่มี Error'), expected(drugFilter(page), 'ค้นหายา A'));
      });
      await startClip(page, 'จบ');
      finish();
    });
  }
});
