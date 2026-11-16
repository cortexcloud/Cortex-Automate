import type { Browser, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, type ErVisit } from '../../../helpers/functions/er';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { recordNotices } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3936 [Bug][ER][ER Dashboard] แพทย์รับทราบ (เริ่มการรักษา) แล้ว MEWS Score หายจากการ์ดผู้ป่วยบน ER Dashboard — การ์ดบั๊กไม่มี TC (Retest 12 พ.ย. 2026)
// Expected (การ์ดบั๊ก): การ์ดผู้ป่วยบน ER Dashboard ยังแสดง MEWS Score (เช่น "MEWS 1 · ความเสี่ยงต่ำ") ทั้งก่อนและหลังแพทย์รับทราบ
// ขั้นตอนตาม Actual Result ของการ์ด (เหมือน TC-SBH-2058-012 แต่ Expected กลับด้าน):
//   คัดกรองผู้ป่วยให้ได้ MEWS 1 (RR 20 · หน้าหลัก Super_User แทนพยาบาล) → บอร์ดแสดง MEWS → หน้าต่าง Doctor กด Patient Card แล้วพิมพ์ Chief Complaint
//   (POST …/physician-activity = แพทย์เริ่มการรักษา) → กลับ ER Dashboard (โหลดบอร์ดใหม่) การ์ดต้องยังแสดง MEWS เดิม · รีโหลดบอร์ดอีกครั้งต้องยังอยู่
// ผู้ป่วย AUTO ใหม่ 1 ราย (R10) · dev-x ไม่ปิด Visit (R11) · คลิป clip-item1 ของหน้าต่าง Doctor (video-Doctor/)
// ทำต่อรายเดิม: SBH3936_VISIT=HN,VN,EN (ผู้ป่วยที่คัดกรองแล้ว แพทย์ยังไม่เปิด)
// รัน (dev-x): npx playwright test --headed --grep "@SBH-3936( |$)"
// SBH Prod (ผู้ใช้อนุญาต 12 พ.ย. 2026 — สร้าง 1 ราย แล้วปิด Visit): SBH3936_KEEP=1 npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-3936( |$)"
//   แล้วปิด Visit: SBH3936_CLOSE=HN,VN npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep @SBH-3936-CLOSE · ไม่ใส่ KEEP = ปิด Visit ท้ายเทสเอง (เฉพาะ Prod)

const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3936' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
/** สัญญาณชีพปกติ + RR 20 → MEWS 1 (ค่าเดียวกับรอบที่เจอบั๊ก TC-SBH-2058-012) */
const VITALS_MEWS1 = { ...VITALS_NORMAL, rr: '20' };

// ------------------------------------------------------------------------------------------------
async function openDoctor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(recordNotices);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Doctor');
  return page;
}
async function closeWindow(page: Page | undefined) {
  if (!page) return;
  await hideCompareTable(page).catch(() => undefined);
  await finishVideo(page).catch(() => undefined);
  await page.context().close().catch(() => undefined);
}

const boardCard = (page: Page, hn: string) => page.getByRole('main').locator('div').filter({ has: page.getByText(`HN: ${hn}`, { exact: true }) }).filter({ hasText: /รอ|ESI|MEWS/ }).last();
const mewsBadge = (card: Locator) => card.getByText(/^MEWS\s*\d+/).first();

