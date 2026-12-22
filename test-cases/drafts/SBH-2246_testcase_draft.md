# Draft Test Structure — SBH-2246

> สถานะ: **สร้างใน Linear แล้ว 15 ธ.ค. 2026 — ห้ามสร้างซ้ำ** · EXE `SBH-4973` · TS-HPY `SBH-4974` · TS-UHP `SBH-4975` · TC-001–028 = `SBH-4976`–`SBH-5003` (เรียงตามเลข TC) · สร้างโดย connector Pearsu · assign Suchat
> - ผู้ใช้ยืนยัน: Env **SBH Dev / SBH Prod** · `QA Module : Pharmacy` + `QA Sub-module / Feature : Medication Master` · เพิ่ม TC จาก Sub-Issue: ค้นชื่อสามัญ (SBH-2427) · Drug + Additive ซ้ำ (SBH-2505) · แก้ไขสูตร · รายการสารน้ำเฉพาะ Vehicle · ปริมาณสารน้ำว่าง / 0 / ติดลบ (สั่งเพิ่มหลัง review รอบ 1)
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 28 = **31 ใบ** (HPY 18 · UHP 10)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972 (เหมือน SBH-2245 / 2247)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.9.0 (label `VERSION 2.9.0`) · Project: UAT#3 Cashier, Pharmacy, Queue · Priority การ์ดแม่ Urgent

