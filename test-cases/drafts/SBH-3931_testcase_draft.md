# Draft Test Structure — SBH-3931

> สถานะ: **สร้างใน Linear แล้ว 13 พ.ย. 2026** — ผู้ใช้พิมพ์ "สร้างได้เลย" · EXE `SBH-4215` · HPY `SBH-4216` (TC 001–007) · EDG `SBH-4217` (TC 008–009) · UHP `SBH-4218` (TC 010) · connector เป็นบัญชี Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · assignee Suchat ทุกใบ
> - เลข TC → SBH: 001=4219 · 002=4220 · 003=4221 · 004=4222 · 005=4223 · 006=4224 · 007=4225 · 008=4226 · 009=4227 · 010=4228
> - ค่าที่ใช้: Run Type CT · Version 2.10.0 · Env Dev-X · QA Module : ER · QA Sub-module / Feature : Disposition · ไม่ใส่ label BA (Natthaphat) ตามชุดก่อน · ไม่มี TC ยกเลิก Visit · AN บน Dev-X ใช้ "จัดการ Admission" แทน SSB
> - ชุดนี้ = EXE 1 + Scenario 3 (HPY / EDG / UHP) + TC 10 = 14 ใบ
> - ยึด AC 2 ข้อในการ์ด + Business Flow + แผนภาพสถานะในคอมเมนต์ของ jetsadaporn (Dew) 12 พ.ย. (ผู้รับผิดชอบการ์ด)
> - PR: cortex-api #3196 "[V2.10.0][FEAT][SBH-3931] ER admitted when visit closes with an open admission" — ตรงกับ label VERSION 2.10.0
> - การ์ดไม่มี Sub-Issue · ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ค่าที่เสนอ (รอยืนยัน): Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 · Env Dev-X · QA Module : ER · QA Sub-module / Feature : Disposition (ผู้ใช้เลือก 13 พ.ย. — label มีอยู่แล้ว)

Requirement: SBH-3931 — [ER][Admit order] ผู้ป่วยรอเตียง / ผู้ป่วยใน
URL: https://linear.app/cortexcloud/issue/SBH-3931/eradmit-order-ผปวยรอเตยง-ผปวยใน
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: In Review
Labels: VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · 🍄 Improvement · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD)
Relations: ไม่มี · Sub-Issue: ไม่มี
Scope / Version = 2.10.0 (จาก label VERSION 2.10.0 + ชื่อ PR)

Business Flow (ตามการ์ด)
1. สถานะ ผู้ป่วยรอเตียง ใน ER — มีคำขอ Admit Order · ยังไม่ปิด Visit (TBD: ผู้ป่วยรอเตียงยังอยู่ใน ER) · คำถามค้าง: ต้องเบิกแบบผู้ป่วย IPD แต่ผู้ป่วยยังอยู่ ER
2. สถานะ รับเป็นผู้ป่วยใน — มีคำขอ Admit Order · ปิด Visit · AN สร้างที่ SSB ส่งมา Cortex

AC ในการ์ด
1. เมื่อสร้าง Admit Order และบันทึก → ผู้ป่วยเกิดสถานะ ผู้ป่วยรอเตียง · แบบฟอร์มขอรับไว้รักษา: หอผู้ป่วย ไม่เป็น Required Field
2. เพิ่มการยกเลิก Admit Order เพื่อยกเลิกคำขอ Admit Order ได้

