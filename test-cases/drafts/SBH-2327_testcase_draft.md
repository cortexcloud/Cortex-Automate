# Draft Test Structure — SBH-2327

> สถานะ: **สร้างใน Linear แล้ว (22 ธ.ค. 2026) · SBH Dev ผ่านครบ 6 TC + ลงผลแล้ว (Done on dev-x)** — EXE SBH-5385 → HPY SBH-5386 · UHP SBH-5387 · EDG SBH-5388 (ห้ามสร้างซ้ำ)
>   - TC 001–006 = SBH-5389 – 5394 (เรียงตามเลข) · assign Suchat · สร้างด้วยบัญชี Suchat (ผู้ใช้ตอบ "สร้างตามร่าง")
> - ก่อนสร้าง การ์ดยังไม่มี Sub-Issue / EXE / TC เดิม · ไม่มี PR ผูก (ผู้พัฒนาไม่ได้แก้โค้ด)
> - การ์ดไม่มี Acceptance Criteria → ถือเป็น **Draft Coverage** สร้างจาก Expected Result + ภาพในการ์ด + Comment ผู้พัฒนา
> - ชื่อ TC ไม่มี `[Required]` / `[Optional]` นำหน้า และ body ของ TC ใช้รูปแบบ SBH-1972 (ตามชุดล่าสุด SBH-4657 / 5038)
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 6 = **10 ใบ** (HPY 3 · UHP 1 · EDG 2)
> - **ผู้ใช้ยืนยันตามร่าง:** Env SBH Dev · QA Module : Activity · QA Sub-module / Feature : EMR (ค่าเดียวกับ SBH-2793) · Run Type RT (การ์ดบั๊ก)
> - ยังไม่ได้รันหน้าจอจริง — ชื่อเมนู / ปุ่มอิงจากภาพในการ์ด ภาพใน SBH-4798 (SBH Dev 9 ธ.ค.) และผลเทส SBH-2793

Requirement: SBH-2327 — [Bug][OPD] [Activity Tasklist] - Activity Tasklist แสดงข้อมูลไม่ถูกต้อง
URL: https://linear.app/cortexcloud/issue/SBH-2327
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: High · State: Ready for Testing · Cycle: ไม่มี
Labels: VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG
Assignee: Suchat Chancherngsilapakul → Scope / Version = V2.10.0 (จาก label)

สิ่งที่การ์ดกำหนด
1. Expected: ระบบแสดงข้อมูล Activity Tasklist ได้ถูกต้อง
2. Actual: Activity Tasklist แสดงข้อมูลไม่ถูกต้องเมื่อเทียบกับ Treatment Note — ภาพ: HN 6903493 (Dev-X) Treatment Note มี t1 (Coonary Agiography (CAG) สั่ง 21/05/2569) แต่รายการหัตถการไม่มี
3. ขั้นตอน: เลือกคนไข้ → แถบซ้าย → หัตถการ
4. Comment ผู้พัฒนา (31/10/2569): เป็นข้อมูลเก่า ไม่ใช่บั๊กของระบบปัจจุบัน — เดิมสร้างรายการหัตถการตอนบันทึก Order (ยังไม่ Sign) · ตั้งแต่ 24/06/2569 สร้างหลัง Sign เท่านั้น · Order ของ t1 ไม่เคย Sign · ทดสอบซ้ำบน Dev-X ด้วยข้อมูลใหม่แล้วตรงกัน

