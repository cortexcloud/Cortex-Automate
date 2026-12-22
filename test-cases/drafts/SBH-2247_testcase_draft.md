# Draft Test Structure — SBH-2247 [Pharmacy] Compound medicine Improvement: Work space ห้องผสมยา

> สถานะ: **สร้างใน Linear แล้ว** (15 ธ.ค. 2026 · connector บัญชี Pearsu · assign Suchat · ผู้ใช้สั่ง "ตามการ์ด สร้างได้" + "สร้างเลย assign ผม")
> - EXE SBH-4943 · HPY SBH-4944 (TC 001–022 = SBH-4947–4968) · UHP SBH-4945 (TC 023–024 = SBH-4969–4970) · EDG SBH-4946 (TC 025–026 = SBH-4971–4972) · Not Run · ห้ามสร้างซ้ำ
> - ชื่อแท็บใน TC 003 / 004 ยึดตามการ์ด (ใบจ่าย / จ่ายยาแล้ว) ตามผู้ใช้สั่ง
> - การ์ดมี Sub-Issue ของ Dev 3 ใบ (SBH-2868 API · SBH-2869 UI · SBH-2870 ปิดหน้าเตรียมยา Compound IV — Done ทั้งหมด) + CTXN-9079 Design Task · ยังไม่มี EXE / TC เดิม · ไม่มีคอมเมนต์
> - ผู้ใช้ยืนยัน 15 ธ.ค.: Env **SBH Dev / SBH Prod** · `QA Module : Pharmacy` + `QA Sub-module / Feature : Prescription` · เพิ่ม TC จาก Sub-Issue: เมนูเตรียมยา Compound IV · Dropdown ประเภทใบยา · หมายเหตุตอนผสมเสร็จ
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 26 = **30 ใบ** (HPY 22 · UHP 2 · EDG 2)
> - ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972
> - Run Type CT (การ์ดผูก Cycle) · Version V2.10.0 (label `VERSION 2.10.0`) · Project: UAT#3 Cashier, Pharmacy, Queue · Priority การ์ดแม่ Urgent

Requirement: SBH-2247 — [Pharmacy] Compound medicine Improvement: Work space ห้องผสมยา
URL: https://linear.app/cortexcloud/issue/SBH-2247
Project: UAT#3 Cashier, Pharmacy, Queue · Team: SBH Project · Priority: Urgent · State: Testing
Assignee: Suchat · สร้างโดย Chalermrat (Bess) · Labels: 🍄 Improvement, For OPD Biz Sim - SBH, SBH - UAT D4 Pharmacy, VERSION 2.10.0
การ์ดที่เกี่ยวข้อง: SBH-2245 (สั่งยาผสมจาก Order — ข้อมูลตั้งต้น) · SBH-421 · SBH-2458 · SBH-2393 · CTXN-13333

## AC → TC

