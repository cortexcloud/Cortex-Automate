import { type Locator, type Page, type Response } from '@playwright/test';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gotoCashierAccount } from '../../../helpers/functions/cashier';
import { confirmOpenErVisit, dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { clearEvidenceMarks, clicked, expected, holdForClip, makeRunner, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { fetchLinks, fetchLockStatus, fillLinkDialog, gotoPatientInfo, LINK_TEXT, openLinkDialog, submitLink } from '../../../helpers/functions/patient-link';
import { newTestPatient, type NewPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { COVERAGE_UC, SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { gotoVisit } from '../../../mock-data/uat-play';
import { fillTriageFull, registerUnidentifiedFull, saveTriageFull, TOR_VITALS_NORMAL } from '../../../mock-data/uat-tor';

// SBH-4503 ข้อ 2 Retest บน SBH Dev (ผู้ใช้สั่ง 15 ธ.ค. 2026 "Dev แจ้งแล้วว่าแก้ข้อ 2 ล่ะช่วย Retest บน SBH Dev ให้หน่อย")
// ผู้ใช้เลือก: "สร้างใหม่ 2 ราย" · "เชื่อมโยงค้าง + ปิด Visit" · "Comment ใน SBH-4503" (ไม่เปลี่ยนสถานะ)
// SBH Dev ไม่มีคู่ HN ของ Prod (clone 29 ต.ค.) → A (HN หลัก · มีชื่อ · ปิด Visit) · B (HN รอง · **ไม่ระบุตัวตน** · Visit ER + คัดกรอง · ปิด Visit) → เชื่อมโยง B → A
// 15 ธ.ค.: B รายแรก (6950077) สร้างแบบมีเลขบัตร → POST /patient/merge 422 blockers DIFFERENT_CID → ผู้ใช้ให้ "สร้าง B ใหม่ 1 ราย" (6950077 อยู่ใน state key B0 · ไม่ได้ใช้)
// รันทีละ tag เปิดจอ (SBH_DEV_IP=192.168.101.214 เมื่อ DNS หาชื่อไม่เจอ):
//   npx playwright test -c playwright.sbh-dev.config.ts --headed --project=chrome --grep "@SBH-4503-D-A( |$)" → -D-B → -D-LINK → -D-CHK (อ่านอย่างเดียว)
// state: .cache/4503/state-sbh-dev.json (จด HN ทันทีที่ได้ · รันซ้ำ = ทำต่อ ไม่สร้างซ้ำ)

const ROOT = path.join(__dirname, '../../..');
const STATE_FILE = path.join(ROOT, '.cache/4503/state-sbh-dev.json');
const CLOSED_LOG = path.join(ROOT, 'mock-data/closed-visits.md');
type Person = { name: string; hn: string; vn?: string; en?: string; steps: string[]; patient?: NewPatient };
type State = { A?: Person; B?: Person; B0?: Person; link?: string[] };

const readState = (): State => (existsSync(STATE_FILE) ? (JSON.parse(readFileSync(STATE_FILE, 'utf8')) as State) : {});
function saveState(s: State) {
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
}
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const main = (page: Page) => page.getByRole('main');
const visitOf = (p: Person) => ({ hn: p.hn, vn: p.vn!, en: p.en! }) as ErVisit;

/** flag ต้องเปิด + จดรุ่นไฟล์แอป */
async function preflight(page: Page): Promise<() => string> {
  const auth = trackAuthorization(page);
  await gotoErDashboard(page);
  await expect.poll(() => { try { return auth().length; } catch { return 0; } }, { timeout: 30_000 }).toBeGreaterThan(0);
  const asset = await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /\/cortex\/assets\/index-/.test(s)) ?? '-');
  const res = await page.request.get('/cortex-api/feature-flags?key=linked_hn_history', { headers: { authorization: auth() } });
  const flag = await res.text();
  console.log(`  ไฟล์แอป ${asset.split('/').pop()} · flag ${res.status()} ${flag.slice(0, 160)}`);
  test.info().annotations.push({ type: 'app', description: `${asset.split('/').pop()} · flag ${flag.slice(0, 120)}` });
  expect(flag, 'flag linked_hn_history ต้องเปิด').toMatch(/"enabled"\s*:\s*true/);
  return auth;
}

/** ลงทะเบียนผู้ป่วยมีชื่อ + เปิด Visit ER — จด HN ทันทีที่ระบบตอบ (ล้มกลางทาง = ไม่สร้างรายที่สอง) */
async function createPatient(page: Page, st: State, key: 'A' | 'B', label: string, kind: 'named' | 'unidentified' = 'named') {
  if (st[key]?.vn) return;
  if (st[key]) throw new Error(`${key} เริ่มลงทะเบียนไปแล้ว (${st[key]!.name} · HN ${st[key]!.hn || 'ยังไม่รู้'}) แต่ยังไม่มี Visit — ค้นชื่อในระบบก่อน ห้ามสร้างซ้ำ`);
  await gotoErDashboard(page);
  const patient = newTestPatient(label);
  st[key] = { name: `${patient.firstName} ${patient.familyName}`, hn: '', steps: ['new'], patient };
  saveState(st);
  const capture = async (res: Response) => {
    if (res.request().method() !== 'POST' || !new URL(res.url()).pathname.endsWith('/cortex-api/patients/er-registration') || !res.ok()) return;
    const hn = ((await res.json().catch(() => ({}))) as { patient?: { data?: { hn?: string } } }).patient?.data?.hn;
    if (hn && !st[key]!.hn) {
      st[key]!.hn = hn;
      saveState(st);
      console.log(`  ${key} ได้ HN ${hn}`);
    }
  };
  page.on('response', capture);
  let visit: ErVisit;
  try {
    if (kind === 'named') visit = await registerAndOpenErVisit(page, patient);
    else {
      const { hn, dialog } = await registerUnidentifiedFull(page, patient, '35');
      const opened = await confirmOpenErVisit(page, dialog, COVERAGE_UC);
      visit = { ...opened, hn };
    }
  } finally {
    page.off('response', capture);
  }
  Object.assign(st[key]!, { hn: visit.hn, vn: visit.vn, en: visit.en });
  st[key]!.steps.push('visit');
  saveState(st);
  recordMockPatient(`SBH-4503 SBH Dev ${key}`, kind === 'named' ? patient : { ...patient, citizenId: '-' }, visit, key === 'A' ? 'HN หลัก · Visit ER (ปิด)' : `HN รอง${kind === 'unidentified' ? ' (ไม่ระบุตัวตน)' : ''} · Visit ER + คัดกรอง (ปิด)`);
  await dismissToast(page, 'สร้าง Visit สำเร็จ');
  console.log(`  ${key} ${st[key]!.name} HN ${visit.hn} · ${visit.vn} / ${visit.en}`);
}

/** ปิด Visit เฉพาะบัญชีที่ไม่มียอด — มีค่าใช้จ่าย / หน้าต่างยอดค้าง = ไม่ปิด แล้วหยุดให้ถามผู้ใช้ */
async function closeZeroBalance(page: Page, p: Person) {
  await gotoCashierAccount(page, p.hn, p.vn!);
  const close = main(page).getByRole('button', { name: 'ปิด Visit' });
  const unlock = main(page).getByRole('button', { name: 'ปลดล็อค' });
  await expect(close.or(unlock).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(5_000);
  if (!(await close.count())) throw new Error(`${p.vn} ถูกปิดไปแล้วโดยไม่ใช่เทสนี้ — ตรวจก่อนทำต่อ`);
  const invoice = main(page).getByRole('button', { name: 'สร้างใบแจ้งหนี้ทั้งหมด' });
  if (await invoice.isEnabled({ timeout: 5_000 }).catch(() => false)) throw new Error(`${p.vn} มีค่าใช้จ่ายรอสร้างใบแจ้งหนี้ — ไม่ปิด Visit (ถามผู้ใช้ก่อน)`);
  const closed = waitForApi(page, 'POST', /^\/cortex-api\/accounts\/[^/]+\/close$/, 60_000);
  closed.catch(() => undefined);
  await close.click();
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'ยืนยันการปิด Visit' });
  const asked = await Promise.race([dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false), closed.then(() => false, () => false)]);
  if (asked) {
    const text = norm(await dialog.innerText()).slice(0, 300);
    await dialog.getByRole('button', { name: /ยกเลิก|ย้อนกลับ|Close/ }).first().click();
    throw new Error(`${p.vn} มีหน้าต่างยืนยัน / ยอดค้าง — ยกเลิกแล้ว ไม่ปิด Visit: ${text}`);
  }
  await expectOk(await closed, `ปิด Visit ${p.vn}`);
  await expect(unlock).toBeVisible({ timeout: 30_000 });
  const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  appendFileSync(CLOSED_LOG, `| ${now} | ${SYSTEM} | ${p.name} | ${p.hn} | ${p.vn} | ${p.en} | ปิดแล้ว (SBH-4503 Retest ข้อ 2 SBH Dev) |\n`);
  console.log(`  ปิด Visit ${p.vn} ของ HN ${p.hn} แล้ว`);
}

