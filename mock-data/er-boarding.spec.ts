import { type Page } from '@playwright/test';
import { dismissToast, gotoErDashboard, type ErVisit } from '../helpers/functions/er';
import { bangkokToday, fetchErEncounterState } from '../helpers/functions/er-list';
import { trackAuthorization } from '../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../helpers/functions/er-triage';
import { admitCreateAn, putToBed } from '../helpers/functions/ipd-admit';
import { newTestPatient } from '../helpers/functions/test-data';
import { expect, test } from './fixtures';
import { recordMockPatient, registerAndOpenErVisit, SYSTEM } from './uat-er';
import { gotoVisit, VITALS_NORMAL } from './uat-play';

// Mock Data: ผู้ป่วย ER Boarding (รอเตียง) — ผู้ใช้สั่ง 13 พ.ย. 2026 "สร้างคนไข้ ER Boarding ให้หน่อย"
// เลือก: SBH Prod · 1 ราย · ชื่อ AUTO · "มี AN แต่ยังไม่ลงเตียง"
// ขั้น: ลงทะเบียนผู้ป่วย AUTO ใหม่ → เปิด Visit ER → Triage ESI 3 (โซนที่ระบบแนะนำ) → Admit Order → ศูนย์จัดการเตียงสร้าง AN
//       (บน Prod จองเตียง SBHAUTO-xx เท่านั้น — ipd-admit.ts) · ไม่ลงเตียงที่หอ · ไม่ปิด Visit → ผู้ป่วยค้างคอลัมน์ ED Boarding
// รัน: npx playwright test -c playwright.sbh-prod.config.ts er-boarding --headed   (จำนวนราย: BOARDING_COUNT=1)

const COUNT = Number(process.env.BOARDING_COUNT ?? 1);
const log = (t: string) => console.log(`    ${t}`);

/** ฟอร์มคัดกรอง ER รุ่นใหม่: ESI 3 + สัญญาณชีพปกติ → โซนที่ระบบแนะนำ → บันทึก (แบบ SBH-3884) */
async function triage(page: Page, visit: ErVisit) {
  const panel = erTriagePanel(page);
  await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first(), 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toBeVisible({ timeout: 90_000 });
  await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(3_000);
  const locked = page.getByRole('main').getByText('ร่างถูกแก้ไขจากที่อื่น', { exact: false });
  for (let i = 0; i < 3 && (await locked.isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).click();
    await page.waitForTimeout(5_000);
  }
  const zones = panel.locator('[class*="er-triage-zone-options"] button');
  await expect(zones.first(), 'ฟอร์มคัดกรองต้องมีตัวเลือกโซน').toBeVisible({ timeout: 20_000 });
  if (!(await zones.and(page.locator('[aria-pressed="true"]')).count())) {
    const zone = zones.filter({ hasText: 'แนะนำ' }).first();
    await expect(zone, 'ต้องมีโซนที่ระบบแนะนำ').toBeVisible({ timeout: 20_000 });
    await zone.scrollIntoViewIfNeeded();
    await zone.click();
  }
  await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
  await expect(page.getByRole('main').getByText('Clinical Summary', { exact: true }), 'บันทึกคัดกรองแล้วต้องไปหน้า Overview').toBeVisible({ timeout: 90_000 });
  await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ');
}

/** สถานะจาก API บอร์ด (`/er/encounters/<EN>` ไม่มีช่อง patientStatus — SBH Prod 13 พ.ย. 2026) */
async function checkOnBoard(page: Page, auth: () => string, visit: ErVisit) {
  const state = await fetchErEncounterState(page, auth(), visit.en, bangkokToday());
  log(`สถานะ: ${JSON.stringify(state)}`);
  expect(state.patientStatus, 'ผู้ป่วยต้องอยู่สถานะรอเตียง').toBe('bed_waiting');
  await gotoErDashboard(page);
  const card = page.locator('.ant-card').filter({ hasText: `HN: ${visit.hn}` }).first();
  await expect(card, 'การ์ดผู้ป่วยต้องอยู่บนบอร์ด ER').toBeVisible({ timeout: 60_000 });
  await card.scrollIntoViewIfNeeded();
  await test.info().attach('บอร์ด ER — ผู้ป่วย Boarding', { body: await page.screenshot(), contentType: 'image/png' });
  return state;
}