Requirement: SBH-2246 — [Pharmacy] Compound medicine Improvement: Compound set up (สูตรยาผสม)
URL: https://linear.app/cortexcloud/issue/SBH-2246
Project: UAT#3 Cashier, Pharmacy, Queue · Team: SBH Project · Priority: Urgent · State: Testing
Assignee: Suchat · สร้างโดย Chalermrat (Bess) · Labels: VERSION 2.9.0, 🍄 Improvement, For OPD Biz Sim - SBH, SBH - UAT D4 Pharmacy
Sub-Issue: งาน Dev ทั้งหมด (SBH-2375 / 2378 / 2383 / 2427 / 2428 / 2429 / 2474 / 2503 / 2505 / 2944 Done · 2376 Duplicate · 2377 / 2379 Canceled) + CTXN-9077 Design · **ไม่มี EXE / TC เดิม**
การ์ดที่เกี่ยว: SBH-2245 (สั่งยาผสมที่หน้า Order — ผลของ BR 6 / BR 7) · SBH-2247 (ห้องผสมยา)

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตั้งค่ายาให้ใช้เป็นยาผสมได้ (Compoundable = Yes) ที่ทะเบียนยา | บันทึกสำเร็จ · เปิดยา ฉ. อีกครั้ง ค่า Compound ยังเปิดอยู่ |
| 002 | HPY | ตั้งค่ายาให้ใช้เป็นยาผสมไม่ได้ (Compoundable = No) ที่ทะเบียนยา | บันทึกสำเร็จ · เปิดยา ฉ. อีกครั้ง ค่า Compound ปิดอยู่ |
| 003 | HPY | ตั้งค่าสารน้ำเป็น Vehicle ที่ทะเบียนยา | มี Checkbox "Vehicle" ในกลุ่มเดียวกับ Checkbox เดิม · บันทึกสำเร็จ · เปิดอีกครั้ง Vehicle ยังติ๊กอยู่ |
| 004 | HPY | สร้างสูตรยาผสมที่มียาหลักและสารน้ำครบแล้วบันทึกได้ | บันทึกสำเร็จ ได้รหัสสูตร FML อัตโนมัติ · รายการสูตรแสดงสูตรใหม่ สถานะเปิดใช้งาน · ส่วนประกอบตรงที่กรอก |
| 005 | HPY | กำหนดยาที่อนุญาต (Allowed Products) หลายรายการใน Drug Component | ส่วนตัวยาหลักแสดงยา ก. และ ก2 ครบ 2 แถว · บันทึกแล้วเปิดอีกครั้ง ยังมี 2 แถว |
| 006 | HPY | กำหนดสารน้ำที่อนุญาต (Allowed Products) หลายรายการใน Vehicle Component | ส่วนสารน้ำสำหรับผสมยาแสดงสารน้ำ ข. และ ข2 ครบ 2 แถว · บันทึกแล้วเปิดอีกครั้ง ยังมี 2 แถว |
| 007 | HPY | ตั้งยาตัวแรกที่เพิ่มเป็นค่าตั้งต้น (Default Product) อัตโนมัติ | ยา ก. ถูกติ๊กเป็นค่าตั้งต้นของตัวยาหลักเอง · สารน้ำ ข. ถูกติ๊กเป็นค่าตั้งต้นของสารน้ำเอง |
| 008 | HPY | เปลี่ยนค่าตั้งต้น (Default Product) แล้วมีค่าตั้งต้นเพียง 1 รายการ | ค่าตั้งต้นย้ายไปยา ก2 · ยา ก. ไม่เป็นค่าตั้งต้นแล้ว (เหลือ 1 รายการ) · บันทึกแล้วเปิดอีกครั้ง ค่าตั้งต้น = ยา ก2 |
| 009 | HPY | เพิ่มยารอง (Additive) หลายรายการในสูตรยาผสม | เพิ่มยารองได้ 2 รายการ · บันทึกสำเร็จ · เปิดอีกครั้ง ยารองยังมีครบ 2 รายการ |
| 010 | HPY | กำหนดปริมาณคงที่ (Quantity) ของสารน้ำในสูตรยาผสม | แถวสารน้ำมีช่องปริมาณผสมพร้อมหน่วย mL · บันทึกแล้วเปิดอีกครั้ง ปริมาณผสม = 100 mL |
| 011 | HPY | ตรวจสอบยาหลัก (Drug Component) ไม่มีช่องกรอกปริมาณในหน้าตั้งสูตร | แถวยาในส่วนตัวยาหลักไม่มีช่องกรอกปริมาณ |
| 012 | HPY | ตรวจสอบยารอง (Additive Component) ไม่มีช่องกรอกปริมาณในหน้าตั้งสูตร | แถวยาในส่วนตัวยารองไม่มีช่องกรอกปริมาณ |
| 013 | HPY | ปิดใช้งานสูตรยาผสม | บันทึกสำเร็จ · สูตรแสดงในรายการที่กรองปิดใช้งาน · ไม่ถูกลบ |
| 014 | HPY | เปิดใช้งานสูตรยาผสมที่ปิดไว้กลับมา | บันทึกสำเร็จ · สูตรกลับมาแสดงในรายการที่กรองเปิดใช้งาน · ส่วนประกอบเดิมครบ |
| 015 | HPY | สร้างสูตรยาผสม 2 สูตรที่ใช้ยาหลักตัวเดียวกัน | บันทึกสูตร 2 ได้ ได้รหัส FML คนละรหัสกับสูตร 1 · รายการแสดงทั้ง 2 สูตร โดยทั้งคู่มียา ก. เป็นยาหลัก |
| 016 | HPY | ค้นหายาด้วยชื่อสามัญภาษาอังกฤษในช่องเลือกยาของสูตร | ผลค้นหาแสดงยา ก. ให้เลือกได้ |
| 017 | HPY | ค้นหายาด้วยชื่อสามัญภาษาไทยในช่องเลือกยาของสูตร | ผลค้นหาแสดงยา ก. ให้เลือกได้ |
| 018 | HPY | แก้ไขสูตรยาผสมแล้วรหัสสูตร FML คงเดิม | บันทึกสำเร็จ · สูตรแสดงชื่อที่แสดงบนฉลากใหม่ · รหัส FML เท่าเดิม ไม่เกิดสูตรใหม่ |
| 019 | UHP | บันทึกสูตรยาผสมไม่ได้เมื่อไม่ระบุชื่อสูตร (Formula Name) | บันทึกไม่ได้ · ช่องชื่อสูตรขึ้นกรอบแดง และหน้าเลื่อนไปที่ช่องนั้น |
| 020 | UHP | บันทึกสูตรยาผสมไม่ได้เมื่อไม่มียาหลัก (Drug) | บันทึกไม่ได้ · ระบบแจ้งว่าข้อมูลไม่ครบที่ส่วนตัวยาหลัก |
| 021 | UHP | บันทึกสูตรยาผสมไม่ได้เมื่อไม่มีสารน้ำ (Vehicle) | บันทึกไม่ได้ · ระบบแจ้งว่าข้อมูลไม่ครบที่ส่วนสารน้ำสำหรับผสมยา |
| 022 | UHP | ไม่แสดงยาที่ไม่ได้ตั้งเป็นยาผสม (Compoundable = No) ในช่องเลือกยาหลัก | ผลค้นหาไม่แสดงยา ง. ให้เลือก |
| 023 | UHP | ไม่แสดงสารน้ำที่ไม่ได้ตั้งเป็น Vehicle ในช่องเลือกสารน้ำ | ผลค้นหาไม่แสดงสารน้ำ จ. ให้เลือก |
| 024 | UHP | เลือกยาตัวเดียวกันเป็นทั้งยาหลัก (Drug) และยารอง (Additive) ไม่ได้ | แสดงข้อความแจ้งเตือน · ยา ก. ไม่ถูกเพิ่มเป็นยารอง · ตัวยาหลักยังเป็นยา ก. เหมือนเดิม |
| 025 | UHP | กดบันทึกไม่ได้ในหน้าแก้ไขสูตรที่ยังไม่มีการเปลี่ยนแปลง | ก่อนแก้ ปุ่มบันทึกกดไม่ได้ · หลังแก้ ปุ่มบันทึกกดได้ |
| 026 | UHP | บันทึกสูตรยาผสมไม่ได้เมื่อไม่ระบุปริมาณผสมของสารน้ำ | บันทึกไม่ได้ · ช่องปริมาณผสมแจ้งให้ระบุปริมาณ |
| 027 | UHP | บันทึกสูตรยาผสมไม่ได้เมื่อปริมาณผสมของสารน้ำเป็น 0 | บันทึกไม่ได้ · ช่องปริมาณผสมแจ้งว่าปริมาณต้องมากกว่า 0 |
| 028 | UHP | บันทึกสูตรยาผสมไม่ได้เมื่อปริมาณผสมของสารน้ำติดลบ | พิมพ์ค่าติดลบไม่ได้ หรือกดบันทึกแล้วบันทึกไม่ได้ · ไม่มีสูตรที่ปริมาณผสมติดลบถูกบันทึก |

