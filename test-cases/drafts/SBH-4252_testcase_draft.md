# Draft Test Structure — SBH-4252

> สถานะ: **สร้างแล้ว 18 พ.ย. 2026** (ผู้ใช้ "สร้างได้" + "สร้างเลย assign ผม" · connector Nawin) — EXE SBH-4274 · TS-HPY SBH-4277 · TS-EDG SBH-4278 · TC-001–005 = SBH-4279–4283
> - แยกมาจาก EXE 7 ของ `SBH-4246_testcase_draft.md` (TC-001 / 002 เดิม) แล้วเพิ่ม TC-003–005 ตามจุดที่เลขคิว ER ไปแสดง 18 พ.ย. 2026
> - 18 พ.ย. ผู้ใช้ยืนยัน "เก็บครบ 5 ข้อ" (รวม TC-003–005 ที่นอก AC) — ยังไม่ใช่คำสั่งสร้าง
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 5 = 8 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label VERSION 2.10.0 ของการ์ดแม่ SBH-4246 — การ์ดนี้ไม่มี label) · Env Dev-X / SBH Prod
> - Label: ใช้ของการ์ดแม่ (🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈) + Suchart ( Jame ) 🥷 · QA Module : ER · QA Sub-module / Feature : Queue
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat (ใส่ ID ตรง ๆ) · Project: [SBH] ER
> - TC ที่ไม่อยู่ใน AC ตรง ๆ แต่เพิ่มจากความเสี่ยง มีคำว่า "**นอก AC**" ในหมายเหตุ — ตัดออกได้ถ้าไม่ต้องการ
> - ยังไม่ได้สำรวจหน้าจอ Dev-X — การ์ดสถานะ Todo (ยังไม่ขึ้น Dev-X) · เลขคิว ER ตอนนี้: Dev-X แบบ `M06321` · SBH Prod ขึ้นต้น `PTA` (คิว MCI ขึ้นต้น `ER`)

Requirement: SBH-4252 — [ER] [ Queue ] ปรับ Prefix Queue
URL: https://linear.app/cortexcloud/issue/SBH-4252
Parent: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2 (AC ข้อ 3 ขีดฆ่า · ข้อ 9 "ปรับ prefix คิว Exxx")
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Todo
Labels: ไม่มี · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD) · คอมเมนต์: ไม่มี · Relations: ไม่มี · Sub-issue: ไม่มี

AC
1. ปรับ Prefix ของ QUEUE ER
   1. เป็น E ต่อด้วย Number 3 digit

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบเลขคิว ER บนการ์ดบอร์ดขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก | เลขคิวขึ้นต้น "E" ตามด้วยเลข 3 หลัก (เช่น E001 / E012) |
| 002 | HPY | ตรวจสอบเลขคิว ER ในหน้ารายการผู้ป่วย ER ขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก | คอลัมน์คิวแสดง "E" + เลข 3 หลัก ตรงกับเลขบนการ์ดบอร์ด |
| 003 | HPY | ตรวจสอบเลขคิวบนบัตรคิว ER ที่พิมพ์ขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก | บัตรคิว PDF หมายเลขบัตรคิวแสดง "E" + เลข 3 หลัก ตรงกับเลขในรายการผู้ป่วย ER |
| 004 | HPY | ตรวจสอบเลขคิวบนจอเรียกคิว ER หลังกดเรียกคิวขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก | แจ้งเตือน "ส่งคิว E… ไปยังจอ ER แล้ว" · การ์ดกำลังเรียกบนจอ TV แสดง "E" + เลข 3 หลัก ตรงกับเลขที่กดเรียก |
| 005 | EDG | ตรวจสอบเลขคิว ER ของผู้ป่วยรายถัดไปเป็น E ตามด้วยเลข 3 หลักและไม่ซ้ำกับรายก่อนหน้า | รายที่ 2 ได้ "E" + เลข 3 หลัก · เลขคิวไม่ซ้ำกับรายแรก |

## Requirement gap (ถาม BA ก่อนรัน)

