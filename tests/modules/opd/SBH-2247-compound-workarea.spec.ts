import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { payAllInCash, gotoCashierAccount } from '../../../helpers/functions/cashier';
import { checkStep, clicked, expected, filled, alerted, hideCompareTable, makeRunner, markEvidence, showCompareTable, snapEvidence, clearEvidenceMarks, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { addCompound, addNormal, openOrder, preparePatient, saveState, sendOrders, useLayout, type Visit } from '../../../helpers/functions/compound-order';
import {
  actionButton, compoundFilter, compoundParentRows, compoundToggles, createButton, drugRows, gotoList, lastNotice, listRows, openOrderOf, openRx, quickSelect,
  rowsOfHn, rxAction, rxRow, searchHn, selectedWorkArea, submitCreate, tabNames, tabOf, WA_NAME, waItem, waitList, waSwitch, type WorkArea,
} from '../../../helpers/functions/pharmacy-workarea';
import { gotoPharmacy } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-2247 [Pharmacy] Compound medicine Improvement: Work space ห้องผสมยา
// EXE SBH-4943 · HPY SBH-4944 (TC-001–022 = SBH-4947–4968) · UHP SBH-4945 (TC-023–024 = SBH-4969–4970) · EDG SBH-4946 (TC-025–026 = SBH-4971–4972)
// รันบน SBH Dev (ผู้ใช้สั่ง 16 ธ.ค. 2026 "ทดสอบการ์ด SBH-2247 บน SBH Dev … สร้างคนไข้ตามที่ต้องใช้งานได้เลย") · บัญชี Super_User · คลิปแยกต่อ TC (R61)
// ผู้ป่วย (ร่าง test-cases/drafts/SBH-2247_testcase_draft.md): A=ก. ยาผสม Preset · B=ข. Mixed · C=ค. Mixed · D=ง. ยาปกติล้วน · E=จ. ยาผสมกำหนดเอง · F=ฉ. ยาผสม 2 + ยาปกติ 1
// ขั้นเตรียม: SBH2247_WHO=A,B,… สร้างทีละราย (จด .cache/2247/state.json · รายที่มีแล้วข้าม)

const STATE = '.cache/2247/state.json';
const DRUG_A = 'MED0000316'; // FLUOROURACIL 500 MG/10 ML — compoundable + สูตร FML-000001
const DRUG_B = '1031095'; // FLUOROURACIL — compoundable (กำหนดส่วนผสมเอง)
const VEHICLE = 'MED0002333'; // NSS 500 mL
const PRESET = 'FLUOROURACIL Test 1'; // FML-000001
// ฉ. ยาผสมตัวที่ 2 = 1031095 + สารน้ำ VEHICLE_2 (NSS ซ้ำกับตัวแรก = Drug Alert 2 แถววนไม่ปิด · medtest0000001 ไม่มีหน่วยผสม — 16 ธ.ค.)
const VEHICLE_2 = 'MED0001198'; // NSS 0.9% 500 ML ขวดใส (Vehicle จาก SBH-2246)
const NORMAL = 'MED0000619'; // PARACETAMOL 500 MG TABLET

type Key = 'A' | 'B' | 'C' | 'D' | 'E' | 'E2' | 'F' | 'R';
const PLAN: Record<Key, { label: string; preset?: number; custom?: number; normal?: boolean; drug?: string }> = {
  A: { label: 'ก. ยาผสม Preset', preset: 1 },
  B: { label: 'ข. Mixed', preset: 1, normal: true },
  C: { label: 'ค. Mixed', preset: 1, normal: true },
  D: { label: 'ง. ยาปกติล้วน', normal: true },
  E: { label: 'จ. ยาผสมกำหนดเอง', custom: 1 },
  // จ. รายแรก (E) ใช้ 1031095 = "ไม่ Stock" ในคลังยา A → สร้างใบยาได้ 400 "warehouse is not allowed for pharmacy room" (16 ธ.ค.) → จ. รายใหม่ใช้ยาที่มีสต็อก
  E2: { label: 'จ. ยาผสมกำหนดเอง ยามีสต็อก', custom: 1, drug: DRUG_A },
  F: { label: 'ฉ. ยาผสม 2 + ยาปกติ', preset: 1, custom: 1, normal: true },
  R: { label: 'ซ้อม ยาผสม Preset', preset: 1 }, // ผู้ใช้อนุญาต 16 ธ.ค. — ซ้อมขั้นที่เขียนข้อมูลก่อนรันกับ ก.
};
type State = Partial<Record<Key, Visit & { ordered?: boolean }>>;
const readState = (): State => (fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as State) : {});