| AC / ที่มา | Expected ตามการ์ด | TC |
|---|---|---|
| AC 1 · Req 1 | หน้า "จัดรายการสั่งยา" เลือก Work Area ห้องยากลาง / ห้องผสมยา ได้ | 001 |
| SBH-2870 (ผู้ใช้สั่งเพิ่ม) | กดเมนู "เตรียมยา Compound IV" แล้วไปหน้าจัดรายการสั่งยา Work Area ห้องผสมยา | 002 |
| AC 2 · Req 2 | ห้องยากลางแสดง Workflow Standard | 003 |
| AC 3 · Req 2 | ห้องผสมยาแสดง Workflow Compound | 004 |
| AC 11 · BR 7 | Order รอยืนยันแสดงรายการเท่ากันทั้ง 2 Work Area | 005 |
| AC 12 · BR 8 | Order ที่มียาผสมแสดง Label "มียาผสม" | 006 |
| AC 13 | Filter เฉพาะ Order ที่มียาผสมได้ | 007 |
| AC 4 · BR 1 | Compound Order หลัง Verify เข้าห้องผสมยา สถานะใบยารอจัด | 008 |
| AC 8 · Req 4 | Compound หลาย Component = 1 Work Item | 009 |
| AC 5 · BR 4 | จัด Component ครบ → ใบยารอผสม | 010 |
| AC 6 | ผสมเสร็จ → ใบยาผสมแล้ว | 011 |
| SBH-2869 (ผู้ใช้สั่งเพิ่ม) | ผสมเสร็จสิ้นพร้อมหมายเหตุได้ | 012 |
| AC 7 · BR 5 | ใบยาผสมแล้ว → ใบจ่าย | 013 |
| AC 7 · BR 5 | ใบจ่าย → จ่ายยาแล้ว | 014 |
| AC 14 · BR 9 | Mixed Order สร้างใบยาแยก 2 ใบตาม Fulfillment Type | 015 |
| AC 15 · AC 17 · Req 6 | สร้างใบยาเฉพาะ Compound แล้วยาปกติยังค้างที่ Order รอยืนยัน | 016 |
| AC 17 · BR 9 | ไม่เหลือรายการ Compound แล้ว Label "มียาผสม" หายไป | 017 |
| AC 15 · Req 6 | ห้องยากลางสร้างใบยาจากยาปกติที่เหลือได้ | 018 |
| AC 10 · BR 3 | ห้องยากลางไม่แสดงใบยา Compound | 019 |
| AC 10 · BR 3 | ห้องผสมยาไม่แสดงใบยา Standard | 020 |
| SBH-2869 (ผู้ใช้สั่งเพิ่ม) | Dropdown ประเภทใบยา = Compound | 021 |
| SBH-2869 (ผู้ใช้สั่งเพิ่ม) | Dropdown ประเภทใบยา = Standard | 022 |
| AC 16 · BR 10 | จัด Component ไม่ครบ → ไปใบยารอผสมไม่ได้ | 023 |
| AC 9 · BR 2 | เปลี่ยน Fulfillment Type จาก Pharmacy Workspace ไม่ได้ | 024 |
| BR 2 · Req 4 (Custom Formula) | Compound แบบกำหนดส่วนผสมเองเข้าห้องผสมยาเหมือน Preset | 025 |
| BR 8 · BR 9 (Partial) | ยังเหลือรายการ Compound → Label "มียาผสม" ยังแสดง | 026 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบสลับ Work Area ระหว่างห้องยากลางและห้องผสมยาที่หน้าจัดรายการสั่งยา | มีปุ่มสลับ ห้องยากลาง \| ห้องผสมยา ที่หัวหน้า · กดแล้วสลับ Work Area ได้ทั้งสองทาง · ปุ่มที่เลือกถูกไฮไลต์ |
| 002 | HPY | ตรวจสอบกดเมนูเตรียมยา Compound IV แล้วเปิดหน้าจัดรายการสั่งยา Work Area ห้องผสมยา | ไปหน้า "จัดรายการสั่งยา" โดยเลือก Work Area ห้องผสมยาไว้ · ไม่แสดงหน้าเตรียมยา Compound IV แบบเดิม |
| 003 | HPY | ตรวจสอบแท็บ Workflow ของ Work Area ห้องยากลาง | แท็บเรียง Order รอยืนยัน → ใบยารอจัด → ใบยาจัดแล้ว → ใบจ่าย → จ่ายยาแล้ว · ไม่มีแท็บใบยารอผสม / ใบยาผสมแล้ว |
| 004 | HPY | ตรวจสอบแท็บ Workflow ของ Work Area ห้องผสมยา | แท็บเรียง Order รอยืนยัน → ใบยารอจัด → ใบยารอผสม → ใบยาผสมแล้ว → ใบจ่าย → จ่ายยาแล้ว · ไม่มีแท็บใบยาจัดแล้ว |
| 005 | HPY | ตรวจสอบแท็บ Order รอยืนยันแสดงรายการเท่ากันทั้งสอง Work Area | จำนวนและรายการ Order ตรงกันทั้งห้องยากลางและห้องผสมยา · มีทั้ง Order ยาปกติ / ยาผสม / Mixed |
| 006 | HPY | ตรวจสอบแสดง Label มียาผสมที่ Order ซึ่งมียาผสมอย่างน้อย 1 รายการ | Order ที่มียาผสม (ก. / ค.) แสดง Label "มียาผสม" · Order ยาปกติล้วน (ง.) ไม่แสดง |
| 007 | HPY | ตรวจสอบกรองเฉพาะ Order ที่มียาผสมที่แท็บ Order รอยืนยัน | แสดงเฉพาะ Order ที่มี Label "มียาผสม" · Order ยาปกติล้วนไม่แสดง · เอาออกแล้วกลับมาแสดงทั้งหมด |
| 008 | HPY | ตรวจสอบสร้างใบยาจาก Compound Order แล้วใบยาเข้าห้องผสมยาที่สถานะใบยารอจัด | ใบยาแสดงที่ห้องผสมยา > ใบยารอจัด |
| 009 | HPY | ตรวจสอบ Compound Order ที่มีหลาย Component แสดงเป็นงานเดียว | แสดงเป็น 1 รายการ · Component (ยา + สารน้ำ) อยู่ภายในรายการนั้น · ไม่แยกเป็นงานต่อ Component |
| 010 | HPY | ตรวจสอบส่งใบยาผสมไปใบยารอผสมเมื่อจัด Component ครบ | ส่งได้สำเร็จ · ใบยาย้ายไปแท็บใบยารอผสม · ไม่อยู่ที่ใบยารอจัดแล้ว |
| 011 | HPY | ตรวจสอบกดผสมเสร็จสิ้นแล้วใบยาเปลี่ยนเป็นใบยาผสมแล้ว | บันทึกสำเร็จ · ใบยาย้ายไปแท็บใบยาผสมแล้ว |
| 012 | HPY | ตรวจสอบกดผสมเสร็จสิ้นพร้อมกรอกหมายเหตุ | กรอกหมายเหตุได้ · บันทึกสำเร็จไม่มีข้อความ error · ใบยาย้ายไปแท็บใบยาผสมแล้ว |
| 013 | HPY | ตรวจสอบส่งใบยาผสมแล้วต่อไปใบจ่าย | ส่งสำเร็จ · ใบยาแสดงที่แท็บใบจ่าย · ไม่อยู่ที่ใบยาผสมแล้ว |
| 014 | HPY | ตรวจสอบจ่ายยาผสมจากใบจ่ายแล้วใบยาไปที่จ่ายยาแล้ว | จ่ายยาสำเร็จ · ใบยาแสดงที่แท็บจ่ายยาแล้ว |
| 015 | HPY | ตรวจสอบสร้างใบยาจาก Order ที่มีทั้งยาผสมและยาปกติแล้วแยกเป็น 2 ใบ | ได้ใบยา 2 ใบ · ใบผสมอยู่ห้องผสมยา > ใบยารอจัด (มีแค่ยาผสม) · ใบปกติอยู่ห้องยากลาง > ใบยารอจัด (มีแค่ยาปกติ) |
| 016 | HPY | ตรวจสอบสร้างใบยาเฉพาะรายการยาผสมแล้วรายการยาปกติยังค้างที่ Order รอยืนยัน | Order ยังอยู่ที่ Order รอยืนยัน · แสดงเฉพาะรายการยาปกติที่ยังไม่สร้างใบยา · ไม่แสดงรายการยาผสมแล้ว |
| 017 | HPY | ตรวจสอบ Label มียาผสมหายไปเมื่อสร้างใบยาของรายการยาผสมครบแล้ว | Order เดิมไม่แสดง Label "มียาผสม" · ไม่ขึ้นเมื่อกรองเฉพาะ Order ที่มียาผสม |
| 018 | HPY | ตรวจสอบสร้างใบยาจากรายการยาปกติที่เหลือที่ห้องยากลาง | สร้างใบยาสำเร็จ · ใบยาแสดงที่ห้องยากลาง > ใบยารอจัด · Order ไม่อยู่ที่ Order รอยืนยันแล้ว |
| 019 | HPY | ตรวจสอบห้องยากลางไม่แสดงใบยาผสม | แท็บใบยารอจัดของห้องยากลางไม่มีใบยาผสม · มีเฉพาะใบยาปกติ |
| 020 | HPY | ตรวจสอบห้องผสมยาไม่แสดงใบยาปกติ | แท็บใบยารอจัดของห้องผสมยาไม่มีใบยาปกติ · มีเฉพาะใบยาผสม |
| 021 | HPY | ตรวจสอบเลือกประเภทใบยา Compound ที่แท็บใบจ่าย | แสดงเฉพาะใบยาประเภท Compound · ทุกแถวมีป้าย Compound |
| 022 | HPY | ตรวจสอบเลือกประเภทใบยา Standard ที่แท็บใบจ่าย | แสดงเฉพาะใบยาประเภท Standard · ไม่มีใบยา Compound |
| 023 | UHP | ตรวจสอบส่งใบยาผสมไปใบยารอผสมไม่ได้เมื่อจัด Component ไม่ครบ | ส่งไม่ได้ (ปุ่มกดไม่ได้หรือมีข้อความแจ้ง) · ใบยายังอยู่ที่ใบยารอจัด |
| 024 | UHP | ตรวจสอบไม่มีตัวเลือกเปลี่ยนประเภท Standard / Compound ที่หน้าจัดรายการสั่งยา | ไม่มีช่อง / ปุ่ม / เมนูให้เปลี่ยนประเภทในหน้าสร้างใบยาและหน้าใบยา · ประเภทใบยาคงเดิม |
| 025 | EDG | ตรวจสอบสร้างใบยาจาก Compound Order แบบกำหนดส่วนผสมเองแล้วเข้าห้องผสมยา | Order มี Label "มียาผสม" · ใบยาเข้าห้องผสมยา > ใบยารอจัด เป็น 1 รายการ มี Component อยู่ภายใน |
| 026 | EDG | ตรวจสอบ Label มียาผสมยังแสดงเมื่อ Order ยังเหลือรายการยาผสมที่ยังไม่สร้างใบยา | Order ยังแสดง Label "มียาผสม" · ยังขึ้นเมื่อกรองเฉพาะ Order ที่มียาผสม |

