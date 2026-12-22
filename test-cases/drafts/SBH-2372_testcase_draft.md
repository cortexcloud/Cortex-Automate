# Draft Test Structure — SBH-2372

> สถานะ: **สร้างใน Linear แล้ว (2026-12-11)** — EXE SBH-4812 → HPY SBH-4815 → TC 001–008 = SBH-4818 / 4821 / 4823 / 4825 / 4827 / 4830 / 4834 / 4837 (ห้ามสร้างซ้ำ)
> - connector เป็น Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · Assignee Suchat
> - Env: Dev-X / SBH Prod · QA Module : Pharmacy · QA Sub-module / Feature : Prescription
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า
> - body ของ TC ใช้รูปแบบ SBH-1972 (TC ID / Case Type / Test Type → Test Step → Expected Result → Test Result แยก env)

Requirement: SBH-2372 — [Pharmacy] ระบบยังไม่สามารถพิมพ์ฉลากยา/ใบยา ที่กำหนดจำนวนเป็น "0" ได้
URL: https://linear.app/cortexcloud/issue/SBH-2372
Project: UAT#3 Cashier, Pharmacy, Queue · Team: SBH Project · Priority: Urgent · State: Testing
Labels: VERSION 2.9.0, 🍄 Improvement, SBH - UAT D4 Pharmacy, For OPD Biz Sim - SBH · Assignee: Suchat Chancherngsilapakul · ผูก Cycle อยู่ → Run Type = CT
Sub-Issue: ไม่มี · Comment: ไม่มี · PR: cortex-ui #2296 / cortex-api #2617 (V2.9.0)

จุดพิมพ์ (จากรูป As is ในการ์ด)
- Auto print: ห้องยา > ผู้ป่วย > `สร้างใบยา` → พิมพ์อัตโนมัติ 2 งาน (ใบสั่งยา + ฉลากยา)
- Manual: หน้าใบยา แท็บ Prescription → ปุ่ม `พิมพ์ใบยา ▾` → เมนู `พิมพ์ใบยา` / `พิมพ์ฉลากยาทั้งหมด`
  และเมนูภาษาอังกฤษ `Print Medication Label` / `Print Prescription` (การ์ดไม่ได้ระบุ — ผู้ใช้สั่งเพิ่ม TC-007 / 008 วันที่ 11/12/2569)

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบฉลากยาที่พิมพ์อัตโนมัติเมื่อสร้างใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ | ฉลากยาที่พิมพ์อัตโนมัติมีฉลากของยา A (จำนวน 14) และยา B (จำนวน 0) ครบทุกรายการ |
| 002 | HPY | ตรวจสอบใบยาที่พิมพ์อัตโนมัติเมื่อสร้างใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ | ใบสั่งยาที่พิมพ์อัตโนมัติแสดงรายการยา A (จำนวน 14) และยา B (จำนวน 0) ครบ |
| 003 | HPY | ตรวจสอบการพิมพ์ฉลากยาแบบ manual จากหน้าใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ | `พิมพ์ฉลากยาทั้งหมด` ได้ฉลากของยา A และยา B ครบทุกรายการ |
| 004 | HPY | ตรวจสอบการพิมพ์ใบยาแบบ manual จากหน้าใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ | `พิมพ์ใบยา` ได้ใบสั่งยาที่มีรายการยา A และยา B ครบ |
| 005 | HPY | ตรวจสอบยาจำนวน 0 ไม่ถูกส่งไปจัดจ่ายที่ห้องยาหลังสร้างใบยา | รายการจัดยาในใบยาที่ห้องยามีเฉพาะยา A · ไม่มียา B |
| 006 | HPY | ตรวจสอบยาจำนวน 0 ยังถูกบันทึกในประวัติคำสั่งยาของ Visit หลังสร้างใบยา | ยา B (จำนวน 0 · บันทึกเท่านั้น) ยังแสดงในประวัติคำสั่งยาของ Visit เหมือนเดิม |
| 007 | HPY | ตรวจสอบการพิมพ์ฉลากยาภาษาอังกฤษแบบ manual จากหน้าใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ | `Print Medication Label` ได้ฉลากของยา A และยา B ครบทุกรายการ |
| 008 | HPY | ตรวจสอบการพิมพ์ใบยาภาษาอังกฤษแบบ manual จากหน้าใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ | `Print Prescription` ได้ใบสั่งยาที่มีรายการยา A และยา B ครบ |

