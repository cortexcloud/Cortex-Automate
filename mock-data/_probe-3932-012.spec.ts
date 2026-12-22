import fs from 'node:fs';
import path from 'node:path';
import { trackAuthorization } from '../helpers/functions/er-report';
import { capturePrintJobs } from '../helpers/functions/print-capture';
import { newTestPatient } from '../helpers/functions/test-data';
import { OPD, preAssessmentFromWalkIn } from './bizsim-opd';
import { expect, test } from './fixtures';
import { closeRegVisit, createVisit, openVisitPanel, pickClinic, registerRegPatient } from './station-reg';
import { addCoverageFirst } from './uat-er';

// ชั่วคราว (ลบเมื่อเขียน spec จริงเสร็จ) — SBH-3932 TC-012 บน SBH Dev: ผู้ใช้ให้ใช้ปุ่ม "คัดกรอง" ของแท็บคำขอ Walk-in (15 ธ.ค. 2026)
// ขั้น: ผู้ป่วย AUTO ใหม่ (S1) → Visit Walk-in → ปุ่มแบบคัดกรองของคำขอ Walk-in → บันทึก → อ่านเมนู รายการคัดกรอง + API patientScreeningHistory
// ไม่ปิด Visit (ใช้ต่อในขั้นเชื่อมโยง) · จด state ลง .cache/3932/state-sbh-dev-012.json
// รัน: npx playwright test -c playwright.sbh-dev.mock.config.ts mock-data/_probe-3932-012.spec.ts --headed --project=chrome --no-deps
const OUT = path.join(__dirname, '../.cache/3932/probe-012');
const STATE = path.join(__dirname, '../.cache/3932/state-sbh-dev-012.json');
const Q = `query PatientScreeningHistory($hn: String!, $pagination: PaginationInput, $includeLinkedHns: Boolean) {
  patientScreeningHistory(hn: $hn, pagination: $pagination, includeLinkedHns: $includeLinkedHns) {
    pagination { totalCount }
    data { sourceHn recordId arrivalAt queueNumber businessStatusCode compositionStatusCode formName }
  }
}`;

test('SBH-3932 TC-012 ลองคัดกรอง S1 ผ่านคำขอ Walk-in (SBH Dev)', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
  const auth = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  const log: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'GET') return;
    const body = r.postData() ?? '';
    const op = /"operationName":"(\w+)"/.exec(body)?.[1] ?? /mutation\s+(\w+)/.exec(body)?.[1] ?? '';
    log.push(`${new Date().toISOString().slice(11, 19)} ${r.method()} ${new URL(r.url()).pathname} ${op}`);
  });
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });

  if (!state.S1) {
    const person = newTestPatient('SBH3932S1');
    const { patient, hn } = await registerRegPatient(page, auth(), 'SBH3932S1', { person, contact: true });
    state.S1 = { hn, name: `${patient.firstName} ${patient.familyName}` };
    fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
    await openVisitPanel(page, hn);
    await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
    await addCoverageFirst(page, OPD.coverage);
    const created = await createVisit(page, print, { label: 'SBH-3932 S1', patient, hn, detail: 'Walk-in' });
    Object.assign(state.S1, { vn: created.vn, en: created.ens[0] });
    fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
    console.log(`S1 HN ${hn} VN ${created.vn} EN ${created.ens[0]}`);
  }
  if (!state.S1.screened) {
    log.push('--- เริ่มคัดกรอง ---');
    await preAssessmentFromWalkIn(page, state.S1.hn, 'AUTO-3932 TC-012 คัดกรองของ HN รอง');
    state.S1.screened = new Date().toISOString();
    fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
    await page.screenshot({ path: path.join(OUT, '01-after-save.png') });
    await page.waitForTimeout(10_000);
  }
  const r = await page.request.post('/cortex-api/graphql', { headers: { authorization: auth(), 'content-type': 'application/json' }, data: { query: Q, variables: { hn: state.S1.hn, pagination: { page: 1, perPage: 20 }, includeLinkedHns: false } } });
  const hist = await r.text();
  console.log(`HIST ${state.S1.hn} ${r.status()} ${hist.slice(0, 900)}`);
  await page.goto(`/cortex/next/patients/${state.S1.hn}?views=screeningHistory`);
  await expect(page.getByText(`HN ${state.S1.hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(12_000);
  fs.writeFileSync(path.join(OUT, 'menu.txt'), (await page.getByRole('main').innerText()).replace(/\d{13}/g, '(เลข)'));
  await page.screenshot({ path: path.join(OUT, '02-menu.png') });
  fs.writeFileSync(path.join(OUT, 'requests.log'), log.join('\n') + `\nHIST ${hist}`);
});

// ผู้ใช้สั่ง "ปิด Visit เลย" (15 ธ.ค. 2026) — ปิด Visit ของ S1 ที่การเงิน
test('SBH-3932 TC-012 ปิด Visit S1 (SBH Dev)', { tag: '@CLOSE-3932-012' }, async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const state = JSON.parse(fs.readFileSync(STATE, 'utf8'));
  expect(state.S1?.vn, 'ต้องมี VN ของ S1 ใน state').toBeTruthy();
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  console.log(await closeRegVisit(page, state.S1.hn, state.S1.vn));
  state.S1.closed = new Date().toISOString();
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
});
