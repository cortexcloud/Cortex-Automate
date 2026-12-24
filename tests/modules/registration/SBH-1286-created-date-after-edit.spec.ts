import fs from 'node:fs';
import path from 'node:path';
import type { Browser, FrameLocator, Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { finishVideo, startClip, trackVideo } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { authFile } from '../../../utils/env';
import { cacheAppAssets, expect, test } from '../../../mock-data/fixtures';
import { registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM } from '../../../mock-data/uat-er';
import { recordMenu } from '../../../mock-data/uat-play';

// การ์ดบั๊ก SBH-1286 แก้ไขทะเบียนผู้ป่วยแล้ววันที่แก้ไขไปทับวันที่สร้าง (ท้ายหน้าทะเบียนผู้ป่วย "สร้างโดย" / "แก้ไขล่าสุด โดย")
// EXE SBH-5454 · HPY SBH-5455 (TC-001 SBH-5457 · 002 SBH-5458 · 003 SBH-5459 · 004 SBH-5460) · EDG SBH-5456 (TC-005 SBH-5461) — รันบน SBH Dev (ผู้ใช้สั่ง 23 ธ.ค. 2026)
// ตัวแก้ cortex-x PR 8928: updatePatient ส่ง createdAt / createdBy เดิมไปด้วย
// ผู้ป่วย A = AUTO ที่ลงทะเบียนวันก่อนและยังไม่เคยแก้ (HN 6950185 · 6950188 ใช้ไปในรอบแรก · เปลี่ยนได้ด้วย SBH1286_A) · ผู้ป่วย B = AUTO ใหม่ ลงทะเบียนด้วย user1
// ลำดับ 001 → 002 → 003 → 005 → 004: ให้ผู้แก้ไขล่าสุดก่อน TC-004 เป็น user1 (ไม่งั้นชื่อ Nurse ค้างมาจาก TC-003 พิสูจน์ไม่ได้)
// Nurse / Doctor ไม่มีเมนู "ทะเบียนผู้ป่วย" ใน EMR (SBH Dev 23 ธ.ค.) แต่เปิดหน้าเดียวกันด้วย ?views=patientInfo ได้และมีปุ่มแก้ไข
// จอแสดงเวลาถึงนาที → เว้นให้นาทีต่างกันก่อนบันทึกทุกครั้ง และเทียบวินาทีจาก API (GET /new-demographic-api/patients/<HN>) ประกอบ
// state: .cache/1286/state-sbh-dev.json (HN ของ B) · เฉพาะ TC: SBH1286_ONLY=001 · ดูหน้าจออย่างเดียว: SBH1286_DRY=1
// รัน: SBH_DEV_IP=192.168.101.214 npx playwright test -c playwright.sbh-dev.config.ts tests/modules/registration/SBH-1286-created-date-after-edit.spec.ts --headed --no-deps --project=chrome --output=<นอก OneDrive>

const DIR = path.resolve('.cache/1286');
fs.mkdirSync(DIR, { recursive: true });
const STATE = path.join(DIR, `state-${SYSTEM}.json`);
interface State { name?: string; pending?: boolean; hn?: string; created?: Audit }
const read = (): State => (fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as State) : {});
const write = (v: State) => fs.writeFileSync(STATE, JSON.stringify({ ...read(), ...v }, null, 2));

const A = process.env.SBH1286_A ?? '6950185';
const only = (process.env.SBH1286_ONLY ?? '001,002,003,005,004').split(',').map((x) => x.trim());
const ISSUE = { '001': 'SBH-5457', '002': 'SBH-5458', '003': 'SBH-5459', '004': 'SBH-5460', '005': 'SBH-5461' } as const;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });

interface Audit { createdAt: string; createdBy: string; latestUpdatedAt: string; latestUpdatedBy: string }
interface Footer { created: Locator; updated: Locator; createdBy: string; createdAt: string; updatedBy: string; updatedAt: string }

