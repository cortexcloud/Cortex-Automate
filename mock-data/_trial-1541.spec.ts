import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { clearEvidenceMarks, expected, holdForClip, markEvidence } from '../helpers/functions/evidence';
import { restartVideo } from '../helpers/functions/fixtures';
import { drugCodeRe, openEmrCpoe, selectDrugExact, signAllOrders, createWalkInVisit, unsentRowsOf, useExistingOrderLayout } from '../helpers/functions/opd-order-prep';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../helpers/functions/reception';
import { newTestPatient } from '../helpers/functions/test-data';
import { expect, test } from './fixtures';
import { orderAlert, recordMockPatient } from './uat-er';

// ลองรัน SBH-1541 บน SBH Dev (ผู้ใช้สั่ง 23 ธ.ค. 2026) — flag medication.order.default-dispense ยังปิด จึง**จำลองเปิดเฉพาะในเบราว์เซอร์ทดสอบ**
// การบันทึกทะเบียนยา / สั่งยาเป็นของจริง · ผลเป็นผลลองรัน ไม่ลง Linear · ผลลง <OUT>/results.jsonl
const OUT = process.env.OUT_1541 ?? '.cache/1541';
const SHOTS = 'clips/SBH-1541-ev';
/** ป้ายกรอบแดงต่อ TC (สิ่งที่ต้องการ) */
const WANT: Record<string, string> = {
  '001': 'บันทึกจำนวน 10 ได้', '002': 'หน่วยเติมให้เอง', '003': 'มีแค่หน่วยจ่าย tablet', '004': 'จำนวน 10', '005': 'ยา C SIMETHICONE = 20',
  '006': 'หน่วย tablet', '007': 'คง 10', '008': 'ส่งได้ จำนวน 10', '009': 'ส่งได้ จำนวน 5', '010': 'ว่าง',
  '011': 'ส่งได้ จำนวน 15', '014': 'เตือน + บันทึกไม่ได้', '015': 'บันทึกค่าติดลบไม่ได้', '016': 'บันทึกทศนิยมไม่ได้', '017': 'ไม่รับตัวอักษร',
  '018': 'เตือน ไม่เพิ่มลงตะกร้า', '019': 'ส่งได้ จำนวน 11', '020': 'จำนวน 1', '021': 'คง 5', '022': 'คง 5',
  '023': 'คำสั่งเดิมไม่เปลี่ยน', '025': 'ไม่เติม 10', '026': 'ไม่เติม 10', '027': 'จำนวน 10',
};
const FLAG = 'medication.order.default-dispense';
const A = { id: 47064, code: 'MED0001159', name: 'CHLORPHENIRAMINE' };
const B = { id: 47067, code: 'MED0001162', name: 'CETIRIZINE' };
const C = { id: 46781, code: 'MED0000876', name: 'SIMETHICONE' };
const IPD = { hn: '6950198', an: '6900052' };
const BOX = 'จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD';
const STATE = `${OUT}/state.json`;

interface State { hn: string; vn: string; en: string }
const state = (): State => JSON.parse(fs.readFileSync(STATE, 'utf8')) as State;
const main = (page: Page) => page.getByRole('main');
const options = (page: Page) => page.locator('.ant-select-dropdown:visible .ant-select-item-option');
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

async function fakeFlagOn(page: Page) {
  await page.route(/\/cortex-api\/feature-flags/, async (route) => {
    if (route.request().url().includes(FLAG)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ key: FLAG, enabled: true }) });
    return route.fallback();
  });
}

/** ค่าเริ่มต้นจำลอง (เซิร์ฟเวอร์ปฏิเสธการบันทึกจริงตอน flag ปิด) — ใส่ในคำตอบ graphql ของเบราว์เซอร์ทดสอบเท่านั้น */
const PRESET: Record<string, number> = { MED0001159: 10, MED0000876: 20 };
async function fakePreset(page: Page) {
  await page.route(/\/cortex-api\/graphql/, async (route) => {
    if (!(route.request().postData() ?? '').includes('defaultOrderDispense')) return route.fallback();
    const res = await route.fetch();
    const j = JSON.parse(await res.text()) as unknown;
    const walk = (o: unknown, code: string): void => {
      if (Array.isArray(o)) return o.forEach((x) => walk(x, code));
      if (!o || typeof o !== 'object') return;
      const r = o as Record<string, unknown>;
      const own = typeof r.code === 'string' && /^MED\d+$/.test(r.code) ? r.code : code;
      if ('defaultOrderDispense' in r) r.defaultOrderDispense = PRESET[own] ? { __typename: 'MedicationDefaultOrderDispense', quantity: PRESET[own], unit: r.dispenseUnit ?? null } : null;
      for (const [k, v] of Object.entries(r)) if (k !== 'defaultOrderDispense') walk(v, own);
    };
    walk(j, '');
    return route.fulfill({ status: res.status(), contentType: 'application/json', body: JSON.stringify(j) });
  });
}

