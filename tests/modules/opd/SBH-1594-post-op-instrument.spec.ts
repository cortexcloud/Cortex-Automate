import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { gotoCashierAccount } from '../../../helpers/functions/cashier';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { actualMark, checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { OPD } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { scheduleAndCheckIn } from '../../../mock-data/station-nur';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { addCoverageFirst } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-1594 Retest — ช่อง Instrument ใน Post-operative note (ODS) ต้องเป็น Dropdown · EXE SBH-5462 (TC 001–012 = SBH-5466–5477)
// รันบน SBH Dev (ผู้ใช้สั่ง 23 ธ.ค. 2026) · บัญชี Super_User (user1)
// TC เขียนรหัสสินค้าชุด Dev-X (A4701 / INS-5704A) ซึ่งไม่มีบน SBH Dev → อุปกรณ์จริงใช้ INS0000001 "Orex Locking plate" (หมวด 2)
//   TC ที่ตรวจกลไก (เลือก / เพิ่มแถว / บันทึก) ใช้รายการที่ Dropdown เลือกได้จริง (หมวด 3 = ยา)
// SBH Dev (index-B1cZMOmr.js): หมวด 3 = ยา · template ehrbase ไม่มี widget_post_operation_procedure_general_v2 · config ไม่มี OR.enabledCompactSetOR
//   → ค่าตั้งต้นของ Post-op ไม่ถูกเติม · Surgeon / Surgical Nurse ว่างและถูกล็อก · บันทึกไม่ได้
// ผู้ป่วย / Set OR จาก .cache/1594/state.json (@SBH-1594-PREP สร้างผู้ป่วย · Set OR A / B สร้างที่เมนูขวา Set OR แบบ One Day Surgery)
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-1594-post-op-instrument.spec.ts --headed --project=chrome --no-deps --grep "@SBH-1594-A( |$)" --output=<นอก OneDrive>

const STATE = '.cache/1594/state.json';
interface State { hn?: string; vn?: string; en?: string; opA?: string; opB?: string }
const readState = (): State => (fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as State) : {});
const saveState = (s: State) => { fs.mkdirSync('.cache/1594', { recursive: true }); fs.writeFileSync(STATE, JSON.stringify({ ...readState(), ...s }, null, 1)); };

