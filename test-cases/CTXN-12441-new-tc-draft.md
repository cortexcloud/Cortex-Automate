# TC เพิ่มของ CTXN-12441 (COR-2190) — สร้างใน Linear แล้ว 17/11/2569

การ์ดที่สร้าง (ผู้สร้าง = บัญชี connector Suchat · assignee = Neranchara Kaewsiri): 021 CTXN-12882 Passed · 022 CTXN-12883 Passed · 023 CTXN-12884 Not Run · 024 CTXN-12885 Not Run · 025 CTXN-12886 Not Test · 026 CTXN-12887 Not Test · 027 CTXN-12888 Not Test

ร่าง 17/11/2569 · แบบ atomic · แยก TC ที่ตรวจ API ออกจาก TC ที่ตรวจ UI · เลขต่อจาก TC-020 ใน EXE เดิม (CTXN-12780)

## สรุป

| TC | เรื่อง | ชั้น | Scenario | ผลตอนนี้ |
| -- | -- | -- | -- | -- |
| 021 | API ข้อมูลยารายตัว ส่งแหล่งยา / isED / หมวด ตรงกับที่ตั้งค่า | API | HPY (CTXN-12781) | ตรวจแล้ว 17/11 ผ่าน (ลง Passed ได้เลย) |
| 022 | API ผลค้นหายา ส่งแหล่งยา / isED / หมวด ตรงกับที่ตั้งค่า | API | HPY (CTXN-12781) | ตรวจแล้ว 17/11 ผ่าน (ลง Passed ได้เลย) |
| 023 | หน้าสร้างใบยา OPD ในแอปห้องยา แสดง tag แหล่งยาถูกต้อง | UI | HPY (CTXN-12781) | ยังไม่รัน |
| 024 | หน้ารายละเอียดใบยาในแอปห้องยา แสดง tag แหล่งยาถูกต้อง | UI | HPY (CTXN-12781) | ยังไม่รัน |
| 025 | พิมพ์ใบยานอกบัญชีอัตโนมัติหลังส่งคำสั่ง มีเฉพาะยา NED | UI | EDG (CTXN-12783) | Not Test — DEV-X ไม่มีการตั้งค่าพิมพ์อัตโนมัติ |
| 026 | ไม่พิมพ์ใบยานอกบัญชีอัตโนมัติ เมื่อสั่งแต่ยา ED และยาเฉพาะโรงพยาบาล | UI | UHP (CTXN-12782) | Not Test — DEV-X ไม่มีการตั้งค่าพิมพ์อัตโนมัติ |
| 027 | API สร้างเอกสารใบยานอกบัญชีจากการพิมพ์อัตโนมัติ ส่งเฉพาะรายการยา NED | API | EDG (CTXN-12783) | Not Test — DEV-X ไม่มีการตั้งค่าพิมพ์อัตโนมัติ |

ไม่เพิ่ม Scenario ใหม่ — ทุก TC อยู่ใน 3 Scenario เดิมได้

ฝั่ง UI ของ TC-021 / 022 ใช้ TC เดิมที่มีอยู่แล้ว ไม่สร้างซ้ำ: หน้าแก้ไขทะเบียนยา + tag ตอนสั่งยา = `TC-CTXN-12441-001` – `006` · หน้ารายการทะเบียนยา = `TC-CTXN-12441-016`

## สิ่งที่ตกลงแล้ว (17/11/2569)

1. Label ทุกใบ: `QA Module : Pharmacy` · `QA Sub-module / Feature : Medication Master` · `QA Execution Type : Manual` · `QA Case` ตาม Case Type · TC UI = `QA Type : UIUX` (023 / 024) หรือ `QA Type : Functional` (025 / 026) · TC API = `QA Type : Integration` (021 / 022 / 027)
2. Tag: 021 / 022 = `[Optional]` · 023–027 = `[Required]`
3. การพิมพ์อัตโนมัติ (025–027): ผู้ใช้แจ้งว่า DEV-X ไม่มีการตั้งค่าพิมพ์อัตโนมัติ → สร้าง TC ไว้เพื่อบันทึก coverage ตาม AC แล้วตั้งสถานะ `Not Test` พร้อมเหตุผล
   * การตั้งค่าที่ต้องมี (จากโค้ด cortex-ui): config `enableAutoPrintNedApprovalCertificate` + ช่อง "พิมพ์ใบยานอกบัญชียาหลักแห่งชาติอัตโนมัติ" ของสิทธิการรักษา (`autoPrintNonNlemPrescription`)
4. สถานะตอนสร้าง: 021 / 022 = `Passed` (ลงผลตรวจ 17/11 พร้อมภาพ + คลิป) · 023 / 024 = `Not Run` · 025–027 = `Not Test`

---

