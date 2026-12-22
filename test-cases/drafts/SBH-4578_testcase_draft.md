# Draft Test Structure — SBH-4578

> สถานะ: **สร้างใน Linear แล้ว (2026-12-20) · ยังไม่รัน** — EXE SBH-5183 (`EXE - CT - V2.10.0`) → HPY SBH-5184 · UHP SBH-5185 · EDG SBH-5186 (ห้ามสร้างซ้ำ)
>   - TC 001–007 = SBH-5187 / 5188 / 5189 / 5191 / 5193 / 5195 / 5197 · 008–015 = SBH-5198 / 5199 / 5200 / 5201 / 5202 / 5203 / 5206 / 5208 · 016–019 = SBH-5210 / 5212 / 5214 / 5216
>   - ผู้ใช้ตอบ "ไม่ต้องเพิ่ม สร้างแค่ 19 TC สร้างได้เลย Assign ฉันก็พอ" (ไม่ทำ TC ข้อมูลเก่ารหัสซ้ำ / Principal เกิน 1) · connector = Suticha M. · Assignee Suchat · Env SBH Dev / SBH Prod · QA Module : OPD + Sub-module EMR · label การ์ดแม่ครบ 7 ตัว · Project UAT#2 OPD EMR CPOE
> - การ์ดยังไม่มี Sub-Issue / EXE / TC เดิม (ก่อนสร้าง)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (แบบชุด SBH-3611)

Requirement: SBH-4578 — [EMR] [Diagnosis] Diagnosis เป็น Required field ฝั่ง OPD
URL: https://linear.app/cortexcloud/issue/SBH-4578
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Urgent · State: Testing · Cycle: ไม่มี · Milestone: ไม่มี
Labels: SBH-Validation › Chemotherapy · VERSION 2.10.0 · BA Chalermrat (Bess) · Improvement · SBH UAT D3 - EMR · Improvement for golive - SBH · Masterdata
Assignee: Suchat Chancherngsilapakul → Scope / Version = V2.10.0 (จาก label)
Related: SBH-4122 (ER Physician Note ไม่เลือก Diagnosis ก็บันทึกได้ — ฝั่ง ER) · SBH-4568 (Auto-fill Z511) · SBH-5166 (เพิ่มประเภท Additional / Morphology code — การ์ดแยก ยัง Todo) · SBH-4575 / SBH-4537 (Validate Chemotherapy)

สิ่งที่การ์ดกำหนด
1. To-be: แพทย์บันทึกการตรวจ OPD ไม่ได้ ถ้ายังไม่ได้ใส่ Diagnosis (ภาพ: ส่วน "Diagnosis general *" ช่องค้นหา + Diagnosis + ประเภท / Status / Severity / วันที่)
2. Note: ประเภทขาด External cause กับ Other (ภาพ: dropdown ประเภทมีแค่ Principal / Comorbid / Complication)
3. Dev Note — กติกาการลงรหัสตาม 43 แฟ้ม (ใช้กับแต่ละ OPD Note)
   - 1a ทุกรหัสต้องมี Category — ว่าง = บันทึกไม่ได้ "ต้องเลือก Category"
   - 1b ห้ามรหัสซ้ำในชุดเดียวกัน — ช่องค้นหาไม่แสดงรหัสที่ใช้ไปแล้ว · ข้อมูลเก่าซ้ำ = "รหัสนี้ซ้ำกับรายการอื่นในชุดเดียวกัน"
   - 2 Principal พอดี 1 รหัส — มีแล้วแถวอื่นเลือกไม่ได้ · ไม่มี = "ต้องมี Principal diagnosis 1 รายการ" · เกิน = "เลือก Principal diagnosis ได้เพียง 1 รายการ" · ประเภทอื่นไม่จำกัด
   - 3 V01–Y98 เป็น External cause เท่านั้น — ได้อัตโนมัติ เปลี่ยนไม่ได้ · รหัสนอกช่วงไม่มีตัวเลือก External cause
   - 4 มี S00–T98 ต้องมี External cause ≥ 1 — ทุก Category · ขาด = "มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (V01-Y98) อย่างน้อย 1 รายการ" · External cause ที่ไม่มี S/T คู่บันทึกได้
