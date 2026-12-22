import type { Locator, Page, Request } from '@playwright/test';
import { expectOk } from '../../../helpers/functions/er';
import { graphqlMutation } from '../../../helpers/functions/er-disposition';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { openNewVisitPanel } from '../../../helpers/functions/reception';
import { newTestPatient, type NewPatient } from '../../../helpers/functions/test-data';
import { OPD } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM, recordMockPatient } from '../../../mock-data/uat-er';
import { options, recordMenu } from '../../../mock-data/uat-play';

// การ์ด SBH-3894 [Registration] check box รับยาไปรษณีย์ออกไม่ได้ เมื่อเลือกการแพทย์ทางไกล (ตัวแก้ SBH-3899)
// EXE SBH-5117 → HPY SBH-5118 (TC-001–004 = SBH-5120–5123) · EDG SBH-5119 (TC-005–007 = SBH-5124–5126)
// 1 เทส = 1 ผู้ป่วยใหม่ (R9 · ผู้ใช้สั่ง "สร้างคนไข้ตามที่ต้องใช้งานได้เลย" 16 ธ.ค. 2026) · คลิป 1 ไฟล์ต่อ TC (R61) · TC ที่ไม่ผ่านไม่หยุดเทส (soft) · ไม่ปิด Visit
//   A: TC-001 → 002 → 003 (สร้าง Visit ไม่รับยาไปรษณีย์) · B: TC-004 (สร้าง Visit คงค่า Auto ติ๊ก) · C: TC-005 (ติ๊กออกแล้วติ๊กกลับ → สร้าง) · D: TC-006 → 007 (ไม่สร้าง Visit)
// แผงจัดการ Visit: Walk-in คลินิกอายุรกรรมโรคทั่วไป · คอลัมน์ "การแพทย์ทางไกล" (checkbox ในแถว) · ส่วนข้อมูลเพิ่มเติม checkbox "ต้องการรับยาทางไปรษณีย์"
// SBH Dev 16 ธ.ค. 2026 (index-Mr0NocIi.js): ติ๊กการแพทย์ทางไกล (is_tele = true) → แอปตั้ง preferReceivePostalPrescription = true ครั้งเดียว · ค่าส่งใน CreateVisit ระดับ Visit
// ตรวจค่าที่บันทึก: เมนูซ้าย ประวัติการรับบริการ → คลิก EN → แผงแก้ไข Visit (+ ค่า preferReceivePostalPrescription จาก graphql ที่แผงโหลด)
// รัน SBH Dev: npm run test:sbh-dev -- tests/modules/registration/SBH-3894-telemedicine-postal.spec.ts --headed --grep @SBH-3894 --output=<โฟลเดอร์แยก>

const PARENTS = ['SBH-3894', 'SBH-5117'];
const TCID: Record<string, string> = { '001': 'SBH-5120', '002': 'SBH-5121', '003': 'SBH-5122', '004': 'SBH-5123', '005': 'SBH-5124', '006': 'SBH-5125', '007': 'SBH-5126' };
const TC = (n: string) => `TC-${n} (${TCID[n]})`;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const meta = (tcs: string[]) => ({ tag: ['@SBH-3894', ...tcs.map((n) => `@${TCID[n]}`)], annotation: [...PARENTS, ...tcs.map((n) => TCID[n])].map(linear) });
const squash = (t: string) => t.replace(/\s+/g, ' ').trim();
const CLINIC_SEARCH = 'อายุรกรรมโรคทั่วไป';
const POSTAL = 'ต้องการรับยาทางไปรษณีย์';
const TELE = 'การแพทย์ทางไกล';
const yesNo = (v: boolean | undefined) => (v === undefined ? '-' : v ? 'ติ๊ก' : 'ไม่ติ๊ก');
const TABLE = { side: 'right' as const, top: '430px', width: '600px' };

type Runner = ReturnType<typeof makeRunner>;

const postalBox = (page: Page): Locator => page.getByRole('main').getByRole('checkbox', { name: POSTAL });
/** กรอบรอบ checkbox + ป้ายข้อความ (input ของ antd ซ่อน — ตีกรอบที่ label) */
const wrapOf = (cb: Locator): Locator => cb.locator('xpath=ancestor::label[1]');

