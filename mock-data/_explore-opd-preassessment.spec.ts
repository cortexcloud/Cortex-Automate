// สำรวจ (ไม่กรอก · ไม่บันทึก): แบบคัดกรอง OPD รุ่นใหม่ "General OPD pre-assessment" ในแท็บคำขอ Walk-in — SBH Prod 16 พ.ย. 2026
// helper เดิม preAssessmentFromWalkIn หา <sbh-general-opd-pre-assessment-v2> ไม่เจอแล้ว (TORM-OPD)
// รัน: EXPLORE_HN=<HN> npx playwright test -c playwright.sbh-prod.config.ts _explore-opd-preassessment --headed
import { expect, test } from './fixtures';
import { selectOpdUnit } from '../helpers/functions/opd-activity';
import { OPD } from './bizsim-opd';

test('สำรวจแบบคัดกรอง OPD รุ่นใหม่', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const hn = process.env.EXPLORE_HN ?? '';
  expect(hn, 'ตั้ง EXPLORE_HN').toBeTruthy();
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  const main = page.getByRole('main');
  await main.getByPlaceholder('ค้นหา HN').waitFor({ timeout: 120_000 });
  const row = main.locator('tr.ant-table-row').filter({ hasText: hn }).first();
  await expect(async () => {
    await main.getByRole('tab', { name: /^คำขอ Walk-in/ }).click();
    await expect(row).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 90_000 });
  await row.getByRole('button', { name: 'แบบคัดกรอง' }).click();
  const drawer = page.getByRole('dialog').filter({ hasText: 'แบบคัดกรอง' }).first();
  await expect(drawer.getByText('Vital signs general').first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(5_000);
  const dump = await drawer.evaluate((root) => {
    const out: string[] = [];
    const walk = (s: Element | ShadowRoot, depth: number) => {
      for (const el of Array.from(s.children)) {
        const tag = el.tagName.toLowerCase();
        const h = el as HTMLElement;
        if (/^h\d$/.test(tag) || el.getAttribute('role') === 'heading') out.push(`[H] ${h.innerText?.trim().slice(0, 80)}`);
        if (tag === 'input' || tag === 'textarea' || tag === 'select') {
          const i = el as HTMLInputElement;
          const opts = tag === 'select' ? ` opts=${Array.from((el as HTMLSelectElement).options).slice(0, 8).map((o) => o.text).join('/')}` : '';
          out.push(`[${tag}${i.type ? `:${i.type}` : ''}] ph="${i.placeholder ?? ''}" aria="${el.getAttribute('aria-label') ?? ''}" path="${el.closest('[path]')?.getAttribute('path') ?? ''}"${opts}`);
        }
        if (el.getAttribute('role') === 'combobox' || /^mb-select|^sl-select/.test(tag)) out.push(`[combo ${tag}] "${h.innerText?.trim().slice(0, 40)}" path="${el.getAttribute('path') ?? el.closest('[path]')?.getAttribute('path') ?? ''}"`);
        if (tag === 'button' && h.innerText?.trim()) out.push(`[btn] ${h.innerText.trim().slice(0, 40)}`);
        if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!, depth + 1);
        walk(el, depth + 1);
      }
    };
    walk(root, 0);
    return out;
  });
  const text = (await drawer.innerText()).replace(/\n+/g, ' ¦ ').slice(0, 3000);
  console.log(`TEXT: ${text}`);
  for (const line of [...new Set(dump)].slice(0, 200)) console.log(`DUMP ${line}`);
  await page.keyboard.press('Escape');
});