แผนภาพสถานะ (คอมเมนต์ Dew)
- ผู้ป่วยอยู่ใน ER → แพทย์สร้าง Admit Order แล้วบันทึก → **ผู้ป่วยรอเตียง** (ยังอยู่ใน current queue / TV queue)
- ยกเลิก Admit Order (ได้เฉพาะสถานะ requested / booked — เหมือนเดิม) → กลับเป็น **ผู้ป่วยอยู่ใน ER**
- จัดเตียงใน Cortex (มี AN + เตียง) — Visit เปิดหรือปิดก็ได้ → **รับเป็นผู้ป่วยใน** (เหมือนเดิม)
- **ใหม่ SBH-3931**: SSB สร้าง AN ส่งมา Cortex + ปิด Visit (ไม่มีเตียงใน Cortex) → **รับเป็นผู้ป่วยใน** (เดิมค้าง "รอเตียง" ตลอดไป)
- ยังไม่มี AN (มีแค่คำขอ) Visit เปิดหรือปิดก็ตาม · หรือมี AN แต่ Visit ยังไม่ปิด → ยังเป็น **ผู้ป่วยรอเตียง**
- ยกเลิก Visit — ไม่ได้ติดป้ายว่าเปลี่ยนในการ์ดนี้ → ไม่ทำ TC (ดู Requirement gap)

## AC → TC