test.describe('SBH-2247 Work Area ห้องผสมยา (SBH Dev)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cortex.opd-order-layout.v1', 'existing'));
  });

  test('เตรียม ผู้ป่วย + Order ยา', { tag: ['@SBH-2247-PREP'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
    test.setTimeout(40 * 60_000);
    const who = (process.env.SBH2247_WHO ?? '').split(',').filter(Boolean) as Key[];
    expect(who.length, 'ระบุ SBH2247_WHO=A,B,…').toBeGreaterThan(0);
    for (const k of who) {
      const plan = PLAN[k];
      await startClip(page, `เตรียม-${k}`);
      let st = readState();
      let v = st[k];
      if (!v) {
        v = await preparePatient(page, `SBH-2247 ${plan.label}`, `Wa2247${k}`);
        st = readState();
        st[k] = v;
        saveState(STATE, st);
      }
      console.log(`  ${k} ${plan.label}: HN ${v.hn} · ${v.vn} · EN ${v.en}`);
      if (v.ordered) continue;
      const visit = v;
      await checkStep(page, `เตรียม ${plan.label} สั่งยาแล้วส่งคำสั่ง`, async () => {
        await openOrder(page, visit, true);
        await page.waitForTimeout(3_000);
        // รอบก่อนล้มกลางทาง — ยาผสมที่อยู่ในตะกร้า (ฉบับร่าง) แล้วไม่สั่งซ้ำ
        const cart = async (re: RegExp) => page.locator('tr').filter({ hasText: 'Compound' }).filter({ hasText: re }).count();
        const havePreset = await cart(new RegExp(PRESET));
        const haveCustom = (await page.locator('tr').filter({ hasText: 'Compound' }).count()) - havePreset;
        for (let i = havePreset; i < (plan.preset ?? 0); i++) await addCompound(page, DRUG_A, { preset: PRESET });
        for (let i = haveCustom; i < (plan.custom ?? 0); i++) await addCompound(page, plan.drug ?? DRUG_B, { vehicle: k === 'F' ? VEHICLE_2 : VEHICLE });
        if (plan.normal) await addNormal(page, NORMAL, 'PARACETAMOL 500 MG TABLET');
        else await useLayout(page, false).catch(() => undefined);
        const main = page.getByRole('main');
        await markEvidence(expected(main.getByRole('button', { name: /ส่ง Order|ส่งคำสั่ง/ }).first()));
        await snapEvidence(page, `ก่อนกด — ส่งคำสั่ง ${k}`);
        await sendOrders(page);
      });
      st = readState();
      st[k] = { ...visit, ordered: true };
      saveState(STATE, st);
    }
  });

  // ---------- ชุด TC ตามลำดับรันในร่าง (G1–G9) · รันทีละกลุ่ม `--grep @SBH-2247-G<n>` · คลิปแยกต่อ TC ----------
  // ใบยาที่สร้างจด .cache/2247/rx.json (รันซ้ำไม่สร้างซ้ำ) · SBH2247_ONLY=TC-010,… = เฉพาะ TC

  test('G1 TC-001–004 Work Area + แท็บ Workflow (อ่านอย่างเดียว)', { tag: ['@SBH-2247', '@SBH-2247-G1'] }, async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const { soft, finish } = await begin(page);
    const main = page.getByRole('main');

    if (want('TC-001')) {
      await gotoList(page, 'central');
      await startClip(page, 'TC-001');
      await soft(tc(1, 'สลับ Work Area ห้องยากลาง ↔ ห้องผสมยา'), async () => {
        const sw = waSwitch(page);
        await expect(sw).toBeVisible();
        const s0 = await selectedWorkArea(page);
        await markEvidence(expected(sw, `ปุ่มสลับ Work Area (เลือก ${s0})`));
        await snapEvidence(page, 'TC-001 ก่อนกด ห้องผสมยา');
        await waItem(page, 'compound').click();
        await expect(waItem(page, 'compound')).toHaveClass(/ant-segmented-item-selected/);
        await waitList(page);
        const s1 = await selectedWorkArea(page);
        const u1 = /workArea=compound/.test(page.url());
        const t1 = await tabNames(page);
        await markEvidence(clicked(waItem(page, 'compound'), 'ไฮไลต์ ห้องผสมยา'), expected(tabOf(page, 'ใบยารอผสม'), 'แท็บของห้องผสมยา'));
        await snapEvidence(page, 'TC-001 หลังกด ห้องผสมยา');
        await clearEvidenceMarks(page);
        await waItem(page, 'central').click();
        await expect(waItem(page, 'central')).toHaveClass(/ant-segmented-item-selected/);
        await waitList(page);
        const s2 = await selectedWorkArea(page);
        const u2 = !/workArea=compound/.test(page.url()); // ห้องยากลาง = ค่าตั้งต้น URL ไม่มี workArea
        const t2 = await tabNames(page);
        await showCompareTable(page, 'TC-001 สลับ Work Area', ['Expected', 'หน้าจอ'], [
          row('มีปุ่มสลับที่หัวหน้า จัดรายการสั่งยา', 'ห้องยากลาง | ห้องผสมยา', 'ห้องยากลาง | ห้องผสมยา', true),
          row('กด ห้องผสมยา', 'ไฮไลต์ ห้องผสมยา + แท็บห้องผสมยา', `ไฮไลต์ ${s1} · URL workArea=${u1 ? 'compound' : '?'} · มีแท็บใบยารอผสม ${t1.includes('ใบยารอผสม') ? 'ใช่' : 'ไม่'}`, s1 === 'ห้องผสมยา' && u1 && t1.includes('ใบยารอผสม')),
          row('กด ห้องยากลาง', 'ไฮไลต์ ห้องยากลาง + แท็บห้องยากลาง', `ไฮไลต์ ${s2} · URL ${u2 ? 'ไม่มี workArea=compound' : 'ยังเป็น compound'} · มีแท็บใบยาจัดแล้ว ${t2.includes('ใบยาจัดแล้ว') ? 'ใช่' : 'ไม่'}`, s2 === 'ห้องยากลาง' && u2 && t2.includes('ใบยาจัดแล้ว')),
        ], { side: 'bottom' });
        await markEvidence(clicked(waItem(page, 'central'), 'ไฮไลต์ ห้องยากลาง'), expected(tabOf(page, 'ใบยาจัดแล้ว'), 'แท็บของห้องยากลาง'));
        expect([s1, s2]).toEqual(['ห้องผสมยา', 'ห้องยากลาง']);
        expect(u1 && u2 && t1.includes('ใบยารอผสม') && t2.includes('ใบยาจัดแล้ว')).toBe(true);
      });
      await hideCompareTable(page);
    }

    if (want('TC-002')) {
      await gotoList(page, 'central');
      await startClip(page, 'TC-002');
      await soft(tc(2, 'กดเมนูเตรียมยา Compound IV แล้วไปจัดรายการสั่งยา ห้องผสมยา'), async () => {
        await page.mouse.click(18, 18); // ปุ่ม ≡ มุมซ้ายบน
        const item = page.locator('li[role=menuitem]').filter({ hasText: 'เตรียมยา Compound IV' }).first();
        if (!(await item.isVisible().catch(() => false))) await page.locator('li.ant-menu-submenu').filter({ has: item }).last().locator('.ant-menu-submenu-title').first().click();
        await expect(item).toBeVisible({ timeout: 10_000 });
        await item.scrollIntoViewIfNeeded();
        await markEvidence(clicked(item, 'เมนู เตรียมยา Compound IV'));
        await snapEvidence(page, 'TC-002 ก่อนกด เมนู');
        await clearEvidenceMarks(page);
        await item.click();
        await expect(page).toHaveURL(/medication-orders.*workArea=compound/, { timeout: 60_000 });
        await expect(waItem(page, 'compound')).toHaveClass(/ant-segmented-item-selected/, { timeout: 60_000 });
        await page.mouse.move(1000, 700);
        await waitList(page);
        const title = main.getByText('จัดรายการสั่งยา', { exact: true }).first();
        const old = await main.getByText('เตรียมยา Compound IV').filter({ visible: true }).count();
        await showCompareTable(page, 'TC-002 หลังกดเมนู เตรียมยา Compound IV', ['Expected', 'หน้าจอ'], [
          row('หน้าที่เปิด', 'จัดรายการสั่งยา', (await title.isVisible()) ? 'จัดรายการสั่งยา' : '-', await title.isVisible()),
          row('Work Area ที่เลือก', 'ห้องผสมยา', await selectedWorkArea(page), (await selectedWorkArea(page)) === 'ห้องผสมยา'),
          row('หน้าเตรียมยา Compound IV แบบเดิม', 'ไม่แสดง', old ? 'แสดง' : 'ไม่แสดง', old === 0),
        ], { side: 'bottom' });
        await markEvidence(expected(title, 'หน้าจัดรายการสั่งยา'), expected(waItem(page, 'compound'), 'Work Area ห้องผสมยา'));
        expect(await selectedWorkArea(page)).toBe('ห้องผสมยา');
        expect(old).toBe(0);
      });
      await hideCompareTable(page);
    }

    const flow = async (wa: WorkArea, n: number, want_: string[], mustNot: string[]) => {
      await gotoList(page, wa);
      await startClip(page, `TC-00${n}`);
      await soft(tc(n, `แท็บ Workflow ของ Work Area ${WA_NAME[wa]}`), async () => {
        const tabs = await tabNames(page);
        const head = tabs.slice(0, want_.length);
        const rows = want_.map((t, i) => row(`แท็บที่ ${i + 1}`, t, head[i] ?? '-', head[i] === t));
        for (const m of mustNot) rows.push(row(`ไม่มีแท็บ ${m}`, 'ไม่มี', tabs.includes(m) ? 'มี' : 'ไม่มี', !tabs.includes(m)));
        rows.push({ label: 'แท็บทั้งหมดบนจอ', values: ['-', tabs.join(' · ')], same: true, result: 'บันทึกไว้' });
        await markEvidence(expected(main.getByRole('tablist').first(), `แท็บ ${WA_NAME[wa]}`));
        await showCompareTable(page, `TC-00${n} แท็บ Workflow ${WA_NAME[wa]} (Expected ตามการ์ด)`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom' });
        expect(rows.filter((r) => !r.same).map((r) => `${r.label}: Expected ${r.values[0]} · จริง ${r.values[1]}`), 'แท็บต้องตรง Expected').toEqual([]);
      });
      await hideCompareTable(page);
    };
    if (want('TC-003')) await flow('central', 3, ['Order รอยืนยัน', 'ใบยารอจัด', 'ใบยาจัดแล้ว', 'ใบจ่าย', 'จ่ายยาแล้ว'], ['ใบยารอผสม', 'ใบยาผสมแล้ว']);
    if (want('TC-004')) await flow('compound', 4, ['Order รอยืนยัน', 'ใบยารอจัด', 'ใบยารอผสม', 'ใบยาผสมแล้ว', 'ใบจ่าย', 'จ่ายยาแล้ว'], ['ใบยาจัดแล้ว']);
    await startClip(page, 'after');
    finish();
  });

  test('G2 TC-005–007 Order รอยืนยัน · Label · Filter (อ่านอย่างเดียว)', { tag: ['@SBH-2247', '@SBH-2247-G2'] }, async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const { soft, finish, st } = await begin(page);
    const [A, C, D] = [need(st, 'A'), need(st, 'C'), need(st, 'D')];
    const who = `ก. ${A.hn} · ค. ${C.hn} · ง. ${D.hn}`;

    if (want('TC-005')) {
      await gotoList(page, 'central');
      await startClip(page, 'TC-005');
      await soft(tc(5, 'Order รอยืนยันแสดงรายการเท่ากันทั้งสอง Work Area'), async () => {
        const central = await listRows(page);
        await markEvidence(expected(tabOf(page, 'Order รอยืนยัน'), `ห้องยากลาง ${central.length} รายการ`), rowsOfHn(page, A.hn).first(), rowsOfHn(page, C.hn).first(), rowsOfHn(page, D.hn).first());
        await snapEvidence(page, 'TC-005 ห้องยากลาง');
        await clearEvidenceMarks(page);
        await waItem(page, 'compound').click();
        await expect(tabOf(page, 'Order รอยืนยัน')).toHaveAttribute('aria-selected', 'true');
        await waitList(page);
        const compound = await listRows(page);
        const hc = central.map((r) => r.hn).sort().join(', ');
        const hp = compound.map((r) => r.hn).sort().join(', ');
        const has = (l: typeof central, hn: string) => l.some((r) => r.hn === hn);
        await showCompareTable(page, `TC-005 Order รอยืนยัน (${who})`, ['ห้องยากลาง', 'ห้องผสมยา'], [
          { label: 'จำนวน Order', values: [String(central.length), String(compound.length)], same: central.length === compound.length },
          { label: 'HN ทุกแถว', values: [hc, hp], same: hc === hp },
          { label: 'มี ก. / ค. / ง.', values: [[A, C, D].map((v) => (has(central, v.hn) ? '✓' : '✗')).join(' '), [A, C, D].map((v) => (has(compound, v.hn) ? '✓' : '✗')).join(' ')], same: [A, C, D].every((v) => has(central, v.hn) && has(compound, v.hn)) },
        ], { side: 'bottom' });
        await markEvidence(expected(tabOf(page, 'Order รอยืนยัน'), `ห้องผสมยา ${compound.length} รายการ`), rowsOfHn(page, A.hn).first(), rowsOfHn(page, C.hn).first(), rowsOfHn(page, D.hn).first());
        expect(hp).toBe(hc);
        expect([A, C, D].every((v) => has(central, v.hn) && has(compound, v.hn))).toBe(true);
      });
      await hideCompareTable(page);
    }

    if (want('TC-006')) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-006');
      await soft(tc(6, 'Label มียาผสมที่ Order ที่มียาผสมอย่างน้อย 1 รายการ'), async () => {
        const tag = (hn: string) => rowsOfHn(page, hn).first().getByText('มียาผสม', { exact: true });
        const [a, c, d] = [await tag(A.hn).count(), await tag(C.hn).count(), await tag(D.hn).count()];
        await showCompareTable(page, 'TC-006 Label "มียาผสม"', ['Expected', 'หน้าจอ'], [
          row(`ก. ยาผสม (HN ${A.hn})`, 'มี Label', a ? 'มี' : 'ไม่มี', a > 0),
          row(`ค. Mixed (HN ${C.hn})`, 'มี Label', c ? 'มี' : 'ไม่มี', c > 0),
          row(`ง. ยาปกติล้วน (HN ${D.hn})`, 'ไม่มี Label', d ? 'มี' : 'ไม่มี', d === 0),
        ], { side: 'bottom' });
        await markEvidence(expected(tag(A.hn), 'ก. มียาผสม'), expected(tag(C.hn), 'ค. มียาผสม'), expected(rowsOfHn(page, D.hn).first(), "ง. ไม่มี Label"));
        expect([a > 0, c > 0, d === 0]).toEqual([true, true, true]);
      });
      await hideCompareTable(page);
    }

    if (want('TC-007')) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-007');
      await soft(tc(7, 'กรองเฉพาะ Order ที่มียาผสม'), async () => {
        const before = await listRows(page);
        await compoundFilter(page).click();
        await waitList(page);
        const on = await listRows(page);
        await markEvidence(filled(compoundFilter(page), 'ติ๊กกรอง'), rowsOfHn(page, A.hn).first(), rowsOfHn(page, C.hn).first());
        await snapEvidence(page, 'TC-007 ติ๊กกรอง');
        await clearEvidenceMarks(page);
        await compoundFilter(page).click();
        await waitList(page);
        const off = await listRows(page);
        const has = (l: typeof on, hn: string) => l.some((r) => r.hn === hn);
        const allTagged = on.every((r) => r.text.includes('มียาผสม'));
        await showCompareTable(page, 'TC-007 Filter เฉพาะ Order ที่มียาผสม', ['Expected', 'หน้าจอ'], [
          row('ติ๊ก: ทุกแถวมี Label มียาผสม', 'ใช่', `${on.length} แถว · ${allTagged ? 'มีทุกแถว' : 'มีแถวไม่มี Label'}`, allTagged && on.length > 0),
          row('ติ๊ก: ก. / ค.', 'แสดง', `${has(on, A.hn) ? 'แสดง' : 'ไม่แสดง'} / ${has(on, C.hn) ? 'แสดง' : 'ไม่แสดง'}`, has(on, A.hn) && has(on, C.hn)),
          row('ติ๊ก: ง. ยาปกติล้วน', 'ไม่แสดง', has(on, D.hn) ? 'แสดง' : 'ไม่แสดง', !has(on, D.hn)),
          row('เอาติ๊กออก: กลับมาทั้งหมด', `${before.length} แถว (มี ง.)`, `${off.length} แถว (${has(off, D.hn) ? 'มี' : 'ไม่มี'} ง.)`, off.length === before.length && has(off, D.hn)),
        ], { side: 'bottom' });
        await markEvidence(clicked(compoundFilter(page), 'เอาติ๊กออก'), expected(rowsOfHn(page, D.hn).first(), 'ง. กลับมาแสดง'));
        expect(allTagged && has(on, A.hn) && has(on, C.hn) && !has(on, D.hn)).toBe(true);
        expect(off.length).toBe(before.length);
      });
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    finish();
  });

  test('G3 ก. TC-008 → 009 → 023 + TC-024 (สร้างใบยา ก.)', { tag: ['@SBH-2247', '@SBH-2247-G3'] }, async ({ page }) => {
    test.setTimeout(20 * 60_000);
    const { soft, finish, note, st } = await begin(page);
    const [A, B] = [need(st, 'A'), need(st, 'B')];
    note('ผู้ป่วย', `ก. HN ${A.hn} ${A.vn} · ข. HN ${B.hn} ${B.vn}`);

    if (want('TC-008') && !readRx().A) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-008');
      await soft(tc(8, 'สร้างใบยาจาก Compound Order แล้วเข้าห้องผสมยา ใบยารอจัด'), async () => {
        await openOrderOf(page, A.hn);
        await markEvidence(expected(compoundParentRows(page).first(), 'ยาผสม Preset (ยา + สารน้ำ)'), clicked(createButton(page), 'สร้างใบยา'));
        await snapEvidence(page, 'TC-008 ก่อนกด สร้างใบยา');
        const { ids } = await submitCreate(page);
        expect(ids.length, 'สร้างใบยา 1 ใบ').toBe(1);
        saveRx('A', ids[0]);
        await gotoList(page, 'compound', 'ใบยารอจัด', A.hn);
        await markEvidence(expected(rxRow(page, ids[0]), `ใบยา ${short(ids[0])} ห้องผสมยา › ใบยารอจัด`), expected(tabOf(page, 'ใบยารอจัด')));
        await expect(rxRow(page, ids[0])).toBeVisible();
      });
    }
    const rxA = readRx().A;
    expect(rxA, 'ต้องมีใบยา ก. (TC-008)').toBeTruthy();

    if (want('TC-009')) {
      await gotoList(page, 'compound', 'ใบยารอจัด', A.hn);
      await startClip(page, 'TC-009');
      await soft(tc(9, 'Compound หลาย Component แสดงเป็นงานเดียว'), async () => {
        const n = await rowsOfHn(page, A.hn).count();
        await markEvidence(expected(rowsOfHn(page, A.hn).first(), `ก. ${n} รายการ`));
        await snapEvidence(page, 'TC-009 รายการใบยารอจัด');
        await clearEvidenceMarks(page);
        await openRx(page, rxA);
        const { keys } = await compoundToggles(page);
        const parents = keys.filter((k) => k.split(':').length === 2);
        const kids = keys.filter((k) => k.split(':').length > 2);
        const kidText = await Promise.all(kids.map((k) => page.locator(`tr[data-row-key="${k}"]`).innerText()));
        const hasDrug = kidText.some((t) => t.includes(`[${DRUG_A}]`));
        const hasVeh = kidText.some((t) => t.includes(`[${VEHICLE}]`));
        await showCompareTable(page, `TC-009 ใบยา ${short(rxA)} ของ ก.`, ['Expected', 'หน้าจอ'], [
          row('รายการของ ก. ในใบยารอจัด', '1 รายการ', `${n} รายการ`, n === 1),
          row('แถวยาผสม (งาน)', '1 งาน', `${parents.length} แถว`, parents.length === 1),
          row('Component ภายในรายการ', 'ยา + สารน้ำ', `${kids.length} แถว (${hasDrug ? DRUG_A : '-'} · ${hasVeh ? VEHICLE : '-'})`, kids.length === 2 && hasDrug && hasVeh),
        ], { side: 'bottom' });
        await markEvidence(expected(page.locator(`tr[data-row-key="${parents[0]}"]`), '1 งาน'), ...kids.map((k) => page.locator(`tr[data-row-key="${k}"]`)));
        expect([n, parents.length, kids.length]).toEqual([1, 1, 2]);
        expect(hasDrug && hasVeh).toBe(true);
      });
      await hideCompareTable(page);
    }

    if (want('TC-023') && !readRx().A_023) {
      await gotoList(page, 'compound', 'ใบยารอจัด', A.hn);
      await openRx(page, rxA);
      await startClip(page, 'TC-023');
      await soft(tc(23, 'จัด Component ไม่ครบ ส่งไปใบยารอผสมไม่ได้'), async () => {
        const { children, keys } = await compoundToggles(page);
        const btn = actionButton(page, 'ส่งไปใบยารอผสม');
        const kidRow = page.getByRole("main").locator(`tr[data-row-key="${keys.filter((k) => k.split(":").length > 2)[0]}"]`);
        await children[0].click();
        await expect(children[0]).toHaveAttribute('aria-pressed', 'true');
        await page.waitForTimeout(1_500);
        const others = await Promise.all(children.slice(1).map((c) => c.getAttribute('aria-pressed')));
        const enabled = await btn.isEnabled();
        await markEvidence(clicked(kidRow, 'ติ๊ก Component 1 ตัว'), expected(btn, enabled ? 'ปุ่มกดได้' : 'ปุ่มกดไม่ได้'));
        await snapEvidence(page, 'TC-023 ติ๊ก 1 ตัว');
        let packed = false;
        let notice = '';
        if (enabled) {
          const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/prescriptions\/[^/]+\/pack/.test(r.url()), { timeout: 10_000 }).catch(() => null);
          await clearEvidenceMarks(page);
          await btn.click();
          const r = await res;
          packed = !!r && r.ok();
          const n = await lastNotice(page);
          notice = n.text;
          if (n.box) await markEvidence(alerted(n.box));
          await snapEvidence(page, 'TC-023 หลังกด ส่งไปใบยารอผสม');
        }
        saveRx('A_023', packed ? 'packed' : 'blocked');
        await gotoList(page, 'compound', 'ใบยารอจัด', A.hn);
        const still = await rxRow(page, rxA).isVisible();
        await showCompareTable(page, 'TC-023 ติ๊ก Component ไม่ครบ', ['Expected', 'หน้าจอ'], [
          row('Component ที่ติ๊ก', '1 จาก 2', `1 จาก ${children.length} (ตัวอื่น ${others.join(', ') === 'false' ? 'ไม่ติ๊ก' : others.join(', ')})`, others.every((o) => o !== 'true')),
          row('ปุ่ม ส่งไปใบยารอผสม', 'กดไม่ได้ / มีข้อความแจ้ง', enabled ? `กดได้ · ${packed ? 'ส่งสำเร็จ' : 'ไม่ส่ง'}${notice ? ` · แจ้ง "${notice}"` : ''}` : 'กดไม่ได้', !enabled || (!packed && !!notice)),
          row('ใบยายังอยู่ที่ใบยารอจัด', 'อยู่', still ? 'อยู่' : 'ไม่อยู่', still),
        ], { side: 'bottom' });
        await markEvidence(expected(rxRow(page, rxA), still ? 'ยังอยู่ใบยารอจัด' : 'ไม่อยู่'));
        expect(packed, 'ต้องส่งไปใบยารอผสมไม่ได้').toBe(false);
        expect(still).toBe(true);
      });
      await hideCompareTable(page);
    }

    if (want('TC-024')) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-024');
      await soft(tc(24, 'ไม่มีตัวเลือกเปลี่ยนประเภท Standard / Compound'), async () => {
        await openOrderOf(page, B.hn);
        const c1 = await typeControls(page);
        await markEvidence(expected(compoundParentRows(page).first(), 'ยาผสม'), expected(drugRows(page, NORMAL).first(), 'ยาปกติ'));
        await snapEvidence(page, 'TC-024 หน้าสร้างใบยา ข.');
        await clearEvidenceMarks(page);
        await gotoList(page, 'compound', 'ใบยารอจัด', A.hn);
        const tagBefore = (await rxRow(page, rxA).innerText()).includes('ยาผสม');
        await openRx(page, rxA);
        const c2 = await typeControls(page);
        const parent = compoundParentRows(page).first();
        const more = parent.locator('.anticon-more, [aria-label="more"]').first();
        let menu: string[] = [];
        if (await more.count()) {
          await more.click();
          await page.waitForTimeout(1_200);
          menu = (await page.locator('.ant-dropdown:visible .ant-dropdown-menu-item').allInnerTexts()).map((t) => t.trim());
          const dd = page.locator('.ant-dropdown:visible').first();
          if (await dd.count()) await markEvidence(expected(dd, 'เมนูของแถวยาผสม'));
          await snapEvidence(page, 'TC-024 เมนูแถวยาผสม ก.');
          await clearEvidenceMarks(page);
          await page.keyboard.press('Escape');
        }
        const bad = (l: string[]) => l.filter((t) => /Standard|Compound|ประเภท|ยาปกติ|ยาผสม|Fulfillment/i.test(t));
        const menuBad = bad(menu);
        await showCompareTable(page, 'TC-024 ตัวเลือกเปลี่ยนประเภทใบยา', ['Expected', 'หน้าจอ'], [
          row('หน้าสร้างใบยา (ข.)', 'ไม่มีช่อง / ปุ่ม / เมนูเปลี่ยนประเภท', c1.length ? c1.join(' · ') : 'ไม่มี', c1.length === 0),
          row('หน้าใบยา ก. (ปุ่ม / ช่อง)', 'ไม่มี', c2.length ? c2.join(' · ') : 'ไม่มี', c2.length === 0),
          row('เมนู ⋮ ของแถวยาผสม', 'ไม่มีเปลี่ยนประเภท', menu.length ? `${menu.join(' · ')}${menuBad.length ? ' (มีคำประเภท)' : ''}` : 'ไม่มีเมนู', menuBad.length === 0),
          row('ประเภทใบยา ก. คงเดิม', 'ยาผสม', tagBefore ? 'ยาผสม' : '-', tagBefore),
        ], { side: 'bottom' });
        await markEvidence(expected(parent, 'ไม่มีตัวเลือกเปลี่ยนประเภท'));
        expect([c1, c2, menuBad]).toEqual([[], [], []]);
        expect(tagBefore).toBe(true);
      });
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    finish();
  });

  test('G4 ง. สร้างใบยา (ห้องยากลาง) + ข. TC-015 → 019 → 020', { tag: ['@SBH-2247', '@SBH-2247-G4'] }, async ({ page }) => {
    test.setTimeout(20 * 60_000);
    const { soft, finish, note, st } = await begin(page);
    const [B, D] = [need(st, 'B'), need(st, 'D')];
    note('ผู้ป่วย', `ข. HN ${B.hn} ${B.vn} · ง. HN ${D.hn} ${D.vn}`);

    if (!readRx().D) {
      await gotoList(page, 'central');
      await startClip(page, 'เตรียม-D');
      await checkStep(page, 'เตรียม ง. สร้างใบยายาปกติที่ห้องยากลาง', async () => {
        await openOrderOf(page, D.hn);
        await markEvidence(expected(drugRows(page, NORMAL).first(), 'ยาปกติ'), clicked(createButton(page)));
        await snapEvidence(page, 'เตรียม ง. ก่อนกด สร้างใบยา');
        const { ids } = await submitCreate(page);
        expect(ids.length).toBe(1);
        saveRx('D', ids[0]);
      });
    }

    if (want('TC-015')) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-015');
      await soft(tc(15, 'Order มีทั้งยาผสมและยาปกติ สร้างใบยาแยก 2 ใบ'), async () => {
        const made = readRx();
        let ids: string[] = made.B_C && made.B_S ? [made.B_S, made.B_C] : [];
        if (!ids.length) {
          await openOrderOf(page, B.hn);
          await quickSelect(page, 'ทั้งหมด').click();
          await page.waitForTimeout(1_000);
          await markEvidence(clicked(quickSelect(page, 'ทั้งหมด'), 'เลือกทุกรายการ'), expected(compoundParentRows(page).first(), 'ยาผสม'), expected(drugRows(page, NORMAL).first(), 'ยาปกติ'), clicked(createButton(page)));
          await snapEvidence(page, 'TC-015 ก่อนกด สร้างใบยา');
          ids = (await submitCreate(page)).ids;
        } else note('TC-015', `ตรวจซ้ำใบยาที่สร้างแล้ว ${ids.join(', ')} (ไม่สร้างใหม่)`);
        await gotoList(page, 'compound', 'ใบยารอจัด', B.hn);
        const inC = (await listRows(page)).filter((r) => ids.includes(r.key)).map((r) => r.key);
        await gotoList(page, 'central', 'ใบยารอจัด', B.hn);
        const inS = (await listRows(page)).filter((r) => ids.includes(r.key)).map((r) => r.key);
        if (inC[0]) saveRx('B_C', inC[0]);
        if (inS[0]) saveRx('B_S', inS[0]);
        let sOnlyNormal = false;
        if (inS[0]) {
          await markEvidence(expected(rxRow(page, inS[0]), `ใบยาปกติ ${short(inS[0])} ห้องยากลาง`));
          await snapEvidence(page, 'TC-015 ห้องยากลาง ใบยารอจัด');
          await clearEvidenceMarks(page);
          await openRx(page, inS[0]);
          const bs = rxBlock(page, inS[0]);
          sOnlyNormal = (await bs.locator('tr[data-row-key^="compound:"]').count()) === 0 && (await bs.locator('tr[data-row-key]').filter({ hasText: NORMAL }).count()) > 0;
          await bs.scrollIntoViewIfNeeded();
          await markEvidence(expected(bs, `ใบยา ${short(inS[0])} มีเฉพาะยาปกติ`));
          await snapEvidence(page, 'TC-015 ใบยาปกติ ข.');
          await clearEvidenceMarks(page);
        }
        let cOnlyCompound = false;
        if (inC[0]) {
          await gotoList(page, 'compound', 'ใบยารอจัด', B.hn);
          await markEvidence(expected(rxRow(page, inC[0]), `ใบยาผสม ${short(inC[0])} ห้องผสมยา`));
          await snapEvidence(page, 'TC-015 ห้องผสมยา ใบยารอจัด');
          await clearEvidenceMarks(page);
          await openRx(page, inC[0]);
          const bc = rxBlock(page, inC[0]);
          cOnlyCompound = (await bc.locator('tr[data-row-key^="compound:"]').filter({ hasNot: page.locator('xx-none') }).evaluateAll((t) => t.filter((e) => (e.getAttribute('data-row-key') ?? '').split(':').length === 2).length)) === 1 && (await bc.locator('tr[data-row-key]').filter({ hasText: NORMAL }).count()) === 0;
        }
        await showCompareTable(page, `TC-015 ใบยาของ ข. (สร้างได้ ${ids.map(short).join(', ')})`, ['Expected', 'หน้าจอ'], [
          row('จำนวนใบยาที่สร้าง', '2 ใบ', `${ids.length} ใบ`, ids.length === 2),
          row('ห้องผสมยา › ใบยารอจัด', 'ใบยาผสม 1 ใบ มีเฉพาะยาผสม', inC.length ? `${inC.map(short).join(', ')} · ${cOnlyCompound ? 'มีเฉพาะยาผสม' : 'มียาอื่นปน'}` : 'ไม่มี', inC.length === 1 && cOnlyCompound),
          row('ห้องยากลาง › ใบยารอจัด', 'ใบยาปกติ 1 ใบ มีเฉพาะยาปกติ', inS.length ? `${inS.map(short).join(', ')} · ${sOnlyNormal ? 'มีเฉพาะยาปกติ' : 'มียาผสมปน'}` : 'ไม่มี', inS.length === 1 && sOnlyNormal),
        ], { side: 'bottom' });
        if (inC[0]) await markEvidence(expected(rxBlock(page, inC[0]), `ใบยา ${short(inC[0])} มีเฉพาะยาผสม`));
        expect(ids.length).toBe(2);
        expect([inC.length, inS.length, cOnlyCompound, sOnlyNormal]).toEqual([1, 1, true, true]);
      });
      await hideCompareTable(page);
    }
    const rx = readRx();

    const notMine = async (wa: WorkArea, n: number, show: string[], hide: string[]) => {
      await gotoList(page, wa, 'ใบยารอจัด', B.hn);
      await startClip(page, `TC-0${n}`);
      await soft(tc(n, wa === 'central' ? 'ห้องยากลางไม่แสดงใบยาผสม' : 'ห้องผสมยาไม่แสดงใบยาปกติ'), async () => {
        const rb = await listRows(page);
        await markEvidence(expected(page.getByRole('main').locator('.ant-table').first(), `ค้น HN ข. ${rb.length} ใบ`));
        await snapEvidence(page, `TC-0${n} ค้น ข.`);
        await clearEvidenceMarks(page);
        await searchHn(page, D.hn);
        const rd = await listRows(page);
        const all = [...rb, ...rd].map((r) => r.key);
        const rows = [
          ...show.map((k) => row(`แสดง ${k}`, 'แสดง', all.includes(rx[k]) ? `แสดง (${short(rx[k])})` : 'ไม่แสดง', all.includes(rx[k]))),
          ...hide.map((k) => row(`ไม่แสดง ${k}`, 'ไม่แสดง', all.includes(rx[k]) ? `แสดง (${short(rx[k])})` : 'ไม่แสดง', !all.includes(rx[k]))),
          row('ป้าย "ยาผสม" ในแถว', wa === 'central' ? 'ไม่มีแถวยาผสม' : 'ทุกแถวเป็นยาผสม', [...rb, ...rd].map((r) => `${short(r.key)}:${r.text.includes('ยาผสม') ? 'ยาผสม' : 'ปกติ'}`).join(' · ') || 'ไม่มีแถว', [...rb, ...rd].every((r) => r.text.includes('ยาผสม') === (wa === 'compound'))),
        ];
        await showCompareTable(page, `TC-0${n} ${WA_NAME[wa]} › ใบยารอจัด (ข. ${B.hn} · ง. ${D.hn})`, ['Expected', 'หน้าจอ'], rows, { side: 'bottom' });
        await markEvidence(expected(rd.length ? rowsOfHn(page, D.hn).first() : page.getByRole('main').locator('.ant-table').filter({ visible: true }).first(), `ค้น HN ง. ${rd.length} ใบ`));
        expect(rows.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
      });
      await hideCompareTable(page);
    };
    if (want('TC-019')) await notMine('central', 19, ['B_S', 'D'], ['B_C']);
    if (want('TC-020')) await notMine('compound', 20, ['B_C'], ['B_S', 'D']);
    await startClip(page, 'after');
    finish();
  });

  test('G5 ก. TC-010 → 011 → 013 (ใบยารอจัด → รอผสม → ผสมแล้ว → รอจ่าย)', { tag: ['@SBH-2247', '@SBH-2247-G5'] }, async ({ page }) => {
    test.setTimeout(20 * 60_000);
    const { soft, finish, st } = await begin(page);
    const A = need(st, 'A');
    const rxA = readRx().A;
    expect(rxA, 'ต้องมีใบยา ก.').toBeTruthy();
    const step = async (n: number, title: string, from: string, to: string, button: string, action: 'pack' | 'compound' | 'verify', before?: () => Promise<void>) => {
      if (!want(`TC-0${n}`) || readRx()[`A_0${n}`]) return;
      await gotoList(page, 'compound', from, A.hn);
      await startClip(page, `TC-0${n}`);
      await soft(tc(n, title), async () => {
        await openRx(page, rxA);
        if (before) await before();
        await markEvidence(clicked(actionButton(page, button), button));
        await snapEvidence(page, `TC-0${n} ก่อนกด ${button}`);
        await clearEvidenceMarks(page);
        await rxAction(page, rxA, button, action, action === 'compound' ? {
          onDialog: async (dlg) => {
            await markEvidence(expected(dlg.getByRole('textbox').first(), 'หมายเหตุว่าง (ไม่กรอก)'), clicked(dlg.getByRole('button', { name: 'ยืนยัน' })));
            await snapEvidence(page, `TC-0${n} หน้าต่าง ผสมเสร็จสิ้น`);
            await clearEvidenceMarks(page);
          },
        } : {});
        saveRx(`A_0${n}`, 'done');
        const ntc = await lastNotice(page);
        if (ntc.box) await markEvidence(alerted(ntc.box, ntc.text));
        await snapEvidence(page, `TC-0${n} หลังกด ${button}`);
        await clearEvidenceMarks(page);
        await gotoList(page, 'compound', from, A.hn);
        const gone = !(await rxRow(page, rxA).isVisible());
        await markEvidence(expected(tabOf(page, from), gone ? `ไม่อยู่ ${from} แล้ว` : `ยังอยู่ ${from}`));
        await snapEvidence(page, `TC-0${n} แท็บ ${from}`);
        await clearEvidenceMarks(page);
        await gotoList(page, 'compound', to, A.hn);
        const there = await rxRow(page, rxA).isVisible();
        await showCompareTable(page, `TC-0${n} ใบยา ${short(rxA)} ของ ก.`, ['Expected', 'หน้าจอ'], [
          row(`กด ${button}`, 'สำเร็จ', `สำเร็จ${ntc.text ? ` · แจ้ง "${ntc.text}"` : ''}`, true),
          row(`แท็บ ${to}`, 'มีใบยา', there ? 'มี' : 'ไม่มี', there),
          row(`แท็บ ${from}`, 'ไม่มีแล้ว', gone ? 'ไม่มี' : 'ยังมี', gone),
        ], { side: 'bottom' });
        await markEvidence(expected(rxRow(page, rxA), `อยู่แท็บ ${to}`));
        expect([there, gone]).toEqual([true, true]);
      });
      await hideCompareTable(page);
    };
    await step(10, 'จัด Component ครบ ส่งไปใบยารอผสม', 'ใบยารอจัด', 'ใบยารอผสม', 'ส่งไปใบยารอผสม', 'pack', async () => {
      const { parent, children } = await compoundToggles(page);
      await parent[0].click();
      for (const c of children) await expect(c).toHaveAttribute('aria-pressed', 'true');
      const { keys: ks } = await compoundToggles(page);
      const rowK = (k: string) => page.getByRole("main").locator(`tr[data-row-key="${k}"]`);
      await markEvidence(clicked(rowK(ks.filter((k) => k.split(":").length === 2)[0]), "ติ๊กแถวแม่"), ...ks.filter((k) => k.split(":").length > 2).map((k) => expected(rowK(k))));
      await snapEvidence(page, 'TC-010 ติ๊ก Component ครบ');
      await clearEvidenceMarks(page);
    });
    await step(11, 'กดผสมเสร็จสิ้น ใบยาไปใบยาผสมแล้ว', 'ใบยารอผสม', 'ใบยาผสมแล้ว', 'ผสมเสร็จสิ้น', 'compound');
    await step(13, 'ส่งใบยาผสมแล้วต่อไปใบจ่าย', 'ใบยาผสมแล้ว', 'ใบยารอจ่าย', 'ยืนยันรอจ่าย', 'verify');
    await startClip(page, 'after');
    finish();
  });

  test('G6 ง. ส่งถึงใบยารอจ่าย + TC-021 → 022 → ก. ชำระเงิน + TC-014', { tag: ['@SBH-2247', '@SBH-2247-G6'] }, async ({ page }) => {
    test.setTimeout(25 * 60_000);
    const { soft, finish, note, st } = await begin(page);
    const [A, D] = [need(st, 'A'), need(st, 'D')];
    const rx = readRx();
    expect(rx.A && rx.D, 'ต้องมีใบยา ก. / ง.').toBeTruthy();
    const main = page.getByRole('main');

    if (!rx.D_ready) {
      await startClip(page, 'เตรียม-D');
      await checkStep(page, 'เตรียม ง. ห้องยากลาง จัดยา → ยืนยันรอจ่าย', async () => {
        await gotoList(page, 'central', 'ใบยารอจัด', D.hn);
        if (await rxRow(page, rx.D).isVisible()) {
          await openRx(page, rx.D);
          const buttons = (await page.getByRole('button').filter({ visible: true }).allInnerTexts()).map((t) => t.trim()).filter(Boolean);
          note('ปุ่มใบยารอจัด (ห้องยากลาง)', buttons.join(' | '));
          const pack = page.getByRole('button', { name: /^(จัดยาแล้ว|ส่งไปใบยาจัดแล้ว|จัดยาเสร็จ)$/ }).filter({ visible: true }).first();
          if (!(await pack.isEnabled())) for (const t of await main.locator('tr[data-row-key] td:first-child button[aria-pressed="false"]').all()) await t.click();
          await markEvidence(clicked(pack));
          await snapEvidence(page, 'เตรียม ง. ก่อนกด จัดยา');
          await clearEvidenceMarks(page);
          const name = (await pack.innerText()).trim();
          await rxAction(page, rx.D, name, 'pack');
        }
        await gotoList(page, 'central', 'ใบยาจัดแล้ว', D.hn);
        await openRx(page, rx.D);
        await rxAction(page, rx.D, 'ยืนยันรอจ่าย', 'verify');
        saveRx('D_ready', 'done');
      });
    }

    // แท็บรอจ่าย: ใบยาผสม (ก. หรือใบยาผสมที่ยังรอจ่าย เช่น ผู้ป่วยซ้อม R) + ใบยาปกติ ง.
    const typeSelect = () => main.locator('.ant-select').filter({ hasText: /^(ประเภทใบยา|ยาผสม|ยาปกติ)$/ }).first();
    const clearType = async () => {
      const s = typeSelect();
      if ((await s.innerText()).trim() === 'ประเภทใบยา') return;
      await s.hover();
      await s.locator('.ant-select-clear').click();
      await expect(s).toHaveText('ประเภทใบยา');
      await waitList(page);
    };
    const pickType = async (name: string) => {
      await typeSelect().click();
      await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: new RegExp(`^${name}$`) }).first().click();
      await page.keyboard.press('Escape');
      await waitList(page);
    };
    let wa: WorkArea = 'compound';
    await gotoList(page, wa, 'ใบยารอจ่าย');
    await clearType();
    let base = await listRows(page);
    const cRow = () => base.find((r) => r.key === rx.A) ?? base.find((r) => r.text.includes('ยาผสม'));
    if (!(cRow() && base.some((r) => r.key === rx.D))) {
      note('แท็บใบยารอจ่าย', `ห้องผสมยาไม่มีทั้งใบยาผสมและ ง. (${base.map((r) => short(r.key)).join(', ')}) → ใช้ห้องยากลาง`);
      wa = 'central';
      await gotoList(page, wa, 'ใบยารอจ่าย');
      await clearType();
      base = await listRows(page);
    }
    note('แท็บใบยารอจ่าย', `${WA_NAME[wa]} ก่อนกรอง ${base.length} ใบ: ${base.map((r) => `${short(r.key)}${r.text.includes('ยาผสม') ? '(ยาผสม)' : ''}`).join(', ')}`);
    const cx = cRow()?.key ?? rx.A;
    const cName = cx === rx.A ? `ก. ${short(cx)}` : `ใบยาผสม ${short(cx)} (HN ${cRow()?.hn})`;
    for (const [n, name, isCompound] of [[21, 'ยาผสม', true], [22, 'ยาปกติ', false]] as const) {
      if (!want(`TC-0${n}`)) continue;
      await gotoList(page, wa, 'ใบยารอจ่าย');
      await clearType();
      await startClip(page, `TC-0${n}`);
      await soft(tc(n, `เลือกประเภทใบยา ${isCompound ? 'Compound' : 'Standard'} ที่แท็บใบจ่าย`), async () => {
        const before = await listRows(page);
        await markEvidence(expected(rxRow(page, cx), 'ยาผสม'), expected(rxRow(page, rx.D), 'ยาปกติ'));
        await snapEvidence(page, `TC-0${n} ก่อนเลือกประเภท`);
        await clearEvidenceMarks(page);
        await pickType(name);
        const after = await listRows(page);
        const keys = after.map((r) => r.key);
        const allOk = after.every((r) => r.text.includes('ยาผสม') === isCompound);
        await showCompareTable(page, `TC-0${n} ${WA_NAME[wa]} › ใบยารอจ่าย · ประเภทใบยา = ${name}`, ['Expected', 'หน้าจอ'], [
          row('ก่อนกรอง', 'มีใบยาผสม + ใบยาปกติ ง.', before.map((r) => `${short(r.key)}${r.text.includes('ยาผสม') ? '(ยาผสม)' : ''}`).join(', '), before.some((r) => r.key === cx) && before.some((r) => r.key === rx.D)),
          row('ทุกแถวหลังกรอง', isCompound ? 'ป้าย ยาผสม ทุกแถว' : 'ไม่มีใบยาผสม', `${after.length} แถว · ${allOk ? 'ตรง' : 'มีแถวต่างประเภท'}`, allOk && after.length > 0),
          row(`${cName} (ยาผสม)`, isCompound ? 'แสดง' : 'ไม่แสดง', keys.includes(cx) ? 'แสดง' : 'ไม่แสดง', keys.includes(cx) === isCompound),
          row(`ง. ${short(rx.D)} (ยาปกติ)`, isCompound ? 'ไม่แสดง' : 'แสดง', keys.includes(rx.D) ? 'แสดง' : 'ไม่แสดง', keys.includes(rx.D) !== isCompound),
        ], { side: 'bottom' });
        await markEvidence(filled(typeSelect(), `ประเภทใบยา ${name}`), expected(rxRow(page, isCompound ? cx : rx.D), isCompound ? 'ใบยาผสม' : 'ง. ยาปกติ'));
        expect(allOk && keys.includes(cx) === isCompound && keys.includes(rx.D) !== isCompound).toBe(true);
      });
      await hideCompareTable(page);
    }

    if (want('TC-014') && !readRx().A_014) {
      if (!readRx().A_paid) {
        await startClip(page, 'เตรียม-A-ชำระ');
        await checkStep(page, 'เตรียม ก. สร้างใบแจ้งหนี้ / ชำระที่การเงิน (ผู้ใช้อนุญาต)', async () => {
          await gotoCashierAccount(page, A.hn, A.vn);
          await page.waitForTimeout(3_000);
          await snapEvidence(page, 'เตรียม ก. หน้าบัญชีการเงิน');
          const paid = await payAllInCash(page, { maxAmount: 500 });
          note('ชำระ ก.', `ใบแจ้งหนี้ ${paid.invoiceId} · ใบเสร็จ ${paid.receiptId || '-'} · ${paid.amount} บาท`);
          saveRx('A_paid', paid.invoiceId);
          await page.waitForTimeout(3_000);
          await snapEvidence(page, 'เตรียม ก. หลังสร้างใบแจ้งหนี้');
        });
      }
      await gotoList(page, 'compound', 'ใบยารอจ่าย', A.hn);
      await startClip(page, 'TC-014');
      await soft(tc(14, 'จ่ายยาผสมจากใบจ่าย ใบยาไปจ่ายยาแล้ว'), async () => {
        await openRx(page, rx.A);
        const btn = actionButton(page, 'จ่ายยา');
        if (!(await btn.isEnabled().catch(() => false))) {
          const all = main.getByRole('checkbox', { name: 'เลือกยาทั้งหมด' }).or(main.locator('thead .ant-checkbox-input')).first();
          if (await all.count()) await all.check({ force: true });
          await page.waitForTimeout(1_000);
        }
        await expect(btn, 'ปุ่มจ่ายยาต้องกดได้หลังชำระเงิน').toBeEnabled({ timeout: 15_000 });
        await markEvidence(clicked(btn, 'จ่ายยา'));
        await snapEvidence(page, 'TC-014 ก่อนกด จ่ายยา');
        await clearEvidenceMarks(page);
        await rxAction(page, rx.A, 'จ่ายยา', 'dispense', {
          onDialog: async (dlg) => {
            await markEvidence(expected(dlg, 'ยืนยันการทบทวนก่อนจ่ายยา'));
            await snapEvidence(page, 'TC-014 หน้าต่างทบทวนก่อนจ่ายยา');
            await clearEvidenceMarks(page);
          },
        });
        saveRx('A_014', 'done');
        const ntc = await lastNotice(page);
        if (ntc.box) await markEvidence(alerted(ntc.box, ntc.text));
        await snapEvidence(page, 'TC-014 หลังกด จ่ายยา');
        await clearEvidenceMarks(page);
        await gotoList(page, 'compound', 'ใบยาจ่ายแล้ว', A.hn);
        const there = await rxRow(page, rx.A).isVisible();
        await showCompareTable(page, `TC-014 ใบยา ${short(rx.A)} ของ ก.`, ['Expected', 'หน้าจอ'], [
          row('กด จ่ายยา', 'สำเร็จ', `สำเร็จ${ntc.text ? ` · แจ้ง "${ntc.text}"` : ''}`, true),
          row('แท็บจ่ายยาแล้ว', 'มีใบยา', there ? 'มี' : 'ไม่มี', there),
        ], { side: 'bottom' });
        await markEvidence(expected(rxRow(page, rx.A), 'อยู่แท็บใบยาจ่ายแล้ว'));
        expect(there).toBe(true);
      });
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    finish();
  });

  test('G7 ค. TC-016 → 017 → 018 (สร้างใบยาเฉพาะยาผสม แล้วยาปกติที่ห้องยากลาง)', { tag: ['@SBH-2247', '@SBH-2247-G7'] }, async ({ page }) => {
    test.setTimeout(20 * 60_000);
    const { soft, finish, st } = await begin(page);
    const C = need(st, 'C');

    if (want('TC-016') && !readRx().C_C) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-016');
      await soft(tc(16, 'สร้างใบยาเฉพาะยาผสม ยาปกติยังค้างที่ Order รอยืนยัน'), async () => {
        await openOrderOf(page, C.hn);
        await quickSelect(page, 'เฉพาะ Compound').click();
        await page.waitForTimeout(1_000);
        const normalBox = drugRows(page, NORMAL).first().getByRole('checkbox').first();
        await expect(normalBox).not.toBeChecked();
        await markEvidence(clicked(quickSelect(page, 'เฉพาะ Compound')), expected(compoundParentRows(page).first(), 'เลือกยาผสม'), expected(drugRows(page, NORMAL).first(), 'ไม่เลือกยาปกติ'));
        await snapEvidence(page, 'TC-016 ก่อนกด สร้างใบยา');
        await clearEvidenceMarks(page);
        const { ids } = await submitCreate(page);
        expect(ids.length).toBe(1);
        saveRx('C_C', ids[0]);
        await gotoList(page, 'compound');
        const still = await rowsOfHn(page, C.hn).first().isVisible();
        await markEvidence(expected(rowsOfHn(page, C.hn).first(), still ? 'ค. ยังอยู่ Order รอยืนยัน' : 'ไม่อยู่'));
        await snapEvidence(page, 'TC-016 Order รอยืนยัน หลังสร้างใบยา');
        await clearEvidenceMarks(page);
        await openOrderOf(page, C.hn);
        // หน้าสร้างใบยาแสดงใบยาที่สร้างแล้วของ Visit ต่อท้าย → นับเฉพาะส่วน "รับออเดอร์"
        const ob = orderBlock(page);
        const nComp = await ob.locator('tr[data-row-key]').evaluateAll((t) => t.filter((e) => /^compound:[^:]+$/.test(e.getAttribute('data-row-key') ?? '')).length);
        const nNorm = await ob.locator('tr[data-row-key]').filter({ hasText: NORMAL }).count();
        await showCompareTable(page, `TC-016 Order ค. (HN ${C.hn}) หลังสร้างใบยา ${short(ids[0])}`, ['Expected', 'หน้าจอ'], [
          row('Order ยังอยู่ที่ Order รอยืนยัน', 'อยู่', still ? 'อยู่' : 'ไม่อยู่', still),
          row('รายการยาปกติ (PARACETAMOL)', 'แสดง', nNorm ? 'แสดง' : 'ไม่แสดง', nNorm > 0),
          row('รายการยาผสม', 'ไม่แสดงแล้ว', nComp ? `แสดง ${nComp}` : 'ไม่แสดง', nComp === 0),
        ], { side: 'bottom' });
        await markEvidence(expected(drugRows(page, NORMAL).first(), 'เหลือเฉพาะยาปกติ'));
        expect([still, nNorm > 0, nComp]).toEqual([true, true, 0]);
      });
      await hideCompareTable(page);
    }

    if (want('TC-017')) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-017');
      await soft(tc(17, 'Label มียาผสมหายเมื่อสร้างใบยาผสมครบแล้ว'), async () => {
        const r = rowsOfHn(page, C.hn).first();
        const tagged = (await r.getByText('มียาผสม', { exact: true }).count()) > 0;
        await markEvidence(expected(r, tagged ? 'ค. ยังมี Label มียาผสม' : 'ค. ไม่มี Label มียาผสม'));
        await snapEvidence(page, 'TC-017 แถว ค.');
        await clearEvidenceMarks(page);
        await compoundFilter(page).click();
        await waitList(page);
        const on = await listRows(page);
        const shown = on.some((x) => x.hn === C.hn);
        await showCompareTable(page, `TC-017 Order ค. (HN ${C.hn})`, ['Expected', 'หน้าจอ'], [
          row('Label มียาผสม ที่แถว ค.', 'ไม่แสดง', tagged ? 'แสดง' : 'ไม่แสดง', !tagged),
          row('กรองเฉพาะ Order ที่มียาผสม', 'ไม่มี ค.', shown ? 'มี ค.' : `ไม่มี ค. (${on.length} แถว)`, !shown),
        ], { side: 'bottom' });
        await markEvidence(filled(compoundFilter(page), 'ติ๊กกรอง'));
        expect([tagged, shown]).toEqual([false, false]);
      });
      // เอาติ๊กออกหลังจบ step — ภาพ "ผ่าน" ถ่ายท้าย body ต้องเห็นตัวกรองที่ติ๊กอยู่ (รอบ 16 ธ.ค. ถ่ายหลังเอาติ๊กออก)
      await compoundFilter(page).click().catch(() => undefined);
      await hideCompareTable(page);
    }

    if (want('TC-018') && !readRx().C_S) {
      await gotoList(page, 'central');
      await startClip(page, 'TC-018');
      await soft(tc(18, 'สร้างใบยาจากยาปกติที่เหลือที่ห้องยากลาง'), async () => {
        await openOrderOf(page, C.hn);
        await markEvidence(expected(drugRows(page, NORMAL).first(), 'ยาปกติที่เหลือ'), clicked(createButton(page)));
        await snapEvidence(page, 'TC-018 ก่อนกด สร้างใบยา');
        await clearEvidenceMarks(page);
        const { ids } = await submitCreate(page);
        if (ids[0]) saveRx('C_S', ids[0]);
        await gotoList(page, 'central', 'ใบยารอจัด', C.hn);
        const there = ids[0] ? await rxRow(page, ids[0]).isVisible() : false;
        if (there) await markEvidence(expected(rxRow(page, ids[0]), `ใบยา ${short(ids[0])} ห้องยากลาง`));
        await snapEvidence(page, 'TC-018 ห้องยากลาง ใบยารอจัด');
        await clearEvidenceMarks(page);
        await gotoList(page, 'central');
        const left = await rowsOfHn(page, C.hn).count();
        await showCompareTable(page, `TC-018 ค. (HN ${C.hn})`, ['Expected', 'หน้าจอ'], [
          row('สร้างใบยา', 'สำเร็จ', ids.length ? `สำเร็จ ${ids.map(short).join(', ')}` : 'ไม่สำเร็จ', ids.length === 1),
          row('ห้องยากลาง › ใบยารอจัด', 'มีใบยา', there ? 'มี' : 'ไม่มี', there),
          row('Order รอยืนยัน', 'ไม่มี ค. แล้ว', left ? `ยังมี ${left} แถว` : 'ไม่มี', left === 0),
        ], { side: 'bottom' });
        await markEvidence(expected(tabOf(page, 'Order รอยืนยัน'), left ? 'ค. ยังอยู่' : 'ไม่มี ค. แล้ว'));
        expect([ids.length, there, left]).toEqual([1, true, 0]);
      });
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    finish();
  });

  test('G8 จ. TC-025 → ส่งไปรอผสม → TC-012 (หมายเหตุผสมยา)', { tag: ['@SBH-2247', '@SBH-2247-G8'] }, async ({ page }) => {
    test.setTimeout(20 * 60_000);
    const { soft, finish, note, st } = await begin(page);
    const E = st.E2?.ordered ? need(st, 'E2') : need(st, 'E');
    note('ผู้ป่วย จ.', `HN ${E.hn} ${E.vn}${st.E2?.ordered ? ' (รายใหม่ — รายแรก HN ' + st.E?.hn + ' ยา 1031095 ไม่ Stock สร้างใบยาไม่ได้)' : ''}`);

    if (want('TC-025') && !readRx().E) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-025');
      await soft(tc(25, 'Compound กำหนดส่วนผสมเองเข้าห้องผสมยาเหมือน Preset'), async () => {
        const r = rowsOfHn(page, E.hn).first();
        const tagged = (await r.getByText('มียาผสม', { exact: true }).count()) > 0;
        await markEvidence(expected(tagged ? r.getByText('มียาผสม', { exact: true }) : r, tagged ? 'จ. มียาผสม' : 'ไม่มี Label'));
        await snapEvidence(page, 'TC-025 Order รอยืนยัน จ.');
        await clearEvidenceMarks(page);
        await openOrderOf(page, E.hn);
        await markEvidence(expected(compoundParentRows(page).first(), 'ยาผสมกำหนดเอง'), clicked(createButton(page)));
        await snapEvidence(page, 'TC-025 ก่อนกด สร้างใบยา');
        await clearEvidenceMarks(page);
        const { ids } = await submitCreate(page);
        if (ids[0]) saveRx('E', ids[0]);
        await gotoList(page, 'compound', 'ใบยารอจัด', E.hn);
        const n = await rowsOfHn(page, E.hn).count();
        await markEvidence(expected(rowsOfHn(page, E.hn).first(), `จ. ${n} รายการ`));
        await snapEvidence(page, 'TC-025 ห้องผสมยา ใบยารอจัด');
        await clearEvidenceMarks(page);
        await openRx(page, ids[0]);
        const { keys } = await compoundToggles(page);
        const parents = keys.filter((k) => k.split(':').length === 2);
        const kids = keys.filter((k) => k.split(':').length > 2);
        await showCompareTable(page, `TC-025 จ. (HN ${E.hn}) ใบยา ${short(ids[0])}`, ['Expected', 'หน้าจอ'], [
          row('Label มียาผสม (Order รอยืนยัน)', 'แสดง', tagged ? 'แสดง' : 'ไม่แสดง', tagged),
          row('ห้องผสมยา › ใบยารอจัด', '1 รายการ', `${n} รายการ`, n === 1),
          row('แถวยาผสม / Component ภายใน', '1 งาน มี Component', `${parents.length} งาน · ${kids.length} Component`, parents.length === 1 && kids.length >= 2),
        ], { side: 'bottom' });
        await markEvidence(expected(page.locator(`tr[data-row-key="${parents[0]}"]`), '1 งาน'), ...kids.map((k) => page.locator(`tr[data-row-key="${k}"]`)));
        expect([tagged, n, parents.length]).toEqual([true, 1, 1]);
        expect(kids.length).toBeGreaterThanOrEqual(2);
      });
      await hideCompareTable(page);
    }
    const rxE = readRx().E;
    expect(rxE, 'ต้องมีใบยา จ.').toBeTruthy();

    if (!readRx().E_packed) {
      await startClip(page, 'เตรียม-E');
      await checkStep(page, 'เตรียม จ. ติ๊ก Component ครบ ส่งไปใบยารอผสม', async () => {
        await gotoList(page, 'compound', 'ใบยารอจัด', E.hn);
        await openRx(page, rxE);
        const { parent } = await compoundToggles(page);
        await parent[0].click();
        await rxAction(page, rxE, 'ส่งไปใบยารอผสม', 'pack');
        saveRx('E_packed', 'done');
      });
    }

    if (want('TC-012') && !readRx().E_012) {
      await gotoList(page, 'compound', 'ใบยารอผสม', E.hn);
      await startClip(page, 'TC-012');
      await soft(tc(12, 'กดผสมเสร็จสิ้นพร้อมกรอกหมายเหตุ'), async () => {
        await openRx(page, rxE);
        await markEvidence(clicked(actionButton(page, 'ผสมเสร็จสิ้น')));
        await snapEvidence(page, 'TC-012 ก่อนกด ผสมเสร็จสิ้น');
        await clearEvidenceMarks(page);
        const res = await rxAction(page, rxE, 'ผสมเสร็จสิ้น', 'compound', {
          note: NOTE,
          onDialog: async (dlg) => {
            await markEvidence(filled(dlg.getByRole('textbox').first(), 'หมายเหตุการผสม'), clicked(dlg.getByRole('button', { name: 'ยืนยัน' })));
            await snapEvidence(page, 'TC-012 กรอกหมายเหตุ');
            await clearEvidenceMarks(page);
          },
        });
        saveRx('E_012', 'done');
        const sent = res.request().postData() ?? '';
        const ntc = await lastNotice(page);
        if (ntc.box) await markEvidence(alerted(ntc.box, ntc.text));
        await snapEvidence(page, 'TC-012 หลังกด ยืนยัน');
        await clearEvidenceMarks(page);
        const err = /ผิดพลาด|ไม่สำเร็จ|error/i.test(ntc.text);
        await gotoList(page, 'compound', 'ใบยารอผสม', E.hn);
        const gone = !(await rxRow(page, rxE).isVisible());
        await gotoList(page, 'compound', 'ใบยาผสมแล้ว', E.hn);
        const there = await rxRow(page, rxE).isVisible();
        await showCompareTable(page, `TC-012 จ. ใบยา ${short(rxE)}`, ['Expected', 'หน้าจอ'], [
          row('กรอกหมายเหตุ', NOTE, sent.includes(NOTE) ? `${NOTE} (ส่งไปกับคำสั่งผสมเสร็จ)` : `ไม่พบในคำสั่ง: ${sent}`, sent.includes(NOTE)),
          row('บันทึก', 'สำเร็จ ไม่มี error', `${res.status()}${ntc.text ? ` · แจ้ง "${ntc.text}"` : ''}`, res.ok() && !err),
          row('แท็บใบยาผสมแล้ว', 'มีใบยา', there ? 'มี' : 'ไม่มี', there),
          row('แท็บใบยารอผสม', 'ไม่มีแล้ว', gone ? 'ไม่มี' : 'ยังมี', gone),
        ], { side: 'bottom' });
        await markEvidence(expected(rxRow(page, rxE), 'อยู่แท็บใบยาผสมแล้ว'));
        expect([sent.includes(NOTE), err, there, gone]).toEqual([true, false, true, true]);
      });
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    finish();
  });

  test('G9 ฉ. TC-026 (สร้างใบยายาผสมรายการที่ 1 · Label ยังแสดง)', { tag: ['@SBH-2247', '@SBH-2247-G9'] }, async ({ page }) => {
    test.setTimeout(20 * 60_000);
    const { soft, finish, st } = await begin(page);
    const F = need(st, 'F');
    if (want('TC-026')) {
      await gotoList(page, 'compound');
      await startClip(page, 'TC-026');
      await soft(tc(26, 'Label มียาผสมยังแสดงเมื่อยังเหลือยาผสม'), async () => {
        let ids: string[] = readRx().F ? [readRx().F] : [];
        if (!ids.length) {
          await openOrderOf(page, F.hn);
          await quickSelect(page, 'เฉพาะ Compound').click();
          await page.waitForTimeout(1_000);
          const second = compoundParentRows(page).nth(1);
          const box2 = second.getByRole('checkbox').first();
          if (await box2.isChecked()) await second.locator('.ant-checkbox-input').first().click({ force: true });
          await page.waitForTimeout(1_000);
          const state = await Promise.all([compoundParentRows(page).nth(0).getByRole('checkbox').first().isChecked(), box2.isChecked(), drugRows(page, NORMAL).first().getByRole('checkbox').first().isChecked()]);
          expect(state, 'เลือกเฉพาะยาผสมรายการที่ 1').toEqual([true, false, false]);
          await markEvidence(expected(compoundParentRows(page).nth(0), 'เลือก ยาผสม 1'), expected(second, 'ไม่เลือก ยาผสม 2'), expected(drugRows(page, NORMAL).first(), 'ไม่เลือก ยาปกติ'));
          await snapEvidence(page, 'TC-026 ก่อนกด สร้างใบยา');
          await clearEvidenceMarks(page);
          ids = (await submitCreate(page)).ids;
          if (ids[0]) saveRx('F', ids[0]);
        }
        await gotoList(page, 'compound', 'ใบยารอจัด', F.hn);
        await openRx(page, ids[0]);
        // หน้าใบยาแสดงส่วนรับออเดอร์ (ยาที่ยังไม่สร้างใบยา) ต่อกับใบยาทุกใบของ Visit → นับเฉพาะในกล่องใบยานี้ (16 ธ.ค. รอบแรกนับรวม = 2)
        const bf = rxBlock(page, ids[0]);
        const keys = await bf.locator('tr[data-row-key^="compound:"]').evaluateAll((t) => t.map((e) => e.getAttribute('data-row-key') ?? ''));
        const comps = keys.filter((k) => k.split(':').length === 2).length;
        const normals = await bf.locator('tr[data-row-key]').filter({ hasText: NORMAL }).count();
        await bf.scrollIntoViewIfNeeded();
        await markEvidence(expected(bf, `ใบยา ${short(ids[0])} มียาผสม ${comps} รายการ`));
        await snapEvidence(page, 'TC-026 ใบยา ฉ.');
        await clearEvidenceMarks(page);
        await gotoList(page, 'compound');
        const r = rowsOfHn(page, F.hn).first();
        const still = await r.isVisible();
        const tagged = (await r.getByText('มียาผสม', { exact: true }).count()) > 0;
        await markEvidence(expected(tagged ? r.getByText('มียาผสม', { exact: true }) : r, tagged ? 'ฉ. ยังมี Label' : 'ไม่มี Label'));
        await snapEvidence(page, 'TC-026 แถว ฉ.');
        await clearEvidenceMarks(page);
        await compoundFilter(page).click();
        await waitList(page);
        const shown = (await listRows(page)).some((x) => x.hn === F.hn);
        await showCompareTable(page, `TC-026 ฉ. (HN ${F.hn}) หลังสร้างใบยา ${ids.map(short).join(', ')}`, ['Expected', 'หน้าจอ'], [
          row('ใบยาที่สร้าง', 'ยาผสมรายการที่ 1 อย่างเดียว', `${ids.length} ใบ · ยาผสม ${comps} รายการ · ยาปกติ ${normals}`, ids.length === 1 && comps === 1 && normals === 0),
          row('Order ยังอยู่ Order รอยืนยัน', 'อยู่', still ? 'อยู่' : 'ไม่อยู่', still),
          row('Label มียาผสม', 'ยังแสดง', tagged ? 'แสดง' : 'ไม่แสดง', tagged),
          row('กรองเฉพาะ Order ที่มียาผสม', 'มี ฉ.', shown ? 'มี ฉ.' : 'ไม่มี ฉ.', shown),
        ], { side: 'bottom' });
        await markEvidence(filled(compoundFilter(page), 'ติ๊กกรอง'), expected(rowsOfHn(page, F.hn).first(), 'ฉ. ยังขึ้น'));
        expect([ids.length === 1 && comps === 1 && normals === 0, tagged, shown, still]).toEqual([true, true, true, true]);
      });
      // เอาติ๊กกรองออกหลังจบ step (ภาพผ่านถ่ายท้าย body — รอบแรกเอาออกก่อนถ่าย ภาพเห็นกล่องว่าง)
      await compoundFilter(page).click().catch(() => undefined);
      await hideCompareTable(page);
    }
    await startClip(page, 'after');
    finish();
  });
});

