# SBH-1321 — [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง — Test Coverage

- Requirement: https://linear.app/cortexcloud/issue/SBH-1321
- สร้างจาก Acceptance Criteria ของการ์ด ตาม skill `linear-testcase-writer` (แบบ atomic: 1 TC = 1 จุดตรวจ)
- สถานะไฟล์นี้: **สร้างใน Linear แล้ว 22 ต.ค. 2026** — EXE SBH-2887 · Scenario SBH-2888 · TC-001–006 = SBH-2889–2894 (ผลรันจริง + ภาพ + วิดีโออยู่ในการ์ด Linear)
- รวม: 1 EXE, 1 Scenario, **6 Test Case** (Required 5 · Optional 1)
- **ความเข้าใจ requirement (ผู้ใช้ยืนยัน 22 ต.ค. 2026):** ระบบไม่ดึงสิทธิจาก Visit ก่อนหน้ามาเอง — เปิด Visit ใหม่หลังปิด Visit เดิมแล้ว ผู้ใช้เลือก "เพิ่มสิทธิ" หรือ "ดึงประวัติ" เอง · ดึงสิทธิมาแล้ว แถวนั้นแสดงแค่ชื่อสิทธิ field ที่ต้องกรอกเองต้องว่างทั้งหมด (Auth Code, วันเวลาที่ได้ Auth Code, วงเงิน, หมายเหตุ, เลข Refer ฯลฯ) — "ลูกหนี้" ระบบเติมตามสิทธิ ไม่นับ
- Label ที่ยืนยันแล้ว: `QA Module : Reception` · `QA Sub-module / Feature : Visit Management`
- ผลสำรวจบน DEV-X (22 ต.ค. 2026, HN 6932057) ใส่ไว้ใน "หมายเหตุ" ของแต่ละ TC — ช่อง Actual Result ยังว่าง รอรันจริง

### การ map AC → TC

| AC ในการ์ด | TC |
|---|---|
| ดึงประวัติ — Auth Code ต้องไม่ pre-fill | 001 |
| ดึงประวัติ — field อื่นที่ต้องกรอกต้องว่าง | 002 |
| เพิ่มสิทธิ — ก่อนสร้าง Visit (dropdown ในฟอร์มจัดการ Visit) | 003 |
| เพิ่มสิทธิ — หลังสร้าง Visit แล้ว (หน้าแก้ไข Visit) | 004 |
| เพิ่มสิทธิ — เพิ่มรหัสสิทธิที่ทะเบียนผู้ป่วยก่อนเปิด Visit | 005 |
| กดปุ่มตรวจสอบสิทธิ — ผู้ใช้ให้ใช้การเพิ่มสิทธิแทน เพราะ DEV-X ไม่มีเครื่องอ่านบัตร | 006 (Optional · Not Test) |

ทุก TC ใช้ precondition เดียวกัน: Visit ก่อนหน้าใช้สิทธิ UC + กรอก Auth Code และค่าอื่นแล้ว และปิด Visit ที่การเงินแล้ว

### Requirement gap

- **expected behavior**: AC เขียนว่า "ค่าอื่นๆ ยังต้องสามารถ Pre-fill ได้เหมือนเดิม" แต่ผู้ใช้ยืนยันว่า field ที่กรอกเองต้องว่างทั้งหมด แสดงแค่ชื่อสิทธิ — ควรขอให้ PO แก้ข้อความ AC ให้ตรงกัน
- **edge cases**: ฟอร์มจัดการ Visit เก็บฉบับร่างในเบราว์เซอร์ ต้องปิดแท็บหรือล้างฉบับร่างก่อนเริ่มทุก TC

---

## EXE

