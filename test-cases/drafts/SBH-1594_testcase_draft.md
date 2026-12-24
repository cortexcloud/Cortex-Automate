# Draft Test Structure — SBH-1594

> สถานะ: **สร้างใน Linear แล้ว (23 ธ.ค. 2026 · ห้ามสร้างซ้ำ) · รันบน SBH Dev แล้ว 23 ธ.ค. 2026: ผ่าน 4 (001 / 004 / 008 / 012) · ไม่ผ่าน 7 · ตรวจไม่ได้ 1 (011) · ลงผลใน Linear แล้ว (หัว SBH Dev · ผ่าน = Done on dev-x · ไม่ผ่าน = Failed · 011 คง Not Run)** — EXE SBH-5462 → HPY SBH-5463 · UHP SBH-5464 · EDG SBH-5465
>   - TC 001–007 = SBH-5466 – 5472 · TC 008–009 = SBH-5473 – 5474 · TC 010–012 = SBH-5475 – 5477 (เรียงตามเลข) · assign Suchat · สร้างด้วยบัญชี Suticha M. (ผู้ใช้ตอบ "สร้างตามร่าง")
> - ก่อนสร้าง การ์ดยังไม่มี EXE / Scenario / TC เดิม · Sub-Issue ที่มีคือ SBH-2141 (งาน dev แก้ template เอกสาร · Done on dev-x)
> - การ์ดไม่มี Acceptance Criteria → ถือเป็น **Draft Coverage** สร้างจาก Expected Result + หัวข้อ Requirement + ภาพ / Comment ในการ์ด
> - ชื่อ TC ไม่มี `[Required]` / `[Optional]` นำหน้า และ body ของ TC ใช้รูปแบบ SBH-1972 (ตามชุดล่าสุด SBH-2784 / 5038 / 1637)
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 12 = **16 ใบ** (HPY 7 · UHP 2 · EDG 3)
> - **ผู้ใช้ยืนยันตามร่าง:** Run Type RT (การ์ดบั๊กกลับมาทดสอบหลังแก้) · Scope / Version Cycle 35 (การ์ดไม่มี label VERSION · ชื่อ PR เป็น V2.8.0) · Env Dev-X (ตามการ์ด) · QA Module : Operation · QA Sub-module / Feature : Operation Detail

Requirement: SBH-1594 — [Bug][EMR] [ODS] - ช่อง Instrument เป็น Free text
URL: https://linear.app/cortexcloud/issue/SBH-1594
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: High · State: Ready for Testing · Cycle: Cycle 35
Labels: 🐞 BUG · SBH - UAT D5 Claim · SBH Improvement · Feature for golive - SBH
Assignee การ์ดแม่: Tinnapat (Aum)
การ์ดที่เกี่ยวข้อง: SBH-997 (Post-operative note) · SBH-1252 (TC เดิมของ SBH-997) · SBH-2141 · SBH-2128 (cortex-form)

สิ่งที่การ์ดกำหนด
1. Expected: ต้องเป็น Dropdown ให้เลือก Item เพื่อนับเป็น Item เพื่อส่งเข้า account_chart_item cashier
2. Actual: เป็น Free text
3. Requirement: Field Instrument Search / กรอก ข้อมูลได้ตาม Master data product.category_id = 3
4. Comment ผู้พัฒนา (14 ก.ย. 2026): deploy บน dev-x แล้ว ช่อง Instrument เป็น Dropdown ตาม category_id = 3 · บันทึกแล้วพิมพ์ เอกสารแสดง Instrument ที่เลือกถูกต้อง

