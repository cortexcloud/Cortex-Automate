import { ipdDischarge, putToBed } from '../helpers/functions/ipd-admit';
import { snapEvidence } from '../helpers/functions/evidence';
import { test } from './fixtures';

// สคริปต์ชั่วคราว (หมวด ADM 4 ธ.ค. 2026): ผู้ป่วยที่สร้าง AN แล้วแต่ลงเตียงไม่สำเร็จ ("คำขอถูกปฏิเสธ") → ลงเตียง SBHAUTO + จำหน่าย IPD
// ADM_HN=6905785 ADM_VN=V6912046280 ADM_EN=E6912047202 npx playwright test -c playwright.sbh-prod.config.ts _adm-ipd-cleanup --headed --project=chrome --no-deps
const hn = process.env.ADM_HN ?? '';
const vn = process.env.ADM_VN ?? '';
const en = process.env.ADM_EN ?? '';
const WARD = 'หออายุรกรรม ชาย';
test.use({ actionTimeout: 60_000 });

test(`เก็บกวาด IPD: ลงเตียง + จำหน่าย HN ${hn}`, async ({ page }) => {
  test.setTimeout(20 * 60_000);
  if (!hn) throw new Error('ต้องใส่ ADM_HN');
  const note = (t: string, d: string) => console.log(`  ${t}: ${d}`);
  const bed = await putToBed(page, { hn, vn, en } as never, WARD, note);
  console.log(`  ลงเตียงแล้ว: ${bed}`);
  console.log(`  จำหน่าย: ${await ipdDischarge(page, hn, WARD)}`);
  await snapEvidence(page, `เก็บกวาด HN ${hn} จำหน่ายแล้ว`);
});
