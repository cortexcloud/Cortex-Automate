import { type Locator, type Page, type Response } from '@playwright/test';
import { closeVisitAtCashier, gotoCashierAccount, payAllInCash } from '../../../helpers/functions/cashier';
import { dismissToast, gotoErDashboard, trackOpenedErVisits, waitForApi, expectOk, type ErVisit } from '../../../helpers/functions/er';
import { graphqlMutation } from '../../../helpers/functions/er-disposition';
import { erTriagePanel, fillErTriageForm, saveErTriageForm } from '../../../helpers/functions/er-triage';
import { alerted, clearEvidenceMarks, clicked, expected, makeRunner, markEvidence, snapEvidence } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { expect, test } from '../../../mock-data/fixtures';
import { confirmOrderAlert, orderAlert, registerAndOpenErVisit, SYSTEM } from '../../../mock-data/uat-er';
import { VITALS_NORMAL, careMenu, gotoVisit } from '../../../mock-data/uat-play';

// SBH-3887 [Bug][ER][One Day Order] แบบฟอร์ม Imaging X-Ray กดบันทึกไม่สำเร็จ (API 503) แต่ไม่มีแจ้งเตือน หน้าต่างค้าง
// การ์ดบั๊กไม่มี TC → ลงผลเป็น Comment บนการ์ด (Env / Date / Result / Result Test + คลิป)
// ผู้ใช้กำหนดวิธีทดสอบ (12 พ.ย. 2026): "ไม่ต้องทำให้เกิด (503) แค่เช็คว่าถ้ามีฟอร์มแล้วบันทึกได้ สั่ง Order ได้ก็ผ่าน"
//   → ผู้ป่วย AUTO ใหม่ → Visit ER → คัดกรอง ESI 3 → One Day Order สั่ง X-Ray 2 รายการ → ส่งคำสั่ง → แบบฟอร์ม Imaging เปิด → บันทึก สำเร็จ หน้าต่างปิด → ส่งคำสั่ง สำเร็จ
//   ถ้าระหว่างรันเกิด 503 เอง: ระบบต้องแจ้ง "ไม่สามารถบันทึกแบบฟอร์ม Imaging ได้" และกดบันทึกใหม่ได้ (= พฤติกรรมที่การ์ดต้องการ) — จด annotation ไว้
// บัญชี: Super_User (user1) · รายการ X-Ray: dev-x SBHIMG1 / SBHIMG21 · SBH Prod IMG0000012 / IMG0000021 (ชุดเดียวกับ SBH-3158)
// รัน (dev-x): npx playwright test --headed --grep @SBH-3887
// รัน (SBH Prod): npm run card:prod -- --headed --grep @SBH-3887   (ผู้ใช้อนุญาต "สร้าง 1 ราย แล้วปิด Visit")
// SBH3887_KEEP=1 = ไม่ปิด Visit ท้ายเทส
// ผล 12 พ.ย. 2026: Dev-X ผ่าน · SBH Prod ไม่มีแบบฟอร์ม Imaging (หมวด XR ไม่มี orderFormId · template ไม่มีใน EHRbase) → ส่งคำสั่งได้ทันที ขั้น 1 ล้ม
//   ผู้ใช้ให้หยุด ไม่ลงผล Prod (decisions R196) — รันบน Prod ได้อีกครั้งเมื่อ dev ตั้งแบบฟอร์มให้หมวด XR แล้ว

const PROD = SYSTEM !== 'dev-x';
const XRAY = PROD ? ['IMG0000012', 'IMG0000021'] : ['SBHIMG1', 'SBHIMG21'];
const mainOf = (p: Page) => p.getByRole('main');
const SAVE_OK = 'บันทึกแบบฟอร์ม Imaging สำเร็จ';
const SAVE_FAIL = 'ไม่สามารถบันทึกแบบฟอร์ม Imaging ได้';

async function openOneDayOrder(page: Page) {
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  await expect(async () => {
    if (!(await search.isVisible())) await careMenu(page, 'One Day Order', mainOf(page).getByRole('heading', { name: 'Order', exact: true }));
    await expect(search).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(3_000);
    await expect(search).toBeVisible({ timeout: 1_000 });
  }, 'เปิด One Day Order').toPass({ timeout: 120_000 });
}

