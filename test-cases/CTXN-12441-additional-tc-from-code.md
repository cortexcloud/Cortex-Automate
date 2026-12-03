# CTXN-12441 — TC เพิ่มจากการอ่านโค้ด PR ของ COR-2190 (สร้างใน Linear แล้ว 13/11/2569: CTXN-12796–12805 ตามลำดับ TC-011–020) — 13/11/2569

ที่มา: อ่าน commit ของ COR-2207–2212 ใน cortex-x #8768 · cortex-api #2689 · cortex-ui #2312 · cortex-testing #1410 · nuh-assets #306
วางใต้ EXE เดิม `EXE - CT - V2.9.0` (CTXN-12780) · เลข TC ต่อจากเดิม 011–020 · flow-style · DEV-X · CT
Assignee: Neranchara Kaewsiri ทุกใบ

| TC | Scenario | QA Module | Case | Type | Priority |
|---|---|---|---|---|---|
| 011 | EDG (12783) | Pharmacy | Edge | Functional | High |
| 012 | EDG (12783) | Cashier | Edge | Functional | High |
| 013 | HPY (12781) | Pharmacy | Happy | Functional | High |
| 014 | UHP (12782) | Pharmacy | Unhappy | Functional | Medium |
| 015 | HPY (12781) | Pharmacy | Happy | Functional | Medium |
| 016 | HPY (12781) | Pharmacy | Happy | Functional | Medium |
| 017 | HPY (12781) | Pharmacy | Happy | UIUX | Medium |
| 018 | HPY (12781) | Cashier | Happy | Functional | Medium |
| 019 | HPY (12781) | Pharmacy | Happy | Functional | Medium |
| 020 | UHP (12782) | Pharmacy | Unhappy | Integration | Low |

ทุกใบ: label `QA Sub-module / Feature : Medication Master` + `QA Execution Type : Manual` + QA Case / QA Type ตามตาราง · สถานะ Not Run · ทุกใบ [Required]

ยาที่ใช้ (ค่าเดิม → แก้ชั่วคราว → คืนค่าหลังเทส):
- `med0000005` ED - ก (ใช้ตามเดิม)
- `med0000007` NED ไม่มีหมวด (ใช้ตามเดิม)
- `med0000008` ED - ข → ไม่มีแหล่งยา (TC-011 / 012) หรือ เฉพาะโรงพยาบาล (TC-013 / 014 / 018 / 019) → คืนเป็น ED - ข
- ถ้ายาใน med0000005–8 ใช้ไม่ได้ในขั้นไหน ค่อยสร้างยาเทสใหม่ใน Medication Master (ผู้ใช้อนุญาต 13/11/2569)

---

## [Required] TC-CTXN-12441-011 - ตรวจสอบยาที่ไม่ได้เลือกแหล่งยา ไม่แสดงป้ายบัญชียาและไม่ถูกนับเป็นยานอกบัญชี

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-011
- Scenario ID: TS-CTXN-12441-EDG
- Case Type: Edge
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. login DEV-X ด้วย user ที่แก้ Medication Master ได้ และ user แพทย์ที่สั่งยา OPD ได้
2. มีผู้ป่วย mock ที่มี Visit OPD แผนกอายุรกรรม Visit ใหม่

Test Data
- ยา: `med0000008` (ค่าเดิม ED - ข · คืนค่าหลังเทส)
- แหล่งยา: ว่าง (ล้างค่า)

Test Steps
1. เปิดหน้าแก้ไขยาที่ใช้เทสใน Medication Master
2. กดล้างค่าในช่อง แหล่งบัญชียา แล้วดูช่อง ประเภทบัญชียา
3. กด บันทึก แล้ว reload หน้า
4. เปิดผู้ป่วยจากโมดูลผู้ป่วยนอก แผนกอายุรกรรม → คำสั่งการรักษา แล้วค้นหายาตัวนี้
5. เลือกยาแล้วดูช่อง เหตุผล ในฟอร์มสั่งยา
6. เพิ่มลงตะกร้า กด ส่งคำสั่ง แล้วดูปุ่ม พิมพ์ใบยานอกบัญชี ในหน้าสั่งยา

