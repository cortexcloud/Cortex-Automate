import fs from 'node:fs';
import { type Locator, type Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, trackOpenedErVisits, type ErVisit } from '../../../helpers/functions/er';
import { createAdmitRequest } from '../../../helpers/functions/er-admit';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, makeRunner, markEvidence, showCompareTable, hideCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { pickFreeBed } from '../../../helpers/functions/ipd-admit';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit, SYSTEM } from '../../../mock-data/uat-er';
import { gotoVisit, openPatientAs, VITALS_NORMAL } from '../../../mock-data/uat-play';

// SBH-2118 [ER][IPD ER] Continue order — EXE SBH-2227 (VERSION 2.8.0) · TC-001 SBH-2230 · TC-002 SBH-2231 · TC-003 SBH-2232
//   + Retest การ์ดบั๊ก SBH-2292 ข้อ 3 (ยาที่ Sign + รับแล้วไปถึงห้องยา) · ข้อ 4 (สั่งยาเพิ่มหลังเคยสั่งแล้ว) · ข้อ 7 (หัตถการ Continue ไปโผล่ฝั่ง ONE DAY)
// Retest บน Dev-X 13 พ.ย. 2026 (ผู้ใช้สั่ง) · ผู้ป่วย AUTO ใหม่ 1 ราย (R10 / R11) → Visit ER → คัดกรอง ESI 3 → Admit Order → ศูนย์จัดการเตียง สร้าง AN
//   config Dev-X enableAdmissionCreateAnWithoutBedReservation = false (EXE ต้องการ true) → ผู้ใช้เลือก "เลือกเตียง SBHAUTO เลย" (R97 · ยังไม่ลงเตียงที่หอ = รอเตียง)
// รหัส Dev-X: ยา med0000008 / med0000007 (R25) · Lab SBHLAB5 (Glucose) · X-ray SBHIMG1 (CHEST) · หัตถการ 89.52 (ECG)
// รัน: npx playwright test --headed --grep @SBH-2118
// env: SBH2118_VISIT="<HN>,<VN>,<EN>,<AN>" ทำต่อรายเดิม (ข้าม TC-001) · SBH2118_ONLY="TC002,TC003,BUG4,BUG7,BUG3" เลือกส่วน · SBH2118_KEEP=1 ไม่ปิด Visit ท้ายเทส

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const opts = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const ONLY = (process.env.SBH2118_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const run = (key: string) => !ONLY.length || ONLY.includes(key);
/** ซ้อมเฉพาะบางรหัส (เช่น "SBHLAB5,SBHIMG1") — รอบเก็บหลักฐานไม่ใส่ */
const CODES = (process.env.SBH2118_CODES ?? '').split(',').map((s) => s.trim()).filter(Boolean);

type Kind = 'ยา' | 'Lab' | 'IMG' | 'หัตถการ';
type Column = 'ONE DAY' | 'CONTINUE';
interface Item { kind: Kind; code: string; keyword: RegExp; word: string }
const ITEMS: Item[] = [
  { kind: 'ยา', code: 'med0000008', keyword: /CLINDAVID|clindamycin/i, word: 'CLINDAVID' },
  { kind: 'Lab', code: 'SBHLAB5', keyword: /Glucose/i, word: 'Glucose' },
  { kind: 'IMG', code: 'SBHIMG1', keyword: /CHEST/i, word: 'CHEST' },
  { kind: 'หัตถการ', code: '89.52', keyword: /89\.52|ECG|Electrocardiogram/i, word: 'Electrocardiogram' },
];
const EXTRA_MED: Item = { kind: 'ยา', code: 'med0000007', keyword: /GPO-L-ONE|deferiprone/i, word: 'GPO-L-ONE' };

function dumpDir() {
  const dir = test.info().outputPath('dump');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
async function dump(page: Page, name: string) {
  const dir = dumpDir();
  await page.screenshot({ path: `${dir}/${name}.png` }).catch(() => undefined);
  fs.writeFileSync(`${dir}/${name}.txt`, norm(await page.locator('body').innerText().catch(() => '')));
}
/** จดชื่อ graphql operation ที่หน้าเว็บยิง (POST) ระหว่าง body — ไว้ดูว่ากดบันทึกแล้วส่งอะไรออกไป */
function trackOps(page: Page) {
  const ops: string[] = [];
  const on = (r: import('@playwright/test').Request) => {
    if (r.method() !== 'POST') return;
    const pd = r.postData() ?? '';
    const op = pd.match(/"operationName"\s*:\s*"(\w+)"/)?.[1] ?? pd.match(/(?:mutation|query) (\w+)/)?.[1] ?? r.url().replace(/.*cortex-api/, '').slice(0, 60);
    ops.push(op);
  };
  page.on('request', on);
  return { ops, stop: () => page.off('request', on) };
}

/** ฟอร์มคัดกรอง ER: ESI 3 + สัญญาณชีพปกติ → โซนที่ระบบแนะนำ → บันทึก (แบบ spec SBH-3884) */
async function triage(page: Page, visit: ErVisit) {
  const panel = erTriagePanel(page);
  await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first(), 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toBeVisible({ timeout: 90_000 });
  await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL, chiefComplaint: true });
  await page.waitForTimeout(3_000);
  const locked = page.getByRole('main').getByText('ร่างถูกแก้ไขจากที่อื่น', { exact: false });
  for (let i = 0; i < 3 && (await locked.isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).click();
    await page.waitForTimeout(5_000);
  }
  const zones = panel.locator('[class*="er-triage-zone-options"] button');
  await expect(zones.first(), 'ฟอร์มคัดกรองต้องมีตัวเลือกโซน').toBeVisible({ timeout: 20_000 });
  if (!(await zones.and(page.locator('[aria-pressed="true"]')).count())) {
    const zone = zones.filter({ hasText: 'แนะนำ' }).first();
    await zone.scrollIntoViewIfNeeded();
    await zone.click();
    await expect(zone).toHaveAttribute('aria-pressed', 'true');
  }
  await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
  await expect(page.getByRole('main').getByText('Clinical Summary', { exact: true }), 'บันทึกคัดกรองแล้วต้องไปหน้า Overview').toBeVisible({ timeout: 90_000 });
  await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ');
}

