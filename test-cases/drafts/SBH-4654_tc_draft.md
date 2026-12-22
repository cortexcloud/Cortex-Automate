# ร่าง Test Case — SBH-4654 (สร้างใน Linear แล้ว 20 ธ.ค. 2026)

สร้างแล้ว: EXE SBH-5241 · TS-HPY SBH-5242 · TS-EDG SBH-5243 · TC-001 SBH-5244 · TC-002 SBH-5245 · TC-003 SBH-5246 · TC-004 SBH-5248 (ห้ามสร้างซ้ำ)

การ์ด: `SBH-4654` — [Bug][ACT-001][e-MAR] กดยืนยันให้ยาไม่ได้ ขึ้น "ไม่สามารถเปลี่ยน task นี้ได้แล้ว ระบบโหลดสถานะล่าสุดให้แล้ว"
สถานะการ์ด: Testing · Priority High · Label: VERSION 2.10.0 · For OPD Biz Sim - SBH · BUG · ไม่มี Project / Milestone / Cycle
ตัวแก้: `SBH-4700` (Done · ลูกของ `SBH-4653`) — ยา Stat ของ OPD ได้รอบให้ยาครั้งเดียว ณ เวลาสร้างใบยา · Dev ทดสอบ Dev-X 9 ธ.ค. ผ่าน · SBH Prod ยังเป็น build `release/v2.9-sbh` (ตัวแก้ยังไม่ถึง)

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | บันทึกการให้ยา Stat ใน e-MAR สำเร็จเมื่อกดยืนยันให้ยา | หน้าต่างปิด ไม่มีข้อความ "ไม่สามารถเปลี่ยน task นี้ได้แล้ว…" · task เปลี่ยนเป็น "ให้ยาแล้ว" |
| 002 | HPY | ตรวจสอบประวัติการให้ยาแสดงใน Visit หลังยืนยันให้ยา Stat | ประวัติการให้ยาของ Visit แสดงยาที่ให้ พร้อมเวลาที่ให้ยาจริง / จำนวน 1 vial / หมายเหตุ ตรงที่กรอก |
| 003 | HPY | บันทึกการให้ยา Stat ที่พิมพ์วิธีใช้เองใน e-MAR สำเร็จ | ยืนยันให้ยาสำเร็จ ไม่มีข้อความ "ไม่สามารถเปลี่ยน task นี้ได้แล้ว…" · task เปลี่ยนเป็น "ให้ยาแล้ว" |
| 004 | EDG | ตรวจสอบสถานะให้ยาแล้วยังคงอยู่หลังโหลดหน้า e-MAR ใหม่ | task ยังเป็น "ให้ยาแล้ว" ไม่กลับเป็นรอให้ยา · ประวัติการให้ยามี 1 รายการ ไม่ซ้ำ |

---

## EXE

**ชื่อ:** `EXE - RT - V2.10.0`
**สถานะ:** Ready for Testing · **Assignee:** Suchat · **Label:** VERSION 2.10.0 · For OPD Biz Sim - SBH · BUG · QA Module : OPD · QA Sub-module / Feature : eMar · QA › Suchart ( Jame ) · QA Run : Retest

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: OPD / e-MAR — บันทึกการให้ยา Stat
- Requirement ที่อ้างอิง: `SBH-4654` — [Bug][ACT-001][e-MAR] กดยืนยันให้ยาไม่ได้ ขึ้น "ไม่สามารถเปลี่ยน task นี้ได้แล้ว ระบบโหลดสถานะล่าสุดให้แล้ว"
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- พยาบาลบันทึกการให้ยา Stat ใน e-MAR ได้หลังห้องยาจ่ายยา (ยืนยันให้ยาแล้ว task เปลี่ยนเป็นให้ยาแล้ว)
- ประวัติการให้ยาแสดงใน Visit
- ยา Stat ทั้งวิธีใช้แบบมีโครงสร้างและแบบพิมพ์เอง (ตาม Comment ของ Dev)

หมายเหตุ
- สร้างจาก Expected Result ของการ์ดบั๊ก + Comment ของ Dev (แก้พร้อม `SBH-4700`)
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## Scenario 1