let auth = '';
/** เริ่มคลิปใหม่เมื่อหน้าพร้อมครั้งแรก (ตัดช่วงจอโหลด) */
const restarted = new WeakSet<Page>();
async function readyClip(page: Page) {
  if (restarted.has(page)) return;
  restarted.add(page);
  await page.waitForTimeout(1_500);
  await restartVideo(page);
  await page.waitForTimeout(800);
}
test.beforeEach(async ({ page }) => {
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });
  page.on('request', (r) => {
    const h = r.headers()['authorization'];
    if (h && /cortex-api/.test(r.url())) auth = h;
  });
  await fakeFlagOn(page);
  await fakePreset(page);
});

async function stored(page: Page, id: number): Promise<string> {
  const r = await page.request.get(`/cortex-api/medications/${id}`, { headers: { authorization: auth } });
  const v = ((await r.json()) as { data: { medicationData: { defaultOrderDispense: { quantity: number; unit?: { code?: string } } | null } } }).data.medicationData.defaultOrderDispense;
  return v ? `${v.quantity} ${v.unit?.code ?? ''}` : 'ไม่มีค่า';
}

/** บันทึกผลของ TC + ภาพ (กรอบแดงที่จุด Expected) — ไม่ throw เพื่อให้ TC อื่นรันต่อ */
function tc(no: string, body: (page: Page) => Promise<{ ok: boolean | null; actual: string; mark?: Locator; seen?: string }>, opts: { layout?: 'existing' | 'compact' } = {}) {
  test(`TC-${no} @t${no}`, async ({ page }) => {
    test.setTimeout(6 * 60_000);
    let out: { no: string; status: string; actual: string };
    try {
      if (opts.layout !== 'compact') await useExistingOrderLayout(page);
      const r = await body(page);
      if (r.mark) await markEvidence(expected(r.mark, r.ok !== true ? `${WANT[no]} · จริง: ${r.seen ?? ''}` : WANT[no])).catch(() => undefined);
      out = { no, status: r.ok === null ? 'blocked' : r.ok ? 'pass' : 'fail', actual: r.actual };
    } catch (e) {
      out = { no, status: 'error', actual: flat((e as Error).message).slice(0, 400) };
    }
    await page.screenshot({ path: `${SHOTS}/TC-${no}.png` }).catch(() => undefined);
    await clearEvidenceMarks(page).catch(() => undefined);
    fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify(out) + '\n');
    console.log(`RESULT TC-${no} ${out.status} | ${out.actual}`);
  });
}

// ---------- ทะเบียนยา ----------
async function openMaster(page: Page, id: number) {
  await page.goto(`/cortex/setting/pharmacy/medication-master/${id}/edit`);
  const tab = page.getByRole('tab', { name: /การใช้ยา/ });
  await tab.waitFor({ timeout: 90_000 });
  await page.waitForTimeout(4_000);
  await tab.click();
  const card = page.getByText(BOX, { exact: true }).locator('xpath=ancestor::div[contains(concat(" ",@class," ")," ant-card ")][1]');
  await expect(card).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1_000);
  await readyClip(page);
  const qty = card.locator('input').first();
  const unit = card.locator('.ant-select').first();
  const values = async () => ({ qty: await qty.inputValue(), unit: flat(await unit.innerText()), text: flat(await card.innerText()) });
  return { card, qty, unit, values };
}

async function pickUnit(page: Page, unit: Locator, name = /tablet/i) {
  await unit.click();
  await options(page).filter({ hasText: name }).first().click();
}

