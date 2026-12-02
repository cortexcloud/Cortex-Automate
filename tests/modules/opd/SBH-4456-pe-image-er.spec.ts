import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard } from '../../../helpers/functions/er';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { clearEvidenceMarks, clicked, expected, makeRunner, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM, recordMockPatient, registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, careMenu, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-4456 ส่วนที่ 2 (SBH Dev) — เตรียมผู้ป่วย ER · TC-007 (Trauma) · ปิด Visit O1 → TC-013 (อ่านอย่างเดียว)
// ส่วนที่ 1 (TC ฝั่ง OPD + กฎเรื่องกล้อง / ผู้ป่วย) อยู่ที่ SBH-4456-pe-image.spec.ts · ใช้ state ไฟล์เดียวกัน (.cache/4456/state-sbh-dev.json)
// ผู้ป่วยรวมทุกไฟล์ไม่เกิน 4 ราย (O1 O2 E1 T1) — เขียน pending ก่อนกดลงทะเบียน ถ้าไม่รู้ผลจะหยุด ไม่สร้างซ้ำ
// TC-013: ทั้งฟอร์ม G และ C บันทึกแล้วยังแก้ไขได้ (ไม่มีปุ่ม แก้ไข) → ตรวจหลังปิด Visit ที่การเงิน
// รัน: npm run test:sbh-dev -- --headed --grep "@SBH-4456-PREP( |$)" → "@SBH-4456-T( |$)" → "@SBH-4456-CLOSE-O1( |$)" → "@SBH-4456-RO( |$)"

const DIR = path.resolve('.cache/4456');
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
type Patient = { hn: string; vn: string; en: string };
type Stored = Partial<Patient> & { name?: string; pending?: boolean; triaged?: boolean; closed?: boolean };
const readState = () => JSON.parse(fs.readFileSync(STATE, 'utf8')) as Record<string, Stored>;
const saveState = (key: string, v: Stored) => fs.writeFileSync(STATE, JSON.stringify({ ...readState(), [key]: { ...readState()[key], ...v } }, null, 2));
function patient(key: string): Patient {
  const p = readState()[key];
  if (!p?.hn || !p.vn || !p.en) throw new Error(`ยังไม่มีผู้ป่วย ${key} ครบ HN / VN / EN — หยุด ไม่สร้างใหม่เอง`);
  return p as Patient;
}
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });

async function denyCamera(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const { targetInfo } = await cdp.send('Target.getTargetInfo');
  if (!targetInfo.browserContextId) throw new Error('หา browserContextId ไม่ได้ — หยุด');
  const origin = new URL(String(test.info().project.use.baseURL)).origin;
  await cdp.send('Browser.setPermission', { origin, permission: { name: 'camera' }, setting: 'denied', browserContextId: targetInfo.browserContextId });
}
async function assertCameraDenied(page: Page) {
  const state = await page.evaluate(() => navigator.permissions.query({ name: 'camera' as PermissionName }).then((r) => r.state));
  if (state !== 'denied') throw new Error(`สิทธิ์กล้องเป็น "${state}" ไม่ใช่ denied — หยุดทันที`);
}

