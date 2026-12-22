# Draft Test Structure — SBH-4459

> สถานะ: **สร้างใน Linear แล้ว (2026-12-15)** — EXE SBH-4916 (`EXE - CT - V2.10.0`) → HPY SBH-4917 · EDG SBH-4918 · UHP SBH-4919 → TC-001–004 = SBH-4920–4923 (ห้ามสร้างซ้ำ)
> - connector เป็น Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · Assignee Suchat · label เพิ่ม `VERSION 2.10.0` + `Suchart ( Jame ) 🥷`
> - ผู้ใช้ยืนยัน 15 ธ.ค.: ตั้งต้นจาก**ปิด Visit ที่การเงินแล้ว** + แก้ **OPD Note** · Env **SBH Dev / SBH Prod** · **CT - 2.10.0** · เพิ่ม TC 003 (แก้ซ้ำ) + 004 (กดยกเลิก)
> - Label QA: `QA Module : OPD` + `QA Sub-module / Feature : EMR` (ชุดเดียวกับ SBH-2699 / SBH-2758)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ไม่มี Sub-Issue / EXE เดิม (ค้น `SBH-4459` ในทีม SBH Project แล้ว เจอแค่การ์ดแม่)

Requirement: SBH-4459 — [Bug ] [ Close visit ] Save template ไม่ได้
URL: https://linear.app/cortexcloud/issue/SBH-4459
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Medium · State: Ready for Testing · Cycle: ไม่มี · Milestone: ไม่มี
Labels: Natthaphat ( MOD ) 🙈, Med, Feature for golive - SBH · Assignee: Suchat Chancherngsilapakul
PR: cortex-ui #3208 `[V2.10.0][BUG][SBH-4459] canonicalize committed draft occurrence keys to objectId` · cortex-api #3518 `[V2.10.0][BUG][SBH-4459] dedupe rebased draft header occurrence keys and pin post-close contract`
Related: CTXN-13333 รวม requirement และ bug เวอร์ชัน 2.10.0 → Scope / Version = 2.10.0 (จาก PR — การ์ดไม่มี version)

AC ในการ์ด
1. เมื่อปิด Visit แล้ว สามารถกลับมาแก้ไข OPD Record ได้

ภาพในการ์ด (SBH Dev · หน้า EMR `preset=opdDischargedV2`)
- หน้าต่าง "เหตุผลในการแก้ไขหลังปิด Encounter" กรอกเหตุผลแล้ว → ปุ่ม ยกเลิก / ตกลง
- Network: `draft?postCloseEdit=true` ตอบ error `Clinical form access denied` · `ACCESS_DENIED`

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบการเข้าแก้ไข OPD Note หลังปิด Visit เมื่อระบุเหตุผลการแก้ไขแล้ว | OPD Note เปิดให้แก้ไขได้ · ไม่มี error "Clinical form access denied" |
| 002 | HPY | บันทึกการแก้ไข OPD Note หลังปิด Visit และแสดงข้อมูลที่แก้หลังโหลดหน้าใหม่ | บันทึกสำเร็จ ไม่มี error · โหลดหน้าใหม่แล้วข้อความที่แก้ยังแสดง |
| 003 | EDG | บันทึกการแก้ไข OPD Note หลังปิด Visit ซ้ำครั้งที่ 2 หลังโหลดหน้าใหม่ | บันทึกครั้งที่ 2 สำเร็จ ไม่มี error · แสดงข้อความล่าสุด · OPD Note ไม่เกิดรายการ / ข้อความซ้ำ |
| 004 | UHP | ตรวจสอบการกดยกเลิกในหน้าต่างเหตุผลการแก้ไขหลังปิด Visit | หน้าต่างปิด · ไม่เข้าโหมดแก้ไข · ข้อมูล OPD Note เดิมไม่เปลี่ยน |

| AC / ความเสี่ยง | TC |
|---|---|
| AC 1. ปิด Visit แล้วกลับมาแก้ไข OPD Record ได้ | 001, 002 |
| ความเสี่ยงจาก PR (draft ซ้ำ / แก้หลังปิดซ้ำ) | 003 |
| ปุ่มยกเลิกในหน้าต่างเหตุผล (ตามภาพในการ์ด) | 004 |

