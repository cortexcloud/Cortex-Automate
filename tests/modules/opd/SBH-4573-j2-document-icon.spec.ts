import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page, Response } from '@playwright/test';
import { closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../../../helpers/functions/cashier';
import { dayPlus } from '../../../helpers/functions/dates';
import { alerted, clearEvidenceMarks, clicked, expected, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { addDrugsToCart, createWalkInVisit, openEmrCpoe, planRefillRounds, REASON_DEFAULT, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { actionButton, gotoList, openOrderOf, openRx, submitCreate } from '../../../helpers/functions/pharmacy-workarea';
import { amountDue, gotoPharmacy, openWalkInVisit } from '../../../mock-data/bizsim-opd';
import { createOpdAdmitRequest, openCreateAn, submitCreateAn } from '../../../mock-data/station-adm';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { expect, test } from '../../../mock-data/fixtures';
import { orderAlert, recordMockPatient, scheduleWalkInRequest, SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-4573 [Pharmacy][CPOE][จ2] แสดง Icon เอกสาร จ2 ที่ทุกหน้าของเภสัช และหน้า Order มุมมองไม่ขยาย
// EXE SBH-5190 · HPY SBH-5192 (TC-001–017) · UHP SBH-5194 (018–019) · EDG SBH-5196 (020–031) · TC-001–031 = SBH-5204–5240
// รันบน SBH Dev (ผู้ใช้สั่ง 20–21 ธ.ค. 2026) · บัญชี Super_User ทำทั้งฝั่งแพทย์และเภสัช (ห้องยาชั้น 1) · คลิปแยกต่อ TC (R61)
// ข้อมูล: SBH Dev ไม่มียาติด flag จ2 → ผู้ใช้อนุมัติตั้ง MED0000247 หมวด จ(2) + flag (21 ธ.ค. Dev แก้ฝั่ง backend แล้ว flag = true) · คืนค่าท้ายงาน
//   ยา จ2 = MED0000247 liposomal AMPHOTERICIN B 50 MG (UC) · ยาไม่ใช่ จ2 = MED0000619 PARACETAMOL 500 MG TABLET
// Icon = ปุ่ม aria-label "เอกสารประกอบยา (N)" (MedicationDocumentButton) · หน้า Order: ไม่ขยาย = ท้ายชื่อยา · ขยาย = คอลัมน์ "เอกสาร" · หน้าเภสัช = คอลัมน์ Alert
// กด Icon: หน้า Order → หน้าต่าง "เอกสารประกอบยา" (รายการเอกสาร + ตัวแสดงไฟล์) · หน้าเภสัช → แท็บ "เอกสาร" ในแผงซ้าย
// ผู้ป่วย A (สร้างตอนสำรวจ _explore-4573 · .cache/4573/state.json) — ตะกร้ามี MED0000247 + MED0000619 (ยังไม่ส่ง)
// รัน: npm run test:sbh-dev -- --headed --no-deps --project=chrome --grep "@SBH-4573-A-ORDER( |$)"   (แล้ว @SBH-4573-A-PHA)

const DIR = path.join(__dirname, '..', '..', '..', '.cache', '4573');
const STATE = path.join(DIR, 'state.json');
type Who = { hn: string; vn: string; en: string; name?: string; sent?: boolean; rx?: string; packed?: boolean; verified?: boolean; paid?: boolean; dispensed?: boolean; closed?: boolean; remed?: boolean; refillPlanned?: boolean; cancelled?: boolean; admitId?: number; an?: string; bed?: string; bedded?: boolean; ordered?: boolean; signed?: boolean; acked?: boolean };
const load = (): Record<string, Who> => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const save = (s: Record<string, Who>) => fs.writeFileSync(STATE, JSON.stringify(s, null, 1));

const J2 = { code: 'MED0000247', name: 'liposomal AMPHOTERICIN B 50 MG (UC)', short: 'AMPHOTERICIN B (จ2)' };
const OTHER = { code: 'MED0000619', name: 'PARACETAMOL 500 MG TABLET', short: 'PARACETAMOL (ไม่ใช่ จ2)' };
const ISSUE: Record<string, number> = { '001': 5204, '002': 5205, '003': 5207, '004': 5209, '005': 5211, '006': 5213, '007': 5215, '008': 5217, '009': 5218, '010': 5219, '011': 5220, '012': 5221, '013': 5222, '014': 5223, '015': 5224, '016': 5225, '017': 5226, '018': 5227, '019': 5228, '020': 5229, '021': 5230, '022': 5231, '023': 5232, '024': 5233, '025': 5234, '026': 5235, '027': 5236, '028': 5237, '029': 5238, '030': 5239, '031': 5240 };
const TC = (n: string) => `TC-${n} (SBH-${ISSUE[n]})`;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const tags = (card: string, tcs: string[]) => ({ tag: ['@SBH-4573', card, ...tcs.map((t) => `@SBH-${ISSUE[t]}`)], annotation: ['SBH-4573', 'SBH-5190', ...tcs.map((t) => `SBH-${ISSUE[t]}`)].map(linear) });
const ONLY = (process.env.SBH4573_ONLY ?? '').split(',').filter(Boolean);
const run = (tc: string) => !ONLY.length || ONLY.includes(tc);
const squash = (t: string) => t.replace(/\s+/g, ' ').trim();

const main = (page: Page) => page.getByRole('main');
const ICON_NAME = /^(เอกสารประกอบยา|Medication document) \(\d+\)$/;
const iconsIn = (scope: Locator | Page) => ('getByRole' in scope ? scope : scope).getByRole('button', { name: ICON_NAME });
/** แถวยาในตาราง (หน้า Order / หน้าเภสัช) — จับด้วย [รหัส] ตรงตัวพิมพ์ */
const NAME_OF: Record<string, string> = { MED0000247: 'liposomal AMPHOTERICIN B 50 MG (UC)', MED0000619: 'PARACETAMOL 500 MG TABLET', MED0000520: 'SIMVASTATIN 10 MG' };
/** ยาไม่ใช่ จ2 ฝั่ง IPD (มีวิธีใช้ตั้งต้น 1 tab po od pc · Dev ใช้ทดสอบ 9 ธ.ค.) */
const OTHER_IPD = { code: 'MED0000520', name: 'SIMVASTATIN 10 MG', short: 'SIMVASTATIN (ไม่ใช่ จ2)' };
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** แถวยาในตาราง (หน้า Order / หน้าเภสัช) — จับด้วย [รหัส] ตรงตัวพิมพ์ · ตะกร้า Physician Order IPD (Compact) มีแต่ชื่อยา */
const drugRow = (page: Page, code: string) =>
  main(page).locator('tr').filter({ hasText: NAME_OF[code] ? new RegExp(`\\[${code}\\]|${escRe(NAME_OF[code])}`) : `[${code}]` }).filter({ has: page.locator('td') }).first();
const expandSwitch = (page: Page) => main(page).getByText('ขยาย', { exact: true }).locator('xpath=following::button[@role="switch"][1]').first();
const docModal = (page: Page) => page.locator('.ant-modal:visible').filter({ hasText: 'เอกสารประกอบยา' }).last();

/** init script: จดหน้าต่าง / แจ้งเตือนทุกอันที่เปิดขึ้น ลง window.__alerts (TC-009) */
function recordAlerts() {
  const w = window as unknown as { __alerts: string[] };
  w.__alerts = [];
  new MutationObserver(() => {
    for (const el of document.querySelectorAll('.ant-modal-content:not([data-a4573]), .ant-notification-notice:not([data-a4573]), .ant-message-notice:not([data-a4573])')) {
      const t = (el.textContent ?? '').trim();
      if (!t) continue;
      el.setAttribute('data-a4573', '1');
      w.__alerts.push(t.replace(/\s+/g, ' ').slice(0, 300));
    }
  }).observe(document, { childList: true, subtree: true });
}
const alertsSoFar = (page: Page) => page.evaluate(() => (window as unknown as { __alerts?: string[] }).__alerts ?? []).catch(() => [] as string[]);

/** Icon ของแถวยา (จำนวน + label) */
async function iconOf(page: Page, code: string) {
  const row = drugRow(page, code);
  await expect(row, `ต้องเห็นแถวยา ${code}`).toBeVisible({ timeout: 60_000 });
  const icon = iconsIn(row);
  return { row, icon, count: await icon.count(), label: (await icon.first().getAttribute('aria-label').catch(() => null)) ?? '-' };
}

/** ตารางเทียบ: แถวยา จ2 ต้องมี Icon · ยาไม่ใช่ จ2 ต้องไม่มี */
async function iconTable(page: Page, title: string, codes: { code: string; short: string; want: boolean }[], side: 'right' | 'bottom' = 'right') {
  const rows: CompareRow[] = [];
  for (const c of codes) {
    const r = await iconOf(page, c.code);
    rows.push({ label: c.short, values: [c.want ? 'มี Icon' : 'ไม่มี Icon', r.count ? `มี Icon (${r.label})` : 'ไม่มี Icon'], same: (r.count > 0) === c.want });
  }
  await showCompareTable(page, title, ['Expected', 'หน้าจอ'], rows, { side });
  return rows;
}

async function setExpand(page: Page, on: boolean) {
  const sw = expandSwitch(page);
  await sw.waitFor({ timeout: 30_000 });
  if ((await sw.getAttribute('aria-checked')) !== String(on)) await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', String(on));
  await page.waitForTimeout(2_500);
  return sw;
}

/** ห้องยา › แท็บ › ใบยาของผู้ป่วย */
async function openRxIn(page: Page, tab: string, w: Who) {
  if (!/\/pharmacy\/opd\/medication-orders/.test(page.url())) await gotoPharmacy(page);
  await gotoList(page, 'central', tab, w.hn);
  await openRx(page, w.rx!);
}

/** ปุ่มเปลี่ยนสถานะใบยา (จัดยาแล้ว / ยืนยันรอจ่าย / จ่ายยา) → รอ POST /prescriptions/<rx>/<action> */
async function rxStep(page: Page, rx: string, button: string, action: 'pack' | 'verify' | 'dispense', before?: (btn: Locator) => Promise<void>) {
  const btn = actionButton(page, button);
  await expect(btn, `ต้องมีปุ่ม ${button}`).toBeVisible({ timeout: 60_000 });
  if (action === 'dispense') {
    const all = main(page).getByRole('checkbox', { name: 'เลือกยาทั้งหมด' });
    if (await all.count()) await all.check();
  }
  await before?.(btn);
  const done = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/cortex-api/prescriptions/${rx}/${action}`), { timeout: 90_000 });
  await btn.click();
  if (action === 'dispense') {
    const review = page.getByRole('dialog', { name: /ยืนยันการทบทวนก่อนจ่ายยา/ });
    if (await review.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false)) await review.getByRole('button', { name: /^ยืนยัน/ }).click();
  }
  const res = await done;
  expect(res.status(), `${button}: ${(await res.text()).slice(0, 200)}`).toBeLessThan(300);
  await page.waitForTimeout(2_500);
}

/**
 * ส่งคำสั่ง (TC-005) — ถ่ายหน้าต่างที่ขึ้นระหว่างทาง: แจ้งเตือนเอกสาร จ2 ของ SBH-1183 (ดำเนินการต่อ) · Drug Alert (เหตุผล) · ยาที่ยังใช้ไม่หมด
 * จบเมื่อ SignOPDOrders ตอบ accepted
 */
async function sendOrders(page: Page, tag: string): Promise<{ accepted: boolean; dialogs: string[]; error: string }> {
  let accepted = false;
  let error = '';
  const dialogs: string[] = [];
  const onResp = async (r: Response) => {
    if (!r.url().endsWith('/cortex-api/graphql') || !/SignOPDOrders/.test(r.request().postData() ?? '')) return;
    const b = (await r.json().catch(() => ({}))) as { data?: { signOPDOrders?: { accepted?: boolean } }; errors?: { message: string }[] };
    if (b.data?.signOPDOrders?.accepted) accepted = true;
    else error = b.errors?.map((e) => e.message).join(' · ') ?? 'ไม่ accepted';
  };
  page.on('response', onResp);
  try {
    const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
    await send.scrollIntoViewIfNeeded();
    await markEvidence(clicked(send));
    await snapEvidence(page, `${tag} ก่อนกดส่งคำสั่ง`);
    await clearEvidenceMarks(page);
    await send.evaluate((el) => (el as HTMLElement).click());
    const docAlert = page.locator('.ant-modal:visible').filter({ hasText: 'ต้องการใช้เอกสารประกอบการสั่งยา' });
    const remaining = page.getByRole('dialog').filter({ hasText: 'พบยาที่ผู้ป่วยยังใช้ไม่หมด' });
    const until = Date.now() + 150_000;
    while (!accepted && Date.now() < until) {
      if (await docAlert.isVisible().catch(() => false)) {
        dialogs.push(squash(await docAlert.innerText()).slice(0, 300));
        const go = docAlert.getByRole('button', { name: 'ดำเนินการต่อ' });
        await markEvidence(alerted(docAlert, 'แจ้งเตือนเอกสาร จ2 (SBH-1183)'), clicked(go));
        await snapEvidence(page, `${tag} แจ้งเตือนเอกสาร จ2`);
        await clearEvidenceMarks(page);
        await go.click();
        await page.waitForTimeout(2_000);
        continue;
      }
      if (await remaining.isVisible().catch(() => false)) {
        dialogs.push(squash(await remaining.innerText()).slice(0, 300));
        await remaining.getByRole('button', { name: 'ยืนยันสั่งต่อ' }).click();
        await page.waitForTimeout(2_000);
        continue;
      }
      const alert = orderAlert(page);
      if (await alert.isVisible().catch(() => false)) {
        dialogs.push(squash(await alert.innerText()).slice(0, 300));
        for (const box of await alert.getByRole('textbox').all()) await box.fill(REASON_DEFAULT);
        await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
        await page.waitForTimeout(2_000);
        continue;
      }
      await page.waitForTimeout(500);
    }
  } finally {
    page.off('response', onResp);
  }
  await page.waitForTimeout(3_000);
  return { accepted, dialogs, error };
}

test.describe('SBH-4573 Icon เอกสาร จ2 (SBH Dev)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'SBH-4573 รันบน SBH Dev (ผู้ใช้สั่ง 21 ธ.ค. 2026)');
    test.setTimeout(60 * 60_000);
    await useExistingOrderLayout(page);
    await page.context().addInitScript(recordAlerts);
  });

  test('หน้า Order — Icon / tooltip / กด Icon มุมมองไม่ขยาย + ขยาย · ยาไม่ใช่ จ2 ไม่มี Icon · ส่งคำสั่งได้ (ผู้ป่วย A)', tags('@SBH-4573-A-ORDER', ['001', '002', '003', '004', '005', '018', '020']), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const s = load();
    const w = s.A;
    expect(w, 'ต้องมีผู้ป่วย A (.cache/4573/state.json)').toBeTruthy();
    note('ผู้ป่วย', `A HN ${w.hn} · ${w.vn} / ${w.en} · ตะกร้า ${J2.code} + ${OTHER.code}`);
    await openEmrCpoe(page, w);
    await setExpand(page, false);

    if (run('001')) {
      await startClip(page, 'TC-001');
      await soft(`${TC('001')} หน้า Order มุมมองไม่ขยาย แสดง Icon ที่ ${J2.code}`, async () => {
        const sw = expandSwitch(page);
        const r = await iconOf(page, J2.code);
        await r.row.scrollIntoViewIfNeeded();
        await markEvidence({ target: sw, note: 'ขยาย = ปิด' }, expected(r.icon.first(), 'Icon เอกสาร จ2'), { target: r.row.locator('td').filter({ hasText: J2.code }).first() });
        expect(await sw.getAttribute('aria-checked'), 'สวิตช์ขยายต้องปิด').toBe('false');
        expect(r.count, `แถว ${J2.code} ต้องมี Icon`).toBe(1);
      });
      await clearEvidenceMarks(page);
    }

    if (run('002')) {
      await startClip(page, 'TC-002');
      await soft(`${TC('002')} tooltip ของ Icon มุมมองไม่ขยาย`, async () => {
        const r = await iconOf(page, J2.code);
        await r.icon.first().hover();
        const tip = page.locator('.ant-tooltip:visible').last();
        await expect(tip).toBeVisible({ timeout: 10_000 });
        await markEvidence(clicked(r.icon.first(), 'วางเมาส์'), expected(tip, 'tooltip'));
        await expect(tip).toHaveText(/^เอกสารประกอบยา \(1\)$/);
      });
      await clearEvidenceMarks(page);
      await page.mouse.move(400, 600);
    }

    /** กด Icon → หน้าต่างเอกสารประกอบยา · จดคำขอไฟล์ */
    const clickOrderIcon = async (tc: string, view: string) => {
      const files: string[] = [];
      const onRes = (r: Response) => { if (r.url().includes('/medications/documents/file')) files.push(`${r.status()} ${decodeURIComponent(r.url().split('path=')[1] ?? '').replace(/\+/g, ' ')}`); };
      page.on('response', onRes);
      const r = await iconOf(page, J2.code);
      await r.row.scrollIntoViewIfNeeded();
      await markEvidence(clicked(r.icon.first(), 'Icon เอกสาร จ2'));
      await snapEvidence(page, `TC-${tc} ก่อนกด Icon (${view})`);
      await clearEvidenceMarks(page);
      await r.icon.first().click();
      const dlg = docModal(page);
      await expect(dlg, 'ต้องเปิดหน้าต่าง เอกสารประกอบยา').toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(5_000);
      page.off('response', onRes);
      const item = dlg.getByRole('button', { name: /ข้อบ่งใช้ invasive fungal infection/ }).first();
      const viewer = dlg.getByText('ไม่พบเอกสาร').first();
      const missing = await viewer.isVisible().catch(() => false);
      await markEvidence(expected(item, 'เอกสารที่ผูกกับยา'), ...(missing ? [{ target: viewer, note: 'ไฟล์ไม่พบ (404)' }] : []));
      note(`TC-${tc} หน้าต่างเอกสาร`, `${squash(await dlg.innerText()).slice(0, 200)} · คำขอไฟล์: ${files.join(' | ') || '-'} · ปุ่มพิมพ์: ${(await dlg.getByRole('button', { name: /พิมพ์|Print/ }).count()) ? 'มี' : 'ไม่มี'}`);
      await expect(item, 'หน้าต่างต้องแสดงรายการเอกสารของยา').toBeVisible();
      return dlg;
    };
    const closeDlg = async () => {
      const dlg = docModal(page);
      if (await dlg.isVisible().catch(() => false)) await dlg.locator('.ant-modal-close').first().click();
      await expect(dlg).toBeHidden({ timeout: 10_000 }).catch(() => undefined);
      await page.mouse.move(400, 600);
    };

    if (run('003')) {
      await startClip(page, 'TC-003');
      await soft(`${TC('003')} กด Icon มุมมองไม่ขยาย แสดงรายการเอกสารให้เลือกพิมพ์`, async () => { await clickOrderIcon('003', 'ไม่ขยาย'); });
      await clearEvidenceMarks(page);
      await closeDlg();
    }

    if (run('004')) {
      await startClip(page, 'TC-004');
      await soft(`${TC('004')} กด Icon มุมมองขยาย (คอลัมน์ เอกสาร)`, async () => {
        const sw = await setExpand(page, true);
        const r = await iconOf(page, J2.code);
        const head = main(page).locator('th').filter({ hasText: /^เอกสาร$/ }).first();
        await markEvidence({ target: sw, note: 'ขยาย = เปิด' }, { target: head }, expected(r.icon.first(), 'Icon คอลัมน์ เอกสาร'));
        await snapEvidence(page, 'TC-004 มุมมองขยาย');
        await clearEvidenceMarks(page);
        await clickOrderIcon('004', 'ขยาย');
      });
      await clearEvidenceMarks(page);
      await closeDlg();
    }

    if (run('018')) {
      await startClip(page, 'TC-018');
      await soft(`${TC('018')} ยาไม่ใช่ จ2 ไม่แสดง Icon — มุมมองไม่ขยาย`, async () => {
        await setExpand(page, false);
        const r = await iconOf(page, OTHER.code);
        await r.row.scrollIntoViewIfNeeded();
        await markEvidence(expected(r.row, `${OTHER.code} ไม่มี Icon`));
        expect(r.count, `${OTHER.code} (ไม่ขยาย) ต้องไม่มี Icon`).toBe(0);
      });
      await clearEvidenceMarks(page);
      await soft(`${TC('018')} ยาไม่ใช่ จ2 ไม่แสดง Icon — มุมมองขยาย`, async () => {
        await setExpand(page, true);
        const r = await iconOf(page, OTHER.code);
        await r.row.scrollIntoViewIfNeeded();
        await markEvidence(expected(r.row, `${OTHER.code} ไม่มี Icon`));
        expect(r.count, `${OTHER.code} (ขยาย) ต้องไม่มี Icon`).toBe(0);
      });
      await clearEvidenceMarks(page);
      await setExpand(page, false);
    }

    if (run('020')) {
      await startClip(page, 'TC-020');
      await soft(`${TC('020')} หน้า Order (ไม่ขยาย) Icon แสดงเฉพาะแถวยา จ2`, async () => {
        const rows = await iconTable(page, `${TC('020')} หน้า Order มุมมองไม่ขยาย`, [{ ...J2, want: true }, { ...OTHER, want: false }]);
        const a = await iconOf(page, J2.code);
        const b = await iconOf(page, OTHER.code);
        await markEvidence(expected(a.icon.first(), 'มี Icon'), { target: b.row, note: 'ไม่มี Icon' });
        await holdForClip(page, 2_000);
        expect(rows.every((x) => x.same), 'Icon ต้องแสดงเฉพาะแถวยา จ2').toBe(true);
      });
      await clearEvidenceMarks(page);
      await hideCompareTable(page);
    }

    if (run('005') && !w.sent) {
      await startClip(page, 'TC-005');
      await soft(`${TC('005')} บันทึกและส่งคำสั่งยา จ2 ได้ตามปกติ`, async () => {
        const r = await sendOrders(page, 'TC-005');
        note('TC-005 หน้าต่างระหว่างส่งคำสั่ง', r.dialogs.join(' || ') || '-');
        expect(r.accepted, `ส่งคำสั่งต้องสำเร็จ ${r.error}`).toBe(true);
        w.sent = true;
        save(s);
        const row = drugRow(page, J2.code);
        await expect(row).not.toContainText('ยังไม่ส่ง', { timeout: 30_000 });
        await markEvidence(expected(row, 'ส่งคำสั่งแล้ว (ไม่ถูก Block)'));
      });
      await clearEvidenceMarks(page);
    }
    await startClip(page, 'after');
    finish();
  });

  test('หน้าเภสัช — รับออเดอร์ / สร้างใบยา / รอจัด / จัดแล้ว / รอจ่าย / จ่ายแล้ว มี Icon · กด Icon เปิดเอกสาร · ทำงานได้ตามปกติ (ผู้ป่วย A)', tags('@SBH-4573-A-PHA', ['006', '007', '008', '009', '010', '011', '012', '013', '014', '015', '016', '017', '019', '020']), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const s = load();
    const w = s.A;
    expect(w?.sent, 'ผู้ป่วย A ต้องส่งคำสั่งแล้ว (@SBH-4573-A-ORDER)').toBeTruthy();
    note('ผู้ป่วย', `A HN ${w.hn} · ${w.vn} / ${w.en}`);
    await gotoPharmacy(page);

    /** Icon ในหน้าเภสัช (คอลัมน์ Alert) + ตารางเทียบ */
    const pharmacyIcon = async (tc: string, where: string, withOther = false) => {
      const codes = [{ ...J2, want: true }, ...(withOther ? [{ ...OTHER, want: false }] : [])];
      const rows = await iconTable(page, `${TC(tc)} ${where}`, codes, 'bottom');
      const a = await iconOf(page, J2.code);
      const head = main(page).locator('th').filter({ hasText: /^Alert$/ }).first();
      await markEvidence({ target: head }, expected(a.icon.first(), 'Icon เอกสาร จ2'), ...(withOther ? [{ target: (await iconOf(page, OTHER.code)).row.locator('td').filter({ hasText: OTHER.code }).first(), note: 'ไม่มี Icon' }] : []));
      await holdForClip(page, 1_500);
      expect(rows.every((x) => x.same), `${where}: ${rows.map((x) => `${x.label} ${x.values[1]}`).join(' · ')}`).toBe(true);
    };

    if (!w.rx) {
      await gotoList(page, 'central', 'Order รอยืนยัน', w.hn);
      if (run('009')) {
        await startClip(page, 'TC-009');
        await soft(`${TC('009')} เปิดหน้ารับออเดอร์ ไม่มีแจ้งเตือน จ2 เด้งขึ้น`, async () => {
          const before = (await alertsSoFar(page)).length;
          const row = main(page).locator('tr.ant-table-row').filter({ hasText: `HN ${w.hn}` }).first();
          await markEvidence(clicked(row, 'เปิด Order'));
          await snapEvidence(page, 'TC-009 ก่อนเปิดรับออเดอร์');
          await clearEvidenceMarks(page);
          await openOrderOf(page, w.hn);
          await page.waitForTimeout(5_000);
          const pop = (await alertsSoFar(page)).slice(before);
          const j2pop = pop.filter((t) => /จ2|จ\(2\)|เอกสารประกอบ/.test(t));
          await showCompareTable(page, `${TC('009')} หน้าต่าง / แจ้งเตือนที่ขึ้นหลังเปิดใบยา`, ['Expected', 'ที่เกิดขึ้น'], [{ label: 'แจ้งเตือนเรื่อง จ2', values: ['ไม่มี', j2pop.length ? j2pop.join(' | ').slice(0, 120) : 'ไม่มี'], same: !j2pop.length }, { label: 'หน้าต่างอื่น', values: ['-', pop.length ? pop.join(' | ').slice(0, 120) : 'ไม่มี'], same: true }], { side: 'bottom' });
          await markEvidence(expected(main(page).getByText('รับออเดอร์', { exact: true }).first(), 'เปิดหน้ารับออเดอร์ได้'));
          note('TC-009 แจ้งเตือนหลังเปิด', pop.join(' || ') || '-');
          expect(j2pop, 'ต้องไม่มีแจ้งเตือน จ2 เด้งขึ้น').toEqual([]);
        });
        await clearEvidenceMarks(page);
        await hideCompareTable(page);
      } else await openOrderOf(page, w.hn);

      if (run('006')) {
        await startClip(page, 'TC-006');
        await soft(`${TC('006')} หน้ารับออเดอร์ แสดง Icon ที่ ${J2.code}`, () => pharmacyIcon('006', 'หน้ารับออเดอร์'));
        await clearEvidenceMarks(page);
        await hideCompareTable(page);
      }
      if (run('007')) {
        await startClip(page, 'TC-007');
        await soft(`${TC('007')} tooltip ของ Icon หน้ารับออเดอร์`, async () => {
          const a = await iconOf(page, J2.code);
          await a.icon.first().hover();
          const tip = page.locator('.ant-tooltip:visible').last();
          await expect(tip).toBeVisible({ timeout: 10_000 });
          await markEvidence(clicked(a.icon.first(), 'วางเมาส์'), expected(tip, 'tooltip'));
          await expect(tip).toHaveText(/^เอกสารประกอบยา \(1\)$/);
        });
        await clearEvidenceMarks(page);
        await page.mouse.move(400, 600);
      }
      if (run('010')) {
        await startClip(page, 'TC-010');
        await soft(`${TC('010')} หน้าสร้างใบยา (ตารางยาที่จะสร้างใบยา) แสดง Icon`, async () => {
          const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
          await markEvidence({ target: create, note: 'หน้าสร้างใบยา' });
          await pharmacyIcon('010', 'หน้าสร้างใบยา');
        });
        await clearEvidenceMarks(page);
        await hideCompareTable(page);
      }
      if (run('019')) {
        await startClip(page, 'TC-019');
        await soft(`${TC('019')} หน้ารับออเดอร์ ยาไม่ใช่ จ2 ไม่มี Icon`, async () => {
          const b = await iconOf(page, OTHER.code);
          await b.row.scrollIntoViewIfNeeded();
          await markEvidence(expected(b.row, `${OTHER.code} ไม่มี Icon`));
          expect(b.count, `${OTHER.code} ต้องไม่มี Icon`).toBe(0);
        });
        await clearEvidenceMarks(page);
      }
      if (run('020')) {
        await startClip(page, 'TC-020-pha');
        await soft(`${TC('020')} หน้ารับออเดอร์ Icon เฉพาะแถวยา จ2`, () => pharmacyIcon('020', 'หน้ารับออเดอร์ (ยา 2 รายการ)', true));
        await clearEvidenceMarks(page);
        await hideCompareTable(page);
      }
      if (run('008')) {
        await startClip(page, 'TC-008');
        await soft(`${TC('008')} กด Icon หน้ารับออเดอร์ เปิดเมนูเอกสารใน Left Panel`, async () => {
          const a = await iconOf(page, J2.code);
          await markEvidence(clicked(a.icon.first(), 'Icon เอกสาร จ2'));
          await snapEvidence(page, 'TC-008 ก่อนกด Icon');
          await clearEvidenceMarks(page);
          await a.icon.first().click();
          const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: /^เอกสาร$/ }).first();
          await expect(tab, 'ต้องเปิดแท็บ เอกสาร').toBeVisible({ timeout: 20_000 });
          await page.waitForTimeout(3_000);
          const head = main(page).getByText(`HN ${w.hn}`).first();
          await markEvidence(expected(tab, 'เมนูเอกสาร (Left Panel)'), { target: head, note: 'ผู้ป่วยรายเดียวกัน' });
        });
        await clearEvidenceMarks(page);
        await gotoList(page, 'central', 'Order รอยืนยัน', w.hn);
        await openOrderOf(page, w.hn);
      }
      await startClip(page, 'TC-011');
      await soft(`${TC('011')} สร้างใบยาที่มียา จ2 ได้ตามปกติ`, async () => {
        const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
        await markEvidence(clicked(create));
        await snapEvidence(page, 'TC-011 ก่อนกดสร้างใบยา');
        await clearEvidenceMarks(page);
        const r = await submitCreate(page);
        expect(r.ids.length, `สร้างใบยาต้องได้เลขใบยา: ${r.body.slice(0, 200)}`).toBeGreaterThan(0);
        w.rx = r.ids[0];
        save(s);
        note('ใบยา', w.rx);
        await gotoList(page, 'central', 'ใบยารอจัด', w.hn);
        const row = main(page).locator(`tr.ant-table-row[data-row-key="${w.rx}"]`);
        await expect(row).toBeVisible({ timeout: 60_000 });
        await markEvidence(expected(row, `ใบยา ${w.rx} อยู่แท็บใบยารอจัด`), { target: main(page).getByRole('tab', { name: /ใบยารอจัด/ }) });
      });
      await clearEvidenceMarks(page);
    }

    if (!w.packed) {
      if (run('012')) {
        await startClip(page, 'TC-012');
        await soft(`${TC('012')} ใบยาสถานะรอจัด แสดง Icon (+ ยาไม่ใช่ จ2 ไม่มี — TC-019)`, async () => {
          await openRxIn(page, 'ใบยารอจัด', w);
          await pharmacyIcon('012', `ใบยารอจัด ${w.rx}`, true);
        });
        await clearEvidenceMarks(page);
        await hideCompareTable(page);
      } else await openRxIn(page, 'ใบยารอจัด', w);
      await startClip(page, 'TC-014');
      await soft(`${TC('014')} จัดยาใบยาที่มียา จ2 ได้ตามปกติ`, async () => {
        if (!/prescriptionId=/.test(page.url())) await openRxIn(page, 'ใบยารอจัด', w);
        await rxStep(page, w.rx!, 'จัดยาแล้ว', 'pack', async (btn) => {
          await markEvidence(clicked(btn));
          await snapEvidence(page, 'TC-014 ก่อนกดจัดยาแล้ว');
          await clearEvidenceMarks(page);
        });
        w.packed = true;
        save(s);
        await gotoList(page, 'central', 'ใบยาจัดแล้ว', w.hn);
        const row = main(page).locator(`tr.ant-table-row[data-row-key="${w.rx}"]`);
        await expect(row).toBeVisible({ timeout: 60_000 });
        await markEvidence(expected(row, `ใบยา ${w.rx} อยู่แท็บใบยาจัดแล้ว`));
      });
      await clearEvidenceMarks(page);
    }

    if (!w.verified) {
      if (run('013')) {
        await startClip(page, 'TC-013');
        await soft(`${TC('013')} ใบยาสถานะจัดแล้ว แสดง Icon`, async () => {
          await openRxIn(page, 'ใบยาจัดแล้ว', w);
          await pharmacyIcon('013', `ใบยาจัดแล้ว ${w.rx}`);
        });
        await clearEvidenceMarks(page);
        await hideCompareTable(page);
      } else await openRxIn(page, 'ใบยาจัดแล้ว', w);
      await startClip(page, 'gap');
      if (!/prescriptionId=/.test(page.url())) await openRxIn(page, 'ใบยาจัดแล้ว', w);
      await rxStep(page, w.rx!, 'ยืนยันรอจ่าย', 'verify');
      w.verified = true;
      save(s);
    }

    if (!w.paid) {
      await startClip(page, 'gap');
      await gotoCashierAccount(page, w.hn, w.vn);
      await page.waitForTimeout(5_000);
      note('ชำระเงิน', `ยอดต้องชำระ ${await amountDue(page)}`);
      const paid = await payAllInCash(page);
      note('ใบเสร็จ', `${paid.invoiceId} · ${paid.receiptId || '-'} · ${paid.amount}`);
      w.paid = true;
      save(s);
      await gotoPharmacy(page);
    }

    if (!w.dispensed) {
      if (run('015')) {
        await startClip(page, 'TC-015');
        await soft(`${TC('015')} ใบยาสถานะรอจ่าย แสดง Icon`, async () => {
          await openRxIn(page, 'ใบยารอจ่าย', w);
          await pharmacyIcon('015', `ใบยารอจ่าย ${w.rx}`);
        });
        await clearEvidenceMarks(page);
        await hideCompareTable(page);
      } else await openRxIn(page, 'ใบยารอจ่าย', w);
      await startClip(page, 'TC-016');
      await soft(`${TC('016')} จ่ายยาใบยาที่มียา จ2 ได้ตามปกติ`, async () => {
        if (!/prescriptionId=/.test(page.url())) await openRxIn(page, 'ใบยารอจ่าย', w);
        await rxStep(page, w.rx!, 'จ่ายยา', 'dispense', async (btn) => {
          await markEvidence(clicked(btn));
          await snapEvidence(page, 'TC-016 ก่อนกดจ่ายยา');
          await clearEvidenceMarks(page);
        });
        w.dispensed = true;
        save(s);
        await gotoList(page, 'central', 'ใบยาจ่ายแล้ว', w.hn);
        const row = main(page).locator(`tr.ant-table-row[data-row-key="${w.rx}"]`);
        await expect(row).toBeVisible({ timeout: 60_000 });
        await markEvidence(expected(row, `ใบยา ${w.rx} อยู่แท็บใบยาจ่ายแล้ว`));
      });
      await clearEvidenceMarks(page);
    }

    if (run('017')) {
      await startClip(page, 'TC-017');
      await soft(`${TC('017')} ใบยาสถานะจ่ายยาแล้ว แสดง Icon`, async () => {
        await openRxIn(page, 'ใบยาจ่ายแล้ว', w);
        await pharmacyIcon('017', `ใบยาจ่ายแล้ว ${w.rx}`);
      });
      await clearEvidenceMarks(page);
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    finish();
  });
});

const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

/** Icon ในหน้าเภสัช (คอลัมน์ Alert) + ตารางเทียบ — ใช้ในเทสชุด Remed / Refill / ยกเลิก */
async function phaIcon(page: Page, tc: string, where: string) {
  const rows = await iconTable(page, `${TC(tc)} ${where}`, [{ ...J2, want: true }], 'bottom');
  const a = await iconOf(page, J2.code);
  const head = main(page).locator('th').filter({ hasText: /^Alert$/ }).first();
  await markEvidence({ target: head }, expected(a.icon.first(), 'Icon เอกสาร จ2'));
  await holdForClip(page, 1_500);
  expect(rows.every((x) => x.same), `${where}: ${rows.map((x) => `${x.label} ${x.values[1]}`).join(' · ')}`).toBe(true);
}

/** สร้างผู้ป่วย UAT ใหม่ + Visit Walk-in + ลงตารางแพทย์ */
async function newPatientVisit(page: Page, label: string, note: string): Promise<Who> {
  const patient = newTestPatient('Mc4573');
  await gotoReception(page);
  await page.getByRole('main').waitFor();
  await fillNewPatientForm(page, patient);
  const hn = await saveNewPatient(page);
  if (await expectPatientInfo(page)) await openNewVisitPanel(page);
  const v = await createWalkInVisit(page);
  recordMockPatient(`SBH-4573 ${label}`, patient, { hn, ...v }, note);
  await scheduleWalkInRequest(page, hn);
  return { hn, ...v, name: `${patient.firstName} ${patient.familyName}` };
}

/** หน้าต่าง Remed → ใบยา rx → ติ๊กเฉพาะ MED0000247 → Confirm → ตอบหน้าต่างที่ขึ้นตามมา */
async function remedJ2(page: Page, rx: string, tag: string) {
  await page.mouse.move(400, 600);
  const btn = main(page).getByRole('button', { name: /Remed/ }).first();
  await btn.scrollIntoViewIfNeeded();
  await markEvidence(clicked(btn));
  await snapEvidence(page, `${tag} ก่อนกด Remed`);
  await clearEvidenceMarks(page);
  await btn.click();
  const dlg = page.locator('.ant-modal:visible').filter({ hasText: 'Re-medication from Prescription History' });
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  const rxBox = dlg.locator(`input[type=checkbox][value="${rx}"]`);
  await expect(rxBox, `หน้าต่าง Remed ต้องมีใบยา ${rx}`).toBeAttached({ timeout: 30_000 });
  if (!(await rxBox.isChecked())) await rxBox.click({ force: true });
  const items = dlg.locator('tr[data-row-key]').filter({ has: page.locator('input[type=checkbox]') }).filter({ hasText: /\S/ });
  await expect.poll(() => items.count(), { timeout: 20_000, message: 'รายการยาในใบยาต้องโหลด' }).toBeGreaterThan(0);
  await page.waitForTimeout(1_000);
  let chosen: Locator | undefined;
  for (let i = 0; i < (await items.count()); i++) {
    const row = items.nth(i);
    const want = (await row.innerText()).includes('AMPHOTERICIN');
    const box = row.locator('input[type=checkbox]').first();
    if ((await box.isChecked()) !== want) await box.click({ force: true });
    await page.waitForTimeout(300);
    if (want) chosen = row;
  }
  expect(chosen, 'หน้าต่าง Remed ต้องมียา AMPHOTERICIN').toBeTruthy();
  const confirm = dlg.getByRole('button', { name: /^Confirm \(1\)$/ });
  await expect(confirm).toBeEnabled();
  await markEvidence({ target: chosen!, note: 'เลือก MED0000247' }, clicked(confirm));
  await snapEvidence(page, `${tag} ก่อนกด Confirm`);
  await clearEvidenceMarks(page);
  await confirm.click();
  const remaining = page.getByRole('dialog').filter({ hasText: 'พบยาที่ผู้ป่วยยังใช้ไม่หมด' });
  const until = Date.now() + 40_000;
  while (Date.now() < until) {
    const alert = orderAlert(page);
    if (await alert.isVisible().catch(() => false)) {
      for (const box of await alert.getByRole('textbox').all()) await box.fill(REASON_DEFAULT);
      await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
      await page.waitForTimeout(2_000);
      continue;
    }
    if (await remaining.isVisible().catch(() => false)) {
      await remaining.getByRole('button', { name: 'ยืนยันสั่งต่อ' }).click();
      await page.waitForTimeout(2_000);
      continue;
    }
    if ((await main(page).getByRole('cell', { name: /^ยังไม่ส่ง ยา \[MED0000247\]/ }).count()) && !(await dlg.isVisible().catch(() => false))) break;
    await page.waitForTimeout(800);
  }
  await page.mouse.move(400, 600);
  await page.waitForTimeout(2_000);
}

test.describe('SBH-4573 Icon เอกสาร จ2 — Remed / Refill / ยกเลิกใบยา (SBH Dev)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'SBH-4573 รันบน SBH Dev (ผู้ใช้สั่ง 21 ธ.ค. 2026)');
    test.setTimeout(60 * 60_000);
    await useExistingOrderLayout(page);
  });

  test('Remed ยา จ2 จาก Visit ก่อน — Icon หน้า Order + หน้ารับออเดอร์ (ผู้ป่วย A Visit 2)', tags('@SBH-4573-REMED', ['021', '022']), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const s = load();
    const a = s.A;
    expect(a?.dispensed, 'ผู้ป่วย A ต้องจ่ายยาใบแรกแล้ว (@SBH-4573-A-PHA)').toBeTruthy();
    if (!a.closed) {
      const c = await closeVisitAtCashier(page, a.hn, a.vn);
      note('ปิด Visit 1', JSON.stringify(c).slice(0, 200));
      a.closed = true;
      save(s);
    }
    if (!s.A2) {
      const v = await openWalkInVisit(page, a.hn);
      await scheduleWalkInRequest(page, a.hn);
      s.A2 = { hn: a.hn, vn: v.vn, en: v.en };
      save(s);
    }
    const w = s.A2;
    note('ผู้ป่วย', `A HN ${w.hn} · Visit 2 ${w.vn} / ${w.en} · Remed จากใบยา ${a.rx} (Visit 1 ${a.vn})`);
    await openEmrCpoe(page, w);
    await setExpand(page, false);
    await startClip(page, 'TC-021');
    if (!w.remed) {
      await remedJ2(page, a.rx!, 'TC-021');
      w.remed = true;
      save(s);
    }
    await soft(`${TC('021')} ยา จ2 ที่สั่งด้วย Remed แสดง Icon ในหน้า Order (ไม่ขยาย)`, async () => {
      const r = await iconOf(page, J2.code);
      await r.row.scrollIntoViewIfNeeded();
      await markEvidence(expected(r.icon.first(), 'Icon เอกสาร จ2'), { target: r.row.locator('td').filter({ hasText: J2.code }).first(), note: 'มาจาก Remed' });
      expect(r.count, `แถว ${J2.code} (Remed) ต้องมี Icon`).toBe(1);
    });
    await clearEvidenceMarks(page);
    if (!w.sent) {
      await startClip(page, 'gap');
      const r = await sendOrders(page, 'Remed');
      note('ส่งคำสั่ง Remed', `${r.accepted} · ${r.dialogs.join(' || ').slice(0, 300)}`);
      expect(r.accepted, `ส่งคำสั่ง Remed ไม่สำเร็จ ${r.error}`).toBe(true);
      w.sent = true;
      save(s);
    }
    await gotoPharmacy(page);
    await gotoList(page, 'central', 'Order รอยืนยัน', w.hn);
    await startClip(page, 'TC-022');
    await soft(`${TC('022')} ยา จ2 ที่ Remed แสดง Icon ในหน้ารับออเดอร์`, async () => {
      await openOrderOf(page, w.hn);
      await phaIcon(page, '022', 'หน้ารับออเดอร์ (Remed)');
    });
    await clearEvidenceMarks(page);
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });

  test('TC-008 ถ่ายใหม่ — กด Icon หน้ารับออเดอร์ เปิดเมนูเอกสาร (ผู้ป่วย A Visit 2 · Order Remed)', tags('@SBH-4573-TC008', ['008']), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const w = load().A2;
    expect(w?.sent, 'ผู้ป่วย A Visit 2 ต้องส่งคำสั่ง Remed แล้ว').toBeTruthy();
    note('ผู้ป่วย', `A HN ${w.hn} · Visit 2 ${w.vn} · Order Remed ยังรอยืนยัน (ถ่ายใหม่แทนคลิปรอบแรกที่ไม่เห็นกรอบ Expected)`);
    await gotoPharmacy(page);
    await gotoList(page, 'central', 'Order รอยืนยัน', w.hn);
    await openOrderOf(page, w.hn);
    await startClip(page, 'TC-008');
    await soft(`${TC('008')} กด Icon หน้ารับออเดอร์ เปิดเมนูเอกสารใน Left Panel`, async () => {
      const a = await iconOf(page, J2.code);
      await markEvidence(clicked(a.icon.first(), 'Icon เอกสาร จ2'));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-008 ก่อนกด Icon');
      await clearEvidenceMarks(page);
      await a.icon.first().click();
      const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: /^เอกสาร$/ }).first();
      await expect(tab, 'ต้องเปิดแท็บ เอกสาร').toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(3_000);
      await markEvidence(expected(tab, 'เมนูเอกสาร (Left Panel)'), { target: main(page).getByText(`HN ${w.hn}`).first(), note: 'ผู้ป่วยรายเดียวกัน' });
      await holdForClip(page, 2_500);
    });
    await clearEvidenceMarks(page);
    await startClip(page, 'after');
    finish();
  });

  test('Order เติมยา (Refill) ยา จ2 — Icon หน้าสร้างใบยารอบเติมยา (ผู้ป่วย R)', tags('@SBH-4573-REFILL', ['023']), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const s = load();
    if (!s.R) {
      s.R = await newPatientVisit(page, 'R (Refill)', 'SBH-4573 Refill ยา จ2 · Visit เปิดไว้');
      save(s);
    }
    const w = s.R;
    note('ผู้ป่วย', `R HN ${w.hn} · ${w.vn} / ${w.en}`);
    if (!w.sent) {
      await openEmrCpoe(page, w);
      await addDrugsToCart(page, [{ code: J2.code, qty: '2' }]);
      if (!w.refillPlanned) {
        const text = await planRefillRounds(page, '1', { [J2.name]: ['1'] });
        note('แผน Refill', text.slice(0, 300));
        w.refillPlanned = true;
        save(s);
      }
      const r = await sendOrders(page, 'Refill');
      expect(r.accepted, `ส่งคำสั่ง Refill ไม่สำเร็จ ${r.error}`).toBe(true);
      w.sent = true;
      save(s);
    }
    await gotoPharmacy(page);
    if (!w.rx) {
      await gotoList(page, 'central', 'Order รอยืนยัน', w.hn);
      await openOrderOf(page, w.hn);
      const r = await submitCreate(page);
      w.rx = r.ids[0];
      save(s);
      note('ใบยารอบแรก', w.rx ?? '-');
      await gotoPharmacy(page);
    }
    await startClip(page, 'TC-023');
    await soft(`${TC('023')} Order เติมยา → นำไปสร้างใบยา แสดง Icon ที่ ${J2.code}`, async () => {
      await page.getByRole('tab', { name: /Order เติมยา/ }).click();
      const end = main(page).locator('.ant-picker-range input').nth(1);
      await expect(end).toBeVisible({ timeout: 30_000 });
      const want = dayPlus(7).iso.replace(/^(\d{4})/, (y) => String(Number(y) + 543));
      for (let i = 0; i < 4 && (await end.inputValue()) !== want; i++) {
        await end.click();
        await end.fill(want);
        await end.press('Enter');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(800);
      }
      const search = main(page).getByRole('textbox', { name: /ค้นหา VN, HN/ });
      await search.fill(w.hn);
      await search.press('Enter');
      await page.waitForTimeout(3_500);
      const row = main(page).locator('tr.ant-table-row').filter({ hasText: `HN ${w.hn}` }).first();
      await expect(row, 'ต้องมีรอบเติมยาของผู้ป่วย R').toBeVisible({ timeout: 30_000 });
      await row.locator('input[type=checkbox]').check();
      const go = main(page).getByRole('button', { name: /นำไปสร้างใบยา/ }).first();
      await markEvidence({ target: row, note: 'รอบเติมยา' }, clicked(go));
      await snapEvidence(page, 'TC-023 ก่อนกด นำไปสร้างใบยา');
      await clearEvidenceMarks(page);
      await go.click();
      const confirm = page.getByRole('dialog').filter({ hasText: 'ยืนยันการสร้างใบยา' });
      if (await confirm.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) {
        const toCreate = confirm.getByRole('button', { name: 'นำไปสร้างใบยา', exact: true });
        await markEvidence({ target: confirm.getByText(J2.code).first(), note: 'รายการยา refill' }, clicked(toCreate));
        await snapEvidence(page, 'TC-023 ยืนยันการสร้างใบยา');
        await clearEvidenceMarks(page);
        await toCreate.click();
      }
      await expect(page.getByRole('button', { name: 'สร้างใบยา', exact: true })).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(3_000);
      // ส่วน "ยา Refill" → แผงพับ "เติมยาครั้งที่ 1/1" (หัวมี checkbox) → กางแล้วตรวจ Icon ที่แถวยาของรอบเติมยา (ไม่ใช่ใบยารอบแรก)
      const sec = main(page).locator('.ant-collapse-item').filter({ hasText: /เติมยาครั้งที่/ }).first();
      await expect(sec, 'ต้องมีส่วนรอบเติมยา').toBeVisible({ timeout: 30_000 });
      const head = sec.locator('.ant-collapse-header').first();
      if ((await head.getAttribute('aria-expanded')) !== 'true') await head.locator('.ant-collapse-expand-icon, [class*="arrow"]').first().click().catch(() => head.click({ position: { x: 12, y: 12 } }));
      await expect(head).toHaveAttribute('aria-expanded', 'true', { timeout: 15_000 });
      await page.waitForTimeout(2_000);
      const rrow = sec.locator('tr').filter({ hasText: `[${J2.code}]` }).first();
      await expect(rrow, 'แถวยาในรอบเติมยา').toBeVisible({ timeout: 20_000 });
      const icon = iconsIn(rrow);
      const n = await icon.count();
      await showCompareTable(page, `${TC('023')} รอบเติมยา (Refill) ในหน้าสร้างใบยา`, ['Expected', 'หน้าจอ'], [{ label: J2.short, values: ['มี Icon', n ? `มี Icon (${await icon.first().getAttribute('aria-label')})` : 'ไม่มี Icon'], same: n > 0 }], { side: 'bottom' });
      await markEvidence({ target: head, note: 'รอบเติมยา' }, ...(n ? [expected(icon.first(), 'Icon เอกสาร จ2')] : [expected(rrow, 'Icon · จริง: ไม่มี')]));
      await holdForClip(page, 2_500);
      expect(n, 'แถวยาของรอบเติมยาต้องมี Icon').toBeGreaterThan(0);
    });
    await clearEvidenceMarks(page);
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });

  test('ใบยาสถานะยกเลิก — Icon ในแท็บยกเลิกใบยา (ผู้ป่วย X)', tags('@SBH-4573-CANCEL', ['024']), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const s = load();
    const w = s.X;
    expect(w?.rx, 'ผู้ป่วย X ต้องมีใบยาที่สร้างแล้ว (_explore-4573)').toBeTruthy();
    note('ผู้ป่วย', `X HN ${w.hn} · ${w.vn} · ใบยา ${w.rx}`);
    await gotoPharmacy(page);
    if (!w.cancelled) {
      await startClip(page, 'gap');
      await gotoList(page, 'central', 'ใบยารอจัด', w.hn);
      await openRx(page, w.rx!);
      const no = w.rx!.split('-').pop() ?? '';
      const back = main(page).getByRole('button', { name: /ย้อนกลับ/ }).filter({ visible: true }).last();
      await back.click();
      const item = page.locator('.ant-dropdown:visible [role=menuitem]').filter({ hasText: 'ยกเลิกใบยา' }).first();
      await expect(item).toBeVisible({ timeout: 10_000 });
      await markEvidence({ target: main(page).getByText(`ใบยาเลขที่ ${no}`).first() }, clicked(item));
      await snapEvidence(page, 'TC-024 เตรียม ยกเลิกใบยา');
      await clearEvidenceMarks(page);
      await item.click();
      const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'เหตุผลที่ยกเลิก' });
      await expect(dialog).toBeVisible({ timeout: 15_000 });
      await dialog.locator('.ant-select').first().click();
      await options(page).filter({ hasText: /^(คนไข้ขอยกเลิก|เปลี่ยนแปลงคำสั่งการรักษา)$/ }).first().click();
      const res = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/prescriptions/${w.rx}/cancel`), { timeout: 60_000 });
      await dialog.getByRole('button', { name: 'ยืนยัน' }).click();
      expect((await res).status(), 'ยกเลิกใบยา').toBeLessThan(300);
      w.cancelled = true;
      save(s);
      await page.waitForTimeout(3_000);
    }
    await startClip(page, 'TC-024');
    await soft(`${TC('024')} ใบยาสถานะยกเลิก แสดง Icon`, async () => {
      await gotoList(page, 'central', 'ยกเลิกใบยา', w.hn);
      await openRx(page, w.rx!);
      await phaIcon(page, '024', `ใบยายกเลิก ${w.rx}`);
    });
    await clearEvidenceMarks(page);
    await hideCompareTable(page);
    await startClip(page, 'after');
    finish();
  });
});

