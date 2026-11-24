# Draft Test Structure — SBH-4253

> สถานะ: **สร้างแล้ว 18 พ.ย. 2026** (ผู้ใช้ "สร้างได้ assign ผม" · connector Nawin) — EXE SBH-4257 · TS-HPY SBH-4258 · TS-EDG SBH-4259 · TC-001–005 = SBH-4260–4264
> - แยกมาจาก EXE 8 ของ `SBH-4246_testcase_draft.md` แล้วปรับ 18 พ.ย. 2026: แยก TC-003 เดิม (ตรวจ 2 เรื่อง) เป็น TC-003 / 004 · ใช้ชื่อตัวเลือกตามหน้าจอจริง
> - 18 พ.ย. ผู้ใช้ขอเพิ่ม TC เช็คตอนพิมพ์เอกสารสรุปการจำหน่าย → TC-003 ใหม่ · TC Edge เลื่อนเป็น 004 / 005
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 5 = 8 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label VERSION 2.10.0 ของการ์ดแม่ SBH-4246 — การ์ดนี้ไม่มี label) · Env Dev-X / SBH Prod
> - Label: ใช้ของการ์ดแม่ (🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈) + Suchart ( Jame ) 🥷 · QA Module : ER · QA Sub-module / Feature : Disposition
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat (ใส่ ID ตรง ๆ) · Project: [SBH] ER
> - Linear connector ตอนนี้ (whoami 18 พ.ย.) = **Nawin (Win)** → "สร้างโดย" จะเป็นชื่อ Nawin
> - ยังไม่ได้สำรวจหน้าจอ Dev-X — การ์ดสถานะ Todo (ยังไม่ขึ้น Dev-X) · ชื่อตัวเลือกในฟอร์ม Disposition ปัจจุบันคือ "รับไว้รักษาต่อIPD" (การ์ดเขียน "รับรักษาไว้ที่ IPD")

Requirement: SBH-4253 — [ER] [ Disposition ] เพิ่ม Free Text box
URL: https://linear.app/cortexcloud/issue/SBH-4253
Parent: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2 (AC ข้อ 10: แก้ฟอร์ม discharge ให้ระบุ ipd ไปไหน)
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Todo
Labels: ไม่มี · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD) · คอมเมนต์: ไม่มี · Relations: ไม่มี · Sub-issue: ไม่มี

AC
1. เพิ่ม Free Text box
   1. หลัง เลือก รับรักษาไว้ที่ IPD

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบช่อง Free Text แสดงหลังเลือก รับไว้รักษาต่อIPD ใน Disposition | มีช่อง Free Text ให้พิมพ์แสดงขึ้นหลังเลือก รับไว้รักษาต่อIPD |
| 002 | HPY | บันทึก Disposition รับไว้รักษาต่อIPD พร้อมข้อความ Free Text แล้วแสดงข้อความเดิมเมื่อเปิดใหม่ | บันทึกสำเร็จ · เปิด Disposition ใหม่ช่อง Free Text แสดงข้อความเดิมครบทุกตัวอักษร |
| 003 | HPY | ตรวจสอบเอกสารสรุปการจำหน่ายที่พิมพ์แสดงข้อความ Free Text ของ รับไว้รักษาต่อIPD | PDF สรุปการจำหน่ายแสดง รับไว้รักษาต่อIPD พร้อมข้อความ Free Text ตรงกับที่กรอกครบทุกตัวอักษร |
| 004 | EDG | ตรวจสอบช่อง Free Text ไม่แสดงเมื่อเลือกวิธีจำหน่ายอื่นที่ไม่ใช่ รับไว้รักษาต่อIPD | เลือก With Approval ไม่มีช่อง Free Text |
| 005 | EDG | ตรวจสอบช่อง Free Text หายเมื่อเปลี่ยนจาก รับไว้รักษาต่อIPD เป็นวิธีจำหน่ายอื่น | เปลี่ยนจาก รับไว้รักษาต่อIPD เป็น With Approval แล้วช่อง Free Text หาย |

## Requirement gap (ถาม BA ก่อนรัน)