| AC / ข้อ | เรื่อง | TC |
|---|---|---|
| AC 1.1 | สร้าง Admit Order แล้วเป็น ผู้ป่วยรอเตียง | 001 |
| AC 1.2 | หอผู้ป่วย ไม่มีเครื่องหมายบังคับกรอก | 002 |
| AC 1.2 | ส่งคำขอได้โดยไม่เลือกหอผู้ป่วย | 003 |
| AC 2 | ยกเลิก Admit Order ได้ | 004 |
| แผนภาพ (ยกเลิก → กลับเป็นผู้ป่วยอยู่ใน ER) | สถานะหลังยกเลิก | 005 |
| Business Flow 2 + แผนภาพ (ใหม่ SBH-3931) | มี AN ไม่มีเตียง + ปิด Visit → รับเป็นผู้ป่วยใน | 006 |
| แผนภาพ (จัดเตียงใน Cortex — เหมือนเดิม) | มี AN + เตียง → รับเป็นผู้ป่วยใน | 007 |
| Business Flow 1 + แผนภาพ | มี AN แต่ Visit ยังไม่ปิด → ยังรอเตียง | 008 |
| แผนภาพ | ปิด Visit แต่ยังไม่มี AN → ยังรอเตียง | 009 |
| แผนภาพ (ยกเลิกได้เฉพาะ requested / booked) | ได้ AN แล้วยกเลิกไม่ได้ | 010 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบสถานะผู้ป่วยเปลี่ยนเป็น "ผู้ป่วยรอเตียง" หลังสร้าง Admit Order และส่งคำขอ | ผู้ป่วยแสดงในแท็บ "ผู้ป่วยรอเตียง" ของรายการผู้ป่วย ER |
| 002 | HPY | ตรวจสอบช่อง "หอผู้ป่วย" ในแบบฟอร์มคำขอรับไว้รักษาไม่แสดงเครื่องหมายบังคับกรอก | ป้าย "หอผู้ป่วย :" ไม่มีเครื่องหมาย * สีแดงนำหน้า |
| 003 | HPY | ตรวจสอบส่งคำขอ Admit Order ได้โดยไม่เลือก "หอผู้ป่วย" | ส่งคำขอสำเร็จ · ไม่มีข้อความแจ้งให้กรอกหอผู้ป่วย |
| 004 | HPY | ตรวจสอบยกเลิก Admit Order ที่ส่งคำขอแล้วและยังไม่มี AN ได้ | ยกเลิกสำเร็จ ขึ้นข้อความ "ยกเลิกคำขอ Admit #<เลขคำขอ> แล้ว" |
| 005 | HPY | ตรวจสอบผู้ป่วยกลับเป็น "ผู้ป่วยปัจจุบันใน ER" หลังยกเลิก Admit Order | ผู้ป่วยไม่อยู่แท็บ "ผู้ป่วยรอเตียง" · แสดงในแท็บ "ผู้ป่วยปัจจุบันใน ER" |
| 006 | HPY | ตรวจสอบสถานะผู้ป่วยเปลี่ยนเป็น "รับเป็นผู้ป่วยใน" เมื่อมี AN ที่ยังไม่ลงเตียงและปิด Visit แล้ว | ผู้ป่วยแสดงในแท็บ "รับเป็นผู้ป่วยใน" พร้อมเลข AN · ไม่ค้างแท็บ "ผู้ป่วยรอเตียง" |
| 007 | HPY | ตรวจสอบสถานะผู้ป่วยเปลี่ยนเป็น "รับเป็นผู้ป่วยใน" เมื่อจัดเตียงใน Cortex แล้ว | ผู้ป่วยแสดงในแท็บ "รับเป็นผู้ป่วยใน" พร้อมเลข AN |
| 008 | EDG | ตรวจสอบผู้ป่วยยังเป็น "ผู้ป่วยรอเตียง" เมื่อมี AN แต่ยังไม่ปิด Visit | ผู้ป่วยยังแสดงในแท็บ "ผู้ป่วยรอเตียง" · ไม่ย้ายไปแท็บ "รับเป็นผู้ป่วยใน" |
| 009 | EDG | ตรวจสอบผู้ป่วยยังเป็น "ผู้ป่วยรอเตียง" เมื่อปิด Visit แล้วแต่ยังไม่มี AN | ผู้ป่วยยังแสดงในแท็บ "ผู้ป่วยรอเตียง" · ไม่ย้ายไปแท็บ "รับเป็นผู้ป่วยใน" |
| 010 | UHP | ตรวจสอบยกเลิก Admit Order ไม่ได้เมื่อคำขอได้ AN แล้ว | ปุ่ม ⋮ "เพิ่มเติม" กดไม่ได้ (disabled) จึงเลือก "ยกเลิกคำขอ Admit" ไม่ได้ |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**ผลสำรวจ Dev-X 13 พ.ย. 2026 (sub agent อ่านอย่างเดียว · หน้าจอ + โค้ดแอป)**
- ✅ ปุ่มยกเลิก (AC 2) อยู่ในแผง Admit Order ของหน้าผู้ป่วย ER: ปุ่ม ⋮ `เพิ่มเติม` ข้าง `ส่งคำขอ` → เมนู `ยกเลิกคำขอ Admit` → modal หัว `ยกเลิกคำขอ Admit` · ช่อง `เหตุผล *` (บังคับ ไม่เกิน 500 ตัวอักษร) · ปุ่ม `ย้อนกลับ` / `ยกเลิกคำขอ Admit` · สำเร็จขึ้น `ยกเลิกคำขอ Admit #<id> แล้ว` — modal / ข้อความยืนยันจากโค้ด ยังไม่ได้เปิดจริงเพราะ dev-x **ไม่มีผู้ป่วยรอเตียงเลย** (ต้องสร้างตอนรัน)
- ✅ ปุ่ม ⋮ ใช้ได้เฉพาะคำขอสถานะ requested / booked + สิทธิ์ `admit-request:edit` · รายที่ได้ AN แล้ว (admitted) เห็นจริงว่า `ส่งคำขอ` และ `เพิ่มเติม` disabled
- ✅ หน้าศูนย์จัดการเตียง → คำขอ Admit ยังยกเลิกได้เหมือนเดิม (ใช้ modal เดียวกัน)
- ⚠️ **ช่อง "หอผู้ป่วย" ยังมี `*` บน dev-x** (เห็นจริงทั้ง Super_User และ Doctor) — โค้ดทำไว้แล้ว แต่ไม่บังคับเฉพาะเมื่อ feature flag `admit-request.physician-draft` เปิด **และ** ผู้ใช้เป็น role แพทย์ · ตอนนี้ flag ปิด (`enabled: false`) → TC-002 / 003 รันตอนนี้จะ Fail **ต้องให้ dev เปิด flag ก่อน**