const ISSUE = (n: string) => `SBH-${5465 + Number(n)}`;
const tc = (n: string) => `TC-${n} (${ISSUE(n)})`;
const meta = (tag: string, ...ns: string[]) => ({
  tag: ['@SBH-1594', tag, ...ns.map((n) => `@${ISSUE(n)}`)],
  annotation: ['SBH-1594', ...ns.map(ISSUE)].map((id) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` })),
});

const DEVICE = { code: 'INS0000001', name: 'Orex' };
const ITEM1 = 'med0000007';
const ITEM2 = 'med0000008';
const main = (p: Page) => p.getByRole('main');
const form = (p: Page) => p.locator('sbh-operative-record-sheet-v1');
/** แถว Instrument ที่ n (เริ่ม 0) */
const row = (p: Page, n = 0) => form(p).locator(`[data-path$="/operation:0/method:${n}"]`);
const input = (p: Page, n = 0) => row(p, n).getByRole('combobox');
const optionsOf = (p: Page, n = 0) => row(p, n).getByRole('option');
const listOf = (p: Page, n = 0) => row(p, n).getByRole('listbox');
const saveButton = (p: Page) => main(p).getByRole('button', { name: /(^|\s)Save$/ });

async function openTab(page: Page, hn: string, op: string, tab: string) {
  await page.goto(`/cortex/next/patients/${hn}?views=operationDetail&operationNumber=${op}&recordMode=operation&recordTab=${tab}`);
  await expect(main(page).getByText(new RegExp(`^${op}( \\||$)`)).first()).toBeVisible({ timeout: 120_000 });
}

/** แท็บ Post-operative note → เลือกฟอร์ม Post Op (ถ้ายังไม่เลือก) → เลื่อนไปที่ Instrument */
async function openPostOp(page: Page, hn: string, op: string) {
  await openTab(page, hn, op, 'postOperativeNote');
  await main(page).getByRole('tab', { name: 'Post-operative note', exact: true }).click();
  // เอกสารที่บันทึกแล้วโหลดฟอร์มเอง · ยังไม่มีเอกสาร = ช่อง "Select form" ขึ้นและค้าง
  const select = main(page).locator('.ant-tabs-tabpane-active').last().getByText('Select form', { exact: true });
  await expect(input(page).or(select).first()).toBeVisible({ timeout: 60_000 });
  const loaded = await input(page).waitFor({ timeout: 3_000 }).then(() => true, () => false);
  if (!loaded) {
    await main(page).locator('.ant-tabs-tabpane-active').last().getByRole('combobox').first().click();
    await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Post Op' }).first().click();
    await input(page).waitFor({ timeout: 60_000 });
  }
  await page.waitForTimeout(3_000);
  await input(page).evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
}

/** พิมพ์ค้นในช่อง Instrument → ข้อความรายการที่ขึ้น */
async function searchIn(page: Page, q: string, n = 0): Promise<string[]> {
  await input(page, n).click();
  const res = page.waitForResponse((r) => /\/products\?/.test(r.url()) && decodeURIComponent(r.url()).includes(`[contains]=${q}`), { timeout: 20_000 });
  await input(page, n).fill(q);
  await res;
  await page.waitForTimeout(1_200);
  return (await optionsOf(page, n).allInnerTexts()).map((t) => t.trim());
}

async function clearRow(page: Page, n = 0) {
  await input(page, n).fill('');
  await page.keyboard.press('Escape');
  const clear = form(page).getByText('clear', { exact: true }).first();
  if (await clear.isVisible().catch(() => false)) await clear.click();
  await form(page).getByText('Instrument', { exact: true }).last().click();
  await page.waitForTimeout(600);
}

const shown = async (page: Page, n = 0) => ((await input(page, n).inputValue()) || '').trim();

interface Product { code: string; categoryId: number; info?: { th?: { name?: string } } }
async function api<T>(page: Page, auth: () => string, url: string): Promise<T> {
  return page.evaluate(async ({ url, auth }) => (await fetch(url, { headers: { authorization: auth } })).json(), { url, auth: auth() }) as Promise<T>;
}

test('เตรียม: ผู้ป่วย AUTO + Visit OPD', { tag: ['@SBH-1594-PREP'] }, async ({ page }) => {
  test.setTimeout(600_000);
  const { note } = makeRunner(page);
  const auth = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  await checkStep(page, 'เตรียมข้อมูล ผู้ป่วยใหม่ + Visit OPD + เช็คอิน', async () => {
    const person = newTestPatient('Od1594');
    const { patient, hn } = await registerRegPatient(page, auth(), 'SBH1594', { person });
    await openVisitPanel(page, hn);
    await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
    await addCoverageFirst(page, OPD.coverage);
    const created = await createVisit(page, print, { label: 'SBH-1594', patient, hn, detail: 'Walk-in' });
    const en = created.ens[0];
    saveState({ hn, vn: created.vn, en });
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${hn} · ${created.vn} · ${en}`);
    note('ลงตาราง + เช็คอิน', await scheduleAndCheckIn(page, { ...created, hn, en, patient }));
  });
});

