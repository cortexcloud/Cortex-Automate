# CTXN-12441 — EXE / Scenario / Test Case

สร้างใน Linear แล้ว 12/11/2569: EXE CTXN-12780 · Scenario CTXN-12781–12783 · TC CTXN-12784–12793 (เนื้อการ์ดใน Linear เป็นฉบับล่าสุด)

ร่างจาก COR-2190 ใช้รูปแบบ flow-style ต่อ 1 แบบการ setting คือ setting ใน Medication Master → Save → reload → ค้นหายาตอน order → ตรวจ tag ส่วน TC ฝั่ง Cashier ต่อ flow ไปจนถึงพิมพ์ใบยานอกบัญชี

- Requirement: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows
- การ์ดแม่ของ EXE: CTXN-12441 (team New Cortex, project [QA] Project)
- Version: V2.9.0 มาจากชื่อ PR ทั้ง 5 repo เพราะ Cycle 31 ที่ผูกอยู่ไม่ได้ระบุ version
- Run Type: CT · Environment: DEV-X
- Assignee: Neranchara Kaewsiri
- ไม่อยู่ใน scope รอบนี้ (QA เลือก): data migration, API reject หมวดที่ไม่ตรง source, report/export, IPD/pharmacy consumer

---

## EXE

**Title:** `EXE - CT - V2.9.0`
**Status:** Ready for Testing
**Labels:** QA Module (รอยืนยัน — ดูท้ายไฟล์), QA Sub-module / Feature : Medication Master (สร้างใหม่), QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.9.0
- Module: Pharmacy (Medication Master), OPD (Order ยา), Cashier (ใบยานอกบัญชี)
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows
- Environment: DEV-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- dropdown แหล่งยาใน Medication Master แสดง ED / NED / เฉพาะโรงพยาบาล
- ช่อง ประเภทบัญชียา มีช่องเดียว และ list หมวดเปลี่ยนตามแหล่งยาที่เลือก
- เปลี่ยนแหล่งยาแล้วหมวดที่ไม่เข้ากันถูกล้าง
- Save แล้ว reload ค่าแหล่งยาและหมวดยังอยู่ ทั้งแบบเลือกหมวดและไม่เลือกหมวด
- tag ตอนค้นหายาและในแถวรายการยาที่ order แสดง ED - ก / NED - N1 และไม่มีคำว่า Non-ED / Non-NLEM
- Cashier พิมพ์ใบยานอกบัญชีเฉพาะยา NED และไม่รวมยาเฉพาะโรงพยาบาล

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## Scenario 1

**Title:** `TS-CTXN-12441-HPY - ตรวจสอบการ setting บัญชียา ED / NED แล้วแสดง tag ตอน order และพิมพ์ใบยานอกบัญชีถูกต้อง`
**Status:** Ready for Testing · **Labels:** QA Module, QA Sub-module, QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Pharmacy (Medication Master), OPD, Cashier
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

วัตถุประสงค์
- ยืนยันว่า setting แหล่งยาและประเภทบัญชียาแบบปกติ บันทึกได้ และแสดงผลถูกต้องตอน order ยาและตอนพิมพ์ใบยานอกบัญชี

ขอบเขต Requirement
- E1 แหล่งยา ED / NED / เฉพาะโรงพยาบาล
- E2, E3 ประเภทบัญชียาช่องเดียว list ตามแหล่งยา, ไม่บังคับเลือกหมวด
- E4 tag ED - ก / NED - N1 ตอนค้นหาและในแถวรายการยา
- E5 ใบยานอกบัญชีใช้แหล่งยา NED

ความเสี่ยง
- tag แสดงผิดทำให้แพทย์สั่งยานอกบัญชีโดยไม่รู้ตัว
- ใบยานอกบัญชีพิมพ์ไม่ออกหรือมียาผิดตัว

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-CTXN-12441-001

**Title:** `[Required] TC-CTXN-12441-001 - ตรวจสอบการตั้งค่ายาในบัญชีพร้อมเลือกหมวด แล้วแสดงป้ายบัญชียาถูกต้องตอนสั่งยา`
**Status:** Not Run · **Labels:** QA Module, QA Sub-module, QA Case : Happy, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-001
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. login DEV-X ด้วย user ที่แก้ Medication Master ได้ และ user แพทย์ที่ order ยา OPD ได้
2. มี item ยาสำหรับเทส 1 ตัวใน Medication Master
3. มีผู้ป่วย mock ที่มี visit OPD แผนกอายุรกรรม พร้อมตรวจ

