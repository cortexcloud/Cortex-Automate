import { type Locator, type Page } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gotoErDashboard } from '../../../helpers/functions/er';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { alerted, clearEvidenceMarks, clicked, expected, filled, makeRunner, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { fetchLinks } from '../../../helpers/functions/patient-link';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';
import { careMenu, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-3932 เช็กเพิ่มที่ผู้ใช้ฝาก 30 พ.ย. 2026 "มีปัญหาจริงไหม" — **อ่านอย่างเดียว** (ไม่กดบันทึก / ไม่เปิด Visit / ไม่สั่งยา)
//   ข้อ 1 U/D มีในประวัติทางการแพทย์แต่ไม่ขึ้น banner หลัง Merge HN · ข้อ 2 ประวัติการรักษาไม่แสดงแท็บ ค่าใช้จ่าย
// REF (ก่อนเชื่อมโยง) = ค่าที่ HN เจ้าของ · CHK (หลังเชื่อมโยง) = ค่าที่เปิดจาก HN หลัก A → เทียบกันด้วยบัญชีเดียวกัน (Super_User)
// ผล: .cache/3932/extra-<ระบบ>-<REF|CHK>.json · รัน: npm run card:prod -- --headed --grep "@SBH-3932-EXTRA-REF( |$)"

const CACHE = path.join(__dirname, '../../../.cache/3932');
type Person = { hn: string; en?: string; vn?: string };
const people = () => JSON.parse(readFileSync(path.join(CACHE, `state-${SYSTEM}.json`), 'utf8')) as Record<string, Person>;
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

async function openView(page: Page, hn: string, view: string) {
  await expect(async () => {
    await page.goto(`/cortex/next/patients/${hn}?views=${view}`);
    await expect(page.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
  }, `เปิด ${view} ของ HN ${hn}`).toPass({ timeout: 200_000 });
  await page.waitForTimeout(10_000);
  await page.mouse.move(1150, 720);
}

const udBox = (page: Page) => page.getByText('U/D:', { exact: true }).first().locator('xpath=..');

/** คำขอ graphql เรื่อง U/D (ชื่อ operation · variables · จำนวน / ชื่อโรคที่ตอบ) — ไม่เก็บ header */
function recordUd(page: Page): string[] {
  const log: string[] = [];
  page.on('response', async (res) => {
    const body = res.request().postData() ?? '';
    if (!res.url().endsWith('/graphql') || !/UnderlyingDisease/i.test(body)) return;
    const op = body.match(/(?:query|mutation)\s+(\w+)/)?.[1] ?? '?';
    const vars = JSON.stringify((JSON.parse(body) as { variables?: unknown }).variables ?? {});
    log.push(`${op} ${vars} → ${res.status()} ${norm(await res.text().catch(() => '')).slice(0, 500)}`);
  });
  return log;
}

/** แท็บของ Encounter ในประวัติการรักษา: ชื่อทุกแท็บใน DOM + ชื่อในเมนู "…" ท้ายแถบ (แท็บที่ล้นจอ) */
async function encounterTabs(page: Page, en: string): Promise<{ found: boolean; tabs: string[]; more: string[]; bar?: Locator; cost?: Locator }> {
  const row = page.getByRole('main').getByText(en, { exact: true }).first();
  if (!(await row.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false))) return { found: false, tabs: [], more: [] };
  await row.click();
  await page.waitForTimeout(8_000);
  const bar = page.locator('.ant-tabs-nav').filter({ has: page.getByRole('tab', { name: /^(ER Summary|Timeline)$/ }) }).filter({ visible: true }).last();
  await expect(bar, `แถบแท็บของ ${en}`).toBeVisible({ timeout: 30_000 });
  const tabs = (await bar.getByRole('tab').allInnerTexts()).map(norm);
  const hidden = (await bar.getByRole('tab').evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim())));
  const names = [...new Set([...tabs, ...hidden].filter(Boolean))];
  let more: string[] = [];
  const moreBtn = bar.locator('.ant-tabs-nav-more').filter({ visible: true }).first();
  if (await moreBtn.isVisible().catch(() => false)) {
    await moreBtn.hover();
    const menu = page.locator('.ant-tabs-dropdown:visible').first();
    if (await menu.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) more = (await menu.locator('li').allInnerTexts()).map(norm);
  }
  const cost = bar.getByRole('tab', { name: 'ค่าใช้จ่าย' }).first();
  return { found: true, tabs: names, more, bar, cost: (await cost.count()) ? cost : undefined };
}