## [Optional] TC-CTXN-12441-021 - ตรวจสอบ API ข้อมูลยารายตัวส่งแหล่งยา isED และหมวดบัญชียาตรงกับที่ตั้งค่าในทะเบียนยา

ข้อมูลอ้างอิง

* TC ID: TC-CTXN-12441-021
* Scenario ID: TS-CTXN-12441-HPY
* Case Type: Happy
* Test Level: Integration
* Test Type: Integration
* Priority: Medium
* Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions

1. login DEV-X ด้วยบัญชีที่เปิดหน้าทะเบียนยาได้ (Super User)
2. เปิด DevTools แท็บ Network ไว้
3. ยาที่ใช้ตั้งค่าตาม Test Data แล้ว (แก้ชั่วคราวได้เฉพาะการ์ดนี้ ต้องคืนค่าหลังเทส)

Test Data

* `med0000005` ED หมวด ก
* `med0000007` NED ไม่มีหมวด
* `med0000008` ตั้งชั่วคราวทีละค่า: ED ไม่มีหมวด · เฉพาะโรงพยาบาล

Test Steps

1. เปิด ห้องยา › ทะเบียนยา ค้นรหัสยา แล้วกด แก้ไข
2. ใน Network เปิด response ของ `GET /cortex-api/medications/{id}` ของยานั้น
3. ดูค่า `formularySource` · `isED` · `nlem.code` ใน response
4. ทำซ้ำกับยาทุกตัวใน Test Data

Expected Result

* ED หมวด ก: `formularySource` = `ED` · `isED` = `true` · `nlem.code` = `ก`
* NED ไม่มีหมวด: `formularySource` = `NED` · `isED` = `false` · `nlem` ว่าง
* ED ไม่มีหมวด: `formularySource` = `ED` · `isED` = `true` · `nlem` ว่าง
* เฉพาะโรงพยาบาล: `formularySource` = `HOSPITAL_ONLY` · `isED` = `false` · `nlem` ว่าง
* ไม่มี field `isNLEM` หรือ `outsideNlemType` ใน response

Actual Result

* (ผลตรวจ 17/11/2569 — เติมตอนลงผล) ข้อ 1–4 ผ่าน ทุกค่าตรงกับที่ตั้ง · ข้อ 5 ยังไม่ได้ตรวจ

หมายเหตุ

* ที่มา: COR-2190 เกณฑ์ยอมรับ "isED is stored only in medication_source and resolved for API/consumers" และ "Unknown source yields null classification rather than false"
* ฝั่งหน้าจอของค่าเดียวกันตรวจใน `TC-CTXN-12441-001` – `006`
* ข้อสังเกตจากการตรวจ 17/11: API รายการ `GET /cortex-api/medications?keyword=` ส่ง `isED` แต่ไม่ส่ง `nlem` (หน้ารายการแสดงแค่ ED / NED จึงไม่กระทบหน้าจอ)
* ISED ที่ควรได้ใน drug catalog คิดจากค่าชุดนี้ได้ (E* / E / N) ใช้เป็นข้อมูลประกอบ `TC-CTXN-12441-019`

---

## [Optional] TC-CTXN-12441-022 - ตรวจสอบ API ผลค้นหายาตอนสั่งยาส่งแหล่งยา isED และหมวดบัญชียาตรงกับที่ตั้งค่า

ข้อมูลอ้างอิง

* TC ID: TC-CTXN-12441-022
* Scenario ID: TS-CTXN-12441-HPY
* Case Type: Happy
* Test Level: Integration
* Test Type: Integration
* Priority: Medium
* Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions

1. login DEV-X ด้วยบัญชีแพทย์ที่สั่งยาได้
2. ผู้ป่วย mock ที่เปิดหน้าสั่งยาได้ (OPD หรือ IPD)
3. เปิด DevTools แท็บ Network ไว้

Test Data

* เหมือน `TC-CTXN-12441-021`

Test Steps

1. เปิดหน้าสั่งยาของผู้ป่วย พิมพ์รหัสยาในช่อง Order Search (ไม่เลือกยา)
2. ใน Network เปิด response ของ graphql ที่คืนผลค้นหายา
3. ดูค่า `formularySource` · `isED` · `nlem.code` ของยานั้น
4. ทำซ้ำกับยาทุกตัวใน Test Data

Expected Result

* ค่าทุกตัวตรงกับ Expected ของ `TC-CTXN-12441-021`
* ค่าที่ API ผลค้นหาส่ง ตรงกับค่าที่ API ข้อมูลยารายตัวส่ง

Actual Result

* (ผลตรวจ 17/11/2569 — เติมตอนลงผล) ผ่าน · ตรวจที่หน้าผู้ป่วยใน AN 6903059 แผง Physician Order

หมายเหตุ

