# Draft Test Structure — SBH-1541

> สถานะ: **สร้างใน Linear แล้ว 23 ธ.ค. 2026 (EXE SBH-5478) — ห้ามสร้างซ้ำ · ยังไม่ได้รันกับแอป**
> - การ์ดมี Sub-Issue 1 ใบ คือ SBH-1853 (งานของ Dev · Done) · ก่อนสร้างไม่มี EXE / TC เดิม
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 27 = **31 ใบ** (HPY 13 · UHP 6 · EDG 8)
> - Run Type CT (การ์ด Improvement ผูก Cycle 35) · Version V2.8.0 (label ของการ์ด)
> - ชื่อ TC ไม่มี `[Required]` / `[Optional]` นำหน้า และ body ใช้รูปแบบเดียวกับ SBH-1637 / SBH-1240
> - ชื่อช่องและปุ่มมาจากภาพหน้าจอ dev-x ที่ Dev แนบในการ์ด (14 ก.ย. 2026)
> - ยืนยันแล้ว 23 ธ.ค. 2026: TC-003 (หน่วย) ใช้ตามงานของ Dev · Env SBH Dev / SBH Prod · QA Module : OPD · QA Sub-module / Feature : CPOE

Requirement: SBH-1541 — [CPOE] Med master - ยาตามอาการที่จำกัดโควต้าในการสั่ง
URL: https://linear.app/cortexcloud/issue/SBH-1541
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: High · State: Testing · Cycle: Cycle 35
Labels: 🍄 Improvement · SBH UAT D3 - CPOE · Masterdata · For OPD Biz Sim - SBH · 🐷 VERSION 2.8.0
Assignee ของการ์ด: Chalermrat (Bess)

## การ์ดกับงานของ Dev ไม่ตรงกัน

| เรื่อง | การ์ด | งานของ Dev (SBH-1853 / ภาพหน้าจอ) | TC ที่กระทบ |
|---|---|---|---|
| หน่วย | เริ่มต้นเป็นหน่วยฐานของยา และแก้ไขได้ | หน่วยต้องตรงกับหน่วยจ่ายที่กำหนดไว้ของยา ไม่ตรงบันทึกไม่ได้ | 003 (ใช้ตาม Dev) · 002 |
| ชื่อช่อง | โควต้าจำนวนยากลับบ้านผู้ป่วยนอกเริ่มต้น | จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD | ร่างใช้ชื่อบนหน้าจอจริง |

ผู้ใช้ยืนยันให้ TC-003 ใช้ตามงานของ Dev (23 ธ.ค. 2026) จึงเป็นกรณี Unhappy และคงเลข 003 ไว้ · ควรให้ BA แก้การ์ดให้ตรงกัน

## เลขการ์ดใน Linear

