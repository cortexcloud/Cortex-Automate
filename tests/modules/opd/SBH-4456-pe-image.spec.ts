import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { clearEvidenceMarks, clicked, expected, filled, holdForClip, makeRunner, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { saveOpdNote } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';
import { authFile } from '../../../utils/env';

// SBH-4456 [EMR] [ Capture and Insert picture ] — SBH Dev (ผู้ใช้สั่ง 1 ธ.ค. 2026 "ทดสอบการ์ดนี้บน Dev-SBH ให้หน่อย")
// EXE SBH-4509 → HPY SBH-4510 (TC 001–008) · UHP SBH-4511 (009–011) · EDG SBH-4512 (012–013)
//   ชุดเดิมของ Thanadon = EXE SBH-4460 เลข TC ซ้ำกัน ห้ามแตะ — อ้างเลขการ์ดเสมอ
// OPD Note บน SBH Dev เปิดได้ 2 ฟอร์มใน Visit เดียวกัน → ผู้ใช้เลือก "ทั้ง 2 ฟอร์ม" แยกผล / คลิป:
//   G = แท็บ GENERAL OPD Note ในหน้า EMR (physical-examination-freetext-general-v1 · emr-form-builder)
//   C = เมนูซ้าย การรักษาปัจจุบัน OPD › OPD (sbh-general-opd-note-v2 · cortex-form PR 537)
// บัญชี Doctor · ผู้ป่วย AUTO ไม่เกิน 4 ราย (O1 O2 E1 T1 · .cache/4456/state-sbh-dev.json) · ปิด Visit ท้ายงาน
// กล้อง: ผู้ใช้เลือก "กล้องจริง หันไปที่สิ่งของ" และต้องบอกว่าพร้อมก่อน → เทสในไฟล์นี้ปิดสิทธิ์กล้อง (denied) ทุกเทส ไม่ใช่ denied = หยุด
// รูปทดสอบแต่ละไฟล์ขนาดไม่ซ้ำกัน · แอปเก็บชื่อไฟล์ไว้ใน alt → ยืนยันว่าเป็นรูปเดิมด้วย alt + ขนาดจริงของรูปที่โหลดได้
// รัน: npm run test:sbh-dev -- --headed --grep "@SBH-4456-G( |$)" · เล่นเฉพาะ TC: SBH4456_ONLY=TC-001,TC-002

const ISSUE = (n: number) => `SBH-${4512 + n}`;
const tcId = (n: number) => `TC-${String(n).padStart(3, '0')}`;
const only = process.env.SBH4456_ONLY?.split(',').map((s) => s.trim()).filter(Boolean);
const runs = (n: number) => !only?.length || only.includes(tcId(n));
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });

const DIR = path.resolve('.cache/4456');
type Patient = { hn: string; vn: string; en: string };
function patient(key: string): Patient {
  const p = (JSON.parse(fs.readFileSync(path.join(DIR, `state-${SYSTEM}.json`), 'utf8')) as Record<string, Partial<Patient>>)[key];
  if (!p?.hn || !p.vn || !p.en) throw new Error(`ยังไม่มีผู้ป่วย ${key} ครบ HN / VN / EN — หยุด ไม่สร้างใหม่เอง`);
  return p as Patient;
}

// ---------------------------------------------------------------------------------------------- กล้อง
/** ปิดสิทธิ์กล้องของ context ที่หน้านี้อยู่จริง (ไม่ส่ง browserContextId จะไปตั้งที่ context ตั้งต้น ไม่มีผล — เจอ 1 ธ.ค. 2026) */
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

