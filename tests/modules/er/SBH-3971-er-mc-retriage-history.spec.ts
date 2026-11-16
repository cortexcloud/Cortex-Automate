import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { dismissToast, expectOk, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { createDialog, fetchIncident, fillMemberTriage, pressReady, selectMember, submitAllButton, submitCreateIncident, type MciIncident, type MciMember } from '../../../helpers/functions/er-mass-casualty';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { erTriagePanel, erTriageSaveButton, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { recordNotices } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { openDoctorWindow } from '../../../helpers/functions/windows';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../../../helpers/functions/cashier';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3971 [ER][MC] ปุ่มคัดกรองซ้ำและประวัติการคัดกรองไม่แสดงบน overview — การ์ดบั๊กไม่มี TC · ข้อทดสอบจาก Acceptance criteria ที่ผู้ใช้เลือก (12 พ.ย. 2026 "ครบ 5 ข้อ"):
//   ข้อ 1 MC ใหม่: ส่ง Triage ทั้งเหตุการณ์ → API มี first_triage 1 รายการ (อ้าง component CC + ระดับคัดกรอง) → Overview เห็นปุ่มคัดกรองซ้ำ + ประวัติ (หลังเปิด / รีโหลด)
//          → ดู = ข้อมูลตามที่บันทึกใน MC (อาการสำคัญ · ESI · โซน · เวลาที่ประเมิน)
//   ข้อ 2 ผู้มีสิทธิ์ (Super_User) คัดกรองซ้ำ MC รายที่ 1 → POST triage-assessments kind=reassessment · API first_triage 1 + reassessment 1 · ประวัติ 2 รายการ
//   ข้อ 3 ผู้ไม่มีสิทธิ์ er-triage:edit (Doctor) เปิด MC รายที่ 1 → ไม่มีปุ่มคัดกรองซ้ำ / แก้ไข / บันทึก · ยังดูประวัติได้
//   ข้อ 4 (ผู้ใช้เลือก "ลองสร้างใหม่แล้วเช็คอีกที" + "ให้ทำกับคนไข้ใหม่" — ไม่แตะ MC รายเก่า) MC รายที่ 2 ของเหตุการณ์ใหม่ ในหน้าต่าง Nurse (มีสิทธิ์):
//          เห็นปุ่ม + ประวัติ → คัดกรองซ้ำ → reassessment ไม่สร้าง first_triage ซ้ำ
//   ข้อ 5 พฤติกรรมเดิม: ผู้ป่วย AUTO ยังไม่คัดกรอง → ไม่มีปุ่มคัดกรองซ้ำ / ไม่มีประวัติ → คัดกรองปกติ = first_triage → คัดกรองซ้ำ = reassessment
// ข้อมูล: เหตุการณ์ MC ใหม่ "SBH-3971 QA" N=2 + ผู้ป่วย AUTO 1 ราย · ทิ้งไว้ (R11 — ผู้ใช้เลือก "ทิ้งไว้") · คลิป 1 ไฟล์ต่อข้อ (item1 / item2 / item5 หน้าหลัก · item3 Doctor · item4 Nurse)
// หน้าจอ (dev-x 12 พ.ย. 2026 · index-CljUjU_Y.js · ErTriageForm-BgsU9Kkc.js deploy 19:04): hasTriage = ประวัติ > 0 || triagedAt ·
//   ปุ่มคัดกรองซ้ำแสดงเมื่อ canEditTriage (er-triage:edit) && โหมดปัจจุบัน && hasTriage · บันทึกจัดเป็น reassessment เมื่อ Visit เคยคัดกรอง (hasEncounterTriage)
//   สิทธิ์ (GET /permissions/me): Super_User / Nurse มี er-triage:edit · Doctor ไม่มี
// ทำต่อรายเดิม: SBH3971_MC_ID = id เหตุการณ์ (ส่งแล้ว) · SBH3971_U = HN,VN,EN (ผู้ป่วย AUTO เปิด Visit แล้ว ยังไม่คัดกรอง) · ข้ามข้อ: SBH3971_ONLY=1,2
// รัน: npx playwright test --headed --grep @SBH-3971
// SBH Prod (14 พ.ย. 2026 · index-CH-nfYG7.js มีตัวแก้ UI · ผู้ใช้: "สร้าง 3 ราย แล้วปิด Visit" + "5 ข้อ + เปิดดูรายเก่า"):
//   ข้อ 6 (Prod · อ่านอย่างเดียว) ผู้ป่วย MC รายเก่าที่ส่งก่อนตัวแก้ (SBH-3967 13 พ.ย. — triagedAt มี · ประวัติ []) → ปุ่มคัดกรองซ้ำ + ประวัติตามจริง (ข้อสังเกต ไม่ตัดสินเรื่องกู้ประวัติ)
//   SBH3971_OLD = HN,VN,EN (ค่าตั้งต้นอ่านจาก .cache/SBH-3967/state-sbh-prod.json M) · ปิด Visit ท้ายงาน --grep @SBH-3971-CLOSE
//   npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-3971( |$)"

const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3971' };
const PROD = SYSTEM !== 'dev-x';
const ONLY = new Set((process.env.SBH3971_ONLY ?? (PROD ? '1,2,3,4,5,6' : '1,2,3,4,5')).split(',').filter(Boolean));
const run = (n: number) => ONLY.has(String(n));
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const row = (label: string, want: string, got: string, same = want === got): CompareRow => ({ label, values: [want, got], same });
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const MC = { name: 'SBH-3971 QA', location: 'ถนนพหลโยธิน กม. 100', chiefComplaint: 'อุบัติเหตุรถตู้ชนกัน' };
const TRIAGE_SAVED = 'กรอกข้อมูล คัดกรอง ER สำเร็จ';

type Zone = 'Resuscitation' | 'Urgency' | 'Observation';
type Tri = { level: 1 | 2 | 3 | 4 | 5; zone: Zone };

const STATE_FILE = path.join('.cache', 'SBH-3971', `state-${SYSTEM}.json`);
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
const thaiTime = (iso: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${Number(p.year) + 543} ${p.hour}:${p.minute}`;
};

// ------------------------------------------------------------------------------------------------
// API (อ่านอย่างเดียว)
type Assessment = { versionUid: string; kind: string; assessedAt: string; sources: { conceptCode: string; inferred: boolean }[]; zone?: { name?: string } | null };
async function assessments(page: Page, auth: () => string, en: string): Promise<Assessment[]> {
  const res = await page.request.get(`/cortex-api/er/encounters/${en}/triage-assessments`, { headers: { authorization: auth() } });
  await expectOk(res, `อ่านประวัติการคัดกรอง ${en}`);
  return (await res.json()) as Assessment[];
}
async function encounter(page: Page, auth: () => string, en: string) {
  const res = await page.request.get(`/cortex-api/er/encounters/${en}`, { headers: { authorization: auth() } });
  await expectOk(res, `อ่าน encounter ${en}`);
  return (await res.json()) as { triagedAt: string | null; massCasualtyIncidentId: string | null; clinicalDetails?: { triageLevel?: number | null; chiefComplaint?: string | null } };
}
const kinds = (list: Assessment[]) => list.map((a) => a.kind).join(', ') || '(ไม่มี)';
const countKind = (list: Assessment[], kind: string) => list.filter((a) => a.kind === kind).length;

// ------------------------------------------------------------------------------------------------
// หน้าจอ
const main = (page: Page) => page.getByRole('main');
const redoButton = (page: Page) => main(page).getByRole('button', { name: /^(redo )?คัดกรองซ้ำ$/ }).first();
const history = (page: Page) => main(page).locator('[class*="_triage-history_"]').first();
const historyItems = (page: Page) => history(page).locator('[class*="_triage-history-item_"]');
const historyItem = (page: Page, kind: RegExp) => historyItems(page).filter({ hasText: kind }).first();
const backButton = (page: Page) => page.getByRole('button', { name: /กลับไปการคัดกรองปัจจุบัน/ }).first();
const FIRST = /การคัดกรองครั้งแรก/;
const REASSESS = /การประเมินซ้ำ/;

/** หัวฟอร์มคัดกรอง ER (ไว้ตีกรอบตอนพิสูจน์ว่าไม่มีปุ่ม) — div ชั้นในสุดเหนือ heading "คัดกรอง ER" ที่มีปุ่มของหัวฟอร์ม (พิมพ์บัตรคิว / คัดกรองซ้ำ / บันทึก) */
async function headerTarget(page: Page) {
  await main(page).evaluate((root) => {
    root.querySelectorAll('[data-sbh3971-head]').forEach((el) => el.removeAttribute('data-sbh3971-head'));
    const re = /คัดกรองซ้ำ|พิมพ์บัตรคิว|พิมพ์ป้ายปลายเตียง|บันทึก|Note Template/;
    const heads = [...root.querySelectorAll('h1,h2,h3,h4,h5,[role="heading"]')].filter((h) => /คัดกรอง ER/.test(h.textContent ?? '') && (h as HTMLElement).offsetParent);
    for (const h of heads) {
      let el: HTMLElement | null = h as HTMLElement;
      for (let i = 0; i < 8 && el; i++, el = el.parentElement) {
        const btns = [...el.querySelectorAll('button')].filter((b) => re.test(b.textContent ?? '') && Math.abs(b.getBoundingClientRect().top - h.getBoundingClientRect().top) < 60);
        if (btns.length) { el.setAttribute('data-sbh3971-head', ''); return; }
      }
    }
  });
  return main(page).locator('[data-sbh3971-head]').first();
}

/** รอ Overview ของผู้ป่วยที่คัดกรองแล้ว: heading คัดกรอง ER + รายการประวัติ (ถ้ามี) */
async function waitOverview(page: Page, withHistory = true) {
  await expect(main(page).getByRole('heading', { name: /คัดกรอง ER/ }).first(), 'ส่วนคัดกรอง ER ต้องโหลด').toBeVisible({ timeout: 150_000 });
  // ไม่มีประวัติ (เช่น Prod ไม่สร้าง first_triage ให้ MC) → ไม่ล้มที่นี่ ให้ checkOverview ลงค่าจริงในตารางเทียบ
  if (withHistory) await expect(historyItems(page).first(), 'ต้องเห็นประวัติการคัดกรอง').toBeVisible({ timeout: 120_000 }).catch(() => undefined);
  await page.waitForTimeout(5_000);
}

/** เข้าหน้าคัดกรอง ER ตรง (ไม่ผ่านบอร์ด — บอร์ด dev-x ช้า) */
async function gotoTriage(page: Page, tab: 'ผู้ป่วยรายเดียว' | 'ผู้ป่วยหลายคน' = 'ผู้ป่วยรายเดียว') {
  await page.goto('/cortex/er/triage');
  const t = page.getByRole('tab', { name: tab });
  await expect(t, 'หน้าคัดกรอง ER ต้องโหลด').toBeVisible({ timeout: 120_000 });
  if ((await t.getAttribute('aria-selected')) !== 'true') await t.click();
}

/** แท็บ ผู้ป่วยหลายคน → สร้างเหตุการณ์ → กรอกช่องบังคับ + จำนวนผู้ป่วย (ยังไม่กดสร้าง) */
async function openCreate(page: Page, headcount: number) {
  await gotoTriage(page, 'ผู้ป่วยหลายคน');
  const availability = waitForApi(page, 'GET', '/cortex-api/er/mass-casualty-incidents/registration-availability', 60_000);
  await page.getByRole('button', { name: /สร้างเหตุการณ์/ }).click();
  const dialog = createDialog(page);
  await expect(dialog).toBeVisible();
  await availability.catch(() => undefined);
  await dialog.getByRole('textbox', { name: /ชื่อเหตุการณ์/ }).fill(MC.name);
  await dialog.getByRole('textbox', { name: /สถานที่เกิดเหตุ/ }).fill(MC.location);
  await dialog.getByRole('textbox', { name: /อาการสำคัญร่วม/ }).fill(MC.chiefComplaint);
  await dialog.getByRole('textbox', { name: /อาการสำคัญร่วม/ }).press('Tab');
  const count = dialog.getByRole('spinbutton');
  await expect(count, 'ช่องจำนวนผู้ป่วยต้องกดได้').toBeEnabled();
  await count.fill(String(headcount));
  await count.press('Tab');
  return { dialog, count };
}
const bySeq = (members: MciMember[]) => [...members].filter((m) => m.registrationSeq !== null).sort((a, b) => (a.registrationSeq ?? 0) - (b.registrationSeq ?? 0));

/** ข้อความทั้งหมดของ element รวม shadow DOM (ค่าในตัวดูข้อมูลแบบฟอร์มเป็น web component) */
async function deepText(target: Locator) {
  return norm(
    await target.evaluate((root) => {
      const out: string[] = [];
      const walk = (n: Node) => {
        if (n.nodeType === Node.TEXT_NODE) out.push(n.textContent ?? '');
        const sr = (n as Element).shadowRoot;
        if (sr) sr.childNodes.forEach(walk);
        n.childNodes.forEach(walk);
      };
      walk(root);
      return out.join(' ');
    }),
  );
}

/** กด "ดู" ของรายการประวัติ → อ่านโหมดอ่าน (ป้ายประเภท · เวลา · ESI · โซน · ข้อความในส่วนข้อมูลที่ผูก) */
async function openView(page: Page, item: Locator, label: string) {
  await item.scrollIntoViewIfNeeded();
  const view = item.getByRole('button', { name: /ดู/ }).first();
  await markEvidence(clicked(view, 'ดู'));
  await page.waitForTimeout(1_500); // ให้คนดูคลิปอ่านป้ายทัน
  await snapEvidence(page, `ก่อนกด — ดู ${label}`);
  await clearEvidenceMarks(page);
  await view.click();
  await expect(backButton(page), 'กด "ดู" แล้วต้องเข้าโหมดอ่าน').toBeVisible({ timeout: 60_000 });
  const box = page.locator('[class*="_assessment-view_"]').first();
  const level = box.locator('[class*="_level-view_"]').first();
  const meta = box.locator('[class*="_assessment-meta_"]').first();
  await expect(level, 'ต้องมี section ระดับความเร่งด่วน').toBeVisible({ timeout: 60_000 });
  await expect(level.getByText(/^(ESI \d|ไม่ระบุ)/).first()).toBeVisible({ timeout: 60_000 }).catch(() => undefined);
  await page.waitForTimeout(3_000); // ตัวดูข้อมูลแบบฟอร์ม (web component) โหลดตามหลัง
  const lines = (await level.locator(':scope > span').allInnerTexts()).map(norm);
  return {
    box, level, meta,
    metaText: norm(await meta.innerText()),
    esi: lines.find((l) => /^ESI /.test(l)) ?? '',
    zone: (lines.find((l) => /^(โซน|Zone)\s*:/.test(l)) ?? '').replace(/^(โซน|Zone)\s*:\s*/, ''),
    sourcesText: await deepText(box),
    ccSection: box.getByText('อาการสำคัญ', { exact: true }).first(),
  };
}
type View = Awaited<ReturnType<typeof openView>>;

/**
 * ภาพโหมดอ่าน 2 จังหวะ (แถวเวลากับ section ระดับอยู่ห่างกันเกินจอเมื่อมีข้อมูลผูกหลายส่วน — รอบแรกกรอบหัวชนขอบจอ):
 * (ก) เลื่อนแถวประเภท / เวลาไว้ใต้หัวแผง → กรอบประเภท + ค่าอาการสำคัญ (ถ้ามี) · (ข) เลื่อน section ระดับมากลางจอ → กรอบ ESI + โซน
 */
async function snapView(page: Page, v: View, label: string, meta: string, level: string, cc?: string) {
  await v.meta.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  const ccValue = cc ? v.box.getByText(cc).first() : undefined;
  const ccVisible = ccValue ? await ccValue.isVisible().catch(() => false) : false;
  await markEvidence(expected(v.meta, meta), ...(ccValue && ccVisible ? [expected(ccValue, `อาการสำคัญ = ${cc}`)] : []));
  await snapEvidence(page, `${label} — ประเภท / เวลา`);
  await clearEvidenceMarks(page);
  await v.level.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  await markEvidence(expected(v.level, level));
  await snapEvidence(page, `${label} — ESI / โซน`);
  await clearEvidenceMarks(page);
  return ccVisible;
}
async function backToCurrent(page: Page) {
  if (await backButton(page).isVisible().catch(() => false)) {
    await backButton(page).click();
    await expect(backButton(page)).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(1_500);
  }
}

/** ตรวจหน้า Overview: ปุ่มคัดกรองซ้ำ + รายการประวัติ ตามที่คาด · ตีกรอบ + ตารางเทียบ */
async function checkOverview(page: Page, c: Ctx, label: string, want: { redo: boolean; items: number; first: number; reassess: number; edit?: boolean }, extra: CompareRow[] = []) {
  await page.waitForTimeout(3_000);
  const redoCount = await main(page).getByRole('button', { name: /^(redo )?คัดกรองซ้ำ$/ }).count();
  const items = await historyItems(page).count();
  const firsts = await historyItems(page).filter({ hasText: FIRST }).count();
  const re = await historyItems(page).filter({ hasText: REASSESS }).count();
  const edits = await history(page).getByRole('button', { name: /แก้ไข/ }).count();
  const rows = [
    row('ปุ่ม คัดกรองซ้ำ', want.redo ? 'แสดง' : 'ไม่แสดง', redoCount ? 'แสดง' : 'ไม่แสดง'),
    row('รายการประวัติการคัดกรอง', `${want.items} รายการ`, `${items} รายการ`),
    row('  การคัดกรองครั้งแรก', String(want.first), String(firsts)),
    row('  การประเมินซ้ำ', String(want.reassess), String(re)),
    ...(want.edit === undefined ? [] : [row('ปุ่ม แก้ไข ในประวัติ', want.edit ? 'แสดง' : 'ไม่แสดง', edits ? 'แสดง' : 'ไม่แสดง')]),
    ...extra,
  ];
  c.note(label, rows.map((r) => `${r.label.trim()}=${r.values[1]}`).join(' | '));
  const marks = [];
  if (items) {
    await history(page).scrollIntoViewIfNeeded().catch(() => undefined);
    const noEdit = want.edit === false ? (edits ? ' · จริง: มีปุ่มแก้ไข' : ' · ไม่มีปุ่มแก้ไข') : '';
    marks.push(expected(history(page), `ประวัติ ${items} รายการ${want.items === items ? '' : ` · ต้องเป็น ${want.items}`}${noEdit}`));
  }
  const noHistory = !items && want.items === 0 ? ' · ไม่มีประวัติการคัดกรอง' : '';
  if (redoCount) marks.push(expected(redoButton(page), want.redo ? 'แสดงปุ่มคัดกรองซ้ำ' : 'ไม่แสดงปุ่ม · จริง: แสดง'));
  else marks.push(expected(await headerTarget(page), want.redo ? 'แสดงปุ่มคัดกรองซ้ำ · จริง: ไม่มี' : `หัวฟอร์มไม่มีปุ่มคัดกรองซ้ำ${noHistory}`));
  await markEvidence(...marks);
  await snapEvidence(page, `${label.slice(0, 60)}`);
  await clearEvidenceMarks(page);
  await c.cmp(label, rows);
  await markEvidence(...marks);
  await snapEvidence(page, `ตาราง — ${label.slice(0, 55)}`);
  expect(bad(rows)).toEqual([]);
}

// ------------------------------------------------------------------------------------------------
// คัดกรอง (ปกติ / ซ้ำ)
async function pickZone(page: Page, zone: Zone) {
  const panel = erTriagePanel(page);
  const button = panel.locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  const observe = page.getByRole('dialog').filter({ hasText: 'workflow สังเกตอาการ' });
  if (await observe.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) {
    await observe.getByRole('button', { name: 'ยืนยัน' }).click();
    await expect(observe).toBeHidden();
  }
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
  return button;
}

/** กรอก + บันทึก → คืน kind ที่หน้าเว็บส่งใน POST triage-assessments + สถานะ */
async function triageAndSave(page: Page, visit: ErVisit, t: Tri, first: boolean, evidence: string) {
  await fillErTriageForm(page, { level: t.level, vitals: VITALS_NORMAL, chiefComplaint: first });
  const zoneBtn = await pickZone(page, t.zone);
  await markEvidence(filled(erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }), `ESI ${t.level}`), filled(zoneBtn, `โซน ${t.zone}`), clicked(erTriageSaveButton(page)));
  await snapEvidence(page, evidence);
  await clearEvidenceMarks(page);
  const anchor = page.waitForResponse((r) => r.request().method() === 'POST' && new RegExp(`/er/encounters/${visit.en}/triage-assessments$`).test(r.url()), { timeout: 150_000 });
  const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
  await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en} (ESI ${t.level} · ${t.zone})`);
  const a = await anchor;
  const body = (a.request().postDataJSON() ?? {}) as { kind?: string };
  await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน ${t.zone}`);
  await dismissToast(page, TRIAGE_SAVED).catch(() => undefined);
  return { kind: body.kind ?? '(ไม่มี)', status: a.status() };
}

/** กดคัดกรองซ้ำ (ภาพก่อนกด) → หัว "การคัดกรองครั้งใหม่" → กรอก + บันทึก */
async function reTriage(page: Page, visit: ErVisit, t: Tri, label: string) {
  await expect(redoButton(page)).toBeVisible({ timeout: 90_000 });
  await markEvidence(clicked(redoButton(page), 'คัดกรองซ้ำ'));
  await snapEvidence(page, `ก่อนกด — คัดกรองซ้ำ ${label}`);
  await clearEvidenceMarks(page);
  await redoButton(page).click();
  await expect(main(page).getByRole('heading', { name: 'การคัดกรองครั้งใหม่' }).first(), 'ต้องเข้าฟอร์มการคัดกรองครั้งใหม่').toBeVisible({ timeout: 60_000 });
  return triageAndSave(page, visit, t, false, `ก่อนกด — บันทึกคัดกรองซ้ำ ${label} (ESI ${t.level} · ${t.zone})`);
}

// ------------------------------------------------------------------------------------------------
// หน้าต่าง Nurse (context แยก · session .auth/Nurse.json · video-Nurse.webm)
async function openNurse(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  await context.addInitScript(recordNotices);
  const page = await context.newPage();
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, 'Nurse');
  return page;
}
async function closeWindow(page: Page | undefined) {
  if (!page) return;
  await hideCompareTable(page).catch(() => undefined);
  await finishVideo(page).catch(() => undefined);
  await page.context().close().catch(() => undefined);
}

type Ctx = ReturnType<typeof makeRunner> & { cmp: (title: string, rows: CompareRow[]) => Promise<unknown> };
const ctxFor = (page: Page): Ctx => ({ ...makeRunner(page), cmp: (title, rows) => showCompareTable(page, `SBH-3971 ${title}`, ['Expected', 'จริง'], rows, { side: 'right' }) });

/** ตรวจ API หลังคัดกรอง: first_triage / reassessment ตามจำนวน + kind ที่ส่ง */
function apiRows(list: Assessment[], want: { first: number; reassess: number }, sent?: { kind: string; status: number }, wantKind?: string): CompareRow[] {
  return [
    ...(sent && wantKind ? [row('POST triage-assessments (kind ที่ส่ง)', `${wantKind} · 201`, `${sent.kind} · ${sent.status}`, sent.kind === wantKind && sent.status < 300)] : []),
    row('API first_triage', String(want.first), String(countKind(list, 'first_triage'))),
    row('API reassessment', String(want.reassess), String(countKind(list, 'reassessment'))),
  ];
}

// ================================================================================================
test('SBH-3971 MC คัดกรองซ้ำ + ประวัติการคัดกรองบน Overview (MC ใหม่ · ผู้มี / ไม่มีสิทธิ์ · คัดกรองปกติ)', { tag: ['@SBH-3971'], annotation: [linear] }, async ({ page, browser }) => {
  test.setTimeout(75 * 60_000);
  const c = ctxFor(page);
  const auth = trackAuthorization(page);
  const writes: string[] = [];
  page.on('response', (res) => { const m = res.request().method(); if (m !== 'GET' && /cortex-api\/(?!graphql)/.test(res.url())) writes.push(`${m} ${new URL(res.url()).pathname} ${res.status()}`); });
  let M1: ErVisit | undefined;
  let M2: ErVisit | undefined;

  // ---------------- เตรียม + ข้อ 1 MC ใหม่
  if (run(1) || run(2) || run(3) || run(4)) {
    await startClip(page, 'item1');
    let id = process.env.SBH3971_MC_ID ?? '';
    if (!id) {
      await c.soft('ข้อ 1 ขั้น 1 สร้างเหตุการณ์ MC "SBH-3971 QA" จำนวนผู้ป่วย 2 ราย', async () => {
        const { dialog, count } = await openCreate(page, 2);
        await markEvidence(filled(dialog.getByRole('textbox', { name: /ชื่อเหตุการณ์/ })), filled(dialog.getByRole('textbox', { name: /อาการสำคัญร่วม/ }), MC.chiefComplaint), filled(count, 'จำนวนผู้ป่วย 2'), clicked(dialog.getByRole('button', { name: 'สร้าง', exact: true })));
        await snapEvidence(page, 'ก่อนกด — สร้างเหตุการณ์ MC');
        await clearEvidenceMarks(page);
        id = (await submitCreateIncident(page, dialog)).id;
        remember('MC_ID', id);
      });
    }
    expect(id, 'ต้องได้ id เหตุการณ์ MC').not.toBe('');
    let inc: MciIncident | undefined;
    await expect.poll(async () => { inc = await fetchIncident(page, auth, id); return inc.registration?.status ?? 'NONE'; }, { timeout: 120_000, message: 'การลงทะเบียนของเหตุการณ์ต้องจบ' }).toMatch(/FINISHED|NONE/);
    const [m1, m2] = bySeq(inc!.members);
    M1 = { hn: m1.hn, vn: m1.vn, en: m1.en };
    M2 = { hn: m2.hn, vn: m2.vn, en: m2.en };
    remember('M1', M1);
    remember('M2', M2);
    c.note('เหตุการณ์ MC', `${inc!.displayCode} · id ${id} · รายที่ 1 HN ${m1.hn} ${m1.en} · รายที่ 2 HN ${m2.hn} ${m2.en}`);
    if (!inc!.members.every((m) => m.status === 'COMPLETED')) {
      await c.soft('ข้อ 1 ขั้น 2 คัดกรองรายที่ 1–2 ใน MC (ESI 3 / Urgency) กดพร้อมส่ง แล้วกด ส่ง Triage ทั้งเหตุการณ์', async () => {
        if (!/mass-casualty/.test(page.url())) await page.goto(`/cortex/er/triage?mode=mass-casualty&incidentId=${id}`);
        for (const [i, m] of [m1, m2].entries()) {
          if (m.status === 'READY') continue;
          await selectMember(page, m.hn);
          await fillMemberTriage(page, 3, 'Urgency');
          expect(await pressReady(page, 3, 'Urgency', i === 0 ? 'ก่อนกด — พร้อมส่ง รายที่ 1 (ESI 3 · Urgency)' : undefined), `พร้อมส่งรายที่ ${i + 1}`).toBeLessThan(300);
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
        await expect.poll(async () => (await fetchIncident(page, auth, id)).members.filter((m) => m.status === 'COMPLETED').length, { timeout: 120_000, message: 'member ต้อง COMPLETED ครบ 2 ราย' }).toBe(2);
        await snapEvidence(page, 'หลังกด — ส่ง Triage ทั้งเหตุการณ์');
      });
    }
  }

  if (run(1) && M1) {
    const list = await assessments(page, auth, M1.en);
    const enc = await encounter(page, auth, M1.en);
    const first = list.find((a) => a.kind === 'first_triage');
    c.note('ข้อ 1 MC รายที่ 1 (API)', `triagedAt ${enc.triagedAt} · mc ${enc.massCasualtyIncidentId} · ประวัติ ${list.length} (${kinds(list)}) · sources ${first?.sources.map((s) => s.conceptCode + (s.inferred ? '(inferred)' : '')).join('+')}`);
    const rowsApi = [
      row('API triagedAt', 'มีค่า', enc.triagedAt ? `มีค่า (${thaiTime(enc.triagedAt)})` : '(ว่าง)', !!enc.triagedAt),
      ...apiRows(list, { first: 1, reassess: 0 }),
      row('first_triage อ้าง component', 'chief-complaint + triage-level (ไม่ inferred)', first ? first.sources.map((s) => s.conceptCode.replace('-general', '') + (s.inferred ? '(inferred)' : '')).join(' + ') : '(ไม่มี)',
        !!first && ['chief-complaint-general', 'triage-level-general'].every((k) => first.sources.some((s) => s.conceptCode === k && !s.inferred))),
    ];
    await c.soft(`ข้อ 1 ขั้น 3 เปิด Visit MC รายที่ 1 (HN ${M1.hn}) → Overview เห็นปุ่มคัดกรองซ้ำ + ประวัติ "การคัดกรองครั้งแรก"`, async () => {
      await gotoVisit(page, M1!);
      await waitOverview(page);
      await checkOverview(page, c, 'ข้อ 1 MC เปิด Overview', { redo: true, items: 1, first: 1, reassess: 0 }, rowsApi);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 1 ขั้น 4 รีโหลดหน้า → ยังเห็นปุ่มคัดกรองซ้ำ + ประวัติ', async () => {
      await page.reload();
      await waitOverview(page);
      await checkOverview(page, c, 'ข้อ 1 MC หลังรีโหลด', { redo: true, items: 1, first: 1, reassess: 0 });
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 1 ขั้น 5 กด ดู ประวัติ → ข้อมูลตามที่บันทึกใน MC (อาการสำคัญ · ESI 3 · Urgency · เวลาที่ประเมิน)', async () => {
      const v = await openView(page, historyItem(page, FIRST), 'การคัดกรองครั้งแรก (MC)');
      const ccSeen = v.sourcesText.includes(MC.chiefComplaint);
      const rows = [
        row('ประเภท', 'การคัดกรองครั้งแรก', FIRST.test(v.metaText) ? 'การคัดกรองครั้งแรก' : v.metaText.slice(0, 40)),
        row('เวลาที่ประเมิน', first ? thaiTime(first.assessedAt) : '(API ไม่มี)', (v.metaText.match(/เวลาที่ประเมิน:\s*([\d/]+ [\d:]+)/) ?? [])[1] ?? '(ไม่พบ)'),
        row('อาการสำคัญ', MC.chiefComplaint, ccSeen ? MC.chiefComplaint : '(ไม่พบในส่วนข้อมูลที่ผูก)'),
        row('ระดับความเร่งด่วน', 'ESI 3', v.esi || '(ไม่พบ)'),
        row('โซน', 'Urgency', v.zone || '(ไม่พบ)'),
      ];
      c.note('ข้อ 1 ดูประวัติ', rows.map((r) => `${r.label}=${r.values[1]}`).join(' | '));
      await snapView(page, v, 'ข้อ 1 โหมดอ่าน ครั้งแรก (MC)', `การคัดกรองครั้งแรก · ประเมิน ${first ? thaiTime(first.assessedAt) : '-'}`, 'ESI 3 · โซน Urgency', MC.chiefComplaint);
      await c.cmp('ข้อ 1 ดูประวัติ MC', rows);
      await markEvidence(expected(v.level, 'ESI 3 · โซน Urgency'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);
    await backToCurrent(page);
  }

  // ---------------- ข้อ 2 ผู้มีสิทธิ์คัดกรองซ้ำ (Super_User)
  if (run(2) && M1) {
    await startClip(page, 'item2');
    let sent: { kind: string; status: number } | undefined;
    await c.soft('ข้อ 2 ขั้น 1 Super_User (er-triage:edit) กดคัดกรองซ้ำ MC รายที่ 1 → ESI 2 / Resuscitation → บันทึก', async () => {
      if (!page.url().includes(M1!.en)) { await gotoVisit(page, M1!); await waitOverview(page); }
      sent = await reTriage(page, M1!, { level: 2, zone: 'Resuscitation' }, 'MC รายที่ 1');
      c.note('ข้อ 2 POST triage-assessments', `kind=${sent.kind} · ${sent.status}`);
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 2 ขั้น 2 บันทึกเป็น reassessment ไม่สร้าง first_triage ซ้ำ → รีโหลด ประวัติ 2 รายการ', async () => {
      const list = await assessments(page, auth, M1!.en);
      c.note('ข้อ 2 API หลังคัดกรองซ้ำ', `${list.length} รายการ (${kinds(list)})`);
      await gotoVisit(page, M1!);
      await waitOverview(page);
      await checkOverview(page, c, 'ข้อ 2 หลังคัดกรองซ้ำ (รีโหลด)', { redo: true, items: 2, first: 1, reassess: 1 }, apiRows(list, { first: 1, reassess: 1 }, sent, 'reassessment'));
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 2 ขั้น 3 ดู การประเมินซ้ำ → ESI 2 · Resuscitation', async () => {
      const v = await openView(page, historyItem(page, REASSESS), 'การประเมินซ้ำ');
      const rows = [
        row('ประเภท', 'การประเมินซ้ำ', REASSESS.test(v.metaText) ? 'การประเมินซ้ำ' : v.metaText.slice(0, 40)),
        row('ระดับความเร่งด่วน', 'ESI 2', v.esi || '(ไม่พบ)'),
        row('โซน', 'Resuscitation', v.zone || '(ไม่พบ)'),
      ];
      await snapView(page, v, 'ข้อ 2 โหมดอ่าน การประเมินซ้ำ', 'การประเมินซ้ำ', 'ESI 2 · โซน Resuscitation');
      await c.cmp('ข้อ 2 ดูการประเมินซ้ำ', rows);
      await markEvidence(expected(v.level, 'ESI 2 · โซน Resuscitation'));
      expect(bad(rows)).toEqual([]);
    });
    await hideCompareTable(page);
    await clearEvidenceMarks(page);
    await backToCurrent(page);
  }

  // ---------------- ข้อ 3 ผู้ไม่มีสิทธิ์ (Doctor)
  let doc: Page | undefined;
  if (run(3) && M1) {
    await startClip(page, 'gap3');
    try {
      doc = await openDoctorWindow(browser, { goto: { waitUntil: 'domcontentloaded', timeout: 90_000 } });
      const d = ctxFor(doc);
      await startClip(doc, 'item3');
      const list = await assessments(page, auth, M1.en);
      const n = list.length;
      await d.soft(`ข้อ 3 ขั้น 1 Doctor (ไม่มี er-triage:edit) เปิด Visit MC รายที่ 1 → ไม่มีปุ่มคัดกรองซ้ำ / แก้ไข แต่เห็นประวัติ ${n} รายการ`, async () => {
        await gotoVisit(doc!, M1!);
        await waitOverview(doc!);
        const saveInHeader = await (await headerTarget(doc!)).getByRole('button', { name: /บันทึก/ }).count();
        await checkOverview(doc!, d, 'ข้อ 3 Doctor เปิด Overview', { redo: false, items: n, first: countKind(list, 'first_triage'), reassess: countKind(list, 'reassessment'), edit: false }, [
          row('ปุ่ม บันทึก หัวฟอร์มคัดกรอง', 'ไม่แสดง', saveInHeader ? 'แสดง' : 'ไม่แสดง'),
          row('บัญชี / สิทธิ์', 'Doctor · ไม่มี er-triage:edit', 'Doctor · ไม่มี er-triage:edit', true),
        ]);
      });
      await hideCompareTable(doc);
      await d.soft('ข้อ 3 ขั้น 2 Doctor กด ดู การคัดกรองครั้งแรก → ดูประวัติได้ (ESI 3 · Urgency)', async () => {
        const v = await openView(doc!, historyItem(doc!, FIRST), 'การคัดกรองครั้งแรก (Doctor)');
        const rows = [
          row('ประเภท', 'การคัดกรองครั้งแรก', FIRST.test(v.metaText) ? 'การคัดกรองครั้งแรก' : v.metaText.slice(0, 40)),
          row('ระดับความเร่งด่วน', 'ESI 3', v.esi || '(ไม่พบ)'),
          row('โซน', 'Urgency', v.zone || '(ไม่พบ)'),
        ];
        await snapView(doc!, v, 'ข้อ 3 Doctor โหมดอ่าน ครั้งแรก', 'การคัดกรองครั้งแรก (ค่าแถบบน = ปัจจุบัน)', 'ESI 3 · โซน Urgency', MC.chiefComplaint);
        await d.cmp('ข้อ 3 Doctor ดูประวัติ', rows);
        await markEvidence(expected(v.level, 'ESI 3 · โซน Urgency'));
        expect(bad(rows)).toEqual([]);
      });
      await startClip(doc, 'after');
      d.finish();
    } finally {
      await closeWindow(doc);
    }
  }

  // ---------------- ข้อ 4 MC รายที่ 2 ในหน้าต่าง Nurse
  let nurse: Page | undefined;
  if (run(4) && M2) {
    await startClip(page, 'gap4');
    try {
      nurse = await openNurse(browser);
      const n = ctxFor(nurse);
      await startClip(nurse, 'item4');
      let sent: { kind: string; status: number } | undefined;
      await n.soft(`ข้อ 4 ขั้น 1 Nurse เปิด Visit MC รายที่ 2 (HN ${M2.hn}) → เห็นปุ่มคัดกรองซ้ำ + ประวัติ "การคัดกรองครั้งแรก"`, async () => {
        const list = await assessments(page, auth, M2!.en);
        await gotoVisit(nurse!, M2!);
        await waitOverview(nurse!);
        await checkOverview(nurse!, n, 'ข้อ 4 MC รายที่ 2 (Nurse)', { redo: true, items: 1, first: 1, reassess: 0 }, apiRows(list, { first: 1, reassess: 0 }));
      });
      await hideCompareTable(nurse);
      await n.soft('ข้อ 4 ขั้น 2 Nurse คัดกรองซ้ำ → ESI 4 / Observation → บันทึก', async () => {
        sent = await reTriage(nurse!, M2!, { level: 4, zone: 'Observation' }, 'MC รายที่ 2');
        n.note('ข้อ 4 POST triage-assessments', `kind=${sent.kind} · ${sent.status}`);
      });
      await hideCompareTable(nurse);
      await n.soft('ข้อ 4 ขั้น 3 บันทึกเป็น reassessment → รีโหลด ประวัติ 2 รายการ (first_triage ยัง 1)', async () => {
        const list = await assessments(page, auth, M2!.en);
        await gotoVisit(nurse!, M2!);
        await waitOverview(nurse!);
        await checkOverview(nurse!, n, 'ข้อ 4 หลังคัดกรองซ้ำ (รีโหลด)', { redo: true, items: 2, first: 1, reassess: 1 }, apiRows(list, { first: 1, reassess: 1 }, sent, 'reassessment'));
      });
      await startClip(nurse, 'after');
      n.finish();
    } finally {
      await closeWindow(nurse);
    }
  }

  // ---------------- ข้อ 5 ผู้ป่วยยังไม่คัดกรอง → คัดกรองปกติ → คัดกรองซ้ำ
  if (run(5)) {
    await startClip(page, 'item5');
    let U = fromEnv('SBH3971_U');
    await c.soft('ข้อ 5 ขั้น 1 ผู้ป่วย AUTO ใหม่ เปิด Visit ER (ยังไม่คัดกรอง) → ไม่มีปุ่มคัดกรองซ้ำ · ไม่มีประวัติ', async () => {
      if (!U) {
        await page.goto('/cortex/er/dashboard');
        await expect(page.getByRole('button', { name: 'plus คัดกรอง' })).toBeVisible({ timeout: 120_000 });
        const patient = newTestPatient('Retri3971');
        U = await registerAndOpenErVisit(page, patient);
        await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
        c.note('ผู้ป่วย U', `${patient.firstName} ${patient.familyName} · HN ${U.hn} · ${U.vn} · ${U.en}`);
        remember('U', { ...U, name: `${patient.firstName} ${patient.familyName}` });
        if (PROD) recordMockPatient('SBH-3971 U', patient, U, 'SBH-3971 Prod · ผู้ป่วย AUTO Visit ER → คัดกรองปกติ → คัดกรองซ้ำ (ปิด Visit ท้ายงานด้วย @SBH-3971-CLOSE)');
      } else await gotoVisit(page, U);
      await waitOverview(page, false);
      await page.waitForTimeout(5_000);
      const list = await assessments(page, auth, U.en);
      const enc = await encounter(page, auth, U.en);
      await checkOverview(page, c, 'ข้อ 5 ยังไม่คัดกรอง', { redo: false, items: 0, first: 0, reassess: 0 }, [
        row('API triagedAt', '(ว่าง)', enc.triagedAt ?? '(ว่าง)'),
        row('API ประวัติการคัดกรอง', '0', String(list.length)),
      ]);
    });
    await hideCompareTable(page);
    expect(U, 'ต้องมีผู้ป่วย U').toBeTruthy();
    let firstSent: { kind: string; status: number } | undefined;
    await c.soft('ข้อ 5 ขั้น 2 คัดกรองปกติ (ESI 3 / Urgency) → บันทึกเป็น first_triage → Overview เห็นปุ่มคัดกรองซ้ำ + ประวัติ 1 รายการ', async () => {
      const panel = erTriagePanel(page);
      await expect(panel.getByRole('spinbutton', { name: 'Systolic' }).first().or(panel.locator('[path$="/blood_pressure/systolic"] input').first())).toBeEditable({ timeout: 120_000 });
      firstSent = await triageAndSave(page, U!, { level: 3, zone: 'Urgency' }, true, 'ก่อนกด — บันทึกคัดกรองปกติ (ESI 3 · Urgency)');
      c.note('ข้อ 5 POST triage-assessments (คัดกรองปกติ)', `kind=${firstSent.kind} · ${firstSent.status}`);
      const list = await assessments(page, auth, U!.en);
      await gotoVisit(page, U!);
      await waitOverview(page);
      await checkOverview(page, c, 'ข้อ 5 หลังคัดกรองปกติ (รีโหลด)', { redo: true, items: 1, first: 1, reassess: 0 }, apiRows(list, { first: 1, reassess: 0 }, firstSent, 'first_triage'));
    });
    await hideCompareTable(page);
    await c.soft('ข้อ 5 ขั้น 3 คัดกรองซ้ำ (ESI 2 / Resuscitation) → reassessment · ประวัติ 2 รายการ', async () => {
      const sent = await reTriage(page, U!, { level: 2, zone: 'Resuscitation' }, 'ผู้ป่วยคัดกรองปกติ');
      const list = await assessments(page, auth, U!.en);
      await gotoVisit(page, U!);
      await waitOverview(page);
      await checkOverview(page, c, 'ข้อ 5 หลังคัดกรองซ้ำ (รีโหลด)', { redo: true, items: 2, first: 1, reassess: 1 }, apiRows(list, { first: 1, reassess: 1 }, sent, 'reassessment'));
    });
    await hideCompareTable(page);
  }

  // ---------------- ข้อ 6 (Prod · อ่านอย่างเดียว) ผู้ป่วย MC รายเก่าที่ส่งก่อนตัวแก้
  if (run(6)) {
    let old = fromEnv('SBH3971_OLD');
    if (!old) {
      try { old = (JSON.parse(fs.readFileSync(path.join('.cache', 'SBH-3967', `state-${SYSTEM}.json`), 'utf8')) as { M?: ErVisit }).M; } catch { /* ไม่มีไฟล์ */ }
    }
    if (old) {
      await startClip(page, 'item6');
      const O = old;
      await c.soft(`ข้อ 6 เปิด Visit ผู้ป่วย MC รายเก่า (HN ${O.hn} · ส่งก่อนตัวแก้) อ่านอย่างเดียว → ปุ่มคัดกรองซ้ำ + ประวัติตามจริง`, async () => {
        const list = await assessments(page, auth, O.en);
        const enc = await encounter(page, auth, O.en);
        c.note('ข้อ 6 MC รายเก่า (API)', `triagedAt ${enc.triagedAt} · mc ${enc.massCasualtyIncidentId} · ประวัติ ${list.length} (${kinds(list)})`);
        await gotoVisit(page, O);
        await waitOverview(page, false);
        await page.waitForTimeout(8_000); // ประวัติ (ถ้ามี) โหลดตามหลัง
        // ประวัติของรายเก่าเป็นข้อสังเกต (การกู้ประวัติเป็นงานหลังบ้าน) — ตัดสินเฉพาะปุ่มคัดกรองซ้ำ ซึ่ง UI ใหม่ดูจาก triagedAt
        await checkOverview(page, c, 'ข้อ 6 MC รายเก่า (ส่งก่อนตัวแก้)', { redo: true, items: list.length, first: countKind(list, 'first_triage'), reassess: countKind(list, 'reassessment') }, [
          row('API triagedAt', 'มีค่า', enc.triagedAt ? `มีค่า (${thaiTime(enc.triagedAt)})` : '(ว่าง)', !!enc.triagedAt),
          row('API ประวัติการคัดกรอง (ข้อสังเกต)', 'ตามจริง', `${list.length} รายการ`, true),
        ]);
      });
      await hideCompareTable(page);
    } else c.note('ข้อ 6', 'ไม่มีผู้ป่วย MC รายเก่า (SBH3971_OLD / state SBH-3967) — ข้าม');
  }

  await startClip(page, 'after');
  test.info().annotations.push({ type: 'writes', description: writes.join('\n') || '-' });
  c.finish();
});

// ท้ายงาน SBH Prod: ปิด Visit ผู้ป่วยที่เทสสร้าง (MC 2 ราย + AUTO 1 ราย จาก state) — ปิดไม่ได้ = รายงาน ไม่วนลองซ้ำ
test('ท้ายงาน: ปิด Visit ผู้ป่วยที่ SBH-3971 สร้าง (SBH Prod)', { tag: ['@SBH-3971-CLOSE'] }, async ({ page }) => {
  test.skip(!PROD, 'dev-x ทิ้ง Visit ไว้ได้ (R11)');
  test.setTimeout(900_000);
  const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Record<string, ErVisit | undefined>;
  const failed: string[] = [];
  for (const key of ['M1', 'M2', 'U']) {
    const v = s[key];
    if (!v?.vn) continue;
    const closeOnce = () => closeVisitAtCashier(page, v.hn, v.vn);
    const result = await closeOnce()
      .catch(async (e: Error) => {
        if (!/Uninvoiced/.test(e.message)) throw e;
        await gotoCashierAccount(page, v.hn, v.vn);
        await payAllInCash(page);
        return closeOnce();
      })
      .then(
        (r) => (r.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (e: Error) => { failed.push(key); return `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`; },
      );
    console.log(`    ${key} HN ${v.hn} · ${v.vn}: ${result}`);
    test.info().annotations.push({ type: 'ปิด Visit', description: `${key} HN ${v.hn} · ${v.vn}: ${result}` });
  }
  expect(failed, 'ปิด Visit ไม่สำเร็จ').toEqual([]);
});