ข้อมูลตั้งต้น (SBH Dev / SBH Prod · ตั้งชื่อสูตรขึ้นต้น `QA-2246` · ปิดใช้งานสูตรทดสอบท้ายงาน)
- ยา ก. / ก2: Compoundable = Yes · Vehicle = No (ยาหลัก) · ยา ค. / ค2: Compoundable = Yes · Vehicle = No (ยารอง)
- ยา ฉ.: Compoundable = No ตั้งต้น (ใช้ TC-001 / 002 · จบแล้วกลับเป็น No)
- สารน้ำ ข. / ข2: Compound = Yes + Vehicle = Yes
- ยา ง.: Compoundable = No (ใช้ TC-022)
- สารน้ำ จ.: Compound = Yes แต่ไม่ได้ติ๊ก Vehicle (ใช้ TC-023)
- SBH Dev ตอนนี้มียา Compound แค่ MED0000316 + 1031095 และ Vehicle แค่ MED0002333 → ต้องตั้งยา / สารน้ำเพิ่มก่อนรัน (คืนค่าท้ายงาน)

## AC → TC

| AC / ที่มา | Expected ตามการ์ด | TC |
|---|---|---|
| AC 1 | ตั้ง Compoundable Yes / No ที่ระดับ Product | 001, 002 |
| การ์ด A. Product Condition 2.1 · SBH-2383 | เพิ่ม Checkbox Vehicle ที่ทะเบียนยา | 003 |
| AC 2 · AC 3 · BR 1 · BR 2 | Compoundable = Yes สร้างสูตรได้ · ชื่อ + Drug + Vehicle ครบจึงบันทึกได้ | 004 |
| AC 3 | ขาดชื่อ / Drug / Vehicle บันทึกไม่ได้ | 019, 020, 021 |
| AC 4 | Allowed Products หลายรายการต่อ Component | 005, 006 |
| AC 4 · BR 3 | Default Product 1 รายการ (ตั้งอัตโนมัติ + เปลี่ยนได้) | 007, 008 |
| Req · BR 2 | Additive ไม่บังคับ เพิ่มได้หลายตัว | 009 |
| AC 5 · BR 5 | Vehicle กำหนดปริมาณคงที่ | 010 |
| AC 5 · BR 4 | Drug / Additive ไม่มีช่องปริมาณ | 011, 012 |
| AC 6 | เปิด / ปิดใช้งานสูตร | 013, 014 |
| AC 7 | หลายสูตรใช้ยาหลักเดียวกัน | 015 |
| BR 1 · SBH-2375 | ยา Compoundable = No ใช้เป็นยาหลักไม่ได้ | 022 |
| SBH-2427 (ผู้ใช้สั่งเพิ่ม) | ค้นยาด้วยชื่อสามัญ EN / TH | 016, 017 |
| คู่มือ Por 1 บทที่ 9 (ผู้ใช้สั่งเพิ่ม) | แก้ไขแล้วรหัส FML เดิม | 018 |
| คู่มือ Por 1 บทที่ 7.1 · SBH-2428 (ผู้ใช้สั่งเพิ่ม) | สารน้ำแสดงเฉพาะ Vehicle + Compound | 023 |
| BR 5 · SBH-2378 (ผู้ใช้สั่งเพิ่ม) | ปริมาณผสมของสารน้ำ ว่าง / 0 / ติดลบ บันทึกไม่ได้ | 026, 027, 028 |
| SBH-2505 (ผู้ใช้สั่งเพิ่ม) | ยาตัวเดียวอยู่ทั้ง Drug + Additive ไม่ได้ · หน้าแก้ไขไม่เปลี่ยนบันทึกไม่ได้ | 024, 025 |

## Requirement gap (ไม่สร้างเป็น TC)

