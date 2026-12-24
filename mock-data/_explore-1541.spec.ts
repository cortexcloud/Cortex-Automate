import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { openEmrCpoe, useExistingOrderLayout } from '../helpers/functions/opd-order-prep';
import { test } from './fixtures';

// สำรวจ SBH Dev แบบอ่านอย่างเดียว ก่อนเทส SBH-1541 (จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD) — ลบเมื่อเขียน spec เสร็จ
// ผลลงโฟลเดอร์ใน env OUT_1541 · รัน: OUT_1541=<dir> npx playwright test -c playwright.sbh-dev.mock.config.ts _explore-1541 --project=chrome --no-deps --reporter=line --output=<dir>/results --grep @scan-1541
const OUT = process.env.OUT_1541 ?? '.cache/1541';

/** กันเขียนข้อมูล: ตัด PUT / PATCH / DELETE, graphql mutation และ POST อื่นของ cortex-api — จดไว้ใน blocked */
export async function readOnly(page: Page, blocked: string[]) {
  await page.route(/\/(cortex-api|generated-emr-api|emr-api|ehrbase)\//, async (route) => {
    const r = route.request();
    const m = r.method();
    const body = r.postData() ?? '';
    const isGraphqlRead = m === 'POST' && /graphql/.test(r.url()) && !/"query"\s*:\s*"\s*mutation|\\n\s*mutation\s/.test(body);
    if (m === 'GET' || m === 'OPTIONS' || m === 'HEAD' || isGraphqlRead) return route.fallback();
    if (/ehrbase/.test(r.url()) && !/contribution|composition/.test(r.url())) return route.fallback(); // ค้น AQL = อ่าน
    // ร่างของตะกร้า Compact: ตอบสำเร็จปลอมในเบราว์เซอร์ ไม่ส่งขึ้นเซิร์ฟเวอร์ (ไม่ตอบ = ช่องค้นยาถูกล็อก)
    if (m === 'PUT' && /\/drafts/.test(r.url())) {
      blocked.push(`(ร่างปลอม) ${new URL(r.url()).pathname}`);
      const now = new Date().toISOString();
      let parsed: Record<string, unknown> = {};
      try { parsed = JSON.parse(body) as Record<string, unknown>; } catch { /* ไม่ใช่ JSON */ }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { ...parsed, createdAt: now, updatedAt: now } }) });
    }
    blocked.push(`${m} ${new URL(r.url()).pathname} ${body.slice(0, 160)}`);
    return route.abort();
  });
}

test('@scan-1541 flag + สแกนทะเบียนยา SBH Dev (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const blocked: string[] = [];
  await readOnly(page, blocked);
  let auth = '';
  page.on('request', (r) => {
    const h = r.headers()['authorization'];
    if (h && /cortex-api/.test(r.url())) auth = h;
  });
  await page.goto('/cortex/apps');
  await test.expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  const get = (u: string) =>
    page.evaluate(async ([url, a]) => {
      const r = await fetch(url, { headers: { authorization: a } });
      return { s: r.status, b: await r.text() };
    }, [u, auth] as const);

  const app = await page.evaluate(() => [...document.querySelectorAll('script[src]')].map((s) => (s as HTMLScriptElement).src));
  console.log('app', app.join(' '));
  for (const key of ['medication.order.default-dispense', 'opd.order-set.create-edit-page']) {
    const f = await get(`/cortex-api/feature-flags?key=${key}`);
    console.log('flag', key, f.s, f.b.slice(0, 400));
  }

  const ids: number[] = [];
  const bad: string[] = [];
  for (let p = 1; p < 400; p++) {
    const r = await get(`/cortex-api/medications?page=${p}&perPage=100&sort=updatedAt.desc&categoryOrderType=MEDICATION`);
    if (r.s !== 200) {
      bad.push(`page ${p} ${r.s}`);
      if (bad.length > 10) break;
      continue;
    }
    const j = JSON.parse(r.b) as { data: { id: number }[] };
    if (!j.data?.length) break;
    ids.push(...j.data.map((x) => x.id));
    if (j.data.length < 100) break;
  }
  console.log('ids', ids.length, 'bad pages', bad.join(','));
  const out = fs.createWriteStream(`${OUT}/meds.jsonl`);
  let n = 0;
  for (let i = 0; i < ids.length; i += 10) {
    const part = await Promise.all(ids.slice(i, i + 10).map((id) => get(`/cortex-api/medications/${id}`).then((r) => ({ id, r }))));
    for (const { id, r } of part) {
      if (r.s !== 200) { bad.push(`med ${id} ${r.s}`); continue; }
      out.write(JSON.stringify((JSON.parse(r.b) as { data: unknown }).data) + '\n');
      n++;
    }
  }
  await new Promise<void>((res) => out.end(() => res()));
  console.log('saved', n, 'bad', bad.length, bad.slice(0, 5).join(','), '| blocked writes', blocked.length, blocked.slice(0, 5).join(' || '));
});

