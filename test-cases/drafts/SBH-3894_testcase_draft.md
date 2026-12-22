# Draft Test Structure — SBH-3894 [Registration] check box รับยาไปรษณีย์ออกไม่ได้ เมื่อ เลือกการแพทย์ทางไกล

> สถานะ: **สร้างใน Linear แล้ว (2026-12-16)** — EXE SBH-5117 (`EXE - CT - V2.10.0`) → HPY SBH-5118 · EDG SBH-5119 → TC-001–007 = SBH-5120–5126 (Not Run · ห้ามสร้างซ้ำ)
> - **SBH Dev 16 ธ.ค. 2026: ผ่านครบ 7 TC · ลงผลใต้หัว SBH Dev + สถานะ Done on dev-x แล้ว** (spec `tests/modules/registration/SBH-3894-telemedicine-postal.spec.ts`) · หัว SBH Prod ยังว่าง
> - ผู้ใช้ตอบ "สร้างได้" ใช้ค่าที่แนะนำ · connector Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · assign Suchat
> - การ์ดมี Sub-Issue แค่การ์ด Dev `SBH-3899` (Done) · ยังไม่มี EXE / TC เดิม · คอมเมนต์ Anirut "Pass on Dev-x" 2 ธ.ค.
> - ยึด Acceptance Criteria 3 ข้อ · 1 TC = 1 พฤติกรรม · ใส่เฉพาะข้อที่จะทดสอบจริง
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 7 = **10 ใบ** (HPY 4 · EDG 3)
> - ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972
> - Run Type CT (การ์ดผูก Cycle) · Version V2.10.0 (label `VERSION 2.10.0`) · Project: - (การ์ดแม่ไม่มี) · Priority การ์ดแม่ Urgent · Assignee: Suchat
> - **ค่าที่แนะนำ (รอผู้ใช้ยืนยัน):** Env SBH Dev / SBH Prod · `QA Module : Reception` + `QA Sub-module / Feature : Registration` (มีใน Linear แล้ว · ใช้กับ SBH-2360)

Requirement: SBH-3894 — [Registration] check box รับยาไปรษณีย์ออกไม่ได้ เมื่อ เลือกการแพทย์ทางไกล
URL: https://linear.app/cortexcloud/issue/SBH-3894
Project: - · Team: SBH Project · Priority: Urgent · State: Testing
Assignee: Anirut (Aof) · สร้างโดย Chalermrat (Bess) · Labels: VERSION 2.10.0, 🍄 Improvement, For OPD Biz Sim - SBH
การ์ดที่เกี่ยวข้อง: `SBH-3899` (cortex-ui — Done) · CTXN-13333 (รวม requirement 2.10.0)

## AC → TC

| AC | Expected ตามการ์ด | TC |
|---|---|---|
| 1 | ติ๊ก "การแพทย์ทางไกล" → "ต้องการรับยาทางไปรษณีย์" ถูกติ๊กอัตโนมัติ | 001 · 006 |
| 2 | ติ๊ก "ต้องการรับยาทางไปรษณีย์" ออกได้ โดย "การแพทย์ทางไกล" ยังติ๊กอยู่ | 002 · 007 |
| 3 | กด "สร้าง" → Visit บันทึกค่า "ต้องการรับยาทางไปรษณีย์" ตามที่ User เลือกล่าสุด | 003 · 004 · 005 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบช่องต้องการรับยาทางไปรษณีย์ถูกติ๊กอัตโนมัติเมื่อติ๊กการแพทย์ทางไกล | "ต้องการรับยาทางไปรษณีย์" ถูกติ๊กอัตโนมัติทันที |
| 002 | HPY | ทดสอบติ๊กช่องต้องการรับยาทางไปรษณีย์ออกได้เมื่อเลือกการแพทย์ทางไกล | "ต้องการรับยาทางไปรษณีย์" ไม่ถูกติ๊ก · "การแพทย์ทางไกล" ยังติ๊กอยู่ |
| 003 | HPY | บันทึก Visit การแพทย์ทางไกลโดยไม่ต้องการรับยาทางไปรษณีย์ | สร้าง Visit สำเร็จ · แก้ไข Visit แสดง "ต้องการรับยาทางไปรษณีย์" ไม่ถูกติ๊ก |
| 004 | HPY | บันทึก Visit การแพทย์ทางไกลโดยคงค่าต้องการรับยาทางไปรษณีย์ที่ติ๊กอัตโนมัติ | สร้าง Visit สำเร็จ · แก้ไข Visit แสดง "ต้องการรับยาทางไปรษณีย์" ถูกติ๊ก |
| 005 | EDG | บันทึกค่าต้องการรับยาทางไปรษณีย์ตามที่เลือกล่าสุดเมื่อติ๊กออกแล้วติ๊กกลับก่อนกดสร้าง | สร้าง Visit สำเร็จ · แก้ไข Visit แสดง "ต้องการรับยาทางไปรษณีย์" ถูกติ๊ก |
| 006 | EDG | ตรวจสอบช่องต้องการรับยาทางไปรษณีย์ถูกติ๊กอัตโนมัติอีกครั้งเมื่อติ๊กการแพทย์ทางไกลออกแล้วติ๊กใหม่ | หลังติ๊ก "การแพทย์ทางไกล" ใหม่ "ต้องการรับยาทางไปรษณีย์" ถูกติ๊กอัตโนมัติ |
| 007 | EDG | ตรวจสอบช่องต้องการรับยาทางไปรษณีย์ไม่ถูกติ๊กกลับเองเมื่อแก้ไขข้อมูลอื่นในหน้าจัดการ Visit | "ต้องการรับยาทางไปรษณีย์" ยังไม่ถูกติ๊ก · "การแพทย์ทางไกล" ยังติ๊กอยู่ |

