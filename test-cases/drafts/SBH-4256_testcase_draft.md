# SBH-4256 — [ER] [ Allergy Assessment ] — ร่าง Test Case

> สร้างใน Linear แล้ว 24 พ.ย. 2026: EXE SBH-4378 · Scenario SBH-4379 (HPY) / SBH-4380 (EDG) · TC-001 ถึง 014 = SBH-4381 ถึง SBH-4394 (TC-008 = SBH-4388) · SBH-4395 (TC-015 เดิม) ยกเลิกแล้ว
> body ใน Linear ใช้รูปแบบ SBH-1972 (Test Step / Expected Result / Test Result) ส่วนไฟล์นี้เป็นร่างตามเทมเพลตสกิล

- การ์ด: https://linear.app/cortexcloud/issue/SBH-4256/er-allergy-assessment
- การ์ดแม่: SBH-4246 (ส่งมอบงาน ER 2 ข้อ 6 "เพิ่ม ปฏิเสธแพ้ยา / ไม่ทราบ ใน คัดกรอง")
- Project: [SBH] ER · Milestone: ER - เก็บตก, edge case · Label การ์ด: VERSION 2.10.0
- แหล่งความจริง: AC + Condition + รูป 2 รูปในการ์ด (ยึด AC เป็นหลักตามที่ผู้ใช้สั่ง)
- Reference artifact (claude.ai/artifact/XaTtSUxLkEnLddB5hiaKWg) — **ยังไม่ได้อ่าน** (ระบบขอสิทธิ์อ่านของคนอื่น ตอบไม่ได้ใน session นี้) จึงไม่ได้ใช้เป็นแหล่ง
- ตามกฎผู้ใช้: ใส่เฉพาะ TC ที่จะทดสอบจริง ไม่มี Optional / Not Test · ชื่อ TC ไม่ใส่ `[Required]` นำหน้า (ผู้ใช้สั่ง 16 ต.ค. 2026)

## ค่าที่รอยืนยันก่อนสร้าง

| ค่า | ที่เสนอ |
|---|---|
| Run Type | CT (การ์ดผูก Cycle) |
| Scope / Version | V2.10.0 (จาก label VERSION 2.10.0) |
| Environment | Dev-X / SBH Prod (ชุดเดียวกัน ตามชุด SBH-2436 / 2470) |
| QA Module | ER |
| QA Sub-module / Feature | Allergy Assessment |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบ Check box "ปฏิเสธการแพ้ยา" ในฟอร์มคัดกรอง ER | มี Check box "ปฏิเสธการแพ้ยา" ใน Allergy preassessment general · ติ๊ก / เอาติ๊กออกได้ |
| 002 | HPY | ตรวจสอบ Check box "ไม่ทราบประวัติแพ้ยา" ในฟอร์มคัดกรอง ER | มี Check box "ไม่ทราบประวัติแพ้ยา" ใน Allergy preassessment general · ติ๊ก / เอาติ๊กออกได้ |
| 003 | HPY | ตรวจสอบ Check box "ไม่ทราบประวัติแพ้ยา" ในเมนูบันทึกการแพ้ | มี Check box "ไม่ทราบประวัติแพ้ยา" ในเมนูบันทึกการแพ้ แท็บ "แพ้ยา" · ติ๊ก / เอาติ๊กออกได้ |
| 004 | HPY | ตรวจสอบชื่อตัวเลือก ADR Classification แบบ Type A | ตัวเลือกแสดง "Type A ( Side effect )" ไม่ใช่ "Type A" |
| 005 | HPY | ตรวจสอบชื่อตัวเลือก ADR Classification แบบ Type B | ตัวเลือกแสดง "Type B ( Allergy )" ไม่ใช่ "Type B" |
| 006 | HPY | แสดง NKDA ที่ Patient banner เมื่อเลือกปฏิเสธการแพ้ยาที่ฟอร์มคัดกรอง | ช่อง "แพ้ยา" ใน Patient banner แสดง NKDA |
| 007 | HPY | แสดง Unknown ที่ Patient banner เมื่อเลือกไม่ทราบประวัติแพ้ยาที่ฟอร์มคัดกรอง | ช่อง "แพ้ยา" ใน Patient banner แสดง Unknown |
| 008 | HPY | Prefilled "ไม่ทราบประวัติแพ้ยา" ไปที่เมนูบันทึกการแพ้ เมื่อเลือกที่ฟอร์มคัดกรอง | "ไม่ทราบประวัติแพ้ยา" ถูก Prefilled ที่เมนูบันทึกการแพ้ (ถูกเลือกไว้ให้อัตโนมัติ) |
| 009 | HPY | แสดง Unknown ที่ Patient banner เมื่อติ๊กไม่ทราบประวัติแพ้ยาที่เมนูบันทึกการแพ้ | ช่อง "แพ้ยา" ใน Patient banner แสดง Unknown |
| 010 | HPY | บันทึกแพ้ยา Type A ( Side effect ) แล้วชื่อยาแสดงที่ Side effect | Patient banner มีข้อความ "Side effect" ใต้ข้อความ "แพ้ยา" · ชื่อยาแสดงที่ Side effect · ไม่แสดงที่ "แพ้ยา" |
| 011 | HPY | บันทึกแพ้ยา Type B ( Allergy ) แล้วชื่อยาแสดงที่แพ้ยา | ชื่อยาแสดงที่ "แพ้ยา" ใน Patient banner · ไม่แสดงที่ Side effect |
| 012 | EDG | Prefilled ประวัติแพ้ยาเดิมมาที่ Allergy preassessment | Allergy preassessment general แสดงรายการแพ้ยาเดิมของผู้ป่วยครบ (ประเภท / ชื่อยา / อาการแพ้) |
| 013 | EDG | ซ่อน Check box "ปฏิเสธการแพ้ยา" เมื่อผู้ป่วยมีประวัติแพ้ยาเดิม | ไม่แสดง Check box "ปฏิเสธการแพ้ยา" ใน Allergy preassessment |
| 014 | EDG | ซ่อน Check box "ไม่ทราบประวัติแพ้ยา" เมื่อผู้ป่วยมีประวัติแพ้ยาเดิม | ไม่แสดง Check box "ไม่ทราบประวัติแพ้ยา" ใน Allergy preassessment |
AC → TC: 1.1→001 · 1.2→002 · 2.1→003 (แก้ AC 24 พ.ย. 2026: จาก "ปฏิเสธ" เป็น "ไม่ทราบประวัติแพ้ยา") · 2.2.1.1→004 · 2.2.1.2→005 · 3.1→006 · 3.2→007, 009 · 3.3→012, 013, 014 · 3.4→010 · Condition 1→008 (ไม่ทราบ) · Condition 2→010 · Condition 3→011

