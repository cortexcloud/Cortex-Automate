import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { clearEvidenceMarks, clicked, expected, filled, markEvidence, snapEvidence } from '../helpers/functions/evidence';
import { pickFreeBed } from '../helpers/functions/ipd-admit';
import type { BugDef } from './bizsim';
import { rightMenu } from './station-nur';

// หมวด ADM (Admit 5 ข้อ) ของชีต "Station-OPD BizSim(New)" บน SBH Prod — สำรวจ 4 ธ.ค. 2026 (ตัวสำรวจ adm-explore · HN 6905769 / 6905773 ปิด Visit แล้ว)
// - เมนูขวา EMR OPD "สร้าง Admit Order" → แผง Admit Order: การวินิจฉัยเบื้องต้น (combobox ค้น ICD) · อาการสำคัญ · หมายเหตุถึงพยาบาล ·
//   วันที่จะรับไว้รักษา (วันนี้) · หอผู้ป่วย * · จากแผนก · … · ปุ่ม "ส่งคำขอ" หัวแผง → dialog "ยืนยันการส่ง Admit Request ?" → CreatePatientAdmitRequest
//   OPD ได้ `requested` ทันที (ไม่เป็น drafted แบบ ER) · ICD ที่เลือกเก็บแค่ display (code "")
// - แก้ไขหลังส่ง: ฟอร์มยังพิมพ์ได้ + ส่งคำขอ → "ยืนยันการแก้ไข Admit Request ?" → EditPatientAdmitRequest ตอบ errors "cannot edit admit request in current status" + toast "แก้ไขข้อมูลไม่สำเร็จ"
// - ⋮ เพิ่มเติม → ยกเลิกคำขอ Admit → modal เหตุผล * → ปุ่ม "ยกเลิกคำขอ Admit" → cancelled · หลังยกเลิกแผงค้างคำขอเดิม (ทุกช่อง disabled · ส่งคำขอ disabled) สร้างใหม่ไม่ได้
// - ศูนย์จัดการเตียง แท็บคำขอ Admit → แถว HN → "สร้าง AN" → /cortex/next/patients/<HN>?admitRequestId=<id>&actions=admission&fromApp=admission-center
//   ตารางสิทธิแสดง "H02 - เงินสด เบิกได้" ทั้งที่ Visit OPD เปิดด้วย UC (Visit มี UC + เงินสดเบิกได้) · ประเภทการรับ Admit ตั้งต้น "ผ่าตัดวันเดียวกลับ"

export const ADM_ISSUES = {
  editFail: { title: 'แพทย์แก้ไข Admit Request ที่ส่งแล้วไม่ได้ (cannot edit admit request in current status)', module: 'Admit Order / แก้ไขคำขอ', type: 'Bug', priority: 'High' },
  recreateBlocked: { title: 'ยกเลิก Admit Request แล้วส่งคำขอใหม่ไม่ได้ (แผงค้างคำขอที่ยกเลิก ปุ่มส่งคำขอกดไม่ได้)', module: 'Admit Order / ยกเลิกคำขอ', type: 'Bug', priority: 'High' },
  coverageWrong: { title: 'สร้าง AN แล้วสิทธิแสดงเป็นเงินสดเบิกได้ ไม่ตรงกับสิทธิ UC ของ Visit OPD', module: 'ศูนย์จัดการเตียง / สร้าง AN', type: 'Bug', priority: 'Low' },
} satisfies Record<string, BugDef>;

export const ADMIT = {
  dxSearch: 'K30',
  complaint: 'ปวดท้องรุนแรง อาเจียน รับไว้สังเกตอาการ (ทดสอบ E2E)',
  ward: /หออายุรกรรม ชาย/,
  wardSearch: 'อายุรกรรม',
  department: /^อายุรกรรม$/,
  admitFrom: /^OPD ใน รพ\.$/,
};

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
export const options = (page: Page): Locator => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
export const selectAfter = (scope: Locator, label: RegExp): Locator =>
  scope.getByText(label).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
