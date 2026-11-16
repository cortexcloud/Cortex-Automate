import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { dismissToast, expectOk, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { BADGE_PDF_PATH, NO_PRINT_AGENT_TEXT, badgeLine, badgePage, hideBadge, printBadgeButton, readBadge, showBadge } from '../../../helpers/functions/er-badge';
import { createDialog, fetchIncident, fillMemberTriage, pressReady, selectMember, submitAllButton, submitCreateIncident, type MciIncident, type MciMember } from '../../../helpers/functions/er-mass-casualty';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { VITALS_NORMAL, careMenu, gotoVisit } from '../../../mock-data/uat-play';

// SBH-3967 [ER][Bug] ปุ่ม "พิมพ์ป้ายปลายเตียง" ของผู้ป่วยที่คัดกรองผ่าน Mass Casualty (MC) — การ์ดบั๊กไม่มี TC · ข้อทดสอบจาก Acceptance criteria ที่ผู้ใช้เลือก (12 พ.ย. 2026):
//   ข้อ 1 ผู้ป่วย MC ที่ส่ง Triage ทั้งเหตุการณ์แล้ว → เปิด Visit (Overview) / รีโหลด / เข้าจากหน้าคัดกรอง ER (ค้น HN) เห็นปุ่ม · กดแล้วขอ PDF ป้ายของ EN ปัจจุบัน (A5 แนวนอน)
//          1ข ประวัติการคัดกรองว่าง (อาการบน sbh-prod): dev-x ส่งทั้งเหตุการณ์แล้วสร้างประวัติ first_triage ให้ → ดัก GET triage-assessments ในเบราว์เซอร์ให้ได้ [] (ไม่แก้ข้อมูล) แล้วดูว่าปุ่มยังขึ้นจาก triagedAt
//   ข้อ 2 ผู้ป่วยคัดกรองปกติ (รายเดียว) ยังเห็นปุ่ม: หลังบันทึกใน session · หลังรีโหลด · กดพิมพ์ได้
//   ข้อ 3 ผู้ป่วยยังไม่คัดกรอง → ไม่เห็นปุ่ม (เปิดครั้งแรก + รีโหลด)
//   ข้อ 4 สลับผู้ป่วยในแอปโดยไม่โหลดหน้าใหม่ (หน้าคัดกรอง ER → ค้น HN): MC (เห็น) → ยังไม่คัดกรอง (ไม่เห็น) → MC (เห็น)
// ข้อมูล: ผู้ป่วย AUTO ใหม่ 2 ราย (U ยังไม่คัดกรอง · N คัดกรองปกติ) + เหตุการณ์ MC ใหม่ N=2 · ไม่ปิด Visit (R11) · คลิป 1 ไฟล์ต่อข้อ (clip-itemN)
// หน้าจอ (dev-x 12 พ.ย. 2026 · index-Ra-7QGmf.js · ErTriageForm-Dy0ed28M.js: canPrintBedsideNameBadge = hasTriage || บันทึกใน session || triagedAt):
//   ปุ่มอยู่หัวส่วน "คัดกรอง ER" ใน Overview ของหน้า Visit (/next/patients/<hn>?en=&vn=&fromApp=er) · หน้าคัดกรอง ER ค้น HN ผู้ป่วยที่มี Visit ER → พาไปหน้า Visit เดียวกัน
//   กดพิมพ์ = POST /er/encounters/<EN>/bedside-name-badge/pdf → แจ้งเตือน "ไม่สามารถพิมพ์ป้ายชื่อผู้ป่วยได้" (เครื่องไม่มี print agent — R18 ไม่ถือว่า fail)
// ทำต่อรายเดิม: SBH3967_U / SBH3967_N = HN,VN,EN · SBH3967_MC_ID = id เหตุการณ์ · ข้ามข้อ: SBH3967_ONLY=1,3
// รัน: npx playwright test --headed --grep @SBH-3967
// SBH Prod (13 พ.ย. 2026 · ผู้ใช้อนุญาต "สร้าง 4 ราย แล้วปิด Visit" — decisions R202): npm run card:prod -- --headed --grep "@SBH-3967( |$)"
//   ผู้ป่วย MC บน Prod (release/v2.9-sbh) ส่ง Triage ทั้งเหตุการณ์แล้วไม่มีประวัติการคัดกรอง (ของเดิม 3 เหตุการณ์ = 0 รายการ) → ข้อ 1 เป็นอาการจริง · ข้าม 1ข (ไม่ดัก API — ผู้ใช้เลือก)
//   ท้ายงานปิด Visit ทั้ง 4 ราย (U / N / MC 1–2) ด้วย --grep "@SBH-3967-CLOSE" (อ่านจากไฟล์ state)

const IS_PROD = SYSTEM === 'sbh-prod';
const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3967' };
const BADGE = 'พิมพ์ป้ายปลายเตียง';
const ONLY = new Set((process.env.SBH3967_ONLY ?? '1,2,3,4').split(',').filter(Boolean));
const run = (n: number) => ONLY.has(String(n));
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const row = (label: string, want: string, got: string, same = want === got): CompareRow => ({ label, values: [want, got], same });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const shown = (n: number) => (n > 0 ? 'แสดง' : 'ไม่แสดง');

const STATE_FILE = path.join('.cache', 'SBH-3967', `state-${SYSTEM}.json`);
function remember(key: string, v: unknown) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  let all: Record<string, unknown> = {};
  try { all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { /* ไฟล์ใหม่ */ }
  all[key] = v;
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}
const fromEnv = (key: string): ErVisit | undefined => {
  const p = process.env[key]?.split(',');
  return p?.length === 3 ? { hn: p[0], vn: p[1], en: p[2] } : undefined;
};

// ------------------------------------------------------------------------------------------------
const main = (page: Page) => page.getByRole('main');
const badgeButtons = (page: Page) => main(page).getByRole('button', { name: new RegExp(BADGE) });
/** ปุ่มบนหัวส่วนคัดกรอง ER (คัดกรองซ้ำ = คัดกรองแล้ว · บันทึก = ยังไม่คัดกรอง) */
const headerButton = (page: Page) => main(page).getByRole('button', { name: /คัดกรองซ้ำ|save บันทึก/ }).first();
/**
 * หัวฟอร์มคัดกรอง ER (ไว้ตีกรอบตอนพิสูจน์ว่า "ไม่มีปุ่ม"):
 * แท็บ "คัดกรอง ER" (ผู้ป่วยยังไม่คัดกรอง เปิดมาที่แท็บนี้) = หัว "คัดกรอง ER" + แถว มาตรฐาน / Note Template / Retrieve (ปุ่มบันทึกอยู่ท้ายฟอร์ม) ·
 * Overview = หัว "คัดกรอง ER" + ปุ่ม คัดกรองซ้ำ / พิมพ์บัตรคิว / บันทึก — ใช้ div ชั้นในสุดที่มีทั้ง 2 อย่าง
 */
async function headerTarget(page: Page) {
  // ไล่ขึ้นจากหัว "คัดกรอง ER" ทีละชั้น จนเจอชั้นแรกที่มีปุ่มของหัวฟอร์ม (Overview: คัดกรองซ้ำ / พิมพ์บัตรคิว / บันทึก · แท็บ: Note Template)
  // รอบ 4: div ชั้นในสุดที่ filter ได้ ครอบทั้งฟอร์ม (กรอบ > 60% จอ) → เลือกเองด้วย DOM แล้วติด data attribute
  await main(page).evaluate((root) => {
    root.querySelectorAll('[data-sbh3967-head]').forEach((el) => el.removeAttribute('data-sbh3967-head'));
    const re = /คัดกรองซ้ำ|พิมพ์บัตรคิว|บันทึก|Note Template/;
    const heads = [...root.querySelectorAll('h1,h2,h3,h4,h5,[role="heading"]')].filter((h) => /คัดกรอง ER/.test(h.textContent ?? '') && (h as HTMLElement).offsetParent);
    for (const h of heads) {
      let el: HTMLElement | null = h as HTMLElement;
      for (let i = 0; i < 8 && el; i++, el = el.parentElement) {
        const btns = [...el.querySelectorAll('button')].filter((b) => re.test(b.textContent ?? '') && b.getBoundingClientRect().top - h.getBoundingClientRect().top < 80);
        if (btns.length) { el.setAttribute('data-sbh3967-head', ''); return; }
      }
    }
  });
  return main(page).locator('[data-sbh3967-head]').first();
}

/** รอหัวส่วนคัดกรอง ER ใน Overview โหลดครบ (ปุ่ม + ข้อมูล encounter / ประวัติ) */
async function waitTriageHeader(page: Page) {
  await expect(headerButton(page), 'หัวส่วนคัดกรอง ER ต้องโหลด').toBeVisible({ timeout: 150_000 });
  await expect(page.getByRole('main').getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }).first()).toBeVisible({ timeout: 120_000 }).catch(() => undefined);
  await page.waitForTimeout(4_000);
}

