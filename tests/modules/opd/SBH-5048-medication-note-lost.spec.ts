import fs from 'node:fs';
import type { Locator, Page, Request } from '@playwright/test';
import { clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { addNormal, openOrder, preparePatient, sendOrders, type Visit } from '../../../helpers/functions/compound-order';
import { gotoPharmacy } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-5048 [Pharmacy][ทะเบียนยา] กดบันทึกจากหน้าแก้ไขทะเบียนยา หมายเหตุยาเดิมถูกลบ (Sub-Issue ของ SBH-2246)
// ทำซ้ำพร้อมอัดคลิปบน SBH Dev — ผู้ใช้สั่ง "ทำซ้ำพร้อมอัดคลิป" 16 ธ.ค. 2026 (หมายเหตุของยาอีกตัวหายชั่วคราว แล้วคืนค่าผ่าน API ท้ายเทส)
// หมายเหตุยา (medicationData.medicationNote) ไม่มีช่องในหน้าแก้ไขทะเบียนยา — แสดงเป็นไอคอน + tooltip ในรายการคำสั่งยา OPD
//   (fragment OpdCommittedMedication.medicationNote · class *medication-note-icon* · index-Dr6VfabC.js)
// ยา: MED0000762 TRIAMCINOLONE ACETONIDE 10 MG/ML, 1 ML (id 46667 · หมายเหตุ 47 ตัวอักษร · คลังยาครบ บันทึกได้)
// env: SBH5048_HN / SBH5048_VN / SBH5048_EN = ใช้ Visit เดิม (ไม่สร้างผู้ป่วยใหม่) · state .cache/5048/state.json (ค่าก่อนบันทึกไว้คืน)

const DRUG = { code: 'MED0000762', id: 46667, name: 'TRIAMCINOLONE ACETONIDE 10 MG/ML, 1 ML' };
const STATE = '.cache/5048/state.json';
const MED_LIST = '/cortex/setting/pharmacy/medication-master';
type MedData = Record<string, unknown> & { medicationNote?: string | null; compoundable?: boolean; requireNEDReason?: boolean | null; targetDiagnosisCode?: unknown };
type State = { visit?: Visit; before?: MedData; putBody?: Record<string, unknown> };
const readState = (): State => (fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as State) : {});
const writeState = (s: State) => {
  fs.mkdirSync('.cache/5048', { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 2));
};

function trackAuth(page: Page) {
  const s = { auth: '' };
  page.on('request', (r) => {
    const a = r.headers()['authorization'];
    if (a) s.auth = a;
  });
  return s;
}
async function medData(page: Page, auth: string): Promise<MedData> {
  const j = await page.evaluate(async ([u, a]) => (await fetch(u, { headers: { authorization: a } })).json(), [`/cortex-api/medications/${DRUG.id}`, auth] as const);
  return ((j as { data?: { medicationData?: MedData } }).data?.medicationData ?? {}) as MedData;
}
const short = (v: unknown) => (v == null ? 'ว่าง (null)' : typeof v === 'string' ? `"${v}" (${v.length} ตัวอักษร)` : JSON.stringify(v));

/**
 * ไอคอนหมายเหตุยา (ทั้งหน้า) — สำรวจ 16 ธ.ค.: แสดงเฉพาะ 2 จุด (อ่านอย่างเดียว)
 *   1) หน้า Order รูปแบบเดิม เมื่อเปิดสวิตช์ "ขยาย" (ตาราง ยา · class _medication-note-icon_1xpjy_)
 *   2) ห้องยา › Order รอยืนยัน › หน้ารับออเดอร์ (class _medication-note-icon_wgzs3_)
 *   หน้า Order ตั้งต้น (ไม่ขยาย) / Compact / หน้าผู้ป่วยไม่มี preset ไม่แสดง
 */
const noteIcons = (page: Page) => page.locator('[class*="medication-note-icon"]');
const drugRows = (page: Page) => page.getByRole('main').getByRole('row').filter({ hasText: DRUG.code });

/** หน้า Order รูปแบบเดิม + สวิตช์ "ขยาย" */
async function openOrderExpanded(page: Page, visit: Visit) {
  await openOrder(page, visit, true);
  const sw = page.getByRole('main').getByText('ขยาย', { exact: true }).locator('xpath=following::button[@role="switch"][1]').first();
  await sw.waitFor({ timeout: 30_000 });
  if ((await sw.getAttribute('aria-checked')) !== 'true') await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(drugRows(page).first(), 'ต้องเห็นแถวยาที่สั่งไว้').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  return sw;
}
/** ห้องยา › Order รอยืนยัน › หน้ารับออเดอร์ของ HN (ไม่กด สร้างใบยา) */
async function openPharmacyOrder(page: Page, hn: string) {
  const main = page.getByRole('main');
  await gotoPharmacy(page);
  const row = main.getByRole('row').filter({ hasText: `HN ${hn}` }).first();
  if (!(await row.waitFor({ timeout: 15_000 }).then(() => true, () => false))) {
    await main.getByPlaceholder('ค้นหา VN, HN').first().fill(hn);
    await page.keyboard.press('Enter');
  }
  await row.waitFor({ timeout: 60_000 });
  await row.locator('td').nth(4).click();
  await page.getByRole('button', { name: 'สร้างใบยา', exact: true }).waitFor({ timeout: 90_000 });
  await expect(drugRows(page).first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3_000);
}

