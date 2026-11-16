# Draft Test Structure — SBH-3935

> สถานะ: **สร้างใน Linear แล้ว 12 พ.ย. 2026** — ผู้ใช้พิมพ์ "สร้างได้" · EXE `SBH-4109` · HPY `SBH-4110` (TC 001–006) · EDG `SBH-4111` (TC 007–010) · connector เป็นบัญชี Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · assignee Suchat ทุกใบ
> - เลข TC → SBH: 001=4112 · 002=4113 · 003=4114 · 004=4115 · 005=4116 · 006=4117 · 007=4118 · 008=4119 · 009=4120 · 010=4121
> - ชุดนี้ = EXE 1 + Scenario 2 (HPY / EDG) + TC 10 = 13 ใบ
> - การ์ดเป็น**การ์ดบั๊ก** ไม่มีหัวข้อ AC — ยึดหัวข้อ "ปัญหา" + "ขั้นตอนทำซ้ำ" + "แนวทางแก้" เป็นเกณฑ์ (ตัด "สาเหตุ" ที่เป็นชื่อ component และ "Scope" ออก ไม่ทำเป็น TC)
> - PR: cortex-ui #2873 "[V2.10.0][BUG][SBH-3935] show ER Arrival in Overview and latest triage history record" — ตรงกับ label VERSION 2.10.0
> - การ์ดไม่มี Sub-Issue / คอมเมนต์ / รูป · Relations: related SBH-2058
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - **ผู้ใช้ยืนยันค่าแล้ว 12 พ.ย. 2026**: Run Type CT (การ์ดไม่ผูก Cycle) · Version 2.10.0 · Env Dev-X · QA Module : ER · QA Sub-module / Feature : Triage Form (มี label อยู่แล้ว)
> - ยังไม่ได้รับคำว่า "สร้างได้"
> - **ผลสำรวจ Dev-X 12 พ.ย. 2026** (ผู้ป่วย AUTO HN 6932976 · EN E69111233839 · สคริปต์ `mock-data/_explore-3935-*.spec.ts` · ภาพ `.cache/explore-3935/`):
>   - panel ER triage ก่อนคัดกรอง: ปุ่มบันทึก**กดได้ทุกสถานะ** ER Arrival ที่ลอง (Walk-in ค่าตั้งต้น · EMS ระดับไม่ระบุ · EMS + ALS · รับ Refer) — ไม่พบเงื่อนไขที่ล็อก → TC-003 เขียนใหม่เป็นแก้ ER Arrival บน Overview แล้วบันทึกการคัดกรองได้
>   - Overview (Super_User) มีการ์ด ER Arrival แล้ว แสดงค่าที่กรอก · ปุ่มบันทึกกดได้ทุกสถานะ ER Arrival
>   - Doctor: มี `er:manage` ไม่มี `er-triage:edit` → ไม่มีปุ่มบันทึกฟอร์มคัดกรอง แต่ radio ER Arrival กดได้ · เปลี่ยน ALS → BLS = PATCH registration-details 200 → **TC-010 ใช้ได้**
>   - ชื่อบนจอ: "วิธีการมาถึง" (Walk-in / EMS / รับ Refer · ค่าตั้งต้น Walk-in) · "ระดับความเร่งด่วน EMS" (ไม่ระบุ / ALS / BLS / ILS / FR) · "ผู้นำส่ง" · "ชื่อผู้นำส่ง, ชื่อหน่วยงาน, มูลนิธิ" · "ข้อมูลก่อนถึงโรงพยาบาล" (ขึ้นเมื่อเลือก EMS / รับ Refer) · เลือก EMS แล้วผู้นำส่งเป็น "3 - หน่วยบริการการแพทย์ฉุกเฉิน (EMS ขึ้นทะเบียน)" เอง
>   - ยังไม่ได้ดูโหมดดูของประวัติการคัดกรองบน Dev-X (สคริปต์เลือกโซนไม่ติด ผู้ป่วยรายนี้ยังไม่มีรายการประวัติ) — TC-004 / 005 / 007 / 008 ยึดตามการ์ด

