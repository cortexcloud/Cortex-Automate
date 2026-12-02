import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { clearEvidenceMarks, clicked, expected, filled, holdForClip, makeRunner, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';
import { careMenu, gotoVisit } from '../../../mock-data/uat-play';
import { authFile } from '../../../utils/env';

// SBH-4456 ส่วนที่ 3 (SBH Dev) — TC ที่ใช้ "กล้องจริง" ของเครื่อง: TC-003 / 005 (G + C · O2) · 006 (E1) · 008 (T1) + TC-013 ฟอร์ม C ทันทีหลังบันทึก
// ผู้ใช้เลือก "กล้องจริง หันไปที่สิ่งของ" และบอก "กล้องพร้อมแล้ว" (1 ธ.ค. 2026) · กดถ่าย = อัปโหลดรูปขึ้น SBH Dev ทันที
// ลำดับบังคับ:
//   1) SBH4456_CAMERA=preview … --grep "@SBH-4456-CAM-PREVIEW( |$)"  ภาพนิ่ง 1 ภาพ (.cache/4456/cam-preview.png) ไม่เปิดผู้ป่วย ไม่อัปโหลด ไม่อัดวิดีโอ
//   2) คนตรวจภาพ: ไม่มีคน / หน้าจอ / เอกสาร → สร้างไฟล์ .cache/4456/cam-approved.txt
//   3) SBH4456_CAMERA=run … --grep "@SBH-4456-CAM-(G|C|E|T)( |$)" ภายใน 10 นาทีหลังอนุมัติ ไม่งั้นหยุด
// ไม่ตั้ง SBH4456_CAMERA = ข้ามทุกเทสในไฟล์นี้ (กล้องไม่เปิด)

const MODE = process.env.SBH4456_CAMERA;
const SKIP = process.env.SBH4456_SKIP?.split(',') ?? []; // เช่น TC-003-G = มีผลแล้ว ไม่ถ่ายซ้ำ
const DIR = path.resolve('.cache/4456');
const PREVIEW = path.join(DIR, 'cam-preview.png');
const APPROVED = path.join(DIR, 'cam-approved.txt');
type Patient = { hn: string; vn: string; en: string };
function patient(key: string): Patient {
  const p = (JSON.parse(fs.readFileSync(path.join(DIR, `state-${SYSTEM}.json`), 'utf8')) as Record<string, Partial<Patient> & { closed?: boolean }>)[key];
  if (!p?.hn || !p.vn || !p.en || p.closed) throw new Error(`ผู้ป่วย ${key} ไม่พร้อม (ไม่ครบ หรือปิด Visit แล้ว) — หยุด ไม่สร้างใหม่`);
  return p as Patient;
}
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const meta = (key: string, ...ids: string[]) => ({ tag: ['@SBH-4456-CAM', `@SBH-4456-CAM-${key}`, ...ids.map((i) => `@${i}`)], annotation: [linear('SBH-4456'), ...ids.map(linear)] });
const originOf = () => new URL(String(test.info().project.use.baseURL)).origin;

function requireApproval() {
  if (!fs.existsSync(APPROVED) || !fs.existsSync(PREVIEW)) throw new Error('ยังไม่มีการอนุมัติภาพตัวอย่าง — หยุด ไม่เปิดกล้อง');
  if (fs.statSync(APPROVED).mtimeMs < fs.statSync(PREVIEW).mtimeMs) throw new Error('ภาพตัวอย่างใหม่กว่าการอนุมัติ — ต้องตรวจภาพใหม่');
  const age = (Date.now() - fs.statSync(APPROVED).mtimeMs) / 60_000;
  if (age > 10) throw new Error(`อนุมัติภาพไว้ ${age.toFixed(1)} นาทีแล้ว (เกิน 10) — ต้องดูภาพตัวอย่างใหม่ก่อน`);
}
async function allowCamera(page: Page) {
  requireApproval();
  await page.context().grantPermissions(['camera'], { origin: originOf() });
}

test('CAM-PREVIEW: ภาพนิ่งจากกล้อง 1 ภาพ (ไม่อัปโหลด ไม่อัดวิดีโอ)', { tag: ['@SBH-4456-CAM-PREVIEW'] }, async ({ browser }) => {
  test.skip(MODE !== 'preview' || SYSTEM !== 'sbh-dev', 'ตั้ง SBH4456_CAMERA=preview เมื่อผู้ใช้บอกว่ากล้องพร้อม');
  fs.rmSync(APPROVED, { force: true }); // ภาพใหม่ต้องอนุมัติใหม่เสมอ
  // browser.newContext ในเทสรับ storageState ของ project มาด้วย (เจอ 1 ธ.ค. 2026: หน้า preview ส่ง POST token) → ล้าง session เอง · ไม่ใช้ fixture page จึงไม่มีวิดีโอ
  const context = await browser.newContext({ baseURL: originOf(), viewport: { width: 800, height: 700 }, storageState: { cookies: [], origins: [] } });
  const blocked: string[] = [];
  // บล็อกทุกคำขอที่ไม่ใช่ GET / HEAD / OPTIONS ก่อนออกจากเครื่อง และปิด service worker ไม่ได้ผ่าน route → ตรวจซ้ำด้วย event request
  await context.route('**/*', (route) => {
    const r = route.request();
    if (/^(GET|HEAD|OPTIONS)$/.test(r.method())) return route.continue();
    blocked.push(`${r.method()} ${new URL(r.url()).pathname}`);
    return route.abort();
  });
  try {
    await context.grantPermissions(['camera'], { origin: originOf() });
    const page = await context.newPage();
    const writes: string[] = [];
    context.on('request', (r) => { if (!/^(GET|HEAD|OPTIONS)$/.test(r.method())) writes.push(`${r.method()} ${new URL(r.url()).pathname}`); });
    await page.goto('/cortex/welcome', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    const shot = await page.evaluate(async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } } });
      try {
        const video = document.createElement('video');
        video.muted = true;
        video.srcObject = stream;
        await video.play();
        await new Promise((r) => setTimeout(r, 2_500)); // ให้กล้องปรับแสง
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d')!.drawImage(video, 0, 0);
        return { label: stream.getVideoTracks()[0].label, w: canvas.width, h: canvas.height, data: canvas.toDataURL('image/png') };
      } finally {
        stream.getTracks().forEach((t) => t.stop());
      }
    });
    fs.writeFileSync(PREVIEW, Buffer.from(shot.data.split(',')[1], 'base64'));
    console.log(`    กล้อง "${shot.label}" · ${shot.w}x${shot.h} · cookie ตอนจบ ${(await context.cookies()).length}`);
    console.log(`    คำสั่งเขียนที่เห็น: ${writes.join(', ') || 'ไม่มี'} · ที่บล็อก: ${blocked.join(', ') || 'ไม่มี'}`);
    expect(writes, 'หน้า preview ต้องไม่มีคำสั่งเขียน').toEqual([]);
    expect(shot.label, 'ต้องเป็นกล้องจริง ไม่ใช่กล้องจำลอง').not.toMatch(/fake/i);
  } finally {
    await context.close();
  }
});