Test Data
- ยา: [ยังไม่ทราบ: ชื่อ/รหัส item ยาที่ใช้เทส]
- แหล่งยา: ED
- ประเภทบัญชียา: ก

Test Steps
1. เปิด Setting > Pharmacy > Medication Master แล้วเปิดหน้าแก้ไขยาที่ใช้เทส
2. คลิก dropdown แหล่งยา แล้วดูตัวเลือกทั้งหมด
3. เลือก ED
4. คลิก dropdown ประเภทบัญชียา แล้วดูตัวเลือกทั้งหมด
5. เลือก ก แล้วกด Save
6. reload หน้า แล้วดูค่าแหล่งยาและประเภทบัญชียา
7. เปิดผู้ป่วยจากโมดูล OPD แท็บพร้อมตรวจ แล้วไปที่ order ยา
8. พิมพ์ค้นหายาตัวที่ setting ไว้ แล้วดู tag ในผลค้นหา
9. เลือกยาเข้ารายการ order แล้วดู tag ในแถวรายการยา

Expected Result
- ขั้น 2: dropdown แหล่งยามีตัวเลือก ED, NED, เฉพาะโรงพยาบาล ไม่มี NLEM / Non-NLEM
- ขั้น 4: มีช่องประเภทบัญชียาช่องเดียว (ไม่มีช่อง ประเภทยานอกบัญชี NLEM แยก) และ list มีเฉพาะหมวดของ ED เช่น ก, ข, ค, ง, จ(1), จ(2) ไม่มี N1–N4
- ขั้น 5: บันทึกสำเร็จ
- ขั้น 6: หลัง reload แหล่งยา = ED และประเภทบัญชียา = ก
- ขั้น 8: ผลค้นหาแสดง tag "ED - ก"
- ขั้น 9: แถวรายการยาแสดง tag "ED - ก"

Actual Result
- -

หมายเหตุ
- master data ที่แก้ต้องเป็น item ยาสำหรับเทสเท่านั้น
```

### TC-CTXN-12441-002

**Title:** `[Required] TC-CTXN-12441-002 - ตรวจสอบการตั้งค่ายานอกบัญชีพร้อมเลือกหมวด แล้วแสดงป้ายบัญชียาถูกต้องตอนสั่งยา`
**Status:** Not Run · **Labels:** QA Module, QA Sub-module, QA Case : Happy, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-002
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. login DEV-X ด้วย user ที่แก้ Medication Master ได้ และ user แพทย์ที่ order ยา OPD ได้
2. มี item ยาสำหรับเทส 1 ตัวใน Medication Master
3. มีผู้ป่วย mock ที่มี visit OPD แผนกอายุรกรรม พร้อมตรวจ

Test Data
- ยา: [ยังไม่ทราบ: ชื่อ/รหัส item ยาที่ใช้เทส]
- แหล่งยา: NED
- ประเภทบัญชียา: N1

Test Steps
1. เปิดหน้าแก้ไขยาที่ใช้เทสใน Medication Master
2. เลือกแหล่งยา NED
3. คลิก dropdown ประเภทบัญชียา แล้วดูตัวเลือกทั้งหมด
4. เลือก N1 แล้วกด Save
5. reload หน้า แล้วดูค่าแหล่งยาและประเภทบัญชียา
6. เปิดผู้ป่วยจากโมดูล OPD แล้วไปที่ order ยา
7. ค้นหายาตัวที่ setting ไว้ แล้วดู tag ในผลค้นหา
8. เลือกยาเข้ารายการ order แล้วดู tag ในแถวรายการยา

Expected Result
- ขั้น 3: list มีเฉพาะหมวดของ NED คือ N1–N4 ตามที่มีใน master ไม่มีหมวด ก–จ
- ขั้น 4: บันทึกสำเร็จ
- ขั้น 5: หลัง reload แหล่งยา = NED และประเภทบัญชียา = N1
- ขั้น 7: ผลค้นหาแสดง tag "NED - N1" ไม่ใช่ "Non-ED"
- ขั้น 8: แถวรายการยาแสดง tag "NED - N1"

Actual Result
- -

หมายเหตุ
- -
```

### TC-CTXN-12441-003

