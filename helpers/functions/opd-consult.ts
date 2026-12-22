import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { expectOk } from './er';

// รายการปรึกษาแพทย์ของผู้ป่วยนอก — การ์ด SBH-1117 (dev-x 16 ต.ค. 2026 · ไฟล์แอป index-AcFNiQ7-.js)
// /cortex/opd/consult-request-list (ต้องเลือกหน่วยบริการผู้ป่วยนอกก่อน) · แท็บ รับ Consult / ส่ง Consult
// แถบตัวกรอง (.ant-select ตามลำดับ): 0 ค้นหา ชื่อผู้ป่วย (autocomplete — ตัวเลือกแสดงแค่ชื่อ ค่า = HN) · 1 ความเร่งด่วน · 2 คลินิก · 3 จุดบริการ · 4 แพทย์ผู้ร้องขอ · 5 ผู้รับปรึกษา
// ค่าตั้งต้น: ช่วงวันที่ = วันนี้ · รับ Consult ใส่ผู้รับปรึกษา = ตัวเอง · ส่ง Consult ใส่แพทย์ผู้ร้องขอ = ตัวเอง · ปุ่ม Clear ล้างทุกช่องรวมช่วงวันที่
// SBH Dev 9 ธ.ค. 2026 (index-BXc2jxlc.js · Retest SBH-1117): เพิ่มช่อง "แผนกผู้รับ" → ลำดับใหม่ 0 ชื่อผู้ป่วย · 1 ความเร่งด่วน · 2 แผนกผู้รับ · 3 คลินิก · 4 จุดบริการ · 5 แพทย์ผู้ร้องขอ · 6 ผู้รับปรึกษา
//   ช่องแพทย์ของตัวเองไม่แสดงค่า (แต่คำขอยังส่ง authorizedPractitionerIds / targetPractitionerIds ของตัวเอง) · ตารางเพิ่มคอลัมน์ ประเภทการรับบริการ / AN/VN + แท็บย่อย รอตอบกลับ / เสร็จสิ้น
//   → อ่านแถวตามชื่อหัวคอลัมน์ (readConsultRows) ไม่ใช้เลขตำแหน่ง

const dropdownOptions = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');

/** คอลัมน์ของตาราง (dev-x ต.ค. 2026 — รุ่นหลังมีคอลัมน์เพิ่ม · readConsultRows จับตามชื่อหัว) */
export const CONSULT_COLUMNS = ['ความเร่งด่วน', 'วันที่ต้องการผล', 'HN', 'ชื่อ-นามสกุลผู้ป่วย', 'ขอปรึกษา', 'แพทย์ผู้ให้คำปรึกษา', 'Consult Problem', 'ผู้ส่ง', 'จากแผนก', 'วันส่งปรึกษา', 'สถานะ'] as const;

export async function gotoConsultList(page: Page) {
  await page.goto('/cortex/opd/consult-request-list');
  await expect(consultNameSearch(page)).toBeVisible({ timeout: 120_000 });
}

export const consultTab = (page: Page, name: 'รับ Consult' | 'ส่ง Consult') => page.getByRole('tab', { name });
export const consultNameSearch = (page: Page) => page.getByRole('main').getByPlaceholder('ค้นหา ชื่อผู้ป่วย');
/** ช่องตัวกรองลำดับที่ n ของแถบตัวกรอง (ดูลำดับด้านบน) */
export const consultFilter = (page: Page, index: number) => page.getByRole('main').locator('.ant-select').nth(index);
/** ลำดับของช่อง "แพทย์ผู้ร้องขอ" / "ผู้รับปรึกษา" — หาจากข้อความของแถบตัวกรอง (รุ่นที่มี "แผนกผู้รับ" เลื่อนไป 1 ช่อง) */
async function doctorFilterIndex(page: Page, which: 'แพทย์ผู้ร้องขอ' | 'ผู้รับปรึกษา') {
  const hasDept = await page.getByRole('main').getByText('แผนกผู้รับ').first().isVisible().catch(() => false);
  return (which === 'แพทย์ผู้ร้องขอ' ? 4 : 5) + (hasDept ? 1 : 0);
}
export const requesterFilter = (page: Page) => consultFilter(page, 4);
export const requesterFilterAt = async (page: Page) => consultFilter(page, await doctorFilterIndex(page, 'แพทย์ผู้ร้องขอ'));
export const consultantFilterAt = async (page: Page) => consultFilter(page, await doctorFilterIndex(page, 'ผู้รับปรึกษา'));
// ตารางมีชุดแถวซ่อนซ้ำ (ตารางของคอลัมน์ตรึง) → ใช้เฉพาะแถวที่มองเห็น
export const consultRows = (page: Page) => page.getByRole('main').locator('tr.ant-table-row').filter({ visible: true });
export const consultClear = (page: Page) => page.getByRole('main').getByRole('button', { name: /Clear/ });