- EXE SBH-5478 · HPY SBH-5480 · UHP SBH-5482 · EDG SBH-5484
- TC-001 = SBH-5486 · TC-002 = SBH-5488 · TC-003 = SBH-5511 · TC-004 = SBH-5490 · TC-005 = SBH-5492 · TC-006 = SBH-5494 · TC-007 = SBH-5497 · TC-008 = SBH-5498 · TC-009 = SBH-5500 · TC-010 = SBH-5502 · TC-011 = SBH-5504 · TC-012 = SBH-5507 · TC-013 = SBH-5509 · TC-014 = SBH-5513 · TC-015 = SBH-5515 · TC-016 = SBH-5516 · TC-017 = SBH-5517 · TC-018 = SBH-5518 · TC-019 = SBH-5519 · TC-020 = SBH-5520 · TC-021 = SBH-5521 · TC-022 = SBH-5522 · TC-023 = SBH-5523 · TC-024 = SBH-5524 · TC-025 = SBH-5525 · TC-026 = SBH-5526 · TC-027 = SBH-5560

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | บันทึกจำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD ในทะเบียนยา | บันทึกสำเร็จ · เปิดใหม่แล้วแสดงจำนวน 10 และหน่วยตามที่บันทึก |
| 002 | HPY | แสดงหน่วยฐานของยาเป็นหน่วยเริ่มต้นในส่วนจำนวนจ่ายเริ่มต้น | ช่องหน่วยแสดงหน่วยฐานของยา B โดยไม่ต้องเลือกเอง |
| 003 | UHP | ตรวจสอบการบันทึกจำนวนจ่ายเริ่มต้นด้วยหน่วยที่ไม่ตรงกับหน่วยจ่ายของยา | เลือกหน่วยที่ไม่ตรงกับหน่วยจ่ายของยาแล้วบันทึกไม่ได้ · ค่าในทะเบียนยาคงเดิม |
| 004 | HPY | แสดงจำนวนจ่ายเริ่มต้นตามที่ตั้งไว้เมื่อเลือกยาในคำสั่งยา OPD | ช่อง "จำนวนที่จ่าย" แสดง 10 โดยไม่ต้องกรอกเอง |
| 005 | HPY | แสดงจำนวนจ่ายเริ่มต้นแยกตามยาแต่ละรายการ | ยา A แสดง 10 · ยา C แสดง 20 ไม่ใช่ค่าของยา A |
| 006 | HPY | แสดงหน่วยจ่ายในคำสั่งยาตรงกับหน่วยที่กำหนดในทะเบียนยา | หน่วยในฟอร์มสั่งยาและในรายการคำสั่งยา ตรงกับหน่วยของยา A ในทะเบียนยา |
| 007 | HPY | คงจำนวนจ่ายเริ่มต้นเมื่อระบุวิธีใช้และระยะเวลาการใช้ยา | ช่อง "จำนวนที่จ่าย" ยังแสดง 10 ไม่เปลี่ยนเป็น 21 |
| 008 | HPY | ส่งคำสั่งยาด้วยจำนวนจ่ายเริ่มต้นโดยไม่แก้ไข | ส่งคำสั่งสำเร็จ · รายการคำสั่งยาแสดงยา A จำนวน 10 |
| 009 | HPY | แก้ไขจำนวนที่จ่ายให้น้อยกว่าค่าเริ่มต้น | แก้ไขและส่งคำสั่งได้ · รายการคำสั่งยาแสดงยา A จำนวน 5 |
| 010 | HPY | แสดงช่องจำนวนที่จ่ายว่างเมื่อยาไม่ได้กำหนดจำนวนจ่ายเริ่มต้น | ช่อง "จำนวนที่จ่าย" ว่าง |
| 011 | HPY | กรอกจำนวนที่จ่ายเองเมื่อยาไม่ได้กำหนดจำนวนจ่ายเริ่มต้น | ส่งคำสั่งสำเร็จ · รายการคำสั่งยาแสดงยา B จำนวน 15 |
| 012 | HPY | แสดงจำนวนจ่ายเริ่มต้นล่าสุดหลังแก้ไขค่าในทะเบียนยา | ช่อง "จำนวนที่จ่าย" แสดง 12 |
| 013 | HPY | แสดงช่องจำนวนที่จ่ายว่างหลังล้างจำนวนจ่ายเริ่มต้นในทะเบียนยา | ช่อง "จำนวนที่จ่าย" ว่าง ไม่แสดง 10 |
| 014 | UHP | ตรวจสอบการบันทึกจำนวนจ่ายเริ่มต้นเป็น 0 | ระบบแจ้งเตือนที่ช่องจำนวน และบันทึกไม่ได้ · ค่าในทะเบียนยาคงเดิม |
| 015 | UHP | ตรวจสอบการบันทึกจำนวนจ่ายเริ่มต้นเป็นค่าติดลบ | บันทึกค่าติดลบไม่ได้ · ค่าในทะเบียนยาคงเดิม |
| 016 | UHP | ตรวจสอบการบันทึกจำนวนจ่ายเริ่มต้นเป็นทศนิยม | บันทึกค่าทศนิยมไม่ได้ · ค่าในทะเบียนยาคงเดิม ไม่ถูกปัดเศษแล้วบันทึก |
| 017 | UHP | ตรวจสอบการกรอกตัวอักษรในช่องจำนวนจ่ายเริ่มต้น | ช่องจำนวนไม่รับตัวอักษร |
| 018 | UHP | ตรวจสอบการเพิ่มยาลงตะกร้าโดยไม่กรอกจำนวนเมื่อยาไม่มีค่าเริ่มต้น | ระบบแจ้งเตือนให้กรอกจำนวนที่จ่าย · ยา B ไม่ถูกเพิ่มลงตะกร้า |
| 019 | EDG | แก้ไขจำนวนที่จ่ายให้มากกว่าค่าเริ่มต้นแล้วส่งคำสั่งยา | ส่งคำสั่งได้ ระบบไม่บล็อกเพราะจำนวนเกินค่าเริ่มต้น · รายการคำสั่งยาแสดงยา A จำนวน 11 |
| 020 | EDG | แสดงจำนวนจ่ายเริ่มต้นที่ตั้งไว้เป็น 1 | บันทึกได้ และช่อง "จำนวนที่จ่าย" แสดง 1 |
| 021 | EDG | คงจำนวนที่แก้ไขไว้เมื่อเปลี่ยนวิธีใช้หลังแก้จำนวน | ช่อง "จำนวนที่จ่าย" ยังแสดง 5 ไม่กลับเป็น 10 |
| 022 | EDG | คงจำนวนที่แก้ไขไว้เมื่อเปิดแก้ไขรายการยาในตะกร้า | ช่อง "จำนวนที่จ่าย" แสดง 5 ไม่กลับเป็น 10 |
| 023 | EDG | คงจำนวนในคำสั่งยาที่ส่งแล้วเมื่อแก้ไขจำนวนจ่ายเริ่มต้นภายหลัง | คำสั่งยาเดิมยังแสดงยา A จำนวน 10 |
| 024 | EDG | แสดงจำนวนจ่ายเริ่มต้นค่าเดิมเมื่อแก้ไขทะเบียนยาแต่ไม่บันทึก | ช่อง "จำนวนที่จ่าย" แสดง 10 |
| 025 | EDG | ตรวจสอบว่าไม่ใช้จำนวนจ่ายเริ่มต้นของ OPD กับคำสั่งยาผู้ป่วยใน | ช่องจำนวนไม่ถูกเติม 10 จากค่าเริ่มต้นของ OPD |
| 026 | EDG | ตรวจสอบว่าไม่ใช้จำนวนจ่ายเริ่มต้นของ OPD กับยากลับบ้านของผู้ป่วยใน | ช่องจำนวนไม่ถูกเติม 10 จากค่าเริ่มต้นของ OPD |
| 027 | HPY | แสดงจำนวนจ่ายเริ่มต้นเมื่อเลือกยาในหน้า Order แบบ Compact | ช่องจำนวนของยา A แสดง 10 โดยไม่ต้องกรอกเอง |