Expected Result
- ขั้น 2: ล้างแหล่งบัญชียาได้ และช่องประเภทบัญชียาถูกล้างตาม
- ขั้น 3: บันทึกสำเร็จ หลัง reload แหล่งบัญชียาว่าง
- ขั้น 4: ผลค้นหาไม่มี tag แหล่งยา (ไม่มี ED / NED / เฉพาะโรงพยาบาล)
- ขั้น 5: ช่อง เหตุผล กรอกไม่ได้ และไม่บังคับกรอก
- ขั้น 6: ปุ่ม พิมพ์ใบยานอกบัญชี กดไม่ได้

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-ui COR-2207 เปลี่ยนช่องแหล่งบัญชียาเป็นไม่บังคับ (`allowClear`) · tag (`MedicationNlemTag`) ไม่แสดงเมื่อแหล่งยาไม่ใช่ ED / NED / HOSPITAL_ONLY · ช่องเหตุผลเปิดเฉพาะ NED

---

## [Required] TC-CTXN-12441-012 - ตรวจสอบยอดสรุปค่ายาที่หน้าการเงิน เมื่อมียาที่ไม่ได้เลือกแหล่งยารวมอยู่ในบัญชี

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-012
- Scenario ID: TS-CTXN-12441-EDG
- Case Type: Edge
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. ทำ `TC-CTXN-12441-011` แล้ว (มียาไม่มีแหล่งยาในคำสั่งที่ส่งแล้ว)
2. บัญชีเภสัชกร (phar-1) สร้างใบยา และบัญชีที่มีรอบการเงิน (user1)

Test Data
- Visit เดียวกันมียา 3 ตัว: `med0000005` (ED - ก) · `med0000007` (NED) · `med0000008` (ไม่มีแหล่งยา)

Test Steps
1. สั่งยาทั้ง 3 ตัวใน Visit เดียวกัน แล้วกด ส่งคำสั่ง
2. เปลี่ยนสถานะ Visit เป็น เช็คอิน แล้วให้เภสัชกรสร้างใบยา
3. เปิดแอป การเงิน ค้น HN ของผู้ป่วย แล้วดูยอดรวมและยอดแยกกลุ่มยา (ยาในบัญชี / ยานอกบัญชี)
4. เทียบยอดกับราคารวมของยาแต่ละตัวในตารางรายการ

Expected Result
- ขั้น 3: ยอดรวมของบัญชีรวมค่ายาทั้ง 3 ตัว
- ขั้น 4: ยอดกลุ่มยาในบัญชี = ราคา med0000005 · ยอดกลุ่มยานอกบัญชี = ราคา med0000007
- ขั้น 4: ค่ายา med0000008 ไม่หายไปจากยอดรวม (ระบุให้ชัดว่าแสดงในกลุ่มไหน หรือไม่อยู่ในกลุ่มใดเลย)

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-api `account_charge_item_summary_service.go` ข้ามยาที่ `IsED` เป็น null (`continue`) ไม่นับเข้ากลุ่มยาในบัญชีหรือยานอกบัญชี · เดิมยาที่ isNLEM ไม่ใช่ true ถูกนับเป็นยานอกบัญชี · COR-2190 กำหนดว่ายอดและการจัดกลุ่มในหน้าการเงินต้องเหมือนเดิม
- ถ้ายอดกลุ่มรวมกันไม่เท่ายอดรวม ให้จดเป็นผลจริงแล้วถาม dev ว่าตั้งใจหรือไม่

---

## [Required] TC-CTXN-12441-013 - ตรวจสอบช่องเหตุผลตอนสั่งยา บังคับเฉพาะยานอกบัญชี และปิดสำหรับยาในบัญชีกับยาเฉพาะโรงพยาบาล

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-013
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: High
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. login DEV-X ด้วย user แพทย์ที่สั่งยา OPD ได้
2. `med0000008` ตั้งเป็นเฉพาะโรงพยาบาลชั่วคราว (คืนค่าหลังเทส)

