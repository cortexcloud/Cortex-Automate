# Draft Test Structure — SBH-3986

> สถานะ: **สร้างใน Linear แล้ว 12 พ.ย. 2026** — ผู้ใช้ "ใช้ตามร่าง" (ค่าตั้งต้น + TC ครบ 13 ข้อ รวม 006 / 007 / 008 · ไม่เพิ่ม TC Note ก่อน deploy) แล้วพิมพ์ "สร้างได้" · connector เป็นบัญชี Pearsu ("สร้างโดย" = Pearsu) · assignee Suchat ทุกใบ
> - EXE `SBH-4083` · HPY `SBH-4086` (TC 001–010) · UHP `SBH-4088` (TC 011) · EDG `SBH-4090` (TC 012–013) · รวม 17 ใบ
> - เลข TC → SBH: 001=4093 · 002=4095 · 003=4097 · 004=4099 · 005=4100 · 006=4101 · 007=4102 · 008=4103 · 009=4104 · 010=4105 · 011=4106 · 012=4107 · 013=4108
> - Free Text ใน TC 004 / 005 เขียนเป็น `ทดสอบ SBH-3986` (ครอบ backtick) — ครั้งแรกใส่เครื่องหมายคำพูด Linear แปลงเป็นลิงก์การ์ด แก้แล้ว
> - การ์ดมี Sub-Issue 1 ใบ = บั๊ก `SBH-4077` (Dropdown ICD-10 ใน ER diagnosis ถูกตัดที่ขอบการ์ด · In Review) — ไม่ใช่ชุด TC · ยังไม่มี EXE / Scenario / TC
> - ไม่มีคอมเมนต์ / Relation · มีรูป 2 รูป (หน้าตา Diagnosis general ก่อนแก้ · หน้า Overview)
> - PR: cortex-ui #2826 "read the ER diagnosis component in ER layouts and summary" · cortex-api #3182 · cortex-testing #1726 (seed er-diagnosis + ER preset slot) · openehr-repo #438 (er_diagnosis_v1)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ค่าที่เสนอ (รอผู้ใช้ยืนยัน): Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label `VERSION 2.10.0`) · Env Dev-X / SBH Prod · QA Module : ER · QA Sub-module / Feature : ER Physician Note (มีอยู่แล้วจาก SBH-3350)
> - หน้าจอก่อนแก้ (รูปในการ์ด): หัว `Diagnosis general *` → กล่อง `Doctor diagnosis note` อยู่**บนสุด** → แถวรายการ: ค้นหา / Diagnosis / ประเภท / Status → Severity + `Onset` (มีหัว Onset แยก ช่องวันเวลาอยู่ต่ำกว่าแถว) + ปุ่มลบ → `+ เพิ่มรายการ`

Requirement: SBH-3986 — [ER] [ Form ] แยก widget Diagnosis ออกมาเป็นของ ER
URL: https://linear.app/cortexcloud/issue/SBH-3986
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Testing
Labels: 🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · Assignee: Suchat Chancherngsilapakul · สร้างโดย Natthaphat (MOD)
Scope / Version = 2.10.0

Problem ในการ์ด: เพื่อไม่ให้ฝั่ง OPD แก้ไข OPD Note แล้วมากระทบ ER

AC ในการ์ด
1. แยก widget Diagnosis ออกมาเป็นของ ER
2. Free Text box → วางไว้ด้านล่างสุด
3. Onset box → อยู่เส้นเดียวกับช่องอื่น
   - หน้า Overview ซ้าย-ขวา ยืด หด ได้

## AC → TC