| Acceptance Criteria | TC |
|---|---|
| AC1 ตรวจสอบโควต้าของรายการยาเมื่อสั่งยา | 004 / 005 |
| AC2 แสดง Preset เป็นค่าเริ่มต้นเมื่อเลือกยา | 004 / 008 / 020 / 027 |
| AC3 แก้ไขจำนวนจากค่า Preset ได้ | 009 / 019 / 021 / 022 |
| AC4 ไม่มี Preset เว้นว่างให้กรอกเอง | 010 / 011 / 013 / 018 |
| AC5 หน่วยใน Order ตรงกับรายการยา | 006 |
| AC6 ใช้ Configuration ล่าสุดที่บันทึก | 012 / 013 / 024 |
| BR 2 ไม่คำนวณตามวิธีใช้ / จำนวนวัน | 007 / 021 |
| BR 4 ค่า Preset ไม่ใช่ค่าบังคับ | 019 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- ยา A ตั้งจำนวนจ่ายเริ่มต้น 10 — ตัวอย่างในการ์ดคือ INDOMETHACIN 25 MG CAPSULE
- ยา B ไม่ได้ตั้งจำนวนจ่ายเริ่มต้น
- ยา C ตั้งจำนวนจ่ายเริ่มต้น 20
- ยา D มีมากกว่า 1 หน่วย (เฉพาะ TC-003)
- ผู้ป่วยนอก 1 ราย Visit เปิดอยู่ · ผู้ป่วยใน 1 ราย (TC-025 / 026)
- user แพทย์ · user ที่แก้ไขทะเบียนยาได้

ต้องเช็คก่อนรัน
- Feature flag `medication.order.default-dispense` ต้องเปิดใน Env ที่ทดสอบ — SBH Dev **ปิดอยู่** (เช็ก 23 ธ.ค. 2026)
- ยาที่เสนอ (SBH Dev · รอผู้ใช้ยืนยัน): A = MED0001159 CHLORPHENIRAMINE 4 MG · B = MED0001162 CETIRIZINE 10 MG · C = MED0000876 SIMETHICONE 80 MG · D ใช้ยา A
- บั๊ก SBH-5453 ยังไม่แก้: กดบันทึกหน้าทะเบียนยาแล้ว Severity ของกฎ CDSS เปลี่ยนเป็น FATAL → เลือกยาที่ไม่มีกฎ CDSS ระดับ CONTRAINDICATED / MAJOR และเก็บค่าเดิมของยาไว้ก่อนแก้
- ทะเบียนยาใช้ร่วมกันทั้งทีม → ตกลงรายชื่อยา A–D ก่อน และคืนค่าเดิมหลังเทส
- ยา A–C ต้องไม่ได้ตั้ง "จำนวนจ่ายยาสูงสุดต่อ VN (OPD)" และไม่ได้ตั้งจำนวนจ่ายที่วิธีใช้ (Default syntax) เพราะจะปนกับผลของการ์ดนี้

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: AC1 "ตรวจสอบโควต้า" ไม่บอกผลที่ผู้ใช้เห็น — ร่างนี้ตีความว่าอ่านค่าที่ตั้งไว้มาแสดง ไม่เตือนและไม่บล็อก ตาม BR 4 และ SBH-4580
2. Expected behavior: To Be ข้อ 1 ให้แสดงเงื่อนไขโควต้าผ่านหมายเหตุยา แต่ไม่มีใน AC และ SBH-1313 เป็น Won't do
3. Expected behavior: ยาที่ไม่มี Preset ให้ "เว้นว่าง" แต่ BR 5 ให้ทำตามพฤติกรรมเดิม ซึ่งระบบคำนวณจำนวนจากวิธีใช้ได้ — หลังระบุวิธีใช้แล้วต้องว่างหรือคำนวณให้
4. Expected behavior: COR-6722 เพิ่มจำนวนจ่ายเริ่มต้นต่อวิธีใช้ในภายหลัง — ถ้าตั้งทั้งสองที่ ต้องใช้ค่าไหน
5. Validation: การ์ดระบุแค่ Data type = number ไม่บอกค่าต่ำสุด / สูงสุด และทศนิยม (ยาน้ำหรือยาที่จ่ายเป็นเศษ) · กรอกจำนวนแต่ไม่มีหน่วยบันทึกได้หรือไม่
6. Expected behavior: คำสั่งยา OPD แบบ In hospital, ห้องฉุกเฉิน, Remed / คัดลอกคำสั่งเดิม, Order Set และ Refill ใช้ค่าเริ่มต้นหรือไม่
7. Expected behavior: ปุ่ม "บันทึกฉบับร่าง" ในทะเบียนยา มีผลกับการสั่งยาหรือไม่
8. Edge cases: เปลี่ยนหน่วยจ่ายของยาหลังตั้งค่าเริ่มต้นแล้ว ค่าเดิมต้องทำอย่างไร
9. Permission / role: role ใดตั้งค่านี้ได้
10. Test data: การ์ดยกตัวอย่าง INDOMETHACIN 25 MG CAPSULE เป็น "10 เม็ด" แต่ยาเป็นแคปซูล ต้องยืนยันหน่วย
11. Expected behavior: หน้า Order แบบ Compact (ค่าตั้งต้นของ SBH Dev) ต้องใช้จำนวนจ่ายเริ่มต้นนี้ด้วยหรือไม่ — การ์ดไม่ระบุ (TC-027)

