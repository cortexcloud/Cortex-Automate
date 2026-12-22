# Draft Test Structure — SBH-4566

> สถานะ: **สร้างใน Linear แล้ว (21 ธ.ค. 2026) · ยังไม่รัน** — EXE SBH-5297 (`EXE - RT - V2.10.0`) → HPY SBH-5298 · EDG SBH-5299 (ห้ามสร้างซ้ำ)
>   - TC 001–006 = SBH-5300 / 5301 / 5302 / 5303 / 5304 / 5305 · Not Run · assign Suchat · สร้างด้วยบัญชี Suticha M. (ผู้ใช้เลือก "สร้างเลย assign ผม")
>   - ผู้ใช้ยืนยัน "สร้างได้ ตามที่แนะนำ": Env SBH Dev / SBH Prod · QA Module : Radiology · Sub-module CPOE
> - การ์ดยังไม่มี EXE / Scenario / TC เดิม · Sub-Issue มีแค่งาน Dev SBH-5069 (cortex-api)
> - คอมเมนต์ Dev (Therdsuk 16 + 18 ธ.ค.): **ข้อ 2 แก้แล้ว** (cortex-api PR #3794 merge main 8da0ef997) · **ข้อ 1 ยังไม่แก้** — Dev บอกว่าตั้งใจเปลี่ยนเป็น today ตาม NUH-2229 รอผู้แจ้งยืนยันว่าจะให้คง "วันอื่น" ไหม
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 6 = **9 ใบ** (HPY 4 · EDG 2)
> - Run Type RT (การ์ดบั๊ก Retest) · Version V2.10.0 (label `VERSION 2.10.0`) · Assignee: Suchat · Project: - (การ์ดแม่ไม่มี Project)
> - ผู้ใช้ตอบ 21 ธ.ค.: ข้อ 1 (TC 005–006) **"เก็บไว้ตามการ์ด"**
> - **รอผู้ใช้ยืนยัน:** Env · QA Module · QA Sub-module / Feature · แล้วรอ "สร้างได้"

Requirement: SBH-4566 — [Bug][REG-006][CPOE][Imaging] - X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ถูกส่งเป็น today และยืนยันนัดรังสีก่อนเปิด Visit แล้วไม่เกิด Task
URL: https://linear.app/cortexcloud/issue/SBH-4566
Project: - · Team: SBH Project · Priority: High · State: Testing · Cycle: ไม่มี
Labels: VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG
Assignee: Suchat Chancherngsilapakul · สร้างโดย Neranchara

สิ่งที่การ์ดกำหนด
1. ข้อ 1 Expected: X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ ต้องคงประเภท "วันอื่น" เหมือน Lab / ยา / หัตถการ
   Actual: สั่ง X-ray → "วันอื่น" → ตรวจตารางห้องตรวจ → เลือกวันนี้ → เพิ่มลงตะกร้า · ฟอร์มยังเป็น "วันอื่น" แต่ส่ง `today` และคิดใน "รวมค่าใช้จ่าย (วันนี้)"
2. ข้อ 2 Expected: หลังเปิด Visit ต้องมีงานในแท็บรอ Check-in ของห้องรังสี แม้ยืนยันนัดก่อน
   Actual: ห้องรังสียืนยันนัด → เปิด Visit → เช็คอินคลินิก → รอ Check-in เป็น 0 · งานค้างแท็บนัดหมาย ไม่มีปุ่มให้ทำต่อ
3. Technical: ข้อ 1 payload `requestType: "today"` (HN 6905199 · IMG0000194) · ข้อ 2 สถานะนัด BOOKED (HN 6905201) · เปิด Visit ก่อนยืนยันนัด งานขึ้นและเช็คอินได้ (HN 6905200 คิว I002)
4. คอมเมนต์ Dev ข้อ 2: X-ray ที่นัดไว้วันนี้หายจากหน้าเปิด Visit จึงไม่เกิด Task → หลังแก้ "X-ray ที่นัดรังสีไว้วันนี้จะขึ้นในหน้าเปิด Visit และเกิด Task รอ Check-in"
5. Environment ในการ์ด: SBH Prod · User1 (Super_User) · Station-OPD BizSim(New) REG-006 · ทดสอบ 01/12/2569

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบรายการ X-ray ที่ห้องรังสียืนยันนัดแล้วแสดงในหน้าเปิด Visit ตามนัด | แผงเปิด Visit แสดงรายการ X-ray ที่นัดไว้วันนี้ (ไม่หายจากแผง) |
| 002 | HPY | ตรวจสอบงาน X-ray ขึ้นแท็บรอ Check-in ของห้องรังสี เมื่อยืนยันนัดก่อนเปิด Visit | แท็บรอ Check-in ของห้องรังสีมีงาน X-ray ของผู้ป่วย (ไม่เป็น 0) · ไม่ค้างอยู่แท็บนัดหมาย |
| 003 | HPY | เช็คอินงาน X-ray ที่ยืนยันนัดก่อนเปิด Visit จากแท็บรอ Check-in ได้ | มีปุ่ม "เช็คอิน" · กดแล้วได้คิวรังสี (I…) และงานย้ายออกจากแท็บรอ Check-in |
| 004 | HPY | ตรวจสอบงาน X-ray ขึ้นแท็บรอ Check-in เมื่อเปิด Visit ก่อนยืนยันนัดรังสี | แท็บรอ Check-in ของห้องรังสีมีงาน X-ray ของผู้ป่วย (ลำดับเดิมยังใช้ได้หลังแก้) |
| 005 | EDG | ตรวจสอบประเภท X-ray ยังเป็น "วันอื่น" หลังเพิ่มลงตะกร้า เมื่อเลือกวันที่นัดเป็นวันนี้ | รายการ X-ray ในตะกร้าเป็นประเภท "วันอื่น" ไม่ถูกเปลี่ยนเป็นวันนี้ (today) |
| 006 | EDG | ตรวจสอบค่า X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ไม่ถูกนับใน "รวมค่าใช้จ่าย (วันนี้)" | ยอด "รวมค่าใช้จ่าย (วันนี้)" ไม่รวมราคา X-ray รายการนี้ |

| ข้อในการ์ด | TC |
|---|---|
| ข้อ 2 — X-ray ที่นัดวันนี้ขึ้นในหน้าเปิด Visit (สาเหตุตามคอมเมนต์ Dev) | 001 |
| ข้อ 2 — หลังเปิด Visit ต้องมีงานในแท็บรอ Check-in แม้ยืนยันนัดก่อน | 002 |
| ข้อ 2 — Actual "ไม่มีปุ่มให้ทำต่อ" → ต้องทำต่อ (เช็คอิน) ได้ | 003 |
| ข้อ 2 — Technical "เปิด Visit ก่อนยืนยันนัด งานขึ้น" (ลำดับเดิมต้องไม่พังหลังแก้) | 004 |
| ข้อ 1 — คงประเภท "วันอื่น" | 005 |
| ข้อ 1 — ไม่คิดใน "รวมค่าใช้จ่าย (วันนี้)" | 006 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- บัญชี User1 (Super_User) ตามการ์ด
- TC 001–003: ผู้ป่วย UAT ใหม่ 1 ราย → Visit ครั้งก่อน → แพทย์ทำนัดวันนี้พร้อม Order ล่วงหน้า X-ray (ผ่านปุ่มปฏิทินช่อง "ห้องตรวจ" → เลือกห้อง Imaging) → ปิด Visit ครั้งก่อน → **ห้องรังสียืนยันนัดก่อน** (แท็บคำขอนัดหมาย → นัดหมายห้องตรวจ → ยืนยันนัดหมาย) → เปิด Visit ตามนัด → เช็คอินคลินิก · ทั้ง 3 TC ใช้ผู้ป่วยรายเดียวกันต่อกัน
- TC 004: ผู้ป่วย UAT อีก 1 ราย เตรียมเหมือนกัน แต่ **เปิด Visit ตามนัดก่อน** แล้วห้องรังสีค่อยยืนยันนัด
- TC 005–006: ผู้ป่วย UAT ที่มี Visit OPD เปิดอยู่ · แพทย์สั่ง X-ray ใน CPOE · ไม่ต้องกดส่งคำสั่ง (ตรวจที่ตะกร้า)
- ล้างข้อมูล: ยกเลิก Order / งานรังสีก่อนปิด Visit เสมอ (ปิด Visit แล้วปฏิเสธงานรังสีได้ 409 ChargeAlreadyBilled)

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior (ข้อ 1): Dev แจ้งว่าเปลี่ยนเป็น today **ตั้งใจ** ตาม `NUH-2229` (รองรับนัดรังสีวันเดียวกัน) และรอผู้แจ้งยืนยัน — ถ้าทีมยืนยันพฤติกรรมของ Dev, TC 005–006 ต้องตัดหรือเปลี่ยน Expected
2. Expected behavior (ข้อ 1): การ์ดเขียน "เหมือน Lab / ยา / หัตถการ" แต่ Technical บอกว่ารอบนี้ยังไม่ได้เทียบกับ Lab / ยา / หัตถการ — ไม่ได้ทำ TC เทียบ 3 ประเภทนี้
3. Expected behavior (ข้อ 1): ยังไม่กดส่งคำสั่ง (Technical) — หลังส่งคำสั่งจริง นัดรังสี / ค่าใช้จ่ายควรเป็นอย่างไร การ์ดไม่บอก
4. Edge cases (ข้อ 2): ยืนยันนัดแล้วแต่ไม่เช็คอินคลินิก งานควรขึ้นไหม — การ์ดทดสอบพร้อมเช็คอินคลินิกเสมอ
5. Edge cases (ข้อ 2): นัดรังสีวันอื่น (ไม่ใช่วันนี้) ยืนยันก่อน แล้วมาเปิด Visit วันนั้น — การ์ดทดสอบเฉพาะนัดวันนี้
6. Permission / role: การ์ดทดสอบด้วย User1 (Super_User) เท่านั้น · ไม่ระบุบัญชีห้องรังสี / เวชระเบียน

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: -
Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG) + QA Module : Radiology (รอยืนยัน) + QA Sub-module / Feature : CPOE (รอยืนยัน) + QA Run : Retest + QA › Suchart ( Jame )

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: Imaging / CPOE / เปิด Visit
- Requirement ที่อ้างอิง: SBH-4566 — [Bug][REG-006][CPOE][Imaging] - X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ถูกส่งเป็น today และยืนยันนัดรังสีก่อนเปิด Visit แล้วไม่เกิด Task
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ยืนยันนัดรังสีก่อนเปิด Visit แล้ว X-ray ขึ้นในหน้าเปิด Visit และเกิดงานรอ Check-in ที่เช็คอินได้
- ลำดับเปิด Visit ก่อนยืนยันนัดรังสียังเกิดงานตามเดิม
- X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ คงประเภท "วันอื่น" และไม่คิดในค่าใช้จ่ายวันนี้