**Title:** `[Required] TC-CTXN-12441-003 - ตรวจสอบการตั้งค่ายาในบัญชีโดยไม่เลือกหมวด แล้วแสดงป้ายเฉพาะแหล่งยาตอนสั่งยา`
**Status:** Not Run · **Labels:** QA Module, QA Sub-module, QA Case : Happy, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-003
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. login DEV-X ด้วย user ที่แก้ Medication Master ได้ และ user แพทย์ที่ order ยา OPD ได้
2. มี item ยาสำหรับเทส 1 ตัวใน Medication Master
3. มีผู้ป่วย mock ที่มี visit OPD แผนกอายุรกรรม พร้อมตรวจ

Test Data
- ยา: [ยังไม่ทราบ: ชื่อ/รหัส item ยาที่ใช้เทส]
- แหล่งยา: ED
- ประเภทบัญชียา: ว่าง

Test Steps
1. เปิดหน้าแก้ไขยาที่ใช้เทสใน Medication Master
2. เลือกแหล่งยา ED และปล่อยประเภทบัญชียาว่าง แล้วกด Save
3. reload หน้า แล้วดูค่าแหล่งยาและประเภทบัญชียา
4. เปิดผู้ป่วยจากโมดูล OPD แล้วไปที่ order ยา
5. ค้นหายาตัวที่ setting ไว้ แล้วดู tag ในผลค้นหาและในแถวรายการยา

Expected Result
- ขั้น 2: บันทึกสำเร็จ ไม่มีข้อความบังคับให้เลือกประเภทบัญชียา
- ขั้น 3: หลัง reload แหล่งยา = ED และประเภทบัญชียาว่าง
- ขั้น 5: tag แสดง "ED" อย่างเดียว ไม่มีรหัสหมวดที่ระบบเติมให้เอง

Actual Result
- -

หมายเหตุ
- -
```

### TC-CTXN-12441-004

**Title:** `[Required] TC-CTXN-12441-004 - ตรวจสอบการตั้งค่ายานอกบัญชีโดยไม่เลือกหมวด แล้วแสดงป้ายเฉพาะแหล่งยาตอนสั่งยา`
**Status:** Not Run · **Labels:** QA Module, QA Sub-module, QA Case : Happy, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-004
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. login DEV-X ด้วย user ที่แก้ Medication Master ได้ และ user แพทย์ที่ order ยา OPD ได้
2. มี item ยาสำหรับเทส 1 ตัวใน Medication Master
3. มีผู้ป่วย mock ที่มี visit OPD แผนกอายุรกรรม พร้อมตรวจ

Test Data
- ยา: [ยังไม่ทราบ: ชื่อ/รหัส item ยาที่ใช้เทส]
- แหล่งยา: NED
- ประเภทบัญชียา: ว่าง

Test Steps
1. เปิดหน้าแก้ไขยาที่ใช้เทสใน Medication Master
2. เลือกแหล่งยา NED และปล่อยประเภทบัญชียาว่าง แล้วกด Save
3. reload หน้า แล้วดูค่าแหล่งยาและประเภทบัญชียา
4. เปิดผู้ป่วยจากโมดูล OPD แล้วไปที่ order ยา
5. ค้นหายาตัวที่ setting ไว้ แล้วดู tag ในผลค้นหาและในแถวรายการยา

Expected Result
- ขั้น 2: บันทึกสำเร็จ ไม่มีข้อความบังคับให้เลือกประเภทบัญชียา
- ขั้น 3: หลัง reload แหล่งยา = NED และประเภทบัญชียาว่าง
- ขั้น 5: tag แสดง "NED" อย่างเดียว ไม่มีรหัสหมวดที่ระบบเติมให้เอง

Actual Result
- -

หมายเหตุ
- -
```

### TC-CTXN-12441-005

**Title:** `[Required] TC-CTXN-12441-005 - ตรวจสอบการตั้งค่ายาเฉพาะโรงพยาบาล แล้วไม่แสดงเป็นยาในบัญชีหรือยานอกบัญชีตอนสั่งยา`
**Status:** Not Run · **Labels:** QA Module, QA Sub-module, QA Case : Happy, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-005
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. login DEV-X ด้วย user ที่แก้ Medication Master ได้ และ user แพทย์ที่ order ยา OPD ได้
2. มี item ยาสำหรับเทส 1 ตัวใน Medication Master
3. มีผู้ป่วย mock ที่มี visit OPD แผนกอายุรกรรม พร้อมตรวจ