สิ่งที่เปลี่ยนไปหลังเปิดการ์ด (SBH-2793)
- บันทึกหัตถการใน EMR ไม่ได้แล้ว ต้องบันทึกใน App หัตถการหลัง Check-in · แผงหัตถการใน EMR อ่านอย่างเดียว
- SBH-2793 TC-001 / 003 / 004 / 014 เทสฝั่งรายการหัตถการบน SBH Dev แล้ว แต่**ไม่ได้เทียบกับหน้าต่าง Treatment Note** ซึ่งเป็นเรื่องของการ์ดนี้

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดงหัตถการที่บันทึกแล้วทั้งในรายการหัตถการและ Treatment Note | รายการหัตถการมีแถว การทำแผลแห้ง / แผลเย็บ · Treatment Note มีการ์ด การทำแผลแห้ง / แผลเย็บ ข้อความ "t1" |
| 002 | HPY | แสดงรายละเอียดหัตถการในรายการหัตถการตรงกับ Treatment Note | ค่าตรงกันทั้ง 2 หน้า: ชื่อหัตถการ · วันที่สั่ง · แพทย์ผู้สั่ง · หมายเหตุ · วันที่ / เวลาทำหัตถการ · ข้อความ Note |
| 003 | HPY | แสดงหัตถการครบทุกรายการตรงกับ Treatment Note เมื่อบันทึกหลายหัตถการ | รายการหัตถการมีครบทั้ง 3 รายการ · Treatment Note มีครบทั้ง 3 รายการ (t1 / t2 / t3) ไม่มีรายการที่อยู่หน้าเดียว |
| 004 | UHP | ไม่แสดงหัตถการที่ยังไม่ Sign Order ทั้งในรายการหัตถการและ Treatment Note | รายการหัตถการไม่มี ขูดรักษาแผล · Treatment Note ไม่มี ขูดรักษาแผล |
| 005 | EDG | แสดงหัตถการชนิดเดียวกันที่สั่งหลายครั้งครบทุกครั้งตรงกับ Treatment Note | รายการหัตถการมี การทำแผลแห้ง / แผลเย็บ 2 แถว · Treatment Note มี 2 การ์ด ข้อความ "ครั้งที่ 1" และ "ครั้งที่ 2" |
| 006 | EDG | แสดงค่าล่าสุดตรงกันทั้งรายการหัตถการและ Treatment Note หลังแก้บันทึกหัตถการ | รายการหัตถการแสดง Note "t1 แก้ไข" และเวลาทำหัตถการใหม่ · Treatment Note แสดง "t1 แก้ไข" และเวลาทำหัตถการใหม่ ตรงกัน |

| ข้อในการ์ด | TC |
|---|---|
| รายการหัตถการแสดงข้อมูลถูกต้องเมื่อเทียบกับ Treatment Note | 001, 002 |
| ภาพในการ์ด: "ข้อมูลแสดงไม่ครบ" (หลายรายการ / หัตถการเดียวกันซ้ำ) | 003, 005 |
| Comment ผู้พัฒนา: สร้างรายการหลัง Sign เท่านั้น | 004 |
| ความเสี่ยงเพิ่มเติม (ไม่มีในการ์ด) | 006 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- บัญชี User1 (Super_User) ตามการ์ด · ผู้ป่วย OPD ทดสอบที่ Visit เปิดอยู่ (ต้องเป็นข้อมูลใหม่ ห้ามใช้ Order ก่อน 24/06/2569)
- TC-002 / 006 ใช้ข้อมูลต่อจาก TC-001 · TC-006 แก้ค่าของ TC-001 จึงต้องรันหลัง TC-002
- TC-003 / 004 / 005 ใช้ผู้ป่วยแยกรายกัน เพื่อให้นับจำนวนรายการได้ชัด

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: **ข้อมูลเก่า** (Order ช่วง 19/05–24/06/2569 ที่ไม่เคย Sign เช่น t1 ของ HN 6903493) จะยังแสดงไม่ตรงกัน — ต้องแก้ข้อมูลหรือปล่อยไว้ · ใน Comment มีคำถาม "การ์ดนี้ยังควรที่จะแก้มั้ยครับ" ที่ยังไม่มีคนตอบ
2. Expected behavior: หัตถการที่ Sign แล้วแต่ยังไม่บันทึก ควรอยู่ใน Treatment Note หรือไม่ การ์ดไม่ระบุ — ภาพของผู้พัฒนาแสดงเฉพาะรายการที่บันทึกแล้ว (Open biopsy of brain ยังไม่บันทึก ไม่อยู่ใน Treatment Note) → ทุก TC จึงเทียบเฉพาะรายการที่บันทึกแล้ว
3. Expected behavior: หัตถการที่ยกเลิก Order แล้ว ต้องแสดงใน 2 หน้าอย่างไร การ์ดไม่ระบุ (ฝั่งรายการหัตถการมีบั๊ก SBH-4797 ค้างอยู่)
4. Validation: วันที่ทำหัตถการก่อนวันที่สั่ง — ในภาพมี t2 (ทำ 14/05 · สั่ง 20/05) แต่ CTXN-2501 กำหนดว่าต้องเลือกไม่ได้ จึงไม่ทำ TC
5. Edge cases: ตัวกรองวันที่ของ 2 หน้ายึดวันที่สั่งหรือวันที่ทำ การ์ดไม่ระบุ
6. Permission / role: การ์ดใช้ User1 เท่านั้น ไม่ระบุบัญชีแพทย์ / พยาบาล

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Run : Retest

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: Activity / EMR
- Requirement ที่อ้างอิง: SBH-2327 — [Bug][OPD] [Activity Tasklist] - Activity Tasklist แสดงข้อมูลไม่ถูกต้อง
- Environment: SBH Dev
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- รายการหัตถการใน EMR แสดงครบและตรงกับ Treatment Note (รายการเดียว / หลายรายการ / หัตถการเดิมซ้ำ)
- Order ที่ยังไม่ Sign ไม่แสดงทั้ง 2 หน้า
- แก้บันทึกหัตถการแล้วทั้ง 2 หน้าแสดงค่าล่าสุดตรงกัน