## ก่อนรันต้องรู้

- ทางเข้า: ห้องยา > จัดรายการสั่งยา (`/pharmacy/opd/medication-orders`) · เลือกห้องยาที่หัวแอป · OPD เท่านั้น (ตาม Sub-Issue)
- ข้อมูลตั้งต้นต้องสั่งยาผสมจากหน้า Order ตาม SBH-2245 (Formula แบบ Preset / แบบกำหนดส่วนผสมเอง)
- **SBH Dev ตอนนี้ยังติด**: หน้า Order ค้นยา / เปิดยาผสมไม่ได้ (graphql 400 — เจอ 15 ธ.ค. ตอนทำ SBH-2245) → สร้าง Order ยาผสมไม่ได้จนกว่า Dev จะแก้
- ยาผสมบน SBH Dev: MED0000316 (สูตร FML-000001 / 000002) · 1031095 (ไม่มีสูตร) · Vehicle NSS 500 MED0002333
- **SBH Prod ยังไม่มียาที่ทำ Compound ได้** (สำรวจ 2 ธ.ค.) — ต้องมีคนตั้ง Formula Setup ก่อน
- ชุดผู้ป่วย (สร้างใหม่ทั้งหมด):
  - ก. Order ยาผสมแบบ Preset 1 รายการ (ยา + สารน้ำ) — TC 005–011, 013, 014, 021, 023, 024
  - ข. Mixed Order: ยาผสม 1 + ยาปกติ 1 — TC 024 (ก่อนสร้างใบยา), 015, 019, 020
  - ค. Mixed Order: ยาผสม 1 + ยาปกติ 1 — TC 005–007, 016–018
  - ง. Order ยาปกติล้วน — TC 005–007, 019–022
  - จ. Order ยาผสมแบบกำหนดส่วนผสมเอง — TC 025, 012
  - ฉ. Order ยาผสม 2 รายการ + ยาปกติ 1 — TC 026
