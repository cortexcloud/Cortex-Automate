# Draft Test Structure — SBH-2245

> สถานะ: **สร้างใน Linear แล้ว (2026-12-15)** — EXE SBH-4879 → HPY SBH-4880 · EDG SBH-4881 · UHP SBH-4882 → TC-001–023 = SBH-4883–4905 (เรียงตามเลข TC · ห้ามสร้างซ้ำ)
> - connector เป็น Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · Assignee Suchat
> - ผู้ใช้ยืนยัน: TC-018 / 019 ยึด Decision 2026-10-07 (แก้ยา / Quantity / Unit → เคลียร์ Formula เป็น Custom) · TC-008 ตรวจแค่เพิ่ม Additive ได้
> - Env: Dev-X / SBH Prod · `QA Module : OPD` + `QA Sub-module / Feature : CPOE`
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า
> - body ของ TC ใช้รูปแบบ SBH-1972 (TC ID / Case Type / Test Type → Test Step → Expected Result → Test Result แยก env)

Requirement: SBH-2245 — [CPOE] [Order] Compound medicine Improvement: Order Compound from Order note
URL: https://linear.app/cortexcloud/issue/SBH-2245
Project: UAT#3 Cashier, Pharmacy, Queue · Team: SBH Project · Priority: Urgent · State: Testing
Labels: 🍄 Improvement, For OPD Biz Sim - SBH, SBH UAT D3 - CPOE, VERSION 2.10.0 · Assignee: Suchat Chancherngsilapakul · ผูก Cycle อยู่ → Run Type = CT
Sub-Issue: งาน Dev (SBH-2458 API · SBH-2459 Composer · บั๊ก SBH-2943 / 2945 / 3898 / 3904 ทั้งหมด Done) · ไม่มี EXE เดิม
การ์ดที่เกี่ยว: SBH-2246 (Formula Setup — ข้อมูลตั้งต้น) · SBH-2393 (Render ชื่อ Custom Formula — นอก scope) · SBH-2247 (ห้องผสมยา — นอก scope)

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ค้นหายาที่หน้า Order ได้จากช่องค้นหาเดียว โดยไม่มีช่อง Search Compound แยก | ค้นหา Product ยาได้ตามปกติ · หน้า Order ไม่มีช่อง Search Compound แยก |
| 002 | HPY | แสดงตัวเลือก Compound เมื่อเลือกยาที่ Compoundable = Yes และมี Active Formula | แสดงสวิตช์ Compound ในฟอร์มยา |
| 003 | HPY | แสดงรายการ Active Formula ทั้งหมดให้เลือก เมื่อยามี Active Formula มากกว่า 1 สูตร | แสดงรายการ Active Formula ครบทุกสูตรให้เลือกก่อน Prefill |
| 004 | HPY | Prefill Component และ Quantity ตาม Default ของ Formula ที่เลือก | Drug / Additive / Vehicle และ Quantity ตรงกับ Default ใน Formula Setup |
| 005 | HPY | คงยาที่ค้นหาไว้เป็น Drug Component หลัก เมื่อเลือก Formula จากยา (Product-first) | Drug Component หลักเป็นยาที่ผู้ใช้เลือก ไม่ถูกแทนด้วย Default Product |
| 006 | HPY | Prefill Default Product ของทุก Component เมื่อค้นหาและเลือก Compound Formula โดยตรง (Compound-first) | ค้นหาชื่อ Formula ในช่องเดียวกันได้ · ทุก Component เป็น Default Product ตาม Formula |
| 007 | HPY | กรอก Instruction และ Dose ที่ระดับ Order โดยไม่ถูกดึงค่ามาจาก Formula | ช่อง Instruction / Dose ไม่ถูกเติมจาก Formula · กรอกเองได้ตามปกติ |
| 008 | HPY | เพิ่ม Additive Component ในยาผสมแบบ Formula | เพิ่ม Additive ได้ แสดงพร้อม Quantity |
| 009 | HPY | ลบ Additive Component ในยาผสมแบบ Formula | ลบ Additive ได้ · Drug หลักและ Vehicle ยังอยู่ |
| 010 | HPY | เพิ่มยาผสมแบบ Formula ลงตะกร้า | ตะกร้ามีรายการยาผสม 1 รายการ แสดงชื่อ Formula และส่วนประกอบครบ |
| 011 | EDG | แสดงตัวเลือก Compound เมื่อเลือกยาที่ Compoundable = Yes แต่ไม่มี Formula | แสดงสวิตช์ Compound ในฟอร์มยา |
| 012 | EDG | เลือก Custom Formula ให้อัตโนมัติ เมื่อยาไม่มี Active Formula | เป็น Custom Formula · ไม่มีชื่อสูตร · มีแค่ Drug Component หลัก 1 ตัว |
| 013 | EDG | เลือก Custom Formula ให้อัตโนมัติ เมื่อยามีแต่ Formula ที่ Inactive | ไม่แสดง Formula ที่ Inactive · ระบบเลือก Custom Formula ให้ |
| 014 | EDG | เพิ่ม Vehicle เองในยาผสมแบบ Custom Formula | เพิ่ม Vehicle และกรอก Quantity ได้ |
| 015 | EDG | เพิ่ม Additive เองในยาผสมแบบ Custom Formula | เพิ่ม Additive และกรอก Quantity ได้ |
| 016 | EDG | ลบ Additive ในยาผสมแบบ Custom Formula | ลบ Additive ได้ · Drug หลักยังอยู่ |
| 017 | EDG | เคลียร์ชื่อ Formula เมื่อเปลี่ยนยาของ Component เป็นยานอก Registered Products | ชื่อ Formula ถูกเคลียร์ · Order เป็น Custom Formula |
| 018 | EDG | แก้ Quantity ของ Vehicle ให้ต่างจาก Default ของ Formula | แก้ Quantity ได้ · ชื่อ Formula ถูกเคลียร์เป็น Custom (ตาม Decision 7 ต.ค. — ผู้ใช้ยืนยันแล้ว) |
| 019 | EDG | เปลี่ยนยาของ Component เป็นยาใน Registered Products ของ Formula | เปลี่ยนได้ · ชื่อ Formula ถูกเคลียร์เป็น Custom (ตาม Decision 7 ต.ค. — ผู้ใช้ยืนยันแล้ว) |
| 020 | UHP | ไม่แสดงตัวเลือก Compound เมื่อเลือกยาที่ Compoundable = No | ไม่มีสวิตช์ Compound ในฟอร์มยา |
| 021 | UHP | ลบ Drug Component หลักออกจากยาผสมไม่ได้ | ไม่มีปุ่มลบ / กดลบไม่ได้ · Drug หลักยังอยู่ |
| 022 | UHP | ลบ Vehicle Component ออกจากยาผสมไม่ได้ | ไม่มีปุ่มลบ / กดลบไม่ได้ · Vehicle ยังอยู่ |
| 023 | UHP | ไม่แสดง Formula ที่ยาที่เลือกไม่อยู่ใน Registered Products ของ Drug Component | รายการ Formula มีเฉพาะสูตรที่ยานั้นลงทะเบียนเป็น Drug Component |