หมายเหตุ
- สร้างจาก Expected Result ของ requirement และ Comment ผู้พัฒนา (การ์ดไม่มี Acceptance Criteria)
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-2327-HPY - รายการหัตถการแสดงข้อมูลตรงกับ Treatment Note

Status: Ready for Testing · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2327-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Activity / EMR
- Requirement ที่อ้างอิง: SBH-2327 — [Bug][OPD] [Activity Tasklist] - Activity Tasklist แสดงข้อมูลไม่ถูกต้อง

วัตถุประสงค์
- ยืนยันว่าหัตถการที่ Sign Order และบันทึกแล้ว แสดงในรายการหัตถการของ EMR ครบและตรงกับ Treatment Note

ขอบเขต Requirement
- รายการหัตถการ (Activity Tasklist) แสดงข้อมูลถูกต้องเมื่อเทียบกับ Treatment Note

ความเสี่ยง
- หัตถการที่ทำแล้วหายจากรายการ แพทย์ / พยาบาลเข้าใจว่ายังไม่ได้ทำ
- ข้อมูล 2 หน้าไม่ตรงกัน ไม่รู้ว่าต้องเชื่อหน้าไหน

หมายเหตุ
- อิงตาม Expected Result ของ requirement และ Comment ผู้พัฒนา
```

### TC-SBH-2327-001 - แสดงหัตถการที่บันทึกแล้วทั้งในรายการหัตถการและ Treatment Note

Status: Not Run · Priority: High · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2327-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา: สั่ง ACT0004950 การทำแผลแห้ง / แผลเย็บ 1 รายการ > ส่งคำสั่ง (Sign)
2. App หัตถการ > ห้องหัตถการรวม: Check-in งานของผู้ป่วย (ถ้ายังไม่กำหนดห้อง ให้กำหนดห้องก่อน) > บันทึกหัตถการ ใส่ Treatment note "t1"
3. กลับมาที่ EMR > โหลดหน้าใหม่ > แถบซ้าย เมนู "หัตถการ" > กดปุ่ม "Treatment Note"

## Expected Result
- รายการหัตถการมีแถว การทำแผลแห้ง / แผลเย็บ
- Treatment Note มีการ์ด การทำแผลแห้ง / แผลเย็บ ข้อความ "t1"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: ทำตามขั้นที่ผู้พัฒนาทดสอบซ้ำ (สั่ง → Sign → บันทึก)
```

### TC-SBH-2327-002 - แสดงรายละเอียดหัตถการในรายการหัตถการตรงกับ Treatment Note

Status: Not Run · Priority: High · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2327-002
Case Type: Happy
Test Type: Functional