Test Data
- `med0000005` ED - ก · `med0000007` NED · `med0000008` เฉพาะโรงพยาบาล

Test Steps
1. เปิดผู้ป่วยจากโมดูลผู้ป่วยนอก แผนกอายุรกรรม → คำสั่งการรักษา
2. ค้นหาและเลือก med0000007 แล้วดูช่อง เหตุผล
3. ล้างช่อง เหตุผล แล้วกด เพิ่มลงตะกร้า
4. ค้นหาและเลือก med0000005 แล้วดูช่อง เหตุผล
5. ค้นหาและเลือก med0000008 แล้วดูช่อง เหตุผล

Expected Result
- ขั้น 2: ช่อง เหตุผล กรอกได้ ค่าตั้งต้น B
- ขั้น 3: เพิ่มลงตะกร้าไม่ได้ ขึ้นข้อความให้กรอกเหตุผล
- ขั้น 4: ช่อง เหตุผล กรอกไม่ได้ และไม่มีค่า
- ขั้น 5: ช่อง เหตุผล กรอกไม่ได้ และไม่มีค่า (ยาเฉพาะโรงพยาบาลไม่ถูกนับเป็นยานอกบัญชี)

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-ui `medication-ned-reason.ts` บังคับเหตุผลเมื่อแหล่งยา = NED เท่านั้น · เดิมใช้ isNLEM = false ซึ่งรวมยาเฉพาะโรงพยาบาลด้วย (ยังไม่ได้ยืนยันกับหน้าจอรุ่นเก่า)
- ข้อความแจ้งเตือนในขั้น 3 ยังไม่ทราบ ให้จดตามหน้าจอจริง

---

## [Required] TC-CTXN-12441-014 - ตรวจสอบปุ่มพิมพ์ใบยานอกบัญชีในหน้าสั่งยา OPD กดได้เฉพาะเมื่อมียานอกบัญชีที่ยังไม่ยกเลิก

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-014
- Scenario ID: TS-CTXN-12441-UHP
- Case Type: Unhappy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. login DEV-X ด้วย user แพทย์ที่สั่งยา OPD ได้
2. `med0000008` ตั้งเป็นเฉพาะโรงพยาบาลชั่วคราว
3. ผู้ป่วย mock ที่มี Visit OPD แผนกอายุรกรรม Visit ใหม่

Test Data
- `med0000005` ED - ก · `med0000008` เฉพาะโรงพยาบาล · `med0000007` NED

Test Steps
1. สั่ง med0000005 และ med0000008 แล้วกด ส่งคำสั่ง ดูปุ่ม พิมพ์ใบยานอกบัญชี
2. สั่ง med0000007 เพิ่ม แล้วกด ส่งคำสั่ง ดูปุ่ม พิมพ์ใบยานอกบัญชี
3. ยกเลิกรายการ med0000007 ที่ส่งไปแล้ว ดูปุ่ม พิมพ์ใบยานอกบัญชี อีกครั้ง

Expected Result
- ขั้น 1: ปุ่ม พิมพ์ใบยานอกบัญชี กดไม่ได้
- ขั้น 2: ปุ่ม พิมพ์ใบยานอกบัญชี กดได้
- ขั้น 3: ปุ่ม พิมพ์ใบยานอกบัญชี กดไม่ได้

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-ui `isPrintableNedMedicationRequest` = แหล่งยา NED และสถานะรายการ scheduled หรือ active
- วิธียกเลิกรายการที่ส่งแล้วใน OPD ยังไม่ทราบ ให้สำรวจก่อนรัน

---

## [Required] TC-CTXN-12441-015 - ตรวจสอบตัวกรองแหล่งยาในช่องค้นหายา แสดงเฉพาะยาตามแหล่งที่เลือก

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-015
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. login DEV-X ด้วย user แพทย์
2. ผู้ป่วย mock ที่มี Visit OPD แผนกอายุรกรรม

Test Data
- คำค้น `med00000` · ยา med0000005 (ED) · med0000007 (NED) · med0000008 (เฉพาะโรงพยาบาล ชั่วคราว)