Test Data
- ยา: [ยังไม่ทราบ: ชื่อ/รหัส item ยาที่ใช้เทส]
- แหล่งยา: เฉพาะโรงพยาบาล

Test Steps
1. เปิดหน้าแก้ไขยาที่ใช้เทสใน Medication Master
2. เลือกแหล่งยา เฉพาะโรงพยาบาล แล้วกด Save
3. reload หน้า แล้วดูค่าแหล่งยา
4. เปิดผู้ป่วยจากโมดูล OPD แล้วไปที่ order ยา
5. ค้นหายาตัวที่ setting ไว้ แล้วดู tag ในผลค้นหาและในแถวรายการยา

Expected Result
- ขั้น 2: บันทึกสำเร็จ ไม่มีข้อความบังคับให้เลือกประเภทบัญชียา
- ขั้น 3: หลัง reload แหล่งยา = เฉพาะโรงพยาบาล
- ขั้น 2: ช่องประเภทบัญชียาว่าง และ dropdown ขึ้น "ไม่มีข้อมูล" (ไม่มีหมวดให้เลือก)
- ขั้น 5: ผลค้นหาแสดง tag "เฉพาะโรงพยาบาล" ไม่แสดง "ED" หรือ "NED"

Actual Result
- -

หมายเหตุ
- Expected ขั้น 2 และ 5 ได้จากการสำรวจ dev-x เมื่อ 12/11/2569 (ยา NUHTEST3 และ med0000008) ไม่ได้มาจาก COR-2190 ซึ่งเขียนไว้แค่ "Preserve hospital-only meaning"
- แถวยาในตะกร้าหลังกดเพิ่มลงตะกร้าไม่แสดง tag แหล่งยา (ทั้งยาเฉพาะโรงพยาบาลและ NED) ต้องให้ dev ยืนยันว่าตั้งใจหรือไม่ เพราะ COR-2190 เขียนว่า selected medication rows ต้องแสดง tag
```

### TC-CTXN-12441-006

**Title:** `[Required] TC-CTXN-12441-006 - ตรวจสอบหน้าตั้งค่ายาและหน้าสั่งยา ไม่แสดงคำเรียกประเภทบัญชียาแบบเดิม`
**Status:** Not Run · **Labels:** QA Module, QA Sub-module, QA Case : Happy, QA Type : UIUX, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-006
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: UIUX
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. ทำ TC-CTXN-12441-001 และ TC-CTXN-12441-002 แล้ว (มียา ED และ NED ที่ setting ไว้)

Test Data
- ยา ED หมวด ก และยา NED หมวด N1 จาก TC-001, TC-002

Test Steps
1. เปิดหน้าแก้ไขยาใน Medication Master แล้วดู label ของช่องและตัวเลือกใน dropdown ทั้งหมด
2. เปิดหน้า order ยา OPD แล้วค้นหายา ED และ NED
3. ดู tag ในผลค้นหาและในแถวรายการยา

Expected Result
- ขั้น 1: ไม่มีคำว่า NLEM, Non-NLEM หรือ ประเภทยานอกบัญชี NLEM ในช่องแหล่งยาและช่องประเภทบัญชียา
- ขั้น 3: ไม่มี tag "Non-ED" หรือ "Non-NLEM"

Actual Result
- -

หมายเหตุ
- -
```

### TC-CTXN-12441-007

**Title:** `[Required] TC-CTXN-12441-007 - ตรวจสอบการพิมพ์ใบยานอกบัญชีที่หน้าการเงิน เมื่อสั่งยานอกบัญชี`
**Status:** Not Run · **Labels:** QA Module : Cashier, QA Sub-module, QA Case : Happy, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-007
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. ทำ TC-CTXN-12441-002 แล้ว (มียา NED หมวด N1)
2. มีบัญชีเภสัชกร (เช่น phar-1) สำหรับสร้างใบยา และบัญชีที่มีรอบการเงิน (เช่น user1) สำหรับหน้าการเงิน
3. เปิด DevTools แท็บ Network ไว้ เพื่อดูเอกสารจาก API

Test Data
- ยา NED หมวด N1 จาก TC-002
- ผู้ป่วย mock ที่มี Visit OPD แผนกอายุรกรรม