4. Proposed Solution 2 ข้อ (Required ใน Layer EMR · ไม่รวม Free text) ถูกขีดฆ่า → ไม่ใช้เป็นเกณฑ์

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | บันทึก OPD Note สำเร็จเมื่อเลือก Diagnosis เป็น Principal 1 รายการ | บันทึกสำเร็จ แสดง "แก้ไขล่าสุด…โดย" · ส่วน Diagnosis general แสดง K30 ประเภท Principal |
| 002 | HPY | ตรวจสอบตัวเลือกประเภทของรหัสโรคทั่วไปมี Other | dropdown ประเภทแสดง Principal · Comorbid · Complication · Other |
| 003 | HPY | ตรวจสอบรหัส V01 ได้ประเภท External cause อัตโนมัติ | ประเภทของแถว V01 เป็น External cause ทันทีหลังเลือกรหัส โดยไม่ต้องเลือกเอง |
| 004 | HPY | บันทึก Principal 1 รายการพร้อมประเภทอื่นหลายรายการสำเร็จ | บันทึกสำเร็จ · แสดงครบ 5 แถว ประเภทตรงกับที่เลือก (Principal 1 · Comorbid 2 · Complication 1 · Other 1) |
| 005 | HPY | บันทึกรหัสการบาดเจ็บ S/T พร้อมรหัสสาเหตุภายนอกสำเร็จ | บันทึกสำเร็จ ไม่มีแจ้งเตือนเรื่องรหัสการบาดเจ็บ · แสดงแถว S/T และแถว External cause |
| 006 | HPY | บันทึกรหัสสาเหตุภายนอกที่ไม่มีรหัส S/T คู่สำเร็จ | บันทึกสำเร็จ · แสดงแถว Principal และแถว External cause |
| 007 | HPY | ตรวจสอบประเภท Diagnosis ที่บันทึกยังแสดงถูกต้องหลังโหลดหน้าใหม่ | หลังโหลดหน้าใหม่ ทุกแถวแสดงรหัสและประเภทเดิม (Principal · Other · External cause) |
| 008 | UHP | บันทึก OPD Note ไม่ได้เมื่อยังไม่ได้ใส่ Diagnosis | บันทึกไม่ได้ · แสดงแจ้งเตือนให้ระบุ Diagnosis · ไม่มี "แก้ไขล่าสุด…โดย" ใหม่ |
| 009 | UHP | บันทึก OPD Note ไม่ได้เมื่อแถวมีรหัสแต่ไม่ได้เลือก Category | บันทึกไม่ได้ · แสดงข้อความ "ต้องเลือก Category" |
| 010 | UHP | ตรวจสอบช่องค้นหาไม่แสดงรหัสที่ลงไปแล้วในชุดเดียวกัน | ผลค้นหาของแถว 2 ไม่มีตัวเลือก K30 |
| 011 | UHP | บันทึก OPD Note ไม่ได้เมื่อไม่มี Principal | บันทึกไม่ได้ · แสดงข้อความ "ต้องมี Principal diagnosis 1 รายการ" |
| 012 | UHP | ตรวจสอบแถวอื่นเลือก Principal ไม่ได้เมื่อมี Principal แล้ว | dropdown ประเภทของแถว 2 เลือก Principal ไม่ได้ (ไม่แสดงหรือกดไม่ได้) |
| 013 | UHP | ตรวจสอบรหัสนอกช่วง V01–Y98 ไม่มีตัวเลือก External cause | dropdown ประเภทของแถว I10 ไม่มีตัวเลือก External cause |
| 014 | UHP | ตรวจสอบรหัสช่วง V01–Y98 เปลี่ยนประเภทจาก External cause ไม่ได้ | ประเภทของแถว V01 คงเป็น External cause เปลี่ยนเป็นประเภทอื่นไม่ได้ |
| 015 | UHP | บันทึก OPD Note ไม่ได้เมื่อมีรหัส S00 แต่ไม่มีรหัสสาเหตุภายนอก | บันทึกไม่ได้ · แสดงข้อความ "มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (V01-Y98) อย่างน้อย 1 รายการ" |
| 016 | EDG | ตรวจสอบรหัส Y98 ได้ประเภท External cause อัตโนมัติ | ประเภทของแถว Y98 เป็น External cause ทันทีหลังเลือกรหัส |
| 017 | EDG | บันทึก OPD Note ไม่ได้เมื่อมีรหัส T98 แต่ไม่มีรหัสสาเหตุภายนอก | บันทึกไม่ได้ · แสดงข้อความ "มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (V01-Y98) อย่างน้อย 1 รายการ" |
| 018 | EDG | บันทึก OPD Note ไม่ได้เมื่อรหัส S/T เป็นประเภท Comorbid และไม่มีรหัสสาเหตุภายนอก | บันทึกไม่ได้ · แสดงข้อความ "มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (V01-Y98) อย่างน้อย 1 รายการ" |
| 019 | EDG | บันทึกการแก้ไข OPD Note ไม่ได้เมื่อลบ Diagnosis ออกหมด | บันทึกไม่ได้ · แสดงแจ้งเตือนให้ระบุ Diagnosis · หลังโหลดหน้าใหม่ Diagnosis เดิม (K30) ยังอยู่ |