async function encounterAn(page: Page, auth: () => string, en: string): Promise<string> {
  const r = await page.request.get(`/cortex-api/er/encounters/${en}`, { headers: { authorization: auth() } });
  return String(((await r.json().catch(() => ({}))) as { an?: string | null }).an ?? '');
}

/** ศูนย์จัดการเตียง → แถว HN → สร้าง AN (เตียง SBHAUTO ว่าง · ประเภทการรับ / รับจาก ค่าตั้งต้นหรือตัวแรก) → ยืนยัน → คืน AN + เตียง */
async function createAnWithAutoBed(page: Page, visit: ErVisit, auth: () => string): Promise<{ an: string; bed: string }> {
  const main = page.getByRole('main');
  await page.goto('/cortex/admission-center/admission-management?tab=admit-request-list');
  const row = main.getByRole('row').filter({ hasText: visit.hn }).first();
  await row.waitFor({ timeout: 90_000 });
  let createBtn = row.getByRole('button', { name: 'สร้าง AN' });
  await page.waitForTimeout(2_000);
  if (!(await createBtn.isVisible().catch(() => false))) {
    // dev-x 13 พ.ย. 17:2x (deploy index-DmOmZw0K): แถวคำขอ Admit ไม่มีปุ่ม "สร้าง AN" แล้ว — อยู่ในเมนู ⋮ คอลัมน์ "จัดการ"
    const more = row.getByRole('button').last();
    await more.click();
    await page.waitForTimeout(1_200);
    const menu = page.locator('.ant-dropdown:visible, .ant-popover:visible');
    fs.writeFileSync(`${dumpDir()}/admit-row-menu.txt`, (await menu.allInnerTexts()).join('\n'));
    createBtn = menu.locator('.ant-dropdown-menu-item, button, [role=menuitem]').filter({ hasText: /สร้าง AN/ }).first();
    await expect(createBtn, `เมนู ⋮ ของแถว HN ${visit.hn} ต้องมี "สร้าง AN" — เมนูที่มี: ${(await menu.allInnerTexts()).join(' | ')}`).toBeVisible({ timeout: 10_000 });
  }
  await markEvidence(expected(row, `Admit Order ของ HN ${visit.hn}`), clicked(createBtn, 'สร้าง AN'));
  await snapEvidence(page, 'ก่อนกด — สร้าง AN');
  await clearEvidenceMarks(page);
  await createBtn.click();
  await page.waitForURL(/admitRequestId=/, { timeout: 60_000 });
  await main.getByText('รายละเอียด Admit').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  const sticker = main.getByRole('checkbox', { name: 'พิมพ์สติ๊กเกอร์ AN เมื่อบันทึก' });
  if (await sticker.isChecked().catch(() => false)) await sticker.uncheck();
  let bed = '';
  const after = (label: RegExp) => main.getByText(label).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
  for (const label of [/^เลขเตียง :/, /^ประเภทการรับ Admit :/, /^รับ Admit จาก :/]) {
    const sel = after(label);
    const current = norm(await sel.innerText());
    if (/เลขเตียง/.test(label.source)) {
      if (/SBHAUTO-/.test(current)) { bed = current; continue; }
      await sel.click();
      bed = await pickFreeBed(page);
      if (!/SBHAUTO-/.test(bed)) throw new Error(`ไม่มีเตียง SBHAUTO ว่าง (ได้ ${bed}) — หยุดก่อนจองเตียงอื่น`);
      await page.waitForTimeout(800);
      continue;
    }
    if (current && current !== 'เลือก') continue;
    await sel.click();
    await expect(opts(page).first()).toBeVisible({ timeout: 15_000 });
    await opts(page).first().click({ timeout: 4_000 }).catch(() => opts(page).first().click({ force: true }));
    await page.waitForTimeout(800);
  }
  const submit = main.getByRole('button', { name: 'check ส่งข้อมูล' });
  await expect(submit).toBeEnabled();
  await markEvidence(filled(after(/^เลขเตียง :/), `เตียง ${bed} (config ไม่เปิดสร้าง AN แบบไม่จองเตียง)`), clicked(submit, 'ส่งข้อมูล'));
  await snapEvidence(page, 'ก่อนกด — ส่งข้อมูลสร้าง AN');
  await clearEvidenceMarks(page);
  await submit.click();
  const dialog = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
  if (await dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) await dialog.getByRole('button', { name: /ยืนยัน/ }).first().click();
  const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /AN/ }).first();
  const shown = await toast.waitFor({ timeout: 20_000 }).then(() => true, () => false);
  if (shown) {
    await toast.hover().catch(() => undefined);
    await markEvidence(alerted(toast)).catch(() => undefined);
    await snapEvidence(page, 'หลังกด — สร้าง AN สำเร็จ');
    await clearEvidenceMarks(page);
  }
  let an = '';
  await expect.poll(async () => (an = await encounterAn(page, auth, visit.en)), { timeout: 120_000, intervals: [3_000], message: 'Encounter ER ต้องได้ AN หลังสร้าง AN' }).not.toBe('');
  return { an, bed };
}

/** หน้า Visit ER (context ER) → เมนูขวา Order Summary → รอหัว ORDER FOR CONTINUE */
async function openErOrderSummary(page: Page, visit: ErVisit) {
  const main = page.getByRole('main');
  const url = `/cortex/next/patients/${visit.hn}?en=${visit.en}&vn=${visit.vn}&fromApp=er`;
  await expect(async () => {
    await page.goto(url);
    await expect(main.getByText(`HN ${visit.hn}`, { exact: true }).first()).toBeVisible({ timeout: 45_000 });
  }, `เปิด ${url}`).toPass({ timeout: 150_000 });
  await page.waitForTimeout(3_000);
  const nav = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' });
  const head = main.getByText(/^ORDER FOR CONTINUE$/).filter({ visible: true }).first();
  await expect(async () => {
    if (!(await head.isVisible().catch(() => false))) await nav.getByRole('menuitem', { name: /Order Summary$/ }).first().click({ force: true });
    await expect(head).toBeVisible({ timeout: 10_000 });
  }, 'เปิด Order Summary').toPass({ timeout: 90_000 });
  await page.mouse.click(1100, 166);
  await page.mouse.move(960, 1050);
  await page.waitForTimeout(3_000);
}