- **ลำดับรัน** (TC หลายข้อใช้ใบยาเดียวกันต่อกัน):
  1. 001–004 (ไม่ใช้ข้อมูลผู้ป่วย)
  2. ก. / ค. / ง. รอยืนยัน → 005 → 006 → 007
  3. ก.: 008 → 009 → 023 → 024 (ใช้ Order ข. ที่ยังรอยืนยันด้วย)
  4. ง.: สร้างใบยา (ห้องยากลาง) · ข.: 015 → 019 → 020
  5. ก.: 010 → 011 → 013
  6. ง.: ส่งต่อจนถึงใบจ่าย → 021 → 022 → ก.: 014
  7. ค.: 016 → 017 → 018
  8. จ.: 025 → ติ๊ก Component ครบ ส่งไปใบยารอผสม → 012
  9. ฉ.: 026
- จ่ายยา (TC 014) อาจต้องชำระเงินที่การเงินก่อน — ถามผู้ใช้ก่อนรัน
- คำบนแท็บจริงอาจไม่ตรงกับการ์ด (ดู gap ข้อ 1) — ตรวจตามลำดับขั้นของ Workflow

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

Expected behavior
1. ชื่อแท็บไม่ตรงกัน 3 แหล่ง: การ์ด "ใบจ่าย / จ่ายยาแล้ว" · ภาพ To-be "ใบรอจ่าย / จ่ายยาแล้ว" · Dev (SBH-2869) "ใบยารอจ่าย / ใบยาจ่ายแล้ว"
2. ภาพ To-be มีแท็บ "ยกเลิกใบยา · ยาไปรษณีย์ · Order เติมยา" — การ์ดไม่ได้บอกว่าต้องแยกตาม Work Area หรือใช้ร่วมกัน
2.1 แท็บใบจ่าย / จ่ายยาแล้ว — การ์ดบอกแค่ "ใช้ร่วมกันได้" แต่ AC 10 บอกว่า Work Area แสดงเฉพาะรายการที่ Route มา · Dev (SBH-2869) ทำเป็นแท็บรวมแสดงทั้ง 2 ประเภท + Dropdown ประเภทใบยา (TC 021 / 022 อิงตาม Dev)
3. หมายเหตุตอนผสมเสร็จ (SBH-2869) — การ์ดไม่ได้บอกว่าแสดงที่ไหนหลังบันทึก
4. Compound Order แบบเก่า (ก่อน SBH-2458) — Dev นับเป็น Standard พร้อมคำเตือน · การ์ดไม่กล่าวถึง
5. Dropdown ประเภทใบยา — ค่าเริ่มต้น (ทั้งหมด?) การ์ดไม่ระบุ · มีปุ่มเลือกเร็ว [เฉพาะ Compound] [เฉพาะ Standard] [ทั้งหมด] ในหน้าสร้างใบยาด้วย (ผู้ใช้ไม่ได้เลือกให้ทำ TC)

Error handling
6. ยกเลิก / ย้อนสถานะจากใบยารอผสม / ใบยาผสมแล้ว — การ์ดบอกแค่ "ใช้ Behavior เดิม" ไม่บอกว่าย้อนไปแท็บไหน

Permission / role
7. การ์ดบอกว่าไม่ Block เภสัชห้องยากลางสร้างใบยา Compound — ไม่มี role แยกห้องผสมยา จึงไม่ทำ TC สิทธิ์

Edge cases
8. IPD — Dev ทำเฉพาะ OPD · การ์ดไม่ระบุ
9. การตัด Stock / ฉลากสติ๊กเกอร์ — การ์ดบอกว่า "เหมือนเดิม" ไม่ได้ทำ TC

---

# EXE — SBH-2247

## EXE - CT - V2.10.0  (parent: SBH-2247)

Status: Ready for Testing · Labels: 🍄 Improvement, For OPD Biz Sim - SBH, SBH - UAT D4 Pharmacy, VERSION 2.10.0 + QA Module : Pharmacy + QA Sub-module / Feature : Prescription + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: Pharmacy — จัดรายการสั่งยา (Work Area ห้องยากลาง / ห้องผสมยา)
- Requirement ที่อ้างอิง: SBH-2247 — [Pharmacy] Compound medicine Improvement: Work space ห้องผสมยา
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- Work Area Switch ห้องยากลาง | ห้องผสมยา และแท็บ Workflow ของแต่ละ Work Area
- Order รอยืนยันใช้ร่วมกัน · Label และ Filter "มียาผสม"
- Route ใบยาตาม Fulfillment Type · Compound = 1 Work Item
- สถานะยาผสม ใบยารอจัด → ใบยารอผสม → ใบยาผสมแล้ว → ใบจ่าย → จ่ายยาแล้ว
- แยกใบยาจาก Mixed Order · ยาปกติที่เหลือค้างที่ Order รอยืนยัน
- เมนูเตรียมยา Compound IV · Dropdown ประเภทใบยา · หมายเหตุตอนผสมเสร็จ

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

# Scenario และ Test Case

## TS-SBH-2247-HPY - จัดการยาผสมผ่าน Work Area ห้องผสมยาตั้งแต่ Order รอยืนยันถึงจ่ายยาแล้ว

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2247-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Pharmacy — จัดรายการสั่งยา
- Requirement ที่อ้างอิง: SBH-2247 — [Pharmacy] Compound medicine Improvement: Work space ห้องผสมยา

วัตถุประสงค์
- ยืนยันว่าเภสัชเลือก Work Area แล้วเห็นเฉพาะงานของพื้นที่นั้น และยาผสมเดินสถานะครบจนจ่ายยาได้

ขอบเขต Requirement
- AC 1–8 · AC 10–15 · AC 17 · BR 1 · BR 3–5 · BR 7–9
- Sub-Issue SBH-2869 / SBH-2870 (เมนูเดิม · Dropdown ประเภทใบยา · หมายเหตุผสมเสร็จ)

