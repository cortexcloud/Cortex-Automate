# Draft Test Structure — SBH-4364 [Pharmacy] เพิ่มการแสดงบ้านเลขที่ยาบนฉลากยา

> สถานะ: **สร้างใน Linear แล้ว** (11 ธ.ค. 2026 · connector บัญชี Pearsu · assign Suchat)
> - EXE SBH-4813 · HPY SBH-4816 (TC 001–003 = SBH-4822 / 4826 / 4829) · EDG SBH-4819 (TC 004–007 = SBH-4832 / 4835 / 4838 / 4840) · Not Run
> - การ์ดยังไม่มี Sub-Issue / EXE / TC เดิม · ไม่มีคอมเมนต์ · สถานะ Testing · Assignee: Suchat
> - PR ที่ผูก: cortex-testing #1829 "add medication_shelf_code setup entity and shelf code on SBH medication sticker" · cortex-api #3400 "print the current medication shelf code on prescription labels"
>   → คำถาม Blocking ในการ์ดน่าจะได้คำตอบเป็นทาง **B (เพิ่ม field ใหม่ + หน้าจอตั้งค่า)** แต่ยังไม่รู้ว่าหน้าตั้งค่าอยู่เมนูไหน — ต้องสำรวจ Dev-X ก่อนรัน
> - ยึด Acceptance Criteria 5 ข้อ + Expected Behavior · 1 TC = 1 พฤติกรรม · ใส่เฉพาะข้อที่จะทดสอบจริง
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 7 = **10 ใบ** (HPY 3 · EDG 4)
> - ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972
> - Run Type CT (การ์ดผูก Cycle) · Version V2.10.0 (label `VERSION 2.10.0`) · Project: UAT#3 Cashier, Pharmacy, Queue · Priority การ์ดแม่ Urgent
> - ผู้ใช้ยืนยัน: Env Dev-X / SBH Prod · QA Module : Pharmacy · QA Sub-module / Feature : Prescription

Requirement: SBH-4364 — [Pharmacy] เพิ่มการแสดงบ้านเลขที่ยาบนฉลากยา
URL: https://linear.app/cortexcloud/issue/SBH-4364
Project: UAT#3 Cashier, Pharmacy, Queue · Team: SBH Project · Priority: Urgent · State: Testing
Assignee: Suchat · สร้างโดย Chalermrat (Bess) · Labels: VERSION 2.10.0, Masterdata, 🍄 Improvement, For OPD Biz Sim - SBH
การ์ดที่เกี่ยวข้อง: SBH-4537 (Validate Clinic รวม Issue) · CTXN-13333 (รวม requirement 2.10.0)

## AC → TC

