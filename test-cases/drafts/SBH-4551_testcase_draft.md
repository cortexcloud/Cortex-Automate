# Draft Test Structure — SBH-4551

> สถานะ: **สร้างใน Linear แล้ว (22 ธ.ค. 2026) · ยังไม่รัน** — EXE SBH-5321 → HPY SBH-5322 → TC 001–005 = SBH-5323–5327 (ห้ามสร้างซ้ำ)
>   - Env SBH Dev / SBH Prod · QA Module : OPD (ไม่มี label Registration) · Sub-module : Registration · สร้างด้วยบัญชี Suticha M. assign Suchat
> - การ์ดยังไม่มี EXE / Scenario / TC เดิม · Sub-Issue มีแค่งาน Dev SBH-4863 (cortex-api · Done · 2.10.0)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ชุดนี้ = EXE 1 + Scenario 1 + TC 5 = **7 ใบ** (HPY 5)
> - Run Type RT (การ์ดบั๊ก Retest) · Version V2.10.0 (label `VERSION 2.10.0`) · Assignee: Suchat · Project: - (การ์ดแม่ไม่มี Project)
> - **รอผู้ใช้ยืนยัน:** Env · QA Module · QA Sub-module / Feature · บัญชี Linear ที่ใช้สร้าง · แล้วรอ "สร้างได้"

Requirement: SBH-4551 — [Bug][REG-003][Registration] - เปิด Visit ขอเอกสาร / ยากลาง / ห้องหัตถการรวม จากช่อง "หรือรับบริการ" ไม่ได้
URL: https://linear.app/cortexcloud/issue/SBH-4551
Project: - · Team: SBH Project · State: Testing · Cycle: ไม่มี
Labels: VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG
Assignee: Suchat Chancherngsilapakul

สิ่งที่การ์ดกำหนด
1. Expected: เปิด Visit จากช่อง "หรือรับบริการ" ได้ทั้ง 3 บริการ (ขอเอกสาร / ยากลาง / ห้องหัตถการรวม) และได้เลข VN
   Actual: + Visit ใหม่ → "หรือรับบริการ" → เลือกบริการ → สร้าง → ขึ้น "ไม่พบข้อมูล ประเภทคิว Service รหัส …" และไม่เกิด Visit
2. Technical: `CreateVisit` ตอบ `ErrQueueTypeServiceCodeNotFound` · บริการเจาะเลือดและรังสีสร้าง Visit ได้ (HN 6905197 ขอเอกสาร · HN 6905201 ยากลาง / ห้องหัตถการรวม)
3. งาน Dev SBH-4863: ประเภทคิวที่ไม่มี service_code (B ขอเอกสาร · M ยากลาง · SHPR ห้องหัตถการรวม) ให้สร้าง Visit แบบ walk-in เป็นคิวปกติ · `refill` / `buy_back` ต้องไม่เปลี่ยน
4. Environment ในการ์ด: SBH Prod · User1 (Super_User) · Station-OPD BizSim(New) REG-003, REG-006 · ทดสอบ 01/12/2569

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | เปิด Visit บริการ "ขอเอกสาร" จากช่อง "หรือรับบริการ" ได้ | สร้าง Visit ได้และได้เลข VN · ไม่ขึ้น "ไม่พบข้อมูล ประเภทคิว Service" |
| 002 | HPY | เปิด Visit บริการ "ยากลาง" จากช่อง "หรือรับบริการ" ได้ | สร้าง Visit ได้และได้เลข VN · ไม่ขึ้น "ไม่พบข้อมูล ประเภทคิว Service" |
| 003 | HPY | เปิด Visit บริการ "ห้องหัตถการรวม" จากช่อง "หรือรับบริการ" ได้ | สร้าง Visit ได้และได้เลข VN · ไม่ขึ้น "ไม่พบข้อมูล ประเภทคิว Service" |
| 004 | HPY | เปิด Visit บริการ "เจาะเลือด" จากช่อง "หรือรับบริการ" ได้เหมือนเดิมหลังแก้ | สร้าง Visit ได้และได้เลข VN (ไม่พังหลังแก้) |
| 005 | HPY | เปิด Visit บริการ "รังสี" จากช่อง "หรือรับบริการ" ได้เหมือนเดิมหลังแก้ | สร้าง Visit ได้และได้เลข VN (ไม่พังหลังแก้) |

