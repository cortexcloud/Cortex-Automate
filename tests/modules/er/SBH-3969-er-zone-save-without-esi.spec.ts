import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page, Response } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriageLevel, erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { notices, recordNotices, waitNotice } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';

// SBH-3969 [ER][Bug] บันทึกเปลี่ยนโซนไม่ได้เมื่อ ESI ไม่เปลี่ยน — การ์ดบั๊กไม่มี TC · ข้อทดสอบจาก Acceptance criteria ที่ผู้ใช้เลือก (12 พ.ย. 2026):
//   ข้อ 1 เปลี่ยนโซน Urgency → Resuscitation อย่างเดียว (ESI 3 ไม่เปลี่ยน) → โซนเปลี่ยนจริง รีเฟรชแล้วยังอยู่ · ESI ยัง 3 · ไม่เกิดประวัติคัดกรองใหม่ · บอร์ด ER ตรงกัน
//   ข้อ 2 เปลี่ยนโซน + แก้ Vital sign (Systolic) โดย ESI ไม่เปลี่ยน → โซนเปลี่ยน + ค่า Vital บันทึก
//   ข้อ 3 เปลี่ยน ESI 3 → 2 พร้อมโซน Urgency → Resuscitation → บันทึกได้เหมือนเดิม
//   ข้อ 4 (ต่อจากข้อ 1) เลือกโซนเดิมซ้ำแล้วบันทึก = ไม่ส่งคำสั่งเปลี่ยนโซน · กด "ใช้โซนที่แนะนำ" (Urgency) แล้วบันทึก = โซนเปลี่ยนเป็น Urgency
// ผู้ป่วย AUTO ใหม่ (R10) คัดกรองตั้งต้น ESI 3 / Urgency ด้วยหน้าหลัก (Super_User) · ไม่ปิด Visit (R11) · คลิป 1 ไฟล์ต่อ 1 ข้อ (clip-itemN)
// หน้าจอ (dev-x 12 พ.ย. 2026 · index-CjGp3MZk.js · ErTriageForm-B4KwZhuC.js มี onZoneOnlySave): หน้า Visit แผง Overview มีฟอร์ม "คัดกรอง ER" ปัจจุบัน
//   (ปุ่มโซน [class*=er-triage-zone-options] button aria-pressed · "แนะนำ: <โซน>" + ปุ่ม "ใช้โซนที่แนะนำ") · บันทึกแล้วปุ่ม ESI ถูกล็อก → โหลดหน้าใหม่ก่อนทำต่อ ·
//   เปลี่ยนโซน = PATCH /er/encounters/<EN>/triage-result {triageLevel, triageCompositionUid, targetLocationId} · แจ้งเตือนสำเร็จ "กรอกข้อมูล คัดกรอง ER สำเร็จ"
// ทำต่อรายเดิม: SBH3969_A / _B / _C = HN,VN,EN (ผู้ป่วยที่คัดกรองตั้งต้นแล้ว)
// รัน: npx playwright test --headed --grep @SBH-3969   (รายเดียว: --grep @SBH-3969-A)
// SBH Prod (ผู้ใช้อนุญาต 13 พ.ย. 2026 · สร้างผู้ป่วย AUTO 3 ราย แล้วปิด Visit): npm run card:prod -- --headed --grep "@SBH-3969-A( |$)" (ทีละราย A / B / C)
//   ไม่ปิด Visit อัตโนมัติ (ทำต่อรายเดิมด้วย SBH3969_A …) · ปิด Visit ท้ายงาน: SBH3969_CLOSE=A,B,C --grep @SBH-3969-CLOSE (อ่าน HN / VN จากไฟล์ state ของระบบ)

type Zone = 'Resuscitation' | 'Urgency' | 'Observation' | 'Isolation 1' | 'Isolation 2';
const ZONES: Zone[] = ['Resuscitation', 'Urgency', 'Isolation 1', 'Isolation 2', 'Observation'];
const OK_TOAST = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';
const TOAST_RE = /คัดกรอง ER สำเร็จ|ไม่สำเร็จ|ยังไม่สามารถบันทึกการเปลี่ยนโซน|ร่างถูกแก้ไขจากที่อื่น|ไม่สามารถยืนยันการบันทึก/;
const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3969' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const row = (label: string, want: string, got: string, same = want === got): CompareRow => ({ label, values: [want, got], same });
const toastRow = (got: string) => row('แจ้งเตือน', OK_TOAST, got || '(ไม่มี)', got.includes(OK_TOAST));
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);

// ระบบที่รัน = CORTEX_ENV (loadEnv ตั้งให้ · dev-x ไม่มีค่า) — เดิมใช้ SYSTEM ที่ไม่มีใครตั้ง ทำให้ Prod ทับไฟล์ของ dev-x (แก้ 13 พ.ย. 2026)
const STATE_FILE = path.join('.cache', 'SBH-3969', `visits-${process.env.CORTEX_ENV || 'dev-x'}.json`);
function remember(key: string, v: ErVisit & { name: string }) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  let all: Record<string, unknown> = {};
  try { all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { /* ไฟล์ใหม่ */ }
  all[key] = { ...v, at: new Date().toISOString() };
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}