Requirement: SBH-3935 — [ER][Triage] ER Arrival ไม่แสดงใน Overview และประวัติการคัดกรอง
URL: https://linear.app/cortexcloud/issue/SBH-3935/ertriage-er-arrival-ไมแสดงใน-overview-และประวตการคดกรอง
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Testing
Labels: 🐞 BUG · VERSION 2.10.0 · Assignee: Suchat Chancherngsilapakul · สร้างโดย jetsadaporn (Dew)
Relations: related SBH-2058 · Sub-Issue: ไม่มี · Releases: ไม่มี
Scope / Version = 2.10.0 (จาก label VERSION 2.10.0 + ชื่อ PR)

ปัญหาตามการ์ด
- คนไข้ ER ที่คัดกรองเสร็จแล้ว ส่วน ER Arrival (วิธีมาถึง · EMS level · ผู้นำส่ง · ข้อมูลก่อนถึง รพ.) ไม่แสดงใน 2 จุด
  1. แท็บ Overview → ฟอร์มคัดกรอง: การ์ด ER Arrival หายไป
  2. ประวัติการคัดกรอง → กดดู record: ไม่มี ER Arrival
- ก่อนคัดกรอง (panel ER triage) ยังแสดงปกติ

แนวทางแก้ (ใช้เป็นเกณฑ์ทดสอบ)
1. ฟอร์มคัดกรองแสดง ER Arrival จาก EN/VN ของ encounter — panel ER triage กับ Overview เหมือนกัน
2. Overview: แก้ไข ER Arrival ได้เหมือน panel ER triage (เมื่อมีสิทธิ์ `er:manage` ไม่ผูกกับสิทธิ์แก้ไขการคัดกรอง)
3. Overview: ไม่ล็อกปุ่มบันทึกการคัดกรองตาม ER Arrival (คนไข้คัดกรองไปแล้ว)
4. ดูประวัติ: แสดง ER Arrival แบบ read-only เหนือรายละเอียดการคัดกรอง **เฉพาะ record ล่าสุด** — record เก่าไม่แสดง (เก็บระดับ encounter = ค่าปัจจุบัน)
5. เปิดหน้าซ้ำ (mount ซ้ำ) ไม่ยิง PATCH / prefill

## เกณฑ์ → TC

