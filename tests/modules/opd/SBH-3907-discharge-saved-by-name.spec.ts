import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { authFile } from '../../../utils/env';
import { OPD, saveDischarge, setVisitStatus } from '../../../mock-data/bizsim-opd';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { afterExamRow, chooseDischargeType, clickDischarge, dischargeType } from '../../../mock-data/station-dc';
import { fillEmrScreening, norm, rightMenu, scheduleAndCheckIn, type NurVisit } from '../../../mock-data/station-nur';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM, addCoverageFirst } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-3907 แบบฟอร์ม Discharge (OPD) "บันทึกเมื่อ … โดย" แสดง uuid แทนชื่อผู้บันทึก
// EXE SBH-5395 · HPY SBH-5396 (TC-001 SBH-5398 · TC-002 SBH-5399) · EDG SBH-5397 (TC-003 SBH-5400) — รันบน SBH Dev (ผู้ใช้สั่ง 22 ธ.ค. 2026)
// ตัวแก้ cortex-ui PR 2734: completedBy (user id) → practitioners?filter[userId] → ชื่อเต็ม · ไม่พบ = "-"
// ชื่อที่ต้องแสดง = ชื่อบุคลากรที่ผูกกับบัญชี (Nurse → นาง พัชรีย์ …) ไม่ใช่ชื่อ Keycloak มุมขวาบน ("Nurse SBH")
// ผู้ป่วย AUTO 1 ราย (TC-001 / 002) · TC-003 อ่านอย่างเดียวกับรายการที่บันทึกก่อนตัวแก้ (6 พ.ย. 2026)
// state: .cache/3907/state-sbh-dev.json — ทำต่อรายเดิมได้ทุกขั้น · เฉพาะ TC: SBH3907_ONLY=003
// รัน: SBH_DEV_IP=192.168.101.214 npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-3907-discharge-saved-by-name.spec.ts --headed --no-deps --project=chrome --output=<นอก OneDrive>

const DIR = path.resolve('.cache/3907');
fs.mkdirSync(DIR, { recursive: true });
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
interface State { name?: string; pending?: boolean; hn?: string; vn?: string; en?: string; checkedIn?: boolean; screened?: boolean; finished?: boolean; discharged?: boolean; saved?: boolean; family?: string }
const read = (): State => (fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as State) : {});
const write = (v: State) => fs.writeFileSync(STATE, JSON.stringify({ ...read(), ...v }, null, 2));

/** รายการที่บันทึกก่อนตัวแก้ (อ่านจาก getDischargeSummaryByEn 22 ธ.ค. 2026) */
const OLD = [
  { hn: '6904552', vn: 'V6910294198', en: 'E6910294759', by: 'Nurse', userId: 'b87f1f55-af5a-4222-8363-54ee103689c9', at: '29/10/2569' },
  // user id เดียวกับในภาพของการ์ด (432820df-…)
  { hn: '6904377', vn: 'V6910163303', en: 'E6910163795', by: 'user1', userId: '432820df-9dbc-4b7c-9fcf-a653ce782247', at: '16/10/2569' },
];
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const ISSUE = { '001': 'SBH-5398', '002': 'SBH-5399', '003': 'SBH-5400' } as const;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const main = (page: Page) => page.getByRole('main');
const only = (process.env.SBH3907_ONLY ?? '001,002,003').split(',').map((x) => x.trim());

async function openNurse(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const nurse = await context.newPage();
  await nurse.goto('/cortex/apps', { timeout: 180_000 });
  await expect(nurse.getByText('ผู้ป่วยนอก', { exact: true }).first()).toBeVisible({ timeout: 180_000 });
  await trackVideo(nurse, 'Nurse');
  return nurse;
}