ข้อมูลตั้งต้น (ทุก TC ใช้ชุดเดียวกัน 1 ผู้ป่วย)
- ผู้ป่วยทดสอบมี Visit OPD เปิดอยู่ · แพทย์สั่งยาใน CPOE 2 รายการ
  - ยา A จำนวน > 0 (เช่น GPO-L-ONE (deferiprone 500 mg) 1 เม็ด วันละ 1 ครั้ง 1 สัปดาห์ = 14 tablet)
  - ยา B จำนวน 0 ติ๊ก `บันทึกเท่านั้น` (เช่น ยาเดียวกัน 1 วัน — ตามรูป As is ในการ์ด)
- `ส่งคำสั่ง` แล้ว · ยังไม่สร้างใบยา

| AC / BR | Expected Results | TC |
|---|---|---|
| AC1 / BR1 | สร้างใบยา → ฉลากยา auto print แสดงยาทั้งสองกลุ่มครบ | 001 |
| AC2 / BR1 | สร้างใบยา → ใบยา auto print แสดงยาทั้งสองกลุ่มครบ | 002 |
| AC3 / BR2 | พิมพ์ฉลากยา manual แสดงยาทั้งสองกลุ่มครบ | 003 (+ 007 เมนูอังกฤษ) |
| AC4 / BR2 | พิมพ์ใบยา manual แสดงยาทั้งสองกลุ่มครบ | 004 (+ 008 เมนูอังกฤษ) |
| AC5 / BR3 | ยาจำนวน 0 ไม่ถูกส่งไปจัดจ่าย บันทึกในประวัติเท่านั้น | 005, 006 |

## Requirement gap (ไม่สร้างเป็น TC)

- Expected behavior: บนฉลาก / ใบยา ยาจำนวน 0 ต้องแสดงจำนวนเป็นอะไร (`[0 1 tablet]` หรือมีป้าย "บันทึกเท่านั้น") — การ์ดบอกแค่ "แสดงครบ" · TC ตรวจเฉพาะว่ามีรายการ
- Expected behavior: "บันทึกในประวัติ" หมายถึงหน้าจอไหน (ประวัติการรักษา / Order ใน CPOE / ประวัติใบยา) — TC-006 ใช้ประวัติคำสั่งยาของ Visit ถ้าผิดจุดต้องแก้
- Edge: ใบยาที่มีแต่ยาจำนวน 0 (ไม่มียามีจำนวนเลย) สร้างใบยา / พิมพ์ได้หรือไม่ — การ์ดไม่ระบุ
- Environment: SBH Prod การพิมพ์ยามีจำนวนยังพิมพ์ไม่ได้ (config แยก ไม่อยู่ใน scope การ์ด) → ผล Prod ของ TC-001–004 อาจไม่ผ่านด้วยสาเหตุนอก scope

---

## EXE - CT - 2.9.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#3 Cashier, Pharmacy, Queue
Labels: 🍄 Improvement, SBH - UAT D4 Pharmacy, For OPD Biz Sim - SBH, VERSION 2.9.0, QA Module : Pharmacy, QA Sub-module / Feature : Prescription, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.9.0
- Module: Pharmacy
- Requirement ที่อ้างอิง: SBH-2372 — [Pharmacy] ระบบยังไม่สามารถพิมพ์ฉลากยา/ใบยา ที่กำหนดจำนวนเป็น "0" ได้
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ฉลากยา / ใบยาที่พิมพ์อัตโนมัติตอนสร้างใบยา แสดงยามีจำนวนและยาจำนวน 0 ครบ (AC1–AC2)
- ฉลากยา / ใบยาที่พิมพ์แบบ manual จากหน้าใบยา แสดงยาทั้งสองกลุ่มครบ (AC3–AC4)
- ยาจำนวน 0 ไม่ถูกส่งไปจัดจ่าย บันทึกในประวัติเท่านั้น (AC5)

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-2372-HPY - พิมพ์ฉลากยาและใบยาที่มีทั้งยามีจำนวนและยาจำนวน 0 ครบ โดยยาจำนวน 0 ไม่ถูกจัดจ่าย