ข้อมูลตั้งต้น (ตั้งใน Formula Setup ตาม SBH-2246 · ใช้ชุดเดียวกันทุก TC)
- ยา A: Compoundable = Yes · มี Active Formula ≥ 2 สูตร (เช่น `Ceftriaxone + NSS 200 mL` ตามตัวอย่างการ์ด) · แต่ละ Component มี Registered Products ≥ 2 ตัว
- ยา A2: อยู่ใน Registered Products ของ Drug Component ของ Formula X แต่ไม่ใช่ Default Product (ใช้ TC-005)
- Formula Z: Active แต่ยา A ไม่อยู่ใน Registered Products ของ Drug Component (ใช้ TC-023)
- ยา B: Compoundable = Yes · ไม่มี Formula
- ยา C: Compoundable = Yes · มีแต่ Formula ที่ Inactive
- ยา D: Compoundable = No
- สารน้ำ / ยา E: ไม่อยู่ใน Registered Products ของ Formula X (ใช้ TC-017)
- ผู้ป่วยทดสอบมี Visit OPD เปิดอยู่ · Login ด้วย user แพทย์ > EMR > CPOE > Order

| AC / Req | Expected Results | TC |
|---|---|---|
| AC1 | ค้นหา Product ได้ตามปกติ ไม่มีช่อง Search Compound แยก | 001 |
| AC2 | Compoundable = Yes แสดง Compound เสมอ | 002, 011 |
| AC3 | Compoundable = No ไม่แสดง Compound | 020 |
| AC4 | เลือก Formula → Prefill Component + Quantity ตาม Default | 004 |
| AC5 | ไม่มี Active Formula → Custom Formula อัตโนมัติ มี Drug หลักตัวเดียว | 012, 013, 014 |
| AC6 | แก้ Quantity ได้ (ชื่อ Formula — ขัดกับ Decision) | 018 |
| AC7 | เปลี่ยน Product นอก Registered Products → เคลียร์ชื่อ เป็น Custom | 017 |
| AC8 | เพิ่ม / ลบ Additive ได้ทั้ง Formula และ Custom | 008, 009, 015, 016 |
| AC9 | ลบ Drug หลัก / Vehicle ไม่ได้ | 021, 022 |
| AC10 | Instruction / Dose กรอกที่ Order-level ไม่ดึงจาก Formula | 007 |
| AC11 | Active Formula > 1 สูตร แสดงให้เลือกก่อน Prefill | 003 |
| Req: Product-first | แสดงเฉพาะ Formula ที่ยานั้นอยู่ใน Registered Products · คงยาที่เลือก | 005, 023 |
| Req: Compound-first | ค้นหา Formula ในช่องเดียวกัน · Prefill Default Product | 006 |
| BR4 / Decision | เปลี่ยนยาใน Registered Products | 019 |
| Concept diagram | Add to Basket | 010 |