/** กด บันทึก → คืนสถานะ PUT (ไม่มีคำสั่ง = หน้าเว็บกันไว้) */
async function save(page: Page, id: number): Promise<string> {
  const req = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().endsWith(`/cortex-api/medications/${id}`), { timeout: 15_000 }).catch(() => undefined);
  await page.getByRole('button', { name: 'บันทึก', exact: true }).first().click();
  const res = await req;
  await page.waitForTimeout(2_500);
  if (res && res.status() >= 400) console.log("  PUT body", res.status(), (await res.text()).slice(0, 400), "sent", JSON.stringify((res.request().postDataJSON() as { medicationData?: { defaultOrderDispense?: unknown } })?.medicationData?.defaultOrderDispense));
  return res ? `PUT ${res.status()}` : "ไม่ส่ง PUT";
}

async function setPreset(page: Page, id: number, value: string | null) {
  const m = await openMaster(page, id);
  if (value === null) await m.card.getByRole('button', { name: 'ล้างจำนวนและหน่วย' }).click();
  else {
    await m.qty.fill(value);
    await m.qty.press('Tab');
    await pickUnit(page, m.unit);
  }
  const put = await save(page, id);
  const now = await stored(page, id);
  console.log(`  ตั้งค่า ${id} = ${value} → ${put} · เก็บจริง ${now}`);
  return { put, now };
}

// ---------- หน้าสั่งยา ----------
async function openOrder(page: Page) {
  await openEmrCpoe(page, state());
  await expect(page.getByRole('combobox', { name: /ค้นหา ยา/ })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_500);
  await readyClip(page);
}
async function clearCart(page: Page) {
  // ลบเฉพาะแถว "ยังไม่ส่ง" — ห้ามใช้ deleteCartRows: ลบแถวที่ส่งแล้วด้วย (= ยกเลิกคำสั่ง)
  for (const d of [A, B, C]) {
    const rows = main(page).getByRole('row').filter({ has: page.getByRole('cell', { name: new RegExp(`^ยังไม่ส่ง ยา \\[${d.code}\\]`) }) });
    for (let i = 0; i < 6 && (await rows.count()); i++) {
      await page.mouse.move(400, 600);
      await rows.first().locator('.anticon-delete').first().evaluate((el) => ((el.closest('button') ?? el) as HTMLElement).click());
      const ok = page.locator('.ant-popconfirm:visible, .ant-modal-confirm:visible').getByRole('button', { name: /ตกลง|ยืนยัน|ลบ|OK|Yes/ }).first();
      if (await ok.waitFor({ state: 'visible', timeout: 1_500 }).then(() => true, () => false)) await ok.click();
      await page.waitForTimeout(2_000);
    }
    await expect(rows, `ลบแถวยังไม่ส่ง ${d.code}`).toHaveCount(0);
  }
}
const qtyBox = (page: Page) => main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
async function select(page: Page, code: string) {
  await selectDrugExact(page, code);
  await page.waitForTimeout(1_500);
  return qtyBox(page).inputValue();
}
const dispenseUnit = async (page: Page) => flat(await main(page).getByText('หน่วยจ่าย', { exact: true }).locator('xpath=following::div[contains(concat(" ",@class," ")," ant-select ")][1]').innerText());
async function add(page: Page, code: string) {
  const rows = main(page).getByRole('row').filter({ hasText: drugCodeRe(code) });
  const before = await rows.count();
  await main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
  const alert = orderAlert(page);
  await expect.poll(async () => (await alert.isVisible()) || (await rows.count()) > before, { timeout: 30_000 }).toBe(true);
  if (await alert.isVisible()) {
    for (const box of await alert.getByRole('textbox').all()) await box.fill('ทดสอบ automate');
    await alert.getByRole('button', { name: 'ยืนยันการสั่งออเดอร์' }).click();
    await expect.poll(async () => (await rows.count()) > before, { timeout: 30_000 }).toBe(true);
  }
  await page.waitForTimeout(2_000);
}
/** จำนวนของทุกแถวยานี้ในรายการ (คอลัมน์ จำนวน = ช่องที่ 4) */
async function listQty(page: Page, code: string): Promise<string[]> {
  const rows = await main(page).getByRole('row').filter({ hasText: drugCodeRe(code) }).all();
  return Promise.all(rows.map(async (r) => flat(await r.locator('td').nth(4).innerText())));
}
const count = (a: string[], v: string) => a.filter((x) => x === v).length;
/** เพิ่ม + ส่งคำสั่ง → ดูว่ามีแถวจำนวน `want` เพิ่มขึ้นในรายการ */
async function addAndSend(page: Page, code: string, want: string) {
  const before = await listQty(page, code);
  await add(page, code);
  const r = await signAllOrders(page, 'ทดสอบ automate', { allowFail: true });
  await page.waitForTimeout(4_000);
  const after = await listQty(page, code);
  const ok = r.accepted && count(after, want) > count(before, want) && (await unsentRowsOf(page, code).count()) === 0;
  return { ok, actual: `ส่ง ${r.accepted ? 'สำเร็จ' : `ไม่สำเร็จ ${r.error}`} · จำนวนในรายการ [${after.join(', ')}]`, mark: main(page).getByRole('row').filter({ hasText: drugCodeRe(code) }).nth(Math.max(0, after.lastIndexOf(want))) };
}