**expected behavior**
- เลขคิวเริ่ม E001 ใหม่ทุกวันไหม (นับตามเวลาเที่ยงคืน / เปลี่ยนเวร) — การ์ดไม่บอก
- ใช้ prefix E กับคิว MCI ด้วยไหม (ตอนนี้คิว MCI บน Prod ขึ้นต้น `ER`)
- ต้องเปลี่ยนที่ใบอื่นที่พิมพ์เลขคิวด้วยไหม (เช่น บัตรคิวจาก "พิมพ์บัตรคิวทั้งหมด" ของ MCI) — TC-003 ตรวจแค่บัตรคิวจากฟอร์มคัดกรอง
- ผู้ป่วยที่ได้คิวก่อน deploy (ยังอยู่ใน ER) แสดงเลขคิวแบบเดิมหรือแบบใหม่

**validation** — ไม่มีในการ์ด

**error handling**
- เกิน 999 คิวในรอบนับแล้วเป็นอะไร (E1000 / วนกลับ E001 / ไม่ออกคิว)

**permission / role** — ไม่มีในการ์ด (ใช้ user พยาบาล ER ที่ลงทะเบียนผู้ป่วยและเรียกคิวได้)

**edge cases**
- "3 digit" เติม 0 ด้านหน้าไหม (E001 หรือ E1) — TC-001 ยึดตามคำว่า 3 digit = เติม 0 ให้ครบ 3 หลัก ต้องให้ BA ยืนยัน
- เลขคิวซ้ำข้ามวันได้ (มีอยู่เดิม) — เมื่อเลขสั้นลงเหลือ 3 หลัก จอ TV "เรียกแล้ว" อาจมีคิวเลขเดียวกันของคนละวัน

---

# EXE — SBH-4252

## EXE - CT - 2.10.0  (parent: SBH-4252)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Queue, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — คิว ER
- Requirement ที่อ้างอิง: SBH-4252 — [ER] [ Queue ] ปรับ Prefix Queue
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- รูปแบบเลขคิว ER = E + เลข 3 หลัก บนการ์ดบอร์ด และในรายการผู้ป่วย ER
- เลขคิวบนบัตรคิว ER ที่พิมพ์ และบนจอเรียกคิว ER (TV)
- เลขคิวของผู้ป่วยรายถัดไปไม่ซ้ำกัน

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- การ์ดแม่ข้อ 9 "ปรับ prefix คิว Exxx"
```

## TS-SBH-4252-HPY - เลขคิว ER แสดงเป็น E ตามด้วยเลข 3 หลัก

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4252-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — คิว ER
- Requirement ที่อ้างอิง: SBH-4252 — [ER] [ Queue ] ปรับ Prefix Queue

วัตถุประสงค์
- ยืนยันว่าผู้ป่วย ER ที่ลงทะเบียนหลัง deploy ได้เลขคิวรูปแบบ E + เลข 3 หลัก และแสดงตรงกันทุกจุดที่ผู้ป่วย / เจ้าหน้าที่เห็น

ขอบเขต Requirement
- AC ข้อ 1.1
- การ์ดแม่ข้อ 9 (ปรับ prefix คิว Exxx)

ความเสี่ยง
- เลขคิวไม่ตรงกันระหว่างบอร์ด / รายการ / บัตรคิว / จอ TV ทำให้ผู้ป่วยไม่รู้ว่าถูกเรียก หรือเรียกผิดคน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER · ลงทะเบียนผู้ป่วย ER ใหม่หลัง deploy 1 ราย ใช้ร่วมกันทั้ง TC-001–004
```

### TC-SBH-4252-001 - ตรวจสอบเลขคิว ER บนการ์ดบอร์ดขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4252-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วย ER รายใหม่ (เปิด Visit)
2. เมนู ห้องฉุกเฉิน > มุมมอง บอร์ด > ดูเลขคิวบนการ์ดผู้ป่วยรายนั้น

