import fs from 'node:fs';
import path from 'node:path';
import type { APIResponse, Browser, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { graphqlMutation } from '../../../helpers/functions/er-disposition';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { waitConsultRequests } from '../../../helpers/functions/opd-consult';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit, recordMenu, requestConsult } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3914 [Bug][ER][Consult] แพทย์ที่ถูกขอปรึกษาตอบ Consult ที่ส่งจาก ER ไม่ได้ — การ์ดบั๊กไม่มี TC · Retest บน Dev-X (13 พ.ย. 2026)
// ผู้ใช้กำหนด: "ใช้หมอ A ปรึกษา User1" → บัญชี Doctor (วิชัย เอื้อเฟื้อ) ขอ Consult จาก Visit ER ถึงแพทย์ของบัญชี Super_User (user1 = "ทดสอบ มานะ")
//   ข้อ 1 คำขอระบุคลินิก (อายุรกรรม) + แพทย์ → user1 เปิดหน้าผู้ป่วย › ประวัติ Consult › ตอบกลับ consult → ต้องมีช่องคำตอบ แล้วตอบ / บันทึกได้
//   ข้อ 2 คำขอระบุแพทย์อย่างเดียว → user1 เปิด ผู้ป่วยนอก › รายการปรึกษาแพทย์ › รับ Consult ค้น HN → ต้องเห็นคำขอ + ตอบจากหน้านั้นได้
// ผู้ป่วย AUTO ใหม่ 1 ราย (R10 · ทิ้งไว้ R11) คัดกรอง ESI 3 / Urgency ด้วยหน้าหลัก · หน้าต่าง Doctor แยก context (ไม่ Logout) ·
// คลิป 1 ไฟล์ต่อข้อต่อหน้าต่าง: clip-item1 / clip-item2 (user1) · video-Doctor/clip-item1-doc / clip-item2-doc (Doctor)
// ทำต่อรายเดิม: SBH3914_VISIT=HN,VN,EN (คัดกรองแล้ว) · SBH3914_ONLY=1 หรือ 2
// รัน (dev-x): npx playwright test --headed --grep @SBH-3914

const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3914' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const row = (label: string, want: string, got: string, same = want === got): CompareRow => ({ label, values: [want, got], same });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
// SBH Prod (14 พ.ย. 2026 · ผู้ใช้อนุญาต "สร้าง 1 ราย แล้วปิด Visit"): Doctor = กันตวิทย์ ขอ Consult ถึง user1 = ดร. วิชัย รัตน์ เอื้อเฟื้อ (แบบในการ์ด)
const SYS = process.env.CORTEX_ENV || 'dev-x';
const USER1 = SYS === 'sbh-prod'
  // ช่อง "แพทย์ขอปรึกษา" ของ Prod แสดง "ดร. วิชัย เอื้อเฟื้อ" (ไม่มี "รัตน์" แบบในการ์ด — รันแรก 14 พ.ย. หาไม่เจอ)
  ? { search: 'วิชัย', name: /วิชัย (รัตน์ )?เอื้อเฟื้อ/, label: 'ดร. วิชัย เอื้อเฟื้อ' }
  : { search: 'มานะ', name: /ทดสอบ มานะ/, label: 'ทดสอบ มานะ' };
const USER1_DOCTOR = { search: USER1.search, name: USER1.name };
const ONLY = process.env.SBH3914_ONLY;
const STATE_FILE = path.join('.cache', 'SBH-3914', `visit-${SYS}.json`);

type ConsultApi = {
  id: number; hn: string; en: string; targetType: string; latestStatusCode: string; consultProblem: string; consultResponse: string | null;
  targetClinic: { id: number; info: { th: { name: string } } } | null; targetLocation: { id: number; code: string } | null;
  targetPractitioner: { id: number; display: string } | null;
};
const Q = `query Q($filter: ConsultRequestFilterInput, $pagination: PaginationInput){ consultRequests(filter:$filter, pagination:$pagination){ data {
  id hn en targetType latestStatusCode consultProblem consultResponse targetClinic{ id info{ th{ name } } } targetLocation{ id code } targetPractitioner{ id display } } } }`;

