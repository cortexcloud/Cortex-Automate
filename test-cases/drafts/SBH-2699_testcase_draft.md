# Draft Test Structure — SBH-2699 [EMR] [Pre-assessment] ปรับ Route การเข้า Pre-assessment form จากหน้า คำขอ Walk-in

> สถานะ: **สร้างใน Linear แล้ว** (8 ธ.ค. 2026) — EXE SBH-4777 · HPY SBH-4778 · UHP SBH-4779 · EDG SBH-4780 · TC-001–013 = SBH-4781–4793 (Not Run · assign Suchat · สร้างด้วยบัญชี Neranchara)
> - **ผู้ใช้ยืนยันแล้ว (8 ธ.ค.):** Env SBH Dev / SBH Prod · QA Module : OPD · QA Sub-module / Feature : EMR · Additional Scope ไม่ทำ
> - การ์ดยังไม่มี Sub-Issue / TC เดิม · ไม่มีคอมเมนต์
> - ยึด Acceptance Criteria 7 ข้อ (+ Business Rules 6 ข้อ) · 1 TC = 1 พฤติกรรม · ใส่เฉพาะข้อที่จะทดสอบจริง
> - ส่วน "Additional Scope: Underlying Disease History Consistency" ยังไม่ทำ TC (ไม่อยู่ในตาราง AC) — รอผู้ใช้ตัดสิน
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 13 = **17 ใบ** (HPY 9 · UHP 2 · EDG 2)
> - ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972
> - Run Type CT (การ์ดผูก Cycle) · Version V2.10.0 (label `VERSION 2.10.0`) · Assignee: Suchat · Project: UAT#2 OPD EMR CPOE · Priority การ์ดแม่ Urgent
> - **รอผู้ใช้ยืนยัน:** Env · QA Module · QA Sub-module / Feature

Requirement: SBH-2699 — [EMR] [Pre-assessment] ปรับ Route การเข้า Pre-assessment form จากหน้า คำขอ Walk-in
URL: https://linear.app/cortexcloud/issue/SBH-2699
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Urgent · State: Testing
Assignee: Suchat Chancherngsilapakul · สร้างโดย Chalermrat (Bess) · Labels: 🍄 Improvement, For OPD Biz Sim - SBH, VERSION 2.10.0
การ์ดที่เกี่ยวข้อง: SBH-713 (ปุ่มคัดกรองใน Walk-in เดิม — Done) · SBH-2407 (form EMR ใหม่) · SBH-4558 (บั๊กบันทึกจากคำขอ Walk-in ไม่ได้ 503 บน SBH Prod — Waiting for Fixing Bugs) · SBH-2950

## AC → TC

