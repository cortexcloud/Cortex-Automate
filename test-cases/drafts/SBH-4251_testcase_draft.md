# Draft Test Structure — SBH-4251

> สถานะ: **สร้างใน Linear แล้ว 18 พ.ย. 2026** (ผู้ใช้ "สร้างได้") — EXE SBH-4289 · TS-HPY SBH-4290 · TS-EDG SBH-4291 · TC-001–008 = SBH-4292–4299 · connector บัญชี Nawin (Win) (ผู้ใช้เลือก "สร้างเลย assign ผม") · assign Suchat
> - เขียนใหม่แทน EXE 6 ของ `SBH-4246_testcase_draft.md` (TC-001–004 เดิม) — การ์ดแก้ AC 18 พ.ย. 2026 13:45: ข้อ 2.1 เดิม (เลือก Trauma Fast Track → default Trauma) ถูกขีดฆ่า เปลี่ยนเป็นข้อ 2.2 / 2.3 (เลือกประเภทก่อน แล้ว Fast Track ตาม)
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 8 = 11 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label VERSION 2.10.0 ของการ์ดแม่ SBH-4246 — การ์ดนี้ไม่มี label) · Env Dev-X / SBH Prod
> - Label: ใช้ของการ์ดแม่ (🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈) + Suchart ( Jame ) 🥷 · QA Module : ER · QA Sub-module / Feature : ER Physician Note (ตามที่ยืนยันไว้ในร่าง SBH-4246 — **TC ส่วนใหญ่อยู่ที่ฟอร์มคัดกรอง ถ้าจะเปลี่ยนเป็น Triage Form ให้แจ้ง**)
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat (ใส่ ID ตรง ๆ) · Project: [SBH] ER
> - ยังไม่ได้สำรวจหน้าจอ Dev-X — การ์ดสถานะ Todo (ยังไม่ขึ้น Dev-X) · ชื่อตัวเลือกใน TC อิงหน้าจอปัจจุบัน: Suspect Fast Track Type = Not Suspect Fast Track / Stroke Fast Track / STEMI / ACS Fast Track / Sepsis Fast Track / Trauma Fast Track · ประเภทฉุกเฉิน = Trauma / Non-Trauma (ตั้งต้น Non-Trauma + Not Suspect Fast Track)

Requirement: SBH-4251 — [ER][ Overview ] ปรับ Fast track
URL: https://linear.app/cortexcloud/issue/SBH-4251
Parent: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2 (AC ข้อ 5 "trauma มีแค่ fast track กับ อะไรซักอย่าง · สลับปุ่ม trauma กับ fast track")
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Todo
Labels: ไม่มี · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD) · คอมเมนต์: ไม่มี · Relations: ไม่มี · Sub-issue: ไม่มี

