import { expect, type Locator, type Page } from '@playwright/test';
import { expectOk, waitForApi, type ErVisit } from './er';

// ฟอร์ม "คัดกรอง ER" (sbh_general_er_triage_v1) ในหน้าผู้ป่วย — ตรวจกับหน้าจอจริงบน dev-x 26 ก.ย. 2026
// ฟอร์มอยู่ใน shadow DOM แต่ getByRole ทะลุได้ · ทุกช่องที่กรอกถูกเก็บเป็น draft (PUT /cortex-api/drafts) จนกว่าจะบันทึก

export interface VitalSigns {
  systolic: string;
  diastolic: string;
  pr: string;
  rr: string;
  temp: string;
  spo2: string;
  /** 0–10 */
  painScore: string;
}

/** แท็บ Triage ของหน้าผู้ป่วย (ทั้งตอนยังไม่บันทึก และหลังบันทึกที่หน้าเปลี่ยนเป็น Overview) */
export function triageForm(page: Page): Locator {
  return page.getByRole('tabpanel', { name: 'Triage' });
}

export function saveButton(page: Page): Locator {
  return triageForm(page).getByRole('button', { name: 'save บันทึก' });
}

/** ช่อง Pain score เป็น <select> ธรรมดาไม่มีชื่อ → หาจากตัวเลือกแรก "Pain score" */
export function painScoreSelect(page: Page): Locator {
  return triageForm(page).getByRole('combobox').filter({ has: page.getByRole('option', { name: 'Pain score' }) });
}

/** แถวในตาราง MEWS เช่น "Respiratory rate" → [ชื่อ, ช่วงค่า, คะแนน] */
export function mewsRow(page: Page, name: string): Locator {
  return triageForm(page).getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) });
}

/**
 * กล่องที่มีหัวข้อนี้ (div ชั้นในสุดที่มีข้อความนั้น) เช่น "Total MEWS" → ข้อความทั้งกล่อง "Total MEWS 1 / 14 Low Risk"
 * ใช้แทน toContainText บนทั้งฟอร์ม เพราะ textContent ของ tabpanel ไม่รวมข้อความใน shadow DOM ของฟอร์ม
 */
export function labelledBox(scope: Locator, label: string): Locator {
  // locator ใน has ต้องสร้างจาก page (ถูกค้นใต้ div แต่ละตัว) ไม่ใช่จาก scope
  return scope.locator('div').filter({ has: scope.page().getByText(label, { exact: true }) }).last();
}

export async function fillVitalSigns(page: Page, v: VitalSigns) {
  const form = triageForm(page);
  const fields: [string, string][] = [
    ['Systolic', v.systolic],
    ['Diastolic', v.diastolic],
    ['PR', v.pr],
    ['RR', v.rr],
    ['Temp', v.temp],
    ['SpO2', v.spo2],
  ];
  for (const [name, value] of fields) await form.getByRole('spinbutton', { name }).fill(value);
  await painScoreSelect(page).selectOption(v.painScore);
}