const columnHead = (page: Page, col: Column) => page.getByRole('main').getByText(new RegExp(`^ORDER FOR ${col}$`)).filter({ visible: true }).last();
const banner = (page: Page) => page.getByRole('main').getByText(/^สั่งบน AN/).filter({ visible: true }).first();

/** กด + ท้ายหัวช่อง → หน้าต่าง Physician Order (ปุ่มประเภท One Day Order / Continue Order) */
async function openPlus(page: Page, col: Column, an: string) {
  const main = page.getByRole('main');
  const head = columnHead(page, col);
  const plus = head.locator('xpath=following::button[1]');
  await markEvidence(expected(banner(page).locator('xpath=..'), `สั่งบน AN ${an}`), clicked(plus, `+ ORDER FOR ${col}`));
  await snapEvidence(page, `ก่อนกด — + ORDER FOR ${col}`);
  await clearEvidenceMarks(page);
  await plus.click();
  await expect(main.getByText('ประเภท Order', { exact: true }).first(), `กด + ORDER FOR ${col} แล้วต้องเปิดหน้าต่าง Physician Order`).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
}

/** หน้าต่าง Physician Order: เลือกประเภท → ค้นรหัส → เพิ่มลงตะกร้า → บันทึก → คืนผล graphql + toast */
async function orderOne(page: Page, item: Item, col: Column, tag: string): Promise<{ ok: boolean; detail: string; name: string }> {
  const main = page.getByRole('main');
  const type = col === 'ONE DAY' ? 'One Day Order' : 'Continue Order';
  const typeBtn = main.getByText(type, { exact: true }).filter({ visible: true }).last();
  await typeBtn.click();
  await page.waitForTimeout(800);
  const search = main.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).filter({ visible: true }).first();
  await expect(search).toBeVisible({ timeout: 20_000 });
  await search.click();
  await search.pressSequentially(item.code, { delay: 40 });
  // Lab แสดงเป็นชื่อ ไม่มีรหัสในตัวเลือก (SBHLAB5 → "Glucose in Serum or Plasma (32203)") → ไม่เจอรหัสใช้ตัวเลือกที่ตรง keyword
  await opts(page).first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const byCode = opts(page).filter({ hasText: item.code }).first();
  const opt = (await byCode.count()) ? byCode : opts(page).filter({ hasText: item.keyword }).first();
  let found = await opt.waitFor({ timeout: 5_000 }).then(() => true, () => false);
  if (!found) {
    await dump(page, `${tag}-search-${item.code}`);
    await markEvidence(expected(search, `สั่ง${item.kind}แบบ ${type} ได้ · จริง: ค้น ${item.code} ไม่มีรายการให้เลือก`));
    await snapEvidence(page, `ไม่ผ่าน — ${tag} ค้นรหัส ${item.kind} ไม่พบ`);
    await clearEvidenceMarks(page);
    // ค้นซ้ำด้วยชื่อ (เช่น Glucose / CHEST) ยืนยันว่าไม่ใช่เพราะรหัส
    await search.fill('');
    await search.pressSequentially(item.word, { delay: 40 });
    await page.waitForTimeout(4_000);
    // รับเฉพาะตัวเลือกที่ป้ายประเภทตรงชนิด (ค้น "Glucose" ใน Continue ได้ยา [NUH_ANES_DRUG_OTHER_014] Glucose · "CHEST" ได้เวชภัณฑ์ ChestMobilization — ไม่ใช่ Lab / รังสี)
    const tagOf: Record<Kind, RegExp> = { ยา: /ยา/, Lab: /\bLab\b/, IMG: /รังสี/, หัตถการ: /หัตถการ/ };
    await opts(page).first().waitFor({ timeout: 10_000 }).catch(() => undefined);
    const byWord = opts(page).filter({ hasText: item.keyword }).filter({ hasText: tagOf[item.kind] }).first();
    found = await byWord.waitFor({ timeout: 3_000 }).then(() => true, () => false);
    const listed = norm((await opts(page).allInnerTexts().catch(() => [])).join(' | ')).slice(0, 200);
    if (!found) {
      await markEvidence(expected(search, `ค้นชื่อ "${item.word}" · จริง: ${listed ? `ไม่มีประเภท ${item.kind} (มีแต่ ${listed.slice(0, 50)})` : 'ไม่มีรายการให้เลือก'}`));
      await snapEvidence(page, `ไม่ผ่าน — ${tag} ค้นชื่อ ${item.kind} ไม่พบ`);
      await clearEvidenceMarks(page);
      await dump(page, `${tag}-search-word`);
      await page.keyboard.press('Escape');
      return { ok: false, detail: `ค้นทั้งรหัส ${item.code} และชื่อ "${item.word}" ในประเภท ${type} ไม่มีรายการให้เลือก${listed ? ` (ตัวเลือกที่ขึ้น: ${listed})` : ''}`, name: '' };
    }
    await byWord.click();
    await page.waitForTimeout(2_000);
    return { ok: false, detail: `ค้นรหัส ${item.code} ไม่พบ แต่ค้นชื่อพบ — ตรวจด้วยมือ`, name: '' };
  }
  const name = norm(await opt.innerText());
  await opt.click();
  await page.waitForTimeout(2_000);
  if (item.kind === 'ยา') {
    const dose = main.getByPlaceholder('ขนาดยา').filter({ visible: true }).first();
    await expect(dose).toBeVisible({ timeout: 20_000 });
    await dose.fill('1');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(2_500);
    const route = main.locator('[data-testid="medication-direction-route-select"]').filter({ visible: true }).first();
    if ((await route.isVisible().catch(() => false)) && !(await route.locator('.ant-select-selection-item, .ant-select-content-value').count())) {
      await page.keyboard.press('Escape');
      await route.click({ timeout: 6_000 }).catch(() => route.click({ force: true }));
      const oral = opts(page).filter({ hasText: /Oral/i }).first();
      await ((await oral.count()) ? oral : opts(page).first()).click();
      await page.waitForTimeout(500);
    }
    if (col === 'CONTINUE') {
      const freq = main.getByText(/ทุกกี่ชั่วโมง/).filter({ visible: true }).first().locator('xpath=following::input[1]');
      if ((await freq.isVisible().catch(() => false)) && !(await freq.inputValue().catch(() => ''))) {
        await freq.fill('8');
        await page.keyboard.press('Tab');
        await page.waitForTimeout(1_500);
      }
    }
  }
  const qtyLabel = main.getByText(/^(จำนวนจ่าย|จำนวน)$/).filter({ visible: true }).first();
  if (await qtyLabel.isVisible().catch(() => false)) {
    const qty = qtyLabel.locator('xpath=following::input[1]');
    if (!(await qty.inputValue().catch(() => ''))) await qty.fill(item.kind === 'ยา' ? '10' : '1');
    await page.keyboard.press('Tab');
  }
  const price = main.getByText('ราคาต่อหน่วย', { exact: true }).filter({ visible: true }).first().locator('xpath=following::input[1]');
  if (item.kind === 'หัตถการ' && (await price.isVisible().catch(() => false)) && !(await price.inputValue().catch(() => ''))) {
    await price.fill('100');
    await page.keyboard.press('Tab');
  }
  await page.waitForTimeout(800);
  await dump(page, `${tag}-filled`);
  const add = main.getByRole('button', { name: /เพิ่มออเดอร์|เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
  const save = main.getByRole('button', { name: /^(save )?บันทึก$/ }).filter({ visible: true }).first();
  try {
    await expect(async () => {
      if ((await add.isVisible().catch(() => false)) && !(await save.isEnabled().catch(() => false))) {
        await add.scrollIntoViewIfNeeded();
        await add.click();
      }
      const alert = page.locator('.ant-modal:visible').filter({ hasText: /Drug Alert|สั่งซ้ำ|order ซ้ำ|duplicate/i }).first();
      if (await alert.waitFor({ timeout: 2_500 }).then(() => true, () => false)) {
        const reason = alert.getByPlaceholder('ระบุเหตุผล').first();
        if (await reason.isVisible().catch(() => false)) await reason.fill('ทดสอบ Retest SBH-2118');
        await alert.getByRole('button', { name: /ยืนยันการสั่งออเดอร์|ยืนยัน/ }).first().click();
        await expect(alert).toBeHidden();
      }
      await expect(save).toBeEnabled({ timeout: 6_000 });
    }).toPass({ timeout: 45_000 });
  } catch {
    await dump(page, `${tag}-add-fail`);
    const msg = norm(await page.locator('.ant-notification-notice, .ant-message-notice, .ant-form-item-explain-error').filter({ visible: true }).allInnerTexts().then((t) => t.join(' · ')).catch(() => ''));
    return { ok: false, detail: `เพิ่ม ${item.code} ลงรายการไม่ได้${msg ? ` (${msg})` : ''}`, name };
  }
  const byCodeRow = main.getByRole('row').filter({ hasText: item.code });
  const cart = ((await byCodeRow.count()) ? byCodeRow : main.getByRole('row').filter({ hasText: item.keyword })).last();
  const cell = cart.locator('td').filter({ hasText: (await byCodeRow.count()) ? item.code : item.keyword }).first();
  await page.mouse.move(700, 700);
  await markEvidence(clicked(typeBtn, type), ...((await cell.count()) ? [filled(cell, `${item.kind} ${item.code}`)] : []), clicked(save, 'บันทึก'));
  await snapEvidence(page, `ก่อนกด — ${tag} บันทึก ${item.kind}`);
  await clearEvidenceMarks(page);
  const mutation = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/cortex-api/graphql') && /mutation/.test(r.request().postData() ?? ''), { timeout: 30_000 });
  mutation.catch(() => undefined);
  const tracker = trackOps(page);
  await save.click();
  await page.waitForTimeout(3_000);
  await dump(page, `${tag}-after-click`);
  let res = await mutation.catch(() => null);
  let retried = false;
  if (!res && (await save.isEnabled().catch(() => false))) {
    // dev-x 13 พ.ย.: IMG รอบแรกกดบันทึกแล้วไม่มีคำสั่งออก (ระบบยังเช็ค /imaging-orders/duplicate-period/evaluate) — กดซ้ำเฉพาะเมื่อครั้งแรกไม่ส่งอะไรเลย
    retried = true;
    const again = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/cortex-api/graphql') && /mutation/.test(r.request().postData() ?? ''), { timeout: 30_000 });
    again.catch(() => undefined);
    await save.click();
    res = await again.catch(() => null);
  }
  tracker.stop();
  if (retried) fs.appendFileSync(`${dumpDir()}/${tag}-ops.txt`, '\n(กดบันทึกครั้งที่ 2)');
  fs.writeFileSync(`${dumpDir()}/${tag}-ops.txt`, tracker.ops.join('\n'));
  const body = (await res?.text().catch(() => '')) ?? '';
  const op = (res?.request().postData() ?? '').match(/mutation (\w+)/)?.[1] ?? '?';
  fs.writeFileSync(`${dumpDir()}/${tag}-response.json`, body);
  const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).last();
  const toastText = await toast.waitFor({ timeout: 8_000 }).then(() => toast.innerText(), () => '');
  if (toastText) {
    await toast.hover().catch(() => undefined);
    await markEvidence(alerted(toast)).catch(() => undefined);
    await snapEvidence(page, `หลังกด — ${tag} บันทึก ${item.kind}`);
    await clearEvidenceMarks(page);
  }
  await page.waitForTimeout(1_500);
  await dump(page, `${tag}-saved`);
  const err = body.match(/"message"\s*:\s*"([^"]+)"/)?.[1];
  const ok = !!res && res.ok() && !err;
  return { ok, name, detail: `${name.slice(0, 70)} → ${op} ${res?.status() ?? 'ไม่มี response'} ${err ? `errors: ${err}` : 'ไม่มี errors'} · toast: ${norm(toastText) || '(ไม่มี)'}` };
}