/** ค้นรหัส → เลือก → เพิ่มลงตะกร้า (ลอกจาก submitOrders ส่วนเพิ่มรายการ — ไม่กดส่งคำสั่ง) */
async function addToBasket(page: Page, code: string) {
  const main = mainOf(page);
  const search = page.getByRole('combobox', { name: /ค้นหา ยา/ });
  const rows = main.getByRole('row').filter({ hasText: `[${code}]` });
  const before = await rows.count();
  await expect(async () => {
    if ((await rows.count()) <= before) {
      await search.fill(code);
      const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: `[${code}]` }).first();
      await expect(option, `ต้องค้นเจอรายการรหัส ${code}`).toBeVisible();
      await option.click();
      let added: Response | undefined;
      await expect(async () => {
        const upserted = graphqlMutation(page, 'UpsertOpdOrder', 8_000);
        upserted.catch(() => undefined);
        await page.getByRole('button', { name: 'plus เพิ่มลงตะกร้า' }).click();
        added = await upserted;
      }, `กด "เพิ่มลงตะกร้า" ของ ${code} แล้วต้องมีการบันทึกรายการ`).toPass({ timeout: 40_000 });
      await expectOk(added!, `เพิ่ม ${code} ลงตะกร้า`);
      // SBH Prod 12 พ.ย.: UpsertOpdOrder 200 แต่แถวไม่ขึ้น → จดข้อความตอบ (graphql errors อยู่ใน body 200)
      const body = await added!.text().catch(() => '');
      console.log(`    UpsertOpdOrder ${code}: ${body.replace(/\s+/g, ' ').slice(0, 300)}`);
      if (/"errors"/.test(body)) test.info().annotations.push({ type: `UpsertOpdOrder ${code} error`, description: body.slice(0, 800) });
      await page.waitForTimeout(1_500);
      if (await orderAlert(page).isVisible()) await confirmOrderAlert(page);
    }
    // SBH Prod 12 พ.ย.: แถวขึ้นช้ากว่า 15 วิ → รอบเดิมกดเพิ่มซ้ำจนได้ 2 แถว → รอ 60 วิ และนับ "มากกว่าเดิม" (ซ้ำค่อยเอาออกด้วย dedupeBasket)
    await expect.poll(() => rows.count(), { message: `รายการ ${code} ต้องขึ้นในตะกร้า`, timeout: 60_000 }).toBeGreaterThan(before);
  }).toPass({ timeout: 200_000 });
}

/** เอาแถว "ยังไม่ส่ง" ที่ซ้ำของรหัสเดียวกันออกจากตะกร้า ให้เหลือ 1 แถว (ปุ่ม ยกเลิก ในแถว → ยืนยัน) */
async function dedupeBasket(page: Page, code: string, note: (t: string, d: string) => void) {
  const rows = mainOf(page).getByRole('row', { name: /^ยังไม่ส่ง/ }).filter({ hasText: `[${code}]` });
  for (let n = await rows.count(); n > 1; n = await rows.count()) {
    await rows.last().getByRole('button', { name: 'ยกเลิก' }).click();
    await page.locator('.ant-popconfirm:visible, .ant-popover:visible').getByRole('button', { name: 'ยืนยัน' }).click();
    await expect(rows).toHaveCount(n - 1, { timeout: 60_000 });
    note('เตรียม: เอาแถวซ้ำออกจากตะกร้า', `${code} (ยังไม่ส่ง) ${n} → ${n - 1} แถว`);
  }
}

/** ปิดแจ้งเตือน antd ที่ซ้อนอยู่มุมขวาบน (บังปุ่ม ส่งคำสั่ง — ไม่ใช่บั๊ก ดู submitOrders) แล้วย้ายเมาส์ออก */
async function clearNotices(page: Page) {
  const close = page.locator('.ant-notification-notice-close');
  for (let i = 0; i < 6 && (await close.first().isVisible().catch(() => false)); i++) await close.first().click({ timeout: 2_000 }).catch(() => undefined);
  await page.mouse.move(600, 600);
}

