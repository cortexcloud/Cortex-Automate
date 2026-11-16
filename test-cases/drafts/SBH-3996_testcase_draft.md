# Draft Test Structure — SBH-3996

> สถานะ: **สร้างใน Linear แล้ว 12 พ.ย. 2026** — ผู้ใช้พิมพ์ "สร้างได้" · EXE `SBH-4080` · HPY `SBH-4081` (TC 001–003) · EDG `SBH-4082` (TC 004–009) · connector เป็นบัญชี Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · assignee Suchat ทุกใบ
> - เลข TC → SBH: 001=4084 · 002=4085 · 003=4087 · 004=4089 · 005=4091 · 006=4092 · 007=4094 · 008=4096 · 009=4098
> - ชุดนี้ = EXE 1 + Scenario 2 (HPY / EDG) + TC 9 = 12 ใบ
> - ผู้ใช้ยืนยัน (12 พ.ย.): Sub-module = ER Physician Note · ค่าตั้งต้นตามที่เสนอ · SBH-4000 แยกเขียนทีหลัง · ตัด TC ปรับด้วยคีย์บอร์ด (PR #2835) และ TC ขยายจอกลับจากคอลัมน์เดียว
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ใน Linear ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ค่าที่ใช้ (ผู้ใช้ยืนยันแล้ว): Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label `VERSION 2.10.0` ของการ์ด + ชื่อ PR `[V2.10.0]`) · Env Dev-X / SBH Prod · QA Module : ER · QA Sub-module / Feature : ER Physician Note (ไม่มี label "Overview" ในระบบ)
> - แหล่งข้อมูล: การ์ดมี AC ข้อเดียว → รายละเอียดพฤติกรรมใช้จาก
>   1. ชื่อ PR ที่ผูกกับการ์ด: cortex-ui #2824 "ER Overview resizable triage/physician note splitter" · #2835 "resize ER overview splitter from the keyboard" (อ่านเนื้อ PR ไม่ได้ — เครื่องไม่มี gh และ GitHub connector ต่อไม่ติด)
>   2. Sub-Issue SBH-4000 AC 2 ที่อธิบายพฤติกรรม Splitter ของ Overview (SBH-3996) ไว้ตรงๆ: "ไม่จำขนาดที่ลากไว้ · ยุบฝั่งไม่ได้ · พื้นที่แคบจนเรียงเป็นคอลัมน์เดียวให้ซ่อน Splitter · ฟอร์มไม่ remount (ข้อมูลที่กรอกค้างไม่หาย)"
> - การ์ดไม่มีคอมเมนต์ / Relation · Sub-Issue มี SBH-4000 ใบเดียว (Splitter **ภายใน** ฟอร์มคัดกรอง ER · In Review) — ไม่รวมในชุดนี้ (ผู้ใช้สั่งแยกเขียนทีหลัง)

Requirement: SBH-3996 — [ER] [ Overview ] เพิ่ม Splitter ที่ คัดกรอง +Overview
URL: https://linear.app/cortexcloud/issue/SBH-3996
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Testing
Labels: 🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · Assignee: Suchat Chancherngsilapakul · สร้างโดย Natthaphat(MOD)
Scope / Version = 2.10.0

AC ในการ์ด
1. เพิ่ม Splitter ที่ คัดกรอง +Overview

พฤติกรรมจาก Sub-Issue SBH-4000 AC 2 (อ้างถึง Splitter ของ Overview ใน SBH-3996)
- 4a ไม่จำขนาดที่ลากไว้
- 4b ยุบฝั่งไม่ได้
- 4c พื้นที่แคบจนเรียงเป็นคอลัมน์เดียว → ซ่อน Splitter
- 4d ฟอร์มไม่ remount (ข้อมูลที่กรอกค้างไม่หาย)

## AC → TC

