import fs from 'node:fs';
import path from 'node:path';
import { authFile } from '../utils/env';
import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

// สำรวจชั่วคราว (15 ธ.ค. 2026 · SBH Dev · Reproduce บั๊กสั่ง Imaging ไม่ได้ "<หมวด> ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้")
// Visit เดิมของผู้ใช้ HN 6904009 · ไม่กดส่งคำสั่ง — กดเพิ่มลงตะกร้าเฉพาะตอนขึ้นแถบเหลือง (ระบบไม่ยิง UpsertOpdOrder) · ถ้ายิงจริงจะหยุดและรายงาน
const DIR = path.resolve('.cache/bug-img-order');
const V = { hn: process.env.IMG_HN ?? '6904009', vn: process.env.IMG_VN ?? 'V6912155411', en: process.env.IMG_EN ?? 'E6912156075' };
const ITEMS = (process.env.IMG_ITEMS ?? 'IMG0000012,IMG0000499,IMG0000559,IMG0000420').split(',').filter(Boolean);
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

async function frame(page: Page, sel: { css?: string; text?: RegExp }[], label: string) {
  // กรอบเส้นประแดง + ป้าย (ลบหลังถ่าย)
  await page.evaluate(({ boxes, label }) => {
    document.querySelectorAll('.__bugbox').forEach((e) => e.remove());
    for (const b of boxes) {
      const d = document.createElement('div');
      d.className = '__bugbox';
      Object.assign(d.style, { position: 'fixed', left: `${b.x - 4}px`, top: `${b.y - 4}px`, width: `${b.w + 8}px`, height: `${b.h + 8}px`, border: '3px dashed red', zIndex: '2147483647', pointerEvents: 'none' });
      document.body.appendChild(d);
    }
    if (label) {
      const t = document.createElement('div');
      t.className = '__bugbox';
      t.textContent = label;
      Object.assign(t.style, { position: 'fixed', right: '12px', bottom: '60px', background: 'red', color: '#fff', font: 'bold 16px sans-serif', padding: '6px 10px', zIndex: '2147483647', pointerEvents: 'none' });
      document.body.appendChild(t);
    }
  }, { boxes: await boxesOf(page, sel), label });
}
async function boxesOf(page: Page, sel: { css?: string; text?: RegExp }[]) {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (const s of sel) {
    const loc = s.text ? page.getByRole('main').locator('.ant-alert').filter({ hasText: s.text }).filter({ visible: true }).or(page.getByRole('main').getByText(s.text).filter({ visible: true })).first() : page.locator(s.css!).filter({ visible: true });
    for (const l of await loc.all()) { const b = await l.boundingBox(); if (b && b.width > 0) out.push({ x: b.x, y: b.y, w: b.width, h: b.height }); }
  }
  return out;
}
async function unframe(page: Page) { await page.evaluate(() => document.querySelectorAll('.__bugbox').forEach((e) => e.remove())); }