---

## EXE - CT - V2.8.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: label การ์ดแม่ (🍄 Improvement · SBH UAT D3 - CPOE · Masterdata · For OPD Biz Sim - SBH) + VERSION 2.8.0 + QA Module : OPD + QA Sub-module / Feature : CPOE + QA › Suchart ( Jame ) + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.8.0
- Module: OPD / CPOE — จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD
- Requirement ที่อ้างอิง: SBH-1541 — [CPOE] Med master - ยาตามอาการที่จำกัดโควต้าในการสั่ง
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ตั้ง แก้ไข และล้างจำนวนจ่ายเริ่มต้นในทะเบียนยา
- แสดงจำนวนและหน่วยเมื่อสั่งยา OPD และแก้ไขจำนวนได้
- ยาที่ไม่ได้ตั้งจำนวนจ่ายเริ่มต้น
- ค่าที่ไม่ถูกต้อง และขอบเขตที่ไม่ใช้กับผู้ป่วยใน

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- ไม่รวมการบล็อกเมื่อเกินโควต้าสะสม (SBH-4580)
```

---

## TS-SBH-1541-HPY - ตั้งจำนวนจ่ายเริ่มต้นในทะเบียนยาแล้วแสดงในคำสั่งยา OPD ได้ถูกต้อง

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1541-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / CPOE — จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD
- Requirement ที่อ้างอิง: SBH-1541 — [CPOE] Med master - ยาตามอาการที่จำกัดโควต้าในการสั่ง

วัตถุประสงค์
- ยืนยันว่าตั้งจำนวนจ่ายเริ่มต้นได้ แสดงเมื่อสั่งยา OPD และแพทย์แก้ไขจำนวนได้

ขอบเขต Requirement
- ตั้งค่าจำนวนและหน่วยในทะเบียนยา (Business Solution)
- แสดงและแก้ไขจำนวนตอนสั่งยา (AC1 AC2 AC3)
- ยาที่ไม่ได้ตั้งค่า (AC4)
- หน่วยและการใช้ค่าล่าสุด (AC5 AC6)

ความเสี่ยง
- จำนวนที่เติมให้ผิด ทำให้จ่ายยาเกินหรือขาดจากโควต้าของโรงพยาบาล

หมายเหตุ
- อิงตาม Acceptance Criteria และ Business Rules ของ requirement
```

### TC-SBH-1541-001 - บันทึกจำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD ในทะเบียนยา

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา B > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" กรอกจำนวน 10 และเลือกหน่วยของยา > กด "บันทึก"
3. เปิดแก้ไขยา B อีกครั้ง > แท็บ "การใช้ยา"

## Expected Result
- บันทึกสำเร็จ
- เปิดใหม่แล้วแสดงจำนวน 10 และหน่วยตามที่บันทึก

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Business Solution · ทำเสร็จแล้วล้างค่าของยา B คืน เพราะ TC-010 / 011 ใช้ยาที่ไม่มีค่าเริ่มต้น
```

### TC-SBH-1541-002 - แสดงหน่วยฐานของยาเป็นหน่วยเริ่มต้นในส่วนจำนวนจ่ายเริ่มต้น

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา B ที่ยังไม่เคยตั้งค่า > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" กรอกจำนวน 10 โดยไม่เลือกหน่วย
3. ดูช่องหน่วย เทียบกับหน่วยฐานของยา B

## Expected Result
- ช่องหน่วยแสดงหน่วยฐานของยา B โดยไม่ต้องเลือกเอง

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Business Solution (Field หน่วย)
```