const FLAG = 'medication.order.default-dispense';
/** จำลอง flag เปิดเฉพาะในเบราว์เซอร์นี้ (ไม่แตะค่าบนเซิร์ฟเวอร์) */
async function fakeFlagOn(page: Page) {
  await page.route(/\/cortex-api\/feature-flags/, async (route) => {
    const res = await route.fetch();
    const txt = await res.text();
    if (route.request().url().includes(FLAG)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ key: FLAG, enabled: true }) });
    try {
      const j = JSON.parse(txt);
      const fix = (o: unknown): void => {
        if (Array.isArray(o)) o.forEach(fix);
        else if (o && typeof o === 'object') {
          const r = o as Record<string, unknown>;
          if (r.key === FLAG) r.enabled = true;
          Object.values(r).forEach(fix);
        }
      };
      fix(j);
      return route.fulfill({ status: res.status(), contentType: 'application/json', body: JSON.stringify(j) });
    } catch {
      return route.fulfill({ response: res, body: txt });
    }
  });
}

for (const on of [false, true])
  test(`@master-1541 หน้าทะเบียนยา › การใช้ยา flag ${on ? 'จำลองเปิด' : 'ตามจริง'} (อ่านอย่างเดียว)`, async ({ page }) => {
    test.setTimeout(5 * 60_000);
    const tag = on ? 'on' : 'off';
    const blocked: string[] = [];
    await readOnly(page, blocked);
    if (on) await fakeFlagOn(page);
    await page.goto('/cortex/setting/pharmacy/medication-master/47064/edit');
    const tab = page.getByRole('tab', { name: /การใช้ยา/ });
    await tab.waitFor({ timeout: 90_000 });
    await page.waitForTimeout(4_000);
    await tab.click();
    await page.waitForTimeout(2_000);
    const box = page.getByText('จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD', { exact: true });
    console.log(tag, 'section', await box.count());
    await page.screenshot({ path: `${OUT}/master-${tag}.png` });
    if (await box.count()) {
      const card = box.locator('xpath=ancestor::div[contains(concat(" ",@class," ")," ant-card ")][1]');
      console.log('card', (await card.innerText()).replace(/\n+/g, ' | '));
      fs.writeFileSync(`${OUT}/card.html`, await card.evaluate((e) => e.outerHTML));
      const qty = card.locator('input').first();
      const show = async (label: string) => {
        await page.waitForTimeout(700);
        console.log(label, '→ ค่า', JSON.stringify(await qty.inputValue()), '|', (await card.innerText()).replace(/\n+/g, ' | '));
      };
      await qty.fill('10');
      await show('กรอก 10');
      await page.screenshot({ path: `${OUT}/master-on-10.png` });
      for (const v of ['0', '-5', '1.5', 'abc']) {
        await qty.click();
        await page.keyboard.press('Control+a');
        await page.keyboard.press('Delete');
        await page.keyboard.type(v);
        await show(`พิมพ์ ${v}`);
        await page.keyboard.press('Tab');
        await show(`พิมพ์ ${v} + Tab`);
        await page.screenshot({ path: `${OUT}/master-on-v${v}.png` });
      }
      await card.locator('.ant-select').first().click();
      await page.waitForTimeout(1_500);
      const opts = await page.locator('.ant-select-dropdown:visible .ant-select-item-option').allInnerTexts();
      console.log('หน่วยใน dropdown', opts.length, JSON.stringify(opts.slice(0, 40)));
      await page.screenshot({ path: `${OUT}/master-on-units.png` });
    }
    console.log(tag, 'blocked', blocked.length, blocked.slice(0, 6).join(' || '));
  });

