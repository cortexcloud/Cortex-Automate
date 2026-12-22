# Draft Test Structure — SBH-4438 [Pharmacy] Med compare/Med history - ปรับ Logic และ UI ในการเอายามาเปรียบเทียบกัน

> สถานะ: **สร้างใน Linear แล้ว** (15 ธ.ค. 2026 · connector บัญชี Pearsu · assign Suchat · ผู้ใช้สั่ง "สร้างเลย assign ผม")
> - EXE SBH-4924 · HPY SBH-4925 (TC 001–009 = SBH-4928–4936) · UHP SBH-4926 (TC 010 = SBH-4937) · EDG SBH-4927 (TC 011–015 = SBH-4938–4942) · Not Run
> - การ์ดมี Sub-Issue SBH-4722 (บันทึกของ Dev สถานะ Passed) · ยังไม่มี EXE / TC เดิม · ไม่มีคอมเมนต์ · สถานะ Ready for Testing · Assignee: Suchat
> - PR ที่ผูก: cortex-ui #3226 "add Med compare v2 continuous list behind a toggle" · cortex-api #3533 "add medication-compare endpoint for same-substance history"
> - **v2 อยู่หลังปุ่มสลับ "Med compare v2"** (จำค่าต่อ Browser · ค่าเริ่มต้นเป็น v1 เดิม) → ทุก TC ต้องเปิดปุ่มสลับก่อน
> - ผู้ใช้ยืนยัน 15 ธ.ค.: **ยึด AC ในการ์ด** สำหรับ AC 3 / AC 7 (ไม่ใช่ตามที่ Dev ทำใน SBH-4722) · Env **SBH Dev / SBH Prod** · QA Module : Pharmacy · QA Sub-module / Feature : Prescription · เพิ่ม TC จาก SBH-4722: ปุ่มสลับจำค่า · v1 ไม่เปลี่ยน · โหลดทีละ 10 ใบ · Filter คงอยู่
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 15 = **19 ใบ** (HPY 9 · UHP 1 · EDG 5)
> - ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972
> - Run Type CT (การ์ดผูก Cycle) · Version V2.10.0 (label `VERSION 2.10.0`) · Project: UAT#3 Cashier, Pharmacy, Queue · Priority การ์ดแม่ High

Requirement: SBH-4438 — [Pharmacy] Med compare/Med history - ปรับ Logic และ UI ในการเอายามาเปรียบเทียบกัน
URL: https://linear.app/cortexcloud/issue/SBH-4438
Project: UAT#3 Cashier, Pharmacy, Queue · Team: SBH Project · Priority: High · State: Ready for Testing
Assignee: Suchat · สร้างโดย Chalermrat (Bess) · Labels: 🍄 Improvement, VERSION 2.10.0
การ์ดที่เกี่ยวข้อง: SBH-4537 (Validate Clinic รวม Issue) · CTXN-13333 (รวม requirement 2.10.0) · Sub-Issue SBH-4722 (รายละเอียด implementation)

## AC → TC