| AC | BR | Expected ตามการ์ด | TC |
|---|---|---|---|
| 1 | 1, 2 | กดปุ่มคัดกรองใน tab คำขอ Walk-in → เปิด Pre-assessment form ของ EMR ใหม่ ของผู้ป่วยแถวนั้น | 001 · 002 |
| 2 | 1 | จากจุดนี้ ไม่เปิด Pre-assessment form เดิมอีก | 012 |
| 3 | 3 | บันทึก form ได้โดยยังไม่ลงตาราง / assign แพทย์ | 003 |
| 4 | 4 | หลังบันทึกสำเร็จ ปุ่มคัดกรองของแถวนั้นเปลี่ยนเป็น state ทำแล้ว (สีเขียว) | 004 · 010 · 011 |
| 5 | 5 | กดปุ่มคัดกรองซ้ำ → แสดงข้อมูลที่บันทึกไว้ครบ | 005 · 006 |
| 6 | 6 | ลงตารางภายหลัง → ข้อมูล Pre-assessment แสดงใน visit / EMR ไม่หาย | 007 |
| 7 | — | ปุ่ม ลงตาราง และเมนู ⋮ ทำงานเหมือนเดิม | 008 · 009 |
| — | 2 | Form ผูกกับคำขอของแถวที่กด (ข้อมูลไม่ปนแถวอื่น) | 013 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบปุ่มคัดกรองในแท็บคำขอ Walk-in เปิดแบบฟอร์ม Pre-assessment ของ EMR ใหม่ | เปิดแบบฟอร์ม "General OPD Pre-Assessment" ของ EMR ใหม่ (ส่วน Arrival care needs · Vital signs · Body metric · Chief complaint …) |
| 002 | HPY | ตรวจสอบแบบฟอร์มที่เปิดเป็นของผู้ป่วยแถวที่กดปุ่มคัดกรอง | ชื่อ / HN ในแบบฟอร์มตรงกับผู้ป่วยแถวที่กด |
| 003 | HPY | บันทึกแบบฟอร์ม Pre-assessment จากคำขอ Walk-in ได้โดยยังไม่ลงตาราง | บันทึกสำเร็จ ไม่มี error · คำขอยังอยู่ในแท็บคำขอ Walk-in |
| 004 | HPY | ตรวจสอบปุ่มคัดกรองเปลี่ยนเป็นสถานะทำแล้ว (สีเขียว) หลังบันทึกสำเร็จ | ปุ่มคัดกรองของแถวนั้นเป็นสีเขียว (ทำแล้ว) |
| 005 | HPY | แสดงข้อมูลที่บันทึกไว้ครบเมื่อกดปุ่มคัดกรองซ้ำ | ทุกช่องที่กรอกแสดงค่าที่บันทึกไว้ครบ ไม่มีช่องว่าง |
| 006 | HPY | แก้ไขข้อมูล Pre-assessment ที่บันทึกแล้วจากปุ่มคัดกรองซ้ำ | บันทึกการแก้ไขได้ · เปิดซ้ำเห็นค่าใหม่ · ปุ่มยังเป็นสีเขียว |
| 007 | HPY | แสดงข้อมูล Pre-assessment ใน EMR ของ Visit หลังลงตารางภายหลัง | EMR ของ Visit แสดงข้อมูล Pre-assessment ครบตามที่บันทึก · V/S ขึ้นที่แถบหัวผู้ป่วย · ข้อมูลไม่หาย |
| 008 | HPY | ลงตารางคำขอ Walk-in ที่ยังไม่คัดกรองได้เหมือนเดิม | ลงตารางสำเร็จ · แถวออกจากแท็บคำขอ Walk-in ไปอยู่แท็บรอเช็คอิน |
| 009 | HPY | ตรวจสอบเมนู ⋮ ของแถวคำขอ Walk-in ทำงานเหมือนเดิม | เมนู ⋮ แสดงรายการเหมือนก่อนปรับ · กดแต่ละรายการแล้วเปิดหน้า / ทำงานตามปกติ |
| 010 | UHP | บันทึกแบบฟอร์มไม่ได้เมื่อไม่กรอกช่องบังคับ | บันทึกไม่ได้ · แจ้งช่องบังคับ (Arrival care needs) |
| 011 | UHP | ตรวจสอบปุ่มคัดกรองคงสถานะยังไม่ทำเมื่อบันทึกไม่ผ่าน Form Validation | ปุ่มคัดกรองไม่เปลี่ยนเป็นสีเขียว (ยังเป็นสถานะยังไม่ทำ) |
| 012 | EDG | ตรวจสอบการกดปุ่มคัดกรองซ้ำหลังบันทึกไม่เปิดแบบฟอร์มเดิม | เปิดแบบฟอร์ม EMR ใหม่ · ไม่แสดงแบบฟอร์มเดิม (ระดับความเร่งด่วน (1)–(5)) |
| 013 | EDG | ตรวจสอบการบันทึกคัดกรองของคำขอหนึ่งไม่กระทบคำขอ Walk-in แถวอื่น | ปุ่มคัดกรองของแถวอื่นยังเป็นสถานะยังไม่ทำ · เปิดแบบฟอร์มแถวอื่นไม่มีข้อมูลของแถวแรก |