## Test Step
1. ใช้หัตถการที่บันทึกแล้วจาก TC-001
2. EMR > แถบซ้าย เมนู "หัตถการ" > จดค่าของแถว (เลื่อนตารางไปทางขวาให้ครบ · ชี้ไอคอน Note เพื่อดูข้อความ)
3. กดปุ่ม "Treatment Note" > เทียบค่าของการ์ดหัตถการเดียวกัน

## Expected Result
- ค่าตรงกันทั้ง 2 หน้า: ชื่อหัตถการ · วันที่สั่ง · แพทย์ผู้สั่ง · หมายเหตุ · วันที่ / เวลาทำหัตถการ · ข้อความ Note

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: รายการหัตถการแสดงวันที่สั่งที่หัวกลุ่ม และเวลาที่สั่งในแถว · Treatment Note แสดงเฉพาะวันที่สั่ง
```

### TC-SBH-2327-003 - แสดงหัตถการครบทุกรายการตรงกับ Treatment Note เมื่อบันทึกหลายหัตถการ

Status: Not Run · Priority: High · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2327-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา: สั่ง ACT0004950 การทำแผลแห้ง / แผลเย็บ · ACT0004939 การพ่นยาขยายหลอดลม · ACT0004970 การฉีดยา IM > ส่งคำสั่ง (Sign)
2. App หัตถการ > ห้องหัตถการรวม: Check-in งานของผู้ป่วย (ถ้ายังไม่กำหนดห้อง ให้กำหนดห้องก่อน) > บันทึกหัตถการครบทั้ง 3 รายการ ใส่ Treatment note "t1" / "t2" / "t3"
3. กลับมาที่ EMR > โหลดหน้าใหม่ > แถบซ้าย เมนู "หัตถการ" > กดปุ่ม "Treatment Note"

## Expected Result
- รายการหัตถการมีครบทั้ง 3 รายการ
- Treatment Note มีครบทั้ง 3 รายการ (t1 / t2 / t3) ไม่มีรายการที่อยู่หน้าเดียว

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: ตรงกับอาการ "ข้อมูลแสดงไม่ครบ" ในภาพของการ์ด
```

---

## TS-SBH-2327-UHP - Order หัตถการที่ยังไม่ Sign ไม่ทำให้ 2 หน้าแสดงไม่ตรงกัน

Status: Ready for Testing · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2327-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Activity / EMR
- Requirement ที่อ้างอิง: SBH-2327 — [Bug][OPD] [Activity Tasklist] - Activity Tasklist แสดงข้อมูลไม่ถูกต้อง

วัตถุประสงค์
- ยืนยันว่าสาเหตุที่ผู้พัฒนาระบุ (รายการหัตถการถูกสร้างตั้งแต่ยังไม่ Sign) ไม่เกิดกับข้อมูลใหม่

ขอบเขต Requirement
- ระบบสร้างรายการหัตถการหลัง Sign Order เท่านั้น (Comment ผู้พัฒนา 31/10/2569)

ความเสี่ยง
- Order ที่ยังไม่ Sign ไปอยู่ใน Treatment Note แต่ไม่อยู่ในรายการหัตถการ = อาการเดิมของการ์ด

หมายเหตุ
- อิงตาม Expected Result ของ requirement และ Comment ผู้พัฒนา
```

### TC-SBH-2327-004 - ไม่แสดงหัตถการที่ยังไม่ Sign Order ทั้งในรายการหัตถการและ Treatment Note

Status: Not Run · Priority: High · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2327-004
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา: เพิ่ม ACT0004776 ขูดรักษาแผล ลงตะกร้า > ไม่กดส่งคำสั่ง (ไม่ Sign)
2. โหลดหน้าใหม่ > แถบซ้าย เมนู "หัตถการ" > ดูรายการหัตถการ
3. กดปุ่ม "Treatment Note"

## Expected Result
- รายการหัตถการไม่มี ขูดรักษาแผล
- Treatment Note ไม่มี ขูดรักษาแผล

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: มาจากสาเหตุที่ผู้พัฒนาระบุใน Comment · เทคนิค: State Transition — Order ยังไม่ Sign
```

