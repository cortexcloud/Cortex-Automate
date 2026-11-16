# Draft Test Structure — SBH-3966

> สถานะ: **สร้างใน Linear แล้ว 11 พ.ย. 2026** — ผู้ใช้พิมพ์ "สร้างได้" · EXE `SBH-4016` · HPY `SBH-4017` (TC 001–015) · EDG `SBH-4018` (TC 016) · connector เป็นบัญชี Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · assignee Suchat ทุกใบ
> - เลข TC → SBH: 001=4019 · 002=4020 · 003=4021 · 004=4022 · 005=4023 · 006=4024 · 007=4025 · 008=4026 · 009=4027 · 010=4028 · 011=4029 · 012=4030 · 013=4031 · 014=4032 · 015=4033 · 016=4034
> - ใส่ label `VERSION 2.10.0` ทุกใบ (การ์ดแม่ไม่มี label · version มาจากชื่อ PR)
> - ชุดนี้ = EXE 1 + Scenario 2 (HPY / EDG) + TC 16 = 19 ใบ
> - ผู้ใช้ยืนยัน (11 พ.ย.): ค่าตั้งต้นตามที่เสนอ · จอแคบ = 1024px · ตัด TC ค่าว่าง (AC 5) ทั้ง 2 ข้อ
> - การ์ดไม่มี Sub-Issue / คอมเมนต์ / Relation / Label · คำอธิบายพูดถึง "ภาพที่สอง" แต่ไม่มีรูปแนบในการ์ด
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ค่าที่ใช้ (ผู้ใช้ยืนยันแล้ว): Run Type CT · Version 2.10.0 (จากชื่อ PR `[V2.10.0]` cortex-ui #2780 / #2785 — การ์ดไม่มี label VERSION) · Env Dev-X / SBH Prod · QA Module : ER · QA Sub-module / Feature : Triage Form
> - หน้าจอก่อนแก้ (บันทึกของโปรเจกต์ `screens/er.md` · SBH Prod 7 พ.ย. 2026): ประวัติการคัดกรอง > `ดู` → ฟอร์มสลับเป็นโหมดอ่าน + ปุ่ม `กลับไปการคัดกรองปัจจุบัน` · `โซน : <ชื่อโซน>` อยู่ใต้หัวรายการ · ระดับแสดงเป็น "ระดับความเร่งด่วน › Triage level › Level <Resuscitation|Emergency|Urgency|…>"
> - ชื่อโซน Dev-X: Resuscitation / Urgency / Isolation 1 / Isolation 2 / Observation (SBH Prod ชุดเดียวกันตั้งแต่ 5 พ.ย. 2026)

Requirement: SBH-3966 — ปรับประวัติคัดกรอง ER: แสดง ESI และ Zone ใน section ระดับความเร่งด่วน
URL: https://linear.app/cortexcloud/issue/SBH-3966
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: No priority · State: Ready for Testing
Labels: ไม่มี · Assignee: Suchat Chancherngsilapakul · สร้างโดย jetsadaporn (Dew)
Scope / Version = 2.10.0

AC ในการ์ด
1. ไม่มีหัวข้อ Triage level ซ้ำใน section ระดับความเร่งด่วน
2. แสดง ESI ถูกต้องครบทุกระดับ 1–5 ตาม source ของประวัตินั้น
3. Zone อยู่ใต้ ESI ใน section เดียวกัน และไม่มี Zone บนแถวเวลา
4. การเปิดประวัติต่างรายการแสดง ESI/Zone ของแต่ละรายการ ไม่ใช้ค่าปัจจุบัน
5. เมื่อไม่มีค่า แสดง "-" โดยไม่อนุมาน ESI จาก Zone
6. หน้าจอแคบยังอ่าน ESI และ Zone ได้ครบ
7. หน้ากรอก/แก้ไข triage และข้อมูลบันทึกเดิมไม่เปลี่ยนพฤติกรรม

ข้อจาก "การปรับที่ต้องการ" ที่ไม่อยู่ใน AC แต่การ์ดสั่งชัด: ข้อ 5 คงประเภทการคัดกรอง เวลาประเมิน และเวลาบันทึกไว้

## AC → TC

| AC | เรื่อง | TC |
|---|---|---|
| 1 | ไม่มีหัวข้อ Triage level ซ้ำ | 001 |
| 2 | ESI 1 / 2 / 3 / 4 / 5 | 002 · 003 · 004 · 005 · 006 |
| 3 | Zone อยู่ใต้ ESI ใน section เดียวกัน | 007 |
| 3 | ไม่มี Zone บนแถวเวลา | 008 |
| การปรับข้อ 5 | แถวเวลายังมีประเภท / เวลาประเมิน / เวลาบันทึก | 009 |
| 4 | ดูประวัติครั้งก่อน ไม่ใช้ค่าปัจจุบัน | 010 |
| 4 | สลับไปดูอีกรายการ แสดงค่าของรายการนั้น | 011 |
| 4 (Validation) | กลับไปการคัดกรองปัจจุบัน | 012 |
| 7 | คัดกรองซ้ำ บันทึกได้ตามเดิม | 013 |
| 7 | แก้ไขการประเมิน ทำได้ตามเดิม | 014 |
| 7 | ประวัติที่บันทึกก่อนปรับ ค่าไม่เปลี่ยน | 015 |
| 5 | ไม่มีค่าแสดง "-" ไม่อนุมาน ESI จาก Zone | — (ผู้ใช้สั่งตัด · ดู Requirement gap) |
| 6 | หน้าจอแคบอ่าน ESI / Zone ได้ครบ | 016 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบ section ระดับความเร่งด่วนในประวัติการคัดกรองไม่มีหัวข้อ Triage level ซ้ำ | มีหัวข้อ "ระดับความเร่งด่วน" 1 หัว · ไม่มีหัวข้อ "Triage level" ใน section |
| 002 | HPY | แสดง ESI 1 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 1 | แสดง "ESI 1" · ไม่แสดง "Level Resuscitation" |
| 003 | HPY | แสดง ESI 2 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 2 | แสดง "ESI 2" · ไม่แสดง "Level Emergency" |
| 004 | HPY | แสดง ESI 3 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 3 | แสดง "ESI 3" · ไม่แสดง "Level Urgency" |
| 005 | HPY | แสดง ESI 4 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 4 | แสดง "ESI 4" · ไม่แสดงคำว่า "Level" นำหน้าชื่อระดับ |
| 006 | HPY | แสดง ESI 5 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 5 | แสดง "ESI 5" · ไม่แสดงคำว่า "Level" นำหน้าชื่อระดับ |
| 007 | HPY | แสดง Zone ใต้ ESI ใน section ระดับความเร่งด่วนของประวัติการคัดกรอง | "Zone: Resuscitation" อยู่บรรทัดถัดจาก "ESI 1" ภายใน section ระดับความเร่งด่วน |
| 008 | HPY | ตรวจสอบแถวเวลาประเมินของประวัติการคัดกรองไม่แสดง Zone | แถวเวลาด้านบนไม่มี "โซน : …" / "Zone" |
| 009 | HPY | แสดงประเภทการคัดกรอง เวลาประเมิน และเวลาบันทึกบนแถวเวลาของประวัติการคัดกรอง | แถวเวลายังแสดงประเภทการคัดกรอง · เวลาประเมิน · เวลาบันทึก ตรงกับที่บันทึกไว้ |
| 010 | HPY | แสดง ESI และ Zone ของการคัดกรองครั้งแรกเมื่อดูประวัติหลังคัดกรองซ้ำ | แสดง "ESI 3" · "Zone: Urgency" (ค่าครั้งแรก) · ไม่แสดง ESI 2 / Resuscitation ของครั้งปัจจุบัน |
| 011 | HPY | แสดง ESI และ Zone ของรายการที่เลือกเมื่อสลับไปดูประวัติอีกรายการ | แสดง "ESI 2" · "Zone: Resuscitation" (ค่าของรายการที่ 2) · ไม่ค้างค่า ESI 3 / Urgency ของรายการก่อน |
| 012 | HPY | แสดงฟอร์มการคัดกรองปัจจุบันเมื่อกดกลับไปการคัดกรองปัจจุบันจากประวัติ | ฟอร์มออกจากโหมดอ่าน · ระดับความเร่งด่วนเป็น ESI 2 · โซนเป็น Resuscitation (ค่าปัจจุบัน) |
| 013 | HPY | บันทึกคัดกรองซ้ำด้วยระดับความเร่งด่วนและโซนใหม่ได้ตามเดิม | ขึ้นแจ้งบันทึกสำเร็จ · ประวัติการคัดกรองเพิ่ม 1 รายการ · Clinical Summary แสดง ESI / โซนใหม่ |
| 014 | HPY | บันทึกแก้ไขเวลาที่ประเมินของประวัติการคัดกรองได้ตามเดิม | ขึ้น "อัปเดตการประเมินแล้ว" · แถวเวลาแสดงเวลาประเมินใหม่ · ESI / Zone ของรายการไม่เปลี่ยน |
| 015 | HPY | แสดง ESI และ Zone ตรงกับค่าที่บันทึกไว้ในประวัติการคัดกรองที่บันทึกก่อนปรับหน้าจอ | ESI / Zone ตรงกับที่บันทึกไว้เดิม · เปิดดูได้ไม่มี error |
| 016 | EDG | ตรวจสอบ ESI และ Zone ในประวัติการคัดกรองอ่านได้ครบบนหน้าจอแคบ | "ESI n" และ "Zone: <ชื่อโซน>" แสดงครบ ไม่ถูกตัด / ทับ / ซ่อน · ไม่ต้องเลื่อนแนวนอน |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- การ์ดอ้าง "ภาพที่สอง" แต่ไม่มีรูปแนบ → ตำแหน่ง / หน้าตา Zone บนแถว metadata เดิม อิงจากบันทึกหน้าจอของโปรเจกต์ (`โซน : <ชื่อ>` ใต้หัวรายการ)
- รูปแบบข้อความ Zone: การ์ดยกตัวอย่าง "Zone: Resuscitation" — TC ยึดตามตัวอย่างนี้
- ESI แสดงเลขอย่างเดียว ("ESI 1") หรือมีชื่อ / ช่วงเวลาต่อท้าย (เช่น "ESI 3 (ภายใน 60 นาที)" แบบบัตรคิว) — การ์ดไม่ระบุ · TC ตรวจว่ามี "ESI n" ถูกเลข
- ไม่ระบุว่าใช้กับประวัติทุกประเภท (คัดกรองครั้งแรก / การประเมินซ้ำ / Mass Casualty) หรือไม่ — TC ใช้คัดกรองครั้งแรก + คัดกรองซ้ำ

**edge cases**
- AC 5 "เมื่อไม่มีค่า แสดง "-" โดยไม่อนุมาน ESI จาก Zone" — **ไม่มี TC** (ผู้ใช้สั่งตัด) เพราะฟอร์มคัดกรองบังคับทั้งระดับความเร่งด่วนและโซน ("กรุณาระบุ …") สร้างประวัติที่ไม่มีค่าจากหน้าจอไม่ได้
- AC 6 "หน้าจอแคบ" ไม่ระบุความกว้าง — ผู้ใช้กำหนด 1024px (TC 016)

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user พยาบาล ER** ทุก TC
- **ผู้ป่วย ER 1–5** คัดกรองครั้งเดียว Visit Active — ระดับ / โซนตามตาราง (ESI 5 บันทึกแล้วมีหน้าต่างถามส่งต่อคลินิก ตอบ `ภายหลัง`)

  | ผู้ป่วย | ระดับความเร่งด่วน | โซน | ใช้ใน TC |
  |---|---|---|---|
  | ER 1 | 1 | Resuscitation | 001 · 002 · 007 · 008 · 009 · 016 |
  | ER 2 | 2 | Urgency | 003 |
  | ER 3 | 3 | Urgency | 004 |
  | ER 4 | 4 | Observation | 005 |
  | ER 5 | 5 | Observation | 006 |

- **ผู้ป่วย ER 6** คัดกรองครั้งแรก ESI 3 / Urgency → คัดกรองซ้ำ ESI 2 / Resuscitation (ประวัติ 2 รายการ) — 010 · 011 · 012 · 014
- **ผู้ป่วย ER 7** คัดกรองแล้ว 1 ครั้ง (ESI 4 / Observation) — 013 (คัดกรองซ้ำเป็น ESI 3 / Urgency)
- **ผู้ป่วย ER 8** ประวัติการคัดกรองที่บันทึกก่อน deploy การ์ดนี้ (จด ESI / โซนไว้ก่อน) — 015
- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น · SBH Prod ใช้ผู้ป่วยทดสอบตามที่ผู้ใช้กำหนด

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Triage Form, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ประวัติการคัดกรอง ER
- Requirement ที่อ้างอิง: SBH-3966 — ปรับประวัติคัดกรอง ER: แสดง ESI และ Zone ใน section ระดับความเร่งด่วน
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- section ระดับความเร่งด่วนในประวัติการคัดกรองแสดง ESI 1–5 และ Zone ใต้ ESI ไม่มีหัวข้อ Triage level ซ้ำ
- แถวเวลาประเมินไม่มี Zone แต่ยังมีประเภท / เวลาประเมิน / เวลาบันทึก
- เปิดประวัติต่างรายการแสดงค่าของรายการนั้น และกลับไปการคัดกรองปัจจุบันได้
- หน้าจอแคบ (1024px) อ่าน ESI / Zone ได้ครบ
- ฟอร์มคัดกรองซ้ำ / แก้ไขการประเมิน / ประวัติเดิม ทำงานตามเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-3966-HPY - แสดง ESI และ Zone ใน section ระดับความเร่งด่วนของประวัติการคัดกรอง ER

Status: Ready for Testing · Labels: Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3966-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ประวัติการคัดกรอง ER
- Requirement ที่อ้างอิง: SBH-3966 — ปรับประวัติคัดกรอง ER: แสดง ESI และ Zone ใน section ระดับความเร่งด่วน

วัตถุประสงค์
- ยืนยันว่าการดูประวัติการคัดกรอง ER แสดง ESI และ Zone รวมใน section ระดับความเร่งด่วน ตรงกับค่าของแต่ละรายการ และหน้ากรอก / แก้ไข triage ทำงานตามเดิม

ขอบเขต Requirement
- AC 1 ไม่มีหัวข้อ Triage level ซ้ำ
- AC 2 แสดง ESI ครบทุกระดับ 1–5
- AC 3 Zone อยู่ใต้ ESI และไม่มี Zone บนแถวเวลา
- AC 4 เปิดประวัติต่างรายการแสดงค่าของแต่ละรายการ
- AC 7 หน้ากรอก / แก้ไข triage และข้อมูลเดิมไม่เปลี่ยนพฤติกรรม
- การปรับข้อ 5 คงประเภทการคัดกรอง เวลาประเมิน เวลาบันทึก

ความเสี่ยง
- ประวัติแสดงค่าปัจจุบันแทนค่าของรายการ ทำให้อ่านลำดับการเปลี่ยนระดับความเร่งด่วนผิด
- แปลง Level → ESI ผิดเลข ทำให้ประเมินความเร่งด่วนผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-3966-001 - ตรวจสอบ section ระดับความเร่งด่วนในประวัติการคัดกรองไม่มีหัวข้อ Triage level ซ้ำ

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดู section "ระดับความเร่งด่วน"

## Expected Result
มีหัวข้อ "ระดับความเร่งด่วน" 1 หัว · ไม่มีหัวข้อ "Triage level" ภายใน section

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-3966-002 - แสดง ESI 1 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 1

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 (คัดกรองระดับ 1 / Resuscitation) > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดูค่าใน section "ระดับความเร่งด่วน"

## Expected Result
แสดง "ESI 1" · ไม่แสดง "Level Resuscitation"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · เทคนิค: EP — ระดับละ 1 TC
```

### TC-SBH-3966-003 - แสดง ESI 2 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 2

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 2 (คัดกรองระดับ 2 / Urgency) > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดูค่าใน section "ระดับความเร่งด่วน"

## Expected Result
แสดง "ESI 2" · ไม่แสดง "Level Emergency"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · เทคนิค: EP — ระดับละ 1 TC
```

### TC-SBH-3966-004 - แสดง ESI 3 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 3

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 3 (คัดกรองระดับ 3 / Urgency) > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดูค่าใน section "ระดับความเร่งด่วน"

## Expected Result
แสดง "ESI 3" · ไม่แสดง "Level Urgency"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · เทคนิค: EP — ระดับละ 1 TC
```

### TC-SBH-3966-005 - แสดง ESI 4 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 4

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 4 (คัดกรองระดับ 4 / Observation) > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดูค่าใน section "ระดับความเร่งด่วน"

## Expected Result
แสดง "ESI 4" · ไม่แสดงคำว่า "Level" นำหน้าชื่อระดับ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · เทคนิค: EP — ระดับละ 1 TC
```

### TC-SBH-3966-006 - แสดง ESI 5 ในประวัติการคัดกรองที่บันทึกระดับความเร่งด่วน 5

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 5 (คัดกรองระดับ 5 / Observation) > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดูค่าใน section "ระดับความเร่งด่วน"

## Expected Result
แสดง "ESI 5" · ไม่แสดงคำว่า "Level" นำหน้าชื่อระดับ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · เทคนิค: EP — ระดับละ 1 TC
```

### TC-SBH-3966-007 - แสดง Zone ใต้ ESI ใน section ระดับความเร่งด่วนของประวัติการคัดกรอง

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-007
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 (ระดับ 1 / Resuscitation) > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดู section "ระดับความเร่งด่วน"

## Expected Result
"Zone: Resuscitation" อยู่บรรทัดถัดจาก "ESI 1" ภายใน section ระดับความเร่งด่วน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · รูปแบบข้อความตามตัวอย่างในการ์ด
```

### TC-SBH-3966-008 - ตรวจสอบแถวเวลาประเมินของประวัติการคัดกรองไม่แสดง Zone

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-008
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดูแถวเวลาประเมินด้านบนของข้อมูลการประเมิน

## Expected Result
แถวเวลาด้านบนไม่มี "โซน : …" / "Zone"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-3966-009 - แสดงประเภทการคัดกรอง เวลาประเมิน และเวลาบันทึกบนแถวเวลาของประวัติการคัดกรอง

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดูแถวเวลาประเมินด้านบนของข้อมูลการประเมิน

## Expected Result
แถวเวลายังแสดงประเภทการคัดกรอง · เวลาประเมิน · เวลาบันทึก ตรงกับที่บันทึกไว้

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การปรับที่ต้องการข้อ 5 (ไม่อยู่ใน AC)
```

### TC-SBH-3966-010 - แสดง ESI และ Zone ของการคัดกรองครั้งแรกเมื่อดูประวัติหลังคัดกรองซ้ำ

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 6 (ครั้งแรก ESI 3 / Urgency · คัดกรองซ้ำ ESI 2 / Resuscitation) > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรองครั้งแรก
4. ดู section "ระดับความเร่งด่วน"

## Expected Result
แสดง "ESI 3" · "Zone: Urgency" (ค่าครั้งแรก) · ไม่แสดง ESI 2 / Resuscitation ของครั้งปัจจุบัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

### TC-SBH-3966-011 - แสดง ESI และ Zone ของรายการที่เลือกเมื่อสลับไปดูประวัติอีกรายการ

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 6 > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรองครั้งแรก
4. กด `ดู` ของรายการการประเมินซ้ำ
5. ดู section "ระดับความเร่งด่วน"

## Expected Result
แสดง "ESI 2" · "Zone: Resuscitation" (ค่าของรายการการประเมินซ้ำ) · ไม่ค้างค่า ESI 3 / Urgency ของรายการก่อน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · Validation "การสลับประวัติ"
```

### TC-SBH-3966-012 - แสดงฟอร์มการคัดกรองปัจจุบันเมื่อกดกลับไปการคัดกรองปัจจุบันจากประวัติ

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 6 > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรองครั้งแรก
4. กด `กลับไปการคัดกรองปัจจุบัน`

## Expected Result
ฟอร์มออกจากโหมดอ่าน · ระดับความเร่งด่วนเป็น ESI 2 · โซนเป็น Resuscitation (ค่าปัจจุบัน)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · Validation "กลับไปการคัดกรองปัจจุบัน"
```

### TC-SBH-3966-013 - บันทึกคัดกรองซ้ำด้วยระดับความเร่งด่วนและโซนใหม่ได้ตามเดิม

Status: Not Run · Priority: High · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-013
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 7 (ESI 4 / Observation) > หน้า Overview
3. กด `คัดกรองซ้ำ`
4. กรอกช่องบังคับ · เลือกระดับความเร่งด่วน 3 · เลือกโซน Urgency
5. กด `บันทึก`

## Expected Result
ขึ้นแจ้งบันทึกสำเร็จ · ประวัติการคัดกรองเพิ่ม 1 รายการ · Clinical Summary แสดง ESI 3 / โซน Urgency

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 หน้ากรอก triage ไม่เปลี่ยนพฤติกรรม
```

### TC-SBH-3966-014 - บันทึกแก้ไขเวลาที่ประเมินของประวัติการคัดกรองได้ตามเดิม

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-014
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 6 > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `แก้ไข` ของรายการคัดกรองครั้งแรก
4. เปลี่ยนเวลาที่ประเมินย้อนหลัง 5 นาที > กดบันทึก
5. กด `ดู` ของรายการเดิม

## Expected Result
ขึ้น "อัปเดตการประเมินแล้ว" · แถวเวลาแสดงเวลาประเมินใหม่ · ESI 3 / Zone: Urgency ของรายการไม่เปลี่ยน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 หน้าแก้ไข triage ไม่เปลี่ยนพฤติกรรม
```

### TC-SBH-3966-015 - แสดง ESI และ Zone ตรงกับค่าที่บันทึกไว้ในประวัติการคัดกรองที่บันทึกก่อนปรับหน้าจอ

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-015
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER 8 (คัดกรองก่อน deploy การ์ดนี้) > หน้า Overview
3. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
4. ดู section "ระดับความเร่งด่วน"

## Expected Result
ESI / Zone ตรงกับที่บันทึกไว้เดิม · เปิดดูได้ไม่มี error

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 ข้อมูลบันทึกเดิมไม่เปลี่ยน
```

---

## TS-SBH-3966-EDG - แสดง ESI และ Zone ในประวัติการคัดกรอง ER บนหน้าจอแคบ

Status: Ready for Testing · Labels: Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3966-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — ประวัติการคัดกรอง ER
- Requirement ที่อ้างอิง: SBH-3966 — ปรับประวัติคัดกรอง ER: แสดง ESI และ Zone ใน section ระดับความเร่งด่วน

วัตถุประสงค์
- ยืนยันว่าหน้าจอแคบ (1024px) ยังอ่าน ESI และ Zone ในประวัติการคัดกรองได้ครบ

ขอบเขต Requirement
- AC 6 หน้าจอแคบยังอ่าน ESI และ Zone ได้ครบ

ความเสี่ยง
- จอแคบตัด / ทับข้อความ ทำให้อ่านระดับความเร่งด่วนไม่ครบ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ความกว้าง 1024px ตามที่ผู้ใช้กำหนด (การ์ดไม่ระบุ)
```

### TC-SBH-3966-016 - ตรวจสอบ ESI และ Zone ในประวัติการคัดกรองอ่านได้ครบบนหน้าจอแคบ

Status: Not Run · Priority: Medium · Labels: + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3966-016
Case Type: Edge
Test Type: UIUX

## Test Step
1. ปรับหน้าต่างเบราว์เซอร์เป็นความกว้าง 1024px
2. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
3. กด Patient Card ของผู้ป่วย ER 1 > หน้า Overview
4. ที่ประวัติการคัดกรอง กด `ดู` ของรายการคัดกรอง
5. ดู section "ระดับความเร่งด่วน"

## Expected Result
"ESI 1" และ "Zone: Resuscitation" แสดงครบ ไม่ถูกตัด / ทับ / ซ่อน · ไม่ต้องเลื่อนแนวนอน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 · ความกว้าง 1024px ตามที่ผู้ใช้กำหนด (การ์ดไม่ระบุ)
```