| ที่มา | เรื่อง | TC |
|---|---|---|
| AC 1 | มี Splitter ระหว่างแผงคัดกรอง ER กับ ER Physician Note | 001 |
| AC 1 | ลากปรับความกว้างได้ทั้ง 2 ทิศ | 002 · 003 |
| 4b | ยุบฝั่งไม่ได้ (ซ้าย / ขวา) | 004 · 005 |
| 4a | ไม่จำขนาดที่ลากไว้ | 006 |
| 4c | จอแคบ → ซ่อน Splitter | 007 |
| 4d | ข้อมูลกรอกค้างไม่หาย (ฟอร์มคัดกรอง / Physician Note) | 008 · 009 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดง Splitter ระหว่างแผงคัดกรอง ER และแผง ER Physician Note บนหน้า Overview | มี Splitter คั่นระหว่างแผงคัดกรอง ER (ซ้าย) กับแผง ER Physician Note (ขวา) · เมาส์ชี้แล้วเคอร์เซอร์เปลี่ยนเป็นรูปลากซ้าย-ขวา |
| 002 | HPY | ลาก Splitter ไปทางขวาเพื่อขยายแผงคัดกรอง ER | แผงคัดกรอง ER กว้างขึ้น · แผง ER Physician Note แคบลงตามระยะที่ลาก · เนื้อหาทั้ง 2 แผงแสดงครบ ไม่ทับกัน |
| 003 | HPY | ลาก Splitter ไปทางซ้ายเพื่อขยายแผง ER Physician Note | แผง ER Physician Note กว้างขึ้น · แผงคัดกรอง ER แคบลงตามระยะที่ลาก · เนื้อหาทั้ง 2 แผงแสดงครบ ไม่ทับกัน |
| 004 | EDG | ตรวจสอบแผงคัดกรอง ER ไม่ยุบหายเมื่อลาก Splitter ไปทางซ้ายสุด | Splitter หยุดที่ความกว้างขั้นต่ำ · แผงคัดกรอง ER ยังแสดงอยู่ ไม่ยุบเป็น 0 |
| 005 | EDG | ตรวจสอบแผง ER Physician Note ไม่ยุบหายเมื่อลาก Splitter ไปทางขวาสุด | Splitter หยุดที่ความกว้างขั้นต่ำ · แผง ER Physician Note ยังแสดงอยู่ ไม่ยุบเป็น 0 |
| 006 | EDG | แสดงความกว้างแผงตามค่าตั้งต้นหลังโหลดหน้า Overview ใหม่ | ความกว้าง 2 แผงกลับเป็นค่าตั้งต้น (เท่ากับที่จดไว้ก่อนลาก) ไม่ใช่ขนาดที่ลากไว้ |
| 007 | EDG | ซ่อน Splitter เมื่อหน้าจอแคบจนแผงคัดกรอง ER และ ER Physician Note เรียงเป็นคอลัมน์เดียว | 2 แผงเรียงบน-ล่างเป็นคอลัมน์เดียว · ไม่แสดง Splitter |
| 008 | EDG | ตรวจสอบข้อมูลที่กรอกค้างในฟอร์มคัดกรอง ER ไม่หายเมื่อย่อจอจนเรียงเป็นคอลัมน์เดียว | ข้อความที่กรอกค้างในฟอร์มคัดกรอง ER ยังอยู่ครบหลังเรียงเป็นคอลัมน์เดียว |
| 009 | EDG | ตรวจสอบข้อมูลที่กรอกค้างใน ER Physician Note ไม่หายเมื่อย่อจอจนเรียงเป็นคอลัมน์เดียว | ข้อความที่กรอกค้างใน ER Physician Note ยังอยู่ครบหลังเรียงเป็นคอลัมน์เดียว |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- การ์ดเขียนแค่ "เพิ่ม Splitter ที่ คัดกรอง +Overview" — TC ตีความตามชื่อ PR #2824 ว่าเป็น Splitter ระหว่างแผงคัดกรอง ER กับแผง ER Physician Note บนหน้า Overview · ไม่รวมแท็บ "คัดกรอง ER" ของผู้ป่วยที่ยังไม่คัดกรอง
- ใช้กับ ER Physician Note ทั้ง 2 แบบ (Trauma / Non-Trauma) หรือไม่ — การ์ดไม่ระบุ · TC ใช้ผู้ป่วย Non-Trauma
- ความกว้างตั้งต้นของแต่ละแผง / ความกว้างขั้นต่ำ — การ์ดไม่ระบุ · TC 004 / 005 ตรวจแค่ "ไม่ยุบหาย"
- "ไม่จำขนาด" นับที่เหตุการณ์ไหน (โหลดหน้าใหม่ / เปลี่ยนผู้ป่วย / สลับแท็บแล้วกลับมา) — TC 006 ใช้โหลดหน้าใหม่

