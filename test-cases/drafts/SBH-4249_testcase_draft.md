# Draft Test Structure — SBH-4249

> สถานะ: **สร้างใน Linear แล้ว 18 พ.ย. 2026** (ผู้ใช้ "สร้างได้") — EXE SBH-4342 · TS-HPY SBH-4344 · TS-EDG SBH-4345 · TC-001–007 = SBH-4346–4352 · connector บัญชี Nawin (Win) (ผู้ใช้เลือก "สร้างเลย assign ผม") · assign Suchat · ห้ามสร้างซ้ำ
> - แยกออกจาก EXE 4 ของ `SBH-4246_testcase_draft.md` (TC เดิม 4 ข้อ) + เพิ่ม Scenario EDG 2 TC (006 / 007 — **นอก AC** ตัดออกได้)
> - 18 พ.ย. 2026 ผู้ใช้สั่ง: ปุ่ม Copy เช็ค 2 หน้า (บันทึกการแพ้ / ประวัติการแพ้ > แก้ไข) → แยก TC-003 เดิมเป็น 003 / 004 · TC ถัดไปเลื่อนเลข +1
> - การ์ดแก้ล่าสุด 18 พ.ย. 2026 15:49 — AC ตรงกับที่ร่างไว้ใน SBH-4246 ไม่มีอะไรเปลี่ยน
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 7 = 10 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label VERSION 2.10.0 ของการ์ดแม่ SBH-4246 — การ์ดนี้ไม่มี label) · Env Dev-X / SBH Prod
> - Label: ใช้ของการ์ดแม่ (🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈) + Suchart ( Jame ) 🥷 · QA Module : ER · QA Sub-module / Feature : ER Physician Note (ตามที่ยืนยันไว้ในร่าง SBH-4246)
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat (ใส่ ID ตรง ๆ) · Project: [SBH] ER
> - ยังไม่ได้สำรวจหน้าจอ Dev-X — การ์ดสถานะ Todo (ยังไม่ขึ้น Dev-X) · ชื่อเมนูอิงหน้าจอปัจจุบัน: เมนูขวา "บันทึกการแพ้" (การ์ดเขียน "บันทึกอาการแพ้") · ช่อง "สรุปอาการแพ้" อยู่ในฟอร์มบันทึกการแพ้ของแต่ละรายการ

Requirement: SBH-4249 — [ER][ER Note ] เพิ่ม Section Pharmacist Note
URL: https://linear.app/cortexcloud/issue/SBH-4249
Parent: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2 (AC ข้อ 1 "Pharmacy note")
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Todo
Labels: ไม่มี · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD) · คอมเมนต์: ไม่มี · Relations: ไม่มี · Sub-issue: ไม่มี

Business Rule
1. เภสัชถูก Consult ประเมินแพ้ยา ที่ ER
2. บันทึก Pharmacist note ที่ ER Note

AC
1. เพิ่ม Section
   1. Pharmacist note → เหมือน Note to nurse
2. เพิ่ม Feature Copy ที่ Section สรุปอาการแพ้ ที่เมนู บันทึกอาการแพ้

ภาพในการ์ด: ER Physician Note ส่วนท้าย (Diagnosis · Doctor diagnosis note · section "Note to nurse" หัวพับได้ มีปุ่ม ⋮ + ลูกศร · ช่อง "Note to Nurse" placeholder "กรอกหมายเหตุถึงพยาบาล") = ต้นแบบของ section Pharmacist note

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบ section Pharmacist note แสดงใน ER Note รูปแบบเดียวกับ Note to nurse | มี section "Pharmacist note" · หัว section พับ / เปิดได้และช่องพิมพ์ข้อความรูปแบบเดียวกับ Note to nurse |
| 002 | HPY | บันทึกข้อความใน section Pharmacist note แล้วแสดงข้อความเดิมเมื่อเปิดใหม่ | บันทึกสำเร็จ · โหลดหน้าใหม่ช่อง Pharmacist note แสดงข้อความเดิมครบทุกตัวอักษร |
| 003 | HPY | ตรวจสอบปุ่ม Copy แสดงที่ section สรุปอาการแพ้ในหน้าบันทึกการแพ้ | section สรุปอาการแพ้ในหน้าบันทึกการแพ้มีปุ่ม Copy |
| 004 | HPY | ตรวจสอบปุ่ม Copy แสดงที่ section สรุปอาการแพ้ในหน้าแก้ไขจากประวัติการแพ้ | section สรุปอาการแพ้ในหน้าแก้ไข (จากประวัติการแพ้) มีปุ่ม Copy |
| 005 | HPY | คัดลอกสรุปอาการแพ้ด้วยปุ่ม Copy แล้ววางในช่อง Pharmacist note ได้ข้อความตรงกัน | ข้อความที่วางในช่อง Pharmacist note ตรงกับสรุปอาการแพ้ทุกตัวอักษร |
| 006 | EDG | บันทึก Pharmacist note และ Note to nurse คนละข้อความแล้วแต่ละ section แสดงข้อความของตัวเอง | โหลดหน้าใหม่ Pharmacist note แสดงข้อความ ก · Note to nurse แสดงข้อความ ข · ไม่สลับ / ไม่ทับกัน |
| 007 | EDG | ตรวจสอบ section Pharmacist note แสดงใน ER Note ของผู้ป่วยประเภท Trauma | ER Note ผู้ป่วย Trauma มี section "Pharmacist note" เหมือนผู้ป่วย Non-Trauma |