/** checkbox การแพทย์ทางไกลของแถว (หาคอลัมน์จากหัวตาราง) + ช่องของคอลัมน์ */
async function teleOf(row: Locator): Promise<{ box: Locator; cell: Locator }> {
  const table = row.locator('xpath=ancestor::table[1]');
  const heads = (await table.locator('thead th').allInnerTexts()).map(squash);
  const i = heads.findIndex((h) => h.includes(TELE));
  expect(i, `แถวรายการเข้ารับบริการต้องมีคอลัมน์ "${TELE}" (หัวคอลัมน์: ${heads.join(' / ')})`).toBeGreaterThanOrEqual(0);
  const cell = row.locator('td').nth(i);
  return { box: cell.getByRole('checkbox').first(), cell };
}

/** กด checkbox 1 ครั้ง แล้วรอค่าเปลี่ยน */
async function toggle(cb: Locator, want: boolean) {
  expect(await cb.isChecked(), `ก่อนกด ช่องต้องเป็น ${yesNo(!want)}`).toBe(!want);
  await wrapOf(cb).click();
  await expect(cb).toBeChecked({ checked: want, timeout: 5_000 });
}

/** ตารางสถานะ 2 ช่อง: ที่ต้องการ vs บนจอ */
async function showState(page: Page, title: string, want: { tele: boolean; postal: boolean }, got: { tele: boolean; postal: boolean }, extra: CompareRow[] = []) {
  const rows: CompareRow[] = [
    { label: `ช่อง "${TELE}"`, values: [yesNo(want.tele), yesNo(got.tele)], same: want.tele === got.tele },
    { label: `ช่อง "${POSTAL}"`, values: [yesNo(want.postal), yesNo(got.postal)], same: want.postal === got.postal },
    ...extra,
  ];
  await showCompareTable(page, title, ['ที่ต้องการ', 'บนจอ'], rows, TABLE);
  return rows;
}

interface Opened { person: NewPatient; hn: string; name: string; row: Locator; tele: Locator; teleCell: Locator; postal: Locator }

/** ลงทะเบียนผู้ป่วยใหม่ → แผงจัดการ Visit → เลือกคลินิก (แถว Walk-in) */
async function prepare(page: Page, run: Runner, key: string): Promise<Opened> {
  const person: NewPatient = newTestPatient(`Post3894${key}`);
  let out: Opened | undefined;
  const ok = await run.soft(`Pre-condition ผู้ป่วย ${key}: ผู้ป่วยใหม่มี HN ไม่มี Visit วันนี้ → แผงจัดการ Visit เลือกคลินิก`, async () => {
    const { hn } = await registerRegPatient(page, '', `SBH-3894 ${key}`, { person });
    await openNewVisitPanel(page);
    await page.waitForTimeout(3_000);
    const row = await pickClinic(page, CLINIC_SEARCH, OPD.clinic);
    const { box, cell } = await teleOf(row);
    const postal = postalBox(page);
    await expect(postal).toBeVisible({ timeout: 30_000 });
    await expect(box).toBeVisible();
    // ค่าตั้งต้นของผู้ป่วยใหม่: ยังไม่ติ๊กทั้ง 2 ช่อง
    await expect(box).not.toBeChecked();
    await expect(postal).not.toBeChecked();
    out = { person, hn, name: `${person.firstName} ${person.familyName}`, row, tele: box, teleCell: cell, postal };
    recordMockPatient(`SBH-3894 ผู้ป่วย ${key}`, person, { hn }, 'แผงจัดการ Visit Walk-in อายุรกรรมโรคทั่วไป');
    run.note(`ผู้ป่วย ${key}`, `${out.name} · HN ${hn}`);
    await markEvidence(expected(row, 'แถว Walk-in คลินิกที่เลือก'), expected(cell, `${TELE}: ไม่ติ๊ก`), expected(wrapOf(postal), `${POSTAL}: ไม่ติ๊ก`));
  });
  if (!ok || !out) throw new Error(`เตรียมผู้ป่วย ${key} ไม่สำเร็จ — ดูขั้น Pre-condition`);
  return out;
}

/** ติ๊กการแพทย์ทางไกล (ขั้นร่วม) — ภาพก่อนกด */
async function tickTele(page: Page, o: Opened, snap: string) {
  await markEvidence(clicked(o.teleCell, `ติ๊ก ${TELE}`));
  await snapEvidence(page, snap);
  await toggle(o.tele, true);
}