**expected behavior**
- Admit Order ที่ **บันทึกร่าง (ยังไม่กดส่งคำขอ)** ถือเป็นผู้ป่วยรอเตียงด้วยไหม — แผนภาพเขียน drafted / requested / booked แต่ AC เขียน "Created + Save" · ชื่อ flag `physician-draft` ชี้ว่าแพทย์อาจบันทึกเป็นร่างได้ · ร่างยกเลิกไม่ได้ (ปุ่ม ⋮ ใช้ได้เฉพาะ requested / booked)
- หอผู้ป่วยไม่บังคับเฉพาะ role แพทย์ — พยาบาล / role อื่นที่สร้าง Admit Order ยังต้องเลือกหอ ใช่ตามที่ต้องการไหม (การ์ดไม่พูดถึง role)
- **AN จาก SSB บน Dev-X** — Dev-X ไม่มี SSB ส่ง AN มา · TC-006 / 008 ใช้ "จัดการ Admission" ใน Cortex สร้าง AN แบบไม่ลงเตียงแทน ถือว่าเทียบเท่าไหม **ขอยืนยัน**
- ผู้ป่วยที่เป็น "รับเป็นผู้ป่วยใน" (TC-006) ยังแสดงบน ER Board / TV queue ไหม — การ์ดไม่บอก
- Business Flow 1.3: ผู้ป่วยรอเตียงต้องเบิกแบบ IPD แต่ยังอยู่ ER — การ์ดยังเป็นคำถามค้าง ไม่มีผลที่คาดหวัง

**validation**
- ไม่เลือกหอผู้ป่วยแล้ว ขั้น "จัดการ Admission" (ที่เคยเติมหอจากคำขอ) ต้องเลือกหอเองไหม / บังคับไหม — การ์ดไม่บอก

**error handling** — ไม่มีในการ์ด (เช่น ยกเลิกคำขอที่ได้ AN แล้วต้องขึ้นข้อความอะไร)

**permission / role**
- ใครยกเลิก Admit Order ได้ — แอปใช้สิทธิ์ `admit-request:edit` · การ์ดไม่บอกว่า role ไหนควรมี

**validation (เพิ่ม)**
- เหตุผลการยกเลิกบังคับ ไม่เกิน 500 ตัวอักษร — มาจากแอป ไม่อยู่ในการ์ด จึงไม่ทำ TC ค่าขอบ

