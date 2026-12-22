import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, checkStep, clicked, expected, filled, hideCompareTable, holdForClip, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import {
  ACTIVITY_STATUS_LABEL,
  activityIcon,
  activityIconTone,
  activityPopover,
  activityTaskButton,
  activityTaskRow,
  activityTooltip,
  activityTrigger,
  checkInFromOpdList,
  expectedActivityTone,
  fetchActivityTasks,
  gotoActivityTaskList,
  opdListRow,
  orderFromOpdPanel,
  readActivityPopover,
  runActivityTaskAction,
  selectOpdUnit,
  thaiDateTime,
  type ActivityTaskInfo,
} from '../../../helpers/functions/opd-activity';
import { expectPatientInfo, fillNewPatientForm, gotoReception, newPatientButton, openNewVisitPanel, receptionFrame, saveNewPatient, saveNewPatientButton } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import type { Locator, Page } from '@playwright/test';
import { makeRunner } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { sendOrders } from '../../../helpers/functions/compound-order';
import { addProcedure, openCpoe } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { checkInActivity, gotoActivityRoom, markActivityDone } from '../../../mock-data/station-act';
import { addCoverageFirst, openOpdVisit, scheduleWalkInRequest } from '../../../mock-data/uat-er';
import { recordMenu } from '../../../mock-data/uat-play';

// การ์ด SBH-1103 [Activity] Display หัตถการในหน้าต่างๆ — EXE SBH-2587 → SC SBH-2588 → TC-001–004 (SBH-2589–2592)
// 1 เทส = 1 flow (R9): ผู้ป่วย AUTO ใหม่ ลงทะเบียน + Visit OPD ที่เวชระเบียน (R53) → เช็คอินจากรายการผู้ป่วยนอก → สั่งหัตถการ ECG (89.52)
//   → TC-001 ไอคอนในรายการ · TC-002 popover "สถานะหัตถการ" · TC-003 ทำหัตถการที่ห้อง Echo แล้วสถานะ "ทำแล้ว" · TC-004 หน้าประวัติ EN (เก็บภาพให้ผู้ใช้ตัดสิน — การ์ดไม่ระบุว่าแสดงอะไร)
// ต้องเช็คอิน Visit OPD ก่อนสั่ง ไม่งั้นงานหัตถการไม่มี EN หัตถการ แล้วห้องหัตถการเช็คอินไม่ได้ (500 "activity task … has no active item with an encounter (EN)")
// TC ที่ไม่ผ่านไม่หยุดเทส (soft) — เทสจบไม่ผ่านพร้อมรายการขั้น
// ทำต่อกับผู้ป่วยเดิม (เช็คอินแล้ว): SBH1103_VISIT=<HN>,<VN>,<EN> · สั่งหัตถการไว้แล้ว: เติม SBH1103_SKIP_ORDER=1
// รันบน dev-x: npx playwright test --headed --grep @SBH-1103

