import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { addDrugsToCart, createWalkInVisit, openEmrCpoe, signAllOrders, useExistingOrderLayout } from '../helpers/functions/opd-order-prep';
import { gotoList, openOrderOf, openRx, submitCreate } from '../helpers/functions/pharmacy-workarea';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../helpers/functions/reception';
import { newTestPatient } from '../helpers/functions/test-data';
import { gotoPharmacy } from './bizsim-opd';
import { expect, test } from './fixtures';
import { recordMockPatient, scheduleWalkInRequest, SYSTEM } from './uat-er';

// สำรวจ SBH-4573 (Icon เอกสาร จ2) บน SBH Dev — ลบเมื่อเขียน spec จริงเสร็จ
// ผู้ป่วย UAT ราย A (ผู้ใช้อนุญาต 20 ธ.ค. "สร้างผู้ป่วย UAT ใหม่") จดใน .cache/4573/state.json — ใช้ต่อใน spec จริง
// @EXP4573-ORDER: สร้างราย A (ถ้ายังไม่มี) → ใส่ MED0000247 + MED0000619 ลงตะกร้า (ไม่ส่งคำสั่ง) → dump Icon มุมมองไม่ขยาย / ขยาย → กด Icon
// รัน: npx playwright test -c playwright.sbh-dev.mock.config.ts _explore-4573 --headed --no-deps --project=chrome --grep "@EXP4573-ORDER" --output <scratch>

const DIR = path.join(__dirname, '..', '.cache', '4573');
const STATE = path.join(DIR, 'state.json');
type Who = { hn: string; vn: string; en: string; name?: string };
const load = (): Record<string, Who> => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const save = (s: Record<string, Who>) => { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(s, null, 1)); };
const icons = (page: Page) => page.getByRole('main').getByRole('button', { name: /^(เอกสารประกอบยา|Medication document) \(\d+\)$/ });

async function dump(page: Page, tag: string) {
  const list = icons(page);
  const n = await list.count();
  const info: string[] = [];
  for (let i = 0; i < n; i++) {
    const b = list.nth(i);
    const label = await b.getAttribute('aria-label');
    const row = await b.evaluate((el) => {
      const tr = el.closest('tr');
      const td = el.closest('td');
      const ths = tr?.closest('table')?.querySelectorAll('thead th') ?? [];
      const idx = td ? Array.from(tr!.children).indexOf(td) : -1;
      return { row: (tr?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 200), col: idx >= 0 ? (ths[idx]?.textContent ?? '').trim() : '', cls: el.className };
    });
    info.push(`[${i}] ${label} · คอลัมน์ "${row.col}" · แถว: ${row.row} · class ${row.cls}`);
  }
  console.log(`  ${tag}: Icon ${n} อัน\n    ${info.join('\n    ')}`);
  fs.writeFileSync(path.join(DIR, `exp-${tag}.html`), await page.getByRole('main').innerHTML());
  await page.screenshot({ path: path.join(DIR, `exp-${tag}.png`) });
}

test('@EXP4573-ORDER สำรวจ Icon จ2 หน้า Order', async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'SBH Dev เท่านั้น');
  test.setTimeout(30 * 60_000);
  await useExistingOrderLayout(page);
  const s = load();
  if (!s.A) {
    const patient = newTestPatient('Mc4573');
    await gotoReception(page);
    await page.getByRole('main').waitFor();
    await fillNewPatientForm(page, patient);
    const hn = await saveNewPatient(page);
    if (await expectPatientInfo(page)) await openNewVisitPanel(page);
    const v = await createWalkInVisit(page);
    recordMockPatient('SBH-4573 A (ชุดหลัก OPD)', patient, { hn, ...v }, 'SBH-4573 Icon จ2 · Visit เปิดไว้');
    const r = await scheduleWalkInRequest(page, hn);
    console.log(`  A HN ${hn} · ${v.vn} · ${v.en} · ลงตาราง ${r.doctor} ${r.slot}`);
    s.A = { hn, ...v, name: `${patient.firstName} ${patient.familyName}` };
    save(s);
  }
  const w = s.A;
  await openEmrCpoe(page, w);
  if (!process.env.SKIP_ADD) await addDrugsToCart(page, [{ code: 'MED0000247', qty: '1' }, { code: 'MED0000619', qty: '10' }]);
  await page.waitForTimeout(3_000);
  await dump(page, 'order-compact');
  const sw = page.getByRole('main').getByText('ขยาย', { exact: true }).locator('xpath=following::button[@role="switch"][1]').first();
  console.log('  สวิตช์ขยาย aria-checked =', await sw.getAttribute('aria-checked').catch(() => 'ไม่เจอ'));
  if ((await sw.count()) && (await sw.getAttribute('aria-checked')) !== 'true') {
    await sw.click();
    await page.waitForTimeout(3_000);
    await dump(page, 'order-expanded');
    await sw.click();
    await page.waitForTimeout(3_000);
  }
  const first = icons(page).first();
  const net: string[] = [];
  let watching = false;
  page.on('response', (r) => { if (watching && !/\.(js|css|woff2?|svg|png)(\?|$)/.test(r.url())) net.push(`${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 220)}`); });
  if (await first.count()) {
    watching = true;
    await first.hover();
    await page.waitForTimeout(1_000);
    console.log('  tooltip:', (await page.locator('.ant-tooltip:visible').allInnerTexts()).join(' | '));
    await first.click();
    await page.waitForTimeout(15_000);
    console.log('  request หลังกด Icon:\n    ' + net.join('\n    '));
    const btns = await page.locator('.ant-modal:visible').getByRole('button').allInnerTexts();
    console.log('  ปุ่มในหน้าต่าง:', JSON.stringify(btns));
    const opened = page.locator('.ant-modal:visible, .ant-drawer:visible, .ant-popover:visible, .ant-dropdown:visible');
    console.log('  หลังกด Icon:', (await opened.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 400)).join(' || ') || '(ไม่เจอ modal/drawer/popover)');
    console.log('  แท็บ / หน้าต่างใหม่:', page.context().pages().length);
    await page.screenshot({ path: path.join(DIR, 'exp-order-click.png') });
    fs.writeFileSync(path.join(DIR, 'exp-order-click.html'), await page.locator('body').innerHTML());
  }
  expect(true).toBe(true);
});

