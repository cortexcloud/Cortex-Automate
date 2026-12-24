import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { expect, test } from '../../../mock-data/fixtures';
import { dayFromNow, openCreatePanel, thaiDate } from '../../../mock-data/station-apt';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-4657 [ACT-002][นัดหมาย] ตะกร้า Order สำหรับนัดหมาย ไม่แสดงหน่วย / ประเภท / ความเร่งด่วน
// EXE SBH-5335 → HPY SBH-5337 (TC-001–004 = SBH-5344–5347) · EDG SBH-5338 (TC-005 = SBH-5348)
// ตัวแก้: SBH-4703 (จำนวน + หน่วย) · NUH-4829 (ประเภท + ความเร่งด่วน) — ตรวจแล้วอยู่ใน SBH Dev index-CXtwekIS.js (22 ธ.ค. 2026)
// ไม่เขียนข้อมูล: ทุก TC จบที่ตะกร้า ไม่กด ยืนยัน / Submit (Order บันทึกเมื่อสร้างนัดเท่านั้น) → ใช้ผู้ป่วย AUTO เดิมของ SBH-1547
// รัน: npx playwright test -c playwright.sbh-dev.config.ts SBH-4657 --headed --project=chrome --no-deps --output=<scratchpad>
//   ผู้ป่วยรายอื่น: SBH4657_HN=<HN>

const HN = process.env.SBH4657_HN ?? '6950084';
const WOUND = { code: 'ACT0004950', name: 'การทำแผลแห้ง / แผลเย็บ', price: '150' };
const ECG = { code: 'ACT0005224', name: 'ECG (Electrocardiography)', price: '180' };
const COLUMNS = ['จำนวน', 'หน่วย', 'ประเภท', 'ความเร่งด่วน'] as const;
type Column = (typeof COLUMNS)[number];
type Values = Record<Column, string>;

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const cartDialog = (page: Page) => page.getByRole('dialog').filter({ hasText: 'Order สำหรับนัดหมาย' });
/** ช่องของฟอร์มสั่งหัตถการ (ตามชื่อช่องตรงตัว) */
const field = (dialog: Locator, label: string) =>
  dialog.locator('.ant-form-item').filter({ has: dialog.page().locator(`label:text-is("${label}")`) }).filter({ visible: true }).first();
/** ตัวช่องค่า (ไม่รวมชื่อช่อง) — ไว้ตีกรอบไม่ให้เส้นทับชื่อช่อง */
const control = (dialog: Locator, label: string) => field(dialog, label).locator('.ant-form-item-control-input').first();
const cartRow = (dialog: Locator, name: string) => dialog.locator('tbody tr').filter({ hasText: name }).first();

/** กด "เพิ่ม Order" → หน้าต่าง Order สำหรับนัดหมาย (ตะกร้าต้องว่าง) */
async function openCart(page: Page): Promise<Locator> {
  const button = page.getByRole('main').getByRole('button', { name: /เพิ่ม Order/ });
  await markEvidence(clicked(button));
  await clearEvidenceMarks(page);
  await button.click();
  const dialog = cartDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('tbody tr').filter({ hasText: /การทำแผล|ECG/ }), 'ตะกร้าต้องว่างก่อนเริ่ม TC').toHaveCount(0);
  return dialog;
}

/** นำทุกรายการออกจากตะกร้า แล้วปิดหน้าต่างด้วย X (ปิดด้วย X อย่างเดียว รายการยังค้างเมื่อเปิดใหม่ — SBH Dev 22 ธ.ค. 2026) */
async function closeCart(page: Page) {
  const dialog = cartDialog(page);
  if (!(await dialog.isVisible())) return;
  const remove = dialog.getByRole('button', { name: 'นำออก' });
  for (let left = await remove.count(); left > 0; left--) {
    await remove.first().click();
    await expect(remove).toHaveCount(left - 1);
  }
  await dialog.getByRole('button', { name: /^(close|ปิด)$/i }).first().click();
  await expect(dialog).toBeHidden();
}

/** ค้นหาและเลือกหัตถการ → ฟอร์มสั่ง */
async function pick(page: Page, dialog: Locator, item: { code: string; name: string }) {
  const box = dialog.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
  await box.click();
  await page.keyboard.type(item.code, { delay: 40 });
  const option = options(page).filter({ hasText: new RegExp(escapeRe(item.code)) }).first();
  await expect(option, `ค้นหา ${item.code} ต้องเจอรายการ`).toBeVisible({ timeout: 30_000 });
  await option.click();
  await expect(field(dialog, 'จำนวน')).toBeVisible({ timeout: 20_000 });
  await expect(field(dialog, 'หน่วย')).toContainText(/ครั้ง/, { timeout: 20_000 });
}