AC
1. ปรับ Trauma / Non-Trauma มาไว้ก่อน ด้านหน้าก่อน Fast track
2. Fast track
   1. ~~ถ้าเลือก Trauma Fast track → ให้ default Trauma~~
   2. ถ้าเลือก Trauma ให้ default Trauma Fast track และไม่แสดง fast track อื่นๆ
   3. ถ้าเลือก non trauma → ให้ไม่แสดง Trauma Fast track และ default ย้อนกลับไป Not fast track

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type ในฟอร์มคัดกรอง ER | ตัวเลือก Trauma / Non-Trauma อยู่ด้านหน้า (ก่อน) Suspect Fast Track Type |
| 002 | HPY | ตรวจสอบตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type ใน ER Physician Note | ส่วนการจำแนกผู้ป่วย ตัวเลือก Trauma / Non-Trauma อยู่ด้านหน้า (ก่อน) Suspect Fast Track Type |
| 003 | HPY | ตรวจสอบเลือกประเภท Trauma แล้ว Suspect Fast Track Type ตั้งค่าเป็น Trauma Fast Track อัตโนมัติ | Suspect Fast Track Type เปลี่ยนเป็น "Trauma Fast Track" ทันทีโดยไม่ต้องเลือกเอง |
| 004 | HPY | ตรวจสอบเลือกประเภท Trauma แล้วรายการ Suspect Fast Track Type ไม่แสดง Fast Track อื่น | รายการมี Trauma Fast Track · ไม่มี Stroke / STEMI / ACS / Sepsis Fast Track |
| 005 | HPY | ตรวจสอบประเภท Non-Trauma แล้วรายการ Suspect Fast Track Type ไม่แสดง Trauma Fast Track | ไม่มี Trauma Fast Track ในรายการ · มี Not Suspect / Stroke / STEMI / ACS / Sepsis Fast Track ให้เลือก |
| 006 | HPY | ตรวจสอบเปลี่ยนประเภทจาก Trauma เป็น Non-Trauma แล้ว Suspect Fast Track Type กลับเป็น Not Suspect Fast Track | Suspect Fast Track Type เปลี่ยนจาก Trauma Fast Track กลับเป็น "Not Suspect Fast Track" ทันที |
| 007 | HPY | บันทึกคัดกรอง ER ประเภท Trauma แล้วค่าที่บันทึกเป็น Trauma และ Trauma Fast Track | บันทึกคัดกรองสำเร็จ · ข้อมูลคัดกรองแสดง Trauma + Trauma Fast Track · ER Physician Note แสดงค่าเดียวกัน |
| 008 | EDG | ตรวจสอบเลือก Stroke Fast Track ไว้แล้วเปลี่ยนประเภทเป็น Trauma แล้ว Fast Track เปลี่ยนเป็น Trauma Fast Track | Suspect Fast Track Type เปลี่ยนจาก Stroke Fast Track เป็น "Trauma Fast Track" · ไม่เหลือ Stroke Fast Track ค้าง |

## AC → TC

| AC | TC |
|---|---|
| 1 | 001 · 002 |
| ~~2.1~~ | — (ขีดฆ่า) |
| 2.2 | 003 · 004 · 007 · 008 |
| 2.3 | 005 · 006 |

ข้อที่คิดไว้แต่ไม่ใส่ (นอก AC / ไม่ทดสอบจริง): กดบันทึกโดยส่งประเภท Trauma คู่กับ Fast Track อื่นผ่าน API · เปิดผู้ป่วยเดียวกัน 2 แท็บแล้วเปลี่ยนประเภทคนละค่า

## Requirement gap (ถาม BA ก่อนรัน)

**expected behavior**
- AC 1 ต้องสลับทั้งฟอร์มคัดกรอง ER และส่วนการจำแนกผู้ป่วยของ ER Physician Note ไหม (ชื่อการ์ดเป็น [Overview] — หน้า Overview มีทั้ง 2 ที่) — TC-002 ตั้งไว้ตามที่คิดว่าต้องสลับทั้งคู่
- AC 2.2 "ไม่แสดง fast track อื่นๆ" รวม "Not Suspect Fast Track" ด้วยไหม — ถ้าไม่แสดง แปลว่าผู้ป่วย Trauma ต้องเป็น Trauma Fast Track ทุกราย (ขัดกับการ์ดแม่ข้อ 5 "trauma มีแค่ fast track กับ อะไรซักอย่าง" ที่ฟังเหมือนมี 2 ตัวเลือก) — TC-004 ตรวจเฉพาะ Stroke / STEMI / ACS / Sepsis
- ช่อง Fast Track ใน ER Physician Note แพทย์เปลี่ยนประเภท / Fast Track เองได้ไหม และต้องทำงานแบบ AC 2.2 / 2.3 เหมือนฟอร์มคัดกรองไหม
- คัดกรองซ้ำ (ปุ่ม คัดกรองซ้ำ) ตั้งต้นประเภทเป็นค่ารอบก่อนหรือ Non-Trauma — ถ้ารอบก่อนเป็น Trauma แล้วฟอร์มใหม่ตั้งต้น Non-Trauma + Not Suspect ถือว่าถูกไหม
- เลือก Trauma แล้ว checkbox "คัดกรองพิเศษ" (ถูกสัตว์กัด / งูกัด) ยังแสดงเหมือนเดิมไหม

