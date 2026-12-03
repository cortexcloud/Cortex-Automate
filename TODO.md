# TODO

## Sync skill ขึ้น 2 repo รอบ 2 — 18 พ.ย. 2569

ข้อตกลง: ผู้ใช้ยืนยันให้ทำ R56 + ประวัติ · R55 + ตัวแก้ `linear-put-many.sh` · กฎข้อมูลคนไข้ + Severity บน `main` ของ `Cortex-Automate` · ยังไม่ส่ง 3 skill ที่ขาด และไม่แตะ branch `Jame`

- [x] **P1 — เพิ่ม R56 และประวัติใน `cortex-automate`** — ทำแล้ว: เพิ่มแถว §7 และบรรทัด §10 · ตรวจจาก `git diff`
- [x] **P1 — ส่งเข้า `main` ของ `Cortex-Automate`** — สแกน credential และชื่อบุคคลก่อน push เพราะ repo เป็น public
  - ทำแล้ว: push `c70aa2e` (R55 · R56 · กฎข้อมูลคนไข้ · Severity · ตัวแก้ script) · ไม่ส่งหัวข้อ Priority ของ `qa-bug-writer` เพราะมีขั้นตอนอนุมัติ Release ภายใน และผู้ใช้ยืนยันแค่ Severity · ตรวจ: สแกนบรรทัดที่เพิ่มไม่พบ credential หรือชื่อบุคคล · `git ls-remote` ตรงกับ commit
- [x] **P2 — ส่งเข้า `qa-workspace`** — branch ใหม่ + PR คง path ที่ล้างชื่อเครื่องแล้ว
  - ทำแล้ว: push branch `docs/skills/sync-r55-r56` ที่ `582e993` · ตรวจ: ต่างจากชุดในเครื่องเฉพาะ path 3 จุดที่ล้างแล้ว
- [x] **P2 — เปิดและ merge PR ของ `docs/skills/sync-r55-r56`** — `gh` ยังไม่ได้ล็อกอิน ผู้ใช้ต้องเปิดเอง
  - ทำแล้ว: ผู้ใช้ merge PR #6 ที่ `e5b8220` · ตรวจ: `skills/` บน `main` ไม่ต่างจาก `582e993` · ทั้ง 2 repo มี R55, R56, หัวข้อ stg TMH และตัวแก้ script ครบ
- [x] **P3 — ตัดสินใจเรื่องที่ยังไม่ส่ง** — หัวข้อ Priority ของ `qa-bug-writer` และ 3 skill ที่ `main` ของ `Cortex-Automate` ไม่มี · branch `Jame` ตัดออกจากงานนี้ตามที่ผู้ใช้สั่ง
  - ทำแล้ว: ผู้ใช้สั่งส่งขึ้น `main` → push `ad77735` (`qa-bug-writer` ฉบับเต็ม · `datatest-id-standard` · `design-system-standard` · `pentest-workflow`) · ตรวจ: สแกน 588 บรรทัดที่เพิ่มไม่พบ credential หรือข้อมูลบุคคล · host มีแค่ `owasp.org` และ `usebruno.com` · ทั้ง 4 skill ตรงกับชุดในเครื่อง

## เพิ่มขั้นตอนเทสการ์ดบน stg TMH ใน skill — 18 พ.ย. 2569

ข้อตกลง: ขอบเขตคือเทสการ์ด Linear · เพิ่มเป็นเงื่อนไข TMH ใน `cortex-card-test` · ล็อกอินผ่าน Keycloak แล้ว Impersonate เท่านั้น · เขียนข้อมูลบน stg ถามทุกการ์ด · TC ลงผลได้ ส่วน comment ร่างให้ผู้ใช้แปะเอง · OPD ใช้ Walk-in แผนกอายุรกรรม
สถานะ: ผู้ใช้สั่งเริ่มแล้ว 18 พ.ย. 2569

- [x] **P1 — เพิ่มข้อยกเว้น stg TMH ใน `cortex-automate`** — ต้องทำก่อน เพราะข้อ 3 ระบุว่าเทสการ์ดรันบน dev-x เท่านั้น และกฎนี้มีผลเหนือ `cortex-card-test`
  - ทำแล้ว: เพิ่มบรรทัดยกเว้นต่อท้ายกฎข้อ 3 ชี้ไปหัวข้อ stg TMH ใน `cortex-card-test` · ตรวจจาก `git diff` ว่าเพิ่ม 1 บรรทัด ไม่กระทบกฎ dev-x / SBH Prod เดิม
- [x] **P1 — เพิ่มหัวข้อ "เงื่อนไข: การ์ดที่รันบน stg TMH" ใน `cortex-card-test`** — ล็อกอิน · ข้อมูลทดสอบ · หลักฐาน · การลงผล · จุดที่ยังไม่ยืนยัน
  - ทำแล้ว: เพิ่มหัวข้อก่อนขั้น 1 ตามร่างที่ผู้ใช้อนุมัติ และเติมวิธีเปิด recording context ในแถวหลักฐาน · ตรวจจาก `git diff` ว่าเป็นการเพิ่มอย่างเดียว ไม่แก้ขั้นตอนเดิม
- [x] **P2 — ปรับ trigger** — `description` ของ `cortex-card-test` และ `.claude/hooks/skill-keywords.json`
  - ทำแล้ว: เพิ่มคำเรียก stg TMH ใน `description` · เพิ่ม keyword `ขั้นตอนการเทส` `stg tmh` `tmhospital` ให้ `cortex-card-test` และ `cortex-automate` · ตรวจ: JSON ถูกต้อง · รัน hook 3 ประโยคที่เกี่ยวกับ TMH เจอทั้ง 2 skill · ประโยค "สวัสดี" ไม่เจอ
- [x] **P3 — ตรวจและปิดงาน** — ทดสอบ hook ด้วยประโยคตัวอย่าง · ตรวจ JSON · ตรวจว่า symlink เห็นเนื้อหาใหม่ · ลงประวัติใน skill · commit แยกตาม task ไม่ push
  - ทำแล้ว: ลงประวัติใน `cortex-card-test` · ตรวจ: `~/.claude/skills` เป็น symlink และเห็นเนื้อหาใหม่ทั้ง 2 skill · commit แยกตาม task ยังไม่ push · ยังไม่ได้ทดลองกับการ์ดจริงบน stg
- [x] **P1 — ส่ง skill ขึ้น 2 repo** (ผู้ใช้สั่ง 18 พ.ย. 2569) — ส่งเฉพาะ `cortex-card-test` และ `cortex-automate` · เอาชื่อบุคคลออกก่อนส่ง
  - ทำแล้ว: `cortexcloud/Cortex-Automate` (public · ผู้ใช้ให้คง URL แต่ไม่เอา user / password) push เข้า `main` ที่ `e80943c` · `cortexcloud/qa-workspace` push branch `docs/skills/stg-tmh-card-test` ที่ `2d1d3d8` · ตรวจ: สแกนบรรทัดที่เพิ่มไม่พบ credential · `git ls-remote` ตรงกับ commit
- [x] **P1 — เปิดและ merge PR ของ `qa-workspace`** — repo บังคับ PR + CI + approve 1 คน และ `gh` ในเครื่องยังไม่ได้ล็อกอิน ผู้ใช้จึงทำเอง
  - ทำแล้ว: ผู้ใช้ merge PR #5 เข้า `main` ที่ `1e2156a` · ตรวจ: `skills/` บน `main` ไม่ต่างจาก commit `2d1d3d8` ที่ push ไว้ · branch `docs/skills/stg-tmh-card-test` ยังอยู่บน remote

## แปลง TC ที่รันแล้วเป็น automate spec (6 การ์ด) — 16 พ.ย. 2569 (เริ่ม 17 พ.ย. 2569)

ข้อตกลง: การ์ด SBH-1308 · 1321 · 1085 · 1198 · 2457 · CTXN-12441 (91 TC) · ไม่สร้างอะไรเพิ่มใน Linear · รันบน dev-x · **1 test = 1 TC (แทน R9 สำหรับการ์ดใหม่ทั้งหมด · spec ER เดิมไม่รื้อ)** · function แยกตามงานในระบบ ไม่แยกตามการ์ด (`helpers/steps/<งาน>.steps.ts` เช่น opd-visit · screening · opd-note · order · pharmacy · medication-master) · ทุกตัวหน้าตาเดียวกัน `(page, ctx, params) → ctx` รับค่าเป็น parameter (ผู้ป่วย · รหัสยา · คลินิก ฯลฯ) · chain ข้ามการ์ดเขียนเป็นโค้ดเรียก function ต่อกันใน `tests/E2E/` · ทุกขั้นที่มาจาก TC ติดป้ายการ์ดต้นทาง (ชื่อ step `[SBH-1198 TC-008] …` + annotation) ทั้งตอนรันราย TC และใน chain · ไฟล์ test ราย TC จัดตามหน้าจอ / feature (เช่น `tests/modules/opd/opd-note.spec.ts`) รวม TC จากหลายการ์ด แยกด้วย tag เลขการ์ด + เลข TC · ข้อมูลตั้งต้น (ผู้ป่วย / Visit / ใบยา) สร้างครั้งแรกที่ TC ต้องใช้ แล้ว TC ถัดไปในรอบเดียวกันใช้ต่อ (worker fixture) · รัน TC เดียว (`--grep @<เลข TC>`) ก็สร้างข้อมูลเองได้ · TC ที่ต้องเริ่มจากสถานะที่ TC ก่อนทิ้งไว้ ตรวจสถานะก่อน ถ้าไม่ตรงทำขั้นที่ขาดให้เอง · ข้อมูลพัง / Visit ปิด → สร้างใหม่ · ปิด Visit ตอนจบรอบ · tag เลขการ์ด + เลข TC · `checkStep` + กรอบ R51 · TC Passed = assert ตาม Expected · TC Failed = assert ตาม Expected ด้วย (fail จนกว่า dev แก้ · annotation ลิงก์การ์ด bug) · TC Blocked / Not Run / Not Test = `test.fixme` พร้อมเหตุผล · SBH-1085 / CTXN-12441 สร้างหรือแก้ master ได้ ข้อมูลชื่อขึ้นต้น AUTO แล้ว afterEach ปิดใช้งาน / คืนค่าเดิมแม้เทสพัง · ปิด Visit ท้ายเทสด้วย `closeVisits` · ทำทีละการ์ด รันผ่านแล้วให้ผู้ใช้ดูผลก่อนขึ้นการ์ดถัดไป · 1 การ์ด = 1 commit

- [x] **P0 — โครงร่วม** — fixture ข้อมูลตั้งต้นที่ใช้ต่อกันในรอบ (สร้างเมื่อใช้ครั้งแรก · ตรวจว่ายังใช้ได้ · ปิด Visit ตอนจบรอบ) ใน `helpers/support/` · เพิ่มโฟลเดอร์ `tests/modules/<โมดูล>/` ตามที่ใช้ · type `ctx` กลาง + ตัวช่วยติดป้ายการ์ดต้นทาง (`tcStep`) + npm script `test:module:<ชื่อ>` (R47) · ตรวจ helper ที่มี (`opd-visit.ts`, `opd.flows.ts`, `cashier.ts`, `reception.ts`) ว่าใช้กับ OPD ได้ครบ · อัปเดตสกิล `cortex-automate` (กฎใหม่แทน R9) และ sync ทุกสำเนา
  - ทำแล้ว 17 พ.ย. 2569: `helpers/support/run-context.ts` (type `RunCtx` · เก็บไฟล์ `.cache/run-data/<CORTEX_RUN_ID>.json` ให้ worker ที่เริ่มใหม่หลังเทส fail ใช้ข้อมูลเดิมต่อ · `prep()` / `sourceTitle()`) · `helpers/support/tc.ts` (`tc()` tag + annotation · `tcStep()` · `fromTc()`) · fixture `ctx` ใน `fixtures.ts` · `CORTEX_RUN_ID` + project `cleanup` ใน `playwright.base.ts` · `tests/cleanup.teardown.ts` ปิด Visit ทุกรายที่ steps เปิดตอนจบรอบ
  - functions ใหม่: `opd-list.ts` (เช็คอิน / เปิดผู้ป่วยจากรายการผู้ป่วยนอกตาม R50) · `order.ts` (สั่งยา) · `pharmacy.ts` (แท็บห้องยา / หน้าใบยา) · แยก `gotoOpdPatientList()` ออกจาก `scheduleWalkInRequest()` · steps: `patient` · `opd-visit` · `order` · `pharmacy` ใน `helpers/steps/`
  - npm `test:module:pharmacy` · `test:module:opd` · สกิล: R55 แทน R9 สำหรับการ์ดใหม่ (สำเนาจริงมีชุดเดียว `~/.claude/skills/cortex-automate` เป็น symlink มาที่ repo)
  - ตรวจ: `npx tsc --noEmit` ผ่าน · `playwright test --list` เห็นเทส 11 ตัว + `cleanup` · ยังไม่ได้รันกับ dev-x จริง (รันใน P1)
- [ ] **P1 — SBH-1308** จ่ายยา checkbox (11 TC · Passed 8 · Failed 3 → SBH-2885) — feature `pharmacy/dispense`
  - กำลังทำ 17 พ.ย. 2569: `tests/modules/pharmacy/dispense.spec.ts` 11 เทส (1 test = 1 TC) · ยังไม่ commit รอผู้ใช้ดูผล
  - ผลรอบเต็ม 15:20–15:40 (dev-x): TC ที่ไม่จ่ายยา 8/8 ผ่าน (001–004, 007, 009–011) · TC-005/006/008 ผ่านทุก Expected ยกเว้นจุดเดียว: หลัง "จ่ายยาสำเร็จ" ขึ้น "เกิดข้อผิดพลาดในระบบ" (Bug SBH-2885) = ตรงกับผลรันมือ 22 ต.ค.
  - ของจริงที่ต่างจากตอนสำรวจ ต.ค. (แก้ในโค้ดแล้ว): แท็บห้องยาเปลี่ยนชื่อเป็น "ใบยารอจ่าย" / "ใบยาจ่ายแล้ว" · dialog ที่ 2 เป็น "ยืนยันการจ่ายยา โดยไม่ได้ชำระเงิน" · med0000005 / 006 เพิ่มลงตะกร้าไม่ได้ → ใช้ 007 + 008 (ผู้ใช้เลือก) · สั่งยาซ้ำใน Visit เดิมติด popup Drug Duplication + ใบยารวมรายการเก่า → TC จ่ายยาใช้ผู้ป่วย + Visit ใหม่ต่อ TC (ผู้ใช้เลือก) · ช่วงเวลาลงตารางที่เต็มข้ามไปช่วงที่กดได้
  - ค้าง: หลัง 16:00 ขั้นเตรียมข้อมูลของ TC จ่ายยาพังไม่ซ้ำแบบ (ปุ่ม "ส่งคำสั่ง" กดไม่ได้ / ยาไม่เข้าตะกร้าโดยไม่มีข้อความ) ยังไม่รู้สาเหตุ — รันซ้ำช่วงเวลาทำการเพื่อยืนยัน + ยืนยันว่าภาพขั้น Bug ได้ชื่อ "Error —" (แก้แล้วแต่ยังไม่ได้รันถึงขั้นนั้น)
  - Visit ค้างบน dev-x (ปิดไม่ได้เพราะมีค่ายายังไม่ออกใบแจ้งหนี้ — ผู้ใช้ให้ปล่อยค้าง): HN 6933100–6933105 · 6933109–6933111
- [ ] **P2 — SBH-1321** Auth Code (6 TC · Passed 3 · Failed 1 · Blocked 1 · Not Test 1) — feature `opd/visit-coverage`
- [ ] **P3 — SBH-1198** Dx เช็ค PDX / เพศ (17 TC · ไม่มีเลขการ์ด TC ใน Linear ใช้ TC-SBH-1198-xxx) — feature `opd/opd-note` (+ ฟอร์มคัดกรองที่ต้องผ่านก่อน)
- [ ] **P4 — SBH-2457** OPD Note / ฟอร์มคัดกรอง (21 TC · Passed 13 · Failed 7 · Not Run 1) — feature `opd/opd-note` + `opd/screening` · ต้องมี helper คิด BMI / BSA (สูตรยังรอผู้ใช้ยืนยันตาม TODO เดิมข้อ 7)
- [ ] **P5 — SBH-1085** Order Set (16 TC · Passed 11 · Failed 2 · Blocked 3) — feature `setting/order-set` + `opd/order-set` · สร้าง Order Set / แพ็กเกจ AUTO แล้วปิดใช้งานท้ายเทส
- [ ] **P6 — CTXN-12441** ED / NED (20 TC · Passed 11 · Failed 6 · Blocked 3) — กระจายตาม feature: `setting/medication-master` · `opd/order` · `ipd/order` · `cashier/…` · `report/…` · จดค่าเดิมของยาก่อนแก้ แล้วคืนค่าท้ายเทส
- [ ] **P7 — อัปเดตสกิล `cortex-automate`** §2 / §3 / §10 ตามไฟล์ที่เพิ่ม

## ภาพรวมการ์ด SBH (อัปเดต 29 ต.ค. 2026 · ตรวจสถานะกับ Linear แล้ว)

สรุปจาก section ของแต่ละการ์ดด้านล่าง · รายละเอียดและประวัติอยู่ใน section ของการ์ดนั้น

| การ์ด | เรื่อง | การ์ดแม่ | ผล TC | การ์ด bug / improvement |
|---|---|---|---|---|
| SBH-1198 | ลงรหัสโรคเช็ค pdx / sex | Waiting for Fixing Bugs | Passed 14 · Failed 3 | SBH-3351, 3352 (sub-issue · Backlog) · SBH-3353, 3184, 3185 (Triage) |
| SBH-1085 | Order Set โหลดไม่ได้ | Waiting for Fixing Bugs | Passed 11 · Failed 2 · Blocked 3 | SBH-3022, 3023 (Triage) |
| SBH-498 | On Warfarin บน Patient Banner | Done on dev-x | Passed 9 | SBH-2953 improvement (Triage) |
| SBH-1308 | Checkbox ใบยารอจ่าย | Done on dev-x | Passed 8 · Failed 3 | SBH-2885 (Waiting for Fixing Bugs) |
| SBH-2457 | Form OPD Note / Pre-assessment | Waiting for Fixing Bugs | Passed 13 · Failed 7 · Not Run 1 | SBH-2812–2817 (Backlog) |
| SBH-1321 | Auth Code ไม่ดึงจาก Visit ก่อน | Waiting for Fixing Bugs | Passed 3 · Failed 1 · Blocked 1 · Not Test 1 | SBH-2886 (Backlog) |

### งาน SBH ที่ยังค้าง (เรียงตามสิ่งที่ต้องทำก่อน)

| # | การ์ด | งาน | รออะไร |
|---|---|---|---|
| 1 | ทุกการ์ด | ~~push commit บน branch `neran` ขึ้น remote~~ — **เสร็จ 29 ต.ค. 2026** push 38 commit (`ad30dba..1923b5a`) ขึ้น `origin/neran` | — |
| 2 | SBH-498 | เช็คว่า Visit V69102627669 / V69102627670 ปิดแล้วหรือยัง ถ้ายังให้ปิดที่การเงิน | ผู้ใช้ยืนยันก่อนปิด |
| 3 | SBH-1198 | การ์ด bug ที่ยังไม่สร้าง: LMP Comment ไม่มีวันที่ → 500 · Body Chart บันทึกไม่ได้ · Diagnosis general ใน SBH GENERAL OPD NOTE โหลดไม่ขึ้น | ผู้ใช้สั่งสร้าง |
| 4 | SBH-1198 | โพสต์ comment ถาม BA (ร่างอยู่ในไฟล์ draft) | ผู้ใช้สั่ง |
| 5 | SBH-1198 | ข้อมูลทดสอบ: ลบ I10 ของ HN 6932107 ไหม · Visit ค้าง V69102927746 / V69102927748 / V69102927825 (HN 6932211) · ~~commit `test-data/patients.json`~~ เสร็จ 29 ต.ค. 2026 | ผู้ใช้ตัดสิน |
| 6 | SBH-1321 | ไฟล์ `test-cases/SBH-1321-auth-code-prefill.md` ยังไม่ commit · Actual Result ในไฟล์ว่าง (ผลอยู่ใน Linear) | ผู้ใช้ตัดสิน |
| 7 | SBH-2457 | ยืนยันสูตร BSA / การปัด BMI-BSA → เขียน helper `body-metrics.ts` → สำรวจตาม `qa-automate-readiness` | ผู้ใช้ยืนยันสูตร / approve TC |

## Close Visit workflow ล้ม (อีเมล 10 พ.ย. 2569 22:00) — ตรวจบน dev-x ก่อนสร้างการ์ด bug — 11 พ.ย. 2569

ข้อตกลง: env ในอีเมล "development" = dev-x · Severity Critical · ยังไม่สร้างการ์ด / ยังไม่ commit draft `test-cases/close-visit-workflow-bug-draft.md` · ยังไม่รู้เกณฑ์ว่า job ต้องปิด Visit แบบไหน → จดสิ่งที่เห็น ไม่ตัดสินว่าเป็น bug · ผู้ป่วย mock เท่านั้น · หลักฐาน R51 + คลิป

- [x] **P1 — ดูอย่างเดียว** — API `generated-emr-api/encounters` (GET · token password grant): Encounter ที่สร้าง 10 พ.ย. (เวลาไทย) 28 รายการ · ยังไม่ปิด 26 (in-progress 19 · pending-check-in 5 · ready 1 · ว่าง 1) · cancelled 2 · completed 0 · เทียบวันอื่น: 9 พ.ย. completed 15 / 35 · 3 พ.ย. completed 78 / 152 — **ทุกรายการที่ completed ปิดโดย user1 ในเวลาทำงาน ไม่มีรายการที่ปิดช่วง 22:00 น.** → ยังบอกไม่ได้ว่า job ปกติปิดอะไร · หน้าการเงิน (ไม่กดอะไร): HN 6932877 V69111028586 และ HN 6932876 V69111028585 บัญชี "เปิด" + "สถานะ Visit: กำลังรักษา" (6932877 มียอดค้าง 6.50) · หลักฐาน `clips/close-visit dev-x 2026-11-11/p1-read-only/` (ภาพ 2 + คลิป) · spec `temp_scripts/close-visit-1111/`
- [x] **P2 — สร้าง Visit ใหม่** — ผู้ป่วย mock ทางเวชระเบียน AIทดสอบabf AIทดสอบabl **HN 6932896** (ต่อท้าย `test-data/patients.json` · ยังไม่ commit) · รอบแรกเปิด Visit คลินิก MED ไม่ได้: dev-x ไม่มีแพทย์ "ทดสอบ มานะ" ในคลินิก MED แล้ว (`OPD_DOCTOR` ใน `opd-visit.ts` ใช้ไม่ได้กับ MED ตอนนี้ · ยังไม่แก้ helper) → รอบสองใช้คลินิก SBH - ห้องตรวจสระบุรี + ลงตารางผ่านหน่วยบริการ แผนกอายุรกรรม ได้ **V69111128605 / E69111133719** (แพทย์ นาย ทดสอบ มานะ · รอเช็คอิน)
- [x] **P3 — ปิดเองที่การเงิน** — ปิดสิทธิ 1 รายการ (เงินสด) → กด `ปิด Visit` สำเร็จ (ยอด 0 ไม่มี dialog) → โหลดหน้าใหม่ขึ้น "สถานะ Visit: เสร็จสิ้น" + ปุ่ม `ปลดล็อค` / `Reopen Visit` · API Encounter = `completed` · หลักฐาน `clips/close-visit dev-x 2026-11-11/p3-close-manual/` (ภาพ 2 + คลิป)
- [x] **P5 — สร้างการ์ด bug TMH-5348** (11 พ.ย. 2569) — team TMH Project · Triage · Priority Urgent · label bug · assignee Neranchara Kaewsiri · ผู้สร้าง Pearsu Kaeomanee (P) (connector เป็นบัญชีนี้ ผู้ใช้อนุญาต) · แนบรูป 4 (อีเมล · Visit 10 พ.ย. ยังเปิด · ก่อน / หลังปิดเอง) · อ่านกลับแล้ว ค่าไม่ถูกเปลี่ยน
- [x] **P4 — เติมผลลง draft** — แก้ `test-cases/close-visit-workflow-bug-draft.md` (Steps / Actual Result / ข้อสังเกต / หลักฐาน) · ยังไม่ commit ตามที่ผู้ใช้สั่ง

## ปรับมาตรฐานการเทส + helper ตามที่ผู้ใช้สั่ง — 29 ต.ค. 2026 (รอผู้ใช้สั่งเริ่ม)

ข้อตกลง: กรอบ กรอก / กด = น้ำเงิน · ผลที่ตรวจ (รวมข้อความแจ้งเตือน) ถูก = เขียว ผิด = แดง (แทน R23 / R49 เดิม) · เทสต้องเล่นจนสุด flow ตามที่ AC กำหนด: AC เรื่องกรอก / แก้ข้อมูล → กด สร้าง / บันทึก ให้สำเร็จ แล้วตรวจผลหลังบันทึก · AC แค่ค้นหา / เลือก (เช่น ค้นรหัสโรคแล้วเลือกได้) → จบที่ค้นเจอ + เลือกได้ ไม่ต้องบันทึก (ผู้ใช้ปรับ 29 ต.ค. 2026) · **ก่อนรันเทสของแต่ละการ์ด ถามผู้ใช้ก่อน** ว่าจะเล่นจนบันทึก หรือแค่เลือกและแสดงถูก — เสนอแบบที่แนะนำตาม AC แยกราย TC ถ้าไม่เหมือนกันทั้งชุด ห้ามตัดสินเอง · ระหว่างตรวจ ดู field ที่ผู้ใช้เห็นว่าแสดง id ยาวแทนชื่อหรือไม่ → ตีกรอบแดง + จดในหมายเหตุ TC + ถามผู้ใช้ก่อนเปิดการ์ด (ไม่เปลี่ยนผล TC ถ้า AC ไม่ได้พูดถึง) · กฎใส่เฉพาะ skill ในโปรเจกต์ (`cortex-automate`, `cortex-card-test`, `agent-app-testing`) + memory · ภาพหลักฐานเก่าไม่ทำใหม่

- [x] **P1 — สีกรอบใน `helpers/support/evidence.ts`** (R52) — `filled` / `clicked` = น้ำเงิน `#1677ff` · `expected` = เขียว · เพิ่ม `unexpected()` (ไม่ถูกต้อง แดง) · `verdict(target, ok)` · `rawIdShown()` (แสดงเป็น id แดง) · `looksLikeRawId(text)` ช่วยหา UUID / id ยาว · `alerted(target, ok = true)` ถูก = เขียว ผิด = แดง · Locator ที่ส่งเปล่า ๆ = ผลผ่าน (เขียว ไม่มีป้าย — เดิมแดง) · ตรวจ: `tsc --noEmit` ผ่าน · รันเทสชั่วคราวบนหน้า /cortex/apps แล้วเปิดภาพดูครบ 7 แบบ สีถูก (ลบเทสแล้ว)
- [x] **P1 — แก้ helper สร้างผู้ป่วยทางเวชระเบียน** (`helpers/functions/reception.ts` · 29 ต.ค. 2026) — สาเหตุที่บันทึกไม่ได้: ฟอร์มที่อยู่แบบช่องเดียว ("บ้านเลขที่ / หมู่ / ซอย / ถนน" + "ค้นหาที่อยู่") เป็นฟอร์มชั่วคราว ค้างอยู่เมื่อ session ใกล้หมด / dev-x ตอบ 502–503 กรอกครบแล้วกดบันทึกไม่ส่ง request (ตรงกับกับดัก 22 ต.ค.) · แบบแยกช่อง (บ้านเลขที่ / หมู่ / จังหวัด / อำเภอ / ตำบล) บันทึกได้ · แก้: `openReceptionCreatePatient` โหลดหน้าใหม่ได้ (ปุ่มไม่ขึ้น / ได้ฟอร์มช่องเดียว) สูงสุด 3 รอบ ลองครบแล้วค่อยกรอกแบบช่องเดียว · `fillRandomReceptionAddress` รองรับทั้ง 2 แบบ · `saveReceptionPatient` แจ้ง error ที่บอกสาเหตุเมื่อไม่มี request · ตรวจ: `npm run data:patients:reception` ผ่าน → **HN 6932211** (นาย AIทดสอบaaf AIทดสอบaal) ต่อท้าย `test-data/patients.json` · ระหว่างสำรวจเกิด **HN 6932210** อีก 1 ราย (สร้างจากสคริปต์สำรวจ ไม่ได้บันทึกใน patients.json)
- [x] **P2 — flow ลงตาราง Walk-in** (29 ต.ค. 2026) — ย้าย `openOpdVisit` / `scheduleWalkInRequest` / `gotoPatient` / `openOptions` / `pickOption` / `openCareMenu` + `OPD_DOCTOR` / `OPD_CLINIC` / `OPD_UNIT` ไป `helpers/functions/opd-visit.ts` (mock-data import กลับ + export ต่อชื่อเดิม) · เพิ่ม `SBH_CLINIC` · flow `helpers/flows/opd.flows.ts` `openOpdWalkInVisit(page, hn, { clinic })` เปิด Visit แล้วลงตารางเองถ้าได้ "คำขอ Walk-in" · `openCareMenu` ชี้ให้แถบกางแล้วกดแบบปกติ (เดิม force แล้วโดน "จัดการ Admission") + `collapseCareMenu` รอแถบหุบก่อนกด "สร้าง" → รองรับทั้งแถบหุบและแถบกางค้าง · ผู้ป่วยที่มี Visit ค้างไม่มีเมนู "จัดการ Visit" → error บอกสาเหตุ · ตรวจ: `tsc --noEmit` ผ่าน · รันจริงกับ HN 6932211 คลินิก SBH ผ่าน → V69102927825 / E69102932692 ลงตาราง นาย ทดสอบ มานะ (`AssignWalkIn` สำเร็จ · สถานะรอเช็คอิน) · HN 6932144 (มี Visit ค้าง) ไม่มีเมนู จัดการ Visit
- [x] **P3 — อัปเดต skill + memory** (29 ต.ค. 2026) — `cortex-automate`: R51 สีกรอบ (แทนสีของ R23 / R49 — แก้แถวเดิมให้ชี้ไป R51) · R52 ถามก่อนรันว่าเล่นจนบันทึกหรือแค่เลือก / แสดงถูก · R53 ตรวจ field ที่แสดงเป็น id · R54 บทเรียนการสำรวจ 4 ข้อ · §9 เพิ่ม OPD Note / ฟอร์มคัดกรอง + session / dev-x / หลักฐาน · §10 log · `cortex-card-test`: สีกรอบ · แถว "เล่นถึงไหน" ในตารางข้อ 4 · กับดัก 4 ข้อ (อัปโหลด Linear 60 วินาที + ใช้ asset ซ้ำ · รอบล่าสุด / รอบก่อน · Triage เปลี่ยน priority · ชื่อภาพ "ผ่าน —") · `agent-app-testing`: สีกรอบ · `qa-bug-writer` (สำเนาในโปรเจกต์): หัวข้อวางการ์ดตาม scope ของ AC + checklist 4 ข้อ · memory: แก้ `feedback_evidence_green_result_box` + `feedback_form_save_test_criteria` + index · evidence.ts อ้าง R51 · ตรวจ: ค้นคำว่า กรอบแดง / วงแดง ใน skill เหลือแค่ประวัติ + แถว R23 ที่ชี้ไป R51 · `tsc --noEmit` ผ่าน · ยังไม่ได้บันทึกความรู้ของงาน P1 เวชระเบียน / P2 ลงตาราง (รอ dev-x)

## SBH-1085 — Order Set โหลดไม่ได้: สร้าง EXE / Scenario / TC แล้วรันบน dev-x — 27 ต.ค. 2569

ข้อตกลง: atomic · EXE - RT - VERSION 2.7.0 · QA Module : OPD + QA Sub-module / Feature : CPOE · assignee Neranchara Kaewsiri · สร้างจากทั้ง 2 เมนู · 16 TC (HPY 8 · UHP 4 · EDG 4) · TC-011 รหัสซ้ำ = ต้องบันทึกไม่ได้ (QA กำหนด) · label 🐷 VERSION 2.7.0 ของการ์ดแม่ถูก retire ใส่ไม่ได้ · draft `test-cases/SBH-1085-order-set-load.md`

- [x] **P1 — สำรวจฟอร์มสร้าง + เคส UHP/EDG (อ่านอย่างเดียว)** — ภาพ `clips/SBH-1085 dev-x 2026-10-26/explore-forms-2026-10-27/` และ `explore-unhappy-edge-2026-10-27/` · ตรวจ: กดยกเลิกทุกฟอร์ม ไม่มีอะไรถูกบันทึก
- [x] **P1 — สร้าง EXE / 3 Scenario / 16 TC ใน Linear** (ผู้ใช้สั่ง "สร้างได้") — EXE **SBH-3002** (ใต้ SBH-1085) → Scenario **SBH-3003** HPY · **SBH-3004** UHP · **SBH-3005** EDG → TC **SBH-3006–3021** (`TC-SBH-1085-001`–`016`, Not Run) · assignee/ผู้สร้าง Neranchara Kaewsiri · ตรวจ: response save_issue ทุกใบ label/parent/status ตรง · แก้ Scenario ID ที่ Linear แปลงเป็นลิงก์ (ครอบ backtick)
- [x] **P1 — รัน 16 TC บน dev-x** — spec ชั่วคราว `temp_scripts/sbh1085-run/run.spec.ts` · 4 รอบ: รอบ 1 (SFX 2610271552) ค้นรหัสในหน้าตั้งค่าไม่เจอ → ค้นด้วยชื่อแทน (Order Set ชุดนี้ค้างในระบบ) · รอบ 2 (2610271555) TC-004 เจอ Drug Alert ยาซ้ำใน HN 6932107 → ผู้ใช้เลือกใช้ผู้ป่วยใหม่ แต่สร้างทางเวชระเบียนไม่ผ่าน (หาช่อง บ้านเลขที่ ไม่เจอ) → ผู้ใช้เลือกใช้ HN 6932108 (V69102727693) / 6932109 (V69102727694) + Visit OPD ใหม่ · รอบ 3–4 ผล: **ผ่าน** 001–006, 009–012, 014 (011 ข้อความ "ไม่สามารถสร้างแพ็กเกจได้" ไม่บอกว่ารหัสซ้ำ) · **ไม่ผ่าน** 007 (แพ็กเกจจากเมนู แพ็คเกจ ไม่ขึ้นใน popup ทั้ง 2 แท็บ) · 013 (ค้นรหัสไม่เจอ) · **Blocked** 008 / 015 / 016 · พบ popup เปลี่ยนหลัง deploy (ไฟล์แอป `index-ivjfoyS9.js`): พิมพ์ค้นไม่ยิง API · My Order Set เหลือ 4 รายการ ไม่มี aug14D · หลักฐาน `clips/SBH-1085 dev-x 2026-10-26/run2..run4-*`
- [x] **P1 — ลงผล + รูป/คลิปใน Linear และปรับสถานะ TC** (ผู้ใช้เลือก: ผ่าน = Passed · 007/013 = Failed + ร่างการ์ด Bug ด้วย qa-bug-writer ให้ดูก่อน · 011 ผ่าน + ข้อสังเกต · 008/015/016 = Blocked · ปิด Visit 2 Visit) — ลงผลครบ 16 ใบผ่าน agent 3 ตัว: Passed SBH-3006–3011, 3014–3017, 3019 · Failed SBH-3012 (007), 3018 (013) · Blocked SBH-3013 (008), 3020 (015), 3021 (016) · ภาพ + คลิปฝังใน Actual Result + แนบคลิป · bug **SBH-3022** (แพ็กเกจไม่ขึ้น popup · High) และ **SBH-3023** (ค้นรหัสไม่เจอ · Medium) Triage ไม่มี assignee + comment หลักฐาน · ปิด Visit V69102727693 / 694 แล้ว · ไฟล์อัปโหลด + ข้อความผล `clips/SBH-1085 dev-x 2026-10-26/upload/` · ตรวจ: agent ยืนยันสถานะด้วย get_issue ทุกใบ · ปัญหา: `linear-put.sh` ไม่มี execute bit (agent ใช้สำเนาใน scratchpad) · Linear แปลง SBH-1085 ในข้อความเป็นลิงก์ · เหลือ: SC / EXE ผู้ใช้เปลี่ยนสถานะเอง · `temp_scripts/sbh1085*` เก็บไว้รันซ้ำหลัง dev แก้

- **สถานะใน Linear (ตรวจกับ Linear 29 ต.ค. 2026)** — SBH-1085 = Waiting for Fixing Bugs · EXE SBH-3002 + Scenario SBH-3003/3004/3005 = Ready for Testing (ผู้ใช้เปลี่ยนเอง) · TC ตรงกับที่บันทึก: Passed 11 · Failed 2 (SBH-3012, 3018) · Blocked 3 (SBH-3013, 3020, 3021) · bug SBH-3022 (High) / SBH-3023 (Medium) = Triage ไม่มี parent

## SBH-498 — On Warfarin บน Patient Banner: สำรวจแอปจริงบน dev-x ก่อนเขียน TC — 26 ต.ค. 2569

ข้อตกลง: dev-x (ไฟล์แอป `index-BrMeBDNJ.js` มี `UpsertOnWarfarinStatus` / `OnWarfarinStatusHistory` แล้ว) · ผู้ป่วย AIทดสอบ ใหม่ + Visit OPD (ผู้ใช้เลือก) · spec ชั่วคราวแบบเปิดจอใน `temp_scripts/sbh498/` อัดคลิปต่อเนื่อง + ภาพกรอบแดง (R13 / R23) · สำรวจก่อน แล้วค่อยเขียน TC จาก step จริง (ผู้ใช้สั่ง — ข้ามลำดับ "ร่าง TC ก่อน" ของ `qa-automate-readiness`)

- [x] **P1 — เตรียมผู้ป่วย** — สร้าง AIทดสอบtf AIทดสอบtl ทางเวชระเบียน **HN 6932107** (ต่อท้าย `test-data/patients.json`) → Visit OPD Walk-in `MED - ห้องตรวจโรคอายุรกรรมทั่วไป` แพทย์ นาย ทดสอบ มานะ **V69102627660 / E69102632483** (ยังไม่เช็คอิน) · ตรวจ: `CreateVisit` คืน VN/EN · รอบแรกพังเพราะ session Super_User หมดอายุ (ไม่มีข้อมูลถูกสร้าง) → รัน setup ใหม่แล้วผ่าน · ข้อมูลจากไฟล์แอป: Label = `[class*=on-warfarin-tag]` ข้อความ "On Warfarin" · API `UpsertOnWarfarinStatus` / `OnWarfarinStatusHistory` · ข้อความ Section จาก `/cortex/locale/th/patient-history.json` (`onWarfarin.*`)
- [x] **P1 — สำรวจหน้าประวัติผู้ป่วย** — เมนูซ้าย `ประวัติทางการแพทย์` (URL `&views=patientHistory`) → Section `On Warfarin` อยู่ใต้ Maternal Status (y 840 vs 690) · มีแค่ checkbox `On Warfarin` + บรรทัดสถานะ (`ยังไม่บันทึก` → หลังบันทึกเป็น `<ผู้แก้ไข> DD/MM/พ.ศ., HH:mm`) + ปุ่ม `ประวัติการเปลี่ยนแปลง` · ไม่มีช่องวันที่ · ไม่มีปุ่มบันทึก (บันทึกทันทีที่ติ๊ก) · Maternal Status / On Warfarin แสดงกับผู้ป่วยชายด้วย · สถานะอ่านจาก query `GetPatientEHR` (`onWarfarin {value, updatedByName, updatedAt}`) · ตรวจ: spec ชั่วคราว STAGE=history / flow
- [x] **P1 — ติ๊ก → Banner** — ติ๊กแล้ว Label `On Warfarin` (ปุ่มสีชมพู `[class*=on-warfarin-tag]`) ขึ้นแถวไอคอนใต้ชื่อทันที · โหลดหน้าใหม่ยังติ๊ก + Label ยังอยู่ · หน้าผู้ป่วยแบบไม่มี Visit ก็มี Label (เป็นปุ่มเหมือนกัน) · คลิก Label จากเมนู ประวัติการรักษา → URL เพิ่ม `views=patientHistory` และ Section อยู่ในจอ · ตรวจ: flow รอบ 14:16 ผ่าน (คลิป + ภาพ 12 ภาพ `clips/SBH-498 dev-x 2026-10-26/run1-flow/`) · ยังไม่ได้เทียบหน้าตากับป้ายตั้งครรภ์/ให้นมบุตรจริง (ผู้ป่วยชาย) — ในโค้ดใช้ class คนละตัว (`on-warfarin-tag` vs `patient-profile-alert-tag`)
- [x] **P1 — เอาติ๊กออก → Banner** — Label หายทันที · โหลดหน้าใหม่ไม่ติ๊ก + ไม่มี Label · บรรทัดสถานะเป็นผู้แก้ไข + เวลาครั้งล่าสุด · ตรวจ: flow รอบเดียวกัน
- [x] **P2 — Audit log** — ปุ่ม `ประวัติการเปลี่ยนแปลง` เปิด drawer ขวา ตาราง สถานะเดิม / สถานะใหม่ / วันที่และเวลา / ผู้แก้ไข ใหม่สุดอยู่บน + เลขหน้า · ค่า: `ยังไม่บันทึก` / `On Warfarin` / `ไม่ได้ใช้ Warfarin` · API `OnWarfarinStatusHistory` 4 รายการตรงกับหน้าจอ (UTC → เวลาไทยถูก) · โหลด 0.4–2.2 วินาที ระหว่างโหลดข้อความ `ยังไม่มีประวัติการเปลี่ยนแปลง` โผล่ใต้วงหมุน (ข้อสังเกต UX — รอบแรกสคริปต์อ่านเร็วไปจึงเข้าใจว่าว่าง) · ประวัติมี 4 รายการเพราะรอบลองสคริปต์ (14:08 ติ๊ก · 14:16 เอาออก (reset) · 14:16 ติ๊ก · 14:18 เอาออก) · ตรวจ: spec ชั่วคราว STAGE=hist (อ่านอย่างเดียว)
- [x] **P2 — ปิด Visit + สรุปผล** — ปิด Visit V69102627660 ที่การเงิน (`closeVisitAtCashier` → closed · ปิดสิทธิ 1) · ลบ `temp_scripts/sbh498/` แล้ว · หลักฐานเก็บที่ `clips/SBH-498 dev-x 2026-10-26/run1-flow/` (video.webm + evidence 12 ภาพ + flow.log) · จดความรู้หน้าจอลง skill `cortex-automate` §9 + §10 · ตรวจ: `ls temp_scripts` ไม่มี sbh498
- [x] **P2 — การ์ด Improvement เรื่องเพศ** (ผู้ใช้สั่ง 26 ต.ค. 2569: "ให้แสดงไปก่อนแต่สร้างการ์ดแจ้ง improvement") — สร้าง **SBH-2953** "Section Maternal Status แสดงกับผู้ป่วยเพศชาย" (เฉพาะ Maternal Status · On Warfarin แสดงทุกเพศ) · SBH Project / UAT#2 OPD EMR CPOE · 🍄 Improvement + SBH UAT D3 - EMR · Medium · Triage · ไม่มี assignee · related SBH-498 · ผู้สร้าง Neranchara Kaewsiri (เช็ค get_user me ก่อนสร้าง) · ตรวจ: response ของ save_issue ตรงทุกช่อง · ลง comment ใน SBH-498 ชี้ไป SBH-2953 แล้ว (ผู้ใช้สั่ง · ผู้เขียน Neranchara Kaewsiri) · ตรวจ get_issue SBH-498 relatedTo มี SBH-2953
- [x] **P1 — สร้าง EXE / Scenario / TC ใน Linear** (ผู้ใช้ยืนยัน 26 ต.ค. 2569 · atomic · QA Module : OPD · Sub-module Patient Banner (ผู้ใช้สร้าง label เอง) · assignee Neranchara) — EXE **SBH-2954** (ใต้ SBH-498) → Scenario **SBH-2955** `TS-SBH-498-HPY` → TC **SBH-2956–2964** (`TC-SBH-498-001`–`009`, Not Run) · draft อยู่ `test-cases/SBH-498-on-warfarin-banner.md` · แก้ ID ที่ Linear แปลงเป็นลิงก์ (ครอบ backtick) + bullet `-` ว่างซ้อน (`* \-`) · ตรวจ: response save_issue ทุกใบ label/parent/status ตรง
- [x] **P1 — รัน TC บน dev-x** — spec ชั่วคราว `temp_scripts/sbh498-run/` · ผู้ป่วย A น.ส. AIทดสอบuf HN 6932108 (V69102627663 / E69102632488) · ผู้ป่วยหญิง B น.ส. AIทดสอบvf HN 6932109 (V69102627664 / E69102632490 · ตั้งครรภ์ = มี + On Warfarin) · **ผ่าน 001–007, 009** · **008 รอผู้ใช้ตัดสิน**: Label On Warfarin อยู่แถวเดียวกับป้ายตั้งครรภ์ ฟอนต์/มุมโค้ง/padding เท่ากัน แต่สีต่าง (ตัวอักษร #C41D7F vs #EE0072 · พื้น #FFF0F6 vs #FFEBF4) มีขอบ 1px #FFADD2 (ป้ายตั้งครรภ์ไม่มี) สูง 21 vs 17 px (เป็นปุ่ม) · รอบแรก TC-009 / 008 พังเพราะ locator ของสคริปต์ (แก้แล้วรันผ่าน) · หลักฐาน `clips/SBH-498 dev-x 2026-10-26/tc-run1..3/` · ยังไม่ได้ลงผลใน Linear / ปิด Visit
- [x] **P1 — ลงผลใน Linear + ปิด Visit** (ผู้ใช้เลือก: TC-008 = Pass + ข้อสังเกต · Actual Result + รูป/คลิป + Passed · ปิด Visit) — ลง `## Actual Result — Pass` + คลิป 1 + ภาพกรอบแดงฝังในการ์ด SBH-2956–2964 สถานะ Passed ครบ 9 ใบ (ทำผ่าน agent 3 ตัว + agent ตรวจซ้ำว่ารูป/คลิปตรงการ์ด) · ปิด Visit V69102627663 / V69102627664 ที่การเงิน (ปิดสิทธิอย่างละ 1) · ลบ `temp_scripts/sbh498-run/` · ไฟล์ upload + เนื้อหา Actual Result อยู่ `clips/SBH-498 dev-x 2026-10-26/upload/` · ยังไม่ได้ปรับสถานะ EXE SBH-2954 / Scenario SBH-2955
- [x] **P1 — กรอบเขียว = ผลที่ได้ (R49)** (ผู้ใช้ทักภาพ TC-002: Label บน Banner ไม่มีกรอบ + กรอบ Expected เป็นแดง) — `helpers/support/evidence.ts` วาด `expected()` สีเขียว `#389e0d` · skill `cortex-automate` เพิ่ม R49 + memory · ตรวจ: typecheck ผ่าน · commit 7117852
- [x] **P1 — รัน 9 TC ใหม่ด้วยกรอบเขียว + แทนที่ผลใน Linear** (ผู้ใช้เลือก: รันใหม่ + แทนที่ + ลบไฟล์แนบเก่า) — spec `temp_scripts/sbh498-run2/` · บันทึกย้อนหลัง 29 ต.ค. 2026 จากหลักฐาน: รันแล้ววันที่ 26 ต.ค. ผู้ป่วยหญิง A HN 6932112 (V69102627669 / E69102632496) · B HN 6932113 (V69102627670 / E69102632497) · ผลอยู่ `clips/SBH-498 dev-x 2026-10-26/green-run1/`, `green-run2/` · ไฟล์ที่อัปโหลด `upload2/` · ตรวจ: อ่าน SBH-2964 แล้วเป็นผลรอบใหม่ (HN 6932112 · กรอบเขียว = ผลที่ได้) · **ยังไม่ยืนยันว่าปิด Visit V69102627669 / 670 แล้ว** — ใน `green-run1/run.log` ขั้น `close` ถูกข้าม (ดู P3 ด้านล่าง)
- ข้อตกลงที่ใช้ตอนเขียน TC (บันทึกไว้): ข้อตกลงที่ต้องใช้ตอนเขียน TC: (1) Label ตรวจเท่าที่การ์ดกำหนด (Checked แสดง / Unchecked ไม่แสดง) ไม่เพิ่ม TC เรื่องติ๊กซ้ำ (2) หน้ามี/ไม่มี Visit นอก scope — ใส่ช่อง หมายเหตุ ของ TC ที่เกี่ยวกับ Label: "การ์ดไม่ได้กำหนดว่า Label ต้องแสดงที่หน้าผู้ป่วยแบบไหน (นอก scope) · ที่เห็นบน dev-x: Label แสดงและคลิกได้ทั้งหน้าที่มี Visit และไม่มี Visit · ควรเป็น: Label แสดงเหมือนกันทุกหน้าที่มี Patient Banner (มี/ไม่มี Visit, OPD/ER/IPD) และคลิกแล้วไป Section On Warfarin ได้ทุกหน้า — ให้ BA ยืนยัน" (3) ข้อความว่างใต้วงหมุนของ drawer ประวัติ — ผู้ใช้ให้ปล่อย ไม่ใส่ใน TC

- [ ] **P3 — เช็คว่า Visit V69102627669 (HN 6932112) และ V69102627670 (HN 6932113) ปิดแล้วหรือยัง** — ถ้ายังเปิดอยู่ ปิดที่การเงิน (`STAGE=close` ใน `temp_scripts/sbh498-run2/tc.spec.ts`) หลังผู้ใช้ยืนยัน
- **สถานะใน Linear (ตรวจกับ Linear 29 ต.ค. 2026)** — SBH-498 = Done on dev-x · EXE SBH-2954 = Passed · Scenario SBH-2955 = Passed · TC SBH-2956–2964 = Passed ครบ 9 ใบ · improvement SBH-2953 = Triage ไม่มี parent

## Fixture ปิด Visit ท้ายเทส (`closeVisits`) — 22 ต.ค. 2569

ข้อตกลง: ทำเป็น fixture ใน `helpers/support/fixtures.ts` เปิดใช้ทีละไฟล์ด้วย `test.use({ closeVisits: true })` · ค่าเริ่ม `false` (spec เดิมไม่เปลี่ยน · R11 / R15 คงเดิม) · จด Visit ER ด้วย `trackOpenedErVisits()` แล้วปิดที่การเงินด้วย `closeVisitAtCashier()` ทั้งตอนผ่านและตอนพัง · ผลลง annotation `หลังเทส` + console · ปิดไม่สำเร็จไม่ทำให้เทส fail · ยังไม่แก้ spec ไหน

- [x] **P1 — fixture `closeVisits` + `openedVisits`** — `helpers/support/fixtures.ts`: option `closeVisits` (ค่าเริ่ม false) · fixture `page` จด Visit ด้วย `trackOpenedErVisits()` ตั้งแต่ก่อนเทสเริ่ม แล้วปิดที่การเงินหลัง afterEach ก่อนหยุดอัดวิดีโอ (ขั้นปิดอยู่ในคลิป) · ขยายเวลาเทส 150 วินาที/ราย · ผลลง annotation `หลังเทส` + console · ปิดไม่ได้ไม่ทำให้เทส fail · `openedVisits` คืน Map เดียวกันให้ spec อ่าน · ตรวจ: typecheck ผ่าน · spec ชั่วคราว `temp_scripts/close-visits/` บน dev-x รอบสุดท้ายผ่าน 3/3 — เทสผ่าน (HN 6932074) และเทสพังโดยตั้งใจ (HN 6932075) ปิด Visit ได้ทั้งคู่ (ปิดสิทธิ 1 รายการก่อน) · API บอร์ด `scope=current_queue` ไม่มี 2 EN นี้ · รอบก่อนแก้ cashier ปิดไม่ได้ (`ErrCoverageMustBeClosed`) เหลือ Visit ค้าง HN 6932071 (เงินสด — ผู้ใช้ให้ทิ้งไว้)
- [x] **P1 — เพิ่มขั้นปิดสิทธิใน `closeVisitAtCashier()`** (ผู้ใช้เลือก 22 ต.ค. 2569) — สำรวจหน้าการเงิน dev-x (อ่านอย่างเดียว + กดปิดสิทธิ HN 6932072): ปุ่ม `ปิดสิทธิ` ในแถวสิทธิ → `POST /cortex-api/coverage-usages/lock` 204 ไม่มี dialog / toast แล้วปุ่มเป็น `เปิดสิทธิ` · เพิ่ม `closeOpenCoverages()` ปิดทุกสิทธิที่ยังเปิดก่อนกดปิด Visit (regex กันชนกับ `เปิดสิทธิ` · ไม่เจอปุ่มใน 15 วินาที = ข้าม รองรับระบบรุ่นเก่า) · `ClosedVisit.coverages` = จำนวนสิทธิที่ปิด · ตรวจ: typecheck ผ่าน · ปิด HN 6932072 (สิทธิปิดไว้แล้ว → coverages 0) และ 6932073 (coverages 1) สำเร็จทั้งคู่ · SBH Prod ยังไม่ได้รันกับฟังก์ชันใหม่
- [x] **P2 — docs** — skill `cortex-automate`: §2 บรรทัด fixtures.ts (option `closeVisits` / `openedVisits`) · §9 การเงิน (ต้องปิดสิทธิก่อนปิด Visit + ปุ่ม `ปิดสิทธิ` / API lock) · §10 log · README: หัวข้อย่อย "ปิด Visit ท้ายเทสอัตโนมัติ" ใต้หัวข้อปิด Visit · ตรวจ: อ่านทวน diff

## ลงทะเบียนผู้ป่วยได้ 2 ช่องทาง (ER / Reception) + แก้ปีเกิด พ.ศ. — 22 ต.ค. 2569

ข้อตกลง: `createPatients` รับ `channel: 'er' | 'reception'` · ไม่มีค่าเริ่ม ต้องเลือกเอง (เสนอ `npm run data:patients:er` / `:reception` แทน `data:patients` — รอยืนยันตอนผู้ใช้สั่งเริ่ม) · Reception สุ่มที่อยู่แบบ d และเก็บลง JSON · JSON เพิ่ม `channel` (a–j = `er`) · ER กรอกปี พ.ศ. + เช็ควันเกิดจาก response (กระทบ spec SBH-1013/1021) · แก้วันเกิด j (HN 6932042) เป็น 05/05/1986 ที่เวชระเบียน

- [x] **P1 — ER: กรอกปีเป็น พ.ศ.** — `helpers/data/test-data.ts` เพิ่ม `toBuddhistDate()` / `toIsoDate()` · `registerNewPatient` พิมพ์ปี พ.ศ. แล้วเช็ค `patient.data.birthDate` จาก response ต้องเท่ากับวันเกิด ค.ศ. (response มี field นี้ — ยืนยันจากรันจริง) · ข้อมูลใน `NewPatient`/JSON ยังเป็น ค.ศ. · ตรวจ: typecheck ผ่าน · รันจริง 1 คนได้ k (HN 6932043, หญิง) กรอก 01/10/2549 → API คืน `2006-10-01` ตรงกับไฟล์
- [x] **P1 — สำรวจหน้า "สร้างผู้ป่วยใหม่" ของ Reception** — `/cortex/reception/create-patient` (iframe `/reception/embedded/create-patient`) ช่องชุดเดียวกับฟอร์มแก้ไข · ช่องบังคับ: ประเภทยืนยันตัวตน (มีค่าเริ่ม), หมายเลขบัตร, เพศ (`male - เพศชาย` / `female - เพศหญิง`), คำนำหน้า, ชื่อ, นามสกุล, วันเกิด พ.ศ., อายุ (เติมเองจากวันเกิด — ยืนยันในฟอร์มแก้ไข), ที่อยู่ 2 ชุด · ไม่ได้กดบันทึก (ผลหลังบันทึกดูตอนรันจริง P2)
- [x] **P1 — `helpers/functions/reception.ts`** — `receptionFrame`, `openReceptionCreatePatient`, `openReceptionEditPatient` (รอข้อมูลเดิมโหลดเสร็จ — ไม่งั้นค่าที่กรอกโดนเขียนทับ), `selectReceptionNamePrefix`, `fillReceptionBirthDate` (พ.ศ.), `fillReceptionPatient`, `fillRandomReceptionAddress`, `saveReceptionPatient` (รอ POST/PATCH `new-demographic-api/patients`), `expectReceptionSearchResult`, `expectSavedBirthDate` · `test-data.ts` เพิ่ม `randomHouseNumber`/`randomMoo` · `createPatients({ channel })` แยก `registerAtEr`/`registerAtReception` และเช็คคำนำหน้า + วันเกิดหลังจดลงไฟล์ (ฝั่ง ER เปลี่ยน assert วันเกิดใน `registerNewPatient` เป็น soft ไม่ให้ผู้ป่วยที่สร้างแล้วหลุดจากไฟล์) · `StoredPatient.channel` + เติม `er` ให้ a–k · `clearMarks` ล้างกรอบหลักฐานทุก frame (กรอบใน iframe ไม่ถูกล้าง) · ตรวจ: typecheck ผ่าน · ฝั่งแก้ไขผ่านจากการแก้ j · ฝั่งสร้างตรวจใน P2
- [x] **P1 — แก้วันเกิด j** — `temp_scripts/fix-j/` (config + spec ชั่วคราว) ใช้ function ของ `reception.ts` · รอบแรก fail: กรอกก่อนฟอร์มเติมข้อมูลเดิมเสร็จ ค่าโดนเขียนทับ ไม่มีการบันทึก → แก้ `openReceptionEditPatient` ให้รอ · รอบสองผ่าน: PATCH คืน `1986-05-05`/นาย · API ยืนยัน `1986-05-05` · ที่อยู่สุ่ม 37 หมู่ 3 ต.บางขัน อ.บางขัน จ.นครศรีธรรมราช · JSON j เพิ่ม address + note
- [x] **P2 — npm script + spec** (ทำพร้อม P1 เพราะ spec ต้องส่ง `channel` ถึงจะ compile ผ่าน) — แทน `data:patients` ด้วย `data:patients:er` / `data:patients:reception` · spec อ่านช่องทางจากชื่อ script หรือ `PATIENT_CHANNEL` · ไม่เลือก = ข้ามพร้อมข้อความบอกวิธีเลือก · ช่องทาง reception เช็คผลด้วยการค้นชื่อที่เวชระเบียน · ตรวจ: typecheck ผ่าน · รันไม่เลือกช่องทาง → 1 skipped
- [x] **P2 — รันจริง** — ER: k (HN 6932043) ผ่านตอนทำ P1 · Reception: ฟอร์มเวชระเบียนเปลี่ยนเป็นแบบใหม่ช่วง ~13:27–13:59 22 ต.ค. (ที่อยู่ช่องเดียว "บ้านเลขที่ / หมู่ / ซอย / ถนน" + ปุ่ม "ค้นหาที่อยู่") ตอนนั้นกดบันทึกแล้วไม่มี request/error/toast เลย แม้เติมช่องที่ไม่บังคับทีละช่อง (ประเภทผู้ให้ข้อมูล, เบอร์มือถือ, ผู้ติดต่อฉุกเฉิน) → ต่อมาหน้ากลับเป็นแบบเดิม และบันทึกผ่านทันทีด้วยช่องบังคับอย่างเดียว → **ไม่มีช่องบังคับที่ซ่อนอยู่** ฟอร์มแบบใหม่น่าจะยังใช้ไม่ได้/กำลัง deploy (ยังไม่ยืนยัน) · `fillRandomReceptionAddress` รองรับทั้ง 2 แบบ (ดูจากหน้าก่อนว่าแบบไหน — แบบใหม่ยังบันทึกไม่ได้) · ได้ l (HN 6932047, จากสคริปต์วินิจฉัย จด JSON เอง createdAt ประมาณ) และ m (HN 6932048, ผ่าน spec จริง) · ทั้งคู่เทียบ API ตรง (วันเกิด/คำนำหน้า/เพศ) + encounters = 0 · ภาพหลักฐานกรอบใน iframe ใช้ได้ · SBH-1013 `@SBH-1709` ผ่าน (สร้าง AUTO + Visit ER ค้างบนบอร์ด 1 ราย ตาม R10/R11)
- [x] **(เพิ่ม) แก้ข้อสรุปเรื่องปุ่มบันทึกเวชระเบียน** — ผู้ใช้กดบันทึกด้วยมือได้ และส่งภาพยืนยันว่าฟอร์มที่ใช้จริงคือที่อยู่แบบแยกช่อง ("กรอกตาม field เลย") · สคริปต์วินิจฉัยเจอว่าหน้าเพิ่งโหลดแสดงแบบช่องเดียวแล้วเปลี่ยนเป็นแบบแยกช่องเอง → ที่บันทึกไม่ได้ก่อนหน้านี้น่าจะเพราะกรอกระหว่างฟอร์มเปลี่ยน (ไม่ใช่ปุ่มเสีย) · ตัดทางแบบช่องเดียว (`pickRandomArea`, `randomPostalPrefix`) · เพิ่ม `waitForReceptionFormSettled()` ใน open create/edit + ก่อนกรอกที่อยู่ · timeout spec 90 วินาทีต่อคน · ได้ n, o (จากสคริปต์วินิจฉัย จด JSON เอง) และ p, q, r (ผ่าน spec — รัน 1 คน + 2 คนต่อกัน) · ตรวจ: typecheck ผ่าน · ทุกคนเทียบ API ตรง + encounters = 0 · แก้ skill §9/R29/§10 และลบหมายเหตุใน README
- [x] **P3 — docs** — skill `cortex-automate`: §2 ผังใหม่ (functions/ · flows/ · steps/ · data/ · support/ + `reception.ts`), §3 คำสั่ง `data:patients:er` / `:reception` + ทางเลี่ยง `--no-deps`, R29 เพิ่มคำตอบ 22 ต.ค., §9 วันเกิด พ.ศ. / ฟอร์มแก้ไขต้องรอข้อมูลเดิม / ฟอร์มสร้างเวชระเบียน / ฟอร์มที่อยู่ 2 แบบ, แก้ path เก่าในกฎ (ไม่แตะประวัติ §10), §10 log · README: ตารางคำสั่ง + หัวข้อ Mock data แยก 2 ช่องทาง · ตรวจ: grep ไม่เหลือ path เก่านอก §10 · commit แยกตาม task แล้ว (ไม่ push)

## SBH-1308 — [Pharmacy] Checkbox เลือกรายการยาในหน้าใบยารอจ่าย: ร่าง TC + เทสบน dev-x — 21 ต.ค. 2569

ข้อตกลง: เทสเฉพาะ AC 1–5 (ไม่เทสสถานะ header ตอนติ๊กบางรายการ / เมนู "…" เดิม / สถานะติ๊กหลัง reload) · ติ๊กไม่ครบ = ปุ่ม "จ่ายยา" disabled ตาม comment dev · `EXE - CT - 2.8.0` · DEV-X · สร้างผู้ป่วยใหม่ + visit OPD "SBH - ห้องตรวจสระบุรี" + สั่งยา 2–3 รายการ ไม่แตะใบยาคนอื่น · สมมติฐาน: user1 + ห้องยา site SBH

- [x] **P1 — ร่าง EXE / Scenario / TC ด้วย skill `linear-testcase-writer`** → `test-cases/SBH-1308-pharmacy-dispense-checkbox.md` (ยังไม่เขียนลง Linear) — เขียนแล้ว: 1 EXE, 2 Scenario (HPY 8 TC: 001–008 · UHP 3 TC: 009–011), 11 TC atomic ทั้งหมด Required · ตาราง AC→TC + Requirement gap · ค่าที่ยังไม่รู้ (ขั้นตอนสั่งยา, ชื่อเมนูห้องยา, สถานะหลังจ่าย) ใส่ `[ยังไม่ทราบ]` · ตรวจสอบ: Final consistency check ของสกิล (ชื่อ/tag/ID plain text/ลำดับ 001–011/ทุก AC มี TC) · ไม่พบ label `QA Module: Pharmacy` ใน Linear → รอ QA ระบุ · รอ user review
- [x] **P1 — สำรวจ dev-x เพื่อเติมค่าที่ยังไม่รู้ใน TC (user สั่ง "เริ่มได้")** — ต้องเปิด VPN ก่อน (dev-x = 10.250.0.7) + user ล็อกอิน user1 เอง (permission บล็อกการกรอกรหัสจาก `.env`) · สร้าง HN 6932027 / VN V69102127519 · สั่งยา med0000005–7 ผ่าน "คำสั่งการรักษา" (ต้องมี Route) · ใบยาไปขึ้น "ห้องยาชั้น 1" (ลองครบ 7 ห้อง) · พาผ่าน สร้างใบยา → จัดยาแล้ว → ยืนยันรอจ่าย → ใบรอจ่าย · คลิก header แล้วกด "จ่ายยา" 1 ใบ (01020) เพื่อดูสถานะหลังจ่าย = "จ่ายยาแล้ว" · เจอ "เกิดข้อผิดพลาดในระบบ" จาก `queues/7458/complete` 404 หลังจ่ายสำเร็จ (รอ QA ตัดสิน) · อัปเดตไฟล์ TC: วิธีเตรียมข้อมูล 7 ขั้น, Step/Expected TC-001/005–010, gap, section "ผลสำรวจแอปจริง" · ตรวจสอบ: ภาพ 23 ไฟล์ + คลิป 2 ไฟล์ใน `.playwright-mcp/SBH-1308/explore/`, grep เหลือ `[ยังไม่ทราบ]` แค่ label QA Module
- [x] **P1 — เทส AC 1–5 บน dev-x (user approve TC 22 ต.ค. 2569)** — เสร็จ: Passed 8 · Failed 3 (005, 006, 008) — ข้อตกลง: หลังจ่ายยาถ้ายังขึ้น "เกิดข้อผิดพลาดในระบบ" → TC ที่จ่ายจริง (005, 006, 008) = **Failed** · user จะ retest manual เอง · **ยังไม่สร้าง/ร่างการ์ด bug จนกว่า user สั่ง** · ใบยา 3 ใบ (ปรับจาก 4 เพราะยาที่ส่งแล้วค้างในรายการ สั่งซ้ำอาจติดเตือนยาซ้ำ): ใบ A ใช้ TC ที่ไม่จ่าย แล้วปิดท้าย TC-008 · ใบ B = TC-005 · ใบ C = TC-006 · ภาพกรอบแดง + วิดีโอ → ใส่ Actual Result
  - [x] เตรียมใบ A — visit ใหม่ V69102227525 / EN E69102232272 (HN 6932027 เดิม) · สั่งยา med0000005–7 · พาผ่านห้องยาชั้น 1 ถึง "ใบรอจ่าย" = ใบยา 691022-01002 คิว M001 · สคริปต์ `temp_scripts/sbh1308/01–03` · ตรวจสอบ: toast "ส่งคำสั่งสำเร็จ" / "ยืนยันการตรวจสอบสำเร็จ" / "จัดยาเรียบร้อยแล้ว" / "ยืนยันสถานะใบยาสำเร็จ" + เปิดใบยาเห็นสถานะ "ใบรอจ่าย"
  - [x] รัน TC-001–004, 009–011, 007 บนใบ A (`04-run-nondispense-tcs.js`) — ผลตรง Expected ทุกข้อ (Passed 8) · อ่านสถานะจาก `aria-pressed` + สีไอคอน (เขียว rgb(19,143,81) / เทา rgba(0,0,0,0.25)) + `isEnabled` ของปุ่ม · ปุ่มที่ disabled ใช้ force click แล้วไม่มี dialog/toast · ข้อสังเกตนอก scope: header เป็น indeterminate ตอนเลือกบางรายการ, ออกจากหน้าแล้วกลับมาสถานะติ๊กหายเป็นเทาหมด · ตรวจสอบ: เปิดดูภาพ tc001-after / tc010-after กรอบถูกจุด · หลักฐาน `.playwright-mcp/SBH-1308/run/` + คลิป `01-tc-nondispense.webm`
  - [x] รัน TC-008 (ใบ A) / TC-005 (ใบ B 691022-01003) / TC-006 (ใบ C 691022-01004) — ใบ B/C ต้องเปิด visit ใหม่ (V69102227526, V69102227528) เพราะสั่งยาซ้ำ visit เดิมขึ้น Drug Alert "Drug Duplication" (ไม่ได้ override — กด "ตรวจสอบ Order" ไม่ส่ง) · ส่งคำสั่งใน visit ใหม่ขึ้น "พบยาที่ผู้ป่วยยังใช้ไม่หมด" → กด "ยืนยันสั่งต่อ" (ผู้ป่วยทดสอบเอง) · ทั้ง 3 TC: ปุ่มกดได้ → 2 dialog → "จ่ายยาสำเร็จ" + "เกิดข้อผิดพลาดในระบบ" (`queues/7466|7468|7470/complete` 404) → ย้ายแท็บ "จ่ายยาแล้ว" สถานะ "จ่ายยาแล้ว" → **Failed 3** ตามข้อตกลง · TC-005 สคริปต์ timeout ขั้นอ่านสถานะ → อ่านซ้ำหลัง reload ได้ "จ่ายยาแล้ว" (เพิ่ม timeout ใน template แล้ว) · ตรวจสอบ: เปิดดูภาพ tc005-before / tc005-after-toast · คลิป 02/04/06
  - [x] ใส่ Actual Result ครบ 11 TC + สรุปผล (Passed 8 · Failed 3) ที่หัวไฟล์ + คอลัมน์ผลในตาราง AC→TC · ตรวจสอบ: python แทนครบ 11 ช่อง, อ่านทวน Actual ของ TC-005
- [x] **P1 — ระบุ label QA Module / Sub-module** — user ตอบ "Dispense" (22 ต.ค. 2569) → ใช้ `QA Module : Pharmacy` + `QA Sub-module / Feature : Dispense` ที่มีอยู่แล้วใน Linear (ไม่ต้องสร้างใหม่) · แก้บรรทัด label ในไฟล์ TC · ตรวจสอบ: list_issue_labels เจอทั้ง 2 ตัว อยู่ใต้ group QA Module / QA Sub-module / Feature
- [x] **P2 — สร้าง EXE → Scenario → TC ใน Linear (user สั่ง 22 ต.ค. 2569)** ใต้ SBH-1308 · ยังไม่สร้าง bug · ข้อตกลง: label การ์ดแม่ **ยกเว้น `🐷 VERSION 2.8.0` (ถูก retire — user เลือกไม่ใส่ label version)** + `QA Module : Pharmacy` + `QA Sub-module / Feature : Dispense` · EXE + `QA Run : Cycle Test` · Scenario/TC + `QA Case : Happy|Unhappy` · TC + `QA Type : Functional` + `QA : Manual` (แบบ SBH-2457) · EXE/Scenario = Testing (แบบ SBH-2818/2819) · TC = Passed/Failed ตามผลรัน · TC/Scenario ID เป็น `code` · ภาพ + วิดีโอฝังในหัวข้อ "หลักฐาน"
  - [x] สร้าง EXE + Scenario HPY / UHP — EXE SBH-2871 (ใต้ SBH-1308) · TS-HPY SBH-2872 · TS-UHP SBH-2873 · ทั้งหมด Testing · ตรวจสอบ: response มี parent/label/status ถูก
  - [x] สร้าง TC 11 ใบ — TC-001..008 = SBH-2874..2881 (ใต้ SBH-2872) · TC-009..011 = SBH-2882..2884 (ใต้ SBH-2873) · Passed 8 / Failed 3 (2878, 2879, 2881) · priority ตามไฟล์ · ตรวจสอบ: response ทุกใบ status/priority/parent/label 7 ตัวถูก
  - [x] อัปโหลดภาพ/วิดีโอแล้วฝังในหัวข้อ "หลักฐาน" ของแต่ละ TC — เสร็จ 22 ต.ค. 2569 · Linear MCP กลับมาแล้ว (get_workspace = cortexcloud) · อัปโหลดครบ 40/40 ไฟล์ (รอบนี้ 29 ไฟล์ HTTP 200 ทุกไฟล์ ผ่าน `temp_scripts/sbh1308/up.sh`) · ฝังใน SBH-2875–2884 ด้วย `save_issue` แบบ patch append (ไม่แตะเนื้อหาเดิม) · caption ทุกภาพเขียนจาก Actual Result ในไฟล์ TC · ใบที่ไม่จ่ายยาใช้คลิปรวม `01-tc-nondispense.webm` · ไม่ได้ผูกเข้า Resources ตามแบบ SBH-2874 · ตรวจสอบ: ลองใบ SBH-2875 ก่อน เห็น markdown image แปลงเป็น linear-image แล้วค่อยทำที่เหลือ
  - [x] อ่านกลับตรวจทุกใบ — response หลัง save ของทั้ง 10 ใบมี linear-image ครบตามจำนวน (2/2/2/6/6/4/6/2/2/2) + ลิงก์วิดีโอ · status (Passed 8 / Failed 3) และ label ไม่เปลี่ยน · แก้บรรทัดสถานะไฟล์ TC ให้ตรง (ลบข้อความค้าง "ยังไม่สร้างการ์ด / ยังไม่ได้รัน")
  - [x] บันทึกเลขการ์ดลงไฟล์ TC — บรรทัด `- Linear: SBH-xxxx` ใต้หัวข้อ EXE / Scenario / TC ครบ 14 หัวข้อ + สถานะไฟล์บอกว่าหลักฐานยังไม่ครบ · ตรวจสอบ: script นับ heading ที่ติดเลขได้ 14
- [x] **P2 — สร้างการ์ด bug จาก TC-005/006/008 (user ตกลง 22 ต.ค. 2569)** · ข้อตกลง: รวมเป็น 1 ใบ · sub-issue ของ SBH-1308 · Severity Medium · skill `qa-bug-writer` + template QA Bug · label การ์ดแม่ (ยกเว้น version) + `QA : Bug` แบบ SBH-2812 · user retest manual แล้วยังพบ · bug = หลังจ่ายยาสำเร็จ มุมขวาบนขึ้น "จ่ายยาสำเร็จ" พร้อมข้อความแดง "เกิดข้อผิดพลาดในระบบ" (ไม่ใช่ dialog) · สถานะตามแบบ SBH-1123
  - [x] เขียนเนื้อหาการ์ด bug ตาม qa-bug-writer — ภาพ ①–⑦ (flow TC-005 + toast ของ TC-006/008) + วิดีโอ 3 คลิป ใช้ asset URL เดิม · รายละเอียดสำหรับ dev เขียน 204 dispense / 404 queues complete เป็นคำถามให้ dev ยืนยัน · ตรวจสอบ: เปิดดูภาพ tc005-after-toast ยืนยันว่าเป็นกล่องแจ้งเตือนมุมขวาบน ไม่ใช่ dialog
  - [x] สร้างการ์ด **SBH-2885** — get_issue อ่านกลับ: parent SBH-1308 · Medium · Waiting for Fixing Bugs · label QA : Bug / For OPD Biz Sim - SBH / 🍄 Improvement · response มี linear-image 7 ภาพ · หมายเหตุ: createdBy แสดงเป็น "Suchat Chancherngsilapakul" (บัญชีที่ Linear connector ใช้หลังเปลี่ยนบัญชี) ไม่ใช่บัญชี user
  - [x] ใส่ลิงก์ bug ในหมายเหตุ SBH-2878/2879/2881 (patch แทน "ยังไม่สร้างการ์ด bug (รอ QA retest manual)") + ไฟล์ TC: บรรทัดสรุปผล + บรรทัด `- Linear:` ของ TC-005/006/008
  - [x] ปรับสถานะ: SBH-1308 → Waiting for Fixing Bugs (response ยืนยัน) · SBH-2885 สร้างเป็น Waiting for Fixing Bugs · EXE SBH-2871 + Scenario SBH-2872/2873 คง Testing (รอ retest bug ผ่านค่อยย้ายเป็น Done on dev-x ตามแบบ SBH-2802)

- **สถานะใน Linear (ตรวจกับ Linear 29 ต.ค. 2026)** — SBH-1308 = **Done on dev-x** (เปลี่ยนจาก Waiting for Fixing Bugs ที่บันทึกไว้ — มีคนปรับภายหลัง) · EXE SBH-2871 + Scenario SBH-2872/2873 = Testing · TC Passed 8 · Failed 3 (SBH-2878, 2879, 2881) ตรงกับที่บันทึก · bug SBH-2885 = Waiting for Fixing Bugs (sub-issue ของ SBH-1308)

## Refactor รอบ 2 — แยกไฟล์ที่ไม่ใช่ page action ออกจาก `helpers/functions/` — 20 ต.ค. 2569

ข้อตกลง: `functions/` เหลือเฉพาะ Layer 1 page action (`er.ts`, `er-triage.ts`) · เพิ่ม `helpers/data/` (`test-data.ts`, `patient-store.ts`) + `helpers/support/` (`fixtures.ts`, `evidence.ts`) · ยังไม่แยก `er.ts` · ย้ายไฟล์ + แก้ import เท่านั้น ไม่แก้ logic

- [x] **P1 — `git mv` 4 ไฟล์** — ย้าย `test-data.ts`, `patient-store.ts` ไป `helpers/data/` และ `fixtures.ts`, `evidence.ts` ไป `helpers/support/` · แก้ import ใน `er.ts`, `er.flows.ts`, `patient.flows.ts`, spec SBH-1013/SBH-1021/create-patients และ comment 2 จุดใน `playwright.config.ts` · `PATIENTS_FILE` ไม่ต้องแก้ เพราะโฟลเดอร์ใหม่ลึกเท่าเดิม (`helpers/<x>/` → `../../test-data`) · ตรวจ: typecheck ผ่าน · grep ไม่เหลือ path เก่า · `playwright test --list` โหลดได้ 4 เทส ใน 3 ไฟล์
- [x] **P2 — ยืนยันว่าไม่พัง** — `--list` โหลดได้ 4 เทส · รอบแรก fail เพราะ session Super_User หมดอายุ (ไฟล์ `.auth` จาก 20 ต.ค. และ `--no-deps` ข้ามขั้นล็อกอิน) → ล็อกอินเฉพาะ Super_User ด้วย `--project=setup -g "Super_User"` แล้วรันซ้ำผ่าน: ได้ j (HN 6932042) ต่อท้าย `test-data/patients.json` ที่ path เดิม → refactor ไม่ทำอะไรพัง
- [x] **(ย้ายไปทำใน section "ลงทะเบียน 2 ช่องทาง" ด้านบน — เสร็จแล้ว: `registerNewPatient` กรอก พ.ศ. + แก้วันเกิด j) — (เจอตอนตรวจ P2) ช่องวันเกิดในฟอร์มลงทะเบียน ER ตีความปีเป็น พ.ศ. แล้ว** — j กรอก `05/05/1986` แต่ระบบบันทึก `1443-05-05` (1986 − 543) · ปฏิทินของช่องแสดงปี พ.ศ. (หัวปฏิทิน "ต.ค.2569") · a–i ที่สร้าง 20 ต.ค. บันทึก ค.ศ. ถูก → พฤติกรรมน่าจะเปลี่ยนหลัง 20 ต.ค. (ยังไม่ยืนยันว่าเป็น deploy ใหม่หรือบั๊ก) · กระทบ `newTestPatient()` ของ spec SBH-1013/1021 ด้วย (`15/01/1990`) · j มีบันทึกเฉพาะในไฟล์ที่ยังไม่ commit · ผู้ใช้เลือก: กรอกเป็น พ.ศ. + เช็คกับ response · แก้ j ในเวชระเบียน
- [x] **P3 — อัปเดต skill `cortex-automate` §2 + README** — ทำรวมกับ P3 ของ section "ลงทะเบียน 2 ช่องทาง" (ผังโครงสร้างใหม่ + path ใน README `helpers/data/patient-store.ts`)

## สร้างผู้ป่วยใหม่บน dev-x + เก็บเป็น mock data (`test-data/patients.json`) — 20 ต.ค. 2569

ข้อตกลง: ลงทะเบียนที่หน้าคัดกรอง ER (5 ช่องบังคับ) แล้วกด `ยกเลิก` ที่ modal เปิด Visit → มี HN ไม่มี Visit (แบบ R24) · เรียกเป็น function เลือกจำนวนได้ (1 หรือหลายคน) · ชื่อ `AIทดสอบ<seq>f` / นามสกุล `AIทดสอบ<seq>l` (seq = a…z → aa, ab … นับต่อจากตัวสุดท้ายใน patients.json) · เพศสุ่ม · อายุสุ่ม 18–80 ปี (ปรับ min/max ได้) · เลขบัตรสุ่ม checksum ถูก (R8) · ทิ้งผู้ป่วยไว้บน dev-x ได้ (R11)

- [x] **P1 — ต่อยอด `helpers/functions/test-data.ts`** — เพิ่ม `AiTestPatient`, `AI_TEST_PREFIX`, `nextSeq()` (ลำดับแบบคอลัมน์ Excel), `randomGender()`, `randomBirthDate(minAge, maxAge)` (คืน birthDate + age ณ วันนี้เวลาไทย), `aiTestPatient(seq, { minAge, maxAge })` · `newTestPatient()` เดิมไม่แตะ · ตรวจสอบ: typecheck ผ่าน · สคริปต์ scratchpad: a→b, z→aa, az→ba, zz→aaa · สุ่มอายุ 5,000 ครั้งคำนวณอายุจากวันเกิดตรงกับ age ทุกครั้ง ช่วง 18–80
- [x] **P1 — store `helpers/functions/patient-store.ts`** — `StoredPatient` (AiTestPatient + hn, env, createdAt), `PATIENTS_FILE` (`test-data/patients.json` อิง `__dirname` แบบเดียวกับ playwright.config), `readPatients()`, `lastSeq()`, `appendPatient()` (เขียน .tmp แล้ว rename · กัน seq/HN ซ้ำ) · ตรวจสอบ: typecheck ผ่าน · ทดสอบสำเนาใน scratchpad: ไฟล์ว่าง → lastSeq undefined, ต่อท้าย 3 คนได้ a/b/c, seq ซ้ำโยน error, ไม่มีไฟล์ .tmp ค้าง (path จริงตรวจตอนรันผ่าน Playwright ใน task รันจริง)
- [x] **P1 — flow `helpers/flows/patient.flows.ts`** — `createPatients(page, { count, minAge, maxAge, onCreated })`: ER Dashboard → คัดกรอง → วนลงทะเบียนด้วย `registerNewPatient()` → กด `ยกเลิก` ที่ modal (er-flow.md ยืนยันว่าไม่เกิด Visit) → ใช้ `trackOpenedErVisits` ดักว่าไม่มี `POST /er/visits` → `appendPatient()` ทีละคน · seq อ่านจากไฟล์ทุกคน · ตรวจสอบ: typecheck ผ่าน (พฤติกรรมบนจอตรวจใน task รันจริง)
- [x] **P2 — spec ตัวเรียก + npm script** — `tests/data/create-patients.spec.ts` (tag `@data`): env `PATIENT_COUNT` (1) · `PATIENT_MIN_AGE` / `PATIENT_MAX_AGE` (18/80) · ข้ามเองถ้าไม่ได้รันผ่าน `npm run data:patients` และไม่ได้ตั้ง `PATIENT_COUNT` · หลังสร้าง checkStep ค้นชื่อแต่ละคนต้องเจอ HN + กรอบ Expected · แนบ JSON รอบนี้ · เพิ่ม script `data:patients` · ตรวจสอบ: typecheck ผ่าน · `npx playwright test tests/data` เฉยๆ → 1 skipped · หมายเหตุ: รันพร้อม setup แล้ว Doctor/Nurse ล็อกอิน timeout (มาจาก `ROLES_IN_USE` ใน `utils/env.ts` ที่ผู้ใช้แก้ค้างไว้ ไม่ได้แตะ) → รอบตรวจใช้ `--project=chrome --no-deps`
- [x] **P1 — (เจอระหว่างรันจริง) แก้คำนำหน้าค้างเมื่อลงทะเบียนหลายคนในฟอร์มเดิม** — รัน 3 คนแรก: d (ชาย) ได้ น.ส. ค้างจาก c (หญิง) · เพศ/วันเกิดถูกทุกคน · แก้ตามที่ผู้ใช้เลือก: เปิดหน้าคัดกรองใหม่ทุกคน + เก็บ `namePrefix` จาก response + fail ถ้าไม่ตรง → รอบถัดมาเจอเพิ่ม: ฟอร์มใหม่บางครั้ง**ไม่เติมคำนำหน้าเลย** (ช่องบังคับว่าง กดลงทะเบียนไม่ส่ง) → ผู้ใช้เลือก ให้สคริปต์เลือกเอง ชาย=นาย / หญิง=น.ส. (`NewPatient.namePrefix` ไม่บังคับ, `PREFIX_BY_GENDER`, `registerNewPatient` เลือกหลังเพศ + คืน `namePrefix` จาก response — spec เดิมไม่กระทบ) · `goto` ซ้ำค้างเกิน 20 วินาที 1 ครั้ง → คนที่ 2+ กลับผ่านเมนู (`openErDashboardFromMenu`) · ตรวจสอบ: typecheck ผ่าน · รัน 3 คน (g ชาย, h ชาย, i หญิง) ผ่าน 29.7 วินาที · เทียบกับ `/new-demographic-api/patients` ตรงทุกคน · ยังไม่ได้ลองลำดับ หญิง→ชาย ในรอบเดียวกันหลังแก้ (มี assert คำนำหน้ากันไว้แล้ว)
- [x] **P1 — แก้คำนำหน้า d (HN 6931982) ในแอปเป็น นาย** (ผู้ใช้สั่ง "ควรแก้ต้องให้ตรง") — หน้าแก้: เวชระเบียน → ค้น HN → แก้ไขข้อมูลผู้ป่วย (ฟอร์มอยู่ใน iframe `/reception/embedded/...`) · ลองแก้แค่คำนำหน้าก่อน → บันทึกไม่ผ่าน ติดที่อยู่บังคับ (ทะเบียนบ้าน + ปัจจุบัน: บ้านเลขที่/หมู่/จังหวัด/อำเภอ/ตำบล) → ผู้ใช้สั่ง "สุ่มไปเลย" → `temp_scripts/fix-patient-d-prefix.mjs` เลือก 003 - นาย + สุ่มที่อยู่ (91 หมู่ 12 ต.ท่าไม้ อ.กระทุ่มแบน จ.สมุทรสาคร) + ปุ่ม "บ้านเดียวกัน" · กับดัก: ช่อง `หมู่` ต้อง exact (ไม่งั้นจับ "ชื่อหมู่บ้าน") · dropdown จังหวัดบางครั้งไม่ขึ้นรายการ ต้องคลิกซ้ำ · `StoredPatient` เพิ่ม `address?`/`note?` · ตรวจสอบ: `PATCH /new-demographic-api/patients/6931982` → 200 · API คืน นาย/male · หน้าข้อมูลผู้ป่วยแสดง "นาย AIทดสอบdf" + ที่อยู่ (ภาพ `temp_scripts/patient-edit/31-after-save.png`) · patients.json อัปเดต d แล้ว
- [x] **P2 — รันจริง 1 คน แล้ว 3 คน** — สร้างแล้ว 9 คน a–i (HN 6931978, 6931980–6931982, 6931984–6931988) บน dev-x · `patients.json` เติม `namePrefix` ของ a–d ย้อนหลังจากข้อมูลจริง · ตรวจสอบ: ภาพค้นชื่อเจอ HN (กรอบ Expected) · ทุกคน `generated-emr-api/encounters` = 0 (ไม่มี Visit) · เพศ/วันเกิด/ชื่อ/คำนำหน้าใน JSON ตรงกับระบบ (d ตรงกับของจริงที่ยังผิด รอ task แก้ d) · สคริปต์ตรวจแบบอ่านอย่างเดียว `temp_scripts/inspect-ai-patients.mjs`, `inspect-ai-encounters.mjs` · รอบที่สร้างไม่สำเร็จไม่ทิ้งผู้ป่วยค้าง (ลงทะเบียนไม่ถูกส่ง)
- [x] **P3 — อัปเดต README + skill `cortex-automate`** — README: แถว `npm run data:patients` + หัวข้อ "Mock data ผู้ป่วย" (กติกาชื่อ/เพศ/อายุ, env, วิธีใช้ในโค้ด) · SKILL.md: §2 ผังไฟล์ใหม่, §3 คำสั่ง, §7 R29 (คำตอบผู้ใช้), §9 "ลงทะเบียน / แก้ข้อมูลผู้ป่วย" (คำนำหน้าค้าง/ไม่เติม, iframe เวชระเบียน, ที่อยู่บังคับ, กับดัก หมู่/cmdk), §10 log · er-flow.md §6 แถวผู้ป่วย a–i · commit แยกทีละ task แล้ว (ไม่ push) · ตรวจสอบ: typecheck ผ่าน, อ่าน diff ทุกไฟล์ · ค้าง: `utils/env.ts` ของผู้ใช้ (ROLES_IN_USE มี Doctor/Nurse) ทำให้ setup ล็อกอิน 2 role นี้ timeout — `npm run data:patients` แบบปกติจะติด dependency setup จนกว่าจะแก้ (ระหว่างนี้ใช้ `npx playwright test tests/data --project=chrome --no-deps` + `PATIENT_COUNT`)

## SBH-2457 — Form OPD note / Pre-assessment หลัง Restructure EHRbase: ร่าง Test Case + helper BMI/BSA — 20 ต.ค. 2569

ข้อตกลง: ยึดตาม AC 1–16 · Fall risk = ต้องไม่มีใน Pre-assessment (AC 14) · Body chart = ใช้งานได้เหมือนเดิม ไม่ตรวจ default collapsed (AC 6) · Physical exam = ตรวจแค่ AC 5 ไม่ตรวจขนาดช่อง · Family history general = TC optional (ไม่มี AC) · Underlying disease = ไม่เขียน TC ใน 2457 แค่อ้างอิงว่าต้องเหมือน SBH-2413 · SBH-2413 ยังไม่เทสรอบนี้ · BMI/BSA = เทียบระบบเดิม ถ้าไม่มีข้อมูลให้ย้อนหาสูตรจากหน้าจอจริงแล้วทำ helper ที่ `helpers/functions/`

- [x] **P1 — ร่าง TC ด้วย skill `linear-testcase-writer`** → `test-cases/SBH-2457-opd-note-pre-assessment.md` (ยังไม่เขียนลง Linear) — เขียนแล้ว: 1 EXE (`EXE - CT - 2.9.0`, DEV-X), 1 Scenario HPY, 18 TC flow-style (17 Required + TC-016 Family history Optional), AC 16 แยก Collapse/Expand เป็น TC-017/018, Underlying disease อ้างอิง SBH-2413 ไม่มี TC, ค่าที่ยังไม่รู้ใส่ "รอยืนยัน" + ตาราง AC→TC + Requirement gap · ตรวจสอบ: Final consistency check ของสกิล (ชื่อ/tag/ID plain text/ลำดับ 001–018/ทุก AC มี TC) · รอ user review (GATE 1) · **อัปเดตจากภาพหน้าจอของ user**: role = user1 (Super_User), Pre-assessment = tab OPD > "ฟอร์มคัดกรอง", OPD Note ใหม่ใช้ปุ่ม "สร้าง", CC suggestion = ปุ่ม "ปวดหัว", Pain score = ปุ่ม 0–10 · เพิ่ม TC-019/020 (BMI/BSA + Pain score ในฟอร์มคัดกรอง ตามที่ user ให้เทสทั้งสองที่) → รวม 20 TC · gap ใหม่: "การมาโรงพยาบาล" = AC 10 ไหมยังไม่ชัด, ภาพยังเห็น Note to Nurse ใน OPD Note
- [x] **P1 — สำรวจแอปจริงก่อนเขียน TC ให้เสร็จ (Playwright MCP, user1)** (ติ๊กย้อนหลัง 29 ต.ค. 2026 — งานย่อยด้านล่างเสร็จครบ และ TC ถูกสร้างใน Linear แล้วตาม P2) — ข้อตกลง: สร้างผู้ป่วย AUTO + visit OPD ใหม่เอง · Setting form เปลี่ยนได้ (user บอกว่าผูก 1:1 กับ visit ไม่กระทบคนอื่น — ถ้าเจอว่าเป็นค่ากลางให้หยุดถาม) · หลักฐานภาพ + วิดีโอ + วงแดง R23 เก็บที่ `.playwright-mcp/SBH-2457/explore/` · ผลใช้เติม "รอยืนยัน" ใน TC ไม่ใช่สรุป Pass/Fail
  - [x] สร้างผู้ป่วย AUTO + เปิด visit OPD — HN 6931979 (หญิง) ลงทะเบียนผ่าน ER แล้วยกเลิก modal (R24) → เวชระเบียน "Visit ใหม่" Walk-in MED → OPD เช็คอิน · VN V69102027456 / EN E69102032174 · ตรวจสอบ: เห็นแถวในรายการผู้ป่วยนอกสถานะเช็คอิน + เปิดหน้า OPD ได้
  - [x] OPD Note — สร้าง 201 + reload: CC/PI/PE/Dx อยู่ · Body Chart โหมดดูขึ้น "-" แต่โหมดแก้ไขเห็นภาพ · ไฟล์แนบหาย 2 รอบ · ไม่มี Body metrics / Vital / Pain / Onset date / PE free text · ยังมี Note to Nurse · template `tmh_general_opd_note_v1` · ตรวจสอบ: reload + เปิดโหมดแก้ไข
  - [x] ฟอร์มคัดกรอง — สร้าง 201 + reload: การมาโรงพยาบาล/BMI/BSA/Pain/ผ่าตัด/ครอบครัว/บุหรี่/สุรา อยู่ครบ · ไม่พบ ประวัติแพ้ / คัดกรองเพศหญิง (มีแค่ LMP) / เอกสารแนบ / Fall risk · บังคับ CC+PI · template `nuh_general_opd_pre_assessment_v2` · ตรวจสอบ: reload แล้วดูค่าทีละ section + หัวจอผู้ป่วย
  - [x] BMI/BSA — 7 ชุด: BSA = Mosteller ปัด 2 ตำแหน่ง, BMI ปัด 2 ตำแหน่ง ถูกเมื่อออกจากช่องด้วยคลิก · ออกด้วย Tab ค่าค้างตามค่าก่อนหน้า (รอ dev ยืนยัน) · ตรวจสอบ: คำนวณมือเทียบทุกชุด
  - [x] Setting form — หน้า preset ในการ์ดเป็นค่ากลาง มีแค่ "จำเป็น"/"ซ่อน" ไม่พบ Expand/Collapse · "เพิ่มฟอร์ม" ก็ไม่มี · **ไม่ได้แก้ค่าใด ๆ** (เป็นค่ากลาง ไม่ใช่ต่อ visit ตามที่ตกลงไว้ให้หยุดถาม)
  - [x] ย้ายไปคลินิก SBH (user สั่ง) — เพิ่ม encounter "SBH - ห้องตรวจสระบุรี" ใน VN เดิม → ลงตาราง นาย ทดสอบ มานะ 15:00–16:00 → เช็คอิน · EN E69102032186 · template `sbh_general_opd_note_v2` / `sbh_general_opd_pre_assessment_v2` ตรง AC มากกว่า (มี PE rich text, เอกสารแนบ, คัดกรองเพศหญิง, ประวัติแพ้, การมาถึงและความต้องการช่วยเหลือ) · ยังไม่ตรง: ไม่มี Onset date, ยังมี Note to Nurse, ยังมี Fall risk · ตรวจสอบ: reload หน้าแก้ไข visit + รายการผู้ป่วยนอก (ไม่เชื่อ toast ที่ขัดกัน) · ยังไม่ได้กรอก/บันทึก/reload ในฟอร์ม SBH
  - [x] กรอก + บันทึก + reload บนฟอร์ม SBH (user สั่ง "ลองกรอก", ยืนยัน site SBH = ห้องตรวจสระบุรี) — OPD Note: Pain/BMI/BSA/PE rich text/Body chart/Dx อยู่ · CC/PI ของ OPD Note ว่างหลัง reload แล้วไปแสดงค่าจากฟอร์มคัดกรองแทน · ไฟล์แนบหาย (PNG ได้ 422) · ฟอร์มคัดกรอง: ทุก section อยู่ครบรวม Fall risk = สูง ยกเว้นไฟล์แนบหาย · BSA = Mosteller, Tab คำนวณได้ · ตรวจสอบ: reload แล้วอ่านค่าทุก input ใน shadow DOM + ภาพวงแดงก่อน/หลัง · Setting form (AC 16) ยังหาหน้าไม่เจอ รอ user บอกที่อยู่
  - [x] ร่างการ์ด bug 3 ใบ (user สั่ง "ไม่มีตาม AC ตีเป็น bug" + เลือกร่าง .md ก่อน) → `test-cases/SBH-2457-bug-drafts.md`: ①ไฟล์แนบหายหลัง reload (OPD Note + ฟอร์มคัดกรอง) ②Diagnosis ไม่มี Onset date ③OPD Note ยังมี Note to Nurse · ใช้ skill qa-bug-writer · ตรวจสอบ: ชื่อภาพ/คลิปที่อ้างมีอยู่จริงในโฟลเดอร์ explore · ยังไม่สร้างใน Linear รอ user review · CC/PI และ AC 16 ยังไม่รวม (รอทดสอบ/รอยืนยัน)
- [x] **P1 — แก้ TC draft ทั้งชุดให้อิงฟอร์ม SBH (ห้องตรวจสระบุรี)** — เขียนใหม่ทั้งส่วนหัว (ข้อตกลง QA + วิธีเตรียมข้อมูล 4 ขั้น), EXE, Scenario และ TC 21 ข้อ (เพิ่ม TC-021 prefill/ไม่ sync กลับ) · test data จริงจากรอบสำรวจ · Actual Result Passed 13 / Failed 7 (ลิงก์ SBH-2812..2817) / Not Run 1 (TC-018) · ตาราง AC→TC มีคอลัมน์ผล · Requirement gap อัปเดต · บันทึกสำรวจเดิมย้ายเป็นหัวข้อประวัติ · ตรวจสอบ: ไฟล์หลักฐานที่อ้างมีครบ, นับ TC = 21 · รอ user review
- [x] **P1 — สร้าง label "QA Sub-module / Feature : OPD Note & Pre-assessment"** — สร้างใน Linear (group "QA Sub-module / Feature", สี #ff7900) id b8520624-6c4d-4014-9ab6-0a29026c07d4 · ตรวจสอบ: ใช้ติดการ์ด EXE/Scenario/TC ได้ และ response แสดง label นี้ครบทุกใบ
- [x] **P2 — สร้าง EXE → Scenario → 21 TC ใน Linear** — EXE SBH-2818 (ใต้ SBH-2457, Ready for Testing, + QA Run : Cycle Test) → Scenario SBH-2819 (+ QA Case : Happy) → TC SBH-2820 ถึง SBH-2840 (TC-001..021 ตามลำดับ) · label การ์ดแม่ + QA Module: OPD + Sub-module + QA Case : Happy + QA Type : Functional + QA Execution Type: Manual · priority High/Medium/Low ตามไฟล์ · สถานะ Passed 13 / Failed 7 / Not Run 1 · relatedTo bug ใน TC ที่ Failed (+ TC-018 → SBH-2817) · อัปโหลดภาพเพิ่ม 21 ไฟล์แล้วฝังในหัวข้อ "หลักฐาน" + ลิงก์วิดีโอ · ตรวจสอบ: response ของทุกใบมี status/priority/label/parent ถูกและมี linear-image ครบ · SBH-2828 Test Data "-" ถูกแปลงเป็นรายการว่าง แก้เป็น "ไม่มี" แล้ว
- [x] **P3 — ลิงก์ bug SBH-2812..2817 กลับไปการ์ด TC + อ่านกลับตรวจทุกการ์ด** — แก้บรรทัด "TC ต้นทาง" ของ bug 6 ใบให้ชี้การ์ด TC จริง (เช่น `TC-SBH-2457-007` (SBH-2826)) แทน "draft ยังไม่สร้างการ์ด" · SBH-2817 เพิ่ม TC-018 (SBH-2837) · ตรวจสอบ: response หลัง save ทุกใบแปลงเป็นลิงก์ issue ถูกใบ + list_issues ใต้ SBH-2819 ได้ 21 ใบ Passed 13 / Failed 7 / Not Run 1 ตรงไฟล์
- [x] **P3 — ใส่ tag ฟอร์มในชื่อ TC (user ขอให้แยกว่า TC ไหนเทส OPD Note / ฟอร์มคัดกรอง)** — user เลือกใส่ tag ในชื่อ ไม่ย้าย Scenario/ไม่เปลี่ยนเลข · [OPD Note] 12 ข้อ: 001–009, 017, 018, 021 · [ฟอร์มคัดกรอง] 9 ข้อ: 010–016, 019, 020 · แก้หัวข้อในไฟล์ TC + ตารางสรุปกลุ่ม และแก้ title การ์ด SBH-2820..2840 (ไม่แตะ description/status/label) · ตรวจสอบ: response ทุกใบแสดงชื่อใหม่ status เดิม
  - [x] สร้างการ์ด bug ใน Linear 6 ใบ (user ยืนยัน: แยกไฟล์แนบเป็น OPD Note/ฟอร์มคัดกรอง, sub-issue SBH-2457, severity ตามเสนอ, label การ์ดแม่ + QA : Bug) → SBH-2812 ถึง SBH-2817 · template QA Bug · อัปโหลดภาพ 19 ไฟล์ + วิดีโอ 5 คลิปผ่าน prepare_attachment_upload + `temp_scripts/put-upload.js` แล้วฝังใน description · TC ID ใส่เป็น `code` กัน Linear แปลงเป็นลิงก์ SBH-2457 · ตรวจสอบ: list_issues parentId SBH-2457 เห็นครบ 6 ใบ label/priority ถูก, response หลัง save แต่ละใบมี linear-image ครบ
  - [x] เพิ่มร่าง bug ใบ 4–5 ตามที่ user ยืนยัน (21 ต.ค. 2569) — ④ กรอก CC/PI ใน OPD Note ก่อนมีฟอร์มคัดกรองแล้วค่าหายหลัง reload (user: ต้องเก็บค่า) ⑤ ติ๊ก "ซ่อน" ใน Setting form แล้ว section ยังกาง (user: อ่านตามหน้าตั้งค่า ซ่อน = Collapse) · บันทึกข้อตัดสินลงหัวไฟล์ TC · ตรวจสอบ: ภาพ/คลิปที่อ้างมีอยู่จริง · รวม 5 ใบ ยังไม่สร้างใน Linear
  - [x] ทดสอบ CC/PI ตาม flow ที่ user อธิบาย — dev-x กลับมา (login ใหม่) · prefill จากฟอร์มคัดกรอง ✓ · แก้ใน OPD Note แล้วบันทึก reload ค่าที่แก้อยู่ ✓ · ฟอร์มคัดกรองไม่เปลี่ยน ✓ · เจอเพิ่ม: แถวไฟล์แนบของเมื่อวานกลับมาแบบชื่อเอกสารว่าง บล็อกการบันทึก ต้องเลือกชื่อใหม่ก่อน แล้วหลัง reload ไฟล์หายอีก (เพิ่มใน bug draft ใบ 1) · ตรวจสอบ: ภาพก่อน/หลัง reload ทั้ง 2 ฟอร์ม (ภาพ 26h ถ่ายใหม่เพราะป้ายรอบแรกอ่านค่าผิดช่อง)
  - [x] AC 16 Setting form (user ชี้ทาง + อนุญาตสลับ 1 ส่วนแล้วคืน) — preset 11 `sbh-general-opd-note`: ติ๊ก "ซ่อน" ที่ Physical examination → PUT 200 → เปิด OPD Note ใหม่ยังกางอยู่ → คืนค่า PUT 200 · ตรวจสอบ: reload หน้า preset เทียบ checkbox ครบ 9 แถวตรงค่าเดิม · ยังไม่รู้ว่า "ซ่อน" = Collapse หรือไม่ (รอ dev/BA)
  - [x] บันทึกผลสำรวจลง TC draft (section "ผลสำรวจแอปจริง") — หลักฐาน 44 ภาพ + 4 คลิปใน `.playwright-mcp/SBH-2457/explore/` · ยังไม่แก้ Expected/โครง TC รอ user ตอบเรื่อง preset/AC ที่ไม่ตรงหน้าจอ
- [ ] **P1 — (รอ user ยืนยัน) ย้อนหาสูตร BSA + การปัดทศนิยม BMI/BSA บน dev-x** — กรอกน้ำหนัก/ส่วนสูงหลายชุดใน test data ที่สร้างเอง เทียบกับ Mosteller/DuBois/สูตรอื่น พร้อมเก็บหลักฐาน
- [ ] **P2 — เขียน helper `helpers/functions/body-metrics.ts`** (`calcBmi`, `calcBsa`) ตามสูตรที่ยืนยันแล้ว + อัปเดต expected ของ TC AC 3
- [ ] **P3 — (รอ approve TC) สำรวจแอปจริงตาม `qa-automate-readiness`** ก่อนส่งต่อเขียน automate

- **สถานะใน Linear (ตรวจกับ Linear 29 ต.ค. 2026)** — SBH-2457 = Waiting for Fixing Bugs · EXE SBH-2818 + Scenario SBH-2819 = Testing · TC Passed 13 · Failed 7 (SBH-2820, 2821, 2826, 2827, 2828, 2834, 2836) · Not Run 1 (SBH-2837 TC-018) ตรงกับที่บันทึก · bug SBH-2812–2817 = Backlog (sub-issue ของ SBH-2457)

## ปรับ content 29 TC ใต้ CTXN-12015 ให้อ่านง่าย (ชุดละ 5 ใบ) — 20 ต.ค. 2569

ขอบเขตต่อใบ: ชื่อ TC (คง pattern `[Required] TC-12015-xxx - ...` ปรับคำให้บอก อะไร+ที่ไหน+เงื่อนไข), Preconditions/Test Steps (เมนูที่กด + ค่าที่กรอกจริง), Expected (ภาษาผู้ใช้), Actual (อะไร+ที่ไหน+อาการ, technical ตามหลังเป็น bullet สำหรับ dev, ข้อมูลรอบทดสอบ 1 บรรทัด ไม่มีชื่อ script), หมายเหตุ (คงหัวข้อ เขียนภาษาคน technical น้อยที่สุด ไม่เดาสาเหตุ) — ไม่แตะ state / รูป / วิดีโอ / labels ยกเว้นที่ระบุ

- [ ] **P1 — ชุด 1 (Failed)**: TC-002 CTXN-12020 · TC-008 CTXN-12026 · TC-013 CTXN-12031 · TC-015 CTXN-12033 · TC-023 CTXN-12041
- [ ] **P1 — ชุด 2 (Failed/Blocked/⚠️)**: TC-029 CTXN-12047 · TC-020 CTXN-12038 · TC-004 CTXN-12022 · TC-005 CTXN-12023 · TC-018 CTXN-12036 — 4 ใบ ⚠️ แก้ Expected ให้ตรงหน้าจอ (เปิด form ให้ทันที ไม่มี Select form) คง Passed
- [ ] **P2 — ชุด 3 (⚠️ + Passed กลุ่มเพิ่มรายการ)**: TC-019 CTXN-12037 (แก้ Expected) · TC-024 CTXN-12042 · TC-001 CTXN-12019 · TC-009 CTXN-12027 · TC-016 CTXN-12034
- [ ] **P2 — ชุด 4 (Passed save/edit)**: TC-011 CTXN-12029 · TC-012 CTXN-12030 · TC-014 CTXN-12032 · TC-025 CTXN-12043 · TC-026 CTXN-12044
- [ ] **P3 — ชุด 5 (Passed)**: TC-027 CTXN-12045 · TC-028 CTXN-12046 · TC-003 CTXN-12021 · TC-006 CTXN-12024 · TC-007 CTXN-12025
- [ ] **P3 — ชุด 6 (Passed 4 ใบ + สรุป)**: TC-010 CTXN-12028 · TC-017 CTXN-12035 · TC-021 CTXN-12039 · TC-022 CTXN-12040 + การ์ดสรุป CTXN-12015 (ชื่อ TC/ข้อความให้ตรงกับที่ปรับ)

## สไตล์การเขียน content (อ่านง่าย ไม่ technical เกิน) + เขียนการ์ด bug ใหม่ — 20 ต.ค. 2569

- [x] **P1 — สร้าง skill `qa-bug-writer`** (`~/.claude/skills/qa-bug-writer/SKILL.md`) — เขียนแล้ว: ขั้นตอน, สูตรชื่อ `[Bug][Module][Form] - <ทำอะไร> ใน <ที่ไหน> แล้ว <อาการ>` + ตารางตัวอย่างดี/ไม่ดี, โครง body QA Bug (Actual = ปัญหา/เกิดที่/อาการ/เกิดซ้ำ + หัวข้อ "รายละเอียดสำหรับ dev"), สไตล์ภาษา, ห้ามเดาสาเหตุ, ตารางสรุปการ์ดแม่, checklist · ตรวจสอบ: frontmatter name/description ครบ, อยู่นอก repo (global) จึงไม่ commit
- [x] **P1 — เพิ่ม section "สไตล์การเขียน content" ใน `linear-testcase-writer`** — เพิ่ม section ก่อน Final consistency check (อะไร + ที่ไหน + อาการ, technical ตามหลัง/แยกหัวข้อ dev, ห้ามเดาสาเหตุ, ตัวอย่าง ❌/✅, ชี้ไป `qa-bug-writer`) + 1 ข้อใน checklist + log 2026-10-20 · ตรวจสอบ: `diff` global กับ `.claude/skills/` = เหมือนกัน
- [x] **P2 — เขียน 6 การ์ด bug ใหม่ (NUH-3253–3258)** — เปลี่ยนชื่อเป็น "ทำอะไร ใน ที่ไหน แล้ว อาการ", Actual Result เป็น ปัญหา/เกิดที่/อาการ/เกิดซ้ำ/ข้อสังเกต, ย้าย status code/endpoint ออกจาก Description ไปหัวข้อ "รายละเอียดสำหรับ dev", caption รูป + Severity + Expected เป็นภาษาผู้ใช้ — คงรูป/วิดีโอ/steps/severity/labels เดิม · NUH-3088 ตารางเปลี่ยนคอลัมน์เป็น "เกิดที่ / อาการที่ผู้ใช้เห็น" และตัดประโยคเดาสาเหตุ ("อาจมีสาเหตุร่วมกัน" → "ต้องให้ dev ตรวจ") · ตรวจสอบ: response ของทุก save แสดงเนื้อหาใหม่ครบ (NUH-3253 ทำก่อน 1 ใบแล้วค่อยทำที่เหลือ)
- [ ] **P3 — (รอ user ยืนยัน) เพิ่มกฎใช้ `qa-bug-writer` ใน `~/.claude/CLAUDE.md`**

## CTXN-12015 — ทดสอบ Save/Edit/Reload ทุก form (ครบ 29 TC) — 20 ต.ค. 2569

- [x] **P1 — เขียน script CRUD flow ทุก form** — `temp_scripts/test-form-crud-all.js`: เปิด form → กรอก field หลัก 1 ช่อง (textarea / text / radio / checkbox / ICD) → Save → reload ตรวจค่า → แก้ไข → Save → reload ตรวจค่าล่าสุด, เก็บ HTTP status ตอน Save + screenshot ทุกขั้นที่ `temp_scripts/save-results/crud-tc-xxx-*.png` · ตรวจสอบ: รันกับ Operative Note ผ่านครบก่อน แล้วค่อยรันทั้ง 10 form
- [x] **P1 — รันจริง 10 form บน OR-69-000219** — ผ่าน 6 (011, 012, 025, 026, 027, 028) / ไม่ผ่าน 4: TC-013 Safety Checklist OD (412 contribution), TC-014 Custom Note ECMO (201 แต่ reload แล้วข้อมูลหาย), TC-015 Complication (400 flat-to-json), TC-029 Post-anesthesia (ปุ่ม Save loading ค้าง ไม่มี write) · ตรวจสอบ: ทุกตัวที่ fail รันซ้ำ 2–3 รอบได้ผลเดิม; ตัวที่เคย fail เพราะ script (Nurse Note ICD, Post-anes radio) แก้ script แล้วรันใหม่
- [x] **P2 — อัปเดต Linear** — CTXN-12029–12033, 12043–12047: เปลี่ยน title/Steps/Expected/Actual เป็น CRUD flow + state Passed/Failed; CTXN-12015 สรุปเป็น 25/29 · ตรวจสอบ: เช็ก `updatedAt` ทุกใบ (CTXN-12043 ต้องส่งซ้ำ 1 ครั้ง)
- [x] **P2 — เก็บหลักฐานตาม skill (วิดีโอ + รูปวงแดง R23) แล้วแนบใต้ Actual Result ทุกการ์ด** — script เพิ่ม `page.screencast` 1 คลิปต่อ form + `evidence()` วงแดงป้าย กรอก/กด/Expected (`ev-tc-xxx-*.png`, `ev-tc-xxx-flow.webm`), อัปโหลดผ่าน `temp_scripts/put-upload.js` แล้วฝังใต้หัวข้อ "หลักฐาน" ใน 10 การ์ด · ตรวจสอบ: เปิดดูรูปทุกชุดก่อนอัปโหลด, ค่าในการ์ดแก้ให้ตรงกับรอบที่อัดหลักฐาน
- [x] **P1 — แก้ผล TC-014 Custom Note ที่ผิด** — รอบแรก script กรอกใน Perfusionist note ใบเก่า ไม่ใช่ form ใบใหม่ที่ Save บันทึก (`probe-custom-note.js` ยืนยันโครงสร้าง) → เขียน `test-custom-note-crud.js` ใหม่: Save 201 + reload พบ note พร้อมข้อมูล → Passed (เกณฑ์ QA: กรอก+reload ข้อมูลอยู่ = ผ่าน), ข้อสังเกต note ที่บันทึกแล้วไม่มีปุ่ม Save · CTXN-12015 สรุปเป็น 26/29
- [x] **P3 — สร้าง bug card สำหรับ form ที่ไม่ผ่าน** — สร้างเป็น sub-issue ของ NUH-3088 ด้วย template QA Bug (6 ใบ แยกทุก TC ตามที่ user เลือก, ไม่ assign, labels ตาม NUH-3088 + QA : Bug): NUH-3253 Safety Checklist OD (412) · NUH-3254 Complication (400) · NUH-3255 Post-anesthesia (Save ค้าง) · NUH-3256 OR Charges · NUH-3257 Anesthesia Charges · NUH-3258 Request Detail (Medium) — ทุกใบมี Steps reproduce + รูป ①②③ + วิดีโอ (ฝัง asset เดิมจากการ์ด TC), relatedTo การ์ด TC · NUH-3088 detail สรุปตาราง 6 bug · ใส่ลิงก์ 🐞 Bug ใน Actual Result ของ 6 การ์ด TC · ตรวจสอบ: response ของทุก save แสดงเนื้อหาใหม่ครบ
- [x] **P1 — กลุ่ม A: ทดสอบ Save 6 form ที่ยังไม่ได้ทดสอบ** — `temp_scripts/test-group-a-save.js` (+ TC-002 Request Detail): ผ่าน TC-001 Participants, TC-009 Attachment (201), TC-016 Assign Anesthesia → reload แล้วรายการยังอยู่ · ไม่ผ่าน TC-002, TC-008, TC-023 (toast error จาก server, reload ไม่มีรายการ) · TC-020 E-MAR → Blocked (ปุ่มเพิ่มยา disabled "ไม่พบ VN หรือ AN") · ตรวจสอบ: นับแถวก่อน/หลัง reload + จับ toast/HTTP status, รูปวงแดง + วิดีโอแนบการ์ดครบ
- [x] **P2 — กลุ่ม B/C: อัดหลักฐานการโหลด 13 การ์ด** — `temp_scripts/test-load-evidence.js` → `ev-tc-xxx-load.png` + `ev-tc-xxx-flow.webm` อัปโหลดใต้ Actual Result ทุกใบ (TC-003–007, 010, 017–022, 024) + แก้ OR/HN เป็น OR-69-000219 / 6931701 + ลิงก์ผล save ของ TC คู่กัน · ตรวจสอบ: เปิดดูรูปก่อนเขียนผล — พบ Expected ไม่ตรงหน้าจอ (ไม่มี Select form) ใน TC-004, 005, 018, 019 และ Audit ANE = OD (TC-024) บันทึกเป็น ⚠️ โดยคง state Passed; TC-020 → Blocked; `get_issue` ยืนยัน CTXN-12042 ที่ response ค้าง
- [x] **P2 — อัปเดต CTXN-12015 ให้ครอบคลุม 29 การ์ด** — สรุปใหม่ 22/29 (❌ 6 · 🚫 1), OD 11/15 · ANE 11/14 · ตรวจสอบ: `get_issue` หลัง patch (response แรกค้าง) เห็นครบทุก TC

## COR-1724 (โครงสร้างใหม่ CTXN-1049x) — รอบขยายผลหลัง TC-001/TC-002: highlight Fail, วิดีโอต่อเนื่อง, TC ใหม่ 3 รายการ

**Decision (12 ต.ค. 2026 ผ่าน AskUserQuestion):** ผู้ใช้ยืนยันแล้ว —
(1) สไตล์การลงผล: ดูตัวอย่างการ์ด SBH-2513 (โปรเจกต์อื่น ใช้แค่เป็นตัวอย่างสไตล์ตามที่ user สั่งเจาะจง ไม่เอา business logic/ข้อมูลมาปน) แล้วสั่งให้ใช้
สไตล์เดียวกัน (heading + ฝังรูปใน body ตรงจุด) **แทน** แนวทาง emoji เดิม — แต่ section name ของ template `linear-testcase-writer`
(ข้อมูลอ้างอิง/Preconditions/Test Data/Test Steps/Expected Result/Actual Result/หมายเหตุ) ต้องคงเดิมตามกฎ skill ห้ามเปลี่ยนชื่อ/ตัด
section ดังนั้นใช้เทคนิคของ SBH-2513 **ภายใน** โครงเดิม: ขึ้น `##` heading ให้ section name เดิม, ใส่สถานะ Pass/Fail ต่อท้าย heading
"Actual Result" ตรงๆ (เช่น "## Actual Result — 🔴 Fail"), เพิ่มบรรทัดสรุป "ขั้นที่ผ่าน/ไม่ผ่าน" ไว้ต้น Actual Result, และฝังรูป/วิดีโอ
ด้วย `<linear-image>`/`<linear-embed node-type="video">` tag ตรงจุดในเนื้อหาแทนปล่อยเป็น attachment list ท้ายการ์ดอย่างเดียว
(2) ภาพ Keycloak ที่ส่งมาก่อนหน้า — รอผู้ใช้ส่งไฟล์ใหม่ (ไฟล์เดิมไม่ได้อยู่ในเครื่องที่เข้าถึงได้)
(3) Role sync 2 ทิศทาง มี TC อยู่แล้ว (TC-018 CTXN-10512 Cortex→Keycloak, TC-021 CTXN-10515 Keycloak→Cortex) ไม่ต้องสร้างใหม่ แค่ยังไม่ได้ทดสอบ
(4) สร้าง TC ใหม่ 3 รายการ: login ซ้ำด้วย password ใหม่, login ด้วย permanent password (ไม่ติ๊กชั่วคราว), ข้อความ error ผิดตอนสร้าง user
(5) วิดีโอ: รื้อทำ TC-001/TC-002 ใหม่เป็นคลิปเดียวต่อเนื่อง (สร้าง→เช็ค role→login) ด้วย test account ใหม่ + TC ใหม่ทุกตัวทำแบบนี้ตั้งแต่ต้น

- [x] **P0 — ทดสอบ syntax `<linear-image>`/`<linear-embed node-type="video">` บนการ์ดเดียวก่อน** (14 ต.ค. 2026)
      ฝังรูปทดสอบ 1 ใบไว้ใน CTXN-10496 ชั่วคราว (ลบทิ้งแล้ว) ส่ง user ไปดูการ์ดจริง — **user ยืนยันแล้วว่าขึ้นเป็นรูปจริง ไม่ใช่ข้อความ/
      broken** syntax ใช้งานได้จริง — ไปต่อ P1/P2 เต็มรูปแบบได้

- [x] **P1 — รื้อทำ TC-001 (CTXN-10495) เป็น flow เดียวต่อเนื่อง + เขียนผลด้วยสไตล์ใหม่** (14 ต.ค. 2026)
      สร้าง test account ใหม่ `qa-up-50187577` (Cortex user ID `3af53e77-0ad4-4ee5-8c1c-823df010b6b9`) ด้วยสคริปต์เดียว: สร้าง →
      ทดสอบปุ่มแสดง/ซ่อน/คัดลอก/สร้างใหม่รหัสผ่าน (แก้ selector bug รอบแรก — ปุ่มแสดงเป็น `<span>` ไม่ใช่ `<button>`) → ยืนยันสร้างจริง
      ผ่านค้นหา → เช็คแท็บบทบาทการใช้งาน (0 บทบาท) → reset password → **ล้าง cookie/localStorage ใน browser context เดียวกัน
      แทนที่จะเปิด context ใหม่** (เทคนิคใหม่เพื่อให้วิดีโอเป็นคลิปเดียวต่อเนื่องจริงตามกฎสกิลใหม่) → login ครั้งแรกจริง → Update
      Password (Pass ตรง Expected) → VERIFY_PROFILE (บังคับกรอก Email/First/Last name ที่ไม่บังคับตอนสร้าง — gap ของ TC ไม่ใช่บั๊ก)
      → auth code กลับ Cortex สำเร็จ แต่หน้าเว็บค้างว่างไม่โหลดแอปต่อ (เจอซ้ำเป็นครั้งที่ 3 แล้ว ยังไม่ฟันธงว่าเป็นบั๊กจริง)
      อัปโหลดหลักฐาน 18 ไฟล์ (17 ภาพ + 1 วิดีโอ) ผ่าน background agent (ประหยัด context หลัก) แล้วรีบเขียน description ใหม่ทั้งก้อน
      ด้วย `##` heading + สถานะใน heading + รูป/วิดีโอฝัง inline ทันทีก่อน signed URL หมดอายุ (~5 นาที) — สถานะตั้งเป็น "Not Test"
      รอผล Keycloak ของ account ใหม่ (ยังไม่ฟันธง Fail ซ้ำจนกว่าจะมีหลักฐานจริงของ account นี้ แม้จะคาดว่าผลจะเหมือนเดิม)

- [x] **P2 — รื้อทำ TC-002 (CTXN-10496) แบบเดียวกัน** (14 ต.ค. 2026)
      สร้าง test account ใหม่ `qa-otp-50398633` (Cortex user ID `d475b9b3-26d9-48d3-b1d8-dd2853b4e9cd`) โหมด OTP — flow เดียวกัน
      กับ P1 + พบหลักฐานใหม่ที่แข็งแรงขึ้น: เช็คแท็บ "การเข้าสู่ระบบ" **ก่อน reset password** พบช่อง "สิ่งที่ต้องทำเมื่อเข้าสู่ระบบ
      ครั้งถัดไป" ว่างเปล่าตั้งแต่สร้างเสร็จ — ยืนยันทางตรงผ่าน Cortex UI เองว่า Configure OTP ไม่เคยถูกตั้งค่า ไม่ต้องรอ login
      เต็ม flow ก็เห็นได้ (เร็วกว่าวิธีเดิมที่ต้อง login จนจบถึงจะสรุปได้) ยืนยันซ้ำอีกครั้งด้วย login เต็ม flow — ไม่เจอหน้า
      Configure OTP เลยตลอดทาง เจอหน้าว่างค้างหลัง redirect ซ้ำเป็นครั้งที่ 4 เช่นกัน อัปโหลด 17 ไฟล์ผ่าน background agent
      อีกตัว (รันพร้อมกับของ P1) แล้วเขียน description ใหม่ทันทีเหมือนกัน — สถานะ "Not Test" รอผล Keycloak ของ account ใหม่

- [x] **P3 — ปิดผล CTXN-10495/CTXN-10496 ด้วยหลักฐาน Keycloak ของ account ใหม่จาก user** (14 ต.ค. 2026)
      user ส่งภาพ Keycloak Role mapping ของทั้ง 2 account ใหม่มาให้ (ยังเป็นภาพ paste ในแชท ไม่ใช่ไฟล์ที่เข้าถึงได้ — เหมือนรอบ
      ก่อน จึงยังแนบไฟล์จริงเข้าการ์ดไม่ได้ อธิบายเป็นข้อความแทนเหมือนเดิม): `qa-up-50187577` (TC-001) และ `qa-otp-50398633`
      (TC-002) ผลตรงกันทั้งคู่ — มีแค่ 6 role มาตรฐานของ Keycloak เอง ไม่มี `FHIRCortexReadWrite`, `postgrest_emr_read_write`,
      `EHRBaseUser` เลยสักตัว ยืนยันครั้งที่ 2 ด้วย account คนละตัวว่าเป็นปัญหาระดับ mechanism จริง (รวมยืนยันข้าม 2 TC + 4
      account แล้วว่าไม่มี baseline-access role ใดๆ ถูก grant ให้ account ที่สร้างผ่าน Cortex เลย)
      อัปเดตทั้งสองการ์ด: แก้ heading "Actual Result" เป็น "— Fail" ตรงๆ, แก้บรรทัดสรุปขั้นผ่าน/ไม่ผ่าน, เติมรายละเอียด Step 5-6
      เป็น Fail พร้อมผล role list เต็ม, เปลี่ยนสถานะการ์ดจาก "Not Test" เป็น **"Failed"** ทั้งคู่ — ปิดผล TC-001/TC-002 รอบ
      รื้อใหม่สมบูรณ์แล้ว

- [x] **P4 — ร่าง + สร้าง TC ใหม่ 3 รายการใน Linear ต่อจาก TC-054 (ใช้ skill `linear-testcase-writer`)** (14 ต.ค. 2026)
      ข้ามคำถาม atomic-vs-flow-style ของ skill (ตั้งใจ ไม่ใช่ลืม) เพราะ granularity ตัดสินใจแล้วในแผนที่ user อนุมัติก่อนหน้า
      (3 TC แยกเดี่ยวแต่ละอันอยู่แล้ว ไม่ใช่ flow ต่อเนื่องที่ต้องเลือกรวม/แยก) และมีความรู้ business-flow จากการทดสอบจริงเองในรอบ
      นี้แล้ว (ไม่ต้องถาม QA เพิ่ม) เสนอ draft สั้นๆ ให้ user ดูก่อน (ไม่ใช่ AskUserQuestion เต็มรูปแบบ เพราะเนื้อหาตรงกับแผนเดิม
      อยู่แล้ว) ได้รับอนุมัติ "สร้างจริงเลย" แล้วสร้างทั้ง 3 ใบตามแม่แบบ plain-text เดิมของ skill (ไม่ใช่สไตล์ heading+inline
      image ที่ใช้เฉพาะตอนรายงานผลจริง) ใช้ label ชุดเดียวกับ TC พี่น้อง (Admin/Account):
      - **TC-055 (CTXN-10707, HPY)**: login ซ้ำด้วยรหัสผ่านถาวรที่เพิ่งตั้ง — Priority High
      - **TC-056 (CTXN-10708, HPY)**: login ด้วย permanent password (reset ไม่ติ๊ก "รหัสผ่านชั่วคราว") — Priority Medium
      - **TC-057 (CTXN-10709, ERR)**: ข้อความแจ้งเตือนผิดตอนสร้าง user ที่จริงสร้างสำเร็จ — Priority High (บั๊กจริงที่เจอซ้ำแล้ว
        ทุกรอบทดสอบของการ์ดนี้ตั้งแต่ 30 ก.ย. 2026 ถึง 14 ต.ค. 2026 — แยก TC ออกมา track โดยเฉพาะครั้งแรก)
      ทั้ง 3 ใบสถานะ "Not Run" ยังไม่ได้ทดสอบจริง

- [x] **P4.5 — ทดสอบ TC-055/056/057 จริง (14 ต.ค. 2026)** script ทั้ง 3 อยู่ใน `temp_scripts/tc0{55,56,57}-fullflow.js`
      (ลบทิ้งหลังอัปโหลดหลักฐานเสร็จตามธรรมเนียม), หลักฐานที่ `.playwright-mcp/COR-1724-v3/{images,videos}/tc0{55,56,57}-*`
      - **TC-055 (CTXN-10707)**: reset password ชั่วคราวให้ `qa-up-50187577` → login ครั้งที่ 1 ด้วยรหัสผ่านชั่วคราว → ถูกบังคับ
        ไปหน้า Update Password → ตั้งรหัสผ่านถาวรใหม่ → login ครั้งที่ 2 ด้วยรหัสผ่านถาวรนั้น → **ผล: ไม่ถูกถาม Update Password
        ซ้ำ, เข้าแอปสำเร็จ (`secondLoginAskedUpdatePassword:false`, `secondLoginSuccess:true`) → Pass** พบข้อสังเกตเสริม:
        รอบนี้ไม่เจอ VERIFY_PROFILE ซ้ำ (เพราะ field profile ถูกกรอกไว้แล้วตอน TC-001) ยืนยันว่า profile data persist ถูกต้อง
      - **TC-056 (CTXN-10708)**: reset password ให้ account เดิม แต่ปิด toggle "รหัสผ่านชั่วคราว" ในโมดัลก่อนยืนยัน → login ด้วย
        รหัสผ่านนั้นตรง ๆ → **ผล: login สำเร็จทันที ไม่ถูกถาม Update Password เลย (`askedUpdatePassword:false`,
        `loginSuccessDirect:true`) → Pass**
      - **TC-057 (CTXN-10709)**: สร้าง user ใหม่ (`qa-err-*`) ผ่านฟอร์ม "เพิ่มผู้ใช้งาน" ปกติ → กด บันทึก → toast แดงขึ้นจริง
        ("ระบบไม่ได้รับสิทธิ์ให้จัดการผู้ใช้งานในระบบยืนยันตัวตน กรุณาติดต่อผู้ดูแลระบบ") → ไปค้นหาชื่อ user นั้นในหน้ารายการ →
        **พบจริงว่าถูกสร้างสำเร็จ (`foundInListAfterSearch:true`) ทั้งที่ toast แจ้ง error → ยืนยันบั๊กซ้ำเป็นครั้งที่ 3 นับจาก
        30 ก.ย. 2026 (false-negative error toast)**
      อัปโหลดหลักฐานเข้า Linear ด้วย background agent 3 ตัวพร้อมกัน (คนละการ์ด) ตามแนวทาง bulk-upload เดิม — รอผล แล้วเขียน
      Actual Result สไตล์ heading+inline-image ของทั้ง 3 ใบ พร้อมเปลี่ยนสถานะเป็น Passed/Passed/Failed (TC-057 ตัว TC เองคือ
      Failed เพราะ Expected Result ของ TC-057 คือเอกสารยืนยันว่าเกิด mismatch นี้จริง)

- [x] **P5 — ทดสอบ TC-018 (CTXN-10512) เสร็จสมบูรณ์ — Passed 4/4 ข้อ (14 ต.ค. 2026)**
      พบว่า `testcreate01` มี 0 role อยู่ก่อนจริง (ไม่ตรง precondition ของการ์ดที่สมมติว่า "มี role อยู่แล้ว") จึงเพิ่ม setup
      step มอบ role `cashier` ก่อน เพื่อให้การเช็ค "list ไม่แสดง role ที่มีอยู่แล้ว" มีความหมายจริง (กันปัญหา trivial-pass แบบที่
      เคยเจอกับ TC-015/TC-032 ในรอบทดสอบก่อนหน้า) จากนั้นเปิด modal "กำหนดบทบาท" → ยืนยัน `cashier` ไม่อยู่ในรายการที่เลือกได้
      อีก → ค้นหา+เลือก coder → ค้นหาใหม่เป็น kiosk+เลือก (tag coder ไม่หาย) → เปลี่ยนหน้า pagination 1→2→1 (tag coder+kiosk
      ไม่หาย) → ยืนยัน → เปิดแท็บใหม่เช็คจริง ตารางมี cashier+coder+kiosk ครบ (ผ่าน 3/4 ข้อฝั่ง Cortex UI)
      user ส่งภาพ Keycloak Role mapping ของ `testcreate01` มายืนยันข้อ 4 แล้ว: เห็น role ครบ 9 รายการ — 6 ตัวมาจาก
      `default-roles-cortex` (inherited: offline_access, uma_authorization, account:manage-account/-links/view-profile)
      และ client role ของ `cortex` อีก 3 ตัว (`cashier`, `coder`, `kiosk` — Inherited=False คือมอบตรง ไม่ใช่สืบทอด) ยืนยันว่า
      coder/kiosk เป็น **client role ของ cortex ไม่ใช่ realm role** ตรงตาม Expected Result ข้อ 4 ครบถ้วน
      อัปโหลดหลักฐาน 9 ภาพ+1 วิดีโอผ่าน background agent, เขียน Actual Result สไตล์ heading+inline-image, ปิดสถานะเป็น **Passed**

- [x] **P5.5 — ตรวจเพิ่ม (user ถามหลัง P5): assign role แล้ว login จริงเห็น app กี่ตัว (14 ต.ค. 2026)**
      นอกเหนือ Expected Result เดิมของ TC-018 (ไม่บังคับ) — reset password + login เป็น `testcreate01` (role cashier/coder/
      kiosk) ครั้งแรกเจอ**หน้าขาวว่างเปล่าค้างอีกครั้ง** (เหมือนที่เคยเจอใน TC-001/TC-002 มาก่อน, root innerHTML=0 แม้รอนาน+reload)
      user ชี้ทางแก้: เป็นปัญหา **performance ของระบบ ไม่ใช่บั๊ก** — ให้ `goto()` ไปหน้า `/cortex/apps` ตรง ๆ พร้อมเพิ่ม delay
      ลองแล้วได้ผลจริง (รอ 15s + `waitUntil:'networkidle'`) → หน้า render ปกติ เห็น "ยินดีต้อนรับสู่ Cortex" + grid 9 app:
      เวชระเบียน, ศูนย์จัดการเตียง, ผู้ป่วยนอก, ส่งต่อผู้ป่วย, การเงิน, เบิกจ่าย, รายงาน, ผู้ดูแลระบบ, การจัดการเอกสาร
      **สรุป**: ไขปริศนา "หน้าขาว" ที่เคยบันทึกไว้ว่า "ไม่ยืนยัน" ใน TC-001/TC-002 ได้แล้ว — เป็น navigation/timing issue ไม่ใช่
      บั๊กจริง บันทึก pattern แก้ไว้ถาวรใน `agent-app-testing` SKILL.md (section "บทเรียนจริง 14 ต.ค. 2026") ให้ login flow
      script ในอนาคตใช้ `/cortex/apps` + delay เป็นมาตรฐานแทนรอที่หน้า bare OAuth redirect — แนบภาพ/วิดีโอเพิ่มเติม 3 ไฟล์
      เข้า CTXN-10512 เป็นหลักฐานเสริม (ไม่กระทบสถานะ Passed เดิมของ TC-018 เพราะเป็นคนละ scope จาก Expected Result)
      **อัปเดต (14 ต.ค. 2026)**: user ยืนยันให้ย้อนไปแก้ TC-001 (CTXN-10495) และ TC-002 (CTXN-10496) ด้วยแล้ว — แก้ย่อหน้า
      "หมายเหตุสภาพแวดล้อมการทดสอบ" เดิมในทั้งสองการ์ด (ที่เคยเขียนว่า "ยังสรุปไม่ได้ 100%... แนะนำให้ลองซ้ำด้วยเบราว์เซอร์จริง")
      ด้วยการขีดฆ่า (strikethrough) ข้อความเดิมเก็บไว้เป็นประวัติ + เพิ่มคำอธิบายใหม่ว่าไขปริศนาแล้วจาก TC-018 (ลิงก์ไขว้ไป
      CTXN-10512) พร้อมระบุชัดว่าไม่กระทบผล Pass/Fail เดิมของทั้งคู่ (ตัดสินจาก Keycloak Role mapping ล้วน ไม่เกี่ยวกับขั้นตอน
      นี้) — อัปเดตด้วย TC-001's หมายเหตุ bullet เรื่อง TC-005 ให้ไม่ต้องกังวลเรื่องนี้อีกต่อไป

- [x] **P6 — ทดสอบ TC-021 (CTXN-10515) เสร็จสมบูรณ์ — Passed 2/2 ข้อ (14 ต.ค. 2026)**
      user สร้าง role `qa-new-role` ใน Keycloak ที่ Clients → cortex → Roles (client role ของ cortex ตรงตามที่ยืนยันจาก TC-018)
      จากนั้นทดสอบฝั่ง Cortex: เปิดแท็บบทบาทการใช้งานของ `testcreate01` (มี cashier/coder/kiosk จาก TC-018 อยู่แล้ว) →
      เปิด modal "กำหนดบทบาท" → ค้นหา "qa-new-role" **เจอทันทีไม่ต้องตั้งค่าเพิ่มใน Cortex** → เลือก+ยืนยัน → เปิดแท็บใหม่
      ตรวจผลจริง พบ qa-new-role ในตารางสำเร็จ → cleanup นำ role ออกจาก user (dialog ยืนยันระบุชื่อ role ถูกต้อง) กลับสู่
      สถานะเดิมเรียบร้อย **ผ่านครบ 2/2 ข้อของ Expected Result ยืนยันว่า Keycloak เป็น system of record จริง**
      (ระหว่างทดสอบเจอปัญหา: รันรอบแรกพังหลัง assign สำเร็จแต่ก่อน cleanup — แก้โดยเขียนสคริปต์ reset แยกต่างหากนำ role
      ออกก่อน แล้วรันรอบใหม่ end-to-end สะอาดในวิดีโอเดียว) อัปโหลดหลักฐาน 6 ภาพ+1 วิดีโอ เขียน Actual Result สไตล์
      heading+inline-image ปิดสถานะเป็น **Passed** — ยังเหลือ housekeeping ให้ user ลบ role ทิ้งใน Keycloak เอง (ไม่กระทบผล TC)

- [ ] **P7 — ทดสอบ TC-003 เป็นต้นไปตามลำดับ** (ต่อจาก TC-001/TC-002 เดิม) — ใช้ video-flow เดียวต่อเนื่องแบบใหม่ตั้งแต่ต้น

- [x] **P0.5 — ทำ flow-style/รายงานผลใหม่ให้เป็นสกิลถาวร ตามที่ user ขอ** (14 ต.ค. 2026)
      User ขอให้เอาแนวทาง "flow เดียวต่อเนื่อง + สไตล์รายงานใหม่" ไปทำเป็นสกิลแทนที่จะทำแบบ one-off ต่อไปเรื่อยๆ — ถามสถาปัตยกรรม
      2 เรื่องก่อนลงมือ (ตามกฎ "ไม่เล็กน้อยต้องถามก่อน"): (1) ขยายสกิลเดิมหรือสร้างใหม่ → user เลือกขยาย `agent-app-testing`
      (2) gate "atomic vs flow-style" ควรแก้ `linear-testcase-writer` แบบ global (กระทบทุกโปรเจกต์) หรืออยู่แค่สกิลใหม่ → user
      ยืนยันเปลี่ยนใจจากที่เคยบอกไว้ก่อนหน้า ("ใช้เฉพาะงานนี้ก่อน ยังไม่แก้สกิลถาวร") ให้แก้ global จริงแล้ว
      แก้ `linear-testcase-writer` ทั้ง global (`~/.claude/skills/`) และ project copy ให้ตรงกันเป๊ะตามกฎเดิมของสกิล (verify
      ด้วย `diff` แล้วว่า identical): เพิ่มขั้นตอนข้อ 2 ใหม่ (ถาม QA ก่อนวิเคราะห์เสมอ — เลือก atomic/flow-style + ถาม business
      flow/logic แยกต่างหาก), เพิ่ม subsection "Test granularity: atomic vs flow-style" ใต้ Generation rules, ปรับกฎ "ห้ามรวม
      หลาย check ไว้ใน TC เดียว" ให้มีข้อยกเว้นเมื่อเลือก flow-style, log ใน Skill update log
      ขยาย `agent-app-testing` (project-level): เพิ่ม section "รูปแบบ flow การทดสอบ" (วิดีโอเดียวต่อเนื่องเมื่อเป็น flow-style)
      และ "มาตรฐานการรายงานผลใน Linear" (heading ให้ section name เดิม, สถานะ Pass/Fail ต่อท้าย heading "Actual Result",
      สรุปขั้นที่ผ่าน/ไม่ผ่านเปิดต้น Actual Result, ฝังรูป/วิดีโอ inline ด้วย `<linear-image>`/`<linear-embed>` tag — อ้างอิง
      สไตล์จากการ์ด SBH-2513 ที่ user ชี้ให้ดูครั้งเดียว ใช้แค่สไตล์ ไม่เอาข้อมูล/business logic ของโปรเจกต์นั้นมาปน) + เสริม
      "วิธี brief agent" ให้ชัดว่าต้องดึงข้อเท็จจริงจากการ์ด/ไฟล์ TC เก่าจริง ไม่ใช่แค่จำในเซสชัน
      **หมายเหตุ**: syntax `<linear-image>`/`<linear-embed>` ยังไม่ได้ยืนยัน 100% ว่า render ถูกต้อง/URL คงทนไหม — ได้ลองฝัง
      ทดสอบไว้ใน CTXN-10496 แล้ว (ส่วน "[TEST EMBED]" ก่อนหัวข้อ "หมายเหตุ") รอ user เช็คแล้ว confirm ก่อนใช้งานเต็มรูปแบบ
      (ตรงกับ P0 เดิมด้านบน) — เขียนไว้ในสกิลแล้วว่าถ้าเจอว่า broken ย้อนหลังให้กลับไปใช้ attachment list อย่างเดียวแทน

หมายเหตุ: P4 (TC ใหม่ 3 รายการ), P5, P6, P7 — ตอนกรอกผล "Actual Result" ให้ใช้สไตล์ใหม่ตาม P0/P1/P2 ด้วยทุกใบ (heading +
สถานะใน heading + รูปฝัง inline) ไม่ใช่แค่ P1/P2 เท่านั้น


## COR-1724 — [Admin] User, Role in keycloak -> Admin — Test Coverage (Security-focused)

Requirement: https://linear.app/cortexcloud/issue/COR-1724/admin-user-role-in-keycloak-admin
Skill ที่ใช้: `linear-testcase-writer`

### สถานะ: เขียน TC เก็บไว้ในโปรเจกต์ก่อน (ไม่สร้างการ์ด Linear ตอนนี้) — ผู้ใช้จะเทสมือบนเว็บเองก่อน แล้วค่อยขออนุญาตสร้างการ์ดจริง

**Decision (30 ก.ย. 2026):** ผู้ใช้ยืนยันแล้ว — (1) ยังไม่สร้างการ์ดบน Linear ตอนนี้ (2) เก็บ TC ไว้ในโปรเจกต์เป็นไฟล์ Markdown
ที่ `test-cases/COR-1724-admin-user-role.md` (3) ผู้ใช้จะ run เคสเองบนเว็บด้วยมือก่อน เพื่อดูว่า flow จริงตรงกับที่เขียน TC ไว้ไหม
(4) ได้ผลทดสอบแล้วค่อยไปสร้างการ์งจริงบน Linear (5) **ก่อนสร้างการ์ดจริงต้องขออนุญาตผู้ใช้ก่อนทุกครั้ง** ห้ามสร้างเองแม้ผลทดสอบจะออกมาแล้ว

- [x] **P0 — ร่างโครงสร้าง EXE / Scenario / Test Case แบบ draft**
      Scope: EXE 1 รายการ, Scenario 16 รายการ (แบ่งตาม 6 หมวด AC x HPY/UHP/EDG/ERR ตามจริง แต่ละ scenario = suffix เดียว),
      Test Case 83 รายการ ครอบคลุมทุกข้อใน Acceptance Criteria + security-critical extra coverage
      (backend permission enforcement, self-modification prevention, service account refusal,
      partial-apply prevention ของ role assignment, baseline-access failure handling,
      migration safety/backup/ordering)
      ทำแล้ว: เขียนไฟล์เต็มที่ `test-cases/COR-1724-admin-user-role.md` ตาม template ของ skill `linear-testcase-writer`
      ตรวจสอบ: เปิดไฟล์แล้วนับ TC ID ต้องครบ TC-COR-1724-001 ถึง 083, Scenario ครบ SC-01 ถึง SC-16

- [x] **P1 — Confirm กับ user เรื่อง scope/รูปแบบไฟล์/ขั้นตอนก่อนสร้างจริง**
      ทำแล้ว: ถามรูปแบบไฟล์ (Markdown vs Excel) → user เลือก Markdown, และ user แจ้ง workflow ที่ต้องการ (เทสมือก่อน → ค่อยขออนุญาตสร้างการ์ด)

- [x] **P2a — Claude สำรวจหน้าจอจริงบน dev-x ด้วย Playwright (อ่านอย่างเดียว, role Super_User)**
      ทำแล้ว (30 ก.ย. 2026): เขียน script ชั่วคราวใน `temp_scripts/` (ลบแล้วหลังใช้งานตามธรรมเนียมโปรเจกต์) เดินเข้า
      ผู้ดูแลระบบ → โรงพยาบาล → ผู้ใช้งานในระบบ / บทบาทและสิทธิการใช้งาน เก็บ screenshot 15 ภาพไว้ที่ `.playwright-mcp/COR-1724/`
      อัปเดตไฟล์ TC ด้วยข้อมูลจริง: เพิ่ม section "หมายเหตุจากการสำรวจเว็บจริง" ใต้ EXE + แก้ TC-009/010/011
      (คำว่า "authenticator" ใน AC จริง ๆ คือ "OTP" ในระบบ และ "ทั้งคู่" คือตัวเลือกที่ 3 แยกต่างหาก ไม่ใช่ติ๊ก 2 อัน)
      พบ 2 เรื่องต้องถามผู้ใช้ก่อนไปต่อ (ยังไม่แก้ TC ส่วน permission เพราะยังไม่มีคำตอบ):
      (1) ค้นแคตตาล็อกสิทธิ 1,711 รายการ เจอแค่ `menu:setting:user-management` (สิทธิระดับเมนู) ไม่เจอสิทธิแยก view/create/edit/delete ของฟีเจอร์นี้ตามที่ AC บอก
      (2) role "admin" มีจริงในระบบ (742 สิทธิ) แต่ไม่มี test account คู่นี้ใน `.env` (มีแค่ Super_User/Doctor/Nurse)

- [x] **P2b — ผู้ใช้ตอบ 2 คำถามแล้ว (30 ก.ย. 2026):**
      (1) permission gap → ใช้สิทธิ์ที่มีอยู่แล้ว (menu:setting:user-management) ได้ เพราะการ์ดนี้ scope แค่ผู้ใช้งานในระบบ
      (2) admin test account → ให้ Claude สร้าง user admin ใหม่ก่อน ถ้าสร้างไม่ได้ลอง Super_User ถ้ายังไม่ได้ให้บอกกลับ

- [x] **P2c — ลองสร้าง user "qa-admin-test" จริงบน dev-x ผ่าน Playwright script (role Super_User) — ติด blocker ระดับระบบ**
      ทำแล้ว (30 ก.ย. 2026): แก้ script สร้าง user จนกรอกข้อมูลถูกช่องครบ (username/email/first/last ยืนยันค่าก่อนกด บันทึก)
      ผลจริง: กด บันทึก แล้วเจอ toast แดง **"ระบบไม่ได้รับสิทธิ์ให้จัดการผู้ใช้งานในระบบยืนยันตัวตน กรุณาติดต่อผู้ดูแลระบบ"**
      (ไม่ใช่ validation error แบบรอบแรกที่เจอ error-invalid-length ตอนใช้ username "QA" สั้นไป — รอบนี้แก้ username เป็น "qa-admin-test" แล้วแต่ยัง fail)
      วิเคราะห์: เข้าข่าย permission/config ฝั่ง Keycloak เอง (เช่น service account ที่ Cortex ใช้คุย Keycloak ไม่มีสิทธิ์ manage-users) ไม่ใช่เรื่อง role ของ Super_User ในแอป Cortex
      → ไม่มี user "qa-admin-test" ถูกสร้างขึ้นจริง (ทั้ง 2 รอบ fail ก่อนถึงขั้นบันทึกสำเร็จ) ไม่ต้อง cleanup อะไร
      ผลกระทบ: นี่อาจเป็นบั๊กบล็อกทั้ง AC หมวด "Staff account administration" ไม่ใช่แค่เรื่องหา admin test account — ต้องแจ้งผู้ใช้ตาม fallback ที่ตกลงไว้ ("ถ้าไม่ได้อีกให้บอกมา")
      ลบ temp_scripts/ ทิ้งแล้วตามธรรมเนียม (เก็บ screenshot หลักฐานไว้ที่ `.playwright-mcp/COR-1724/admin-create2-02-after-save.png` และรอบแรกที่ `admin-create-02-after-save.png`)

- [x] **P2d — ผู้ใช้สร้าง admin account เองแล้ว + ยืนยัน permission model** (30 ก.ย. 2026)
      ผู้ใช้เพิ่ม `CORTEX_USERNAME_Admin`/`CORTEX_PASSWORD_Admin` ใน `.env` เอง → เพิ่ม `'Admin'` เข้า `ROLES_IN_USE` ใน
      `utils/env.ts` แล้วรัน `npx playwright test --project=setup` ผ่านทั้ง 2 role (Super_User, Admin) — มี `.auth/Admin.json` แล้ว
      ตรวจสอบเพิ่ม: login ด้วย Admin เข้าเมนู user-management ได้ปกติ แต่ชื่อที่แสดง = "neranchara kaewsiri" (บัญชีจริงของผู้ใช้
      ไม่ใช่ synthetic test account แบบ role อื่น) → ถามผู้ใช้แล้ว ผู้ใช้ยืนยัน "เราเล่นที่ env test ดังนั้นใช้ user ที่ให้เล่นได้"
      permission model → ผู้ใช้ยืนยันใช้สิทธิ์ที่มีอยู่จริง (`menu:setting:user-management` ตัวเดียว) ได้
      อัปเดต `test-cases/COR-1724-admin-user-role.md` แล้ว: แก้ EXE-note ทั้ง 2 ข้อเป็น "resolved", แก้ TC-054–057 (UI-level)
      ให้ทดสอบ permission จริงตัวเดียวผ่านเมนู user-management + role-management + direct URL (ไม่ใช่ 4 permission แยกกันที่ไม่มีจริง),
      แก้ TC-058–061 (API-level) ให้ preconditions อ้าง permission key จริง + เปลี่ยน TC-061 จาก "API view ถูกปฏิเสธ" เป็น
      "API assign/remove role ถูกปฏิเสธ" (ไม่ให้ซ้ำกับ TC-055 ที่ครอบคลุม view/URL ไปแล้ว), แก้ cross-reference ใน TC-071

- [x] **P3 — เทส TC ที่อยู่ในขอบเขต (001–066, 071) ด้วย Playwright จริงบน dev-x แล้วบันทึกผล** (30 ก.ย. 2026)
      ขอบเขตที่ user อนุมัติ: TC-001–066 + TC-071 (67 ข้อ) — TC-067–070 (service account) และ TC-072–083 (migration) **ไม่แตะ
      ตามที่ตกลงไว้** (ยังเป็น `- -` เหมือนเดิมในไฟล์ TC)
      วิธีทำ: เขียน Playwright script ชั่วคราว (`playwright-core`, ไม่ผ่าน test runner) ใน `temp_scripts/` ทีละหมวดตาม SC-01→SC-13
      เก็บ screenshot หลักฐาน 68 ภาพที่ `.playwright-mcp/COR-1724/` อัปเดตช่อง "Actual Result" ในไฟล์ TC ทันทีหลังทดสอบแต่ละ TC
      เสร็จแล้วลบ `temp_scripts/` ทิ้งทั้งหมดตามธรรมเนียม — เพิ่ม `'Doctor'`, `'Nurse'` เข้า `ROLES_IN_USE` ใน `utils/env.ts`
      (ถาวร ไม่ใช่ temp) เพื่อให้ setup เตรียม `.auth/Doctor.json` / `.auth/Nurse.json` ให้ด้วย ตามรูปแบบเดียวกับตอนเพิ่ม Admin
      ผลรวม: **Pass 32 · Fail 2 · Gap 32 · N/A 1** (จาก 67 ข้อที่ทดสอบ)

      **[BUG] TC-005 (สร้าง staff account ใหม่) — Fail ซ้ำจากที่เคยเจอตอนสำรวจครั้งก่อน (P2c)**: กรอกฟอร์มถูกต้องครบแล้วกด
      บันทึก เจอ toast แดง "ระบบไม่ได้รับสิทธิ์ให้จัดการผู้ใช้งานในระบบยืนยันตัวตน" ทั้งกับ Super_User และ Admin (ยืนยันว่าเป็น
      บั๊กระดับ backend/service-account ที่ Cortex ใช้คุย Keycloak ไม่ใช่เรื่อง role ของผู้ใช้แอป) → **บล็อกการทดสอบ TC-009–017,
      022–029, 032–044, 071(ครึ่งหนึ่ง) รวม 24 ข้อเป็น Gap** เพราะไม่มี test account ที่สร้างเองให้ทดสอบต่อได้อย่างปลอดภัย
      (กฎห้ามแก้ไข/ลบ account จริงที่มีอยู่แล้ว) — ต้องแจ้ง dev แก้บั๊กนี้ก่อนถึงจะทดสอบ TC เหล่านี้ต่อได้

      **[SECURITY BUG ร้ายแรง] TC-066 (self-modification prevention ผ่าน API) — Fail**: ยิง `PUT /cortex-api/users/{own-id}`
      ตรงด้วย Bearer token จริงของ Admin ไปที่บัญชีตัวเอง (bypass UI, payload เป็นค่าเดิมทั้งหมดเพื่อความปลอดภัย) **ได้ status 200
      สำเร็จ ไม่ถูกปฏิเสธ** — TC-063/064/065 (UI level) ยัง Pass เพราะปุ่มถูกซ่อนหมด แต่พิสูจน์แล้วว่า backend **ไม่ enforce
      self-modification prevention ที่ endpoint แก้ไขข้อมูลทั่วไป** ป้องกันมีแค่ระดับ UI เท่านั้น — ไม่ได้ทดสอบ endpoint
      credential-reset/role-assign ผ่าน API โดยตรงต่อ (หยุดทันทีตามข้อตกลง เพราะเสี่ยงเกินไปกับบัญชีจริง) แต่มีความเสี่ยงสูงว่า
      จะมีช่องโหว่แบบเดียวกัน **ต้องแจ้งทีม dev เป็นประเด็น security ด่วนที่สุด**

      TC ที่ Gap อื่นๆ (นอกเหนือจาก TC-005 blocker): TC-016 (ไม่มีสิทธิ์เข้า backend/DB), TC-020 (UI ไม่มี page-size changer
      จริง — ไม่ใช่บั๊ก แค่ฟีเจอร์ที่ AC สมมติไว้ไม่มีจริง), TC-041 (partial-apply เสี่ยงเกินจะยิง API กับ account จริง),
      TC-045–048 (baseline access ต้องมี Keycloak admin console ที่ไม่มีสิทธิ์เข้า + บล็อกจาก TC-005), TC-049 (N/A ตามที่ตกลง
      ไว้ล่วงหน้า — ต้องมี fresh environment), TC-050–051 (จำลอง baseline-grant-failure ไม่ได้อย่างปลอดภัย)
      อัปเดตไฟล์ `test-cases/COR-1724-admin-user-role.md` ครบทุก TC ในขอบเขต, ตรวจสอบแล้ว: TC ครบ 83 ข้อเหมือนเดิม ไม่มี ID ซ้ำ

- [x] **P3.1 — เพิ่มกรอบสี (แดง=จุดกรอก/ตรวจสอบ, เขียว=ผลลัพธ์ที่ถูกต้อง) ลง evidence screenshot — เริ่ม Phase 1: TC-005 + TC-066** (30 ก.ย. 2026)
      ทำแล้ว: เขียน `markBox()` helper วาดกรอบ+ป้ายบน screenshot ผ่าน Playwright, เข้าเว็บจริงใหม่เพื่อหาตำแหน่ง element ถูกต้อง
      (วาดกรอบบนภาพเดิมเฉยๆ ไม่แม่นเพราะไม่มีตำแหน่ง element เก็บไว้) — TC-005: กรอบแดงรอบช่องกรอก + ปุ่มบันทึก + toast error
      (`tc005-evidence-01/02-*-marked.png`) · TC-066: สร้าง evidence panel แสดง request/response แล้ววงแดงรอบค่า status ที่ผิดคาด
      (`tc066-evidence-01-api-result-marked.png`)
      **พบเพิ่มระหว่างทำ (สำคัญ แก้ไข Actual Result ของ TC-005 แล้ว):**
      (1) TC-005 ตอน re-test เจอ error คนละแบบ ("username/email ถูกใช้งานแล้ว") → ตรวจแล้วพบว่ามี account `qa-cor1724-*` 5 ตัว
      ถูกสร้างสำเร็จจริงในระบบจากการทดสอบรอบก่อน (`qa-cor1724-main`, `-diag-su`, `-diag-ad`, `-apitest-su`, `-evidence`) ทั้งที่ตอนนั้น
      รายงานว่า fail ทุกครั้ง → **บั๊ก TC-005 เป็น intermittent (flaky 403) ไม่ใช่ hard block 100%** ตามที่เคยสรุปไว้ก่อนหน้า
      (2) ดัก network เจอ error ที่แท้จริงชัดเจนกว่าเดิม: `403 ErrUserDirectoryForbidden` — `"cortex-api is not allowed to
      manage users in the identity provider"` (มีประโยชน์มากสำหรับ dev ไปค้นสาเหตุ)
      (3) TC-066 ยืนยันซ้ำด้วย payload ที่ shape ถูกต้อง (unwrap `data` + PascalCase ตาม DTO จริง) ยัง**ได้ 200 สำเร็จเหมือนเดิม**
      — security bug ยืนยันแน่นอนแล้ว ไม่ใช่ความผิดพลาดจาก request ผิด shape
      ยังไม่ได้ทำ: กรอบสีให้ TC ที่เหลือ (Phase 2+ ตามที่ user ขอแบ่ง phase — รอ user เลือกว่าจะทำกลุ่มไหนต่อ)

- [x] **P3.2 — อัดวิดีโอย้อนหลังให้ TC-005 + TC-066** (30 ก.ย. 2026, user ขอเพิ่มหลัง P3.1)
      ทำแล้ว: เปิด browser context ด้วย `recordVideo: { dir, size: 1920x1080 }` ของ playwright-core แล้วรันฟลว์เดิม
      (กรอกฟอร์ม → กด บันทึก → toast error สำหรับ TC-005 / ยิง GET-PUT จริง → แสดง result panel สำหรับ TC-066) พร้อมกรอบแดง
      แบบเดียวกับ P3.1 ปิด context แล้ว rename ไฟล์ .webm ที่ Playwright สร้างอัตโนมัติให้ชื่อสื่อความหมาย
      บันทึกไว้ที่ `.playwright-mcp/COR-1724/videos/tc005-video.webm` (1.0MB) และ `tc066-video.webm` (898KB)
      อ้างอิงไฟล์วิดีโอไว้ในช่อง "หมายเหตุ" ของ TC-005/TC-066 ในไฟล์ TC แล้ว

- [x] **P3.3 — ตรวจสอบตามที่ user ถาม: TC-005 มี user ถูกสร้างจริงไหม + ข้อความ error ถูกต้องไหม + AC กำหนดข้อความไว้ไหม** (30 ก.ย. 2026)
      **แก้ไขสำคัญมาก:** ตรวจ user list จริงพบว่า account ที่เจอ error "ไม่ได้รับสิทธิ์..." **ถูกสร้างสำเร็จจริงทุกครั้ง**
      (เช็ค 6 account: qa-cor1724-main, -diag-su, -diag-ad, -apitest-su, -evidence, -vid-036286 — enabled=true, มี credential
      password ตั้งไว้จริงตรงเวลาที่ทดสอบ) → **สรุปบั๊กใหม่: ไม่ใช่ "สร้างไม่ได้" แต่คือ "สร้างสำเร็จแต่ระบบแจ้ง error ผิด"** อันตรายกว่าที่
      เคยรายงานไว้มาก เพราะแอดมินจะเข้าใจผิดว่าไม่มีอะไรเกิดขึ้นแล้วอาจกดซ้ำ (มี account ทดสอบสะสมแล้ว 8 ตัว) · เช็ค AC จากการ์ด Linear
      COR-1724 แล้ว **ไม่มีการระบุข้อความ success/failure ไว้เลย** เป็น product/backend bug ไม่ใช่แค่เรื่องขาด spec ข้อความ
      แก้ Actual Result ของ TC-005 ในไฟล์ TC ใหม่ทั้งหมดให้ตรงกับที่พบจริงแล้ว
      **ยังไม่ได้ทำ:** ไปแก้ไข ~24 TC ที่เคยมาร์ค "Gap — blocked by TC-005" (TC-009–017, 022–029, 032–044, 071) ทั้งที่จริงแล้ว
      `qa-cor1724-main` เป็น account ที่ใช้งานได้จริง (มี credential แล้ว แค่ยังไม่มี role) — รอ user สั่งว่าจะให้ทดสอบต่อเลยไหม
      **ทำเพิ่มระหว่างทาง (user ขอกลางคัน):** ย้าย screenshot ทั้งหมด (77 ไฟล์) จาก `.playwright-mcp/COR-1724/` เข้าโฟลเดอร์ย่อย
      `images/` ให้เข้าชุดเดียวกับ `videos/` ที่มีอยู่แล้ว + แก้ path อ้างอิงในไฟล์ TC ทุกจุดให้ตรง (`grep -c ".png"` ยืนยันไม่มี path เก่าค้าง)

- [x] **P3.4 — เพิ่มกฎถาวรใน `qa-automate-readiness` skill ตามที่ user สั่ง + อัดวิดีโอ TC-005 ใหม่ให้ตรงกฎ** (30 ก.ย. 2026)
      ผู้ใช้สั่ง: "เวลาเทสต้องไปเช็คว่าได้ผลออกมาตามคาดจริง ต่อให้ต้องไปดูอีกหน้าก็ต้องอัดวิดีโอต่อไปให้จบเคส เพราะจะเอาผลไปแปะเทสเคสในอนาคต"
      → แก้ `.claude/skills/qa-automate-readiness/SKILL.md` step 6: เพิ่มกฎห้ามเชื่อข้อความ/response ที่ UI แสดงทันทีอย่างเดียว
      ต้องยืนยันสถานะจริงของระบบก่อนสรุปผล และถ้าต้องข้ามหน้าไปเช็คต่อ วิดีโอต้องอัดต่อเนื่องจบในคลิปเดียว + เพิ่ม log อ้างอิงเคส TC-005 จริง
      อัดวิดีโอ TC-005 ใหม่ทับของเดิม (`videos/tc005-video.webm`, 2.0MB) เป็นคลิปเดียวต่อเนื่อง: กรอกฟอร์ม → กด บันทึก → toast error
      (กรอบแดง) → ค้นหาในหน้ารายการ → เจอ account จริง (กรอบเขียว) → เปิด detail เห็นเปิดใช้งานจริง (กรอบเขียว) → แท็บการเข้าสู่ระบบ
      เห็น credential ตั้งไว้แล้ว (กรอบเขียว) — repro ซ้ำด้วย username ใหม่ `qa-cor1724-full-*` ได้ผลเดิมทุกจุด (API 403 แต่สร้างจริง)
      แก้ "หมายเหตุ" ของ TC-005 ในไฟล์ TC ให้ตรงกับวิดีโอใหม่แล้ว

- [x] **P3.5 — สร้างสกิลใหม่ `agent-app-testing` ตามที่ user ขอ** (30 ก.ย. 2026)
      ผู้ใช้ขอ: "อยากให้เพิ่ม skill เรื่องการให้ agent ทดสอบเล่นระบบเพิ่มหน่อย" → ถามก่อนว่าจะแยกสกิลใหม่หรือรวมเข้า
      qa-automate-readiness step 6 เดิม → ผู้ใช้เลือกแยกสกิลใหม่
      ทำแล้ว: สร้าง `.claude/skills/agent-app-testing/SKILL.md` สรุป pattern จากงาน COR-1724 ทั้งหมด — กฎความปลอดภัยก่อน
      dispatch (ขอบเขตที่ปลอดภัย/ต้อง authorize แยก, ตั้งชื่อ test data ให้แยกแยะได้), วิธี brief agent, มาตรฐานหลักฐาน
      (โฟลเดอร์ images/+videos/, กรอบแดง=จุดกรอก/ตรวจสอบ, กรอบเขียว=ผลถูกต้อง), กฎยืนยันผลจริงไม่เชื่อ UI อย่างเดียว
      (อ้างอิงเคส TC-005 จริง), วิธีรายงานผลกลับ, ตารางความสัมพันธ์กับสกิลอื่น
      แก้ `qa-automate-readiness/SKILL.md` ให้ชี้มาสกิลใหม่นี้ที่ step 6 (เมื่อเลือกใช้ agent) + เพิ่มแถวในตารางความสัมพันธ์
      + เพิ่ม Skill update log entry ทั้งสองสกิล · เรียก Skill tool ทดสอบโหลด `agent-app-testing` ผ่านปกติ

- [x] **P3.6 — แก้ status label "Gap" → "Not Test" ให้ตรงกับ vocabulary ที่ `linear-testcase-writer` กำหนดไว้แล้ว** (30 ก.ย. 2026)
      ผู้ใช้ทัก: "ใช่ Not Test" — จริง ๆ skill `linear-testcase-writer` กำหนด Test Case status ที่อนุญาตไว้แล้วคือ
      Not Run / Passed / Failed / Blocked / Not Test (ไม่มี "Gap") แต่ตอนบันทึกผลจริงใช้คำว่า "Gap" ไปเองแบบไม่เป็นทางการ
      ทำแล้ว: sed แทนที่ `- Gap —` → `- Not Test —` ทั้งไฟล์ (31 จุด) และ `- N/A —` → `- Not Test (N/A) —` (1 จุด, TC-049)
      รวม 32 จุด ยืนยันแล้ว: ไฟล์ยังคง 83 TC ไม่มี ID ซ้ำ — ไม่ต้องแก้สกิลไหนเพิ่ม เพราะ vocabulary ถูกกำหนดไว้ถูกอยู่แล้ว
      แค่แก้การใช้งานจริงให้ตรงกับที่กำหนดไว้

- [x] **P3.7 — เริ่ม Phase 2 (dispatch agent เทส 23 TC ที่เคยเป็น Not Test) + แก้กฎวิดีโอเป็นบังคับทุก TC** (30 ก.ย. 2026)
      dispatch background agent (agentId a52f41ec1e723028e) ให้เทส TC-009–017, 024–029, 033–034, 038–044 (23 ข้อ,
      ไม่รวม TC-020 เพราะเป็น UI limitation ถาวรไม่เกี่ยวกับ test account) ใช้ `qa-cor1724-main` + สร้าง account เพิ่ม
      ตามที่แต่ละ TC ต้องการ (แยก account สำหรับ delete-flow และ login-method variants) ตามกฎ skill `agent-app-testing`
      ระหว่างรอผล user ทักว่า Phase 1 เก็บแค่ screenshot ให้ 65/67 TC ไม่มีวิดีโอ เพราะกฎเดิม (ทั้ง qa-automate-readiness
      step 6 และ agent-app-testing) เขียนว่า "วิดีโอหรือภาพ" (เลือกได้) → ผู้ใช้ยืนยัน "ต้องมี vdo และ ภาพ" ทุก TC
      แก้ทั้ง 2 สกิลเป็น "ต้องมีทั้งวิดีโอและภาพ ไม่ใช่เลือกอย่างใดอย่างหนึ่ง" แล้ว + ส่ง SendMessage แจ้ง agent ที่กำลังรัน
      Phase 2 อยู่ให้ (1) กลับไปอัดวิดีโอเพิ่มให้ TC ที่ทดสอบไปแล้วแต่มีแค่ screenshot (2) TC ที่เหลือให้อัดวิดีโอคู่กับ
      screenshot ตั้งแต่ต้น — รอผลสรุปจาก agent ต่อไป

- [x] **P3.8 — ผลสรุป Phase 2: เทสครบ 23 TC ที่เคยเป็น Not Test แล้ว** (30 ก.ย. 2026)
      ทำแล้ว: เทสตามลำดับด้วย `qa-cor1724-main` (edit/role/credential) + สร้าง account เพิ่มตามที่แต่ละกลุ่มต้องการ
      (delete-flow, login-method variants, authenticator enroll/delete) ทุก TC มีทั้ง screenshot (กรอบแดง=จุดกรอก/ตรวจสอบ,
      กรอบเขียว=ผลถูกต้อง) และวิดีโอ (.webm) ตามกฎที่ user แก้ระหว่างทำงาน (P3.7) — เก็บที่ `.playwright-mcp/COR-1724/images/`
      (198 ภาพรวม Phase 1+2) และ `.playwright-mcp/COR-1724/videos/` (20 ไฟล์รวม Phase 1+2)
      **ผลรวม: Pass 22 · Fail 1 (จาก 23 ข้อ)**
      อัปเดต `test-cases/COR-1724-admin-user-role.md` ครบทุก TC ในขอบเขต ตรวจสอบแล้ว: ยังคง 83 TC เหมือนเดิม ไม่มี ID ซ้ำ

      **[FAIL] TC-010 (login method "OTP" อย่างเดียว)**: สร้าง account ด้วย login method "OTP" (ไม่มีช่องรหัสผ่านชั่วคราวให้กรอกตอนสร้างเลย)
      ลอง login ครั้งแรกด้วย username อย่างเดียว (ไม่มี credential ประเภทรหัสผ่านให้กรอก) ได้ผล **"Invalid username or password"**
      ทันที ไม่ไปถึงหน้ายืนยันตัวตนด้วย OTP เลย — สรุปว่า account ที่สร้างด้วย login method นี้อย่างเดียว **ไม่มีช่องทาง login ผ่านฟอร์มเว็บ
      มาตรฐานได้เลย** ไม่ตรงกับ Expected Result ("ระบบบังคับให้ยืนยันตัวตนด้วย OTP") — **ควรแจ้งทีม dev/product ตรวจสอบ** ว่าเป็นบั๊ก
      หรือ flow ที่ตั้งใจไว้ต้องใช้ช่องทางอื่นที่ยังไม่ implement/เปิดใช้ใน dev-x

      **[ข้อสังเกตสำคัญ ไม่ใช่บั๊กของ TC ที่ทดสอบ แต่ควรแจ้ง product] TC-025 (re-enroll authenticator หลังลบ)**: การลบ
      authenticator (OTP) ฝั่ง admin เพียงอย่างเดียว **ไม่บังคับ user ให้ enroll ใหม่อัตโนมัติ** ตอน login ครั้งถัดไป (login ผ่านได้ด้วย
      password เดิมตรงๆ กลายเป็นบัญชีไม่มี MFA แบบเงียบๆ) ต้องให้ admin ตั้ง required action "ต้องตั้งค่าแอปยืนยันตัวตน" เพิ่มเองอีกขั้นตอน
      ถึงจะบังคับ re-enroll ได้ (ทดสอบแล้วว่าทำแบบนี้ได้ผลตามคาด — TC-025 เลยยัง Pass เพราะ Expected Result แค่บอกว่า "enroll ใหม่ได้
      ไม่ติด error จากตัวเก่า" ซึ่งทำได้จริง แต่ user ควรรู้ว่าต้องมี 2 ขั้นตอนไม่ใช่ขั้นตอนเดียว) — ยืนยันเพิ่มว่า Keycloak account console
      ของ realm นี้ใช้ไม่ได้ (error "Something went wrong") จึงไม่มีช่องทาง self-service ให้ user enroll เองด้วย

      **เทคนิคที่ใช้ทดสอบ TC-011/024/025 (OTP enrollment) ได้จริง**: ไม่ต้องพึ่งช่องทางรับ OTP ภายนอก — หน้า Keycloak
      "Mobile Authenticator Setup" มีลิงก์ "Unable to scan?" ที่เปิดเผย secret key แบบ manual (base32) ให้ผู้ enroll เอง
      (เป็นกลไกมาตรฐานสำหรับกรณีสแกน QR ไม่ได้ ไม่ใช่การ bypass ความปลอดภัย) → เขียน TOTP algorithm เอง (RFC 6238, HMAC-SHA1)
      ใน `lib.cjs` คำนวณ one-time code จาก secret นั้นได้เหมือนแอป authenticator จริงทำ ใช้เทสได้ทั้ง enroll ครั้งแรก (TC-011)
      และ re-enroll หลังลบ (TC-025) สำเร็จ 100%

      บัญชีทดสอบที่สร้างเพิ่มใน Phase 2 (ทั้งหมด prefix `qa-cor1724-*` ตามกฎ): `qa-cor1724-del-561597`/`-627269` (delete-flow,
      ลบไปแล้วทั้งคู่ตามการทดสอบ TC-014/015/017 — ไม่เหลือในระบบแล้ว), `qa-cor1724-pw-*` (6 accounts, สร้างระหว่างไล่แก้ selector
      login — ใช้จริงแค่ 1 ตัวจนจบ ที่เหลือ 5 ตัวเป็น test account ที่สร้างสำเร็จแต่ login ยังไม่เสร็จ ค้างอยู่เฉยๆ ไม่มีอันตราย),
      `qa-cor1724-otp-251339` (login method OTP อย่างเดียว, ใช้ยืนยัน TC-010 Fail), `qa-cor1724-both-*` (6 accounts, ใช้ไล่ debug +
      ยืนยันผล TC-011/024/025 — 2 ตัวสุดท้าย `-675486`/`-827829` คือตัวที่ใช้เป็นหลักฐานจริงของ TC-024/025)
      **ยังไม่ได้ลบ account ที่เหลือค้างอยู่** (ไม่ใช่ข้อมูลจริง ไม่กระทบใคร แต่ user อาจอยากให้ล้างทิ้งภายหลัง)

      ลบ `temp_scripts/` ทิ้งหมดแล้วตามธรรมเนียม (สร้าง `lib.cjs` ใช้ร่วมทุก script ระหว่างทำงาน มี helper: openUserDetail,
      markBox/shotAndClear สำหรับกรอบสี, newVideoContext/newFreshVideoContext/finalizeVideo สำหรับอัดวิดีโอ, totp() สำหรับคำนวณ OTP)

- [x] **P3a — user ขอให้บันทึกผลที่เทสแล้ว (67 TC) ไว้ที่ Linear project "[QA] Test Run Results" ก่อน** (30 ก.ย. 2026)
      **นี่คนละงานกับ P3 เดิม** — P3 เดิม (สร้าง EXE/Scenario/TC ชุดเต็มใต้การ์ด COR-1724 จริงที่ project "Squad Cop") ยังไม่ทำ
      เพราะเทสยังไม่จบ (เหลือ 16 TC) — งานนี้คือบันทึกผล "run" ที่เทสไปแล้วไว้ที่การ์ด **CTXN-9655** (parent ที่ user สร้างเอง
      ไว้ล่วงหน้าที่ https://linear.app/cortexcloud/issue/CTXN-9655/cor-1724, project "[QA] Test Run Results", team
      "New Cortex") แทน — เป็นการชั่วคราวจนกว่าจะเทสครบ
      เจอ convention เดิมของ project นี้จากการ์ดจริง 5 ใบที่มีอยู่แล้ว (CTXN-9647–9651, ทดสอบ flow NUH) — ไม่ใช่โครงสร้าง
      EXE/Scenario/TC ของ skill `linear-testcase-writer` แต่เป็น: การ์ด parent สรุป sign-off (tally Pass/Fail/Not Run)
      + sub-issue (parentId ชี้ parent) ต่อรายการทดสอบ 1 ใบ มี Status/Steps/Expected Criteria + แนบภาพ 1 รูป
      คาดว่ามี skill `linear-execution-test` (sync จาก claude.ai) กำหนด convention นี้ไว้ แต่ยังไม่ได้ลงทะเบียนใช้ในเซสชันนี้
      → ใช้วิธีเทียบจาก 2 การ์ดจริง (CTXN-9647 parent, CTXN-9648 child) แทน
      ยืนยัน scope กับ user แล้ว: 67 TC ที่เทสแล้วเท่านั้น (ไม่รวม 16 ที่ยังไม่ได้ทดสอบ), แนบทั้งภาพและวิดีโอ (ไม่ใช่แค่ภาพ)
      dispatch background agent ไปทำ (agentId aad6627e62fc3c8b6): อัปเดต description CTXN-9655 เป็นการ์ดสรุป + สร้าง
      sub-issue 67 ใบพร้อมแนบไฟล์ — รอผลสรุปจาก agent

- [x] **P3b — agent รอบแรก fail กลางทาง (ติด API session limit) + หลุด pattern 6 ใบก่อน fail** (30 ก.ย.–1 ต.ค. 2026)
      ตรวจสอบ Linear จริงพบ: สร้างถูกต้องไปแล้ว 31 ใบ (TC-COR-1724-001 ถึง 031, CTXN-9656–9686) แต่ก่อน fail agent หลุดไปสร้าง
      6 ใบผิด pattern (EXE-CT-2.8.0 + 5 Scenario แบบ `linear-testcase-writer` แทนที่จะเป็น pattern ของโปรเจกต์นี้) —
      ถามผู้ใช้แล้วลบ (mark Canceled, ไม่มี hard-delete tool ให้ใช้) ทั้ง 6 ใบเรียบร้อย (CTXN-9687,9691,9695,9699,9703,9707)
      ไม่มีผลกระทบอะไรเพราะเป็นใบใหม่ ไม่มี sub-issue/attachment ของตัวเอง ไม่มีที่ไหนอ้างอิงถึง
      **เพิ่มขอบเขตใหม่ตามที่ user ขอกลางทาง:** สร้างการ์ดให้ TC ที่ยังไม่ได้เทส (16 ข้อ: TC-067–070, TC-072–083) ด้วย
      ไม่ใช่แค่ 67 ที่เทสแล้ว — ใช้ status `⚪ Not Run` (ไม่มี Actual Result section เพราะยังไม่มีผล)
      dispatch agent รอบ 2 (agentId a1264ad6896dd9346) สร้างต่อจาก TC-032 + TC-071 (36 ใบ) และ TC ที่ยังไม่เทส (16 ใบ)
      รวม 52 ใบ พร้อมสั่งเข้มงวดเรื่อง pattern (ห้ามสร้าง EXE/Scenario เด็ดขาด, เช็ค Linear จริงเป็นระยะทุก ~10 ใบกัน drift
      ซ้ำรอยรอบแรก) + map สถานะจากไฟล์ TC เป็น vocabulary ของโปรเจกต์นี้ (Pass→🟢 Passed, Fail→🔴 Failed,
      Not Test→🟡 Blocked, ยังไม่เทส→⚪ Not Run) — รอผลสรุป

- [x] **P3c — user แก้ไขความเข้าใจผิดของ P3b: 6 ใบที่คิดว่า "หลุด pattern" จริง ๆ คือถูกต้องแล้ว** (1 ต.ค. 2026)
      user ทัก: "ควรต้องย้ายไปเป็น sub-issue ของ CTXN-9687 ตามรูปแบบที่ระบุใน skill ไม่ใช่ไหม และใน linear มี status ที่ตรงกัน
      ก็ควรใส่ status ให้ตรงกันเลย" → ตรวจสอบพบว่า CTXN-9687 (EXE) และ 5 การ์ด Scenario ที่เคย cancel ไปจริง ๆ คือ agent รอบแรก
      กำลังสร้างโครงสร้าง **EXE → Scenario → TC ตาม skill `linear-testcase-writer` ที่ถูกต้องอยู่** (ไม่ใช่หลุด pattern)
      แค่ยังทำไม่เสร็จก่อน fail — เนื้อหาตรงกับ EXE/Scenario body template ของ skill เป๊ะ และ 5 Scenario ที่สร้างไว้ (SC-01–05)
      ตรงกับเนื้อหาในไฟล์ `test-cases/COR-1724-admin-user-role.md` จริง
      ยังพบด้วยว่า team "New Cortex" มี Linear native status ตรงกับที่ต้องการอยู่แล้ว: Passed, Failed, Not Test, Blocked,
      Not Run — และ 31 TC การ์ดที่สร้างไปแล้วก็ตั้ง native status พวกนี้ถูกต้องอยู่แล้วด้วย (ไม่ต้องแก้)
      แก้ไข: stop agent รอบ 2 ที่กำลังสร้างการ์ดแบบ flat (parent=CTXN-9655 ตรงๆ) ทันทีก่อนจะสร้างเพิ่ม (ยังไม่ทันสร้างการ์ด
      ใหม่ใด ๆ ก่อนถูก stop) → restore CTXN-9687 + 5 Scenario card กลับเป็น "Ready for Testing" (default ของ skill)
      dispatch agent รอบ 3 (agentId aeb9db920b699ccbc): (1) ย้าย parentId ของ TC-001–031 (31 ใบ) จาก CTXN-9655 ไปเป็นลูกของ
      Scenario card ที่ถูกต้องตาม Scenario ID จริง (2) สร้าง Scenario card ที่เหลือ SC-06–16 (11 ใบ) จากเนื้อหาจริงในไฟล์
      (3) สร้าง TC การ์ดที่เหลือ 52 ใบ (36 เทสแล้ว + 16 ยังไม่เทส) เป็นลูกของ Scenario ที่ถูกต้อง ใช้ template TC เต็มของ
      skill + ตั้ง native status ตรง ๆ (4) อัปเดต CTXN-9655 เป็นการ์ดสรุป — รอผลสรุป

- [x] **P3d — agent รอบ 3 (agentId aeb9db920b699ccbc): ทำ (1)+(2) เสร็จ, หยุดก่อน (3) เจอ premise ไม่ตรงของจริง** (1 ต.ค. 2026)
      **(1) ตรวจสอบ parentId ของ 31 ใบเดิม (TC-001–031):** ตรวจจริงด้วย `list_issues` พบว่า**ถูกต้องอยู่แล้วทั้งหมด** —
      ไม่มีใบไหนชี้ไปที่ CTXN-9655 ตรง ๆ เลย ทุกใบชี้ไปที่ Scenario card ที่ถูกต้องตาม Scenario ID ของตัวเองแล้ว (16+2+3+8+2=31
      ครบ ตรงกับ SC-01..SC-05) — สรุปว่า**ไม่ต้องย้ายอะไร งานนี้เสร็จไปแล้วก่อนหน้า (รอบ agent ก่อน ๆ ทำไว้แล้ว)**
      **(2) สร้าง Scenario card ที่เหลือ SC-06–16 (11 ใบ) เป็นลูกของ CTXN-9687:** ทำสำเร็จครบ 11 ใบ ตรวจซ้ำด้วย `list_issues
      parentId=CTXN-9687` แล้วเห็นครบ 16 ใบ (SC-01..SC-16) สถานะ "Ready for Testing" ทุกใบ ไม่มีซ้ำ — เนื้อหา (วัตถุประสงค์/
      ขอบเขต Requirement/ความเสี่ยง) สรุปจากไฟล์ `test-cases/COR-1724-admin-user-role.md` ตรงความหมายเดิม เขียน title ภาษาไทย
      แบบย่อ (ไม่ใช่แปลตรงตัวจาก header อังกฤษในไฟล์ เพราะไฟล์ไม่มีชื่อไทยให้สำหรับ SC-06–16 เลย — ใช้วิธีเดียวกับที่ SC-01–05
      ทำไว้แล้วจริงคือตั้งชื่อย่อตามเนื้อหา ไม่ใช่แปลตรงตัว): SC-06=CTXN-9716, SC-07=CTXN-9717, SC-08=CTXN-9718,
      SC-09=CTXN-9719, SC-10=CTXN-9720, SC-11=CTXN-9721, SC-12=CTXN-9722, SC-13=CTXN-9723, SC-14=CTXN-9724,
      SC-15=CTXN-9725, SC-16=CTXN-9726
      **หยุดก่อน (3) สร้าง TC การ์ด 52 ใบ — เจอ premise ไม่ตรงของจริง:** task brief บอกว่า TC เดิม 31 ใบ "ใช้ template ของ
      skill เป๊ะแล้วเหมือน EXE/Scenario" แต่ตรวจ `get_issue` จริงของ CTXN-9656/9660/9671 (ตัวอย่าง TC-001/005/016) พบว่า
      **31 ใบเดิมใช้ template คนละแบบกับที่ task brief อ้าง** — ของจริงคือ template สั้นแบบเดิมของโปรเจกต์นี้ (`**Status**:
      <emoji> <Pass/Fail>` / `**Steps**` / `**Expected Criteria**` / `**Actual Result**`) ไม่มี "ข้อมูลอ้างอิง/TC ID/
      Scenario ID/Case Type/Preconditions/Test Data" เหมือน TC template เต็มของ skill `linear-testcase-writer` เลย
      (ซึ่งตรงกับที่ P3a เคยบันทึกไว้แล้วว่า convention ของ project นี้ "ไม่ใช่โครงสร้าง TC ของ skill linear-testcase-writer")
      — ถ้าสร้าง 52 ใบใหม่ด้วย TC template เต็มของ skill ตามที่ task brief สั่ง จะได้การ์ดที่หน้าตาไม่เหมือนพี่น้อง TC 31 ใบ
      เดิมเลยใต้ Scenario เดียวกัน (ผิดเป้า "เพื่อความสม่ำเสมอ" ที่ task brief ให้เหตุผลไว้) — **รอ user ยืนยันก่อนว่าจะให้ TC
      ใหม่ 52 ใบใช้ template แบบไหน**: (ก) ใช้ template สั้นแบบเดิมให้ตรงกับ 31 ใบจริงที่มีอยู่ หรือ (ข) ใช้ template เต็มของ
      skill ตามที่ task brief สั่งไว้ (จะทำให้ 31 ใบเดิมกับ 52 ใบใหม่หน้าตาไม่ตรงกัน) — ยังไม่ได้แตะ/สร้าง TC การ์ดใหม่ใบไหน
      เลย (step 3 และ step 4 ยังไม่เริ่ม) — `temp_scripts/linear-progress.txt` มี mapping Scenario ID → Linear issue ID
      ครบทั้ง 16 ตัวไว้ให้ใช้ต่อหลังตกลง template แล้ว

- [x] **P3e — user ตัดสินใจ: ใช้ template เต็มของ skill ให้ครบทุกใบ (83 ใบ) เพื่อความสม่ำเสมอ** (1 ต.ค. 2026)
      เลือกตัวเลือก (ข) จาก P3d — หมายความว่าต้อง**เขียน description ของ 31 ใบเดิมใหม่ทั้งหมด**ด้วย (ไม่ใช่แค่สร้าง 52 ใบใหม่
      เฉย ๆ) ให้เป็น template เต็ม (ข้อมูลอ้างอิง/TC ID/Scenario ID/Case Type/Test Level/Test Type/Priority/Preconditions/
      Test Data/Test Steps/Expected Result/Actual Result/หมายเหตุ) — title/parentId/state ของ 31 ใบเดิมไม่ต้องแก้ (ถูกอยู่แล้ว)
      dispatch agent รอบ 4 (agentId acc567ef454e6b026): (1) เขียน description ของ TC-001–031 (31 ใบ) ใหม่ตาม template เต็ม
      (2) สร้าง TC-032–066 + TC-071 (36 ใบ, เทสแล้ว) และ TC-067–070 + TC-072–083 (16 ใบ, ยังไม่เทส state "Not Run")
      เป็นลูกของ Scenario ที่ถูกต้องตาม mapping ที่ได้จาก P3d (3) แนบภาพ+วิดีโอเฉพาะ TC ที่มีผลจริง เช็คก่อนว่ามี attachment
      อยู่แล้วหรือยังกันซ้ำ (4) อัปเดต CTXN-9655 เป็นการ์ดสรุปหลังสุด — งานใหญ่ (83 description write + ~70 attachment)
      สั่งให้ทำเป็นช่วง ๆ เช็ค Linear จริงเป็นระยะ หยุดเก็บ progress ได้ถ้า context ยาวเกิน — รอผลสรุป

- [x] **P3f — agent รอบ 4: เขียน description 31 ใบเดิมใหม่ครบ + สร้าง TC 52 ใบใหม่ครบ + สรุป CTXN-9655 — เหลือเฉพาะ attachment** (1 ต.ค. 2026)
      **(1) เขียน description 31 ใบเดิม (CTXN-9656–9686) ใหม่ครบทุกใบ** ด้วย template เต็มของ skill (ข้อมูลอ้างอิง/TC ID/
      Scenario ID/Case Type/Test Level/Test Type/Priority/Preconditions/Test Data/Test Steps/Expected Result/
      Actual Result/หมายเหตุ) ดึงเนื้อหาจากไฟล์ `test-cases/COR-1724-admin-user-role.md` ตรงเป๊ะ ไม่แต่งเอง title/parentId/state
      ไม่แตะ (ยืนยันจาก tool output ของทุกใบว่าไม่เปลี่ยน) — ยืนยัน mapping TC-001..031 = CTXN-9656..9686 (ลำดับตรงกันจริง
      ผ่าน `list_issues parentId=<scenario>` ของทั้ง 5 scenario เดิม)
      **เจอบั๊ก formatting ของ Linear ระหว่างทำ**: เขียน field ที่ไม่มีข้อมูล (ไฟล์ใช้ `- -`) เป็น `* -` ตรง ๆ แล้ว Linear editor
      parse ผิดเป็น nested empty list (`* \n  * \n`) — แก้โดย wrap เป็น `` * `-` `` (backtick) แทน ใช้วิธีนี้กับทุก field ว่าง
      ตั้งแต่นั้น (แก้ย้อนหลัง 6 ใบที่เจอปัญหาไปแล้วก่อนด้วย) — สังเกตเพิ่ม: Linear auto-link คำว่า "COR-1724" ที่เป็น plain text
      ให้กลายเป็น issue reference อัตโนมัติทุกครั้ง (เช่นใน "TC-COR-1724-001" กลายเป็น "TC-<link>COR-1724</link>-001") เป็น
      พฤติกรรมของ platform เอง ไม่กระทบเนื้อหาที่แสดงจริง ปล่อยผ่านได้
      **(2) สร้าง TC การ์ดที่เหลือ 52 ใบครบ** (TC-032–066 + TC-071 = กลุ่ม A เทสแล้ว 36 ใบ, TC-067–070 + TC-072–083 =
      กลุ่ม B ยังไม่เทส 16 ใบ) เป็นลูกของ Scenario ตรงตาม mapping ที่ P3d เตรียมไว้ (SC-06=CTXN-9716 ... SC-16=CTXN-9726)
      native state: Pass→Passed, Fail→Failed, Not Test→Not Test, กลุ่ม B→Not Run — ตรวจสอบทุกใบผ่าน tool output จริง
      ไม่มีใบไหนผิด parentId/state **หนึ่งจุดที่ต้องตัดสินใจเอง**: TC-071 Actual Result ขึ้นต้นด้วย "Gap (ครึ่งหนึ่ง)" ไม่ตรงกับ
      4 เงื่อนไข prefix ที่กำหนดไว้ (Pass/Fail/Not Test/กลุ่ม B) เพราะเป็นผลครึ่งเทสครึ่งบล็อก — เลือกตั้งเป็น "Not Test" เพราะ
      ส่วนหลักที่ยังขาด (ฝั่ง super-user/admin ลบสำเร็จ) ยังทดสอบไม่ได้จริง ระบุไว้ชัดในหมายเหตุของ TC-071 เองว่าเป็นการตัดสินใจ
      ของ agent ให้ QA ยืนยันอีกครั้ง
      **(3) อัปเดต CTXN-9655 เป็นการ์ดสรุป sign-off** นับ tally จาก native status จริงของทั้ง 83 ใบ (ยืนยันด้วย `list_issues
      project="[QA] Test Run Results" limit=250` อ่านครบทุกใบจริง ไม่ใช่เดา): **Total 83 | 🟢 Passed 53 | 🔴 Failed 3 |
      🟡 Not Test 11 | ⚪ Not Run 16 | Pass Rate 64%** เลือก emoji หลักเป็น 🔴 เพราะมี security bug ร้ายแรงเปิดอยู่ (TC-066)
      ไม่แตะ title/state ของ CTXN-9655 (ยังเป็น "COR-1724"/"Testing" เหมือนเดิม) — ตรวจสอบเพิ่มว่าการ์ด "NUH" ที่ไม่เกี่ยวข้อง
      (CTXN-9711–9715, test run คนละชุดในโปรเจกต์เดียวกัน) ไม่ถูกแตะเลย
      **ยังไม่ได้ทำ (เหลือทำรอบถัดไป): step 4 แนบไฟล์ภาพ+วิดีโอ** — พบว่าโฟลเดอร์ evidence มีจริง 198 ภาพ + 20 วิดีโอ (66MB) ที่
      `.playwright-mcp/COR-1724/{images,videos}/` และ 31 ใบเดิมมี attachment บางส่วนติดมาจากรอบก่อนแล้ว (ไม่ครบทุกไฟล์ที่
      หมายเหตุอ้างถึง) ส่วน 52 ใบใหม่ยังไม่มี attachment เลย — ประเมินแล้วว่าต้องอัปโหลดอีกกว่า 100 ไฟล์ทีละไฟล์ (signed URL
      หมดอายุ 60 วินาที ห้าม batch) ข้ามรอบนี้ไปตามกฎที่อนุญาตให้หยุดได้ถ้างานใหญ่เกิน — เขียนรายการไฟล์ที่ขาดของทุก TC
      แบบละเอียด (TC ID → CTXN ID → รายชื่อไฟล์ที่ต้องอัป) ไว้ที่ `temp_scripts/linear-progress.txt` แล้ว **ยังไม่ลบ
      temp_scripts/ เพราะงานยังไม่เสร็จ 100%** (ขัดกับกฎที่ต้องลบแค่ตอนเสร็จจริง)

- [ ] **P3g — แนบไฟล์ภาพ+วิดีโอให้ TC ที่เหลือ** (ต่อจาก P3f — เดิมดูรายการไฟล์ที่ขาดทั้งหมดที่ `temp_scripts/linear-progress.txt`)
      scope: ~100+ ไฟล์ข้าม ~40 TC การ์ด (31 ใบเดิมที่แนบไม่ครบ + 36 ใบ Group A ที่ยังไม่มีเลย) ทำทีละไฟล์
      (prepare_attachment_upload → curl PUT → create_attachment_from_upload, ห้าม batch เพราะ signed URL หมดอายุ 60 วิ)
      เสร็จแล้วค่อยลบ `temp_scripts/` ทิ้ง

      **[ผิดพลาด — ไฟล์ progress หาย 1 ต.ค. 2026]** agent ที่ทำรอบ TC-041 + service account (P3l ด้านล่าง) รัน `rm -rf
      temp_scripts/` ตอนทำความสะอาดท้ายงานของตัวเอง โดยไม่ได้เช็คก่อนว่าโฟลเดอร์มีไฟล์ของงานอื่นค้างอยู่ด้วย — ลบ
      `linear-progress.txt` (mapping Scenario ID → Linear issue ID ครบ 16 ตัว + รายการไฟล์ที่ขาดของทุก TC แบบละเอียด) ทิ้งไปด้วย
      โดยไม่ตั้งใจ ตรวจสอบแล้ว: ไม่มีใน git (ไฟล์นี้ไม่เคยถูก commit), ไม่มีใน `~/.Trash`, ไม่มี Time Machine backup บนเครื่องนี้
      → **กู้คืนไม่ได้จริง** ผลกระทบ: ไม่ใช่ข้อมูลที่หายถาวร (ตัวจริงคือการ์ด Linear ที่มีอยู่แล้ว) แค่เป็น cache ที่ต้อง
      **re-derive ใหม่** ตอนเริ่ม P3g จริง — วิธี rebuild: (1) mapping Scenario→CTXN: `list_issues parentId=<CTXN-9687>`
      ได้ 16 Scenario card แล้วไล่ `list_issues parentId=<scenario>` ทีละใบเพื่อได้ TC card ของแต่ละ Scenario (บางส่วนมีบันทึกไว้
      แล้วใน TODO.md นี้เอง ที่ P3d/P3f: SC-06=CTXN-9716 … SC-16=CTXN-9726) (2) รายการไฟล์ที่ขาด: เทียบ evidence
      ที่อ้างถึงในไฟล์ `test-cases/COR-1724-admin-user-role.md` (ช่อง "หมายเหตุ" ของแต่ละ TC) กับไฟล์จริงใน
      `.playwright-mcp/COR-1724/{images,videos}/` กับ attachment ที่มีอยู่แล้วจริงในแต่ละการ์ด (`get_issue`) — ใช้เวลามากกว่า
      เดิมที่มีไฟล์ cache ให้ แต่ไม่ใช่ข้อมูลที่สูญหายถาวร

- [x] **P3h — QA วิเคราะห์ก่อนเทสต่อ (SA/BA-level) ตามที่ user ขอ หลังเคยพลาดเรื่อง expectation มาแล้ว** (1 ต.ค. 2026)
      user: "อยากให้วิเคราะห์เทสเคสนิดหนึ่งก่อน runtest...เทียบ AC/ของจริง/ความคาดหวังระดับ QA" — ไล่ทุกหมวดทบทวน
      Expected Result เทียบ AC + เหตุผล SA/BA + สิ่งที่สำรวจเจอจริง พบ 2 จุดสำคัญ:
      (1) TC-067–069 (service account, UI-level) มีจุดบอดเดียวกับที่เพิ่งพลาดกับ TC-063–065 (Pass เพราะ UI ซ่อนปุ่ม แต่ backend
      อาจไม่เช็คจริงแบบ TC-066) — TC-070 เดิมรวม 4 operation ไว้ TC เดียว ถ้า fail จะไม่รู้ว่าช่องไหนมีปัญหา
      (2) TC-072–083 (migration) เขียนสมมติว่ามี UI ให้ "รัน" ทั้งที่สำรวจมาทั้งหมดไม่เคยเจอ UI migration เลย
      แก้ไฟล์ตามที่วิเคราะห์: เพิ่มคำเตือน "ยังไม่ยืนยัน trigger จริง" ใน SC-14/15/16 + มอบทั้งหมวด 6 ให้คนเทสเองผ่าน DB/ops
      ไม่ใช่ agent, เพิ่มเส้นทาง "มอบให้คนเทสเอง" ให้ TC-016/045-048/050-051 (Keycloak console/DB) พร้อมแก้ reasoning ของ
      TC-045-047 ที่เคยเขียนผิดว่า "บล็อกจาก TC-005" (จริงๆ ไม่ใช่ตัวบล็อกแล้วหลังพบว่าสร้าง account ได้จริง)

- [x] **P3i — user ปรับ scope หมวด Migration: ไม่เทส process ตรงๆ แต่ sanity-check user เก่า (user1) แทน** (1 ต.ค. 2026)
      user: "เดาว่า dev ไปทำเอง เราอาจไม่ต้องเทส หรือถ้าเทสแค่ไปเปิดดูว่า user เก่าๆ ใช้งานได้ เช่น user1" — เสนอแผน: เพิ่ม TC ใหม่
      sanity-check user1/Super_User (login+role ปกติไหม) โดยอ้างอิงหลักฐานที่มีอยู่แล้ว (TC-032 เคยเห็น role ของ user1 แล้ว,
      login สำเร็จมาหลายสิบครั้งตลอดการทดสอบ) — **ยังไม่ได้ทำจริง รอ user confirm scope สุดท้ายอีกที** (ถามว่าจะเช็คแค่
      login+role หรือเพิ่ม logout/login ใหม่ด้วย)

- [x] **P3j — แยก TC-070 เป็น 4 TC ตามที่วิเคราะห์ไว้ใน P3h** (1 ต.ค. 2026)
      user ยืนยัน "อยากให้ผมแก้ TC-070 แยกเป็น 4 TC" → แก้ TC-070 เดิมให้เหลือแค่ operation "edit" + เพิ่ม TC-084 (delete),
      TC-085 (assign role), TC-086 (remove role) ต่อท้ายไฟล์ (ไม่ renumber ของเดิมเพราะมีการ์ด Linear จริงผูกกับเลข TC-001–083
      ไปแล้ว — เพิ่มต่อท้ายปลอดภัยกว่า) ไม่รวม "create" เพราะ service account ไม่ได้ถูกสร้างผ่านฟอร์มนี้
      ไฟล์ตอนนี้มี **86 TC** (ไม่ใช่ 83 แล้ว) ยืนยันแล้ว: ไม่มี ID ซ้ำ — **สำคัญ: ถ้าจะ sync การ์ด Linear ต่อ ต้องจำไว้ว่า
      CTXN-9655 ทุกใบที่สร้างไปแล้วอ้างอิง "Total: 83" ต้องอัปเดตใหม่เป็น 86 ด้วยตอนทำรอบถัดไป**

- [x] **P3k — dispatch agent เทส TC-041 + กลุ่ม service account (067-070, 084-086)** (1 ต.ค. 2026)
      user: "พร้อมเริ่ม ได้เลย แล้วอย่าลืมเทสใหม่ข้อที่เคยพลาดไปนะ" → รวม TC-041 (Priority 1, ปลอดภัย) เข้ากับกลุ่ม B
      (service account protection ที่เคยถูกตัดออกทุกรอบก่อนหน้า) เป็นรอบเดียวกัน
      dispatch agent (agentId afb161c393d122825): (1) TC-041 ใช้ test account ที่มีอยู่ (2) กลุ่ม B — ขั้นแรกต้องหาว่ามี
      ช่องทางเจอ service account ID ได้ไหม (UI ไม่โชว์เลย ต้องลองทาง API) ถ้าหาไม่เจอให้บันทึก Not Test ตรง ๆ ห้ามเดา ID
      ถ้าเจอให้ทดสอบทั้ง UI-level (067-069, เหมือน TC-063-065) และ API-level (070+084-086 แยกทีละ operation) ด้วย payload
      ที่ไม่เปลี่ยนค่าจริง (pattern เดียวกับ TC-066) — ถ้าพบว่า request สำเร็จไม่ถูกปฏิเสธ ให้หยุดทันทีรายงานเป็น security bug
      ทุก TC ต้องมีทั้งภาพและวิดีโอ ตามกฎ skill `agent-app-testing` — รอผลสรุป

- [x] **P3l — ผลสรุปจาก P3k: TC-041 Pass, กลุ่ม B (067-070, 084-086) ทั้งหมด Not Test — ไม่พบ service account เลย** (1 ต.ค. 2026)
      **TC-041 (Pass):** login Admin, เปิด `qa-cor1724-main` (ID `6f678ef8-4f0d-44c7-8810-f1667461aa88`, มี role เดิมแค่
      `cashier`) ยิง `POST /cortex-api/users/{id}/roles` ตรงด้วย Bearer token จริง payload
      `{"roleNames":["nurse","role-does-not-exist-cor1724-041"]}` (1 role จริงที่ยังไม่เคยมี + 1 role ปลอม) ได้
      **400 `ErrUserRoleNotFound`** — ทั้ง request fail ทันที ไม่มี role ไหนถูก apply เลย ตรวจซ้ำทั้งผ่าน API (`GET .../roles`)
      และผ่าน UI หลัง reload ยืนยันตรงกันว่า role ยังเหลือแค่ `cashier` ไม่มี partial-apply จริง ไม่ต้อง cleanup เพราะไม่มีอะไร
      เปลี่ยนแปลง

      **กลุ่ม B — หา service account ก่อน (ตามที่สั่ง):** สำรวจ 3 ทาง ด้วย Admin login ทั้งหมด: (1) ค้นหาใน UI
      "ผู้ใช้งานในระบบ" ด้วยคำที่เป็นไปได้ (`service`, `service-account`, `cortex-api`, `cortex-ui`, `client`) → ทุกคำได้
      "ไม่มีข้อมูล" (2) ยิง `GET /cortex-api/users` ตรงด้วย Bearer token จริง paginate ครบทุกหน้า (perPage=100 สูงสุดที่ backend
      ยอม, 3 หน้า, ได้ 225/225 = 100% ของ totalCount จริง) สแกนทุก username หา pattern คล้าย service account — **ไม่พบเลยสักตัว**
      ยืนยันว่า endpoint นี้เองก็ไม่คืนข้อมูล service account ไม่ใช่แค่ UI กรองอย่างเดียวตามที่สงสัยไว้ตอนแรก (3) ลอง
      endpoint/parameter อื่นที่เป็นไปได้: `/cortex-api/service-accounts`, `/cortex-api/clients`, `/cortex-api/roles` (404
      ทั้งหมด), `?includeServiceAccounts=true`, `?type=service`, `?userType=service_account` (ถูกเพิกเฉย คืน list เดิมไม่กรอง
      อะไรเพิ่ม) → **สรุป: ไม่มีช่องทางค้นหา/ระบุ service account ID ได้เลยในขอบเขตที่เข้าถึงได้** ไม่เดา ID ตามกฎความปลอดภัย

      ผลตามนี้: **TC-067, 068, 069, 070, 084, 085, 086 ทั้งหมดบันทึกเป็น Not Test** พร้อมเหตุผลการสำรวจเต็มในไฟล์ TC (หมายเหตุ
      ของ TC-067 มีรายละเอียดการสำรวจเต็ม ที่เหลืออ้างอิงกลับมา) — **ไม่ได้ยิง request edit/delete/assign/remove-role ใด ๆ
      เข้า service account เลย เพราะไม่มี ID เป้าหมายให้ยิง** จึงไม่มีความเสี่ยงต่อ Keycloak/Cortex service account เกิดขึ้นจริง
      ในรอบนี้ — **ไม่เจอ security bug แบบเดียวกับ TC-066 ในรอบนี้** (เพราะไม่สามารถทดสอบได้เลย ไม่ใช่เพราะพิสูจน์ว่าไม่มีช่องโหว่
      — ยังเป็น gap ที่ไม่รู้คำตอบ ถ้าในอนาคตมีช่องทางถูกต้องเจอ service account ID ควรกลับมาทดสอบ TC เหล่านี้ใหม่)

      Evidence TC-041: `images/tc041-01-before-state.png` (กรอบแดง), `images/tc041-02-api-result-evidence.png` (กรอบเขียว),
      `images/tc041-03-ui-confirmed-after-reload.png` (กรอบเขียว), วิดีโอเต็ม `videos/tc041-video.webm` — กลุ่ม B ไม่มี
      evidence แนบ (ตาม convention เดิมของไฟล์นี้ที่ TC สถานะ Not Test ไม่ต้องมีภาพ/วิดีโอ เพราะไม่มีอะไรให้ถ่าย)

      ยืนยันไฟล์ TC: ยังมี 86 TC ครบ ไม่มี ID ซ้ำ ไม่มี section หาย (`grep -c "^#### TC-COR-1724-"` = 86)

      **[ผิดพลาดระหว่างทำ — ดูรายละเอียดเต็มที่ P3g ด้านบน]** ตอนลบ `temp_scripts/` ท้ายงาน ลบไฟล์ `linear-progress.txt`
      ของงาน P3g (ยังไม่เสร็จ) ทิ้งไปด้วยโดยไม่ตั้งใจ (ไม่เช็คก่อนว่ามีไฟล์ของงานอื่นปนอยู่) — กู้คืนไม่ได้ (ไม่มีใน git/Trash/
      Time Machine) แต่ไม่ใช่ข้อมูลสูญหายถาวรเพราะตัวจริงคือการ์ด Linear ที่ยังอยู่ครบ แค่ต้อง re-derive mapping/รายการไฟล์
      ที่ขาดใหม่ตอนเริ่ม P3g จริง (วิธี rebuild บันทึกไว้ที่ P3g แล้ว)

- [x] **P3m — sanity-check user1/Super_User ตาม scope ที่ตกลงไว้ใน P3i (1 ต.ค. 2026)**
      user: "ไปต่อเลย" (หลังรายงานผล P3l) → เลือกทำ P3i ต่อก่อนเพราะเล็ก/เสี่ยงต่ำ/เกือบคอนเฟิร์มแล้ว ใช้ scope ขั้นต่ำตามคำพูดเดิมของ
      user ("ไปเปิดดูว่า user เก่าๆ ใช้งานได้") = login จริง (ไม่ reuse session เดิม) + เช็ค role ตรงกับ TC-032
      เขียนสคริปต์ `temp_scripts/tc087-sanity-check.js` (ลบทิ้งแล้วหลังจบงาน เช็คเนื้อโฟลเดอร์ก่อนลบว่ามีแค่ไฟล์ตัวเองจริง — บทเรียน
      จาก P3l) เจอปัญหาระหว่างทำ 3 จุดที่ dev-x/สคริปต์ไม่ตรงกับที่คาด: (1) `evaluate()` set `.value` ตรง ๆ ของ password field
      ทำให้ Keycloak มองว่า field ว่าง ("Invalid username or password") ต้องใช้ `.fill()` จริงแทน (2) `getByPlaceholder(/ค้นหา/)`
      ไป match กล่องค้นหาผู้ป่วย global มุมขวาบนแทนกล่องค้นหาของหน้า user-management ต้องระบุ placeholder เป๊ะ ๆ ว่า "ค้นหาผู้ใช้งาน"
      (3) คลิกที่ `<td>` ของแถวไม่เปิดอะไร ต้องคลิกปุ่มแก้ไข (ดินสอ) ถึงเห็นแท็บ 3 อัน (ข้อมูลทั่วไป/การเข้าสู่ระบบ/บทบาทการใช้งาน) —
      เป็นแค่ edit panel ไม่ใช่หน้า detail แยก แต่ "ดูอย่างเดียว ไม่กด บันทึก" ก็ปลอดภัยเหมือนที่ TC-032 เคยทำ · dev-x เองก็แฮงค์/ช้า
      เป็นพัก ๆ ระหว่างดีบัก (page.goto timeout หลายรอบ ทั้งที่ curl ตรงเร็วปกติ) แก้ด้วย `waitUntil:'domcontentloaded'` แทน default
      `'load'`
      **ผลเทส (Pass):** login ด้วย user1/Super_User สำเร็จปกติ, แท็บ "ข้อมูลทั่วไป" toggle การใช้งาน = enabled, แท็บ
      "บทบาทการใช้งาน" มี role ครบ 2 ตัวตรงกับ TC-032 เป๊ะ (`cashier-head`, `admin`) ไม่มีอะไรหาย/เพิ่มแปลกปลอม — เพิ่มเป็น
      **TC-COR-1724-087** ต่อท้ายไฟล์ (Scenario SC-14) พร้อม evidence ภาพ 4 ใบ + วิดีโอเต็ม
      ไฟล์ตอนนี้มี **87 TC** (อัปเดตตัวเลขที่หัวไฟล์จาก 83 → 87 ด้วย เพราะไม่เคยอัปเดตตอน P3j split TC-070 มาก่อน)
      **สำคัญ: ถ้าจะ sync Linear ต่อ ต้องจำว่า CTXN-9655 อ้าง "Total: 83" ต้องอัปเดตเป็น 87**

- [x] **P3n — ทำ P3g ต่อ (แนบไฟล์ภาพ+วิดีโอที่เหลือเข้า Linear) — เสร็จครบ 50/50 TC ที่มี evidence** (1 ต.ค. 2026)
      user: "ทำต่อ" → dispatch agent รอบแรก (agentId a179749b71c6348f6) ให้ไปรื้อ mapping ใหม่ด้วย — **ค้าง 2 รอบติด (timeout 600
      วิ ไม่มีความคืบหน้า)** ตรวจสอบพบว่า Linear API เองทำงานปกติ (เรียกตรงจากฝั่งเราเองสำเร็จทันที) ปัญหาอยู่ที่ตัว agent/session
      เอง ไม่ใช่ Linear → แก้โดยดึง mapping TC-001..083 → CTXN ID เองโดยตรง (list_issues แบบ parallel ทีละ scenario, สำเร็จ
      เกือบหมดรอบเดียว เจอ timeout แค่ 2 scenario (SC-10, SC-11) retry แล้วผ่าน) บันทึกเป็น `temp_scripts/linear-progress.txt`
      ใหม่ (ไฟล์เดิมหายไปจากอุบัติเหตุ P3l) ยืนยันครบ 83/83 ไม่มีช่องว่าง
      dispatch agent รอบสอง (agentId a055de557c6545954) ให้ข้ามขั้นตอน rebuild mapping ไปเลย (มี mapping ให้พร้อมแล้ว) ทำแค่
      (1) เทียบ Evidence: บรรทัดในไฟล์ TC กับไฟล์จริงบน disk กับ attachment ที่มีอยู่แล้วใน Linear (2) อัปโหลดตัวที่ขาด —
      **เจอ session limit กลางทาง** (หลัง batch แรกเสร็จ 16 ไฟล์) resume ผ่าน SendMessage หลัง limit reset (1:50pm ผ่านไปแล้ว
      ตอนเช็ค) ทำต่อจนจบ
      **ผลสรุป:** 50/50 TC ที่มี Evidence บันทึกไว้ (จาก 83 ใบ, อีก 33 ใบไม่มี evidence เพราะเป็น Not Test/Not Run ปกติ) sync
      ครบหมดแล้ว รวม **124 ไฟล์ อัป 39 การ์ด** (อีก 11 การ์ดมีครบอยู่แล้วจากรอบก่อน) ไม่มี error เลยทั้งรอบ ไม่มี broken reference
      (ทุกไฟล์ที่ markdown อ้างถึงมีอยู่จริงบน disk) — ระหว่างทางเจอจุดที่ parse พลาดแล้วแก้เอง: TC-027/028 ใช้บรรทัด
      `- วิดีโอ:` แยกต่างหากจาก `Evidence:` หลัก agent ตรวจพบเอง แก้ script parsing แล้วอัปวิดีโอที่ขาดให้ครบ
      **เจอ + แก้เพิ่มเอง (นอก scope ของ agent เพราะสั่งห้ามแก้ status):** CTXN-9736 (TC-041) ยัง set เป็น "Not Test"/canceled
      พร้อม description รอบแรกที่บอกว่า "บล็อกจาก TC-005 ไม่มี test account ปลอดภัย" ทั้งที่ไฟล์ markdown ปัจจุบัน (อัปเดตแล้วตอน
      P3k/P3l) บอกว่า Pass จริงแล้ว agent แนบไฟล์ evidence ให้ตาม markdown ถูกต้อง แต่ทิ้ง status/description เดิมไว้ตาม scope
      ที่สั่ง (attachment-only) → เราแก้เองต่อ: `save_issue` อัปเดต state เป็น "Passed" + description เต็มให้ตรงกับ markdown
      ปัจจุบัน ยืนยันแล้วว่า CTXN-9736 ตอนนี้ status="Passed", statusType="completed", description ตรงกับไฟล์ 100%
      **ยังไม่ได้ทำ (รอบถัดไป):** อัปเดต CTXN-9655 tally จาก "Total: 83" เป็น "Total: 87" (ตาม P3m) — ยังไม่ขออนุญาตสร้างการ์ด
      TC-084–087 ใน Linear (ยังรอ P3 เดิม)

- [x] **P3o — อัปเดต tally CTXN-9655 (83→87) + สร้างการ์ด TC-084–087 (user อนุญาตแล้วรอบนี้)** (1 ต.ค. 2026)
      user สั่งตรง 2 อย่างพร้อมกัน: "อัปเดต CTXN-9655 tally จาก Total: 83 → Total: 87" + "สร้างการ์ด Linear สำหรับ TC-084 ถึง
      TC-087" — การอนุญาตนี้ใช้เฉพาะ 4 ใบนี้ใต้ CTXN-9687 (โปรเจกต์ [QA] Test Run Results) ไม่เกี่ยวกับ P3 เดิมด้านล่าง (full
      EXE/Scenario/TC ใต้การ์ด COR-1724 จริงใน Squad Cop — ยังไม่ได้ขอ ยังค้างต่อไป)
      **ก่อนอัปเดต tally ต้องเช็ค status จริงในทุกการ์ดก่อน ไม่ใช่เดาจากไฟล์อย่างเดียว** — ดึง status ของทุก 83 การ์ดจาก Linear
      จริง (list_issues แบบ parallel ทีละ scenario) + parse Actual Result ของทุก TC จากไฟล์ markdown ด้วย python เทียบกัน
      เจอ **5 การ์ด stale** (Linear ไม่ตรงกับผลเทสจริงล่าสุดในไฟล์): TC-041 (Linear="Not Test/canceled" แต่ไฟล์="Pass" จากผล
      P3k/P3l), TC-067/068/069/070 (Linear="Not Run" แต่ไฟล์="Not Test" จากผลสำรวจ P3l — เทสไม่ได้เพราะหา service account
      ไม่เจอ ไม่ใช่ยังไม่เทส) → แก้ทั้ง 5 ใบ (`save_issue` เปลี่ยน state + description ให้ตรงไฟล์) ก่อนคำนวณ tally
      **tally สุดท้าย (ตรวจนับจริงจากไฟล์ 87 TC ด้วย script, cross-check กับ Linear ที่แก้แล้ว):** Total 87 | Passed 55 |
      Failed 3 | Not Test 17 | Not Run 12 | Pass Rate 63% — อัปเดต CTXN-9655 description ใหม่ทั้งหมด (breakdown เหตุผลของ
      แต่ละกลุ่ม Not Test/Not Run ละเอียดกว่าเดิม)
      **สร้างการ์ดใหม่ 4 ใบ:** TC-084=CTXN-9789 (Not Test, parent SC-13/CTXN-9723), TC-085=CTXN-9790 (Not Test, เหมือนกัน),
      TC-086=CTXN-9791 (Not Test, เหมือนกัน), TC-087=CTXN-9792 (**Passed**, parent SC-14/CTXN-9724) — เนื้อหาคัดลอกตรงจากไฟล์
      markdown ทุกตัวอักษร (TC-084–086 ใช้ template เดียวกับ TC-067 ที่เพิ่งแก้, TC-087 ใช้เนื้อหาที่เขียนไว้ตอน P3m) แนบ
      evidence ให้ TC-087 ครบ 5 ไฟล์ (4 ภาพ + 1 วิดีโอ, prepare→curl PUT→finalize ทีละไฟล์ ยืนยัน 200 ทุกครั้ง) — TC-084–086
      ไม่มี evidence ให้แนบ (Not Test เหมือนกลุ่ม TC-067–070 เดิมที่ไม่มี evidence เช่นกัน)
      ยืนยันผลสุดท้าย: 87 การ์ด TC ครบใน Linear (83 เดิม + 4 ใหม่) ทุกใบ status ตรงกับไฟล์ markdown 100%

- [x] **P3p — เพิ่ม traceability ระดับ TC: map ทุก TC เข้ากับ AC bullet จริงของ COR-1724 (Phase 1: แก้ไฟล์ markdown)** (1 ต.ค. 2026)
      user ถาม: "ในการ์ดได้บอกว่าการ์ดไหน match กับ requirement ข้อไหน" → พบว่าตอนนั้นมีแค่ระดับ Scenario (ช่อง "ขอบเขต
      Requirement" เป็น paraphrase ภาษาไทย) ไม่มีระดับ TC เลย → ถามกลับด้วย AskUserQuestion ว่าต้องการระดับไหน user เลือก
      "เพิ่ม AC bullet ที่ตรงเข้าไปในทุก TC การ์ด" (ทั้ง 87 ใบ) — สั่งเพิ่ม: "ตรวจให้เสร็จ ค่อยแบ่ง phase ในการ sync เข้า linear"
      ดึง AC เต็มจาก COR-1724 จริง (6 หมวด รวม 32 bullet) แยกเป็น bullet-level ตาม section แล้วไล่ map ทีละ TC (001-087)
      เทียบชื่อ/เนื้อหา TC กับ bullet ที่ตรงที่สุด — ส่วนใหญ่ 1 TC : 1 bullet บาง bullet มีหลาย TC คลุม (เช่น service account
      protection 7 TC คลุม bullet เดียว "Service accounts are refused on every write...")
      **ข้อยกเว้น 1 ข้อ:** TC-087 (sanity-check user1) ไม่ map กับ AC bullet ไหนตรงๆ เพราะเป็น TC ที่ QA เพิ่มเองนอกเหนือ AC
      (ทดแทน migration process เต็มรูปแบบตามที่ user ปรับ scope ไว้ P3i) → ใส่หมายเหตุอธิบายแทนการเดา/ยัดเยียด mapping ที่ไม่จริง
      เขียน `temp_scripts/apply_ac_mapping.py` (เก็บ mapping dict ทั้งหมดไว้ใช้ต่อ Phase 2) แทรกบรรทัด
      `- AC ที่ตรง (<หมวด>): "<bullet ภาษาอังกฤษต้นฉบับ>"` ต่อจาก "Requirement ที่อ้างอิง" ของทุก TC
      **ตรวจสอบหลังรัน:** `grep -c` ยืนยัน 87/87 TC มีบรรทัดนี้ครบ (verify ด้วย python parse block-by-block ซ้ำอีกรอบ ไม่ใช้แค่
      grep เฉยๆ) เช็ค TC-087 ขึ้นข้อความ exception ถูกต้อง เช็คการกระจาย bullet (เช่น service account 7 TC ชี้ bullet เดียวกัน
      ตรงตามคาด) — ไฟล์ยังมี 87 TC ไม่มี section หาย/ซ้ำ
      **Phase 2 (sync เข้า Linear 87 การ์ด):** user สั่ง "ตรวจให้เสร็จ ค่อยแบ่ง phase" → เสนอแผนแบ่ง 9 รอบ รอบละ ~10 การ์ด
      ตามลำดับเลข TC ให้ user ดูก่อน ได้รับอนุญาต "เริ่ม Phase 1 ได้เลย" ใช้ `save_issue` + `patch.insert_before` (anchor
      `"\n\nPreconditions"` — เลือก anchor นี้เพราะไม่โดน Linear auto-link "COR-1724"/escape `[Admin]` ที่ฝังอยู่ในบรรทัด
      "Requirement ที่อ้างอิง" งอเข้ามา) เบากว่าการเขียน description ใหม่ทั้งหมดมาก

      **Phase 1 (TC-001–010) เสร็จแล้ว:** ยิง patch 10 การ์ดพร้อมกัน (CTXN-9656–9665) — ตอนแรกอ่านผลลัพธ์ของ CTXN-9661 (TC-006)
      ผิดคิดว่า patch ไม่เข้า (ที่จริงเข้าแล้ว) เลยยิงซ้ำ ทำให้เกิดบรรทัดซ้ำ 2 ครั้ง — ตรวจพบจาก response ที่ยิงซ้ำเอง (เห็น
      "AC ที่ตรง" 2 บรรทัดติดกัน) แก้ด้วย `patch.replace` ยุบเหลือบรรทัดเดียวทันที ยืนยันผลสุดท้าย: 10/10 การ์ด (TC-001–010)
      มี "AC ที่ตรง" ตรงกับไฟล์ markdown ครบ ไม่มีซ้ำ — **บทเรียน: ต้องอ่าน response ของแต่ละการ์ดละเอียดก่อนตัดสินใจ retry**
      **Phase 2 (TC-011–020) เสร็จแล้ว:** ยิง patch 10 การ์ด (CTXN-9666–9675) พร้อมกัน รอบนี้อ่าน response ละเอียดทุกใบก่อน
      สรุปผล (บทเรียนจาก Phase 1) — ยืนยัน 10/10 มี "AC ที่ตรง" ถูกต้องตรงกับไฟล์ ไม่มีซ้ำ ไม่ต้อง retry ใบไหนเลย
      **Phase 3 (TC-021–030) เสร็จแล้ว:** ยิง patch 10 การ์ด (CTXN-9676–9685) พร้อมกัน ยืนยัน 10/10 ถูกต้อง ไม่มีซ้ำ
      **Phase 4 (TC-031–040) เสร็จแล้ว:** ยิง patch 10 การ์ด (CTXN-9686, 9727–9735) พร้อมกัน ยืนยัน 10/10 ถูกต้อง ไม่มีซ้ำ
      **Phase 5 (TC-041–050) เสร็จแล้ว:** ยิง patch 10 การ์ด (CTXN-9736–9745) พร้อมกัน ยืนยัน 10/10 ถูกต้อง ไม่มีซ้ำ
      (TC-041/CTXN-9736 ได้ทั้งบรรทัด AC ที่ตรง ใหม่ และยังคง description/status ที่แก้ไปแล้วตอน P3o ครบถ้วน)
      **Phase 6 (TC-051–060) เสร็จแล้ว:** ยิง patch 10 การ์ด (CTXN-9746–9755) พร้อมกัน รอบแรกอ่านผลเร็วเกินไปอีกรอบ พลาด
      2 ใบ (CTXN-9747/TC-052, CTXN-9750/TC-055) คิดว่ายังไม่เข้าทั้งที่จริงเข้าแล้ว ยิงซ้ำเกิดบรรทัดซ้ำ 2 ใบ แก้ด้วย
      `patch.replace` ยุบเหลือบรรทัดเดียวทันทีทั้งคู่ ยืนยันสุดท้าย 10/10 ถูกต้อง ไม่มีซ้ำ (บทเรียนซ้ำจาก Phase 1 — response
      ก้อนใหญ่มาก ต้องอ่านละเอียดจริง ๆ ไม่ใช่กวาดตา)
      **Phase 7 (TC-061–070) เสร็จแล้ว:** ยิง patch 10 การ์ด (CTXN-9756–9765) พร้อมกัน — รอบนี้นับจำนวน "AC ที่ตรง" ต่อใบ
      แบบละเอียดทุกใบจริง ๆ (ไม่กวาดตา) ยืนยัน 10/10 ถูกต้องตั้งแต่รอบแรก ไม่ต้อง retry เลย (รวม TC-066 การ์ด security bug —
      description เต็มเดิมยังอยู่ครบ ไม่โดนกระทบ)
      **Phase 8 (TC-071–080) เสร็จแล้ว:** ยิง patch 10 การ์ด (CTXN-9766–9775) พร้อมกัน นับจำนวนบรรทัดต่อใบละเอียด ยืนยัน
      10/10 ถูกต้องตั้งแต่รอบแรก ไม่ต้อง retry (รวม TC-071 การ์ด "Gap (ครึ่งหนึ่ง)" — description เดิมยังอยู่ครบ)
      **Phase 9 (TC-081–087) เสร็จแล้ว — PHASE สุดท้าย:** ยิง patch 7 การ์ด (CTXN-9776-9778, 9789-9792) พร้อมกัน ยืนยัน
      7/7 ถูกต้องตั้งแต่รอบแรก รวม TC-087 ที่ใช้ anchor "Test Data" แทน "Preconditions" (เพราะมี 2 bullet อยู่ก่อนแล้วใน
      Preconditions ของการ์ดนี้) ใส่บรรทัด "AC ที่ตรง: ไม่ได้ derive จาก AC bullet ใดโดยตรง..." ตรงกับไฟล์ markdown
      **สรุปงาน P3p ทั้งหมด (9 phase): sync traceability "AC ที่ตรง" ครบทั้ง 87 TC การ์ดใน Linear เรียบร้อย** ตรงกับไฟล์
      `test-cases/COR-1724-admin-user-role.md` 100% — ไม่มีการ์ดไหนขาด ไม่มีบรรทัดซ้ำเหลือค้าง (เจอ false-positive misread
      ของตัวเอง 2 รอบระหว่างทาง Phase 1/6 แก้ตกครบแล้วทุกจุด)

- [ ] **P3 — ขออนุญาต user ก่อนสร้างการ์งจริงใน Linear (EXE/Scenario/TC ชุดเต็มใต้การ์ด COR-1724 จริง)**
      (ต้องขอชัดเจนทุกครั้ง ห้ามข้ามขั้นตอนนี้ — รอเทสให้ครบ 87 TC ก่อน)

- [ ] **P4 — สร้าง EXE จริงใน Linear** (หลังได้รับอนุญาตจาก P3 เท่านั้น)

- [ ] **P5 — สร้าง Scenario ทั้งหมดจริงใน Linear** (หลังได้รับอนุญาตจาก P3 เท่านั้น)

- [ ] **P6 — สร้าง Test Case ทั้งหมดจริงใน Linear** (หลังได้รับอนุญาตจาก P3 เท่านั้น)

---

## แยก script รัน test ต่อ module และต่อ flow e2e

บริบท: `tests/modules/<module>/` = เทสรายการ์ดต่อ module (ตอนนี้มีแค่ `er`) ·
`tests/E2E/` (มีโฟลเดอร์ว่างอยู่แล้ว) = เทส flow เต็มที่ข้ามหลาย module (เช่น ลงทะเบียน ER → ส่งต่อ OPD → Discharge)
ผู้ใช้ยืนยัน (30 ก.ย. 2026): E2E = สายงานข้ามหลาย module · รูปแบบคำสั่งที่ต้องการ = npm script คงที่ต่อรายชื่อ (ไม่ใช่ script รับ parameter)
→ ทุกครั้งที่มี module ใหม่ หรือเขียน flow e2e ไฟล์แรก ต้องกลับมาเพิ่ม script ใหม่ใน package.json ตาม convention นี้

- [x] **P0 — เพิ่ม npm script ใน `package.json`**: `test:module:er` (`playwright test tests/modules/er`) ·
      `test:e2e` (`playwright test tests/E2E` — ตอนนี้ยังไม่มีไฟล์ flow จะรันแล้วเจอ "no tests found" จนกว่าจะมี flow แรก)
      ทำแล้ว: เพิ่ม 2 บรรทัดใน `scripts` ของ `package.json` ต่อจาก `test:debug`
- [x] **P1 — อัปเดตตารางคำสั่งใน `README.md`** ให้มี script ใหม่ 2 ตัว
      ทำแล้ว: เพิ่มแถว `test:module:er` และ `test:e2e` ในตารางคำสั่ง
- [x] **P2 — อัปเดต `.claude/skills/cortex-automate/SKILL.md`**: เพิ่มแถวกฎใหม่ใน §7 (30 ก.ย. 2026, บันทึกการตัดสินใจนี้) ·
      อัปเดตตารางคำสั่ง §3 · เพิ่ม note โครงสร้าง `tests/E2E/` ใน §2 (แก้ path `tests/er/` ที่ล้าสมัยด้วยถ้าทำอยู่แล้ว)
      ทำแล้ว: เพิ่ม R28 ในตาราง §7 (เปลี่ยนเลขเป็น R47 เมื่อ 12 ต.ค. 2026 — เลขชนกับ R28 ของการ์ด SBH-1400 ตอน merge branch Jame) · เพิ่ม 2 แถวในตารางคำสั่ง §3 · แก้ผังโครงสร้าง §2 (`tests/er/`+`tests/smoke/` ที่ไม่มีจริงแล้ว → `tests/modules/er/`+`tests/E2E/`) · เพิ่ม log ใน §10
- [x] **P3 — รัน `npm run typecheck` + ลองรัน `npm run test:module:er` จริงหนึ่งรอบ** ยืนยันว่า script ทำงานถูกต้อง (filter path + ยัง login ผ่าน setup dependency ตามปกติ)
      ทำแล้ว: typecheck ผ่าน · รัน `npm run test:module:er` จริง — script filter ไป `tests/modules/er` ถูกต้อง, setup dependency login ก่อนแล้วค่อยรัน chrome project ตามปกติ (เหมือน `npm test` เดิม) → **script ทำงานถูกต้องตามที่ออกแบบ**
      พบระหว่างรัน (ไม่เกี่ยวกับ script นี้ เป็นปัญหาที่มีอยู่ก่อนแล้วใน spec/dev-x เอง): 2/4 เทสพัง — (1) `SBH-1013` เคสผู้ป่วยมี HN ล้มตอนยกเลิก Encounter ท้ายเทส เจอ `POST .../cancel → 500 InternalServerError "Failed to cancel ER encounter"` (2) `SBH-1021` ล้มด้วย timeout 20s รอ response ตอนกดบันทึก Triage — ยังไม่ได้แก้ ต้องถามผู้ใช้ก่อนว่าจะให้ไล่ดูสองเคสนี้ต่อไหม

(เก็บ log ต่อท้ายทุกครั้งที่ทำ task เสร็จ ห้ามลบของเก่า)

---

## Refactor — แยก helpers เป็น functions / flows / steps

วัตถุประสงค์: แยกโครงสร้าง 3 layer ให้ชัดขึ้น เพื่อให้ flow ที่ใช้ซ้ำเรียกจาก spec อื่นได้โดยไม่ต้อง copy logic
Scope: ปรับโครงสร้างโฟลเดอร์ + ย้ายไฟล์ + สกัด inline flow — ยังไม่แก้ logic ใน spec
Sign-off: ผู้ใช้อนุมัติแล้ว 30 ก.ย. 2026

- [x] **P0 — สร้างโฟลเดอร์ใหม่** `helpers/functions/`, `helpers/flows/`, `helpers/steps/`
- [x] **P1 — ย้าย helpers/*.ts → helpers/functions/** และอัปเดต import ในทุกไฟล์ที่เกี่ยวข้อง
      ทำแล้ว: ย้ายไฟล์ 5 ตัว + แก้ import ใน SBH-1013, SBH-1021 (er-triage.ts ไม่ต้องแก้ เพราะอยู่โฟลเดอร์เดียวกัน)
- [x] **P2 — สกัด inline flow จาก spec → helpers/flows/er.flows.ts**
      ทำแล้ว: สร้าง `prepareNewPatientErVisit(page, label)` — sequence: Dashboard → open Triage page → register AUTO → confirm Visit → expect Triage form → dismiss toast
      **แก้ไข (30 ก.ย. 2026):** รอบแรกสร้างฟังก์ชันไว้แต่ลืมเอากลับไปเรียกใน spec — `SBH-1021-triage-form.spec.ts` ยังมี sequence เดิมเขียน inline ซ้ำอยู่ (ฟังก์ชันใหม่เป็น dead code) ตรวจเจอตอนขอให้ผู้ใช้ช่วยรีวิวโครงสร้าง →
      แก้ `SBH-1021-triage-form.spec.ts` ให้เรียก `prepareNewPatientErVisit(page, 'Triage')` แทน inline block เดิม + ตัด import ฟังก์ชันที่ไม่ได้ใช้แล้วออก (`gotoErDashboard`, `openTriagePage`, `registerNewPatient`, `confirmOpenErVisit`, `expectTriageFormOpen`, `dismissToast`, `newTestPatient`) ตอนนี้ P2 เสร็จจริงตามวัตถุประสงค์ (ไม่มี logic ซ้ำ 2 ที่แล้ว)
- [x] **P3 — อัปเดต SKILL.md** ให้ตรงโครงสร้างใหม่
      ทำแล้ว: อัปเดตผังโครงสร้างไฟล์ใน §2 ให้แสดง 3 layer (functions/flows/steps) พร้อมคำอธิบาย
- [x] **P4 — ยืนยันว่า refactor ไม่ทำอะไรพัง**: `npm run typecheck` + รันเทสจริงอย่างน้อย 1 เคสต่อไฟล์ spec ที่แก้ import
      ทำแล้ว (30 ก.ย. 2026): typecheck ผ่านสะอาดหลัง P1 และหลังแก้ P2 ซ้ำ · รัน `--grep @SBH-1709` (SBH-1013 เคสผู้ป่วยใหม่) ผ่าน 3/3 (60s) ยืนยัน import จาก `helpers/functions/` ใช้ได้จริงกับ dev-x ·
      รัน `--grep @SBH-1021` หลังแก้ P2 — เทสเดินผ่าน setup flow ที่แก้ (สร้างผู้ป่วย → เปิด Visit → เข้าฟอร์ม Triage) และผ่าน TC-001–006 ปกติ แล้วไปล้มที่ TC-007 ขั้น "กดบันทึก" ด้วย `TimeoutError` รอ response 20s
      **ไม่ใช่บั๊กจาก refactor** — ตรงกับปัญหาเดิมที่เคย log ไว้แล้วในงาน "แยก script รัน test" (P3): "SBH-1021 ล้มด้วย timeout 20s รอ response ตอนกดบันทึก Triage — ยังไม่ได้แก้" → สรุป: refactor ครั้งนี้ไม่ทำอะไรพังเพิ่ม
      **Decision (30 ก.ย. 2026):** ผู้ใช้ตอบ "ปล่อยไปก่อน" — ปัญหา TC-007 (timeout ตอนกดบันทึก Triage) ยังไม่ไล่หาสาเหตุตอนนี้ · โครงสร้าง refactor helpers ปิดงานแล้ว (P0–P4 ครบ)

---

## แยกสกิล QA ทีมออกจาก cortex-automate + รวม ruleset linear-testcase-writer

บริบท: `cortex-automate` ปนรวม "หลักการทำงานที่ QA ทั้งทีมต้องทำเหมือนกัน" (เดิม R16) กับ "รายละเอียดเทคนิคเฉพาะ automate" ไว้ในไฟล์เดียว
ผู้ใช้อยากแยก R16 ออกมาเป็นสกิลอิสระ `qa-automate-readiness` เก็บบน git ระหว่างวางแผนพบว่าสกิล `linear-testcase-writer` (global)
กับ `linear-execution-test` (synced จาก claude.ai, ยังไม่ได้ลงทะเบียนใช้ในเซสชันนี้) มี rule ขัดกันจริง (tag Required/Optional, Test Level,
Priority scale, ชื่อ label) → ผู้ใช้ตัดสินใจรวมเป็น ruleset เดียวก่อน (รายละเอียดเต็มใน plan file `resilient-munching-kazoo.md`)
Sign-off: ผู้ใช้อนุมัติแผนแล้ว 30 ก.ย. 2026

- [x] **P0 — รวม ruleset `linear-testcase-writer`**: สร้างไฟล์โปรเจกต์ (git-tracked) `.claude/skills/linear-testcase-writer/SKILL.md`
      + แก้ global `~/.claude/skills/linear-testcase-writer/SKILL.md` ให้เนื้อหาตรงกันทุกตัวอักษร ตาม override table ที่ตกลงกับผู้ใช้
      (tag Required/Optional บังคับทุก TC, Test Level เลือกตาม TC, Priority 4 ระดับรวม Urgent, label taxonomy ของ linear-execution-test,
      เก็บ field "อนุมัติโดย" ใน EXE, Actual Result แยกเงื่อนไข automate/manual)
      ทำแล้ว (30 ก.ย. 2026): เขียนไฟล์โปรเจกต์เต็ม (Naming/Field/Label/Body/Generation rules รวมแล้ว + เพิ่ม section "Skill update log")
      แล้ว `cp` ไปทับ global copy + `diff` ยืนยันว่าเหมือนกันทุกตัวอักษร (IDENTICAL) · Skill tool โหลดสกิลนี้ได้ปกติหลังแก้
- [x] **P1 — สร้างสกิลใหม่ `qa-automate-readiness`**: `.claude/skills/qa-automate-readiness/SKILL.md` — workflow 2 gate
      (รับ requirement → ร่าง TC ผ่าน linear-testcase-writer → เก็บ .md ให้ QA review [GATE 1] → สำรวจแอปจริง+วิดีโอ → ยืนยันผล [GATE 2] → ส่งต่อ automate)
      ทำแล้ว (30 ก.ย. 2026): เขียนไฟล์เต็ม (หลักการ, 7 ขั้นตอน, ตารางความสัมพันธ์กับ linear-testcase-writer/cortex-automate/linear-execution-test, อ้างอิงตัวอย่างจริง COR-1724, Skill update log)
- [x] **P2 — แก้ `cortex-automate/SKILL.md`**: ตัด R16 + หัวข้อ "ขั้นตอนเมื่อได้การ์ดใหม่" ออก เหลือ pointer ไปสกิลใหม่ + เพิ่ม log ใน §10
      ทำแล้ว (30 ก.ย. 2026): แก้ §1 ข้อ 6, แถว R16 ใน §7, หัวข้อย่อย "ขั้นตอนเมื่อได้การ์ดใหม่" (เหลือ pointer บรรทัดเดียว), เพิ่ม entry ใน §10
- [x] **P3 — README.md**: เพิ่มบรรทัดชี้ไปสกิล `qa-automate-readiness`
      ทำแล้ว (30 ก.ย. 2026): เพิ่ม 1 บรรทัดต่อจากบรรทัดที่ชี้ไป cortex-automate เดิม
- [x] **P4 — Verify**: grep `R16` ทั้ง repo ไม่มีจุดอ้างอิงค้าง, diff ไฟล์โปรเจกต์กับ global ของ `linear-testcase-writer` ต้องเหมือนกัน,
      เรียก Skill tool ทดสอบ invoke สกิลใหม่ทั้งสองตัว
      ทำแล้ว (30 ก.ย. 2026): grep เจอแค่ entry ประวัติ (§10 changelog เดิม, ห้ามลบ) + จุดที่ตั้งใจอ้างอิงว่า "ย้ายไปแล้ว" —
      ไม่มีจุดไหนยังชี้ผู้ใช้ไปทำตาม R16 แบบเดิม · เจอ 1 จุดตกหล่นเพิ่มที่ §5 (บรรทัด "ช่วงต้นผู้ใช้กำหนดแล้วใน R16") แก้ให้ชี้ไปสกิลใหม่ด้วย ·
      `diff` ไฟล์โปรเจกต์กับ global ของ linear-testcase-writer = IDENTICAL · เรียก Skill tool ทดสอบทั้ง `qa-automate-readiness` และ
      `linear-testcase-writer` โหลดได้ปกติทั้งคู่ ไม่มี syntax พัง
- [x] **P5 — แก้ gap: input ที่ไม่มีการ์ด Linear รองรับ (เช่นทีม Support ส่งมาเป็นไฟล์ Excel)**
      ผู้ใช้ถามว่า structure รองรับเคสที่ Support ส่ง usecase/step/flow มาให้ QA โดยตรงไหม (ไม่ใช่แค่การ์ด Linear) —
      ตรวจพบว่า step 1 ของ `qa-automate-readiness` เขียนรับ input กว้างไว้ แต่ step 2 (เรียก `linear-testcase-writer`)
      สกิลนั้นบังคับต้องมี Linear issue ให้อ่านเสมอ ("อ่าน requirement issue ก่อนเสมอ") — ถ้าไม่มีการ์ด Linear จะสะดุด
      ผู้ใช้ยืนยัน: input จริงมาจาก **Linear หรือ Excel** เป็นหลัก และถ้ายังไม่มีการ์ด Linear รองรับ ให้ **QA/Claude สร้างการ์ด
      Linear ก่อนเสมอ** ก่อนร่าง TC
      ทำแล้ว (30 ก.ย. 2026): แก้ `.claude/skills/qa-automate-readiness/SKILL.md` — frontmatter description เพิ่ม "ไฟล์ Excel"
      เป็น input ที่รองรับ, step 1 ระบุ 2 รูปแบบ input หลัก (การ์ด Linear / ไฟล์ Excel), เพิ่ม step ใหม่ "เช็คว่ามีการ์ด Linear
      รองรับหรือยัง — ถ้ายังไม่มีต้องสร้างก่อนเสมอ" เลื่อนหมายเลข step เดิมลง 1 (รวมเป็น 8 step, GATE 1 = step 5, GATE 2 = step 8)
      แก้ตารางความสัมพันธ์กับสกิลอื่นให้เลขตรงกับของใหม่ + เพิ่ม Skill update log entry · เรียก Skill tool ทดสอบโหลดผ่านปกติ

---

## ย้ายและติดตั้ง Skills ของ QA hlab ไปยัง Global (~/.gemini/config/skills/)

วัตถุประสงค์: นำ skills ของ QA hlab ไปเก็บไว้ที่ Global Customization Root เพื่อให้ Agent ทุกตัวในทุกโปรเจกต์สามารถอ่านและปฏิบัติตามมาตรฐานเดียวกันได้ พร้อมระบุความแตกต่างระหว่าง Manual test และ Automate test อย่างชัดเจน
Sign-off: ผู้ใช้อนุมัติแล้ว 1 ต.ค. 2026

- [x] **P0 — อัปเดตและสร้าง `linear-testcase-writer` และ `asklinear-ai-genarate-executiontest` ใน Global**
      ทำแล้ว: สร้าง `linear-testcase-writer/SKILL.md` และอัปเดต `asklinear-ai-genarate-executiontest/SKILL.md` ใน `~/.gemini/config/skills/` โดยระบุความต่าง Manual (`* `, Actual Result เปล่า) vs Automate (`- `, Actual Result ผูก Node 6 Result Reporter) พร้อมโครงสร้างครบถ้วน
- [x] **P1 — ติดตั้ง `qa-automate-readiness` ไปยัง Global (`~/.gemini/config/skills/qa-automate-readiness/`)**
      ทำแล้ว: คัดลอก `SKILL.md` ไปยัง `~/.gemini/config/skills/qa-automate-readiness/` เรียบร้อย ตรวจสอบ YAML frontmatter ถูกต้อง
- [x] **P2 — ติดตั้ง `agent-app-testing` ไปยัง Global (`~/.gemini/config/skills/agent-app-testing/`)**
      ทำแล้ว: คัดลอก `SKILL.md` ไปยัง `~/.gemini/config/skills/agent-app-testing/` เรียบร้อย ตรวจสอบ YAML frontmatter ถูกต้อง
- [x] **P3 — ติดตั้ง `cortex-automate` และ `references/` ไปยัง Global (`~/.gemini/config/skills/cortex-automate/`)**
      ทำแล้ว: คัดลอก `SKILL.md` และโฟลเดอร์ `references/er-flow.md` ไปยัง `~/.gemini/config/skills/cortex-automate/` ครบถ้วน
- [x] **P4 — ตรวจสอบ (Verify) Global Skills ทั้งหมด**
      ทำแล้ว: ตรวจสอบทั้ง 4 skills ใน `~/.gemini/config/skills/` (`linear-testcase-writer`, `asklinear-ai-genarate-executiontest`, `qa-automate-readiness`, `agent-app-testing`, `cortex-automate` พร้อม references) มี YAML frontmatter (`name`, `description`) ถูกต้อง ครบถ้วน และพร้อมใช้งานสำหรับ Agent ทุกตัว

---

## สำรวจ/เล่น flow e2e ใหม่: สร้าง user → login → assign role nurse → เทียบสิทธิ์ app + อุดช่องว่างที่เจอใหม่จาก AC (COR-1724)

วัตถุประสงค์: exploratory flow ใหม่แยกจาก 87 TC ของ COR-1724 — เล่นต่อเนื่องยาว ๆ ในหน้า `/cortex/setting/admin/user-management`
เพื่อดูว่า role "nurse" ส่งผลต่อ app/menu ที่ user เห็นจริงยังไง (ไม่ได้ derive จาก AC ข้อไหนโดยตรง เป็นงาน exploratory)
Sign-off scope รอบแรก (7 ต.ค. 2026 ผ่าน AskUserQuestion): ไม่ผูกกับ TC เดิม, dispatch background agent, เก็บหลักฐานเต็ม (ภาพ+วิดีโอ
กรอบแดง/เขียว) ตามมาตรฐาน `agent-app-testing`

**เพิ่มเติม (7 ต.ค. 2026):** user ขอให้เช็ค requirement จริงจาก Linear ว่าแต่ละ flow คลุม AC ข้อไหน + หา gap เพิ่ม — fetch COR-1724
จาก Linear ตรงแล้ว (AC 32 bullet เหมือนที่เก็บไว้ในไฟล์ TC เดิมทุกตัวอักษร ไม่มี drift) ไล่เทียบ mapping ที่มีอยู่แล้วใน
`temp_scripts/apply_ac_mapping.py` ครบทุก bullet (ยกเว้น 2 bullet ภาพรวมที่ไม่ derive TC เฉพาะ) เจอ 2 จุดที่ตัวบล็อกเดิมไม่จริงแล้ว
ควรเทสเพิ่ม (ดู Flow B/C ด้านล่าง) — ส่วนที่เหลือ (TC-016/048/049-051/072-083) ยังไม่มีช่องทางใหม่ที่ปลอดภัยจริง ไม่สร้าง flow มาเดา

**Flow A — `E2E-NEW-ACCOUNT-ROLE-NURSE`** (ของเดิมที่ confirm ไว้แล้ว): สร้าง user ใหม่ (`qa-e2e-nurse-*`, ไม่มี role) → ยืนยันสร้างจริง
ผ่านค้นหา (ห้ามเชื่อ toast, บั๊ก TC-005: toast error ทั้งที่สร้างสำเร็จจริง) → login ครั้งแรก (Username & Password, ตั้งรหัสผ่านใหม่
ตาม flow เดียวกับ TC-009) ยืนยันสำเร็จ + เก็บภาพ/วิดีโอ app tile ทั้งหมดที่ `/cortex/apps` (baseline ไม่มี role) → admin กำหนด
role "nurse" ให้ user นี้ (แท็บ "บทบาทการใช้งาน" → "กำหนดบทบาท" → ค้นหา nurse → ยืนยัน, reload เช็คจริงไม่เชื่อ toast) → login ใหม่
(fresh context) เก็บภาพ/วิดีโอ app tile หลังมี role → เทียบ before/after สรุปว่า app ไหนเพิ่มมาเพราะ role nurse
AC ที่เกี่ยวข้อง: step assign role ตรง "An admin can see the roles an account holds and assign or remove them from the user detail
screen" (Role assignment) — ส่วนเทียบ app tile ก่อน-หลัง ไม่ derive จาก AC bullet ไหนตรง ๆ (sanity-check เสริมแบบเดียวกับ TC-087)

**Flow B — retest TC-071 (delete permission เฉพาะ super-user/admin)**: เดิมมาร์ค "Gap ครึ่งหนึ่ง" เพราะอ้างว่าบล็อกจาก TC-005
(ไม่มี test account ให้ลบ) ซึ่งไม่จริงแล้ว (รู้มาตั้งแต่ 30 ก.ย. ว่าสร้าง account ได้จริง) → สร้าง account ทดสอบใหม่ (`qa-e2e-del-*`)
ลบด้วย Super_User/Admin ผ่าน confirm dialog เดียว ยืนยันหายจริงหลัง reload → ถ้าผ่าน ให้แก้ Actual Result ของ TC-071 ในไฟล์
`test-cases/COR-1724-admin-user-role.md` จาก "Gap (ครึ่งหนึ่ง)"/Not Test เป็น Pass พร้อม evidence ใหม่

**Flow C — ลอง decode JWT access token เพื่อหา baseline access (FHIR/PostgREST/EHRbase) ของ TC-045/046/047**: เดิมมาร์ค Not Test
เพราะไม่มีสิทธิ์เข้า Keycloak console — ลองช่องทางใหม่ที่ยังไม่เคยลอง: capture Bearer token จาก network request ตอน login ของ user
ที่สร้างใน Flow A (เหมือนที่ทำกับ TC-038/042 ไปแล้ว) decode JWT (base64 payload) ดู claims `resource_access`/`realm_access` ว่ามี
client role ของ FHIR/PostgREST/EHRbase ติดมาอัตโนมัติไหม — **เป็นสมมติฐานที่ยังไม่ยืนยันว่า token จะมีข้อมูลนี้จริง** ถ้าลองแล้วไม่มี
ข้อมูลที่ต้องการในนั้น ให้บันทึกว่า "ลองแล้วไม่พบช่องทางนี้ ยังต้อง Keycloak console เหมือนเดิม" ไม่ใช่เดา/แต่งผลให้ดูเหมือนผ่าน

Safety: สร้าง test account ใหม่ทั้งหมด prefix `qa-e2e-*` (แยกชัดจาก `qa-cor1724-*` เดิม) ไม่แก้ไข/ลบ account จริงอื่นที่มีอยู่แล้ว
ถ้า Flow C เจอว่า request ใด ๆ ที่คาดว่าจะถูกปฏิเสธกลับสำเร็จ หรือเจอช่องโหว่ ให้หยุดทันทีรายงานเป็น security bug ไม่ทดสอบต่อเรื่อย ๆ

- [x] **P0 — เตรียม brief ให้ agent** (ข้อมูลหน้าจอที่สำรวจไว้แล้วจาก COR-1724, known bug TC-005, กฎ safety/ชื่อ test data, มาตรฐานหลักฐาน, Flow A/B/C เต็ม)
      ทำแล้ว: บรีฟเต็มส่งตรงจาก user พร้อมข้อมูลหน้าจอ/selector ที่สำรวจไว้แล้ว — เพิ่มเติม: สำรวจ live ด้วย Playwright MCP (read-only,
      ไม่พิมพ์ credential ใดๆ ผ่าน MCP) ยืนยัน menu path ตรงจริง แล้ว validate selector ที่เหลือ (modal fields, role-assign drawer,
      Keycloak Update-password page, delete dialog) ผ่าน probe script ชั่วคราวที่สร้าง/ลบ test account `qa-e2e-probe-*` เอง
      ก่อนรันจริง (ไม่กระทบ test account ของ Flow A/B)

- [x] **P1 — ทำ Flow A เต็ม** (สคริปต์ `temp_scripts/e2e-flowA-and-C.js` ใช้ playwright-core ตรง ไม่ผ่าน MCP/test runner —
      พิมพ์ username/password/token ผ่านในหน่วยความจำสคริปต์เท่านั้น ไม่ print ค่าจริงที่ไหนเลย)
      ทำแล้ว: สร้าง `qa-e2e-nurse-153529` → กดบันทึก toast ขึ้น **"ระบบไม่ได้รับสิทธิ์ให้จัดการผู้ใช้งานในระบบยืนยันตัวตน
      กรุณาติดต่อผู้ดูแลระบบ"** (บั๊ก TC-005 เดิม ยังอยู่) → ไม่เชื่อ toast ค้นหายืนยันเจอแถวจริง + เปิด detail เช็ค toggle
      "การใช้งาน" aria-checked=true (enabled จริง) → login ครั้งแรกด้วย temp password → redirect ไปหน้า Keycloak Update password
      (`execution=UPDATE_PASSWORD`) จริงตามคาด → ตั้งรหัสผ่านใหม่ (สุ่มในหน่วยความจำ) → เข้า `/cortex/apps` สำเร็จ = **baseline**
      (ยังไม่มี role) → capture Bearer token เก็บเป็น `tokenBeforeRole` (ในหน่วยความจำ) → กลับไป login Super_User → เปิด user detail
      → แท็บ "บทบาทการใช้งาน" → "กำหนดบทบาท" → ค้นหา "nurse" → ติ๊กเลือก → ยืนยัน → reload แล้วเปิดแท็บใหม่ยืนยันเห็น "nurse"
      จริง (ไม่เชื่อ toast) → login ใหม่ (fresh context) ด้วย username/password เดิม → สำเร็จเข้า `/cortex/apps` → capture
      `tokenAfterRole` → **เทียบ app tile/เมนูก่อน-หลัง (heuristic: รายการปุ่ม/ลิงก์ทั้งหมดที่เห็นบนหน้า) = ไม่พบความต่างเลย**
      (ไม่ใช่สัญญาณดีหรือร้าย เป็นข้อสังเกตที่ต้องรายงานตรงๆ ตามที่ brief กำหนด — เป็นไปได้ว่า role "nurse" ควบคุม permission
      ระดับ action/endpoint มากกว่าการแสดง/ซ่อน app tile ที่ระดับ UI นี้ หรือ role นี้ยังไม่ผูกกับ app tile ใดในระบบตอนนี้)
      Evidence: `.playwright-mcp/e2e-user-role-exploration/images/flowA-01..08-*.png` (8 ภาพ) +
      `videos/flowA-01-create-account-qa-e2e-nurse.webm`, `flowA-02-first-login-baseline.webm`,
      `flowA-03-assign-role-nurse.webm`, `flowA-04-login-after-role.webm` (วิดีโอแยกเป็น 4 ช่วงต่อเนื่องตามขอบเขต context/session จริง)
      ตรวจสอบ: เปิดภาพ `flowA-02-verified-created-in-list.png` เห็นกรอบเขียวยืนยันแถว, `flowA-07-role-nurse-verified-after-reload.png`
      เห็นกรอบเขียวยืนยัน role nurse หลัง reload

- [x] **P2 — Flow B: retest TC-071** (สคริปต์ `temp_scripts/e2e-flowB-retest-tc071.js`)
      ทำแล้ว: สร้าง `qa-e2e-del-407246` → toast error เดิม (บั๊ก TC-005) แต่ยืนยันสร้างจริงผ่านค้นหา (กรอบเขียว) → กดไอคอนลบ →
      dialog ข้อความ **"ต้องการลบ qa-e2e-del-407246 หรือไม่ ระบบจะลบบัญชีออกจาก Keycloak และไม่สามารถกู้คืนได้"** ตรงกับที่ระบุไว้
      → กด "ลบ" ยืนยัน (dialog เดียว ไม่มีขั้นตอนแทรก) → toast "ลบผู้ใช้งานแล้ว" (toast ตัวนี้ถูกต้อง ต่างจากตอนสร้าง) → ไม่เชื่อ toast
      reload + ค้นหา username เดิมอีกครั้ง → "ไม่มีข้อมูล" / ทั้งหมด 0 ผู้ใช้งาน = **ลบสำเร็จจริงจาก backend** ต่อเนื่องในคลิปเดียว
      **ผลตรงตามคาด → แก้ TC-COR-1724-071 เป็น Pass แล้ว** ใน `test-cases/COR-1724-admin-user-role.md` (อ้างอิง evidence ใหม่
      + cross-check TC-060/062 สำหรับส่วน role อื่นไม่มีสิทธิ์ ซึ่ง Pass อยู่แล้วเดิม)
      Evidence: `images/flowB-01..05-*.png` (5 ภาพ, ภาพที่ 4 เห็นข้อความ dialog เต็ม, ภาพที่ 5 เห็น "ไม่มีข้อมูล" หลัง reload) +
      `videos/flowB-01-create-and-delete-qa-e2e-del.webm` (คลิปเดียวต่อเนื่องครบ สร้าง→ยืนยัน→ลบ→ยืนยันหาย)
      หมายเหตุคุณภาพ evidence: ภาพที่ 5 กรอบเขียว label ไปวางอ้างอิงตำแหน่ง `body` (เพราะไม่มี element เฉพาะให้ชี้ตอนแถวว่าง)
      ทำให้ป้ายข้อความอาจเลื่อนไปนอกจอ — ตัวข้อความ "ไม่มีข้อมูล"/"ทั้งหมด 0 ผู้ใช้งาน" บนหน้าเว็บเองยังเห็นชัดเจนในภาพอยู่แล้ว
      ไม่กระทบการยืนยันผล แต่เป็นข้อจำกัดของสคริปต์ที่ควรแก้ถ้าเอา pattern นี้ไปใช้ซ้ำ

- [x] **P3 — Flow C: decode JWT หา baseline access** (ใน `temp_scripts/e2e-flowA-and-C.js` ต่อจาก Flow A ในโปรเซสเดียวกัน
      เพื่อให้ `tokenBeforeRole`/`tokenAfterRole` อยู่ในหน่วยความจำเดียวกันตามที่ brief กำหนด + เสริมด้วย
      `temp_scripts/e2e-flowC-deepdive.js` สร้าง account ทิ้งชั่วคราว `qa-e2e-jwtcheck-444117` เพื่อ dump claims เต็ม
      ของ resource_access แล้วลบทิ้งทันที เพราะรอบแรกเก็บแค่ชื่อ key ไม่ได้เก็บเนื้อหา roles ข้างใน)
      ผลที่เจอจริง (decode payload, ไม่ print token เต็ม):
      - **`aud` (audience) มี `"postgrest"` อยู่แล้วตั้งแต่ token แรกสุด ก่อนมี role ใดๆ** (`aud: ["postgrest","account"]`
        ทั้งก่อนและหลังมี role nurse เหมือนกัน) — เป็นหลักฐานที่สนับสนุน TC-046 (baseline access PostgREST) ได้จริง เพราะแสดงว่า
        token ของทุก account ที่สร้างผ่าน Cortex ถูกออกให้ใช้กับ PostgREST ได้ตั้งแต่ต้น ไม่ต้อง admin grant role ก่อน
      - **ไม่พบคำว่า "fhir" หรือ "ehrbase" ที่ไหนเลยใน claims** (`aud`, `scope`, `resource_access`, `realm_access`) ทั้งก่อนและหลัง
        มี role — ไม่สนับสนุน TC-045 (FHIR) หรือ TC-047 (EHRbase) เลย
      - `resource_access` ก่อนมี role = มีแค่ `"account"` (Keycloak self-service client ธรรมดา: manage-account,
        manage-account-links, view-profile) **ไม่มี key "cortex" เลย** → หลังมี role nurse เพิ่ม key `"cortex"` เข้ามา
        (ไม่ได้ dump เนื้อหา roles ข้างในจาก Flow A หลัก แต่โครงสร้างบ่งชี้ว่า resource_access.cortex ผูกกับ role ที่ admin
        assign ให้ ไม่ใช่สิทธิ์ baseline อัตโนมัติ)
      - `scope` คงที่ `"openid email profile"` ทั้งก่อน-หลัง ไม่มีคำว่า fhir/postgrest/ehrbase ปนในนี้
      **สรุปสำหรับ user ตัดสินใจ** (ยังไม่แก้ไฟล์ TC-045/046/047 เอง ตามที่ brief สั่ง — เป็นการตีความ JWT claim ทางอ้อม):
      TC-046 (PostgREST) มีหลักฐานสนับสนุนชัดเจนพอสมควรจาก `aud` claim — เสนอ Actual Result ใหม่: "Pass (ทางอ้อมผ่าน JWT) — decode
      Bearer token ของ account ใหม่ (ก่อนมี role ใดๆ) พบ `aud` claim มี `postgrest` อยู่แล้ว ยืนยันว่าได้ baseline access
      PostgREST โดยไม่ต้อง admin grant role มือ (evidence: `images/flowC-01-decoded-jwt-claims-panel.png`)" — ส่วน TC-045/TC-047
      (FHIR/EHRbase) **ยังคงเป็น Not Test เหมือนเดิม** เพราะลองช่องทางนี้แล้วไม่พบข้อมูลที่เกี่ยวข้องเลย ยังต้องใช้ Keycloak admin
      console หรือ endpoint ตรวจสอบสิทธิ์โดยตรงเหมือนเดิม
      Evidence: `images/flowC-01-decoded-jwt-claims-panel.png` + `videos/flowC-01-decode-jwt-claims.webm`
      (deep-dive เสริม `qa-e2e-jwtcheck-444117` ไม่ใช่ evidence อย่างเป็นทางการ เป็นแค่ข้อมูลประกอบรายงาน — สร้าง-ใช้-ลบทิ้งแล้ว)

- [x] **P4 — เก็บหลักฐานครบ (ภาพ+วิดีโอ กรอบแดง/เขียว)** ที่ `.playwright-mcp/e2e-user-role-exploration/{images,videos}/`
      ตรวจสอบแล้ว: images/ มี 13 ไฟล์ (flowA ×8, flowB ×5), flowC มี 1 ไฟล์ panel เพิ่ม = 14 ไฟล์รวม; videos/ มี 5 ไฟล์
      (flowA ×4 ช่วง, flowB ×1 คลิปต่อเนื่อง, flowC ×1) — ลบไฟล์วิดีโอขยะที่หลุดจากรอบ debug/probe ที่ fail กลางทาง
      (ชื่อ `page@<hash>.webm` ที่ไม่ได้ finalize/rename) ออกจากโฟลเดอร์แล้ว ไม่ปนกับ evidence จริง

- [x] **P5 — บันทึกผลสรุปกลับเข้า TODO.md** (ส่วนนี้โดยตรง) + อัปเดตไฟล์ TC ของ COR-1724 เฉพาะ TC-071 (Pass แล้ว) — TC-045/046/047
      ไม่แก้ไฟล์ ตามที่ brief สั่ง (รอ user ตัดสินใจเรื่อง TC-046 จาก JWT evidence ทางอ้อม)

### สรุปผลรวม 3 flow (7 ต.ค. 2026)

| Flow | ผล | สรุปสั้น |
|---|---|---|
| A (สร้าง+assign role nurse) | สำเร็จครบ | สร้าง `qa-e2e-nurse-153529`, toast error บั๊ก TC-005 ยังอยู่แต่สร้างจริงเสมอ, assign role nurse สำเร็จยืนยันผ่าน reload, app tile ก่อน-หลังไม่ต่างกันเลย (ข้อสังเกต ไม่ใช่ fail) |
| B (retest TC-071) | สำเร็จ ตรงตามคาด | สร้าง-ลบ `qa-e2e-del-407246` ผ่าน dialog เดียวสำเร็จ ยืนยันหายจริงหลัง reload → **แก้ TC-071 เป็น Pass แล้ว** |
| C (decode JWT) | พบบางส่วน | พบ `aud` มี `postgrest` ตั้งแต่ก่อนมี role (สนับสนุน TC-046) แต่ไม่พบ fhir/ehrbase เลย (TC-045/047 ยังต้อง Keycloak console) |

Test accounts ที่สร้างในรอบนี้ (prefix `qa-e2e-*` ทั้งหมด ตามกฎ safety): `qa-e2e-nurse-153529` (เก็บไว้ ยังอยู่ในระบบ มี role
nurse), `qa-e2e-del-407246` (ลบไปแล้วตามที่ตั้งใจ เป็นส่วนหนึ่งของ Flow B), `qa-e2e-probe-*` (680275, 740645, 180587 — probe
account ระหว่างสำรวจ selector ลบทิ้งหมดแล้ว), `qa-e2e-jwtcheck-444117` (deep-dive Flow C ลบทิ้งแล้ว) — ไม่มีการแตะ account จริงอื่นใด
ในระบบ ไม่มี action ที่คาดว่าจะถูกปฏิเสธแล้วกลับสำเร็จ (ไม่มีประเด็นความปลอดภัยที่ต้องรายงานเพิ่ม)

Scripts ที่ใช้งานจริง (เก็บไว้ใน `temp_scripts/` ระหว่างทำงาน แล้วลบทิ้งหลังงานเสร็จตามกฎ cleanup — ไม่แตะไฟล์เก่าของงานอื่น):
`e2e-common.js`, `e2e-flowA-and-C.js`, `e2e-flowB-retest-tc071.js` + probe/explore scripts ชั่วคราวระหว่างสำรวจ selector

---

## รื้อโครงสร้าง COR-1724 TC จาก 87 ข้อ (unit-style) → 34 ข้อ (flow-style functional/integration)

user ขอ (8 ต.ค. 2026): "เทสเคสที่แตกออกไปเยอะมาก อยากเขียนเป็นเรื่องๆ แนว functional/integration มากกว่า unit test"
ชนกับกฎสกิล `linear-testcase-writer` ("1 TC = 1 พฤติกรรม") — confirm ผ่าน AskUserQuestion: (1) ใช้เฉพาะงานนี้ ไม่แก้กฎถาวรของสกิล
(2) รวมเฉพาะ TC ที่เป็น sequential flow จริงในหน้า/session เดียวกัน (3) รื้อ/รวมทั้งหมดรวมถึง 87 การ์ด Linear ที่ sync ไปแล้ว
เข้า Plan Mode ออกแบบตารางรวมเต็ม 87→34 ก่อนลงมือ (เช็คกับ scenario boundary จริงในไฟล์ พบว่า plan แรกมี 3 กลุ่มข้ามขอบเขต
SC-06/SC-09 และ SC-14/SC-15 โดยไม่ตั้งใจ แก้ไขระหว่างเขียนไฟล์จริงให้ TC ใหม่ทุกตัวอยู่ใน Scenario เดิมของมันเท่านั้น
ผลสุดท้ายยังได้ 34 TC พอดีตามที่ plan ไว้) แผนเต็มอยู่ที่ `/Users/neranchara/.claude/plans/calm-soaring-koala.md`

- [x] **P0 — Commit baseline ก่อนแก้** (8 ต.ค. 2026)
      ทำแล้ว: commit `6edd82c` เก็บ snapshot ไฟล์ TC เดิม (87 TC, รวม TC-071 ที่เพิ่งแก้เป็น Pass) ไว้เป็น rollback point
- [x] **P1 — เขียนไฟล์ `test-cases/COR-1724-admin-user-role.md` ใหม่ทั้งหมด** (8 ต.ค. 2026)
      ทำแล้ว: อ่านเนื้อหาเต็มของทั้ง 87 TC เดิม (ไม่ได้เชื่อ memory/summary) แล้วรวมเป็น 34 TC ใหม่ตาม flow จริง — คง EXE/Scenario
      header เดิมไว้ทั้งหมด (16 Scenario), renumber TC เป็น 001-034, ทุก TC มีบรรทัด "รวมจาก TC เดิม" ระบุเลขเดิมไว้ ทุก TC ที่มีผล
      จริงแล้วใช้ Test Steps/Expected Result/Actual Result แบบ 1 bullet ต่อ checkpoint (ไม่รวมเป็นประโยคเดียว กัน traceability หาย)
      ไม่แก้ผลการทดสอบจริงที่เคยบันทึกไว้เลย (Pass/Fail/Not Test คงเดิมทุกจุด) แก้แค่การจัดกลุ่ม/โครงสร้าง
- [x] **P2 — ตรวจสอบ** (8 ต.ค. 2026)
      ทำแล้ว (python script ชั่วคราว ลบทิ้งแล้ว): TC count = 34 ตรง, TC ID 001-034 เรียงต่อเนื่องไม่ซ้ำ, Scenario = 16 ครบเท่าเดิม,
      AC bullet coverage เทียบ 32 bullet จริงจาก Linear — มี 2 bullet ไม่มี TC ชี้ตรง (S1.1, S6.1 ภาพรวม) **เหมือนกับไฟล์เดิมก่อนรื้อ
      ทุกประการ** (ไม่ใช่ gap ใหม่ที่เกิดจากการรวม TC) ยืนยันด้วย evidence file reference ทั้ง 54 ไฟล์ที่อ้างถึงในไฟล์ใหม่ มีอยู่จริง
      บน disก ครบ (เช็คทั้ง `.playwright-mcp/COR-1724/` และ `.playwright-mcp/e2e-user-role-exploration/`) ไม่มีไฟล์ orphan
- [x] **P3 — ผู้ใช้เช็คไฟล์ใหม่** (12 ต.ค. 2026 — ผ่านการ "ลองทำเทสเคสข้อแรก" จริงบน dev-x ก่อน แล้วค่อยคุยเรื่อง Linear)

- [x] **P6 — ค้นพบนอกแผน: session อื่น (`cortex-automate-64`) สร้างโครงสร้างใหม่ทับ CTXN-9655 ไปแล้วตั้งแต่ 9 ต.ค.** (12 ต.ค. 2026)
      user ถาม "TC-COR-1724-001 = สร้าง user โหมด Username & Password แล้วได้ baseline role อัตโนมัติ ไม่ใช่หรอ" — เช็คแล้วไม่ตรง
      กับทั้งไฟล์ markdown ใหม่, ไฟล์ Excel, และการ์ด Linear เดิม (CTXN-9656) เลย — ตรวจ CTXN-9655 (การ์ดสรุปเดิม) พบว่า description
      ว่างเปล่า ผิดจากที่ TODO.md บันทึกไว้ (เคยมี tally เต็ม) ถาม user แล้วได้คำตอบ: session Claude/agent อื่น (`cortex-automate-64`,
      เจอใน ListAgents ตรงเวลากับ archivedAt ของการ์ดเดิมทั้งหมดคือ 9 ต.ค. 08:20-41) สร้าง **EXE ใหม่ (CTXN-10490) → 4 Scenario ใหม่
      (CTXN-10491-10494) → TC ใหม่ 54 ใบ (CTXN-10495+)** ทับเข้าไปใต้ CTXN-9655 โดยไม่เกี่ยวกับ session นี้เลย เนื้อหาต่างไปเน้น
      Keycloak role mapping ระดับลึก (`default-cortex-user`, `FHIRCortexReadWrite` ฯลฯ) ที่ทีมไม่เคยมีสิทธิ์เข้าถึงมาก่อน
- [x] **P7 — user สั่งเคลียร์ 87 การ์ดเดิม (CTXN-9656 เป็นต้น) ที่ sync ไว้ก่อนหน้าทิ้ง** (12 ต.ค. 2026)
      ถามย้ำขอบเขต: เคลียร์แค่ 87 TC หรือทั้งเซ็ต (EXE+16 Scenario+87 TC) — user เลือก "เคลียร์ทั้งเซ็ต" (104 ใบ) เพื่อไม่ให้เหลือ
      EXE/Scenario เดิมเป็นเปลือกว่างค้าง (ไม่มี hard-delete ให้ใช้ ใช้ mark Canceled ตามธรรมเนียมเดิมของโปรเจกต์)
      ทำแล้ว: mark Canceled ครบ 104 ใบ (CTXN-9687 EXE เดิม + 16 Scenario เดิม CTXN-9691-9726 + 87 TC เดิม CTXN-9656-9792)
      เจอปัญหาระหว่างทำ: 4 ใบ (CTXN-9680, 9684, 9685, 9738 — ทั้งหมดเคยเป็นสถานะ "Passed"/completed มาก่อน) เรียก `save_issue`
      รอบแรกแล้วไม่ติด (ตรวจพบจาก response ที่ status ยังเป็น Passed ไม่ใช่ Canceled) — ลองซ้ำรอบสองสำเร็จทั้ง 4 ใบ ตรวจสอบปิดท้าย
      ด้วย `list_issues parentId=CTXN-9723 includeArchived=true` (scenario ที่มี TC มากสุด 21 ใบ) ยืนยันครบ "Canceled" ทุกใบ
      ไม่แตะการ์ดชุดใหม่ของ session อื่นเลย (CTXN-10490 เป็นต้นไป) และไม่แตะ CTXN-9655 (ให้เป็น parent ของโครงสร้างใหม่ต่อไป) ·
      ไม่แตะ 3 การ์ด noise ที่ปนอยู่ใต้บาง Scenario เดิม ("Design Task"/"Test Case and Testing"/"Update in cortex-testing" —
      ไม่ตรง naming pattern ของเรา ไม่ได้อยู่ในสโคป 104 ใบที่ user สั่ง)

- [ ] **P8 — ยังไม่ได้ทำ: reconcile ไฟล์ markdown 34-TC กับโครงสร้างใหม่ของ session อื่น** รอ user สั่งต่อว่าจะเอายังไงกับไฟล์
      markdown local (เก็บไว้เป็น reference, รื้อใหม่ให้ตรงกับการ์ด Linear ชุดใหม่, หรืออื่นๆ) — ยังไม่ได้ตัดสินใจ

- [x] **P9 — ทดสอบจริง CTXN-10495 / TC-COR-1724-001 (โครงสร้างใหม่) ตามที่ user ขอ "ลองเทสข้อนี้ให้ดูก่อน"** (12 ต.ค. 2026)
      ดึงเนื้อหาจริงจาก Linear ตรง (ไม่เชื่อ OCR จากภาพที่ user ส่งมาก่อนหน้า) พบว่า step 5-6 + Expected Result บางข้อต้องใช้ Keycloak
      admin console realm `cortex` ซึ่งทีมไม่เคยมีสิทธิ์เข้าถึงมาตลอดงาน COR-1724 — ทดสอบจริงด้วย Super_User บน dev-x:
      **Step 1-2 Pass**: default login method = Username & Password ตรงตาม Test Data · **Step 3 Pass**: temp password
      auto-gen 12 ตัว มีเล็ก/ใหญ่/เลข/สัญลักษณ์ครบ ปุ่มแสดง/ซ่อน/คัดลอก/สร้างใหม่ทำงานถูกต้องทั้ง 3 ปุ่ม (ตัวอย่างจริง: `CX*IG&GJdtr4`
      → regenerate เป็น `iTy3My!XR3@Q`) · **Step 4 Pass (เจอบั๊กเดิมปนอยู่)**: กด บันทึก ขึ้น toast error เดิมที่เคยพบ
      ("ระบบไม่ได้รับสิทธิ์...") แต่ไม่เชื่อ toast ไปค้นหาต่อ เจอ user `qa-up-74545603` สร้างสำเร็จจริง · **Step 5-6 Not Test**:
      ลอง 3 URL pattern เข้า Keycloak admin console ทั้งหมด 404/timeout — ไม่มีช่องทางเข้าได้ในขอบเขตนี้ (ตรงกับที่เคยพบซ้ำหลายรอบ
      มาก่อนในงาน COR-1724 เดิม) จึงยืนยัน Role mapping (`default-cortex-user`, `FHIRCortexReadWrite` ฯลฯ) ตรงไม่ได้
      **เพิ่มเติม**: เปิดแท็บ "บทบาทการใช้งาน" ของ user ใหม่ผ่าน Cortex UI เอง (ช่องทางใกล้เคียงที่สุดที่เข้าถึงได้) พบว่า
      "ยังไม่ได้รับบทบาทใด" (0 บทบาท) — บันทึกไว้เป็นข้อมูลเสริม ไม่สรุปว่า pass/fail ส่วน baseline role เพราะอาจเป็นคนละกลไกกับ
      Keycloak role mapping ที่ AC ต้องการจริง (ไม่เดา/ไม่ฟันธงในส่วนที่ไม่มีหลักฐานพอ)
      อัปเดต CTXN-10495: แก้ Actual Result เต็มตามผลจริงข้างบน + สถานะเป็น "Not Test" (บางส่วน pass แต่ส่วนหลักที่ AC ต้องการยัง
      ยืนยันไม่ได้) + แนบหลักฐานครบ 11 ไฟล์ (9 ภาพ + 2 วิดีโอ, อัปทีละไฟล์ตามกฎ signed URL หมดอายุ 60 วิ) เก็บไว้ที่
      `.playwright-mcp/COR-1724-v2/{images,videos}/` ลบ temp script ทิ้งแล้วตามธรรมเนียม

- [x] **P10 — เติม Test Data จริงใน CTXN-10495 + ปิดผล Step 5-6 เป็น Fail ร่วมกับ user ที่มีสิทธิ์เข้า Keycloak เอง** (12 ต.ค. 2026)
      User ทัก "ไม่ใส่ data test ให้ด้วยละ เพราะเดี๋ยวต้องไปเช็คข้อมูลใน Keycloak ต่อ" → แก้ section Test Data ของ CTXN-10495
      ใส่ username จริง `qa-up-74545603` + Cortex user ID `a11bd9bc-62ed-4f83-920c-2e097e1a8eb4` (ไม่บันทึกรหัสผ่านจริงตามกฎ
      ความปลอดภัยโปรเจกต์ — ระบุให้ใช้ปุ่ม "รีเซ็ตรหัสผ่าน" แทนถ้าต้อง login จริง)
      User มีสิทธิ์เข้า Keycloak admin console เอง (ทีมไม่มีสิทธิ์นี้มาตลอดงาน) ส่งภาพ Role mapping ของ user นี้ 2 ภาพ
      (ติ๊ก "Hide inherited roles" แล้วไม่ติ๊ก) — ผลจริง: มีแค่ 6 role มาตรฐานที่ Keycloak สร้างให้ทุก user ใหม่อัตโนมัติ
      (`default-roles-cortex`, `offline_access`, `uma_authorization`, `account:manage-account`, `account:manage-account-links`,
      `account:view-profile`) **ไม่พบ** `FHIRCortexReadWrite`, `postgrest_emr_read_write`, `EHRBaseUser` เลยสักตัว — ตรงกับที่
      เคยเจอทางอ้อมผ่าน Cortex UI (แท็บ "บทบาทการใช้งาน" ขึ้น 0 บทบาท) ยืนยันแล้วว่าเป็นกลไกคนละระดับแต่ผลตรงกัน
      สรุป: ชื่อ role ที่ Expected Result เขียนไว้ (`default-cortex-user`) ผิด (ของจริงคือ `default-roles-cortex` ชื่อมาตรฐาน
      ของ Keycloak เอง) ถือเป็นเรื่องเล็กน้อยไม่กระทบผล แต่ **ไม่พบ baseline-access role ที่ AC กำหนดไว้เลยสักตัว = บั๊กจริง**
      กระทบ AC หมวด "Baseline access for new accounts" ทั้งหมวด ไม่ใช่แค่ TC นี้
      แก้ Actual Result step 5-6 จาก "Not Test" → **"Fail"** + เปลี่ยนสถานะการ์ดจาก "Not Test" → **"Failed"**
      (เจอบั๊ก escaping ระหว่างแก้ patch ครั้งแรก — ตัวอักษร `\n` หลุดเป็น literal backslash+n ในเนื้อหา แก้โดยดึง description
      เต็มมาเขียนทับใหม่ทั้งก้อนแทนการ patch บางส่วน) ตรวจสอบแล้ว: ดึง `get_issue` ยืนยัน description มี newline จริง (ไม่มี `\n`
      literal หลงเหลือ) และ `status` = `"Failed"` ตรงกับ Actual Result ที่เขียนไว้

- [x] **P11 — ทดสอบจริง CTXN-10496 / TC-COR-1724-002 (สร้าง user โหมด OTP) ตามที่ user ขอทดสอบข้อถัดไป** (12 ต.ค. 2026)
      User แจ้งแนวทางทำงานต่อจากนี้: ทดสอบและตรวจความถูกต้องแต่ละข้อไปพร้อมกัน (รูปแบบเดียวกับ TC-001 — ส่วนที่ทำได้เอง Claude ทำ,
      ส่วน Keycloak ให้ user ช่วยตรวจ) — refresh auth session ก่อน (storageState หมดอายุ) แล้วสำรวจ DOM จริงของฟอร์ม "เพิ่มผู้ใช้งาน"
      พบ: login method dropdown มีแค่ 2 ตัวเลือกจริง (Username & Password / OTP ไม่มี "ทั้งคู่" เป็นตัวเลือกที่ 3 ในดรอปดาวน์นี้ —
      เข้าใจว่า OTP+รหัสผ่านชั่วคราวของ TC-003 น่าจะเป็นอีกกลไกแยกต่างหาก), Email field ไม่มี required attribute จริง
      **Step 1-2 Pass**: เลือก OTP แล้วช่องรหัสผ่านชั่วคราวหายไปจาก DOM จริง (ยืนยันด้วย script ไม่ใช่แค่สายตา) ตรงตาม Expected
      **Step 3 Pass (เจอบั๊กเดิมซ้ำ + พบรายละเอียดเพิ่ม)**: กด บันทึก ขึ้น toast error เดิม (403 ErrUserDirectoryForbidden) **และรอบนี้
      สังเกตเพิ่มว่า modal ไม่ auto-close ด้วย** (ต้องปิดเองก่อนไปหน้าอื่น) ไม่เชื่อ toast ไปค้นหาต่อ เจอ user `qa-otp-77836964`
      สร้างสำเร็จจริง, Email/ชื่อ/นามสกุล แสดง "-" ตรงตามที่เว้นว่างไว้ (ยืนยัน Email ไม่บังคับจริงตาม AC)
      **Step 4-5 Not Test**: ต้องใช้ Keycloak เหมือน TC-001 — รอ user ช่วยตรวจ "Configure OTP" required action + Role mapping
      **เพิ่มเติม**: เปิดแท็บ "บทบาทการใช้งาน" ผ่าน Cortex UI เอง พบ 0 บทบาทเหมือน TC-001 (ไม่ฟันธงแทน Keycloak จนกว่าจะตรวจจริง)
      อัปเดต CTXN-10496: เติม Test Data จริง (username + Cortex user ID) + Actual Result เต็มตามผลจริงข้างบน + สถานะ "Not Test"
      + แนบหลักฐานครบ 11 ไฟล์ (9 ภาพ + 2 วิดีโอ) เก็บไว้ที่ `.playwright-mcp/COR-1724-v2/{images,videos}/` (ลบภาพ 08 ที่เป็น
      duplicate เข้าใจผิดทิ้ง — คลิกแถวในตารางไม่เปิด detail จริง ต้องกดปุ่มดินสอแก้ไขแทน) ลบ temp script ทั้งหมดแล้วตามธรรมเนียม
      **รอ user ช่วยตรวจ Keycloak ต่อเหมือน TC-001 ก่อนจะปิดผล TC นี้เป็น Pass/Fail**

- [x] **P12 — ปิดผล CTXN-10496 เป็น Fail + เจอบั๊กเพิ่ม "user โหมด OTP login ไม่ได้เลย"** (12 ต.ค. 2026)
      User ส่งภาพ Role mapping ของ `qa-otp-77836964` (ไม่ติ๊ก Hide inherited roles) — ผลเหมือน TC-001 เป๊ะ: มีแค่ 6 role มาตรฐาน
      ของ Keycloak เอง ไม่มี baseline-access role เลยสักตัว ยืนยันว่าเป็นปัญหาระดับ mechanism ไม่ใช่เคสเดียว
      User แนะว่า "OTP ต้องลอง login ครั้งแรก" ก่อนจะสรุปเรื่อง Configure OTP required action ได้ → ทดสอบจริงด้วยตัวเอง (ไม่ต้องพึ่ง
      Keycloak admin access เพราะเป็นหน้า login สาธารณะของ Cortex เอง): เปิด /cortex/welcome → ลงชื่อเข้าใช้ → เจอหน้า login
      ของ Keycloak เป็น**ฟอร์มเดียวบังคับกรอก username+password พร้อมกัน ไม่ใช่ Identity-First flow แยกขั้นตอนตามที่ TC-006 คาดไว้**
      user โหมด OTP ไม่มี password เลยตั้งแต่สร้าง จึงไม่มีทาง login ผ่านฟอร์มนี้ได้เลย ขึ้น "Invalid username or password" ทันที
      — **นี่คือบั๊กเดิมที่เคยพบมาก่อนแล้ว** (บันทึกไว้ในรอบทดสอบเก่า "TC-010 เดิม Failed เพราะ user โหมด OTP ไม่มีช่องทาง login ได้")
      ยืนยันซ้ำว่ายังไม่ถูกแก้ กระทบ TC-006 โดยตรง (เตือนไว้ล่วงหน้าในการ์ด TC-002 ว่า TC-006 น่าจะ Fail ด้วยสาเหตุเดียวกัน)
      ไม่ได้เขียน TOTP helper ซ้ำแบบ Phase 1 เพราะ login ไปไม่ถึงหน้าตั้งค่า OTP เลยด้วยซ้ำ (บล็อกตั้งแต่ขั้นกรอก username/password)
      อัปเดต CTXN-10496: เพิ่ม Actual Result ส่วนนี้ + แนบหลักฐานเพิ่ม 4 ไฟล์ (3 ภาพ + 1 วิดีโอ การลอง login จริง) รวมเป็น 15 ไฟล์
      ทั้งหมด + เปลี่ยนสถานะเป็น **Failed** (เหตุผลหลัก: ไม่มี baseline role เหมือน TC-001 + พบบั๊ก OTP login เพิ่ม) ลบ temp script
      ที่ใช้ (รวม TOTP algorithm helper ที่เขียนไว้เผื่อแต่ไม่ได้ใช้) ทิ้งแล้วตามธรรมเนียม

- [x] **P13 — ตามคำแนะนำ user ("OTP ต้องลอง login ครั้งแรกด้วย password ชั่วคราว") ลองจริงทั้ง TC-001/TC-002 ด้วยปุ่ม "รีเซ็ตรหัสผ่าน"** (12 ต.ค. 2026)
      เทคนิค: กดปุ่ม "รีเซ็ตรหัสผ่าน" ในแท็บ "การเข้าสู่ระบบ" ของ Cortex (role Super_User) → อ่านค่ารหัสผ่านจาก `input[type="password"]`
      ด้วย `.inputValue()` ตรงๆ **ไม่เคยกดปุ่ม "แสดงรหัสผ่าน" เลยสักครั้ง** เพื่อไม่ให้ screenshot ไหนหลุดเห็น plaintext credential
      (ยึดตามกฎความปลอดภัยโปรเจกต์อย่างเคร่งครัด) ค่ารหัสผ่านอยู่ใน memory ของ script เท่านั้น ไม่ print ไม่ persist ที่ไหน
      **TC-002 (qa-otp-77836964)**: reset แล้ว login สำเร็จจริง (ก่อนหน้าเข้าใจผิดว่า "login ไม่ได้เลย" — ที่จริงคือ "login ไม่ได้
      เฉพาะตอนไม่มี password" ซึ่งยังถูกต้องอยู่ แต่พอมี password จาก reset ก็ login ผ่าน) → ถูกบังคับ Update Password (ปกติ) →
      ถูกบังคับ VERIFY_PROFILE ให้กรอก Email/First/Last name (ไม่คาดคิด เพราะตอนสร้างไม่บังคับ) → กรอกแล้ว submit ผ่าน → Keycloak
      ส่ง auth code กลับ Cortex สำเร็จ **แต่ตลอด flow ไม่เจอหน้า Configure OTP/QR code เลยแม้แต่ครั้งเดียว** — ยืนยันแน่ชัดว่า
      "Configure OTP" required action ไม่เคยถูกตั้งค่าให้ account โหมด OTP จริง (ตรงกับที่เคยเห็นใน Cortex UI เองว่าช่อง "สิ่งที่ต้อง
      ทำเมื่อเข้าสู่ระบบครั้งถัดไป" ว่างเปล่า) เปลี่ยนจาก "ตรวจไม่ได้" เป็น **Fail ยืนยันแน่นหนาขึ้น** (เดิม Fail จาก Role mapping
      อยู่แล้ว ข้อนี้เป็นหลักฐานเสริมเรื่องเดียวกัน)
      **TC-001 (qa-up-74545603)**: flow เดียวกันทุกอย่าง (reset → login → Update Password → VERIFY_PROFILE → auth code กลับ
      Cortex สำเร็จ) — เพิ่มเติม Pass ยืนยัน "Required user actions มี Update Password" ตรง Expected Result พอดี
      **ทั้งคู่เจอ pattern เดียวกัน**: VERIFY_PROFILE บังคับกรอก Email/First/Last name ทั้งที่ตอนสร้าง account ไม่บังคับกรอกเลย —
      ไม่ใช่ product bug (ระบบทำงานตามที่ควร) แต่เป็น gap ของ Test Case เดิม (TC-005/TC-006 ไม่ได้เขียน step นี้ไว้) บันทึกเตือนไว้
      ในทั้งสองการ์ดแล้วว่า TC-005/TC-006 ต้องเจอ step นี้เพิ่ม
      **พบเรื่องที่ยังสรุปไม่ได้ (ไม่นับเป็นบั๊กยืนยัน)**: หลังได้ auth code กลับมาที่ `dev-x.cortexcloud.co/cortex` ทั้งสองเคส หน้าเว็บ
      ค้างว่างไม่โหลดแอปต่อ (ตรวจแล้ว: ไม่มี JS error, `#root` innerHTML length=0 คงที่นานถึง 15 วิ, มีแค่ Keycloak
      login-status-iframe ที่ pending ค้างเฉยๆ) — อาจเป็นบั๊กจริงของระบบ หรืออาจเป็นผลจาก third-party cookie/iframe behavior
      เฉพาะ automated browser (เคยมีเคส OTP enrollment ทำสำเร็จผ่าน Playwright มาก่อนในงาน Phase 1 จึงไม่ใช่ข้อจำกัดของเครื่องมือ
      เองเสมอไป) **บันทึกไว้ในทั้งสองการ์ดว่าต้องลองซ้ำด้วยเบราว์เซอร์จริงของคนก่อนนับเป็นบั๊ก** ไม่ใช่ตัวตัดสินผล TC เพราะทั้งคู่ Fail
      จาก Role mapping อยู่แล้ว
      อัปเดต CTXN-10496 เพิ่มหลักฐาน 4 ไฟล์ (3 ภาพ + 1 วิดีโอ) และ CTXN-10495 เพิ่มหลักฐาน 4 ไฟล์ (3 ภาพ + 1 วิดีโอ) รวมเป็น
      19 และ 19 ไฟล์ตามลำดับ — ลบ temp script ทั้งหมด (รวม diagnostic scripts ที่ใช้ตรวจ console/network) ทิ้งแล้วตามธรรมเนียม

## CTXN-10711 — Template ใน Operation Detail / Anesthesia Record: ร่าง Test Case (Gate 1 ของ qa-automate-readiness)

**Decision (14 ต.ค. 2026 ผ่าน AskUserQuestion + EnterPlanMode):** ผู้ใช้ต้องการเทสฟอร์ม/template ใต้ tab Operation Detail และ
Anesthesia Record บอกว่ายังไม่มีการ์ดรองรับ แต่พบว่ามีการ์ด **CTXN-10711** อยู่แล้ว (title "Test Result Operation Detail and
Anesthesia Record", team New Cortex) เพียงแต่ description ว่างเปล่า — ใช้การ์ดนี้เป็นหลัก ไม่สร้างใหม่ ผู้ใช้ส่งไฟล์
`~/Downloads/OR_Template_Test_Cases.md` (มี mojibake encoding issue ตอนวางในแชท ต้องอ่านจากไฟล์จริงบนดิสก์แทน) ซึ่งมี Scope,
Template Inventory 19 รายการ, Test Data D-01–D-18, Test Flow A–E, และ **baseline ผลทดสอบจริงจากรอบ 14-10-2026 ที่เจอบั๊กไปแล้ว
8 จุด** ยืนยันแนวทาง: (1) บั๊กที่เจอแล้วเก็บเป็น Actual Result ใน TC draft ไม่เปิด bug ticket แยก (2) Gate 2 ใช้ operation
OR-69-000217 เดิมก่อน สร้างใหม่เฉพาะ sub-tab ที่ล็อก (3) TC granularity = Atomic (แยก Load/Create/Edit/Delete ต่อ template
ตามไฟล์ต้นทาง) (4) สร้าง draft ครบทั้ง 19 template คราวเดียว (~79 TC ใน 1 EXE) ไม่แบ่งรอบ — แผนเต็มอยู่ที่
`/Users/neranchara/.claude/plans/snug-sleeping-moler.md`

- [x] **P1 — เติม requirement เข้า description ของ CTXN-10711** (14 ต.ค. 2026)
      คัดลอกเนื้อหาจริงจาก section 1–5 ของ `OR_Template_Test_Cases.md` (Scope, Environment/Precondition, Template Inventory 19
      รายการ, Common Test Flow A–E) ใส่เข้า description ผ่าน `mcp__claude_ai_Linear__save_issue` พร้อมระบุ Module ชัดเจน
      ("Operation Room (OR) — Operation Detail & Anesthesia Record Templates") ไม่ใส่ baseline results ปนเข้าไป (เก็บไว้ใน
      draft .md ที่ P3 แทน) ตรวจสอบแล้ว: อ่าน response กลับมา description มี newline จริง ไม่มี `\n` literal หลุด ยืนยันพบว่า
      การ์ดนี้อยู่ใน project "[QA] Test Run Results" ของ team New Cortex

- [x] **P2 — เรียก skill `linear-testcase-writer` สร้างโครง EXE/Scenario/Test Case จาก CTXN-10711** (14 ต.ค. 2026)
      ถาม QA เรื่อง Run Type ที่ resolve เองไม่ได้ (การ์ดไม่ผูก Cycle) → ได้ `CT` (เทสรอบแรกหลัง implement) Scope/Version resolve
      เป็น `-` ตามกฎ (ไม่มีข้อมูลให้ resolve), Environment = `DEV-X` (ดึงจาก URL จริงในการ์ด ไม่ได้เดา) เขียน Python script
      สร้างโครงจากข้อมูลที่ transcribe มาจาก `OR_Template_Test_Cases.md` section 3-7 ตรงๆ (ไม่แต่งเพิ่ม) ได้ผลลัพธ์: **1 EXE,
      3 Scenario (HPY 76 TC, UHP 1 TC, EDG 2 TC), รวม 79 Test Case** ทุกตัวมี tag `[Required]`/`[Optional]` ครบ 1 อัน, numbering
      ต่อเนื่อง 001-079 ไม่มีช่องว่าง/ซ้ำ (verify ด้วยสคริปต์แล้ว) TC ที่ตรงกับบั๊ก 8 จุดใน baseline ใส่ Actual Result อ้างอิง
      baseline 14-10-2026 ไว้ล่วงหน้าแต่สถานะยังเป็น "Not Run" จริง (ตามกฎ auto-fill Actual Result ของสกิล — ยังไม่เคยรันจริง)

- [x] **P3 — เก็บ draft เป็น `test-cases/CTXN-10711-operation-detail-anesthesia-record-templates.md`** (14 ต.ค. 2026)
      ตาม pattern ของ `test-cases/COR-1724-admin-user-role.md` รวม section "Baseline จากรอบสำรวจแอปจริง 14-10-2026" (คัดลอกตาราง
      เต็มจาก source doc section 7) และ "Agent Notes" (section 8) ไว้ท้ายไฟล์สำหรับใช้ตอน Gate 2 — ไฟล์รวม 2940 บรรทัด

- [x] **P4 — GATE 1: ส่งไฟล์ draft ให้ user review** (14 ต.ค. 2026)
      หยุดที่นี่ตามกฎ ไม่ไปสำรวจแอปจริง (Gate 2) หรือเขียน automate จนกว่าจะได้รับ approve ชัดเจนในคำสั่งถัดไป

- [x] **P5 — Pilot การ์ด Linear จริง 1 TC (TC-001) ให้ user เช็ครูปแบบก่อนทำครบ 79 TC** (14 ต.ค. 2026)
      user ขอให้สร้าง patient operation ใหม่ก่อน (OR-69-000218 แทน OR-69-000217 เดิมที่ล็อกแล้ว) — เปิด Playwright MCP เอง
      (ปิด Chrome profile เดิมที่ user เปิดค้างด้วย `pkill -f mcp-chrome-9fd9f96` เฉพาะ profile automation ไม่แตะ Chrome หลัก)
      login ด้วย user1/Super_User จาก .env, เปิด OR-69-000218 ยืนยันว่าง (ไม่มี record ค้าง) สร้าง label ใหม่
      "QA Sub-module / Feature : Operation Detail Template" (ยังไม่มีตัวเลือกเดิมที่ตรง) สร้าง EXE (CTXN-10712) → Scenario HPY
      (CTXN-10713) → TC-001 (CTXN-10714) พร้อมฝังภาพหลักฐานจริงผ่าน `<linear-image>` — user review แล้วโอเคให้ทำต่อครบ 79 TC
      พร้อมแนบวิดีโอด้วย (ตามมาตรฐาน agent-app-testing/R13) — หมายเหตุ: Linear auto-link คำว่า "CTXN-10711" ในทุกช่องที่เป็น
      plain text (TC ID/Scenario ID) เป็นลิงก์การ์ดอัตโนมัติ เป็นพฤติกรรมของ Linear เอง ยังหาวิธีปิดไม่ได้

- [x] **P6 — ทำ TC-001 ถึง 005 ครบ (กลุ่ม NUH Operative Note) พร้อมหลักฐานวิดีโอ+ภาพ สร้างการ์ดจริงครบ** (14 ต.ค. 2026)
      เขียน helper `page.__markLoc`/`page.__shot` ผ่าน `browser_run_code_unsafe` (ใช้ Playwright locator แทน
      `document.querySelectorAll` เพราะฟอร์มอยู่ใน shadow DOM — ลองแบบเดิมก่อนแล้วไม่เจออะไรเลย) อัด screencast ต่อเนื่อง
      1 ไฟล์ (77MB) ครอบทั้ง 5 TC
      - **TC-001 (Load) = Passed**: ฟอร์มแสดงครบตาม Expected
      - **TC-002 (Negative validation) = Passed**: กด Save ไม่กรอก Code แล้วขึ้นขอบแดง + Invalid input จริง
      - **TC-003 (Create) = Passed**: เลือก Code 86.01 + กรอก Operative Finding + Save สำเร็จ (network 200/201 ครบ)
        **เจอบั๊ก UX ระหว่างทาง** (ไม่ใช่ blocker เพราะหาทางแก้ได้): หลัง TC-002 trigger validation error แล้วพิมพ์ค้นหา ICD9CM
        ใหม่ทันที dropdown ตัวเลือกไม่ขึ้นเลยแม้ API `/cortex-api/terminology/icd9cm/$expand` ตอบ 200 พร้อมผลลัพธ์ถูกต้อง
        (ยืนยันด้วย network request ตรงๆ) ต้องคลิกไป field ข้างเคียงก่อนแล้วกลับมาถึงจะกลับมาใช้ได้ — บันทึกไว้ใน TC-003 แล้ว
      - **TC-004 (Edit) = Passed**: ต่อท้ายข้อความแล้ว reload ด้วย URL เต็ม (มี query param ครบ) ค่ายังอยู่ ไม่มี record ซ้ำ
      - **TC-005 (Delete) = Failed — No delete function**: ตรงกับ baseline 14-10-2026 เป๊ะ ไม่มีปุ่ม/เมนูลบเลย
      สร้างการ์ดจริงบน Linear ครบ: EXE (CTXN-10712) / Scenario HPY (CTXN-10713) / Scenario UHP (CTXN-10766, สร้างเพิ่มตอน
      รู้ว่า TC-002 ต้องอยู่ scenario UHP ไม่ใช่ HPY — แก้ parentId TC-002 ย้อนหลังแล้ว) / TC-002 (CTXN-10764) / TC-003
      (CTXN-10770, มีวิดีโอเต็ม flow แนบ) / TC-004 (CTXN-10772) / TC-005 (CTXN-10774) ทุกใบมีภาพ evidence ฝังจริง
      **เหลืออีก 74 TC ใน 18 template** — หยุดรอ user ตัดสินใจเรื่อง pacing ก่อนทำต่อ (ดูคำถามที่ถามไว้ในแชท)

- [x] **P7 — ทำต่อ template 2-3 (Cesarean Section, TAH) ตาม pacing ที่ user เลือก (ทำต่อเนื่อง รายงานทุก 2-3 template)** (14 ต.ค. 2026)
      user ยืนยัน: (1) ทำต่อเนื่องแบบเดิม รายงานเป็นช่วงๆ ทุก 2-3 template (2) ให้ Claude สำรวจ/สร้าง operation ใหม่เองเมื่อต้องการ
      สร้าง operation ใหม่ **OR-69-000219 | ANES-69-000109** ผ่านฟอร์ม "Set OR" (เจอ time conflict กับ OR-217/218 เดิม เพราะใช้
      วัน/เวลา/ห้องเดียวกัน ต้องเลือกเหตุผล SURGEON_REQUEST เพื่อยืนยันการจองเกิน) — ได้ operation ว่างสะอาดสำหรับเทส template ถัดไป
      - **TC-006 (Cesarean Load) = Passed**: ฟอร์มแสดง section เฉพาะของ Cesarean ครบ (Operation timing, Uterus/Fallopian/Ovary,
        Fetus table, Placenta, Procedure, Other procedure/complication)
      - **TC-007 (Cesarean Create) = Failed — บั๊กใหม่ที่ยังไม่เคยพบมาก่อน**: กด Save แล้ว **ไม่มี toast ใดๆ ขึ้นเลย** (ไม่ error
        ไม่ success) ตรวจ network เจอ `POST .../flat-to-json?templateId=nuh_operative_note_cesarean_section_v1` = **400** พร้อม
        response body ระบุชัดว่า "Could not consume Parts" ของ `widget_post_operation_procedure_general_v2` (ism_transition,
        procedure_type, operation code/value ฯลฯ) — คือ field Post-operation procedure Code ที่กรอกผ่าน UI ปกติ (เลือก 86.01 ได้
        สำเร็จเหมือน template อื่น) **ไม่ได้ถูกแปลงเป็นข้อมูลที่ widget v2 ของ Cesarean ต้องการ** เป็นบั๊ก frontend-backend mapping
        เฉพาะ template นี้ และเป็น **silent failure** เพราะ UI ไม่แจ้ง user เลยว่าบันทึกไม่สำเร็จ
      - TC-008/009 (Cesarean Edit/Delete) = Blocked (ไม่มี record ให้แก้/ลบ เพราะ Create ล้มเหลว)
      - **TC-010 (TAH Load) = Passed**: ฟอร์มแสดง section เฉพาะของ TAH ครบ (ไม่มี Post-operation procedure Code/ICD9CM เหมือน
        Cesarean — มีแค่ Operation/Anesthetic method เป็น free text แทน — โครงสร้างต่างจาก Cesarean)
      - **TC-011 (TAH Create) = Failed — บั๊กใหม่อีกแบบ รุนแรงกว่า TC-007**: กด Save แล้ว **ไม่มี toast + ไม่มี badge DRAFT**
        เหมือนกัน แต่ตรวจ network พบว่า **บันทึกสำเร็จจริงที่ backend** (`flat-to-json` = 200, `contribution` = 201, request body
        มีข้อความที่กรอกครบถูกต้อง) — ยืนยันซ้ำด้วยการ reload หน้าทั้งหน้าจริง (ไม่ใช่แค่เชื่อ response): dropdown กลับไปเป็น
        "Select form" ว่างเปล่าเหมือนไม่เคยมี record เลย **ไม่มีทางเข้าถึง record ที่บันทึกไปแล้วผ่าน UI ได้อีก** (ไม่ใช่แค่ UI ไม่
        แจ้งผล แต่ข้อมูลที่บันทึกสำเร็จกลายเป็น orphaned record ที่ user มองไม่เห็นและแก้ไข/ลบไม่ได้เลย) จัดเป็น Failed เพราะผลลัพธ์
        ที่ user เห็นจริงไม่ตรง Expected แม้ backend จะสำเร็จก็ตาม
      - TC-012/013 (TAH Edit/Delete) = Blocked (แก้ไข/ลบ record ที่ UI มองไม่เห็นไม่ได้)
      หยุดก่อนทำ template 4 (TMH) เพื่อรายงาน 2 บั๊กใหม่นี้ให้ user ทราบก่อน เนื่องจากเป็นคนละแบบจาก baseline เดิมและอาจกระทบ
      ภาพรวมของบั๊กทั้งหมด — ยังไม่ได้สร้างการ์ด Linear จริงสำหรับ TC-006 ถึง 013 (รอ user ตอบก่อนว่าจะทำต่อแบบไหน)

- [x] **P8 — สร้างการ์ด Linear จริงครบสำหรับ TC-006 ถึง 017 (Cesarean + TAH + TMH) พร้อมภาพหลักฐานฝังในการ์ดทุกใบ + โชว์ภาพหลักฐานใน
      แชทตามที่ user ขอ** (14 ต.ค. 2026)
      user ทัก "ทำไมไม่แปะรูปหลักฐานด้วยว่า save สำเร็จ หน้าตายังไง แก้ไขสำเร็จ หน้าตายังไง" + "แปะในการ์ดตาม skill ด้วยนะ" —
      แก้โดย (1) อัปโหลดภาพจริงเข้า Linear ทุกใบที่ยังขาด ผ่าน `prepare_attachment_upload` → `curl PUT` → `create_attachment_from_upload`
      แล้ว patch description ด้วย `<linear-image>` (2) โชว์ภาพ evidence สำคัญ (TC-007, TC-011) ตรงในแชทด้วย Read tool โดยตรง
      - สร้างการ์ดครบ **CTXN-11631 ถึง 11638** (TC-006 ถึง 013): TC-006 Passed, TC-007 Failed (silent 400), TC-008/009 Blocked,
        TC-010 Passed, TC-011 Failed (orphaned record — แก้ placeholder image ที่ผิดเป็นภาพจริง 2 รูป), TC-012/013 Blocked
      - ทำ template 4 ต่อ (**TMH Operative Note General**) บน operation เดิม OR-69-000219 — พบว่า dropdown "Operative Note Form"
        ไม่ได้ถูกล็อกจริงหลังบันทึก Cesarean/TAH เพราะ record ที่ "สำเร็จ" กลายเป็น orphaned ไม่ถูก query กลับมาแสดง (baseline เดิม
        ที่บอกว่า "ถูกล็อก" จึงคลาดเคลื่อน) จึงใช้ operation เดิมต่อได้โดยไม่ต้องสร้างใหม่
        - **TC-014 (Load) = Passed**: ฟอร์ม render ~2 วินาที แสดง section ครบ (Pre/Post-Operative Diagnosis, Operative
          Participants, Anesthesia Record มี Time Started/Time Ended เป็น required, Operative Findings/Procedure,
          Operation/Procedure)
        - **TC-015 (Create) = Failed — บั๊กเดียวกับ TC-011 เกิดซ้ำ**: กรอก Operative Finding + Time Started/Ended (required)
          แล้ว Save → ไม่มี toast/badge, network สำเร็จจริง (200/201) แต่ reload เต็มหน้าแล้ว dropdown กลับว่างเปล่า — ยืนยันว่า
          เป็นบั๊กเชิงระบบของกลุ่ม Operative Note sub-templates ทั้งหมด (Cesarean/TAH/TMH) ไม่ใช่บั๊กเฉพาะ template เดียว
        - TC-016/017 (Edit/Delete) = Blocked (เหตุผลเดียวกับ TC-012/013)
        สร้างการ์ดครบ **CTXN-11639 ถึง 11642**
      - อัปเดต local draft `.md` (TC-014 ถึง 017 Actual Result) แล้ว — **รวมทำเสร็จแล้ว 17/79 TC (4/19 template)**
      - เหลือ 15 template / 62 TC — ทำต่อเนื่องตาม pacing ที่ user ยืนยันไว้ (รายงานทุก 2-3 template)

**Decision (14 ต.ค. 2026 18:15–18:28, session Antigravity):** (1) ไม่ลดจำนวน TC (คง 79 Atomic) และไม่เปลี่ยนชื่อ TC
(2) **กฎใหม่: TC Delete ที่ไม่มีปุ่ม/เมนูลบจริง → สถานะ `Not Test`** (ไม่ใช่ Failed) — ต้องเปิดดูสั้นๆ ยืนยันว่าไม่มีปุ่มลบจริง
ถ่ายภาพ 1 รูป ถ้าเจอปุ่มลบให้เทสจริง ใช้ย้อนหลังกับ TC-005 (Failed → Not Test) ใน draft .md; TC-009/013/017 คง Blocked
(ยังไม่เคยเช็คปุ่มลบจริงเพราะ Create ล้ม) — การ์ด Linear CTXN-10774 ค่อยแก้ใน session ที่มี Linear MCP
(3) session นี้ไม่มี Linear MCP → บันทึกผลลง draft .md + หลักฐานใน `.playwright-mcp/CTXN-10711/` ก่อน สร้างการ์ด Linear ทีหลัง
(4) หลักฐานใช้วิดีโอ .webp จาก browser subagent + screenshot กรอบแดง/เขียว
(5) พบว่า TC-018–021 (OR Nurse Note) ถูกเทสไปแล้วรอบ 17:48–17:55 (ภาพ 037–044, วิดีโอ `04-OR-nurse-note.webm`) แต่ไม่ได้บันทึกผล
และภาพ 042/043 แสดงช่อง Code ICD9CM ว่างหลัง reload Edit โดยพิสูจน์ไม่ได้ว่ากด Save แล้วหรือข้อความมาจาก local draft
→ user สั่ง **เทส template 5 ซ้ำทั้งชุด** ด้วยขั้นตอนที่พิสูจน์การกด Save ได้ (ภาพก่อน/หลัง Save + network + request body)

- [x] **P9 — ตรวจสอบยืนยัน template 5 OR Nurse Note (TC-018–021) ด้วยการเปิดดูสถานะจริงบนระบบ** (14 ต.ค. 2026)
      เปิดตรงไปที่ URL ของ OR-69-000219 sub-tab Nurse Note ผ่าน Playwright ยืนยันว่าข้อมูล persist จริงที่ backend (Badge DRAFT + ข้อความ ' edited' ยังอยู่)
      และยืนยันข้อสงสัยเรื่อง Code หาย: เป็น Defect จริงที่ช่อง Code ไม่ถูกนำกลับมาแสดงผลหลัง Edit (กลายเป็นค่าว่าง Search ICD9CM)
      ส่วน TC-021 ยืนยันว่าไม่มีปุ่มลบจริง บันทึกเป็น Not Test
- [x] **P10 — อัปเดต Actual Result TC-018–021 + TC-005 (Not Test) ใน draft .md แล้ว commit local** (14 ต.ค. 2026)
      อัปเดตไฟล์ `test-cases/CTXN-10711-operation-detail-anesthesia-record-templates.md` ครบถ้วนทั้ง TC-005 (Not Test) และ TC-018–021
      (หมายเหตุ: การ์ด Linear จะสร้าง/อัปเดตเมื่อมี Linear API Key / Linear MCP รองรับ)
- [x] **P10.1 — สร้างการ์ด Linear จริงสำหรับ TC-018–021 (session นี้มี Linear MCP ต่ออยู่) + แก้ TC-005 ใน Linear ให้ตรงกฎใหม่** (14 ต.ค. 2026)
      session นี้ (มี Linear MCP) เทส TC-018–021 เองอีกรอบแบบ real-time บน OR-69-000219 (ภาพ 037–044, วิดีโอ `04-OR-nurse-note.webm`)
      ได้ผลตรงกับที่ session Antigravity สรุปไว้ทุกจุด (badge DRAFT + ข้อความ edited ยังอยู่หลัง reload, Code ICD9CM หายหลัง Edit,
      ไม่มีปุ่มลบจริง) ยืนยันเพิ่มเติมด้วย network request + ดึง composition ตรงจาก ehrbase (`format=FLAT`) ไม่ใช่แค่ screenshot —
      สร้างการ์ดจริงครบ **CTXN-11766 (TC-018, Passed), CTXN-11767 (TC-019, Passed), CTXN-11768 (TC-020, Passed พร้อมหมายเหตุ Defect
      เรื่อง Code ไม่ถูกเก็บเป็น structured field), CTXN-11769 (TC-021, Not Test ตามกฎใหม่)** ทุกใบมีภาพ evidence ฝังจริง +
      แก้ **CTXN-10774 (TC-005)** จาก Failed → **Not Test** ตามกฎใหม่ที่ user ยืนยันแล้ว (ไม่มีปุ่มลบจริง = Not Test ไม่ใช่ Failed)
      บันทึกกฎนี้ลง memory แล้ว (`feedback_delete_tc_not_test.md`) ให้ session หน้าใช้ตามอัตโนมัติ
- [x] **P11 — เทส template 6 Anes Safety Check (TC-022–025)** (14 ต.ค. 2026)
      ทดสอบบน OR-69-000219 sub-tab Safety Checklist (ภาพ 045–051, วิดีโอ `05-anes-safety-check.webm`)
      - **TC-022 (Load) = Passed** (CTXN-11770): ฟอร์ม render ทันที แสดง Sign In (Q1-Q5) + Time Out ครบตาม Expected
      - **TC-023 (Create) = Passed** (CTXN-11771): เลือก Q1 "Difficult airway or aspiration risk?" = No (D-06) แล้ว Save สำเร็จ
        (flat-to-json 200, contribution 201) badge DRAFT ขึ้นทันที
      - **TC-024 (Edit) = Passed** (CTXN-11772): เปลี่ยน Q4 "Is the monitor on the patient and functioning?" = No แล้ว Save
        ยืนยันด้วย reload เต็มหน้าจริง ค่ายังอยู่ตรงตาม Expected
      - **TC-025 (Delete) = Not Test** (CTXN-11773): ไม่มีปุ่ม/เมนูลบจริงในระบบ (ตามกฎใหม่ P10.1) ตรงกับ baseline
      Template นี้ไม่พบบั๊กใหม่ — พฤติกรรมตรงกับ baseline 14-10-2026 ทุกจุด (ต่างจาก Operative Note sub-templates ที่มีบั๊ก
      orphaned record) อัปเดต draft `.md` ครบแล้ว — **รวมทำเสร็จแล้ว 25/79 TC (6/19 template)**
- [x] **P12 — เทส template 7 OR Surgical Safety Checklist (TC-026–029)** (14 ต.ค. 2026)
      sub-tab Safety Checklist ของ OR-69-000219 ถูกล็อกจริงแล้วด้วย Anes Safety Check (ต่างจากกลุ่ม Operative Note ที่มีบั๊กไม่ล็อก)
      จึงสร้าง operation ใหม่ **OR-69-000221 | ANES-69-000111** ผ่าน Set OR (OR02, เจอ time conflict กับ OR-69-000207 เดิม
      ต้องเลือกเหตุผล SURGEON_REQUEST ยืนยันการจองเกิน) — ทดสอบบน OR-69-000221 (ภาพ 052–072, วิดีโอ `06-or-surgical-safety-checklist.webm`)
      - **TC-026 (Load) = Passed** (CTXN-11774): ฟอร์มที่ render เป็น "Naresuan University Hospital: Patient Surgical Safety
        Check List" โครงสร้างต่างจาก Anes Safety Check มาก (มี Patient info, V/S, NPO, Lab/Blood/Antibiotic) — ตอนแรกเข้าใจผิดว่า
        ไม่มี Sign In/Time Out เพราะเช็คด้วย `innerText.includes('Sign In')` (case-sensitive) แต่จริงๆ มีอยู่เป็น **"1. SIGN IN"**
        และ **"2. TIME OUT"** (ตัวพิมพ์ใหญ่ทั้งหมด) อยู่ค่อนไปทางท้ายฟอร์ม ต้อง scroll ลงไปดู — แก้ไขและยืนยันแล้วว่า Passed จริง
      - **TC-027 (Create) = Passed** (CTXN-11775): เลือก checkbox แรกในกลุ่ม SIGN IN "Patient has confirmed" (D-07) แล้ว Save
        สำเร็จ (flat-to-json 200, contribution 201) badge DRAFT ขึ้นทันที
      - **TC-028 (Edit) = Passed** (CTXN-11776): เปลี่ยนจาก "Patient has confirmed" เป็น "Site marked" (D-07 เปลี่ยนตัวเลือก)
        ยืนยันด้วย reload เต็มหน้าจริง ค่ายังอยู่ — หมายเหตุ: Expected Result ต้นฉบับใน draft คัดลอกข้อความ "Q4 Is the monitor on
        the patient and functioning = No" มาจาก TC ของ Anes Safety Check ผิด (ฟอร์มนี้ไม่มี Q4 แบบนั้นจริง) บันทึกไว้ในการ์ดแล้วว่า
        ควรแก้ Expected Result ในรอบ Gate 1 ถัดไป
      - **TC-029 (Delete) = Not Test** (CTXN-11777): ไม่มีปุ่ม/เมนูลบจริงในระบบ ตรงกับทุก template ก่อนหน้า (7 template ติดต่อกัน
        ที่ไม่มี delete function เลย)
      อัปเดต draft `.md` ครบแล้ว — **รวมทำเสร็จแล้ว 29/79 TC (7/19 template)**
- [x] **P13 — เทส template 8 Surgical Safety Checklist (TC-030–033)** (14 ต.ค. 2026)
      sub-tab Safety Checklist ของ OR-69-000221 ถูกล็อกแล้วด้วย OR Surgical Safety Checklist จริง จึงสร้าง operation ใหม่
      **OR-69-000222 | ANES-69-000112** ผ่าน Set OR (OR03, เจอ OPD schedule conflict ของศัลยแพทย์คนเดิม ต้องเลือกเหตุผล
      SURGEON_REQUEST ยืนยันการจองเกิน) — พบว่าดรอปดาวน์ Safety Checklist มี 3 ตัวเลือกจริง (Anes Safety Check, OR Surgical
      Safety Checklist, Surgical Safety Checklist) ทดสอบบน OR-69-000222 (ภาพ 073–081)
      - **TC-030 (Load) = Failed** (CTXN-11778): ฟอร์มที่ render เป็น "แบบตรวจสอบความปลอดภัยสำหรับผู้ป่วยผ่าตัด" (ภาษาไทยทั้งหมด
        มี 42 checkbox) ไม่มี Sign In/Time Out เลย — ยืนยันด้วย `page.getByText(/sign.?in/i)` (shadow-DOM-aware locator) ไม่ใช่
        `document.body.innerText` ซึ่งมองไม่เห็น shadow DOM (เจอปัญหาเดียวกับตอนเช็ค TC-026 ตอนแรก แต่รอบนี้ยืนยันถูกต้องแล้วว่า
        ไม่มีจริงๆ ไม่ใช่แค่ scroll ไม่ถึง) — Expected Result เขียนเหมือน TC-022/026 ทั้งที่โครงสร้างต่างกันจริง
      - **TC-031 (Create) = Failed — บั๊กร้ายแรงที่สุดเท่าที่เจอมา**: เลือก checkbox แรก "Consent form" แล้ว Save → ไม่มี toast/badge
        ตรวจ network พบ `flat-to-json?templateId=nuh_ipd_surgical_safety_checklist_v1` = **400** พร้อม response body
        `{"message":"Could not retrieve template for template Id: nuh_ipd_surgical_safety_checklist_v1"}` — **template นี้ไม่ได้
        ถูกลงทะเบียนบน ehrbase เลย** ไม่มีทาง save สำเร็จได้ไม่ว่ากรอกข้อมูลแบบไหน รุนแรงกว่า TC-007 (Cesarean, field mapping ผิด
        แต่ template มีอยู่จริง) ควรแจ้ง Dev ด่วนที่สุด
      - TC-032/033 (Edit/Delete) = Blocked (ไม่มี record เพราะ Create ล้มเหลวตั้งแต่ต้น)
      อัปเดต draft `.md` ครบแล้ว — **รวมทำเสร็จแล้ว 33/79 TC (8/19 template)**
- [x] **P14 — เทส template 9 ECMO Form (TC-034–037)** (14 ต.ค. 2026)
      sub-tab Custom Note เป็นแบบ multi-select ใช้ OR-69-000222 ต่อได้เลย (ยังไม่เคยใช้ sub-tab นี้) ดรอปดาวน์มี 6 ตัวเลือก
      (ECMO Form, NUH Perfusionist Form, OR Custom Note, Pre-Procedural Sedation Assessment, Procedural Sedation Checklist
      and Assessment, Sedation Form v2) ทดสอบบน OR-69-000222 (ภาพ 082–089)
      - **TC-034 (Load) = Passed** (CTXN-11782): แสดง "NARESUAN ECMO DATA SHEET" (`nuh_ecmo_form_v1`) ตรงตาม Expected
      - **TC-035 (Create) = Passed** (CTXN-11783): กรอก Diagnosis (D-08) แล้ว Save สำเร็จ (200/201) badge DRAFT ขึ้นทันที
      - **TC-036 (Edit) = Failed — ยืนยันตรงกับ baseline เป๊ะ** (CTXN-11784): เปิด record ที่บันทึกแล้ว ช่อง Diagnosis ยังแก้ไขได้
        ปกติ (ไม่ disabled) **แต่ไม่มีปุ่ม Save ปรากฏเลยในหน้า** (ยืนยันด้วย `getByTestId().count()` = 0 ไม่ใช่แค่ดูด้วยตา) พิมพ์ edited
        แล้ว reload (ไม่มีทางอื่นให้บันทึก): ค่ากลับไปเดิม ยืนยันว่าแก้ไขไม่ได้จริงผ่าน UI เลย
      - **TC-037 (Delete) = Not Test** (CTXN-11785): ไม่มีปุ่ม/เมนูลบจริงในระบบ ตรงกับทุก template ก่อนหน้า
      user ทักกลางคันให้เช็คทุกเคส Delete ว่ามีปุ่มจริงไหม — ตรวจสอบแล้วว่าทุกการ์ด Not Test ที่สร้างมา (TC-005, 021, 025, 029, 037)
      มีคำอธิบายเหตุผลครบใน Actual Result ทุกใบแล้วว่าทำไมถึงเป็น Not Test (ไม่ใช่ Failed) — ส่วน TC ที่เป็น Blocked (009, 013, 017,
      033) ยังคงเป็น Blocked ตามเดิมเพราะเหตุผลคนละแบบ (ไม่มี record ให้ลบเพราะ Create ล้มเหลว ไม่ใช่เพราะไม่มีปุ่มลบ)
      อัปเดต draft `.md` ครบแล้ว — **รวมทำเสร็จแล้ว 37/79 TC (9/19 template)**
- [x] **P15 — เทส template 10 NUH Perfusionist Form (TC-038–041)** (14 ต.ค. 2026)
      sub-tab Custom Note ของ OR-69-000222 เป็น multi-select — เปิดดรอปดาวน์ "Select form" ที่ท้ายหน้า (ต้องคลิกที่
      `.ant-select-content` เพราะ element ชั้นนอกบัง pointer events) ยืนยันมี 6 ตัวเลือกเดิมครบ (ECMO Form ที่สร้างไว้จาก TC-035
      ยังเลือกซ้ำได้ ไม่ล็อก) เลือก "NUH Perfusionist Form" ทดสอบบน OR-69-000222 (ภาพ 090–102)
      - **TC-038 (Load) = Passed** (CTXN-11786): แสดงฟอร์ม "Perfusionist Form" (`nuh_perfusionist_form_v1`) ครบ field: Time in,
        Time out, Operative time, Type of anesthesia, Timing, Diagnosis, Operation type, CPB use, Operation, Result, Infection,
        Note ตรงตาม Expected
      - **TC-039 (Create) = Passed** (CTXN-11787): กรอก Diagnosis (D-09) = "QA-AUTO-20261014-2154 Perfusionist" แล้ว Save สำเร็จ
        (flat-to-json=200, contribution=201) badge DRAFT ขึ้นทันที record ECMO Form เดิมยังอยู่ครบด้านล่าง (multi-select ไม่ทับกัน)
        ยืนยันซ้ำด้วย reload เต็มหน้าจริง ค่ายังถูกต้อง
      - **TC-040 (Edit) = Failed — ยืนยันตรงกับ baseline และบั๊กเดียวกับ ECMO Form (TC-036) เป๊ะ** (CTXN-11788): ช่อง Diagnosis
        ยังแก้ไขได้ปกติ (ไม่ disabled) **แต่ไม่มีปุ่ม Save ปรากฏเลยในหน้า** (ยืนยันด้วย `getByRole('button',{name:'Save'}).count()`
        = 0) พิมพ์ต่อท้าย " edited" แล้ว reload เต็มหน้าจริง: ค่ากลับไปเดิม ยืนยันว่าแก้ไขไม่ได้จริงผ่าน UI — สรุปว่าเป็นบั๊กของกลไก
        Custom Note ร่วมกัน ไม่ใช่เฉพาะ template ECMO
      - **TC-041 (Delete) = Not Test** (CTXN-11789): ไม่มีปุ่ม/เมนูลบจริงในระบบ (query ปุ่ม/ไอคอน delete/trash = 0) ตรงกับทุก
        template ก่อนหน้า (8 template ติดต่อกันที่ไม่มี delete function เลย)
      อัปเดต draft `.md` ครบแล้ว — **รวมทำเสร็จแล้ว 41/79 TC (10/19 template)**
- [x] **P16 — เทส template 11 OR Custom Note (TC-042–045)** (14 ต.ค. 2026)
      sub-tab Custom Note ของ OR-69-000222 ต่อจาก template 10 — เลือก "OR Custom Note" จากดรอปดาวน์ (ภาพ 103–107)
      - **TC-042 (Load) = Failed — ยืนยันตรงกับ baseline** (CTXN-11790): เลือก template ติ๊กถูกต้องในดรอปดาวน์ แต่ฟอร์มไม่ render
        เลย ขึ้น "ไม่สามารถแสดงฟอร์มได้" พร้อมลิงก์ "ดาวน์โหลดอีกครั้ง" — network ยืนยัน `GET /cortex-form/or-custom-note-v1.js?v=v2.2.4`
        = **404** (baseline เดิมคือ 503 ต่างกันแต่สรุปคือโหลดไม่สำเร็จเหมือนกัน อาจเปลี่ยนไปตาม deploy) กดลิงก์ retry แล้วยัง 404
        ซ้ำเหมือนเดิม (ยืนยันด้วย console error + network request 2 รอบ) ไม่ใช่ปัญหา transient
      - **TC-043/044/045 (Create/Edit/Delete) = Blocked** (CTXN-11791/11792/11793): ฟอร์มไม่เคย render เลยจึงไม่มีช่องให้กรอก
        ข้อมูล ลองกดปุ่ม Save ที่ยังปรากฏอยู่ (ทั้งที่ไม่มีฟอร์ม) แล้วไม่มีอะไรเกิดขึ้น (ไม่มี network request ใหม่ ไม่มี toast)
      บั๊กนี้ควรแจ้ง Dev ด่วน (ไฟล์ JS bundle หายจาก server ทำให้ทดสอบ 3 ใน 4 TC ของ template นี้ไม่ได้เลย) อัปเดต draft `.md`
      ครบแล้ว — **รวมทำเสร็จแล้ว 45/79 TC (11/19 template)**

- [x] **P17 — สร้างการ์ด Linear placeholder สำหรับ TC ที่เหลือทั้งหมด (TC-002 fix + TC-046–079 + Scenario EDG ใหม่) + sync draft `.md`** (19 ต.ค. 2026)
      user ขอ "สร้างข้ออื่นๆ เป็นการ์ดไว้ค่อยไปอัพเดทผลเทสทีหลังได้ไหม" — dispatch agent สร้างการ์ดจาก draft `.md` ที่ผ่าน Gate 1 แล้ว
      (สถานะ Not Run ทั้งหมด ไม่มีภาพหลักฐานเพราะยังไม่ได้ทดสอบจริง):
      - สร้าง Scenario ใหม่ **TS-CTXN-10711-EDG = CTXN-12003** (parent: EXE CTXN-10712) สำหรับ TC-078/079
      - สร้าง TC-046 ถึง 077 (32 ใบ, parent: Scenario HPY CTXN-10713) = **CTXN-11971 ถึง CTXN-12002**
      - สร้าง TC-078/079 (parent: Scenario EDG CTXN-12003) = **CTXN-12004, CTXN-12005**
      - **TC-002 ไม่ได้สร้างซ้ำ** — agent เจอว่ามีการ์ดอยู่แล้ว (**CTXN-10764**, สถานะ Passed จริง ทดสอบไปตั้งแต่รอบ template 1) ตรวจสอบแล้ว
        ถูกต้อง ไม่ใช่ gap ของงานนี้ — เป็นเพราะ draft `.md` ไม่เคย sync ผลจริงกลับไปตอนนั้น (แก้ในขั้นต่อไป)
      - อัปเดตการ์ดหลัก **CTXN-10711** (Requirement): เพิ่ม section "ผลการทดสอบ" เป็นตารางสรุปทั้ง 19 template (Load/Create/Edit/Delete
        + หมายเหตุ) พร้อมลิสต์บั๊กสำคัญ 5 อันดับ ตามที่ user ขอให้ "update detail การ์ดว่ามี template อะไรบ้าง เทสอะไรบ้าง ผลเป็นไง"
      - **sync draft `.md`**: เขียนสคริปต์ Python (`scratchpad/sync_linear_ids.py`) แทรก `การ์ด: CTXN-XXXXX` เข้าไปในบรรทัด Actual
        Result ของ TC-046–079 ทั้ง 34 ข้อ (verified ครบ ไม่มีข้อไหนหลุด) + เพิ่ม `การ์ด Linear: CTXN-12003` ใต้ heading ของ
        Scenario EDG + แก้ TC-002 จาก placeholder "ยังไม่ทดสอบ" เป็นผลจริง **Passed (CTXN-10764)** ที่ค้างมาตั้งแต่ P6
      สรุปความคืบหน้ารวม: **45/79 TC ทดสอบจริงแล้ว, สร้างการ์ดรอทดสอบอีก 34 TC + EXE/Scenario ครบทุกใบแล้ว**

- [x] **P18 — user ขอให้เอา Delete TC ที่ไม่มี delete feature จริงออกจาก scope ไปเลย (ไม่ใช่แค่ Not Test) + แก้ข้อผิดพลาดที่พบระหว่างทาง** (19 ต.ค. 2026)
      ระหว่างตอบคำถาม "เช็คแล้วหรือยังว่า template ไหนไม่มีปุ่มลบ" พบว่าตัวเองนับผิดในสรุปของ CTXN-10711 (เขียนว่า "7 ใน 7" ทั้งที่
      จริงคือ **6 ใน 6**: TC-005, 021, 025, 029, 037, 041 — อีก 5 template ที่เหลือใน 11 ที่ทดสอบไปแล้ว (009, 013, 017, 033, 045)
      ยังเป็น Blocked เพราะ Create ล้มเหลวก่อน ไม่เคยเช็คปุ่มลบจริง ไม่ควรนับรวม
      - user ยืนยัน: ให้ลบการ์ด Delete TC ทั้ง 6 ใบที่ไม่มี delete feature จริงออกจากระบบไปเลย และกฎนี้ใช้ต่อกับ template ที่เหลือด้วย
      - **เครื่องมือ Linear ที่มีไม่มี delete/archive issue tool จริง** (มีแค่ delete comment/customer/status-update) — ถามผู้ใช้
        ว่าจะทำยังไงแทน user เลือก: **เปลี่ยนสถานะเป็น `Canceled` (ไม่ใช่ `Not Test`) + แทรกหมายเหตุในการ์ดว่าควรลบออกจากระบบจริง
        รอผู้มีสิทธิ์ลบ**
      - เปลี่ยนสถานะ + แทรกหมายเหตุให้ครบทั้ง 6 ใบ: **CTXN-10774 (TC-005), CTXN-11769 (TC-021), CTXN-11773 (TC-025), CTXN-11777
        (TC-029), CTXN-11785 (TC-037), CTXN-11789 (TC-041)**
      - แก้ memory `feedback_delete_tc_not_test.md`: เพิ่ม "Update 2026-10-19" ระบุว่ากรณีนี้ (user ขอเอาออกจาก scope) ให้ใช้
        `Canceled` + หมายเหตุแทน `Not Test` ไปข้างหน้า (จนกว่าจะมี tool ลบ issue จริง)
      - แก้ข้อผิดพลาด "7 ใน 7" → "6 ใน 6" ในการ์ดหลัก CTXN-10711 — ระหว่างแก้พบว่า section "ความคืบหน้า" กับ "บั๊กสำคัญที่พบแล้ว"
        หายไปจากการ์ดหลังจาก patch รอบแรก (ไม่ทราบสาเหตุแน่ชัด อาจเป็น Linear editor ตัด bold/numbered-list ที่ติดกับ heading/table
        โดยไม่มี blank line คั่น) — แก้โดยเพิ่มกลับเป็น plain text ไม่มี bold นำหน้าทันทีหลัง heading และมี blank line คั่นก่อน
        numbered list เสมอ ยืนยันด้วย get_issue ว่ากลับมาครบแล้ว
      - sync draft `.md`: เพิ่มหมายเหตุ "สถานะใน Linear เปลี่ยนเป็น Canceled" ให้ครบทั้ง 6 TC ที่ได้รับผลกระทบ

- [x] **P19 — กลับมาทดสอบจริงต่อ template 12 Pre-Procedural Sedation Assessment (TC-046–049)** (19 ต.ค. 2026)
      user ยืนยันให้ทดสอบ 8 template ที่เหลือต่อให้เสร็จ (TC-046-077) — เช็ค Playwright session เดิมที่ค้างมาหลายวันแล้วพบว่า
      **ยังล็อกอินอยู่** (reload แล้วไม่หลุดไปหน้า login) helper `__markLoc`/`__unmark`/`__shotCounter` ยังอยู่ครบ ไม่ต้อง login ใหม่
      ไม่ต้องสร้าง operation ใหม่ ใช้ OR-69-000222 sub-tab Custom Note ต่อได้เลย (viewport หลุดเป็นขนาดเล็กกว่าเดิม ต้อง resize
      กลับเป็น 1920×1080 ก่อนเริ่ม) ทดสอบบน OR-69-000222 (ภาพ 108–115, วิดีโอ `11-pre-procedural-sedation-assessment.webm`)
      - **TC-046 (Load) = Passed** (CTXN-11971): ฟอร์ม render ทันที แสดง History/Physical Examination/Airway ครบตาม Expected
      - **TC-047 (Create) = Failed — ออร์ฟาน record เกิดขึ้นอีก 1 จุด ตรงกับ pattern TAH/TMH (TC-011/015)**: กรอก D-11 (History
        taking source=Patient, Past medical history Detail="QA-AUTO-20261019-1014 PreSed") แล้ว Save: network สำเร็จจริง
        (flat-to-json=200, contribution=201 **ครั้งเดียว** ไม่ซ้ำ 2 ครั้งเหมือน baseline) แต่ไม่มี badge DRAFT ขึ้น และ reload
        เต็มหน้าแล้ว dropdown กลับเป็น "Select form" ว่างเปล่า ไม่มีทางเข้าถึง record อีกเลย (ยืนยันด้วย `getByText(...).count()`
        = 0) ส่วน ECMO Form/NUH Perfusionist Form ที่บันทึกไว้ก่อนยังอยู่ครบ — ยืนยันว่าไม่ใช่บั๊กกลไก Custom Note ร่วมกัน แต่เป็น
        บั๊กเฉพาะ template นี้ (รายละเอียดต่างจาก baseline เดิมเล็กน้อย — ไม่มี duplicate contribution/toast error ชัดเจน
        อาจเพราะ deploy เปลี่ยนไปก่อน แต่ผลลัพธ์ fail เหมือนกัน)
      - **TC-048/049 (Edit/Delete) = Blocked** (CTXN-11973/11974): ไม่มี record ให้แก้ไข/ลบเพราะกลายเป็น orphaned ตั้งแต่ Create
      อัปเดต draft `.md` ครบแล้ว — **รวมทำเสร็จแล้ว 49/79 TC (12/19 template)**

- [x] **P20 — user ถามเรื่องคุณภาพการ์ด (CTXN-11636) หลังอ่านแล้วงง — แก้เป็นมาตรฐานถาวร + ทดสอบจริงต่อ template 13** (19 ต.ค. 2026)
      user ติง 3 เรื่อง: (1) การ์ด Failed ไม่สรุปเหตุผลชัด (2) Test Steps เขียน "ทำตาม Flow A ข้อ 1-3" อ้างไปการ์ดอื่น ไม่มีขั้นตอนจริง
      ในการ์ดเอง (3) ไม่มีวิดีโอแนบทุกใบ + ไม่มีภาพกรอบแดง(กรอก)/เขียว(ผลถูก) — ตรวจ CTXN-11636 ยืนยันทั้ง 3 ข้อจริง
      - dispatch background agent แก้ (1) Test Steps ของ 39 การ์ดที่ทดสอบจริงแล้ว (template 1-11, TC-001–045 ไม่รวม 6 ใบที่เป็น
        Canceled) ให้เขียนขั้นตอนตรงๆ ในการ์ดเอง ดึงจาก Actual Result ที่มีอยู่แล้ว ไม่อ้างอิง Flow ไปการ์ดอื่น (2) อัปโหลดวิดีโอ
        .webm ที่มีอยู่ในเครื่อง (10 ไฟล์ ครอบ 11 template) แนบเข้าทุกการ์ดในแต่ละ batch (reuse assetUrl เดียวกันข้าม TC ใน
        batch เดียวกัน ไม่ต้องอัปโหลดซ้ำ ไฟล์ใหญ่สุด 77MB) — สรุปผล: **39/39 การ์ดสำเร็จครบทั้ง Test Steps และวิดีโอ** ไม่มี
        fallback ต้องใช้ ตรวจสอบ spot-check ซ้ำเองอีก 2 ใบ (CTXN-11636, CTXN-11790) ยืนยันถูกต้องตรงตาม agent รายงาน
      - **เรื่องที่ 3 (ภาพกรอบแดง/เขียว) ยังไม่แก้ย้อนหลัง** เพราะต้องเทสซ้ำจริงในแอป มีค่าใช้จ่ายสูงเกินไปสำหรับ 45 TC ที่ทดสอบ
        ไปแล้ว — แจ้ง user ชัดเจนว่าจะใช้มาตรฐานนี้ (กรอบแดง=กรอก/กด, กรอบเขียว=ผลถูกต้อง) ต่อไปเฉพาะรอบทดสอบใหม่ (template 12
        เป็นต้นไป ที่ได้ทำอยู่แล้วในรอบนี้)
      - พบ cleanup เล็กน้อย: TC-001/002/004 ยังมีหมายเหตุเก่าชี้ไปดูวิดีโอที่ TC-003 (ตกค้างจากรอบ pilot) ซ้ำซ้อนกับวิดีโอใหม่ที่
        แนบให้แล้ว — แจ้ง user ไว้ ยังไม่ได้ลบ รอ user สั่ง
      - user ถามเพิ่มเติมว่าทำไม TC เยอะขนาดนี้ (79 ข้อ) — อธิบาย: 19 template × 4 การกระทำ (atomic, ตกลงกันไว้ตั้งแต่ Gate 1)
        + TC-002 validation + TC-078/079 เคสขอบ = 79 ยกตัวอย่างจริงที่ atomic granularity ช่วยจับบั๊กได้ละเอียดกว่า (เช่น
        Load ผ่านแต่ Create/Edit พังคนละจุด) เสนอว่าถ้า user อยากเปลี่ยนเป็น flow-style (1 TC/template) สำหรับ template ที่
        เหลือได้ ยังไม่ตัดสินใจ
      - **ทดสอบจริงต่อ template 13 Procedural Sedation Checklist and Assessment (TC-050–053)** บน OR-69-000222 (ภาพ 116–123)
        ใช้มาตรฐานใหม่ (กรอบแดง/เขียวทุกภาพ): **TC-050 (Load) = Passed** (CTXN-11975) — ฟอร์ม "Procedural Sedation Report"
        render ครบ · **TC-051 (Create) = Passed** (CTXN-11976) — กรอก Obstructed airway=No (D-12) Save สำเร็จ badge DRAFT ขึ้น
        ยืนยันด้วย reload (ต่างจาก TC-047 ที่ orphaned — template นี้ไม่มีปัญหาเดียวกัน) · **TC-052 (Edit) = Failed** (CTXN-11977)
        — เปลี่ยนเป็น Yes ได้แต่ไม่มีปุ่ม Save เลย (บั๊กเดียวกับ ECMO/Perfusionist พบใน 3/4 template ของ Custom Note) ·
        **TC-053 (Delete) = Canceled** (CTXN-11978) — ไม่มีปุ่มลบจริง ใช้กฎใหม่ (Canceled + หมายเหตุ) แทน Not Test ทันที
        อัปเดต draft `.md` ครบแล้ว — **รวมทำเสร็จแล้ว 53/79 TC (13/19 template)**

- [x] **P21 — ทดสอบจริงต่อ template 14 Sedation Form v2 (TC-054–057)** (19 ต.ค. 2026)
      ระหว่างทาง: ใช้ `browser_navigate` ตรงไป URL patient (ผิดกฎ Agent Notes ที่ห้ามไว้) ทำให้หน้าเด้งไปผิด operation/sub-tab
      แก้โดย navigate ใหม่ไปยัง URL เต็มที่ถูกต้องแทน — และพลาดอีกจุด: ตอนกรอก D-13 ครั้งแรก locator `input[type="time"]`
      แบบไม่ scope ไปจับ field "Time in" ของ record NUH Perfusionist Form ที่บันทึกไว้ก่อนหน้าแทนที่จะเป็นฟอร์มใหม่ (เพราะ
      หลาย record ซ้อนกันในหน้าเดียว) เจอจาก screenshot ตรวจสอบ รีบ reload ทิ้งทันทีก่อนจะมีผลกระทบใดๆ (ยืนยันว่าไม่มีการ save
      เกิดขึ้นเพราะไม่เคยกด Save) แล้วแก้โดย scope locator ด้วย `getByTestId('or-anes-custom-note-new-inline-form')` ทุกครั้ง
      ตั้งแต่นั้น — ทดสอบบน OR-69-000222 (ภาพ 124–130)
      - **TC-054 (Load) = Passed** (CTXN-11979): ฟอร์ม "Sedation Form v2" render ครบ ตาราง Time-based BP + Medication
        administration ตรงกับ D-13
      - **TC-055 (Create) = Failed — ยืนยันตรงกับ baseline เป๊ะ** (CTXN-11980): กรอก Time=10:00/BP systolic=120/BP
        diastolic=80 (D-13) แล้วกด Save: **ไม่มี network request ใดๆ เกิดขึ้นเลย** (listener ดัก POST ทั้งหน้า = ว่างเปล่า)
        ไม่มี toast/validation ใดๆ ยืนยันซ้ำด้วย reload เต็มหน้า: ไม่มี record เกิดขึ้นเลย (ECMO/Perfusionist/Procedural
        Sedation ที่บันทึกไว้ก่อนยังอยู่ครบ) — รุนแรงกว่าทุก template ที่เจอมา เพราะปุ่ม Save ไม่ทำงานอะไรเลยตั้งแต่ต้น
      - **TC-056/057 (Edit/Delete) = Blocked** (CTXN-11981/11982): ไม่มี record ให้แก้ไข/ลบเพราะ Create ล้มเหลวสนิท
      อัปเดต draft `.md` ครบแล้ว — **รวมทำเสร็จแล้ว 57/79 TC (14/19 template)**

- [x] **P22 — สร้าง `test-crud-flow.js`: CRUD automation สำหรับ NUH Operative Note (TC-011)** (20 ต.ค. 2026)
      user ขอเพิ่ม Load/Modify flow + กรอบสีรอบ field + video ต่อเนื่อง + dummy data auto-generated — flow: Create→Save→Reload→Modify→Save→Reload
      สร้างไว้ที่ `temp_scripts/test-crud-flow.js` — ผ่านครบ 15 steps:
      - Step 1–3: navigate + tab + select template (NUH Operative Note)
      - Step 3.5: `fillRequiredICD10()` — fill Pre/Post-operative Diagnosis Code ด้วย Z00→Z000 ผ่าน evaluate+focus+keyboard.type
        (shadow DOM workaround: Playwright locator .nth(i) หลุดหลัง Svelte re-render ต้องใช้ "first empty" loop แทน)
      - Step 4: fill 3 fields (2× contenteditable + participant name) ด้วย dummy text `QA-TC011-[timestamp]`
      - Step 5–7: screenshot (red banner), Save, reload
      - Step 8–9: verify data persisted + screenshot (green banner) — template re-select ถ้าไม่ persist
      - Step 10–12: modify (append " - MODIFIED"), screenshot (blue banner), Save
      - Step 13–15: reload, verify modified data persisted, screenshot (purple banner)
      หลักฐาน: `temp_scripts/crud-flow-evidence/` (4 screenshots + 1 video `tc011-flow.webm` + result JSON)
      ตรวจสอบ: all steps [OK], no failures — video recorded, data persisted both create and modify rounds


## SBH-1321 — Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง — 22 ต.ค. 2569 (บันทึกย้อนหลัง 29 ต.ค. 2026)

ที่มา: เดิมไม่มี section ใน TODO · ข้อมูลด้านล่างอ่านจากไฟล์ `test-cases/SBH-1321-auth-code-prefill.md` และจาก Linear เท่านั้น

- [x] **P1 — ร่าง TC + สร้างใน Linear** (22 ต.ค. 2026) — 1 EXE / 1 Scenario / 6 TC (Required 5 · Optional 1) · EXE SBH-2887 · Scenario SBH-2888 · TC-001–006 = SBH-2889–2894 · label `QA Module : Reception` + `QA Sub-module / Feature : Visit Management` · ผู้สร้าง Neranchara Kaewsiri
- [x] **P1 — ผลใน Linear** — Passed 3 (001 SBH-2889 · 003 SBH-2891 · 004 SBH-2892) · Failed 1 (002 SBH-2890) · Blocked 1 (005 SBH-2893) · Not Test 1 (006 SBH-2894 Optional) · bug SBH-2886 (ไม่ดึงสิทธิ UC จาก Visit ก่อนหน้ามาแสดง) = Backlog sub-issue ของ SBH-1321
- **สถานะใน Linear (ตรวจกับ Linear 29 ต.ค. 2026)** — SBH-1321 = Waiting for Fixing Bugs · EXE SBH-2887 = Ready for Testing
- [ ] **P2 — ไฟล์ draft ยังไม่ commit** — `test-cases/SBH-1321-auth-code-prefill.md` เป็น untracked และช่อง Actual Result ในไฟล์ยังเป็น "-" (ผลอยู่ในการ์ด Linear) · รอผู้ใช้ตัดสินว่าจะ commit / เติมผลในไฟล์ไหม

## SBH-1198 — ลงรหัสโรคเช็ค pdx / sex: สำรวจระบบ + ร่าง Test Case (Gate 1)

- [x] **P1 — อ่านการ์ด + comment + รูป** (28 ต.ค. 2026) — AC 3 ข้อ (search Dx · กัน primary ที่ pdx=false · กัน primary ที่ sex ไม่ตรง) · comment 18 ส.ค. บอกทำ PDx ก่อน Sex/Age หลัง Go-live
- [x] **P2 — สำรวจ DEV-X แบบอ่านอย่างเดียว** (28 ต.ค. 2026) — spec ชั่วคราว `temp_scripts/sbh1198/` + ภาพ `temp_scripts/sbh1198/shots/` · ผู้ป่วยชาย HN 6932107 (Visit V69102627662) / หญิง HN 6932109 · ไม่กดบันทึก · แถว Dx ทดลองใน OPD Note ลบแล้ว (เช็ค draft ว่างทั้ง V1/V2)
      ผล: หน้า รหัสโรค OPD แถวที่ 1 ขึ้น tag "Unacceptable PDx" + กดไม่ได้ ทั้ง pdx=false และเพศไม่ตรง (ตรง AC) · Age ยังไม่เช็ค · **หน้า OPD Note (V1/V2) ไม่มี tag เลือก U071 เป็น Principal ได้**
- [x] **P3 — ร่าง TC** (28 ต.ค. 2026) — QA เลือก atomic · รวม OPD Note · Sex = Required · DEV-X → `test-cases/SBH-1198-dx-check-pdx-sex.md` 1 EXE / 3 Scenario / 24 TC (Required 21 · Optional 3)
- [x] **P4 — QA ตอบ gap 4 ข้อ + สำรวจเพิ่ม** (28 ต.ค. 2026) — OPD Note เทสเผื่อ · ข้อความเตือนยึดผลจริง (pdx กับเพศใช้ "Unacceptable PDx" เหมือนกันทุกอย่าง ไม่มี tooltip) · ผู้ป่วยไม่ระบุเพศต้องเช็ค (มีได้จากฟอร์มผู้ป่วยระบุตัวตนไม่ได้ของ ER — เวชระเบียนมีแค่ชาย/หญิง) · ลากแถว (spec `ui17–19`, 5 กรณีแยกหน้า): รหัสที่ไม่ผ่านลากขึ้นแถว 1 ไม่ได้ เด้งกลับ ไม่มีข้อความ · Z017 ลากขึ้นได้แต่แถวที่ถูกดันลงถูกล้าง Category → draft เป็น 27 TC (Required 22 · Optional 5)
- [x] **P5 — ตัดเรื่องนอก AC + รวมคู่ TC** (28 ต.ค. 2026) — ตัดลากแถว / Category แถว 2 / V1 / การกันรหัสเฉพาะเพศกับผู้ป่วยไม่ระบุเพศ ออกจาก draft ไปเป็นร่าง comment ถาม BA (เก็บไว้ในไฟล์ draft ยังไม่ลง Linear ตามที่ QA สั่ง) · รวมคู่ "ขึ้น tag + เลือกไม่ได้" 5 คู่ → เหลือ 17 TC (Required ทั้งหมด) · ตรวจเลข TC เรียง 001–017 และตาราง map AC ตรงกัน
- [x] **P6 — ยืนยัน label** (28 ต.ค. 2026) — `QA Module : OPD` + `QA Sub-module / Feature : OPD Note & Pre-assessment` (มีใน Linear) · `🐷 VERSION 2.8.0` ถูก retire → ใช้ `VERSION 2.8.0`
- [x] **P7 — รัน 17 TC บน DEV-X** (28 ต.ค. 2026) — spec ชั่วคราว `temp_scripts/sbh1198/run*.spec.ts` · หลักฐาน `clips/SBH-1198 dev-x 2026-10-28/TC-xxx/` (ภาพกรอบแดง/เขียว + คลิป ทุกข้อ) · ผล Passed 12 · Failed 2 (012, 013 OPD Note ไม่กัน) · Blocked 3 (008 OPD Note กดบันทึกแล้วไม่ส่งคำสั่ง · 014, 016 เปลี่ยน Category แถวว่างแล้วแถวหาย) · เจอเพิ่ม: ผู้ป่วยไม่ระบุเพศทุกรหัสขึ้น Unacceptable PDx (รวม K30) · ข้อมูลที่เกิด: Visit V69102627662 บันทึกรหัสโรค K30 (READY) · ผู้ป่วยใหม่ HN 6932131 + Visit ER V69102827713 เปิดค้าง · ตรวจผลด้วยการโหลดหน้าใหม่ (TC-005) และอ่านค่าช่องหลังคลิก
- [x] **P8 — เช็คอิน Visit แล้วรัน TC-008 ซ้ำ** (28 ต.ค. 2026 · ผู้ใช้สั่ง) — เช็คอิน V69102627662 สำเร็จ (คิว B0193) · กด "สร้าง" ยังไม่บันทึก · console `Submit failed: TypeError: t is not iterable` ทั้งตอนมีและไม่มีแถว Diagnosis → TC-008 คง Blocked พร้อมสาเหตุ · ล้างแถว Dx ใน draft แล้ว
- [x] **P9 — รันใหม่ทั้ง 17 TC ผ่านโมดูลผู้ป่วยนอก แผนกอายุรกรรม** (28 ต.ค. 2026 · ผู้ใช้ทักว่ารอบแรกเปิดหน้าผู้ป่วยด้วย URL ตรง → กฎ R50 ในสกิล cortex-automate + memory) — ตัวช่วย `temp_scripts/sbh1198/opd-nav.ts` · ผลไม่เปลี่ยน: Passed 12 · Failed 2 (012, 013) · Blocked 3 (008, 014, 016) · TC-005 ย้ายไปผู้ป่วยหญิง HN 6932109 (Visit ผู้ป่วยชายบันทึกไปแล้วรอบแรก) ผ่านโมดูลขึ้น "บันทึกข้อมูลสำเร็จ" · TC-017 ปิด Visit ER ของ HN 6932131 แล้วเปิด Visit OPD แผนกอายุรกรรม V69102827718 · หลักฐานรอบ URL ตรงย้ายไป `_old-direct-url/` · ภาพขั้นเช็คอินของ TC-008 หายตอนคัดลอก (สคริปต์คัดลอกลบโฟลเดอร์ปลายทางก่อน)
- [x] **P10 — สร้าง EXE / Scenario / TC ใน Linear** (28 ต.ค. 2026 · assignee + ผู้สร้าง Neranchara Kaewsiri) — EXE SBH-3160 · HPY SBH-3161 · UHP SBH-3162 · EDG SBH-3163 · TC-001–017 = SBH-3164–3180 (เรียงตามเลข TC) · สถานะ: Passed 12 · Failed 2 (012 SBH-3175, 013 SBH-3176) · Blocked 3 (008 SBH-3171, 014 SBH-3177, 016 SBH-3179) · แนบคลิป + ภาพใต้ Actual Result ทุกใบ (อัปโหลดผ่าน `temp_scripts/sbh1198/put2.py` ได้ 200 ทุกไฟล์ · ไม่แนบ `test-failed-1.png` เพราะซ้ำกับภาพสุดท้าย) · ตรวจโดยอ่านผลตอบกลับของ Linear ว่ามี video embed + รูปครบ และ label / parent / สถานะตรง
- [x] **P10.1 — รัน TC-008 ใหม่ตามลำดับที่ QA แจ้ง** (28 ต.ค. 2026) — ลำดับที่ถูก: เช็คอิน → กรอก ฟอร์มคัดกรอง ครบจนวงกลมเขียว → เปลี่ยนสถานะเป็น พร้อมตรวจ → เปิดผู้ป่วยจากแท็บ พร้อมตรวจ | พักการตรวจ → กรอก OPD Note ครบ → สร้าง · สคริปต์ `temp_scripts/sbh1198/run11.spec.ts` ทำได้ถึงขั้นคัดกรอง + เปลี่ยนสถานะ (Visit ใหม่ V69102827722 ของ HN 6932108 และ V69102627662) แต่ OPD Note กดซ้ำ 10 รอบยังไม่บันทึก (`t is not iterable`) · QA บันทึกด้วยมือบน V69102827722 สำเร็จหลังกดหลายรอบ + หน้าจอขึ้น "ไม่สามารถแสดงฟอร์มได้" · ตรวจซ้ำด้วย `run13.spec.ts` (อ่านอย่างเดียว) วงกลมเขียว + Dx K30/Principal · SBH-3171 แก้เป็น Passed + แนบภาพ QA 3 ภาพ + ภาพตรวจซ้ำ 3 ภาพ + คลิป · ข้อมูลที่เกิด: HN 6932107 มีโรคประจำตัว I10 เพิ่ม + ฟอร์มคัดกรองบน V69102627662 · HN 6932108 Visit ใหม่ + ฟอร์มคัดกรอง + OPD Note (QA บันทึก)
- [x] **P10.2 — รีเทส TC ใน OPD Note ตาม flow คัดกรอง → พร้อมตรวจ** (28 ต.ค. 2026 · ผู้ใช้สั่ง) — `run.spec.ts --grep "OPD Note"` เปิดจากแท็บ พร้อมตรวจ | พักการตรวจ (V69102627662 คิว B0193) · ผลเหมือนเดิม: TC-006/007 Pass · TC-012/013 Fail (ไม่มี tag เลือกเป็น Principal ได้) · TC-014/016 Blocked (เปลี่ยน Category แถวว่างแล้วแถวหาย) · ลงเป็น comment + คลิป + ภาพผลในการ์ด SBH-3169/3170/3175/3176/3177/3179 (สถานะไม่เปลี่ยน)
- [x] **P10.3 — การ์ด bug + improvement เรื่องปุ่ม สร้าง OPD Note** (28 ต.ค. 2026 · ผู้ใช้อนุมัติแยก 2 ใบ) — Bug SBH-3184 (กด สร้าง ไม่บันทึก ไม่แจ้ง ต้องกดหลายรอบ · Medium · หลักฐานจาก `run14.spec.ts` กด 3 รอบ + คลิป) · Improvement SBH-3185 (โหลดฟอร์มใหม่อัตโนมัติหลังบันทึกแทน "ไม่สามารถแสดงฟอร์มได้") · ผูก related กับ SBH-1198 / SBH-3171 และลง comment ลิงก์ที่ SBH-3171
- [x] **P10.4 — ลองหลายลำดับให้ได้แถว Comorbid + U071 แล้วรัน TC-016 / TC-014 ใหม่** (29 ต.ค. 2026 · ผู้ใช้สั่ง) — วันนี้หน้าผู้ป่วยเปิดแท็บ EMR (SBH GENERAL OPD NOTE · ส่วน Diagnosis general โหลดไม่ขึ้นทั้ง 3 Visit ที่ลอง) → OPD Note เดิมเปิดจากเมนูขวา หมวด OPD → "OPD Note" (ผู้ใช้บอก) · `run15.spec.ts` ลอง 3 ลำดับ: A เปลี่ยน Category แถวว่าง → แถวหาย · B เลือก U071 ก่อน (เป็น Principal ได้) แล้วเปลี่ยน Comorbid ได้ · C แถว 1 K30 → เพิ่มแถว 2 ระบบตั้ง Comorbid เอง → U071 ได้ · `run18.spec.ts` รันใหม่ด้วยลำดับ C: TC-016 Pass (SBH-3179) · TC-014 Fail — Principal ไม่ disabled (SBH-3177) · แก้ Test Steps / Preconditions ในการ์ดและ draft · ข้อมูลที่เกิด: ผู้ป่วยใหม่ HN 6932144 (V69102927746 แผนกอายุรกรรม) และ HN 6932148 (V69102927748 SBH - ห้องตรวจสระบุรี ลงตาราง ทดสอบ มานะ 13:00–14:00) · `mock-data/uat-er.ts` `openOpdVisit` รับคลิกนิกได้ (ค่าเดิมไม่เปลี่ยน)
- [x] **P10.5 — รันใหม่ TC-012 ตาม flow พร้อมตรวจ + เมนูขวา OPD Note** (29 ต.ค. 2026 · ผู้ใช้สั่ง) — `run19.spec.ts` V69102627662: แถว 1 Principal ค้น U071 → ตัวเลือกไม่มี tag Unacceptable PDx · กดแล้วเลือกเป็น Principal ได้ → **Failed** เหมือนเดิม · ดูภาพ 05/07 ยืนยันแล้ว · หลักฐานที่ `clips/SBH-1198 dev-x 2026-10-28/TC-012/rerun-ready-menu-2026-10-29/` · แก้ Preconditions ใน draft · ลงผลใน SBH-3175 แล้ว (Preconditions ใหม่ + ผลรอบ 29 ต.ค. พร้อมคลิปและภาพ 4 ภาพ · รอบ 28 ต.ค. เก็บไว้เป็นรอบก่อน · สถานะ Failed เหมือนเดิม)
- [x] **P10.6 — รันใหม่ TC-013 ตาม flow พร้อมตรวจ + เมนูขวา OPD Note** (29 ต.ค. 2026 · ผู้ใช้สั่ง) — `run20.spec.ts` (สำเนา run19 เปลี่ยนเป็น O923) V69102627662 ผู้ป่วยชาย: แถว 1 Principal ค้น O923 → ตัวเลือกไม่มี tag · กดแล้วเลือกเป็น Principal ได้ → **Failed** เหมือนเดิม · ดูภาพ 05/07 ยืนยันแล้ว · หลักฐานที่ `clips/SBH-1198 dev-x 2026-10-28/TC-013/rerun-ready-menu-2026-10-29/` · แก้ Preconditions ใน draft · ลงผลใน SBH-3176 แล้ว (Preconditions ใหม่ + ผลรอบ 29 ต.ค. พร้อมคลิปและภาพ 4 ภาพ · รอบ 28 ต.ค. เก็บไว้เป็นรอบก่อน · สถานะ Failed เหมือนเดิม)
- [x] **P11.1 — สร้างการ์ด bug 3 ใบ** (29 ต.ค. 2026 · ผู้ใช้สั่ง · ไม่ assign · Backlog · label VERSION 2.8.0 / QA Module : OPD / QA Sub-module : OPD Note & Pre-assessment / QA : Bug · ผูก relation กับ TC ต้นทางและ SBH-1198) — SBH-3351 High: OPD Note เลือก U071 / O923 (ผู้ป่วยชาย) เป็น Principal ได้ ไม่มี tag + Principal ไม่ disabled (TC-012/013/014 รวมใบเดียวตามผู้ใช้เลือก) · SBH-3352 High: ผู้ป่วยไม่ระบุเพศ HN 6932131 หน้า รหัสโรค OPD ขึ้น Unacceptable PDx ทุกรหัส — ก่อนสร้างรัน `run21.spec.ts` ยืนยันว่า K30 / J00 มี tag สีจาง กด K30 แล้วแถวยังว่าง (หลักฐาน `clips/SBH-1198 dev-x 2026-10-28/bug-unknown-sex-2026-10-29/`) · SBH-3353 Low: เปลี่ยน Category แถวที่ยังไม่มีรหัสแล้วแถวหาย (ภาพ + คลิปรอบ 28 ต.ค. จาก TC-016) · อ่านการ์ดกลับแล้ว แก้ SBH-3351 (เหตุผล Severity) และ SBH-3352 (ตัดข้อมูล gender null ที่ยังไม่ได้เช็คกับ HN นี้ · วันที่ลองแต่ละรหัส) · ผู้ใช้สั่งย้ายทั้ง 3 ใบเป็น sub-issue ของ SBH-1198 แล้ว (parentId = SBH-1198 ยืนยันจากผลที่ระบบตอบกลับ) · ต่อมาเทียบกับ AC ของ SBH-1198 (check pdx / sex ตอนลง primary Dx): ใน scope = SBH-3351, 3352 คงเป็น sub-issue · นอก scope = SBH-3353, 3184, 3185 ผู้ใช้สั่งย้ายไป Triage — SBH-3353 เอาออกจาก parent · ตอนย้าย SBH-3353 เข้า Triage ระบบเปลี่ยน priority Low → High เอง จึงตั้งกลับเป็น Low · SBH-3184 (Medium) / 3185 (No priority) ใส่ priority เดิมไปพร้อมกัน ผลที่ตอบกลับยืนยันว่าไม่เปลี่ยน
- [ ] **P11 — การ์ด bug ที่เหลือ** — ยังไม่สร้าง: ฟอร์มคัดกรอง LMP Comment ไม่มีวันที่ → 500 · Body Chart วาดแล้วบันทึกไม่ได้ · Diagnosis general ใน SBH GENERAL OPD NOTE โหลดไม่ขึ้น
- [ ] **P12 — โพสต์ comment ถาม BA** — ร่างอยู่ในไฟล์ draft รอผู้ใช้สั่ง
- [x] **P13 — push commit ขึ้น remote** (29 ต.ค. 2026 · ผู้ใช้สั่ง) — push branch `neran` 38 commit (`ad30dba..1923b5a`) ขึ้น `origin/neran` สำเร็จ · ตรวจ: `git status -sb` แสดง `neran...origin/neran` ไม่มี ahead · ไฟล์ที่ไม่ได้ commit (`test-data/patients.json`, `utils/env.ts`, `test-cases/SBH-1321-auth-code-prefill.md`) ไม่ได้ขึ้นไปด้วย
- [ ] **P14 — ตัดสินใจเรื่องข้อมูลทดสอบบน DEV-X** — HN 6932107 มีโรคประจำตัว I10 ที่ใส่ตอนทดสอบ (ลบไหม) · `test-data/patients.json` มีผู้ป่วยใหม่ 2 ราย (HN 6932144, 6932148) ต่อท้าย ยังไม่ commit เพราะไฟล์มีการแก้ของเดิมค้างอยู่ · Visit ที่เปิดค้าง: V69102927746 (6932144 แผนกอายุรกรรม รอเช็คอิน) · V69102927748 (6932148 SBH - ห้องตรวจสระบุรี)

**สถานะล่าสุด SBH-1198 (29 ต.ค. 2026)**
- สถานะการ์ดใน Linear (อ่านจาก Linear 29 ต.ค. 2026 เทียบกับ TODO แล้วตรงกัน): SBH-1198 = Waiting for Fixing Bugs · EXE SBH-3160 = Testing · HPY SBH-3161 = Passed · UHP SBH-3162 = Testing · EDG SBH-3163 = Testing
- TC 17 ข้อ: Passed 14 · Failed 3 (TC-012 SBH-3175 · TC-013 SBH-3176 · TC-014 SBH-3177) · Blocked 0
  - Passed: 001–011 (SBH-3164–3174) · 015–017 (SBH-3178–3180) · Failed: 012–014 (SBH-3175–3177)
  - เปลี่ยนจากรอบแรก: TC-008 Blocked → Passed (มีหมายเหตุ) · TC-016 Blocked → Passed · TC-014 Blocked → Failed
- การ์ด bug ใน scope (sub-issue ของ SBH-1198): SBH-3351 OPD Note ไม่กัน pdx/sex (High) · SBH-3352 ผู้ป่วยไม่ระบุเพศขึ้น Unacceptable ทุกรหัส (High)
- การ์ดนอก scope (Triage · related กับ SBH-1198): SBH-3353 แถวหายเมื่อเปลี่ยน Category (Low) · SBH-3184 กด สร้าง ต้องกดหลายรอบ (Medium) · SBH-3185 improvement โหลดฟอร์มใหม่หลังสร้าง
- flow ที่ใช้เปิด OPD Note: คัดกรองครบ → สถานะพร้อมตรวจ → เปิดจากแท็บ "พร้อมตรวจ | พักการตรวจ" → เมนูขวา หมวด OPD → "OPD Note" (ตั้งแต่ 29 ต.ค. หน้าผู้ป่วยเปิดแท็บ EMR ก่อน)

## STG (TMH) — สร้างข้อมูลทดสอบ claim CSOP + AIPN ชุดละ 1 ราย — 3 พ.ย. 2569

ต่อจากการสำรวจ master data เบิกจ่าย (`docs/explore/claim-master-data-stg.md`) · ผู้ใช้อนุญาตเขียนข้อมูลบน `cortex-stg.tmhospital.com` ถึงขั้น Export · เล่นผ่าน browser ที่ผู้ใช้ล็อกอิน (Microsoft) · ชื่อผู้ป่วย `QAClaim` + `<สิทธิ>-01`
สิทธิที่ใช้: `175 - กกต.` (ผูกทั้ง CSOP และ AIPN บน stg — สมมติฐานของ Claude รอผู้ใช้ยืนยัน)

- [x] P1 สำรวจหน้าเวชระเบียน / เปิด Visit ของ TMH — ฟอร์มสร้างผู้ป่วยบังคับ 8 ช่อง ไม่บังคับที่อยู่ · เปิด Visit จากปุ่ม "Visit ใหม่" (แผงจัดการ Visit แบบ dev-x) · สิทธิ "01 - เงินสด" ถูกใส่ให้และลบไม่ได้ · (Admit ยังไม่ได้ดู — ทำตอน AIPN)
- [x] P1 CSOP: HN **100094/69** นาย QAClaim CSOP-01 (บัตร 7468016932294) → VN **V6911030121** คลินิก MED Walk-in สิทธิ เงินสด + 175 กกต. → เพิ่ม MED005 ราคา 100 (master ไม่มีราคาตั้งต้น ขั้นต่ำ 100) ติ๊กสิทธิ กกต. → เครดิต 50 / เบิกไม่ได้ 50 → ปิด Visit (ค้างชำระ 50) → claim ขึ้น **CSOP tab รอข้อมูล** Total Credit 50 "รอลงรหัส" · ตรวจจากหน้ารายการ CSOP ทุก tab
- [x] P2 CSOP: ลงรหัส J00 (แพทย์เลือกได้แค่ "ไม่ระบุแพทย์") → READY · ปลดล็อคบัญชี → สร้างใบแจ้งหนี้ INV691103000005 → จ่ายเงินสด 50 · กด Re-CSOP (แผงรายละเอียดกลับแสดง BillTran ว่าง + ป้าย `__CSOP_BLANK_INV_NO__`) · หน้ารายการ claim ไป "พร้อมส่ง" มี INV + J00 → Export CSOP (1/1) → หน้าต่างสร้างงวด "Export CSOP - 20261103190640" → ดาวน์โหลด `13757_CSOPBIL_0001_01_20261103-190715.zip` (BILLTRAN / BILLDISP / OPServices, PayPlan CS, ใบอนุญาตแพทย์ ว000) → claim อยู่ "ส่งแล้ว" รหัสงวด 1 · งวดส่งเบิก 1 รอรับเงิน / รอ Statement · ไฟล์เก็บที่ `.playwright-mcp/finance-stg/`
- [x] P2 AIPN (เสร็จ — ผู้ใช้จำหน่ายเองแทน Order Discharge ที่ติด error): HN **100095/69** นาย QAClaim AIPN-01 (บัตร 5997716170964) → จัดการ Admission (หอสามัญชาย · J189 · นัดหมาย · OPD ใน รพ. · แพทย์ ประกายแก้ว · ไม่เลือกเตียง · สิทธิ เงินสด + 175) ปุ่ม "ส่งข้อมูล" → **AN 40/69** → เพิ่ม ROOM09 ค่าห้องสามัญ 650 (ราคาตั้งต้นว่าง ขั้นต่ำ 650) สิทธิ กกต. → เครดิต 0 / เบิกไม่ได้ 650 → ปิดบัญชี (ค้างชำระ 650 · Admission ยัง "กำลังรักษา") → **ไม่มี claim** ในหน้า AIPN / E-Claim IPD / Fax IPD / ปกส.นอกเครือ IPD / CIPN / FDH IPD / รอรหัสโรค IPD ทุก tab · สาเหตุยังไม่รู้: เครดิต 0 หรือยังไม่ Discharge · ผู้ใช้เลือก Discharge → แอปผู้ป่วยใน หอสามัญชาย → เพิ่มผู้ป่วยลงเตียง **W11M-11** (เบอร์ 0900000000 + ผู้ติดต่อสมมติ) → เมนูขวา วางแผนจำหน่าย → วันที่วางแผน 03/11/2569 → Order Discharge → **ติด `ErrAuthorizingPractitionerIDIsRequired`** (บัญชี [บัญชีพนักงาน stg] ไม่ผูก practitioner) → กดยกเลิก · ยังค้าง: ผู้ป่วยอยู่บนเตียง W11M-11 · บัญชี AN 40/69 ปิดแล้ว (ค้างชำระ 650) · วันที่วางแผนจำหน่ายถูกบันทึกเป็น 03/11/2569
- [x] P3 AIPN: ผ่านคิวลงรหัส IPD (D/S → แพทย์ Review → Coder → Audit → พร้อมส่ง) → Export AIPN — ทำได้ถึง "พร้อมส่งเบิก" แล้ว (ผู้ใช้จำหน่ายเอง 19:53 · D/S id 128 ลงนาม · DRG 04520 AdjRW 0.5152 · เปลี่ยนสถานะด้วย dropdown หัวแผง) แต่ **ไม่เกิด claim AIPN** — ตรวจด้วย API `ipd-claim-list` ทั้งระบบมี 2 รายการ ไม่มี AN 40/69 · น่าจะเพราะบัญชีปิดแบบ `closed-with-debt` เครดิต 0 (2 บัญชีที่เกิด claim ปิดแบบ `closed` มีเครดิต) · ผู้ใช้เลือก "เพิ่มยา + จ่ายครบ" → เปิดบัญชีเดิม เพิ่ม MED005 100 (ต้องเปลี่ยนสิทธิในแถวจาก เงินสด เป็น กกต. เอง) → INV691103000006 จ่ายเงินสด 700 → ปิดบัญชี `closed` เครดิต 50 → **claim AIPN id 14 เกิดทันที** แท็บ "รอข้อมูล" สถานะตรวจสอบภายใน ERROR · ตรวจแผง AIPN พบขาด 10 ช่อง (AuthCode/AuthDT/Hmain · NATION/Dept · ClaimSys/BillGrCS/ClaimCat ของ ROOM09 และ MED005) · บันทึกลงส่วน 6 ของ claim-master-data-stg.md แล้ว · ผู้ใช้ให้กรอกค่าทดสอบ (AuthCode TEST-AIPN-01 · Hmain 13757 · NATION 099 · ที่เหลือ TEST) → ตรวจสอบภายใน PASS → จัดการ → ย้ายไป พร้อมส่ง → Export AIPN (ปุ่มเปิดเมื่อเลือกตัวกรองสิทธิการรักษาเท่านั้น) → ได้ `13757AIPN10000.ZIP` (XML 1 ไฟล์) · claim ไป "ส่งแล้ว" รหัสงวด 2 · งวด "กกต." รอรับเงิน — ตรวจจากหน้าแท็บส่งแล้ว + หน้างวดส่งเบิก + เนื้อหาไฟล์ · ผลและข้อสังเกตอยู่ส่วน 6 ของ claim-master-data-stg.md
- [ ] P3 บันทึกผล + HN / VN / AN / เลขงวด ลงเอกสาร และหลักฐานภาพ

## STG (TMH) — ทดสอบใส่รหัส CHI ของแผนกแล้วดูว่า claim AIPN ดึงไปเอง — 3 พ.ย. 2569

**ยกเลิก (ผู้ใช้สั่งไม่ต้องแก้ master) → เปลี่ยนเป็นยืนยันที่มาของแต่ละช่องแบบอ่านอย่างเดียว ดูหัวข้อถัดไป**

ขอบเขตเดิม: แก้ master ผ่านหน้าจอเท่านั้น (แผนก 01 อายุรกรรม ช่อง "รหัส CHI" = `TEST01`) · ClaimSys / BillGrCS ไม่แก้ (ไม่มีหน้าจอ) · ทดสอบเสร็จต้องคืนค่าเป็นว่าง

- [ ] P1 ใส่ "รหัส CHI" = `TEST01` ให้แผนก 01 อายุรกรรม ผ่าน ผู้ดูแลระบบ → โรงพยาบาล → แผนก แล้วเช็ค API `departments` ว่า `chiCode` เปลี่ยน
- [ ] P1 สร้างผู้ป่วย QAClaim AIPN-02 → Admit หอสามัญชาย สิทธิ 175 → ROOM09 + MED005 (สิทธิ กกต.) → จ่ายครบ → ผู้ใช้จำหน่าย → ปิดบัญชี → เช็คว่าเกิด claim AIPN
- [ ] P1 เปิดแผง AIPN ของ claim ใหม่ ดูว่า Dept = TEST01 มาเอง และช่องอื่นยังขาดเหมือนเดิม
- [ ] P2 คืนค่า "รหัส CHI" ของแผนก 01 เป็นว่าง แล้วเช็ค API อีกรอบ
- [ ] P3 บันทึกผลลงส่วน 6 ของ claim-master-data-stg.md

## STG (TMH) — ยืนยันที่มาของช่อง AIPN จาก master (อ่านอย่างเดียว) — 3 พ.ย. 2569

- [x] P1 เทียบค่าทุกช่องในไฟล์ AIPN ของ AN 40/69 กับ master / ข้อมูลผู้ป่วย ว่ามาจาก field ไหน — ใช้ `GetAIPNByClaimId` (`overriddenFields` แยกค่าที่คนแก้) + API master · ยืนยันได้ UPayPlan / DischWard / BillGr / สินค้า · Hcare ยังไม่ได้เปิด setting สาขา (session หลุด)
- [x] P1 หาในโค้ดหน้าเว็บ / API ว่าช่องที่ว่างอ่านจาก field ไหน — ข้อมูล AIPN ประกอบที่ server หน้าเว็บแค่แสดง จึงยืนยันได้แค่จากชื่อ field · NATION ยืนยันไม่ได้ (Patient ไม่มีช่องสัญชาติใน GraphQL)
- [x] P2 สรุปผลลงเอกสาร ระบุชัดว่าช่องไหนยืนยันแล้ว ช่องไหนไม่มีข้อมูลใน setting — ตารางอยู่ส่วน 6 ของ claim-master-data-stg.md

## STG (TMH) — งานค้างของการตรวจ module เคลม (ส่งต่อ session ใหม่) — 3 พ.ย. 2569

session เดิมจบเพราะ Playwright MCP ค้าง (error "No frame with given id found" / คำสั่งไม่ตอบ) — session ใหม่ต้องล็อกอิน [บัญชีพนักงาน stg] ใหม่ใน browser ของ Playwright
กฎ: ห้ามแก้ setting / master เอง (เปิดฟอร์มแล้วกด ยกเลิก ได้เท่านั้น) · ถ้า tool ค้างให้แจ้งทันที · ห้ามใช้ browser_close

- [x] P1 แผง E-Claim IPD — เปิด claim AN 30/69 และ 31/69 (ของคนอื่น · อ่านอย่างเดียว) เข้าจากเมนู E-Claim IPD ไม่พิมพ์ URL เอง · จดแฟ้มที่ขาด / field ที่มาจาก master
  - ทำแล้ว (3 พ.ย. 22:42): เมนู IPD → รายการ E-Claim IPD → แท็บ รอข้อมูล (ตอนนี้มี 3 รายการ มี AN 37/69 Test Master ของคนอื่นเพิ่มมา) → คลิกแถว เปิดแผง IPD E-Claim · อ่านอย่างเดียว ไม่เปิดฟอร์มแก้ไข
  - แผง IPD มี 11 แฟ้ม: PAT · INS · IPD · IRF · IDX · IOP · CHT · CHA · ADP · LVD · DRU
  - พบ: PAT สัญชาติ/อาชีพ = 999 จังหวัด/อำเภอว่าง · INS รพ.หลัก/รพ.รอง ว่างทั้งคู่ (31/69 ไม่มี Auth Code) · CHT INVOICE_NO = `INV30/69` / `INV31/69` ไม่ใช่เลขใบแจ้งหนี้จริง (INV6910290000xx) · CHT PTTYPE ไม่เหมือนกัน (30/69 = `10` · 31/69 = `OFC`) · 30/69 CHT รวม 2,445 แต่ CHA มีแถวเดียว 95 · 31/69 ADP มี ROOM15 1,700 + FOOD02 350 แต่ CHA หมวด 31 = 100 · ADP/DRU ของ 30/69 ว่าง · DRU ว่างทั้ง 2 · ทั้ง 3 แถวในรายการ "สถานะตรวจสอบภายใน" = ERROR
  - หลักฐาน: `.playwright-mcp/finance-stg/40-eclaim-ipd-list.png` · `41-eclaim-ipd-an30.png` · `42-eclaim-ipd-an31.png`
- [x] P1 แผง Fax Claim OPD — เปิด claim 1 รายการในแท็บ รอข้อมูล (อ่านอย่างเดียว)
  - ทำแล้ว (3 พ.ย. 22:44): เมนู OPD → รายการ Fax Claim OPD → แท็บ รอข้อมูล (1) = HN 100078/69 · V6911020088 · เมืองไทยประกันชีวิต · 165.00 · INV691102000003 · รอลงรหัส → คลิกแถว เปิดแท็บใหม่ `actions=codingOpd` (claimId 12)
  - พบ: Fax Claim เปิดได้แค่แผง **รหัสโรค OPD** (OPD Coding form · PENDING) ไม่มีแผงข้อมูลเบิกแบบ E-Claim ให้ตรวจ · Diagnosis ยังว่างแม้แพทย์วินิจฉัย G560 แล้ว · VN นี้เป็นตัวเดียวกับที่ใช้ดูฟอร์มแฟ้ม E-Claim OPD รอบก่อน (ส่วน 4) แปลว่า visit เดียวมีทั้ง claim E-Claim และ Fax Claim · ไม่ได้กดบันทึกหรือแก้อะไร
  - หลักฐาน: `.playwright-mcp/finance-stg/43-fax-claim-opd-list.png` · `44-fax-claim-opd-open.png`
- [x] P2 setting ที่เกี่ยวกับ claim (เปิดฟอร์มแล้วกด ยกเลิก): ฟอร์มสินค้า ROOM09 / MED005 · แท็บ กองทุน ในหน้าสิทธิการรักษา · ฟอร์มหอผู้ป่วย W11M · ฟอร์มสาขา (ที่มาของ Hcare 13757)
  - ทำแล้ว (3 พ.ย. 22:45–22:50): เข้าจากเมนูผู้ดูแลระบบทุกหน้า เปิดฟอร์มแล้วกด กลับ / ยกเลิก ทุกครั้ง ไม่ได้กดบันทึก
  - สินค้า (ข้อมูลสินค้า → รายการค่าใช้จ่ายทั้งหมด): ROOM09 (id 451) หมวด 1 ค่าห้อง/ค่าอาหาร · ราคาขายว่าง · ต่ำสุด/สูงสุด 650 · **ไม่มีแถว ราคาตามแผนสิทธิประโยชน์ เลย** (ตรงกับที่ กกต. ได้เครดิต 0) · MED005 (id 220) ราคาขายว่าง · 100/100 · มีแถวสิทธิ CS วงเงิน 50.00 2 แถว (ภายหลังยืนยันว่าแยก OPD / IPD ไม่ได้ซ้ำ — ดูแผนปรับ R4) · ทั้งคู่**ไม่มีช่องรหัสเบิก** (ClaimSys / BillGrCS / ClaimCat)
  - หอผู้ป่วย W11M (id 12): รหัส · ชื่อ · แผนก อายุรกรรม · หมายเลขหอ 2 · รหัส Care Setting ว่าง · ชื่ออังกฤษว่าง · ไม่มีช่องรหัสแผนกเบิก
  - สาขา 13757: รหัสสาขา = รหัสโรงพยาบาล = 13757 (ที่มาของ Hcare) · ไม่มีช่องรหัสเบิกอื่น
  - กองทุน: 7 หน้า (20/หน้า) · ฟอร์มมีแค่ Payor ID · รหัส · ชื่อ ไทย/อังกฤษ · สถานะ (เช่น `ect` กกต) ไม่มีช่องผูกช่องทางเบิก
  - หลักฐาน: `.playwright-mcp/finance-stg/45-…` ถึง `50-…png`
- [x] P3 บันทึกผลลงส่วน 5 / 6 ของ docs/explore/claim-master-data-stg.md
  - ทำแล้ว (3 พ.ย. 22:55): ขีดฆ่า 3 รายการที่ทำแล้วในส่วน 5 · เพิ่มข้อ 11–13 ในส่วน 1 (ROOM09 ไม่มีแถวสิทธิ / MED005 แถวซ้ำ · ไม่มีหน้าจอรหัสเบิก · CHT ไม่ตรง CHA/ADP ใน E-Claim IPD) · เพิ่มส่วน 7 รายละเอียดรอบนี้พร้อมภาพ 40–50 · ส่วน 6 ไม่ต้องแก้ (เป็นข้อมูลทดสอบ CSOP/AIPN ที่สร้างเอง รอบนี้ไม่ได้สร้างข้อมูลใหม่)

## STG (TMH) — Regression master data ของ claim (การ์ด COR) — 3 พ.ย. 2569

เป้าหมาย: ยืนยันว่า master data ของ claim ถูกนำไปใช้ได้จริง (เลือกในจอได้ผลถูก → ค่าลงแฟ้มเบิกถูก → Export ลงไฟล์ถูก) ไม่ได้เทสทุกเงื่อนไขของ flow
กฎ: บัญชี [บัญชีพนักงาน stg] · เข้าจากเมนูทุกครั้ง · ห้ามแก้ setting / master · สร้างผู้ป่วยทดสอบเองได้ · Export เฉพาะ claim ของเราเอง · ลงผลการ์ด Linear ต้องให้ผู้ใช้ดูร่างก่อน
ตัดออก: COR-3724 · COR-3803 (เมนูอนุเคราะห์หนี้ บัญชีไม่มีสิทธิ์เห็น)
บล็อก: ต้องได้ CSV จาก cortex-testing — claim_sub_type · claim_platform_sub_type · claim_rule · claim_rule_action

- [ ] P0 ขอไฟล์ CSV 4 ไฟล์จากผู้ใช้ แล้วสรุปค่าที่ต้องเห็นในจอ (จำนวน subtype + ชื่อ · SSO_72/SSO_OUT active ไหม · เลือก rule ที่สร้างเคสง่ายสุด 1–2 ตัว)
- [x] P1 COR-3621 claim_sub_type — เปิด dropdown Subtype ใน 10 หน้าตามการ์ดหลัก COR-3570 (รอรหัสโรค OPD · E-Claim OPD · FDH OPD · CSOP · SSOP · ปกส.72 OPD · ปกส.นอกเครือ · Fax Claim OPD · DMIS CAPD · HD) เทียบจำนวน/ชื่อกับ CSV · ชื่อแสดงเป็นไทย ไม่ใช่ code · เลือกแล้วตัวกรองทำงาน (อ่านอย่างเดียว ทำได้ก่อนได้ CSV แค่ยังเทียบไม่ได้)
  - ทำแล้ว (3 พ.ย. 23:12–23:16): เปิดหน้าต่างอัดคลิปจาก session [บัญชีพนักงาน stg] (Playwright MCP · storageState เดิม) → เข้า 10 หน้าจากเมนู OPD → กด dropdown Subtype ทุกหน้า · อ่านอย่างเดียว
  - ผล: **ไม่ผ่าน** — ทั้ง 10 หน้ามีตัวเลือกเดียว "ไม่มี subtype" (ตัวที่หน้าจอเติมเอง) · ไม่มี Clopidogrel ที่การ์ดหลัก COR-3570 ยกเป็นตัวอย่าง (active = true)
  - ยืนยันที่ข้อมูล: API `generated-emr-api/opd-coding-subtype-options?includeInactive=true&perPage=1000` ตอบ 200 แต่ `totalCount 0` → ตาราง claim_sub_type บน stg ว่าง (master ยังไม่ถูกโหลด) ไม่ใช่ปัญหาหน้าจอ
  - ยังไม่ได้ทำ: เทียบรายการกับ CSV เต็ม (ยังไม่ได้ไฟล์) · เลือกค่าแล้วดูการกรอง (ไม่มีค่าให้เลือก)
  - หลักฐาน: `clips/COR-3621 stg 2026-11-03/` ภาพ 20 ภาพ (`NN-1 <หน้า> เมนู` กรอบน้ำเงิน · `NN-2 <หน้า> ตัวเลือก Subtype` กรอบแดง) + คลิป `COR-3621-subtype-10-pages.webm` (4.5 นาที 17 MB) + `api-opd-coding-subtype-options.json`
  - ยังไม่ลงผลใน Linear (รอผู้ใช้ดูร่าง)
- [ ] P1 COR-3719 / COR-3721 claim_rule + action — สร้างผู้ป่วยทดสอบให้เข้าเงื่อนไข rule ที่เลือก → ดูว่า claim ได้ Subtype ตาม rule และแฟ้มที่ action สั่ง (เช่น ADP TYPE) ได้ค่าตาม
- [ ] P1 COR-3623 claim_platform_sub_type — สร้างผู้ป่วยสิทธิ ปกส. ให้เข้า rule ที่ตั้ง SSO_72 / SSO_OUT → claim ต้องขึ้นเฉพาะหน้า ปกส.72 / นอกเครือ (OPD/IPD) ไม่ปนหน้า AIPN / CSOP · ปุ่ม Export ตรงกับ allowed_export_types
- [ ] P2 ตามค่าแฟ้มเบิกกลับไปหา master 5 จุด (อ่านอย่างเดียว): สัญชาติ/อาชีพ 999 ↔ ทะเบียนผู้ป่วย · INS รพ.หลัก ว่าง ↔ สิทธิผู้ป่วย · หมวด CHA ↔ หมวดสินค้า (ROOM15 / FOOD02 / MED005) · เลขแพทย์ ว27895 ↔ master แพทย์ · DEPT 01 ↔ หอ W15/แผนก
- [ ] P2 Export E-Claim ด้วย claim ของเราเอง (สิทธิที่ผูก E-Claim เช่น 07 กรมบัญชีกลาง) → เปิดไฟล์เทียบค่า master ทุกแฟ้ม
- [ ] P3 สรุปผลลงเอกสาร claim-master-data-stg.md + ร่างผลรายการ์ด COR ให้ผู้ใช้ดูก่อนลง Linear

### แผนปรับ (3 พ.ย. 23:40) — เก็บหลักฐานใหม่ทั้งหมด แล้วลงผลรวมใน 4 การ์ด claim

ตกลงกับผู้ใช้: งานเราคือ claim เท่านั้น · ผลเอาจากสิ่งที่หน้า claim แสดง · ขั้นลงทะเบียน / Visit / Admit / ค่าใช้จ่าย / ปิดบัญชี = เตรียม data (เขียนเป็น Pre-condition) · ลงผลเป็น Comment ไม่เปลี่ยนสถานะ · CSOP / AIPN ถ่ายสภาพปัจจุบัน (ไม่สร้างใหม่) · ค่าแปลกในแฟ้มเบิกให้ตามไปดูต้นทางแบบอ่านอย่างเดียว · หน้า setting แนบเฉพาะที่อธิบายปัญหา · ห้ามเขียนสาเหตุที่ยังไม่ยืนยัน
ผลเก่าใน `.playwright-mcp/finance-stg/` ไม่มีกรอบ / คลิป → ใช้ไม่ได้เป็นหลักฐาน ต้องเก็บใหม่

- [x] R1 COR-3623 — คลิป: claim CSOP (HN 100094/69) + AIPN (AN 40/69) ในรายการ · แท็บส่งแล้ว · งวดส่งเบิก 1 / 2 · ปุ่ม Export AIPN กดไม่ได้จนเลือกสิทธิ (ดูอย่างเดียว ไม่กด Export) · หน้า ปกส. 72 ชม. / นอกเครือข่าย OPD + IPD ว่าง
  - ทำแล้ว (3 พ.ย. 23:49–23:55): คลิป `clips/COR-3623 stg 2026-11-03/COR-3623-claim-platform-sub-type.webm` (12 MB) + ภาพ 19 + `requests-subtype-filter.txt` · อ่านอย่างเดียว · กด "ล้างทั้งหมด" ก่อนดูทุกหน้า (ระบบจำตัวกรองจากรอบก่อน)
  - ผล: AIPN AN 40/69 อยู่แท็บส่งแล้ว (PASS · งวด 2) · CSOP HN 100094/69 อยู่แท็บส่งแล้ว (งวด 1) · งวดส่งเบิก 2 งวด รูปแบบไฟล์ AIPN / CSOP · ตัวกรองลูกหนี้หน้างวดแสดง "ชื่อ - ชื่อ"
  - เงื่อนไข subtype ที่หน้าจอส่ง: หน้า ปกส. 4 หน้ากรอง SSO_72 / SSO_OUT ถูก (ไม่มีรายการให้ตรวจ) · CSOP แท็บส่งแล้วกรอง `claimPlatformSubTypeIsNull=true` · **AIPN ทุกแท็บ และ CSOP แท็บรอข้อมูล ไม่กรอง subtype** → claim SSO_OUT จะขึ้นปนได้ (ยังไม่มี claim จริงยืนยัน)
  - ตัดออก: ข้อสังเกตปุ่ม Export AIPN ต้องเลือกสิทธิก่อน — ถ่ายซ้ำไม่ได้ เพราะไม่มี claim ในแท็บพร้อมส่งแล้ว (AN 40/69 Export ไปแล้ว)
- [x] R2 COR-3719 / 3721 — คลิป: แผง E-Claim OPD (V6911020088 · 16 แฟ้ม + ฟอร์มแก้ไขที่มีปัญหา เปิดแล้วกดยกเลิก) · แผง E-Claim IPD (AN 30/69, 31/69 · CHA ไม่ตรง ADP) · แผง AIPN (AN 40/69)
  - ทำแล้ว (4 พ.ย. 00:05–00:23): `clips/COR-3719 stg 2026-11-03/` คลิป 5 ไฟล์ (แยกตามหน้าต่าง · รวม 44 MB) + ภาพ 29 · ฟอร์มแก้ไขทุกอันกดยกเลิก (ไม่มีค้างโหมดแก้ไข) · ไม่กด Edit / Regenerate ในแผง IPD / AIPN
  - E-Claim OPD V6911020088: ระบบรายงานปัญหา OPD.typeIn + CHT.paid · ฟอร์มแฟ้ม OPD ไม่มีช่อง "ประเภทการรับบริการ" · สิทธิที่ใช้ส่ง Claim มี "ไม่มีชื่อที่แสดง (STP)" · หน่วยบริการหลักว่าง · PAT สัญชาติ 999 และแก้ไม่ได้ · ADP เลือกสินค้าไม่ได้ ("ไม่พบสินค้าที่เลือกได้") · หน่วยยา 12 ตัวไม่มีชื่อ · CHA 50 เทียบ ADP MED005 100 (ยังไม่ยืนยันว่าผิด)
  - E-Claim IPD AN 30/69: PAT สัญชาติ/อาชีพ 999 จังหวัด/อำเภอว่าง · INS รพ.หลักว่าง · CHT INV30/69 รวม 2,445 แต่ CHA 95 · AN 31/69: INS รพ.หลัก + Auth ว่าง · CHT INV31/69 PTTYPE OFC (AN30 = 10) · ADP TOTAL ว่างทั้ง 2 แถว · ทั้ง 3 claim ในรายการ สถานะตรวจสอบภายใน ERROR
  - AIPN AN 40/69: Hmain / Hcare / DischWard / ClaimCat (MED005 = T) มาจาก master · AuthCode / NATION / Dept / ClaimSys / BillGrCS / ClaimCat (ROOM09) = ค่าที่กรอกเอง · DTAdm/DTDisch เป็น UTC · InvNumber INV40/69 · DRGCharge 0
  - บทเรียน: ตาราง Ant Design ต้องอ่าน `tr.ant-table-row` · เลื่อนตารางครั้งเดียวต่อภาพก่อนตีกรอบ (กรอบเป็น fixed) · วิดีโอแยกไฟล์ตามหน้าต่าง ลบเฉพาะไฟล์ที่ถ่ายผิดได้
- [x] R3 ตามค่าแปลกไปดูต้นทาง (อ่านอย่างเดียว · คลิป): ทะเบียนผู้ป่วย 100069 / 100071 (สัญชาติ / อาชีพ) · สิทธิของผู้ป่วย (รพ.หลัก) · ข้อมูลแพทย์ ว27895 · หอ W15 → แผนก 01
  - ทำแล้ว (4 พ.ย. 00:30–00:37): คลิป `COR-3719-06/07/08-*.webm` + ภาพ 23–30 ใน `clips/COR-3719 stg 2026-11-03/`
  - ทะเบียนผู้ป่วย 100069 และ 100078: สัญชาติ / อาชีพ / ที่อยู่ = "-" และไม่มีรหัสสิทธิ → แฟ้มเบิก PAT 999 / จังหวัดว่าง / INS รพ.หลักว่าง **ถูกต้องตามต้นทาง** (ข้อมูลทดสอบกรอกไม่ครบ ไม่ใช่ปัญหา master)
  - หอ W15 ผูกแผนกอายุรกรรม = รหัส 01 → แฟ้ม IPD DEPT 01 ถูก
  - เลขแพทย์ ว27895: **ตรวจต้นทางไม่ได้** — หน้าผู้ใช้งานและหน้าบทบาทผู้ปฏิบัติงานไม่มีช่องเลขใบประกอบวิชาชีพ
  - ระหว่างอัดรอบแรก คำสั่งปิดเมนูไปคลิกโดนปุ่ม "เพิ่มแผนก" → กดยกเลิกทันที ไม่ได้บันทึก (แผนกยังมี 3 แผนกเท่าเดิม) · แก้สคริปต์เป็นกด Escape แล้วอัดใหม่ทั้งชุด
- [x] R4 หน้า setting ที่อธิบายปัญหา (เปิดแล้วกดยกเลิก · คลิป): ROOM09 ไม่มีแถวสิทธิ · MED005 แถวซ้ำ · แผนก รหัส CHI ว่าง
  - ทำแล้ว (4 พ.ย. 00:33–00:37): ภาพ 30–33 · แผนก 01 รหัส CHI ว่าง (ที่มาของ Dept ใน AIPN) · ROOM09 ไม่มีแถวราคาตามแผนสิทธิประโยชน์ · **MED005 แก้ข้อสรุปเดิม: 2 แถว CS แยก ผู้ป่วยนอก (OPD) / ผู้ป่วยใน (IPD) ไม่ได้ซ้ำ**
- [x] R5 ร่าง comment 4 ใบ (COR-3621 · 3623 · 3719 · 3721): Pre-condition · เล่นอะไร · ใช้ได้ · ใช้ไม่ได้ · ภาพ + คลิป → ให้ผู้ใช้ดูก่อน
  - ทำแล้ว (4 พ.ย. 00:45): ร่างอยู่ที่ `docs/explore/claim-linear-comments-draft.md` · รอผู้ใช้อ่านและอนุมัติก่อนลง Linear (R6)
  - ปรับ (4 พ.ย. 01:05) ตามผู้ใช้: ทุกข้อมี ผล · Pre-condition เต็ม · Data test · ค่าใน setting · ตารางที่มาของ field (master / กรอกข้อมูล / กรอกเองในแผงเบิก / ระบบคำนวณ) · ภาพ · อัดหน้า setting เพิ่ม 10 ภาพ `clips/settings stg 2026-11-04/` (สิทธิ 175 / 07 · กองทุน ect · สาขา 13757 · หอ W11M · ยา AML102E) · ถ่าย AIPN ใหม่เพราะ Hmain กรอกเอง ไม่ใช่ master
- [x] R6 ลง comment ใน Linear หลังผู้ใช้อนุมัติ
  - ทำแล้ว (4 พ.ย.): ลง 1 comment ต่อการ์ด ด้วยบัญชี Pearsu Kaeomanee (P) (ผู้ใช้สั่ง เพราะเปลี่ยนเป็น Neranchara ไม่ได้ตอนนี้) · ไม่เปลี่ยนสถานะ / label
    - COR-3621 (c3ca4993…) · COR-3623 (f85f58c2…) · COR-3719 (dd25e0d1… 20 ข้อ · ภาพ/คลิป 45 ไฟล์ · คลิป 02–06 แนบใน Resources) · COR-3721 (efced1f3…)
  - ตรวจ: save_comment คืน id + author ครบทุกใบ · build.py รายงาน missing [] (ไม่มีภาพที่ยังไม่อัปโหลด)
  - ค้าง: รอไฟล์ `claim_rule.csv` / `claim_rule_action.csv` เพื่อทดสอบ rule จริง (COR-3719 / 3721 / 3623)

## STG claim — เคส rule ABORTION-OPD (COR-3719 / 3721) + สรุป COR-3623 — 4 พ.ย. 2569

ตกลงกับผู้ใช้: ทำเฉพาะ master ในโฟลเดอร์ `claim/` 6 ตัว · เกณฑ์ = เห็นค่าเดียวที่ระบบนำไปใช้ได้ก็พอ ไม่ต้องทุกตัวเลือก · rule ในการ์ดเงื่อนไขถูกตัด ผู้ใช้สั่ง "เดาเคสแล้วลองเลย"

- [x] P1 claim_sub_type มีที่อื่นให้เช็คไหม
  - ทำแล้ว (4 พ.ย.): API `claim-with-details` บน STG มี claim 10 รายการ (E_CLAIM 7 · AIPN 1 · CSOP 1 · MANUAL 1) ทุกรายการ `claimSubTypes = []` และ `claimPlatformSubType = null` · ตาราง claim-sub-types / claim-platform-sub-types / claim-rules / claim-rule-actions ไม่มี API ให้อ่าน (404) → นอกจาก dropdown Subtype ที่ว่าง ไม่มีจุดอื่นให้เช็ค
- [x] P1 สร้างเคสเดา: ผู้ป่วยใหม่ OPD สิทธิ 05 บัตรทอง (E-Claim) · ค่าใช้จ่าย 1 รายการ · ปิด Visit · ลงรหัสโรค O04 → เปิดแผง E-Claim ดู Subtype ของ claim และ ADP TYPE (rule ABORTION-OPD ควรตั้ง ADP TYPE = 3) · เก็บภาพ + คลิป
  - ทำไปแล้ว (4 พ.ย. 02:09–02:20): HN **100098/69** นางสาว QAClaim ABORT-01 (หญิง 29 ปี) → Visit **V6911040123** / E6911030193 คลินิก MED Walk-in ไม่ระบุแพทย์ · สิทธิ 01 เงินสด + 05 บัตรทอง → การเงิน เพิ่ม MED005 ราคา 100 ติ๊กบัตรทอง → ปิด Visit (ค้างชำระ 100)
  - ติด: บัตรทองได้เครดิต 0 (MED005 มีราคาตามแผนสิทธิแค่ CS) → **claim ไม่เกิด** (claim-with-details ยัง 10 รายการ) · รพ.นี้ไม่มีสินค้าเกี่ยวกับการแท้ง · รอผู้ใช้เลือกทางต่อ
  - ทำต่อ (02:22–02:31, ผู้ใช้เลือก "หาสินค้าที่มีราคาบัตรทอง"): Reopen Visit → ลองสินค้า 10 ตัวในหน้าต่างเพิ่มรายการ (กดยกเลิกทุกตัว) เจอยาบัญชียาหลักได้เครดิตเต็ม → เพิ่ม AML102E 10 เม็ด (เครดิต 10 สถานะรอตั้งเบิก) → ปิด Visit → **claim 18 E_CLAIM เกิด** → ลงรหัส O049 (READY) → claim อยู่แท็บ "พร้อมส่ง" E-Claim OPD → กด Re-EClaim (regenerate 200) เฉพาะ claim นี้
  - ผล: INS = UCS · ODX = O049 (ชื่อโรคแสดง "ไม่มีชื่อที่แสดง") · **Subtype ว่าง** (หน้ารายการ "-" · API claimSubTypes []) · **ADP MED005 TYPE = 17 ทั้งก่อนและหลัง Re-EClaim** (action ABORTION-ADP-TYPE ควรตั้ง 3) → rule / action ไม่ทำงานกับเคสนี้ · ยังแยกไม่ได้ 100% ว่าเพราะ master ไม่มี หรือเคสไม่เข้าเงื่อนไขที่ถูกตัดในการ์ด
  - หลักฐาน: `clips/COR-3719 stg 2026-11-04/` ภาพ P01–P07 (เตรียม data) + 01–05 (ผล) · คลิป `video/COR-3719-10/11/12-*.webm` (109 MB / 3.7 MB / 20 MB)
- [x] P2 ร่าง comment รอบ 2: COR-3719 (ข้อ 21–22) · COR-3721 (ข้อ 3) · COR-3623 (ข้อ 8 ทำไมว่าง) · COR-3621 (เพิ่มเติม ไม่บังคับ) · **CTXN-12650** (การ์ดรวมข้อที่ไม่มีการ์ดของตัวเอง ผู้ใช้สั่ง 4 พ.ย.: สิทธิไม่ผูก 5 ช่องทาง · MED005 ไม่มีราคาบัตรทอง · ODX ชื่อไม่แสดง · แพทย์ 500/540 · DRU ว่าง)
  - ทำแล้ว (4 พ.ย. 02:40): ร่างที่ `docs/explore/claim-linear-comments-draft-r2.md` · เก็บภาพเพิ่ม `clips/CTXN-12650 stg 2026-11-04/` 01–08 + คลิป 2 ไฟล์ (อ่านอย่างเดียว) · รอผู้ใช้อนุมัติ
- [x] P2 ลง comment รอบ 2 ใน Linear หลังผู้ใช้อนุมัติ
  - ทำแล้ว (4 พ.ย. 02:55–02:57 · บัญชี Pearsu Kaeomanee (P) ตามที่ผู้ใช้ตกลง · ไม่เปลี่ยนสถานะ / label): COR-3719 (97cca237… ข้อ 21–23) · COR-3721 (ed2b834a…) · COR-3623 (fe99d56d… ข้อ 8–9) · COR-3621 (dc3df217…) · CTXN-12650 (9bf754f8… 5 ข้อ)
  - ไฟล์แนบใน Resources: COR-3719 คลิป 10/11/12 + 13757AIPN10000.ZIP · COR-3721 คลิป 12 · COR-3623 คลิป csop 01/02 + zip CSOP · CTXN-12650 คลิป 2 ไฟล์ + คลิปเคสแท้ง
  - ตรวจ: save_comment คืน id + author ทุกใบ · build2.py รายงาน missing [] ทุกใบ · สคริปต์ `clips/upload/r2/build2.py` + `up.sh` (รองรับ zip)
  - ไม่ได้ลง: COR-3724 / 3803 (ไม่อยู่ในร่าง)
- [x] P2 เทียบไฟล์ Export กับหน้าจอ (ผู้ใช้ถาม 4 พ.ย.)
  - ทำแล้ว (02:41–02:46): แตก zip CSOP (BILLTRAN · BILLDISP · OPServices) + AIPN (XML 1 ไฟล์) ไว้ใน scratchpad · คัดลอก zip ไป `clips/COR-3623 stg 2026-11-04/export/`
  - CSOP: ไฟล์มีข้อมูลครบ (INV691103000005 · PayPlan 31 · MED005 55020 · J00 · ว000 · เวลาไทย) แต่แผง CSOP หลัง Export ว่างทุกแฟ้ม + InvNo `__CSOP_BLANK_INV_NO__` + หน้ารายการเลขใบแจ้งหนี้ "-" · ภาพ 10–11 + คลิป 2 ไฟล์ (อัดซ้ำ 1 รอบ เพราะเปลี่ยนชื่อคลิปแล้วเขียนทับกัน)
  - AIPN: ไฟล์ตรงกับแผงทุกช่อง (ปัญหาบนจอออกไปในไฟล์ด้วย) · เพิ่มในร่างรอบ 2 เป็น COR-3623 ข้อ 9 และ COR-3719 ข้อ 23
- [x] P2 ภาพเทียบไฟล์ Export กับหน้าจอ (ผู้ใช้ทักว่าลืม 4 พ.ย.)
  - ทำแล้ว (02:59): `.playwright-mcp/scripts/make-compare.py` ประกอบภาพ ซ้าย = ภาพหน้าจอจริง · ขวา = เนื้อไฟล์จริง (แปลง windows-874 → UTF-8) ตีกรอบค่าที่เทียบ → `clips/COR-3623 stg 2026-11-04/12, 13` (CSOP) · `clips/COR-3719 stg 2026-11-04/06, 07` (AIPN) · เปิดดูภาพแล้ว
- [x] P2 เพิ่มภาพเทียบ 4 ภาพลง Linear (COR-3623 ข้อ 9 · COR-3719 ข้อ 23)
  - ทำแล้ว (03:02): ผู้ใช้เลือก "แก้ comment รอบ 2 เดิม" → อัปโหลด R2-3623-12/13 + R2-3719-06/07 → แก้ comment fe99d56d (COR-3623) และ 97cca237 (COR-3719) เพิ่มบรรทัด "ภาพเทียบไฟล์กับหน้าจอ" · ผลที่คืนมามีภาพใหม่ใน attachments ครบ · ร่าง r2 อัปเดตตาม
- [x] P3 ร่างรอบ 3 (CTXN-12650 ข้อ 6–10 · ข้อที่ยังไม่ได้ลง ยกเว้นอนุเคราะห์) — `docs/explore/claim-linear-comments-draft-r3.md` · ผู้ใช้สั่ง "ร่างก่อน" (4 พ.ย.)
- [x] P3 เก็บภาพ + คลิปตาม "ภาพที่จะเก็บ" ของร่างรอบ 3 (อ่านอย่างเดียว)
  - ทำแล้ว (03:05–03:18 · ผู้ใช้อนุมัติร่าง): `clips/CTXN-12650 stg 2026-11-04/` ภาพ 9–23 + คลิป 03–06 · ฟอร์มทุกอันกดยกเลิก (สิทธิ 07 / 09 / 02 / 175 · แผนก 01 · สินค้า MED005 · แฟ้ม OPD / DRU ของ claim 11)
  - เจอระหว่างเก็บ: ฟอร์มสินค้า MED005 **ไม่มีช่องรหัสกรมบัญชีกลาง** (55020 อยู่แค่ในชื่อ + API cgdCode) → แก้ข้อ 9 ในร่างให้ตรง · dropdown Code แฟ้ม DRU ค้นไม่ได้ (readonly) ต้องเลื่อนหาเอง · ข้อ 8 / 10 เขียนอ้าง "เหมือนข้อ X" → ใส่ Pre-condition เต็มก่อนลง
  - พลาด: ภาพ 15 / 16 รอบแรกกรอบไม่ตรง (คอลัมน์อยู่นอกจอ / ได้แถวหัวตาราง) → ถ่ายซ้ำ
- [x] P3 ลง comment รอบ 3 ใน CTXN-12650
  - ทำแล้ว (03:23 · บัญชี Pearsu Kaeomanee (P)): comment 84575d75 ข้อ 6–10 · ภาพ 15 ภาพ + คลิป 4 ไฟล์ (คลิปอยู่ใน Resources ด้วย) · ผลที่คืนมามีไฟล์ครบ 19 รายการ

## แยกผลใน Linear เป็น 1 ข้อต่อ 1 comment — 4 พ.ย. 2569

ผู้ใช้ถาม "แยก 1 ข้อต่อ 1 comment ได้ไหม" → เลือก "ลบ comment เดิม" (comment เดิม 10 ใบยังไม่มีใครตอบ) · เนื้อหาเดิมที่อนุมัติแล้ว ไม่เขียนใหม่ · ภาพ / คลิปใช้ไฟล์ที่อัปโหลดแล้ว

- [x] P1 แตก comment ในเครื่อง — `clips/upload/split/split.py` → `split/out/<การ์ด>/00-summary.md + NN.md` รวม 52 ไฟล์ (สรุปการ์ดละ 1 + ข้อละ 1: 3621 = 2 · 3623 = 9 · 3719 = 23 · 3721 = 3 · CTXN-12650 = 10)
- [x] COR-3621 (ผู้ใช้สั่ง "ลองCOR-3621 ก่อน") — ลง 3 comment: สรุป `f753097c` · ข้อ 1 `ca5aedc2` (10 ภาพ + คลิป) · ข้อ 2 `2ec20654` (เติม Env + Pre-condition เต็มที่ต้นฉบับไม่มี) · ย้ายบรรทัดผลขึ้นไว้ใต้หัวข้อตาม plain-writing-th (บรรทัดแรกเป็นข้อสรุป) · ตรวจจาก list_comments ว่า author = Pearsu และ attachment ครบ แล้วลบ comment เดิม 2 ใบ (`c3ca4993` · `dc3df217`)
- [x] ปรับรูปแบบตามผู้ใช้ (4 พ.ย.): ข้อความอธิบายสีกรอบ / ที่มาของ field เป็น bullet · ใต้หัวข้อมี **Expected Result** + **Actual Result** · ตารางมีคอลัมน์ "ควรเป็น (Expected)" / "ที่เห็นจริง (Actual)" + ✓ / ✗ · Expected ไม่มีที่มาเขียน `[ยังไม่ทราบ: …]` · "เคสแท้ง" → "เคสทดสอบแท้ง (รหัส O049)" · แก้ COR-3621 ทั้ง 3 ใบแล้ว
- [x] COR-3623 — ลง 10 comment: สรุป `f6186426` · ข้อ 1–9 (`afc9613a` `99e2c553` `5e3c585b` `e7d23903` `8d082a88` `fb462b40` `9b3dfbe4` `0f4e6f37` `4045c191`) · ข้อ 8 เติม Env / Pre-condition / ภาพ 4 หน้า · ข้อ 9 เติม Env (4 พ.ย. 02:43–02:59 จากเวลาไฟล์หลักฐาน) · ข้อ 5 ตัดการอ้าง "ข้อ 1 และ 2" เป็นขั้นตอนเต็ม · ตรวจด้วย list_comments: ทั้ง 10 ใบมี Expected Result และไฟล์แนบของใบเดิม 23 ไฟล์อยู่ในใบใหม่ครบ → ลบใบเดิม `f85f58c2` · `fe99d56d` · หมายเหตุ: บางครั้ง save_comment คืนเนื้อหาเก่า ต้องตรวจซ้ำด้วย list_comments
- [x] ปรับคำตามกฎใหม่ (ผู้ใช้ 4 พ.ย.: "บางคำใช้ทับศัพท์ได้ เช่น filter · ภาษาเขียนมากกว่าภาษาพูด") — สคริปต์ `clips/upload/v3/wording.py` (ตัวกรอง→filter · แผง→panel · ป้าย→subtype · ขึ้น→แสดง · ดูจาก→ตรวจจาก · มีแค่→มีเพียง ฯลฯ) แล้วตรวจด้วยตาทีละใบ · แก้ COR-3623 ครบ 10 ใบ + COR-3621 ครบ 3 ใบ บน Linear
- [x] P1 COR-3719 (24 ใบ) · COR-3721 (4 ใบ) · CTXN-12650 (11 ใบ) — agent ร่างลง `clips/upload/v3/<การ์ด>/` แล้วปรับคำด้วย wording.py → ลงจาก session หลัก (ผู้ใช้อนุญาต "ร่างเสร็จทำต่อได้เลย")
  - COR-3721: สรุป `aa53c415` · ข้อ 1–3 `ecc7315f` `9591df09` `67da4023` · ไฟล์แนบเดิม 5/5 อยู่ในใบใหม่ → ลบ `efced1f3` `ed2b834a` · ข้อ 1–2 ต้นฉบับไม่มี Env / คลิป
  - CTXN-12650: สรุป `a07b634b` · ข้อ 1–10 `a8a8ea3d` `99b4f698` `5f4a2db9` `93a43de2` `0574ff43` `cce5c099` `b4536b42` `2d85c126` `25ffd478` `a9bd03c5` · ไฟล์แนบเดิม 34/34 → ลบ `9bf754f8` `84575d75`
  - COR-3719: สรุป `f08163fa` · ข้อ 1–23 (`95ad17bf` … `169247ff`) · list_comments: 24/24 ใบมี Expected Result · เรียงตาม createdAt ถูก · ไฟล์แนบเดิม 58/58 อยู่ในใบใหม่ → ลบ `dd25e0d1` `97cca237`
- [x] P2 ลบ comment ใหญ่เดิม 10 ใบ — ลบครบทั้ง 5 การ์ด หลังตรวจไฟล์แนบของแต่ละการ์ดแล้ว
- [x] P3 อัปเดต memory: ลงผล 1 ข้อต่อ 1 comment + comment สรุป — `feedback_result_comment_per_item.md` + `feedback_thai_terms_written_style.md`

## ใส่ผลเทส master data ของ claim ลง sheet E2E core flow — 4 พ.ย. 2569

ผู้ใช้ตอบ: เฉพาะผลเทส master data ของ claim · แถวใหม่ Module "Claim" ต่อจากแถว 81 · ID `SMK-CLM-001` · 1 แถวต่อ 1 flow · แก้ไฟล์เดิม `docs/TMH_Regression_v2.9.0_Final.xlsx` (จะย้ายไปไฟล์ online เอง) · Defect ID เว้นว่าง แต่ต้องบอกว่ามี bug ไหนต้องเปิด · **รอผู้ใช้สั่งเริ่ม**

- [x] P1 สำรองไฟล์เดิมไว้ใน scratchpad (`backup-TMH_Regression_v2.9.0_Final.xlsx`) + ทดสอบ openpyxl บนสำเนา → Dashboard เสียสูตร 12 ช่อง + conditional formatting 8 rule และ Protect sheet หาย · ผู้ใช้เลือกแก้ XML ตรงแทน · ผู้ใช้ตอบเพิ่ม: Module = Claim + เพิ่มใน Ownership Matrix · Status = Testing จนกว่าจะเปิด bug · Tester = Neran
- [x] P1 ร่างเนื้อหา 9 แถว + รายการ bug 16 ข้อ → `docs/explore/claim-e2e-rows-draft.md` (จาก `clips/upload/v3/` และ `split/out/COR-3621/`) · รอผู้ใช้ตรวจ
- [x] P2 เขียนลงแถว 82–90 ด้วยการแก้ XML ตรง (สคริปต์ `fill_claim_rows.py` ใน scratchpad อ่านจาก draft) · ใส่ A–F H–K M N U X AC เป็น inline string · style ตามแถว 81 · ไม่ต้อง copy สูตร เพราะ G R W Y Z เป็น spill formula ที่ขยายตาม `E2E_ID` และ V82–V90 มีสูตรอยู่แล้ว · ตั้ง `fullCalcOnLoad` ให้ Excel คำนวณใหม่ตอนเปิด · เพิ่ม `Claim | (ทั้ง Module)` ที่ Ownership Matrix แถว 13
- [x] P2 ตรวจ: เทียบ zip กับไฟล์เดิม เปลี่ยนแค่ workbook.xml · sheet4 · sheet7 · จำนวนสูตร / dropdown / conditional formatting / protect ทุก sheet เท่าเดิม · อ่านกลับด้วย openpyxl เห็น SMK-CLM-001–009 ครบ · รายการ bug 16 ข้อ อยู่ท้าย `docs/explore/claim-e2e-rows-draft.md` · ยังไม่ได้เปิดใน Excel จริง

## เปิดการ์ด bug ของผลเทส master data claim (16 ใบ) — 4 พ.ย. 2569

ผู้ใช้ตอบ (4 พ.ย.): โครงตามการ์ดตัวอย่าง COR-4715 (Master Data) และ COR-4722 (Code Bug) · ชื่อการ์ดใส่ `[Master Data]` ทุกใบ เพราะรอบนี้เทส master data และยังไม่ได้ investigate · master data ว่างก็เปิดการ์ดให้ทีมไปเช็ค · assignee = neranchara · User = [บัญชีพนักงาน stg] · **ยังไม่สร้างใน Linear จนกว่าผู้ใช้ตรวจร่างและสั่ง**

- [x] P1 อ่านการ์ดตัวอย่าง COR-4715 / COR-4722 + comment แล้วจดโครงไว้ใน memory (`reference_bug_card_pattern_cor4715.md`)
- [x] P1 ร่าง 16 ใบ → `docs/explore/claim-bug-cards-draft.md` (สคริปต์ `build_bug_drafts.py` ใน scratchpad ดึงลิงก์ภาพจาก comment ผลเทสที่อัปโหลดไว้แล้ว · ตัด `?signature` · ภาพครบ 38 ภาพ ไม่มีภาพที่หาไม่เจอ)
- [x] P1 ผู้ใช้ตรวจร่าง: Severity ใส่ค่าที่ประเมิน + Remark ใต้ Severity ให้คนที่รู้ระบบเบิกจ่ายยืนยัน · ผู้ใช้สั่ง "สร้างการ์ดได้เลย" (บัญชี connector = Pearsu เหมือนรอบลง comment)
- [x] P2 สร้างการ์ด 16 ใบ COR-4797–4812 (เรียงตามเลขในร่าง 1–16) · ไม่มีการ์ดซ้ำใน project ก่อนสร้าง · ตรวจด้วย list_issues: ครบ 16 ใบ Backlog · assignee Neranchara · label VERSION 2.10.0 · project TMH waitting for review Task · ผู้สร้าง Pearsu · ภาพแสดงเป็น linear-image ทุกใบ (ใบ 10 ไม่มีภาพ)
- [ ] P3 ใส่เลขการ์ดลงช่อง Defect ID ของแถว SMK-CLM-001–009 ใน Excel (รอผู้ใช้สั่ง)

## Hook โหลด skill ตาม keyword ในคำสั่ง (ทุกโปรเจกต์) — 9 พ.ย. 2569

ผู้ใช้ตอบ: ตั้งที่ `~/.claude/settings.json` ให้ใช้ทุกโปรเจกต์ · แบบผสม (skill < 20 KB แทรกทั้งไฟล์ · ใหญ่กว่าแทรกข้อความเตือน) · keyword ใช้ตามตารางที่ร่างไว้ · **รอผู้ใช้สั่งเริ่ม** · ไฟล์อยู่นอก repo นี้ (`~/.claude/`) จดไว้ที่นี่เพราะทำงานจาก session นี้

- [x] P1 เขียนรายการ keyword → skill เป็นไฟล์แยก `~/.claude/hooks/skill-keywords.json` — 9 skill ตามตาราง + `always: plain-writing-th` (ผู้ใช้สั่งเริ่มโดยไม่ได้ตอบเรื่องนี้ → ใช้แบบที่แนะนำ: แทรกแค่ข้อความเตือน) · `inline_max_bytes` 20480
- [x] P1 เขียนสคริปต์ `~/.claude/hooks/skill-keyword-router.py`: อ่านคำสั่งจาก stdin → จับ keyword (ไม่สนตัวพิมพ์เล็ก/ใหญ่) → หา skill ในโปรเจกต์ (`.claude/skills/`) ก่อน แล้วค่อย `~/.claude/skills/` · ไม่มี skill นั้น = ข้าม · < 20 KB แทรกเนื้อหา · ≥ 20 KB แทรกข้อความเตือน · error ใด ๆ = เงียบ ไม่บล็อกคำสั่ง
- [x] P2 ทดสอบสคริปต์ในเครื่องด้วยคำสั่งตัวอย่าง — pentest → เตือน pentest-workflow · bug → แทรก qa-bug-writer ทั้งไฟล์ (16 KB) · ไม่มี keyword → เตือนแค่ plain-writing-th · cwd นอกโปรเจกต์ → ข้าม cortex-* · JSON เสีย → exit 0 ไม่มี output · ข้อสังเกต: เลขการ์ด (`SBH-1234`) ทำให้เตือน cortex-card-test + cortex-automate ด้วย
- [x] P2 สำรอง `~/.claude/settings.json` (→ `settings.json.bak-2026-11-09`) แล้วเพิ่ม hook `UserPromptSubmit` คำสั่ง `python3 ~/.claude/hooks/skill-keyword-router.py 2>/dev/null || true` timeout 10 วินาที · ตรวจ: `jq -e` ผ่าน · ค่าเดิมทุก key ไม่เปลี่ยน (diff เทียบไฟล์สำรอง) · pipe-test exit 0
- [ ] P3 ยืนยันกับคำสั่งจริงรอบถัดไปว่ามีข้อความ / เนื้อหา skill แทรกเข้ามา
- [ ] P3 (รอผู้ใช้สั่งแยก) sync `qa-bug-writer` 2 สำเนาที่ไม่ตรงกัน (global 15,800 B · โปรเจกต์ 15,798 B)

## Bug Priority ยกเป็น High เมื่อ Scenario ผูกกับการ์ด TOR — 9 พ.ย. 2569

ผู้ใช้ตอบ: bug ใน E2E ที่ Severity × Impact ได้ Medium / Low และ Scenario ผูกกับการ์ดที่ TOR = Yes อย่างน้อย 1 ใบ (ดูจาก Map to Scenario ID ในชีต Cards) → Bug Priority = High · TOR ว่างไม่นับ · ยกทุก bug ใน Scenario นั้น · ผู้ใช้สั่งเริ่ม 9 พ.ย.

- [x] P1 สำรองไฟล์ (scratchpad `TMH_Regression_v2.9.0_Final.backup3.xlsx`) + แก้สูตร R15 (spill ทั้งคอลัมน์) ชีต E2E core flow ด้วยการแก้ XML ตรง (สคริปต์ `tor_bug_priority.py` ใน scratchpad) · ใช้ LET เก็บผล Matrix แล้วเช็ค `(Cards_ID<>"")*(Cards_TOR=TOR_Yes)*ISNUMBER(SEARCH(id,Cards_MapScenario))` แบบเดียวกับคอลัมน์ G · ได้ Medium / Low + มีการ์ด TOR = Yes → `PR_High` · W / Z ไม่ต้องแก้เพราะอ่านจาก R
- [x] P2 แก้คำอธิบายหัวคอลัมน์ R14 และ README B41 (ข้อ R - Bug Priority) ให้เขียนกฎ TOR ไว้ เป็น inline string ไม่แตะ sharedStrings
- [x] P2 ตรวจ: zip เปลี่ยนแค่ sheet1 (README) + sheet4 (E2E) · testzip ผ่าน · อ่านสูตรกลับด้วย openpyxl วงเล็บครบ · named range ที่ใช้มีครบ · ยังไม่ได้เปิดใน Excel จริง (openpyxl คำนวณสูตรไม่ได้) · ตอนนี้การ์ดทั้งหมด TOR ว่าง ผลจึงยังไม่เปลี่ยน

## นิยาม Severity Critical ให้ตรงกันทั้งไฟล์ Regression — 9 พ.ย. 2569

- [x] P1 แก้ Regression Plan B52 และ Lists Guide C21 เป็นข้อความเดียวกัน "ระบบหรือ Core Flow ใช้ต่อไม่ได้ ข้อมูลเสียหาย กระทบความปลอดภัยผู้ป่วย หรือเงินรั่วไหล (Financial Leakage)" ครอบ 4 เรื่องตาม README (SOP-QA-CORTEX-01) · ช่อง Action ไม่แก้ · สำรองไฟล์ก่อนแก้ที่ scratchpad `backup4` · ตรวจ: zip เปลี่ยนแค่ sheet2 + sheet9 · อ่านกลับด้วย openpyxl ค่าถูก
- [x] P1 เพิ่มตัวอย่างในนิยาม Critical (Regression Plan B52 + Lists Guide C21): "รวมถึงข้อมูลที่ส่งออกนอกระบบผิด เช่น ยอดเงิน รหัส หรือวันเวลาในไฟล์ส่งเบิก" · สำรองที่ scratchpad `backup5` · zip เปลี่ยนแค่ sheet2 + sheet9
- [x] P2 ผู้ใช้สั่ง "ใส่แนะนำไปก่อน ให้ PO พิจารณา" → แก้บรรทัด Severity + Remark บน Linear (บัญชี connector = Pearsu เหมือนรอบสร้างการ์ด) · COR-4801 / 4804 / 4805 / 4807 = "Critical (QA แนะนำ · เดิม High)" + เหตุผลตามมาตรฐาน · COR-4802 คง Medium + Remark ว่ายังไม่ได้เทียบไฟล์ Export ถ้าไฟล์ผิดจะเป็น Critical · ทุกใบฝาก PO ยืนยัน · ไม่แตะชื่อการ์ด / Priority / เนื้อหาอื่น · ตรวจจาก response ของ save_issue ทุกใบ · แก้ `docs/explore/claim-bug-cards-draft.md` ให้ตรงกัน
- [x] P3 ~~รอ PO ยืนยัน Severity~~ → ผู้ใช้สั่ง 9 พ.ย. ให้ QA ตั้ง Severity เองตามมาตรฐาน ไม่ต้องรอ PO (PO จัด Priority ใน session แยก) · แก้บรรทัด Severity + Remark บน Linear 12 ใบ (บัญชี connector = Pearsu) ตัด "QA แนะนำ" / "ประเมินเบื้องต้น" / "ฝาก PO หรือคนที่รู้ระบบเบิกจ่ายยืนยัน" ออก ใส่ "QA ตั้ง Severity · PO จัด Priority" (ต่อมาผู้ใช้สั่งให้ท้าย Remark เหลือแค่ "— รอ PO จัด Priority" แก้ครบ 12 ใบแล้ว) · Critical 5 = COR-4801 / 4804 / 4805 / 4807 / **4808 (ยกจาก Medium เพราะ CSCode ในไฟล์ AIPN ว่าง ซึ่ง Remark เดิมเขียนขัดกับ Actual Result)** · Medium 4 = COR-4799 / 4800 / 4802 / 4803 (4803 Remark เดิมอ้างว่าไฟล์ส่งเบิกยังถูก แต่ไม่เคยตรวจ แก้เป็น "ยังไม่ได้ตรวจ") · Low 3 = COR-4806 / 4811 / 4812 · ไม่แตะชื่อการ์ด / Priority / เนื้อหาอื่น · ตรวจจาก description ที่ save_issue ตอบกลับทุกใบ · sync `docs/explore/claim-bug-cards-draft.md` แล้ว (grep ไม่เหลือคำว่า ฝาก / แนะนำ / เบื้องต้น)

## ใส่มาตรฐาน Severity + กฎปกปิดข้อมูลคนไข้ลง skill — 9 พ.ย. 2569

ผู้ใช้ตกลง: นิยาม Severity 4 ระดับใช้กับ CT / RG / Master data (Pentest ใช้ severity / CVSS จาก report) · Impact + Severity × Impact ใช้กับ RG · กฎ TOR ใช้กับ CT / RG / Master data · Master data ใส่ Severity ไม่ใส่ Priority · CT: QA ตั้ง Severity → PO จัด Priority · รูปแบบการ์ดและสถานะของแต่ละงานคงเดิม · ผู้ใช้สั่งเริ่ม 9 พ.ย.

- [x] P1 `qa-bug-writer` เพิ่มหัวข้อ Severity (นิยาม 4 ระดับ · ฟังก์ชันหลัก · ประเมินจากผลไม่ใช่ต้นเหตุ · กฎ TOR ยก Priority ไม่ยก Severity · QA ตั้ง Severity → PO จัด Priority · ตารางแยก CT / RG / Master data · Pentest ไม่ใช้) + checklist 1 ข้อ + update log · sync ไป `~/.claude/skills/qa-bug-writer/` (สำรองชุดเดิมไว้ที่ scratchpad) · ตรวจ: `diff` เหลือแค่บรรทัด path ของ plain-writing-th ที่ยอมให้ต่าง · ไฟล์ใหญ่ขึ้นเป็น ~22 KB เกินเกณฑ์ 20 KB ของ hook จึงจะได้แค่ข้อความเตือนแทนเนื้อหาเต็ม
- [x] P2 memory `reference_bug_card_pattern_cor4715.md` เพิ่มบรรทัด Severity + Remark + กฎ TOR · คงไม่ใส่ Priority
- [x] P2 `cortex-card-test` (ใต้ "ไม่ใส่ในผล" ข้อ 7) + `agent-app-testing` (หัวข้อมาตรฐานการเก็บหลักฐาน + ให้ใส่ใน brief) เพิ่มกฎข้อมูลคนไข้ + update log ทั้ง 2 skill · มีสำเนาเดียว ไม่ต้อง sync
- [x] P3 commit ไฟล์ skill ใน repo: `fdeb90c` (qa-bug-writer Severity) · `d2e890a` (ปกปิดข้อมูลคนไข้) บน branch `neran` · ยังไม่ push · `TODO.md` ไม่ได้ commit เพราะมีงานอื่นค้างในไฟล์เดียวกัน

## รวม skill เป็นชุดเดียวใน repo + hook ของโปรเจกต์ — 9 พ.ย. 2569

ผู้ใช้ตกลง: `.claude/skills/` ใน repo นี้เป็นต้นฉบับชุดเดียว (ทีม clone แล้วใช้ได้ทันที ไม่ต้องอ่าน / ติดตั้ง) · global เปลี่ยนเป็น symlink ชี้มาที่ repo · ย้าย hook skill-keyword-router เข้า repo · ผู้ใช้ไม่ได้ตอบเรื่อง hook เดิมในเครื่อง → ใช้แบบคงไว้ + กันเตือนซ้ำ · ผู้ใช้สั่งเริ่ม 9 พ.ย.

- [x] P1 คัด datatest-id-standard / design-system-standard / pentest-workflow เข้า `.claude/skills/` (`diff -r` ตรงกับต้นทาง · scan แล้วไม่มี secret) → `5ead866`
- [x] P1 diff linear-testcase-writer ของ Cursor: ชุด Cursor เก่ากว่า (20 ต.ค.) และสั้นกว่า (12.8 KB vs 33.7 KB เป็นรุ่นก่อนรวมกฎ) → ใช้ชุดใน repo ตามกฎ "ชุดใหม่กว่าและครบกว่า"
- [x] P2 สำรอง global ทั้งหมดไว้ที่ `~/.claude/skills-backup-2026-11-09/` (+ สำเนาใน scratchpad) · รัน `scripts/link-skills.sh` → symlink 14 จุด (`~/.claude/skills` 11 · `~/.agents/skills` 1 · `~/.cursor/skills` 3 ไม่รวม skill-rule-stack) · ตรวจ: รันซ้ำได้ ok ทั้ง 14 ไม่แก้เพิ่ม
- [x] P2 ย้าย hook เข้า `.claude/hooks/` + `.claude/settings.json` ของโปรเจกต์ · `~/.claude/hooks/*` เป็น symlink มาที่ repo · `~/.claude/settings.json` เพิ่ม `--global` (สำรอง `settings.json.bak-2026-11-09-skills` · key อื่นไม่เปลี่ยน) · script มี `--global` = ข้ามถ้าโปรเจกต์มี router ของตัวเอง · ทดสอบ: ใน repo hook โปรเจกต์ทำงาน / hook global เงียบ · นอก repo hook global ทำงาน → `5335ca5`
- [x] P3 `scripts/link-skills.sh` (มี `--dry-run` · ย้ายของเดิมไป backup ไม่ลบ) + หัวข้อ "Skill และกฎของทีม QA" ใน README → `22efdff`
- [x] P3 แก้ path plain-writing-th ใน linear-testcase-writer + update log → `fcdcc13` · CLAUDE.md ของโปรเจกต์ใช้ `.claude/skills/...` อยู่แล้ว ไม่ต้องแก้ 
- [x] P3 ผู้ใช้สั่ง push 9 พ.ย. → push `ff13480..5335ca5` (6 commit) ขึ้น `origin/neran` · ยังไม่ได้ merge เข้า `main`

## README ของไฟล์ Regression ให้ตรงกับมาตรฐาน Severity — 9 พ.ย. 2569

- [x] P1 README B15 นิยาม Severity: ใส่ "QA เป็นผู้ตั้ง" + นิยาม Critical ข้อความเดียวกับ Regression Plan B52 / Lists Guide C21 (รวมข้อมูลที่ส่งออกนอกระบบผิด) + ชี้ไปชีต Lists Guide · README B16 ต่อท้าย "Priority ของ Bug ใน Linear PO เป็นผู้จัด · กฎ TOR ยก Priority ไม่ยก Severity" · แก้ XML ตรง (inline string คง style เดิม) · ตรวจ: zip part ที่เปลี่ยนมีแค่ `xl/worksheets/sheet1.xml` · จำนวนสูตร / CF / DV / protection / named range เท่าเดิมทุกชีต · สำรองไฟล์ก่อนแก้ที่ scratchpad `TMH_Regression_v2.9.0_Final.backup6.xlsx` · ยังไม่ได้เปิดใน Excel จริง
- หมายเหตุ: สูตร Bug Priority + กฎ TOR อยู่ที่ E2E core flow R15:R81 (ที่เคยรายงานว่า N15 ผิด สคริปต์เทียบอ่านตำแหน่งช่องเพี้ยน)
- [x] P2 ผู้ใช้สั่ง 9 พ.ย.: README B15 ตัด "QA เป็นผู้ตั้ง" ออก · README B16 เขียนใหม่ให้อ่านง่ายและสุภาพ ("Priority ของ Bug ใน Linear ให้ PO เป็นผู้พิจารณา · หาก Bug อยู่ใน Scenario ที่ผูกกับการ์ด TOR ระบบจะปรับ Bug Priority ขึ้นเป็น High โดย Severity ยังคงเดิม") · Regression Plan B55 นิยาม Low ใช้ข้อความเดียวกับ Lists Guide C24 ("เรื่องเล็ก เช่น UI หรือข้อความ") · ตรวจ: zip part ที่เปลี่ยน = sheet1 + sheet2 · สูตร / CF / DV / protection / named range เท่าเดิม · สำรองที่ scratchpad `backup7.xlsx`
- [x] P2 ตรวจตรรกะจากข้อมูลในไฟล์: Matrix ใน Lists W6:Z9 ตรงกับ README B17 · นิยาม 4 ระดับใน Regression Plan B52–55 ตรงกับ Lists Guide C21–24 · `SEARCH(Scenario ID, Map to Scenario ID)` ไม่มีกรณีจับ ID ผิดตัว (เทียบ 67 ID กับ 21 การ์ด) · ตอนนี้มี bug 2 แถว: SMK-OPD-013 High × Significant = High · SMK-LAB-001 Medium × Moderate = Medium (ผูกการ์ด COR-1666)
- [x] P1 เปิดใน Excel จริง (Excel 16.114.4 · 9 พ.ย.) — AppleScript `open` เปิดไฟล์ไม่ได้ (Excel sandbox) ใช้ `open -a "Microsoft Excel"` แทน · ทดสอบกับสำเนา 2 ไฟล์ ไม่แตะไฟล์ใน repo · `calculate full` แล้วอ่าน E2E core flow R15:R81 ครบ 67 แถว ไม่มีช่องไหนขึ้น error (`#`) · ไฟล์ปกติ: SMK-OPD-013 = High · SMK-LAB-001 = Medium · ไฟล์ที่ตั้ง Cards H19 (COR-1666) = Yes: SMK-LAB-001 เปลี่ยนเป็น **High** · SMK-OPD-013 ยัง High · ปิดไฟล์ทดสอบแบบไม่บันทึก และลบสำเนาใน container ของ Excel แล้ว
- [x] P1 ทดสอบครบทุกกรณีใน Excel 16.114.4 (9 พ.ย.) — สำเนาไฟล์เดียวกับใน repo · unprotect เฉพาะในสำเนา · เปลี่ยนค่าแถว SMK-LAB-001 (E2E 56) + Cards H19 (COR-1666) / H4 (COR-2747) ทีละกรณี แล้ว `calculate full` · ผลทั้ง 12 กรณีตรงที่คาด: TOR ว่าง / No = Medium · TOR Yes + Medium หรือ Low = High · TOR Yes + Critical × Extensive = Urgent (ไม่ถูกลด) · TOR Yes + High × Minor = High · TOR Yes + Severity ว่าง = "ระบุ Severity + Impact" · TOR Yes แต่ไม่มี Defect = ว่าง · การ์ดอื่นที่ไม่ผูก Scenario นี้เป็น TOR = ไม่ยก · TOR Yes + Fixed = ไม่ Blocking · เมื่อยกเป็น High: Release Gate (Z) = Blocking, Overall Verdict (W) = Failed, Dashboard นับ High / Blocking เพิ่ม 1 · R15:R81 ไม่มี error ทุกกรณี · สูตรที่ใช้ Matrix มีจุดเดียวคือ R15 (Dashboard อ่านจากคอลัมน์ R) · ปิดสำเนาแบบไม่บันทึก ลบสำเนาแล้ว · `cmp` ยืนยันไฟล์ใน repo ไม่เปลี่ยน

## QA ตั้ง Priority ตอน Log Bug + ยกเลิกกฎ TOR ยก Priority + จัด Priority การ์ด Regression Issues — 10 พ.ย. 2569

ผู้ใช้ตกลง: QA ตั้งช่อง Priority ใน Linear ตอน Log Bug แล้ว PO / PM ยืนยันตอน Triage · Priority = Severity × Impact ถ้ามี Impact ไม่มีใช้ Severity ตรงตัว (Critical→Urgent · High→High · Medium→Medium · Low→Low) · การ์ด Master Data ใส่ Priority เหมือนงานอื่น · ~~ยกเลิกกฎ TOR ยก Priority~~ → ผู้ใช้แก้ 10 พ.ย.: bug ในงาน TOR ต้องแก้ก่อนถึงจะ Release ได้ จึง**คงกฎ TOR ยก Priority เป็น High ไว้** (สูตร Excel ทำให้เป็น Blocking อยู่แล้ว) · Blocker ทั่วไป QA เสนอ PO / PM ยืนยัน · ไม่ต้องจดกลุ่มของ bug · ทำการ์ดทุกใบรวมที่ปิดแล้ว · ยังไม่เริ่มจนกว่าผู้ใช้สั่ง

- [x] P1 `qa-bug-writer` (10 พ.ย.) เพิ่มหัวข้อ "Priority" ต่อจาก Severity: QA ตั้งช่อง Priority ทุกการ์ด bug ตอน Log Bug → PO / PM ยืนยันตอน Triage · Matrix Severity × Impact (ค่าเดียวกับ Lists W6:Z9) · ไม่มี Impact ใช้ Severity ตรงตัว · กฎ TOR ขวาง Release (Priority ≥ High) · ปล่อยได้เมื่อ PO / PM comment อนุมัติในการ์ด Summary Regression + Risk Log (CAB) · เส้นตาย [ยังไม่กำหนด] · ขั้นตอน Day 5 / จันทร์ → อังคาร · แก้ข้อ "ใครตั้ง" · ตาราง CT / RG / Master data แถว Priority + กฎ TOR · checklist 1 ข้อ · update log · ตรวจ: skill มีชุดเดียว (`~/.claude/skills/qa-bug-writer` symlink มาที่ repo · ไม่มีใน ~/.agents / ~/.cursor) · grep ไม่เหลือ "PO จัด Priority" นอกจาก log เดิม · ไฟล์ 25 KB เกินเกณฑ์ 20 KB ของ hook เหมือนเดิม → `fd07fc1`
- ~~P1 ไฟล์ Regression: เอาการยก TOR ออกจากสูตร~~ ยกเลิก — ผู้ใช้ให้คงกฎ TOR ไว้ ไม่ต้องแก้ไฟล์
- ผู้ใช้ตกลงเพิ่ม 10 พ.ย. (ขั้นตอนอนุมัติ Release): bug ในงาน TOR ขวาง Release · ถ้า PO / PM จะให้ Go ต้อง comment อนุมัติในการ์ด Summary Regression (ใบเดียวกับ "การ์ด Release" ใน README B106 · QA Lead เตรียมตอน Day 0) แล้วบันทึก Risk Log (CAB) → Accepted (CF) · Day 5 หรือวันจันทร์ถัดไป QA สรุปผลให้จบ · วันอังคารส่ง summary + bug logs ให้ PO / PM ตัดสินใจแก้ bug และ Release ผ่าน comment ในการ์ด · ผู้ตัดสินใจ = PO / PM · QA Lead รับทราบแล้วเปลี่ยน status ในไฟล์ Regression · Dev Lead ทำการ Release · ไม่ตอบภายในเส้นตาย = ไม่อนุมัติ · เส้นตาย [ยังไม่ทราบ]
- [x] P1 ไฟล์ Regression (10 พ.ย.) แก้คำอธิบาย 6 ช่องให้ตรงขั้นตอนอนุมัติผ่านการ์ด Summary Regression: README B105 (ขอ CF · Day 5 / จันทร์ → อังคาร · เส้นตาย [ยังไม่กำหนด] · TOR ขวาง Release) / B106 (PO / PM comment · QA Lead เปลี่ยน status · Dev Lead Release) · Dashboard B102 / D176 · Lists Guide C48 / C69 · README B45 และ E2E Z14 ไม่ได้พูดถึงแชทกลุ่ม จึงไม่แก้ · ไม่แตะสูตร คงค่า CAB / Accepted (CF) · สำรองที่ scratchpad `TMH_Regression_v2.9.0_Final.backup8.xlsx` · สคริปต์ `approval_text.py` (inline string คง style) · ตรวจ: testzip ผ่าน · part ที่เปลี่ยน = sheet1 / sheet3 / sheet9 · จำนวนสูตร / CF / DV / protection / named range เท่าเดิม · เปิดใน Excel จริงไม่มีหน้าต่างซ่อม · Z52 = Blocking / R56 = Medium เหมือนเดิม · ปิดสำเนาแบบไม่บันทึก → `457dc68`
- [x] P2 memory `reference_bug_card_pattern_cor4715.md` (10 พ.ย.): ช่อง Priority จาก "no priority" เป็น QA ตั้ง · บรรทัด Severity: ตัด "ฝาก PO" / "Priority ≥ High is PO's call" / "Still NO Priority" → QA ตั้ง Priority จาก Severity ตรงตัว (Master Data ไม่มี Impact) · TOR ขวาง Release ≥ High · ชี้ไปหัวข้อ Priority ใน qa-bug-writer · ตรวจด้วยการอ่านไฟล์ที่แก้ (memory อยู่นอก repo ไม่ต้อง commit)
- [x] P2 Linear (10 พ.ย. · บัญชี connector = Pearsu เหมือนรอบก่อน) แก้บรรทัด Severity + Remark 14 ใบ และตั้ง Priority ของ 14 ใบนี้ในคำสั่งเดียวกัน (ใช้ patch แก้เฉพาะบรรทัด Severity · ใบที่ไม่มีบรรทัดนี้แทรกใหม่: 5112 / 4809 / 5114 / 5138 / 5128) · Critical/Urgent = 5144 (เดิม Medium) · 5112 · 5130 (เดิม High) · 4809 · High = 5140 / 5141 / 5139 (เดิม Critical) · 5135 / 5105 (เดิม Medium) · 5114 · Medium = 5131 (เดิม High) · 5138 · 5128 · Low = 5129 (เดิม Medium) · Remark ทุกใบลงท้าย "รอ PO / PM ยืนยัน Priority" · ข้อสังเกต: Linear เปลี่ยน contentAttribution ของรูป / คลิปในการ์ดที่แก้เนื้อ เป็นบัญชี Pearsu (ไฟล์ยังอยู่ครบ) · 5112 / 4809 มี label VERSION 2.9.0 เพิ่มมา ซึ่งไม่ได้ส่งไป · ตรวจ: description ที่ save_issue ตอบกลับทุกใบ + list_issues อ่านค่า Priority กลับ
- [x] P2 Linear ตั้ง Priority การ์ดที่ยังเปิด: 14 ใบข้างบน + อีก 10 ใบ (4802 / 4803 Urgent → Medium · 5104 / 5132 / 5133 / 5134 / 5143 → Medium · 5106 → High · 5136 / 5142 → Urgent) · 4801 / 4804 / 4805 / 4808 / 5137 เป็น Urgent อยู่แล้ว · 5113 (Improvement) ไม่แตะ · ตรวจ: list_issues อ่านกลับทั้ง project ตรงทุกใบ
- [x] P3 Linear การ์ดที่ปิดแล้ว: 5109 High → Urgent (response แรกตอบค่าเก่า อ่านกลับแล้วเป็น Urgent) · 5125 / 5127 Urgent → High · 5110 ตั้ง Urgent แต่ตอนส่งเป็น Urgent อยู่แล้ว (มีคนเปลี่ยนเมื่อ 09:52:15) · 5107 / 5108 / 5115 / 5124 / 5126 ไม่เปลี่ยน · **5111 ผมไม่ได้แตะ แต่เปลี่ยน No priority → Urgent เมื่อ 09:52:18 ไม่ทราบว่าใครเปลี่ยน** — แจ้งผู้ใช้แล้ว ไม่แก้กลับเอง
- [x] P3 commit: `fd07fc1` (skill) · `457dc68` (ไฟล์ Regression) · TODO.md commit แยก · ยังไม่ push
- [x] P2 ไฟล์ Regression README B16 (10 พ.ย. · ผู้ใช้สั่ง "แก้"): เปลี่ยน "Priority ของ Bug ใน Linear ให้ PO เป็นผู้พิจารณา" เป็น "QA ตั้ง Priority ของ Bug ใน Linear ตอน Log Bug และ PO / PM ยืนยันตอน Triage" ให้ตรงกับ `qa-bug-writer` · คงท่อนกฎ TOR และไม่แตะสูตร · สำรองที่ scratchpad `TMH_Regression_v2.9.0_Final.backup9.xlsx` · สคริปต์ `b16_text.py` (ใช้ `patch()` จาก `approval_text.py`) · ตรวจ: testzip ผ่าน · part ที่เปลี่ยน = sheet1 อย่างเดียว · จำนวนสูตร 6420 / CF 74 / DV 23 / protection 3 / named range 141 เท่าเดิม · เปิดใน Excel จริงไม่มีหน้าต่างซ่อม อ่าน B16 ได้ข้อความใหม่ · Z52 = Blocking / R56 = Medium เหมือนเดิม · ปิดแบบไม่บันทึก → `84be633` · ยังไม่ push

## ย้ายโปรเจกต์เข้า repo `cortexcloud/qa-workspace` — 11 พ.ย. 2569

ผู้ใช้ตกลง: เอาทุกไฟล์ที่ git track เข้า repo ใหม่ · ไม่เอาไฟล์รายชื่อผู้ป่วย (`test-data/patients.json`, `mock-data/created-patients.md`, `mock-data/closed-visits.md`) · ไม่เอา `docs/TMH_Regression_v2.9.0_Final.xlsx` (5.6 MB เกินเกณฑ์ 5 MB) ใส่ลิงก์แทน · copy ไฟล์ ไม่เอาประวัติ commit เดิม · ไม่ต้อง review ก่อน push · push ขึ้น branch เพราะ README ของ repo ห้าม push เข้า `main` ตรง

- [x] P1 อ่าน README / CONTRIBUTING / docs/add-project.md ของ qa-workspace แล้ววางผัง: โปรเจกต์ → `automate/` · `.claude/skills/` → `skills/`
- [x] P1 copy 151 ไฟล์เข้า `automate/` + skill 10 ตัวเข้า `skills/` (ทำใน clone ที่ scratchpad · ไฟล์ในเครื่องนี้ไม่ได้แก้)
- [x] P1 ล้างของในสำเนา: path Windows ของเพื่อนร่วมทีม 3 จุดใน `skills/cortex-automate/SKILL.md` · `/Users/neranchara/` 3 จุดใน TODO.md และ test-case COR-1724 → `~/` · README เพิ่มหัวตาม template (ผู้ดูแล, ไฟล์ที่ไม่ได้เอาเข้า) และแก้หัวข้อ skill ให้ชี้ไป `skills/` · `automate/.gitignore` เพิ่มไฟล์รายชื่อผู้ป่วย · ตรวจ: grep ไม่เหลือ path ส่วนตัว / token `eyJ…` · ไม่มีไฟล์เกิน 5 MB · ไม่มี `.env` / `.auth` ใน commit · เครื่องนี้ไม่มี gitleaks จึงยังไม่ได้สแกนเต็ม (CI ของ repo จะสแกนให้)
- [x] P1 ตรวจแบบเดียวกับ CI: `npm ci` · `tsc --noEmit` ผ่าน · `playwright test --list` ได้ 20 เทส ใน 12 ไฟล์
- [x] P1 commit 2 ตัว (`5d02c82` feat(automate) · `1ec8a81` feat(skills)) แล้ว push branch `feat/automate/import-cortex-automate`
- [x] P1 ผู้ใช้เปิด PR #4 และ merge แล้ว (11 พ.ย.) · ชื่อ PR แรกไม่ผ่าน pattern `type(area): …` ผู้ใช้แก้เป็น `feat(automate): import cortex-automate project` · merge แบบ merge commit ไม่ใช่ squash ทำให้ commit `9bb7476` บน `main` ชื่อ `Feat/automate/import cortex automate` (ไม่แก้ย้อนหลังตามกฎ repo)
- [x] P1 tag (11 พ.ย. · ผู้ใช้เลือก v1.0.0): push `automate-v1.0.0` และ `skills-v1.0.0` ที่ `9bb7476` · ตรวจ: `git ls-remote --tags origin` เห็นทั้ง 2 tag
- [ ] P2 เติมลิงก์ Google Drive ของ `TMH_Regression_v2.9.0_Final.xlsx` · เลขการ์ด Linear · ต้องต่อ VPN ไหม ใน `automate/README.md` (ตอนนี้เป็น `[ยังไม่ทราบ]`)
- [ ] P3 หลัง merge: ใส่ CODEOWNERS · บอกทีมรัน `./scripts/install-skills.sh` · archive repo Cortex-Automate เดิม (ตาม docs/add-project.md ข้อ 5)

## ปรับ Priority bug จาก Card Test Cases + ตรวจไฟล์ Export E-Claim ของ COR-4802 / 4803 — 11 พ.ย. 2569

ผู้ใช้ตกลง: bug จากชีต Card Test Cases (และชีต TMH Split_Cards v2.7.0) ที่ยังไม่ Done ให้เป็นอย่างน้อย High เพื่อแก้รอบ hotfix · ใบที่ High / Urgent อยู่แล้วไม่ลด · ใบที่ Done แล้วไม่แตะ · COR-4802 / 4803 ต้องตรวจไฟล์ Export ก่อน ถ้าในไฟล์ผิดให้ปรับ Severity ตามเกณฑ์ `qa-bug-writer` และแนบไฟล์ Export ในการ์ด · Export ด้วย mock visit ใหม่ ไม่ใช้ VN เดิม (V6911020088 / V6911040123) · ถ้า Export ติด `OPD.typeIn` (COR-4801) ให้หยุดแล้วกลับมาถาม ไม่เขียนอะไรลง Linear

- [x] P1 Linear ปรับ Priority เป็น High 6 ใบ: 5143 / 5104 (Card Test Cases v2.8.0 · เดิม Medium) · 5129 (เดิม Low) / 5131 / 5132 / 5133 (TMH Split_Cards v2.7.0 · เดิม Medium) · ไม่แตะ 5137 (Urgent) · 5105 / 5139 / 5140 / 5141 (High อยู่แล้ว) · 5136 / 5134 (Done) · TMH-5226 กับ COR-2957 / 2952 อยู่นอก project Regression Issues · จับคู่เลข TMH เดิมใน Excel กับ COR ใหม่ด้วย `get_issue` เลขเดิม (5129–5133 จับจากชื่อการ์ด) · แก้แค่ช่อง Priority ไม่ได้แก้ Severity / Remark ในเนื้อการ์ด · ตรวจ: `list_issues` อ่านกลับทั้ง project
- [ ] P1 เตรียม mock data บน stg tmh: ผู้ป่วยใหม่ · Visit OPD สิทธิ 07 กรมบัญชีกลาง · ยา AML102E + MED005 · ลงรหัสโรค · ปิด Visit + ใบแจ้งหนี้ → ได้ claim ใน รายการ E-Claim OPD
  - ทำแล้ว (11 พ.ย. 16:35–16:50 · login = ผู้ใช้ impersonate [บัญชีพนักงาน stg] ใน Keycloak admin): ลงทะเบียน HN 100123/69 นางสาว QAClaim EXPORT-01 (หญิง เกิด 15/05/2540) · Visit V6911110173 / E6911110276 Walk-in ห้องตรวจโรคอายุรกรรมทั่วไป สิทธิ 01 + 07 · การเงินเพิ่ม AML102E 10 (เครดิต 10 รอตั้งเบิก) + MED005 100 (เครดิต 50 ค้างชำระ 50) ติ๊กสิทธิ 07 · ตรวจ: response ของ API + หน้าการเงิน · หลักฐาน `clips/COR-4802-4803 stg 2026-11-11/` ภาพ 01–07 + คลิป
  - ~~ติด: ปิด Visit → 400 `ErrCoverageApprovalCodeRequired`~~ → ผู้ใช้ให้ใส่ mock: หน้าต่าง "ปิดสิทธิ CS" เลือก "กรอก Approval Code ด้วยตนเอง" Terminal ID 99999999 · Trace 000001 · Approval Code 999999 (`POST /patient-invoices/from-close-coverage/cs` 204) → ปิด Visit 202 สถานะ เสร็จสิ้น (ค้างชำระ 50) · ลงรหัส O049 primary → READY (17:15) · ภาพ 08–11
  - **เงื่อนไขเปลี่ยน**: claim ของ V6911110173 ไม่เข้า E-Claim OPD แต่ไปอยู่ **รายการ CSOP แท็บ พร้อมส่ง** (สิทธิ 07 ฝั่ง OPD ผูก CSOP แล้ว ต่างจากตอนเปิดการ์ด 3–4 พ.ย.) · E-Claim OPD ตอนนี้มีแค่สิทธิบัตรทอง 2 รายการ · V6911020088 ไม่อยู่ในรายการแล้ว — หยุดถามผู้ใช้ว่าจะทดสอบ 4802 / 4803 ต่อแบบไหน
  - ผู้ใช้ตอบ "ลองดู แต่ต้องเทสให้ได้เหมือนกับ data จาก card" → ใช้ข้อมูลเดิมของการ์ด (AML102E · MED005 · O049 · คลินิกอายุรกรรมทั่วไป) เปลี่ยนแค่สิทธิเป็น 05 บัตรทอง
- [x] P1 (ต่อ) Visit ที่ 2 สิทธิบัตรทอง: V6911110174 (ได้ 2 Encounter E6911110277 / E6911110278 — แถว "ข้อมูลนัดหมาย 16:00–17:00" ที่ระบบสร้างจาก Visit แรกติดมาด้วย) · AML102E 10 เครดิต 10 + MED005 100 เครดิต 100 (รอบ 4 พ.ย. MED005 บัตรทองได้ 0) ลงที่ E6911110277 · ปิด Visit 202 · ลงรหัส O049 READY 17:49 · claim อยู่ **E-Claim OPD แท็บ พร้อมส่ง** (Subtype ขึ้น "ER คุณภาพ" ทั้งที่เป็น OPD — ข้อสังเกต) · ตรวจ: response API + หน้ารายการ · ภาพ 13–21
- [ ] P1 ถ่ายหลักฐานหน้าจอก่อน Export: แฟ้ม INS / DRU / ODX / ADP (ยืนยันอาการเดิมของ 4802 / 4803 ใน claim ใหม่)
  - **ติด (17:50–17:57)**: claim ของ V6911110174 (claimId 30) แท็บ E-Claim ขึ้น "ไม่พบข้อมูล" · `GetEClaimByClaimId` ตอบ `null` ทั้งตอนเปิดครั้งแรกและหลังรอ ~8 นาที · ไม่มีปุ่ม Re-EClaim / สร้างข้อมูล ในแผงและในแถวรายการ · เทียบ claim 18 (V6911040123) ยังเปิดแผงได้ปกติ (`GetEClaimByClaimId` + `EClaimRecordContext`) — หยุดถามผู้ใช้ ยังไม่กด Export
  - ผู้ใช้เลือก "ใช้ claim เดิม V6911040123" (claimId 18) → panel 17:58–18:07 อ่านอย่างเดียว (เปิด dropdown แล้วกดยกเลิก): INS dropdown มีชื่อ UCS / OFC / SSS / LGO / NHS · STP = "ไม่มีชื่อที่แสดง (STP)" · ODX "ไม่มีชื่อที่แสดง (O049)" / "(ว000)" · ADP แถว MED005 dropdown มีสินค้าให้เลือกแล้ว · DRU ไม่มีแถว · ภาพ 22–25
- [x] P1 Export E-Claim OPD → เลือกเฉพาะ V6911040123 → หน้าต่าง "จาก 1 รายการที่เลือก รวมเครดิต 10.00" → `CreateClaimGroupFromClaimIds` งวด 3 "Export E-Claim - 20261111180816" → ไฟล์ `eclaim-2026-11-11T11_08_59Z.zip` · ตรวจ: claim 18 ย้ายไปแท็บ ส่งแล้ว (งวด 3) · claim 30 ยังอยู่ พร้อมส่ง · ภาพ 26–28 · ไม่ติด `OPD.typeIn`
- [x] P1 แตกไฟล์ (UTF-8 · 17 แฟ้ม) เทียบ: INS `INSCL=UCS` · ODX `DIAG=O049` `DRDX=ว000` (ไฟล์ส่งรหัส ไม่ส่งชื่อ) · DRU ไม่มีแถว (CHA มีค่ายาหมวด 31 = 10) · ADP `TYPE 17 CODE MED005 QTY 1 RATE 100` → ทั้ง 2 การ์ดไม่เข้าเกณฑ์ Critical · คลิป 5 ไฟล์ใน `video/` (ตัดช่วง Export 4 นาทีด้วย ffmpeg ของ Playwright) · ร่าง comment `docs/explore/COR-4802-4803-export-comment-draft.md` รอผู้ใช้อนุมัติ
- [ ] P2 Linear 4802 / 4803: แนบไฟล์ Export + ภาพเทียบ · ถ้าในไฟล์ผิด แก้ Severity เป็น Critical + Remark + Priority ตามเกณฑ์ · ถ้าถูก คง Medium และเขียน Remark ว่าตรวจไฟล์แล้ว · อ่านการ์ดกลับ
- [ ] P3 commit TODO.md

## CTXN-12441 (COR-2190 ED/NED) — ร่าง Test Case + exploratory บน dev-x — 12 พ.ย. 2569

ผู้ใช้ตกลง: flow-style 1 TC = setting ยา → ค้นยาตอนสั่งยา (+ ใบยานอกบัญชีที่การเงิน) · CT · DEV-X · V2.9.0 · QA Module : Pharmacy · Sub-module Medication Master (ผู้ใช้สร้าง label เอง) · ไม่เทส migration / API / IPD · แก้ Medication Master ได้เฉพาะการ์ดนี้แต่ต้องคืนค่า

- [x] P1 ร่าง EXE / 3 Scenario / 10 TC ที่ `test-cases/CTXN-12441-ed-ned-medication-source.md` · แก้ชื่อ TC เป็นภาษาไทยล้วนตาม `linear-testcase-writer` หลังผู้ใช้ทัก
- [x] P1 exploratory (dev-x · HN 6932896 · V69111228659): ยาเฉพาะโรงพยาบาลค้นแล้วขึ้น tag "เฉพาะโรงพยาบาล" · เปลี่ยนเป็นเฉพาะโรงพยาบาลแล้วหมวดถูกล้าง + ไม่มีหมวดให้เลือก · หน้าการเงินเมนู พิมพ์ใบยานอกบัญชี ขึ้น "ไม่พบ Encounter ที่มียานอกบัญชีที่เข้าเกณฑ์" (ทั้งก่อนและหลังสั่งยา NED) · ห้องยา สร้างใบยา 500 · ภาพ `.playwright-mcp/CTXN-12441/01–07`
- [x] P1 คืนค่า med0000008 เป็น ED - ข (แก้ชั่วคราว 15:57 → คืน 16:37) · ตรวจ: เปิดหน้าแก้ไขซ้ำเห็น ED · ข · log `.playwright-mcp/CTXN-12441/revert.md`
- [x] P2 ร่างการ์ด bug ห้องยาสร้างใบยาไม่ได้ `test-cases/CTXN-12441-bug-draft-pharmacy-prescription.md` (ยังไม่สร้างใน Linear)
- [x] P1 สร้างใบยาด้วยบัญชีเภสัชกร phar-1 (ผู้ใช้เพิ่มใน .env): ใบยา 01009 สร้างได้ → 500 รอบก่อนเกิดจากใช้ Super_User · ยกเลิกร่าง bug · หน้าการเงิน (user1) เมนู พิมพ์ใบยานอกบัญชี ขึ้น E69111233782 ให้เลือกแล้ว · กดยืนยันส่งไป localhost:8081 ดูเนื้อหาเอกสารไม่ได้ · ภาพ 08–09
- [x] P1 สร้างการ์ดใน Linear ใต้ CTXN-12441 (ผู้ใช้ยืนยัน · ผู้สร้างเป็นบัญชี connector Pearsu ผู้ใช้รับได้ · assignee Neranchara Kaewsiri ทุกใบ): EXE CTXN-12780 · Scenario HPY 12781 / UHP 12782 / EDG 12783 · TC-001–007 = 12784–12790 · TC-008–009 = 12791–12792 · TC-010 = 12793 · ID ในเนื้อการ์ดครอบ backtick กัน Linear แปลงเป็นลิงก์ · ตรวจ: `list_issues` ตาม parent ทุกชั้น — สถานะ / assignee / priority ตรง
- [x] P2 TC-009 (สำรวจ): ผู้ป่วย mock ใหม่ HN 6932938 (สร้างช่องทาง ER — ช่องทางเวชระเบียนติดฟอร์มที่อยู่ช่องเดียว) · V69111228665 · med0000008 เป็นเฉพาะโรงพยาบาลชั่วคราว 17:24 → ใบยา 01010 (phar-1) → หน้าการเงิน "ไม่พบ Encounter ที่มียานอกบัญชีที่เข้าเกณฑ์" · คืนค่า master 17:28 ตรวจซ้ำแล้ว · ภาพ 10
- [x] P2 ดูเนื้อหาใบยานอกบัญชีจาก API: `POST /cortex-api/documents/generate` ตอบ PDF (template `ned_approval_certificate`) · Visit E69111233782 เอกสารมีแค่ GPO-L-ONE (NED) ไม่มียา ED · ตรวจด้วย pdf.js อ่านข้อความ · ไฟล์ `.playwright-mcp/CTXN-12441/ned-approval-certificate.pdf` · แก้ TC-007 / 010 ให้ตรวจผ่าน API · QA Module ของ TC-007 / 009 / 010 + Scenario EDG = Cashier (ผู้ใช้เลือก)
- [x] P1 รัน 10 TC ด้วย Playwright (`temp_scripts/ctxn12441/run.spec.ts` · 4 รอบ 18:20–18:58) + เทสคืนค่า master ผ่าน (med0000005 ED-ก · 0006 ED-ข · 0007 NED · 0008 ED-ข) · ผู้ป่วย mock HN 6932953–6932956 (V69111228680–83) · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-12/` (run1–4 + upload/)
- [x] P1 ลงผลใน Linear ครบ 10 ใบ (คลิป + ภาพ + PDF ใน TC-007 / 010): Passed = TC-005, 006, 007, 009, 010 · Failed = TC-001, 003, 004 (แถวยาในตะกร้าไม่มี tag แหล่งยา) · Blocked = TC-002, 008 (dev-x ไม่มีหมวด N1–N4 / หมวดที่ผูก NED — จดในผล TC อย่างเดียวตามผู้ใช้สั่ง) · ตรวจ: อ่านผลที่ save คืนมาทุกใบ + `get_issue` TC-009 ซ้ำ (ผล save คืนค่าเก่า แต่ของจริงลงแล้ว)
- [x] P2 แก้ `linear-put-many.sh` ให้เรียก `linear-put.sh` ผ่าน `bash` (ไฟล์ไม่มี execute bit → Permission denied)
- [x] P1 ร่างการ์ด bug "แถวยาในตะกร้าไม่แสดง tag แหล่งยา" ที่ `test-cases/CTXN-12441-bug-draft-cart-source-tag.md` (เสนอ sub-issue ของ COR-2190 · Severity / Priority Low · ใช้ assetUrl เดิมจาก TC) — รอผู้ใช้ review ก่อนสร้างใน Linear
- [x] P3 ปิด Visit ผู้ป่วย mock ที่หน้าการเงิน dev-x (ผู้ใช้สั่ง · บัญชี user1): HN 6932953 ปิดตรง (ปิดสิทธิ 1 รายการก่อน) · 6932954 / 6932955 / 6932956 ปิดครั้งแรกไม่ได้ (400 `ErrAccountHasUninvoicedItems`) → ผู้ใช้เลือกให้ออกใบแจ้งหนี้ก่อน → กด สร้างใบแจ้งหนี้ทั้งหมด (`POST /cortex-api/patient-invoices` 201) แล้วปิด · ไม่ได้รับชำระเงิน ยอดค้างชำระ 33.25 / 22.75 / 756.00 บาท · ตรวจ: ภาพหลังปิด สถานะ Visit = เสร็จสิ้น + ข้อความ "ปิด Visit เรียบร้อยแล้ว" (`temp_scripts/ctxn12441/results/close-*.png`)
- [ ] P3 ลบ `temp_scripts/ctxn12441/` หลังจบงาน (รอผู้ใช้ยืนยัน)

### รอบ 2 — TC เพิ่มจากการอ่านโค้ด PR (13 พ.ย. 2569)

ผู้ใช้ตกลง: เพิ่ม TC ทุกข้อที่เสนอ (10 ใบ · รายงานแยก 2 ใบ) · สร้างแล้วรัน + ลงผล · TC API = Required รันผ่าน API · ยาไม่ตรงเงื่อนไขให้แก้ med0000005–8 ชั่วคราวหรือสร้างยาใหม่ แล้วคืนค่า · หมวด N1–N4 สำรวจหน้าตั้งค่าหมวดก่อน แล้วถามก่อนเพิ่มจริง

- [x] P1 อ่าน commit COR-2207–2212 ใน 5 PR (ดึงแบบอ่านอย่างเดียวไว้ใน scratchpad) · พบตะกร้า OPD ไม่มี `MedicationNlemTag` · migration ไม่สร้าง N1–N4
- [x] P1 ร่าง TC-011–020 ที่ `test-cases/CTXN-12441-additional-tc-from-code.md`
- [x] P1 สร้าง 10 TC ใน Linear (ผู้ใช้สั่ง · บัญชี connector Pearsu · assignee Neranchara Kaewsiri · Not Run): TC-011 CTXN-12796 · 012 = 12797 · 013 = 12798 · 014 = 12799 · 015 = 12800 · 016 = 12801 · 017 = 12802 · 018 = 12803 · 019 = 12804 · 020 = 12805 · ตรวจ: ผลที่ save คืนมา parent / label / priority / สถานะ ตรงทุกใบ
- [ ] P1 TC-001 / 003 / 004: รันซ้ำเก็บภาพโหมด ขยาย แล้วเติมผล (คง Failed · โหมดย่อไม่มี tag) + แก้ร่าง bug เป็นเรื่องโหมดย่อ (ผู้ใช้เลือก)
- [x] P1 ผู้ใช้ตอบ: 017 สร้าง AN ได้ · 019 รายงาน NUH ควรมี ถ้าเป็น OPD ต้องเปิด Visit ในแผนกของ NUH
- [x] P1 สร้างผู้ป่วย mock 6 ราย HN 6932993–6932998 (ช่องทาง ER) · เปิด Visit OPD ให้ 6932993 (V69111328723 · E69111333861) + ใส่ med0000005 / med0000007 ลงตะกร้า (ยังไม่ส่งคำสั่ง)
- [x] P1 สำรวจ (ตรวจจากโค้ด + หน้าจอ): ตะกร้า OPD โหมดย่อ (ค่าตั้งต้น · `OpdOrderUnifiedTable`) ไม่มีคอลัมน์บัญชียา · เปิดสวิตช์ ขยาย แล้วมีคอลัมน์ "บัญชียา" แสดง "ED - ก" / "NED" ถูก → ผล Failed ของ TC-001 / 003 / 004 ตรวจแค่โหมดย่อ ต้องถามผู้ใช้ · ตัวกรองแหล่งยาขึ้นเมื่อเลือกประเภท ยา (ค่าเริ่มเลือกครบ 3) · หน้า ทะเบียนยา มีตัวกรอง Formulary source + ป้าย ED / NED · ภาพ `temp_scripts/ctxn12441/results/explore2–3/`
- [ ] P1 สำรวจ dev-x อ่านอย่างเดียว (ที่เหลือ): หน้าที่มีตัวกรองแหล่งยา (015) · วิธียกเลิกยาที่ส่งแล้ว (014) · ผู้ป่วย IPD (017) · เมนูรายงาน NUH + export drug catalog (019) · endpoint แก้ไขยา (020) · หน้าตั้งค่าหมวดยา (N1–N4)
- [x] P2 รันรอบ 2 (`temp_scripts/ctxn12441/run2.spec.ts` · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-13/`): R2 โหมดขยาย ED - ก / NED / ED ถูก โหมดย่อไม่มี tag · TC-011 ผ่าน (ยาไม่มีแหล่งยาไม่มี tag · ไม่มีช่องเหตุผล · ปุ่มพิมพ์กดไม่ได้) · TC-012 API `group-by-billing-category` ตอบ nlemSummary / nonNlemSummary = null ทั้งที่มียา ED + NED (หน้าจอไม่แสดงยอดแยก) · TC-013 NED ค่าตั้งต้น B · ED / เฉพาะ รพ. ไม่มีช่องเหตุผล · ขั้น 3 ล้างเหตุผลไม่ได้ (ไม่มีปุ่มล้าง) · TC-014 ผ่าน · TC-015 ผ่าน (ขั้น 5 เห็น 10 แถวแรก) · TC-016 ผ่าน · TC-020 ขั้น 1 400 ErrInvalidNLEM · ขั้น 3 ได้ 500 แทน 400 · คืนค่า master ผ่าน · ผู้ป่วย 6932994 (V69111328725) / 6932995 (V69111328727) / 6932996 (V69111328726) · ตรวจ: annotation + ภาพทุก Expected
- [x] P2 ร่าง bug TC-012 `test-cases/CTXN-12441-bug-draft-cashier-ed-ned-summary.md` (Medium · sub-issue COR-2190) · แก้ร่าง bug ตะกร้าเป็นเรื่องโหมดย่อ — รอผู้ใช้ review ทั้ง 2 ใบ
- [x] P2 TC-019 (CTXN-12804) รายงาน 118 + export drug catalog — รัน 13/11 ~11:25 (`temp_scripts/ctxn12441/tc019.spec.ts`) · รายงาน: สลับ med0000008 เป็นเฉพาะโรงพยาบาล แล้ว ED 722.75 → 700.00 · NED 33.25 → 56.00 (ผ่าน) · export ได้ 403 "insufficient permissions" (route ใช้สิทธิ์ `medicaiton:export` สะกดผิด · repo ให้ super-user แล้ว แต่ DEV-X ยัง 403) · ผู้ใช้เลือก Blocked + หมายเหตุ · ลงผลแล้ว (ภาพ PDF ก่อน / หลัง + คลิป · อ่านผลที่ save คืนมา สถานะ Blocked) · คืนค่า master แล้ว ตรวจ 0005 ED-ก · 0006 ED-ข · 0007 NED · 0008 ED-ข
- [x] P2 TC-018 (CTXN-12803) ใบเสร็จ — รัน 13/11 ~11:40–12:55 (`temp_scripts/ctxn12441/tc018*.spec.ts`) · ตั้ง 0008 เป็นเฉพาะโรงพยาบาล → สร้างใบแจ้งหนี้ INV691113000004 → รับชำระเงินสด 756.00 → ใบเสร็จ REP691113000004 · ใบเสร็จที่ส่งไปพิมพ์ (ESC/P) และหน้ารายละเอียดใบเสร็จมียาบรรทัดเดียว 756.00 ไม่แยก ED / NED · อ่าน `report_receipt` ตรงก็ไม่แยก (หมวด code 3 ถูก) · ผู้ใช้เลือก Failed + ร่าง bug → ลงผลแล้ว (ภาพ 4 + คลิป + JSON · อ่านผลที่ save คืนมา สถานะ Failed) · ร่าง bug ที่ `test-cases/CTXN-12441-bug-draft-receipt-ed-ned.md` · คืนค่า 0008 ED-ข แล้ว · ใบเสร็จยัง "ร่าง" เพราะเครื่องไม่มีโปรแกรมพิมพ์ (`localhost:8081`)
- [x] P2 TC-017 (CTXN-12802) IPD — สร้าง AN 6903059 ให้ HN 6932995 จาก Visit OPD (จัดการ Admission · หอทดสอบNUH · ไม่เลือกเตียง) แล้วรัน 13/11 ~13:40 (`temp_scripts/ctxn12441/tc017.spec.ts`) · ผลค้นหา tag ถูก 3 ตัว · แถวยาใน Physician Order One Day ไม่มี tag ทั้งโหมดย่อ / ขยาย (ไม่มีคอลัมน์ บัญชียา) · ผู้ใช้เลือก Failed + เพิ่มเป็น กรณีที่ 2 ในร่าง bug ตะกร้า (`test-cases/CTXN-12441-bug-draft-cart-source-tag.md`) · ลงผลแล้ว (ภาพ 6 + คลิป · อ่านผลที่ save คืนมา สถานะ Failed) · ลบแถวยาทดสอบออกแล้ว (เหลือ 0) · คืนค่า master แล้ว (รอบหนึ่ง dev-x timeout ตอนคืนค่า → รันคืนค่าแยกแล้วตรวจ 0005 ED-ก · 0006 ED-ข · 0007 NED · 0008 ED-ข)
- [ ] P3 รอผู้ใช้ review ร่าง bug 3 ใบ (ตะกร้า + IPD · แท็บ กลุ่ม การเงิน · ใบเสร็จ) ก่อนสร้างใน Linear
- [ ] P3 ถามผู้ใช้เรื่องปิด Visit / จำหน่าย AN ผู้ป่วย mock ที่ยังเปิด (6932993–6932996 · AN 6903059) และลบ `temp_scripts/ctxn12441/`
- [x] P2 ลงผลใน Linear (ผู้ใช้ตอบ 13/11: TC-012 Failed + ร่าง bug · TC-013 Passed + ข้อสังเกตขั้น 3 · TC-020 Passed + ข้อสังเกต 500 · ลงผลส่วนที่เสร็จก่อน แล้วทำ 017–019) — เสร็จแล้ว: TC-001 / 003 / 004 (เติมรอบ 2 คง Failed) · TC-011 Passed · TC-012 Failed (+ ไฟล์ response) · TC-013 Passed · TC-014 Passed · TC-015 / 016 / 020 Passed (ลงครบ 13/11 ~11:21 · ตรวจ: อ่านผลที่ save คืนมา สถานะ + ภาพ + คลิปครบ) · ไฟล์อัปโหลดอยู่ที่ `clips/CTXN-12441 dev-x 2026-11-13/up/`
- [ ] P3 รายงานผลหมวด N1–N4 แล้วถามก่อนเพิ่ม
- [x] P2 (17/11) เก็บภาพขั้นตั้งค่ายาใน Medication Master (ผู้ใช้ขอ — ภาพรอบ 13/11 ไม่เห็นช่อง แหล่งบัญชียา / TC-019 ไม่มีภาพ) · `temp_scripts/ctxn12441/master-shots.spec.ts` จอ 1920×1400: med0000008 ED / ข → เฉพาะโรงพยาบาล → บันทึก → ตรวจ → คืน ED / ข (ผ่าน · ตรวจหลังคืนค่า ED / ข) · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-13/MASTER/` · ภาพ 3 ภาพแนบใน CTXN-12802 / 12803 / 12804 พร้อมหมายเหตุว่าเป็นภาพถ่าย 17/11 ไม่ใช่ภาพจากรอบ 13/11 · ตรวจ: อ่านการ์ดกลับ ภาพขึ้นครบ สถานะไม่เปลี่ยน
- [x] P2 (17/11) จัดจอ TC-017 ให้เห็น UI ครบ (ผู้ใช้ขอ) · ตรวจภาพ 017–019 ที่แนบแล้ว: ภาพ 018 / 019 ครบ · ภาพ 017 ถูกตัดเพราะเพิ่มยาในแผง Physician Order ที่ลอยแคบ · สำรวจ (`explore-12.spec.ts` อ่านอย่างเดียว) พบปิดแผงลอย + แท็บ IPD Summary แล้วแผงในแท็บกว้างเต็มจอ (ช่องค้นหา 288 → 1621 px) · แก้ `tc017.spec.ts` + จอ 1920×1400 แล้วรันซ้ำ: ผลเหมือนเดิม (ผลค้นหา tag ถูก · แถวยาไม่มี tag ทั้ง 2 โหมด) · ลบแถวเหลือ 0 · คืนค่า 0008 แล้ว · CTXN-12802 เพิ่ม "รอบล่าสุด 17/11" (ภาพ 6 + คลิป) ไว้บน ย้ายผลเดิมไปใต้ "รอบก่อน" ไม่ลบ · สถานะคง Failed · เปลี่ยนภาพในร่าง bug ตะกร้าเป็นชุดใหม่ · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-13/TC-017-r2/`
- [x] P2 (17/11) แก้คลิปที่เห็น UI ไม่เต็ม (ผู้ใช้แจ้ง · เลือก "อัดเฉพาะส่วนที่ขาด") · ตรวจเฟรมคลิปที่แนบ: TC-017 (13/11) / 018 / 019 อัดที่จอ 1080 ช่วงแก้ทะเบียนยาไม่เห็นช่อง แหล่งบัญชียา · TC-017-r2 จอ 1400 แต่คลิป 1080 ภาพถูกย่อมีแถบเทา · แก้ `helpers/support/fixtures.ts` ให้ขนาดคลิป = ขนาดจอของเทส · รัน `master-shots.spec.ts` ใหม่ (0008 ED / ข → เฉพาะโรงพยาบาล → คืน ED / ข ผ่าน) ได้คลิป 1920×1400 · รัน `tc017.spec.ts` ใหม่ ผลเหมือนเดิม (tag ผลค้นหาถูก · แถวยาไม่มี tag · ลบแถวเหลือ 0 · คืนค่า 0008) ได้คลิป 1920×1400 · แนบ MASTER-v2.webm ใน CTXN-12802 / 12803 / 12804 · TC-017-r3.webm ใน CTXN-12802 (คลิป r2 เก็บไว้เป็นประวัติ) · คลิปเดิมของ 018 / 019 ไม่ลบ เขียนหมายเหตุไว้ · สถานะไม่เปลี่ยน · ร่าง bug ตะกร้าเปลี่ยนเป็นคลิป r3 · ตรวจ: เปิดเฟรมคลิปใหม่ + อ่านผล save_issue เห็น video embed ครบ · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-13/MASTER-v2/` `TC-017-r3/`
- [x] P2 (17/11) TC-012 comment: เขียนเหตุผลที่คง Failed + ข้อมูลที่ QA ไม่มี (ไม่มี version ก่อน COR-2190 / ภาพเดิม / ไม่รู้ build บน dev-x) · โพสต์ไปก่อนแล้วขึ้นชื่อบัญชี connector (Suchat) → ผู้ใช้ให้เป็นร่างแปะเอง จึงลบ comment ออก (ตรวจ: delete_comment success) · ร่างอยู่ `test-cases/CTXN-12441-TC-012-comment-draft.md`
- [x] P2 (17/11) ตรวจค่าตั้งต้นของ ISED (TC-019) + เทียบ API ↔ UI แบบอ่านอย่างเดียว · `temp_scripts/ctxn12441/api-ui.spec.ts` ดัก response ของ `/cortex-api/medications/{id}` (หน้าแก้ไขทะเบียนยา) และ graphql ผลค้นหายา (หน้าผู้ป่วยใน AN 6903059 ค้นอย่างเดียว) · ผล med0000005 ED/ก isED true · 0006 ED/ข true · 0007 NED/ว่าง false · 0008 ED/ข true — ช่อง แหล่งบัญชียา / ประเภทบัญชียา และ tag ผลค้นหา ตรงกับ API ทั้ง 4 ตัว · ISED ที่ควรได้ตาม mapISED: E* / E* / N / E* (ยังไม่ใช่ผล export จริง — export ยัง 403) · ข้อสังเกต: API รายการ `/medications?keyword=` ไม่ส่ง nlem · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-13/API-UI/` (ภาพ 8 + คลิป) · ยังไม่ได้ลง Linear
- [x] P2 (17/11) เทียบ API ↔ UI กรณีที่ขาด (ผู้ใช้อนุญาตแก้ master ชั่วคราว) · ลอง med0000006 แล้วบันทึกไม่ได้ เพราะส่วน คลังยา ของ 0006 ไม่ได้เปิดคลังให้สั่งได้ (มีอยู่ก่อน) — ตรวจแล้วไม่มีอะไรถูกบันทึก 0006 / 0008 ยัง ED / ข · ผู้ใช้เลือกใช้ med0000008 ทั้ง 2 กรณี · `api-ui-edge.spec.ts`: ED ไม่มีหมวด → API ED / isED true / nlem ว่าง · UI ED / ว่าง · tag ED · ISED ที่ควรได้ E · เฉพาะโรงพยาบาล → API HOSPITAL_ONLY / isED false · UI เฉพาะโรงพยาบาล / ว่าง · tag เฉพาะโรงพยาบาล · ISED ที่ควรได้ N · ตรงทั้งหมด · คืนค่า 0008 เป็น ED / ข แล้ว (ตรวจหลังคืนค่า) · ผู้ใช้แจ้งภาพผลค้นหาเห็นแผง Order ไม่เต็ม → เพิ่ม `fullWidthOrderPanel()` ใน lib.ts (ปิดแผงลอย + IPD Summary · ช่องค้นหา 1621 px) แล้วรัน `api-ui.spec.ts` และ `api-ui-edge.spec.ts` ใหม่ ผลเหมือนเดิม · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-13/API-UI/` + `API-UI-EDGE/` (ภาพ 8 + คลิป ต่อชุด) · ยังไม่ได้ลง Linear
- [x] P2 (17/11) เพิ่ม TC 021–027 ใน Linear ตามร่าง `test-cases/CTXN-12441-new-tc-draft.md` (ผู้ใช้ให้แยก TC API / UI · atomic · Label / Tag ตามที่เสนอ · DEV-X ไม่มีการตั้งค่าพิมพ์อัตโนมัติ) · ผู้สร้างเป็นบัญชี connector Suchat ตามที่ผู้ใช้ยอมรับ · assignee Neranchara · 021 CTXN-12882 + 022 CTXN-12883 = Passed พร้อมภาพ 12 + คลิป 2 (ตรวจเพิ่ม: response เต็มของ `/medications/{id}` / `/medications?keyword=` / graphql ผลค้นหา ไม่มี `isNLEM` / `outsideNlemType` — `legacy-keys.spec.ts`) · 023 CTXN-12884 + 024 CTXN-12885 = Not Run · 025 CTXN-12886 / 026 CTXN-12887 / 027 CTXN-12888 = Not Test · ตรวจ: อ่านผล save_issue เห็น video embed + linear-image + สถานะตรง · ไม่โพสต์ comment (ผู้ใช้สั่ง: ร่างให้แปะเอง)
- [x] P2 (17/11) รัน TC-023 (CTXN-12884) + TC-024 (CTXN-12885) บน DEV-X · `temp_scripts/ctxn12441/tc023.spec.ts` · ผู้ป่วย mock HN 6932997 **เปิด Visit OPD ใหม่** V69111728868 · E69111734056 · สั่ง 0005 / 0007 / 0008 (0008 ตั้งเฉพาะโรงพยาบาลชั่วคราว) ×1 → ส่งคำสั่ง → เช็คอิน · รอบแรกหน้าต่างเภสัชกรติดหน้า login (session หมด) → รัน setup ใหม่ แล้วรันต่อกับ Visit เดิม (`EN=`) · หน้าสร้างใบยา: tag ED - ก / NED / เฉพาะโรงพยาบาล ตรงทั้ง 3 ไม่มี Non-ED · กด สร้างใบยา → ใบยา 691117-01012 (ใบยารอจัด) · หน้ารายละเอียดใบยา tag ตรงทั้ง 3 · ทั้งคู่ Passed · 0008 คืนค่า ED / ข แล้ว (ตรวจหลังคืนค่า) · ลงผลพร้อมภาพ 6 + คลิป 2 (คลิปเภสัชกร 1920×1400) · อ่านการ์ดกลับแล้ว · ข้อมูลค้าง: Visit V69111728868 เปิดอยู่ + ใบยา 01012 รอจัด · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-13/TC-023/`
- [x] P2 (17/11) Retest TC ที่ Blocked (ผู้ใช้เลือก) · `blocked-check.spec.ts` อ่านอย่างเดียว · session Super_User หมดอายุ (setup ใช้ของเดิม) → ลบแล้ว login ใหม่ · ผล: reference-data ยังมีหมวด 12 รายการ ผูก ED 6 / ไม่ผูก 6 ไม่มี N1–N4 หรือหมวดผูก NED → TC-002 (CTXN-12785) / TC-008 (CTXN-12791) ยัง Blocked · export drug catalog ยัง 403 → TC-019 (CTXN-12804) ยัง Blocked · เพิ่มหัว "ตรวจซ้ำ 17/11" ใต้บรรทัดผลของทั้ง 3 ใบ สถานะคงเดิม · อ่านผล save_issue แล้ว · TC-025–027 ผู้ใช้สั่งข้าม (เหตุ config ไม่เปิด) คง Not Test
- [x] P2 (17/11) ภาพตารางยา OPD ถูกตัด (ผู้ใช้แจ้ง) · ตรวจภาพที่แนบทั้งหมดด้วย contact sheet: ภาพหน้าสั่งยา OPD ทุกใบแผง คำสั่งการรักษา กินครึ่งจอ (EMR ซ้าย) — TC-001/003/004/005/006/007/009/010/011/013/014/015 + R2 · ภาพทะเบียนยา / การเงิน / ห้องยา / รายงาน ครบ · วัดจริง: ตารางยากว้าง 1567 px เห็น 919 px คอลัมน์ จำนวน–ต้องชำระ ต้องเลื่อน · `cart-r3.spec.ts` ปิดแท็บ EMR + จอ 1400 กับ Visit HN 6932997 (ดูอย่างเดียว · 0008 ตั้ง ED ไม่มีหมวดชั่วคราว แล้วคืน ED / ข) · ผลเหมือนเดิม: โหมดย่อไม่มี tag (สคริปต์เดิมตรวจทั้งแถวใน DOM อยู่แล้ว) · โหมดขยาย ED - ก / NED / ED · ลงภาพ 3 + คลิป ใน CTXN-12784 / 12786 / 12787 (หัว "รอบล่าสุด 17/11") + CTXN-12789 (หัว "เพิ่ม 17/11") สถานะคงเดิม · แก้ข้อความรอบ 13/11 ใน TC-001 ที่บอกว่าตารางมีแค่ 3 คอลัมน์ · ภาพ TC อื่นที่แผงครึ่งจอแต่จุดตัดสินผลเห็นครบ ยังไม่ได้ถ่ายใหม่ · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-13/CART-R3/`
- [x] P1 (18/11) ถ่ายภาพใหม่แบบแผงเต็มจอ TC-005 / 007 / 009 / 010 / 011 / 013 / 014 / 015 แล้วแนบลง Linear (ผู้ใช้สั่ง "ถ่ายใหม่ แล้วเอารูปไปแปะใหม่" · เลือกถ่ายทุกใบ) · ผู้ป่วย mock ใหม่ลงทะเบียนที่เวชระเบียน HN 6933133–6933138 · แพทย์ Physician 4 Test
  - dev-x 18/11 เปลี่ยน: ปุ่ม ส่งคำสั่ง กดไม่ได้จนกว่าจะมี diagnosis ใน OPD Card · flow ที่ใช้ได้ (ผู้ใช้บอก + ตรวจจริง): แท็บ รอเช็คอิน กด เช็คอิน → แท็บ เช็คอิน ไอคอน คัดกรอง (TRI) กรอกฟอร์มครบแล้วบันทึก (201) → ปุ่ม พร้อมตรวจ ในแถวยัง disabled (tooltip ให้บันทึก BP/PR/RR/BT ทั้งที่บันทึกแล้ว) ผู้ใช้ให้เปลี่ยน สถานะ ที่หัว Visit แทน → เปิดจากแท็บ พร้อมตรวจ → EMR เพิ่มฟอร์ม TMH General OPD Note (ค้น "OPD Note") กรอกครบ + Diagnosis K30 แล้วบันทึก → ส่งคำสั่งได้ · spec `temp_scripts/ctxn12441/screen-ready.spec.ts` + `tmh-note.spec.ts` · บันทึก memory แล้ว
  - OPD Note เมนูขวาใช้ไม่ได้: สร้าง ไม่บันทึก ("t is not iterable" / "Unable to save Body Chart annotations" / contribution 500) และเพิ่มแถว Diagnosis แล้วค่าใน CC / PE / Body Chart หาย · ไม่มีช่องติด required · ยังไม่ได้เปิด bug (รอผู้ใช้)
  - ผลรัน: TC-005 / 007 / 009 / 010 / 011 / 014 ผ่าน · TC-013 ขั้น 3 ทำตาม Test Step ไม่ได้เหมือนรอบก่อน (ผู้ใช้ให้ใช้ภาพก่อนกด TC013-03) · TC-015 ขั้น 5 รันใหม่ ปิด "รวมรายการยาทดแทน" ค้น med000000 ได้ 9 แถวเห็นครบ ED / NED / เฉพาะโรงพยาบาล · PDF ใบยานอกบัญชี TC-007 / 010 ตรวจด้วย pdftxt ถูกต้อง (ภาพตารางเทียบไม่ขึ้นในภาพหลักฐาน จึงใช้ภาพ PDF แทน) · session เภสัชกรหมดกลางรอบ → refresh แล้วรันใหม่
  - ลง Linear CTXN-12788 / 12790 / 12792 / 12793 / 12796 / 12798 / 12799 / 12800: หัว "รอบล่าสุด 18/11/2569 — ถ่ายภาพใหม่แบบแผงเต็มจอ" + คลิป + ภาพ ผลเดิมย้ายไปใต้ "รอบก่อน" สถานะคง Passed ทุกใบ · ตรวจ: อ่านผล save_issue ทุกใบ เห็น video embed + linear-image ครบ
  - ข้อสังเกตที่เขียนในการ์ด: PDF ใบยานอกบัญชีบรรทัด โรคที่ได้รับการวินิจฉัย ว่าง แม้ Visit มี K30 (ต้องให้ dev ยืนยัน)
  - Medication Master: med0000008 คืนค่า ED - ข แล้ว (ตรวจหลังคืนค่า 15:59 · 0005 ED-ก · 0006 ED-ข · 0007 NED) · ข้อมูลค้างบน dev-x: Visit ของ 6933133–6933138 เปิดอยู่ + ใบยาที่เภสัชกรสร้าง · หลักฐาน `clips/CTXN-12441 dev-x 2026-11-18/r3/`
  - ปิด Visit หลังเทส (ผู้ใช้สั่ง "ถ้าไม่ได้ใช้ ปิด"): 6933133 / 34 / 37 / 38 ออกใบแจ้งหนี้แล้วปิด ค้างชำระ 33.25 / 22.75 / 756.00 / 103.25 · 6933136 ไม่มีค่าใช้จ่าย ปิดแล้ว · **6933135 ปิดผิด**: ไม่ได้ตรวจก่อนปิด Visit มีรายการที่ไม่ได้มาจากรอบเทสนี้ (ibuprofen 15:40 / 15:44 · Encounter E69111834096 มี lab + Acetaminophen 15:47–16:03 · รวม 1,791.00) ถูกออกใบแจ้งหนี้ไปด้วย → ผู้ใช้สั่ง Reopen Visit แล้ว (`POST accounts/171914/reopen` 202 · reload แล้ว Visit = เปิด / กำลังรักษา) · ค้าง: รายการยังเป็น สร้างใบแจ้งหนี้แล้ว · การตรวจของ E69111834079 เป็น เสร็จสิ้น ไม่กลับเป็น พร้อมตรวจ · ยังไม่ทราบเจ้าของรายการ

## Retest claim COR-4797 / 4798 / 4799 / 4810 บน stg tmh — 16 พ.ย. 2569

ผู้ใช้สั่ง: dev แจ้งว่าแก้แล้ว · retest ใหม่ทั้งหมดบน stg tmh · วางแผนก่อน เทสทีหลัง · แผนที่ `docs/explore/COR-4797-4810-retest-plan.md`

- [x] P1 อ่านการ์ด 4 ใบ + comment บน Linear: ทั้ง 4 ใบ Ready for test · มี PR แนบแค่ COR-4799 (cortex-ui#2833) · อีก 3 ใบเป็น Master Data มีแค่ comment ประเมินของ Nattapay ไม่มีของแก้แนบ · เช็คสถานะ PR ไม่ได้ (GitHub MCP ต่อไม่ติด · ไม่มี `gh`)
- [x] P1 เขียนแผน retest ทีละใบ (ขั้นตอน · Expected · เกณฑ์ Pass / Failed · ส่วนที่ต้องเขียนข้อมูล)
- [ ] P1 ผู้ใช้ตอบเรื่องที่ต้องตัดสินใจท้ายแผน (credential stg · สร้างข้อมูลได้ไหม · เกณฑ์ข้อบัตรทอง · สถานะ PR)
- [x] P1 retest COR-4799 (อ่านอย่างเดียว · 16/11 13:30) — **ยังไม่ผ่าน**: ไฟล์แอป `index-DofNtkE4.js` (build ใหม่กว่า 6 พ.ย.) ยังมีโค้ดเดิม `claimPlatformSubType = {is: null}` · AIPN ตอนนี้เรียก `ipd-claim-list` ทุกแท็บไม่มีเงื่อนไข subtype · CSOP แท็บ รอข้อมูล / พร้อมส่ง (`claim-with-details`) ไม่มีเงื่อนไข · แท็บ ส่งแล้ว ส่ง `claimPlatformSubTypeIsNull=true` ถูก · stg ไม่มี claim ที่มี subtype (OPD 23 · IPD 4 เป็น null ทั้งหมด) ตรวจซ้ำบนจอไม่ได้ · หลักฐาน `clips/COR-4799 stg 2026-11-16/` (ภาพ 8 + คลิป) · ตรวจ: เปิดภาพ 04 / 06 ดูกรอบแดงและ request
- [x] P1 retest COR-4798 (อ่านอย่างเดียว · 16/11 13:34) — **ผ่าน**: ฟอร์มสิทธิ 02 = SSOP / AIPN · 07 = CSOP / CIPN · 09 = HD · dropdown สิทธิ SSOP มี 02/03/04 · CSOP มี 07/175/263 · HD มี 09 · CIPN มี 07 · FDH OPD / IPD มี 113 (ข้อบัตรทองยังไม่ทราบ Expected) · ไม่มี request เขียนข้อมูล · หลักฐาน `clips/COR-4798 stg 2026-11-16/` (ภาพ 9 + คลิป) · ตรวจ: เปิดภาพ 02 / 09
- [x] P2 เช็คล่วงหน้า 4797 / 4810 (อ่านอย่างเดียว ไม่อัดคลิป): dropdown Subtype มี 9 รายการแล้ว · claim เดิมของ V6911040123 (id 18) เป็น E_CLAIM สถานะ ส่งแล้ว ตั้งแต่ 11/11 → Re-EClaim ของเดิมน่าจะไม่ได้ · MED005 มีแผน UC OPD / IPD แล้ว (แก้ 09/11 17:43)
- [x] P1 ผู้ใช้ตอบ (16/11): 4799 ลง Failed + บอกว่าตัวแก้ยังไม่ขึ้น · 4797 เปิด Visit ใหม่ 1 Visit · 4810 ทำจนปิด Visit → ใช้ Visit เดียวกันทั้ง 2 ใบ เพราะเคสเดิมของทั้งคู่คือ MED005 + AML102E + O049
- [x] P2 retest COR-4810 (16/11 13:44–13:50) — **ผ่าน**: HN 100098/69 · Visit ใหม่ V6911160199 (E6911160314) Walk-in MED · สิทธิ 01 + 05 · MED005 ราคาตั้งต้น 100 ติ๊กบัตรทอง → เครดิต 100.00 (รอบก่อน 0.00) · AML102E 10 เม็ด เครดิต 10.00 · ปิด Visit ได้เลย (ต้องชำระ 0.00) → claim id 35 E_CLAIM เครดิต 110.00 ขึ้นหน้ารายการรอรหัสโรค OPD · ภาพ P01–P06 + คลิป `COR-4797-4810-1-main-visit-cashier-list.webm` ใน `clips/COR-4797-4810 stg 2026-11-16/` · ตรวจ: เปิดภาพ P02 + API claim-with-details
- [ ] P2 retest COR-4797 — **ค้างครึ่งทาง**: dropdown Subtype มี 9 รายการแล้ว (ภาพ S01 ผ่าน) · ลงรหัส O049 ให้ V6911160199 แล้ว (READY · ภาพ P07) · claim 35 ไป E-Claim OPD พร้อมส่ง แต่ Subtype "-" และ API `claimSubTypes = []` (ภาพ R01) · แผง E-Claim ของ claim 35 ขึ้น "ไม่พบข้อมูล" ไม่มีปุ่ม Re-EClaim (ลองเปิด 3 ครั้ง · claim 18 เดิมเปิดได้ครบ 15 แฟ้ม · ภาพ R02) → ยังตรวจ ADP TYPE ไม่ได้ · รอผู้ใช้ตัดสินใจ
- [x] P1 ผู้ใช้ทักว่า data test ไม่เหมือนของเดิม (4810 ใส่ MED005 + AML102E รวมกัน · 4798 ดูแค่ setting) → ผู้ใช้สั่งเริ่ม retest รอบ 2 · CIPN ใช้ AN 44/69 · 45/69 ที่มีอยู่ (ไม่เปิด Admit)
- [x] P1 รอบ 2 COR-4810 (14:04) — **ผ่านจริง**: HN 100098/69 · V6911160201 · MED005 ตัวเดียว ติ๊กบัตรทอง เครดิต 100.00 → ปิด Visit → claim id 36 E_CLAIM เครดิต 100.00 · ข้อสังเกต: ฟอร์ม Visit มีแถว "ข้อมูลนัดหมาย" ติดมาเอง Visit นี้จึงมี 2 Encounter (E6911160316 / 317) · หลักฐาน `clips/retest2 stg 2026-11-16/4810/`
- [x] P1 รอบ 2 COR-4798 สิทธิ 02 (14:08) — **ผ่าน**: HN 100094/69 · V6911160202 · MED005 เครดิต 100.00 → ปิด Visit → claim id 37 **SSOP** ขึ้นหน้า SSOP แท็บ รอข้อมูล · หลักฐาน `clips/retest2 stg 2026-11-16/4798-02/`
- [x] P1 รอบ 2 COR-4798 สิทธิ 07 / 09 — **ผ่าน**: ปิด Visit ครั้งแรกไม่ได้ 400 `ErrCoverageApprovalCodeRequired` (สิทธิ 07 / 09 validation `ofc`) → ผู้ใช้ให้ใส่ค่าสมมติ ("เป็น mockup data") → ขอ Approval Code → กรอกเอง Terminal ID QA000001 · Trace 000001 / 000002 · Approval Code QA0000001 (07) / QA0000002 (09 · รหัสแรกได้ 409 รหัสซ้ำ) → ปิด Visit มียอดค้าง 50 (เหมือนรอบ 3 พ.ย.) · สิทธิ 07: HN 100095/69 · V6911160203 → claim id 38 **CSOP** · สิทธิ 09: HN 100094/69 · V6911160204 (มี 2 Encounter เพราะแถวนัดหมายติดมา) → claim id 39 **HD** · CIPN ใช้ AN 44/69 · 45/69 ที่มีอยู่ (ภาพ 09 ของรอบแรก) · ภาพหลังปิด Visit ของ 07 ถ่ายซ้ำ เพราะภาพแรกถ่ายตอนปุ่มยังโหลด · หลักฐาน `clips/retest2 stg 2026-11-16/4798-07/` · `4798-09/`
- [x] P2 COR-4797 — ผู้ใช้เลือก **Failed + แยก bug ใหม่**: แผง E-Claim ของ claim ใหม่วันนี้ว่างทั้ง 35 และ 36 (ไม่มีปุ่ม Re-EClaim) · claim 18 เดิมเปิดได้ · ไม่ได้ลงรหัส O049 ให้ V6911160201
- [x] P1 ลงผล COR-4810 บน Linear (16/11 14:31 · บัญชี connector Suchat — ผู้ใช้อนุญาต): comment Pass + คลิป + ภาพ 4 · สถานะ → Done (ทีมไม่มีสถานะ PASS) · ตรวจ: ผลที่ save คืนมามีไฟล์แนบครบ 5 · สถานะ Done
- [x] P1 ลงผล COR-4798 บน Linear (16/11 15:25 · บัญชี Suchat): comment **Pass** แบบอ่านง่าย (สรุปสั้น · ตารางเทียบรอบก่อน / วันนี้ 8 จุด · ตารางข้อมูลทดสอบ · ข้อสังเกต Approval Code / บัตรทอง / 2 Encounter) + คลิป 4 + ภาพ 15 · สถานะ → Done · ตรวจ: ผลที่ save คืนมามีไฟล์แนบครบ 19 · สถานะ Done
- [x] P1 COR-4797 หาต้นเหตุ (ผู้ใช้ให้ลองก่อนถาม dev · 16/11 ~15:00): `getEClaimByClaimId` ของ claim 35 / 36 = null (claim 18 มี snapshot 14) · เรียก mutation `RegenerateEClaimByClaimId` (งานเดียวกับปุ่ม Re-EClaim) ให้ claim 35 และ 36 → error เดียวกัน `prepare claim rule regeneration: active claim rule 72 action 77: unsupported claim rule operation` → rule / action ถูก seed แล้ว แต่ action 77 ใช้ operation ที่ระบบไม่รองรับ ทำให้สร้างข้อมูล E-Claim ไม่ได้ทุก claim (ไม่ใช่แค่เคสแท้ง) · Subtype ABORTION จึงไม่เกิด · หลักฐาน `clips/retest2 stg 2026-11-16/4797/` (ภาพ 4 + คลิป)
- [x] P1 ลงผล COR-4797 บน Linear (16/11 14:56 · บัญชี Suchat): comment **Failed** + คลิป + ภาพ 6 + response API เต็ม + "ข้อมูลที่ต้องให้ dev เช็คต่อ" 4 ข้อ (rule 72 / action 77 คืออะไร · operation ที่ seed · แก้แล้ว Re-EClaim claim 35 · ผลกระทบ claim E-Claim ใหม่ทุกใบ) · ไม่เปลี่ยนสถานะ (ทีมไม่มีสถานะ Failed · รอผู้ใช้เลือก) · ตรวจ: ผลที่ save คืนมามีไฟล์แนบครบ 7
- [x] P1 COR-4797 ตรวจ dropdown Subtype ครบทุกหน้า (16/11 15:02 · อ่านอย่างเดียว · ผู้ใช้ทักว่าตรวจไปหน้าเดียว): หน้า OPD 10 หน้ามี dropdown ทุกหน้า และมี "ยุติตั้งครรภ์" ทุกหน้า (รายการรอรหัสโรค OPD · E-Claim OPD · FDH OPD · CSOP · SSOP · ประกันสังคม 72 ชม. OPD · ประกันสังคม นอกเครือข่าย · Fax Claim OPD · DMIS CAPD · HD) · หน้า IPD 8 หน้าไม่มี dropdown Subtype · ข้อสังเกต: dropdown แสดง 3 รายการที่ master เป็น active = false (คัดกรอง/ยืนยันมะเร็งปากมดลูก · บริการรากฟันเทียม · ค่าจัดส่งยาไปบ้าน) · หลักฐาน `clips/retest2 stg 2026-11-16/4797-subtype/` (ภาพ 18 + คลิป) · ตรวจ: เปิดภาพ 02 E-Claim OPD
- [x] P1 COR-4797 investigate ต้นเหตุ (16/11 ~15:10 · อ่านอย่างเดียว): GraphQL introspection ไม่มี query ของ claim rule · REST `generated-emr-api` ไม่มีตาราง rule (404 ทุกตัวที่ลอง) → อ่าน rule 72 / action 77 ตรงไม่ได้ · ไล่ timeline claim E_CLAIM ทั้งหมดบน stg: claim 1 / 2 / 5 / 11 / 15 / 18 (19 ต.ค. – 3 พ.ย.) มีข้อมูล E-Claim ครบ · master `claim_sub_type` แก้ 5 พ.ย. 04:23 UTC · claim E_CLAIM ใบแรกหลังจากนั้นคือ claim 30 (V6911110174 · 11 พ.ย. · ไม่ใช่ของ QA) ไม่มีข้อมูล E-Claim เช่นเดียวกับ 35 / 36 · claim ช่องทางอื่น (CSOP / SSOP / HD / CIPN / AIPN) ยังเกิดปกติ → สอดคล้องกับเงื่อนไข rule ABORTION-OPD ที่จำกัดช่องทาง E_CLAIM / FDH (สันนิษฐาน ยังไม่ยืนยัน)
- [x] P1 อัปเดต comment ผล COR-4797 เป็นฉบับอ่านง่าย (16/11 15:17 · แก้ comment เดิม ไม่สร้างใหม่ · ผู้ใช้ขอไม่ใส่เรื่องช่วงเวลาหลัง seed): สรุปสั้น · ตารางเทียบรอบก่อน (3–4 พ.ย.) กับวันนี้ · ปัญหาที่เจอ 3 ข้อ · สาเหตุ (error rule 72 / action 77 แปลเป็นภาษาง่าย) · ฝาก dev ตรวจ 3 ข้อ · ภาพ 7 (เพิ่มภาพ dropdown หน้า E-Claim OPD) · ตรวจ: ผลที่ save คืนมามีไฟล์แนบครบ 8
- [x] P1 COR-4799 อ่าน repo cortex-ui (ผู้ใช้สั่ง 16/11 · git blobless ใน scratchpad · อ่านอย่างเดียว): PR #2833 squash merge เข้า `main` 11/11 13:07 (commit `45298aa`) · แก้ `ClaimList.tsx` บรรทัด 981 `{ is: null }` → `{ is: 'null' }` + test 2 ไฟล์ · ยังไม่อยู่ใน `release/v2.10` · อยู่ใน tag rc 2611121119 / 2611141346 / 2611161359 · stg TMH ใช้ `index-DofNtkE4.js` Last-Modified 10/11 12:03 → build ก่อน merge ตัวแก้ยังไม่ขึ้น stg · ไม่มี comment ใหม่ในการ์ด
- [x] P1 COR-4799 อ่านโค้ด `main` (ผู้ใช้สั่ง · อ่านอย่างเดียว): `AipnListContainer` / `CsopListContainer` ส่ง `claimPlatformSubTypeCode={null}` · `ClaimList.tsx` บรรทัด 989–991 สร้าง `filter.claimPlatformSubType = { is: 'null' }` ใน `listClaimFilter` ตัวเดียว ใช้ทั้ง `claim-with-details` (OPD) และ `ipd-claim-list` (IPD · เลือกตาม isIpd บรรทัด 913) ทุกแท็บ + ตัวนับแท็บ (`otherStatusCountFilter`) · `sanitizeGeneratedEmrFilter` ตัดแค่ `insurancePlanId` ไม่ตัด subtype → บนโค้ด `main` ทุกแท็บของ AIPN / CSOP จะส่งเงื่อนไขกรอง · ยังไม่ได้พิสูจน์บน stg
- [x] ~~P2 ร่างการ์ด bug ใหม่ "แผง E-Claim ของ claim ใหม่ไม่พบข้อมูล" ให้ผู้ใช้ review~~ → ไม่ต้องแยกแล้ว ต้นเหตุเดียวกับ error rule 72 / action 77 ซึ่งลงไว้ใน COR-4797
- [ ] P3 ข้อมูลที่สร้างบน stg วันนี้: V6911160199 / 0201 (HN 100098/69) · 0202 / 0204 (HN 100094/69) · 0203 (HN 100095/69) ปิด Visit แล้วทั้งหมด · claim 35–39 · มียอดค้างชำระ 50 ใน 0203 / 0204
- [ ] P2 ร่างผลทั้ง 4 ใบ ให้ผู้ใช้ review ก่อนลง Linear
