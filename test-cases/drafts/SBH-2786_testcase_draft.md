# Draft Test Structure — SBH-2786

> สถานะ: **สร้างใน Linear แล้ว · รันบน SBH Dev + ลงผลแล้ว (23 ธ.ค. 2026): ผ่าน 001 / 007 / 012 / 013 / 014 (Done on dev-x) · ที่เหลือ 9 ข้อ Failed · การ์ดบั๊กตีกลับเป็น Waiting for Fixing Bugs + คอมเมนต์สรุปผลแล้ว** — EXE SBH-5431 (`EXE - RT - V2.10.0`) → HPY SBH-5432 · UHP SBH-5433 · EDG SBH-5434 (ห้ามสร้างซ้ำ)
> - TC 001–007 = SBH-5435–5441 · TC 008 = SBH-5442 · TC 009–012 = SBH-5443–5446 · TC 013–014 = SBH-5447–5448 · Assignee Suchat
> - สร้างด้วยบัญชี Suticha M. · Env Dev-X · QA Module : Pharmacy · Sub-module : Prescription (ผู้ใช้สั่ง "สร้างใน Linear" ตามค่าที่เสนอ)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (แบบเดียวกับร่างล่าสุด)
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 14 = **18 ใบ** (HPY 9 · UHP 1 · EDG 4) · 013 / 014 = regression ที่ผู้ใช้สั่งเพิ่ม (23 ธ.ค.)
> - Run Type RT (การ์ดบั๊ก Retest) · Version V2.10.0 (label `VERSION 2.10.0`) · Assignee: Suchat · Project: UAT#3 Cashier, Pharmacy, Queue
Requirement: SBH-2786 — [Bug][CPOE][Pharmacy][Refill] - Task เติมยาไม่ sync เมื่อแก้วิธีกิน / ลดรอบ / ลบ Order Refill
URL: https://linear.app/cortexcloud/issue/SBH-2786
Project: UAT#3 Cashier, Pharmacy, Queue · Team: SBH Project · Priority: High · State: Testing · Cycle: ไม่มี
Labels: 🐞 BUG · VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH - UAT D4 Pharmacy
การ์ดแม่: SBH-2127 (Sync Order Refill ↔ Task เติมยา) · การ์ดข้างเคียง: SBH-2792 (ไม่รวมในชุดนี้)

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | สร้าง Task เติมยาครบตามรอบ เมื่อแพทย์ส่งคำสั่ง Order Refill | มี Task "ยังไม่เติม" ครบทุกรอบ วันที่และรายการยาตรงกับแผน |
| 002 | HPY | อัปเดตวิธีกินใน Task เติมยา เมื่อแพทย์แก้ขนาดยาของ Order Refill | Task ทุกรอบแสดงวิธีกินใหม่ · จำนวน Task ไม่เพิ่ม |
| 003 | HPY | อัปเดตวิธีใช้เพิ่มเติมใน Task เติมยา เมื่อแพทย์แก้ไข Order Refill | Task ทุกรอบแสดงวิธีใช้เพิ่มเติมที่กรอก · จำนวน Task ไม่เพิ่ม |
| 004 | HPY | ยกเลิก Task เติมยาทุกรอบ เมื่อแพทย์ยกเลิก Order Refill ยาตัวเดียวที่ CPOE | Order ยาถูกยกเลิก · ไม่มี Task ของยานั้นค้างสถานะ "ยังไม่เติม" |
| 005 | HPY | ยกเลิก Task เติมยาทุกรอบ เมื่อเภสัชยกเลิกยา Refill ตัวเดียวที่หน้ารับออเดอร์ | แถวยาหายจากหน้ารับออเดอร์ · ไม่มี Task ของยานั้นค้างสถานะ "ยังไม่เติม" |
| 006 | HPY | อัปเดตจำนวนจ่ายครั้งนี้ในหน้าต่าง Refill เมื่อเภสัชแก้จำนวนยาที่แถวรายการยา | จ่ายครั้งนี้ตรงกับจำนวนที่แก้ · ยอดรวม = จ่ายครั้งนี้ + ทุกรอบ |
| 007 | HPY | แสดง tooltip จ่ายครั้งนี้ / ยอดรวมของแผน ใน CPOE หลังสร้างใบยาจากจำนวนที่เภสัชแก้ | tooltip = จำนวนจ่ายครั้งนี้ / ยอดรวมของแผน ไม่ใช่เลขจ่ายครั้งนี้ซ้ำ 2 ตัว · ยอดรวมตรงกับหน้าต่าง Refill |
| 008 | UHP | ตรวจสอบว่าไม่สร้าง Task เติมยา เมื่อแพทย์ยืนยันแผน Refill แต่ยังไม่ส่งคำสั่ง | แท็บ Order เติมยาและ Order รอยืนยันไม่มีรายการของผู้ป่วยรายนี้ |
| 009 | EDG | ตัดยาที่ยกเลิกออกจาก Task เติมยา เมื่อแพทย์ยกเลิกยาบางรายการที่ CPOE | ยาที่ยกเลิกไม่อยู่ใน Task ทุกรอบและหน้ารับออเดอร์ · ยาอื่นยังอยู่ครบ |
| 010 | EDG | ตัดยาที่ยกเลิกออกจาก Task เติมยา เมื่อเภสัชยกเลิกยาบางรายการที่หน้ารับออเดอร์ | ยาที่ยกเลิกไม่อยู่ใน Task ทุกรอบและหน้ารับออเดอร์ · ยาอื่นยังอยู่ครบ |
| 011 | EDG | อัปเดตจำนวนจ่ายครั้งนี้ในหน้าต่าง Refill เมื่อเภสัชย้อนกลับไปแก้แล้วสร้างใบยาใหม่ | จ่ายครั้งนี้เป็นจำนวนล่าสุด ไม่ค้างค่าเดิม · ยอดรวม = จ่ายครั้งนี้ + ทุกรอบ |
| 012 | EDG | ยกเลิก Task เติมยาเฉพาะรอบที่ถูกลบ เมื่อแพทย์ลดรอบ Refill | รอบที่ลบไม่ค้าง "ยังไม่เติม" · รอบที่เหลือครบ ไม่ซ้ำ |
| 013 | HPY | อัปเดตจำนวนใน Task เติมยา เมื่อแพทย์แก้จำนวนยาในหน้าต่าง Refill | ทุกรอบแสดงจำนวนใหม่ · จำนวน Task ไม่เพิ่ม |
| 014 | HPY | เพิ่ม Task เติมยา เมื่อแพทย์เพิ่มรอบ Refill | มี Task ครบ 4 รอบ · รอบเดิมไม่ถูกสร้างซ้ำ |