## Requirement gap (ไม่สร้างเป็น TC)

1. **Expected behavior — ขัดกันในการ์ด**: AC6 + BR3 + BR4 บอก "แก้ Quantity / เปลี่ยนยาใน Registered Products → ชื่อ Formula คงเดิม"
   แต่หัวข้อ **Decision — 2026-10-07** ท้ายการ์ดบอก "แก้ Product, Quantity หรือ Unit ของ Component ใดก็ตาม → เคลียร์ Formula เป็น Custom" และระบุว่า supersede ข้อเดิม
   → ร่างนี้เขียน Expected ของ TC-018 / 019 ตาม Decision (ใหม่กว่า) · TC-008 (เพิ่ม Additive) ก็ขึ้นกับข้อนี้ — **ต้องยืนยันก่อนสร้าง**
2. Expected behavior: ชื่อที่แสดงแทนชื่อ Formula เมื่อเป็น Custom (Render จาก Quantity) อยู่การ์ด SBH-2393 — TC ชุดนี้ตรวจแค่ "ชื่อ Formula ถูกเคลียร์ / เป็น Custom" ไม่ตรวจรูปแบบชื่อ
3. Expected behavior: หลังเพิ่มลงตะกร้าแล้ว "ส่งคำสั่ง" ยาผสมไปห้องยาเป็นอย่างไร — การ์ดจบที่ Add to Basket (ห้องยาอยู่ SBH-2247)
4. Validation: กด Add to Basket ยาผสม Custom ที่มีแค่ Drug หลัก (ยังไม่เพิ่ม Vehicle) ได้หรือไม่ — BR6 บอก Vehicle เป็น required แต่ AC5 บอกเริ่มต้นมี Drug หลักตัวเดียว ไม่ได้บอกว่าต้องเพิ่ม Vehicle ก่อนบันทึก
5. Validation: Quantity ของ Component กรอก 0 / ค่าว่าง / ค่าติดลบ — การ์ดไม่ระบุ
6. Environment: SBH Prod ยังไม่มียาที่ Compoundable = Yes (0 / 4,045 ตอนสำรวจ 2 ธ.ค.) และยังไม่รู้ว่ามี Formula Setup หรือไม่ → ทดสอบ Prod ได้เมื่อมีคนตั้งข้อมูลตั้งต้นให้

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#3 Cashier, Pharmacy, Queue
Labels: 🍄 Improvement, For OPD Biz Sim - SBH, SBH UAT D3 - CPOE, VERSION 2.10.0, QA Module : OPD, QA Sub-module / Feature : CPOE, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: CPOE / Order
- Requirement ที่อ้างอิง: SBH-2245 — [CPOE] [Order] Compound medicine Improvement: Order Compound from Order note
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ค้นหายาและ Compound Formula จากช่องค้นหาเดียว (AC1 · Product-first / Compound-first)
- การแสดงตัวเลือก Compound ตามค่า Compoundable (AC2–AC3)
- เลือก Formula แล้ว Prefill Component / Quantity (AC4 · AC11) · Instruction / Dose อยู่ระดับ Order (AC10)
- Custom Formula อัตโนมัติเมื่อไม่มี Active Formula (AC5)
- แก้ Quantity / เปลี่ยนยา / เพิ่ม-ลบ Additive / ลบ Drug หลัก-Vehicle ไม่ได้ (AC6–AC9)

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- ไม่รวม การ Render ชื่อ Custom Formula (SBH-2393) และห้องผสมยา (SBH-2247)
```

---

## TS-SBH-2245-HPY - สั่งยาผสมจากหน้า Order ด้วย Formula ที่ตั้งไว้

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2245-HPY
- Case Type: Happy
- Suffix: HPY
- Module: CPOE / Order
- Requirement ที่อ้างอิง: SBH-2245 — [CPOE] [Order] Compound medicine Improvement: Order Compound from Order note

วัตถุประสงค์
- ยืนยันว่าแพทย์สั่งยาผสมจาก Formula ที่ตั้งไว้ได้ ทั้งเริ่มจากยา (Product-first) และเริ่มจากสูตร (Compound-first) แล้วเพิ่มลงตะกร้าได้

ขอบเขต Requirement
- AC1 · AC2 · AC4 · AC8 · AC10 · AC11
- Requirement / Business Solution: Product-first / Compound-first ใช้ Search Box เดียว

ความเสี่ยง
- Prefill ผิดสูตร / ผิดปริมาณ ทำให้สั่งยาผสมผิดขนาด
- Product-first ถูกแทนด้วย Default Product ทำให้ยาที่แพทย์เลือกหายไป

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-2245-001 - ค้นหายาที่หน้า Order ได้จากช่องค้นหาเดียว โดยไม่มีช่อง Search Compound แยก

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > เปิด EMR ผู้ป่วยที่มี Visit OPD > CPOE > Order
2. ดูช่องค้นหาที่หน้า Order
3. พิมพ์ชื่อยา A ในช่องค้นหา

## Expected Result

* หน้า Order มีช่องค้นหาช่องเดียว ไม่มีช่อง Search Compound แยก
* ผลค้นหาแสดงยา A ให้เลือกได้ตามปกติ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

---

### TC-SBH-2245-002 - แสดงตัวเลือก Compound เมื่อเลือกยาที่ Compoundable = Yes และมี Active Formula

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-002`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ยา A Compoundable = Yes และมี Active Formula
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A
4. ดูฟอร์มยา