| AC / ที่มา | Expected ตามการ์ด | TC |
|---|---|---|
| AC 1 · BR 1 | คลิกรายการยาในหน้าสร้างใบยา → Panel ประวัติใบยาเปิดพร้อมผลค้นหาอัตโนมัติ | 001 |
| AC 2 · BR 2 | ยา substance เดียวกันแต่ item code ต่างกัน → ใบยานั้นแสดงในผลลัพธ์ | 002 |
| AC 3 | ใบยาที่ไม่มียา same substance ต้องไม่แสดง | 010 |
| AC 4 · BR 3 | รายการยาหลายใบยาต่อกันในลิสต์เดียว เลื่อนดูต่อเนื่อง ไม่ต้องคลิกเลือกใบยา | 003 |
| AC 5 · BR 4 · To be 2.1 | แต่ละกลุ่มมี Header ของใบยา (ประเภท, วันที่, VN, Clinic, แพทย์, จำนวน Items) | 004 |
| To be 2.2 | แต่ละใบยาแสดงรายการยา**ทุกรายการ** | 005 |
| AC 6 · BR 5 | แถวยา same substance ถูก Highlight ในทุกใบยา | 006 |
| AC 6 | แถวอื่นไม่ถูก Highlight | 007 |
| BR 6 · To be 2.3 | ใบยาเรียงจากวันที่ใหม่ไปเก่า | 008 |
| To be 2.4 | คอลัมน์ # Stock, Name, Qty, Unit, Usage, ผู้สั่งยา | 009 |
| AC 7 | ไม่มีประวัติยา same substance → แสดงสถานะว่าไม่มีข้อมูล | 011 |
| SBH-4722 (ผู้ใช้สั่งเพิ่ม) | โหลดใบยาทีละ 10 ใบเมื่อเลื่อน | 012 |
| SBH-4722 (ผู้ใช้สั่งเพิ่ม) | คลิกยาแล้ว Filter อื่นคงอยู่ | 013 |
| SBH-4722 (ผู้ใช้สั่งเพิ่ม) | ปุ่มสลับ "Med compare v2" จำค่าต่อ Browser | 014 |
| SBH-4722 (ผู้ใช้สั่งเพิ่ม) | ปิดปุ่มสลับ → ประวัติใบยาแบบเดิม (v1) ทำงานเหมือนเดิม | 015 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบคลิกรายการยาในหน้าสร้างใบยาแล้วเปิด Panel ประวัติใบยาพร้อมผลค้นหาอัตโนมัติ | Panel ประวัติใบยาเปิดด้านซ้าย · แสดงผลค้นหาของยาที่คลิกทันทีโดยไม่ต้องกดค้นหาเอง |
| 002 | HPY | ตรวจสอบแสดงใบยาที่มียา substance เดียวกันแต่ item code ต่างกันในผลค้นหา | ใบยาที่มียา B (substance เดียวกับยา A คนละ item code) แสดงในผลลัพธ์ |
| 003 | HPY | ตรวจสอบรายการยาจากหลายใบยาแสดงต่อกันในลิสต์เดียวโดยไม่ต้องคลิกเลือกใบยา | รายการยาทุกใบยาแสดงต่อกันใน Grid เดียว · เลื่อนดูต่อเนื่องได้ · ไม่มีขั้นคลิกเลือกใบยาทีละใบ |
| 004 | HPY | ตรวจสอบ Header ของแต่ละใบยาแสดงข้อมูลใบยาครบ | ทุกกลุ่มมี Header ด้านบน แสดงประเภท (ยากลับบ้าน) · วันที่ · VN · Clinic · แพทย์ · จำนวน Items ตรงกับใบยาจริง |
| 005 | HPY | ตรวจสอบแต่ละใบยาแสดงรายการยาครบทุกรายการ | จำนวนแถวใต้ Header = จำนวน Items ของใบยา · มีทั้งยาที่เทียบและยาอื่นในใบยา |
| 006 | HPY | ตรวจสอบ Highlight แถวยา substance เดียวกันในทุกใบยา | แถวยา A และยา B ถูก Highlight สีเหลืองในทุกใบยาที่มียานั้น |
| 007 | HPY | ตรวจสอบแถวยาที่ไม่ใช่ substance เดียวกันไม่ถูก Highlight | แถวยาอื่นทุกแถวไม่มี Highlight สีเหลือง |
| 008 | HPY | ตรวจสอบใบยาเรียงจากวันที่ใหม่ไปเก่า | Header ใบยาเรียงวันที่จากใหม่สุดลงไปเก่าสุด |
| 009 | HPY | ตรวจสอบคอลัมน์ของรายการยาแสดงตามที่กำหนด | คอลัมน์ # Stock · ชื่อยา · จำนวน · หน่วย · วิธีใช้ · ผู้สั่งยา ครบ และข้อมูลแต่ละแถวตรงกับใบยา |
| 010 | UHP | ตรวจสอบใบยาที่ไม่มียา substance เดียวกันไม่แสดงในผลลัพธ์ | ใบยาที่ไม่มียา A / ยา B ไม่แสดงในผลลัพธ์ |
| 011 | EDG | ตรวจสอบแสดงสถานะไม่มีข้อมูลเมื่อผู้ป่วยไม่มีประวัติยา substance เดียวกัน | แสดงสถานะว่าไม่มีข้อมูล · ไม่แสดงรายการใบยา |
| 012 | EDG | ตรวจสอบโหลดใบยาชุดถัดไปเมื่อเลื่อนถึงท้ายลิสต์ | แสดงครั้งแรก 10 ใบ · เลื่อนถึงท้าย (หรือกดโหลดเพิ่ม) ได้ใบยาชุดถัดไปต่อท้าย · ไม่ซ้ำ · ยังเรียงใหม่ไปเก่า |
| 013 | EDG | ตรวจสอบคลิกรายการยาแล้ว Filter อื่นที่ตั้งไว้ยังคงอยู่ | คลิกยาอีกครั้งแล้ว Filter ช่วงวันที่ / คลินิกยังอยู่ · ผลลัพธ์อยู่ในเงื่อนไข Filter นั้น |
| 014 | EDG | ตรวจสอบปุ่มสลับ Med compare v2 ยังเปิดอยู่หลังโหลดหน้าใหม่ | หลัง Refresh ปุ่มสลับยังเปิด · ประวัติใบยายังแสดงแบบลิสต์ต่อเนื่อง |
| 015 | EDG | ตรวจสอบปิดปุ่มสลับ Med compare v2 แล้วประวัติใบยาแสดงแบบเดิม | กลับเป็นแบบเดิม: รายการใบยาด้านซ้าย เลือกดูทีละใบ · ไม่แสดงลิสต์ต่อเนื่อง |