### EXE - CT - VERSION 2.8.0

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: VERSION 2.8.0
- Module: Registration — จัดการ Visit
- Requirement ที่อ้างอิง: SBH-1321 - [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง
- Environment: DEV-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- Auth Code ไม่ pre-fill เมื่อดึงประวัติ
- Auth Code ไม่ pre-fill เมื่อเพิ่มสิทธิ UC (ก่อนสร้าง Visit / หลังสร้าง Visit / ทะเบียนผู้ป่วย)
- แถวสิทธิที่ดึงมาแสดงแค่ชื่อสิทธิ field อื่นที่ต้องกรอกว่าง

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## Scenario

### TS-SBH-1321-HPY - เรียกใช้สิทธิ UC ใน Visit ใหม่แล้วแถวสิทธิแสดงแค่ชื่อสิทธิ ไม่ pre-fill Auth Code และ field อื่น

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1321-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Registration — จัดการ Visit
- Requirement ที่อ้างอิง: SBH-1321 - [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง

วัตถุประสงค์
- ยืนยันว่าทุกทางที่เรียกใช้สิทธิ UC ระบบไม่เติม Auth Code และ field อื่นที่ต้องกรอกจาก Visit ก่อนหน้า แสดงแค่ชื่อสิทธิ

ขอบเขต Requirement
- เปิด Visit ใหม่หลังปิด Visit เดิมที่ใช้สิทธิ UC
- ดึงประวัติ
- เพิ่มสิทธิ (ก่อน/หลังสร้าง Visit และที่ทะเบียนผู้ป่วย)
- กดปุ่มตรวจสอบสิทธิ (ใช้การเพิ่มสิทธิแทนบน DEV-X)

ความเสี่ยง
- Auth Code เก่าถูกใช้ซ้ำ ทำให้เบิกจ่ายสิทธิ UC ผิด
- ค่าเดิมของ Visit ก่อนหน้า (วงเงิน, เลข Refer ฯลฯ) ติดมาโดยเจ้าหน้าที่ไม่ได้ตรวจ ทำให้ข้อมูลสิทธิของ Visit ใหม่ผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

## Test Case

### [Required] TC-SBH-1321-001 - ตรวจสอบช่อง Auth Code ว่างเมื่อดึงประวัติสิทธิ UC จาก Visit ก่อนหน้า

```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-1321-001
- Scenario ID: TS-SBH-1321-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-1321 - [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง

Preconditions
1. ผู้ป่วยมี Visit ก่อนหน้าที่ใช้สิทธิ "H03 - สิทธิ UC" และกรอก Auth Code แล้ว
2. Visit ก่อนหน้าปิดที่การเงินแล้ว
3. ไม่มีฉบับร่างของฟอร์มจัดการ Visit ค้าง

Test Data
- Auth Code ของ Visit ก่อนหน้า: PP222222222202 · เลข Refer REF2-1321

Test Steps
1. เปิดหน้าผู้ป่วย → เมนู จัดการ Visit
2. กดปุ่ม "ดึงประวัติ"
3. เลือกแถว "H03 - สิทธิ UC" ที่มีเลข Refer REF2-1321 → กด "เพิ่ม"
4. ดูแถว UC ในตาราง "สิทธิ"

Expected Result
- ช่อง Auth Code ว่าง แสดงลิงก์ "ระบุ Authen code"

Actual Result
- -

หมายเหตุ
- สำรวจ DEV-X 22 ต.ค. 2026: ผ่าน
```

### [Required] TC-SBH-1321-002 - ตรวจสอบแถวสิทธิ UC แสดงแค่ชื่อสิทธิ field อื่นว่าง เมื่อดึงประวัติ

```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-1321-002
- Scenario ID: TS-SBH-1321-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-1321 - [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง

Preconditions
1. ผู้ป่วยมี Visit ก่อนหน้าที่ใช้สิทธิ "H03 - สิทธิ UC" และกรอกค่าในแถว UC แล้ว
2. Visit ก่อนหน้าปิดที่การเงินแล้ว
3. ไม่มีฉบับร่างของฟอร์มจัดการ Visit ค้าง

Test Data
- วงเงิน 7000 · หมายเหตุ note2-SBH1321 · เลข Refer REF2-1321

Test Steps
1. เปิดหน้าผู้ป่วย → เมนู จัดการ Visit
2. กดปุ่ม "ดึงประวัติ" → เลือกแถว UC ที่มีเลข Refer REF2-1321 → กด "เพิ่ม"
3. ดูแถว UC ในตาราง "สิทธิ"

Expected Result
- วันเวลาที่ได้ Auth Code, วงเงิน, หมายเหตุ, เลข Refer และ field อื่นที่ต้องกรอกว่างทั้งหมด

Actual Result
- -

หมายเหตุ
- "ลูกหนี้" ระบบเติมตามสิทธิ ไม่นับ
- สำรวจ DEV-X 22 ต.ค. 2026: ไม่ผ่าน — วงเงิน 7000, หมายเหตุ note2-SBH1321, เลข Refer REF2-1321 ติดมาด้วย (ยังไม่ได้เปิดการ์ด bug)
```

### [Required] TC-SBH-1321-003 - ตรวจสอบช่อง Auth Code ว่างเมื่อเพิ่มสิทธิ UC จาก "สิทธิการรักษา" ก่อนสร้าง Visit

```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-1321-003
- Scenario ID: TS-SBH-1321-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-1321 - [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง

Preconditions
1. ผู้ป่วยมี Visit ก่อนหน้าที่ใช้สิทธิ "H03 - สิทธิ UC" และกรอก Auth Code แล้ว
2. Visit ก่อนหน้าปิดที่การเงินแล้ว
3. ไม่มีฉบับร่างของฟอร์มจัดการ Visit ค้าง

Test Data
- สิทธิ: H03 - สิทธิ UC

Test Steps
1. เปิดหน้าผู้ป่วย → เมนู จัดการ Visit
2. ที่ dropdown "สิทธิการรักษา" เลือก "H03 - สิทธิ UC"
3. ดูแถว UC ที่เพิ่มเข้ามา

Expected Result
- แถว UC แสดงแค่ชื่อสิทธิ ช่อง Auth Code ว่าง (ลิงก์ "ระบุ Authen code") และ field อื่นที่ต้องกรอกว่าง

Actual Result
- -

หมายเหตุ
- ใช้แทน AC "กดปุ่มตรวจสอบสิทธิ" บน DEV-X ตามที่ผู้ใช้ตกลง
- สำรวจ DEV-X 22 ต.ค. 2026: ผ่าน
```

### [Required] TC-SBH-1321-004 - ตรวจสอบช่อง Auth Code ว่างเมื่อเพิ่มสิทธิ UC ในหน้าแก้ไข Visit หลังสร้าง Visit แล้ว

```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-1321-004
- Scenario ID: TS-SBH-1321-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: SBH-1321 - [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง

Preconditions
1. ผู้ป่วยมี Visit ก่อนหน้าที่ใช้สิทธิ "H03 - สิทธิ UC" และกรอก Auth Code แล้ว และปิด Visit แล้ว
2. สร้าง Visit ใหม่ด้วยสิทธิ "H01 - เงินสด" อย่างเดียว

Test Data
- สิทธิ: H03 - สิทธิ UC

Test Steps
1. เปิดหน้าแก้ไข Visit ของ Visit ใหม่
2. ที่ dropdown "สิทธิการรักษา" เลือก "H03 - สิทธิ UC"
3. ดูแถว UC ที่เพิ่มเข้ามา

Expected Result
- แถว UC แสดงแค่ชื่อสิทธิ ช่อง Auth Code ว่าง (ลิงก์ "ระบุ Authen code") และ field อื่นที่ต้องกรอกว่าง

Actual Result
- -

หมายเหตุ
- สำรวจ DEV-X 22 ต.ค. 2026: ผ่าน (Visit V69102227580)
```

### [Required] TC-SBH-1321-005 - ตรวจสอบช่อง Auth Code ว่างเมื่อเพิ่มรหัสสิทธิ UC ที่ทะเบียนผู้ป่วยแล้วเปิด Visit ใหม่

```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-1321-005
- Scenario ID: TS-SBH-1321-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: SBH-1321 - [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง

Preconditions
1. ผู้ป่วยมี Visit ก่อนหน้าที่ใช้สิทธิ "H03 - สิทธิ UC" และกรอก Auth Code แล้ว และปิด Visit แล้ว
2. ไม่มีฉบับร่างของฟอร์มจัดการ Visit ค้าง

Test Data
- สิทธิ: H03 - สิทธิ UC · รหัส: UC1321

Test Steps
1. เปิดหน้าผู้ป่วย → เมนู ทะเบียนผู้ป่วย
2. ส่วน "รหัสสิทธิ" กด "เพิ่มรหัสสิทธิ" → เลือก "H03 - สิทธิ UC" → กรอกรหัส UC1321
3. กด "Visit ใหม่"
4. ดูแถว UC ในตาราง "สิทธิ"

Expected Result
- แถว UC แสดงแค่ชื่อสิทธิ ช่อง Auth Code ว่าง (ลิงก์ "ระบุ Authen code") และ field อื่นที่ต้องกรอกว่าง

Actual Result
- -

หมายเหตุ
- สำรวจ DEV-X 22 ต.ค. 2026: รหัสสิทธิบันทึกได้ แต่ฟอร์ม Visit ใหม่ไม่มีแถว UC — ยังไม่รู้ว่ารหัสสิทธิในทะเบียนควรทำให้แถว UC ขึ้นในฟอร์มหรือไม่ ต้องให้ dev ยืนยัน
```

### [Optional] TC-SBH-1321-006 - ตรวจสอบช่อง Auth Code ว่างเมื่อกดปุ่มตรวจสอบสิทธิด้วยเครื่องอ่านบัตร

```
ข้อมูลอ้างอิง
- TC ID: TC-SBH-1321-006
- Scenario ID: TS-SBH-1321-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Integration
- Priority: Medium
- Requirement ที่อ้างอิง: SBH-1321 - [Registration][จัดการ Visit] Auth Code ไม่ควรดึงข้อมูลจาก Visit ก่อนมาแสดง

Preconditions
1. เครื่องมีโปรแกรมอ่านบัตรประชาชนและต่อเครื่องอ่านบัตร
2. ผู้ป่วยมี Visit ก่อนหน้าที่ใช้สิทธิ UC และกรอก Auth Code แล้ว และปิด Visit แล้ว

Test Data
- บัตรประชาชนของผู้ป่วย

Test Steps
1. เปิดหน้าผู้ป่วย → เมนู จัดการ Visit
2. กดปุ่ม "ตรวจสอบสิทธิ" แล้วเสียบบัตร
3. ดูแถว UC ในตาราง "สิทธิ"

Expected Result
- ช่อง Auth Code ไม่ใช่ค่าจาก Visit ก่อนหน้า

Actual Result
- -

หมายเหตุ
- สถานะ Not Test: DEV-X ไม่มีเครื่องอ่านบัตร กดปุ่มแล้วไม่มีอะไรเกิดขึ้น ใช้ TC-003 แทนตามที่ผู้ใช้ตกลง
```