async function inspect(page: Page, mode: 'REF' | 'CHK') {
  const st = people();
  const A = st.P1;
  const B = st.S1;
  const auth = trackAuthorization(page);
  const ud = recordUd(page);
  await gotoErDashboard(page);
  const links = await fetchLinks(page, auth(), A.hn);
  expect(links.role, mode === 'REF' ? 'REF ต้องรันก่อนเชื่อมโยง' : 'CHK ต้องรันขณะ A เป็น HN หลัก').toBe(mode === 'REF' ? 'NONE' : 'PRIMARY');
  if (mode === 'CHK') expect((links.secondaries ?? []).map((s) => s.hn), 'B ต้องเป็น HN รองของ A').toContain(B.hn);
  const r = makeRunner(page);
  const out: Record<string, unknown> = { mode, at: new Date().toISOString(), A: A.hn, B: B.hn };
  const owner = mode === 'REF' ? B : A; // หน้าที่ต้องเห็น U/D ของ B
  const who = mode === 'REF' ? 'B (HN เจ้าของ)' : 'A (HN หลัก)';

  await openView(page, owner.hn, 'patientHistory');
  await startClip(page, `${mode}-UD`);
  await r.soft(`ข้อ 1 ${mode} — ${who} ${owner.hn}: U/D I10 ในประวัติทางการแพทย์ และบน banner`, async () => {
    const inMenu = page.getByRole('main').getByText(/I10\b|Essential \(primary\) hypertension/i).filter({ visible: true });
    const boxes: Locator[] = [];
    for (let i = 0; i < Math.min(await inMenu.count(), 10); i++) {
      const b = await inMenu.nth(i).boundingBox();
      if (b && b.y > 118) boxes.push(inMenu.nth(i));
    }
    const banner = norm(await udBox(page).innerText());
    out.ud = { page: owner.hn, inMenu: boxes.length > 0, menuText: boxes.length ? norm(await boxes[0].innerText()) : '', banner, api: ud };
    console.log(`  ข้อ 1 ${mode} HN ${owner.hn}: ประวัติทางการแพทย์ ${boxes.length ? 'มี' : 'ไม่มี'} U/D · banner "${banner}"`);
    for (const line of ud) console.log(`    API ${line}`);
    await markEvidence(...(boxes.length ? [expected(boxes[0], 'U/D ในประวัติทางการแพทย์')] : []), expected(udBox(page), `U/D บน banner · จริง: ${banner}`));
    await snapEvidence(page, `ข้อ 1 ${mode} U-D ประวัติและ banner`);
  });

  const targets: [string, Person, Person][] = mode === 'REF'
    ? [['B เปิดจาก B เอง', B, B], ['A เปิดจาก A เอง', A, A]]
    : [['B เปิดจาก A (HN หลัก)', A, B], ['A เปิดจาก A เอง', A, A]];
  const costs: unknown[] = [];
  for (const [label, pagePerson, enc] of targets) {
    await openView(page, pagePerson.hn, 'medicalRecordHistory');
    await startClip(page, `${mode}-cost-${costs.length + 1}`);
    await r.soft(`ข้อ 2 ${mode} — Encounter ของ ${label} (${enc.en}): แท็บ ค่าใช้จ่าย`, async () => {
      for (const name of ['OPD', 'IPD', 'ER']) {
        const box = page.getByRole('main').getByRole('checkbox', { name, exact: true }).first();
        if ((await box.count()) && !(await box.isChecked())) await box.check();
      }
      await page.waitForTimeout(4_000);
      const t = await encounterTabs(page, enc.en!);
      const hasCost = t.tabs.includes('ค่าใช้จ่าย') || t.more.includes('ค่าใช้จ่าย');
      costs.push({ label, page: pagePerson.hn, en: enc.en, found: t.found, tabs: t.tabs, more: t.more, hasCost });
      console.log(`  ข้อ 2 ${mode} ${label}: พบ Encounter ${t.found} · แท็บ [${t.tabs.join(' | ')}] · ใน "…" [${t.more.join(' | ')}] · ค่าใช้จ่าย ${hasCost ? 'มี' : 'ไม่มี'}`);
      expect(t.found, `ต้องพบ Encounter ${enc.en}`).toBe(true);
      const row = page.getByRole('main').getByText(enc.en!, { exact: true }).first();
      await markEvidence(clicked(row), expected(t.bar!, hasCost ? 'มีแท็บ ค่าใช้จ่าย' : 'ต้องมีแท็บ ค่าใช้จ่าย · จริง: ไม่มี'));
      await snapEvidence(page, `ข้อ 2 ${mode} แท็บ ${costs.length}`);
    });
    await page.mouse.move(1150, 720);
  }
  out.cost = costs;
  writeFileSync(path.join(CACHE, `extra-${SYSTEM}-${mode}.json`), JSON.stringify(out, null, 2));
  await startClip(page, 'after');
  r.finish();
}

