import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, expected, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { gotoPharmacy } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-4438 [Pharmacy] Med compare v2 — ประวัติใบยาแบบลิสต์ต่อเนื่อง + ค้นตาม substance + Highlight
// EXE SBH-4924 · HPY SBH-4925 (TC-001–009) · UHP SBH-4926 (TC-010) · EDG SBH-4927 (TC-011–015) · TC-001–015 = SBH-4928–4942
// รันบน SBH Dev (ผู้ใช้สั่ง 15 ธ.ค. 2026) · บัญชี Super_User · อ่านอย่างเดียว (ไม่กดสร้างใบยา) · คลิปแยกต่อ TC (R61)
// ข้อมูลเตรียมด้วย mock-data/_prep-4438.spec.ts → .cache/4438/state.json
//   ผู้ป่วย ก. HN 6904553: ใบยาที่จ่ายแล้ว 12 ใบ (ยา A = PARACETAMOL 500 MG MED0000619 อยู่ 10 ใบ · 691215-01006 / 01003 ไม่มี A)
//     Order รอยืนยัน: ยา B (med0000029 PATBLU) + A + C (CLOPIDOGREL 75 MG MED0001637)
//   ผู้ป่วย ข. (AUTO ใหม่): Order รอยืนยันยา A · TC-011 แบบ a = ยังไม่มีใบยาจ่ายแล้ว · แบบ b = มีใบยา ASPIRIN จ่ายแล้ว (SBH4438_B_PHASE)
// ผู้ใช้ตอบ (decisions R291 / R294): AC3 / AC7 ยึดการ์ด → TC-010 / 011 ไม่ตรงพฤติกรรม SBH-4722 = Fail ตามจริง ·
//   ยา B สต็อก 0 ตัดติดลบไม่ได้ + หน้าห้องยาแสดงยา B เป็น [MED0000029] SATMG.SALT → TC-002 ตรวจไม่ได้ (เก็บภาพหลักฐาน) · TC-006 ตรวจเฉพาะยา A
// แอปเก็บสถานะแผง (ยาที่คลิก / Filter) ใน URL prescriptionHistory* → TC ที่ต้องเริ่มแผงใหม่ใช้ freshPage() ตัดพารามิเตอร์ · TC-014 ใช้ Reload ตรงตาม Step
// ลำดับเทส ก.: TC-014 (ปิด → เปิด v2 → Reload) → 001 → 003 → 004 → 005 → 006 → 007 → 008 → 009 → 010 → 012 → 002 → 013 → 015
//   SBH4438_ONLY=001,004 = รันเฉพาะ TC (014 ต้องรันก่อนเสมอเพื่อเปิด v2 · ถ้าไม่อยู่ใน ONLY จะเปิด v2 ในขั้นเตรียม)
// รัน: npm run test:sbh-dev -- --headed --no-deps --project=chrome --grep "@SBH-4438-A( |$)"
//      SBH4438_B_PHASE=a npm run test:sbh-dev -- --headed --no-deps --project=chrome --grep "@SBH-4438-B( |$)"

const STATE = path.join(__dirname, '..', '..', '..', '.cache', '4438', 'state.json');
type Who = { hn: string; vn: string; en: string; rx: { id: string; drugs?: string[] }[] };
const state = (): { a?: Who; b?: Who; c?: Who } => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const A = { code: 'MED0000619', productId: 46524, name: 'PARACETAMOL 500 MG TABLET' };
const B = { code: 'med0000029', productId: 683, name: 'PATBLU (paracetamol 500 mg)' };
const C = { code: 'MED0001637', name: 'CLOPIDOGREL 75 MG TABLET (R)' };
const SAME = new Set([A.code, B.code]);
const ISSUE: Record<string, string> = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [String(i + 1).padStart(3, '0'), `SBH-${4928 + i}`]));
const PARENTS = ['SBH-4438', 'SBH-4924'];
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ONLY = (process.env.SBH4438_ONLY ?? '').split(',').filter(Boolean);
const run = (tc: string) => !ONLY.length || ONLY.includes(tc);

type Item = { key: string; code: string; name: string; qty: string; unit: string; usage: string; by: string; matched: boolean; bg: string };
type Group = { id: string; tag: string; date: string; vn: string; clinic: string; doctor: string; count: string; items: Item[] };
type RxRef = { id: string; date: string; vn: string; clinic: string; doctor: string; items: { code: string; name: string; qty: string; unit: string; usage: string; by: string }[] };

const main = (page: Page) => page.getByRole('main');
const sw = (page: Page) => page.getByRole('switch', { name: 'Med compare v2' });
const grid = (page: Page) => page.getByTestId('medication-compare-scroll');
/** แผงประวัติใบยา (แท็บ OPD / Home med) = div ใกล้สุดที่มีปุ่มสลับ + ช่องค้นหาด้วยชื่อยา + ส่วนแสดงผล */
const panel = (page: Page) =>
  sw(page).locator('xpath=ancestor::div[.//*[@aria-label="ค้นหาด้วยชื่อยา"] and (.//*[@data-testid="medication-compare-scroll"] or .//*[contains(@class,"ant-empty")] or .//*[contains(@class,"prescription-list")] or .//*[@role="alert"])][1]');
