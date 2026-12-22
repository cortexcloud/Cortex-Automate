# Draft Test Structure — SBH-4558

> สถานะ: **สร้างใน Linear แล้ว (21 ธ.ค. 2026) · ยังไม่รัน** — EXE SBH-5283 (`EXE - RT - V2.10.0`) → HPY SBH-5284 · EDG SBH-5285 (ห้ามสร้างซ้ำ)
>   - TC 001–005 = SBH-5286 / 5287 / 5288 / 5289 / 5290 · Not Run · assign Suchat · สร้างด้วยบัญชี Suticha M. (ผู้ใช้เลือก "สร้างเลย assign ผม")
>   - ผู้ใช้ยืนยัน "สร้างได้ ตามที่แนะนำ": Env SBH Dev / SBH Prod · QA Module : OPD · Sub-module OPD Note & Pre-assessment · เก็บ TC-005
> - การ์ดยังไม่มี Sub-Issue / EXE / TC เดิม (ค้น "TC-SBH-4558" ใน Linear ไม่เจอ) · ไม่มีคอมเมนต์
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 5 = **8 ใบ** (HPY 4 · EDG 1)
> - Run Type RT (การ์ดบั๊ก Retest) · Version V2.10.0 (label `VERSION 2.10.0`) · Assignee: Suchat · Project: - (การ์ดแม่ไม่มี Project)
> - **รอผู้ใช้ยืนยัน:** Env · QA Module · QA Sub-module / Feature · TC-005 (ผู้ป่วยหญิง) เก็บไว้ไหม

Requirement: SBH-4558 — [Bug][NUR-002][Pre-assessment] - บันทึกแบบคัดกรองจากคำขอ Walk-in ไม่ได้ (503) และขึ้น "ร่างถูกแก้ไขจากที่อื่น"
URL: https://linear.app/cortexcloud/issue/SBH-4558
Project: - · Team: SBH Project · Priority: Urgent · State: Testing · Cycle: ไม่มี
Labels: VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG
Assignee: Suchat Chancherngsilapakul · สร้างโดย Neranchara
Related: SBH-4234 (503 เดียวกันใน ER Physician Note — Done) · SBH-2699 (ปุ่มคัดกรองคำขอ Walk-in → ฟอร์ม EMR ใหม่ · TC SBH-4781–4793) · SBH-4796 (EMR clinical-form-groups 503)

สิ่งที่การ์ดกำหนด
1. ข้อ 1 Expected: บันทึกได้ และสถานะเปลี่ยนเป็นคัดกรองแล้ว
2. ข้อ 1 Actual: แท็บคำขอ Walk-in → คัดกรอง → กรอกข้อมูล → บันทึก → "ยังไม่ทราบผลการบันทึก" สถานะไม่เปลี่ยน · **เป็นแม้กรอกแค่ช่องบังคับ** · `POST …/saves` 503 STATE_UNAVAILABLE
3. ข้อ 2 Expected: ไม่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" เมื่อมีผู้กรอกคนเดียว
4. ข้อ 2 Actual: ต้องกด "ลองเก็บร่างอีกครั้ง" ก่อน จึงส่งบันทึกได้
5. Environment ในการ์ด: SBH Prod · User1 (Super_User) · Station-OPD BizSim(New) NUR-002

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | บันทึกแบบคัดกรองจากคำขอ Walk-in ได้เมื่อกรอกข้อมูลครบทุกส่วน | บันทึกสำเร็จ · ไม่ขึ้น "ยังไม่ทราบผลการบันทึก" หรือ error อื่น |
| 002 | HPY | บันทึกแบบคัดกรองจากคำขอ Walk-in ได้เมื่อกรอกเฉพาะช่องบังคับ | บันทึกสำเร็จ · ไม่ขึ้น "ยังไม่ทราบผลการบันทึก" หรือ error อื่น |
| 003 | HPY | ตรวจสอบสถานะคัดกรองของคำขอ Walk-in เปลี่ยนเป็นคัดกรองแล้วหลังบันทึกสำเร็จ | ปุ่มคัดกรองของแถวนั้นเปลี่ยนเป็นสถานะคัดกรองแล้ว (สีเขียว) |
| 004 | HPY | ตรวจสอบไม่แสดงข้อความร่างถูกแก้ไขจากที่อื่นเมื่อกรอกแบบคัดกรองคนเดียว | ตลอดการกรอกและกดบันทึก ไม่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" · กดบันทึกได้โดยไม่ต้องกด "ลองเก็บร่างอีกครั้ง" |
| 005 | EDG | ตรวจสอบไม่แสดงข้อความร่างถูกแก้ไขจากที่อื่นเมื่อกรอกแบบคัดกรองของผู้ป่วยหญิงคนเดียว | ตลอดการกรอกส่วน Female screening และกดบันทึก ไม่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" · บันทึกสำเร็จ |