## ก่อนรันต้องรู้

- ทาง: ค้นผู้ป่วย (มี HN) > แท็บ "จัดการ Visit" > แถวรายการเข้ารับบริการ คอลัมน์ "การแพทย์ทางไกล" (checkbox) · ส่วน "ข้อมูลเพิ่มเติม" มี checkbox "ต้องการรับยาทางไปรษณีย์" (ข้าง Refer-in) · ปุ่ม "สร้าง" มุมขวาล่าง (ตามรูปในการ์ด)
- ตรวจค่าที่บันทึก: เมนูซ้าย "ประวัติการรับบริการ" > คลิก EN > แผง "แก้ไข Visit" มี checkbox "ต้องการรับยาทางไปรษณีย์" (ฟอร์มโหลดค่าเดิมช้า — รอให้ค่านิ่งก่อนอ่าน)
- ทุก TC ใช้ผู้ป่วยที่ยังไม่มี Visit เปิดวันนี้ (ไม่งั้นสร้าง Visit ซ้ำไม่ได้) · TC 003 / 004 / 005 สร้าง Visit จริง 1 Visit ต่อ TC
- TC 007 "ข้อมูลอื่น" = เปลี่ยน Location หรือ Note/Remark ของแถว (ไม่แตะช่องการแพทย์ทางไกล)

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

Expected behavior
1. ติ๊ก "การแพทย์ทางไกล" ออก — "ต้องการรับยาทางไปรษณีย์" ต้องถูกติ๊กออกอัตโนมัติด้วยไหม การ์ดไม่ระบุ
2. แก้ไข Visit ภายหลัง (แผงแก้ไข Visit จากประวัติการรับบริการ) — การ์ดพูดถึงตอนเปิด Visit เท่านั้น · ติ๊กการแพทย์ทางไกลในแผงแก้ไขแล้วต้อง Auto ติ๊กไปรษณีย์ไหม
3. ผลต่อห้องยา — Visit การแพทย์ทางไกลที่ไม่ติ๊กไปรษณีย์ ต้องไม่ไปขึ้นแท็บ "ยาไปรษณีย์" ใช่ไหม การ์ดไม่ระบุ

Edge cases
4. คำขอ / Visit ที่มีหลายแถวรายการเข้ารับบริการ และติ๊กการแพทย์ทางไกลแค่บางแถว — ช่องไปรษณีย์ (มีช่องเดียว) ควรเป็นอย่างไร
5. ช่องทางเปิด Visit อื่น (คำขอ Walk-in > ลงตาราง · นัดหมาย > เช็คอิน) มี checkbox การแพทย์ทางไกลด้วยไหม · ต้องทำงานเหมือนกันไหม

Permission / role
6. role ใดเปิด Visit การแพทย์ทางไกลได้ (เวชระเบียน / พยาบาล / Super_User) — การ์ดไม่ระบุ ใช้ user เวชระเบียนเป็นค่าเริ่ม

---

# EXE — SBH-3894

## EXE - CT - V2.10.0  (parent: SBH-3894)