| AC | Expected ตามการ์ด | TC |
|---|---|---|
| 1 | NSS 0.9% 100 ML มี `E4-1-6` → พิมพ์ฉลาก แสดง `E4-1-6` ที่มุมล่างขวา | 001 |
| 2 | ยาไม่มีรหัสช่องวางยา → พิมพ์ได้ไม่มี error · ตำแหน่งว่าง · ข้อมูลอื่นไม่เลื่อน | 004 · 005 |
| 3 | แก้ `E4-1-6` → `E4-1-7` แล้วพิมพ์ฉลากหลังแก้ แสดง `E4-1-7` | 002 |
| 4 | รหัสช่องวางยาที่ยาวสุดตาม format → แสดงครบ ไม่ทับ QR code / VN / ชื่อยา / ชื่อผู้ป่วย / วิธีใช้ยา | 006 |
| 5 | ฉลากเคยพิมพ์ด้วย `E4-1-6` แล้วแก้เป็น `E4-1-7` → Reprint แสดง `E4-1-7` | 003 |
| Expected Behavior | ฉลากแสดงรหัสช่องวางยา "ของยารายการนั้น" | 007 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบฉลากยาแสดงรหัสช่องวางยาที่มุมล่างขวาเมื่อยามีรหัสช่องวางยา | ฉลาก NSS 0.9% 100 ML แสดง `E4-1-6` ที่มุมล่างขวา |
| 002 | HPY | ตรวจสอบฉลากยาแสดงรหัสช่องวางยาค่าใหม่เมื่อพิมพ์หลังแก้ไขรหัสช่องวางยา | ฉลากใบยาใหม่แสดง `E4-1-7` · ไม่แสดง `E4-1-6` |
| 003 | HPY | ตรวจสอบฉลากยาที่พิมพ์ซ้ำแสดงรหัสช่องวางยาค่าปัจจุบันหลังแก้ไข | ฉลากที่ Reprint แสดง `E4-1-7` (ค่าปัจจุบัน) · ไม่แสดง `E4-1-6` |
| 004 | EDG | ทดสอบพิมพ์ฉลากยาที่ไม่มีรหัสช่องวางยาได้โดยไม่มี error | สร้างใบยา + พิมพ์ฉลากสำเร็จ · ไม่มี error · ได้ฉลากของยารายการนั้น |
| 005 | EDG | ตรวจสอบฉลากยาที่ไม่มีรหัสช่องวางยาเว้นตำแหน่งว่างและข้อมูลอื่นไม่เลื่อน | มุมล่างขวาว่าง (ไม่มีข้อความ / null / -) · ข้อมูลอื่นอยู่ตำแหน่งเดียวกับฉลากที่มีรหัสช่องวางยา |
| 006 | EDG | ตรวจสอบรหัสช่องวางยาความยาวสูงสุดแสดงครบไม่ทับข้อมูลอื่นบนฉลาก | แสดงรหัสช่องวางยาครบทุกตัวอักษร · ไม่ทับ QR code / VN / ชื่อยา / ชื่อผู้ป่วย / วิธีใช้ยา |
| 007 | EDG | ตรวจสอบฉลากยาแต่ละรายการแสดงรหัสช่องวางยาของยารายการนั้นเมื่อใบยามีหลายรายการ | ฉลาก NSS แสดง `E4-1-6` · ฉลากยาตัวที่ 2 แสดงรหัสช่องวางยาของยาตัวนั้น · ไม่สลับกัน |

## ก่อนรันต้องรู้

- ทางพิมพ์ฉลาก (จาก references/screens/opd.md): ห้องยา > Order รอยืนยัน > `สร้างใบยา` → พิมพ์อัตโนมัติ 2 งาน (ใบสั่งยา A4 + ฉลาก `print?printer=custom_medication_sticker`) · ดักไฟล์ PDF ฉลากด้วย `capturePrintJobs` แล้วเปิดดูภาพ
- ทาง Reprint: หน้าใบยา > `พิมพ์ใบยา ▾` > `พิมพ์ฉลากยาทั้งหมด`
- **หน้าตั้งค่ารหัสช่องวางยา (medication_shelf_code) ยังไม่รู้อยู่เมนูไหน** — ต้องสำรวจ Dev-X ก่อนรัน TC 002 / 003 / 006 (แก้ค่า) · ถ้าไม่มีหน้าจอให้แก้ ต้องถาม Dev ว่าตั้งค่าทางไหน
- ยาที่ใช้: NSS 0.9% 100 ML (ตาม AC) ต้องมีในคลังห้องยา · ยา X ที่ไม่มีรหัสช่องวางยา · ยาตัวที่ 2 ที่มีรหัสช่องวางยาต่างจาก NSS
- TC 002 / 003 แก้ค่ารหัสช่องวางยาของ NSS → หลังจบชุด ตั้งกลับเป็น `E4-1-6` (ถามผู้ใช้ก่อน)
- TC 006 ต้องรู้ความยาวสูงสุดตาม format ที่ รพ. ใช้ก่อน (ดู gap ข้อ 1)

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