const CODE = '89.52'; // Electrocardiogram (ECG) — category ECG ไปห้อง Echo
const ROOM = 'ห้อง Echo';
const TC1 = 'TC-001 (SBH-2589)';
const TC2 = 'TC-002 (SBH-2590)';
const TC3 = 'TC-003 (SBH-2591)';
const TC4 = 'TC-004 (SBH-2592)';
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const firstLine = (error: unknown) => (error instanceof Error ? error.message : String(error)).split('\n')[0].replace(/\u001b\[[0-9;]*m/g, '');

test.describe('SBH-1103 แสดงหัตถการและสถานะหัตถการนอกหน้า Order', () => {
  test.skip(() => !!process.env.BASE_URL?.includes('srbrhospital'), 'รอบนี้ผู้ใช้สั่งรันบน dev-x เท่านั้น');

  test(
    'ผู้ป่วย AUTO ใหม่: Visit OPD → สั่งหัตถการ ECG → ไอคอน / popover สถานะหัตถการในรายการผู้ป่วยนอก → ทำแล้วที่ห้อง Echo → ประวัติ EN (Super_User)',
    { tag: ['@SBH-1103', '@SBH-2589', '@SBH-2590', '@SBH-2591', '@SBH-2592'], annotation: ['SBH-1103', 'SBH-2589', 'SBH-2590', 'SBH-2591', 'SBH-2592'].map(linear) },
    async ({ page }) => {
      test.setTimeout(900_000);
      const main = page.getByRole('main');
      const authorization = trackAuthorization(page);
      const failures: string[] = [];
      const note = (type: string, description: string) => {
        test.info().annotations.push({ type, description });
        console.log(`    ${type}: ${description}`);
      };
      const soft = (title: string, body: () => Promise<void>) =>
        checkStep(page, title, body).then(
          () => true,
          (error: unknown) => {
            failures.push(`${title} — ${firstLine(error)}`);
            console.log(`    ✗ ${title} — ${firstLine(error)}`);
            return false;
          },
        );

      let [hn, vn, en] = (process.env.SBH1103_VISIT ?? '').split(',');
      let tasks: ActivityTaskInfo[] = [];
      const loadTasks = async () => (tasks = await fetchActivityTasks(page, authorization(), { hn, vn }));

      if (!hn) {
        const patient = newTestPatient('Proc1103');
        await checkStep(page, 'Pre-condition ลงทะเบียนผู้ป่วย AUTO ใหม่ที่เวชระเบียน', async () => {
          await gotoReception(page);
          await markEvidence(clicked(newPatientButton(page)));
          await fillNewPatientForm(page, patient);
          const f = receptionFrame(page);
          const save = saveNewPatientButton(page);
          await save.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
          await markEvidence(filled(f.getByTestId('firstName')), filled(f.getByTestId('familyName')), filled(f.getByTestId('birthDate')), clicked(save));
          await snapEvidence(page, 'ก่อนกด — บันทึกผู้ป่วยใหม่');
          hn = await saveNewPatient(page);
          console.log(`    ผู้ป่วย: ${patient.firstName} ${patient.familyName} · HN ${hn}`);
          await expectPatientInfo(page);
          await markEvidence(expected(main.getByText(`HN ${hn}`, { exact: true }).first()));
        });
        await checkStep(page, 'Pre-condition เปิด Visit OPD แผนกอายุรกรรม (แพทย์ นาย ทดสอบ มานะ)', async () => {
          await openNewVisitPanel(page);
          const opd = await openOpdVisit(page);
          vn = opd.vn;
          en = opd.en;
          note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${hn} · ${vn} · EN (OPD) ${en} · ${opd.clinic} · ${opd.doctor}`);
          console.log(`    ทำต่อกับรายเดิม: SBH1103_VISIT=${hn},${vn},${en}`);
          await markEvidence(expected(main.getByRole('row').filter({ hasText: 'Walk-in' }).first()));
        });
        await checkStep(page, 'Pre-condition เช็คอิน Visit OPD จากรายการผู้ป่วยนอก', async () => {
          await selectOpdUnit(page);
          const row = await opdListRow(page, hn);
          await markEvidence(expected(row.getByText(`HN ${hn}`)), clicked(row.getByRole('button', { name: /เช็คอิน$/ })));
          await snapEvidence(page, 'ก่อนกด — เช็คอิน Visit OPD');
          await checkInFromOpdList(page, row);
          await markEvidence(expected(row));
        });
      } else {
        note('ผู้ป่วย', `ผู้ป่วยเดิม HN ${hn} · ${vn} · EN (OPD) ${en}`);
        // เปิดหน้าแอปก่อน ให้มี Authorization header ไว้เรียก API
        await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}`);
        await expect(main.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
      }

      // TC-001 ขั้น 1 (ใช้ร่วมกับ TC-002 / 003 / 004): แพทย์สั่งหัตถการ 1 รายการ
      if (!process.env.SBH1103_SKIP_ORDER) {
        await checkStep(page, `${TC1} ขั้น 1 สั่งหัตถการ ECG (${CODE}) ให้ผู้ป่วย OPD ใน Visit วันนี้`, async () => {
          await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}`);
          await orderFromOpdPanel(page, CODE, async (send) => {
            await markEvidence(expected(main.getByRole('row').filter({ hasText: `[${CODE}]` }).first()), clicked(send));
            await snapEvidence(page, 'ก่อนกด — ส่งคำสั่งหัตถการ');
          });
          await expect.poll(async () => (await loadTasks()).length, { message: 'ส่งคำสั่งแล้วต้องเกิดงานหัตถการของ Visit นี้', timeout: 30_000 }).toBeGreaterThan(0);
          // งานที่สั่งจาก ER ได้ EN หัตถการ (Encounter ACTIVITY) ทันที · dev-x 15 ต.ค. 2026: สั่งจาก OPD (เช็คอินแล้ว) งานไม่ได้ EN → ห้องหัตถการเช็คอินไม่ได้ (500) — จดไว้ ไม่หยุดเทส
          const gotEn = await expect.poll(async () => (await loadTasks()).some((t) => t.en), { timeout: 20_000 }).toBe(true).then(() => true, () => false);
          if (!gotEn) note('EN หัตถการ', 'สั่งแล้ว 20 วินาที งานหัตถการยังไม่มี EN หัตถการ (en ว่าง)');
          await markEvidence(expected(main.getByRole('row').filter({ hasText: `[${CODE}]` }).first()));
        });
      }
      await loadTasks();
      const item = tasks.flatMap((t) => t.items)[0];
      note('งานหัตถการ (API)', tasks.map((t) => `task ${t.id} · vn ${t.vn} · en ${t.en ?? '-'} · ${t.latestStatusCode} · [${t.items.map((i) => `${i.name} ${i.latestStatusCode} due ${i.serviceDue} acc ${i.accessionNo}`).join(', ')}]`).join(' | '));
      await test.info().attach('งานหัตถการ (API) หลังสั่ง', { body: JSON.stringify(tasks, null, 2), contentType: 'application/json' });

      // ไอคอน + popover ในรายการผู้ป่วยนอก — ใช้ทั้ง TC-001 / 002 และตรวจซ้ำหลังทำแล้ว (TC-003)
      const listNetwork: string[] = [];
      page.on('response', async (res) => {
        const post = res.request().postData() ?? '';
        if (!res.url().endsWith('/cortex-api/graphql') || !/query ActivityTasks/.test(post)) return;
        const vars = JSON.parse(post).variables;
        if (vars?.filter?.hn !== hn) return;
        const body = (await res.json().catch(() => null)) as { data?: { activityTasks?: { metadata?: { totalCount?: number } } } } | null;
        listNetwork.push(`ActivityTasks filter=${JSON.stringify(vars.filter)} → ${body?.data?.activityTasks?.metadata?.totalCount ?? '?'} งาน`);
      });

      await soft(`${TC1} ขั้น 2-3 หน้า List ผู้ป่วย วันที่ของ Visit แถวของผู้ป่วยแสดงไอคอนสถานะหัตถการ`, async () => {
        await selectOpdUnit(page);
        const row = await opdListRow(page, hn);
        await expect(activityIcon(row)).toBeVisible();
        const icon = await activityIconTone(row);
        const want = expectedActivityTone(tasks.flatMap((t) => t.items.map((i) => i.latestStatusCode)));
        await showCompareTable(page, `${TC1} ไอคอนสถานะหัตถการของ HN ${hn}`, ['หน้าจอ', 'ที่ควรเป็น (ตามงานใน API / รูปในการ์ด)'], [
          { label: 'ไอคอน', values: ['มี (คอลัมน์ PROC)', 'มี'], same: true },
          { label: 'สีไอคอน', values: [`${icon.tone} (${icon.style || 'ไม่มีสี'})`, `${want} (งาน ${tasks.flatMap((t) => t.items.map((i) => i.latestStatusCode)).join(', ') || '-'})`], same: icon.tone === want },
        ], { side: 'left', width: '760px' });
        await markEvidence(expected(activityIcon(row)), expected(row.getByText(`HN ${hn}`)));
        await holdForClip(page, 2_000);
        expect(icon.tone, `ไอคอนต้องแสดงสถานะหัตถการของผู้ป่วย (สี ${want}) — ได้ ${icon.tone}`).toBe(want);
      });
      await hideCompareTable(page);

      const checkPopover = async (title: string, wantStatus: string) => {
        const row = await opdListRow(page, hn);
        const trigger = activityTrigger(row);
        await trigger.hover();
        await expect(activityTooltip(page)).toBeVisible();
        await markEvidence(clicked(trigger), alerted(activityTooltip(page)));
        await snapEvidence(page, `วางเมาส์ — tooltip (${title.slice(0, 6)})`);
        await trigger.click();
        const pop = await readActivityPopover(page);
        await loadTasks();
        const api = tasks.flatMap((t) => t.items)[0];
        const shown = pop.items[0];
        const rows = [
          { label: 'หัวเรื่อง', values: ['สถานะหัตถการ', 'สถานะหัตถการ'], same: true },
          { label: 'ชื่อหัตถการ', values: [shown?.name ?? (pop.empty ? '"ไม่พบรายการหัตถการ"' : '-'), api?.name ?? '-'], same: !!shown && shown.name === api?.name },
          { label: 'ป้ายสถานะ', values: [shown?.status ?? '-', `${wantStatus} (${api?.latestStatusCode ?? '-'})`], same: !!shown && shown.status === wantStatus },
          { label: 'เวลาที่ต้องทำ', values: [shown?.serviceDue ?? '-', thaiDateTime(api?.serviceDue ?? null)], same: !!shown && shown.serviceDue === thaiDateTime(api?.serviceDue ?? null) },
          { label: 'Accession no.', values: [shown?.accessionNo ?? '-', api?.accessionNo ?? '-'], same: !!shown && shown.accessionNo === (api?.accessionNo || '-') },
        ];
        await showCompareTable(page, `${title} popover "สถานะหัตถการ" ของ HN ${hn}`, ['หน้าจอ', 'หัตถการที่สั่ง (API)'], rows, { side: 'left', width: '760px' });
        await markEvidence(expected(activityPopover(page)));
        await holdForClip(page, 2_000);
        await test.info().attach(`${title} popover`, { body: JSON.stringify({ popover: pop, api: tasks, request: listNetwork }, null, 2), contentType: 'application/json' });
        expect(pop.empty, `popover ต้องแสดงหัตถการที่สั่ง — ได้ "${pop.text.replace(/\s+/g, ' ')}" · คำขอของหน้า: ${listNetwork.slice(-1)[0] ?? '-'}`).toBe(false);
        expect(rows.filter((r) => !r.same).map((r) => r.label), 'ข้อมูลใน popover ต้องตรงกับหัตถการที่สั่ง').toEqual([]);
      };

      await soft(`${TC2} ขั้น 3 วางเมาส์ / คลิกไอคอนหัตถการ ขึ้น popup "สถานะหัตถการ" ข้อมูลตรงกับหัตถการที่สั่ง`, async () => {
        await checkPopover(TC2, ACTIVITY_STATUS_LABEL[item?.latestStatusCode ?? 'INITIATED']);
      });
      await hideCompareTable(page);
      await page.keyboard.press('Escape');
      note('คำขอของไอคอนในรายการ', listNetwork.slice(-2).join(' | ') || '-');

      // TC-003 ทำหัตถการที่ห้องหัตถการ แล้วกลับมาดูรายการ
      let checkedIn = false;
      await soft(`${TC3} ขั้น 2 หน้าหัตถการ (Activity task list) ${ROOM} เช็คอินงานของผู้ป่วย`, async () => {
        await gotoActivityTaskList(page, ROOM);
        const row = activityTaskRow(page, hn);
        await expect(row, `ต้องเห็นงานของ HN ${hn} ใน ${ROOM}`).toBeVisible({ timeout: 60_000 });
        await markEvidence(expected(row), clicked(activityTaskButton(row, 'เช็คอิน')));
        await snapEvidence(page, 'ก่อนกด — เช็คอินงานหัตถการ');
        const res = await runActivityTaskAction(page, row, 'เช็คอิน', async (dialog, confirm) => {
          await markEvidence(filled(dialog.getByRole('radio').first()), clicked(confirm));
          await snapEvidence(page, 'ก่อนกด — ยืนยันเช็คอิน (ประเภทคิว)');
        });
        const body = await res.text();
        await test.info().attach('เช็คอินงานหัตถการ (POST activity-tasks/status)', { body: `${res.status()} ${body}`, contentType: 'text/plain' });
        expect(res.status(), `เช็คอินงานหัตถการต้องสำเร็จ — ${res.status()} ${body.slice(0, 300)}`).toBeLessThan(300);
        await expect(activityTaskButton(row, 'ทำแล้ว')).toBeVisible({ timeout: 30_000 });
        await markEvidence(expected(row));
        checkedIn = true;
      });
      if (checkedIn) {
        await soft(`${TC3} ขั้น 2 บันทึกว่าทำหัตถการนั้นแล้ว (ปุ่ม ทำแล้ว)`, async () => {
          const row = activityTaskRow(page, hn);
          await markEvidence(clicked(activityTaskButton(row, 'ทำแล้ว')));
          await snapEvidence(page, 'ก่อนกด — ทำแล้ว');
          const res = await runActivityTaskAction(page, row, 'ทำแล้ว', async (dialog, confirm) => {
            await markEvidence(clicked(confirm));
            await snapEvidence(page, 'ก่อนกด — ยืนยันทำแล้ว');
          });
          const body = await res.text();
          await test.info().attach('ทำแล้ว (POST activity-tasks/status)', { body: `${res.status()} ${body}`, contentType: 'text/plain' });
          expect(res.status(), `บันทึกทำแล้วต้องสำเร็จ — ${res.status()} ${body.slice(0, 300)}`).toBeLessThan(300);
          await expect.poll(async () => (await loadTasks()).flatMap((t) => t.items).map((i) => i.latestStatusCode).join(','), { message: 'งานใน API ต้องเป็น PERFORMED', timeout: 30_000 }).toContain('PERFORMED');
          const performedTab = main.getByRole('tab', { name: /^ทำแล้ว/ });
          await markEvidence(...((await row.isVisible()) ? [expected(row)] : []), expected(performedTab));
        });
        await soft(`${TC3} ขั้น 3-4 กลับหน้า List ผู้ป่วย วางเมาส์ / คลิกไอคอน ป้ายสถานะใน popup เป็น "ทำแล้ว"`, async () => {
          await selectOpdUnit(page);
          await checkPopover(TC3, 'ทำแล้ว');
        });
        await hideCompareTable(page);
        await page.keyboard.press('Escape');
      } else {
        failures.push(`${TC3} ขั้น 2-4 ตรวจไม่ได้ — เช็คอินงานหัตถการไม่สำเร็จ`);
      }

      await soft(`${TC4} ขั้น 2 เปิดหน้าประวัติ EN (ประวัติการรับบริการ) ของผู้ป่วยรายนั้น — เก็บภาพให้ตัดสิน`, async () => {
        await loadTasks();
        const activityEn = tasks.map((t) => t.en ?? t.items.find((i) => i.en)?.en).find(Boolean) ?? '';
        await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}`);
        await recordMenu(page, 'ประวัติการรับบริการ');
        const opdRow = main.getByRole('row').filter({ hasText: en }).first();
        await expect(opdRow).toBeVisible({ timeout: 60_000 });
        const marks = [expected(opdRow)];
        let activityText = '(ไม่มี EN หัตถการ)';
        if (activityEn) {
          const actRow = main.getByRole('row').filter({ hasText: activityEn }).first();
          await expect(actRow).toBeVisible();
          activityText = (await actRow.innerText()).replace(/\s+/g, ' ');
          marks.push(expected(actRow));
        }
        note(`${TC4} หน้าประวัติ EN`, `EN (OPD) ${en}: ${(await opdRow.innerText()).replace(/\s+/g, ' ')} · EN หัตถการ ${activityEn || '-'}: ${activityText} · หน้าประวัติไม่มีชื่อหัตถการ / สถานะหัตถการ (ดูภาพ)`);
        await markEvidence(...marks);
        await holdForClip(page, 2_000);
      });

      expect(failures, 'ขั้นที่ไม่ผ่าน / ยังตรวจไม่ครบ').toEqual([]);
    },
  );
});

// ───────── SBH Dev (21 ธ.ค. 2026 · ไฟล์แอป index-CsyWDq2i.js) ─────────
// ขั้นตอนตามที่ใช้ได้บน SBH Dev ตอนการ์ด SBH-2793: ลงทะเบียน AUTO ใหม่ → Visit Walk-in คลินิกอายุรกรรมโรคทั่วไป (UC) + ลงตารางแพทย์
//   → EMR (opdV2) CPOE สั่งทำแผล ACT0004950 ส่งไป L020 → Sign · ห้องทำแผล (mock): เช็คอิน → ทำแล้ว
// คลิป 1 ไฟล์ต่อ 1 TC (R61) · TC ที่ไม่ผ่านเล่นต่อ (soft) จบแล้วค่อย fail พร้อมรายการขั้น
// ทำต่อกับรายเดิม: SBH1103_DEV=<HN>,<VN>,<EN> · สั่งแล้ว: SBH1103_SKIP_ORDER=1 · ทำแล้วที่ห้องแล้ว: SBH1103_SKIP_DONE=1
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/activity/SBH-1103-activity-status-display.spec.ts --headed --project=chrome --output=<นอก OneDrive>

const DEV = {
  clinic: { search: 'อายุรกรรมโรคทั่วไป', option: 'คลินิกอายุรกรรมโรคทั่วไป', code: '00101 - คลินิกอายุรกรรมโรคทั่วไป' },
  item: { code: 'ACT0004950', name: 'การทำแผลแห้ง / แผลเย็บ', cat: 'WOUND', to: /L020/, room: 'ห้องทำแผล (mock)' },
  unit: 'แผนกอายุรกรรม',
};
type DevPatient = { hn: string; vn: string; en: string };
const devOptions = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

async function createDevPatient(page: Page): Promise<DevPatient & { name: string }> {
  const patient = newTestPatient('Proc1103');
  const main = page.getByRole('main');
  await gotoReception(page);
  await restartVideo(page);
  await fillNewPatientForm(page, patient);
  const hn = await saveNewPatient(page);
  if (await expectPatientInfo(page)) await openNewVisitPanel(page);
  const clinicBox = main.locator('.ant-select').filter({ hasText: /^คลินิก$/ }).getByRole('combobox');
  await clinicBox.fill(DEV.clinic.search);
  await devOptions(page).filter({ hasText: DEV.clinic.option }).first().click();
  const wrow = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: DEV.clinic.option }).first();
  await expect(wrow, `แผงเปิด Visit ต้องมีแถว Walk-in ของ ${DEV.clinic.option}`).toBeVisible({ timeout: 30_000 });
  await addCoverageFirst(page, 'H03 - สิทธิ UC');
  await markEvidence(expected(wrow, 'Walk-in คลินิกอายุรกรรมโรคทั่วไป'));
  await snapEvidence(page, 'ก่อนกด — สร้าง Visit');
  const created = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /CreateVisit/.test(r.request().postData() ?? ''), { timeout: 60_000 });
  await main.getByRole('button', { name: 'สร้าง', exact: true }).click();
  const body = (await (await created).json()) as { data?: { createVisit?: { visit?: { vn: string; encounters: { en: string }[] }; attendanceResult?: { vn: string; attendances: { en: string }[] } } }; errors?: { message: string }[] };
  const v = body.data?.createVisit;
  const vn = v?.visit?.vn ?? v?.attendanceResult?.vn ?? '';
  const en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en ?? '';
  if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  await scheduleWalkInRequest(page, hn);
  return { hn, vn, en, name: `${patient.firstName} ${patient.familyName}` };
}

