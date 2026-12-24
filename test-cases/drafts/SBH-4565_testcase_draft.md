# Draft Test Structure — SBH-4565

> สถานะ: **สร้างใน Linear แล้ว (22 ธ.ค. 2026) · รันบน SBH Dev ครบ 6 TC ผ่านทั้งหมด (22–23 ธ.ค.) = Done on dev-x · SBH Prod ยังไม่รัน** — EXE SBH-5312 → HPY SBH-5313 · EDG SBH-5314 (ห้ามสร้างซ้ำ)
>   - TC 001–005 = SBH-5315–5319 (ใต้ HPY) · TC 006 = SBH-5320 (ใต้ EDG) · Not Run · assign Suchat · สร้างด้วยบัญชี Suticha M.
>   - Env SBH Dev / SBH Prod · QA Module : Appointment · Sub-module : Lab Task List
> - การ์ดยังไม่มี EXE / Scenario / TC เดิม · Sub-Issue มีแค่งาน Dev SBH-4866 (cortex-api · Done)
> - คอมเมนต์ Dev (Therdsuk 14 ธ.ค.): **ข้อ 2 แก้แล้ว** (cortex-api main `22be96706` อยู่ใน build ตั้งแต่ `v2.10.0-202612011116` · Prod ยังเป็น `v2.10.0-202611260031` จึงยังไม่มี fix) · **ข้อ 1** แก้ที่ SBH-4866 (Done) — ขึ้นเฉพาะ X-ray ที่ผูกนัดรังสี
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบเดียวกับ SBH-4566
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 6 = **9 ใบ** (HPY 5 · EDG 1)
> - Run Type RT (การ์ดบั๊ก Retest) · Version V2.10.0 (label `VERSION 2.10.0`) · Assignee: Suchat · Project: - (การ์ดแม่ไม่มี Project)

Requirement: SBH-4565 — [Bug][REG-005][Appointment][Lab] - Order ล่วงหน้าที่ผูกกับนัด: X-ray ไม่ขึ้นในนัด และ Lab ไม่เกิด Task ที่ห้อง Lab
URL: https://linear.app/cortexcloud/issue/SBH-4565
Team: SBH Project · State: Testing · Cycle: ไม่มี
Labels: VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG
Assignee: Suchat Chancherngsilapakul

สิ่งที่การ์ดกำหนด
1. ข้อ 1 Expected: นัดแสดง Order ครบทั้ง Lab และ X-ray
   Actual: สร้างนัดพร้อม Order ล่วงหน้า Lab + X-ray → ประวัติการนัดหมาย → กางแถวนัดมีแค่ LAB · ส่วนนัดหมายรังสี "ไม่มีรายการที่สั่ง"
2. ข้อ 2 Expected: มีงานในแท็บรอเช็คอินของห้อง Lab
   Actual: สั่ง Lab ล่วงหน้าผูกกับนัด → เปิด Visit → ห้อง Lab ค้นด้วย HN → แท็บรอเช็คอินไม่มีงาน เช็คอินไม่ได้
3. Technical: ทดสอบ 01/12/2569 · Order LAB0000001 / IMG0000194 · HN 6905200 · ข้อ 2 พบ HN 6905200 (V6912015601) และ HN 6905201 (V6912015605)
4. คอมเมนต์ Dev ข้อ 2: นัด Lab 01:00 เวลาไทย (30/11 18:00 UTC) ถูกนับเป็นวันก่อน จึงไม่ขึ้นในหน้าเปิด Visit · นัดตั้งแต่ 07:00 ขึ้นไปไม่โดน
5. SBH-4866 (ข้อ 1): X-ray ที่ผูกนัดรังสีวันเดียวกันต้องขึ้น · X-ray วันนี้ที่ไม่จองนัดรังสีไม่ขึ้นเหมือนเดิม
6. Environment ในการ์ด: SBH Prod · User1 (Super_User) · Station-OPD BizSim(New) REG-005

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบแถวนัดในประวัติการนัดหมายแสดง Order ล่วงหน้าทั้ง Lab และ X-ray | กางแถวนัดแล้วเห็นทั้ง Lab และ X-ray |
| 002 | HPY | ตรวจสอบส่วนนัดหมายรังสีแสดง X-ray ที่สั่งล่วงหน้าผูกกับนัด | ส่วนนัดหมายรังสีมีรายการ X-ray · ไม่ขึ้น "ไม่มีรายการที่สั่ง" |
| 003 | HPY | ตรวจสอบ Lab ที่สั่งล่วงหน้าผูกกับนัด (นัด 01:00 น.) แสดงในหน้าเปิด Visit | หน้าเปิด Visit แสดงรายการ Lab ที่สั่งล่วงหน้า |
| 004 | HPY | ตรวจสอบงาน Lab ที่สั่งล่วงหน้าขึ้นแท็บรอเช็คอินของห้อง Lab หลังเปิด Visit | แท็บรอเช็คอินของห้อง Lab มีงานของผู้ป่วย (ไม่เป็น 0) |
| 005 | HPY | เช็คอินงาน Lab ที่สั่งล่วงหน้าจากแท็บรอเช็คอินได้ | มีปุ่มเช็คอิน · กดแล้วงานย้ายออกจากแท็บรอเช็คอินไปขั้นถัดไป |
| 006 | EDG | ตรวจสอบ Lab ที่สั่งล่วงหน้าผูกกับนัดเวลา 07:00 น. ยังเกิดงานรอเช็คอินตามเดิม | แท็บรอเช็คอินของห้อง Lab มีงานของผู้ป่วย (ไม่พังหลังแก้) |