ข้อมูลตั้งต้น
- ผู้ป่วย OPD รายใหม่ · แพทย์บันทึก OPD Note → ตรวจเสร็จ → พยาบาลจำหน่าย → ปิด Visit ที่การเงิน
- แก้ไขด้วย user แพทย์ (เจ้าของ OPD Note)

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: "OPD Record" / "template" ครอบฟอร์มอื่นนอกจาก OPD Note หรือไม่ (เช่น ฟอร์มคัดกรอง) — ผู้ใช้เลือกทดสอบ OPD Note
2. Validation: เหตุผลการแก้ไขบังคับกรอกหรือไม่ · ไม่กรอกแล้วกดตกลงต้องเป็นอย่างไร — การ์ดไม่ระบุ
3. Permission / role: role ไหนแก้ไขหลังปิด Visit ได้ (พยาบาล / แพทย์คนอื่นที่ไม่ใช่เจ้าของ Note) — การ์ดไม่ระบุ
4. Expected behavior: เหตุผลที่กรอกไปแสดงที่ไหน (ประวัติการแก้ไข / Audit) — การ์ดไม่ระบุ

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: Natthaphat ( MOD ) 🙈, Med, Feature for golive - SBH, QA Module : OPD, QA Sub-module / Feature : EMR, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: OPD / EMR
- Requirement ที่อ้างอิง: SBH-4459 — [Bug ] [ Close visit ] Save template ไม่ได้
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- เข้าแก้ไข OPD Note หลังปิด Visit (ระบุเหตุผลการแก้ไข)
- บันทึกการแก้ไข OPD Note หลังปิด Visit และข้อมูลคงอยู่ (รวมแก้ซ้ำครั้งที่ 2)
- กดยกเลิกในหน้าต่างเหตุผลการแก้ไข

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4459-HPY - แก้ไขและบันทึก OPD Note หลังปิด Visit ได้

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4459-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / EMR
- Requirement ที่อ้างอิง: SBH-4459 — [Bug ] [ Close visit ] Save template ไม่ได้

วัตถุประสงค์
- ยืนยันว่าหลังปิด Visit แล้ว แพทย์กลับมาแก้ไข OPD Note และบันทึกได้

ขอบเขต Requirement
- AC 1: เมื่อปิด Visit แล้ว สามารถกลับมาแก้ไข OPD Record ได้

ความเสี่ยง
- แพทย์แก้ไขเวชระเบียนที่บันทึกผิด / ไม่ครบหลังปิด Visit ไม่ได้ (ระบบตอบ Clinical form access denied)

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-4459-001 - ตรวจสอบการเข้าแก้ไข OPD Note หลังปิด Visit เมื่อระบุเหตุผลการแก้ไขแล้ว

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4459-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี OPD Note บันทึกแล้ว · ตรวจเสร็จ → พยาบาลจำหน่าย → ปิด Visit ที่การเงินแล้ว
2. Login ด้วย user แพทย์ (เจ้าของ OPD Note) > เปิด EMR ผู้ป่วยรายนี้ (Visit ที่ปิดแล้ว)
3. กดแก้ไข OPD Note
4. หน้าต่าง "เหตุผลในการแก้ไขหลังปิด Encounter" แสดง > กรอกเหตุผล > กด "ตกลง"

## Expected Result