1. **Expected behavior — AC 4 "ต้องเลือก Default ก่อน Save"**: ระบบตั้งยาตัวแรกเป็น Default ให้เอง (SBH-2429) จึงไม่มีสถานะ "ไม่มี Default" ให้ทดสอบ → ครอบด้วย TC-007 / 008 แทน
1. **Validation — ข้อความแจ้งเตือนปริมาณสารน้ำ**: TC-026–028 อิง SBH-2378 (required / positive) · การ์ดแม่ไม่ระบุข้อความแจ้งเตือนที่แน่นอน → Expected ตรวจแค่ว่าบันทึกไม่ได้ + มีการแจ้งที่ช่องปริมาณผสม
1. **Expected behavior — Checkbox "up to" ในคอลัมน์ปริมาณผสม** (SBH-2503): การ์ดแม่ไม่อธิบายความหมาย / ผลที่หน้า Order
1. **Validation — ชื่อสูตรซ้ำ**: การ์ดไม่ระบุว่าตั้งชื่อซ้ำได้หรือไม่
1. **Expected behavior — ชื่อที่แสดงบนฉลาก / หน่วยจ่าย**: หน้าจริงเป็นช่องบังคับ (คู่มือ Por 1) แต่การ์ดไม่มี AC → ใส่ไว้ใน Step เท่านั้น ไม่แยก TC · ข้อควรระวัง / หมายเหตุ ไม่มี AC ว่าไปแสดงที่ไหน
1. **Expected behavior — ตัวยารอง: ค่าตั้งต้น / คอลัมน์ จำเป็น**: BR 3 บอกทุก Component ต้องมี Default แต่หน้าจริงตัวยารองไม่มีคอลัมน์ค่าตั้งต้น มีคอลัมน์ "จำเป็น" แทน · การ์ดไม่อธิบาย "จำเป็น" และสวิตช์ "แสดงผล" ต่อแถว (SBH-2503)
1. **Expected behavior — ปิด Compoundable ของยาที่อยู่ในสูตรแล้ว**: การ์ดไม่ระบุว่าสูตรเดิมจะเป็นอย่างไร
1. **Permission / Role**: Q&A ระบุว่ารอบนี้ยังไม่ enforce สิทธิ์สร้าง / แก้สูตร → ไม่มี TC
1. **Edge cases — Additive สูงสุด ~5 รายการ**: Q&A ระบุว่าไม่ใช่ hard limit → ไม่มี TC
1. **นอก scope การ์ดนี้ — BR 6 / BR 7 (ผลที่หน้า Order)**: ครอบแล้วใน SBH-2245 TC-002 / 011 / 013 / 020 / 023

---

## EXE - CT - 2.9.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#3 Cashier, Pharmacy, Queue
Labels: VERSION 2.9.0, 🍄 Improvement, For OPD Biz Sim - SBH, SBH - UAT D4 Pharmacy, QA Module : Pharmacy, QA Sub-module / Feature : Medication Master, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.9.0
- Module: Pharmacy / ทะเบียนยา + สูตรยาผสม
- Requirement ที่อ้างอิง: SBH-2246 — [Pharmacy] Compound medicine Improvement: Compound set up (สูตรยาผสม)
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ตั้งค่า Compoundable Yes / No และ Vehicle ที่ทะเบียนยา (AC 1)
- สร้างสูตรยาผสม Drug + Additive + Vehicle · Allowed Products + Default Product (AC 2–4)
- ปริมาณคงที่ของ Vehicle · ไม่มีช่องปริมาณของ Drug / Additive (AC 5)
- เปิด / ปิดใช้งานสูตร · หลายสูตรใช้ยาหลักเดียวกัน (AC 6–7)
- Validation ตอนบันทึก + การกรองยาในช่องเลือกยา + แก้ไขสูตร (Sub-Issue)

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- ไม่รวม ผลที่หน้า Order (SBH-2245) และห้องผสมยา (SBH-2247)
```

---

## TS-SBH-2246-HPY - ตั้งค่ายาผสมที่ทะเบียนยาและสร้างสูตรยาผสมได้ครบตามเงื่อนไข

Status: Ready for Testing · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2246-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Pharmacy / ทะเบียนยา + สูตรยาผสม
- Requirement ที่อ้างอิง: SBH-2246 — [Pharmacy] Compound medicine Improvement: Compound set up (สูตรยาผสม)

วัตถุประสงค์
- ยืนยันว่าเภสัช / ผู้ดูแลระบบตั้งค่ายาให้ใช้เป็นยาผสม / สารน้ำได้ และสร้าง แก้ไข เปิด-ปิดใช้งานสูตรยาผสม (Drug + Additive + Vehicle) ได้ตามการ์ด

ขอบเขต Requirement
- AC 1–7
- Requirement / Business Solution · BR 1–5
- Sub-Issue SBH-2383 · SBH-2427 · SBH-2429 · SBH-2474 + คู่มือ Por 1 (แก้ไขสูตร)

ความเสี่ยง
- ตั้งค่า Compound / Vehicle ไม่ถูกบันทึก ทำให้สั่งยาผสมที่หน้า Order ไม่ได้
- ค่าตั้งต้น (Default) ผิดหรือมีมากกว่า 1 ตัว ทำให้ Prefill ตอนสั่งยาผิด
- ปริมาณสารน้ำในสูตรไม่ถูกบันทึก ทำให้เตรียมยาผสมผิดปริมาตร

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-2246-001 - ตั้งค่ายาให้ใช้เป็นยาผสมได้ (Compoundable = Yes) ที่ทะเบียนยา

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา
2. ค้นยา ฉ. (ยังไม่ได้ตั้ง Compound) > แก้ไข > เมนู Drug
3. เปิด "สามารถใช้เป็นยาผสม (Compound)" > บันทึก
4. เปิดทะเบียนยา ฉ. อีกครั้ง

## Expected Result

* บันทึกสำเร็จ
* เปิดยา ฉ. อีกครั้ง ค่า Compound ยังเปิดอยู่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

---

### TC-SBH-2246-002 - ตั้งค่ายาให้ใช้เป็นยาผสมไม่ได้ (Compoundable = No) ที่ทะเบียนยา

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา
2. ค้นยา ฉ. (ตั้ง Compound ไว้จาก TC-001) > แก้ไข > เมนู Drug
3. ปิด "สามารถใช้เป็นยาผสม (Compound)" > บันทึก
4. เปิดทะเบียนยา ฉ. อีกครั้ง

## Expected Result

* บันทึกสำเร็จ
* เปิดยา ฉ. อีกครั้ง ค่า Compound ปิดอยู่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · ยา ฉ. กลับเป็นค่าเดิม (No) หลังจบ TC นี้
```

