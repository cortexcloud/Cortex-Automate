import type { Locator, Page } from '@playwright/test';
import { checkStep, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { expect, test } from '../../../mock-data/fixtures';

// การ์ดบั๊ก SBH-1279 [Appointment] หน้ารายการ ดูตารางออกตรวจ เรียงเวลานัดหมายไม่ถูกต้อง (ไม่มี Sub-Issue / TC → ลงผลเป็น Comment)
// Steps: แท็บซ้าย (ผู้ป่วยนอก) → ตารางแพทย์ → ดูตารางแพทย์ (/opd/physician-available-schedule) → เลือกรายการออกตรวจ (คลิกแถว) → /opd/schedule-detail?routineId=&date=
// Expected: รายการนัดเรียงตามเวลานัดหมาย
// สิ่งที่หน้าเว็บทำ (SBH Dev 11 ธ.ค. 2026 · index-Dpb16ZRg.js · chunk schedule-detail index-DfkiwKM0.js Last-Modified 9 ธ.ค.):
//   GET /generated-emr-api/appointment-with-clinic-department-and-practitioners?filter[physicianRoutineId]…&filter[start] วันนั้น — ไม่ส่ง sort และไม่เรียงในหน้าเว็บ → ลำดับตาม backend
// ข้อมูล: รอบออกตรวจที่มีนัดอยู่แล้ว (อ่านอย่างเดียว · ไม่สร้างนัด / ผู้ป่วย) — ตั้งต้น ดร. วิชัย คลินิกอายุรกรรมโรคทั่วไป วันนี้
//   env SBH1279_DATE (YYYY-MM-DD) · SBH1279_CLINIC (ชื่อคลินิกตามคอลัมน์) · SBH1279_DOCTOR (คำค้นแพทย์)
// ห้ามกด: เลื่อน / ยกเลิก (เขียนข้อมูล) · ปุ่ม สร้างนัดหมาย / กำหนดห้องตรวจ ในหน้ารายการรอบออกตรวจ
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-1279-schedule-detail-sort.spec.ts --headed --grep @SBH-1279 --project=chrome --no-deps --output=<scratchpad>/run-1279

const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
const DATE = process.env.SBH1279_DATE ?? today;
const CLINIC = process.env.SBH1279_CLINIC ?? 'คลินิกอายุรกรรมโรคทั่วไป';
const DOCTOR = process.env.SBH1279_DOCTOR ?? 'วิชัย';
const toThai = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${Number(y) + 543}`;
};
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hour12: false });
const stamp = (iso: string) => new Date(iso).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

interface Appt {
  start: string;
  end: string;
  patientHn: string;
  createdAt: string;
}

/** แท็บซ้าย → ตารางแพทย์ → ดูตารางแพทย์ (ไม่เจอเมนู = เข้า URL ตรง + จดไว้) */
async function openScheduleFromMenu(page: Page, note: (t: string, d: string) => void) {
  const parent = page.getByText('ตารางแพทย์', { exact: true }).filter({ visible: true }).first();
  const toggle = page.getByRole('button', { name: 'ขยายแถบนำทาง' });
  let viaMenu = false;
  await toggle.waitFor({ timeout: 120_000 }).catch(() => {});
  for (let i = 0; i < 3 && !viaMenu; i++) {
    if (!(await parent.isVisible().catch(() => false)) && (await toggle.isVisible().catch(() => false))) await toggle.click().catch(() => {});
    viaMenu = await parent.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  }
  if (viaMenu) {
    await markEvidence(clicked(parent));
    await snapEvidence(page, 'ก่อนกด — แท็บซ้าย ตารางแพทย์');
    await parent.click();
    const child = page.getByText('ดูตารางแพทย์', { exact: true }).filter({ visible: true }).first();
    await child.waitFor({ timeout: 10_000 });
    await markEvidence(clicked(child));
    await snapEvidence(page, 'ก่อนกด — ดูตารางแพทย์');
    await child.click();
  } else {
    note('เมนู', 'ไม่เห็นเมนู ตารางแพทย์ ในแท็บซ้าย → เข้า /cortex/opd/physician-available-schedule ตรง');
    await page.goto('/cortex/opd/physician-available-schedule', { waitUntil: 'domcontentloaded' });
  }
  await expect(page).toHaveURL(/physician-available-schedule/, { timeout: 60_000 });
  await expect(page.getByPlaceholder('วันเริ่มต้น')).toBeVisible({ timeout: 60_000 });
  // เมนูซ้ายกางค้างทับตาราง → คลิกที่ว่างให้หุบ
  await page.mouse.click(1_200, 600);
}

test.describe('SBH-1279 ดูตารางออกตรวจ — รายการนัดของรอบออกตรวจเรียงตามเวลานัด', () => {
  test('เลือกรอบออกตรวจที่มีนัดหลายช่วงเวลา → รายการนัดเรียงตามเวลานัดหมาย', { tag: ['@SBH-1279'] }, async ({ page }) => {
    test.setTimeout(400_000);
    const { note, soft, finish } = makeRunner(page);
    const appts: Appt[][] = [];
    page.on('response', async (r) => {
      if (!/appointment-with-clinic-department-and-practitioners/.test(r.url()) || r.request().method() !== 'GET') return;
      try {
        const j = (await r.json()) as Appt[] | { data: Appt[] };
        appts.push(Array.isArray(j) ? j : j.data);
      } catch { /* ignore */ }
    });

    // เปิดแอปผู้ป่วยนอกก่อนเริ่มคลิป (ตัดช่วงจอขาวตอนโหลดแอป)
    await page.goto('/cortex/opd/patient-list', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'ขยายแถบนำทาง' }).waitFor({ timeout: 120_000 });
    await page.waitForTimeout(3_000);
    await startClip(page, 'BUG');
    await checkStep(page, 'ขั้น 1 แท็บซ้าย → ตารางแพทย์ → ดูตารางแพทย์', async () => {
      await openScheduleFromMenu(page, note);
      await markEvidence(expected(page.getByText('ดูตารางออกตรวจ', { exact: true }).first(), 'หน้า ดูตารางออกตรวจ'));
    });

    let routineRow: Locator | undefined;
    await checkStep(page, `ขั้น 2 ค้นรอบออกตรวจ ${toThai(DATE)} · ${DOCTOR} · ${CLINIC}`, async () => {
      const start = page.getByPlaceholder('วันเริ่มต้น');
      await start.click();
      await start.fill(toThai(DATE));
      await page.keyboard.press('Enter');
      const end = page.getByPlaceholder('วันสิ้นสุด');
      await end.fill(toThai(DATE));
      await page.keyboard.press('Enter');
      const doc = page.locator('.ant-select').filter({ hasText: 'ระบุแพทย์' }).first();
      await doc.click();
      await page.keyboard.type(DOCTOR, { delay: 60 });
      const opt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: new RegExp(DOCTOR) }).first();
      await opt.waitFor({ timeout: 20_000 });
      await opt.click();
      await page.keyboard.press('Escape');
      // คลินิก (ให้เหลือรอบออกตรวจแถวเดียว — ป้าย "กด" ไม่ทับแถวอื่น)
      const clinicSel = page.locator('.ant-select').filter({ hasText: 'ระบุคลินิก' }).first();
      await clinicSel.click();
      await page.keyboard.type(CLINIC.replace(/^คลินิก/, ''), { delay: 60 });
      const copt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: new RegExp(`(^|- )${CLINIC}$`) }).first();
      await copt.waitFor({ timeout: 20_000 });
      await copt.click();
      await page.keyboard.press('Escape');
      const search = page.getByRole('button', { name: /ค้นหา/ });
      await markEvidence(
        filled(page.locator('.ant-picker-range').first()),
        filled(page.locator('.ant-select').filter({ hasText: /อายุรกรรม|คลินิก/ }).filter({ hasNotText: 'ระบุคลินิก' }).first()),
        filled(page.locator('.ant-select').filter({ hasText: DOCTOR }).first()),
        clicked(search),
      );
      await snapEvidence(page, 'ก่อนกด — ค้นหา');
      const res = page.waitForResponse((r) => /physician-available-schedule\?/.test(r.url()), { timeout: 60_000 });
      await search.click();
      await res;
      routineRow = page.getByRole('main').locator('tr.ant-table-row').filter({ hasText: toThai(DATE) }).filter({ has: page.getByRole('cell', { name: CLINIC, exact: true }) }).first();
      await expect(routineRow, `ต้องมีรอบออกตรวจ ${CLINIC} วันที่ ${toThai(DATE)}`).toBeVisible({ timeout: 30_000 });
      note('รอบออกตรวจ', (await routineRow.innerText()).replace(/\s+/g, ' ').slice(0, 160));
      await markEvidence(clicked(routineRow.getByRole('cell').first(), 'เลือกรายการออกตรวจ'));
    });

    await checkStep(page, 'ขั้น 3 เลือกรายการออกตรวจ → หน้ารายการนัด', async () => {
      await routineRow!.getByRole('cell').first().click();
      await expect(page).toHaveURL(/schedule-detail\?routineId=\d+&date=/, { timeout: 60_000 });
      await expect(page.getByRole('main').locator('tr.ant-table-row').first()).toBeVisible({ timeout: 60_000 });
      await expect.poll(() => appts.length, { timeout: 30_000 }).toBeGreaterThan(0);
      note('หน้ารายการนัด', page.url().replace(/^https?:\/\/[^/]+/, ''));
    });

    await soft('ขั้น 4 Expected รายการนัดเรียงตามเวลานัดหมาย', async () => {
      const main = page.getByRole('main');
      const headers = (await main.locator('thead th').allInnerTexts()).map((h) => h.trim());
      const col = headers.findIndex((h) => h === 'เวลานัด');
      expect(col, `หัวตารางต้องมี เวลานัด (${headers.join(' | ')})`).toBeGreaterThanOrEqual(0);
      const rows = main.locator('tbody tr.ant-table-row');
      const count = await rows.count();
      const shown: { time: string; hn: string }[] = [];
      for (let i = 0; i < count; i++) {
        const cells = rows.nth(i).locator('td');
        shown.push({ time: (await cells.nth(col).innerText()).trim(), hn: (await cells.nth(headers.indexOf('HN')).innerText()).trim() });
      }
      const sorted = [...shown].sort((a, b) => a.time.localeCompare(b.time));
      const api = appts.at(-1) ?? [];
      const byCreated = api.map((a) => `${hhmm(a.start)} สร้าง ${stamp(a.createdAt)}`);
      await test.info().attach('API appointment-with-clinic-department-and-practitioners (ลำดับที่ API คืน)', {
        body: JSON.stringify(api.map((a) => ({ hn: a.patientHn, start: a.start, end: a.end, createdAt: a.createdAt })), null, 2),
        contentType: 'application/json',
      });
      const ok = shown.every((s, i) => s.time === sorted[i].time);
      const createdDesc = api.every((a, i) => i === 0 || a.createdAt <= api[i - 1].createdAt);
      const cmp: CompareRow[] = shown.map((s, i) => ({
        label: `แถว ${i + 1}`,
        values: [sorted[i].time, `${s.time} (HN ${s.hn})`, byCreated[i] ?? '-'],
        same: s.time === sorted[i].time,
      }));
      if (createdDesc && !ok) cmp.push({ label: 'ข้อสังเกต', values: ['-', 'ลำดับตรงกับ API', 'เรียงตามเวลาสร้างนัด (ใหม่ → เก่า)'], same: true, result: 'ข้อมูล' });
      note('ลำดับบนจอ', shown.map((s) => s.time.slice(0, 5)).join(' → '));
      note('ลำดับที่ API คืน', byCreated.join(' · '));
      await showCompareTable(page, 'SBH-1279 ลำดับเวลานัด', ['Expected (เรียงตามเวลานัด)', 'หน้าจอ', 'API (เวลานัด · เวลาสร้างนัด)'], cmp, { side: 'bottom' });
      const head = main.locator('thead th').nth(col);
      const cells = Array.from({ length: count }, (_, i) => rows.nth(i).locator('td').nth(col));
      await markEvidence(
        expected(head, ok ? 'เรียงตามเวลานัด' : 'เรียงตามเวลานัด · จริง: ไม่เรียง'),
        ...cells,
      );
      expect(ok, `เวลานัดต้องเรียงจากเร็วไปช้า · จริง: ${shown.map((s) => s.time).join(' → ')}`).toBe(true);
    });
    await hideCompareTable(page);
    finish();
  });
});