## ก่อนรันต้องรู้

- ทาง: รายการผู้ป่วยนอก (เลือกแผนก) → แท็บ "คำขอ Walk-in" → คอลัมน์ "คัดกรอง" (ไอคอน · ชื่อปุ่ม `แบบคัดกรอง`) → Drawer ข้างจอ
- ฟอร์มใหม่ = "General OPD Pre-Assessment" (`clinical-form-groups`) · ช่องบังคับ Arrival care needs · ฟอร์มเดิม = `sbh-general-opd-pre-assessment-v2` (ระดับความเร่งด่วน (1)–(5)) — ใช้แยกว่าเปิดฟอร์มไหน
- **SBH Prod:** บันทึกจากคำขอ Walk-in ได้ 503 STATE_UNAVAILABLE (`SBH-4558` Waiting for Fixing Bugs) → TC ที่ต้องบันทึก (003–007 · 012 · 013) จะ Blocked จนกว่าแก้ · SBH Dev บันทึกได้ (27 พ.ย.)
- ระหว่างกรอกอาจขึ้นแถบ "ร่างถูกแก้ไขจากที่อื่น" ทั้งที่ใช้คนเดียว (บั๊กเดิมใน `SBH-4558`) — ไม่ใช่ขอบเขตการ์ดนี้ จดเป็นข้อสังเกต
- EMR แต่ละบัญชีเลย์เอาต์ต่างกัน: Super_User มีแท็บ `General OPD Pre-Assessment` · บัญชีอื่นเห็นแท็บ "ฟอร์มคัดกรอง" = ฟอร์มเดิม (ว่าง) — เกี่ยวกับ TC 007 ดู gap ข้อ 1
- TC 003–007 รันต่อเนื่องบนคำขอเดียวกันได้ · TC 002 / 013 ต้องมีคำขอ Walk-in อย่างน้อย 2 แถว · TC 008 ใช้คำขอที่ยังไม่คัดกรอง · TC 010 / 011 ใช้คำขอใหม่ที่ยังไม่คัดกรอง
- ลงตารางต้องเลือกแพทย์ที่มีตารางตรวจ (ไม่มีตาราง = "ไม่พบตารางตรวจ") · SBH Dev ลงตารางแล้วเป็น "รอเช็คอิน"

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

Expected behavior
1. AC 6 "แสดงใน visit / EMR" — ต้องแสดงที่ไหนบ้าง · SBH Dev 27 พ.ย. บัญชีที่ไม่ใช่ Super_User แท็บ "ฟอร์มคัดกรอง" ของ EMR ยังเป็นฟอร์มเดิมและว่าง ไม่ดึงข้อมูลจากคำขอ Walk-in
2. เมนูขวา / แท็บ "ฟอร์มคัดกรอง" ใน EMR ยังเปิดฟอร์มเดิม — การ์ดเปลี่ยนเฉพาะปุ่มในแท็บคำขอ Walk-in · Visit เดียวจะมี 2 ฟอร์มคัดกรอง ตั้งใจไหม
3. คำขอที่คัดกรองด้วยฟอร์มเดิมก่อน deploy — กดปุ่มแล้วเห็นข้อมูลเดิมไหม · ปุ่มยังเป็นสีเขียวไหม
4. เมนู ⋮ มีรายการอะไรบ้าง การ์ดไม่ระบุ (TC 009 เทียบกับที่เห็นตอนรัน)
5. ลงตารางโดยยังไม่คัดกรอง — TC 008 ยึดพฤติกรรมเดิมจาก `SBH-713` (คัดกรองไม่บังคับ) ถ้าการ์ดตั้งใจให้บังคับต้องแก้ TC

Permission / role
6. role ใดกดปุ่มคัดกรอง / บันทึกได้ (พยาบาล / Super_User / แพทย์ / เวชระเบียน)