**edge cases**
- ยกเลิก Visit (encounter cancelled): มีเตียงแล้วยังถือว่ารับเป็นผู้ป่วยใน · ไม่มีเตียง → ยกเลิก — อยู่ในแผนภาพแต่ไม่ได้ติดป้ายว่าเปลี่ยนในการ์ดนี้ จึงไม่ทำ TC · ถ้าอยากให้เทสด้วยบอกได้ (เพิ่มได้ 2 TC)
- มี AN แล้วแต่ Discharge IPD ก่อนปิด Visit ER — แผนภาพบอกเงื่อนไข "ตราบใดที่ admission ยังไม่ discharge" แต่ไม่บอกผลหลัง discharge

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user แพทย์ ER** (สร้าง / ยกเลิก Admit Order) · **user ที่จัดการ Admission / จัดเตียงได้** (006 · 007 · 008 · 010) · **user การเงิน** (ปิด Visit — 006 · 009)
- **ผู้ป่วย A** คัดกรองแล้ว Visit ER Active ไม่มี Admit Order — 001 · 002 · 003 (ใช้รายเดียวกันได้: 002 ดูฟอร์ม → 003 ส่งโดยไม่เลือกหอ → 001 ดูสถานะ)
- **ผู้ป่วย B** มี Admit Order ส่งคำขอแล้ว ยังไม่มี AN — 004 · 005
- **ผู้ป่วย C** มี Admit Order + AN (ยังไม่ลงเตียง) Visit ยังเปิด — 008 → ปิด Visit ต่อ → 006 · และ 010 (ก่อนปิด Visit)
- **ผู้ป่วย D** มี Admit Order + AN แล้วลงเตียงใน IPD — 007
- **ผู้ป่วย E** มี Admit Order ส่งคำขอแล้ว ยังไม่มี AN → ปิด Visit ที่การเงิน — 009
- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: VERSION 2.10.0, 🍄 Improvement, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Disposition, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — Admit Order
- Requirement ที่อ้างอิง: SBH-3931 — [ER][Admit order] ผู้ป่วยรอเตียง / ผู้ป่วยใน
- Environment: Dev-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- สร้าง Admit Order แล้วผู้ป่วยเป็น ผู้ป่วยรอเตียง · หอผู้ป่วยไม่บังคับกรอก
- ยกเลิก Admit Order ได้ และผู้ป่วยกลับเป็นผู้ป่วยปัจจุบันใน ER · ได้ AN แล้วยกเลิกไม่ได้
- สถานะรับเป็นผู้ป่วยใน: มี AN + ปิด Visit (ไม่มีเตียง) · มี AN + ลงเตียง
- สถานะยังรอเตียง: มี AN แต่ Visit ยังเปิด · ปิด Visit แต่ยังไม่มี AN

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- นอก scope: ยกเลิก Visit · การเบิกแบบ IPD ระหว่างรอเตียง · สิทธิ์ผู้ใช้ (การ์ดไม่ระบุ — ดู Requirement gap)
```

---

## TS-SBH-3931-HPY - สร้าง / ยกเลิก Admit Order และสถานะผู้ป่วยรอเตียง / รับเป็นผู้ป่วยใน

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3931-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — Admit Order
- Requirement ที่อ้างอิง: SBH-3931 — [ER][Admit order] ผู้ป่วยรอเตียง / ผู้ป่วยใน

วัตถุประสงค์
- ยืนยันว่าสร้าง Admit Order แล้วผู้ป่วยเป็นผู้ป่วยรอเตียง โดยไม่ต้องเลือกหอผู้ป่วย · ยกเลิก Admit Order ได้ · และผู้ป่วยที่มี AN ย้ายเป็นรับเป็นผู้ป่วยใน ทั้งกรณีปิด Visit (ไม่มีเตียง) และลงเตียง

ขอบเขต Requirement
- AC 1 สร้าง Admit Order และบันทึก → ผู้ป่วยรอเตียง · หอผู้ป่วยไม่เป็น Required Field
- AC 2 ยกเลิก Admit Order ได้
- Business Flow 2: มีคำขอ Admit + ปิด Visit + มี AN → รับเป็นผู้ป่วยใน

ความเสี่ยง
- ผู้ป่วยที่ได้ AN และปิด Visit แล้วค้างแท็บ ผู้ป่วยรอเตียง ตลอดไป (ปัญหาเดิม)
- แพทย์ ER ส่งคำขอ Admit ไม่ได้เพราะยังไม่รู้หอผู้ป่วย
- สั่ง Admit ผิดแล้วยกเลิกไม่ได้ ผู้ป่วยค้างสถานะรอเตียง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-3931-001 - ตรวจสอบสถานะผู้ป่วยเปลี่ยนเป็น "ผู้ป่วยรอเตียง" หลังสร้าง Admit Order และส่งคำขอ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย A
2. เมนูขวา > สร้าง Admit Order > กรอก การวินิจฉัยเบื้องต้น และ อาการสำคัญ
3. กด "ส่งคำขอ"
4. กลับหน้า ห้องฉุกเฉิน > สลับมุมมอง "รายการ" > กดแท็บ "ผู้ป่วยรอเตียง" > ค้นหา HN ผู้ป่วย A

## Expected Result
ผู้ป่วย A แสดงในแท็บ "ผู้ป่วยรอเตียง" ของรายการผู้ป่วย ER

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC 1.1 · ทำต่อจาก TC-003 ด้วยผู้ป่วยรายเดียวกันได้
```

### TC-SBH-3931-002 - ตรวจสอบช่อง "หอผู้ป่วย" ในแบบฟอร์มคำขอรับไว้รักษาไม่แสดงเครื่องหมายบังคับกรอก

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER (role แพทย์) > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย A
2. เมนูขวา > สร้าง Admit Order
3. ดูส่วน "แบบฟอร์มคำขอรับไว้รักษา" ที่ป้าย "หอผู้ป่วย :"