const textAfter = (scope: Locator, label: RegExp): Locator =>
  scope.getByText(label).first().locator('xpath=following::*[self::input or self::textarea][1]');

export const admitPanel = (page: Page): Locator => page.getByRole('main');
export const admitSubmit = (page: Page): Locator => page.getByRole('main').getByRole('button', { name: /^check( ส่งคำขอ)?$/ }).first();
export const admitMore = (page: Page): Locator => page.getByRole('main').getByRole('button', { name: 'เพิ่มเติม' }).first();
export const admitStatusTag = (page: Page): Locator => page.getByRole('main').getByText(/^(drafted|requested|booked|admitted|cancelled|rejected)$/).first();
export const diagnosisBox = (page: Page): Locator => page.getByRole('main').getByRole('combobox', { name: 'การวินิจฉัยเบื้องต้น' });
export const complaintBox = (page: Page): Locator => textAfter(page.getByRole('main'), /อาการสำคัญ :/);
export const noteToNurseBox = (page: Page): Locator => page.getByRole('main').getByText(/หมายเหตุถึงพยาบาล :/).first().locator('xpath=following::textarea[1]');

export interface AdmitInfo { id: number; status: string; chiefComplaint: string; noteToNurse: string; updatedAt: string }

/** คำขอ Admit ล่าสุดของ EN (graphql) */
export async function latestAdmit(page: Page, auth: () => string, en: string): Promise<AdmitInfo | null> {
  const r = await page.request.post('/cortex-api/graphql', {
    headers: { authorization: auth() },
    data: { query: 'query Q($en: String!) { latestPatientAdmitRequest(en: $en) { id latestStatusCode chiefComplaint noteToNurse updatedAt } }', variables: { en } },
  });
  const x = ((await r.json()) as { data?: { latestPatientAdmitRequest?: { id: number; latestStatusCode: string; chiefComplaint: string; noteToNurse: string; updatedAt: string } | null } }).data?.latestPatientAdmitRequest;
  return x ? { id: x.id, status: x.latestStatusCode, chiefComplaint: x.chiefComplaint ?? '', noteToNurse: x.noteToNurse ?? '', updatedAt: x.updatedAt ?? '' } : null;
}