จุดที่ต้องระวัง
- **ผู้พัฒนาไม่ได้กล่าวถึงการส่งเข้าการเงิน** (ข้อ 1) → TC-007 มีโอกาสไม่ผ่าน
- PR cortex-ui 1941 (กรองค่าที่ดึงจาก OR Charges ให้เหลือเฉพาะหมวด 3) **ยังเป็น draft ไม่ได้ merge** ขณะที่ PR cortex-testing 1173 (ฟอร์มใหม่) ระบุว่าต้องขึ้นคู่กัน → เกี่ยวกับ TC-010 และ Requirement gap ข้อ 4 · อ่านได้แค่รายละเอียด PR ไม่ได้อ่านโค้ด

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | เลือก Instrument จาก Dropdown ในหน้า Post-operative note | คลิกแล้วเปิดเป็น Dropdown แสดงรายการสินค้า (รหัส - ชื่อ) ให้เลือก ไม่ใช่ช่องพิมพ์อิสระ · เลือกแล้วช่องแสดง Introducer Sheath |
| 002 | HPY | ค้นหา Instrument ด้วยรหัสสินค้า | รายการแสดง A4701 - Introducer Sheath · ไม่แสดงสินค้าที่ไม่ตรงกับคำค้น |
| 003 | HPY | ค้นหา Instrument ด้วยชื่อสินค้า | รายการแสดง INS-5704A - Stomahesive Powder 30 gm. (CS/UC/5704A) · ไม่แสดงสินค้าที่ไม่ตรงกับคำค้น |
| 004 | HPY | เพิ่ม Instrument มากกว่า 1 รายการ | แถวที่ 2 เป็น Dropdown เลือกสินค้าได้เหมือนแถวแรก · ทั้ง 2 แถวแสดงสินค้าตามที่เลือก ค่าแถวแรกไม่เปลี่ยน |
| 005 | HPY | บันทึก Post-operative note แล้ว Instrument ที่เลือกยังแสดงครบเมื่อเปิดใหม่ | บันทึกสำเร็จ · เปิดใหม่แล้วแสดง Introducer Sheath และ Stomahesive Powder ครบ 2 รายการ |
| 006 | HPY | แสดง Instrument ที่เลือกในเอกสารแบบบันทึกหลังผ่าตัด | หัวข้อ Instrument แสดงชื่อสินค้าครบ 2 รายการ ตรงกับที่เลือกในฟอร์ม |
| 007 | HPY | แสดง Instrument ที่บันทึกเป็นรายการค่าใช้จ่ายที่หน้าการเงิน | มีรายการ A4701 Introducer Sheath เพิ่มขึ้นในรายการค่าใช้จ่ายของ Visit · แสดงเป็น 1 รายการ ไม่ซ้ำ |
| 008 | UHP | ตรวจสอบช่อง Instrument ไม่รับข้อความที่ไม่มีใน Master data | Dropdown ไม่มีรายการให้เลือก · ออกจากช่องแล้วข้อความที่พิมพ์ไม่ถูกเก็บเป็นค่าของช่อง Instrument |
| 009 | UHP | ตรวจสอบ Dropdown Instrument ไม่แสดงสินค้าหมวดอื่น | ไม่แสดง med0000005 ในรายการ เพราะไม่ใช่สินค้าหมวด Instrument (product.category_id = 3) |
| 010 | EDG | แสดง Instrument ที่ดึงมาจาก OR Charges ในช่อง Dropdown | ช่อง Instrument แสดง Introducer Sheath ให้อัตโนมัติ โดยไม่ต้องเลือกเอง |
| 011 | EDG | ลบ Instrument ที่บันทึกไว้แล้วบันทึกซ้ำ | เหลือ Introducer Sheath รายการเดียว · Stomahesive Powder ไม่กลับมาแสดง |
| 012 | EDG | แสดงค่า Instrument แบบ Free text เดิมในเอกสารที่บันทึกก่อนแก้ไข | ข้อความ Instrument เดิมยังแสดงครบ ไม่หายและไม่เป็นช่องว่าง |

| ข้อในการ์ด | TC |
|---|---|
| เป็น Dropdown ให้เลือก Item (ไม่ใช่ Free text) | 001 · 004 · 008 |
| Search / กรอกข้อมูลได้ตาม Master data | 002 · 003 · 008 |
| เฉพาะ product.category_id = 3 | 009 |
| นับเป็น Item ส่งเข้า account_chart_item cashier | 005 · 007 |
| เอกสารแสดง Instrument ที่เลือก (Comment ผู้พัฒนา) | 006 |
| เสริมจากความเสี่ยง | 010 · 011 · 012 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- User1 — role หมอยังเข้า Post-operative note ไม่ได้ (SBH-1260 ยังเป็น Todo)
- ผู้ป่วยนอก 1 ราย ที่สร้าง Set OR แล้ว: แท็บขวา Set OR > เลือก One Day Surgery > กด Create Surgical Operation
- สินค้าหมวด Instrument จากภาพของผู้พัฒนาบน dev-x: A4701 - Introducer Sheath · INS-5704A - Stomahesive Powder 30 gm. (CS/UC/5704A)
- สินค้านอกหมวด: ยา med0000005
- TC-010 ต้องใช้ Set OR ใหม่ที่ยังไม่เคยบันทึก Post-operative note · TC-012 ต้องใช้เอกสารที่บันทึกก่อน 14 ก.ย. 2026