Edge cases
7. 2 คนเปิดฟอร์มของคำขอเดียวกันพร้อมกัน — ควรแจ้ง "ร่างถูกแก้ไขจากที่อื่น" หรือบันทึกทับ
8. ยกเลิกคำขอ Walk-in ที่คัดกรองแล้ว — ข้อมูล Pre-assessment จัดการอย่างไร

Additional Scope (Underlying Disease History Consistency)
9. ส่วนนี้มี business behavior ที่เทสผ่าน UI ได้ (ยืนยันโรคประจำตัว Unverified → Verified ไม่ทับกัน · แถวที่ยืนยันแล้วถูกล็อก · เพิ่ม Verified ได้อีก · บันทึกจากเวอร์ชันเก่าต้องแจ้ง conflict และเก็บร่างไว้) แต่ไม่อยู่ในตาราง AC — รอผู้ใช้ตัดสินว่าจะเพิ่ม TC หรือไม่

---

# EXE — SBH-2699

## EXE - CT - V2.10.0  (parent: SBH-2699)

Status: Ready for Testing · Labels: 🍄 Improvement, For OPD Biz Sim - SBH, VERSION 2.10.0 + QA Module : (รอยืนยัน) + QA Sub-module / Feature : (รอยืนยัน) + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: EMR / Pre-assessment — รายการผู้ป่วยนอก แท็บคำขอ Walk-in
- Requirement ที่อ้างอิง: SBH-2699 — [EMR] [Pre-assessment] ปรับ Route การเข้า Pre-assessment form จากหน้า คำขอ Walk-in
- Environment: (รอยืนยัน)
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ปุ่มคัดกรองในแท็บคำขอ Walk-in เปิด Pre-assessment form ของ EMR ใหม่ ของผู้ป่วยแถวนั้น · ไม่เปิดฟอร์มเดิม
- บันทึกได้ก่อนลงตาราง · state ปุ่ม ยังไม่ทำ / ทำแล้ว (สีเขียว) ตาม Form Validation
- เปิดซ้ำดู / แก้ไขข้อมูล · ลงตารางแล้วข้อมูลตามไปแสดงใน EMR
- ปุ่มลงตาราง และเมนู ⋮ ทำงานเหมือนเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

# Scenario และ Test Case

## TS-SBH-2699-HPY - คัดกรองคำขอ Walk-in ด้วยแบบฟอร์ม Pre-assessment ของ EMR ใหม่สำเร็จ

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2699-HPY
- Case Type: Happy
- Suffix: HPY
- Module: EMR / Pre-assessment (คำขอ Walk-in)
- Requirement ที่อ้างอิง: SBH-2699 — [EMR] [Pre-assessment] ปรับ Route การเข้า Pre-assessment form จากหน้า คำขอ Walk-in

วัตถุประสงค์
- ยืนยันว่าปุ่มคัดกรองพาไปแบบฟอร์ม EMR ใหม่ของผู้ป่วยแถวนั้น บันทึก / เปิดซ้ำ / แก้ไขได้ และข้อมูลตามไปถึง EMR หลังลงตาราง โดย flow เดิมยังใช้ได้

ขอบเขต Requirement
- AC 1 · AC 3 · AC 4 · AC 5 · AC 6 · AC 7
- BR 1 · BR 2 · BR 3 · BR 4 · BR 5 · BR 6

ความเสี่ยง
- พยาบาลคัดกรองลงฟอร์มผิดรุ่น ข้อมูลไม่ไปถึงแพทย์ใน EMR
- ข้อมูลคัดกรองหายหลังลงตาราง ต้องคัดกรองซ้ำ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2699-001 - ตรวจสอบปุ่มคัดกรองในแท็บคำขอ Walk-in เปิดแบบฟอร์ม Pre-assessment ของ EMR ใหม่

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมีคำขอ Walk-in (ยังไม่ลงตาราง · ยังไม่คัดกรอง)
2. Login ด้วย user พยาบาล > รายการผู้ป่วยนอก > แท็บ "คำขอ Walk-in"
3. กดปุ่มคัดกรอง (ไอคอน) ของแถวผู้ป่วย