| AC | เรื่อง | TC |
|---|---|---|
| 1 | ฟอร์ม ER Physician Note แสดงส่วน Diagnosis ของ ER | 001 |
| 2 | Free Text อยู่ล่างสุด | 002 |
| 3 | Onset อยู่เส้นเดียวกับช่องอื่น | 003 |
| 1 | บันทึก Diagnosis ด้วย widget ใหม่ได้ | 004 |
| 1 | ค่าที่บันทึกแสดงกลับครบเมื่อเปิดใหม่ | 005 |
| 1 (PR "ER layouts and summary") | Clinical Summary แสดงการวินิจฉัยหลักจาก widget ใหม่ | 006 |
| 1 (PR "ER layouts") | ฟอร์มแพทย์ Trauma ใช้ widget ของ ER | 007 |
| 1 / Problem | OPD Note ไม่ได้รับผลจากการจัดวางใหม่ของ ER | 008 |
| 3 (ข้อย่อย) | Overview ยืดฝั่งซ้าย | 009 |
| 3 (ข้อย่อย) | Overview หดฝั่งซ้าย | 010 |
| 1 (Validation เดิม) | ไม่เลือก Diagnosis บันทึกไม่ได้ | 011 |
| 2 | Free Text ยังล่างสุดเมื่อมีหลายรายการ | 012 |
| 3 | Onset รายการที่ 2 อยู่เส้นเดียวกับช่องอื่น | 013 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดงส่วน Diagnosis ของ ER ในฟอร์ม ER Physician Note | แสดงส่วน Diagnosis ของ ER (ไม่ใช่ "ไม่สามารถแสดงฟอร์มได้") · มีช่องค้นหา / Diagnosis / ประเภท / Status / Severity / Onset / Free Text / `+ เพิ่มรายการ` |
| 002 | HPY | ตรวจสอบกล่อง Free Text อยู่ล่างสุดของส่วน Diagnosis ใน ER Physician Note | กล่อง Free Text (Doctor diagnosis note) อยู่ล่างสุดของส่วน ใต้รายการ Diagnosis · ไม่อยู่บนสุดเหมือนเดิม |
| 003 | HPY | ตรวจสอบช่อง Onset อยู่เส้นเดียวกับช่องอื่นของรายการ Diagnosis | ช่อง Onset อยู่แนวเส้นเดียวกับช่องอื่นในแถว · ไม่มีหัว Onset ดันช่องลงต่ำกว่าแถว |
| 004 | HPY | บันทึก ER Physician Note พร้อม Diagnosis ด้วยส่วน Diagnosis ของ ER ได้ | บันทึกสำเร็จ · ขึ้น "บันทึกจากแบบฟอร์มนี้: <วันเวลา> โดย <ชื่อแพทย์>" |
| 005 | HPY | แสดงค่า Diagnosis ที่บันทึกไว้ครบเมื่อเปิด ER Physician Note ใหม่ | ICD / ประเภท / Status / Severity / Onset / Free Text ตรงกับที่บันทึก |
| 006 | HPY | แสดงการวินิจฉัยหลักใน Clinical Summary หลังบันทึก Diagnosis ใน ER Physician Note | การวินิจฉัยหลัก (PRINCIPAL DIAGNOSIS) แสดง ICD ที่บันทึก · ไม่แสดง "-" |
| 007 | HPY | แสดงส่วน Diagnosis ของ ER ในฟอร์มแพทย์ Trauma | ส่วน Diagnosis ในฟอร์ม Trauma จัดวางแบบเดียวกับ Non-Trauma (Free Text ล่างสุด · Onset เส้นเดียวกับช่องอื่น) |
| 008 | HPY | ตรวจสอบส่วน Diagnosis ใน OPD Note ไม่เปลี่ยนตามการจัดวางของ ER | OPD Note ยังแสดง Diagnosis แบบเดิม (Doctor diagnosis note บนสุด · Onset มีหัวแยก) · บันทึกได้ตามเดิม |
| 009 | HPY | ยืดแผงซ้ายของหน้า Overview โดยลากเส้นแบ่งไปทางขวา | แผงซ้าย (Clinical Summary) กว้างขึ้น · แผงขวา (Clinical Information) แคบลง · เนื้อหาไม่ทับกัน |
| 010 | HPY | หดแผงซ้ายของหน้า Overview โดยลากเส้นแบ่งไปทางซ้าย | แผงซ้ายแคบลง · แผงขวากว้างขึ้น · เนื้อหาไม่ทับกัน |
| 011 | UHP | ตรวจสอบบันทึก ER Physician Note ไม่ได้เมื่อไม่เลือก Diagnosis | บันทึกไม่สำเร็จ · ส่วน Diagnosis ขอบแดง + ข้อความให้ระบุ Diagnosis · ไม่มี "บันทึกจากแบบฟอร์มนี้" ใหม่ |
| 012 | EDG | ตรวจสอบกล่อง Free Text ยังอยู่ล่างสุดเมื่อเพิ่มรายการ Diagnosis เป็น 2 รายการ | Free Text อยู่ใต้รายการที่ 2 (ล่างสุดของส่วน) · ไม่แทรกระหว่างรายการ |
| 013 | EDG | ตรวจสอบช่อง Onset ของรายการ Diagnosis ที่ 2 อยู่เส้นเดียวกับช่องอื่น | Onset ของรายการที่ 2 อยู่แนวเส้นเดียวกับช่องอื่นในแถว เหมือนรายการที่ 1 |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- AC 1 "แยก widget" เป็นงานหลังบ้าน — ผลที่ QA เห็นได้คือ ER ใช้ส่วน Diagnosis ของตัวเอง (TC 001–007) และ OPD ไม่เปลี่ยนตาม (TC 008) · การ์ดไม่บอกชื่อหัวส่วนใหม่ (ยังเป็น "Diagnosis general" หรือ "ER diagnosis" ตามที่ SBH-4077 เรียก) → TC ไม่ล็อกชื่อหัว
- AC 2 "ล่างสุด" — ไม่ระบุว่าอยู่ใต้ปุ่ม `+ เพิ่มรายการ` หรือระหว่างรายการกับปุ่ม → TC ตรวจแค่ "ใต้รายการ Diagnosis ทั้งหมด"
- AC 3 "เส้นเดียวกับช่องอื่น" — ไม่ระบุว่าเส้นเดียวกับแถวแรก (ค้นหา / Diagnosis / ประเภท / Status) หรือแถว Severity · หัว "Onset" ยังต้องมีไหม (เป็น placeholder แทน?) → TC ตรวจว่าขอบช่องตรงแนวกับช่องอื่นในแถวเดียวกัน
- PR cortex-ui พูดถึง "summary" — ไม่รู้ว่าหมายถึง Clinical Summary (หน้า Overview) อย่างเดียว หรือรวม Order Summary / ER Discharge Summary ด้วย → TC 006 ใช้ Clinical Summary (เห็นในรูปการ์ด)