// ------------------------------------------------------------------------------------------------
const zoneButton = (page: Page, zone: Zone) => erTriagePanel(page).locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
const pressedZone = async (page: Page) => {
  const all = await erTriagePanel(page).locator('[class*="er-triage-zone-options"] button').evaluateAll((els) => els.filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => (e as HTMLElement).innerText));
  return ZONES.find((z) => all.some((t) => norm(t).startsWith(z))) ?? '(ไม่มี)';
};
const checkedLevel = async (page: Page) => {
  for (const n of [1, 2, 3, 4, 5]) if (await erTriageLevel(page, n).isChecked().catch(() => false)) return `ESI ${n}`;
  return '(ไม่ได้เลือก)';
};
const systolicInput = (page: Page) => {
  const panel = erTriagePanel(page);
  return panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first()).first();
};

/** เปิดหน้า Visit แล้วรอฟอร์มคัดกรองปัจจุบันโหลดครบ (ปุ่มโซน + ระดับ) · dev-x 12 พ.ย. ช้า: ฟอร์มไม่ขึ้นใน 150 วิ → เปิดใหม่อีกรอบ */
async function openVisitReady(page: Page, visit: ErVisit) {
  const panel = erTriagePanel(page);
  for (let attempt = 1; ; attempt++) {
    await gotoVisit(page, visit);
    const ok = await panel.locator('[class*="er-triage-zone-options"] button').first().waitFor({ state: 'visible', timeout: 150_000 }).then(() => true, () => false);
    if (ok || attempt >= 2) break;
    console.log(`    ฟอร์มคัดกรองของ ${visit.en} ไม่ขึ้นใน 150 วิ → เปิดหน้า Visit ใหม่`);
  }
  await expect(panel.locator('[class*="er-triage-zone-options"] button').first(), 'ฟอร์มคัดกรองปัจจุบันต้องโหลดปุ่มโซน').toBeVisible({ timeout: 30_000 });
  await expect(panel.getByText(/กำลังโหลดข้อมูลต้นทาง|Loading sources/)).toHaveCount(0, { timeout: 60_000 });
  await page.waitForTimeout(3_000);
}

/** ค่าใน Clinical Summary (หัวช่องแสดงตัวใหญ่ด้วย CSS — ข้อความจริง "Triage level" / "Triage zone") */
async function summaryValue(page: Page, label: RegExp) {
  return norm(
    await page.getByRole('main').evaluate((root, src) => {
      const re = new RegExp(src, 'i');
      const lab = [...root.querySelectorAll('*')].find((el) => el.children.length === 0 && re.test((el.textContent ?? '').trim()));
      let box: Element | null | undefined = lab?.parentElement;
      for (let i = 0; i < 3 && box; i++, box = box.parentElement) {
        const input = box.querySelector('input') as HTMLInputElement | null;
        if (input?.value) return input.value;
        const rest = (box.textContent ?? '').replace(lab?.textContent ?? '', '').trim();
        if (rest) return rest;
      }
      return '';
    }, label.source),
  );
}
const summaryBox = (page: Page, label: RegExp) => page.getByRole('main').getByText(label).first().locator('xpath=..');

/** โซนบนแถบ Encounter (แถวเดียวกับ VN / ESI ด้านบน · y 115–150 px) */
async function barZone(page: Page): Promise<{ name: string; target: Locator | null }> {
  for (const z of ZONES) {
    const all = page.getByText(z, { exact: true });
    const idx = await all.evaluateAll((els) => els.findIndex((e) => { const r = e.getBoundingClientRect(); return r.top > 112 && r.top < 152 && r.left > 900; }));
    if (idx >= 0) return { name: z, target: all.nth(idx) };
  }
  return { name: '(ไม่แสดง)', target: null };
}

type Assessment = { kind: string; versionUid: string; sources?: { templateId: string; versionUid: string }[] };
async function assessments(page: Page, auth: () => string, en: string) {
  const res = await page.request.get(`/cortex-api/er/encounters/${en}/triage-assessments`, { headers: { authorization: auth() } });
  await expectOk(res, `อ่านประวัติการคัดกรอง ${en}`);
  const list = (await res.json()) as Assessment[];
  const triageUid = list.flatMap((a) => a.sources ?? []).filter((s) => /^triage_level/.test(s.templateId)).map((s) => s.versionUid);
  return { count: list.length, kinds: list.map((a) => a.kind).join(', '), triageUid: triageUid.at(-1) ?? '' };
}
/** id ↔ ชื่อโซน จาก GET /er/triage/zones */
async function zoneIds(page: Page, auth: () => string): Promise<Record<string, string>> {
  const res = await page.request.get('/cortex-api/er/triage/zones', { headers: { authorization: auth() } });
  await expectOk(res, 'อ่านรายการโซน');
  const out: Record<string, string> = {};
  const walk = (o: unknown) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    const r = o as Record<string, unknown>;
    const text = JSON.stringify(r);
    const name = ZONES.find((z) => new RegExp(`"${z}"`).test(text));
    if (typeof r.id === 'number' && name && JSON.stringify(Object.values(r).filter((v) => typeof v !== 'object')).length < 400) out[String(r.id)] = name;
    Object.values(r).forEach(walk);
  };
  walk(await res.json());
  return out;
}