// ====================== ชุด PREP (ผู้ป่วย + ค่าเริ่มต้นยา A / C) ======================
test('PREP สร้างผู้ป่วยนอก + ตั้งค่ายา A=10 C=20 @prep', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await page.goto('/cortex/apps');
  await expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  for (const d of [A, B, C]) {
    const r = await page.request.get(`/cortex-api/medications/${d.id}`, { headers: { authorization: auth } });
    const f = `${OUT}/orig-${d.id}.json`;
    if (!fs.existsSync(f)) fs.writeFileSync(f, await r.text());
  }
  if (!fs.existsSync(STATE)) {
    const patient = newTestPatient('Mc1541');
    await gotoReception(page);
    await main(page).waitFor();
    await fillNewPatientForm(page, patient);
    const hn = await saveNewPatient(page);
    if (await expectPatientInfo(page)) await openNewVisitPanel(page);
    const v = await createWalkInVisit(page);
    recordMockPatient('SBH-1541', patient, { hn, ...v }, 'SBH Dev · ลองรัน SBH-1541 · Visit เปิดอยู่');
    fs.writeFileSync(STATE, JSON.stringify({ hn, ...v }));
    console.log(`  ผู้ป่วย HN ${hn} · ${v.vn} · ${v.en}`);
  }
  await setPreset(page, A.id, '10');
  await setPreset(page, C.id, '20');
});

// ====================== ชุด MASTER (ยา B) ======================
tc('001', async (page) => {
  const m = await openMaster(page, B.id);
  await m.qty.fill('10');
  await m.qty.press('Tab');
  await pickUnit(page, m.unit);
  const req = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().endsWith(`/cortex-api/medications/${B.id}`), { timeout: 15_000 });
  await page.getByRole('button', { name: 'บันทึก', exact: true }).first().click();
  const res = await req;
  const toast = page.locator('.ant-message-notice:visible, .ant-notification-notice:visible').first();
  const shown = await toast.waitFor({ timeout: 6_000 }).then(() => true, () => false);
  const msg = shown ? flat(await toast.innerText()) : '';
  if (shown) {
    await toast.hover().catch(() => undefined);
    await markEvidence(expected(toast, `${WANT['001']} · จริง: เซิร์ฟเวอร์ปฏิเสธ (flag ปิด)`));
    await page.screenshot({ path: `${SHOTS}/TC-001-toast.png` });
    await holdForClip(page, 2_500);
  }
  return { ok: res.ok() ? true : null, actual: `PUT ${res.status()} ${msg}`, mark: shown ? toast : m.card, seen: `เซิร์ฟเวอร์ปฏิเสธ ${res.status()} (flag ปิด)` };
});
tc('002', async (page) => {
  await page.goto('/cortex/apps');
  await expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  if ((await stored(page, B.id)) !== 'ไม่มีค่า') await setPreset(page, B.id, null);
  const m = await openMaster(page, B.id);
  await m.qty.fill('10');
  await m.qty.press('Tab');
  await page.waitForTimeout(1_500);
  const v = await m.values();
  return { ok: /tablet/i.test(v.unit), actual: `กรอก 10 ไม่เลือกหน่วย → ช่องหน่วยแสดง "${v.unit}"`, mark: m.card, seen: 'ช่องหน่วยว่าง' };
});
tc('003', async (page) => {
  const m = await openMaster(page, B.id);
  await m.unit.click();
  await page.waitForTimeout(1_200);
  const opts = (await options(page).allInnerTexts()).map(flat);
  return { ok: opts.length === 1 && /tablet/i.test(opts[0]), actual: `ตัวเลือกหน่วย ${JSON.stringify(opts)} (ไม่มีหน่วยอื่นให้เลือก)`, mark: m.card };
});
for (const [no, value] of [['014', '0'], ['015', '-5'], ['016', '1.5']] as const)
  tc(no, async (page) => {
    await page.goto('/cortex/apps');
    await expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
    if ((await stored(page, B.id)) !== 'ไม่มีค่า') await setPreset(page, B.id, null);
    const m = await openMaster(page, B.id);
    await m.qty.click();
    await page.keyboard.type(value);
    await holdForClip(page, 2_500);
    await m.qty.press('Tab');
    await holdForClip(page, 2_000);
    await page.waitForTimeout(800);
    const typed = await m.qty.inputValue();
    await pickUnit(page, m.unit);
    const put = await save(page, B.id);
    const now = await stored(page, B.id);
    const onPage = await m.card.isVisible().catch(() => false);
    const msg = onPage ? (await m.values()).text : '';
    const warned = /ต้อง|ไม่ถูกต้อง|จำนวนเต็ม|มากกว่า/.test(msg.replace(/กำหนดค่าเริ่มต้น.*ไว้ของยา/, ''));
    if (now !== 'ไม่มีค่า') await setPreset(page, B.id, null);
    const unchanged = now === 'ไม่มีค่า';
    return {
      ok: no === '014' ? unchanged && warned : no === '015' && typed !== value ? null : unchanged,
      actual: `พิมพ์ ${value} → ช่องแสดง "${typed}" · ${put} · ค่าที่เก็บ ${now}${onPage ? ` · ข้อความ: ${msg.slice(-140)}` : ''}`,
      mark: onPage ? m.card : undefined,
      seen: typed !== value ? `เปลี่ยนเป็น ${typed} ไม่เตือน` : put,
    };
  });
