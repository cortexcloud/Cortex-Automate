import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page, Response } from '@playwright/test';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import type { ErVisit } from '../../../helpers/functions/er';
import { alerted, clearEvidenceMarks, clicked, expected, filled, hideCompareTable, holdForClip, makeRunner, markEvidence, showCompareTable, snapEvidence, type CompareRow } from '../../../helpers/functions/evidence';
import { startClip } from '../../../helpers/functions/fixtures';
import { putToBed } from '../../../helpers/functions/ipd-admit';
import { cartRowsOf, createWalkInVisit, drugCodeRe, openEmrCpoe, selectDrugExact, signAllOrders, unsentRowsOf, useExistingOrderLayout } from '../../../helpers/functions/opd-order-prep';
import { expectPatientInfo, fillNewPatientForm, gotoReception, openNewVisitPanel, saveNewPatient } from '../../../helpers/functions/reception';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { answerOrderAlert, deleteCartRows } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { createOpdAdmitRequest, openCreateAn, submitCreateAn } from '../../../mock-data/station-adm';
import { orderAlert, recordMockPatient, scheduleWalkInRequest, SYSTEM } from '../../../mock-data/uat-er';

// การ์ดบั๊ก SBH-4623 [CPOE] ยาใช้ภายนอก / ยาหยอดตา กดเพิ่มลงตะกร้าไม่ได้ (ErrInvalidAdministrativeRoute) — ส่วนแก้ SBH-4699 (cortex-ui#3301)
// EXE SBH-5257 (RT 2.10.0) · HPY SBH-5258 (TC-001–010 = SBH-5260–5269) · EDG SBH-5259 (TC-011–013 = SBH-5270–5272)
// รันบน SBH Dev (ผู้ใช้สั่ง 21 ธ.ค. 2026) · Super_User · คลิปแยกต่อ TC (R61)
// ผู้ใช้ตอบ 21 ธ.ค.: OPD สร้างผู้ป่วยใหม่ 1 ราย (Visit เปิดทิ้งไว้) · IPD สร้างใหม่ + Admit + ลงเตียง · ยา Route อื่นใช้ตามที่เสนอ ติดปัญหาให้ลองตัวอื่น · ลงผล + สถานะ
// ข้อมูลจดใน .cache/4623/state.json — รันซ้ำใช้ผู้ป่วยเดิม
//   @SBH-4623-PREP-OPD   สร้างผู้ป่วย OPD + Visit Walk-in
//   @SBH-4623-OPD        TC-001–008 · 011–013 (SBH4623_ONLY=001,005 = รันเฉพาะ TC)
//   @SBH-4623-PREP-IPD   สร้างผู้ป่วย IPD + Visit Walk-in → Admit Request → สร้าง AN → ลงเตียง (ทำต่อจากขั้นที่ค้างได้)
//   @SBH-4623-IPD        TC-009–010
//   @SBH-4623-CLEAN      ลบแถวที่ยังไม่ส่ง + ยกเลิก Order ที่ส่งแล้วของผู้ป่วย OPD
// รัน: npm run test:sbh-dev -- --headed --no-deps --project=chrome --grep "@SBH-4623-OPD( |$)"

const STATE = path.join(__dirname, '..', '..', '..', '.cache', '4623', 'state.json');
type Who = { hn: string; vn: string; en: string; name?: string; admitId?: number; ward?: string; an?: string; bed?: string; inBed?: boolean };
type State = { opd?: Who; ipd?: Who };
const load = (): State => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const save = (s: State) => {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 1));
};

type Drug = { code: string; name: string; kind: string; qty: string; usage: string };
const D = {
  piroxicam: { code: 'MED0002001', name: 'PIROXICAM GEL 0.5%, 25 G', kind: 'ยาเจลทาภายนอก', qty: '1', usage: 'ทาบริเวณที่ปวด วันละ 2 ครั้ง' },
  methyl: { code: 'MED0001020', name: 'Methyl Salicylate Ointment Compound, 15 g', kind: 'ยาขี้ผึ้ง', qty: '1', usage: 'ทาบริเวณที่ปวด วันละ 2 ครั้ง' },
  sa: { code: 'MED0002518', name: 'SA 10% CREAM/15 GM', kind: 'ยาครีม', qty: '1', usage: 'ทาบริเวณที่เป็น วันละ 2 ครั้ง' },
  brimonidine: { code: 'MED0001893', name: 'BRIMONIDINE 0.1%, 5 ML EYE DROP', kind: 'ยาหยอดตา', qty: '1', usage: 'หยอดตาทั้ง 2 ข้าง ครั้งละ 1 หยด วันละ 2 ครั้ง' },
  para: { code: 'MED0000619', name: 'PARACETAMOL 500 MG TABLET', kind: 'ยาเม็ด', qty: '10', usage: 'รับประทานครั้งละ 1 เม็ด วันละ 3 ครั้ง หลังอาหาร' },
  syrup: { code: 'MED0000624', name: 'PARACETAMOL SYRUP 250 MG/5 ML, 60 ML', kind: 'ยาน้ำ', qty: '1', usage: 'รับประทานครั้งละ 1 ช้อนชา วันละ 3 ครั้ง' },
  dexa: { code: 'MED0000756', name: 'DEXAMETHASONE 5 MG/ML, 1 ML INJECTION', kind: 'ยาฉีด', qty: '1', usage: 'ฉีด 1 ml ครั้งเดียว' },
  nasal: { code: 'MED0002121', name: 'OXYMETAZOLINE 0.05%,10 ML NASAL SPRAY', kind: 'ยาพ่นจมูก', qty: '1', usage: 'พ่นจมูกข้างละ 1 ครั้ง วันละ 2 ครั้ง' },
  nasal2: { code: 'MED0001116', name: 'OXYMETAZOLINE 0.025%,10 ML NOSE DROP', kind: 'ยาหยอดจมูก', qty: '1', usage: 'หยอดจมูกข้างละ 1 หยด วันละ 2 ครั้ง' },
  rectal: { code: 'MED0001741', name: 'PARACETAMOL RECTAL SUPPO 250 MG', kind: 'ยาเหน็บทวาร', qty: '1', usage: 'เหน็บทวาร 1 เม็ด เมื่อมีไข้' },
  rectal2: { code: 'MED0000847', name: 'BISACODYL 10 MG SUPPOSITORY TABLET', kind: 'ยาเหน็บทวาร', qty: '1', usage: 'เหน็บทวาร 1 เม็ด ก่อนนอน' },
  resp: { code: 'MED0001128', name: 'SALBUTAMOL 2.5 MG/2.5 ML NEBULISER SOLUTION, 2.5 ML', kind: 'ยาพ่นสูด', qty: '1', usage: 'พ่นสูดครั้งละ 1 หลอด เมื่อหอบ' },
  resp2: { code: 'MED0001127', name: 'SALBUTAMOL 0.1 MG, 200 DOSES SPRAY (NON-CFC)', kind: 'ยาพ่นสูด', qty: '1', usage: 'พ่นสูดครั้งละ 2 กด เมื่อหอบ' },
} satisfies Record<string, Drug>;

