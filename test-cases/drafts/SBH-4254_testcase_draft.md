# Draft Test Structure — SBH-4254

> สถานะ: **สร้างใน Linear แล้ว 18 พ.ย. 2026** — ผู้ใช้ตอบ "สร้างได้ assign ผม" · connector เป็นบัญชี Nawin (Win) · assignee Suchat ทุกใบ
> - EXE `SBH-4270` · HPY `SBH-4271` · เลข TC → SBH: 001=4272 · 002=4273 · 003=4275 · 004=4276 (4274 เป็นการ์ดของคนอื่น)
> - ชุดนี้ = EXE 1 + Scenario 1 (HPY) + TC 4 = 6 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ใน Linear ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - **คำอธิบายของผู้ใช้ 18 พ.ย. 2026:**
>   1. ช่อง `แพทย์` **แยก**จากช่อง `แพทย์ร่วมทำ`
>   2. ช่อง `แพทย์ร่วมทำ` ลักษณะเหมือนช่อง `พยาบาล` (dropdown) ใส่ชื่อได้มากกว่า 1 คน
>   3. ช่อง `แพทย์` ใส่ได้ 1 คน และ**เลือกแพทย์ไม่ได้** → ผู้ใช้สั่ง **"AC 1 ไม่ต้องทำแล้ว"** — ตัด TC แก้ช่องแพทย์ (v3 TC 001 / 002 / 007) และ Scenario EDG ออก
> - **ผู้ใช้ยืนยันค่าแล้ว 18 พ.ย. 2026** ("ใช้ค่าที่แนะนำ"): Run Type CT (การ์ดอยู่ใน Cycle 32) · Scope / Version Cycle 32 · Env Dev-X / SBH Prod · QA Module : ER · QA Sub-module / Feature : Visit Management
> - Linear connector 18 พ.ย. = บัญชี Nawin (Win) ไม่ใช่ Suchat — รอผู้ใช้เลือก (สร้างเลย assign Suchat / สลับบัญชีก่อน)
> - การ์ด State Todo (ยังไม่ได้พัฒนา) · ไม่มี Sub-Issue / คอมเมนต์ / Relations / label · ยังไม่ได้สำรวจหน้าจอ — ตำแหน่งช่องแพทย์ร่วมทำและวิธีบันทึกใน Test Step ต้องยืนยันหลัง deploy

Requirement: SBH-4254 — [ER] [ Overview ] เพิ่มแพทย์ผู้ร่วมรักษา
URL: https://linear.app/cortexcloud/issue/SBH-4254/er-overview-เพมแพทยผรวมรกษา
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Todo · Cycle: Cycle 32
Parent: SBH-4246 [ER] [ Feedback ] ส่งมอบงาน ER 2 (ข้อ 12 "เพิ่มแพทย์ผู้ร่วมรักษา")
Labels: ไม่มี · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD)
Scope / Version = Cycle 32 (การ์ดไม่มี label VERSION → ใช้ชื่อ Cycle ตามลำดับ resolve)

AC ตามการ์ด
1. สามารถ Edit แพทย์ที่เลือกคนแรกได้ — **ไม่ทำ TC (ผู้ใช้สั่ง 18 พ.ย. 2026: ช่องแพทย์เลือกแพทย์ไม่ได้ · "AC 1 ไม่ต้องทำแล้ว")**
2. สามารถเพิ่มแพทย์ผู้ร่วมรักษาได้

รูปในการ์ด: หน้า Visit ER แท็บ Overview > Clinical Summary — กรอบน้ำเงินที่ช่อง `แพทย์` (ค่า "ดร. วิชัย รัตน์ เอื้อเฟื้อ" แสดงเป็นช่องอ่านอย่างเดียว ต่างจากช่อง `พยาบาล` ที่เป็น dropdown "เลือกพยาบาล")

## เกณฑ์ → TC