| ข้อในการ์ด | เรื่อง | TC |
|---|---|---|
| ปัญหา ข้อ 1 / แนวทางแก้ ข้อ 1 | Overview แสดงการ์ด ER Arrival พร้อมค่าที่กรอก | 001 |
| แนวทางแก้ ข้อ 2 | Overview แก้ไข ER Arrival แล้วค่าถูกบันทึก | 002 |
| แนวทางแก้ ข้อ 3 | ปุ่มบันทึกการคัดกรองบน Overview ไม่ถูกล็อกตาม ER Arrival | 003 |
| ปัญหา ข้อ 2 / แนวทางแก้ ข้อ 4 | record ล่าสุดในประวัติแสดง ER Arrival เหนือรายละเอียดการคัดกรอง | 004 |
| แนวทางแก้ ข้อ 4 | ER Arrival ในประวัติเป็น read-only | 005 |
| "ก่อนคัดกรองยังแสดงปกติ" | panel ER triage ก่อนคัดกรองยังแสดง ER Arrival (regression) | 006 |
| แนวทางแก้ ข้อ 4 | record เก่า (ก่อนคัดกรองซ้ำ) ไม่แสดง ER Arrival | 007 |
| แนวทางแก้ ข้อ 4 ("เป็นค่าปัจจุบัน") | record ล่าสุดแสดงค่าใหม่หลังแก้ ER Arrival | 008 |
| แนวทางแก้ ข้อ 5 | เปิดผู้ป่วยซ้ำแล้วค่า ER Arrival ไม่ถูกเติมค่าเริ่มต้นทับ | 009 |
| แนวทางแก้ ข้อ 2 (สิทธิ์ `er:manage` ไม่ผูกสิทธิ์แก้ไขการคัดกรอง) | user ไม่มีสิทธิ์แก้ไขการคัดกรองแต่มี `er:manage` แก้ ER Arrival ได้ | 010 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบการ์ด ER Arrival แสดงในฟอร์มคัดกรองแท็บ Overview หลังคัดกรองสำเร็จ | ฟอร์มคัดกรองแท็บ Overview มีการ์ด ER Arrival · วิธีการมาถึง / ระดับความเร่งด่วน EMS / ผู้นำส่ง / ข้อมูลก่อนถึงโรงพยาบาล ตรงกับที่กรอกก่อนคัดกรอง |
| 002 | HPY | ตรวจสอบแก้ไข ER Arrival จากแท็บ Overview แล้วค่าถูกบันทึก | แก้ระดับความเร่งด่วน EMS + ข้อมูลก่อนถึงโรงพยาบาลได้ · เปิดผู้ป่วยใหม่แล้วการ์ด ER Arrival แสดงค่าใหม่ |
| 003 | HPY | ตรวจสอบปุ่มบันทึกการคัดกรองบน Overview ไม่ถูกล็อกตาม ER Arrival | เปลี่ยนวิธีการมาถึงเป็นรับ Refer แล้วปุ่มบันทึกยังกดได้ · บันทึกสำเร็จ ขึ้น "กรอกข้อมูล คัดกรอง ER สำเร็จ" |
| 004 | HPY | ตรวจสอบประวัติการคัดกรอง record ล่าสุดแสดง ER Arrival เหนือรายละเอียดการคัดกรอง | โหมดดูของ record ล่าสุดมีส่วน ER Arrival อยู่เหนือรายละเอียดการคัดกรอง · ค่าตรงกับ ER Arrival ปัจจุบันของผู้ป่วย |
| 005 | HPY | ตรวจสอบ ER Arrival ในประวัติการคัดกรองเป็นแบบอ่านอย่างเดียว | ส่วน ER Arrival ในโหมดดูไม่มี radio / ช่องเลือก / ช่องพิมพ์ที่แก้ได้ · กดแล้วค่าไม่เปลี่ยน |
| 006 | HPY | ตรวจสอบ panel ER triage ก่อนคัดกรองยังแสดง ER Arrival ตามปกติ | panel ER triage ของผู้ป่วยที่ยังไม่คัดกรองมีการ์ด ER Arrival · เลือกวิธีการมาถึง / ระดับความเร่งด่วน EMS / ผู้นำส่ง / ข้อมูลก่อนถึงโรงพยาบาลได้ |
| 007 | EDG | ตรวจสอบ record การคัดกรองเก่าไม่แสดง ER Arrival หลังคัดกรองซ้ำ | กดดู record แรก (การคัดกรองครั้งแรก) ไม่มีส่วน ER Arrival · มีเฉพาะรายละเอียดการคัดกรอง |
| 008 | EDG | ตรวจสอบ record ล่าสุดในประวัติการคัดกรองแสดง ER Arrival ค่าใหม่หลังแก้ไข | ER Arrival ใน record ล่าสุดแสดงค่าที่แก้ใหม่ ไม่ใช่ค่าตอนคัดกรอง |
| 009 | EDG | ตรวจสอบเปิดผู้ป่วยซ้ำแล้วค่า ER Arrival ไม่ถูกเติมค่าเริ่มต้นทับ | เปิดผู้ป่วยซ้ำ 2 ครั้งแล้วผู้นำส่งยังเป็นค่าที่เลือกไว้ ไม่กลับเป็นค่าเริ่มต้น "3 - …EMS ขึ้นทะเบียน" |
| 010 | EDG | ตรวจสอบผู้ใช้ที่ไม่มีสิทธิ์แก้ไขการคัดกรองแก้ไข ER Arrival บน Overview ได้ | user ที่ไม่มีปุ่มบันทึก / คัดกรองซ้ำ ยังแก้ ER Arrival ได้ · เปิดผู้ป่วยใหม่แล้วค่าใหม่ยังอยู่ |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- panel ER triage "ล็อกปุ่มบันทึกการคัดกรองตาม ER Arrival" ด้วยเงื่อนไขไหน — การ์ดไม่บอก และสำรวจ Dev-X 12 พ.ย. ไม่พบสถานะที่ล็อก (อาจล็อกแค่ชั่วขณะระหว่างบันทึก ER Arrival) · TC-003 จึงตรวจแค่ว่าแก้ ER Arrival บน Overview แล้วบันทึกการคัดกรองได้
- ผู้ป่วยที่คัดกรองไปแล้ว**ก่อนวันที่แก้** (ผู้ป่วยรายเก่า) เปิด Overview แล้วต้องเห็น ER Arrival ด้วยไหม — การ์ดบอกว่าอ่านจาก encounter ซึ่งน่าจะเห็น แต่ไม่ได้เขียนไว้ตรง ๆ
- ผู้ป่วย Triage หมู่ (MC) ที่ ER Arrival ได้ค่ามาจากเหตุการณ์ — Overview / ประวัติต้องแสดงป้าย "ตามเหตุการณ์" / "แก้ไขเฉพาะรายนี้" ด้วยไหม · การ์ดไม่พูดถึง MC
- ป้ายวิธีการมาถึงบนแถบ Visit ยังเป็น "Walk-in" แม้เลือก EMS (เคยเจอบน dev-x) — ไม่อยู่ในการ์ดนี้