Test Steps
1. สั่งยา NED ให้ผู้ป่วย mock ในโมดูลผู้ป่วยนอก แล้วกด ส่งคำสั่ง
2. เปลี่ยนสถานะ Visit เป็น เช็คอิน
3. ล็อกอินบัญชีเภสัชกร เปิดแอป ห้องยา แท็บ Order รอยืนยัน เลือกผู้ป่วย แล้วกด สร้างใบยา
4. ล็อกอินบัญชีที่มีรอบการเงิน เปิดแอป การเงิน ค้น HN ของผู้ป่วย
5. กดลูกศรข้างปุ่ม พิมพ์ แล้วเลือก พิมพ์ใบยานอกบัญชี
6. เลือก Encounter ของ Visit นั้น แล้วกด ยืนยัน
7. ใน Network เปิด response ของ `POST /cortex-api/documents/generate` (เป็นไฟล์ PDF) แล้วดูรายการยา

Expected Result
- ขั้น 5: หน้าต่าง "เลือก Encounter ที่ต้องการพิมพ์ใบยานอกบัญชี" แสดง Encounter ของ Visit นี้ให้เลือก
- ขั้น 6: ปุ่ม ยืนยัน กดได้
- ขั้น 7: เอกสาร "หนังสือรับรอง ... กรณีผู้ป่วยจำเป็นต้องใช้ยานอกบัญชียาหลักแห่งชาติ" มียา NED ที่สั่งไว้ พร้อมจำนวน ราคา และเหตุผล

Actual Result
- -

หมายเหตุ
- ขอบเขตบัญชี / EN / lifecycle ของเอกสารเป็นไปตาม COR-2187
- เครื่องทดสอบไม่มีโปรแกรมพิมพ์ `localhost:8081` จึงดูเอกสารจาก response ของ `documents/generate` แทน (request body มี `ref.value = ned_approval_certificate` และ `payload.medication_items`)
- ผลสำรวจ dev-x 12/11/2569: Visit E69111233782 (ยา NED med0000007 + ยา ED med0000008) เอกสารมีแค่ GPO-L-ONE จำนวน 7 · 33.25 บาท · เหตุผล B — ยา ED ไม่อยู่ในเอกสาร
```

---

## Scenario 2

**Title:** `TS-CTXN-12441-UHP - ตรวจสอบการเปลี่ยนแหล่งยาและยาที่ไม่ใช่ NED ต้องไม่เข้าใบยานอกบัญชี`
**Status:** Ready for Testing · **Labels:** QA Module, QA Sub-module, QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-CTXN-12441-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Pharmacy (Medication Master), OPD, Cashier
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

วัตถุประสงค์
- ยืนยันว่าระบบล้างหมวดที่ไม่เข้ากันเมื่อเปลี่ยนแหล่งยา และไม่นับยาเฉพาะโรงพยาบาลเป็นยานอกบัญชี

ขอบเขต Requirement
- E3 เปลี่ยนแหล่งยาแล้วล้างหมวดที่ไม่เข้ากัน
- E5 ยาเฉพาะโรงพยาบาลมี isED = false แต่ต้องไม่เข้าใบยานอกบัญชี

ความเสี่ยง
- หมวด ED ค้างอยู่บนยา NED ทำให้ tag ผิด
- ยาเฉพาะโรงพยาบาลถูกพิมพ์ในใบยานอกบัญชี เพราะระบบเช็คแค่ isED = false

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-CTXN-12441-008

**Title:** `[Required] TC-CTXN-12441-008 - ตรวจสอบการเปลี่ยนแหล่งยาจากยาในบัญชีเป็นยานอกบัญชี แล้วหมวดบัญชียาเดิมถูกล้าง`
**Status:** Not Run · **Labels:** QA Module, QA Sub-module, QA Case : Unhappy, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-008
- Scenario ID: TS-CTXN-12441-UHP
- Case Type: Unhappy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. login DEV-X ด้วย user ที่แก้ Medication Master ได้ และ user แพทย์ที่ order ยา OPD ได้
2. มี item ยาสำหรับเทส 1 ตัวใน Medication Master

Test Data
- ยา: [ยังไม่ทราบ: ชื่อ/รหัส item ยาที่ใช้เทส]
- เริ่มที่ ED หมวด ก แล้วเปลี่ยนเป็น NED หมวด N1

Test Steps
1. เปิดหน้าแก้ไขยาที่ใช้เทสใน Medication Master
2. เลือกแหล่งยา ED แล้วเลือกประเภทบัญชียา ก
3. เปลี่ยนแหล่งยาเป็น NED แล้วดูช่องประเภทบัญชียา
4. คลิก dropdown ประเภทบัญชียา แล้วดูตัวเลือก
5. เลือก N1 แล้วกด Save
6. reload หน้า แล้วดูค่าแหล่งยาและประเภทบัญชียา
7. เปิดหน้า order ยา OPD แล้วค้นหายาตัวนี้ ดู tag

Expected Result
- ขั้น 3: ช่องประเภทบัญชียาถูกล้างเป็นค่าว่าง ไม่ค้างค่า ก
- ขั้น 4: list มีเฉพาะ N1–N4
- ขั้น 6: หลัง reload แหล่งยา = NED และประเภทบัญชียา = N1
- ขั้น 7: tag แสดง "NED - N1"

Actual Result
- -

หมายเหตุ
- -
```

