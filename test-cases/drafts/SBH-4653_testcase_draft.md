# Draft Test Structure — SBH-4653

> สถานะ: **สร้างใน Linear แล้ว (2026-12-20) · ยังไม่รัน** — EXE SBH-5247 (`EXE - RT - V2.10.0`) → HPY SBH-5249 · EDG SBH-5250 (ห้ามสร้างซ้ำ)
>   - TC 001–006 = SBH-5251 / 5252 / 5253 / 5254 / 5255 / 5256
>   - ผู้ใช้ตอบ "สร้างได้ ใช้ตามที่แนะนำทั้งหมด" · connector = Suticha M. (ผู้ใช้เลือก "สร้างเลย assign ผม") · Assignee Suchat · Env SBH Dev / SBH Prod · QA Module : OPD + Sub-module eMar · QA Run : Retest · label การ์ดแม่ครบ 3 ตัว
> - การ์ดยังไม่มี EXE / TC เดิม (ก่อนสร้าง) · Sub-Issue ที่มีคือ SBH-4700 (การ์ดแก้ของ Dev · Done · PR cortex-api #3608 merged)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972

Requirement: SBH-4653 — [Bug][ACT-001][e-MAR] - ยาฉีดที่สั่งแบบ Stat ได้รอบให้ยา 22:00 ไม่ใช่ให้ทันที
URL: https://linear.app/cortexcloud/issue/SBH-4653
Project: - · Team: SBH Project · Priority: High · State: Testing · Cycle: ไม่มี
Labels: VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG
Assignee: Suchat Chancherngsilapakul → Scope / Version = V2.10.0 (จาก label)
Related: SBH-4700 (ลูก — ส่วนแก้ cortex-api) · SBH-4654 (กดยืนยันให้ยาไม่ได้ "ไม่สามารถเปลี่ยน task นี้ได้แล้ว" — Dev แก้ไปพร้อมกัน)

สิ่งที่การ์ดกำหนด
1. SBH-4653 Expected: ยา Stat มีรอบให้ยาทันที (เวลาที่สั่ง) ให้พยาบาลฉีดและบันทึกได้เลย
2. SBH-4653 Actual: สั่ง MED0000323 VINCRISTINE SULFATE 2 MG/2 ML INJECTION แบบ Stat (18:00) → ห้องยาสร้างใบยา + จ่ายยา → e-MAR เวลาตามแผน 22:00 · หน้าต่างบันทึกการให้ยาจริงแสดง "รอบให้ยา …, 22:00"
3. SBH-4700 Expected: ยา OPD ที่สั่งแบบ Stat มีรอบให้ยาครั้งเดียว ณ เวลาที่สร้างใบยา ให้ยาและบันทึกได้ทันที · ยา OPD ที่ไม่ใช่ Stat และยา IPD ไม่เปลี่ยน
4. SBH-4654 Comment ของ Dev (Dev-X 9 ธ.ค.): ทดสอบทั้ง "ยา Stat แบบมีโครงสร้าง" และ "แบบพิมพ์เอง" ได้รอบเวลาสร้างใบยา → ยืนยันให้ยาสำเร็จ สถานะ "ให้ยาแล้ว"
5. SBH Prod ยังเป็น build `release/v2.9-sbh` — ตัวแก้ถึง Prod เมื่อ backport / ขึ้น release ใหม่

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบยาฉีด Stat ของ OPD ได้รอบให้ยาครั้งเดียวตามเวลาสร้างใบยา | e-MAR แถว VINCRISTINE มีรอบให้ยา 1 รอบ เวลาตามแผน = เวลาสร้างใบยา · ไม่มีรอบ 22:00 หรือรอบ 08 / 12 / 16 |
| 002 | HPY | ตรวจสอบหน้าต่างบันทึกการให้ยาจริงแสดงรอบให้ยา Stat ตามเวลาสร้างใบยา | หน้าต่างบันทึกการให้ยาจริงแสดง "รอบให้ยา <วันที่>, <เวลาสร้างใบยา>" ไม่ใช่ 22:00 |
| 003 | HPY | บันทึกการให้ยา Stat ใน e-MAR ได้ทันทีหลังห้องยาจ่ายยา | ยืนยันให้ยาสำเร็จ · task เปลี่ยนเป็น "ให้ยาแล้ว" · ไม่มีข้อความ "ไม่สามารถเปลี่ยน task นี้ได้แล้ว" |
| 004 | HPY | ตรวจสอบยา Stat ที่พิมพ์วิธีใช้เองได้รอบให้ยาครั้งเดียวตามเวลาสร้างใบยา | e-MAR แถวยามีรอบให้ยา 1 รอบ เวลาตามแผน = เวลาสร้างใบยา |
| 005 | EDG | ตรวจสอบยา OPD ที่ไม่ใช่ Stat ยังได้รอบให้ยาตามความถี่เดิม | e-MAR แถวยามีรอบ 08:00 / 12:00 / 16:00 / 22:00 · ไม่ใช่รอบเดียวเวลาสร้างใบยา |
| 006 | EDG | ตรวจสอบยา IPD ยังได้รอบให้ยาตามความถี่เดิม | e-MAR ของ AN แถวยามีรอบ 08:00 / 12:00 / 16:00 / 22:00 · ไม่ใช่รอบเดียวเวลาสร้างใบยา |

| ข้อในการ์ด | TC |
|---|---|
| ยา Stat OPD มีรอบให้ยาทันที / ครั้งเดียว ณ เวลาสร้างใบยา | 001, 002, 004 |
| ให้พยาบาลฉีดและบันทึกได้เลย | 003 |
| ยา OPD ที่ไม่ใช่ Stat ไม่เปลี่ยน | 005 |
| ยา IPD ไม่เปลี่ยน | 006 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- บัญชี User1 (Super_User) ทำได้ทั้งแพทย์ / ห้องยา / พยาบาล (ตามการ์ด)
- ผู้ป่วย OPD ที่ Visit เปิดอยู่และส่งเข้าห้องตรวจแล้ว · ใช้ 1 รายต่อ TC 001–003 (ยาตัวเดียวกันต่อเนื่องได้) · TC 004 / 005 ใช้รายใหม่หรือ Visit ใหม่
- ยาทดสอบ: MED0000323 VINCRISTINE SULFATE 2 MG/2 ML INJECTION (ตามการ์ด) · จำนวน 1 vial
- **สร้างใบยาในช่วงเวลาที่ไม่ตรงรอบ 08:00 / 12:00 / 16:00 / 22:00** (เช่น 18:00 แบบในการ์ด) เพื่อให้เห็นว่าไม่ได้ไปรอบถัดไป · จดเวลาสร้างใบยาไว้เทียบ
- TC 006 ต้องมีผู้ป่วยที่ Admit แล้ว (มี AN + ลงเตียง)

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: SBH-4653 เขียน "เวลาที่สั่ง" แต่ SBH-4700 (Dev) ทำเป็น "เวลาที่สร้างใบยา" — ร่างนี้ใช้เวลาสร้างใบยาตาม Dev · ถ้าต้องเป็นเวลาที่แพทย์สั่งจริงต้องแจ้ง Dev
2. Expected behavior: Dev Note ระบุ task ใช้ได้ ±60 นาทีจากรอบ — การ์ดไม่บอกว่าพยาบาลให้ยาช้ากว่า 60 นาทีหลังสร้างใบยาแล้วต้องบันทึกได้หรือไม่ → ไม่ทำ TC (ถามผู้ใช้)
3. Edge cases: ยาที่สั่งทั้ง Stat + PRN — Dev ตัดออก (ไม่ใช้รอบเดียว) แต่การ์ดไม่ระบุผลที่ต้องได้
4. Edge cases: ยา IPD ที่สั่งแบบ Stat — การ์ดบอกแค่ "IPD ไม่เปลี่ยน" ไม่มีค่าเดิมให้เทียบ → TC 006 ใช้ยา IPD ไม่ใช่ Stat แทน
5. Expected behavior: ประวัติการให้ยาแสดงใน Visit อยู่ในการ์ด SBH-4654 → ไม่ใส่ในชุดนี้
6. Expected behavior: ยาไม่ใช่ Stat ความถี่อื่น (เช่น วันละ 1 ครั้ง) ได้รอบไหน การ์ดไม่บอก → TC 005 / 006 ใช้ QID ซึ่งตรงกับรอบ 08 / 12 / 16 / 22 ที่การ์ดเขียน

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: -
Labels: label การ์ดแม่ + QA Module : <รอยืนยัน> + QA Sub-module / Feature : <รอยืนยัน> + QA Run : Retest + QA › Suchart ( Jame )

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: OPD / e-MAR
- Requirement ที่อ้างอิง: SBH-4653 — [Bug][ACT-001][e-MAR] - ยาฉีดที่สั่งแบบ Stat ได้รอบให้ยา 22:00 ไม่ใช่ให้ทันที
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- รอบให้ยาใน e-MAR ของยา Stat ฝั่ง OPD (ครั้งเดียว ณ เวลาสร้างใบยา)
- บันทึกการให้ยา Stat ได้ทันทีหลังห้องยาจ่ายยา
- ยา OPD ที่ไม่ใช่ Stat และยา IPD ยังได้รอบให้ยาแบบเดิม

หมายเหตุ
- สร้างจาก Expected Result ของ requirement (SBH-4653) และการ์ดแก้ SBH-4700 โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4653-HPY - ยา Stat ของ OPD ได้รอบให้ยาครั้งเดียวตามเวลาสร้างใบยาและบันทึกให้ยาได้ทันที

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4653-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / e-MAR
- Requirement ที่อ้างอิง: SBH-4653 — [Bug][ACT-001][e-MAR] - ยาฉีดที่สั่งแบบ Stat ได้รอบให้ยา 22:00 ไม่ใช่ให้ทันที

วัตถุประสงค์
- ยืนยันว่ายา Stat ที่แพทย์ OPD สั่งได้รอบให้ยาครั้งเดียวตามเวลาสร้างใบยา และพยาบาลบันทึกการให้ยาได้ทันที

ขอบเขต Requirement
- ยา Stat มีรอบให้ยาทันที (ครั้งเดียว ณ เวลาสร้างใบยา)
- ให้พยาบาลฉีดและบันทึกได้เลย
- ยา Stat ทั้งแบบมีโครงสร้างและแบบพิมพ์วิธีใช้เอง

ความเสี่ยง
- ยา Stat ไปรอบถัดไป (22:00) ทำให้ผู้ป่วยได้ยาช้า
- พยาบาลบันทึกการให้ยาไม่ได้ ประวัติการให้ยาขาด

หมายเหตุ
- อิงตาม Expected Result ของ requirement
```

### TC-SBH-4653-001 - ตรวจสอบยาฉีด Stat ของ OPD ได้รอบให้ยาครั้งเดียวตามเวลาสร้างใบยา

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4653-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (แพทย์) > เปิดผู้ป่วย OPD ที่ Visit เปิดอยู่ > สั่งยา MED0000323 VINCRISTINE SULFATE 2 MG/2 ML INJECTION จำนวน 1 vial แบบ Stat > บันทึก
2. ห้องยา: ค้นหา HN > สร้างใบยา (ช่วงเวลาที่ไม่ตรงรอบ 08 / 12 / 16 / 22) > จดเวลาสร้างใบยา > จ่ายยา
3. พยาบาล: เปิด e-MAR ของ Visit นี้

## Expected Result
- แถวยา VINCRISTINE มีรอบให้ยา 1 รอบ เวลาตามแผน = เวลาสร้างใบยา
- ไม่มีรอบ 22:00 หรือรอบ 08:00 / 12:00 / 16:00 ของยานี้

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Expected ของ SBH-4653 + SBH-4700
```

### TC-SBH-4653-002 - ตรวจสอบหน้าต่างบันทึกการให้ยาจริงแสดงรอบให้ยา Stat ตามเวลาสร้างใบยา

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4653-002
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-001 (ยา Stat จ่ายยาแล้ว · จดเวลาสร้างใบยาไว้)
2. e-MAR > แถวยา VINCRISTINE > เมนู task > ให้ยา

## Expected Result
- หน้าต่างบันทึกการให้ยาจริงแสดง "รอบให้ยา <วันที่วันนี้>, <เวลาสร้างใบยา>" ไม่ใช่ 22:00

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Actual ของ SBH-4653 (หน้าต่างแสดงรอบ 22:00)
```

### TC-SBH-4653-003 - บันทึกการให้ยา Stat ใน e-MAR ได้ทันทีหลังห้องยาจ่ายยา

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4653-003
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-002 (หน้าต่างบันทึกการให้ยาจริงเปิดอยู่)
2. กรอกเวลาที่ให้ยาจริง (เวลาปัจจุบัน) / จำนวน 1 vial / หมายเหตุ
3. กด "ยืนยันให้ยา"

## Expected Result
- ยืนยันให้ยาสำเร็จ · task ของรอบนี้เปลี่ยนเป็น "ให้ยาแล้ว"
- ไม่มีข้อความ "ไม่สามารถเปลี่ยน task นี้ได้แล้ว ระบบโหลดสถานะล่าสุดให้แล้ว"

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Expected ของ SBH-4653 "ให้พยาบาลฉีดและบันทึกได้เลย" (อาการเดียวกับ SBH-4654)
```

### TC-SBH-4653-004 - ตรวจสอบยา Stat ที่พิมพ์วิธีใช้เองได้รอบให้ยาครั้งเดียวตามเวลาสร้างใบยา

Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4653-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (แพทย์) > เปิดผู้ป่วย OPD ที่ Visit เปิดอยู่ (รายใหม่ / Visit ใหม่) > สั่งยา MED0000323 จำนวน 1 vial แบบ Stat โดยพิมพ์วิธีใช้เอง > บันทึก
2. ห้องยา: สร้างใบยา (ช่วงเวลาที่ไม่ตรงรอบ 08 / 12 / 16 / 22) > จดเวลาสร้างใบยา > จ่ายยา
3. พยาบาล: เปิด e-MAR ของ Visit นี้

## Expected Result
- แถวยามีรอบให้ยา 1 รอบ เวลาตามแผน = เวลาสร้างใบยา

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Dev ทดสอบ "ยา Stat แบบพิมพ์เอง" ไว้ใน Comment ของ SBH-4654
```

---

## TS-SBH-4653-EDG - การแก้รอบให้ยา Stat ไม่กระทบยา OPD ที่ไม่ใช่ Stat และยา IPD

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4653-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / IPD / e-MAR
- Requirement ที่อ้างอิง: SBH-4653 — [Bug][ACT-001][e-MAR] - ยาฉีดที่สั่งแบบ Stat ได้รอบให้ยา 22:00 ไม่ใช่ให้ทันที

วัตถุประสงค์
- ยืนยันว่าการแก้ใช้เฉพาะยา Stat ฝั่ง OPD ยาอื่นยังได้รอบให้ยาแบบเดิม

ขอบเขต Requirement
- ยา OPD ที่ไม่ใช่ Stat ไม่เปลี่ยน (SBH-4700)
- ยา IPD ไม่เปลี่ยน (SBH-4700)

ความเสี่ยง
- ยาที่ไม่ใช่ Stat ได้รอบเดียว พยาบาลให้ยาไม่ครบตามความถี่

หมายเหตุ
- อิงตาม Expected Result ของ SBH-4700 (การ์ดแก้ของ requirement)
```

### TC-SBH-4653-005 - ตรวจสอบยา OPD ที่ไม่ใช่ Stat ยังได้รอบให้ยาตามความถี่เดิม

Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4653-005
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 (แพทย์) > เปิดผู้ป่วย OPD ที่ Visit เปิดอยู่ (รายใหม่ / Visit ใหม่) > สั่งยา MED0000323 แบบไม่ใช่ Stat ความถี่วันละ 4 ครั้ง > บันทึก
2. ห้องยา: สร้างใบยา (ช่วงเวลาที่ไม่ตรงรอบ 08 / 12 / 16 / 22) > จ่ายยา
3. พยาบาล: เปิด e-MAR ของ Visit นี้

## Expected Result
- แถวยามีรอบให้ยา 08:00 / 12:00 / 16:00 / 22:00 ไม่ใช่รอบเดียวตามเวลาสร้างใบยา

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: SBH-4700 "ยา OPD ที่ไม่ใช่ Stat ไม่เปลี่ยน"
```

### TC-SBH-4653-006 - ตรวจสอบยา IPD ยังได้รอบให้ยาตามความถี่เดิม

Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4653-006
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 (แพทย์) > เปิดผู้ป่วยที่ Admit แล้ว (มี AN) > สั่งยา MED0000323 แบบไม่ใช่ Stat ความถี่วันละ 4 ครั้ง > บันทึก
2. ห้องยา: สร้างใบยา > จ่ายยา
3. พยาบาล: เปิด e-MAR ของ AN นี้

## Expected Result
- แถวยามีรอบให้ยา 08:00 / 12:00 / 16:00 / 22:00 ไม่ใช่รอบเดียวตามเวลาสร้างใบยา

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: SBH-4700 "ยา IPD ไม่เปลี่ยน"
```
