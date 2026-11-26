import { expect, test, type Locator, type Page } from '@playwright/test';
import { openPatientAs } from '../../mock-data/uat-play';
import { expectOk, openCarePanel, type ErVisit } from './er';
import { graphqlMutation } from './er-disposition';

// Admit Request จากหน้าผู้ป่วย ER (เมนูขวา "สร้าง Admit Order") — ตรวจกับ dev-x 7 ต.ค. 2026 (การ์ด SBH-2391)
// ทำถึงส่งคำขอ Admit เท่านั้น ไม่สร้าง AN และไม่เลือกเตียง (R30)
// SBH Prod 14 พ.ย. 2026 (index-CH-nfYG7.js · ฟีเจอร์การ์ด SBH-3931): แพทย์ (user1 / Super_User) กด ส่งคำขอ ได้คำขอสถานะ `drafted` เท่านั้น
//   (ไม่ขึ้นแท็บ คำขอ Admit ของศูนย์จัดการเตียง) → ต้องให้บัญชี **Nurse** เปิดแผงเดิม → ส่งคำขอ → ยืนยัน (EditPatientAdmitRequest) → `requested`
//   createAdmitRequest ทำขั้น Nurse ให้เองเมื่อสถานะยังเป็น drafted (nurseSubmitAdmitDraft) — ต้นแบบจาก spec SBH-3182 / SBH-3931 (nurseSend)

export interface AdmitRequest {
  diagnosis: string;
  ward: string;
  fromDepartment: string;
  /** สถานะคำขอหลังจบฟังก์ชัน (requested ฯลฯ) — null = อ่านไม่ได้ */
  status?: string | null;
  /** แพทย์ส่งได้แค่ร่าง (drafted) แล้ว Nurse ส่งคำขอต่อให้ */
  nurseSubmitted?: boolean;
}

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const admitPanelReady = (page: Page) => page.getByRole('main').getByText(/^(รายละเอียดการรับไว้รักษา|Admit Request Form)$/).first();
const admitStatusTag = (page: Page) => page.getByRole('main').getByText(/^(drafted|requested|booked|admitted|cancelled|rejected)$/).first();
const admitSubmitButton = (page: Page) => page.getByRole('main').getByRole('button', { name: /^check( ส่งคำขอ)?$/ }).first();

/** สถานะคำขอ Admit ล่าสุดของ EN (graphql latestPatientAdmitRequest) — ไม่มีคำขอ = null */
export async function admitRequestStatus(page: Page, en: string, auth: () => string): Promise<string | null> {
  const res = await page.request.post('/cortex-api/graphql', { headers: { authorization: auth() }, data: { query: 'query Q($en: String!) { latestPatientAdmitRequest(en: $en) { id latestStatusCode } }', variables: { en } } });
  await expectOk(res, `อ่านสถานะคำขอ Admit ${en}`);
  const body = (await res.json()) as { data?: { latestPatientAdmitRequest?: { latestStatusCode: string } | null } };
  return body.data?.latestPatientAdmitRequest?.latestStatusCode ?? null;
}