Expected behavior
1. Format / ความยาวสูงสุดของรหัสช่องวางยาที่ รพ. ใช้ — การ์ดบอกแค่ "ยาวสุดตาม format" ไม่ระบุตัวเลข (TC 006 ใช้ค่านี้)
2. หน้าตั้งค่ารหัสช่องวางยาอยู่เมนูไหน และใครแก้ได้ (คำถาม Non-blocking ในการ์ดยังไม่มีคำตอบ)
3. Label template อื่นนอกจากฉลากยา SBH (เช่น ฉลากยา IPD / ฉลากยาไปรษณีย์ / ใบ Refill) ต้องแสดงรหัสช่องวางยาด้วยไหม — Dependencies บอก "ทุกแบบที่ต้องแสดง" แต่ไม่ได้ลิสต์

Validation
4. หน้าตั้งค่า: บันทึกค่าว่าง / ค่าซ้ำกับยาอื่น / อักขระพิเศษ / ยาวเกิน format ต้องเป็นอย่างไร — การ์ดไม่ระบุ

Edge cases
5. ลบรหัสช่องวางยาออก (จากมีค่า → ว่าง) แล้ว Reprint ฉลากเก่า ต้องเว้นว่างใช่ไหม
6. Assumption "ค่าเดียวต่อยา ไม่แยกห้องยา" — ถ้าภายหลังมีห้องยาเพิ่ม การ์ดไม่ครอบคลุม (ไม่ทดสอบรอบนี้)

Permission / role
7. role ใดเข้าหน้าตั้งค่ารหัสช่องวางยาได้ (เภสัช / Super_User) — การ์ดไม่ระบุ

---

# EXE — SBH-4364

## EXE - CT - V2.10.0  (parent: SBH-4364)

Status: Ready for Testing · Labels: VERSION 2.10.0, Masterdata, 🍄 Improvement, For OPD Biz Sim - SBH + QA Module : Pharmacy + QA Sub-module / Feature : Prescription + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: Pharmacy — ฉลากยา (รหัสช่องวางยา)
- Requirement ที่อ้างอิง: SBH-4364 — [Pharmacy] เพิ่มการแสดงบ้านเลขที่ยาบนฉลากยา
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ฉลากยาแสดงรหัสช่องวางยาของยารายการนั้นที่มุมล่างขวา
- ยาไม่มีรหัสช่องวางยา ฉลากพิมพ์ได้ปกติ เว้นตำแหน่งว่าง
- แก้ไขรหัสช่องวางยาแล้ว ฉลากที่พิมพ์ใหม่และฉลากที่พิมพ์ซ้ำแสดงค่าปัจจุบัน
- รหัสช่องวางยาความยาวสูงสุดไม่ทับข้อมูลอื่นบนฉลาก

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

# Scenario และ Test Case

## TS-SBH-4364-HPY - แสดงรหัสช่องวางยาบนฉลากยาและอัปเดตตามค่าที่แก้ไข

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4364-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Pharmacy — ฉลากยา
- Requirement ที่อ้างอิง: SBH-4364 — [Pharmacy] เพิ่มการแสดงบ้านเลขที่ยาบนฉลากยา

วัตถุประสงค์
- ยืนยันว่าฉลากยาแสดงรหัสช่องวางยาที่มุมล่างขวา และแสดงค่าปัจจุบันทั้งการพิมพ์ใหม่และการพิมพ์ซ้ำหลังแก้ไข

ขอบเขต Requirement
- AC 1 · AC 3 · AC 5

