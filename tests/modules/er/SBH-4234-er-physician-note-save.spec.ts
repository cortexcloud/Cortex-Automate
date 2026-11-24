import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page, Response } from '@playwright/test';
import { closeVisitAtCashier } from '../../../helpers/functions/cashier';
import { dismissToast, expectOk, gotoErDashboard, waitForApi, type ErVisit } from '../../../helpers/functions/er';
import { physicianNotePanel } from '../../../helpers/functions/er-physician-note';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { restartVideo, startClip } from '../../../helpers/functions/fixtures';
import { notices, recordNotices, waitNotice } from '../../../helpers/functions/notices';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { registerAndOpenErVisit } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, gotoVisit } from '../../../mock-data/uat-play';

// SBH-4234 [Bug][ER][ER Physician Note] SBH Prod กดบันทึก ER Physician Note ได้ 503 STATE_UNAVAILABLE — การ์ดบั๊กไม่มี TC · Retest บน SBH Prod (16 พ.ย. 2026)
// ผู้ใช้อนุญาต: "สร้าง 1 ราย แล้วปิด Visit" · บัญชี User1 (Super_User) ตามการ์ด
// รอบ 1 ผู้ป่วยใหม่ เลือก ER diagnosis K30 + Doctor diagnosis note (ช่องบังคับของ Prod) → กดบันทึก → ต้องได้ POST saves 2xx + แจ้งเตือนสำเร็จ + "บันทึกจากแบบฟอร์มนี้"
//          ไม่มีแถบเหลือง "ยังไม่ทราบผลการบันทึก …" และปุ่มบันทึกไม่ถูกปิดค้าง
// รอบ 2 โหลดหน้าใหม่ → K30 + note ยังอยู่ → แก้ note แล้วกดบันทึกซ้ำ (อาการเดิมเกิดซ้ำหลังโหลดหน้าใหม่) → ต้องได้ 2xx อีกครั้ง
// คลิป: clip-save1 / clip-save2 · ทำต่อรายเดิม SBH4234_VISIT=HN,VN,EN · SBH4234_KEEP=1 = ไม่ปิด Visit ท้ายเทส
// รัน: npx playwright test -c playwright.sbh-prod.cards.config.ts --headed --grep "@SBH-4234( |$)"

const linear = { type: 'issue', description: 'https://linear.app/cortexcloud/issue/SBH-4234' };
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const bad = (rows: CompareRow[]) => rows.filter((r) => !r.same).map((r) => `${r.label}: ${r.values[1]} (ต้องเป็น ${r.values[0]})`);
const SAVES = /clinical-form-groups\/[^/]+\/saves$/;
const DX = { code: 'K30', search: 'K30' };
const NOTE1 = 'Retest SBH-4234 รอบ 1';
const NOTE2 = 'Retest SBH-4234 รอบ 2 แก้หลังโหลดหน้าใหม่';
const UNKNOWN_BANNER = /ยังไม่ทราบผลการบันทึก|ยังตรวจสอบผลไม่ได้/;
const STATE_FILE = path.join('.cache', 'SBH-4234', 'visit-sbh-prod.json');

const pn = (p: Page) => physicianNotePanel(p);
const heading = (p: Page) => pn(p).getByRole('heading', { name: 'ER Physician Note', exact: true });
const dxEl = (p: Page) => pn(p).locator('er-diagnosis-v1').first();
const dxRow = (p: Page) => dxEl(p).locator('[data-dx-index="0"]').first();
const icdSearch = (r: Locator) => r.getByRole('combobox', { name: 'Search ICD-10' }).first();
const noteInput = (p: Page) => dxEl(p).locator('mb-input[path$="doctor_diagnosis_note/synopsis"] textarea').first();
const headerSave = (p: Page) => heading(p).locator('xpath=ancestor::*[.//button[contains(normalize-space(),"บันทึก")]][1]').getByRole('button', { name: /บันทึก/ }).first();
const savedLine = (p: Page) => pn(p).getByText(/บันทึกจากแบบฟอร์มนี้/).first();

