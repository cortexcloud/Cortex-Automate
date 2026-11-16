# Draft Test Structure — SBH-3933

> สถานะ: **สร้างใน Linear แล้ว 11 พ.ย. 2026** — ผู้ใช้พิมพ์ "สร้างได้" · EXE `SBH-4007` · HPY `SBH-4008` (TC 001–005) · EDG `SBH-4009` (TC 006) · connector เป็นบัญชี Pearsu · assignee Suchat ทุกใบ
> - เลข TC → SBH: 001=4010 · 002=4011 · 003=4012 · 004=4013 · 005=4014 · 006=4015
> - label ใหม่ที่สร้าง (workspace): `QA Sub-module / Feature : EMR` (id 1a043f09-ec6b-4764-97f3-10bad07725c8)
> - ชุดนี้ = EXE 1 + Scenario 2 (HPY / EDG) + TC 6 = 9 ใบ
> - ยึด AC 2 ข้อในการ์ด + หัวข้อ "สิ่งที่ต้องการ" (ซ่อนทุกกรณีไม่เช็กชุดสรุป · ประวัติเวชระเบียนยังเห็นแท็บ)
> - PR: cortex-ui #2766 / #2767 "[V2.10.0][FEAT][SBH-3933] hide encounter summary tab in ER EMR" — ตรงกับ label VERSION 2.10.0
> - การ์ดไม่มี Sub-Issue / คอมเมนต์ / รูป · ตัวอย่างในการ์ด (HN 6904618 / EN E6911085609) เป็นข้อมูล Prod — บน Dev-X ใช้ผู้ป่วย AUTO
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ค่าที่เสนอ (รอยืนยัน): Run Type CT (การ์ด**ไม่ผูก Cycle** — เสนอ CT ตามการ์ด ER ชุดก่อน) · Version 2.10.0 · Env Dev-X · QA Module : ER · QA Sub-module / Feature : EMR (สร้าง label ใหม่แล้ว 11 พ.ย.)
> - connector Linear ตอนนี้เป็นบัญชี **Pearsu** (ไม่ใช่ Suchat) — ถ้าสร้างจริงต้องใส่ assignee เป็น ID ของ Suchat ทุกใบ และ "สร้างโดย" จะเป็นชื่อ Pearsu

Requirement: SBH-3933 — [ER][EMR] ซ่อนแท็บ สรุปการรับบริการ ใน EMR เมื่อเปิดจาก module ER
URL: https://linear.app/cortexcloud/issue/SBH-3933/eremr-ซอนแทบ-สรปการรบบรการ-ใน-emr-เมอเปดจาก-module-er
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: Medium · State: Ready for Testing
Labels: 🍄 Improvement · VERSION 2.10.0 · Assignee: Suchat Chancherngsilapakul · สร้างโดย jetsadaporn (Dew)
Relations: ไม่มี · Sub-Issue: ไม่มี · Releases: ไม่มี
Scope / Version = 2.10.0 (จาก label VERSION 2.10.0 + ชื่อ PR)

ปัญหาตามการ์ด
- module ER → patient workspace → แท็บ EMR มีแท็บแรก "สรุปการรับบริการ" แสดงหน้าว่าง "ยังไม่ได้ตั้งค่าชุดสรุป" เพราะห้องตรวจแผนกฉุกเฉินไม่มี Summary Set usage ENCOUNTER

สิ่งที่ต้องการ (ตามการ์ด)
1. ซ่อนแท็บ "สรุปการรับบริการ" ใน EMR เฉพาะเมื่อเปิดจาก module ER — ซ่อนทุกกรณี ไม่เช็กว่ามีชุดสรุปหรือไม่
2. เปิด EMR ใน ER แล้วเลือกแท็บฟอร์มแรก (เช่น ER triage) ให้อัตโนมัติ
3. OPD / IPD / ประวัติเวชระเบียน ยังเห็นแท็บนี้เหมือนเดิม

AC ในการ์ด
1. ER → เปิด EMR: ไม่มีแท็บ สรุปการรับบริการ และเปิดแท็บฟอร์มแรกให้
2. OPD และ IPD → เปิด EMR: ยังมีแท็บ สรุปการรับบริการ

ขอบเขต (ตามการ์ด): cortex-ui เท่านั้น ไม่แก้ API / DB / config

## AC → TC