| ข้อในการ์ด / คำอธิบายผู้ใช้ | เรื่อง | TC |
|---|---|---|
| AC 1 | แก้แพทย์คนแรก | ไม่ทำ (ผู้ใช้สั่ง) |
| AC 2 + คำอธิบายข้อ 1–2 | มีช่องแพทย์ร่วมทำแยกจากช่องแพทย์ เป็น dropdown แบบช่องพยาบาล | 001 |
| AC 2 | เพิ่มแพทย์ร่วมทำ 1 คน | 002 |
| AC 2 + คำอธิบายข้อ 2 | เพิ่มแพทย์ร่วมทำมากกว่า 1 คน | 003 |
| AC 2 | แพทย์ร่วมทำทุกคนยังอยู่หลังโหลดหน้าใหม่ | 004 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดงช่องแพทย์ร่วมทำแยกจากช่องแพทย์ใน Clinical Summary | มีช่อง แพทย์ร่วมทำ แยกจากช่อง แพทย์ · เป็น dropdown ลักษณะเดียวกับช่อง พยาบาล · ยังไม่มีชื่อแพทย์ · กดแล้วแสดงรายชื่อแพทย์ให้เลือก |
| 002 | HPY | ตรวจสอบการเพิ่มแพทย์ร่วมทำ 1 คน | บันทึกสำเร็จ · ช่องแพทย์ร่วมทำแสดงแพทย์ C · ช่องแพทย์ยังเป็นแพทย์ A |
| 003 | HPY | ตรวจสอบการเพิ่มแพทย์ร่วมทำมากกว่า 1 คน | บันทึกสำเร็จ · ช่องแพทย์ร่วมทำแสดงแพทย์ C และแพทย์ D ครบ · ช่องแพทย์ยังเป็นแพทย์ A |
| 004 | HPY | ตรวจสอบแพทย์ร่วมทำทุกคนยังคงแสดงหลังโหลดหน้าใหม่ | ช่องแพทย์ร่วมทำแสดงแพทย์ C และแพทย์ D ครบ · ช่องแพทย์ยังเป็นแพทย์ A |

---

## EXE

### EXE - CT - Cycle 32

Status: Ready for Testing · Assignee: Suchat · Milestone: ER - เก็บตก, edge case · Labels: Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Visit Management + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: Cycle 32
- Module: ER
- Requirement ที่อ้างอิง: SBH-4254 [ER] [ Overview ] เพิ่มแพทย์ผู้ร่วมรักษา
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- เพิ่มแพทย์ร่วมทำในช่องแพทย์ร่วมทำที่แยกจากช่องแพทย์ ใน Clinical Summary (แท็บ Overview) ได้มากกว่า 1 คน

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## Scenario

### TS-SBH-4254-HPY - เพิ่มแพทย์ร่วมทำใน Clinical Summary

Status: Ready for Testing · Labels: Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Visit Management + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4254-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER
- Requirement ที่อ้างอิง: SBH-4254 [ER] [ Overview ] เพิ่มแพทย์ผู้ร่วมรักษา

วัตถุประสงค์
- ยืนยันว่าเพิ่มแพทย์ร่วมทำในช่องที่แยกจากช่องแพทย์ได้หลายคน โดยค่าที่บันทึกคงอยู่

ขอบเขต Requirement
- AC 2 สามารถเพิ่มแพทย์ผู้ร่วมรักษาได้ (ช่องแพทย์ร่วมทำแยกจากช่องแพทย์ · dropdown แบบช่องพยาบาล · ใส่ได้มากกว่า 1 คน)

ความเสี่ยง
- หน้าจอแสดงค่าใหม่แต่ไม่ได้บันทึกจริง โหลดหน้าแล้วหาย
- ช่องแพทย์ร่วมทำบันทึกได้แค่คนล่าสุด คนก่อนหน้าหาย
- การบันทึกแพทย์ร่วมทำไปเปลี่ยนค่าในช่องแพทย์

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

## Test Case

### TC-SBH-4254-001 - แสดงช่องแพทย์ร่วมทำแยกจากช่องแพทย์ใน Clinical Summary

Status: Not Run · Priority: High · Labels: Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Visit Management + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4254-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (คัดกรองแล้ว · ช่องแพทย์ = แพทย์ A · ยังไม่มีแพทย์ร่วมทำ)
2. ที่แท็บ Overview ดูส่วน Clinical Summary
3. กดช่อง แพทย์ร่วมทำ