Status: Ready for Testing · Labels: requirement labels + QA Module : Pharmacy + QA Sub-module / Feature : Prescription + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2372-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Pharmacy
- Requirement ที่อ้างอิง: SBH-2372 — [Pharmacy] ระบบยังไม่สามารถพิมพ์ฉลากยา/ใบยา ที่กำหนดจำนวนเป็น "0" ได้

วัตถุประสงค์
- ยืนยันว่าเอกสารที่พิมพ์ (ฉลากยา / ใบยา ทั้ง auto และ manual) แสดงยาครบทั้งกลุ่มมีจำนวนและกลุ่มจำนวน 0
- ยืนยันว่าการจัดจ่ายยายังคงเดิม ยาจำนวน 0 ไม่ถูกส่งไปจัดจ่าย

ขอบเขต Requirement
- AC1–AC4 / BR1–BR2: การพิมพ์ฉลากยาและใบยา
- AC5 / BR3: logic การจัดจ่ายไม่เปลี่ยน

ความเสี่ยง
- ยาจำนวน 0 ถูกกรองออกจากเอกสารที่พิมพ์เหมือนเดิม เภสัชไม่เห็นยาที่แพทย์สั่งบันทึกไว้
- แก้ logic พิมพ์แล้วกระทบการจัดจ่าย ทำให้ยาจำนวน 0 หลุดไปจัดยา

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-2372-001 - ตรวจสอบฉลากยาที่พิมพ์อัตโนมัติเมื่อสร้างใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : Pharmacy + QA Sub-module / Feature : Prescription + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2372-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยมี Visit OPD · แพทย์สั่งยา A จำนวน 14 tablet และยา B จำนวน 0 (ติ๊ก บันทึกเท่านั้น) แล้วส่งคำสั่ง · ยังไม่สร้างใบยา
2. Login ด้วย user เภสัช > ห้องยา > เลือกผู้ป่วย
3. กด "สร้างใบยา"
4. เปิดฉลากยาที่ระบบพิมพ์อัตโนมัติ

## Expected Result

ฉลากยาที่พิมพ์อัตโนมัติมีฉลากของยา A (จำนวน 14) และยา B (จำนวน 0) ครบทุกรายการ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1
```

---

### TC-SBH-2372-002 - ตรวจสอบใบยาที่พิมพ์อัตโนมัติเมื่อสร้างใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ

Status: Not Run · Priority: Urgent · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-2372-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยมี Visit OPD · แพทย์สั่งยา A จำนวน 14 tablet และยา B จำนวน 0 (ติ๊ก บันทึกเท่านั้น) แล้วส่งคำสั่ง · ยังไม่สร้างใบยา
2. Login ด้วย user เภสัช > ห้องยา > เลือกผู้ป่วย
3. กด "สร้างใบยา"
4. เปิดใบสั่งยาที่ระบบพิมพ์อัตโนมัติ

## Expected Result

ใบสั่งยาที่พิมพ์อัตโนมัติแสดงรายการยา A (จำนวน 14) และยา B (จำนวน 0) ครบ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 / BR 1
```

---

### TC-SBH-2372-003 - ตรวจสอบการพิมพ์ฉลากยาแบบ manual จากหน้าใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ

Status: Not Run · Priority: High · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-2372-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ใบยาของผู้ป่วยที่มียา A จำนวน 14 tablet และยา B จำนวน 0 สร้างแล้ว (สถานะ ใบยารอจัด)
2. Login ด้วย user เภสัช > ห้องยา > เปิดใบยาของผู้ป่วย (แท็บ Prescription)
3. กดปุ่ม "พิมพ์ใบยา ▾" > เลือก "พิมพ์ฉลากยาทั้งหมด"

## Expected Result

