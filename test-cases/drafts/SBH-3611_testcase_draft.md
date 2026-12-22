# Draft Test Structure — SBH-3611

> สถานะ: **สร้างใน Linear แล้ว (2026-12-16) · SBH Dev ผ่านครบ 5 TC ลงผล Done on dev-x แล้ว** — EXE SBH-5109 (`EXE - CT - V2.10.0`) → HPY SBH-5110 · UHP SBH-5111 → TC-001–005 = SBH-5112–5116 (ห้ามสร้างซ้ำ)
> - ผู้ใช้ตอบ "สร้างได้" — ใช้ค่าที่แนะนำ: Env SBH Dev / SBH Prod · `QA Module : OPD` + `QA Sub-module / Feature : EMR` · ตรวจชิปที่ OPD Note แท็บ GENERAL OPD Note · คลินิก A / B เลือกตอนรัน · connector Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม")
> - ไม่มี EXE / TC เดิม: Sub-Issue มีแค่งาน Dev 3 ใบ (SBH-3840 / 3841 / 3888 · Done ทั้งหมด)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972

Requirement: SBH-3611 — [Bug][ Setting] Setting Chief Complains ไม่ทำงาน
URL: https://linear.app/cortexcloud/issue/SBH-3611
Project: ไม่มี · Team: SBH Project · Priority: High · State: Testing · Cycle: มี (ผูกอยู่) · Milestone: ไม่มี
Labels: For OPD Biz Sim - SBH, VERSION 2.10.0 · Assignee: Therdsuk Judaboot (Kim)
Related: CTXN-13333 รวม requirement และ bug เวอร์ชัน 2.10.0 · SBH-4541 Quick select CC คลินิกสุขภาพใจ · SBH-4538 Validate คลินิกสุขภาพใจ → Scope / Version = 2.10.0 (จาก label)

AC ในการ์ด
1. แก้ไข Feature ให้สามารถบันทึก
   1. อาการสำคัญ
   2. แยกตาม Clinic ได้
2. Link: `/cortex/setting/admin/ehr-recommendations` (ภาพในการ์ด: หน้า "อาการสำคัญและการวินิจฉัยแนะนำ" คลินิก ห้องตรวจแผนกฉุกเฉิน `clinicId=6`)

Fix note ของ Dev
- อาการสำคัญแนะนำแยกตามคลินิกใช้ได้เฉพาะฟอร์ม template `chief_complaint_suggestion_general_v1` (ส่วน Chief Complaint - General) — ID นี้ฝังในโค้ด cortex-ui
- ฟอร์มอื่น / รุ่นใหม่ (เช่น v2) จะไม่ได้รายการของคลินิกจนกว่าจะเพิ่ม ID ในโค้ด

การ์ดที่ทดสอบหน้าเดียวกันแล้ว: SBH-4235 [ER] Suggest CC (Done · ตั้งค่าแล้วชิปขึ้นในฟอร์ม ER) — SBH-3611 ต่างตรงที่เน้น **บันทึกได้ + แยกตามคลินิก**

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | บันทึกอาการสำคัญแนะนำให้คลินิกที่เลือกในหน้าตั้งค่า | แสดงข้อความ "เพิ่มอาการสำคัญสำเร็จ" · แถวใหม่แสดงในแท็บ "ใช้งาน" ของคลินิก A รหัส / อาการสำคัญ / ลำดับตรงกับที่กรอก |
| 002 | HPY | ตรวจสอบอาการสำคัญแนะนำที่บันทึกแล้วยังอยู่หลังโหลดหน้าใหม่ | หลังโหลดหน้าใหม่ แถวที่บันทึกยังแสดงในแท็บ "ใช้งาน" ของคลินิก A ค่าเดิมครบ |
| 003 | HPY | ตรวจสอบอาการสำคัญแนะนำของคลินิกแสดงในส่วน Chief Complaint ของผู้ป่วยคลินิกนั้น | ส่วน Chief Complaint - General แสดงตัวเลือกอาการสำคัญที่ตั้งค่าไว้ของคลินิก A |
| 004 | UHP | ตรวจสอบหน้าตั้งค่าไม่แสดงอาการสำคัญแนะนำของคลินิกอื่นเมื่อเปลี่ยนคลินิก | เลือกคลินิก B แล้ว ตารางไม่มีแถวอาการสำคัญของคลินิก A |
| 005 | UHP | ตรวจสอบส่วน Chief Complaint ของผู้ป่วยคลินิกอื่นไม่แสดงอาการสำคัญแนะนำของคลินิกที่ตั้งค่า | ส่วน Chief Complaint - General ของผู้ป่วยคลินิก B ไม่มีตัวเลือกอาการสำคัญของคลินิก A |