**validation** — ไม่มีในการ์ด

**error handling**
- แก้ ER Arrival บน Overview แล้ว PATCH ไม่สำเร็จ ต้องแจ้งอะไร — การ์ดไม่บอก

**permission / role**
- user ที่**ไม่มี** `er:manage` เห็นการ์ด ER Arrival บน Overview แบบอ่านอย่างเดียว หรือไม่เห็นเลย — การ์ดไม่บอก
- (ตอบแล้วจากการสำรวจ 12 พ.ย.) Doctor บน Dev-X มี `er:manage` ไม่มี `er-triage:edit` → ใช้เป็น user ของ TC-010
- ป้ายวิธีการมาถึงบนแถบ Visit ยังเป็น "Walk-in" แม้ ER Arrival เป็น EMS (เห็นอีกครั้ง 12 พ.ย.) — ไม่อยู่ในการ์ดนี้

**edge cases**
- record ล่าสุดเป็น "การประเมินซ้ำ" — ER Arrival ไปอยู่ที่ record การประเมินซ้ำ (record แรกไม่แสดง) ตาม TC-007 · ถ้าคัดกรองซ้ำ 2 ครั้ง record กลางก็ไม่แสดง (ครอบด้วย TC-007 แล้ว ไม่แยก TC)

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user พยาบาล ER** (มีสิทธิ์ `er-triage:edit` + `er:manage`) — 001–009 · **user แพทย์ ER** (ไม่มี `er-triage:edit`) — 010
- **ผู้ป่วย ER A** ลงทะเบียน ER ใหม่ ยังไม่คัดกรอง — 006 แล้วคัดกรองต่อเป็นผู้ป่วยของ 001–005 · 008
  - ER Arrival ตอนคัดกรอง: วิธีการมาถึง EMS · ระดับความเร่งด่วน EMS ALS · ผู้นำส่ง "3 - หน่วยบริการการแพทย์ฉุกเฉิน (EMS ขึ้นทะเบียน)" · ข้อมูลก่อนถึงโรงพยาบาล "AUTO-3935 ให้ O2 ระหว่างนำส่ง"