---

### TC-SBH-2246-003 - ตั้งค่าสารน้ำเป็น Vehicle ที่ทะเบียนยา

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา
2. ค้นสารน้ำ ข. > แก้ไข > เมนู Drug
3. ดูกลุ่ม Checkbox (High alert / Antibiotic / …)
4. ติ๊ก Vehicle > บันทึก
5. เปิดทะเบียนยา ข. อีกครั้ง

## Expected Result

* มี Checkbox "Vehicle" ในกลุ่มเดียวกับ Checkbox เดิม
* บันทึกสำเร็จ · เปิดอีกครั้ง Vehicle ยังติ๊กอยู่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ด A. Product Condition 2.1 · SBH-2383
```

---

### TC-SBH-2246-004 - สร้างสูตรยาผสมที่มียาหลักและสารน้ำครบแล้วบันทึกได้

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-004`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: เพิ่มยา ก.
4. สารน้ำสำหรับผสมยา: เพิ่มสารน้ำ ข. + ปริมาณผสม 100 mL
5. เปิดใช้งาน = เปิด > บันทึก
6. ดูรายการสูตรยาผสม

## Expected Result

* บันทึกสำเร็จ ได้รหัสสูตร FML อัตโนมัติ
* รายการสูตรแสดงสูตรใหม่ สถานะเปิดใช้งาน · ส่วนประกอบตรงที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · AC 3 · BR 1 · BR 2 · สูตรนี้ใช้ต่อใน TC-013 / 014 / 018 / 025
```

---

### TC-SBH-2246-005 - กำหนดยาที่อนุญาต (Allowed Products) หลายรายการใน Drug Component

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-005`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: เพิ่มยา ก. แล้วเพิ่มยา ก2 อีก 1 ตัว
4. สารน้ำสำหรับผสมยา: เพิ่มสารน้ำ ข. + ปริมาณผสม > บันทึก
5. เปิดสูตรอีกครั้ง

## Expected Result

* ส่วนตัวยาหลักแสดงยา ก. และ ก2 ครบ 2 แถว
* บันทึกแล้วเปิดอีกครั้ง ยังมี 2 แถว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

---

### TC-SBH-2246-006 - กำหนดสารน้ำที่อนุญาต (Allowed Products) หลายรายการใน Vehicle Component

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-006`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: เพิ่มยา ก.
4. สารน้ำสำหรับผสมยา: เพิ่มสารน้ำ ข. แล้วเพิ่มสารน้ำ ข2 อีก 1 ตัว (กรอกปริมาณผสม) > บันทึก
5. เปิดสูตรอีกครั้ง

## Expected Result

* ส่วนสารน้ำสำหรับผสมยาแสดงสารน้ำ ข. และ ข2 ครบ 2 แถว
* บันทึกแล้วเปิดอีกครั้ง ยังมี 2 แถว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

---

### TC-SBH-2246-007 - ตั้งยาตัวแรกที่เพิ่มเป็นค่าตั้งต้น (Default Product) อัตโนมัติ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-007`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา
3. ตัวยาหลัก: เพิ่มยา ก.
4. สารน้ำสำหรับผสมยา: เพิ่มสารน้ำ ข.
5. ดูคอลัมน์ ค่าตั้งต้น ของทั้ง 2 ส่วน