## ก่อนรันต้องรู้

- ทางเข้า: ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยาในรายการ "ยาจากการตรวจครั้งปัจจุบัน" → Panel "ประวัติใบยา" ด้านซ้าย > แท็บ "OPD / Home med"
- **ปุ่มสลับ "Med compare v2"** อยู่ในแท็บ OPD / Home med (โหมดดู) · ค่าเริ่มต้นปิด (v1) · ต้องเปิดก่อนรันทุก TC ยกเว้น 015
- ต้องหาคู่ยาจริงบน SBH Dev ก่อนรัน: **ยา A กับยา B ที่ substance เดียวกันแต่ item code ต่างกัน** (ยาคนละยี่ห้อ ตาม AC 2) — ห้ามแต่งเอง · SBH-4722 แนะนำทดสอบ Paracetamol เทียบยาผสม Paracetamol + Codeine (แต่ยาผสมนับเป็น same substance หรือไม่ การ์ดไม่ได้บอก — ดู gap ข้อ 2)
- ผู้ป่วยหลัก (ชุดข้อมูล ก.): มีใบยา OPD ที่จ่ายยาแล้วอย่างน้อย 4 ใบ ต่างวันกัน (มีต่างคลินิก) — ใบที่มียา A ≥ 2 ใบ · ใบที่มียา B ≥ 1 ใบ · ใบที่ไม่มีทั้ง A และ B ≥ 1 ใบ · ทุกใบมียาอื่นร่วมด้วย · มี Order รอยืนยันที่สั่งยา A + ยา C (ใช้ใน TC 013)
- ผู้ป่วย ข. (TC 011): มี Order รอยืนยันที่สั่งยา A แต่ไม่เคยได้ยา A / ยา B มาก่อน
- ผู้ป่วย ค. (TC 012): มีใบยาที่มียา A มากกว่า 10 ใบ — ต้องเตรียมข้อมูลหลายรอบ (ถามผู้ใช้ก่อนว่าใช้รายเดิมที่มีประวัติยาวบน SBH Dev ได้ไหม)
- **AC 3 / AC 7 ยึดตามการ์ด** (ผู้ใช้สั่ง 15 ธ.ค.) — แต่ SBH-4722 บอกว่า Dev ทำให้ "แสดงใบยาทุกใบ ไฮไลต์อย่างเดียว ไม่กรอง" และ "ไม่พบยาตรง → ข้อความ ไม่พบ พร้อมรายการทั้งหมด" → TC 010 / 011 มีโอกาส Failed สูง ให้ BA ตัดสินหลังรัน

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