| ข้อในการ์ด | TC |
|---|---|
| To-be: บันทึกไม่ได้ถ้ายังไม่ใส่ Diagnosis | 001, 008, 019 |
| Note: ประเภทขาด Other | 002, 007 |
| Note: ประเภทขาด External cause | 003, 007 |
| 1a ทุกรหัสต้องมี Category | 009 |
| 1b ห้ามรหัสซ้ำ (ช่องค้นหาซ่อนรหัสที่ใช้แล้ว) | 010 |
| 2 Principal พอดี 1 รหัส · ประเภทอื่นไม่จำกัด | 004, 011, 012 |
| 3 V01–Y98 เป็น External cause เท่านั้น | 003, 013, 014, 016 |
| 4 S00–T98 ต้องมี External cause | 005, 006, 015, 017, 018 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- บัญชีแพทย์ที่บันทึก OPD Note ได้ · ผู้ป่วย OPD ที่มี Visit เปิดอยู่และส่งเข้าห้องตรวจแล้ว (1 ราย ใช้ OPD Note เดียวกันได้หลาย TC เมื่อ TC ก่อนหน้าไม่ได้บันทึก)
- หน้าจอ: OPD Note แท็บ GENERAL OPD Note ส่วน "Diagnosis general" (แถวละ: ค้นหา · Diagnosis · ประเภท · Status · Severity · วันที่ · ถังขยะ · "+ เพิ่มรายการ")
- รหัสทดสอบ (ยืนยันในช่องค้นหาตอนรันว่ามีใน Master ICD-10): โรคทั่วไป K30 / I10 / J00 / E119 / R51 · การบาดเจ็บ S00 (ขอบล่าง) / S610 / T98 (ขอบบน) · สาเหตุภายนอก V01 (ขอบล่าง) / W19 / Y98 (ขอบบน)
- ข้อความแจ้งเตือนของ 009 / 011 / 015 / 017 / 018 คัดจาก Dev Note ตรงตัว · ข้อความของ 008 / 019 การ์ดไม่ระบุ (ดู gap ข้อ 1)

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: ไม่ใส่ Diagnosis เลย การ์ดไม่ระบุข้อความแจ้งเตือน (ฝั่ง ER ใช้ "กรุณาระบุ Diagnosis general") — TC 008 / 019 ตรวจแค่ "บันทึกไม่ได้ + มีแจ้งเตือน"
2. Expected behavior: Proposed Solution "ไม่รวม Free text" ถูกขีดฆ่า — ไม่ชัดว่ากรอกเฉพาะช่องข้อความ (ถ้ามี) โดยไม่เลือก ICD นับว่าใส่ Diagnosis แล้วหรือไม่
3. Expected behavior: "ทีม Claim ไม่ใช้ Status severity" — ไม่บอกว่าต้องซ่อน / ไม่บังคับช่อง Status / Severity หรือแค่บันทึกไว้ → ไม่ทำ TC
4. Validation: 1b "ข้อมูลเก่ามีรหัสซ้ำ บันทึกไม่ได้" และ 2 "มี Principal เกิน 1 → เลือก Principal diagnosis ได้เพียง 1 รายการ" — ทำผ่านหน้าจอไม่ได้ (UI กันไว้แล้ว) ต้องมี OPD Note เก่าที่บันทึกก่อนอัปเดต → ถามผู้ใช้ว่าจะหาข้อมูลเก่ามาทดสอบหรือไม่
5. Validation: ค่านอกขอบช่วง (เช่น รหัสก่อน V01 / หลัง Y98 / หลัง T98) การ์ดไม่ระบุตัวอย่าง → ใช้ I10 ใน 013 แทน
6. Permission / role: บังคับเฉพาะแพทย์ หรือทุก role ที่แก้ OPD Note ได้ (เช่น พยาบาล / Coder) — การ์ดไม่บอก
7. Edge cases: กติกาใช้กับ OPD Note รุ่นอื่น / คลินิกเฉพาะ (เช่น Eye / ANC / เคมีบำบัด) ด้วยหรือไม่ — การ์ดบอกแค่ "แต่ละ OPD Note" → ทดสอบเฉพาะ GENERAL OPD Note
8. นอกขอบเขต: ประเภท Additional code / Morphology code อยู่การ์ด SBH-5166 · ฝั่ง ER อยู่ SBH-4122 · Auto-fill Z511 อยู่ SBH-4568