// ---------------------------------------------------------------------------------------------- ไฟล์ทดสอบ
type Img = { file: string; name: string; w: number; h: number };
const FILES = path.join(DIR, 'files');
/** รูป PNG / JPEG มีข้อความบอก TC · ขนาดไม่ซ้ำ (วาดด้วยเบราว์เซอร์ ไม่มีข้อมูลจริง) */
async function makeImage(browser: Browser, name: string, w: number, h: number, color: string): Promise<Img> {
  const file = path.join(FILES, name);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(FILES, { recursive: true });
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p = await context.newPage();
    await p.setContent(`<body style="margin:0;background:${color};color:#fff;font:bold 24px Arial;display:flex;align-items:center;justify-content:center;height:100vh">${name}</body>`);
    await p.screenshot(name.endsWith('.png') ? { path: file, type: 'png' } : { path: file, type: 'jpeg', quality: 90 });
    await context.close();
  }
  expect(fs.statSync(file).size, `${name} ต้องเล็กกว่า 1MB`).toBeLessThan(1_048_576);
  return { file, name, w, h };
}
function makeGif(): string {
  const file = path.join(FILES, 'SBH-4456-scan.gif');
  fs.mkdirSync(FILES, { recursive: true });
  fs.writeFileSync(file, Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'));
  return file;
}
/** JPEG จริงที่เติมท้ายไฟล์ให้ได้ 1,048,577 bytes (1MB + 1 byte) */
async function makeOver1Mb(browser: Browser): Promise<string> {
  const base = fs.readFileSync((await makeImage(browser, 'SBH-4456-base.jpg', 400, 300, '#444')).file);
  const file = path.join(FILES, 'SBH-4456-over-1mb.jpg');
  fs.writeFileSync(file, Buffer.concat([base, Buffer.alloc(1_048_577 - base.length)]));
  expect(fs.statSync(file).size).toBe(1_048_577);
  return file;
}

// ---------------------------------------------------------------------------------------------- ช่อง Physical Examination
type FormKey = 'G' | 'C';
const FORM = {
  G: { name: 'GENERAL OPD Note', tag: 'physical-examination-freetext-general-v1', color: '#1d4ed8', base: 0 },
  C: { name: 'OPD Note (เมนู OPD)', tag: 'sbh-general-opd-note-v2', color: '#15803d', base: 20 },
} as const;
function pe(page: Page, key: FormKey) {
  const root = page.locator(FORM[key].tag).filter({ visible: true }).first();
  const field = root.locator('.rich-text-field').filter({ has: page.getByRole('button', { name: 'Attach image' }) }).first();
  return {
    root,
    field,
    attach: field.getByRole('button', { name: 'Attach image' }),
    camera: field.getByRole('button', { name: 'Take photo' }),
    editor: field.locator('[contenteditable]').first(),
  };
}
type Pe = ReturnType<typeof pe>;

async function openForm(page: Page, key: FormKey, p: Patient) {
  await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await assertCameraDenied(page);
  await expect(page.getByRole('main').getByText(`HN ${p.hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole('tab', { name: /GENERAL OPD Note/i }).first(), 'หน้า EMR ต้องโหลดแท็บ GENERAL OPD Note').toBeVisible({ timeout: 120_000 });
  if (key === 'C') {
    await page.waitForTimeout(5_000); // แผงตั้งต้นโหลดตามหลังแล้วทับแผงที่เพิ่งเปิด
    const nav = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' });
    await nav.getByRole('menuitem').filter({ hasText: /^\s*OPD\s*$/ }).first().click({ force: true });
    await expect(page.locator(FORM[key].tag).filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 });
    // เมนูซ้ายกางค้างทับปุ่มแนบรูปหลังกดเมนู → คลิกที่ว่างบนแถบแท็บให้หุบ แล้วตรวจว่าหุบจริง (เจอ 1 ธ.ค. 2026)
    await expect(async () => {
      await page.mouse.click(700, 168);
      await page.mouse.move(960, 600);
      await page.waitForTimeout(800);
      expect((await nav.boundingBox())?.width ?? 0, 'เมนูซ้ายต้องหุบ').toBeLessThan(80);
    }).toPass({ timeout: 20_000 });
  }
  await expect(page.locator(FORM[key].tag).filter({ visible: true }).first(), `ต้องเห็นฟอร์ม ${FORM[key].name}`).toBeVisible({ timeout: 120_000 });
}

/** ฟอร์มพร้อมแก้ไข + เลื่อนช่อง PE มากลางจอ (เมนูข้างต้องหุบก่อน ไม่งั้นบังภาพ) */
async function ready(page: Page, key: FormKey): Promise<Pe> {
  const f = pe(page, key);
  await expect(f.attach, 'ต้องเห็นปุ่มแนบรูปในช่อง Physical Examination').toBeVisible({ timeout: 90_000 });
  await f.field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.mouse.move(960, 600);
  await page.waitForTimeout(2_000);
  return f;
}

/** นับคำสั่งอัปโหลดรูป (PUT …/store/upsert) */
function trackUploads(page: Page) {
  const list: string[] = [];
  page.on('response', (r) => {
    if (r.request().method() === 'PUT' && /\/store\/upsert/.test(r.url())) list.push(String(r.status()));
  });
  return list;
}
async function chooseFiles(page: Page, f: Pe, files: string[]) {
  const chooser = page.waitForEvent('filechooser', { timeout: 20_000 });
  chooser.catch(() => undefined); // คลิกไม่ได้ = ล้มเฉพาะ TC นี้ ไม่ให้ unhandled rejection หยุดทั้งเทส
  await f.attach.click();
  await (await chooser).setFiles(files);
}
/** รูปจริงในช่อง PE — ไม่นับ img.ProseMirror-separator (ตัวคั่นที่มองไม่เห็นของ editor · นับรวมแล้วเกิน 1 — เจอ 1 ธ.ค. 2026) */
const pictures = (f: Pe) => f.editor.locator('img:not(.ProseMirror-separator)');
/** รอให้รูปจากร่างโหลดครบก่อนนับ (จำนวนเท่าเดิมต่อเนื่อง 3 วินาที) */
async function settledCount(page: Page, f: Pe): Promise<number> {
  let last = await pictures(f).count();
  for (let same = 0, i = 0; same < 3 && i < 30; i++) {
    await page.waitForTimeout(1_000);
    const now = await pictures(f).count();
    same = now === last ? same + 1 : 0;
    last = now;
  }
  return last;
}
const imgOf = (f: Pe, img: Img) => f.editor.locator(`img[alt="${img.name}"]`).last();
/** รูปแสดงจริง: มองเห็น + โหลดไฟล์ได้ + ขนาดตรงกับไฟล์ที่แนบ */
async function expectImage(target: Locator, img: Img) {
  await expect(target, `ต้องเห็นรูป ${img.name}`).toBeVisible({ timeout: 60_000 });
  await expect
    .poll(() => target.evaluate((el) => `${(el as HTMLImageElement).naturalWidth}x${(el as HTMLImageElement).naturalHeight}`), { message: `รูป ${img.name} ต้องโหลดได้และขนาดตรงกับไฟล์`, timeout: 30_000 })
    .toBe(`${img.w}x${img.h}`);
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
}

// ---------------------------------------------------------------------------------------------- บันทึก
/** GENERAL OPD Note: Diagnosis K30 (ถ้ายังไม่เลือก) → ปุ่ม บันทึก ที่หัวฟอร์ม → POST clinical-form-groups/<id>/saves */
async function saveGeneral(page: Page) {
  const main = page.getByRole('main');
  const row = main.locator('diagnosis-onset-general-v2').locator('[data-dx-index="0"]').first();
  await row.scrollIntoViewIfNeeded();
  if (!/K30/.test(await row.innerText())) {
    await row.getByRole('combobox').first().click();
    await page.keyboard.type('K30', { delay: 60 });
    const option = page.getByRole('option').filter({ visible: true }).filter({ hasText: /^\s*K30\b/ }).first();
    await expect(option, 'ค้น Diagnosis K30 ต้องเจอ').toBeVisible({ timeout: 20_000 });
    await option.click();
    await page.waitForTimeout(1_500);
  }
  await markEvidence(filled(row, 'K30'));
  await snapEvidence(page, 'กรอก Diagnosis K30');
  await page.waitForTimeout(5_000); // ร่างของช่องที่เพิ่งกรอกเก็บเสร็จก่อนกดบันทึก
  const save = main.getByText('GENERAL OPD Note', { exact: true }).filter({ visible: true }).last().locator('xpath=ancestor::*[.//button[normalize-space()="บันทึก"]][1]').getByRole('button', { name: 'บันทึก', exact: true }).first();
  await markEvidence(clicked(save, 'บันทึก'));
  await snapEvidence(page, 'ก่อนกด — บันทึก GENERAL OPD Note');
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/clinical-form-groups\/[^/]+\/saves$/.test(new URL(r.url()).pathname), { timeout: 90_000 });
  await save.click();
  const res = await saved;
  expect(res.ok(), `บันทึก GENERAL OPD Note ได้ ${res.status()} ${res.ok() ? '' : (await res.text()).slice(0, 300)}`).toBe(true);
  return `POST saves ${res.status()}`;
}

// ---------------------------------------------------------------------------------------------- TC ฝั่ง OPD ที่ไม่ใช้กล้อง
for (const key of ['G', 'C'] as const) {
  const form = FORM[key];
  const tcs = [1, 2, 12, 9, 10, 11, 4, 13];
  test.describe(`SBH-4456 แนบรูปใน Physical Examination — ${form.name}`, () => {
    test.use({ storageState: authFile('Doctor') });

    test(`${key}: TC-001 / 002 / 012 / 009 / 010 / 011 / 004 / 013 ${form.name} (ผู้ป่วย O1 · Doctor)`, {
      tag: ['@SBH-4456', `@SBH-4456-${key}`, ...tcs.map((n) => `@${ISSUE(n)}`)],
      annotation: [linear('SBH-4456'), ...tcs.map((n) => linear(ISSUE(n)))],
    }, async ({ page, browser }) => {
      test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
      test.setTimeout(25 * 60_000);
      const { note, soft, finish } = makeRunner(page);
      const p = patient(process.env.SBH4456_PATIENT || 'O1'); // O1 ปิด Visit แล้ว (1 ธ.ค. 2026) → เก็บหลักฐานซ้ำใช้ SBH4456_PATIENT=O2
      const title = (n: number, text: string) => `${tcId(n)} (${ISSUE(n)}) [${key}] ${text}`;
      const img = (n: string, i: number, ext = 'png') => makeImage(browser, `SBH-4456-${key}-${n}.${ext}`, 321 + form.base + i, 181 + form.base + i, form.color);
      const png = await img('TC001', 0);
      const jpg = await img('TC002', 1, 'jpg');
      const first = await img('TC012-1', 2);
      const second = await img('TC012-2', 3);
      const keep = await img('TC004', 4);
      const gif = makeGif();
      const big = await makeOver1Mb(browser);

      await denyCamera(page);
      const uploads = trackUploads(page);
      await openForm(page, key, p);
      let f = await ready(page, key);
      note('ข้อมูล', `${form.name} <${form.tag}> · HN ${p.hn} · ${p.vn} · ${p.en} · กล้อง denied`);
      const begin = async (n: number) => {
        await clearEvidenceMarks(page);
        await f.field.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
        await startClip(page, `${tcId(n)}-${key}`);
        await holdForClip(page, 1_000);
      };

      const attachOne = (n: number, image: Img, kind: string) =>
        soft(title(n, `แนบไฟล์ ${kind} → รูปแสดงในช่อง PE`), async () => {
          await markEvidence(clicked(f.attach, 'แนบรูป'));
          await snapEvidence(page, `${tcId(n)} ก่อนกด แนบรูป`);
          await clearEvidenceMarks(page);
          const before = uploads.length;
          await chooseFiles(page, f, [image.file]);
          await expectImage(imgOf(f, image), image);
          note(`${tcId(n)} ${key}`, `อัปโหลด ${uploads.slice(before).join(',')} · รูป ${image.name} ${image.w}x${image.h}`);
          await markEvidence(expected(imgOf(f, image), `รูป ${kind} แสดงใน PE`));
        });

      if (runs(1)) { await begin(1); await attachOne(1, png, 'PNG'); }
      if (runs(2)) { await begin(2); await attachOne(2, jpg, 'JPEG'); }

      if (runs(12)) {
        await begin(12);
        await soft(title(12, 'เลือก 2 ไฟล์พร้อมกัน → รูปเรียงตามลำดับ'), async () => {
          await markEvidence(clicked(f.attach, 'แนบรูป 2 ไฟล์'));
          await snapEvidence(page, 'TC-012 ก่อนกด แนบรูป 2 ไฟล์');
          await clearEvidenceMarks(page);
          await chooseFiles(page, f, [first.file, second.file]);
          await expectImage(imgOf(f, first), first);
          await expectImage(imgOf(f, second), second);
          const alts = await pictures(f).evaluateAll((els) => els.map((el) => el.getAttribute('alt') ?? ''));
          note(`TC-012 ${key}`, `ลำดับรูปในช่อง PE: ${alts.join(' → ')}`);
          await markEvidence(expected(imgOf(f, first), 'รูปที่ 1'), expected(imgOf(f, second), 'รูปที่ 2'));
          expect(alts.lastIndexOf(second.name), 'รูปที่ 2 ต้องอยู่ถัดจากรูปที่ 1').toBe(alts.lastIndexOf(first.name) + 1);
        });
      }

      const reject = (n: number, file: string, message: string, what: string) =>
        soft(title(n, `${what} → แจ้งเตือน ไม่แทรกรูป`), async () => {
          const count = await settledCount(page, f);
          const before = uploads.length;
          await markEvidence(clicked(f.attach, what));
          await snapEvidence(page, `${tcId(n)} ก่อนกด แนบรูป`);
          await clearEvidenceMarks(page);
          await chooseFiles(page, f, [file]);
          const error = f.root.getByText(message, { exact: true }).filter({ visible: true }).first();
          await expect(error, `ต้องแจ้ง "${message}"`).toBeVisible({ timeout: 20_000 });
          await page.waitForTimeout(3_000); // ให้เวลาพิสูจน์ว่าไม่มีรูปแทรกตามมา
          expect(await pictures(f).count(), 'จำนวนรูปต้องเท่าเดิม').toBe(count);
          expect(uploads.length, 'ต้องไม่มีคำสั่งอัปโหลด').toBe(before);
          note(`${tcId(n)} ${key}`, `แจ้ง "${message}" · รูปก่อน / หลัง ${count} / ${count} · ไม่มีคำสั่งอัปโหลด`);
          await markEvidence(expected(error, `แจ้งเตือน · ไม่แทรกรูป (${count} รูปเท่าเดิม)`));
        });
      if (runs(9)) { await begin(9); await reject(9, gif, 'รองรับเฉพาะไฟล์ PNG หรือ JPEG', 'แนบไฟล์ GIF'); }
      if (runs(10)) { await begin(10); await reject(10, big, 'ขนาดไฟล์เกิน 1MB', 'แนบ JPEG 1,048,577 bytes'); }

      if (runs(11)) {
        await begin(11);
        await soft(title(11, 'ไม่อนุญาตกล้อง → กดถ่ายรูป → แจ้งเตือน ไม่แทรกรูป'), async () => {
          const count = await settledCount(page, f);
          await assertCameraDenied(page); // ต้อง denied จริงก่อนกดปุ่มถ่ายรูป ไม่งั้นกล้องอาจเปิด
          await markEvidence(clicked(f.camera, 'ถ่ายรูป (browser ไม่อนุญาตกล้อง)'));
          await snapEvidence(page, 'TC-011 ก่อนกด ถ่ายรูป');
          await clearEvidenceMarks(page);
          await f.camera.click();
          const modal = page.getByTestId('camera-capture-modal').first();
          const error = modal.getByText('ไม่สามารถใช้กล้องได้หรือไม่ได้รับอนุญาตให้ใช้กล้อง กรุณาตรวจสอบแล้วลองใหม่', { exact: true });
          try {
            await expect(error, 'ต้องแจ้งว่าใช้กล้องไม่ได้').toBeVisible({ timeout: 20_000 });
            expect(await pictures(f).count(), 'จำนวนรูปต้องเท่าเดิม').toBe(count);
            note(`TC-011 ${key}`, `สิทธิ์กล้อง denied · รูปก่อน / หลัง ${count} / ${count}`);
            await markEvidence(expected(error, 'แจ้งว่าใช้กล้องไม่ได้'));
            await snapEvidence(page, 'TC-011 แจ้งเตือนใช้กล้องไม่ได้');
          } finally {
            await clearEvidenceMarks(page);
            await modal.getByRole('button', { name: 'ยกเลิก' }).click({ timeout: 5_000 }).catch(() => page.keyboard.press('Escape'));
          }
          await expect(modal).toBeHidden({ timeout: 10_000 });
          expect(await pictures(f).count(), 'ปิด dialog แล้วจำนวนรูปต้องเท่าเดิม').toBe(count);
          await markEvidence(expected(f.field, `ไม่แทรกรูป (${count} รูปเท่าเดิม)`));
        });
      }

      let saved = false;
      if (runs(4)) {
        await begin(4);
        await soft(title(4, 'แนบรูป → บันทึก → โหลดหน้าใหม่ → รูปเดิมยังแสดง'), async () => {
          await chooseFiles(page, f, [keep.file]);
          await expectImage(imgOf(f, keep), keep);
          await markEvidence(filled(imgOf(f, keep), 'รูปที่จะบันทึก'));
          await snapEvidence(page, 'TC-004 แนบรูปก่อนบันทึก');
          await clearEvidenceMarks(page);
          const how = key === 'G' ? await saveGeneral(page) : `contribution ${(await saveOpdNote(page)).seconds.toFixed(1)} วินาที`;
          saved = true;
          note(`TC-004 ${key}`, `บันทึกสำเร็จ: ${how}`);
          await snapEvidence(page, 'TC-004 หลังบันทึก');
          await clearEvidenceMarks(page);
          await openForm(page, key, p);
          const again = page.locator(form.tag).locator(`img[alt="${keep.name}"]`).filter({ visible: true }).last();
          await expectImage(again, keep);
          note(`TC-004 ${key}`, `โหลดหน้าใหม่แล้วพบ ${keep.name} ${keep.w}x${keep.h}`);
          await markEvidence(expected(again, 'รูปเดิมหลังเปิดใหม่'));
        });
      }

      if (runs(13)) {
        // TC-013 ต้องใช้ Note ที่บันทึกแล้ว — TC-004 บันทึกไม่ได้ในรอบเดียวกัน = ตรวจไม่ได้ ไม่นับเป็น Fail
        if (runs(4) && !saved) note(`TC-013 ${key}`, 'ตรวจไม่ได้ เพราะ TC-004 ยังบันทึก Note ไม่สำเร็จ');
        else {
          if (!runs(4)) await openForm(page, key, p);
          await startClip(page, `TC-013-${key}`);
          await soft(title(13, 'Note ที่บันทึกแล้วแบบอ่านอย่างเดียว → ไม่มีปุ่มแนบรูป / ถ่ายรูป'), async () => {
            const main = page.getByRole('main');
            const edit = main.getByRole('button', { name: /แก้ไข$/ }).filter({ visible: true }).first();
            const image = page.locator(form.tag).locator(`img[alt="${keep.name}"]`).filter({ visible: true }).last();
            await expect(edit, 'Note ต้องเป็นแบบอ่านอย่างเดียว (มีปุ่ม แก้ไข)').toBeVisible({ timeout: 60_000 });
            await expectImage(image, keep);
            const root = page.locator(form.tag);
            const visible = async (name: string) => root.getByRole('button', { name }).filter({ visible: true }).count();
            const buttons = { attach: await visible('Attach image'), camera: await visible('Take photo') };
            note(`TC-013 ${key}`, `มีปุ่ม แก้ไข · ปุ่มแนบรูป ${buttons.attach} · ปุ่มถ่ายรูป ${buttons.camera}`);
            await markEvidence(expected(image, 'อ่านอย่างเดียว ไม่มี toolbar'));
            expect(buttons).toEqual({ attach: 0, camera: 0 });
          });
        }
      }
      await startClip(page, `after-${key}`);
      finish();
    });
  });
}