## Expected Result
มีช่อง แพทย์ร่วมทำ แยกจากช่อง แพทย์ · เป็น dropdown ลักษณะเดียวกับช่อง พยาบาล · ยังไม่มีชื่อแพทย์ · กดแล้วแสดงรายชื่อแพทย์ให้เลือก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 + คำอธิบายผู้ใช้ 18 พ.ย. 2026 (ช่องแยก · ลักษณะเหมือนช่องพยาบาล) · ไม่ต้องกดบันทึก
```

### TC-SBH-4254-002 - ตรวจสอบการเพิ่มแพทย์ร่วมทำ 1 คน

Status: Not Run · Priority: High · Labels: Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Visit Management + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4254-002
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-001 (ผู้ป่วย ER A · ช่องแพทย์ = แพทย์ A · ยังไม่มีแพทย์ร่วมทำ)
2. ที่ช่อง แพทย์ร่วมทำ เลือกแพทย์ C
3. บันทึก

## Expected Result
บันทึกสำเร็จ · ช่องแพทย์ร่วมทำแสดงแพทย์ C · ช่องแพทย์ยังเป็นแพทย์ A

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · Test Data แพทย์ C = แพทย์ ER คนละคนกับแพทย์ A ใน env ที่รัน · วิธีบันทึก (ปุ่มบันทึก / บันทึกอัตโนมัติเมื่อเลือก) ยืนยันหลังสำรวจหน้าจอ
```

### TC-SBH-4254-003 - ตรวจสอบการเพิ่มแพทย์ร่วมทำมากกว่า 1 คน

Status: Not Run · Priority: High · Labels: Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Visit Management + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4254-003
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-002 (ผู้ป่วย ER A · ช่องแพทย์ร่วมทำ = แพทย์ C)
2. ที่ช่อง แพทย์ร่วมทำ เลือกแพทย์ D เพิ่ม (ไม่เอาแพทย์ C ออก)
3. บันทึก

## Expected Result
บันทึกสำเร็จ · ช่องแพทย์ร่วมทำแสดงแพทย์ C และแพทย์ D ครบ · ช่องแพทย์ยังเป็นแพทย์ A

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 + คำอธิบายผู้ใช้ 18 พ.ย. 2026 (ใส่ชื่อได้มากกว่า 1 คน)
```

### TC-SBH-4254-004 - ตรวจสอบแพทย์ร่วมทำทุกคนยังคงแสดงหลังโหลดหน้าใหม่

Status: Not Run · Priority: High · Labels: Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Visit Management + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4254-004
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-003 (ผู้ป่วย ER A · ช่องแพทย์ = แพทย์ A · ช่องแพทย์ร่วมทำ = แพทย์ C · แพทย์ D)
2. โหลดหน้าใหม่ (F5)
3. เปิดแท็บ Overview > Clinical Summary ดูช่อง แพทย์ และ แพทย์ร่วมทำ

## Expected Result
ช่องแพทย์ร่วมทำแสดงแพทย์ C และแพทย์ D ครบ · ช่องแพทย์ยังเป็นแพทย์ A

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · ตรวจว่าค่าบันทึกลงระบบจริงครบทุกคน
```

---

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

expected behavior
- ชื่อช่องบนหน้าจอใช้ "แพทย์ร่วมทำ" หรือ "แพทย์ผู้ร่วมรักษา"
- ลบแพทย์ร่วมทำที่เพิ่มแล้วออกได้ไหม
- แพทย์ร่วมทำต้องไปแสดงที่อื่นไหม เช่น Disposition (`สรุปโดย > แพทย์ร่วมทำ` ดึงค่าจาก Overview ไหม) · ER Summary · การ์ดผู้ป่วยบนบอร์ด ER · ตัวกรองแพทย์ในรายการผู้ป่วย ER
- มีประวัติว่าใครเพิ่มแพทย์ร่วมทำ เมื่อไหร่ ไหม
- AC 1 "Edit แพทย์ที่เลือกคนแรกได้" ยังอยู่ในการ์ด แต่ผู้ใช้สั่งไม่ทำ (ช่องแพทย์เลือกแพทย์ไม่ได้) — ควรแจ้ง BA ให้แก้ AC ในการ์ด

validation
- เพิ่มแพทย์ร่วมทำได้สูงสุดกี่คน
- เลือกแพทย์คนเดียวกับช่องแพทย์ในช่องแพทย์ร่วมทำได้ไหม — ถ้าไม่ได้ ระบบแจ้งอย่างไร

permission / role
- role ไหนเพิ่มแพทย์ร่วมทำได้ (แพทย์ · พยาบาล · Super_User)

edge cases
- เพิ่มได้ถึงขั้นไหนของ Visit (หลังลงนาม Physician Note · หลัง Disposition · หลังจำหน่าย)