/** คำขอ Consult ของ HN (API graphql เดียวกับหน้าเว็บ · อ่านอย่างเดียว) */
async function consultsOf(page: Page, auth: () => string, hn: string): Promise<ConsultApi[]> {
  const res: APIResponse = await page.request.post('/cortex-api/graphql', { headers: { authorization: auth() }, data: { query: Q, variables: { filter: { hn }, pagination: { page: 1, perPage: 50 } } } });
  await expectOk(res, `อ่านคำขอ Consult ของ HN ${hn}`);
  return ((await res.json()) as { data: { consultRequests: { data: ConsultApi[] } } }).data.consultRequests.data;
}
const byProblem = (list: ConsultApi[], problem: string) => list.find((c) => norm(c.consultProblem).includes(problem));

/** หน้าต่างบัญชี Doctor (context แยก · อัดวิดีโอด้วย screencast ให้ startClip แยกคลิปต่อข้อได้) */
async function openDoctor(browser: Browser, visit: ErVisit): Promise<Page> {
  const context = await browser.newContext({
    storageState: authFile('Doctor'),
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 1920, height: 1080 },
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
  });
  await cacheAppAssets(context);
  const doc = await context.newPage();
  await gotoVisit(doc, visit);
  await trackVideo(doc, 'Doctor');
  return doc;
}