test('A: เลือก / ค้นหา / เพิ่มแถว Instrument (ไม่บันทึก)', meta('@SBH-1594-A', '001', '002', '003', '004', '008', '009'), async ({ page }) => {
  test.setTimeout(900_000);
  const { note, soft, finish } = makeRunner(page);
  const auth = trackAuthorization(page);
  const s = readState();
  await page.goto('/cortex/apps');
  await openPostOp(page, s.hn!, s.opA!);
  note('ไฟล์แอป', await page.evaluate(() => [...document.scripts].map((x) => x.src).find((x) => /assets\/index-/.test(x))?.split('/').pop() ?? '-'));
  const cats = await api<{ data: { id: number; info?: { th?: { name?: string } } }[] }>(page, auth, '/generated-emr-api/product-categories?page=1&perPage=100');
  const catName = (id: number) => cats.data.find((c) => c.id === id)?.info?.th?.name ?? String(id);
  const device = (await api<{ data: Product[] }>(page, auth, `/generated-emr-api/products?page=1&perPage=5&filter[code][equals]=${DEVICE.code}`)).data[0];
  note('Master data', `${DEVICE.code} หมวด ${device.categoryId} ${catName(device.categoryId)} · หมวด 3 = ${catName(3)}`);

  await startClip(page, 'TC-001');
  await soft(`${tc('001')} เลือก Instrument จาก Dropdown`, async () => {
    await markEvidence(clicked(input(page), 'ช่อง Instrument'));
    await snapEvidence(page, 'TC-001 ก่อนกด ช่อง Instrument');
    await clearEvidenceMarks(page);
    await input(page).click();
    await expect(optionsOf(page).first()).toBeVisible({ timeout: 20_000 });
    const first = (await optionsOf(page).first().innerText()).trim();
    expect(first, 'รายการต้องเป็น รหัส - ชื่อ').toMatch(/^\S+ - .+/);
    await markEvidence(expected(listOf(page), 'เปิดเป็น Dropdown รหัส - ชื่อ'));
    await snapEvidence(page, 'TC-001 Dropdown เปิด');
    await clearEvidenceMarks(page);
    await optionsOf(page).first().click();
    await page.waitForTimeout(1_000);
    const value = await shown(page);
    note('TC-001', `เลือก "${first}" → ช่องแสดง "${value}"`);
    expect(first).toContain(value);
    expect(value).not.toBe('');
    await markEvidence(expected(input(page), 'ช่องแสดงชื่อที่เลือก'));
  });
  await clearRow(page);

  await startClip(page, 'TC-002');
  await soft(`${tc('002')} ค้นหา Instrument ด้วยรหัสสินค้า`, async () => {
    const list = await searchIn(page, DEVICE.code);
    const old = list.length;
    note('TC-002', `ค้น ${DEVICE.code} → ${list.join(' | ') || 'ไม่พบผลลัพธ์'}`);
    const found = list.some((t) => t.startsWith(DEVICE.code));
    await markEvidence(filled(input(page), DEVICE.code), found ? expected(optionsOf(page).first()) : actualMark(listOf(page), 'ไม่พบผลลัพธ์'));
    await showCompareTable(page, `ค้น ${DEVICE.code} (อุปกรณ์จริงใน Master data)`, ['ใน Master data (ต้องพบ)', 'จริงใน Dropdown'], [
      { label: DEVICE.code, values: [`${device.info?.th?.name} · หมวด ${device.categoryId} ${catName(device.categoryId)}`, found ? 'พบ' : `ไม่พบ (${old} รายการ)`], same: found },
    ], { side: 'right', top: '180px', width: '760px' });
    await holdForClip(page, 1_800);
    expect(found, `Dropdown ต้องแสดง ${DEVICE.code}`).toBe(true);
  });
  await hideCompareTable(page);
  await clearRow(page);

  await startClip(page, 'TC-003');
  await soft(`${tc('003')} ค้นหา Instrument ด้วยชื่อสินค้า`, async () => {
    const list = await searchIn(page, DEVICE.name);
    note('TC-003', `ค้น ${DEVICE.name} → ${list.join(' | ') || 'ไม่พบผลลัพธ์'}`);
    const found = list.some((t) => t.includes(DEVICE.name));
    await markEvidence(filled(input(page), DEVICE.name), found ? expected(optionsOf(page).first()) : actualMark(listOf(page), 'ไม่พบผลลัพธ์'));
    await showCompareTable(page, `ค้นชื่อ ${DEVICE.name} (อุปกรณ์จริงใน Master data)`, ['ใน Master data (ต้องพบ)', 'จริงใน Dropdown'], [
      { label: DEVICE.code, values: [`${device.info?.th?.name} · หมวด ${device.categoryId} ${catName(device.categoryId)}`, found ? 'พบ' : 'ไม่พบ'], same: found },
    ], { side: 'right', top: '180px', width: '760px' });
    await holdForClip(page, 1_800);
    expect(found, `Dropdown ต้องแสดงสินค้าชื่อ ${DEVICE.name}`).toBe(true);
  });
  await hideCompareTable(page);
  await clearRow(page);

  await startClip(page, 'TC-008');
  await soft(`${tc('008')} ช่องไม่รับข้อความที่ไม่มีใน Master data`, async () => {
    const text = 'ทดสอบไม่มีในระบบ';
    const list = await searchIn(page, text);
    expect(list, 'ต้องไม่มีรายการให้เลือก').toEqual([]);
    await markEvidence(filled(input(page), text), expected(listOf(page), 'ไม่มีรายการให้เลือก'));
    await snapEvidence(page, 'TC-008 ไม่มีรายการ');
    await clearEvidenceMarks(page);
    await input(page).press('Tab');
    await page.waitForTimeout(1_500);
    const left = await shown(page);
    note('TC-008', `ออกจากช่องแล้วช่องแสดง "${left}"`);
    await markEvidence(left ? actualMark(input(page), `ยังแสดง ${left}`) : expected(input(page), 'ข้อความไม่ถูกเก็บ ช่องกลับเป็นว่าง'));
    expect(left, 'ข้อความอิสระต้องไม่ถูกเก็บ').toBe('');
  });
  await clearRow(page);

  await startClip(page, 'TC-009');
  await soft(`${tc('009')} Dropdown ไม่แสดงสินค้าหมวดอื่น`, async () => {
    const list = await searchIn(page, 'med0000005');
    note('TC-009', `ค้น med0000005 → ${list.join(' | ') || 'ไม่พบผลลัพธ์'}`);
    await markEvidence(filled(input(page), 'med0000005'), list.length ? actualMark(optionsOf(page).first(), 'แสดงสินค้าหมวดยา') : expected(listOf(page), 'ไม่แสดงยา'));
    await showCompareTable(page, 'หมวดสินค้าใน Master data ของ SBH Dev', ['ควรเป็น', 'จริงใน Dropdown'], [
      { label: `หมวด 3 ${catName(3)}`, values: ['ไม่แสดง (ไม่ใช่ Instrument)', list.length ? 'แสดง' : 'ไม่แสดง'], same: !list.length },
      { label: `หมวด ${device.categoryId} ${catName(device.categoryId)}`, values: ['แสดง', 'ไม่แสดง (ค้น INS0000001 ไม่พบ)'], same: false },
    ], { side: 'right', top: '180px', width: '760px' });
    await holdForClip(page, 1_800);
    expect(list, 'ต้องไม่แสดงสินค้าหมวดยา').toEqual([]);
  });
  await hideCompareTable(page);
  await clearRow(page);

  await startClip(page, 'TC-004');
  await soft(`${tc('004')} เพิ่ม Instrument มากกว่า 1 รายการ`, async () => {
    await pickExact(page, ITEM1, 0);
    const v1 = await shown(page, 0);
    const add = form(page).getByRole('button', { name: 'Add instrument' });
    await markEvidence(filled(input(page, 0), 'แถวแรก'), { target: add });
    await snapEvidence(page, 'TC-004 ก่อนกด เพิ่มรายการ');
    await clearEvidenceMarks(page);
    await add.click();
    await expect(input(page, 1)).toBeVisible({ timeout: 10_000 });
    await pickExact(page, ITEM2, 1);
    const [a, b] = [await shown(page, 0), await shown(page, 1)];
    note('TC-004', `แถว 1 "${a}" · แถว 2 "${b}"`);
    expect(a, 'ค่าแถวแรกต้องไม่เปลี่ยน').toBe(v1);
    expect(b).not.toBe('');
    expect(b).not.toBe(a);
    await markEvidence(expected(input(page, 0), 'แถวแรกไม่เปลี่ยน'), expected(input(page, 1), 'แถวที่ 2 เลือกจาก Dropdown ได้'));
  });
  await startClip(page, 'gap');
  finish();
});