### TC-SBH-1541-004 - แสดงจำนวนจ่ายเริ่มต้นตามที่ตั้งไว้เมื่อเลือกยาในคำสั่งยา OPD

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. ค้นหาและเลือกยา A
3. ดูช่อง "จำนวนที่จ่าย"

## Expected Result
- ช่อง "จำนวนที่จ่าย" แสดง 10 โดยไม่ต้องกรอกเอง

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC1 AC2 · BR 1 BR 3
```

### TC-SBH-1541-005 - แสดงจำนวนจ่ายเริ่มต้นแยกตามยาแต่ละรายการ

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา A > ดูช่อง "จำนวนที่จ่าย" > ระบุวิธีใช้ให้ครบ > กด "เพิ่มลงตะกร้า"
3. เลือกยา C > ดูช่อง "จำนวนที่จ่าย"

## Expected Result
- ยา A แสดง 10
- ยา C แสดง 20 ไม่ใช่ค่าของยา A

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC1 · BR 1
```

### TC-SBH-1541-006 - แสดงหน่วยจ่ายในคำสั่งยาตรงกับหน่วยที่กำหนดในทะเบียนยา

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา A > ดูช่อง "หน่วยจ่าย" > ระบุวิธีใช้ให้ครบ > กด "เพิ่มลงตะกร้า"
3. ดูคอลัมน์ "หน่วย" ของยา A ในรายการคำสั่งยา

## Expected Result
- หน่วยในฟอร์มสั่งยาและในรายการคำสั่งยา ตรงกับหน่วยของยา A ในทะเบียนยา

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC5 · BR 6
```

### TC-SBH-1541-007 - คงจำนวนจ่ายเริ่มต้นเมื่อระบุวิธีใช้และระยะเวลาการใช้ยา

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา A
3. ระบุวิธีใช้ ครั้งละ 1 วันละ 3 ครั้ง หลังอาหาร ระยะเวลาการใช้ 7 วัน (คำนวณได้ 21)
4. ดูช่อง "จำนวนที่จ่าย"

## Expected Result
- ช่อง "จำนวนที่จ่าย" ยังแสดง 10 ไม่เปลี่ยนเป็น 21

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: BR 2 · ต้องใช้วิธีใช้ที่ระบบคำนวณจำนวนได้ ถ้าขึ้นข้อความ "ไม่สามารถคำนวณจำนวนจ่ายอัตโนมัติได้" ยังสรุปผลข้อนี้ไม่ได้
```

### TC-SBH-1541-008 - ส่งคำสั่งยาด้วยจำนวนจ่ายเริ่มต้นโดยไม่แก้ไข

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา A > ระบุวิธีใช้ให้ครบ โดยไม่แก้จำนวนที่จ่าย > กด "เพิ่มลงตะกร้า" > กด "ส่งคำสั่ง"
3. ดูจำนวนของยา A ในรายการคำสั่งยา

## Expected Result
- ส่งคำสั่งสำเร็จ
- รายการคำสั่งยาแสดงยา A จำนวน 10

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC2
```

### TC-SBH-1541-009 - แก้ไขจำนวนที่จ่ายให้น้อยกว่าค่าเริ่มต้น

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา A > ระบุวิธีใช้ให้ครบ > แก้จำนวนที่จ่ายจาก 10 เป็น 5 > กด "เพิ่มลงตะกร้า" > กด "ส่งคำสั่ง"
3. ดูจำนวนของยา A ในรายการคำสั่งยา

## Expected Result
- แก้ไขและส่งคำสั่งได้
- รายการคำสั่งยาแสดงยา A จำนวน 5

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC3 · เทคนิค: EP — กลุ่มน้อยกว่าค่าเริ่มต้น
```

### TC-SBH-1541-010 - แสดงช่องจำนวนที่จ่ายว่างเมื่อยาไม่ได้กำหนดจำนวนจ่ายเริ่มต้น

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. ค้นหาและเลือกยา B
3. ดูช่อง "จำนวนที่จ่าย" ก่อนระบุวิธีใช้และระยะเวลา

## Expected Result
- ช่อง "จำนวนที่จ่าย" ว่าง

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC4 · BR 5 · ดูก่อนระบุวิธีใช้ เพราะระบบเดิมคำนวณจำนวนจากวิธีใช้ได้ (Requirement gap ข้อ 3)
```

### TC-SBH-1541-011 - กรอกจำนวนที่จ่ายเองเมื่อยาไม่ได้กำหนดจำนวนจ่ายเริ่มต้น

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา B > ระบุวิธีใช้ให้ครบ > กรอกจำนวนที่จ่าย 15 > กด "เพิ่มลงตะกร้า" > กด "ส่งคำสั่ง"
3. ดูจำนวนของยา B ในรายการคำสั่งยา

## Expected Result
- ส่งคำสั่งสำเร็จ
- รายการคำสั่งยาแสดงยา B จำนวน 15

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC4 · BR 5
```