**validation**
- Doctor diagnosis note บน SBH Prod เคยเป็นช่องบังคับ (ไม่กรอก = "Doctor diagnosis note is required") — widget ใหม่ยังบังคับไหม การ์ดไม่บอก

**edge cases**
- ER Physician Note ที่บันทึกก่อน deploy (ใช้ widget เดิม) — เปิดดูแล้ว Diagnosis เดิมยังแสดงไหม การ์ดไม่บอก (PR "read the ER diagnosis concept" อาจอ่านเฉพาะของใหม่)
- Overview ยืด / หด: ไม่ระบุความกว้างต่ำสุด / สูงสุด · ขนาดที่ลากไว้จำค่าไหมเมื่อเปลี่ยนผู้ป่วย / รีเฟรช
- Dropdown ICD-10 ถูกตัดที่ขอบการ์ด แยกเป็นบั๊ก `SBH-4077` แล้ว ไม่ซ้ำใน TC ชุดนี้

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user แพทย์ ER** ทุก TC ฝั่ง ER · **user แพทย์ OPD** TC 008
- **ผู้ป่วย ER A** คัดกรอง Non-Trauma แล้ว Visit Active ยังไม่บันทึก ER Physician Note — 001 · 002 · 003 · 004 · 005 · 006 · 009 · 010
- **ผู้ป่วย ER B** คัดกรอง Non-Trauma แล้ว Visit Active ยังไม่บันทึก ER Physician Note — 011 · 012 · 013
- **ผู้ป่วย ER C** คัดกรองแบบ Trauma แล้ว Visit Active — 007
- **ผู้ป่วย OPD D** ส่งตรวจ OPD แล้ว ยังไม่บันทึก OPD Note — 008
- Diagnosis ที่ใช้: รายการ 1 = ICD-10 `S52.5` (Fracture of lower end of radius) · Confirmed · Severity ตัวเลือกแรก · Onset = วันนี้ 08:00 · Free Text "ทดสอบ SBH-3986" · รายการ 2 (TC 012 / 013) = `S80.0` (Contusion of knee) — ปรับได้ตามรายการที่มีใน Env
- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น · SBH Prod ใช้ผู้ป่วยทดสอบตามที่ผู้ใช้กำหนด

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: 🍄 Improvement, Natthaphat ( MOD ) 🙈, VERSION 2.10.0, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : ER Physician Note, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ER Physician Note (ส่วน Diagnosis) / หน้า Overview
- Requirement ที่อ้างอิง: SBH-3986 — [ER] [ Form ] แยก widget Diagnosis ออกมาเป็นของ ER
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ฟอร์มแพทย์ ER (Non-Trauma / Trauma) ใช้ส่วน Diagnosis ของ ER บันทึกและแสดงกลับได้
- Free Text อยู่ล่างสุด · Onset อยู่เส้นเดียวกับช่องอื่น (1 และ 2 รายการ)
- Clinical Summary แสดงการวินิจฉัยหลักจากส่วน Diagnosis ใหม่
- OPD Note ไม่เปลี่ยนตามการจัดวางของ ER
- หน้า Overview ยืด / หด แผงซ้าย-ขวาได้
- ไม่เลือก Diagnosis บันทึกไม่ได้ตามเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-3986-HPY - ใช้ส่วน Diagnosis ของ ER ในฟอร์มแพทย์ ER และปรับหน้า Overview