### TC-CTXN-12441-009

**Title:** `[Required] TC-CTXN-12441-009 - ตรวจสอบยาเฉพาะโรงพยาบาลไม่ถูกนับเป็นยานอกบัญชี เมื่อพิมพ์ใบยานอกบัญชีที่หน้าการเงิน`
**Status:** Not Run · **Labels:** QA Module : Cashier, QA Sub-module, QA Case : Unhappy, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-009
- Scenario ID: TS-CTXN-12441-UHP
- Case Type: Unhappy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. ทำ TC-CTXN-12441-005 แล้ว (มียาเฉพาะโรงพยาบาล)
2. มี user Cashier ที่เปิดหน้า charge items ได้

Test Data
- ยาเฉพาะโรงพยาบาลจาก TC-005 อย่างเดียว
- ผู้ป่วย mock visit OPD ใหม่ที่ยังไม่มียา NED

Test Steps
1. สั่งยาเฉพาะโรงพยาบาลให้ผู้ป่วย mock ในโมดูลผู้ป่วยนอก แล้วกด ส่งคำสั่ง
2. เปลี่ยนสถานะ Visit เป็น เช็คอิน
3. ล็อกอินบัญชีเภสัชกร เปิดแอป ห้องยา แท็บ Order รอยืนยัน เลือกผู้ป่วย แล้วกด สร้างใบยา
4. ล็อกอินบัญชีที่มีรอบการเงิน เปิดแอป การเงิน ค้น HN ของผู้ป่วย
5. กดลูกศรข้างปุ่ม พิมพ์ แล้วเลือก พิมพ์ใบยานอกบัญชี

Expected Result
- ขั้น 3: ใบยาถูกสร้าง และรายการย้ายไปแท็บ ใบยารอจัด
- ขั้น 4: หน้าการเงินมีรายการค่ายาของยาเฉพาะโรงพยาบาล
- ขั้น 5: หน้าต่าง "เลือก Encounter ที่ต้องการพิมพ์ใบยานอกบัญชี" ขึ้นข้อความ "ไม่พบ Encounter ที่มียานอกบัญชีที่เข้าเกณฑ์" และปุ่ม ยืนยัน กดไม่ได้

Actual Result
- -