## AC → TC

| AC | TC |
|---|---|
| 1.1 (Pharmacist note เหมือน Note to nurse) + Business Rule 2 | 001 · 002 · 006 · 007 |
| 2 (Copy ที่สรุปอาการแพ้) + Business Rule 1 | 003 (หน้าบันทึกการแพ้) · 004 (ประวัติการแพ้ > แก้ไข) · 005 |

ข้อที่คิดไว้แต่ไม่ใส่ (นอก AC / ไม่ทดสอบจริง): บันทึก Pharmacist note ว่าง · ข้อความยาวมาก / อักขระพิเศษ · เปิด ER Note ผู้ป่วยเดียวกัน 2 แท็บแล้วบันทึก Pharmacist note คนละข้อความ · ปุ่ม Copy ตอนช่องสรุปอาการแพ้ว่าง (การ์ดไม่บอกผลที่ต้องได้ → อยู่ใน gap)

## Requirement gap (ถาม BA ก่อนรัน)

**expected behavior**
- Section Pharmacist note อยู่ตำแหน่งไหนของ ER Note (ก่อน / หลัง Note to nurse)
- ข้อความ Pharmacist note ไปแสดงที่ไหนนอกจาก ER Note (Note to nurse ไปที่งานพยาบาล — Pharmacist note ไปที่ใด / ใบสรุป / PDF ไหม)
- ~~ปุ่ม Copy คัดลอกไปที่ clipboard หรือเติมลงช่อง Pharmacist note ให้อัตโนมัติ~~ — ผู้ใช้ยืนยัน 18 พ.ย. 2026: **clipboard** (TC-005)
- ~~"Section สรุปอาการแพ้" อยู่หน้าไหน~~ — ผู้ใช้ยืนยัน 18 พ.ย. 2026: ปุ่ม Copy ต้องมี 2 หน้า = หน้าบันทึกการแพ้ / ประวัติการแพ้ > แก้ไข (TC-003 / 004)
- ถ้ามีแพ้หลายรายการ Copy ได้ทีละรายการหรือรวมทั้งหมด
- Copy ได้ทั้งแท็บ แพ้ยา / แพ้อาหาร / แพ้อื่นๆ หรือเฉพาะแพ้ยา
- "เหมือน Note to nurse" รวมปุ่ม ⋮ (เมนูของ section) ด้วยไหม — มีตัวเลือกอะไรบ้าง

**validation**
- Pharmacist note เป็นช่องบังคับไหม / บันทึก ER Note ได้โดยไม่กรอก Pharmacist note ไหม · จำกัดความยาวไหม

**error handling** — ไม่มีในการ์ด (เช่น Copy ไม่สำเร็จเพราะ browser ไม่ให้สิทธิ์ clipboard ต้องแจ้งอะไร)

**permission / role**
- ใครบันทึก Pharmacist note ได้ (เภสัชกรตาม Business Rule) · ~~เภสัชกรเปิด ER Note ได้ไหม~~ — ผู้ใช้ยืนยัน 18 พ.ย. 2026: **เปิดได้**
- แพทย์ / พยาบาลแก้ Pharmacist note ได้ไหม · เภสัชกรแก้ส่วนอื่นของ ER Note ได้ไหม
- dev-x / SBH Prod มี user เภสัชกรที่เปิดผู้ป่วย ER ได้ไหม (ถ้าไม่มี ใช้ user แพทย์ ER แทน)

**edge cases**
- ผู้ป่วยจำหน่ายแล้ว / ปิด Visit แล้ว เภสัชกรยังบันทึก Pharmacist note ได้ไหม
- มีผู้บันทึกหลายคน (เภสัชกร 2 คน) — ข้อความทับกัน หรือเก็บประวัติผู้บันทึก / เวลา

## ข้อมูลตั้งต้นที่ต้องเตรียม