Status: Ready for Testing · Labels: 🍄 Improvement + Natthaphat ( MOD ) 🙈 + VERSION 2.10.0 + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3986-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ER Physician Note (ส่วน Diagnosis) / หน้า Overview
- Requirement ที่อ้างอิง: SBH-3986 — [ER] [ Form ] แยก widget Diagnosis ออกมาเป็นของ ER

วัตถุประสงค์
- ยืนยันว่าฟอร์มแพทย์ ER ใช้ส่วน Diagnosis ของ ER ที่จัดวางใหม่ บันทึก / แสดงกลับได้ ไม่กระทบ OPD และหน้า Overview ยืด / หด ได้

ขอบเขต Requirement
- AC 1 แยก widget Diagnosis ออกมาเป็นของ ER
- AC 2 Free Text box วางไว้ด้านล่างสุด
- AC 3 Onset box อยู่เส้นเดียวกับช่องอื่น
- AC 3 (ข้อย่อย) หน้า Overview ซ้าย-ขวา ยืด หด ได้

ความเสี่ยง
- แยก widget แล้วข้อมูล Diagnosis ไม่ถูกอ่านไปแสดงที่ Clinical Summary / ฟอร์ม Trauma
- การจัดวางใหม่ของ ER ไปเปลี่ยน OPD Note ด้วย (ผิดวัตถุประสงค์ของการ์ด)

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-3986-001 - แสดงส่วน Diagnosis ของ ER ในฟอร์ม ER Physician Note

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER A > หน้า Overview
3. ที่ Clinical Information เปิด ER Physician Note
4. เลื่อนไปที่ส่วน Diagnosis

## Expected Result
แสดงส่วน Diagnosis ของ ER (ไม่ขึ้น "ไม่สามารถแสดงฟอร์มได้") · มีช่องค้นหา / Diagnosis / ประเภท / Status / Severity / Onset / Free Text และปุ่ม `+ เพิ่มรายการ`

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-3986-002 - ตรวจสอบกล่อง Free Text อยู่ล่างสุดของส่วน Diagnosis ใน ER Physician Note

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER A > หน้า Overview
3. เปิด ER Physician Note > เลื่อนไปที่ส่วน Diagnosis
4. ดูตำแหน่งกล่อง Free Text (Doctor diagnosis note)

## Expected Result
กล่อง Free Text อยู่ล่างสุดของส่วน Diagnosis ใต้รายการ Diagnosis · ไม่อยู่บนสุดเหนือแถวรายการเหมือนเดิม

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-3986-003 - ตรวจสอบช่อง Onset อยู่เส้นเดียวกับช่องอื่นของรายการ Diagnosis

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER A > หน้า Overview
3. เปิด ER Physician Note > เลื่อนไปที่ส่วน Diagnosis
4. ดูช่อง Onset ของรายการที่ 1 เทียบกับช่องอื่นในแถวเดียวกัน

## Expected Result
ช่อง Onset อยู่แนวเส้นเดียวกับช่องอื่นในแถว (ขอบบน / ล่างตรงกัน) · ไม่มีหัว Onset ดันช่องลงต่ำกว่าแถวเหมือนเดิม

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-3986-004 - บันทึก ER Physician Note พร้อม Diagnosis ด้วยส่วน Diagnosis ของ ER ได้

Status: Not Run · Priority: Urgent · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER A > หน้า Overview
3. เปิด ER Physician Note > ที่ส่วน Diagnosis ค้นหาและเลือก S52.5
4. เลือก Status Confirmed · Severity ตัวเลือกแรก · Onset วันนี้ 08:00 · กรอก Free Text "ทดสอบ SBH-3986"
5. กด `บันทึก`