| ข้อในการ์ด | TC |
|---|---|
| ข้อ 1 บันทึกได้ (กรอกครบ) | 001 |
| ข้อ 1 บันทึกได้ (แม้กรอกแค่ช่องบังคับ) | 002 |
| ข้อ 1 สถานะเปลี่ยนเป็นคัดกรองแล้ว | 003 |
| ข้อ 2 ไม่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" เมื่อกรอกคนเดียว | 004 · 005 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- บัญชี User1 (Super_User) ตามการ์ด · **เปิดหน้าจอเดียว แท็บเดียว คนเดียว** ตลอดการทดสอบ
- ผู้ป่วยที่มีคำขอ Walk-in ค้างอยู่ในแท็บ "คำขอ Walk-in" (ยังไม่ลงตาราง · ยังไม่คัดกรอง) · 1 รายต่อ TC 001 / 002 / 005 · TC 003 ต่อจาก 001 · TC 004 ดูไปพร้อม 001
- TC 005 ใช้ผู้ป่วยหญิง (ฟอร์มมีส่วน "Female screening general")
- ทาง: รายการผู้ป่วยนอก (เลือกแผนก) → แท็บ "คำขอ Walk-in" → คอลัมน์ "คัดกรอง" (ปุ่ม แบบคัดกรอง) → Drawer "General OPD Pre-Assessment" · ช่องบังคับ Arrival care needs

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: ข้อสังเกตในการ์ด "เมนูคัดกรองใน EMR เปิดฟอร์มเดิม" — การ์ดไม่ได้กำหนด Expected · เป็น AC 6 ของ SBH-2699 (TC-SBH-2699-007 ครอบอยู่แล้ว) → ไม่ทำ TC ในชุดนี้
2. Expected behavior: กดคัดกรองซ้ำแล้วเห็นข้อมูลที่บันทึกไว้ — การ์ดไม่ระบุ · อยู่ใน SBH-2699 TC-005 แล้ว
3. Edge cases: 2 คนเปิดฟอร์มของคำขอเดียวกันพร้อมกัน — ควรขึ้น "ร่างถูกแก้ไขจากที่อื่น" หรือไม่ การ์ดไม่บอก (ตรงกับ gap ข้อ 7 ของ SBH-2699)
4. Error handling: ถ้าบันทึกไม่สำเร็จจริง (ระบบล่ม) ควรแจ้งข้อความอะไรแทน "ยังไม่ทราบผลการบันทึก" — การ์ดไม่ระบุ
5. Permission / role: การ์ดทดสอบด้วย Super_User เท่านั้น · บัญชีพยาบาลยังไม่ได้ระบุ

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: -
Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG) + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment (รอยืนยัน) + QA Run : Retest + QA › Suchart ( Jame )

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: OPD / Pre-assessment
- Requirement ที่อ้างอิง: SBH-4558 — [Bug][NUR-002][Pre-assessment] - บันทึกแบบคัดกรองจากคำขอ Walk-in ไม่ได้ (503) และขึ้น "ร่างถูกแก้ไขจากที่อื่น"
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- บันทึกแบบคัดกรอง (General OPD Pre-Assessment) จากแท็บคำขอ Walk-in ได้ ทั้งกรอกครบและกรอกเฉพาะช่องบังคับ
- สถานะคัดกรองของคำขอเปลี่ยนเป็นคัดกรองแล้วหลังบันทึก
- ไม่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" เมื่อกรอกคนเดียว