| ข้อในการ์ด | TC |
|---|---|
| ข้อ 1 — ขอเอกสารสร้าง Visit ได้ | 001 |
| ข้อ 1 — ยากลางสร้าง Visit ได้ | 002 |
| ข้อ 1 — ห้องหัตถการรวมสร้าง Visit ได้ | 003 |
| ข้อ 2 — เจาะเลือดสร้างได้อยู่แล้ว (ต้องไม่พังหลังแก้) | 004 |
| ข้อ 2 — รังสีสร้างได้อยู่แล้ว (ต้องไม่พังหลังแก้) | 005 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- บัญชี User1 (Super_User) ตามการ์ด
- ผู้ป่วยที่ยังไม่มี Visit เปิดค้าง (สร้างผู้ป่วย UAT ใหม่ได้) · TC 001–005 ใช้คนละ Visit — ปิด / ยกเลิก Visit ของ TC ก่อนหน้าก่อนทำข้อถัดไป หรือใช้ผู้ป่วยแยกราย

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: Dev (SBH-4863) บอกว่า Visit ที่สร้างเป็น "คิวปกติ" แต่การ์ดแม่ไม่ระบุว่าคิวต้องเป็นเลข / รหัสอะไร (ตรวจได้แค่ว่าได้ VN)
2. Expected behavior: `refill` / `buy_back` ต้องไม่เปลี่ยน (SBH-4863) — การ์ดแม่ไม่ได้ระบุขั้นตอนเทส จึงไม่ทำ TC
3. Error handling: ข้อความ "ไม่พบข้อมูล ประเภทคิว Service รหัส …" ไม่แสดงรหัส (Technical) — การ์ดไม่บอกว่าต้องแก้ข้อความ
4. Edge cases: ประเภทคิวอื่นอีก 10 จาก 13 ตัวที่ไม่มี service_code (ตาม SBH-4863) — การ์ดทดสอบแค่ 3 บริการ

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: -
Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG) + QA Module : Registration (รอยืนยัน) + QA Sub-module / Feature : เปิด Visit (รอยืนยัน) + QA Run : Retest

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: Registration / เปิด Visit
- Requirement ที่อ้างอิง: SBH-4551 — [Bug][REG-003][Registration] - เปิด Visit ขอเอกสาร / ยากลาง / ห้องหัตถการรวม จากช่อง "หรือรับบริการ" ไม่ได้
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- เปิด Visit จากช่อง "หรือรับบริการ" ได้ทั้ง ขอเอกสาร / ยากลาง / ห้องหัตถการรวม
- บริการเดิมที่เปิดได้อยู่แล้ว (เจาะเลือด / รังสี) ยังเปิดได้หลังแก้

หมายเหตุ
- สร้างจาก Expected Result ของ requirement (SBH-4551) โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4551-HPY - เปิด Visit จากช่อง "หรือรับบริการ"

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4551-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Registration / เปิด Visit
- Requirement ที่อ้างอิง: SBH-4551 — [Bug][REG-003][Registration] - เปิด Visit ขอเอกสาร / ยากลาง / ห้องหัตถการรวม จากช่อง "หรือรับบริการ" ไม่ได้

วัตถุประสงค์
- ยืนยันว่าเปิด Visit จากช่อง "หรือรับบริการ" ได้ครบทุกบริการ โดยเฉพาะ 3 บริการที่เคยสร้างไม่ได้ และบริการเดิมไม่พังหลังแก้

ขอบเขต Requirement
- ขอเอกสาร · ยากลาง · ห้องหัตถการรวม สร้าง Visit ได้และได้เลข VN
- เจาะเลือด · รังสี สร้าง Visit ได้เหมือนเดิม