### TC-SBH-1541-012 - แสดงจำนวนจ่ายเริ่มต้นล่าสุดหลังแก้ไขค่าในทะเบียนยา

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา A > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" แก้จำนวนจาก 10 เป็น 12 > กด "บันทึก"
3. เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบใหม่ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม" > เลือกยา A
4. ดูช่อง "จำนวนที่จ่าย"

## Expected Result
- ช่อง "จำนวนที่จ่าย" แสดง 12

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC6 · BR 7 · ทำเสร็จแล้วแก้ค่าของยา A กลับเป็น 10
```

### TC-SBH-1541-013 - แสดงช่องจำนวนที่จ่ายว่างหลังล้างจำนวนจ่ายเริ่มต้นในทะเบียนยา

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-013
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา A > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" กด "ล้างจำนวนและหน่วย" > กด "บันทึก"
3. เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบใหม่ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม" > เลือกยา A
4. ดูช่อง "จำนวนที่จ่าย" ก่อนระบุวิธีใช้และระยะเวลา

## Expected Result
- ช่อง "จำนวนที่จ่าย" ว่าง ไม่แสดง 10

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC4 AC6 · ทำเสร็จแล้วตั้งค่าของยา A กลับเป็น 10
```

### TC-SBH-1541-027 - แสดงจำนวนจ่ายเริ่มต้นเมื่อเลือกยาในหน้า Order แบบ Compact

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-027
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "Compact"
2. ค้นหาและเลือกยา A
3. ดูช่องจำนวนของยา A ในตาราง "Med and Supply"

## Expected Result
- ช่องจำนวนของยา A แสดง 10 โดยไม่ต้องกรอกเอง

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC2 · การ์ดไม่ได้ระบุรูปแบบหน้า Order รอ BA ยืนยันว่า Compact ต้องใช้ค่านี้ด้วย · ยา A ต้องไม่ได้ตั้งจำนวนจ่ายเริ่มต้นที่วิธีใช้
```

---

## TS-SBH-1541-UHP - ตรวจสอบการกรอกจำนวนและหน่วยที่ไม่ถูกต้องในทะเบียนยาและคำสั่งยา

Status: Ready for Testing · Labels: + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1541-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: OPD / CPOE — จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD
- Requirement ที่อ้างอิง: SBH-1541 — [CPOE] Med master - ยาตามอาการที่จำกัดโควต้าในการสั่ง

วัตถุประสงค์
- ยืนยันว่าระบบไม่รับจำนวนหรือหน่วยที่ใช้จ่ายยาไม่ได้

ขอบเขต Requirement
- ช่องจำนวนรับเฉพาะตัวเลข (Business Solution)
- หน่วยต้องตรงกับหน่วยจ่ายของยา (งานของ Dev SBH-1853)
- ยาที่ไม่มีค่าเริ่มต้น ผู้ใช้ต้องกรอกเอง (AC4)

ความเสี่ยง
- ค่าผิดที่บันทึกในทะเบียนยาจะถูกเติมในทุกคำสั่งยาของยานั้น

หมายเหตุ
- อิงตาม Acceptance Criteria และ Business Rules ของ requirement
```

### TC-SBH-1541-003 - ตรวจสอบการบันทึกจำนวนจ่ายเริ่มต้นด้วยหน่วยที่ไม่ตรงกับหน่วยจ่ายของยา

Status: Not Run · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-003
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา D ที่มีมากกว่า 1 หน่วย > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" กรอกจำนวน 10 > เลือกหน่วยที่ไม่ตรงกับหน่วยจ่ายของยา D > กด "บันทึก"
3. เปิดแก้ไขยา D อีกครั้ง > แท็บ "การใช้ยา"

## Expected Result
- เลือกหน่วยที่ไม่ตรงกับหน่วยจ่ายของยาแล้วบันทึกไม่ได้
- ค่าในทะเบียนยาคงเดิม

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: งานของ Dev SBH-1853 · การ์ดระบุว่าหน่วยแก้ไขได้ แต่ QA ยืนยันให้ยึดตามงานของ Dev (23/12/2569) · ถ้าช่องหน่วยไม่มีหน่วยอื่นให้เลือก ถือว่าตรงตาม Expected
```

### TC-SBH-1541-014 - ตรวจสอบการบันทึกจำนวนจ่ายเริ่มต้นเป็น 0

Status: Not Run · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-014
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา B > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" กรอกจำนวน 0 และเลือกหน่วย > กด "บันทึก"
3. เปิดแก้ไขยา B อีกครั้ง > แท็บ "การใช้ยา"

## Expected Result
- ระบบแจ้งเตือนที่ช่องจำนวน และบันทึกไม่ได้
- ค่าในทะเบียนยาคงเดิม

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: งานของ Dev SBH-1853 (รับจำนวนเต็มตั้งแต่ 1) · เทคนิค: BVA — ต่ำกว่าขอบล่าง
```