- dev-x ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น · SBH Prod ใช้ผู้ป่วยทดสอบตามที่ผู้ใช้สั่ง
- **ผู้ป่วย ER A** (Non-Trauma) คัดกรองแล้ว · มีรายการแพ้ยาอย่างน้อย 1 รายการที่กรอก "สรุปอาการแพ้" (ใช้กับ TC-004 / 005 · ถ้าไม่มี ใช้รายการที่บันทึกจาก TC-003) — TC-001–006 (ใช้รายเดียวต่อกันได้)
- **ผู้ป่วย ER B** (Trauma) คัดกรองแล้ว — TC-007
- user เภสัชกร (ตาม Business Rule · เปิด ER Note ได้) — ทุก TC

---

# EXE — SBH-4249

## EXE - CT - 2.10.0  (parent: SBH-4249)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : ER Physician Note, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ER Note (Pharmacist note) / เมนูบันทึกอาการแพ้
- Requirement ที่อ้างอิง: SBH-4249 — [ER][ER Note ] เพิ่ม Section Pharmacist Note
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- Section Pharmacist note ใน ER Note (แบบเดียวกับ Note to nurse) — แสดงและบันทึก
- ปุ่ม Copy ที่ section สรุปอาการแพ้ 2 หน้า: หน้าบันทึกการแพ้ · ประวัติการแพ้ > แก้ไข

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- การ์ดแม่ข้อ 1 "Pharmacy note"
```

## TS-SBH-4249-HPY - เภสัชกรบันทึก Pharmacist note ใน ER Note และคัดลอกสรุปอาการแพ้

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4249-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ER Note / บันทึกอาการแพ้
- Requirement ที่อ้างอิง: SBH-4249 — [ER][ER Note ] เพิ่ม Section Pharmacist Note

วัตถุประสงค์
- ยืนยันว่าเภสัชกรที่ถูก Consult ประเมินแพ้ยาบันทึก Pharmacist note ใน ER Note ได้ และคัดลอกสรุปอาการแพ้มาใช้ได้

ขอบเขต Requirement
- Business Rule ข้อ 1–2
- AC ข้อ 1 (Section Pharmacist note เหมือน Note to nurse)
- AC ข้อ 2 (Feature Copy ที่สรุปอาการแพ้)

ความเสี่ยง
- ผลประเมินแพ้ยาของเภสัชกรไม่ถูกบันทึกในเวชระเบียน ER
- คัดลอกสรุปอาการแพ้ไม่ครบ ทำให้ข้อมูลแพ้ยาผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user เภสัชกร (ตาม Business Rule) · ผู้ป่วย ER A ใช้ต่อกัน TC-001 → 002 → 003 → 004 → 005
- เภสัชกรเปิด ER Note ได้ · ปุ่ม Copy คัดลอกไปที่ clipboard (ยืนยัน 18 พ.ย. 2026)
```

### TC-SBH-4249-001 - ตรวจสอบ section Pharmacist note แสดงใน ER Note รูปแบบเดียวกับ Note to nurse

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER A (Non-Trauma คัดกรองแล้ว) > เปิด ER Note
2. เลื่อนหา section Pharmacist note
3. เทียบกับ section Note to nurse ในหน้าเดียวกัน (หัว section · ปุ่มพับ / เปิด · ช่องพิมพ์ข้อความ)

## Expected Result
มี section "Pharmacist note" · หัว section พับ / เปิดได้ และมีช่องพิมพ์ข้อความ รูปแบบเดียวกับ Note to nurse

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4249-002 - บันทึกข้อความใน section Pharmacist note แล้วแสดงข้อความเดิมเมื่อเปิดใหม่

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER A > เปิด ER Note
2. พิมพ์ข้อความในช่อง Pharmacist note (เช่น "ประเมินแพ้ยา Amoxicillin: ผื่นลมพิษ แนะนำหลีกเลี่ยงกลุ่ม Penicillin")
3. กด บันทึก
4. โหลดหน้าใหม่ > เปิด ER Note ของผู้ป่วยรายเดิม

## Expected Result
บันทึกสำเร็จ · ช่อง Pharmacist note แสดงข้อความเดิมครบทุกตัวอักษร

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 + Business Rule ข้อ 2
```

### TC-SBH-4249-003 - ตรวจสอบปุ่ม Copy แสดงที่ section สรุปอาการแพ้ในหน้าบันทึกการแพ้

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER A
2. เปิดเมนู บันทึกการแพ้ (หน้าบันทึกรายการแพ้ใหม่) > แท็บ แพ้ยา
3. กรอกช่อง สรุปอาการแพ้ (เช่น "ผื่นลมพิษหลังได้ Amoxicillin")
4. ดู section สรุปอาการแพ้

## Expected Result
section สรุปอาการแพ้ในหน้าบันทึกการแพ้มีปุ่ม Copy

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 · หน้าที่ 1 จาก 2 (บันทึกการแพ้) — หน้าที่ 2 ดู TC-004
```