ต้องเช็คก่อนรัน
- ตำแหน่งเมนู OR Charges และปุ่มพิมพ์ในหน้าจอจริง (ขั้นตอนอิงจากภาพและการ์ดเดิม)
- med0000005 ไม่ได้อยู่ในหมวด 3 ของ Master data
- TC-012 มีเอกสารเก่าให้ใช้หรือไม่ — เริ่มหาจาก HN 6903806 (ภาพในการ์ด) และผู้ป่วยที่ใช้ทดสอบ SBH-1252

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: ส่งเข้า account_chart_item ตอนไหน — ตอนกดบันทึก ลงนาม หรือปิดเคสผ่าตัด (TC-007 ใช้ตอนกดบันทึก)
2. Expected behavior: ช่อง Instrument ไม่มีจำนวน — ใช้ 2 ชิ้นต้องเลือกซ้ำ 2 แถว หรือนับได้แค่ 1 · และเลือกสินค้าเดียวกันซ้ำได้หรือไม่
3. Expected behavior: Instrument ที่ดึงมาจาก OR Charges ถูกคิดเงินอยู่แล้ว เมื่อบันทึก Post-operative note ต้องไม่คิดซ้ำใช่หรือไม่
4. Expected behavior: OR Charges มีสินค้าที่ไม่ใช่หมวด 3 ต้องดึงมาแสดงในช่อง Instrument หรือไม่ (PR 1941 ตั้งใจตัดออก แต่ยังไม่ merge)
5. Edge cases: ลบหรือเปลี่ยน Instrument หลังส่งการเงินแล้ว รายการที่การเงินต้องถูกยกเลิกตามหรือไม่ · กรณีออกใบแจ้งหนี้แล้วทำอย่างไร
6. Edge cases: เอกสารเก่าที่เป็น Free text เมื่อแก้ไขแล้วบันทึกใหม่ ต้องบังคับเลือกจาก Dropdown หรือไม่
7. Validation: เพิ่มแถวแล้วไม่เลือกสินค้า บันทึกได้หรือไม่ (SBH-997 ระบุว่า Instrument ไม่บังคับ)
8. Error handling: โหลด Master data ไม่สำเร็จ หรือส่งการเงินไม่สำเร็จ ต้องแจ้งอย่างไร
9. Permission / role: role ใดเลือก / แก้ Instrument ได้ — การ์ดไม่ระบุ

---

## EXE - RT - Cycle 35

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: label การ์ดแม่ (🐞 BUG · SBH - UAT D5 Claim · SBH Improvement · Feature for golive - SBH) + QA Module : Operation + QA Sub-module / Feature : Operation Detail + QA Run : Retest + QA › Suchart ( Jame )

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: Cycle 35
- Module: Operation / Operation Detail — Post-operative note (ODS)
- Requirement ที่อ้างอิง: SBH-1594 — [Bug][EMR] [ODS] - ช่อง Instrument เป็น Free text
- Environment: Dev-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- เลือกและค้นหา Instrument จาก Dropdown ตาม Master data product.category_id = 3
- ไม่รับข้อความอิสระและสินค้าหมวดอื่น
- บันทึก พิมพ์เอกสาร และส่งรายการไปหน้าการเงิน
- ค่าที่ดึงจาก OR Charges ค่าที่ลบ และค่า Free text เดิม