ความเสี่ยง
- ผู้ป่วยมารับบริการเดินเข้าห้องเอกสาร / ยากลาง / หัตถการ แต่เวชระเบียนเปิด Visit ไม่ได้
- การแก้ให้รองรับประเภทคิวที่ไม่มี service_code ทำให้บริการเดิม (เจาะเลือด / รังสี) พัง

หมายเหตุ
- อิงตาม Expected Result ของ requirement + งาน Dev SBH-4863
```

### TC-SBH-4551-001 - เปิด Visit บริการ "ขอเอกสาร" จากช่อง "หรือรับบริการ" ได้

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4551-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เวชระเบียน > ค้น HN ผู้ป่วยที่ไม่มี Visit เปิดค้าง
2. กด "+ Visit ใหม่" > ช่อง "หรือรับบริการ" > เลือก "ขอเอกสาร"
3. กด "สร้าง"

## Expected Result
- สร้าง Visit ได้และได้เลข VN
- ไม่ขึ้นข้อความ "ไม่พบข้อมูล ประเภทคิว Service รหัส …"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ประเภทคิว B · Prod 1 ธ.ค. HN 6905197 `CreateVisit` ตอบ ErrQueueTypeServiceCodeNotFound (แก้ใน SBH-4863)
```

### TC-SBH-4551-002 - เปิด Visit บริการ "ยากลาง" จากช่อง "หรือรับบริการ" ได้

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4551-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เวชระเบียน > ค้น HN ผู้ป่วยที่ไม่มี Visit เปิดค้าง
2. กด "+ Visit ใหม่" > ช่อง "หรือรับบริการ" > เลือก "ยากลาง"
3. กด "สร้าง"

## Expected Result
- สร้าง Visit ได้และได้เลข VN
- ไม่ขึ้นข้อความ "ไม่พบข้อมูล ประเภทคิว Service รหัส …"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ประเภทคิว M · Prod 1 ธ.ค. HN 6905201 สร้างไม่ได้
```

### TC-SBH-4551-003 - เปิด Visit บริการ "ห้องหัตถการรวม" จากช่อง "หรือรับบริการ" ได้

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4551-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เวชระเบียน > ค้น HN ผู้ป่วยที่ไม่มี Visit เปิดค้าง
2. กด "+ Visit ใหม่" > ช่อง "หรือรับบริการ" > เลือก "ห้องหัตถการรวม"
3. กด "สร้าง"

## Expected Result
- สร้าง Visit ได้และได้เลข VN
- ไม่ขึ้นข้อความ "ไม่พบข้อมูล ประเภทคิว Service รหัส …"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: ประเภทคิว SHPR · Prod 1 ธ.ค. HN 6905201 สร้างไม่ได้
```

### TC-SBH-4551-004 - เปิด Visit บริการ "เจาะเลือด" จากช่อง "หรือรับบริการ" ได้เหมือนเดิมหลังแก้

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4551-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เวชระเบียน > ค้น HN ผู้ป่วยที่ไม่มี Visit เปิดค้าง
2. กด "+ Visit ใหม่" > ช่อง "หรือรับบริการ" > เลือก "เจาะเลือด"
3. กด "สร้าง"

## Expected Result
- สร้าง Visit ได้และได้เลข VN (ไม่พังหลังแก้)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: การ์ดบอกว่าเจาะเลือดสร้างได้อยู่แล้ว — ตรวจว่าการแก้ไม่ทำให้พัง
```

### TC-SBH-4551-005 - เปิด Visit บริการ "รังสี" จากช่อง "หรือรับบริการ" ได้เหมือนเดิมหลังแก้

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4551-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เวชระเบียน > ค้น HN ผู้ป่วยที่ไม่มี Visit เปิดค้าง
2. กด "+ Visit ใหม่" > ช่อง "หรือรับบริการ" > เลือก "รังสี"
3. กด "สร้าง"

## Expected Result
- สร้าง Visit ได้และได้เลข VN (ไม่พังหลังแก้)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: การ์ดบอกว่ารังสีสร้างได้อยู่แล้ว — ตรวจว่าการแก้ไม่ทำให้พัง
```