test.use({ storageState: authFile('Super_User') });
test('@BUG-IMG-ORDER สำรวจสั่ง Imaging ไม่ได้ทุกความเร่งด่วน (SBH Dev)', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  fs.mkdirSync(DIR, { recursive: true });
  const log: string[] = [];
  const say = (s: string) => { console.log(s); log.push(s); };
  const apis: { t: number; method: string; status: number; url: string; body?: string }[] = [];
  let upserts = 0;
  const pending = new Map<object, string>();
  const opOf = (r: import('@playwright/test').Request) => { try { return (r.postDataJSON() as { operationName?: string })?.operationName ?? ''; } catch { return ''; } };
  page.on('request', (r) => { if (/graphql|cortex-api/.test(r.url())) pending.set(r, `${new Date().toISOString().slice(11, 19)} ${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 120)} ${opOf(r)}`); });
  page.on('requestfinished', (r) => pending.delete(r));
  page.on('requestfailed', (r) => { say(`  requestfailed ${pending.get(r)} ${r.failure()?.errorText}`); pending.delete(r); });
  page.on('response', async (r) => {
    const u = r.url();
    if (!/cortex-api|graphql|imaging|schedule/i.test(u) || /\.(js|css|png|svg|woff2?)(\?|$)/.test(u)) return;
    const req = r.request();
    const op = /graphql/.test(u) ? opOf(req) : '';
    if (op === 'UpsertOpdOrder') upserts++;
    let body: string | undefined;
    if (/imaging|schedul|slot|modality|calendar|capacity|appointment/i.test(u + op)) body = (await r.text().catch(() => '')).slice(0, 20_000);
    apis.push({ t: Date.now(), method: req.method(), status: r.status(), url: u.replace(/^https?:\/\/[^/]+/, '') + (op ? ` [${op}]` : ''), body });
  });

  await page.goto(`/cortex/next/patients/${V.hn}?en=${V.en}&vn=${V.vn}&fromApp=opd`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.getByRole('main').getByText(`HN ${V.hn}`, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(6_000);
  const tab = page.getByText('คำสั่งการรักษา', { exact: true }).filter({ visible: true }).first();
  if (await tab.isVisible().catch(() => false)) await tab.click();
  const main = page.getByRole('main');
  const box = main.getByPlaceholder(/ค้นหา ยา, เวชภัณฑ์/).filter({ visible: true }).first();
  await expect(box).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(4_000);
  await page.screenshot({ path: path.join(DIR, `00-open.png`) });
  const classic = main.getByText('รูปแบบเดิม', { exact: true }).filter({ visible: true }).first();
  if (process.env.IMG_CLASSIC !== '0' && (await classic.isVisible().catch(() => false))) {
    const classicView = main.getByText('Order Search', { exact: true }).filter({ visible: true });
    for (let i = 0; i < 5 && !(await classicView.isVisible().catch(() => false)); i++) {
      await page.locator('label').filter({ has: page.locator('[title="รูปแบบเดิม"]') }).first().click();
      await page.waitForTimeout(4_000);
    }
    await expect(classicView, 'ต้องสลับเป็นรูปแบบเดิมได้').toBeVisible({ timeout: 20_000 });
    await page.screenshot({ path: path.join(DIR, `01-classic.png`) });
    fs.writeFileSync(path.join(DIR, 'classic-dom.txt'), await classic.evaluate((el) => { let p: Element = el; for (let i = 0; i < 3 && p.parentElement; i++) p = p.parentElement; return p.outerHTML.slice(0, 4000); }));
  }
  say(`เปิด EMR ${V.hn} ${V.vn} ${V.en} · ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`);

  const opts = page.locator('.ant-select-dropdown:visible .ant-select-item-option');
  const warn = main.getByText(/ไม่เปิดให้สั่งตรวจ/).filter({ visible: true }).first();
  for (const code of ITEMS) {
    const mark = Date.now();
    await box.click({ timeout: 60_000 });
    await box.fill('');
    await page.keyboard.type(code, { delay: 30 });
    await page.waitForTimeout(3_000);
    const anyOpt = page.locator('.ant-select-dropdown:visible .ant-select-item-option, [role=option]:visible, .ant-popover:visible tr, .ant-dropdown:visible li').filter({ hasText: code });
    if (!(await anyOpt.first().isVisible().catch(() => false))) await page.keyboard.press('Enter');
    const option = anyOpt.first();
    if (!(await option.isVisible({ timeout: 90_000 }).catch(() => false))) {
      await page.screenshot({ path: path.join(DIR, `${code}-search.png`) });
      const dd = await page.evaluate(() => Array.from(document.querySelectorAll('[class*=dropdown],[role=listbox],[role=option]')).filter((e) => (e as HTMLElement).offsetParent).slice(0, 8).map((e) => `${e.tagName}.${(e.className || '').toString().slice(0, 80)} role=${e.getAttribute('role')} txt=${(e.textContent || '').slice(0, 120)}`).join('\n'));
      const focused = await page.evaluate(() => { const a = document.activeElement as HTMLInputElement | null; return `${a?.tagName} ph=${a?.getAttribute('placeholder')} val=${a?.value}`; });
      say(`${code}: ค้นไม่เจอ · focus ${focused} · คำขอค้าง: ${[...pending.values()].join(' | ')}`);
      await page.keyboard.press('Escape'); continue;
    }
    const name = squash((await option.innerText()).split('\n')[0]);
    await option.click();
    await page.waitForTimeout(5_000);
    const priority = main.locator('.ant-form-item').filter({ hasText: 'ความเร่งด่วน' }).filter({ visible: true }).last().locator('.ant-select').first();
    await priority.click();
    await expect(opts.first()).toBeVisible({ timeout: 10_000 });
    const urgencies = (await opts.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    await page.keyboard.press('Escape');
    say(`${code} ${name} · ตัวเลือกความเร่งด่วน: ${urgencies.join(' / ')}`);
    for (const u of urgencies) {
      await priority.click();
      await opts.filter({ hasText: new RegExp(`^${u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
      await page.waitForTimeout(2_500);
      const w = (await warn.isVisible().catch(() => false)) ? squash(await warn.innerText()) : '(ไม่มีแถบเตือน)';
      const types = main.locator('.ant-radio-button-wrapper').filter({ hasText: /^(วันนี้|วันอื่น)$/ }).filter({ visible: true });
      const typeState = await types.evaluateAll((els) => els.map((e) => `${e.textContent?.trim()}${e.classList.contains('ant-radio-button-wrapper-disabled') ? '(disabled)' : ''}${e.classList.contains('ant-radio-button-wrapper-checked') ? '(checked)' : ''}`).join(' '));
      say(`  ${u}: ${w} · ประเภท: ${typeState || '-'}`);
      await frame(page, [{ text: /ไม่เปิดให้สั่งตรวจ/ }, { css: '.ant-select:has(.ant-select-selection-item[title="' + u + '"])' }, { css: '.ant-radio-button-wrapper-disabled' }], `Actual (${name.replace(/^\[[^\]]+\]\s*/, '')} · ${u}): สั่งวันนี้ / นัดหมายไม่ได้`);
      await page.screenshot({ path: path.join(DIR, `${code}-${u}.png`) });
      await unframe(page);
    }
    // กดเพิ่มลงตะกร้าครั้งเดียว (ค่าความเร่งด่วนตัวสุดท้าย) ดูข้อความ — เฉพาะเมื่อยังมีแถบเตือน
    if (await warn.isVisible().catch(() => false)) {
      const before = upserts;
      const add = main.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).filter({ visible: true }).last();
      await add.click();
      await page.waitForTimeout(1_500);
      const toast = page.locator('.ant-notification-notice, .ant-message-notice').filter({ visible: true }).first();
      const tt = (await toast.isVisible().catch(() => false)) ? squash(await toast.innerText({ timeout: 3_000 }).catch(() => "(toast หายก่อนอ่าน)")) : '(ไม่มี toast)';
      await frame(page, [{ css: '.ant-notification-notice-message' }, { css: '.ant-notification-notice-description' }, { text: /ไม่เปิดให้สั่งตรวจ/ }, { css: 'button:has-text("เพิ่มลงตะกร้า")' }], `Actual: กดเพิ่มลงตะกร้า → "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"`);
      await page.screenshot({ path: path.join(DIR, `${code}-add.png`) });
      await unframe(page);
      await page.waitForTimeout(3_000);
      say(`  กดเพิ่มลงตะกร้า: toast "${tt}" · UpsertOpdOrder ${upserts - before} ครั้ง`);
      if (upserts > before) { say('  !! ระบบยิง UpsertOpdOrder — หยุดสำรวจ ต้องลบรายการออกจากตะกร้า'); break; }
      await toast.locator('.ant-notification-notice-close').click().catch(() => {});
    }
    say(`  API ช่วงนี้: ${apis.filter((a) => a.t >= mark).map((a) => `${a.method} ${a.status} ${a.url}`).join('\n    ')}`);
  }
  // ลบร่าง CHEST ที่ค้างในตะกร้าโหมด Compact (สคริปต์รอบแรกเลือกรายการแล้วเข้าตะกร้าทันที · ยังไม่ส่ง Order)
  if (process.env.IMG_CLEAN === '1') {
    await main.getByText('Compact', { exact: true }).filter({ visible: true }).first().click();
    await page.waitForTimeout(3_000);
    await expect(main.getByText(/กำลังโหลดฉบับร่าง/)).toHaveCount(0, { timeout: 60_000 });
    await page.waitForTimeout(3_000);
    const msg = main.getByText(/ข้อมูลที่ต้องระบุ/).filter({ visible: true });
    say(`Compact: ร่างที่มี "ข้อมูลที่ต้องระบุ" ${await msg.count()} แถว`);
    if (await msg.count()) {
      await frame(page, [{ text: /ข้อมูลที่ต้องระบุ/ }], 'Compact: ร่าง CHEST ค้าง (ก่อนลบ)');
      await page.screenshot({ path: path.join(DIR, `90-compact-draft.png`) });
      await unframe(page);
      const mb = (await msg.first().boundingBox())!;
      const dels = await page.locator('.anticon-delete, [aria-label="delete"], [data-icon="delete"]').filter({ visible: true }).all();
      let target = null as null | import('@playwright/test').Locator;
      for (const d of dels) { const b = await d.boundingBox(); if (b && Math.abs(b.y - mb.y) < 40 && b.x > mb.x) target = d; }
      if (!target) { say('  หาไอคอนลบไม่เจอ'); fs.writeFileSync(path.join(DIR, 'row-dom.txt'), await msg.first().evaluate((el) => { let p: Element = el; for (let i = 0; i < 6 && p.parentElement; i++) p = p.parentElement; return p.outerHTML.slice(0, 6000); })); }
      else {
        await target.click();
        await page.waitForTimeout(2_000);
        const ok = page.locator('.ant-popover:visible, .ant-modal:visible, .ant-popconfirm:visible').getByRole('button', { name: /ยืนยัน|ตกลง|ลบ|OK|Yes|ใช่/ }).first();
        if (await ok.isVisible().catch(() => false)) await ok.click();
        await page.waitForTimeout(5_000);
        await page.screenshot({ path: path.join(DIR, `91-compact-after-delete.png`) });
        say(`  หลังลบ: เหลือ ${await main.getByText(/CHEST \(41003\)/).filter({ visible: true }).count()} แถว CHEST`);
      }
    }
  }
  // หน้าตะกร้า: ไม่มีรายการ Imaging ที่สำรวจค้าง
  say(`UpsertOpdOrder รวม ${upserts} ครั้ง`);
  fs.writeFileSync(path.join(DIR, 'log.txt'), log.join('\n'));
  fs.writeFileSync(path.join(DIR, 'apis.json'), JSON.stringify(apis, null, 1));
});

// อ่านอย่างเดียว: กฎการสั่ง Imaging ครบทุกหมวด (ใช้ token ของหน้าเว็บ — ไม่บันทึก / ไม่พิมพ์ token)
test('@BUG-IMG-RULES อ่านกฎการสั่ง Imaging ทุกหมวด (SBH Dev)', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  fs.mkdirSync(DIR, { recursive: true });
  let auth = '';
  page.on('request', (r) => { const h = r.headers()['authorization']; if (h && /cortex-api/.test(r.url())) auth = h; });
  await page.goto(`/cortex/next/patients/${V.hn}?en=${V.en}&vn=${V.vn}&fromApp=opd`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect.poll(() => auth, { timeout: 120_000 }).not.toBe('');
  const get = async (u: string) => (await page.request.get(u, { headers: { authorization: auth } })).json();
  const cats = (await get('/cortex-api/imaging-categories?active=true')) as { data: { code: string; name: string; enableAppointment: boolean; appointmentOnly: boolean }[] };
  const out: string[] = [`${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`];
  for (const c of cats.data) {
    const r = (await get(`/cortex-api/imaging-order-rules?categoryCodes=${c.code.toUpperCase()}`)) as { data: Record<string, Record<string, { allowToday: boolean; allowAppointment: boolean; requireSchedule: boolean }>> };
    const rules = Object.values(r.data ?? {})[0] ?? {};
    out.push(`${c.code} (${c.name}) enableAppointment=${c.enableAppointment} appointmentOnly=${c.appointmentOnly} · ` + (Object.entries(rules).map(([k, v]) => `${k}: today=${v.allowToday} appt=${v.allowAppointment}`).join(' | ') || 'ไม่มีกฎ'));
  }
  console.log(out.join('\n'));
  fs.writeFileSync(path.join(DIR, 'rules-all.txt'), out.join('\n'));
});