/** กด Icon แรกบนหน้า แล้วจดสิ่งที่เปิด (หน้าต่าง / Left Panel / URL) */
async function clickIcon(page: Page, tag: string) {
  const first = icons(page).first();
  if (!(await first.count())) return console.log(`  ${tag}: ไม่มี Icon ให้กด`);
  await first.hover();
  await page.waitForTimeout(1_000);
  console.log(`  ${tag} tooltip:`, (await page.locator('.ant-tooltip:visible').allInnerTexts()).join(' | '));
  const url0 = page.url();
  await first.click();
  await page.waitForTimeout(6_000);
  console.log(`  ${tag} URL ก่อน → หลัง: ${url0.replace(/^https?:\/\/[^/]+/, '')} → ${page.url().replace(/^https?:\/\/[^/]+/, '')}`);
  const opened = page.locator('.ant-modal:visible, .ant-drawer:visible');
  console.log(`  ${tag} หน้าต่าง:`, (await opened.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 300)).join(' || ') || '-');
  const dock = page.locator('[data-testid="patient-dockview-tab"]');
  console.log(`  ${tag} แท็บ dockview:`, JSON.stringify(await dock.allInnerTexts()));
  await page.screenshot({ path: path.join(DIR, `exp-${tag}-click.png`) });
  fs.writeFileSync(path.join(DIR, `exp-${tag}-click.html`), await page.locator('body').innerHTML());
}

test('@EXP4573-PHA สำรวจ Icon จ2 หน้าเภสัช (ผู้ป่วย X)', async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'SBH Dev เท่านั้น');
  test.setTimeout(40 * 60_000);
  await useExistingOrderLayout(page);
  const s = load();
  if (!s.X) {
    const patient = newTestPatient('Mc4573X');
    await gotoReception(page);
    await page.getByRole('main').waitFor();
    await fillNewPatientForm(page, patient);
    const hn = await saveNewPatient(page);
    if (await expectPatientInfo(page)) await openNewVisitPanel(page);
    const v = await createWalkInVisit(page);
    recordMockPatient('SBH-4573 X (สำรวจห้องยา)', patient, { hn, ...v }, 'SBH-4573 สำรวจหน้าเภสัช · Visit เปิดไว้');
    await scheduleWalkInRequest(page, hn);
    s.X = { hn, ...v, name: `${patient.firstName} ${patient.familyName}` };
    save(s);
  }
  const w = s.X as Who & { sent?: boolean; rx?: string };
  if (!w.sent) {
    await openEmrCpoe(page, w);
    await addDrugsToCart(page, [{ code: 'MED0000247', qty: '1' }, { code: 'MED0000619', qty: '10' }]);
    const sign = await signAllOrders(page);
    console.log('  ส่งคำสั่ง:', sign.accepted, '· หน้าต่างระหว่างส่ง:', sign.dialogs.join(' || ').slice(0, 600));
    w.sent = true;
    save(s);
  }
  await gotoPharmacy(page);
  if (!w.rx) {
    await gotoList(page, 'central', 'Order รอยืนยัน', w.hn);
    await dump(page, 'pha-list');
    await openOrderOf(page, w.hn);
    await dump(page, 'pha-intake');
    await clickIcon(page, 'pha-intake');
    await gotoList(page, 'central', 'Order รอยืนยัน', w.hn);
    await openOrderOf(page, w.hn);
    const r = await submitCreate(page);
    console.log('  สร้างใบยา:', r.ids.join(', '));
    w.rx = r.ids[0];
    save(s);
  }
  await gotoList(page, 'central', 'ใบยารอจัด', w.hn);
  await dump(page, 'pha-rx-list');
  await openRx(page, w.rx!);
  await dump(page, 'pha-rx-wait');
  await clickIcon(page, 'pha-rx-wait');
  expect(true).toBe(true);
});