/** ค้นรหัสแล้วเลือกตัวที่รหัสตรงตัวพิมพ์ */
async function pickExact(page: Page, code: string, n: number) {
  await searchIn(page, code, n);
  await optionsOf(page, n).filter({ hasText: new RegExp(`^\\s*${code} - `) }).first().click();
  await page.waitForTimeout(800);
}

/** ช่องค้น (ICD-10 / ICD-9) ในฟอร์ม → เลือกตัวแรก */
async function pickFirst(page: Page, box: Locator, q: string) {
  await box.scrollIntoViewIfNeeded();
  await box.click();
  await box.fill(q);
  const option = form(page).getByRole('option').filter({ visible: true }).first();
  await expect(option).toBeVisible({ timeout: 20_000 });
  await option.click();
  await page.waitForTimeout(600);
}

test('B: บันทึก Post-operative note → เอกสาร → การเงิน', meta('@SBH-1594-B', '005', '006', '007'), async ({ page }) => {
  test.setTimeout(900_000);
  const { note, soft, finish } = makeRunner(page);
  const s = readState();
  await page.goto('/cortex/apps');
  await gotoCashierAccount(page, s.hn!, s.vn!);
  await page.waitForTimeout(4_000);
  // เฉพาะแถวค่าใช้จ่าย (มี [รหัส]) — ตารางสิทธิอยู่หน้าเดียวกัน
  const chargeRows = main(page).locator('tbody tr').filter({ visible: true, hasText: /\[[^\]]+\]/ });
  const chargesOf = async () => (await chargeRows.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  const before = await chargesOf();
  note('การเงินก่อนบันทึก', `${before.length} รายการ: ${before.join(' ‖ ').slice(0, 600)}`);
  await openPostOp(page, s.hn!, s.opA!);
  const writes: string[] = [];
  let refused = '';
  page.on('response', (r) => { if (r.request().method() !== 'GET' && /ehrbase|composition|contribution/.test(r.url())) { writes.push(`${r.request().method()} ${r.status()} ${new URL(r.url()).pathname}`); if (r.status() >= 400) r.text().then((x) => { refused = x; }, () => undefined); } });

  await startClip(page, 'TC-005');
  await soft(`${tc('005')} บันทึกแล้ว Instrument ยังแสดงครบเมื่อเปิดใหม่`, async () => {
    await pickExact(page, ITEM1, 0);
    await form(page).getByRole('button', { name: 'Add instrument' }).click();
    await pickExact(page, ITEM2, 1);
    await markEvidence(filled(input(page, 0)), filled(input(page, 1)));
    await snapEvidence(page, 'TC-005 เลือก 2 รายการ');
    await clearEvidenceMarks(page);
    await pickFirst(page, form(page).getByPlaceholder('Search ICD10').first(), 'M545');
    await pickFirst(page, form(page).getByPlaceholder('Search ICD10').first(), 'M545');
    await pickFirst(page, form(page).getByPlaceholder('Search ICD9CM').first(), 'EXCISION OF SKIN');
    await form(page).locator('input[type="date"]').first().fill('2026-12-24');
    await form(page).locator('[data-path$="/time_started"] input').first().fill('09:00');
    await form(page).locator('[data-path$="/time_ended"] input').first().fill('10:00');
    await saveButton(page).scrollIntoViewIfNeeded();
    const surgeon = form(page).locator('[data-path$="/participant:0/participant_name"]');
    const nurse = form(page).locator('[data-path$="/participant:1/participant_name"]');
    note('TC-005 ช่องบังคับ', `Surgeon "${await surgeon.locator('input').inputValue()}" disabled=${await surgeon.locator('input').isDisabled()} · Surgical Nurse "${await nurse.locator('input').inputValue()}" disabled=${await nurse.locator('input').isDisabled()}`);
    await markEvidence(clicked(saveButton(page)));
    await snapEvidence(page, 'TC-005 ก่อนกด Save');
    await clearEvidenceMarks(page);
    writes.length = 0;
    await saveButton(page).click();
    const notice = page.locator('.ant-message-notice-content, .ant-notification-notice').first();
    const got = await notice.waitFor({ timeout: 15_000 }).then(async () => (await notice.innerText()).replace(/\s+/g, ' '), () => '');
    if (got) {
      await notice.hover({ timeout: 2_000 }).catch(() => undefined);
      await markEvidence(actualMark(notice, 'บันทึกไม่สำเร็จ')).catch(() => undefined);
      await snapEvidence(page, 'TC-005 หลังกด Save');
      await clearEvidenceMarks(page);
    }
    await page.waitForTimeout(1_500);
    const saved = writes.some((w) => /(contribution|composition)/.test(w) && !/transform/.test(w) && / 20\d /.test(w));
    note('TC-005 หลังกด Save', `แจ้งเตือน "${got || 'ไม่มี'}" · คำสั่ง ${writes.join(' | ') || 'ไม่มี'}`);
    if (!saved) {
      const parts = [...new Set([...refused.matchAll(/procedure_general_v\d\/operation:0\/method:\d/g)].map((m) => m[0]))];
      note('TC-005 เซิร์ฟเวอร์ปฏิเสธ', parts.join(' · ') || refused.slice(0, 400));
      await showCompareTable(page, 'คำตอบของเซิร์ฟเวอร์ตอนกด Save (400 Could not consume Parts)', ['ช่องที่ฟอร์มส่ง (ต้องรับ)', 'เซิร์ฟเวอร์ตอบจริง'],
        [ITEM1, ITEM2].map((item, i) => ({ label: `Instrument ${i + 1} (${item})`, values: [parts[i] ?? '-', parts[i] ? 'ปฏิเสธ' : '-'], same: false })), { side: 'right', top: '560px', width: '900px' });
      await holdForClip(page, 2_500);
      await snapEvidence(page, 'TC-005 คำตอบเซิร์ฟเวอร์');
      await hideCompareTable(page);
    }
    await openPostOp(page, s.hn!, s.opA!);
    const again = [await shown(page, 0), (await input(page, 1).count()) ? await shown(page, 1) : ''];
    note('TC-005 เปิดใหม่', `แถว 1 "${again[0]}" · แถว 2 "${again[1]}"`);
    await markEvidence(again[0] ? expected(input(page, 0)) : actualMark(input(page, 0), 'เปิดใหม่แล้วว่าง'));
    expect(saved, 'ต้องบันทึก Post-operative note สำเร็จ').toBe(true);
    expect(again.every(Boolean), 'เปิดใหม่ต้องแสดงครบ 2 รายการ').toBe(true);
  });

  await startClip(page, 'TC-006');
  await soft(`${tc('006')} แสดง Instrument ในเอกสารหลังผ่าตัด`, async () => {
    const print = main(page).getByRole('button', { name: /(^|\s)Print$/ });
    await print.scrollIntoViewIfNeeded();
    const disabled = await print.isDisabled();
    note('TC-006', `ปุ่ม Print ${disabled ? 'กดไม่ได้ (ยังไม่มีเอกสารที่บันทึก)' : 'กดได้'}`);
    await markEvidence(disabled ? actualMark(print, 'กดไม่ได้ ไม่มีเอกสารที่บันทึก') : clicked(print));
    expect(disabled, 'ต้องพิมพ์เอกสารได้').toBe(false);
  });

  await startClip(page, 'gap1');
  await gotoCashierAccount(page, s.hn!, s.vn!);
  await page.waitForTimeout(4_000);
  await startClip(page, 'TC-007');
  await soft(`${tc('007')} แสดง Instrument เป็นรายการที่การเงิน`, async () => {
    const after = await chargesOf();
    const hit = (code: string, name: RegExp) => after.some((x) => x.includes(`[${code}]`) || name.test(x));
    const [h1, h2] = [hit(ITEM1, /deferiprone/i), hit(ITEM2, /clindamycin/i)];
    const has = h1 && h2;
    note('การเงินหลังบันทึก', `${after.length} รายการ: ${after.join(' ‖ ').slice(0, 600)}`);
    await showCompareTable(page, `รายการค่าใช้จ่ายของ Visit (ก่อนบันทึก ${before.length} รายการ · หลังบันทึก ${after.length} รายการ)`, ['ต้องเป็น', 'จริง'], [
      { label: `${ITEM1} deferiprone`, values: ['มี 1 รายการ', h1 ? 'มี' : 'ไม่มี'], same: h1 },
      { label: `${ITEM2} clindamycin`, values: ['มี 1 รายการ', h2 ? 'มี' : 'ไม่มี'], same: h2 },
    ], { side: 'bottom' });
    await holdForClip(page, 1_800);
    await markEvidence(has ? expected(chargeRows.filter({ hasText: /med0000007|deferiprone/i }).first()) : actualMark(chargeRows.first(), 'มีแค่รายการจาก OR Charge'));
    expect(has, 'การเงินต้องมีรายการ Instrument ที่เลือก').toBe(true);
  });
  await hideCompareTable(page);
  await startClip(page, 'gap2');
  finish();
});