| ข้อในการ์ด | TC |
|---|---|
| 1 — แก้วิธีกิน / ขนาดยา / วิธีใช้เพิ่มเติม แล้ว Task ไม่อัปเดต | 002, 003 |
| 2 — แพทย์ยกเลิก Order Refill ที่ CPOE ไม่สำเร็จ | 004 (ยาตัวเดียว), 009 (บางรายการ) |
| 3 — เภสัชยกเลิกยาที่หน้ารับออเดอร์ แล้ว Task ยังมียา | 005 (ยาตัวเดียว), 010 (บางรายการ) |
| 4 — เภสัชแก้จำนวนที่แถวยา แล้วหน้าต่าง Refill ไม่เปลี่ยน | 006, 011 |
| 5 — tooltip CPOE แสดงยอดรวมเป็นจำนวนจ่ายครั้งนี้ | 007 |
| 6 — Task เกิดตั้งแต่ยืนยันแผน ก่อนส่งคำสั่ง | 008 + 001 (ส่งแล้วต้องยังเกิด) |
| "ลดรอบ" (อยู่ในชื่อการ์ด ไม่มีในเนื้อหาแล้ว) | 012 (regression) |
| นอกการ์ด — ของที่เคยผ่านใน SBH-2127 (แก้จำนวน / เพิ่มรอบ) | 013, 014 (regression) |