หมายเหตุ
- ผลสำรวจ dev-x 12/11/2569: เมนู พิมพ์ใบยานอกบัญชี ที่หน้าการเงินกดได้ แล้วเปิดหน้าต่าง "เลือก Encounter ที่ต้องการพิมพ์ใบยานอกบัญชี" ขึ้น "ไม่พบ Encounter ที่มียานอกบัญชีที่เข้าเกณฑ์" และปุ่มยืนยันกดไม่ได้ · ในหน้าสั่งยา OPD ปุ่ม พิมพ์ใบยานอกบัญชี กดไม่ได้เมื่อมีแต่ยาเฉพาะโรงพยาบาล
- เงื่อนไขที่เจอเพิ่ม: Encounter จะขึ้นในหน้าต่างนี้ได้ ต้องให้ **เภสัชกรสร้างใบยาก่อน** (ก่อนสร้างใบยา แม้มียา NED ก็ขึ้น "ไม่พบ Encounter ...") · ต้องสร้างใบยาด้วยบัญชีเภสัชกร (Super_User สร้างแล้วได้ API 500)
- หลังเภสัชกร phar-1 สร้างใบยา 01009 (ยา NED + ยา ED เพราะ master ถูกคืนค่าแล้ว) หน้าต่างขึ้น E69111233782 ให้เลือก และปุ่มยืนยันกดได้ · กดยืนยันแล้วระบบส่งไปพิมพ์ที่ `localhost:8081` (แม่แบบ `ned_approval_certificate`) ซึ่งเครื่องทดสอบไม่มี จึงยังไม่เห็นเนื้อหาเอกสาร
- **ผลสำรวจรอบ 2 (12/11/2569 17:24–17:28):** ผู้ป่วย mock ใหม่ HN 6932938 · V69111228665 · E69111233790 สั่งเฉพาะ med0000008 (แก้เป็นเฉพาะโรงพยาบาลชั่วคราว) → เช็คอิน → phar-1 สร้างใบยา 01010 → หน้าการเงินมีรายการค่ายาแล้ว แต่หน้าต่างพิมพ์ใบยานอกบัญชียังขึ้น "ไม่พบ Encounter ที่มียานอกบัญชีที่เข้าเกณฑ์" ปุ่มยืนยันกดไม่ได้ · เทียบกับ Visit ที่มียา NED + ใบยาแล้ว (E69111233782) ซึ่งขึ้น Encounter ให้เลือก → ยาเฉพาะโรงพยาบาลไม่ถูกนับเป็นยานอกบัญชี ตรงกับ COR-2190 · ภาพ 10
- Precondition ที่ต้องเพิ่มใน TC-007 / 009 / 010: เปลี่ยนสถานะ Visit เป็น เช็คอิน → เภสัชกรสร้างใบยาที่แอป ห้องยา ก่อนไปหน้าการเงิน · ใช้บัญชีเภสัชกรสร้างใบยา และบัญชีที่มีรอบการเงินสำหรับหน้าการเงิน (phar-1 เปิดหน้าการเงินแล้วขึ้น "โหลดข้อมูลรอบไม่สำเร็จ")
- หน้าห้องยาแสดง tag แหล่งยาตาม master ปัจจุบัน ไม่ใช่ตามตอนที่แพทย์สั่ง (med0000008 ขึ้น "เฉพาะโรงพยาบาล" ก่อนคืนค่า และขึ้น "ED - ข" หลังคืนค่า ใน Order เดียวกัน)
```

---

## Scenario 3

**Title:** `TS-CTXN-12441-EDG - ตรวจสอบใบยานอกบัญชีเมื่อ visit มียา ED NED และเฉพาะโรงพยาบาลปนกัน`
**Status:** Ready for Testing · **Labels:** QA Module : Cashier, QA Sub-module, QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-CTXN-12441-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD, Cashier
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

วัตถุประสงค์
- ยืนยันว่าใบยานอกบัญชีคัดเฉพาะยา NED เมื่อ visit เดียวมียาหลายแหล่งปนกัน

ขอบเขต Requirement
- E5 ใช้ source === NED และต้องทดสอบกรณี ED / NED / HOSPITAL_ONLY ปนกัน

ความเสี่ยง
- ยา ED หรือยาเฉพาะโรงพยาบาลหลุดเข้าใบยานอกบัญชี

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-CTXN-12441-010

**Title:** `[Required] TC-CTXN-12441-010 - ตรวจสอบใบยานอกบัญชีแสดงเฉพาะยานอกบัญชี เมื่อสั่งยาทั้งสามแหล่งในการมารับบริการเดียวกัน`
**Status:** Not Run · **Labels:** QA Module : Cashier, QA Sub-module, QA Case : Edge, QA Type : Functional, QA Execution Type : Manual

```
ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-010
- Scenario ID: TS-CTXN-12441-EDG
- Case Type: Edge
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions
1. มียาที่ setting ไว้จาก TC-001 (ED - ก), TC-002 (NED - N1), TC-005 (เฉพาะโรงพยาบาล)
2. มีบัญชีเภสัชกร (เช่น phar-1) สำหรับสร้างใบยา และบัญชีที่มีรอบการเงิน (เช่น user1) สำหรับหน้าการเงิน
3. เปิด DevTools แท็บ Network ไว้ เพื่อดูเอกสารจาก API

Test Data
- ยา 3 ตัว: ED - ก, NED - N1, เฉพาะโรงพยาบาล
- ผู้ป่วย mock ที่มี Visit OPD แผนกอายุรกรรม Visit ใหม่

