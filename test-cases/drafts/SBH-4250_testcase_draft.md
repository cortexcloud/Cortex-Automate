# Draft Test Structure — SBH-4250

> สถานะ: **สร้างใน Linear แล้ว 18 พ.ย. 2026** (ผู้ใช้ "สร้างได้" · connector บัญชี Nawin (Win) · assign Suchat)
> - EXE SBH-4265 → TS-SBH-4250-HPY SBH-4266 → TC-001 SBH-4267 · TC-002 SBH-4268 · TC-003 SBH-4269
> - แยกมาจาก EXE 5 ของ `SBH-4246_testcase_draft.md` (เนื้อหาตรงกัน) · ชุดนี้ = EXE 1 + Scenario 1 + TC 3 = 5 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label VERSION 2.10.0 ของการ์ดแม่ SBH-4246 — การ์ดนี้ไม่มี label) · Env Dev-X / SBH Prod
> - Label: ใช้ของการ์ดแม่ (🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈) + Suchart ( Jame ) 🥷 · QA Module : ER · QA Sub-module / Feature : Disposition
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat · Project: [SBH] ER
> - ยังไม่ได้สำรวจหน้าจอ Dev-X — การ์ดสถานะ Todo (ยังไม่ขึ้น Dev-X)

Requirement: SBH-4250 — [ER ][ใบรับรองแพทย์] ปรับ Form บน PDF
URL: https://linear.app/cortexcloud/issue/SBH-4250
Parent: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2 (AC ข้อ 4: CID + Running number + เลข ว อยู่ใต้ลายเซ็นแพทย์ → ออกจากใบรับรองแพทย์)
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Todo
Labels: ไม่มี · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD) · คอมเมนต์: ไม่มี · Relations: ไม่มี · Sub-issue: ไม่มี

AC
1. ตัด CID ออกจากใบรับรองแพทย์
2. ตัด เลข ว ออกจาก ตำแหน่ง Running number
3. เพิ่ม HN แทน ตำแหน่ง CID

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบใบรับรองแพทย์ไม่แสดงเลขบัตรประชาชน | PDF ไม่มีเลขบัตรประชาชน (CID) ของผู้ป่วยทุกตำแหน่ง |
| 002 | HPY | ตรวจสอบใบรับรองแพทย์แสดง HN ที่ตำแหน่งเดิมของเลขบัตรประชาชน | ตำแหน่งเดิมของ CID แสดง HN ของผู้ป่วยถูกต้อง · ไม่ทับข้อความอื่น |
| 003 | HPY | ตรวจสอบใบรับรองแพทย์ไม่แสดงเลข ว ที่ตำแหน่ง Running number | ตำแหน่ง Running number มุมขวาบนไม่มีเลข ว ของแพทย์ |

## Requirement gap (ถาม BA ก่อนรัน)

- ~~ใช้กับใบรับรองแพทย์แบบไหนบ้าง~~ → **ตอบแล้ว 18 พ.ย. 2026: แก้เฉพาะแบบ "ใบรับรองแพทย์" แบบอื่นยังไม่ต้องแก้**
- ~~ใบที่ออกก่อน deploy เมื่อพิมพ์ซ้ำ ต้องเป็นฟอร์มใหม่ไหม~~ → **ตอบแล้ว 18 พ.ย. 2026: ไม่ต้อง**
- ~~ผู้ป่วยไม่มีเลขบัตรประชาชนแสดงอะไร~~ → **ตอบแล้ว 18 พ.ย. 2026: ไม่มีผล เพราะใบไม่แสดงเลขบัตรอยู่แล้ว** → ไม่เพิ่ม TC
- ไม่เหลือ Requirement gap ของการ์ดนี้

---

# EXE — SBH-4250

## EXE - CT - 2.10.0  (parent: SBH-4250)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Disposition, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ใบรับรองแพทย์ (PDF)
- Requirement ที่อ้างอิง: SBH-4250 — [ER ][ใบรับรองแพทย์] ปรับ Form บน PDF
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- PDF ใบรับรองแพทย์: ไม่มี CID · มี HN แทนตำแหน่ง CID · ไม่มีเลข ว ที่ตำแหน่ง Running number

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- แก้เฉพาะแบบ "ใบรับรองแพทย์" — แบบอื่นยังไม่ต้องแก้ (ยืนยัน 18 พ.ย. 2026)
```

## TS-SBH-4250-HPY - ใบรับรองแพทย์ ER แสดง HN แทนเลขบัตรประชาชนและไม่มีเลข ว

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4250-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ใบรับรองแพทย์
- Requirement ที่อ้างอิง: SBH-4250 — [ER ][ใบรับรองแพทย์] ปรับ Form บน PDF

วัตถุประสงค์
- ยืนยันว่า PDF ใบรับรองแพทย์ที่สร้างจาก ER ไม่มี CID และเลข ว · แสดง HN ในตำแหน่งเดิมของ CID

ขอบเขต Requirement
- AC ข้อ 1–3

ความเสี่ยง
- ข้อมูลส่วนบุคคล (CID) หลุดออกไปกับเอกสารที่ให้ผู้ป่วย
- ตำแหน่ง HN ทับข้อความอื่นบน PDF

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user แพทย์ ER · ผู้ป่วย ER ที่มีเลขบัตรประชาชน 13 หลัก · แพทย์มีเลข ว ในระบบ
- สร้างใบรับรองแพทย์ 1 ใบ ใช้ตรวจทั้ง 3 TC
```

### TC-SBH-4250-001 - ตรวจสอบใบรับรองแพทย์ไม่แสดงเลขบัตรประชาชน

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4250-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา ใบรับรองแพทย์
2. เลือกแบบ "ใบรับรองแพทย์" > กรอกช่องบังคับ > กด บันทึก
3. เปิด PDF ใบรับรองแพทย์ที่สร้าง
4. ค้นหาเลขบัตรประชาชนของผู้ป่วยทั้งหน้า

## Expected Result
PDF ไม่มีเลขบัตรประชาชน (CID) ของผู้ป่วยทุกตำแหน่ง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4250-002 - ตรวจสอบใบรับรองแพทย์แสดง HN ที่ตำแหน่งเดิมของเลขบัตรประชาชน

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4250-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. เปิด PDF ใบรับรองแพทย์ที่สร้างใน TC-001
2. ดูตำแหน่งที่เดิมเคยแสดงเลขบัตรประชาชน (เทียบกับใบที่สร้างก่อน deploy)

## Expected Result
ตำแหน่งเดิมของ CID แสดง HN ของผู้ป่วยถูกต้อง · ไม่ทับข้อความอื่น

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 3
```

### TC-SBH-4250-003 - ตรวจสอบใบรับรองแพทย์ไม่แสดงเลข ว ที่ตำแหน่ง Running number

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4250-003
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิด PDF ใบรับรองแพทย์ที่สร้างใน TC-001
2. ดูตำแหน่ง Running number มุมขวาบนของ PDF

## Expected Result
ตำแหน่ง Running number ไม่มีเลข ว (เลขใบอนุญาตประกอบวิชาชีพ) ของแพทย์

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 · Running number อยู่มุมขวาบนของใบ (ผู้ใช้ยืนยัน 18 พ.ย. 2026)
```