---

## TS-SBH-2327-EDG - รายการหัตถการตรงกับ Treatment Note เมื่อสั่งหัตถการเดิมซ้ำหรือแก้บันทึก

Status: Ready for Testing · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2327-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Activity / EMR
- Requirement ที่อ้างอิง: SBH-2327 — [Bug][OPD] [Activity Tasklist] - Activity Tasklist แสดงข้อมูลไม่ถูกต้อง

วัตถุประสงค์
- ยืนยันว่าข้อมูล 2 หน้ายังตรงกันในกรณีใกล้เคียงกับที่พบในการ์ด

ขอบเขต Requirement
- รายการหัตถการ (Activity Tasklist) แสดงข้อมูลถูกต้องเมื่อเทียบกับ Treatment Note

ความเสี่ยง
- หัตถการชื่อเดียวกันหลายครั้งแสดงไม่ครบ (ในการ์ดเป็น Coonary Agiography (CAG) ซ้ำหลายครั้ง แล้วขาด t1)
- แก้บันทึกแล้วหน้าหนึ่งยังแสดงค่าเก่า

หมายเหตุ
- อิงตาม Expected Result ของ requirement และ Comment ผู้พัฒนา
```

### TC-SBH-2327-005 - แสดงหัตถการชนิดเดียวกันที่สั่งหลายครั้งครบทุกครั้งตรงกับ Treatment Note

Status: Not Run · Priority: High · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2327-005
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา: สั่ง ACT0004950 การทำแผลแห้ง / แผลเย็บ > ส่งคำสั่ง (Sign) > สั่งรายการเดิมอีกครั้ง > ส่งคำสั่ง (Sign)
2. App หัตถการ > ห้องหัตถการรวม: Check-in งานของผู้ป่วย (ถ้ายังไม่กำหนดห้อง ให้กำหนดห้องก่อน) > บันทึกหัตถการทั้ง 2 ครั้ง ใส่ Treatment note "ครั้งที่ 1" / "ครั้งที่ 2"
3. กลับมาที่ EMR > โหลดหน้าใหม่ > แถบซ้าย เมนู "หัตถการ" > กดปุ่ม "Treatment Note"

## Expected Result
- รายการหัตถการมี การทำแผลแห้ง / แผลเย็บ 2 แถว
- Treatment Note มี 2 การ์ด ข้อความ "ครั้งที่ 1" และ "ครั้งที่ 2"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: ในการ์ดเป็นหัตถการเดียวกันสั่งคนละวัน · TC นี้สั่งคนละ Order ในวันเดียวกัน เพื่อให้ทดสอบจบในรอบเดียว
```

### TC-SBH-2327-006 - แสดงค่าล่าสุดตรงกันทั้งรายการหัตถการและ Treatment Note หลังแก้บันทึกหัตถการ

Status: Not Run · Priority: Medium · Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · SBH UAT D3 - EMR · 🐞 BUG) + QA › Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2327-006
Case Type: Edge
Test Type: Functional

## Test Step
1. ใช้หัตถการที่บันทึกแล้วจาก TC-001 (Treatment note "t1")
2. App หัตถการ: เปิดบันทึกหัตถการของรายการเดิม > แก้ Treatment note เป็น "t1 แก้ไข" และแก้เวลาทำหัตถการ > บันทึก
3. กลับมาที่ EMR > โหลดหน้าใหม่ > แถบซ้าย เมนู "หัตถการ" > กดปุ่ม "Treatment Note"

## Expected Result
- รายการหัตถการแสดง Note "t1 แก้ไข" และเวลาทำหัตถการใหม่
- Treatment Note แสดง "t1 แก้ไข" และเวลาทำหัตถการใหม่ ตรงกัน

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: ต้องโหลดหน้า EMR ใหม่ก่อนดูผล (EMR ที่เปิดค้างไม่อัปเดตเอง = SBH-4798 สถานะ Canceled) · ไม่มีในการ์ด เพิ่มเพราะเสี่ยงที่ 2 หน้าแสดงคนละค่า
```
