# Draft Test Structure — SBH-2360

> สถานะ: **สร้างใน Linear แล้ว (2026-12-11)**
> - EXE SBH-4814 (EXE - CT - 2.9.0) → HPY SBH-4817 / EDG SBH-4820
> - TC 001–012 = SBH-4824 / 4828 / 4831 / 4833 / 4836 / 4839 / 4841 / 4842 / 4843 / 4844 / 4845 / 4846 (เลขไม่ติดกันเพราะมีคนอื่นสร้างการ์ดพร้อมกัน)
> - ⚠️ Linear MCP เป็นบัญชี Pearsu Kaeomanee (P) — "สร้างโดย" ทั้ง 15 ใบเป็นชื่อนั้น (ผู้ใช้ยอมรับ · Assignee = Suchat)
> - Run Type: CT (การ์ดผูก Cycle) · Env: Dev-X / SBH Prod · ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า
> - body ของ TC ใน Linear ใช้รูปแบบ SBH-1972 (TC ID / Case Type / Test Type → Test Step → Expected Result → Test Result แยก env)
> - รอยืนยัน: QA Module : Reception · QA Sub-module / Feature : Registration (มีใน Linear แล้วทั้งคู่ · ไม่มี label "ใบนำทาง" แยก)

Requirement: SBH-2360 — [Registration] [OPD] ใบนำทาง: Form for SBH & improvement
URL: https://linear.app/cortexcloud/issue/SBH-2360
Project: UAT#3 Cashier, Pharmacy, Queue · Team: SBH Project · Priority: Urgent · State: Testing · Cycle: ผูกแล้ว
Labels: 🍄 Improvement, VERSION 2.9.0, For OPD Biz Sim - SBH, Masterdata · Assignee: Suchat Chancherngsilapakul
Sub-Issue: ไม่มี · ยังไม่มี EXE / TC · คอมเมนต์: ไม่มี
PR ที่ผูก: cortex-ui #2188 (เปลี่ยนชื่อปุ่ม) · cortex-testing #1317 (เพิ่มเทมเพลตใบนำทาง SBH) · cortex-testing #1332 (เอารหัสหน่วยบริการออกจากใบนำทาง)
การ์ดบั๊กที่เกี่ยว (Related): `SBH-4564` (Prod: หัวเอกสารเป็น ม.นเรศวร + หน่วยบริการ / สถานที่ไม่ถูกต้อง) · `SBH-4553` (Visit เจาะเลือด / รังสี ใบนำทางไม่แสดงหน่วยบริการ / สถานที่)

| AC | Expected Results | TC |
|---|---|---|
| 1 | ปุ่ม Print แสดง "พิมพ์ใบนำทาง" บน Production | 001 |
| 2 | ฟอร์มแสดงชื่อ "โรงพยาบาลสระบุรี" | 002 |
| 3 | ฟอร์มแสดงโลโก้โรงพยาบาลสระบุรี | 003 |
| 4 | หน่วยบริการ ตรงกับข้อมูลตอนเปิดเวชระเบียน | 004 |
| 5 | สถานที่ ตรงกับข้อมูลตอนเปิดเวชระเบียน | 005 |
| 6 | เวลานัดหมาย มีข้อมูลแสดงจริง / ไม่มีปล่อยว่าง | 006, 010 |
| 7 | แพทย์ มีข้อมูลแสดงจริง / ไม่มีปล่อยว่าง | 007, 011 |
| 8 | สิทธิหลัก แสดงรหัส + ชื่อสิทธิถูกต้อง | 008 |
| 9 | สิทธิรอง มีข้อมูลแสดงรหัส + ชื่อ / ไม่มีปล่อยว่าง | 009, 012 |