## Requirement gap (ไม่สร้าง TC จากการเดา)

- **expected behavior**
  1. ~~Condition ข้อ 1 บอกว่า "ไม่ทราบประวัติแพ้ยา" ต้อง Prefilled ที่เมนูบันทึกการแพ้ด้วย แต่ AC 2.1 เพิ่ม Check box เฉพาะ "ปฏิเสธการแพ้ยา"~~ → ผู้ใช้ตอบ 24 พ.ย. 2026: ให้ Prefill "ไม่ทราบประวัติแพ้ยา" ที่หน้าบันทึกการแพ้ยาด้วย + AC ข้อ 2.1 แก้เป็น Check box "ไม่ทราบประวัติแพ้ยา" แทน "ปฏิเสธ" ในเมนูบันทึกการแพ้ (ผู้ใช้ 24 พ.ย. 2026) → TC-008 เป็น Prefill "ไม่ทราบ" (TC-015 ที่เคยเพิ่ม ยกเลิกเพราะซ้ำ = SBH-4395) (รูปแบบที่แสดง — Check box หรือข้อความ — ผู้ใช้ไม่ได้ระบุ จึงเขียน Expected เป็น "ถูกเลือกไว้ให้อัตโนมัติ")
  2. Banner อัปเดตทันทีที่ติ๊ก หรือหลังกด "บันทึก" ของฟอร์มคัดกรอง — TC 006 / 007 ใช้ "ติ๊กแล้วบันทึก" เป็นขั้นตอน
  3. ข้อความ "Side effect" ใน Banner แสดงเสมอ หรือเฉพาะเมื่อมีรายการ Type A
  4. ถ้ามีประวัติแพ้ยาเดิมเป็น Type A อย่างเดียว (Side effect ไม่ใช่การแพ้) ยังนับเป็น "มีประวัติแพ้ยา" ที่ซ่อน Check box หรือไม่
