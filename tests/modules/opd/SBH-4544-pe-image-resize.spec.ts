import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { expect, test } from '../../../mock-data/fixtures';
import { SYSTEM } from '../../../mock-data/uat-er';
import { authFile } from '../../../utils/env';

// SBH-4544 ภาพที่ paste ในช่อง PE ย่อ / ขยายไม่ได้ — SBH Dev (ผู้ใช้สั่ง 17 ธ.ค. 2026)
// EXE SBH-4639 → SC SBH-4640 (TC-001 SBH-4642 · 002 SBH-4643 · 003 SBH-4644 · 004 SBH-4645) · SC SBH-4641 (TC-005 SBH-4646 · 006 SBH-4647)
// OPD Note มี 2 ฟอร์มใน Visit เดียวกัน:
//   C = เมนูซ้าย การรักษาปัจจุบัน OPD › OPD (sbh-general-opd-note-v2 · cortex-form — ตัวแก้ PR 545)
//   G = แท็บ GENERAL OPD Note ในหน้า EMR (ฟอร์มที่เห็นในรูปของการ์ด)
// บัญชี Doctor · ผู้ป่วยจาก @SBH-4544-PREP (.cache/4544/state-sbh-dev.json) · ฟอร์ม G ไม่กดบันทึก
// รัน: npm run test:sbh-dev -- --headed --grep "@SBH-4544-(C|G)( |$)"

const DIR = path.resolve('.cache/4544');
type Patient = { hn: string; vn: string; en: string };
const patient = (): Patient => JSON.parse(fs.readFileSync(path.join(DIR, `state-${SYSTEM}${process.env.SBH4544_PATIENT ?? ''}.json`), 'utf8')) as Patient;

const only = process.env.SBH4544_ONLY?.split(',').map((x) => x.trim()).filter(Boolean);
const runs = (tc: string) => !only?.length || only.includes(tc);
const emrUrl = (p: Patient) => `/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`;
async function gotoEmr(page: Page, p: Patient) {
  await page.goto(emrUrl(p), { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.getByRole('main').getByText(`HN ${p.hn}`, { exact: true }).first()).toBeVisible({ timeout: 150_000 });
}

const cForm = (page: Page) => page.locator('sbh-general-opd-note-v2').filter({ visible: true }).first();
/** รูปของ OPD Note ทั้งโหมดแก้ไขและโหมดอ่าน — โหมดอ่านไม่มี alt และอยู่นอก element ของฟอร์ม (17 ธ.ค. 2026) · หน้านี้มีรูปจาก store รูปเดียว */
const noteImage = (page: Page) => page.locator('img[src*="/cortex-api/store"]').filter({ visible: true }).first();
const cField = (page: Page) => cForm(page).locator('.rich-text-field').first();

async function openC(page: Page, p: Patient) {
  await gotoEmr(page, p);
  await expect(page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' })).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(5_000); // แผงตั้งต้นโหลดตามหลังแล้วทับแผงที่เพิ่งเปิด
  const nav = page.getByRole('navigation', { name: 'ข้อมูลและเวชระเบียนผู้ป่วย' });
  await nav.getByRole('menuitem').filter({ hasText: /^\s*OPD\s*$/ }).first().click({ force: true });
  await expect(async () => {
    const reload = page.getByText('ดาวน์โหลดอีกครั้ง').filter({ visible: true }).first();
    if (await reload.isVisible()) await reload.click(); // ฟอร์มขึ้น "ไม่สามารถแสดงฟอร์มได้" เป็นบางครั้ง
    await expect(cForm(page)).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 150_000 });
  await expect(async () => {
    await page.mouse.click(700, 168);
    await page.mouse.move(960, 600);
    await page.waitForTimeout(800);
    expect((await nav.boundingBox())?.width ?? 0, 'เมนูซ้ายต้องหุบ').toBeLessThan(80);
  }).toPass({ timeout: 20_000 });
  await expect(cField(page)).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(3_000);
}

/** แท็บ GENERAL OPD Note → ช่อง rich text ช่องแรกที่อยู่หลังหัวข้อ Physical examination general (ติด data-sbh4544="pe") */
async function openG(page: Page, p: Patient): Promise<{ pe: Locator; pi: Locator }> {
  await gotoEmr(page, p);
  await expect(page.getByRole('tab', { name: /GENERAL OPD Note/i }).first()).toBeVisible({ timeout: 150_000 });
  await page.getByRole('tab', { name: /GENERAL OPD Note/i }).first().click();
  const panel = page.getByRole('tabpanel', { name: /GENERAL OPD Note/i }).filter({ visible: true }).first();
  await expect(panel.getByText('Physical examination general', { exact: true }).first()).toBeAttached({ timeout: 120_000 });
  await page.waitForTimeout(12_000); // ฟอร์มย่อยโหลดตามหลัง
  const ok = await panel.evaluate((root) => {
    const all: Element[] = [];
    const walk = (n: Element) => {
      for (const c of n.children) {
        all.push(c);
        if (c.shadowRoot) for (const s of c.shadowRoot.children) (all.push(s), walk(s));
        walk(c);
      }
    };
    walk(root);
    const start = all.findIndex((e) => e.children.length === 0 && e.textContent?.trim() === 'Physical examination general');
    const field = start < 0 ? undefined : all.slice(start).find((e) => e.classList.contains('rich-text-field'));
    field?.setAttribute('data-sbh4544', 'pe');
    return !!field;
  });
  expect(ok, 'ต้องเจอช่อง rich text ของ Physical examination general').toBe(true);
  return { pe: panel.locator('[data-sbh4544="pe"]'), pi: panel.locator('.rich-text-field').first() };
}

// ------------------------------------------------------------------------------------------ รูปในช่อง PE
const editorOf = (field: Locator) => field.locator('[contenteditable]').first();
const images = (field: Locator) => editorOf(field).locator('img:not(.ProseMirror-separator)');
const handle = (field: Locator, name: 'left' | 'right' | 'bottom-left' | 'bottom-right') => field.locator(`[data-resize-handle="${name}"]`).first();
const HANDLES = ['left', 'right', 'bottom-left', 'bottom-right'] as const;
const HANDLE_TH = { left: 'ขอบซ้าย', right: 'ขอบขวา', 'bottom-left': 'มุมล่างซ้าย', 'bottom-right': 'มุมล่างขวา' } as const;

async function center(target: Locator) {
  await target.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await target.page().waitForTimeout(600);
}

async function clearEditor(page: Page, field: Locator) {
  const editor = editorOf(field);
  await editor.click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await expect(images(field)).toHaveCount(0);
}

/** วางรูปจากคลิปบอร์ดจริงด้วย Ctrl+V */
async function pasteImage(page: Page, field: Locator, color: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await center(field);
  await editorOf(field).click({ position: { x: 5, y: 5 } });
  await page.evaluate(async (color) => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 400;
    const g = c.getContext('2d')!;
    g.fillStyle = color;
    g.fillRect(0, 0, 640, 400);
    g.strokeStyle = 'rgba(255,255,255,.35)';
    for (let x = 0; x <= 640; x += 80) (g.beginPath(), g.moveTo(x, 0), g.lineTo(x, 400), g.stroke());
    for (let y = 0; y <= 400; y += 80) (g.beginPath(), g.moveTo(0, y), g.lineTo(640, y), g.stroke());
    g.fillStyle = '#fff';
    g.font = 'bold 40px Arial';
    g.textAlign = 'center';
    g.fillText('SBH-4544 TEST IMAGE', 320, 215);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  }, color);
  await page.keyboard.press('Control+V');
  const img = images(field).first();
  await expect(img, 'รูปต้องแสดงในช่อง Physical Examination').toBeVisible({ timeout: 30_000 });
  await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth), { timeout: 30_000 }).toBe(640);
  await page.waitForTimeout(2_000);
  return img;
}

