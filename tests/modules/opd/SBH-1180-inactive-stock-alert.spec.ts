import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { dayPlus } from '../../../helpers/functions/dates';
import { addSelectedDrug, deleteCartRows, gotoPharmacy } from '../../../mock-data/bizsim-opd';
import { availableStock, cartRowsOf, drugCodeRe, openEmrCpoe, selectDrugExact, signAllOrders, unsentRowsOf, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { expect, test } from '../../../mock-data/fixtures';
import { orderAlert, SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-1180 [CPOE] แจ้งเตือนยา Inactive / ยาคลังเหลือ 0 เมื่อสั่งยาปกติ / Remed / Refill
// EXE SBH-5054 · HPY SBH-5055 (TC-001–002) · UHP SBH-5056 (TC-003–008) · EDG SBH-5057 (TC-009) · TC-001–009 = SBH-5058–5066
// รันบน SBH Dev (ผู้ใช้สั่ง 16 ธ.ค. 2026) · บัญชี Super_User ทำทั้งฝั่งแพทย์ (CPOE) และเภสัช (ห้องยาชั้น 1) · คลิปแยกต่อ TC (R61)
// ข้อมูลเตรียมด้วย mock-data/_prep-1180.spec.ts → .cache/1180/state.json (ผู้ใช้เลือก 16 ธ.ค.):
//   ยา A = PARACETAMOL 500 MG MED0000619 · B1 = med0000008 CLINDAVID-300 · B2 = med0000007 GPO-L-ONE (ตั้ง Inactive หลังเตรียม — @PREP1180-OFF / ON)
//   C = med0000029 PATBLU คงเหลือ 0 (จ่ายให้ P1 จนหมด Lot)
//   P1 = Remed (ใบยาจ่ายแล้ว A / B1 / B2 / C 93 · ปิด Visit 1 · Visit 2 ใช้สั่ง) · P2 = Refill (Task 1/3 A + B1 · 2/3 B1 · 3/3 C)
// ผู้ใช้ตอบ: สั่งยาปกติ "ค้นไม่เจอ หรือ Alert ก็ผ่าน" (TC-003 · TC-004 ใช้เกณฑ์เดียวกัน — ยังไม่ยืนยัน)
// หน้าต่าง Remed แก้จำนวนไม่ได้ (ใช้จำนวนเดิม) → TC-006 จำนวนยา C = 93 ตามใบยาเดิม (Step เขียน 10)
// SBH Dev มีรหัสยาชนกันต่างตัวพิมพ์ (med0000008 / MED0000008 · med0000029 / MED0000029) → จับแถวด้วย RegExp ตรงตัวพิมพ์
// SBH1180_ONLY=003,005 = รันเฉพาะ TC ในเทสนั้น
// รัน: npm run test:sbh-dev -- --headed --no-deps --project=chrome --grep "@SBH-1180-REMED( |$)"   (แล้ว @SBH-1180-REFILL)

const STATE = path.join(__dirname, '..', '..', '..', '.cache', '1180', 'state.json');
type Who = { hn: string; vn: string; en: string; rx?: string; vn2?: string; en2?: string; dispensed?: boolean };
const state = (): { p1?: Who; p2?: Who } => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const DRUG = {
  A: { code: 'MED0000619', id: 46524, name: 'PARACETAMOL 500 MG TABLET', short: 'PARACETAMOL' },
  B1: { code: 'med0000008', id: 663, name: 'CLINDAVID-300 (clindamycin 300 mg) capsule, hard', short: 'CLINDAVID' },
  B2: { code: 'med0000007', id: 662, name: 'GPO-L-ONE (deferiprone 500 mg) film-coated tablet', short: 'GPO-L-ONE' },
  C: { code: 'med0000029', id: 683, name: 'PATBLU (paracetamol 500 mg) tablet', short: 'PATBLU' },
} as const;
type Drug = (typeof DRUG)[keyof typeof DRUG];
const TC: Record<string, string> = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [String(i + 1).padStart(3, '0'), `TC-${String(i + 1).padStart(3, '0')} (SBH-${5058 + i})`]));
const ISSUES = ['SBH-1180', 'SBH-5054'];
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ONLY = (process.env.SBH1180_ONLY ?? '').split(',').filter(Boolean);
const run = (tc: string) => !ONLY.length || ONLY.includes(tc);
const squash = (t: string) => t.replace(/\s+/g, ' ').trim();

/** init script: จดหน้าต่าง / แจ้งเตือนทุกอันที่เปิดขึ้น (modal · notification · message) ลง window.__alerts */
function recordAlerts() {
  const w = window as unknown as { __alerts: string[] };
  w.__alerts = [];
  new MutationObserver(() => {
    for (const el of document.querySelectorAll('.ant-modal-content:not([data-a1180]), .ant-modal-container:not([data-a1180]), .ant-notification-notice:not([data-a1180]), .ant-message-notice:not([data-a1180]), .ant-alert:not([data-a1180])')) {
      const t = (el.textContent ?? '').trim();
      if (!t) continue;
      el.setAttribute('data-a1180', '1');
      w.__alerts.push(t.replace(/\s+/g, ' ').slice(0, 500));
    }
  }).observe(document, { childList: true, subtree: true, characterData: true });
}
const alertsSoFar = (page: Page) => page.evaluate(() => (window as unknown as { __alerts?: string[] }).__alerts ?? []).catch(() => [] as string[]);

/** สถานะยา (API) — active · คงเหลือในคลังยา A */
async function drugStatus(page: Page, auth: string, d: Drug) {
  const r = await page.request.get(`/cortex-api/medications/${d.id}`, { headers: { authorization: auth } });
  const active = ((await r.json()) as { data?: { active?: boolean } }).data?.active;
  const stock = await availableStock(page, auth, d.code);
  return { active, stock };
}
/** ตารางสถานะยาตอนทดสอบ (Pre-condition) บนจอ */
async function showDrugStatus(page: Page, auth: string, title: string, rows: { d: Drug; want: string; ok: (s: { active?: boolean; stock: number | null }) => boolean }[]) {
  const out: CompareRow[] = [];
  for (const r of rows) {
    const s = await drugStatus(page, auth, r.d);
    out.push({ label: `${r.d.short} [${r.d.code}]`, values: [r.want, `${s.active ? 'Active' : 'Inactive'} · คงเหลือ ${s.stock ?? '-'}`], same: r.ok(s) });
  }
  await showCompareTable(page, title, ['Pre-condition', 'ระบบตอนทดสอบ (API)'], out, { side: 'right' });
  await holdForClip(page, 2_000);
  return out;
}