const boardCard = (page: Page, hn: string) => page.locator('.ant-card').filter({ has: page.getByText(`HN: ${hn}`, { exact: true }) }).last();
/** คอลัมน์ของการ์ดบนบอร์ด ER (หัวคอลัมน์แถวเดียวกับ "Triage" ที่อยู่ทางซ้ายใกล้สุด — แบบ spec SBH-2236) */
async function boardColumnOf(page: Page, hn: string) {
  const main = page.getByRole('main');
  const hnTag = page.getByText(`HN: ${hn}`, { exact: true });
  // dev-x 12 พ.ย. 2026: บอร์ดหมุนโหลดค้างเกิน 60 วิ (เครื่องรันหลายเทส) → รอนานขึ้น + โหลดบอร์ดใหม่ (ไม่เกิน 3 รอบ)
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (await hnTag.waitFor({ state: 'visible', timeout: 90_000 }).then(() => true, () => false)) break;
    console.log(`    บอร์ด ER ยังไม่แสดง HN ${hn} (รอบ ${attempt}) → โหลดบอร์ดใหม่`);
    await gotoErDashboard(page).catch(() => undefined);
  }
  await expect(hnTag, `บอร์ดต้องมีการ์ดของ HN ${hn}`).toBeVisible({ timeout: 30_000 });
  await hnTag.scrollIntoViewIfNeeded();
  const column = await main.evaluate((root, hnText) => {
    const leaves = [...root.querySelectorAll('*')].filter((el) => el.children.length === 0 && (el.textContent ?? '').trim());
    const triage = leaves.find((el) => el.textContent!.trim() === 'Triage');
    const tag = leaves.find((el) => el.textContent!.trim() === hnText);
    if (!triage || !tag) return '';
    const top = triage.getBoundingClientRect().top;
    const x = tag.getBoundingClientRect().x;
    return leaves
      .filter((el) => Math.abs(el.getBoundingClientRect().top - top) < 6 && !/^\d+$/.test(el.textContent!.trim()))
      .map((el) => ({ name: el.textContent!.trim(), x: el.getBoundingClientRect().x }))
      .filter((h) => h.x <= x + 40)
      .sort((a, b) => b.x - a.x)[0]?.name ?? '';
  }, `HN: ${hn}`);
  // การ์ด = .ant-card ชั้นในสุดที่ครอบป้าย HN (รอบแรก .ant-card ที่ filter แล้วไม่ใช่การ์ดของผู้ป่วย กรอบไม่ขึ้น)
  const card = hnTag.locator('xpath=ancestor::div[contains(concat(" ", normalize-space(@class), " "), " ant-card ")][1]');
  return { column, card: (await card.count()) ? card : boardCard(page, hn), header: main.getByText(column, { exact: true }).first() };
}

type SaveResult = { toast: string; toastAt: number; patches: { status: number; body: Record<string, unknown>; at: number }[]; saves: number[]; toastLoc: Locator };
/** กดบันทึกที่หัวฟอร์มคัดกรอง → รอแจ้งเตือน (สำเร็จ / ไม่สำเร็จ) แล้วรอคำสั่งที่ตามมาอีก `settle` ms · จด PATCH triage-result + POST saves */
async function saveAndWatch(page: Page, visit: ErVisit, settle = 12_000): Promise<SaveResult> {
  const patches: SaveResult['patches'] = [];
  const saves: number[] = [];
  const onRes = (res: Response) => {
    const req = res.request();
    const p = new URL(res.url()).pathname;
    if (req.method() === 'PATCH' && p === `/cortex-api/er/encounters/${visit.en}/triage-result`) {
      let body: Record<string, unknown> = {};
      try { body = JSON.parse(req.postData() ?? '{}'); } catch { /* ไม่ใช่ JSON */ }
      patches.push({ status: res.status(), body, at: Date.now() });
    }
    if (req.method() === 'POST' && /\/cortex-api\/clinical-form-groups\/[^/]+\/saves$/.test(p)) saves.push(res.status());
  };
  page.on('response', onRes);
  const toastLoc = page.locator('.ant-notification-notice').filter({ hasText: TOAST_RE }).last();
  const seen = (await notices(page)).length;
  await erTriageSaveButton(page).click();
  // แจ้งเตือนหายเองใน ~4.5 วิ (รอบแรกอ่านข้อความไม่ทัน) → จดจาก recordNotices (init script) แทนการอ่านจากจอ
  const toast = norm(await waitNotice(page, seen, TOAST_RE, 150_000));
  const toastAt = Date.now();
  expect(toast, 'กดบันทึกแล้วต้องมีแจ้งเตือนผลการบันทึก').not.toBe('');
  if (await toastLoc.isVisible().catch(() => false)) {
    await toastLoc.hover({ timeout: 3_000 }).catch(() => undefined); // antd หยุดนับเวลาปิดเมื่อชี้อยู่
    await markEvidence(alerted(toastLoc, toast.slice(0, 40))).catch(() => undefined);
  }
  await snapEvidence(page, `หลังกด — ${toast.slice(0, 40)}`);
  await clearEvidenceMarks(page);
  await page.waitForTimeout(settle);
  page.off('response', onRes);
  return { toast, toastAt, patches, saves, toastLoc };
}