type Size = { w: number; h: number };
const sizeOf = (img: Locator): Promise<Size> => img.evaluate((el) => ({ w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) }));
const text = (s: Size) => `${s.w} x ${s.h}`;
const ratio = (s: Size) => (s.w / s.h).toFixed(2);

async function visibleHandles(field: Locator): Promise<string[]> {
  const found: string[] = [];
  for (const name of HANDLES) {
    const h = field.locator(`[data-resize-handle="${name}"]`);
    if (!(await h.count())) continue;
    const shown = await h.first().evaluate((el) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
      }
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (shown) found.push(HANDLE_TH[name]);
  }
  return found;
}

/** ลากเมาส์จากจุด (x, y) ไปตามระยะ dx / dy */
async function dragFrom(page: Page, x: number, y: number, dx: number, dy: number) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(500);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 30 });
  await page.waitForTimeout(1_000);
  await page.mouse.up();
  await page.waitForTimeout(1_500);
}
async function dragHandle(page: Page, target: Locator, dx: number, dy: number) {
  const b = (await target.boundingBox())!;
  await dragFrom(page, b.x + b.width / 2, b.y + b.height / 2, dx, dy);
}

/** ช่อง PE มีรูป 1 รูป (ไม่มี → วางใหม่) แล้วลากมุมล่างขวาให้กว้างประมาณ width */
async function ensureImage(page: Page, field: Locator, width?: number) {
  await center(field);
  let img = images(field).first();
  if (!(await images(field).count())) img = await pasteImage(page, field, '#15803d');
  if (width) {
    await center(img);
    await img.hover();
    const s = await sizeOf(img);
    if (Math.abs(s.w - width) > 2) {
      await dragHandle(page, handle(field, 'bottom-right'), width - s.w, Math.round(((width - s.w) * s.h) / s.w));
    }
  }
  return img;
}

const sizeTable = (page: Page, title: string, columns: [string, string], a: Size, b: Size, okSize: boolean, okText: string) =>
  showCompareTable(page, title, columns, [
    { label: 'กว้าง x สูง (px)', values: [text(a), text(b)], same: okSize, result: okText },
    { label: 'สัดส่วน กว้าง/สูง', values: [ratio(a), ratio(b)], same: Math.abs(a.w / a.h - b.w / b.h) < 0.02 },
  ], { width: '820px' });

