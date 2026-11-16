import type { Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, trackOpenedErVisits, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, checkStep, clicked, expected, filled, hideCompareTable, holdForClip, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';

// SBH-3916 [Bug][ER][Triage Form] บันทึกคัดกรอง ER บนหน้า Overview 1 ครั้ง ขึ้นแจ้งเตือน "กรอกข้อมูล คัดกรอง ER สำเร็จ" ซ้ำ 2 อัน (เจอบน SBH Prod 6 พ.ย. 2026 จาก SBH-2436)
// การ์ดบั๊กไม่มี TC → Retest ตามข้อ Expected ในการ์ด: บันทึก 1 ครั้งต้องขึ้นแจ้งเตือนสำเร็จ 1 อัน
// เล่นซ้ำแบบเดียวกับตอนเจอบั๊ก (บันทึก 4 ครั้งกับผู้ป่วยเดียวกัน · ขึ้นซ้ำ 3 จาก 4): ไม่เลื่อนจอ ×2 · เลื่อนลงล่างสุดแล้วกด · กดติดกัน 3 ครั้ง
// แต่ละรอบ: แก้ข้อมูล 1 ช่อง → กดบันทึกที่หัวแผง → นับ POST saves + แจ้งเตือนสำเร็จที่ขึ้นใน 30 วินาทีหลังระบบตอบ (MutationObserver จดทุกตัวพร้อมเวลา)
// คลิปต่อรอบ (startClip 'R1'..'R4') · ตารางสรุปท้ายเทส (startClip 'SUM')
// รัน dev-x: npx playwright test --headed --grep @SBH-3916 --no-deps --project=chrome --output=<โฟลเดอร์นอก OneDrive>
// รัน SBH Prod (ผู้ใช้อนุญาต 12 พ.ย. 2026 "ถ้าผ่านให้ทดสอบบน Prod ต่อได้เลย"): npm run card:prod -- --headed --grep @SBH-3916 · รอบแรกใส่ SBH3916_KEEP=1
// SBH3916_VISIT=<HN>,<VN>,<EN> = ใช้ผู้ป่วยที่คัดกรองครั้งแรกแล้ว · ปิด Visit ด้วย --grep @SBH-3916-CLOSE

const TRIAGE_SAVED = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';
const TOAST_WAIT = 150_000;
/** นับแจ้งเตือนสำเร็จที่ขึ้นภายในเวลานี้หลังแจ้งเตือนอันแรก (ตอนเจอบั๊ก อันที่ 2 ตามมา ~2 วินาที) */
const AFTER_FIRST = 15_000;
const SAVES = /\/cortex-api\/clinical-form-groups\/[^/]+\/saves$/;
const firstLine = (error: unknown) => String(error instanceof Error ? error.message : error).split('\n')[0];

async function closeNotices(page: Page) {
  const close = page.locator('.ant-notification-notice-close');
  for (let i = 0; i < 6 && (await close.count()); i++) await close.first().click({ timeout: 3_000 }).catch(() => undefined);
}

/** เลื่อนคอลัมน์ที่มี `over` ด้วยล้อเมาส์จนถึงล่างสุด / บนสุด — คืน scrollTop สุดท้าย */
async function scrollPanel(page: Page, over: Locator, to: 'bottom' | 'top') {
  const box = await over.boundingBox();
  await page.mouse.move((box?.x ?? 400) + 200, 600);
  const position = () =>
    over.evaluate((el) => {
      for (let node: Element | null = el; node && node !== document.documentElement; node = node.parentElement) {
        const cs = getComputedStyle(node);
        if (/(auto|scroll)/.test(cs.overflowY) && node.scrollHeight > node.clientHeight + 2) return { top: node.scrollTop, max: node.scrollHeight - node.clientHeight };
      }
      return { top: 0, max: 0 };
    });
  for (let i = 0; i < 25; i++) {
    const { top, max } = await position();
    if (to === 'bottom' ? top >= max - 2 : top <= 0) break;
    await page.mouse.wheel(0, to === 'bottom' ? 800 : -800);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(600);
  return Math.round((await position()).top);
}

test.describe(`SBH-3916 แจ้งเตือนบันทึกคัดกรอง ER บนหน้า Overview ไม่ขึ้นซ้ำ (${SYSTEM})`, () => {
  test.skip(SYSTEM !== 'dev-x' && SYSTEM !== 'sbh-prod', 'รันได้เฉพาะ Dev-X และ SBH Prod (อนุญาตรายการ์ด R40)');
  test.describe.configure({ timeout: 1_200_000 });

  let opened: Map<string, ErVisit>;
  test.beforeEach(({ page }) => {
    opened = trackOpenedErVisits(page);
  });
  test.afterEach(async ({ page }) => {
    await startClip(page, 'after');
    await hideCompareTable(page);
    if (process.env.SBH3916_KEEP) {
      for (const visit of opened.values()) console.log(`    หลังเทส: เก็บ Visit ไว้ (SBH3916_KEEP) — SBH3916_VISIT=${visit.hn},${visit.vn},${visit.en}`);
      return;
    }
    for (const visit of opened.values()) {
      const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
        (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (error: Error) => `ปิด Visit ไม่สำเร็จ — ${firstLine(error)}`,
      );
      test.info().annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
      console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
    }
  });

  test(
    'ผู้ป่วย AUTO ใหม่: บันทึกคัดกรอง ER บนหน้า Overview 4 รอบ แต่ละรอบขึ้นแจ้งเตือนสำเร็จ 1 อัน (Super_User)',
    { tag: ['@SBH-3916'], annotation: [{ type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3916' }] },
    async ({ page }) => {
      const main = page.getByRole('main');
      const form = erTriagePanel(page);
      const save = erTriageSaveButton(page);
      const triageHeader = main.locator('[class*="_sticky_"]').filter({ has: page.getByRole('heading', { name: 'คัดกรอง ER', exact: true }) }).first();
      const history = main.locator('[class*="_triage-history-item_"]');
      const failures: string[] = [];
      const note = (type: string, description: string) => {
        test.info().annotations.push({ type, description });
        console.log(`    ${type}: ${description}`);
      };
      let visit!: ErVisit;

      // จดแจ้งเตือนทุกตัวพร้อมเวลา (หายเองใน ~4.5 วินาที)
      await page.addInitScript(() => {
        const w = window as unknown as { __notices: { at: number; text: string }[] };
        w.__notices = [];
        new MutationObserver(() => {
          for (const el of document.querySelectorAll('.ant-notification-notice:not([data-seen]),.ant-message-notice:not([data-seen])')) {
            el.setAttribute('data-seen', '1');
            w.__notices.push({ at: Date.now(), text: (el.textContent ?? '').trim() });
          }
        }).observe(document, { childList: true, subtree: true });
      });
      const notices = () => page.evaluate(() => (window as unknown as { __notices?: { at: number; text: string }[] }).__notices ?? []).catch(() => []);
      const clock = (ms: number) => new Date(ms).toLocaleTimeString('th-TH', { hour12: false, timeZone: 'Asia/Bangkok' });
      let saveCount = 0;
      page.on('request', (req) => {
        if (req.method() === 'POST' && SAVES.test(new URL(req.url()).pathname)) saveCount += 1;
      });

      // ช่องที่แก้ก่อนบันทึก: Pain score (ฟอร์มรุ่นเดิม) · ไม่มี → PR สลับ 80 ↔ 84 (dev-x 12 พ.ย. 2026 ฟอร์มรุ่นใหม่ไม่มี Pain score — SBH-3966)
      let painValue = 3;
      let prValue = Number(VITALS_NORMAL.pr) || 80;
      const editTriage = async (): Promise<{ box: Locator; label: string }> => {
        const pain = form.getByRole('combobox').filter({ has: page.getByRole('option', { name: 'Pain score' }) }).first();
        if (await pain.count()) {
          painValue = painValue === 3 ? 4 : 3;
          await pain.selectOption(String(painValue));
          const box = pain.locator('xpath=ancestor::div[.//*[not(self::option)][contains(text(), "Pain score")]][1]');
          return { box: (await box.count()) ? box : pain, label: `Pain score = ${painValue}` };
        }
        prValue = prValue === 80 ? 84 : 80;
        const byName = form.getByRole('spinbutton', { name: 'PR' }).first();
        const pr = (await byName.count()) ? byName : form.locator('[path$="/pulse_heart_beat/rate"] input').first();
        await pr.scrollIntoViewIfNeeded();
        await pr.fill(String(prValue));
        await pr.press('Tab');
        return { box: pr, label: `PR = ${prValue}` };
      };
      const waitFormReady = async () => {
        await expect(form.getByText(/กำลังโหลดข้อมูลต้นทาง|Loading sources/), 'MEWS ต้องโหลดข้อมูลต้นทางเสร็จก่อนบันทึก').toHaveCount(0, { timeout: 45_000 });
        await page.waitForTimeout(3_000); // ให้ร่างของช่องที่เพิ่งแก้เก็บเสร็จ
      };

      type Round = { name: string; how: string; posts: number; toasts: { at: number; text: string }[]; clickedAt: number; respondedIn: number };
      const rounds: Round[] = [];

      /** 1 รอบ: แก้ข้อมูล → (เลื่อนจอ) → กดบันทึก (1 หรือ 3 ครั้ง) → นับ POST saves + แจ้งเตือนสำเร็จ */
      const round = async (no: number, how: string, opts: { scroll: 'top' | 'bottom'; clicks: 1 | 3 }) => {
        const title = `รอบ ${no} — ${how}`;
        await closeNotices(page);
        await scrollPanel(page, form, 'top');
        await startClip(page, `R${no}`);
        const ok = await checkStep(page, `SBH-3916 ${title}`, async () => {
          const { box, label } = await editTriage();
          await markEvidence(filled(box, label));
          await snapEvidence(page, `R${no} กรอก — แก้ ${label.split(' ')[0]}`);
          await scrollPanel(page, form, opts.scroll);
          await waitFormReady();
          await markEvidence(clicked(save, opts.clicks === 3 ? 'กดบันทึกติดกัน 3 ครั้ง' : `บันทึก (${opts.scroll === 'bottom' ? 'หลังเลื่อนลงล่างสุด' : 'ไม่เลื่อนจอ'})`));
          await snapEvidence(page, `R${no} ก่อนกด — บันทึก`);
          const postsBefore = saveCount;
          const done = waitForApi(page, 'POST', SAVES, 90_000);
          const clickedAt = Date.now();
          await save.click();
          if (opts.clicks === 3) {
            await save.click({ force: true, timeout: 2_000 }).catch(() => undefined);
            await save.click({ force: true, timeout: 2_000 }).catch(() => undefined);
          }
          await expectOk(await done, 'บันทึกฟอร์มคัดกรอง ER');
          const respondedIn = (Date.now() - clickedAt) / 1000;
          // แจ้งเตือนอันแรก → hover ทันที (antd หยุดนับเวลาปิดเอง ~4.5 วิ) แล้วตีกรอบ + ถ่าย
          // dev-x 12 พ.ย. 2026 รอบ 1: รอ 2.5 วิก่อนถ่าย แจ้งเตือนหายก่อนถ่ายทั้ง 4 รอบ (เครื่องช้า มีเทสเปิดจออื่นรันซ้อน)
          // → ค้างเมาส์ไว้อีก 3 วิ (ตอนเจอบั๊ก อันที่ 2 ตามมา ~2 วิ) แล้วถ่ายอีกภาพ ให้เห็นว่ามีกี่อันบนจอ
          const stack = page.locator('.ant-notification-notice').filter({ hasText: TRIAGE_SAVED });
          const first = stack.first();
          const shown = await first.waitFor({ state: 'visible', timeout: TOAST_WAIT }).then(() => true, () => false);
          if (shown) {
            await first.hover({ timeout: 2_000 }).catch(() => undefined);
            // SBH Prod 14 พ.ย. 2026: ป้าย Expected บนปุ่มบันทึกชวนสับสน (Expected ของการ์ดคือจำนวนแจ้งเตือน) → ป้าย กด
            // Dev-X 16 พ.ย. 2026: รอบที่เลื่อนลงล่างสุด (R3 / R4) ฟอร์มโหลดใหม่หลังบันทึก กรอบหัวแผงค้างพิกัดเก่าลอยทับแถว MEWS → ตีกรอบแจ้งเตือนอย่างเดียว
            await markEvidence(
              alerted(first, TRIAGE_SAVED),
              ...(opts.scroll === 'bottom' ? [] : [clicked(triageHeader, 'บันทึกที่หัวแผงคัดกรอง ER')]),
            ).catch(() => undefined);
            await snapEvidence(page, `R${no} หลังกด — แจ้งเตือน`);
            // SBH Prod 13 พ.ย. 2026: อันที่ 2 ขึ้นหลังอันแรก ~1.7 วิ แล้วหายเองใน ~4.5 วิ (hover อันแรกไม่หยุดอันที่ 2)
            // → รอจนเห็น 2 อัน (สูงสุด 3 วิ) แล้วถ่ายทันที — รอ 3 วิตายตัวทำให้ภาพ R2 / R4 ไม่เหลือแจ้งเตือน
            await expect.poll(() => stack.count(), { timeout: 3_000, intervals: [200] }).toBeGreaterThan(1).catch(() => undefined);
            const visibleNow = await stack.count();
            const all = page.locator('.ant-notification').filter({ has: first }).first();
            await markEvidence(
              visibleNow === 1 ? expected(first, 'แจ้งเตือนสำเร็จ 1 อัน') : expected(all, `แจ้งเตือนสำเร็จ 1 อัน · จริง: ${visibleNow} อัน`),
            ).catch(() => undefined);
            await snapEvidence(page, `R${no} หลังกด — นับแจ้งเตือน`);
            await page.mouse.move(700, 600);
          }
          // รอให้อันที่ตามมา (ถ้ามี) ขึ้นครบ แล้วนับจาก log
          const firstAt = (await notices()).find((n) => n.at >= clickedAt && n.text.includes(TRIAGE_SAVED))?.at ?? Date.now();
          await page.waitForTimeout(Math.max(0, firstAt + AFTER_FIRST - Date.now()));
          const toasts = (await notices()).filter((n) => n.at >= clickedAt && n.text.includes(TRIAGE_SAVED));
          const r: Round = { name: `รอบ ${no}`, how, posts: saveCount - postsBefore, toasts, clickedAt, respondedIn };
          rounds.push(r);
          note(`รอบ ${no}`, `${how} · กดบันทึก ${clock(clickedAt)} · ระบบตอบ ${respondedIn.toFixed(1)} วิ · POST saves ${r.posts} ครั้ง · แจ้งเตือนสำเร็จ ${toasts.length} อัน${toasts.length ? ` (${toasts.map((t) => `${clock(t.at)} +${((t.at - clickedAt) / 1000).toFixed(1)} วิ`).join(' / ')})` : ''}`);
          expect(shown, `Expected: แสดงแจ้งเตือน "${TRIAGE_SAVED}"`).toBe(true);
          expect(toasts.length, `Expected: บันทึก 1 ครั้ง แจ้งเตือน "${TRIAGE_SAVED}" 1 อัน`).toBe(1);
        }).then(
          () => true,
          (error: unknown) => {
            failures.push(`${title} — ${firstLine(error)}`);
            console.log(`    ✗ ${title} — ${firstLine(error)}`);
            return false;
          },
        );
        await closeNotices(page);
        return ok;
      };

      // ---------- เตรียมผู้ป่วย: คัดกรองครั้งแรกแล้วหน้าเปลี่ยนเป็น Overview ----------
      const reuse = (process.env.SBH3916_VISIT ?? '').split(',').filter(Boolean);
      if (reuse.length === 3) {
        visit = { hn: reuse[0], vn: reuse[1], en: reuse[2] };
        note('ผู้ป่วยเดิม', `HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
        await gotoVisit(page, visit);
      } else {
        await checkStep(page, 'เตรียม — เปิด Visit ER ผู้ป่วย AUTO ใหม่ แล้วบันทึกคัดกรองครั้งแรก ESI 3', async () => {
          await gotoErDashboard(page);
          const patient = newTestPatient('Toast3916');
          visit = await registerAndOpenErVisit(page, patient);
          note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · VN ${visit.vn} · EN ${visit.en} · SBH3916_VISIT=${visit.hn},${visit.vn},${visit.en}`);
          await dismissToast(page, 'สร้าง Visit สำเร็จ');
          await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
          const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 90_000);
          const startedAt = Date.now();
          await saveErTriageForm(page, `บันทึกคัดกรองครั้งแรก ${visit.en}`);
          await expectOk(await zoned, `ส่งเข้าโซน ${visit.en}`);
          await expect(main.getByText('Clinical Summary', { exact: true }).first(), 'บันทึกคัดกรองแล้วหน้าต้องเปลี่ยนเป็น Overview').toBeVisible({ timeout: 60_000 });
          await page.waitForTimeout(5_000);
          const first = (await notices()).filter((n) => n.at >= startedAt && n.text.includes(TRIAGE_SAVED));
          note('คัดกรองครั้งแรก (ข้อสังเกต · ไม่ใช่หน้า Overview)', `แจ้งเตือนสำเร็จ ${first.length} อัน`);
          await closeNotices(page);
        });
      }
      await expect(form.getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }), 'หน้า Overview ต้องมีฟอร์ม คัดกรอง ER').toBeVisible({ timeout: 90_000 });
      await expect(save, 'ปุ่มบันทึกของคัดกรอง ER ต้องกดได้').toBeEnabled({ timeout: 30_000 });
      await page.waitForTimeout(3_000);

      // ---------- 4 รอบแบบเดียวกับตอนเจอบั๊ก ----------
      await round(1, 'แก้ข้อมูลแล้วกดบันทึก ไม่เลื่อนจอ', { scroll: 'top', clicks: 1 });
      await round(2, 'แก้ข้อมูลแล้วกดบันทึก ไม่เลื่อนจอ (ซ้ำ)', { scroll: 'top', clicks: 1 });
      await round(3, 'แก้ข้อมูล เลื่อนลงล่างสุดของฟอร์ม แล้วกดบันทึก', { scroll: 'bottom', clicks: 1 });
      await round(4, 'แก้ข้อมูล เลื่อนลงล่างสุด แล้วกดบันทึกติดกัน 3 ครั้ง', { scroll: 'bottom', clicks: 3 });

      // ---------- สรุป ----------
      await scrollPanel(page, form, 'top');
      await startClip(page, 'SUM');
      await checkStep(page, 'SBH-3916 สรุป — แจ้งเตือนสำเร็จต่อการบันทึก 1 ครั้ง', async () => {
        const rows: CompareRow[] = rounds.map((r) => ({
          label: `${r.name}: ${r.how}`,
          values: [String(r.posts), r.toasts.length ? `${r.toasts.length} (${r.toasts.map((t) => clock(t.at)).join(' / ')})` : '0', '1'],
          same: r.toasts.length === 1,
        }));
        const table = await showCompareTable(page, `SBH-3916 บันทึกคัดกรอง ER บนหน้า Overview (${SYSTEM}) — แจ้งเตือน "${TRIAGE_SAVED}" ต่อการบันทึก`, ['POST saves', 'แจ้งเตือนสำเร็จ (เวลา)', 'Expected'], rows, { side: 'bottom' });
        await markEvidence(expected(table, rounds.every((r) => r.toasts.length === 1) ? 'ทุกรอบ แจ้งเตือน 1 อัน' : 'ทุกรอบ 1 อัน · จริง: มีรอบที่ขึ้นซ้ำ'));
        await holdForClip(page, 3_000);
        note('ประวัติการคัดกรอง (ข้อสังเกต)', `${await history.count()} รายการบนหน้า Overview`);
      });
      await hideCompareTable(page);

      const log = await notices();
      await test.info().attach('แจ้งเตือนทั้งหมดที่ขึ้นระหว่างเทส', { body: JSON.stringify(log.map((n) => ({ at: clock(n.at), text: n.text })), null, 2), contentType: 'application/json' });
      expect(rounds.length, 'ต้องเล่นครบ 4 รอบ').toBe(4);
      expect(failures, 'รอบที่ไม่ผ่าน').toEqual([]);
    },
  );

  test('ปิด Visit ของผู้ป่วยใน SBH3916_VISIT ที่การเงิน (หลังรันด้วย SBH3916_KEEP)', { tag: ['@SBH-3916-CLOSE'] }, async ({ page }) => {
    const [hn, vn, en] = (process.env.SBH3916_VISIT ?? '').split(',');
    test.skip(!hn || !vn, 'ต้องใส่ SBH3916_VISIT=<HN>,<VN>,<EN>');
    const closed = await closeVisitAtCashier(page, hn, vn);
    console.log(`    ปิด Visit HN ${hn} · ${vn} · ${en ?? '-'}: ${closed.result}`);
  });
});