/** ช่องบังคับฝั่งซ้าย (อุปกรณ์ช่วยเหลือ / ผู้ที่มาด้วย) — เลือกแล้วระบบบันทึกเข้า Encounter ทันที (PATCH registration-details) */
export async function selectArrivalDetail(page: Page, field: 'อุปกรณ์ช่วยเหลือ' | 'ผู้ที่มาด้วย', option: string, visit: ErVisit) {
  const index = field === 'อุปกรณ์ช่วยเหลือ' ? 0 : 1; // select ไม่มีชื่อ เรียงตามหน้าจอ
  await page.getByRole('region', { name: 'วิธีการมาถึง' }).getByRole('combobox').nth(index).click();
  const saved = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/registration-details`);
  // exact: "ไม่มี" ชนกับ "ไม่มีผู้มาด้วย"
  await page.getByTitle(option, { exact: true }).click();
  await expectOk(await saved, `บันทึก${field}`);
}

/**
 * GCS: เปิด dropdown แล้วเลือกคะแนน — ช่องที่ยังไม่เลือกชื่อ "เลือกคะแนน" (เรียง E, V, M) · ช่องที่เลือกแล้วชื่อ = ตัวเลือกปัจจุบัน
 * @param current ชื่อปุ่มตอนนี้ (ค่าเดิม) หรือไม่ใส่ = ช่องว่างช่องแรก
 */
export async function chooseGcs(page: Page, option: string, current?: string) {
  const form = triageForm(page);
  const field = current ? form.getByRole('button', { name: current, exact: true }) : form.getByRole('button', { name: 'เลือกคะแนน' }).first();
  await field.click();
  await form.getByRole('button', { name: option, exact: true }).click();
  await expect(form.getByRole('button', { name: option, exact: true }), `GCS ต้องแสดง "${option}"`).toHaveCount(1);
}

/** ชื่อปุ่มระดับความเร่งด่วนตาม ESI (ชื่อปุ่มจริงมีเลขนำหน้า เช่น "1 กู้ชีพ") */
export const ESI_BUTTON: Record<number, string> = { 1: '1 กู้ชีพ', 2: '2 ฉุกเฉิน', 3: '3 เร่งด่วน', 4: '4 กึ่งเร่งด่วน', 5: '5 ไม่เร่งด่วน' };

/**
 * กรอกเฉพาะช่องบังคับของฟอร์มคัดกรอง (ไม่มี / ญาติ · GCS E4V5M6 · CC ปวดท้อง) → เลือกระดับ ESI → บันทึก
 * ใช้กับ ESI 1–4 (ESI 5 มี modal "ส่งต่อไปคลินิก" ตามมา) · โซนใช้ค่าที่ระบบแนะนำ
 */
export async function saveTriage(page: Page, visit: ErVisit, level: 1 | 2 | 3 | 4) {
  const form = triageForm(page);
  await selectArrivalDetail(page, 'อุปกรณ์ช่วยเหลือ', 'ไม่มี', visit);
  await selectArrivalDetail(page, 'ผู้ที่มาด้วย', 'ญาติ', visit);
  await chooseGcs(page, '4 — ลืมตาได้เอง (Spontaneous)');
  await chooseGcs(page, '5 — พูดคุยรู้เรื่อง ตอบคำถามถูกต้อง (Oriented)');
  await chooseGcs(page, '6 — ทำตามคำสั่งได้ (Obeys commands)');
  await form.getByRole('button', { name: 'ปวดท้อง', exact: true }).click();
  await form.getByRole('button', { name: ESI_BUTTON[level] }).click();
  const saved = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${visit.en}/triage-result`);
  await saveButton(page).click();
  await expectOk(await saved, `บันทึกผล Triage ESI ${level} ของ ${visit.en}`);
}

// ---------- ฟอร์มคัดกรอง ER แบบใหม่ (clinical form) — dev-x 28 ต.ค. 2026 · ไฟล์แอป index-BaNu9Hqq.js · การ์ด SBH-2355 ----------
// แท็บ "คัดกรอง ER" (ไม่มี tabpanel ชื่อ Triage แล้ว) · ระดับความเร่งด่วนเป็น radio ซ่อน (กดที่ตัวเลข) · GCS เป็น <select> 3 ช่อง ·
// Chief Complaint เป็นปุ่มในกลุ่ม "Common chief complaints" · กดบันทึก = POST /cortex-api/clinical-form-groups/<id>/saves (ไม่ใช่ PATCH triage-result)

/** แผงฟอร์มคัดกรอง (ครั้งแรก "คัดกรอง ER" / คัดกรองซ้ำ) — div ชั้นในสุดที่มีหัวแผงและระดับความเร่งด่วน */
export function erTriagePanel(page: Page): Locator {
  return page
    .getByRole('main')
    .locator('div')
    .filter({ has: page.getByRole('heading', { name: /คัดกรอง ER|การคัดกรองครั้งใหม่/ }) })
    .filter({ has: page.getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }) })
    .last();
}

/** ปุ่มบันทึกที่หัวแผงคัดกรอง (ปุ่มแรกของแผง — ส่วน Underlying Disease ในฟอร์มมีปุ่มบันทึกของตัวเองอีกปุ่ม) */
export function erTriageSaveButton(page: Page): Locator {
  return erTriagePanel(page).getByRole('button', { name: 'save บันทึก' }).first();
}

/** ช่องระดับความเร่งด่วน (radio ของระดับ) */
export function erTriageLevel(page: Page, level: number): Locator {
  return erTriagePanel(page).getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' }).getByRole('radio', { name: new RegExp(`^${level} `) });
}

/**
 * กรอกฟอร์มคัดกรองแบบใหม่ (ยังไม่บันทึก): สัญญาณชีพ + Pain score · Chief Complaint ปุ่มแรก (`chiefComplaint: false` = ไม่กด — คัดกรองซ้ำมีค่าเดิมมาให้) ·
 * GCS E4 V5 M6 · ระดับความเร่งด่วน
 */