* OPD Note เปิดให้แก้ไขได้ (ช่องพิมพ์ได้)
* ไม่มีข้อความ error / ไม่ตอบ "Clinical form access denied"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 (กรณีตามภาพในการ์ด)
```

---

### TC-SBH-4459-002 - บันทึกการแก้ไข OPD Note หลังปิด Visit และแสดงข้อมูลที่แก้หลังโหลดหน้าใหม่

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4459-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ทำต่อจาก `TC-SBH-4459-001` (อยู่ในโหมดแก้ไข OPD Note หลังปิด Visit)
2. แก้ข้อความในช่องของ OPD Note 1 ช่อง (เช่น เพิ่มคำว่า "แก้ไขหลังปิด Visit ครั้งที่ 1")
3. กดบันทึก
4. โหลดหน้า EMR ใหม่ > เปิด OPD Note ของ Visit นี้

## Expected Result

* บันทึกสำเร็จ ไม่มีข้อความ error
* หลังโหลดหน้าใหม่ ข้อความที่แก้ยังแสดงอยู่ใน OPD Note

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

---

## TS-SBH-4459-EDG - แก้ไข OPD Note หลังปิด Visit ซ้ำหลายครั้ง

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4459-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / EMR
- Requirement ที่อ้างอิง: SBH-4459 — [Bug ] [ Close visit ] Save template ไม่ได้

วัตถุประสงค์
- ยืนยันว่าแก้ไข OPD Note หลังปิด Visit ซ้ำครั้งที่ 2 ได้ และข้อมูลไม่ซ้ำ

ขอบเขต Requirement
- AC 1: เมื่อปิด Visit แล้ว สามารถกลับมาแก้ไข OPD Record ได้

ความเสี่ยง
- PR ที่แก้การ์ดนี้แก้เรื่อง draft ซ้ำ → แก้ครั้งที่ 2 อาจบันทึกไม่ได้ หรือเกิดข้อมูลซ้ำ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-4459-003 - บันทึกการแก้ไข OPD Note หลังปิด Visit ซ้ำครั้งที่ 2 หลังโหลดหน้าใหม่

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4459-003`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ทำต่อจาก `TC-SBH-4459-002` (แก้ OPD Note หลังปิด Visit ครั้งที่ 1 และโหลดหน้าใหม่แล้ว)
2. กดแก้ไข OPD Note > กรอกเหตุผลในหน้าต่าง "เหตุผลในการแก้ไขหลังปิด Encounter" > กด "ตกลง"
3. แก้ข้อความในช่องเดิมเป็น "แก้ไขหลังปิด Visit ครั้งที่ 2"
4. กดบันทึก > โหลดหน้า EMR ใหม่ > เปิด OPD Note ของ Visit นี้

## Expected Result

* บันทึกครั้งที่ 2 สำเร็จ ไม่มีข้อความ error
* OPD Note แสดงข้อความ "แก้ไขหลังปิด Visit ครั้งที่ 2"
* OPD Note ไม่เกิดรายการ / ข้อความซ้ำ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: เพิ่มจากความเสี่ยง — PR cortex-ui #3208 / cortex-api #3518 แก้เรื่อง draft ซ้ำ (การ์ดไม่ได้เขียนไว้ตรงๆ)
```

---

## TS-SBH-4459-UHP - ยกเลิกการแก้ไข OPD Note หลังปิด Visit

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4459-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: OPD / EMR
- Requirement ที่อ้างอิง: SBH-4459 — [Bug ] [ Close visit ] Save template ไม่ได้

วัตถุประสงค์
- ยืนยันว่ากดยกเลิกในหน้าต่างเหตุผลการแก้ไขแล้ว OPD Note ไม่ถูกแก้

ขอบเขต Requirement
- AC 1: เมื่อปิด Visit แล้ว สามารถกลับมาแก้ไข OPD Record ได้ (หน้าต่างเหตุผล ปุ่ม ยกเลิก / ตกลง ตามภาพในการ์ด)

ความเสี่ยง
- กดยกเลิกแล้วระบบยังเข้าโหมดแก้ไข หรือสร้างฉบับแก้ไขค้างไว้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-4459-004 - ตรวจสอบการกดยกเลิกในหน้าต่างเหตุผลการแก้ไขหลังปิด Visit

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4459-004`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี OPD Note บันทึกแล้ว · ปิด Visit ที่การเงินแล้ว (ใช้ผู้ป่วยเดียวกับ TC-001 ได้ — จดข้อความ OPD Note ล่าสุดไว้)
2. Login ด้วย user แพทย์ > เปิด EMR ผู้ป่วยรายนี้ > กดแก้ไข OPD Note
3. หน้าต่าง "เหตุผลในการแก้ไขหลังปิด Encounter" แสดง > กรอกเหตุผล > กด "ยกเลิก"
4. ดู OPD Note > โหลดหน้า EMR ใหม่ > ดู OPD Note อีกครั้ง

## Expected Result

* หน้าต่างเหตุผลปิด · OPD Note ไม่เข้าโหมดแก้ไข (ช่องพิมพ์ไม่ได้)
* หลังโหลดหน้าใหม่ ข้อความ OPD Note ยังตรงกับก่อนกดแก้ไข

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ปุ่มยกเลิกตามภาพในการ์ด
```