Test Steps
1. เปิดผู้ป่วยจากโมดูลผู้ป่วยนอก → คำสั่งการรักษา → Order Search เปลี่ยนประเภทจาก ทั้งหมด เป็น ยา แล้วดูตัวกรองแหล่งยาที่ขึ้นข้างช่องค้นหา
2. เลือก ED แล้วค้นหา `med00000`
3. เปลี่ยนเป็น NED แล้วค้นหาอีกครั้ง
4. เลือก เฉพาะโรงพยาบาล แล้วค้นหาอีกครั้ง
5. ล้างตัวกรอง แล้วค้นหาอีกครั้ง

Expected Result
- ขั้น 1: ตัวกรองแหล่งยาขึ้นเมื่อเลือกประเภท ยา · ตัวเลือกมี ED, NED, เฉพาะโรงพยาบาล ไม่มี NLEM / Non-NLEM
- ขั้น 2: ผลค้นหามีเฉพาะยา tag ED
- ขั้น 3: ผลค้นหามีเฉพาะยา tag NED
- ขั้น 4: ผลค้นหามีเฉพาะยา tag เฉพาะโรงพยาบาล
- ขั้น 5: ผลค้นหามียาทุกแหล่ง

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-ui `SearchOrder.tsx` มี Select แหล่งยาแบบเลือกได้หลายค่า แสดงเมื่อประเภท order = ยา
- สำรวจ dev-x 13/11/2569: เลือกประเภท ยา แล้วตัวกรองขึ้นเป็น "ED × +2" (เลือกครบ 3 แหล่งไว้ตั้งแต่ต้น) ข้างช่อง กลุ่มยา · ขั้นตอนเลือกทีละแหล่งให้เอาแหล่งอื่นออกก่อน

---

## [Required] TC-CTXN-12441-016 - ตรวจสอบหน้ารายการ Medication Master แสดงและกรองแหล่งยาเป็น ED / NED / เฉพาะโรงพยาบาล

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-016
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. login DEV-X ด้วย user ที่เปิด Medication Master ได้

Test Data
- med0000005 (ED) · med0000007 (NED) · med0000008 (เฉพาะโรงพยาบาล ชั่วคราว)

Test Steps
1. เปิด Setting > Pharmacy > Medication Master หน้ารายการ
2. ดูค่าในคอลัมน์แหล่งยาของ med0000005, med0000007, med0000008
3. เปิดตัวกรองแหล่งยา แล้วดูตัวเลือก
4. กรองทีละแหล่ง (ED / NED / เฉพาะโรงพยาบาล)

Expected Result
- ขั้น 2: คอลัมน์ Safety / workflow แสดงป้าย ED / NED / เฉพาะโรงพยาบาล ตรงกับหน้าแก้ไขของยาแต่ละตัว
- ขั้น 3: ตัวเลือกมี ED, NED, เฉพาะโรงพยาบาล ไม่มี NLEM / Non-NLEM / Hospital-only
- ขั้น 4: ผลกรองแต่ละครั้งมีเฉพาะยาของแหล่งที่เลือก

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-ui `MedicationMasterListContainer` เปลี่ยนตัวเลือกจากค่าตายตัว NLEM / Non-NLEM / Hospital-only เป็นข้อมูลอ้างอิง `medicationSources`
- สำรวจ dev-x 13/11/2569: หน้าชื่อ ทะเบียนยา · ตัวกรองชื่อ "Formulary source" · แหล่งยาแสดงเป็นป้าย ED / NED ในคอลัมน์ Safety / workflow (แสดงแหล่งยาอย่างเดียว ไม่มีรหัสหมวด)

---

## [Required] TC-CTXN-12441-017 - ตรวจสอบป้ายบัญชียาในรายการยาของคำสั่งยาผู้ป่วยใน

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-017
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: UIUX
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. ผู้ป่วย mock ที่ admit แล้ว (มี AN) บน DEV-X [ยังไม่ทราบ: มีผู้ป่วย mock ที่ admit อยู่หรือต้องสร้าง — สำรวจก่อนรัน]
2. login ด้วย user แพทย์ที่สั่งยา IPD ได้