| AC / ข้อ | เรื่อง | TC |
|---|---|---|
| AC 1 | ER → EMR ไม่มีแท็บ สรุปการรับบริการ | 001 |
| AC 1 | ER → EMR เปิดแท็บฟอร์มแรกให้อัตโนมัติ | 002 |
| AC 2 | OPD → EMR ยังมีแท็บ | 003 |
| AC 2 | IPD → EMR ยังมีแท็บ | 004 |
| สิ่งที่ต้องการ ข้อ 3 | ประวัติเวชระเบียน ยังมีแท็บ | 005 |
| สิ่งที่ต้องการ ข้อ 1 ("ซ่อนทุกกรณี ไม่เช็กชุดสรุป") | ER มีชุดสรุปแล้วก็ยังซ่อน | 006 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบไม่มีแท็บ "สรุปการรับบริการ" เมื่อเปิด EMR จาก module ER | รายการแท็บใน EMR ไม่มี "สรุปการรับบริการ" · ไม่แสดงหน้าว่าง "ยังไม่ได้ตั้งค่าชุดสรุป" |
| 002 | HPY | ตรวจสอบเปิดแท็บฟอร์มแรกให้อัตโนมัติเมื่อเปิด EMR จาก module ER | แท็บฟอร์มแรก (เช่น ER triage) ถูกเลือกและแสดงเนื้อหาฟอร์มทันที โดยไม่ต้องกดเลือกเอง |
| 003 | HPY | ตรวจสอบยังมีแท็บ "สรุปการรับบริการ" เมื่อเปิด EMR จาก module OPD | EMR ของผู้ป่วย OPD มีแท็บ "สรุปการรับบริการ" เหมือนเดิม |
| 004 | HPY | ตรวจสอบยังมีแท็บ "สรุปการรับบริการ" เมื่อเปิด EMR จาก module IPD | EMR ของผู้ป่วย IPD มีแท็บ "สรุปการรับบริการ" เหมือนเดิม |
| 005 | HPY | ตรวจสอบยังมีแท็บ "สรุปการรับบริการ" เมื่อเปิด EMR จากประวัติเวชระเบียน | EMR ที่เปิดจากประวัติเวชระเบียนมีแท็บ "สรุปการรับบริการ" เหมือนเดิม |
| 006 | EDG | ตรวจสอบแท็บ "สรุปการรับบริการ" ยังถูกซ่อนใน ER แม้ห้องตรวจแผนกฉุกเฉินมีชุดสรุปตั้งค่าแล้ว | รายการแท็บใน EMR ของ ER ยังไม่มี "สรุปการรับบริการ" |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- "แท็บฟอร์มแรก" คือแท็บไหนแน่ — ลำดับแท็บใน EMR ของ ER ต่างกันตามผู้ป่วยไหม (ยังไม่คัดกรอง / คัดกรองแล้ว / Trauma vs Non-Trauma) · TC-002 ยึดแค่ "แท็บแรกที่เป็นฟอร์มถูกเลือกและแสดงเนื้อหา"
- "ประวัติเวชระเบียน" ในการ์ดหมายถึงหน้าไหน — หน้าประวัติการรักษา (เมนูซ้ายใน ER / OPD / IPD) หรือโมดูลเวชระเบียน (`/reception`) · และแถว Visit ประเภทไหน (OPD / AN / ER) ที่ต้องยังเห็นแท็บ — TC-005 เขียนแบบเปิดกว้าง **ขอยืนยัน**
- เปิด EMR ของผู้ป่วย ER ผ่าน URL ตรง (ไม่ผ่าน module ER / ไม่มี fromApp=er) ต้องซ่อนไหม — การ์ดไม่บอก
- ผู้ป่วยคนเดียวกันมีทั้ง Visit ER และ Visit OPD วันเดียวกัน — ซ่อน / แสดงตาม module ที่เปิด หรือตาม Visit

**validation** — ไม่มีในการ์ด

**error handling** — ไม่มีในการ์ด

**permission / role**
- การซ่อนแท็บขึ้นกับ module เท่านั้น ไม่ขึ้นกับ role ใช่ไหม (แพทย์ / พยาบาล ER เห็นเหมือนกัน) — การ์ดไม่พูดถึง role

