import { type Page } from '@playwright/test';
import { dismissToast, gotoErDashboard, type ErVisit } from '../helpers/functions/er';
import { admitRequestStatus, createAdmitRequest } from '../helpers/functions/er-admit';
import { trackAuthorization } from '../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../helpers/functions/er-triage';
import { newTestPatient } from '../helpers/functions/test-data';
import { authFile } from '../utils/env';
import { cacheAppAssets, expect, test } from './fixtures';
import { registerAndOpenErVisit } from './uat-er';
import { VITALS_NORMAL, gotoVisit } from './uat-play';

// สคริปต์ชั่วคราว: ตรวจ helper คำขอ Admit (createAdmitRequest → แพทย์ได้ drafted → nurseSubmitAdmitDraft) บน **dev-x เท่านั้น**
// ผู้ป่วย AUTO ใหม่ 1 ราย → Visit ER → คัดกรอง ESI 3 → บัญชี Doctor ส่ง Admit Order ผ่าน helper → สถานะต้องเป็น requested → แถวขึ้นแท็บ คำขอ Admit (ไม่สร้าง AN · ไม่จองเตียง)
// รัน: npx playwright test -c playwright.mock.config.ts mock-data/_check-admit-helper.spec.ts --headed
// ทำต่อผู้ป่วยเดิม (เช่น ร่างค้าง): CHECK_ADMIT_VISIT=<HN>,<VN>,<EN>

async function triage(page: Page, visit: ErVisit) {
  const panel = erTriagePanel(page);
  await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(3_000);
  const zones = panel.locator('[class*="er-triage-zone-options"] button');
  await expect(zones.first(), 'ฟอร์มคัดกรองต้องมีตัวเลือกโซน').toBeVisible({ timeout: 20_000 });
  if (!(await zones.and(page.locator('[aria-pressed="true"]')).count())) {
    const zone = zones.filter({ hasText: 'แนะนำ' }).first();
    await zone.scrollIntoViewIfNeeded();
    await zone.click();
  }
  await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
  await expect(page.getByRole('main').getByText('Clinical Summary', { exact: true }), 'บันทึกคัดกรองแล้วต้องไปหน้า Overview').toBeVisible({ timeout: 90_000 });
  await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ');
}

test('ตรวจ helper คำขอ Admit: แพทย์ได้ร่าง → Nurse ส่งให้ → requested (dev-x)', async ({ page, browser }) => {
  test.setTimeout(15 * 60_000);
  const auth = trackAuthorization(page);
  for (let i = 1; ; i++) { try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; } }
  expect(new URL(page.url()).hostname, 'สคริปต์นี้รันบน dev-x เท่านั้น').toBe('dev-x.cortexcloud.co');

  const resume = process.env.CHECK_ADMIT_VISIT?.split(',').map((s) => s.trim());
  let visit: ErVisit;
  if (resume?.length === 3) {
    visit = { hn: resume[0], vn: resume[1], en: resume[2] };
    console.log(`ทำต่อ HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
  } else {
    const patient = newTestPatient('ADMITCHK');
    visit = await registerAndOpenErVisit(page, patient);
    console.log(`ผู้ป่วย: ${patient.firstName} ${patient.familyName} · HN ${visit.hn} · VN ${visit.vn} · EN ${visit.en}`);
    await dismissToast(page, 'สร้าง Visit สำเร็จ');
    await triage(page, visit);
  }
  console.log(`สถานะคำขอ Admit ก่อนเริ่ม: ${await admitRequestStatus(page, visit.en, auth)}`);

  // บัญชี Doctor (แบบ SBH-3931 doctorDraft — บน dev-x บัญชีนี้ส่งได้แค่ร่าง)
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok', recordVideo: { dir: test.info().outputPath('video-Doctor'), size: { width: 1920, height: 1080 } } });
  await cacheAppAssets(context);
  const doc = await context.newPage();
  try {
    await gotoVisit(doc, visit);
    await doc.waitForTimeout(2_000);
    const req = await createAdmitRequest(doc, 'ทดสอบ helper คำขอ Admit', { visit, auth });
    console.log(`createAdmitRequest: ${JSON.stringify(req)}`);
    test.info().annotations.push({ type: 'ผล createAdmitRequest', description: JSON.stringify(req) });
  } finally {
    await context.close().catch(() => undefined);
  }

  const status = await admitRequestStatus(page, visit.en, auth);
  console.log(`สถานะคำขอ Admit หลัง helper: ${status}`);
  expect(status, 'หลัง helper คำขอต้องเป็น requested').toBe('requested');

  await page.goto('/cortex/admission-center/admission-management?tab=admit-request-list');
  const row = page.getByRole('main').getByRole('row').filter({ hasText: visit.hn }).first();
  await expect(row, `แถว HN ${visit.hn} ต้องขึ้นแท็บ คำขอ Admit`).toBeVisible({ timeout: 90_000 });
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('admit-request-list.png') });
  console.log(`แถว HN ${visit.hn} ขึ้นแท็บ คำขอ Admit แล้ว (มีปุ่ม สร้าง AN: ${await row.getByRole('button', { name: 'สร้าง AN' }).isVisible()})`);
});
