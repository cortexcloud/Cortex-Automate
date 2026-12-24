import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { createWalkInVisit, openEmrCpoe, signAllOrders, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { expect, test } from '../../../mock-data/fixtures';
import { norm } from '../../../mock-data/station-nur';
import { openVisitPanel, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-5038 [OPD][Order Imaging] — สั่ง X-ray / US / CT ไม่ได้ทุกความเร่งด่วน (dev เพิ่มกฎใน master data imaging_category_order_rule บน SBH Dev)
// EXE SBH-5336 → HPY SBH-5340 (TC-001–011 = SBH-5355–5365) · EDG SBH-5341 (TC-012 / 013 = SBH-5366 / 5367)
// SBH Dev · บัญชี Super_User · ผู้ป่วย UAT ใหม่ 1 ราย (Visit Walk-in คลินิกอายุรกรรมโรคทั่วไป) จดที่ .cache/5038/state-<ระบบ>.json — รันซ้ำใช้รายเดิม · SBH5038_NEW=1 = สร้างใหม่
// เทส A = TC-001–009, 012, 013, 011 (ไม่ส่งคำสั่ง · ลบแถวร่างหลังทุก TC) · เทส B = TC-010 ส่งคำสั่ง X-ray จริง (รันครั้งเดียวต่อ Visit)
// Routine แบบวันอื่น: ลองตารางตั้งต้นของหน้าต่างก่อน ไม่เข้าตะกร้า → ลองตารางที่เริ่ม 08:00 เทียบ (ตาราง "for test" เริ่ม 02:00 — ดู screens/opd.md SBH-4565)
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-5038-imaging-order-rules.spec.ts --headed --project=chrome --no-deps --grep "@SBH-5038-A( |$)" --output=<scratchpad>/run-5038a
// SBH5038_ONLY=004,007 = เฉพาะ TC

const ISSUE: Record<string, number> = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [String(i + 1).padStart(3, '0'), 5355 + i]));
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const DIR = path.join(__dirname, '..', '..', '..', '.cache', '5038');
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
const ONLY = (process.env.SBH5038_ONLY ?? '').split(',').filter(Boolean);
const want = (tc: string) => !ONLY.length || ONLY.includes(tc);

const ITEM = {
  XR: { code: 'IMG0000012', name: 'CHEST' },
  CT: { code: 'IMG0000559', name: 'CT Chest without contrast' },
  US: { code: 'IMG0000499', name: 'US : Lower abdomen/Pelvis' },
} as const;
type Cat = keyof typeof ITEM;
type Urgency = 'Routine' | 'Urgent' | 'Emergency';
type Day = 'วันนี้' | 'วันอื่น';
const CART_CASES: { tc: string; cat: Cat; urgency: Urgency; day: Day }[] = [
  { tc: '001', cat: 'XR', urgency: 'Routine', day: 'วันนี้' },
  { tc: '002', cat: 'XR', urgency: 'Urgent', day: 'วันนี้' },
  { tc: '003', cat: 'XR', urgency: 'Emergency', day: 'วันนี้' },
  { tc: '004', cat: 'CT', urgency: 'Routine', day: 'วันอื่น' },
  { tc: '005', cat: 'CT', urgency: 'Urgent', day: 'วันอื่น' },
  { tc: '006', cat: 'CT', urgency: 'Emergency', day: 'วันนี้' },
  { tc: '007', cat: 'US', urgency: 'Routine', day: 'วันอื่น' },
  { tc: '008', cat: 'US', urgency: 'Urgent', day: 'วันอื่น' },
  { tc: '009', cat: 'US', urgency: 'Emergency', day: 'วันนี้' },
];