/** ผู้ป่วย AUTO ใหม่ + คัดกรอง ESI 3 / Urgency (หรือรายเดิมจาก env) */
async function preparePatient(page: Page, note: (t: string, d: string) => void): Promise<ErVisit> {
  const env = process.env.SBH3914_VISIT?.split(',');
  if (env?.length === 3) {
    const v = { hn: env[0], vn: env[1], en: env[2] };
    note('ผู้ป่วย', `รายเดิม HN ${v.hn} · ${v.vn} · ${v.en}`);
    return v;
  }
  return test.step('เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ + คัดกรอง ESI 3 / Urgency', async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient('Consult3914');
    const visit = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify({ ...visit, name: `${patient.firstName} ${patient.familyName}`, at: new Date().toISOString() }, null, 2));
    console.log(`    ผู้ป่วย HN ${visit.hn} · ${visit.vn} · ${visit.en} (จดใน ${STATE_FILE})`);
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
    const urgency = erTriagePanel(page).locator('[class*="er-triage-zone-options"] button').filter({ hasText: /^\s*Urgency/ }).last();
    if ((await urgency.getAttribute('aria-pressed').catch(() => null)) !== 'true') await urgency.click().catch(() => undefined);
    const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
    await saveErTriageForm(page, `คัดกรอง ${visit.en} ESI 3 / Urgency`);
    await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน Urgency`);
    await page.waitForTimeout(3_000);
    return visit;
  });
}

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3914 แพทย์ที่ถูกขอปรึกษาตอบ Consult ที่ส่งจาก ER ได้ (Retest การ์ดบั๊ก)', () => {
  test.setTimeout(30 * 60_000);

  test('หมอ A (Doctor) ขอ Consult จาก ER ถึง User1 → User1 ตอบ (ข้อ 1 ประวัติ Consult · ข้อ 2 รับ Consult)', { tag: ['@SBH-3914'], annotation: [linear] }, async ({ page, browser }) => {
    const r = makeRunner(page);
    const auth = trackAuthorization(page);
    const cmp = (p: Page, title: string, rows: CompareRow[], side: 'left' | 'right' | 'bottom' = 'right') => showCompareTable(p, `SBH-3914 ${title}`, ['Expected', 'จริง'], rows, { side });
    const visit = await preparePatient(page, r.note);
    await gotoVisit(page, visit); // ให้ trackAuthorization ได้ token ก่อนเรียก API
    const doc = await openDoctor(browser, visit);
    const d = makeRunner(doc);
    /** run1: คลิปฝั่ง Doctor ต้นคลิปเป็นหน้าโหลด (spinner) 2–3 วิ → รอเมนูขวา + แผงตั้งต้นโหลดนิ่งก่อนเริ่มคลิป */
    const docReady = async () => {
      await doc.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).waitFor({ timeout: 90_000 }).catch(() => undefined);
      await doc.locator('.ant-spin-spinning').first().waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => undefined);
      await doc.waitForTimeout(4_000);
    };

    /** หน้าต่าง Doctor ขอ Consult แล้วดูแถวในประวัติ Consult ของหน้าต่างตัวเอง */
    async function doctorRequest(item: string, problem: string, to: Parameters<typeof requestConsult>[2]): Promise<ConsultApi | undefined> {
      let created: ConsultApi | undefined;
      await d.soft(`${item} ขั้น 1 หมอ A ขอ Consult จาก ER ถึง User1${to?.clinic ? ' + คลินิกอายุรกรรม' : ' (แพทย์อย่างเดียว)'}`, async () => {
        const target = await requestConsult(doc, problem, to, 'er');
        await snapEvidence(doc, `${item} หลังกด — บันทึกคำขอ Consult`);
        created = byProblem(await consultsOf(page, auth, visit.hn), problem);
        r.note(`${item} คำขอที่สร้าง (API)`, created ? JSON.stringify({ id: created.id, targetType: created.targetType, targetClinic: created.targetClinic?.info.th.name ?? null, targetLocation: created.targetLocation, targetPractitioner: created.targetPractitioner, status: created.latestStatusCode }) : 'ไม่พบ');
        await recordMenu(doc, 'ประวัติ Consult');
        const line = doc.getByRole('main').getByRole('row').filter({ hasText: problem }).first();
        await expect(line, 'ประวัติ Consult ของหน้าต่าง Doctor ต้องมีคำขอที่เพิ่งส่ง').toBeVisible({ timeout: 30_000 });
        const rows = [
          row('ปลายทางที่เลือก', to?.clinic ? `อายุรกรรม + ${USER1.label}` : USER1.label, norm(target), USER1_DOCTOR.name.test(target) && (!to?.clinic || /อายุรกรรม/.test(target))),
          row('แพทย์ปลายทาง (API)', USER1.label, created?.targetPractitioner?.display ?? '-', USER1.name.test(created?.targetPractitioner?.display ?? '')),
          row('สถานะ (API)', 'active', created?.latestStatusCode ?? '-'),
        ];
        await cmp(doc, `${item} คำขอที่ส่ง`, rows, 'bottom');
        await markEvidence(expected(line, 'คำขอ Consult · รอตอบกลับ'));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(doc);
      return created;
    }

    /** หน้าต่าง Consult ที่เปิดแล้ว: ต้องมีช่องคำตอบ → กรอก → บันทึก → ยืนยัน → คืนสถานะจาก CompleteConsultRequest */
    async function answerInDialog(item: string, where: string, answer: string, line: () => Locator) {
      const dialog = page.getByRole('dialog', { name: /Consult/ }).first();
      const editor = dialog.locator('[contenteditable="true"]').first();
      let ok = false;
      await r.soft(`${item} ขั้น 3 หน้าต่าง "ตอบกลับ consult" (${where}) ต้องมีช่องคำตอบให้กรอก`, async () => {
        await expect(dialog).toBeVisible({ timeout: 30_000 });
        await dialog.getByText('คำตอบ', { exact: true }).first().waitFor({ timeout: 30_000 }).catch(() => undefined);
        const hasEditor = await editor.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false);
        const reply = dialog.getByRole('radio', { name: 'ตอบ Consult', exact: true });
        const replyChecked = await reply.isChecked({ timeout: 3_000 }).catch(() => false);
        const viewOnly = await dialog.getByText('ยังไม่มีการตอบกลับ').isVisible().catch(() => false);
        const save = dialog.getByRole('button', { name: 'บันทึก', exact: true });
        const rows = [
          row('ช่อง "คำตอบ" (กรอกได้)', 'มี', hasEditor ? 'มี' : 'ไม่มี'),
          row('ตัวเลือก "ตอบ Consult"', 'เลือกอยู่', replyChecked ? 'เลือกอยู่' : 'ไม่มี / ไม่ได้เลือก'),
          row('ข้อความ "ยังไม่มีการตอบกลับ" (หน้าต่างดูอย่างเดียว)', 'ไม่มี', viewOnly ? 'มี' : 'ไม่มี'),
          row('ปุ่มบันทึก', 'มี', (await save.isVisible().catch(() => false)) ? 'มี' : 'ไม่มี'),
        ];
        r.note(`${item} หน้าต่างตอบกลับ`, rows.map((x) => `${x.label}=${x.values[1]}`).join(' | '));
        // run1: ช่องคำตอบอยู่ใต้ส่วนที่ต้องเลื่อนในหน้าต่าง → กรอบไปตกนอกหน้าต่าง · เลื่อนให้เห็นก่อน แล้วถ่ายก่อนขึ้นตารางเทียบ (ตารางบังส่วนบนหน้าต่าง)
        if (hasEditor) await editor.scrollIntoViewIfNeeded().catch(() => undefined);
        await page.waitForTimeout(800);
        const marks = () => markEvidence(
          ...(hasEditor ? [expected(editor, 'ช่องคำตอบ กรอกได้')] : [expected(dialog, 'ช่องคำตอบ · จริง: ไม่มี (ดูอย่างเดียว)')]),
          ...(replyChecked ? [expected(reply.locator('xpath=ancestor::label[1]'), 'ตอบ Consult')] : []),
        );
        await marks();
        await snapEvidence(page, `${item} หน้าต่างตอบกลับ — ช่องคำตอบ`);
        await clearEvidenceMarks(page);
        await cmp(page, `${item} หน้าต่างตอบกลับ consult`, rows, 'left');
        await marks();
        expect(bad(rows)).toEqual([]);
        ok = true;
      });
      await hideCompareTable(page);
      if (!ok) {
        await page.keyboard.press('Escape').catch(() => undefined);
        return;
      }
      await r.soft(`${item} ขั้น 4 กรอกคำตอบ → บันทึก → ยืนยัน → สถานะเป็น ตอบแล้ว`, async () => {
        await editor.fill(answer);
        await expect(editor).toContainText(answer);
        await dialog.getByRole('checkbox', { name: 'Print ใบนัดอัตโนมัติ' }).uncheck().catch(() => undefined);
        const save = dialog.getByRole('button', { name: 'บันทึก', exact: true });
        await expect(save, 'กรอกคำตอบแล้วปุ่มบันทึกต้องกดได้').toBeEnabled();
        await markEvidence(filled(editor, 'คำตอบ'), clicked(save, 'บันทึก'));
        await snapEvidence(page, `${item} ก่อนกด — บันทึกคำตอบ`);
        await clearEvidenceMarks(page);
        const completed = graphqlMutation(page, 'CompleteConsultRequest', 60_000);
        await save.click();
        const confirm = page.getByRole('dialog', { name: /ยืนยันการบันทึกข้อมูล/ });
        const yes = confirm.getByRole('button', { name: 'ยืนยัน' });
        await expect(yes).toBeVisible({ timeout: 15_000 });
        await markEvidence(clicked(yes, 'ยืนยัน'));
        await snapEvidence(page, `${item} ก่อนกด — ยืนยันการบันทึก`);
        await clearEvidenceMarks(page);
        await yes.click();
        const res = await completed;
        await expectOk(res, `${item} บันทึกคำตอบ Consult`);
        const body = (await res.json()) as { data?: { completeConsultRequest?: { latestStatusCode?: string } }; errors?: { message: string }[] };
        const status = body.data?.completeConsultRequest?.latestStatusCode ?? `error: ${body.errors?.map((e) => e.message).join(' · ')}`;
        await expect(dialog).toBeHidden({ timeout: 30_000 });
        await expect(line(), 'ตอบแล้วแถวต้องเป็น "ตอบแล้ว"').toContainText('ตอบแล้ว', { timeout: 30_000 });
        const api = byProblem(await consultsOf(page, auth, visit.hn), problemOf[item]);
        r.note(`${item} หลังตอบ (API)`, `CompleteConsultRequest → ${status} · consultRequests id ${api?.id} status ${api?.latestStatusCode} · คำตอบ "${norm(api?.consultResponse).slice(0, 80)}"`);
        const rows = [
          row('CompleteConsultRequest', 'completed', status),
          row('สถานะในตาราง', 'ตอบแล้ว', /ตอบแล้ว/.test(await line().innerText()) ? 'ตอบแล้ว' : norm(await line().innerText()).slice(0, 40)),
          row('สถานะ (API)', 'completed', api?.latestStatusCode ?? '-'),
          row('คำตอบที่บันทึก (API)', answer, norm(api?.consultResponse).replace(/<[^>]+>/g, '').trim() || '-', norm(api?.consultResponse).includes(answer)),
        ];
        await cmp(page, `${item} ผลการตอบ`, rows, 'bottom');
        await markEvidence(expected(line(), 'ตอบแล้ว'));
        expect(bad(rows)).toEqual([]);
      });
      await hideCompareTable(page);
    }

    const problemOf: Record<string, string> = {
      'ข้อ 1': `SBH-3914 ข้อ 1 Consult จาก ER (คลินิก+แพทย์) ${visit.en}`,
      'ข้อ 2': `SBH-3914 ข้อ 2 Consult จาก ER (แพทย์อย่างเดียว) ${visit.en}`,
    };

    // ================================================================ ข้อ 1
    if (!ONLY || ONLY === '1') {
      const item = 'ข้อ 1';
      const problem = problemOf[item];
      await docReady();
      await startClip(doc, 'item1-doc');
      // Prod: พิมพ์ "อายุรกรรม" เฉยๆ ได้ตัวแรก "คลินิกอายุรกรรมมะเร็ง (Onco)" → พิมพ์ให้ตรงคลินิกในการ์ด "ห้องตรวจโรคอายุรกรรม - ไข้"
      await doctorRequest(item, problem, { clinic: SYS === 'sbh-prod' ? 'อายุรกรรม - ไข้' : 'อายุรกรรม', doctor: USER1_DOCTOR });
      await startClip(doc, 'gap1-doc');
      await gotoVisit(page, visit);
      await startClip(page, 'item1');
      const line = () => page.getByRole('main').getByRole('row').filter({ hasText: problem }).first();
      let opened = false;
      await r.soft(`${item} ขั้น 2 User1 เปิดหน้าผู้ป่วย › ประวัติ Consult → แถวคำขอ (รอตอบกลับ) → กด ตอบกลับ consult`, async () => {
        await recordMenu(page, 'ประวัติ Consult');
        await expect(line(), 'ประวัติ Consult ต้องมีคำขอของหมอ A').toBeVisible({ timeout: 30_000 });
        await expect(line()).toContainText('รอตอบกลับ');
        const btn = line().getByRole('button', { name: 'ตอบกลับ consult' });
        await markEvidence(expected(line(), 'คำขอจาก ER · รอตอบกลับ'), clicked(btn, 'ตอบกลับ consult'));
        await snapEvidence(page, `${item} ก่อนกด — ตอบกลับ consult (ประวัติ Consult)`);
        await clearEvidenceMarks(page);
        await btn.click();
        opened = true;
      });
      if (opened) await answerInDialog(item, 'ประวัติ Consult', `ตอบ Consult ${item} SBH-3914 โดย User1`, line);
      await startClip(page, 'gap1');
    }

    // ================================================================ ข้อ 2
    if (!ONLY || ONLY === '2') {
      const item = 'ข้อ 2';
      const problem = problemOf[item];
      await gotoVisit(doc, visit);
      await docReady();
      await startClip(doc, 'item2-doc');
      await doctorRequest(item, problem, { doctor: USER1_DOCTOR });
      await startClip(doc, 'gap2-doc');
      const main = page.getByRole('main');
      const listed = waitConsultRequests(page, () => true, 120_000);
      await page.goto('/cortex/opd/consult-request-list?tab=receive');
      const search = main.getByPlaceholder('ค้นหา HN');
      await search.waitFor({ timeout: 120_000 });
      await listed.catch(() => undefined);
      await page.waitForTimeout(2_000);
      await startClip(page, 'item2');
      const line = () => main.locator('tr.ant-table-row').filter({ visible: true }).filter({ hasText: visit.hn }).filter({ hasText: problem }).first();
      let opened = false;
      await r.soft(`${item} ขั้น 2 User1 › รายการปรึกษาแพทย์ › รับ Consult ค้น HN → เห็นคำขอของหมอ A`, async () => {
        await expect(page.getByRole('tab', { name: 'รับ Consult' })).toHaveAttribute('aria-selected', 'true');
        const searched = waitConsultRequests(page, (f) => f.hn === visit.hn, 60_000);
        await search.fill(visit.hn);
        await search.press('Enter');
        const { res, filter } = await searched;
        const data = ((await res.json()) as { data?: { consultRequests?: { data?: ConsultApi[] } } }).data?.consultRequests?.data ?? [];
        r.note(`${item} ตัวกรองที่หน้าเว็บส่ง (ConsultRequests)`, JSON.stringify(filter));
        r.note(`${item} ผลที่ได้`, `${data.length} รายการ: ${data.map((c) => `#${c.id} ${c.latestStatusCode}`).join(', ')}`);
        const visible = await line().waitFor({ timeout: 30_000 }).then(() => true, () => false);
        const api = byProblem(await consultsOf(page, auth, visit.hn), problem);
        const rows = [
          row('ตัวกรอง targetLocations', 'ไม่มี', filter.targetLocations ? JSON.stringify(filter.targetLocations) : 'ไม่มี'),
          row('ตัวกรอง targetPractitionerIds', `[${api?.targetPractitioner?.id ?? '?'}] (${USER1.label})`, JSON.stringify(filter.targetPractitionerIds ?? null), JSON.stringify(filter.targetPractitionerIds) === JSON.stringify([api?.targetPractitioner?.id])),
          row('คำขอข้อ 2 ในตาราง', 'แสดง · รอตอบกลับ', visible ? (/รอตอบกลับ/.test(await line().innerText()) ? 'แสดง · รอตอบกลับ' : `แสดง · ${norm(await line().innerText()).slice(-20)}`) : 'ไม่แสดง (ไม่มีข้อมูล)'),
          row('targetLocation ของคำขอ (API)', 'null (ER ไม่ระบุ)', api?.targetLocation ? JSON.stringify(api.targetLocation) : 'null (ER ไม่ระบุ)'),
        ];
        // run1: ตารางกว้างกว่าจอ คอลัมน์สถานะ / Action อยู่ขวาสุด (ต้องเลื่อนแนวนอน) → ภาพ 1 = ฝั่ง HN · ภาพท้าย step = เลื่อนให้เห็นสถานะ + ปุ่ม
        await markEvidence(filled(search, `HN ${visit.hn}`), ...(visible ? [expected(line(), 'คำขอจาก ER (ข้อ 2)')] : []));
        await snapEvidence(page, `${item} รับ Consult — ค้น HN`);
        await clearEvidenceMarks(page);
        if (visible) {
          const status = line().locator('td').filter({ hasText: 'รอตอบกลับ' }).first();
          await status.scrollIntoViewIfNeeded().catch(() => undefined);
          await line().getByRole('button', { name: 'ตอบกลับ consult' }).scrollIntoViewIfNeeded().catch(() => undefined);
          await page.waitForTimeout(800);
          await cmp(page, `${item} รับ Consult`, rows, 'bottom');
          await markEvidence(expected(status, 'รอตอบกลับ'), expected(line().getByRole('button', { name: 'ตอบกลับ consult' }), 'ปุ่มตอบกลับ'));
        } else {
          await cmp(page, `${item} รับ Consult`, rows, 'bottom');
          await markEvidence(filled(search, `HN ${visit.hn}`));
        }
        expect(bad(rows)).toEqual([]);
        opened = true;
      });
      await hideCompareTable(page);
      if (opened) {
        await r.soft(`${item} ขั้น 2.1 กด ตอบกลับ consult ที่แถวคำขอ`, async () => {
          const btn = line().getByRole('button', { name: 'ตอบกลับ consult' });
          await markEvidence(clicked(btn, 'ตอบกลับ consult'));
          await snapEvidence(page, `${item} ก่อนกด — ตอบกลับ consult (รับ Consult)`);
          await clearEvidenceMarks(page);
          await btn.click();
        });
        await answerInDialog(item, 'รับ Consult', `ตอบ Consult ${item} SBH-3914 โดย User1`, line);
      }
      await startClip(page, 'after');
    }

    await finishVideo(doc).catch(() => undefined);
    await doc.context().close().catch(() => undefined);
    d.finish();
    r.finish();
  });

  // ปิด Visit ผู้ป่วยที่เทสสร้าง (SBH Prod — ผู้ใช้อนุญาต "สร้าง 1 ราย แล้วปิด Visit" 14 พ.ย. 2026) · อ่าน HN / VN จากไฟล์ state ของระบบ
  test('ปิด Visit ผู้ป่วยของการ์ดนี้ที่การเงิน', { tag: ['@SBH-3914-CLOSE'] }, async ({ page }) => {
    test.skip(!fs.existsSync(STATE_FILE), `ไม่มีไฟล์ ${STATE_FILE}`);
    const v = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as ErVisit;
    const result = await closeVisitAtCashier(page, v.hn, v.vn).then(
      (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
      (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
    );
    test.info().annotations.push({ type: 'ปิด Visit', description: `HN ${v.hn} · ${v.vn} · ${v.en}: ${result}` });
    console.log(`    HN ${v.hn} · ${v.vn} · ${v.en}: ${result}`);
  });
});