หมายเหตุ
- สร้างจาก Expected Result และ Requirement ของการ์ด (การ์ดไม่มี Acceptance Criteria)
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-1594-HPY - เลือก ค้นหา บันทึก พิมพ์ และส่ง Instrument ไปการเงินได้จาก Dropdown

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1594-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Operation / Operation Detail — Post-operative note (ODS)
- Requirement ที่อ้างอิง: SBH-1594 — [Bug][EMR] [ODS] - ช่อง Instrument เป็น Free text

วัตถุประสงค์
- ยืนยันว่าช่อง Instrument ใน Post-operative note เลือกสินค้าจาก Master data ได้ และค่าที่เลือกถูกนำไปใช้ต่อได้จริง

ขอบเขต Requirement
- ช่อง Instrument เป็น Dropdown ให้เลือก Item
- Search / กรอกข้อมูลได้ตาม Master data product.category_id = 3
- นับเป็น Item เพื่อส่งเข้า account_chart_item ของการเงิน

ความเสี่ยง
- เลือกในฟอร์มได้แต่ไม่ส่งไปการเงิน ทำให้เก็บเงิน / เบิกค่าอุปกรณ์ไม่ครบ
- ค่าที่เลือกไม่ถูกบันทึกหรือไม่ออกในเอกสาร

หมายเหตุ
- อิงตาม Expected Result และ Requirement ของการ์ด (การ์ดไม่มี Acceptance Criteria)
```

### TC-SBH-1594-001 - เลือก Instrument จาก Dropdown ในหน้า Post-operative note

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
2. คลิกที่ช่อง Instrument
3. เลือก A4701 - Introducer Sheath จากรายการ

## Expected Result
- คลิกแล้วเปิดเป็น Dropdown แสดงรายการสินค้า (รหัส - ชื่อ) ให้เลือก ไม่ใช่ช่องพิมพ์อิสระ
- เลือกแล้วช่องแสดง Introducer Sheath

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: Expected Result ของการ์ด (ต้องเป็น Dropdown ให้เลือก Item)
```

### TC-SBH-1594-002 - ค้นหา Instrument ด้วยรหัสสินค้า

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
2. คลิกที่ช่อง Instrument > พิมพ์รหัส A4701

## Expected Result
- รายการแสดง A4701 - Introducer Sheath
- ไม่แสดงสินค้าที่ไม่ตรงกับคำค้น

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: Requirement ของการ์ด (Search / กรอกข้อมูลได้ตาม Master data) · เทคนิค: EP — ค้นด้วยรหัส
```

### TC-SBH-1594-003 - ค้นหา Instrument ด้วยชื่อสินค้า

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
2. คลิกที่ช่อง Instrument > พิมพ์ชื่อ Stomahesive

## Expected Result
- รายการแสดง INS-5704A - Stomahesive Powder 30 gm. (CS/UC/5704A)
- ไม่แสดงสินค้าที่ไม่ตรงกับคำค้น

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: Requirement ของการ์ด (Search / กรอกข้อมูลได้ตาม Master data) · เทคนิค: EP — ค้นด้วยชื่อ
```

### TC-SBH-1594-004 - เพิ่ม Instrument มากกว่า 1 รายการ

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
2. เลือก A4701 - Introducer Sheath ในแถวแรก
3. กด "+ เพิ่มรายการ" > เลือก INS-5704A - Stomahesive Powder ในแถวที่ 2

## Expected Result
- แถวที่ 2 เป็น Dropdown เลือกสินค้าได้เหมือนแถวแรก
- ทั้ง 2 แถวแสดงสินค้าตามที่เลือก ค่าแถวแรกไม่เปลี่ยน

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: ภาพในการ์ดมีปุ่ม "+ เพิ่มรายการ" และหลายแถว
```

### TC-SBH-1594-005 - บันทึก Post-operative note แล้ว Instrument ที่เลือกยังแสดงครบเมื่อเปิดใหม่

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
2. เลือก Instrument 2 รายการ: A4701 และ INS-5704A
3. กรอกช่องบังคับอื่นให้ครบ > กดบันทึก
4. โหลดหน้าใหม่ > เปิด Post-operative note เดิม > ดูช่อง Instrument

## Expected Result
- บันทึกสำเร็จ
- เปิดใหม่แล้วแสดง Introducer Sheath และ Stomahesive Powder ครบ 2 รายการ

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: ค่าที่เลือกต้องถูกเก็บจริงจึงนำไปนับเป็น Item ได้
```