ข้อมูลตั้งต้น
- Dev-X · User1 ตามการ์ด (ทำได้ทั้งฝั่งแพทย์และเภสัช) · ผู้ป่วย AUTO ใหม่ 4 ราย · ยาใช้เฉพาะ med0000005 – med0000008
- คนไข้ 1: ยา A (med0000007) + ยา C (med0000005) + ยา D (med0000006) — Refill 3 รอบ · ยา A จ่ายครั้งนี้ 7 / ยอดรวม 28
- คนไข้ 2: ยา E ตัวเดียว — Refill 3 รอบ
- คนไข้ 3: ยา F ตัวเดียว — Refill 2 รอบ
- คนไข้ 4: ยา G (med0000007) ตัวเดียว — Refill 3 รอบ (จ่ายครั้งนี้ 7 / ยอดรวม 28)
- ดู Task ที่ การจัดการรายการสั่งยา OPD → แท็บ Order เติมยา ด้วยตัวกรองสถานะ "ทั้งหมด" · ดูรายชื่อยาของรอบจากไอคอน (i)
- หลักฐาน: คลิป 1 ไฟล์ต่อ 1 TC

ลำดับเทส
- คนไข้ 1: 008 → 001 → 002 → 003 → 009 → 010 → 006 → 007 → 011
- คนไข้ 2: 012 → 004
- คนไข้ 3: 005
- คนไข้ 4: 013 → 014

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: เภสัชแก้จำนวนแล้วยอดรวมของแผนเปลี่ยน (28 → 26 → 27 ตามข้อสังเกตในการ์ด) หรือต้องคง 28 — การ์ดระบุว่ายังไม่แน่ใจ → 006 / 011 ตรวจว่ายอดรวม = จ่ายครั้งนี้ + ทุกรอบ · 007 ตรวจว่า CPOE กับหน้าต่าง Refill ตรงกัน · ไม่ตรวจว่าต้องเป็น 28
2. Expected behavior: Task ของยาที่ยกเลิกต้อง "ลบออก" (SBH-2127 BR2) หรือเป็น "ยกเลิกแล้ว" — TC ชุดนี้ใช้เกณฑ์ที่เคยรับใน SBH-2776 (ยกเลิกแล้ว + ไม่อยู่ในรายการ "ยังไม่เติม" = ผ่าน)
3. Expected behavior: "หมายเหตุถึงพี่พยาบาลห้องยา" ต้องแสดงใน Task ไหม — ตอนนี้ห้องยาไม่แสดง จึงไม่อยู่ใน 002 / 003
4. Scope: ชื่อการ์ดมี "ลดรอบ" แต่เนื้อหา 6 ข้อไม่มี (TC-SBH-2127-005 เปลี่ยนเป็น Done on dev-x เมื่อ 19 ต.ค.)
5. Edge cases: แก้ / ยกเลิก Order ต้นทางขณะ Task "กำลังเติมยา" / "เติมยาแล้ว" — CPOE แก้ไม่ได้หลังสร้างใบยา (TC-SBH-2127-008 / 009 = Not Test)

## หมายเหตุสำหรับตอนรัน