| ข้อในการ์ด | TC |
|---|---|
| ข้อ 1 — นัดแสดง Order ครบทั้ง Lab และ X-ray | 001 |
| ข้อ 1 — ส่วนนัดหมายรังสีต้องไม่ว่าง | 002 |
| ข้อ 2 — Lab ล่วงหน้าขึ้นหน้าเปิด Visit (สาเหตุตามคอมเมนต์ Dev) | 003 |
| ข้อ 2 — มีงานในแท็บรอเช็คอินของห้อง Lab | 004 |
| ข้อ 2 — Actual "เช็คอินไม่ได้" → ต้องเช็คอินได้ | 005 |
| ข้อ 2 — ค่าขอบ 07:00 น. (Dev: ไม่โดนบั๊กอยู่แล้ว ต้องไม่พังหลังแก้) | 006 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- บัญชี User1 (Super_User) ตามการ์ด
- TC 001–002: ผู้ป่วย UAT ใหม่ 1 ราย · แพทย์ทำนัดวันนี้ พร้อม Order ล่วงหน้า Lab 1 รายการ + X-ray 1 รายการ (X-ray ผูกนัดรังสีวันเดียวกัน ผ่านปุ่มปฏิทินช่อง "ห้องตรวจ" → เลือกห้อง Imaging)
- TC 003–005: ผู้ป่วย UAT อีก 1 ราย · แพทย์ทำนัดวันนี้ เวลา **01:00 น.** พร้อม Order ล่วงหน้า Lab · เปิด Visit ตามนัดหลัง 07:00 น. (ตามเคสการ์ด เปิด 15:17)
- TC 006: ผู้ป่วย UAT อีก 1 ราย · เหมือน TC 003 แต่นัดเวลา **07:00 น.**
- ล้างข้อมูล: ยกเลิก Order / งาน Lab / งานรังสี ก่อนปิด Visit เสมอ

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior (ข้อ 1): X-ray วันนี้ที่ไม่จองนัดรังสี Dev บอกว่า "ยังไม่ขึ้นเหมือนเดิม" — การ์ดไม่บอกว่าควรขึ้นไหม ไม่ทำ TC
2. Expected behavior (ข้อ 1): Order ล่วงหน้าที่ผูกกับนัดหมอวันอื่น (ไม่ใช่วันนี้) ต้องแสดงอย่างไร — การ์ดทดสอบแต่นัดวันนี้
3. Edge cases (ข้อ 2): ค่าขอบเวลานัดรอบเที่ยงคืนไทย (00:00 / 06:59) — การ์ดยกเคส 01:00 เท่านั้น ใช้ 01:00 เป็นตัวแทนช่วง 00:00–06:59
4. Edge cases (ข้อ 2): ผู้ป่วยที่เช็คอินคลินิกแล้ว (HN 6905201) งานควรขึ้นแท็บรอเช็คอินไหม — การ์ดไม่บอก Expected แยก
5. Permission / role: การ์ดทดสอบด้วย User1 (Super_User) เท่านั้น · ไม่ระบุบัญชีห้อง Lab / ห้องรังสี
6. Environment: Prod ยังเป็น build ก่อน fix ข้อ 2 → TC 003–005 บน SBH Prod คาดว่า Failed จนกว่า deploy

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: -
Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG) + QA Module (รอยืนยัน) + QA Sub-module / Feature (รอยืนยัน) + QA Run : Retest + QA › Suchart ( Jame )

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: Appointment / Lab / Imaging
- Requirement ที่อ้างอิง: SBH-4565 — [Bug][REG-005][Appointment][Lab] - Order ล่วงหน้าที่ผูกกับนัด: X-ray ไม่ขึ้นในนัด และ Lab ไม่เกิด Task ที่ห้อง Lab
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- Order ล่วงหน้าที่ผูกกับนัด แสดงครบทั้ง Lab และ X-ray ในประวัติการนัดหมาย
- Lab ที่สั่งล่วงหน้าผูกกับนัด (รวมนัดช่วงหลังเที่ยงคืนก่อน 07:00 น.) ขึ้นหน้าเปิด Visit และเกิดงานรอเช็คอินที่ห้อง Lab เช็คอินได้