---

## EXE - CT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: label การ์ดแม่ + QA Module : OPD + QA Sub-module / Feature : EMR + QA Run : Cycle Test + QA › Suchart ( Jame )

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: OPD / OPD Note — Diagnosis general
- Requirement ที่อ้างอิง: SBH-4578 — [EMR] [Diagnosis] Diagnosis เป็น Required field ฝั่ง OPD
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- บังคับใส่ Diagnosis ก่อนบันทึก OPD Note (บันทึกใหม่และแก้ไข)
- ประเภท Diagnosis เพิ่ม Other และ External cause
- กติกาการลงรหัสตาม 43 แฟ้ม: Category ห้ามว่าง · รหัสห้ามซ้ำ · Principal พอดี 1 · V01–Y98 = External cause · S00–T98 ต้องมี External cause

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง (To-be + Note + Dev Note)
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4578-HPY - บันทึก OPD Note ได้เมื่อลง Diagnosis ถูกตามกติกา

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4578-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / OPD Note — Diagnosis general
- Requirement ที่อ้างอิง: SBH-4578 — [EMR] [Diagnosis] Diagnosis เป็น Required field ฝั่ง OPD

วัตถุประสงค์
- ยืนยันว่าแพทย์บันทึก OPD Note ได้เมื่อลง Diagnosis ครบและถูกตามกติกา และประเภทใหม่ (Other / External cause) ใช้ได้

ขอบเขต Requirement
- To-be: บันทึกได้เมื่อใส่ Diagnosis
- Note: ประเภทมี Other และ External cause
- Dev Note ข้อ 2 (ประเภทอื่นลงได้ไม่จำกัด) · ข้อ 3 (V01–Y98 ได้ External cause อัตโนมัติ) · ข้อ 4 (S/T พร้อม External cause / External cause ไม่มี S/T คู่)

