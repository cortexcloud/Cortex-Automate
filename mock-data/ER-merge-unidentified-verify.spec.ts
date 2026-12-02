import fs from 'node:fs';
import path from 'node:path';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expect, test } from './fixtures';
import { SYSTEM } from './uat-er';
import { gotoVisit, options } from './uat-play';

// ตรวจข้อมูล HN รองที่สร้างด้วย ER-merge-unidentified.spec.ts ตามข้อ G ของ SBH-3932 — อ่านอย่างเดียว ไม่กดบันทึก
// รัน: npx playwright test -c playwright.mock.config.ts ER-merge-unidentified-verify --headed --project=chrome --no-deps
// เช็คเฉพาะเนื้อหาใต้ banner (y > 118) และขวาแถบเมนูซ้าย — ชื่อยาที่แพ้ / โรคประจำตัว / Flag อยู่บน banner ทุกหน้า

const STATE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.cache', `merge-unid-${SYSTEM}.json`), 'utf8'));
const OUT = path.join(__dirname, '..', '.cache', 'merge-unid-verify');

const MENUS: [string, string, RegExp[]][] = [
  ['allergyList', 'ประวัติการแพ้', [/lincomycin/i]],
  ['screeningHistory', 'รายการคัดกรอง', [/E69113034603|128\/82|122\/78/]],
  ['medicalRecordHistory', 'ประวัติการรักษา', [/E69113034603/]],
  ['appointmentHistory', 'ประวัติการนัดหมาย', [/MERGE นัดติดตามอาการ/]],
  ['patientHistory', 'ประวัติทางการแพทย์', [/Ablation/i]],
  ['drugProfile', 'Drug profile', [/GPO-L-ONE/i, /CLINDAVID/i]],
  ['prescriptionHistory', 'ประวัติใบยา', [/01001/]],
  ['medicationComparison', 'ประวัติ Reconcile Med', [/PARACETAMOL/i]],
  ['vaccineHistory', 'ประวัติวัคซีน', [/IPV/i]],
  ['labResult', 'Lab result', [/CBC|WBC|Hb typing|Hemoglobin/i]],
  ['labPathologyResult', 'ประวัติ Patho', [/Biopsy|benign skin tissue/i]],
  ['pathologyOrderHistory', 'รายการคำสั่ง pathology', [/Biopsy/i]],
  ['thalassemiaOrderHistory', 'ประวัติคำสั่งธาลัสซีเมีย', [/63-30313|Hb typing/i]],
  ['labSpecimenCollection', 'รายการเก็บ Specimen', [/6900565|Complete blood count/i]],
  ['flag', 'ข้อควรระวัง', [/MERGE ผู้ป่วยไม่ระบุตัวตน/]],
  ['imagingResult', 'Imaging result', [/CHEST|No acute/i]],
];

test('ตรวจข้อมูล HN รองครบตามข้อ G (อ่านอย่างเดียว)', { tag: ['@MERGE-UNID-VERIFY'] }, async ({ page }) => {
  test.setTimeout(1_200_000);
  fs.mkdirSync(OUT, { recursive: true });
  const { visit } = STATE;
  const auth = trackAuthorization(page);
  const rows: { menu: string; ok: boolean; missing: string[]; snippet: string }[] = [];

  await gotoVisit(page, visit);
  await page.waitForTimeout(8_000);
  // banner (y ≤ 118)
  const banner = await page.evaluate(() => {
    const out: string[] = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const el = w.currentNode.parentElement;
      const t = (w.currentNode.textContent ?? '').trim();
      const r = el?.getBoundingClientRect();
      if (t && r && r.width && r.top >= 36 && r.bottom <= 118) out.push(t);
    }
    return out.join(' ');
  });
  for (const re of [/lincomycin/i, /hypertension/i, /MERGE ผู้ป่วย/]) rows.push({ menu: `banner ${re.source}`, ok: re.test(banner), missing: re.test(banner) ? [] : [re.source], snippet: '' });

  for (const [view, name, expects] of MENUS) {
    await page.goto(`/cortex/next/patients/${visit.hn}?en=${visit.en}&vn=${visit.vn}&fromApp=er&views=${view}`);
    await page.getByText(`HN ${visit.hn}`, { exact: true }).first().waitFor({ timeout: 90_000 });
    await page.waitForTimeout(10_000);
    if (view === 'drugProfile') {
      // ตัวกรองสถานะตั้งต้นไม่รวม "หยุดแล้ว" → จดว่ามีตัวกรองอะไร
      console.log(`    Drug profile ตัวกรอง: ${(await page.getByRole('main').locator('.ant-select').filter({ visible: true }).allInnerTexts()).join(' | ').replace(/\s+/g, ' ').slice(0, 200)} (${await options(page).count()} ตัวเลือกเปิดอยู่)`);
    }
    // เฉพาะแผงซ้ายที่เปิดด้วย ?views= (x 33–955) ไม่รวมแท็บ Overview / Order Summary ฝั่งขวา
    const body = await page.evaluate(() => {
      const out: string[] = [];
      const visit = (root: Node) => {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          const n = w.currentNode;
          if (n instanceof Element) {
            if (n.shadowRoot) visit(n.shadowRoot);
            continue;
          }
          const t = (n.textContent ?? '').trim();
          const r = n.parentElement?.getBoundingClientRect();
          if (t && r && r.width && r.height && r.top > 180 && r.left >= 33 && r.left < 955) out.push(t);
        }
      };
      visit(document.body);
      return out.join(' ').replace(/\s+/g, ' ');
    });
    const missing = expects.filter((re) => !re.test(body)).map((re) => re.source);
    rows.push({ menu: name, ok: !missing.length, missing, snippet: body.slice(0, 260) });
    await page.screenshot({ path: path.join(OUT, `${String(MENUS.findIndex((m) => m[0] === view) + 1).padStart(2, '0')}-${view}.png`) });
    console.log(`${missing.length ? '✗' : '✓'} ${name}${missing.length ? ` — ไม่เจอ ${missing.join(', ')}` : ''} · ${body.slice(0, 200)}`);
  }

  const api = async (url: string) => {
    const res = await page.request.get(url, { headers: { authorization: auth() } });
    return { status: res.status(), text: (await res.text()).slice(0, 4000) };
  };
  const drug = await api(`/cortex-api/patients/${visit.hn}/drug-profile?statuses=ACTIVE,UNKNOWN,INACTIVE`);
  console.log(`API drug-profile: ${drug.status} GPO-L-ONE=${/GPO-L-ONE/i.test(drug.text)} CLINDAVID=${/CLINDAVID/i.test(drug.text)}`);
  const rx = await api(`/cortex-api/prescriptions/${STATE.data.prescription.prescriptionId}`);
  console.log(`API ใบยา: ${rx.status} สถานะ ${/"latestStatusCode"\s*:\s*"([^"]+)"/.exec(rx.text)?.[1]}`);
  const count = await api(`/emr-api/patients/${visit.hn}/visits/status-count`);
  console.log(`Visit ตามสถานะ: ${count.text}`);

  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(rows, null, 2));
  console.log(`\nสรุป: ผ่าน ${rows.filter((r) => r.ok).length}/${rows.length}${rows.some((r) => !r.ok) ? ` · ต้องดูภาพ: ${rows.filter((r) => !r.ok).map((r) => r.menu).join(', ')}` : ''}`);
  expect(count.status, 'ต้องอ่านสถานะ Visit ได้').toBe(200);
});