- **ผู้ป่วย ER B** คัดกรองแล้ว + คัดกรองซ้ำ 1 ครั้ง (ประวัติ 2 รายการ) — 007
- **ผู้ป่วย ER C** คัดกรองแล้ว ผู้นำส่งเปลี่ยนเป็น "9 - ญาติ / ผู้พบเห็น / อื่นๆ" — 009
- **ผู้ป่วย ER D** คัดกรองแล้ว (EMS · ALS) — 010
- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: VERSION 2.10.0, 🐞 BUG, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Triage Form, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ฟอร์มคัดกรอง (Overview / ประวัติการคัดกรอง / panel ER triage)
- Requirement ที่อ้างอิง: SBH-3935 — [ER][Triage] ER Arrival ไม่แสดงใน Overview และประวัติการคัดกรอง
- Environment: Dev-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- แท็บ Overview: แสดง ER Arrival ในฟอร์มคัดกรอง · แก้ไขได้ · ไม่ล็อกปุ่มบันทึกการคัดกรอง
- ประวัติการคัดกรอง: แสดง ER Arrival แบบอ่านอย่างเดียวเฉพาะ record ล่าสุด เป็นค่าปัจจุบัน
- panel ER triage ก่อนคัดกรองยังแสดง ER Arrival เหมือนเดิม
- เปิดผู้ป่วยซ้ำไม่เติมค่าเริ่มต้นทับ · สิทธิ์แก้ ER Arrival ไม่ผูกสิทธิ์แก้ไขการคัดกรอง

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- การ์ดบั๊กไม่มีหัวข้อ AC — ใช้หัวข้อ "ปัญหา" + "แนวทางแก้" แทน · นอก scope: API / form / config (การ์ดระบุ cortex-ui เท่านั้น)
```

---

## TS-SBH-3935-HPY - แสดงและแก้ไข ER Arrival ใน Overview และประวัติการคัดกรองล่าสุด

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3935-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ฟอร์มคัดกรอง
- Requirement ที่อ้างอิง: SBH-3935 — [ER][Triage] ER Arrival ไม่แสดงใน Overview และประวัติการคัดกรอง

วัตถุประสงค์
- ยืนยันว่าผู้ป่วยที่คัดกรองแล้วเห็นและแก้ ER Arrival ได้ในแท็บ Overview และเห็น ER Arrival ใน record ล่าสุดของประวัติการคัดกรอง โดย panel ER triage ก่อนคัดกรองยังทำงานเหมือนเดิม

ขอบเขต Requirement
- ปัญหา ข้อ 1–2 · แนวทางแก้ ข้อ 1–4
- "ก่อนคัดกรอง (panel ER triage) ยังแสดงปกติ"

ความเสี่ยง
- ข้อมูลการมาถึง (EMS / ผู้นำส่ง / ข้อมูลก่อนถึง รพ.) ที่กรอกไว้ไม่มีให้แพทย์ / พยาบาลเห็นหลังคัดกรอง และแก้ไขไม่ได้
- แก้แล้ว panel ER triage ก่อนคัดกรองพัง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-3935-001 - ตรวจสอบการ์ด ER Arrival แสดงในฟอร์มคัดกรองแท็บ Overview หลังคัดกรองสำเร็จ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ที่การ์ด ER Arrival เลือก วิธีการมาถึง EMS > ระดับความเร่งด่วน EMS ALS > ผู้นำส่ง "3 - หน่วยบริการการแพทย์ฉุกเฉิน (EMS ขึ้นทะเบียน)" > ข้อมูลก่อนถึงโรงพยาบาล "AUTO-3935 ให้ O2 ระหว่างนำส่ง"
3. กรอกฟอร์มคัดกรองให้ครบ > กดบันทึก จนขึ้น "กรอกข้อมูล คัดกรอง ER สำเร็จ"
4. กลับหน้า ER Dashboard > กด Patient Card ของผู้ป่วย ER A อีกครั้ง (ระบบเปิดแท็บ Overview)
5. เลื่อนดูฟอร์มคัดกรอง

## Expected Result
ฟอร์มคัดกรองในแท็บ Overview มีการ์ด ER Arrival และแสดงค่าตรงกับที่กรอกในขั้นตอนที่ 2 ครบทั้ง วิธีการมาถึง / ระดับความเร่งด่วน EMS / ผู้นำส่ง / ข้อมูลก่อนถึงโรงพยาบาล

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ปัญหา ข้อ 1 · แนวทางแก้ ข้อ 1
```

