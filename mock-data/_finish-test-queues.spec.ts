/**
 * จบคิวผู้ป่วยทดสอบที่ค้างบนจอ ER TV (UAT-ER-11 จบคิวใน finally ไม่สำเร็จ — 14 พ.ย. 2026)
 * ใช้: FINISH_QUEUES="<HN>:<EN>:<คิว>,..." npx playwright test -c playwright.sbh-prod.config.ts _finish-test-queues --headed
 * กดเฉพาะปุ่ม "จบคิว <เลข>" ของ EN ที่ระบุ (POST …/queue-complete) — ไม่แตะผู้ป่วยอื่น
 */
import { expectOk, waitForApi } from '../helpers/functions/er';
import { erListCell, erListRow, filterErListByHn, gotoErPatientList } from '../helpers/functions/er-list';
import { fetchTvBoard } from '../helpers/functions/er-tv-queue';
import { expect, test } from './fixtures';

const items = (process.env.FINISH_QUEUES ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
  const [hn, en, queue] = s.split(':');
  return { hn, en, queue };
});

test('จบคิวผู้ป่วยทดสอบที่ค้างบนจอ ER TV', async ({ page }) => {
  test.skip(!items.length, 'ไม่ได้ระบุ FINISH_QUEUES');
  for (const p of items) {
    await gotoErPatientList(page);
    await filterErListByHn(page, p.hn);
    const row = erListRow(page, p.en);
    await expect(row, `ต้องเจอแถว ${p.en}`).toBeVisible({ timeout: 30_000 });
    const cell = await erListCell(page, row, 'คิว');
    const button = cell.getByRole('button', { name: `จบคิว ${p.queue}`, exact: true });
    if (!(await button.isVisible().catch(() => false))) {
      console.log(`  ${p.queue}: ไม่มีปุ่มจบคิว (${(await cell.innerText()).replace(/\s+/g, ' ')})`);
      continue;
    }
    await button.scrollIntoViewIfNeeded();
    const done = waitForApi(page, 'POST', /\/cortex-api\/er\/encounters\/[^/]+\/queue-complete$/, 30_000);
    // 14 พ.ย. 2026: ปุ่มถูกคอลัมน์ ESI ที่ตรึงไว้บัง คลิกตามพิกัดโดนแถว → เปิดหน้าผู้ป่วยแทน → ส่ง click ที่ปุ่มโดยตรง
    await button.dispatchEvent('click');
    const confirm = page.locator('.ant-popconfirm-buttons .ant-btn-primary, .ant-modal-confirm-btns .ant-btn-primary').filter({ visible: true }).first();
    if (await confirm.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) await confirm.click();
    await expectOk(await done, `จบคิว ${p.queue}`);
    console.log(`  ${p.queue}: จบคิวแล้ว`);
  }
  const after = await fetchTvBoard(page).catch(() => undefined);
  if (after) console.log(`  จอ TV หลังจบคิว: กำลังเรียก ${after.activeCall?.queueNumber ?? '(ไม่มี)'} · เรียกแล้ว ${after.calledCalls.map((c) => c.queueNumber).join(', ') || '(ไม่มี)'}`);
});