/** ชื่อเต็มของบุคลากรที่ผูกกับ user id (แหล่งอ้างอิง = ทะเบียนบุคลากร ไม่ใช่ข้อความบนจอ) */
async function practitionerName(page: Page, authorization: string, userId: string): Promise<string> {
  const res = await page.request.get('/generated-emr-api/practitioners', { headers: { authorization }, params: { 'filter[userId][equals]': userId, page: 1, perPage: 1 } });
  expect(res.ok(), `อ่านทะเบียนบุคลากร ${res.status()}`).toBe(true);
  const p = ((await res.json()) as { data: { prefix?: string; givenName?: string; middleName?: string; familyName?: string }[] }).data[0];
  expect(p, `ต้องมีบุคลากรของ user ${userId}`).toBeTruthy();
  return norm([p.prefix, p.givenName, p.middleName, p.familyName].filter(Boolean).join(' '));
}
const subOf = (authorization: string) => (JSON.parse(Buffer.from(authorization.replace(/^Bearer /i, '').split('.')[1], 'base64url').toString('utf8')) as { sub: string }).sub;

const panelUrl = (v: { hn: string; vn: string; en: string }) => `/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdDischargedV2&actions=dischargeForm`;

/** บรรทัด "บันทึกเมื่อ: … โดย …" — ระหว่างค้นชื่อแสดง "-" ชั่วคราว (ตาม PR) → รอจนนิ่ง */
async function savedLine(page: Page): Promise<{ line: Locator; text: string; by: string }> {
  await expect(main(page).getByRole('heading', { name: 'Discharge', level: 3 })).toBeVisible({ timeout: 120_000 });
  const line = main(page).getByText(/บันทึกเมื่อ:/).filter({ visible: true }).first();
  await expect(line).toBeVisible({ timeout: 90_000 });
  const by = async () => norm(await line.innerText()).split(/โดย\s*/)[1]?.trim() ?? '';
  await expect.poll(by, { timeout: 20_000 }).not.toMatch(/^-?$/).catch(() => undefined);
  await page.waitForTimeout(1_500);
  await line.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  return { line, text: norm(await line.innerText()), by: await by() };
}