**validation**
- ผู้ป่วย Trauma Fast Track เคยบันทึกไม่ได้ 422 ถ้าสัญญาณชีพไม่ครบ (dev-x ต้น พ.ย.) — เมื่อเลือก Trauma แล้วได้ Trauma Fast Track อัตโนมัติ ผู้ป่วย Trauma ทุกรายต้องกรอกสัญญาณชีพครบชุดไหม

**error handling** — ไม่มีในการ์ด

**permission / role** — ไม่มีในการ์ด (ใช้ user พยาบาล ER กับฟอร์มคัดกรอง · user แพทย์ ER กับ ER Physician Note)

**edge cases**
- ผู้ป่วยที่คัดกรองไว้ก่อน deploy เป็น Non-Trauma + Trauma Fast Track (ทำได้ตามกฎเก่า) แสดงผล / แก้ไขอย่างไร

## ข้อมูลตั้งต้นที่ต้องเตรียม

- dev-x ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น · SBH Prod ใช้ผู้ป่วยทดสอบตามที่ผู้ใช้สั่ง
- **ผู้ป่วย ER A** ลงทะเบียนแล้ว ยังไม่คัดกรอง — TC-001 / 003 / 004 / 005 / 006 / 007 (ใช้รายเดียวต่อกันได้ บันทึกที่ TC-007)
- **ผู้ป่วย ER B** ลงทะเบียนแล้ว ยังไม่คัดกรอง — TC-008
- **ผู้ป่วย ER C** คัดกรองแล้ว — TC-002 (ใช้ผู้ป่วย A หลัง TC-007 แทนได้)
- user พยาบาล ER — TC-001 / 003–008 · user แพทย์ ER — TC-002 / 007 (ขั้นดู ER Physician Note)

---

# EXE — SBH-4251

## EXE - CT - 2.10.0  (parent: SBH-4251)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : ER Physician Note, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — หน้า Overview ส่วนการจำแนกผู้ป่วย (ฟอร์มคัดกรอง ER / ER Physician Note)
- Requirement ที่อ้างอิง: SBH-4251 — [ER][ Overview ] ปรับ Fast track
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ลำดับตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type
- เลือก Trauma แล้ว Fast Track ตั้งเป็น Trauma Fast Track และไม่แสดง Fast Track อื่น
- เลือก Non-Trauma แล้วไม่แสดง Trauma Fast Track และ Fast Track กลับเป็น Not Suspect Fast Track
- ค่าที่ตั้งให้อัตโนมัติถูกบันทึกจริง

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- การ์ดแม่ข้อ 5 "สลับปุ่ม trauma กับ fast track"
```

## TS-SBH-4251-HPY - เลือกประเภท Trauma / Non-Trauma ก่อน แล้ว Suspect Fast Track Type ปรับตามประเภท

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4251-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — หน้า Overview ส่วนการจำแนกผู้ป่วย
- Requirement ที่อ้างอิง: SBH-4251 — [ER][ Overview ] ปรับ Fast track

วัตถุประสงค์
- ยืนยันว่าผู้ใช้เลือกประเภท Trauma / Non-Trauma ก่อน แล้วรายการและค่าของ Suspect Fast Track Type เปลี่ยนตามประเภทที่เลือก และบันทึกได้ถูกต้อง

ขอบเขต Requirement
- AC ข้อ 1
- AC ข้อ 2.2
- AC ข้อ 2.3

ความเสี่ยง
- ผู้ป่วย Trauma ถูกบันทึกเป็น Fast Track อื่น หรือผู้ป่วย Non-Trauma ถูกบันทึกเป็น Trauma Fast Track → บอร์ดเรียงคิว / แจ้งแพทย์ผิดประเภท
- ค่าที่ตั้งให้อัตโนมัติแสดงบนจอแต่ไม่ถูกบันทึกจริง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER — TC-001 / 003–007 · user แพทย์ ER — TC-002 / ขั้นดู ER Physician Note ของ TC-007
- ผู้ป่วย ER A (ยังไม่คัดกรอง) ใช้ต่อกัน TC-001 → 003 → 004 → 006 → 005 → 007
```

