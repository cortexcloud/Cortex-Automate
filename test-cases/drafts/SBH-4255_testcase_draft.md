# Draft Test Structure — SBH-4255 [ER] [ Sticker ] Lab

> สถานะ: **สร้างใน Linear แล้ว 18 พ.ย. 2026** (ผู้ใช้สั่ง "สร้างได้" · connector เป็นบัญชี Nawin (Win) ผู้ใช้สั่งให้สร้างในชื่อนี้ · assignee Suchat)
> - EXE SBH-4284 → TS-SBH-4255-HPY SBH-4285 → TC-001 SBH-4286 · TC-002 SBH-4287 · TC-003 SBH-4288
> - ชุดนี้ = EXE 1 + Scenario 1 + TC 3 = 5 ใบ
> - แยกจากร่างรวม `SBH-4246_testcase_draft.md` (EXE 10) — ค่าที่ผู้ใช้ยืนยันแล้ว 18 พ.ย. 2026 ใช้ตามนั้น
> - ต่างจากร่างรวมเดิม: TC-002 เดิมตรวจ 2 อย่าง (ขนาด + ข้อมูลไม่ล้น) → แยกเป็น TC-002 / TC-003 ตามกฎ 1 TC = 1 การตรวจ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label VERSION 2.10.0 ของการ์ดแม่ SBH-4246) · Env Dev-X / SBH Prod
> - การ์ดไม่มี label → ใช้ label ของการ์ดแม่ (🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈)
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat · Project: [SBH] ER
> - ยังไม่ได้สำรวจหน้าจอ Dev-X — การ์ดสถานะ Todo (ยังไม่ขึ้น Dev-X)

Requirement: SBH-4255 — [ER] [ Sticker ] Lab
URL: https://linear.app/cortexcloud/issue/SBH-4255/er-sticker-lab
การ์ดแม่: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2 (AC ข้อ 13 "ปรับไซส์ สตก ให้ แปะบนtube ได้")
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Todo
Labels: ไม่มี · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD) 18 พ.ย. 2026
คอมเมนต์: ไม่มี · Relations: ไม่มี · Sub-Issue: ไม่มี

AC (ตามการ์ด)
1. เพิ่ม ปรับไซส์ สตก ให้ แปะบน tube ได้
   1. เพิ่ม เมนูปริ้น Sticker Lab
   2. ขนาด 13×75 mm 40 mm

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบเมนูพิมพ์ Sticker Lab แสดงให้เลือกในหน้าผู้ป่วย ER | มีเมนู "ปริ้น Sticker Lab" ให้กด |
| 002 | HPY | พิมพ์ Sticker Lab แล้วได้สติ๊กเกอร์ขนาดตามที่การ์ดกำหนด | ขนาดกระดาษในตัวอย่างก่อนพิมพ์ / PDF ตรงกับ "13×75 mm 40 mm" ตามที่ BA ยืนยัน |
| 003 | HPY | ตรวจสอบข้อมูลบน Sticker Lab อยู่ในกรอบสติ๊กเกอร์ขนาดใหม่ | ข้อมูลทุกบรรทัดบนสติ๊กเกอร์อยู่ในกรอบ ไม่ล้น ไม่ถูกตัด อ่านได้ |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- เมนูปริ้น Sticker Lab อยู่ตรงไหน (หน้าผู้ป่วย ER / Order Summary / หน้า Lab)
- "13×75 mm 40 mm" หมายถึงอะไร (tube ขนาด 13×75 mm + สติ๊กเกอร์ยาว 40 mm? · กว้าง × ยาวของสติ๊กเกอร์เท่าไรแน่)
- บนสติ๊กเกอร์ต้องมีข้อมูลอะไร (HN / ชื่อ / LN / barcode / รายการ Lab / วันเวลา)
- 1 Order = กี่ดวง (ดวงต่อ tube / ต่อรายการ Lab)
- "เพิ่ม" กับ "ปรับไซส์" — สติ๊กเกอร์ Lab เดิมใน ER มีอยู่แล้วแล้วปรับขนาด หรือเพิ่มเมนูใหม่ทั้งหมด