ความเสี่ยง
- กติกาใหม่บล็อกการบันทึกที่ถูกต้อง ทำให้แพทย์ปิดการตรวจไม่ได้
- ประเภทที่เลือกบันทึกไม่ตรง ทำให้ข้อมูลส่ง 43 แฟ้มผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

## TS-SBH-4578-UHP - บันทึก OPD Note ไม่ได้เมื่อ Diagnosis ไม่ครบหรือผิดกติกา

Status: Ready for Testing · Labels: + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4578-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: OPD / OPD Note — Diagnosis general
- Requirement ที่อ้างอิง: SBH-4578 — [EMR] [Diagnosis] Diagnosis เป็น Required field ฝั่ง OPD

วัตถุประสงค์
- ยืนยันว่าระบบกันการบันทึก OPD Note ที่ไม่มี Diagnosis หรือลงรหัสผิดกติกา 43 แฟ้ม พร้อมข้อความที่กำหนด

ขอบเขต Requirement
- To-be: บันทึกไม่ได้ถ้ายังไม่ใส่ Diagnosis
- Dev Note ข้อ 1a · 1b · 2 · 3 · 4

ความเสี่ยง
- OPD Note ที่ไม่มี Diagnosis / ไม่มี Principal / ขาด External cause หลุดไปถึงการส่งเบิก

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

## TS-SBH-4578-EDG - ค่าขอบของช่วงรหัสและการแก้ไข OPD Note

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4578-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / OPD Note — Diagnosis general
- Requirement ที่อ้างอิง: SBH-4578 — [EMR] [Diagnosis] Diagnosis เป็น Required field ฝั่ง OPD

วัตถุประสงค์
- ยืนยันกติกาที่ค่าขอบของช่วงรหัส (Y98 · T98) · S/T ที่ไม่ใช่ Principal · และการแก้ไข OPD Note ที่บันทึกแล้ว

ขอบเขต Requirement
- Dev Note ข้อ 3 (ขอบบน Y98) · ข้อ 4 (ขอบบน T98 · ใช้กับ S/T ทุก Category)
- To-be: บังคับ Diagnosis ทั้งตอนแก้ไข

ความเสี่ยง
- เงื่อนไขช่วงรหัสเขียนผิดที่ขอบ (เช่น < แทน ≤) ทำให้รหัสขอบหลุด
- ตรวจ S/T เฉพาะแถว Principal · ตรวจเฉพาะตอนสร้างใหม่ ไม่ตรวจตอนแก้ไข

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

## Test Case (body แบบ SBH-1972)

Status: Not Run · Labels ทุกใบ: label การ์ดแม่ + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case ตาม Scenario + QA Type : Functional + QA Execution Type : Manual + QA › Suchart ( Jame )
Priority: Urgent = 001 / 008 · High = 002 003 004 005 009 011 012 013 014 015 019 · Medium = 006 007 010 016 017 018

### TC-SBH-4578-001 - บันทึก OPD Note สำเร็จเมื่อเลือก Diagnosis เป็น Principal 1 รายการ

```
TC ID: TC-SBH-4578-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วยบัญชีแพทย์ > เปิดผู้ป่วย OPD ที่ Visit เปิดอยู่ > OPD Note แท็บ GENERAL OPD Note
2. กรอกช่องบังคับอื่นของ OPD Note ให้ครบ
3. ส่วน Diagnosis general แถว 1: ค้นหา K30 > เลือก "K30 - Functional dyspepsia" > ประเภท Principal
4. กด "บันทึก"

## Expected Result
- บันทึกสำเร็จ แสดง "แก้ไขล่าสุด…โดย" ของส่วน Diagnosis general
- ส่วน Diagnosis general แสดง K30 ประเภท Principal

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: To-be
```

### TC-SBH-4578-002 - ตรวจสอบตัวเลือกประเภทของรหัสโรคทั่วไปมี Other