export async function fillErTriageForm(page: Page, input: { level: 1 | 2 | 3 | 4 | 5; vitals: VitalSigns; chiefComplaint?: boolean }) {
  const panel = erTriagePanel(page);
  const v = input.vitals;
  // dev-x 12 พ.ย. 2026 (index-CjGp3MZk.js · SBH-3966): Vital signs เป็น web component รุ่นใหม่ — ช่องตัวเลขไม่มีชื่อ (spinbutton เปล่า) ·
  // ผูกด้วย path ของ mb-quantity / mb-percent · ไม่มีช่อง Pain score แล้ว → รองรับทั้งรุ่นเดิม (spinbutton ชื่อ Systolic) และรุ่นใหม่
  const byName = panel.getByRole('spinbutton', { name: 'Systolic' }).first();
  const byPath = (p: string) => panel.locator(`[path$="${p}"] input`).first();
  await expect(byName.or(byPath('/blood_pressure/systolic')), 'ฟอร์มคัดกรองต้องโหลดเสร็จ').toBeVisible({ timeout: 90_000 });
  const fields: [string, string, string][] = [
    ['Systolic', '/blood_pressure/systolic', v.systolic], ['Diastolic', '/blood_pressure/diastolic', v.diastolic], ['PR', '/pulse_heart_beat/rate', v.pr],
    ['RR', '/respiration/rate', v.rr], ['Temp', '/body_temperature/temperature', v.temp], ['SpO2', '/pulse_oximetry/spo', v.spo2],
  ];
  const named = (await byName.count()) > 0;
  for (const [name, p, value] of fields) await (named ? panel.getByRole('spinbutton', { name }).first() : byPath(p)).fill(value);
  const pain = panel.getByRole('combobox').filter({ has: page.getByRole('option', { name: 'Pain score' }) }).first();
  if (await pain.count()) await pain.selectOption(v.painScore);
  if (input.chiefComplaint !== false) await panel.getByRole('group', { name: 'Common chief complaints' }).getByRole('button').first().click();
  for (const [name, score] of [['Eye Opening (E)', '4'], ['Verbal Response (V)', '5'], ['Motor Response (M)', '6']]) {
    const select = panel.getByRole('combobox', { name }).first();
    const label = (await select.locator('option').allTextContents()).find((text) => text.startsWith(`${score} `));
    if (!label) throw new Error(`ไม่เจอตัวเลือก GCS ${name} คะแนน ${score}`);
    await select.selectOption({ label });
  }
  const levels = panel.getByRole('radiogroup', { name: 'ระดับความเร่งด่วน' });
  await levels.scrollIntoViewIfNeeded();
  await levels.getByText(String(input.level), { exact: true }).click();
  await expect(erTriageLevel(page, input.level), `ระดับความเร่งด่วนต้องเป็น ${input.level}`).toBeChecked();
}

/**
 * กดบันทึกฟอร์มคัดกรองแบบใหม่ → รอ POST …/clinical-form-groups/<id>/saves สำเร็จ
 * dev-x 28 ต.ค. 2026 (SBH-2355 run 4): กดตอนส่วน MEWS ยัง "กำลังโหลดข้อมูลต้นทาง / Loading sources…" → 400 INVALID_SNAPSHOT + แจ้ง "บันทึกคัดกรอง ER ไม่สำเร็จ"
 * → รอข้อความโหลดหายก่อนกด · ยังได้ INVALID_SNAPSHOT ให้รอ 5 วินาทีแล้วกดใหม่ 1 ครั้ง
 * SBH Prod 5 พ.ย. 2026 (SBH-2355): กดตอนแอปยังบันทึกร่างอัตโนมัติ (PUT …/draft + …/draft/occurrences) → แจ้ง "ร่างถูกแก้ไขจากที่อื่น …"
 * และไม่ส่ง POST saves → รอร่างนิ่ง 3 วินาทีก่อนกด · ยังเจอแจ้งเตือนนี้ให้รอร่างนิ่งแล้วกดใหม่ (รวมไม่เกิน 3 ครั้ง)
 */