| AC / ข้อในการ์ด | TC |
|---|---|
| AC 1.1 บันทึกอาการสำคัญได้ | 001, 002 |
| AC 1.2 แยกตาม Clinic ได้ (หน้าตั้งค่า) | 001, 004 |
| AC 1.2 แยกตาม Clinic ได้ (ในฟอร์ม) | 003, 005 |
| ชื่อการ์ด "Setting Chief Complains ไม่ทำงาน" (ตั้งค่าแล้วต้องไปถึงฟอร์ม) | 003 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- user ที่มีสิทธิ์เมนูตั้งค่า (`menu:setting:ehr-recommendation`) · user ที่เปิดฟอร์มที่มีส่วน Chief Complaint - General ได้
- คลินิก A / คลินิก B = คลินิก OPD 2 คลินิกที่ต่างกัน (เลือกตอนรัน)
- อาการสำคัญทดสอบ: รหัส `QA3611` · อาการสำคัญ `ทดสอบ CC 3611` · ลำดับ `1` (ชื่อไม่ซ้ำรายการเดิม เพื่อให้แยกได้ชัดในฟอร์ม)
- ผู้ป่วย 2 ราย: ราย 1 Visit คลินิก A · ราย 2 Visit คลินิก B (เปิดฟอร์มที่มีส่วน Chief Complaint - General ได้)
- หน้าจอที่ใช้ตรวจชิป: OPD Note แท็บ GENERAL OPD Note (ผู้ใช้ยืนยัน · OPD Note แท็บ GENERAL OPD Note — โน้ตหน้าจอเดิมพบช่อง `chief_complaint_suggestion_general_v1` ยังไม่ได้ยืนยันกับ build ปัจจุบัน · ฟอร์ม ER ทดสอบไปแล้วใน SBH-4235 และ Dev-X / Prod เคยแสดงไม่เหมือนกัน)
- ข้อความ toast "เพิ่มอาการสำคัญสำเร็จ" มาจากโน้ตหน้าจอ SBH-4235 (Prod 16 พ.ย.) — ยืนยันอีกครั้งตอนรัน
- ท้ายงาน: รายการทดสอบ `QA3611` ค้างในค่าตั้ง (บน Prod ผู้ใช้จริงของคลินิก A จะเห็นจนกว่าปิดใช้งาน) — ถามผู้ใช้ก่อนปิดใช้งาน / ลบ

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: หน้าตั้งค่ามี แก้ไข · ลบ · สวิตช์สถานะ (ใช้งาน / ไม่ใช้งาน) · ลำดับ · ค้นหา แต่ AC พูดถึงแค่ "บันทึก" — ไม่ระบุว่าแก้ไข / ปิดใช้งาน / ลำดับต้องมีผลในฟอร์มอย่างไร
2. Expected behavior: คลินิกที่**ไม่ได้ตั้งค่า**อาการสำคัญเลย ฟอร์มต้องแสดงอะไร (ชุดทั่วไปเดิม / ว่าง) — การ์ดไม่บอก
3. Expected behavior: กดตัวเลือกอาการสำคัญในฟอร์มแล้วข้อความลงช่องอย่างไร — การ์ดไม่พูดถึง (เป็นพฤติกรรม Quick select เดิม)
4. Expected behavior: แท็บ "การวินิจฉัยแนะนำ" อยู่หน้าเดียวกัน แต่ AC พูดถึงแค่อาการสำคัญ → ไม่อยู่ในขอบเขต
5. Validation: ไม่กรอกรหัส / อาการสำคัญ · รหัสซ้ำในคลินิกเดียวกัน · ลำดับซ้ำ — การ์ดไม่ระบุ
6. Permission / role: user ที่ไม่มีสิทธิ์เมนูตั้งค่าเข้าหน้านี้ได้หรือไม่ — การ์ดไม่ระบุ
7. Edge cases: ฟอร์มอื่น / รุ่นใหม่ที่ไม่ใช่ `chief_complaint_suggestion_general_v1` จะไม่ได้รายการของคลินิก (Fix note ยอมรับเป็นข้อจำกัด) — ไม่ทำ TC