ข้อมูลตั้งต้น
- ผู้ป่วย A: เปิด Visit Walk-in ไปคลินิก โดยเลือกแพทย์ + ช่วงเวลานัด และมีสิทธิ 2 แถว (สิทธิหลัก + สิทธิรอง)
- ผู้ป่วย B: เปิด Visit Walk-in ไปคลินิก โดยไม่เลือกแพทย์ / ไม่มีเวลานัด และมีสิทธิแถวเดียว
- user เวชระเบียน (Registration) ที่เข้าหน้า แก้ไข Visit ได้

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบข้อความปุ่มพิมพ์ในหน้าแก้ไข Visit แสดงเป็น "พิมพ์ใบนำทาง" | ปุ่มแสดงข้อความ "พิมพ์ใบนำทาง" ไม่ใช่ "พิมพ์คิวทั้งหมด" · กดแล้วเปิดใบนำทาง |
| 002 | HPY | ตรวจสอบชื่อโรงพยาบาลบนหัวใบนำทางแสดงเป็นโรงพยาบาลสระบุรี | หัวใบนำทางแสดง "โรงพยาบาลสระบุรี" ไม่ใช่ "โรงพยาบาลมหาวิทยาลัยนเรศวร" |
| 003 | HPY | ตรวจสอบโลโก้บนหัวใบนำทางแสดงเป็นโลโก้โรงพยาบาลสระบุรี | หัวใบนำทางแสดงโลโก้โรงพยาบาลสระบุรี ไม่ใช่โลโก้ ม.นเรศวร |
| 004 | HPY | แสดงหน่วยบริการบนใบนำทางตรงกับคลินิกที่เปิด Visit | หน่วยบริการ = ชื่อแผนก / คลินิกตามที่เปิด Visit |
| 005 | HPY | แสดงสถานที่บนใบนำทางตรงกับห้องตรวจของคลินิกที่เปิด Visit | สถานที่ = ห้องตรวจของคลินิกตามที่เปิด Visit ไม่เป็นค่าว่าง |
| 006 | HPY | แสดงเวลานัดหมายบนใบนำทาง เมื่อ Visit มีเวลานัด | เวลานัดหมาย = ช่วงเวลาตามคอลัมน์ เวลานัด ของ Visit |
| 007 | HPY | แสดงชื่อแพทย์บนใบนำทาง เมื่อ Visit มีแพทย์ | แพทย์ = ชื่อแพทย์ตามคอลัมน์ แพทย์ ของ Visit |
| 008 | HPY | แสดงสิทธิหลักบนใบนำทางเป็นรหัสและชื่อสิทธิ | สิทธิหลัก = "รหัส - ชื่อสิทธิ" ของสิทธิแถวที่ 1 |
| 009 | HPY | แสดงสิทธิรองบนใบนำทางเป็นรหัสและชื่อสิทธิ เมื่อ Visit มีสิทธิรอง | สิทธิรอง = "รหัส - ชื่อสิทธิ" ของสิทธิแถวที่ 2 |
| 010 | EDG | แสดงเวลานัดหมายบนใบนำทางเป็นค่าว่าง เมื่อ Visit ไม่มีเวลานัด | เวลานัดหมาย ปล่อยว่าง ไม่แสดงค่าของ Visit อื่น · ใบนำทางพิมพ์ได้ปกติ |
| 011 | EDG | แสดงแพทย์บนใบนำทางเป็นค่าว่าง เมื่อ Visit ไม่ได้ระบุแพทย์ | แพทย์ ปล่อยว่าง ไม่แสดงชื่อแพทย์อื่น · ใบนำทางพิมพ์ได้ปกติ |
| 012 | EDG | แสดงสิทธิรองบนใบนำทางเป็นค่าว่าง เมื่อ Visit มีสิทธิหลักอย่างเดียว | สิทธิรอง ปล่อยว่าง · สิทธิหลักยังแสดงถูกต้อง |

---