### TC-SBH-4249-004 - ตรวจสอบปุ่ม Copy แสดงที่ section สรุปอาการแพ้ในหน้าแก้ไขจากประวัติการแพ้

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-004
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER A (มีรายการแพ้ยาที่บันทึกสรุปอาการแพ้ไว้แล้ว)
2. เปิด ประวัติการแพ้ > เลือกรายการแพ้ยา > กด แก้ไข
3. ดู section สรุปอาการแพ้

## Expected Result
section สรุปอาการแพ้ในหน้าแก้ไข (จากประวัติการแพ้) มีปุ่ม Copy

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 · หน้าที่ 2 จาก 2 (ประวัติการแพ้ > แก้ไข) — หน้าที่ 1 ดู TC-003
```

### TC-SBH-4249-005 - คัดลอกสรุปอาการแพ้ด้วยปุ่ม Copy แล้ววางในช่อง Pharmacist note ได้ข้อความตรงกัน

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER A > ประวัติการแพ้ > เลือกรายการแพ้ยา > แก้ไข
2. จดข้อความใน section สรุปอาการแพ้ > กดปุ่ม Copy
3. เปิด ER Note > คลิกช่อง Pharmacist note > วาง (Ctrl+V)

## Expected Result
ข้อความที่วางในช่อง Pharmacist note ตรงกับข้อความสรุปอาการแพ้ทุกตัวอักษร

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 + Business Rule ข้อ 1 · ปุ่ม Copy คัดลอกไปที่ clipboard ให้ผู้ใช้วางเอง (ยืนยัน 18 พ.ย. 2026)
```

## TS-SBH-4249-EDG - Pharmacist note แยกจาก Note to nurse และแสดงทุกประเภทผู้ป่วย

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4249-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — ER Note
- Requirement ที่อ้างอิง: SBH-4249 — [ER][ER Note ] เพิ่ม Section Pharmacist Note

วัตถุประสงค์
- ยืนยันว่า section Pharmacist note ที่ทำ "เหมือน Note to nurse" เก็บข้อความแยกจาก Note to nurse และแสดงใน ER Note ทั้งผู้ป่วย Non-Trauma และ Trauma

ขอบเขต Requirement
- AC ข้อ 1 (Section Pharmacist note เหมือน Note to nurse)

ความเสี่ยง
- section ใหม่ใช้ช่องข้อมูลเดียวกับ Note to nurse → ข้อความเภสัชกรทับ / ไปโผล่ในหมายเหตุถึงพยาบาล
- ER Note ประเภท Trauma กับ Non-Trauma มีรายการ section ต่างกัน → section ใหม่ถูกเพิ่มแค่ประเภทเดียว

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- นอก AC (เพิ่มจากความเสี่ยง) — ตัดออกได้ถ้าไม่ต้องการ
- user เภสัชกร · ผู้ป่วย ER A (TC-006) · ผู้ป่วย ER B Trauma (TC-007)
```

### TC-SBH-4249-006 - บันทึก Pharmacist note และ Note to nurse คนละข้อความแล้วแต่ละ section แสดงข้อความของตัวเอง

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-006
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER A > เปิด ER Note
2. พิมพ์ข้อความ ก ในช่อง Pharmacist note (เช่น "Pharmacist: ประเมินแพ้ยาแล้ว")
3. พิมพ์ข้อความ ข ในช่อง Note to Nurse (เช่น "Nurse: เฝ้าระวังผื่น")
4. กด บันทึก > โหลดหน้าใหม่ > เปิด ER Note ของผู้ป่วยรายเดิม

## Expected Result
ช่อง Pharmacist note แสดงข้อความ ก · ช่อง Note to Nurse แสดงข้อความ ข · ข้อความไม่สลับ / ไม่ทับกัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 · นอก AC (ความเสี่ยงช่องข้อมูลซ้ำกับ Note to nurse) · ถ้าเภสัชกรแก้ Note to nurse ไม่ได้ ให้แพทย์ ER กรอกข้อความ ข ก่อน
```

### TC-SBH-4249-007 - ตรวจสอบ section Pharmacist note แสดงใน ER Note ของผู้ป่วยประเภท Trauma

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-007
Case Type: Edge
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER B (Trauma คัดกรองแล้ว) > เปิด ER Note
2. เลื่อนหา section Pharmacist note

## Expected Result
ER Note ของผู้ป่วย Trauma มี section "Pharmacist note" (หัว section + ช่องพิมพ์ข้อความ) เหมือนผู้ป่วย Non-Trauma

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 · นอก AC (ER Note Trauma / Non-Trauma มีรายการ section ต่างกัน — Note to nurse มีทั้ง 2 ประเภท)
```