tc('017', async (page) => {
  const m = await openMaster(page, B.id);
  await m.qty.click();
  await page.keyboard.type('abc');
  await page.waitForTimeout(700);
  const focused = await m.qty.inputValue();
  await m.qty.press('Tab');
  await page.waitForTimeout(1_000);
  const after = await m.qty.inputValue();
  return { ok: after === '', actual: `พิมพ์ abc → ขณะพิมพ์ "${focused}" · ออกจากช่อง "${after}"`, mark: m.card };
});

// ====================== ชุด ORDER (ไม่แก้ทะเบียนยา) ======================
async function fresh(page: Page) {
  await openOrder(page);
  await clearCart(page);
}
tc('004', async (page) => {
  await fresh(page);
  const q = await select(page, A.code);
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: q === '10', actual: `เลือกยา A → จำนวนที่จ่าย "${q}"`, mark: qtyBox(page) };
});
tc('005', async (page) => {
  await fresh(page);
  const a = await select(page, A.code);
  await add(page, A.code);
  const c = await select(page, C.code);
  await qtyBox(page).scrollIntoViewIfNeeded();
  const r = { ok: a === '10' && c === '20', actual: `ยา A "${a}" · ยา C "${c}"`, mark: qtyBox(page) };
  return r;
});
tc('006', async (page) => {
  await fresh(page);
  await select(page, A.code);
  const u = await dispenseUnit(page);
  await add(page, A.code);
  const row = main(page).getByRole('row').filter({ hasText: drugCodeRe(A.code) }).last();
  const cell = flat(await row.locator('td').nth(5).innerText());
  return { ok: /tablet/i.test(u) && /tablet/i.test(cell), actual: `ฟอร์ม "${u}" · รายการ "${cell}"`, mark: row };
});
tc('007', async (page) => {
  await fresh(page);
  const first = await select(page, A.code);
  await main(page).getByText('ความถี่', { exact: true }).locator('xpath=following::input[@role="spinbutton"][1]').fill('3');
  await main(page).getByText('หน่วยเวลา', { exact: true }).locator('xpath=following::div[contains(concat(" ",@class," ")," ant-select ")][1]').click();
  await options(page).filter({ hasText: /^วัน$/ }).first().click();
  await main(page).getByRole('spinbutton', { name: 'ระยะเวลาการใช้' }).last().fill('7');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(3_000);
  const q = await qtyBox(page).inputValue();
  const usage = await main(page).getByRole('textbox', { name: /^\* วิธีใช้/ }).inputValue();
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: first === '10' && q === '10', actual: `ตอนเลือก "${first}" · หลังตั้ง 3 ครั้ง/วัน 7 วัน "${q}" · วิธีใช้ "${usage}"`, mark: qtyBox(page) };
});
tc('010', async (page) => {
  await fresh(page);
  const q = await select(page, B.code);
  const usage = await main(page).getByRole('textbox', { name: /^\* วิธีใช้/ }).inputValue();
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: q === '', actual: `เลือกยา B (ไม่ตั้งค่า) → จำนวน "${q}" · ระบบเติมวิธีใช้ให้เอง "${usage}"`, mark: qtyBox(page), seen: q };
});
tc('008', async (page) => {
  await fresh(page);
  const q = await select(page, A.code);
  const r = await addAndSend(page, A.code, '10');
  return { ...r, ok: r.ok && q === '10', actual: `ไม่แก้จำนวน (${q}) · ${r.actual}` };
});
tc('009', async (page) => {
  await fresh(page);
  await select(page, A.code);
  await qtyBox(page).fill('5');
  return addAndSend(page, A.code, '5');
});
tc('011', async (page) => {
  await fresh(page);
  await select(page, B.code);
  await qtyBox(page).fill('15');
  return addAndSend(page, B.code, '15');
});
tc('018', async (page) => {
  await fresh(page);
  await select(page, B.code);
  await qtyBox(page).fill('');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(2_000);
  const q = await qtyBox(page).inputValue();
  const before = await unsentRowsOf(page, B.code).count();
  const btn = main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ });
  const disabled = await btn.isDisabled();
  if (!disabled) await btn.click();
  await page.waitForTimeout(3_000);
  const added = (await unsentRowsOf(page, B.code).count()) - before;
  const warn = (await page.locator('.ant-form-item-explain-error:visible, .ant-message-notice:visible, .ant-notification-notice:visible').allInnerTexts()).map(flat).join(' / ');
  await qtyBox(page).scrollIntoViewIfNeeded().catch(() => undefined);
  return { ok: added === 0 && (disabled || warn !== ''), actual: `จำนวน "${q}" · ปุ่มเพิ่มลงตะกร้า${disabled ? 'กดไม่ได้' : 'กดได้'} · แถวเพิ่ม ${added} · ข้อความ "${warn}"`, mark: qtyBox(page).locator('xpath=ancestor::div[contains(concat(" ",@class," ")," ant-form-item ")][1]') };
});
tc('019', async (page) => {
  await fresh(page);
  await select(page, A.code);
  await qtyBox(page).fill('11');
  return addAndSend(page, A.code, '11');
});
tc('021', async (page) => {
  await fresh(page);
  const first = await select(page, A.code);
  await qtyBox(page).fill('5');
  await main(page).getByRole('spinbutton', { name: 'ระยะเวลาการใช้' }).last().fill('2');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(3_000);
  const q = await qtyBox(page).inputValue();
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: q === '5', actual: `ค่าเริ่ม "${first}" แก้เป็น 5 แล้วเปลี่ยนระยะเวลา 2 สัปดาห์ → "${q}"`, mark: qtyBox(page) };
});
tc('022', async (page) => {
  await fresh(page);
  await select(page, A.code);
  await qtyBox(page).fill('5');
  await add(page, A.code);
  const row = main(page).getByRole('row').filter({ hasText: drugCodeRe(A.code) }).filter({ has: page.locator('.anticon-edit') }).last();
  await row.locator('.anticon-edit').first().click();
  await qtyBox(page).waitFor({ timeout: 30_000 });
  await page.waitForTimeout(4_000);
  const q = await qtyBox(page).inputValue();
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: q === '5', actual: `เปิดแก้ไขรายการในตะกร้า → จำนวน "${q}"`, mark: qtyBox(page) };
});