async function showTooltip(page: Page, icon: Locator, note: string): Promise<Locator> {
  await icon.scrollIntoViewIfNeeded();
  await icon.hover();
  const tip = page.locator('.ant-tooltip:not(.ant-tooltip-hidden)').filter({ hasText: note.slice(0, 12) }).last();
  await tip.waitFor({ timeout: 10_000 });
  return tip;
}

test.describe('SBH-5048 หมายเหตุยาหายหลังบันทึกทะเบียนยา (SBH Dev)', () => {
  test.beforeEach(() => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งทำซ้ำบน SBH Dev');
    test.setTimeout(30 * 60_000);
  });

  test('สั่งยาเห็นหมายเหตุ → บันทึกทะเบียนยา → หมายเหตุหาย → คืนค่า', { tag: ['@SBH-5048'] }, async ({ page }) => {
    const s = trackAuth(page);
    const { soft, note, finish } = makeRunner(page);
    const st = readState();
    const env = process.env;
    let v: Visit | undefined = env.SBH5048_HN ? { hn: env.SBH5048_HN, vn: env.SBH5048_VN ?? '', en: env.SBH5048_EN ?? '' } : st.visit;
    if (!v) {
      v = await preparePatient(page, 'SBH-5048', '5048');
      writeState({ ...st, visit: v });
    }
    const visit = v;
    note('visit', `HN ${visit.hn} · VN ${visit.vn} · EN ${visit.en}`);

    // ---------- 1) สั่งยา → เห็นหมายเหตุยา ----------
    let before = st.before;
    // วิดีโอเริ่มอัดหลังหน้าแรกโหลด — เปิดหน้าทะเบียนยาก่อนให้คลิป 1 ไม่ว่าง (ใช้ Visit เดิม)
    await page.goto(MED_LIST);
    await page.getByPlaceholder('Code, name, generic, TMT').waitFor({ timeout: 60_000 });
    await startClip(page, '1-order');
    const ok1 = await soft('ขั้น 1 ก่อนบันทึกทะเบียนยา: หน้า Order (ขยาย) และหน้ารับออเดอร์ห้องยาแสดงหมายเหตุยา', async () => {
      await openOrder(page, visit, true);
      expect(s.auth, 'ต้องจับ authorization ของหน้าเว็บได้').not.toBe('');
      const cur = await medData(page, s.auth);
      if (!before) {
        before = cur;
        writeState({ ...readState(), before });
      }
      expect(cur.medicationNote, 'ยาทดสอบต้องมีหมายเหตุยาก่อนเริ่ม (คืนค่าแล้ว)').toBe(before.medicationNote);
      note('before', `medicationNote ${short(before.medicationNote)} · compoundable ${cur.compoundable}`);
      if (!(await drugRows(page).count())) {
        // Visit ใหม่ยังไม่มีคำสั่งยานี้ — สั่ง 1 vial ก่อน (Visit เดิมจากรอบแรกมีแล้ว)
        await addNormal(page, DRUG.code, DRUG.name, '1');
        await sendOrders(page);
      }
      const sw = await openOrderExpanded(page, visit);
      const icon = noteIcons(page).first();
      await expect(icon, 'แถวยาต้องมีไอคอนหมายเหตุยา').toBeVisible({ timeout: 30_000 });
      const tip = await showTooltip(page, icon, String(before.medicationNote));
      await markEvidence(clicked(sw, 'ขยาย'), icon, expected(tip, 'หมายเหตุยาจากทะเบียนยา (ชี้ไอคอน ⓘ)'));
      await snapEvidence(page, 'ขั้น 1 หน้า Order เห็นหมายเหตุยา');
      await page.mouse.move(900, 900);
      await openPharmacyOrder(page, visit.hn);
      const icon2 = noteIcons(page).first();
      await expect(icon2, 'หน้ารับออเดอร์ห้องยาต้องมีไอคอนหมายเหตุยา').toBeVisible({ timeout: 30_000 });
      const tip2 = await showTooltip(page, icon2, String(before.medicationNote));
      await markEvidence(icon2, expected(tip2, 'หมายเหตุยา (ห้องยา · ชี้ไอคอน ⓘ)'));
      await snapEvidence(page, 'ขั้น 1 ห้องยาเห็นหมายเหตุยา');
    });
    if (process.env.SBH5048_BEFORE_ONLY) {
      // ถ่ายช่วงก่อนบันทึกซ้ำแบบอ่านอย่างเดียว (หมายเหตุคืนค่าแล้ว = สภาพก่อนบันทึก) — ไม่แก้ทะเบียนยา
      await startClip(page, 'end');
      finish();
      return;
    }
    if (!ok1) {
      fs.writeFileSync('.cache/5048/order-1.html', await page.content());
      throw new Error('ขั้น 1 ไม่ผ่าน — หยุดก่อนแก้ทะเบียนยา');
    }

    // ---------- 2) หน้าแก้ไขทะเบียนยา: เปิดสวิตช์ยาผสมอย่างเดียว → บันทึก ----------
    let putReq: Request | undefined;
    await startClip(page, '2-save');
    await soft('ขั้น 2 แก้ทะเบียนยาเฉพาะสวิตช์ยาผสม แล้วกดบันทึก', async () => {
      await page.mouse.move(10, 600);
      await page.goto(MED_LIST);
      const box = page.getByPlaceholder('Code, name, generic, TMT');
      await box.waitFor({ timeout: 60_000 });
      await box.fill(DRUG.code);
      const r = page.locator('tr.ant-table-row').filter({ hasText: DRUG.code }).first();
      await r.waitFor({ timeout: 30_000 });
      const edit = r.getByRole('button', { name: 'แก้ไข' });
      await markEvidence(filled(box, `ค้น ${DRUG.code}`), clicked(edit));
      await snapEvidence(page, 'ขั้น 2 ค้นยา');
      await edit.click();
      const save = page.getByRole('button', { name: 'บันทึก', exact: true });
      await save.waitFor({ timeout: 60_000 });
      await page.waitForTimeout(3_000);
      await page.getByRole('tab', { name: 'การใช้ยา' }).first().click();
      const sw = page.locator('#compoundable');
      await sw.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1_000);
      expect(await sw.getAttribute('aria-checked'), 'ก่อนเริ่ม ยาต้องยังไม่เป็นยาผสม').toBe('false');
      await sw.click();
      await expect(sw).toHaveAttribute('aria-checked', 'true');
      await markEvidence(filled(sw, 'เปิดสวิตช์ยาผสมอย่างเดียว'), clicked(save));
      await snapEvidence(page, 'ขั้น 2 ก่อนกด บันทึก');
      const req = page.waitForRequest((q) => q.method() === 'PUT' && q.url().endsWith(`/cortex-api/medications/${DRUG.id}`), { timeout: 30_000 });
      const resp = page.waitForResponse((q) => q.request().method() === 'PUT' && q.url().endsWith(`/cortex-api/medications/${DRUG.id}`), { timeout: 30_000 });
      await save.click();
      putReq = await req;
      expect((await resp).status(), 'PUT /medications').toBe(200);
      writeState({ ...readState(), putBody: putReq.postDataJSON() as Record<string, unknown> });
      await page.waitForURL((u) => u.pathname.endsWith('/medication-master'), { timeout: 30_000 });
      await page.waitForTimeout(1_500);
      await snapEvidence(page, 'ขั้น 2 หลังบันทึก');
    });

    // ---------- 3) API ก่อน / หลัง ----------
    let after: MedData = {};
    await soft('ขั้น 3 เทียบหมายเหตุยาก่อน / หลังบันทึก (API)', async () => {
      after = await medData(page, s.auth);
      const sent = (putReq?.postDataJSON() as { medicationData?: MedData } | undefined)?.medicationData;
      note('after', `medicationNote ${short(after.medicationNote)} · requireNEDReason ${after.requireNEDReason}`);
      await showCompareTable(page, `GET /cortex-api/medications/${DRUG.id} (${DRUG.code})`, ['ก่อนบันทึก', 'คำสั่ง PUT ที่หน้าเว็บส่ง', 'หลังบันทึก'], [
        { label: 'medicationNote (หมายเหตุยา)', values: [short(before?.medicationNote), sent ? short(sent.medicationNote) : '-', short(after.medicationNote)], same: after.medicationNote === before?.medicationNote },
        { label: 'requireNEDReason', values: [short(before?.requireNEDReason), sent ? short(sent.requireNEDReason) : '-', short(after.requireNEDReason)], same: after.requireNEDReason === before?.requireNEDReason },
        { label: 'compoundable (ที่แก้จริง)', values: [String(before?.compoundable), sent ? String(sent.compoundable) : '-', String(after.compoundable)], same: after.compoundable === true, result: 'เปลี่ยนตามที่แก้' },
      ], { side: 'bottom' });
      await snapEvidence(page, 'ขั้น 3 เทียบ API');
      expect(after.medicationNote, 'Expected: หมายเหตุยาคงเดิม').toBe(before?.medicationNote);
    });
    await hideCompareTable(page);

    // ---------- 4) กลับไปดูรายการคำสั่งยา ----------
    await startClip(page, '3-after');
    await soft('ขั้น 4 หลังบันทึกทะเบียนยา: หน้า Order (ขยาย) และหน้ารับออเดอร์ห้องยาไม่มีหมายเหตุยาแล้ว', async () => {
      const sw = await openOrderExpanded(page, visit);
      const a = await noteIcons(page).count();
      const nameCell = drugRows(page).first().getByText(DRUG.code, { exact: false }).first();
      await markEvidence(clicked(sw, 'ขยาย'), expected(nameCell, a ? 'ยังมีไอคอนหมายเหตุยา' : 'หมายเหตุยาต้องยังแสดง · จริง: ไม่มีไอคอนหมายเหตุ'));
      await snapEvidence(page, 'ขั้น 4 หน้า Order ไม่มีหมายเหตุยา');
      await openPharmacyOrder(page, visit.hn);
      const b = await noteIcons(page).count();
      const nameCell2 = drugRows(page).first().getByText(DRUG.code, { exact: false }).first();
      await markEvidence(expected(nameCell2, b ? 'ยังมีไอคอนหมายเหตุยา' : 'หมายเหตุยาต้องยังแสดง · จริง: ไม่มีไอคอนหมายเหตุ'));
      await snapEvidence(page, 'ขั้น 4 ห้องยาไม่มีหมายเหตุยา');
      note('icons-after', `หน้า Order ${a} · ห้องยา ${b}`);
      expect(a + b, 'Expected: ยังมีไอคอนหมายเหตุยาทั้ง 2 หน้า').toBe(2);
    });

    // ---------- 5) คืนค่าทะเบียนยาผ่าน API ----------
    await startClip(page, '4-restore');
    await checkRestore(page, s.auth);
    note('restore', 'คืนค่าหมายเหตุยา / requireNEDReason / targetDiagnosisCode / compoundable แล้ว');
    finish();
  });
});