const main = (page: Page) => page.getByRole('main');
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const warnBar = (page: Page) => main(page).getByText(/ไม่เปิดให้สั่งตรวจ/).filter({ visible: true });
const typeButton = (form: Locator, day: Day) => form.locator('label.ant-radio-button-wrapper').filter({ hasText: new RegExp(`^${day}$`) });
const cls = async (l: Locator) => (await l.getAttribute('class')) ?? '';
const isLocked = async (l: Locator) => /wrapper-disabled/.test(await cls(l));
const isChecked = async (l: Locator) => /wrapper-checked/.test(await cls(l));
const cartRow = (page: Page, code: string) => main(page).getByRole('row').filter({ hasText: `[${code}]` }).first();
/** วันที่ห่างจากวันนี้ n วัน (Asia/Bangkok) */
function dayAhead(n: number) {
  const [y, m, d] = new Date(Date.now() + n * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }).split('-');
  return { d: String(Number(d)), m, be: `${d}/${m}/${Number(y) + 543}` };
}

interface State { hn?: string; name?: string; vn?: string; en?: string; sent?: string }
async function preparePatient(page: Page, auth: () => string): Promise<State> {
  fs.mkdirSync(DIR, { recursive: true });
  const s: State = fs.existsSync(STATE) && !process.env.SBH5038_NEW ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
  const save = () => fs.writeFileSync(STATE, JSON.stringify(s, null, 2));
  if (!s.hn) {
    await page.goto('/cortex/apps');
    await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
    const r = await registerRegPatient(page, auth(), 'SBH5038');
    Object.assign(s, { hn: r.hn, name: `${r.patient.firstName} ${r.patient.familyName}` });
    save();
  }
  if (!s.vn) {
    await openVisitPanel(page, s.hn!);
    Object.assign(s, await createWalkInVisit(page));
    save();
  }
  return s;
}

/** Order Search (รูปแบบเดิม) → เลือกรายการรังสี → ฟอร์มของรายการ · ช่องค้นบางรอบค้างไม่มีตัวเลือก → ล้างแล้วพิมพ์ใหม่ (ไม่เกิน 3 ครั้ง) */
async function selectImaging(page: Page, cat: Cat): Promise<{ box: Locator; form: Locator }> {
  const { code } = ITEM[cat];
  const box = main(page).getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/);
  const option = options(page).filter({ hasText: `[${code}]` }).first();
  for (let i = 0; i < 3; i++) {
    await box.click({ timeout: 60_000 });
    await box.fill('');
    await page.keyboard.type(code, { delay: 30 });
    if (await option.waitFor({ timeout: 20_000 }).then(() => true, () => false)) break;
  }
  await expect(option, `ค้นหา ${code} ต้องเจอ`).toBeVisible();
  await option.click();
  const form = main(page).locator('form').filter({ hasText: /วันอื่น/ }).last();
  await expect(form, 'ฟอร์มของรายการรังสีต้องมีประเภท วันนี้ / วันอื่น').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  return { box, form };
}

const urgencySelect = (form: Locator) => form.locator('.ant-form-item').filter({ hasText: 'ความเร่งด่วน' }).first().locator('.ant-select').first();
async function chooseUrgency(page: Page, form: Locator, u: Urgency) {
  await urgencySelect(form).click();
  await options(page).filter({ hasText: new RegExp(`^${u}$`) }).first().click();
  await expect(urgencySelect(form)).toContainText(u);
  await page.waitForTimeout(1_500);
}

