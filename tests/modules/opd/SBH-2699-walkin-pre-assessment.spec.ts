import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { selectOpdUnit } from '../../../helpers/functions/opd-activity';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { OPD } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { bannerText, dockTab, nextGroupSave, norm, openWalkIn, type NurVisit } from '../../../mock-data/station-nur';
import { scheduleWalkInRequest, SYSTEM } from '../../../mock-data/uat-er';

// การ์ด SBH-2699 [EMR][Pre-assessment] ปรับ Route การเข้า Pre-assessment form จากหน้า คำขอ Walk-in
// EXE SBH-4777 → HPY SBH-4778 (TC-001–009) · UHP SBH-4779 (TC-010–011) · EDG SBH-4780 (TC-012–013) · TC-001–013 = SBH-4781–4793
// SBH Dev 8 ธ.ค. 2026 (ผู้ใช้ "สร้าง 2 ราย ทิ้ง Visit ไว้") · บัญชี Super_User · คลิป 1 ไฟล์ต่อ TC (R61)
// ผู้ป่วย A = TC-001 / 003–007 / 012 (บันทึก → เปิดซ้ำ → แก้ → ลงตาราง → EMR) · ผู้ป่วย B = TC-013 (แถวอื่น) / 010–011 (ไม่กรอกช่องบังคับ) / 008 (ลงตารางโดยไม่คัดกรอง)
// ลำดับรัน: 001 → 002 → 003 → 004 → 013 → 005 → 006 → 012 → 010 → 011 → 009 → 008 → 007 (ลงตารางท้ายสุด เพราะแถวจะออกจากแท็บคำขอ Walk-in)
// ผู้ป่วยจดที่ .cache/2699/state-<ระบบ>.json — รันซ้ำใช้รายเดิม (ไม่สร้างใหม่) · SBH2699_NEW=1 = สร้างใหม่ · SBH2699_ONLY=PREP = สร้างแล้วหยุด · SBH2699_ONLY=TC001,TC005 = เฉพาะ TC
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-2699-walkin-pre-assessment.spec.ts --headed --grep @SBH-2699 --project=chrome --no-deps --reporter=list --output=<scratchpad>/run-2699

const TC = {
  '001': 'TC-001 (SBH-4781)',
  '002': 'TC-002 (SBH-4782)',
  '003': 'TC-003 (SBH-4783)',
  '004': 'TC-004 (SBH-4784)',
  '005': 'TC-005 (SBH-4785)',
  '006': 'TC-006 (SBH-4786)',
  '007': 'TC-007 (SBH-4787)',
  '008': 'TC-008 (SBH-4788)',
  '009': 'TC-009 (SBH-4789)',
  '010': 'TC-010 (SBH-4790)',
  '011': 'TC-011 (SBH-4791)',
  '012': 'TC-012 (SBH-4792)',
  '013': 'TC-013 (SBH-4793)',
} as const;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const STATE = path.join(__dirname, '..', '..', '..', '.cache', '2699', `state-${SYSTEM}.json`);
const ONLY = (process.env.SBH2699_ONLY ?? '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
const run = (tc: keyof typeof TC) => !ONLY.length || ONLY.includes(`TC${tc}`);

/** ค่าที่กรอกให้ผู้ป่วย A (TC-003) — ค่าแก้ใน TC-006 = PR */
const A_VALUES = { Systolic: '118', Diastolic: '76', PR: '82', RR: '18', Temp: '36.9', SpO2: '98', Weight: '62', Height: '168' };
const A_PR_EDIT = '96';
const A_COMPLAINT = 'ปวดหัว 2 วัน';
const A_ILLNESS = 'ปวดหัวบริเวณขมับ 2 วัน ไม่มีไข้ (SBH-2699 ผู้ป่วย A)';
/** ค่าที่กรอกให้ผู้ป่วย B ใน TC-010 (ไม่เลือก Arrival care needs) — ต่างจาก A ทุกช่อง ใช้แยกว่าข้อมูลของใคร */
const B_VITALS = { Systolic: '131', Diastolic: '85', PR: '91' };
const ARRIVAL = [
  ['arrival', 'walk'],
  ['care_needs', 'no-assistance-needed'],
  ['accompaniment', 'alone'],
] as const;

interface Patient {
  hn: string;
  vn: string;
  en: string;
  name: string;
}

const drawerOf = (page: Page) => page.getByRole('dialog').filter({ hasText: 'แบบคัดกรอง' }).filter({ visible: true }).first();
const walkInTab = (page: Page) => page.getByRole('main').getByRole('tab', { name: /^(คำขอ Walk-in|walk-in-request)/ });
const rowOf = (page: Page, hn: string) => page.getByRole('main').locator('tr.ant-table-row').filter({ hasText: `HN ${hn}` }).first();
const screenButton = (row: Locator) => row.getByRole('button', { name: 'แบบคัดกรอง' });

/** รายการผู้ป่วยนอก (แผนกอายุรกรรม / ก่อนตรวจ) → แท็บคำขอ Walk-in จนเห็นแถวของ HN ที่ให้ */
async function gotoWalkIn(page: Page, hns: string[]) {
  await selectOpdUnit(page, OPD.unit, 'ก่อนตรวจ');
  await page.getByRole('main').getByPlaceholder('ค้นหา HN').waitFor({ timeout: 120_000 });
  await expect(async () => {
    await walkInTab(page).click();
    for (const hn of hns) await expect(rowOf(page, hn)).toBeVisible({ timeout: 10_000 });
  }, `HN ${hns.join(' / ')} ต้องอยู่แท็บคำขอ Walk-in`).toPass({ timeout: 120_000 });
  await page.waitForTimeout(2_000);
}

/** ชื่อกลุ่มแบบฟอร์มอยู่ในช่องเลือก "ชื่อกลุ่มแบบฟอร์ม :" (ค่าใน input ไม่ใช่ข้อความ — SBH Dev 9 ธ.ค.) */
const formGroupBox = (drawer: Locator) => drawer.getByText(/^ชื่อกลุ่มแบบฟอร์ม/).first().locator("xpath=..");
async function formGroupName(drawer: Locator): Promise<string> {
  return drawer.locator("input").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value).find((v) => /Pre-?Assessment/i.test(v)) ?? "");
}