/** หาว่ารายการ (keyword) อยู่ช่องไหนของ Order Summary — เทียบตำแหน่ง x กับหัวช่อง ONE DAY / CONTINUE */
async function whereIs(page: Page, item: Item, prefer?: Column): Promise<{ col: Column | 'ไม่พบ'; target: Locator | null; count: Record<Column, number> }> {
  const main = page.getByRole('main');
  const one = await columnHead(page, 'ONE DAY').boundingBox();
  const cont = await columnHead(page, 'CONTINUE').boundingBox();
  const hits = main.getByText(item.keyword);
  const found: Record<Column, Locator[]> = { 'ONE DAY': [], CONTINUE: [] };
  for (let i = 0; i < (await hits.count()); i++) {
    const box = await hits.nth(i).boundingBox();
    if (!box || !one || !cont || box.y < Math.min(one.y, cont.y)) continue;
    found[box.x >= cont.x - 5 ? 'CONTINUE' : 'ONE DAY'].push(hits.nth(i));
  }
  const count = { 'ONE DAY': found['ONE DAY'].length, CONTINUE: found.CONTINUE.length };
  // ช่องที่ต้องการมีรายการ = อยู่ถูกช่อง · ไม่มี = เอารายการล่าสุด (ท้ายสุด) ของอีกช่อง
  const col: Column | undefined = prefer && found[prefer].length ? prefer : found.CONTINUE.length && prefer !== 'CONTINUE' ? 'CONTINUE' : found['ONE DAY'].length ? 'ONE DAY' : found.CONTINUE.length ? 'CONTINUE' : undefined;
  if (!col) return { col: 'ไม่พบ', target: null, count };
  return { col, target: found[col][found[col].length - 1], count };
}