Status: Ready for Testing · Labels: 🍄 Improvement, For OPD Biz Sim - SBH, VERSION 2.10.0, Suchart ( Jame ) 🥷 + QA Module : Reception + QA Sub-module / Feature : Registration + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: Registration — จัดการ Visit (การแพทย์ทางไกล / ต้องการรับยาทางไปรษณีย์)
- Requirement ที่อ้างอิง: SBH-3894 — [Registration] check box รับยาไปรษณีย์ออกไม่ได้ เมื่อ เลือกการแพทย์ทางไกล
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ติ๊ก "การแพทย์ทางไกล" แล้ว "ต้องการรับยาทางไปรษณีย์" ถูกติ๊กอัตโนมัติ (เหมือนเดิม)
- ติ๊ก "ต้องการรับยาทางไปรษณีย์" ออกได้ โดย "การแพทย์ทางไกล" ยังติ๊กอยู่
- กด "สร้าง" แล้ว Visit บันทึกค่า "ต้องการรับยาทางไปรษณีย์" ตามที่เลือกล่าสุด

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

# Scenario และ Test Case

## TS-SBH-3894-HPY - เลือกรับยาทางไปรษณีย์ได้เองเมื่อเปิด Visit การแพทย์ทางไกล

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3894-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Registration — จัดการ Visit
- Requirement ที่อ้างอิง: SBH-3894 — [Registration] check box รับยาไปรษณีย์ออกไม่ได้ เมื่อ เลือกการแพทย์ทางไกล

วัตถุประสงค์
- ยืนยันว่าระบบยัง Auto ติ๊กรับยาทางไปรษณีย์เมื่อเลือกการแพทย์ทางไกล และผู้ใช้ติ๊กออกได้ โดย Visit บันทึกตามค่าที่เลือก

ขอบเขต Requirement
- AC 1 · AC 2 · AC 3

ความเสี่ยง
- ผู้ป่วยการแพทย์ทางไกลที่จะมารับยาเองถูกบันทึกเป็นรับยาทางไปรษณีย์ ห้องยาส่งยาผิดช่องทาง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-3894-001 - ตรวจสอบช่องต้องการรับยาทางไปรษณีย์ถูกติ๊กอัตโนมัติเมื่อติ๊กการแพทย์ทางไกล

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-3894-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี HN · ยังไม่มี Visit เปิดวันนี้
2. Login ด้วย user เวชระเบียน > ค้นผู้ป่วย > แท็บ "จัดการ Visit"
3. เลือกคลินิก / Location ของแถวรายการเข้ารับบริการ
4. ติ๊ก "การแพทย์ทางไกล" ของแถว

## Expected Result
ช่อง "ต้องการรับยาทางไปรษณีย์" ในส่วนข้อมูลเพิ่มเติม ถูกติ๊กอัตโนมัติทันที

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-3894-002 - ทดสอบติ๊กช่องต้องการรับยาทางไปรษณีย์ออกได้เมื่อเลือกการแพทย์ทางไกล

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-3894-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี HN · ยังไม่มี Visit เปิดวันนี้
2. ค้นผู้ป่วย > แท็บ "จัดการ Visit" > เลือกคลินิก / Location
3. ติ๊ก "การแพทย์ทางไกล" ("ต้องการรับยาทางไปรษณีย์" ถูกติ๊กอัตโนมัติ)
4. กดติ๊ก "ต้องการรับยาทางไปรษณีย์" ออก

## Expected Result
"ต้องการรับยาทางไปรษณีย์" เปลี่ยนเป็นไม่ถูกติ๊ก · "การแพทย์ทางไกล" ยังติ๊กอยู่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-3894-003 - บันทึก Visit การแพทย์ทางไกลโดยไม่ต้องการรับยาทางไปรษณีย์

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-3894-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี HN · ยังไม่มี Visit เปิดวันนี้
2. ค้นผู้ป่วย > แท็บ "จัดการ Visit" > เลือกคลินิก / Location
3. ติ๊ก "การแพทย์ทางไกล" > ติ๊ก "ต้องการรับยาทางไปรษณีย์" ออก
4. กด "สร้าง"
5. เมนูซ้าย "ประวัติการรับบริการ" > คลิก EN ของ Visit ที่สร้าง > ดูแผง "แก้ไข Visit"

## Expected Result
สร้าง Visit สำเร็จ · แผงแก้ไข Visit แสดง "ต้องการรับยาทางไปรษณีย์" ไม่ถูกติ๊ก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-3894-004 - บันทึก Visit การแพทย์ทางไกลโดยคงค่าต้องการรับยาทางไปรษณีย์ที่ติ๊กอัตโนมัติ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-3894-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี HN · ยังไม่มี Visit เปิดวันนี้
2. ค้นผู้ป่วย > แท็บ "จัดการ Visit" > เลือกคลินิก / Location
3. ติ๊ก "การแพทย์ทางไกล" (ไม่แตะ "ต้องการรับยาทางไปรษณีย์" ที่ถูกติ๊กอัตโนมัติ)
4. กด "สร้าง"
5. เมนูซ้าย "ประวัติการรับบริการ" > คลิก EN ของ Visit ที่สร้าง > ดูแผง "แก้ไข Visit"