/** โหลด ER Dashboard ใหม่ (reload = true) หรือใช้บอร์ดที่เปิดอยู่ แล้วคืนการ์ดของผู้ป่วย */
async function boardCardOf(page: Page, hn: string, reload: boolean) {
  const card = boardCard(page, hn);
  if (reload || !(await card.isVisible().catch(() => false))) {
    // dev-x 12 พ.ย. 2026 (deploy 16:58 · index-Ra-7QGmf.js): หน้าต่างใหม่โหลดแอป > 20 วิ (gotoErDashboard รอหัวหน้า 20 วิ) → รอเอง 90 วิ + โหลดใหม่ 1 ครั้ง
    for (let attempt = 1; ; attempt++) {
      await page.goto('/cortex/er/dashboard', { timeout: 90_000 });
      const ok = await expect(page.getByRole('main').getByText('แดชบอร์ด / คิว')).toBeVisible({ timeout: 90_000 }).then(() => true, () => false);
      if (ok) break;
      if (attempt >= 2) throw new Error('ER Dashboard โหลดไม่ขึ้นใน 90 วิ (2 ครั้ง)');
    }
  }
  await expect(card, `ต้องเห็นการ์ดผู้ป่วย HN ${hn} บน ER Dashboard`).toBeVisible({ timeout: 60_000 });
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(2_000); // ให้ป้ายบนการ์ดโหลดครบ
  return card;
}
async function readMews(card: Locator) {
  const badge = mewsBadge(card);
  // ข้อความป้าย + ระดับความเสี่ยงที่ตามมา (เช่น "MEWS 1 · ความเสี่ยงต่ำ") — อ่านจากข้อความการ์ด (เวลารอบนการ์ดเดินเอง ห้ามเทียบทั้งก้อน)
  const text = (await badge.count()) ? norm(await card.innerText()).match(/MEWS\s*\d+(\s*[·•-]?\s*ความเสี่ยง\S+)?/)?.[0] ?? norm(await badge.innerText()) : '';
  return { badge, text };
}

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3936 MEWS บนการ์ด ER Dashboard หลังแพทย์รับทราบ (dev-x)', () => {
  test.describe.configure({ timeout: 1_200_000 });

  test('ข้อ 1: แพทย์เริ่มการรักษาแล้วการ์ดบนบอร์ดยังแสดง MEWS Score (Doctor)', { tag: ['@SBH-3936'], annotation: [linear] }, async ({ page, browser }) => {
    const main = makeRunner(page);
    let doc: Page | undefined;
    try {
      // เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ → เปิด Visit ER → คัดกรอง MEWS 1 (หน้าหลัก Super_User)
      const reuse = process.env.SBH3936_VISIT?.split(',');
      let visit: ErVisit;
      if (reuse?.length === 3) {
        visit = { hn: reuse[0], vn: reuse[1], en: reuse[2] } as ErVisit;
        main.note('ผู้ป่วย', `ใช้รายเดิม HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
      } else {
        visit = await checkStep(page, 'เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ + เปิด Visit ER', async () => {
          await gotoErDashboard(page);
          const patient = newTestPatient('Mews');
          const v = await registerAndOpenErVisit(page, patient);
          main.note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${v.hn} · ${v.vn} · ${v.en} · ทำต่อ: SBH3936_VISIT=${v.hn},${v.vn},${v.en}`);
          return v;
        });
        await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
        await checkStep(page, 'เตรียมข้อมูล: คัดกรอง ESI 3 · RR 20 (MEWS 1)', async () => {
          await fillErTriageForm(page, { level: 3, vitals: VITALS_MEWS1 });
          // dev-x 12 พ.ย. 2026 รอบแรก: ส่วน MEWS ขึ้น "ข้อมูลต้นทางไม่พร้อม / Source unavailable · Incomplete - SBP, PR, RR, Temp" ทั้งที่กรอกสัญญาณชีพครบ
          // → บอร์ดได้ "MEWS · ยังไม่ครบ" · รอ MEWS คำนวณครบก่อนบันทึก (60 วิ) ไม่ครบ = หยุดก่อนบันทึก (ไม่ใช่ขั้นตอนของการ์ด)
          const panel = erTriagePanel(page);
          const incomplete = panel.getByText(/^\s*Incomplete\b/).first();
          const unavailable = panel.getByText(/ข้อมูลต้นทางไม่พร้อม|Source unavailable/).first();
          await panel.getByText('MEWS', { exact: true }).first().scrollIntoViewIfNeeded().catch(() => undefined);
          const ready = await expect
            .poll(async () => (await incomplete.count()) + (await unavailable.count()), { timeout: 60_000, intervals: [2_000] })
            .toBe(0)
            .then(() => true, () => false);
          if (!ready) {
            const why = norm(await incomplete.innerText().catch(() => '')) || norm(await unavailable.innerText().catch(() => ''));
            main.note('MEWS ในฟอร์มคัดกรอง', `ยังไม่ครบหลังรอ 60 วิ: ${why}`);
            await markEvidence(expected(incomplete, `MEWS คำนวณครบ · จริง: ${why}`));
            await snapEvidence(page, 'MEWS ในฟอร์มคัดกรองยังไม่ครบ');
            throw new Error(`MEWS ในฟอร์มคัดกรองยังไม่ครบ (${why}) — หยุดก่อนบันทึก`);
          }
          // ภาพ MEWS ในฟอร์มคัดกรองที่คำนวณครบแล้ว (ก่อนบันทึก) — ใช้ตอบว่า env นี้คำนวณ MEWS ได้
          const result = panel.getByText(/Low Risk|Moderate Risk|High Risk|Total MEWS|MEWS\s*=/).first();
          const resultText = norm(await result.innerText({ timeout: 10_000 }).catch(() => ''));
          main.note('MEWS ในฟอร์มคัดกรอง', resultText || '(อ่านข้อความผลไม่เจอ)');
          await markEvidence(expected(resultText ? result : panel.getByText('MEWS', { exact: true }).first(), `MEWS คำนวณครบ: ${resultText || '?'}`)).catch(() => undefined);
          await snapEvidence(page, 'MEWS ในฟอร์มคัดกรองก่อนบันทึก');
          await clearEvidenceMarks(page).catch(() => undefined);
          await saveErTriageForm(page, `คัดกรอง ${visit.en} (MEWS 1)`);
        });
      }

      doc = await openDoctor(browser);
      const run = makeRunner(doc);
      await boardCardOf(doc, visit.hn, true); // โหลดบอร์ดให้เสร็จก่อนเริ่มคลิป (ไม่มีจอขาวต้นคลิป)
      await startClip(doc, 'item1');

      let before = '';
      let actStatus = 0;
      await run.soft('ข้อ 1 ขั้น 1 การ์ดบน ER Dashboard ก่อนแพทย์เปิด แสดง MEWS', async () => {
        const card = await boardCardOf(doc!, visit.hn, false);
        const m = await readMews(card);
        before = m.text;
        await markEvidence(expected(before ? m.badge : card, before ? `ก่อนแพทย์เปิด: ${before}` : 'แสดง MEWS · จริง: ไม่มี'));
        expect(before, 'ก่อนแพทย์เปิด การ์ดต้องแสดง MEWS').toMatch(/MEWS\s*\d+/);
      });

      await run.soft('ข้อ 1 ขั้น 2 แพทย์กด Patient Card แล้วพิมพ์ Chief Complaint (เริ่มการรักษา)', async () => {
        const card = await boardCardOf(doc!, visit.hn, false);
        const target = card.getByText(`HN: ${visit.hn}`, { exact: true });
        await markEvidence(clicked(target, 'Patient Card'));
        await snapEvidence(doc!, 'ก่อนกด — Patient Card');
        await clearEvidenceMarks(doc!).catch(() => undefined);
        await target.click();
        await expect(doc!.getByRole('main').getByText(`HN ${visit.hn}`, { exact: true }).first(), 'ต้องเปิดหน้าผู้ป่วย').toBeVisible({ timeout: 90_000 });
        const pn = physicianNotePanel(doc!);
        await expect(pn.getByRole('heading', { name: 'ER Physician Note', exact: true }), 'แผงขวาต้องมีหัว ER Physician Note').toBeVisible({ timeout: 90_000 });
        const cc = pn.locator('textarea[placeholder="สรุปอาการและอื่น ๆ"]').or(pn.locator('textarea:not([placeholder*="ความคิดเห็น"])').first()).first();
        await expect(cc, 'ฟอร์มแพทย์ต้องโหลดเสร็จ').toBeVisible({ timeout: 120_000 });
        await doc!.waitForTimeout(3_000);
        const act = doc!.waitForResponse((r) => r.url().includes(`/er/encounters/${visit.en}/physician-activity`), { timeout: 30_000 });
        await cc.click();
        await cc.press('End');
        await cc.pressSequentially(' แพทย์ตรวจ', { delay: 40 });
        actStatus = (await act).status();
        run.note('physician-activity', `POST ${actStatus}`);
        await markEvidence(filled(cc, `แพทย์พิมพ์ · physician-activity ${actStatus}`));
        expect(actStatus, 'POST physician-activity ต้องสำเร็จ').toBeLessThan(300);
      });

      await run.soft('ข้อ 1 ขั้น 3 กลับ ER Dashboard การ์ดยังแสดง MEWS Score', async () => {
        const card = await boardCardOf(doc!, visit.hn, true);
        const m = await readMews(card);
        const rows: CompareRow[] = [
          { label: 'ก่อนแพทย์รับทราบ', values: ['แสดง MEWS Score', before || 'ไม่แสดง'], same: !!before },
          { label: 'physician-activity', values: ['สำเร็จ (2xx)', String(actStatus || '-')], same: actStatus > 0 && actStatus < 300 },
          { label: 'หลังแพทย์รับทราบ', values: ['แสดง MEWS Score', m.text || 'ไม่แสดง'], same: !!m.text },
          { label: 'ค่าเดียวกับก่อนรับทราบ', values: [before || '-', m.text || 'ไม่แสดง'], same: !!m.text && m.text === before },
        ];
        await showCompareTable(doc!, 'SBH-3936 ข้อ 1', ['Expected', 'บนบอร์ด'], rows, { side: 'right' });
        await markEvidence(expected(m.text ? m.badge : card, m.text ? `หลังแพทย์รับทราบ: ${m.text}` : 'แสดง MEWS · จริง: ไม่มี'));
        expect(bad(rows)).toEqual([]);
      });

      await run.soft('ข้อ 1 ขั้น 4 รีโหลดบอร์ดอีกครั้ง MEWS ยังอยู่', async () => {
        await hideCompareTable(doc!).catch(() => undefined);
        await clearEvidenceMarks(doc!).catch(() => undefined);
        await doc!.waitForTimeout(5_000);
        const card = await boardCardOf(doc!, visit.hn, true);
        const m = await readMews(card);
        await markEvidence(expected(m.text ? m.badge : card, m.text ? `รีโหลดแล้ว: ${m.text}` : 'แสดง MEWS · จริง: ไม่มี'));
        expect(m.text, 'หลังรีโหลด การ์ดต้องยังแสดง MEWS').toMatch(/MEWS\s*\d+/);
      });
      await startClip(doc, 'after');
      // SBH Prod: ปิด Visit ที่การเงินท้ายเทส (ผู้ใช้อนุญาต "สร้าง 1 ราย แล้วปิด Visit") · KEEP = ไม่ปิด (ปิดทีหลังด้วย @SBH-3936-CLOSE)
      if (IS_PROD && !process.env.SBH3936_KEEP) await closeVisit(page, visit, main.note);
      run.finish();
    } finally {
      await closeWindow(doc);
      main.finish();
    }
  });

  // ปิด Visit ของผู้ป่วยที่ระบุ (SBH3936_CLOSE=HN,VN) — ใช้หลังรอบ KEEP บน Prod
  test('ปิด Visit ผู้ป่วยของ SBH-3936 ที่การเงิน', { tag: ['@SBH-3936-CLOSE'], annotation: [linear] }, async ({ page }) => {
    const target = process.env.SBH3936_CLOSE?.split(',');
    test.skip(target?.length !== 2, 'ต้องระบุ SBH3936_CLOSE=HN,VN');
    await closeVisit(page, { hn: target![0], vn: target![1] } as ErVisit, makeRunner(page).note);
  });
});

const IS_PROD = /cortex\.srbrhospital\.com/.test(process.env.BASE_URL ?? '') || /sbh-prod/.test(process.argv.join(' '));

async function closeVisit(page: Page, visit: ErVisit, say: (t: string, d: string) => void) {
  const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
    (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
    (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
  );
  say('หลังเทส', `HN ${visit.hn} · ${visit.vn}: ${result}`);
}