/**
 * เข้าหน้าคัดกรอง ER ตรงด้วย URL — dev-x 12 พ.ย. 2026 18:20 บอร์ด ER หมุนโหลดเกิน 45 วิ (gotoErDashboard รอรายการบอร์ดแล้วล้ม 2 รอบ)
 * หน้าคัดกรองไม่ต้องรอรายการบอร์ด · เปิดแท็บตามที่ส่งมา
 */
async function gotoTriage(page: Page, tab: 'ผู้ป่วยรายเดียว' | 'ผู้ป่วยหลายคน' = 'ผู้ป่วยรายเดียว') {
  await page.goto('/cortex/er/triage');
  const t = page.getByRole('tab', { name: tab });
  await expect(t, 'หน้าคัดกรอง ER ต้องโหลด').toBeVisible({ timeout: 120_000 });
  if ((await t.getAttribute('aria-selected')) !== 'true') await t.click();
}

/** แท็บ ผู้ป่วยหลายคน → สร้างเหตุการณ์ → กรอกช่องบังคับ + จำนวนผู้ป่วย (แบบ openCreateIncident แต่ไม่ผ่านบอร์ด) — ยังไม่กดสร้าง */
async function openCreate(page: Page, input: { name: string; location: string; chiefComplaint: string; headcount: number }) {
  await gotoTriage(page, 'ผู้ป่วยหลายคน');
  const availability = waitForApi(page, 'GET', '/cortex-api/er/mass-casualty-incidents/registration-availability', 60_000);
  await page.getByRole('button', { name: /สร้างเหตุการณ์/ }).click();
  const dialog = createDialog(page);
  await expect(dialog).toBeVisible();
  await availability.catch(() => undefined);
  await dialog.getByRole('textbox', { name: /ชื่อเหตุการณ์/ }).fill(input.name);
  await dialog.getByRole('textbox', { name: /สถานที่เกิดเหตุ/ }).fill(input.location);
  await dialog.getByRole('textbox', { name: /อาการสำคัญร่วม/ }).fill(input.chiefComplaint);
  await dialog.getByRole('textbox', { name: /อาการสำคัญร่วม/ }).press('Tab');
  const count = dialog.getByRole('spinbutton');
  await expect(count, 'ช่องจำนวนผู้ป่วยต้องกดได้').toBeEnabled();
  await count.fill(String(input.headcount));
  await count.press('Tab');
  return { dialog, count };
}

