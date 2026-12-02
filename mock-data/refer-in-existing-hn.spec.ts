import type { Page, Response } from '@playwright/test';
import { confirmOpenErVisit, expectOk, gotoErDashboard, openVisitDialog, waitForApi, type ErVisit } from '../helpers/functions/er';
import { trackAuthorization } from '../helpers/functions/er-report';
import { erTriagePanel } from '../helpers/functions/er-triage';
import { clicked, expected, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { fetchReferSnapshot, gotoReferInList, mophReferSection, preHospitalInfo, referInRow, type ReferInItem } from '../helpers/functions/refer-in';
import { expect, test } from './fixtures';
import { COVERAGE_UC, SYSTEM, recordMockPatient } from './uat-er';

// ───────────────────────────────────────────────────────────────────────────────────────────────
// Refer In ของผู้ป่วยที่ "มี HN ใน Cortex อยู่แล้ว" — ตอบ sticky [4 – 8] ของ Diagram ER (FigJam SBH-Workflow)
//   คำถาม: กด "รับผู้ป่วยเข้า ER" แล้วข้ามไปหน้าต่าง เปิด Visit ER เลย หรือขึ้นฟอร์มลงทะเบียน?
//   ข้อมูล: Refer 0050/69 (UATC0016-202610-132 · เราส่งเอง 5 ต.ค. 2026 · เลขบัตรสมมติ) → HN 6904036 (ไม่มี Encounter / Admission)
// รัน (SBH Prod — ผู้ใช้สั่ง "ทดสอบบน Prod" 30 พ.ย. 2026 · 1 ราย · เปิดจอ):
//   npx playwright test -c playwright.sbh-prod.config.ts refer-in-existing-hn --headed
// ⚠ ไม่ใช้ acceptReferToEr ของ UAT-ER-tor-11-14 — ตัวนั้นกด "ลงทะเบียนผู้ป่วย" ให้เอง ผู้ป่วยที่มี HN แล้วอาจได้ HN ซ้ำ
//   สเปกนี้บล็อกคำสั่งสร้างผู้ป่วยทั้งหมด · เจอหน้าจอที่ไม่ใช่หน้าต่างเปิด Visit ของ HN เดิม = ถ่ายภาพแล้วหยุด ไม่กดต่อ
//   ไม่กด "ยืนยันผู้ป่วยมาถึงแล้ว" · ไม่บันทึกคัดกรอง · ไม่ปิด Visit (รอผู้ใช้สั่ง)
// ───────────────────────────────────────────────────────────────────────────────────────────────

const REFER_ID = 'UATC0016-202610-132';
const REFER_NO = '0050/69';
const CID = '1101700204502';
const HN = '6904036';
const NAME = { firstName: 'สำราญ', familyName: 'อินทรสุข' };
const FINISHED = ['completed', 'cancelled', 'entered-in-error'];

const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();
const say = (text: string) => {
  console.log(`    ${text}`);
  test.info().annotations.push({ type: 'ผล', description: text });
};

/** อ่านอย่างเดียว · Prod ตอบ 5xx / 403 เป็นพักๆ → ลองใหม่ */
async function getJson<T>(page: Page, auth: string, path: string): Promise<{ status: number; json?: T }> {
  let status = 0;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await page.request.get(path, { headers: { authorization: auth }, timeout: 45_000 }).catch(() => undefined);
    status = res?.status() ?? 0;
    if (res?.ok()) return { status, json: (await res.json()) as T };
    if (status === 404) return { status };
    await page.waitForTimeout(3_000);
  }
  return { status };
}

async function findRefer(page: Page, auth: string): Promise<ReferInItem | undefined> {
  const { json } = await getJson<{ items: ReferInItem[] }>(page, auth, `/cortex-api/moph/refer-in?page=1&perPage=50&cid=${CID}`);
  return json?.items.find((i) => i.referId === REFER_ID);
}