export async function saveErTriageForm(page: Page, what = 'บันทึกฟอร์มคัดกรอง ER') {
  const panel = erTriagePanel(page);
  const conflict = page.getByText(/ร่างถูกแก้ไขจากที่อื่น/);
  for (let attempt = 1; ; attempt++) {
    await expect(panel.getByText(/กำลังโหลดข้อมูลต้นทาง|Loading sources/), 'MEWS ต้องโหลดข้อมูลต้นทางเสร็จก่อนบันทึก').toHaveCount(0, { timeout: 45_000 });
    await waitDraftIdle(page); // ให้ร่างของช่องที่เพิ่งกรอกเก็บเสร็จ (PUT …/draft/occurrences)
    // SBH Prod 5 พ.ย. 2026 17:05 (SBH-2593): แจ้ง "เก็บร่างไม่สำเร็จ … ลองเก็บร่างอีกครั้ง" แล้วกดบันทึกไม่ส่งคำสั่ง 90 วิ → กดลองเก็บร่างก่อน
    const retryDraft = page.getByRole('button', { name: 'ลองเก็บร่างอีกครั้ง' }).first();
    if (await retryDraft.isVisible().catch(() => false)) {
      console.log(`    ${what}: แจ้ง "เก็บร่างไม่สำเร็จ" → กด ลองเก็บร่างอีกครั้ง`);
      await retryDraft.click();
      await page.waitForTimeout(2_000);
      await waitDraftIdle(page);
      if (attempt < 5) continue;
    }
    const conflictShown = await conflict.first().isVisible().catch(() => false);
    const saved = waitForApi(page, 'POST', /\/cortex-api\/clinical-form-groups\/[^/]+\/saves$/, 90_000);
    await erTriageSaveButton(page).click();
    // แจ้งเตือนร่างชนค้างอยู่จากรอบก่อน = แยกไม่ออกว่าขึ้นใหม่ไหม → รอแค่ POST saves
    const outcome: { res: Awaited<typeof saved> | null } = await (conflictShown || attempt >= 3
      ? saved.then((res) => ({ res }))
      : Promise.race([
          saved.then((res) => ({ res })),
          conflict.first().waitFor({ state: 'visible', timeout: 90_000 }).then(() => ({ res: null })),
          retryDraft.waitFor({ state: 'visible', timeout: 90_000 }).then(() => ({ res: null })),
        ]));
    // dev-x 6 พ.ย. 2026 (SBH-3182 Retest): แจ้ง "ร่างถูกแก้ไขจากที่อื่น" ขึ้นก่อน POST saves ตอบกลับ แต่บันทึกสำเร็จจริง
    // → กดซ้ำเจอปุ่ม disabled 20 วิ · รอ POST saves ต่ออีก 10 วิก่อนสรุปว่าไม่ได้ส่งคำสั่ง
    if (!outcome.res) {
      const late = await Promise.race([saved.catch(() => null), page.waitForTimeout(10_000).then(() => null)]);
      if (late) outcome.res = late;
    }
    if (!outcome.res) {
      console.log(`    ${what}: แจ้ง "ร่างถูกแก้ไขจากที่อื่น" (ไม่ส่งคำสั่งบันทึก) → รอร่างนิ่งแล้วบันทึกใหม่ (ครั้งที่ ${attempt + 1})`);
      await conflict.first().waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => {});
      continue;
    }
    const res = outcome.res;
    if (attempt === 1 && res.status() === 400 && (await res.text()).includes('INVALID_SNAPSHOT')) {
      console.log(`    ${what}: 400 INVALID_SNAPSHOT → รอ 5 วินาทีแล้วบันทึกใหม่`);
      await page.waitForTimeout(5_000);
      continue;
    }
    await expectOk(res, what);
    return;
  }
}

/** รอจนแอปไม่ส่งร่างฟอร์ม (…/clinical-form-groups/<id>/draft…) ค้างอยู่ และเงียบอย่างน้อย quietMs */
async function waitDraftIdle(page: Page, quietMs = 3_000, timeoutMs = 30_000) {
  const isDraft = (url: string) => /\/clinical-form-groups\/[^/]+\/draft/.test(url);
  let inflight = 0;
  let last = Date.now();
  const onRequest = (req: { url(): string }) => { if (isDraft(req.url())) { inflight++; last = Date.now(); } };
  const onDone = (req: { url(): string }) => { if (isDraft(req.url())) { inflight = Math.max(0, inflight - 1); last = Date.now(); } };
  page.on('request', onRequest);
  page.on('requestfinished', onDone);
  page.on('requestfailed', onDone);
  try {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end && (inflight > 0 || Date.now() - last < quietMs)) await page.waitForTimeout(250);
  } finally {
    page.off('request', onRequest);
    page.off('requestfinished', onDone);
    page.off('requestfailed', onDone);
  }
}