### TC-SBH-4251-001 - ตรวจสอบตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type ในฟอร์มคัดกรอง ER

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ที่ฟอร์มคัดกรอง ER ดูตำแหน่งตัวเลือกประเภทฉุกเฉิน (Trauma / Non-Trauma) กับ Suspect Fast Track Type

## Expected Result
ตัวเลือกประเภทฉุกเฉิน Trauma / Non-Trauma อยู่ด้านหน้า (ก่อน) Suspect Fast Track Type

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 · การ์ดแม่ข้อ 5
```

### TC-SBH-4251-002 - ตรวจสอบตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type ใน ER Physician Note

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER C (คัดกรองแล้ว)
2. ที่แผง ER Physician Note ดูส่วนการจำแนกผู้ป่วย

## Expected Result
ตัวเลือกประเภทฉุกเฉิน Trauma / Non-Trauma อยู่ด้านหน้า (ก่อน) Suspect Fast Track Type

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 · ต้องสลับใน ER Physician Note ด้วยไหม รอ BA ยืนยัน (Requirement gap)
```

### TC-SBH-4251-003 - ตรวจสอบเลือกประเภท Trauma แล้ว Suspect Fast Track Type ตั้งค่าเป็น Trauma Fast Track อัตโนมัติ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ที่ฟอร์มคัดกรอง ER ดูค่าตั้งต้น (ประเภท Non-Trauma · Suspect Fast Track Type = Not Suspect Fast Track)
3. เลือกประเภทฉุกเฉิน "Trauma"
4. ดูค่าใน Suspect Fast Track Type

## Expected Result
Suspect Fast Track Type เปลี่ยนเป็น "Trauma Fast Track" ทันทีโดยไม่ต้องเลือกเอง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2.2
```

### TC-SBH-4251-004 - ตรวจสอบเลือกประเภท Trauma แล้วรายการ Suspect Fast Track Type ไม่แสดง Fast Track อื่น

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-004
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-003 (ประเภทฉุกเฉิน = Trauma)
2. กดเปิดรายการ Suspect Fast Track Type > ดูตัวเลือกทั้งหมด

## Expected Result
รายการมี "Trauma Fast Track" · ไม่มี Stroke Fast Track / STEMI / ACS Fast Track / Sepsis Fast Track

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2.2 · "Not Suspect Fast Track" ต้องหายด้วยไหม รอ BA ยืนยัน (Requirement gap) — TC นี้ไม่ตัดสินผลจากตัวเลือกนี้
```

### TC-SBH-4251-005 - ตรวจสอบประเภท Non-Trauma แล้วรายการ Suspect Fast Track Type ไม่แสดง Trauma Fast Track

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-005
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-006 (ประเภทฉุกเฉิน = Non-Trauma)
2. กดเปิดรายการ Suspect Fast Track Type > ดูตัวเลือกทั้งหมด