- SBH-2792 (แก้แผนในหน้าต่าง Refill แล้วใบยาไม่ตาม) ยังเป็น Waiting for Fixing Bugs → 006 / 011 แก้จำนวนที่แถวรายการยาเท่านั้น ไม่แก้ในหน้าต่าง Refill
- SBH-2809 (ตัวกรอง "ยกเลิกแล้ว" ไม่ทำงาน — ตามสรุป SBH-2865 ณ 21 ต.ค.) → ใช้ตัวกรอง "ทั้งหมด"
- สเปกเดิม `tests/modules/opd/SBH-2127-refill-task-sync.spec.ts` ครอบคลุมขั้นของข้อ 1–3 และการแก้จำนวน / เพิ่มรอบ · ช่องวันที่ของห้องยาเปลี่ยนเป็นรับปี พ.ศ. แล้ว ต้องแก้สเปกก่อนรัน

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#3 Cashier, Pharmacy, Queue
Labels: label การ์ดบั๊ก + QA Module : Pharmacy + QA Sub-module / Feature : Prescription + QA Run : Retest

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: CPOE / Pharmacy
- Requirement ที่อ้างอิง: SBH-2786 — [Bug][CPOE][Pharmacy][Refill] - Task เติมยาไม่ sync เมื่อแก้วิธีกิน / ลดรอบ / ลบ Order Refill
- Environment: Dev-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- แก้วิธีกิน / ขนาดยา / วิธีใช้เพิ่มเติม และลดรอบ แล้ว Task เติมยาอัปเดตตาม
- ยกเลิกยา Refill ที่ CPOE และหน้ารับออเดอร์ (ยาตัวเดียว / บางรายการ) แล้ว Task ไม่ค้าง
- เภสัชแก้จำนวนยาแล้วหน้าต่าง Refill และ tooltip CPOE ตรงกัน
- ไม่เกิด Task เติมยาก่อนส่งคำสั่ง
- regression: แพทย์แก้จำนวนในหน้าต่าง Refill และเพิ่มรอบ แล้ว Task อัปเดตตาม

หมายเหตุ
- สร้างจาก Expected Result ของ requirement (SBH-2786) โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-2786-HPY - แก้ไข ยกเลิก และสร้างใบยาของ Order Refill แล้วข้อมูลการเติมยาตรงกัน

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2786-HPY
- Case Type: Happy
- Suffix: HPY
- Module: CPOE / Pharmacy
- Requirement ที่อ้างอิง: SBH-2786

วัตถุประสงค์
- ยืนยันว่าการแก้ไข / ยกเลิก / สร้างใบยาของ Order Refill ทำให้ Task เติมยา หน้าต่าง Refill และ CPOE แสดงข้อมูลตรงกัน

ขอบเขต Requirement
- ข้อ 1 – 5 ของการ์ด (เส้นทางหลัก) และการสร้าง Task เมื่อส่งคำสั่ง (ข้อ 6)
- regression: แก้จำนวนยาและเพิ่มรอบ Refill (SBH-2127)

ความเสี่ยง
- เภสัชเตรียมยาตามวิธีกินเก่า หรือจ่ายยาที่ถูกยกเลิกแล้ว
- จำนวนจ่าย / ยอดรวมของแผนผิด ทำให้ผู้ป่วยได้ยาเกินหรือขาด

หมายเหตุ
- อิงตาม Expected Result ของ requirement
```

### TC-SBH-2786-001 - สร้าง Task เติมยาครบตามรอบ เมื่อแพทย์ส่งคำสั่ง Order Refill

Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-001
Case Type: Happy
Test Type: Functional

## Test Step
1. ใช้คนไข้ 1 ต่อจาก TC-SBH-2786-008 (ยืนยันแผนแล้ว ยังไม่ส่ง)
2. user แพทย์ ที่หน้า CPOE กดส่งคำสั่ง
3. user เภสัช > การจัดการรายการสั่งยา OPD > แท็บ Order เติมยา > ค้นหาคนไข้ 1

## Expected Result
- มี Task สถานะ "ยังไม่เติม" ครบ 3 รอบ ไม่ซ้ำ
- วันที่และรายการยา A / C / D ของแต่ละรอบตรงกับแผนที่ยืนยัน

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: ตรวจว่าการแก้ข้อ 6 ไม่ทำให้ Task หายไปเลย (เดิม TC-SBH-2127-001)
```

### TC-SBH-2786-002 - อัปเดตวิธีกินใน Task เติมยา เมื่อแพทย์แก้ขนาดยาของ Order Refill

Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-002
Case Type: Happy
Test Type: Functional

## Test Step
1. user แพทย์ ที่หน้า CPOE ของคนไข้ 1 กดแก้ไขยา A
2. แก้ขนาดยา 1 → 2 เม็ด > เลือกใช้ข้อความวิธีกินที่สร้างใหม่ > บันทึก
3. user เภสัช > แท็บ Order เติมยา > ดูยา A ของทุกรอบ