// ---------------------------------------------------------------------------------------------- ถ่ายรูป
interface Shot { src: string; alt: string; w: number; h: number }
const pictures = (field: Locator) => field.locator('[contenteditable] img:not(.ProseMirror-separator)');
// รูปทุกใบใช้ path เดียวกัน (/cortex-api/store?resourceId=…) เทียบ src ที่ตัด query ไม่ได้ (เจอ 1 ธ.ค. 2026) → ใช้ alt = capture-<เวลา>.jpg ที่ไม่ซ้ำต่อการถ่าย
const CAPTURE = /^capture-\d+\.jpe?g$/;
const listImages = (field: Locator) =>
  pictures(field).evaluateAll((els) => els.map((e) => ({ src: e.getAttribute('src') ?? '', alt: e.getAttribute('alt') ?? '', w: (e as HTMLImageElement).naturalWidth, h: (e as HTMLImageElement).naturalHeight })));

/** กดถ่ายรูปบน toolbar → ภาพจากกล้องจริงขึ้น → กดถ่ายรูปใน dialog → รูปใหม่ขึ้นใน PE (เทียบ src กับก่อนถ่าย) */
async function capture(page: Page, field: Locator, tc: string, note: (t: string, d: string) => void): Promise<Shot> {
  requireApproval();
  const before = await listImages(field);
  const uploads: number[] = [];
  const onRes = (r: { request(): { method(): string }; url(): string; status(): number }) => { if (r.request().method() === 'PUT' && /\/store\/upsert/.test(r.url())) uploads.push(r.status()); };
  page.on('response', onRes);
  try {
    const open = field.getByRole('button', { name: 'Take photo' });
    await markEvidence(clicked(open, 'ถ่ายรูป'));
    await snapEvidence(page, `${tc} ก่อนกด ถ่ายรูป`);
    await clearEvidenceMarks(page);
    await open.click();
    const modal = page.getByTestId('camera-capture-modal').first();
    const video = modal.locator('video').first();
    await expect(video, 'dialog ถ่ายรูปต้องแสดงภาพจากกล้อง').toBeVisible({ timeout: 20_000 });
    await expect.poll(() => video.evaluate((el) => (el as HTMLVideoElement).videoWidth), { message: 'ต้องมีภาพจากกล้อง', timeout: 20_000 }).toBeGreaterThan(0);
    const label = await video.evaluate((el) => ((el as HTMLVideoElement).srcObject as MediaStream).getVideoTracks()[0].label);
    expect(label, 'ต้องเป็นกล้องจริง').not.toMatch(/fake/i);
    await page.waitForTimeout(2_000); // ให้กล้องปรับแสง
    const shoot = modal.getByRole('button', { name: 'ถ่ายรูป', exact: true }).last();
    await expect(shoot).toBeEnabled();
    await markEvidence(clicked(shoot, 'ถ่ายรูป'));
    await snapEvidence(page, `${tc} ภาพจากกล้อง ก่อนกดถ่าย`);
    await clearEvidenceMarks(page);
    await shoot.click({ timeout: 10_000 });
    await expect(modal, 'ถ่ายแล้ว dialog ต้องปิด').toBeHidden({ timeout: 60_000 });
    const old = new Set(before.map((x) => x.alt));
    let added: Shot | undefined;
    await expect
      .poll(async () => {
        added = (await listImages(field)).find((x) => CAPTURE.test(x.alt) && !old.has(x.alt) && x.w > 0);
        return Boolean(added);
      }, { message: 'รูปที่ถ่ายต้องแสดงใน Physical Examination', timeout: 60_000 })
      .toBe(true);
    await page.waitForTimeout(3_000); // ฟอร์ม C เคยโหลดใหม่แล้วรูปหาย — ต้องยังอยู่หลังจากนั้น
    const after = await listImages(field);
    note(tc, `กล้อง "${label}" · อัปโหลด ${uploads.join(',')} · รูปใหม่ alt="${added!.alt}" ${added!.w}x${added!.h} · รูปก่อน / หลัง ${before.length} / ${after.length}`);
    expect(after.some((x) => x.alt === added!.alt), 'รูปที่ถ่ายต้องยังอยู่หลังรอ 3 วินาที').toBe(true);
    return added!;
  } finally {
    page.off('response', onRes);
  }
}
/** รูปที่ถ่ายไว้ (ตาม src) บนหน้า — ทั้งช่องแก้ไขและโหมดดู */
async function findShot(page: Page, shot: Shot): Promise<Locator> {
  const image = page.locator(`img[alt="${shot.alt}"]`).filter({ visible: true }).last();
  await expect(image, 'ต้องเห็นรูปเดิมที่ถ่ายไว้').toBeVisible({ timeout: 90_000 });
  await expect.poll(() => image.evaluate((e) => `${(e as HTMLImageElement).naturalWidth}x${(e as HTMLImageElement).naturalHeight}`), { timeout: 30_000 }).toBe(`${shot.w}x${shot.h}`);
  await image.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  return image;
}
/** ฉบับที่บันทึกแล้ว (mode=committed) ต้องมีรูปนี้ — หน้าจออาจแสดงจากร่าง */
function trackAuth(page: Page) {
  let auth = '';
  page.on('request', (r) => { if (r.url().includes('/cortex-api/') && r.headers().authorization) auth = r.headers().authorization; });
  return async (en: string, shot: Shot) => {
    const res = await page.request.get(`/cortex-api/clinical-form-groups?encounterId=${en}&mode=committed`, { headers: { authorization: auth } });
    const body = await res.text();
    return { status: res.status(), found: body.includes(shot.alt) };
  };
}
const fieldIn = (scope: Page | Locator, page: Page) =>
  scope.locator('.rich-text-field').filter({ has: page.getByRole('button', { name: 'Attach image' }) }).filter({ visible: true }).first();