/** จำลองค่าเริ่มต้น 10 tablet ในคำตอบ graphql (เฉพาะเบราว์เซอร์นี้) */
async function fakePreset(page: Page, seen: { n: number }) {
  await page.route(/\/cortex-api\/graphql/, async (route) => {
    const body = route.request().postData() ?? '';
    if (!body.includes('defaultOrderDispense')) return route.fallback();
    const res = await route.fetch();
    const j = JSON.parse(await res.text()) as unknown;
    const fix = (o: unknown): void => {
      if (Array.isArray(o)) o.forEach(fix);
      else if (o && typeof o === 'object') {
        const r = o as Record<string, unknown>;
        if ('defaultOrderDispense' in r) {
          const u = r.dispenseUnit as Record<string, unknown> | undefined;
          r.defaultOrderDispense = { __typename: 'MedicationDefaultOrderDispense', quantity: 10, unit: u ?? { __typename: 'Unit', id: UNIT, code: 'tablet', display: 'tablet', system: 'local' } };
          seen.n++;
        }
        Object.entries(r).forEach(([k, v]) => k !== 'defaultOrderDispense' && fix(v));
      }
    };
    fix(j);
    return route.fulfill({ status: res.status(), contentType: 'application/json', body: JSON.stringify(j) });
  });
}
const UNIT = process.env.UNIT_1541 ?? '';