/** เมนูขวา สร้าง Admit Order → รอแผง */
export async function openAdmitPanel(page: Page) {
  await rightMenu(page, 'สร้าง Admit Order');
  await expect(page.getByRole('main').getByText(/^(รายละเอียดการรับไว้รักษา|Admit Request Form)$/).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  await page.mouse.move(700, 600);
}

/** กรอกฟอร์ม: การวินิจฉัยเบื้องต้น (ICD) + อาการสำคัญ → คืน locator ไว้วงหลักฐาน */
export async function fillAdmitDetail(page: Page, complaint = ADMIT.complaint): Promise<{ dx: string; fields: Locator[] }> {
  const dxBox = diagnosisBox(page);
  await dxBox.click();
  await page.keyboard.type(ADMIT.dxSearch, { delay: 50 });
  await expect(options(page).first()).toBeVisible({ timeout: 60_000 });
  const dx = norm(await options(page).first().innerText());
  await options(page).first().click();
  await complaintBox(page).fill(complaint);
  return { dx, fields: [dxBox, complaintBox(page)] };
}

/** กรอกแบบฟอร์มคำขอรับไว้รักษา: หอผู้ป่วย + จากแผนก (วันที่จะรับไว้รักษา = วันนี้ตั้งต้น) */
export async function fillAdmitForm(page: Page): Promise<{ ward: string; department: string; fields: Locator[] }> {
  const main = page.getByRole('main');
  const wardSel = selectAfter(main, /หอผู้ป่วย :/);
  await wardSel.click();
  await page.keyboard.type(ADMIT.wardSearch, { delay: 60 });
  await page.waitForTimeout(1_500);
  const w = options(page).filter({ hasText: ADMIT.ward }).first();
  const ward = norm(await ((await w.count()) ? w : options(page).first()).innerText());
  await ((await w.count()) ? w : options(page).first()).click();
  await page.waitForTimeout(800);
  const deptSel = selectAfter(main, /จากแผนก :/);
  await deptSel.click();
  await expect(options(page).first()).toBeVisible({ timeout: 15_000 });
  const d = options(page).filter({ hasText: ADMIT.department }).first();
  const department = norm(await ((await d.count()) ? d : options(page).first()).innerText());
  await ((await d.count()) ? d : options(page).first()).click();
  await page.mouse.move(700, 600);
  await page.waitForTimeout(800);
  const date = main.getByText(/วันที่จะรับไว้รักษา :/).first().locator('xpath=following::input[1]');
  return { ward, department, fields: [date, wardSel, deptSel] };
}

/** response ของ mutation graphql ที่ postData มีคำ `field` */
export function gqlResponse(page: Page, field: string, timeout = 40_000): Promise<Response | null> {
  return page.waitForResponse((r) => r.url().includes('/graphql') && (r.request().postData() ?? '').includes(field), { timeout }).catch(() => null);
}

/** กด ส่งคำขอ → dialog ยืนยัน → คืน { dialogText, body } ของ mutation `field` (create / edit) */
export async function pressSubmit(page: Page, field: 'createPatientAdmitRequest' | 'editPatientAdmitRequest', beforeShot: string): Promise<{ dialogText: string; body: string; toast: string }> {
  await page.mouse.move(700, 600);
  await page.waitForTimeout(500);
  const submit = admitSubmit(page);
  await expect(submit, 'ปุ่ม ส่งคำขอ ต้องกดได้').toBeEnabled({ timeout: 15_000 });
  const res = gqlResponse(page, field);
  await submit.click();
  const dialog = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
  let dialogText = '';
  if (await dialog.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false)) {
    // dialog มีแอนิเมชันขยาย — วงกรอบทันทีได้ toBeInViewport ไม่ผ่าน (ADM-001 รอบ 1) → รอให้นิ่งก่อน
    await page.waitForTimeout(1_200);
    dialogText = norm(await dialog.innerText());
    const ok = dialog.getByRole('button', { name: 'ยืนยัน', exact: true });
    await markEvidence(expected(page.getByText(/ยืนยันการ(ส่ง|แก้ไข) Admit Request/).filter({ visible: true }).first()), clicked(ok));
    await snapEvidence(page, beforeShot);
    await clearEvidenceMarks(page);
    await ok.click();
  }
  const r = await res;
  const body = r ? await r.text() : '(ไม่มีคำขอส่งออก)';
  const toastLoc = page.locator('.ant-message-notice, .ant-notification-notice').first();
  const toast = norm(await toastLoc.innerText({ timeout: 6_000 }).catch(() => ''));
  return { dialogText, body, toast };
}

/** สร้างคำขอ Admit ครบขั้น (ใช้เป็นขั้นเตรียมของ ADM-002–005) → คืน id */
export async function createOpdAdmitRequest(page: Page, auth: () => string, en: string): Promise<{ id: number; status: string; ward: string }> {
  await openAdmitPanel(page);
  await fillAdmitDetail(page);
  const f = await fillAdmitForm(page);
  const r = await pressSubmit(page, 'createPatientAdmitRequest', 'ก่อนกด — ยืนยันส่ง Admit Request');
  expect(r.body, `ส่ง Admit Request: ${r.body.slice(0, 300)}`).toContain('"createPatientAdmitRequest":{');
  const info = await latestAdmit(page, auth, en);
  return { id: info?.id ?? 0, status: info?.status ?? '?', ward: f.ward };
}