test.describe(`Mock ER Boarding — ผู้ป่วยรอเตียง (มี AN ยังไม่ลงเตียง) (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 900_000 });

  // ตรวจซ้ำผู้ป่วยที่สร้างแล้ว (ไม่สร้างใหม่): BOARDING_VISIT="<HN>,<VN>,<EN>"
  test('ตรวจผู้ป่วย Boarding เดิม', { tag: ['@ER-BOARDING-CHECK'] }, async ({ page }) => {
    test.skip(!process.env.BOARDING_VISIT, 'ต้องระบุ BOARDING_VISIT');
    const [hn, vn, en] = process.env.BOARDING_VISIT!.split(',').map((s) => s.trim());
    const auth = trackAuthorization(page);
    await gotoErDashboard(page);
    await checkOnBoard(page, auth, { hn, vn, en } as ErVisit);
  });

  for (let i = 1; i <= (process.env.BOARDING_VISIT ? 0 : COUNT); i++) {
    test(`ผู้ป่วย ER Boarding รายที่ ${i}`, { tag: ['@ER-BOARDING'] }, async ({ page }) => {
      const auth = trackAuthorization(page);
      const patient = newTestPatient('Boarding');
      let visit!: ErVisit;

      await test.step('ลงทะเบียนผู้ป่วย AUTO ใหม่ + เปิด Visit ER', async () => {
        await gotoErDashboard(page);
        visit = await registerAndOpenErVisit(page, patient);
        recordMockPatient('ER-Boarding', patient, visit, 'เปิด Visit ER (กำลังทำ Triage / Admit)');
        await dismissToast(page, 'สร้าง Visit สำเร็จ');
      });

      await test.step('Triage ESI 3', async () => triage(page, visit));

      let an = '';
      let ward = '';
      await test.step('Admit Order → ศูนย์จัดการเตียงสร้าง AN (จองเตียง SBHAUTO · ยังไม่ลงเตียง)', async () => {
        await gotoVisit(page, visit);
        ({ an, ward } = await admitCreateAn(page, visit, auth, (t, d) => log(`${t}: ${d}`), 'ทดสอบ Mock ER Boarding'));
      });

      await test.step('ตรวจสถานะรอเตียง + บอร์ด ER คอลัมน์ ED Boarding', async () => {
        log(`AN ${an} · หอ ${ward}`);
        await checkOnBoard(page, auth, visit);
        recordMockPatient('ER-Boarding', patient, visit, `Triage ESI 3 + Admit Order (${ward}) + AN ${an} จองเตียง SBHAUTO ยังไม่ลงเตียง → ED Boarding (ไม่ปิด Visit)`);
      });
    });
  }

  // ผู้ใช้สั่ง 13 พ.ย. 2026 "ลองสร้างคนไข้ ER ที่ Admit เข้า Ward ให้ 1 คน" (SBH Prod · AUTO ใหม่) → ทำต่อจาก AN: IPD ลงเตียง SBHAUTO ที่หอ
  test('ผู้ป่วย ER Admit เข้า Ward (ลงเตียงที่หอแล้ว)', { tag: ['@ER-WARD'] }, async ({ page }) => {
    const auth = trackAuthorization(page);
    const patient = newTestPatient('Ward');
    let visit!: ErVisit;

    // ทำต่อผู้ป่วยที่ Triage แล้ว (พังที่ขั้น Admit): WARD_VISIT="<HN>,<VN>,<EN>"
    const resume = process.env.WARD_VISIT?.split(',').map((s) => s.trim());
    if (resume?.length === 3) {
      visit = { hn: resume[0], vn: resume[1], en: resume[2] } as ErVisit;
      log(`ทำต่อ HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    } else {
      await test.step('ลงทะเบียนผู้ป่วย AUTO ใหม่ + เปิด Visit ER', async () => {
        await gotoErDashboard(page);
        visit = await registerAndOpenErVisit(page, patient);
        recordMockPatient('ER-Ward', patient, visit, 'เปิด Visit ER (กำลังทำ Triage / Admit / ลงเตียง)');
        await dismissToast(page, 'สร้าง Visit สำเร็จ');
      });

      await test.step('Triage ESI 3', async () => triage(page, visit));
    }

    let an = '';
    let ward = '';
    // ทำต่อเฉพาะขั้นลงเตียง (AN สร้างแล้ว): WARD_VISIT + WARD_NAME="<ชื่อหอ>" — AN อ่านจาก API บอร์ด
    if (resume && process.env.WARD_NAME) {
      ward = process.env.WARD_NAME;
      await gotoErDashboard(page);
      an =(await fetchErEncounterState(page, auth(), visit.en, bangkokToday())).an ?? '';
      expect(an, 'ผู้ป่วยต้องมี AN แล้ว').toBeTruthy();
      log(`ทำต่อขั้นลงเตียง: AN ${an} · หอ ${ward}`);
    } else await test.step('Admit Order → ศูนย์จัดการเตียงสร้าง AN (จองเตียง SBHAUTO)', async () => {
      await gotoVisit(page, visit);
      ({ an, ward } = await admitCreateAn(page, visit, auth, (t, d) => log(`${t}: ${d}`), 'ทดสอบ Mock ER Admit เข้า Ward'));
      log(`AN ${an} · หอ ${ward}`);
    });

    let bed = '';
    await test.step('IPD ลงเตียง SBHAUTO ที่หอ', async () => {
      bed = await putToBed(page, visit, ward, (t, d) => log(`${t}: ${d}`));
    });

    await test.step('ตรวจสถานะหลังลงเตียง', async () => {
      await expect.poll(async () => (await fetchErEncounterState(page, auth(), visit.en, bangkokToday())).patientStatus, {
        timeout: 120_000, intervals: [5_000], message: 'ลงเตียงแล้วผู้ป่วยต้องไม่อยู่สถานะรอเตียง',
      }).not.toBe('bed_waiting');
      const state = await fetchErEncounterState(page, auth(), visit.en, bangkokToday());
      log(`สถานะ: ${JSON.stringify(state)}`);
      await test.info().attach('หอผู้ป่วยหลังลงเตียง', { body: await page.screenshot(), contentType: 'image/png' });
      // ทำต่อ (WARD_VISIT) ไม่มีข้อมูลชื่อ / เลขบัตรของผู้ป่วยเดิม → แก้บรรทัดใน created-patients.md เอง
      if (!resume) recordMockPatient('ER-Ward', patient, visit, `Triage ESI 3 + Admit Order + AN ${an} → ลงเตียง ${bed} หอ ${ward} (สถานะ ER ${state.patientStatus} · ไม่ปิด Visit)`);
    });
  });
});