const saveButton = (page: Page) => page.getByRole('main').getByRole('button', { name: /^save (สร้าง|บันทึก)$/ }).filter({ visible: true }).first();
const editButton = (page: Page) => page.getByRole('main').getByRole('button', { name: /แก้ไข$/ }).filter({ visible: true }).first();

async function editable(page: Page) {
  if (await editButton(page).isVisible()) await editButton(page).click();
  await expect(saveButton(page)).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
}

/** กดบันทึก OPD Note แล้วรอ POST contribution — คืนสถานะ + ขนาดรูปที่ส่งไปกับคำสั่งบันทึก */
async function save(page: Page, snap: string) {
  const button = saveButton(page);
  await markEvidence(clicked(button, 'บันทึก OPD Note'));
  await snapEvidence(page, snap);
  const sent = page.waitForResponse((r) => r.request().method() === 'POST' && /\/contribution$/.test(new URL(r.url()).pathname), { timeout: 30_000 }).catch(() => null);
  await button.click();
  const res = await sent;
  if (!res) return null;
  const body = res.request().postData() ?? '';
  expect(res.status(), `บันทึก OPD Note (${res.ok() ? '' : (await res.text()).slice(0, 300)})`).toBe(201);
  const tag = body.match(/<img[^>]*>/)?.[0]?.replace(/\\"/g, '"').replace(/src="[^"]*"/, 'src="…"') ?? '(ไม่พบ img ในคำสั่งบันทึก)';
  return { status: res.status(), tag };
}

// ------------------------------------------------------------------------------------------ ฟอร์ม C
test.describe('SBH-4544 OPD Note (เมนู OPD)', () => {
  // SBH4544_ROLE=Super_User = บัญชี user1 (ที่ Thanadon ใช้บันทึกผ่านเมื่อ 3 ธ.ค.)
  test.use({ storageState: authFile((process.env.SBH4544_ROLE as 'Doctor' | 'Super_User' | undefined) ?? 'Doctor') });

  test('C: TC-001–006 ย่อ / ขยายรูปใน Physical Examination', { tag: ['@SBH-4544', '@SBH-4544-C'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.setTimeout(20 * 60_000);
    const { note, soft, finish } = makeRunner(page);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
    const submitErrors: string[] = [];
    page.on('console', (m) => {
      if (/Submit failed/.test(m.text())) submitErrors.push(m.text().split('\n')[0].slice(0, 160));
    });
    const p = patient();
    await openC(page, p);
    const field = cField(page);
    if (runs('TC-001')) await clearEditor(page, field);
    const begin = async (name: string) => {
      await clearEvidenceMarks(page);
      await hideCompareTable(page);
      await center(field).catch(() => undefined); // โหมดอ่านไม่มีช่อง editor
      await page.mouse.move(1400, 600);
      await startClip(page, name);
      await holdForClip(page, 1_000);
    };
    let img = images(field).first();

    if (runs('TC-001')) {
    await begin('TC-001-C');
    await soft('TC-001 [C] ชี้เมาส์ที่รูป → มีปุ่มปรับขนาด 4 จุด', async () => {
      img = await pasteImage(page, field, '#15803d');
      await center(img);
      await markEvidence(filled(img, 'วางรูปด้วย Ctrl+V ใน Physical Examination'));
      await snapEvidence(page, 'TC-001 C วางรูปแล้ว');
      await clearEvidenceMarks(page);
      await img.hover();
      await page.waitForTimeout(1_000);
      const shown = await visibleHandles(field);
      note('TC-001 C', `ปุ่มที่เห็นเมื่อชี้เมาส์: ${shown.join(' · ') || 'ไม่มี'} · รูป ${text(await sizeOf(img))}`);
      await markEvidence(expected(handle(field, 'left'), 'ปุ่มปรับขนาด 4 จุด'), handle(field, 'right'), handle(field, 'bottom-left'), handle(field, 'bottom-right'));
      await snapEvidence(page, 'TC-001 C ปุ่มปรับขนาด 4 จุด');
      expect(shown).toEqual(HANDLES.map((h) => HANDLE_TH[h]));
    });

    await begin('TC-002-C');
    await soft('TC-002 [C] ลากปุ่มขอบขวาเข้าซ้าย → รูปเล็กลง สัดส่วนเดิม', async () => {
      await center(img);
      await img.hover();
      const before = await sizeOf(img);
      await markEvidence(clicked(handle(field, 'right'), 'ลากปุ่มขอบขวาเข้าซ้าย'));
      await snapEvidence(page, 'TC-002 C ก่อนลาก');
      await clearEvidenceMarks(page);
      await img.hover();
      await dragHandle(page, handle(field, 'right'), -Math.round(before.w / 2), 0);
      const after = await sizeOf(img);
      note('TC-002 C', `${text(before)} → ${text(after)} · สัดส่วน ${ratio(before)} → ${ratio(after)}`);
      await center(img);
      await markEvidence(expected(img, `รูปเล็กลง ${text(after)}`));
      await sizeTable(page, 'TC-002 ย่อรูป (OPD Note)', ['ก่อนลาก', 'หลังลาก'], before, after, after.w < before.w, '✓ เล็กลง');
      await snapEvidence(page, 'TC-002 C หลังลาก');
      expect(after.w, 'รูปต้องเล็กลง').toBeLessThan(before.w - 50);
      expect(Math.abs(after.w / after.h - before.w / before.h), 'สัดส่วนต้องเท่าเดิม').toBeLessThan(0.02);
    });

    await begin('TC-003-C');
    await soft('TC-003 [C] ลากปุ่มมุมล่างขวาออก → รูปใหญ่ขึ้น สัดส่วนเดิม', async () => {
      await center(img);
      await img.hover();
      const before = await sizeOf(img);
      await markEvidence(clicked(handle(field, 'bottom-right'), 'ลากปุ่มมุมล่างขวาออก'));
      await snapEvidence(page, 'TC-003 C ก่อนลาก');
      await clearEvidenceMarks(page);
      await img.hover();
      await dragHandle(page, handle(field, 'bottom-right'), 160, 100);
      const after = await sizeOf(img);
      note('TC-003 C', `${text(before)} → ${text(after)} · สัดส่วน ${ratio(before)} → ${ratio(after)}`);
      await center(img);
      await markEvidence(expected(img, `รูปใหญ่ขึ้น ${text(after)}`));
      await sizeTable(page, 'TC-003 ขยายรูป (OPD Note)', ['ก่อนลาก', 'หลังลาก'], before, after, after.w > before.w, '✓ ใหญ่ขึ้น');
      await snapEvidence(page, 'TC-003 C หลังลาก');
      expect(after.w, 'รูปต้องใหญ่ขึ้น').toBeGreaterThan(before.w + 50);
      expect(Math.abs(after.w / after.h - before.w / before.h), 'สัดส่วนต้องเท่าเดิม').toBeLessThan(0.02);
    });
    }

    let adjusted: Size = { w: 0, h: 0 };
    const saved = !runs('TC-004') ? false : await soft('TC-004 [C] บันทึก OPD Note ที่ปรับขนาดรูปแล้ว', async () => {
      let res: Awaited<ReturnType<typeof save>> = null;
      for (let attempt = 1; attempt <= Number(process.env.SBH4544_TRIES ?? 6) && !res; attempt++) {
        if (attempt > 1) await openC(page, p);
        await editable(page);
        await begin(`TC-004-C-try${attempt}`);
        img = await ensureImage(page, field, Number(process.env.SBH4544_WIDTH ?? 480));
        await center(img);
        adjusted = await sizeOf(img);
        await markEvidence(expected(img, `ขนาดที่ปรับไว้ ${text(adjusted)}`));
        await snapEvidence(page, `TC-004 C ครั้งที่ ${attempt} ก่อนบันทึก`);
        const form = cForm(page);
        const dx = form.getByPlaceholder('J00', { exact: true }).first();
        if (!(await dx.count())) {
          const search = form.getByPlaceholder('ค้นหา', { exact: true }).first();
          await search.scrollIntoViewIfNeeded();
          await search.fill('J00');
          const option = page.getByText(/^J00 - /).first();
          await option.waitFor({ timeout: 20_000 });
          await option.click();
        }
        await expect(dx).toBeVisible();
        await markEvidence(filled(dx, 'Diagnosis J00'));
        await snapEvidence(page, `TC-004 C ครั้งที่ ${attempt} กรอก Diagnosis`);
        const errorsBefore = submitErrors.length;
        res = await save(page, `TC-004 C ครั้งที่ ${attempt} ก่อนกด บันทึก`);
        if (!res) {
          await center(field);
          const left = await images(field).count();
          note('TC-004 C', `ครั้งที่ ${attempt}: กดบันทึกแล้วไม่มีคำสั่งบันทึกส่งออกใน 30 วิ · รูปในช่อง PE เหลือ ${left} · console: ${submitErrors.slice(errorsBefore)[0] ?? '-'}`);
          await markEvidence(expected(field, `บันทึกสำเร็จและรูปยังอยู่ · จริง: ไม่ส่งคำสั่งบันทึก รูปเหลือ ${left}`));
          await snapEvidence(page, `TC-004 C ครั้งที่ ${attempt} หลังกดบันทึก ไม่สำเร็จ`);
        } else note('TC-004 C', `ครั้งที่ ${attempt}: บันทึก contribution ${res.status} · รูปในคำสั่งบันทึก: ${res.tag}`);
      }
      expect(res, 'บันทึก OPD Note ไม่สำเร็จทุกครั้งที่ลอง').not.toBeNull();
      await expect(editButton(page)).toBeVisible({ timeout: 60_000 });
      const view = noteImage(page);
      await expect(view, 'รูปต้องแสดงหลังบันทึก').toBeVisible({ timeout: 60_000 });
      await center(view);
      await markEvidence(expected(view, `หลังบันทึก (อ่านอย่างเดียว) ${text(await sizeOf(view))}`));
      await snapEvidence(page, 'TC-004 C หลังบันทึก');
    });

    if (runs('TC-006')) await begin('TC-006-C');
    if (runs('TC-006')) await soft('TC-006 [C] OPD Note แบบอ่านอย่างเดียว → ไม่มีปุ่มปรับขนาด ลากแล้วขนาดไม่เปลี่ยน', async () => {
      if (!saved) throw new Error('ตรวจไม่ได้ เพราะ TC-004 บันทึก Note ไม่สำเร็จ');
      await expect(editButton(page), 'Note ต้องเป็นแบบอ่านอย่างเดียว (มีปุ่ม แก้ไข)').toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(3_000);
      const view = noteImage(page);
      await expect(view).toBeVisible({ timeout: 60_000 });
      await center(view);
      const before = await sizeOf(view);
      await view.hover();
      await page.waitForTimeout(1_000);
      const shown = await visibleHandles(cForm(page));
      await snapEvidence(page, 'TC-006 C ชี้เมาส์ที่รูป (อ่านอย่างเดียว)');
      const b = (await view.boundingBox())!;
      await dragFrom(page, b.x + b.width - 3, b.y + Math.min(b.height / 2, 200), -200, 0);
      const after = await sizeOf(view);
      note('TC-006 C', `อ่านอย่างเดียวหลังบันทึก · ปุ่มปรับขนาดที่เห็น ${shown.length} · ${text(before)} → ลากขอบขวาเข้าซ้าย 200px → ${text(after)}`);
      await center(view);
      await markEvidence(expected(view, 'อ่านอย่างเดียว ไม่มีปุ่มปรับขนาด'), editButton(page));
      await sizeTable(page, 'TC-006 อ่านอย่างเดียว (OPD Note)', ['ก่อนลาก', 'หลังลาก'], before, after, after.w === before.w, '✓ ไม่เปลี่ยน');
      await snapEvidence(page, 'TC-006 C อ่านอย่างเดียว');
      expect(shown).toEqual([]);
      expect(after).toEqual(before);
    });

    if (saved) {
      await begin('TC-004-C-reopen');
      await soft('TC-004 [C] โหลดหน้าใหม่ → เปิด OPD Note เดิม → รูปขนาดเดิม', async () => {
      await openC(page, p);
      const again = noteImage(page);
      await expect(again, 'รูปต้องแสดงหลังเปิดใหม่').toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(3_000);
      await center(again);
      const reopened = await sizeOf(again);
      note('TC-004 C', `ก่อนบันทึก ${text(adjusted)} · โหลดหน้าใหม่ ${text(reopened)}`);
      await markEvidence(expected(again, `เปิดใหม่ยังเป็น ${text(reopened)}`));
      await sizeTable(page, 'TC-004 บันทึกแล้วเปิดใหม่ (OPD Note)', ['ก่อนบันทึก', 'โหลดหน้าใหม่'], adjusted, reopened, Math.abs(reopened.w - adjusted.w) <= 1 && Math.abs(reopened.h - adjusted.h) <= 1, '✓ ตรง');
      await snapEvidence(page, 'TC-004 C หลังเปิดใหม่');
      expect(Math.abs(reopened.w - adjusted.w)).toBeLessThanOrEqual(1);
      expect(Math.abs(reopened.h - adjusted.h)).toBeLessThanOrEqual(1);
      img = images(field).first();
    });
    }

    if (runs('TC-005')) await begin('TC-005-C');
    if (runs('TC-005')) await soft('TC-005 [C] ลากมุมล่างขวาเกินขอบช่อง → รูปไม่เกินความกว้างช่อง ไม่มีแถบเลื่อนแนวนอน', async () => {
      await editable(page);
      img = await ensureImage(page, field);
      await center(img);
      await img.hover();
      const before = await sizeOf(img);
      await markEvidence(clicked(handle(field, 'bottom-right'), 'ลากออกไปเกินขอบขวาของช่อง'));
      await snapEvidence(page, 'TC-005 C ก่อนลาก');
      await clearEvidenceMarks(page);
      await img.hover();
      await dragHandle(page, handle(field, 'bottom-right'), 800, 100);
      const after = await sizeOf(img);
      const box = await img.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const f = el.closest('.rich-text-field')!.getBoundingClientRect();
        const scrollers: string[] = [];
        for (let e: Element | null = el.parentElement; e; e = e.parentElement) {
          const x = getComputedStyle(e).overflowX;
          if ((x === 'auto' || x === 'scroll') && e.scrollWidth > e.clientWidth + 1) scrollers.push(`${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)} ${e.scrollWidth}>${e.clientWidth}`);
        }
        return { imgRight: Math.round(r.right), fieldRight: Math.round(f.right), fieldWidth: Math.round(f.width), scrollers };
      });
      note('TC-005 C', `${text(before)} → ${text(after)} · ช่องกว้าง ${box.fieldWidth}px · ขอบขวารูป ${box.imgRight} / ช่อง ${box.fieldRight} · แถบเลื่อนแนวนอน ${box.scrollers.join(', ') || 'ไม่มี'}`);
      await center(img);
      await markEvidence(expected(field, `รูปกว้าง ${after.w}px ไม่เกินช่อง ${box.fieldWidth}px`));
      await showCompareTable(page, 'TC-005 ขยายจนสุด (OPD Note)', ['ค่าที่วัดได้'], [
        { label: 'ความกว้างรูป', values: [`${after.w}px (จาก ${before.w}px)`], same: after.w <= box.fieldWidth, result: '✓ ไม่เกิน' },
        { label: 'ความกว้างช่อง', values: [`${box.fieldWidth}px`], same: true, result: '-' },
        { label: 'แถบเลื่อนแนวนอน', values: [box.scrollers.join(', ') || 'ไม่มี'], same: !box.scrollers.length, result: '✓ ไม่มี' },
      ], { width: '820px' });
      await snapEvidence(page, 'TC-005 C ขยายจนสุด');
      expect(after.w, 'ต้องขยายได้จริง').toBeGreaterThan(before.w + 50);
      expect(box.imgRight, 'ขอบรูปต้องไม่เกินช่อง').toBeLessThanOrEqual(box.fieldRight);
      expect(box.scrollers).toEqual([]);
    });

    // นอก TC: ปุ่มขอบซ้าย / มุมล่างซ้าย ใช้ลากได้ด้วยหรือไม่ (ไม่บันทึก)
    if (runs('extra')) await begin('after-C');
    if (runs('extra')) await soft('ข้อสังเกต [C] ปุ่มขอบซ้าย / มุมล่างซ้าย ลากปรับขนาดได้', async () => {
      await editable(page);
      const target = await ensureImage(page, field);
      await center(target);
      const s0 = await sizeOf(target);
      await target.hover();
      await dragHandle(page, handle(field, 'left'), 200, 0);
      const s1 = await sizeOf(target);
      await center(target);
      await target.hover();
      await dragHandle(page, handle(field, 'bottom-left'), 100, -60);
      const s2 = await sizeOf(target);
      note('นอก TC C', `ขอบซ้าย ${text(s0)} → ${text(s1)} · มุมล่างซ้าย ${text(s1)} → ${text(s2)}`);
      expect(s1.w).toBeLessThan(s0.w);
      expect(s2.w).toBeLessThan(s1.w);
    });
    if (errors.length) note('pageerror', [...new Set(errors)].join(' | '));
    finish();
  });
});