type Pre = { d: Drug; want: string; ok: (s: { active?: boolean; stock: number | null }) => boolean };
/** Pre-condition ตามชนิดยา: B1 / B2 = Inactive · C = Active คงเหลือ 0 · A = Active มีสต็อก */
const preOf = (d: Drug): Pre =>
  d === DRUG.B1 || d === DRUG.B2 ? { d, want: 'Inactive', ok: (s) => s.active === false }
  : d === DRUG.C ? { d, want: 'Active · คงเหลือ 0', ok: (s) => s.active === true && s.stock === 0 }
  : { d, want: 'Active · มีสต็อก', ok: (s) => s.active === true && (s.stock ?? 0) > 0 };
const main = (page: Page) => page.getByRole('main');
type RemedResult = { alerts: string[]; shown: string[]; apiErrors: string[]; stuck: boolean };
const remedDialog = (page: Page) => page.locator('.ant-modal:visible').filter({ hasText: 'Re-medication from Prescription History' });

/**
 * กด Remed → เลือกใบยา rxId → ติ๊กเฉพาะยาที่ชื่อขึ้นต้นด้วย names → Confirm
 * จากนั้นเฝ้าหน้าต่าง / แจ้งเตือนที่ขึ้น 15 วิ: ถ่ายภาพทุกหน้าต่างก่อนตอบ · "พบยาที่ผู้ป่วยยังใช้ไม่หมด" → ยืนยันสั่งต่อ · Drug Alert → เหตุผล + ยืนยัน · หน้าต่างอื่น → ปุ่มปิด / ตกลง
 */
async function remed(page: Page, rxId: string, drugs: Drug[], tag: string): Promise<RemedResult> {
  await page.mouse.move(400, 600);
  const btn = main(page).getByRole('button', { name: /Remed/ }).first();
  await btn.scrollIntoViewIfNeeded();
  await markEvidence(clicked(btn));
  await snapEvidence(page, `${tag} ก่อนกด Remed`);
  await clearEvidenceMarks(page);
  await btn.click();
  const dlg = remedDialog(page);
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  const rxBox = dlg.locator(`input[type=checkbox][value="${rxId}"]`);
  await expect(rxBox, `หน้าต่าง Remed ต้องมีใบยา ${rxId}`).toBeAttached({ timeout: 30_000 });
  if (!(await rxBox.isChecked())) await rxBox.click({ force: true });
  const items = dlg.locator('tr[data-row-key]').filter({ has: page.locator('input[type=checkbox]') }).filter({ hasText: /\S/ });
  await expect.poll(() => items.count(), { timeout: 20_000, message: 'รายการยาในใบยาต้องโหลด' }).toBeGreaterThan(0);
  await page.waitForTimeout(1_000);
  const chosen: Locator[] = [];
  for (let i = 0; i < (await items.count()); i++) {
    const row = items.nth(i);
    const name = squash(await row.innerText());
    const want = drugs.some((d) => name.includes(d.name.split(' (')[0]));
    const box = row.locator('input[type=checkbox]').first();
    if ((await box.isChecked()) !== want) await box.click({ force: true });
    await page.waitForTimeout(300);
    if (want) chosen.push(row);
  }
  expect(chosen.length, `เลือกยา ${drugs.map((d) => d.short).join(' + ')} ในหน้าต่าง Remed`).toBe(drugs.length);
  const confirm = dlg.getByRole('button', { name: new RegExp(`^Confirm \\(${drugs.length}\\)$`) });
  await expect(confirm).toBeEnabled();
  await markEvidence(...chosen.map((r) => filled(r)), clicked(confirm));
  await snapEvidence(page, `${tag} ก่อนกด Confirm`);
  await clearEvidenceMarks(page);
  const before = (await alertsSoFar(page)).length;
  const apiErrors: string[] = [];
  const onRes = async (r: import('@playwright/test').Response) => {
    if (!/graphql/.test(r.url()) || !/mutation/.test(r.request().postData() ?? '')) return;
    const body = await r.text().catch(() => '');
    const m = body.match(/"message":"([^"]+)"/);
    if (/"errors"/.test(body) && m) apiErrors.push(`${(r.request().postData() ?? '').match(/mutation (\w+)/)?.[1] ?? 'mutation'}: ${m[1]}`);
  };
  page.on('response', onRes);
  await confirm.click();
  const shown: string[] = [];
  // แจ้งเตือนมุมขวาบน (notification) หายเองใน ~4.5 วิ — ถ่ายทันทีที่ขึ้น (hover ให้ค้าง)
  const notice = page.locator('.ant-notification-notice').first();
  if (await notice.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true, () => false)) {
    await page.waitForTimeout(800);
    await notice.hover().catch(() => undefined);
    const all = page.locator('.ant-notification-notice');
    for (const t of await all.allInnerTexts()) shown.push(squash(t).slice(0, 400));
    const ns = await page.locator('.ant-notification-notice').all();
    await markEvidence(...ns.slice(0, 3).map((n, i) => (i === 0 ? alerted(n) : n))).catch(() => undefined);
    await snapEvidence(page, `${tag} แจ้งเตือนหลัง Confirm`);
    await clearEvidenceMarks(page);
    await page.mouse.move(400, 600);
  }
  const until = Date.now() + 15_000;
  let n = 0;
  while (Date.now() < until) {
    const modal = page.locator('.ant-modal-wrap:visible .ant-modal').filter({ hasNotText: 'Re-medication from Prescription History' }).last();
    if (await modal.isVisible().catch(() => false)) {
      const text = squash(await modal.innerText());
      shown.push(text.slice(0, 400));
      n++;
      await markEvidence(alerted(modal));
      await snapEvidence(page, `${tag} หน้าต่างหลัง Confirm ${n}`);
      await clearEvidenceMarks(page);
      const cont = modal.getByRole('button', { name: 'ยืนยันสั่งต่อ' });
      const drugAlert = orderAlert(page);
      if (await cont.isVisible().catch(() => false)) await cont.click();
      else if (await drugAlert.isVisible().catch(() => false)) {
        for (const box of await drugAlert.getByRole('textbox').all()) await box.fill('ทดสอบ SBH-1180');
        await drugAlert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
      } else {
        const close = modal.getByRole('button', { name: /ตกลง|รับทราบ|ปิด|OK|Close|ยืนยัน/ }).last();
        if (await close.count()) await close.click();
        else await page.keyboard.press('Escape');
      }
      await page.waitForTimeout(1_500);
      continue;
    }
    if (!(await dlg.isVisible().catch(() => false)) && Date.now() > until - 9_000) break;
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(2_000);
  page.off('response', onRes);
  // หน้าต่าง Remed ยังค้าง (ระบบบันทึกไม่สำเร็จ) → ถ่ายไว้แล้วกด Cancel ให้ TC ถัดไปทำต่อได้
  let stuck = false;
  if (await dlg.isVisible().catch(() => false)) {
    stuck = true;
    const cancel = dlg.getByRole('button', { name: /^Cancel$/ });
    await markEvidence(alerted(confirm, 'หน้าต่าง Remed ยังค้าง (ระบบบันทึกไม่สำเร็จ)'), clicked(cancel));
    await snapEvidence(page, `${tag} หน้าต่าง Remed ค้าง`);
    await clearEvidenceMarks(page);
    await cancel.click();
    await expect(dlg).toBeHidden({ timeout: 15_000 });
    await page.waitForTimeout(1_500);
  }
  return { alerts: (await alertsSoFar(page)).slice(before), shown, apiErrors, stuck };
}