// ---------- ตัวช่วยของชุด TC ----------
const RX = '.cache/2247/rx.json';
const NOTE = 'QA ทดสอบหมายเหตุผสมยา';
type Rx = Record<string, string>;
function readRx(): Rx {
  return fs.existsSync(RX) ? (JSON.parse(fs.readFileSync(RX, 'utf8')) as Rx) : {};
}
function saveRx(k: string, v: string) {
  const r = readRx();
  r[k] = v;
  fs.writeFileSync(RX, JSON.stringify(r, null, 2));
}
const ONLY = (process.env.SBH2247_ONLY ?? '').split(',').filter(Boolean);
const want = (t: string) => !ONLY.length || ONLY.includes(t);
const tc = (n: number, title: string) => `TC-${String(n).padStart(3, '0')} (SBH-${4946 + n}) ${title}`;
const row = (label: string, exp: string, act: string, same: boolean): CompareRow => ({ label, values: [exp, act], same });
const short = (rx?: string) => (rx ?? '-').split('-').pop() ?? '-';

function need(st: State, k: Key): Visit {
  const v = st[k];
  expect(v?.ordered, `ต้องมีผู้ป่วย ${k} ที่ส่ง Order แล้ว (@SBH-2247-PREP)`).toBe(true);
  return v as Visit;
}

