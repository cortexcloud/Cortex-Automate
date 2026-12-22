import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { alerted, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { gotoPharmacy } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-2246 [Pharmacy] Compound medicine Improvement: Compound set up (สูตรยาผสม)
// EXE SBH-4973 · HPY SBH-4974 (TC-001–018 = SBH-4976–4993) · UHP SBH-4975 (TC-019–028 = SBH-4994–5003)
// รันบน SBH Dev (ผู้ใช้สั่ง "ทดสอบการ์ด SBH-2246 บน SBH Dev" 15 ธ.ค. 2026) · บัญชี Super_User · คลิปแยกต่อ TC (R61)
// ผู้ใช้ตอบ 15 ธ.ค. (decisions R293 / R293-2): ยาทดสอบ ก = MED0000316 · ก2 = 1031095 · ข = MED0002333 (Vehicle อยู่แล้ว) ·
//   ข2 = MED0001198 NSS 0.9% 500 ML ขวดใส (Compound เปิดในขั้นเตรียม · TC-003 ติ๊ก Vehicle · ก่อน TC-003 ใช้เป็นสารน้ำ จ. ของ TC-023) ·
//   ค = medtest0000001 "ยาทดสอบ" (ชื่อสามัญ MEDTEST / ยาจำลองการใช้งานระบบ — ใช้ใน TC-016 / 017 แทนยา ก. ที่ชื่อสามัญ = ชื่อยา) ·
//   ค2 = MED0000756 DEXAMETHASONE 5 MG/ML · ฉ = MED0000745 INSULIN ASPART 30/70 (TC-001 เปิด / 002 ปิด · R293-3: ยาไม่มีหมายเหตุ —
//   บันทึกหน้าทะเบียนยาลบ medicationNote) · ง = PARACETAMOL (Compound = No) ·
//   ท้ายงาน "ทิ้งไว้ให้ SBH-2245 / 2247 ใช้ต่อ" (ไม่คืนค่ายา · สูตร QA-2246-* คงไว้ — ลบสูตรไม่ได้)
// หน้าจอ (สำรวจ 15 ธ.ค. · index-Dr6VfabC.js): ทะเบียนยา /cortex/setting/pharmacy/medication-master/<id>/edit — สวิตช์ Compound = #compoundable
//   (ส่วน "การใช้ยา › การตั้งค่ายาผสม") · Checkbox Vehicle = #vehicle (ส่วน Drug) · บันทึก = PUT /cortex-api/medications/<id> แล้วกลับหน้ารายการ
//   สูตรยาผสม: เลือกห้องยา (gotoPharmacy) → /cortex/pharmacy/medication-master/compound-iv-recipes · ช่องเพิ่มยา 3 ส่วนค้นด้วย graphql SearchOrderItems
//   (ยาหลัก / ยารอง: medicationCompoundable true + medicationVehicle false · สารน้ำ: medicationVehicle true)
// env: SBH2246_ONLY=TC-004,TC-013 เล่นเฉพาะ TC · SBH2246_RUN=<ชื่อรอบ> ใช้สูตรของรอบเดิมจาก .cache/2246/state.json

const LIST = '/cortex/pharmacy/medication-master/compound-iv-recipes';
const MED_LIST = '/cortex/setting/pharmacy/medication-master';
const STATE = '.cache/2246/state.json';
const D = {
  A: 'MED0000316', A2: '1031095', B: 'MED0002333', B2: 'MED0001198', C: 'medtest0000001', C2: 'MED0000756',
  F: { code: 'MED0000745', id: 46650 }, B2ID: 47103, Dn: 'PARACETAMOL',
};
const ISSUE: Record<string, string> = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [`TC-${String(i + 1).padStart(3, '0')}`, `SBH-${4976 + i}`]));
const ONLY = (process.env.SBH2246_ONLY ?? '').split(',').filter(Boolean);
const want = (tc: string) => !ONLY.length || ONLY.includes(tc);
const now = new Date();
const RUN = process.env.SBH2246_RUN ?? `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
const fname = (k: string) => `QA-2246-${RUN}-${k}`;
type State = Record<string, { code: string; name: string; label?: string }>;
const readState = (): State => (fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as Record<string, State>)[RUN] ?? {} : {});
const saveState = (s: State) => {
  const all = fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as Record<string, State>) : {};
  all[RUN] = s;
  fs.mkdirSync('.cache/2246', { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(all, null, 2));
};

const opts = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const toast = (page: Page) => page.locator('.ant-message-notice, .ant-notification-notice');
const LABELS = ['เพิ่มยาหลัก:', 'เพิ่มยารอง:', 'เพิ่มสารน้ำสำหรับผสมยา:'];
const addBox = (page: Page, i: number) => page.locator('div[class*="_addControl"]').filter({ hasText: LABELS[i] });
const adder = (page: Page, i: number) => addBox(page, i).locator('.ant-select').first();
const section = (page: Page, i: number) => page.locator('div[class*="_sectionBody"]').filter({ has: addBox(page, i) });
const rows = (page: Page, i: number) => section(page, i).locator('tr.ant-table-row');
const row = (page: Page, i: number, code: string) => rows(page, i).filter({ hasText: code }).first();
const cell = (r: Locator, n: number) => r.locator('td').nth(n);
const saveBtn = (page: Page) => page.getByRole('button', { name: 'บันทึก', exact: true });

/** auth ของหน้าเว็บ (จับจาก request) ไว้อ่าน API แบบ GET */
function trackAuth(page: Page) {
  const s = { auth: '', writes: [] as string[] };
  page.on('request', (r) => {
    const a = r.headers()['authorization'];
    if (a) s.auth = a;
    const body = r.postData() ?? '';
    if (r.method() !== 'GET' && /cortex-api/.test(r.url()) && (!/graphql/.test(r.url()) || /"query"\s*:\s*"\s*mutation/.test(body))) s.writes.push(`${r.method()} ${r.url()}`);
  });
  return s;
}
async function apiGet<T = unknown>(page: Page, auth: string, url: string): Promise<T> {
  return page.evaluate(async ([u, a]) => { const x = await fetch(u, { headers: { authorization: a } }); return x.json(); }, [url, auth] as const) as Promise<T>;
}
type Med = { compoundable?: boolean; vehicle?: boolean };
const medOf = async (page: Page, auth: string, id: number) => ((await apiGet<{ data: { medicationData: Med } }>(page, auth, `/cortex-api/medications/${id}`)).data.medicationData ?? {});

type Allowed = { productCode: string | null; productId?: number; isDefault: boolean; volumeMl: number | null; isUpTo: boolean };
type Recipe = { id: number; code: string; active: boolean; info: { th?: { name?: string; labelName?: string } }; versions: { versionNo: number; status: string; components: { componentRole: string; productCode?: string | null; allowedProducts: Allowed[] }[] }[] };
async function recipeByCode(page: Page, auth: string, code: string): Promise<Recipe | undefined> {
  for (const q of ['?perPage=500', '?page=1&perPage=500', '']) {
    const j = await apiGet<{ data?: Recipe[] } | Recipe[]>(page, auth, `/cortex-api/compound-recipe-templates${q}`).catch(() => undefined);
    const list = Array.isArray(j) ? j : j?.data ?? [];
    const hit = list.find((r) => r.code === code);
    if (hit) return hit;
  }
  return undefined;
}
const comps = (r: Recipe | undefined, role: string) => {
  const v = [...(r?.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo)[0];
  // สารน้ำ: API เก็บรหัสไว้ที่ component — allowedProducts.productCode เป็น null (15 ธ.ค. ตารางเทียบ TC-004 ขึ้น undefined)
  return (v?.components ?? []).filter((c) => c.componentRole === role).flatMap((c) => c.allowedProducts.map((p) => ({ ...p, productCode: p.productCode ?? ((c.allowedProducts.length === 1 && c.productCode) || `productId ${p.productId}`) })));
};
const desc = (a: Allowed[]) => a.map((p) => `${p.productCode}${p.isDefault ? ' (ค่าตั้งต้น)' : ''}${p.volumeMl != null ? ` ${p.volumeMl} mL` : ''}`).join(' · ') || '-';

// ---------- ทะเบียนยา ----------
async function openMedFromList(page: Page, code: string) {
  await page.goto(MED_LIST);
  const box = page.getByPlaceholder('Code, name, generic, TMT');
  await box.waitFor({ timeout: 60_000 });
  await box.fill(code);
  const r = page.locator('tr.ant-table-row').filter({ hasText: code }).first();
  await r.waitFor({ timeout: 30_000 });
  await markEvidence(filled(box, `ค้น ${code}`), clicked(r.getByRole('button', { name: 'แก้ไข' })));
  await snapEvidence(page, `ค้นยา ${code}`);
  await r.getByRole('button', { name: 'แก้ไข' }).click();
  await saveBtn(page).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
}
const medTab = (page: Page, name: string) => page.getByRole('tab', { name }).first();
async function saveMed(page: Page, id: number) {
  const resp = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().endsWith(`/cortex-api/medications/${id}`), { timeout: 30_000 });
  await markEvidence(clicked(saveBtn(page)));
  await snapEvidence(page, 'ก่อนกด บันทึก');
  await saveBtn(page).click();
  const r = await resp;
  await page.waitForTimeout(1_000);
  return r.status();
}

// ---------- สูตรยาผสม ----------
async function gotoList(page: Page) {
  await page.goto(LIST);
  await page.getByRole('button', { name: /สร้างสูตรยา/ }).waitFor({ timeout: 60_000 });
  await page.locator('tr.ant-table-row').first().waitFor({ timeout: 60_000 });
}
async function newForm(page: Page) {
  await gotoList(page);
  await page.getByRole('button', { name: /สร้างสูตรยา/ }).click();
  await adder(page, 2).waitFor({ timeout: 30_000 });
  await page.waitForTimeout(1_000);
}
async function fillHeader(page: Page, name: string, label: string) {
  if (name) await page.getByPlaceholder('ระบุชื่อสูตรยา').fill(name);
  if (label) await page.getByPlaceholder('ระบุชื่อที่แสดงบนฉลาก').fill(label);
  const unit = page.locator('.ant-select').filter({ hasText: 'เลือกหน่วยจ่าย' }).first();
  await unit.click();
  await page.keyboard.type('bag', { delay: 40 });
  await page.waitForTimeout(800);
  const bag = opts(page).filter({ hasText: /^bag$/ });
  if (await bag.count()) await bag.first().click();
  else { await page.keyboard.press('Escape'); await unit.click(); await opts(page).first().click(); }
  await page.waitForTimeout(400);
}
const unitBox = (page: Page) => page.locator('.ant-form-item').filter({ hasText: 'หน่วยจ่าย' }).locator('.ant-select').first();
async function search(page: Page, i: number, word: string) {
  await page.keyboard.press('Escape');
  await adder(page, i).click();
  // รอผลค้นของคำเต็ม (ไม่ใช่ตอนเปิด dropdown / คำที่ยังพิมพ์ไม่ครบ)
  const resp = page.waitForResponse((r) => /graphql/.test(r.url()) && /SearchOrderItems/.test(r.request().postData() ?? '') && (r.request().postData() ?? '').includes(`"keyword":${JSON.stringify(word)}`), { timeout: 30_000 }).catch(() => null);
  await page.keyboard.type(word, { delay: 40 });
  await resp;
  await page.waitForTimeout(1_500);
}
async function addProduct(page: Page, i: number, word: string, code: string) {
  await search(page, i, word);
  const o = opts(page).filter({ hasText: `[${code}]` }).first();
  await o.waitFor({ timeout: 20_000 });
  await o.click();
  await row(page, i, code).waitFor({ timeout: 15_000 });
  await page.waitForTimeout(500);
}
const qty = (page: Page, code: string) => row(page, 2, code).locator('input[role="spinbutton"]');
/** กด บันทึก แล้วรอคำสั่งเขียนข้อมูล (ไม่มีภายใน 8 วิ = ระบบไม่ส่งบันทึก) */
const errorTexts = (page: Page) => page.locator('.ant-form-item-explain-error, .ant-message-notice, .ant-notification-notice, .ant-alert-error').allInnerTexts();
async function saveRecipe(page: Page, writes: string[], tag?: string) {
  const n = writes.length;
  const resp = page.waitForResponse((r) => r.request().method() !== 'GET' && /cortex-api/.test(r.url()) && /compound|recipe/i.test(r.url()), { timeout: 10_000 }).catch(() => null);
  await saveBtn(page).click();
  // แจ้งเตือน / ข้อความแดงหลังกด — อ่าน + ถ่ายทันทีก่อนหาย (toast อยู่ ~3 วิ)
  const notice = page.locator('.ant-message-notice, .ant-notification-notice, .ant-form-item-explain-error').first();
  const seen = await notice.waitFor({ timeout: 5_000 }).then(() => true, () => false);
  const errs = seen ? await errorTexts(page) : [];
  if (seen && tag) {
    await notice.hover().catch(() => undefined);
    await markEvidence(alerted(notice)).catch(() => undefined);
    await snapEvidence(page, `${tag} หลังกด บันทึก`);
  }
  const r = await resp;
  await page.waitForTimeout(1_500);
  return { status: r?.status() ?? 0, body: r ? await r.text().catch(() => '') : '', newWrites: writes.slice(n), errs };
}
async function findInList(page: Page, word: string) {
  await gotoList(page);
  const box = page.getByPlaceholder('ค้นหา รหัส, ชื่อสูตร, ชื่อที่แสดงบนฉลาก');
  await box.fill(word);
  const r = page.locator('tr.ant-table-row').filter({ hasText: word }).first();
  await r.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(800);
  return { box, row: r };
}
/** เปิดหน้าแก้ไข แล้วรอจนฟอร์มเติมข้อมูลสูตร (ชื่อสูตรไม่ว่าง) — 15 ธ.ค. รอบ A1 TC-018 หน้าแก้ไขขึ้นว่างทั้งหน้า
 *  ถ้าว่างเกิน 30 วิ: ถ่ายภาพไว้เป็นข้อสังเกต แล้วโหลดหน้าใหม่ 1 ครั้ง (คืน emptyFirst ให้ผู้เรียกจดในผล) */
async function openEdit(page: Page, code: string) {
  const { row: r } = await findInList(page, code);
  await r.getByRole('button', { name: 'แก้ไข' }).click();
  await adder(page, 2).waitFor({ timeout: 30_000 });
  const name = page.getByPlaceholder('ระบุชื่อสูตรยา');
  const filledIn = (ms: number) => expect.poll(() => name.inputValue(), { timeout: ms }).not.toBe('').then(() => true, () => false);
  let emptyFirst = false;
  if (!(await filledIn(30_000))) {
    emptyFirst = true;
    await snapEvidence(page, `${code} หน้าแก้ไขโหลดว่าง`);
    await page.reload();
    await adder(page, 2).waitFor({ timeout: 30_000 });
    expect(await filledIn(30_000), `หน้าแก้ไข ${code} ยังว่างหลังโหลดใหม่`).toBe(true);
  }
  await page.waitForTimeout(1_000);
  return { emptyFirst };
}

test.describe('SBH-2246 ตั้งสูตรยาผสม (SBH Dev)', () => {
  test.beforeEach(() => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(40 * 60_000);
  });

  test('ทะเบียนยา: สารน้ำที่ไม่ใช่ Vehicle · Compound เปิด / ปิด · Vehicle', { tag: ['@SBH-2246', '@SBH-2246-MED', '@SBH-4998', '@SBH-4976', '@SBH-4977', '@SBH-4978'] }, async ({ page }) => {
    const s = trackAuth(page);
    const { soft, note, finish } = makeRunner(page);
    await gotoPharmacy(page);
    await newForm(page);
    note('run', `รอบ ${RUN}`);

    if (want('TC-023')) {
      const b2 = await medOf(page, s.auth, D.B2ID);
      if (b2.vehicle) note('TC-023', `ข้าม: ${D.B2} ติ๊ก Vehicle แล้ว (รันหลัง TC-003) — ใช้เป็นสารน้ำ จ. ไม่ได้`);
      else {
        await startClip(page, 'TC-023');
        await soft(`TC-023 (${ISSUE['TC-023']}) สารน้ำไม่ใช่ Vehicle ไม่แสดงในช่องสารน้ำ`, async () => {
          await search(page, 2, D.B2);
          const hit = await opts(page).filter({ hasText: D.B2 }).count();
          await showCompareTable(page, 'TC-023 ค้นในช่อง เพิ่มสารน้ำสำหรับผสมยา', ['ค่า'], [
            { label: `สารน้ำ จ. ${D.B2} (API)`, values: [`Compound = ${b2.compoundable ? 'Yes' : 'No'} · Vehicle = ${b2.vehicle ? 'Yes' : 'No'}`], same: !!b2.compoundable && !b2.vehicle, result: 'ตรง Pre-condition' },
            { label: `ผลค้น "${D.B2}"`, values: [`${hit} รายการ`], same: hit === 0 },
          ], { side: 'bottom' });
          await markEvidence(expected(adder(page, 2), `ค้น ${D.B2} ไม่พบ`));
          expect(hit, `สารน้ำ ${D.B2} (Compound แต่ไม่ใช่ Vehicle) ต้องไม่แสดง`).toBe(0);
          await hideCompareTable(page);
          // ตัวเทียบ: สารน้ำที่เป็น Vehicle ค้นเจอ
          await search(page, 2, D.B);
          await expect(opts(page).filter({ hasText: D.B }).first()).toBeVisible();
          await markEvidence(expected(opts(page).filter({ hasText: D.B }).first(), `ตัวเทียบ: ${D.B} (Vehicle) ค้นเจอ`));
        });
        await page.keyboard.press('Escape');
      }
    }

    if (want('TC-001')) {
      await startClip(page, 'TC-001');
      await soft(`TC-001 (${ISSUE['TC-001']}) ตั้งยา ฉ. เป็นยาผสมได้`, async () => {
        await openMedFromList(page, D.F.code);
        await medTab(page, 'การใช้ยา').click();
        const sw = page.locator('#compoundable');
        await sw.scrollIntoViewIfNeeded();
        expect(await sw.getAttribute('aria-checked'), 'ก่อนเริ่ม ยา ฉ. ต้องยังไม่เป็นยาผสม').toBe('false');
        await sw.click();
        await expect(sw).toHaveAttribute('aria-checked', 'true');
        await markEvidence(filled(sw, 'เปิด Compound'));
        await snapEvidence(page, 'TC-001 เปิดสวิตช์');
        const st = await saveMed(page, D.F.id);
        expect(st, 'บันทึกทะเบียนยา').toBe(200);
        await page.waitForURL((u) => u.pathname.endsWith('/medication-master'), { timeout: 30_000 });
        await snapEvidence(page, 'TC-001 หลังบันทึก');
        await openMedFromList(page, D.F.code);
        await medTab(page, 'การใช้ยา').click();
        await sw.scrollIntoViewIfNeeded();
        const api = await medOf(page, s.auth, D.F.id);
        await showCompareTable(page, 'TC-001 เปิดยา ฉ. อีกครั้ง', ['ค่า'], [
          { label: 'PUT /medications', values: [String(st)], same: st === 200 },
          { label: 'สวิตช์บนจอ', values: [String(await sw.getAttribute('aria-checked'))], same: (await sw.getAttribute('aria-checked')) === 'true' },
          { label: 'API compoundable', values: [String(api.compoundable)], same: api.compoundable === true },
        ], { side: 'bottom' });
        await markEvidence(expected(sw, 'Compound ยังเปิดอยู่'));
        await expect(sw).toHaveAttribute('aria-checked', 'true');
        expect(api.compoundable).toBe(true);
      });
      await hideCompareTable(page);
    }

    if (want('TC-002')) {
      await startClip(page, 'TC-002');
      await soft(`TC-002 (${ISSUE['TC-002']}) ตั้งยา ฉ. เป็นยาผสมไม่ได้`, async () => {
        await openMedFromList(page, D.F.code);
        await medTab(page, 'การใช้ยา').click();
        const sw = page.locator('#compoundable');
        await sw.scrollIntoViewIfNeeded();
        expect(await sw.getAttribute('aria-checked'), 'ยา ฉ. ต้องเป็นยาผสมจาก TC-001').toBe('true');
        await sw.click();
        await expect(sw).toHaveAttribute('aria-checked', 'false');
        await markEvidence(filled(sw, 'ปิด Compound'));
        await snapEvidence(page, 'TC-002 ปิดสวิตช์');
        const st = await saveMed(page, D.F.id);
        expect(st, 'บันทึกทะเบียนยา').toBe(200);
        await page.waitForURL((u) => u.pathname.endsWith('/medication-master'), { timeout: 30_000 });
        await snapEvidence(page, 'TC-002 หลังบันทึก');
        await openMedFromList(page, D.F.code);
        await medTab(page, 'การใช้ยา').click();
        await sw.scrollIntoViewIfNeeded();
        const api = await medOf(page, s.auth, D.F.id);
        await showCompareTable(page, 'TC-002 เปิดยา ฉ. อีกครั้ง', ['ค่า'], [
          { label: 'PUT /medications', values: [String(st)], same: st === 200 },
          { label: 'สวิตช์บนจอ', values: [String(await sw.getAttribute('aria-checked'))], same: (await sw.getAttribute('aria-checked')) === 'false' },
          { label: 'API compoundable', values: [String(api.compoundable)], same: api.compoundable === false },
        ], { side: 'bottom' });
        await markEvidence(expected(sw, 'Compound ปิดอยู่'));
        await expect(sw).toHaveAttribute('aria-checked', 'false');
        expect(api.compoundable).toBe(false);
      });
      await hideCompareTable(page);
    }

    if (want('TC-003')) {
      await startClip(page, 'TC-003');
      await soft(`TC-003 (${ISSUE['TC-003']}) ตั้งสารน้ำ ข2. เป็น Vehicle`, async () => {
        await openMedFromList(page, D.B2);
        await medTab(page, 'Drug').click();
        const box = page.locator('#vehicle');
        const label = page.locator('label').filter({ has: box });
        const high = page.locator('label').filter({ hasText: /^High alert$/ }).first();
        await label.scrollIntoViewIfNeeded();
        const group = label.locator('xpath=..');
        await markEvidence(expected(group, 'Vehicle อยู่ในกลุ่ม Checkbox เดิม'));
        await snapEvidence(page, 'TC-003 กลุ่ม Checkbox');
        await expect(high).toBeVisible();
        // ถ่ายซ้ำ (SBH2246_RESHOOT=1): ติ๊ก + บันทึกไปแล้วรอบ A1 (PUT 200) — เปิดดูอย่างเดียว ไม่บันทึกซ้ำ
        const reshoot = process.env.SBH2246_RESHOOT === '1' && (await box.isChecked());
        let st = 200;
        if (reshoot) note('TC-003', 'ถ่ายซ้ำอ่านอย่างเดียว — ติ๊ก + บันทึกแล้วรอบ A1 (PUT 200)');
        else {
          expect(await box.isChecked(), 'ก่อนเริ่ม ข2. ต้องยังไม่ติ๊ก Vehicle').toBe(false);
          await label.click();
          await expect(box).toBeChecked();
          await markEvidence(filled(label, 'ติ๊ก Vehicle'));
          await snapEvidence(page, 'TC-003 ติ๊ก Vehicle');
          st = await saveMed(page, D.B2ID);
          expect(st, 'บันทึกทะเบียนยา').toBe(200);
          await page.waitForURL((u) => u.pathname.endsWith('/medication-master'), { timeout: 30_000 });
          await snapEvidence(page, 'TC-003 หลังบันทึก');
        }
        await openMedFromList(page, D.B2);
        await medTab(page, 'Drug').click();
        await label.scrollIntoViewIfNeeded();
        const api = await medOf(page, s.auth, D.B2ID);
        await showCompareTable(page, 'TC-003 เปิดสารน้ำ ข2. อีกครั้ง', ['ค่า'], [
          { label: 'PUT /medications', values: [String(st)], same: st === 200 },
          { label: 'Checkbox บนจอ', values: [String(await box.isChecked())], same: await box.isChecked() },
          { label: 'API vehicle', values: [String(api.vehicle)], same: api.vehicle === true },
        ], { side: 'right' });
        await label.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await markEvidence(expected(label, 'Vehicle ยังติ๊กอยู่'));
        await expect(box).toBeChecked();
        expect(api.vehicle).toBe(true);
      });
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    note('writes', s.writes.join(' | ') || '-');
    finish();
  });

  test('สูตรยาผสม: สร้าง / แก้ไข / เปิด-ปิดใช้งาน', { tag: ['@SBH-2246', '@SBH-2246-HPY'] }, async ({ page }) => {
    const s = trackAuth(page);
    const { soft, note, finish } = makeRunner(page);
    const st = readState();
    note('run', `รอบ ${RUN}`);
    await gotoPharmacy(page);
    await gotoList(page);
    await restartVideo(page);

    /** สร้างสูตร: ยาหลัก / สารน้ำ (code, mL) / ยารอง แล้วบันทึก → คืนรหัส FML จากรายการ */
    const create = async (key: string, drugs: [string, string][], vehicles: [string, string, number][], additives: [string, string][] = [], shot?: (name: string) => Promise<void>) => {
      const name = fname(key);
      await newForm(page);
      await fillHeader(page, name, `${name} label`);
      for (const [w, c] of drugs) await addProduct(page, 0, w, c);
      for (const [w, c] of additives) await addProduct(page, 1, w, c);
      for (const [w, c, ml] of vehicles) { await addProduct(page, 2, w, c); await qty(page, c).fill(String(ml)); await qty(page, c).press('Tab'); }
      if (shot) await shot(name);
      const r = await saveRecipe(page, s.writes, key.replace('F', 'TC-'));
      note(`save ${key}`, `${r.status} ${r.newWrites.join(' ')} ${r.body.slice(0, 200)} · แจ้ง: ${r.errs.join(' / ') || '-'}`);
      let code = '';
      try { code = (JSON.parse(r.body) as { data?: { code?: string }; code?: string }).data?.code ?? (JSON.parse(r.body) as { code?: string }).code ?? ''; } catch { /* อ่านจากรายการ */ }
      // จด state จากรายการก่อนตรวจสถานะ (ไม่ให้สูตรที่เกิดแล้วหลุดจาก state)
      const { row: lr } = await findInList(page, name);
      code = code || (await cell(lr, 0).innerText()).trim();
      st[key] = { code, name, label: `${name} label` };
      saveState(st);
      expect(r.status, `บันทึกสูตร ${name}`).toBeGreaterThanOrEqual(200);
      expect(r.status).toBeLessThan(300);
      return { name, code, row: lr, status: r.status };
    };

    if (want('TC-004')) {
      await startClip(page, 'TC-004');
      await soft(`TC-004 (${ISSUE['TC-004']}) สร้างสูตรยาหลัก + สารน้ำ บันทึกได้`, async () => {
        const c = await create('F004', [['FLUORO', D.A]], [['NSS', D.B, 100]], [], async () => {
          await markEvidence(filled(page.getByPlaceholder('ระบุชื่อสูตรยา')), filled(unitBox(page), 'หน่วยจ่าย'), filled(row(page, 0, D.A), 'ยา ก.'), filled(qty(page, D.B), '100 mL'), clicked(saveBtn(page)));
          await snapEvidence(page, 'TC-004 ก่อนกด บันทึก');
        });
        const r = await recipeByCode(page, s.auth, c.code);
        const sw = c.row.getByRole('switch');
        await showCompareTable(page, 'TC-004 สูตรใหม่ในรายการ', ['ค่า'], [
          { label: 'รหัสสูตร', values: [c.code], same: /^FML-\d+$/.test(c.code) },
          { label: 'เปิดใช้งาน (รายการ)', values: [String(await sw.getAttribute('aria-checked'))], same: (await sw.getAttribute('aria-checked')) === 'true' },
          { label: 'ยาหลัก (API)', values: [desc(comps(r, 'DRUG'))], same: comps(r, 'DRUG').map((p) => p.productCode).join() === D.A },
          { label: 'สารน้ำ (API)', values: [desc(comps(r, 'VEHICLE'))], same: comps(r, 'VEHICLE').map((p) => `${p.productCode}:${p.volumeMl}`).join() === `${D.B}:100` },
        ], { side: 'bottom' });
        await markEvidence(expected(cell(c.row, 0), 'รหัส FML อัตโนมัติ'), expected(sw, 'เปิดใช้งาน'));
        expect(c.code).toMatch(/^FML-\d+$/);
        await expect(sw).toHaveAttribute('aria-checked', 'true');
        expect(comps(r, 'DRUG').map((p) => p.productCode)).toEqual([D.A]);
        expect(comps(r, 'VEHICLE').map((p) => p.volumeMl)).toEqual([100]);
      });
      await hideCompareTable(page);
    }
    const f1 = () => { const f = st.F004; if (!f) throw new Error('ไม่มีสูตรจาก TC-004 (ตรวจไม่ได้)'); return f; };

    if (want('TC-025')) {
      await startClip(page, 'TC-025');
      await soft(`TC-025 (${ISSUE['TC-025']}) หน้าแก้ไขที่ยังไม่แก้ กดบันทึกไม่ได้`, async () => {
        await openEdit(page, f1().code);
        await markEvidence(expected(saveBtn(page), 'ยังไม่แก้ = กดไม่ได้'));
        await snapEvidence(page, 'TC-025 ก่อนแก้');
        await expect(saveBtn(page)).toBeDisabled();
        const lb = page.getByPlaceholder('ระบุชื่อที่แสดงบนฉลาก');
        await lb.press('End');
        await lb.type('x');
        await expect(saveBtn(page)).toBeEnabled();
        await markEvidence(filled(lb, 'เพิ่ม 1 ตัวอักษร'), expected(saveBtn(page), 'แก้แล้ว = กดได้'));
      });
    }

    if (want('TC-018')) {
      await startClip(page, 'TC-018');
      await soft(`TC-018 (${ISSUE['TC-018']}) แก้ไขสูตรแล้วรหัส FML คงเดิม`, async () => {
        const f = f1();
        const { emptyFirst } = await openEdit(page, f.code);
        if (emptyFirst) note('TC-018 ข้อสังเกต', 'หน้าแก้ไขเปิดครั้งแรกว่างทั้งหน้า ต้องโหลดใหม่');
        const lb = page.getByPlaceholder('ระบุชื่อที่แสดงบนฉลาก');
        const newLabel = `${f.name} แก้ไข`;
        await lb.fill(newLabel);
        await markEvidence(filled(lb, 'ชื่อบนฉลากใหม่'), clicked(saveBtn(page)));
        await snapEvidence(page, 'TC-018 ก่อนกด บันทึก');
        const r = await saveRecipe(page, s.writes);
        note('save F004 edit', `${r.status} ${r.newWrites.join(' ')}`);
        expect(r.status, 'บันทึกการแก้ไข').toBeLessThan(300);
        st.F004.label = newLabel; saveState(st);
        const { row: lr } = await findInList(page, f.name);
        const all = await page.locator('tr.ant-table-row').filter({ hasText: f.name }).count();
        await showCompareTable(page, 'TC-018 รายการหลังแก้ไข', ['ก่อน', 'หลัง'], [
          { label: 'รหัสสูตร', values: [f.code, (await cell(lr, 0).innerText()).trim()], same: (await cell(lr, 0).innerText()).trim() === f.code },
          { label: 'ชื่อที่แสดงบนฉลาก', values: [`${f.name} label`, (await cell(lr, 2).innerText()).trim()], same: (await cell(lr, 2).innerText()).trim() === newLabel },
          { label: 'จำนวนแถวชื่อสูตรนี้', values: ['1', String(all)], same: all === 1 },
        ], { side: 'bottom' });
        await markEvidence(expected(cell(lr, 0), 'รหัสเดิม'), expected(cell(lr, 2), 'ชื่อบนฉลากใหม่'));
        await expect(cell(lr, 0)).toHaveText(f.code);
        await expect(cell(lr, 2)).toHaveText(newLabel);
        expect(all).toBe(1);
      });
      await hideCompareTable(page);
    }

    const filterStatus = async (label: 'เปิดใช้งาน' | 'ปิดใช้งาน') => {
      const sel = page.locator('.ant-select').filter({ hasText: /สถานะ|เปิดใช้งาน|ปิดใช้งาน/ }).first();
      await sel.click();
      await opts(page).filter({ hasText: new RegExp(`^${label}$`) }).first().click();
      await page.waitForTimeout(2_000);
      return sel;
    };
    const toggleActive = async (code: string, to: boolean, tc: string) => {
      await openEdit(page, code);
      const sw = page.getByRole('switch').first();
      if ((await sw.getAttribute('aria-checked')) === String(to)) throw new Error(`สถานะเริ่มต้นเป็น ${to} อยู่แล้ว`);
      await sw.click();
      await expect(sw).toHaveAttribute('aria-checked', String(to));
      await markEvidence(filled(sw, to ? 'เปิดใช้งาน' : 'ปิดใช้งาน'), clicked(saveBtn(page)));
      await snapEvidence(page, `${tc} ก่อนกด บันทึก`);
      const r = await saveRecipe(page, s.writes);
      note(`save ${tc}`, `${r.status} ${r.newWrites.join(' ')}`);
      expect(r.status, 'บันทึก').toBeLessThan(300);
      expect(r.status).toBeGreaterThan(0);
    };

    if (want('TC-013')) {
      await startClip(page, 'TC-013');
      await soft(`TC-013 (${ISSUE['TC-013']}) ปิดใช้งานสูตรยาผสม`, async () => {
        const f = f1();
        await toggleActive(f.code, false, 'TC-013');
        await gotoList(page);
        const sel = await filterStatus('ปิดใช้งาน');
        await page.getByPlaceholder('ค้นหา รหัส, ชื่อสูตร, ชื่อที่แสดงบนฉลาก').fill(f.code);
        const lr = page.locator('tr.ant-table-row').filter({ hasText: f.code }).first();
        await lr.waitFor({ timeout: 30_000 });
        await markEvidence(filled(sel, 'สถานะ ปิดใช้งาน'), expected(lr, 'สูตรยังอยู่ · ปิดใช้งาน'));
        await expect(lr.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
      });
    }

    if (want('TC-014')) {
      await startClip(page, 'TC-014');
      await soft(`TC-014 (${ISSUE['TC-014']}) เปิดใช้งานสูตรที่ปิดไว้กลับมา`, async () => {
        const f = f1();
        await toggleActive(f.code, true, 'TC-014');
        await gotoList(page);
        const sel = await filterStatus('เปิดใช้งาน');
        await page.getByPlaceholder('ค้นหา รหัส, ชื่อสูตร, ชื่อที่แสดงบนฉลาก').fill(f.code);
        const lr = page.locator('tr.ant-table-row').filter({ hasText: f.code }).first();
        await lr.waitFor({ timeout: 30_000 });
        const r = await recipeByCode(page, s.auth, f.code);
        await showCompareTable(page, 'TC-014 ส่วนประกอบหลังเปิดใช้งาน (API)', ['ค่า'], [
          { label: 'active', values: [String(r?.active)], same: r?.active === true },
          { label: 'ยาหลัก', values: [desc(comps(r, 'DRUG'))], same: comps(r, 'DRUG').map((p) => p.productCode).join() === D.A },
          { label: 'สารน้ำ', values: [desc(comps(r, 'VEHICLE'))], same: comps(r, 'VEHICLE').map((p) => `${p.productCode}:${p.volumeMl}`).join() === `${D.B}:100` },
        ], { side: 'bottom' });
        await markEvidence(filled(sel, 'สถานะ เปิดใช้งาน'), expected(lr, 'สูตรกลับมาเปิดใช้งาน'));
        await expect(lr.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
        expect(comps(r, 'DRUG').map((p) => p.productCode)).toEqual([D.A]);
        expect(comps(r, 'VEHICLE').map((p) => p.volumeMl)).toEqual([100]);
      });
      await hideCompareTable(page);
    }

    if (want('TC-015')) {
      await startClip(page, 'TC-015');
      await soft(`TC-015 (${ISSUE['TC-015']}) 2 สูตรใช้ยาหลักตัวเดียวกัน`, async () => {
        const f = f1();
        const c = await create('F015', [['FLUORO', D.A]], [[D.B2, D.B2, 100]], [], async () => {
          await markEvidence(filled(row(page, 0, D.A), 'ยา ก. เดียวกับสูตร 1'), filled(qty(page, D.B2), 'ข2. 100 mL'), clicked(saveBtn(page)));
          await snapEvidence(page, 'TC-015 ก่อนกด บันทึก');
        });
        const box = page.getByPlaceholder('ค้นหา รหัส, ชื่อสูตร, ชื่อที่แสดงบนฉลาก');
        await box.fill(`QA-2246-${RUN}-F0`);
        const r1 = page.locator('tr.ant-table-row').filter({ hasText: f.code }).first();
        const r2 = page.locator('tr.ant-table-row').filter({ hasText: c.code }).first();
        await r1.waitFor({ timeout: 30_000 });
        await r2.waitFor({ timeout: 30_000 });
        const a = await recipeByCode(page, s.auth, f.code);
        const b = await recipeByCode(page, s.auth, c.code);
        await showCompareTable(page, 'TC-015 สูตร 1 กับ สูตร 2', ['สูตร 1', 'สูตร 2'], [
          { label: 'รหัสสูตร', values: [f.code, c.code], same: f.code !== c.code && /^FML-/.test(c.code), result: 'คนละรหัส' },
          { label: 'ยาหลัก (API)', values: [desc(comps(a, 'DRUG')), desc(comps(b, 'DRUG'))], same: comps(a, 'DRUG')[0]?.productCode === D.A && comps(b, 'DRUG')[0]?.productCode === D.A, result: 'ยา ก. ทั้งคู่' },
        ], { side: 'bottom' });
        await markEvidence(expected(r1, 'สูตร 1'), expected(r2, 'สูตร 2'));
        expect(c.code).not.toBe(f.code);
        expect(comps(b, 'DRUG').map((p) => p.productCode)).toEqual([D.A]);
      });
      await hideCompareTable(page);
    }

    if (want('TC-005')) {
      await startClip(page, 'TC-005');
      await soft(`TC-005 (${ISSUE['TC-005']}) ยาหลักหลายรายการ`, async () => {
        const c = await create('F005', [['FLUORO', D.A], ['FLUORO', D.A2]], [['NSS', D.B, 100]], [], async () => {
          await markEvidence(filled(row(page, 0, D.A), 'ยา ก.'), filled(row(page, 0, D.A2), 'ยา ก2.'), clicked(saveBtn(page)));
          await snapEvidence(page, 'TC-005 ก่อนกด บันทึก');
        });
        await openEdit(page, c.code);
        await section(page, 0).scrollIntoViewIfNeeded();
        await markEvidence(expected(row(page, 0, D.A), 'ยา ก.'), expected(row(page, 0, D.A2), 'ยา ก2.'));
        await expect(rows(page, 0)).toHaveCount(2);
      });
    }

    if (want('TC-008')) {
      await startClip(page, 'TC-008');
      await soft(`TC-008 (${ISSUE['TC-008']}) เปลี่ยนค่าตั้งต้นแล้วเหลือ 1 รายการ`, async () => {
        const f = st.F005;
        if (!f) throw new Error('ไม่มีสูตรจาก TC-005 (ตรวจไม่ได้)');
        await openEdit(page, f.code);
        const cbA = cell(row(page, 0, D.A), 4).locator('input[type="checkbox"]');
        const cbA2 = cell(row(page, 0, D.A2), 4).locator('input[type="checkbox"]');
        await expect(cbA).toBeChecked();
        await cell(row(page, 0, D.A2), 4).locator('.ant-checkbox-wrapper, label').first().click();
        await expect(cbA2).toBeChecked();
        await markEvidence(filled(cell(row(page, 0, D.A2), 4), 'ติ๊ก ก2.'), expected(cell(row(page, 0, D.A), 4), 'ยา ก. ไม่ติ๊กแล้ว'));
        await snapEvidence(page, 'TC-008 หลังติ๊ก');
        await expect(cbA).not.toBeChecked();
        const r = await saveRecipe(page, s.writes);
        expect(r.status, 'บันทึก').toBeLessThan(300);
        expect(r.status).toBeGreaterThan(0);
        await openEdit(page, f.code);
        const api = await recipeByCode(page, s.auth, f.code);
        const defs = comps(api, 'DRUG').filter((p) => p.isDefault).map((p) => p.productCode);
        await showCompareTable(page, 'TC-008 เปิดสูตรอีกครั้ง', ['ค่า'], [
          { label: `ค่าตั้งต้นบนจอ ${D.A2}`, values: [String(await cbA2.isChecked())], same: await cbA2.isChecked() },
          { label: `ค่าตั้งต้นบนจอ ${D.A}`, values: [String(await cbA.isChecked())], same: !(await cbA.isChecked()) },
          { label: 'ค่าตั้งต้น (API)', values: [defs.join(', ')], same: defs.join() === D.A2 },
        ], { side: 'bottom' });
        await markEvidence(expected(cell(row(page, 0, D.A2), 4), 'ค่าตั้งต้น = ก2.'));
        await expect(cbA2).toBeChecked();
        await expect(cbA).not.toBeChecked();
        expect(defs).toEqual([D.A2]);
      });
      await hideCompareTable(page);
    }

    if (want('TC-006')) {
      await startClip(page, 'TC-006');
      await soft(`TC-006 (${ISSUE['TC-006']}) สารน้ำหลายรายการ`, async () => {
        const c = await create('F006', [['FLUORO', D.A]], [['NSS', D.B, 100], [D.B2, D.B2, 100]], [], async () => {
          await markEvidence(filled(row(page, 2, D.B), 'สารน้ำ ข.'), filled(row(page, 2, D.B2), 'สารน้ำ ข2.'), clicked(saveBtn(page)));
          await snapEvidence(page, 'TC-006 ก่อนกด บันทึก');
        });
        await openEdit(page, c.code);
        await section(page, 2).scrollIntoViewIfNeeded();
        await markEvidence(expected(row(page, 2, D.B), 'สารน้ำ ข.'), expected(row(page, 2, D.B2), 'สารน้ำ ข2.'));
        await expect(rows(page, 2)).toHaveCount(2);
      });
    }

    if (want('TC-007')) {
      await startClip(page, 'TC-007');
      await soft(`TC-007 (${ISSUE['TC-007']}) ตัวแรกเป็นค่าตั้งต้นอัตโนมัติ`, async () => {
        await newForm(page);
        await addProduct(page, 0, 'FLUORO', D.A);
        await addProduct(page, 2, 'NSS', D.B);
        await section(page, 0).scrollIntoViewIfNeeded();
        await markEvidence(expected(cell(row(page, 0, D.A), 4), 'ยา ก. ค่าตั้งต้น'), expected(cell(row(page, 2, D.B), 4), 'สารน้ำ ข. ค่าตั้งต้น'));
        await expect(cell(row(page, 0, D.A), 4).locator('input[type="checkbox"]')).toBeChecked();
        await expect(cell(row(page, 2, D.B), 4).locator('input[type="checkbox"]')).toBeChecked();
      });
    }

    if (want('TC-009')) {
      await startClip(page, 'TC-009');
      await soft(`TC-009 (${ISSUE['TC-009']}) ยารองหลายรายการ`, async () => {
        const c = await create('F009', [['FLUORO', D.A]], [['NSS', D.B, 100]], [['MEDTEST', D.C], [D.C2, D.C2]], async () => {
          await markEvidence(filled(row(page, 1, D.C), 'ยา ค.'), filled(row(page, 1, D.C2), 'ยา ค2.'), clicked(saveBtn(page)));
          await snapEvidence(page, 'TC-009 ก่อนกด บันทึก');
        });
        await openEdit(page, c.code);
        await section(page, 1).scrollIntoViewIfNeeded();
        await markEvidence(expected(row(page, 1, D.C), 'ยารอง ค.'), expected(row(page, 1, D.C2), 'ยารอง ค2.'));
        await expect(rows(page, 1)).toHaveCount(2);
      });
    }

    if (want('TC-010')) {
      await startClip(page, 'TC-010');
      await soft(`TC-010 (${ISSUE['TC-010']}) ปริมาณคงที่ของสารน้ำ 100 mL`, async () => {
        const c = await create('F010', [['FLUORO', D.A]], [['NSS', D.B, 100]], [], async () => {
          await markEvidence(filled(cell(row(page, 2, D.B), 3), '100 mL'), clicked(saveBtn(page)));
          await snapEvidence(page, 'TC-010 ก่อนกด บันทึก');
        });
        await openEdit(page, c.code);
        await section(page, 2).scrollIntoViewIfNeeded();
        const v = await qty(page, D.B).inputValue();
        const unit = (await cell(row(page, 2, D.B), 3).innerText()).trim();
        const api = await recipeByCode(page, s.auth, c.code);
        await showCompareTable(page, 'TC-010 เปิดสูตรอีกครั้ง', ['ค่า'], [
          { label: 'ปริมาณผสมบนจอ', values: [`${v} ${unit.includes('mL') ? 'mL' : unit}`], same: Number(v) === 100 && unit.includes('mL') },
          { label: 'volumeMl (API)', values: [String(comps(api, 'VEHICLE')[0]?.volumeMl)], same: comps(api, 'VEHICLE')[0]?.volumeMl === 100 },
        ], { side: 'bottom' });
        await markEvidence(expected(cell(row(page, 2, D.B), 3), 'ปริมาณผสม 100 mL'));
        expect(Number(v)).toBe(100);
        expect(unit).toContain('mL');
      });
      await hideCompareTable(page);
    }

    if (want('TC-011') || want('TC-012')) {
      await newForm(page);
      if (want('TC-011')) {
        await startClip(page, 'TC-011');
        await soft(`TC-011 (${ISSUE['TC-011']}) ยาหลักไม่มีช่องกรอกปริมาณ`, async () => {
          await addProduct(page, 0, 'FLUORO', D.A);
          const head = (await section(page, 0).locator('thead th').allInnerTexts()).join(' | ');
          const inputs = await row(page, 0, D.A).locator('input[role="spinbutton"], input[type="number"]').count();
          await showCompareTable(page, 'TC-011 แถวยาหลัก', ['ค่า'], [
            { label: 'หัวคอลัมน์', values: [head], same: !/ปริมาณ/.test(head), result: 'ไม่มีคอลัมน์ปริมาณ' },
            { label: 'ช่องตัวเลขในแถว', values: [String(inputs)], same: inputs === 0 },
          ], { side: 'bottom' });
          await markEvidence(expected(row(page, 0, D.A), 'ไม่มีช่องปริมาณ'));
          expect(head).not.toMatch(/ปริมาณ/);
          expect(inputs).toBe(0);
        });
        await hideCompareTable(page);
      }
      if (want('TC-012')) {
        await startClip(page, 'TC-012');
        await soft(`TC-012 (${ISSUE['TC-012']}) ยารองไม่มีช่องกรอกปริมาณ`, async () => {
          await addProduct(page, 1, 'MEDTEST', D.C);
          await section(page, 1).scrollIntoViewIfNeeded();
          const head = (await section(page, 1).locator('thead th').allInnerTexts()).join(' | ');
          const inputs = await row(page, 1, D.C).locator('input[role="spinbutton"], input[type="number"]').count();
          await showCompareTable(page, 'TC-012 แถวยารอง', ['ค่า'], [
            { label: 'หัวคอลัมน์', values: [head], same: !/ปริมาณ/.test(head), result: 'ไม่มีคอลัมน์ปริมาณ' },
            { label: 'ช่องตัวเลขในแถว', values: [String(inputs)], same: inputs === 0 },
          ], { side: 'bottom' });
          await markEvidence(expected(row(page, 1, D.C), 'ไม่มีช่องปริมาณ'));
          expect(head).not.toMatch(/ปริมาณ/);
          expect(inputs).toBe(0);
        });
        await hideCompareTable(page);
      }
    }

    for (const [tc, word, lang] of [['TC-016', 'MEDTEST', 'อังกฤษ'], ['TC-017', 'ยาจำลอง', 'ไทย']] as const) {
      if (!want(tc)) continue;
      await newForm(page);
      await startClip(page, tc);
      await soft(`${tc} (${ISSUE[tc]}) ค้นยาด้วยชื่อสามัญภาษา${lang}`, async () => {
        await search(page, 0, word);
        const o = opts(page).filter({ hasText: D.C }).first();
        await expect(o, `ค้น "${word}" ต้องพบ ${D.C}`).toBeVisible();
        await markEvidence(filled(adder(page, 0), `ชื่อสามัญ ${word}`), expected(o, `พบ ${D.C} ยาทดสอบ`));
      });
      await page.keyboard.press('Escape');
    }

    await startClip(page, 'after');
    note('state', JSON.stringify(st));
    finish();
  });

  test('สูตรยาผสม: กันบันทึกสูตรที่ไม่ครบ / ไม่ถูกต้อง', { tag: ['@SBH-2246', '@SBH-2246-UHP'] }, async ({ page }) => {
    const s = trackAuth(page);
    const { soft, note, finish } = makeRunner(page);
    note('run', `รอบ ${RUN}`);
    await gotoPharmacy(page);
    await gotoList(page);
    await restartVideo(page);

    /** กด บันทึก แล้วต้องไม่มีคำสั่งเขียน · คืนข้อความแจ้งเตือนที่เห็น */
    const junk: string[] = [];
    const cleanup = async () => { for (const c of junk.splice(0)) await deactivate(c).catch((e) => note('deactivate-fail', `${c} ${String(e).slice(0, 120)}`)); };
    /** กด บันทึก (ถ่ายแจ้งเตือนทันที) · คืน status 0 = ไม่มีคำสั่งเขียน · ถ้าเกิดสูตรจริง ปิดใช้งานทันที (R293-3) */
    const expectNoSave = async (tc: string, name: string) => {
      const r = await saveRecipe(page, s.writes, tc);
      const errs = r.errs;
      const list = await apiGet<{ data?: Recipe[] }>(page, s.auth, '/cortex-api/compound-recipe-templates').catch(() => ({ data: [] as Recipe[] }));
      const made = (list.data ?? []).find((x) => x.info?.th?.name === name || x.info?.th?.labelName === name);
      if (made) junk.push(made.code);
      note(`${tc} save`, `${r.status || 'ไม่ส่ง'} ${r.newWrites.join(' ')} · แจ้ง: ${errs.join(' / ') || '-'} · สูตรที่เกิด: ${made ? made.code : '-'}`);
      if (made) {
        const all = readState(); all[tc] = { code: made.code, name }; saveState(all);
        await page.screenshot().catch(() => undefined);
      }
      return { r: { ...r, status: r.status || (r.newWrites.length ? -1 : 0) }, errs, made };
    };
    /** สูตรที่ UHP ทำให้เกิด → ปิดใช้งาน (ไม่ให้โผล่ในหน้า Order ของ SBH-2245 / 2247) */
    const deactivate = async (code: string) => {
      await openEdit(page, code);
      const sw = page.getByRole('switch').first();
      if ((await sw.getAttribute('aria-checked')) === 'true') { await sw.click(); await saveRecipe(page, s.writes); }
      note('deactivate', code);
    };

    if (want('TC-019')) {
      await newForm(page);
      await startClip(page, 'TC-019');
      await soft(`TC-019 (${ISSUE['TC-019']}) ไม่ระบุชื่อสูตร บันทึกไม่ได้`, async () => {
        await fillHeader(page, '', fname('U019'));
        await addProduct(page, 0, 'FLUORO', D.A);
        await addProduct(page, 2, 'NSS', D.B);
        await qty(page, D.B).fill('100');
        await page.getByPlaceholder('ระบุหมายเหตุ').scrollIntoViewIfNeeded().catch(() => undefined);
        await markEvidence(clicked(saveBtn(page)));
        await snapEvidence(page, 'TC-019 ก่อนกด บันทึก (เลื่อนลงล่าง)');
        const { r, errs } = await expectNoSave('TC-019', fname('U019'));
        const name = page.getByPlaceholder('ระบุชื่อสูตรยา');
        const inView = await name.evaluate((e) => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; });
        const err = page.locator('.ant-form-item').filter({ has: name }).locator('.ant-form-item-explain-error');
        await showCompareTable(page, 'TC-019 หลังกด บันทึก', ['ค่า'], [
          { label: 'คำสั่งบันทึก', values: [r.status ? String(r.status) : 'ไม่ส่ง'], same: !r.status },
          { label: 'ช่องชื่อสูตรอยู่บนจอ', values: [String(inView)], same: inView, result: 'เลื่อนไปที่ช่อง' },
          { label: 'ข้อความ', values: [errs.join(' / ') || '-'], same: errs.some((e) => /ชื่อสูตร/.test(e)) },
        ], { side: 'bottom' });
        await markEvidence(expected(name, 'กรอบแดง'), alerted(err.first()));
        expect(r.status, 'ต้องไม่ส่งคำสั่งบันทึก').toBe(0);
        await expect(name).toHaveClass(/status-error/);
        expect(inView, 'หน้าเลื่อนไปที่ช่องชื่อสูตร').toBe(true);
      });
      await hideCompareTable(page);
      await cleanup();
    }

    const missingSection = async (tc: string, sec: number, sectionName: string, setup: () => Promise<void>) => {
      await newForm(page);
      await startClip(page, tc);
      await soft(`${tc} (${ISSUE[tc]}) ไม่มี${sectionName} บันทึกไม่ได้`, async () => {
        await fillHeader(page, fname(tc.replace('TC-', 'U')), fname(tc.replace('TC-', 'U')));
        await setup();
        await markEvidence(clicked(saveBtn(page)));
        await snapEvidence(page, `${tc} ก่อนกด บันทึก`);
        const { r, errs } = await expectNoSave(tc, fname(tc.replace('TC-', 'U')));
        const secErr = section(page, sec).locator('[class*="error"], .ant-alert, .ant-typography-danger');
        const nSecErr = await secErr.count();
        await section(page, sec).scrollIntoViewIfNeeded();
        await showCompareTable(page, `${tc} หลังกด บันทึก`, ['ค่า'], [
          { label: 'คำสั่งบันทึก', values: [r.status ? String(r.status) : 'ไม่ส่ง'], same: !r.status },
          { label: 'ข้อความที่เห็น', values: [errs.join(' / ') || '-'], same: errs.length > 0 || nSecErr > 0 },
        ], { side: 'bottom' });
        const marks = [expected(section(page, sec).locator('table').first(), `${sectionName} ว่าง`)];
        if (await toast(page).count()) marks.push(alerted(toast(page).first()));
        await markEvidence(...marks);
        expect(r.status, 'ต้องไม่ส่งคำสั่งบันทึก').toBe(0);
        expect(errs.length + nSecErr, `ต้องมีข้อความแจ้งว่า${sectionName}ไม่ครบ`).toBeGreaterThan(0);
      });
      await hideCompareTable(page);
      await cleanup();
    };
    if (want('TC-020')) await missingSection('TC-020', 0, 'ยาหลัก', async () => { await addProduct(page, 2, 'NSS', D.B); await qty(page, D.B).fill('100'); });
    if (want('TC-021')) await missingSection('TC-021', 2, 'สารน้ำ', async () => { await addProduct(page, 0, 'FLUORO', D.A); });

    if (want('TC-022')) {
      await newForm(page);
      await startClip(page, 'TC-022');
      await soft(`TC-022 (${ISSUE['TC-022']}) ยาไม่ใช่ยาผสมไม่แสดงในช่องยาหลัก`, async () => {
        await search(page, 0, D.Dn);
        const hit = await opts(page).filter({ hasText: D.Dn }).count();
        await markEvidence(expected(adder(page, 0), `ค้น ${D.Dn} ไม่พบ`));
        await snapEvidence(page, 'TC-022 ค้น PARACETAMOL');
        expect(hit, `${D.Dn} (Compound = No) ต้องไม่แสดง`).toBe(0);
        await search(page, 0, 'FLUORO');
        await expect(opts(page).filter({ hasText: D.A }).first()).toBeVisible();
        await markEvidence(expected(opts(page).filter({ hasText: D.A }).first(), 'ตัวเทียบ: ยาผสม ค้นเจอ'));
      });
      await page.keyboard.press('Escape');
    }

    if (want('TC-024')) {
      await newForm(page);
      await startClip(page, 'TC-024');
      await soft(`TC-024 (${ISSUE['TC-024']}) ยาตัวเดียวกันเป็นยาหลัก + ยารองไม่ได้`, async () => {
        await addProduct(page, 0, 'FLUORO', D.A);
        await search(page, 1, 'FLUORO');
        const o = opts(page).filter({ hasText: `[${D.A}]` }).first();
        await o.click();
        const t = toast(page).filter({ hasText: /ผลิตภัณฑ์เดียวกัน/ }).first();
        await t.waitFor({ timeout: 10_000 });
        await t.hover().catch(() => undefined);
        await markEvidence(alerted(t), expected(section(page, 1).locator('table').first(), 'ยารองไม่ถูกเพิ่ม'), expected(row(page, 0, D.A), 'ยาหลักยังเป็น ก.'));
        await expect(rows(page, 1)).toHaveCount(0);
        await expect(rows(page, 0)).toHaveCount(1);
      });
    }

    for (const [tc, val, what] of [['TC-026', '', 'ว่าง'], ['TC-027', '0', '0'], ['TC-028', '-100', 'ติดลบ']] as const) {
      if (!want(tc)) continue;
      await newForm(page);
      await startClip(page, tc);
      await soft(`${tc} (${ISSUE[tc]}) ปริมาณผสมสารน้ำ${what} บันทึกไม่ได้`, async () => {
        await fillHeader(page, fname(tc.replace('TC-', 'U')), fname(tc.replace('TC-', 'U')));
        await addProduct(page, 0, 'FLUORO', D.A);
        await addProduct(page, 2, 'NSS', D.B);
        const q = qty(page, D.B);
        if (val) { await q.click(); await page.keyboard.type(val, { delay: 60 }); }
        await q.press('Tab');
        const shown = await q.inputValue();
        await markEvidence(filled(cell(row(page, 2, D.B), 3), `พิมพ์ "${val || 'ว่าง'}" → แสดง "${shown || 'ว่าง'}"`), clicked(saveBtn(page)));
        await snapEvidence(page, `${tc} ก่อนกด บันทึก`);
        const { r, errs } = await expectNoSave(tc, fname(tc.replace('TC-', 'U')));
        const after = await q.inputValue().catch(() => '(ออกจากหน้า)');
        await showCompareTable(page, `${tc} ปริมาณผสม ${what}`, ['ค่า'], [
          { label: 'ค่าที่พิมพ์', values: [val || '(ว่าง)'], same: true, result: '-' },
          { label: 'ค่าที่แสดงหลังออกจากช่อง', values: [shown || '(ว่าง)'], same: true, result: '-' },
          { label: 'คำสั่งบันทึก', values: [r.status ? `${r.status} (บันทึกแล้ว)` : 'ไม่ส่ง'], same: !r.status },
          { label: 'ข้อความที่เห็น', values: [errs.join(' / ') || '-'], same: errs.length > 0 },
          { label: 'ค่าหลังกด บันทึก', values: [after || '(ว่าง)'], same: true, result: '-' },
        ], { side: 'right' });
        // ตารางเทียบล่างบังข้อความแดงใต้ช่องปริมาณ (15 ธ.ค. รอบ A1) → ตารางขวา + เลื่อนแถวสารน้ำกลางจอ
        if (!r.status) {
          await cell(row(page, 2, D.B), 3).evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
          await markEvidence(expected(cell(row(page, 2, D.B), 3), 'บันทึกไม่ได้'));
        }
        expect(r.status, `ปริมาณ${what} ต้องบันทึกไม่ได้ (จริง: ${r.status ? 'บันทึกได้' : 'ไม่ส่ง'})`).toBe(0);
      });
      await hideCompareTable(page);
      await cleanup();
    }

    await startClip(page, 'after');
    note('writes', s.writes.join(' | ') || '-');
    finish();
  });
});