## Expected Result

ฟอร์มยาแสดงสวิตช์ "Compound" ให้เลือก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 (กรณีมี Active Formula)
```

---

### TC-SBH-2245-003 - แสดงรายการ Active Formula ทั้งหมดให้เลือก เมื่อยามี Active Formula มากกว่า 1 สูตร

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ยา A มี Active Formula ≥ 2 สูตร (จดชื่อสูตรจาก Formula Setup)
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound
4. ดูรายการ Formula

## Expected Result

* แสดงรายการ Active Formula ของยา A ครบทุกสูตรตาม Formula Setup
* ระบบยังไม่ Prefill Component จนกว่าจะเลือก Formula

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 11
```

---

### TC-SBH-2245-004 - Prefill Component และ Quantity ตาม Default ของ Formula ที่เลือก

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-004`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: Formula X ของยา A มี Default Component (Drug / Additive / Vehicle) และ Quantity ใน Formula Setup
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound
4. เลือก Formula X
5. เทียบ Component และ Quantity กับ Formula Setup

## Expected Result

* Component ทุกตัว (Drug / Additive / Vehicle) ตรงกับ Default ของ Formula X
* Quantity และ Unit ของแต่ละ Component ตรงกับ Default ของ Formula X
* แสดงชื่อ Formula X

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · BR 2
```