- **validation**
  5. ติ๊ก "ปฏิเสธการแพ้ยา" และ "ไม่ทราบประวัติแพ้ยา" พร้อมกันได้หรือไม่ (ติ๊กอันหนึ่งแล้วอีกอันถูกปลดเองหรือไม่)
  6. ติ๊ก "ปฏิเสธการแพ้ยา" แล้วเพิ่มรายการแพ้ยาภายหลัง — ติ๊กและ NKDA ต้องหายหรือไม่
- **edge cases**
  7. รายการแพ้ยาเดิมที่ถูกยกเลิก / ไม่ Active ถือว่ามีประวัติหรือไม่
  8. PR ฝั่ง cortex-x มีคำว่า "NKDA backfill" (ผู้ป่วยรายเดิม) แต่ AC ไม่พูดถึง — ต้องรู้ว่าผู้ป่วยรายเดิมที่ไม่มีรายการแพ้ Banner ต้องแสดงอะไร

---

## ร่างเต็ม

### EXE - CT - V2.10.0

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: ER
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ฟอร์มคัดกรอง ER: Check box ปฏิเสธการแพ้ยา / ไม่ทราบประวัติแพ้ยา
- เมนูบันทึกการแพ้: Check box ไม่ทราบประวัติแพ้ยา · ชื่อ ADR Classification Type A / Type B
- Patient banner: NKDA / Unknown / Side effect
- Prefilled ข้อมูลระหว่างฟอร์มคัดกรองกับเมนูบันทึกการแพ้ · ซ่อน Check box เมื่อมีประวัติแพ้ยาเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

### TS-SBH-4256-HPY - แสดงผลและบันทึกการแพ้ยาของผู้ป่วยที่ยังไม่มีประวัติแพ้ยา

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

วัตถุประสงค์
- ตรวจว่า Check box ใหม่ ชื่อ ADR Classification และ Patient banner แสดงและส่งค่าถูกต้องตาม AC

ขอบเขต Requirement
- AC 1 Form คัดกรอง (1.1 / 1.2)
- AC 2 เมนูบันทึกการแพ้ (2.1 / 2.2)
- AC 3 Patient banner (3.1 / 3.2 / 3.4)
- Condition: Prefilled และการแสดงชื่อยาตาม Type A / Type B

ความเสี่ยง
- Banner แสดงสถานะแพ้ยาผิด ทำให้แพทย์สั่งยาโดยเข้าใจผิดเรื่องประวัติแพ้ยา
- ชื่อยาไปแสดงผิดบรรทัด (แพ้ยา ↔ Side effect)

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TS-SBH-4256-EDG - ผู้ป่วยมีประวัติแพ้ยาเดิม

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4256-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

วัตถุประสงค์
- ตรวจว่าเมื่อผู้ป่วยมีประวัติแพ้ยาเดิม ฟอร์มคัดกรอง Prefilled รายการเดิมและซ่อน Check box ทั้งสองช่อง

ขอบเขต Requirement
- AC 3.3 ถ้ามีประวัติแพ้ยาเดิม → Prefilled ที่ Allergy preassessment · Hide Check box ปฏิเสธ / ไม่ทราบ

ความเสี่ยง
- ยังเห็น Check box ทั้งที่มีประวัติแพ้ยา ทำให้ติ๊กปฏิเสธขัดกับประวัติจริง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### Test Case ทั้ง 14 ข้อ

ค่าร่วมทุก TC: Requirement ที่อ้างอิง = SBH-4256 [ER] [ Allergy Assessment ] · Actual Result = `-`
Test Level = Acceptance · Test Type = Functional (ยกเว้น 001–005 = UIUX)

**TC-SBH-4256-001 - ตรวจสอบ Check box "ปฏิเสธการแพ้ยา" ในฟอร์มคัดกรอง ER**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-001
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: UIUX
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. มีผู้ป่วย ER ที่ Visit ยังเปิดอยู่และยังไม่มีประวัติแพ้ยา

Test Data
- ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Steps
1. เปิดผู้ป่วยแล้วเข้าฟอร์ม "คัดกรอง ER"
2. เลื่อนไปที่ section "Allergy preassessment general"
3. ดู Check box "ปฏิเสธการแพ้ยา"
4. ติ๊ก Check box แล้วเอาติ๊กออก

Expected Result
- มี Check box "ปฏิเสธการแพ้ยา" ใน section Allergy preassessment general
- ติ๊ก / เอาติ๊กออกได้

Actual Result
- -