test('C: Instrument จาก OR Charge เติมในช่อง Dropdown', meta('@SBH-1594-C', '010'), async ({ page }) => {
  test.setTimeout(600_000);
  const { note, soft, finish } = makeRunner(page);
  const s = readState();
  const NAME = 'COLOSTOMY BAG NO. 2';
  await page.goto('/cortex/apps');
  await openTab(page, s.hn!, s.opB!, 'orCharges');
  await main(page).getByRole('tab', { name: 'OR Charge', exact: true }).click();
  await page.waitForTimeout(3_000);
  await startClip(page, 'TC-010');
  await soft(`${tc('010')} Instrument จาก OR Charge แสดงในช่อง`, async () => {
    const charge = main(page).locator('tbody tr').filter({ hasText: NAME }).first();
    if (!(await charge.count())) {
      await main(page).getByRole('button', { name: 'Add charge' }).click();
      const dialog = page.getByRole('dialog', { name: 'Add OR charge' });
      const item = dialog.locator('tbody tr').filter({ hasText: NAME }).first();
      await expect(item).toBeVisible({ timeout: 20_000 });
      await item.locator('button').last().click();
      await expect(dialog.getByText('เลือกแล้ว 1 รายการ')).toBeVisible();
      const ok = dialog.getByRole('button', { name: 'ตกลง' });
      await markEvidence(filled(item, 'จำนวน 1'), clicked(ok));
      await snapEvidence(page, 'TC-010 ก่อนกด ตกลง');
      await clearEvidenceMarks(page);
      await ok.click();
    }
    await expect(charge, 'OR Charge ต้องมีรายการที่เพิ่ม').toBeVisible({ timeout: 30_000 });
    note('OR Charge', (await charge.innerText()).replace(/\s+/g, ' '));
    await holdForClip(page);
    await markEvidence(filled(charge, 'เพิ่มใน OR Charge แล้ว'));
    await snapEvidence(page, 'TC-010 รายการใน OR Charge');
    await clearEvidenceMarks(page);
    await openPostOp(page, s.hn!, s.opB!);
    const value = await shown(page);
    note('TC-010', `ช่อง Instrument แสดง "${value}"`);
    await markEvidence(value === NAME ? expected(input(page), 'ดึงมาจาก OR Charge') : actualMark(input(page), value ? `แสดง ${value}` : 'ว่าง ไม่ดึงจาก OR Charge'));
    expect(value, 'ช่อง Instrument ต้องแสดงรายการจาก OR Charge').toBe(NAME);
  });
  await startClip(page, 'gap');
  finish();
});