Expected behavior
1. AC 3 / AC 7 ขัดกับที่ Dev ทำ (SBH-4722: แสดงทุกใบยา ไฮไลต์อย่างเดียว · ไม่พบยาตรงขึ้นข้อความ "ไม่พบ" แต่ยังแสดงรายการทั้งหมด) — การ์ดยังไม่ถูกแก้ให้ตรงกัน
2. ยาผสม (เช่น Amoxicillin + Clavulanic acid) ที่มี substance ร่วมกับยาเดี่ยว นับเป็น "same substance" หรือไม่ — SBH-4722 นับ แต่การ์ดยกตัวอย่างแค่ "ยาคนละยี่ห้อ"
3. ใบยาสถานะไหนต้องแสดง — SBH-4722 แสดงเฉพาะใบยาที่จ่ายแล้ว (DISPENSED) · ใบยาที่ยังไม่จ่าย / ยกเลิก การ์ดไม่ระบุ
4. ภาพ To be มีคอลัมน์ OrderQty แต่ To be ข้อ 2.4 ลิสต์ 6 คอลัมน์ไม่มี OrderQty — ยึดข้อความในการ์ด
5. Header ระบุ "ประเภท OPD" — ใบยา Home med จาก IPD (SBH-4722 แสดง AN แทน VN) การ์ดไม่ได้กล่าวถึง
6. การ์ดไม่ได้กล่าวถึงปุ่มสลับ v1 / v2 — SBH จะใช้ v2 เป็นค่าเริ่มต้นหรือไม่ SBH-4722 บอกว่าเป็น "Later decision"

Error handling
7. ยาที่ไม่มีข้อมูล substance ต้องจับคู่อย่างไร — SBH-4722 ใช้ item code แทน พร้อมข้อความ "ไฮไลต์ตามรหัสยา" · การ์ดไม่ระบุ

Permission / role
8. role ใดเห็น Med compare v2 (เภสัช / Super_User) — การ์ดไม่ระบุ

Edge cases
9. ยาเดียวกันมีหลายแถวในใบยาเดียว / ผู้ป่วยมี HN เชื่อมโยง (Merge HN) ต้องดึงประวัติ HN รองด้วยไหม — การ์ดไม่ระบุ

---

# EXE — SBH-4438

## EXE - CT - V2.10.0  (parent: SBH-4438)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0 + QA Module : Pharmacy + QA Sub-module / Feature : Prescription + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: Pharmacy — หน้าสร้างใบยา > ประวัติใบยา (Med compare / Med history)
- Requirement ที่อ้างอิง: SBH-4438 — [Pharmacy] Med compare/Med history - ปรับ Logic และ UI ในการเอายามาเปรียบเทียบกัน
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- คลิกรายการยาในหน้าสร้างใบยา เปิดประวัติใบยาและค้นหาอัตโนมัติ
- จับคู่ยาแบบ same substance แทน same item code
- แสดงรายการยาหลายใบยาต่อกันในลิสต์เดียว มี Header ใบยา เรียงใหม่ไปเก่า
- Highlight เฉพาะแถวยา same substance
- กรณีไม่มีประวัติ · โหลดเพิ่มเมื่อเลื่อน · Filter คงอยู่ · ปุ่มสลับ Med compare v2 และหน้าแบบเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

# Scenario และ Test Case

## TS-SBH-4438-HPY - เปรียบเทียบยาแบบ same substance ในลิสต์ใบยาต่อเนื่อง

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4438-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Pharmacy — ประวัติใบยา (Med compare)
- Requirement ที่อ้างอิง: SBH-4438 — [Pharmacy] Med compare/Med history - ปรับ Logic และ UI ในการเอายามาเปรียบเทียบกัน

วัตถุประสงค์
- ยืนยันว่าเภสัชคลิกยาแล้วเห็นประวัติยา substance เดียวกันจากทุกใบยาในลิสต์เดียว พร้อม Header และ Highlight ถูกต้อง

ขอบเขต Requirement
- AC 1 · AC 2 · AC 4 · AC 5 · AC 6 · BR 6 · To be ข้อ 2.1–2.4

ความเสี่ยง
- ไม่เห็นยาคนละยี่ห้อที่ผู้ป่วยเคยได้ เภสัชทบทวนยาซ้ำซ้อนพลาด
- Highlight ผิดแถว ทำให้เทียบวิธีใช้ยาผิดตัว

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4438-001 - ตรวจสอบคลิกรายการยาในหน้าสร้างใบยาแล้วเปิด Panel ประวัติใบยาพร้อมผลค้นหาอัตโนมัติ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. (มีใบยาที่จ่ายแล้วที่มียา A · มี Order รอยืนยันที่สั่งยา A) · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. Login ด้วย user ห้องยา > ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา"
3. คลิกชื่อยา A ในรายการ "ยาจากการตรวจครั้งปัจจุบัน"