**edge cases**
- TC-006 ต้องตั้งค่า Summary Set usage ENCOUNTER ให้ห้องตรวจแผนกฉุกเฉินบน Dev-X ก่อน (หน้าตั้งค่า) — ถ้าตั้งไม่ได้ / ไม่อยากแตะ config ให้ตัด TC-006 ออก **ขอยืนยัน**

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user แพทย์ ER** (001 · 002 · 006) · **user แพทย์ OPD** (003) · **user แพทย์ / พยาบาล IPD** (004) · **user ที่เปิดประวัติเวชระเบียนได้** (005)
- **ผู้ป่วย ER A** คัดกรองแล้ว Visit ER Active — 001 · 002 · 006
- **ผู้ป่วย OPD B** มี Visit OPD Active (เช็คอินแล้ว) — 003
- **ผู้ป่วย IPD C** Admit อยู่ (มี AN) — 004
- **ผู้ป่วย D** มีประวัติ Visit เดิมที่เปิด EMR จากประวัติเวชระเบียนได้ — 005 (ใช้ B หรือ C แทนได้)
- **Dev-X ตั้งค่า Summary Set usage ENCOUNTER ให้ห้องตรวจแผนกฉุกเฉิน** — 006 เท่านั้น (ตั้งหลังรัน 001 · 002 เสร็จ)
- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: VERSION 2.10.0, 🍄 Improvement, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : EMR, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — EMR (patient workspace)
- Requirement ที่อ้างอิง: SBH-3933 — [ER][EMR] ซ่อนแท็บ สรุปการรับบริการ ใน EMR เมื่อเปิดจาก module ER
- Environment: Dev-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- เปิด EMR จาก module ER: ไม่มีแท็บ สรุปการรับบริการ และเปิดแท็บฟอร์มแรกให้อัตโนมัติ
- เปิด EMR จาก OPD / IPD / ประวัติเวชระเบียน: ยังมีแท็บ สรุปการรับบริการ เหมือนเดิม
- ER ซ่อนแท็บทุกกรณี แม้มีชุดสรุปตั้งค่าไว้

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- นอก scope: API / DB / config ของชุดสรุป · สิทธิ์ผู้ใช้ · เปิดผ่าน URL ตรง (การ์ดไม่ระบุ — ดู Requirement gap)
```

---

## TS-SBH-3933-HPY - ซ่อนแท็บ สรุปการรับบริการ เฉพาะ EMR ที่เปิดจาก module ER

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : EMR + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3933-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — EMR (patient workspace)
- Requirement ที่อ้างอิง: SBH-3933 — [ER][EMR] ซ่อนแท็บ สรุปการรับบริการ ใน EMR เมื่อเปิดจาก module ER

วัตถุประสงค์
- ยืนยันว่า EMR ที่เปิดจาก module ER ไม่มีแท็บ สรุปการรับบริการ และเปิดแท็บฟอร์มแรกให้อัตโนมัติ ส่วน OPD / IPD / ประวัติเวชระเบียน ยังเห็นแท็บเหมือนเดิม

ขอบเขต Requirement
- AC 1 ER → เปิด EMR: ไม่มีแท็บ สรุปการรับบริการ และเปิดแท็บฟอร์มแรกให้
- AC 2 OPD และ IPD → เปิด EMR: ยังมีแท็บ สรุปการรับบริการ
- สิ่งที่ต้องการ ข้อ 3: ประวัติเวชระเบียน ยังเห็นแท็บเหมือนเดิม

ความเสี่ยง
- ผู้ใช้ ER เปิด EMR แล้วเจอหน้าว่าง "ยังไม่ได้ตั้งค่าชุดสรุป" ทุกครั้ง ต้องกดเปลี่ยนแท็บเอง
- ซ่อนเกินขอบเขต — OPD / IPD / ประวัติเวชระเบียน แท็บหายไปด้วย

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-3933-001 - ตรวจสอบไม่มีแท็บ "สรุปการรับบริการ" เมื่อเปิด EMR จาก module ER

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3933-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER A > หน้าผู้ป่วย ER (patient workspace)
3. กดแท็บ "EMR"
4. ดูรายการแท็บทั้งหมดใน EMR (รวมแท็บที่ล้นเข้าเมนู ⋯ ถ้ามี)

## Expected Result
รายการแท็บใน EMR ไม่มีแท็บ "สรุปการรับบริการ" และไม่แสดงหน้าว่าง "ยังไม่ได้ตั้งค่าชุดสรุป"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-3933-002 - ตรวจสอบเปิดแท็บฟอร์มแรกให้อัตโนมัติเมื่อเปิด EMR จาก module ER

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3933-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER A > หน้าผู้ป่วย ER (patient workspace)
3. กดแท็บ "EMR"
4. ดูว่าแท็บไหนถูกเลือกอยู่และเนื้อหาที่แสดงทันทีหลังเปิด โดยไม่กดแท็บใดเพิ่ม

## Expected Result
แท็บฟอร์มแรกของรายการ (เช่น ER triage) ถูกเลือกอยู่และแสดงเนื้อหาฟอร์มทันที โดยผู้ใช้ไม่ต้องกดเลือกแท็บเอง

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC 1 · ทำต่อจาก TC-001 ในหน้าเดียวกันได้
```

### TC-SBH-3933-003 - ตรวจสอบยังมีแท็บ "สรุปการรับบริการ" เมื่อเปิด EMR จาก module OPD

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3933-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ OPD > เมนู รายการผู้ป่วยนอก
2. คลิกชื่อผู้ป่วย OPD B ในแถว > เปิดหน้า EMR ของผู้ป่วย
3. ดูรายการแท็บทั้งหมดใน EMR