ความเสี่ยง
- ฉลากแสดงรหัสช่องวางยาเก่าหลังย้ายตำแหน่งยา ผู้จัดยาหยิบยาผิดช่อง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4364-001 - ตรวจสอบฉลากยาแสดงรหัสช่องวางยาที่มุมล่างขวาเมื่อยามีรหัสช่องวางยา

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4364-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: NSS 0.9% 100 ML ตั้งรหัสช่องวางยา E4-1-6 แล้ว · ผู้ป่วยมี Visit และแพทย์สั่ง NSS 0.9% 100 ML ลงนามแล้ว
2. Login ด้วย user ห้องยา > ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย
3. กด "สร้างใบยา" (ระบบพิมพ์ฉลากยาอัตโนมัติ)
4. เปิดดูฉลากยา NSS 0.9% 100 ML ที่พิมพ์ออกมา

## Expected Result
ฉลากยา NSS 0.9% 100 ML แสดงรหัสช่องวางยา "E4-1-6" ที่มุมล่างขวา

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-4364-002 - ตรวจสอบฉลากยาแสดงรหัสช่องวางยาค่าใหม่เมื่อพิมพ์หลังแก้ไขรหัสช่องวางยา

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4364-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: NSS 0.9% 100 ML มีรหัสช่องวางยา E4-1-6
2. เข้าหน้าตั้งค่ารหัสช่องวางยา > แก้ NSS 0.9% 100 ML จาก E4-1-6 เป็น E4-1-7 > บันทึก
3. ผู้ป่วยรายใหม่ (หรือ Order ใหม่) แพทย์สั่ง NSS 0.9% 100 ML ลงนามแล้ว
4. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > กด "สร้างใบยา"
5. เปิดดูฉลากยา NSS 0.9% 100 ML ที่พิมพ์ออกมา

## Expected Result
ฉลากยาแสดงรหัสช่องวางยา "E4-1-7" ที่มุมล่างขวา · ไม่แสดง "E4-1-6"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-4364-003 - ตรวจสอบฉลากยาที่พิมพ์ซ้ำแสดงรหัสช่องวางยาค่าปัจจุบันหลังแก้ไข

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4364-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาที่มี NSS 0.9% 100 ML สร้างและพิมพ์ฉลากแล้วตอนรหัสช่องวางยาเป็น E4-1-6 (ฉลากเดิมแสดง E4-1-6)
2. เข้าหน้าตั้งค่ารหัสช่องวางยา > แก้ NSS 0.9% 100 ML เป็น E4-1-7 > บันทึก
3. ห้องยา > เปิดใบยาเดิม > "พิมพ์ใบยา ▾" > "พิมพ์ฉลากยาทั้งหมด"
4. เปิดดูฉลากยา NSS 0.9% 100 ML ที่พิมพ์ซ้ำ