## Expected Result
บันทึกสำเร็จ · ขึ้น "บันทึกจากแบบฟอร์มนี้: <วันเวลา> โดย <ชื่อแพทย์>"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 — หมอบันทึกไม่ได้ถ้าส่วน Diagnosis ใช้ไม่ได้
```

### TC-SBH-3986-005 - แสดงค่า Diagnosis ที่บันทึกไว้ครบเมื่อเปิด ER Physician Note ใหม่

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-005
Case Type: Happy
Test Type: Functional

## Test Step
1. ทำต่อจาก TC-SBH-3986-004 (ผู้ป่วย ER A บันทึก Diagnosis แล้ว)
2. รีเฟรชหน้า > กด Patient Card ของผู้ป่วย ER A > เปิด ER Physician Note
3. ดูค่าในส่วน Diagnosis

## Expected Result
ICD S52.5 · ประเภท · Status Confirmed · Severity · Onset วันนี้ 08:00 · Free Text "ทดสอบ SBH-3986" ตรงกับที่บันทึก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-3986-006 - แสดงการวินิจฉัยหลักใน Clinical Summary หลังบันทึก Diagnosis ใน ER Physician Note

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Integration + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-006
Case Type: Happy
Test Type: Integration

## Test Step
1. ทำต่อจาก TC-SBH-3986-004 (ผู้ป่วย ER A บันทึก Diagnosis แล้ว)
2. ที่หน้า Overview ดูช่อง "การวินิจฉัยหลัก (PRINCIPAL DIAGNOSIS)" ใน Clinical Summary

## Expected Result
แสดง ICD S52.5 ที่บันทึก · ไม่แสดง "-"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · PR cortex-ui "read the ER diagnosis component in ER layouts and summary"
```

### TC-SBH-3986-007 - แสดงส่วน Diagnosis ของ ER ในฟอร์มแพทย์ Trauma

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER C (คัดกรองแบบ Trauma) > หน้า Overview
3. เปิดฟอร์มแพทย์ Trauma > เลื่อนไปที่ส่วน Diagnosis

## Expected Result
ส่วน Diagnosis ในฟอร์ม Trauma จัดวางแบบเดียวกับ Non-Trauma: Free Text ล่างสุด · Onset อยู่เส้นเดียวกับช่องอื่น

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · PR cortex-ui "ER layouts"
```

### TC-SBH-3986-008 - ตรวจสอบส่วน Diagnosis ใน OPD Note ไม่เปลี่ยนตามการจัดวางของ ER

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ OPD > เมนู OPD
2. เปิดผู้ป่วย OPD D > OPD Note > เลื่อนไปที่ส่วน Diagnosis general
3. ดูตำแหน่งกล่อง Doctor diagnosis note และช่อง Onset
4. เลือก Diagnosis > กดบันทึก

## Expected Result
OPD Note ยังแสดงแบบเดิม (Doctor diagnosis note บนสุด · Onset มีหัวแยก) · บันทึกได้ตามเดิม

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / Problem "ไม่ให้ OPD กับ ER กระทบกัน"
```

### TC-SBH-3986-009 - ยืดแผงซ้ายของหน้า Overview โดยลากเส้นแบ่งไปทางขวา

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-009
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER A > หน้า Overview
3. ลากเส้นแบ่งระหว่าง Clinical Summary (ซ้าย) กับ Clinical Information (ขวา) ไปทางขวา

## Expected Result
แผงซ้ายกว้างขึ้น · แผงขวาแคบลง · เนื้อหาทั้ง 2 แผงไม่ทับกัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 (ข้อย่อย หน้า Overview)
```

### TC-SBH-3986-010 - หดแผงซ้ายของหน้า Overview โดยลากเส้นแบ่งไปทางซ้าย

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-010
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER A > หน้า Overview
3. ลากเส้นแบ่งระหว่าง Clinical Summary (ซ้าย) กับ Clinical Information (ขวา) ไปทางซ้าย

## Expected Result
แผงซ้ายแคบลง · แผงขวากว้างขึ้น · เนื้อหาทั้ง 2 แผงไม่ทับกัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 (ข้อย่อย หน้า Overview)
```

---