// ------------------------------------------------------------------------------------------ แท็บ GENERAL OPD Note
test.describe('SBH-4544 GENERAL OPD Note (แท็บใน EMR)', () => {
  test.use({ storageState: authFile('Doctor') });

  test('G: TC-001–003 ย่อ / ขยายรูปใน Physical examination general', { tag: ['@SBH-4544', '@SBH-4544-G'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.setTimeout(15 * 60_000);
    const { note, soft, finish } = makeRunner(page);
    const p = patient();
    const { pe, pi } = await openG(page, p);
    await center(pi);
    await clearEditor(page, pi); // รูปที่ค้างจากรอบสำรวจ
    await center(pe);
    await clearEditor(page, pe);
    const begin = async (name: string) => {
      await clearEvidenceMarks(page);
      await hideCompareTable(page);
      await center(pe);
      await page.mouse.move(1400, 600);
      await startClip(page, name);
      await holdForClip(page, 1_000);
    };
    let img = images(pe).first();

    await begin('TC-001-G');
    await soft('TC-001 [G] ชี้เมาส์ที่รูป → มีปุ่มปรับขนาด 4 จุด', async () => {
      img = await pasteImage(page, pe, '#1d4ed8');
      await center(img);
      await markEvidence(filled(img, 'วางรูปด้วย Ctrl+V ใน Physical examination'));
      await snapEvidence(page, 'TC-001 G วางรูปแล้ว');
      await clearEvidenceMarks(page);
      await img.hover();
      await page.waitForTimeout(1_500);
      const shown = await visibleHandles(pe);
      const count = await pe.locator('[data-resize-handle]').count();
      note('TC-001 G', `ปุ่มที่เห็นเมื่อชี้เมาส์: ${shown.join(' · ') || 'ไม่มี'} · element ปุ่มในช่อง ${count} · รูป ${text(await sizeOf(img))}`);
      if (shown.length === 4) await markEvidence(expected(handle(pe, 'left'), 'ปุ่มปรับขนาด 4 จุด'), handle(pe, 'right'), handle(pe, 'bottom-left'), handle(pe, 'bottom-right'));
      else await markEvidence(expected(img, `มีปุ่มปรับขนาด 4 จุด · จริง: ${shown.length ? shown.join(' ') : 'ไม่มีปุ่ม'}`));
      await snapEvidence(page, 'TC-001 G ชี้เมาส์ที่รูป');
      expect(shown, 'ต้องมีปุ่มปรับขนาด 4 จุด').toHaveLength(4);
    });

    // 21 ธ.ค. 2026 ตัวแก้ (emr-form-builder PR 183) มีปุ่ม [data-resize-handle] แล้ว → ลากที่ปุ่ม · ไม่มีปุ่ม = ลากที่ขอบรูปแบบรอบ 17 ธ.ค.
    const tryDrag = (name: string, title: string, what: string, grip: 'right' | 'bottom-right', from: (b: { x: number; y: number; width: number; height: number }) => [number, number], dx: number, dy: number, ok: (a: Size, b: Size) => boolean, want: string) =>
      begin(`${name}-G`).then(() =>
        soft(title, async () => {
          await center(img);
          await img.hover();
          await page.waitForTimeout(800);
          const before = await sizeOf(img);
          const hasGrip = (await visibleHandles(pe)).includes(HANDLE_TH[grip]);
          await markEvidence(clicked(hasGrip ? handle(pe, grip) : img, what));
          await snapEvidence(page, `${name} G ก่อนลาก`);
          await clearEvidenceMarks(page);
          await img.hover();
          if (hasGrip) await dragHandle(page, handle(pe, grip), dx, dy);
          else {
            const [x, y] = from((await img.boundingBox())!);
            await dragFrom(page, x, y, dx, dy);
          }
          const after = await sizeOf(img);
          note(`${name} G`, `${what}: ${text(before)} → ${text(after)}`);
          await center(img);
          await markEvidence(expected(img, ok(before, after) ? `${want} ${text(after)}` : `${want} · จริง: ${text(after)}`));
          await sizeTable(page, `${name} (GENERAL OPD Note)`, ['ก่อนลาก', 'หลังลาก'], before, after, ok(before, after), ok(before, after) ? `✓ ${want}` : `✗ ${want}`);
          await snapEvidence(page, `${name} G หลังลาก`);
          expect(ok(before, after), `ต้องได้ ${want} · จริง ${text(before)} → ${text(after)}`).toBe(true);
        }),
      );
    const keepsRatio = (a: Size, b: Size) => Math.abs(a.w / a.h - b.w / b.h) < 0.02;
    await tryDrag('TC-002', 'TC-002 [G] ลากขอบขวาเข้าซ้าย → รูปเล็กลง สัดส่วนเดิม', 'ลากปุ่มขอบขวาเข้าซ้าย', 'right', (b) => [b.x + b.width - 3, b.y + b.height / 2], -320, 0, (a, b) => b.w < a.w - 50 && keepsRatio(a, b), 'รูปเล็กลง สัดส่วนเดิม');
    await tryDrag('TC-003', 'TC-003 [G] ลากมุมล่างขวาออก → รูปใหญ่ขึ้น สัดส่วนเดิม', 'ลากปุ่มมุมล่างขวาออก', 'bottom-right', (b) => [b.x + b.width - 4, b.y + b.height - 4], 160, 100, (a, b) => b.w > a.w + 50 && keepsRatio(a, b), 'รูปใหญ่ขึ้น สัดส่วนเดิม');
    await startClip(page, 'after-G');
    finish();
  });
});

// ------------------------------------------------------------------------------------------ ฟอร์ม C: เปิด Note ที่บันทึกแล้ว (ไม่บันทึกซ้ำ)
// ใช้ผู้ป่วยรายที่ 2 ซึ่ง user1 บันทึก OPD Note สำเร็จแล้ว (คำสั่งบันทึกส่ง width="480" height="300") — SBH4544_PATIENT=-2
test.describe('SBH-4544 OPD Note ที่บันทึกแล้ว', () => {
  test.use({ storageState: authFile((process.env.SBH4544_CR_ROLE as 'Doctor' | 'Super_User' | undefined) ?? 'Super_User') });

  test('CR: TC-004 (เปิดใหม่) / TC-006', { tag: ['@SBH-4544-CR'] }, async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
    test.setTimeout(35 * 60_000);
    const { note, soft, finish } = makeRunner(page);
    const p = patient();
    const saved: Size = { w: 480, h: 300 };
    // SBH4544_BLOCK=1 — ไม่โหลดไฟล์ฟอร์มของแท็บ EMR (/emr-form-artifacts/) ในเบราว์เซอร์ทดสอบ: สองชุดลงทะเบียน mb-context ชนกันแล้วกดบันทึกไม่ออก (SBH-3184)
    const blocked: string[] = [];
    if (process.env.SBH4544_BLOCK === '1') {
      await page.context().route(/\/emr-form-artifacts\/.*\.js/, (route) => {
        blocked.push(new URL(route.request().url()).pathname);
        return route.abort();
      });
    }
    await openC(page, p);
    await expect(noteImage(page), 'รูปที่บันทึกต้องแสดง').toBeVisible({ timeout: 90_000 });
    await page.waitForTimeout(4_000);
    const readOnly = await editButton(page).isVisible();
    note('CR', `เปิดใหม่เป็นโหมด${readOnly ? 'อ่าน (มีปุ่ม แก้ไข)' : 'แก้ไข'} · HN ${p.hn}`);
    const begin = async (name: string) => {
      await clearEvidenceMarks(page);
      await hideCompareTable(page);
      await center(noteImage(page));
      await page.mouse.move(1400, 600);
      await startClip(page, name);
      await holdForClip(page, 1_500);
    };

    if (runs('TC-004')) {
    await begin('TC-004-C-reopen');
    await soft('TC-004 [C] โหลดหน้าใหม่ → เปิด OPD Note เดิม → รูปขนาดเดิม', async () => {
      const img = noteImage(page);
      const reopened = await sizeOf(img);
      note('TC-004 C', `ที่บันทึก ${text(saved)} · โหลดหน้าใหม่ ${text(reopened)}`);
      await markEvidence(expected(img, `เปิดใหม่ยังเป็น ${text(reopened)}`));
      await sizeTable(page, 'TC-004 บันทึกแล้วเปิดใหม่ (OPD Note)', ['ที่บันทึก', 'โหลดหน้าใหม่'], saved, reopened, Math.abs(reopened.w - saved.w) <= 1 && Math.abs(reopened.h - saved.h) <= 1, '✓ ตรง');
      await snapEvidence(page, 'TC-004 C หลังเปิดใหม่');
      expect(Math.abs(reopened.w - saved.w)).toBeLessThanOrEqual(1);
      expect(Math.abs(reopened.h - saved.h)).toBeLessThanOrEqual(1);
    });
    }

    // โหมดอ่านเกิดเฉพาะหลังบันทึกสำเร็จ → กด บันทึก ซ้ำ (อาการ SBH-3184: บางครั้งไม่ส่งคำสั่ง ต้องโหลดหน้าใหม่แล้วกดอีก)
    if (!(await editButton(page).isVisible())) {
      await startClip(page, 'prep-006');
      for (let attempt = 1; attempt <= Number(process.env.SBH4544_TRIES ?? 6); attempt++) {
        if (attempt > 1) await openC(page, p);
        const res = await save(page, `TC-006 C เตรียมโหมดอ่าน ครั้งที่ ${attempt} ก่อนกด บันทึก`);
        note('TC-006 C', res ? `เตรียมโหมดอ่าน: บันทึกซ้ำครั้งที่ ${attempt} สำเร็จ ${res.status} · ${res.tag}` : `เตรียมโหมดอ่าน: บันทึกซ้ำครั้งที่ ${attempt} ไม่มีคำสั่งบันทึกส่งออก`);
        if (res) break;
      }
      await expect(editButton(page)).toBeVisible({ timeout: 60_000 });
      await expect(noteImage(page)).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(4_000);
    }

    await begin('TC-006-C');
    await soft('TC-006 [C] OPD Note แบบอ่านอย่างเดียว → ไม่มีปุ่มปรับขนาด ลากแล้วขนาดไม่เปลี่ยน', async () => {
      await expect(editButton(page), 'Note ต้องเป็นแบบอ่านอย่างเดียว (มีปุ่ม แก้ไข)').toBeVisible({ timeout: 30_000 });
      const view = noteImage(page);
      await center(view);
      const before = await sizeOf(view);
      await view.hover();
      await page.waitForTimeout(1_500);
      const shown = await visibleHandles(page.locator('body'));
      note('TC-006 C', `element ปุ่มปรับขนาดทั้งหน้า ${await page.locator('[data-resize-handle]').count()}`);
      await markEvidence(expected(view, 'อ่านอย่างเดียว ไม่มีปุ่มปรับขนาด'), editButton(page));
      await snapEvidence(page, 'TC-006 C ชี้เมาส์ที่รูป (อ่านอย่างเดียว)');
      await clearEvidenceMarks(page);
      const b = (await view.boundingBox())!;
      await dragFrom(page, b.x + b.width - 3, b.y + Math.min(b.height / 2, 200), -200, 0);
      const after = await sizeOf(view);
      note('TC-006 C', `ปุ่มปรับขนาดที่เห็น ${shown.length} · ${text(before)} → ลากขอบขวาเข้าซ้าย 200px → ${text(after)}`);
      await center(view);
      await markEvidence(expected(view, `ลากแล้วขนาดไม่เปลี่ยน ${text(after)}`), editButton(page));
      await sizeTable(page, 'TC-006 อ่านอย่างเดียว (OPD Note)', ['ก่อนลาก', 'หลังลาก'], before, after, after.w === before.w, '✓ ไม่เปลี่ยน');
      await snapEvidence(page, 'TC-006 C หลังลาก');
      expect(shown).toEqual([]);
      expect(after).toEqual(before);
    });
    if (process.env.SBH4544_BLOCK === '1') note('CR', `กันไฟล์ฟอร์ม EMR ไว้ ${new Set(blocked).size} ไฟล์`);
    await startClip(page, 'after-CR');
    finish();
  });
});