const STAMP = /(\d{2}\/\d{2}\/\d{4}),?\s*(\d{2}:\d{2})/;
/** ISO → รูปแบบบนจอ "22/12/2569, 18:04" (เวลาไทย ปี พ.ศ.) */
function thai(iso: string | number): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${Number(p.year) + 543}, ${p.hour}:${p.minute}`;
}
const seconds = (iso: string) => `${thai(iso)}:${iso.slice(17, 19)}`;

async function audit(page: Page, authorization: string, hn: string): Promise<Audit> {
  const res = await page.request.get(`/new-demographic-api/patients/${hn}`, { headers: { authorization } });
  expect(res.ok(), `อ่านผู้ป่วย ${hn}: ${res.status()}`).toBe(true);
  const { createdAt, createdBy, latestUpdatedAt, latestUpdatedBy } = ((await res.json()) as { data: Audit }).data;
  return { createdAt, createdBy, latestUpdatedAt, latestUpdatedBy };
}

const infoFrame = (page: Page): FrameLocator => page.frameLocator('iframe[src*="/reception/embedded/patients/"][src$="/info"]');
const editFrame = (page: Page): FrameLocator => page.frameLocator('iframe[src*="/reception/embedded/patients/"][src$="/edit"]');
const editButton = (page: Page) => infoFrame(page).getByRole('button', { name: 'แก้ไขข้อมูลผู้ป่วย' });

/** เปิดหน้าทะเบียนผู้ป่วยใหม่ทั้งหน้า · menu = ผ่านเมนู EMR (user1) · link = ลิงก์ ?views=patientInfo (บัญชีที่ไม่มีเมนู) */
async function openInfo(page: Page, hn: string, via: 'menu' | 'link') {
  await page.goto(`/cortex/next/patients/${hn}${via === 'link' ? '?views=patientInfo' : ''}`);
  await expect(page.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
  if (via === 'menu') {
    await recordMenu(page, 'ทะเบียนผู้ป่วย');
    await page.waitForTimeout(500);
    await page.mouse.click(900, 131); // ที่ว่างบนแถบแท็บ — ให้เมนูซ้ายหุบ
  }
  await expect(editButton(page)).toBeVisible({ timeout: 90_000 });
  await expect(infoFrame(page).getByText(/^สร้างโดย/).first()).toBeAttached({ timeout: 60_000 });
}

/** อ่านท้ายหน้า: "สร้างโดย : <ชื่อ> <วันเวลา>" และ "แก้ไขล่าสุด โดย : <ชื่อ> <วันเวลา>" */
async function readFooter(page: Page): Promise<Footer> {
  const fr = infoFrame(page);
  const row = (label: RegExp) => fr.getByText(label).first().locator('xpath=..');
  const created = row(/^สร้างโดย/);
  const updated = row(/^แก้ไขล่าสุด/);
  await updated.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await expect(created).toContainText(STAMP, { timeout: 30_000 });
  await expect(updated).toContainText(STAMP, { timeout: 30_000 });
  await page.waitForTimeout(800);
  const parse = (text: string) => {
    const flat = text.replace(/\s+/g, ' ').trim();
    const m = flat.match(STAMP)!;
    return { by: flat.slice(flat.indexOf(':') + 1, m.index).trim(), at: `${m[1]}, ${m[2]}` };
  };
  const c = parse(await created.innerText());
  const u = parse(await updated.innerText());
  return { created, updated, createdBy: c.by, createdAt: c.at, updatedBy: u.by, updatedAt: u.at };
}

/** รอให้นาทีปัจจุบันเลยค่าที่อ้างอิงไป (จอแสดงถึงนาที — ไม่รอแล้วแยกไม่ออกว่าเวลาเปลี่ยนหรือไม่) */
async function waitNextMinute(page: Page, ...stamps: string[]) {
  await expect.poll(() => stamps.includes(thai(Date.now())), { timeout: 90_000, intervals: [1_000] }).toBe(false);
  await page.waitForTimeout(3_000);
}

/**
 * แก้ Email แล้วบันทึก → ช่วงเวลาที่กดบันทึก (ก่อนกด – API มีเวลาแก้ไขใหม่)
 * stale = หน้าข้อมูลยังแสดง Email เดิมหลังบันทึก 5 วินาที: เปิดผ่านเมนู EMR (user1) ค้างค่าเก่าจนกว่าจะโหลดหน้าใหม่ · เปิดผ่าน ?views=patientInfo (Nurse) แสดงค่าใหม่เอง (รอบแรก 23 ธ.ค.)
 */
async function editEmail(page: Page, tag: string, latest: () => Promise<Audit>): Promise<{ email: string; from: number; to: number; stale: boolean }> {
  const email = `auto1286.${tag}.${Date.now() % 1_000_000}@example.com`;
  const edit = editButton(page);
  await edit.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await markEvidence(clicked(edit));
  await snapEvidence(page, `ก่อนกด แก้ไขข้อมูลผู้ป่วย ${tag}`);
  await edit.click();
  const f = editFrame(page);
  const field = f.getByTestId('email');
  await expect(field).toBeVisible({ timeout: 90_000 });
  // ฟอร์มโหลดค่าเดิมตามหลังแล้วล้างค่าที่เพิ่งกรอก (SBH-1384) → กรอกจนค่าคงอยู่
  await expect(async () => {
    if ((await field.inputValue()) !== email) await field.fill(email);
    await page.waitForTimeout(2_000);
    await expect(field).toHaveValue(email, { timeout: 1_000 });
  }, 'ช่อง Email ต้องคงค่าที่กรอก').toPass({ timeout: 60_000 });
  await markEvidence(filled(field));
  await snapEvidence(page, `กรอก Email ${tag}`);
  const submit = f.getByTestId('submit-button');
  await markEvidence(clicked(submit));
  await snapEvidence(page, `ก่อนกด บันทึก ${tag}`);
  const from = Date.now();
  await submit.click();
  await expect.poll(async () => Date.parse((await latest()).latestUpdatedAt), { message: 'กดบันทึกแล้ว API ต้องมีเวลาแก้ไขใหม่', timeout: 60_000, intervals: [500] }).toBeGreaterThan(from - 3_000);
  const to = Date.now();
  await expect(editButton(page)).toBeVisible({ timeout: 60_000 });
  const stale = await infoFrame(page).getByText(email, { exact: true }).waitFor({ state: 'attached', timeout: 5_000 }).then(() => false, () => true);
  if (stale) {
    await markEvidence({ target: infoFrame(page).getByText(/^Email/).first().locator('xpath=..') });
    await snapEvidence(page, `หลังบันทึก ${tag} หน้ายังแสดง Email เดิม`);
  }
  test.info().annotations.push({ type: `หลังบันทึก ${tag}`, description: `${email} · หน้าข้อมูล${stale ? 'ยังแสดงค่าเดิม (ต้องโหลดหน้าใหม่)' : 'แสดงค่าใหม่'}` });
  return { email, from, to, stale };
}

/** ตารางเทียบ + กรอบ Expected แล้วค่อยตัดสิน (ภาพ Error จะเห็นแถวที่ไม่ตรง) */
async function judge(page: Page, title: string, target: Locator, ok: string, columns: [string, string], rows: CompareRow[]) {
  await showCompareTable(page, title, columns, rows, { side: 'right', width: '760px', top: '330px' });
  const bad = rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values.join(' / ')}`);
  await markEvidence(expected(target, bad.length ? `${ok} · จริง: ไม่ตรง` : ok));
  await holdForClip(page, 3_000);
  expect(bad, bad.join(' · ')).toEqual([]);
}
const same = (label: string, got: string, want: string): CompareRow => ({ label, values: [got, want], same: got === want });