/** รอคำตอบของ query ConsultRequests ที่ตัวกรองตรงเงื่อนไข (คืน response + ตัวกรองที่ส่ง) */
export function waitConsultRequests(page: Page, match: (filter: Record<string, unknown>) => boolean, timeout = 30_000): Promise<{ res: Response; filter: Record<string, unknown> }> {
  let filter: Record<string, unknown> = {};
  const p = page
    .waitForResponse((res) => {
      const post = res.request().postData() ?? '';
      if (!res.url().endsWith('/cortex-api/graphql') || !/query ConsultRequests\(/.test(post)) return false;
      const f = (JSON.parse(post).variables?.filter ?? {}) as Record<string, unknown>;
      if (!match(f)) return false;
      filter = f;
      return true;
    }, { timeout })
    .then(async (res) => {
      await expectOk(res, 'อ่านรายการปรึกษาแพทย์');
      return { res, filter };
    });
  p.catch(() => undefined);
  return p;
}

export interface ConsultRowInfo {
  hn: string;
  patient: string;
  consultant: string;
  sender: string;
  status: string;
}

/** อ่านแถวที่แสดงในตาราง */
export async function readConsultRows(page: Page): Promise<ConsultRowInfo[]> {
  return consultRows(page).evaluateAll((rows) =>
    rows.map((row) => {
      const cells = Array.from(row.querySelectorAll('td')).map((td) => (td as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
      // หัวคอลัมน์ของตารางเดียวกัน (มีคอลัมน์เพิ่มตามรุ่น) → หาตำแหน่งจากชื่อหัว
      const heads = Array.from((row.closest('.ant-table') ?? row.closest('table'))?.querySelectorAll('.ant-table-thead th, thead th') ?? []).map((th) => (th as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
      const at = (name: string, fallback: number) => {
        const i = heads.findIndex((h) => h.startsWith(name));
        return cells[i >= 0 ? i : fallback] ?? '';
      };
      return { hn: at('HN', 2), patient: at('ชื่อ-นามสกุลผู้ป่วย', 3), consultant: at('แพทย์ผู้ให้คำปรึกษา', 5), sender: at('ผู้ส่ง', 7), status: at('สถานะ', 10) };
    }),
  );
}

/** พิมพ์ในช่องค้นหาชื่อผู้ป่วย → รอตัวเลือก → คืน locator ของตัวเลือกที่ชื่อตรง + ข้อความของทุกตัวเลือก */
export async function typePatientName(page: Page, query: string, fullName: string): Promise<{ option: Locator; texts: string[] }> {
  const box = consultNameSearch(page);
  const option = dropdownOptions(page).filter({ hasText: fullName }).first();
  // ตัวเลือกบางครั้งขึ้นช้า (ค้นผู้ป่วยทั้งระบบ) → พิมพ์ใหม่จนขึ้น
  await expect(async () => {
    await box.click();
    await box.fill('');
    await box.pressSequentially(query, { delay: 30 });
    await expect(option).toBeVisible({ timeout: 10_000 });
  }, `ต้องมีตัวเลือก "${fullName}" หลังพิมพ์ "${query}"`).toPass({ timeout: 60_000 });
  return { option, texts: (await dropdownOptions(page).allInnerTexts()).map((t) => t.trim()) };
}

/** เลือกแพทย์ในช่องตัวกรองแบบหลายค่า (เช่น แพทย์ผู้ร้องขอ) — ล้างค่าที่มีก่อน */
export async function chooseDoctorFilter(page: Page, select: Locator, search: string, name: RegExp): Promise<string> {
  const removes = select.locator('.ant-select-selection-item-remove');
  while (await removes.count()) await removes.first().click();
  const option = dropdownOptions(page).filter({ hasText: name }).first();
  await expect(async () => {
    await select.click();
    await select.locator('input').fill(search);
    await expect(option).toBeVisible({ timeout: 8_000 });
  }, `ช่องแพทย์ต้องมีตัวเลือก ${name}`).toPass({ timeout: 45_000 });
  const text = (await option.innerText()).trim();
  await option.click();
  await page.keyboard.press('Escape');
  return text;
}

/** หน้าผู้ป่วย OPD → เมนูขวา Consult → เลือกแพทย์ขอปรึกษา → Consult Problem → บันทึก (คืนคำขอที่สร้าง) */
export async function sendConsultFromOpd(page: Page, doctor: { search: string; name: RegExp }, problem: string, careMenu: (page: Page, name: string, ready: Locator) => Promise<void>, beforeSave?: (save: Locator) => Promise<void>) {
  const main = page.getByRole('main');
  await careMenu(page, 'Consult', main.getByRole('heading', { name: 'Consult', exact: true }));
  // SBH Dev 9 ธ.ค. 2026 (index-BXc2jxlc.js): ฟอร์มรุ่นใหม่ช่องชื่อ "แพทย์รับปรึกษา" (+ แผนกผู้รับ / คลินิก · ผู้ร้องขอล็อกเป็นตัวเอง) — เดิม "แพทย์ขอปรึกษา"
  const doctorBox = main.getByRole('combobox', { name: /แพทย์(ขอ|รับ)ปรึกษา/ }).filter({ visible: true }).first();
  const option = dropdownOptions(page).filter({ hasText: doctor.name }).first();
  await expect(async () => {
    await page.keyboard.press('Escape');
    await doctorBox.click();
    await doctorBox.fill(doctor.search);
    await expect(option).toBeVisible({ timeout: 5_000 });
    await option.click();
    await expect(main).toContainText(new RegExp(`แพทย์(ขอ|รับ)ปรึกษา[\\s\\S]{0,40}${doctor.name.source}`), { timeout: 4_000 });
  }, `เลือกแพทย์ขอปรึกษา ${doctor.name}`).toPass({ timeout: 60_000 });
  // ช่อง Consult Problem เป็น editor — fill() ไม่ติด (ส่งไปเป็น <p></p>) → คลิกแล้วพิมพ์
  // หน้า Visit OPD มี editor ของแผงอื่น (OPD Note) → ใช้ editor ถัดจากป้าย "Consult Problem" (แบบ requestConsult)
  const problemLabel = main.getByText('Consult Problem', { exact: true }).filter({ visible: true });
  const editor = (await problemLabel.count())
    ? problemLabel.last().locator('xpath=following::*[@contenteditable="true"][1]')
    : main.locator('[contenteditable="true"]').last();
  const typeProblem = async () => {
    await editor.scrollIntoViewIfNeeded();
    await editor.click();
    await page.keyboard.press('Control+A'); // ทำต่อกับรายเดิม: แบบร่างค้างข้อความเดิม → พิมพ์ทับ
    await page.keyboard.type(problem);
    await expect(editor).toHaveText(problem);
  };
  await typeProblem();
  const save = main.getByRole('button', { name: 'save บันทึก' }).filter({ visible: true }).last();
  await beforeSave?.(save);
  // SBH Prod 9 ธ.ค. 2026: หน้า Visit OPD โหลดใหม่ทั้งหน้า (OPD Note / แผง Consult ขึ้น Loading) ตอนกดบันทึก → ไม่มีคำขอส่งออก
  // → รอให้แผงนิ่ง แล้วกดซ้ำ (ยังไม่มี CreateConsultRequest = ยังไม่ได้สร้าง จึงกดซ้ำได้ไม่ซ้อน)
  let res: Response | undefined;
  for (let attempt = 1; attempt <= 3 && !res; attempt++) {
    if (attempt > 1) {
      await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
      await expect(doctorBox).toBeVisible({ timeout: 30_000 });
      await expect(main).toContainText(new RegExp(`แพทย์(ขอ|รับ)ปรึกษา[\\s\\S]{0,40}${doctor.name.source}`), { timeout: 10_000 });
      if (!((await editor.textContent()) ?? '').includes(problem)) await typeProblem();
      console.log(`    กดบันทึก Consult ซ้ำ (รอบ ${attempt}) — รอบก่อนไม่มีคำขอ CreateConsultRequest`);
    }
    const saved = page.waitForResponse((r) => /mutation CreateConsultRequest/.test(r.request().postData() ?? ''), { timeout: 15_000 }).catch(() => undefined);
    await save.click();
    res = await saved;
  }
  if (!res) throw new Error('กดบันทึก Consult 3 รอบแล้วไม่มีคำขอ CreateConsultRequest ส่งออก');
  await expectOk(res, 'บันทึกคำขอ Consult');
  const body = (await res.json()) as { data?: { createConsultRequest?: { id?: number; hn?: string; sourceType?: string; latestStatusCode?: string } }; errors?: { message: string }[] };
  const created = body.data?.createConsultRequest;
  expect(created, `ส่ง Consult ไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body).slice(0, 300)}`).toBeTruthy();
  return created!;
}