## Expected Result
เปิดแบบฟอร์ม "General OPD Pre-Assessment" ของ EMR ใหม่ (ส่วน Arrival care needs · Vital signs · Body metric · Chief complaint …)

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 1 / BR 1
```

### TC-SBH-2699-002 - ตรวจสอบแบบฟอร์มที่เปิดเป็นของผู้ป่วยแถวที่กดปุ่มคัดกรอง

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: มีคำขอ Walk-in อย่างน้อย 2 แถว (ผู้ป่วยคนละราย)
2. รายการผู้ป่วยนอก > แท็บ "คำขอ Walk-in"
3. กดปุ่มคัดกรองของแถวที่ 2

## Expected Result
ชื่อ / HN ในแบบฟอร์มตรงกับผู้ป่วยแถวที่กด

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 1 / BR 2
```

### TC-SBH-2699-003 - บันทึกแบบฟอร์ม Pre-assessment จากคำขอ Walk-in ได้โดยยังไม่ลงตาราง

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมีคำขอ Walk-in (ยังไม่ลงตาราง · ยังไม่ assign แพทย์ · ยังไม่คัดกรอง)
2. รายการผู้ป่วยนอก > แท็บ "คำขอ Walk-in" > กดปุ่มคัดกรองของแถวผู้ป่วย
3. กรอก Arrival care needs · Vital signs · Body metric · Chief complaint
4. กด "บันทึก"

## Expected Result
บันทึกสำเร็จ ไม่มี error · คำขอยังอยู่ในแท็บ "คำขอ Walk-in" (ยังไม่ลงตาราง)

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 3 / BR 3
```

### TC-SBH-2699-004 - ตรวจสอบปุ่มคัดกรองเปลี่ยนเป็นสถานะทำแล้ว (สีเขียว) หลังบันทึกสำเร็จ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: บันทึกแบบฟอร์ม Pre-assessment ของคำขอ Walk-in สำเร็จแล้ว (ตาม TC-SBH-2699-003)
2. ปิด Drawer แบบฟอร์ม
3. ดูปุ่มคัดกรองของแถวผู้ป่วยในแท็บ "คำขอ Walk-in"

## Expected Result
ปุ่มคัดกรองของแถวนั้นเป็นสีเขียว (สถานะทำแล้ว)

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 4 / BR 4
```

### TC-SBH-2699-005 - แสดงข้อมูลที่บันทึกไว้ครบเมื่อกดปุ่มคัดกรองซ้ำ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: บันทึกแบบฟอร์ม Pre-assessment ของคำขอ Walk-in สำเร็จแล้ว (ตาม TC-SBH-2699-003) · จดค่าที่กรอกไว้
2. แท็บ "คำขอ Walk-in" > กดปุ่มคัดกรอง (สีเขียว) ของแถวเดิมอีกครั้ง
3. ดูข้อมูลในแบบฟอร์ม

## Expected Result
ทุกช่องที่กรอกแสดงค่าที่บันทึกไว้ครบ ไม่มีช่องว่าง

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 5 / BR 5
```

### TC-SBH-2699-006 - แก้ไขข้อมูล Pre-assessment ที่บันทึกแล้วจากปุ่มคัดกรองซ้ำ

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: บันทึกแบบฟอร์ม Pre-assessment ของคำขอ Walk-in สำเร็จแล้ว
2. แท็บ "คำขอ Walk-in" > กดปุ่มคัดกรองของแถวเดิม
3. แก้ไขค่า Vital signs (เช่น ชีพจร) > กด "บันทึก"
4. ปิดแล้วกดปุ่มคัดกรองของแถวเดิมอีกครั้ง

## Expected Result
บันทึกการแก้ไขได้ · เปิดซ้ำเห็นค่าใหม่ · ปุ่มคัดกรองยังเป็นสีเขียว

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: BR 5 (ดู / แก้ไข)
```