/** ข้อความ + ค่าในช่อง (ไล่ shadow DOM) */
async function deepRead(l: Locator): Promise<string> {
  return l.evaluate((root) => {
    const out: string[] = [];
    const walk = (s: Element | ShadowRoot) => {
      for (const el of Array.from(s.children)) {
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          if (el.value && el.type !== 'hidden') out.push(el.value);
        } else {
          for (const c of Array.from(el.childNodes)) if (c.nodeType === 3 && c.textContent?.trim()) out.push(c.textContent.trim());
        }
        if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!);
        walk(el);
      }
    };
    if ((root as HTMLElement).shadowRoot) walk((root as HTMLElement).shadowRoot!);
    walk(root);
    return out.join(' | ');
  }).catch(() => '');
}

/** แถบแจ้งในแผงฟอร์มแพทย์ (role=alert / status) */
const banners = async (p: Page) => (await pn(p).locator('[role="alert"], [role="status"]').allInnerTexts().catch(() => [] as string[])).map(norm).filter(Boolean);

/** รอส่วน ER diagnosis โหลด แล้วเลื่อนให้อยู่กลางจอ */
async function showDx(p: Page) {
  await expect(heading(p), 'แผงขวาต้องมีหัว ER Physician Note').toBeVisible({ timeout: 120_000 });
  await expect(dxRow(p), 'ส่วน ER diagnosis ต้องโหลดแถวรายการ').toBeVisible({ timeout: 150_000 });
  await dxEl(p).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(1_200);
}

