import fs from 'node:fs';
import path from 'node:path';
import type { Page, Response } from '@playwright/test';
import { dismissToast, expectOk, gotoErDashboard, type ErVisit } from '../../../helpers/functions/er';
import { graphqlMutation } from '../../../helpers/functions/er-disposition';
import { erTriagePanel } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, expected, hideCompareTable, makeRunner, markEvidence, showCompareTable, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { gotoVisit, recordMenu } from '../../../mock-data/uat-play';

// SBH-3961 [Bug][ER][ประวัติทางการแพทย์] เปิดเมนู ประวัติทางการแพทย์ แล้วแอปแครช (.filter is not a function) — การ์ดบั๊กไม่มี TC
// Expected ของการ์ด: กดเมนู ประวัติทางการแพทย์ → แสดงหน้าประวัติทางการแพทย์ (ประวัติประจำเดือน / Underlying Disease / ประวัติผ่าตัด ฯลฯ) ใช้งานได้
// อาการบน SBH Prod เกิดเป็นบางครั้ง (6/11) ตอน "เปิดหน้า Visit รอบเดียวแล้วกดเมนู" + แอปเรียก GetUnderlyingDiseaseSnapshotByHN ที่คืน object
// ข้อทดสอบ (ผู้ใช้เลือก 12 พ.ย. 2026 "Dev-X + เขียนข้อจำกัด" · ลง Comment อย่างเดียว ไม่เปลี่ยนสถานะ):
//   ข้อ 1 ผู้ป่วย AUTO ไม่มี U/D · ข้อ 2 ผู้ป่วย AUTO มี U/D (E11.9) — เปิดหน้า Visit ใหม่แล้วกดเมนู ประวัติทางการแพทย์ ข้อละ ROUNDS รอบ (ตั้งต้น 5)
//   ทุกรอบ: ต้องไม่ขึ้น "Unexpected Application Error" · เห็นส่วน Underlying Disease (ข้อ 2 เห็นโรคที่บันทึก) · จด query U/D ที่แอปเรียก + ชนิดผล (array / object)
// ข้อจำกัด: Dev-X (main · index-Ra-7QGmf.js 12 พ.ย. 16:58) ไม่มี query GetUnderlyingDiseaseSnapshotByHN ในไฟล์แอปเลย — ตัวแก้ PR 2772 อยู่สาย release/v2.9-sbh
// ทำต่อรายเดิม: SBH3961_A / _B = HN,VN,EN · จำนวนรอบ SBH3961_ROUNDS
// รัน: npx playwright test --headed --grep @SBH-3961   (รายเดียว: --grep @SBH-3961-A)

const MENU = 'ประวัติทางการแพทย์';
const CRASH_RE = /Unexpected Application Error|is not a function/;
const ROUNDS = Number(process.env.SBH3961_ROUNDS ?? 5);
const UD_CODE = 'E11.9'; // รหัสที่ spec บันทึกให้ผู้ป่วยใหม่ (dev-x)
const UD_LABEL = process.env.SBH3961_UD_CODE ?? UD_CODE; // ป้ายบนภาพ — ผู้ป่วยเดิมระบุรหัสของตัวเอง (Prod 12 พ.ย.: HN 6904861 = I10)
const ENV_LABEL = SYSTEM === 'sbh-prod' ? 'SBH Prod' : SYSTEM === 'sbh-dev' ? 'SBH Dev' : 'Dev-X';
const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-3961' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

const STATE_FILE = path.join('.cache', 'SBH-3961', `visits-${process.env.SYSTEM ?? 'dev-x'}.json`);
function remember(key: string, v: ErVisit & { name: string }) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  let all: Record<string, unknown> = {};
  try { all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { /* ไฟล์ใหม่ */ }
  all[key] = { ...v, at: new Date().toISOString() };
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}