หมายเหตุ
- สร้างจาก Expected Result ของ requirement (SBH-4565) โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4565-HPY - Order ล่วงหน้าที่ผูกกับนัดแสดงครบและเกิดงานรอเช็คอินที่ห้อง Lab

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4565-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Appointment / Lab / Imaging
- Requirement ที่อ้างอิง: SBH-4565 — [Bug][REG-005][Appointment][Lab] - Order ล่วงหน้าที่ผูกกับนัด: X-ray ไม่ขึ้นในนัด และ Lab ไม่เกิด Task ที่ห้อง Lab

วัตถุประสงค์
- ยืนยันว่า Order ล่วงหน้าที่ผูกกับนัดแสดงครบทั้ง Lab และ X-ray ในนัด และ Lab ที่สั่งล่วงหน้าเกิดงานรอเช็คอินที่ห้อง Lab ที่เช็คอินได้

ขอบเขต Requirement
- ประวัติการนัดหมาย: แถวนัดและส่วนนัดหมายรังสี
- หน้าเปิด Visit และแท็บรอเช็คอินของห้อง Lab

ความเสี่ยง
- ผู้ป่วยมาตามนัดแต่ห้อง Lab เช็คอินไม่ได้ ต้องสั่ง Lab ใหม่ / ผู้ป่วยรอนาน
- X-ray ที่สั่งล่วงหน้าหายจากนัด ทำให้ไม่รู้ว่าต้องไปตรวจ

หมายเหตุ
- อิงตาม Expected Result ของ requirement ข้อ 1 และ 2 + คอมเมนต์ Dev (SBH-4866 · COR-6030)
```

### TC-SBH-4565-001 - ตรวจสอบแถวนัดในประวัติการนัดหมายแสดง Order ล่วงหน้าทั้ง Lab และ X-ray

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4565-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > สร้างนัดพบแพทย์วันนี้พร้อม Order ล่วงหน้า Lab 1 รายการ + X-ray 1 รายการ (X-ray ผูกนัดรังสี) > บันทึกนัด
2. เมนูรายการ Order ล่วงหน้า > ตรวจว่ามีทั้ง 2 รายการ
3. เปิดประวัติการนัดหมายของผู้ป่วย > กางแถวนัด

## Expected Result
- แถวนัดที่กางแสดง Order ครบทั้ง Lab และ X-ray

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Actual ในการ์ด กางแถวนัดมีแค่ LAB (Prod 1 ธ.ค. HN 6905200 · LAB0000001 / IMG0000194) · แก้ที่ SBH-4866
```

### TC-SBH-4565-002 - ตรวจสอบส่วนนัดหมายรังสีแสดง X-ray ที่สั่งล่วงหน้าผูกกับนัด

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4565-002
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-001 > ประวัติการนัดหมาย > กางแถวนัด
2. ดูส่วนนัดหมายรังสี