/** กดสร้าง → CreateVisit สำเร็จ → VN / EN + ค่า preferReceivePostalPrescription ที่ส่ง */
async function createVisit(page: Page, o: Opened, key: string): Promise<{ vn: string; en: string; sentPostal?: boolean; sentTele?: boolean }> {
  const main = page.getByRole('main');
  const create = main.getByRole('button', { name: 'สร้าง', exact: true });
  await markEvidence(clicked(create), expected(wrapOf(o.postal), `ค่าก่อนกดสร้าง: ${yesNo(await o.postal.isChecked())}`));
  await snapEvidence(page, `ก่อนกด — สร้าง Visit ${key}`);
  const created = graphqlMutation(page, 'CreateVisit', 60_000);
  await create.click();
  const res = await created;
  const req: Request = res.request();
  await expectOk(res, 'สร้าง Visit');
  const body = (await res.json()) as { data?: { createVisit?: { visit?: { vn: string; encounters?: { en: string }[] } | null; attendanceResult?: { vn: string; attendances: { en: string }[] } | null } }; errors?: { message: string }[] };
  const v = body.data?.createVisit;
  const vn = v?.visit?.vn ?? v?.attendanceResult?.vn;
  const en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en;
  if (!vn || !en) throw new Error(`สร้าง Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
  let sentPostal: boolean | undefined;
  let sentTele: boolean | undefined;
  try {
    const vars = (JSON.parse(req.postData() ?? '{}') as { variables?: Record<string, unknown> }).variables ?? {};
    const text = JSON.stringify(vars);
    const p = text.match(/"preferReceivePostalPrescription":(true|false)/);
    const t = text.match(/"is_?[Tt]ele(?:[Mm]edicine)?":(true|false)/);
    sentPostal = p ? p[1] === 'true' : undefined;
    sentTele = t ? t[1] === 'true' : undefined;
  } catch { /* อ่าน payload ไม่ได้ — ใช้ค่าจากแผงแก้ไขแทน */ }
  return { vn, en, sentPostal, sentTele };
}

/** ประวัติการรับบริการ → คลิก EN → แผงแก้ไข Visit → อ่าน checkbox (รอฟอร์มโหลดค่าเดิม) + ค่าจาก API */
async function readSavedPostal(page: Page, hn: string, vn: string, en: string): Promise<{ screen: boolean; api?: boolean; tele: boolean; cb: Locator; teleCell: Locator }> {
  const main = page.getByRole('main');
  let api: boolean | undefined;
  const onRes = async (r: import('@playwright/test').Response) => {
    if (!r.url().endsWith('/cortex-api/graphql') || r.request().method() !== 'POST') return;
    const t = await r.text().catch(() => '');
    if (!t.includes('preferReceivePostalPrescription') || !t.includes(vn)) return;
    const m = t.match(new RegExp(`"vn":"${vn}"[^{}]*?"preferReceivePostalPrescription":(true|false)|"preferReceivePostalPrescription":(true|false)[^{}]*?"vn":"${vn}"`));
    if (m) api = (m[1] ?? m[2]) === 'true';
  };
  page.on('response', onRes);
  try {
    await clearEvidenceMarks(page);
    const viaMenu = await recordMenu(page, 'ประวัติการรับบริการ').then(() => true, () => false);
    if (!viaMenu) await page.goto(`/cortex/next/patients/${hn}?views=serviceHistory`);
    const row = main.getByRole('row').filter({ hasText: en }).first();
    await expect(row, `ประวัติการรับบริการต้องมี EN ${en}`).toBeVisible({ timeout: 60_000 });
    const enCell = row.getByRole('cell', { name: en });
    await markEvidence(clicked(enCell, `EN ${en}`));
    await snapEvidence(page, `ก่อนกด — EN ${en}`);
    await enCell.click();
    const cb = postalBox(page);
    await expect(cb).toBeVisible({ timeout: 45_000 });
    await expect(main.getByText(/^H\d{2} - /).first(), 'แผงแก้ไข Visit ต้องโหลดค่าเดิม (แถวสิทธิ)').toBeVisible({ timeout: 45_000 });
    // ฟอร์มโหลดค่าเดิมตามหลัง (SBH-1384) — อ่านจนค่านิ่ง 3 วิ
    let last = await cb.isChecked();
    let stable = 0;
    for (let i = 0; i < 20 && stable < 3; i++) {
      await page.waitForTimeout(1_000);
      const now = await cb.isChecked();
      stable = now === last ? stable + 1 : 0;
      last = now;
    }
    const svc = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: /อายุรกรรม/ }).first();
    const { box, cell } = await teleOf(svc);
    return { screen: await cb.isChecked(), api, tele: await box.isChecked(), cb, teleCell: cell };
  } finally {
    page.off('response', onRes);
  }
}

/** ขั้นตรวจค่าที่บันทึก (TC-003 / 004 / 005) */
async function verifySaved(page: Page, run: Runner, tc: string, o: Opened, saved: { vn: string; en: string; sentPostal?: boolean }, want: boolean) {
  await run.soft(`${TC(tc)} ขั้น 5 ประวัติการรับบริการ → แผงแก้ไข Visit แสดงค่า ${POSTAL} = ${yesNo(want)}`, async () => {
    const r = await readSavedPostal(page, o.hn, saved.vn, saved.en);
    const extra: CompareRow[] = [
      { label: 'ค่าที่ส่งตอนกดสร้าง (CreateVisit)', values: [String(want), saved.sentPostal === undefined ? '-' : String(saved.sentPostal)], same: saved.sentPostal === undefined || saved.sentPostal === want },
      { label: 'ค่าที่บันทึก (API preferReceivePostalPrescription)', values: [String(want), r.api === undefined ? 'ไม่ได้อ่าน' : String(r.api)], same: r.api === undefined || r.api === want },
    ];
    await showState(page, `${saved.vn} · EN ${saved.en} — แผงแก้ไข Visit`, { tele: true, postal: want }, { tele: r.tele, postal: r.screen }, extra);
    await markEvidence(expected(wrapOf(r.cb), `${POSTAL}: ${yesNo(want)}`), expected(r.teleCell, `${TELE}: ติ๊ก`));
    run.note(`${TC(tc)} ค่าที่บันทึก`, `${saved.vn} · EN ${saved.en} · แผงแก้ไข = ${yesNo(r.screen)} · API = ${r.api ?? '-'} · ส่งตอนสร้าง = ${saved.sentPostal ?? '-'} · การแพทย์ทางไกล = ${yesNo(r.tele)}`);
    expect(r.screen, `แผงแก้ไข Visit: ${POSTAL} ต้อง ${yesNo(want)}`).toBe(want);
    if (r.api !== undefined) expect(r.api, `API: preferReceivePostalPrescription ต้องเป็น ${want}`).toBe(want);
  });
  await hideCompareTable(page);
}

/** ขั้นสร้าง Visit ของ TC (ขั้น 4) */
async function createStep(page: Page, run: Runner, tc: string, o: Opened, key: string) {
  let saved: { vn: string; en: string; sentPostal?: boolean } | undefined;
  await run.soft(`${TC(tc)} ขั้น 4 กดสร้าง → สร้าง Visit สำเร็จ`, async () => {
    saved = await createVisit(page, o, key);
    recordMockPatient(`SBH-3894 ผู้ป่วย ${key} (Visit)`, o.person, { hn: o.hn, vn: saved.vn, en: saved.en }, `Visit Walk-in · ${POSTAL} = ${saved.sentPostal ?? '-'} · ทิ้ง Visit ไว้`);
    const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: 'สร้าง Visit สำเร็จ' }).first();
    const marks = [];
    if (await toast.isVisible().catch(() => false)) {
      await toast.hover().catch(() => undefined);
      marks.push(alerted(toast, saved.vn));
    } else {
      marks.push(expected(page.getByRole('main').getByText(/^รายการเข้ารับบริการ/).first(), `สร้าง Visit สำเร็จ ${saved.vn}`));
    }
    await markEvidence(...marks);
  });
  return saved;
}

test.describe('SBH-3894 การแพทย์ทางไกล: Auto ติ๊กรับยาทางไปรษณีย์ และติ๊กออกได้', () => {
  test.describe.configure({ mode: 'serial' });

  test(`ผู้ป่วย A: Auto ติ๊ก → ติ๊กออก → สร้าง Visit ไม่รับยาไปรษณีย์ (${SYSTEM})`, meta(['001', '002', '003']), async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const run = makeRunner(page);
    const o = await prepare(page, run, 'A');

    await startClip(page, 'TC-001');
    await run.soft(`${TC('001')} ขั้น 4 ติ๊กการแพทย์ทางไกล → ${POSTAL} ถูกติ๊กอัตโนมัติ`, async () => {
      await tickTele(page, o, 'ก่อนกด — ติ๊กการแพทย์ทางไกล');
      await expect(o.postal, `${POSTAL} ต้องถูกติ๊กอัตโนมัติ`).toBeChecked({ timeout: 5_000 });
      await showState(page, `${TC('001')} หลังติ๊ก${TELE}`, { tele: true, postal: true }, { tele: await o.tele.isChecked(), postal: await o.postal.isChecked() });
      await markEvidence(expected(o.teleCell, `${TELE}: ติ๊ก`), expected(wrapOf(o.postal), 'ถูกติ๊กอัตโนมัติ'));
    });
    await hideCompareTable(page);

    await startClip(page, 'TC-002');
    await run.soft(`${TC('002')} ขั้น 4 ติ๊ก ${POSTAL} ออก → ไม่ติ๊ก · ${TELE} ยังติ๊ก`, async () => {
      await expect(o.postal).toBeChecked();
      await markEvidence(clicked(wrapOf(o.postal), 'กดติ๊กออก'), expected(o.teleCell, `${TELE}: ติ๊กอยู่`));
      await snapEvidence(page, 'ก่อนกด — ติ๊กรับยาไปรษณีย์ออก');
      await toggle(o.postal, false);
      await page.waitForTimeout(1_500); // ค่าต้องไม่เด้งกลับเอง
      await showState(page, `${TC('002')} หลังติ๊ก${POSTAL}ออก`, { tele: true, postal: false }, { tele: await o.tele.isChecked(), postal: await o.postal.isChecked() });
      await markEvidence(expected(wrapOf(o.postal), 'ไม่ติ๊ก'), expected(o.teleCell, `${TELE}: ยังติ๊ก`));
      await expect(o.postal).not.toBeChecked();
      await expect(o.tele).toBeChecked();
    });
    await hideCompareTable(page);

    await startClip(page, 'TC-003');
    const saved = await createStep(page, run, '003', o, 'A');
    if (saved) await verifySaved(page, run, '003', o, saved, false);
    run.finish();
  });

  test(`ผู้ป่วย B: คงค่า Auto ติ๊ก → สร้าง Visit รับยาไปรษณีย์ (${SYSTEM})`, meta(['004']), async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const run = makeRunner(page);
    const o = await prepare(page, run, 'B');
    await startClip(page, 'TC-004');
    await run.soft(`${TC('004')} ขั้น 3 ติ๊กการแพทย์ทางไกล (ไม่แตะช่องไปรษณีย์)`, async () => {
      await tickTele(page, o, 'ก่อนกด — ติ๊กการแพทย์ทางไกล B');
      await expect(o.postal).toBeChecked({ timeout: 5_000 });
      await markEvidence(expected(o.teleCell, `${TELE}: ติ๊ก`), expected(wrapOf(o.postal), 'ติ๊กอัตโนมัติ (ไม่แตะ)'));
    });
    const saved = await createStep(page, run, '004', o, 'B');
    if (saved) await verifySaved(page, run, '004', o, saved, true);
    run.finish();
  });

  test(`ผู้ป่วย C: ติ๊กออกแล้วติ๊กกลับ → สร้าง Visit ตามค่าล่าสุด (${SYSTEM})`, meta(['005']), async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const run = makeRunner(page);
    const o = await prepare(page, run, 'C');
    await startClip(page, 'TC-005');
    await run.soft(`${TC('005')} ขั้น 3 ติ๊กการแพทย์ทางไกล → ติ๊กไปรษณีย์ออก → ติ๊กกลับ`, async () => {
      await tickTele(page, o, 'ก่อนกด — ติ๊กการแพทย์ทางไกล C');
      await expect(o.postal).toBeChecked({ timeout: 5_000 });
      await markEvidence(clicked(wrapOf(o.postal), 'ติ๊กออก'));
      await snapEvidence(page, 'ก่อนกด — ติ๊กไปรษณีย์ออก C');
      await toggle(o.postal, false);
      await page.waitForTimeout(1_000);
      await markEvidence(clicked(wrapOf(o.postal), 'ติ๊กกลับ'));
      await snapEvidence(page, 'ก่อนกด — ติ๊กไปรษณีย์กลับ C');
      await toggle(o.postal, true);
      await markEvidence(expected(wrapOf(o.postal), 'ค่าล่าสุด: ติ๊ก'), expected(o.teleCell, `${TELE}: ติ๊ก`));
    });
    const saved = await createStep(page, run, '005', o, 'C');
    if (saved) await verifySaved(page, run, '005', o, saved, true);
    run.finish();
  });

  test(`ผู้ป่วย D: ติ๊กการแพทย์ทางไกลใหม่ / แก้ข้อมูลอื่น (ไม่สร้าง Visit) (${SYSTEM})`, meta(['006', '007']), async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const run = makeRunner(page);
    const o = await prepare(page, run, 'D');

    await startClip(page, 'TC-006');
    await run.soft(`${TC('006')} ขั้น 3 ติ๊กการแพทย์ทางไกล → ติ๊กไปรษณีย์ออก`, async () => {
      await tickTele(page, o, 'ก่อนกด — ติ๊กการแพทย์ทางไกล D');
      await expect(o.postal).toBeChecked({ timeout: 5_000 });
      await markEvidence(clicked(wrapOf(o.postal), 'ติ๊กออก'));
      await snapEvidence(page, 'ก่อนกด — ติ๊กไปรษณีย์ออก D');
      await toggle(o.postal, false);
      await markEvidence(expected(wrapOf(o.postal), 'ไม่ติ๊ก'), expected(o.teleCell, `${TELE}: ติ๊ก`));
    });
    await run.soft(`${TC('006')} ขั้น 4 ติ๊กการแพทย์ทางไกลออก แล้วติ๊กใหม่ → ${POSTAL} ถูกติ๊กอัตโนมัติ`, async () => {
      await markEvidence(clicked(o.teleCell, `ติ๊ก ${TELE} ออก`));
      await snapEvidence(page, 'ก่อนกด — ติ๊กการแพทย์ทางไกลออก D');
      await toggle(o.tele, false);
      const between = await o.postal.isChecked();
      run.note(`${TC('006')} ระหว่างทาง`, `หลังติ๊ก${TELE}ออก ${POSTAL} = ${yesNo(between)} (การ์ดไม่ระบุ — ไม่ตรวจ)`);
      await page.waitForTimeout(1_000);
      await markEvidence(clicked(o.teleCell, `ติ๊ก ${TELE} ใหม่`));
      await snapEvidence(page, 'ก่อนกด — ติ๊กการแพทย์ทางไกลใหม่ D');
      await toggle(o.tele, true);
      await expect(o.postal, `ติ๊ก${TELE}ใหม่แล้ว ${POSTAL} ต้องถูกติ๊กอัตโนมัติ`).toBeChecked({ timeout: 5_000 });
      await showState(page, `${TC('006')} หลังติ๊ก${TELE}ใหม่`, { tele: true, postal: true }, { tele: await o.tele.isChecked(), postal: await o.postal.isChecked() });
      await markEvidence(expected(o.teleCell, `${TELE}: ติ๊กใหม่`), expected(wrapOf(o.postal), 'ถูกติ๊กอัตโนมัติอีกครั้ง'));
    });
    await hideCompareTable(page);

    await startClip(page, 'TC-007');
    await run.soft(`${TC('007')} ขั้น 3 ติ๊ก ${POSTAL} ออก (${TELE} ติ๊กอยู่)`, async () => {
      await expect(o.tele).toBeChecked();
      await markEvidence(clicked(wrapOf(o.postal), 'ติ๊กออก'), expected(o.teleCell, `${TELE}: ติ๊กอยู่`));
      await snapEvidence(page, 'ก่อนกด — ติ๊กไปรษณีย์ออก D-007');
      await toggle(o.postal, false);
    });
    await run.soft(`${TC('007')} ขั้น 4 เปลี่ยน Location + พิมพ์ Note/Remark → ${POSTAL} ยังไม่ติ๊ก`, async () => {
      const table = o.row.locator('xpath=ancestor::table[1]');
      const heads = (await table.locator('thead th').allInnerTexts()).map(squash);
      const locCell = o.row.locator('td').nth(Math.max(0, heads.findIndex((h) => /^Location$/i.test(h))));
      // SBH Dev 16 ธ.ค. (antd รุ่นใหม่): ไม่มี .ant-select-selection-item · ค่าที่เลือกอยู่ใน element ที่มี title
      const selected = locCell.locator('.ant-select [title]').first();
      const readLoc = async () => ((await selected.count()) ? squash((await selected.getAttribute('title')) ?? '') || '(ว่าง)' : '(ว่าง)');
      const before = await readLoc();
      let how = 'ไม่ได้แก้';
      const sel = locCell.locator('.ant-select').first();
      if (await sel.count()) {
        await sel.click();
        // ตัวเลือกเฉพาะดรอปดาวน์ของช่องนี้ (รอบ 16 ธ.ค. options(page) ได้ตัวเลือกของช่อง "หรือรับบริการ")
        const listId = await sel.locator('input[aria-controls]').first().getAttribute('aria-controls');
        const opts = listId
          ? page.locator('.ant-select-dropdown').filter({ has: page.locator(`[id="${listId}"]`) }).locator('.ant-select-item-option')
          : options(page);
        await expect(opts.first()).toBeVisible({ timeout: 15_000 });
        const names = (await opts.allInnerTexts()).map(squash);
        run.note(`${TC('007')} ตัวเลือก Location`, names.join(' / '));
        const other = names.findIndex((n) => n && n !== before);
        if (other >= 0) {
          await opts.nth(other).click();
          await expect.poll(readLoc, { timeout: 10_000 }).not.toBe(before);
          how = 'เลือกค่าอื่น';
        } else {
          // คลินิกนี้มี Location ตัวเลือกเดียว — ล้างค่าแล้วเลือกใหม่ (แก้ช่อง Location 2 ครั้ง)
          await page.keyboard.press('Escape');
          await sel.hover();
          const clear = locCell.locator('.ant-select-clear').first();
          await clear.click();
          await expect.poll(readLoc, { timeout: 10_000 }).toBe('(ว่าง)');
          await page.waitForTimeout(800);
          run.note(`${TC('007')} Location`, `ล้างค่าแล้ว → ${POSTAL} = ${yesNo(await o.postal.isChecked())} · ${TELE} = ${yesNo(await o.tele.isChecked())}`);
          await sel.click();
          await expect(opts.first()).toBeVisible({ timeout: 15_000 });
          await opts.filter({ hasText: before }).first().click();
          await expect.poll(readLoc, { timeout: 10_000 }).toBe(before);
          how = `ล้างค่าแล้วเลือกใหม่ (มีตัวเลือกเดียว: ${names.join(' / ')})`;
        }
      } else {
        run.note(`${TC('007')} Location`, 'ช่อง Location ไม่ใช่ตัวเลือก — เปลี่ยนไม่ได้');
      }
      const after = await readLoc();
      const note = o.row.getByRole('textbox').first();
      await note.fill('ทดสอบ SBH-3894 แก้ข้อมูลอื่น');
      await note.press('Tab');
      await page.waitForTimeout(1_500);
      run.note(`${TC('007')} ข้อมูลอื่น`, `Location ${how}: "${before}" → "${after}" · Note/Remark "ทดสอบ SBH-3894 แก้ข้อมูลอื่น"`);
      await showState(page, `${TC('007')} หลังแก้ Location / Note`, { tele: true, postal: false }, { tele: await o.tele.isChecked(), postal: await o.postal.isChecked() }, [
        { label: 'Location (แก้ไขแล้ว)', values: [how, after], same: true, result: 'ทำแล้ว' },
      ]);
      await markEvidence(filled(locCell, 'Location'), filled(note, 'Note/Remark'), expected(wrapOf(o.postal), 'ยังไม่ติ๊ก'), expected(o.teleCell, `${TELE}: ยังติ๊ก`));
      await expect(o.postal).not.toBeChecked();
      await expect(o.tele).toBeChecked();
    });
    await hideCompareTable(page);
    run.finish();
  });
});