const IPD_WARD = 'หออายุรกรรม ชาย';
const dumpTo = async (page: Page, name: string) => {
  fs.mkdirSync(path.join(DIR, 'ipd'), { recursive: true });
  await page.screenshot({ path: path.join(DIR, 'ipd', `${name}.png`) }).catch(() => undefined);
  fs.writeFileSync(path.join(DIR, 'ipd', `${name}.yml`), await page.locator('body').ariaSnapshot().catch(() => ''));
};

/** หน้าผู้ป่วย IPD → เมนูขวา Physician Order → มุมมอง Compact · แท็บ One Day (SBH Dev 21 ธ.ค. 2026) */
async function openIpdOneDay(page: Page, w: Who) {
  await page.goto(`/cortex/next/patients/${w.hn}?an=${w.an}&fromApp=ipd`);
  await expect(main(page).getByText(`HN ${w.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  const compact = main(page).getByText('Compact', { exact: true }).first();
  if (!(await compact.isVisible({ timeout: 10_000 }).catch(() => false))) {
    await page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /Physician Order$/ }).first().click({ force: true });
    await page.mouse.move(700, 700);
  }
  await expect(compact).toBeVisible({ timeout: 60_000 });
  // มีรายการค้างบันทึก = ตัวสลับมุมมองถูกปิด (อยู่ Compact อยู่แล้ว) → กดเฉพาะตอนกดได้
  await compact.click({ timeout: 5_000 }).catch(() => undefined);
  await page.waitForTimeout(2_500);
  const tab = main(page).getByText(/^One Day \(\d+\)$/).first();
  if (await tab.count()) await tab.click();
  await page.waitForTimeout(1_500);
}

/**
 * Compact: เลือกยาจากช่องค้น → ระบบเพิ่มแถว "รอบันทึก" (ข้อมูลที่ต้องระบุ: จำนวนจ่าย) → กดชื่อยาในแถวเปิดฟอร์มด้านล่าง
 * → กรอกจำนวนจ่าย → "+ เพิ่มออเดอร์" · ตอบ Drug Alert ถ้ามี
 */
async function ipdAddDrug(page: Page, code: string, qty: string) {
  const name = NAME_OF[code];
  const row = () => main(page).getByRole('row').filter({ hasText: name }).filter({ has: page.getByRole('button', { name: 'ลบ' }) }).first();
  if (!(await row().count())) {
    const search = main(page).getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).first();
    await search.click();
    await search.fill('');
    await search.pressSequentially(code, { delay: 40 });
    const opt = options(page).filter({ hasText: `[${code}]` }).first();
    await expect(opt, `ค้นยา ${code}`).toBeVisible({ timeout: 20_000 });
    await opt.click();
    await page.waitForTimeout(3_000);
  }
  // ฟอร์มด้านล่างของ Compact = กรอบที่มีปุ่ม data-compact-medication-submit + หัว "[รหัส] ชื่อยา" (การ์ดสรุป IPD ฝั่งซ้ายก็มี [รหัส] — ห้ามใช้ข้อความอย่างเดียว)
  const submitBtn = () => main(page).locator('button[data-compact-medication-submit="true"]').filter({ visible: true }).last();
  const form = () => submitBtn().locator(`xpath=ancestor::*[contains(normalize-space(.), "[${code}]") and .//input[@role="spinbutton"]][1]`);
  if (!(await form().isVisible().catch(() => false))) {
    await expect(row(), `ตะกร้าต้องมีแถว ${name}`).toBeVisible({ timeout: 30_000 });
    await page.mouse.move(700, 600);
    await row().getByRole('button', { name }).first().evaluate((el) => (el as HTMLElement).click());
    await page.waitForTimeout(2_000);
  }
  await expect(form(), `ต้องเปิดฟอร์มของ ${code}`).toBeVisible({ timeout: 20_000 });
  const q = form().getByRole('spinbutton').filter({ visible: true }).last();
  await q.fill(qty);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(800);
  // ปุ่มฟอร์ม Compact (data-compact-medication-submit) — เมนูขวากางค้างบังได้ → กดผ่าน DOM
  await submitBtn().evaluate((el) => (el as HTMLElement).click());
  const until = Date.now() + 30_000;
  while (Date.now() < until) {
    const alert = orderAlert(page);
    if (await alert.isVisible().catch(() => false)) {
      for (const box of await alert.getByRole('textbox').all()) await box.fill(REASON_DEFAULT);
      await alert.getByRole('button', { name: /ยืนยัน/ }).last().click();
      await page.waitForTimeout(1_500);
      continue;
    }
    if ((await row().count()) && !(await row().getByRole('status').filter({ hasText: /ข้อมูลที่ต้องระบุ/ }).count())) break;
    await page.waitForTimeout(800);
  }
  const close = main(page).getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).last();
  if (await form().isVisible().catch(() => false)) await close.evaluate((el) => (el as HTMLElement).click()).catch(() => undefined);
  await page.mouse.move(700, 700);
  await page.waitForTimeout(1_500);
  await expect(row().getByRole('status').filter({ hasText: /ข้อมูลที่ต้องระบุ/ }), `แถว ${name} ต้องครบข้อมูล`).toHaveCount(0);
}

/**
 * ลงเตียงจริงบน SBH Dev (ผู้ใช้อนุญาต 20 ธ.ค.) — หออายุรกรรม ชาย มีเตียงเดียว (Sur1 ไม่ว่าง · 21 ธ.ค.)
 * → หน้าต่าง "จัดการข้อมูลผู้ป่วย" ไล่ช่อง วอร์ด ทีละตัวจนเจอเตียงที่ ว่าง แล้วยืนยัน
 */
async function putToAnyFreeBed(page: Page, w: Who, note: (t: string, d: string) => void): Promise<string> {
  await page.goto('/cortex/ipd/select-ward');
  await main(page).locator('.ant-select').first().click();
  await expect(options(page).first()).toBeVisible({ timeout: 30_000 });
  await options(page).filter({ hasText: IPD_WARD }).first().click();
  await main(page).getByRole('button', { name: 'ส่ง' }).click();
  await page.waitForURL(/ipd\/bed-list/, { timeout: 60_000 });
  await page.goto('/cortex/ipd/bed-list?tab=waiting-list');
  const clear = main(page).getByRole('button', { name: /ล้างตัวกรอง/ });
  await expect(clear).toBeVisible({ timeout: 60_000 });
  await clear.click();
  const card = main(page).locator('div').filter({ hasText: `HN ${w.hn}` }).filter({ has: page.getByRole('button', { name: 'เพิ่มผู้ป่วยลงเตียง' }) }).last();
  await expect(card, `HN ${w.hn} ต้องอยู่แท็บ ผู้ป่วยเตรียมเข้า`).toBeVisible({ timeout: 60_000 });
  await card.scrollIntoViewIfNeeded();
  await card.getByRole('button', { name: 'เพิ่มผู้ป่วยลงเตียง' }).click();
  const dlg = page.locator('.ant-modal:visible').filter({ hasText: 'จัดการข้อมูลผู้ป่วย' }).first();
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  const selectAfter = (label: RegExp) => dlg.getByText(label).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
  const wardSel = selectAfter(/วอร์ด :/);
  const bedSel = selectAfter(/เตียง :/);
  await wardSel.click();
  await expect(options(page).first()).toBeVisible({ timeout: 15_000 });
  const wards = (await options(page).allInnerTexts()).map((x) => x.trim()).filter(Boolean);
  await page.keyboard.press('Escape');
  let bed = '';
  let ward = '';
  for (const name of [IPD_WARD, ...wards.filter((x) => x !== IPD_WARD)].slice(0, 25)) {
    await wardSel.click();
    const o = options(page).filter({ hasText: name }).first();
    if (!(await o.count())) { await page.keyboard.press('Escape'); continue; }
    await o.click();
    await page.waitForTimeout(1_200);
    await bedSel.click();
    const ok = await options(page).first().waitFor({ timeout: 5_000 }).then(() => true, () => false);
    const beds = ok ? (await options(page).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim()) : [];
    const idx = beds.findIndex((x) => /ว่าง/.test(x) && !/ไม่ว่าง|จองแล้ว/.test(x));
    if (idx >= 0) {
      await options(page).nth(idx).click({ force: true });
      bed = beds[idx];
      ward = name;
      break;
    }
    await page.keyboard.press('Escape');
  }
  if (!bed) throw new Error(`ไม่พบเตียงว่างใน ${wards.length} วอร์ด`);
  note('เลือกเตียง', `${ward} · ${bed}`);
  await page.waitForTimeout(800);
  const doctor = selectAfter(/แพทย์เจ้าของไข้/);
  if (/^\s*เลือก\s*$/.test(await doctor.innerText())) {
    await doctor.click();
    await expect(options(page).first()).toBeVisible({ timeout: 15_000 });
    await options(page).first().click();
  }
  const phone = dlg.getByPlaceholder(/0900000000/).first();
  if (!(await phone.inputValue())) await phone.fill('0812345678');
  const contact = dlg.getByPlaceholder(/คำนำหน้า/).first();
  if (!(await contact.inputValue())) await contact.fill('นาย ทดสอบ ญาติ, บุตร, 0812345679');
  await dlg.getByRole('button', { name: 'ยืนยัน' }).click();
  await expect(dlg, 'ลงเตียงแล้วหน้าต่างต้องปิด').toBeHidden({ timeout: 30_000 });
  return `${ward} · ${bed}`;
}

test.describe('SBH-4573 Icon เอกสาร จ2 — IPD (SBH Dev)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'SBH-4573 รันบน SBH Dev (ผู้ใช้สั่ง 21 ธ.ค. 2026)');
    test.setTimeout(60 * 60_000);
    await useExistingOrderLayout(page);
  });

  test('เตรียม IPD: ผู้ป่วย UAT ใหม่ → Admit Request → สร้าง AN → ลงเตียง (ผู้ป่วย I)', { tag: ['@SBH-4573', '@SBH-4573-IPD-PREP'] }, async ({ page }) => {
    const { note } = makeRunner(page);
    const s = load();
    const auth = trackAuthorization(page);
    if (!s.I) {
      s.I = await newPatientVisit(page, 'I (IPD)', 'SBH-4573 IPD · Admit + ลงเตียงจริง SBH Dev (ผู้ใช้อนุญาต 20 ธ.ค.)');
      save(s);
    }
    const w = s.I;
    note('ผู้ป่วย', `I HN ${w.hn} · ${w.vn} / ${w.en}`);
    if (!w.admitId) {
      await openEmrCpoe(page, w);
      try {
        const r = await createOpdAdmitRequest(page, auth, w.en);
        note('Admit Request', `${r.id} · ${r.status} · ${r.ward}`);
        w.admitId = r.id;
        save(s);
      } catch (e) { await dumpTo(page, 'admit-request-fail'); throw e; }
    }
    if (!w.an) {
      await page.goto('/cortex/apps');
      try {
        const o = await openCreateAn(page, w.hn);
        note('สิทธิหน้าสร้าง AN', o.coverage);
        const r = await submitCreateAn(page, { skipBed: true });
        w.an = r.an;
        save(s);
        note('AN', `${r.an} · ${r.toast}`);
      } catch (e) { await dumpTo(page, 'create-an-fail'); throw e; }
    }
    if (!w.bedded) {
      try {
        w.bed = await putToAnyFreeBed(page, w, (t, d) => note(t, d));
        w.bedded = true;
        save(s);
      } catch (e) { await dumpTo(page, 'put-to-bed-fail'); throw e; }
    }
    note('พร้อม', `HN ${w.hn} · AN ${w.an} · เตียง ${w.bed}`);
  });

  test('IPD Physician Order + ห้องยา IPD — Icon / กด Icon / ส่งคำสั่ง / สร้างใบยา / ใบยารอจัด (ผู้ป่วย I)', tags('@SBH-4573-IPD', ['025', '026', '027', '028', '029', '030', '031']), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const s = load();
    const w = s.I;
    expect(w?.bedded, 'ต้องเตรียมผู้ป่วย I ก่อน (@SBH-4573-IPD-PREP)').toBeTruthy();
    note('ผู้ป่วย', `I HN ${w.hn} · AN ${w.an} · เตียง ${w.bed}`);
    if (!w.signed) {
      await openIpdOneDay(page, w);
      if (!w.ordered) {
        try {
          await ipdAddDrug(page, J2.code, '1');
          await ipdAddDrug(page, OTHER_IPD.code, '3');
        } catch (e) { await dumpTo(page, 'ipd-add-fail'); throw e; }
      }
      await main(page).getByText('Compact', { exact: true }).first().click();
      await page.waitForTimeout(3_000);
      await dumpTo(page, 'ipd-basket');
      await startClip(page, 'TC-025');
      await soft(`${TC('025')} ตะกร้า Physician Order IPD — Icon เฉพาะยา จ2`, async () => {
        const rows = await iconTable(page, `${TC('025')} Physician Order (One Day)`, [{ ...J2, want: true }, { ...OTHER_IPD, want: false }]);
        const a = await iconOf(page, J2.code);
        await markEvidence(expected(a.icon.first(), 'Icon เอกสาร จ2'), { target: (await iconOf(page, OTHER_IPD.code)).row, note: 'ไม่มี Icon' });
        await holdForClip(page, 1_500);
        expect(rows.every((x) => x.same), rows.map((x) => `${x.label} ${x.values[1]}`).join(' · ')).toBe(true);
      });
      await clearEvidenceMarks(page);
      await hideCompareTable(page);
      await startClip(page, 'TC-026');
      await soft(`${TC('026')} กด Icon ใน Physician Order IPD แสดงรายการเอกสาร`, async () => {
        const a = await iconOf(page, J2.code);
        await markEvidence(clicked(a.icon.first(), 'Icon เอกสาร จ2'));
        await snapEvidence(page, 'TC-026 ก่อนกด Icon');
        await clearEvidenceMarks(page);
        await a.icon.first().click();
        const dlg = docModal(page);
        await expect(dlg, 'ต้องเปิดหน้าต่าง เอกสารประกอบยา').toBeVisible({ timeout: 20_000 });
        await page.waitForTimeout(5_000);
        const item = dlg.getByRole('button', { name: /ข้อบ่งใช้ invasive fungal infection/ }).first();
        const viewer = dlg.getByText('ไม่พบเอกสาร').first();
        await markEvidence(expected(item, 'เอกสารที่ผูกกับยา'), ...((await viewer.isVisible().catch(() => false)) ? [{ target: viewer, note: 'ไฟล์ไม่พบ (404)' }] : []));
        await expect(item).toBeVisible();
      });
      await clearEvidenceMarks(page);
      const dlg = docModal(page);
      if (await dlg.isVisible().catch(() => false)) await dlg.locator('.ant-modal-close').first().click();
      await page.mouse.move(700, 700);
      await startClip(page, 'TC-027');
      await soft(`${TC('027')} บันทึกและ Sign คำสั่งยา จ2 ของ IPD ได้ตามปกติ`, async () => {
        if (!w.ordered) {
          const save2 = main(page).getByRole('button', { name: /^(save )?บันทึก$/ }).filter({ visible: true }).first();
          const saved = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /UpsertIpdOrder/.test(r.request().postData() ?? ''), { timeout: 60_000 });
          await markEvidence(clicked(save2));
          await snapEvidence(page, 'TC-027 ก่อนกดบันทึก');
          await clearEvidenceMarks(page);
          await save2.click();
          const body = await (await saved).text();
          expect(/"errors"/.test(body), `บันทึก Order IPD: ${body.slice(0, 200)}`).toBe(false);
          w.ordered = true;
          save(s);
          await page.waitForTimeout(3_000);
        }
        const sign = main(page).getByRole('button', { name: /^Sign( Order)?$/ }).filter({ visible: true }).first();
        await expect(sign).toBeVisible({ timeout: 30_000 });
        const signed = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /SignIPDOrdersByIds/.test(r.request().postData() ?? ''), { timeout: 90_000 });
        await markEvidence(clicked(sign));
        await snapEvidence(page, 'TC-027 ก่อนกด Sign');
        await clearEvidenceMarks(page);
        await sign.dispatchEvent('click');
        const docAlert = page.locator('.ant-modal:visible').filter({ hasText: 'ต้องการใช้เอกสารประกอบการสั่งยา' });
        if (await docAlert.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) {
          await markEvidence(alerted(docAlert, 'แจ้งเตือนเอกสาร จ2 (SBH-1183)'), clicked(docAlert.getByRole('button', { name: 'ดำเนินการต่อ' })));
          await snapEvidence(page, 'TC-027 แจ้งเตือนเอกสาร จ2');
          await clearEvidenceMarks(page);
          await docAlert.getByRole('button', { name: 'ดำเนินการต่อ' }).click();
        }
        const res = await signed;
        const body = await res.text();
        note('Sign IPD', body.slice(0, 200));
        expect(res.ok() && !/"errors"/.test(body), `Sign คำสั่ง IPD: ${body.slice(0, 200)}`).toBe(true);
        w.signed = true;
        save(s);
        await page.waitForTimeout(3_000);
        await markEvidence(expected(main(page).getByText(J2.code).first(), 'Sign แล้ว (ไม่ถูก Block)'));
      });
      await clearEvidenceMarks(page);
      if (!w.signed) { await dumpTo(page, 'ipd-sign-fail'); finish(); return; }
    }

    // ห้องยา IPD
    const gotoIpdPharmacy = async () => {
      await page.goto('/cortex/pharmacy/ipd/medication-orders');
      const pick = main(page).getByRole('heading', { name: 'เลือกห้องยา' });
      const tabs = main(page).getByRole('tab').first();
      await expect(pick.or(tabs).first()).toBeVisible({ timeout: 90_000 });
      if (await pick.isVisible().catch(() => false)) {
        await main(page).getByRole('combobox').first().click();
        await expect(options(page).first()).toBeVisible({ timeout: 20_000 });
        const rooms = (await options(page).allInnerTexts()).map((x) => x.trim());
        note('ห้องยาที่เลือกได้', rooms.join(' · '));
        const opt = options(page).filter({ hasText: /ผู้ป่วยใน|IPD/ }).first();
        await ((await opt.count()) ? opt : options(page).first()).click();
        await page.waitForTimeout(1_500);
        const submit = page.getByRole('button', { name: 'ส่ง' });
        if (!(await submit.isEnabled().catch(() => false))) {
          await main(page).getByRole('combobox').nth(1).click({ force: true });
          await expect(options(page).first()).toBeVisible({ timeout: 20_000 });
          note('ช่องบริการ', (await options(page).allInnerTexts()).join(' · '));
          await options(page).first().evaluate((el) => (el as HTMLElement).click());
        }
        await expect(submit).toBeEnabled({ timeout: 15_000 });
        await submit.click();
      }
      await expect(tabs).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(2_000);
    };
    const ipdTab = async (tab: RegExp) => {
      await gotoIpdPharmacy();
      await main(page).getByRole('tab', { name: tab }).first().click();
      await page.waitForTimeout(2_000);
      const search = main(page).getByPlaceholder(/ค้นหา AN, HN|ค้นหา/).first();
      await search.fill(w.hn);
      await search.press('Enter');
      await page.waitForTimeout(3_500);
      const row = main(page).locator('tr.ant-table-row').filter({ hasText: w.hn }).first();
      await expect(row, `ต้องมีแถวของ HN ${w.hn} ในแท็บ ${tab.source}`).toBeVisible({ timeout: 60_000 });
      return row;
    };
    // Order IPD ที่ Sign แล้ว = "รอส่งห้องยา · รอพยาบาลรับ" → กด "รับทราบคำสั่ง" (หน้าสรุป IPD) ก่อน Order จึงไปห้องยาชั้น 1 (SBH Dev 21 ธ.ค. 2026)
    if (!w.acked) {
      await startClip(page, 'gap');
      await page.goto(`/cortex/next/patients/${w.hn}?an=${w.an}&fromApp=ipd`);
      await expect(main(page).getByText(`HN ${w.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
      const ack = main(page).getByRole('button', { name: 'รับทราบคำสั่ง' }).first();
      await expect(ack, 'ต้องมีปุ่ม รับทราบคำสั่ง').toBeVisible({ timeout: 60_000 });
      const done = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /Acknowledge/i.test(r.request().postData() ?? ''), { timeout: 60_000 }).catch(() => undefined);
      await markEvidence(clicked(ack, 'รับทราบคำสั่ง (เตรียมส่งห้องยา)'));
      await snapEvidence(page, 'เตรียม รับทราบคำสั่ง IPD');
      await clearEvidenceMarks(page);
      await ack.click();
      const dlgOk = page.locator('.ant-modal:visible').getByRole('button', { name: /ยืนยัน|ตกลง|รับทราบ/ }).last();
      if (await dlgOk.isVisible({ timeout: 5_000 }).catch(() => false)) await dlgOk.click();
      const r = await done;
      note('รับทราบคำสั่ง', r ? `${r.status()} ${(await r.text()).slice(0, 150)}` : 'ไม่เห็นคำสั่ง Acknowledge');
      await page.waitForTimeout(4_000);
      w.acked = true;
      save(s);
    }
    if (!w.rx) {
      try {
        const row = await ipdTab(/Order รอยืนยัน/);
        await row.locator('td').nth(2).click();
        await expect(page.getByRole('button', { name: 'สร้างใบยา', exact: true })).toBeVisible({ timeout: 90_000 });
        await page.waitForTimeout(4_000);
        await dumpTo(page, 'ipd-create-page');
      } catch (e) { await dumpTo(page, 'ipd-pharmacy-fail'); throw e; }
      await startClip(page, 'TC-028');
      await soft(`${TC('028')} หน้าสร้างใบยา IPD (One day) แสดง Icon`, () => phaIcon(page, '028', 'หน้าสร้างใบยา IPD'));
      await clearEvidenceMarks(page);
      await hideCompareTable(page);
      await startClip(page, 'TC-029');
      await soft(`${TC('029')} สร้างใบยา IPD ที่มียา จ2 ได้ตามปกติ`, async () => {
        const create = page.getByRole('button', { name: 'สร้างใบยา', exact: true });
        await markEvidence(clicked(create));
        await snapEvidence(page, 'TC-029 ก่อนกดสร้างใบยา');
        await clearEvidenceMarks(page);
        const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/cortex-api\/(ipd\/)?prescriptions/.test(r.url()), { timeout: 90_000 });
        await create.click();
        const r = await res;
        const body = await r.text();
        note('สร้างใบยา IPD', `${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} ${body.slice(0, 200)}`);
        expect(r.status(), `สร้างใบยา IPD: ${body.slice(0, 200)}`).toBeLessThan(300);
        const id = body.match(/\d{6}-\d{5}/)?.[0];
        w.rx = id ?? 'created';
        save(s);
        await page.waitForTimeout(3_000);
        const row = await ipdTab(/ใบยารอจัด/);
        await markEvidence(expected(row, `ใบยา ${w.rx} อยู่แท็บใบยารอจัด`));
      });
      await clearEvidenceMarks(page);
    }
    await startClip(page, 'TC-030');
    await soft(`${TC('030')} ใบยารอจัด IPD แสดง Icon`, async () => {
      const row = await ipdTab(/ใบยารอจัด/);
      await row.locator('td').nth(2).click();
      await page.waitForTimeout(6_000);
      await dumpTo(page, 'ipd-rx-wait');
      await phaIcon(page, '030', 'ใบยารอจัด IPD');
    });
    await clearEvidenceMarks(page);
    await hideCompareTable(page);
    await startClip(page, 'TC-031');
    await soft(`${TC('031')} กด Icon ที่ใบยารอจัด IPD เปิดเมนูเอกสารใน Left Panel`, async () => {
      const a = await iconOf(page, J2.code);
      await markEvidence(clicked(a.icon.first(), 'Icon เอกสาร จ2'));
      await snapEvidence(page, 'TC-031 ก่อนกด Icon');
      await clearEvidenceMarks(page);
      await a.icon.first().click();
      const tab = page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: /^เอกสาร$/ }).first();
      await expect(tab, 'ต้องเปิดแท็บ เอกสาร').toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(3_000);
      await markEvidence(expected(tab, 'เมนูเอกสาร (Left Panel)'), { target: main(page).getByText(`HN ${w.hn}`).first(), note: 'ผู้ป่วยรายเดียวกัน' });
    });
    await clearEvidenceMarks(page);
    await startClip(page, 'after');
    finish();
  });

  test('TC-027 ถ่ายใหม่ — สั่ง MED0000247 One Day อีกรายการ → Sign ได้ (ผู้ป่วย I)', tags('@SBH-4573-TC027', ['027']), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const w = load().I;
    expect(w?.signed, 'ผู้ป่วย I ต้องผ่านชุด IPD มาแล้ว').toBeTruthy();
    note('ผู้ป่วย', `I HN ${w.hn} · AN ${w.an} · สั่ง ${J2.code} One Day เพิ่ม 1 รายการเพื่อถ่าย TC-027 ใหม่ (รอบแรกกรอบล้อมแค่รหัสยา / คลิปจบหน้าล็อกอิน)`);
    await openIpdOneDay(page, w);
    await ipdAddDrug(page, J2.code, '1');
    await startClip(page, 'TC-027');
    await soft(`${TC('027')} บันทึกและ Sign คำสั่งยา จ2 ของ IPD ได้ตามปกติ`, async () => {
      const save2 = main(page).getByRole('button', { name: /^(save )?บันทึก$/ }).filter({ visible: true }).first();
      const saved = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /UpsertIpdOrder/.test(r.request().postData() ?? ''), { timeout: 60_000 });
      await markEvidence({ target: main(page).getByRole('row').filter({ hasText: NAME_OF[J2.code] }).filter({ has: page.getByRole('button', { name: 'ลบ' }) }).first(), note: 'รายการ จ2 ในตะกร้า' }, clicked(save2));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-027 ก่อนกดบันทึก');
      await clearEvidenceMarks(page);
      await save2.click();
      const body = await (await saved).text();
      expect(/"errors"/.test(body), `บันทึก Order IPD: ${body.slice(0, 200)}`).toBe(false);
      await page.waitForTimeout(3_000);
      const sign = main(page).getByRole('button', { name: /^Sign( Order)?$/ }).filter({ visible: true }).first();
      await expect(sign).toBeVisible({ timeout: 30_000 });
      const signed = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /SignIPDOrdersByIds/.test(r.request().postData() ?? ''), { timeout: 90_000 });
      await markEvidence(clicked(sign));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-027 ก่อนกด Sign');
      await clearEvidenceMarks(page);
      await sign.dispatchEvent('click');
      const docAlert = page.locator('.ant-modal:visible').filter({ hasText: 'ต้องการใช้เอกสารประกอบการสั่งยา' });
      if (await docAlert.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) {
        const go = docAlert.getByRole('button', { name: 'ดำเนินการต่อ' });
        await markEvidence(alerted(docAlert, 'แจ้งเตือนเอกสาร จ2 (SBH-1183)'), clicked(go));
        await holdForClip(page, 1_500);
        await snapEvidence(page, 'TC-027 แจ้งเตือนเอกสาร จ2');
        await clearEvidenceMarks(page);
        await go.click();
      }
      const res = await signed;
      const sb = await res.text();
      note('Sign IPD', sb.slice(0, 200));
      expect(res.ok() && !/"errors"/.test(sb), `Sign คำสั่ง IPD: ${sb.slice(0, 200)}`).toBe(true);
      await page.waitForTimeout(4_000);
      const card = main(page).locator('div').filter({ hasText: /AMPHOTERICIN/ }).filter({ hasText: 'รอส่งห้องยา' }).filter({ hasText: 'รอพยาบาลรับ' }).last();
      const chip = card.getByText('รอส่งห้องยา').first();
      await chip.scrollIntoViewIfNeeded();
      await markEvidence(expected(chip, 'Sign แล้ว · รอส่งห้องยา (ไม่ถูก Block)'));
      await holdForClip(page, 2_500);
    });
    await clearEvidenceMarks(page);
    await startClip(page, 'after');
    finish();
  });
});
