import type { Locator, Page } from '@playwright/test';
import { checkStep, clicked, expected, filled, hideCompareTable, holdForClip, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { checkInFromOpdList, opdListRow, selectOpdUnit } from '../../../helpers/functions/opd-activity';
import {
  chooseDoctorFilter,
  consultantFilterAt,
  consultNameSearch,
  consultRows,
  consultTab,
  gotoConsultList,
  readConsultRows,
  requesterFilterAt,
  sendConsultFromOpd,
  typePatientName,
  waitConsultRequests,
} from '../../../helpers/functions/opd-consult';
import { expectPatientInfo, fillNewPatientForm, gotoReception, newPatientButton, openNewVisitPanel, receptionFrame, saveNewPatient, saveNewPatientButton } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { openOpdVisit, scheduleWalkInRequest } from '../../../mock-data/uat-er';
import { careMenu, openPatientAs } from '../../../mock-data/uat-play';

// การ์ดบั๊ก SBH-1117 [OPD][รายการปรึกษาแพทย์] ค้นหาชื่อคนไข้ / แพทย์ผู้ร้องขอไม่ได้ ทั้งรับ Consult และส่ง Consult (+ SBH-2066 dropdown แสดงแค่ชื่อ · SBH-2631 ตัวกรองแพทย์)
// ไม่มี TC — ลงผลเป็น Comment ในการ์ด (R45) · ข้อทดสอบ 3 ข้อ (ตาม Comment รอบ Dev-X 16 ต.ค. 2026):
//   ข้อ 1 ค้นชื่อคนไข้ ทั้ง 2 แท็บ · ข้อ 2 รับ Consult → แพทย์ผู้ร้องขอ · ข้อ 3 ส่ง Consult → ผู้รับปรึกษา (แท็บส่ง แพทย์ผู้ร้องขอ = ตัวเองเสมอ)
//   ข้อ 2 / 3 ตรวจคู่: แพทย์ที่ส่ง / รับ Consult ของเรา (ต้องเห็น) + แพทย์อีกคน (ต้องไม่เห็น) — กันกรณีตัวกรองดูผ่านเพราะข้อมูลวันนี้ตรงอยู่แล้ว
// flow: ผู้ป่วย AUTO ใหม่ ลงทะเบียน + Visit OPD ที่เวชระเบียน → เช็คอิน (SBH Dev: คำขอ Walk-in → ลงตารางแพทย์) → user1 ส่ง Consult ถึงบัญชี Doctor
//   → ส่ง Consult (Super_User): ข้อ 1 + ข้อ 3 → รับ Consult (หน้าต่าง Doctor): ข้อ 1 + ข้อ 2 · คลิป 1 ไฟล์ต่อข้อต่อหน้าต่าง (R61) · ไม่ปิด Visit
// ทำต่อกับรายเดิม (ส่ง Consult แล้ว): SBH1117_VISIT=<HN>,<VN>,<EN>,<ชื่อ>,<นามสกุล>
// รัน dev-x: npx playwright test --headed --grep @SBH-1117
// รัน SBH Dev (ผู้ใช้สั่ง Retest 9 ธ.ค. 2026 · "สร้าง 1 ราย ทิ้ง Visit"): npx playwright test -c playwright.sbh-dev.config.ts --headed --grep @SBH-1117 --output=<โฟลเดอร์นอก OneDrive>

const SBH = /srbrhospital/.test(process.env.BASE_URL ?? '');
interface Doctor {
  search: string;
  name: RegExp;
  label: string;
}
// dev-x: Super_User = นาย ทดสอบ มานะ · Doctor = ดร. วิชัย รัตน์ เอื้อเฟื้อ
// SBH Dev (ข้อมูล / บัญชีจาก SBH Prod): Super_User (user1) = ดร. วิชัย เอื้อเฟื้อ · Doctor = นาย กันตวิทย์ สวนทวี
const USER1: Doctor = SBH ? { search: 'เอื้อเฟื้อ', name: /วิชัย (รัตน์ )?เอื้อเฟื้อ/, label: 'ดร. วิชัย เอื้อเฟื้อ' } : { search: 'มานะ', name: /ทดสอบ มานะ/, label: 'นาย ทดสอบ มานะ' };
const DOCTOR: Doctor = SBH ? { search: 'สวนทวี', name: /กันตวิทย์/, label: 'นาย กันตวิทย์ สวนทวี' } : { search: 'เอื้อเฟื้อ', name: /วิชัย/, label: 'ดร. วิชัย รัตน์ เอื้อเฟื้อ' };
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const firstLine = (error: unknown) => (error instanceof Error ? error.message : String(error)).split('\n')[0].replace(/\u001b\[[0-9;]*m/g, '');

test.describe('SBH-1117 รายการปรึกษาแพทย์ ค้นหาชื่อคนไข้ / แพทย์ผู้ร้องขอ', () => {
  // SBH Prod: รันผ่าน playwright.sbh-prod.cards.config.ts (ผู้ใช้สั่ง "รันบน Prod" 9 ธ.ค. 2026)

  test(
    'ผู้ป่วย AUTO ใหม่: ส่ง Consult จาก OPD → ค้นชื่อคนไข้ / แพทย์ผู้ร้องขอ / ผู้รับปรึกษา ในส่ง Consult และรับ Consult (Super_User + Doctor)',
    { tag: ['@SBH-1117', '@SBH-2066', '@SBH-2631'], annotation: ['SBH-1117', 'SBH-2066', 'SBH-2631'].map(linear) },
    async ({ page, browser }) => {
      test.setTimeout(900_000);
      const main = page.getByRole('main');
      const failures: string[] = [];
      const note = (type: string, description: string) => {
        test.info().annotations.push({ type, description });
        console.log(`    ${type}: ${description}`);
      };
      const soft = (p: Page, title: string, body: () => Promise<void>) =>
        checkStep(p, title, body).then(
          () => true,
          (error: unknown) => {
            failures.push(`${title} — ${firstLine(error)}`);
            console.log(`    ✗ ${title} — ${firstLine(error)}`);
            return false;
          },
        );

      // ตัวกรองของทุกคำขอ ConsultRequests (ไว้ดูว่าหน้าเว็บส่งอะไรเมื่อค้น) — แนบท้ายเทส
      const requests: string[] = [];
      const logRequests = (p: Page, who: string) =>
        p.on('request', (req) => {
          const post = req.postData() ?? '';
          if (!/query ConsultRequests\(/.test(post)) return;
          const line = `${who} ${new Date().toISOString().slice(11, 19)} ${JSON.stringify(JSON.parse(post).variables?.filter)}`;
          requests.push(line);
          if (process.env.SBH1117_DEBUG) console.log(`    ${line}`);
        });
      logRequests(page, 'Super_User');

      let [hn, vn, en, firstName, familyName] = (process.env.SBH1117_VISIT ?? '').split(',');
      if (!hn) {
        const patient = newTestPatient('Consult1117');
        firstName = patient.firstName;
        familyName = patient.familyName;
        let newVisitEnabled = false;
        let walkInRequest = false;
        await checkStep(page, 'Pre-condition ลงทะเบียนผู้ป่วย AUTO ใหม่ที่เวชระเบียน', async () => {
          await gotoReception(page);
          await markEvidence(clicked(newPatientButton(page)));
          await fillNewPatientForm(page, patient);
          const f = receptionFrame(page);
          const save = saveNewPatientButton(page);
          await save.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
          await markEvidence(filled(f.getByTestId('firstName')), filled(f.getByTestId('familyName')), clicked(save));
          await snapEvidence(page, 'ก่อนกด — บันทึกผู้ป่วยใหม่');
          hn = await saveNewPatient(page);
          console.log(`    ผู้ป่วย: ${firstName} ${familyName} · HN ${hn}`);
          newVisitEnabled = await expectPatientInfo(page);
          await markEvidence(expected(main.getByText(`HN ${hn}`, { exact: true }).first()));
        });
        await checkStep(page, 'Pre-condition เปิด Visit OPD แผนกอายุรกรรม', async () => {
          if (newVisitEnabled) await openNewVisitPanel(page);
          else note('เปิด Visit', 'ปุ่ม Visit ใหม่ disabled → เปิดจากเมนูจัดการ Visit');
          const opd = await openOpdVisit(page);
          vn = opd.vn;
          en = opd.en;
          walkInRequest = !opd.doctor;
          note('Visit', `${opd.clinic} · ${opd.doctor || 'คำขอ Walk-in'}`);
          console.log(`    ทำต่อถ้าพังก่อนส่ง Consult: SBH1117_VISIT=${hn},${vn},${en},${firstName},${familyName} SBH1117_SEND=1${walkInRequest ? ' SBH1117_SCHEDULE=1' : ''}`);
          await markEvidence(expected(main.getByRole('row').filter({ hasText: /Walk-in|อายุรกรรม/ }).first()));
        });
        if (walkInRequest) {
          // SBH Prod / SBH Dev: Visit อายุรกรรมเป็น "คำขอ Walk-in" → ลงตารางแพทย์ (ระบบเช็คอินให้เอง)
          await checkStep(page, 'Pre-condition ลงตารางแพทย์ (คำขอ Walk-in) เช็คอินอัตโนมัติ', async () => {
            const scheduled = await scheduleWalkInRequest(page, hn);
            note('ลงตารางแพทย์', `${scheduled.doctor} · ${scheduled.slot}`);
          });
        } else {
          await checkStep(page, 'Pre-condition เช็คอิน Visit OPD จากรายการผู้ป่วยนอก', async () => {
            await selectOpdUnit(page);
            const row = await opdListRow(page, hn);
            await checkInFromOpdList(page, row);
            await markEvidence(expected(row));
          });
        }
        console.log(`    ทำต่อกับรายเดิม (ก่อนส่ง Consult): SBH1117_VISIT=${hn},${vn},${en},${firstName},${familyName} + SBH1117_SEND=1`);
      }
      if (process.env.SBH1117_VISIT && process.env.SBH1117_SCHEDULE) {
        await checkStep(page, 'Pre-condition ลงตารางแพทย์ (คำขอ Walk-in) เช็คอินอัตโนมัติ', async () => {
          const scheduled = await scheduleWalkInRequest(page, hn);
          note('ลงตารางแพทย์', `${scheduled.doctor} · ${scheduled.slot}`);
        });
      }
      if (!process.env.SBH1117_VISIT || process.env.SBH1117_SEND) {
        await checkStep(page, `Steps (แพทย์เจ้าของไข้ ${USER1.label}) ส่ง Consult จากเมนู Consult ของหน้าผู้ป่วย OPD ถึง ${DOCTOR.label}`, async () => {
          await page.goto(`/cortex/next/patients/${hn}?en=${en}&vn=${vn}`);
          await expect(main.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
          const created = await sendConsultFromOpd(page, DOCTOR, 'ทดสอบค้นหารายการปรึกษาแพทย์ (SBH-1117)', careMenu, async (save) => {
            const problemBox = main.getByText('Consult Problem', { exact: true }).filter({ visible: true }).last().locator('xpath=following::*[@contenteditable="true"][1]');
            await markEvidence(filled(main.getByRole('combobox', { name: /แพทย์(ขอ|รับ)ปรึกษา/ }).filter({ visible: true }).first()), filled(problemBox), clicked(save));
            await snapEvidence(page, 'ก่อนกด — บันทึก Consult');
          });
          note('Consult', `id ${created.id} · HN ${created.hn} · sourceType ${created.sourceType} · ${created.latestStatusCode}`);
        });
        console.log(`    ทำต่อกับรายเดิม (ส่ง Consult แล้ว): SBH1117_VISIT=${hn},${vn},${en},${firstName},${familyName}`);
      }
      const fullName = `${firstName} ${familyName}`;
      note('ผู้ป่วย', `${fullName} · HN ${hn} · ${vn} · EN ${en}`);
      const query = familyName.slice(0, 11); // นามสกุลส่วนต้น (Consult1117…)

      /** รอตารางนิ่ง (มีแถว หรือขึ้น ไม่มีข้อมูล) */
      const settle = async (p: Page) => {
        const empty = p.getByRole('main').getByText('ไม่มีข้อมูล').filter({ visible: true }).first();
        await expect.poll(async () => (await consultRows(p).count()) > 0 || (await empty.isVisible()), { timeout: 30_000 }).toBe(true);
        await p.waitForTimeout(800);
        return (await consultRows(p).count()) > 0 ? consultRows(p).first() : empty;
      };

      /** ข้อ 1 ค้นชื่อคนไข้ในแท็บที่เปิดอยู่: dropdown แสดงแค่ชื่อ (SBH-2066) → เลือก → API กรองด้วย HN → ทุกแถวเป็นผู้ป่วยรายนี้ */
      const checkNameSearch = async (p: Page, tab: string) => {
        const { option, texts } = await typePatientName(p, query, fullName);
        // กรอบรอบทั้งรายการตัวเลือก (ป้ายบนตัวเลือกเดี่ยวไปทับตัวเลือกอื่น — รอบ Dev-X 9 ธ.ค. 2026)
        await markEvidence(filled(consultNameSearch(p)), expected(p.locator('.ant-select-dropdown:visible').first(), 'ชื่อผู้ป่วยอย่างเดียว ไม่มี HN'));
        await snapEvidence(p, `${tab} — dropdown ชื่อผู้ป่วย`);
        // ชื่อผู้ป่วย AUTO มีตัวเลขอยู่ในนามสกุล → ตรวจเฉพาะเลข HN ของผู้ป่วย / คำว่า HN
        const withHn = texts.filter((t) => t.includes(hn) || /\bHN\b/.test(t));
        const filtered = waitConsultRequests(p, (f) => f.hn === hn);
        await option.click();
        const { filter } = await filtered;
        await settle(p);
        const rows = await readConsultRows(p);
        await showCompareTable(p, `${tab} — ค้นชื่อคนไข้ "${fullName}"`, ['หน้าจอ / คำขอ', 'ที่ควรเป็น'], [
          { label: 'ตัวเลือกใน dropdown', values: [texts.join(' · '), 'ชื่อผู้ป่วยอย่างเดียว ไม่มี HN (SBH-2066)'], same: withHn.length === 0 },
          { label: 'ตัวกรองที่ส่ง', values: [`hn: ${filter.hn}`, `hn: ${hn}`], same: filter.hn === hn },
          { label: 'แถวที่แสดง', values: [rows.map((r) => `${r.hn} ${r.patient}`).join(' · ') || 'ไม่มีข้อมูล', `เฉพาะ HN ${hn}`], same: rows.length > 0 && rows.every((r) => r.hn === hn) },
        ], { side: 'bottom' });
        if (rows.length) await markEvidence(expected(consultRows(p).first(), `เฉพาะ HN ${hn}`));
        await holdForClip(p, 2_000);
        expect(withHn, 'dropdown ชื่อผู้ป่วยต้องไม่แสดง HN').toEqual([]);
        expect(rows.length, 'ค้นชื่อคนไข้แล้วต้องเจอรายการ Consult ของผู้ป่วยรายนี้').toBeGreaterThan(0);
        expect(rows.filter((r) => r.hn !== hn).map((r) => r.hn), 'ทุกแถวต้องเป็นผู้ป่วยที่ค้น').toEqual([]);
      };

      /**
       * ข้อ 2 / 3 เลือกแพทย์ในช่อง แพทย์ผู้ร้องขอ (คอลัมน์ ผู้ส่ง) / ผู้รับปรึกษา (คอลัมน์ แพทย์ผู้ให้คำปรึกษา)
       * ours = Consult ของผู้ป่วยรายนี้ต้องอยู่ (แพทย์ที่ตรง) / ต้องไม่อยู่ (แพทย์อีกคน) · ทุกแถวที่เหลือต้องเป็นแพทย์ที่เลือก
       */
      const checkDoctorFilter = async (p: Page, tab: string, field: 'แพทย์ผู้ร้องขอ' | 'ผู้รับปรึกษา', who: Doctor, ours: boolean, prev: unknown) => {
        const select: Locator = field === 'แพทย์ผู้ร้องขอ' ? await requesterFilterAt(p) : await consultantFilterAt(p);
        const key = field === 'แพทย์ผู้ร้องขอ' ? 'authorizedPractitionerIds' : 'targetPractitionerIds';
        const column = field === 'แพทย์ผู้ร้องขอ' ? 'ผู้ส่ง' : 'แพทย์ผู้ให้คำปรึกษา';
        const filtered = waitConsultRequests(p, (f) => Array.isArray(f[key]) && (f[key] as unknown[]).length > 0 && JSON.stringify(f[key]) !== JSON.stringify(prev), 20_000);
        const chosen = await chooseDoctorFilter(p, select, who.search, who.name);
        const result = await filtered.catch(() => undefined);
        const target = await settle(p);
        const rows = await readConsultRows(p);
        const names = rows.map((r) => (field === 'แพทย์ผู้ร้องขอ' ? r.sender : r.consultant));
        const others = names.filter((n) => !who.name.test(n));
        const hasOurs = rows.some((r) => r.hn === hn);
        await showCompareTable(p, `${tab} — ${field} "${chosen}"`, ['หน้าจอ / คำขอ', 'ที่ควรเป็น'], [
          { label: 'ตัวกรองที่ส่ง', values: [result ? `${key}: ${JSON.stringify(result.filter[key])}` : `ไม่มี ${key} ของแพทย์ที่เลือก`, `${key} = ${who.label}`], same: !!result },
          { label: `${column} ของทุกแถว`, values: [[...new Set(names)].join(' · ') || 'ไม่มีข้อมูล', rows.length ? who.label : `${who.label} (หรือไม่มีข้อมูล)`], same: others.length === 0 },
          { label: `Consult ของ HN ${hn}`, values: [hasOurs ? 'แสดง' : 'ไม่แสดง', ours ? 'แสดง' : 'ไม่แสดง'], same: hasOurs === ours },
          { label: 'จำนวนแถว', values: [`${rows.length}`, ours ? '≥ 1' : 'ไม่มีแถวของแพทย์อื่น'], same: ours ? rows.length > 0 : others.length === 0 },
        ], { side: 'bottom' });
        await markEvidence(filled(select, chosen), expected(target, ours ? `${column} = ${who.label}` : `ไม่มี Consult ของ HN ${hn}`));
        await holdForClip(p, 2_000);
        expect(result, `เลือก${field}แล้วต้องส่งตัวกรอง ${key} ไปกับคำขอ`).toBeTruthy();
        expect(others, `ทุกแถวต้องมี${column}เป็น ${who.label}`).toEqual([]);
        expect(hasOurs, ours ? `ต้องเห็น Consult ของ HN ${hn}` : `ต้องไม่เห็น Consult ของ HN ${hn}`).toBe(ours);
        return result?.filter[key];
      };

      const openTab = async (p: Page, tab: 'รับ Consult' | 'ส่ง Consult') => {
        await gotoConsultList(p);
        const loaded = waitConsultRequests(p, () => true).catch(() => undefined);
        await consultTab(p, tab).click();
        await loaded;
        await settle(p);
      };

      // ส่ง Consult (แพทย์เจ้าของไข้ · Super_User)
      await selectOpdUnit(page);
      await openTab(page, 'ส่ง Consult');
      await startClip(page, 'item1-send-name');
      await soft(page, 'ข้อ 1 ส่ง Consult — ค้นหาด้วยชื่อคนไข้ (dropdown แสดงแค่ชื่อ · กรองเฉพาะผู้ป่วยรายนั้น)', () => checkNameSearch(page, 'ส่ง Consult'));
      await startClip(page, "gap-send"); // ตัดคลิปข้อ 1 ก่อนโหลดหน้าใหม่ (จอขาวท้ายคลิป)
      await hideCompareTable(page);
      await openTab(page, 'ส่ง Consult');
      await startClip(page, 'item3-send-consultant');
      let prev: unknown;
      await soft(page, `ข้อ 3 ส่ง Consult — ผู้รับปรึกษา = ${DOCTOR.label} (ต้องเห็น Consult ของผู้ป่วยรายนี้)`, async () => {
        prev = await checkDoctorFilter(page, 'ส่ง Consult', 'ผู้รับปรึกษา', DOCTOR, true, undefined);
      });
      await hideCompareTable(page);
      await soft(page, `ข้อ 3 ส่ง Consult — ผู้รับปรึกษา = ${USER1.label} (ต้องไม่เห็น Consult ที่ส่งถึง ${DOCTOR.label})`, async () => {
        await checkDoctorFilter(page, 'ส่ง Consult', 'ผู้รับปรึกษา', USER1, false, prev);
      });
      await hideCompareTable(page);
      await startClip(page, 'after');

      // รับ Consult (แพทย์ผู้รับ Consult · Doctor ในหน้าต่างแยก)
      const pageB = await openPatientAs(browser, 'Doctor', hn);
      logRequests(pageB, 'Doctor');
      await trackVideo(pageB, 'Doctor');
      try {
        await selectOpdUnit(pageB);
        await openTab(pageB, 'รับ Consult');
        await startClip(pageB, 'item1-receive-name');
        await soft(pageB, 'ข้อ 1 รับ Consult — ค้นหาด้วยชื่อคนไข้ (dropdown แสดงแค่ชื่อ · กรองเฉพาะผู้ป่วยรายนั้น)', () => checkNameSearch(pageB, 'รับ Consult'));
        await startClip(pageB, "gap-receive"); // ตัดคลิปข้อ 1 ก่อนโหลดหน้าใหม่ (จอขาวท้ายคลิป)
        await hideCompareTable(pageB);
        await openTab(pageB, 'รับ Consult');
        await startClip(pageB, 'item2-receive-requester');
        let prevB: unknown;
        await soft(pageB, `ข้อ 2 รับ Consult — แพทย์ผู้ร้องขอ = ${USER1.label} (ต้องเห็น Consult ของผู้ป่วยรายนี้)`, async () => {
          prevB = await checkDoctorFilter(pageB, 'รับ Consult', 'แพทย์ผู้ร้องขอ', USER1, true, undefined);
        });
        await hideCompareTable(pageB);
        await soft(pageB, `ข้อ 2 รับ Consult — แพทย์ผู้ร้องขอ = ${DOCTOR.label} (ต้องไม่เห็น Consult ที่ ${USER1.label} ส่ง)`, async () => {
          await checkDoctorFilter(pageB, 'รับ Consult', 'แพทย์ผู้ร้องขอ', DOCTOR, false, prevB);
        });
        await hideCompareTable(pageB);
      } finally {
        await finishVideo(pageB);
        await pageB.context().close();
      }

      await test.info().attach('ตัวกรองของคำขอ ConsultRequests ทั้งหมด', { body: requests.join('\n'), contentType: 'text/plain' });
      expect(failures, 'ขั้นที่ไม่ผ่าน').toEqual([]);
    },
  );
});