## Expected Result
ป้าย "หอผู้ป่วย :" ไม่มีเครื่องหมาย * สีแดงนำหน้า

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC 1.2 · ต้องเปิด feature flag `admit-request.physician-draft` บน env ก่อน (dev-x 13 พ.ย. ยังปิด — ยังเห็น *)
```

### TC-SBH-3931-003 - ตรวจสอบส่งคำขอ Admit Order ได้โดยไม่เลือก "หอผู้ป่วย"

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER (role แพทย์) > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย A
2. เมนูขวา > สร้าง Admit Order > กรอก การวินิจฉัยเบื้องต้น และ อาการสำคัญ
3. ช่อง "หอผู้ป่วย" ปล่อยว่าง (ไม่เลือก)
4. กด "ส่งคำขอ"

## Expected Result
ส่งคำขอสำเร็จ ไม่มีข้อความแจ้งให้กรอกหอผู้ป่วย

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC 1.2 · ทำต่อจาก TC-002 ในฟอร์มเดียวกันได้ · ต้องเปิด feature flag `admit-request.physician-draft` ก่อนเหมือน TC-002
```

### TC-SBH-3931-004 - ตรวจสอบยกเลิก Admit Order ที่ส่งคำขอแล้วและยังไม่มี AN ได้

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย B
2. เมนูขวา > สร้าง Admit Order (เปิดแผง Admit Order ที่ส่งคำขอแล้ว)
3. กดปุ่ม ⋮ "เพิ่มเติม" ข้างปุ่ม "ส่งคำขอ" > เลือก "ยกเลิกคำขอ Admit"
4. กรอก "เหตุผล" > กดปุ่ม "ยกเลิกคำขอ Admit"

## Expected Result
ยกเลิกสำเร็จ ขึ้นข้อความ "ยกเลิกคำขอ Admit #<เลขคำขอ> แล้ว"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC 2 · ปุ่ม / ข้อความยืนยันจากผลสำรวจ dev-x 13 พ.ย. (modal อ่านจากโค้ด — ยืนยันหน้าจอจริงตอนรัน)
```

### TC-SBH-3931-005 - ตรวจสอบผู้ป่วยกลับเป็น "ผู้ป่วยปัจจุบันใน ER" หลังยกเลิก Admit Order

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-005
Case Type: Happy
Test Type: Functional

## Test Step
1. ทำต่อจาก TC-004 (ผู้ป่วย B ยกเลิก Admit Order แล้ว)
2. เมนู ห้องฉุกเฉิน > สลับมุมมอง "รายการ" > กดแท็บ "ผู้ป่วยรอเตียง" > ค้นหา HN ผู้ป่วย B
3. กดแท็บ "ผู้ป่วยปัจจุบันใน ER" > ค้นหา HN ผู้ป่วย B

## Expected Result
ผู้ป่วย B ไม่อยู่แท็บ "ผู้ป่วยรอเตียง" และแสดงในแท็บ "ผู้ป่วยปัจจุบันใน ER"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แผนภาพในคอมเมนต์ (ยกเลิก Admit Order → กลับเป็นผู้ป่วยอยู่ใน ER)
```

### TC-SBH-3931-006 - ตรวจสอบสถานะผู้ป่วยเปลี่ยนเป็น "รับเป็นผู้ป่วยใน" เมื่อมี AN ที่ยังไม่ลงเตียงและปิด Visit แล้ว

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-006
Case Type: Happy
Test Type: Functional

## Test Step
1. ผู้ป่วย C มี Admit Order และได้ AN แล้ว (ยังไม่ลงเตียง) · Visit ER ยังเปิด
2. Login ระบบด้วย user การเงิน > ปิด Visit ของผู้ป่วย C
3. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > สลับมุมมอง "รายการ" > กดแท็บ "รับเป็นผู้ป่วยใน" > ค้นหา HN ผู้ป่วย C