หมายเหตุ
- AC 1.1
```

**TC-SBH-4256-002 - ตรวจสอบ Check box "ไม่ทราบประวัติแพ้ยา" ในฟอร์มคัดกรอง ER**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-002
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: UIUX
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. มีผู้ป่วย ER ที่ Visit ยังเปิดอยู่และยังไม่มีประวัติแพ้ยา

Test Data
- ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Steps
1. เปิดผู้ป่วยแล้วเข้าฟอร์ม "คัดกรอง ER"
2. เลื่อนไปที่ section "Allergy preassessment general"
3. ดู Check box "ไม่ทราบประวัติแพ้ยา"
4. ติ๊ก Check box แล้วเอาติ๊กออก

Expected Result
- มี Check box "ไม่ทราบประวัติแพ้ยา" ใน section Allergy preassessment general
- ติ๊ก / เอาติ๊กออกได้

Actual Result
- -

หมายเหตุ
- AC 1.2
```

**TC-SBH-4256-003 - ตรวจสอบ Check box "ไม่ทราบประวัติแพ้ยา" ในเมนูบันทึกการแพ้**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-003
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: UIUX
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. มีผู้ป่วย ER ที่ Visit ยังเปิดอยู่

Test Data
- ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Steps
1. เปิดผู้ป่วยแล้วเข้าเมนู "บันทึกการแพ้" (แท็บ "Create allergy history")
2. เลือกแท็บ "แพ้ยา"
3. ดู Check box "ไม่ทราบประวัติแพ้ยา"
4. ติ๊ก Check box แล้วเอาติ๊กออก

Expected Result
- มี Check box "ไม่ทราบประวัติแพ้ยา" ในเมนูบันทึกการแพ้ แท็บ "แพ้ยา"
- ติ๊ก / เอาติ๊กออกได้

Actual Result
- -

หมายเหตุ
- AC 2.1 (แก้ 24 พ.ย. 2026 เป็น "ไม่ทราบประวัติแพ้ยา" แทน "ปฏิเสธการแพ้ยา") · รูปที่ 1 ในการ์ดเป็นแบบเดิม
```

**TC-SBH-4256-004 - ตรวจสอบชื่อตัวเลือก ADR Classification แบบ Type A**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-004
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: UIUX
- Priority: Medium
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. เปิดเมนู "บันทึกการแพ้" แท็บ "แพ้ยา" ของผู้ป่วย ER

Test Data
- -

Test Steps
1. เปิดรายการ ADR Classification
2. ดูชื่อตัวเลือกแบบ Type A

Expected Result
- ตัวเลือกแสดง "Type A ( Side effect )"
- ไม่แสดงเป็น "Type A" เฉยๆ

Actual Result
- -

หมายเหตุ
- AC 2.2.1.1
```

**TC-SBH-4256-005 - ตรวจสอบชื่อตัวเลือก ADR Classification แบบ Type B**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-005
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: UIUX
- Priority: Medium
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. เปิดเมนู "บันทึกการแพ้" แท็บ "แพ้ยา" ของผู้ป่วย ER

Test Data
- -

Test Steps
1. เปิดรายการ ADR Classification
2. ดูชื่อตัวเลือกแบบ Type B

Expected Result
- ตัวเลือกแสดง "Type B ( Allergy )"
- ไม่แสดงเป็น "Type B" เฉยๆ

Actual Result
- -

หมายเหตุ
- AC 2.2.1.2
```

**TC-SBH-4256-006 - แสดง NKDA ที่ Patient banner เมื่อเลือกปฏิเสธการแพ้ยาที่ฟอร์มคัดกรอง**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-006
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วย ER ที่ไม่มีประวัติแพ้ยา

Test Data
- ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Steps
1. เข้าฟอร์ม "คัดกรอง ER"
2. ติ๊ก Check box "ปฏิเสธการแพ้ยา" ใน Allergy preassessment general
3. กดบันทึก
4. ดูช่อง "แพ้ยา" ใน Patient banner ด้านบน

Expected Result
- ช่อง "แพ้ยา" ใน Patient banner แสดง NKDA

Actual Result
- -

หมายเหตุ
- AC 3.1 · ช่วงเวลาที่ banner อัปเดต (ทันทีหรือหลังบันทึก) การ์ดไม่ได้ระบุ — ดู gap ข้อ 2
```

**TC-SBH-4256-007 - แสดง Unknown ที่ Patient banner เมื่อเลือกไม่ทราบประวัติแพ้ยาที่ฟอร์มคัดกรอง**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-007
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วย ER ที่ไม่มีประวัติแพ้ยา