Test Steps
1. สั่งยาทั้ง 3 ตัวใน Visit เดียวกันในโมดูลผู้ป่วยนอก แล้วกด ส่งคำสั่ง
2. เปลี่ยนสถานะ Visit เป็น เช็คอิน
3. ล็อกอินบัญชีเภสัชกร เปิดแอป ห้องยา แท็บ Order รอยืนยัน เลือกผู้ป่วย แล้วกด สร้างใบยา
4. ล็อกอินบัญชีที่มีรอบการเงิน เปิดแอป การเงิน ค้น HN ของผู้ป่วย
5. กดลูกศรข้างปุ่ม พิมพ์ → พิมพ์ใบยานอกบัญชี → เลือก Encounter ของ Visit นั้น → กด ยืนยัน
6. ใน Network เปิด response ของ `POST /cortex-api/documents/generate` (ไฟล์ PDF) แล้วดูรายการยา

Expected Result
- ขั้น 6: เอกสารมียา NED - N1
- ขั้น 6: เอกสารไม่มียา ED - ก
- ขั้น 6: เอกสารไม่มียาเฉพาะโรงพยาบาล

Actual Result
- -

หมายเหตุ
- เครื่องทดสอบไม่มีโปรแกรมพิมพ์ `localhost:8081` จึงดูเอกสารจาก response ของ `documents/generate` แทน
- ผลสำรวจ dev-x 12/11/2569: ทดสอบแยก 2 Visit — Visit ที่มียา NED + ED เอกสารมีแค่ยา NED (ภาพ/ไฟล์ `ned-approval-certificate.pdf`) · Visit ที่มีแต่ยาเฉพาะโรงพยาบาล ไม่มี Encounter ให้เลือก (ดู TC-009) · ยังไม่ได้ลองยาทั้ง 3 แหล่งใน Visit เดียวกัน
```

---

## Requirement gap (นอกลำดับชั้น)

- **Expected behavior**
  - tag ของยาเฉพาะโรงพยาบาลตอน order หน้าตาเป็นแบบไหน (COR-2190 เขียนแค่ "Preserve hospital-only meaning")
  - เมนู พิมพ์ใบยานอกบัญชี ทำงานอย่างไรเมื่อ visit ไม่มียา NED
- **Validation**
  - server ต้อง reject หมวดที่ไม่ตรงแหล่งยา แต่ QA ตัดเรื่อง API ออกจาก scope รอบนี้
- **Edge cases**
  - ยาเก่าที่ถูก migrate (NLEM → ED, NON_NLEM → NED, outsideNlemType → หมวด NED) และกรณี map ไม่ได้แล้วกลายเป็น null ไม่อยู่ใน scope รอบนี้
  - tag ในหน้า IPD และ pharmacy ไม่อยู่ใน scope รอบนี้ (เทสเฉพาะ OPD)
- **Test data** (สำรวจ dev-x 12/11/2569)
  - ยาที่สั่งได้ตามกฎ R25: med0000005 = ED - ก · med0000006 = ED - ข · med0000007 = NED (ไม่มีหมวด) · med0000008 = ED - ข
  - ยาเฉพาะโรงพยาบาลที่มีอยู่แล้ว: NUHTEST3 · TESTCONSENT (อยู่นอกรายการ R25)
  - ระหว่างสำรวจแก้ med0000008 เป็นเฉพาะโรงพยาบาลชั่วคราว (15:57) แล้วคืนเป็น ED - ข แล้ว (16:37 ตรวจซ้ำจากหน้าแก้ไข)
  - ผู้ป่วย mock ที่ใช้: HN 6932896 · V69111228659 · E69111233782 (เช็คอินแล้ว · มีคำสั่งยา med0000008 และ med0000007 ค้างที่ห้องยา สร้างใบยาไม่ได้)
- **เรื่องที่เคยคิดว่าเป็น blocker (แก้แล้ว)**
  - ห้องยาสร้างใบยาด้วย Super_User ได้ API 500 → เปลี่ยนเป็นบัญชีเภสัชกร phar-1 แล้วสร้างได้ (ใบยา 01009) · ไม่ใช่ bug ที่ต้องเปิดการ์ด
  - ดูเนื้อหาใบยานอกบัญชีได้จาก response ของ `POST /cortex-api/documents/generate` (PDF) แทนโปรแกรมพิมพ์ `localhost:8081`