**ชื่อ:** `TS-SBH-4654-HPY - บันทึกการให้ยา Stat ใน e-MAR ได้หลังห้องยาจ่ายยา`
**สถานะ:** Ready for Testing · **Label:** label ของการ์ด + QA Module / Sub-module + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4654-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / e-MAR — บันทึกการให้ยา Stat
- Requirement ที่อ้างอิง: `SBH-4654` — [Bug][ACT-001][e-MAR] กดยืนยันให้ยาไม่ได้

วัตถุประสงค์
- ยืนยันว่าพยาบาลกดยืนยันให้ยา Stat ใน e-MAR ได้ task เปลี่ยนเป็นให้ยาแล้ว และประวัติการให้ยาแสดงใน Visit

ขอบเขต Requirement
- Expected Result: กดยืนยันให้ยาแล้ว task เปลี่ยนเป็นให้ยาแล้ว
- Expected Result: ประวัติการให้ยาแสดงใน Visit
- Comment ของ Dev: ยา Stat แบบมีโครงสร้างและแบบพิมพ์เอง ยืนยันให้ยาสำเร็จ

ความเสี่ยง
- พยาบาลบันทึกการให้ยาฉีด Stat ไม่ได้ ประวัติการให้ยาไม่ครบ
- แก้ได้เฉพาะวิธีใช้แบบมีโครงสร้าง แบบพิมพ์เองยังติด

หมายเหตุ
- อิงตาม Expected Result ของการ์ดบั๊ก
```

### TC-SBH-4654-001 - บันทึกการให้ยา Stat ใน e-MAR สำเร็จเมื่อกดยืนยันให้ยา
**สถานะ:** Not Run · **Priority:** High · **Label:** + QA Case : Happy · QA Type : Functional · QA Execution Type : Manual

```
TC ID: `TC-SBH-4654-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. แพทย์สั่งยาฉีดแบบ Stat (วิธีใช้แบบมีโครงสร้าง) ให้ผู้ป่วย OPD ที่ Visit เปิดอยู่
2. ห้องยาสร้างใบยา > จ่ายยา
3. พยาบาลเปิด e-MAR ของผู้ป่วย > เมนู task ของยา Stat > ให้ยา
4. กรอกเวลาที่ให้ยาจริง / จำนวน 1 vial / หมายเหตุ
5. กด "ยืนยันให้ยา"

## Expected Result

* หน้าต่างบันทึกการให้ยาปิด ไม่มีข้อความ "ไม่สามารถเปลี่ยน task นี้ได้แล้ว ระบบโหลดสถานะล่าสุดให้แล้ว"
* task ของยา Stat เปลี่ยนเป็น "ให้ยาแล้ว"

## Test Result : (Env: SBH Dev) (Not Run)

* 

## Test Result : (Env: SBH Prod) (Not Run)

* 

หมายเหตุ: Expected Result ของการ์ด
```

### TC-SBH-4654-002 - ตรวจสอบประวัติการให้ยาแสดงใน Visit หลังยืนยันให้ยา Stat
**สถานะ:** Not Run · **Priority:** High · **Label:** + QA Case : Happy · QA Type : Functional · QA Execution Type : Manual

```
TC ID: `TC-SBH-4654-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. ทำต่อจาก `TC-SBH-4654-001` (ยืนยันให้ยา Stat สำเร็จแล้ว)
2. เปิดประวัติการให้ยาของ Visit นี้ใน e-MAR

## Expected Result

* ประวัติการให้ยาแสดงยาที่ให้ พร้อมเวลาที่ให้ยาจริง / จำนวน 1 vial / หมายเหตุ ตรงที่กรอก

## Test Result : (Env: SBH Dev) (Not Run)

* 

## Test Result : (Env: SBH Prod) (Not Run)

* 