/** ราคาต่อหน่วยว่าง (บั๊กแยก SBH-4656) → กรอกตาม TC · คืน true เมื่อกรอกเอง */
async function fillPriceIfEmpty(dialog: Locator, price: string): Promise<boolean> {
  const input = field(dialog, 'ราคาต่อหน่วย').locator('input').first();
  await expect(input).not.toHaveValue('', { timeout: 5_000 }).catch(() => undefined);
  if ((await input.inputValue()).trim()) return false;
  await input.fill(price);
  return true;
}

const typeOption = (dialog: Locator, name: string) => field(dialog, 'ประเภท').getByText(name, { exact: true });
/** ปุ่ม วันนี้ / วันอื่น ที่เลือกอยู่ (segmented / radio button ของ antd) */
async function selectedType(dialog: Locator): Promise<string> {
  return norm(await field(dialog, 'ประเภท').locator('.ant-segmented-item-selected, .ant-radio-button-wrapper-checked, .ant-radio-wrapper-checked').first().innerText());
}
async function chooseType(dialog: Locator, name: string) {
  if ((await selectedType(dialog)) !== name) await typeOption(dialog, name).click();
  await expect.poll(() => selectedType(dialog)).toBe(name);
}

const selectText = async (item: Locator) => norm(await item.locator('.ant-select').first().innerText());
async function chooseUrgency(page: Page, dialog: Locator, name: string) {
  const item = field(dialog, 'ความเร่งด่วน');
  if ((await selectText(item)) === name) return;
  await item.locator('.ant-select').click();
  await options(page).filter({ hasText: new RegExp(`^${escapeRe(name)}$`) }).first().click();
  await expect.poll(() => selectText(item)).toBe(name);
}
/** ตัวเลือกความเร่งด่วนทั้งหมดของรายการที่เลือกอยู่ */
async function urgencyOptions(page: Page, dialog: Locator): Promise<string[]> {
  await field(dialog, 'ความเร่งด่วน').locator('.ant-select').click();
  await expect(options(page).first()).toBeVisible();
  const names = (await options(page).allInnerTexts()).map(norm);
  await page.keyboard.press('Escape');
  await expect(options(page)).toHaveCount(0);
  return names;
}

/** ค่าที่เลือกอยู่ในฟอร์ม (อ่านก่อนกดเพิ่มลงตะกร้า) */
async function readForm(dialog: Locator): Promise<Values> {
  return {
    จำนวน: (await field(dialog, 'จำนวน').locator('input').first().inputValue()).trim(),
    หน่วย: await selectText(field(dialog, 'หน่วย')),
    ประเภท: await selectedType(dialog),
    ความเร่งด่วน: await selectText(field(dialog, 'ความเร่งด่วน')),
  };
}

/** ช่องของแถวในตะกร้าตามหัวคอลัมน์ */
async function cell(dialog: Locator, name: string, column: Column): Promise<Locator> {
  const row = cartRow(dialog, name);
  const table = row.locator('xpath=ancestor::table[1]');
  const heads = (await table.locator('thead th').allInnerTexts()).map(norm);
  const index = heads.indexOf(column);
  expect(index, `ตะกร้าต้องมีคอลัมน์ ${column} (หัวตาราง: ${heads.join(' | ')})`).toBeGreaterThanOrEqual(0);
  expect(await row.locator('td').count(), 'จำนวนช่องของแถวต้องเท่าหัวตาราง').toBe(heads.length);
  return row.locator('td').nth(index);
}
async function readRow(dialog: Locator, name: string): Promise<Values> {
  const out = {} as Values;
  for (const c of COLUMNS) out[c] = norm(await (await cell(dialog, name, c)).innerText());
  return out;
}

async function addToCart(page: Page, dialog: Locator, name: string) {
  await dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
  await expect(cartRow(dialog, name), `${name} ต้องเข้าตะกร้า`).toBeVisible({ timeout: 20_000 });
  await expect(dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ })).toBeHidden();
  await page.mouse.move(960, 1000);
}

