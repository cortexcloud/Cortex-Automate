# Draft Test Structure — SBH-1547

> สถานะ: **สร้างใน Linear แล้ว (2026-12-15)** — EXE SBH-4906 → HPY SBH-4907 → TC-001–004 = SBH-4912–4915 (ห้ามสร้างซ้ำ)
> - connector เป็น Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · Assignee Suchat
> - Env: Dev-X / SBH Prod · `QA Module : Appointment` + `QA Sub-module / Feature : Appointment Slip` (ชุดเดียวกับ SBH-694 EXE SBH-2907)
> - TC ไม่มี label `QA : Bug` (อยู่กลุ่มเดียวกับ `QA Execution Type : Manual` ใส่ได้ทีละ 1) · EXE / Scenario มี `QA : Bug`
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า
> - body ของ TC ใช้รูปแบบ SBH-1972 (TC ID / Case Type / Test Type → Test Step → Expected Result → Test Result แยก env)

Requirement: SBH-1547 — [Bug] [EMR] ใบนัดภาษาไทยดึงข้อมูลไม่ครบ / ผิดประเภท
URL: https://linear.app/cortexcloud/issue/SBH-1547
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Urgent · State: Testing
Labels: QA : Bug, 🐞 BUG, SBH UAT D3 - EMR, For OPD Biz Sim - SBH, 🐷 VERSION 2.8.0 (label นี้ถูก retire แล้ว → EXE / TC ใช้ `VERSION 2.8.0` แทน) · Assignee: Suchat Chancherngsilapakul · ผูก Cycle อยู่ → Run Type = CT
Sub-Issue: SBH-1835 [cortex-ui] (Done on dev-x) · ไม่มี EXE เดิม
Comment Dev (Tinnapat 14 ก.ย.): แก้การแสดงผล Procedure แล้ว — นัดที่มี Order ยา + หัตถการ ใบนัดแสดงหัตถการถูกต้อง (ไม่ได้พูดถึงสถานที่ให้บริการ)

ปัญหาในการ์ด (จากภาพ)
1. ใบนัด รพ.สระบุรี หัวข้อ "สถานที่ให้บริการ" แสดง `-` → ต้องดึงสถานที่ของคลินิก (อ้าง SBH-694 — master data Clinic location)
2. หมวด "Procedure" แสดงรายการยา (`[med0000006] UTO LINCOMYCIN …`) → ต้องแสดงรายการหัตถการ

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดงสถานที่ให้บริการบนใบนัดภาษาไทยตามสถานที่ของคลินิกที่นัด | หัวข้อ "สถานที่ให้บริการ" แสดงสถานที่ของคลินิกที่นัด ไม่เป็น `-` |
| 002 | HPY | แสดงรายการหัตถการในหมวด Procedure บนใบนัดภาษาไทย เมื่อนัดมี Order หัตถการ | หมวด Procedure แสดงรหัส + ชื่อหัตถการที่สั่งในนัด |
| 003 | HPY | ไม่แสดงรายการยาในหมวด Procedure บนใบนัดภาษาไทย เมื่อนัดมีทั้ง Order ยาและหัตถการ | หมวด Procedure มีเฉพาะหัตถการ · ไม่มีรายการยา |
| 004 | HPY | แสดง Lab และ Imaging ในหมวดของตัวเองบนใบนัดภาษาไทย เมื่อนัดมี Order หลายประเภท | Lab อยู่หมวด Lab · Imaging อยู่หมวด Imaging · หัตถการอยู่หมวด Procedure ไม่ปนกัน |

ข้อมูลตั้งต้น
- ผู้ป่วยทดสอบมี Visit OPD · แพทย์สร้างนัดหมายครั้งถัดไปที่คลินิกที่ตั้ง Clinic location แล้ว (เช่น คลินิกอายุรกรรมโรคทั่วไป)
- นัดมี Order ล่วงหน้า: ยา 1 รายการ + หัตถการ 1 รายการ (เช่น ECG) · TC-004 เพิ่ม Lab 1 + Imaging 1
- พิมพ์ใบนัดจาก EMR > แท็บ ประวัติการนัดหมาย > ติ๊กนัด > "พิมพ์ที่เลือก" (ตามภาพในการ์ด / Comment Dev)

| ปัญหาในการ์ด | Expected Results | TC |
|---|---|---|
| 1. ดึงข้อมูลไม่ครบ | สถานที่ให้บริการแสดงจากข้อมูลคลินิก | 001 |
| 2. ดึงข้อมูลไม่ถูกต้อง | หมวด Procedure ต้องแสดงรายการหัตถการ | 002, 003 |
| ความเสี่ยงจากการแก้ | Order ประเภทอื่นยังอยู่หมวดเดิม | 004 |

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: สถานที่ให้บริการดึงจาก master data ไหน — การ์ดเขียน "ตรวจสอบว่าต้องดึงข้อมูลตรงไหนมา" และอ้าง SBH-694 (Pattern Location ของคลินิก) · Comment Dev แก้แค่ Procedure → TC-001 ยึดตาม SBH-694 (ซ้ำกับ `TC-SBH-694-004` ที่ทดสอบไปแล้ว)
2. Expected behavior: รายการยาที่สั่งในนัดต้องแสดงบนใบนัดหรือไม่ และอยู่หมวดไหน (ภาพ Comment Dev ใบนัดไม่มียาเลย) — TC-003 ตรวจแค่ว่ายาไม่อยู่ใต้ Procedure
3. Edge: นัดที่ไม่มี Order หัตถการเลย หมวด Procedure ต้องซ่อนหรือไม่ — การ์ดไม่ระบุ

---