## Expected Result
EMR ของผู้ป่วย OPD มีแท็บ "สรุปการรับบริการ" แสดงอยู่เหมือนเดิม และกดเปิดได้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-3933-004 - ตรวจสอบยังมีแท็บ "สรุปการรับบริการ" เมื่อเปิด EMR จาก module IPD

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3933-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ / พยาบาล IPD > เมนู ผู้ป่วยใน > หอผู้ป่วยที่ผู้ป่วย IPD C Admit อยู่
2. เลือกผู้ป่วย IPD C > หน้าผู้ป่วย IPD (patient workspace)
3. กดแท็บ "EMR"
4. ดูรายการแท็บทั้งหมดใน EMR

## Expected Result
EMR ของผู้ป่วย IPD มีแท็บ "สรุปการรับบริการ" แสดงอยู่เหมือนเดิม และกดเปิดได้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-3933-005 - ตรวจสอบยังมีแท็บ "สรุปการรับบริการ" เมื่อเปิด EMR จากประวัติเวชระเบียน

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3933-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ที่เปิดประวัติเวชระเบียนได้ > เปิดประวัติเวชระเบียนของผู้ป่วย D
2. เลือก Visit เดิมของผู้ป่วย (OPD หรือ IPD) > เปิด EMR ของ Visit นั้น
3. ดูรายการแท็บทั้งหมดใน EMR

## Expected Result
EMR ที่เปิดจากประวัติเวชระเบียนมีแท็บ "สรุปการรับบริการ" แสดงอยู่เหมือนเดิม และกดเปิดได้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: สิ่งที่ต้องการ ข้อ 3 ในการ์ด (ไม่อยู่ใน AC) · หน้า / แถว Visit ที่ใช้ รอผู้ใช้ยืนยัน (ดู Requirement gap)
```

---

## TS-SBH-3933-EDG - ER ซ่อนแท็บ สรุปการรับบริการ ทุกกรณีแม้มีชุดสรุปตั้งค่าแล้ว

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : EMR + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3933-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — EMR (patient workspace)
- Requirement ที่อ้างอิง: SBH-3933 — [ER][EMR] ซ่อนแท็บ สรุปการรับบริการ ใน EMR เมื่อเปิดจาก module ER

วัตถุประสงค์
- ยืนยันว่า ER ซ่อนแท็บ สรุปการรับบริการ โดยไม่เช็กว่ามีชุดสรุปหรือไม่ ตามที่การ์ดระบุ "ซ่อนทุกกรณี"

ขอบเขต Requirement
- สิ่งที่ต้องการ ข้อ 1: ซ่อนเฉพาะเมื่อเปิดจาก module ER — ซ่อนทุกกรณี ไม่เช็กว่ามีชุดสรุปหรือไม่

ความเสี่ยง
- ถ้าโค้ดซ่อนโดยอิงว่า "ไม่มีชุดสรุป" แทนที่จะอิง module → วันที่มีคนตั้งค่าชุดสรุปให้ ER แท็บจะกลับมาโผล่ ไม่ตรงการ์ด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- เทคนิค: State Transition — สถานะ "มี / ไม่มีชุดสรุปของห้องตรวจแผนกฉุกเฉิน" ผลต้องเหมือนกัน
- ต้องตั้งค่า Summary Set ให้ห้องตรวจแผนกฉุกเฉินบน Dev-X ก่อน (นอกขอบเขตโค้ดของการ์ด แต่เป็นการเตรียมข้อมูลทดสอบ)
```

### TC-SBH-3933-006 - ตรวจสอบแท็บ "สรุปการรับบริการ" ยังถูกซ่อนใน ER แม้ห้องตรวจแผนกฉุกเฉินมีชุดสรุปตั้งค่าแล้ว

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3933-006
Case Type: Edge
Test Type: Functional

## Test Step
1. (เตรียม) Dev-X ตั้งค่าชุดสรุป (Summary Set) usage ENCOUNTER ให้ห้องตรวจแผนกฉุกเฉิน 1 ชุด
2. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
3. กด Patient Card ของผู้ป่วย ER A > หน้าผู้ป่วย ER (patient workspace)
4. กดแท็บ "EMR"
5. ดูรายการแท็บทั้งหมดใน EMR

## Expected Result
รายการแท็บใน EMR ของ ER ยังไม่มีแท็บ "สรุปการรับบริการ" แม้มีชุดสรุปตั้งค่าไว้แล้ว

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: สิ่งที่ต้องการ ข้อ 1 "ซ่อนทุกกรณี ไม่เช็กว่ามีชุดสรุปหรือไม่" · เทคนิค: State Transition
```