## EXE - CT - 2.9.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#3 Cashier, Pharmacy, Queue
Labels: 🍄 Improvement, VERSION 2.9.0, For OPD Biz Sim - SBH, Masterdata, QA Module : Reception, QA Sub-module / Feature : Registration, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.9.0
- Module: Registration / OPD
- Requirement ที่อ้างอิง: SBH-2360 — [Registration] [OPD] ใบนำทาง: Form for SBH & improvement
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ข้อความปุ่ม "พิมพ์ใบนำทาง" ในหน้าแก้ไข Visit (AC 1)
- หัวฟอร์มใบนำทาง: ชื่อ + โลโก้โรงพยาบาลสระบุรี (AC 2–3)
- ข้อมูลในใบนำทาง: หน่วยบริการ / สถานที่ / เวลานัดหมาย / แพทย์ / สิทธิหลัก / สิทธิรอง ทั้งกรณีมีข้อมูลและไม่มีข้อมูล (AC 4–9)

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- ไม่รวม รูปแบบ "คลินิก + อาคาร + ชั้น" ของสถานที่ (Dependencies — รอ master data)
```

---

## TS-SBH-2360-HPY - พิมพ์ใบนำทางแบบฟอร์มโรงพยาบาลสระบุรีพร้อมข้อมูล Visit ครบ

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2360-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Registration / OPD
- Requirement ที่อ้างอิง: SBH-2360 — [Registration] [OPD] ใบนำทาง: Form for SBH & improvement

วัตถุประสงค์
- ยืนยันว่าปุ่มพิมพ์แสดง "พิมพ์ใบนำทาง" และใบนำทางที่พิมพ์ออกมาเป็นฟอร์มโรงพยาบาลสระบุรี แสดงข้อมูล Visit ตรงกับตอนเปิดเวชระเบียน

ขอบเขต Requirement
- AC 1–5, AC 8
- AC 6, 7, 9 กรณีมีข้อมูล

ความเสี่ยง
- Prod ยังแสดงปุ่ม "พิมพ์คิวทั้งหมด" และหัวเอกสาร ม.นเรศวร (เคยพบใน `SBH-4564`)
- หน่วยบริการ / สถานที่ไม่ตรงกับคลินิกที่เปิด Visit

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2360-001 - ตรวจสอบข้อความปุ่มพิมพ์ในหน้าแก้ไข Visit แสดงเป็น "พิมพ์ใบนำทาง"

Status: Not Run · Priority: High · Labels: requirement labels + QA Module + QA Sub-module + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-2360-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ด้วย user เวชระเบียน
2. ค้นหาผู้ป่วย A > เปิดแท็บ แก้ไข Visit
3. ดูปุ่มพิมพ์ด้านขวาของแถว Walk-in ไป คลินิก / หรือรับบริการ
4. กดปุ่ม

## Expected Result
- ปุ่มแสดงข้อความ "พิมพ์ใบนำทาง" (ไม่ใช่ "พิมพ์คิวทั้งหมด")
- กดแล้วเปิดตัวอย่างใบนำทางสำหรับพิมพ์

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-002 - ตรวจสอบชื่อโรงพยาบาลบนหัวใบนำทางแสดงเป็นโรงพยาบาลสระบุรี

Status: Not Run · Priority: High · Labels: เหมือน TC-001 แต่ QA Type : Functional

```
TC ID: TC-SBH-2360-002
Case Type: Happy
Test Type: Functional

## Test Step
1. ทำต่อจาก TC-SBH-2360-001 (เปิดใบนำทางของผู้ป่วย A แล้ว)
2. ดูชื่อโรงพยาบาลบนหัวใบนำทาง

## Expected Result
หัวใบนำทางแสดง "โรงพยาบาลสระบุรี" (ไม่ใช่ "โรงพยาบาลมหาวิทยาลัยนเรศวร")

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-003 - ตรวจสอบโลโก้บนหัวใบนำทางแสดงเป็นโลโก้โรงพยาบาลสระบุรี

Status: Not Run · Priority: High · Labels: เหมือน TC-001 (QA Type : UIUX)

```
TC ID: TC-SBH-2360-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. ทำต่อจาก TC-SBH-2360-001 (เปิดใบนำทางของผู้ป่วย A แล้ว)
2. ดูโลโก้เหนือชื่อโรงพยาบาลบนหัวใบนำทาง

## Expected Result
แสดงโลโก้โรงพยาบาลสระบุรีตามภาพตัวอย่างในการ์ด (ไม่ใช่โลโก้ Naresuan University Hospital) ภาพไม่แตก / ไม่ถูกตัด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-004 - แสดงหน่วยบริการบนใบนำทางตรงกับคลินิกที่เปิด Visit

Status: Not Run · Priority: High · Labels: เหมือน TC-002 (QA Type : Functional)

```
TC ID: TC-SBH-2360-004
Case Type: Happy
Test Type: Functional

## Test Step
1. ผู้ป่วย A > แท็บ แก้ไข Visit > จดชื่อคลินิกในคอลัมน์ คลินิก/ประเภทบริการ
2. กด "พิมพ์ใบนำทาง"
3. ดูบรรทัด หน่วยบริการ