// ---------------------------------------------------------------------------------------------- OPD (O2)
const FORM = { G: 'physical-examination-freetext-general-v1', C: 'sbh-general-opd-note-v2' } as const;
async function openOpd(page: Page, key: 'G' | 'C', p: Patient) {
  await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.getByRole('tab', { name: /GENERAL OPD Note/i }).first()).toBeVisible({ timeout: 120_000 });
  if (key === 'C') {
    await page.waitForTimeout(5_000);
    const nav = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' });
    await nav.getByRole('menuitem').filter({ hasText: /^\s*OPD\s*$/ }).first().click({ force: true });
    await expect(page.locator(FORM.C).filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 });
    await expect(async () => {
      await page.mouse.click(700, 168);
      await page.mouse.move(960, 600);
      await page.waitForTimeout(800);
      expect((await nav.boundingBox())?.width ?? 0, 'เมนูซ้ายต้องหุบ').toBeLessThan(80);
    }).toPass({ timeout: 20_000 });
  }
  const field = fieldIn(page.locator(FORM[key]).filter({ visible: true }).first(), page);
  await expect(field.getByRole('button', { name: 'Take photo' })).toBeVisible({ timeout: 90_000 });
  await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(4_000);
  return field;
}
/** เลือก Diagnosis K30 ในแถวแรก (ถ้ายังไม่เลือก) */
async function pickK30(page: Page, row: Locator) {
  await row.scrollIntoViewIfNeeded();
  if (!/K30/.test(await row.innerText())) {
    await row.getByRole('combobox').first().click();
    await page.keyboard.type('K30', { delay: 60 });
    const option = page.getByRole('option').filter({ visible: true }).filter({ hasText: /^\s*K30\b/ }).first();
    await expect(option).toBeVisible({ timeout: 20_000 });
    await option.click();
    await page.waitForTimeout(1_500);
  }
  await markEvidence(filled(row, 'K30'));
  await snapEvidence(page, 'กรอก Diagnosis K30');
  await clearEvidenceMarks(page);
  await page.waitForTimeout(5_000); // ร่างเก็บเสร็จก่อนกดบันทึก
}
async function clickSave(page: Page, save: Locator, what: string) {
  await markEvidence(clicked(save, 'บันทึก'));
  await snapEvidence(page, `ก่อนกด — บันทึก ${what}`);
  await clearEvidenceMarks(page);
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(new URL(r.url()).pathname), { timeout: 90_000 });
  saved.catch(() => undefined);
  await save.click();
  const res = await saved;
  expect(res.ok(), `บันทึก ${what} ได้ ${res.status()} ${res.ok() ? '' : (await res.text()).slice(0, 300)}`).toBe(true);
}