## Expected Result
- ส่วนนัดหมายรังสีแสดงรายการ X-ray ที่สั่งล่วงหน้า
- ไม่ขึ้นข้อความ "ไม่มีรายการที่สั่ง"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Actual ในการ์ด ส่วนนัดหมายรังสีขึ้น "ไม่มีรายการที่สั่ง"
```

### TC-SBH-4565-003 - ตรวจสอบ Lab ที่สั่งล่วงหน้าผูกกับนัด (นัด 01:00 น.) แสดงในหน้าเปิด Visit

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4565-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > สร้างนัดพบแพทย์วันนี้เวลา 01:00 น. พร้อม Order ล่วงหน้า Lab 1 รายการ > บันทึกนัด
2. เวชระเบียน > ค้น HN > เปิดแผงเปิด Visit (หลัง 07:00 น.)
3. ดูรายการในแผงเปิด Visit

## Expected Result
- แผงเปิด Visit แสดงรายการ Lab ที่สั่งล่วงหน้าผูกกับนัด

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: สาเหตุตามคอมเมนต์ Dev — นับ "วันนี้" ตาม UTC ทำให้นัด 01:00 เวลาไทยถูกนับเป็นวันก่อน (แก้ COR-6030 · Prod ยังไม่มี fix)
```

### TC-SBH-4565-004 - ตรวจสอบงาน Lab ที่สั่งล่วงหน้าขึ้นแท็บรอเช็คอินของห้อง Lab หลังเปิด Visit

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4565-004
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-003 > เปิด Visit ตามนัด
2. ห้อง Lab > ค้น HN
3. ดูแท็บรอเช็คอิน

## Expected Result
- แท็บรอเช็คอินของห้อง Lab มีงานของผู้ป่วย (ไม่เป็น 0)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Actual ในการ์ด Order อยู่แค่แท็บนัดหมายของห้อง Lab ไม่ขึ้นแท็บรอเช็คอิน (HN 6905200 · V6912015601)
```

### TC-SBH-4565-005 - เช็คอินงาน Lab ที่สั่งล่วงหน้าจากแท็บรอเช็คอินได้

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4565-005
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-004 > ห้อง Lab > แท็บรอเช็คอิน > ค้น HN
2. กดเช็คอินในแถวงาน Lab

## Expected Result
- มีปุ่มเช็คอินในแถวงาน Lab
- กดแล้วงานย้ายออกจากแท็บรอเช็คอินไปขั้นถัดไป

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Actual ในการ์ด "ไม่มีปุ่มให้ทำต่อ" จึงเช็คอินไม่ได้
```

---

## TS-SBH-4565-EDG - Lab ที่สั่งล่วงหน้าผูกกับนัดเวลา 07:00 น. (ค่าขอบวันตามเวลา UTC)

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4565-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Appointment / Lab
- Requirement ที่อ้างอิง: SBH-4565 — [Bug][REG-005][Appointment][Lab] - Order ล่วงหน้าที่ผูกกับนัด: X-ray ไม่ขึ้นในนัด และ Lab ไม่เกิด Task ที่ห้อง Lab

วัตถุประสงค์
- ยืนยันว่าการแก้เรื่องนับวันตามเวลาไทย ไม่ทำให้นัด Lab เวลา 07:00 น. (ขอบวันของ UTC) เสียการเกิดงานรอเช็คอิน

ขอบเขต Requirement
- งานรอเช็คอินของห้อง Lab สำหรับนัดเวลา 07:00 น.

ความเสี่ยง
- แก้การแปลงเวลาแล้วนัดช่วงขอบวันพังแทน

หมายเหตุ
- อิงตามคอมเมนต์ Dev ข้อ 2 (นัดตั้งแต่ 07:00 น. ขึ้นไปไม่โดนบั๊ก) · เทคนิค BVA
```

### TC-SBH-4565-006 - ตรวจสอบ Lab ที่สั่งล่วงหน้าผูกกับนัดเวลา 07:00 น. ยังเกิดงานรอเช็คอินตามเดิม

Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4565-006
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 > สร้างนัดพบแพทย์วันนี้เวลา 07:00 น. พร้อม Order ล่วงหน้า Lab 1 รายการ > บันทึกนัด
2. เวชระเบียน > เปิด Visit ตามนัด
3. ห้อง Lab > ค้น HN > แท็บรอเช็คอิน

## Expected Result
- แท็บรอเช็คอินของห้อง Lab มีงานของผู้ป่วย

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: เทคนิค: BVA — นัดเวลา 07:00 น. = ขอบวันตามเวลา UTC · Dev ระบุว่านัด 07:00 น. ขึ้นไปไม่โดนบั๊ก ตรวจว่าไม่พังหลังแก้
```
