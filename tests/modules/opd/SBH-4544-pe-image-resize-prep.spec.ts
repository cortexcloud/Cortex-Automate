import fs from 'node:fs';
import path from 'node:path';
import { trackAuthorization } from '../../../helpers/functions/er-report';
import { capturePrintJobs } from '../../../helpers/functions/print-capture';
import { newTestPatient } from '../../../helpers/functions/test-data';
import { OPD } from '../../../mock-data/bizsim-opd';
import { expect, test } from '../../../mock-data/fixtures';
import { scheduleAndCheckIn, type NurVisit } from '../../../mock-data/station-nur';
import { createVisit, openVisitPanel, pickClinic, registerRegPatient } from '../../../mock-data/station-reg';
import { SYSTEM, addCoverageFirst } from '../../../mock-data/uat-er';

// SBH-4544 เตรียมข้อมูลบน SBH Dev: ผู้ป่วย AUTO 1 ราย → Visit Walk-in อายุรกรรม → ลงตาราง + เช็คอิน
// state: .cache/4544/state-sbh-dev.json — เขียน pending ก่อนกดลงทะเบียน ไม่รู้ผล = หยุด ไม่สร้างซ้ำ
// รัน: npm run test:sbh-dev -- --headed --grep "@SBH-4544-PREP( |$)"

const DIR = path.resolve('.cache/4544');
const STATE = path.join(DIR, `state-${SYSTEM}${process.env.SBH4544_PATIENT ?? ''}.json`); // SBH4544_PATIENT=-2 = ผู้ป่วยรายที่ 2
type Stored = { name?: string; pending?: boolean; hn?: string; vn?: string; en?: string };
const readState = (): Stored => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const saveState = (v: Stored) => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify({ ...readState(), ...v }, null, 2));
};

test('PREP: ผู้ป่วย AUTO → Visit Walk-in → เช็คอิน', { tag: ['@SBH-4544-PREP'] }, async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'ผู้ใช้สั่งรันบน SBH Dev เท่านั้น');
  test.setTimeout(20 * 60_000);
  const authorization = trackAuthorization(page);
  const print = await capturePrintJobs(page);
  await page.goto('/cortex/apps');
  await expect(page.getByLabel('เวชระเบียน')).toBeVisible({ timeout: 180_000 });

  const s = readState();
  if (s.hn && s.vn && s.en) return void console.log(`  มีผู้ป่วยแล้ว HN ${s.hn} · ${s.vn} · ${s.en}`);
  if (s.pending) throw new Error(`"${s.name}" เคยกดลงทะเบียนแล้วไม่รู้ผล — ค้นชื่อนี้ก่อน ห้ามสร้างใหม่`);
  const person = newTestPatient('SBH4544');
  saveState({ name: `${person.firstName} ${person.familyName}`, pending: true });
  const { patient, hn } = await registerRegPatient(page, authorization(), 'SBH4544', { person, contact: true });
  await openVisitPanel(page, hn);
  await pickClinic(page, 'อายุรกรรมโรคทั่วไป', OPD.clinic);
  await addCoverageFirst(page, OPD.coverage);
  const created = await createVisit(page, print, { label: 'SBH-4544', patient, hn, detail: 'Walk-in' });
  saveState({ hn, vn: created.vn, en: created.ens[0], pending: false });
  const v: NurVisit = { ...created, hn, en: created.ens[0], patient };
  console.log(`  HN ${hn} · VN ${v.vn} · EN ${created.ens[0]}`);
  console.log(`  ${await scheduleAndCheckIn(page, v)}`);
});