/**
 * ฟอร์ม C: บันทึกตามขั้นของผู้ใช้จริง — เลือก Diagnosis ในฟอร์ม → กด "สร้าง" (ไม่คลิกแท็บ OPD Note แบบ saveOpdNote)
 * 1 ธ.ค. 2026: กด "สร้าง" แล้ว console "Submit failed: TypeError: t is not iterable" (ข้อความเดียวกับ SBH-3184) ไม่มีคำสั่ง contribution และฟอร์มโหลดใหม่ รูปหาย
 * จดจำนวนรูป / error ทุกขั้น · ไม่มี contribution ใน 30 วินาที = บันทึกไม่สำเร็จ
 */
async function saveFormC(page: Page, field: Locator, note: (t: string, d: string) => void) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /Submit failed|TypeError/.test(m.text())) errors.push(m.text().split(' at ')[0].slice(0, 120)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 120)}`));
  const form = page.locator(FORM.C).filter({ visible: true }).first();
  const alts = async () => (await listImages(field)).map((x) => x.alt).join(', ') || 'ไม่มีรูป';
  const search = form.getByPlaceholder('ค้นหา', { exact: true }).first();
  await search.scrollIntoViewIfNeeded();
  await search.click();
  await search.fill('M545');
  const option = page.getByText(/^M545 - /).first();
  await option.waitFor({ timeout: 20_000 });
  await option.click();
  const dx = form.getByPlaceholder('M545', { exact: true }).first();
  await expect(dx, 'ต้องเลือก Diagnosis M545 ได้').toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(2_000);
  note('TC-005 C หลังเลือก Diagnosis', `รูป: ${await alts()}`);
  await markEvidence(filled(dx, 'M545'));
  await snapEvidence(page, 'TC-005 C เลือก Diagnosis M545');
  await clearEvidenceMarks(page);
  const save = page.getByRole('main').getByRole('button', { name: /^save (สร้าง|บันทึก)$/ }).filter({ visible: true }).first();
  await markEvidence(clicked(save, 'สร้าง'));
  await snapEvidence(page, 'TC-005 C ก่อนกด สร้าง');
  await clearEvidenceMarks(page);
  note('TC-005 C ก่อนกดสร้าง', `รูป: ${await alts()}`);
  const saved = page
    .waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname), { timeout: 30_000 })
    .then((r) => r.status(), () => 0);
  await save.click();
  const status = await saved;
  const notice = (await page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).allInnerTexts()).join(' / ');
  note('TC-005 C หลังกดสร้าง', `contribution ${status || 'ไม่ถูกส่งใน 30 วินาที'} · รูป: ${status ? '-' : await alts()} · แจ้งเตือน "${notice || 'ไม่มี'}" · error: ${[...new Set(errors)].join(' | ') || 'ไม่มี'}`);
  if (!status) await field.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
  expect(status, 'กดสร้างแล้วต้องส่งคำสั่งบันทึก (contribution)').toBe(201);
}

test.describe('SBH-4456 ถ่ายรูปด้วยกล้องจริง', () => {
  test.use({ storageState: authFile('Doctor') });
  test.beforeEach(() => {
    test.skip(MODE !== 'run' || SYSTEM !== 'sbh-dev', 'ตั้ง SBH4456_CAMERA=run หลังตรวจภาพตัวอย่างแล้วเท่านั้น');
    test.setTimeout(10 * 60_000);
    requireApproval();
  });

  for (const key of ['G', 'C'] as const) {
    test(`CAM-${key}: TC-003 / 005${key === 'C' ? ' / 013' : ''} ฟอร์ม ${key} (O2 · Doctor)`, meta(key, 'SBH-4515', 'SBH-4517', ...(key === 'C' ? ['SBH-4525'] : [])), async ({ page }) => {
      const { note, soft, finish } = makeRunner(page);
      const p = patient('O2');
      const committed = trackAuth(page);
      await allowCamera(page);
      let field = await openOpd(page, key, p);

      if (!SKIP.includes(`TC-003-${key}`)) {
      await startClip(page, `TC-003-${key}`);
      await holdForClip(page, 1_000);
      await soft(`TC-003 (SBH-4515) [${key}] ถ่ายรูป → รูปแสดงใน PE`, async () => {
        const shot = await capture(page, field, `TC-003 ${key}`, note);
        await markEvidence(expected(await findShot(page, shot), 'รูปที่ถ่ายแสดงใน PE'));
      });
      await clearEvidenceMarks(page);
      }

      await startClip(page, `prep-TC-005-${key}`);
      field = await openOpd(page, key, p);
      await startClip(page, `TC-005-${key}`);
      await holdForClip(page, 1_000);
      let shot: Shot | undefined;
      const saved = await soft(`TC-005 (SBH-4517) [${key}] ขั้น 1 ถ่ายรูป → บันทึก`, async () => {
        shot = await capture(page, field, `TC-005 ${key}`, note);
        await markEvidence(filled(await findShot(page, shot), 'รูปที่จะบันทึก'));
        await snapEvidence(page, `TC-005 ${key} รูปก่อนบันทึก`);
        await clearEvidenceMarks(page);
        if (key === 'G') {
          const main = page.getByRole('main');
          await pickK30(page, main.locator('diagnosis-onset-general-v2').locator('[data-dx-index="0"]').first());
          const save = main.getByText('GENERAL OPD Note', { exact: true }).filter({ visible: true }).last().locator('xpath=ancestor::*[.//button[normalize-space()="บันทึก"]][1]').getByRole('button', { name: 'บันทึก', exact: true }).first();
          await clickSave(page, save, 'GENERAL OPD Note');
        } else await saveFormC(page, field, note);
        await clearEvidenceMarks(page);
        await markEvidence(expected(page.getByRole('main').getByText(/บันทึกจากแบบฟอร์มนี้|^แก้ไขล่าสุดโดย/).filter({ visible: true }).first(), 'บันทึกสำเร็จ'));
      });
      await clearEvidenceMarks(page);

      if (key === 'C') {
        // ฟอร์ม C เป็นโหมดดูเฉพาะทันทีหลังบันทึก (โหลดหน้าใหม่แล้วกลับเป็นโหมดแก้ไข) → เก็บ TC-013 ตรงนี้
        if (!saved || !shot) note('TC-013 C', 'ตรวจไม่ได้ เพราะ TC-005 ยังบันทึกไม่สำเร็จ');
        else {
          const kept = shot;
          await startClip(page, 'TC-013-C');
          await soft('TC-013 (SBH-4525) [C] ทันทีหลังบันทึก: โหมดดู → ไม่มีปุ่มแนบรูป / ถ่ายรูป', async () => {
            const edit = page.getByRole('main').getByRole('button', { name: /แก้ไข$/ }).filter({ visible: true }).first();
            await expect(edit, 'ต้องเป็นโหมดดู (มีปุ่ม แก้ไข)').toBeVisible({ timeout: 30_000 });
            const image = await findShot(page, kept);
            const count = (n: string) => page.getByRole('button', { name: n }).filter({ visible: true }).count();
            const buttons = { attach: await count('Attach image'), camera: await count('Take photo'), editor: await page.locator('.rich-text-field__toolbar').filter({ visible: true }).count() };
            note('TC-013 C', `มีปุ่ม แก้ไข · แนบรูป ${buttons.attach} · ถ่ายรูป ${buttons.camera} · toolbar ${buttons.editor}`);
            expect(buttons).toEqual({ attach: 0, camera: 0, editor: 0 });
            await markEvidence(expected(image, 'โหมดดู ไม่มีปุ่มแนบรูป / ถ่ายรูป'));
          });
          await clearEvidenceMarks(page);
        }
      }

      if (saved && shot) {
        const kept = shot;
        await startClip(page, `TC-005-${key}-reload`);
        await soft(`TC-005 (SBH-4517) [${key}] ขั้น 2 โหลดหน้าใหม่ → รูปเดิมยังแสดง`, async () => {
          await openOpd(page, key, p);
          const image = await findShot(page, kept);
          if (key === 'G') {
            const c = await committed(p.en, kept);
            note('TC-005 G', `ฉบับที่บันทึกแล้ว HTTP ${c.status} · มีรูปนี้ ${c.found}`);
            expect(c.found, 'ฉบับที่บันทึกแล้วต้องมีรูปนี้').toBe(true);
          }
          await markEvidence(expected(image, 'รูปเดิมหลังเปิดใหม่'));
        });
      }
      await startClip(page, `after-${key}`);
      finish();
    });
  }

  // -------------------------------------------------------------------------------------------- ER
  const openEr = async (page: Page, p: Patient) => {
    await gotoVisit(page, p);
    const main = page.getByRole('main');
    await page.waitForTimeout(8_000);
    await careMenu(page, 'ER Physician Note', main.getByRole('heading', { name: 'ER Physician Note' }).first());
  };

  test('CAM-E: TC-006 ถ่ายรูป → บันทึก ER Physician Note → เปิดใหม่ (E1 · Doctor)', meta('E', 'SBH-4518'), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const p = patient('E1');
    const committed = trackAuth(page);
    await allowCamera(page);
    await openEr(page, p);
    const main = page.getByRole('main');
    const field = fieldIn(main, page);
    await expect(field.getByRole('button', { name: 'Take photo' })).toBeVisible({ timeout: 150_000 });
    await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(4_000);
    await startClip(page, 'TC-006');
    await holdForClip(page, 1_000);
    let shot: Shot | undefined;
    const saved = await soft('TC-006 (SBH-4518) ขั้น 1 ถ่ายรูป → บันทึก ER Physician Note', async () => {
      shot = await capture(page, field, 'TC-006', note);
      await markEvidence(filled(await findShot(page, shot), 'รูปที่จะบันทึก'));
      await snapEvidence(page, 'TC-006 รูปก่อนบันทึก');
      await clearEvidenceMarks(page);
      await pickK30(page, main.locator('[data-dx-index="0"]').filter({ visible: true }).first());
      await clickSave(page, main.getByRole('button', { name: /บันทึก$/ }).filter({ visible: true }).first(), 'ER Physician Note');
      await markEvidence(expected(main.getByText(/บันทึกจากแบบฟอร์มนี้/).filter({ visible: true }).first(), 'บันทึกสำเร็จ'));
    });
    await clearEvidenceMarks(page);
    if (saved && shot) {
      const kept = shot;
      await startClip(page, 'TC-006-reload');
      await soft('TC-006 (SBH-4518) ขั้น 2 โหลดหน้าใหม่ → รูปเดิมยังแสดง', async () => {
        await openEr(page, p);
        const image = await findShot(page, kept);
        const c = await committed(p.en, kept);
        note('TC-006', `ฉบับที่บันทึกแล้ว HTTP ${c.status} · มีรูปนี้ ${c.found}`);
        expect(c.found, 'ฉบับที่บันทึกแล้วต้องมีรูปนี้').toBe(true);
        await markEvidence(expected(image, 'รูปเดิมหลังเปิดใหม่'));
      });
    }
    await startClip(page, 'after-E');
    finish();
  });

  test('CAM-T: TC-008 ถ่ายรูปใน ER Physician Note แบบ Trauma (T1 · Doctor)', meta('T', 'SBH-4520'), async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    await allowCamera(page);
    await openEr(page, patient('T1'));
    const main = page.getByRole('main');
    const survey = main.getByText(/Trauma Primary Survey/i).filter({ visible: true }).first();
    await expect(survey, 'ต้องเป็นฟอร์มแบบ Trauma').toBeVisible({ timeout: 150_000 });
    const field = fieldIn(main, page);
    await expect(field.getByRole('button', { name: 'Take photo' })).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(4_000);
    await survey.scrollIntoViewIfNeeded();
    await startClip(page, 'TC-008');
    await markEvidence(expected(survey, 'ฟอร์มแบบ Trauma'));
    await snapEvidence(page, 'TC-008 ฟอร์มแบบ Trauma');
    await clearEvidenceMarks(page);
    await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(2_000);
    await soft('TC-008 (SBH-4520) ถ่ายรูป → รูปแสดงใน PE แบบ Trauma', async () => {
      const shot = await capture(page, field, 'TC-008', note);
      await markEvidence(expected(await findShot(page, shot), 'รูปที่ถ่ายแสดงใน PE แบบ Trauma'));
    });
    await startClip(page, 'after-T');
    finish();
  });
});