Test Data
- ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Steps
1. เข้าฟอร์ม "คัดกรอง ER"
2. ติ๊ก Check box "ไม่ทราบประวัติแพ้ยา" ใน Allergy preassessment general
3. กดบันทึก
4. ดูช่อง "แพ้ยา" ใน Patient banner ด้านบน

Expected Result
- ช่อง "แพ้ยา" ใน Patient banner แสดง Unknown

Actual Result
- -

หมายเหตุ
- AC 3.2
```

**TC-SBH-4256-008 - Prefilled "ไม่ทราบประวัติแพ้ยา" ไปที่เมนูบันทึกการแพ้ เมื่อเลือกที่ฟอร์มคัดกรอง**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-008
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วย ER ที่ไม่มีประวัติแพ้ยา

Test Data
- ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Steps
1. เข้าฟอร์ม "คัดกรอง ER" ติ๊ก "ไม่ทราบประวัติแพ้ยา" แล้วกดบันทึก
2. เปิดเมนู "บันทึกการแพ้" แท็บ "แพ้ยา"
3. ดูสถานะ "ไม่ทราบประวัติแพ้ยา" ในเมนูบันทึกการแพ้

Expected Result
- "ไม่ทราบประวัติแพ้ยา" ถูก Prefilled ที่เมนูบันทึกการแพ้ (ถูกเลือกไว้ให้อัตโนมัติ)

Actual Result
- -

หมายเหตุ
- Condition ข้อ 1 · คำตอบผู้ใช้ 24 พ.ย. 2026 (ให้ Prefill "ไม่ทราบ" ที่หน้าบันทึกการแพ้) · ส่วน "ปฏิเสธ" ไม่มี TC เพราะเมนูบันทึกการแพ้ไม่มี Check box "ปฏิเสธ" แล้ว
```

**TC-SBH-4256-009 - แสดง Unknown ที่ Patient banner เมื่อติ๊กไม่ทราบประวัติแพ้ยาที่เมนูบันทึกการแพ้**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-009
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วย ER ที่ไม่มีประวัติแพ้ยา และฟอร์มคัดกรองยังไม่ได้ติ๊กทั้งสองช่อง

Test Data
- ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Steps
1. เปิดเมนู "บันทึกการแพ้" แท็บ "แพ้ยา"
2. ติ๊ก Check box "ไม่ทราบประวัติแพ้ยา"
3. กดบันทึก
4. ดูช่อง "แพ้ยา" ใน Patient banner ด้านบน

Expected Result
- ช่อง "แพ้ยา" ใน Patient banner แสดง Unknown

Actual Result
- -

หมายเหตุ
- AC 3.2 (เงื่อนไข "ถ้าไม่ทราบประวัติแพ้ยา" ไม่ระบุว่ามาจากที่ไหน) ร่วมกับ AC 2.1 ที่แก้แล้ว · เดิมเป็น TC "ปฏิเสธ → NKDA" ที่เมนูนี้ ยกเลิกเพราะเมนูไม่มี Check box "ปฏิเสธ" แล้ว
```

**TC-SBH-4256-010 - บันทึกแพ้ยา Type A ( Side effect ) แล้วชื่อยาแสดงที่ Side effect**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-010
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วย ER ที่ไม่มีประวัติแพ้ยา

Test Data
- ชื่อยา: ยาใดก็ได้ที่ค้นหาเจอ (เช่น nitrofurantoin ตามรูปในการ์ด)
- ADR Classification: Type A ( Side effect )

Test Steps
1. เปิดเมนู "บันทึกการแพ้" แท็บ "แพ้ยา"
2. เลือกชื่อยา · เลือก ADR Classification = "Type A ( Side effect )" · กรอกช่องที่บังคับให้ครบ
3. กดบันทึก
4. ดู Patient banner ด้านบน

Expected Result
- Patient banner มีข้อความ "Side effect" ใต้ข้อความ "แพ้ยา"
- ชื่อยาที่บันทึกแสดงที่ Side effect
- ชื่อยานั้นไม่แสดงที่ "แพ้ยา"

Actual Result
- -

หมายเหตุ
- AC 3.4 + Condition ข้อ 2 · ข้อความ "Side effect" แสดงเสมอหรือเฉพาะมี Type A — ดู gap ข้อ 3
```

**TC-SBH-4256-011 - บันทึกแพ้ยา Type B ( Allergy ) แล้วชื่อยาแสดงที่แพ้ยา**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-011
- Scenario ID: TS-SBH-4256-HPY
- Case Type: Happy
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วย ER ที่ไม่มีประวัติแพ้ยา