/** PUT เนื้อหาเดิมที่หน้าเว็บส่ง แต่แทนค่าที่หายด้วยค่าก่อนบันทึก แล้วอ่านซ้ำยืนยัน */
async function checkRestore(page: Page, auth: string) {
  const st = readState();
  if (!st.before || !st.putBody) throw new Error('ไม่มีค่าก่อนบันทึก / คำสั่ง PUT ใน state — คืนค่าไม่ได้');
  const body = JSON.parse(JSON.stringify(st.putBody)) as { medicationData?: MedData };
  if (!body.medicationData) throw new Error(`คำสั่ง PUT ไม่มี medicationData: ${Object.keys(body).join(',')}`);
  for (const k of ['medicationNote', 'requireNEDReason', 'targetDiagnosisCode', 'compoundable'] as const) body.medicationData[k] = st.before[k] as never;
  const res = await page.evaluate(async ([u, a, b]) => {
    const r = await fetch(u, { method: 'PUT', headers: { authorization: a, 'content-type': 'application/json' }, body: b });
    return { status: r.status, text: (await r.text()).slice(0, 300) };
  }, [`/cortex-api/medications/${DRUG.id}`, auth, JSON.stringify(body)] as const);
  if (res.status !== 200) throw new Error(`คืนค่าไม่สำเร็จ ${res.status}: ${res.text}`);
  const now = await medData(page, auth);
  await showCompareTable(page, `คืนค่า ${DRUG.code} ผ่าน API (นอกขั้นทำซ้ำ)`, ['ก่อนบันทึก', 'หลังคืนค่า'], [
    { label: 'medicationNote', values: [short(st.before.medicationNote), short(now.medicationNote)], same: now.medicationNote === st.before.medicationNote },
    { label: 'compoundable', values: [String(st.before.compoundable), String(now.compoundable)], same: now.compoundable === st.before.compoundable },
  ], { side: 'bottom' });
  await snapEvidence(page, 'คืนค่าแล้ว');
  const diff = Object.keys({ ...st.before, ...now }).filter((k) => JSON.stringify(st.before?.[k]) !== JSON.stringify(now[k]));
  fs.writeFileSync('.cache/5048/restore-diff.txt', diff.map((k) => `${k}: ${JSON.stringify(st.before?.[k])?.slice(0, 160)} → ${JSON.stringify(now[k])?.slice(0, 160)}`).join('\n'));
  console.log(`    restore-diff: ${diff.join(', ') || '-'}`);
  expect(now.medicationNote, 'คืนค่าหมายเหตุยา').toBe(st.before.medicationNote);
}