หมายเหตุ
- สร้างจาก Expected Result ของ requirement (SBH-4558) โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4558-HPY - บันทึกแบบคัดกรองจากคำขอ Walk-in ได้ สถานะเปลี่ยนเป็นคัดกรองแล้ว และไม่ขึ้นร่างถูกแก้ไขจากที่อื่น

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4558-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / Pre-assessment
- Requirement ที่อ้างอิง: SBH-4558 — [Bug][NUR-002][Pre-assessment] - บันทึกแบบคัดกรองจากคำขอ Walk-in ไม่ได้ (503) และขึ้น "ร่างถูกแก้ไขจากที่อื่น"

วัตถุประสงค์
- ยืนยันว่าพยาบาลบันทึกแบบคัดกรองจากแท็บคำขอ Walk-in ได้ สถานะคัดกรองเปลี่ยน และไม่มีข้อความร่างขัดกันเมื่อกรอกคนเดียว

ขอบเขต Requirement
- บันทึกได้ (กรอกครบ / กรอกเฉพาะช่องบังคับ)
- สถานะเปลี่ยนเป็นคัดกรองแล้ว
- ไม่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" เมื่อมีผู้กรอกคนเดียว

ความเสี่ยง
- บันทึกคัดกรองไม่ได้ ผู้ป่วย Walk-in ค้างที่จุดคัดกรอง ข้อมูล V/S / อาการสำคัญหาย
- พยาบาลเห็นข้อความร่างขัดกัน กดซ้ำจนข้อมูลเสียหรือเข้าใจว่าบันทึกแล้ว

หมายเหตุ
- อิงตาม Expected Result ของ requirement
```

### TC-SBH-4558-001 - บันทึกแบบคัดกรองจากคำขอ Walk-in ได้เมื่อกรอกข้อมูลครบทุกส่วน

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4558-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > รายการผู้ป่วยนอก > เลือกแผนก > แท็บ "คำขอ Walk-in"
2. แถวผู้ป่วยที่ยังไม่คัดกรอง > คอลัมน์คัดกรอง > กดปุ่มแบบคัดกรอง
3. กรอกข้อมูลครบทุกส่วน (Arrival care needs · Vital signs · Body metric · Chief complaint ฯลฯ)
4. กดบันทึก

## Expected Result
- บันทึกสำเร็จ
- ไม่ขึ้นข้อความ "ยังไม่ทราบผลการบันทึก" หรือ error อื่น

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ข้อ 1 ของการ์ด (Prod 1 ธ.ค. 503 STATE_UNAVAILABLE)
```

### TC-SBH-4558-002 - บันทึกแบบคัดกรองจากคำขอ Walk-in ได้เมื่อกรอกเฉพาะช่องบังคับ

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4558-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > รายการผู้ป่วยนอก > เลือกแผนก > แท็บ "คำขอ Walk-in"
2. แถวผู้ป่วยรายใหม่ที่ยังไม่คัดกรอง > คอลัมน์คัดกรอง > กดปุ่มแบบคัดกรอง
3. กรอกเฉพาะช่องบังคับ (Arrival care needs)
4. กดบันทึก

## Expected Result
- บันทึกสำเร็จ
- ไม่ขึ้นข้อความ "ยังไม่ทราบผลการบันทึก" หรือ error อื่น

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Actual ของการ์ด "เป็นแม้กรอกแค่ช่องบังคับ"
```

### TC-SBH-4558-003 - ตรวจสอบสถานะคัดกรองของคำขอ Walk-in เปลี่ยนเป็นคัดกรองแล้วหลังบันทึกสำเร็จ

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4558-003
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-001 (บันทึกแบบคัดกรองสำเร็จแล้ว)
2. ปิด Drawer > ดูแถวผู้ป่วยรายนั้นในแท็บ "คำขอ Walk-in" คอลัมน์คัดกรอง

## Expected Result
- ปุ่มคัดกรองของแถวนั้นเปลี่ยนเป็นสถานะคัดกรองแล้ว (สีเขียว)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ข้อ 1 ของการ์ด "สถานะเปลี่ยนเป็นคัดกรองแล้ว"
```

