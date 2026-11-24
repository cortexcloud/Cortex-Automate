# Draft Test Structure — SBH-4243

> สถานะ: **สร้างแล้ว 18 พ.ย. 2026** (ผู้ใช้ "สร้างได้ assign ผม" · connector Nawin) — EXE SBH-4331 · TS-HPY SBH-4332 · TS-EDG SBH-4333 · TC-001–008 = SBH-4334–4341 · TC-009 = SBH-4343
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 9 = 12 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT · Version 2.10.0 (label VERSION 2.10.0 ของการ์ด) · Env Dev-X / SBH Prod
> - Label: ของการ์ด (VERSION 2.10.0) + 🍄 Improvement · Natthaphat ( MOD ) 🙈 (ตามชุด SBH-4253 ใต้การ์ดแม่เดียวกัน) + Suchart ( Jame ) 🥷 · QA Module : ER · QA Sub-module / Feature : Queue (ผู้ใช้เลือก 18 พ.ย. — ระบบไม่มี label ER Dashboard)
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat (ใส่ ID ตรง ๆ) · Project: [SBH] ER
> - Linear connector ตอนนี้ (whoami 18 พ.ย.) = **Nawin (Win)** → "สร้างโดย" จะเป็นชื่อ Nawin
> - การ์ดสถานะ In Review (PR cortex-ui #3004) — ยังไม่ได้ตรวจว่าขึ้น Dev-X แล้วหรือยัง · ยังไม่ได้สำรวจหน้าจอ
> - ค่าเวลารอตรวจที่ใช้: ESI 1 = 1 นาที ทั้ง Dev-X และ Prod (ความรู้หน้าจอเดิม — ตรวจหน้าตั้งค่าอีกครั้งก่อนรัน)

Requirement: SBH-4243 — [ER][ER Dashboard] - ซ่อน "เกินเป้าหมาย" บนการ์ดเมื่อแพทย์เริ่มตรวจแล้ว และแสดง "กำลังตรวจ" แทน
URL: https://linear.app/cortexcloud/issue/SBH-4243
Parent: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: In Review
Labels: VERSION 2.10.0 · Assignee: jetsadaporn (Dew) · คอมเมนต์: ไม่มี · Relations: ไม่มี · Sub-issue: ไม่มี · PR: cortex-ui #3004

Acceptance (จากการ์ด)
1. การ์ดผู้ป่วยที่ triage แล้วและมี `startedTreatmentAt` หลัง triage: ไม่มี alert เกิน/ถึงเป้าหมาย ไม่มีแถว "รอ … นาที" และมี tag "กำลังตรวจ"
2. การ์ดผู้ป่วยที่ triage แล้วแต่ยังไม่เริ่มตรวจ: นาฬิกาและ alert ทำงานเหมือนเดิม
- (สิ่งที่ต้องทำ) ผู้ป่วยที่ยังรอตรวจ / รอคัดกรอง / รอเตียง / รอจำหน่าย แสดงเหมือนเดิม
- `startedTreatmentAt` บันทึกเมื่อผู้มีสิทธิ์ `er:manage` เริ่มกด / พิมพ์ใน ER Physician Note

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบการ์ดผู้ป่วยแสดง tag กำลังตรวจ หลังแพทย์เริ่มบันทึก ER Physician Note | การ์ดผู้ป่วยแสดง tag "กำลังตรวจ" |
| 002 | HPY | ตรวจสอบการ์ดผู้ป่วยไม่แสดงแถว รอ mm:ss นาที หลังแพทย์เริ่มบันทึก ER Physician Note | การ์ดไม่มีแถว "รอ mm:ss นาที" |
| 003 | HPY | ตรวจสอบ alert เกินเป้าหมาย N นาที หายจากการ์ดเมื่อแพทย์เริ่มตรวจหลังเกินเวลาเป้าหมาย | ก่อนเริ่มตรวจมี alert "เกินเป้าหมาย N นาที" · หลังเริ่มตรวจ alert หาย แสดง tag "กำลังตรวจ" แทน |
| 004 | EDG | ตรวจสอบ alert เกินเป้าหมาย < 1 นาที หายจากการ์ดเมื่อแพทย์เริ่มตรวจในนาทีแรกที่เกินเป้าหมาย | ก่อนเริ่มตรวจมี alert "เกินเป้าหมาย < 1 นาที" · หลังเริ่มตรวจ alert หาย แสดง tag "กำลังตรวจ" แทน |
| 005 | EDG | ตรวจสอบการ์ดผู้ป่วยที่คัดกรองแล้วแต่แพทย์ยังไม่เริ่มตรวจ แสดงแถว รอ mm:ss นาที นับต่อเหมือนเดิม | แถว "รอ mm:ss นาที" แสดงและเวลาเดินต่อ · ไม่มี tag "กำลังตรวจ" |
| 006 | EDG | ตรวจสอบการ์ดผู้ป่วยที่คัดกรองแล้วแต่แพทย์ยังไม่เริ่มตรวจ แสดง alert เกินเป้าหมาย เมื่อรอเกินเวลาเป้าหมาย | alert "เกินเป้าหมาย N นาที" แสดงบนการ์ดเหมือนเดิม |
| 007 | EDG | ตรวจสอบการ์ดผู้ป่วยที่ยังไม่คัดกรองแต่แพทย์เริ่มบันทึก ER Physician Note ยังแสดงสถานะรอคัดกรองเหมือนเดิม | การ์ดอยู่คอลัมน์คัดกรอง แสดง "รอคัดกรอง mm:ss นาที" เหมือนเดิม · ไม่มี tag "กำลังตรวจ" |
| 008 | EDG | ตรวจสอบการ์ดผู้ป่วยรอเตียงที่แพทย์เริ่มตรวจแล้ว แสดงเหมือนเดิมโดยไม่มี tag กำลังตรวจ | การ์ดอยู่คอลัมน์รอเตียง แสดงเหมือนก่อนแก้ · ไม่มี tag "กำลังตรวจ" |
| 009 | EDG | ตรวจสอบการ์ดผู้ป่วยรอจำหน่ายที่แพทย์เริ่มตรวจแล้ว แสดงเหมือนเดิมโดยไม่มี tag กำลังตรวจ | การ์ดแสดงสถานะรอจำหน่ายเหมือนก่อนแก้ · ไม่มี tag "กำลังตรวจ" |

## AC → TC

| AC | TC |
|---|---|
| AC 1 — มี tag "กำลังตรวจ" | 001, 003, 004 |
| AC 1 — ไม่มีแถว "รอ … นาที" | 002 |
| AC 1 — ไม่มี alert เกิน / ถึงเป้าหมาย | 003 (เกิน N นาที), 004 (เกิน < 1 นาที) · "ถึงเป้าหมายแล้ว" ไม่มี TC — ดูหมายเหตุ |
| AC 2 — ยังไม่เริ่มตรวจ นาฬิกา + alert เหมือนเดิม | 005, 006 |
| รอคัดกรอง / รอเตียง / รอจำหน่าย เหมือนเดิม | 007, 008, 009 |

**ไม่มี TC:** alert "ถึงเป้าหมายแล้ว" → แพทย์ต้องเริ่มตรวจตรงวินาทีที่ถึงเป้าหมายพอดี จับจังหวะด้วยมือไม่ได้ (ถ้าต้องการให้เพิ่มเป็น TC แบบ Optional หรือยืนยันจากโค้ด PR แทน)
**นอกขอบเขตตามการ์ด:** ลำดับคิวในโซน · จุดเริ่มนับของบอร์ด · กติกาบันทึก started_treatment_at · รายงานคุณภาพ ER

## Requirement gap (ถาม BA / Dev ก่อนรัน)

**expected behavior**
- tag "กำลังตรวจ" อยู่ตำแหน่งไหนบนการ์ด / สีอะไร — TC ตรวจแค่ว่ามีข้อความ
- บอร์ดอัปเดตเองทันที หรือต้องโหลดหน้าใหม่ — TC ใช้วิธีโหลดหน้าใหม่
- หน้ารายการผู้ป่วย ER (ตาราง) และจอ TV ต้องเปลี่ยนแบบเดียวกันไหม — การ์ดพูดถึงเฉพาะการ์ดบนบอร์ด
- รอเตียง / รอจำหน่าย "แสดงเหมือนเดิม" คือแสดงอะไรบ้าง (มีเวลา / alert ไหม) — TC 008 / 009 ตรวจว่าไม่มี tag "กำลังตรวจ" และเทียบกับก่อนแก้

**edge cases**
- `startedTreatmentAt` ก่อน `triagedAt` (แพทย์เริ่ม Physician Note ก่อนคัดกรอง แล้วค่อยคัดกรอง) → หลังคัดกรองการ์ดแสดง "รอ" นับใหม่ หรือ "กำลังตรวจ" — การ์ดไม่ตอบ จึงไม่มี TC (TC 007 ตรวจเฉพาะช่วงที่ยังไม่คัดกรอง)
- แค่เปิด ER Physician Note โดยไม่กด / พิมพ์ นับเป็นเริ่มตรวจไหม

**permission / role**
- พยาบาลที่มี `er:manage` เปิด Physician Note แล้วพิมพ์ ก็ขึ้น "กำลังตรวจ" ด้วย (ตามกติกาเดิม) — การ์ดบอกว่าคงเดิม จึงไม่มี TC แยก

---

## EXE

**Title:** `EXE - CT - 2.10.0`
**Status:** Ready for Testing · **Labels:** VERSION 2.10.0 · 🍄 Improvement · Natthaphat ( MOD ) 🙈 · Suchart ( Jame ) 🥷 · QA Module : ER · QA Sub-module / Feature : Queue · QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ER Dashboard (บอร์ดผู้ป่วย)
- Requirement ที่อ้างอิง: SBH-4243 — [ER][ER Dashboard] - ซ่อน "เกินเป้าหมาย" บนการ์ดเมื่อแพทย์เริ่มตรวจแล้ว และแสดง "กำลังตรวจ" แทน
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- การ์ดผู้ป่วยบนบอร์ด ER หลังแพทย์เริ่มตรวจ — tag กำลังตรวจ / ไม่มีแถว รอ / ไม่มี alert เกินเป้าหมาย
- การ์ดผู้ป่วยที่ยังไม่เริ่มตรวจ / รอคัดกรอง / รอเตียง / รอจำหน่าย แสดงเหมือนเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- เริ่มตรวจ = ผู้มีสิทธิ์ er:manage เริ่มกด / พิมพ์ใน ER Physician Note (บันทึก startedTreatmentAt)
- alert "ถึงเป้าหมายแล้ว" ไม่มี TC (จับจังหวะวินาทีที่ถึงเป้าหมายด้วยมือไม่ได้)
```

---

## Scenario 1

**Title:** `TS-SBH-4243-HPY - การ์ดผู้ป่วยแสดง กำลังตรวจ แทนเวลารอเมื่อแพทย์เริ่มตรวจ`
**Status:** Ready for Testing · **Labels:** ชุด EXE (ไม่มี QA Run) + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4243-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ER Dashboard
- Requirement ที่อ้างอิง: SBH-4243 — [ER][ER Dashboard] - ซ่อน "เกินเป้าหมาย" บนการ์ดเมื่อแพทย์เริ่มตรวจแล้ว และแสดง "กำลังตรวจ" แทน

วัตถุประสงค์
- ยืนยันว่าเมื่อแพทย์เริ่มบันทึก ER Physician Note หลังคัดกรอง การ์ดบนบอร์ดแสดง tag กำลังตรวจ แทนแถว รอ และ alert เกินเป้าหมาย

ขอบเขต Requirement
- มี tag กำลังตรวจ บนการ์ด
- ไม่มีแถว รอ mm:ss นาที
- ไม่มี alert เกินเป้าหมาย N นาที

ความเสี่ยง
- แพทย์เห็นผู้ป่วยที่ตรวจแล้วขึ้นว่าเกินเวลา เข้าใจผิดว่ายังไม่ได้ตรวจ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4243-001 - ตรวจสอบการ์ดผู้ป่วยแสดง tag กำลังตรวจ หลังแพทย์เริ่มบันทึก ER Physician Note
**Status:** Not Run · **Priority:** High · **Labels:** ชุด Scenario + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-001`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วยเข้า ER > คัดกรอง ESI 3 (ยังไม่เกินเวลาเป้าหมาย)
2. Login ด้วย user แพทย์ ER > เปิดหน้าผู้ป่วยรายเดิม > เมนู ER Physician Note > พิมพ์ข้อความในช่องใดก็ได้
3. กลับหน้าบอร์ด ER > โหลดหน้าใหม่ > ดูการ์ดผู้ป่วยรายเดิม

## Expected Result

การ์ดผู้ป่วยแสดง tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4243-002 - ตรวจสอบการ์ดผู้ป่วยไม่แสดงแถว รอ mm:ss นาที หลังแพทย์เริ่มบันทึก ER Physician Note
**Status:** Not Run · **Priority:** High · **Labels:** ชุด Scenario + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-002`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วยเข้า ER > คัดกรอง > ดูการ์ดบนบอร์ดว่ามีแถว "รอ mm:ss นาที"
2. Login ด้วย user แพทย์ ER > เปิดหน้าผู้ป่วยรายเดิม > เมนู ER Physician Note > พิมพ์ข้อความในช่องใดก็ได้
3. กลับหน้าบอร์ด ER > โหลดหน้าใหม่ > ดูการ์ดผู้ป่วยรายเดิม

## Expected Result

การ์ดไม่มีแถว "รอ mm:ss นาที"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4243-003 - ตรวจสอบ alert เกินเป้าหมาย N นาที หายจากการ์ดเมื่อแพทย์เริ่มตรวจหลังเกินเวลาเป้าหมาย
**Status:** Not Run · **Priority:** High · **Labels:** ชุด Scenario + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วยเข้า ER > คัดกรอง ESI 1 (เป้าหมาย 1 นาที)
2. รอเกิน 2 นาที > ดูการ์ดบนบอร์ดว่ามี alert "เกินเป้าหมาย N นาที"
3. Login ด้วย user แพทย์ ER > เปิดหน้าผู้ป่วยรายเดิม > เมนู ER Physician Note > พิมพ์ข้อความในช่องใดก็ได้
4. กลับหน้าบอร์ด ER > โหลดหน้าใหม่ > ดูการ์ดผู้ป่วยรายเดิม

## Expected Result

ขั้น 2 การ์ดมี alert "เกินเป้าหมาย N นาที" · ขั้น 4 alert หาย และแสดง tag "กำลังตรวจ" แทน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 · ปัญหาหลักของการ์ด
```

---

## Scenario 2

**Title:** `TS-SBH-4243-EDG - ค่าขอบของ alert และการ์ดผู้ป่วยที่ไม่ได้อยู่สถานะกำลังตรวจแสดงเหมือนเดิม`
**Status:** Ready for Testing · **Labels:** ชุด EXE (ไม่มี QA Run) + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4243-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — ER Dashboard
- Requirement ที่อ้างอิง: SBH-4243 — [ER][ER Dashboard] - ซ่อน "เกินเป้าหมาย" บนการ์ดเมื่อแพทย์เริ่มตรวจแล้ว และแสดง "กำลังตรวจ" แทน

วัตถุประสงค์
- ยืนยันว่า alert เกินเป้าหมาย < 1 นาที ถูกซ่อนด้วย และการ์ดผู้ป่วยที่ยังรอตรวจ / รอคัดกรอง / รอเตียง / รอจำหน่าย แสดงเหมือนเดิม

ขอบเขต Requirement
- alert เกินเป้าหมาย < 1 นาที ไม่แสดงเมื่ออยู่ stage กำลังตรวจ
- คัดกรองแล้วยังไม่เริ่มตรวจ: นาฬิกาและ alert ทำงานเหมือนเดิม
- รอคัดกรอง / รอเตียง / รอจำหน่าย แสดงเหมือนเดิม ไม่ขึ้น กำลังตรวจ

ความเสี่ยง
- ซ่อนเวลารอของผู้ป่วยที่ยังรอตรวจจริง ทำให้พลาดผู้ป่วยที่เกินเวลา
- ผู้ป่วยรอเตียง / รอจำหน่ายที่มี startedTreatmentAt ขึ้น กำลังตรวจ ผิดสถานะ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4243-004 - ตรวจสอบ alert เกินเป้าหมาย < 1 นาที หายจากการ์ดเมื่อแพทย์เริ่มตรวจในนาทีแรกที่เกินเป้าหมาย
**Status:** Not Run · **Priority:** Medium · **Labels:** ชุด Scenario + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-004`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ระบบด้วย user แพทย์ ER (แท็บ 1) เปิดหน้าผู้ป่วยรอไว้ · user พยาบาล ER (แท็บ 2) > ลงทะเบียนผู้ป่วยเข้า ER > คัดกรอง ESI 1 (เป้าหมาย 1 นาที)
2. รอจนการ์ดบนบอร์ดขึ้น alert "เกินเป้าหมาย < 1 นาที" (นาทีที่ 1–2 หลังคัดกรอง)
3. ภายในนาทีเดียวกัน แพทย์เปิด ER Physician Note ของผู้ป่วยรายเดิม > พิมพ์ข้อความในช่องใดก็ได้
4. กลับหน้าบอร์ด ER > โหลดหน้าใหม่ > ดูการ์ดผู้ป่วยรายเดิม

## Expected Result

ขั้น 2 การ์ดมี alert "เกินเป้าหมาย < 1 นาที" · ขั้น 4 alert หาย และแสดง tag "กำลังตรวจ" แทน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 · เทคนิค: BVA — ช่วงแรกหลังเลยเวลาเป้าหมาย (ข้อความ alert คนละแบบกับ N นาที)
```

### TC-SBH-4243-005 - ตรวจสอบการ์ดผู้ป่วยที่คัดกรองแล้วแต่แพทย์ยังไม่เริ่มตรวจ แสดงแถว รอ mm:ss นาที นับต่อเหมือนเดิม
**Status:** Not Run · **Priority:** High · **Labels:** ชุด Scenario + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-005`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วยเข้า ER > คัดกรอง (ไม่เปิด ER Physician Note)
2. ดูการ์ดผู้ป่วยบนบอร์ด ER > จดเวลาในแถว "รอ"
3. รอ 1 นาที > ดูการ์ดผู้ป่วยรายเดิมอีกครั้ง

## Expected Result

แถว "รอ mm:ss นาที" แสดงและเวลาเพิ่มขึ้นตามเวลาที่รอ · ไม่มี tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2
```

### TC-SBH-4243-006 - ตรวจสอบการ์ดผู้ป่วยที่คัดกรองแล้วแต่แพทย์ยังไม่เริ่มตรวจ แสดง alert เกินเป้าหมาย เมื่อรอเกินเวลาเป้าหมาย
**Status:** Not Run · **Priority:** High · **Labels:** ชุด Scenario + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-006`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วยเข้า ER > คัดกรอง ESI 1 (เป้าหมาย 1 นาที · ไม่เปิด ER Physician Note)
2. รอเกิน 2 นาที > ดูการ์ดผู้ป่วยบนบอร์ด ER

## Expected Result

alert "เกินเป้าหมาย N นาที" แสดงบนการ์ดเหมือนเดิม

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2
```

### TC-SBH-4243-007 - ตรวจสอบการ์ดผู้ป่วยที่ยังไม่คัดกรองแต่แพทย์เริ่มบันทึก ER Physician Note ยังแสดงสถานะรอคัดกรองเหมือนเดิม
**Status:** Not Run · **Priority:** Medium · **Labels:** ชุด Scenario + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-007`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วยเข้า ER (ยังไม่คัดกรอง)
2. Login ด้วย user แพทย์ ER > เปิดหน้าผู้ป่วยรายเดิม > เมนู ER Physician Note > พิมพ์ข้อความในช่องใดก็ได้
3. กลับหน้าบอร์ด ER > โหลดหน้าใหม่ > ดูการ์ดผู้ป่วยรายเดิม

## Expected Result

การ์ดอยู่คอลัมน์คัดกรอง แสดง "รอคัดกรอง mm:ss นาที" เหมือนเดิม · ไม่มี tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดระบุ stage กำลังตรวจ = startedTreatmentAt หลัง triagedAt · ผู้ป่วยรอคัดกรองแสดงเหมือนเดิม · เทคนิค: State Transition — เริ่มตรวจก่อนขั้นคัดกรอง
```

### TC-SBH-4243-008 - ตรวจสอบการ์ดผู้ป่วยรอเตียงที่แพทย์เริ่มตรวจแล้ว แสดงเหมือนเดิมโดยไม่มี tag กำลังตรวจ
**Status:** Not Run · **Priority:** Medium · **Labels:** ชุด Scenario + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-008`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วยเข้า ER > คัดกรอง
2. Login ด้วย user แพทย์ ER > เปิด ER Physician Note > พิมพ์ข้อความ > ดูบอร์ดว่าการ์ดขึ้น tag "กำลังตรวจ"
3. เมนู Disposition > สั่ง Admit (รับไว้รักษาต่อIPD) > บันทึก
4. กลับหน้าบอร์ด ER > โหลดหน้าใหม่ > ดูการ์ดผู้ป่วยรายเดิม

## Expected Result

การ์ดอยู่คอลัมน์รอเตียง แสดงเหมือนก่อนแก้ · ไม่มี tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดระบุ รอเตียง แสดงเหมือนเดิม · เทคนิค: State Transition — กำลังตรวจ → รอเตียง
```

### TC-SBH-4243-009 - ตรวจสอบการ์ดผู้ป่วยรอจำหน่ายที่แพทย์เริ่มตรวจแล้ว แสดงเหมือนเดิมโดยไม่มี tag กำลังตรวจ
**Status:** Not Run · **Priority:** Medium · **Labels:** ชุด Scenario + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4243-009`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วยเข้า ER > คัดกรอง
2. Login ด้วย user แพทย์ ER > เปิด ER Physician Note > พิมพ์ข้อความ > ดูบอร์ดว่าการ์ดขึ้น tag "กำลังตรวจ"
3. เมนู Disposition > เลือกวิธีจำหน่ายกลับบ้าน (With Approval) > บันทึก
4. กลับหน้าบอร์ด ER > โหลดหน้าใหม่ > ดูการ์ดผู้ป่วยรายเดิม

## Expected Result

การ์ดแสดงสถานะรอจำหน่ายเหมือนก่อนแก้ · ไม่มี tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดระบุ รอจำหน่าย แสดงเหมือนเดิม · เทคนิค: State Transition — กำลังตรวจ → รอจำหน่าย
```
