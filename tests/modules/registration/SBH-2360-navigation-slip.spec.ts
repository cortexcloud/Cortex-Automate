import type { Browser, Locator, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expectOk } from '../../../helpers/functions/er';
import { graphqlMutation } from '../../../helpers/functions/er-disposition';
import { markPdf, thaiKey } from '../../../helpers/functions/er-discharge-summary';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, actualMark } from '../../../helpers/functions/evidence';
import { finishVideo, startClip } from '../../../helpers/functions/fixtures';
import { opdListRow, selectOpdUnit } from '../../../helpers/functions/opd-activity';
import { capturePrintJobs, captureGeneratedDocs, hidePdf, openRoleWindow, pdfBox, pdfLineAt, pdfPages, showPdf, unzipFiles, type GeneratedDoc } from '../../../helpers/functions/print-capture';
import { openNewVisitPanel } from '../../../helpers/functions/reception';
import { newTestPatient, type NewPatient } from '../../../helpers/functions/test-data';
import { OPD, setVisitStatus } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { XRAY } from '../../../mock-data/station-img';
import { WOUND } from '../../../mock-data/station-act';
import { rightMenu } from '../../../mock-data/station-nur';
import { SYSTEM, addCoverageFirst, checkInOpdVisit, recordMockPatient, scheduleWalkInRequest } from '../../../mock-data/uat-er';

// การ์ด SBH-2360 [Registration] [OPD] ใบนำทาง: Form for SBH & improvement — EXE SBH-4814 → HPY SBH-4817 (TC-001–009) · EDG SBH-4820 (TC-010–012)
// 1 เทส = 1 ผู้ป่วย (R9) · คลิป 1 ไฟล์ต่อ TC (R61) · TC ที่ไม่ผ่านไม่หยุดเทส (soft) · ทิ้ง Visit ไว้ (ผู้ใช้เลือก 11 ธ.ค. 2026)
// ผู้ป่วย A: Walk-in คลินิกอายุรกรรมโรคทั่วไป + สิทธิ 2 แถว (H03 UC ลำดับ 1 · เงินสดที่ระบบใส่ให้ลำดับ 2) → ลงตารางแพทย์ (ได้แพทย์ + เวลานัด)
// ผู้ป่วย B: Walk-in คลินิกเดียวกัน สิทธิเงินสดแถวเดียว · ไม่ลงตาราง (ไม่มีแพทย์ / เวลานัด)
// ใบนำทาง = ปุ่ม "พิมพ์ใบนำทาง" ในแผงแก้ไข Visit (ตามปุ่มจริง — ผู้ใช้เลือก 11 ธ.ค. 2026) → จับ PDF จาก API (R77)
//   SBH Dev 11 ธ.ค. 2026 (index-Dpb16ZRg.js): flag reception.visit-slip.print ปิด → ปุ่มพิมพ์ใบเดิม POST /encounters/navigation-slips/print (หัว SBH)
//   ใบตามช่องใน AC (หน่วยบริการ / สถานที่ / สิทธิหลัก / สิทธิรอง) = POST /visits/<VN>/visit-slip/print → แนบเป็นข้อสังเกต (ไม่ใช่ผล TC)
// ทำต่อกับผู้ป่วยเดิม: SBH2360_RESUME=1 (อ่าน .cache/sbh-2360-<ระบบ>.json — ไม่สร้างรายใหม่)
// รัน SBH Dev: npm run test:sbh-dev -- --headed --grep @SBH-2360 (ทีละราย: --grep "@SBH-4824" = A · --grep "@SBH-4844" = B)
// ชุดหน้าจำหน่าย (ผู้ใช้สั่ง 11 ธ.ค. 2026 · HPY SBH-4853 · TC-013–021 = SBH-4854–4862): ผู้ป่วย A เดิม (SBH2360_RESUME=1) → เช็คอิน → แพทย์สั่ง Lab + X-ray →
//   ตรวจเสร็จ → บัญชี Nurse จำหน่าย → ส่วน "ใบนำทางไปจุดบริการอื่น" กดพิมพ์ทีละแถว (POST /visits/<VN>/visit-slip/print) → ตรวจช่องตาม AC 2–9 + ปลายทางของแถวที่พิมพ์
//   SBH2360_RESUME=1 npm run test:sbh-dev -- tests/modules/registration/SBH-2360-navigation-slip.spec.ts --headed --grep "@SBH-4854"

const STATE_FILE = `.cache/sbh-2360-${SYSTEM}.json`;
const PARENTS = ['SBH-2360', 'SBH-4814'];
const TCID: Record<string, string> = {
  '001': 'SBH-4824', '002': 'SBH-4828', '003': 'SBH-4831', '004': 'SBH-4833', '005': 'SBH-4836', '006': 'SBH-4839',
  '007': 'SBH-4841', '008': 'SBH-4842', '009': 'SBH-4843', '010': 'SBH-4844', '011': 'SBH-4845', '012': 'SBH-4846',
  '013': 'SBH-4854', '014': 'SBH-4855', '015': 'SBH-4856', '016': 'SBH-4857', '017': 'SBH-4858', '018': 'SBH-4859',
  '019': 'SBH-4860', '020': 'SBH-4861', '021': 'SBH-4862',
};
const LAB = OPD.futureLab; // LAB0000001 Glucose (SBH Prod / SBH Dev — Station-OPD LAB)
// Imaging ปลายทางที่ 2: X-ray CHEST ก่อน → (XR ปิด) Ultrasound IMG0000499 → CT IMG0000559 → IMG0000420 (รหัสจาก mock-data Prod)
// SBH Dev 11 ธ.ค. 2026 15:2x: XR / US / CT ขึ้น "<หมวด> ไม่เปิดให้สั่งตรวจวันนี้…" ทุกความเร่งด่วน → ผู้ใช้สั่ง "Skip Imaging ไปก่อน แล้วลงว่าไม่สามารถทดสอบได้"
//   SBH2360_IMAGING=none = ไม่สั่ง Imaging (ปลายทาง Lab จุดเดียว)
const IMAGING_CANDIDATES = process.env.SBH2360_IMAGING === 'none' ? [] : process.env.SBH2360_IMAGING?.split(',') ?? [XRAY.code, 'IMG0000499', 'IMG0000559', 'IMG0000420'];
const SKIP_IMAGING = IMAGING_CANDIDATES.length === 0;
// TC-014–021 รอบ 2 (ผู้ใช้ 11 ธ.ค. 2026 "014-021 ให้ลองเป็น Lab กับ Activity แทน" + เลือก "สร้างผู้ป่วยใหม่ 1 ราย (C)" · Glucose ตัวที่มีปลายทาง · ACT0004950 การทำแผลแห้ง):
//   SBH2360_DC=C → ผู้ป่วย C (Walk-in + ลงตารางแพทย์ + สิทธิ 2 แถว เหมือน A · สร้างถ้ายังไม่มีใน .cache) · Lab LAB0000005 "Glucose in Serum or Plasma (32203)" (= SBHLAB5 ของ Dev-X) + Activity ACT0004950 · ไม่สั่ง Imaging
const DC_KEY: 'A' | 'C' = process.env.SBH2360_DC === 'C' ? 'C' : 'A';
const DC_LAB = DC_KEY === 'C' ? { code: process.env.SBH2360_DC_LAB ?? 'LAB0000005', name: process.env.SBH2360_DC_LAB_NAME ?? 'Glucose in Serum or Plasma (32203)' } : { code: LAB.code, name: LAB.name };
const DC_ACT = DC_KEY === 'C' ? { code: WOUND.code, name: WOUND.name, room: /ห้องทำแผล/ } : undefined;
const TC = (n: string) => `TC-${n} (${TCID[n]})`;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const meta = (tcs: string[]) => ({ tag: ['@SBH-2360', ...tcs.map((n) => `@${TCID[n]}`)], annotation: [...PARENTS, ...tcs.map((n) => TCID[n])].map(linear) });
const squash = (t: string) => t.replace(/\s+/g, ' ').trim();
const SLIP_API = /\/encounters\/navigation-slips\/print$|\/queues\/print(-slips)?$|\/visit-slip\/print$/;
const COVERAGE_MAIN = OPD.coverage; // H03 - สิทธิ UC
const CLINIC_SEARCH = 'อายุรกรรมโรคทั่วไป';
const BLANK = /^(-|)$/;

interface Patient { key: 'A' | 'B' | 'C'; hn: string; vn: string; en: string; name: string; doctor?: string; slot?: string; checkedIn?: boolean; ordered?: boolean; discharged?: boolean; imaging?: { code: string; name: string } }
type Store = Partial<Record<'A' | 'B' | 'C', Patient>>;
const loadStore = (): Store => {
  try { return process.env.SBH2360_RESUME ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : {}; } catch { return {}; }
};
const saveStore = (key: 'A' | 'B' | 'C', p: Patient) => {
  let all: Store = {};
  try { all = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { /* ไฟล์แรก */ }
  fs.mkdirSync('.cache', { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ ...all, [key]: p }, null, 1));
};

/** ช่องบนใบนำทาง: แต่ละบรรทัด "ชื่อช่อง : ค่า" */
interface Slip { doc: GeneratedDoc; file: string; pdf: Buffer; text: string; lines: string[] }
function slipField(slip: Slip, label: RegExp): { found: boolean; value: string; line?: string } {
  const line = slip.lines.find((l) => label.test(thaiKey(l.split(':')[0])));
  if (!line) return { found: false, value: '' };
  return { found: true, value: squash(line.slice(line.indexOf(':') + 1)), line };
}
/** ตัวเลขเวลา "10:00 - 11:00" / "10.00 - 11.00 น." → "10:00-11:00" */
const timeKey = (s: string) => (s.match(/\d{1,2}[:.]\d{2}/g) ?? []).map((t) => t.replace('.', ':').padStart(5, '0')).join('-');

