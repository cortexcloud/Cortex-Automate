import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';
import { trackAuthorization } from '../helpers/functions/er-report';
import { clearEvidenceMarks, markEvidence } from '../helpers/functions/evidence';
import { hidePdf, pdfLineAt, showPdf } from '../helpers/functions/print-capture';
import { expect, test } from './fixtures';

// ภาพหลักฐาน DOC แบบไม่มีป้าย "Expected" (แนบการ์ดบั๊ก / ลงชีต) — อ่านอย่างเดียว: GET ไฟล์เอกสารที่บันทึกไว้แล้ว 3 ธ.ค. 2026
//   npx playwright test -c playwright.sbh-prod.config.ts doc-evidence --headed --project=chrome --no-deps --output=.cache/run-doc-ev
process.env.NO_ASSET_CACHE = '1';

const OUT = path.resolve('clips/BizSim sbh-prod 2026-12-03/clean');
type Shot = { name: string; lines: (string | RegExp)[]; pad?: number[] };
const DOCS: { id: number; caption: string; shots: Shot[] }[] = [
  { id: 612, caption: 'ใบรับรองแพทย์ต่างด้าว (DOC-001 · เอกสาร 612)', shots: [
    { name: 'DOC-001 ใบต่างด้าว หัวเอกสารไม่มีชื่อ-ตรา รพ.สระบุรี', lines: [/^วันที่พิมพ์/, /^ใบรับรองแพทย์ \(ตรวจสุขภาพ/] },
    { name: 'DOC-001 ใบต่างด้าว เบอร์มือถือผู้ป่วยว่าง', lines: [/^เบอร์โทรศัพท์ \(มือถือ\)$/] },
  ] },
  { id: 615, caption: 'Fit to Fly Medical Certificate (DOC-001 · เอกสาร 615)', shots: [
    { name: 'DOC-001 Fit to Fly หัวเอกสารไม่มีชื่อ-ตรา รพ.สระบุรี', lines: [/^Printed Date/, /Fit to Fly Medical Certificate/] },
    { name: 'DOC-001 Fit to Fly Sex-Age-Birth Date', lines: [/^1990-01-15$/, /^36 ปี/, /^male$/] },
  ] },
  { id: 613, caption: 'ใบรับรองแพทย์ใบขับขี่ (DOC-001 · เอกสาร 613)', shots: [{ name: 'DOC-001 ใบขับขี่ หัว รพ.สระบุรี', lines: [/โรงพยาบาลสระบุรี/] }] },
  { id: 614, caption: 'ใบรับรองแพทย์ลาป่วย (DOC-001 · เอกสาร 614)', shots: [{ name: 'DOC-001 ใบลาป่วย หัว รพ.สระบุรี', lines: [/โรงพยาบาลสระบุรี/] }] },
  { id: 608, caption: 'ใบรับรองแพทย์ต่างด้าว จากเมนูเอกสาร (DOC-002 · เอกสาร 608)', shots: [
    { name: 'DOC-002 ใบต่างด้าว หัวไม่มี รพ.สระบุรี + เบอร์ว่าง', lines: [/^วันที่พิมพ์/, /^ใบรับรองแพทย์ \(ตรวจสุขภาพ/, /^เบอร์โทรศัพท์ \(มือถือ\)$/] },
  ] },
  { id: 611, caption: 'ใบส่งต่อผู้ป่วย Refer-out (DOC-006 · เอกสาร 611)', shots: [
    { name: 'DOC-006 ใบส่งตัว ตราโรงพยาบาล-ช่องจากว่าง', lines: [/^ตราโรงพยาบาล$/, /^จาก$/], pad: [29, 4] },
    { name: 'DOC-006 ใบส่งตัว ข้อมูลที่กรอก', lines: [/โรงพยาบาลพระพุทธบาท/, /Acute nasopharyngitis/, /ส่งต่อเพื่อรับการรักษาต่อเนื่อง/] },
  ] },
];

async function shoot(page: Page, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  console.log(`  ภาพ ${name}.png`);
}

test('DOC ภาพหลักฐานไม่มีป้าย (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const authorization = trackAuthorization(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });
  await page.waitForTimeout(3_000);
  for (const d of DOCS) {
    const file = await page.request.get(`/cortex-api/documents/${d.id}/file`, { headers: { authorization: authorization() } });
    expect(file.status(), `เอกสาร ${d.id}`).toBe(200);
    const pdf = await file.body();
    fs.writeFileSync(path.join(OUT, `doc-${d.id}.pdf`), pdf);
    const overlay = await showPdf(page, pdf, d.caption, 1, { fit: 'height', textLayer: true });
    const titles = await overlay.locator('[data-pdf-line]').evaluateAll((els) => els.slice(0, 40).map((e) => (e as HTMLElement).title));
    console.log(`เอกสาร ${d.id}: ${titles.join(' ‖ ').slice(0, 900)}`);
    for (const s of d.shots) {
      const marks = [];
      for (const l of s.lines) {
        let m = await pdfLineAt(overlay, l);
        const pad = s.pad?.[s.lines.indexOf(l)] ?? 0;
        if (m && pad) {
          // วงกว้างกว่าตัวอักษร (เช่น วงกลมตรา) — กล่องโปร่งใสครอบบรรทัด + ระยะ pad ไม่ทับตัวอักษร
          const id = `ev-pad-${s.lines.indexOf(l)}`;
          await m.evaluate((el, { id, pad }) => {
            const r = el.getBoundingClientRect();
            const d = document.createElement('div');
            d.id = id;
            Object.assign(d.style, { position: 'fixed', left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px`, zIndex: '2147483000', pointerEvents: 'none' });
            document.body.appendChild(d);
          }, { id, pad });
          m = page.locator(`#${id}`);
        }
        if (m) marks.push(m);
        else console.log(`  ⚠ ${s.name}: ไม่พบบรรทัด ${l}`);
      }
      await markEvidence(...marks);
      await page.waitForTimeout(500);
      await shoot(page, s.name);
      await clearEvidenceMarks(page);
      await page.evaluate(() => document.querySelectorAll('[id^=ev-pad-]').forEach((e) => e.remove()));
    }
    await hidePdf(page);
  }
});

// เฟรมจากคลิป DOC-005 (Co-pay ไม่เก็บเป็นเอกสารของ Visit — SBH-2946) ก่อนสคริปต์ใส่ป้าย
test('DOC-005 เฟรม Co-pay จากคลิป', async ({ browser }) => {
  const dir = path.resolve('clips/BizSim sbh-prod 2026-12-03/DOC-005');
  const clip = fs.readdirSync(dir).find((f) => f.startsWith('clip-04'))!;
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(pathToFileURL(path.join(dir, clip)).href);
  const video = page.locator('video');
  await expect(video).toBeVisible();
  const duration = await video.evaluate(async (v: HTMLVideoElement) => {
    v.pause();
    if (!Number.isFinite(v.duration)) { v.currentTime = 1e9; await new Promise((r) => (v.onseeked = r)); }
    return v.duration;
  });
  console.log(`คลิป ${clip} ยาว ${duration}s`);
  fs.mkdirSync(OUT, { recursive: true });
  for (const t of [0.3, 0.8, 1.3, 1.8, 2.5, 3.5]) {
    await video.evaluate(async (v: HTMLVideoElement, t) => { v.currentTime = t; await new Promise((r) => (v.onseeked = r)); }, t);
    await page.waitForTimeout(300);
    await video.screenshot({ path: path.join(OUT, `_copay-frame-${t}.png`) });
  }
  await page.close();
});
