import { type Locator, type Page } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gotoCashierAccount } from '../../../helpers/functions/cashier';
import { confirmOpenErVisit, expectOk, gotoErDashboard, openTriagePage, selectExistingPatient, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { clearEvidenceMarks, clicked, expected, holdForClip, makeRunner, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { fetchLinks, fetchLockStatus, fillLinkDialog, gotoPatientInfo, LINK_TEXT, openLinkDialog, submitLink } from '../../../helpers/functions/patient-link';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import type { NewPatient } from '../../../helpers/functions/test-data';
import { addSelectedDrug, amountDue, answerOrderAlert, chargeItems, createInvoicesOnly, gotoEmr, openCpoe, payAllInCash, selectDrug, signOrders, OPD } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { screenAndReady } from '../../../mock-data/station-dx';
import { scheduleAndCheckIn, type NurVisit } from '../../../mock-data/station-nur';
import { ASA, createRx, dispenseOpenRx, openCreatePage, openRx, rxStep, callQueue, tabRow } from '../../../mock-data/station-pha';
import { closeRegVisit, createVisit, openVisitPanel, pickClinic } from '../../../mock-data/station-reg';
import { SYSTEM, addCoverageFirst, openErVisitForHn, submitOrders } from '../../../mock-data/uat-er';
import { careMenu, gotoVisit } from '../../../mock-data/uat-play';

// SBH-4503 Retest บน SBH Prod (ผู้ใช้สั่ง 9 ธ.ค. 2026 "Retest card SBH-4503 บน Prod … ลงผลใน Comment รวมทุกข้อไว้ใน Comment เดียว")
// ผู้ใช้เลือก: ข้อ 3 "สร้างใบยาบน Prod" · เชื่อมโยง B → A "ได้ และเชื่อมโยงค้างไว้" (ไม่ยกเลิกท้ายงาน) · การ์ด "Comment อย่างเดียว"
// ผู้ป่วยเดิมของ SBH-3932: A = 6905190 (HN หลัก) · B = 6905192 (HN รอง · U/D I10 · แพ้ lincomycin / paracetamol) — ไม่สร้าง HN ใหม่
// รันทีละ tag เปิดจอ (npm run card:prod -- --headed --no-deps --project=chrome --grep "<tag>( |$)"):
//   @SBH-4503-REF (อ่านอย่างเดียว ก่อนเชื่อมโยง) → @SBH-4503-RX (B: Visit OPD + สั่ง ASPIRIN + ชำระ + จัด / จ่ายยา + ปิด Visit) → @SBH-4503-LINK
//   → @SBH-4503-CHK (ข้อ 1 / 2 / 4 อ่านอย่างเดียว) → @SBH-4503-A-OPEN → @SBH-4503-REMED (ข้อ 3 ดูอย่างเดียว ไม่กดเพิ่มยา) → @SBH-4503-A-CLOSE
// state: .cache/4503/state-sbh-prod.json (รันซ้ำ = ทำต่อ ไม่เปิด Visit ซ้ำ)

const ROOT = path.join(__dirname, '../../..');
const STATE_3932 = path.join(ROOT, '.cache/3932/state-sbh-prod.json');
const STATE_FILE = path.join(ROOT, '.cache/4503/state-sbh-prod.json');
type P3932 = { hn: string; name: string; vn?: string; en?: string; patient?: NewPatient };
type Rx = { vn?: string; en?: string; started?: boolean; steps: string[]; rx?: string; pay?: string };
type State = { rx?: Rx; link?: string[]; a?: { vn?: string; en?: string; started?: boolean; steps: string[] } };
type A4 = { vn?: string; en?: string; started?: boolean; steps: string[]; rx?: string; pay?: string };

const st3932 = () => JSON.parse(readFileSync(STATE_3932, 'utf8')) as Record<string, P3932>;
const A = () => st3932().P1;
const B = () => st3932().S1;
/** Encounter ER ของ B ที่คัดกรองครบ (ใช้ตรวจข้อ 2 / 4) */
const B_ERS = () => [st3932().B3?.en, st3932().B2?.en].filter(Boolean) as string[];
const readState = (): State => (existsSync(STATE_FILE) ? (JSON.parse(readFileSync(STATE_FILE, 'utf8')) as State) : {});
function saveState(s: State) {
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
}
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const main = (page: Page) => page.getByRole('main');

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

async function openView(page: Page, hn: string, view: string) {
  await expect(async () => {
    await page.goto(`/cortex/next/patients/${hn}?views=${view}`);
    await expect(page.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
  }, `เปิด ${view} ของ HN ${hn}`).toPass({ timeout: 200_000 });
  await page.waitForTimeout(10_000);
  await page.mouse.move(1150, 720);
}

const udBox = (page: Page) => page.getByText('U/D:', { exact: true }).first().locator('xpath=..');

/** ประวัติการรักษา: ติ๊ก OPD / IPD / ER → กดแถว Encounter → แถบแท็บ (รวมเมนู "…") */
async function openEncounter(page: Page, en: string): Promise<{ found: boolean; tabs: string[]; bar?: Locator; row: Locator }> {
  for (const name of ['OPD', 'IPD', 'ER']) {
    const box = main(page).getByRole('checkbox', { name, exact: true }).first();
    if ((await box.count()) && !(await box.isChecked())) await box.check();
  }
  await page.waitForTimeout(4_000);
  const row = main(page).getByText(en, { exact: true }).first();
  if (!(await row.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false))) return { found: false, tabs: [], row };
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

/** ช่อง "ประเภทฉุกเฉิน" ใน ER Summary → [กล่องช่อง, ค่า] */
async function emergencyType(page: Page): Promise<{ box?: Locator; value: string }> {
  const label = main(page).getByText('ประเภทฉุกเฉิน', { exact: true }).filter({ visible: true }).first();
  if (!(await label.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false))) return { value: '(ไม่พบช่อง)' };
  const box = label.locator('xpath=..');
  const value = norm((await box.innerText()).replace('ประเภทฉุกเฉิน', ''));
  return { box, value };
}

/**
 * ตรวจข้อ 1 / 2 / 4 · REF = ก่อนเชื่อมโยง (ดูจาก HN เจ้าของ B) · CHK = ระหว่างเชื่อมโยง (ดูจาก HN หลัก A)
 * อ่านอย่างเดียว — จดผลลง .cache/4503/<mode>.json
 */
async function inspect(page: Page, mode: 'REF' | 'CHK') {
  const auth = await preflight(page);
  const a = A();
  const b = B();
  const links = await fetchLinks(page, auth(), a.hn);
  expect(links.role, mode === 'REF' ? 'REF ต้องรันก่อนเชื่อมโยง' : 'CHK ต้องรันขณะ A เป็น HN หลัก').toBe(mode === 'REF' ? 'NONE' : 'PRIMARY');
  if (mode === 'CHK') expect((links.secondaries ?? []).map((s) => s.hn), 'B ต้องเป็น HN รองของ A').toContain(b.hn);
  const viewer = mode === 'REF' ? b : a;
  const who = mode === 'REF' ? `HN เจ้าของ ${b.hn}` : `HN หลัก ${a.hn}`;
  const r = makeRunner(page);
  const out: Record<string, unknown> = { mode, at: new Date().toISOString(), A: a.hn, B: b.hn };

  // ── ข้อ 1 U/D ──
  await openView(page, viewer.hn, 'patientHistory');
  await startClip(page, `${mode}-ข้อ1`);
  await r.soft(`ข้อ 1 ${mode} — ${who}: U/D ของ B (I10) บน banner`, async () => {
    const inMenu = main(page).getByText(/I10\b|Essential \(primary\) hypertension/i).filter({ visible: true });
    let menuHit: Locator | undefined;
    for (let i = 0; i < Math.min(await inMenu.count(), 10); i++) {
      const box = await inMenu.nth(i).boundingBox();
      if (box && box.y > 118) { menuHit = inMenu.nth(i); break; }
    }
    const banner = norm(await udBox(page).innerText());
    const ok = /hypertension|I10/i.test(banner);
    out.ud = { viewer: viewer.hn, menu: menuHit ? norm(await menuHit.innerText()) : '', banner, ok };
    console.log(`  ข้อ 1 ${mode} ${viewer.hn}: ประวัติทางการแพทย์ ${menuHit ? 'มี' : 'ไม่มี'} U/D · banner "${banner}" → ${ok ? 'แสดง' : 'ไม่แสดง'}`);
    await markEvidence(
      ...(menuHit ? [expected(menuHit, 'U/D ในประวัติทางการแพทย์')] : []),
      expected(udBox(page), ok ? 'U/D บน banner' : `U/D บน banner · จริง: ${banner || '-'}`),
    );
    await snapEvidence(page, `ข้อ 1 ${mode} U-D banner`);
    // ตรวจหลักฐาน 9 ธ.ค.: กรอบอยู่บนคลิปแค่ ~1 วิ แล้วตามด้วยจอขาวของหน้าถัดไป → ค้างจอ แล้วตัดคลิปก่อนเปลี่ยนหน้า
    await holdForClip(page, 3_000);
    expect(ok, `banner ของ ${who} ต้องแสดง U/D ของ B · จริง "${banner}"`).toBe(true);
  });
  await startClip(page, `${mode}-gap-1`);

  // ── ข้อ 2 แท็บค่าใช้จ่าย + ข้อ 4 ประเภทฉุกเฉิน (Encounter ER ของ B) ──
  const rx = readState().rx;
  const encs = [...B_ERS(), ...(rx?.en && rx.steps.includes('closed') ? [rx.en] : [])];
  const cost: unknown[] = [];
  const emer: unknown[] = [];
  for (const en of encs) {
    const isEr = B_ERS().includes(en);
    await openView(page, viewer.hn, 'medicalRecordHistory');
    await startClip(page, `${mode}-${en}`);
    await r.soft(`ข้อ 2${isEr ? ' / 4' : ''} ${mode} — ${who}: Encounter ${en} ของ B แท็บค่าใช้จ่าย${isEr ? ' + ประเภทฉุกเฉิน' : ''}`, async () => {
      const t = await openEncounter(page, en);
      expect(t.found, `ต้องพบ Encounter ${en} ในประวัติการรักษาของ ${viewer.hn}`).toBe(true);
      const hasCost = t.tabs.includes('ค่าใช้จ่าย');
      cost.push({ en, tabs: t.tabs, hasCost });
      console.log(`  ข้อ 2 ${mode} ${en}: แท็บ [${t.tabs.join(' | ')}] → ค่าใช้จ่าย ${hasCost ? 'มี' : 'ไม่มี'}`);
      const marks = [clicked(t.row), expected(t.bar ?? t.row, hasCost ? 'มีแท็บ ค่าใช้จ่าย' : 'ต้องมีแท็บ ค่าใช้จ่าย · จริง: ไม่มี')];
      let e: { box?: Locator; value: string } | undefined;
      if (isEr) {
        e = await emergencyType(page);
        emer.push({ en, value: e.value });
        console.log(`  ข้อ 4 ${mode} ${en}: ประเภทฉุกเฉิน "${e.value}"`);
        if (e.box) marks.push(expected(e.box, /trauma/i.test(e.value) ? `ประเภทฉุกเฉิน ${e.value}` : `ต้องเป็น Non-Trauma · จริง: ${e.value}`));
      }
      await markEvidence(...marks);
      await snapEvidence(page, `ข้อ 2-4 ${mode} ${en}`);
      await holdForClip(page, 3_000);
      if (hasCost) {
        // หลักฐานเพิ่ม: กดแท็บค่าใช้จ่ายให้เห็นว่าเปิดได้ (อ่านอย่างเดียว)
        const tab = t.bar!.getByRole('tab', { name: 'ค่าใช้จ่าย' }).first();
        if (await tab.isVisible().catch(() => false)) {
          await clearEvidenceMarks(page);
          await tab.click();
          await page.waitForTimeout(6_000);
          await markEvidence(clicked(tab, 'ค่าใช้จ่าย'));
          await snapEvidence(page, `ข้อ 2 ${mode} ${en} เปิดแท็บค่าใช้จ่าย`);
        }
      }
      expect(hasCost, `Encounter ${en} ต้องมีแท็บ ค่าใช้จ่าย`).toBe(true);
      if (isEr) expect(e!.value, `Encounter ${en} ประเภทฉุกเฉินต้องไม่เป็น "-"`).toMatch(/trauma/i);
    });
    await startClip(page, `${mode}-gap-${en}`);
    await clearEvidenceMarks(page);
  }
  out.cost = cost;
  out.emergency = emer;
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(path.join(path.dirname(STATE_FILE), `${mode}.json`), JSON.stringify(out, null, 2));
  await startClip(page, 'after');
  r.finish();
}

test.describe(`SBH-4503 Retest (${SYSTEM})`, () => {
  test.skip(SYSTEM !== 'sbh-prod', 'เฉพาะ SBH Prod');
  test.describe.configure({ timeout: 1_800_000 });

  test('REF ก่อนเชื่อมโยง: ข้อ 1 / 2 / 4 ที่ HN เจ้าของ B (อ่านอย่างเดียว)', { tag: ['@SBH-4503-REF'] }, async ({ page }) => inspect(page, 'REF'));

  // ── ข้อ 3 เตรียม: ใบยาที่จ่ายแล้วของ B (OPD Walk-in · ASPIRIN 10 เม็ด Home med — B แพ้ paracetamol / lincomycin) ──
  test('B: Visit OPD + สั่งยา + ชำระ + จัด / จ่ายยา + ปิด Visit (เขียนข้อมูล)', { tag: ['@SBH-4503-RX'] }, async ({ page }) => {
    const auth = await preflight(page);
    const b = B();
    const st = readState();
    st.rx ??= { steps: [] };
    const rx = st.rx;
    const done = (step: string) => rx.steps.includes(step);
    const mark = (step: string) => { rx.steps.push(step); saveState(st); console.log(`  ✓ ${step} (${rx.vn ?? '-'} ${rx.rx ?? ''})`); };
    expect((await fetchLinks(page, auth(), b.hn)).role, 'B ต้องยังไม่ถูกเชื่อมโยง (เปิด Visit ก่อนเชื่อมโยง)').toBe('NONE');
    const v = (): NurVisit => ({ hn: b.hn, vn: rx.vn!, en: rx.en!, patient: b.patient! } as unknown as NurVisit);

    if (!rx.vn) {
      if (rx.started) throw new Error('เคยเริ่มเปิด Visit ให้ B แล้ว (ไม่รู้ผล) — ตรวจ Visit ของ B ก่อน ห้ามเปิดซ้ำ');
      rx.started = true;
      saveState(st);
      const print = await capturePrintJobs(page);
      await openVisitPanel(page, b.hn);
      await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
      await addCoverageFirst(page, OPD.coverage);
      const visit = await createVisit(page, print, { label: 'SBH-4503 Retest ข้อ 3 (B ใบยา)', patient: b.patient!, hn: b.hn, detail: 'Walk-in' });
      Object.assign(rx, { vn: visit.vn, en: visit.ens[0] });
      mark('visit');
    }
    if (!done('checkin')) { console.log(`  ${await scheduleAndCheckIn(page, v())}`); mark('checkin'); }
    if (!done('ready')) { console.log(`  ${await screenAndReady(page, v(), 'SBH-4503')}`); mark('ready'); }
    if (!done('ordered')) {
      await gotoEmr(page, b.hn, rx.vn!, rx.en!);
      await openCpoe(page);
      await page.mouse.move(400, 600);
      await selectDrug(page, ASA.code);
      await expect(main(page).getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
      const added = await addSelectedDrug(page, ASA.code, ASA.qty);
      if (added.alert) await answerOrderAlert(page, 'SBH-4503 Retest');
      await page.locator('[data-testid="patient-dockview-tab"]').filter({ hasText: 'คำสั่งการรักษา' }).first().click().catch(() => undefined);
      await page.mouse.move(400, 600);
      const signed = await signOrders(page, 'SBH-4503 Retest');
      expect(signed.accepted, `ส่งคำสั่งไม่สำเร็จ: ${signed.error}`).toBe(true);
      await markEvidence(expected(main(page).getByRole('row').filter({ hasText: `[${ASA.code}]` }).first(), 'สั่งยา Home med'));
      await snapEvidence(page, 'B สั่งยา ASPIRIN');
      mark('ordered');
    }
    if (!rx.rx) {
      const p = await openCreatePage(page, b.hn);
      expect(p.found, `HN ${b.hn} ต้องอยู่แท็บ Order รอยืนยัน`).toBe(true);
      const c = await createRx(page);
      expect(c.id, `สร้างใบยาไม่สำเร็จ: ${c.status} ${c.body}`).toBeTruthy();
      rx.rx = c.id;
      mark('rx');
    }
    if (!done('packed')) {
      await openRx(page, b.hn, rx.rx!, 'ใบยารอจัด');
      expect(await rxStep(page, rx.rx!, 'จัดยาแล้ว', 'pack'), 'จัดยาแล้ว').toBeLessThan(300);
      await openRx(page, b.hn, rx.rx!, 'ใบยาจัดแล้ว');
      expect(await rxStep(page, rx.rx!, 'ยืนยันรอจ่าย', 'verify'), 'ยืนยันรอจ่าย').toBeLessThan(300);
      mark('packed');
    }
    if (!done('paid')) {
      const items = (await chargeItems(page, b.hn, rx.vn!)).join(' | ').slice(0, 220);
      if ((await amountDue(page)) > 0) {
        const paid = await payAllInCash(page);
        rx.pay = `${items} · ชำระเงินสด ${paid.amount.toFixed(2)} (ใบเสร็จ ${paid.receiptId})`;
      } else rx.pay = `${items} · ยอด 0.00 → ใบแจ้งหนี้ ${await createInvoicesOnly(page)}`;
      console.log(`  การเงิน: ${rx.pay}`);
      mark('paid');
    }
    if (!done('dispensed')) {
      const call = await callQueue(page, b.hn, rx.rx!);
      console.log(`  เรียกคิว → ${call.status}`);
      await openRx(page, b.hn, rx.rx!, 'ใบรอจ่าย');
      const d = await dispenseOpenRx(page, rx.rx!);
      expect(d.status, 'จ่ายยา (dispense)').toBeLessThan(300);
      const row = await tabRow(page, 'จ่ายยาแล้ว', b.hn, rx.rx!.split('-').pop());
      expect(row, `ใบยา ${rx.rx} ต้องอยู่แท็บ จ่ายยาแล้ว`).toBeTruthy();
      await markEvidence(expected(row!, 'จ่ายยาแล้ว'));
      await snapEvidence(page, `B ใบยา ${rx.rx} จ่ายยาแล้ว`);
      mark('dispensed');
    }
    if (!done('closed')) { console.log(`  ${await closeRegVisit(page, b.hn, rx.vn!)}`); mark('closed'); }
    const list = await page.request.get(`/generated-emr-api/rpc/get-prescription-list?param[p-hn]=${b.hn}&page=1&perPage=10`, { headers: { authorization: auth() } });
    console.log(`  ประวัติใบยาของ B (p-hn): ${list.status()} ${norm(await list.text()).slice(0, 400)}`);
  });

  test('เชื่อมโยง B (รอง) เข้า A (หลัก) — ค้างไว้ตามที่ผู้ใช้เลือก', { tag: ['@SBH-4503-LINK'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    const a = A();
    const b = B();
    expect(st.rx?.steps ?? [], 'ต้องสร้างใบยา + ปิด Visit ของ B ก่อน (@SBH-4503-RX)').toEqual(expect.arrayContaining(['dispensed', 'closed']));
    st.link ??= [];
    if (st.link.includes('started')) throw new Error('เคยเริ่มเชื่อมโยงแล้ว — เช็ก links ก่อน ห้ามเชื่อมซ้ำ');
    for (const p of [b, a]) {
      expect((await fetchLinks(page, auth(), p.hn)).role, `${p.hn} ต้องไม่ได้เชื่อมโยง`).toBe('NONE');
      expect((await fetchLockStatus(page, auth(), p.hn)).locked, `${p.hn} ต้องไม่ถูกล็อก`).toBeFalsy();
    }
    await gotoPatientInfo(page, b.hn);
    await openLinkDialog(page);
    const dlg = await fillLinkDialog(page, { otherHn: a.hn, currentRole: 'secondary', reason: 'AUTO-4503 Retest SBH-4503' });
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

  test('CHK ระหว่างเชื่อมโยง: ข้อ 1 / 2 / 4 ที่ HN หลัก A (อ่านอย่างเดียว)', { tag: ['@SBH-4503-CHK'] }, async ({ page }) => inspect(page, 'CHK'));

  // ข้อ 2 เทียบเพิ่ม (อ่านอย่างเดียว): Encounter OPD ใหม่ของ B เกิดหลัง REF → ดูแท็บเมื่อเปิดจากหน้า B เอง (ขณะเชื่อมโยง) + Encounter ของ A เอง
  test('ข้อ 2 เทียบ: แท็บของ Encounter OPD ใหม่ที่หน้า B เอง + Encounter ของ A เอง (อ่านอย่างเดียว)', { tag: ['@SBH-4503-PROBE'] }, async ({ page }) => {
    await preflight(page);
    const r = makeRunner(page);
    const rx = readState().rx!;
    const targets: [string, string, string][] = [[B().hn, rx.en!, 'B เปิดจากหน้า B เอง (ขณะเชื่อมโยง)'], [A().hn, st3932().P1.en!, 'Encounter ของ A เปิดจาก A เอง']];
    const out: unknown[] = [];
    for (const [hn, en, label] of targets) {
      await openView(page, hn, 'medicalRecordHistory');
      await startClip(page, `PROBE-${en}`);
      await r.soft(`ข้อ 2 เทียบ — ${label}: ${en} แท็บค่าใช้จ่าย`, async () => {
        const t = await openEncounter(page, en);
        const hasCost = t.tabs.includes('ค่าใช้จ่าย');
        out.push({ hn, en, label, found: t.found, tabs: t.tabs, hasCost });
        console.log(`  ${label} ${hn} ${en}: พบ ${t.found} · แท็บ [${t.tabs.join(' | ')}] → ค่าใช้จ่าย ${hasCost ? 'มี' : 'ไม่มี'}`);
        await markEvidence(clicked(t.row), expected(t.bar ?? t.row, hasCost ? 'มีแท็บ ค่าใช้จ่าย' : 'ไม่มีแท็บ ค่าใช้จ่าย'));
        await snapEvidence(page, `ข้อ 2 เทียบ ${en}`);
      });
      await clearEvidenceMarks(page);
    }
    writeFileSync(path.join(path.dirname(STATE_FILE), 'PROBE.json'), JSON.stringify(out, null, 2));
    await startClip(page, 'after');
    r.finish();
  });

  test('ข้อ 3 เตรียม: เปิด Visit ER ให้ A (HN หลัก)', { tag: ['@SBH-4503-A-OPEN'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    const a = A();
    expect((await fetchLinks(page, auth(), a.hn)).role, 'A ต้องเป็น HN หลักอยู่').toBe('PRIMARY');
    st.a ??= { steps: [] };
    if (st.a.vn) return;
    if (st.a.started) throw new Error('เคยเริ่มเปิด Visit ให้ A แล้ว (ไม่รู้ผล) — ตรวจ Visit ของ A ก่อน ห้ามเปิดซ้ำ');
    st.a.started = true;
    saveState(st);
    const visit = await openErVisitForHn(page, a.hn);
    expect(visit.hn, 'Visit ใหม่ต้องเป็นของ A').toBe(a.hn);
    Object.assign(st.a, { vn: visit.vn, en: visit.en });
    st.a.steps.push('open');
    saveState(st);
    console.log(`  A เปิด Visit ${visit.vn} / ${visit.en}`);
  });

  test('ข้อ 3 Remed ใน Visit ของ HN หลัก A (ดูอย่างเดียว ไม่เพิ่มยา)', { tag: ['@SBH-4503-REMED'] }, async ({ page }) => {
    const auth = await preflight(page);
    const st = readState();
    const a = A();
    const b = B();
    expect(st.a?.vn, 'ต้องเปิด Visit ให้ A ก่อน (@SBH-4503-A-OPEN)').toBeTruthy();
    expect((await fetchLinks(page, auth(), a.hn)).role, 'A ต้องเป็น HN หลัก').toBe('PRIMARY');
    const rxNoText = st.rx?.rx?.split('-').pop() ?? '';
    const api: string[] = [];
    const writes: string[] = [];
    page.on('response', async (res) => {
      const req = res.request();
      const url = new URL(res.url());
      if (!/-api\//.test(url.pathname)) return;
      const body = req.postData() ?? '';
      if (/mutation\s/.test(body) || ['PUT', 'PATCH', 'DELETE'].includes(req.method())) writes.push(`${req.method()} ${url.pathname}`);
      if (/prescription/i.test(url.pathname)) api.push(`${req.method()} ${url.pathname}${decodeURIComponent(url.search).slice(0, 300)} → ${res.status()} ${norm(await res.text().catch(() => '')).slice(0, 300)}`);
    });
    const r = makeRunner(page);
    const visit = { hn: a.hn, vn: st.a!.vn!, en: st.a!.en! } as ErVisit;
    await gotoVisit(page, visit);
    await page.waitForTimeout(6_000);
    const search = page.getByRole('combobox', { name: /ค้นหา ยา/ }).first();
    if (!(await search.isVisible().catch(() => false))) await careMenu(page, 'One Day Order', main(page).getByRole('heading', { name: 'Order', exact: true }));
    await expect(search).toBeVisible({ timeout: 60_000 });
    await startClip(page, 'ข้อ3-Remed');
    await r.soft(`ข้อ 3 — Visit ${visit.vn} ของ HN หลัก ${a.hn}: Remed แสดงใบยา ${st.rx?.rx} ของ HN รอง ${b.hn}`, async () => {
      const button = page.getByRole('button', { name: /Remed$/ }).first();
      await expect(button).toBeVisible({ timeout: 20_000 });
      await markEvidence(clicked(button, 'Remed'));
      await snapEvidence(page, 'ข้อ 3 ก่อนกด Remed');
      const from = api.length;
      await button.click();
      const dialog = page.getByRole('dialog').filter({ hasText: 'Re-medication from Prescription History' }).first();
      await expect(dialog).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(8_000);
      await clearEvidenceMarks(page);
      const text = norm(await dialog.innerText());
      const calls = api.slice(from);
      for (const line of calls) console.log(`    API ${line}`);
      console.log(`  ข้อ 3 หน้าต่าง Remed: ${text.slice(0, 400)}`);
      writeFileSync(path.join(path.dirname(STATE_FILE), 'REMED.json'), JSON.stringify({ at: new Date().toISOString(), visit, rx: st.rx?.rx, text, api: calls }, null, 2));
      const hit = rxNoText ? dialog.getByText(new RegExp(rxNoText)).filter({ visible: true }).first() : undefined;
      const found = !!hit && (await hit.isVisible().catch(() => false));
      const fromB = dialog.getByText(new RegExp(`HN ${b.hn}`)).filter({ visible: true }).first();
      const marks = [];
      if (found) {
        // กรอบชี้ทีละจุด (ไม่ล้อมทั้งหน้าต่าง): ชิป "จาก HN รอง" · VN ของใบยา · แถวยาในใบ (เลขที่ใบยาถูกตัดท้ายในการ์ดแคบ → ภาพที่ 2 เลื่อนให้เห็นเลขเต็ม)
        if (await fromB.isVisible().catch(() => false)) marks.push(expected(fromB, `ใบยาจาก HN รอง ${b.hn}`));
        const vnOfRx = dialog.getByText(new RegExp(`VN: ?${st.rx?.vn}`)).filter({ visible: true }).first();
        if (await vnOfRx.isVisible().catch(() => false)) marks.push(expected(vnOfRx));
        const drug = dialog.getByRole('row').filter({ hasText: /ASPIRIN/ }).filter({ visible: true }).first();
        if (await drug.isVisible().catch(() => false)) marks.push(expected(drug));
      } else marks.push(expected(dialog, `ต้องมีใบยา ${rxNoText} ของ HN ${b.hn} · จริง: ${/ไม่มีข้อมูล/.test(text) ? 'ไม่มีข้อมูล' : 'ไม่พบ'}`));
      await markEvidence(...marks).catch(async () => markEvidence(expected(dialog, found ? `มีใบยา ${rxNoText}` : `ต้องมีใบยา ${rxNoText} · จริง: ไม่พบ`)));
      await holdForClip(page, 3_000);
      await snapEvidence(page, 'ข้อ 3 หน้าต่าง Remed');
      if (found) {
        await clearEvidenceMarks(page);
        await hit!.evaluate((el) => el.scrollIntoView({ inline: 'end', block: 'nearest' }));
        await page.waitForTimeout(800);
        await markEvidence(expected(hit!, `เลขที่ใบยา ${rxNoText} (${st.rx?.rx})`));
        await holdForClip(page, 3_000);
        await snapEvidence(page, 'ข้อ 3 เลขที่ใบยาเต็ม');
      }
      expect(found, `Remed ต้องแสดงใบยา ${st.rx?.rx} ของ HN รอง`).toBe(true);
    });
    await clearEvidenceMarks(page);
    const dialog = page.getByRole('dialog').filter({ hasText: 'Re-medication from Prescription History' }).first();
    if (await dialog.isVisible().catch(() => false)) await dialog.getByRole('button', { name: /^(Cancel|ยกเลิก)$/ }).first().click().catch(() => undefined);
    console.log(`  คำสั่งเขียนข้อมูลระหว่างตรวจ: ${writes.length ? [...new Set(writes)].join(' · ') : 'ไม่มี'}`);
    await startClip(page, 'after');
    r.finish();
  });

  test('ปิด Visit ของ A (หลังตรวจ Remed · ไม่มียอด)', { tag: ['@SBH-4503-A-CLOSE'] }, async ({ page }) => {
    await preflight(page);
    const st = readState();
    expect(st.a?.vn, 'ต้องมี Visit ของ A').toBeTruthy();
    if (st.a!.steps.includes('closed')) return;
    const a = A();
    await gotoCashierAccount(page, a.hn, st.a!.vn!);
    const close = main(page).getByRole('button', { name: 'ปิด Visit' });
    const unlock = main(page).getByRole('button', { name: 'ปลดล็อค' });
    await expect(close.or(unlock).first()).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(5_000);
    if (!(await close.count())) throw new Error(`${st.a!.vn} ถูกปิดไปแล้วโดยไม่ใช่เทสนี้`);
    const invoice = main(page).getByRole('button', { name: 'สร้างใบแจ้งหนี้ทั้งหมด' });
    if (await invoice.isEnabled({ timeout: 5_000 }).catch(() => false)) throw new Error(`${st.a!.vn} มีค่าใช้จ่าย — ไม่ปิด Visit (ถามผู้ใช้ก่อน)`);
    const closed = waitForApi(page, 'POST', /^\/cortex-api\/accounts\/[^/]+\/close$/, 60_000);
    closed.catch(() => undefined);
    await close.click();
    const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'ยืนยันการปิด Visit' });
    const asked = await Promise.race([dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false), closed.then(() => false, () => false)]);
    if (asked) {
      const text = norm(await dialog.innerText()).slice(0, 300);
      await dialog.getByRole('button', { name: /ยกเลิก|ย้อนกลับ|Close/ }).first().click();
      throw new Error(`${st.a!.vn} มีหน้าต่างยืนยัน / ยอดค้าง — ยกเลิกแล้ว ไม่ปิด Visit: ${text}`);
    }
    await expectOk(await closed, `ปิด Visit ${st.a!.vn}`);
    st.a!.steps.push('closed');
    saveState(st);
    console.log(`  ปิด Visit ${st.a!.vn} ของ A แล้ว`);
  });
  // ── 15 ธ.ค. ผู้ใช้สั่งเพิ่ม: "ข้อ 2 … เช็คให้หน่อยว่าแสดงค่าใช้จ่ายได้ถูกต้องหรือเปล่า" (อ่านอย่างเดียว) ──
  test('ข้อ 2 ความถูกต้อง: แท็บค่าใช้จ่ายที่ HN หลัก เทียบหน้าการเงิน + แท็บที่ HN รองเอง (อ่านอย่างเดียว)', { tag: ['@SBH-4503-COST'] }, async ({ page }) => {
    const auth = await preflight(page);
    const a = A();
    const b = B();
    expect((await fetchLinks(page, auth(), a.hn)).role, 'A ต้องเป็น HN หลัก').toBe('PRIMARY');
    const r = makeRunner(page);
    const ens = [readState().rx!.en!, ...B_ERS()];
    const out: Record<string, { fromA?: string; fromB?: string; vn?: string; cashier?: string[]; due?: string }> = {};
    const costTab = async (viewer: string, en: string, label: string) => {
      const t = await openEncounter(page, en);
      if (!t.tabs.includes('ค่าใช้จ่าย')) return { text: `(ไม่มีแท็บ · ${t.tabs.join(' | ')})` };
      const tab = t.bar!.getByRole('tab', { name: 'ค่าใช้จ่าย', exact: true });
      if (await tab.isVisible().catch(() => false)) await tab.click();
      else {
        await t.bar!.locator('.ant-tabs-nav-more').first().hover();
        await page.locator('.ant-tabs-dropdown:visible li').filter({ hasText: 'ค่าใช้จ่าย' }).first().click();
      }
      await page.waitForTimeout(8_000);
      const pane = page.locator('.ant-tabs-tabpane-active').filter({ hasText: /ค่าใช้จ่ายทั้งหมด|VN/ }).filter({ visible: true }).last();
      await pane.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => undefined);
      const text = norm(await pane.innerText().catch(() => ''));
      const table = pane.getByRole('table').filter({ visible: true }).first();
      await markEvidence(clicked(t.row), expected((await table.isVisible().catch(() => false)) ? table : pane, label)).catch(() => undefined);
      await holdForClip(page, 2_500);
      await snapEvidence(page, `ข้อ 2 ค่าใช้จ่าย ${viewer} ${en}`);
      await clearEvidenceMarks(page);
      return { text };
    };
    // 1) ที่ HN หลัก A
    await openView(page, a.hn, 'medicalRecordHistory');
    await startClip(page, 'COST-A');
    for (const en of ens) {
      await r.soft(`ข้อ 2 ความถูกต้อง — HN หลัก ${a.hn}: แท็บค่าใช้จ่ายของ ${en} (จาก HN ${b.hn})`, async () => {
        const { text } = await costTab(`HN หลัก ${a.hn}`, en, `ค่าใช้จ่ายของ ${en}`);
        out[en] = { fromA: text, vn: text.match(/V\d{10}/)?.[0] };
        console.log(`  A ${en}: ${text.slice(0, 500)}`);
      });
    }
    // 2) ที่ HN รอง B เอง (Encounter เดียวกัน)
    await openView(page, b.hn, 'medicalRecordHistory');
    await startClip(page, 'COST-B');
    for (const en of ens) {
      await r.soft(`ข้อ 2 เทียบ — HN รอง ${b.hn} เอง: แท็บค่าใช้จ่ายของ ${en}`, async () => {
        const { text } = await costTab(`HN รอง ${b.hn}`, en, `ค่าใช้จ่ายของ ${en} ที่หน้า HN รอง`);
        out[en] = { ...out[en], fromB: text, vn: out[en]?.vn ?? text.match(/V\d{10}/)?.[0] };
        console.log(`  B ${en}: ${text.slice(0, 500)}`);
      });
    }
    // 3) หน้าการเงินของ Visit นั้น (HN รอง)
    await startClip(page, 'COST-CASHIER');
    for (const en of ens) {
      const vn = out[en]?.vn;
      if (!vn) { console.log(`  ${en}: ไม่รู้ VN — ข้ามหน้าการเงิน`); continue; }
      await r.soft(`ข้อ 2 เทียบ — หน้าการเงิน HN ${b.hn} ${vn} (${en})`, async () => {
        await gotoCashierAccount(page, b.hn, vn);
        // ตัวกรองตั้งต้น (รอชำระ / สร้างใบแจ้งหนี้แล้ว) ซ่อนรายการที่ "จ่ายแล้ว" → กด ล้าง ให้เห็นทุกสถานะ
        const table = main(page).getByRole('table').filter({ hasText: 'รหัส - ชื่อ' }).last();
        await expect(table).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(3_000);
        const rows = (await table.locator('tbody tr').allInnerTexts()).map(norm).filter((t) => t && !t.startsWith('รหัส - ชื่อ'));
        const summary = main(page).locator('div').filter({ hasText: /ราคารวม[\s\S]*ที่ต้องชำระ/ }).filter({ hasNotText: 'คลินิก' }).filter({ visible: true }).last();
        const due = norm(await summary.innerText().catch(() => ''));
        await markEvidence(expected(summary, 'สรุปยอดของ Visit'), expected(table)).catch(() => markEvidence(expected(table)));
        out[en] = { ...out[en], cashier: rows, due };
        console.log(`  การเงิน ${vn}: ${rows.join(' | ').slice(0, 500)} · ${due}`);
        await holdForClip(page, 2_500);
        await snapEvidence(page, `ข้อ 2 การเงิน ${vn}`);
        await clearEvidenceMarks(page);
        // ตารางรายการซ่อนรายการ "จ่ายแล้ว" (ตัวกรองตั้งต้น) → ดูรายการในใบแจ้งหนี้แทน
        await main(page).getByText(/^ใบแจ้งหนี้ \[F4\]$/).first().click();
        await page.waitForTimeout(6_000);
        const invRow = main(page).getByRole('row').filter({ hasText: /INV\d+/ }).filter({ visible: true }).first();
        const inv = (await invRow.isVisible().catch(() => false)) ? norm(await invRow.innerText()).match(/INV\d+/)?.[0] : undefined;
        if (!inv) { console.log(`  ${vn}: ไม่มีใบแจ้งหนี้`); out[en] = { ...out[en], invoice: 'ไม่มี' } as never; return; }
        await page.goto(`/cortex/cashier/patients/${b.hn}/accounts/${vn}/invoices/${inv}/charge-items`);
        const invTable = main(page).getByRole('table').filter({ hasText: 'รหัส - ชื่อ' }).filter({ visible: true }).last();
        await expect(invTable).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(5_000);
        const invRows = (await invTable.locator('tbody tr').allInnerTexts()).map(norm).filter((t) => t && !t.startsWith('รหัส - ชื่อ'));
        out[en] = { ...out[en], invoice: `${inv}: ${invRows.join(' | ')}` } as never;
        console.log(`  ใบแจ้งหนี้ ${inv}: ${invRows.join(' | ').slice(0, 400)}`);
        const drugRow = invTable.locator('tbody tr').filter({ hasText: /MED\d+/ }).first();
        await markEvidence(expected((await drugRow.isVisible().catch(() => false)) ? drugRow : invTable, `ใบแจ้งหนี้ ${inv}`));
        await holdForClip(page, 2_500);
        await snapEvidence(page, `ข้อ 2 การเงิน ${vn} ใบแจ้งหนี้ ${inv}`);
        await clearEvidenceMarks(page);
      });
    }
    writeFileSync(path.join(path.dirname(STATE_FILE), 'COST.json'), JSON.stringify(out, null, 2));
    await startClip(page, 'after');
    r.finish();
  });

  // ── 15 ธ.ค. ผู้ใช้สั่งเพิ่ม: "ข้อ 3 … เทสว่ามันสามารถใช้ Remed ได้จริงไหม ทำจนถึงจ่ายเงินเลย" ──
  // ผู้ใช้เลือก: SBH Prod · คู่เดิม · สิทธิ "ชำระเงินเอง" (H01 เงินสด) · จบที่ "จ่ายยา + ปิด Visit" · รายงานในแชทก่อน
  // ขั้น (state a4.steps · รันซ้ำ = ทำต่อ): open → remed (เพิ่มยาจาก Remed) → signed → rx → packed → paid → dispensed → closed
  test('ข้อ 3 ใช้งานจริง: Remed ยาจากใบยา HN รอง → ส่งคำสั่ง → ใบยา → ชำระเงินสด → จ่ายยา → ปิด Visit', { tag: ['@SBH-4503-REMED-USE'] }, async ({ page }) => {
    const auth = await preflight(page);
    const a = A();
    const b = B();
    expect((await fetchLinks(page, auth(), a.hn)).role, 'A ต้องเป็น HN หลัก').toBe('PRIMARY');
    const st = readState() as State & { a4?: A4 };
    st.a4 ??= { steps: [] };
    const s4 = st.a4;
    const done = (step: string) => s4.steps.includes(step);
    const mark = (step: string) => { s4.steps.push(step); saveState(st); console.log(`  ✓ ${step} (${s4.vn ?? '-'} ${s4.rx ?? ''})`); };
    const rxNoText = st.rx?.rx?.split('-').pop() ?? '';

    if (!s4.vn) {
      if (s4.started) throw new Error('เคยเริ่มเปิด Visit ให้ A (a4) แล้ว (ไม่รู้ผล) — ตรวจ Visit ของ A ก่อน ห้ามเปิดซ้ำ');
      s4.started = true;
      saveState(st);
      await openTriagePage(page);
      const visit = await confirmOpenErVisit(page, await selectExistingPatient(page, a.hn), 'H01 - เงินสด');
      expect(visit.hn, 'Visit ใหม่ต้องเป็นของ A').toBe(a.hn);
      Object.assign(s4, { vn: visit.vn, en: visit.en });
      mark('open');
    }
    const visit = { hn: a.hn, vn: s4.vn!, en: s4.en! } as ErVisit;

    if (!done('remed')) {
      await gotoVisit(page, visit);
      await page.waitForTimeout(6_000);
      const search = page.getByRole('combobox', { name: /ค้นหา ยา/ }).first();
      if (!(await search.isVisible().catch(() => false))) await careMenu(page, 'One Day Order', main(page).getByRole('heading', { name: 'Order', exact: true }));
      await expect(search).toBeVisible({ timeout: 60_000 });
      await startClip(page, 'USE-1-Remed');
      const button = page.getByRole('button', { name: /Remed$/ }).first();
      await markEvidence(clicked(button, 'Remed'));
      await holdForClip(page, 1_500);
      await button.click();
      await clearEvidenceMarks(page);
      const dialog = page.getByRole('dialog').filter({ hasText: 'Re-medication from Prescription History' }).first();
      await expect(dialog).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(8_000);
      const drug = dialog.getByRole('row').filter({ hasText: /ASPIRIN/ }).filter({ visible: true }).first();
      await expect(drug, `Remed ต้องแสดงยา ASPIRIN จากใบยา ${rxNoText} ของ HN ${b.hn}`).toBeVisible({ timeout: 20_000 });
      // เลือกยา: checkbox ในแถวยา → ไม่มีก็ checkbox ของการ์ดใบยา
      let box = drug.locator('.ant-checkbox-input, input[type="checkbox"]').first();
      if (!(await box.count())) box = dialog.locator('.ant-checkbox-input, input[type="checkbox"]').filter({ visible: true }).first();
      if (!(await box.count())) {
        writeFileSync(path.join(path.dirname(STATE_FILE), 'REMED-USE-dialog.html'), await dialog.innerHTML());
        throw new Error('หน้าต่าง Remed: ไม่เจอช่องเลือกยา — ดู .cache/4503/REMED-USE-dialog.html');
      }
      await box.check({ force: true });
      await page.waitForTimeout(1_500);
      const confirm = dialog.getByRole('button', { name: /^Confirm/ }).first();
      console.log(`  ปุ่ม: ${norm(await confirm.innerText())}`);
      const fromB = dialog.getByText(new RegExp(`HN ${b.hn}`)).filter({ visible: true }).first();
      const marks = [expected(drug, 'เลือกยา ASPIRIN'), clicked(confirm, norm(await confirm.innerText()))];
      if (await fromB.isVisible().catch(() => false)) marks.unshift(expected(fromB, `ใบยาจาก HN รอง ${b.hn}`));
      await markEvidence(...marks);
      await holdForClip(page, 3_000);
      await snapEvidence(page, 'ข้อ 3 ใช้งาน เลือกยาใน Remed');
      await clearEvidenceMarks(page);
      const writes: string[] = [];
      const onReq = (req: import('@playwright/test').Request) => { const body = req.postData() ?? ''; const op = body.match(/"operationName"\s*:\s*"(\w+)"/)?.[1]; if (op || ['POST', 'PUT', 'PATCH'].includes(req.method())) writes.push(`${req.method()} ${new URL(req.url()).pathname}${op ? ` ${op}` : ''}`); };
      page.on('request', onReq);
      await confirm.click();
      await page.waitForTimeout(8_000);
      page.off('request', onReq);
      console.log(`  หลัง Confirm: ${[...new Set(writes)].join(' · ') || 'ไม่มีคำขอ'}`);
      const extra = page.getByRole('dialog').filter({ visible: true });
      if (await extra.count()) console.log(`  หน้าต่างที่เปิดอยู่หลัง Confirm: ${norm(await extra.last().innerText()).slice(0, 400)}`);
      const cart = main(page).getByRole('row').filter({ hasText: `[${ASA.code}]` }).filter({ visible: true }).first();
      await expect(cart, `หลัง Confirm ต้องมียา [${ASA.code}] ในตะกร้า`).toBeVisible({ timeout: 30_000 });
      console.log(`  แถวตะกร้า: ${norm(await cart.innerText()).slice(0, 300)}`);
      await markEvidence(expected(cart, 'ยาจาก Remed ลงตะกร้า'));
      await holdForClip(page, 3_000);
      await snapEvidence(page, 'ข้อ 3 ใช้งาน ยาลงตะกร้า');
      await clearEvidenceMarks(page);
      mark('remed');
    }
    if (!done('signed')) {
      await gotoVisit(page, visit);
      await startClip(page, 'USE-2-ส่งคำสั่ง');
      await submitOrders(page, [ASA.code], { resume: true });
      const row = main(page).getByRole('row').filter({ hasText: `[${ASA.code}]` }).filter({ visible: true }).first();
      console.log(`  ส่งคำสั่งแล้ว: ${norm(await row.innerText()).slice(0, 300)}`);
      await markEvidence(expected(row, 'ส่งคำสั่งยาแล้ว'));
      await holdForClip(page, 3_000);
      await snapEvidence(page, 'ข้อ 3 ใช้งาน ส่งคำสั่ง');
      await clearEvidenceMarks(page);
      mark('signed');
    }
    if (!s4.rx) {
      await startClip(page, 'USE-3-ใบยา');
      const p = await openCreatePage(page, a.hn);
      expect(p.found, `HN ${a.hn} ต้องอยู่แท็บ Order รอยืนยัน (ห้องยาชั้น 1)`).toBe(true);
      const c = await createRx(page);
      expect(c.id, `สร้างใบยาไม่สำเร็จ: ${c.status} ${c.body}`).toBeTruthy();
      s4.rx = c.id;
      mark('rx');
    }
    if (!done('packed')) {
      await openRx(page, a.hn, s4.rx!, 'ใบยารอจัด');
      expect(await rxStep(page, s4.rx!, 'จัดยาแล้ว', 'pack'), 'จัดยาแล้ว').toBeLessThan(300);
      await openRx(page, a.hn, s4.rx!, 'ใบยาจัดแล้ว');
      expect(await rxStep(page, s4.rx!, 'ยืนยันรอจ่าย', 'verify'), 'ยืนยันรอจ่าย').toBeLessThan(300);
      mark('packed');
    }
    if (!done('paid')) {
      await startClip(page, 'USE-4-ชำระเงิน');
      const items = await chargeItems(page, a.hn, s4.vn!);
      const due = await amountDue(page);
      await holdForClip(page, 2_500);
      await snapEvidence(page, `ข้อ 3 ใช้งาน การเงิน ยอดต้องชำระ ${due.toFixed(2)}`);
      await clearEvidenceMarks(page);
      expect(due, 'สิทธิเงินสด: ยา ASPIRIN ต้องมียอดให้ชำระ').toBeGreaterThan(0);
      const paid = await payAllInCash(page);
      s4.pay = `${items.join(' | ').slice(0, 260)} · ยอด ${due.toFixed(2)} → ใบแจ้งหนี้ ${paid.invoiceId} · ชำระเงินสด ${paid.amount.toFixed(2)} ใบเสร็จ ${paid.receiptId}`;
      console.log(`  การเงิน: ${s4.pay}`);
      await page.waitForTimeout(5_000);
      await snapEvidence(page, 'ข้อ 3 ใช้งาน หลังชำระเงิน');
      mark('paid');
    }
    if (!done('dispensed')) {
      await startClip(page, 'USE-5-จ่ายยา');
      const call = await callQueue(page, a.hn, s4.rx!);
      console.log(`  เรียกคิว → ${call.status}`);
      await openRx(page, a.hn, s4.rx!, 'ใบรอจ่าย');
      const d = await dispenseOpenRx(page, s4.rx!);
      expect(d.status, 'จ่ายยา (dispense)').toBeLessThan(300);
      const row = await tabRow(page, 'จ่ายยาแล้ว', a.hn, s4.rx!.split('-').pop());
      expect(row, `ใบยา ${s4.rx} ต้องอยู่แท็บ จ่ายยาแล้ว`).toBeTruthy();
      await markEvidence(expected(row!, 'จ่ายยาแล้ว'));
      await holdForClip(page, 3_000);
      await snapEvidence(page, `ข้อ 3 ใช้งาน ใบยา ${s4.rx} จ่ายยาแล้ว`);
      await clearEvidenceMarks(page);
      mark('dispensed');
    }
    if (!done('closed')) { console.log(`  ${await closeRegVisit(page, a.hn, s4.vn!)}`); mark('closed'); }
    await startClip(page, 'after');
  });
});