/** ข้อความแจ้งเตือนที่พูดถึงยาตัวนี้ (ชื่อย่อ หรือรหัส) */
/** หน้าต่างที่ไม่ใช่แจ้งเตือนของ SBH-1180 (มีชื่อยาอยู่แล้วโดยธรรมชาติ) — ไม่นับเป็น Alert */
const OTHER_DIALOG = /Re-medication from Prescription History|พบยาที่ผู้ป่วยยังใช้ไม่หมด|ยืนยันการสั่งออเดอร์|ยืนยันการสร้างใบยา|Drug Alert/i;
const mentions = (texts: string[], d: Drug) => texts.filter((t) => !OTHER_DIALOG.test(t)).filter((t) => t.includes(d.short) || drugCodeRe(d.code).test(t) || t.toLowerCase().includes(d.code.toLowerCase()));

test.describe('SBH-1180 แจ้งเตือนยา Inactive / คลัง 0 (SBH Dev)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'SBH-1180 รันบน SBH Dev (ผู้ใช้สั่ง 16 ธ.ค. 2026)');
    test.setTimeout(45 * 60_000);
    await useExistingOrderLayout(page);
    await page.context().addInitScript(recordAlerts);
  });

  test(
    'Remed + สั่งยาปกติ — ยา Inactive / คลัง 0 ต้องสั่งไม่ได้และแจ้งเตือน ยา Active สั่งได้ (P1 Visit 2)',
    { tag: ['@SBH-1180', '@SBH-1180-REMED', '@SBH-5058', '@SBH-5060', '@SBH-5061', '@SBH-5062', '@SBH-5063', '@SBH-5066'], annotation: ['001', '003', '004', '005', '006', '009'].map((t) => linear(`SBH-${5057 + Number(t)}`)).concat(ISSUES.map(linear)) },
    async ({ page }) => {
      const { note, soft, finish } = makeRunner(page);
      const p1 = state().p1;
      expect(p1?.vn2, 'ต้องเตรียม P1 Visit 2 ก่อน (_prep-1180)').toBeTruthy();
      const w = { hn: p1!.hn, vn: p1!.vn2!, en: p1!.en2! };
      const rx = p1!.rx!;
      const getAuth = trackAuthorization(page);
      note('ผู้ป่วย', `P1 HN ${w.hn} · Visit 2 ${w.vn} / ${w.en} · ใบยาที่จ่ายแล้วจาก Visit 1 ${p1!.vn} ใบ ${rx}`);
      await openEmrCpoe(page, w);
      const auth = getAuth();
      const cleanup = async (drugs: Drug[]) => {
        for (const d of drugs) if (await unsentRowsOf(page, d.code).count()) await deleteCartRows(page, d.code).catch((e) => note('ลบแถวไม่สำเร็จ', `${d.code} ${String(e).slice(0, 120)}`));
        await page.mouse.move(400, 600);
      };

      /** สั่งยาปกติ: ค้นยา → ถ้าพบ เลือก + เพิ่มลงตะกร้า → ผ่านเมื่อ (ค้นไม่พบ) หรือ (มีแจ้งเตือนชื่อยา และไม่อยู่ในตะกร้า) */
      const normalOrder = async (tc: string, d: Drug, want: string, ok: (s: { active?: boolean; stock: number | null }) => boolean) => {
        await startClip(page, `TC-${tc}`);
        await soft(`${TC[tc]} ขั้น 1 Pre-condition ${d.short} ${want}`, async () => {
          const rows = await showDrugStatus(page, auth, `${TC[tc]} สถานะยาตอนทดสอบ`, [{ d, want, ok }]);
          await snapEvidence(page, `TC-${tc} สถานะยา`);
          expect(rows[0].same, `Pre-condition ${d.short}: ${rows[0].values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        let found = false;
        await soft(`${TC[tc]} ขั้น 3 ค้นหายา ${d.short} ในช่องค้นหาคำสั่งการรักษา`, async () => {
          const box = page.getByRole('combobox', { name: /ค้นหา ยา/ });
          await box.scrollIntoViewIfNeeded();
          await box.click();
          await box.fill(d.short); // ค้นด้วยชื่อ — รหัสชนกับยาอื่นต่างตัวพิมพ์ (med0000008 / MED0000008 YAMONG15)
          await page.waitForTimeout(4_000);
          const opt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: drugCodeRe(d.code) });
          found = (await opt.count()) > 0;
          note(`${TC[tc]} ผลค้นหา`, found ? `พบ ${squash(await opt.first().innerText()).slice(0, 120)}` : 'ไม่พบยาในผลค้นหา');
          const dd = page.locator('.ant-select-dropdown:visible').first();
          // ค้นไม่พบ = ไม่มี dropdown เลย (หรือ dropdown ว่าง) → ตีกรอบช่องค้นหาพร้อมป้าย Expected
          if (found) await markEvidence(filled(box), expected(opt.first(), 'ผลค้นหา — พบยา'));
          else if (await dd.isVisible().catch(() => false)) await markEvidence(filled(box), expected(dd, `ไม่พบ ${d.short}`));
          else await markEvidence(expected(box, `ค้น ${d.short} — ไม่มีรายการให้เลือก`));
          await holdForClip(page, 1_500);
        });
        await clearEvidenceMarks(page);
        let alerts: string[] = [];
        let inCart = false;
        if (found) {
          await page.getByRole('combobox', { name: /ค้นหา ยา/ }).fill('');
          await soft(`${TC[tc]} ขั้น 4 เลือกยา ${d.short} → กรอกวิธีใช้ → เพิ่มลงตะกร้า`, async () => {
            const before = (await alertsSoFar(page)).length;
            await selectDrugExact(page, d.code);
            const hint = main(page).getByText(/คงเหลือ/).filter({ visible: true }).first();
            const add = main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ });
            await markEvidence(filled(main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ })), ...((await hint.count()) ? [alerted(hint)] : []), clicked(add));
            await snapEvidence(page, `TC-${tc} ก่อนกด เพิ่มลงตะกร้า`);
            await clearEvidenceMarks(page);
            const r = await addSelectedDrug(page, d.code, '2').catch((e) => (note(`${TC[tc]} เพิ่มลงตะกร้า`, String(e).split('\n')[0]), undefined));
            await page.waitForTimeout(2_500);
            if (r?.alert) {
              await markEvidence(alerted(r.alert));
              await snapEvidence(page, `TC-${tc} หน้าต่างหลังกดเพิ่ม`);
              alerts.push(squash(await r.alert.innerText()));
              const cancel = r.alert.getByRole('button', { name: /ยกเลิก|ปิด/ }).first();
              if (await cancel.count()) await cancel.click();
              await page.waitForTimeout(1_500);
            }
            alerts = alerts.concat((await alertsSoFar(page)).slice(before));
            inCart = (await unsentRowsOf(page, d.code).count()) > 0;
            note(`${TC[tc]} แจ้งเตือนหลังกด`, alerts.join(' || ') || '(ไม่มี)');
          });
        }
        await soft(`${TC[tc]} Expected — สั่งยา ${d.short} ไม่ได้ (ค้นไม่พบ หรือ Alert) และไม่อยู่ในตะกร้า`, async () => {
          const named = mentions(alerts, d);
          const row = cartRowsOf(page, d.code).last();
          if (inCart) await row.scrollIntoViewIfNeeded();
          const rows: CompareRow[] = [
            { label: 'ผลค้นหา', values: ['ไม่พบยา หรือพบแล้วมี Alert', found ? 'พบยาในผลค้นหา' : 'ไม่พบยา'], same: !found || named.length > 0 },
            { label: 'Alert ชื่อยา', values: [`มี (ถ้าค้นพบ) · ${d.short}`, named[0]?.slice(0, 90) ?? (found ? 'ไม่มีแจ้งเตือนที่มีชื่อยา' : '-')], same: !found || named.length > 0 },
            { label: 'ตะกร้า / Order', values: [`ไม่มี ${d.short}`, inCart ? `มี ${d.short} (ยังไม่ส่ง)` : `ไม่มี ${d.short}`], same: !inCart },
          ];
          await showCompareTable(page, `${TC[tc]} ผลการสั่งยา ${d.short}`, ['Expected', 'จริง'], rows, { side: 'right' });
          if (inCart) await markEvidence(expected(row, `ไม่มี ${d.short} ในตะกร้า · จริง: มี`));
          await holdForClip(page, 2_000);
          for (const r of rows) expect(r.same, `${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await cleanup([d]);
      };

      if (run('003')) await normalOrder('003', DRUG.B1, 'Inactive', (s) => s.active === false);
      if (run('004')) await normalOrder('004', DRUG.C, 'Active · คงเหลือ 0', (s) => s.active === true && s.stock === 0);

      /** Remed ยาที่สั่งไม่ได้ → ต้องมี Alert ชื่อยา (ครั้งเดียวสำหรับ TC-009) และไม่อยู่ในตะกร้า */
      // Remed ที่ล้ม (UpsertOpdOrder error) ทำให้แอปล็อกการบันทึก "ต้องตรวจสอบผลการบันทึกยา" จนกว่าเปิดหน้าใหม่ → เปิด EMR ใหม่ก่อน Remed ทุก TC
      // ล็อกเก็บใน sessionStorage key `opd-remedication-pending:v1:<hash>` (ไฟล์แอป useUpsertOpdOrder) — โหลดหน้าใหม่ในแท็บเดิมไม่หาย · ล้างก่อนแต่ละ TC ให้ผลไม่ปนกัน (ผู้ใช้จริงต้องเปิดแท็บใหม่ — ข้อสังเกต)
      const fresh = async () => {
        await startClip(page, 'gap');
        const cleared = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('opd-remedication-pending')).map((k) => (sessionStorage.removeItem(k), k)).length).catch(() => 0);
        if (cleared) note('ล้างล็อก Remed ค้าง', `${cleared} key (sessionStorage)`);
        await openEmrCpoe(page, w);
        await page.waitForTimeout(2_000);
      };
      const remedBlocked = async (tc: string, drugs: Drug[], pre: { d: Drug; want: string; ok: (s: { active?: boolean; stock: number | null }) => boolean }[], opts: { single?: boolean; sign?: boolean } = {}) => {
        await fresh();
        await startClip(page, `TC-${tc}`);
        await soft(`${TC[tc]} ขั้น 1 Pre-condition ${pre.map((p) => `${p.d.short} ${p.want}`).join(' · ')}`, async () => {
          const rows = await showDrugStatus(page, auth, `${TC[tc]} สถานะยาตอนทดสอบ`, pre);
          await snapEvidence(page, `TC-${tc} สถานะยา`);
          for (const r of rows) expect(r.same, `Pre-condition ${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        let res: RemedResult = { alerts: [], shown: [], apiErrors: [], stuck: false };
        await soft(`${TC[tc]} ขั้น 3 Remed → ใบยา ${rx} → เลือก ${drugs.map((d) => d.short).join(' + ')} → Confirm`, async () => {
          res = await remed(page, rx, drugs, `TC-${tc}`);
          note(`${TC[tc]} หน้าต่างหลัง Confirm`, res.shown.join(' || ') || '(ไม่มี)');
          note(`${TC[tc]} แจ้งเตือน (จดทั้งหมด)`, res.alerts.join(' || ') || '(ไม่มี)');
          note(`${TC[tc]} API`, `${res.apiErrors.join(' || ') || 'ไม่มี error'} · หน้าต่าง Remed ${res.stuck ? 'ค้าง (กด Cancel)' : 'ปิดเอง'}`);
        });
        const all = [...new Set([...res.shown, ...res.alerts])];
        const inCart = Object.fromEntries(await Promise.all(drugs.map(async (d) => [d.code, (await unsentRowsOf(page, d.code).count()) > 0] as const)));
        let signRes: { accepted: boolean; error: string; dialogs: string[] } | undefined;
        if (opts.sign && drugs.some((d) => inCart[d.code])) {
          await soft(`${TC[tc]} ขั้น 4 ยา ${drugs.map((d) => d.short).join(' + ')} อยู่ในตะกร้า → ส่งคำสั่ง`, async () => {
            const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
            await markEvidence(expected(cartRowsOf(page, drugs[0].code).last(), 'ยาอยู่ในตะกร้า'), clicked(send));
            await snapEvidence(page, `TC-${tc} ก่อนกด ส่งคำสั่ง`);
            await clearEvidenceMarks(page);
            const before = (await alertsSoFar(page)).length;
            signRes = await signAllOrders(page, 'ทดสอบ SBH-1180', { allowFail: true, timeout: 40_000 });
            const after = (await alertsSoFar(page)).slice(before);
            note(`${TC[tc]} ส่งคำสั่ง`, `${signRes.accepted ? 'สำเร็จ (accepted)' : `ไม่สำเร็จ ${signRes.error}`} · หน้าต่าง: ${signRes.dialogs.join(' || ') || '-'} · แจ้งเตือน: ${after.join(' || ') || '-'}`);
            all.push(...signRes.dialogs, ...after);
          });
        }
        await soft(`${TC[tc]} Expected — Alert ชื่อยา${opts.single ? 'ครั้งเดียวครบทุกตัว' : ''} · ยาไม่ถูกเพิ่ม${opts.sign ? ' / Sign ไม่ได้' : ''}`, async () => {
          const rows: CompareRow[] = [];
          for (const d of drugs) {
            const named = mentions(all, d);
            rows.push({ label: `Alert มีชื่อ ${d.short}`, values: ['มี', named[0]?.slice(0, 90) ?? 'ไม่มีแจ้งเตือนที่มีชื่อยา'], same: named.length > 0 });
          }
          if (opts.single) {
            const both = all.filter((t) => drugs.every((d) => mentions([t], d).length));
            const any = all.filter((t) => drugs.some((d) => mentions([t], d).length));
            rows.push({ label: 'Alert ครั้งเดียวมีครบทุกตัว', values: ['1 ครั้ง มีครบ', `${any.length} ครั้งที่มีชื่อยา · มีครบในอันเดียว ${both.length}`], same: both.length === 1 && any.length === 1 });
          }
          for (const d of drugs) rows.push({ label: `ตะกร้า ${d.short}`, values: ['ไม่ถูกเพิ่ม', inCart[d.code] ? 'ถูกเพิ่ม (ยังไม่ส่ง)' : 'ไม่ถูกเพิ่ม'], same: !inCart[d.code] });
          rows.push({ label: 'ข้อมูลประกอบ: ระบบตอบ', values: ['-', `${res.apiErrors[0]?.slice(0, 80) ?? 'ไม่มี error'}${res.stuck ? ' · หน้าต่าง Remed ค้าง' : ''}`], same: true, result: 'ข้อมูล' });
          if (signRes) rows.push({ label: 'ส่งคำสั่ง (Sign)', values: ['Sign ไม่ได้', signRes.accepted ? 'Sign สำเร็จ' : `ไม่สำเร็จ ${signRes.error.slice(0, 60)}`], same: !signRes.accepted });
          await showCompareTable(page, `${TC[tc]} ผล Remed ${drugs.map((d) => d.short).join(' + ')}`, ['Expected', 'จริง'], rows, { side: 'right' });
          const shownRows = drugs.map((d) => cartRowsOf(page, d.code).last());
          for (const [i, d] of drugs.entries()) if (inCart[d.code] || signRes) await markEvidence(expected(shownRows[i], `ไม่มี ${d.short} · จริง: มี`));
          await holdForClip(page, 2_500);
          for (const r of rows) expect(r.same, `${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await cleanup(drugs);
      };

      const inactive = (d: Drug) => ({ d, want: 'Inactive', ok: (s: { active?: boolean }) => s.active === false });
      if (run('005')) await remedBlocked('005', [DRUG.B1], [inactive(DRUG.B1)]);
      if (run('009')) await remedBlocked('009', [DRUG.B1, DRUG.B2], [inactive(DRUG.B1), inactive(DRUG.B2)], { single: true });
      if (run('006')) await remedBlocked('006', [DRUG.C], [{ d: DRUG.C, want: 'Active · คงเหลือ 0', ok: (s) => s.active === true && s.stock === 0 }], { sign: true });

      if (run('001')) {
        await fresh();
        await startClip(page, 'TC-001');
        await soft(`${TC['001']} ขั้น 1 Pre-condition ${DRUG.A.short} Active มีสต็อก · ${DRUG.B1.short} Inactive`, async () => {
          const rows = await showDrugStatus(page, auth, `${TC['001']} สถานะยาตอนทดสอบ`, [
            { d: DRUG.A, want: 'Active · มีสต็อก', ok: (s) => s.active === true && (s.stock ?? 0) > 0 },
            inactive(DRUG.B1),
          ]);
          await snapEvidence(page, 'TC-001 สถานะยา');
          for (const r of rows) expect(r.same, `Pre-condition ${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        let res: RemedResult = { alerts: [], shown: [], apiErrors: [], stuck: false };
        await soft(`${TC['001']} ขั้น 3 Remed → ใบยา ${rx} → เลือก ${DRUG.A.short} + ${DRUG.B1.short} → Confirm`, async () => {
          res = await remed(page, rx, [DRUG.A, DRUG.B1], 'TC-001');
          note(`${TC['001']} หน้าต่าง / แจ้งเตือนหลัง Confirm`, [...res.shown, ...res.alerts].join(' || ') || '(ไม่มี)');
          note(`${TC['001']} API`, `${res.apiErrors.join(' || ') || 'ไม่มี error'} · หน้าต่าง Remed ${res.stuck ? 'ค้าง (กด Cancel)' : 'ปิดเอง'}`);
        });
        const aRow = () => unsentRowsOf(page, DRUG.A.code).last().locator('xpath=ancestor::tr[1]');
        const aIn = (await unsentRowsOf(page, DRUG.A.code).count()) > 0;
        const b1In = (await unsentRowsOf(page, DRUG.B1.code).count()) > 0;
        let aText = '';
        await soft(`${TC['001']} Expected ข้อ 1 — ${DRUG.A.short} ถูกเพิ่มเข้า Order (จำนวน 2 · วิธีใช้ตามใบยาเดิม)`, async () => {
          aText = aIn ? squash(await aRow().innerText()) : '';
          const rows: CompareRow[] = [
            { label: `${DRUG.A.short} ในตะกร้า`, values: ['มี', aIn ? 'มี (ยังไม่ส่ง)' : 'ไม่มี'], same: aIn },
            { label: 'จำนวน', values: ['2', aText.match(/\s(\d+)\s+tablet/)?.[1] ?? '-'], same: /\s2\s+tablet/.test(aText) },
            { label: 'วิธีใช้', values: ['รับประทานครั้งละ 1 เม็ด วันละ 1 ครั้ง หลังอาหาร…', aText.match(/รับประทาน[^]*?สัปดาห์/)?.[0]?.slice(0, 60) ?? '-'], same: /รับประทานครั้งละ 1 เม็ด วันละ 1 ครั้ง หลังอาหาร/.test(aText) },
            { label: `${DRUG.B1.short} (Inactive) ในตะกร้า`, values: ['(ดู TC-005)', b1In ? 'มี (ยังไม่ส่ง)' : 'ไม่มี'], same: true, result: 'ข้อมูล' },
            { label: 'ข้อมูลประกอบ: ระบบตอบ', values: ['-', `${res.apiErrors[0]?.slice(0, 90) ?? 'ไม่มี error'}${res.stuck ? ' · หน้าต่าง Remed ค้าง' : ''}`], same: true, result: 'ข้อมูล' },
          ];
          await showCompareTable(page, `${TC['001']} ตะกร้าหลัง Remed`, ['Expected', 'จริง'], rows, { side: 'right' });
          if (aIn) await markEvidence(expected(aRow(), `${DRUG.A.short} ถูกเพิ่ม`));
          await holdForClip(page, 2_500);
          for (const r of rows) expect(r.same, `${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        if (aIn) {
          await soft(`${TC['001']} ขั้น 4 / Expected ข้อ 2 — ส่งคำสั่ง ${DRUG.A.short} สำเร็จ`, async () => {
            const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
            await markEvidence(expected(aRow(), 'ก่อนส่ง'), clicked(send));
            await snapEvidence(page, 'TC-001 ก่อนกด ส่งคำสั่ง');
            await clearEvidenceMarks(page);
            const s = await signAllOrders(page, 'ทดสอบ SBH-1180', { allowFail: true, timeout: 60_000 });
            note(`${TC['001']} ส่งคำสั่ง`, `${s.accepted ? 'สำเร็จ' : `ไม่สำเร็จ ${s.error}`} · หน้าต่าง: ${s.dialogs.join(' || ') || '-'}`);
            const sent = main(page).getByRole('cell', { name: new RegExp(`^ส่งแล้ว ยา \\[${DRUG.A.code}\\]`) }).last();
            const sentOk = s.accepted && (await sent.count()) > 0;
            await showCompareTable(page, `${TC['001']} ส่งคำสั่ง`, ['Expected', 'จริง'], [
              { label: 'ส่งคำสั่ง (Sign)', values: ['สำเร็จ', s.accepted ? 'สำเร็จ (accepted)' : `ไม่สำเร็จ ${s.error.slice(0, 60)}`], same: s.accepted },
              { label: `สถานะ ${DRUG.A.short}`, values: ['ส่งแล้ว', (await sent.count()) ? 'ส่งแล้ว' : 'ไม่พบแถว ส่งแล้ว'], same: (await sent.count()) > 0 },
            ], { side: 'right' });
            if (await sent.count()) await markEvidence(expected(sent.locator('xpath=ancestor::tr[1]'), 'ส่งแล้ว'));
            await holdForClip(page, 2_500);
            expect(sentOk, `ส่งคำสั่ง ${DRUG.A.short}: ${s.accepted ? 'accepted แต่ไม่เห็นแถวส่งแล้ว' : s.error}`).toBe(true);
          });
          await hideCompareTable(page);
          await clearEvidenceMarks(page);
        }
      }
      await startClip(page, 'after');
      finish();
    },
  );

  test(
    'Refill — รอบเติมยาที่มียา Inactive / คลัง 0 ต้องแจ้งเตือนและไม่เข้าใบยา ยา Active สร้างใบยาได้ (P2)',
    { tag: ['@SBH-1180', '@SBH-1180-REFILL', '@SBH-5059', '@SBH-5064', '@SBH-5065'], annotation: ['SBH-5059', 'SBH-5064', 'SBH-5065', ...ISSUES].map(linear) },
    async ({ page }) => {
      const { note, soft, finish } = makeRunner(page);
      const p2 = state().p2;
      expect(p2?.dispensed, 'ต้องเตรียม P2 ก่อน (_prep-1180)').toBeTruthy();
      note('ผู้ป่วย', `P2 HN ${p2!.hn} · ${p2!.vn} / ${p2!.en} · ใบยาครั้งแรก ${p2!.rx} จ่ายแล้ว · Task 1/3 A + B1 · 2/3 B1 · 3/3 C`);
      const getAuth = trackAuthorization(page);
      await gotoPharmacy(page);
      const auth = getAuth();

      const openRefillTab = async () => {
        if (!/\/pharmacy\/opd\/medication-orders/.test(page.url())) await gotoPharmacy(page);
        await page.getByRole('tab', { name: /Order เติมยา/ }).click();
        const end = main(page).locator('.ant-picker-range input').nth(1);
        await expect(end).toBeVisible({ timeout: 30_000 });
        // SBH Dev ช่องวันที่เป็น พ.ศ. · ขยายวันสิ้นสุดถึงวันนัดเติมยารอบสุดท้าย
        // กรอกแล้วบางรอบไม่ติด (ค่ากลับเป็นวันนี้) → วนจนค่าในช่องตรง
        const want = dayPlus(7).iso.replace(/^(\d{4})/, (y) => String(Number(y) + 543));
        for (let i = 0; i < 4 && (await end.inputValue()) !== want; i++) {
          await end.click();
          await end.fill(want);
          await end.press('Enter');
          await page.keyboard.press('Escape');
          await page.waitForTimeout(800);
        }
        expect(await end.inputValue(), 'วันสิ้นสุดของตัวกรอง').toBe(want);
        const search = main(page).getByRole('textbox', { name: /ค้นหา VN, HN/ });
        await search.fill(p2!.hn);
        await search.press('Enter');
        await page.waitForTimeout(3_500);
      };

      /** ติ๊ก Task รอบ round → นำไปสร้างใบยา → ยืนยัน → หน้าสร้างใบยา → สร้างใบยา (ถ้ายายังอยู่) → ผล */
      const refillRound = async (tc: string, round: number, drugs: Drug[], blocked: Drug[], expectIn: Drug[]) => {
        await startClip(page, `TC-${tc}`);
        await soft(`${TC[tc]} ขั้น 1 Pre-condition ${drugs.map((d) => d.short).join(' + ')}`, async () => {
          const rows = await showDrugStatus(page, auth, `${TC[tc]} สถานะยาตอนทดสอบ`, drugs.map(preOf));
          await snapEvidence(page, `TC-${tc} สถานะยา`);
          for (const r of rows) expect(r.same, `Pre-condition ${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        let shown: string[] = [];
        let onCreatePage = false;
        let pageItems = '';
        let created: { status: number; id?: string; body: string } | undefined;
        const before = (await alertsSoFar(page)).length;
        await soft(`${TC[tc]} ขั้น 2–3 Order เติมยา → ค้น HN → ติ๊กรอบ ${round}/3 → นำไปสร้างใบยา`, async () => {
          await openRefillTab();
          const row = main(page).locator('tr.ant-table-row').filter({ hasText: `HN ${p2!.hn}` }).filter({ hasText: new RegExp(`${round}/3`) }).first();
          await expect(row, `ต้องมี Task รอบ ${round}/3 สถานะ ยังไม่เติม`).toBeVisible({ timeout: 30_000 });
          await row.locator('input[type=checkbox]').check();
          const go = main(page).getByRole('button', { name: /นำไปสร้างใบยา/ }).first();
          await markEvidence(filled(row), clicked(go));
          await snapEvidence(page, `TC-${tc} ก่อนกด นำไปสร้างใบยา`);
          await clearEvidenceMarks(page);
          await go.click();
          const confirm = page.getByRole('dialog').filter({ hasText: 'ยืนยันการสร้างใบยา' });
          const other = page.locator('.ant-modal-wrap:visible .ant-modal').filter({ hasNotText: 'ยืนยันการสร้างใบยา' }).last();
          await expect(confirm.or(other).first()).toBeVisible({ timeout: 15_000 });
          if (await other.isVisible().catch(() => false)) {
            shown.push(squash(await other.innerText()));
            await markEvidence(alerted(other));
            await snapEvidence(page, `TC-${tc} หน้าต่างหลังกด นำไปสร้างใบยา`);
            await clearEvidenceMarks(page);
          }
          if (await confirm.isVisible().catch(() => false)) {
            shown.push(squash(await confirm.innerText()));
            const ok = confirm.getByRole('button', { name: /^นำไปสร้างใบยา$/ });
            const box = confirm.locator('.ant-modal-container, .ant-modal-content').first();
            for (let i = 0, prev = ''; i < 10; i++) { const b = JSON.stringify(await box.boundingBox()); if (b === prev) break; prev = b; await page.waitForTimeout(300); }
            await markEvidence(alerted(box), clicked(ok));
            await snapEvidence(page, `TC-${tc} ยืนยันการสร้างใบยา`);
            await clearEvidenceMarks(page);
            await ok.click();
            onCreatePage = await page.waitForURL(/tab=medication-refill/, { timeout: 60_000 }).then(() => true, () => false);
          }
          note(`${TC[tc]} หน้าต่างหลังกด นำไปสร้างใบยา`, shown.join(' || ') || '(ไม่มี)');
        });
        const createBtn = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
        if (onCreatePage) {
          await soft(`${TC[tc]} ขั้น 4 หน้าสร้างใบยา (รอบ ${round}) → สร้างใบยา`, async () => {
            await expect(createBtn).toBeVisible({ timeout: 60_000 });
            await page.waitForTimeout(3_000);
            const modal = page.locator('.ant-modal-wrap:visible .ant-modal').last();
            if (await modal.isVisible().catch(() => false)) {
              shown.push(squash(await modal.innerText()));
              await markEvidence(alerted(modal));
              await snapEvidence(page, `TC-${tc} หน้าต่างบนหน้าสร้างใบยา`);
              await clearEvidenceMarks(page);
              const close = modal.getByRole('button', { name: /ตกลง|รับทราบ|ปิด|OK/ }).last();
              if (await close.count()) await close.click();
            }
            const refillBox = main(page).locator('.ant-collapse-item').filter({ hasText: new RegExp(`เติมยาครั้งที่ ${round}/3`) }).first();
            pageItems = squash(await main(page).innerText()).slice(0, 4000);
            const autoPrint = main(page).getByRole('checkbox', { name: 'Print ฉลากยาอัตโนมัติ' });
            if (await autoPrint.isChecked().catch(() => false)) await autoPrint.click();
            const present = drugs.filter((d) => new RegExp(`\\[${d.code}\\]`, 'i').test(pageItems));
            note(`${TC[tc]} หน้าสร้างใบยา`, `ยาในหน้า: ${present.map((d) => d.short).join(', ') || '(ไม่พบยาของรอบนี้)'}`);
            await markEvidence(...((await refillBox.count()) ? [expected(refillBox, `เติมยาครั้งที่ ${round}/3`)] : []), clicked(createBtn));
            await snapEvidence(page, `TC-${tc} ก่อนกด สร้างใบยา`);
            await clearEvidenceMarks(page);
            if (!present.length) return note(`${TC[tc]} ขั้น 4`, 'ไม่มียาของรอบนี้ในหน้า → ไม่กดสร้างใบยา');
            const res = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/cortex-api/opd/prescriptions', { timeout: 60_000 });
            await createBtn.click();
            // แจ้งเตือนมุมขวาบนหายเองใน ~4.5 วิ — ถ่ายทันทีที่ขึ้น (hover ให้ค้าง)
            const notice = page.locator('.ant-notification-notice, .ant-message-notice').first();
            if (await notice.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false)) {
              await page.waitForTimeout(800);
              await notice.hover().catch(() => undefined);
              for (const t of await page.locator('.ant-notification-notice, .ant-message-notice').allInnerTexts()) shown.push(squash(t).slice(0, 400));
              const ns = await page.locator('.ant-notification-notice, .ant-message-notice').all();
              await markEvidence(...ns.slice(0, 3).map((n, i) => (i === 0 ? alerted(n) : n))).catch(() => undefined);
              await snapEvidence(page, `TC-${tc} แจ้งเตือนหลังกด สร้างใบยา`);
              await clearEvidenceMarks(page);
              await page.mouse.move(400, 600);
            }
            const r = await res.catch(() => undefined);
            const body = r ? await r.text().catch(() => '') : '';
            created = { status: r?.status() ?? 0, id: (body.match(/"prescriptionId":"([^"]+)"/) ?? [])[1], body: body.slice(0, 300) };
            note(`${TC[tc]} สร้างใบยา`, `POST /cortex-api/opd/prescriptions ${created.status} · ${created.id ?? body.slice(0, 200)}`);
            await page.waitForTimeout(3_000);
            const m2 = page.locator('.ant-modal-wrap:visible .ant-modal').last();
            if (await m2.isVisible().catch(() => false)) {
              shown.push(squash(await m2.innerText()));
              await markEvidence(alerted(m2));
              await snapEvidence(page, `TC-${tc} หน้าต่างหลังกด สร้างใบยา`);
              await clearEvidenceMarks(page);
            }
          });
        }
        // ยาในใบยาที่สร้างจริง (API)
        let rxCodes: string[] = [];
        if (created?.id) {
          const r = await page.request.get(`/cortex-api/prescriptions/${created.id}`, { headers: { authorization: auth } });
          const t = await r.text();
          rxCodes = [...new Set([...t.matchAll(/"(?:productCode|code)":"((?:med|MED)\d{7})"/g)].map((m) => m[1]))];
          note(`${TC[tc]} ใบยา ${created.id}`, `รหัสยาในใบยา: ${rxCodes.join(', ') || '(อ่านไม่ได้)'}`);
        }
        const all = [...new Set([...shown, ...(await alertsSoFar(page)).slice(before)])];
        note(`${TC[tc]} แจ้งเตือน (จดทั้งหมด)`, all.join(' || ') || '(ไม่มี)');
        await soft(`${TC[tc]} Expected — ${blocked.length ? `Alert ชื่อ ${blocked.map((d) => d.short).join(' + ')} · ไม่เข้าใบยา` : ''}${expectIn.map((d) => ` · ${d.short} เข้าใบยา`).join('')}`, async () => {
          const rows: CompareRow[] = [];
          for (const d of blocked) {
            const named = mentions(all.filter((t) => !/^ยืนยันการสร้างใบยา/.test(t)), d);
            rows.push({ label: `Alert มีชื่อ ${d.short}`, values: ['มี', named[0]?.slice(0, 90) ?? 'ไม่มีแจ้งเตือนที่มีชื่อยา'], same: named.length > 0 });
            const inRx = rxCodes.some((c) => c === d.code);
            rows.push({ label: `ใบยาใหม่ของรอบนี้มี ${d.short}`, values: ['ไม่มี', created?.id ? (inRx ? `มี (ใบ ${created.id})` : 'ไม่มี') : `ไม่ได้สร้างใบยา (${created ? created.status : '-'})`], same: !inRx });
          }
          for (const d of expectIn) {
            rows.push({ label: `ใบยาใหม่ของรอบนี้มี ${d.short}`, values: ['มี · สร้างสำเร็จ', created?.id ? (rxCodes.includes(d.code) ? `มี (ใบ ${created.id})` : 'ไม่มี') : `สร้างไม่สำเร็จ (${created?.status ?? '-'})`], same: !!created?.id && rxCodes.includes(d.code) });
          }
          await showCompareTable(page, `${TC[tc]} ผลเติมยารอบ ${round}/3`, ['Expected', 'จริง'], rows, { side: 'right' });
          await holdForClip(page, 2_500);
          for (const r of rows) expect(r.same, `${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await startClip(page, 'gap');
        await gotoPharmacy(page);
      };

      if (run('002')) await refillRound('002', 1, [DRUG.A, DRUG.B1], [], [DRUG.A]);
      if (run('007')) await refillRound('007', 2, [DRUG.B1], [DRUG.B1], []);
      if (run('008')) await refillRound('008', 3, [DRUG.C], [DRUG.C], []);
      await startClip(page, 'after');
      finish();
    },
  );
});