/** เปิดหน้า Visit (Overview) แล้วรอหัวส่วนคัดกรอง ER */
async function openVisit(page: Page, v: ErVisit) {
  await gotoVisit(page, v);
  await waitTriageHeader(page);
}

/** หน้าคัดกรอง ER → แท็บผู้ป่วยรายเดียว → ค้น HN → เลือก (ผู้ป่วยมี Visit ER อยู่แล้ว → แอปพาไปหน้า Visit) · inApp = ไม่โหลดหน้าใหม่ */
async function viaTriagePage(page: Page, v: ErVisit, label: string, inApp = false) {
  if (!inApp) await gotoTriage(page);
  const search = page.getByRole('combobox', { name: 'ค้นหาผู้ป่วยด้วย HN หรือชื่อ' });
  await expect(search).toBeVisible({ timeout: 60_000 });
  await search.fill(v.hn);
  const opt = page.locator(`.ant-select-item-option[title^="${v.hn} - "]`).first();
  await expect(opt).toBeVisible({ timeout: 30_000 });
  await markEvidence(filled(search, `HN ${v.hn}`), clicked(opt, label));
  await snapEvidence(page, `ก่อนกด — หน้าคัดกรอง ER เลือก HN ${v.hn}`);
  await clearEvidenceMarks(page);
  await opt.click();
  await expect(page, 'แอปต้องพาไปหน้า Visit ของ EN นี้').toHaveURL(new RegExp(`/next/patients/${v.hn}\\?en=${v.en}`), { timeout: 60_000 });
  await waitTriageHeader(page);
}

/** อ่านสถานะปุ่ม + ข้อมูลประกอบ */
async function badgeState(page: Page, v: ErVisit) {
  const n = await badgeButtons(page).count();
  const enOnBar = await main(page).getByText(v.en, { exact: true }).count();
  return { count: n, enabled: n ? await badgeButtons(page).first().isEnabled() : false, enOnBar };
}

/** ตรวจว่าเห็น / ไม่เห็นปุ่ม พร้อมกรอบ + ตารางเทียบ */
async function checkBadge(page: Page, c: Ctx, v: ErVisit, item: string, want: 'แสดง' | 'ไม่แสดง', extra: CompareRow[] = []) {
  if (want === 'ไม่แสดง') await page.waitForTimeout(5_000); // ให้ query encounter / ประวัติ ตอบครบก่อนสรุปว่าไม่มี
  const s = await badgeState(page, v);
  const rows = [
    row('หน้า Visit ของ EN', v.en, s.enOnBar ? v.en : '(ไม่พบบนจอ)', s.enOnBar > 0),
    row(`ปุ่ม ${BADGE}`, want, shown(s.count)),
    ...(want === 'แสดง' ? [row('ปุ่มกดได้', 'ใช่', s.enabled ? 'ใช่' : 'ไม่')] : []),
    ...extra,
  ];
  c.note(item, rows.map((r) => `${r.label}=${r.values[1]}`).join(' | '));
  const head = await headerTarget(page);
  await head.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await page.waitForTimeout(800);
  const mark = () => (s.count
    ? markEvidence(expected(badgeButtons(page).first(), want === 'แสดง' ? 'แสดงปุ่ม' : 'ไม่แสดงปุ่ม · จริง: แสดงปุ่ม'))
    : markEvidence(expected(head, want === 'ไม่แสดง' ? `หัวฟอร์มคัดกรอง ER ไม่มีปุ่ม ${BADGE}` : `แสดงปุ่ม · จริง: ไม่มีปุ่ม`)));
  await mark();
  await snapEvidence(page, `${item.slice(0, 50)} — ปุ่ม${shown(s.count)}`);
  await clearEvidenceMarks(page);
  await c.cmp(item, rows);
  await mark();
  expect(bad(rows)).toEqual([]);
}