for (const key of ['E1', 'T1'] as const) {
  const kindName = key === 'T1' ? 'Trauma' : 'Non-Trauma';
  test(`PREP-${key}: ผู้ป่วย AUTO + Visit ER + คัดกรอง ${kindName} (Super_User)`, { tag: ['@SBH-4456-PREP', `@SBH-4456-PREP-${key}`] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.setTimeout(12 * 60_000);
    await denyCamera(page);
    let v = readState()[key];
    if (!v?.hn) {
      if (v?.pending) throw new Error(`${key} "${v.name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
      if (Object.values(readState()).filter((x) => x.hn || x.pending).length >= 4) throw new Error('ครบเพดานผู้ป่วย 4 รายที่ผู้ใช้อนุญาตแล้ว — หยุด');
      await gotoErDashboard(page);
      const person = newTestPatient(`Pe${key}`);
      saveState(key, { name: `${person.firstName} ${person.familyName}`, pending: true });
      const visit = await registerAndOpenErVisit(page, person);
      saveState(key, { hn: visit.hn, vn: visit.vn, en: visit.en, pending: false });
      recordMockPatient(`SBH-4456 ${key}`, person, visit, 'ผู้ป่วย ER ทดสอบรูปใน PE · ปิด Visit ท้ายงาน');
      await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
      v = readState()[key];
    }
    if (v.triaged) return;
    await gotoVisit(page, patient(key));
    await assertCameraDenied(page);
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
    const kind = erTriagePanel(page).getByRole('radiogroup', { name: 'ประเภทฉุกเฉิน' }).first();
    await kind.scrollIntoViewIfNeeded();
    await kind.getByText(kindName, { exact: true }).click();
    await saveErTriageForm(page, `คัดกรอง ${key} (${kindName})`);
    saveState(key, { triaged: true });
    console.log(`    ${key} คัดกรองแล้ว (${kindName}): HN ${v.hn} · ${v.vn} · ${v.en}`);
  });
}

test.describe('SBH-4456 ER Physician Note แบบ Trauma', () => {
  test.use({ storageState: authFile('Doctor') });
  test('T: TC-007 แนบรูปจากเครื่องใน Physical examination general แบบ Trauma (T1 · Doctor)', { tag: ['@SBH-4456', '@SBH-4456-T', '@SBH-4519'], annotation: [linear('SBH-4456'), linear('SBH-4519')] }, async ({ page, browser }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.setTimeout(10 * 60_000);
    const { note, soft, finish } = makeRunner(page);
    const name = 'SBH-4456-T-TC007.png';
    const file = path.join(DIR, 'files', name);
    if (!fs.existsSync(file)) {
      const context = await browser.newContext({ viewport: { width: 361, height: 221 }, deviceScaleFactor: 1 });
      const p = await context.newPage();
      await p.setContent(`<body style="margin:0;background:#b45309;color:#fff;font:bold 24px Arial;display:flex;align-items:center;justify-content:center;height:100vh">${name}</body>`);
      await p.screenshot({ path: file, type: 'png' });
      await context.close();
    }
    await denyCamera(page);
    const uploads: number[] = [];
    page.on('response', (r) => { if (r.request().method() === 'PUT' && /\/store\/upsert/.test(r.url())) uploads.push(r.status()); });
    const visit = patient('T1');
    await gotoVisit(page, visit);
    await assertCameraDenied(page);
    const main = page.getByRole('main');
    // Doctor เปิดหน้า Visit แล้วได้แท็บ คัดกรอง ER → เปิด ER Physician Note จากเมนูขวา (SBH Dev 1 ธ.ค. 2026)
    await page.waitForTimeout(8_000);
    await careMenu(page, 'ER Physician Note', main.getByRole('heading', { name: 'ER Physician Note' }).first());
    const survey = main.getByText(/Trauma Primary Survey/i).filter({ visible: true }).first();
    await expect(survey, 'ต้องเป็น ER Physician Note แบบ Trauma (มี Trauma Primary Survey)').toBeVisible({ timeout: 150_000 });
    const field = main.locator('.rich-text-field').filter({ has: page.getByRole('button', { name: 'Attach image' }) }).filter({ visible: true }).first();
    const attach = field.getByRole('button', { name: 'Attach image' });
    await expect(attach, 'Physical examination general ต้องมีปุ่มแนบรูป').toBeVisible({ timeout: 120_000 });
    const host = await field.evaluate((el) => ((el.getRootNode() as ShadowRoot).host?.tagName ?? '-').toLowerCase());
    note('ข้อมูล', `<${host}> · HN ${visit.hn} · ${visit.vn} · ${visit.en} · กล้อง denied`);
    await page.waitForTimeout(5_000);
    await survey.scrollIntoViewIfNeeded();
    await startClip(page, 'TC-007');
    await markEvidence(expected(survey, 'ฟอร์มแบบ Trauma'));
    await snapEvidence(page, 'TC-007 ฟอร์มแบบ Trauma');
    await clearEvidenceMarks(page);
    await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(2_000);
    await soft('TC-007 (SBH-4519) แนบรูป → รูปแสดงใน PE แบบ Trauma', async () => {
      await markEvidence(clicked(attach, 'แนบรูป'));
      await snapEvidence(page, 'TC-007 ก่อนกด แนบรูป');
      await clearEvidenceMarks(page);
      const chooser = page.waitForEvent('filechooser', { timeout: 20_000 });
      chooser.catch(() => undefined);
      await attach.click();
      await (await chooser).setFiles(file);
      const image = field.locator(`img[alt="${name}"]`).last();
      await expect(image).toBeVisible({ timeout: 60_000 });
      await expect.poll(() => image.evaluate((el) => `${(el as HTMLImageElement).naturalWidth}x${(el as HTMLImageElement).naturalHeight}`), { timeout: 30_000 }).toBe('361x221');
      await image.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      note('TC-007', `อัปโหลด ${uploads.join(',')} · ${name} 361x221`);
      await markEvidence(expected(image, 'รูปแสดงใน PE แบบ Trauma'));
    });
    await startClip(page, 'after-T');
    finish();
  });
});

test('CLOSE-O1: ปิด Visit ของ O1 ที่การเงิน (Super_User)', { tag: ['@SBH-4456-CLOSE-O1'] }, async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
  test.setTimeout(6 * 60_000);
  await denyCamera(page);
  const v = patient('O1');
  const closed = await closeVisitAtCashier(page, v.hn, v.vn);
  saveState('O1', { closed: true });
  console.log(`    ปิด Visit O1 HN ${v.hn} · ${v.vn}: ${closed.result} · ค้างชำระ ${closed.outstanding ?? '-'}`);
});

test.describe('SBH-4456 OPD Note แบบอ่านอย่างเดียว', () => {
  test.use({ storageState: authFile('Doctor') });
  // โหมดอ่านของ 2 ฟอร์มต่างกัน (1 ธ.ค. 2026):
  //   G = หลังปิด Visit (O1) ขึ้น "ปิด Encounter แล้ว — อ่านอย่างเดียว"
  //   C = ทันทีหลังกด สร้าง (O2 · มีปุ่ม แก้ไข) · โหลดหน้าใหม่ / ปิด Visit แล้วยังเป็นโหมดแก้ไข
  // ห้ามพิสูจน์ด้วย contenteditable ของตัวรูป (เป็น false เสมอ) → นับ toolbar / ปุ่มที่มองเห็น + ภาพต้องเห็นหัวข้อ PE กับพื้นที่ใต้หัวข้อ
  for (const key of ['G', 'C'] as const) {
    test(`RO-${key}: TC-013 ฟอร์ม ${key} แบบอ่านอย่างเดียว ไม่มีปุ่มแนบรูป / ถ่ายรูป (Doctor)`, { tag: ['@SBH-4456', '@SBH-4456-RO', `@SBH-4456-RO-${key}`, '@SBH-4525'], annotation: [linear('SBH-4456'), linear('SBH-4525')] }, async ({ page }) => {
      test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
      test.setTimeout(8 * 60_000);
      const who = key === 'G' ? 'O1' : 'O2';
      if (key === 'G' && !readState().O1?.closed) throw new Error('ยังไม่ได้ปิด Visit O1 — หยุด');
      if (key === 'C' && readState().O2?.closed) throw new Error('ปิด Visit O2 แล้ว — หยุด');
      const p = patient(who);
      const { note, soft, finish } = makeRunner(page);
      const main = page.getByRole('main');
      await denyCamera(page);
      await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
      await assertCameraDenied(page);
      await expect(main.getByText(`HN ${p.hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
      await page.waitForTimeout(12_000);
      let proof = main.getByText(/ปิด Encounter แล้ว/).filter({ visible: true }).first();
      let heading = main.getByText('Physical examination general', { exact: true }).filter({ visible: true }).first();
      if (key === 'C') {
        const nav = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' });
        await nav.getByRole('menuitem').filter({ hasText: /^\s*OPD\s*$/ }).first().click({ force: true });
        const form = page.locator('sbh-general-opd-note-v2').filter({ visible: true }).first();
        await expect(form).toBeVisible({ timeout: 120_000 });
        await expect(async () => {
          await page.mouse.click(700, 168);
          await page.mouse.move(960, 600);
          await page.waitForTimeout(800);
          expect((await nav.boundingBox())?.width ?? 0, 'เมนูซ้ายต้องหุบ').toBeLessThan(80);
        }).toPass({ timeout: 20_000 });
        await expect(form.locator('.rich-text-field img[alt^="capture-"]').first(), 'ต้องมีรูปที่บันทึกไว้จาก TC-005').toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(5_000);
        // กด สร้าง แล้วบางครั้งไม่ส่ง contribution ("Submit failed: TypeError: t is not iterable" แบบ SBH-3184) → กดซ้ำได้ไม่เกิน 3 ครั้ง จดผลทุกครั้ง
        const errors: string[] = [];
        page.on('console', (m) => { if (m.type() === 'error' && /Submit failed/.test(m.text())) errors.push(m.text().split(' at ')[0].slice(0, 90)); });
        let status = 0;
        for (let n = 1; n <= 3 && status !== 201; n++) {
          errors.length = 0;
          const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname), { timeout: 15_000 }).then((r) => r.status(), () => 0);
          await main.getByRole('button', { name: /^save (สร้าง|บันทึก)$/ }).filter({ visible: true }).first().click();
          status = await saved;
          note('TC-013 C เตรียม', `กด สร้าง ครั้งที่ ${n} → contribution ${status || 'ไม่ถูกส่งใน 15 วินาที'} · ${errors[0] ?? 'ไม่มี error'}`);
        }
        if (status !== 201) throw new Error('กด สร้าง 3 ครั้งแล้วบันทึกไม่สำเร็จ จึงไม่มีโหมดดูให้ตรวจ (ตรวจไม่ได้ ไม่ใช่ TC-013 ไม่ผ่าน)');
        proof = main.getByRole('button', { name: /แก้ไข$/ }).filter({ visible: true }).first();
        heading = main.getByText('Physical Examination (PE)', { exact: true }).filter({ visible: true }).first();
        await expect(proof).toBeVisible({ timeout: 30_000 });
        await expect(page.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
      }
      await expect(heading, 'ต้องเห็นหัวข้อ Physical Examination').toBeVisible({ timeout: 60_000 });
      await heading.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.mouse.move(960, 600);
      await page.waitForTimeout(2_000);
      await startClip(page, `TC-013-${key}`);
      await page.waitForTimeout(3_000);
      await soft(`TC-013 (SBH-4525) [${key}] แบบอ่านอย่างเดียว → ไม่มีปุ่มแนบรูป / ถ่ายรูป`, async () => {
        const seen = (l: ReturnType<Page['locator']>) => l.filter({ visible: true }).count();
        const found = {
          attach: await seen(page.getByRole('button', { name: 'Attach image' })),
          camera: await seen(page.getByRole('button', { name: 'Take photo' })),
          toolbar: await seen(page.locator('.rich-text-field__toolbar')),
        };
        const readOnly = await proof.isVisible();
        note(`TC-013 ${key}`, `HN ${p.hn} · หลักฐานโหมดอ่าน "${readOnly ? (await proof.innerText()).trim() : 'ไม่พบ'}" · แนบรูป ${found.attach} · ถ่ายรูป ${found.camera} · toolbar ${found.toolbar}`);
        expect(readOnly, 'เงื่อนไข TC: ต้องเป็นแบบอ่านอย่างเดียวจริง').toBe(true);
        await markEvidence(expected(heading, 'ไม่มีแถบเครื่องมือ / ปุ่มแนบรูป / ถ่ายรูป'), expected(proof, key === 'G' ? 'อ่านอย่างเดียว' : 'โหมดดู'));
        await page.waitForTimeout(2_500);
        expect(found).toEqual({ attach: 0, camera: 0, toolbar: 0 });
      });
      await page.waitForTimeout(1_000);
      await startClip(page, `after-RO-${key}`);
      finish();
    });
  }
});