## TS-SBH-3986-UHP - บันทึก ER Physician Note โดยไม่เลือก Diagnosis

Status: Ready for Testing · Labels: 🍄 Improvement + Natthaphat ( MOD ) 🙈 + VERSION 2.10.0 + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3986-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: ER — ER Physician Note (ส่วน Diagnosis)
- Requirement ที่อ้างอิง: SBH-3986 — [ER] [ Form ] แยก widget Diagnosis ออกมาเป็นของ ER

วัตถุประสงค์
- ยืนยันว่าแยก widget แล้ว ส่วน Diagnosis ยังเป็นช่องบังคับ บันทึกโดยไม่เลือก Diagnosis ไม่ได้ตามเดิม

ขอบเขต Requirement
- AC 1 แยก widget Diagnosis ออกมาเป็นของ ER (คงการบังคับกรอกเดิม)

ความเสี่ยง
- widget ใหม่หลุดการบังคับกรอก ทำให้บันทึกฟอร์มแพทย์โดยไม่มี Diagnosis

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-3986-011 - ตรวจสอบบันทึก ER Physician Note ไม่ได้เมื่อไม่เลือก Diagnosis

Status: Not Run · Priority: High · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-011
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER B > หน้า Overview
3. เปิด ER Physician Note > ไม่เลือก Diagnosis
4. กด `บันทึก`

## Expected Result
บันทึกไม่สำเร็จ · ส่วน Diagnosis ขอบแดง + ข้อความให้ระบุ Diagnosis · ไม่มี "บันทึกจากแบบฟอร์มนี้" ใหม่

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · พฤติกรรมเดิม "กรุณาระบุ Diagnosis general" (ชื่อหัวอาจเปลี่ยนตาม widget ใหม่)
```

---

## TS-SBH-3986-EDG - จัดวางส่วน Diagnosis ของ ER เมื่อมีหลายรายการ

Status: Ready for Testing · Labels: 🍄 Improvement + Natthaphat ( MOD ) 🙈 + VERSION 2.10.0 + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3986-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — ER Physician Note (ส่วน Diagnosis)
- Requirement ที่อ้างอิง: SBH-3986 — [ER] [ Form ] แยก widget Diagnosis ออกมาเป็นของ ER

วัตถุประสงค์
- ยืนยันว่าเพิ่มรายการ Diagnosis เป็น 2 รายการแล้ว Free Text ยังล่างสุด และ Onset ของรายการใหม่อยู่เส้นเดียวกับช่องอื่น

ขอบเขต Requirement
- AC 2 Free Text box วางไว้ด้านล่างสุด
- AC 3 Onset box อยู่เส้นเดียวกับช่องอื่น

ความเสี่ยง
- จัดวางถูกเฉพาะรายการแรก รายการที่เพิ่มทีหลังกลับไปเป็นแบบเดิม / Free Text แทรกกลางรายการ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-3986-012 - ตรวจสอบกล่อง Free Text ยังอยู่ล่างสุดเมื่อเพิ่มรายการ Diagnosis เป็น 2 รายการ

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-012
Case Type: Edge
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER B > หน้า Overview
3. เปิด ER Physician Note > ที่ส่วน Diagnosis เลือก S52.5 ในรายการที่ 1
4. กด `+ เพิ่มรายการ` > เลือก S80.0 ในรายการที่ 2
5. ดูตำแหน่งกล่อง Free Text

## Expected Result
Free Text อยู่ใต้รายการที่ 2 (ล่างสุดของส่วน) · ไม่แทรกระหว่างรายการที่ 1 กับ 2

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · เทคนิค: EP — จำนวนรายการ 1 (TC 002) / หลายรายการ
```

### TC-SBH-3986-013 - ตรวจสอบช่อง Onset ของรายการ Diagnosis ที่ 2 อยู่เส้นเดียวกับช่องอื่น

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3986-013
Case Type: Edge
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER B > หน้า Overview
3. เปิด ER Physician Note > ที่ส่วน Diagnosis กด `+ เพิ่มรายการ`
4. ดูช่อง Onset ของรายการที่ 2 เทียบกับช่องอื่นในแถวเดียวกัน

## Expected Result
Onset ของรายการที่ 2 อยู่แนวเส้นเดียวกับช่องอื่นในแถว เหมือนรายการที่ 1

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · เทคนิค: EP — จำนวนรายการ 1 (TC 003) / หลายรายการ
```
