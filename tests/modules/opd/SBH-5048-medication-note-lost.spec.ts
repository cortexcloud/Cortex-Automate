import fs from 'node:fs';
import type { Locator, Page, Request } from '@playwright/test';
import { clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { addNormal, openOrder, preparePatient, sendOrders, type Visit } from '../../../helpers/functions/compound-order';
import { gotoPharmacy } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-5048 [Pharmacy][ทะเบียนยา] กดบันทึกจากหน้าแก้ไขทะเบียนยา หมายเหตุยาเดิมถูกลบ (Sub-Issue ของ SBH-2246)
// Retest บน SBH Dev หลัง dev แก้ (cortex-api v2.10.0-202612230103) — ผู้ใช้สั่ง "ทดสอบการ์ด SBH-5048 … Comment Result" 23 ธ.ค. 2026
// (เวอร์ชันทำซ้ำบั๊ก 16 ธ.ค. อยู่ใน git history)
// หมายเหตุยา (medicationData.medicationNote) ไม่มีช่องในหน้าแก้ไขทะเบียนยา — แสดงเป็นไอคอน + tooltip ในรายการคำสั่งยา OPD
// ยา: MED0000760 HYDROCORTISONE SUCCINATE 100 MG (id 46665 · หมายเหตุ 524 ตัวอักษร · ก่อนเทส compoundable=false)
//   (ยาเดิมที่ทำซ้ำ MED0000756 / 762 ไม่มีหมายเหตุแล้ว)
// เปิดสวิตช์ยาผสม → บันทึก → ตรวจ → ปิดสวิตช์คืน → บันทึก → ตรวจ · หมายเหตุหาย = คืนค่าผ่าน API ท้ายเทส
// env: SBH5048_HN / SBH5048_VN / SBH5048_EN = ใช้ Visit เดิม (ไม่สร้างผู้ป่วยใหม่) · state .cache/5048/retest.json (ค่าก่อนบันทึกไว้คืน)

const DRUG = { code: 'MED0000760', id: 46665, name: 'HYDROCORTISONE SUCCINATE 100 MG' };
const STATE = '.cache/5048/retest.json';
const MED_LIST = '/cortex/setting/pharmacy/medication-master';
const API = `/cortex-api/medications/${DRUG.id}`;
type Rec = Record<string, unknown>;
type MedData = Rec & { medicationNote?: string | null; compoundable?: boolean; requireNEDReason?: boolean | null; targetDiagnosisCode?: unknown; synonyms?: unknown };
type Med = Rec & { medicationData: MedData };
type State = { visit?: Visit; before?: Med; putBody?: Rec };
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
async function medRecord(page: Page, auth: string): Promise<Med> {
  const j = await page.evaluate(async ([u, a]) => (await fetch(u, { headers: { authorization: a } })).json(), [API, auth] as const);
  const data = (j as { data?: Med }).data;
  if (!data?.medicationData) throw new Error(`GET ${API} ไม่มี medicationData`);
  return data;
}
const short = (v: unknown) => (v === undefined ? 'ไม่ได้ส่ง' : v === null ? 'ว่าง (null)' : typeof v === 'string' ? `ข้อความ ${v.length} ตัวอักษร` : JSON.stringify(v));
const stable = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.map(stable).join(',')}]`
    : v && typeof v === 'object'
      ? `{${Object.keys(v as Rec).sort().map((k) => `${k}:${stable((v as Rec)[k])}`).join(',')}}`
      : JSON.stringify(v ?? null);
/** ช่องที่ต่างกันทั้ง record (ไม่นับ updatedAt / updatedBy) */
function diffKeys(a: Med, b: Med): string[] {
  const out: string[] = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (['updatedAt', 'updatedBy', 'medicationData'].includes(k)) continue;
    if (stable(a[k]) !== stable(b[k])) out.push(k);
  }
  for (const k of new Set([...Object.keys(a.medicationData), ...Object.keys(b.medicationData)])) {
    if (stable(a.medicationData[k]) !== stable(b.medicationData[k])) out.push(`medicationData.${k}`);
  }
  return out;
}

/** ไอคอนหมายเหตุยา — แสดง 2 จุด: หน้า Order รูปแบบเดิม + สวิตช์ "ขยาย" · ห้องยา › หน้ารับออเดอร์ (อ่านอย่างเดียว) */
const noteIcons = (page: Page) => page.locator('[class*="medication-note-icon"]');
const drugRows = (page: Page) => page.getByRole('main').getByRole('row').filter({ hasText: DRUG.code });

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
  const tip = page.locator('.ant-tooltip:not(.ant-tooltip-hidden)').filter({ hasText: note.trim().slice(0, 12) }).last();
  await tip.waitFor({ timeout: 10_000 });
  await page.waitForTimeout(500);
  return tip;
}

/** เช็คว่าทั้ง 2 หน้ายังมีไอคอน + ข้อความหมายเหตุยาเดิม (ถ่ายภาพทั้ง 2 หน้า) */
async function expectNoteOnBothPages(page: Page, visit: Visit, note: string, shot: string) {
  const sw = await openOrderExpanded(page, visit);
  const icon = noteIcons(page).first();
  if (!(await icon.waitFor({ timeout: 20_000 }).then(() => true, () => false))) {
    await markEvidence(clicked(sw, 'ขยาย'), expected(drugRows(page).first(), 'ต้องมีหมายเหตุยา · จริง: ไม่มีไอคอน'));
    await snapEvidence(page, `${shot} หน้า Order`);
    throw new Error('หน้า Order ไม่มีไอคอนหมายเหตุยา');
  }
  const tip = await showTooltip(page, icon, note);
  await expect(tip).toContainText(note.trim().slice(-20));
  await markEvidence(clicked(sw, 'ขยาย'), icon, expected(tip, 'หมายเหตุยาจากทะเบียนยา (ชี้ไอคอน ⓘ)'));
  await snapEvidence(page, `${shot} หน้า Order`);
  await page.mouse.move(900, 900);
  await openPharmacyOrder(page, visit.hn);
  const icon2 = noteIcons(page).first();
  await expect(icon2, 'หน้ารับออเดอร์ห้องยาต้องมีไอคอนหมายเหตุยา').toBeVisible({ timeout: 30_000 });
  const tip2 = await showTooltip(page, icon2, note);
  await expect(tip2).toContainText(note.trim().slice(-20));
  await markEvidence(icon2, expected(tip2, 'หมายเหตุยา (ห้องยา · ชี้ไอคอน ⓘ)'));
  await snapEvidence(page, `${shot} ห้องยา`);
  await page.mouse.move(900, 900);
}

/** หน้าแก้ไขทะเบียนยา: สลับสวิตช์ยาผสมอย่างเดียว → บันทึก · คืน request PUT ที่หน้าเว็บส่ง */
async function toggleCompoundAndSave(page: Page, turnOn: boolean, shot: string): Promise<Request> {
  await page.mouse.move(10, 600);
  await page.goto(MED_LIST);
  const box = page.getByPlaceholder('Code, name, generic, TMT');
  await box.waitFor({ timeout: 60_000 });
  await box.fill(DRUG.code);
  const r = page.locator('tr.ant-table-row').filter({ hasText: DRUG.code }).first();
  await r.waitFor({ timeout: 30_000 });
  const edit = r.getByRole('button', { name: 'แก้ไข' });
  await markEvidence(filled(box, `ค้น ${DRUG.code}`), clicked(edit));
  await snapEvidence(page, `${shot} ค้นยา`);
  await edit.click();
  const save = page.getByRole('button', { name: 'บันทึก', exact: true });
  await save.waitFor({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  await page.getByRole('tab', { name: 'การใช้ยา' }).first().click();
  const sw = page.locator('#compoundable');
  await sw.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1_000);
  await expect(sw, 'สถานะสวิตช์ยาผสมก่อนแก้').toHaveAttribute('aria-checked', String(!turnOn));
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', String(turnOn));
  await markEvidence(filled(sw, `${turnOn ? 'เปิด' : 'ปิด'}สวิตช์ยาผสมอย่างเดียว`), clicked(save));
  await snapEvidence(page, `${shot} ก่อนกด บันทึก`);
  const isPut = (u: string, m: string) => m === 'PUT' && u.endsWith(API);
  const req = page.waitForRequest((q) => isPut(q.url(), q.method()), { timeout: 30_000 });
  const resp = page.waitForResponse((q) => isPut(q.url(), q.request().method()), { timeout: 30_000 });
  await save.click();
  const put = await req;
  writeState({ ...readState(), putBody: put.postDataJSON() as Rec });
  expect((await resp).status(), 'PUT /medications').toBe(200);
  await page.waitForURL((u) => u.pathname.endsWith('/medication-master'), { timeout: 30_000 });
  await page.waitForTimeout(1_500);
  await snapEvidence(page, `${shot} หลังบันทึก`);
  return put;
}

/** ตารางเทียบ API ก่อน / คำสั่งที่ส่ง / หลังบันทึก — คืน record หลังบันทึก + ช่องที่ต่างจากค่าตั้งต้น */
async function compareApi(page: Page, auth: string, before: Med, put: Request, compoundWant: boolean, shot: string) {
  const after = await medRecord(page, auth);
  const sent = (put.postDataJSON() as { medicationData?: MedData }).medicationData ?? {};
  const changed = diffKeys(before, after);
  const others = changed.filter((k) => k !== 'medicationData.compoundable');
  const b = before.medicationData;
  const a = after.medicationData;
  const row = (label: string, key: keyof MedData) => ({
    label,
    values: [short(b[key]), short(sent[key]), short(a[key])],
    same: stable(a[key]) === stable(b[key]),
  });
  await showCompareTable(
    page,
    `GET ${API} (${DRUG.code})`,
    ['ค่าตั้งต้น', 'คำสั่ง PUT ที่หน้าเว็บส่ง', 'หลังบันทึก'],
    [
      row('medicationNote (หมายเหตุยา)', 'medicationNote'),
      row('requireNEDReason', 'requireNEDReason'),
      row('targetDiagnosisCode', 'targetDiagnosisCode'),
      row('synonyms', 'synonyms'),
      {
        label: 'compoundable (สวิตช์ที่กด)',
        values: [String(b.compoundable), String(sent.compoundable), String(a.compoundable)],
        same: a.compoundable === compoundWant,
        result: 'ตรงกับที่กด',
      },
      { label: 'ช่องอื่นที่ค่าเปลี่ยน', values: ['-', '-', others.join(', ').replaceAll('medicationData.', '') || 'ไม่มี'], same: others.length === 0 },
    ],
    { side: 'bottom' },
  );
  await snapEvidence(page, `${shot} เทียบ API`);
  fs.writeFileSync(
    `.cache/5048/${compoundWant ? 'on' : 'off'}.json`,
    JSON.stringify({ changed, sentHasNoteKey: 'medicationNote' in sent, sent, detail: changed.map((k) => ({ k, before: k.startsWith('medicationData.') ? b[k.slice(15)] : before[k], after: k.startsWith('medicationData.') ? a[k.slice(15)] : after[k] })) }, null, 2),
  );
  return { after, changed, sentHasNoteKey: 'medicationNote' in sent };
}

test.describe('SBH-5048 Retest บันทึกทะเบียนยาแล้วหมายเหตุยาต้องคงเดิม (SBH Dev)', () => {
  test.beforeEach(() => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งทดสอบการ์ดบน SBH Dev');
    test.setTimeout(30 * 60_000);
  });

  test('สั่งยาเห็นหมายเหตุ → บันทึกทะเบียนยา → หมายเหตุยังอยู่ → ปิดสวิตช์คืน', { tag: ['@SBH-5048'] }, async ({ page }) => {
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

    // ---------- 1) สั่งยา → เห็นหมายเหตุยา (ก่อนบันทึก) ----------
    await page.goto(MED_LIST);
    await page.getByPlaceholder('Code, name, generic, TMT').waitFor({ timeout: 60_000 });
    await startClip(page, '1-before');
    let before = st.before as Med;
    const ok1 = await soft('ขั้น 1 ก่อนบันทึก: หน้า Order และห้องยาแสดงหมายเหตุยา', async () => {
      await openOrder(page, visit, true);
      expect(s.auth, 'ต้องจับ authorization ของหน้าเว็บได้').not.toBe('');
      if (!before) {
        before = await medRecord(page, s.auth);
        writeState({ ...readState(), before });
      }
      expect(before.medicationData.medicationNote, 'ยาทดสอบต้องมีหมายเหตุยาก่อนเริ่ม').toBeTruthy();
      expect(before.medicationData.compoundable, 'ก่อนเริ่ม ยาต้องยังไม่เป็นยาผสม').toBe(false);
      if (!(await drugRows(page).count())) {
        await addNormal(page, DRUG.code, DRUG.name, '1');
        await sendOrders(page);
      }
      await expectNoteOnBothPages(page, visit, String(before.medicationData.medicationNote), 'ขั้น 1');
    });
    if (!ok1) throw new Error('ขั้น 1 ไม่ผ่าน — หยุดก่อนแก้ทะเบียนยา');
    const noteText = String(before.medicationData.medicationNote);

    try {
      // ---------- 2) เปิดสวิตช์ยาผสมอย่างเดียว → บันทึก → หมายเหตุต้องคงเดิม ----------
      await startClip(page, '2-save-on');
      await soft('ขั้น 2 เปิดสวิตช์ยาผสม → บันทึก: หมายเหตุยาและค่าที่ไม่ได้แก้ต้องคงเดิม', async () => {
        const put = await toggleCompoundAndSave(page, true, 'ขั้น 2');
        const r = await compareApi(page, s.auth, before, put, true, 'ขั้น 2');
        note('on', `หมายเหตุ ${short(r.after.medicationData.medicationNote)} · ส่ง medicationNote ${r.sentHasNoteKey ? 'มี key' : 'ไม่มี key'} · ช่องที่เปลี่ยน: ${r.changed.join(', ')}`);
        expect(r.after.medicationData.medicationNote, 'Expected: หมายเหตุยาคงเดิม').toBe(noteText);
      });
      await hideCompareTable(page);

      // ---------- 3) หลังบันทึก: 2 หน้ายังแสดงหมายเหตุ ----------
      await startClip(page, '3-after');
      await soft('ขั้น 3 หลังบันทึก: หน้า Order และห้องยายังแสดงหมายเหตุยาเดิม', async () => {
        await expectNoteOnBothPages(page, visit, noteText, 'ขั้น 3');
      });

      // ---------- 4) ปิดสวิตช์คืน → บันทึกรอบที่ 2 ----------
      await startClip(page, '4-save-off');
      await soft('ขั้น 4 ปิดสวิตช์คืน → บันทึกรอบที่ 2: หมายเหตุยายังคงเดิม', async () => {
        const put = await toggleCompoundAndSave(page, false, 'ขั้น 4');
        const r = await compareApi(page, s.auth, before, put, false, 'ขั้น 4');
        note('off', `หมายเหตุ ${short(r.after.medicationData.medicationNote)} · ช่องที่เปลี่ยนจากค่าตั้งต้น: ${r.changed.join(', ') || '-'}`);
        expect(r.after.medicationData.medicationNote, 'Expected: หมายเหตุยาคงเดิม').toBe(noteText);
      });
      await hideCompareTable(page);
    } finally {
      // ---------- คืนค่า (เฉพาะกรณีหมายเหตุหาย / สวิตช์ค้าง) ----------
      await startClip(page, 'end');
      const now = await medRecord(page, s.auth);
      if (now.medicationData.medicationNote !== noteText || now.medicationData.compoundable !== before.medicationData.compoundable) {
        const body = JSON.parse(JSON.stringify(readState().putBody ?? {})) as { medicationData?: MedData };
        if (!body.medicationData) throw new Error('ไม่มีคำสั่ง PUT ใน state — คืนค่าทะเบียนยาเองจาก .cache/5048/retest.json');
        for (const k of ['medicationNote', 'requireNEDReason', 'targetDiagnosisCode', 'compoundable'] as const) body.medicationData[k] = before.medicationData[k] as never;
        const status = await page.evaluate(async ([u, a, b]) => (await fetch(u, { method: 'PUT', headers: { authorization: a, 'content-type': 'application/json' }, body: b })).status, [API, s.auth, JSON.stringify(body)] as const);
        note('restore', `คืนค่าผ่าน API: ${status}`);
      }
    }
    finish();
  });
});