## Expected Result
- ขึ้น "เพิ่ม/แก้ไข Order สำเร็จ"
- Task ทุกรอบแสดงวิธีกินใหม่ (ครั้งละ 2 เม็ด)
- จำนวน Task ไม่เพิ่ม

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 1 (เดิม TC-SBH-2127-002)
```

### TC-SBH-2786-003 - อัปเดตวิธีใช้เพิ่มเติมใน Task เติมยา เมื่อแพทย์แก้ไข Order Refill

Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-003
Case Type: Happy
Test Type: Functional

## Test Step
1. user แพทย์ ที่หน้า CPOE ของคนไข้ 1 กดแก้ไขยา A
2. กรอกช่อง "วิธีใช้เพิ่มเติม" > บันทึก
3. user เภสัช > แท็บ Order เติมยา > ดูยา A ของทุกรอบ

## Expected Result
- Task ทุกรอบแสดงวิธีใช้เพิ่มเติมตรงกับที่แพทย์กรอก
- จำนวน Task ไม่เพิ่ม

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 1
```

### TC-SBH-2786-004 - ยกเลิก Task เติมยาทุกรอบ เมื่อแพทย์ยกเลิก Order Refill ยาตัวเดียวที่ CPOE

Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-004
Case Type: Happy
Test Type: Functional

## Test Step
1. ใช้คนไข้ 2 ต่อจาก TC-SBH-2786-012 (ยา E ตัวเดียว)
2. user แพทย์ ที่หน้า CPOE กดยกเลิกยา E > ยืนยัน "ยกเลิกรายการนี้?"
3. โหลดหน้า CPOE ใหม่
4. user เภสัช > แท็บ Order เติมยา > ค้นหาคนไข้ 2

## Expected Result
- แถวยา E ถูกยกเลิก ไม่กลับมาหลังโหลดหน้าใหม่
- Task ของยา E ทุกรอบถูกยกเลิก ไม่มีรอบใดค้างสถานะ "ยังไม่เติม"

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 2 · เทคนิค: Decision Table — ยาตัวเดียว × ยกเลิกที่ CPOE
```

### TC-SBH-2786-005 - ยกเลิก Task เติมยาทุกรอบ เมื่อเภสัชยกเลิกยา Refill ตัวเดียวที่หน้ารับออเดอร์

Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-005
Case Type: Happy
Test Type: Functional

## Test Step
1. user แพทย์ สั่งยา F ให้คนไข้ 3 ตั้ง Refill 2 รอบ > ยืนยันแผน > ส่งคำสั่ง
2. user เภสัช > แท็บ Order เติมยา > ยืนยันว่ามี Task ของยา F 2 รอบ
3. แท็บ Order รอยืนยัน > เปิด Order ของคนไข้ 3 > กด "ยกเลิกรายการยา" ของยา F > ยืนยัน
4. แท็บ Order เติมยา > ค้นหาคนไข้ 3

## Expected Result
- ขึ้น "ยกเลิกรายการยาสำเร็จ" และแถวยา F หายจากหน้ารับออเดอร์
- Task ของยา F ทุกรอบถูกยกเลิก ไม่มีรอบใดค้างสถานะ "ยังไม่เติม"

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 3 · เทคนิค: Decision Table — ยาตัวเดียว × ยกเลิกที่หน้ารับออเดอร์
```

### TC-SBH-2786-006 - อัปเดตจำนวนจ่ายครั้งนี้ในหน้าต่าง Refill เมื่อเภสัชแก้จำนวนยาที่แถวรายการยา

Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-006
Case Type: Happy
Test Type: Functional