**expected behavior**
- ข้อความ Free Text อยู่ตำแหน่งไหนของ PDF สรุปการจำหน่าย (ต่อท้ายวิธีการจำหน่าย / หัวข้อแยก) — TC-003 ตรวจแค่ว่ามีข้อความครบ
- ต้องไปแสดงที่ ER Summary / Admission ด้วยไหม — TC ชุดนี้ไม่ได้ตรวจ
- ต้องกรอกอะไร (ชื่อหอผู้ป่วย / แผนก) — การ์ดแม่บอกแค่ "ระบุ ipd ไปไหน"
- ชื่อตัวเลือก: การ์ด "รับรักษาไว้ที่ IPD" · หน้าจอปัจจุบัน "รับไว้รักษาต่อIPD" — ต้องเปลี่ยนชื่อด้วยไหม

**validation**
- Free Text บังคับกรอกไหม (ว่างแล้วลงนามได้ไหม) · ยาวสุดกี่ตัวอักษร

**error handling** — ไม่มีในการ์ด

**permission / role** — ไม่มีในการ์ด (ใช้ user แพทย์ ER ตามที่ลงนาม Disposition ได้)

**edge cases**
- พิมพ์ข้อความแล้วเปลี่ยนไปวิธีอื่นแล้วกลับมา IPD — ข้อความเดิมต้องยังอยู่ หรือล้าง
- Disposition ที่ลงนามไปก่อน deploy เมื่อกด เปิดแก้ไข แสดงช่องว่าง

---

# EXE — SBH-4253

## EXE - CT - 2.10.0  (parent: SBH-4253)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Disposition, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — Disposition
- Requirement ที่อ้างอิง: SBH-4253 — [ER] [ Disposition ] เพิ่ม Free Text box
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ช่อง Free Text หลังเลือก รับไว้รักษาต่อIPD — แสดง / บันทึก
- ข้อความ Free Text ในเอกสารสรุปการจำหน่ายที่พิมพ์
- ช่อง Free Text ไม่แสดงกับวิธีจำหน่ายอื่น และหายเมื่อเปลี่ยนจาก IPD

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- การ์ดแม่ข้อ 10 "แก้ฟอร์ม discharge ให้ระบุ ipd ไปไหน"
```

## TS-SBH-4253-HPY - ระบุรายละเอียด IPD ในช่อง Free Text ของ Disposition

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4253-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — Disposition
- Requirement ที่อ้างอิง: SBH-4253 — [ER] [ Disposition ] เพิ่ม Free Text box

วัตถุประสงค์
- ยืนยันว่าแพทย์เลือก รับไว้รักษาต่อIPD แล้วพิมพ์ระบุรายละเอียดในช่อง Free Text บันทึกได้ และข้อความออกในเอกสารสรุปการจำหน่าย

ขอบเขต Requirement
- AC ข้อ 1.1
- การ์ดแม่ข้อ 10 (แก้ฟอร์ม discharge ให้ระบุ ipd ไปไหน)

ความเสี่ยง
- ไม่รู้ว่าผู้ป่วยต้องไปหอผู้ป่วยไหน
- ข้อความบันทึกได้แต่ไม่ออกในเอกสารที่พิมพ์ส่งต่อ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user แพทย์ ER · ผู้ป่วย ER ที่แพทย์บันทึก ER Physician Note (มี Diagnosis) แล้ว
```

### TC-SBH-4253-001 - ตรวจสอบช่อง Free Text แสดงหลังเลือก รับไว้รักษาต่อIPD ใน Disposition

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4253-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา Disposition > กด เริ่มฉบับร่าง (ถ้ายังไม่เริ่ม)
2. วิธีจำหน่าย เลือก รับไว้รักษาต่อIPD