หมายเหตุ: Expected Result ของการ์ด
```

### TC-SBH-4654-003 - บันทึกการให้ยา Stat ที่พิมพ์วิธีใช้เองใน e-MAR สำเร็จ
**สถานะ:** Not Run · **Priority:** Medium · **Label:** + QA Case : Happy · QA Type : Functional · QA Execution Type : Manual

```
TC ID: `TC-SBH-4654-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. แพทย์สั่งยาฉีดแบบ Stat โดยพิมพ์วิธีใช้เอง ให้ผู้ป่วย OPD ที่ Visit เปิดอยู่
2. ห้องยาสร้างใบยา > จ่ายยา
3. พยาบาลเปิด e-MAR > เมนู task ของยา Stat > ให้ยา
4. กรอกเวลาที่ให้ยาจริง / จำนวน 1 vial / หมายเหตุ > กด "ยืนยันให้ยา"

## Expected Result

* ยืนยันให้ยาสำเร็จ ไม่มีข้อความ "ไม่สามารถเปลี่ยน task นี้ได้แล้ว ระบบโหลดสถานะล่าสุดให้แล้ว"
* task ของยา Stat เปลี่ยนเป็น "ให้ยาแล้ว"

## Test Result : (Env: SBH Dev) (Not Run)

* 

## Test Result : (Env: SBH Prod) (Not Run)

* 

หมายเหตุ: Comment ของ Dev (ยา Stat แบบพิมพ์เอง)
```

---

## Scenario 2

**ชื่อ:** `TS-SBH-4654-EDG - สถานะการให้ยา Stat หลังโหลดหน้า e-MAR ใหม่`
**สถานะ:** Ready for Testing · **Label:** label ของการ์ด + QA Module / Sub-module + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4654-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / e-MAR — บันทึกการให้ยา Stat
- Requirement ที่อ้างอิง: `SBH-4654` — [Bug][ACT-001][e-MAR] กดยืนยันให้ยาไม่ได้

วัตถุประสงค์
- ยืนยันว่าสถานะให้ยาแล้วบันทึกลงระบบจริง ไม่หายหรือซ้ำหลังโหลดหน้าใหม่

ขอบเขต Requirement
- Actual Result ของการ์ด: โหลดหน้าใหม่แล้วกดอีกครั้ง ผลเหมือนเดิม

ความเสี่ยง
- สถานะแสดงเฉพาะบนหน้าจอ ไม่ได้บันทึกจริง หรือบันทึกซ้ำ 2 รายการ

หมายเหตุ
- อิงตาม Actual Result ของการ์ดบั๊ก
```

### TC-SBH-4654-004 - ตรวจสอบสถานะให้ยาแล้วยังคงอยู่หลังโหลดหน้า e-MAR ใหม่
**สถานะ:** Not Run · **Priority:** Medium · **Label:** + QA Case : Edge · QA Type : Functional · QA Execution Type : Manual

```
TC ID: `TC-SBH-4654-004`
Case Type: Edge
Test Type: Functional

## Test Step

1. ทำต่อจาก `TC-SBH-4654-001` (ยืนยันให้ยา Stat สำเร็จแล้ว)
2. โหลดหน้า e-MAR ใหม่
3. ดู task ของยา Stat และประวัติการให้ยา

## Expected Result

* task ของยา Stat ยังเป็น "ให้ยาแล้ว" ไม่กลับเป็นรอให้ยา
* ประวัติการให้ยามี 1 รายการ ไม่ซ้ำ

## Test Result : (Env: SBH Dev) (Not Run)

* 

## Test Result : (Env: SBH Prod) (Not Run)

* 

หมายเหตุ: Actual Result ของการ์ด (โหลดหน้าใหม่แล้วกดอีกครั้ง)
```

---

## Requirement gap (ไม่สร้าง TC รอผู้ใช้ตัดสิน)

- **ช่วงเวลาให้ยา:** ตัวแก้ `SBH-4700` ให้ task ยา Stat อยู่ที่เวลาสร้างใบยา ±60 นาที — ถ้าพยาบาลกดให้ยาเกิน 60 นาทีหลังสร้างใบยา การ์ดไม่ได้บอกว่าควรบันทึกได้หรือไม่ (อาจขึ้นข้อความเดิม)
- **รอบให้ยา Stat = เวลาสร้างใบยา / ยาไม่ใช่ Stat ยังได้รอบ 08/12/16/22:** เป็นขอบเขตของ `SBH-4653` / `SBH-4700` ไม่ได้ใส่ในชุดนี้