## Test Step
1. user เภสัช > แท็บ Order รอยืนยัน > เปิด Order ของคนไข้ 1 (หน้าสร้างใบยา)
2. จดจำนวนของยา A ที่แถวรายการยา และยอดรวม / รอบในหน้าต่าง "จัดการการเติมยา (Refill)"
3. แก้จำนวนยา A ที่แถวรายการยาเป็น 5 > กดสร้างใบยา
4. เปิดหน้าต่าง Refill ของห้องยาอีกครั้ง

## Expected Result
- "จ่ายครั้งนี้" ของยา A = 5 ตรงกับแถวรายการยาและใบยา
- ยอดรวม = จ่ายครั้งนี้ + จำนวนของทุกรอบ

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 4 · ถ้าจำนวนเดิมเป็น 5 อยู่แล้วให้ใช้ค่าอื่นที่น้อยกว่าเดิม
```

### TC-SBH-2786-007 - แสดง tooltip จ่ายครั้งนี้ / ยอดรวมของแผน ใน CPOE หลังสร้างใบยาจากจำนวนที่เภสัชแก้

Priority: Medium · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-007
Case Type: Happy
Test Type: UIUX

## Test Step
1. ใช้คนไข้ 1 ต่อจาก TC-SBH-2786-006
2. user แพทย์ > หน้า CPOE > ชี้ไอคอน Refill ของยา A
3. เทียบกับยอดรวมในหน้าต่าง Refill

## Expected Result
- tooltip แสดง <จ่ายครั้งนี้> / <ยอดรวมของแผน> โดยเลขหลังคือยอดรวมของแผน ไม่ใช่จำนวนจ่ายครั้งนี้ (เช่น ไม่ใช่ "5 / 5")
- ยอดรวมใน tooltip ตรงกับยอดรวมในหน้าต่าง Refill ของห้องยา

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 5
```

### TC-SBH-2786-013 - อัปเดตจำนวนใน Task เติมยา เมื่อแพทย์แก้จำนวนยาในหน้าต่าง Refill

Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-013
Case Type: Happy
Test Type: Functional

## Test Step
1. user แพทย์ สั่งยา G ให้คนไข้ 4 ตั้ง Refill 3 รอบ (จ่ายครั้งนี้ 7 / ยอดรวม 28) > ยืนยันแผน > ส่งคำสั่ง
2. เปิดหน้าต่าง Refill > แก้ "จำนวนยาที่จ่ายทั้งหมด" 28 → 35 > ยืนยันในหน้าต่าง "ยืนยันการเปลี่ยนจำนวนยาที่จ่ายทั้งหมด?"
3. กรอกจำนวนรอบละ 8 ทั้ง 3 รอบ > ยืนยันแผน
4. user เภสัช > แท็บ Order เติมยา > ค้นหาคนไข้ 4
5. แท็บ Order รอยืนยัน > เปิด Order ของคนไข้ 4 > กางทุกรอบในส่วน "ยา Refill"

## Expected Result
- ทุกรอบแสดงจำนวน 8 ตรงกับที่แพทย์แก้
- จำนวน Task ยังเป็น 3 รอบ ไม่สร้างซ้ำ

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: regression (เดิม TC-SBH-2127-003) · ช่องจำนวนในฟอร์มแก้ไขยาล็อกสำหรับยา Refill จึงแก้ในหน้าต่าง Refill · ไม่ตรวจจำนวนในตะกร้า CPOE (SBH-2784)
```

### TC-SBH-2786-014 - เพิ่ม Task เติมยา เมื่อแพทย์เพิ่มรอบ Refill

Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-014
Case Type: Happy
Test Type: Functional

## Test Step
1. ใช้คนไข้ 4 ต่อจาก TC-SBH-2786-013 (ยา G · 3 รอบ)
2. user แพทย์ เปิดหน้าต่าง Refill > กรอกระยะเวลาต่อรอบ 7 > กด "เพิ่มครั้ง"
3. กรอกจำนวนรอบที่ 4 = 3 > ยืนยันแผน
4. user เภสัช > แท็บ Order เติมยา > ค้นหาคนไข้ 4

## Expected Result
- มี Task ครบ 4 รอบ (1/4 – 4/4) สถานะ "ยังไม่เติม"
- รอบ 1 – 3 ไม่ถูกสร้างซ้ำ

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: regression (เดิม TC-SBH-2127-004) · กรอกระยะเวลาต่อรอบแล้ววันที่ทุกรอบถูกคำนวณใหม่ ให้จดวันที่จริงหลังกรอก
```