/** ยกเลิกคำขอ Admit ผ่านหน้าจอ (⋮ เพิ่มเติม → ยกเลิกคำขอ Admit → เหตุผล → ยืนยัน) */
export async function cancelAdmitUi(page: Page, reason: string): Promise<{ body: string; modal: string }> {
  await page.mouse.move(700, 600);
  await page.waitForTimeout(500);
  const more = admitMore(page);
  await more.click();
  const item = page.locator('.ant-dropdown:visible').getByText(/ยกเลิกคำขอ Admit/).first();
  await expect(item).toBeVisible({ timeout: 8_000 });
  await item.click();
  const modal = page.locator('.ant-modal:visible').filter({ hasText: 'ยกเลิกคำขอ Admit' }).last();
  await expect(modal).toBeVisible({ timeout: 10_000 });
  const box = modal.locator('textarea').first();
  await box.fill(reason);
  const ok = modal.getByRole('button', { name: 'ยกเลิกคำขอ Admit' });
  await markEvidence(filled(box, reason), clicked(ok));
  await snapEvidence(page, 'ก่อนกด — ยกเลิกคำขอ Admit');
  await clearEvidenceMarks(page);
  const res = gqlResponse(page, 'cancelPatientAdmitRequest');
  await ok.click();
  const r = await res;
  return { body: r ? await r.text() : '(ไม่มีคำขอส่งออก)', modal: norm(await modal.innerText().catch(() => '')) };
}

/** เก็บกวาด: ยกเลิกคำขอที่ยังค้าง requested (ยิง mutation เดียวกับหน้าจอ) */
export async function cancelAdmitApi(page: Page, auth: () => string, id: number, reason = 'เก็บกวาดข้อมูลทดสอบ E2E Station-OPD ADM'): Promise<string> {
  const r = await page.request.post('/cortex-api/graphql', {
    headers: { authorization: auth() },
    data: { query: 'mutation C($id: Int!, $input: CancelPatientAdmitRequestInput!) { cancelPatientAdmitRequest(id: $id, input: $input) { id latestStatusCode } }', variables: { id, input: { reason } } },
  });
  return `ยกเลิกคำขอ Admit ${id} → ${(await r.text()).slice(0, 160)}`;
}

/** ศูนย์จัดการเตียง แท็บคำขอ Admit → แถวของ HN */
export async function admitRequestRow(page: Page, hn: string): Promise<Locator> {
  await page.goto('/cortex/admission-center/admission-management?tab=admit-request-list');
  const row = page.getByRole('main').getByRole('row').filter({ hasText: hn }).first();
  await expect(row, `คำขอ Admit ของ HN ${hn} ต้องขึ้นที่ศูนย์จัดการเตียง`).toBeVisible({ timeout: 120_000 });
  await row.scrollIntoViewIfNeeded();
  return row;
}

/** แถว HN → สร้าง AN → หน้า จัดการ Admission (ยังไม่บันทึก) · คืนข้อความตารางสิทธิ */
export async function openCreateAn(page: Page, hn: string): Promise<{ coverage: string; coverageRow: Locator; row: string }> {
  const row = await admitRequestRow(page, hn);
  const rowText = norm(await row.innerText());
  const btn = row.getByRole('button', { name: 'สร้าง AN' });
  await markEvidence(expected(row), clicked(btn));
  await snapEvidence(page, 'ก่อนกด — สร้าง AN จากคำขอ Admit');
  await clearEvidenceMarks(page);
  await btn.click();
  await page.waitForURL(/admitRequestId=/, { timeout: 60_000 });
  const main = page.getByRole('main');
  await main.getByText('รายละเอียด Admit').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(4_000);
  const coverageRow = main.getByRole('row').filter({ hasText: /^\s*\d+/ }).filter({ hasText: /H\d\d\s*-/ }).first();
  const coverage = norm(await coverageRow.innerText({ timeout: 20_000 }).catch(() => ''));
  return { coverage, coverageRow, row: rowText };
}

/**
 * หน้า จัดการ Admission: ไม่พิมพ์สติ๊กเกอร์ · เลขเตียง SBHAUTO ว่าง (Prod) · รับ Admit จาก = OPD ใน รพ. → ส่งข้อมูล → ยืนยัน → เลข AN
 * (อ่านเลขจาก response ของ mutation / toast "AN <เลข>")
 */