---

### TC-SBH-2245-005 - คงยาที่ค้นหาไว้เป็น Drug Component หลัก เมื่อเลือก Formula จากยา (Product-first)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-005`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ยา A2 อยู่ใน Registered Products ของ Drug Component ของ Formula X แต่ไม่ใช่ Default Product
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A2 > เปิดสวิตช์ Compound
4. เลือก Formula X
5. ดู Drug Component หลัก

## Expected Result

* Drug Component หลักเป็นยา A2 ที่ผู้ใช้เลือก (ไม่ถูกแทนด้วย Default Product ของ Formula)
* Component อื่นเป็น Default ตาม Formula X

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Requirement / Business Solution — Product-first
```

---

### TC-SBH-2245-006 - Prefill Default Product ของทุก Component เมื่อค้นหาและเลือก Compound Formula โดยตรง (Compound-first)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-006`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. พิมพ์ชื่อ Formula X ในช่องค้นหาเดียวกับที่ค้นยา
3. เลือก Formula X จากผลค้นหา
4. เทียบ Component กับ Default Product ใน Formula Setup

## Expected Result

* ผลค้นหาในช่องเดียวกันแสดง Formula X ให้เลือก
* Drug / Additive / Vehicle เป็น Default Product ตาม Formula X ทุกตัว

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Requirement / Business Solution — Compound-first
```

---

### TC-SBH-2245-007 - กรอก Instruction และ Dose ที่ระดับ Order โดยไม่ถูกดึงค่ามาจาก Formula

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-007`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
3. ดูช่อง Instruction / Syntax และ Dose
4. กรอก Instruction (เช่น IV 2g OD) และ Dose

## Expected Result

* ช่อง Instruction / Dose ไม่ถูกเติมค่าจาก Formula X
* กรอก Instruction และ Dose ที่ระดับ Order ได้ตามปกติ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 10
```

---

### TC-SBH-2245-008 - เพิ่ม Additive Component ในยาผสมแบบ Formula

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-008`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
3. กดเพิ่ม Additive > เลือกยา > กรอก Quantity

## Expected Result

เพิ่ม Additive Component ได้ แสดงในรายการส่วนประกอบพร้อม Quantity ที่กรอก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8 · BR 5 (กรณี Formula)
```

---

### TC-SBH-2245-009 - ลบ Additive Component ในยาผสมแบบ Formula

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-009`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: Formula X มี Additive ใน Default (ถ้าไม่มี ให้เพิ่ม Additive ตาม TC-008 ก่อน)
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
4. กดลบ Additive > ยืนยัน

## Expected Result

* Additive ถูกลบออกจากรายการส่วนประกอบ
* Drug หลักและ Vehicle ยังอยู่ครบ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8 · BR 5 (กรณี Formula)
```

---

### TC-SBH-2245-010 - เพิ่มยาผสมแบบ Formula ลงตะกร้า

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-010`
Case Type: Happy
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
3. กรอก Instruction / Dose > กดเพิ่มลงตะกร้า
4. ดูรายการในตะกร้า

## Expected Result

* ตะกร้ามียาผสม 1 รายการ
* แสดงชื่อ Formula X และส่วนประกอบครบตามที่ Prefill

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Concept diagram — Add to Basket
```

---

## TS-SBH-2245-EDG - สั่งยาผสมแบบ Custom Formula (ไม่มี Active Formula หรือแก้ส่วนประกอบจาก Formula)

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2245-EDG
- Case Type: Edge
- Suffix: EDG
- Module: CPOE / Order
- Requirement ที่อ้างอิง: SBH-2245 — [CPOE] [Order] Compound medicine Improvement: Order Compound from Order note

วัตถุประสงค์
- ยืนยันว่ายาที่ Compoundable แต่ไม่มี Active Formula สั่งเป็น Custom Formula ได้
- ยืนยันว่าการแก้ส่วนประกอบของ Formula เปลี่ยน Order เป็น Custom Formula ตามกฎ

ขอบเขต Requirement
- AC2 · AC5 · AC6 · AC7 · AC8 · BR1 · BR4
- Decision — 2026-10-07

ความเสี่ยง
- ยาที่ไม่มีสูตรสั่งผสมไม่ได้ (กลับไปเป็นข้อจำกัดเดิม)
- แก้ส่วนประกอบแล้วยังแสดงชื่อ Formula เดิม ห้องยาผสมผิดสูตร

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-2245-011 - แสดงตัวเลือก Compound เมื่อเลือกยาที่ Compoundable = Yes แต่ไม่มี Formula

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-011`
Case Type: Edge
Test Type: UIUX