---

## EXE - CT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: ไม่มี (เหมือนการ์ดแม่)
Labels: For OPD Biz Sim - SBH, VERSION 2.10.0, QA Module : OPD, QA Sub-module / Feature : EMR, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: Setting / อาการสำคัญและการวินิจฉัยแนะนำ
- Requirement ที่อ้างอิง: SBH-3611 — [Bug][ Setting] Setting Chief Complains ไม่ทำงาน
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- บันทึกอาการสำคัญแนะนำในหน้าตั้งค่า (เมนู อาการสำคัญและการวินิจฉัยแนะนำ › แท็บ อาการสำคัญแนะนำ)
- รายการอาการสำคัญแยกตามคลินิก ทั้งในหน้าตั้งค่าและในส่วน Chief Complaint - General ของฟอร์ม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-3611-HPY - บันทึกอาการสำคัญแนะนำของคลินิกได้และแสดงในฟอร์มของคลินิกนั้น

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3611-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Setting / อาการสำคัญและการวินิจฉัยแนะนำ
- Requirement ที่อ้างอิง: SBH-3611 — [Bug][ Setting] Setting Chief Complains ไม่ทำงาน

วัตถุประสงค์
- ยืนยันว่าบันทึกอาการสำคัญแนะนำของคลินิกได้ และรายการไปถึงส่วน Chief Complaint ของผู้ป่วยคลินิกนั้น

ขอบเขต Requirement
- AC 1.1: บันทึกอาการสำคัญได้
- AC 1.2: แยกตาม Clinic ได้

ความเสี่ยง
- บันทึกไม่สำเร็จ หรือบันทึกแล้วไม่แสดงในฟอร์ม (อาการเดิมของบั๊ก)

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-3611-001 - บันทึกอาการสำคัญแนะนำให้คลินิกที่เลือกในหน้าตั้งค่า

Status: Not Run · Priority: High · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-3611-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย user ที่มีสิทธิ์เมนูตั้งค่า > เข้าเมนู "อาการสำคัญและการวินิจฉัยแนะนำ"
2. เลือกคลินิก A ที่ตัวกรองคลินิก > แท็บ "อาการสำคัญแนะนำ"
3. กด "เพิ่มอาการสำคัญ" > กรอก รหัส QA3611 · อาการสำคัญ "ทดสอบ CC 3611" · ลำดับ 1
4. กด "บันทึก"

## Expected Result

* แสดงข้อความ "เพิ่มอาการสำคัญสำเร็จ"
* แท็บ "ใช้งาน" ของคลินิก A แสดงแถว รหัส QA3611 · อาการสำคัญ "ทดสอบ CC 3611" · ลำดับ 1

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1.1 · AC 1.2
```

---

### TC-SBH-3611-002 - ตรวจสอบอาการสำคัญแนะนำที่บันทึกแล้วยังอยู่หลังโหลดหน้าใหม่

Status: Not Run · Priority: High · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-3611-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: บันทึกอาการสำคัญ QA3611 ให้คลินิก A แล้ว (`TC-SBH-3611-001`)
2. โหลดหน้า "อาการสำคัญและการวินิจฉัยแนะนำ" ใหม่
3. เลือกคลินิก A > แท็บ "อาการสำคัญแนะนำ" > แท็บย่อย "ใช้งาน"

## Expected Result

* แถว รหัส QA3611 · อาการสำคัญ "ทดสอบ CC 3611" · ลำดับ 1 ยังแสดงอยู่ ค่าตรงกับที่บันทึก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1.1
```