## Expected Result
สร้าง Visit สำเร็จ · แผงแก้ไข Visit แสดง "ต้องการรับยาทางไปรษณีย์" ถูกติ๊ก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / AC 3
```

## TS-SBH-3894-EDG - สลับค่าช่องการแพทย์ทางไกลและรับยาทางไปรษณีย์หลายครั้งก่อนสร้าง Visit

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3894-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Registration — จัดการ Visit
- Requirement ที่อ้างอิง: SBH-3894 — [Registration] check box รับยาไปรษณีย์ออกไม่ได้ เมื่อ เลือกการแพทย์ทางไกล

วัตถุประสงค์
- ยืนยันว่าค่าที่บันทึกเป็นค่าที่ผู้ใช้เลือกล่าสุด และ Auto ติ๊กไม่กลับมาทับค่าที่ผู้ใช้เลือกเมื่อแก้ไขส่วนอื่น

ขอบเขต Requirement
- AC 1 · AC 2 · AC 3 ("ตามที่ User เลือกล่าสุด")

ความเสี่ยง
- หน้าจอ Auto ติ๊กไปรษณีย์กลับเองเมื่อแก้ช่องอื่น (สาเหตุเดิมของบั๊ก) ผู้ใช้ไม่ทันสังเกตแล้วบันทึกผิด
- ค่าที่บันทึกไม่ตรงกับค่าบนหน้าจอเมื่อสลับไปมาหลายครั้ง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-3894-005 - บันทึกค่าต้องการรับยาทางไปรษณีย์ตามที่เลือกล่าสุดเมื่อติ๊กออกแล้วติ๊กกลับก่อนกดสร้าง

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-3894-005
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี HN · ยังไม่มี Visit เปิดวันนี้
2. ค้นผู้ป่วย > แท็บ "จัดการ Visit" > เลือกคลินิก / Location
3. ติ๊ก "การแพทย์ทางไกล" > ติ๊ก "ต้องการรับยาทางไปรษณีย์" ออก > ติ๊ก "ต้องการรับยาทางไปรษณีย์" กลับ
4. กด "สร้าง"
5. เมนูซ้าย "ประวัติการรับบริการ" > คลิก EN ของ Visit ที่สร้าง > ดูแผง "แก้ไข Visit"

## Expected Result
สร้าง Visit สำเร็จ · แผงแก้ไข Visit แสดง "ต้องการรับยาทางไปรษณีย์" ถูกติ๊ก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 — เทคนิค: State Transition (ติ๊ก → ออก → ติ๊ก)
```

### TC-SBH-3894-006 - ตรวจสอบช่องต้องการรับยาทางไปรษณีย์ถูกติ๊กอัตโนมัติอีกครั้งเมื่อติ๊กการแพทย์ทางไกลออกแล้วติ๊กใหม่

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-3894-006
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี HN · ยังไม่มี Visit เปิดวันนี้
2. ค้นผู้ป่วย > แท็บ "จัดการ Visit" > เลือกคลินิก / Location
3. ติ๊ก "การแพทย์ทางไกล" > ติ๊ก "ต้องการรับยาทางไปรษณีย์" ออก
4. ติ๊ก "การแพทย์ทางไกล" ออก แล้วติ๊กใหม่

## Expected Result
หลังติ๊ก "การแพทย์ทางไกล" ใหม่ "ต้องการรับยาทางไปรษณีย์" ถูกติ๊กอัตโนมัติ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 — เทคนิค: State Transition · ช่องไปรษณีย์ตอนติ๊กการแพทย์ทางไกลออก (ขั้น 4 ก่อนติ๊กใหม่) ไม่ตรวจ — gap ข้อ 1
```

### TC-SBH-3894-007 - ตรวจสอบช่องต้องการรับยาทางไปรษณีย์ไม่ถูกติ๊กกลับเองเมื่อแก้ไขข้อมูลอื่นในหน้าจัดการ Visit

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-3894-007
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี HN · ยังไม่มี Visit เปิดวันนี้
2. ค้นผู้ป่วย > แท็บ "จัดการ Visit" > เลือกคลินิก / Location
3. ติ๊ก "การแพทย์ทางไกล" > ติ๊ก "ต้องการรับยาทางไปรษณีย์" ออก
4. เปลี่ยน Location ของแถว และพิมพ์ Note/Remark

## Expected Result
"ต้องการรับยาทางไปรษณีย์" ยังไม่ถูกติ๊ก · "การแพทย์ทางไกล" ยังติ๊กอยู่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```
