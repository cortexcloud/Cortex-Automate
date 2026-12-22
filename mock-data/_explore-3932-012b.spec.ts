import { expect, test } from './fixtures';
import { trackAuthorization } from '../helpers/functions/er-report';

// สำรวจชั่วคราว (อ่านอย่างเดียว · query อย่างเดียว · ลบเมื่อจบ) — SBH-3932 TC-012: patientScreeningHistory ของ HN ที่คัดกรองผ่านปุ่มคำขอ Walk-in
const Q = `query PatientScreeningHistory($hn: String!, $pagination: PaginationInput, $includeLinkedHns: Boolean) {
  patientScreeningHistory(hn: $hn, pagination: $pagination, includeLinkedHns: $includeLinkedHns) {
    pagination { page perPage totalCount totalPages }
    data { sourceHn recordId version arrivalAt queueNumber businessStatusCode compositionStatusCode suggestedClinicId formName templateId viewElementTag compositionErrorSummary }
  }
}`;
test('อ่าน patientScreeningHistory (query อย่างเดียว)', async ({ page }) => {
  const auth = trackAuthorization(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  await expect.poll(() => { try { return auth().length; } catch { return 0; } }, { timeout: 30_000 }).toBeGreaterThan(0);
  for (const hn of (process.env.EXP_HNS ?? '').split(',').filter(Boolean)) {
    const r = await page.request.post('/cortex-api/graphql', { headers: { authorization: auth(), 'content-type': 'application/json' }, data: { query: Q, variables: { hn, pagination: { page: 1, perPage: 20 }, includeLinkedHns: false } } });
    console.log(`HIST ${hn} ${r.status()} ${(await r.text()).slice(0, 700)}`);
  }
});