const groupRow = (page: Page, id: string) => grid(page).locator(`tr[data-row-key="group:${id}"]`);
const itemRows = (page: Page, id: string) => grid(page).locator(`tr[data-row-key^="item:${id}:"]`);
/** ชื่อยาในรายการ "ยาจากการตรวจครั้งปัจจุบัน" (ปุ่มลิงก์ [รหัส] ชื่อยา) — หน้าแสดงรหัสตัวพิมพ์ใหญ่ */
const drugLink = (page: Page, code: string) => main(page).locator('button[class*="medication-history-link"]').filter({ hasText: new RegExp(`\\[${code}\\]`, 'i') }).first();
const drugFilter = (page: Page) => page.locator('.ant-select[aria-label="ค้นหาด้วยชื่อยา"]').first();
const yellow = (bg: string) => {
  const m = bg.match(/\d+/g)?.map(Number) ?? [];
  return m.length >= 3 && m[0] >= 230 && m[1] >= 190 && m[2] <= 200 && m[0] - m[2] >= 40;
};
/** "2026-12-15 07:30:03" (UTC) → "15/12/2569 14:30" */
function thaiDate(utc: string): string {
  const d = new Date(`${utc.replace(' ', 'T')}Z`);
  const t = new Date(d.getTime() + 7 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(t.getUTCDate())}/${p(t.getUTCMonth() + 1)}/${t.getUTCFullYear() + 543} ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`;
}
const todayBE = () => thaiDate(new Date().toISOString().replace('T', ' ').slice(0, 19)).slice(0, 10);
const sortKey = (d: string) => `${d.slice(6, 10)}${d.slice(3, 5)}${d.slice(0, 2)}${d.slice(11)}`;

/** ห้องยา > Order รอยืนยัน > ผู้ป่วย > หน้ารับออเดอร์ (แท็บสร้างใบยา) */
async function openCreatePage(page: Page, hn: string) {
  await gotoPharmacy(page);
  const row = main(page).getByRole('row').filter({ hasText: `HN ${hn}` }).first();
  if (!(await row.waitFor({ timeout: 20_000 }).then(() => true, () => false))) {
    await main(page).getByPlaceholder('ค้นหา VN, HN').first().fill(hn);
    await page.keyboard.press('Enter');
  }
  // Visit เปิดวันก่อน (ผู้ป่วย ค. 16 ธ.ค.) — ตัวกรองวันที่ตั้งต้น = วันนี้ → ถอยวันเริ่ม 7 วัน
  if (!(await row.waitFor({ timeout: 15_000 }).then(() => true, () => false))) {
    const d = new Date(Date.now() - 7 * 86_400_000);
    const start = main(page).locator('.ant-picker-range input').first();
    await start.click();
    await start.fill(`${d.getFullYear() + 543}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
  }
  await expect(row, `ผู้ป่วย HN ${hn} ต้องอยู่ใน Order รอยืนยัน`).toBeVisible({ timeout: 90_000 });
  await row.locator('td').nth(4).click();
  await waitCreatePage(page);
}
async function waitCreatePage(page: Page) {
  // SBH Dev บางครั้งค้างจอหมุนหลังโหลดหน้าผู้ป่วย (15 ธ.ค. รอบ 1 TC-013 ค้าง > 90 วิ) → โหลดใหม่ได้ 2 ครั้ง
  const btn = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
  for (let i = 0; i < 2 && !(await btn.waitFor({ timeout: 60_000 }).then(() => true, () => false)); i++) await page.reload();
  await expect(btn).toBeVisible({ timeout: 90_000 });
  await expect(drugLink(page, A.code)).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000);
}
/** โหลดหน้ารับออเดอร์ใหม่โดยตัดสถานะแผงประวัติใบยาใน URL (prescriptionHistory*) — แอปเก็บยาที่คลิก / Filter ไว้ใน URL ถ้า Reload ตรงๆ แผงเปิดค้างเอง */
async function freshPage(page: Page) {
  const u = new URL(page.url());
  for (const k of [...u.searchParams.keys()]) if (k.startsWith('prescriptionHistory')) u.searchParams.delete(k);
  await page.goto(u.toString());
  await waitCreatePage(page);
}
/** คลิกชื่อยา → รอคำค้นของแผง (medication-compare / match-set) */
async function clickDrug(page: Page, code: string): Promise<string[]> {
  const urls: string[] = [];
  const on = (r: { url: () => string }) => /medication-compare/.test(r.url()) && urls.push(r.url());
  page.on('request', on);
  await drugLink(page, code).click();
  // เลื่อนเมาส์ออกจากชื่อยา กัน tooltip "ดูประวัติใบยาที่มี …" ค้างในภาพ (ผล Sub Agent 15 ธ.ค.)
  await page.mouse.move(1400, 620);
  await expect(panel(page)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(4_000);
  await expect(panel(page).locator('.ant-skeleton-active, .ant-spin-spinning')).toHaveCount(0, { timeout: 30_000 }).catch(() => undefined);
  page.off('request', on);
  return urls;
}
async function readGrid(page: Page): Promise<Group[]> {
  if (!(await grid(page).count())) return [];
  return grid(page).evaluate((root) => {
    const out: Group[] = [];
    for (const tr of Array.from(root.querySelectorAll('tbody tr[data-row-key]'))) {
      const key = tr.getAttribute('data-row-key') ?? '';
      if (key.startsWith('group:')) {
        const sp = Array.from(tr.querySelectorAll('[class*="group-header"] > *')).map((e) => (e.textContent ?? '').trim());
        out.push({
          id: key.slice(6),
          tag: sp[0] ?? '',
          date: sp.find((s) => /^\d\d\/\d\d\/\d{4}/.test(s)) ?? '',
          vn: (sp.find((s) => /^(VN|AN) /.test(s)) ?? '').replace(/^(VN|AN) /, ''),
          clinic: sp.find((s) => /คลินิก|แผนก|หอ/.test(s)) ?? '',
          doctor: sp.find((s) => /^(ดร\.|นพ\.|พญ\.|แพทย์)/.test(s)) ?? '',
          count: sp.find((s) => /รายการ$/.test(s)) ?? '',
          items: [],
        });
      } else if (key.startsWith('item:') && out.length) {
        const td = Array.from(tr.querySelectorAll('td'));
        const t = td.map((x) => (x.textContent ?? '').trim());
        out[out.length - 1].items.push({ key, code: t[0], name: t[1], qty: t[2], unit: t[3], usage: t[4], by: t[5], matched: /matched-row/.test(tr.className), bg: getComputedStyle(td[0]).backgroundColor });
      }
    }
    return out;
  });
}
/** เลื่อนลงจนสุดซ้ำจนจำนวนใบยาไม่เพิ่ม (หน้าโหลดทีละ 10 ใบเมื่อเลื่อนถึงท้าย) */
async function loadAll(page: Page): Promise<Group[]> {
  let last = -1;
  let same = 0;
  for (let i = 0; i < 20 && same < 2; i++) {
    await grid(page).evaluate((e) => e.scrollTo(0, e.scrollHeight));
    await page.waitForTimeout(2_500);
    const n = await grid(page).locator('tr[data-row-key^="group:"]').count();
    same = n === last ? same + 1 : 0;
    last = n;
  }
  await grid(page).evaluate((e) => e.scrollTo(0, 0));
  await page.waitForTimeout(800);
  return readGrid(page);
}
async function rxRef(page: Page, auth: () => string, id: string): Promise<RxRef> {
  const res = await page.request.get(`/cortex-api/prescriptions/${id}`, { headers: { authorization: auth() } });
  expect(res.status(), `GET ใบยา ${id}`).toBe(200);
  const b = (await res.json()) as {
    prescription: { createdAt: string; vn: string; clinics: { name: string }[]; practitioners: { display: string }[] };
    medications: { productCode: string; medicationItemName: string; dispenseAmount: { dispenseAmount: number; dispenseUnit: string }; overallDirectionDescription: string; orderedBy: { display: string } }[];
  };
  return {
    id,
    date: thaiDate(b.prescription.createdAt),
    vn: b.prescription.vn,
    clinic: b.prescription.clinics.map((c) => c.name).join(', '),
    doctor: b.prescription.practitioners.map((p) => p.display).join(', '),
    items: b.medications.map((m) => ({ code: m.productCode, name: m.medicationItemName, qty: String(m.dispenseAmount?.dispenseAmount ?? ''), unit: m.dispenseAmount?.dispenseUnit ?? '', usage: m.overallDirectionDescription ?? '', by: m.orderedBy?.display ?? '' })),
  };
}
const row = (label: string, screen: string, ref: string, same = screen === ref, result?: string): CompareRow => ({ label, values: [screen, ref], same, ...(result ? { result } : {}) });

test.describe('SBH-4438 Med compare v2 (SBH Dev)', () => {
  test.beforeEach(() => test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev'));

  test(
    'ผู้ป่วย ก.: TC-014 เปิด v2 → TC-001–010 / 012 / 002 / 013 → TC-015 ปิด v2',
    { tag: ['@SBH-4438', '@SBH-4438-A', ...Object.entries(ISSUE).filter(([k]) => k !== '011').map(([, v]) => `@${v}`)], annotation: PARENTS.map(linear) },
    async ({ page }) => {
      test.setTimeout(2_400_000);
      const a = state().a;
      expect(a?.hn, 'ไม่มีผู้ป่วย ก. ใน .cache/4438/state.json — รัน _prep-4438 ก่อน').toBeTruthy();
      const hn = a!.hn;
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const writes: string[] = [];
      page.on('request', (r) => {
        const m = r.method();
        if (m !== 'GET' && !/openid-connect\/token|remaining-budgets|graphql/.test(r.url())) writes.push(`${m} ${r.url()}`);
        if (/graphql/.test(r.url()) && /\bmutation\b/.test(r.postData() ?? '')) writes.push(`MUTATION ${(r.postData() ?? '').slice(0, 80)}`);
      });
      note('ผู้ป่วย', `ผู้ป่วย ก. HN ${hn} · ${a!.vn} · EN ${a!.en}`);

      await startClip(page, 'เตรียม');
      await checkStep(page, 'เตรียม เปิดหน้ารับออเดอร์ของผู้ป่วย ก. (ห้องยา > Order รอยืนยัน)', async () => {
        await openCreatePage(page, hn);
        await markEvidence(expected(drugLink(page, A.code), 'ยา A ในยาจากการตรวจครั้งปัจจุบัน'));
      });

      // ข้อมูลอ้างอิงจาก API ใบยาแต่ละใบ (คนละ API กับที่แผงใช้ — /prescriptions/<id>)
      const refs = new Map<string, RxRef>();
      const ref = async (id: string) => refs.get(id) ?? (refs.set(id, await rxRef(page, auth, id)), refs.get(id)!);

      // ---------- TC-014 ปุ่มสลับจำค่าหลัง Reload ----------
      if (run('014')) {
        await startClip(page, 'TC-014');
        await soft(`TC-014 (${ISSUE['014']}) ขั้น 2–3 คลิกยา A แล้วเปิดปุ่มสลับ Med compare v2 (เดิมปิด)`, async () => {
          await clickDrug(page, A.code);
          await expect(sw(page)).toHaveAttribute('aria-checked', 'false');
          await markEvidence(clicked(sw(page), 'ปุ่มสลับ Med compare v2 (ปิด)'));
          await snapEvidence(page, 'ก่อนกด — ปุ่มสลับ v2 ปิด');
          await clearEvidenceMarks(page);
          await sw(page).click();
          await expect(sw(page)).toHaveAttribute('aria-checked', 'true');
          await expect(grid(page)).toBeVisible({ timeout: 30_000 });
          await markEvidence(expected(sw(page), 'เปิดแล้ว'), expected(grid(page), 'ลิสต์ต่อเนื่อง'));
        });
        await soft(`TC-014 (${ISSUE['014']}) ขั้น 4 Refresh หน้าแล้วคลิกยา A อีกครั้ง — ปุ่มสลับยังเปิด`, async () => {
          await page.reload();
          await waitCreatePage(page);
          await clickDrug(page, A.code);
          await expect(sw(page)).toHaveAttribute('aria-checked', 'true');
          await expect(grid(page)).toBeVisible({ timeout: 30_000 });
          await markEvidence(expected(sw(page), 'หลัง Refresh ยังเปิด'), expected(grid(page), 'แสดงแบบลิสต์ต่อเนื่อง'));
        });
      } else {
        await clickDrug(page, A.code);
        if ((await sw(page).getAttribute('aria-checked')) !== 'true') await sw(page).click();
        await expect(grid(page)).toBeVisible({ timeout: 30_000 });
      }

      // ---------- TC-001 คลิกยาแล้วเปิดแผงพร้อมผลค้นหา ----------
      if (run('001')) {
        await freshPage(page);
        await startClip(page, 'TC-001');
        await soft(`TC-001 (${ISSUE['001']}) ขั้น 3 คลิกชื่อยา A — แผงประวัติใบยาเปิดพร้อมผลค้นหาของยา A`, async () => {
          await markEvidence(clicked(drugLink(page, A.code), 'คลิกชื่อยา A'));
          await snapEvidence(page, 'ก่อนกด — ชื่อยา A');
          await clearEvidenceMarks(page);
          const urls = await clickDrug(page, A.code);
          note('TC-001 คำค้นที่แอปส่งเอง', urls.map((u) => u.replace(/^.*cortex-api/, '')).join(' · '));
          const box = panel(page).boundingBox();
          const vp = page.viewportSize()!;
          expect((await box)!.x, 'แผงประวัติใบยาต้องอยู่ด้านซ้าย').toBeLessThan(vp.width / 2);
          await expect(drugFilter(page)).toContainText(A.name);
          const groups = await readGrid(page);
          expect(groups.length, 'ต้องมีผลค้นหา (ใบยา) แสดงทันที').toBeGreaterThan(0);
          expect(urls.some((u) => new RegExp(`productId=${A.productId}`).test(u)), 'แอปต้องค้นด้วยยา A เองโดยไม่ต้องกดค้นหา').toBe(true);
          await markEvidence(expected(panel(page), 'แผงประวัติใบยาเปิดด้านซ้าย'), expected(drugFilter(page), 'ค้นด้วยยา A ให้เอง'), expected(groupRow(page, groups[0].id), `ผลค้นหา ${groups.length} ใบยา`));
        });
      }

      // อ่านทั้งลิสต์ครั้งเดียว (เลื่อนจนโหลดครบ) ใช้กับ TC-003–010
      const all = await loadAll(page);
      note('ใบยาในลิสต์ (โหลดครบ)', all.map((g) => `${g.id} ${g.date} [${g.items.map((i) => `${i.code}${i.matched ? '*' : ''}`).join(',')}]`).join(' | '));
      const withA = all.filter((g) => g.items.some((i) => SAME.has(i.code.toLowerCase() === B.code ? B.code : i.code)));
      const withoutA = all.filter((g) => !withA.includes(g));

      if (run('003')) {
        await startClip(page, 'TC-003');
        await soft(`TC-003 (${ISSUE['003']}) ขั้น 3 รายการยาจากหลายใบยาแสดงต่อกันใน Grid เดียว เลื่อนดูต่อเนื่อง`, async () => {
          const tables = await grid(page).locator('table').count();
          const cards = await panel(page).locator('[class*="prescription-card"]').count();
          await showCompareTable(page, 'TC-003 ลิสต์ต่อเนื่อง (สคริปต์นับจาก Grid)', ['บนจอ', 'Expected'], [
            row('จำนวนตาราง (Grid)', String(tables), '1'),
            row('ใบยาในลิสต์เดียว', `${all.length} ใบ`, '≥ 2 ใบ', all.length >= 2, '✓'),
            row('รายการ "เลือกใบยา" แบบเดิม', cards ? `${cards} ใบ` : 'ไม่มี', 'ไม่มี'),
          ]);
          await markEvidence(expected(grid(page), `${all.length} ใบยาต่อกันในลิสต์เดียว`));
          await snapEvidence(page, 'ผ่าน — ต้นลิสต์');
          await grid(page).evaluate((e) => e.scrollTo(0, e.scrollHeight / 2));
          await page.waitForTimeout(1_200);
          await clearEvidenceMarks(page);
          await markEvidence(expected(grid(page), 'เลื่อนดูต่อเนื่อง ไม่ต้องคลิกเลือกใบยา'));
          expect(tables).toBe(1);
          expect(all.length).toBeGreaterThanOrEqual(2);
          expect(cards).toBe(0);
        });
        await hideCompareTable(page);
        await grid(page).evaluate((e) => e.scrollTo(0, 0));
      }

      if (run('004')) {
        await startClip(page, 'TC-004');
        await soft(`TC-004 (${ISSUE['004']}) ขั้น 3 Header ทุกใบยาแสดงประเภท วันที่ VN คลินิก แพทย์ จำนวนรายการ ตรงใบยาจริง`, async () => {
          const rows: CompareRow[] = [];
          let ok = true;
          let typeOk = true;
          for (const g of all) {
            const r = await ref(g.id);
            const fields = [g.date === r.date, g.vn === r.vn, g.clinic === r.clinic, g.doctor === r.doctor, g.count === `${r.items.length} รายการ`];
            ok &&= fields.every(Boolean);
            typeOk &&= /OPD/i.test(g.tag);
            rows.push(row(g.id, `${g.tag} · ${g.date} · VN ${g.vn} · ${g.doctor.replace('ดร. ', '')} · ${g.count}`, `OPD · ${r.date} · VN ${r.vn} · ${r.doctor.replace('ดร. ', '')} · ${r.items.length} รายการ`, fields.every(Boolean) && /OPD/i.test(g.tag)));
          }
          rows.push(row('คลินิก (ทุกใบ)', [...new Set(all.map((g) => g.clinic))].join(', '), [...new Set([...refs.values()].map((r) => r.clinic))].join(', ')));
          await showCompareTable(page, 'TC-004 Header บนจอ เทียบ GET /prescriptions/<เลขใบยา>', ['Header บนจอ', 'ใบยาจริง (API)'], rows, { width: '930px' });
          const g0 = groupRow(page, all[0].id);
          await markEvidence(expected(g0, typeOk ? 'Header ครบ' : 'ประเภท: OPD · จริง: ยากลับบ้าน'));
          expect(ok, 'วันที่ / VN / คลินิก / แพทย์ / จำนวนรายการ ต้องตรงใบยาจริงทุกใบ').toBe(true);
          expect(typeOk, `ประเภทใน Header ต้องเป็น OPD (จริง: ${[...new Set(all.map((g) => g.tag))].join(', ')})`).toBe(true);
        });
        await hideCompareTable(page);
      }

      if (run('005')) {
        await startClip(page, 'TC-005');
        await soft(`TC-005 (${ISSUE['005']}) ขั้น 3 จำนวนแถวใต้ Header เท่ากับจำนวนรายการของใบยาจริง`, async () => {
          const rows: CompareRow[] = [];
          for (const g of all) {
            const r = await ref(g.id);
            const screen = g.items.map((i) => i.code).sort().join(', ');
            const real = r.items.map((i) => i.code).sort().join(', ');
            rows.push(row(g.id, `${g.items.length} แถว: ${screen}`, `${r.items.length} รายการ: ${real}`, g.items.length === r.items.length && screen === real));
          }
          await showCompareTable(page, 'TC-005 แถวรายการยาบนจอ เทียบ GET /prescriptions/<เลขใบยา>', ['บนจอ', 'ใบยาจริง (API)'], rows, { width: '930px' });
          const multi = all.find((g) => g.items.length >= 3) ?? all[0];
          await markEvidence(expected(groupRow(page, multi.id), `${multi.items.length} รายการ`), ...(await itemRows(page, multi.id).all()));
          expect(rows.every((r) => r.same), 'ทุกใบยาต้องแสดงรายการยาครบตามใบยาจริง').toBe(true);
        });
        await hideCompareTable(page);
      }

      if (run('006')) {
        await startClip(page, 'TC-006');
        await soft(`TC-006 (${ISSUE['006']}) ขั้น 3 แถวยา A ถูก Highlight สีเหลืองในทุกใบยาที่มียา A (ยา B ตรวจไม่ได้)`, async () => {
          const aRows = all.flatMap((g) => g.items.filter((i) => i.code === A.code).map((i) => ({ g, i })));
          const bad = aRows.filter(({ i }) => !(i.matched && yellow(i.bg)));
          await showCompareTable(page, 'TC-006 แถวยา A ทุกใบยา (สีพื้นแถวจาก CSS)', ['Highlight', 'Expected'], [
            row(`แถวยา A (${A.code})`, `${aRows.length - bad.length}/${aRows.length} แถวสีเหลือง`, `${aRows.length}/${aRows.length} แถว`, bad.length === 0),
            row('สีพื้นแถวยา A', [...new Set(aRows.map(({ i }) => i.bg))].join(', '), 'สีเหลือง', aRows.every(({ i }) => yellow(i.bg))),
            row(`แถวยา B (${B.code})`, `${all.flatMap((g) => g.items).filter((i) => i.code.toLowerCase() === B.code).length} แถว`, 'ตรวจไม่ได้ — ไม่มีใบยา B', true, 'ข้าม'),
          ]);
          const first = aRows.slice(0, 3).map(({ g, i }) => grid(page).locator(`tr[data-row-key="${i.key}"]`));
          await markEvidence(expected(first[0], 'แถวยา A สีเหลือง'), ...first.slice(1));
          expect(aRows.length, 'ต้องมีแถวยา A').toBeGreaterThan(0);
          expect(bad.map(({ g }) => g.id), 'แถวยา A ที่ไม่ถูก Highlight').toEqual([]);
        });
        await hideCompareTable(page);
      }

      if (run('007')) {
        await startClip(page, 'TC-007');
        await soft(`TC-007 (${ISSUE['007']}) ขั้น 3 แถวยาอื่นที่ไม่ใช่ substance เดียวกันไม่ถูก Highlight`, async () => {
          const others = all.flatMap((g) => g.items.filter((i) => !SAME.has(i.code)));
          const bad = others.filter((i) => i.matched || yellow(i.bg));
          await showCompareTable(page, 'TC-007 แถวยาอื่นทุกใบยา', ['Highlight', 'Expected'], [
            row('ASPIRIN / CLOPIDOGREL (ยาอื่น)', `${bad.length}/${others.length} แถวสีเหลือง`, `0/${others.length} แถว`, bad.length === 0),
            row('สีพื้นแถวยาอื่น', [...new Set(others.map((i) => i.bg))].join(', '), 'ไม่ใช่สีเหลือง', !others.some((i) => yellow(i.bg))),
          ]);
          const sample = others.slice(0, 3).map((i) => grid(page).locator(`tr[data-row-key="${i.key}"]`));
          await markEvidence(expected(sample[0], 'ยาอื่นไม่ Highlight'), ...sample.slice(1));
          expect(others.length).toBeGreaterThan(0);
          expect(bad.map((i) => i.key)).toEqual([]);
        });
        await hideCompareTable(page);
      }

      if (run('008')) {
        await startClip(page, 'TC-008');
        await soft(`TC-008 (${ISSUE['008']}) ขั้น 3 Header ใบยาเรียงวันที่จากใหม่ไปเก่า`, async () => {
          const keys = all.map((g) => sortKey(g.date));
          const sorted = [...keys].sort().reverse();
          const rows = all.map((g, i) => row(`${i + 1}. ${g.id}`, g.date, i ? (keys[i] <= keys[i - 1] ? 'เก่ากว่า / เท่าแถวบน' : 'ใหม่กว่าแถวบน ✗') : 'บนสุด', i ? keys[i] <= keys[i - 1] : true, '✓'));
          await showCompareTable(page, `TC-008 ลำดับวันที่ Header (${all.length} ใบ · โหลดครบ)`, ['วันที่บนจอ', 'เทียบแถวบน'], rows, { width: '700px' });
          await markEvidence(expected(groupRow(page, all[0].id), `ใหม่สุด ${all[0].date}`));
          await snapEvidence(page, 'ผ่าน — ใบยาบนสุดใหม่สุด');
          await grid(page).evaluate((e) => e.scrollTo(0, e.scrollHeight));
          await page.waitForTimeout(1_500);
          await clearEvidenceMarks(page);
          await markEvidence(expected(groupRow(page, all[all.length - 1].id), `เก่าสุด ${all[all.length - 1].date}`));
          expect(keys).toEqual(sorted);
        });
        await hideCompareTable(page);
        await grid(page).evaluate((e) => e.scrollTo(0, 0));
      }

      if (run('009')) {
        await startClip(page, 'TC-009');
        await soft(`TC-009 (${ISSUE['009']}) ขั้น 3 หัวคอลัมน์ Grid ครบ และแถวยา A ตรงใบยาจริง`, async () => {
          const heads = (await grid(page).locator('thead th').allTextContents()).map((s) => s.trim());
          // Expected ใน TC เขียนชื่อคอลัมน์ภาษาอังกฤษ — ผู้ใช้ตัดสิน 15 ธ.ค. ว่าหัวภาษาไทย = Fail (R294)
          const want = ['# Stock', 'Name', 'Qty', 'Unit', 'Usage', 'ผู้สั่งยา'];
          const g = withA[0];
          const it = g.items.find((i) => i.code === A.code)!;
          const r = (await ref(g.id)).items.find((i) => i.code === A.code)!;
          await showCompareTable(page, `TC-009 คอลัมน์ + แถวยา A ใบยา ${g.id} เทียบ GET /prescriptions`, ['บนจอ', 'ใบยาจริง / Expected'], [
            row('หัวคอลัมน์', heads.join(' · '), want.join(' · '), heads.join('|') === want.join('|')),
            row('# Stock', it.code, r.code),
            row('ชื่อยา (Name)', it.name, r.name),
            row('จำนวน (Qty)', it.qty, r.qty),
            row('หน่วย (Unit)', it.unit, r.unit),
            row('วิธีใช้ (Usage)', it.usage, r.usage),
            row('ผู้สั่งยา', it.by, r.by),
          ], { width: '930px' });
          await markEvidence(expected(grid(page).locator('thead'), 'Name / Qty / Unit / Usage · จริง: ชื่อยา / จำนวน / หน่วย / วิธีใช้'), expected(grid(page).locator(`tr[data-row-key="${it.key}"]`), 'ตรงใบยาจริง'));
          expect(heads).toEqual(want);
          expect([it.code, it.name, it.qty, it.unit, it.usage, it.by]).toEqual([r.code, r.name, r.qty, r.unit, r.usage, r.by]);
        });
        await hideCompareTable(page);
      }

      if (run('010')) {
        await startClip(page, 'TC-010');
        await soft(`TC-010 (${ISSUE['010']}) ขั้น 3 ใบยาที่ไม่มียา A / ยา B ไม่แสดงในผลลัพธ์`, async () => {
          await showCompareTable(page, 'TC-010 ใบยาในลิสต์หลังคลิกยา A (โหลดครบ)', ['บนจอ', 'Expected'], [
            row('ใบยาที่มียา A', `${withA.length} ใบ`, 'แสดง', true, '✓'),
            ...withoutA.map((g) => row(`${g.id} (${g.items.map((i) => i.name.split(' ')[0]).join(' + ')})`, 'แสดง (ไม่ Highlight)', 'ไม่แสดง', false)),
          ]);
          if (withoutA[0]) {
            await groupRow(page, withoutA[0].id).scrollIntoViewIfNeeded();
            await page.waitForTimeout(800);
            await markEvidence(expected(groupRow(page, withoutA[0].id), `ไม่แสดง · จริง: แสดงใบยา ${withoutA[0].id} ที่ไม่มียา A`));
          }
          expect(withoutA.map((g) => g.id), 'ใบยาที่ไม่มียา A / B ต้องไม่แสดง').toEqual([]);
        });
        await hideCompareTable(page);
      }

      if (run('012')) {
        await freshPage(page);
        await startClip(page, 'TC-012');
        await soft(`TC-012 (${ISSUE['012']}) ขั้น 3–4 ครั้งแรกแสดง 10 ใบยา เลื่อนถึงท้ายแล้วโหลดชุดถัดไปต่อท้าย`, async () => {
          const pages: string[] = [];
          const on = (r: { url: () => string }) => /medication-compare\?/.test(r.url()) && pages.push(r.url().match(/page=(\d+)/)?.[1] ?? '?');
          page.on('request', on);
          await clickDrug(page, A.code);
          const first = await readGrid(page);
          await markEvidence(expected(groupRow(page, first[first.length - 1].id), `ครั้งแรก ${first.length} ใบ`));
          await snapEvidence(page, `ผ่าน — ครั้งแรก ${first.length} ใบยา`);
          await clearEvidenceMarks(page);
          await grid(page).evaluate((e) => e.scrollTo(0, e.scrollHeight));
          // ชุดถัดไปโหลดช้าได้ (รอบ 1 จอหมุนค้างที่ "โหลดเพิ่มเติม" > 4 วิ) → รอจำนวนใบยาเพิ่มสูงสุด 45 วิ
          await expect.poll(() => grid(page).locator('tr[data-row-key^="group:"]').count(), { timeout: 45_000 }).toBeGreaterThan(first.length).catch(() => undefined);
          await page.waitForTimeout(1_500);
          let after = await readGrid(page);
          const more = panel(page).getByRole('button', { name: 'โหลดเพิ่มเติม' });
          if (after.length === first.length && (await more.isVisible())) {
            await more.click();
            await page.waitForTimeout(4_000);
            after = await readGrid(page);
            note('TC-012', 'เลื่อนแล้วไม่โหลดเอง กดปุ่ม "โหลดเพิ่มเติม"');
          }
          page.off('request', on);
          const ids = after.map((g) => g.id);
          const keys = after.map((g) => sortKey(g.date));
          await showCompareTable(page, 'TC-012 โหลดทีละ 10 ใบ', ['บนจอ', 'Expected'], [
            row('ครั้งแรก', `${first.length} ใบ`, '10 ใบ'),
            row('หลังเลื่อนถึงท้าย', `${after.length} ใบ (คำค้นหน้า ${pages.join(', ')})`, `${all.length} ใบ (ต่อท้าย)`, after.length === all.length && ids.slice(0, first.length).join() === first.map((g) => g.id).join()),
            row('ใบยาซ้ำ', `${ids.length - new Set(ids).size}`, '0'),
            row('ยังเรียงใหม่ → เก่า', keys.join() === [...keys].sort().reverse().join() ? 'ใช่' : 'ไม่ใช่', 'ใช่'),
          ]);
          const tail = after.slice(first.length);
          if (tail[0]) {
            await groupRow(page, tail[0].id).scrollIntoViewIfNeeded();
            await markEvidence(expected(groupRow(page, tail[0].id), `ชุดถัดไป ${tail.length} ใบต่อท้าย`), ...tail.slice(1).map((g) => groupRow(page, g.id)));
          }
          expect(first.length).toBe(10);
          expect(after.length).toBe(all.length);
          expect(new Set(ids).size).toBe(ids.length);
          expect(keys).toEqual([...keys].sort().reverse());
        });
        await hideCompareTable(page);
        note('TC-012 ข้อจำกัด', `ใบยาที่มียา A มี ${withA.length} ใบ (ทั้งหมด ${all.length} ใบ) — ลิสต์แสดงทุกใบจึงเกิน 10 ใบ`);
      }

      if (run('002')) {
        await startClip(page, 'TC-002');
        await soft(`TC-002 (${ISSUE['002']}) ตรวจไม่ได้ — ยา B จ่ายไม่ได้ (สต็อก 0) และหน้าห้องยาแสดงยา B เป็นยาอื่น`, async () => {
          const urls = await clickDrug(page, B.code);
          const shown = (await drugLink(page, B.code).textContent())?.trim() ?? '';
          const filter = (await drugFilter(page).textContent())?.trim() ?? '';
          note('TC-002 คลิกยา B', `ปุ่มชื่อยา "${shown}" · ช่องค้นหาด้วยชื่อยา "${filter}" · คำค้น ${urls.map((u) => u.replace(/^.*\?/, '')).join(' · ')}`);
          await showCompareTable(page, 'TC-002 ตรวจไม่ได้ (บันทึกหลักฐาน)', ['บนจอ', 'ที่ต้องเป็น'], [
            row('ยา B ที่แพทย์สั่ง', shown, `[${B.code}] ${B.name}`, false, 'ต่าง'),
            row('ช่องค้นหาด้วยชื่อยา', filter, 'PARACETAMOL (substance เดียวกับยา A)', false, 'ต่าง'),
            row('productId ที่ค้น', urls.map((u) => u.match(/productId=(\d+)/)?.[1]).filter(Boolean).join(', ') || '-', String(B.productId), false, 'ต่าง'),
            row('ใบยาที่มียา B', 'ไม่มี (สต็อก 0 · ตัดติดลบไม่ได้)', '≥ 1 ใบ', false, 'ตรวจไม่ได้'),
          ]);
          await markEvidence(expected(drugLink(page, B.code), 'ยา B แสดงเป็น SATMG.SALT'), expected(drugFilter(page), `ค้นด้วย ${filter}`));
        });
        await hideCompareTable(page);
      }

      if (run('013')) {
        await freshPage(page);
        await startClip(page, 'TC-013');
        const start = panel(page).getByPlaceholder('วันที่เริ่ม').first();
        const end = panel(page).getByPlaceholder('วันที่สิ้นสุด').first();
        await soft(`TC-013 (${ISSUE['013']}) ขั้น 3 ตั้ง Filter ช่วงวันที่ = วันนี้ในแผงประวัติใบยา`, async () => {
          await clickDrug(page, A.code);
          await start.click();
          await page.locator('.ant-picker-dropdown:visible .ant-picker-cell-today').first().click();
          await page.waitForTimeout(600);
          if (await page.locator('.ant-picker-dropdown:visible').count()) await page.locator('.ant-picker-dropdown:visible .ant-picker-cell-today').first().click();
          await page.waitForTimeout(4_000);
          await markEvidence(expected(panel(page).locator('.ant-picker-range').first(), `Filter ${await start.inputValue()} – ${await end.inputValue()}`));
          expect(await start.inputValue()).not.toBe('');
        });
        await soft(`TC-013 (${ISSUE['013']}) ขั้น 4 คลิกชื่อยา C แล้วคลิกยา A อีกครั้ง — Filter ช่วงวันที่ยังอยู่`, async () => {
          const before = [await start.inputValue(), await end.inputValue()];
          await markEvidence(clicked(drugLink(page, C.code), 'คลิกยา C'));
          await snapEvidence(page, 'ก่อนกด — ยา C');
          await clearEvidenceMarks(page);
          await clickDrug(page, C.code);
          await markEvidence(clicked(drugLink(page, A.code), 'คลิกยา A อีกครั้ง'));
          await snapEvidence(page, 'ก่อนกด — ยา A อีกครั้ง');
          await clearEvidenceMarks(page);
          await clickDrug(page, A.code);
          const groups = await loadAll(page);
          const after = [await start.inputValue(), await end.inputValue()];
          const today = todayBE();
          const outside = groups.filter((g) => !g.date.startsWith(today));
          await showCompareTable(page, 'TC-013 Filter ก่อน / หลังคลิกยา C → A', ['หลังคลิก', 'ก่อนคลิก / Expected'], [
            row('ช่องวันที่เริ่ม – สิ้นสุด', after.join(' – '), before.join(' – ')),
            row('ช่องค้นหาด้วยชื่อยา', ((await drugFilter(page).textContent()) ?? '').trim(), A.name),
            row(`ใบยานอกช่วง (ไม่ใช่ ${today})`, outside.length ? outside.map((g) => `${g.id} ${g.date}`).join(', ') : 'ไม่มี', 'ไม่มี'),
            row('ใบยาในผลลัพธ์', `${groups.length} ใบ`, `${all.filter((g) => g.date.startsWith(today)).length} ใบ (วันนี้)`, groups.length === all.filter((g) => g.date.startsWith(today)).length),
          ]);
          await markEvidence(expected(panel(page).locator('.ant-picker-range').first(), 'Filter ยังอยู่'), expected(groupRow(page, groups[0].id), 'เฉพาะใบยาในช่วงวันที่'));
          expect(after).toEqual(before);
          expect(outside.map((g) => g.id)).toEqual([]);
        });
        await hideCompareTable(page);
      }

      if (run('015')) {
        await startClip(page, 'TC-015');
        await soft(`TC-015 (${ISSUE['015']}) ขั้น 3–4 ปิดปุ่มสลับ Med compare v2 แล้วคลิกยา A — กลับเป็นแบบเดิม`, async () => {
          if (!(await sw(page).isVisible())) await clickDrug(page, A.code);
          await expect(sw(page)).toHaveAttribute('aria-checked', 'true');
          await markEvidence(clicked(sw(page), 'ปิดปุ่มสลับ'));
          await snapEvidence(page, 'ก่อนกด — ปุ่มสลับ v2 เปิด');
          await clearEvidenceMarks(page);
          await sw(page).click();
          await expect(sw(page)).toHaveAttribute('aria-checked', 'false');
          // ถ่ายปุ่มสลับตอนนี้ — หลังคลิกยาอีกครั้ง หน้าแบบเดิมซ่อนปุ่มไว้บนสุดของแผง ป้ายลอยไปมุมจอ (รอบ 3)
          await page.mouse.move(1400, 620);
          await markEvidence(expected(sw(page), 'ปิดแล้ว'));
          await snapEvidence(page, 'หลังกด — ปุ่มสลับ v2 ปิด');
          await clearEvidenceMarks(page);
          await clickDrug(page, A.code);
          const cards = panel(page).locator('[class*="prescription-card"]');
          await expect(cards.first()).toBeVisible({ timeout: 30_000 });
          await expect(panel(page).locator('[class*="prescription-card"] .ant-skeleton')).toHaveCount(0, { timeout: 60_000 });
          await page.waitForTimeout(1_500);
          // ปุ่มสลับอยู่บนสุดของแผง — เลื่อนกลับให้เห็นก่อนตีกรอบ (รอบก่อนป้ายลอยไปมุมจอ)
          await page.mouse.move(1400, 620);
          await markEvidence(expected(panel(page).locator('[class*="prescription-list"]').first(), 'รายการใบยาด้านซ้าย เลือกดูทีละใบ'));
          expect(await grid(page).count(), 'ต้องไม่แสดงลิสต์ต่อเนื่อง').toBe(0);
        });
      }

      note('คำสั่งที่ไม่ใช่ GET ระหว่างเทส', writes.length ? writes.join(' · ') : 'ไม่มี (อ่านอย่างเดียว)');
      await startClip(page, 'จบ');
      finish();
    },
  );

  test(
    'ผู้ป่วย ข.: TC-011 ไม่มีประวัติยา substance เดียวกัน (SBH4438_B_PHASE=a ไม่มีใบยาเลย · b มีใบยา ASPIRIN)',
    { tag: ['@SBH-4438', '@SBH-4438-B', `@${ISSUE['011']}`], annotation: PARENTS.map(linear) },
    async ({ page }) => {
      test.setTimeout(900_000);
      const phase = process.env.SBH4438_B_PHASE === 'b' ? 'b' : 'a';
      const b = phase === 'b' && state().c ? state().c : state().b; // แบบ b ใช้ผู้ป่วย ค. (ผู้ใช้สั่ง 15 ธ.ค. — ใบยาของ ข. ได้ยา A ติดไป)
      expect(b?.hn, 'ไม่มีผู้ป่วย ข. ใน .cache/4438/state.json — รัน _prep-4438 @PREP4438-B-NEW ก่อน').toBeTruthy();
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      note('ผู้ป่วย', `ผู้ป่วย ${phase === 'b' && state().c ? 'ค.' : 'ข.'} HN ${b!.hn} · ${b!.vn} · EN ${b!.en} · แบบ ${phase === 'a' ? 'a ยังไม่มีใบยาที่จ่ายแล้ว' : 'b มีใบยา ASPIRIN ที่จ่ายแล้ว'}`);
      await startClip(page, 'เตรียม');
      await openCreatePage(page, b!.hn);
      await clickDrug(page, A.code);
      if ((await sw(page).getAttribute('aria-checked')) !== 'true') {
        await sw(page).click();
        await page.waitForTimeout(3_000);
      }
      await freshPage(page);
      await startClip(page, `TC-011${phase}`);
      await soft(`TC-011 (${ISSUE['011']}) ขั้น 2 คลิกยา A ของผู้ป่วยที่ไม่เคยได้ยา A / B — แผงแสดงไม่มีข้อมูล (แบบ ${phase})`, async () => {
        await markEvidence(clicked(drugLink(page, A.code), 'คลิกชื่อยา A'));
        await snapEvidence(page, 'ก่อนกด — ชื่อยา A');
        await clearEvidenceMarks(page);
        await clickDrug(page, A.code);
        const res = await page.request.get(`/cortex-api/prescriptions/medication-compare?hn=${b!.hn}&page=1&perPage=10`, { headers: { authorization: auth() } });
        const total = ((await res.json()) as { total: number }).total;
        const groups = await readGrid(page);
        const empty = panel(page).locator('.ant-empty').filter({ hasText: 'ไม่มีข้อมูล' });
        const alert = panel(page).locator('[role="alert"]').filter({ hasText: /ไม่มีใบสั่งยา|ไม่พบ/ });
        const emptyShown = await empty.isVisible();
        const alertText = (await alert.isVisible()) ? ((await alert.textContent()) ?? '').trim() : '';
        await showCompareTable(page, `TC-011 แบบ ${phase} (ใบยาที่จ่ายแล้วของผู้ป่วย ${phase === 'b' && state().c ? 'ค.' : 'ข.'} = ${total} ใบ)`, ['บนจอ', 'Expected'], [
          row('สถานะไม่มีข้อมูล', emptyShown ? 'แสดง "ไม่มีข้อมูล"' : alertText ? `ไม่แสดง (ข้อความ "${alertText}")` : 'ไม่แสดง', 'แสดงว่าไม่มีข้อมูล', emptyShown),
          row('รายการใบยา', `${groups.length} ใบ${groups.length ? ` (${groups.map((g) => g.id).join(', ')})` : ''}`, 'ไม่แสดง', groups.length === 0),
        ]);
        await markEvidence(
          emptyShown ? expected(empty, 'แสดงว่าไม่มีข้อมูล') : expected(alertText ? alert : panel(page), 'ไม่มีข้อมูล · จริง: แสดงรายการใบยา'),
          ...(groups[0] ? [expected(groupRow(page, groups[0].id), `ไม่แสดง · จริง: ${groups.length} ใบ`)] : []),
        );
        expect(emptyShown, 'ต้องแสดงสถานะไม่มีข้อมูล').toBe(true);
        expect(groups.length, 'ต้องไม่แสดงรายการใบยา').toBe(0);
      });
      await hideCompareTable(page);
      await startClip(page, 'จบ');
      finish();
    },
  );

  // 16 ธ.ค. 2026: ผู้ใช้เติมสต็อกยา B (med0000029) ใน HiVentory SBH Dev ให้ (Lot SBH4438 100 เม็ด) → ผู้ป่วย ค. มีใบยา B 1 ใบ + ใบยา A 2 ใบ (จ่ายแล้ว)
  // ใช้ผู้ป่วย ค. แทน ก. เพราะ ก. มีใบยา / Order ของคนอื่นค้าง ชำระรวมไม่ได้ · TC-002 / 006 รอบนี้แทนผลเดิม (ตรวจไม่ได้ / Pass บางส่วน)
  test(
    'ผู้ป่วย ค.: TC-002 ใบยาที่มียา B ขึ้นเมื่อคลิกยา A + TC-006 Highlight แถวยา A / B',
    { tag: ['@SBH-4438', '@SBH-4438-C', `@${ISSUE['002']}`, `@${ISSUE['006']}`], annotation: PARENTS.map(linear) },
    async ({ page }) => {
      test.setTimeout(900_000);
      const c = state().c;
      expect(c?.hn, 'ไม่มีผู้ป่วย ค. ใน state').toBeTruthy();
      const rxB = c!.rx.filter((x) => x.drugs?.includes('B')).map((x) => x.id);
      const rxA = c!.rx.filter((x) => x.drugs?.includes('A')).map((x) => x.id);
      expect(rxB.length, 'ผู้ป่วย ค. ต้องมีใบยา B').toBeGreaterThan(0);
      expect(rxA.length, 'ผู้ป่วย ค. ต้องมีใบยา A ≥ 2 ใบ').toBeGreaterThanOrEqual(2);
      const { note, soft, finish } = makeRunner(page);
      const writes: string[] = [];
      page.on('request', (r) => {
        const m = r.method();
        if (m !== 'GET' && !/openid-connect\/token|remaining-budgets|graphql/.test(r.url())) writes.push(`${m} ${r.url()}`);
        if (/graphql/.test(r.url()) && /\bmutation\b/.test(r.postData() ?? '')) writes.push(`MUTATION ${(r.postData() ?? '').slice(0, 80)}`);
      });
      note('ผู้ป่วย', `ผู้ป่วย ค. HN ${c!.hn} · ${c!.vn} · EN ${c!.en} · ใบยา A ${rxA.join(', ')} · ใบยา B ${rxB.join(', ')}`);
      await startClip(page, 'เตรียม');
      await openCreatePage(page, c!.hn);
      await clickDrug(page, A.code);
      if ((await sw(page).getAttribute('aria-checked')) !== 'true') {
        await sw(page).click();
        await page.waitForTimeout(3_000);
      }
      await freshPage(page);

      const isB = (i: Item) => i.code.toLowerCase() === B.code;
      let all: Group[] = [];
      await startClip(page, 'TC-002');
      await soft(`TC-002 (${ISSUE['002']}) ขั้น 3–4 คลิกชื่อยา A — ใบยาที่มียา B (item code ต่างกัน) แสดงในผลลัพธ์`, async () => {
        await markEvidence(clicked(drugLink(page, A.code), 'คลิกชื่อยา A'));
        await snapEvidence(page, 'ก่อนกด — ชื่อยา A');
        await clearEvidenceMarks(page);
        const urls = await clickDrug(page, A.code);
        all = await loadAll(page);
        note('คำค้นที่แอปส่ง', urls.map((u) => u.replace(/^.*cortex-api/, '')).join(' · '));
        note('ใบยาในลิสต์', all.map((g) => `${g.id} [${g.items.map((i) => `${i.code}${i.matched ? '*' : ''}`).join(',')}]`).join(' | '));
        const filter = ((await drugFilter(page).textContent()) ?? '').trim();
        const bRows = all.flatMap((g) => g.items.filter(isB).map((i) => ({ g, i })));
        const shownB = rxB.filter((id) => all.some((g) => g.id === id && g.items.some(isB)));
        await showCompareTable(page, 'TC-002 คลิกยา A แล้วดูใบยาที่มียา B', ['บนจอ', 'Expected'], [
          row('ยาที่คลิก (ช่องค้นหาด้วยชื่อยา)', filter, `${A.name} (${A.code})`, filter.includes(A.name)),
          row('ใบยาที่มียา B', shownB.join(', ') || 'ไม่แสดง', `${rxB.join(', ')} แสดงในผลลัพธ์`, shownB.length === rxB.length),
          row('รหัสยาในแถวยา B', bRows.map((x) => x.i.code).join(', ') || '-', `${B.code} (ต่างจากยา A ${A.code})`, bRows.length > 0),
          row('ชื่อยาในแถวยา B', bRows[0]?.i.name ?? '-', B.name, (bRows[0]?.i.name ?? '').includes('PATBLU')),
        ], { width: '900px' });
        const first = bRows[0];
        if (first) {
          await grid(page).locator(`tr[data-row-key="${first.i.key}"]`).scrollIntoViewIfNeeded();
          await markEvidence(expected(groupRow(page, first.g.id), `ใบยา ${first.g.id} ที่มียา B`), expected(grid(page).locator(`tr[data-row-key="${first.i.key}"]`), `ยา B ${first.i.code}`));
        }
        expect(shownB, 'ใบยาที่มียา B ต้องแสดงในผลลัพธ์').toEqual(rxB);
      });
      await hideCompareTable(page);

      await startClip(page, 'TC-006');
      await soft(`TC-006 (${ISSUE['006']}) ขั้น 3 แถวยา A และยา B ถูก Highlight สีเหลืองในทุกใบยาที่มียานั้น`, async () => {
        const aRows = all.flatMap((g) => g.items.filter((i) => i.code === A.code).map((i) => ({ g, i })));
        const bRows = all.flatMap((g) => g.items.filter(isB).map((i) => ({ g, i })));
        const others = all.flatMap((g) => g.items.filter((i) => i.code !== A.code && !isB(i)));
        const ok = (x: { i: Item }) => x.i.matched && yellow(x.i.bg);
        const badA = aRows.filter((x) => !ok(x));
        const badB = bRows.filter((x) => !ok(x));
        const badO = others.filter((i) => i.matched || yellow(i.bg));
        await showCompareTable(page, 'TC-006 สีพื้นแถว (CSS) ทุกใบยาของผู้ป่วย ค.', ['Highlight', 'Expected'], [
          row(`แถวยา A (${A.code})`, `${aRows.length - badA.length}/${aRows.length} แถวสีเหลือง`, `${aRows.length}/${aRows.length} · ≥ 2 ใบยา`, badA.length === 0 && new Set(aRows.map((x) => x.g.id)).size >= 2),
          row(`แถวยา B (${B.code})`, `${bRows.length - badB.length}/${bRows.length} แถวสีเหลือง`, `${bRows.length}/${bRows.length} · ≥ 1 ใบยา`, badB.length === 0 && bRows.length > 0),
          row('สีพื้นแถวยา A / B', [...new Set([...aRows, ...bRows].map((x) => x.i.bg))].join(', '), 'สีเหลือง', [...aRows, ...bRows].every((x) => yellow(x.i.bg))),
          row('แถวยาอื่น (ASPIRIN)', `${badO.length}/${others.length} แถวสีเหลือง`, `0/${others.length}`, badO.length === 0),
        ], { width: '900px' });
        const marks = [...bRows.slice(0, 1), ...aRows.slice(0, 2)].map((x) => grid(page).locator(`tr[data-row-key="${x.i.key}"]`));
        await grid(page).evaluate((e) => e.scrollTo(0, 0));
        await markEvidence(expected(marks[0], 'แถวยา B สีเหลือง'), ...(marks[1] ? [expected(marks[1], 'แถวยา A สีเหลือง')] : []), ...marks.slice(2));
        expect(aRows.length, 'ต้องมีแถวยา A').toBeGreaterThan(0);
        expect(bRows.length, 'ต้องมีแถวยา B').toBeGreaterThan(0);
        expect([...badA, ...badB].map((x) => x.g.id), 'แถวยา A / B ที่ไม่ถูก Highlight').toEqual([]);
      });
      await hideCompareTable(page);
      note('คำสั่งที่ไม่ใช่ GET ระหว่างเทส', writes.length ? writes.join(' · ') : 'ไม่มี (อ่านอย่างเดียว)');
      await startClip(page, 'จบ');
      finish();
    },
  );
});