/** กดพิมพ์ → ตรวจคำขอ PDF ของ EN ปัจจุบัน + แจ้งเตือนเครื่องไม่มี print agent + ขนาด / HN / EN บนป้าย */
async function printAndCheck(page: Page, c: Ctx, v: ErVisit, item: string) {
  const reqs: string[] = [];
  const onReq = (r: { method(): string; url(): string }) => { if (r.method() === 'POST' && /bedside-name-badge\/pdf$/.test(r.url())) reqs.push(new URL(r.url()).pathname); };
  page.on('request', onReq);
  await markEvidence(clicked(badgeButtons(page).first(), BADGE));
  await snapEvidence(page, `ก่อนกด — ${BADGE} (${v.en})`);
  await clearEvidenceMarks(page);
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && /bedside-name-badge\/pdf$/.test(r.url()), { timeout: 60_000 });
  await printBadgeButton(page).click();
  const r = await res;
  await expectOk(r, `ขอ PDF ป้ายของ ${v.en}`);
  const pdf = await r.body();
  const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: NO_PRINT_AGENT_TEXT }).last();
  const toastSeen = await toast.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
  if (toastSeen) {
    await toast.hover({ timeout: 3_000 }).catch(() => undefined);
    await markEvidence(alerted(toast, 'ไม่มี print agent (R18)')).catch(() => undefined);
  }
  await snapEvidence(page, `หลังกด — ${BADGE} (${v.en})`);
  await clearEvidenceMarks(page);
  await page.waitForTimeout(1_500);
  page.off('request', onReq);
  const { overlay, badge } = await showBadge(page, pdf, `ป้ายปลายเตียงของ ${v.en} (ไฟล์ที่ระบบสร้างหลังกด ${BADGE})`);
  const f = readBadge(badge);
  const landscape = badge.widthMm > badge.heightMm;
  const a5 = Math.abs(badge.widthMm - 210) < 3 && Math.abs(badge.heightMm - 148.5) < 3;
  const rows = [
    row('คำขอ PDF (POST)', BADGE_PDF_PATH(v.en).replace('/cortex-api', ''), reqs.map((p) => p.replace('/cortex-api', '')).join(' , ') || '(ไม่ส่ง)', reqs.length === 1 && reqs[0] === BADGE_PDF_PATH(v.en)),
    row('ผลตอบกลับ', '200 application/pdf', `${r.status()} ${r.headers()['content-type'] ?? ''}`, r.status() === 200 && /application\/pdf/.test(r.headers()['content-type'] ?? '')),
    row('ขนาดกระดาษ', 'A5 แนวนอน (210 × 148.5 มม.)', `${badge.widthMm.toFixed(1)} × ${badge.heightMm.toFixed(1)} มม.`, a5 && landscape),
    row('EN บนป้าย', v.en, f.en?.text ?? '(ไม่พบ)'),
    // ป้ายรุ่นปัจจุบันบน dev-x (12 พ.ย. 2026) ไม่มีแถว HN / อายุ — ไม่อยู่ใน AC ของการ์ดนี้ → ข้อมูลประกอบ
    row('ชื่อบนป้าย (ข้อมูลประกอบ)', 'ชื่อผู้ป่วย', f.name?.text ?? '(ไม่พบ)', true),
    row('แจ้งเตือนหลังกด', `${NO_PRINT_AGENT_TEXT} (ไม่มี print agent — R18)`, toastSeen ? NO_PRINT_AGENT_TEXT : '(ไม่เห็น)', true),
  ];
  c.note(`${item} พิมพ์ป้าย`, rows.map((x) => `${x.label}=${x.values[1]}`).join(' | '));
  await c.cmp(`${item} พิมพ์ป้าย`, rows);
  await markEvidence(
    expected(badgePage(overlay), 'A5 แนวนอน'),
    ...(f.en ? [expected(badgeLine(overlay, f.en), v.en)] : []),
  );
  expect(bad(rows)).toEqual([]);
}

type Ctx = ReturnType<typeof makeRunner> & { auth: () => string; cmp: (title: string, rows: CompareRow[], side?: 'left' | 'right' | 'bottom') => Promise<unknown> };