### TC-SBH-3935-002 - ตรวจสอบแก้ไข ER Arrival จากแท็บ Overview แล้วค่าถูกบันทึก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (คัดกรองแล้ว) > แท็บ Overview
2. ที่การ์ด ER Arrival เปลี่ยนระดับความเร่งด่วน EMS จาก ALS เป็น BLS
3. แก้ข้อมูลก่อนถึงโรงพยาบาลเป็น "AUTO-3935 แก้ไขจาก Overview" > กดออกนอกช่อง
4. กลับหน้า ER Dashboard > กด Patient Card ของผู้ป่วย ER A อีกครั้ง
5. ดูการ์ด ER Arrival ในแท็บ Overview

## Expected Result
การ์ด ER Arrival แสดงระดับความเร่งด่วน EMS = BLS และข้อมูลก่อนถึงโรงพยาบาล = "AUTO-3935 แก้ไขจาก Overview" ตามที่แก้ไว้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แนวทางแก้ ข้อ 2 · ทำต่อจาก TC-001 ได้
```

### TC-SBH-3935-003 - ตรวจสอบปุ่มบันทึกการคัดกรองบน Overview ไม่ถูกล็อกตาม ER Arrival

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (คัดกรองแล้ว) > แท็บ Overview
2. ที่การ์ด ER Arrival เปลี่ยนวิธีการมาถึงเป็น "รับ Refer"
3. แก้ค่าในฟอร์มคัดกรอง 1 ช่อง (เช่น เลือกอาการสำคัญเพิ่ม 1 รายการ)
4. กดปุ่มบันทึกที่หัวฟอร์มคัดกรอง

## Expected Result
ปุ่มบันทึกที่หัวฟอร์มคัดกรองกดได้ (ไม่ถูกล็อก) และบันทึกสำเร็จ ขึ้น "กรอกข้อมูล คัดกรอง ER สำเร็จ"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แนวทางแก้ ข้อ 3 · สำรวจ Dev-X 12 พ.ย. 2026: panel ER triage ก่อนคัดกรองไม่พบสถานะ ER Arrival ที่ล็อกปุ่มบันทึก (ลอง Walk-in / EMS ไม่ระบุระดับ / EMS + ALS / รับ Refer)
```

### TC-SBH-3935-004 - ตรวจสอบประวัติการคัดกรอง record ล่าสุดแสดง ER Arrival เหนือรายละเอียดการคัดกรอง

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (คัดกรองแล้ว) > แท็บ Overview
2. ที่รายการประวัติการคัดกรอง กดปุ่ม "ดู" ของ record ล่าสุด
3. ดูโหมดดูของ record

## Expected Result
โหมดดูมีส่วน ER Arrival อยู่เหนือรายละเอียดการคัดกรอง และค่าตรงกับการ์ด ER Arrival ปัจจุบันของผู้ป่วย (วิธีการมาถึง / ระดับความเร่งด่วน EMS / ผู้นำส่ง / ข้อมูลก่อนถึงโรงพยาบาล)

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ปัญหา ข้อ 2 · แนวทางแก้ ข้อ 4
```

### TC-SBH-3935-005 - ตรวจสอบ ER Arrival ในประวัติการคัดกรองเป็นแบบอ่านอย่างเดียว

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (คัดกรองแล้ว) > แท็บ Overview
2. ที่รายการประวัติการคัดกรอง กดปุ่ม "ดู" ของ record ล่าสุด
3. ที่ส่วน ER Arrival ลองกดวิธีการมาถึง / ช่องผู้นำส่ง / ช่องข้อมูลก่อนถึงโรงพยาบาล

## Expected Result
ส่วน ER Arrival ในโหมดดูไม่มี radio / ช่องเลือก / ช่องพิมพ์ที่แก้ได้ กดแล้วค่าไม่เปลี่ยน

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แนวทางแก้ ข้อ 4 "read-only"
```