/** Routine วันอื่น: ตรวจตารางห้องตรวจ → (เลือกตาราง) → พรุ่งนี้ → เลือก · คืนชื่อตาราง + ข้อความรอบนัด */
async function pickSchedule(page: Page, form: Locator, tc: string, table?: RegExp): Promise<string> {
  await form.getByRole('button', { name: 'ตรวจตารางห้องตรวจ' }).click();
  const dlg = page.getByRole('dialog').filter({ hasText: 'เลือกห้อง Imaging' }).last();
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3_000);
  const tableSelect = dlg.locator('.ant-select').nth(1);
  if (table) {
    await tableSelect.click();
    await page.waitForTimeout(1_000);
    const all = (await options(page).allInnerTexts()).map(norm);
    const opt = options(page).filter({ hasText: table }).first();
    if (!(await opt.isVisible().catch(() => false))) {
      await page.keyboard.press('Escape');
      await dlg.getByRole('button', { name: 'ยกเลิก' }).click();
      return `ไม่มีตาราง ${table.source} (มี: ${all.join(' / ') || '-'})`;
    }
    await opt.click();
    await page.waitForTimeout(3_000);
  }
  const t = dayAhead(1);
  if (t.m !== dayAhead(0).m) await dlg.locator('button').filter({ has: page.locator('[aria-label="right"]') }).first().click();
  const cell = dlg.locator('button[class*="_cell_"]:not([disabled])').filter({ has: page.locator('span[class*="_dateNum_"]', { hasText: new RegExp(`^${t.d}$`) }) }).first();
  await expect(cell, `ตารางห้องตรวจต้องมีช่องว่างวันที่ ${t.be}`).toBeVisible({ timeout: 30_000 });
  await cell.click();
  const summary = dlg.getByText(/จองรอบใหม่วันที่|นัดหมายวันที่/).first();
  await expect(summary, 'เลือกวันแล้วต้องได้รอบนัด').toBeVisible({ timeout: 20_000 });
  const pick = dlg.getByRole('button', { name: /^เลือก$/ });
  await markEvidence(clicked(cell), clicked(pick));
  await snapEvidence(page, `TC-${tc} ก่อนกด — เลือกรอบนัด${table ? ' (ตาราง 08.00)' : ''}`);
  const text = `ตาราง "${norm(await tableSelect.innerText())}" · ${norm(await summary.innerText())}`;
  await clearEvidenceMarks(page);
  await pick.click();
  await expect(dlg).toBeHidden({ timeout: 20_000 });
  await page.waitForTimeout(1_500);
  return text;
}

/** Urgent วันอื่น: ช่วงวันที่ต้องการผล (วันเริ่มต้น – วันสิ้นสุด) = พรุ่งนี้ – มะรืน */
async function pickResultRange(page: Page, form: Locator): Promise<string> {
  const start = form.locator('#requestedResultRange');
  await start.click();
  const panels = page.locator('.ant-picker-dropdown:visible .ant-picker-date-panel');
  await expect(panels.first()).toBeVisible({ timeout: 10_000 });
  const now = dayAhead(0);
  for (const day of [dayAhead(1), dayAhead(2)]) {
    await panels.nth(day.m === now.m ? 0 : 1).locator('td.ant-picker-cell-in-view').filter({ hasText: new RegExp(`^${day.d}$`) }).first().click();
    await page.waitForTimeout(800);
  }
  const inputs = form.locator('.ant-picker-range input');
  return `${await inputs.nth(0).inputValue()} – ${await inputs.nth(1).inputValue()}`;
}

/** กด เพิ่มลงตะกร้า → คำตอบ UpsertOpdOrder + ข้อความแจ้ง + แถวในตะกร้า */
async function addToCart(page: Page, form: Locator, code: string, label = '') {
  const notices: string[] = [];
  const watch = setInterval(async () => {
    const t = norm((await page.locator('.ant-notification-notice, .ant-message-notice').allInnerTexts().catch(() => [])).join(' | '));
    if (t && !notices.includes(t)) notices.push(t);
  }, 250);
  const res = page.waitForResponse((r) => r.url().endsWith('/cortex-api/graphql') && /UpsertOpdOrder/.test(r.request().postData() ?? ''), { timeout: 25_000 }).catch(() => undefined);
  await form.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
  const r = await res;
  const body = r ? ((await r.json().catch(() => ({}))) as { errors?: { message: string }[] }) : undefined;
  if (body?.errors?.length) {
    const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /ผิดพลาด/ }).first();
    if (await toast.waitFor({ timeout: 3_000 }).then(() => true, () => false)) {
      await toast.hover({ timeout: 2_000 }).catch(() => undefined);
      await markEvidence(alerted(toast)).catch(() => undefined);
      await snapEvidence(page, `${label} หลังกด — แจ้งเตือน`);
      await clearEvidenceMarks(page);
      await page.mouse.move(400, 640);
    }
  }
  await page.waitForTimeout(3_500);
  clearInterval(watch);
  const inCart = await cartRow(page, code).isVisible().catch(() => false);
  return { inCart, error: body?.errors?.map((e) => e.message).join(' · ') ?? (r ? '' : 'ระบบไม่ส่งคำขอบันทึกตะกร้า'), notices: notices.join(' | ') };
}