## Test Step

1. Precondition: ยา B Compoundable = Yes และไม่มี Formula
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา B
4. ดูฟอร์มยา

## Expected Result

ฟอร์มยาแสดงสวิตช์ "Compound" ให้เลือก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 (กรณีไม่มี Active Formula)
```

---

### TC-SBH-2245-012 - เลือก Custom Formula ให้อัตโนมัติ เมื่อยาไม่มี Active Formula

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-012`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ยา B Compoundable = Yes และไม่มี Formula
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา B > เปิดสวิตช์ Compound
4. ดูส่วนเลือกสูตรและรายการส่วนประกอบ

## Expected Result

* ระบบเลือก Custom Formula ให้อัตโนมัติ ไม่มีชื่อสูตร
* ส่วนประกอบเริ่มต้นมีแค่ Drug Component หลัก (ยา B) 1 ตัว

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 · BR 1
```

---

### TC-SBH-2245-013 - เลือก Custom Formula ให้อัตโนมัติ เมื่อยามีแต่ Formula ที่ Inactive

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-013`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ยา C Compoundable = Yes และมีแต่ Formula ที่ Active = No
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา C > เปิดสวิตช์ Compound
4. ดูส่วนเลือกสูตรและรายการส่วนประกอบ

## Expected Result

* ไม่แสดง Formula ที่ Inactive ให้เลือก
* ระบบเลือก Custom Formula ให้อัตโนมัติ มีแค่ Drug Component หลัก (ยา C)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 1 (ไม่เคยสร้าง หรือมีแต่ Inactive ทั้งหมด)
```

---

### TC-SBH-2245-014 - เพิ่ม Vehicle เองในยาผสมแบบ Custom Formula

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-014`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. ค้นหาและเลือกยา B > เปิดสวิตช์ Compound (Custom Formula)
3. กดเพิ่ม Vehicle > เลือกสารน้ำ > กรอก Quantity

## Expected Result

เพิ่ม Vehicle ได้ แสดงในรายการส่วนประกอบพร้อม Quantity ที่กรอก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5
```

---

### TC-SBH-2245-015 - เพิ่ม Additive เองในยาผสมแบบ Custom Formula

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-015`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. ค้นหาและเลือกยา B > เปิดสวิตช์ Compound (Custom Formula)
3. กดเพิ่ม Additive > เลือกยา > กรอก Quantity

## Expected Result

เพิ่ม Additive ได้ แสดงในรายการส่วนประกอบพร้อม Quantity ที่กรอก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 · AC 8 (กรณี Custom)
```

---

### TC-SBH-2245-016 - ลบ Additive ในยาผสมแบบ Custom Formula

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-016`
Case Type: Edge
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. ค้นหาและเลือกยา B > เปิดสวิตช์ Compound (Custom Formula)
3. เพิ่ม Additive 1 ตัว
4. กดลบ Additive > ยืนยัน

## Expected Result

* Additive ถูกลบออกจากรายการส่วนประกอบ
* Drug หลัก (ยา B) ยังอยู่

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8 (กรณี Custom)
```

---

### TC-SBH-2245-017 - เคลียร์ชื่อ Formula เมื่อเปลี่ยนยาของ Component เป็นยานอก Registered Products

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-017`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: สารน้ำ E ไม่อยู่ใน Registered Products ของ Vehicle ใน Formula X
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
4. เปลี่ยน Vehicle เป็นสารน้ำ E

## Expected Result

* เปลี่ยน Vehicle เป็นสารน้ำ E ได้
* ชื่อ Formula X ถูกเคลียร์ออก · Order เป็น Custom Formula

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 · BR 4
```

---

### TC-SBH-2245-018 - แก้ Quantity ของ Vehicle ให้ต่างจาก Default ของ Formula

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-018`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: Formula X มี Vehicle Default (เช่น NSS 200 mL)
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
4. แก้ Quantity ของ Vehicle จาก 200 เป็น 150 mL