**edge cases**
- ความกว้างหน้าจอที่ทำให้เรียงเป็นคอลัมน์เดียว — การ์ดไม่ระบุ · TC 007–009 ใช้ "ย่อหน้าต่างจนเรียงคอลัมน์เดียว" (ต้องหาความกว้างจริงตอนสำรวจหน้าจอ)
- ปรับขนาดด้วยคีย์บอร์ด (PR #2835) — **ไม่มี TC** (ผู้ใช้สั่งตัด) · การ์ดไม่ระบุ และชื่อ PR ไม่บอกปุ่ม
- ย่อจอเป็นคอลัมน์เดียวแล้วขยายกลับ Splitter กลับมาและลากได้ — **ไม่มี TC** (ผู้ใช้สั่งตัด) · ความเสี่ยงจากบันทึก dev ใน SBH-4000

**permission / role**
- แพทย์ (ไม่มีสิทธิ์แก้ฟอร์มคัดกรอง) เห็น / ใช้ Splitter ได้เหมือนพยาบาลหรือไม่ — การ์ดไม่ระบุ · TC ใช้พยาบาล ER ยกเว้น 009 ใช้แพทย์

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user พยาบาล ER** — 001–008 · **user แพทย์ ER** — 009
- **ผู้ป่วย ER 1** Non-Trauma คัดกรองแล้ว Visit Active (หน้า Visit เปิดที่ Overview) — ทุก TC
- **หน้าจอใหญ่** ความกว้าง 1920px (2 แผงอยู่ซ้าย-ขวา) — ทุก TC · TC 007–009 ย่อหน้าต่างจนเรียงคอลัมน์เดียว
- ข้อควรระวัง: เริ่มกรอก ER Physician Note ครั้งแรก = ระบบบันทึก "แพทย์เริ่มการรักษา" (TC 009) → dev-x ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น · SBH Prod ใช้ผู้ป่วยทดสอบตามที่ผู้ใช้กำหนด · TC 008 / 009 กรอกค้างแล้ว**ไม่กดบันทึก**

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: Suchart ( Jame ) 🥷, VERSION 2.10.0, QA Module : ER, QA Sub-module / Feature : ER Physician Note, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — หน้า Overview (แผงคัดกรอง ER + ER Physician Note)
- Requirement ที่อ้างอิง: SBH-3996 — [ER] [ Overview ] เพิ่ม Splitter ที่ คัดกรอง +Overview
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- Splitter ระหว่างแผงคัดกรอง ER กับ ER Physician Note บนหน้า Overview แสดงและลากปรับความกว้างได้ทั้ง 2 ทิศ
- ยุบแผงไม่ได้ · ไม่จำขนาดหลังโหลดหน้าใหม่
- หน้าจอแคบจนเรียงคอลัมน์เดียว: ซ่อน Splitter · ข้อมูลที่กรอกค้างไม่หาย

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-3996-HPY - ปรับความกว้างแผงคัดกรอง ER และ ER Physician Note บนหน้า Overview ด้วย Splitter

Status: Ready for Testing · Labels: Suchart ( Jame ) 🥷 + VERSION 2.10.0 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3996-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — หน้า Overview (แผงคัดกรอง ER + ER Physician Note)
- Requirement ที่อ้างอิง: SBH-3996 — [ER] [ Overview ] เพิ่ม Splitter ที่ คัดกรอง +Overview

วัตถุประสงค์
- ยืนยันว่าหน้า Overview มี Splitter ระหว่างแผงคัดกรอง ER กับ ER Physician Note และลากปรับความกว้างได้

ขอบเขต Requirement
- AC 1 เพิ่ม Splitter ที่ คัดกรอง +Overview

ความเสี่ยง
- ฟอร์มคัดกรองหรือ Physician Note แคบเกินไปจนอ่าน / กรอกไม่สะดวก ผู้ใช้ปรับเองไม่ได้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-3996-001 - แสดง Splitter ระหว่างแผงคัดกรอง ER และแผง ER Physician Note บนหน้า Overview

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. รอแผงคัดกรอง ER (ซ้าย) และแผง ER Physician Note (ขวา) โหลดครบ
4. ชี้เมาส์ที่เส้นคั่นระหว่าง 2 แผง

## Expected Result
มี Splitter คั่นระหว่างแผงคัดกรอง ER (ซ้าย) กับแผง ER Physician Note (ขวา) · เมาส์ชี้แล้วเคอร์เซอร์เปลี่ยนเป็นรูปลากซ้าย-ขวา

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-3996-002 - ลาก Splitter ไปทางขวาเพื่อขยายแผงคัดกรอง ER

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. จดความกว้างของแผงคัดกรอง ER และแผง ER Physician Note
4. ลาก Splitter ไปทางขวาประมาณ 200px แล้วปล่อย

## Expected Result
แผงคัดกรอง ER กว้างขึ้น · แผง ER Physician Note แคบลงตามระยะที่ลาก · เนื้อหาทั้ง 2 แผงแสดงครบ ไม่ทับกัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-3996-003 - ลาก Splitter ไปทางซ้ายเพื่อขยายแผง ER Physician Note

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. จดความกว้างของแผงคัดกรอง ER และแผง ER Physician Note
4. ลาก Splitter ไปทางซ้ายประมาณ 200px แล้วปล่อย

## Expected Result
แผง ER Physician Note กว้างขึ้น · แผงคัดกรอง ER แคบลงตามระยะที่ลาก · เนื้อหาทั้ง 2 แผงแสดงครบ ไม่ทับกัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```


---

## TS-SBH-3996-EDG - ข้อจำกัดของ Splitter บนหน้า Overview เมื่อลากสุดทาง โหลดหน้าใหม่ และหน้าจอแคบ

Status: Ready for Testing · Labels: Suchart ( Jame ) 🥷 + VERSION 2.10.0 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3996-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — หน้า Overview (แผงคัดกรอง ER + ER Physician Note)
- Requirement ที่อ้างอิง: SBH-3996 — [ER] [ Overview ] เพิ่ม Splitter ที่ คัดกรอง +Overview

วัตถุประสงค์
- ยืนยันพฤติกรรมขอบของ Splitter: ยุบแผงไม่ได้ · ไม่จำขนาด · หน้าจอแคบซ่อน Splitter โดยข้อมูลที่กรอกค้างไม่หาย

ขอบเขต Requirement
- ยุบฝั่งไม่ได้ (SBH-4000 AC 2)
- ไม่จำขนาดที่ลากไว้ (SBH-4000 AC 2)
- พื้นที่แคบจนเรียงเป็นคอลัมน์เดียว ให้ซ่อน Splitter (SBH-4000 AC 2)
- ฟอร์มไม่ remount ข้อมูลที่กรอกค้างไม่หาย (SBH-4000 AC 2)

ความเสี่ยง
- ย่อ / ขยายหน้าจอแล้วฟอร์มโหลดใหม่ ข้อมูลที่พยาบาล / แพทย์กรอกค้างหาย
- ลากสุดทางแล้วแผงยุบหาย ผู้ใช้หาฟอร์มไม่เจอ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-3996-004 - ตรวจสอบแผงคัดกรอง ER ไม่ยุบหายเมื่อลาก Splitter ไปทางซ้ายสุด

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-004
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. ลาก Splitter ไปทางซ้ายจนสุดขอบหน้าจอแล้วปล่อย

## Expected Result
Splitter หยุดที่ความกว้างขั้นต่ำ · แผงคัดกรอง ER ยังแสดงอยู่ ไม่ยุบเป็น 0

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4000 AC 2 "ยุบฝั่งไม่ได้"
```

### TC-SBH-3996-005 - ตรวจสอบแผง ER Physician Note ไม่ยุบหายเมื่อลาก Splitter ไปทางขวาสุด

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-005
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. ลาก Splitter ไปทางขวาจนสุดขอบหน้าจอแล้วปล่อย

## Expected Result
Splitter หยุดที่ความกว้างขั้นต่ำ · แผง ER Physician Note ยังแสดงอยู่ ไม่ยุบเป็น 0

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4000 AC 2 "ยุบฝั่งไม่ได้"
```

### TC-SBH-3996-006 - แสดงความกว้างแผงตามค่าตั้งต้นหลังโหลดหน้า Overview ใหม่

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-006
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. จดความกว้างตั้งต้นของแผงคัดกรอง ER และแผง ER Physician Note
4. ลาก Splitter ไปทางขวาประมาณ 200px แล้วปล่อย
5. โหลดหน้าใหม่ (F5) แล้วรอหน้า Overview โหลดครบ

## Expected Result
ความกว้าง 2 แผงกลับเป็นค่าตั้งต้น (เท่ากับที่จดไว้ในขั้นที่ 3) ไม่ใช่ขนาดที่ลากไว้

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4000 AC 2 "ไม่จำขนาดที่ลากไว้"
```

### TC-SBH-3996-007 - ซ่อน Splitter เมื่อหน้าจอแคบจนแผงคัดกรอง ER และ ER Physician Note เรียงเป็นคอลัมน์เดียว

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-007
Case Type: Edge
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. ย่อความกว้างหน้าต่างเบราว์เซอร์ลงจนแผงคัดกรอง ER และแผง ER Physician Note เรียงบน-ล่าง

## Expected Result
2 แผงเรียงบน-ล่างเป็นคอลัมน์เดียว · ไม่แสดง Splitter

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4000 AC 2 "พื้นที่แคบจนเรียงเป็นคอลัมน์เดียว ให้ซ่อน Splitter" · ความกว้างที่เรียงคอลัมน์เดียวหาตอนสำรวจหน้าจอ
```

### TC-SBH-3996-008 - ตรวจสอบข้อมูลที่กรอกค้างในฟอร์มคัดกรอง ER ไม่หายเมื่อย่อจอจนเรียงเป็นคอลัมน์เดียว

Status: Not Run · Priority: High · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-008
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. ที่ฟอร์มคัดกรอง ER พิมพ์ข้อความในช่องข้อความช่องหนึ่ง (ไม่กดบันทึก)
4. ย่อความกว้างหน้าต่างเบราว์เซอร์ลงจนแผงเรียงบน-ล่าง
5. ดูช่องที่กรอกในขั้นที่ 3

## Expected Result
ข้อความที่กรอกค้างในฟอร์มคัดกรอง ER ยังอยู่ครบหลังเรียงเป็นคอลัมน์เดียว

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4000 AC 2 "ฟอร์มไม่ remount (ข้อมูลที่กรอกค้างไม่หาย)"
```

### TC-SBH-3996-009 - ตรวจสอบข้อมูลที่กรอกค้างใน ER Physician Note ไม่หายเมื่อย่อจอจนเรียงเป็นคอลัมน์เดียว

Status: Not Run · Priority: High · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3996-009
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER บนหน้าจอกว้าง 1920px > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. ที่ ER Physician Note พิมพ์ข้อความในช่อง Present Illness (ไม่กดบันทึก)
4. ย่อความกว้างหน้าต่างเบราว์เซอร์ลงจนแผงเรียงบน-ล่าง
5. ดูช่อง Present Illness

## Expected Result
ข้อความที่กรอกค้างใน ER Physician Note ยังอยู่ครบหลังเรียงเป็นคอลัมน์เดียว

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4000 AC 2 "ฟอร์มไม่ remount (ข้อมูลที่กรอกค้างไม่หาย)" · เริ่มกรอกครั้งแรกระบบบันทึก "แพทย์เริ่มการรักษา" — ใช้ผู้ป่วยทดสอบเท่านั้น
```