## Expected Result
Panel "ประวัติใบยา" เปิดที่ด้านซ้าย · แสดงผลค้นหาของยา A ทันทีโดยไม่ต้องกดค้นหาเอง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · BR 1
```

### TC-SBH-4438-002 - ตรวจสอบแสดงใบยาที่มียา substance เดียวกันแต่ item code ต่างกันในผลค้นหา

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. เคยได้ยา B (substance เดียวกับยา A แต่ item code ต่างกัน) ในใบยาที่จ่ายแล้ว · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา"
3. คลิกชื่อยา A
4. ดูผลลัพธ์ใน Panel ประวัติใบยา

## Expected Result
ใบยาที่มียา B แสดงในผลลัพธ์ (แม้ item code ต่างจากยา A)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · BR 2
```

### TC-SBH-4438-003 - ตรวจสอบรายการยาจากหลายใบยาแสดงต่อกันในลิสต์เดียวโดยไม่ต้องคลิกเลือกใบยา

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. มีใบยาที่มียา A / ยา B อย่างน้อย 2 ใบ · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. เลื่อนดูรายการใน Panel ประวัติใบยาจากบนลงล่าง

## Expected Result
รายการยาจากทุกใบยาแสดงต่อกันใน Grid เดียว · เลื่อนดูได้ต่อเนื่อง · ไม่ต้องคลิกเลือกใบยาทีละใบ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · BR 3
```

### TC-SBH-4438-004 - ตรวจสอบ Header ของแต่ละใบยาแสดงข้อมูลใบยาครบ

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-004
Case Type: Happy
Test Type: UIUX

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. · จดข้อมูลใบยาจริง (วันที่ · VN · คลินิก · แพทย์ · จำนวนรายการ) ไว้เทียบ · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. ดู Header ด้านบนของแต่ละกลุ่มรายการยา

## Expected Result
ทุกกลุ่มรายการยามี Header อยู่ด้านบน แสดงประเภท (ยากลับบ้าน) · วันที่ · VN · Clinic · แพทย์ · จำนวน Items ตรงกับใบยาจริง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 · BR 4 · To be ข้อ 2.1
```

### TC-SBH-4438-005 - ตรวจสอบแต่ละใบยาแสดงรายการยาครบทุกรายการ

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. มีใบยาที่มียา A ร่วมกับยาอื่นอย่างน้อย 2 รายการ · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. นับแถวรายการยาใต้ Header ของใบยานั้น เทียบกับใบยาจริง

## Expected Result
จำนวนแถวใต้ Header เท่ากับจำนวน Items ของใบยา · แสดงทั้งยา A และยาอื่นทุกรายการในใบยานั้น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: To be ข้อ 2.2
```

### TC-SBH-4438-006 - ตรวจสอบ Highlight แถวยา substance เดียวกันในทุกใบยา

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. มียา A ≥ 2 ใบยา และยา B ≥ 1 ใบยา · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. ดูแถวยา A และยา B ในทุกใบยา

## Expected Result
แถวยา A และแถวยา B ถูก Highlight สีเหลืองในทุกใบยาที่มียานั้น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 · BR 5
```

### TC-SBH-4438-007 - ตรวจสอบแถวยาที่ไม่ใช่ substance เดียวกันไม่ถูก Highlight

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. (ใบยามียาอื่นร่วมกับยา A / ยา B) · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. ดูแถวยาอื่นที่ไม่ใช่ยา A / ยา B ในทุกใบยา

## Expected Result
แถวยาอื่นทุกแถวไม่มี Highlight สีเหลือง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6
```

### TC-SBH-4438-008 - ตรวจสอบใบยาเรียงจากวันที่ใหม่ไปเก่า

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. มีใบยาที่มียา A / ยา B ต่างวันกันอย่างน้อย 3 ใบ · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. ดูวันที่ใน Header ของใบยาจากบนลงล่าง

## Expected Result
Header ใบยาเรียงวันที่จากใหม่สุด (บนสุด) ไปเก่าสุด (ล่างสุด)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 6 · To be ข้อ 2.3
```