ความเสี่ยง
- ใบยาผสมไปโผล่ห้องยากลาง หรือหายจากทั้งสองห้อง ทำให้ยาไม่ถูกผสม / จ่ายช้า
- Mixed Order แยกใบยาผิด ยาปกติถูกจ่ายรวมกับยาผสม หรือค้างไม่มีคนทำ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2247-001 - ตรวจสอบสลับ Work Area ระหว่างห้องยากลางและห้องผสมยาที่หน้าจัดรายการสั่งยา

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ด้วย user ห้องยา > ห้องยา > จัดรายการสั่งยา
2. ดูปุ่มสลับ Work Area ที่หัวหน้า
3. กด "ห้องผสมยา"
4. กด "ห้องยากลาง"

## Expected Result
มีปุ่มสลับ ห้องยากลาง | ห้องผสมยา ที่หัวหน้า "จัดรายการสั่งยา" · กดแล้วสลับ Work Area ได้ทั้งสองทาง · ปุ่มของ Work Area ที่เลือกถูกไฮไลต์

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · Req 1
```

### TC-SBH-2247-002 - ตรวจสอบกดเมนูเตรียมยา Compound IV แล้วเปิดหน้าจัดรายการสั่งยา Work Area ห้องผสมยา

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user ห้องยา
2. กดเมนูด้านซ้าย "เตรียมยา Compound IV"

## Expected Result
ไปที่หน้า "จัดรายการสั่งยา" โดยเลือก Work Area ห้องผสมยาไว้ · ไม่แสดงหน้าเตรียมยา Compound IV แบบเดิม

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Sub-Issue SBH-2870 (ผู้ใช้สั่งเพิ่ม)
```

### TC-SBH-2247-003 - ตรวจสอบแท็บ Workflow ของ Work Area ห้องยากลาง

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. ห้องยา > จัดรายการสั่งยา
2. เลือก Work Area "ห้องยากลาง"
3. ดูแท็บสถานะทั้งหมด

## Expected Result
แท็บเรียง Order รอยืนยัน → ใบยารอจัด → ใบยาจัดแล้ว → ใบจ่าย → จ่ายยาแล้ว · ไม่มีแท็บใบยารอผสม / ใบยาผสมแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · Req 2
```

### TC-SBH-2247-004 - ตรวจสอบแท็บ Workflow ของ Work Area ห้องผสมยา

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-004
Case Type: Happy
Test Type: UIUX

## Test Step
1. ห้องยา > จัดรายการสั่งยา
2. เลือก Work Area "ห้องผสมยา"
3. ดูแท็บสถานะทั้งหมด

## Expected Result
แท็บเรียง Order รอยืนยัน → ใบยารอจัด → ใบยารอผสม → ใบยาผสมแล้ว → ใบจ่าย → จ่ายยาแล้ว · ไม่มีแท็บใบยาจัดแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · Req 2
```

### TC-SBH-2247-005 - ตรวจสอบแท็บ Order รอยืนยันแสดงรายการเท่ากันทั้งสอง Work Area

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: มี Order รอยืนยันของผู้ป่วย ก. (ยาผสม) · ค. (Mixed) · ง. (ยาปกติล้วน)
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องยากลาง" > แท็บ Order รอยืนยัน · จดจำนวนและรายการ Order
3. สลับเป็น Work Area "ห้องผสมยา" > แท็บ Order รอยืนยัน · เทียบกับข้อ 2

## Expected Result
จำนวนและรายการ Order ตรงกันทั้งสอง Work Area · มีทั้ง Order ของผู้ป่วย ก. / ค. / ง. (ไม่กรองตามประเภทยา)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 11 · BR 7
```

### TC-SBH-2247-006 - ตรวจสอบแสดง Label มียาผสมที่ Order ซึ่งมียาผสมอย่างน้อย 1 รายการ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-006
Case Type: Happy
Test Type: UIUX

## Test Step
1. Precondition: มี Order รอยืนยันของผู้ป่วย ก. (ยาผสม) · ค. (Mixed) · ง. (ยาปกติล้วน)
2. ห้องยา > จัดรายการสั่งยา > แท็บ Order รอยืนยัน
3. ดูแถว Order ของผู้ป่วย ก. / ค. / ง.

## Expected Result
แถว Order ของผู้ป่วย ก. และ ค. แสดง Label "มียาผสม" · แถวของผู้ป่วย ง. ไม่แสดง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 12 · BR 8
```

### TC-SBH-2247-007 - ตรวจสอบกรองเฉพาะ Order ที่มียาผสมที่แท็บ Order รอยืนยัน

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: มี Order รอยืนยันของผู้ป่วย ก. (ยาผสม) · ค. (Mixed) · ง. (ยาปกติล้วน)
2. ห้องยา > จัดรายการสั่งยา > แท็บ Order รอยืนยัน
3. ติ๊ก Filter "เฉพาะ Order ที่มียาผสม"
4. เอาติ๊กออก