test.describe('SBH-3887 แบบฟอร์ม Imaging X-Ray: บันทึกได้ แล้วส่งคำสั่ง One Day Order ได้', () => {
  test.describe.configure({ timeout: 1_200_000 });
  let opened: Map<string, ErVisit>;

  test.beforeEach(({ page }) => {
    opened = trackOpenedErVisits(page);
  });

  // ปิด Visit ที่เก็บไว้ด้วย SBH3887_KEEP: SBH3887_CLOSE=HN,VN,EN --grep "@SBH-3887-CLOSE"
  test('ปิด Visit ผู้ป่วยของ SBH-3887 ที่การเงิน', { tag: ['@SBH-3887-CLOSE'] }, async () => {
    const ids = (process.env.SBH3887_CLOSE ?? '').split(',').filter(Boolean);
    test.skip(ids.length !== 3, 'ต้องใส่ SBH3887_CLOSE=HN,VN,EN');
    opened.set(ids[2], { hn: ids[0], vn: ids[1], en: ids[2] });
  });

  test.afterEach(async ({ page }) => {
    if (process.env.SBH3887_KEEP) return;
    await startClip(page, 'after');
    for (const visit of opened.values()) {
      // X-Ray ที่ส่งคำสั่งแล้วเป็นค่าใช้จ่ายค้าง → ปิดได้ 400 ErrAccountHasUninvoicedItems (dev-x 12 พ.ย.) → ชำระเงินสดแล้วปิดใหม่ (แบบ SBH-2079 / UAT-ER-tor)
      const close = () => closeVisitAtCashier(page, visit.hn, visit.vn);
      const result = await close().catch(async (error: Error) => {
        if (!/Uninvoiced/.test(error.message)) throw error;
        await gotoCashierAccount(page, visit.hn, visit.vn);
        const paid = await payAllInCash(page);
        console.log(`    ชำระเงินสด ${paid.amount} บาท (ใบเสร็จ ${paid.receiptId}) ก่อนปิด Visit`);
        return close();
      }).then(
        (closed) => (closed.result === 'closed' ? 'ปิด Visit ที่การเงินแล้ว' : 'Visit ปิดอยู่ก่อนแล้ว'),
        (error: Error) => `ปิด Visit ไม่สำเร็จ — ${error.message.split('\n')[0]}`,
      );
      test.info().annotations.push({ type: 'หลังเทส', description: `HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}` });
      console.log(`    หลังเทส: HN ${visit.hn} · ${visit.vn} · ${visit.en}: ${result}`);
    }
  });

  test('ข้อ 1: สั่ง X-Ray 2 รายการ → แบบฟอร์ม Imaging บันทึกได้ → ส่งคำสั่งสำเร็จ', { tag: ['@SBH-3887'] }, async ({ page }) => {
    const { note, soft, finish } = makeRunner(page);
    const main = mainOf(page);

    // จดคำขอของการบันทึกแบบฟอร์ม (flat-to-json → contribution → PUT imaging-order-form-compositions) ไว้เป็นหลักฐาน
    const network: string[] = [];
    page.on('response', (res) => {
      const url = new URL(res.url());
      const m = res.request().method();
      if (/flat-to-json|\/contribution$|imaging-order-form-compositions/.test(url.pathname + url.search)) {
        const name = url.pathname.split('/').slice(-1)[0] + (url.search.includes('templateId=') ? `?${url.searchParams.get('templateId')}` : '');
        network.push(`${new Date().toLocaleTimeString('th-TH', { hour12: false })} ${m} ${name} → ${res.status()}`);
      }
    });

    // ---- เตรียม: ผู้ป่วย AUTO → Visit ER → คัดกรอง → One Day Order 2 รายการ ----
    // SBH3887_VISIT=HN,VN,EN = ทำต่อกับผู้ป่วยเดิมที่คัดกรองแล้ว (รอบก่อนล้มหลังคัดกรอง · SBH Prod โควตา 1 ราย) → ข้ามลงทะเบียน / คัดกรอง
    const reuse = (process.env.SBH3887_VISIT ?? '').split(',').filter(Boolean);
    if (reuse.length === 3) {
      const visit = { hn: reuse[0], vn: reuse[1], en: reuse[2] };
      opened.set(visit.en, visit);
      note('ผู้ป่วย (ทำต่อกับรายเดิม)', `HN ${visit.hn} · VN ${visit.vn} · EN ${visit.en}`);
      await gotoVisit(page, visit);
      await openOneDayOrder(page);
      await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
      for (const code of XRAY) {
        if (!(await main.getByRole('row').filter({ hasText: `[${code}]` }).count())) await addToBasket(page, code);
        await dedupeBasket(page, code, note);
      }
    } else {
    await gotoErDashboard(page);
    const patient = newTestPatient('Xr3887');
    const visit = await registerAndOpenErVisit(page, patient);
    note('ผู้ป่วย', `${patient.firstName} ${patient.familyName} · HN ${visit.hn} · VN ${visit.vn} · EN ${visit.en}`);
    await expect(main.getByRole('heading', { name: 'คัดกรอง ER', exact: true })).toBeVisible({ timeout: 60_000 });
    await dismissToast(page, 'สร้าง Visit สำเร็จ').catch(() => undefined);
    // fillErTriageForm รอฟอร์มรุ่นเดิม / รุ่นใหม่ (Vital signs ไม่มีชื่อช่อง — dev-x 12 พ.ย. SBH-3966) เอง
    await fillErTriageForm(page, { level: 3, vitals: VITALS_NORMAL });
    // ฟอร์มรุ่นนี้มีช่อง โซน (บังคับ) — ชื่อโซนต่างตาม env → Urgency ถ้ามี ไม่งั้นโซนแรกที่ไม่ใช่ Observation (Observation ถามยืนยัน workflow)
    const zones = erTriagePanel(page).locator('[class*="er-triage-zone-options"] button');
    if (await zones.first().isVisible({ timeout: 10_000 }).catch(() => false)) {
      const urgency = zones.filter({ hasText: /^\s*Urgency/ }).last();
      const zone = (await urgency.count()) ? urgency : zones.filter({ hasNotText: /Observation/ }).first();
      await zone.scrollIntoViewIfNeeded();
      if ((await zone.getAttribute('aria-pressed')) !== 'true') await zone.click();
      await expect(zone).toHaveAttribute('aria-pressed', 'true');
      note('โซน', (await zone.innerText()).replace(/\s+/g, ' '));
    }
    await saveErTriageForm(page, `บันทึกคัดกรองของ ${visit.en}`);
    await dismissToast(page, 'กรอกข้อมูล คัดกรอง ER สำเร็จ');
    await openOneDayOrder(page);
    for (const code of XRAY) {
      await addToBasket(page, code);
      await dedupeBasket(page, code, note);
    }
    }
    note('One Day Order (ในตะกร้า)', XRAY.join(' · '));

    const submit = main.getByRole('button', { name: 'save ส่งคำสั่ง' });
    const form = page.getByRole('dialog', { name: /แบบฟอร์ม Imaging/ });
    await clearNotices(page);
    await startClip(page, 'ข้อ-1');

    // ---- ขั้น 1: X-Ray 2 รายการในตะกร้า → กด ส่งคำสั่ง → แบบฟอร์ม Imaging เปิด ----
    const signed = graphqlMutation(page, 'SignOPDOrders', 300_000);
    signed.catch(() => undefined);
    const opened1 = await soft('ขั้น 1 กด ส่งคำสั่ง แล้วหน้าต่างแบบฟอร์ม Imaging (GENERAL X-RAY REQUEST FORM) เปิด', async () => {
      const rows = XRAY.map((code) => main.getByRole('row').filter({ hasText: `[${code}]` }).first());
      // ป้ายเดียวที่แถวแรก + กรอบเปล่าแถวที่ 2 (ป้ายของแถวที่ 2 ทับช่องต้องชำระของแถวแรก — dev-x รอบ 3)
      await markEvidence(expected(rows[0], 'X-Ray 2 รายการในตะกร้า (จุดสถานะสีเทา = ยังไม่ส่ง)'), { target: rows[1] }, clicked(submit));
      await snapEvidence(page, 'ก่อนกด — ส่งคำสั่ง');
      await clearEvidenceMarks(page);
      // กดส่งแล้วบางครั้งค้างที่ "กำลังตรวจสอบแบบฟอร์ม Imaging" ไม่เด้งอะไร (dev-x 3 ต.ค.) → กดซ้ำได้สูงสุด 3 ครั้ง
      await expect(async () => {
        if (!(await form.isVisible())) {
          await clearNotices(page);
          await submit.click({ timeout: 5_000 });
        }
        if (await orderAlert(page).isVisible()) await confirmOrderAlert(page);
        await expect(form).toBeVisible({ timeout: 15_000 });
      }, 'กด ส่งคำสั่ง แล้วต้องเปิดแบบฟอร์ม Imaging').toPass({ timeout: 60_000 });
      const title = form.getByText('GENERAL X-RAY REQUEST FORM').first();
      await expect(title, 'แบบฟอร์ม X-Ray ต้องโหลดเนื้อหาครบ').toBeVisible({ timeout: 60_000 });
      await expect(form.getByRole('button', { name: 'save บันทึก' })).toBeEnabled({ timeout: 30_000 });
      note('ขั้น 1 หน้าต่าง', `${(await form.locator('.ant-modal-title').first().innerText().catch(() => '')).trim()} · ${(await title.innerText()).trim()}`);
      const required = page.locator('.ant-notification-notice').filter({ hasText: 'กรุณากรอกแบบฟอร์ม Imaging ก่อนส่งคำสั่ง' }).first();
      const marks = [expected(form.locator('.ant-modal-title').first(), 'แบบฟอร์ม Imaging เปิด'), expected(title, 'แบบฟอร์ม X-Ray')];
      if (await required.isVisible().catch(() => false)) marks.push(alerted(required));
      await markEvidence(...marks);
    });

    // ---- ขั้น 2: กด บันทึก → บันทึกสำเร็จ แจ้งเตือน หน้าต่างปิด (วนทุกแบบฟอร์มที่เด้ง) ----
    let forms = 0;
    let saveFails = 0;
    const saved = opened1 && (await soft('ขั้น 2 กด บันทึก แบบฟอร์ม X-Ray แล้วบันทึกสำเร็จ (แจ้งเตือน "บันทึกแบบฟอร์ม Imaging สำเร็จ") หน้าต่างปิด', async () => {
      const save = form.getByRole('button', { name: 'save บันทึก' });
      await markEvidence(clicked(save));
      await snapEvidence(page, 'ก่อนกด — บันทึกแบบฟอร์ม');
      await clearEvidenceMarks(page);
      for (let attempt = 1; attempt <= 3; attempt++) {
        const put = waitForApi(page, 'PUT', '/cortex-api/imaging-order-form-compositions', 45_000);
        const fail = page.getByText(SAVE_FAIL).first();
        await save.click({ timeout: 10_000 });
        const outcome = await Promise.race([put.then((r) => r, () => 'timeout' as const), fail.waitFor({ timeout: 45_000 }).then(() => 'fail' as const, () => 'timeout' as const)]);
        if (outcome === 'fail') {
          // 503 เกิดเอง: ระบบแจ้งเตือนตามที่การ์ดต้องการ → ถ่ายเก็บแล้วกดบันทึกใหม่
          saveFails++;
          note(`ขั้น 2 กดบันทึกครั้งที่ ${attempt}`, `ระบบแจ้ง "${SAVE_FAIL}" (บันทึกไม่สำเร็จ) · network: ${network.slice(-3).join(' · ')}`);
          await markEvidence(alerted(fail, 'บันทึกไม่สำเร็จ'), expected(save, 'กดบันทึกใหม่ได้'));
          await snapEvidence(page, `แจ้งเตือน — บันทึกไม่สำเร็จ ${attempt}`);
          await clearEvidenceMarks(page);
          await expect(save).toBeEnabled({ timeout: 30_000 });
          continue;
        }
        expect(outcome, `กด บันทึก ครั้งที่ ${attempt} แล้วไม่มีคำสั่งบันทึก (PUT) และไม่มีแจ้งเตือนใน 45 วิ · network: ${network.slice(-3).join(' · ')}`).not.toBe('timeout');
        await expectOk(outcome as Response, 'บันทึกแบบฟอร์ม Imaging');
        forms++;
        break;
      }
      expect(forms, 'แบบฟอร์ม Imaging ต้องบันทึกสำเร็จ').toBe(1);
      const ok = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: SAVE_OK }).first();
      await expect(ok).toBeVisible({ timeout: 15_000 });
      await ok.hover({ trial: true }).catch(() => undefined);
      await expect(form).toBeHidden({ timeout: 15_000 });
      await markEvidence(alerted(ok, 'บันทึกสำเร็จ'), expected(submit, 'หน้าต่างปิด กลับหน้า Order'));
    }));

    // ---- ขั้น 3: กด ส่งคำสั่ง → ส่งสำเร็จ แถว X-Ray เปลี่ยนสถานะ ----
    if (saved) {
      await soft('ขั้น 3 กด ส่งคำสั่ง อีกครั้งแล้วส่งคำสั่ง X-Ray สำเร็จ (สถานะ ส่งแล้ว / กำลังดำเนินการ)', async () => {
        let outcome = 'nothing';
        for (let round = 0; round < 8 && outcome !== 'signed'; round++) {
          if (round > 0 || !(await form.isVisible())) {
            await clearNotices(page);
            await submit.click({ timeout: 5_000 }).catch(() => undefined);
          }
          outcome = await Promise.race([
            signed.then(() => 'signed', () => 'nothing'),
            form.waitFor({ state: 'visible', timeout: 10_000 }).then(() => 'form', () => 'nothing'),
            orderAlert(page).waitFor({ state: 'visible', timeout: 10_000 }).then(() => 'alert', () => 'nothing'),
          ]);
          if (outcome === 'alert') await confirmOrderAlert(page);
          if (outcome === 'form') {
            // แบบฟอร์มของรายการที่ 2 (ถ้าระบบเด้งแยกต่อรายการ) → บันทึกแบบเดียวกัน
            const put = waitForApi(page, 'PUT', '/cortex-api/imaging-order-form-compositions', 45_000);
            const save2 = form.getByRole('button', { name: 'save บันทึก' });
            await expect(save2).toBeEnabled({ timeout: 60_000 });
            const title2 = form.getByText('GENERAL X-RAY REQUEST FORM').first();
            await expect(title2).toBeVisible({ timeout: 60_000 });
            // หน้าต่างสูงกว่าจอ: หัวหน้าต่างกับปุ่มบันทึกอยู่คนละช่วง → ถ่าย 2 ภาพ (หัว = เปิด · ล่าง = ก่อนกดบันทึก)
            await form.locator('.ant-modal-title').first().scrollIntoViewIfNeeded();
            await markEvidence(expected(form.locator('.ant-modal-title').first(), `แบบฟอร์มที่ ${forms + 1} เปิด`), expected(title2, 'แบบฟอร์ม X-Ray'));
            await snapEvidence(page, `แบบฟอร์มที่ ${forms + 1} เปิด`);
            await clearEvidenceMarks(page);
            await save2.scrollIntoViewIfNeeded();
            await markEvidence(clicked(save2));
            await snapEvidence(page, `ก่อนกด — บันทึกแบบฟอร์มที่ ${forms + 1}`);
            await clearEvidenceMarks(page);
            await save2.click();
            await expectOk(await put, 'บันทึกแบบฟอร์ม Imaging (เด้งซ้ำ)');
            forms++;
            await expect(form).toBeHidden({ timeout: 15_000 });
            const ok2 = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: SAVE_OK }).first();
            if (await ok2.isVisible().catch(() => false)) {
              await ok2.hover({ trial: true }).catch(() => undefined);
              await markEvidence(alerted(ok2, `บันทึกแบบฟอร์มที่ ${forms} สำเร็จ`));
              await snapEvidence(page, `หลังกด — บันทึกแบบฟอร์มที่ ${forms}`);
              await clearEvidenceMarks(page);
            }
          }
        }
        expect(outcome, 'กดส่งคำสั่งแล้วต้องส่งคำสั่งสำเร็จ (SignOPDOrders)').toBe('signed');
        const res = await signed;
        await expectOk(res, 'ส่งคำสั่ง');
        const body = (await res.json()) as { data?: { signOPDOrders?: { accepted?: boolean } }; errors?: { message: string }[] };
        expect(body.data?.signOPDOrders?.accepted, `ส่งคำสั่งไม่สำเร็จ: ${body.errors?.map((e) => e.message).join(' · ') ?? JSON.stringify(body)}`).toBe(true);
        const rows: Locator[] = XRAY.map((code) => main.getByRole('row', { name: new RegExp(`^(ส่งแล้ว|กำลังดำเนินการ) \\[${code}\\]`) }).first());
        for (const row of rows) await expect(row).toBeVisible({ timeout: 60_000 });
        note('ขั้น 3 สถานะแถว', (await Promise.all(rows.map(async (r) => (await r.innerText()).replace(/\s+/g, ' ').slice(0, 70)))).join(' | '));
        await clearNotices(page);
        // สถานะแถวบนจอเป็นจุดสี (เทา = ยังไม่ส่ง → ส้ม = ส่งแล้ว) · ป้ายเดียวที่แถวแรก + กรอบเปล่าแถวที่ 2 (ป้ายแถวที่ 2 ทับช่องต้องชำระของแถวแรก — รอบ 2 dev-x)
        await markEvidence(expected(rows[0], 'X-Ray 2 รายการ ส่งคำสั่งแล้ว (จุดสถานะสีส้ม)'), { target: rows[1] });
      });
    }

    note('แบบฟอร์ม Imaging ที่บันทึก', `${forms} ฟอร์ม · แจ้งบันทึกไม่สำเร็จ ${saveFails} ครั้ง`);
    note('network บันทึกแบบฟอร์ม', network.join(' · ') || '(ไม่เห็นคำขอ)');
    finish();
  });
});