let pdfjsNode: Promise<any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
/** บรรทัดข้อความของหน้า 1 (รวมชิ้นบนเส้นฐานเดียวกัน — แบบเดียวกับ showPdf) + กรอบรูปภาพ (โลโก้) หน่วย point มุมซ้ายบน */
async function pdfLinesAndImages(pdf: Buffer): Promise<{ lines: string[]; images: { x: number; y: number; width: number; height: number }[] }> {
  pdfjsNode ??= import(pathToFileURL(path.join(__dirname, '..', '..', '..', 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs')).href);
  const pdfjs = await pdfjsNode;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), disableFontFace: true }).promise;
  const page = await doc.getPage(1);
  const vp = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const pieces: { text: string; size: number; x: number; base: number; width: number }[] = [];
  for (const item of content.items as { str?: string; transform: number[]; width: number }[]) {
    if (!item.str?.trim()) continue;
    const tx = pdfjs.Util.transform(vp.transform, item.transform) as number[];
    pieces.push({ text: item.str, size: Math.hypot(tx[2], tx[3]), x: tx[4], base: tx[5], width: item.width });
  }
  pieces.sort((a, b) => a.base - b.base || a.x - b.x);
  const lines: typeof pieces = [];
  for (const p of pieces) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.base - p.base) < 1 && p.x - (last.x + last.width) < last.size * 1.5) {
      last.text += ` ${p.text}`;
      last.width = p.x + p.width - last.x;
      continue;
    }
    lines.push({ ...p });
  }
  // รูปภาพ: ติดตาม matrix (save / restore / transform) แล้วแปลงสี่เหลี่ยมหน่วยของรูปเป็นพิกัดหน้า
  const mul = (a: number[], b: number[]) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const ops = await page.getOperatorList();
  const O = pdfjs.OPS;
  let ctm: number[] = Array.from(vp.transform as number[]);
  const stack: number[][] = [];
  const images: { x: number; y: number; width: number; height: number }[] = [];
  ops.fnArray.forEach((fn: number, i: number) => {
    const args = ops.argsArray[i];
    if (fn === O.save) stack.push(ctm);
    else if (fn === O.restore) ctm = stack.pop() ?? ctm;
    else if (fn === O.transform) ctm = mul(ctm, Array.from(args as number[]));
    else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject) {
      const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [x * ctm[0] + y * ctm[2] + ctm[4], x * ctm[1] + y * ctm[3] + ctm[5]]);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      images.push({ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) });
    }
  });
  return { lines: lines.map((l) => squash(l.text)), images };
}

/** ค่าในแผงแก้ไข Visit: แถวบริการ (หัวคอลัมน์ → ค่า) + สิทธิตามลำดับ */
async function editVisitValues(page: Page): Promise<{ row: Locator; heads: string[]; cols: Record<string, string>; coverages: { row: Locator; text: string }[] }> {
  const main = page.getByRole('main');
  const row = main.getByRole('row').filter({ hasText: /Walk-in/ }).filter({ hasText: /อายุรกรรม/ }).first();
  await expect(row, 'แผงแก้ไข Visit ต้องมีแถว Walk-in ของคลินิกอายุรกรรม').toBeVisible({ timeout: 60_000 });
  const table = row.locator('xpath=ancestor::table[1]');
  const heads = (await table.locator('thead th').allInnerTexts()).map(squash);
  const cells = (await row.locator('td').allInnerTexts()).map(squash);
  const cols = Object.fromEntries(heads.map((h, i) => [h, cells[i] ?? '']));
  const covRows = main.getByRole('row').filter({ hasText: /[A-Z]\d{2,3} - [^\d]/ }); // textContent ไม่มีตัวคั่น ("1H03 - สิทธิ UC") — ห้ามใช้ \b
  const coverages: { row: Locator; text: string }[] = [];
  for (let i = 0; i < (await covRows.count()); i++) {
    const r = covRows.nth(i);
    const m = (await r.innerText()).match(/[A-Z]\d{2,3} - [^\t\n]+/);
    if (m) coverages.push({ row: r, text: squash(m[0]) });
  }
  return { row, heads, cols, coverages };
}
/** เซลล์ของคอลัมน์ในแถวบริการ (กรอบเฉพาะเซลล์ ไม่ใช่ทั้งแถว — ผลตรวจหลักฐาน 11 ธ.ค. 2026) */
const cellOf = (v: { row: Locator; heads: string[] }, name: RegExp): Locator => v.row.locator('td').nth(Math.max(0, v.heads.findIndex((h) => name.test(h))));
/** เซลล์ชื่อสิทธิในแถวสิทธิ */
const coverageCell = (row: Locator): Locator => row.locator('td').filter({ hasText: /[A-Z]\d{2,3} - / }).first();
/**
 * เปิดแผง "แก้ไข Visit" ของ VN — SBH Dev 11 ธ.ค. 2026 (index-Dpb16ZRg.js) อ่าน VN จาก `vn=` (หลังสร้าง Visit แอปตั้ง actions=editVisit&vn=<VN>)
 * `editVN=` อย่างเดียวขึ้น "กรุณาระบุเลข VN ที่ถูกต้องเพื่อแก้ไข Visit" → ใส่ทั้งสองแบบ (helper openEditVisit ของ station-reg ยังใช้ editVN)
 */
async function openEditVisit(page: Page, hn: string, vn: string) {
  await page.goto(`/cortex/next/patients/${hn}?actions=editVisit&vn=${vn}&editVN=${vn}`);
  await expect(page.getByRole('main').getByText(/^รายการเข้ารับบริการ/), `เปิดแผงแก้ไข Visit ${vn} ไม่ขึ้น`).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(4_000);
}
const colOf = (cols: Record<string, string>, name: RegExp) => Object.entries(cols).find(([h]) => name.test(h))?.[1] ?? '';