### TC-SBH-3935-006 - ตรวจสอบ panel ER triage ก่อนคัดกรองยังแสดง ER Arrival ตามปกติ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง) > panel ER triage
2. ดูการ์ด ER Arrival
3. เลือก วิธีการมาถึง EMS > ระดับความเร่งด่วน EMS ALS > ข้อมูลก่อนถึงโรงพยาบาล "AUTO-3935 ให้ O2 ระหว่างนำส่ง"

## Expected Result
panel ER triage มีการ์ด ER Arrival และเลือกวิธีการมาถึง / ระดับความเร่งด่วน EMS / ผู้นำส่ง / กรอกข้อมูลก่อนถึงโรงพยาบาลได้ตามปกติ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: "ก่อนคัดกรอง (panel ER triage) ยังแสดงปกติ" (regression) · รันก่อน TC-001 กับผู้ป่วยรายเดียวกันได้
```

---

## TS-SBH-3935-EDG - ER Arrival ในประวัติเป็นค่าปัจจุบันเฉพาะ record ล่าสุด · เปิดซ้ำไม่ทับค่า · สิทธิ์แยกจากการคัดกรอง

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3935-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — ฟอร์มคัดกรอง
- Requirement ที่อ้างอิง: SBH-3935 — [ER][Triage] ER Arrival ไม่แสดงใน Overview และประวัติการคัดกรอง

วัตถุประสงค์
- ยืนยันกรณีขอบตามแนวทางแก้: record เก่าไม่แสดง ER Arrival · record ล่าสุดเป็นค่าปัจจุบัน · เปิดผู้ป่วยซ้ำไม่เติมค่าเริ่มต้นทับ · user ที่ไม่มีสิทธิ์แก้ไขการคัดกรองยังแก้ ER Arrival ได้

ขอบเขต Requirement
- แนวทางแก้ ข้อ 2 (สิทธิ์ er:manage ไม่ผูกสิทธิ์แก้ไขการคัดกรอง)
- แนวทางแก้ ข้อ 4 (เฉพาะ record ล่าสุด · ค่าปัจจุบัน)
- แนวทางแก้ ข้อ 5 (เปิดซ้ำไม่ยิง PATCH / prefill)

ความเสี่ยง
- record เก่าแสดง ER Arrival ค่าปัจจุบัน ทำให้เข้าใจผิดว่าเป็นค่าตอนประเมินครั้งนั้น
- เปิดผู้ป่วยทุกครั้งแล้วผู้นำส่งถูกเติมค่าเริ่มต้นทับค่าที่ผู้ใช้เลือก
- แพทย์ (ไม่มีสิทธิ์แก้ไขการคัดกรอง) แก้ ER Arrival ไม่ได้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- เทคนิค: State Transition — สถานะประวัติ (1 record / มีคัดกรองซ้ำ) และ ER Arrival (ก่อน / หลังแก้)
```

### TC-SBH-3935-007 - ตรวจสอบ record การคัดกรองเก่าไม่แสดง ER Arrival หลังคัดกรองซ้ำ

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-007
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER B (คัดกรองแล้ว + คัดกรองซ้ำ 1 ครั้ง) > แท็บ Overview
2. ที่รายการประวัติการคัดกรอง กดปุ่ม "ดู" ของ record "การคัดกรองครั้งแรก"
3. ดูโหมดดูของ record