// ====================== ชุด READ (IPD + Compact · ไม่แก้ข้อมูล) ======================
async function openIpdOrder(page: Page) {
  await page.goto(`/cortex/next/patients/${IPD.hn}?an=${IPD.an}&fromApp=ipd`);
  await expect(main(page).getByText(`HN ${IPD.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  const menu = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /Physician Order$/ }).first();
  const search = main(page).getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).first();
  await expect(async () => {
    if (!(await search.isVisible().catch(() => false))) await menu.click({ force: true });
    await page.mouse.move(700, 700);
    await expect(search).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 120_000 });
  const classic = main(page).getByText('รูปแบบเดิม', { exact: true }).filter({ visible: true }).last();
  if (await classic.isVisible().catch(() => false)) {
    await classic.click();
    await page.waitForTimeout(2_000);
  }
  await search.click();
  await search.pressSequentially(A.code, { delay: 40 });
  await readyClip(page);
  await options(page).filter({ hasText: drugCodeRe(A.code) }).first().click();
  await page.waitForTimeout(5_000);
  await page.getByText('1 tab po bid pc', { exact: true }).filter({ visible: true }).first().click();
  await page.waitForTimeout(3_000);
}
/** ช่องจำนวนในฟอร์มยา IPD (ถ้ามี) */
async function ipdQty(page: Page) {
  const box = main(page).getByRole('spinbutton', { name: /จำนวน(ที่)?จ่าย|^จำนวน/ }).filter({ visible: true }).first();
  return (await box.count()) ? { box, value: await box.inputValue() } : undefined;
}
tc('025', async (page) => {
  await openIpdOrder(page);
  const q = await ipdQty(page);
  if (!q) return { ok: true, actual: 'ฟอร์ม Physician Order ผู้ป่วยในไม่มีช่องจำนวนที่จ่าย จึงไม่มีการเติม 10' };
  await q.box.scrollIntoViewIfNeeded();
  return { ok: q.value !== '10', actual: `ผู้ป่วยใน จำนวน "${q.value}"`, mark: q.box };
});
tc('026', async (page) => {
  await openIpdOrder(page);
  const home = main(page).getByText('Home med', { exact: true }).filter({ visible: true }).first();
  if (!(await home.count())) return { ok: null, seen: 'ไม่พบตัวเลือก Home med', mark: main(page).getByText('Continue Order', { exact: true }).filter({ visible: true }).first(), actual: 'ไม่พบตัวเลือก Home med ในฟอร์มสั่งยาผู้ป่วยใน (ต้องทำผ่านขั้นจำหน่าย ยังไม่ได้ลอง)' };
  await home.click();
  await page.waitForTimeout(3_000);
  const q = await ipdQty(page);
  if (!q) return { ok: true, actual: 'เลือก Home med แล้วไม่มีช่องจำนวนที่จ่าย จึงไม่มีการเติม 10', mark: home };
  await q.box.scrollIntoViewIfNeeded();
  return { ok: q.value !== '10', actual: `ผู้ป่วยใน Home med จำนวน "${q.value}"`, mark: q.box };
});
tc(
  '027',
  async (page) => {
    // ร่างตะกร้า Compact ตอบสำเร็จปลอม — ไม่ทิ้งรายการค้างในตะกร้าของผู้ป่วย
    await page.route(/\/cortex-api\/drafts/, async (route) => {
      if (route.request().method() !== 'PUT') return route.fallback();
      const now = new Date().toISOString();
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { ...(route.request().postDataJSON() as object), createdAt: now, updatedAt: now } }) });
    });
    await openEmrCpoe(page, state());
    const box = page.getByRole('combobox', { name: /ค้นหา ยา/ });
    await box.click();
    await box.fill(A.code);
    await options(page).filter({ hasText: A.name }).first().click();
    await page.waitForTimeout(5_000);
    const row = main(page).getByRole('row').filter({ hasText: A.name }).last();
    const q = await row.locator('input[role="spinbutton"]').first().inputValue({ timeout: 10_000 });
    return { ok: q === '10', actual: `Compact จำนวน "${q}"`, mark: row, seen: q === '' ? 'ช่องจำนวนว่าง' : q };
  },
  { layout: 'compact' },
);

// ====================== ชุด LAST (แก้ค่ายา A ต่อเนื่อง) ======================
tc('023', async (page) => {
  await page.goto('/cortex/apps');
  await expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  await openOrder(page);
  await main(page).getByRole("row").filter({ hasText: drugCodeRe(A.code) }).first().waitFor({ timeout: 30_000 });
  await page.waitForTimeout(3_000);
  const before = await listQty(page, A.code);
  if (!before.includes('10')) return { ok: null, actual: `ไม่มีคำสั่งเดิมจำนวน 10 ให้เทียบ [${before.join(', ')}]` };
  PRESET[A.code] = 12;
  await openOrder(page);
  await main(page).getByRole("row").filter({ hasText: drugCodeRe(A.code) }).first().waitFor({ timeout: 30_000 });
  await page.waitForTimeout(3_000);
  const after = await listQty(page, A.code);
  const row = main(page).getByRole('row').filter({ hasText: drugCodeRe(A.code) }).first();
  return { ok: JSON.stringify(after) === JSON.stringify(before), actual: `ก่อนแก้ [${before.join(', ')}] · หลังแก้ค่าเริ่มต้นเป็น 12 [${after.join(', ')}]`, mark: row };
});
tc('012', async (page) => {
  await setPreset(page, A.id, '12');
  await fresh(page);
  const q = await select(page, A.code);
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: q === '12', actual: `แก้ค่าเริ่มต้นเป็น 12 → สั่งยาแสดง "${q}"`, mark: qtyBox(page) };
});
tc('013', async (page) => {
  const set = await setPreset(page, A.id, null);
  await fresh(page);
  const q = await select(page, A.code);
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: q === '', actual: `ล้างค่า (${set.now}) → จำนวน "${q}"`, mark: qtyBox(page) };
});
tc('020', async (page) => {
  PRESET[A.code] = 1;
  await fresh(page);
  const q = await select(page, A.code);
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: q === '1', actual: `ค่าเริ่มต้นจำลอง 1 → สั่งยาแสดง "${q}"`, mark: qtyBox(page) };
});
tc('024', async (page) => {
  await setPreset(page, A.id, '10');
  const m = await openMaster(page, A.id);
  await m.qty.fill('12');
  await m.qty.press('Tab');
  await page.getByRole('button', { name: 'ย้อนกลับ', exact: true }).first().click();
  const confirm = page.locator('.ant-modal:visible').getByRole('button', { name: /ยืนยัน|ตกลง|ออก/ }).last();
  if (await confirm.isVisible({ timeout: 3_000 }).catch(() => false)) await confirm.click();
  const now = await stored(page, A.id);
  await fresh(page);
  const q = await select(page, A.code);
  await qtyBox(page).scrollIntoViewIfNeeded();
  return { ok: q === '10', actual: `แก้เป็น 12 ไม่บันทึก (เก็บจริง ${now}) → สั่งยาแสดง "${q}"`, mark: qtyBox(page) };
});

// ====================== คืนค่า ======================
test('RESTORE คืนค่ายา A / B / C @restore', async ({ page }) => {
  test.setTimeout(8 * 60_000);
  await page.goto('/cortex/apps');
  await expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  for (const d of [A, B, C]) {
    if ((await stored(page, d.id)) !== 'ไม่มีค่า') await setPreset(page, d.id, null);
    const now = ((await (await page.request.get(`/cortex-api/medications/${d.id}`, { headers: { authorization: auth } })).json()) as { data: Record<string, unknown> }).data;
    const orig = (JSON.parse(fs.readFileSync(`${OUT}/orig-${d.id}.json`, 'utf8')) as { data: Record<string, unknown> }).data;
    const diffs: string[] = [];
    const walk = (a: unknown, b: unknown, p: string) => {
      if (/(updatedAt|updatedBy|version|createdAt)$/.test(p)) return;
      if (a && b && typeof a === 'object' && typeof b === 'object') {
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${p}.${k}`);
      } else if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push(`${p}: ${JSON.stringify(a)?.slice(0, 80)} → ${JSON.stringify(b)?.slice(0, 80)}`);
    };
    walk(orig, now, path.basename(d.code));
    console.log(`DIFF ${d.code} ${diffs.length} ${diffs.slice(0, 15).join(' | ')}`);
  }
});

test('VERIFY อ่านจำนวนของคำสั่งที่ส่งแล้ว @verify', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await useExistingOrderLayout(page);
  await openOrder(page);
  await page.waitForTimeout(3_000);
  for (const d of [A, B]) {
    console.log(`SENT ${d.code} [${(await listQty(page, d.code)).join(', ')}]`);
    console.log(`ROW ${flat(await main(page).getByRole('row').filter({ hasText: drugCodeRe(d.code) }).first().locator('td').allInnerTexts().then((x) => x.join(' | ')))}`);
  }
  await main(page).getByRole('row').filter({ hasText: drugCodeRe(A.code) }).first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/TC-008-009-011-019-sent.png` });
});