---

## TS-SBH-2786-UHP - ยังไม่ส่งคำสั่ง Order Refill ต้องไม่เกิด Task เติมยา

Status: Ready for Testing · Labels: + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2786-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: CPOE / Pharmacy
- Requirement ที่อ้างอิง: SBH-2786

วัตถุประสงค์
- ยืนยันว่าการยืนยันแผน Refill เพียงอย่างเดียวไม่ทำให้ห้องยาได้รับ Task

ขอบเขต Requirement
- ข้อ 6 ของการ์ด (BR1 ของ SBH-2127 — สร้าง Task เมื่อส่งคำสั่งแล้ว)

ความเสี่ยง
- ห้องยาเตรียมยาตามคำสั่งที่แพทย์ยังไม่ส่ง

หมายเหตุ
- อิงตาม Expected Result ของ requirement
```

### TC-SBH-2786-008 - ตรวจสอบว่าไม่สร้าง Task เติมยา เมื่อแพทย์ยืนยันแผน Refill แต่ยังไม่ส่งคำสั่ง

Priority: High · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-008
Case Type: Unhappy
Test Type: Functional

## Test Step
1. user แพทย์ > OPD Visit ของคนไข้ 1 > หน้า CPOE > สั่งยา A / C / D
2. เปิดหน้าต่าง Refill > ตั้ง 3 รอบ (ยา A จ่ายครั้งนี้ 7 / ยอดรวม 28) > ยืนยันแผน
3. ไม่กดส่งคำสั่ง
4. user เภสัช > แท็บ Order เติมยา และแท็บ Order รอยืนยัน > ค้นหาคนไข้ 1

## Expected Result
- แท็บ Order เติมยาไม่มี Task ของคนไข้ 1
- แท็บ Order รอยืนยันไม่มี Order ของคนไข้ 1

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 6 · เทคนิค: State Transition — ยืนยันแผน (ยังไม่ส่ง) ต้องยังไม่เกิด Task
```

---

## TS-SBH-2786-EDG - ยกเลิกยาบางรายการ ย้อนกลับแก้ใบยา และลดรอบ แล้วข้อมูลการเติมยาไม่ค้าง

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2786-EDG
- Case Type: Edge
- Suffix: EDG
- Module: CPOE / Pharmacy
- Requirement ที่อ้างอิง: SBH-2786

วัตถุประสงค์
- ยืนยันว่าเมื่อเปลี่ยนแปลงเพียงบางส่วนของแผน Refill ข้อมูลส่วนนั้นอัปเดต และส่วนอื่นไม่ถูกกระทบ

ขอบเขต Requirement
- ข้อ 2 – 4 ของการ์ด (กรณีบางรายการ / สร้างใบยาใหม่) และ "ลดรอบ" ตามชื่อการ์ด

ความเสี่ยง
- ยาที่ยกเลิกแล้วยังค้างใน Task ของรอบเดียวกับยาอื่น
- แก้การ sync แล้วยาอื่นหรือรอบอื่นถูกยกเลิกตามไปด้วย

หมายเหตุ
- อิงตาม Expected Result ของ requirement
```

### TC-SBH-2786-009 - ตัดยาที่ยกเลิกออกจาก Task เติมยา เมื่อแพทย์ยกเลิกยาบางรายการที่ CPOE

Priority: High · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-009
Case Type: Edge
Test Type: Functional

## Test Step
1. ใช้คนไข้ 1 (ยา A / C / D อยู่ในรอบเดียวกัน)
2. user แพทย์ ที่หน้า CPOE กดยกเลิกยา C > ยืนยัน > โหลดหน้าใหม่
3. user เภสัช > แท็บ Order เติมยา > ดูรายการยาของทุกรอบ
4. แท็บ Order รอยืนยัน > เปิด Order ของคนไข้ 1 > กางทุกรอบในส่วน "ยา Refill"

## Expected Result
- แถวยา C ถูกยกเลิก
- Task ทุกรอบไม่มียา C
- ส่วน "ยา Refill" ในหน้ารับออเดอร์ไม่มียา C ทุกรอบ
- ยา A และ D ยังอยู่ครบทุกรอบ สถานะ "ยังไม่เติม"

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 2 · เทคนิค: Decision Table — หลายยา × ยกเลิกที่ CPOE
```