## Expected Result
โหมดดูของ record การคัดกรองครั้งแรกไม่มีส่วน ER Arrival มีเฉพาะรายละเอียดการคัดกรอง

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แนวทางแก้ ข้อ 4 "record เก่าจึงไม่แสดง ER Arrival" · เทคนิค: State Transition
```

### TC-SBH-3935-008 - ตรวจสอบ record ล่าสุดในประวัติการคัดกรองแสดง ER Arrival ค่าใหม่หลังแก้ไข

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-008
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (คัดกรองแล้ว · ระดับความเร่งด่วน EMS ตอนคัดกรอง = ALS) > แท็บ Overview
2. ที่การ์ด ER Arrival เปลี่ยนระดับความเร่งด่วน EMS เป็น ILS
3. ที่รายการประวัติการคัดกรอง กดปุ่ม "ดู" ของ record ล่าสุด
4. ดูส่วน ER Arrival

## Expected Result
ส่วน ER Arrival ใน record ล่าสุดแสดงระดับความเร่งด่วน EMS = ILS (ค่าที่แก้ใหม่) ไม่ใช่ ALS ตอนคัดกรอง

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แนวทางแก้ ข้อ 4 "เป็นค่าปัจจุบัน" · เทคนิค: State Transition
```

### TC-SBH-3935-009 - ตรวจสอบเปิดผู้ป่วยซ้ำแล้วค่า ER Arrival ไม่ถูกเติมค่าเริ่มต้นทับ

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-009
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER C (คัดกรองแล้ว · วิธีการมาถึง EMS) > แท็บ Overview
2. ที่การ์ด ER Arrival เปลี่ยนผู้นำส่งเป็น "9 - ญาติ / ผู้พบเห็น / อื่นๆ"
3. กลับหน้า ER Dashboard > กด Patient Card ของผู้ป่วย ER C อีกครั้ง
4. ทำขั้นตอนที่ 3 ซ้ำอีก 1 ครั้ง > ดูผู้นำส่งในการ์ด ER Arrival

## Expected Result
ผู้นำส่งยังเป็น "9 - ญาติ / ผู้พบเห็น / อื่นๆ" ไม่ถูกเปลี่ยนกลับเป็นค่าเริ่มต้น "3 - หน่วยบริการการแพทย์ฉุกเฉิน (EMS ขึ้นทะเบียน)"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แนวทางแก้ ข้อ 5 "mount ซ้ำไม่ยิง PATCH / prefill" · ตรวจเสริมใน Network ได้ว่าตอนเปิดหน้าไม่มีคำขอบันทึก ER Arrival
```

### TC-SBH-3935-010 - ตรวจสอบผู้ใช้ที่ไม่มีสิทธิ์แก้ไขการคัดกรองแก้ไข ER Arrival บน Overview ได้

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3935-010
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER (ไม่มีสิทธิ์แก้ไขการคัดกรอง — ไม่มีปุ่มบันทึก / คัดกรองซ้ำ บนฟอร์มคัดกรอง) > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER D (คัดกรองแล้ว) > แท็บ Overview
3. ที่การ์ด ER Arrival เปลี่ยนระดับความเร่งด่วน EMS จาก ALS เป็น BLS
4. กลับหน้า ER Dashboard > กด Patient Card ของผู้ป่วย ER D อีกครั้ง > ดูการ์ด ER Arrival

## Expected Result
user แพทย์ ER แก้ระดับความเร่งด่วน EMS ได้ และเปิดผู้ป่วยใหม่แล้วการ์ด ER Arrival แสดง BLS

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: แนวทางแก้ ข้อ 2 "ไม่ผูกกับสิทธิ์แก้ไขการคัดกรอง" · ยืนยันแล้ว 12 พ.ย. 2026: role แพทย์บน Dev-X มี er:manage แต่ไม่มี er-triage:edit
```