/** หน้าผู้ป่วยที่เปิดอยู่ (`/cortex/next/patients/<HN>?en=…&vn=…`) → Visit จาก URL · ไม่ตรงรูปแบบ = undefined */
function visitFromUrl(page: Page): ErVisit | undefined {
  try {
    const u = new URL(page.url());
    const hn = u.pathname.match(/\/patients\/([^/?#]+)/)?.[1];
    const en = u.searchParams.get('en');
    const vn = u.searchParams.get('vn');
    return hn && en && vn ? { hn: decodeURIComponent(hn), en, vn } : undefined;
  } catch {
    return undefined;
  }
}

/** ค่า latestStatusCode / ชื่อหอ จาก response ของ CreatePatientAdmitRequest / EditPatientAdmitRequest (data มี field เดียว) */
function admitResult(body: { data?: Record<string, unknown> | null }): { code: string | null; ward: string | null } {
  const data = (body.data ? Object.values(body.data)[0] : undefined) as { latestStatusCode?: string; ward?: { name?: string } | null } | null | undefined;
  return { code: data?.latestStatusCode ?? null, ward: data?.ward?.name ?? null };
}

/**
 * คำขอ Admit ที่ค้างเป็นร่าง (drafted) → หน้าต่างบัญชี **Nurse** (context ใหม่ · วิดีโอแยก `video-Nurse/`) เปิดแผง สร้าง Admit Order →
 * เลือกหอถ้าว่าง → (dev-x: กดเลือก วันที่จะรับไว้รักษา ถ้าปุ่มยัง disabled) → ส่งคำขอ → dialog `ยืนยัน` → EditPatientAdmitRequest → สถานะพ้น drafted
 * `page` = หน้าของบัญชีหลัก (ใช้หา browser + อ่านสถานะด้วย `auth`) · ไม่ใส่ `auth` = ยืนยันจาก response ของ mutation อย่างเดียว · คืนหอ + สถานะ
 * SBH Prod 14 พ.ย. 2026: กด ส่งคำขอ ซ้ำในบัญชีแพทย์แค่บันทึกร่าง สถานะไม่เปลี่ยน (ลองแล้ว) · เมนูขวากางค้างบังปุ่มหัวแผง → ย้ายเมาส์ออกก่อนกด
 */
export async function nurseSubmitAdmitDraft(page: Page, visit: ErVisit, auth?: () => string): Promise<{ ward: string; status: string | null }> {
  const browser = page.context().browser();
  if (!browser) throw new Error('ส่งร่างคำขอ Admit: เปิดหน้าต่าง Nurse ไม่ได้ (ไม่มี browser)');
  const nurse = await openPatientAs(browser, 'Nurse', visit.hn, visit);
  try {
    const main = nurse.getByRole('main');
    await nurse.waitForTimeout(2_000);
    await openCarePanel(nurse, 'สร้าง Admit Order', admitPanelReady(nurse));
    await nurse.waitForTimeout(3_000);
    const wardSel = selectAfter(main, /หอผู้ป่วย :/);
    let ward = norm(await wardSel.innerText());
    if (!ward || /^เลือก/.test(ward)) {
      await wardSel.click();
      await expect(options(nurse).first()).toBeVisible({ timeout: 15_000 });
      ward = await pick(options(nurse).first());
      await nurse.waitForTimeout(800);
    }
    // dev-x 14 พ.ย. 2026 (SBH-3931): สำหรับพยาบาล "วันที่จะรับไว้รักษา" แสดงวันนี้ไว้แต่ฟอร์มยังไม่มีค่า → ปุ่มส่งคำขอ disabled จนกว่าจะกดเลือกวันเอง
    const date = main.getByText(/วันที่จะรับไว้รักษา :/).first().locator('xpath=following::input[1]');
    await nurse.mouse.move(700, 600);
    await nurse.waitForTimeout(1_500);
    await expect(async () => {
      if (await admitSubmitButton(nurse).isEnabled()) return;
      if (await date.isVisible().catch(() => false)) {
        await date.click();
        const today = nurse.locator('.ant-picker-dropdown:visible .ant-picker-cell-today').first();
        if (await today.waitFor({ timeout: 3_000 }).then(() => true, () => false)) await today.click();
        else await nurse.keyboard.press('Enter');
        await nurse.waitForTimeout(800);
        await nurse.mouse.move(700, 600);
      }
      await expect(admitSubmitButton(nurse)).toBeEnabled({ timeout: 2_000 });
    }, 'ร่างคำขอ Admit (Nurse): เลือกหอ (+ วันที่จะรับไว้รักษา) แล้วปุ่ม ส่งคำขอ ต้องกดได้').toPass({ timeout: 30_000 });
    const edited = graphqlMutation(nurse, 'EditPatientAdmitRequest', 40_000);
    await admitSubmitButton(nurse).click();
    const dialog = nurse.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
    if (await dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) await dialog.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
    const res = await edited;
    await expectOk(res, 'Nurse ส่งคำขอ Admit');
    const body = (await res.json()) as { data?: Record<string, unknown> | null; errors?: { message: string }[] };
    expect(body.errors, `Nurse ส่งคำขอ Admit ต้องไม่มี error: ${JSON.stringify(body).slice(0, 400)}`).toBeUndefined();
    let { code: status, ward: wardName } = admitResult(body);
    if (auth) {
      await expect.poll(async () => (status = await admitRequestStatus(page, visit.en, auth)), { message: 'Nurse ส่งคำขอ Admit แล้วสถานะต้องพ้น drafted', timeout: 60_000, intervals: [2_000] }).not.toBe('drafted');
    } else if (status) {
      expect(status, 'Nurse ส่งคำขอ Admit แล้วสถานะต้องพ้น drafted').not.toBe('drafted');
    }
    ward = wardName ?? ward;
    test.info().annotations.push({ type: 'คำขอ Admit', description: `HN ${visit.hn}: แพทย์ส่งได้ร่าง (drafted) → Nurse ส่งคำขอ → ${status ?? 'อ่านสถานะไม่ได้'} · หอ ${ward}` });
    return { ward, status };
  } finally {
    await nurse.context().close().catch(() => undefined);
  }
}

/** ตัวเลือกของ dropdown (Ant Design) ที่เปิดอยู่ */
function options(page: Page): Locator {
  return page.locator('.ant-select-dropdown:visible .ant-select-item-option');
}

/** dropdown ที่อยู่ชิดขอบล่างของจอขยับตามการเลื่อนหน้า ตัวเลือกไม่นิ่งให้กด → กดแบบไม่รอให้นิ่งเป็นทางสำรอง */
async function pick(option: Locator): Promise<string> {
  await expect(option).toBeVisible();
  const text = (await option.innerText()).trim();
  await option.click({ timeout: 4_000 }).catch(() => option.click({ force: true }));
  return text;
}

/** select ตัวแรกที่อยู่ถัดจากป้าย `label` (ฟอร์มนี้ไม่ได้ใช้ .ant-form-item) */
function selectAfter(scope: Locator, label: RegExp): Locator {
  return scope.getByText(label).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
}

/**
 * อยู่หน้าผู้ป่วยของ Visit ER: เมนูขวา "สร้าง Admit Order" → การวินิจฉัยเบื้องต้น + อาการสำคัญ → หอผู้ป่วย + จากแผนก
 * (จากแผนก ไม่มีดอกจันแต่ต้องเลือก ไม่งั้นปุ่มส่งคำขอกดไม่ได้) → ปุ่ม `ส่งคำขอ` หัวแผง → ถ้ามี dialog ยืนยัน กดยืนยัน
 * → graphql CreatePatientAdmitRequest · ผู้ป่วยไปอยู่แท็บ ผู้ป่วยรอเตียง
 * ฟอร์มมี 2 หน้าตา: แบบใหม่ป้ายภาษาไทย (dev-x 7 ต.ค. 2026) · แบบเดิมป้ายอังกฤษ + ต้องกด "แบบฟอร์ม" ให้กางก่อน (3 ต.ค. 2026)
 * SBH Prod 14 พ.ย. 2026: ส่งแล้วได้ `drafted` → Nurse ส่งคำขอต่อให้ (nurseSubmitAdmitDraft) · ผู้ป่วยที่มีร่างอยู่แล้ว (รันซ้ำ) → ส่งร่างนั้น ไม่สร้างใหม่
 * `opts.visit` ไม่ใส่ = อ่าน HN / VN / EN จาก URL หน้าผู้ป่วย · `opts.auth` (trackAuthorization) ใส่ได้ = เช็คสถานะผ่าน graphql (ไม่ใส่ = ดูป้ายสถานะในแผง + response)
 */
export async function createAdmitRequest(
  page: Page,
  chiefComplaint: string,
  opts: { visit?: ErVisit; auth?: () => string; /** หอที่ต้องการ (ไม่เจอ = ตัวแรก) */ ward?: RegExp; /** คำค้นในช่องหอก่อนเลือก (รายการหอเป็น virtual list — หอท้ายรายการไม่ถูกวาด) */ wardSearch?: string; /** ข้อความการวินิจฉัยเบื้องต้น (ช่องข้อความ) */ diagnosis?: string } = {},
): Promise<AdmitRequest> {
  const main = page.getByRole('main');
  const visit = opts.visit ?? visitFromUrl(page);
  const sendDraft = async (): Promise<AdmitRequest> => {
    if (!visit) throw new Error('คำขอ Admit เป็นร่าง (drafted) แต่ไม่รู้ HN / EN ของ Visit (URL ไม่ใช่หน้าผู้ป่วย) — ส่ง opts.visit มาด้วย');
    const sent = await nurseSubmitAdmitDraft(page, visit, opts.auth);
    return { diagnosis: '(ร่างเดิม)', ward: sent.ward, fromDepartment: '(ร่างเดิม)', status: sent.status, nurseSubmitted: true };
  };
  // มีร่างค้างอยู่แล้ว → ส่งร่างนั้น
  if (opts.auth && visit && (await admitRequestStatus(page, visit.en, opts.auth)) === 'drafted') return sendDraft();
  await openCarePanel(page, 'สร้าง Admit Order', admitPanelReady(page));
  if (!opts.auth) {
    // ไม่มี auth: ป้ายสถานะคำขอในแผง (มีเฉพาะเมื่อมีคำขออยู่แล้ว · โหลดตามหลังแผง)
    const tag = await admitStatusTag(page).innerText({ timeout: 3_000 }).catch(() => '');
    if (norm(tag) === 'drafted') return sendDraft();
  }

  // dev-x 12 ต.ค. 2026: การวินิจฉัยเบื้องต้น เป็นช่องข้อความ (textbox) · รุ่นก่อนเป็น select ค้นหา ICD10
  let diagnosis = opts.diagnosis ?? 'K30 Dyspepsia';
  const diagnosisText = main.getByRole('textbox', { name: 'การวินิจฉัยเบื้องต้น' });
  if (await diagnosisText.isVisible().catch(() => false)) {
    await diagnosisText.fill(diagnosis);
  } else {
    await selectAfter(main, /การวินิจฉัยเบื้องต้น|Pre-diagnosis/).click();
    await page.keyboard.type('K30');
    // SBH Prod 13 พ.ย. 2026: ค้น ICD10 หมุนโหลดเกิน 20 วินาที
    await expect(options(page).first()).toBeVisible({ timeout: 60_000 });
    diagnosis = await pick(options(page).first());
  }
  await main.getByText(/อาการสำคัญ :|Chief Complaint :/).first().locator('xpath=following::*[self::input or self::textarea][1]').fill(chiefComplaint);

  const expand = main.getByRole('button', { name: 'plus แบบฟอร์ม' });
  if (await expand.isVisible()) await expand.click();
  await selectAfter(main, /หอผู้ป่วย :/).click();
  if (opts.wardSearch) {
    await page.keyboard.type(opts.wardSearch, { delay: 60 });
    await page.waitForTimeout(1_500);
  }
  await expect(options(page).first()).toBeVisible();
  console.log(`    หอที่เลือกได้${opts.wardSearch ? ` (ค้น "${opts.wardSearch}")` : ''}: ${(await options(page).allInnerTexts()).map((t) => t.trim()).slice(0, 12).join(' | ')}`);
  const preferred = opts.ward ? options(page).filter({ hasText: opts.ward }).first() : undefined;
  const ward = await pick(preferred && (await preferred.count()) ? preferred : options(page).first());
  await selectAfter(main, /จากแผนก :/).click();
  await expect(options(page).first()).toBeVisible();
  const emergency = options(page).filter({ hasText: /ฉุกเฉิน|ER|Emergency/i }).first();
  const fromDepartment = await pick((await emergency.count()) ? emergency : options(page).first());
  const submit = main.getByRole('button', { name: /^check( ส่งคำขอ)?$/ }).first();
  await expect(submit, 'กรอก การวินิจฉัยเบื้องต้น + อาการสำคัญ + หอผู้ป่วย + จากแผนก แล้วปุ่มส่งคำขอต้องกดได้').toBeEnabled();

  const dialog = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
  const created = graphqlMutation(page, 'CreatePatientAdmitRequest', 40_000);
  created.catch(() => undefined);
  await submit.click();
  const asked = await Promise.race([dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false), created.then(() => false, () => false)]);
  if (asked) await dialog.getByRole('button', { name: /ยืนยัน/ }).click();
  const res = await created;
  await expectOk(res, 'ส่ง Admit Request');
  const body = (await res.json()) as { data?: Record<string, unknown> | null; errors?: { message: string }[] };
  expect(body.errors, `ส่ง Admit Request ต้องไม่มี error: ${JSON.stringify(body).slice(0, 400)}`).toBeUndefined();
  await expect(dialog).toBeHidden();
  let status = admitResult(body).code;
  if (!status && opts.auth && visit) status = await admitRequestStatus(page, visit.en, opts.auth);
  if (status === 'drafted') {
    const sent = await sendDraft();
    return { ...sent, diagnosis, fromDepartment, ward: sent.ward || ward };
  }
  return { diagnosis, ward, fromDepartment, status };
}

/**
 * มี Admit Request แล้ว: เมนูขวา "จัดการ Admission" → เลือกช่องบังคับตัวแรก (หอผู้ป่วย · Location / แผนก · Admitting Diagnosis K30 · ประเภทการรับ · รับ Admit จาก)
 * **ไม่เลือกเตียง (R30)** → ปุ่ม check ข้างหัวข้อ "ข้อมูล AN" → dialog "ยืนยันการสร้าง AN ?" → ยืนยัน → แจ้งเตือน `บันทึกข้อมูลสำเร็จ “AN <เลข>”` → คืนเลข AN
 * (ขั้นตอนจาก UAT-ER-04 ที่เล่นผ่านบน dev-x 3 ต.ค. 2026 — คำสั่งสร้าง AN ดักจาก API ไม่ได้ ยืนยันจากข้อความแจ้ง)
 */
export async function createAdmissionWithoutBed(page: Page): Promise<string> {
  const main = page.getByRole('main');
  await openCarePanel(page, 'จัดการ Admission', main.getByText('รายละเอียด Admit').first());
  const sticker = main.getByRole('checkbox', { name: 'พิมพ์สติ๊กเกอร์ AN เมื่อบันทึก' });
  if (await sticker.isChecked().catch(() => false)) await sticker.uncheck();
  // dev-x 12 ต.ค. 2026: หอผู้ป่วย / Location / แผนก เติมมาจาก Admit Request · Admitting Diagnosis เป็นช่องข้อความ · ปุ่มบันทึก = `check ส่งข้อมูล` หัวแผง
  // รุ่น 3 ต.ค.: ทุกช่องเป็น select · ปุ่มบันทึก = ปุ่ม check ข้างหัวข้อ "ข้อมูล AN"
  const diagnosisText = main.getByRole('textbox', { name: 'การวินิจฉัยเบื้องต้น' });
  if (await diagnosisText.isVisible().catch(() => false)) await diagnosisText.fill('K30 Dyspepsia');
  for (const label of [/หอผู้ป่วย :/, /Location ที่รับผิดชอบ/, /Admitting Diagnosis :/, /ประเภทการรับ Admit :/, /รับ Admit จาก :/]) {
    const title = main.getByText(label).first();
    if (!(await title.isVisible())) continue;
    if (label.source.includes('Diagnosis') && (await diagnosisText.isVisible().catch(() => false))) continue;
    const select = selectAfter(main, label);
    // ช่องที่มีค่าแล้ว (เติมมาจาก Admit Request) ไม่เลือกใหม่
    if (await select.locator('.ant-select-content-value, .ant-select-selection-item').count()) continue;
    await select.click();
    if (label.source.includes('Diagnosis')) await page.keyboard.type('K30');
    await pick(options(page).first());
  }
  const dialog = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
  const submit = main.getByRole('button', { name: 'check ส่งข้อมูล' });
  if (await submit.isVisible().catch(() => false)) {
    await expect(submit, 'กรอกช่องบังคับครบแล้วปุ่ม ส่งข้อมูล ต้องกดได้').toBeEnabled();
    await submit.click();
  } else await main.getByText('ข้อมูล AN', { exact: true }).locator('xpath=following::button[1]').click();
  if (await dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) await dialog.getByRole('button', { name: /ยืนยัน/ }).first().click();
  const saved = page.getByText(/AN \d{5,}/).first();
  await expect(saved, 'ยืนยันสร้าง AN แล้วต้องมีข้อความแจ้งเลข AN').toBeVisible({ timeout: 30_000 });
  const an = (await saved.innerText()).match(/AN (\d{5,})/)?.[1];
  expect(an, 'อ่านเลข AN จากข้อความแจ้ง').toBeTruthy();
  return an!;
}