### TC-SBH-1594-006 - แสดง Instrument ที่เลือกในเอกสารแบบบันทึกหลังผ่าตัด

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
2. เลือก Instrument 2 รายการ: A4701 และ INS-5704A
3. กรอกช่องบังคับอื่นให้ครบ > กดบันทึก
4. กดพิมพ์ > เปิดเอกสาร "แบบบันทึกหลังผ่าตัด" > ดูหัวข้อ Instrument

## Expected Result
- หัวข้อ Instrument แสดงชื่อสินค้าครบ 2 รายการ ตรงกับที่เลือกในฟอร์ม

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: Comment ผู้พัฒนา 14 ก.ย. 2026 + SBH-2141 (แก้ template เอกสาร)
```

### TC-SBH-1594-007 - แสดง Instrument ที่บันทึกเป็นรายการค่าใช้จ่ายที่หน้าการเงิน

Status: Not Run · Priority: Urgent · Labels: + QA Case : Happy + QA Type : Integration + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-007
Case Type: Happy
Test Type: Integration

## Test Step
1. Login ด้วย User1 > เปิดหน้าการเงินของ Visit ที่ทดสอบ > จดรายการค่าใช้จ่ายก่อนเริ่ม (ต้องยังไม่มี A4701)
2. เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
3. เลือก A4701 - Introducer Sheath > กรอกช่องบังคับอื่นให้ครบ > กดบันทึก
4. กลับไปหน้าการเงิน > โหลดหน้าใหม่ > ดูรายการค่าใช้จ่ายของ Visit เดิม

## Expected Result
- มีรายการ A4701 Introducer Sheath เพิ่มขึ้นในรายการค่าใช้จ่ายของ Visit
- แสดงเป็น 1 รายการ ไม่ซ้ำ

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: Expected Result ของการ์ด (นับเป็น Item เพื่อส่งเข้า account_chart_item cashier) · ผู้พัฒนาไม่ได้กล่าวถึงส่วนนี้ใน Comment
```

---

## TS-SBH-1594-UHP - ช่อง Instrument ไม่รับค่านอก Master data หมวด Instrument

Status: Ready for Testing · Labels: + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1594-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Operation / Operation Detail — Post-operative note (ODS)
- Requirement ที่อ้างอิง: SBH-1594 — [Bug][EMR] [ODS] - ช่อง Instrument เป็น Free text

วัตถุประสงค์
- ยืนยันว่ากรอกข้อความอิสระหรือเลือกสินค้าหมวดอื่นในช่อง Instrument ไม่ได้

ขอบเขต Requirement
- ข้อมูลต้องมาจาก Master data product.category_id = 3 เท่านั้น

ความเสี่ยง
- ค่าที่ไม่มีรหัสสินค้านับเป็น Item ไม่ได้ และส่งการเงินไม่ได้
- เลือกยาหรือสินค้าหมวดอื่นปนเข้ามา ทำให้คิดค่าใช้จ่ายผิดหมวด

หมายเหตุ
- อิงตาม Requirement ของการ์ด (การ์ดไม่มี Acceptance Criteria)
```

### TC-SBH-1594-008 - ตรวจสอบช่อง Instrument ไม่รับข้อความที่ไม่มีใน Master data

Status: Not Run · Priority: High · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-008
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
2. คลิกที่ช่อง Instrument > พิมพ์ "ทดสอบไม่มีในระบบ"
3. ดูรายการใน Dropdown > กด Tab หรือคลิกนอกช่อง

## Expected Result
- Dropdown ไม่มีรายการให้เลือก
- ออกจากช่องแล้วข้อความที่พิมพ์ไม่ถูกเก็บเป็นค่าของช่อง Instrument

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: ยืนยันว่าบั๊กเดิม (Free text) หายแล้ว · เทคนิค: EP — กลุ่มค่าผิด
```

### TC-SBH-1594-009 - ตรวจสอบ Dropdown Instrument ไม่แสดงสินค้าหมวดอื่น