### TC-SBH-4558-004 - ตรวจสอบไม่แสดงข้อความร่างถูกแก้ไขจากที่อื่นเมื่อกรอกแบบคัดกรองคนเดียว

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4558-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) เปิดหน้าจอเดียว แท็บเดียว (ไม่มีผู้อื่นเปิดคำขอเดียวกัน)
2. แท็บ "คำขอ Walk-in" > แถวผู้ป่วยที่ยังไม่คัดกรอง > กดปุ่มแบบคัดกรอง
3. กรอกข้อมูลทีละส่วนจนครบ สังเกตแถบแจ้งเตือนด้านบนฟอร์มตลอดการกรอก
4. กดบันทึก

## Expected Result
- ตลอดการกรอกและกดบันทึก ไม่ขึ้นข้อความ "ร่างถูกแก้ไขจากที่อื่น"
- กดบันทึกได้โดยไม่ต้องกด "ลองเก็บร่างอีกครั้ง"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ข้อ 2 ของการ์ด · รันพร้อม TC-001 ได้ (ผู้ป่วยรายเดียวกัน)
```

---

## TS-SBH-4558-EDG - ไม่ขึ้นร่างถูกแก้ไขจากที่อื่นในแบบคัดกรองที่มีส่วนเพิ่มตามเพศ

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4558-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / Pre-assessment
- Requirement ที่อ้างอิง: SBH-4558 — [Bug][NUR-002][Pre-assessment] - บันทึกแบบคัดกรองจากคำขอ Walk-in ไม่ได้ (503) และขึ้น "ร่างถูกแก้ไขจากที่อื่น"

วัตถุประสงค์
- ยืนยันว่าผู้ป่วยหญิง (ฟอร์มมีส่วน Female screening) ไม่ขึ้นข้อความร่างขัดกันเมื่อกรอกคนเดียว และบันทึกได้

ขอบเขต Requirement
- ไม่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" เมื่อมีผู้กรอกคนเดียว (ข้อ 2)
- บันทึกได้ (ข้อ 1)

ความเสี่ยง
- เคยพบบน SBH Dev ว่าฟอร์มผู้ป่วยหญิงขึ้นแถบ "ร่างถูกแก้ไขจากที่อื่น" โดยไม่มีปุ่ม "ลองเก็บร่างอีกครั้ง" — แก้แล้วอาจหายเฉพาะฟอร์มผู้ป่วยชาย

หมายเหตุ
- อิงตาม Expected Result ของ requirement + ข้อสังเกตจากแอปจริง (SBH Dev)
```

### TC-SBH-4558-005 - ตรวจสอบไม่แสดงข้อความร่างถูกแก้ไขจากที่อื่นเมื่อกรอกแบบคัดกรองของผู้ป่วยหญิงคนเดียว

Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4558-005
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) เปิดหน้าจอเดียว แท็บเดียว
2. แท็บ "คำขอ Walk-in" > แถวผู้ป่วยหญิงที่ยังไม่คัดกรอง > กดปุ่มแบบคัดกรอง
3. กรอกข้อมูลจนครบ รวมส่วน "Female screening general" สังเกตแถบแจ้งเตือนด้านบนฟอร์มตลอดการกรอก
4. กดบันทึก

## Expected Result
- ตลอดการกรอกและกดบันทึก ไม่ขึ้นข้อความ "ร่างถูกแก้ไขจากที่อื่น"
- บันทึกสำเร็จ

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ข้อ 2 ของการ์ด · ฟอร์มผู้ป่วยหญิงเคยขึ้นแถบนี้บน SBH Dev (ไม่มีปุ่มลองเก็บร่างอีกครั้ง)
```