/** ส่วนของฟอร์มที่ช่องนั้นอยู่ (custom element *-general-v*) — ไม่เจอใช้ตัวช่องเอง กันตีกรอบค้างจน timeout (9 ธ.ค.) */
async function sectionOf(field: Locator): Promise<Locator> {
  const sec = field.locator('xpath=ancestor::*[contains(local-name(),"-general")][1]');
  return (await sec.count().catch(() => 0)) ? sec : field;
}

/** สถานะปุ่มคัดกรอง: class (`_pre-assessment-button--<สถานะ>_`) + สีของไอคอน */
async function buttonState(button: Locator): Promise<{ state: string; color: string; green: boolean }> {
  return button.evaluate((el) => {
    const cls = el.className;
    const state = cls.match(/pre-assessment-button--(\w+?)_/)?.[1] ?? '-';
    const target = (el.querySelector('svg, span, i') as HTMLElement | null) ?? (el as HTMLElement);
    const color = getComputedStyle(target).color;
    const bg = getComputedStyle(el as HTMLElement).backgroundColor;
    const rgb = (s: string) => (s.match(/\d+/g) ?? []).map(Number);
    const isGreen = (s: string) => {
      const [r, g, b] = rgb(s);
      return g > 120 && g > r + 40 && g > b + 20;
    };
    return { state, color: `${color} / bg ${bg}`, green: isGreen(color) || isGreen(bg) || /done|complete|success|saved|committed/i.test(state) };
  });
}

/** กดปุ่มคัดกรองของแถว → Drawer แบบคัดกรองโหลดเสร็จ */
async function openForm(page: Page, row: Locator, mark = true): Promise<Locator> {
  const button = screenButton(row);
  if (mark) await markEvidence(clicked(button));
  // SBH Dev 8 ธ.ค. 2026: GET clinical-form-groups ตอบ 503 STATE_UNAVAILABLE → Drawer ขึ้นแถบแดง "โหลดกลุ่มแบบฟอร์มหรือข้อมูลฉบับร่างไม่สำเร็จ" + ปุ่ม โหลดใหม่
  const groups: string[] = [];
  const onRes = async (r: import('@playwright/test').Response) => {
    if (/\/clinical-form-groups\?/.test(r.url())) groups.push(`${r.status()}${r.status() >= 300 ? ` ${(await r.text().catch(() => '')).match(/"errorCode":"(\w+)"/)?.[1] ?? ''}` : ''}`);
  };
  page.on('response', onRes);
  await button.click();
  const drawer = drawerOf(page);
  const ok = drawer.getByText('Vital signs general').first().or(drawer.locator('sbh-general-opd-pre-assessment-v2')).first();
  const failed = drawer.getByText('โหลดกลุ่มแบบฟอร์มหรือข้อมูลฉบับร่างไม่สำเร็จ').first();
  try {
    await expect(ok.or(failed).first(), 'แบบคัดกรองต้องโหลด').toBeVisible({ timeout: 90_000 });
    if (await failed.isVisible().catch(() => false)) {
      // ลองปุ่ม โหลดใหม่ ของระบบ 1 ครั้ง
      await page.waitForTimeout(5_000);
      await drawer.getByRole('button', { name: 'โหลดใหม่' }).click();
      await expect(ok.or(failed).first()).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(3_000);
    }
    if (await failed.isVisible().catch(() => false)) {
      const banner = failed.locator('xpath=ancestor::*[contains(@class,"ant-alert")][1]');
      const header = drawer.getByText(/^EN\s*E\d+/).first();
      await markEvidence(expected(banner.or(failed).first(), `General OPD Pre-Assessment · จริง: โหลดไม่สำเร็จ (${(groups[groups.length - 1] ?? '').split(' ')[0]})`), { target: header.locator('xpath=..') });
      await holdForClip(page, 2_500);
      throw new Error(`แบบคัดกรองโหลดไม่สำเร็จ — GET clinical-form-groups ${groups.join(' / ')} · "${norm(await failed.innerText())}"`);
    }
  } finally {
    page.off('response', onRes);
  }
  await page.waitForTimeout(4_000);
  await clearEvidenceMarks(page);
  return drawer;
}

async function closeForm(page: Page) {
  const drawer = drawerOf(page);
  if (!(await drawer.isVisible().catch(() => false))) return;
  const close = drawer.getByRole('button', { name: /Close|ปิด/ }).first();
  if (await close.isVisible().catch(() => false)) await close.click();
  else await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden({ timeout: 15_000 });
}

/** ค่าที่อ่านได้จากแบบคัดกรอง (ใช้เทียบ) */
async function readForm(drawer: Locator): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [name] of ARRIVAL) out[`Arrival ${name}`] = norm(await drawer.locator(`mb-select[path$="arrival/${name}"]`).first().locator('[role="combobox"]').filter({ visible: true }).first().innerText().catch(() => ''));
  for (const key of Object.keys(A_VALUES)) out[key] = await drawer.locator(`input[placeholder="${key}"]`).filter({ visible: true }).first().inputValue().catch(() => '');
  out['Chief complaint'] = await drawer.locator('textarea[placeholder="สรุปอาการและอื่น ๆ"]').filter({ visible: true }).first().inputValue().catch(() => '');
  out['Present illness'] = await drawer.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').filter({ visible: true }).first().inputValue().catch(() => '');
  return out;
}

async function chooseArrival(page: Page, drawer: Locator): Promise<Record<string, string>> {
  const labels: Record<string, string> = {};
  for (const [name, value] of ARRIVAL) {
    const select = drawer.locator(`mb-select[path$="arrival/${name}"]`).first();
    const label = (await select.locator(`mb-option[value="${value}"]`).first().getAttribute('label')) ?? '';
    labels[`Arrival ${name}`] = label;
    await expect(async () => {
      await select.locator('[role="combobox"]').filter({ visible: true }).first().click({ force: true, timeout: 5_000 });
      await drawer.getByText(label, { exact: true }).filter({ visible: true }).first().click({ timeout: 5_000 });
      await expect(select).toContainText(label, { timeout: 3_000 });
    }, `เลือก ${name} = ${label}`).toPass({ timeout: 60_000 });
  }
  return labels;
}

async function fillVitals(drawer: Locator, values: Record<string, string>) {
  for (const [placeholder, value] of Object.entries(values)) await drawer.locator(`input[placeholder="${placeholder}"]`).filter({ visible: true }).first().fill(value);
}

