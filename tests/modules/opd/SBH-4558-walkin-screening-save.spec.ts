import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { checkStep, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { selectOpdUnit } from '../../../helpers/functions/opd-activity';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { OPD, type PrintCapture } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { nextGroupSave, norm } from '../../../mock-data/station-nur';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { addCoverageFirst, nextPrefixedPatient, SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-4558 [NUR-002][Pre-assessment] บันทึกแบบคัดกรองจากคำขอ Walk-in ไม่ได้ (503) และขึ้น "ร่างถูกแก้ไขจากที่อื่น"
// EXE SBH-5283 → HPY SBH-5284 (TC-001–004) · EDG SBH-5285 (TC-005) · TC-001–005 = SBH-5286–5290
// SBH Dev 21 ธ.ค. 2026 (ผู้ใช้ "สร้างใหม่ 3 ราย ทิ้ง Visit ไว้") · บัญชี Super_User · หน้าจอเดียว แท็บเดียว
// ผู้ป่วย A (ชาย) = TC-001 กรอกครบ + TC-004 เฝ้าแถบร่างตลอดการกรอก / บันทึก + TC-003 สถานะปุ่ม
// ผู้ป่วย B (ชาย) = TC-002 กรอกเฉพาะช่องบังคับ (Arrival care needs) · ผู้ป่วย C (หญิง) = TC-005 กรอกครบรวม Female screening
// ผู้ป่วยจดที่ .cache/4558/state-<ระบบ>.json — รันซ้ำใช้รายเดิม · SBH4558_NEW=1 = สร้างใหม่ · SBH4558_ONLY=PREP / TC001,TC005
// รัน: npx playwright test -c playwright.sbh-dev.config.ts tests/modules/opd/SBH-4558-walkin-screening-save.spec.ts --headed --project=chrome --no-deps --reporter=list --output=<scratchpad>/run-4558

const TC = {
  '001': 'TC-001 (SBH-5286)',
  '002': 'TC-002 (SBH-5287)',
  '003': 'TC-003 (SBH-5288)',
  '004': 'TC-004 (SBH-5289)',
  '005': 'TC-005 (SBH-5290)',
} as const;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const STATE = path.join(__dirname, '..', '..', '..', '.cache', '4558', `state-${SYSTEM}.json`);
const ONLY = (process.env.SBH4558_ONLY ?? '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
const run = (...tcs: (keyof typeof TC)[]) => !ONLY.length || tcs.some((tc) => ONLY.includes(`TC${tc}`));

const CONFLICT = 'ร่างถูกแก้ไขจากที่อื่น';
const UNKNOWN = 'ยังไม่ทราบผลการบันทึก';
const VITALS_A = { Systolic: '122', Diastolic: '78', PR: '84', RR: '18', Temp: '36.8', SpO2: '98', Weight: '64', Height: '170' };
const VITALS_C = { Systolic: '116', Diastolic: '72', PR: '80', RR: '18', Temp: '36.7', SpO2: '99', Weight: '52', Height: '158' };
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
  gender: string;
}
type Who = 'A' | 'B' | 'C';

const drawerOf = (page: Page) => page.getByRole('dialog').filter({ hasText: 'แบบคัดกรอง' }).filter({ visible: true }).first();
const walkInTab = (page: Page) => page.getByRole('main').getByRole('tab', { name: /^(คำขอ Walk-in|walk-in-request)/ });
const rowOf = (page: Page, hn: string) => page.getByRole('main').locator('tr.ant-table-row').filter({ hasText: `HN ${hn}` }).first();
const screenButton = (row: Locator) => row.getByRole('button', { name: 'แบบคัดกรอง' });

/** ลงทะเบียนผู้ป่วยใหม่ (กำหนดเพศ) → เปิด Visit Walk-in (ยังเป็นคำขอ Walk-in) */
async function openWalkIn(page: Page, authorization: string, print: PrintCapture, caseId: string, gender: 'ชาย' | 'หญิง'): Promise<Patient> {
  const person = { ...(await nextPrefixedPatient(page, authorization, `BIZSIM-${caseId}-`)), gender };
  const { patient, hn } = await registerRegPatient(page, authorization, caseId, { person });
  await openVisitPanel(page, hn);
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  await addCoverageFirst(page, OPD.coverage);
  const visit = await createVisit(page, print, { label: `SBH-4558 ${caseId}`, patient, hn, detail: 'Walk-in' });
  const en = visit.ens[0];
  expect(en, 'ต้องได้ EN ของ Visit').toBeTruthy();
  return { hn, vn: visit.vn, en, name: `${patient.firstName} ${patient.familyName}`, gender };
}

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

/** ส่วนของฟอร์มที่ช่องนั้นอยู่ (custom element *-general-v*) — ไม่เจอใช้ตัวช่องเอง */
async function sectionOf(field: Locator): Promise<Locator> {
  const sec = field.locator('xpath=ancestor::*[contains(local-name(),"-general")][1]');
  return (await sec.count().catch(() => 0)) ? sec : field;
}

/** สถานะปุ่มคัดกรอง: class (`_pre-assessment-button--<สถานะ>_`) + สีของไอคอน */
async function buttonState(button: Locator): Promise<{ state: string; color: string; green: boolean }> {
  return button.evaluate((el) => {
    const state = el.className.match(/pre-assessment-button--(\w+?)_/)?.[1] ?? '-';
    const target = (el.querySelector('svg, span, i') as HTMLElement | null) ?? (el as HTMLElement);
    const color = getComputedStyle(target).color;
    const bg = getComputedStyle(el as HTMLElement).backgroundColor;
    const isGreen = (s: string) => {
      const [r, g, b] = (s.match(/\d+/g) ?? []).map(Number);
      return g > 120 && g > r + 40 && g > b + 20;
    };
    return { state, color: `${color} / bg ${bg}`, green: isGreen(color) || isGreen(bg) || /done|complete|success|saved|committed/i.test(state) };
  });
}

/** เฝ้าข้อความบนจอตลอดเวลา (MutationObserver) — จดเวลาที่เห็นแถบ "ร่างถูกแก้ไขจากที่อื่น" / "ยังไม่ทราบผลการบันทึก" / ปุ่ม ลองเก็บร่างอีกครั้ง */
async function startWatch(page: Page) {
  await page.evaluate(
    ([conflict, unknown]) => {
      const w = window as unknown as { __w4558?: { seen: string[]; obs?: MutationObserver } };
      w.__w4558?.obs?.disconnect();
      const seen: string[] = [];
      const t0 = Date.now();
      const check = () => {
        const text = document.body.innerText;
        for (const key of [conflict, unknown, 'ลองเก็บร่างอีกครั้ง']) if (text.includes(key) && !seen.some((s) => s.startsWith(key))) seen.push(`${key} @${((Date.now() - t0) / 1000).toFixed(1)}s`);
      };
      let pending = false;
      const obs = new MutationObserver(() => {
        if (pending) return;
        pending = true;
        setTimeout(() => {
          pending = false;
          check();
        }, 150);
      });
      obs.observe(document.body, { subtree: true, childList: true, characterData: true });
      check();
      w.__w4558 = { seen, obs };
    },
    [CONFLICT, UNKNOWN],
  );
}
async function readWatch(page: Page): Promise<string[]> {
  return page.evaluate(() => [...((window as unknown as { __w4558?: { seen: string[] } }).__w4558?.seen ?? [])]);
}

/** กดปุ่มคัดกรองของแถว → Drawer แบบคัดกรองโหลดเสร็จ (503 ของ clinical-form-groups → ลองปุ่ม โหลดใหม่ 1 ครั้ง) */
async function openForm(page: Page, row: Locator): Promise<Locator> {
  const button = screenButton(row);
  await markEvidence(clicked(button));
  await snapEvidence(page, 'ก่อนกด — ปุ่มคัดกรอง');
  await button.click();
  const drawer = drawerOf(page);
  const ok = drawer.getByText('Vital signs general').first();
  const failed = drawer.getByText('โหลดกลุ่มแบบฟอร์มหรือข้อมูลฉบับร่างไม่สำเร็จ').first();
  await expect(ok.or(failed).first(), 'แบบคัดกรองต้องโหลด').toBeVisible({ timeout: 90_000 });
  if (await failed.isVisible().catch(() => false)) {
    await page.waitForTimeout(5_000);
    await drawer.getByRole('button', { name: 'โหลดใหม่' }).click();
    await expect(ok.or(failed).first()).toBeVisible({ timeout: 60_000 });
    if (await failed.isVisible().catch(() => false)) throw new Error('แบบคัดกรองโหลดไม่สำเร็จ (clinical-form-groups)');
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

async function chooseArrival(drawer: Locator) {
  for (const [name, value] of ARRIVAL) {
    const select = drawer.locator(`mb-select[path$="arrival/${name}"]`).first();
    const label = (await select.locator(`mb-option[value="${value}"]`).first().getAttribute('label')) ?? '';
    await expect(async () => {
      await select.locator('[role="combobox"]').filter({ visible: true }).first().click({ force: true, timeout: 5_000 });
      await drawer.getByText(label, { exact: true }).filter({ visible: true }).first().click({ timeout: 5_000 });
      await expect(select).toContainText(label, { timeout: 3_000 });
    }, `เลือก ${name} = ${label}`).toPass({ timeout: 60_000 });
  }
}

/** กรอกส่วนที่เหลือของแบบคัดกรองทีละส่วน (Vital signs · Body metric · Chief complaint · Present illness) — หน่วง 2 วิต่อส่วน ให้ระบบเก็บร่างระหว่างกรอก */
async function fillRest(page: Page, drawer: Locator, vitals: Record<string, string>, complaint: string, illness: string) {
  for (const [placeholder, value] of Object.entries(vitals)) {
    const box = drawer.locator(`input[placeholder="${placeholder}"]`).filter({ visible: true }).first();
    await box.scrollIntoViewIfNeeded();
    await box.fill(value);
    await page.waitForTimeout(800);
  }
  await drawer.locator('textarea[placeholder="สรุปอาการและอื่น ๆ"]').filter({ visible: true }).first().fill(complaint);
  await page.waitForTimeout(2_000);
  // SBH Dev 21 ธ.ค.: Present illness เป็นกล่อง rich text (ProseMirror · มีแถบเครื่องมือ) ไม่ใช่ textarea แล้ว
  const textarea = drawer.locator('textarea[placeholder="ประวัติเจ็บป่วยปัจจุบัน"]').filter({ visible: true }).first();
  if (await textarea.count()) await textarea.fill(illness);
  else {
    // ฟอร์มอยู่ใน shadow DOM (xpath ข้ามไม่ได้) → กล่องพิมพ์ตัวแรกที่อยู่ใต้หัว "Present illness general"
    const head = drawer.getByText('Present illness general', { exact: true }).last();
    await head.scrollIntoViewIfNeeded();
    const headY = (await head.boundingBox())?.y ?? 0;
    const editors = drawer.locator('[contenteditable="true"]');
    let editor = editors.first();
    for (let i = 0; i < (await editors.count()); i++) {
      const box = await editors.nth(i).boundingBox();
      if (box && box.y > headY) {
        editor = editors.nth(i);
        break;
      }
    }
    await editor.click();
    if (!(await editor.innerText()).includes(illness)) {
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText(illness);
    }
    await expect(editor).toContainText(illness);
  }
  await page.waitForTimeout(2_000);
}

/** ส่วน Female screening (ผู้ป่วยหญิง) — เลือกตัวเลือกแรกของทุก select / radio ในส่วนนั้น · คืนรายการที่กรอก */
async function fillFemale(page: Page, drawer: Locator): Promise<{ section: Locator | undefined; done: string[] }> {
  // SBH Dev 21 ธ.ค.: female-maternity-screening-general-v1 — การตั้งครรภ์ / การให้นมบุตร (radio at0003 มี · at0005 ไม่มี) · สถานะการมีประจำเดือน (mb-select) · LMP · Comment
  const section = drawer.locator('female-maternity-screening-general-v1').first();
  if (!(await section.count())) return { section: undefined, done: [] };
  await section.scrollIntoViewIfNeeded();
  const done: string[] = [];
  for (const [name, label] of [
    ['pregnancy_status', 'การตั้งครรภ์ = ไม่มี'],
    ['breast_feeding_summary', 'การให้นมบุตร = ไม่มี'],
  ] as const) {
    const radio = section.locator(`input[type="radio"][name$="${name}/status"][value="at0005"]`).first();
    await radio.check({ force: true });
    await expect(radio).toBeChecked();
    done.push(label);
    await page.waitForTimeout(1_000);
  }
  const sel = section.locator('mb-select[path$="menstrual_status/menstrual_status"]').first();
  // รอบ 3 เลือกตัวแรก "ยังไม่มีประจำเดือน" + Comment ไม่มีวันที่ LMP → 422 VALIDATION_FAILED → กรอกแบบผู้ใช้จริง: มีประจำเดือน + LMP + Comment
  const option = 'มีประจำเดือน';
  await expect(async () => {
    await sel.locator('[role="combobox"]').filter({ visible: true }).first().click({ force: true, timeout: 5_000 });
    await drawer.getByText(option, { exact: true }).filter({ visible: true }).first().click({ timeout: 5_000 });
    await expect(sel).toContainText(option, { timeout: 3_000 });
  }, `สถานะการมีประจำเดือน = ${option}`).toPass({ timeout: 40_000 });
  done.push(`สถานะการมีประจำเดือน = ${option}`);
  await page.waitForTimeout(1_000);
  const lmp = section.locator('mb-date[path$="last_menstrual_period/date_of_onset_lmp"] input').first();
  await lmp.fill('2026-12-08');
  await expect(lmp).toHaveValue('2026-12-08');
  done.push('LMP = 08/12/2026');
  await page.waitForTimeout(1_000);
  const comment = section.locator('mb-input[path$="last_menstrual_period/comment"] input').first();
  await comment.fill('ทดสอบ SBH-4558');
  done.push('Comment');
  await page.waitForTimeout(1_000);
  return { section, done };
}

/** กดบันทึก → ผล POST …/saves + แถบที่ขึ้นหลังกด */
async function pressSave(page: Page, drawer: Locator, label: string) {
  const save = drawer.getByRole('button', { name: 'บันทึก', exact: true }).first();
  await save.scrollIntoViewIfNeeded();
  await markEvidence(clicked(save));
  await snapEvidence(page, `ก่อนกด — บันทึก ${label}`);
  const saved = nextGroupSave(page, 40_000);
  await save.click();
  const res = await saved;
  const body = (await res?.text().catch(() => '')) ?? '';
  await drawer.locator('.ant-alert').first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  await page.waitForTimeout(2_000);
  const alerts = (await drawer.locator('.ant-alert').allInnerTexts().catch(() => [])).map(norm).filter(Boolean);
  return { res, status: res?.status(), code: body.match(/"errorCode":"(\w+)"/)?.[1] ?? '', alerts };
}

test.describe('SBH-4558 บันทึกแบบคัดกรองจากคำขอ Walk-in (Retest บั๊ก 503 + ร่างถูกแก้ไขจากที่อื่น)', () => {
  test(
    'ผู้ป่วย A / B / C คำขอ Walk-in: บันทึกกรอกครบ · กรอกเฉพาะช่องบังคับ · สถานะปุ่ม · ไม่ขึ้นร่างถูกแก้ไขจากที่อื่น (ชาย / หญิง)',
    {
      tag: ['@SBH-4558', ...Array.from({ length: 5 }, (_, i) => `@SBH-${5286 + i}`)],
      annotation: ['SBH-4558', 'SBH-5283', ...Array.from({ length: 5 }, (_, i) => `SBH-${5286 + i}`)].map(linear),
    },
    async ({ page }) => {
      test.setTimeout(1_800_000);
      const { note, soft, finish } = makeRunner(page);
      const auth = trackAuthorization(page);
      const print = await capturePrintJobs(page);
      const P: Partial<Record<Who, Patient>> = {};
      let aSaved = false;

      await checkStep(page, 'Pre-condition ผู้ป่วย A / B (ชาย) + C (หญิง) ใหม่ + Visit Walk-in (คำขอ Walk-in · ยังไม่ลงตาราง · ยังไม่คัดกรอง)', async () => {
        if (fs.existsSync(STATE) && !process.env.SBH4558_NEW) Object.assign(P, JSON.parse(fs.readFileSync(STATE, 'utf8')));
        const need: [Who, 'ชาย' | 'หญิง'][] = (
          [
            ['A', 'ชาย'],
            ['B', 'ชาย'],
            ['C', 'หญิง'],
          ] as [Who, 'ชาย' | 'หญิง'][]
        ).filter(([w]) => !P[w]);
        if (need.length) {
          await page.goto('/cortex/apps');
          await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
          for (const [w, g] of need) {
            P[w] = await openWalkIn(page, auth(), print, `SBH4558${w}`, g);
            fs.mkdirSync(path.dirname(STATE), { recursive: true });
            fs.writeFileSync(STATE, JSON.stringify(P, null, 2));
          }
        }
        note('ผู้ป่วย', (['A', 'B', 'C'] as Who[]).map((w) => `${w} ${P[w]!.name} (${P[w]!.gender}) HN ${P[w]!.hn} · ${P[w]!.vn} · ${P[w]!.en}`).join(' ‖ '));
      });
      if (ONLY.includes('PREP')) return;
      const A = P.A!;
      const B = P.B!;
      const C = P.C!;


      // ── TC-001 + TC-004 (ผู้ป่วย A · กรอกครบ · เฝ้าแถบร่างตลอด) ──
      if (run('001', '004', '003')) {
        await gotoWalkIn(page, [A.hn]);
        await startClip(page, 'TC-001');
        let result: Awaited<ReturnType<typeof pressSave>> | undefined;
        let seen: string[] = [];
        await soft(`${TC['001']} บันทึกแบบคัดกรอง A กรอกครบทุกส่วน`, async () => {
          const drawer = await openForm(page, rowOf(page, A.hn));
          await startWatch(page);
          await chooseArrival(drawer);
          await page.waitForTimeout(2_000);
          await fillRest(page, drawer, VITALS_A, 'ปวดหัว 2 วัน', 'ปวดหัวบริเวณขมับ 2 วัน ไม่มีไข้ (SBH-4558 ผู้ป่วย A)');
          await page.waitForTimeout(4_000); // รอเก็บร่างก่อนกดบันทึก
          const sys = drawer.locator('input[placeholder="Systolic"]').filter({ visible: true }).first();
          await sys.scrollIntoViewIfNeeded();
          await markEvidence(filled(await sectionOf(drawer.locator('mb-select[path$="arrival/arrival"]').first())), filled(await sectionOf(sys)));
          await snapEvidence(page, 'กรอก Arrival + Vital signs (A)');
          result = await pressSave(page, drawer, 'แบบคัดกรอง A');
          seen = await readWatch(page);
          aSaved = !!result.res?.ok();
          note(`${TC['001']} ผลบันทึก`, `saves ${result.status ?? 'ไม่ถูกส่ง'} ${result.code} · แถบ: ${result.alerts.join(' / ') || '-'} · เฝ้าจอ: ${seen.join(' · ') || 'ไม่พบ'}`);
          const unknown = seen.some((s) => s.startsWith(UNKNOWN)) || result.alerts.some((a) => a.includes(UNKNOWN));
          const cmp: CompareRow[] = [
            { label: 'POST …/saves', values: ['2xx', `${result.status ?? 'ไม่ถูกส่ง'} ${result.code}`], same: aSaved },
            { label: `ข้อความ "${UNKNOWN}"`, values: ['ไม่ขึ้น', unknown ? 'ขึ้น' : 'ไม่ขึ้น'], same: !unknown },
            { label: 'แถบหลังกดบันทึก', values: ['บันทึกสำเร็จ', result.alerts[0]?.slice(0, 60) || '-'], same: aSaved, result: aSaved ? '✓' : '✗' },
          ];
          await showCompareTable(page, `${TC['001']} ผลบันทึก (A)`, ['Expected', 'หน้าจอ'], cmp, { side: 'left', width: '640px' });
          const alert = drawer.locator('.ant-alert').first();
          if (await alert.isVisible().catch(() => false)) await markEvidence(expected(alert, aSaved && !unknown ? 'บันทึกสำเร็จ' : `บันทึกสำเร็จ · จริง: ${result.status ?? 'ไม่ถูกส่ง'}`));
          await holdForClip(page, 2_500);
          expect(result.status, 'บันทึกต้องสำเร็จ (POST …/saves 2xx)').toBeLessThan(300);
          expect(unknown, `ต้องไม่ขึ้น "${UNKNOWN}"`).toBe(false);
        });
        await hideCompareTable(page);

        if (run('004')) {
          await startClip(page, 'TC-004');
          await soft(`${TC['004']} ไม่ขึ้น "${CONFLICT}" ตลอดการกรอก / บันทึก A (คนเดียว แท็บเดียว)`, async () => {
            const conflict = seen.some((s) => s.startsWith(CONFLICT));
            const retry = seen.some((s) => s.startsWith('ลองเก็บร่างอีกครั้ง'));
            const cmp: CompareRow[] = [
              { label: `แถบ "${CONFLICT}"`, values: ['ไม่ขึ้น', conflict ? `ขึ้น (${seen.find((s) => s.startsWith(CONFLICT))!.split('@')[1]})` : 'ไม่ขึ้น'], same: !conflict },
              { label: 'ต้องกด "ลองเก็บร่างอีกครั้ง"', values: ['ไม่ต้อง', retry ? 'มีปุ่มขึ้น' : 'ไม่มี'], same: !retry },
              { label: 'กดบันทึกแล้วส่งคำสั่ง (POST saves)', values: ['ส่ง', result?.res ? `ส่ง (${result.status})` : 'ไม่ส่ง'], same: !!result?.res },
            ];
            await showCompareTable(page, `${TC['004']} แถบแจ้งเตือนร่าง (เฝ้าจอตลอดการกรอก A)`, ['Expected', 'ที่พบ'], cmp, { side: 'left', width: '640px' });
            const drawer = drawerOf(page);
            const alert = drawer.locator('.ant-alert').first();
            if (await alert.isVisible().catch(() => false)) await markEvidence(expected(alert, conflict ? `ไม่ขึ้นร่างถูกแก้ไข · จริง: ขึ้น` : 'ไม่ขึ้นร่างถูกแก้ไขจากที่อื่น'));
            await holdForClip(page, 2_500);
            expect(conflict, `ต้องไม่ขึ้น "${CONFLICT}" (เฝ้าจอ: ${seen.join(' · ') || '-'})`).toBe(false);
            expect(retry, 'ต้องไม่ต้องกด ลองเก็บร่างอีกครั้ง').toBe(false);
            expect(result?.res, 'กดบันทึกแล้วต้องส่งคำสั่ง').toBeTruthy();
          });
          await hideCompareTable(page);
        }
        await closeForm(page);
      }

      // ── TC-003 (ปุ่มคัดกรองของ A หลังบันทึก) ──
      if (run('003')) {
        await startClip(page, 'TC-003');
        await soft(`${TC['003']} สถานะคัดกรองของ A เปลี่ยนเป็นคัดกรองแล้ว (สีเขียว)`, async () => {
          await gotoWalkIn(page, [A.hn, B.hn]);
          const a = await buttonState(screenButton(rowOf(page, A.hn)));
          const b = await buttonState(screenButton(rowOf(page, B.hn)));
          note(`${TC['003']} สถานะปุ่ม`, `A: ${a.state} ${a.color} · B (ยังไม่คัดกรอง): ${b.state} ${b.color} · A บันทึกสำเร็จ: ${aSaved}`);
          const cmp: CompareRow[] = [
            { label: `ปุ่มคัดกรอง A (HN ${A.hn})`, values: ['คัดกรองแล้ว (สีเขียว)', `${a.green ? 'สีเขียว' : 'ไม่เขียว'} · ${a.state}`], same: a.green },
            { label: 'ปุ่มคัดกรอง B (ยังไม่คัดกรอง · ใช้เทียบ)', values: ['-', `${b.green ? 'สีเขียว' : 'ไม่เขียว'} · ${b.state}`], same: true, result: 'ใช้เทียบสี' },
          ];
          await showCompareTable(page, `${TC['003']} สถานะปุ่มคัดกรอง`, ['Expected', 'หน้าจอ'], cmp, { side: 'bottom' });
          await markEvidence(expected(screenButton(rowOf(page, A.hn)), a.green ? 'คัดกรองแล้ว (สีเขียว)' : `สีเขียว · จริง: ${a.state}`), { target: screenButton(rowOf(page, B.hn)) });
          await holdForClip(page, 2_500);
          expect(a.green, `ปุ่มคัดกรอง A ต้องเป็นสีเขียว (จริง ${a.state} · ${a.color})`).toBe(true);
        });
        await hideCompareTable(page);
      }

      // ── TC-002 (ผู้ป่วย B · กรอกเฉพาะช่องบังคับ) ──
      if (run('002')) {
        await gotoWalkIn(page, [B.hn]);
        await startClip(page, 'TC-002');
        await soft(`${TC['002']} บันทึกแบบคัดกรอง B กรอกเฉพาะช่องบังคับ (Arrival care needs)`, async () => {
          const drawer = await openForm(page, rowOf(page, B.hn));
          await startWatch(page);
          await chooseArrival(drawer);
          await page.waitForTimeout(5_000);
          await markEvidence(filled(await sectionOf(drawer.locator('mb-select[path$="arrival/arrival"]').first()), 'ช่องบังคับ Arrival care needs'));
          await snapEvidence(page, 'กรอกเฉพาะ Arrival care needs (B)');
          const r = await pressSave(page, drawer, 'แบบคัดกรอง B');
          const seen = await readWatch(page);
          const ok = !!r.res?.ok();
          const unknown = seen.some((s) => s.startsWith(UNKNOWN)) || r.alerts.some((a) => a.includes(UNKNOWN));
          note(`${TC['002']} ผลบันทึก`, `saves ${r.status ?? 'ไม่ถูกส่ง'} ${r.code} · แถบ: ${r.alerts.join(' / ') || '-'} · เฝ้าจอ: ${seen.join(' · ') || 'ไม่พบ'}`);
          const cmp: CompareRow[] = [
            { label: 'POST …/saves', values: ['2xx', `${r.status ?? 'ไม่ถูกส่ง'} ${r.code}`], same: ok },
            { label: `ข้อความ "${UNKNOWN}"`, values: ['ไม่ขึ้น', unknown ? 'ขึ้น' : 'ไม่ขึ้น'], same: !unknown },
            { label: 'แถบหลังกดบันทึก', values: ['บันทึกสำเร็จ', r.alerts[0]?.slice(0, 60) || '-'], same: ok, result: ok ? '✓' : '✗' },
          ];
          await showCompareTable(page, `${TC['002']} ผลบันทึก (B)`, ['Expected', 'หน้าจอ'], cmp, { side: 'left', width: '640px' });
          const alert = drawer.locator('.ant-alert').first();
          if (await alert.isVisible().catch(() => false)) await markEvidence(expected(alert, ok && !unknown ? 'บันทึกสำเร็จ' : `บันทึกสำเร็จ · จริง: ${r.status ?? 'ไม่ถูกส่ง'}`));
          await holdForClip(page, 2_500);
          expect(r.status, 'บันทึกต้องสำเร็จ (POST …/saves 2xx)').toBeLessThan(300);
          expect(unknown, `ต้องไม่ขึ้น "${UNKNOWN}"`).toBe(false);
        });
        await hideCompareTable(page);
        await closeForm(page);
      }

      // ── TC-005 (ผู้ป่วย C หญิง · Female screening) ──
      if (run('005')) {
        await gotoWalkIn(page, [C.hn]);
        await startClip(page, 'TC-005');
        await soft(`${TC['005']} ผู้ป่วยหญิง C กรอกครบรวม Female screening ไม่ขึ้น "${CONFLICT}" · บันทึกได้`, async () => {
          const drawer = await openForm(page, rowOf(page, C.hn));
          await startWatch(page);
          await chooseArrival(drawer);
          await page.waitForTimeout(2_000);
          await fillRest(page, drawer, VITALS_C, 'ปวดท้องน้อย 1 วัน', 'ปวดท้องน้อย 1 วัน ไม่มีไข้ (SBH-4558 ผู้ป่วย C)');
          const female = await fillFemale(page, drawer);
          note(`${TC['005']} Female screening`, female.section ? `กรอก ${female.done.length} ช่อง: ${female.done.join(' · ') || '-'}` : 'ไม่พบส่วน Female screening');
          await page.waitForTimeout(4_000);
          if (female.section) {
            await female.section.scrollIntoViewIfNeeded();
            await markEvidence(filled(female.section, 'Female screening'));
            await snapEvidence(page, 'กรอก Female screening (C)');
          }
          const r = await pressSave(page, drawer, 'แบบคัดกรอง C');
          const seen = await readWatch(page);
          const ok = !!r.res?.ok();
          const conflict = seen.some((s) => s.startsWith(CONFLICT));
          note(`${TC['005']} ผลบันทึก`, `saves ${r.status ?? 'ไม่ถูกส่ง'} ${r.code} · แถบ: ${r.alerts.join(' / ') || '-'} · เฝ้าจอ: ${seen.join(' · ') || 'ไม่พบ'}`);
          const cmp: CompareRow[] = [
            { label: 'ส่วน Female screening', values: ['มี (กรอกแล้ว)', female.section ? `มี · กรอก ${female.done.length} ช่อง` : 'ไม่พบ'], same: !!female.section },
            { label: `แถบ "${CONFLICT}"`, values: ['ไม่ขึ้น', conflict ? `ขึ้น (${seen.find((s) => s.startsWith(CONFLICT))!.split('@')[1]})` : 'ไม่ขึ้น'], same: !conflict },
            { label: 'POST …/saves', values: ['2xx', `${r.status ?? 'ไม่ถูกส่ง'} ${r.code}`], same: ok },
          ];
          await showCompareTable(page, `${TC['005']} ผู้ป่วยหญิง (C)`, ['Expected', 'ที่พบ'], cmp, { side: 'left', width: '640px' });
          const alert = drawer.locator('.ant-alert').first();
          if (await alert.isVisible().catch(() => false)) await markEvidence(expected(alert, ok && !conflict ? 'บันทึกสำเร็จ · ไม่ขึ้นร่างถูกแก้ไข' : `บันทึกสำเร็จ · จริง: ${conflict ? 'ขึ้นร่างถูกแก้ไข' : r.status ?? 'ไม่ถูกส่ง'}`));
          await holdForClip(page, 2_500);
          expect(female.section, 'ฟอร์มผู้ป่วยหญิงต้องมีส่วน Female screening').toBeTruthy();
          expect(conflict, `ต้องไม่ขึ้น "${CONFLICT}" (เฝ้าจอ: ${seen.join(' · ') || '-'})`).toBe(false);
          expect(r.status, 'บันทึกต้องสำเร็จ').toBeLessThan(300);
        });
        await hideCompareTable(page);
        await closeForm(page);
      }

      await startClip(page, 'after');
      await finish();
    },
  );
});