// ------------------------------------------------------------------------------------------------
/** ผู้ป่วย AUTO ใหม่ + คัดกรองตั้งต้น ESI 3 / Urgency (หรือรายเดิมจาก env) */
async function preparePatient(page: Page, key: 'A' | 'B' | 'C', note: (t: string, d: string) => void): Promise<ErVisit> {
  const env = process.env[`SBH3969_${key}`]?.split(',');
  if (env?.length === 3) {
    const v = { hn: env[0], vn: env[1], en: env[2] };
    note(`ผู้ป่วย ${key}`, `รายเดิม HN ${v.hn} · ${v.vn} · ${v.en}`);
    return v;
  }
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ${key} AUTO ใหม่ + คัดกรองตั้งต้น ESI 3 / Urgency`, async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient(`Zone3969${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    const name = `${patient.firstName} ${patient.familyName}`;
    note(`ผู้ป่วย ${key}`, `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
    const urgency = zoneButton(page, 'Urgency');
    if ((await urgency.getAttribute('aria-pressed')) !== 'true') await urgency.click();
    await expect(urgency).toHaveAttribute('aria-pressed', 'true');
    const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
    await saveErTriageForm(page, `คัดกรองตั้งต้น ${visit.en} ESI 3 / Urgency`);
    await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน Urgency`);
    await page.waitForTimeout(4_000);
    remember(key, { ...visit, name });
    return visit;
  });
}

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3969 บันทึกเปลี่ยนโซนได้เมื่อ ESI ไม่เปลี่ยน (Retest การ์ดบั๊ก)', () => {
  test.setTimeout(45 * 60_000); // dev-x 12 พ.ย. ช้ามาก (หลายเทสรันพร้อมกัน) — ผู้ป่วย A รอบแรกเกิน 30 นาที

  function ctx(page: Page) {
    const r = makeRunner(page);
    const auth = trackAuthorization(page);
    const cmp = (title: string, rows: CompareRow[], side: 'left' | 'right' | 'bottom' = 'right') => showCompareTable(page, `SBH-3969 ${title}`, ['Expected', 'จริง'], rows, { side });
    return { ...r, auth, cmp };
  }

  /** สภาพหลังรีเฟรช: แถบ Encounter · Clinical Summary · ปุ่มในฟอร์ม · ประวัติการคัดกรอง */
  async function afterReload(page: Page, c: ReturnType<typeof ctx>, visit: ErVisit, item: string, want: { zone: Zone; level: number; historyCount: number; systolic?: string }) {
    await openVisitReady(page, visit);
    const bar = await barZone(page);
    const sumZone = await summaryValue(page, /^triage zone$/i);
    const sumLevel = await summaryValue(page, /^triage level$/i);
    const pressed = await pressedZone(page);
    const level = await checkedLevel(page);
    const hist = await assessments(page, c.auth, visit.en);
    const rows: CompareRow[] = [
      row('โซนบนแถบ Encounter', want.zone, bar.name),
      row('Clinical Summary · Triage zone', want.zone, sumZone),
      row('Clinical Summary · Triage level', `ESI ${want.level}`, sumLevel),
      row('ฟอร์มคัดกรอง · โซนที่เลือก', want.zone, pressed),
      row('ฟอร์มคัดกรอง · ระดับ', `ESI ${want.level}`, level),
      row('จำนวนประวัติการคัดกรอง (API)', String(want.historyCount), `${hist.count} (${hist.kinds})`, hist.count === want.historyCount),
    ];
    if (want.systolic) {
      const sys = await systolicInput(page).inputValue().catch(() => '');
      rows.push(row('Vital signs · Systolic', want.systolic, sys));
    }
    c.note(`${item} หลังรีเฟรช`, rows.map((r) => `${r.label}=${r.values[1]}`).join(' | '));
    await page.getByRole('main').getByText(/^triage zone$/i).first().scrollIntoViewIfNeeded().catch(() => undefined);
    const marks = () => markEvidence(
      ...(bar.target ? [expected(bar.target, `แถบ: ${want.zone}`)] : []),
      expected(summaryBox(page, /^triage level$/i), `ESI ${want.level}`),
      expected(summaryBox(page, /^triage zone$/i), `Triage zone ${want.zone}`),
    );
    // รอบแรก ตารางเทียบด้านขวาบังโซนบนแถบ Encounter → ถ่ายภาพกรอบก่อน แล้ววางตารางด้านล่าง (ประวัติการคัดกรองยังเห็น)
    await marks();
    await snapEvidence(page, `${item} หลังรีเฟรช — แถบ Encounter + Clinical Summary`);
    await clearEvidenceMarks(page);
    await c.cmp(`${item} หลังรีเฟรช`, rows, 'bottom');
    await marks();
    return { rows, hist };
  }

  async function boardCheck(page: Page, c: ReturnType<typeof ctx>, visit: ErVisit, item: string, zone: Zone) {
    await gotoErDashboard(page);
    const b = await boardColumnOf(page, visit.hn);
    const rows = [row(`บอร์ด ER · คอลัมน์ของ HN ${visit.hn}`, zone, b.column || '(หาไม่เจอ)')];
    c.note(`${item} บอร์ด ER`, `HN ${visit.hn} อยู่คอลัมน์ ${b.column}`);
    // บอร์ดเลื่อนทั้งแผง (_er-patient-board_ overflow auto) หัวคอลัมน์ไม่ค้างด้านบน · การ์ดอาจอยู่ลึก (y ~5,400) →
    // ภาพที่ 1 = หัวคอลัมน์ · ภาพท้าย step = การ์ดของผู้ป่วยกลางจอ (ป้ายบอกคอลัมน์) + ตารางเทียบ
    await b.header.evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => undefined);
    await markEvidence(expected(b.header, `คอลัมน์ ${b.column}`));
    await snapEvidence(page, `${item} บอร์ด ER — หัวคอลัมน์ ${b.column}`);
    await clearEvidenceMarks(page);
    await b.card.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
    // run4 C-08: บอร์ดยังเลื่อน / โหลดการ์ดเพิ่มตอนตีกรอบ → กรอบเลื่อน ~20px ผ่าชื่อผู้ป่วย — รอตำแหน่งการ์ดนิ่ง 2 ครั้งติดก่อน
    let last = '';
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(500);
      const box = JSON.stringify(await b.card.boundingBox());
      if (box === last) break;
      last = box;
    }
    await c.cmp(`${item} บอร์ด ER`, rows, 'bottom');
    await markEvidence(expected(b.card, `HN ${visit.hn} · คอลัมน์ ${b.column}`));
    expect(bad(rows)).toEqual([]);
  }

  // ================================================================================================
  test('ผู้ป่วย A: ข้อ 1 เปลี่ยนโซนอย่างเดียว + ข้อ 4 โซนเดิม / ใช้โซนที่แนะนำ', { tag: ['@SBH-3969', '@SBH-3969-A'], annotation: [linear] }, async ({ page }) => {
    const c = ctx(page);
    await page.addInitScript(recordNotices);
    const visit = await preparePatient(page, 'A', c.note);
    await openVisitReady(page, visit);
    const ids = await zoneIds(page, c.auth);
    c.note('รหัสโซน (API)', JSON.stringify(ids));
    const before = await assessments(page, c.auth, visit.en);
    c.note('ข้อ 1 ก่อนทดสอบ (API)', `ประวัติ ${before.count} รายการ (${before.kinds}) · composition ESI ${before.triageUid}`);

    // ---------------- ข้อ 1
    await startClip(page, 'item1');
    await c.soft('ข้อ 1 ขั้น 1 สภาพก่อนทดสอบ: ESI 3 / โซน Urgency', async () => {
      const rows = [row('ฟอร์ม · ระดับ', 'ESI 3', await checkedLevel(page)), row('ฟอร์ม · โซนที่เลือก', 'Urgency', await pressedZone(page)), row('แถบ Encounter', 'Urgency', (await barZone(page)).name)];
      await zoneButton(page, 'Urgency').scrollIntoViewIfNeeded();
      await c.cmp('ข้อ 1 ก่อนทดสอบ', rows);
      await markEvidence(expected(erTriageLevel(page, 3).locator('xpath=..'), 'ESI 3'), expected(zoneButton(page, 'Urgency'), 'โซนเดิม Urgency'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    let save1: SaveResult | undefined;
    await c.soft('ข้อ 1 ขั้น 2 กดโซน Resuscitation (ไม่แตะ ESI) แล้วกดบันทึก', async () => {
      await zoneButton(page, 'Resuscitation').click();
      await expect(zoneButton(page, 'Resuscitation')).toHaveAttribute('aria-pressed', 'true');
      await markEvidence(clicked(zoneButton(page, 'Resuscitation'), 'Resuscitation'), expected(erTriageLevel(page, 3).locator('xpath=..'), 'ESI 3 คงเดิม'), clicked(erTriageSaveButton(page), 'บันทึก'));
      await snapEvidence(page, 'ก่อนกด — บันทึก (โซน Resuscitation · ESI 3)');
      await clearEvidenceMarks(page);
      save1 = await saveAndWatch(page, visit);
      const p = save1.patches.at(-1);
      c.note('ข้อ 1 คำสั่งที่ส่ง', `POST saves ${JSON.stringify(save1.saves)} · PATCH triage-result ${JSON.stringify(save1.patches.map((x) => ({ status: x.status, ...x.body })))} · แจ้งเตือน "${save1.toast}"`);
      const rows = [
        toastRow(save1.toast),
        row('PATCH triage-result', '200 (1 ครั้ง)', p ? `${p.status} (${save1.patches.length} ครั้ง)` : 'ไม่ส่ง', p?.status === 200 && save1.patches.length === 1),
        row('ESI ที่ส่ง (triageLevel)', '3', String(p?.body.triageLevel ?? '-')),
        row('โซนที่ส่ง (targetLocationId)', 'Resuscitation', p ? `${ids[String(p.body.targetLocationId)] ?? '?'} (${p.body.targetLocationId})` : '-', p ? ids[String(p.body.targetLocationId)] === 'Resuscitation' : false),
        row('composition ESI ที่อ้าง', `ฉบับเดิม (${before.triageUid.split('::').pop() ?? ''})`, String(p?.body.triageCompositionUid ?? '-').split('::').pop() ?? '-', p?.body.triageCompositionUid === before.triageUid),
        row('แจ้งสำเร็จหลังเปลี่ยนโซนสำเร็จ', 'ใช่', p ? (save1.toastAt >= p.at - 500 ? 'ใช่' : `ไม่ (แจ้งก่อน ${Math.round((p.at - save1.toastAt) / 1000)} วิ)`) : '-', !!p && save1.toastAt >= p.at - 500),
      ];
      await c.cmp('ข้อ 1 ผลการบันทึก', rows);
      await markEvidence(expected(zoneButton(page, 'Resuscitation'), 'Resuscitation'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 1 ขั้น 3 รีเฟรช: โซน Resuscitation · ESI 3 · ไม่มีประวัติคัดกรองใหม่', async () => {
      const { rows } = await afterReload(page, c, visit, 'ข้อ 1', { zone: 'Resuscitation', level: 3, historyCount: before.count });
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 1 ขั้น 4 บอร์ด ER: การ์ดอยู่คอลัมน์ Resuscitation', () => boardCheck(page, c, visit, 'ข้อ 1', 'Resuscitation'));
    await hideCompareTable(page);

    // ---------------- ข้อ 4
    await startClip(page, 'gap');
    await openVisitReady(page, visit);
    await startClip(page, 'item4');
    await c.soft('ข้อ 4 ขั้น 1 เลือกโซนอื่นแล้วกลับมาโซนเดิม (Resuscitation) กดบันทึก → ไม่ส่งคำสั่งเปลี่ยนโซน', async () => {
      await zoneButton(page, 'Urgency').click();
      await expect(zoneButton(page, 'Urgency')).toHaveAttribute('aria-pressed', 'true');
      await zoneButton(page, 'Resuscitation').click();
      await expect(zoneButton(page, 'Resuscitation')).toHaveAttribute('aria-pressed', 'true');
      await markEvidence(clicked(zoneButton(page, 'Resuscitation'), 'โซนเดิม Resuscitation'), clicked(erTriageSaveButton(page), 'บันทึก'));
      await snapEvidence(page, 'ก่อนกด — บันทึก (โซนเดิม Resuscitation)');
      await clearEvidenceMarks(page);
      const s = await saveAndWatch(page, visit, 15_000);
      c.note('ข้อ 4 โซนเดิม คำสั่งที่ส่ง', `POST saves ${JSON.stringify(s.saves)} · PATCH triage-result ${s.patches.length} ครั้ง · แจ้งเตือน "${s.toast}"`);
      const rows = [toastRow(s.toast), row('PATCH triage-result (เปลี่ยนโซน)', 'ไม่ส่ง', s.patches.length ? `ส่ง ${s.patches.length} ครั้ง` : 'ไม่ส่ง')];
      await c.cmp('ข้อ 4 เลือกโซนเดิม', rows);
      await markEvidence(expected(zoneButton(page, 'Resuscitation'), 'ยังเป็น Resuscitation'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 4 ขั้น 2 รีเฟรช: โซนยังเป็น Resuscitation · ไม่มีประวัติใหม่', async () => {
      const { rows } = await afterReload(page, c, visit, 'ข้อ 4 โซนเดิม', { zone: 'Resuscitation', level: 3, historyCount: before.count });
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 4 ขั้น 3 กด "ใช้โซนที่แนะนำ" (Urgency) แล้วกดบันทึก', async () => {
      const panel = erTriagePanel(page);
      const suggest = panel.getByText(/^แนะนำ:/).first();
      const use = panel.getByRole('button', { name: 'ใช้โซนที่แนะนำ' }).or(panel.getByText('ใช้โซนที่แนะนำ', { exact: true })).first();
      await use.scrollIntoViewIfNeeded();
      const suggestText = norm(await suggest.innerText().catch(() => ''));
      await markEvidence(expected(suggest, suggestText || 'แนะนำ'), clicked(use, 'ใช้โซนที่แนะนำ'));
      await snapEvidence(page, 'ก่อนกด — ใช้โซนที่แนะนำ');
      await clearEvidenceMarks(page);
      await use.click();
      await expect(zoneButton(page, 'Urgency')).toHaveAttribute('aria-pressed', 'true');
      await markEvidence(filled(zoneButton(page, 'Urgency'), 'Urgency (แนะนำ)'), expected(erTriageLevel(page, 3).locator('xpath=..'), 'ESI 3 คงเดิม'), clicked(erTriageSaveButton(page), 'บันทึก'));
      await snapEvidence(page, 'ก่อนกด — บันทึก (โซนแนะนำ Urgency)');
      await clearEvidenceMarks(page);
      const s = await saveAndWatch(page, visit);
      const p = s.patches.at(-1);
      c.note('ข้อ 4 โซนแนะนำ คำสั่งที่ส่ง', `แนะนำ "${suggestText}" · POST saves ${JSON.stringify(s.saves)} · PATCH ${JSON.stringify(s.patches.map((x) => ({ status: x.status, ...x.body })))} · แจ้งเตือน "${s.toast}"`);
      const rows = [
        row('ข้อความแนะนำ', 'แนะนำ: Urgency', suggestText),
        toastRow(s.toast),
        row('PATCH triage-result', '200', p ? String(p.status) : 'ไม่ส่ง'),
        row('ESI ที่ส่ง', '3', String(p?.body.triageLevel ?? '-')),
        row('โซนที่ส่ง', 'Urgency', p ? `${ids[String(p.body.targetLocationId)] ?? '?'} (${p.body.targetLocationId})` : '-', p ? ids[String(p.body.targetLocationId)] === 'Urgency' : false),
      ];
      await c.cmp('ข้อ 4 ใช้โซนที่แนะนำ', rows);
      await markEvidence(expected(zoneButton(page, 'Urgency'), 'Urgency'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 4 ขั้น 4 รีเฟรช: โซน Urgency · ESI 3', async () => {
      const { rows } = await afterReload(page, c, visit, 'ข้อ 4 โซนแนะนำ', { zone: 'Urgency', level: 3, historyCount: before.count });
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 4 ขั้น 5 บอร์ด ER: การ์ดอยู่คอลัมน์ Urgency', () => boardCheck(page, c, visit, 'ข้อ 4', 'Urgency'));
    await hideCompareTable(page);
    await startClip(page, 'after');
    c.finish();
  });

  // ================================================================================================
  test('ผู้ป่วย B: ข้อ 2 เปลี่ยนโซน + แก้ Vital sign โดย ESI ไม่เปลี่ยน', { tag: ['@SBH-3969', '@SBH-3969-B'], annotation: [linear] }, async ({ page }) => {
    const c = ctx(page);
    await page.addInitScript(recordNotices);
    const visit = await preparePatient(page, 'B', c.note);
    await openVisitReady(page, visit);
    const ids = await zoneIds(page, c.auth);
    const before = await assessments(page, c.auth, visit.en);
    c.note('ข้อ 2 ก่อนทดสอบ (API)', `ประวัติ ${before.count} รายการ (${before.kinds}) · composition ESI ${before.triageUid}`);
    await startClip(page, 'item2');
    await c.soft('ข้อ 2 ขั้น 1 สภาพก่อนทดสอบ: ESI 3 / Urgency · Systolic 120', async () => {
      const rows = [row('ฟอร์ม · ระดับ', 'ESI 3', await checkedLevel(page)), row('ฟอร์ม · โซนที่เลือก', 'Urgency', await pressedZone(page)), row('Systolic', '120', await systolicInput(page).inputValue())];
      await c.cmp('ข้อ 2 ก่อนทดสอบ', rows);
      await markEvidence(expected(systolicInput(page), 'Systolic 120'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    let saved = false;
    await c.soft('ข้อ 2 ขั้น 2 แก้ Systolic 120 → 140 + กดโซน Resuscitation (ไม่แตะ ESI) แล้วกดบันทึก', async () => {
      await systolicInput(page).fill('140');
      await systolicInput(page).press('Tab');
      await zoneButton(page, 'Resuscitation').click();
      await expect(zoneButton(page, 'Resuscitation')).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(3_000); // ให้ร่างของช่องที่แก้เก็บเสร็จ
      await systolicInput(page).scrollIntoViewIfNeeded();
      await markEvidence(filled(systolicInput(page), 'Systolic 140'), clicked(erTriageSaveButton(page), 'บันทึก'));
      await snapEvidence(page, 'ก่อนกด — บันทึก (Systolic 140)');
      await clearEvidenceMarks(page);
      await zoneButton(page, 'Resuscitation').scrollIntoViewIfNeeded();
      await markEvidence(clicked(zoneButton(page, 'Resuscitation'), 'Resuscitation'), expected(erTriageLevel(page, 3).locator('xpath=..'), 'ESI 3 คงเดิม'));
      await snapEvidence(page, 'ก่อนกด — บันทึก (โซน Resuscitation)');
      await clearEvidenceMarks(page);
      const s = await saveAndWatch(page, visit);
      const p = s.patches.at(-1);
      c.note('ข้อ 2 คำสั่งที่ส่ง', `POST saves ${JSON.stringify(s.saves)} · PATCH ${JSON.stringify(s.patches.map((x) => ({ status: x.status, ...x.body })))} · แจ้งเตือน "${s.toast}"`);
      const rows = [
        toastRow(s.toast),
        row('บันทึกฟอร์ม (POST saves)', '200', s.saves.length ? s.saves.join(', ') : 'ไม่ส่ง', s.saves.includes(200)),
        row('PATCH triage-result', '200 (1 ครั้ง)', p ? `${p.status} (${s.patches.length} ครั้ง)` : 'ไม่ส่ง', p?.status === 200 && s.patches.length === 1),
        row('ESI ที่ส่ง', '3', String(p?.body.triageLevel ?? '-')),
        row('โซนที่ส่ง', 'Resuscitation', p ? `${ids[String(p.body.targetLocationId)] ?? '?'} (${p.body.targetLocationId})` : '-', p ? ids[String(p.body.targetLocationId)] === 'Resuscitation' : false),
      ];
      await c.cmp('ข้อ 2 ผลการบันทึก', rows);
      await markEvidence(expected(zoneButton(page, 'Resuscitation'), 'Resuscitation'));
      saved = true;
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    if (saved) {
      await c.soft('ข้อ 2 ขั้น 3 รีเฟรช: โซน Resuscitation · ESI 3 · Systolic 140', async () => {
        const { rows, hist } = await afterReload(page, c, visit, 'ข้อ 2', { zone: 'Resuscitation', level: 3, historyCount: before.count, systolic: '140' });
        // จำนวนประวัติของข้อ 2 = ข้อมูลประกอบ (แก้ Vital อาจถือเป็นการบันทึกทางคลินิก) — ตัดสินจากโซน / ESI / Systolic
        c.note('ข้อ 2 ประวัติการคัดกรองหลังบันทึก', `${hist.count} รายการ (${hist.kinds}) · ก่อนหน้า ${before.count}`);
        expect(bad(rows.filter((r) => !/จำนวนประวัติ/.test(r.label)))).toEqual([]);
      });
      await hideCompareTable(page);
      await c.soft('ข้อ 2 ขั้น 4 บอร์ด ER: การ์ดอยู่คอลัมน์ Resuscitation', () => boardCheck(page, c, visit, 'ข้อ 2', 'Resuscitation'));
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    c.finish();
  });

  // ================================================================================================
  test('ผู้ป่วย C: ข้อ 3 เปลี่ยน ESI + โซนพร้อมกัน (เคสควบคุม)', { tag: ['@SBH-3969', '@SBH-3969-C'], annotation: [linear] }, async ({ page }) => {
    const c = ctx(page);
    await page.addInitScript(recordNotices);
    const visit = await preparePatient(page, 'C', c.note);
    await openVisitReady(page, visit);
    const ids = await zoneIds(page, c.auth);
    const before = await assessments(page, c.auth, visit.en);
    c.note('ข้อ 3 ก่อนทดสอบ (API)', `ประวัติ ${before.count} รายการ (${before.kinds}) · composition ESI ${before.triageUid}`);
    await startClip(page, 'item3');
    await c.soft('ข้อ 3 ขั้น 1 สภาพก่อนทดสอบ: ESI 3 / Urgency', async () => {
      const rows = [row('ฟอร์ม · ระดับ', 'ESI 3', await checkedLevel(page)), row('ฟอร์ม · โซนที่เลือก', 'Urgency', await pressedZone(page))];
      await zoneButton(page, 'Urgency').scrollIntoViewIfNeeded();
      await c.cmp('ข้อ 3 ก่อนทดสอบ', rows);
      await markEvidence(expected(erTriageLevel(page, 3).locator('xpath=..'), 'ESI 3'), expected(zoneButton(page, 'Urgency'), 'Urgency'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    let saved = false;
    await c.soft('ข้อ 3 ขั้น 2 เปลี่ยน ESI 3 → 2 และเลือกโซน Resuscitation แล้วกดบันทึก', async () => {
      const levels = erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' });
      await levels.getByText('2', { exact: true }).click();
      await expect(erTriageLevel(page, 2)).toBeChecked();
      const resus = zoneButton(page, 'Resuscitation');
      if ((await resus.getAttribute('aria-pressed')) !== 'true') await resus.click();
      await expect(resus).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(3_000);
      await markEvidence(filled(erTriageLevel(page, 2).locator('xpath=..'), 'ESI 2'), clicked(resus, 'Resuscitation'), clicked(erTriageSaveButton(page), 'บันทึก'));
      await snapEvidence(page, 'ก่อนกด — บันทึก (ESI 2 · Resuscitation)');
      await clearEvidenceMarks(page);
      const s = await saveAndWatch(page, visit);
      const p = s.patches.at(-1);
      c.note('ข้อ 3 คำสั่งที่ส่ง', `POST saves ${JSON.stringify(s.saves)} · PATCH ${JSON.stringify(s.patches.map((x) => ({ status: x.status, ...x.body })))} · แจ้งเตือน "${s.toast}"`);
      const rows = [
        toastRow(s.toast),
        row('PATCH triage-result', '200', p ? String(p.status) : 'ไม่ส่ง'),
        row('ESI ที่ส่ง', '2', String(p?.body.triageLevel ?? '-')),
        row('โซนที่ส่ง', 'Resuscitation', p ? `${ids[String(p.body.targetLocationId)] ?? '?'} (${p.body.targetLocationId})` : '-', p ? ids[String(p.body.targetLocationId)] === 'Resuscitation' : false),
      ];
      await c.cmp('ข้อ 3 ผลการบันทึก', rows);
      await markEvidence(expected(resus, 'Resuscitation'));
      saved = true;
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    if (saved) {
      await c.soft('ข้อ 3 ขั้น 3 รีเฟรช: ESI 2 · โซน Resuscitation', async () => {
        const { rows, hist } = await afterReload(page, c, visit, 'ข้อ 3', { zone: 'Resuscitation', level: 2, historyCount: before.count });
        c.note('ข้อ 3 ประวัติการคัดกรองหลังบันทึก', `${hist.count} รายการ (${hist.kinds}) · ก่อนหน้า ${before.count} — ข้อมูลประกอบ (พฤติกรรมเดิมเมื่อเปลี่ยน ESI)`);
        expect(bad(rows.filter((r) => !/จำนวนประวัติ/.test(r.label)))).toEqual([]);
      });
      await hideCompareTable(page);
      await c.soft('ข้อ 3 ขั้น 4 บอร์ด ER: การ์ดอยู่คอลัมน์ Resuscitation', () => boardCheck(page, c, visit, 'ข้อ 3', 'Resuscitation'));
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    c.finish();
  });

  // ================================================================================================
  test('ปิด Visit ผู้ป่วยของการ์ดนี้ที่การเงิน (SBH3969_CLOSE=A,B,C)', { tag: ['@SBH-3969-CLOSE'] }, async ({ page }) => {
    const keys = (process.env.SBH3969_CLOSE ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    test.skip(!keys.length, 'ต้องใส่ SBH3969_CLOSE=A,B,C');
    const all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Record<string, ErVisit & { name: string }>;
    for (const key of keys) {
      const v = all[key];
      if (!v) { console.log(`    ผู้ป่วย ${key}: ไม่มีในไฟล์ ${STATE_FILE}`); continue; }
      const result = await closeVisitAtCashier(page, v.hn, v.vn).then(
        (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
      );
      test.info().annotations.push({ type: 'ปิด Visit', description: `${key} HN ${v.hn} · ${v.vn} · ${v.en}: ${result}` });
      console.log(`    ผู้ป่วย ${key} HN ${v.hn} · ${v.vn} · ${v.en}: ${result}`);
    }
  });
});