## Expected Result
หน่วยบริการ แสดงชื่อแผนก / คลินิกตรงกับคลินิกที่เปิด Visit ไว้ในข้อ 1

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-005 - แสดงสถานที่บนใบนำทางตรงกับห้องตรวจของคลินิกที่เปิด Visit

Status: Not Run · Priority: High · Labels: เหมือน TC-002

```
TC ID: TC-SBH-2360-005
Case Type: Happy
Test Type: Functional

## Test Step
1. ทำต่อจาก TC-SBH-2360-004 (เปิดใบนำทางของผู้ป่วย A แล้ว)
2. ดูบรรทัด สถานที่

## Expected Result
สถานที่ แสดงห้องตรวจของคลินิกที่เปิด Visit ไว้ ไม่เป็นค่าว่าง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-006 - แสดงเวลานัดหมายบนใบนำทาง เมื่อ Visit มีเวลานัด

Status: Not Run · Priority: Medium · Labels: เหมือน TC-002

```
TC ID: TC-SBH-2360-006
Case Type: Happy
Test Type: Functional

## Test Step
1. ผู้ป่วย A > แท็บ แก้ไข Visit > จดค่าในคอลัมน์ เวลานัด (เช่น 10:00 - 10:30)
2. กด "พิมพ์ใบนำทาง"
3. ดูบรรทัด เวลานัดหมาย

## Expected Result
เวลานัดหมาย แสดงช่วงเวลาตรงกับคอลัมน์ เวลานัด ในข้อ 1

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-007 - แสดงชื่อแพทย์บนใบนำทาง เมื่อ Visit มีแพทย์

Status: Not Run · Priority: Medium · Labels: เหมือน TC-002

```
TC ID: TC-SBH-2360-007
Case Type: Happy
Test Type: Functional

## Test Step
1. ผู้ป่วย A > แท็บ แก้ไข Visit > จดชื่อในคอลัมน์ แพทย์
2. กด "พิมพ์ใบนำทาง"
3. ดูบรรทัด แพทย์

## Expected Result
แพทย์ แสดงชื่อแพทย์ตรงกับคอลัมน์ แพทย์ ในข้อ 1

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-008 - แสดงสิทธิหลักบนใบนำทางเป็นรหัสและชื่อสิทธิ

Status: Not Run · Priority: High · Labels: เหมือน TC-002

```
TC ID: TC-SBH-2360-008
Case Type: Happy
Test Type: Functional

## Test Step
1. ผู้ป่วย A > แท็บ แก้ไข Visit > Section สิทธิ > จดสิทธิแถวที่ 1 (เช่น H01 - เงินสด)
2. กด "พิมพ์ใบนำทาง"
3. ดูบรรทัด สิทธิหลัก

## Expected Result
สิทธิหลัก แสดง "รหัส - ชื่อสิทธิ" ตรงกับสิทธิแถวที่ 1 ในข้อ 1

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-009 - แสดงสิทธิรองบนใบนำทางเป็นรหัสและชื่อสิทธิ เมื่อ Visit มีสิทธิรอง

Status: Not Run · Priority: Medium · Labels: เหมือน TC-002