/** EMR (preset opdV2) → แท็บ คำสั่งการรักษา (CPOE) */
async function openDevCpoe(page: Page, p: DevPatient) {
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`);
  await expect(main.getByText(`VN ${p.vn}`, { exact: true }).first(), 'เปิด EMR แล้วต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3_000);
  const cpoeTab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first();
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  if (await cpoeTab.count()) {
    await cpoeTab.click();
    if (!(await search.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false))) await openCpoe(page);
  } else await openCpoe(page);
  await page.mouse.move(400, 600);
}

/** ตัวกรอง "คลินิกที่สั่ง" ของห้องหัตถการค้างข้ามห้อง (SBH-2793) → ล้างก่อนใช้ */
async function clearClinicFilter(page: Page) {
  const wrap = page.getByRole('main').locator('.ant-select').filter({ has: page.getByRole('combobox', { name: 'คลินิกที่สั่ง' }) }).first();
  if (!(await wrap.count())) return;
  if (!(await wrap.locator('.ant-select-content-value').count())) return;
  await wrap.hover();
  await wrap.locator('.ant-select-clear').click({ force: true });
  await page.waitForTimeout(2_500);
}
const devTaskRow = (page: Page, hn: string) => page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: hn }).filter({ hasText: DEV.item.cat }).first();
async function findDevTask(page: Page, hn: string, tab: string, timeout = 90_000): Promise<Locator> {
  const row = devTaskRow(page, hn);
  const deadline = Date.now() + timeout;
  for (;;) {
    await page.getByRole('main').getByRole('tab', { name: new RegExp(`^${tab}`) }).click();
    await page.waitForTimeout(2_500);
    if (await row.isVisible().catch(() => false)) return row;
    if (Date.now() > deadline) throw new Error(`ไม่พบงาน ${DEV.item.cat} ของ HN ${hn} ในแท็บ ${tab}`);
    await page.reload();
    await expect(page.getByRole('main').getByRole('tab').first()).toBeVisible({ timeout: 60_000 });
    await clearClinicFilter(page);
  }
}

test.describe('SBH-1103 บน SBH Dev — สถานะหัตถการในรายการผู้ป่วยนอก + ประวัติ EN', () => {
  test.skip(() => !process.env.BASE_URL?.includes('cortex-dev.srbrhospital'), 'ส่วนนี้รันบน SBH Dev');

  test(
    'SBH Dev ผู้ป่วย AUTO ใหม่: Visit OPD → สั่งทำแผล → ไอคอน / popup สถานะหัตถการในรายการผู้ป่วยนอก → ทำแล้วที่ห้องทำแผล → ประวัติ EN (Super_User)',
    { tag: ['@SBH-1103', '@SBH-2589', '@SBH-2590', '@SBH-2591', '@SBH-2592'], annotation: ['SBH-1103', 'SBH-2589', 'SBH-2590', 'SBH-2591', 'SBH-2592'].map(linear) },
    async ({ page }) => {
      test.setTimeout(1_800_000);
      const { note, soft, finish } = makeRunner(page);
      const main = page.getByRole('main');
      const authorization = trackAuthorization(page);
      const [h0, v0, e0] = (process.env.SBH1103_DEV ?? '').split(',');
      let p: DevPatient | undefined = h0 ? { hn: h0, vn: v0, en: e0 } : undefined;

      // ทำต่อรายเดิม: วิดีโอเริ่มอัดหลังหน้าแรกโหลด → เปิดหน้าก่อน startClip ไม่งั้นคลิป TC-001 ไม่แยกไฟล์ (รอบ 2–4)
      if (p) {
        await page.goto('/cortex/opd/select-service-unit');
        await expect(main.getByRole('combobox').first()).toBeVisible({ timeout: 120_000 });
      }
      await startClip(page, 'เตรียม');
      if (p) note('ผู้ป่วย', `ผู้ป่วยเดิม HN ${p.hn} · ${p.vn} · EN ${p.en}`);
      else
        await soft('เตรียม: ผู้ป่วย AUTO ใหม่ + Visit OPD', async () => {
          const c = await createDevPatient(page);
          p = c;
          note('ผู้ป่วย', `${c.name} · HN ${c.hn} · ${c.vn} · EN (OPD) ${c.en} · ${DEV.clinic.code} · สิทธิ UC`);
          console.log(`    ทำต่อกับรายเดิม: SBH1103_DEV=${c.hn},${c.vn},${c.en}`);
        });
      if (!p) return finish();
      const P = p;
      let tasks: ActivityTaskInfo[] = [];
      const loadTasks = async () => (tasks = await fetchActivityTasks(page, authorization(), { hn: P.hn, vn: P.vn }));
      const statuses = () => tasks.flatMap((t) => t.items.map((i) => i.latestStatusCode));

      // คำขอของไอคอนในรายการ (ตัวกรองที่หน้าเว็บส่งจริง)
      const listNetwork: string[] = [];
      page.on('response', async (res) => {
        const post = res.request().postData() ?? '';
        if (!res.url().endsWith('/cortex-api/graphql') || !/query ActivityTasks/.test(post)) return;
        const vars = JSON.parse(post).variables;
        if (vars?.filter?.hn !== P.hn) return;
        const body = (await res.json().catch(() => null)) as { data?: { activityTasks?: { metadata?: { totalCount?: number } } } } | null;
        listNetwork.push(`ActivityTasks filter=${JSON.stringify(vars.filter)} → ${body?.data?.activityTasks?.metadata?.totalCount ?? '?'} งาน`);
      });

      // ถ่ายซ้ำเฉพาะบาง TC (อ่านอย่างเดียว · ทำต่อรายเดิม): SBH1103_ONLY=TC3,TC4
      const only = process.env.SBH1103_ONLY?.split(',');
      const want = (k: string) => !only || only.includes(k);
      // ───── TC-001 ─────
      await startClip(page, 'TC-001');
      if (want('TC1') && !process.env.SBH1103_SKIP_ORDER)
        await soft(`${TC1} ขั้น 1 สั่งหัตถการ ${DEV.item.code} (CPOE)`, async () => {
          await openDevCpoe(page, P);
          // SBH Dev 21 ธ.ค. (หน้า Order แบบ Compact): แถวในตะกร้าแสดงแค่ชื่อ ไม่มี [รหัส] · ปุ่มส่งชื่อ "ส่ง Order"
          const row = main.getByRole('row').filter({ visible: true }).filter({ hasText: DEV.item.name }).first();
          // ทำต่อรายเดิม: รอบก่อนเพิ่มลงตะกร้าแล้ว (ยังไม่ส่ง) → ไม่เพิ่มซ้ำ
          if (!(await row.isVisible({ timeout: 8_000 }).catch(() => false))) await addProcedure(page, DEV.item.code, { location: DEV.item.to });
          await expect(row).toBeVisible({ timeout: 30_000 });
          const send = main.getByRole('button', { name: /ส่ง Order|ส่งคำสั่ง/ }).first();
          await markEvidence(filled(row, `${DEV.item.name} (${DEV.item.code})`), clicked(send));
          await snapEvidence(page, 'ก่อนกด — ส่งคำสั่งหัตถการ');
          await sendOrders(page);
          await expect.poll(async () => (await loadTasks()).length, { message: 'ส่งคำสั่งแล้วต้องเกิดงานหัตถการของ Visit นี้', timeout: 60_000 }).toBeGreaterThan(0);
          await markEvidence(expected(row, 'ส่งคำสั่งแล้ว'));
        });
      await loadTasks().catch(() => undefined);
      note('งานหัตถการ (API) หลังสั่ง', tasks.map((t) => `task ${t.id} · vn ${t.vn} · en ${t.en ?? '-'} · ${t.latestStatusCode} · [${t.items.map((i) => `${i.name} ${i.latestStatusCode} due ${i.serviceDue} acc ${i.accessionNo} en ${i.en ?? '-'}`).join(', ')}]`).join(' | ') || '-');
      await test.info().attach('งานหัตถการ (API) หลังสั่ง', { body: JSON.stringify(tasks, null, 2), contentType: 'application/json' });

      const checkIcon = async (title: string) => {
        await selectOpdUnit(page, DEV.unit, 'ก่อนตรวจ');
        const row = await opdListRow(page, P.hn, { anyDoctor: true });
        await expect(activityIcon(row)).toBeVisible();
        await page.waitForTimeout(3_000);
        await loadTasks();
        const icon = await activityIconTone(row);
        const want = expectedActivityTone(statuses());
        const toneTh: Record<string, string> = { orange: 'ส้ม (มีงานค้าง)', yellow: 'เหลือง (ทำแล้ว)', green: 'เขียว (รายงานผลครบ)', gray: 'เทา (ไม่มีหัตถการ)' };
        await showCompareTable(page, `${title} ไอคอนสถานะหัตถการของ HN ${P.hn}`, ['หน้าจอ', 'ที่ควรเป็น (ตามงานใน API)'], [
          { label: 'ไอคอน (คอลัมน์ PROC)', values: ['มี', 'มี'], same: true },
          { label: 'สีไอคอน', values: [toneTh[icon.tone] ?? icon.tone, `${toneTh[want]} · งาน ${statuses().join(', ') || '-'}`], same: icon.tone === want },
        ], { side: 'bottom' });
        await markEvidence(expected(activityIcon(row), icon.tone === want ? `ไอคอนสี${toneTh[want].split(' ')[0]}` : `${toneTh[want]} · จริง: ${toneTh[icon.tone] ?? icon.tone}`));
        await holdForClip(page, 2_000);
        expect(icon.tone, `ไอคอนต้องแสดงสถานะหัตถการ (สี ${want}) — ได้ ${icon.tone}`).toBe(want);
      };

      if (want('TC1')) await soft(`${TC1} ขั้น 2-3 ไอคอนสถานะหัตถการในแถว`, () => checkIcon(TC1));
      await hideCompareTable(page);

      const checkPopover = async (title: string, wantStatus: string) => {
        const row = await opdListRow(page, P.hn, { anyDoctor: true });
        const trigger = activityTrigger(row);
        await trigger.hover();
        await expect(activityTooltip(page)).toBeVisible();
        await markEvidence(clicked(trigger), alerted(activityTooltip(page)));
        await snapEvidence(page, `วางเมาส์ — tooltip ${title.slice(0, 6)}`);
        await trigger.click();
        const pop = await readActivityPopover(page);
        await loadTasks();
        const api = tasks.flatMap((t) => t.items)[0];
        const shown = pop.items[0];
        const rows = [
          { label: 'หัวเรื่อง', values: ['สถานะหัตถการ', 'สถานะหัตถการ'], same: true },
          { label: 'ชื่อหัตถการ', values: [shown?.name ?? (pop.empty ? '"ไม่พบรายการหัตถการ"' : '-'), api?.name ?? '-'], same: !!shown && shown.name === api?.name },
          { label: 'ป้ายสถานะ', values: [shown?.status ?? '-', `${wantStatus} (${api?.latestStatusCode ?? '-'})`], same: !!shown && shown.status === wantStatus },
          { label: 'เวลาที่ต้องทำ', values: [shown?.serviceDue ?? '-', thaiDateTime(api?.serviceDue ?? null)], same: !!shown && shown.serviceDue === thaiDateTime(api?.serviceDue ?? null) },
          { label: 'Accession no.', values: [shown?.accessionNo ?? '-', api?.accessionNo ?? '-'], same: !!shown && shown.accessionNo === (api?.accessionNo || '-') },
        ];
        await showCompareTable(page, `${title} popup "สถานะหัตถการ" ของ HN ${P.hn}`, ['หน้าจอ', 'หัตถการที่สั่ง (API)'], rows, { side: 'bottom' });
        const wantLabel = title === TC3 ? `ป้ายสถานะ ${wantStatus}` : 'แสดงหัตถการที่สั่ง';
        await markEvidence(expected(activityPopover(page), pop.empty ? `${wantLabel} · จริง: ไม่พบรายการหัตถการ` : shown?.status === wantStatus ? `ป้ายสถานะ ${wantStatus}` : `${wantLabel} · จริง: ${shown?.status ?? '-'}`));
        await holdForClip(page, 2_000);
        await test.info().attach(`${title} popup`, { body: JSON.stringify({ popover: pop, api: tasks, request: listNetwork }, null, 2), contentType: 'application/json' });
        expect(pop.empty, `popup ต้องแสดงหัตถการที่สั่ง — ได้ "${pop.text.replace(/\s+/g, ' ')}" · คำขอของหน้า: ${listNetwork.slice(-1)[0] ?? '-'}`).toBe(false);
        expect(rows.filter((r) => !r.same).map((r) => r.label), 'ข้อมูลใน popup ต้องตรงกับหัตถการที่สั่ง').toEqual([]);
      };

      // ───── TC-002 ─────
      await startClip(page, 'TC-002');
      if (want('TC2')) await soft(`${TC2} ขั้น 3 popup สถานะหัตถการ`, async () => {
        await loadTasks();
        await checkPopover(TC2, ACTIVITY_STATUS_LABEL[tasks.flatMap((t) => t.items)[0]?.latestStatusCode ?? 'INITIATED']);
      });
      await hideCompareTable(page);
      await page.keyboard.press('Escape');
      note('คำขอของไอคอนในรายการ (TC-001 / 002)', listNetwork.slice(-2).join(' | ') || '-');

      // ───── TC-003 ─────
      await startClip(page, 'TC-003');
      let done = !!process.env.SBH1103_SKIP_DONE;
      if (!done) {
        let inProgress: Locator | undefined;
        // ทำต่อรายเดิมที่เช็คอินที่ห้องแล้ว (งาน IN_PROGRESS): SBH1103_CHECKED_IN=1
        if (process.env.SBH1103_CHECKED_IN)
          await soft(`${TC3} ขั้น 2 งานกำลังดำเนินการที่ห้องทำแผล`, async () => {
            await gotoActivityRoom(page, DEV.item.room);
            await clearClinicFilter(page);
            inProgress = await findDevTask(page, P.hn, 'กำลังดำเนินการ');
            await markEvidence(expected(inProgress, 'เช็คอินแล้ว กำลังดำเนินการ'));
          });
        else await soft(`${TC3} ขั้น 2 เช็คอินที่ห้องทำแผล`, async () => {
          await gotoActivityRoom(page, DEV.item.room);
          await clearClinicFilter(page);
          let row = await findDevTask(page, P.hn, 'รอ Check-in');
          await markEvidence(expected(row, `งานของ HN ${P.hn} รอ Check-in`));
          // SBH Dev 21 ธ.ค.: สั่งจากหน้า Order แบบ Compact แล้วรายการไม่มี "ส่งไป" (locationId ว่าง) → ปุ่มเช็คอินปิด
          // ("กรุณาระบุห้องที่ส่งไปให้ครบทุกรายการก่อนเช็คอิน") → กำหนดห้องของรายการก่อน (แบบ SBH-2793 TC-022)
          if (await activityTaskButton(row, 'เช็คอิน').isDisabled().catch(() => false)) {
            const sub = row.locator('xpath=following-sibling::tr[1]');
            if (!(await sub.evaluate((e) => e.classList.contains('ant-table-expanded-row')).catch(() => false))) await row.locator('.ant-table-row-expand-icon').first().click();
            await expect(sub).toHaveClass(/ant-table-expanded-row/, { timeout: 15_000 });
            const it = sub.locator('tbody tr').filter({ hasText: DEV.item.name }).last();
            const sel = it.locator('[data-testid^="activity-task-location-select-"]').first();
            await sel.click();
            await devOptions(page).filter({ hasText: DEV.item.room.replace(' (mock)', '') }).first().click();
            const btn = it.locator('[data-testid^="activity-task-assign-location-"]').first();
            await expect(btn).toBeEnabled({ timeout: 10_000 });
            await markEvidence(filled(sel, 'ส่งไป ห้องทำแผล'), clicked(btn));
            await snapEvidence(page, 'ก่อนกด — กำหนดห้อง');
            const res = page.waitForResponse((x) => x.url().endsWith('/cortex-api/graphql') && /AssignActivityTaskItemLocation/.test(x.request().postData() ?? ''), { timeout: 60_000 });
            await btn.click();
            const body = (await (await res).json()) as { errors?: { message: string }[] };
            expect(body.errors, `กำหนดห้อง: ${JSON.stringify(body.errors ?? '').slice(0, 300)}`).toBeFalsy();
            note(`${TC3} กำหนดห้อง`, 'รายการไม่มี "ส่งไป" หลังสั่งจากหน้า Order (Compact) → กำหนดห้องทำแผล (mock) ที่หน้าหัตถการก่อนเช็คอิน');
            await page.waitForTimeout(2_000);
            row = await findDevTask(page, P.hn, 'รอ Check-in', 30_000);
          }
          const r = await checkInActivity(page, row);
          await test.info().attach('เช็คอินงานหัตถการ (POST activity-tasks/status)', { body: `${r.status} ${r.body}`, contentType: 'text/plain' });
          expect(r.status, `เช็คอินงานหัตถการต้องสำเร็จ — ${r.status} ${r.body}`).toBeLessThan(300);
          inProgress = await findDevTask(page, P.hn, 'กำลังดำเนินการ');
          await markEvidence(expected(inProgress, 'กำลังดำเนินการ'));
        });
        if (inProgress)
          await soft(`${TC3} ขั้น 2 บันทึกทำแล้ว`, async () => {
            // SBH Dev 21 ธ.ค. (SBH-2793): ปุ่ม ทำแล้ว ปิดจนกว่าจะบันทึกหัตถการ (Modal วันที่ / เวลา / ผู้ทำ / Note) ครบทุกรายการ
            // ("กรุณาบันทึกหัตถการให้ครบทุกรายการก่อนกดทำแล้ว")
            if (await activityTaskButton(inProgress!, 'ทำแล้ว').isDisabled().catch(() => false)) {
              const sub = inProgress!.locator('xpath=following-sibling::tr[1]');
              if (!(await sub.evaluate((e) => e.classList.contains('ant-table-expanded-row')).catch(() => false))) await inProgress!.locator('.ant-table-row-expand-icon').first().click();
              await expect(sub).toHaveClass(/ant-table-expanded-row/, { timeout: 15_000 });
              await page.waitForTimeout(1_000);
              const it = sub.locator('tbody tr').filter({ hasText: DEV.item.name }).last();
              const open = it.getByRole('button', { name: /บันทึกหัตถการ|บันทึกแล้ว/ }).first();
              await open.click();
              const dlg = page.locator('.ant-popover:visible').filter({ hasText: 'บันทึกการทำหัตถการ' }).last();
              await expect(dlg).toBeVisible({ timeout: 15_000 });
              await page.waitForTimeout(800);
              const now = new Date();
              const pad = (n: number) => String(n).padStart(2, '0');
              const be = `${now.getFullYear() + 543}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
              if (!(await dlg.locator('#performedDate').inputValue())) {
                await dlg.locator('#performedDate').click();
                await page.locator('.ant-picker-dropdown:visible').last().locator(`td[title="${be}"]`).click();
              }
              if (!(await dlg.locator('#performedTime').inputValue())) {
                await dlg.locator('#performedTime').click();
                const tp = page.locator('.ant-picker-dropdown:visible').last();
                await tp.locator('.ant-picker-time-panel-column').nth(0).locator('li').filter({ hasText: new RegExp(`^${pad(now.getHours())}$`) }).click();
                await tp.locator('.ant-picker-time-panel-column').nth(1).locator('li').filter({ hasText: /^00$/ }).click();
                const ok = tp.getByRole('button', { name: 'ตกลง' });
                if (await ok.isVisible().catch(() => false)) await ok.click();
              }
              const perf = dlg.locator('.ant-select-content-value, .ant-select-selection-item').first();
              if (!((await perf.count()) && (await perf.innerText()).trim())) {
                await dlg.getByRole('combobox').locator('xpath=ancestor::div[contains(@class,"ant-select ")][1]').click();
                await page.keyboard.type('วิชัย', { delay: 50 });
                await devOptions(page).filter({ hasText: /วิชัย.*เอื้อเฟื้อ/ }).first().click();
              }
              await dlg.locator('#treatmentNote').fill('ทดสอบ SBH-1103 ทำแผลแล้ว');
              const save = dlg.getByRole('button', { name: 'บันทึก', exact: true });
              await markEvidence(filled(dlg.locator('#performedDate')), filled(dlg.locator('#performedTime')), filled(dlg.getByRole('combobox')), filled(dlg.locator('#treatmentNote')), clicked(save));
              await snapEvidence(page, 'ก่อนกด — บันทึกหัตถการ');
              const res = page.waitForResponse((x) => x.url().endsWith('/cortex-api/graphql') && /RecordActivityProcedure/.test(x.request().postData() ?? ''), { timeout: 60_000 });
              await save.click();
              const body = (await (await res).json().catch(() => ({}))) as { errors?: { message: string }[] };
              expect(body.errors, `บันทึกหัตถการ: ${JSON.stringify(body.errors ?? '').slice(0, 300)}`).toBeFalsy();
              await expect(dlg).toBeHidden({ timeout: 15_000 }).catch(() => undefined);
              await page.waitForTimeout(2_000);
              note(`${TC3} บันทึกหัตถการ`, 'ปุ่ม ทำแล้ว ต้องบันทึกหัตถการ (Modal) ก่อน → บันทึกผู้ทำ ดร. วิชัย + Note แล้วกด ทำแล้ว');
              inProgress = await findDevTask(page, P.hn, 'กำลังดำเนินการ', 30_000);
            }
            const r = await markActivityDone(page, inProgress!);
            await test.info().attach('ทำแล้ว (POST activity-tasks/status)', { body: `${r.status} ${r.body}`, contentType: 'text/plain' });
            expect(r.status, `บันทึกทำแล้วต้องสำเร็จ — ${r.status} ${r.body}`).toBeLessThan(300);
            await expect.poll(async () => { await loadTasks(); return statuses().join(','); }, { message: 'งานใน API ต้องเป็น PERFORMED', timeout: 30_000 }).toContain('PERFORMED');
            const row = await findDevTask(page, P.hn, 'ทำแล้ว', 30_000);
            await markEvidence(expected(row, 'อยู่แท็บทำแล้ว'), expected(main.getByRole('tab', { name: /^ทำแล้ว/ })));
            done = true;
          });
      }
      await loadTasks().catch(() => undefined);
      note('งานหัตถการ (API) หลังทำแล้ว', tasks.map((t) => `task ${t.id} · en ${t.en ?? '-'} · ${t.latestStatusCode} · [${t.items.map((i) => `${i.latestStatusCode} en ${i.en ?? '-'}`).join(', ')}]`).join(' | ') || '-');
      if (done && want('TC3')) {
        await soft(`${TC3} ขั้น 3-4 popup ป้าย ทำแล้ว`, async () => {
          await selectOpdUnit(page, DEV.unit, 'ก่อนตรวจ');
          await checkPopover(TC3, 'ทำแล้ว');
        });
        await hideCompareTable(page);
        await page.keyboard.press('Escape');
      } else note(`${TC3} ขั้น 3-4`, 'ตรวจไม่ได้ — ทำหัตถการที่ห้องไม่สำเร็จ');

      // ───── TC-004 ─────
      await startClip(page, 'TC-004');
      await soft(`${TC4} ขั้น 2 หน้าประวัติ EN`, async () => {
        await loadTasks();
        const activityEn = tasks.map((t) => t.en ?? t.items.find((i) => i.en)?.en).find(Boolean) ?? '';
        await page.goto(`/cortex/next/patients/${P.hn}?en=${P.en}&vn=${P.vn}&fromApp=opd&preset=opdV2`);
        await expect(main.getByText(`VN ${P.vn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
        await page.waitForTimeout(3_000);
        await recordMenu(page, 'ประวัติการรับบริการ');
        const opdRow = main.getByRole('row').filter({ hasText: P.en }).first();
        await expect(opdRow, `ต้องเห็นแถว EN ${P.en} ในประวัติการรับบริการ`).toBeVisible({ timeout: 60_000 });
        await restartVideo(page);
        const marks = [expected(opdRow, 'EN ของ Visit OPD')];
        let activityText = '(ไม่มี EN หัตถการ)';
        if (activityEn) {
          const actRow = main.getByRole('row').filter({ hasText: activityEn }).first();
          if (await actRow.isVisible({ timeout: 10_000 }).catch(() => false)) {
            activityText = (await actRow.innerText()).replace(/\s+/g, ' ');
            marks.push(expected(actRow, 'EN หัตถการ'));
          } else activityText = '(มี EN หัตถการใน API แต่ไม่เห็นแถวในหน้านี้)';
        }
        const hasName = await main.getByText(DEV.item.name).first().isVisible().catch(() => false);
        note(`${TC4} หน้าประวัติ EN`, `EN (OPD) ${P.en}: ${(await opdRow.innerText()).replace(/\s+/g, ' ')} · EN หัตถการ ${activityEn || '-'}: ${activityText} · ชื่อหัตถการบนหน้า: ${hasName ? 'เห็น' : 'ไม่เห็น'}`);
        // เมนูซ้ายกางค้างหลัง recordMenu บังคอลัมน์ซ้าย (ตรวจหลักฐาน 21 ธ.ค.) → คลิกที่ว่างบนแถบแท็บจนเมนูหุบ (แบบ SBH-2793)
        const navText = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' }).getByText('ประวัติการรับบริการ', { exact: true }).first();
        for (let i = 0; i < 4 && (await navText.isVisible().catch(() => false)); i++) {
          await page.mouse.click(620, 168);
          await page.mouse.move(700, 700);
          await page.waitForTimeout(1_200);
        }
        // กรอบเฉพาะช่อง EN (แถวกว้างเกินแผง กรอบทั้งแถวลากข้ามไปแผง Order)
        const enCell = (en: string) => main.getByRole('cell', { name: en, exact: true }).first();
        if (await enCell(P.en).isVisible().catch(() => false)) marks.splice(0, marks.length, expected(enCell(P.en), 'EN ของ Visit OPD'));
        else marks.splice(1);
        if (activityEn && (await enCell(activityEn).isVisible().catch(() => false))) marks.push(expected(enCell(activityEn), 'EN หัตถการ'));
        await markEvidence(...marks);
        await holdForClip(page, 2_500);
      });
      await startClip(page, 'after');
      finish();
    },
  );
});