```
TC ID: TC-SBH-4578-002
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD
2. ส่วน Diagnosis general แถว 1: ค้นหา K30 > เลือก
3. กด dropdown "ประเภท" ของแถว 1

## Expected Result
- dropdown ประเภทแสดง Principal · Comorbid · Complication · Other

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Note "ประเภทขาด Other"
```

### TC-SBH-4578-003 - ตรวจสอบรหัส V01 ได้ประเภท External cause อัตโนมัติ

```
TC ID: TC-SBH-4578-003
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD
2. แถว 1: เลือก K30 ประเภท Principal
3. กด "+ เพิ่มรายการ" > แถว 2: ค้นหา V01 > เลือกรหัส V01 (ยังไม่เลือกประเภท)
4. ดูช่อง "ประเภท" ของแถว 2

## Expected Result
- ประเภทของแถว V01 เป็น External cause ทันทีหลังเลือกรหัส โดยไม่ต้องเลือกเอง

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 3 · เทคนิค BVA — ขอบล่างของช่วง V01–Y98
```

### TC-SBH-4578-004 - บันทึก Principal 1 รายการพร้อมประเภทอื่นหลายรายการสำเร็จ

```
TC ID: TC-SBH-4578-004
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: K30 ประเภท Principal
3. เพิ่มแถว 2: I10 ประเภท Comorbid · แถว 3: E119 ประเภท Comorbid · แถว 4: J00 ประเภท Complication · แถว 5: R51 ประเภท Other
4. กด "บันทึก"

## Expected Result
- บันทึกสำเร็จ
- ส่วน Diagnosis general แสดงครบ 5 แถว ประเภทตรงกับที่เลือก (Principal 1 · Comorbid 2 · Complication 1 · Other 1)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 2 "ประเภทอื่นลงได้ไม่จำกัด"
```

### TC-SBH-4578-005 - บันทึกรหัสการบาดเจ็บ S/T พร้อมรหัสสาเหตุภายนอกสำเร็จ

```
TC ID: TC-SBH-4578-005
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: S610 ประเภท Principal
3. เพิ่มแถว 2: W19 (ประเภทเป็น External cause อัตโนมัติ)
4. กด "บันทึก"

## Expected Result
- บันทึกสำเร็จ ไม่มีแจ้งเตือนเรื่องรหัสการบาดเจ็บ
- ส่วน Diagnosis general แสดงแถว S610 (Principal) และแถว W19 (External cause)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 4
```

### TC-SBH-4578-006 - บันทึกรหัสสาเหตุภายนอกที่ไม่มีรหัส S/T คู่สำเร็จ

```
TC ID: TC-SBH-4578-006
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: K30 ประเภท Principal
3. เพิ่มแถว 2: W19 (External cause)
4. กด "บันทึก"

## Expected Result
- บันทึกสำเร็จ
- ส่วน Diagnosis general แสดงแถว K30 (Principal) และแถว W19 (External cause)

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 4 "External cause ที่ไม่มีรหัส S/T คู่บันทึกได้ตามปกติ"
```

### TC-SBH-4578-007 - ตรวจสอบประเภท Diagnosis ที่บันทึกยังแสดงถูกต้องหลังโหลดหน้าใหม่

```
TC ID: TC-SBH-4578-007
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: K30 Principal · แถว 2: R51 Other · แถว 3: W19 (External cause)
3. กด "บันทึก" > รอบันทึกสำเร็จ
4. โหลดหน้าใหม่ > เปิด OPD Note แท็บ GENERAL OPD Note

## Expected Result
- ส่วน Diagnosis general แสดงทุกแถวด้วยรหัสและประเภทเดิม: K30 Principal · R51 Other · W19 External cause

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Note "ประเภทขาด External cause กับ Other"
```

### TC-SBH-4578-008 - บันทึก OPD Note ไม่ได้เมื่อยังไม่ได้ใส่ Diagnosis