## Expected Result
ข้อ 3: แสดงเฉพาะ Order ที่มี Label "มียาผสม" (ผู้ป่วย ก. / ค.) · ไม่แสดงผู้ป่วย ง.
ข้อ 4: กลับมาแสดง Order ทั้งหมด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 13
```

### TC-SBH-2247-008 - ตรวจสอบสร้างใบยาจาก Compound Order แล้วใบยาเข้าห้องผสมยาที่สถานะใบยารอจัด

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ก. มี Order ยาผสมแบบ Preset 1 รายการ (ยา + สารน้ำ) รอยืนยัน
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บ Order รอยืนยัน > เลือกผู้ป่วย ก.
3. สร้างใบยา (Verify) รายการยาผสม
4. ไปแท็บ "ใบยารอจัด" ของห้องผสมยา

## Expected Result
ใบยาของผู้ป่วย ก. แสดงที่ห้องผสมยา > ใบยารอจัด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · BR 1
```

### TC-SBH-2247-009 - ตรวจสอบ Compound Order ที่มีหลาย Component แสดงเป็นงานเดียว

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาผสมของผู้ป่วย ก. อยู่ที่ห้องผสมยา > ใบยารอจัด (จาก TC 008)
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บใบยารอจัด
3. ดูรายการของผู้ป่วย ก. และเปิดดูรายละเอียดใบยา

## Expected Result
ยาผสมแสดงเป็น 1 รายการ · Component (ยา + สารน้ำ) แสดงอยู่ภายในรายการนั้น · ไม่แยกเป็นงานต่อ Component

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8 · Req 4
```

### TC-SBH-2247-010 - ตรวจสอบส่งใบยาผสมไปใบยารอผสมเมื่อจัด Component ครบ

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาผสมของผู้ป่วย ก. อยู่ที่ห้องผสมยา > ใบยารอจัด
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บใบยารอจัด > เปิดใบยาผู้ป่วย ก.
3. ติ๊กจัด Component ครบทุกตัว
4. กด "ส่งไปใบยารอผสม"

## Expected Result
ส่งสำเร็จ · ใบยาย้ายไปแท็บใบยารอผสม · ไม่อยู่ที่แท็บใบยารอจัดแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 · BR 4 · BR 10
```

### TC-SBH-2247-011 - ตรวจสอบกดผสมเสร็จสิ้นแล้วใบยาเปลี่ยนเป็นใบยาผสมแล้ว

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาผสมของผู้ป่วย ก. อยู่ที่ห้องผสมยา > ใบยารอผสม (จาก TC 010)
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บใบยารอผสม > เปิดใบยาผู้ป่วย ก.
3. กด "ผสมเสร็จสิ้น" โดยไม่กรอกหมายเหตุ

## Expected Result
บันทึกสำเร็จ · ใบยาย้ายไปแท็บใบยาผสมแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 · BR 4
```

### TC-SBH-2247-012 - ตรวจสอบกดผสมเสร็จสิ้นพร้อมกรอกหมายเหตุ

Status: Not Run · Priority: Low · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาผสมของผู้ป่วย จ. (จาก TC 025) ติ๊ก Component ครบแล้วส่งไปห้องผสมยา > ใบยารอผสม
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บใบยารอผสม > เปิดใบยา
3. กด "ผสมเสร็จสิ้น" แล้วกรอกหมายเหตุ "QA ทดสอบหมายเหตุผสมยา"
4. ยืนยัน

## Expected Result
กรอกหมายเหตุได้ · บันทึกสำเร็จไม่มีข้อความ error · ใบยาย้ายไปแท็บใบยาผสมแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Sub-Issue SBH-2869 (ผู้ใช้สั่งเพิ่ม) · หมายเหตุแสดงที่ไหนหลังบันทึก การ์ดไม่ระบุ (gap ข้อ 3)
```

### TC-SBH-2247-013 - ตรวจสอบส่งใบยาผสมแล้วต่อไปใบจ่าย

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-013
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาผสมของผู้ป่วย ก. อยู่ที่ห้องผสมยา > ใบยาผสมแล้ว (จาก TC 011)
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บใบยาผสมแล้ว > เปิดใบยาผู้ป่วย ก.
3. กดส่งต่อไปใบจ่าย

## Expected Result
ส่งสำเร็จ · ใบยาแสดงที่แท็บใบจ่าย · ไม่อยู่ที่แท็บใบยาผสมแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 · BR 5
```

### TC-SBH-2247-014 - ตรวจสอบจ่ายยาผสมจากใบจ่ายแล้วใบยาไปที่จ่ายยาแล้ว

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-014
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาผสมของผู้ป่วย ก. อยู่ที่แท็บใบจ่าย (จาก TC 013 · รันหลัง TC 021 / 022) · ชำระเงินแล้ว (ถ้าระบบบังคับ)
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บใบจ่าย > เปิดใบยาผู้ป่วย ก.
3. กดจ่ายยา

## Expected Result
จ่ายยาสำเร็จ · ใบยาแสดงที่แท็บจ่ายยาแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 · BR 5
```

### TC-SBH-2247-015 - ตรวจสอบสร้างใบยาจาก Order ที่มีทั้งยาผสมและยาปกติแล้วแยกเป็น 2 ใบ

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-015
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ข. มี Mixed Order (ยาผสม 1 + ยาปกติ 1) รอยืนยัน
2. ห้องยา > จัดรายการสั่งยา > แท็บ Order รอยืนยัน > เลือกผู้ป่วย ข.
3. เลือกทุกรายการแล้วสร้างใบยา
4. ดูแท็บใบยารอจัดของห้องผสมยา และของห้องยากลาง