export async function submitCreateAn(page: Page, opts: { opdCharges?: boolean; skipBed?: boolean } = {}): Promise<{ an: string; bed: string; toast: string; body: string }> {
  const main = page.getByRole('main');
  if (opts.opdCharges) {
    // CSH-012: ติ๊ก "มีค่าใช้จ่าย OPD" (ให้ค่าใช้จ่าย OPD ไปรอย้ายที่การเงิน)
    const opd = main.getByRole('checkbox', { name: /มีค่าใช้จ่าย OPD/ });
    if (!(await opd.isChecked().catch(() => false))) await opd.check();
    await expect(opd).toBeChecked();
  }
  const sticker = main.getByRole('checkbox', { name: 'พิมพ์สติ๊กเกอร์ AN เมื่อบันทึก' });
  if (await sticker.isChecked().catch(() => false)) await sticker.uncheck();
  const bedSel = selectAfter(main, /^เลขเตียง :/);
  let bed = norm(await bedSel.innerText());
  // skipBed: ช่องเลขเตียงไม่บังคับ — ไม่จองเตียงตอนสร้าง AN (SBH Dev 21 ธ.ค. 2026 หอไม่มี SBHAUTO · ไปเลือกตอนลงเตียงที่หอ)
  if (opts.skipBed) bed = /^\s*เลือก\s*$/.test(bed) ? '' : bed;
  else if (!/SBHAUTO-/.test(bed)) {
    await bedSel.click();
    bed = await pickFreeBed(page);
    if (!/SBHAUTO-/.test(bed)) throw new Error(`ไม่มีเตียง SBHAUTO ว่าง (ได้ ${bed}) — หยุดก่อนจองเตียงจริง`);
    await page.waitForTimeout(800);
  }
  const fromSel = selectAfter(main, /^รับ Admit จาก :/);
  if (/^\s*เลือก\s*$/.test(await fromSel.innerText())) {
    await fromSel.click();
    await expect(options(page).first()).toBeVisible({ timeout: 15_000 });
    const o = options(page).filter({ hasText: ADMIT.admitFrom }).first();
    await ((await o.count()) ? o : options(page).first()).click();
    await page.waitForTimeout(800);
  }
  const submit = main.getByRole('button', { name: 'check ส่งข้อมูล' });
  await expect(submit).toBeEnabled({ timeout: 15_000 });
  await markEvidence(filled(bedSel, bed), filled(fromSel), clicked(submit));
  await snapEvidence(page, 'ก่อนกด — ส่งข้อมูลสร้าง AN');
  await clearEvidenceMarks(page);
  const bodies: string[] = [];
  const onRes = async (r: Response) => {
    if (!r.url().includes('/graphql') || r.request().method() !== 'POST') return;
    const pd = r.request().postData() ?? '';
    if (/mutation/.test(pd) && /dmission/i.test(pd)) bodies.push(await r.text().catch(() => ''));
  };
  page.on('response', onRes);
  await submit.click();
  const dialog = page.getByRole('dialog').filter({ hasText: /ยืนยัน/ });
  if (await dialog.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) await dialog.getByRole('button', { name: /ยืนยัน/ }).first().click();
  let an = '';
  let toast = '';
  await expect.poll(async () => {
    const t = page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /AN/ }).first();
    toast = norm(await t.innerText({ timeout: 500 }).catch(() => toast));
    an = toast.match(/AN\D{0,3}(\d{5,})/)?.[1] ?? bodies.join(' ').match(/"an"\s*:\s*"(\d+)"/)?.[1] ?? '';
    return an;
  }, { timeout: 90_000, intervals: [1_000], message: 'สร้าง AN ต้องได้เลข AN (toast / response)' }).not.toBe('');
  page.off('response', onRes);
  return { an, bed, toast, body: bodies.join(' ').slice(0, 400) };
}