### TC-SBH-4438-009 - ตรวจสอบคอลัมน์ของรายการยาแสดงตามที่กำหนด

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-009
Case Type: Happy
Test Type: UIUX

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. ดูหัวคอลัมน์ของ Grid และข้อมูลแถวยา A 1 แถว เทียบกับใบยาจริง

## Expected Result
แสดงคอลัมน์ # Stock · ชื่อยา · จำนวน · หน่วย · วิธีใช้ · ผู้สั่งยา ครบ · ข้อมูลแถวยา A ตรงกับใบยาจริง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: To be ข้อ 2.4
```

## TS-SBH-4438-UHP - ไม่แสดงใบยาที่ไม่มียา same substance

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4438-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Pharmacy — ประวัติใบยา (Med compare)
- Requirement ที่อ้างอิง: SBH-4438 — [Pharmacy] Med compare/Med history - ปรับ Logic และ UI ในการเอายามาเปรียบเทียบกัน

วัตถุประสงค์
- ยืนยันว่าผลลัพธ์ไม่รวมใบยาที่ไม่มียา same substance กับยาที่คลิก

ขอบเขต Requirement
- AC 3

ความเสี่ยง
- ใบยาที่ไม่เกี่ยวข้องปนในผลลัพธ์ เภสัชหายาที่ต้องเทียบได้ช้า

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4438-010 - ตรวจสอบใบยาที่ไม่มียา substance เดียวกันไม่แสดงในผลลัพธ์

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-010
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. มีใบยาที่จ่ายแล้วที่ไม่มีทั้งยา A และยา B อย่างน้อย 1 ใบ (จดวันที่ / VN ไว้) · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. เลื่อนดูผลลัพธ์ทั้งหมดใน Panel ประวัติใบยา หาใบยาที่จดไว้

## Expected Result
ใบยาที่ไม่มียา A / ยา B ไม่แสดงในผลลัพธ์

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · ยึด AC ในการ์ดตามผู้ใช้สั่ง (SBH-4722 บอกว่า Dev แสดงทุกใบยา ไฮไลต์อย่างเดียว)
```

## TS-SBH-4438-EDG - ไม่มีประวัติยา โหลดเพิ่ม Filter และปุ่มสลับ Med compare v2

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4438-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Pharmacy — ประวัติใบยา (Med compare)
- Requirement ที่อ้างอิง: SBH-4438 — [Pharmacy] Med compare/Med history - ปรับ Logic และ UI ในการเอายามาเปรียบเทียบกัน

วัตถุประสงค์
- ยืนยันการแสดงผลเมื่อไม่มีประวัติยา เมื่อมีใบยาจำนวนมาก เมื่อใช้ Filter ร่วม และการสลับระหว่างแบบใหม่กับแบบเดิม

ขอบเขต Requirement
- AC 7
- พฤติกรรมจาก Sub-Issue SBH-4722 ที่ผู้ใช้สั่งเพิ่ม: โหลดทีละ 10 ใบ · Filter คงอยู่ · ปุ่มสลับจำค่า · แบบเดิม (v1) ไม่เปลี่ยน

ความเสี่ยง
- ผู้ป่วยประวัติยาวโหลดไม่ครบ / ซ้ำ ทำให้เทียบยาไม่ครบ
- คลิกยาแล้ว Filter หาย ต้องตั้งใหม่ทุกครั้ง
- เปิด v2 แล้วกระทบหน้าแบบเดิมที่ไซต์อื่นใช้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement · TC 012–015 จาก SBH-4722 ตามที่ผู้ใช้สั่งเพิ่ม
```

### TC-SBH-4438-011 - ตรวจสอบแสดงสถานะไม่มีข้อมูลเมื่อผู้ป่วยไม่มีประวัติยา substance เดียวกัน

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-011
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ข. มี Order รอยืนยันที่สั่งยา A แต่ไม่เคยได้ยา A / ยา B มาก่อน · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย ข. > แท็บ "สร้างใบยา" > คลิกชื่อยา A

## Expected Result
Panel ประวัติใบยาแสดงสถานะว่าไม่มีข้อมูล · ไม่แสดงรายการใบยา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 · ยึด AC ในการ์ดตามผู้ใช้สั่ง (SBH-4722 บอกว่า Dev แสดงข้อความ "ไม่พบ" พร้อมรายการทั้งหมด)
```