```
TC ID: TC-SBH-2360-009
Case Type: Happy
Test Type: Functional

## Test Step
1. ผู้ป่วย A > แท็บ แก้ไข Visit > Section สิทธิ > จดสิทธิแถวที่ 2
2. กด "พิมพ์ใบนำทาง"
3. ดูบรรทัด สิทธิรอง

## Expected Result
สิทธิรอง แสดง "รหัส - ชื่อสิทธิ" ตรงกับสิทธิแถวที่ 2 ในข้อ 1

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

---

## TS-SBH-2360-EDG - พิมพ์ใบนำทางเมื่อ Visit ไม่มีเวลานัด แพทย์ หรือสิทธิรอง

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2360-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Registration / OPD
- Requirement ที่อ้างอิง: SBH-2360 — [Registration] [OPD] ใบนำทาง: Form for SBH & improvement

วัตถุประสงค์
- ยืนยันว่าช่องที่ไม่มีข้อมูลบนใบนำทางถูกปล่อยว่าง และใบนำทางยังพิมพ์ได้ปกติ

ขอบเขต Requirement
- Business Rule 4 (field ไม่มีข้อมูลให้ปล่อยว่าง)
- AC 6, 7, 9 กรณีไม่มีข้อมูล

ความเสี่ยง
- แสดงค่าค้างจาก Visit / ผู้ป่วยอื่น หรือแสดงข้อความ undefined / null แทนค่าว่าง
- ใบนำทางพิมพ์ไม่ได้เมื่อข้อมูลบางช่องว่าง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2360-010 - แสดงเวลานัดหมายบนใบนำทางเป็นค่าว่าง เมื่อ Visit ไม่มีเวลานัด

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module + QA Sub-module + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2360-010
Case Type: Edge
Test Type: Functional

## Test Step
1. ผู้ป่วย B > แท็บ แก้ไข Visit > ตรวจว่าคอลัมน์ เวลานัด เป็น "-"
2. กด "พิมพ์ใบนำทาง"
3. ดูบรรทัด เวลานัดหมาย

## Expected Result
- เวลานัดหมาย ปล่อยว่าง (ไม่แสดงเวลาของ Visit อื่น / ไม่แสดง undefined หรือ null)
- ใบนำทางเปิดและพิมพ์ได้ปกติ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-011 - แสดงแพทย์บนใบนำทางเป็นค่าว่าง เมื่อ Visit ไม่ได้ระบุแพทย์

Status: Not Run · Priority: Medium · Labels: เหมือน TC-010

```
TC ID: TC-SBH-2360-011
Case Type: Edge
Test Type: Functional

## Test Step
1. ผู้ป่วย B > แท็บ แก้ไข Visit > ตรวจว่าคอลัมน์ แพทย์ เป็น "-"
2. กด "พิมพ์ใบนำทาง"
3. ดูบรรทัด แพทย์

## Expected Result
- แพทย์ ปล่อยว่าง (ไม่แสดงชื่อแพทย์อื่น / ไม่แสดง undefined หรือ null)
- ใบนำทางเปิดและพิมพ์ได้ปกติ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

### TC-SBH-2360-012 - แสดงสิทธิรองบนใบนำทางเป็นค่าว่าง เมื่อ Visit มีสิทธิหลักอย่างเดียว

Status: Not Run · Priority: Medium · Labels: เหมือน TC-010

```
TC ID: TC-SBH-2360-012
Case Type: Edge
Test Type: Functional

## Test Step
1. ผู้ป่วย B > แท็บ แก้ไข Visit > ตรวจว่า Section สิทธิ มีแถวเดียว
2. กด "พิมพ์ใบนำทาง"
3. ดูบรรทัด สิทธิหลัก และ สิทธิรอง

## Expected Result
- สิทธิรอง ปล่อยว่าง
- สิทธิหลัก ยังแสดง "รหัส - ชื่อสิทธิ" ของสิทธิแถวเดียวถูกต้อง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)
```

---

## Requirement gap (ไม่สร้าง TC · ถามทีม)

Expected behavior
- "ณ ตอนเปิดเวชระเบียน" — ถ้าแก้ Visit ทีหลัง (เปลี่ยนคลินิก / แพทย์ / สิทธิ) ใบนำทางที่พิมพ์ใหม่ควรแสดงค่าเดิมหรือค่าใหม่
- Visit ที่มีหลายรายการบริการ (เช่น Walk-in + Lab) — ปุ่ม "พิมพ์ใบนำทาง" พิมพ์กี่ใบ / ใบเดียวรวมทุกรายการ · ปุ่มพิมพ์รายแถว (ไอคอนเครื่องพิมพ์ท้ายแถว) ใช้ฟอร์มนี้ด้วยหรือไม่
- Visit เจาะเลือด / รังสี (ไม่มีคลินิก) หน่วยบริการ / สถานที่ควรแสดงอะไร (เกี่ยวกับ `SBH-4553`)
- หน่วยบริการ แสดงชื่ออย่างเดียวหรือมีรหัสนำหน้า (PR cortex-testing #1332 เอารหัสออก แต่การ์ดไม่ได้เขียนไว้ใน AC)

Validation / Error handling / Permission
- ไม่ระบุ