## EXE - CT - 2.8.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: QA : Bug, 🐞 BUG, SBH UAT D3 - EMR, For OPD Biz Sim - SBH, VERSION 2.8.0, QA Module : Appointment, QA Sub-module / Feature : Appointment Slip, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.8.0
- Module: EMR / Appointment
- Requirement ที่อ้างอิง: SBH-1547 — [Bug] [EMR] ใบนัดภาษาไทยดึงข้อมูลไม่ครบ / ผิดประเภท
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- สถานที่ให้บริการบนใบนัดภาษาไทย (ปัญหาข้อ 1)
- รายการในหมวด Procedure บนใบนัดภาษาไทย (ปัญหาข้อ 2)
- Order ประเภทอื่น (Lab / Imaging) ยังแสดงถูกหมวดหลังแก้

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-1547-HPY - พิมพ์ใบนัดภาษาไทยแสดงสถานที่ให้บริการและรายการ Order ถูกหมวด

Status: Ready for Testing · Labels: requirement labels + QA Module : Appointment + QA Sub-module / Feature : Appointment Slip + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1547-HPY
- Case Type: Happy
- Suffix: HPY
- Module: EMR / Appointment
- Requirement ที่อ้างอิง: SBH-1547 — [Bug] [EMR] ใบนัดภาษาไทยดึงข้อมูลไม่ครบ / ผิดประเภท

วัตถุประสงค์
- ยืนยันว่าใบนัดภาษาไทยแสดงสถานที่ให้บริการของคลินิก และแสดงหัตถการในหมวด Procedure ถูกต้อง

ขอบเขต Requirement
- ปัญหาข้อ 1: สถานที่ให้บริการไม่แสดง
- ปัญหาข้อ 2: หมวด Procedure ดึงรายการยามาแสดง

ความเสี่ยง
- ผู้ป่วยไม่รู้ว่าต้องไปรับบริการที่ไหน · ใบนัดแสดงยาเป็นหัตถการ ผู้ป่วย / พยาบาลเข้าใจผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-1547-001 - แสดงสถานที่ให้บริการบนใบนัดภาษาไทยตามสถานที่ของคลินิกที่นัด

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : Appointment + QA Sub-module / Feature : Appointment Slip + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1547-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: คลินิกที่นัดตั้ง Clinic location แล้ว (จดค่าจาก master data คลินิก) · ผู้ป่วยมีนัดครั้งถัดไปที่คลินิกนี้
2. Login ด้วย user แพทย์ > เปิด EMR ผู้ป่วย > แท็บ ประวัติการนัดหมาย
3. ติ๊กนัด > กด "พิมพ์ที่เลือก"
4. ดูหัวข้อ "สถานที่ให้บริการ" บนใบนัด

## Expected Result

* หัวข้อ "สถานที่ให้บริการ" แสดงสถานที่ของคลินิกที่นัด ตรงกับ master data คลินิก
* ไม่แสดงเป็น `-`

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ปัญหาข้อ 1 (อ้าง SBH-694)
```

---

### TC-SBH-1547-002 - แสดงรายการหัตถการในหมวด Procedure บนใบนัดภาษาไทย เมื่อนัดมี Order หัตถการ

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : Appointment + QA Sub-module / Feature : Appointment Slip + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1547-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: นัดครั้งถัดไปมี Order หัตถการ 1 รายการ (เช่น ECG)
2. Login ด้วย user แพทย์ > เปิด EMR ผู้ป่วย > แท็บ ประวัติการนัดหมาย
3. ติ๊กนัด > กด "พิมพ์ที่เลือก"
4. ดูหมวด "Procedure" ในส่วนรายการที่สั่ง / รายละเอียด

## Expected Result

หมวด Procedure แสดงรหัสและชื่อหัตถการที่สั่งในนัด (เช่น [89.52] Electrocardiogram (ECG)) พร้อมวันที่ทำ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ปัญหาข้อ 2
```

---

### TC-SBH-1547-003 - ไม่แสดงรายการยาในหมวด Procedure บนใบนัดภาษาไทย เมื่อนัดมีทั้ง Order ยาและหัตถการ

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : Appointment + QA Sub-module / Feature : Appointment Slip + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1547-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: นัดครั้งถัดไปมี Order ยา 1 รายการ และหัตถการ 1 รายการ
2. Login ด้วย user แพทย์ > เปิด EMR ผู้ป่วย > แท็บ ประวัติการนัดหมาย
3. ติ๊กนัด > กด "พิมพ์ที่เลือก"
4. ดูหมวด "Procedure" บนใบนัด

## Expected Result

* หมวด Procedure มีเฉพาะรายการหัตถการ
* ไม่มีรายการยา (รหัส med… / ชื่อยา) อยู่ใต้หมวด Procedure

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ปัญหาข้อ 2 (กรณีตามภาพในการ์ด / Comment Dev)
```

---

### TC-SBH-1547-004 - แสดง Lab และ Imaging ในหมวดของตัวเองบนใบนัดภาษาไทย เมื่อนัดมี Order หลายประเภท

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : Appointment + QA Sub-module / Feature : Appointment Slip + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1547-004`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: นัดครั้งถัดไปมี Order Lab 1 · Imaging 1 · หัตถการ 1 · ยา 1
2. Login ด้วย user แพทย์ > เปิด EMR ผู้ป่วย > แท็บ ประวัติการนัดหมาย
3. ติ๊กนัด > กด "พิมพ์ที่เลือก"
4. ดูหมวดในส่วนรายการที่สั่ง / รายละเอียด

## Expected Result

* Lab แสดงใต้หมวด Lab
* Imaging แสดงใต้หมวด Imaging
* หัตถการแสดงใต้หมวด Procedure · ไม่มีรายการปนข้ามหมวด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ความเสี่ยงจากการแก้ข้อ 2 (ภาพในการ์ดมีหมวด Lab / Imaging)
```