/** TC ที่เพิ่มยาลงตะกร้า OPD → ยาที่ลอง (ตัวแรกตามที่เสนอ · ที่เหลือเป็นตัวสำรองเมื่อค้นไม่เจอ / ฟอร์มไม่ขึ้น) */
const OPD_TC: [string, Drug[]][] = [
  ['001', [D.piroxicam]], ['002', [D.methyl]], ['003', [D.sa]], ['004', [D.brimonidine]],
  ['006', [D.para]], ['007', [D.syrup]], ['008', [D.dexa]],
  ['011', [D.nasal, D.nasal2]], ['012', [D.rectal, D.rectal2]], ['013', [D.resp, D.resp2]],
];
/** TC ที่ทดสอบ Route เฉพาะ (SBH-4699) — ระบบไม่เติม Route นี้ให้ → เลือกจาก Route / Mode เอง (ฟอร์มกรอกวิธีใช้ให้ครบ) */
const TARGET_ROUTE: Record<string, RegExp> = { '011': /Nasal/i, '012': /Rect/i, '013': /Respirat|Inhal/i };
const TC = (n: string) => `TC-${n} (SBH-${5259 + Number(n)})`;
const linear = (id: string) => ({ type: 'issue', description: `https://linear.app/cortexcloud/issue/${id}` });
const ONLY = (process.env.SBH4623_ONLY ?? '').split(',').filter(Boolean);
const run = (tc: string) => !ONLY.length || ONLY.includes(tc);
const squash = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();
const main = (page: Page) => page.getByRole('main');
const ERROR_TEXT = /เกิดข้อผิดพลาดในระบบ|ErrInvalidAdministrativeRoute|ไม่สำเร็จ/;

/** init script: จดหน้าต่าง / แจ้งเตือนทุกอันที่เปิดขึ้นลง window.__alerts (แจ้งเตือนหายเองใน ~4 วิ) */
function recordAlerts() {
  const w = window as unknown as { __alerts: string[] };
  w.__alerts = [];
  new MutationObserver(() => {
    for (const el of document.querySelectorAll('.ant-modal-content:not([data-a4623]), .ant-notification-notice:not([data-a4623]), .ant-message-notice:not([data-a4623])')) {
      const t = (el.textContent ?? '').trim();
      if (!t) continue;
      el.setAttribute('data-a4623', '1');
      w.__alerts.push(t.replace(/\s+/g, ' ').slice(0, 400));
    }
  }).observe(document, { childList: true, subtree: true, characterData: true });
}
const alertsSoFar = (page: Page) => page.evaluate(() => (window as unknown as { __alerts?: string[] }).__alerts ?? []).catch(() => [] as string[]);

/** ดัก response ของ mutation graphql ที่ชื่อตรง `name` (upsertOpdOrder / UpsertIpdOrder) → คืนตัวหยุด + รายการผล */
function watchMutation(page: Page, name: RegExp) {
  const seen: { status: number; ok: boolean; error: string }[] = [];
  const on = async (r: Response) => {
    if (!/graphql/.test(r.url()) || r.request().method() !== 'POST' || !name.test(r.request().postData() ?? '')) return;
    const body = await r.text().catch(() => '');
    const msg = body.match(/"message"\s*:\s*"([^"]+)"/)?.[1] ?? '';
    seen.push({ status: r.status(), ok: r.ok() && !/"errors"\s*:\s*\[/.test(body), error: msg });
  };
  page.on('response', on);
  return { seen, stop: () => page.off('response', on) };
}