## Expected Result

* ยา ก. ถูกติ๊กเป็นค่าตั้งต้นของตัวยาหลักเอง
* สารน้ำ ข. ถูกติ๊กเป็นค่าตั้งต้นของสารน้ำเอง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · SBH-2429
```

---

### TC-SBH-2246-008 - เปลี่ยนค่าตั้งต้น (Default Product) แล้วมีค่าตั้งต้นเพียง 1 รายการ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-008`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. เปิดสูตรจาก TC-005 (ตัวยาหลักมียา ก. + ก2 · ค่าตั้งต้น = ก.) > แก้ไข
3. ตัวยาหลัก: ติ๊กค่าตั้งต้นที่ยา ก2 > บันทึก
4. เปิดสูตรอีกครั้ง

## Expected Result

* ค่าตั้งต้นย้ายไปยา ก2 · ยา ก. ไม่เป็นค่าตั้งต้นแล้ว (เหลือ 1 รายการ)
* บันทึกแล้วเปิดอีกครั้ง ค่าตั้งต้น = ยา ก2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · BR 3 · SBH-2474
```

---

### TC-SBH-2246-009 - เพิ่มยารอง (Additive) หลายรายการในสูตรยาผสม

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-009`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: ยา ก. > สารน้ำสำหรับผสมยา: สารน้ำ ข. + ปริมาณผสม
4. ตัวยารอง: เพิ่มยา ค. แล้วเพิ่มยา ค2 อีก 1 ตัว > บันทึก
5. เปิดสูตรอีกครั้ง

## Expected Result

* เพิ่มยารองได้ 2 รายการ
* บันทึกสำเร็จ · เปิดอีกครั้ง ยารองยังมีครบ 2 รายการ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Requirement / Business Solution · BR 2
```

---

### TC-SBH-2246-010 - กำหนดปริมาณคงที่ (Quantity) ของสารน้ำในสูตรยาผสม

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-010`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: ยา ก.
4. สารน้ำสำหรับผสมยา: สารน้ำ ข. กรอกปริมาณผสม 100 mL > บันทึก
5. เปิดสูตรอีกครั้ง

## Expected Result

* แถวสารน้ำมีช่องปริมาณผสมพร้อมหน่วย mL
* บันทึกแล้วเปิดอีกครั้ง ปริมาณผสม = 100 mL

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 · BR 5
```

---

### TC-SBH-2246-011 - ตรวจสอบยาหลัก (Drug Component) ไม่มีช่องกรอกปริมาณในหน้าตั้งสูตร

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-011`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > ตัวยาหลัก: เพิ่มยา ก.
3. ดูคอลัมน์ของแถวยา ก.

## Expected Result

* แถวยาในส่วนตัวยาหลักไม่มีช่องกรอกปริมาณ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 · BR 4
```

---

### TC-SBH-2246-012 - ตรวจสอบยารอง (Additive Component) ไม่มีช่องกรอกปริมาณในหน้าตั้งสูตร

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-012`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > ตัวยารอง: เพิ่มยา ค.
3. ดูคอลัมน์ของแถวยา ค.

## Expected Result

* แถวยาในส่วนตัวยารองไม่มีช่องกรอกปริมาณ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 · BR 4
```

---

### TC-SBH-2246-013 - ปิดใช้งานสูตรยาผสม

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-013`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. เปิดสูตรจาก TC-004 > ปิดสวิตช์ เปิดใช้งาน > บันทึก
3. รายการสูตร กรองสถานะ ปิดใช้งาน

## Expected Result

* บันทึกสำเร็จ
* สูตรแสดงในรายการที่กรองปิดใช้งาน · ไม่ถูกลบ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 · BR 6 (ผลที่หน้า Order ดู SBH-2245 TC-013)
```

---

### TC-SBH-2246-014 - เปิดใช้งานสูตรยาผสมที่ปิดไว้กลับมา

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-014`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กรองสถานะ ปิดใช้งาน > เปิดสูตรจาก TC-013
3. เปิดสวิตช์ เปิดใช้งาน > บันทึก
4. รายการสูตร กรองสถานะ เปิดใช้งาน

## Expected Result

* บันทึกสำเร็จ
* สูตรกลับมาแสดงในรายการที่กรองเปิดใช้งาน · ส่วนประกอบเดิมครบ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6
```

---

### TC-SBH-2246-015 - สร้างสูตรยาผสม 2 สูตรที่ใช้ยาหลักตัวเดียวกัน

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-015`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. สูตร 1 = สูตรจาก TC-004 (ยา ก. + สารน้ำ ข. 100 mL)
3. สร้างสูตร 2 ชื่อไม่ซ้ำสูตร 1: ตัวยาหลัก ยา ก. + สารน้ำ ข2 100 mL > บันทึก
4. ดูรายการสูตรยาผสม

