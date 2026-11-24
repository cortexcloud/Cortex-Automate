import type { Browser, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, trackOpenedErVisits, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
// แผง ER Physician Note ของผู้ป่วยที่ยังไม่คัดกรอง (Prod) ไม่มีข้อความ Clinical Information → physicianNotePanel() ของ helper จับไม่ได้
const noteHeading = (p: Page) => p.getByRole('main').getByRole('heading', { name: 'ER Physician Note', exact: true, level: 3 });
const physicianNotePanel = (p: Page) => p.getByRole('main').locator('div').filter({ has: p.getByRole('heading', { name: 'ER Physician Note', exact: true, level: 3 }) }).filter({ has: p.getByRole('group', { name: 'Common chief complaints' }) }).last();
import { erTriagePanel } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { careMenu, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-4235 [ER] Suggest CC (การ์ดบั๊ก ไม่มี TC · PR cortex-ui#2949 backport CC suggestions from admin setting → release/v2.9-sbh)
// AC: ตั้ง CC แนะนำ (ตั้งค่า › อาการสำคัญและการวินิจฉัยแนะนำ) แล้วต้องมาที่ ER Form
// ผู้ใช้ตอบ 16 พ.ย. 2026: SBH Prod · สร้างผู้ป่วย AUTO 1 ราย แล้วปิด Visit · เพิ่ม CC ใหม่ 1 รายการ · ตรวจทั้งฟอร์มคัดกรอง + ER Physician Note
// ลำดับ: เพิ่ม CC ใหม่ (คลินิก ห้องตรวจแผนกฉุกเฉิน) → ผู้ป่วย AUTO + Visit ER → ชิป Chief Complaint ในฟอร์มคัดกรอง (user1) → ฟอร์มแพทย์ (Doctor)
//        → ปิดใช้งาน CC ที่เพิ่ม (ไม่ให้ค้างในฟอร์มของผู้ป่วยจริง) → ดูซ้ำทั้ง 2 ฟอร์มว่าหาย → ปิด Visit ที่การเงิน (afterEach)
// ไม่บันทึกฟอร์มคัดกรอง / ฟอร์มแพทย์ · ทำต่อรายเดิม: SBH4235_VISIT="<HN>,<VN>,<EN>" · ไม่ปิด Visit: SBH4235_KEEP=1
// รัน: npm run card:prod -- --headed --grep "@SBH-4235( |$)"

const CLINIC = process.env.SBH4235_CLINIC ?? 'ห้องตรวจแผนกฉุกเฉิน';
const NEW_CC = { code: 'T4235', cc: 'ทดสอบ SBH-4235', rank: '4' };
const GROUP = 'Common chief complaints';
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

interface Recommend { id: number; code: string; cc: string; rank: number; active: boolean; clinicId: number }

async function openDoctor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Doctor'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Doctor');
  return page;
}

/** หน้า Visit ของผู้ป่วยที่ยังไม่คัดกรองเปิดแผง คัดกรอง ER เป็นค่าตั้งต้น (Prod 16 พ.ย. 2026) → กดเมนูขวา ER Physician Note */
async function openPhysicianNote(doc: Page, visit: ErVisit) {
  await gotoVisit(doc, visit);
  await careMenu(doc, 'ER Physician Note', noteHeading(doc));
  await expect(physicianNotePanel(doc)).toBeVisible({ timeout: 120_000 });
  await doc.waitForTimeout(3_000);
}

test.describe('SBH-4235 CC แนะนำจากหน้าตั้งค่า → ฟอร์ม ER', () => {
  test.describe.configure({ timeout: 1_800_000 });
  let opened: Map<string, ErVisit>;
  let doc: Page | undefined;
  let resumed: ErVisit | undefined;

  test.beforeEach(({ page }) => {
    opened = trackOpenedErVisits(page);
    doc = undefined;
  });

  test.afterEach(async ({ page }) => {
    if (doc) {
      await finishVideo(doc).catch(() => undefined);
      await doc.context().close().catch(() => undefined);
    }
    if (process.env.SBH4235_KEEP) return;
    const visits = new Map(opened);
    if (resumed) visits.set(resumed.en, resumed);
    for (const v of visits.values()) {
      const r = await closeVisitAtCashier(page, v.hn, v.vn).then(
        (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
      );
      console.log(`    หลังเทส: HN ${v.hn} · ${v.vn} · ${v.en}: ${r}`);
    }
  });

  test('ตั้ง CC แนะนำแล้วขึ้นที่ฟอร์มคัดกรอง + ER Physician Note / ปิดใช้งานแล้วหาย', { tag: ['@SBH-4235'] }, async ({ page, browser }) => {
    const { note: say, soft, finish } = makeRunner(page);
    const authorization = trackAuthorization(page);
    await gotoErDashboard(page);

    let clinicId = 0;
    const api = async (active: boolean): Promise<Recommend[]> => {
      const res = await page.request.get(`/generated-emr-api/recommend-chief-complaints?page=1&perPage=100&filter[clinic_id][equals]=${clinicId}&filter[active][equals]=${active}&sort=rank.asc`, { headers: { authorization: authorization() } });
      expect(res.ok(), `อ่าน CC แนะนำ ${res.status()}`).toBeTruthy();
      return ((await res.json()) as { data: Recommend[] }).data;
    };

    const ccTable = (p: Page) => p.getByRole('main').locator('.ant-table').filter({ visible: true }).last();
    async function openSetting() {
      await page.goto('/cortex/setting/admin/ehr-recommendations');
      const select = page.getByRole('main').locator('.ant-select').first();
      await expect(select).toBeVisible({ timeout: 60_000 });
      await select.click();
      await page.locator('.ant-select-dropdown .ant-select-item-option').filter({ hasText: new RegExp(`^${CLINIC}$`) }).first().click();
      await expect(page).toHaveURL(/clinicId=\d+/, { timeout: 20_000 });
      clinicId = Number(new URL(page.url()).searchParams.get('clinicId'));
      await expect(ccTable(page).locator('tr.ant-table-row').first()).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1_500);
    }

    /** ชิปในกลุ่ม Common chief complaints ของแผง → เทียบกับรายการใช้งาน / ไม่ใช้งาน จาก API */
    async function checkChips(p: Page, panel: Locator, who: string, wantNew: boolean) {
      const group = panel.getByRole('group', { name: GROUP }).filter({ visible: true }).first();
      await expect(group, `${who}: ต้องเห็นกลุ่มชิป Chief Complaint`).toBeVisible({ timeout: 120_000 });
      await group.scrollIntoViewIfNeeded();
      await p.waitForTimeout(2_000);
      const chips = (await group.getByRole('button').allInnerTexts()).map(norm).filter(Boolean);
      const active = await api(true);
      const inactive = await api(false);
      say(`${who}: ชิปบนฟอร์ม`, chips.join(' | ') || '(ไม่มี)');
      say(`${who}: CC ใช้งาน (API)`, active.map((r) => `${r.rank}. ${r.cc}`).join(' | '));
      const rows: CompareRow[] = [
        ...active.map((r) => {
          const at = chips.indexOf(r.cc);
          return { label: `ใช้งาน ลำดับ ${r.rank}`, values: [r.cc, at >= 0 ? `ชิปที่ ${at + 1}: ${chips[at]}` : 'ไม่มีชิป'], same: at >= 0 };
        }),
        ...inactive.map((r) => ({ label: 'ไม่ใช้งาน', values: [r.cc, chips.includes(r.cc) ? 'มีชิป' : 'ไม่มีชิป'], same: !chips.includes(r.cc), result: chips.includes(r.cc) ? undefined : '✓ ไม่แสดง' })),
      ];
      const extra = chips.filter((c) => !active.some((r) => r.cc === c));
      if (extra.length) rows.push({ label: 'ชิปที่ไม่อยู่ในค่าตั้ง', values: ['-', extra.join(' | ')], same: false });
      const orderOk = active.every((r, i) => chips[i] === r.cc);
      rows.push({ label: 'ลำดับชิปตามลำดับในค่าตั้ง', values: [active.map((r) => r.cc).join(' › '), chips.join(' › ')], same: orderOk });
      const target = group.getByRole('button', { name: NEW_CC.cc, exact: true });
      const hasNew = chips.includes(NEW_CC.cc);
      if (hasNew) await markEvidence(expected(group, `ชิป CC = ค่าตั้งคลินิก ${CLINIC}`), expected(target, 'CC ที่เพิ่ม'));
      else await markEvidence(expected(group, wantNew ? `ต้องมีชิป "${NEW_CC.cc}" · จริง: ไม่มี` : `ไม่มีชิป "${NEW_CC.cc}" (ปิดใช้งานแล้ว)`));
      await showCompareTable(p, `${who} — ชิป Chief Complaint เทียบค่าตั้ง (API)`, ['ค่าตั้ง', 'ฟอร์ม'], rows, { side: 'right', top: '520px' });
      await snapEvidence(p, `${who} — ชิป CC ${wantNew ? 'หลังเพิ่ม' : 'หลังปิดใช้งาน'}`);
      await hideCompareTable(p);
      await clearEvidenceMarks(p);
      expect(hasNew, wantNew ? `ต้องมีชิป "${NEW_CC.cc}"` : `ต้องไม่มีชิป "${NEW_CC.cc}"`).toBe(wantNew);
      expect(rows.filter((r) => !r.same && r.label !== 'ลำดับชิปตามลำดับในค่าตั้ง').map((r) => `${r.label}: ${r.values.join(' / ')}`), 'ชิปต้องตรงค่าตั้ง').toEqual([]);
      if (!orderOk) say(`${who}: ข้อสังเกต`, 'ลำดับชิปไม่ตรงลำดับในค่าตั้ง');
    }

    if (process.env.SBH4235_CLOSE) {
      const v = process.env.SBH4235_VISIT?.split(',') ?? [];
      resumed = { hn: v[0], vn: v[1], en: v[2] };
      return;
    }

    /** ปิดใช้งาน CC ใหม่ (สวิตช์ในแถว) — ใช้ทั้งขั้นที่ 5 และตอนเทสล้มกลางทาง */
    async function switchOff() {
      const row = ccTable(page).locator('tr.ant-table-row').filter({ hasText: NEW_CC.cc });
      await expect(row).toBeVisible({ timeout: 30_000 });
      const sw = row.getByRole('switch');
      await markEvidence(clicked(sw, 'ปิดใช้งาน'));
      await snapEvidence(page, 'ก่อนกด — ปิดใช้งาน CC ใหม่');
      await clearEvidenceMarks(page);
      const res = page.waitForResponse((r) => ['PUT', 'PATCH'].includes(r.request().method()) && /recommend-chief-complaints/.test(r.url()), { timeout: 30_000 }).catch(() => undefined);
      await sw.click();
      const confirm = page.locator('.ant-popover, .ant-modal').filter({ visible: true }).getByRole('button', { name: /ยืนยัน|ตกลง|OK/ }).first();
      if (await confirm.isVisible({ timeout: 3_000 }).catch(() => false)) await confirm.click();
      const r = await res;
      say('ปิดใช้งาน', r ? `${r.request().method()} ${r.status()}` : '(ไม่เห็นคำขอ)');
      await expect.poll(async () => (await api(true)).some((x) => x.cc === NEW_CC.cc), { timeout: 30_000 }).toBe(false);
    }
    let ccOn = false;

    // ---------------- 1) เพิ่ม CC ใหม่ ----------------
    await openSetting();
    await startClip(page, 'setting-add');
    await soft(`เตรียม: เพิ่ม CC "${NEW_CC.cc}" คลินิก ${CLINIC}`, async () => {
      say('คลินิก', `${CLINIC} (clinicId ${clinicId})`);
      const exists = (await api(true)).find((r) => r.cc === NEW_CC.cc) ?? (await api(false)).find((r) => r.cc === NEW_CC.cc);
      if (exists?.active) throw new Error(`มี CC "${NEW_CC.cc}" ใช้งานอยู่แล้ว (id ${exists.id}) — ตรวจก่อนรันซ้ำ`);
      ccOn = true;
      if (exists) {
        // รอบทำต่อ: CC ที่เพิ่มไว้รอบก่อนถูกปิดใช้งาน → เปิดใช้งานอีกครั้ง (ไม่สร้างรายการซ้ำใน Master ของ Prod)
        await page.getByRole('main').getByRole('tab', { name: 'ไม่ใช้งาน' }).click();
        const row = ccTable(page).locator('tr.ant-table-row').filter({ hasText: NEW_CC.cc });
        await expect(row).toBeVisible({ timeout: 30_000 });
        const sw = row.getByRole('switch');
        await markEvidence(clicked(sw, 'เปิดใช้งาน'));
        await snapEvidence(page, 'ก่อนกด — เปิดใช้งาน CC เดิม');
        await clearEvidenceMarks(page);
        await sw.click();
        const confirm = page.locator('.ant-popover, .ant-modal').filter({ visible: true }).getByRole('button', { name: /ยืนยัน|ตกลง|OK/ }).first();
        if (await confirm.isVisible({ timeout: 3_000 }).catch(() => false)) await confirm.click();
        await expect.poll(async () => (await api(true)).some((x) => x.cc === NEW_CC.cc), { timeout: 30_000 }).toBe(true);
        await page.getByRole('main').getByRole('tab', { name: 'ใช้งาน', exact: true }).click();
        const on = ccTable(page).locator('tr.ant-table-row').filter({ hasText: NEW_CC.cc });
        await expect(on).toBeVisible({ timeout: 30_000 });
        await markEvidence(expected(on, `CC ใช้งาน ลำดับ ${exists.rank}`));
        await snapEvidence(page, 'หลังกด — CC อยู่ในรายการใช้งาน');
        say('เปิดใช้งาน CC เดิม', `id ${exists.id} (เพิ่มไว้รอบก่อน)`);
        return;
      }
      await markEvidence(expected(ccTable(page), 'CC ใช้งานก่อนเพิ่ม'));
      await snapEvidence(page, 'ก่อนเพิ่ม — CC ใช้งาน');
      await clearEvidenceMarks(page);
      await page.getByRole('main').getByRole('button', { name: /เพิ่มอาการสำคัญ/ }).click();
      const modal = page.locator('.ant-modal').filter({ visible: true }).last();
      await expect(modal.locator('#cc')).toBeVisible({ timeout: 20_000 });
      await modal.locator('#code').fill(NEW_CC.code);
      await modal.locator('#cc').fill(NEW_CC.cc);
      await modal.locator('#rank').fill(NEW_CC.rank);
      const save = modal.getByRole('button', { name: 'บันทึก' });
      await markEvidence(filled(modal.locator('#code'), NEW_CC.code), filled(modal.locator('#cc'), NEW_CC.cc), filled(modal.locator('#rank'), NEW_CC.rank), clicked(save, 'บันทึก'));
      await snapEvidence(page, 'ก่อนกด — บันทึก CC ใหม่');
      await clearEvidenceMarks(page);
      const res = page.waitForResponse((r) => r.request().method() === 'POST' && /recommend-chief-complaints/.test(r.url()), { timeout: 30_000 });
      await save.click();
      const r = await res;
      say('เพิ่ม CC', `POST ${r.status()}`);
      expect(r.ok(), `เพิ่ม CC ได้ ${r.status()}`).toBeTruthy();
      const row = ccTable(page).locator('tr.ant-table-row').filter({ hasText: NEW_CC.cc });
      await expect(row).toBeVisible({ timeout: 30_000 });
      const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).first();
      const toastText = (await toast.isVisible().catch(() => false)) ? norm(await toast.innerText()) : '';
      await markEvidence(...(toastText ? [alerted(toast, toastText)] : []), expected(row, `CC ใหม่ ใช้งาน ลำดับ ${NEW_CC.rank}`));
      await snapEvidence(page, 'หลังกด — CC ใหม่อยู่ในรายการใช้งาน');
    });

    let visit!: ErVisit;
    try {
    // ---------------- 2) ผู้ป่วย + Visit ER ----------------
    const resume = process.env.SBH4235_VISIT?.split(',');
    if (resume) {
      visit = { hn: resume[0], vn: resume[1], en: resume[2] };
      resumed = visit;
      await gotoVisit(page, visit);
    } else {
      await gotoErDashboard(page);
      const p = newTestPatient('Cc4235');
      visit = await registerAndOpenErVisit(page, p);
      say('ผู้ป่วย', `${p.firstName} ${p.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
      await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    }
    const enc = await page.request.get(`/generated-emr-api/encounters?filter[en][equals]=${visit.en}`, { headers: { authorization: authorization() } });
    const encClinic = ((await enc.json().catch(() => ({}))) as { data?: { clinicId?: number }[] }).data?.[0]?.clinicId;
    say('Visit ER', `${visit.en} clinicId ${encClinic ?? '?'} (ค่าตั้งที่ใช้ clinicId ${clinicId})`);

    // ---------------- 3) ฟอร์มคัดกรอง ----------------
    await expect(erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' })).toBeVisible({ timeout: 120_000 });
    await startClip(page, 'triage-on');
    await soft('ข้อ 1: ฟอร์มคัดกรอง ER — ชิป Chief Complaint มี CC ที่ตั้ง (รวม CC ใหม่)', async () => {
      await checkChips(page, erTriagePanel(page), 'ฟอร์มคัดกรอง', true);
    });

    // ---------------- 4) ฟอร์มแพทย์ ----------------
    doc = await openDoctor(browser);
    await openPhysicianNote(doc, visit);
    await startClip(doc, 'doctor-on');
    await soft('ข้อ 2: ER Physician Note — ชิป Chief Complaint มี CC ที่ตั้ง (รวม CC ใหม่)', async () => {
      await checkChips(doc!, physicianNotePanel(doc!), 'ER Physician Note', true);
    });

    } catch (error) {
      // เทสล้มก่อนถึงขั้นปิดใช้งาน → ปิดใช้งาน CC ที่เพิ่มทันที (ไม่ให้ค้างในฟอร์มของผู้ป่วยจริง)
      if (ccOn) {
        await openSetting();
        await switchOff();
      }
      throw error;
    }

    // ---------------- 5) ปิดใช้งาน CC ใหม่ ----------------
    await openSetting();
    await startClip(page, 'setting-off');
    await soft(`ปิดใช้งาน CC "${NEW_CC.cc}"`, async () => {
      await switchOff();
      ccOn = false;
      await page.waitForTimeout(1_500);
      await page.getByRole('main').getByRole('tab', { name: 'ไม่ใช้งาน' }).click();
      const off = ccTable(page).locator('tr.ant-table-row').filter({ hasText: NEW_CC.cc });
      await expect(off).toBeVisible({ timeout: 30_000 });
      await markEvidence(expected(off, 'อยู่ในแท็บ ไม่ใช้งาน'));
      await snapEvidence(page, 'หลังกด — CC ใหม่อยู่ในแท็บไม่ใช้งาน');
    });

    // ---------------- 6) ดูซ้ำหลังปิดใช้งาน ----------------
    await gotoVisit(page, visit);
    await expect(erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' })).toBeVisible({ timeout: 120_000 });
    await startClip(page, 'triage-off');
    await soft('ข้อ 1: ฟอร์มคัดกรอง ER — ปิดใช้งานแล้วไม่มีชิป CC ใหม่', async () => {
      await checkChips(page, erTriagePanel(page), 'ฟอร์มคัดกรอง', false);
    });
    await openPhysicianNote(doc, visit);
    await startClip(doc, 'doctor-off');
    await soft('ข้อ 2: ER Physician Note — ปิดใช้งานแล้วไม่มีชิป CC ใหม่', async () => {
      await checkChips(doc!, physicianNotePanel(doc!), 'ER Physician Note', false);
    });
    await startClip(page, 'after');
    await startClip(doc, 'after');
    finish();
  });
});