/** ฟอร์มยาที่เลือกแล้ว: ส่วนที่ระบบเติมให้ (วิธีใช้ / Route) — ช่องไหนว่างค่อยเติมเอง (ไม่เปลี่ยน Route ที่ระบบเลือก) */
async function fillOpdForm(page: Page, d: Drug): Promise<{ usage: Locator; route: Locator; routeText: string; usageText: string; filledByUs: string[] }> {
  const m = main(page);
  await expect(m.getByText(/กำลังโหลดข้อมูลอ้างอิงวิธีใช้ยา|กำลังคำนวณ/).first()).toBeHidden({ timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(1_500);
  const usage = m.getByRole('textbox', { name: /^\* วิธีใช้/ });
  const dose = m.getByRole('spinbutton', { name: 'ขนาดยา' });
  const routeInput = dose.locator('xpath=following::input[@role="combobox"][2]');
  const route = routeInput.locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
  const filledByUs: string[] = [];
  if (!(await usage.inputValue())) {
    if (!(await dose.inputValue().catch(() => '1'))) { await dose.fill('1'); filledByUs.push('ขนาดยา 1'); }
    if (!squash(await route.innerText().catch(() => '')) && (await routeInput.isEnabled().catch(() => false))) {
      await routeInput.focus();
      await page.keyboard.press('ArrowDown');
      const opt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
      if (await opt.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true, () => false)) { filledByUs.push(`Route ${squash(await opt.innerText())}`); await opt.click(); }
    }
    const frequency = m.getByText('ความถี่', { exact: true }).locator('xpath=following::input[@role="spinbutton"][1]');
    if ((await frequency.isEnabled().catch(() => false)) && !(await frequency.inputValue().catch(() => '1'))) { await frequency.fill('1'); filledByUs.push('ความถี่ 1'); }
    await page.waitForTimeout(800);
    if (!(await usage.inputValue())) { await usage.fill(d.usage); filledByUs.push(`วิธีใช้ "${d.usage}"`); }
  }
  const checked = m.getByRole('button', { name: 'ตรวจสอบแล้ว' });
  if (await checked.isVisible().catch(() => false)) await checked.click();
  await m.getByRole('spinbutton', { name: /จำนวนที่จ่าย/ }).fill(d.qty);
  await page.waitForTimeout(600);
  return { usage, route, routeText: squash(await route.innerText().catch(() => '')), usageText: await usage.inputValue(), filledByUs };
}

test.describe('SBH-4623 ยาใช้ภายนอก / ยาหยอดตา เพิ่มลงตะกร้า (SBH Dev)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(SYSTEM !== 'sbh-dev', 'SBH-4623 รันบน SBH Dev (ผู้ใช้สั่ง 21 ธ.ค. 2026)');
    test.setTimeout(60 * 60_000);
    await useExistingOrderLayout(page);
    await page.context().addInitScript(recordAlerts);
  });

  async function newPatientWithVisit(page: Page, label: string): Promise<Who> {
    const patient = newTestPatient('Mc4623');
    await gotoReception(page);
    await main(page).waitFor();
    await fillNewPatientForm(page, patient);
    const hn = await saveNewPatient(page);
    if (await expectPatientInfo(page)) await openNewVisitPanel(page);
    const v = await createWalkInVisit(page);
    recordMockPatient(`SBH-4623 ${label}`, patient, { hn, ...v }, 'SBH Dev · Visit เปิดอยู่');
    const r = await scheduleWalkInRequest(page, hn);
    console.log(`  ${label} HN ${hn} · ${v.vn} · ${v.en} · ลงตาราง ${r.doctor} ${r.slot}`);
    return { hn, ...v, name: `${patient.firstName} ${patient.familyName}` };
  }

  test('เตรียม: ผู้ป่วย OPD + Visit Walk-in', { tag: ['@SBH-4623-PREP-OPD'] }, async ({ page }) => {
    const s = load();
    if (s.opd) return console.log(`  มีผู้ป่วย OPD แล้ว HN ${s.opd.hn} · ${s.opd.vn}`);
    s.opd = await newPatientWithVisit(page, 'OPD');
    save(s);
  });

  test('เตรียม: ผู้ป่วย IPD → Admit → AN → ลงเตียง', { tag: ['@SBH-4623-PREP-IPD'] }, async ({ page }) => {
    const s = load();
    const getAuth = trackAuthorization(page);
    if (!s.ipd) { s.ipd = await newPatientWithVisit(page, 'IPD'); save(s); }
    const w = s.ipd;
    const visit = { hn: w.hn, vn: w.vn, en: w.en } as unknown as ErVisit;
    if (!w.admitId) {
      await openEmrCpoe(page, w);
      const r = await createOpdAdmitRequest(page, getAuth, w.en);
      w.admitId = r.id;
      w.ward = r.ward;
      save(s);
      console.log(`  คำขอ Admit ${r.id} ${r.status} · ${r.ward}`);
    }
    if (!w.an) {
      await openCreateAn(page, w.hn);
      const r = await submitCreateAn(page, { skipBed: true });
      w.an = r.an;
      w.bed = r.bed;
      save(s);
      console.log(`  AN ${r.an} · จองเตียง ${r.bed}`);
    }
    if (!w.inBed) {
      w.bed = await putToBed(page, visit, w.ward ?? '', (t, d) => console.log(`  ${t}: ${d}`), { anyWard: true });
      w.inBed = true;
      save(s);
    }
  });

  test(
    'OPD — เพิ่มยาใช้ภายนอก / ยาหยอดตา / ยาเม็ด / ยาน้ำ / ยาฉีด / Route อื่น ลงตะกร้า + ส่งคำสั่ง',
    { tag: ['@SBH-4623', '@SBH-4623-OPD'], annotation: ['001', '002', '003', '004', '005', '006', '007', '008', '011', '012', '013'].map((t) => linear(`SBH-${5259 + Number(t)}`)).concat(linear('SBH-4623'), linear('SBH-5257')) },
    async ({ page }) => {
      const { note, soft, finish } = makeRunner(page);
      const w = load().opd;
      expect(w, 'ต้องเตรียมผู้ป่วย OPD ก่อน (@SBH-4623-PREP-OPD)').toBeTruthy();
      note('ผู้ป่วย', `OPD HN ${w!.hn} · ${w!.vn} · ${w!.en}`);
      await openEmrCpoe(page, w!);
      // แถวที่ค้างจากรอบซ้อม (ยังไม่ส่ง) ลบก่อน — ไม่ให้ TC เพิ่มยาซ้ำแล้วติดหน้าต่าง Drug Duplication
      for (const [tc, tries] of OPD_TC) if (run(tc)) for (const t of tries) if (await unsentRowsOf(page, t.code).count()) await deleteCartRows(page, t.code).then(() => note('ลบแถวรอบซ้อม', t.code), () => undefined);
      const used: Record<string, Drug> = {};

      /** 1 TC = เลือกยา → (ก่อนกด) → เพิ่มลงตะกร้า → Expected ไม่มีข้อผิดพลาด + แถวยาเข้าตะกร้า */
      const addCase = async (tc: string, tries: Drug[]) => {
        await startClip(page, `TC-${tc}`);
        let d: Drug | undefined;
        let form: Awaited<ReturnType<typeof fillOpdForm>> | undefined;
        for (const [i, t] of tries.entries()) {
          // ค้นยาครั้งแรกหลังลบแถว / ส่งคำสั่งบางทีรายการไม่ขึ้น (SBH Dev 21 ธ.ค.) → ลองซ้ำ 1 ครั้งก่อน
          const pick = async () => {
            await selectDrugExact(page, t.code).catch(async () => {
              await page.keyboard.press('Escape');
              await page.mouse.move(400, 600);
              await page.waitForTimeout(3_000);
              await selectDrugExact(page, t.code);
            });
            await markEvidence(filled(page.getByRole('combobox', { name: /ค้นหา ยา/ }), t.code), expected(main(page).getByText('รูปแบบวิธีใช้ยา', { exact: true }).first(), 'ฟอร์มสั่งยาเปิด'));
          };
          if (!(await soft(`${TC(tc)} ขั้น 3 ค้นหาและเลือกยา ${t.code} ${t.kind}`, pick))) {
            note(`${TC(tc)} ค้นยา ${t.code}`, 'เลือกยาไม่ได้');
            await page.keyboard.press('Escape');
            await page.getByRole('combobox', { name: /ค้นหา ยา/ }).fill('').catch(() => undefined);
            continue;
          }
          let f = await fillOpdForm(page, t);
          const want = TARGET_ROUTE[tc];
          if (want && !want.test(f.routeText)) {
            // TC Route เฉพาะ: ระบบเติม Route อื่น / ไม่เติม → เลือก Route ที่ TC ต้องการจาก Route / Mode แล้วกรอกวิธีใช้ใหม่
            const routeInput = main(page).getByRole('spinbutton', { name: 'ขนาดยา' }).locator('xpath=following::input[@role="combobox"][2]');
            await routeInput.click({ force: true }).catch(() => undefined);
            await routeInput.fill('').catch(() => undefined);
            const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
            await opts.first().waitFor({ state: 'visible', timeout: 6_000 }).catch(() => undefined);
            const all = (await opts.allInnerTexts()).map(squash);
            const idx = all.findIndex((x) => want.test(x));
            note(`${TC(tc)} ${t.code} Route / Mode`, `ระบบเติม "${f.routeText || '-'}" · ตัวเลือก ${all.slice(0, 15).join(', ')}${idx >= 0 ? ` → เลือก ${all[idx]}` : ' → ไม่มี Route ที่ต้องการ'}`);
            if (idx >= 0) {
              await opts.nth(idx).click();
              await page.waitForTimeout(1_500);
              const usage = main(page).getByRole('textbox', { name: /^\* วิธีใช้/ });
              if (!(await usage.inputValue())) await usage.fill(t.usage);
              // แก้คำสั่งยาแล้วฟอร์มให้ยืนยันข้อความวิธีใช้ ("ตรวจสอบข้อความวิธีใช้ให้ตรงกับคำสั่งยาที่แก้ไขก่อนบันทึก")
              const checked = main(page).getByRole('button', { name: 'ตรวจสอบแล้ว' });
              if (await checked.isVisible().catch(() => false)) await checked.click();
              await page.waitForTimeout(800);
              const u = await usage.inputValue();
              f = { ...f, routeText: all[idx], usageText: u, filledByUs: [...f.filledByUs, `Route ${all[idx]} (เลือกเอง)`, `วิธีใช้ "${u}"`] };
            } else {
              await page.keyboard.press('Escape');
              f = { ...f, routeText: '' };
            }
          }
          // ทะเบียนยาไม่มีทางให้ยา (ระบบเติม Route ไม่ได้) = ไม่ใช่อาการของการ์ด → ใช้ตัวสำรอง (ผู้ใช้อนุญาต 21 ธ.ค.)
          if ((/^(Route)?$/.test(f.routeText) || (want && !want.test(f.routeText))) && i < tries.length - 1) {
            note(`${TC(tc)} ${t.code}`, `ระบบไม่เติม Route / Mode ให้ (ทะเบียนยาไม่มีทางให้ยา · วิธีใช้ "${f.usageText}") — เปลี่ยนเป็นยาตัวสำรอง ${tries[i + 1].code}`);
            await snapEvidence(page, `TC-${tc} ${t.code} ไม่มี Route`);
            continue;
          }
          d = t;
          form = f;
          break;
        }
        if (!d || !form) return;
        used[tc] = d;
        await soft(`${TC(tc)} ขั้น 3 กรอกวิธีใช้และจำนวน ${d.qty}`, async () => {
          form = form!;
          note(`${TC(tc)} ฟอร์ม`, `Route "${form.routeText || '-'}" · วิธีใช้ "${form.usageText}" · เติมเอง: ${form.filledByUs.join(' · ') || 'ไม่มี (ระบบเติมให้ครบ)'}`);
          const add = main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ });
          await markEvidence(filled(form.usage, form.usageText.slice(0, 40)), ...(form.routeText ? [filled(form.route, form.routeText)] : []), filled(main(page).getByRole('spinbutton', { name: /จำนวนที่จ่าย/ }), d!.qty), clicked(add));
          await snapEvidence(page, `TC-${tc} ก่อนกด เพิ่มลงตะกร้า`);
          await clearEvidenceMarks(page);
        });
        const before = await cartRowsOf(page, d.code).count();
        const alertsBefore = (await alertsSoFar(page)).length;
        const mut = watchMutation(page, /upsertOpdOrder/i);
        await soft(`${TC(tc)} ขั้น 4 กด เพิ่มลงตะกร้า`, async () => {
          await main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
          const alert = orderAlert(page);
          const notice = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: ERROR_TEXT }).first();
          await expect.poll(async () => (await cartRowsOf(page, d!.code).count()) > before || (await alert.isVisible()) || (await notice.isVisible()), { timeout: 30_000, message: 'กดเพิ่มลงตะกร้าแล้วต้องมีแถวใหม่ / หน้าต่าง / แจ้งเตือน' }).toBe(true).catch(() => undefined);
          if (await alert.isVisible().catch(() => false)) note(`${TC(tc)} Drug Alert`, (await answerOrderAlert(page, 'ทดสอบ SBH-4623')).text.slice(0, 160));
          if (await notice.isVisible().catch(() => false)) {
            await notice.hover().catch(() => undefined);
            await markEvidence(alerted(notice));
            await snapEvidence(page, `TC-${tc} แจ้งเตือนหลังกด`);
            await clearEvidenceMarks(page);
          }
          await expect.poll(() => cartRowsOf(page, d!.code).count(), { timeout: 15_000 }).toBeGreaterThan(before).catch(() => undefined);
          const okNotice = page.locator('.ant-notification-notice, .ant-message-notice').filter({ hasText: /สำเร็จ/ }).first();
          if (await okNotice.isVisible().catch(() => false)) {
            await okNotice.hover().catch(() => undefined);
            await markEvidence(alerted(okNotice)).catch(() => undefined);
          } else await markEvidence(expected(cartRowsOf(page, d!.code).last(), 'แถวยาใหม่')).catch(() => undefined);
          await page.waitForTimeout(1_500);
        });
        mut.stop();
        const alerts = (await alertsSoFar(page)).slice(alertsBefore);
        const errors = alerts.filter((a) => ERROR_TEXT.test(a));
        const row = unsentRowsOf(page, d.code).last().locator('xpath=ancestor::tr[1]');
        const inCart = (await unsentRowsOf(page, d.code).count()) > 0 && (await cartRowsOf(page, d.code).count()) > before;
        const rowText = inCart ? squash(await row.innerText()).slice(0, 110) : '';
        note(`${TC(tc)} ผล`, `upsertOpdOrder ${mut.seen.map((x) => `${x.status}${x.ok ? ' สำเร็จ' : ` error ${x.error}`}`).join(' · ') || '(ไม่มี)'} · แจ้งเตือน ${alerts.join(' || ') || '(ไม่มี)'} · ตะกร้า ${inCart ? rowText : 'ไม่มีแถวใหม่'}`);
        await soft(`${TC(tc)} Expected — เพิ่ม ${d.kind} ${d.code} ลงตะกร้าได้ ไม่มีแจ้งเตือนข้อผิดพลาด`, async () => {
          const rows: CompareRow[] = [
            { label: 'แจ้งเตือนข้อผิดพลาด', values: ['ไม่มี "เกิดข้อผิดพลาดในระบบ"', errors[0]?.slice(0, 70) ?? 'ไม่มี'], same: errors.length === 0 },
            { label: 'บันทึกรายการ (upsertOpdOrder)', values: ['สำเร็จ', mut.seen.length ? mut.seen.map((x) => (x.ok ? `${x.status} สำเร็จ` : `${x.status} ${x.error}`)).join(' · ').slice(0, 70) : 'ไม่มีคำขอ'], same: mut.seen.length > 0 && mut.seen.every((x) => x.ok) },
            { label: 'ตะกร้า', values: [`มี ${d!.code} (ยังไม่ส่ง)`, inCart ? `มี ${d!.code} (ยังไม่ส่ง)` : 'ไม่มีแถวใหม่'], same: inCart },
            { label: 'วิธีใช้ / Route ในฟอร์ม', values: ['ตามที่กรอก', `${form?.routeText || '-'} · ${form?.usageText.slice(0, 40) ?? '-'}`], same: !!form?.usageText },
          ];
          if (inCart) await row.scrollIntoViewIfNeeded();
          await showCompareTable(page, `${TC(tc)} ผลการเพิ่ม ${d!.kind} ${d!.code}`, ['Expected', 'จริง'], rows, { side: 'right' });
          if (inCart) await markEvidence(expected(row, `${d!.code} เข้าตะกร้า`));
          else await markEvidence(expected(main(page).getByRole('button', { name: /เพิ่มลงตะกร้า/ }), `มีแถว ${d!.code} ในตะกร้า · จริง: ไม่มี`)).catch(() => undefined);
          await holdForClip(page, 2_000);
          for (const r of rows.slice(0, 3)) expect(r.same, `${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
        await page.mouse.move(400, 600);
      };

      for (const [tc, tries] of OPD_TC.slice(0, 4)) if (run(tc)) await addCase(tc, tries);

      if (run('005')) {
        await startClip(page, 'TC-005');
        const codes = OPD_TC.slice(0, 4).map(([tc, t]) => used[tc]?.code ?? t[0].code);
        await soft(`${TC('005')} ขั้น 1 ยาใช้ภายนอก / ยาหยอดตา 4 ตัวอยู่ในตะกร้า (ยังไม่ส่ง)`, async () => {
          const missing: string[] = [];
          for (const c of codes) if (!(await unsentRowsOf(page, c).count())) missing.push(c);
          const send = main(page).getByRole('button', { name: /ส่งคำสั่ง/ }).first();
          await markEvidence(...codes.filter((c) => !missing.includes(c)).map((c) => filled(unsentRowsOf(page, c).last())), clicked(send));
          await snapEvidence(page, 'TC-005 ก่อนกด ส่งคำสั่ง');
          await clearEvidenceMarks(page);
          expect(missing, `ยาที่ยังไม่อยู่ในตะกร้า: ${missing.join(', ')}`).toEqual([]);
        });
        const alertsBefore = (await alertsSoFar(page)).length;
        let r: Awaited<ReturnType<typeof signAllOrders>> | undefined;
        await soft(`${TC('005')} ขั้น 2 กด ส่งคำสั่ง`, async () => {
          r = await signAllOrders(page, 'ทดสอบ SBH-4623', { allowFail: true, timeout: 90_000 });
          note(`${TC('005')} ส่งคำสั่ง`, `accepted ${r.accepted}${r.error ? ` · ${r.error}` : ''}${r.dialogs.length ? ` · หน้าต่าง ${r.dialogs.join(' | ').slice(0, 200)}` : ''}`);
          const saved = main(page).getByText(/แก้ไขล่าสุดโดย/).first();
          if (await saved.isVisible().catch(() => false)) await markEvidence(expected(saved, 'ส่งคำสั่งแล้ว'));
        });
        const errors = (await alertsSoFar(page)).slice(alertsBefore).filter((a) => ERROR_TEXT.test(a));
        await soft(`${TC('005')} Expected — ส่งคำสั่งสำเร็จ ยาทั้ง 4 ตัวสถานะส่งคำสั่งแล้ว`, async () => {
          const rows: CompareRow[] = [
            { label: 'ส่งคำสั่ง (SignOPDOrders)', values: ['สำเร็จ', r?.accepted ? 'สำเร็จ (accepted)' : `ไม่สำเร็จ ${r?.error ?? ''}`.slice(0, 70)], same: !!r?.accepted },
            { label: 'แจ้งเตือนข้อผิดพลาด', values: ['ไม่มี', errors[0]?.slice(0, 70) ?? 'ไม่มี'], same: errors.length === 0 },
          ];
          const targets: Locator[] = [];
          for (const c of codes) {
            const unsent = await unsentRowsOf(page, c).count();
            const all = cartRowsOf(page, c);
            const status = squash(await all.last().innerText().catch(() => '')).split(' ')[0] ?? '';
            rows.push({ label: c, values: ['ส่งคำสั่งแล้ว (ไม่ใช่ ยังไม่ส่ง)', (await all.count()) ? (unsent ? 'ยังไม่ส่ง' : status || 'ส่งแล้ว') : 'ไม่มีแถว'], same: (await all.count()) > 0 && unsent === 0 });
            if (await all.count()) targets.push(all.last());
          }
          if (targets[0]) await targets[0].scrollIntoViewIfNeeded();
          await showCompareTable(page, `${TC('005')} ผลการส่งคำสั่ง`, ['Expected', 'จริง'], rows, { side: 'right' });
          await markEvidence(...targets.map((t, i) => (i === 0 ? expected(t, 'สถานะส่งคำสั่งแล้ว') : expected(t))));
          await holdForClip(page, 2_000);
          for (const x of rows) expect(x.same, `${x.label}: ${x.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      }

      for (const [tc, tries] of OPD_TC.slice(4)) if (run(tc)) await addCase(tc, tries);
      await startClip(page, 'after');
      note('ยาที่ใช้', Object.entries(used).map(([tc, d]) => `TC-${tc} ${d.code}`).join(' · '));
      finish();
    },
  );

  test(
    'IPD — เพิ่มยาใช้ภายนอก / ยาหยอดตา ใน Physician Order แล้วบันทึก',
    { tag: ['@SBH-4623', '@SBH-4623-IPD'], annotation: ['009', '010'].map((t) => linear(`SBH-${5259 + Number(t)}`)).concat(linear('SBH-4623'), linear('SBH-5257')) },
    async ({ page }) => {
      const { note, soft, finish } = makeRunner(page);
      const w = load().ipd;
      expect(w?.inBed, 'ต้องเตรียมผู้ป่วย IPD ลงเตียงก่อน (@SBH-4623-PREP-IPD)').toBeTruthy();
      note('ผู้ป่วย', `IPD HN ${w!.hn} · AN ${w!.an} · เตียง ${w!.bed} · Visit OPD ${w!.vn}`);
      const m = main(page);
      await page.goto(`/cortex/next/patients/${w!.hn}?an=${w!.an}&fromApp=ipd`);
      await expect(m.getByText(`HN ${w!.hn}`, { exact: true }).first()).toBeVisible({ timeout: 90_000 });
      const menu = page.getByRole('navigation', { name: 'การดำเนินการดูแลผู้ป่วย' }).getByRole('menuitem', { name: /Physician Order$/ }).first();
      const search = m.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).first();
      /** เปิดแผง Physician Order (หลังบันทึก แผงปิดเองกลับไป IPD Summary) · SBH Dev เปิดเป็น Compact → ใช้ "รูปแบบเดิม" แบบ helper ipdContinueOrder */
      const openPO = async () => {
        await expect(async () => {
          if (!(await search.isVisible().catch(() => false))) await menu.click({ force: true });
          await page.mouse.move(700, 700);
          await expect(search).toBeVisible({ timeout: 8_000 });
        }, 'เปิด Physician Order').toPass({ timeout: 120_000 });
        const classic = m.getByText('รูปแบบเดิม', { exact: true }).filter({ visible: true }).last();
        if (await classic.isVisible().catch(() => false)) { await classic.click(); await page.waitForTimeout(2_000); }
        await expect(search).toBeVisible({ timeout: 30_000 });
      };


      const ipdCase = async (tc: string, d: Drug, route: RegExp) => {
        await openPO();
        await startClip(page, `TC-${tc}`);
        await soft(`${TC(tc)} ขั้น 3 ค้นหายา ${d.code} ${d.kind} ใน Physician Order`, async () => {
          await search.click();
          await search.fill('');
          await search.pressSequentially(d.code, { delay: 40 });
          const opt = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: drugCodeRe(d.code) }).first();
          await expect(opt, `ค้นยา ${d.code}`).toBeVisible({ timeout: 20_000 });
          await opt.click();
          const dose = m.getByPlaceholder('ขนาดยา').filter({ visible: true }).first();
          await expect(dose).toBeVisible({ timeout: 20_000 });
          await page.waitForTimeout(2_500);
          // รายการแนะนำ Dosage เปิดเองบังฟอร์ม + tooltip ไอคอนยาตามเมาส์ → ปิดก่อนตีกรอบ
          if (await page.getByText('ระบุวิธีใช้เอง', { exact: true }).filter({ visible: true }).count()) await m.getByText('Order Search', { exact: true }).filter({ visible: true }).first().click(); // Escape ล้างฟอร์มยาที่เลือก — คลิกพื้นที่ว่างแทน
          await page.mouse.move(1200, 900);
          await page.waitForTimeout(600);
          await markEvidence(filled(search, d.code), expected(m.getByText(/^รูปแบบวิธีใช้/).filter({ visible: true }).first(), 'ฟอร์มยาเปิด'));
        });
        let routeText = '';
        await soft(`${TC(tc)} ขั้น 3 กรอกวิธีใช้และจำนวนจ่าย ${d.qty}`, async () => {
          const dose = m.getByPlaceholder('ขนาดยา').filter({ visible: true }).first();
          if (!(await dose.inputValue())) await dose.fill('1');
          const routeSel = m.getByText(/^Route/).filter({ visible: true }).first().locator('xpath=following::div[contains(concat(" ", @class, " "), " ant-select ")][1]');
          routeText = squash(await routeSel.innerText().catch(() => ''));
          if (!route.test(routeText)) {
            await routeSel.click().catch(() => undefined);
            const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
            await opts.first().waitFor({ state: 'visible', timeout: 6_000 }).catch(() => undefined);
            const all = (await opts.allInnerTexts()).map(squash);
            const idx = all.findIndex((x) => route.test(x));
            note(`${TC(tc)} Route`, `ระบบเติม "${routeText || '-'}" · ตัวเลือก ${all.slice(0, 14).join(', ')}${idx >= 0 ? ` → เลือก ${all[idx]}` : ''}`);
            if (idx >= 0) { await opts.nth(idx).click(); routeText = all[idx]; } else await page.keyboard.press('Escape');
          }
          // วิธีใช้แบบมีโครงสร้าง: ระบบเปิดรายการแนะนำ (Dosage · "1 g apply tid" …) → เลือกตัวแรกแบบผู้ใช้ (ไม่เลือก = "กรุณาระบุวิธีใช้งาน")
          const thai = m.getByText('วิธีใช้ภาษาไทย', { exact: true }).filter({ visible: true }).first().locator('xpath=following::textarea[1]');
          // ⚠ ห้ามกด Enter ในช่องวิธีการใช้ — ฟอร์มถูกส่งก่อนเลือกวิธีใช้ ขึ้น "กรุณาระบุวิธีใช้งาน" (SBH Dev 21 ธ.ค. รอบแรก) → คลิกตัวเลือกแรกในรายการแนะนำ
          if (!(await thai.inputValue().catch(() => ''))) {
            const how = m.getByPlaceholder('วิธีการใช้').filter({ visible: true }).first();
            await how.click().catch(() => undefined);
            const own = page.getByText('ระบุวิธีใช้เอง', { exact: true }).filter({ visible: true }).first();
            await own.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => undefined);
            const pop = own.locator('xpath=ancestor::div[.//*[normalize-space(text())="Dosage"]][1]');
            const item = pop.getByText(/วันละ/).filter({ visible: true }).first();
            if (await item.isVisible().catch(() => false)) {
              note(`${TC(tc)} วิธีใช้`, `เลือกจากรายการแนะนำ "${squash(await item.innerText())}"`);
              await item.click();
            }
            await page.waitForTimeout(1_500);
            if (!(await thai.inputValue().catch(() => ''))) await thai.fill(d.usage).catch(() => undefined);
          }
          if (await page.getByText('ระบุวิธีใช้เอง', { exact: true }).filter({ visible: true }).count()) await m.getByText('Order Search', { exact: true }).filter({ visible: true }).first().click();
          await page.mouse.move(1200, 900);
          await page.waitForTimeout(600);
          const usageText = squash(await thai.inputValue().catch(() => ''));
          const qty = m.getByText('จำนวนจ่าย', { exact: true }).first().locator('xpath=following::input[1]');
          await qty.scrollIntoViewIfNeeded();
          await qty.fill(d.qty);
          await page.keyboard.press('Tab');
          await page.waitForTimeout(800);
          routeText = squash(await routeSel.innerText().catch(() => routeText)) || routeText;
          note(`${TC(tc)} ฟอร์ม`, `Route "${routeText}" · ขนาดยา ${await dose.inputValue()} · วิธีใช้ "${usageText}" · จำนวนจ่าย ${d.qty}`);
          const add = m.getByRole('button', { name: /เพิ่มออเดอร์/ }).filter({ visible: true }).last();
          await thai.scrollIntoViewIfNeeded();
          await markEvidence(filled(thai, usageText.slice(0, 30)), filled(qty, d.qty), clicked(add));
          await snapEvidence(page, `TC-${tc} ก่อนกด เพิ่มออเดอร์`);
          await clearEvidenceMarks(page);
        });
        const alertsBefore = (await alertsSoFar(page)).length;
        const mut = watchMutation(page, /UpsertIpdOrder/i);
        const save = m.getByRole('button', { name: /^(save )?บันทึก$/ }).filter({ visible: true }).first();
        await soft(`${TC(tc)} ขั้น 4 กด เพิ่มออเดอร์ (ลงตะกร้า) แล้วกด บันทึก`, async () => {
          const add = m.getByRole('button', { name: /เพิ่มออเดอร์/ }).filter({ visible: true }).last();
          await add.scrollIntoViewIfNeeded();
          await add.click();
          // หน้าต่างเตือน (ยาซ้ำกับ Order รอบก่อนที่ยังไม่ Sign ฯลฯ) → จดข้อความ กรอกเหตุผล ยืนยัน
          const modal = page.locator('.ant-modal:visible').last();
          if (await modal.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) {
            note(`${TC(tc)} หน้าต่างหลังกดเพิ่มออเดอร์`, squash(await modal.innerText()).slice(0, 240));
            await markEvidence(alerted(modal)).catch(() => undefined);
            await snapEvidence(page, `TC-${tc} หน้าต่างหลังกดเพิ่มออเดอร์`);
            await clearEvidenceMarks(page);
            for (const t of await modal.locator('textarea, input[type="text"]').all()) await t.fill('ทดสอบ SBH-4623').catch(() => undefined);
            await modal.getByRole('button', { name: /ยืนยัน|ตกลง|OK/ }).last().click().catch(() => undefined);
          }
          await expect(save, 'เพิ่มออเดอร์แล้วปุ่มบันทึกต้องกดได้').toBeEnabled({ timeout: 30_000 });
          await markEvidence(clicked(save));
          await snapEvidence(page, `TC-${tc} ก่อนกด บันทึก`);
          await clearEvidenceMarks(page);
          await save.click();
          await expect.poll(() => mut.seen.length, { timeout: 60_000, message: 'กดบันทึกแล้วต้องมีคำขอ UpsertIpdOrder' }).toBeGreaterThan(0);
          await page.waitForTimeout(2_500);
          const notice = page.locator('.ant-notification-notice, .ant-message-notice').first();
          if (await notice.isVisible().catch(() => false)) {
            await notice.hover().catch(() => undefined);
            await markEvidence(alerted(notice)).catch(() => undefined);
          }
        });
        mut.stop();
        const alerts = (await alertsSoFar(page)).slice(alertsBefore);
        const errors = alerts.filter((a) => ERROR_TEXT.test(a));
        const code = m.getByText(drugCodeRe(d.code)).filter({ visible: true }).last();
        // แถวทั้งแถวใน ORDER FOR ONE DAY (ชื่อยา · วิธีใช้ · จำนวน · ปุ่ม Sign) แทนกรอบเล็กรอบรหัส
        const entry = code.locator('xpath=ancestor::div[.//button[normalize-space(.)="Sign"]][1]');
        const shown = await code.isVisible().catch(() => false);
        note(`${TC(tc)} ผล`, `UpsertIpdOrder ${mut.seen.map((x) => `${x.status}${x.ok ? ' สำเร็จ' : ` error ${x.error}`}`).join(' · ') || '(ไม่มี)'} · แจ้งเตือน ${alerts.join(' || ') || '(ไม่มี)'}`);
        await soft(`${TC(tc)} Expected — เพิ่ม ${d.kind} ใน Physician Order ของ IPD และบันทึกได้ ไม่มีแจ้งเตือนข้อผิดพลาด`, async () => {
          const rows: CompareRow[] = [
            { label: 'แจ้งเตือนข้อผิดพลาด', values: ['ไม่มี', errors[0]?.slice(0, 70) ?? 'ไม่มี'], same: errors.length === 0 },
            { label: 'บันทึก Order (UpsertIpdOrder)', values: ['สำเร็จ', mut.seen.map((x) => (x.ok ? `${x.status} สำเร็จ` : `${x.status} ${x.error}`)).join(' · ').slice(0, 70) || 'ไม่มีคำขอ'], same: mut.seen.length > 0 && mut.seen.every((x) => x.ok) },
            { label: 'รายการยาบนหน้าจอ', values: [`มี ${d.code}`, shown ? `มี ${d.code}` : 'ไม่เห็น'], same: shown },
            { label: 'Route ในฟอร์ม', values: ['ตามยา', routeText || '-'], same: route.test(routeText) },
          ];
          if (shown) await entry.scrollIntoViewIfNeeded();
          await showCompareTable(page, `${TC(tc)} ผลการบันทึก ${d.kind} ${d.code} (IPD)`, ['Expected', 'จริง'], rows, { side: 'right' });
          if (shown) await markEvidence(expected(entry, `${d.code} บันทึกแล้ว`));
          await holdForClip(page, 2_000);
          for (const r of rows.slice(0, 3)) expect(r.same, `${r.label}: ${r.values[1]}`).toBe(true);
        });
        await hideCompareTable(page);
        await clearEvidenceMarks(page);
      };
      if (run('009')) await ipdCase('009', D.piroxicam, /Topical/i);
      if (run('010')) await ipdCase('010', D.brimonidine, /Ophthalm/i);
      await startClip(page, 'after');
      finish();
    },
  );

  test('เก็บกวาด: ลบแถวที่ยังไม่ส่ง + ยกเลิก Order ที่ส่งแล้ว (OPD)', { tag: ['@SBH-4623-CLEAN'] }, async ({ page }) => {
    const w = load().opd;
    expect(w).toBeTruthy();
    await openEmrCpoe(page, w!);
    const codes = [...new Set(Object.values(D).map((d) => d.code))];
    await expect(main(page).getByRole('cell', { name: /^(ยังไม่ส่ง|ส่งแล้ว) ยา \[/ }).first()).toBeVisible({ timeout: 60_000 }).catch(() => undefined);
    await page.waitForTimeout(3_000);
    for (const c of codes) if (await unsentRowsOf(page, c).count()) await deleteCartRows(page, c).then(() => console.log(`  ลบ ${c} (ยังไม่ส่ง)`), (e) => console.log(`  ลบ ${c} ไม่สำเร็จ ${String(e).slice(0, 120)}`));
    let cancelled = 0;
    for (const c of codes) {
      const sent = () => main(page).getByRole('cell', { name: new RegExp(`^ส่งแล้ว ยา \\[${c}\\]`) });
      for (let i = 0; i < 3 && (await sent().count()); i++) {
        await page.mouse.move(400, 600);
        const btn = sent().first().locator('xpath=ancestor::tr[1]').getByRole('button', { name: 'ยกเลิก', exact: true });
        if (!(await btn.count())) break;
        await btn.first().evaluate((el) => (el as HTMLElement).click());
        const box = page.locator('.ant-popconfirm:visible, .ant-popover:visible, .ant-modal-confirm:visible, .ant-modal:visible').last();
        if (await box.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true, () => false)) {
          console.log(`  ${c} หน้าต่างยกเลิก: ${squash(await box.innerText()).slice(0, 160)}`);
          for (const t of await box.getByRole('textbox').all()) await t.fill('เก็บกวาดข้อมูลทดสอบ SBH-4623').catch(() => undefined);
          await box.getByRole('button', { name: /ยืนยัน|ตกลง|OK|Yes/ }).first().click();
        }
        await page.waitForTimeout(2_000);
        cancelled++;
      }
    }
    console.log(`  กดยกเลิก ${cancelled} แถว`);
    if (cancelled) console.log(`  ส่งคำสั่ง: ${JSON.stringify(await signAllOrders(page, 'เก็บกวาด SBH-4623', { allowFail: true, timeout: 60_000 }))}`);
  });
});