### TC-SBH-2699-007 - แสดงข้อมูล Pre-assessment ใน EMR ของ Visit หลังลงตารางภายหลัง

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: บันทึกแบบฟอร์ม Pre-assessment ของคำขอ Walk-in สำเร็จแล้ว · จดค่าที่กรอกไว้
2. แท็บ "คำขอ Walk-in" > กด "ลงตาราง" > เลือกแพทย์ที่มีตารางตรวจ > บันทึก
3. เปิด EMR ของ Visit ผู้ป่วยรายนี้
4. ดูข้อมูล Pre-assessment ใน EMR และแถบหัวผู้ป่วย

## Expected Result
EMR ของ Visit แสดงข้อมูล Pre-assessment ครบตามที่บันทึก · V/S ขึ้นที่แถบหัวผู้ป่วย · ข้อมูลไม่หาย

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 6 / BR 6 · จุดแสดงผลใน EMR ดู Requirement gap ข้อ 1
```

### TC-SBH-2699-008 - ลงตารางคำขอ Walk-in ที่ยังไม่คัดกรองได้เหมือนเดิม

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมีคำขอ Walk-in ที่ยังไม่คัดกรอง
2. รายการผู้ป่วยนอก > แท็บ "คำขอ Walk-in"
3. กด "ลงตาราง" ของแถวผู้ป่วย > เลือกแพทย์ที่มีตารางตรวจ > บันทึก

## Expected Result
ลงตารางสำเร็จ · แถวออกจากแท็บ "คำขอ Walk-in" ไปอยู่แท็บ "รอเช็คอิน"

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 7 · ยึดพฤติกรรมเดิมจาก `SBH-713` (คัดกรองไม่บังคับก่อนลงตาราง) — ดู Requirement gap ข้อ 5
```

### TC-SBH-2699-009 - ตรวจสอบเมนู ⋮ ของแถวคำขอ Walk-in ทำงานเหมือนเดิม

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมีคำขอ Walk-in
2. รายการผู้ป่วยนอก > แท็บ "คำขอ Walk-in"
3. กดเมนู ⋮ ท้ายแถวผู้ป่วย
4. กดแต่ละรายการในเมนู (ไม่กดรายการที่ยกเลิก / ลบข้อมูล)

## Expected Result
เมนู ⋮ แสดงรายการเหมือนก่อนปรับ · กดแต่ละรายการแล้วเปิดหน้า / ทำงานตามปกติ

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 7 · รายการในเมนูการ์ดไม่ระบุ — ดู Requirement gap ข้อ 4
```

## TS-SBH-2699-UHP - บันทึกแบบฟอร์ม Pre-assessment จากคำขอ Walk-in ไม่ผ่าน Form Validation

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2699-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: EMR / Pre-assessment (คำขอ Walk-in)
- Requirement ที่อ้างอิง: SBH-2699 — [EMR] [Pre-assessment] ปรับ Route การเข้า Pre-assessment form จากหน้า คำขอ Walk-in

วัตถุประสงค์
- ยืนยันว่าบันทึกไม่ผ่าน Form Validation ของฟอร์มใหม่แล้วบันทึกไม่ได้ และปุ่มคัดกรองไม่เปลี่ยนเป็นทำแล้ว

ขอบเขต Requirement
- AC 4
- BR 4

ความเสี่ยง
- ปุ่มขึ้นสีเขียวทั้งที่คัดกรองไม่ครบ พยาบาลเข้าใจว่าคัดกรองแล้ว

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2699-010 - บันทึกแบบฟอร์มไม่ได้เมื่อไม่กรอกช่องบังคับ

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-010
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมีคำขอ Walk-in ที่ยังไม่คัดกรอง
2. แท็บ "คำขอ Walk-in" > กดปุ่มคัดกรองของแถวผู้ป่วย
3. กรอก Vital signs แต่ไม่เลือก Arrival care needs (ช่องบังคับ)
4. กด "บันทึก"

## Expected Result
บันทึกไม่ได้ · แจ้งช่องบังคับ Arrival care needs

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: BR 4 (Form Validation ของ form ใหม่) · เทคนิค: EP — กลุ่มค่าผิด (ช่องบังคับว่าง 1 ช่อง)
```