### TC-SBH-1541-015 - ตรวจสอบการบันทึกจำนวนจ่ายเริ่มต้นเป็นค่าติดลบ

Status: Not Run · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-015
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา B > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" กรอกจำนวน -5 และเลือกหน่วย > กด "บันทึก"
3. เปิดแก้ไขยา B อีกครั้ง > แท็บ "การใช้ยา"

## Expected Result
- บันทึกค่าติดลบไม่ได้
- ค่าในทะเบียนยาคงเดิม

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: งานของ Dev SBH-1853 · เทคนิค: EP — กลุ่มค่าผิด
```

### TC-SBH-1541-016 - ตรวจสอบการบันทึกจำนวนจ่ายเริ่มต้นเป็นทศนิยม

Status: Not Run · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-016
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา B > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" กรอกจำนวน 1.5 และเลือกหน่วย > กด "บันทึก"
3. เปิดแก้ไขยา B อีกครั้ง > แท็บ "การใช้ยา"

## Expected Result
- บันทึกค่าทศนิยมไม่ได้
- ค่าในทะเบียนยาคงเดิม ไม่ถูกปัดเศษแล้วบันทึก

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: งานของ Dev SBH-1853 · การ์ดระบุแค่ Data type = number (Requirement gap ข้อ 5) · เทคนิค: EP — กลุ่มค่าผิด
```

### TC-SBH-1541-017 - ตรวจสอบการกรอกตัวอักษรในช่องจำนวนจ่ายเริ่มต้น

Status: Not Run · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-017
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา B > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" พิมพ์ "abc" ในช่องจำนวน
3. ดูช่องจำนวน

## Expected Result
- ช่องจำนวนไม่รับตัวอักษร

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Business Solution (Data type = number) · เทคนิค: EP — กลุ่มค่าผิด
```

### TC-SBH-1541-018 - ตรวจสอบการเพิ่มยาลงตะกร้าโดยไม่กรอกจำนวนเมื่อยาไม่มีค่าเริ่มต้น

Status: Not Run · Labels: + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-018
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา B > ระบุวิธีใช้ให้ครบ โดยเว้นช่อง "จำนวนที่จ่าย" ว่าง (ถ้าระบบคำนวณให้ ให้ลบออก)
3. กด "เพิ่มลงตะกร้า"

## Expected Result
- ระบบแจ้งเตือนให้กรอกจำนวนที่จ่าย
- ยา B ไม่ถูกเพิ่มลงตะกร้า

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC4 (User ต้องกรอกเอง) · ช่องนี้มีเครื่องหมาย * บังคับในหน้าจอปัจจุบัน
```

---

## TS-SBH-1541-EDG - ตรวจสอบขอบเขตการใช้จำนวนจ่ายเริ่มต้นและการแก้ไขที่ต้องไม่ถูกเขียนทับ

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1541-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / CPOE — จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD
- Requirement ที่อ้างอิง: SBH-1541 — [CPOE] Med master - ยาตามอาการที่จำกัดโควต้าในการสั่ง

วัตถุประสงค์
- ยืนยันว่าค่าเริ่มต้นไม่บังคับ ไม่ทับค่าที่แพทย์แก้ และใช้เฉพาะ OPD

ขอบเขต Requirement
- ค่าเริ่มต้นไม่ใช่ค่าบังคับ (AC3 · BR 4)
- มีผลหลังบันทึกเท่านั้น (AC6 · BR 7)
- ใช้กับยากลับบ้านจาก OPD (Scope)

ความเสี่ยง
- จำนวนที่แพทย์แก้ถูกเปลี่ยนกลับโดยไม่รู้ตัว หรือค่าของ OPD ไปแสดงในผู้ป่วยใน

หมายเหตุ
- อิงตาม Acceptance Criteria และ Business Rules ของ requirement
```

### TC-SBH-1541-019 - แก้ไขจำนวนที่จ่ายให้มากกว่าค่าเริ่มต้นแล้วส่งคำสั่งยา

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-019
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา A > ระบุวิธีใช้ให้ครบ > แก้จำนวนที่จ่ายจาก 10 เป็น 11 > กด "เพิ่มลงตะกร้า" > กด "ส่งคำสั่ง"
3. ดูจำนวนของยา A ในรายการคำสั่งยา

## Expected Result
- ส่งคำสั่งได้ ระบบไม่บล็อกเพราะจำนวนเกินค่าเริ่มต้น
- รายการคำสั่งยาแสดงยา A จำนวน 11

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC3 · BR 4 · การบล็อกเมื่อเกินโควต้าเป็นงานของ SBH-4580 · ยา A ต้องไม่ได้ตั้ง "จำนวนจ่ายยาสูงสุดต่อ VN (OPD)" · เทคนิค: BVA — เกินค่าเริ่มต้น 1
```

### TC-SBH-1541-020 - แสดงจำนวนจ่ายเริ่มต้นที่ตั้งไว้เป็น 1

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-020
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา A > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" แก้จำนวนเป็น 1 > กด "บันทึก"
3. เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบใหม่ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม" > เลือกยา A
4. ดูช่อง "จำนวนที่จ่าย"