Status: Not Run · Priority: High · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-009
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด EMR ผู้ป่วยทดสอบที่มี Set OR แบบ One Day Surgery > Operation Detail > แท็บ Post-operative note > เลื่อนไปที่ช่อง Instrument
2. คลิกที่ช่อง Instrument > พิมพ์รหัสยา med0000005

## Expected Result
- ไม่แสดง med0000005 ในรายการ เพราะไม่ใช่สินค้าหมวด Instrument (product.category_id = 3)

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: Requirement ของการ์ด (product.category_id = 3) · เทคนิค: EP — สินค้านอกหมวด 3
```

---

## TS-SBH-1594-EDG - ค่า Instrument ที่มีอยู่แล้วยังถูกต้องหลังเปลี่ยนเป็น Dropdown

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1594-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Operation / Operation Detail — Post-operative note (ODS)
- Requirement ที่อ้างอิง: SBH-1594 — [Bug][EMR] [ODS] - ช่อง Instrument เป็น Free text

วัตถุประสงค์
- ยืนยันว่าค่าที่ดึงมาอัตโนมัติ ค่าที่ลบ และค่าที่บันทึกไว้ก่อนแก้ไข แสดงถูกต้องในช่องแบบใหม่

ขอบเขต Requirement
- ช่อง Instrument เป็น Dropdown (ผลกระทบต่อข้อมูลเดิม)

ความเสี่ยง
- ค่าที่ดึงจาก OR Charges หายหลังเปลี่ยนชนิดช่อง
- เอกสารเก่าที่เป็น Free text แสดงว่าง
- รายการที่ลบแล้วยังค้างอยู่

หมายเหตุ
- เป็น coverage เสริมจากความเสี่ยงของการแก้ไข ไม่ได้ระบุในการ์ดโดยตรง
```

### TC-SBH-1594-010 - แสดง Instrument ที่ดึงมาจาก OR Charges ในช่อง Dropdown

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-010
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด Set OR แบบ One Day Surgery ที่ยังไม่เคยบันทึก Post-operative note
2. เพิ่ม A4701 - Introducer Sheath ใน OR Charges
3. เปิด Operation Detail > แท็บ Post-operative note > ดูช่อง Instrument

## Expected Result
- ช่อง Instrument แสดง Introducer Sheath ให้อัตโนมัติ โดยไม่ต้องเลือกเอง

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: Regression ของ SBH-997 (Instrument prefill จาก OR Charges · เดิมผ่านใน SBH-1252 ข้อ 5) · ความเสี่ยง: เปลี่ยนเป็น Dropdown แล้วค่าตั้งต้นหาย
```

### TC-SBH-1594-011 - ลบ Instrument ที่บันทึกไว้แล้วบันทึกซ้ำ

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-011
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด Post-operative note ที่บันทึก Instrument ไว้ 2 รายการ (A4701 และ INS-5704A)
2. กดปุ่มถังขยะที่แถว INS-5704A > กดบันทึก
3. โหลดหน้าใหม่ > เปิด Post-operative note เดิม > ดูช่อง Instrument

## Expected Result
- เหลือ Introducer Sheath รายการเดียว
- Stomahesive Powder ไม่กลับมาแสดง

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: ภาพในการ์ดมีปุ่มถังขยะทุกแถว · ความเสี่ยง: รายการที่ลบแล้วค้างอยู่ ทำให้นับ Item เกิน
```

### TC-SBH-1594-012 - แสดงค่า Instrument แบบ Free text เดิมในเอกสารที่บันทึกก่อนแก้ไข

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1594-012
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 > เปิด Post-operative note ที่บันทึก Instrument แบบ Free text ไว้ก่อน 14 ก.ย. 2026
2. ดูช่อง Instrument เทียบกับข้อความที่บันทึกไว้เดิม

## Expected Result
- ข้อความ Instrument เดิมยังแสดงครบ ไม่หายและไม่เป็นช่องว่าง

## Test Result : (Env: Dev-X) (Not Run)
-

หมายเหตุ: อิงจากรายละเอียด PR cortex-testing 1173 (retain existing saved Instrument values) ไม่ได้อยู่ในการ์ด · ความเสี่ยง: ประวัติการรักษาเดิมหาย
```