* ฝั่งหน้าจอ (tag ในผลค้นหา) ตรวจใน `TC-CTXN-12441-001` – `005` (OPD) และ `TC-CTXN-12441-017` (IPD)

---

## [Required] TC-CTXN-12441-023 - ตรวจสอบหน้าสร้างใบยา OPD ในแอปห้องยาแสดง tag แหล่งยาและหมวดบัญชียาถูกต้อง

ข้อมูลอ้างอิง

* TC ID: TC-CTXN-12441-023
* Scenario ID: TS-CTXN-12441-HPY
* Case Type: Happy
* Test Level: System
* Test Type: UIUX
* Priority: Medium
* Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions

1. ผู้ป่วย mock มี Visit OPD แผนกอายุรกรรม ที่ส่งคำสั่งยาแล้ว และเช็คอินแล้ว
2. บัญชีเภสัชกร (phar-1)

Test Data

* `med0000005` ED หมวด ก · `med0000007` NED ไม่มีหมวด · `med0000008` เฉพาะโรงพยาบาล (ชั่วคราว)

Test Steps

1. สั่งยาทั้ง 3 ตัวใน Visit เดียวกัน แล้วกด ส่งคำสั่ง
2. login บัญชีเภสัชกร เปิดแอป ห้องยา แท็บ Order รอยืนยัน แล้วเลือกผู้ป่วย
3. ดูแถวยาทั้ง 3 ตัวในหน้าสร้างใบยา (ยังไม่กด สร้างใบยา)

Expected Result

* แถว `med0000005` แสดง tag "ED - ก"
* แถว `med0000007` แสดง tag "NED"
* แถว `med0000008` แสดง tag "เฉพาะโรงพยาบาล"
* ไม่มีคำว่า "Non-ED" หรือ "Non-NLEM"

Actual Result

* -

หมายเหตุ

* ที่มา: COR-2190 E4 ให้ใช้ tag แบบเดียวกันใน OPD / IPD / ห้องยา · cortex-ui ใส่ `MedicationNlemTag` ใน `MedicationRequestTable` ซึ่งใช้ในหน้าสร้างใบยา OPD (`OpdPendingMedicationView`)
* ถ้าตารางมีโหมดย่อ / ขยาย ให้ดูทั้ง 2 โหมด (บทเรียนจาก `TC-CTXN-12441-001` และ `017`)
* ตำแหน่ง tag บนหน้าจอให้สำรวจก่อนรัน

---

## [Required] TC-CTXN-12441-024 - ตรวจสอบหน้ารายละเอียดใบยาในแอปห้องยาแสดง tag แหล่งยาและหมวดบัญชียาถูกต้อง

ข้อมูลอ้างอิง

* TC ID: TC-CTXN-12441-024
* Scenario ID: TS-CTXN-12441-HPY
* Case Type: Happy
* Test Level: System
* Test Type: UIUX
* Priority: Medium
* Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions

1. ทำ `TC-CTXN-12441-023` แล้ว
2. บัญชีเภสัชกร (phar-1)

Test Data

* เหมือน `TC-CTXN-12441-023`

Test Steps

1. ในหน้าสร้างใบยา กด สร้างใบยา
2. เปิดใบยาที่สร้างจากรายการใบยาของห้องยา
3. ดูแถวยาทั้ง 3 ตัวในหน้ารายละเอียดใบยา

Expected Result

* แถว `med0000005` แสดง tag "ED - ก"
* แถว `med0000007` แสดง tag "NED"
* แถว `med0000008` แสดง tag "เฉพาะโรงพยาบาล"
* ไม่มีคำว่า "Non-ED" หรือ "Non-NLEM"

Actual Result

* -

หมายเหตุ

* ที่มา: `MedicationRequestTable` ใช้ใน `PrescriptionDetailView` ด้วย
* เมนูเปิดใบยาที่สร้างแล้วให้สำรวจก่อนรัน

---

## [Required] TC-CTXN-12441-025 - ตรวจสอบการพิมพ์ใบยานอกบัญชีอัตโนมัติหลังส่งคำสั่งยา OPD ที่มียาสามแหล่ง แสดงเฉพาะยานอกบัญชี

ข้อมูลอ้างอิง

* TC ID: TC-CTXN-12441-025
* Scenario ID: TS-CTXN-12441-EDG
* Case Type: Edge
* Test Level: System
* Test Type: Functional
* Priority: High
* Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions

1. config ระบบเปิด `enableAutoPrintNedApprovalCertificate` แล้ว
2. สิทธิการรักษาที่ใช้ เปิด "พิมพ์ใบยานอกบัญชียาหลักแห่งชาติอัตโนมัติ" แล้ว
3. ผู้ป่วย mock มี Visit OPD แผนกอายุรกรรม ใช้สิทธิตามข้อ 2
4. เปิด DevTools แท็บ Network ไว้

Test Data