for (const layout of ['existing', 'compact'] as const)
  for (const on of [false, true])
    test(`@order-1541 ${layout} ${on ? 'จำลอง flag + ค่าเริ่มต้น 10' : 'ตามจริง'} (ไม่ส่งคำสั่ง)`, async ({ page }) => {
      test.setTimeout(5 * 60_000);
      const tag = `${layout}-${on ? 'on' : 'off'}`;
      const blocked: string[] = [];
      const seen = { n: 0 };
      await readOnly(page, blocked);
      if (on) { await fakeFlagOn(page); await fakePreset(page, seen); }
      if (layout === 'existing') await useExistingOrderLayout(page);
      await openEmrCpoe(page, { hn: '6950131', vn: 'V6912215487', en: 'E6912216174' });
      const main = page.getByRole('main');
      const code = 'MED0001159';
      const box = page.getByRole('combobox', { name: /ค้นหา ยา/ });
      await box.click();
      await box.fill(code);
      const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
      await opts.filter({ hasText: /CHLORPHENIRAMINE/ }).first().waitFor({ timeout: 30_000 });
      console.log(tag, 'ผลค้นหา', JSON.stringify((await opts.allInnerTexts()).slice(0, 6)));
      await page.screenshot({ path: `${OUT}/${tag}-search.png` });
      await opts.filter({ hasText: /CHLORPHENIRAMINE/ }).first().click();
      await page.waitForTimeout(5_000);
      await page.screenshot({ path: `${OUT}/${tag}-selected.png` });
      if (layout === 'existing') {
        const qty = main.getByRole('spinbutton', { name: /จำนวนที่จ่าย/ });
        await qty.waitFor({ timeout: 30_000 });
        const usage = main.getByRole('textbox', { name: /^\* วิธีใช้/ });
        console.log(tag, 'เลือกยาแล้ว: จำนวน', JSON.stringify(await qty.inputValue()), 'วิธีใช้', JSON.stringify(await usage.inputValue().catch(() => 'n/a')));
        await main.getByText('ประเภทการใช้', { exact: true }).click();
        const dur = main.getByRole('spinbutton', { name: 'ระยะเวลาการใช้' }).last();
        console.log(tag, 'ช่องระยะเวลา', await dur.count(), JSON.stringify(await dur.inputValue().catch(() => 'n/a')));
        await dur.fill('7').catch((e: Error) => console.log('กรอกระยะเวลาไม่ได้', e.message.split('\n')[0]));
        await page.keyboard.press('Tab');
        await page.waitForTimeout(3_000);
        console.log(tag, 'ใส่ระยะเวลา 7: จำนวน', JSON.stringify(await qty.inputValue()), 'วิธีใช้', JSON.stringify(await usage.inputValue().catch(() => 'n/a')));
        await qty.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${OUT}/${tag}-duration.png` });
      } else {
        const row = main.getByRole('row').filter({ hasText: /CHLORPHENIRAMINE/ }).first();
        console.log(tag, 'แถวในตะกร้า', await row.count(), (await row.innerText().catch(() => '')).replace(/\s*\n\s*/g, ' | '), 'จำนวน', JSON.stringify(await row.locator('input[role="spinbutton"]').first().inputValue({ timeout: 5_000 }).catch(() => 'n/a')));
      }
      console.log(tag, 'inject', seen.n, 'blocked', blocked.length, blocked.slice(0, 10).join(' || '));
    });

test('@flag-1541 เช็ก flag จริง + ค่าเดิมของยาทดสอบ (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const blocked: string[] = [];
  await readOnly(page, blocked);
  let auth = '';
  page.on('request', (r) => {
    const h = r.headers()['authorization'];
    if (h && /cortex-api/.test(r.url())) auth = h;
  });
  await page.goto('/cortex/apps');
  await test.expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  const get = async (u: string) => {
    const r = await page.request.get(u, { headers: { authorization: auth } });
    return { s: r.status(), b: await r.text() };
  };
  const f = await get(`/cortex-api/feature-flags?key=${FLAG}`);
  console.log(new Date().toISOString(), 'flag', f.s, f.b);
  for (const id of [47064, 47067, 46781]) {
    const r = await get(`/cortex-api/medications/${id}`);
    const file = `${OUT}/before-${id}-${Date.now()}.json`;
    fs.writeFileSync(file, r.b);
    const d = (JSON.parse(r.b) as { data: { code: string; active: boolean; medicationData: Record<string, unknown> } }).data;
    console.log(id, r.s, d.code, 'active', d.active, 'defaultOrderDispense', JSON.stringify(d.medicationData.defaultOrderDispense));
  }
});

test('@flaginfo-1541 รายละเอียด flag (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const blocked: string[] = [];
  await readOnly(page, blocked);
  let auth = '';
  page.on('request', (r) => {
    const h = r.headers()['authorization'];
    if (h && /cortex-api/.test(r.url())) auth = h;
  });
  await page.goto('/cortex/apps');
  await test.expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  for (const u of [`/cortex-api/feature-flags?key=${FLAG}`, `/cortex-api/feature-flags/${FLAG}`, '/cortex-api/feature-flags']) {
    const r = await page.request.get(u, { headers: { authorization: auth } });
    const b = await r.text();
    const i = b.indexOf(FLAG);
    console.log(new Date().toISOString(), u, r.status(), b.length, i >= 0 ? b.slice(Math.max(0, i - 200), i + 500) : b.slice(0, 300));
  }
});

test('@flagdiag-1541 หาสาเหตุ flag (อ่านอย่างเดียว)', async ({ page, baseURL }) => {
  test.setTimeout(8 * 60_000);
  const blocked: string[] = [];
  await readOnly(page, blocked);
  let auth = '';
  page.on('request', (r) => {
    const h = r.headers()['authorization'];
    if (h && /cortex-api/.test(r.url())) auth = h;
  });
  await page.goto('/cortex/apps');
  await test.expect.poll(() => auth, { timeout: 60_000 }).not.toBe('');
  const rounds = Number(process.env.ROUNDS_1541 ?? 1);
  for (let i = 0; i < rounds; i++) {
    if (i) await page.waitForTimeout(60_000);
    const r = await page.request.get(`/cortex-api/feature-flags?key=${FLAG}&_=${Date.now()}`, { headers: { authorization: auth, 'cache-control': 'no-cache' } });
    const h = r.headers();
    console.log(baseURL, new Date().toISOString(), r.status(), (await r.text()).slice(0, 200), '| cache', h['cache-control'], h['age'], h['etag'], h['x-cache']);
    if (/"enabled":true/.test(await r.text())) break;
  }
});
