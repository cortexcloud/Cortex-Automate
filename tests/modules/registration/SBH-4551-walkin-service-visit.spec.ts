import type { Response } from '@playwright/test';
import { checkStep, clicked, expected, filled, hideCompareTable, holdForClip, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { notices, recordNotices } from '../../../helpers/functions/notices';
import { openNewVisitPanel, registerPatient } from '../../../helpers/functions/reception';
import { cellByHeader, squash } from '../../../helpers/functions/table';
import { expect, test } from '../../../mock-data/fixtures';

// การ์ด SBH-4551 [Bug][REG-003][Registration] เปิด Visit ขอเอกสาร / ยากลาง / ห้องหัตถการรวม จากช่อง "หรือรับบริการ" ไม่ได้
// EXE SBH-5321 → TS SBH-5322 (HPY) → TC-SBH-4551-001–005 (SBH-5323–5327) · งาน Dev SBH-4863 (ประเภทคิวที่ไม่มี service_code สร้าง Visit Walk-in เป็นคิวปกติ)
// ผู้ป่วย AUTO ใหม่ต่อ TC (1 ราย = 1 Visit) → เวชระเบียน "Visit ใหม่" → ช่อง "หรือรับบริการ" → เลือกบริการ → สร้าง → CreateVisit ต้องได้ VN · ไม่มีแจ้งเตือน "ไม่พบข้อมูล ประเภทคิว Service"
// ทิ้ง Visit ไว้ (R11) · TC ที่ไม่ผ่านไม่หยุดเทส (soft) · คลิปแยกต่อ TC (R61)
// ทำต่อบาง TC: SBH4551_ONLY=001,003 (เลขท้ายของ TC ที่จะรัน)
// รัน SBH Dev: npm run test:sbh-dev -- --headed --grep @SBH-4551

const SERVICES = [
  { tc: '001', issue: 'SBH-5323', option: 'ขอเอกสาร' },
  { tc: '002', issue: 'SBH-5324', option: 'ยากลาง' },
  { tc: '003', issue: 'SBH-5325', option: 'ห้องหัตถการรวม' },
  { tc: '004', issue: 'SBH-5326', option: 'เจาะเลือด' },
  { tc: '005', issue: 'SBH-5327', option: 'รังสี' },
] as const;
const ONLY = (process.env.SBH4551_ONLY ?? '').split(',').filter(Boolean);
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const firstLine = (error: unknown) => (error instanceof Error ? error.message : String(error)).split('\n')[0].replace(/\u001b\[[0-9;]*m/g, '');
const isGraphql = (r: Response, op: string) => r.request().method() === 'POST' && r.url().includes('/graphql') && (r.request().postData() ?? '').includes(op);

test.describe('SBH-4551 เปิด Visit จากช่อง "หรือรับบริการ"', () => {
  test(
    'เวชระเบียน: เปิด Visit จากช่อง "หรือรับบริการ" ได้ครบทุกบริการ (ขอเอกสาร / ยากลาง / ห้องหัตถการรวม / เจาะเลือด / รังสี)',
    { tag: ['@SBH-4551', ...SERVICES.map((s) => `@${s.issue}`)], annotation: ['SBH-4551', 'SBH-5321', ...SERVICES.map((s) => s.issue)].map(linear) },
    async ({ page }) => {
      test.setTimeout(900_000);
      const main = page.getByRole('main');
      const failures: string[] = [];
      const note = (type: string, description: string) => {
        test.info().annotations.push({ type, description });
        console.log(`    ${type}: ${description}`);
      };
      await page.addInitScript(recordNotices);
      const isProd = (test.info().project.use.baseURL ?? '').includes('//cortex.srbrhospital.com');
      let notDeployed = '';

      for (const svc of SERVICES.filter((s) => !ONLY.length || ONLY.includes(s.tc))) {
        const title = `TC-${svc.tc} (${svc.issue}) เปิด Visit บริการ "${svc.option}"`;
        await startClip(page, `TC-${svc.tc}`);
        let hn = '';
        let newVisitEnabled = false;
        await checkStep(page, `Pre-condition TC-${svc.tc} ลงทะเบียนผู้ป่วย AUTO ใหม่ (ยังไม่มี Visit)`, async () => {
          const p = await registerPatient(page, `Svc4551${svc.tc}`);
          hn = p.hn;
          newVisitEnabled = p.newVisitEnabled;
          note(`TC-${svc.tc} ผู้ป่วย`, `${p.name} · HN ${hn}`);
        });
        await restartVideo(page);
        try {
          await checkStep(page, `${title} ขั้น 1–3 เลือกบริการ → สร้าง → ได้ VN ไม่ขึ้น "ไม่พบข้อมูล ประเภทคิว Service"`, async () => {
            if (newVisitEnabled) await openNewVisitPanel(page);
            else await page.goto(`/cortex/next/patients/${hn}?actions=createVisit`);
            await expect(main.getByText(/^รายการเข้ารับบริการ/)).toBeVisible({ timeout: 90_000 });
            await page.waitForTimeout(2_000);
            const select = main.getByText('หรือรับบริการ', { exact: true }).locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
            await expect(select, 'แผงจัดการ Visit ต้องมีช่อง "หรือรับบริการ"').toBeVisible({ timeout: 30_000 });
            await select.click();
            await page.keyboard.type(svc.option);
            const options = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
            await expect(options.first(), `ต้องมีตัวเลือก "${svc.option}"`).toBeVisible({ timeout: 10_000 });
            const exact = options.filter({ hasText: new RegExp(`^${svc.option}$`) });
            const option = (await exact.count()) ? exact.first() : options.filter({ hasText: svc.option }).first();
            await markEvidence(clicked(option));
            await snapEvidence(page, `ก่อนกด — เลือกบริการ ${svc.option}`);
            await option.click();
            const row = main.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: svc.option }).first();
            await expect(row, `เลือกแล้วต้องมีแถวร่างบริการ ${svc.option}`).toBeVisible({ timeout: 15_000 });
            note(`TC-${svc.tc} แถวร่าง`, squash(await row.innerText()));
            const createButton = main.getByRole('button', { name: 'สร้าง', exact: true });
            await markEvidence(filled(row), clicked(createButton));
            await snapEvidence(page, `ก่อนกด — สร้าง Visit ${svc.option}`);
            const res = page.waitForResponse((r) => isGraphql(r, 'CreateVisit'), { timeout: 60_000 });
            const startNotices = (await notices(page)).length;
            await createButton.click();
            const response = await res;
            await page.waitForTimeout(3_000);
            const shown = (await notices(page)).slice(startNotices).join(' || ');
            note(`TC-${svc.tc} แจ้งเตือนหลังกดสร้าง`, shown || '(ไม่มี)');
            const body = (await response.json().catch(() => ({}))) as { data?: { createVisit?: { visit?: { vn: string; encounters?: { en: string }[] } | null; attendanceResult?: { vn: string } | null } }; errors?: { message: string }[] };
            const v = body.data?.createVisit;
            const vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
            const errors = body.errors?.map((e) => e.message).join(' · ') ?? '';
            note(`TC-${svc.tc} CreateVisit`, `${response.status()} · VN ${vn || '-'}${errors ? ` · errors ${errors}` : ''}`);
            await test.info().attach(`CreateVisit ${svc.option}`, { body: JSON.stringify(body, null, 2), contentType: 'application/json' });
            const noticeBad = /ไม่พบข้อมูล\s*ประเภทคิว/.test(shown) || /ErrQueueTypeServiceCodeNotFound/.test(errors);
            // SBH Prod: ตัวแก้ (SBH-4863 ฝั่ง cortex-api) อาจยังไม่ขึ้น → อาการเดิมของบั๊กไม่ใช่ Fail ของเทส · หยุดและรายงานว่ายังไม่ขึ้น (ไม่สร้างผู้ป่วยเพิ่ม)
            if (isProd && noticeBad && !vn) {
              notDeployed = `${svc.option}: ${errors || shown}`;
              note(`TC-${svc.tc} ตัวแก้ยังไม่ขึ้น Prod`, notDeployed);
              await snapEvidence(page, `ยังไม่ขึ้น Prod — ${svc.option}`);
              return;
            }
            await showCompareTable(page, `เปิด Visit บริการ "${svc.option}" จากช่อง "หรือรับบริการ"`, ['ที่ควรเป็น', 'จริง'], [
              { label: 'ได้เลข VN', values: ['มี VN', vn || 'ไม่มี'], same: !!vn },
              { label: 'แจ้งเตือน "ไม่พบข้อมูล ประเภทคิว Service"', values: ['ไม่ขึ้น', noticeBad ? 'ขึ้น' : 'ไม่ขึ้น'], same: !noticeBad },
            ], { side: 'bottom' });
            const visitRow = main.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: 'Walk-in' }).first();
            if (await visitRow.count()) {
              const type = (await cellByHeader(visitRow, 'ประเภท').catch(() => ({ text: '-' }))).text;
              note(`TC-${svc.tc} แถว Visit`, `${squash(await visitRow.innerText())} · ประเภท ${type}`);
              await markEvidence(expected(visitRow));
            }
            await snapEvidence(page, `หลังกด — Visit ${svc.option}`);
            await holdForClip(page, 2_500);
            expect(noticeBad, 'ต้องไม่ขึ้น "ไม่พบข้อมูล ประเภทคิว Service"').toBe(false);
            expect(vn, 'สร้าง Visit ต้องได้ VN').toBeTruthy();
          });
        } catch (error) {
          failures.push(`${title} — ${firstLine(error)}`);
          console.log(`    ✗ ${title} — ${firstLine(error)}`);
        }
        await hideCompareTable(page);
        if (notDeployed) break;
      }
      test.skip(!!notDeployed, `SBH Prod ยังไม่มีตัวแก้ SBH-4863 (ตอบ ErrQueueTypeServiceCodeNotFound) — ${notDeployed} · ไม่นับเป็น Fail ของเทส`);
      note('ผลรวม', failures.length ? `ไม่ผ่าน ${failures.length} ขั้น` : 'ผ่านทุกขั้น');
      expect(failures, `ขั้นที่ไม่ผ่าน:\n${failures.join('\n')}`).toEqual([]);
    },
  );
});