/** ตารางเทียบ + กรอบ Expected แล้วค่อยตัดสิน (ภาพ Error จะเห็นแถวที่ไม่ตรง) */
async function judge(page: Page, title: string, got: { line: Locator; by: string }, want: string, extra: CompareRow[] = []) {
  const rows: CompareRow[] = [
    { label: 'ชื่อหลัง "โดย"', values: [got.by || '(ว่าง)', want], same: got.by === want },
    { label: 'เป็นรหัส uuid', values: [UUID.test(got.by) ? 'เป็น' : 'ไม่เป็น', 'ไม่เป็น'], same: !UUID.test(got.by) },
    { label: 'เป็น "-"', values: [/^-?$/.test(got.by) ? 'เป็น' : 'ไม่เป็น', 'ไม่เป็น'], same: !/^-?$/.test(got.by) },
    ...extra,
  ];
  await showCompareTable(page, title, ['บนจอ', 'Expected'], rows, { side: 'right', width: '640px' });
  await markEvidence(expected(got.line, got.by === want ? 'ชื่อผู้ที่บันทึก' : `${want} · จริง: ${got.by || '(ว่าง)'}`));
  await holdForClip(page, 3_000);
  const bad = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[0]} (ต้อง ${r.values[1]})`);
  expect(bad, bad.join(' · ')).toEqual([]);
}

test.describe('SBH-3907 แบบฟอร์ม Discharge แสดงชื่อผู้ที่บันทึก', () => {
  test(
    'บันทึกโดย Nurse → แสดงชื่อ · user1 เปิดดู · รายการก่อนแก้ไข',
    { tag: ['@SBH-3907', ...Object.values(ISSUE).map((i) => `@${i}`)], annotation: ['SBH-3907', ...Object.values(ISSUE)].map(linear) },
    async ({ page, browser }) => {
      test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
      test.setTimeout(20 * 60_000);
      const { note, soft, finish } = makeRunner(page);
      const failures: (() => void)[] = [finish];
      const authorization = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      await page.goto('/cortex/apps');
      await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
      note('ไฟล์แอป', await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /assets\/index-/.test(s))?.split('/').pop() ?? '-'));

      if (only.includes('001') || only.includes('002')) {
        // ---------- เตรียมผู้ป่วย (ทำต่อรายเดิมได้) ----------
        if (!read().hn) {
          if (read().pending) throw new Error(`"${read().name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
          const person = newTestPatient('SBH3907');
          write({ name: `${person.firstName} ${person.familyName}`, family: person.familyName, pending: true });
          const { hn } = await registerRegPatient(page, authorization(), 'SBH3907', { person, contact: true });
          write({ hn, pending: false });
        }
        if (!read().en) {
          const s = read();
          const patient = { ...newTestPatient('SBH3907'), familyName: s.family! };
          await openVisitPanel(page, s.hn!);
          await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
          await addCoverageFirst(page, OPD.coverage);
          const created = await createVisit(page, print, { label: 'SBH-3907', patient, hn: s.hn!, detail: 'Walk-in' });
          write({ vn: created.vn, en: created.ens[0] });
        }
        const v = read() as Required<Pick<State, 'hn' | 'vn' | 'en'>> & State;
        note('ผู้ป่วย', `${v.name} · HN ${v.hn} · ${v.vn} · ${v.en}`);
        if (!v.checkedIn) {
          note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, v as unknown as NurVisit));
          write({ checkedIn: true });
        }
        if (!read().finished) {
          await page.goto(`/cortex/next/patients/${v.hn}?en=${v.en}&vn=${v.vn}&fromApp=opd&preset=opdV2`);
          await expect(main(page).locator('.ant-select[class*="status-select"]').filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 });
          await page.waitForTimeout(3_000);
          if (!read().screened) {
            const form = page.locator('sbh-general-opd-pre-assessment-v2').filter({ visible: true }).last();
            await rightMenu(page, 'ฟอร์มคัดกรอง');
            await fillEmrScreening(form, 'ปวดหัว 1 วัน', 'ปวดหัว 1 วัน ไม่มีไข้ (SBH-3907)');
            const save = main(page).getByRole('button', { name: /บันทึก/ }).filter({ visible: true }).and(page.locator('button:has-text("บันทึก")')).filter({ hasNotText: 'Note to nurse' }).first();
            const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname) && (r.request().postData() ?? '').includes('sbh_general_opd_pre_assessment_v2'), { timeout: 40_000 });
            await save.click();
            expect((await saved).status(), 'บันทึกฟอร์มคัดกรอง').toBe(201);
            await page.waitForTimeout(3_000);
            write({ screened: true });
          }
          await setVisitStatus(page, 'พร้อมตรวจ');
          await setVisitStatus(page, 'ตรวจเสร็จ');
          await clearEvidenceMarks(page);
          write({ finished: true });
          note('สถานะ Visit', 'ตรวจเสร็จ');
        }

        // ---------- TC-001 Nurse จำหน่าย + บันทึก ----------
        const nurse = await openNurse(browser);
        const rn = makeRunner(nurse);
        failures.push(rn.finish);
        const nurseAuth = trackAuthorization(nurse);
        try {
          if (only.includes('001')) {
            const row = read().discharged ? undefined : await afterExamRow(nurse, v.hn);
            if (!row) await nurse.goto(panelUrl(v));
            await startClip(nurse, 'TC-001');
            await rn.soft('TC-001 (SBH-5398) แสดงชื่อผู้บันทึกหลังบันทึกการจำหน่าย', async () => {
              if (row) {
                await markEvidence(clicked(row.getByRole('button', { name: 'จำหน่าย' })));
                await snapEvidence(nurse, 'ก่อนกด — จำหน่าย');
                await clickDischarge(nurse, row);
                write({ discharged: true });
              }
              const heading = main(nurse).getByRole('heading', { name: 'Discharge', level: 3 });
              await expect(heading).toBeVisible({ timeout: 120_000 });
              await chooseDischargeType(nurse, /Against Advice/);
              const type = dischargeType(nurse).locator('xpath=ancestor::*[contains(concat(" ",@class," ")," ant-select ")][1]');
              await expect(type).toContainText('Against Advice');
              await markEvidence(filled(type), clicked(heading.locator('xpath=following::button[normalize-space()="บันทึก"][1]')));
              await snapEvidence(nurse, 'ก่อนกด — บันทึก Discharge');
              const saved = await saveDischarge(nurse);
              write({ saved: true });
              rn.note('บันทึก Discharge', `COMPLETE · type ${saved.dischargeTypeCode}${saved.falseError ? ` · แจ้งเตือน "${saved.falseError}"` : ''}`);
              if (saved.falseError) {
                await markEvidence(alerted(saved.notice)).catch(() => undefined);
                await snapEvidence(nurse, 'หลังกด — แจ้งเตือน');
              }
              await nurse.reload();
              const got = await savedLine(nurse);
              const userId = subOf(nurseAuth());
              const want = await practitionerName(nurse, nurseAuth(), userId);
              rn.note('TC-001 บนจอ', got.text);
              rn.note('TC-001 บุคลากรของบัญชี Nurse', `${want} (user ${userId})`);
              await judge(nurse, 'TC-001 ชื่อผู้บันทึก เทียบกับบุคลากรของบัญชีที่กดบันทึก (Nurse SBH)', got, want);
            });
          }
        } finally {
          await finishVideo(nurse).catch(() => undefined);
          await nurse.context().close().catch(() => undefined);
        }

        // ---------- TC-002 user1 เปิดดู ----------
        if (only.includes('002')) {
          await page.goto(panelUrl(v));
          const got = await savedLine(page).catch(() => undefined);
          await startClip(page, 'TC-002');
          await soft('TC-002 (SBH-5399) user1 เปิดดูแล้วยังเป็นชื่อผู้บันทึกเดิม', async () => {
            const shown = got ?? (await savedLine(page));
            const nurseName = await practitionerName(page, authorization(), OLD[0].userId);
            const viewer = await practitionerName(page, authorization(), subOf(authorization()));
            note('TC-002 บนจอ', shown.text);
            note('TC-002 ผู้เปิดดู', viewer);
            await judge(page, 'TC-002 ผู้เปิดดู = user1 · ผู้บันทึก = Nurse', shown, nurseName, [
              { label: 'เป็นชื่อผู้เปิดดู', values: [shown.by === viewer ? `เป็น (${viewer})` : `ไม่เป็น (${viewer})`, 'ไม่เป็น'], same: shown.by !== viewer },
            ]);
          });
          await startClip(page, 'gap-002');
          await hideCompareTable(page);
          await clearEvidenceMarks(page);
        }
      }

      // ---------- TC-003 รายการที่บันทึกก่อนแก้ไข (อ่านอย่างเดียว) ----------
      if (only.includes('003')) {
        for (const [i, o] of OLD.entries()) {
          await page.goto(panelUrl(o));
          const got = await savedLine(page).catch(() => undefined);
          await startClip(page, `TC-003-${i + 1}`);
          await soft(`TC-003 (SBH-5400) รายการก่อนแก้ไข HN ${o.hn} แสดงชื่อผู้บันทึก`, async () => {
            const shown = got ?? (await savedLine(page));
            const want = await practitionerName(page, authorization(), o.userId);
            note(`TC-003 HN ${o.hn} บนจอ`, shown.text);
            await judge(page, `TC-003 HN ${o.hn} บันทึกโดย ${o.by} เมื่อ ${o.at} (ก่อนตัวแก้)`, shown, want, [
              { label: 'วันที่บันทึก', values: [shown.text.match(/\d{2}\/\d{2}\/\d{4}/)?.[0] ?? '-', o.at], same: shown.text.includes(o.at) },
            ]);
          });
          await startClip(page, `gap-003-${i + 1}`);
          await hideCompareTable(page);
          await clearEvidenceMarks(page);
        }
      }
      for (const f of failures) f();
    },
  );
});