async function encounterInfo(page: Page, auth: () => string, en: string) {
  const e = await page.request.get(`/cortex-api/er/encounters/${en}`, { headers: { authorization: auth() } });
  await expectOk(e, `อ่าน encounter ${en}`);
  const enc = (await e.json()) as { triagedAt: string | null; massCasualtyIncidentId: string | null; latestStatusCode: string };
  const a = await page.request.get(`/cortex-api/er/encounters/${en}/triage-assessments`, { headers: { authorization: auth() } });
  await expectOk(a, `อ่านประวัติการคัดกรอง ${en}`);
  const list = (await a.json()) as { kind: string }[];
  return { triagedAt: enc.triagedAt, mc: enc.massCasualtyIncidentId, status: enc.latestStatusCode, history: list.length, kinds: list.map((x) => x.kind).join(', ') };
}

async function newPatientVisit(page: Page, key: 'U' | 'N', c: Ctx): Promise<ErVisit> {
  const kept = fromEnv(`SBH3967_${key}`);
  if (kept) { c.note(`ผู้ป่วย ${key}`, `รายเดิม HN ${kept.hn} · ${kept.vn} · ${kept.en}`); return kept; }
  // registerAndOpenErVisit กดปุ่ม "+ คัดกรอง" บนบอร์ด — ปุ่มขึ้นก่อนรายการบอร์ดโหลดเสร็จ จึงไม่รอรายการ (บอร์ดช้า 12 พ.ย.)
  await page.goto('/cortex/er/dashboard');
  await expect(page.getByRole('button', { name: 'plus คัดกรอง' })).toBeVisible({ timeout: 120_000 });
  const patient = newTestPatient(`Badge3967${key}`);
  const visit = await registerAndOpenErVisit(page, patient);
  await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
  const name = `${patient.firstName} ${patient.familyName}`;
  c.note(`ผู้ป่วย ${key}`, `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
  remember(key, { ...visit, name });
  if (IS_PROD) recordMockPatient(`SBH-3967 ${key}`, patient, visit, `SBH-3967 Prod R202 · ผู้ป่วย ${key} · Visit ER${key === 'N' ? ' + คัดกรอง ESI 3' : ' (ไม่คัดกรอง)'} (ปิด Visit ท้ายงานด้วย @SBH-3967-CLOSE)`);
  return visit;
}

const bySeq = (members: MciMember[]) => [...members].filter((m) => m.registrationSeq !== null).sort((a, b) => (a.registrationSeq ?? 0) - (b.registrationSeq ?? 0));

// ================================================================================================
test('SBH-3967 ปุ่มพิมพ์ป้ายปลายเตียง ผู้ป่วย MC / คัดกรองปกติ / ยังไม่คัดกรอง / สลับผู้ป่วย', { tag: ['@SBH-3967'], annotation: [linear] }, async ({ page }) => {
  test.setTimeout(60 * 60_000); // dev-x 12 พ.ย. ช้า (หลาย session รันเทสพร้อมกัน)
  const r = makeRunner(page);
  const auth = trackAuthorization(page);
  const c: Ctx = { ...r, auth, cmp: (title, rows, side = 'right') => showCompareTable(page, `SBH-3967 ${title}`, ['Expected', 'จริง'], rows, { side }) };
  const writes: string[] = [];
  page.on('response', (res) => { const m = res.request().method(); if (m !== 'GET' && /cortex-api\//.test(res.url())) writes.push(`${m} ${new URL(res.url()).pathname} ${res.status()}`); });

  // ---------------- เตรียม: ผู้ป่วย U (เปิด Visit ER · ไม่คัดกรอง)
  await startClip(page, 'prep');
  const U = await test.step('เตรียมข้อมูล: ผู้ป่วย U AUTO ใหม่ เปิด Visit ER (ไม่คัดกรอง)', () => newPatientVisit(page, 'U', c));

  // ---------------- ข้อ 1 ผู้ป่วย MC
  let M: ErVisit | undefined;
  if (run(1) || run(4)) {
    await startClip(page, 'item1');
    let id = process.env.SBH3967_MC_ID ?? '';
    if (!id) {
      await c.soft('ข้อ 1 ขั้น 1 สร้างเหตุการณ์ MC "SBH-3967 QA" จำนวนผู้ป่วย 2 ราย', async () => {
        const { dialog, count } = await openCreate(page, { name: 'SBH-3967 QA', location: 'ถนนพหลโยธิน กม. 100', chiefComplaint: 'อุบัติเหตุรถตู้ชนกัน', headcount: 2 });
        await markEvidence(filled(dialog.getByRole('textbox', { name: /ชื่อเหตุการณ์/ })), filled(count, 'จำนวนผู้ป่วย 2'), clicked(dialog.getByRole('button', { name: 'สร้าง', exact: true })));
        await snapEvidence(page, 'ก่อนกด — สร้างเหตุการณ์ MC');
        await clearEvidenceMarks(page);
        id = (await submitCreateIncident(page, dialog)).id;
        remember('MC_ID', id);
      });
    } else await gotoTriage(page);
    expect(id, 'ต้องได้ id เหตุการณ์ MC (สร้างไม่สำเร็จ → หยุดข้อ 1 / 4)').not.toBe('');
    let inc: MciIncident | undefined;
    await expect.poll(async () => { inc = await fetchIncident(page, auth, id); return inc.registration?.status ?? 'NONE'; }, { timeout: 120_000, message: 'การลงทะเบียนของเหตุการณ์ต้องจบ' }).toMatch(/FINISHED|NONE/);
    const [m1, m2] = bySeq(inc!.members);
    c.note('เหตุการณ์ MC', `${inc!.displayCode} · id ${id} · รายที่ 1 HN ${m1.hn} ${m1.en} · รายที่ 2 HN ${m2.hn} ${m2.en}`);
    M = { hn: m1.hn, vn: m1.vn, en: m1.en };
    remember('M', M);
    remember('M2', { hn: m2.hn, vn: m2.vn, en: m2.en });
    if (!inc!.members.every((m) => m.status === 'COMPLETED')) {
      await c.soft('ข้อ 1 ขั้น 2 คัดกรองรายที่ 1–2 (ESI 3 / Urgency) กดพร้อมส่ง แล้วกด ส่ง Triage ทั้งเหตุการณ์', async () => {
        if (!/mass-casualty/.test(page.url())) await page.goto(`/cortex/er/triage?mode=mass-casualty&incidentId=${id}`);
        for (const [i, m] of [m1, m2].entries()) {
          if (m.status === 'READY') continue;
          await selectMember(page, m.hn);
          await fillMemberTriage(page, 3, 'Urgency');
          expect(await pressReady(page, 3, 'Urgency', i === 0 ? 'ก่อนกด — พร้อมส่ง รายที่ 1' : undefined), `พร้อมส่งรายที่ ${i + 1}`).toBeLessThan(300);
          await clearEvidenceMarks(page);
        }
        await expect(submitAllButton(page)).toBeEnabled({ timeout: 30_000 });
        await markEvidence(clicked(submitAllButton(page)));
        await snapEvidence(page, 'ก่อนกด — ส่ง Triage ทั้งเหตุการณ์');
        await clearEvidenceMarks(page);
        await submitAllButton(page).click();
        const refer = page.getByRole('dialog', { name: 'ส่งต่อไปคลินิก' });
        const confirm = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
        for (let i = 0; i < 3; i++) {
          if (await refer.isVisible({ timeout: 3_000 }).catch(() => false)) await refer.getByRole('button', { name: 'ภายหลัง' }).click();
          else if (await confirm.isVisible({ timeout: 1_000 }).catch(() => false)) await confirm.getByRole('button', { name: /ยืนยัน/ }).last().click();
        }
        await expect.poll(async () => (await fetchIncident(page, auth, id)).members.filter((m) => m.status === 'COMPLETED').length, { timeout: 90_000, message: 'member ต้อง COMPLETED ครบ 2 ราย' }).toBe(2);
        await snapEvidence(page, 'หลังกด — ส่ง Triage ทั้งเหตุการณ์');
      });
    }
    const info = await encounterInfo(page, auth, M.en);
    c.note('ข้อ 1 ผู้ป่วย MC (API)', `triagedAt ${info.triagedAt} · massCasualtyIncidentId ${info.mc} · ประวัติการคัดกรอง ${info.history} รายการ (${info.kinds})`);
    const apiRows = [row('triagedAt (API)', 'มีค่า', info.triagedAt ? `มีค่า (${info.triagedAt})` : '(ว่าง)', !!info.triagedAt), row('มาจากเหตุการณ์ MC', id, info.mc ?? '(ว่าง)')];

    if (run(1)) {
      await c.soft(`ข้อ 1 ขั้น 3 เปิด Visit ผู้ป่วย MC รายที่ 1 (HN ${M.hn}) → Overview เห็นปุ่ม ${BADGE}`, async () => {
        await openVisit(page, M!);
        await checkBadge(page, c, M!, 'ข้อ 1 MC เปิด Visit', 'แสดง', [...apiRows, IS_PROD
          ? row('ประวัติการคัดกรอง (API · อาการในการ์ด)', '0 รายการ', `${info.history} รายการ${info.kinds ? ` (${info.kinds})` : ''}`, info.history === 0)
          : row('ประวัติการคัดกรอง (API · ข้อมูลจริง)', 'ข้อมูลประกอบ', `${info.history} รายการ (${info.kinds || '-'})`, true)]);
      });
      await hideCompareTable(page);
      await c.soft('ข้อ 1 ขั้น 4 รีโหลดหน้า → ยังเห็นปุ่ม', async () => {
        await page.reload();
        await waitTriageHeader(page);
        await checkBadge(page, c, M!, 'ข้อ 1 MC หลังรีโหลด', 'แสดง');
      });
      await hideCompareTable(page);
      await c.soft('ข้อ 1 ขั้น 5 เข้าจากหน้าคัดกรอง ER (ค้น HN) → หน้า Visit เห็นปุ่ม', async () => {
        await viaTriagePage(page, M!, 'ผู้ป่วย MC');
        await checkBadge(page, c, M!, 'ข้อ 1 MC จากหน้าคัดกรอง ER', 'แสดง');
      });
      await hideCompareTable(page);
      await c.soft('ข้อ 1 ขั้น 6 กดพิมพ์ป้าย → ขอ PDF ป้ายของ EN ปัจจุบัน (A5 แนวนอน)', () => printAndCheck(page, c, M!, 'ข้อ 1 MC'));
      await hideCompareTable(page);
      await hideBadge(page);
      if (!IS_PROD) await c.soft('ข้อ 1 ขั้น 7 (จำลองอาการบน sbh-prod) หน้าเว็บได้ประวัติการคัดกรองว่าง → ยังเห็นปุ่มจาก triagedAt', async () => {
        // ดักเฉพาะในเบราว์เซอร์นี้: GET triage-assessments ของ EN นี้ตอบ [] (ข้อมูลจริงไม่ถูกแก้)
        const pattern = `**/cortex-api/er/encounters/${M!.en}/triage-assessments*`;
        let stubbed = 0;
        await page.route(pattern, (route) => { stubbed++; return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
        try {
          await openVisit(page, M!);
          const hist = main(page).getByText('ประวัติการคัดกรอง', { exact: true });
          await checkBadge(page, c, M!, 'ข้อ 1ข MC ประวัติว่าง (ดัก API)', 'แสดง', [
            row('ประวัติการคัดกรองที่หน้าเว็บได้รับ', '0 รายการ (ดัก API)', stubbed ? `0 รายการ (ดัก ${stubbed} ครั้ง)` : '(ไม่ได้ดัก)', stubbed > 0),
            row('รายการประวัติบนจอ', 'ไม่มี', (await main(page).getByText('การคัดกรองครั้งแรก').count()) ? 'มี' : 'ไม่มี'),
            ...apiRows,
          ]);
          void hist;
        } finally {
          await page.unroute(pattern);
        }
      });
      await hideCompareTable(page);
    }
  }

  // ---------------- ข้อ 2 ผู้ป่วยคัดกรองปกติ
  let N: ErVisit | undefined;
  if (run(2)) {
    await startClip(page, 'item2');
    await c.soft('ข้อ 2 ขั้น 1 ผู้ป่วย N AUTO ใหม่ เปิด Visit ER → คัดกรองรายเดียว ESI 3 แล้วกดบันทึก → เห็นปุ่มทันที (ใน session)', async () => {
      N = await newPatientVisit(page, 'N', c);
      if (!fromEnv('SBH3967_N')) {
        await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
        await saveErTriageForm(page, `คัดกรอง ${N.en} ESI 3`);
        await page.waitForTimeout(5_000);
      } else await openVisit(page, N);
      await expect(badgeButtons(page).first()).toBeVisible({ timeout: 60_000 }).catch(() => undefined);
      await checkBadge(page, c, N, 'ข้อ 2 คัดกรองปกติ หลังบันทึก', 'แสดง');
    });
    await hideCompareTable(page);
    if (N) {
      const info = await encounterInfo(page, auth, N.en);
      c.note('ข้อ 2 ผู้ป่วย N (API)', `triagedAt ${info.triagedAt} · ประวัติ ${info.history} รายการ (${info.kinds})`);
      await c.soft('ข้อ 2 ขั้น 2 รีโหลด → ยังเห็นปุ่ม', async () => {
        await openVisit(page, N!);
        await checkBadge(page, c, N!, 'ข้อ 2 คัดกรองปกติ หลังรีโหลด', 'แสดง', [row('ประวัติการคัดกรอง (API)', '≥ 1 รายการ', `${info.history} (${info.kinds})`, info.history >= 1)]);
      });
      await hideCompareTable(page);
      await c.soft('ข้อ 2 ขั้น 3 กดพิมพ์ป้าย → ขอ PDF ป้ายของ EN ปัจจุบัน', () => printAndCheck(page, c, N!, 'ข้อ 2 คัดกรองปกติ'));
      await hideCompareTable(page);
      await hideBadge(page);
    }
  }

  // ---------------- ข้อ 3 ผู้ป่วยยังไม่คัดกรอง
  if (run(3)) {
    await startClip(page, 'item3');
    const info = await encounterInfo(page, auth, U.en);
    c.note('ข้อ 3 ผู้ป่วย U (API)', `triagedAt ${info.triagedAt} · ประวัติ ${info.history} รายการ`);
    const apiRows = [row('triagedAt (API)', '(ว่าง)', info.triagedAt ?? '(ว่าง)'), row('ประวัติการคัดกรอง (API)', '0', String(info.history))];
    await c.soft(`ข้อ 3 ขั้น 1 เปิด Visit ผู้ป่วยยังไม่คัดกรอง (HN ${U.hn}) → ไม่เห็นปุ่ม ${BADGE}`, async () => {
      await openVisit(page, U);
      await checkBadge(page, c, U, 'ข้อ 3 ยังไม่คัดกรอง เปิด Visit', 'ไม่แสดง', apiRows);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 3 ขั้น 2 รีโหลด → ยังไม่เห็นปุ่ม', async () => {
      await page.reload();
      await waitTriageHeader(page);
      await checkBadge(page, c, U, 'ข้อ 3 ยังไม่คัดกรอง หลังรีโหลด', 'ไม่แสดง');
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 3 ขั้น 3 เมนู Overview (ส่วนคัดกรอง ER ใน Overview) → ไม่เห็นปุ่ม', async () => {
      await careMenu(page, 'Overview', page.getByText('Clinical Summary', { exact: true }).first());
      await page.mouse.move(700, 600);
      await page.waitForTimeout(1_500);
      await waitTriageHeader(page);
      await checkBadge(page, c, U, 'ข้อ 3 ยังไม่คัดกรอง Overview', 'ไม่แสดง');
    });
    await hideCompareTable(page);
  }

  // ---------------- ข้อ 4 สลับผู้ป่วยในแอป
  if (run(4) && M) {
    await startClip(page, 'item4');
    await c.soft('ข้อ 4 ขั้น 1 หน้าคัดกรอง ER ค้น HN ผู้ป่วย MC → เห็นปุ่ม', async () => {
      await viaTriagePage(page, M!, 'ผู้ป่วย MC');
      await page.evaluate(() => { (window as unknown as { __sbh3967: number }).__sbh3967 = Date.now(); });
      await checkBadge(page, c, M!, 'ข้อ 4 MC (ก่อนสลับ)', 'แสดง');
    });
    await hideCompareTable(page);
    const sameApp = async () => (await page.evaluate(() => !!(window as unknown as { __sbh3967?: number }).__sbh3967)) ? 'ไม่โหลดใหม่ (สลับในแอป)' : 'โหลดหน้าใหม่';
    await c.soft(`ข้อ 4 ขั้น 2 ย้อนกลับไปหน้าคัดกรอง ER (ในแอป) ค้น HN ผู้ป่วยยังไม่คัดกรอง ${U.hn} → ไม่เห็นปุ่ม`, async () => {
      await page.goBack();
      await viaTriagePage(page, U, 'ผู้ป่วยยังไม่คัดกรอง', true);
      await checkBadge(page, c, U, 'ข้อ 4 สลับไปผู้ป่วยยังไม่คัดกรอง', 'ไม่แสดง', [row('การเปลี่ยนหน้า', 'ไม่โหลดใหม่ (สลับในแอป)', await sameApp())]);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 4 ขั้น 3 ย้อนกลับ ค้น HN ผู้ป่วย MC อีกครั้ง → เห็นปุ่ม', async () => {
      await page.goBack();
      await viaTriagePage(page, M!, 'ผู้ป่วย MC', true);
      await checkBadge(page, c, M!, 'ข้อ 4 สลับกลับผู้ป่วย MC', 'แสดง', [row('การเปลี่ยนหน้า', 'ไม่โหลดใหม่ (สลับในแอป)', await sameApp())]);
    });
    await hideCompareTable(page);
  }

  await startClip(page, 'after');
  test.info().annotations.push({ type: 'writes', description: writes.join('\n') || '-' });
  r.finish();
});

// ปิด Visit ของผู้ป่วยทั้ง 4 ราย (U / N / MC 1–2) ที่การเงิน — อ่านจากไฟล์ state ของระบบที่รัน (SBH Prod R202)
test('SBH-3967 ปิด Visit ผู้ป่วยของเทสที่การเงิน', { tag: ['@SBH-3967-CLOSE'] }, async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Record<string, ErVisit>;
  const keys = (process.env.SBH3967_CLOSE_KEYS ?? 'N,M,M2,U').split(',');
  const failed: string[] = [];
  for (const key of keys) {
    const v = all[key];
    if (!v?.hn || !v?.vn) { console.log(`    ${key}: ไม่มีในไฟล์ state — ข้าม`); continue; }
    // รายหนึ่งล้ม (Prod 13 พ.ย.: POST accounts/<id>/close 500 account_close_failed) ทำรายถัดไปต่อ แล้วค่อยสรุปท้าย
    await test.step(`ปิด Visit ${key} HN ${v.hn} · ${v.vn}`, async () => {
      try {
        const closed = await closeVisitAtCashier(page, v.hn, v.vn);
        console.log(`    ปิด Visit ${key} HN ${v.hn} · ${v.vn} · ${v.en}: ${closed.result}`);
      } catch (e) {
        failed.push(key);
        console.log(`    ปิด Visit ${key} HN ${v.hn} · ${v.vn} ไม่สำเร็จ: ${String((e as Error).message).split('\n')[0].slice(0, 220)}`);
      }
    });
  }
  expect(failed, 'ผู้ป่วยที่ปิด Visit ไม่สำเร็จ').toEqual([]);
});