/** ยาที่ใช้เทียบ CDSS: [รหัส, ชื่อที่แพ้, เหตุผล] */
const CDSS_DRUGS: [string, string, string][] = [
  ['med0000006', 'lincomycin', 'แพ้เฉพาะที่ HN รอง B · ยามีชื่อสามัญในวงเล็บ'],
  ['MED0000130', 'lincomycin', 'แพ้เฉพาะที่ HN รอง B · รหัสยาของโรงพยาบาล'],
  ['med0000030', 'paracetamol', 'A และ B แพ้ทั้งคู่ · ยาสูตรผสม'],
  ['MED0000618', 'paracetamol', 'A และ B แพ้ทั้งคู่ · รหัสยาของโรงพยาบาล'],
];

/**
 * ข้อ 3 Remed + ข้อ 4 CDSS ใน Visit ที่เปิดอยู่ของ HN หลัก A — รันได้ทั้งขณะเชื่อมโยง (LINKED) และหลังยกเลิก (UNLINKED) เพื่อเทียบ
 * **ไม่กดเพิ่มลงตะกร้า / ไม่ส่งคำสั่ง / ไม่กด Confirm ใน Remed** · จดคำขอที่เกี่ยวข้องและคำสั่งเขียนข้อมูล (ไม่เก็บ header)
 */
async function inspectOrder(page: Page) {
  const st = people();
  const visit = st.A2 as Required<Person>;
  expect(visit?.vn, 'ต้องเปิด Visit ของ A ก่อน (@SBH-3932-PROD-OPEN-A2)').toBeTruthy();
  const api: string[] = [];
  const writes: string[] = [];
  page.on('response', async (res) => {
    const req = res.request();
    const url = new URL(res.url());
    if (!/-api\//.test(url.pathname)) return;
    const body = req.postData() ?? '';
    const op = body.match(/(?:query|mutation)\s+(\w+)/)?.[1] ?? '';
    if (/mutation\s/.test(body) || ['PUT', 'PATCH', 'DELETE'].includes(req.method())) writes.push(`${req.method()} ${url.pathname} ${op}`);
    if (!/cdss|allerg|prescription/i.test(`${url.pathname} ${op}`)) return;
    const vars = url.pathname.endsWith('/graphql') ? JSON.stringify((JSON.parse(body || '{}') as { variables?: unknown }).variables ?? {}).slice(0, 300) : body.slice(0, 300);
    api.push(`${req.method()} ${url.pathname}${url.search.slice(0, 300)} ${op} ${vars} → ${res.status()} ${norm(await res.text().catch(() => '')).slice(0, 600)}`);
  });
  const auth = trackAuthorization(page);
  const openOrder = async () => {
    await gotoVisit(page, { hn: visit.hn, vn: visit.vn, en: visit.en });
    await page.waitForTimeout(6_000);
    const search = page.getByRole('combobox', { name: /ค้นหา ยา/ }).first();
    if (!(await search.isVisible().catch(() => false))) await careMenu(page, 'One Day Order', page.getByRole('main').getByRole('heading', { name: 'Order', exact: true }));
    await expect(search).toBeVisible({ timeout: 60_000 });
    return search;
  };
  const r = makeRunner(page);
  await openOrder();
  const links = await fetchLinks(page, auth(), visit.hn);
  const mode = links.role === 'PRIMARY' ? 'LINKED' : 'UNLINKED';
  expect(['PRIMARY', 'NONE'], `role ของ A (${links.role})`).toContain(links.role);
  console.log(`  โหมด ${mode} · A ${visit.hn} role ${links.role} · ${visit.vn}`);
  const out: Record<string, unknown> = { mode, at: new Date().toISOString(), visit };

  // ── ข้อ 3 Remed: เปิดหน้าต่างดูอย่างเดียว ──
  await startClip(page, `${mode}-Remed`);
  let from = api.length;
  await r.soft(`ข้อ 3 ${mode} — ปุ่ม Remed ใน One Day Order: หน้าต่างประวัติใบยา + HN ที่ส่ง`, async () => {
    const button = page.getByRole('button', { name: /Remed$/ }).first();
    await expect(button).toBeVisible({ timeout: 20_000 });
    await markEvidence(clicked(button, 'Remed'));
    await snapEvidence(page, `ข้อ 3 ${mode} ก่อนกด Remed`);
    await button.click();
    const dialog = page.getByRole('dialog').filter({ hasText: 'Re-medication from Prescription History' }).first();
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(8_000);
    await clearEvidenceMarks(page);
    const text = norm(await dialog.innerText());
    const calls = api.slice(from).filter((l) => /prescription/i.test(l));
    out.remed = { text: text.slice(0, 600), api: calls };
    console.log(`  ข้อ 3 ${mode}: ${text.slice(0, 260)}`);
    for (const line of calls) console.log(`    API ${line.slice(0, 520)}`);
    await markEvidence(expected(dialog, 'หน้าต่าง Remed (ดูอย่างเดียว)'));
    await snapEvidence(page, `ข้อ 3 ${mode} หน้าต่าง Remed`);
    await dialog.getByRole('button', { name: /^(Cancel|ยกเลิก)$/ }).first().click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });
  });
  await clearEvidenceMarks(page);

  // ── ข้อ 4 CDSS ──
  const results: unknown[] = [];
  for (const [code, drug, why] of CDSS_DRUGS) {
    const search = await openOrder();
    await startClip(page, `${mode}-CDSS-${code}`);
    from = api.length;
    await r.soft(`ข้อ 4 ${mode} — ${code} ${drug}: ปุ่ม การแพ้ยา`, async () => {
      const banner = norm(await page.getByText('แพ้ยา:', { exact: true }).first().locator('xpath=..').innerText());
      await search.fill(code);
      const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: `[${code}]` }).first();
      await expect(option, `ต้องค้นเจอ ${code}`).toBeVisible({ timeout: 30_000 });
      const picked = norm(await option.innerText());
      await markEvidence(filled(search), clicked(option));
      await snapEvidence(page, `ข้อ 4 ${mode} ก่อนเลือก ${code}`);
      await option.click();
      await page.waitForTimeout(12_000);
      await clearEvidenceMarks(page);
      const button = page.getByRole('button', { name: 'การแพ้ยา', exact: true }).first();
      await expect(button, 'แถบไอคอนของรายละเอียดยาต้องมีปุ่ม การแพ้ยา').toBeVisible({ timeout: 20_000 });
      const enabled = await button.isEnabled();
      let popover = '';
      const overlay = page.locator('.ant-popover:visible').filter({ hasText: 'การแพ้ยา' }).last();
      if (enabled) {
        await button.click({ force: true });
        await page.waitForTimeout(3_000);
        popover = (await overlay.isVisible().catch(() => false)) ? norm(await overlay.innerText()) : '';
      }
      const warned = new RegExp(drug, 'i').test(popover);
      results.push({ code, drug, why, picked, banner, enabled, popover, warned, api: api.slice(from) });
      console.log(`  ข้อ 4 ${mode} ${code} "${picked.slice(0, 90)}" · banner "${banner}" · ปุ่มการแพ้ยา ${enabled ? 'กดได้' : 'กดไม่ได้'} · "${popover.slice(0, 160)}" → ${warned ? 'เตือน' : 'ไม่เตือน'}`);
      for (const line of api.slice(from).filter((l) => /cdss|medication.*allerg|allerg.*medication/i.test(l))) console.log(`    API ${line.slice(0, 420)}`);
      if (warned) await markEvidence(clicked(button), alerted(overlay, `เตือนแพ้ ${drug}`));
      else await markEvidence(expected(button, `ต้องเตือนแพ้ ${drug} · จริง: ไม่เตือน`));
      await snapEvidence(page, `ข้อ 4 ${mode} หลังเลือก ${code}`);
    });
    await clearEvidenceMarks(page);
  }
  out.cdss = results;
  out.writes = [...new Set(writes)];
  console.log(`  คำสั่งเขียนข้อมูลที่เห็นระหว่างเช็ก: ${writes.length ? [...new Set(writes)].join(' · ') : 'ไม่มี'}`);
  writeFileSync(path.join(CACHE, `extra-${SYSTEM}-order-${mode}.json`), JSON.stringify(out, null, 2));
  await startClip(page, 'after');
  r.finish();
}