หมายเหตุ
- สร้างจาก Expected Result ของ requirement (SBH-4566) โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4566-HPY - ยืนยันนัดรังสีก่อนหรือหลังเปิด Visit แล้วเกิดงานรอ Check-in ที่ห้องรังสี

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4566-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Imaging / เปิด Visit
- Requirement ที่อ้างอิง: SBH-4566 — [Bug][REG-006][CPOE][Imaging] - X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ถูกส่งเป็น today และยืนยันนัดรังสีก่อนเปิด Visit แล้วไม่เกิด Task

วัตถุประสงค์
- ยืนยันว่า X-ray ที่ห้องรังสียืนยันนัดไว้วันนี้ ขึ้นในหน้าเปิด Visit และเกิดงานรอ Check-in ที่ห้องรังสีเช็คอินได้ ไม่ว่ายืนยันนัดก่อนหรือหลังเปิด Visit

ขอบเขต Requirement
- X-ray ที่นัดวันนี้แสดงในหน้าเปิด Visit
- ยืนยันนัดก่อนเปิด Visit → งานขึ้นแท็บรอ Check-in และเช็คอินได้
- เปิด Visit ก่อนยืนยันนัด → งานขึ้นแท็บรอ Check-in เหมือนเดิม

ความเสี่ยง
- ผู้ป่วยมาตามนัดรังสีแต่ห้องรังสีเช็คอินไม่ได้ ต้องสั่ง X-ray ใหม่ / ผู้ป่วยรอนาน
- การแก้ API รวมรายการ X-ray ของหน้าเปิด Visit ทำให้ลำดับเดิม (เปิด Visit ก่อน) พัง