Test Data
- ชื่อยา: ยาใดก็ได้ที่ค้นหาเจอ (เช่น nitrofurantoin ตามรูปในการ์ด)
- ADR Classification: Type B ( Allergy )

Test Steps
1. เปิดเมนู "บันทึกการแพ้" แท็บ "แพ้ยา"
2. เลือกชื่อยา · เลือก ADR Classification = "Type B ( Allergy )" · กรอกช่องที่บังคับให้ครบ
3. กดบันทึก
4. ดู Patient banner ด้านบน

Expected Result
- ชื่อยาที่บันทึกแสดงที่ช่อง "แพ้ยา" ใน Patient banner
- ชื่อยานั้นไม่แสดงที่ Side effect

Actual Result
- -

หมายเหตุ
- Condition ข้อ 3
```

**TC-SBH-4256-012 - Prefilled ประวัติแพ้ยาเดิมมาที่ Allergy preassessment**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-012
- Scenario ID: TS-SBH-4256-EDG
- Case Type: Edge
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วยมีประวัติแพ้ยาเดิมอย่างน้อย 1 รายการ (บันทึกจากเมนูบันทึกการแพ้)

Test Data
- ผู้ป่วยที่มีประวัติแพ้ยา Type B ( Allergy ) 1 รายการ

Test Steps
1. เปิด Visit ER ใหม่ของผู้ป่วยนี้
2. เข้าฟอร์ม "คัดกรอง ER"
3. ดู section "Allergy preassessment general"

Expected Result
- ตาราง Allergy preassessment general แสดงรายการแพ้ยาเดิมของผู้ป่วย (ประเภท / ชื่อยา / อาการแพ้) โดยไม่ต้องกรอกใหม่

Actual Result
- -

หมายเหตุ
- AC 3.3 · ข้อมูลที่ Prefilled มาจากไหนการ์ดไม่ระบุ — ผลตรวจดูจากรายการที่เคยบันทึก
```

**TC-SBH-4256-013 - ซ่อน Check box "ปฏิเสธการแพ้ยา" เมื่อผู้ป่วยมีประวัติแพ้ยาเดิม**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-013
- Scenario ID: TS-SBH-4256-EDG
- Case Type: Edge
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วยมีประวัติแพ้ยาเดิมอย่างน้อย 1 รายการ

Test Data
- ผู้ป่วยที่มีประวัติแพ้ยา Type B ( Allergy ) 1 รายการ

Test Steps
1. เปิด Visit ER ของผู้ป่วยนี้แล้วเข้าฟอร์ม "คัดกรอง ER"
2. ดู section "Allergy preassessment general"

Expected Result
- ไม่แสดง Check box "ปฏิเสธการแพ้ยา"

Actual Result
- -

หมายเหตุ
- AC 3.3.1.1
```

**TC-SBH-4256-014 - ซ่อน Check box "ไม่ทราบประวัติแพ้ยา" เมื่อผู้ป่วยมีประวัติแพ้ยาเดิม**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-014
- Scenario ID: TS-SBH-4256-EDG
- Case Type: Edge
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วยมีประวัติแพ้ยาเดิมอย่างน้อย 1 รายการ

Test Data
- ผู้ป่วยที่มีประวัติแพ้ยา Type B ( Allergy ) 1 รายการ

Test Steps
1. เปิด Visit ER ของผู้ป่วยนี้แล้วเข้าฟอร์ม "คัดกรอง ER"
2. ดู section "Allergy preassessment general"

Expected Result
- ไม่แสดง Check box "ไม่ทราบประวัติแพ้ยา"

Actual Result
- -

หมายเหตุ
- AC 3.3.1.2
```

---

## ร่างเพิ่ม 24 พ.ย. 2026 (สร้างใน Linear แล้ว: Scenario UHP = SBH-4396 · TC-015 = SBH-4399 · TC-016 = SBH-4400 · TC-017 = SBH-4397 · TC-018 = SBH-4398 · เปลี่ยนชื่อ Scenario EDG SBH-4380)