test.describe('SBH-2360 ใบนำทาง: แบบฟอร์ม SBH (ปุ่มพิมพ์ใบนำทางในแผงแก้ไข Visit)', () => {
  test.describe.configure({ mode: 'serial' });

  /** ลงทะเบียน AUTO + Visit Walk-in คลินิกอายุรกรรมโรคทั่วไป (+ สิทธิ UC ลำดับ 1) (+ ลงตารางแพทย์) */
  async function prepare(page: Page, run: ReturnType<typeof makeRunner>, key: 'A' | 'B' | 'C', withUc: boolean, schedule: boolean): Promise<Patient> {
    const resumed = loadStore()[key];
    if (resumed) {
      run.note(`ผู้ป่วย ${key}`, `ผู้ป่วยเดิม HN ${resumed.hn} · ${resumed.vn} · EN ${resumed.en}${resumed.doctor ? ` · ${resumed.doctor} ${resumed.slot}` : ''}`);
      return resumed;
    }
    const person: NewPatient = newTestPatient(`Slip2360${key}`);
    let p: Patient | undefined;
    const ok = await run.soft(`Pre-condition ผู้ป่วย ${key}: ลงทะเบียน + Visit Walk-in${withUc ? ' + สิทธิ 2 แถว' : ' สิทธิแถวเดียว'}${schedule ? ' + ลงตารางแพทย์' : ''}`, async () => {
      const { hn } = await registerRegPatient(page, '', `SBH-2360 ${key}`, { person });
      await openNewVisitPanel(page);
      await page.waitForTimeout(3_000);
      const row = await pickClinic(page, CLINIC_SEARCH, OPD.clinic);
      if (withUc) await addCoverageFirst(page, COVERAGE_MAIN);
      await markEvidence(expected(row));
      await snapEvidence(page, `ผู้ป่วย ${key} ก่อนกดสร้าง Visit`);
      const created = graphqlMutation(page, 'CreateVisit', 60_000);
      await page.getByRole('main').getByRole('button', { name: 'สร้าง', exact: true }).click();
      const res = await created;
      await expectOk(res, 'เปิด Visit');
      const body = (await res.json()) as { data?: { createVisit?: { visit?: { vn: string; encounters?: { en: string }[] } | null; attendanceResult?: { vn: string; attendances: { en: string }[] } | null } }; errors?: { message: string }[] };
      const v = body.data?.createVisit;
      const vn = v?.visit?.vn ?? v?.attendanceResult?.vn;
      const en = v?.visit?.encounters?.[0]?.en ?? v?.attendanceResult?.attendances?.[0]?.en;
      if (!vn || !en) throw new Error(`เปิด Visit ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`);
      recordMockPatient(`SBH-2360 ผู้ป่วย ${key}`, person, { hn, vn, en }, 'Walk-in อายุรกรรมโรคทั่วไป · ทิ้ง Visit (ผู้ใช้เลือก)');
      p = { key, hn, vn, en, name: `${person.firstName} ${person.familyName}` };
      saveStore(key, p);
      if (schedule) {
        const s = await scheduleWalkInRequest(page, hn);
        p = { ...p, doctor: s.doctor, slot: s.slot };
        saveStore(key, p);
      }
      run.note(`ผู้ป่วย ${key}`, `${p.name} · HN ${hn} · ${vn} · EN ${en}${p.doctor ? ` · ลงตาราง ${p.doctor} ${p.slot}` : ''}`);
    });
    if (!ok || !p) throw new Error(`เตรียมผู้ป่วย ${key} ไม่สำเร็จ — ดูขั้น Pre-condition`);
    return p;
  }

  /** แผงแก้ไข Visit → กดปุ่ม "พิมพ์ใบนำทาง" → เอกสารที่ได้ (ไฟล์ทั้งหมดจาก API ใบนำทาง / บัตรคิว) */
  async function pressSlipButton(page: Page, docs: ReturnType<typeof captureGeneratedDocs>, p: Patient): Promise<{ button: Locator; slips: Slip[]; other: string[] }> {
    const button = page.getByRole('main').getByRole('button', { name: /พิมพ์ใบนำทาง|พิมพ์คิวทั้งหมด/ }).first();
    await expect(button, 'แผงแก้ไข Visit ต้องมีปุ่มพิมพ์').toBeVisible({ timeout: 30_000 });
    await expect(button).toBeEnabled({ timeout: 30_000 });
    await markEvidence(clicked(button, `ปุ่ม "${squash(await button.innerText())}"`));
    await snapEvidence(page, `ผู้ป่วย ${p.key} ก่อนกดปุ่มพิมพ์`);
    const since = Date.now();
    await button.click();
    await docs.next(SLIP_API, since, 30_000).catch(() => undefined);
    await page.waitForTimeout(1_000);
    const got = docs.docs.filter((d) => d.at >= since && SLIP_API.test(d.api));
    const slips: Slip[] = [];
    const other: string[] = [];
    for (const d of got) {
      if (d.error) other.push(`${d.api} → ${d.error}`);
      for (const f of d.files) {
        if (!/\.pdf$/i.test(f.name) && f.data.subarray(0, 4).toString() !== '%PDF') { other.push(`${d.api} → ${f.name}`); continue; }
        const text = squash((await pdfPages(f.data)).join(' '));
        if (/ใบนำทาง/.test(text)) slips.push({ doc: d, file: f.name, pdf: f.data, text, lines: (await pdfLinesAndImages(f.data)).lines });
        else other.push(`${d.api} → ${f.name}: ${text.slice(0, 80)}`);
      }
    }
    return { button, slips, other };
  }

  /** เปิดใบนำทางบนจอ แล้วตีกรอบบรรทัดที่ Expected พูดถึง (ไม่มีป้ายบนกรอบ — คำอธิบายอยู่หัวภาพ) */
  async function showSlip(page: Page, slip: Slip, caption: string, marks: [RegExp | undefined, string][]): Promise<Locator> {
    await clearEvidenceMarks(page);
    await hidePdf(page);
    const overlay = await showPdf(page, slip.pdf, caption, 1, { fit: 'height' });
    const items: [Locator | undefined, string][] = [];
    for (const [re, label] of marks) items.push([re ? await pdfLineAt(overlay, re) : undefined, label]);
    await markPdf(overlay, items);
    return overlay;
  }

  /** ข้อสังเกต: ใบนำทางแบบ visit-slip (ช่องตาม AC) ของ Visit เดียวกันจาก API — ไม่ใช่ผล TC */
  async function observeVisitSlip(page: Page, run: ReturnType<typeof makeRunner>, auth: () => string, p: Patient) {
    await run.soft(`ข้อสังเกต ผู้ป่วย ${p.key}: ใบนำทางแบบ visit-slip (POST /visits/${p.vn}/visit-slip/print · flag ปิด ปุ่มไม่ใช้แบบนี้)`, async () => {
      await startClip(page, `OBS-${p.key}`);
      const res = await page.request.post(`/cortex-api/visits/${p.vn}/visit-slip/print`, { headers: { authorization: auth() } });
      expect(res.ok(), `visit-slip/print ตอบ ${res.status()}`).toBe(true);
      const files = unzipFiles(await res.body());
      const pdf = files.find((f) => /\.pdf$/i.test(f.name));
      if (!pdf) throw new Error(`visit-slip/print ไม่มีไฟล์ PDF (${files.map((f) => f.name).join(', ')})`);
      fs.writeFileSync(test.info().outputPath(`visit-slip-${p.key}.pdf`), pdf.data);
      const lines = (await pdfLinesAndImages(pdf.data)).lines;
      const text = squash(lines.join(' '));
      run.note(`ข้อสังเกต ใบ visit-slip ผู้ป่วย ${p.key}`, text.slice(0, 600));
      await clearEvidenceMarks(page);
      const overlay = await showPdf(page, pdf.data, `ข้อสังเกต: ใบนำทางแบบ visit-slip ของ ${p.vn} (ไม่ใช่ใบที่ปุ่มพิมพ์)`, 1, { fit: 'height' });
      await markPdf(overlay, [
        [await pdfLineAt(overlay, /โรงพยาบาล/), `หัวเอกสาร "${lines.find((l) => /โรงพยาบาล/.test(l)) ?? '-'}"`],
        [await pdfLineAt(overlay, /หน่วยบริการ/), `หน่วยบริการ "${lines.find((l) => /หน่วยบริการ/.test(l))?.split(':')[1]?.trim() ?? '-'}"`],
      ]);
      await holdForClip(page, 2_000);
    });
    await hidePdf(page);
  }

  test(`ผู้ป่วย A: แพทย์ + เวลานัด + สิทธิ 2 แถว → ปุ่มพิมพ์ใบนำทาง (${SYSTEM})`, meta(['001', '002', '003', '004', '005', '006', '007', '008', '009']), async ({ page }) => {
    test.setTimeout(900_000);
    const run = makeRunner(page);
    const auth = trackAuthorization(page);
    await capturePrintJobs(page); // ตอบแทน print agent (localhost:8081) — ไม่ให้แจ้งเตือนพิมพ์ไม่สำเร็จขึ้นในคลิป
    const docs = captureGeneratedDocs(page);
    const p = await prepare(page, run, 'A', true, true);

    let slip: Slip | undefined;
    let values: Awaited<ReturnType<typeof editVisitValues>> | undefined;
    let buttonText = '';
    let otherDocs: string[] = [];
    await run.soft(`${TC('001')} ปุ่มพิมพ์ในแผงแก้ไข Visit แสดง "พิมพ์ใบนำทาง" กดแล้วได้ใบนำทาง`, async () => {
      await openEditVisit(page, p.hn, p.vn);
      await startClip(page, 'TC-001');
      values = await editVisitValues(page);
      run.note('แผงแก้ไข Visit ผู้ป่วย A', `${JSON.stringify(values.cols)} · สิทธิ ${values.coverages.map((c) => c.text).join(' / ')}`);
      const r = await pressSlipButton(page, docs, p);
      buttonText = squash(await r.button.innerText());
      slip = r.slips[0];
      otherDocs = r.other;
      run.note('เอกสารจากปุ่ม (A)', `${r.slips.map((s) => `${s.doc.api} ${s.file}`).join(' · ') || 'ไม่มีใบนำทาง'}${r.other.length ? ` · อื่นๆ: ${r.other.join(' · ')}` : ''}`);
      await markEvidence(expected(r.button, `ข้อความปุ่ม "${buttonText}"`));
      await snapEvidence(page, 'ปุ่มพิมพ์ใบนำทาง');
      expect(buttonText, 'ข้อความปุ่ม').toBe('พิมพ์ใบนำทาง');
      expect(slip, `กดปุ่มแล้วต้องได้ใบนำทาง · จริง: ${r.other.join(' · ') || 'ไม่มีเอกสาร'}`).toBeTruthy();
      await showSlip(page, slip!, `TC-001 ใบนำทางจากปุ่ม "${buttonText}" (${slip!.doc.api.split('/cortex-api')[1]})`, [[/ใบนำทาง/, 'ชื่อเอกสาร "ใบนำทาง"']]);
      await holdForClip(page, 1_500);
    });
    if (!slip) {
      run.note('หยุด TC-002–009', `ไม่ได้ใบนำทางจากปุ่ม (${otherDocs.join(' · ') || 'ไม่มีเอกสาร'}) — ตรวจช่องบนใบไม่ได้`);
      run.finish();
      return;
    }
    const s = slip;
    const v = values!;

    await run.soft(`${TC('002')} หัวใบนำทางแสดง "โรงพยาบาลสระบุรี"`, async () => {
      await startClip(page, 'TC-002');
      const head = s.lines.find((l) => /โรงพยาบาล/.test(l)) ?? '';
      await showSlip(page, s, 'TC-002 หัวใบนำทาง', [[/โรงพยาบาล/, `หัวเอกสาร "${head || 'ไม่มี'}"`]]);
      await holdForClip(page, 1_500);
      expect(head, 'หัวเอกสาร · จริง: ' + (head || 'ไม่มีบรรทัดโรงพยาบาล')).toContain('โรงพยาบาลสระบุรี');
      expect(s.text).not.toContain('นเรศวร');
    });

    await run.soft(`${TC('003')} หัวใบนำทางแสดงโลโก้โรงพยาบาลสระบุรี`, async () => {
      await startClip(page, 'TC-003');
      const { images } = await pdfLinesAndImages(s.pdf);
      run.note('รูปบนใบนำทาง (A)', images.map((b) => `x${b.x.toFixed(0)} y${b.y.toFixed(0)} ${b.width.toFixed(0)}×${b.height.toFixed(0)}`).join(' · ') || 'ไม่มีรูป');
      const logo = images.filter((b) => b.width > 20 && b.height > 20).sort((a, b) => a.y - b.y)[0];
      await clearEvidenceMarks(page);
      const overlay = await showPdf(page, s.pdf, 'TC-003 โลโก้หัวใบนำทาง', 1, { fit: 'height' });
      const box = logo ? await pdfBox(overlay, logo, 'logo', 3) : undefined;
      await markPdf(overlay, [[box, 'โลโก้หัวเอกสาร (โรงพยาบาลสระบุรี)'], [await pdfLineAt(overlay, /โรงพยาบาล/), 'ชื่อโรงพยาบาลใต้โลโก้']]);
      await holdForClip(page, 2_000);
      expect(logo, 'หัวใบนำทางต้องมีรูปโลโก้').toBeTruthy();
      expect(s.text, 'โลโก้คู่กับชื่อโรงพยาบาลสระบุรี (ไม่ใช่ ม.นเรศวร)').not.toContain('นเรศวร');
    });

    const clinicCol = colOf(v.cols, /คลินิก|ประเภทบริการ/);
    await run.soft(`${TC('004')} หน่วยบริการบนใบนำทางตรงกับคลินิกที่เปิด Visit`, async () => {
      await startClip(page, 'TC-004');
      const unit = slipField(s, /^หนวยบรการ$/);
      const shortUnit = slipField(s, /^หนวย$/);
      const dept = slipField(s, /^แผนก$/);
      const shown = unit.found ? unit.value : '';
      run.note('หน่วยบริการ (A)', `คลินิกในแผง "${clinicCol}" · ใบ: หน่วยบริการ "${unit.found ? unit.value : 'ไม่มีช่อง'}" · หน่วย "${shortUnit.value || '-'}" · แผนก "${dept.value || '-'}"`);
      const locCol = colOf(v.cols, /^Location$/);
      await hidePdf(page);
      await clearEvidenceMarks(page);
      const table = await showCompareTable(page, 'TC-004 หน่วยบริการ: แผงแก้ไข Visit เทียบใบนำทาง', ['แผงแก้ไข Visit', 'ใบนำทาง'], [
        { label: 'คลินิก ↔ ช่อง "หน่วยบริการ"', values: [clinicCol || '-', unit.found ? unit.value : 'ไม่มีช่อง'], same: unit.found && !BLANK.test(unit.value) },
        { label: 'Location ↔ บรรทัด "หน่วย"', values: [locCol || '-', shortUnit.found ? shortUnit.value : 'ไม่มี'], same: shortUnit.found && squash(shortUnit.value) === squash(locCol) },
      ], { side: 'left' });
      await markEvidence(expected(table, 'ใบนำทางมีช่องหน่วยบริการ = คลินิกที่เปิด Visit'));
      await snapEvidence(page, 'TC-004 ตารางเทียบหน่วยบริการ');
      await hideCompareTable(page);
      await showSlip(page, s, `TC-004 หน่วยบริการบนใบนำทาง${unit.found ? '' : ' — ไม่มีช่อง "หน่วยบริการ"'}`, [
        [unit.found ? /หน่วยบริการ/ : /^หน่วย\s*:/, unit.found ? `หน่วยบริการ "${unit.value}"` : `ช่องหน่วยบริการ = "${clinicCol}" · จริง: ไม่มีช่อง มี หน่วย "${shortUnit.value}"`],
        [/^แผนก/, `แผนก "${dept.value || '-'}"`],
      ]);
      await holdForClip(page, 1_500);
      expect(unit.found, `ใบนำทางต้องมีช่อง "หน่วยบริการ" · จริง: ไม่มีช่องนี้ (มี หน่วย : ${shortUnit.value || '-'} · แผนก : ${dept.value || '-'})`).toBe(true);
      expect(shown, 'หน่วยบริการต้องไม่ว่าง').not.toMatch(BLANK);
    });

    await run.soft(`${TC('005')} สถานที่บนใบนำทางเป็นห้องตรวจของคลินิก ไม่เป็นค่าว่าง`, async () => {
      await startClip(page, 'TC-005');
      const place = slipField(s, /^สถานท$/);
      run.note('สถานที่ (A)', place.found ? `"${place.value}"` : 'ใบนำทางไม่มีช่องสถานที่');
      const locCol = colOf(v.cols, /^Location$/);
      const shortUnit = slipField(s, /^หนวย$/);
      await hidePdf(page);
      await clearEvidenceMarks(page);
      const table = await showCompareTable(page, 'TC-005 สถานที่: แผงแก้ไข Visit เทียบใบนำทาง', ['แผงแก้ไข Visit', 'ใบนำทาง'], [
        { label: 'Location ↔ ช่อง "สถานที่"', values: [locCol || '-', place.found ? place.value : 'ไม่มีช่อง'], same: place.found && !BLANK.test(place.value) },
        { label: 'Location ↔ บรรทัด "หน่วย"', values: [locCol || '-', shortUnit.found ? shortUnit.value : 'ไม่มี'], same: shortUnit.found && squash(shortUnit.value) === squash(locCol) },
      ], { side: 'left' });
      await markEvidence(expected(table, 'ใบนำทางมีช่องสถานที่ = ห้องตรวจของคลินิก'));
      await snapEvidence(page, 'TC-005 ตารางเทียบสถานที่');
      await hideCompareTable(page);
      await showSlip(page, s, `TC-005 สถานที่บนใบนำทาง${place.found ? '' : ' — ไม่มีช่อง "สถานที่" บนใบ'}`, place.found ? [[/สถานที่/, `สถานที่ "${place.value}"`]] : [
        [/^หน่วย\s*:/, `สถานที่ = ห้องตรวจ · จริง: ไม่มีช่อง (มี หน่วย "${shortUnit.value}")`],
        [/^แผนก/, `แผนก "${slipField(s, /^แผนก$/).value || '-'}"`],
      ]);
      await holdForClip(page, 1_500);
      expect(place.found, 'ใบนำทางต้องมีช่อง "สถานที่" · จริง: ไม่มีช่องนี้').toBe(true);
      expect(place.value, 'สถานที่ต้องไม่ว่าง').not.toMatch(BLANK);
    });

    const timeCol = colOf(v.cols, /เวลา/);
    await run.soft(`${TC('006')} เวลานัดหมายบนใบนำทางตรงกับคอลัมน์เวลานัด`, async () => {
      await startClip(page, 'TC-006');
      const t = slipField(s, /^เวลานดหมาย$/);
      run.note('เวลานัดหมาย (A)', `แผง "${timeCol}" · ใบ "${t.found ? t.value : 'ไม่มีช่อง'}"`);
      await hidePdf(page);
      await clearEvidenceMarks(page);
      await markEvidence(expected(cellOf(v, /เวลา/), `เวลานัด "${timeCol || '-'}"`));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-006 เวลานัดในแผงแก้ไข Visit');
      await showSlip(page, s, 'TC-006 เวลานัดหมายบนใบนำทาง', [[/เวลานัดหมาย/, timeKey(t.value) === timeKey(timeCol) ? `เวลานัดหมาย "${t.value}" = คอลัมน์เวลานัด` : `เวลานัดหมาย = "${timeCol || '-'}" · จริง: "${t.value || '-'}"`]]);
      await holdForClip(page, 1_500);
      expect(t.found, 'ใบนำทางต้องมีช่องเวลานัดหมาย').toBe(true);
      expect(timeKey(timeCol), 'แผงแก้ไข Visit ต้องมีเวลานัด (ลงตารางแล้ว)').not.toBe('');
      expect(timeKey(t.value), `เวลานัดหมาย · จริง: "${t.value}" แผง "${timeCol}"`).toBe(timeKey(timeCol));
    });

    const doctorCol = colOf(v.cols, /แพทย์/);
    await run.soft(`${TC('007')} แพทย์บนใบนำทางตรงกับคอลัมน์แพทย์`, async () => {
      await startClip(page, 'TC-007');
      const d = slipField(s, /^แพทย$/);
      run.note('แพทย์ (A)', `แผง "${doctorCol}" · ใบ "${d.found ? d.value : 'ไม่มีช่อง'}" · ลงตาราง "${p.doctor ?? '-'}"`);
      await hidePdf(page);
      await clearEvidenceMarks(page);
      await markEvidence(expected(cellOf(v, /แพทย์/), `แพทย์ "${doctorCol || '-'}"`));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-007 แพทย์ในแผงแก้ไข Visit');
      await showSlip(page, s, 'TC-007 แพทย์บนใบนำทาง', [[/^แพทย์/, squash(d.value) === squash(doctorCol) ? `แพทย์ "${d.value}" = คอลัมน์แพทย์` : `แพทย์ = "${doctorCol || '-'}" · จริง: "${d.value || '-'}"`]]);
      await holdForClip(page, 1_500);
      expect(d.found, 'ใบนำทางต้องมีช่องแพทย์').toBe(true);
      expect(doctorCol, 'แผงแก้ไข Visit ต้องมีแพทย์ (ลงตารางแล้ว)').not.toMatch(BLANK);
      expect(squash(d.value), `แพทย์ · จริง: "${d.value}" แผง "${doctorCol}"`).toBe(squash(doctorCol));
    });

    const cov1 = v.coverages[0]?.text ?? '';
    const cov2 = v.coverages[1]?.text ?? '';
    await run.soft(`${TC('008')} สิทธิหลักบนใบนำทางเป็น "รหัส - ชื่อสิทธิ" ของสิทธิแถวที่ 1`, async () => {
      await startClip(page, 'TC-008');
      const main = slipField(s, /^สทธหลก$/);
      const any = slipField(s, /^สทธ$/);
      run.note('สิทธิหลัก (A)', `แผงแถว 1 "${cov1}" · ใบ สิทธิหลัก "${main.found ? main.value : 'ไม่มีช่อง'}" · สิทธิ "${any.value || '-'}"`);
      await hidePdf(page);
      await clearEvidenceMarks(page);
      if (v.coverages[0]) await markEvidence(expected(coverageCell(v.coverages[0].row), `สิทธิแถวที่ 1 "${cov1}"`));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-008 สิทธิแถวที่ 1 ในแผงแก้ไข Visit');
      await showSlip(page, s, `TC-008 สิทธิหลักบนใบนำทาง${main.found ? '' : ' — ใบมีแค่ช่อง "สิทธิ"'}`, [[main.found ? /สิทธิหลัก/ : /^สิทธิ/, main.found ? `สิทธิหลัก "${main.value}"` : `สิทธิหลัก = "${cov1}" · จริง: ไม่มีช่อง มีแค่ สิทธิ "${any.value}"`]]);
      await holdForClip(page, 1_500);
      expect(cov1, 'แผงแก้ไข Visit ต้องมีสิทธิแถวที่ 1').not.toBe('');
      expect(main.found, `ใบนำทางต้องมีช่อง "สิทธิหลัก" · จริง: มีแค่ "สิทธิ : ${any.value || '-'}"`).toBe(true);
      expect(squash(main.value), `สิทธิหลัก · จริง: "${main.value}"`).toBe(cov1);
    });

    await run.soft(`${TC('009')} สิทธิรองบนใบนำทางเป็น "รหัส - ชื่อสิทธิ" ของสิทธิแถวที่ 2`, async () => {
      await startClip(page, 'TC-009');
      const sub = slipField(s, /^สทธรอง$/);
      run.note('สิทธิรอง (A)', `แผงแถว 2 "${cov2}" · ใบ "${sub.found ? sub.value : 'ไม่มีช่อง'}"`);
      await hidePdf(page);
      await clearEvidenceMarks(page);
      if (v.coverages[1]) await markEvidence(expected(coverageCell(v.coverages[1].row), `สิทธิแถวที่ 2 "${cov2}"`));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-009 สิทธิแถวที่ 2 ในแผงแก้ไข Visit');
      await showSlip(page, s, `TC-009 สิทธิรองบนใบนำทาง${sub.found ? '' : ' — ไม่มีช่อง "สิทธิรอง" บนใบ'}`, [[sub.found ? /สิทธิรอง/ : /^สิทธิ/, sub.found ? `สิทธิรอง "${sub.value}"` : `สิทธิรอง = "${cov2}" · จริง: ไม่มีช่อง มีแค่ สิทธิ "${slipField(s, /^สทธ$/).value}"`]]);
      await holdForClip(page, 1_500);
      expect(cov2, 'แผงแก้ไข Visit ต้องมีสิทธิแถวที่ 2').not.toBe('');
      expect(sub.found, 'ใบนำทางต้องมีช่อง "สิทธิรอง" · จริง: ไม่มีช่องนี้').toBe(true);
      expect(squash(sub.value), `สิทธิรอง · จริง: "${sub.value}"`).toBe(cov2);
    });

    await hidePdf(page);
    await observeVisitSlip(page, run, auth, p);
    run.finish();
  });

  test(`ผู้ป่วย B: ไม่มีแพทย์ / เวลานัด + สิทธิแถวเดียว → ปุ่มพิมพ์ใบนำทาง (${SYSTEM})`, meta(['010', '011', '012']), async ({ page }) => {
    test.setTimeout(600_000);
    const run = makeRunner(page);
    const auth = trackAuthorization(page);
    await capturePrintJobs(page);
    const docs = captureGeneratedDocs(page);
    const p = await prepare(page, run, 'B', false, false);

    await openEditVisit(page, p.hn, p.vn);
    const v = await editVisitValues(page);
    run.note('แผงแก้ไข Visit ผู้ป่วย B', `${JSON.stringify(v.cols)} · สิทธิ ${v.coverages.map((c) => c.text).join(' / ')}`);
    let slip: Slip | undefined;
    const timeCol = colOf(v.cols, /เวลา/);
    await run.soft(`${TC('010')} เวลานัดหมายบนใบนำทางว่าง เมื่อ Visit ไม่มีเวลานัด`, async () => {
      await startClip(page, 'TC-010');
      await markEvidence(expected(cellOf(v, /เวลา/), `เวลานัด "${timeCol || '-'}"`));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-010 แผงแก้ไข Visit ไม่มีเวลานัด');
      const r = await pressSlipButton(page, docs, p);
      slip = r.slips[0];
      run.note('เอกสารจากปุ่ม (B)', `${r.slips.map((x) => `${x.doc.api} ${x.file}`).join(' · ') || 'ไม่มีใบนำทาง'}${r.other.length ? ` · อื่นๆ: ${r.other.join(' · ')}` : ''}`);
      expect(slip, `กดปุ่มแล้วต้องได้ใบนำทาง · จริง: ${r.other.join(' · ') || 'ไม่มีเอกสาร'}`).toBeTruthy();
      const t = slipField(slip!, /^เวลานดหมาย$/);
      run.note('เวลานัดหมาย (B)', `แผง "${timeCol}" · ใบ "${t.found ? t.value : 'ไม่มีช่อง'}"`);
      await showSlip(page, slip!, 'TC-010 เวลานัดหมายบนใบนำทาง (Visit ไม่มีเวลานัด)', [[/เวลานัดหมาย/, `เวลานัดหมาย "${t.value || 'ว่าง'}"`]]);
      await holdForClip(page, 1_500);
      expect(timeKey(timeCol), 'แผงแก้ไข Visit ต้องไม่มีเวลานัด').toBe('');
      expect(t.found, 'ใบนำทางต้องมีช่องเวลานัดหมาย').toBe(true);
      expect(t.value, `เวลานัดหมายต้องว่าง · จริง: "${t.value}"`).toMatch(BLANK);
    });
    if (!slip) {
      run.finish();
      return;
    }
    const s = slip;
    const doctorCol = colOf(v.cols, /แพทย์/);
    await run.soft(`${TC('011')} แพทย์บนใบนำทางว่าง เมื่อ Visit ไม่ได้ระบุแพทย์`, async () => {
      await startClip(page, 'TC-011');
      const d = slipField(s, /^แพทย$/);
      run.note('แพทย์ (B)', `แผง "${doctorCol}" · ใบ "${d.found ? d.value : 'ไม่มีช่อง'}"`);
      await hidePdf(page);
      await clearEvidenceMarks(page);
      await markEvidence(expected(cellOf(v, /แพทย์/), `แพทย์ "${doctorCol || '-'}"`));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-011 แผงแก้ไข Visit ไม่มีแพทย์');
      await showSlip(page, s, 'TC-011 แพทย์บนใบนำทาง (Visit ไม่มีแพทย์)', [[/^แพทย์/, `แพทย์ "${d.value || 'ว่าง'}"`]]);
      await holdForClip(page, 1_500);
      expect(doctorCol, 'แผงแก้ไข Visit ต้องไม่มีแพทย์').toMatch(BLANK);
      expect(d.found, 'ใบนำทางต้องมีช่องแพทย์').toBe(true);
      expect(d.value, `แพทย์ต้องว่าง · จริง: "${d.value}"`).toMatch(BLANK);
    });

    const cov1 = v.coverages[0]?.text ?? '';
    await run.soft(`${TC('012')} สิทธิรองบนใบนำทางว่าง เมื่อ Visit มีสิทธิหลักอย่างเดียว`, async () => {
      await startClip(page, 'TC-012');
      const sub = slipField(s, /^สทธรอง$/);
      const main = slipField(s, /^สทธหลก$/);
      const any = slipField(s, /^สทธ$/);
      run.note('สิทธิ (B)', `แผง ${v.coverages.length} แถว "${cov1}" · ใบ สิทธิหลัก "${main.found ? main.value : 'ไม่มีช่อง'}" · สิทธิรอง "${sub.found ? sub.value : 'ไม่มีช่อง'}" · สิทธิ "${any.value || '-'}"`);
      await hidePdf(page);
      await clearEvidenceMarks(page);
      if (v.coverages[0]) await markEvidence(expected(coverageCell(v.coverages[0].row), `สิทธิแถวเดียว "${cov1}"`));
      await holdForClip(page, 1_500);
      await snapEvidence(page, 'TC-012 แผงแก้ไข Visit สิทธิแถวเดียว');
      await showSlip(page, s, `TC-012 สิทธิบนใบนำทาง (สิทธิแถวเดียว)${sub.found ? '' : ' — ไม่มีช่อง "สิทธิรอง" บนใบ'}`, [
        [sub.found ? /สิทธิรอง/ : undefined, `สิทธิรอง "${sub.value || 'ว่าง'}"`],
        [main.found ? /สิทธิหลัก/ : /^สิทธิ/, main.found ? `สิทธิหลัก "${main.value}"` : `สิทธิ "${any.value}"`],
      ]);
      await holdForClip(page, 1_500);
      expect(v.coverages.length, 'Visit ต้องมีสิทธิแถวเดียว').toBe(1);
      expect(sub.found, 'ใบนำทางต้องมีช่อง "สิทธิรอง" (ปล่อยว่าง) · จริง: ไม่มีช่องนี้').toBe(true);
      expect(sub.value, `สิทธิรองต้องว่าง · จริง: "${sub.value}"`).toMatch(BLANK);
      expect(squash(main.found ? main.value : any.value), 'สิทธิหลักยังแสดงถูกต้อง').toBe(cov1);
    });

    await hidePdf(page);
    await observeVisitSlip(page, run, auth, p);
    run.finish();
  });
  // ───────── ชุดหน้าจำหน่าย (TC-013–021) ─────────
  /** ส่งคำสั่งทุกแถวในตะกร้าจนเป็น "ส่งแล้ว" (แบบฟอร์ม Imaging ขึ้นมา = บันทึกให้แล้วส่งใหม่) — คืน error ของ SignOPDOrders */
  /** แถวในตะกร้าของ Order — SBH Dev 11 ธ.ค. 2026 ตัวเลือก / แถวแสดงชื่อรายการ ไม่มี [รหัส] → จับด้วยรหัสหรือชื่อ */
  const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const orderPattern = (o: { code: string; name: string }) => new RegExp(`\\[${o.code}\\]|${esc(o.name)}`);
  const orderRow = (page: Page, o: { code: string; name: string }) => page.getByRole('main').getByRole('row').filter({ hasText: orderPattern(o) }).first();
  /** ค้นรหัส → เลือกตัวเลือกที่มีรหัสหรือชื่อ → เพิ่มลงตะกร้า (UpsertOpdOrder) */
  async function addOrderByName(page: Page, o: { code: string; name: string; room?: RegExp }) {
    const main = page.getByRole('main');
    const box = main.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).first();
    await box.click({ timeout: 60_000 });
    await box.fill('');
    await page.keyboard.type(o.code, { delay: 30 });
    const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
    // ไม่รู้ชื่อรายการ (name ว่าง) → ใช้ตัวเลือกแรกของผลค้นรหัส แล้วจำชื่อไว้จับแถวในตะกร้า
    // ตัวเลือก Imaging มี [รหัส] — กรองด้วยรหัสกันตัวเลือกค้างจากการค้นครั้งก่อน
    const option = opts.filter({ hasText: o.name ? orderPattern(o) : o.code }).first();
    await expect(option, `ค้นหา ${o.code} ต้องเจอ ${o.name || 'รายการ'}`).toBeVisible({ timeout: 30_000 });
    if (!o.name) o.name = squash((await option.innerText()).split('\n')[0]).replace(/^\[[^\]]+\]\s*/, '');
    await option.click();
    const add = main.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
    await expect(add).toBeEnabled({ timeout: 30_000 });
    await page.waitForTimeout(4_000);
    // Activity: เลือกห้องปลายทาง (เช่น ห้องทำแผล) ถ้าฟอร์มมีช่องห้อง / สถานที่
    if (o.room) {
      const roomSel = main.locator('.ant-form-item').filter({ hasText: /สถานที่|ห้อง|ส่งไป|จุดบริการ/ }).filter({ visible: true }).locator('.ant-select').first();
      if (await roomSel.isVisible().catch(() => false)) {
        const current = squash(await roomSel.innerText().catch(() => ''));
        if (!o.room.test(current)) {
          await roomSel.click();
          const ropt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: o.room }).first();
          if (await ropt.isVisible({ timeout: 10_000 }).catch(() => false)) await ropt.click();
          else await page.keyboard.press('Escape');
        }
        console.log(`    ห้องของ ${o.code}: "${current}" → "${squash(await roomSel.innerText().catch(() => ''))}"`);
      } else console.log(`    ${o.code}: ไม่มีช่องเลือกห้องในฟอร์ม`);
    }
    // SBH Dev 11 ธ.ค. 2026: X-ray Routine ขึ้น "XR ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้ เปลี่ยนความเร่งด่วนก่อนสั่ง" (กดเพิ่มลงตะกร้าแล้วไม่บันทึก)
    // → ลองความเร่งด่วนตัวอื่นทีละตัวจนคำเตือนหาย
    const closed = main.getByText(/ไม่เปิดให้สั่งตรวจวันนี้/).filter({ visible: true }).first();
    if (await closed.isVisible().catch(() => false)) {
      const priority = main.locator('.ant-form-item').filter({ hasText: 'ความเร่งด่วน' }).filter({ visible: true }).last().locator('.ant-select').first();
      const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
      await priority.click();
      await expect(opts.first()).toBeVisible({ timeout: 10_000 });
      const names = (await opts.allInnerTexts()).map((t) => t.trim()).filter((t) => t && !/^Routine$/i.test(t));
      await page.keyboard.press('Escape');
      let chosen = '';
      for (const name of names) {
        await priority.click();
        await opts.filter({ hasText: new RegExp(`^${esc(name)}$`) }).first().click();
        await page.waitForTimeout(2_000);
        if (!(await closed.isVisible().catch(() => false))) { chosen = name; break; }
      }
      if (!chosen) throw new Error(`${o.code}: เปลี่ยนความเร่งด่วนทุกตัว (${names.join(', ')}) แล้วยังสั่งวันนี้ไม่ได้ — "${squash(await closed.innerText().catch(() => ''))}"`);
      test.info().annotations.push({ type: `ความเร่งด่วน ${o.code}`, description: `Routine สั่งวันนี้ไม่ได้ → ใช้ ${chosen}` });
      console.log(`    ความเร่งด่วน ${o.code}: Routine สั่งวันนี้ไม่ได้ → ใช้ ${chosen}`);
    }
    await markEvidence(filled(box), expected(add));
    await snapEvidence(page, `ก่อนกด — เพิ่ม ${o.code} ${o.name}`);
    const upserted = graphqlMutation(page, 'UpsertOpdOrder', 40_000);
    await add.click();
    const body = (await (await upserted).json()) as { errors?: { message: string }[] };
    if (body.errors?.length) throw new Error(`เพิ่ม ${o.code} ไม่สำเร็จ: ${body.errors.map((e) => e.message).join(' · ').slice(0, 300)}`);
    await expect(orderRow(page, o), `${o.name} ต้องขึ้นในตะกร้า`).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(2_000);
  }
  async function signAll(page: Page, orders: { code: string; name: string }[]): Promise<string[]> {
    const main = page.getByRole('main');
    const codes = orders;
    const sent = async (o: { code: string; name: string }) => /status-dot-sent/.test((await orderRow(page, o).locator('[class*="status-dot"]').first().getAttribute('class').catch(() => '')) ?? '');
    const errors: string[] = [];
    for (let i = 0; i < 6; i++) {
      let all = true;
      for (const c of codes) if (!(await sent(c))) all = false;
      if (all) return errors;
      const form = page.getByRole('dialog').filter({ visible: true }).filter({ hasText: 'แบบฟอร์ม Imaging' }).first();
      if (await form.isVisible().catch(() => false)) {
        await form.getByRole('button', { name: /บันทึก/ }).click();
        await page.waitForTimeout(4_000);
        continue;
      }
      const signed = graphqlMutation(page, 'SignOPDOrders', 60_000).catch(() => undefined);
      await page.mouse.move(400, 600);
      await main.getByRole('button', { name: /ส่งคำสั่ง/ }).first().click();
      const res = await Promise.race([signed, form.waitFor({ timeout: 60_000 }).then(() => undefined).catch(() => undefined)]);
      if (res) {
        const body = (await res.json().catch(() => ({}))) as { errors?: { message: string }[] };
        for (const e of body.errors ?? []) errors.push(e.message);
      }
      await page.waitForTimeout(4_000);
    }
    for (const c of codes) expect(await sent(c), `${c.code} ต้องส่งคำสั่งแล้ว${errors.length ? ` (${errors.join(' · ')})` : ''}`).toBe(true);
    return errors;
  }

  interface DischargeSlip extends Slip { unit: string; location: string; orders: string }

  test(`ผู้ป่วย ${DC_KEY} หน้าจำหน่าย: ${DC_KEY === 'C' ? 'Lab + Activity' : 'Lab + X-ray'} → ใบนำทางไปจุดบริการอื่น (${SYSTEM})`, meta(DC_KEY === 'C' ? ['014', '015', '016', '017', '018', '019', '020', '021'] : ['013', '014', '015', '016', '017', '018', '019', '020', '021']), async ({ page, browser }: { page: Page; browser: Browser }) => {
    test.setTimeout(1_800_000);
    const run = makeRunner(page);
    await capturePrintJobs(page);
    const first = DC_KEY === 'C' ? await prepare(page, run, 'C', true, true) : loadStore().A;
    if (!first) throw new Error(`ไม่มีผู้ป่วย ${DC_KEY} ใน .cache — รันด้วย SBH2360_RESUME=1 (ผู้ใช้เลือกใช้ผู้ป่วย ${DC_KEY} เดิม ไม่สร้างรายใหม่)`);
    let p: Patient = first;
    const save = (patch: Partial<Patient>) => { p = { ...p, ...patch }; saveStore(DC_KEY, p); };
    run.note(`ผู้ป่วย ${DC_KEY}`, `HN ${p.hn} · ${p.vn} · EN ${p.en} · ${p.doctor ?? '-'} ${p.slot ?? ''}`);

    // ค่าที่ใบนำทางต้องตรง: แพทย์ / เวลานัด / สิทธิ จากแผงแก้ไข Visit (อ่านก่อนจำหน่าย)
    const visit = { doctor: p.doctor ?? '', time: p.slot ?? '', cov1: '', cov2: '', unitCol: '' };
    await run.soft(`Pre-condition ผู้ป่วย ${DC_KEY}: ค่าใน Visit (แพทย์ / เวลานัด / สิทธิ) จากแผงแก้ไข Visit`, async () => {
      await openEditVisit(page, p.hn, p.vn);
      const v = await editVisitValues(page);
      visit.doctor = colOf(v.cols, /แพทย์/) || visit.doctor;
      visit.time = colOf(v.cols, /เวลา/) || visit.time;
      visit.cov1 = v.coverages[0]?.text ?? '';
      visit.cov2 = v.coverages[1]?.text ?? '';
      run.note(`ค่าใน Visit (${DC_KEY})`, `${JSON.stringify(v.cols)} · สิทธิ ${v.coverages.map((c) => c.text).join(' / ')}`);
    });

    if (!p.ordered) {
      const ok = await run.soft(`Pre-condition ผู้ป่วย ${DC_KEY}: เช็คอิน + แพทย์สั่ง ${DC_LAB.code} (Lab) + ${DC_ACT ? `${DC_ACT.code} (Activity)` : `${XRAY.code} (X-ray)`} → ส่งคำสั่ง → ตรวจเสร็จ`, async () => {
        if (!p.checkedIn) {
          run.note(`เช็คอิน (${DC_KEY})`, await checkInOpdVisit(page, { hn: p.hn, vn: p.vn, en: p.en } as Parameters<typeof checkInOpdVisit>[1]));
          save({ checkedIn: true });
        }
        // SBH Dev 11 ธ.ค. 2026: EMR layout "SBH Clinic (default)" ไม่มีแท็บ OPD Note (gotoEmr รอไม่ขึ้น) — มีแท็บ คำสั่งการรักษา ด้านบน
        const main = page.getByRole('main');
        await page.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&preset=opdV2`, { waitUntil: 'domcontentloaded' });
        await expect(main.getByText(`VN ${p.vn}`, { exact: true }).first(), 'เปิด EMR ต้องเห็นแถบ Visit').toBeVisible({ timeout: 120_000 });
        await page.waitForTimeout(4_000);
        const orderTab = main.locator('.dv-tab, [role="tab"]').filter({ hasText: /^คำสั่งการรักษา$/ }).first();
        if (await orderTab.isVisible().catch(() => false)) await orderTab.click();
        else await rightMenu(page, 'คำสั่งการรักษา');
        await expect(main.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).first()).toBeVisible({ timeout: 60_000 });
        // SBH Dev 11 ธ.ค. 2026: XR ปิดสั่งวันนี้ทุกความเร่งด่วน → ผู้ใช้เลือก "Lab + Imaging อื่นแทน" (X-ray ตัวแรก → US → CT · ใส่ข้อสังเกตในผล)
        const lab = { ...DC_LAB };
        if (!(await orderRow(page, lab).isVisible({ timeout: 5_000 }).catch(() => false))) await addOrderByName(page, lab);
        let imaging = p.imaging;
        if (SKIP_IMAGING) run.note(`Imaging (${DC_KEY})`, 'ไม่สั่ง — SBH Dev ปิดสั่ง Imaging วันนี้ (XR / US / CT) ผู้ใช้สั่งข้าม → ส่วน X-ray ทดสอบไม่ได้');
        else if (!imaging ||!(await orderRow(page, imaging).isVisible({ timeout: 5_000 }).catch(() => false))) {
          const tried: string[] = [];
          for (const code of IMAGING_CANDIDATES) {
            const o = { code, name: code === XRAY.code ? XRAY.short : '' };
            try {
              await addOrderByName(page, o);
              imaging = o;
              save({ imaging: o });
              break;
            } catch (e) {
              tried.push(`${code}${o.name ? ` ${o.name}` : ''}: ${String((e as Error).message).split('\n')[0].slice(0, 120)}`);
            }
          }
          run.note(`Imaging ที่ลองสั่ง (${DC_KEY})`, `${tried.join(' || ') || '-'}${imaging ? ` → ใช้ ${imaging.code} ${imaging.name}` : ''}`);
          if (!imaging) throw new Error(`สั่ง Imaging วันนี้ไม่ได้ทุกตัว: ${tried.join(' · ')}`);
        }
        if (DC_ACT && !(await orderRow(page, DC_ACT).isVisible({ timeout: 5_000 }).catch(() => false))) await addOrderByName(page, DC_ACT);
        const orders = [lab, ...(imaging && !SKIP_IMAGING ? [imaging] : []), ...(DC_ACT ? [DC_ACT] : [])];
        const errors = await signAll(page, orders);
        if (errors.length) run.note(`ส่งคำสั่ง (${DC_KEY})`, errors.join(' · '));
        await markEvidence(...orders.map((o) => expected(orderRow(page, o))));
        await snapEvidence(page, `ผู้ป่วย ${DC_KEY} — คำสั่ง ${orders.map((o) => o.code).join(' + ')} ส่งแล้ว`);
        await setVisitStatus(page, 'พร้อมตรวจ');
        await setVisitStatus(page, 'ตรวจเสร็จ');
        save({ ordered: true });
      });
      if (!ok) {
        run.finish();
        return;
      }
    }

    // ── บัญชี Nurse: จำหน่าย → หน้า Discharge ──
    const nurse = await openRoleWindow(browser, 'Nurse');
    const nurseAuth = trackAuthorization(nurse);
    const closeNurse = async () => { await finishVideo(nurse).catch(() => undefined); await nurse.context().close().catch(() => undefined); };
    await capturePrintJobs(nurse); // ตอบแทน print agent — ไม่ให้แจ้งเตือนพิมพ์ไม่สำเร็จ
    const docs = captureGeneratedDocs(nurse);
    const nmain = nurse.getByRole('main');
    const ready = await run.soft(`Pre-condition ผู้ป่วย ${DC_KEY}: พยาบาลจำหน่าย (รายการผู้ป่วยนอก ช่องหลังตรวจ) → หน้า Discharge`, async () => {
      if (!p.discharged) {
        await selectOpdUnit(nurse, OPD.unit, 'หลังตรวจ');
        const row = await opdListRow(nurse, p.hn, { anyDoctor: true });
        const button = row.getByRole('button', { name: 'จำหน่าย', exact: true });
        await expect(button, `แถวผู้ป่วย ${DC_KEY} ต้องมีปุ่มจำหน่าย (บัญชี Nurse)`).toBeEnabled({ timeout: 30_000 });
        await markEvidence(clicked(button));
        await snapEvidence(nurse, `ก่อนกด — จำหน่าย (ผู้ป่วย ${DC_KEY})`);
        const done = graphqlMutation(nurse, 'DischargeEncounterStatus', 60_000);
        await button.click();
        const body = (await (await done).json()) as { data?: { dischargeEncounterStatus?: { accepted?: boolean } }; errors?: { message: string }[] };
        expect(body.data?.dischargeEncounterStatus?.accepted, `จำหน่ายไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ')}`).toBe(true);
        save({ discharged: true });
      } else {
        await nurse.goto(`/cortex/next/patients/${p.hn}?en=${p.en}&vn=${p.vn}&fromApp=opd&actions=dischargeForm&preset=opdDischargedV2`, { waitUntil: 'domcontentloaded' });
      }
      await nurse.waitForURL(/actions=dischargeForm/, { timeout: 90_000 });
      await expect(nmain.getByText('การจัดการหลังตรวจ', { exact: true }).first()).toBeVisible({ timeout: 90_000 });
      await nurse.waitForTimeout(5_000);
    });
    if (!ready) {
      await closeNurse();
      run.finish();
      return;
    }

    // ภาพตอนพังของ TC-013–021 ต้องเป็นหน้าต่าง Nurse (ผลตรวจหลักฐาน 11 ธ.ค. 2026 — ภาพ Error ของหน้าต่างหลักไม่มีกรอบ)
    const nrun = makeRunner(nurse);
    const section = nurse.locator('section[aria-label="ใบนำทางไปจุดบริการอื่น"]');
    const slips: DischargeSlip[] = [];
    await nrun.soft(`${TC('013')} หน้าจำหน่ายแสดงจุดบริการ Lab และ X-ray พร้อมปุ่มพิมพ์ใบนำทาง กดแล้วได้ใบนำทาง`, async () => {
      await startClip(nurse, 'TC-013');
      const api = await nurse.request.get(`/cortex-api/visits/${p.vn}/visit-slip/destinations`, { headers: { authorization: nurseAuth() } }).catch(() => undefined);
      run.note(`API destinations (${DC_KEY})`, api ? `${api.status()} ${(await api.text()).slice(0, 600)}` : 'เรียกไม่ได้');
      const shown = await section.waitFor({ timeout: 30_000 }).then(() => true, () => false);
      if (!shown) {
        const heading = nmain.getByText('การจัดการหลังตรวจ', { exact: true }).first();
        await heading.scrollIntoViewIfNeeded();
        const other = nmain.getByRole('button', { name: /ใบนำทาง/ });
        run.note(`หน้าจำหน่าย (${DC_KEY})`, `ไม่มีส่วน "ใบนำทางไปจุดบริการอื่น" · ปุ่มที่มีคำว่าใบนำทาง ${await other.count()} ปุ่ม`);
        await markEvidence(expected(heading, 'การจัดการหลังตรวจ — ต้องมีส่วนใบนำทางไปจุดบริการอื่น (Lab / X-ray) · จริง: ไม่มี'));
        await holdForClip(nurse, 2_000);
        await snapEvidence(nurse, 'TC-013 หน้าจำหน่ายไม่มีส่วนใบนำทาง');
        throw new Error('หน้าจำหน่ายไม่มีส่วน "ใบนำทางไปจุดบริการอื่น"');
      }
      await section.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await nurse.waitForTimeout(1_000);
      const rows = section.locator('[class*="visit-slip-destination-row"]');
      const info = await rows.evaluateAll((els) =>
        els.map((r) => {
          const texts = [...r.querySelectorAll('[class*="destination-details"] > *')].map((e) => (e.textContent ?? '').trim());
          return { unit: texts[0] ?? '', location: texts[1] ?? '', orders: texts[2] ?? '', text: (r.textContent ?? '').replace(/\s+/g, ' ').trim() };
        }),
      );
      run.note(`ส่วนใบนำทาง (${DC_KEY})`, info.map((r) => `${r.unit} · ${r.location} · ${r.orders}`).join(' || ') || squash(await section.innerText()).slice(0, 300));
      const all = section.getByRole('button', { name: /พิมพ์ใบนำทาง/ }).first();
      // ป้ายบนภาพที่จะลง Fail ต้องบอกสิ่งที่เห็นจริง (Actual) ไม่ใช่ Expected (ผลตรวจหลักฐาน 11 ธ.ค. 2026)
      const incomplete = info.filter((r) => !r.unit || /ไม่ครบ/.test(r.text));
      const allDisabled = (await all.count()) ? await all.isDisabled().catch(() => false) : true;
      const rowsLabel = incomplete.length
        ? incomplete.map((r) => `แถว ${r.orders.split(' ')[0]} ไม่มีจุดบริการ / สถานที่ — "ข้อมูลปลายทางไม่ครบ"`).join(' · ')
        : `จุดบริการ ${info.length} แถว: ${info.map((r) => r.unit).join(' / ')}`;
      const allLabel = allDisabled ? 'ปุ่มรวม "พิมพ์ใบนำทาง" ถูกปิด (disabled)' : `ปุ่ม "${squash(await all.innerText())}" กดได้`;
      const mk = incomplete.length ? actualMark : expected;
      await markEvidence(mk(section, rowsLabel), ...(await all.count() ? [(allDisabled ? actualMark : expected)(all, allLabel)] : []));
      await holdForClip(nurse, 1_500);
      await snapEvidence(nurse, 'TC-013 ส่วนใบนำทางไปจุดบริการอื่น');
      for (let i = 0; i < info.length; i++) {
        const row = rows.nth(i);
        // ปุ่มท้ายแถว "ลากเพื่อจัดลำดับการพิมพ์" (ที่จับลาก ⋮⋮) ไม่ใช่ปุ่มพิมพ์ — SBH Dev 11 ธ.ค. 2026
        const button = row.locator('button[aria-label="พิมพ์"]').or(row.getByRole('button', { name: /^พิมพ์/ })).first();
        if (!(await button.count())) {
          const handles = await row.getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || (e.textContent ?? '').trim()));
          run.note(`แถว ${i + 1}`, `${info[i].orders} ไม่มีปุ่มพิมพ์ · ปุ่มในแถว: ${handles.join(', ') || '-'}`);
          await markEvidence(actualMark(row, `แถว ${info[i].orders} ไม่มีปุ่มพิมพ์ (มีแค่ที่จับลาก ⋮⋮)`));
          await holdForClip(nurse, 2_000);
          await snapEvidence(nurse, `TC-013 แถว ${info[i].orders} ไม่มีปุ่มพิมพ์`);
          continue;
        }
        const disabled = await button.isDisabled().catch(() => false);
        run.note(`ปุ่มพิมพ์แถว ${i + 1}`, `${info[i].unit || info[i].orders} · ${disabled ? 'ปิดอยู่ (disabled)' : 'กดได้'} · ปุ่มรวม ${await all.isDisabled().catch(() => false) ? 'ปิดอยู่' : 'กดได้'} · แถว "${info[i].text}"`);
        if (disabled) {
          await markEvidence(expected(row, `แถว ${info[i].orders}: ${/ไม่ครบ/.test(info[i].text) ? 'ข้อมูลปลายทางไม่ครบ' : ''} ไม่มีจุดบริการ / สถานที่ · ปุ่มพิมพ์ปิด`));
          await holdForClip(nurse, 2_000);
          await snapEvidence(nurse, `TC-013 แถว ${info[i].orders} พิมพ์ไม่ได้`);
          continue;
        }
        const buttonName = squash((await button.getAttribute('aria-label').catch(() => '')) || (await button.getAttribute('title').catch(() => '')) || (await button.innerText().catch(() => '')) || 'ปุ่มท้ายแถว');
        run.note(`ปุ่มท้ายแถว ${i + 1}`, `ชื่อปุ่ม "${buttonName}" · html ${(await button.evaluate((el) => el.outerHTML).catch(() => '')).slice(0, 200)}`);
        await markEvidence(clicked(button, `กด: ปุ่มพิมพ์ประจำแถว "${buttonName}" (${info[i].orders})`));
        await snapEvidence(nurse, `ก่อนกด — ปุ่มพิมพ์ประจำแถว ${info[i].orders}`);
        const since = Date.now();
        await button.click();
        const doc = await docs.next(/\/visit-slip\/print$|\/navigation-slips\/print$/, since, 10_000).catch(() => undefined);
        if (!doc) {
          await markEvidence(actualMark(row, `กดปุ่มพิมพ์ประจำแถวแล้วไม่ได้ใบนำทาง (ไม่มีคำขอพิมพ์) — "ข้อมูลปลายทางไม่ครบ"`));
          await holdForClip(nurse, 2_000);
          await snapEvidence(nurse, `หลังกด — แถว ${info[i].orders} ไม่ได้ใบนำทาง`);
        }
        run.note(`พิมพ์แถว ${i + 1} (${info[i].unit})`, doc ? `${doc.api} ${doc.status} · ${doc.request.slice(0, 200)} · ${doc.files.map((f) => f.name).join(', ')}${doc.error ? ` · ${doc.error}` : ''}` : 'ไม่มีเอกสารจาก API');
        for (const f of doc?.files ?? []) {
          if (f.data.subarray(0, 4).toString() !== '%PDF') continue;
          const text = squash((await pdfPages(f.data)).join(' '));
          slips.push({ doc: doc!, file: f.name, pdf: f.data, text, lines: (await pdfLinesAndImages(f.data)).lines, unit: info[i].unit, location: info[i].location, orders: info[i].orders });
          fs.writeFileSync(test.info().outputPath(`discharge-slip-${slips.length}.pdf`), f.data);
        }
        await nurse.waitForTimeout(1_500);
      }
      run.note(`ใบนำทางที่ได้ (${DC_KEY})`, slips.map((s) => `${s.unit}: ${s.text.slice(0, 300)}`).join(' || ') || 'ไม่มี');
      if (slips[0]) {
        await showSlip(nurse, slips[0], `TC-013 ใบนำทางจากหน้าจำหน่าย — แถว ${slips[0].unit}`, [[/ใบนำทาง/, 'ชื่อเอกสาร "ใบนำทาง"']]);
        await holdForClip(nurse, 1_500);
        await snapEvidence(nurse, 'TC-013 ใบนำทางที่พิมพ์');
        await hidePdf(nurse);
      }
      const labRow = info.find((r) => /glucose|lab|ปฏิบัติการ|เจาะเลือด/i.test(`${r.unit} ${r.location} ${r.orders}`));
      expect(labRow, 'ส่วนใบนำทางต้องมีแถวของ Lab').toBeTruthy();
      expect(labRow!.unit, `แถว Lab ต้องแสดงจุดบริการ · จริง: ไม่มีจุดบริการ / สถานที่ ("${labRow!.text}")`).not.toBe('');
      // XR ปิดบน SBH Dev → อาจเป็น Imaging ตัวแทน (US / CT — ผู้ใช้เลือก 11 ธ.ค. 2026)
      if (SKIP_IMAGING) run.note('TC-013 X-ray', 'ไม่สามารถทดสอบได้ — SBH Dev ปิดสั่ง Imaging วันนี้ (ผู้ใช้สั่งข้าม)');
      else expect(info.some((r) => /x-?ray|รังสี|chest|ultra|อัลตร้า|\bUS\b|\bCT\b|imaging/i.test(`${r.unit} ${r.location} ${r.orders}`)), `ต้องมีจุดบริการ Imaging (${p.imaging?.name ?? 'X-ray'})`).toBe(true);
      expect(await all.count(), 'ต้องมีปุ่มรวม "พิมพ์ใบนำทาง"').toBeGreaterThan(0);
      expect(await all.isDisabled(), 'ปุ่มรวม "พิมพ์ใบนำทาง" ต้องกดได้ · จริง: ปิดอยู่').toBe(false);
      expect(slips.length, 'กดพิมพ์แล้วต้องได้ใบนำทาง').toBeGreaterThan(0);
    });
    if (!slips.length) {
      run.note('หยุด TC-014–021', 'ไม่ได้ใบนำทางจากหน้าจำหน่าย — ตรวจช่องบนใบไม่ได้');
      await closeNurse();
      run.finish();
      nrun.finish();
      return;
    }

    /** TC ตรวจช่องบนใบ: ตารางเทียบทุกใบ (คาด · บนใบ) แล้วเปิดใบทีละใบตีกรอบบรรทัดที่ตรวจ */
    const fieldTc = async (n: string, title: string, check: (s: DischargeSlip) => { want: string; got: string; ok: boolean; mark: RegExp | undefined; label: string }) => {
      await nrun.soft(`${TC(n)} ${title}`, async () => {
        await startClip(nurse, `TC-${n}`);
        const results = slips.map((s) => ({ s, r: check(s) }));
        run.note(`TC-${n}`, results.map(({ s, r }) => `${s.unit}: คาด "${r.want}" · ใบ "${r.got}"`).join(' || '));
        await hidePdf(nurse);
        await clearEvidenceMarks(nurse);
        const table = await showCompareTable(nurse, `TC-${n} ${title}`, ['คาด', 'บนใบนำทาง'], results.map(({ s, r }) => ({ label: `ใบ ${s.unit}`, values: [r.want || '-', r.got || '(ไม่มี)'], same: r.ok })), { side: 'left' });
        await markEvidence(expected(table, title));
        await holdForClip(nurse, 1_500);
        await snapEvidence(nurse, `TC-${n} ตารางเทียบ`);
        await hideCompareTable(nurse);
        for (const { s, r } of results) {
          await showSlip(nurse, s, `TC-${n} ใบนำทาง ${s.unit}`, [[r.mark, r.label]]);
          await holdForClip(nurse, 1_500);
          await snapEvidence(nurse, `TC-${n} ใบ ${s.unit}`);
        }
        await hidePdf(nurse);
        const bad = results.filter(({ r }) => !r.ok);
        expect(bad.map(({ s, r }) => `ใบ ${s.unit}: คาด "${r.want}" · จริง "${r.got || 'ไม่มีช่อง'}"`), title).toEqual([]);
      });
    };
    const field = (s: DischargeSlip, label: RegExp) => slipField(s, label);

    await fieldTc('014', 'หัวใบนำทางแสดงชื่อโรงพยาบาลสระบุรี', (s) => {
      const head = s.lines.find((l) => /โรงพยาบาล/.test(l)) ?? '';
      return { want: 'โรงพยาบาลสระบุรี', got: head, ok: head.includes('โรงพยาบาลสระบุรี') && !s.text.includes('นเรศวร'), mark: /โรงพยาบาล/, label: `หัวเอกสาร "${head || 'ไม่มี'}"` };
    });

    await nrun.soft(`${TC('015')} หัวใบนำทางแสดงโลโก้โรงพยาบาลสระบุรี`, async () => {
      await startClip(nurse, 'TC-015');
      const found: string[] = [];
      for (const s of slips) {
        const { images } = await pdfLinesAndImages(s.pdf);
        const logo = images.filter((b) => b.width > 20 && b.height > 20).sort((a, b) => a.y - b.y)[0];
        found.push(`${s.unit}: ${logo ? `โลโก้ ${logo.width.toFixed(0)}×${logo.height.toFixed(0)}` : 'ไม่มีรูป'}`);
        await clearEvidenceMarks(nurse);
        const overlay = await showPdf(nurse, s.pdf, `TC-015 โลโก้หัวใบนำทาง ${s.unit}`, 1, { fit: 'height' });
        const box = logo ? await pdfBox(overlay, logo, 'logo', 3) : undefined;
        await markPdf(overlay, [[box, 'โลโก้หัวเอกสาร'], [await pdfLineAt(overlay, /โรงพยาบาล/), `ชื่อโรงพยาบาลใต้โลโก้ "${s.lines.find((l) => /โรงพยาบาล/.test(l)) ?? '-'}"`]]);
        await holdForClip(nurse, 2_000);
        await snapEvidence(nurse, `TC-015 โลโก้ ${s.unit}`);
        expect(logo, `ใบ ${s.unit} หัวใบต้องมีรูปโลโก้`).toBeTruthy();
        expect(s.text, `ใบ ${s.unit} โลโก้คู่กับชื่อโรงพยาบาลสระบุรี (ไม่ใช่ ม.นเรศวร)`).not.toContain('นเรศวร');
      }
      run.note('TC-015', found.join(' || '));
      await hidePdf(nurse);
    });

    await fieldTc('016', 'หน่วยบริการบนใบนำทางตรงกับจุดบริการปลายทางของแถวที่พิมพ์', (s) => {
      const f = field(s, /^หนวยบรการ$/);
      const short = field(s, /^หนวย$/);
      return { want: s.unit, got: f.found ? f.value : `ไม่มีช่อง (หน่วย : ${short.value || '-'})`, ok: f.found && squash(f.value) === squash(s.unit), mark: f.found ? /หน่วยบริการ/ : /^หน่วย\s*:/, label: f.found ? `หน่วยบริการ "${f.value}"` : `หน่วยบริการ = "${s.unit}" · จริง: ไม่มีช่อง` };
    });
    await fieldTc('017', 'สถานที่บนใบนำทางตรงกับสถานที่ของจุดบริการปลายทาง', (s) => {
      const f = field(s, /^สถานท$/);
      return { want: s.location, got: f.found ? f.value : '', ok: f.found && !BLANK.test(f.value) && squash(f.value) === squash(s.location), mark: f.found ? /สถานที่/ : undefined, label: f.found ? `สถานที่ "${f.value}"` : `สถานที่ = "${s.location}" · จริง: ไม่มีช่อง` };
    });
    await fieldTc('018', 'เวลานัดหมายบนใบนำทางตรงกับเวลานัดของ Visit', (s) => {
      const f = field(s, /^เวลานดหมาย$/);
      return { want: visit.time, got: f.found ? f.value || '(ว่าง)' : '', ok: f.found && timeKey(f.value) !== '' && timeKey(f.value) === timeKey(visit.time), mark: f.found ? /เวลานัดหมาย/ : undefined, label: f.found ? `เวลานัดหมาย "${f.value || 'ว่าง'}"` : 'ไม่มีช่องเวลานัดหมาย' };
    });
    await fieldTc('019', 'แพทย์บนใบนำทางตรงกับแพทย์ของ Visit', (s) => {
      const f = field(s, /^แพทย$/);
      return { want: visit.doctor, got: f.found ? f.value || '(ว่าง)' : '', ok: f.found && squash(f.value) === squash(visit.doctor), mark: f.found ? /^แพทย์/ : undefined, label: f.found ? `แพทย์ "${f.value || 'ว่าง'}"` : 'ไม่มีช่องแพทย์' };
    });
    await fieldTc('020', 'สิทธิหลักบนใบนำทางเป็น "รหัส - ชื่อสิทธิ" ของสิทธิแถวที่ 1', (s) => {
      const f = field(s, /^สทธหลก$/);
      const any = field(s, /^สทธ$/);
      return { want: visit.cov1, got: f.found ? f.value : `ไม่มีช่อง (สิทธิ : ${any.value || '-'})`, ok: f.found && squash(f.value) === visit.cov1, mark: f.found ? /สิทธิหลัก/ : /^สิทธิ/, label: f.found ? `สิทธิหลัก "${f.value}"` : `สิทธิหลัก = "${visit.cov1}" · จริง: มีแค่ สิทธิ "${any.value}"` };
    });
    await fieldTc('021', 'สิทธิรองบนใบนำทางเป็น "รหัส - ชื่อสิทธิ" ของสิทธิแถวที่ 2', (s) => {
      const f = field(s, /^สทธรอง$/);
      const any = field(s, /^สทธ$/);
      return { want: visit.cov2, got: f.found ? f.value : `ไม่มีช่อง (สิทธิ : ${any.value || '-'})`, ok: f.found && visit.cov2 !== '' && squash(f.value) === visit.cov2, mark: f.found ? /สิทธิรอง/ : /^สิทธิ/, label: f.found ? `สิทธิรอง "${f.value}"` : `สิทธิรอง = "${visit.cov2}" · จริง: ไม่มีช่อง` };
    });

    await closeNurse();
      run.finish();
      nrun.finish();
  });
});