หมายเหตุ
- อิงตาม Expected Result ของ requirement ข้อ 2 + คอมเมนต์ Dev (SBH-5069)
```

### TC-SBH-4566-001 - ตรวจสอบรายการ X-ray ที่ห้องรังสียืนยันนัดแล้วแสดงในหน้าเปิด Visit ตามนัด

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4566-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เตรียมผู้ป่วยที่แพทย์ทำนัดวันนี้พร้อม Order ล่วงหน้า X-ray และปิด Visit ครั้งก่อนแล้ว
2. ห้องรังสี > แท็บคำขอนัดหมาย > ค้น HN > กด "นัดหมายห้องตรวจ" > "ยืนยันนัดหมาย"
3. เวชระเบียน > ค้น HN > เปิดแผงเปิด Visit
4. ดูรายการในแผงเปิด Visit

## Expected Result
- แผงเปิด Visit แสดงรายการ X-ray ที่นัดไว้วันนี้ (ไม่หายจากแผงหลังห้องรังสียืนยันนัด)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: สาเหตุตามคอมเมนต์ Dev — X-ray ที่นัดไว้วันนี้หายจากหน้าเปิด Visit (แก้ใน cortex-api PR #3794)
```

### TC-SBH-4566-002 - ตรวจสอบงาน X-ray ขึ้นแท็บรอ Check-in ของห้องรังสี เมื่อยืนยันนัดก่อนเปิด Visit

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4566-002
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-001 (ห้องรังสียืนยันนัดแล้ว) > เปิด Visit ตามนัด
2. เช็คอินคลินิก
3. ห้องรังสี > แท็บรอ Check-in > ค้น HN