### TC-SBH-2786-010 - ตัดยาที่ยกเลิกออกจาก Task เติมยา เมื่อเภสัชยกเลิกยาบางรายการที่หน้ารับออเดอร์

Priority: High · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-010
Case Type: Edge
Test Type: Functional

## Test Step
1. ใช้คนไข้ 1 ต่อจาก TC-SBH-2786-009
2. user เภสัช > แท็บ Order รอยืนยัน > เปิด Order ของคนไข้ 1 > กด "ยกเลิกรายการยา" ของยา D > ยืนยัน
3. ที่หน้ารับออเดอร์ กางทุกรอบในส่วน "ยา Refill"
4. แท็บ Order เติมยา > ดูรายการยาของทุกรอบ

## Expected Result
- ขึ้น "ยกเลิกรายการยาสำเร็จ"
- Task ทุกรอบไม่มียา D
- ส่วน "ยา Refill" ในหน้ารับออเดอร์ไม่มียา D ทุกรอบ
- ยา A ยังอยู่ครบทุกรอบ สถานะ "ยังไม่เติม"

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 3 · เทคนิค: Decision Table — หลายยา × ยกเลิกที่หน้ารับออเดอร์
```

### TC-SBH-2786-011 - อัปเดตจำนวนจ่ายครั้งนี้ในหน้าต่าง Refill เมื่อเภสัชย้อนกลับไปแก้แล้วสร้างใบยาใหม่

Priority: High · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-011
Case Type: Edge
Test Type: Functional

## Test Step
1. ใช้คนไข้ 1 ต่อจาก TC-SBH-2786-007
2. user เภสัช > หน้าใบยา > กด "ย้อนกลับ ไปแก้ไข"
3. แก้จำนวนยา A ที่แถวรายการยา 5 → 6 > สร้างใบยาใหม่
4. เปิดหน้าต่าง Refill ของห้องยา

## Expected Result
- "จ่ายครั้งนี้" ของยา A = 6 ไม่ค้าง 5 หรือค่าตั้งต้น
- ยอดรวม = จ่ายครั้งนี้ + จำนวนของทุกรอบ

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: การ์ดข้อ 4 (ขั้นย้อนกลับตามคลิปในการ์ด)
```

### TC-SBH-2786-012 - ยกเลิก Task เติมยาเฉพาะรอบที่ถูกลบ เมื่อแพทย์ลดรอบ Refill

Priority: Medium · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2786-012
Case Type: Edge
Test Type: Functional

## Test Step
1. user แพทย์ สั่งยา E ให้คนไข้ 2 ตั้ง Refill 3 รอบ > ยืนยันแผน > ส่งคำสั่ง
2. user เภสัช > แท็บ Order เติมยา > ยืนยันว่ามี Task 3 รอบ
3. user แพทย์ เปิดหน้าต่าง Refill > ลบรอบสุดท้าย เหลือ 2 รอบ > ยืนยันแผน
4. user เภสัช > แท็บ Order เติมยา > ค้นหาคนไข้ 2

## Expected Result
- Task รอบที่ 3 ถูกยกเลิก ไม่ค้างสถานะ "ยังไม่เติม"
- Task รอบที่ 1 และ 2 ยังอยู่ รอบละ 1 รายการ

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: regression (เดิม TC-SBH-2127-005) · เลขรอบยังแสดง /3 เคยรับเป็นผ่านใน SBH-2776
```