Test Data
- med0000005 ED - ก · med0000007 NED · med0000008 เฉพาะโรงพยาบาล (ชั่วคราว)

Test Steps
1. เปิดผู้ป่วยในแอปผู้ป่วยใน → คำสั่งการรักษา (สั่งยา)
2. ค้นหายาทั้ง 3 ตัว แล้วดู tag ในผลค้นหา
3. เพิ่มยาทั้ง 3 ตัวเข้ารายการ แล้วดู tag ในแถวรายการยา

Expected Result
- ขั้น 2: tag "ED - ก" / "NED" / "เฉพาะโรงพยาบาล"
- ขั้น 3: แถวรายการยาแสดง tag เหมือนขั้น 2 ไม่มี Non-ED / Non-NLEM

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-ui ใส่ `MedicationNlemTag` ในคอลัมน์ของ `MedicationOrderEditableList` (รายการยาที่เลือก) และ `MedicationRequestTable` · ตะกร้า OPD (`OpdOrderEditableList`) ไม่มี tag (ดู TC-001 / 003 / 004)
- ยังไม่ยืนยันว่า `MedicationOrderEditableList` คือหน้าสั่งยา IPD — ยืนยันตอนสำรวจ

---

## [Required] TC-CTXN-12441-018 - ตรวจสอบใบเสร็จแยกกลุ่มค่ายาเป็นยาในบัญชีและยานอกบัญชีตามแหล่งยา

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-018
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. Visit ที่มียา ED - ก, NED และเฉพาะโรงพยาบาล ที่เภสัชกรสร้างใบยาแล้ว
2. บัญชีที่มีรอบการเงิน (user1)

Test Data
- med0000005 (ED) · med0000007 (NED) · med0000008 (เฉพาะโรงพยาบาล ชั่วคราว)

Test Steps
1. เปิดแอป การเงิน ค้น HN ของผู้ป่วย สร้างใบแจ้งหนี้ แล้วรับชำระเงิน
2. เปิดใบเสร็จที่ระบบสร้าง (ดูจาก PDF ที่ระบบส่งไปพิมพ์ ถ้าเครื่องไม่มีโปรแกรมพิมพ์)
3. ดูกลุ่มค่ายาในใบเสร็จ

Expected Result
- ขั้น 3: ค่ายาแยกเป็น 2 กลุ่ม "ยาในบัญชียาหลักแห่งชาติ" และ "ยานอกบัญชียาหลักแห่งชาติ"
- ขั้น 3: med0000005 อยู่กลุ่มยาในบัญชี
- ขั้น 3: med0000007 และ med0000008 (เฉพาะโรงพยาบาล) อยู่กลุ่มยานอกบัญชี
- ขั้น 3: ยอดรวมของ 2 กลุ่ม = ค่ายาทั้งหมด

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-x migration `use_medication_source_in_reports` ฟังก์ชัน `report_receipt` แยกหมวดยา (category code 3) ตาม `medication_source.is_ed` · is_ed = false รวม NED และ HOSPITAL_ONLY ตามที่ COR-2190 ให้คงการจัดกลุ่ม ED / ไม่ใช่ ED เดิมของรายงาน
- ยาที่ไม่มีแหล่งยา ใช้กลุ่มย่อยเดิมของสินค้า ไม่ได้แยกเป็น ED / NED
- ขั้น 1 เป็นการรับชำระกับผู้ป่วย mock บน DEV-X

---

## [Required] TC-CTXN-12441-019 - ตรวจสอบรายงานมูลค่ายาและไฟล์ export รายการยา จัดกลุ่มตามแหล่งยา

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-019
- Scenario ID: TS-CTXN-12441-HPY
- Case Type: Happy
- Test Level: System
- Test Type: Functional
- Priority: Medium
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. มีการใช้ยา ED, NED, เฉพาะโรงพยาบาล ในช่วงวันที่ที่จะดูรายงาน (จาก TC ก่อนหน้า)
2. user ที่เปิดรายงานและ export รายการยาได้ [ยังไม่ทราบ: เมนูของรายงานและ export บน DEV-X — สำรวจก่อนรัน]