/** คัดกรอง ESI 3 แล้วรอ PATCH …/triage-result ก่อนไปหน้าอื่น (ก๊อปจาก SBH-3932-prod-prep) */
async function triageAndWait(page: Page, visit: ErVisit) {
  await gotoVisit(page, visit);
  await fillTriageFull(page, { level: 3, vitals: { ...TOR_VITALS_NORMAL, systolic: '120', diastolic: '80' }, escort: /ญาติ|พลเมือง|เจ้าหน้าที่|อื่น|ไม่มี/, underlying: '' });
  const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`, 180_000);
  zoned.catch(() => undefined);
  await saveTriageFull(page, visit);
  await expectOk(await zoned, `ส่งเข้าโซน (triage-result) ${visit.en}`);
}

async function openView(page: Page, hn: string, view: string) {
  await expect(async () => {
    await page.goto(`/cortex/next/patients/${hn}?views=${view}`);
    await expect(page.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
  }, `เปิด ${view} ของ HN ${hn}`).toPass({ timeout: 200_000 });
  await page.waitForTimeout(10_000);
  await page.mouse.move(1150, 720);
}

/** ประวัติการรักษา: ติ๊ก OPD / IPD / ER → กดแถว Encounter → แถบแท็บ (รวมเมนู "…") — ก๊อปจาก SBH-4503-retest-prod */
async function openEncounter(page: Page, en: string): Promise<{ found: boolean; tabs: string[]; bar?: Locator; row: Locator }> {
  // 15 ธ.ค. SBH Dev ผ่าน VPN: หน้าประวัติการรักษายังหมุนโหลดหลังเปิด ~45 วิ → รอช่องติ๊ก ER ก่อน
  await main(page).getByRole('checkbox', { name: 'ER', exact: true }).first().waitFor({ state: 'visible', timeout: 180_000 }).catch(() => undefined);
  for (const name of ['OPD', 'IPD', 'ER']) {
    const box = main(page).getByRole('checkbox', { name, exact: true }).first();
    if ((await box.count()) && !(await box.isChecked())) await box.check();
  }
  await page.waitForTimeout(4_000);
  const row = main(page).getByText(en, { exact: true }).first();
  if (!(await row.waitFor({ state: 'visible', timeout: 90_000 }).then(() => true, () => false))) return { found: false, tabs: [], row };
  await row.click();
  await page.waitForTimeout(8_000);
  const bar = page.locator('.ant-tabs-nav').filter({ has: page.getByRole('tab', { name: /^(ER Summary|Timeline|OPD Summary|Summary)$/ }) }).filter({ visible: true }).last();
  const ok = await bar.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
  if (!ok) return { found: true, tabs: [], row };
  const names = (await bar.getByRole('tab').evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()))).filter(Boolean);
  let more: string[] = [];
  const moreBtn = bar.locator('.ant-tabs-nav-more').filter({ visible: true }).first();
  if (await moreBtn.isVisible().catch(() => false)) {
    await moreBtn.hover();
    const menu = page.locator('.ant-tabs-dropdown:visible').first();
    if (await menu.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) more = (await menu.locator('li').allInnerTexts()).map(norm);
    await page.mouse.move(1150, 720);
  }
  return { found: true, tabs: [...new Set([...names.map(norm), ...more])], bar, row };
}

test.describe(`SBH-4503 ข้อ 2 Retest (${SYSTEM})`, () => {
  test.skip(SYSTEM !== 'sbh-dev', 'เฉพาะ SBH Dev');
  test.describe.configure({ timeout: 1_200_000 });

  test('A HN หลัก: ลงทะเบียน + Visit ER + ปิด Visit', { tag: ['@SBH-4503-D-A'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    await createPatient(page, st, 'A', 'A4503D');
    if (!st.A!.steps.includes('closed')) {
      await closeZeroBalance(page, st.A!);
      st.A!.steps.push('closed');
      saveState(st);
    }
  });

  test('B HN รอง: ลงทะเบียน + Visit ER + คัดกรอง + ปิด Visit', { tag: ['@SBH-4503-D-B'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.A?.steps ?? [], 'ต้องสร้าง A และปิด Visit ก่อน').toContain('closed');
    await createPatient(page, st, 'B', 'B4503U', 'unidentified');
    if (!st.B!.steps.includes('triage')) {
      await triageAndWait(page, visitOf(st.B!));
      st.B!.steps.push('triage');
      saveState(st);
    }
    if (!st.B!.steps.includes('closed')) {
      await closeZeroBalance(page, st.B!);
      st.B!.steps.push('closed');
      saveState(st);
    }
  });

  test('เชื่อมโยง B (รอง) เข้า A (หลัก) — ค้างไว้ตามที่ผู้ใช้เลือก', { tag: ['@SBH-4503-D-LINK'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    const a = st.A!;
    const b = st.B!;
    expect(b?.steps ?? [], 'ต้องปิด Visit ของ B ก่อน').toContain('closed');
    st.link ??= [];
    if (st.link.includes('linked')) return;
    if (st.link.includes('started')) throw new Error('เคยเริ่มเชื่อมโยงแล้ว — เช็ก links ก่อน ห้ามเชื่อมซ้ำ');
    for (const p of [b, a]) {
      expect((await fetchLinks(page, auth(), p.hn)).role, `${p.hn} ต้องไม่ได้เชื่อมโยง`).toBe('NONE');
      expect((await fetchLockStatus(page, auth(), p.hn)).locked, `${p.hn} ต้องไม่ถูกล็อก`).toBeFalsy();
    }
    await gotoPatientInfo(page, b.hn);
    await openLinkDialog(page);
    const dlg = await fillLinkDialog(page, { otherHn: a.hn, currentRole: 'secondary', reason: 'AUTO-4503 Retest ข้อ 2 SBH Dev' });
    await expect(dlg.getByText(LINK_TEXT.summary(a.hn, b.hn), { exact: false }).first(), 'ต้องเป็น B รอง → A หลัก').toBeVisible();
    st.link.push('started');
    saveState(st);
    await expectOk(await submitLink(page), `เชื่อมโยง ${b.hn} → ${a.hn}`);
    await expect.poll(async () => (await fetchLinks(page, auth(), b.hn)).role, { message: 'B ต้องเป็น HN รอง', timeout: 30_000 }).toBe('SECONDARY');
    const primary = await fetchLinks(page, auth(), a.hn);
    expect(primary.role, 'A ต้องเป็น HN หลัก').toBe('PRIMARY');
    expect((primary.secondaries ?? []).map((s) => s.hn), 'A ต้องมี HN รองแค่ B').toEqual([b.hn]);
    st.link.push('linked', new Date().toISOString());
    saveState(st);
    console.log(`  เชื่อมโยง ${b.hn} → ${a.hn} แล้ว`);
  });

  test('ข้อ 2: เปิด Encounter ของ HN รองจาก HN หลัก ต้องมีแท็บค่าใช้จ่าย (อ่านอย่างเดียว)', { tag: ['@SBH-4503-D-CHK'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    const a = st.A!;
    const b = st.B!;
    const links = await fetchLinks(page, auth(), a.hn);
    expect(links.role, 'A ต้องเป็น HN หลัก').toBe('PRIMARY');
    expect((links.secondaries ?? []).map((s) => s.hn), 'B ต้องเป็น HN รองของ A').toContain(b.hn);
    const r = makeRunner(page);
    await openView(page, a.hn, 'medicalRecordHistory');
    await startClip(page, 'ข้อ2');
    let tabs: string[] = [];
    await r.soft(`ข้อ 2 — HN หลัก ${a.hn}: Encounter ${b.en} ของ HN รอง ${b.hn} ต้องมีแท็บ ค่าใช้จ่าย`, async () => {
      const t = await openEncounter(page, b.en!);
      expect(t.found, `ต้องพบ Encounter ${b.en} ในประวัติการรักษาของ ${a.hn}`).toBe(true);
      tabs = t.tabs;
      const hasCost = t.tabs.includes('ค่าใช้จ่าย');
      console.log(`  ข้อ 2 ${b.en}: แท็บ [${t.tabs.join(' | ')}] → ค่าใช้จ่าย ${hasCost ? 'มี' : 'ไม่มี'}`);
      const costTab = t.bar?.getByRole('tab', { name: 'ค่าใช้จ่าย' }).first();
      const tabVisible = !!costTab && (await costTab.isVisible().catch(() => false));
      const fromB = main(page).getByText(new RegExp(`HN ${b.hn}`)).filter({ visible: true }).first();
      await markEvidence(
        clicked(t.row, `Encounter ${b.en}`),
        ...(await fromB.isVisible().catch(() => false) ? [expected(fromB)] : []),
        hasCost && tabVisible ? expected(costTab!, 'มีแท็บ ค่าใช้จ่าย') : expected(t.bar ?? t.row, hasCost ? 'มีแท็บ ค่าใช้จ่าย (ในเมนู …)' : 'ต้องมีแท็บ ค่าใช้จ่าย · จริง: ไม่มี'),
      );
      await holdForClip(page, 3_000);
      await snapEvidence(page, `ข้อ 2 แท็บของ Encounter ${b.en}`);
      if (hasCost && tabVisible) {
        await clearEvidenceMarks(page);
        await costTab!.click();
        await page.waitForTimeout(6_000);
        await markEvidence(expected(costTab!, 'เปิดแท็บ ค่าใช้จ่าย'));
        await holdForClip(page, 3_000);
        await snapEvidence(page, `ข้อ 2 เปิดแท็บค่าใช้จ่าย ${b.en}`);
      }
      expect(hasCost, `Encounter ${b.en} ต้องมีแท็บ ค่าใช้จ่าย`).toBe(true);
    });
    writeFileSync(path.join(path.dirname(STATE_FILE), 'CHK-sbh-dev.json'), JSON.stringify({ at: new Date().toISOString(), A: a.hn, B: b.hn, en: b.en, tabs }, null, 2));
    await clearEvidenceMarks(page);
    await startClip(page, 'after');
    r.finish();
  });
});