---

### TC-SBH-3611-003 - ตรวจสอบอาการสำคัญแนะนำของคลินิกแสดงในส่วน Chief Complaint ของผู้ป่วยคลินิกนั้น

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-3611-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: คลินิก A มีอาการสำคัญ QA3611 สถานะใช้งาน (`TC-SBH-3611-001`) · ผู้ป่วยราย 1 มี Visit ที่คลินิก A
2. Login ด้วย user ที่เปิดฟอร์มได้ > เปิดผู้ป่วยราย 1 (Visit คลินิก A)
3. เปิดฟอร์มที่มีส่วน Chief Complaint - General (OPD Note แท็บ GENERAL OPD Note)
4. ดูตัวเลือกอาการสำคัญในส่วน Chief Complaint - General

## Expected Result

* ส่วน Chief Complaint - General แสดงตัวเลือก "ทดสอบ CC 3611"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1.2 · อาการตามชื่อการ์ด (ตั้งค่าแล้วไม่ไปถึงฟอร์ม)
```

---

## TS-SBH-3611-UHP - อาการสำคัญแนะนำไม่ข้ามไปคลินิกอื่น

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3611-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Setting / อาการสำคัญและการวินิจฉัยแนะนำ
- Requirement ที่อ้างอิง: SBH-3611 — [Bug][ Setting] Setting Chief Complains ไม่ทำงาน

วัตถุประสงค์
- ยืนยันว่ารายการอาการสำคัญของคลินิกหนึ่งไม่แสดงในคลินิกอื่น ทั้งหน้าตั้งค่าและฟอร์ม

ขอบเขต Requirement
- AC 1.2: แยกตาม Clinic ได้

ความเสี่ยง
- รายการของคลินิกหนึ่งไปโผล่ในคลินิกอื่น ทำให้ผู้ใช้เลือกอาการสำคัญผิดแผนก

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-3611-004 - ตรวจสอบหน้าตั้งค่าไม่แสดงอาการสำคัญแนะนำของคลินิกอื่นเมื่อเปลี่ยนคลินิก

Status: Not Run · Priority: High · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-3611-004`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: คลินิก A มีอาการสำคัญ QA3611 (`TC-SBH-3611-001`) · คลินิก B ไม่มีรายการ QA3611
2. เข้าเมนู "อาการสำคัญและการวินิจฉัยแนะนำ" > เลือกคลินิก A > เห็นแถว QA3611
3. เปลี่ยนตัวกรองคลินิกเป็นคลินิก B > แท็บ "อาการสำคัญแนะนำ" > ดูทั้งแท็บย่อย "ใช้งาน" และ "ไม่ใช้งาน"

## Expected Result

* ตารางของคลินิก B ไม่มีแถว รหัส QA3611 / อาการสำคัญ "ทดสอบ CC 3611"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1.2
```

---

### TC-SBH-3611-005 - ตรวจสอบส่วน Chief Complaint ของผู้ป่วยคลินิกอื่นไม่แสดงอาการสำคัญแนะนำของคลินิกที่ตั้งค่า

Status: Not Run · Priority: High · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-3611-005`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: คลินิก A มีอาการสำคัญ QA3611 สถานะใช้งาน (`TC-SBH-3611-001`) · ผู้ป่วยราย 2 มี Visit ที่คลินิก B
2. Login ด้วย user ที่เปิดฟอร์มได้ > เปิดผู้ป่วยราย 2 (Visit คลินิก B)
3. เปิดฟอร์มที่มีส่วน Chief Complaint - General (OPD Note แท็บ GENERAL OPD Note)
4. ดูตัวเลือกอาการสำคัญในส่วน Chief Complaint - General

## Expected Result

* ส่วน Chief Complaint - General ไม่มีตัวเลือก "ทดสอบ CC 3611"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1.2
```