## Expected Result

* บันทึกสูตร 2 ได้ ได้รหัส FML คนละรหัสกับสูตร 1
* รายการแสดงทั้ง 2 สูตร โดยทั้งคู่มียา ก. เป็นยาหลัก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 · Q&A ข้อ 1
```

---

### TC-SBH-2246-016 - ค้นหายาด้วยชื่อสามัญภาษาอังกฤษในช่องเลือกยาของสูตร

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-016`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > ตัวยาหลัก: ช่อง เพิ่มยาหลัก
3. พิมพ์ชื่อสามัญภาษาอังกฤษของยา ก. (ไม่ใช่ชื่อการค้า / รหัส)

## Expected Result

* ผลค้นหาแสดงยา ก. ให้เลือกได้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-2427
```

---

### TC-SBH-2246-017 - ค้นหายาด้วยชื่อสามัญภาษาไทยในช่องเลือกยาของสูตร

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-017`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > ตัวยาหลัก: ช่อง เพิ่มยาหลัก
3. พิมพ์ชื่อสามัญภาษาไทยของยา ก.

## Expected Result

* ผลค้นหาแสดงยา ก. ให้เลือกได้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-2427
```

---

### TC-SBH-2246-018 - แก้ไขสูตรยาผสมแล้วรหัสสูตร FML คงเดิม

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-018`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. จดรหัส FML ของสูตรจาก TC-004 > เปิดแก้ไข
3. แก้ ชื่อที่แสดงบนฉลาก > บันทึก
4. ดูรายการสูตรยาผสม

## Expected Result

* บันทึกสำเร็จ
* สูตรแสดงชื่อที่แสดงบนฉลากใหม่ · รหัส FML เท่าเดิม ไม่เกิดสูตรใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: คู่มือ Por 1 บทที่ 9
```

---

## TS-SBH-2246-UHP - ป้องกันการบันทึกสูตรยาผสมที่ไม่ครบหรือไม่ถูกต้อง

Status: Ready for Testing · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2246-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Pharmacy / ทะเบียนยา + สูตรยาผสม
- Requirement ที่อ้างอิง: SBH-2246 — [Pharmacy] Compound medicine Improvement: Compound set up (สูตรยาผสม)

วัตถุประสงค์
- ยืนยันว่าระบบไม่ให้บันทึกสูตรที่ขาดข้อมูลบังคับ และไม่ให้เลือกยาที่ไม่ได้ตั้งค่าให้ใช้ในสูตร

ขอบเขต Requirement
- AC 3 · BR 1 · BR 2 · BR 5
- Sub-Issue SBH-2375 · SBH-2378 · SBH-2428 · SBH-2505 + คู่มือ Por 1 (สารน้ำ)

ความเสี่ยง
- สูตรที่ไม่มียาหลัก / สารน้ำถูกบันทึกแล้วไปโผล่ที่หน้า Order
- ยาที่ไม่ใช่ยาผสม / ไม่ใช่สารน้ำถูกใส่ในสูตร
- ปริมาณสารน้ำว่าง / 0 / ติดลบถูกบันทึก ทำให้ Prefill ตอนสั่งยาผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-2246-019 - บันทึกสูตรยาผสมไม่ได้เมื่อไม่ระบุชื่อสูตร (Formula Name)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-019`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > เว้นชื่อสูตรว่าง > กรอกชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: ยา ก. > สารน้ำสำหรับผสมยา: สารน้ำ ข. + ปริมาณผสม
4. กด บันทึก

## Expected Result

* บันทึกไม่ได้
* ช่องชื่อสูตรขึ้นกรอบแดง และหน้าเลื่อนไปที่ช่องนั้น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · SBH-2505
```

---

### TC-SBH-2246-020 - บันทึกสูตรยาผสมไม่ได้เมื่อไม่มียาหลัก (Drug)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-020`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ไม่เพิ่มตัวยาหลัก · สารน้ำสำหรับผสมยา: สารน้ำ ข. + ปริมาณผสม
4. กด บันทึก

## Expected Result

* บันทึกไม่ได้
* ระบบแจ้งว่าข้อมูลไม่ครบที่ส่วนตัวยาหลัก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · BR 2 · SBH-2505
```

---

### TC-SBH-2246-021 - บันทึกสูตรยาผสมไม่ได้เมื่อไม่มีสารน้ำ (Vehicle)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-021`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: ยา ก. · ไม่เพิ่มสารน้ำ
4. กด บันทึก

## Expected Result