## Expected Result
มีช่อง Free Text ให้พิมพ์แสดงขึ้นหลังเลือก รับไว้รักษาต่อIPD

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1
```

### TC-SBH-4253-002 - บันทึก Disposition รับไว้รักษาต่อIPD พร้อมข้อความ Free Text แล้วแสดงข้อความเดิมเมื่อเปิดใหม่

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4253-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา Disposition
2. วิธีจำหน่าย เลือก รับไว้รักษาต่อIPD > พิมพ์ในช่อง Free Text (เช่น "รับไว้ที่หอผู้ป่วยอายุรกรรมชาย 1")
3. กรอกช่องบังคับอื่นให้ครบ (การวินิจฉัย ICD10 · แพทย์ผู้สั่งจำหน่าย · ข้อมูลทางคลินิก) > กด บันทึกฉบับร่าง
4. โหลดหน้าใหม่ > เปิด Disposition ของผู้ป่วยรายเดิม

## Expected Result
บันทึกสำเร็จ (แจ้งเตือน "บันทึกการจำหน่ายผู้ป่วย ER แล้ว") · ช่อง Free Text แสดงข้อความเดิมครบทุกตัวอักษร

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1
```

### TC-SBH-4253-003 - ตรวจสอบเอกสารสรุปการจำหน่ายที่พิมพ์แสดงข้อความ Free Text ของ รับไว้รักษาต่อIPD

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4253-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา Disposition
2. วิธีจำหน่าย เลือก รับไว้รักษาต่อIPD > พิมพ์ในช่อง Free Text (เช่น "รับไว้ที่หอผู้ป่วยอายุรกรรมชาย 1")
3. กรอกช่องบังคับอื่นให้ครบ > กด ลงนาม
4. กด พิมพ์สรุปการจำหน่าย > เปิดเอกสาร PDF ที่ได้

## Expected Result
เอกสารสรุปการจำหน่ายแสดงวิธีการจำหน่าย รับไว้รักษาต่อIPD พร้อมข้อความ Free Text ตรงกับที่กรอกครบทุกตัวอักษร

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: เพิ่มตามที่ผู้ใช้ขอ 18 พ.ย. 2026 (การ์ดแม่ข้อ 10 "แก้ฟอร์ม discharge ให้ระบุ ipd ไปไหน") · ปุ่ม พิมพ์สรุปการจำหน่าย กดได้หลังลงนามเท่านั้น · ตำแหน่งในเอกสารรอ BA (Requirement gap)
```

## TS-SBH-4253-EDG - ช่อง Free Text แสดงเฉพาะเมื่อเลือก รับไว้รักษาต่อIPD

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4253-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — Disposition
- Requirement ที่อ้างอิง: SBH-4253 — [ER] [ Disposition ] เพิ่ม Free Text box

วัตถุประสงค์
- ยืนยันว่าช่อง Free Text ไม่แสดงกับวิธีจำหน่ายอื่น และหายเมื่อเปลี่ยนจาก IPD

ขอบเขต Requirement
- AC ข้อ 1.1 ("หลัง เลือก รับรักษาไว้ที่ IPD")

ความเสี่ยง
- ช่อง Free Text ค้างอยู่กับวิธีจำหน่ายอื่น บันทึกข้อความ IPD ไปกับผู้ป่วยที่ไม่ได้ Admit

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user แพทย์ ER · ผู้ป่วย ER ที่ยังไม่ลงนาม Disposition
```

### TC-SBH-4253-004 - ตรวจสอบช่อง Free Text ไม่แสดงเมื่อเลือกวิธีจำหน่ายอื่นที่ไม่ใช่ รับไว้รักษาต่อIPD

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4253-004
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา Disposition
2. วิธีจำหน่าย เลือก With Approval

## Expected Result
ไม่มีช่อง Free Text แสดง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1 · นอก AC ตรง ๆ (ตรวจฝั่งที่ไม่ควรแสดง) — ตัดออกได้ · เทคนิค: EP — กลุ่มวิธีจำหน่ายที่ไม่ใช่ IPD
```

### TC-SBH-4253-005 - ตรวจสอบช่อง Free Text หายเมื่อเปลี่ยนจาก รับไว้รักษาต่อIPD เป็นวิธีจำหน่ายอื่น

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4253-005
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา Disposition
2. วิธีจำหน่าย เลือก รับไว้รักษาต่อIPD > ช่อง Free Text แสดง
3. เปลี่ยนวิธีจำหน่ายเป็น With Approval

## Expected Result
ช่อง Free Text หายไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1 · นอก AC ตรง ๆ — ตัดออกได้ · เทคนิค: State Transition — IPD → วิธีอื่น
```