/** HN ทั้งหมดที่ชื่อ-สกุลตรง — ใช้เทียบก่อน / หลังว่าไม่มี HN ซ้ำ */
async function hnsByName(page: Page, auth: string): Promise<string[]> {
  const query = encodeURIComponent(`${NAME.firstName} ${NAME.familyName}`);
  const { status, json } = await getJson<{ data: { hn: string; firstName: string; familyName: string }[] }>(page, auth, `/new-demographic-api/patients?filter[name][startsWith]=${query}`);
  expect(status, 'ค้นผู้ป่วยด้วยชื่อได้').toBe(200);
  return (json?.data ?? []).filter((p) => p.firstName === NAME.firstName && p.familyName === NAME.familyName).map((p) => p.hn);
}

test('Refer In ผู้ป่วยที่มี HN แล้ว — กด รับผู้ป่วยเข้า ER แล้วเกิดอะไรขึ้น', { tag: ['@REFER-IN-HN'] }, async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-prod', 'ข้อมูลที่ใช้มีเฉพาะ SBH Prod');
  test.setTimeout(15 * 60_000);
  const authorization = trackAuthorization(page);

  // กันสร้าง HN ซ้ำทุกทาง (ไม่ว่าหน้าจอจะพาไปไหน)
  const blocked: string[] = [];
  await page.route(
    (url) => /\/cortex-api\/patients\/er-registration$|\/new-demographic-api\/patients\/?$|\/cortex-api\/patients\/?$/.test(url.pathname),
    async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      blocked.push(new URL(route.request().url()).pathname);
      return route.abort();
    },
  );
  // จดคำสั่งที่เขียนข้อมูล (เฉพาะ method + path + สถานะ — ไม่จด header / body)
  const writes: string[] = [];
  const onResponse = (res: Response) => {
    const { pathname } = new URL(res.url());
    if (/^(POST|PUT|PATCH|DELETE)$/.test(res.request().method()) && /\/cortex-api\//.test(pathname) && !/graphql|\/search|\/evaluate/.test(pathname)) writes.push(`${res.request().method()} ${pathname} ${res.status()}`);
  };

  await gotoErDashboard(page);
  let status = 0;
  for (let attempt = 1; attempt <= 3 && status !== 200; attempt++) status = await gotoReferInList(page).catch(() => 0);
  if (status !== 200) await snapEvidence(page, `หยุด — เปิดหน้า รับ Refer เข้า ไม่ได้ (API ${status})`);
  expect(status, 'หน้า รับ Refer เข้า ต้องโหลดรายการได้').toBe(200);

  // ---------- ตรวจข้อมูลก่อนเขียน (อ่านอย่างเดียว) ----------
  const auth = authorization();
  const refer = await findRefer(page, auth);
  expect(refer, `ต้องเจอ Refer ${REFER_NO}`).toBeTruthy();
  expect({ no: refer!.referOutNo, cid: refer!.cid, status: refer!.status, linked: refer!.linkedVisit ?? null }, 'ใบส่งตัวต้องยังรอรับ').toEqual({ no: REFER_NO, cid: CID, status: 'deliver', linked: null });
  expect(refer!.originHn, 'ต้องเป็นใบส่งตัว Mock').toMatch(/^UAT/);
  type Patient = { hn: string; firstName: string; familyName: string };
  const found = await getJson<Patient & { data?: Patient }>(page, auth, `/new-demographic-api/patients/${CID}`);
  const patient = found.json?.data ?? found.json;
  expect(patient && { hn: patient.hn, firstName: patient.firstName, familyName: patient.familyName }, 'เลขบัตรในใบส่งตัวต้องเป็นของ HN เดิม').toEqual({ hn: HN, ...NAME });
  for (const table of ['encounters', 'admissions']) {
    const { status: code, json } = await getJson<{ data: { latestStatusCode: string }[] }>(page, auth, `/generated-emr-api/${table}?filter[hn][equals]=${HN}&perPage=1000`);
    expect(code, `อ่าน ${table} ได้`).toBe(200);
    expect((json?.data ?? []).filter((r) => !FINISHED.includes(r.latestStatusCode)), `HN ${HN} ต้องไม่มี ${table} ค้าง`).toEqual([]);
  }
  const hnBefore = await hnsByName(page, auth);
  expect(hnBefore, 'ก่อนรับต้องมี HN เดียว').toEqual([HN]);
  say(`ก่อนรับ: Refer ${REFER_NO} รอรับ · เลขบัตรตรงกับ HN ${HN} · ไม่มี Visit ค้าง`);

  // ---------- กดรับ ----------
  const search = page.getByRole('searchbox', { name: 'ค้นหาด้วยเลขบัตรประชาชน' });
  await search.fill(CID);
  await search.press('Enter');
  const row = referInRow(page, refer!);
  await expect(row, 'ต้องได้แถวของใบส่งตัวนี้ 1 แถว').toHaveCount(1, { timeout: 45_000 });
  say(`ปุ่มในแถว: ${(await row.getByRole('button').allInnerTexts()).map(clean).join(' | ')}`);
  const accept = row.getByRole('button', { name: 'รับผู้ป่วยเข้า ER' });
  if (!(await accept.count())) {
    await markEvidence(expected(row));
    await snapEvidence(page, 'หยุด — ไม่มีปุ่ม รับผู้ป่วยเข้า ER');
  }
  await expect(accept, 'ต้องมีปุ่ม รับผู้ป่วยเข้า ER').toBeEnabled();
  await markEvidence(expected(row), clicked(accept));
  await snapEvidence(page, 'ก่อนกด — แถวใบส่งตัวของผู้ป่วยที่มี HN แล้ว');

  page.on('response', onResponse);
  let visit: ErVisit | undefined;
  try {
    await accept.click();
    const dialog = openVisitDialog(page);
    const register = page.getByRole('button', { name: /^ลงทะเบียนผู้ป่วย/ }).filter({ visible: true }).first();
    const confirmBox = page.locator('.ant-modal-confirm, .ant-popconfirm').filter({ visible: true }).first();
    const state = async () => {
      if (await dialog.isVisible().catch(() => false)) return 'visit-dialog';
      if (await confirmBox.isVisible().catch(() => false)) return 'confirm';
      if (await register.isVisible().catch(() => false)) return 'register';
      if (/\/cortex\/next\/patients\/\w+/.test(page.url())) return 'patient-page';
      return '';
    };
    let now = '';
    await expect.poll(async () => (now = await state()), { message: 'หลังกดต้องมีหน้าจอถัดไป', timeout: 90_000 }).not.toBe('');
    // ฟอร์มลงทะเบียนอาจขึ้นก่อนแวบเดียวระหว่างระบบค้น HN → รอให้นิ่งแล้วอ่านซ้ำ
    if (now === 'register') {
      await dialog.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
      now = await state();
    }
    say(`หลังกด รับผู้ป่วยเข้า ER → ${now} · path ${new URL(page.url()).pathname}`);

    if (now !== 'visit-dialog') {
      const text = clean(now === 'confirm' ? await confirmBox.innerText() : await page.getByRole('main').innerText().catch(() => ''));
      await test.info().attach('ข้อความบนจอ', { body: text, contentType: 'text/plain' });
      await markEvidence(expected(now === 'confirm' ? confirmBox : now === 'register' ? register : page.getByRole('main')));
      await snapEvidence(page, `หยุด — หลังกดขึ้น ${now}`);
      say(`หยุดที่ ${now} (ไม่กดต่อ): ${text.slice(0, 500)}`);
      throw new Error(`หยุดตามแผน: หลังกดรับไม่ใช่หน้าต่างเปิด Visit (${now})`);
    }

    // หน้าต่างต้องเป็นของ HN เดิมเท่านั้น ถึงจะยืนยัน
    const hnText = dialog.getByText(`HN ${HN}`, { exact: true });
    const dialogText = clean(await dialog.innerText());
    say(`หน้าต่างเปิด Visit: ${dialogText.slice(0, 300)}`);
    if (!(await hnText.isVisible().catch(() => false))) await snapEvidence(page, 'หยุด — หน้าต่างเปิด Visit ไม่ใช่ HN เดิม');
    await expect(hnText, `หน้าต่างต้องแสดง HN ${HN}`).toBeVisible();
    const submit = dialog.getByTestId('create-visit-submit');
    const coverage = dialog.getByRole('cell', { name: /^[A-Z]\d{2,}\s*-\s*/ });
    await markEvidence(expected(hnText), clicked(submit));
    await snapEvidence(page, 'หลังกดรับ — ขึ้นหน้าต่างเปิด Visit ของ HN เดิม (ก่อนกดยืนยัน)');
    if (await coverage.count()) {
      say(`สิทธิที่ระบบเติมให้: ${(await coverage.allInnerTexts()).map(clean).join(' · ')}`);
      const created = waitForApi(page, 'POST', '/cortex-api/er/visits', 60_000);
      await submit.click();
      const res = await created;
      await expectOk(res, 'เปิด Visit ER (รับ Refer)');
      visit = ((await res.json()) as { registration?: ErVisit }).registration;
    } else {
      say(`ไม่มีสิทธิในหน้าต่าง → เลือก ${COVERAGE_UC}`);
      visit = await confirmOpenErVisit(page, dialog, COVERAGE_UC);
    }
    expect(visit?.en, 'ต้องได้ EN').toBeTruthy();
    say(`เปิด Visit สำเร็จ: HN ${visit!.hn} · ${visit!.vn} · ${visit!.en}`);
    expect(visit!.hn, 'Visit ต้องเปิดที่ HN เดิม').toBe(HN);

    // ---------- ผลหลังรับ ----------
    await page.waitForURL(new RegExp(`/cortex/next/patients/${HN}`), { timeout: 60_000 }).catch(() => undefined);
    const panel = erTriagePanel(page);
    await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first(), 'ต้องไปฟอร์มคัดกรอง').toBeVisible({ timeout: 90_000 });
    const radio = panel.getByRole('region', { name: 'ER Arrival' }).getByRole('radio', { name: /รับ Refer/ });
    const pre = preHospitalInfo(page);
    const preText = clean(`${await pre.locator('textarea').first().inputValue().catch(() => '')} ${await pre.innerText().catch(() => '')}`);
    say(`วิธีมาถึง "รับ Refer" ถูกเลือก: ${await radio.isChecked().catch(() => false)} · ชื่อ รพ.ต้นทาง: ${preText.includes(clean(refer!.originHospitalName))} · แถบ MOPH Refer: ${await mophReferSection(page).isVisible().catch(() => false)}`);
    if (await pre.isVisible().catch(() => false)) await markEvidence(expected(pre));
    await snapEvidence(page, 'หลังเปิด Visit — ฟอร์มคัดกรองของ HN เดิม');

    const snapshot = await fetchReferSnapshot(page, authorization(), visit!.vn);
    expect(snapshot.referId, 'VN ต้องผูกกับใบส่งตัวนี้').toBe(REFER_ID);
    await expect.poll(async () => (await findRefer(page, authorization()))?.status, { message: 'สถานะใบส่งตัวต้องเป็น receive', timeout: 60_000, intervals: [5_000] }).toBe('receive');
    const after = await findRefer(page, authorization());
    say(`ใบส่งตัวหลังรับ: ${after?.status} · linkedVisit ${after?.linkedVisit?.hn} / ${after?.linkedVisit?.vn} / ${after?.linkedVisit?.en}`);
    expect(after?.linkedVisit?.en, 'ใบส่งตัวต้องผูกกับ EN ที่เปิด').toBe(visit!.en);
    expect(await hnsByName(page, authorization()), 'ต้องไม่มี HN ซ้ำ').toEqual([HN]);
    say('HN ชื่อนี้หลังรับยังมีรายเดียว (ไม่เกิด HN ซ้ำ)');

    await gotoReferInList(page);
    await search.fill(CID);
    await search.press('Enter');
    const received = row.getByRole('cell', { name: 'รับเรียบร้อย', exact: true });
    await expect(received).toBeVisible({ timeout: 45_000 });
    await markEvidence(expected(received));
    await snapEvidence(page, 'รายการ รับ Refer เข้า — สถานะ รับเรียบร้อย');
  } finally {
    page.off('response', onResponse);
    say(`คำสั่งที่เขียนข้อมูล: ${writes.join(' ‖ ') || '-'}`);
    say(`คำสั่งสร้างผู้ป่วยที่ถูกบล็อก: ${blocked.join(' · ') || 'ไม่มี'}`);
    if (visit?.en) {
      recordMockPatient('Refer In ผู้ป่วยมี HN แล้ว', { citizenId: CID, ...NAME, gender: 'ชาย', birthDate: '-' }, visit, `รับ Refer ${REFER_NO} (${REFER_ID}) · HN เดิม · เปิด Visit ER · ยังไม่คัดกรอง · ยังไม่ปิด Visit`);
    }
  }
});