## Expected Result
ได้ใบยา 2 ใบ · ใบยาผสมอยู่ที่ห้องผสมยา > ใบยารอจัด มีเฉพาะยาผสม · ใบยาปกติอยู่ที่ห้องยากลาง > ใบยารอจัด มีเฉพาะยาปกติ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 14 · BR 9
```

### TC-SBH-2247-016 - ตรวจสอบสร้างใบยาเฉพาะรายการยาผสมแล้วรายการยาปกติยังค้างที่ Order รอยืนยัน

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-016
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ค. มี Mixed Order (ยาผสม 1 + ยาปกติ 1) รอยืนยัน
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บ Order รอยืนยัน > เลือกผู้ป่วย ค.
3. เลือกเฉพาะรายการยาผสมแล้วสร้างใบยา
4. กลับมาที่แท็บ Order รอยืนยัน > เปิด Order ผู้ป่วย ค.

## Expected Result
Order ผู้ป่วย ค. ยังอยู่ที่ Order รอยืนยัน · แสดงเฉพาะรายการยาปกติที่ยังไม่สร้างใบยา · ไม่แสดงรายการยาผสมแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 15 · AC 17 · Req 6
```

### TC-SBH-2247-017 - ตรวจสอบ Label มียาผสมหายไปเมื่อสร้างใบยาของรายการยาผสมครบแล้ว

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-017
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ค. สร้างใบยาเฉพาะรายการยาผสมแล้ว เหลือยาปกติที่ Order รอยืนยัน (จาก TC 016)
2. ห้องยา > จัดรายการสั่งยา > แท็บ Order รอยืนยัน
3. ดูแถว Order ของผู้ป่วย ค.
4. ติ๊ก Filter "เฉพาะ Order ที่มียาผสม"

## Expected Result
แถว Order ผู้ป่วย ค. ไม่แสดง Label "มียาผสม" · ไม่ขึ้นในผลเมื่อกรองเฉพาะ Order ที่มียาผสม

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 17 · BR 9
```

### TC-SBH-2247-018 - ตรวจสอบสร้างใบยาจากรายการยาปกติที่เหลือที่ห้องยากลาง

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-018
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ค. เหลือรายการยาปกติที่ Order รอยืนยัน (จาก TC 016)
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องยากลาง" > แท็บ Order รอยืนยัน > เลือกผู้ป่วย ค.
3. สร้างใบยารายการยาปกติที่เหลือ
4. ดูแท็บใบยารอจัดของห้องยากลาง และแท็บ Order รอยืนยัน

## Expected Result
สร้างใบยาสำเร็จ · ใบยาแสดงที่ห้องยากลาง > ใบยารอจัด · Order ผู้ป่วย ค. ไม่อยู่ที่ Order รอยืนยันแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 15 · Req 6
```

### TC-SBH-2247-019 - ตรวจสอบห้องยากลางไม่แสดงใบยาผสม

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-019
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาของผู้ป่วย ข. (จาก TC 015) และใบยาปกติของผู้ป่วย ง. อยู่ที่สถานะใบยารอจัด
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องยากลาง" > แท็บใบยารอจัด
3. ค้นหา HN ผู้ป่วย ข. และ ง.

## Expected Result
แสดงใบยาปกติ (ผู้ป่วย ง. และใบปกติของผู้ป่วย ข.) · ไม่แสดงใบยาผสมของผู้ป่วย ข.

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 10 · BR 3
```

### TC-SBH-2247-020 - ตรวจสอบห้องผสมยาไม่แสดงใบยาปกติ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-020
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ใบยาของผู้ป่วย ข. (จาก TC 015) และใบยาปกติของผู้ป่วย ง. อยู่ที่สถานะใบยารอจัด
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บใบยารอจัด
3. ค้นหา HN ผู้ป่วย ข. และ ง.

## Expected Result
แสดงเฉพาะใบยาผสมของผู้ป่วย ข. · ไม่แสดงใบยาปกติของผู้ป่วย ข. และ ง.

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 10 · BR 3
```

### TC-SBH-2247-021 - ตรวจสอบเลือกประเภทใบยา Compound ที่แท็บใบจ่าย

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-021
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: แท็บใบจ่ายมีใบยาผสมของผู้ป่วย ก. (จาก TC 013 ยังไม่จ่าย) และใบยาปกติของผู้ป่วย ง. (ส่งต่อจนถึงใบจ่ายแล้ว)
2. ห้องยา > จัดรายการสั่งยา > แท็บใบจ่าย
3. Dropdown "ประเภทใบยา" เลือก Compound

## Expected Result
แสดงเฉพาะใบยาประเภท Compound · ทุกแถวมีป้าย Compound

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Sub-Issue SBH-2869 (ผู้ใช้สั่งเพิ่ม)
```

### TC-SBH-2247-022 - ตรวจสอบเลือกประเภทใบยา Standard ที่แท็บใบจ่าย

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-022
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: แท็บใบจ่ายมีใบยาผสมของผู้ป่วย ก. (ยังไม่จ่าย) และใบยาปกติของผู้ป่วย ง.
2. ห้องยา > จัดรายการสั่งยา > แท็บใบจ่าย
3. Dropdown "ประเภทใบยา" เลือก Standard

## Expected Result
แสดงเฉพาะใบยาประเภท Standard · ไม่มีใบยา Compound

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Sub-Issue SBH-2869 (ผู้ใช้สั่งเพิ่ม)
```

## TS-SBH-2247-UHP - ระบบกันการเปลี่ยนสถานะและประเภทใบยาผสมที่ไม่ถูกต้อง

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2247-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Pharmacy — จัดรายการสั่งยา
- Requirement ที่อ้างอิง: SBH-2247 — [Pharmacy] Compound medicine Improvement: Work space ห้องผสมยา