## Expected Result
ผู้ป่วย C แสดงในแท็บ "รับเป็นผู้ป่วยใน" พร้อมเลข AN และไม่ค้างแท็บ "ผู้ป่วยรอเตียง"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Business Flow 2 · แผนภาพ "ใหม่ SBH-3931" · AN บน Dev-X สร้างจาก "จัดการ Admission" แทน SSB (รอยืนยัน) · ทำต่อจาก TC-008 / TC-010 ด้วยผู้ป่วยรายเดียวกัน
```

### TC-SBH-3931-007 - ตรวจสอบสถานะผู้ป่วยเปลี่ยนเป็น "รับเป็นผู้ป่วยใน" เมื่อจัดเตียงใน Cortex แล้ว

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-007
Case Type: Happy
Test Type: Functional

## Test Step
1. ผู้ป่วย D มี Admit Order และได้ AN แล้ว
2. Login ระบบด้วย user IPD > เลือกหอผู้ป่วย > แท็บ รอรับเข้า > เพิ่มผู้ป่วย D ลงเตียง > ยืนยัน
3. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > สลับมุมมอง "รายการ" > กดแท็บ "รับเป็นผู้ป่วยใน" > ค้นหา HN ผู้ป่วย D

## Expected Result
ผู้ป่วย D แสดงในแท็บ "รับเป็นผู้ป่วยใน" พร้อมเลข AN

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แผนภาพ "จัดเตียงใน Cortex (เหมือนเดิม)" — เทสซ้ำเพราะ PR เปลี่ยนวิธีคำนวณสถานะ
```

---

## TS-SBH-3931-EDG - ผู้ป่วยที่ยังไม่ครบเงื่อนไขยังคงเป็นผู้ป่วยรอเตียง

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3931-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — Admit Order
- Requirement ที่อ้างอิง: SBH-3931 — [ER][Admit order] ผู้ป่วยรอเตียง / ผู้ป่วยใน

วัตถุประสงค์
- ยืนยันว่าผู้ป่วยที่มีเงื่อนไขครบแค่ข้อเดียว (มี AN แต่ Visit ยังเปิด หรือปิด Visit แต่ยังไม่มี AN) ยังเป็นผู้ป่วยรอเตียง ไม่ย้ายเป็นรับเป็นผู้ป่วยใน

ขอบเขต Requirement
- Business Flow 1: มีคำขอ Admit Order และยังไม่ปิด Visit → ผู้ป่วยรอเตียง
- แผนภาพ: ยังไม่มี AN (Visit เปิดหรือปิด) · มี AN แต่ Visit ยังไม่ปิด → ยังเป็นผู้ป่วยรอเตียง

ความเสี่ยง
- ผู้ป่วยย้ายเป็นรับเป็นผู้ป่วยในก่อนเวลา หลุดจากคิวรอเตียงของ ER ทั้งที่ยังอยู่ใน ER

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- เทคนิค: State Transition — เงื่อนไขครบเพียงครึ่งเดียวของเส้น รอเตียง → รับเป็นผู้ป่วยใน
```

### TC-SBH-3931-008 - ตรวจสอบผู้ป่วยยังเป็น "ผู้ป่วยรอเตียง" เมื่อมี AN แต่ยังไม่ปิด Visit

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-008
Case Type: Edge
Test Type: Functional

## Test Step
1. ผู้ป่วย C มี Admit Order ส่งคำขอแล้ว · Visit ER ยังเปิด
2. Login ระบบด้วย user ที่จัดการ Admission ได้ > สร้าง AN ให้ผู้ป่วย C โดยไม่ลงเตียง
3. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > สลับมุมมอง "รายการ" > กดแท็บ "ผู้ป่วยรอเตียง" > ค้นหา HN ผู้ป่วย C

## Expected Result
ผู้ป่วย C ยังแสดงในแท็บ "ผู้ป่วยรอเตียง" ไม่ย้ายไปแท็บ "รับเป็นผู้ป่วยใน"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Business Flow 1 · แผนภาพ "มี AN แต่ Visit ยังไม่ปิด" · เทคนิค: State Transition · ผู้ป่วยรายนี้ใช้ต่อ TC-010 → TC-006
```