## Expected Result
ไม่มี "Trauma Fast Track" ในรายการ · มี Not Suspect Fast Track / Stroke Fast Track / STEMI / ACS Fast Track / Sepsis Fast Track ให้เลือก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2.3 · รันหลัง TC-006 (เปลี่ยนจาก Trauma กลับมาแล้ว) เพื่อให้รู้ว่ารายการถูกกรองจริง ไม่ใช่ค่าตั้งต้นของฟอร์ม
```

### TC-SBH-4251-006 - ตรวจสอบเปลี่ยนประเภทจาก Trauma เป็น Non-Trauma แล้ว Suspect Fast Track Type กลับเป็น Not Suspect Fast Track

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-006
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-004 (ประเภทฉุกเฉิน = Trauma · Suspect Fast Track Type = Trauma Fast Track)
2. เลือกประเภทฉุกเฉิน "Non-Trauma"
3. ดูค่าใน Suspect Fast Track Type

## Expected Result
Suspect Fast Track Type เปลี่ยนจาก Trauma Fast Track กลับเป็น "Not Suspect Fast Track" ทันที

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2.3
```

### TC-SBH-4251-007 - บันทึกคัดกรอง ER ประเภท Trauma แล้วค่าที่บันทึกเป็น Trauma และ Trauma Fast Track

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-007
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-005 เลือกประเภทฉุกเฉิน "Trauma" (Suspect Fast Track Type เป็น Trauma Fast Track ให้เอง)
2. กรอกช่องบังคับของฟอร์มคัดกรองให้ครบ (สัญญาณชีพครบชุด · Triage level) > กด บันทึก
3. ดูข้อมูลคัดกรองที่บันทึกในแท็บ Triage
4. Login ด้วย user แพทย์ ER > เปิดผู้ป่วยรายเดิม > ดูส่วนการจำแนกผู้ป่วยใน ER Physician Note

## Expected Result
บันทึกคัดกรองสำเร็จ · ข้อมูลคัดกรองแสดงประเภท Trauma และ Suspect Fast Track Type = Trauma Fast Track · ER Physician Note แสดงค่าเดียวกัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2.2 · ตรวจว่าค่าที่ตั้งให้อัตโนมัติถูกบันทึกจริง (เคยมี 422 ตอนบันทึก Trauma Fast Track ต้น พ.ย.)
```

## TS-SBH-4251-EDG - เปลี่ยนประเภทเป็น Trauma ขณะเลือก Fast Track อื่นไว้แล้ว

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4251-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — หน้า Overview ส่วนการจำแนกผู้ป่วย
- Requirement ที่อ้างอิง: SBH-4251 — [ER][ Overview ] ปรับ Fast track

วัตถุประสงค์
- ยืนยันว่าเลือก Fast Track ชนิดอื่นไว้ก่อนแล้วเปลี่ยนประเภทเป็น Trauma ค่าเดิมถูกแทนด้วย Trauma Fast Track ไม่ค้างเป็นคู่ที่ไม่ควรเกิด (Trauma + Stroke)

ขอบเขต Requirement
- AC ข้อ 2.2

ความเสี่ยง
- ระบบตั้งค่า Trauma Fast Track ให้เฉพาะตอนค่าเดิมเป็น Not Suspect → ผู้ป่วย Trauma ถูกบันทึกเป็น Stroke Fast Track ทั้งที่ตัวเลือกนั้นถูกซ่อนแล้ว

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER · ผู้ป่วย ER B (ยังไม่คัดกรอง)
```

### TC-SBH-4251-008 - ตรวจสอบเลือก Stroke Fast Track ไว้แล้วเปลี่ยนประเภทเป็น Trauma แล้ว Fast Track เปลี่ยนเป็น Trauma Fast Track

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-008
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER B (ยังไม่คัดกรอง)
2. ประเภทฉุกเฉิน Non-Trauma > Suspect Fast Track Type เลือก "Stroke Fast Track"
3. เลือกประเภทฉุกเฉิน "Trauma"
4. ดูค่าใน Suspect Fast Track Type

## Expected Result
Suspect Fast Track Type เปลี่ยนจาก Stroke Fast Track เป็น "Trauma Fast Track" · ไม่เหลือ Stroke Fast Track ค้าง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2.2 · เทคนิค: State Transition — เปลี่ยนประเภทจากสถานะที่เลือก Fast Track อื่นไว้แล้ว
```