test('@EXP4573-IPD สำรวจ Physician Order IPD (รูปแบบเดิม / Compact) ผู้ป่วย I', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const w = load().I as Who & { an: string };
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${w.hn}?an=${w.an}&fromApp=ipd`);
  await expect(main.getByText(`HN ${w.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(8_000);
  const panel = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'Physician Order' });
  if (!(await panel.count())) {
    await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /Physician Order$/ }).first().click({ force: true });
    await page.waitForTimeout(5_000);
  }
  for (const mode of ['Compact', 'รูปแบบเดิม']) {
    const btn = main.getByText(mode, { exact: true }).first();
    if (await btn.count()) await btn.click();
    await page.waitForTimeout(4_000);
    await page.mouse.move(700, 700);
    const n = await main.getByRole('button', { name: /^เอกสารประกอบยา \(\d+\)$/ }).count();
    console.log(`  โหมด ${mode}: Icon ${n} · ช่องขนาดยา ${await main.getByPlaceholder('ขนาดยา').count()} · ข้อความจำนวนจ่าย ${await main.getByText('จำนวนจ่าย').count()}`);
    await page.screenshot({ path: path.join(DIR, `exp-ipd-${mode}.png`) });
    fs.writeFileSync(path.join(DIR, `exp-ipd-${mode}.yml`), await main.ariaSnapshot());
  }
  expect(true).toBe(true);
});

test('@EXP4573-IPDADD สำรวจเพิ่มยาโหมด Compact ผู้ป่วย I', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const w = load().I as Who & { an: string };
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${w.hn}?an=${w.an}&fromApp=ipd`);
  await expect(main.getByText(`HN ${w.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(8_000);
  if (!(await main.getByText('Compact', { exact: true }).count())) {
    await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /Physician Order$/ }).first().click({ force: true });
    await page.waitForTimeout(5_000);
  }
  await main.getByText('Compact', { exact: true }).first().click();
  await page.waitForTimeout(3_000);
  const search = main.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).first();
  let n = 0;
  for (const code of ['MED0000247', 'MED0000520']) {
    await search.click();
    await search.fill('');
    await search.pressSequentially(code, { delay: 40 });
    const opt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: `[${code}]` }).first();
    await expect(opt).toBeVisible({ timeout: 20_000 });
    await opt.click();
    await page.waitForTimeout(4_000);
    n++;
    await page.screenshot({ path: path.join(DIR, `exp-ipdadd-${n}-select.png`) });
    fs.writeFileSync(path.join(DIR, `exp-ipdadd-${n}-select.yml`), await main.ariaSnapshot());
    const qty = main.getByText('จำนวนจ่าย').last().locator('xpath=following::input[1]');
    console.log(`  ${code}: ช่องจำนวนจ่าย ${await qty.count()} · ปุ่มเพิ่มออเดอร์ ${await main.getByRole('button', { name: /เพิ่มออเดอร์/ }).count()} · แถวรอบันทึก ${await main.getByRole('row').filter({ hasText: 'รอบันทึก' }).count()}`);
    if (await qty.count()) {
      await qty.fill('1');
      await page.keyboard.press('Tab');
      await page.waitForTimeout(800);
      const add = main.getByRole('button', { name: /เพิ่มออเดอร์/ }).filter({ visible: true }).last();
      if (await add.count()) await add.click();
      await page.waitForTimeout(3_000);
    }
    n++;
    await page.screenshot({ path: path.join(DIR, `exp-ipdadd-${n}-added.png`) });
    fs.writeFileSync(path.join(DIR, `exp-ipdadd-${n}-added.yml`), await main.ariaSnapshot());
    console.log(`  หลังเพิ่ม: Icon ${await main.getByRole('button', { name: /^เอกสารประกอบยา \(\d+\)$/ }).count()} · แถวรอบันทึก ${await main.getByRole('row').filter({ hasText: 'รอบันทึก' }).count()} · status ${JSON.stringify(await main.getByRole('status').allInnerTexts())}`);
  }
  expect(true).toBe(true);
});