**validation**
- ผู้ป่วยไม่มี Order Lab — เมนูกดได้ไหม / แสดงอะไร

**error handling** — ไม่มีในการ์ด

**permission / role**
- ใครพิมพ์ได้ (พยาบาล ER / แพทย์ / Lab)

**edge cases**
- Order Lab ที่ยกเลิกแล้วยังพิมพ์ได้ไหม · พิมพ์ซ้ำได้ไหม

---

# EXE — SBH-4255

## EXE - CT - 2.10.0  (parent: SBH-4255)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : improve sticker, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — พิมพ์ Sticker Lab
- Requirement ที่อ้างอิง: SBH-4255 — [ER] [ Sticker ] Lab
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- เมนูปริ้น Sticker Lab
- ขนาดสติ๊กเกอร์ตามที่การ์ดกำหนด และข้อมูลอยู่ในกรอบ

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

## TS-SBH-4255-HPY - พิมพ์ Sticker Lab ขนาดแปะบน tube ได้

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : improve sticker + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4255-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — Sticker Lab
- Requirement ที่อ้างอิง: SBH-4255 — [ER] [ Sticker ] Lab

วัตถุประสงค์
- ยืนยันว่าพิมพ์ Sticker Lab จาก ER ได้ และขนาดแปะบน tube ได้

ขอบเขต Requirement
- AC ข้อ 1 (แปะบน tube ได้)
- AC ข้อ 1.1 (เมนูปริ้น Sticker Lab)
- AC ข้อ 1.2 (ขนาด 13×75 mm 40 mm)

ความเสี่ยง
- สติ๊กเกอร์ใหญ่เกิน tube แปะไม่ได้ / ข้อมูลถูกตัด ทำให้ระบุตัวอย่างผิดคน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER · ผู้ป่วย ER ที่มี Order Lab อย่างน้อย 1 รายการ
- ตำแหน่งเมนู / ความหมายของขนาด "13×75 mm 40 mm" รอ BA ยืนยัน (Requirement gap)
```

### TC-SBH-4255-001 - ตรวจสอบเมนูพิมพ์ Sticker Lab แสดงให้เลือกในหน้าผู้ป่วย ER

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : improve sticker + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4255-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เปิดหน้าผู้ป่วย ER ที่มี Order Lab
2. หาเมนูพิมพ์สติ๊กเกอร์ของผู้ป่วยรายนั้น

## Expected Result
มีเมนู "ปริ้น Sticker Lab" ให้กด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1
```

### TC-SBH-4255-002 - พิมพ์ Sticker Lab แล้วได้สติ๊กเกอร์ขนาดตามที่การ์ดกำหนด

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : improve sticker + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4255-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เปิดหน้าผู้ป่วย ER ที่มี Order Lab
2. กดเมนู ปริ้น Sticker Lab
3. ดูขนาดกระดาษในหน้าตัวอย่างก่อนพิมพ์ / ไฟล์ PDF ที่ได้

## Expected Result
ขนาดสติ๊กเกอร์ตรงกับที่การ์ดกำหนด "13×75 mm 40 mm" (แปะบน tube ได้)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.2 · ความหมายของขนาดต้องยืนยันกับ BA ก่อนรัน
```

### TC-SBH-4255-003 - ตรวจสอบข้อมูลบน Sticker Lab อยู่ในกรอบสติ๊กเกอร์ขนาดใหม่

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : improve sticker + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4255-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เปิดหน้าผู้ป่วย ER ที่มี Order Lab
2. กดเมนู ปริ้น Sticker Lab
3. ดูข้อมูลบนสติ๊กเกอร์ในหน้าตัวอย่างก่อนพิมพ์ / ไฟล์ PDF ที่ได้

## Expected Result
ข้อมูลทุกบรรทัดบนสติ๊กเกอร์อยู่ในกรอบ ไม่ล้น ไม่ถูกตัด อ่านได้

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 (ให้แปะบน tube ได้) · ข้อมูลที่ต้องมีบนสติ๊กเกอร์รอ BA ยืนยัน (Requirement gap)
```