```
TC ID: TC-SBH-4578-008
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วยบัญชีแพทย์ > เปิดผู้ป่วย OPD ที่ยังไม่มี OPD Note > OPD Note แท็บ GENERAL OPD Note
2. กรอกช่องบังคับอื่นให้ครบ ยกเว้นส่วน Diagnosis general (ไม่เลือกรหัส)
3. กด "บันทึก"

## Expected Result
- บันทึกไม่ได้ แสดงแจ้งเตือนให้ระบุ Diagnosis
- ไม่มี "แก้ไขล่าสุด…โดย" ใหม่

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: To-be · ข้อความแจ้งเตือนการ์ดไม่ระบุ (gap ข้อ 1)
```

### TC-SBH-4578-009 - บันทึก OPD Note ไม่ได้เมื่อแถวมีรหัสแต่ไม่ได้เลือก Category

```
TC ID: TC-SBH-4578-009
Case Type: Unhappy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: K30 ประเภท Principal
3. เพิ่มแถว 2: I10 ไม่เลือกประเภท (ถ้าระบบใส่ให้เอง ให้ล้างค่าประเภทออก)
4. กด "บันทึก"

## Expected Result
- บันทึกไม่ได้ แสดงข้อความ "ต้องเลือก Category"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 1a
```

### TC-SBH-4578-010 - ตรวจสอบช่องค้นหาไม่แสดงรหัสที่ลงไปแล้วในชุดเดียวกัน

```
TC ID: TC-SBH-4578-010
Case Type: Unhappy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD
2. แถว 1: K30 ประเภท Principal
3. กด "+ เพิ่มรายการ" > แถว 2: พิมพ์ K30 ในช่องค้นหา

## Expected Result
- ผลค้นหาของแถว 2 ไม่มีตัวเลือก K30

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 1b
```

### TC-SBH-4578-011 - บันทึก OPD Note ไม่ได้เมื่อไม่มี Principal

```
TC ID: TC-SBH-4578-011
Case Type: Unhappy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: K30 เปลี่ยนประเภทเป็น Comorbid (ไม่มีแถวใดเป็น Principal)
3. กด "บันทึก"

## Expected Result
- บันทึกไม่ได้ แสดงข้อความ "ต้องมี Principal diagnosis 1 รายการ"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 2
```

### TC-SBH-4578-012 - ตรวจสอบแถวอื่นเลือก Principal ไม่ได้เมื่อมี Principal แล้ว

```
TC ID: TC-SBH-4578-012
Case Type: Unhappy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD
2. แถว 1: K30 ประเภท Principal
3. เพิ่มแถว 2: I10 > กด dropdown "ประเภท" ของแถว 2 > เลือก Principal

## Expected Result
- แถว 2 เลือก Principal ไม่ได้ (ตัวเลือกไม่แสดงหรือกดไม่ได้) ประเภทของแถว 2 ไม่เป็น Principal

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 2
```

### TC-SBH-4578-013 - ตรวจสอบรหัสนอกช่วง V01–Y98 ไม่มีตัวเลือก External cause

```
TC ID: TC-SBH-4578-013
Case Type: Unhappy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD
2. แถว 1: K30 ประเภท Principal
3. เพิ่มแถว 2: I10 > กด dropdown "ประเภท" ของแถว 2

## Expected Result
- dropdown ประเภทของแถว I10 ไม่มีตัวเลือก External cause

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 3 "รหัสนอกช่วงนี้จะไม่มีตัวเลือก External cause"
```

### TC-SBH-4578-014 - ตรวจสอบรหัสช่วง V01–Y98 เปลี่ยนประเภทจาก External cause ไม่ได้

```
TC ID: TC-SBH-4578-014
Case Type: Unhappy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD
2. แถว 1: K30 ประเภท Principal
3. เพิ่มแถว 2: V01 (ประเภทเป็น External cause อัตโนมัติ)
4. กด dropdown "ประเภท" ของแถว 2 > เลือก Comorbid

## Expected Result
- ประเภทของแถว V01 คงเป็น External cause เปลี่ยนเป็นประเภทอื่นไม่ได้

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 3 "เปลี่ยนไม่ได้"
```

