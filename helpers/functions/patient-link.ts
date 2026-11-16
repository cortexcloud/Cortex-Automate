import { expect, type FrameLocator, type Locator, type Page, type Response } from '@playwright/test';

// เชื่อมโยงผู้ป่วย (Merge HN) ที่หน้าเวชระเบียน — SBH-3932 (dev-x 16 พ.ย. 2026 · reception index-Bb2pztip.js · cortex index-R5rfFoN7.js)
// หน้า `/cortex/next/patients/<HN>?views=patientInfo` → iframe `/reception/embedded/patients/<HN>/info`
// ปุ่ม ⋮ (`popover-trigger-btn`) → "เชื่อมโยงผู้ป่วย" → dialog (testid: link-patient-search · result-row-<HN> · role-primary / role-secondary ·
// merge-reason · cancel-button · confirm-button) → `POST /cortex-api/patient/merge` · ยกเลิกการเชื่อมโยง = `POST /cortex-api/patient/unmerge`
// ข้อมูลการเชื่อมโยง: `GET /cortex-api/patient/<HN>/links` → { role: NONE | PRIMARY | SECONDARY, secondaries: [...] }

export const receptionFrameOf = (page: Page): FrameLocator => page.frameLocator('iframe').first();

/** เปิดหน้าข้อมูลผู้ป่วยในเวชระเบียน แล้วรอหัวข้อมูลผู้ป่วยใน iframe แสดง HN */
export async function gotoPatientInfo(page: Page, hn: string): Promise<FrameLocator> {
  const fr = receptionFrameOf(page);
  await expect(async () => {
    await page.goto(`/cortex/next/patients/${hn}?views=patientInfo`);
    // HN อยู่บนแถบหัวของหน้าหลัก (ไม่อยู่ใน iframe) · iframe โหลดครบเมื่อเห็นปุ่ม ⋮ + ปุ่มแก้ไขข้อมูลผู้ป่วย
    await expect(page.getByText(`HN ${hn}`, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
    await expect(fr.getByTestId('popover-trigger-btn').first()).toBeVisible({ timeout: 60_000 });
    await expect(fr.getByRole('button', { name: /แก้ไขข้อมูลผู้ป่วย/ }).first()).toBeVisible({ timeout: 30_000 });
  }, `เปิดเวชระเบียน HN ${hn}`).toPass({ timeout: 200_000 });
  return fr;
}

export const linkDialog = (page: Page): Locator => receptionFrameOf(page).getByRole('dialog');

/** ⋮ → เชื่อมโยงผู้ป่วย → dialog */
export async function openLinkDialog(page: Page): Promise<Locator> {
  const fr = receptionFrameOf(page);
  await fr.getByTestId('popover-trigger-btn').first().click();
  await fr.getByText('เชื่อมโยงผู้ป่วย', { exact: true }).first().click();
  const dlg = linkDialog(page);
  await expect(dlg.getByTestId('link-patient-search')).toBeVisible({ timeout: 30_000 });
  return dlg;
}

/** ค้น HN อีกฝั่งใน dialog แล้วเลือกแถวนั้น · เลือกบทบาทของผู้ป่วยปัจจุบัน · กรอกเหตุผล (ยังไม่กดเชื่อมโยง) */
export async function fillLinkDialog(page: Page, input: { otherHn: string; currentRole: 'primary' | 'secondary'; reason: string }): Promise<Locator> {
  const dlg = linkDialog(page);
  const search = dlg.getByTestId('link-patient-search');
  await search.click();
  await search.fill('');
  await search.fill(input.otherHn);
  const row = dlg.getByTestId(`result-row-${input.otherHn}`);
  await expect(row).toBeVisible({ timeout: 30_000 });
  await row.click();
  await dlg.getByTestId(`role-${input.currentRole}`).click();
  await dlg.getByTestId('merge-reason').fill(input.reason);
  return dlg;
}

/** กด เชื่อมโยง แล้วรอคำตอบของ POST /patient/merge (คืน response ไม่ว่าสำเร็จหรือไม่) */
export async function submitLink(page: Page): Promise<Response> {
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/cortex-api\/patient\/merge$/.test(new URL(r.url()).pathname), { timeout: 60_000 });
  await linkDialog(page).getByTestId('confirm-button').click();
  return res;
}

/** ข้อความของหน้าต่างเชื่อมโยง (reception `/reception/assets/locale/th/link-patient.json` dev-x 16 พ.ย. 2026) */
export const LINK_TEXT = {
  summary: (primaryHn: string, secondaryHn: string) => `HN ${primaryHn} คงเป็นหลัก (Primary) · HN ${secondaryHn} จะถูกล็อกและเชื่อมไปยังหลัก (Secondary)`,
  blockerHeading: 'ไม่สามารถเชื่อมโยงได้ กรุณาจัดการรายการต่อไปนี้ก่อน:',
  openVisit: (vn: string) => `Visit ที่ยังไม่ปิด (VN: ${vn})`,
  openAdmission: (an: string) => `Admission ที่ยังไม่จำหน่าย (AN: ${an})`,
  openAccount: 'บัญชีค่าใช้จ่ายที่ยังไม่ปิด (Ref:',
  crossBranch: 'ผู้ป่วยอยู่คนละสาขา ไม่สามารถเชื่อมโยงได้',
  chainNotAllowed: 'ผู้ป่วยมีการเชื่อมโยงอยู่แล้ว ไม่สามารถเชื่อมโยงซ้อนได้',
  differentCid: 'เลขบัตรประชาชนไม่ตรงกัน',
  success: 'เชื่อมโยงผู้ป่วยสำเร็จ',
  secondaryLocked: (primaryHn: string) => `ถูกล็อก · ผู้ป่วยหลัก HN ${primaryHn}`,
  primaryCount: (n: number) => `เชื่อมโยง ${n} ราย`,
  redirected: (primaryHn: string) => `HN นี้ถูกผูกกับ HN หลัก ${primaryHn}`,
  unlinkSuccess: 'ยกเลิกการเชื่อมโยงผู้ป่วยสำเร็จ',
};

/** HN หลัก: ⋮ → จัดการการเชื่อมโยง → หน้าต่าง "ผู้ป่วยที่เชื่อมโยง" (แถวละ HN รอง · ปุ่ม ดูเวชระเบียน / ยกเลิกการเชื่อมโยง) */
export async function openManageLinks(page: Page): Promise<Locator> {
  const fr = receptionFrameOf(page);
  await fr.getByTestId('popover-trigger-btn').first().click();
  await fr.getByText('จัดการการเชื่อมโยง', { exact: true }).first().click();
  const dlg = fr.getByRole('dialog').filter({ hasText: 'ผู้ป่วยที่เชื่อมโยง' });
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  return dlg;
}

/** กดยืนยันในหน้าต่าง "ยกเลิกการเชื่อมโยงผู้ป่วย" (กรอกเหตุผลก่อน) → รอ POST /patient/unmerge */
export async function submitUnlink(page: Page, reason: string): Promise<{ dialog: Locator; response: Response }> {
  const fr = receptionFrameOf(page);
  const dlg = fr.getByRole('dialog').filter({ hasText: 'เหตุผลในการยกเลิกการเชื่อมโยง' });
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  await dlg.getByRole('textbox').last().fill(reason);
  const res = page.waitForResponse((r) => r.request().method() === 'POST' && /\/cortex-api\/patient\/unmerge$/.test(new URL(r.url()).pathname), { timeout: 60_000 });
  await dlg.getByRole('button', { name: 'ยกเลิกการเชื่อมโยง', exact: true }).click();
  return { dialog: dlg, response: await res };
}

/** GET /cortex-api/patient/<HN>/lock-status */
export async function fetchLockStatus(page: Page, authorization: string, hn: string): Promise<{ locked?: boolean; reasons?: string[]; primaryHn?: string }> {
  const res = await page.request.get(`/cortex-api/patient/${encodeURIComponent(hn)}/lock-status`, { headers: { authorization } });
  return (await res.json()) as { locked?: boolean; reasons?: string[]; primaryHn?: string };
}

export interface PatientLinks {
  role?: string;
  primary?: { hn?: string } | null;
  primaryHn?: string;
  secondaries?: { hn?: string; status?: string }[];
  [k: string]: unknown;
}

/** GET /cortex-api/patient/<HN>/links ด้วย Authorization ของแอป */
export async function fetchLinks(page: Page, authorization: string, hn: string): Promise<PatientLinks> {
  const res = await page.request.get(`/cortex-api/patient/${encodeURIComponent(hn)}/links`, { headers: { authorization } });
  expect(res.ok(), `GET links ของ ${hn} ตอบ ${res.status()}`).toBeTruthy();
  return (await res.json()) as PatientLinks;
}