// ปิด Visit ที่เหลือหลังเก็บหลักฐานครบ (ผู้ใช้เลือก "ปิด Visit ทุกใบ") — เฉพาะผู้ป่วย AUTO ในไฟล์ state เท่านั้น
test('CLOSE-REST: ปิด Visit O2 / E1 / T1 ที่การเงิน (Super_User)', { tag: ['@SBH-4456-CLOSE-REST'] }, async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
  test.setTimeout(12 * 60_000);
  await denyCamera(page);
  const failed: string[] = [];
  for (const key of ['O2', 'E1', 'T1']) {
    const s = readState()[key];
    if (s?.closed) continue;
    if (!s?.name?.startsWith('AUTO ')) throw new Error(`${key} ไม่ใช่ผู้ป่วย AUTO — หยุด`);
    const v = patient(key);
    try {
      const closed = await closeVisitAtCashier(page, v.hn, v.vn);
      saveState(key, { closed: true });
      console.log(`    ปิด Visit ${key} HN ${v.hn} · ${v.vn}: ${closed.result} · ค้างชำระ ${closed.outstanding ?? '-'}`);
    } catch (e) {
      failed.push(key);
      console.log(`    ปิด Visit ${key} HN ${v.hn} · ${v.vn} ไม่สำเร็จ — ${(e as Error).message.split('\n')[0]}`);
    }
  }
  expect(failed, 'Visit ที่ปิดไม่สำเร็จ').toEqual([]);
});