### TC-SBH-4438-012 - ตรวจสอบโหลดใบยาชุดถัดไปเมื่อเลื่อนถึงท้ายลิสต์

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-012
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ค. มีใบยาที่มียา A มากกว่า 10 ใบ · มี Order รอยืนยันที่สั่งยา A · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย ค. > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. นับ Header ใบยาที่แสดงครั้งแรก
4. เลื่อนลงถึงท้ายลิสต์ (ถ้าไม่โหลดเองให้กด "โหลดเพิ่ม")

## Expected Result
ครั้งแรกแสดง 10 ใบยา · เลื่อนถึงท้ายแล้วได้ใบยาชุดถัดไปต่อท้ายในลิสต์เดิม · ไม่มีใบยาซ้ำ · ยังเรียงจากวันที่ใหม่ไปเก่า

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Sub-Issue SBH-4722 (โหลดทีละ 10 ใบ) · ผู้ใช้สั่งเพิ่ม
```

### TC-SBH-4438-013 - ตรวจสอบคลิกรายการยาแล้ว Filter อื่นที่ตั้งไว้ยังคงอยู่

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-013
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. มีใบยาที่มียา A อย่างน้อย 2 ใบ ต่างคลินิก หรือต่างช่วงวันที่ · Order รอยืนยันมียา A และยาตัวที่ 2 (ยา C) · เปิดปุ่มสลับ "Med compare v2" แล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A (Panel ประวัติใบยาเปิด)
3. ใน Panel ประวัติใบยา ตั้ง Filter ช่วงวันที่ หรือคลินิก ให้เหลือบางใบยา
4. คลิกชื่อยา C ในรายการยาครั้งปัจจุบัน แล้วคลิกชื่อยา A อีกครั้ง

## Expected Result
Filter ช่วงวันที่ / คลินิกที่ตั้งไว้ยังอยู่หลังคลิกยา · ผลลัพธ์แสดงเฉพาะใบยาที่อยู่ในเงื่อนไข Filter นั้น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Sub-Issue SBH-4722 (คลิกยาแล้ว Filter อื่นคงอยู่) · ผู้ใช้สั่งเพิ่ม
```

### TC-SBH-4438-014 - ตรวจสอบปุ่มสลับ Med compare v2 ยังเปิดอยู่หลังโหลดหน้าใหม่

Status: Not Run · Priority: Low · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-014
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. · ปุ่มสลับ "Med compare v2" ปิดอยู่ (ค่าเริ่มต้น)
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. ใน Panel ประวัติใบยา แท็บ "OPD / Home med" เปิดปุ่มสลับ "Med compare v2"
4. Refresh หน้า (F5) แล้วคลิกชื่อยา A อีกครั้ง

## Expected Result
หลัง Refresh ปุ่มสลับ "Med compare v2" ยังเปิดอยู่ · ประวัติใบยาแสดงแบบลิสต์ต่อเนื่อง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Sub-Issue SBH-4722 (จำค่าต่อ Browser) · ผู้ใช้สั่งเพิ่ม
```

### TC-SBH-4438-015 - ตรวจสอบปิดปุ่มสลับ Med compare v2 แล้วประวัติใบยาแสดงแบบเดิม

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4438-015
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยชุดข้อมูล ก. · ปุ่มสลับ "Med compare v2" เปิดอยู่
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > แท็บ "สร้างใบยา" > คลิกชื่อยา A
3. ใน Panel ประวัติใบยา แท็บ "OPD / Home med" ปิดปุ่มสลับ "Med compare v2"
4. คลิกชื่อยา A อีกครั้ง

## Expected Result
ประวัติใบยากลับเป็นแบบเดิม: รายการใบยาด้านซ้าย เลือกดูทีละใบ · ไม่แสดงลิสต์ต่อเนื่อง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Sub-Issue SBH-4722 (v1 ไม่เปลี่ยน) · ผู้ใช้สั่งเพิ่ม
```