test.describe(`SBH-3932 เช็ก CDSS (${SYSTEM})`, () => {
  test.describe.configure({ timeout: 600_000 });
  test.use({ storageState: authFile('Doctor') });
  test('Remed + CDSS แพ้ยา ใน Visit ของ HN หลัก (Doctor · ไม่สั่งยา)', { tag: ['@SBH-3932-EXTRA-CDSS'] }, async ({ page }) => inspectOrder(page));
});

test.describe(`SBH-3932 เช็กเพิ่มหลัง Merge HN (${SYSTEM})`, () => {
  test.skip(!existsSync(path.join(CACHE, `state-${SYSTEM}.json`)), 'ยังไม่มี state ผู้ป่วย');
  test.describe.configure({ timeout: 900_000 });

  test('ก่อนเชื่อมโยง: ค่าอ้างอิง U/D + แท็บค่าใช้จ่าย (อ่านอย่างเดียว)', { tag: ['@SBH-3932-EXTRA-REF'] }, async ({ page }) => inspect(page, 'REF'));
  test('หลังเชื่อมโยง: U/D + แท็บค่าใช้จ่ายที่ HN หลัก (อ่านอย่างเดียว)', { tag: ['@SBH-3932-EXTRA-CHK'] }, async ({ page }) => inspect(page, 'CHK'));
});