test.describe(`SBH-2118 Retest: ER IPD Continue order (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 2_400_000 });
  let opened: Map<string, ErVisit>;

  test.beforeEach(({ page }) => {
    opened = trackOpenedErVisits(page);
  });

  test.afterEach(async ({ page }, info) => {
    if (process.env.SBH2118_KEEP || process.env.SBH2118_VISIT) {
      for (const v of opened.values()) console.log(`    หลังเทส: ไม่ปิด Visit — HN ${v.hn} · ${v.vn} · ${v.en}`);
      return;
    }
    for (const visit of opened.values()) {
      const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
        (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
      );
      info.annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
      console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
    }
  });

  test('TC-001–003 + บั๊ก SBH-2292 ข้อ 4 / 7 / 3: ผู้ป่วย ER มี AN (รอเตียง) สั่ง One Day / Continue ที่หน้า ER', { tag: ['@SBH-2118', '@SBH-2230', '@SBH-2231', '@SBH-2232', '@SBH-2292'] }, async ({ page, browser }) => {
    const auth = trackAuthorization(page);
    const { note, soft, finish } = makeRunner(page);
    const main = page.getByRole('main');
    let visit!: ErVisit;
    let an = '';
    const ordered: Record<string, { ok: boolean; detail: string }> = {};

    const resume = process.env.SBH2118_VISIT?.split(',').map((s) => s.trim());
    if (resume?.length === 4) {
      visit = { hn: resume[0], vn: resume[1], en: resume[2] } as ErVisit;
      an = resume[3];
      opened.set(visit.en, visit);
      note('ผู้ป่วย (ทำต่อ)', `HN ${visit.hn} · ${visit.vn} · ${visit.en} · AN ${an}`);
    } else {
      await soft('TC-001 (SBH-2230) ขั้น 1–4 Login แพทย์ → เปิด Visit ER → สั่ง Admit order → สร้าง AN', async () => {
        await gotoErDashboard(page);
        const patient = { ...newTestPatient('Ipd2118'), birthDate: '15/01/2533' };
        visit = await registerAndOpenErVisit(page, patient);
        opened.set(visit.en, visit);
        note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · VN ${visit.vn} · EN ${visit.en}`);
        await dismissToast(page, 'สร้าง Visit สำเร็จ');
        await triage(page, visit);
        await gotoVisit(page, visit);
        await startClip(page, 'TC-001');
        await markEvidence(expected(main.getByText(visit.vn, { exact: false }).first(), `Visit ER ${visit.vn}`));
        await snapEvidence(page, 'ขั้น 2 — Visit ER');
        await clearEvidenceMarks(page);
        const req = await createAdmitRequest(page, 'ทดสอบ Retest SBH-2118');
        note('Admit Order', `${req.ward} · จากแผนก ${req.fromDepartment} · ${req.diagnosis}`);
        await snapEvidence(page, 'หลังกด — ส่ง Admit Order');
        const res = await createAnWithAutoBed(page, visit, auth);
        an = res.an;
        note('สร้าง AN', `AN ${an} · เตียง ${res.bed} (จองไว้ ยังไม่ลงเตียงที่หอ)`);
        fs.writeFileSync(test.info().outputPath('visit.txt'), `${visit.hn},${visit.vn},${visit.en},${an}`);
      });
      if (!an) return finish();

      await soft('TC-001 (SBH-2230) ขั้น 5 หน้าผู้ป่วยส่วน AN: มี Admit order · มี AN · ยังไม่มี Ward / เตียง · ตำแหน่งปัจจุบัน = ER', async () => {
        // Admit order + รอเตียง ดูจาก Order Summary หน้า ER
        await openErOrderSummary(page, visit);
        const admitRow = main.getByText(/^Admit Ward/).filter({ visible: true }).first();
        const b = banner(page);
        await expect(b).toBeVisible();
        const bText = norm(await b.locator('xpath=..').innerText());
        await markEvidence(expected(admitRow, 'มี Admit order'), expected(b.locator('xpath=..'), `${bText}`));
        await snapEvidence(page, 'ขั้น 5 — Order Summary ER: Admit order + AN รอเตียง');
        await clearEvidenceMarks(page);
        // หน้าส่วน AN (context IPD): ช่อง ตำแหน่งปัจจุบัน + แถบหอ / เตียง
        await page.goto(`/cortex/next/patients/${visit.hn}?an=${an}&fromApp=ipd`);
        const locLabel = page.getByText('ตำแหน่งปัจจุบัน', { exact: true }).first();
        await expect(locLabel, 'หน้าส่วน AN ต้องมีช่อง ตำแหน่งปัจจุบัน').toBeVisible({ timeout: 90_000 });
        await page.waitForTimeout(8_000);
        const locSel = locLabel.locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
        const loc = norm(await locSel.innerText()) || norm(await locSel.locator('input').getAttribute('placeholder').catch(() => ''));
        const anChip = page.getByText(`AN ${an}`, { exact: true }).first();
        const bar = locLabel.locator('xpath=ancestor::div[.//*[contains(text(),"สถานะAN")]][1]');
        const barText = norm(await bar.innerText().catch(() => ''));
        // รายชื่อตัวเลือกทั้งหมดของ ตำแหน่งปัจจุบัน (อ่านอย่างเดียว — Escape ไม่เลือก)
        await locSel.click();
        await expect(opts(page).first()).toBeVisible({ timeout: 15_000 });
        const all = new Set<string>();
        const holder = page.locator('.ant-select-dropdown:visible .rc-virtual-list-holder').first();
        for (let i = 0; i < 40; i++) {
          (await opts(page).allInnerTexts()).map(norm).forEach((t) => all.add(t));
          const moved = await holder.evaluate((e) => { const before = e.scrollTop; e.scrollTop += 150; return e.scrollTop !== before; }).catch(() => false);
          if (!moved) break;
          await page.waitForTimeout(150);
        }
        await page.keyboard.press('Escape');
        const erOptions = [...all].filter((t) => /ฉุกเฉิน|\bER\b|Emergency/i.test(t));
        note('ตำแหน่งปัจจุบัน', `ค่าที่แสดง "${loc}" · ตัวเลือก ${all.size} รายการ · ตัวเลือกที่เป็น ER: ${erOptions.join(' / ') || '(ไม่มี)'}`);
        note('แถบส่วน AN', barText.slice(0, 200));
        await page.mouse.move(960, 900);
        const isEr = /ฉุกเฉิน|\bER\b|Emergency/i.test(loc);
        await markEvidence(expected(anChip, `AN ${an}`), expected(locSel, isEr ? `ตำแหน่งปัจจุบัน = ${loc}` : `ตำแหน่งปัจจุบัน = ER · จริง: ${loc}`));
        await showCompareTable(page, 'TC-001 Expected', ['Expected', 'ที่เห็น'], [
          { label: 'Admit order', values: ['มี', 'Admit Ward ใน ORDER FOR ONE DAY'], same: true },
          { label: 'เลข AN', values: ['มี', `AN ${an}`], same: true },
          { label: 'Ward / เตียง', values: ['ยังไม่มี', `${bText} · แถบ AN: ${barText.replace(/.*บันทึกเวลามาถึง/, '').slice(0, 60)}`], same: /รอเตียง/.test(bText) },
          { label: 'ตำแหน่งปัจจุบัน', values: ['ER', loc || '(ว่าง)'], same: isEr },
        ], { side: 'bottom' });
        await snapEvidence(page, 'ขั้น 5 — ส่วน AN ตำแหน่งปัจจุบัน');
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        expect(isEr, `ตำแหน่งปัจจุบัน ต้องเป็น ER — จริง: "${loc}"`).toBe(true);
      });
    }

    for (const [key, col, tc, issue] of [['TC002', 'ONE DAY', 'TC-002', 'SBH-2231'], ['TC003', 'CONTINUE', 'TC-003', 'SBH-2232']] as const) {
      if (!run(key)) continue;
      const results: { item: Item; ok: boolean; detail: string }[] = [];
      for (const [i, item] of ITEMS.entries()) {
        if (CODES.length && !CODES.includes(item.code)) continue;
        const tag = `${tc}-${i + 1}`;
        await soft(`${tc} (${issue}) ขั้น ${i + 4} สั่ง${item.kind} ${item.code} จาก + ORDER FOR ${col}`, async () => {
          await openErOrderSummary(page, visit);
          if (i === 0) await startClip(page, tc);
          await openPlus(page, col, an);
          const r = await orderOne(page, item, col, tag);
          results.push({ item, ...r });
          ordered[`${col}-${item.kind}`] = r;
          note(`${tc} ${item.kind}`, `${r.ok ? 'บันทึกได้' : 'บันทึกไม่ได้'} — ${r.detail}`);
          expect(r.ok, `${tc} สั่ง${item.kind} ${item.code} แบบ ${col} ต้องบันทึกได้ — ${r.detail}`).toBe(true);
        });
      }
      await soft(`${tc} (${issue}) ขั้น 8 ดูช่อง ORDER FOR ${col}: รายการที่สั่งแสดงในช่องนี้`, async () => {
        await openErOrderSummary(page, visit);
        const rows: CompareRow[] = [];
        const wrong: string[] = [];
        for (const item of ITEMS) {
          if (CODES.length && !CODES.includes(item.code)) continue;
          const r = ordered[`${col}-${item.kind}`];
          if (!r?.ok) {
            // สั่งไม่ได้ใน TC นี้ — ไม่ไปจับรายการของ TC อื่นมาตีกรอบ
            wrong.push(`${item.kind} สั่งไม่ได้`);
            rows.push({ label: `${item.kind} ${item.code}`, values: [`ORDER FOR ${col}`, 'สั่งไม่ได้ (ไม่มีรายการ)'], same: false });
            continue;
          }
          const w = await whereIs(page, item, col);
          const ok = w.col === col;
          if (!ok) wrong.push(`${item.kind} อยู่ ${w.col}`);
          rows.push({ label: `${item.kind} ${item.code}`, values: [`ORDER FOR ${col}`, w.col === 'ไม่พบ' ? 'ไม่พบในหน้า' : `ORDER FOR ${w.col}`], same: ok });
          if (w.target) {
            await w.target.scrollIntoViewIfNeeded().catch(() => undefined);
            await page.mouse.move(960, 1050);
            await page.waitForTimeout(600);
            await markEvidence(expected(columnHead(page, col), `ORDER FOR ${col}`), expected(w.target, ok ? `${item.kind}ที่สั่งอยู่ใน ${col}` : `${item.kind} ต้องอยู่ ${col} · จริง: ${w.col}`));
            await snapEvidence(page, `${tc} ขั้น 8 — ${item.kind} อยู่ ${w.col}`);
            await clearEvidenceMarks(page);
          }
        }
        await columnHead(page, col).scrollIntoViewIfNeeded().catch(() => undefined);
        await markEvidence(expected(banner(page).locator('xpath=..'), `สั่งบน AN ${an}`));
        await showCompareTable(page, `${tc} รายการในช่อง ORDER FOR ${col}`, ['Expected', 'ที่เห็น'], rows, { side: 'bottom' });
        await snapEvidence(page, `${tc} ขั้น 8 — สรุปช่อง ORDER FOR ${col}`);
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await dump(page, `${tc}-summary`);
        expect(wrong, `${tc} รายการต้องอยู่ช่อง ORDER FOR ${col}`).toEqual([]);
      });
    }

    if (run('BUG7')) {
      await soft('SBH-2292 ข้อ 7 หัตถการที่สั่งแบบ Continue ต้องแสดงฝั่ง ORDER FOR CONTINUE', async () => {
        await openErOrderSummary(page, visit);
        await startClip(page, 'BUG-7');
        const proc = ITEMS.find((i) => i.kind === 'หัตถการ')!;
        // หัตถการสั่ง 2 ครั้ง (One Day จาก TC-002 + Continue จาก TC-003) — ต้องเห็นอย่างน้อย 1 รายการฝั่ง CONTINUE
        const w = await whereIs(page, proc, 'CONTINUE');
        const inCont = w.count.CONTINUE;
        note('ข้อ 7', `หัตถการ ${proc.code}: ฝั่ง ONE DAY ${w.count['ONE DAY']} รายการ · ฝั่ง CONTINUE ${inCont} รายการ (สั่ง One Day 1 + Continue 1 ใน TC-002 / TC-003)`);
        if (w.target) {
          await w.target.scrollIntoViewIfNeeded().catch(() => undefined);
          await page.mouse.move(960, 1050);
          await page.waitForTimeout(600);
          await markEvidence(expected(columnHead(page, 'CONTINUE'), `ORDER FOR CONTINUE: หัตถการ ${inCont} รายการ`), expected(w.target, inCont ? 'หัตถการ Continue อยู่ฝั่ง CONTINUE' : `หัตถการ Continue ต้องอยู่ CONTINUE · จริง: ONE DAY (${w.count['ONE DAY']} รายการ)`));
        }
        await snapEvidence(page, 'ข้อ 7 — ตำแหน่งหัตถการใน Order Summary');
        await clearEvidenceMarks(page);
        expect(inCont, 'หัตถการที่สั่งแบบ Continue ต้องแสดงฝั่ง ORDER FOR CONTINUE').toBeGreaterThan(0);
      });
    }

    if (run('BUG4')) {
      await soft(`SBH-2292 ข้อ 4 เคยสั่งยาแล้ว สั่งยาเพิ่ม (${EXTRA_MED.code}) ได้ทั้ง One Day และ Continue`, async () => {
        for (const col of ['ONE DAY', 'CONTINUE'] as const) {
          await openErOrderSummary(page, visit);
          if (col === 'ONE DAY') await startClip(page, 'BUG-4');
          await openPlus(page, col, an);
          const r = await orderOne(page, EXTRA_MED, col, `BUG4-${col.replace(' ', '')}`);
          note(`ข้อ 4 ${col}`, `${r.ok ? 'บันทึกได้' : 'บันทึกไม่ได้'} — ${r.detail}`);
          expect(r.ok, `สั่งยาเพิ่มแบบ ${col} ต้องบันทึกได้ — ${r.detail}`).toBe(true);
        }
      });
    }

    if (run('BUG3')) {
      await soft('SBH-2292 ข้อ 3 Sign ยาในแถว + รับ Order แล้วยาไปแสดงที่ห้องยา IPD', async () => {
        const med = ITEMS[0];
        // ยาที่ Sign แล้วย้ายไปกลุ่ม "<วันเวลา> สั่งโดย …" ท้ายช่อง (ต้องเลื่อนในช่อง) → หาแถวสุดท้ายของยาตัวนี้ในช่อง ONE DAY ตามตำแหน่ง x
        let medEl: Locator = main.getByText(med.keyword).first();
        const locateMed = async (p: Page = page) => {
          const cont = await columnHead(p, 'CONTINUE').boundingBox();
          const hits = p.getByRole('main').getByText(med.keyword);
          for (let i = (await hits.count()) - 1; i >= 0; i--) {
            const box = await hits.nth(i).boundingBox();
            if (box && cont && box.x < cont.x - 5 && box.y > cont.y) { medEl = hits.nth(i); break; }
          }
          await medEl.scrollIntoViewIfNeeded().catch(() => undefined);
          await p.waitForTimeout(800);
        };
        const card = () => medEl.locator('xpath=ancestor::div[.//button][1]');
        const gql = (op: string) => page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/cortex-api/graphql') && (r.request().postData() ?? '').includes(op), { timeout: 40_000 });
        await openErOrderSummary(page, visit);
        await startClip(page, 'BUG-3');
        await locateMed();
        fs.writeFileSync(`${dumpDir()}/BUG3-buttons-before.txt`, (await card().getByRole('button').allInnerTexts()).join(' | '));
        const sign = card().getByRole('button', { name: 'Sign', exact: true });
        if (await sign.isVisible().catch(() => false)) {
          await markEvidence(clicked(sign, `Sign ยา ${med.code} (รายการเดียว)`));
          await snapEvidence(page, 'ข้อ 3 ก่อนกด — Sign ยาในแถว');
          await clearEvidenceMarks(page);
          const signed = gql('mutation SignIPDOrdersByIds');
          signed.catch(() => undefined);
          await sign.click();
          const res = await signed.catch(() => null);
          note('ข้อ 3 Sign', `SignIPDOrdersByIds ${res?.status() ?? 'ไม่มี response'} ${(await res?.text().catch(() => '') ?? '').slice(0, 160)}`);
          const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).last();
          if (await toast.waitFor({ timeout: 8_000 }).then(() => true, () => false)) {
            await toast.hover().catch(() => undefined);
            await markEvidence(alerted(toast)).catch(() => undefined);
          }
          await snapEvidence(page, 'ข้อ 3 หลังกด — Sign ยาในแถว');
          await clearEvidenceMarks(page);
        }
        // พยาบาลกดรับ (SBH-2321 AC 4: nurse "รับ" รายการเดียว) — หน้าต่างบัญชี Nurse แยก (บัญชี user1 เมนู ⋮ มีแค่ แก้ไข / ยกเลิก)
        const nurse = await openPatientAs(browser, 'Nurse', visit.hn, visit);
        try {
          await openErOrderSummary(nurse, visit);
          await locateMed(nurse);
          await dump(nurse, 'BUG3-nurse-after-sign');
          const btns = await card().getByRole('button').allInnerTexts();
          fs.writeFileSync(`${dumpDir()}/BUG3-nurse-buttons.txt`, btns.join(' | '));
          const row = medEl.locator('xpath=ancestor::div[.//*[contains(text(),"รอพยาบาลรับ") or contains(text(),"รับแล้ว")]][1]');
          let accept = card().getByRole('button', { name: /^รับ/ }).first();
          if (!(await accept.isVisible().catch(() => false))) {
            const kebab = row.locator('.anticon-more').last();
            if (await kebab.isVisible().catch(() => false)) {
              await kebab.click();
              await nurse.waitForTimeout(1_500);
              fs.writeFileSync(`${dumpDir()}/BUG3-nurse-kebab-menu.txt`, (await nurse.locator('.ant-dropdown:visible').allInnerTexts()).join('\n'));
              accept = nurse.locator('.ant-dropdown:visible .ant-dropdown-menu-item').filter({ hasText: /^รับ/ }).first();
            }
          }
          if (await accept.isVisible().catch(() => false)) {
            await markEvidence(clicked(accept, 'รับ Order ยา (Nurse)'));
            await snapEvidence(nurse, 'ข้อ 3 ก่อนกด — Nurse รับ Order ยา');
            await clearEvidenceMarks(nurse);
            const tracker = trackOps(nurse);
            await accept.click();
            await nurse.waitForTimeout(3_000);
            const dlg = nurse.locator('.ant-modal:visible').first();
            if (await dlg.isVisible().catch(() => false)) {
              await dump(nurse, 'BUG3-accept-dialog');
              await dlg.getByRole('button', { name: /ยืนยัน|ตกลง|รับ/ }).last().click().catch(() => undefined);
              await nurse.waitForTimeout(3_000);
            }
            tracker.stop();
            note('ข้อ 3 รับ Order', `คำสั่งที่ส่ง: ${tracker.ops.filter((o) => !/^Get|^\/|ConsultRequests|AdmitOrderByAN/.test(o)).join(', ') || '(ไม่มี)'}`);
            const toast = nurse.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).last();
            if (await toast.waitFor({ timeout: 8_000 }).then(() => true, () => false)) {
              await toast.hover().catch(() => undefined);
              await markEvidence(alerted(toast)).catch(() => undefined);
            }
            await snapEvidence(nurse, 'ข้อ 3 หลังกด — Nurse รับ Order ยา');
            await clearEvidenceMarks(nurse);
            await openErOrderSummary(nurse, visit);
            await locateMed(nurse);
            const chip = medEl.locator('xpath=ancestor::div[.//*[contains(text(),"รับแล้ว") or contains(text(),"รอพยาบาลรับ")]][1]').getByText(/รับแล้ว|รอพยาบาลรับ/).first();
            const chipText = norm(await chip.innerText().catch(() => ''));
            note('ข้อ 3 สถานะแถวยา', chipText || '(ไม่พบชิป)');
            if (chipText) await markEvidence(expected(chip, `สถานะยา: ${chipText}`));
            await snapEvidence(nurse, 'ข้อ 3 — สถานะยาหลัง Nurse รับ');
            await clearEvidenceMarks(nurse);
          } else {
            note('ข้อ 3 รับ Order', `บัญชี Nurse ไม่พบปุ่มรับในแถวยา — ปุ่มที่มี: ${btns.join(' | ') || '(ไม่มี)'}`);
          }
        } finally {
          await nurse.context().close();
        }
        // ห้องยา IPD
        await page.goto('/cortex/pharmacy/ipd/medication-orders');
        const room = main.locator('.ant-select').first();
        await expect(room, 'หน้าห้องยา IPD ต้องให้เลือกห้องยา').toBeVisible({ timeout: 60_000 });
        if (await main.getByText('เลือกห้องยา').first().isVisible().catch(() => false)) {
          await room.click();
          await expect(opts(page).first()).toBeVisible({ timeout: 15_000 });
          fs.writeFileSync(`${dumpDir()}/BUG3-pharmacy-rooms.txt`, (await opts(page).allInnerTexts()).join('\n'));
          const ipd1 = opts(page).filter({ hasText: /ผู้ป่วยใน 1/ }).first();
          const pick = (await ipd1.count()) ? ipd1 : opts(page).filter({ hasText: /ผู้ป่วยใน/ }).first();
          const roomName = norm(await pick.innerText());
          await pick.click();
          const send = main.getByRole('button', { name: 'ส่ง' });
          await markEvidence(filled(room, roomName), clicked(send, 'ส่ง'));
          await snapEvidence(page, 'ข้อ 3 ก่อนกด — เลือกห้องยา');
          await clearEvidenceMarks(page);
          await send.click();
          note('ข้อ 3 ห้องยา', `เลือก ${roomName}`);
        }
        const find = main.getByPlaceholder('ค้นหา AN, HN');
        await expect(find, 'หน้าห้องยา IPD ต้องมีช่องค้นหา AN, HN').toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(3_000);
        await find.fill(visit.hn);
        await find.press('Enter');
        await page.waitForTimeout(6_000);
        await dump(page, 'BUG3-pharmacy');
        fs.writeFileSync(`${dumpDir()}/BUG3-pharmacy-inputs.txt`, (await main.locator('input[placeholder], .ant-select').evaluateAll((els) => els.map((e) => `${e.tagName} ${e.getAttribute('placeholder') ?? ''} ${(e.textContent ?? '').slice(0, 40)}`))).join('\n'));
        const hit = main.getByRole('row').filter({ hasText: visit.hn }).first();
        const listed = await hit.waitFor({ timeout: 15_000 }).then(() => true, () => false);
        const rowText = listed ? norm(await hit.innerText()).slice(0, 160) : '';
        note('ข้อ 3 ห้องยา', listed ? `พบ HN ${visit.hn} ในแท็บ Order รอยืนยัน: ${rowText}` : `ค้น HN ${visit.hn} ไม่พบในแท็บ Order รอยืนยัน`);
        await markEvidence(filled(find, `ค้น HN ${visit.hn}`), ...(listed ? [expected(hit, `ยาของ HN ${visit.hn} (AN ${an}) อยู่ในรายการห้องยา`)] : []));
        await snapEvidence(page, 'ข้อ 3 — ห้องยา IPD');
        await clearEvidenceMarks(page);
        expect(listed, `ยาที่ Sign + รับแล้ว ต้องแสดงที่ห้องยา IPD (AN ${an})`).toBe(true);
      });
    }

    finish();
  });
});