คำตอบผู้ใช้: (1) "ติ๊กได้ช่องใดช่องหนึ่งเท่านั้น" (ปิด gap ข้อ 5) · (2) "ทุก Visit ต้องกรอกใหม่เสมอ" (เกี่ยวกับ gap ข้อ 8)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 015 | UHP | ติ๊ก "ไม่ทราบประวัติแพ้ยา" ต่อจาก "ปฏิเสธการแพ้ยา" แล้วติ๊กได้เพียงช่องเดียว | Check box ในฟอร์มคัดกรองติ๊กอยู่ได้เพียง 1 ช่อง ไม่มีกรณีติ๊กทั้งสองช่องพร้อมกัน |
| 016 | UHP | ติ๊ก "ปฏิเสธการแพ้ยา" ต่อจาก "ไม่ทราบประวัติแพ้ยา" แล้วติ๊กได้เพียงช่องเดียว | Check box ในฟอร์มคัดกรองติ๊กอยู่ได้เพียง 1 ช่อง ไม่มีกรณีติ๊กทั้งสองช่องพร้อมกัน |
| 017 | EDG | Visit ใหม่ต้องกรอก "ปฏิเสธการแพ้ยา" ใหม่ ไม่ติดมาจาก Visit เดิม | ฟอร์มคัดกรองของ Visit ใหม่ ไม่มี Check box ใดถูกติ๊กไว้ · ต้องติ๊กใหม่ |
| 018 | EDG | Visit ใหม่ต้องกรอก "ไม่ทราบประวัติแพ้ยา" ใหม่ ไม่ติดมาจาก Visit เดิม | ฟอร์มคัดกรองของ Visit ใหม่ ไม่มี Check box ใดถูกติ๊กไว้ · ต้องติ๊กใหม่ |

- Scenario ใหม่: **TS-SBH-4256-UHP - ติ๊ก Check box ปฏิเสธและไม่ทราบพร้อมกัน** (Case Type Unhappy · label `QA Case : Unhappy`) ใส่ TC-015 / 016
- Scenario เดิม TS-SBH-4256-EDG (SBH-4380) เสนอเปลี่ยนชื่อเป็น **"ผู้ป่วยรายเดิม - ประวัติแพ้ยาเดิมและ Visit ใหม่"** เพราะ TC-017 / 018 เป็นเรื่อง Visit ใหม่ของผู้ป่วยรายเดิม (ใช้ suffix EDG ซ้ำไม่ได้ เพราะ Scenario ID จะชนกัน)
- 015 / 016 แยกทิศทางเพราะเป็นคนละเส้นทาง (ติ๊กอันไหนก่อน) · 017 / 018 แยกเพราะ "ปฏิเสธ" กับ "ไม่ทราบ" เก็บคนละที่ตามชื่อ PR (ระดับผู้ป่วย กับ visit.allergy_unknown) อาจทำงานคนละทาง
- ผลตอนติ๊กช่องที่สอง (ช่องแรกถูกปลดเอง หรือช่องที่สองถูกกันไว้) คำตอบผู้ใช้ไม่ได้ระบุ Expected จึงเขียนกว้างว่า "เหลือติ๊กได้ช่องเดียว" ผ่านได้ทั้งสองแบบ
- Banner ของ Visit ใหม่ก่อนกรอง (ควรไม่แสดง NKDA / Unknown ของ Visit เก่าหรือไม่) คำตอบไม่ได้ระบุ → ไม่ใส่ใน Expected

**TC-SBH-4256-015 - ติ๊ก "ไม่ทราบประวัติแพ้ยา" ต่อจาก "ปฏิเสธการแพ้ยา" แล้วติ๊กได้เพียงช่องเดียว**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-015
- Scenario ID: TS-SBH-4256-UHP
- Case Type: Unhappy
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Data
- -

Test Steps
1. เข้าฟอร์ม "คัดกรอง ER" section "Allergy preassessment general"
2. ติ๊ก "ปฏิเสธการแพ้ยา"
3. ติ๊ก "ไม่ทราบประวัติแพ้ยา" ต่อ
4. ดูสถานะของ Check box ทั้งสองช่อง

Expected Result
- มี Check box ติ๊กอยู่ได้เพียง 1 ช่อง ไม่มีกรณีติ๊กทั้งสองช่องพร้อมกัน

Actual Result
- -