วัตถุประสงค์
- ยืนยันว่าใบยาผสมไปขั้นผสมไม่ได้ถ้าจัดของไม่ครบ และผู้ใช้เปลี่ยนประเภท Standard / Compound เองไม่ได้

ขอบเขต Requirement
- AC 9 · AC 16 · BR 2 · BR 10

ความเสี่ยง
- ส่งไปผสมทั้งที่ Component ไม่ครบ ยาผสมผิดสูตร
- ผู้ใช้เปลี่ยนประเภทเอง ใบยาไปผิดห้อง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2247-023 - ตรวจสอบส่งใบยาผสมไปใบยารอผสมไม่ได้เมื่อจัด Component ไม่ครบ

Status: Not Run · Priority: Urgent · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-023
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ใบยาผสมของผู้ป่วย ก. อยู่ที่ห้องผสมยา > ใบยารอจัด (ทำก่อน TC 010)
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บใบยารอจัด > เปิดใบยาผู้ป่วย ก.
3. ติ๊กจัด Component เพียง 1 ตัว (ไม่ครบ)
4. กด "ส่งไปใบยารอผสม"

## Expected Result
ส่งไม่ได้ (ปุ่มกดไม่ได้ หรือมีข้อความแจ้งให้จัดให้ครบ) · ใบยายังอยู่ที่แท็บใบยารอจัด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 16 · BR 10 · เงื่อนไขเดียวกับ Standard ใบยารอจัด → ใบยาจัดแล้ว
```

### TC-SBH-2247-024 - ตรวจสอบไม่มีตัวเลือกเปลี่ยนประเภท Standard / Compound ที่หน้าจัดรายการสั่งยา

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-024
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ข. มี Mixed Order รอยืนยัน (ยังไม่สร้างใบยา) · ใบยาผสมของผู้ป่วย ก. อยู่ที่ห้องผสมยา > ใบยารอจัด (หลัง TC 023)
2. ห้องยา > จัดรายการสั่งยา > แท็บ Order รอยืนยัน > เลือกผู้ป่วย ข. > ดูรายการยาในหน้าสร้างใบยา
3. ไปห้องผสมยา > ใบยารอจัด > เปิดใบยาผสมของผู้ป่วย ก. > ดูเมนู / ปุ่มทั้งหมด

## Expected Result
ไม่มีช่อง / ปุ่ม / เมนูให้เปลี่ยนประเภท Standard ↔ Compound ทั้งในหน้าสร้างใบยาและหน้าใบยา · ประเภทใบยาคงเดิม

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 9 · BR 2
```

## TS-SBH-2247-EDG - ยาผสมแบบกำหนดส่วนผสมเองและ Order ที่สร้างใบยาไปบางส่วน

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2247-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Pharmacy — จัดรายการสั่งยา
- Requirement ที่อ้างอิง: SBH-2247 — [Pharmacy] Compound medicine Improvement: Work space ห้องผสมยา

วัตถุประสงค์
- ยืนยันว่ายาผสมแบบไม่มี Formula ถูกจัดเป็น Compound เหมือนแบบ Preset และ Label "มียาผสม" คำนวณจากรายการที่เหลือจริง

ขอบเขต Requirement
- BR 2 · BR 8 · BR 9 · Req 4 (Custom Formula ตาม SBH-2245)

ความเสี่ยง
- ยาผสมแบบกำหนดเองถูกนับเป็นยาปกติ ไปห้องยากลางโดยไม่ได้ผสม
- Label หายก่อนเวลา เภสัชห้องผสมยาพลาดงานที่ยังค้าง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2247-025 - ตรวจสอบสร้างใบยาจาก Compound Order แบบกำหนดส่วนผสมเองแล้วเข้าห้องผสมยา

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-025
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย จ. มี Order ยาผสมแบบกำหนดส่วนผสมเอง (ไม่มี Formula) รอยืนยัน
2. ห้องยา > จัดรายการสั่งยา > แท็บ Order รอยืนยัน > ดูแถวผู้ป่วย จ.
3. เลือกผู้ป่วย จ. > สร้างใบยารายการยาผสม
4. ไป Work Area "ห้องผสมยา" > แท็บใบยารอจัด

## Expected Result
Order ผู้ป่วย จ. มี Label "มียาผสม" · ใบยาแสดงที่ห้องผสมยา > ใบยารอจัด เป็น 1 รายการ มี Component อยู่ภายใน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 2 · Req 4 · AC 4
```

### TC-SBH-2247-026 - ตรวจสอบ Label มียาผสมยังแสดงเมื่อ Order ยังเหลือรายการยาผสมที่ยังไม่สร้างใบยา

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2247-026
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย ฉ. มี Order ยาผสม 2 รายการ + ยาปกติ 1 รายการ รอยืนยัน
2. ห้องยา > จัดรายการสั่งยา > Work Area "ห้องผสมยา" > แท็บ Order รอยืนยัน > เลือกผู้ป่วย ฉ.
3. สร้างใบยาเฉพาะยาผสมรายการที่ 1
4. กลับมาที่แท็บ Order รอยืนยัน > ดูแถวผู้ป่วย ฉ. · ติ๊ก Filter "เฉพาะ Order ที่มียาผสม"

## Expected Result
แถว Order ผู้ป่วย ฉ. ยังแสดง Label "มียาผสม" · ยังขึ้นในผลเมื่อกรองเฉพาะ Order ที่มียาผสม

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 8 · BR 9 (Partial)
```