/** ส่วน "รับออเดอร์" ของหน้าสร้างใบยา (ไม่รวมใบยาที่สร้างแล้วที่แสดงต่อท้าย) */
function orderBlock(page: Page) {
  return page.getByRole('main').locator('div')
    .filter({ has: page.getByText('รับออเดอร์', { exact: true }) })
    .filter({ has: page.locator('table') })
    .filter({ hasNot: page.getByText(/^ใบยาเลขที่ \d+$/) })
    .last();
}

/** กล่องของใบยา 1 ใบในหน้าใบยา (หน้าแสดงทุกใบของ Visit ต่อกัน) */
function rxBlock(page: Page, rx: string) {
  const n = short(rx);
  return page.getByRole('main').locator('div')
    .filter({ has: page.getByText(`ใบยาเลขที่ ${n}`, { exact: true }) })
    .filter({ has: page.locator('table') })
    .filter({ hasNot: page.getByText(new RegExp(`^ใบยาเลขที่ (?!${n}$)\\d+$`)) })
    .last();
}

async function begin(page: Page) {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
  const st = readState();
  await gotoPharmacy(page);
  await restartVideo(page);
  return { st, ...makeRunner(page) };
}

/** ปุ่ม / ช่องที่มีคำเกี่ยวกับประเภทใบยา (ไม่นับปุ่มเลือกเร็ว เฉพาะ Compound / เฉพาะ Standard / ทั้งหมด ที่ใช้เลือกแถว) */
async function typeControls(page: Page): Promise<string[]> {
  const texts = await page.getByRole('main').locator('button, [role=combobox], .ant-select, [role=menuitem], [role=switch], [role=radio]').evaluateAll((els) =>
    els
      .filter((e) => (e as HTMLElement).offsetParent !== null)
      .map((e) => `${(e as HTMLElement).innerText ?? ''} ${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('title') ?? ''}`.replace(/\s+/g, ' ').trim()),
  );
  return texts.filter((t) => /Standard|Compound|ประเภทใบยา|Fulfillment|เปลี่ยนประเภท/i.test(t) && !/^(เฉพาะ Compound|เฉพาะ Standard|ทั้งหมด)$/.test(t));
}