/** กดบันทึกในแบบคัดกรอง → ผลของ POST …/saves (ไม่ถูกส่ง = undefined) */
async function pressSave(page: Page, drawer: Locator, label: string) {
  const save = drawer.getByRole('button', { name: 'บันทึก', exact: true }).first();
  await save.scrollIntoViewIfNeeded();
  await markEvidence(clicked(save));
  await snapEvidence(page, `ก่อนกด — บันทึก ${label}`);
  const saved = nextGroupSave(page, 40_000);
  await save.click();
  return { res: await saved, save };
}

test.describe('SBH-2699 คัดกรองคำขอ Walk-in ด้วย General OPD Pre-Assessment (EMR ใหม่)', () => {
  test(
    'ผู้ป่วย A / B คำขอ Walk-in: เปิดฟอร์ม · บันทึก · สถานะปุ่ม · เปิดซ้ำ / แก้ไข · ไม่กรอกช่องบังคับ · เมนู ⋮ · ลงตาราง · EMR',
    {
      tag: ['@SBH-2699', ...Array.from({ length: 13 }, (_, i) => `@SBH-${4781 + i}`)],
      annotation: ['SBH-2699', 'SBH-4777', ...Array.from({ length: 13 }, (_, i) => `SBH-${4781 + i}`)].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(1_800_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      let A: Patient = { hn: '', vn: '', en: '', name: '' };
      let B: Patient = { hn: '', vn: '', en: '', name: '' };
      const saved: Record<string, string> = {};
      let aSaved = false;

      await checkStep(page, 'Pre-condition ผู้ป่วย A / B ใหม่ + Visit Walk-in (คำขอ Walk-in · ยังไม่ลงตาราง · ยังไม่คัดกรอง)', async () => {
        if (fs.existsSync(STATE) && !process.env.SBH2699_NEW) {
          ({ A, B } = JSON.parse(fs.readFileSync(STATE, 'utf8')) as { A: Patient; B: Patient });
          note('ผู้ป่วย (ใช้รายเดิม)', `A HN ${A.hn} · ${A.vn} · ${A.en} ‖ B HN ${B.hn} · ${B.vn} · ${B.en}`);
          return;
        }
        await page.goto('/cortex/apps');
        await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
        const make = async (id: string): Promise<Patient> => {
          const v: NurVisit = await openWalkIn(page, auth(), print, id);
          return { hn: v.hn, vn: v.vn, en: v.en, name: `${v.patient.firstName} ${v.patient.familyName}` };
        };
        A = await make('SBH2699A');
        fs.mkdirSync(path.dirname(STATE), { recursive: true });
        fs.writeFileSync(STATE, JSON.stringify({ A, B }, null, 2));
        B = await make('SBH2699B');
        fs.writeFileSync(STATE, JSON.stringify({ A, B }, null, 2));
        note('ผู้ป่วย', `A ${A.name} HN ${A.hn} · ${A.vn} · ${A.en} ‖ B ${B.name} HN ${B.hn} · ${B.vn} · ${B.en} · Walk-in ${OPD.clinic}`);
      });
      if (ONLY.includes('PREP')) return;

      // ── TC-001 ──
      if (run('001')) {
        await gotoWalkIn(page, [A.hn, B.hn]);
        await startClip(page, 'TC-001');
        await soft(`${TC['001']} ปุ่มคัดกรอง (คำขอ Walk-in) เปิด General OPD Pre-Assessment`, async () => {
          const row = rowOf(page, A.hn);
          await markEvidence(expected(walkInTab(page)), clicked(screenButton(row)));
          await snapEvidence(page, 'ก่อนกด — ปุ่มคัดกรอง A');
          const drawer = await openForm(page, row, false);
          const sections = ['Arrival care needs', 'Vital signs', 'Body metric', 'Chief complaint'];
          const text = norm(await drawer.innerText());
          const fname = await formGroupName(drawer);
          const oldForm = (await drawer.locator('sbh-general-opd-pre-assessment-v2').count()) > 0 || /ระดับความเร่งด่วน/.test(text);
          const rows: CompareRow[] = [
            { label: 'ชื่อแบบฟอร์ม', values: ['General OPD Pre-Assessment', fname || 'ไม่พบชื่อ'], same: /General OPD Pre-?Assessment/i.test(fname) },
            ...sections.map((s) => ({ label: `ส่วน ${s}`, values: ['มี', new RegExp(s, 'i').test(text) ? 'มี' : 'ไม่มี'], same: new RegExp(s, 'i').test(text) })),
            { label: 'ฟอร์มเดิม (ระดับความเร่งด่วน (1)–(5))', values: ['ไม่มี', oldForm ? 'มี' : 'ไม่มี'], same: !oldForm },
          ];
          note(`${TC['001']} ส่วนในฟอร์ม`, text.slice(0, 400));
          await showCompareTable(page, `${TC['001']} แบบฟอร์มที่เปิด`, ['Expected', 'หน้าจอ'], rows, { side: 'left', width: '640px' });
          await markEvidence(expected(formGroupBox(drawer), 'General OPD Pre-Assessment'));
          await holdForClip(page, 2_500);
          expect(rows.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
        });
        await hideCompareTable(page);
        await closeForm(page);
      }

      // ── TC-002 ──
      if (run('002')) {
        await gotoWalkIn(page, [A.hn, B.hn]);
        await startClip(page, 'TC-002');
        await soft(`${TC['002']} กดปุ่มคัดกรองแถวที่ 2 → ฟอร์มเป็นของผู้ป่วยแถวนั้น`, async () => {
          const rows = page.getByRole('main').locator('tr.ant-table-row');
          expect(await rows.count(), 'ต้องมีคำขอ Walk-in อย่างน้อย 2 แถว').toBeGreaterThanOrEqual(2);
          const second = rows.nth(1);
          const rowText = norm(await second.innerText());
          const target = [A, B].find((p) => rowText.includes(`HN ${p.hn}`));
          expect(target, `แถวที่ 2 ต้องเป็นผู้ป่วย A หรือ B ของเทส: ${rowText}`).toBeTruthy();
          await markEvidence(expected(second, `แถวที่ 2 · HN ${target!.hn}`), clicked(screenButton(second)));
          await snapEvidence(page, 'ก่อนกด — ปุ่มคัดกรองแถวที่ 2');
          const drawer = await openForm(page, second, false);
          const text = norm(await drawer.innerText());
          const other = target === A ? B : A;
          const cmp: CompareRow[] = [
            { label: 'EN ในแบบฟอร์ม', values: [target!.en, text.includes(target!.en) ? target!.en : 'ไม่พบ'], same: text.includes(target!.en) },
            { label: `HN ของแถวอื่น (${other.hn})`, values: ['ไม่มี', text.includes(other.hn) ? 'มี' : 'ไม่มี'], same: !text.includes(other.hn) },
          ];
          await showCompareTable(page, `${TC['002']} ผู้ป่วยในแบบฟอร์ม`, ['Expected (แถวที่กด)', 'แบบฟอร์ม'], cmp, { side: 'left', width: '640px' });
          const who = drawer.getByText(new RegExp(`EN\\s*${target!.en}`)).first();
          if (await who.isVisible().catch(() => false)) await markEvidence(expected(who.locator('xpath=..'), `ผู้ป่วยแถวที่ 2 · HN ${target!.hn}`));
          await holdForClip(page, 2_500);
          expect(cmp.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
        });
        await hideCompareTable(page);
        await closeForm(page);
      }

      // ── TC-003 ──
      if (run('003')) {
        await gotoWalkIn(page, [A.hn]);
        await startClip(page, 'TC-003');
        await soft(`${TC['003']} บันทึกแบบคัดกรองจากคำขอ Walk-in โดยยังไม่ลงตาราง`, async () => {
          const drawer = await openForm(page, rowOf(page, A.hn));
          Object.assign(saved, await chooseArrival(page, drawer));
          await fillVitals(drawer, A_VALUES);
          Object.assign(saved, A_VALUES);
          await drawer.locator('textarea[placeholder="สรุปอาการและอื่น ๆ"]').filter({ visible: true }).first().fill(A_COMPLAINT);
          await drawer.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').filter({ visible: true }).first().fill(A_ILLNESS);
          saved['Chief complaint'] = A_COMPLAINT;
          saved['Present illness'] = A_ILLNESS;
          await page.waitForTimeout(5_000); // รอเก็บร่างก่อนกดบันทึก
          const sysBox = drawer.locator('input[placeholder="Systolic"]').filter({ visible: true }).first();
          await sysBox.scrollIntoViewIfNeeded();
          await markEvidence(filled(await sectionOf(drawer.locator(`mb-select[path$="arrival/arrival"]`).first())), filled(await sectionOf(sysBox)));
          await snapEvidence(page, 'กรอก Arrival care needs + Vital signs (A)');
          const { res } = await pressSave(page, drawer, 'แบบคัดกรอง A');
          const body = (await res?.text().catch(() => '')) ?? '';
          const alert = drawer.locator('.ant-alert').first();
          await alert.waitFor({ timeout: 20_000 }).catch(() => undefined);
          await page.waitForTimeout(1_500);
          const alerts = (await drawer.locator('.ant-alert').allInnerTexts()).map(norm).join(' / ');
          note(`${TC['003']} ผลบันทึก`, `saves ${res?.status() ?? 'ไม่ถูกส่ง'} ${body.match(/"errorCode":"(\w+)"/)?.[1] ?? ''} · แถบ: ${alerts || '-'}`);
          aSaved = !!res?.ok();
          if (await alert.isVisible().catch(() => false)) await markEvidence(expected(alert, aSaved ? 'บันทึกสำเร็จ' : `บันทึกสำเร็จ · จริง: ${res?.status() ?? 'ไม่ถูกส่ง'}`));
          await snapEvidence(page, 'หลังกด — บันทึกแบบคัดกรอง A');
          expect(res?.status(), 'บันทึกต้องสำเร็จ (POST …/saves 2xx)').toBeLessThan(300);
          await closeForm(page);
          await expect(rowOf(page, A.hn), 'คำขอยังต้องอยู่แท็บคำขอ Walk-in').toBeVisible({ timeout: 20_000 });
          await markEvidence(expected(walkInTab(page)), expected(rowOf(page, A.hn), 'ยังอยู่ในคำขอ Walk-in (ยังไม่ลงตาราง)'));
        });
        await closeForm(page);
      }

      // ── TC-004 ──
      if (run('004')) {
        await startClip(page, 'TC-004');
        await soft(`${TC['004']} ปุ่มคัดกรองเป็นสีเขียวหลังบันทึกสำเร็จ`, async () => {
          await gotoWalkIn(page, [A.hn, B.hn]);
          const a = await buttonState(screenButton(rowOf(page, A.hn)));
          const b = await buttonState(screenButton(rowOf(page, B.hn)));
          note(`${TC['004']} สถานะปุ่ม`, `A: ${a.state} ${a.color} · B (ยังไม่คัดกรอง): ${b.state} ${b.color}`);
          const cmp: CompareRow[] = [
            { label: `ปุ่มคัดกรอง A (HN ${A.hn})`, values: ['สีเขียว (ทำแล้ว)', `${a.green ? 'สีเขียว' : 'ไม่เขียว'} · ${a.state}`], same: a.green },
            { label: `ปุ่มคัดกรอง B (ยังไม่คัดกรอง · เทียบ)`, values: ['-', `${b.green ? 'สีเขียว' : 'ไม่เขียว'} · ${b.state}`], same: true, result: 'ใช้เทียบสี' },
          ];
          await showCompareTable(page, `${TC['004']} สถานะปุ่มคัดกรอง`, ['Expected', 'หน้าจอ'], cmp, { side: 'bottom' });
          await markEvidence(expected(screenButton(rowOf(page, A.hn)), a.green ? 'สีเขียว (ทำแล้ว)' : `สีเขียว · จริง: ${a.state}`), { target: screenButton(rowOf(page, B.hn)) });
          await holdForClip(page, 2_500);
          expect(a.green, `ปุ่มคัดกรอง A ต้องเป็นสีเขียว (จริง ${a.state} · ${a.color})`).toBe(true);
        });
        await hideCompareTable(page);
      }

      // ── TC-013 ──
      if (run('013')) {
        await gotoWalkIn(page, [A.hn, B.hn]);
        await startClip(page, 'TC-013');
        await soft(`${TC['013']} บันทึกคัดกรองของ A ไม่กระทบคำขอแถว B`, async () => {
          const b = await buttonState(screenButton(rowOf(page, B.hn)));
          const a = await buttonState(screenButton(rowOf(page, A.hn)));
          await markEvidence(expected(screenButton(rowOf(page, A.hn)), `A บันทึกแล้ว · ${a.state}`), expected(screenButton(rowOf(page, B.hn)), `B ยังไม่ทำ · ${b.state}`));
          await snapEvidence(page, 'ปุ่มคัดกรองแถว A และแถว B');
          const drawer = await openForm(page, rowOf(page, B.hn));
          const values = await readForm(drawer);
          const text = norm(await drawer.innerText());
          const leaked = Object.entries(A_VALUES).filter(([k, v]) => values[k] === v);
          const cmp: CompareRow[] = [
            { label: `ปุ่มคัดกรอง B (HN ${B.hn})`, values: ['ยังไม่ทำ (ไม่เขียว)', `${b.green ? 'สีเขียว' : 'ไม่เขียว'} · ${b.state}`], same: !b.green },
            { label: 'แบบฟอร์มเป็นของ B (หัวฟอร์มแสดง EN)', values: [`EN ${B.en}`, text.includes(B.en) ? `EN ${B.en}` : 'ไม่พบ'], same: text.includes(B.en) },
            { label: 'Arrival care needs ของ B', values: ['ว่าง', values['Arrival arrival'] || 'ว่าง'], same: !Object.values(saved).includes(values['Arrival arrival']) || !values['Arrival arrival'] },
            ...Object.keys(A_VALUES).map((k) => ({ label: `${k} ของ B`, values: [`ไม่ใช่ค่าของ A (${A_VALUES[k as keyof typeof A_VALUES]})`, values[k] || 'ว่าง'], same: values[k] !== A_VALUES[k as keyof typeof A_VALUES] })),
            { label: 'Chief complaint ของ B', values: ['ไม่มีข้อความของ A', values['Chief complaint'] || 'ว่าง'], same: values['Chief complaint'] !== A_COMPLAINT },
          ];
          await showCompareTable(page, `${TC['013']} แบบฟอร์มแถว B`, ['Expected', 'หน้าจอ'], cmp, { side: 'left', width: '640px' });
          await markEvidence(expected(await sectionOf(drawer.locator('input[placeholder="Systolic"]').filter({ visible: true }).first()), 'B ไม่มีข้อมูลของ A'));
          await holdForClip(page, 2_500);
          expect(leaked.map(([k]) => k), 'แบบฟอร์ม B ต้องไม่มีค่าของ A').toEqual([]);
          expect(cmp.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
        });
        await hideCompareTable(page);
        await closeForm(page);
      }

      // ── TC-005 ──
      if (run('005')) {
        await gotoWalkIn(page, [A.hn]);
        await startClip(page, 'TC-005');
        await soft(`${TC['005']} กดปุ่มคัดกรองซ้ำ แสดงข้อมูลที่บันทึกไว้ครบ`, async () => {
          const expectAll = { ...saved };
          if (!Object.keys(expectAll).length) Object.assign(expectAll, A_VALUES, { 'Chief complaint': A_COMPLAINT, 'Present illness': A_ILLNESS });
          const drawer = await openForm(page, rowOf(page, A.hn));
          const values = await readForm(drawer);
          const cmp: CompareRow[] = Object.entries(expectAll).map(([k, v]) => ({ label: k, values: [v, values[k] || 'ว่าง'], same: k.startsWith('Arrival') ? values[k].includes(v) : values[k] === v }));
          await showCompareTable(page, `${TC['005']} ค่าที่บันทึก (TC-003) vs เปิดซ้ำ`, ['ค่าที่บันทึก', 'แบบฟอร์ม'], cmp, { side: 'left', width: '640px' });
          const sys = drawer.locator('input[placeholder="Systolic"]').filter({ visible: true }).first();
          await sys.scrollIntoViewIfNeeded();
          await markEvidence(expected(await sectionOf(sys), 'ค่าที่บันทึกไว้'));
          await holdForClip(page, 2_500);
          expect(cmp.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
        });
        await hideCompareTable(page);
        await closeForm(page);
      }

      // ── TC-006 ──
      if (run('006')) {
        await gotoWalkIn(page, [A.hn]);
        await startClip(page, 'TC-006');
        await soft(`${TC['006']} แก้ PR แล้วบันทึก · เปิดซ้ำเห็นค่าใหม่ · ปุ่มยังเขียว`, async () => {
          let drawer = await openForm(page, rowOf(page, A.hn));
          const pr = drawer.locator('input[placeholder="PR"]').filter({ visible: true }).first();
          const before = await pr.inputValue();
          await pr.fill(A_PR_EDIT);
          await page.waitForTimeout(5_000);
          await markEvidence(filled(pr, `PR ${before} → ${A_PR_EDIT}`));
          await snapEvidence(page, 'แก้ PR');
          const { res } = await pressSave(page, drawer, 'แก้ PR');
          await page.waitForTimeout(2_000);
          note(`${TC['006']} ผลบันทึกแก้ไข`, `saves ${res?.status() ?? 'ไม่ถูกส่ง'} · แถบ: ${(await drawer.locator('.ant-alert').allInnerTexts()).map(norm).join(' / ') || '-'}`);
          expect(res?.status(), 'บันทึกการแก้ไขต้องสำเร็จ').toBeLessThan(300);
          await closeForm(page);
          const state = await buttonState(screenButton(rowOf(page, A.hn)));
          drawer = await openForm(page, rowOf(page, A.hn), false);
          const after = await drawer.locator('input[placeholder="PR"]').filter({ visible: true }).first().inputValue();
          const cmp: CompareRow[] = [
            { label: 'บันทึกการแก้ไข', values: ['สำเร็จ', `saves ${res?.status() ?? 'ไม่ถูกส่ง'}`], same: !!res?.ok() },
            { label: 'PR เมื่อเปิดซ้ำ', values: [A_PR_EDIT, after || 'ว่าง'], same: after === A_PR_EDIT },
            { label: 'ปุ่มคัดกรองหลังแก้', values: ['สีเขียว', `${state.green ? 'สีเขียว' : 'ไม่เขียว'} · ${state.state}`], same: state.green },
          ];
          await showCompareTable(page, `${TC['006']} แก้ไขแล้วเปิดซ้ำ`, ['Expected', 'หน้าจอ'], cmp, { side: 'left', width: '640px' });
          const pr2 = drawer.locator('input[placeholder="PR"]').filter({ visible: true }).first();
          await pr2.scrollIntoViewIfNeeded();
          await markEvidence(expected(pr2, `PR = ${after}`));
          await holdForClip(page, 2_500);
          if (after === A_PR_EDIT) saved.PR = A_PR_EDIT;
          expect(cmp.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
        });
        await hideCompareTable(page);
        await closeForm(page);
      }

      // ── TC-012 ──
      if (run('012')) {
        await startClip(page, 'TC-012');
        await soft(`${TC['012']} โหลดหน้าใหม่แล้วกดปุ่มคัดกรองซ้ำ ยังเปิดฟอร์ม EMR ใหม่`, async () => {
          await page.goto('/cortex/apps');
          await gotoWalkIn(page, [A.hn]);
          const state = await buttonState(screenButton(rowOf(page, A.hn)));
          await markEvidence(expected(screenButton(rowOf(page, A.hn)), `ปุ่มสีเขียว · ${state.state}`));
          await snapEvidence(page, 'ก่อนกด — ปุ่มคัดกรอง A หลังโหลดหน้าใหม่');
          const drawer = await openForm(page, rowOf(page, A.hn), false);
          const text = norm(await drawer.innerText());
          const fname = await formGroupName(drawer);
          const oldForm = (await drawer.locator('sbh-general-opd-pre-assessment-v2').count()) > 0 || /ระดับความเร่งด่วน/.test(text);
          const cmp: CompareRow[] = [
            { label: 'แบบฟอร์มที่เปิด', values: ['General OPD Pre-Assessment', fname || 'ไม่พบชื่อ'], same: /General OPD Pre-?Assessment/i.test(fname) },
            { label: 'ฟอร์มเดิม (ระดับความเร่งด่วน (1)–(5))', values: ['ไม่แสดง', oldForm ? 'แสดง' : 'ไม่แสดง'], same: !oldForm },
            { label: 'สถานะปุ่มก่อนกด', values: ['สีเขียว', `${state.green ? 'สีเขียว' : 'ไม่เขียว'} · ${state.state}`], same: true, result: 'อ้างอิง (ผลของ TC-004)' },
          ];
          await showCompareTable(page, `${TC['012']} เปิดซ้ำหลังโหลดหน้าใหม่`, ['Expected', 'หน้าจอ'], cmp, { side: 'left', width: '640px' });
          await markEvidence(expected(formGroupBox(drawer), 'ฟอร์ม EMR ใหม่ · ไม่มีระดับความเร่งด่วน'));
          await holdForClip(page, 2_500);
          expect(cmp.slice(0, 2).filter((r) => !r.same).map((r) => r.label)).toEqual([]);
        });
        await hideCompareTable(page);
        await closeForm(page);
      }

      // ── TC-010 ──
      let b010 = '';
      if (run('010')) {
        await gotoWalkIn(page, [B.hn]);
        await startClip(page, 'TC-010');
        await soft(`${TC['010']} ไม่เลือก Arrival care needs แล้วกดบันทึก → บันทึกไม่ได้`, async () => {
          const drawer = await openForm(page, rowOf(page, B.hn));
          await fillVitals(drawer, B_VITALS);
          await page.waitForTimeout(4_000);
          const sys = drawer.locator('input[placeholder="Systolic"]').filter({ visible: true }).first();
          await markEvidence(filled(await sectionOf(sys), 'กรอก V/S · ไม่เลือก Arrival'));
          await snapEvidence(page, 'กรอก V/S ไม่เลือก Arrival care needs');
          const { res } = await pressSave(page, drawer, 'ไม่เลือก Arrival care needs');
          await page.waitForTimeout(3_000);
          const errors = await drawer
            .locator('[class*="error" i], [class*="invalid" i], [aria-invalid="true"], .ant-alert, [role="alert"]')
            .filter({ visible: true })
            .evaluateAll((els) => [...new Set(els.map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean))].slice(0, 8));
          const toasts = (await page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).allInnerTexts()).map(norm);
          b010 = `saves ${res?.status() ?? 'ไม่ถูกส่ง'} · ข้อความในฟอร์ม: ${errors.join(' / ') || '-'} · แจ้งเตือน: ${toasts.join(' / ') || '-'}`;
          note(`${TC['010']} ผล`, b010);
          const arrival = drawer.getByText('Arrival care needs').first();
          await arrival.scrollIntoViewIfNeeded().catch(() => undefined);
          const arrivalMsg = /arrival|กรุณา|ต้องระบุ|required|จำเป็น/i.test(errors.join(' ') + toasts.join(' '));
          const cmp: CompareRow[] = [
            { label: 'บันทึก', values: ['บันทึกไม่ได้', res?.ok() ? `บันทึกได้ (${res.status()})` : `ไม่สำเร็จ (${res?.status() ?? 'ไม่ส่งคำขอ'})`], same: !res?.ok() },
            { label: 'แจ้งช่องบังคับ Arrival care needs', values: ['มีข้อความแจ้ง', [...errors, ...toasts].join(' / ').slice(0, 120) || 'ไม่มีข้อความ'], same: arrivalMsg },
          ];
          await showCompareTable(page, `${TC['010']} ไม่กรอกช่องบังคับ`, ['Expected', 'หน้าจอ'], cmp, { side: 'left', width: '640px' });
          const banner = drawer.getByText(/บันทึกข้อมูลทางคลินิก|กรุณา|ต้องระบุ/).filter({ visible: true }).first();
          await markEvidence(expected(await sectionOf(arrival), 'แจ้งช่องบังคับ Arrival care needs'), ...((await banner.isVisible().catch(() => false)) ? [expected(banner, res?.ok() ? 'บันทึกไม่ได้ · จริง: บันทึกได้' : 'ผลบันทึก')] : []));
          await holdForClip(page, 2_500);
          expect(cmp.filter((r) => !r.same).map((r) => r.label)).toEqual([]);
        });
        await hideCompareTable(page);
      }

      // ── TC-011 ──
      if (run('011')) {
        await startClip(page, 'TC-011');
        await soft(`${TC['011']} บันทึกไม่ผ่าน Form Validation ปุ่มคัดกรองยังไม่เขียว`, async () => {
          await closeForm(page);
          await gotoWalkIn(page, [A.hn, B.hn]);
          const b = await buttonState(screenButton(rowOf(page, B.hn)));
          const a = await buttonState(screenButton(rowOf(page, A.hn)));
          const cmp: CompareRow[] = [
            { label: `ปุ่มคัดกรอง B (HN ${B.hn}) หลังบันทึกไม่ผ่าน`, values: ['ไม่เขียว (ยังไม่ทำ)', `${b.green ? 'สีเขียว' : 'ไม่เขียว'} · ${b.state}`], same: !b.green },
            { label: `ปุ่มคัดกรอง A (บันทึกแล้ว · เทียบ)`, values: ['-', `${a.green ? 'สีเขียว' : 'ไม่เขียว'} · ${a.state}`], same: true, result: 'ใช้เทียบสี' },
          ];
          await showCompareTable(page, `${TC['011']} สถานะปุ่มคัดกรอง`, ['Expected', 'หน้าจอ'], cmp, { side: 'bottom' });
          await markEvidence(expected(screenButton(rowOf(page, B.hn)), b.green ? `ไม่เขียว · จริง: เขียว` : `B ไม่เขียว · ${b.state}`), { target: screenButton(rowOf(page, A.hn)) });
          await holdForClip(page, 2_500);
          expect(b.green, `ปุ่มคัดกรอง B ต้องไม่เป็นสีเขียว (${b.state} · ${b.color})`).toBe(false);
        });
        await hideCompareTable(page);
      }

      // ── TC-009 ──
      if (run('009')) {
        await gotoWalkIn(page, [A.hn, B.hn]);
        await startClip(page, 'TC-009');
        await soft(`${TC['009']} เมนู ⋮ ของแถวคำขอ Walk-in`, async () => {
          const row = rowOf(page, A.hn);
          const more = row.locator('button').last();
          await markEvidence(clicked(more));
          await snapEvidence(page, 'ก่อนกด — เมนู ⋮');
          await more.click();
          const menu = page.locator('.ant-dropdown:not(.ant-dropdown-hidden)').filter({ visible: true }).last();
          await expect(menu).toBeVisible({ timeout: 10_000 });
          await expect(menu.locator('[role="menuitem"], .ant-dropdown-menu-item').first()).toBeVisible({ timeout: 10_000 });
          await page.waitForTimeout(800);
          const items = (await menu.locator('[role="menuitem"], .ant-dropdown-menu-item').allInnerTexts()).map(norm).filter(Boolean);
          note(`${TC['009']} รายการในเมนู ⋮`, items.join(' / '));
          const destructive = items.filter((t) => /ยกเลิก|ลบ/.test(t));
          const cmp: CompareRow[] = [
            { label: 'รายการในเมนู ⋮', values: ['แสดงรายการ', items.join(' / ') || 'ไม่มี'], same: items.length > 0 },
            { label: 'รายการที่กดได้ตาม Step 4 (ไม่ใช่ยกเลิก / ลบ)', values: ['กดแล้วทำงานตามปกติ', items.filter((t) => !destructive.includes(t)).join(' / ') || 'ไม่มี (มีแค่ ยกเลิก)'], same: true, result: 'ไม่ได้กด' },
          ];
          await showCompareTable(page, `${TC['009']} เมนู ⋮ แถว A`, ['Expected', 'หน้าจอ'], cmp, { side: 'bottom' });
          await markEvidence(expected(menu.locator('ul, [role="menu"]').first().or(menu).first(), `มี: ${items.join(' / ')}`));
          await snapEvidence(page, 'เมนู ⋮ แถว A');
          await holdForClip(page, 2_500);
          expect(items.length, 'เมนู ⋮ ต้องมีรายการ').toBeGreaterThan(0);
        });
        await page.keyboard.press('Escape');
        await hideCompareTable(page);
      }

      // ลงตาราง (TC-008 / 007) ทำให้ A / B ออกจากแท็บคำขอ Walk-in ถาวร — ทำเฉพาะเมื่อบันทึก A (TC-003) สำเร็จ กันเสียผู้ป่วยตอนสคริปต์ยังพัง (9 ธ.ค.) · บังคับด้วย SBH2699_FORCE_SCHEDULE=1
      const scheduleOk = aSaved || !!process.env.SBH2699_FORCE_SCHEDULE;
      if (!scheduleOk && (run('008') || run('007'))) note('ข้ามลงตาราง TC-008 / 007', 'บันทึก A ใน TC-003 ไม่สำเร็จ — เก็บผู้ป่วยไว้ในคำขอ Walk-in');
      // ── TC-008 ──
      if (run('008') && scheduleOk) {
        await startClip(page, 'TC-008');
        await soft(`${TC['008']} ลงตารางคำขอ Walk-in ที่ยังไม่คัดกรอง (B) → แท็บรอเช็คอิน`, async () => {
          const r = await scheduleWalkInRequest(page, B.hn);
          note(`${TC['008']} ลงตาราง`, `B HN ${B.hn} ${r.doctor} ${r.slot}`);
          const main = page.getByRole('main');
          await walkInTab(page).click();
          await page.waitForTimeout(4_000);
          const stillWalkIn = await rowOf(page, B.hn).count();
          const waitTab = main.getByRole('tab', { name: /^(รอเช็คอิน|pending-check-in)/ });
          await expect(async () => {
            await waitTab.click();
            await expect(rowOf(page, B.hn)).toBeVisible({ timeout: 10_000 });
          }, 'B ต้องอยู่แท็บรอเช็คอิน').toPass({ timeout: 90_000 });
          const cmp: CompareRow[] = [
            { label: 'ลงตาราง', values: ['สำเร็จ', `${r.doctor} ${r.slot}`], same: true },
            { label: `B (HN ${B.hn}) ในแท็บคำขอ Walk-in`, values: ['ไม่อยู่แล้ว', stillWalkIn ? 'ยังอยู่' : 'ไม่อยู่แล้ว'], same: !stillWalkIn },
            { label: 'B ในแท็บรอเช็คอิน', values: ['อยู่', 'อยู่'], same: true },
          ];
          await showCompareTable(page, `${TC['008']} ลงตารางโดยยังไม่คัดกรอง`, ['Expected', 'หน้าจอ'], cmp, { side: 'bottom' });
          await markEvidence(expected(waitTab), expected(rowOf(page, B.hn), `อยู่แท็บรอเช็คอิน · ${r.doctor}`));
          await holdForClip(page, 2_500);
          expect(cmp.filter((x) => !x.same).map((x) => x.label)).toEqual([]);
        });
        await hideCompareTable(page);
      }

      // ── TC-007 ──
      if (run('007') && scheduleOk) {
        await startClip(page, 'TC-007');
        await soft(`${TC['007']} ลงตาราง A ภายหลัง → EMR แสดงข้อมูล Pre-assessment ครบ`, async () => {
          // SBH2699_A_SCHEDULED=1 = A ลงตารางไปแล้วในรอบก่อน (รันซ้ำเฉพาะส่วน EMR)
          if (!process.env.SBH2699_A_SCHEDULED) {
            const r = await scheduleWalkInRequest(page, A.hn);
            note(`${TC['007']} ลงตาราง`, `A HN ${A.hn} ${r.doctor} ${r.slot}`);
          } else note(`${TC['007']} ลงตาราง`, `A HN ${A.hn} ลงตารางแล้วในรอบก่อน`);
          await page.goto(`/cortex/next/patients/${A.hn}?en=${A.en}&vn=${A.vn}&fromApp=opd&preset=opdV2`);
          const tab = dockTab(page, 'OPD Pre-Assessment').or(page.getByRole('tab', { name: 'OPD Pre-Assessment', exact: true })).or(page.getByText('OPD Pre-Assessment', { exact: true })).first();
          await expect(tab, 'EMR ต้องมีแท็บ OPD Pre-Assessment').toBeVisible({ timeout: 120_000 });
          await tab.click();
          await page.waitForTimeout(6_000);
          // เนื้อหาแท็บ = ข้อความหลังแถบแท็บ (ตัดแถบหัวผู้ป่วยที่มี V/S ออก — 9 ธ.ค. ตารางเคยอ่านค่าจากแถบหัวจนขึ้น ✓ หลอก)
          const tabText = async () => {
            // เนื้อหาแท็บอยู่ใน custom element (shadow DOM) — innerText ไม่เห็นค่า ต้องเดินอ่าน shadowRoot เอง (9 ธ.ค.)
            const box = page.locator('[class*="_medical-record-history"]').first();
            return norm(await box.evaluate((root) => {
              const out: string[] = [];
              const walk = (n: Node) => {
                if (n.nodeType === Node.TEXT_NODE) { out.push(n.textContent ?? ''); return; }
                const el = n as Element;
                if (el.shadowRoot) el.shadowRoot.childNodes.forEach(walk);
                n.childNodes.forEach(walk);
              };
              const pane = root.querySelector('.ant-tabs-tabpane-active') ?? root;
              walk(pane);
              return out.join(' ');
            }).catch(() => ''));
          };
          const empty = page.getByText('ไม่พบข้อมูลฟอร์มคัดกรองสำหรับการรับบริการนี้').first();
          // ค่าตรงทั้งคำ (กัน 96 ไปตรง E6912096049) · V/S ดูเฉพาะช่วง "Vital signs general" ถึงหัวส่วนถัดไป
          const hasVal = (t: string, v: string) => new RegExp(`(^|[^\\d.])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\d.]|$)`).test(t);
          const vsPart = (t: string) => { const a = t.indexOf('Vital signs general'); if (a < 0) return ''; const b = t.indexOf(' general', a + 20); return t.slice(a, b < 0 ? undefined : b); };
          const inTab = (t: string, k: string, v: string) => hasVal(['Systolic','Diastolic','PR','RR','Temp','SpO2'].includes(k) ? vsPart(t) : t, v);
          const preText = await tabText();
          const preEmpty = await empty.isVisible().catch(() => false);
          const banner = await bannerText(page);
          note(`${TC['007']} แถบหัว`, banner);
          const pr = saved.PR ?? (process.env.SBH2699_A_SCHEDULED ? A_PR_EDIT : A_VALUES.PR);
          const expectAll: Record<string, string> = { ...A_VALUES, PR: pr, 'Chief complaint': A_COMPLAINT };
          const cmp: CompareRow[] = [
            { label: 'แท็บ OPD Pre-Assessment', values: ['แสดงข้อมูลคัดกรอง', preEmpty ? 'ไม่พบข้อมูลฟอร์มคัดกรองสำหรับการรับบริการนี้' : 'มีข้อมูล'], same: !preEmpty },
            ...Object.entries(expectAll).map(([k, v]) => ({ label: `Pre-Assessment: ${k}`, values: [v, inTab(preText, k, v) ? v : 'ไม่พบ'], same: inTab(preText, k, v) })),
          ];
          await showCompareTable(page, `${TC['007']} EMR แท็บ OPD Pre-Assessment`, ['ค่าที่บันทึก', 'EMR'], cmp, { side: 'right', width: '560px' });
          await markEvidence(expected(tab), expected(preEmpty ? empty : tab, preEmpty ? 'ข้อมูลคัดกรอง · จริง: ไม่พบข้อมูล' : 'ข้อมูลคัดกรอง'));
          await holdForClip(page, 2_500);
          await snapEvidence(page, 'EMR แท็บ OPD Pre-Assessment');
          await hideCompareTable(page);
          // แท็บ OPD summary (ข้อมูลเดียวกันสรุปทั้ง Visit)
          const sumTab = dockTab(page, 'OPD summary').or(page.getByRole('tab', { name: 'OPD summary', exact: true })).or(page.getByText('OPD summary', { exact: true })).first();
          await sumTab.click();
          await page.waitForTimeout(4_000);
          const sumText = await tabText();
          const vsSection = page.getByText('Vital signs general', { exact: true }).first();
          const sumRows: CompareRow[] = Object.entries(expectAll).map(([k, v]) => ({ label: `OPD summary: ${k}`, values: [v, inTab(sumText, k, v) ? v : 'ไม่พบ'], same: inTab(sumText, k, v) }));
          sumRows.push({ label: 'แถบหัวผู้ป่วย BP', values: [`${A_VALUES.Systolic}/${A_VALUES.Diastolic}`, banner.slice(0, 60) || '-'], same: banner.includes(A_VALUES.Systolic) && banner.includes(A_VALUES.Diastolic), result: 'อ้างอิง' });
          cmp.push(...sumRows.filter((r) => r.label !== 'แถบหัวผู้ป่วย BP'));
          await showCompareTable(page, `${TC['007']} EMR แท็บ OPD summary`, ['ค่าที่บันทึก', 'EMR'], sumRows, { side: 'right', width: '560px' });
          await markEvidence(expected(sumTab), expected(vsSection.locator('xpath=..'), 'Vital signs ที่บันทึก'));
          await holdForClip(page, 2_500);
          expect(cmp.filter((x) => !x.same).map((x) => x.label)).toEqual([]);
        });
        await hideCompareTable(page);
      }
      note('ผู้ป่วย (ทิ้ง Visit ไว้)', `A HN ${A.hn} ${A.vn} · B HN ${B.hn} ${B.vn} · บันทึก A ใน TC-003 = ${aSaved ? 'สำเร็จ' : 'ไม่ได้รัน / ไม่สำเร็จ'}`);
      finish();
    },
  );
});
