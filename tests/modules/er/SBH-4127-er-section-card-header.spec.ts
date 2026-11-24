import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow, type EvidenceMark } from '../../../helpers/functions/evidence';
import { finishVideo, restartVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-4127 [ER] [ Form ] หัว section ใน ER Triage / Physician Note สีขาวและชื่อไม่ตรงกับชื่อฟอร์มใน preset — Dev-X
// (ผู้ใช้สั่ง 14 พ.ย. 2026 "ทดสอบการ์ด SBH-4127 บน Dev-X … สร้างคนไข้ตามที่ต้องใช้งานได้เลย ลงผล + ปรับสถานะ")
// EXE SBH-4181 → HPY SBH-4182 (TC 001–010) · EDG SBH-4183 (TC 011)
// หน้าจอ Dev-X 14 พ.ย. (deploy 09:56 · ErTriageForm-bpdhFVvl.js · RetainedRegisteredCustomForm-UpexjMMl.js):
//   หัว section ทุกตัวเป็น .ant-collapse-header — การ์ดของ layout = [class*=_groupCard_] · section ฟอร์ม = [class*=_layoutOccurrence_] (MEWS)
//   การ์ดฟอร์มเดียวใช้ชื่อฟอร์มจาก preset (ER snakebite screening · ER animal bite screening · Vital signs general · ER trauma primary survey)
//   กลุ่มคงชื่อ i18n (การจำแนกผู้ป่วย · ER Arrival · Physical examination) · กล่อง RTS = er-rts-card (ไม่ใช่ collapse — นอกรายการในการ์ด เก็บเป็นข้อสังเกต)
// 1 เทส = 1 ผู้ป่วย (R9) · ผู้ป่วย AUTO ใหม่ (R10) · คลิป 1 ไฟล์ต่อ TC (R61) · TC ไม่ผ่านไม่หยุดเทส (soft)
//   A  @SBH-4127-A  ผู้ป่วย ER A (ยังไม่คัดกรอง) · หน้าต่าง Nurse: TC-001–005 (เลือก Trauma + ติ๊กงูกัด / สัตว์กัด · ไม่บันทึก)
//   B  @SBH-4127-B  ผู้ป่วย ER B (คัดกรอง Trauma) · หน้าต่าง Doctor: TC-006–009 ดูอย่างเดียว → TC-011 กดหัว ER trauma primary survey เปิด / หุบ
//   C  @SBH-4127-C  ผู้ป่วย ER C (คัดกรอง Non-Trauma) · หน้าต่าง Doctor: TC-010
// ทำต่อ: SBH4127_<A|B|C>=HN,VN,EN = ใช้ผู้ป่วยเดิม · SBH4127_KEEP=1 = ไม่ปิด Visit ท้ายเทส · SBH4127_ONLY=TC-006,TC-011 = เล่นเฉพาะ TC
// รัน: npx playwright test --headed --grep "@SBH-4127-A( |$)"

const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ISSUE: Record<number, string> = { 1: 'SBH-4184', 2: 'SBH-4185', 3: 'SBH-4186', 4: 'SBH-4187', 5: 'SBH-4188', 6: 'SBH-4189', 7: 'SBH-4190', 8: 'SBH-4191', 9: 'SBH-4192', 10: 'SBH-4193', 11: 'SBH-4194' };
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const TC = (n: number) => `${tcId(n)} (${ISSUE[n]})`;
const meta = (key: string, ...tcs: number[]) => ({ tag: ['@SBH-4127', `@SBH-4127-${key}`, ...tcs.map((n) => `@${ISSUE[n]}`)], annotation: [linear('SBH-4127'), ...tcs.map((n) => linear(ISSUE[n]))] });
const only = () => process.env.SBH4127_ONLY?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const runs = (n: number) => !only() || only()!.includes(tcId(n));
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (Expected ${r.values[0]})`);

// ชื่อหัวที่คาด (ชื่อฟอร์มใน preset) + ชื่อเดิม (i18n ก่อนแก้) ไว้หาหัวเมื่อยังเป็นชื่อเดิม
const SEC = {
  classification: { name: 'การจำแนกผู้ป่วย', old: [] as string[] },
  arrival: { name: 'ER Arrival', old: [] as string[] },
  snake: { name: 'ER snakebite screening', old: ['คัดกรองผู้ป่วยถูกงูกัด', 'Snakebite screening'] },
  animal: { name: 'ER animal bite screening', old: ['คัดกรองผู้ป่วยถูกสัตว์กัด', 'Animal bite screening'] },
  vitals: { name: 'Vital signs general', old: ['Vital signs'] },
  tps: { name: 'ER trauma primary survey', old: ['Trauma Primary Survey'] },
  pe: { name: 'Physical examination', old: [] as string[] },
  mews: { name: 'MEWS', old: [] as string[] },
};
type Sec = (typeof SEC)[keyof typeof SEC];

// state แยกระบบ (Dev-X / SBH Prod — ผู้ใช้อนุญาตบน Prod 14 พ.ย. 2026 "สร้าง 3 ราย แล้วปิด Visit")
const STATE_FILE = path.resolve(`.cache/4127/state-${SYSTEM}.json`);
const readState = (): Record<string, ErVisit> => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
function remember(key: string, v: ErVisit) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ ...readState(), [key]: v }, null, 2));
}
function reuse(key: string): ErVisit | null {
  const env = process.env[`SBH4127_${key}`]?.split(',');
  return env?.length === 3 ? { hn: env[0], vn: env[1], en: env[2] } : null;
}

// ------------------------------------------------------------------------------------------------
// ชื่อฟอร์มใน preset: เก็บ formName จาก API ที่หน้าเว็บโหลด (clinical-form-presets/available · clinical-form-groups/<id>)
const presetNames = new WeakMap<Page, Set<string>>();
const presetIds = new Set<string>();
function trackPresetNames(page: Page) {
  const names = new Set<string>();
  presetNames.set(page, names);
  // ระดับ context (รวมคำขอที่ผ่าน service worker — run 1: ดักที่ page แล้วได้ 0 ชื่อ)
  page.context().on('response', async (r) => {
    // ฟอร์มของ preset ที่หน้าจอใช้ = clinical-form-template-versions/available?…presetId=<id> (+ component-context?…presetId=)
    const preset = r.url().match(/\/cortex-api\/clinical-form-template-versions\/[^?]*\?[^#]*presetId=(\d+)/);
    if (r.request().method() !== 'GET' || !preset || /scope=add/.test(r.url())) return;
    const text = await r.text().catch(() => '');
    for (const m of text.matchAll(/"formName":"([^"]+)"/g)) names.add(m[1]);
    presetIds.add(preset[1]);
  });
}

/** หน้าต่างบัญชีที่ 2 (context แยก · อัดวิดีโอ video-<Role>.webm) */
async function openAs(browser: Browser, role: 'Nurse' | 'Doctor'): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(role), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const page = await context.newPage();
  presetIds.clear();
  trackPresetNames(page);
  await page.goto('/cortex/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await trackVideo(page, role);
  return page;
}

/** ER Dashboard (โหลดช้า → ลองซ้ำ) → กด Patient Card → หน้าผู้ป่วย · ไม่เห็นการ์ดใน 60 วิ → เปิดด้วย URL + จด */
async function openFromBoard(page: Page, visit: ErVisit, say: (t: string, d: string) => void) {
  for (let i = 1; ; i++) {
    try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; await page.waitForTimeout(5_000); }
  }
  const target = page.getByRole('main').getByText(`HN: ${visit.hn}`, { exact: true }).first();
  if (await target.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false)) {
    await target.scrollIntoViewIfNeeded();
    await markEvidence(clicked(target, 'Patient Card'));
    await snapEvidence(page, `ก่อนกด — Patient Card ${visit.hn}`);
    await clearEvidenceMarks(page);
    await target.click();
    await expect(page.getByRole('main').getByText(`HN ${visit.hn}`, { exact: true }).first(), 'ต้องเปิดหน้าผู้ป่วย').toBeVisible({ timeout: 90_000 });
  } else {
    say('หมายเหตุ', `ไม่เห็นการ์ด HN ${visit.hn} บน ER Dashboard ใน 60 วิ → เปิดหน้าผู้ป่วยด้วย URL`);
    await gotoVisit(page, visit);
  }
}

// ------------------------------------------------------------------------------------------------
// หัว section
const headers = (scope: Locator) => scope.locator('.ant-collapse-header');
const headerExact = (scope: Locator, title: string) => headers(scope).filter({ has: scope.page().getByText(title, { exact: true }) }).first();
/** หาหัวด้วยชื่อใหม่ก่อน ไม่เจอค่อยหาชื่อเดิม → { h, text } (ไม่เจอ = h ของชื่อใหม่ + text '(ไม่พบ)') */
async function findHeader(scope: Locator, sec: Sec): Promise<{ h: Locator; text: string }> {
  for (const name of [sec.name, ...sec.old]) {
    const h = headerExact(scope, name);
    if (await h.isVisible().catch(() => false)) return { h, text: name };
  }
  return { h: headerExact(scope, sec.name), text: '(ไม่พบ)' };
}
type HeaderStyle = { text: string; bg: string; border: string; fontSize: string; fontWeight: string; open: boolean; kind: string };
async function styleOf(h: Locator): Promise<HeaderStyle> {
  return h.evaluate((el) => {
    const he = el as HTMLElement;
    const cs = getComputedStyle(he);
    // element ที่ถือข้อความหัว (h4 ของการ์ดกลุ่ม / span title ของ section ฟอร์ม)
    let t: HTMLElement = he;
    const walker = document.createTreeWalker(he, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent?.trim()) { t = n.parentElement as HTMLElement; break; }
    const ts = getComputedStyle(t);
    const item = he.closest('.ant-collapse-item');
    const own = (he.closest('.ant-collapse') as HTMLElement | null)?.className ?? '';
    const kind = /_groupCard_/.test(own) ? 'การ์ด layout' : /_layoutOccurrence_|_sectionCollapse_/.test(own) ? 'section ฟอร์ม' : 'อื่น';
    return {
      text: (he.innerText || '').replace(/\s+/g, ' ').trim(),
      bg: cs.backgroundColor,
      border: cs.borderBottomStyle === 'none' || cs.borderBottomWidth === '0px' ? 'ไม่มี' : `${cs.borderBottomWidth} ${cs.borderBottomStyle} ${cs.borderBottomColor}`,
      fontSize: ts.fontSize, fontWeight: ts.fontWeight,
      open: !!item?.classList.contains('ant-collapse-item-active'),
      kind,
    };
  });
}
const WHITE = /^(rgba\(0, 0, 0, 0\)|transparent|rgb\(255, 255, 255\)|rgba\(255, 255, 255)/;
// font วัดจาก element ที่ถือตัวอักษรหัวจริง (MEWS = <strong> ใน ant-typography · การ์ด layout = <h4>)
const look = (s: HeaderStyle) => `${s.bg} · ตัวอักษร ${s.fontSize} / ${s.fontWeight}`;
/** แถวเทียบ: หัว section กับ MEWS (พื้นเทาเดียวกัน · น้ำหนัก font เดียวกัน)
 *  ขนาดตัวอักษรไม่เทียบ — BA ยืนยัน 16 พ.ย. 2026 หัวการ์ด layout 14px ต่างจาก MEWS 13px ได้ (decisions R230) · ยังแสดงค่าในตาราง */
const wantLook = (mews: HeaderStyle) => `เทาเหมือน MEWS (${mews.bg} · น้ำหนัก ${mews.fontWeight} · ขนาด 13px / 14px ได้)`;
function styleRow(label: string, s: HeaderStyle | null, mews: HeaderStyle): CompareRow {
  if (!s) return { label, values: [wantLook(mews), '(ไม่พบหัว)'], same: false };
  const same = s.bg === mews.bg && !WHITE.test(s.bg) && s.fontWeight === mews.fontWeight;
  return { label: `${label} → "${s.text}"`, values: [wantLook(mews), `${WHITE.test(s.bg) ? 'ขาว ' : ''}${look(s)}`], same };
}

/** ตีกรอบเฉพาะตัวที่อยู่ในจอ (หัวที่อยู่นอกจอไม่ตีกรอบ — ภาพอื่นจะเห็น) · ตัวแรกเลื่อนมากลางจอ */
async function markInView(first: EvidenceMark, ...rest: EvidenceMark[]) {
  await first.target.first().evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await first.target.page().waitForTimeout(800);
  const keep: EvidenceMark[] = [first];
  for (const m of rest) if (await m.target.first().evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 60 && r.bottom <= window.innerHeight - 10 && r.height > 0; }).catch(() => false)) keep.push(m);
  await markEvidence(...keep);
}
const plain = (target: Locator): EvidenceMark => ({ target });
/** ข้อความหัว (ant-collapse-title) — กรอบไม่แตะขอบล่างของหัว (เส้นใต้หัว) */
const titleOf = (h: Locator) => h.locator('.ant-collapse-title').first();
/** การ์ดที่ครอบหัว (กล่อง .ant-collapse ชั้นนอก) */
const cardOf = (h: Locator) => h.locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " ant-collapse ")][1]');

/** ตรวจหัวการ์ดฟอร์มเดียว: ชื่อตาม preset + ไม่มีหัวซ้อน 2 ชั้น */
async function singleFormRows(page: Page, scope: Locator, sec: Sec): Promise<{ rows: CompareRow[]; h: Locator; card: Locator }> {
  const { h, text } = await findHeader(scope, sec);
  const card = cardOf(h);
  const names = presetNames.get(page) ?? new Set<string>();
  const inPreset = names.has(text);
  // หัวทั้งหมดในการ์ดที่มองเห็น + ข้อความหัวชื่อเดียวกันที่มองเห็น (รวม shadow DOM ของฟอร์ม)
  const innerHeaders = await card.locator('.ant-collapse-header').evaluateAll((els) => els.filter((e) => (e as HTMLElement).getBoundingClientRect().height > 0).map((e) => ((e as HTMLElement).innerText || '').replace(/\s+/g, ' ').trim()));
  const sameName = await card.getByText(text, { exact: true }).evaluateAll((els) => els.filter((e) => (e as HTMLElement).getBoundingClientRect().height > 0).length).catch(() => 0);
  const oldNames = sec.old.join(' / ');
  const rows: CompareRow[] = [
    { label: 'ชื่อหัว section', values: [`ชื่อฟอร์มใน preset (${sec.name})`, text], same: text === sec.name },
    { label: `ชื่อนี้เป็นฟอร์มใน preset (ID ${[...presetIds].join(', ') || '-'} · formName จาก API)`, values: ['มี', inPreset ? `มี ("${text}")` : `ไม่พบ (preset มี ${names.size} ฟอร์ม)`], same: inPreset },
    { label: 'ไม่ใช้ชื่อเดิม', values: [`ไม่ใช่ ${oldNames}`, text], same: !sec.old.includes(text) },
    { label: 'หัวในการ์ดที่มองเห็น', values: ['1 ชั้น (ไม่ซ้อนหัวฟอร์ม)', `${innerHeaders.length} หัว: ${innerHeaders.join(' | ').slice(0, 70)}`], same: innerHeaders.length === 1 },
    { label: `ข้อความ "${text}" ที่มองเห็นในการ์ด`, values: ['1 ที่ (หัวการ์ด)', `${sameName} ที่`], same: sameName === 1 },
  ];
  return { rows, h, card };
}

// ------------------------------------------------------------------------------------------------
// ขั้นเตรียม (หน้าหลัก Super_User)
async function pickZone(page: Page, zone: string) {
  const button = erTriagePanel(page).locator('[class*="er-triage-zone-options"] button').filter({ hasText: new RegExp(`^\\s*${zone}`) }).last();
  await button.scrollIntoViewIfNeeded();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await expect(button, `ต้องเลือกโซน ${zone} ได้`).toHaveAttribute('aria-pressed', 'true');
}

/** ผู้ป่วย AUTO ใหม่ + Visit ER (+ คัดกรอง Trauma / Non-Trauma เมื่อ triage ไม่ใช่ null) */
async function prepareEr(page: Page, key: 'A' | 'B' | 'C', triage: 'trauma' | 'non-trauma' | null, say: (t: string, d: string) => void): Promise<ErVisit> {
  const old = reuse(key);
  if (old) {
    say(`ผู้ป่วย ER ${key}`, `ใช้รายเดิม HN ${old.hn} · ${old.vn} · ${old.en}`);
    return old;
  }
  const what = triage ? `คัดกรอง ${triage === 'trauma' ? 'Trauma ESI 3' : 'Non-Trauma ESI 4'} / Urgency` : 'ยังไม่คัดกรอง';
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ER ${key} AUTO ใหม่ + ${what}`, async () => {
    for (let i = 1; ; i++) {
      try { await gotoErDashboard(page); break; } catch (e) { if (i >= 3) throw e; await page.waitForTimeout(5_000); }
    }
    const patient = newTestPatient(`Hd${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    remember(key, visit);
    say(`ผู้ป่วย ER ${key}`, `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · ${visit.vn} · ${visit.en} · ${what} · ใช้ซ้ำ: SBH4127_${key}=${visit.hn},${visit.vn},${visit.en}`);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    if (!triage) {
      // ออกจากฟอร์มคัดกรองของหน้าหลัก (กันร่างชนกับหน้าต่าง Nurse)
      await gotoErDashboard(page).catch(() => undefined);
      return visit;
    }
    const panel = erTriagePanel(page);
    await expect(panel.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first()).toBeVisible({ timeout: 90_000 });
    if (triage === 'trauma') await panel.getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first().getByText('Trauma', { exact: true }).click();
    await fillErTriageForm(page, { level: triage === 'trauma' ? 3 : 4, vitals: VITALS_NORMAL, chiefComplaint: true });
    await pickZone(page, 'Urgency');
    const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 150_000);
    await saveErTriageForm(page, `บันทึกคัดกรอง ${visit.en}`);
    await expectOk(await zoned, `ส่ง ${visit.en} เข้าโซน Urgency`);
    await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ').catch(() => undefined);
    return visit;
  });
}

async function closeAll(page: Page, visits: ErVisit[]) {
  if (process.env.SBH4127_KEEP) {
    for (const v of visits) console.log(`    หลังเทส: ไม่ปิด Visit (KEEP) HN ${v.hn} · ${v.vn} · ${v.en}`);
    return;
  }
  for (const v of visits) {
    await startClip(page, 'cleanup').catch(() => undefined);
    const result = await closeVisitAtCashier(page, v.hn, v.vn).then(
      (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
      (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
    );
    test.info().annotations.push({ type: 'หลังเทส', description: `HN ${v.hn} · ${v.vn} · ${v.en}: ${result}` });
    console.log(`    หลังเทส: HN ${v.hn} · ${v.vn} · ${v.en}: ${result}`);
  }
}

async function closeWindows(windows: Page[]) {
  for (const w of windows) {
    await hideCompareTable(w).catch(() => undefined);
    await finishVideo(w).catch(() => undefined);
    await w.context().close().catch(() => undefined);
  }
}

/** แผงฟอร์มแพทย์ + รอโหลดครบ (หัว MEWS + Physical examination ขึ้น · ฟอร์มย่อยโหลดตามหลัง) — ไม่คลิกในฟอร์ม */
async function waitPhysicianNote(doc: Page) {
  const pn = physicianNotePanel(doc);
  await expect(pn.getByRole('heading', { name: 'ER Physician Note', exact: true }), 'แผงขวาต้องมีหัว ER Physician Note').toBeVisible({ timeout: 120_000 });
  await expect(headerExact(pn, 'MEWS'), 'ฟอร์มแพทย์ต้องโหลดส่วน MEWS').toBeVisible({ timeout: 150_000 });
  await expect(headerExact(pn, 'Physical examination'), 'ฟอร์มแพทย์ต้องโหลดส่วน Physical examination').toBeVisible({ timeout: 150_000 });
  await expect(pn.getByText('ไม่สามารถแสดงฟอร์มได้'), 'ฟอร์มย่อยต้องแสดงได้').toHaveCount(0, { timeout: 30_000 });
  await doc.waitForTimeout(3_000);
  return pn;
}

/** หัว collapse ทุกตัวที่มองเห็นในแผง → แถวเทียบกับ MEWS */
async function allHeaderRows(scope: Locator, mews: HeaderStyle): Promise<CompareRow[]> {
  const rows: CompareRow[] = [];
  const all = headers(scope);
  for (let i = 0; i < (await all.count()); i++) {
    const h = all.nth(i);
    if (!(await h.isVisible().catch(() => false))) continue;
    const s = await styleOf(h);
    if (s.text === 'MEWS') continue;
    rows.push(styleRow(s.kind, s, mews));
  }
  return rows;
}

/** กล่อง RTS (การ์ดบั๊ก SBH-4230) — Retest 16 พ.ย. 2026 Dev-X: ตัวแก้ทำ RTS เป็นหัว collapse "Revised Trauma Score (RTS)" แบบ MEWS
 *  (er-rts-card เหลือเป็นกล่องด้านใน GCS / SBP / RR) → อ่านหัว collapse ก่อนด้วย styleOf · ไม่เจอค่อยอ่านแบบเดิม (`_title_` ใน er-rts-card)
 *  เทียบกับหัว MEWS — ต้องไม่ขาว · สีพื้น + น้ำหนัก font เท่าหัว MEWS */
const RTS_TITLE = 'Revised Trauma Score (RTS)';
async function rtsNote(scope: Locator): Promise<{ box: Locator; text: string; bg: string; style?: HeaderStyle } | null> {
  const h = headerExact(scope, RTS_TITLE);
  if (await h.isVisible().catch(() => false)) {
    const style = await styleOf(h);
    return { box: h, text: `หัว collapse "${style.text}" ${look(style)}`, bg: style.bg, style };
  }
  const box = scope.locator('[data-testid="er-rts-card"]').first();
  if (!(await box.count())) return null;
  const s = await box.evaluate((el) => {
    const bgOf = (e: Element | null) => (e ? getComputedStyle(e as HTMLElement).backgroundColor : '-');
    const clear = (c: string) => /^(rgba\(0, 0, 0, 0\)|transparent|rgb\(255, 255, 255\)|rgba\(255, 255, 255)/.test(c);
    const title = el.querySelector('[class*="_title_"]') as HTMLElement | null;
    const cands = [title, el.querySelector('.ant-collapse-header'), el.querySelector('[class*="_header_"]'), el.firstElementChild, title?.parentElement ?? null].filter(Boolean) as HTMLElement[];
    const head = cands.find((c) => !clear(bgOf(c))) ?? title ?? (el.firstElementChild as HTMLElement | null);
    const bg = bgOf(head);
    const cs = head ? getComputedStyle(head) : null;
    return { bg, text: `หัว "${(title ?? head)?.innerText?.split('\n')[0] ?? ''}" พื้นแถบหัว ${bg} · พื้นกล่อง ${bgOf(el)} · ${cs ? cs.fontSize + ' / ' + cs.fontWeight : ''}` };
  });
  return { box, text: s.text, bg: s.bg };
}
/** แถวเทียบ RTS กับ MEWS (SBH-4230) */
function rtsRow(rts: { bg: string; text: string; style?: HeaderStyle }, mews: HeaderStyle | null): CompareRow {
  const label = 'หัวกล่อง RTS — SBH-4230';
  if (rts.style && mews?.bg) return styleRow(label, rts.style, mews);
  const mewsBg = mews?.bg || null;
  const same = !WHITE.test(rts.bg) && (!mewsBg || rts.bg === mewsBg);
  return { label, values: [`พื้นเทาเหมือน MEWS (${mewsBg ?? '-'})`, `${WHITE.test(rts.bg) ? 'ขาว ' : ''}${rts.text}`], same };
}

test.describe(`SBH-4127 หัว section ER Triage / Physician Note สไตล์เดียวกับ MEWS + ชื่อฟอร์มตาม preset (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 1_800_000 });

  // ================================================================================================
  test('A: TC-001–005 หัว section ในฟอร์มคัดกรอง ER (ผู้ป่วย ER A ยังไม่คัดกรอง · Nurse)', meta('A', 1, 2, 3, 4, 5), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'A', null, note);
      if (!reuse('A')) made.push(visit);
      const nurse = await openAs(browser, 'Nurse');
      windows.push(nurse);
      const n = makeRunner(nurse);
      const panel = () => erTriagePanel(nurse);
      const typeGroup = () => panel().getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first();
      const special = (name: string) => panel().getByRole('checkbox', { name }).first();
      let mews: HeaderStyle | null = null;

      // ─── TC-001 (ขั้น 1–2 ใช้ร่วม TC-002 / 003)
      await startClip(nurse, tcId(1));
      await n.soft(`${TC(1)} ขั้น 1 พยาบาล ห้องฉุกเฉิน > กด Patient Card ผู้ป่วย ER A (ยังไม่คัดกรอง · HN ${visit.hn}) > ฟอร์มคัดกรอง ER`, async () => {
        await openFromBoard(nurse, visit, n.note);
        if (!(await typeGroup().isVisible().catch(() => false))) {
          const tab = nurse.getByRole('main').getByText('คัดกรอง ER', { exact: true }).first();
          if (await tab.isVisible().catch(() => false)) await tab.click();
        }
        await expect(typeGroup(), 'ฟอร์มคัดกรอง ER ต้องโหลดเสร็จ').toBeVisible({ timeout: 120_000 });
        await expect(headerExact(panel(), 'MEWS'), 'ส่วน MEWS ต้องโหลด').toBeVisible({ timeout: 120_000 });
        await nurse.waitForTimeout(2_000);
        await markEvidence(expected(nurse.getByRole('main').getByText('คัดกรอง ER', { exact: true }).first(), 'ฟอร์มคัดกรอง ER'));
      });
      await n.soft(`${TC(1)} ขั้น 2 เลือกประเภท Trauma > ติ๊กคัดกรองพิเศษ ถูกงูกัด และ ถูกสัตว์กัด`, async () => {
        const trauma = typeGroup().getByText('Trauma', { exact: true });
        await markInView(clicked(trauma, 'Trauma'));
        await snapEvidence(nurse, 'ก่อนกด — Trauma');
        await clearEvidenceMarks(nurse);
        await trauma.click();
        for (const name of ['คัดกรองผู้ป่วยถูกงูกัด', 'คัดกรองผู้ป่วยถูกสัตว์กัด']) {
          await expect(special(name), `ต้องมี checkbox ${name}`).toBeVisible({ timeout: 30_000 });
          if (!(await special(name).isChecked())) await special(name).check();
          await expect(special(name)).toBeChecked();
        }
        await expect(headerExact(panel(), SEC.snake.name).or(headerExact(panel(), SEC.snake.old[0])), 'ติ๊กแล้วต้องมี section งูกัด').toBeVisible({ timeout: 60_000 });
        await expect(headerExact(panel(), SEC.animal.name).or(headerExact(panel(), SEC.animal.old[0])), 'ติ๊กแล้วต้องมี section สัตว์กัด').toBeVisible({ timeout: 60_000 });
        await nurse.waitForTimeout(2_000);
        await markInView(filled(special('คัดกรองผู้ป่วยถูกสัตว์กัด').locator('xpath=ancestor::label[1]'), 'ติ๊ก'), filled(special('คัดกรองผู้ป่วยถูกงูกัด').locator('xpath=ancestor::label[1]')), clicked(trauma));
      });
      const triageSecs = [['การจำแนกผู้ป่วย', SEC.classification], ['ER Arrival', SEC.arrival], ['งูกัด', SEC.snake], ['สัตว์กัด', SEC.animal], ['Vital signs', SEC.vitals]] as const;
      await n.soft(`${TC(1)} ขั้น 3-4 หัว 5 section พื้นเทา font เท่า MEWS`, async () => {
        const mh = headerExact(panel(), 'MEWS');
        mews = await styleOf(mh);
        const found = await Promise.all(triageSecs.map(async ([label, sec]) => ({ label, ...(await findHeader(panel(), sec)) })));
        const rows: CompareRow[] = [{ label: 'MEWS (ต้นแบบ)', values: ['พื้นเทา · font ต้นแบบ', look(mews)], same: !WHITE.test(mews.bg) }];
        for (const f of found) rows.push(styleRow(f.label, (await f.h.isVisible().catch(() => false)) ? await styleOf(f.h) : null, mews));
        n.note(`${TC(1)} หัว section`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
        // ภาพ 1: ส่วนบนของฟอร์ม (การจำแนก / สัตว์กัด / งูกัด / ER Arrival + MEWS ฝั่งขวา)
        await markInView(expected(found[0].h, 'หัวเทา เท่า MEWS'), plain(found[3].h), plain(found[2].h), plain(found[1].h), expected(mh, 'MEWS ต้นแบบ'));
        await snapEvidence(nurse, 'TC-001 หัว section ส่วนบน');
        await clearEvidenceMarks(nurse);
        // ภาพ 2: Vital signs
        await markInView(expected(found[4].h, 'หัวเทา เท่า MEWS'), plain(found[1].h));
        await snapEvidence(nurse, 'TC-001 หัว Vital signs');
        await clearEvidenceMarks(nurse);
        await panel().evaluate((el) => el.querySelector('.ant-collapse-header')?.scrollIntoView({ block: 'start' }));
        await showCompareTable(nurse, `${ISSUE[1]} ${tcId(1)} หัว section ฟอร์มคัดกรอง เทียบ MEWS`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '820px' });
        expect(bad(rows), 'Expected: หัวทั้ง 5 section พื้นเทา น้ำหนัก font เท่า MEWS (ขนาด 14px / 13px ได้ — R230)').toEqual([]);
      });
      await hideCompareTable(nurse);

      // ─── TC-002 / 003 / 004 ชื่อฟอร์มตาม preset
      const single = [[2, 'งูกัด', SEC.snake], [3, 'สัตว์กัด', SEC.animal], [4, 'Vital signs', SEC.vitals]] as const;
      for (const [no, label, sec] of single) {
        if (!runs(no)) continue;
        await startClip(nurse, tcId(no));
        await n.soft(`${TC(no)} หัว ${label} ชื่อฟอร์มตาม preset ไม่ซ้อน`, async () => {
          const { rows, h, card } = await singleFormRows(nurse, panel(), sec);
          n.note(`${TC(no)} ผล`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
          await markInView(expected(h, `ชื่อฟอร์มใน preset`), plain(card));
          await snapEvidence(nurse, `${tcId(no)} หัว ${label}`);
          await clearEvidenceMarks(nurse);
          await h.evaluate((el) => el.scrollIntoView({ block: 'start' }));
          await nurse.waitForTimeout(500);
          await showCompareTable(nurse, `${ISSUE[no]} ${tcId(no)} หัว section ${label}`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '820px' });
          await markEvidence(expected(h, 'ชื่อฟอร์มใน preset'));
          expect(bad(rows), `Expected: หัว section ${label} ใช้ชื่อฟอร์มใน preset ไม่มีหัวซ้อน`).toEqual([]);
        });
        await hideCompareTable(nurse);
        await clearEvidenceMarks(nurse);
      }

      // ─── TC-005 กลุ่มคงชื่อเดิม
      if (runs(5)) {
        await startClip(nurse, tcId(5));
        await n.soft(`${TC(5)} การจำแนกผู้ป่วย / ER Arrival คงชื่อกลุ่มเดิม`, async () => {
          const cls = headerExact(panel(), SEC.classification.name);
          const arr = headerExact(panel(), SEC.arrival.name);
          const clsCard = cardOf(cls);
          const arrCard = cardOf(arr);
          const has = async (card: Locator, text: string | RegExp) => ((await card.getByText(text).filter({ visible: true }).first().isVisible().catch(() => false)) ? 'มี' : 'ไม่มี');
          const items: [string, Locator, string | RegExp][] = [
            ['การจำแนกผู้ป่วย: Suspect Fast Track Type', clsCard, 'Suspect Fast Track Type'],
            ['การจำแนกผู้ป่วย: ประเภทฉุกเฉิน', clsCard, /ประเภทฉุกเฉิน/],
            ['การจำแนกผู้ป่วย: คัดกรองพิเศษ (งูกัด / สัตว์กัด)', clsCard, /คัดกรองพิเศษ/],
            ['ER Arrival: วิธีการมาถึง', arrCard, 'วิธีการมาถึง'],
            ['ER Arrival: ผู้นำส่ง', arrCard, 'ผู้นำส่ง'],
          ];
          const rows: CompareRow[] = [
            { label: 'หัวกลุ่มที่ 1', values: ['การจำแนกผู้ป่วย', (await cls.isVisible().catch(() => false)) ? (await styleOf(cls)).text : '(ไม่พบ)'], same: await cls.isVisible().catch(() => false) },
            { label: 'หัวกลุ่มที่ 2', values: ['ER Arrival', (await arr.isVisible().catch(() => false)) ? (await styleOf(arr)).text : '(ไม่พบ)'], same: await arr.isVisible().catch(() => false) },
          ];
          for (const [label, card, text] of items) { const v = await has(card, text); rows.push({ label, values: ['มี', v], same: v === 'มี' }); }
          n.note(`${TC(5)} ผล`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
          await markInView(expected(cls, 'ชื่อกลุ่มเดิม'), plain(clsCard), expected(arr, 'ชื่อกลุ่มเดิม'));
          await snapEvidence(nurse, 'TC-005 การจำแนกผู้ป่วย');
          await clearEvidenceMarks(nurse);
          await markInView(expected(arr, 'ชื่อกลุ่มเดิม'), plain(arrCard));
          await snapEvidence(nurse, 'TC-005 ER Arrival');
          await clearEvidenceMarks(nurse);
          await cls.evaluate((el) => el.scrollIntoView({ block: 'start' }));
          await showCompareTable(nurse, `${ISSUE[5]} ${tcId(5)} กลุ่มคงชื่อเดิม`, ['Expected', 'หน้าจอ'], rows, { side: 'right', width: '760px' });
          expect(bad(rows), 'Expected: หัวกลุ่มคงชื่อเดิม รายการด้านในครบ').toEqual([]);
        });
        await hideCompareTable(nurse);
      }

      // ข้อสังเกต: กล่อง RTS ในฟอร์มคัดกรอง (นอกรายการในการ์ด)
      const rts = await rtsNote(panel());
      if (rts) {
        await startClip(nurse, 'RTS-triage');
        await n.soft('SBH-4230 กล่อง Revised Trauma Score (RTS) ในฟอร์มคัดกรอง หัวพื้นเทาเหมือน MEWS', async () => {
          n.note('RTS ฟอร์มคัดกรอง', rts.text);
          const row = rtsRow(rts, mews);
          await markInView({ target: rts.box, label: 'Expected', note: 'หัว RTS พื้นเทาเหมือน MEWS' }, plain(headerExact(panel(), 'MEWS')));
          await showCompareTable(nurse, 'SBH-4230 หัวกล่อง RTS ฟอร์มคัดกรอง เทียบ MEWS', ['Expected', 'หน้าจอ'], [row], { side: 'left', width: '900px' });
          expect(row.same, `Expected: หัวกล่อง RTS พื้นเทาเหมือน MEWS · จริง: ${rts.text}`).toBe(true);
        });
        await hideCompareTable(nurse);
      }
      await startClip(nurse, 'after');
      n.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  test('B: TC-006–009 · 011 หัว section ใน ER Physician Note โหมด Trauma (ผู้ป่วย ER B · Doctor)', meta('B', 6, 7, 8, 9, 11), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'B', 'trauma', note);
      if (!reuse('B')) made.push(visit);
      const doc = await openAs(browser, 'Doctor');
      windows.push(doc);
      const d = makeRunner(doc);
      const pn = () => physicianNotePanel(doc);
      let mews: HeaderStyle = { text: 'MEWS', bg: '', border: '', fontSize: '', fontWeight: '', open: true, kind: '' };

      // ─── TC-006 (ขั้น 1–2 ใช้ร่วม TC-007–009 / 011)
      await startClip(doc, tcId(6));
      await d.soft(`${TC(6)} ขั้น 1-2 แพทย์ ห้องฉุกเฉิน > กด Patient Card ผู้ป่วย ER B (คัดกรอง Trauma · HN ${visit.hn}) > รอ ER Physician Note โหลดครบ`, async () => {
        await openFromBoard(doc, visit, d.note);
        await waitPhysicianNote(doc);
        mews = await styleOf(headerExact(pn(), 'MEWS'));
        await markEvidence(expected(pn().getByRole('heading', { name: 'ER Physician Note', exact: true }), 'ER Physician Note (Trauma)'));
      });
      if (runs(6)) {
        await d.soft(`${TC(6)} ขั้น 3-4 หัวทุก section พื้นเทา font เท่า MEWS`, async () => {
          const mh = headerExact(pn(), 'MEWS');
          const named = await Promise.all([['การจำแนกผู้ป่วย', SEC.classification], ['Vital signs', SEC.vitals], ['Trauma Primary Survey', SEC.tps], ['Physical examination', SEC.pe]].map(async ([label, sec]) => ({ label: label as string, ...(await findHeader(pn(), sec as Sec)) })));
          const rows: CompareRow[] = [{ label: 'MEWS (ต้นแบบ)', values: ['พื้นเทา · font ต้นแบบ', look(mews)], same: !WHITE.test(mews.bg) }];
          for (const f of named) rows.push(styleRow(`4 section ตามการ์ด: ${f.label}`, (await f.h.isVisible().catch(() => false)) ? await styleOf(f.h) : null, mews));
          const others = (await allHeaderRows(pn(), mews)).filter((r) => !named.some((f) => r.label.endsWith(`"${f.text}"`)));
          rows.push(...others.map((r) => ({ ...r, label: r.label.replace(/^(การ์ด layout|section ฟอร์ม|อื่น)/, 'section อื่น ($1)') })));
          d.note(`${TC(6)} หัว section`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
          await markInView(expected(named[1].h, 'หัวเทา เท่า MEWS'));
          await snapEvidence(doc, 'TC-006 หัว Vital signs');
          await clearEvidenceMarks(doc);
          await markInView(expected(named[0].h, 'หัวเทา เท่า MEWS'), expected(mh, 'MEWS ต้นแบบ'));
          await snapEvidence(doc, 'TC-006 หัว การจำแนก + MEWS');
          await clearEvidenceMarks(doc);
          await markInView(expected(named[2].h, 'หัวเทา เท่า MEWS'), plain(named[3].h));
          await snapEvidence(doc, 'TC-006 หัว TPS + Physical exam');
          await clearEvidenceMarks(doc);
          await showCompareTable(doc, `${ISSUE[6]} ${tcId(6)} หัว section ฟอร์มแพทย์ Trauma เทียบ MEWS`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
          expect(bad(rows), 'Expected: หัวทุก section พื้นเทา น้ำหนัก font เท่า MEWS (ขนาด 14px / 13px ได้ — R230)').toEqual([]);
        });
        await hideCompareTable(doc);
      }

      // ─── TC-007 / 008 ชื่อฟอร์มตาม preset
      for (const [no, label, sec] of [[7, 'Vital signs', SEC.vitals], [8, 'Trauma Primary Survey', SEC.tps]] as const) {
        if (!runs(no)) continue;
        await startClip(doc, tcId(no));
        await d.soft(`${TC(no)} หัว ${label} ชื่อฟอร์มตาม preset ไม่ซ้อน`, async () => {
          const { rows, h, card } = await singleFormRows(doc, pn(), sec);
          d.note(`${TC(no)} ผล`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
          await markInView(expected(h, 'ชื่อฟอร์มใน preset'), plain(card));
          await snapEvidence(doc, `${tcId(no)} หัว ${label}`);
          await clearEvidenceMarks(doc);
          await showCompareTable(doc, `${ISSUE[no]} ${tcId(no)} หัว section ${label}`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
          await markInView(expected(h, 'ชื่อฟอร์มใน preset'));
          expect(bad(rows), `Expected: หัว section ${label} ใช้ชื่อฟอร์มใน preset ไม่มีหัวซ้อน`).toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }

      // ─── TC-009 กลุ่มคงชื่อเดิม
      if (runs(9)) {
        await startClip(doc, tcId(9));
        await d.soft(`${TC(9)} การจำแนกผู้ป่วย / Physical examination คงชื่อเดิม`, async () => {
          const cls = headerExact(pn(), SEC.classification.name);
          const pe = headerExact(pn(), SEC.pe.name);
          const clsCard = cardOf(cls);
          const peCard = cardOf(pe);
          const has = async (card: Locator, text: string | RegExp) => ((await card.getByText(text).filter({ visible: true }).first().isVisible().catch(() => false)) ? 'มี' : 'ไม่มี');
          const items: [string, Locator, string | RegExp][] = [
            ['การจำแนกผู้ป่วย: Suspect Fast Track Type', clsCard, 'Suspect Fast Track Type'],
            ['การจำแนกผู้ป่วย: ประเภทฉุกเฉิน', clsCard, /ประเภทฉุกเฉิน/],
            ['Physical examination: ER physical examination system', peCard, 'ER physical examination system'],
            ['Physical examination: ER compression test', peCard, 'ER compression test'],
          ];
          const rows: CompareRow[] = [
            { label: 'หัวกลุ่มที่ 1', values: ['การจำแนกผู้ป่วย', (await cls.isVisible().catch(() => false)) ? (await styleOf(cls)).text : '(ไม่พบ)'], same: await cls.isVisible().catch(() => false) },
            { label: 'หัวกลุ่มที่ 2', values: ['Physical examination', (await pe.isVisible().catch(() => false)) ? (await styleOf(pe)).text : '(ไม่พบ)'], same: await pe.isVisible().catch(() => false) },
          ];
          for (const [label, card, text] of items) { const v = await has(card, text); rows.push({ label, values: ['มี', v], same: v === 'มี' }); }
          d.note(`${TC(9)} ผล`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
          await markInView(expected(cls, 'ชื่อกลุ่มเดิม'), plain(clsCard));
          await snapEvidence(doc, 'TC-009 การจำแนกผู้ป่วย');
          await clearEvidenceMarks(doc);
          await pe.evaluate((el) => el.scrollIntoView({ block: 'start' }));
          await doc.waitForTimeout(600);
          await markEvidence(expected(pe, 'ชื่อกลุ่มเดิม'), plain(peCard.getByText('ER physical examination system', { exact: true }).first()), plain(peCard.getByText('ER compression test', { exact: true }).first()));
          await snapEvidence(doc, 'TC-009 Physical examination');
          await clearEvidenceMarks(doc);
          await showCompareTable(doc, `${ISSUE[9]} ${tcId(9)} กลุ่มคงชื่อเดิม`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
          await markEvidence(expected(pe, 'ชื่อกลุ่มเดิม'));
          expect(bad(rows), 'Expected: หัวกลุ่มคงชื่อเดิม รายการด้านในครบ').toEqual([]);
        });
        await hideCompareTable(doc);
        await clearEvidenceMarks(doc);
      }

      // ข้อสังเกต: กล่อง RTS ในฟอร์มแพทย์ (นอกรายการในการ์ด)
      const rts = await rtsNote(pn());
      if (rts) {
        await startClip(doc, 'RTS-physician');
        await d.soft('SBH-4230 กล่อง Revised Trauma Score (RTS) ในฟอร์มแพทย์ หัวพื้นเทาเหมือน MEWS', async () => {
          d.note('RTS ฟอร์มแพทย์', rts.text);
          const row = rtsRow(rts, mews);
          await markInView({ target: rts.box, label: 'Expected', note: 'หัว RTS พื้นเทาเหมือน MEWS' }, plain(headerExact(pn(), SEC.tps.name)));
          await showCompareTable(doc, 'SBH-4230 หัวกล่อง RTS ฟอร์มแพทย์ (Trauma) เทียบ MEWS', ['Expected', 'หน้าจอ'], [row], { side: 'left', width: '900px' });
          expect(row.same, `Expected: หัวกล่อง RTS พื้นเทาเหมือน MEWS · จริง: ${rts.text}`).toBe(true);
        });
        await hideCompareTable(doc);
      }

      // ─── TC-011 เส้นใต้หัว หุบ → เปิด → หุบ (กดหัว = แพทย์เริ่มการรักษา · ผู้ป่วย AUTO)
      if (runs(11)) {
        await startClip(doc, tcId(11));
        const { h } = await findHeader(pn(), SEC.tps);
        const states: { step: string; s: HeaderStyle }[] = [];
        let mewsOpen: HeaderStyle | null = null;
        const row = (step: string, wantOpen: boolean): CompareRow => {
          const s = states.find((x) => x.step === step)?.s;
          if (!s) return { label: step, values: ['-', '(ไม่ได้อ่าน)'], same: false };
          // MEWS อ่านใหม่ตอนขั้น 3 (run 2: อ่านตอนต้นเทสได้ 0.8px ช่วง animation) · เทียบชนิด + สีเส้น ความหนา > 0 (ไม่เทียบทศนิยมของ px)
          const mewsBorder = mewsOpen?.border ?? mews.border;
          const kindOf = (b: string) => b.replace(/^[\d.]+px\s*/, '');
          const ok = (wantOpen ? s.open && s.border !== 'ไม่มี' && kindOf(s.border) === kindOf(mewsBorder) : !s.open && s.border === 'ไม่มี') && s.bg === mews.bg && !WHITE.test(s.bg);
          return { label: step, values: [`${wantOpen ? `เปิด · เส้นใต้หัว ${mewsBorder} (เหมือน MEWS ตอนเปิด)` : 'หุบ · ไม่มีเส้นใต้หัว'} · พื้น ${mews.bg}`, `${s.open ? 'เปิด' : 'หุบ'} · เส้นใต้หัว ${s.border} · พื้น ${s.bg}`], same: ok };
        };
        await d.soft(`${TC(11)} ขั้น 2 section ER trauma primary survey หุบไว้ตั้งต้น — ไม่มีเส้นใต้หัว`, async () => {
          states.push({ step: 'ขั้น 2 หุบ (ตั้งต้น)', s: await styleOf(h) });
          await h.evaluate((el) => el.scrollIntoView({ block: 'center' }));
          await doc.waitForTimeout(600);
          await snapEvidence(doc, 'TC-011 ขั้น 2 หุบ ไม่มีกรอบ');
          await markEvidence(expected(titleOf(h), `หุบ · ไม่มีเส้นใต้หัว`));
          expect(row('ขั้น 2 หุบ (ตั้งต้น)', false).same, `Expected: หุบ ไม่มีเส้นใต้หัว · จริง: ${row('ขั้น 2 หุบ (ตั้งต้น)', false).values[1]}`).toBe(true);
        });
        await d.soft(`${TC(11)} ขั้น 3 กดหัว section ให้เปิด — มีเส้นใต้หัวเหมือน MEWS ตอนเปิด`, async () => {
          await h.evaluate((el) => el.scrollIntoView({ block: 'center' }));
          await markEvidence(clicked(h, 'กดหัว'));
          await snapEvidence(doc, 'ก่อนกด — หัว TPS (เปิด)');
          await clearEvidenceMarks(doc);
          await h.click();
          await expect.poll(async () => (await styleOf(h)).open, { message: 'กดแล้ว section ต้องเปิด', timeout: 15_000 }).toBe(true);
          await doc.waitForTimeout(1_500);
          states.push({ step: 'ขั้น 3 เปิด', s: await styleOf(h) });
          mewsOpen = await styleOf(headerExact(pn(), 'MEWS'));
          d.note(`${TC(11)} MEWS ตอนเปิด`, `เส้นใต้หัว ${mewsOpen.border} · พื้น ${mewsOpen.bg}`);
          // run 3: กรอบทั้งการ์ดที่เปิดแล้ว (สูงเกินจอ) ทำให้จอเลื่อนจนหัวหลุด · กรอบทั้งหัวทับเส้นใต้หัว (run 1)
          // → หัวไว้กลางจอ · ภาพไม่มีกรอบ (ใช้ทำภาพขยายเส้น) · กรอบเฉพาะข้อความหัว (ไม่แตะขอบล่างของหัว)
          await h.evaluate((el) => el.scrollIntoView({ block: 'center' }));
          await doc.waitForTimeout(800);
          await snapEvidence(doc, 'TC-011 ขั้น 3 เปิด ไม่มีกรอบ');
          await markEvidence(expected(titleOf(h), 'เปิด · มีเส้นใต้หัว'));
          expect(row('ขั้น 3 เปิด', true).same, `Expected: เปิด มีเส้นใต้หัวเหมือน MEWS · จริง: ${row('ขั้น 3 เปิด', true).values[1]}`).toBe(true);
        });
        await d.soft(`${TC(11)} ขั้น 4 กดหัว section อีกครั้งให้หุบ — เส้นใต้หัวหาย · พื้นเทาคงเดิม`, async () => {
          await markEvidence(clicked(h, 'กดหัว'));
          await snapEvidence(doc, 'ก่อนกด — หัว TPS (หุบ)');
          await clearEvidenceMarks(doc);
          await h.click();
          await expect.poll(async () => (await styleOf(h)).open, { message: 'กดแล้ว section ต้องหุบ', timeout: 15_000 }).toBe(false);
          await doc.waitForTimeout(1_500);
          states.push({ step: 'ขั้น 4 หุบ', s: await styleOf(h) });
          const rows = [row('ขั้น 2 หุบ (ตั้งต้น)', false), row('ขั้น 3 เปิด', true), row('ขั้น 4 หุบ', false)];
          d.note(`${TC(11)} ผล`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
          await h.evaluate((el) => el.scrollIntoView({ block: 'center' }));
          await doc.waitForTimeout(600);
          await snapEvidence(doc, 'TC-011 ขั้น 4 หุบ ไม่มีกรอบ');
          await showCompareTable(doc, `${ISSUE[11]} ${tcId(11)} เส้นใต้หัว ER trauma primary survey`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
          await markEvidence(expected(titleOf(h), 'หุบ · เส้นหาย'));
          expect(bad(rows), 'Expected: เส้นใต้หัวเฉพาะตอนเปิด หัวพื้นเทาทุกขั้น').toEqual([]);
        });
        await hideCompareTable(doc);
      }
      await startClip(doc, 'after');
      d.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  test('C: TC-010 หัว section ใน ER Physician Note โหมด Non-Trauma (ผู้ป่วย ER C · Doctor)', meta('C', 10), async ({ page, browser }) => {
    const { note, finish } = makeRunner(page);
    const windows: Page[] = [];
    const made: ErVisit[] = [];
    try {
      const visit = await prepareEr(page, 'C', 'non-trauma', note);
      if (!reuse('C')) made.push(visit);
      const doc = await openAs(browser, 'Doctor');
      windows.push(doc);
      const d = makeRunner(doc);
      const pn = () => physicianNotePanel(doc);
      await startClip(doc, tcId(10));
      await d.soft(`${TC(10)} ขั้น 1-2 แพทย์ ห้องฉุกเฉิน > กด Patient Card ผู้ป่วย ER C (คัดกรอง Non-Trauma · HN ${visit.hn}) > รอ ER Physician Note โหลดครบ`, async () => {
        await openFromBoard(doc, visit, d.note);
        await waitPhysicianNote(doc);
        await markEvidence(expected(pn().getByRole('heading', { name: 'ER Physician Note', exact: true }), 'ER Physician Note (Non-Trauma)'));
      });
      await d.soft(`${TC(10)} ขั้น 3-4 หัวทุก section พื้นเทา font เท่า MEWS`, async () => {
        const mh = headerExact(pn(), 'MEWS');
        const mews = await styleOf(mh);
        const named = await Promise.all([['การจำแนกผู้ป่วย', SEC.classification], ['Vital signs', SEC.vitals], ['Physical examination', SEC.pe]].map(async ([label, sec]) => ({ label: label as string, ...(await findHeader(pn(), sec as Sec)) })));
        const tps = await pn().getByText(/trauma primary survey/i).count();
        const rows: CompareRow[] = [
          { label: 'ฟอร์มแพทย์โหมด Non-Trauma', values: ['ไม่มีส่วน Trauma Primary Survey', tps ? 'มี Trauma Primary Survey' : 'ไม่มี'], same: tps === 0 },
          { label: 'MEWS (ต้นแบบ)', values: ['พื้นเทา · font ต้นแบบ', look(mews)], same: !WHITE.test(mews.bg) },
        ];
        for (const f of named) rows.push(styleRow(`ตามการ์ด: ${f.label}`, (await f.h.isVisible().catch(() => false)) ? await styleOf(f.h) : null, mews));
        const others = (await allHeaderRows(pn(), mews)).filter((r) => !named.some((f) => r.label.endsWith(`"${f.text}"`)));
        rows.push(...others.map((r) => ({ ...r, label: r.label.replace(/^(การ์ด layout|section ฟอร์ม|อื่น)/, 'section อื่น ($1)') })));
        d.note(`${TC(10)} หัว section`, rows.map((r) => `${r.label}: ${r.values[1]}`).join(' · '));
        await markInView(expected(named[1].h, 'หัวเทา เท่า MEWS'));
        await snapEvidence(doc, 'TC-010 หัว Vital signs');
        await clearEvidenceMarks(doc);
        await markInView(expected(named[0].h, 'หัวเทา เท่า MEWS'), expected(mh, 'MEWS ต้นแบบ'));
        await snapEvidence(doc, 'TC-010 หัว การจำแนก + MEWS');
        await clearEvidenceMarks(doc);
        await markInView(expected(named[2].h, 'หัวเทา เท่า MEWS'));
        await snapEvidence(doc, 'TC-010 หัว Physical exam');
        await clearEvidenceMarks(doc);
        await showCompareTable(doc, `${ISSUE[10]} ${tcId(10)} หัว section ฟอร์มแพทย์ Non-Trauma เทียบ MEWS`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '900px' });
        expect(bad(rows), 'Expected: หัวทุก section พื้นเทา น้ำหนัก font เท่า MEWS (ขนาด 14px / 13px ได้ — R230)').toEqual([]);
      });
      await hideCompareTable(doc);
      const rts = await rtsNote(pn());
      if (rts) d.note('ข้อสังเกต RTS ฟอร์มแพทย์ Non-Trauma', rts.text);
      await startClip(doc, 'after');
      d.finish();
      finish();
    } finally {
      await closeWindows(windows);
      await hideCompareTable(page).catch(() => undefined);
      await closeAll(page, made);
    }
  });

  // ================================================================================================
  // เก็บกวาดแยก: SBH4127_CLOSE="HN,VN;HN,VN" = ปิด Visit ที่การเงิน (ผู้ป่วยของรอบสำรวจ / รอบที่ KEEP)
  test('CLOSE: ปิด Visit ผู้ป่วย AUTO ของรอบก่อน (Super_User)', { tag: ['@SBH-4127-CLOSE'] }, async ({ page }) => {
    const list = (process.env.SBH4127_CLOSE ?? '').split(';').filter(Boolean).map((p) => { const [hn, vn] = p.split(','); return { hn, vn, en: '' } as ErVisit; });
    await closeAll(page, list);
  });
});