### TC-SBH-3931-009 - ตรวจสอบผู้ป่วยยังเป็น "ผู้ป่วยรอเตียง" เมื่อปิด Visit แล้วแต่ยังไม่มี AN

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-009
Case Type: Edge
Test Type: Functional

## Test Step
1. ผู้ป่วย E มี Admit Order ส่งคำขอแล้ว ยังไม่มี AN
2. Login ระบบด้วย user การเงิน > ปิด Visit ของผู้ป่วย E
3. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > สลับมุมมอง "รายการ" > กดแท็บ "ผู้ป่วยรอเตียง" > ค้นหา HN ผู้ป่วย E

## Expected Result
ผู้ป่วย E ยังแสดงในแท็บ "ผู้ป่วยรอเตียง" ไม่ย้ายไปแท็บ "รับเป็นผู้ป่วยใน"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แผนภาพ "ยังไม่มี AN (Visit จะเปิดหรือปิดแล้วก็ตาม)" · เทคนิค: State Transition
```

---

## TS-SBH-3931-UHP - ยกเลิก Admit Order ไม่ได้เมื่อคำขอได้ AN แล้ว

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3931-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: ER — Admit Order
- Requirement ที่อ้างอิง: SBH-3931 — [ER][Admit order] ผู้ป่วยรอเตียง / ผู้ป่วยใน

วัตถุประสงค์
- ยืนยันว่าการยกเลิก Admit Order ทำได้เฉพาะคำขอที่ยังไม่ได้ AN

ขอบเขต Requirement
- AC 2 ยกเลิก Admit Order ได้
- แผนภาพ: ยกเลิก Admit Order ทำได้เฉพาะสถานะ requested / booked

ความเสี่ยง
- ยกเลิกคำขอที่ออก AN แล้ว ทำให้ AN ค้างโดยไม่มีคำขอ / ผู้ป่วยหลุดจากคิวทั้งที่ IPD รอรับอยู่

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-3931-010 - ตรวจสอบยกเลิก Admit Order ไม่ได้เมื่อคำขอได้ AN แล้ว

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3931-010
Case Type: Unhappy
Test Type: Functional

## Test Step
1. ทำต่อจาก TC-008 (ผู้ป่วย C มี AN แล้ว · Visit ยังเปิด)
2. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย C
3. เมนูขวา > สร้าง Admit Order (เปิดแผง Admit Order ที่มีป้ายสถานะ admitted)
4. ดูปุ่ม ⋮ "เพิ่มเติม" ข้างปุ่ม "ส่งคำขอ" แล้วลองกด

## Expected Result
ปุ่ม ⋮ "เพิ่มเติม" กดไม่ได้ (disabled) จึงเลือก "ยกเลิกคำขอ Admit" ไม่ได้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แผนภาพ "ยกเลิกได้เฉพาะ requested / booked" · dev-x 13 พ.ย. เห็นจริงแล้วกับผู้ป่วย admitted
```

---

## คำถามก่อนสร้าง (รอผู้ใช้ตอบ)

1. ~~QA Sub-module / Feature~~ — ตอบแล้ว: `QA Sub-module / Feature : Disposition`
2. **QA Module** — `QA Module : ER` (แนะนำ) หรือ `QA Module : Admission Request`
3. **Run Type / Env** — CT (การ์ดผูก Cycle) · Dev-X (แนะนำ)
4. ~~ปุ่มยกเลิก Admit Order~~ — สำรวจ dev-x แล้ว แก้ TC-004 / 010 ตามหน้าจอ
7. **feature flag `admit-request.physician-draft`** ยังปิดบน dev-x → TC-002 / 003 ต้องให้ dev เปิดก่อนรัน · ถ้าไม่เปิดจะลงผล Fail
5. **AN บน Dev-X** สร้างจาก "จัดการ Admission" แทน SSB ได้ไหม (TC-006 / 008)
6. **ยกเลิก Visit** (มีเตียง / ไม่มีเตียง) — ไม่ใส่ (แนะนำ ตามการ์ด) หรือเพิ่ม 2 TC