## Expected Result
- แท็บรอ Check-in มีงาน X-ray ของผู้ป่วย (ไม่เป็น 0)
- งานไม่ค้างอยู่แท็บนัดหมาย

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ขั้นตาม Actual ในการ์ด (ยืนยันนัด → เปิด Visit → เช็คอินคลินิก) · Prod 1 ธ.ค. HN 6905201 รอ Check-in เป็น 0 สถานะนัด BOOKED
```

### TC-SBH-4566-003 - เช็คอินงาน X-ray ที่ยืนยันนัดก่อนเปิด Visit จากแท็บรอ Check-in ได้

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4566-003
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-002 > ห้องรังสี > แท็บรอ Check-in > ค้น HN
2. กด "เช็คอิน" ในแถวงาน X-ray (ประเภทคิว รังสี)

## Expected Result
- มีปุ่ม "เช็คอิน" ในแถวงาน X-ray
- กดแล้วได้คิวรังสี (I…) และงานย้ายออกจากแท็บรอ Check-in ไปขั้นถัดไป

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Actual ในการ์ด "ไม่มีปุ่มให้ทำต่อ"
```

### TC-SBH-4566-004 - ตรวจสอบงาน X-ray ขึ้นแท็บรอ Check-in เมื่อเปิด Visit ก่อนยืนยันนัดรังสี

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4566-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เตรียมผู้ป่วยอีกรายที่แพทย์ทำนัดวันนี้พร้อม Order ล่วงหน้า X-ray และปิด Visit ครั้งก่อนแล้ว
2. เวชระเบียน > เปิด Visit ตามนัด > เช็คอินคลินิก
3. ห้องรังสี > แท็บคำขอนัดหมาย > ค้น HN > กด "นัดหมายห้องตรวจ" > "ยืนยันนัดหมาย"
4. แท็บรอ Check-in > ค้น HN