async function openNurse(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile('Nurse'), baseURL: test.info().project.use.baseURL, viewport: { width: 1920, height: 1080 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await cacheAppAssets(context);
  const nurse = await context.newPage();
  await nurse.goto('/cortex/apps', { timeout: 180_000 });
  await expect(nurse.getByText('ผู้ป่วยนอก', { exact: true }).first()).toBeVisible({ timeout: 180_000 });
  return nurse;
}

test.describe('SBH-1286 แก้ไขทะเบียนผู้ป่วยแล้ววันที่สร้างต้องไม่ถูกทับ', () => {
  test(
    'user1 แก้ผู้ป่วยเดิม · Nurse แก้ผู้ป่วยที่ user1 สร้าง · แก้ซ้ำหลายครั้ง',
    { tag: ['@SBH-1286', ...Object.values(ISSUE).map((i) => `@${i}`)], annotation: ['SBH-1286', ...Object.values(ISSUE)].map(linear) },
    async ({ page, browser }) => {
      test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev');
      test.setTimeout(30 * 60_000);
      const { note, soft, finish } = makeRunner(page);
      const finals: (() => void)[] = [finish];
      const auth = trackAuthorization(page);
      await page.goto('/cortex/apps');
      await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
      note('ไฟล์แอป', await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /assets\/index-/.test(s))?.split('/').pop() ?? '-'));
      const user1 = (JSON.parse(Buffer.from(auth().replace(/^Bearer /i, '').split('.')[1], 'base64url').toString('utf8')) as { name: string }).name;
      note('ชื่อบัญชี user1', user1);

      if (process.env.SBH1286_DRY) {
        await openInfo(page, A, 'menu');
        const f = await readFooter(page);
        note('ท้ายหน้า', JSON.stringify({ ...f, created: undefined, updated: undefined }));
        note('HTML', await f.created.locator('xpath=..').evaluate((el) => el.outerHTML.slice(0, 1500)));
        await showCompareTable(page, 'ทดลอง', ['บนจอ', 'Expected'], [same('ทดลอง', f.createdAt, f.createdAt), same('ทดลอง', f.createdAt, f.createdAt), same('ทดลอง', f.createdAt, f.createdAt)], { side: 'right', width: '760px', top: '330px' });
        await markEvidence(expected(f.created, 'คงเดิม'), { target: f.updated });
        await snapEvidence(page, 'dry');
        return;
      }

      // ผู้ป่วย B ลงทะเบียนก่อน ให้เวลาที่สร้างห่างจากการแก้ไขครั้งแรก
      if (['003', '004', '005'].some((t) => only.includes(t)) && !read().hn) {
        if (read().pending) throw new Error(`"${read().name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
        const person = newTestPatient('SBH1286');
        write({ name: `${person.firstName} ${person.familyName}`, pending: true });
        const { hn } = await registerRegPatient(page, auth(), 'SBH1286', { person, contact: true });
        write({ hn, pending: false, created: await audit(page, auth(), hn) });
        await clearEvidenceMarks(page);
      }
      const b = read();
      if (b.hn) note('ผู้ป่วย B', `${b.name} · HN ${b.hn} · สร้าง ${seconds(b.created!.createdAt)} โดย ${b.created!.createdBy}`);

      // ---------- TC-001 / 002 ผู้ป่วย A ----------
      if (only.includes('001')) {
        await openInfo(page, A, 'menu');
        const before = await audit(page, auth(), A);
        note('ผู้ป่วย A', `HN ${A} · สร้าง ${seconds(before.createdAt)} · แก้ไขล่าสุด ${seconds(before.latestUpdatedAt)}`);
        await startClip(page, 'TC-001');
        await soft('TC-001 (SBH-5457) แก้ไขแล้ววันเวลาช่องสร้างโดยคงเดิม', async () => {
          const f0 = await readFooter(page);
          await markEvidence({ target: f0.created }, { target: f0.updated });
          await snapEvidence(page, 'TC-001 ก่อนแก้ไข');
          await waitNextMinute(page, f0.createdAt, f0.updatedAt);
          await editEmail(page, 'tc001', () => audit(page, auth(), A));
          await openInfo(page, A, 'menu');
          const f1 = await readFooter(page);
          const after = await audit(page, auth(), A);
          note('TC-001', `ก่อน ${f0.createdAt} → หลัง ${f1.createdAt} · แก้ไขล่าสุด ${f0.updatedAt} → ${f1.updatedAt}`);
          await judge(page, 'TC-001 ช่อง "สร้างโดย" ก่อน / หลังแก้ไข', f1.created, 'วันเวลาที่สร้างเท่าเดิม', ['หลังแก้ไข', 'ก่อนแก้ไข'], [
            same('สร้างโดย (บนจอ)', f1.createdAt, f0.createdAt),
            same('createdAt (API ถึงวินาที)', seconds(after.createdAt), seconds(before.createdAt)),
          ]);
        });
        await startClip(page, 'gap-001');
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }

      if (only.includes('002')) {
        await openInfo(page, A, 'menu');
        await startClip(page, 'TC-002');
        await soft('TC-002 (SBH-5458) แก้ไขแล้วช่องแก้ไขล่าสุดเป็นเวลาที่กดบันทึก', async () => {
          const f0 = await readFooter(page);
          await markEvidence({ target: f0.updated });
          await snapEvidence(page, 'TC-002 ก่อนแก้ไข');
          await waitNextMinute(page, f0.updatedAt);
          const saved = await editEmail(page, 'tc002', () => audit(page, auth(), A));
          await openInfo(page, A, 'menu');
          const f1 = await readFooter(page);
          const after = await audit(page, auth(), A);
          const at = Date.parse(after.latestUpdatedAt);
          note('TC-002', `กดบันทึก ${new Date(saved.from).toISOString()} – ${new Date(saved.to).toISOString()} · บนจอ ${f0.updatedAt} → ${f1.updatedAt} · API ${after.latestUpdatedAt}`);
          const window = [...new Set([thai(saved.from), thai(saved.to)])];
          await judge(page, 'TC-002 ช่อง "แก้ไขล่าสุด โดย" เทียบเวลาที่กดบันทึก', f1.updated, 'เป็นเวลาที่กดบันทึก', ['บนจอ / API', 'เวลาที่กดบันทึก'], [
            { label: 'แก้ไขล่าสุด (บนจอ)', values: [f1.updatedAt, window.join(' – ')], same: window.includes(f1.updatedAt) },
            { label: 'latestUpdatedAt (API)', values: [seconds(after.latestUpdatedAt), `${seconds(new Date(saved.from).toISOString())} – ${new Date(saved.to).toISOString().slice(17, 19)} วิ`], same: at >= saved.from - 3_000 && at <= saved.to + 3_000, result: '✓ อยู่ในช่วง' },
            { label: 'ก่อนแก้ไข (บนจอ)', values: [f0.updatedAt, 'ต้องเปลี่ยน'], same: f0.updatedAt !== f1.updatedAt, result: '✓ เปลี่ยนแล้ว' },
          ]);
        });
        await startClip(page, 'gap-002');
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }

      if (!b.hn) return finals.forEach((f) => f());
      const born = b.created!;
      const nurseNeeded = only.includes('003') || only.includes('004');
      const nurse = nurseNeeded ? await openNurse(browser) : undefined;
      const rn = nurse ? makeRunner(nurse) : undefined;
      if (rn) finals.push(rn.finish);
      try {
        // ---------- TC-003 Nurse แก้ผู้ป่วยที่ user1 ลงทะเบียน ----------
        if (nurse && rn && only.includes('003')) {
          await openInfo(page, b.hn, 'menu');
          const f = await readFooter(page);
          await startClip(page, 'gap-003');
          await soft('เตรียม TC-003 ผู้ป่วย B ลงทะเบียนโดย user1', async () => {
            await markEvidence(expected(f.created, `ลงทะเบียนโดย ${user1}`));
            expect(f.createdBy).toBe(user1);
          });
          await clearEvidenceMarks(page);

          await openInfo(nurse, b.hn, 'link');
          await trackVideo(nurse, 'Nurse');
          await startClip(nurse, 'TC-003');
          await rn.soft('TC-003 (SBH-5459) Nurse แก้ไขแล้วชื่อผู้สร้างคงเดิม', async () => {
            const f0 = await readFooter(nurse);
            await markEvidence({ target: f0.created }, { target: f0.updated });
            await snapEvidence(nurse, 'TC-003 ก่อนแก้ไข');
            await waitNextMinute(nurse, f0.createdAt, f0.updatedAt);
            await editEmail(nurse, 'tc003', () => audit(page, auth(), b.hn!));
            await openInfo(nurse, b.hn!, 'link');
            const f1 = await readFooter(nurse);
            const after = await audit(page, auth(), b.hn!);
            rn.note('TC-003', `สร้างโดย ${f0.createdBy} ${f0.createdAt} → ${f1.createdBy} ${f1.createdAt} · แก้ไขล่าสุด ${f1.updatedBy} ${f1.updatedAt}`);
            await judge(nurse, 'TC-003 ชื่อผู้สร้าง หลัง Nurse แก้ไข', f1.created, `ผู้สร้างยังเป็น ${user1}`, ['หลังแก้ไข', 'ผู้ที่ลงทะเบียน'], [
              same('สร้างโดย (บนจอ)', f1.createdBy, user1),
              same('createdBy (API)', after.createdBy, born.createdBy),
            ]);
          });
          await startClip(nurse, 'gap-nurse-003');
          await hideCompareTable(nurse);
          await clearEvidenceMarks(nurse);
        }

        // ---------- TC-005 user1 แก้ซ้ำ 3 ครั้ง ----------
        if (only.includes('005')) {
          await openInfo(page, b.hn, 'menu');
          await startClip(page, 'TC-005');
          await soft('TC-005 (SBH-5461) แก้ไข 3 ครั้งแล้ววันเวลาที่สร้างคงเดิม', async () => {
            const f0 = await readFooter(page);
            await markEvidence({ target: f0.created }, { target: f0.updated });
            await snapEvidence(page, 'TC-005 ก่อนแก้ไข');
            const rows: CompareRow[] = [same('ก่อนแก้ไข (บนจอ)', f0.createdAt, thai(born.createdAt))];
            let last = f0;
            for (const n of [1, 2, 3]) {
              await waitNextMinute(page, last.createdAt, last.updatedAt);
              await editEmail(page, `tc005-${n}`, () => audit(page, auth(), b.hn!));
              await openInfo(page, b.hn!, 'menu');
              const f = await readFooter(page);
              const a = await audit(page, auth(), b.hn!);
              note(`TC-005 ครั้งที่ ${n}`, `สร้าง ${f.createdAt} (API ${a.createdAt}) · แก้ไขล่าสุด ${f.updatedAt}`);
              rows.push(same(`หลังแก้ครั้งที่ ${n} (บนจอ)`, f.createdAt, thai(born.createdAt)));
              rows.push(same(`หลังแก้ครั้งที่ ${n} (API)`, seconds(a.createdAt), seconds(born.createdAt)));
              rows.push({ label: `แก้ไขล่าสุด ครั้งที่ ${n}`, values: [f.updatedAt, 'ต้องเปลี่ยน'], same: f.updatedAt !== last.updatedAt, result: '✓ บันทึกจริง' });
              if (n < 3) {
                await markEvidence(expected(f.created, `หลังแก้ครั้งที่ ${n}`));
                await snapEvidence(page, `TC-005 หลังแก้ครั้งที่ ${n}`);
              }
              last = f;
            }
            await judge(page, 'TC-005 ช่อง "สร้างโดย" เทียบเวลาที่ลงทะเบียน', last.created, 'วันเวลาที่สร้างเท่าเดิม', ['ค่าที่อ่านได้', 'เวลาที่ลงทะเบียน'], rows);
          });
          await startClip(page, 'gap-005');
          await hideCompareTable(page);
          await clearEvidenceMarks(page);
        }

        // ---------- TC-004 Nurse แก้ → ชื่อผู้แก้ไขล่าสุด ----------
        if (nurse && rn && only.includes('004')) {
          await openInfo(nurse, b.hn, 'link');
          if (!only.includes('003')) await trackVideo(nurse, 'Nurse');
          await startClip(nurse, 'TC-004');
          await rn.soft('TC-004 (SBH-5460) Nurse แก้ไขแล้วแสดงชื่อผู้แก้ไขล่าสุด', async () => {
            const account = nurse.getByText('Nurse SBH', { exact: true }).first();
            const name = (await account.innerText()).trim();
            const f0 = await readFooter(nurse);
            await markEvidence({ target: account }, { target: f0.updated });
            await snapEvidence(nurse, 'TC-004 ก่อนแก้ไข');
            expect(f0.updatedBy, 'ก่อน TC-004 ผู้แก้ไขล่าสุดต้องไม่ใช่ Nurse').not.toBe(name);
            await waitNextMinute(nurse, f0.updatedAt);
            await editEmail(nurse, 'tc004', () => audit(page, auth(), b.hn!));
            await openInfo(nurse, b.hn!, 'link');
            const f1 = await readFooter(nurse);
            const after = await audit(page, auth(), b.hn!);
            rn.note('TC-004', `แก้ไขล่าสุด ${f0.updatedBy} → ${f1.updatedBy} ${f1.updatedAt}`);
            await judge(nurse, 'TC-004 ชื่อผู้แก้ไขล่าสุด เทียบบัญชีที่กดบันทึก', f1.updated, `ผู้แก้ไขล่าสุดเป็น ${name}`, ['หลังแก้ไข', 'บัญชีที่กดบันทึก'], [
              same('แก้ไขล่าสุด โดย (บนจอ)', f1.updatedBy, name),
              same('latestUpdatedBy (API)', after.latestUpdatedBy, name),
              { label: 'ก่อนแก้ไข (บนจอ)', values: [f0.updatedBy, 'ต้องเปลี่ยน'], same: f0.updatedBy !== f1.updatedBy, result: '✓ เปลี่ยนแล้ว' },
            ]);
          });
        }
      } finally {
        if (nurse) {
          await finishVideo(nurse).catch(() => undefined);
          await nurse.context().close().catch(() => undefined);
        }
      }
      for (const f of finals) f();
    },
  );
});