หมายเหตุ
- เทคนิค: State Transition — เส้นที่ต้องทำไม่ได้ (ติ๊กทั้งสองช่อง) · คำตอบผู้ใช้ 24 พ.ย. 2026 "ติ๊กได้ช่องใดช่องหนึ่งเท่านั้น"
```

**TC-SBH-4256-016 - ติ๊ก "ปฏิเสธการแพ้ยา" ต่อจาก "ไม่ทราบประวัติแพ้ยา" แล้วติ๊กได้เพียงช่องเดียว**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-016
- Scenario ID: TS-SBH-4256-UHP
- Case Type: Unhappy
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วย ER รายใหม่ที่ไม่มีประวัติแพ้ยา

Test Data
- -

Test Steps
1. เข้าฟอร์ม "คัดกรอง ER" section "Allergy preassessment general"
2. ติ๊ก "ไม่ทราบประวัติแพ้ยา"
3. ติ๊ก "ปฏิเสธการแพ้ยา" ต่อ
4. ดูสถานะของ Check box ทั้งสองช่อง

Expected Result
- มี Check box ติ๊กอยู่ได้เพียง 1 ช่อง ไม่มีกรณีติ๊กทั้งสองช่องพร้อมกัน

Actual Result
- -

หมายเหตุ
- เทคนิค: State Transition — เส้นที่ต้องทำไม่ได้ (ติ๊กทั้งสองช่อง) ทิศตรงข้ามกับ TC-015 · คำตอบผู้ใช้ 24 พ.ย. 2026
```

**TC-SBH-4256-017 - Visit ใหม่ต้องกรอก "ปฏิเสธการแพ้ยา" ใหม่ ไม่ติดมาจาก Visit เดิม**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-017
- Scenario ID: TS-SBH-4256-EDG
- Case Type: Edge
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วยรายหนึ่งไม่มีรายการแพ้ยาในระบบ

Test Data
- ผู้ป่วย ER 1 ราย ที่มี 2 Visit ต่อกัน (Visit A แล้ว Visit B)

Test Steps
1. เปิด Visit A ของผู้ป่วย เข้าฟอร์ม "คัดกรอง ER" ติ๊ก "ปฏิเสธการแพ้ยา" แล้วกดบันทึก
2. ปิด Visit A ตามขั้นตอนของ ER
3. เปิด Visit ER ใหม่ (Visit B) ของผู้ป่วยคนเดิม
4. เข้าฟอร์ม "คัดกรอง ER" section "Allergy preassessment general"
5. ดูสถานะ Check box "ปฏิเสธการแพ้ยา" และ "ไม่ทราบประวัติแพ้ยา"

Expected Result
- ไม่มี Check box ใดถูกติ๊กไว้ใน Visit B · ต้องติ๊กใหม่

Actual Result
- -

หมายเหตุ
- เทคนิค: State Transition — ข้าม Visit · คำตอบผู้ใช้ 24 พ.ย. 2026 "ทุก Visit ต้องกรอกใหม่เสมอ" · Banner ของ Visit B ก่อนกรอง การ์ดไม่ระบุ จึงไม่ตรวจ
```

**TC-SBH-4256-018 - Visit ใหม่ต้องกรอก "ไม่ทราบประวัติแพ้ยา" ใหม่ ไม่ติดมาจาก Visit เดิม**
```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-4256-018
- Scenario ID: TS-SBH-4256-EDG
- Case Type: Edge
- Test Level: Acceptance
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-4256 [ER] [ Allergy Assessment ]

Preconditions
1. Login ด้วย user พยาบาลหรือแพทย์ ER
2. ผู้ป่วยรายหนึ่งไม่มีรายการแพ้ยาในระบบ

Test Data
- ผู้ป่วย ER 1 ราย ที่มี 2 Visit ต่อกัน (Visit A แล้ว Visit B)

Test Steps
1. เปิด Visit A ของผู้ป่วย เข้าฟอร์ม "คัดกรอง ER" ติ๊ก "ไม่ทราบประวัติแพ้ยา" แล้วกดบันทึก
2. ปิด Visit A ตามขั้นตอนของ ER
3. เปิด Visit ER ใหม่ (Visit B) ของผู้ป่วยคนเดิม
4. เข้าฟอร์ม "คัดกรอง ER" section "Allergy preassessment general"
5. ดูสถานะ Check box "ปฏิเสธการแพ้ยา" และ "ไม่ทราบประวัติแพ้ยา"

Expected Result
- ไม่มี Check box ใดถูกติ๊กไว้ใน Visit B · ต้องติ๊กใหม่

Actual Result
- -

หมายเหตุ
- เทคนิค: State Transition — ข้าม Visit · คำตอบผู้ใช้ 24 พ.ย. 2026 · Banner ของ Visit B ก่อนกรอง การ์ดไม่ระบุ จึงไม่ตรวจ
```