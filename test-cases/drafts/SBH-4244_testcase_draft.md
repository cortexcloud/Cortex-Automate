# Draft Test Structure — SBH-4244

> สถานะ: **สร้างใน Linear แล้ว**
> - **สร้างใน Linear แล้ว 18 พ.ย. 2026** — EXE SBH-4300 / TS-HPY SBH-4302 (TC-001–019 = SBH-4303–4322 ยกเว้น 4310) / TS-EDG SBH-4323 (TC-020–026 = SBH-4324–4330) · connector เป็น Nawin (Win) · assign Suchat · ห้ามสร้างซ้ำ
> - แยกจากไฟล์ร่างรวม `SBH-4246_testcase_draft.md` (EXE 3) เมื่อ 18 พ.ย. 2026 — เนื้อหาเหมือนกัน ถ้าแก้ต้องแก้ทั้ง 2 ไฟล์
> - เทียบกับการ์ดล่าสุดแล้ว (การ์ดแก้ล่าสุด 18 พ.ย. 14:40 · ร่างเขียนหลังจากนั้น) · ยังไม่มี Sub-issue ใต้ SBH-4244 ใน Linear
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 26 = 29 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT · Version 2.10.0 (label VERSION 2.10.0 ของการ์ด) · Env Dev-X / SBH Prod
> - Label: ใช้ชุดเดียวกับการ์ดแม่ SBH-4246 (🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈) + QA Module : ER + QA Sub-module / Feature : Queue
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat · Project: [SBH] ER
> - ยังไม่ได้สำรวจหน้าจอ Dev-X — การ์ดสถานะ In Review (PR cortex-api #3311 · cortex-ui #3005) · cortex-ui ต้องรอ SBH-4243 merge ก่อน

Requirement: SBH-4244 — [ER][ER Patient List] - เพิ่มคอลัมน์ "LOS" ในหน้ารายการผู้ป่วย ER
URL: https://linear.app/cortexcloud/issue/SBH-4244
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: In Review
Labels: VERSION 2.10.0 · Assignee: jetsadaporn (Dew) · Parent: SBH-4246 · คอมเมนต์: ไม่มี · Relations: ไม่มี

## AC → TC

| Acceptance | TC |
|---|---|
| 1 รอคัดกรอง LOS เดินจาก arrival | 001 |
| 2 รอตรวจ ESI 3: list ไม่มีแท็ก · บอร์ดรอ + เกินเป้าหมาย | 002 · 003 |
| 3 กำลังตรวจ / รอจำหน่าย / รอเตียง LOS ยังเดิน | 004 · 005 · 006 |
| 4 รับเป็นผู้ป่วยใน หยุดที่ได้เตียงครั้งแรก / SSB · ตรง ER Summary | 007 · 008 · 020 |
| 5 จำหน่าย / ส่งคลินิกอื่น | 009 · 010 |
| 6 เสร็จสิ้นไม่ยืนยันจำหน่าย หยุดที่ปิด Visit | 011 |
| 7 รอเตียงที่ปิด Visit แล้ว LOS ยังเดิน | 021 |
| 8 แท็บยกเลิก - | 012 |
| 9 sort LOS · แถว - อยู่ท้าย | 015 · 016 |
| 10 บอร์ดรูปแบบเวลาใหม่ · เงื่อนไขเดิม | 003 · 018 · 019 |
| cortex-ui: ตำแหน่ง / ค่าเริ่มต้น / ซ่อน / sort เริ่มต้น | 013 · 014 · 017 · 022 |
| รูปแบบเวลา | 023 · 024 · 025 · 026 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบ LOS ของผู้ป่วยรอคัดกรองนับจากเวลามาถึง | LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นเมื่อเวลาผ่านไป |
| 002 | HPY | ตรวจสอบ LOS ของผู้ป่วยรอตรวจนับจากเวลามาถึงโดยไม่มีแท็กเกินเป้าหมาย | LOS นับจากเวลามาถึง (ไม่ใช่เวลาคัดกรอง) · แสดงเฉพาะตัวเลข · ไม่มีคำนำหน้าและแท็ก "เกินเป้าหมาย" |
| 003 | HPY | ตรวจสอบการ์ดบนบอร์ดของผู้ป่วยรอตรวจยังนับเวลารอจากเวลาคัดกรองพร้อมแท็กเกินเป้าหมาย | การ์ดแสดง "รอ X ชม. Y นาที" นับจากเวลาคัดกรอง · "เกินเป้าหมาย …" = เวลารอ − เป้า ESI · ค่าบนการ์ดน้อยกว่า LOS บนรายการเท่ากับช่วงมาถึง → คัดกรอง |
| 004 | HPY | ตรวจสอบ LOS ของผู้ป่วยกำลังตรวจยังนับต่อ | LOS นับจากเวลามาถึงและยังเดิน |
| 005 | HPY | ตรวจสอบ LOS ของผู้ป่วยรอจำหน่ายยังนับต่อ | LOS นับจากเวลามาถึงและยังเดิน |
| 006 | HPY | ตรวจสอบ LOS ของผู้ป่วยรอเตียงยังนับต่อ | LOS นับจากเวลามาถึงและยังเดิน |
| 007 | HPY | ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในหยุดที่เวลาได้เตียงครั้งแรก | แท็บรับเป็นผู้ป่วยใน LOS = เวลาได้เตียงครั้งแรก − เวลามาถึง · ค่าไม่เปลี่ยนเมื่อเวลาผ่านไป |
| 008 | HPY | ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในตรงกับเวลาออกจาก ER ในหน้า ER Summary | LOS ตรงกับช่วงเวลามาถึง → เวลาออกจาก ER ในหน้า ER Summary |
| 009 | HPY | ตรวจสอบ LOS ของผู้ป่วยจำหน่ายหยุดที่เวลายืนยันจำหน่าย | แท็บจำหน่าย LOS = เวลายืนยันจำหน่าย − เวลามาถึง · ค่าไม่เปลี่ยน |
| 010 | HPY | ตรวจสอบ LOS ของผู้ป่วยส่งคลินิกอื่นหยุดที่เวลาส่งคลินิก | แท็บส่งคลินิกอื่น LOS = เวลาส่งคลินิก − เวลามาถึง · ค่าไม่เปลี่ยน |
| 011 | HPY | ตรวจสอบ LOS ของผู้ป่วยเสร็จสิ้นที่ไม่ได้ยืนยันจำหน่ายหยุดที่เวลาปิด Visit | แท็บเสร็จสิ้น LOS = เวลาปิด Visit − เวลามาถึง · ค่าไม่เปลี่ยน |
| 012 | HPY | ตรวจสอบ LOS ของผู้ป่วยในแท็บยกเลิกแสดงเป็นขีด | แท็บยกเลิก LOS แสดง "-" |
| 013 | HPY | ตรวจสอบคอลัมน์ LOS แสดงเป็นค่าเริ่มต้นและอยู่หน้าคอลัมน์สถานะ | มีคอลัมน์ LOS โดยไม่ต้องตั้งค่า · อยู่ติดหน้าคอลัมน์ สถานะ |
| 014 | HPY | ซ่อนคอลัมน์ LOS จากการตั้งค่าคอลัมน์ | เอาติ๊ก LOS ออกแล้วคอลัมน์หายจากตาราง · ติ๊กกลับแล้วแสดงอีกครั้ง |
| 015 | HPY | เรียงคอลัมน์ LOS จากน้อยไปมากโดยแถวขีดอยู่ท้าย | แถวเรียง LOS น้อย → มาก · แถว "-" อยู่ท้ายสุด |
| 016 | HPY | เรียงคอลัมน์ LOS จากมากไปน้อยโดยแถวขีดอยู่ท้าย | แถวเรียง LOS มาก → น้อย · แถว "-" อยู่ท้ายสุด |
| 017 | HPY | ตรวจสอบรายการผู้ป่วย ER ยังเรียงเริ่มต้นตาม ESI แล้วตามคิว | เปิดหน้าใหม่เรียง ESI → คิว ตามเดิม · หัว LOS ไม่อยู่ในสถานะเรียง |
| 018 | HPY | ตรวจสอบการ์ดบนบอร์ดแสดงเวลารอคัดกรองตามรูปแบบเวลาใหม่ | เวลารอคัดกรองแสดงแบบ "Y นาที" / "X ชม. Y นาที" / "< 1 นาที" · ไม่มีวินาที (ไม่ใช่ mm:ss) |
| 019 | HPY | ตรวจสอบการ์ดบนบอร์ดแสดงเวลารอเตียงตามรูปแบบเวลาใหม่ | "รอเตียงมาแล้ว" แสดงแบบ "Y นาที" / "X ชม. Y นาที" · นับจากเวลาขอ Admit · ไม่มีวินาที |
| 020 | EDG | ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในที่ปิด Visit ขณะ Admission ยังเปิดหยุดที่เวลาปิด Visit | LOS = เวลาปิด Visit − เวลามาถึง · ค่าไม่เปลี่ยน |
| 021 | EDG | ตรวจสอบ LOS ของผู้ป่วยรอเตียงที่ปิด Visit แล้วยังนับต่อ | LOS ยังเดิน (ไม่หยุดที่เวลาปิด Visit) |
| 022 | EDG | ตรวจสอบผู้ใช้ที่เคยตั้งค่าคอลัมน์ไว้เห็นคอลัมน์ LOS | คอลัมน์ที่ตั้งไว้เดิมคงอยู่ · มีคอลัมน์ LOS เพิ่มหน้าคอลัมน์สถานะ |
| 023 | EDG | แสดง LOS เป็น < 1 นาที เมื่อผู้ป่วยมาถึงยังไม่ถึง 1 นาที | LOS แสดง "< 1 นาที" |
| 024 | EDG | แสดง LOS เป็นนาทีเมื่อผู้ป่วยอยู่ใน ER ยังไม่ถึง 1 ชั่วโมง | LOS แสดง "Y นาที" · ไม่มีชั่วโมงและวินาที |
| 025 | EDG | แสดง LOS เป็นชั่วโมงและนาทีเมื่อผู้ป่วยอยู่ใน ER ตั้งแต่ 1 ชั่วโมง | LOS แสดง "X ชม. Y นาที" · ไม่มีวินาที |
| 026 | EDG | แสดง LOS เกิน 24 ชั่วโมงเป็นจำนวนชั่วโมงโดยไม่มีหน่วยวัน | LOS แสดงเช่น "26 ชม. 10 นาที" · ไม่มีคำว่า วัน |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- SBH-4243 กับ SBH-4244 เขียนสถานะ "รอจำหน่าย" ไม่ตรงกัน: 4243 = "แสดงเหมือนเดิม" · 4244 = "กำลังตรวจ / รอจำหน่าย: ไม่แสดง (SBH-4243)" → TC ชุดนี้ไม่ได้ตรวจเวลารอบนการ์ดรอจำหน่าย
- แท็บไหนที่แถว "-" ปนกับแถวมีค่า (ใช้ตรวจ TC-015 / 016) — แท็บยกเลิกมีแต่ "-"

**validation** — ไม่มีในการ์ด

**error handling** — ไม่มีในการ์ด

**permission / role** — ไม่มีในการ์ด

**edge cases**
- Reopen Visit ทำให้ LOS นับต่อ — การ์ดเขียนเป็นข้อจำกัดที่รู้แล้ว ไม่ทำ TC
- ผู้ป่วยมาถึงก่อนเที่ยงคืน LOS ข้ามวัน (ครอบด้วย TC-026 ถ้าใช้ผู้ป่วยค้างข้ามวัน)

## ข้อมูลตั้งต้นที่ต้องเตรียม

- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น · SBH Prod ใช้ผู้ป่วยทดสอบตามที่ผู้ใช้สั่ง
- user ที่ดูบอร์ด / รายการ ER
- **ผู้ป่วยครบทุกสถานะ**: รอคัดกรอง · รอตรวจ (ESI 3 คัดกรองแล้วเกินเป้า) · กำลังตรวจ · รอจำหน่าย · รอเตียง · รับเป็นผู้ป่วยใน (ได้เตียงแล้ว) · จำหน่าย · ส่งคลินิกอื่น · เสร็จสิ้น (ปิด Visit โดยไม่ยืนยันจำหน่าย) · ยกเลิก · SSB (ปิด Visit ขณะ Admission ยังเปิด) · รอเตียงที่ปิด Visit แล้ว · ผู้ป่วยอยู่ ER เกิน 24 ชม.

---

# EXE 3 — SBH-4244

## EXE - CT - 2.10.0  (parent: SBH-4244)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Queue, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — รายการผู้ป่วย ER (มุมมองรายการ) / บอร์ด ER
- Requirement ที่อ้างอิง: SBH-4244 — [ER][ER Patient List] - เพิ่มคอลัมน์ "LOS" ในหน้ารายการผู้ป่วย ER
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ค่า LOS ตามสถานะผู้ป่วย (ยังเดิน / หยุด / ขีด) และตรงกับเวลาออกจาก ER ในหน้า ER Summary
- ตำแหน่ง / ค่าเริ่มต้น / การซ่อน / การเรียงของคอลัมน์ LOS
- รูปแบบเวลาใหม่ทั้งรายการและการ์ดบนบอร์ด · เวลารอบนบอร์ดใช้เงื่อนไขเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- นอก scope ตามการ์ด: เงื่อนไขเวลารอบนการ์ด · ลำดับคิวในโซน · คอลัมน์เวลารอ / เวลารับเข้า · รายงานคุณภาพ ER · Reopen Visit
- ต้องรอ SBH-4243 ขึ้นก่อน (Dependency ในการ์ด)
```

## TS-SBH-4244-HPY - คอลัมน์ LOS ในรายการผู้ป่วย ER นับตามสถานะผู้ป่วยและเรียงได้

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4244-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — รายการผู้ป่วย ER / บอร์ด ER
- Requirement ที่อ้างอิง: SBH-4244 — [ER][ER Patient List] - เพิ่มคอลัมน์ "LOS" ในหน้ารายการผู้ป่วย ER

วัตถุประสงค์
- ยืนยันว่าคอลัมน์ LOS นับจากเวลามาถึงถึงเวลาออกจาก ER ตามสถานะผู้ป่วย แสดงเป็นค่าเริ่มต้น ซ่อน / เรียงได้ และการ์ดบนบอร์ดใช้รูปแบบเวลาใหม่

ขอบเขต Requirement
- Acceptance ข้อ 1–10 · cortex-ui คอลัมน์ LOS · รูปแบบเวลา

ความเสี่ยง
- แพทย์ไม่รู้ว่าผู้ป่วยอยู่ ER นานแค่ไหน (เสี่ยงโดน complain)
- LOS ไม่ตรงกับเวลาออกจาก ER ในหน้า ER Summary
- การเพิ่มคอลัมน์ทำให้ sort เริ่มต้นหรือเวลารอบนบอร์ดเปลี่ยน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ค่า LOS ที่คาดหวัง = คำนวณจากเวลามาถึง / เวลาออกจาก ER ของผู้ป่วยรายนั้น (ดูในหน้า ER Summary) · ยอมคลาด ±1 นาทีจากเวลาที่เปิดดู
- ผู้ป่วยแต่ละสถานะดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-4244-001 - ตรวจสอบ LOS ของผู้ป่วยรอคัดกรองนับจากเวลามาถึง

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยรอคัดกรอง > จดค่า LOS และเวลามาถึงของผู้ป่วย
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 1
```

### TC-SBH-4244-002 - ตรวจสอบ LOS ของผู้ป่วยรอตรวจนับจากเวลามาถึงโดยไม่มีแท็กเกินเป้าหมาย

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยรอตรวจ (ESI 3 คัดกรองแล้วรอเกินเป้า)
3. จดเวลามาถึงและเวลาคัดกรอง > ดูค่า LOS

## Expected Result
LOS นับจากเวลามาถึง (ไม่ใช่เวลาคัดกรอง) · แสดงเฉพาะตัวเลข เช่น "3 ชม. 40 นาที" · ไม่มีคำนำหน้า และไม่มีแท็ก "เกินเป้าหมาย"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 2 (ส่วนรายการ)
```

### TC-SBH-4244-003 - ตรวจสอบการ์ดบนบอร์ดของผู้ป่วยรอตรวจยังนับเวลารอจากเวลาคัดกรองพร้อมแท็กเกินเป้าหมาย

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > มุมมอง บอร์ด
2. ดูการ์ดผู้ป่วยรายเดียวกับ TC-002 (รอตรวจ ESI 3 เกินเป้า)
3. เทียบกับค่า LOS ของผู้ป่วยรายเดียวกันในมุมมองรายการ

## Expected Result
การ์ดแสดง "รอ X ชม. Y นาที" นับจากเวลาคัดกรอง · แสดง "เกินเป้าหมาย …" = เวลารอ − เป้า ESI 3 (30 นาที) · เวลารอบนการ์ดน้อยกว่า LOS บนรายการเท่ากับช่วงเวลามาถึง → คัดกรอง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 2 (ส่วนบอร์ด) · ตัวอย่างในการ์ด: มาถึง 3 ชม. 40 นาที คัดกรองหลังมาถึง 10 นาที → รายการ "3 ชม. 40 นาที" · บอร์ด "รอ 3 ชม. 30 นาที" + "เกินเป้าหมาย 3 ชม."
```

### TC-SBH-4244-004 - ตรวจสอบ LOS ของผู้ป่วยกำลังตรวจยังนับต่อ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยกำลังตรวจ > จดค่า LOS และเวลามาถึง
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 3
```

### TC-SBH-4244-005 - ตรวจสอบ LOS ของผู้ป่วยรอจำหน่ายยังนับต่อ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ รอจำหน่าย
2. หาแถวผู้ป่วยรอจำหน่าย > จดค่า LOS และเวลามาถึง
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 3
```

### TC-SBH-4244-006 - ตรวจสอบ LOS ของผู้ป่วยรอเตียงยังนับต่อ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยรอเตียง (ขอ Admit แล้ว ยังไม่ได้เตียง · Visit ยังเปิด) > จดค่า LOS และเวลามาถึง
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 3
```

### TC-SBH-4244-007 - ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในหยุดที่เวลาได้เตียงครั้งแรก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ รับเป็นผู้ป่วยใน
2. หาแถวผู้ป่วยที่ได้เตียงแล้ว > จดค่า LOS · เวลามาถึง · เวลาได้เตียงครั้งแรก
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาได้เตียงครั้งแรก − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 4
```

### TC-SBH-4244-008 - ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในตรงกับเวลาออกจาก ER ในหน้า ER Summary

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Integration + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-008
Case Type: Happy
Test Type: Integration

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ รับเป็นผู้ป่วยใน
2. จดค่า LOS ของผู้ป่วยรายเดียวกับ TC-007
3. เปิดหน้า ER Summary ของผู้ป่วยรายเดิม > จดเวลามาถึงและเวลาออกจาก ER

## Expected Result
LOS บนรายการ = เวลาออกจาก ER − เวลามาถึง ตามหน้า ER Summary

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 4 ("ตรงกับเวลาออกจาก ER ในหน้า ER Summary")
```

### TC-SBH-4244-009 - ตรวจสอบ LOS ของผู้ป่วยจำหน่ายหยุดที่เวลายืนยันจำหน่าย

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ จำหน่าย
2. หาแถวผู้ป่วยที่ยืนยันจำหน่ายแล้ว > จดค่า LOS · เวลามาถึง · เวลายืนยันจำหน่าย
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลายืนยันจำหน่าย − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 5
```

### TC-SBH-4244-010 - ตรวจสอบ LOS ของผู้ป่วยส่งคลินิกอื่นหยุดที่เวลาส่งคลินิก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ ส่งคลินิกอื่น
2. หาแถวผู้ป่วยที่ส่งคลินิกอื่นแล้ว > จดค่า LOS · เวลามาถึง · เวลาส่งคลินิก
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาส่งคลินิก − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 5
```

### TC-SBH-4244-011 - ตรวจสอบ LOS ของผู้ป่วยเสร็จสิ้นที่ไม่ได้ยืนยันจำหน่ายหยุดที่เวลาปิด Visit

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ เสร็จสิ้น
2. หาแถวผู้ป่วยที่ปิด Visit โดยไม่ได้ยืนยันจำหน่าย (ไม่มี Admission) > จดค่า LOS · เวลามาถึง · เวลาปิด Visit
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปิด Visit − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 6
```

### TC-SBH-4244-012 - ตรวจสอบ LOS ของผู้ป่วยในแท็บยกเลิกแสดงเป็นขีด

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ ยกเลิก
2. ดูค่า LOS ของแถวผู้ป่วยที่ยกเลิก

## Expected Result
LOS แสดง "-"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 8
```

### TC-SBH-4244-013 - ตรวจสอบคอลัมน์ LOS แสดงเป็นค่าเริ่มต้นและอยู่หน้าคอลัมน์สถานะ

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-013
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user ER ที่ไม่เคยตั้งค่าคอลัมน์ > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. ดูหัวคอลัมน์ของตาราง

## Expected Result
มีคอลัมน์ "LOS" โดยไม่ต้องตั้งค่า · อยู่ติดหน้าคอลัมน์ "สถานะ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: cortex-ui ข้อ "วางไว้หน้าคอลัมน์ สถานะ และแสดงเป็นค่าเริ่มต้น" · ล้างค่าที่ตั้งไว้ด้วยปุ่ม คืนค่าเริ่มต้น ได้
```

### TC-SBH-4244-014 - ซ่อนคอลัมน์ LOS จากการตั้งค่าคอลัมน์

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-014
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. กดปุ่ม คอลัมน์ > เอาติ๊ก LOS ออก > คลิกพื้นที่ว่างปิดแผง
3. กดปุ่ม คอลัมน์ > ติ๊ก LOS กลับ

## Expected Result
เอาติ๊กออกแล้วคอลัมน์ LOS หายจากตาราง · ติ๊กกลับแล้วคอลัมน์ LOS แสดงอีกครั้ง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: cortex-ui ข้อ "ซ่อนได้จาก column settings"
```

### TC-SBH-4244-015 - เรียงคอลัมน์ LOS จากน้อยไปมากโดยแถวขีดอยู่ท้าย

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-015
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บที่มีทั้งแถวมีค่า LOS และแถว "-"
2. กดหัวคอลัมน์ LOS จนเรียงน้อยไปมาก
3. ไล่ดูค่า LOS ทุกแถว (ทุกหน้า)

## Expected Result
แถวเรียงตาม LOS น้อย → มาก · แถว "-" อยู่ท้ายสุด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 9 · แท็บที่มีแถว "-" ปนต้องยืนยันก่อนรัน (Requirement gap)
```

### TC-SBH-4244-016 - เรียงคอลัมน์ LOS จากมากไปน้อยโดยแถวขีดอยู่ท้าย

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-016
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บเดียวกับ TC-015
2. กดหัวคอลัมน์ LOS จนเรียงมากไปน้อย
3. ไล่ดูค่า LOS ทุกแถว (ทุกหน้า)

## Expected Result
แถวเรียงตาม LOS มาก → น้อย · แถว "-" อยู่ท้ายสุด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 9
```

### TC-SBH-4244-017 - ตรวจสอบรายการผู้ป่วย ER ยังเรียงเริ่มต้นตาม ESI แล้วตามคิว

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-017
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ (เปิดใหม่ ไม่กดเรียงคอลัมน์ใด)
2. ไล่ดู ESI และคิวของทุกแถว

## Expected Result
แถวเรียง ESI น้อย → มาก แล้วตามคิว เหมือนก่อนเพิ่มคอลัมน์ LOS · หัว LOS ไม่อยู่ในสถานะเรียง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: cortex-ui ข้อ "ไม่เปลี่ยน sort เริ่มต้น ESI → คิว"
```

### TC-SBH-4244-018 - ตรวจสอบการ์ดบนบอร์ดแสดงเวลารอคัดกรองตามรูปแบบเวลาใหม่

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-018
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > มุมมอง บอร์ด
2. ดูเวลารอบนการ์ดผู้ป่วยรอคัดกรองในคอลัมน์ Triage

## Expected Result
เวลารอคัดกรองแสดงแบบ "Y นาที" / "X ชม. Y นาที" (หรือ "< 1 นาที") นับจากเวลามาถึง · ไม่มีวินาที (ไม่ใช่ mm:ss)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 10 · รูปแบบเวลา "บนบอร์ดใช้กับ รอคัดกรอง"
```

### TC-SBH-4244-019 - ตรวจสอบการ์ดบนบอร์ดแสดงเวลารอเตียงตามรูปแบบเวลาใหม่

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-019
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > มุมมอง บอร์ด
2. ดูเวลาบนการ์ดผู้ป่วยรอเตียงในคอลัมน์ ED Boarding

## Expected Result
"รอเตียงมาแล้ว" แสดงแบบ "Y นาที" / "X ชม. Y นาที" นับจากเวลาขอ Admit · ไม่มีวินาที

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 10 · รูปแบบเวลา "บนบอร์ดใช้กับ รอเตียงมาแล้ว"
```

## TS-SBH-4244-EDG - LOS กรณีพิเศษของ Admission / การตั้งค่าคอลัมน์ / ค่าขอบของรูปแบบเวลา

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4244-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — รายการผู้ป่วย ER
- Requirement ที่อ้างอิง: SBH-4244 — [ER][ER Patient List] - เพิ่มคอลัมน์ "LOS" ในหน้ารายการผู้ป่วย ER

วัตถุประสงค์
- ยืนยัน LOS กรณีปิด Visit ขณะ Admission ยังเปิด / รอเตียงที่ปิด Visit แล้ว · ผู้ใช้ที่เคยตั้งค่าคอลัมน์ · รูปแบบเวลาที่ค่าขอบ (< 1 นาที / 1 ชม. / 24 ชม.)

ขอบเขต Requirement
- cortex-api: SSB · รอเตียงแต่ Visit ปิดแล้ว (SBH-3931)
- cortex-ui: ผู้ใช้ที่เคยตั้งค่าคอลัมน์ไว้ก็เห็นคอลัมน์ใหม่
- รูปแบบเวลา: < 1 นาที · ไม่แสดงวินาที · เกิน 24 ชม. ไม่มีหน่วยวัน
- Acceptance ข้อ 4 (กรณี SSB) · ข้อ 7

ความเสี่ยง
- LOS หยุดผิดจุดในกรณีที่ Visit กับ Admission ปิดไม่พร้อมกัน
- ผู้ใช้เดิมไม่เห็นคอลัมน์ใหม่เพราะค่าที่จำไว้ในเครื่อง
- รูปแบบเวลาผิดที่ค่าขอบ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ค่าขอบ < 1 นาที / 1 ชม. / 24 ชม. มาจากหัวข้อรูปแบบเวลาในการ์ด
```

### TC-SBH-4244-020 - ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในที่ปิด Visit ขณะ Admission ยังเปิดหยุดที่เวลาปิด Visit

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-020
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ รับเป็นผู้ป่วยใน
2. หาแถวผู้ป่วยที่ปิด Visit แล้วขณะ Admission ยังเปิด (SSB) > จดค่า LOS · เวลามาถึง · เวลาปิด Visit
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปิด Visit − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 4 (กรณี SSB) · cortex-api "visit completed ขณะที่ admission ยังเปิดอยู่"
```

### TC-SBH-4244-021 - ตรวจสอบ LOS ของผู้ป่วยรอเตียงที่ปิด Visit แล้วยังนับต่อ

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-021
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยรอเตียงที่ปิด Visit แล้ว > จดค่า LOS และเวลามาถึง
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป (ไม่หยุดที่เวลาปิด Visit)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 7 · กรณี SBH-3931
```

### TC-SBH-4244-022 - ตรวจสอบผู้ใช้ที่เคยตั้งค่าคอลัมน์ไว้เห็นคอลัมน์ LOS

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-022
Case Type: Edge
Test Type: Functional

## Test Step
1. ก่อน deploy: Login ด้วย user ER > มุมมอง รายการ > ปุ่ม คอลัมน์ > ซ่อนบางคอลัมน์ / ย้ายลำดับไว้
2. หลัง deploy: Login ด้วย user เดิมบนเครื่องเดิม > มุมมอง รายการ
3. ดูหัวคอลัมน์ของตาราง

## Expected Result
คอลัมน์ที่ตั้งไว้เดิมยังคงอยู่ · มีคอลัมน์ "LOS" เพิ่มติดหน้าคอลัมน์ "สถานะ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: cortex-ui ข้อ "ผู้ใช้ที่เคยตั้งค่าคอลัมน์ไว้ก็เห็นคอลัมน์ใหม่" · ค่าตั้งคอลัมน์จำไว้ในเครื่อง (ไม่ใช่ server) ต้องใช้เครื่องเดิม · ถ้า deploy ไปแล้วก่อนเตรียม ให้ตั้งค่าแบบไม่มี LOS ไม่ได้ → ติด Blocked
```

### TC-SBH-4244-023 - แสดง LOS เป็น < 1 นาที เมื่อผู้ป่วยมาถึงยังไม่ถึง 1 นาที

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-023
Case Type: Edge
Test Type: UIUX

## Test Step
1. ลงทะเบียนผู้ป่วย ER รายใหม่
2. ภายใน 1 นาทีหลังลงทะเบียน: เมนู ห้องฉุกเฉิน > มุมมอง รายการ > ดูค่า LOS ของผู้ป่วยรายนั้น

## Expected Result
LOS แสดง "< 1 นาที"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: รูปแบบเวลา "ยังไม่ถึง 1 นาที" · เทคนิค: BVA — ขอบล่าง 1 นาที
```

### TC-SBH-4244-024 - แสดง LOS เป็นนาทีเมื่อผู้ป่วยอยู่ใน ER ยังไม่ถึง 1 ชั่วโมง

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-024
Case Type: Edge
Test Type: UIUX

## Test Step
1. เมนู ห้องฉุกเฉิน > มุมมอง รายการ
2. ดูค่า LOS ของผู้ป่วยที่มาถึงไม่ถึง 1 ชั่วโมง (เช่น 50–59 นาที)

## Expected Result
LOS แสดง "Y นาที" · ไม่มีหน่วยชั่วโมงและวินาที

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: รูปแบบเวลา "Y นาที" · เทคนิค: BVA — ต่ำกว่าขอบ 1 ชม.
```

### TC-SBH-4244-025 - แสดง LOS เป็นชั่วโมงและนาทีเมื่อผู้ป่วยอยู่ใน ER ตั้งแต่ 1 ชั่วโมง

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-025
Case Type: Edge
Test Type: UIUX

## Test Step
1. เมนู ห้องฉุกเฉิน > มุมมอง รายการ
2. ดูค่า LOS ของผู้ป่วยที่มาถึงตั้งแต่ 1 ชั่วโมง (เช่น 1 ชม. 0–10 นาที)

## Expected Result
LOS แสดง "X ชม. Y นาที" · ไม่มีวินาที

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: รูปแบบเวลา "X ชม. Y นาที" · เทคนิค: BVA — ขอบ 1 ชม.
```

### TC-SBH-4244-026 - แสดง LOS เกิน 24 ชั่วโมงเป็นจำนวนชั่วโมงโดยไม่มีหน่วยวัน

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-026
Case Type: Edge
Test Type: UIUX

## Test Step
1. เมนู ห้องฉุกเฉิน > มุมมอง รายการ (เลือกวันที่ให้เห็นผู้ป่วยที่ค้างใน ER)
2. ดูค่า LOS ของผู้ป่วยที่อยู่ใน ER เกิน 24 ชั่วโมงและ Visit ยังเปิด

## Expected Result
LOS แสดงเป็นชั่วโมง เช่น "26 ชม. 10 นาที" · ไม่มีคำว่า วัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: รูปแบบเวลา "เกิน 24 ชม. ยังนับเป็นชั่วโมง" · เทคนิค: BVA — เกินขอบ 24 ชม.
```

---