* `med0000005` ED หมวด ก · `med0000007` NED · `med0000008` เฉพาะโรงพยาบาล (ชั่วคราว)

Test Steps

1. สั่งยาทั้ง 3 ตัวในหน้าสั่งยา OPD
2. กด ส่งคำสั่ง
3. ดูสิ่งที่ระบบทำหลังส่งคำสั่งสำเร็จ (ข้อความแจ้ง / การส่งพิมพ์)

Expected Result

* หลังส่งคำสั่งสำเร็จ ระบบสั่งพิมพ์ใบยานอกบัญชีเองโดยไม่ต้องกดพิมพ์
* ใบยานอกบัญชีมีเฉพาะ `med0000007`
* `med0000005` และ `med0000008` ไม่อยู่ในใบยานอกบัญชี

Actual Result

* -

หมายเหตุ

* ที่มา: COR-2190 เกณฑ์ยอมรับ "NED document print/auto-print/reason/eligibility filters use source NED … HOSPITAL_ONLY is excluded despite isED=false"
* cortex-ui `OpdOrderForm`: พิมพ์อัตโนมัติหลังส่งคำสั่งเมื่อเปิดการตั้งค่าทั้ง 2 จุด และกรองรายการด้วย `isPrintableNedMedicationRequest` (แหล่งยา NED + สถานะ scheduled / active)
* เครื่องทดสอบไม่มีโปรแกรมพิมพ์ `localhost:8081` — ดูเอกสารจาก API ใน `TC-CTXN-12441-027`
* ถ้า dev-x ไม่ได้เปิดการตั้งค่า และผู้ดูแลระบบยังไม่เปิดให้ ลงผล Not Test พร้อมเหตุผล

---

## [Required] TC-CTXN-12441-026 - ตรวจสอบไม่พิมพ์ใบยานอกบัญชีอัตโนมัติ เมื่อสั่งเฉพาะยาในบัญชีและยาเฉพาะโรงพยาบาล

ข้อมูลอ้างอิง

* TC ID: TC-CTXN-12441-026
* Scenario ID: TS-CTXN-12441-UHP
* Case Type: Unhappy
* Test Level: System
* Test Type: Functional
* Priority: High
* Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions

1. การตั้งค่าเหมือน `TC-CTXN-12441-025` ข้อ 1–3

Test Data

* `med0000005` ED หมวด ก · `med0000008` เฉพาะโรงพยาบาล (ชั่วคราว)

Test Steps

1. สั่ง `med0000005` และ `med0000008` ในหน้าสั่งยา OPD
2. กด ส่งคำสั่ง
3. ดูสิ่งที่ระบบทำหลังส่งคำสั่งสำเร็จ

Expected Result

* ระบบไม่ส่งพิมพ์ใบยานอกบัญชี
* ขึ้นข้อความ "ไม่มีรายการยานอกบัญชีสำหรับ EN นี้"

Actual Result

* -

หมายเหตุ

* ข้อความมาจาก cortex-ui locale `noNonNlemMedicationItems` — ยืนยันคำบนหน้าจอจริงตอนรัน
* ยาเฉพาะโรงพยาบาลมี isED = false แต่ต้องไม่นับเป็นยานอกบัญชี

---

## [Required] TC-CTXN-12441-027 - ตรวจสอบ API สร้างเอกสารใบยานอกบัญชีจากการพิมพ์อัตโนมัติ ส่งเฉพาะรายการยานอกบัญชี

ข้อมูลอ้างอิง

* TC ID: TC-CTXN-12441-027
* Scenario ID: TS-CTXN-12441-EDG
* Case Type: Edge
* Test Level: Integration
* Test Type: Integration
* Priority: High
* Requirement ที่อ้างอิง: COR-2190 Standardize ED/NED sources and isED; unify NLEM categories across medication workflows

Preconditions

1. ทำ `TC-CTXN-12441-025` ขั้น 1–2 แล้ว โดยเปิด DevTools แท็บ Network ไว้ก่อนกด ส่งคำสั่ง

Test Data

* เหมือน `TC-CTXN-12441-025`

Test Steps

1. ใน Network เปิด request ของ `POST /cortex-api/documents/generate` ที่เกิดหลังกด ส่งคำสั่ง
2. ดู template และรายการยาใน request body
3. เปิด response (PDF) แล้วดูรายการยา

Expected Result

* template = `ned_approval_certificate`
* request body มีเฉพาะรายการ `med0000007`
* PDF มีเฉพาะ `med0000007` พร้อมจำนวน ราคา และเหตุผล

Actual Result

* -

หมายเหตุ

* ฝั่งหน้าจอของการพิมพ์อัตโนมัติตรวจใน `TC-CTXN-12441-025`
* ชื่อ field ของรายการยาใน request body ให้จดตามของจริงตอนรัน