ได้ฉลากของยา A และยา B ครบทุกรายการ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 / BR 2
```

---

### TC-SBH-2372-004 - ตรวจสอบการพิมพ์ใบยาแบบ manual จากหน้าใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ

Status: Not Run · Priority: High · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-2372-004`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ใบยาของผู้ป่วยที่มียา A จำนวน 14 tablet และยา B จำนวน 0 สร้างแล้ว (สถานะ ใบยารอจัด)
2. Login ด้วย user เภสัช > ห้องยา > เปิดใบยาของผู้ป่วย (แท็บ Prescription)
3. กดปุ่ม "พิมพ์ใบยา ▾" > เลือก "พิมพ์ใบยา"

## Expected Result

ได้ใบสั่งยาที่มีรายการยา A และยา B ครบ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 / BR 2
```

---

### TC-SBH-2372-005 - ตรวจสอบยาจำนวน 0 ไม่ถูกส่งไปจัดจ่ายที่ห้องยาหลังสร้างใบยา

Status: Not Run · Priority: Urgent · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-2372-005`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยมี Visit OPD · แพทย์สั่งยา A จำนวน 14 tablet และยา B จำนวน 0 (ติ๊ก บันทึกเท่านั้น) แล้วส่งคำสั่ง
2. Login ด้วย user เภสัช > ห้องยา > เลือกผู้ป่วย > กด "สร้างใบยา"
3. เปิดใบยาที่สร้าง (แท็บ Prescription) ดูรายการยาที่ต้องจัด

## Expected Result

รายการจัดยาในใบยามีเฉพาะยา A · ไม่มียา B (จำนวน 0)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 / BR 3
```

---

### TC-SBH-2372-006 - ตรวจสอบยาจำนวน 0 ยังถูกบันทึกในประวัติคำสั่งยาของ Visit หลังสร้างใบยา

Status: Not Run · Priority: Medium · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-2372-006`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: สร้างใบยาของผู้ป่วยที่มียา A จำนวน 14 tablet และยา B จำนวน 0 แล้ว
2. Login ด้วย user แพทย์ > เปิด Visit เดิมของผู้ป่วย > ประวัติคำสั่งยา (คำสั่งการรักษา / ประวัติการรักษา)
3. ดูรายการยา B

## Expected Result

ยา B (จำนวน 0 · บันทึกเท่านั้น) ยังแสดงในประวัติคำสั่งยาของ Visit เหมือนเดิม

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 / BR 3
```

---

### TC-SBH-2372-007 - ตรวจสอบการพิมพ์ฉลากยาภาษาอังกฤษแบบ manual จากหน้าใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ

Status: Not Run · Priority: Medium · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-2372-007`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ใบยาของผู้ป่วยที่มียา A จำนวน 14 tablet และยา B จำนวน 0 สร้างแล้ว (สถานะ ใบยารอจัด)
2. Login ด้วย user เภสัช > ห้องยา > เปิดใบยาของผู้ป่วย (แท็บ Prescription)
3. กดปุ่ม "พิมพ์ใบยา ▾" > เลือก "Print Medication Label"

## Expected Result

ได้ฉลากของยา A และยา B ครบทุกรายการ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 / BR 2 (เมนูภาษาอังกฤษ — ผู้ใช้สั่งเพิ่ม)
```

---

### TC-SBH-2372-008 - ตรวจสอบการพิมพ์ใบยาภาษาอังกฤษแบบ manual จากหน้าใบยา แสดงยาที่มีจำนวนและยาจำนวน 0 ครบ

Status: Not Run · Priority: Medium · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-2372-008`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ใบยาของผู้ป่วยที่มียา A จำนวน 14 tablet และยา B จำนวน 0 สร้างแล้ว (สถานะ ใบยารอจัด)
2. Login ด้วย user เภสัช > ห้องยา > เปิดใบยาของผู้ป่วย (แท็บ Prescription)
3. กดปุ่ม "พิมพ์ใบยา ▾" > เลือก "Print Prescription"

## Expected Result

ได้ใบสั่งยาที่มีรายการยา A และยา B ครบ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 / BR 2 (เมนูภาษาอังกฤษ — ผู้ใช้สั่งเพิ่ม)
```