* บันทึกไม่ได้
* ระบบแจ้งว่าข้อมูลไม่ครบที่ส่วนสารน้ำสำหรับผสมยา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · BR 2 · SBH-2505
```

---

### TC-SBH-2246-022 - ไม่แสดงยาที่ไม่ได้ตั้งเป็นยาผสม (Compoundable = No) ในช่องเลือกยาหลัก

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-022`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > ตัวยาหลัก: ช่อง เพิ่มยาหลัก
3. ค้นชื่อยา ง. (Compoundable = No)

## Expected Result

* ผลค้นหาไม่แสดงยา ง. ให้เลือก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 1 · SBH-2375 · SBH-2428
```

---

### TC-SBH-2246-023 - ไม่แสดงสารน้ำที่ไม่ได้ตั้งเป็น Vehicle ในช่องเลือกสารน้ำ

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-023`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > สารน้ำสำหรับผสมยา: ช่อง เพิ่มสารน้ำสำหรับผสมยา
3. ค้นชื่อสารน้ำ จ. (Compound = Yes แต่ไม่ได้ติ๊ก Vehicle)

## Expected Result

* ผลค้นหาไม่แสดงสารน้ำ จ. ให้เลือก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: คู่มือ Por 1 บทที่ 7.1 · SBH-2428
```

---

### TC-SBH-2246-024 - เลือกยาตัวเดียวกันเป็นทั้งยาหลัก (Drug) และยารอง (Additive) ไม่ได้

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-024`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > ตัวยาหลัก: เพิ่มยา ก.
3. ตัวยารอง: ค้นและเลือกยา ก.

## Expected Result

* แสดงข้อความแจ้งเตือน
* ยา ก. ไม่ถูกเพิ่มเป็นยารอง · ตัวยาหลักยังเป็นยา ก. เหมือนเดิม

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-2505
```

---

### TC-SBH-2246-025 - กดบันทึกไม่ได้ในหน้าแก้ไขสูตรที่ยังไม่มีการเปลี่ยนแปลง

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-025`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. เปิดแก้ไขสูตรจาก TC-004 โดยไม่แก้อะไร
3. ดูปุ่ม บันทึก
4. แก้ชื่อที่แสดงบนฉลาก 1 ตัวอักษร แล้วดูปุ่ม บันทึก

## Expected Result

* ก่อนแก้ ปุ่มบันทึกกดไม่ได้
* หลังแก้ ปุ่มบันทึกกดได้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-2505
```

---

### TC-SBH-2246-026 - บันทึกสูตรยาผสมไม่ได้เมื่อไม่ระบุปริมาณผสมของสารน้ำ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-026`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: ยา ก.
4. สารน้ำสำหรับผสมยา: เพิ่มสารน้ำ ข. · เว้นช่องปริมาณผสมว่าง
5. กด บันทึก

## Expected Result

* บันทึกไม่ได้
* ช่องปริมาณผสมแจ้งให้ระบุปริมาณ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 5 · SBH-2378 (required) · เทคนิค: EP — กลุ่มค่าว่าง (ผู้ใช้สั่งเพิ่ม)
```

---

### TC-SBH-2246-027 - บันทึกสูตรยาผสมไม่ได้เมื่อปริมาณผสมของสารน้ำเป็น 0

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-027`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: ยา ก.
4. สารน้ำสำหรับผสมยา: เพิ่มสารน้ำ ข. · กรอกปริมาณผสม 0
5. กด บันทึก

## Expected Result

* บันทึกไม่ได้
* ช่องปริมาณผสมแจ้งว่าปริมาณต้องมากกว่า 0

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 5 · SBH-2378 (positive) · เทคนิค: BVA — ขอบล่าง 0 (ผู้ใช้สั่งเพิ่ม)
```

---

### TC-SBH-2246-028 - บันทึกสูตรยาผสมไม่ได้เมื่อปริมาณผสมของสารน้ำติดลบ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Pharmacy, QA Sub-module / Feature : Medication Master + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2246-028`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย Super_User > แอปห้องยา (เลือกห้องยา) > เมนู สูตรยาผสม
2. กด สร้างสูตรยา > กรอก ชื่อสูตร + ชื่อที่แสดงบนฉลาก + เลือกหน่วยจ่าย
3. ตัวยาหลัก: ยา ก.
4. สารน้ำสำหรับผสมยา: เพิ่มสารน้ำ ข. · กรอกปริมาณผสม -100
5. กด บันทึก

## Expected Result

* พิมพ์ค่าติดลบไม่ได้ หรือกดบันทึกแล้วบันทึกไม่ได้
* ไม่มีสูตรที่ปริมาณผสมติดลบถูกบันทึก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 5 · SBH-2378 (positive) · เทคนิค: EP — กลุ่มค่าติดลบ (ผู้ใช้สั่งเพิ่ม)
```

---