### TC-SBH-4578-015 - บันทึก OPD Note ไม่ได้เมื่อมีรหัส S00 แต่ไม่มีรหัสสาเหตุภายนอก

```
TC ID: TC-SBH-4578-015
Case Type: Unhappy
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: S00 ประเภท Principal (ไม่เพิ่มรหัส V01–Y98)
3. กด "บันทึก"

## Expected Result
- บันทึกไม่ได้ แสดงข้อความ "มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (V01-Y98) อย่างน้อย 1 รายการ"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 4 · เทคนิค BVA — ขอบล่างของช่วง S00–T98
```

### TC-SBH-4578-016 - ตรวจสอบรหัส Y98 ได้ประเภท External cause อัตโนมัติ

```
TC ID: TC-SBH-4578-016
Case Type: Edge
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD
2. แถว 1: K30 ประเภท Principal
3. เพิ่มแถว 2: ค้นหา Y98 > เลือกรหัส Y98 (ยังไม่เลือกประเภท)
4. ดูช่อง "ประเภท" ของแถว 2

## Expected Result
- ประเภทของแถว Y98 เป็น External cause ทันทีหลังเลือกรหัส

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 3 · เทคนิค BVA — ขอบบนของช่วง V01–Y98
```

### TC-SBH-4578-017 - บันทึก OPD Note ไม่ได้เมื่อมีรหัส T98 แต่ไม่มีรหัสสาเหตุภายนอก

```
TC ID: TC-SBH-4578-017
Case Type: Edge
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: T98 ประเภท Principal (ไม่เพิ่มรหัส V01–Y98)
3. กด "บันทึก"

## Expected Result
- บันทึกไม่ได้ แสดงข้อความ "มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (V01-Y98) อย่างน้อย 1 รายการ"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 4 · เทคนิค BVA — ขอบบนของช่วง S00–T98
```

### TC-SBH-4578-018 - บันทึก OPD Note ไม่ได้เมื่อรหัส S/T เป็นประเภท Comorbid และไม่มีรหัสสาเหตุภายนอก

```
TC ID: TC-SBH-4578-018
Case Type: Edge
Test Type: Functional

## Test Step
1. เปิด OPD Note แท็บ GENERAL OPD Note ของผู้ป่วย OPD > กรอกช่องบังคับอื่นให้ครบ
2. แถว 1: K30 ประเภท Principal
3. เพิ่มแถว 2: S610 ประเภท Comorbid (ไม่เพิ่มรหัส V01–Y98)
4. กด "บันทึก"

## Expected Result
- บันทึกไม่ได้ แสดงข้อความ "มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (V01-Y98) อย่างน้อย 1 รายการ"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev Note ข้อ 4 "ใช้กับรหัส S/T ทุก Category" · เทคนิค Decision Table — S/T ไม่ใช่ Principal
```

### TC-SBH-4578-019 - บันทึกการแก้ไข OPD Note ไม่ได้เมื่อลบ Diagnosis ออกหมด

```
TC ID: TC-SBH-4578-019
Case Type: Edge
Test Type: Functional

## Test Step
1. เปิด OPD Note ที่บันทึกแล้ว (มี K30 Principal 1 แถว) > กด "แก้ไข" ส่วน Diagnosis general
2. กดถังขยะลบแถว K30 จนไม่มีรหัสเหลือ
3. กด "บันทึก"
4. โหลดหน้าใหม่ > เปิด OPD Note แท็บ GENERAL OPD Note

## Expected Result
- ขั้น 3 บันทึกไม่ได้ แสดงแจ้งเตือนให้ระบุ Diagnosis
- ขั้น 4 ส่วน Diagnosis general ยังแสดง K30 Principal เดิม

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: To-be (ใช้กับการแก้ไขด้วย) · เทคนิค State Transition — บันทึกแล้ว → แก้ไขเป็นไม่มี Diagnosis ต้องทำไม่ได้
```