/** จด graphql ที่ชื่อมีคำ Underlying (query / mutation) + ชนิดของผลที่คืน */
interface UdCall { op: string; status: number; shape: string }
function trackUnderlying(page: Page) {
  const calls: UdCall[] = [];
  page.on('response', async (res: Response) => {
    if (!res.url().endsWith('/cortex-api/graphql') || res.request().method() !== 'POST') return;
    const body = res.request().postData() ?? '';
    const op = body.match(/(?:query|mutation)\s+(\w*Underlying\w*)/i)?.[1];
    if (!op) return;
    let shape = '?';
    try {
      const json = (await res.json()) as { data?: Record<string, unknown>; errors?: unknown[] };
      const values = Object.values(json.data ?? {});
      shape = values.map((v) => (Array.isArray(v) ? `array(${v.length})` : v === null ? 'null' : typeof v === 'object' ? `object{${Object.keys(v as object).join(',')}}` : typeof v)).join(' ') || 'ไม่มี data';
      if (json.errors?.length) shape += ` · errors ${json.errors.length}`;
    } catch { shape = 'อ่าน body ไม่ได้'; }
    calls.push({ op, status: res.status(), shape });
  });
  return calls;
}

/** ส่วน Underlying Disease ในหน้าที่เปิดอยู่ → เลือกโรค + ปุ่มบันทึกของส่วน (ยกจาก spec SBH-3182 · ฟอร์มคัดกรองมีปุ่มบันทึก / หน้าประวัติทางการแพทย์บันทึกตอนเลือก) */
async function saveUnderlying(page: Page, code: string): Promise<string> {
  const section = page.getByRole('main').getByRole('heading', { name: /Underlying Disease/ }).filter({ visible: true }).first().locator('xpath=ancestor::div[.//table][1]');
  await section.scrollIntoViewIfNeeded();
  await section.getByRole('combobox').first().click();
  await page.keyboard.type(code.replace('.', ''), { delay: 60 });
  const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: new RegExp(`^${code.replace('.', '\\.?')} - `) }).first();
  await expect(option, `ค้นโรค ${code} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
  const display = norm(await option.innerText()).replace(/^\S+ - /, '').replace(/ \([^a-z]*\)$/, '');
  const saved = graphqlMutation(page, 'UpsertUnderlyingDisease', 30_000);
  await option.click();
  const button = section.getByRole('button', { name: /บันทึก/ });
  if (await button.count()) await button.first().click();
  await expectOk(await saved, `บันทึกโรคประจำตัว ${code}`);
  await expect(section.locator('table')).toContainText(display);
  return display;
}

/** แท็บ "ประวัติทางการแพทย์" ของแผงเนื้อหา (ไม่ใช่รายการในเมนูซ้าย) */
const panelTab = (page: Page) => page.getByRole('main').locator(`xpath=.//*[not(ancestor::nav)][normalize-space(text())="${MENU}"]`).filter({ visible: true }).first();

/** เมนูซ้ายกางค้างทับแผงหลังกดเมนู (class _expanded_ · dev-x 12 พ.ย.) → คลิกที่ว่างบนแถบแท็บของแผง (ขวาของแท็บ) ให้หุบ · สำรอง: ที่ว่างในการ์ด On Warfarin */
async function collapseNav(page: Page) {
  const nav = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' });
  const expanded = () => nav.evaluate((el) => /_expanded_/.test(el.className)).catch(() => false);
  for (const [x, y] of [[600, 166], [520, 272]]) {
    if (!(await expanded())) break;
    await page.mouse.click(x, y);
    await page.waitForTimeout(1_200);
  }
  await expect.poll(expanded, { message: 'เมนูซ้ายต้องหุบก่อนตีกรอบหลักฐาน', timeout: 10_000 }).toBe(false);
  await page.mouse.move(1200, 1000);
}

/** ผู้ป่วย AUTO ใหม่ + Visit ER (ข้อ 2 บันทึก U/D ในส่วน Underlying Disease ของฟอร์มคัดกรอง) หรือรายเดิมจาก env */
async function preparePatient(page: Page, key: 'A' | 'B', note: (t: string, d: string) => void): Promise<ErVisit & { ud?: string }> {
  const env = process.env[`SBH3961_${key}`]?.split(',');
  if (env?.length === 3) {
    const v = { hn: env[0], vn: env[1], en: env[2] };
    note(`ผู้ป่วย ${key}`, `รายเดิม HN ${v.hn} · ${v.vn} · ${v.en}`);
    return key === 'B' ? { ...v, ud: process.env.SBH3961_UD ?? '' } : v;
  }
  // SBH Prod (ผู้ใช้สั่ง 12 พ.ย. 2026): อ่านอย่างเดียวกับผู้ป่วย AUTO เดิม — ห้ามสร้างผู้ป่วย / บันทึก U/D
  if (SYSTEM !== 'dev-x') throw new Error(`[${SYSTEM}] ต้องระบุผู้ป่วยเดิมด้วย SBH3961_${key}=HN,VN,EN (spec นี้ไม่สร้างผู้ป่วยบนระบบนี้)`);
  return test.step(`เตรียมข้อมูล: ผู้ป่วย ${key} AUTO ใหม่ + Visit ER${key === 'B' ? ` + U/D ${UD_CODE}` : ''}`, async () => {
    await expect(async () => { await gotoErDashboard(page); }, 'เปิด ER Dashboard').toPass({ timeout: 180_000 });
    const patient = newTestPatient(`MedHx3961${key}`);
    const visit = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    const name = `${patient.firstName} ${patient.familyName}`;
    note(`ผู้ป่วย ${key}`, `${name} · HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
    remember(key, { ...visit, name });
    if (key === 'A') return visit;
    await expect(erTriagePanel(page).getByRole('combobox', { name: 'Eye Opening (E)' }).first(), 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toBeVisible({ timeout: 150_000 });
    const ud = await saveUnderlying(page, UD_CODE);
    note(`ผู้ป่วย ${key} U/D`, `${UD_CODE} ${ud} (บันทึกที่ส่วน Underlying Disease ของฟอร์มคัดกรอง)`);
    return { ...visit, ud };
  });
}

// ------------------------------------------------------------------------------------------------
test.describe('SBH-3961 เปิดเมนู ประวัติทางการแพทย์ แล้วไม่แครช (Retest การ์ดบั๊ก)', () => {
  test.setTimeout(40 * 60_000);

  async function rounds(page: Page, visit: ErVisit & { ud?: string }, item: string, key: 'A' | 'B') {
    const r = makeRunner(page);
    const calls = trackUnderlying(page);
    // จดคำสั่งเขียนข้อมูลระหว่างช่วงทดสอบ (หลังเตรียมผู้ป่วย) — Prod ต้องเป็น 0
    const writes: string[] = [];
    page.on('request', (req) => {
      const m = req.method();
      const body = req.postData() ?? '';
      if (req.url().endsWith('/cortex-api/graphql') && /^\s*\{?.*"query"\s*:\s*"\s*mutation/s.test(body)) writes.push(`graphql mutation ${body.match(/mutation\s+(\w+)/)?.[1] ?? '?'}`);
      else if (['PUT', 'PATCH', 'DELETE'].includes(m) && req.url().includes('/cortex-api/')) writes.push(`${m} ${new URL(req.url()).pathname}`);
    });
    const result: CompareRow[] = [];
    const want = visit.ud ? `แสดงหน้า + U/D ${visit.ud}` : 'แสดงหน้า · ไม่แครช';
    await gotoVisit(page, visit);
    await startClip(page, `item${key === 'A' ? 1 : 2}`);
    for (let i = 1; i <= ROUNDS; i++) {
      await r.soft(`${item} รอบ ${i}/${ROUNDS} เปิดหน้า Visit ใหม่ แล้วกดเมนู ${MENU}`, async () => {
        await clearEvidenceMarks(page);
        await hideCompareTable(page);
        if (i > 1) await gotoVisit(page, visit); // รอบแรกเปิดไว้ก่อน startClip แล้ว · รอบต่อไป = เปิดหน้า Visit ใหม่ (โหลดเต็มหน้า 1 ครั้ง) เหมือนตอนเกิดบั๊ก
        await page.waitForTimeout(3_000);
        const from = calls.length;
        await recordMenu(page, MENU);
        const main = page.getByRole('main');
        const crash = page.getByText(CRASH_RE).first();
        const ud = main.getByRole('heading', { name: /Underlying Disease/ }).filter({ visible: true }).first();
        await expect(crash.or(ud), 'หลังกดเมนูต้องเห็นหน้าประวัติทางการแพทย์ (หรือข้อความแครช)').toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(2_500); // ให้ query U/D ทุกตัวตอบ + ส่วนอื่นโหลดครบ ก่อนสรุปว่าไม่แครช
        const crashed = await crash.isVisible().catch(() => false);
        if (!crashed) await collapseNav(page);
        const heads = crashed ? [] : (await main.getByRole('heading').filter({ visible: true }).allInnerTexts()).map(norm).filter(Boolean);
        const got = calls.slice(from).map((c) => `${c.op} ${c.status} ${c.shape}`);
        r.note(`${item} รอบ ${i}`, `${crashed ? 'แครช' : 'แสดงหน้า'} · หัวข้อ: ${heads.slice(0, 12).join(' / ') || '-'} · query U/D: ${got.join(' | ') || 'ไม่มี'}`);
        let udOk = true;
        if (!crashed && visit.ud) udOk = (await ud.locator('xpath=ancestor::div[.//table][1]').locator('table').innerText().catch(() => '')).includes(visit.ud);
        const snapshotCalled = got.some((g) => /Snapshot/i.test(g));
        const gotText = crashed ? 'แครช (Unexpected Application Error)' : `แสดงหน้า${visit.ud ? (udOk ? ` + U/D ${visit.ud}` : ' · ไม่เห็น U/D') : ' · ไม่แครช'}`;
        const ops = [...new Set(calls.slice(from).map((c) => `${c.op.replace(/^GetUnderlyingDisease/, 'U/D')} → ${c.shape.split('{')[0].split(' ')[0]}`))];
        result.push({ label: `รอบ ${i} · query ${ops.join(', ') || '-'}${snapshotCalled ? ' (เงื่อนไขเดียวกับที่เคยแครช)' : ''}`, values: [want, gotText], same: !crashed && udOk });
        if (crashed) {
          await markEvidence(expected(crash, `แสดงหน้า ${MENU} · จริง: แครช`));
        } else {
          const targets = [expected(panelTab(page), `เปิดหน้า ${MENU} · ไม่แครช`), expected(ud, visit.ud ? 'Underlying Disease' : 'Underlying Disease แสดง (ยังไม่มีโรค)')];
          if (visit.ud) targets.push(expected(ud.locator('xpath=ancestor::div[.//table][1]').locator('table').getByText(visit.ud).first(), `U/D ${UD_LABEL}`));
          await markEvidence(...targets);
        }
        expect(crashed, `รอบ ${i}: หน้า ${MENU} ต้องไม่แครช`).toBe(false);
        expect(udOk, `รอบ ${i}: ส่วน Underlying Disease ต้องเห็น ${visit.ud}`).toBe(true);
      });
    }
    await r.soft(`${item} สรุป ${ROUNDS} รอบ: เปิดเมนู ${MENU} แล้วไม่แครช`, async () => {
      await clearEvidenceMarks(page);
      await showCompareTable(page, `SBH-3961 ${item} (${ENV_LABEL} · ${ROUNDS} รอบ)`, ['Expected', 'จริง'], result, { side: 'right' });
      await markEvidence(expected(page.getByRole('main').getByRole('heading', { name: /Underlying Disease/ }).filter({ visible: true }).first(), `${result.filter((x) => x.same).length}/${ROUNDS} รอบไม่แครช`));
      expect(result.filter((x) => !x.same).map((x) => `${x.label}: ${x.values[1]}`)).toEqual([]);
    });
    await startClip(page, 'after');
    r.note(`${item} คำสั่งเขียนข้อมูลระหว่างทดสอบ`, writes.length ? writes.join(' | ') : 'ไม่มี (อ่านอย่างเดียว)');
    r.finish();
  }

  test('ข้อ 1 ผู้ป่วยไม่มี U/D: เปิดหน้า Visit ใหม่ แล้วกดเมนู ประวัติทางการแพทย์ ซ้ำหลายรอบ', { tag: ['@SBH-3961', '@SBH-3961-A'], annotation: [linear] }, async ({ page }) => {
    const r = makeRunner(page);
    const visit = await preparePatient(page, 'A', r.note);
    await rounds(page, visit, 'ข้อ 1 (ไม่มี U/D)', 'A');
  });

  test('ข้อ 2 ผู้ป่วยมี U/D: เปิดหน้า Visit ใหม่ แล้วกดเมนู ประวัติทางการแพทย์ ซ้ำหลายรอบ', { tag: ['@SBH-3961', '@SBH-3961-B'], annotation: [linear] }, async ({ page }) => {
    const r = makeRunner(page);
    const visit = await preparePatient(page, 'B', r.note);
    await rounds(page, visit, 'ข้อ 2 (มี U/D)', 'B');
  });
});