/** สลับเป็น Compact แล้วล้างร่าง X-ray เดิม (ร่างของ Compact แยกจากตะกร้ารูปแบบเดิม) */
const compactRows = (page: Page) => main(page).getByRole('row').filter({ has: page.locator('button[aria-label^="[IMG0000012]"]') });
async function openCompact(page: Page) {
  await page.locator('label').filter({ has: page.locator('[title="Compact"]') }).first().click();
  await expect(main(page).getByText(/Investigate and others/).first()).toBeVisible({ timeout: 40_000 });
  await expect(main(page).getByText(/กำลังโหลดฉบับร่าง/)).toHaveCount(0, { timeout: 60_000 });
  await page.waitForTimeout(3_000);
}
async function clearCompact(page: Page) {
  let n = 0;
  for (; n < 5 && (await compactRows(page).count()); n++) {
    await compactRows(page).first().locator('button[aria-label="ยกเลิก"]').evaluate((el) => (el as HTMLElement).click());
    const ok = page.locator('.ant-popover:visible, .ant-popconfirm:visible, .ant-modal:visible').getByRole('button', { name: /^(ยืนยัน|ตกลง|ลบ)$/ }).first();
    if (await ok.waitFor({ timeout: 3_000 }).then(() => true, () => false)) await ok.click();
    await page.waitForTimeout(2_500);
  }
  await expect(compactRows(page), 'ล้างร่าง X-ray ใน Compact').toHaveCount(0);
  return n;
}

/** ลบแถวร่าง (ยังไม่ส่ง) ของรายการรังสีทั้ง 3 ตัวออกจากตะกร้า */
async function clearDrafts(page: Page, keepXr = false) {
  let n = 0;
  for (const { code } of keepXr ? [ITEM.CT, ITEM.US] : Object.values(ITEM)) { // keepXr = Visit นี้ส่ง X-ray แล้ว ห้ามลบแถวนั้น
    for (let i = 0; i < 4 && (await cartRow(page, code).count()); i++) {
      await page.mouse.move(400, 640);
      await cartRow(page, code).locator('[aria-label="delete"]').first().evaluate((el) => ((el.closest('button') ?? el) as HTMLElement).click());
      const ok = page.locator('.ant-popover:visible, .ant-popconfirm:visible').getByRole('button', { name: 'ยืนยัน' }).first();
      if (await ok.waitFor({ timeout: 4_000 }).then(() => true, () => false)) await ok.click();
      await expect(cartRow(page, code)).toHaveCount(0, { timeout: 15_000 }).catch(() => undefined); // ลบเสร็จช้าได้ > 2.5 วิ
      n++;
    }
    await expect(cartRow(page, code), `ลบ ${code} ออกจากตะกร้า`).toHaveCount(0);
  }
  return n;
}

const TABLE = { side: 'right' as const, width: '900px', top: '700px' };