## Expected Result
- แท็บรอ Check-in มีงาน X-ray ของผู้ป่วย

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ลำดับที่การ์ดบอกว่าใช้ได้ (Prod 1 ธ.ค. HN 6905200 ได้คิว I002) — ตรวจว่าการแก้ข้อ 2 ไม่ทำให้ลำดับนี้พัง
```

---

## TS-SBH-4566-EDG - X-ray "วันอื่น" ที่เลือกวันที่นัดเป็นวันนี้

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4566-EDG
- Case Type: Edge
- Suffix: EDG
- Module: CPOE / Imaging
- Requirement ที่อ้างอิง: SBH-4566 — [Bug][REG-006][CPOE][Imaging] - X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ถูกส่งเป็น today และยืนยันนัดรังสีก่อนเปิด Visit แล้วไม่เกิด Task

วัตถุประสงค์
- ยืนยันว่า X-ray ที่สั่งเป็น "วันอื่น" แล้วเลือกวันที่นัดเป็นวันนี้ คงประเภท "วันอื่น" และไม่คิดในค่าใช้จ่ายวันนี้

ขอบเขต Requirement
- ประเภทคำสั่งหลังเพิ่มลงตะกร้า
- ยอด "รวมค่าใช้จ่าย (วันนี้)"

ความเสี่ยง
- ค่า X-ray ถูกเรียกเก็บใน Visit วันนี้ทั้งที่แพทย์ตั้งใจสั่งเป็นนัด
- ประเภทในฟอร์มกับที่ระบบบันทึกไม่ตรงกัน ทำให้ผู้ใช้เข้าใจผิด

หมายเหตุ
- อิงตาม Expected Result ของ requirement ข้อ 1
- Dev แจ้ง 16 ธ.ค. ว่าพฤติกรรมนี้ตั้งใจตาม NUH-2229 และรอผู้แจ้งยืนยัน — ข้อนี้ยังไม่ได้แก้
```

### TC-SBH-4566-005 - ตรวจสอบประเภท X-ray ยังเป็น "วันอื่น" หลังเพิ่มลงตะกร้า เมื่อเลือกวันที่นัดเป็นวันนี้

Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4566-005
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 > OPD > เปิด EMR ผู้ป่วยที่มี Visit เปิดอยู่ > คำสั่งการรักษา (CPOE)
2. สั่ง X-ray > เลือกประเภท "วันอื่น"
3. กด "ตรวจตารางห้องตรวจ" > เลือกวันที่เป็นวันนี้
4. กดเพิ่มลงตะกร้า > ดูประเภทของรายการ X-ray ในตะกร้า

## Expected Result
- รายการ X-ray ในตะกร้าเป็นประเภท "วันอื่น" ไม่ถูกเปลี่ยนเป็นวันนี้ (today)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: เทคนิค: BVA — วันที่นัดเท่ากับขอบล่าง (วันนี้) ของประเภท "วันอื่น" · Prod 1 ธ.ค. payload requestType เป็น today (HN 6905199 · IMG0000194)
```

### TC-SBH-4566-006 - ตรวจสอบค่า X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ไม่ถูกนับใน "รวมค่าใช้จ่าย (วันนี้)"

Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4566-006
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 > OPD > เปิด EMR ผู้ป่วยที่มี Visit เปิดอยู่ > คำสั่งการรักษา (CPOE) > จดยอด "รวมค่าใช้จ่าย (วันนี้)"
2. สั่ง X-ray > เลือกประเภท "วันอื่น" > กด "ตรวจตารางห้องตรวจ" > เลือกวันที่เป็นวันนี้
3. กดเพิ่มลงตะกร้า
4. ดูยอด "รวมค่าใช้จ่าย (วันนี้)" เทียบกับยอดที่จดไว้

## Expected Result
- ยอด "รวมค่าใช้จ่าย (วันนี้)" ไม่รวมราคา X-ray รายการนี้

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: เทคนิค: BVA — วันที่นัดเท่ากับวันนี้ · Actual ในการ์ด "คิดใน รวมค่าใช้จ่าย (วันนี้)"
```