test(`SBH-4657 ตะกร้า Order สำหรับนัดหมายแสดงจำนวน / หน่วย / ประเภท / ความเร่งด่วนของหัตถการ (${SYSTEM})`, { tag: ['@SBH-4657', '@SBH-5344', '@SBH-5345', '@SBH-5346', '@SBH-5347', '@SBH-5348'] }, async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev (22 ธ.ค. 2026) — SBH Prod ต้องถามก่อน');
  test.setTimeout(12 * 60_000);
  const { note, soft, finish } = makeRunner(page);
  // ยืนยันว่าไม่ได้สร้างนัด / Order: จด mutation ที่ส่งระหว่างเทส
  const writes: string[] = [];
  page.on('request', (r) => {
    const op = (r.postData() ?? '').match(/mutation\s+(\w+)/)?.[1];
    if (op) writes.push(op);
    else if (/^(PUT|PATCH|DELETE)$/.test(r.method())) writes.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  const date = dayFromNow(7);
  await openCreatePanel(page, HN, 'นัดทำหัตถการ', date);
  const slot = page.getByRole('main').locator('.ant-radio-wrapper').filter({ hasText: /\d\d:\d\d - \d\d:\d\d/ }).filter({ visible: true });
  if (!(await slot.filter({ has: page.locator('.ant-radio-checked') }).count())) await slot.filter({ hasNot: page.locator('.ant-radio-disabled') }).first().click();
  const app = await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /assets\/index-/.test(s))?.split('/').pop() ?? '-');
  note('ข้อมูล', `HN ${HN} · แผงสร้างนัด นัดทำหัตถการ วันที่ ${thaiDate(date)} · ไฟล์แอป ${app}`);

  /** TC-001–004: ทำแผล 1 รายการ แล้วตรวจคอลัมน์เดียว */
  const single = async (tc: string, issue: string, column: Column, want: string, bad: string, set: (dialog: Locator) => Promise<void>) => {
    await startClip(page, `TC-${tc}`);
    await soft(`TC-${tc} (${issue}) คอลัมน์ ${column} ของหัตถการในตะกร้า`, async () => {
      const dialog = await openCart(page);
      await pick(page, dialog, WOUND);
      await set(dialog);
      const priceFilled = await fillPriceIfEmpty(dialog, WOUND.price);
      const form = await readForm(dialog);
      note(`TC-${tc} ฟอร์ม`, `${JSON.stringify(form)}${priceFilled ? ` · ราคาว่าง กรอก ${WOUND.price} (SBH-4656)` : ''}`);
      expect(form[column], `ฟอร์มต้องเลือก ${column} = ${want} ก่อนเพิ่มลงตะกร้า`).toBe(want);
      // หน่วยเป็นช่องที่ระบบล็อกตามรายการ → กรอบไม่มีป้าย "กรอก"
      await markEvidence(column === 'หน่วย' ? control(dialog, column) : filled(control(dialog, column), `${column} = ${want}`), clicked(dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ })));
      await snapEvidence(page, `ก่อนกด — TC-${tc} ฟอร์ม`);
      await clearEvidenceMarks(page);
      await addToCart(page, dialog, WOUND.name);
      const row = await readRow(dialog, WOUND.name);
      note(`TC-${tc} แถวในตะกร้า`, JSON.stringify(row));
      fs.writeFileSync(test.info().outputPath(`cart-${tc}.html`), await dialog.evaluate((el) => el.outerHTML));
      const ok = row[column] === want;
      await showCompareTable(page, `TC-${tc} คอลัมน์ ${column}`, ['ค่าในฟอร์มก่อนเพิ่ม', 'ค่าในตะกร้า'], [{ label: column, values: [form[column], row[column] || '(ว่าง)'], same: ok }], { side: 'bottom' });
      await markEvidence(expected(await cell(dialog, WOUND.name, column), ok ? `${column} = ${want}` : `${want} · จริง: ${row[column] || '(ว่าง)'}`));
      expect(row[column], `คอลัมน์ ${column} ต้องตรงกับฟอร์ม`).toBe(want);
      expect(row[column]).not.toBe(bad);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);
    await startClip(page, 'gap');
    await closeCart(page);
  };

  await single('001', 'SBH-5344', 'หน่วย', 'ครั้ง/ต่อวัน', '-', async () => undefined);
  await single('002', 'SBH-5345', 'จำนวน', '2', '1', async (dialog) => {
    const input = field(dialog, 'จำนวน').locator('input').first();
    await expect(input, 'จำนวนตั้งต้นของฟอร์ม').toHaveValue('1');
    await input.fill('2');
    await input.press('Tab');
  });
  await single('003', 'SBH-5346', 'ประเภท', 'วันอื่น', '', async (dialog) => {
    note('TC-003 ประเภทตั้งต้น', await selectedType(dialog));
    await chooseType(dialog, 'วันอื่น');
  });
  await single('004', 'SBH-5347', 'ความเร่งด่วน', 'Routine', '', async (dialog) => {
    note('TC-004 ความเร่งด่วนตั้งต้น', await selectText(field(dialog, 'ความเร่งด่วน')));
    await chooseUrgency(page, dialog, 'Routine');
  });

  await startClip(page, 'TC-005');
  await soft('TC-005 (SBH-5348) หัตถการ 2 รายการ แต่ละแถวแสดงค่าของตัวเอง', async () => {
    const dialog = await openCart(page);
    const forms: Record<string, Values> = {};
    for (const item of [WOUND, ECG]) {
      await pick(page, dialog, item);
      if (item === WOUND) {
        const input = field(dialog, 'จำนวน').locator('input').first();
        await input.fill('2');
        await input.press('Tab');
        await chooseUrgency(page, dialog, 'Routine');
      } else {
        const names = await urgencyOptions(page, dialog);
        note('TC-005 ความเร่งด่วนที่เลือกได้ของ ECG', names.join(' / '));
        const other = names.find((n) => n !== 'Routine');
        if (other) await chooseUrgency(page, dialog, other);
        else note('TC-005 ข้อสังเกต', 'ECG เลือกความเร่งด่วนอื่นไม่ได้ ใช้ Routine');
      }
      await chooseType(dialog, 'วันอื่น');
      await fillPriceIfEmpty(dialog, item.price);
      const form = await readForm(dialog);
      forms[item.name] = form;
      note(`TC-005 ฟอร์ม ${item.code}`, JSON.stringify(form));
      await markEvidence(filled(control(dialog, 'จำนวน'), form.จำนวน), filled(control(dialog, 'ความเร่งด่วน'), form.ความเร่งด่วน), clicked(dialog.getByRole('button', { name: /เพิ่มลงตะกร้า/ })));
      await snapEvidence(page, `ก่อนกด — TC-005 ${item.code}`);
      await clearEvidenceMarks(page);
      await addToCart(page, dialog, item.name);
    }
    expect(forms[WOUND.name], 'ฟอร์มทำแผลต้องได้ค่าตาม Test Step').toEqual({ จำนวน: '2', หน่วย: 'ครั้ง/ต่อวัน', ประเภท: 'วันอื่น', ความเร่งด่วน: 'Routine' });
    expect(forms[ECG.name], 'ฟอร์ม ECG ต้องได้ค่าตาม Test Step').toMatchObject({ จำนวน: '1', หน่วย: 'ครั้ง', ประเภท: 'วันอื่น' });
    const rows: CompareRow[] = [];
    for (const item of [WOUND, ECG]) {
      const actual = await readRow(dialog, item.name);
      note(`TC-005 แถว ${item.code}`, JSON.stringify(actual));
      const want = forms[item.name];
      rows.push({ label: item.code, values: [COLUMNS.map((c) => want[c]).join(' · '), COLUMNS.map((c) => actual[c] || '(ว่าง)').join(' · ')], same: COLUMNS.every((c) => actual[c] === want[c]) });
    }
    fs.writeFileSync(test.info().outputPath('cart-005.html'), await dialog.evaluate((el) => el.outerHTML));
    await showCompareTable(page, 'TC-005 จำนวน · หน่วย · ประเภท · ความเร่งด่วน', ['ค่าในฟอร์มก่อนเพิ่ม', 'ค่าในตะกร้า'], rows, { side: 'bottom' });
    // แถวชิดกัน ป้ายของแถวล่างจะทับแถวบน → กรอบไม่มีป้าย (คำอธิบายอยู่ในตารางเทียบ)
    await markEvidence(cartRow(dialog, WOUND.name), cartRow(dialog, ECG.name));
    expect(rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values.join(' ≠ ')}`)).toEqual([]);
  });
  await hideCompareTable(page);
  await clearEvidenceMarks(page);
  await startClip(page, 'gap');
  await closeCart(page);

  note('คำสั่งเขียนข้อมูลระหว่างเทส', [...new Set(writes)].join(', ') || 'ไม่มี');
  expect(writes.filter((w) => /Appointment|Order/i.test(w)), 'ต้องไม่สร้างนัด / Order').toEqual([]);
  finish();
});