## Expected Result
เลขคิวขึ้นต้นด้วย "E" ตามด้วยเลข 3 หลัก (เลขน้อยกว่า 100 เติม 0 ด้านหน้า เช่น E001 / E012)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1 · การ์ดแม่ข้อ 9 · การเติม 0 ด้านหน้ารอ BA ยืนยัน (Requirement gap)
```

### TC-SBH-4252-002 - ตรวจสอบเลขคิว ER ในหน้ารายการผู้ป่วย ER ขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4252-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ ผู้ป่วยปัจจุบันใน ER
2. ดูคอลัมน์ คิว ของผู้ป่วยรายเดียวกับ TC-001

## Expected Result
คอลัมน์คิวแสดง "E" + เลข 3 หลัก ตรงกับเลขบนการ์ดบอร์ด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1
```

### TC-SBH-4252-003 - ตรวจสอบเลขคิวบนบัตรคิว ER ที่พิมพ์ขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4252-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เปิดหน้าผู้ป่วยรายเดียวกับ TC-001 > บันทึกฟอร์มคัดกรอง ER
2. กด พิมพ์บัตรคิว ที่หัวแผงฟอร์มคัดกรอง > เปิดเอกสาร PDF ที่ได้

## Expected Result
หมายเลขบัตรคิวบนบัตรคิว ER แสดง "E" + เลข 3 หลัก ตรงกับเลขในรายการผู้ป่วย ER

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1 · **นอก AC** ตรง ๆ (จุดแสดงเลขคิวที่ผู้ป่วยถือ) — ตัดออกได้
```

### TC-SBH-4252-004 - ตรวจสอบเลขคิวบนจอเรียกคิว ER หลังกดเรียกคิวขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4252-004
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิดจอเรียกคิว ER (TV) อีกแท็บ
2. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > มุมมอง รายการ > คอลัมน์ คิว ของผู้ป่วยรายเดียวกับ TC-001 > กดปุ่ม เรียกคิว
3. ดูการ์ด กำลังเรียก บนจอเรียกคิว ER

## Expected Result
แจ้งเตือน "ส่งคิว E… ไปยังจอ ER แล้ว" · การ์ดกำลังเรียกบนจอ TV แสดง "E" + เลข 3 หลัก ตรงกับเลขที่กดเรียก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1 · **นอก AC** ตรง ๆ (จุดที่ผู้ป่วยดูว่าถูกเรียก) — ตัดออกได้
```

## TS-SBH-4252-EDG - เลขคิว ER ของผู้ป่วยรายถัดไป

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4252-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — คิว ER
- Requirement ที่อ้างอิง: SBH-4252 — [ER] [ Queue ] ปรับ Prefix Queue

วัตถุประสงค์
- ยืนยันว่าเลขคิวรูปแบบใหม่ยังออกต่อเนื่องและไม่ซ้ำกันเมื่อมีผู้ป่วยหลายราย

ขอบเขต Requirement
- AC ข้อ 1.1

ความเสี่ยง
- เลขคิวสั้นลงเหลือ 3 หลัก แล้วผู้ป่วย 2 รายได้เลขคิวเดียวกันในวันเดียวกัน ทำให้เรียกผิดคน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER · ผู้ป่วยรายแรกจาก TC-001 + ลงทะเบียนเพิ่มอีก 1 ราย
```

### TC-SBH-4252-005 - ตรวจสอบเลขคิว ER ของผู้ป่วยรายถัดไปเป็น E ตามด้วยเลข 3 หลักและไม่ซ้ำกับรายก่อนหน้า

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4252-005
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วย ER รายใหม่อีก 1 ราย (หลังรายของ TC-001)
2. เมนู ห้องฉุกเฉิน > มุมมอง รายการ > เทียบคอลัมน์ คิว ของผู้ป่วย 2 ราย

## Expected Result
ผู้ป่วยรายที่ 2 ได้เลขคิว "E" + เลข 3 หลัก · เลขคิวไม่ซ้ำกับผู้ป่วยรายแรก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1 · **นอก AC** ตรง ๆ — ตัดออกได้ · เทคนิค: EP — กลุ่มผู้ป่วยรายถัดไปในรอบนับเดียวกัน · ไม่ตรวจว่าเลขต้องเรียงต่อกัน +1 เพราะการ์ดไม่ได้ระบุ
```