## Expected Result
ฉลากที่พิมพ์ซ้ำแสดงรหัสช่องวางยา "E4-1-7" (ค่าปัจจุบัน) ที่มุมล่างขวา · ไม่แสดง "E4-1-6"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5
```

## TS-SBH-4364-EDG - ฉลากยากรณีไม่มีรหัสช่องวางยา ความยาวสูงสุด และหลายรายการ

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4364-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Pharmacy — ฉลากยา
- Requirement ที่อ้างอิง: SBH-4364 — [Pharmacy] เพิ่มการแสดงบ้านเลขที่ยาบนฉลากยา

วัตถุประสงค์
- ยืนยันว่าฉลากยายังพิมพ์ได้ถูกต้องเมื่อยาไม่มีรหัสช่องวางยา เมื่อรหัสช่องวางยาที่ยาวสุด และเมื่อใบยามีหลายรายการ

ขอบเขต Requirement
- AC 2 · AC 4 · Expected Behavior (รหัสช่องวางยาของยารายการนั้น)

ความเสี่ยง
- ยาที่ยังไม่ตั้งรหัสช่องวางยาทำให้พิมพ์ฉลากไม่ได้ หรือแสดงคำว่า null
- รหัสช่องวางยาที่ยาวทับข้อมูลสำคัญ (ชื่อยา / วิธีใช้ยา) อ่านฉลากไม่ได้
- ฉลากใบยาหลายรายการแสดงรหัสช่องวางยาสลับกัน ผู้จัดยาหยิบผิดช่อง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4364-004 - ทดสอบพิมพ์ฉลากยาที่ไม่มีรหัสช่องวางยาได้โดยไม่มี error

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4364-004
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ยา X ยังไม่กำหนดรหัสช่องวางยา · ผู้ป่วยมี Visit และแพทย์สั่งยา X ลงนามแล้ว
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย
3. กด "สร้างใบยา" (ระบบพิมพ์ฉลากยาอัตโนมัติ)

## Expected Result
สร้างใบยาและพิมพ์ฉลากยาสำเร็จ ("พิมพ์ใบสั่งยาและฉลากยาเรียบร้อยแล้ว") · ไม่มี error · ได้ฉลากของยา X

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-4364-005 - ตรวจสอบฉลากยาที่ไม่มีรหัสช่องวางยาเว้นตำแหน่งว่างและข้อมูลอื่นไม่เลื่อน

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-4364-005
Case Type: Edge
Test Type: UIUX

## Test Step
1. Precondition: ฉลากยา X (ไม่มีรหัสช่องวางยา) จาก TC-004 · ฉลาก NSS 0.9% 100 ML (มี E4-1-6) จาก TC-001
2. เปิดดูฉลากยา X ตำแหน่งมุมล่างขวา
3. เทียบตำแหน่งข้อมูลอื่น (ชื่อยา · ชื่อผู้ป่วย · วิธีใช้ยา · QR code · VN) กับฉลาก NSS 0.9% 100 ML

## Expected Result
มุมล่างขวาของฉลากยา X ว่าง (ไม่มีข้อความ null / undefined / -) · ข้อมูลอื่นอยู่ตำแหน่งเดียวกับฉลากที่มีรหัสช่องวางยา ไม่เลื่อน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-4364-006 - ตรวจสอบรหัสช่องวางยาความยาวสูงสุดแสดงครบไม่ทับข้อมูลอื่นบนฉลาก

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-4364-006
Case Type: Edge
Test Type: UIUX

## Test Step
1. Precondition: ทราบความยาวสูงสุดของรหัสช่องวางยาตาม format ที่ รพ. ใช้ (รอยืนยัน)
2. เข้าหน้าตั้งค่ารหัสช่องวางยา > ตั้งรหัสช่องวางยาของยา 1 รายการเป็นค่ายาวสุดตาม format > บันทึก
3. ผู้ป่วยมี Visit และแพทย์สั่งยานั้นลงนามแล้ว > ห้องยา > กด "สร้างใบยา"
4. เปิดดูฉลากยาที่พิมพ์ออกมา

## Expected Result
แสดงรหัสช่องวางยาครบทุกตัวอักษรที่มุมล่างขวา · ไม่ทับ QR code, VN, ชื่อยา, ชื่อผู้ป่วย, วิธีใช้ยา

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · เทคนิค: BVA — ขอบบนของความยาวตาม format
```

### TC-SBH-4364-007 - ตรวจสอบฉลากยาแต่ละรายการแสดงรหัสช่องวางยาของยารายการนั้นเมื่อใบยามีหลายรายการ

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4364-007
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: NSS 0.9% 100 ML มีรหัสช่องวางยา E4-1-6 · ยา Y มีรหัสช่องวางยาค่าอื่น (เช่น E4-1-4)
2. ผู้ป่วยมี Visit และแพทย์สั่ง NSS 0.9% 100 ML + ยา Y ในคำสั่งเดียวกัน ลงนามแล้ว
3. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > กด "สร้างใบยา"
4. เปิดดูฉลากยาทั้ง 2 ใบ

## Expected Result
ฉลาก NSS 0.9% 100 ML แสดง "E4-1-6" · ฉลากยา Y แสดงรหัสช่องวางยาของยา Y · ไม่สลับกัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Expected Behavior ข้อ 1 ("รหัสช่องวางยาของยารายการนั้น")
```