test('D: เอกสารเก่าแบบ Free text (อ่านอย่างเดียว)', meta('@SBH-1594-D', '012'), async ({ page }) => {
  test.setTimeout(600_000);
  const { note, soft, finish } = makeRunner(page);
  const auth = trackAuthorization(page);
  const OLD = { hn: '6903449', op: 'OR-69-000010', uid: '2f2ec0c0-43bd-45da-b67a-ece9bf0eb0ae::local.ehrbase.org::4', ehr: 'd1f3690b-4001-4090-8cd6-be945df6a40a' };
  await page.goto('/cortex/apps');
  await openPostOp(page, OLD.hn, OLD.op);
  await startClip(page, 'TC-012');
  await soft(`${tc('012')} ค่า Free text เดิมยังแสดงครบ`, async () => {
    const doc = await api<Record<string, string>>(page, auth, `/ehrbase/rest/openehr/v1/ehr/${OLD.ehr}/composition/${OLD.uid}?format=FLAT`);
    const saved = Object.entries(doc).filter(([k]) => /\/method:\d+$/.test(k)).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);
    const at = Object.entries(doc).find(([k]) => k.endsWith('/context/start_time'))?.[1] ?? '-';
    const screen = await Promise.all(saved.map((_, i) => shown(page, i)));
    note('TC-012', `บันทึก ${at} · ในเอกสาร ${saved.join(' | ')} · บนจอ ${screen.join(' | ')}`);
    await markEvidence(...saved.map((_, i) => expected(input(page, i), 'ข้อความเดิมยังแสดง')));
    await showCompareTable(page, `เอกสารที่บันทึก ${at.slice(0, 10)}`, ['ในเอกสารเดิม', 'บนหน้าจอ'], saved.map((v, i) => ({ label: `Instrument ${i + 1}`, values: [v, screen[i]], same: v === screen[i] })), { side: 'right', top: '180px', width: '760px' });
    await holdForClip(page, 1_800);
    expect(new Date(at) < new Date('2026-09-14'), 'ต้องเป็นเอกสารก่อนแก้ไข').toBe(true);
    expect(saved.length).toBeGreaterThan(0);
    expect(screen).toEqual(saved);
  });
  await startClip(page, 'gap');
  finish();
});