Test Data
- med0000005 ED - ก · med0000007 NED ไม่มีหมวด · med0000008 เฉพาะโรงพยาบาล (ชั่วคราว) · ยา ED ไม่มีหมวด 1 ตัว [ยังไม่ทราบ: เลือกตอนสำรวจ]

Test Steps
1. เปิด "รายงานสรุปมูลค่าการใช้ยาในบัญชียาหลักแห่งชาติ / ยานอกบัญชียาหลักแห่งชาติ / ยาที่ต้องทำ DUE" ช่วงวันที่ที่มีการใช้ยา
2. ดูกลุ่มที่ยาแต่ละตัวอยู่
3. export รายการยา (drug catalog) แล้วดูคอลัมน์ ISED ของยาแต่ละตัว

Expected Result
- ขั้น 2: med0000005 อยู่กลุ่ม "ยาในบัญชียาหลักแห่งชาติ (ED / NLEM)"
- ขั้น 2: med0000007 และ med0000008 อยู่กลุ่ม "ยานอกบัญชียาหลักแห่งชาติ (NED / Non-NLEM)"
- ขั้น 3: ISED = E* สำหรับ ED มีหมวด · E สำหรับ ED ไม่มีหมวด · N สำหรับ NED และเฉพาะโรงพยาบาล

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-x `nuh_report_medication_value_by_formulary` แยกกลุ่มตาม `is_ed` · cortex-api `drug_catalog_service.go` `mapISED`
- รูปแบบ E* (รหัสหมวดต่อท้ายหรือไม่) ยังไม่ทราบ ให้จดตามไฟล์จริง
- รายงานนี้เป็นของ NUH ถ้า DEV-X ไม่มีเมนู ให้ลงผลเป็น Blocked พร้อมเหตุผล

---

## [Required] TC-CTXN-12441-020 - ตรวจสอบ API ปฏิเสธการบันทึกยาเมื่อประเภทบัญชียาไม่ตรงกับแหล่งยา

ข้อมูลอ้างอิง
- TC ID: TC-CTXN-12441-020
- Scenario ID: TS-CTXN-12441-UHP
- Case Type: Unhappy
- Test Level: Integration
- Test Type: Integration
- Priority: Low
- Requirement ที่อ้างอิง: COR-2190

Preconditions
1. token ของ user ที่แก้ Medication Master ได้บน DEV-X
2. id ของหมวด ก (ผูก ED) จาก `GET /cortex-api/medication-master/reference-data`

Test Data
- ยา `med0000007` (NED · คืนค่าหลังเทส)
- ส่งค่า formularySource = NED คู่กับ nlemId ของหมวด ก
- ส่งค่า formularySource ที่ไม่มีในระบบ เช่น `NLEM`

Test Steps
1. ส่ง request แก้ไขยา med0000007 ด้วย formularySource = NED และ nlemId = หมวด ก
2. เปิดหน้าแก้ไข med0000007 ดูค่าที่บันทึก
3. ส่ง request แก้ไขยาด้วย formularySource = `NLEM`
4. เปิดหน้าแก้ไข med0000007 ดูค่าที่บันทึกอีกครั้ง

Expected Result
- ขั้น 1: API ตอบ error (ไม่ใช่ 2xx)
- ขั้น 2: ค่าเดิมไม่เปลี่ยน (NED ไม่มีหมวด)
- ขั้น 3: API ตอบ error
- ขั้น 4: ค่าเดิมไม่เปลี่ยน

Actual Result
- -

หมายเหตุ
- ที่มา: cortex-api `medicationCategoryMatchesSource` → `ErrInvalidNLEM` · `validateMedicationSourceReference` → `ErrInvalidFormularySource` (ใช้ทั้งสร้างและแก้ไขยา)
- endpoint และ status code ที่ระบบตอบยังไม่ทราบ ให้จดตามจริง