### TC-SBH-2699-011 - ตรวจสอบปุ่มคัดกรองคงสถานะยังไม่ทำเมื่อบันทึกไม่ผ่าน Form Validation

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-011
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: กดบันทึกแบบฟอร์มแล้วไม่ผ่าน Form Validation (ตาม TC-SBH-2699-010)
2. ปิด Drawer แบบฟอร์ม
3. ดูปุ่มคัดกรองของแถวผู้ป่วยในแท็บ "คำขอ Walk-in"

## Expected Result
ปุ่มคัดกรองไม่เปลี่ยนเป็นสีเขียว (ยังเป็นสถานะยังไม่ทำ)

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 4 / BR 4
```

## TS-SBH-2699-EDG - เปิดซ้ำและหลายคำขอ Walk-in ยังใช้แบบฟอร์ม EMR ใหม่และผูกถูกแถว

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2699-EDG
- Case Type: Edge
- Suffix: EDG
- Module: EMR / Pre-assessment (คำขอ Walk-in)
- Requirement ที่อ้างอิง: SBH-2699 — [EMR] [Pre-assessment] ปรับ Route การเข้า Pre-assessment form จากหน้า คำขอ Walk-in

วัตถุประสงค์
- ยืนยันว่าเปิดซ้ำหลังบันทึกไม่ย้อนไปฟอร์มเดิม และข้อมูลคัดกรองของแต่ละคำขอไม่ปนกัน

ขอบเขต Requirement
- AC 2
- BR 1 · BR 2

ความเสี่ยง
- เปิดซ้ำแล้วได้ฟอร์มเดิม ข้อมูลแยก 2 ที่
- ข้อมูลคัดกรองไปผูกผิดผู้ป่วย

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2699-012 - ตรวจสอบการกดปุ่มคัดกรองซ้ำหลังบันทึกไม่เปิดแบบฟอร์มเดิม

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-012
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: บันทึกแบบฟอร์ม Pre-assessment ของคำขอ Walk-in สำเร็จแล้ว (ปุ่มสีเขียว)
2. โหลดหน้ารายการผู้ป่วยนอกใหม่ > แท็บ "คำขอ Walk-in"
3. กดปุ่มคัดกรองของแถวเดิม

## Expected Result
เปิดแบบฟอร์ม EMR ใหม่ (General OPD Pre-Assessment) · ไม่แสดงแบบฟอร์มเดิม (ระดับความเร่งด่วน (1)–(5))

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: AC 2 / BR 1 · เทคนิค: State Transition — สถานะทำแล้ว → เปิดซ้ำ
```

### TC-SBH-2699-013 - ตรวจสอบการบันทึกคัดกรองของคำขอหนึ่งไม่กระทบคำขอ Walk-in แถวอื่น

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2699-013
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: มีคำขอ Walk-in อย่างน้อย 2 แถว ยังไม่คัดกรองทั้งคู่
2. แท็บ "คำขอ Walk-in" > กดปุ่มคัดกรองของแถว A > กรอกข้อมูล > บันทึก
3. ดูปุ่มคัดกรองของแถว B
4. กดปุ่มคัดกรองของแถว B

## Expected Result
ปุ่มคัดกรองของแถว B ยังเป็นสถานะยังไม่ทำ · แบบฟอร์มแถว B ไม่มีข้อมูลของแถว A

## Test Result : (Env: …) (Status)

## Test Result : (Env: …) (Status)

หมายเหตุ: BR 2
```