test.describe('SBH-5038 สั่ง Order Imaging ตามกฎหมวด × ความเร่งด่วน (Retest)', () => {
  test.beforeEach(async ({ page }) => {
    await useExistingOrderLayout(page);
  });

  test(
    'เพิ่ม XR / CT / US ลงตะกร้าทุกความเร่งด่วน + ประเภทที่ถูกล็อก + Compact',
    {
      tag: ['@SBH-5038', '@SBH-5038-A', ...Object.entries(ISSUE).filter(([tc]) => tc !== '010').map(([, id]) => `@SBH-${id}`)],
      annotation: ['SBH-5038', 'SBH-5336', 'SBH-5340', 'SBH-5341'].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(2_400_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const s = await preparePatient(page, auth);
      // ส่ง X-ray แล้ว (TC-010) → รันซ้ำได้เฉพาะ TC ของ CT / US (SBH5038_ONLY=004,…)
      const sent = !!s.sent;
      if (sent && !(ONLY.length && ONLY.every((tc) => /^00[4-9]$|^012$/.test(tc)))) throw new Error('Visit นี้ส่งคำสั่ง X-ray แล้ว (TC-010) — ใช้ SBH5038_NEW=1');
      note('ผู้ป่วย', `${s.name} · HN ${s.hn} · ${s.vn} · ${s.en}`);
      await openEmrCpoe(page, { hn: s.hn!, vn: s.vn!, en: s.en! });
      note('ล้างแถวร่างเดิม', `${await clearDrafts(page, sent)} แถว`);

      for (const c of CART_CASES.filter((x) => want(x.tc))) {
        const item = ITEM[c.cat];
        await startClip(page, `TC-${c.tc}`);
        const ok = await soft(`TC-${c.tc} (SBH-${ISSUE[c.tc]}) สั่ง ${c.cat} ${c.urgency} แบบ${c.day} เพิ่มลงตะกร้าได้`, async () => {
          const attempt = async (table?: RegExp) => {
            const { form } = await selectImaging(page, c.cat);
            await chooseUrgency(page, form, c.urgency);
            const bar = await warnBar(page).count();
            const button = typeButton(form, c.day);
            const locked = await isLocked(button);
            let when = dayAhead(0).be;
            if (!locked) {
              await button.click();
              await page.waitForTimeout(1_000);
              if (c.day === 'วันอื่น') when = c.urgency === 'Routine' ? await pickSchedule(page, form, c.tc, table) : await pickResultRange(page, form);
            }
            if (/^ไม่มีตาราง/.test(when)) return { bar, locked, when, inCart: false, error: when, notices: '' };
            await markEvidence(filled(urgencySelect(form)), clicked(button), clicked(form.getByRole('button', { name: /เพิ่มลงตะกร้า/ })));
            await snapEvidence(page, `TC-${c.tc} ก่อนกด — เพิ่มลงตะกร้า${table ? ' (ตาราง 08.00)' : ''}`);
            await clearEvidenceMarks(page);
            return { bar, locked, when, ...(await addToCart(page, form, item.code, `TC-${c.tc}`)) };
          };
          const show = async (r: Awaited<ReturnType<typeof attempt>>, label: string) => {
            note(`TC-${c.tc}${label}`, `แถบเหลือง ${r.bar} · ปุ่ม${c.day} ${r.locked ? 'ล็อก' : 'เลือกได้'} · วันที่ ${r.when} · เข้าตะกร้า ${r.inCart} · error "${r.error}" · แจ้งเตือน "${r.notices}"${r.inCart ? ` · แถว ${norm(await cartRow(page, item.code).innerText())}` : ''}`);
            const rows: CompareRow[] = [
              { label: 'แถบเหลือง', values: ['ไม่ขึ้น', r.bar ? 'ขึ้น' : 'ไม่ขึ้น'], same: !r.bar },
              { label: `ประเภท ${c.day}`, values: ['เลือกได้', r.locked ? 'ถูกล็อก' : `เลือกได้ (${r.when})`], same: !r.locked },
              { label: 'ตะกร้า', values: [`มี ${item.name}`, r.inCart ? `มี ${item.name}` : `ไม่มี${r.error ? ` (${r.error.slice(0, 120)})` : ''}`], same: r.inCart },
              { label: 'ข้อความแจ้ง', values: ['ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"', r.notices.slice(0, 120) || 'ไม่มีข้อความแจ้ง'], same: !/สั่งตรวจตามเงื่อนไขนี้ไม่ได้|ผิดพลาด/.test(r.notices) },
            ];
            await showCompareTable(page, `TC-${c.tc}${label} ${c.cat} ${c.urgency} ${c.day}`, ['Expected', 'จริง'], rows, TABLE);
            if (r.inCart) await markEvidence(expected(cartRow(page, item.code), `${c.cat} ${c.urgency} เข้าตะกร้า`));
            else await markEvidence(expected(main(page).getByRole('columnheader', { name: 'รายการ' }).first(), `มี ${item.name} · จริง: ไม่เข้าตะกร้า`));
            await snapEvidence(page, `TC-${c.tc} หลังกด — ตะกร้า${label ? ' (ตาราง 08.00)' : ''}`);
            await holdForClip(page, 1_500);
            await clearEvidenceMarks(page);
          };
          const r = await attempt();
          await show(r, '');
          let alt = '';
          if (!r.inCart && c.urgency === 'Routine' && c.day === 'วันอื่น') {
            await hideCompareTable(page);
            const r2 = await attempt(/08[:.]00/);
            await show(r2, ' ตารางเริ่ม 08:00');
            alt = ` · ลองตารางเริ่ม 08:00: ${r2.inCart ? 'เข้าตะกร้า' : `ไม่เข้า (${r2.error})`}`;
          }
          expect(r.bar, 'ต้องไม่ขึ้นแถบเหลือง').toBe(0);
          expect(r.locked, `ต้องเลือก ${c.day} ได้`).toBe(false);
          expect(r.inCart, `${item.name} ต้องเข้าตะกร้า · ${r.error}${alt}`).toBe(true);
          await markEvidence(expected(cartRow(page, item.code), `${c.cat} ${c.urgency} เข้าตะกร้า`));
        });
        await startClip(page, `gap-${c.tc}`);
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        if (!ok) await openEmrCpoe(page, { hn: s.hn!, vn: s.vn!, en: s.en! });
        await clearDrafts(page, sent);
      }

      for (const c of [
        { tc: '012', cat: 'CT' as Cat, urgency: 'Routine' as Urgency, day: 'วันนี้' as Day },
        { tc: '013', cat: 'XR' as Cat, urgency: 'Emergency' as Urgency, day: 'วันอื่น' as Day },
      ].filter((x) => want(x.tc))) {
        await startClip(page, `TC-${c.tc}`);
        await soft(`TC-${c.tc} (SBH-${ISSUE[c.tc]}) ${c.cat} ${c.urgency} เลือก${c.day}ไม่ได้`, async () => {
          const { form } = await selectImaging(page, c.cat);
          await chooseUrgency(page, form, c.urgency);
          const button = typeButton(form, c.day);
          const locked = await isLocked(button);
          const b = (await button.boundingBox())!;
          await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
          await page.waitForTimeout(1_000);
          const picked = await isChecked(button);
          note(`TC-${c.tc}`, `ปุ่ม${c.day} ${locked ? 'ล็อก' : 'ไม่ล็อก'} · กดแล้ว${picked ? 'ถูกเลือก' : 'ไม่ถูกเลือก'}`);
          await showCompareTable(page, `TC-${c.tc} ${c.cat} ${c.urgency}`, ['Expected', 'จริง'], [
            { label: `ปุ่ม ${c.day}`, values: ['ถูกล็อก', locked ? 'ถูกล็อก' : 'ไม่ล็อก'], same: locked },
            { label: `กดปุ่ม ${c.day}`, values: ['เลือกไม่ได้', picked ? 'ถูกเลือก' : 'เลือกไม่ได้'], same: !picked },
          ], { ...TABLE, top: '900px' });
          await markEvidence(filled(urgencySelect(form)), expected(button, `${c.day} ถูกล็อก`));
          await holdForClip(page, 1_500);
          expect(locked, `ปุ่ม ${c.day} ต้องถูกล็อก`).toBe(true);
          expect(picked, `กด ${c.day} แล้วต้องเลือกไม่ได้`).toBe(false);
        });
        await startClip(page, `gap-${c.tc}`);
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await openEmrCpoe(page, { hn: s.hn!, vn: s.vn!, en: s.en! });
      }

      if (want('011')) {
        await openCompact(page);
        note('ล้างร่างเดิมใน Compact', `${await clearCompact(page)} แถว`);
        await startClip(page, 'TC-011');
        const row = compactRows(page).first();
        await soft(`TC-011 (SBH-${ISSUE['011']}) Compact เลือก Imaging แล้วไม่ขึ้นข้อความแดง`, async () => {
          const box = main(page).getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).filter({ visible: true }).first();
          const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'IMG0000012' }).first();
          for (let i = 0; i < 3; i++) {
            await box.click();
            await box.fill('');
            await page.keyboard.type('IMG0000012', { delay: 30 });
            if (await option.waitFor({ timeout: 20_000 }).then(() => true, () => false)) break;
          }
          await option.click();
          await expect(row, 'รายการต้องเข้าตะกร้า Compact').toBeVisible({ timeout: 30_000 });
          await page.waitForTimeout(2_000);
          // เลือกความเร่งด่วน: กดชื่อรายการ → แผงรายละเอียดของแถว
          await row.locator('button[aria-label^="[IMG0000012]"]').click();
          await page.waitForTimeout(3_000);
          const field = page.locator('.ant-form-item').filter({ hasText: 'ความเร่งด่วน' }).filter({ visible: true }).last().locator('.ant-select').first();
          await expect(field, 'แผงรายละเอียดต้องมีช่องความเร่งด่วน').toBeVisible({ timeout: 10_000 });
          await field.click();
          await options(page).filter({ hasText: /^Emergency$/ }).first().click();
          await page.waitForTimeout(1_500);
          // ปุ่ม บันทึก ของแผงล่าง อยู่คู่กับปุ่ม ปิด (คนละปุ่มกับ บันทึก ของเลย์เอาต์)
          const closeBtn = main(page).getByRole('button', { name: 'ปิด', exact: true }).last();
          const saveBtn = closeBtn.locator('xpath=ancestor::div[.//button[contains(., "บันทึก")]][1]').getByRole('button', { name: /บันทึก/ }).last();
          await markEvidence(filled(field), clicked(saveBtn));
          await snapEvidence(page, 'TC-011 ก่อนกด — บันทึก Emergency');
          await clearEvidenceMarks(page);
          await saveBtn.click();
          await page.waitForTimeout(4_000);
          const red = await main(page).getByText(/ข้อมูลที่ต้องระบุ/).filter({ visible: true }).allInnerTexts();
          const text = norm(await row.innerText());
          note('TC-011', `แถว ${text} · ข้อความแดง ${red.map(norm).join(' | ') || 'ไม่มี'}`);
          await showCompareTable(page, 'TC-011 Compact XR Emergency', ['Expected', 'จริง'], [
            { label: 'ตะกร้า', values: ['มี CHEST', text.slice(0, 80)], same: /CHEST/.test(text) },
            { label: 'ความเร่งด่วน', values: ['Emergency', /emergency/i.test(text) ? 'emergency' : text.slice(0, 60)], same: /emergency/i.test(text) },
            { label: 'ข้อความแดง', values: ['ไม่มี "ข้อมูลที่ต้องระบุ: ความเร่งด่วนที่กฎอนุญาต…"', red.map(norm).join(' | ') || 'ไม่มี'], same: !red.length },
          ], TABLE);
          await markEvidence(expected(row, 'CHEST อยู่ในตะกร้า ไม่มีข้อความแดง'));
          await holdForClip(page, 1_500);
          expect(red, 'ต้องไม่มีข้อความแดง').toEqual([]);
          expect(text, 'ความเร่งด่วนในแถวต้องเป็น Emergency').toMatch(/emergency/i);
        });
        await startClip(page, 'gap-011');
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        note('ลบแถวร่าง Compact', `${await clearCompact(page)} แถว`);
      }
      finish();
    },
  );

  test(
    'ส่งคำสั่ง X-ray จากตะกร้า',
    { tag: ['@SBH-5038', '@SBH-5038-B', `@SBH-${ISSUE['010']}`], annotation: ['SBH-5038', `SBH-${ISSUE['010']}`].map(linear) },
    async ({ page }) => {
      test.setTimeout(900_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const s = await preparePatient(page, auth);
      if (s.sent) throw new Error('Visit นี้ส่งคำสั่ง X-ray แล้ว — ใช้ SBH5038_NEW=1');
      note('ผู้ป่วย', `${s.name} · HN ${s.hn} · ${s.vn} · ${s.en}`);
      await openEmrCpoe(page, { hn: s.hn!, vn: s.vn!, en: s.en! });
      await clearDrafts(page);
      const { code, name } = ITEM.XR;
      await startClip(page, 'TC-010');
      await soft(`TC-010 (SBH-${ISSUE['010']}) ส่งคำสั่ง Imaging จากตะกร้าสำเร็จ`, async () => {
        const { form } = await selectImaging(page, 'XR');
        await chooseUrgency(page, form, 'Emergency');
        await typeButton(form, 'วันนี้').click();
        const r = await addToCart(page, form, code);
        expect(r.inCart, `${name} ต้องเข้าตะกร้า · ${r.error}`).toBe(true);
        const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
        await markEvidence(expected(cartRow(page, code), 'ในตะกร้า (ยังไม่ส่ง)'), clicked(send));
        await snapEvidence(page, 'TC-010 ก่อนกด — ส่งคำสั่ง');
        await clearEvidenceMarks(page);
        const sign = await signAllOrders(page, 'ทดสอบ automate', { allowFail: true, timeout: 90_000 });
        if (sign.accepted) {
          s.sent = new Date().toISOString();
          fs.writeFileSync(STATE, JSON.stringify(s, null, 2));
        }
        await snapEvidence(page, 'TC-010 หลังกด — ส่งคำสั่ง');
        await openEmrCpoe(page, { hn: s.hn!, vn: s.vn!, en: s.en! });
        const row = cartRow(page, code);
        await expect(row, 'เปิดหน้าใหม่แล้วต้องเห็นคำสั่ง').toBeVisible({ timeout: 60_000 });
        fs.writeFileSync(path.join(DIR, 'sent-row.html'), await row.evaluate((e) => e.outerHTML));
        const status = await row.evaluate((e) => [...e.querySelectorAll('[aria-label],[title],[class*="status-dot"]')].map((x) => x.getAttribute('aria-label') ?? x.getAttribute('title') ?? x.className.toString()).find((t) => /ส่ง|sent/.test(t)) ?? '');
        const sent = sign.accepted && !/ยังไม่ส่ง|not-sent/.test(status);
        note('TC-010', `accepted ${sign.accepted} · error "${sign.error}" · หน้าต่าง ${sign.dialogs.join(' | ') || '-'} · สถานะแถว "${status}" · แถว ${norm(await row.innerText())}`);
        await showCompareTable(page, 'TC-010 ส่งคำสั่ง X-ray', ['Expected', 'จริง'], [
          { label: 'ส่งคำสั่ง', values: ['สำเร็จ', sign.accepted ? 'สำเร็จ' : `ไม่สำเร็จ (${sign.error})`], same: sign.accepted },
          { label: 'รายการใน Visit', values: [`${name} ส่งแล้ว`, `${name} ${sent ? 'ส่งแล้ว' : status || 'ไม่ทราบสถานะ'}`], same: sent },
        ], TABLE);
        await markEvidence(expected(row, `${name} ส่งแล้ว`));
        await holdForClip(page, 1_500);
        expect(sign.accepted, `ส่งคำสั่งต้องสำเร็จ · ${sign.error}`).toBe(true);
        expect(sent, `แถวต้องเป็นส่งแล้ว (${status})`).toBe(true);
      });
      await startClip(page, 'after');
      finish();
    },
  );
});