/** ผู้ป่วย AUTO ใหม่ + คัดกรอง ESI 3 / Urgency (หรือรายเดิมจาก env) */
async function preparePatient(page: Page, note: (t: string, d: string) => void): Promise<{ visit: ErVisit; made: boolean }> {
  const env = process.env.SBH4234_VISIT?.split(',');
  if (env?.length === 3) {
    const v = { hn: env[0], vn: env[1], en: env[2] };
    note('ผู้ป่วย', `รายเดิม HN ${v.hn} · ${v.vn} · ${v.en}`);
    return { visit: v, made: false };
  }
  const visit = await test.step('เตรียมข้อมูล: ผู้ป่วย AUTO ใหม่ + คัดกรอง ESI 3 / Urgency', async () => {
    await gotoErDashboard(page);
    const patient = newTestPatient('PN4234');
    const v = await registerAndOpenErVisit(page, patient);
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${v.hn} · ${v.vn} · ${v.en}`);
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify({ ...v, name: `${patient.firstName} ${patient.familyName}`, at: new Date().toISOString() }, null, 2));
    console.log(`    ผู้ป่วย ${patient.firstName} ${patient.familyName} HN ${v.hn} · ${v.vn} · ${v.en} (จดใน ${STATE_FILE})`);
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
    const urgency = erTriagePanel(page).locator('[class*="er-triage-zone-options"] button').filter({ hasText: /^\s*Urgency/ }).last();
    if ((await urgency.getAttribute('aria-pressed').catch(() => null)) !== 'true') await urgency.click().catch(() => undefined);
    const zoned = waitForApi(page, 'PATCH', `/cortex-api/er/encounters/${v.en}/triage-result`, 150_000);
    await saveErTriageForm(page, `คัดกรอง ${v.en} ESI 3 / Urgency`);
    await expectOk(await zoned, `ส่ง ${v.en} เข้าโซน Urgency`);
    await page.waitForTimeout(3_000);
    return v;
  });
  return { visit, made: true };
}

/** กดบันทึกฟอร์มแพทย์ → ผล POST saves + แจ้งเตือน + แถบที่ขึ้นหลังกด */
async function clickSave(page: Page): Promise<{ res?: Response; body: string; notice: string; after: string[]; ms: number }> {
  const before = (await notices(page)).length;
  const t0 = Date.now();
  const resP = page.waitForResponse((r) => r.request().method() === 'POST' && SAVES.test(r.url()), { timeout: 60_000 }).catch(() => undefined);
  await headerSave(page).click();
  const res = await resP;
  const ms = Date.now() - t0;
  const body = res ? norm(await res.text().catch(() => '')).slice(0, 300) : '';
  const notice = norm(await waitNotice(page, before, /./, res ? 15_000 : 3_000).catch(() => ''));
  // ภาพแจ้งเตือนบนจอจริง (toast อยู่ ~4 วิ — รอบ 1 ภาพนิ่งไม่เห็น toast) → hover ให้ค้าง แล้วตีกรอบ + ถ่ายทันที
  const toast = page.locator('.ant-message-notice, .ant-notification-notice').filter({ visible: true }).last();
  if (await toast.isVisible().catch(() => false)) {
    await toast.hover().catch(() => undefined);
    const ok = !!res && res.status() < 300;
    await markEvidence(ok ? alerted(toast, 'บันทึกสำเร็จ') : expected(toast, `บันทึกสำเร็จ · จริง: ${notice.slice(0, 40)}`)).catch(() => undefined);
    await snapEvidence(page, `หลังกด แจ้งเตือน ${ok ? 'สำเร็จ' : 'ไม่สำเร็จ'}`).catch(() => undefined);
    await clearEvidenceMarks(page);
  }
  await page.mouse.move(1500, 600);
  await page.waitForTimeout(5_000); // แถบเหลืองของอาการเดิมขึ้นหลังได้ 503 ~1–4 วิ
  return { res, body, notice, after: await banners(page), ms };
}

/** ตีกรอบผลหลังบันทึก: สำเร็จ = ข้อความ "บันทึกจากแบบฟอร์มนี้" · ไม่สำเร็จ = แถบแจ้งในแผง (แถบแดง / เหลือง) */
async function markSaveResult(page: Page, ok: boolean, savedText: string) {
  if (ok) {
    if (savedText) await markEvidence(expected(savedLine(page), 'บันทึกจากแบบฟอร์มนี้'));
    return;
  }
  const bar = pn(page).getByText(/ไม่ได้บันทึกข้อมูลทางคลินิก|ยังไม่ทราบผลการบันทึก|ยังตรวจสอบผลไม่ได้/).first();
  if (await bar.isVisible().catch(() => false)) await markEvidence(expected(bar, `บันทึกสำเร็จ · จริง: ${norm(await bar.innerText()).slice(0, 30)}`));
}

test.describe('SBH-4234 บันทึก ER Physician Note บน SBH Prod (Retest การ์ดบั๊ก)', () => {
  test.setTimeout(30 * 60_000);

  test('User1 เลือก ER diagnosis K30 แล้วบันทึก ER Physician Note (รอบ 1 ผู้ป่วยใหม่ · รอบ 2 หลังโหลดหน้าใหม่)', { tag: ['@SBH-4234'], annotation: [linear] }, async ({ page }) => {
    const r = makeRunner(page);
    await page.context().addInitScript(recordNotices);
    const { visit, made } = await preparePatient(page, r.note);
    const writes: string[] = [];
    page.on('request', (q) => { if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(q.method()) && /cortex-api/.test(q.url())) writes.push(`${q.method()} ${new URL(q.url()).pathname}`); });

    try {
      // ─── รอบ 1
      await gotoVisit(page, visit);
      await showDx(page).catch(() => undefined);
      await restartVideo(page);
      await startClip(page, 'save1');
      await r.soft(`รอบ 1 ขั้น 1 เปิดหน้า Visit ER (HN ${visit.hn}) › ER Physician Note › เลือก ER diagnosis ${DX.code} + Doctor diagnosis note`, async () => {
        await showDx(page);
        const row = dxRow(page);
        await icdSearch(row).click();
        await page.keyboard.type(DX.search, { delay: 60 });
        const option = page.getByRole('option').filter({ visible: true }).filter({ hasText: /^\s*K30\b/ }).first();
        await expect(option, `ค้น ICD ${DX.code} ต้องเจอ`).toBeVisible({ timeout: 20_000 });
        r.note('ICD ที่เลือก', norm(await option.innerText()));
        await option.click();
        await page.waitForTimeout(1_200);
        await noteInput(page).fill(NOTE1);
        await page.waitForTimeout(800);
        r.note('แถว Diagnosis ก่อนบันทึก', await deepRead(row));
        await dxEl(page).evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await markEvidence(filled(row, DX.code), filled(noteInput(page), 'Doctor diagnosis note'));
        await snapEvidence(page, 'รอบ 1 ค่าที่กรอก');
        await clearEvidenceMarks(page);
      });
      await r.soft('รอบ 1 ขั้น 2 กดบันทึก ER Physician Note → บันทึกสำเร็จ ขึ้นแจ้งเตือน ไม่มีแถบ "ยังไม่ทราบผลการบันทึก" (Expected ของการ์ด)', async () => {
        await heading(page).scrollIntoViewIfNeeded();
        await expect(headerSave(page), 'ปุ่มบันทึกต้องกดได้').toBeEnabled({ timeout: 20_000 });
        await markEvidence(clicked(headerSave(page), 'บันทึก'));
        await snapEvidence(page, 'รอบ 1 ก่อนกด บันทึก');
        await clearEvidenceMarks(page);
        const s = await clickSave(page);
        r.note('รอบ 1 ผลบันทึก', `POST saves ${s.res ? s.res.status() : '(ไม่ได้ส่ง)'} (${s.ms} ms) ${s.body} · แจ้งเตือน "${s.notice}" · แถบหลังกด ${JSON.stringify(s.after)}`);
        const saved = savedLine(page);
        await saved.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
        const savedText = (await saved.isVisible().catch(() => false)) ? norm(await saved.innerText()) : '';
        const unknown = s.after.filter((b) => UNKNOWN_BANNER.test(b));
        const rows: CompareRow[] = [
          { label: 'POST saves', values: ['2xx', s.res ? `${s.res.status()}${s.res.status() >= 300 ? ' ' + s.body.slice(0, 80) : ''}` : '(ไม่ได้ส่ง)'], same: !!s.res && s.res.status() < 300 },
          { label: 'แจ้งเตือน', values: ['บันทึกสำเร็จ', s.notice || '(ไม่มี)'], same: /สำเร็จ/.test(s.notice) && !/ไม่สำเร็จ/.test(s.notice) },
          { label: 'บันทึกจากแบบฟอร์มนี้', values: ['แสดง', savedText || '(ไม่แสดง)'], same: /บันทึกจากแบบฟอร์มนี้/.test(savedText) },
          { label: 'แถบ "ยังไม่ทราบผลการบันทึก"', values: ['ไม่แสดง', unknown.length ? unknown.join(' / ') : 'ไม่แสดง'], same: unknown.length === 0 },
        ];
        await showCompareTable(page, 'SBH-4234 รอบ 1 บันทึก ER Physician Note', ['Expected', 'จริง'], rows, { side: 'left', width: '620px' });
        await markSaveResult(page, !!s.res && s.res.status() < 300, savedText);
        await holdForClip(page, 2_000);
        expect(bad(rows), 'Expected: บันทึก ER Physician Note สำเร็จ ขึ้นแจ้งเตือนบันทึกแล้ว').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);

      // ─── รอบ 2 โหลดหน้าใหม่ → ค่าเดิมยังอยู่ → แก้แล้วบันทึกซ้ำ
      await startClip(page, 'save2');
      await r.soft(`รอบ 2 ขั้น 1 โหลดหน้าใหม่ → ค่าที่บันทึกยังอยู่ (${DX.code} + Doctor diagnosis note)`, async () => {
        await gotoVisit(page, visit);
        await showDx(page);
        await restartVideo(page); // ตัดจอขาวตอนโหลดหน้าใหม่ออกจากคลิป (รอบแรก ~7 วิ)
        const rowText = await deepRead(dxRow(page));
        const noteVal = await noteInput(page).inputValue().catch(() => '');
        r.note('รอบ 2 ค่าหลังโหลดหน้าใหม่', `แถว: ${rowText} · note: ${noteVal}`);
        const rows: CompareRow[] = [
          { label: 'ER diagnosis', values: [DX.code, (rowText.match(/K30[^|]*/)?.[0] ?? '(ไม่พบ)').slice(0, 50)], same: /K30/.test(rowText) },
          { label: 'Doctor diagnosis note', values: [NOTE1, noteVal || '(ว่าง)'], same: noteVal === NOTE1 },
        ];
        await showCompareTable(page, 'SBH-4234 รอบ 2 ค่าหลังโหลดหน้าใหม่', ['Expected', 'จริง'], rows, { side: 'left', width: '620px' });
        await markEvidence(expected(dxRow(page), DX.code), expected(noteInput(page), 'note เดิม'));
        expect(bad(rows), 'ค่าที่บันทึกรอบ 1 ต้องแสดงกลับ').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await r.soft('รอบ 2 ขั้น 2 แก้ Doctor diagnosis note แล้วกดบันทึกซ้ำ → บันทึกสำเร็จ', async () => {
        await noteInput(page).fill(NOTE2);
        await page.waitForTimeout(800);
        await heading(page).scrollIntoViewIfNeeded();
        await expect(headerSave(page), 'ปุ่มบันทึกต้องกดได้').toBeEnabled({ timeout: 20_000 });
        await markEvidence(clicked(headerSave(page), 'บันทึก'));
        await snapEvidence(page, 'รอบ 2 ก่อนกด บันทึก');
        await clearEvidenceMarks(page);
        const s = await clickSave(page);
        r.note('รอบ 2 ผลบันทึก', `POST saves ${s.res ? s.res.status() : '(ไม่ได้ส่ง)'} (${s.ms} ms) ${s.body} · แจ้งเตือน "${s.notice}" · แถบหลังกด ${JSON.stringify(s.after)}`);
        const saved = savedLine(page);
        await saved.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
        const savedText = (await saved.isVisible().catch(() => false)) ? norm(await saved.innerText()) : '';
        const unknown = s.after.filter((b) => UNKNOWN_BANNER.test(b));
        const rows: CompareRow[] = [
          { label: 'POST saves', values: ['2xx', s.res ? `${s.res.status()}${s.res.status() >= 300 ? ' ' + s.body.slice(0, 80) : ''}` : '(ไม่ได้ส่ง)'], same: !!s.res && s.res.status() < 300 },
          { label: 'แจ้งเตือน', values: ['บันทึกสำเร็จ', s.notice || '(ไม่มี)'], same: /สำเร็จ/.test(s.notice) && !/ไม่สำเร็จ/.test(s.notice) },
          { label: 'บันทึกจากแบบฟอร์มนี้', values: ['แสดง', savedText || '(ไม่แสดง)'], same: /บันทึกจากแบบฟอร์มนี้/.test(savedText) },
          { label: 'แถบ "ยังไม่ทราบผลการบันทึก"', values: ['ไม่แสดง', unknown.length ? unknown.join(' / ') : 'ไม่แสดง'], same: unknown.length === 0 },
        ];
        await showCompareTable(page, 'SBH-4234 รอบ 2 บันทึกซ้ำหลังโหลดหน้าใหม่', ['Expected', 'จริง'], rows, { side: 'left', width: '620px' });
        await markSaveResult(page, !!s.res && s.res.status() < 300, savedText);
        await holdForClip(page, 2_000);
        expect(bad(rows), 'Expected: บันทึกซ้ำสำเร็จ').toEqual([]);
      });
      await hideCompareTable(page);
      await clearEvidenceMarks(page);
      await startClip(page, 'after');
    } finally {
      test.info().annotations.push({ type: 'คำสั่งเขียนข้อมูล', description: writes.join('\n') || '(ไม่มี)' });
      // ปิด Visit ทั้งรายใหม่และรายเดิมจาก env (เป็นผู้ป่วย AUTO ของการ์ดนี้เอง) — KEEP = ไม่ปิด
      r.note('ผู้ป่วยของรอบนี้', made ? 'สร้างใหม่' : 'รายเดิมจาก SBH4234_VISIT');
      if (!process.env.SBH4234_KEEP) {
        const result = await closeVisitAtCashier(page, visit.hn, visit.vn).then(
          (c) => (c.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
          (e: Error) => `ปิด Visit ไม่สำเร็จ — ${e.message.split('\n')[0]}`,
        );
        test.info().annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
        console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
      } else {
        console.log(`    หลังเทส: ไม่ปิด Visit HN ${visit.hn} · ${visit.vn} · ${visit.en}`);
      }
    }
    r.finish();
  });
});