## Expected Result
- บันทึกได้ และช่อง "จำนวนที่จ่าย" แสดง 1

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC2 · งานของ Dev SBH-1853 · เทคนิค: BVA — ขอบล่าง · ทำเสร็จแล้วแก้ค่าของยา A กลับเป็น 10
```

### TC-SBH-1541-021 - คงจำนวนที่แก้ไขไว้เมื่อเปลี่ยนวิธีใช้หลังแก้จำนวน

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-021
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา A > แก้จำนวนที่จ่ายจาก 10 เป็น 5
3. เปลี่ยนวิธีใช้หรือระยะเวลาการใช้ยา
4. ดูช่อง "จำนวนที่จ่าย"

## Expected Result
- ช่อง "จำนวนที่จ่าย" ยังแสดง 5 ไม่กลับเป็น 10

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC3 · BR 2
```

### TC-SBH-1541-022 - คงจำนวนที่แก้ไขไว้เมื่อเปิดแก้ไขรายการยาในตะกร้า

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-022
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม"
2. เลือกยา A > ระบุวิธีใช้ให้ครบ > แก้จำนวนที่จ่ายจาก 10 เป็น 5 > กด "เพิ่มลงตะกร้า"
3. เปิดแก้ไขรายการยา A ในตะกร้า
4. ดูช่อง "จำนวนที่จ่าย"

## Expected Result
- ช่อง "จำนวนที่จ่าย" แสดง 5 ไม่กลับเป็น 10

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC3
```

### TC-SBH-1541-023 - คงจำนวนในคำสั่งยาที่ส่งแล้วเมื่อแก้ไขจำนวนจ่ายเริ่มต้นภายหลัง

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-023
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม" > เลือกยา A > ระบุวิธีใช้ให้ครบ > กด "เพิ่มลงตะกร้า" > กด "ส่งคำสั่ง" ด้วยจำนวน 10
2. เปิดทะเบียนยาของยา A > แท็บ "การใช้ยา" > แก้จำนวนจ่ายเริ่มต้นเป็น 12 > กด "บันทึก"
3. เปิดคำสั่งยาเดิมของผู้ป่วยอีกครั้ง

## Expected Result
- คำสั่งยาเดิมยังแสดงยา A จำนวน 10

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: BR 7 (มีผลกับการสั่งยาหลังบันทึกเท่านั้น) · ทำเสร็จแล้วแก้ค่าของยา A กลับเป็น 10
```

### TC-SBH-1541-024 - แสดงจำนวนจ่ายเริ่มต้นค่าเดิมเมื่อแก้ไขทะเบียนยาแต่ไม่บันทึก

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-024
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user ที่แก้ไขทะเบียนยาได้ > ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้นหายา A > กด "แก้ไข" > แท็บ "การใช้ยา"
2. ส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" แก้จำนวนจาก 10 เป็น 12 > กด "ย้อนกลับ" โดยไม่บันทึก
3. เปิด OPD Note ของผู้ป่วยนอกที่ทดสอบใหม่ > คำสั่งการรักษา (CPOE) > เลือก "รูปแบบเดิม" > เลือกยา A
4. ดูช่อง "จำนวนที่จ่าย"

## Expected Result
- ช่อง "จำนวนที่จ่าย" แสดง 10

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: AC6 · BR 7
```

### TC-SBH-1541-025 - ตรวจสอบว่าไม่ใช้จำนวนจ่ายเริ่มต้นของ OPD กับคำสั่งยาผู้ป่วยใน

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-025
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด EMR ของผู้ป่วยในที่ทดสอบ > คำสั่งการรักษา
2. เลือกยา A
3. ดูช่องจำนวนก่อนระบุวิธีใช้และระยะเวลา

## Expected Result
- ช่องจำนวนไม่ถูกเติม 10 จากค่าเริ่มต้นของ OPD

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Scope (ยากลับบ้านจาก OPD) · งานของ Dev SBH-1853 ไม่รวม IPD
```

### TC-SBH-1541-026 - ตรวจสอบว่าไม่ใช้จำนวนจ่ายเริ่มต้นของ OPD กับยากลับบ้านของผู้ป่วยใน

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-1541-026
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด EMR ของผู้ป่วยในที่ทดสอบ > สั่งยากลับบ้าน (Home med)
2. เลือกยา A
3. ดูช่องจำนวนก่อนระบุวิธีใช้และระยะเวลา

## Expected Result
- ช่องจำนวนไม่ถูกเติม 10 จากค่าเริ่มต้นของ OPD

## Test Result : (Env: SBH Dev) (Not Run)
-

## Test Result : (Env: SBH Prod) (Not Run)
-

หมายเหตุ: Scope (ยากลับบ้านจาก OPD) · งานของ Dev SBH-1853 ไม่รวม Home med ตอน Discharge
```