test('@EXP4573-IPDEDIT กดชื่อยาในแถว Compact เพื่อกรอกจำนวนจ่าย ผู้ป่วย I', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const w = load().I as Who & { an: string };
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${w.hn}?an=${w.an}&fromApp=ipd`);
  await expect(main.getByText(`HN ${w.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(8_000);
  if (!(await main.getByText('Compact', { exact: true }).count())) {
    await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /Physician Order$/ }).first().click({ force: true });
    await page.waitForTimeout(5_000);
  }
  await main.getByText('Compact', { exact: true }).first().click();
  await page.waitForTimeout(3_000);
  const row = main.getByRole('row').filter({ hasText: 'AMPHOTERICIN' }).first();
  await row.getByRole('button', { name: /AMPHOTERICIN/ }).click();
  await page.waitForTimeout(3_000);
  await page.screenshot({ path: path.join(DIR, 'exp-ipdedit-1.png') });
  fs.writeFileSync(path.join(DIR, 'exp-ipdedit-1.yml'), await page.locator('body').ariaSnapshot());
  console.log('  spinbutton:', await main.getByRole('spinbutton').count(), '· textbox:', JSON.stringify(await main.getByRole('textbox').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).placeholder || e.getAttribute('aria-label') || '').slice(0, 30))));
  expect(true).toBe(true);
});

test('@EXP4573-IPDPHA ดูสถานะ Order IPD + รายการห้องยา IPD ผู้ป่วย I', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const w = load().I as Who & { an: string };
  const main = page.getByRole('main');
  await page.goto(`/cortex/next/patients/${w.hn}?an=${w.an}&fromApp=ipd`);
  await expect(main.getByText(`HN ${w.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(10_000);
  const txt = (await main.innerText()).replace(/\s+/g, ' ');
  const i = txt.indexOf('AMPHOTERICIN');
  console.log('  IPD Summary รอบยา:', i >= 0 ? txt.slice(Math.max(0, i - 300), i + 500) : '(ไม่เจอ AMPHOTERICIN)');
  await page.screenshot({ path: path.join(DIR, 'exp-ipd-summary.png') });
  await page.goto('/cortex/pharmacy/ipd/medication-orders');
  await page.waitForTimeout(8_000);
  for (const tab of ['Order รอยืนยัน', 'ใบยารอจัด']) {
    const t = main.getByRole('tab', { name: new RegExp(tab) }).first();
    if (await t.count()) await t.click();
    await page.waitForTimeout(4_000);
    const rows = await main.locator('tr.ant-table-row').allInnerTexts();
    console.log(`  ห้องยา IPD ${tab}: ${rows.length} แถว · ${rows.map((r) => r.replace(/\s+/g, ' ').slice(0, 120)).slice(0, 6).join(' || ')}`);
  }
  await page.screenshot({ path: path.join(DIR, 'exp-ipd-pha-list.png') });
  expect(true).toBe(true);
});

test('@EXP4573-BANNER หาที่มาแถบ "ไม่สามารถเปิดการทบทวนคู่ยาได้" (ใบยาจ่ายแล้ว ผู้ป่วย A · อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const s = load() as Record<string, Who & { rx?: string }>;
  const bad: string[] = [];
  page.on('response', async (r) => {
    if (r.status() >= 400) bad.push(`${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 200)} ${r.request().method() === 'POST' ? (r.request().postData() ?? '').slice(0, 160) : ''} → ${(await r.text().catch(() => '')).slice(0, 200)}`);
    else if (/graphql/.test(r.url())) { const b = await r.text().catch(() => ''); if (/"errors"/.test(b)) bad.push(`(gql errors) ${(r.request().postData() ?? '').match(/query \w+|mutation \w+/)?.[0]} → ${b.slice(0, 400)}`); }
    else if (false) bad.push(`(gql ${r.status()}) ${(r.request().postData() ?? '').slice(0, 120)} → ${(await r.text().catch(() => '')).slice(0, 200)}`);
  });
  await gotoPharmacy(page);
  await gotoList(page, 'central', 'ใบยาจ่ายแล้ว', s.A.hn);
  await openRx(page, s.A.rx!);
  await page.waitForTimeout(8_000);
  const banner = page.getByText(/ทบทวนคู่ยา/).first();
  console.log('  แถบ:', (await banner.isVisible().catch(() => false)) ? (await banner.innerText()).replace(/\s+/g, ' ') : '(ไม่เห็น)');
  console.log('  request ที่ผิดปกติ:\n    ' + bad.join('\n    '));
  await page.screenshot({ path: path.join(DIR, 'exp-banner.png') });
  expect(true).toBe(true);
});