## Expected Result

* แก้ Quantity ของ Vehicle เป็น 150 mL ได้
* ชื่อ Formula X ถูกเคลียร์ · Order เป็น Custom Formula

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 · BR 3 · Decision 2026-10-07 (ขัดกัน ดู gap ข้อ 1)
```

---

### TC-SBH-2245-019 - เปลี่ยนยาของ Component เป็นยาใน Registered Products ของ Formula

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-019`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: Vehicle ของ Formula X มี Registered Products ≥ 2 ตัว
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
4. เปลี่ยน Vehicle เป็นสารน้ำอีกตัวที่อยู่ใน Registered Products

## Expected Result

* เปลี่ยน Vehicle ได้
* ชื่อ Formula X ถูกเคลียร์ · Order เป็น Custom Formula

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 4 · Decision 2026-10-07 (ขัดกัน ดู gap ข้อ 1)
```

---

## TS-SBH-2245-UHP - ข้อจำกัดการสั่งยาผสมที่หน้า Order

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2245-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: CPOE / Order
- Requirement ที่อ้างอิง: SBH-2245 — [CPOE] [Order] Compound medicine Improvement: Order Compound from Order note

วัตถุประสงค์
- ยืนยันว่าระบบไม่ให้สั่งผสมยาที่ผสมไม่ได้ ไม่ให้ลบส่วนประกอบบังคับ และไม่แสดงสูตรที่ไม่เกี่ยวกับยาที่เลือก

ขอบเขต Requirement
- AC3 · AC9 · BR6
- Requirement / Business Solution: Product-first แสดงเฉพาะ Formula ที่ยานั้นอยู่ใน Registered Products

ความเสี่ยง
- สั่งผสมยาที่ผสมไม่ได้ หรือยาผสมขาด Drug หลัก / Vehicle ไปถึงห้องยา

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-2245-020 - ไม่แสดงตัวเลือก Compound เมื่อเลือกยาที่ Compoundable = No

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-020`
Case Type: Unhappy
Test Type: UIUX

## Test Step

1. Precondition: ยา D Compoundable = No
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา D
4. ดูฟอร์มยา

## Expected Result

ฟอร์มยาไม่มีสวิตช์ "Compound"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · BR 1
```

---

### TC-SBH-2245-021 - ลบ Drug Component หลักออกจากยาผสมไม่ได้

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-021`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
3. หาปุ่มลบที่แถว Drug Component หลัก / พยายามลบ

## Expected Result

* ไม่มีปุ่มลบ หรือปุ่มลบกดไม่ได้ที่แถว Drug หลัก
* Drug Component หลักยังอยู่ในรายการส่วนประกอบ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 9 · BR 6
```

---

### TC-SBH-2245-022 - ลบ Vehicle Component ออกจากยาผสมไม่ได้

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-022`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Login ด้วย user แพทย์ > EMR > CPOE > Order
2. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound > เลือก Formula X
3. หาปุ่มลบที่แถว Vehicle / พยายามลบ

## Expected Result

* ไม่มีปุ่มลบ หรือปุ่มลบกดไม่ได้ที่แถว Vehicle
* Vehicle Component ยังอยู่ในรายการส่วนประกอบ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 9 · BR 6
```

---

### TC-SBH-2245-023 - ไม่แสดง Formula ที่ยาที่เลือกไม่อยู่ใน Registered Products ของ Drug Component

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-2245-023`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: Formula Z เป็น Active แต่ยา A ไม่อยู่ใน Registered Products ของ Drug Component ของ Formula Z
2. Login ด้วย user แพทย์ > EMR > CPOE > Order
3. ค้นหาและเลือกยา A > เปิดสวิตช์ Compound
4. ดูรายการ Formula

## Expected Result

* รายการ Formula ไม่มี Formula Z
* แสดงเฉพาะ Formula ที่ยา A อยู่ใน Registered Products ของ Drug Component

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Requirement / Business Solution — Product-first
```
