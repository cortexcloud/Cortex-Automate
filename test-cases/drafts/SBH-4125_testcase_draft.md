# Draft Test Structure — SBH-4125

> สถานะ: **สร้างใน Linear แล้ว 13 พ.ย. 2026** — ผู้ใช้พิมพ์ "สร้างได้" · EXE `SBH-4195` · HPY `SBH-4196` (TC 001–010) · UHP `SBH-4197` (TC 011–014) · EDG `SBH-4198` (TC 015–016) · connector เป็นบัญชี Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · assignee Suchat ทุกใบ
> - เลข TC → SBH: 001=4199 · 002=4200 · 003=4201 · 004=4202 · 005=4203 · 006=4204 · 007=4205 · 008=4206 · 009=4207 · 010=4208 · 011=4209 · 012=4210 · 013=4211 · 014=4212 · 015=4213 · 016=4214
> - label กลุ่ม QA Sub-module / Feature เลือกได้ใบละ 1 ตัว → ผู้ใช้เลือก "แยกตามเนื้อหา": EXE / HPY / EDG = ER Physician Note · UHP = Triage Form · TC ใช้ตามฟอร์มของตัวเอง · TC 010 (OPD) ไม่ใส่ · ทุกใบมี `🐞 BUG` + `Suchart ( Jame ) 🥷` (ตามชุด SBH-3935)
> - ชื่อใน Linear ใช้ * ตัวธรรมดา (ไม่ครอบ backtick เหมือนหัวข้อในไฟล์นี้)
> - ชุดนี้ = EXE 1 + Scenario 3 (HPY / UHP / EDG) + TC 16 = 20 ใบ
> - ผู้ใช้ยืนยัน (13 พ.ย.): TC 015 / 016 แก้ preset จริงได้ทั้ง Dev-X และ SBH Prod (เปลี่ยนค่ากลับหลังเทส)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ใน Linear ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ค่าที่เสนอ (รอยืนยัน): Run Type CT (การ์ดไม่ผูก Cycle — ใช้ตามชุดก่อน) · Version 2.10.0 (label `VERSION 2.10.0` + ชื่อ PR `[V2.10.0]`) · Env Dev-X / SBH Prod · QA Module : ER · QA Sub-module / Feature : Triage Form + ER Physician Note
> - แหล่งข้อมูล: การ์ด (ปัญหา / สาเหตุ / แนวทางแก้ / AC 6 ข้อ / Agent notes) · PR ที่ผูก: cortex-ui #2887 "drive ER field required from preset slot required" · cortex-testing #1749 "require ER triage fast track/trauma classification and physician note diagnosis in preset seed" (อ่านเนื้อ PR ไม่ได้ — GitHub connector ต่อไม่ติด)
> - การ์ดไม่มีคอมเมนต์ / Relation / Sub-Issue · เกี่ยวข้อง SBH-4122 (Physician Note บันทึกได้โดยไม่มี Diagnosis)

Requirement: SBH-4125 — [ER] [ Form ] ช่อง "จำเป็น" ใน preset ไม่ล้อกับ required field ของฟอร์ม ER
URL: https://linear.app/cortexcloud/issue/SBH-4125
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: Medium · State: In Review
Labels: 🐞 BUG · VERSION 2.10.0 · Assignee: jetsadaporn (Dew) · สร้างโดย jetsadaporn (Dew)
Scope / Version = 2.10.0

AC ในการ์ด
1. Preview ในหน้าตั้งค่า preset แสดง `*` ใน field ตาม checkbox "จำเป็น" ของ section นั้น
2. คัดกรอง ER และ ER Physician Note บังคับ field ตาม checkbox "จำเป็น" ใน preset ไม่มีค่าที่ hardcode ในโค้ด
3. Section ที่ติ๊ก "จำเป็น": ไม่กรอกแล้วบันทึกไม่ได้ และขึ้น `*` ที่ field
4. Section ที่ไม่ติ๊ก: ไม่มี `*` และบันทึกได้ทั้งที่ว่าง
5. หลัง deploy คัดกรอง ER ยังบังคับ Triage level, fast track และ trauma classification เหมือนเดิม (มาจาก preset แล้ว)
6. ฟอร์มที่ไม่ใช่ ER ไม่เปลี่ยนพฤติกรรม

ค่า preset ที่การ์ดกำหนด (แนวทางแก้)
- ER triage: ติ๊ก "จำเป็น" ให้ Triage level · ER fast track screening · ER trauma classification
- ER physician note: ติ๊กเฉพาะ ER diagnosis

## AC → TC

| AC | เรื่อง | TC |
|---|---|---|
| 1 | Preview preset แสดง / ไม่แสดง `*` ตาม checkbox | 001 · 002 · 003 |
| 3 · 5 | คัดกรอง ER ขึ้น `*` ที่ 3 ช่องบังคับ | 004 |
| 4 | คัดกรอง ER section ที่ไม่ติ๊ก ไม่มี `*` · กรอกเฉพาะช่องบังคับแล้วบันทึกได้ | 005 · 006 |
| 3 | ER Physician Note ขึ้น `*` ที่ Diagnosis | 007 |
| 4 | ER Physician Note section ที่ไม่ติ๊ก ไม่มี `*` · เลือกแค่ Diagnosis แล้วบันทึกได้ | 008 · 009 |
| 6 | ฟอร์มที่ไม่ใช่ ER (OPD) ไม่เปลี่ยน | 010 |
| 3 · 5 | คัดกรอง ER ไม่กรอกช่องบังคับ บันทึกไม่ได้ (ทีละช่อง) | 011 · 012 · 013 |
| 3 | ER Physician Note ไม่เลือก Diagnosis บันทึกไม่ได้ | 014 |
| 2 | เปลี่ยน checkbox ใน preset แล้วฟอร์มจริงเปลี่ยนตาม (ไม่ hardcode) | 015 · 016 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดง `*` ใน Preview ของ preset ER triage ที่ field ของ section ที่ติ๊ก "จำเป็น" | Preview แสดง `*` ที่ Triage level · Suspect Fast Track Type · ประเภทฉุกเฉิน |
| 002 | HPY | แสดง `*` ใน Preview ของ preset ER physician note ที่ field Diagnosis เมื่อ ER diagnosis ติ๊ก "จำเป็น" | Preview แสดง `*` ที่ field ของส่วน Diagnosis |
| 003 | HPY | ตรวจสอบ Preview ของ preset ER physician note ไม่แสดง `*` ที่ Suspect Fast Track Type และประเภทฉุกเฉิน เมื่อ section ไม่ได้ติ๊ก "จำเป็น" | ไม่มี `*` ที่ "Suspect Fast Track Type" และ "ประเภทฉุกเฉิน" |
| 004 | HPY | แสดง `*` ที่ Triage level, Suspect Fast Track Type และประเภทฉุกเฉิน ในฟอร์มคัดกรอง ER | ฟอร์มคัดกรอง ER แสดง `*` ที่ 3 ช่องนี้ |
| 005 | HPY | ตรวจสอบฟอร์มคัดกรอง ER ไม่แสดง `*` ใน section ที่ preset ไม่ได้ติ๊ก "จำเป็น" | section ที่ไม่ติ๊ก (เช่น GCS · Vital signs · Chief Complaint) ไม่มี `*` ที่ field |
| 006 | HPY | บันทึกคัดกรอง ER สำเร็จเมื่อกรอกเฉพาะ field ของ section ที่ติ๊ก "จำเป็น" | บันทึกคัดกรองสำเร็จ · ผู้ป่วยย้ายไปโซนตาม Triage level ที่เลือก |
| 007 | HPY | แสดง `*` ที่ field Diagnosis ใน ER Physician Note | ER Physician Note แสดง `*` ที่ field ของส่วน Diagnosis |
| 008 | HPY | ตรวจสอบ ER Physician Note ไม่แสดง `*` ใน section ที่ preset ไม่ได้ติ๊ก "จำเป็น" | ไม่มี `*` ที่ Suspect Fast Track Type · ประเภทฉุกเฉิน และ section อื่นที่ไม่ติ๊ก |
| 009 | HPY | บันทึก ER Physician Note สำเร็จเมื่อเลือกเฉพาะ Diagnosis และเว้น section อื่นว่าง | บันทึกสำเร็จ ไม่มีแจ้งเตือนให้กรอกข้อมูลเพิ่ม |
| 010 | HPY | ตรวจสอบฟอร์ม OPD Note ยังบังคับกรอกและแสดง `*` เหมือนก่อนแก้ไข | ช่องที่เคยบังคับยังมี `*` และไม่กรอกแล้วบันทึกไม่ได้ · ช่องที่ไม่บังคับยังบันทึกว่างได้ (ตรงกับผลก่อน deploy) |
| 011 | UHP | ตรวจสอบบันทึกคัดกรอง ER ไม่ได้เมื่อไม่เลือก Triage level | บันทึกไม่ได้ · ขึ้นแจ้งเตือนให้กรอก Triage level · ผู้ป่วยยังไม่ถูกคัดกรอง |
| 012 | UHP | ตรวจสอบบันทึกคัดกรอง ER ไม่ได้เมื่อไม่เลือก Suspect Fast Track Type | บันทึกไม่ได้ · ขึ้นแจ้งเตือนให้กรอก Suspect Fast Track Type · ผู้ป่วยยังไม่ถูกคัดกรอง |
| 013 | UHP | ตรวจสอบบันทึกคัดกรอง ER ไม่ได้เมื่อไม่เลือกประเภทฉุกเฉิน | บันทึกไม่ได้ · ขึ้นแจ้งเตือนให้กรอกประเภทฉุกเฉิน · ผู้ป่วยยังไม่ถูกคัดกรอง |
| 014 | UHP | ตรวจสอบบันทึก ER Physician Note ไม่ได้เมื่อไม่เลือก Diagnosis | บันทึกไม่ได้ · ขึ้นแจ้งเตือน "กรุณากรอกข้อมูลให้ครบ" |
| 015 | EDG | แสดง `*` ใน ER Physician Note ทันทีหลังติ๊ก "จำเป็น" ให้ section Chief Complaint ใน preset | ER Physician Note แสดง `*` ที่ field ของ Chief Complaint |
| 016 | EDG | ตรวจสอบบันทึก ER Physician Note ไม่ได้เมื่อไม่กรอก Chief Complaint หลังติ๊ก "จำเป็น" ใน preset | บันทึกไม่ได้ · ขึ้นแจ้งเตือนให้กรอก Chief Complaint |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- Preview ในหน้าตั้งค่า preset อ่านค่า "จำเป็น" ที่ติ๊กแต่**ยังไม่กดบันทึก**ทันทีหรือไม่ — Agent notes เขียนว่า "Check whether…" ยังไม่สรุป · TC 001–003 ดู Preview ของค่าที่บันทึกแล้วเท่านั้น
- Agent notes: ติ๊ก ER diagnosis แล้วได้กฎ "note-or-diagnosis" — หมายความว่ากรอก Note อย่างเดียวไม่เลือก ICD ก็บันทึกได้หรือไม่ ขัดกับกฎที่ผู้ใช้แจ้งไว้ (หมอต้องเลือก ICD ทุกครั้ง) และ SBH-4122 · TC 014 ใช้กรณีไม่กรอกทั้ง Note และ Diagnosis
- ติ๊ก Vital signs / MEWS แล้ว field ภายในทุกตัวกลายเป็นบังคับ (Agent notes) — การ์ดไม่บอกว่าตั้งใจให้เป็นแบบนั้นหรือไม่ · ไม่มี TC
- Section ที่ ER Physician Note ใช้ค่าร่วมกับคัดกรอง (Suspect Fast Track / ประเภทฉุกเฉิน) — บังคับตาม preset ฝั่งไหน การ์ดไม่ระบุ · TC 003 / 008 อิงค่าที่การ์ดกำหนดให้ physician note (ไม่ติ๊ก)

**validation / error handling**
- ข้อความแจ้งเตือนตอนบันทึกคัดกรองโดยไม่กรอกช่องบังคับ — การ์ดไม่ระบุ · TC 011–013 ตรวจว่า "บันทึกไม่ได้ + มีแจ้งเตือน" (ข้อความจริงจดตอนสำรวจหน้าจอ)
- `guardRequiredSlots` เปิดเฉพาะ physician note — triage ใช้คนละเส้นทางตรวจ อาจได้ข้อความ / จังหวะต่างกัน (Agent notes เสนอให้เปิดทั้ง 2 ฝั่ง ยังไม่สรุป)

**permission / role**
- ใครแก้ preset ได้ (Admin → Forms → Presets) — การ์ดไม่ระบุ · TC ใช้ Super_User

**edge cases**
- Deploy order: ต้องติ๊ก preset ของ triage ในแต่ละ env **ก่อน** deploy UI ไม่งั้นคัดกรองเลิกบังคับ 3 ช่อง — SBH Prod ต้องตรวจค่า preset ก่อนรัน TC 004 / 011–013
- ฟอร์มที่ไม่ใช่ ER ที่ต้องตรวจ (AC 6) การ์ดไม่ระบุ · TC 010 เลือก OPD Note (preset opdV2) เป็นตัวแทน
- หน้า generic อื่น (EMR workspace / AddCustomForm) ที่เคยบังคับทุกช่อง — การ์ดพูดถึงในสาเหตุแต่ไม่มี AC · ไม่มี TC
- เอาติ๊ก "จำเป็น" ออกจาก section ของคัดกรอง (กลับด้านกับ TC 015 / 016) — ไม่มี TC เพราะคัดกรองจะเลิกบังคับช่องหลักระหว่างทดสอบ กระทบผู้ใช้คนอื่น

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user Super_User** (เข้า Admin → Forms → Presets ได้) — 001–003 · 015–016
- **user พยาบาล ER** — 004–006 · 011–013
- **user แพทย์ ER** — 007–009 · 014–016
- **user พยาบาล / แพทย์ OPD** — 010
- **ผู้ป่วย ER รอคัดกรอง** 1 รายต่อ TC — 004 · 005 · 006 · 011 · 012 · 013 (011–013 บันทึกไม่สำเร็จ ใช้รายเดิมต่อได้)
- **ผู้ป่วย ER Non-Trauma คัดกรองแล้ว** Visit Active ยังไม่มี Physician Note — 007 · 008 · 009 · 014 · 015 · 016
- **ผู้ป่วย OPD** ส่งตรวจแล้ว — 010 · ต้องจดผลก่อน deploy (ช่องไหนมี `*` / บังคับ) ไว้เทียบ
- ข้อควรระวัง:
  - TC 015 / 016 **แก้ preset จริง** (ติ๊ก Chief Complaint ใน ER physician note) ทั้ง Dev-X และ SBH Prod (ผู้ใช้อนุญาต 13 พ.ย.) → ระหว่างเทสแพทย์ทุกคนต้องกรอก Chief Complaint ก่อนบันทึก · รัน 015 → 016 ต่อกันทันที แล้วเอาติ๊กออกคืนและตรวจว่าไม่มี `*` ที่ Chief Complaint แล้ว
  - เริ่มกรอก ER Physician Note ครั้งแรก = ระบบบันทึก "แพทย์เริ่มการรักษา" → Dev-X ใช้ผู้ป่วย AUTO · SBH Prod ใช้ผู้ป่วยทดสอบตามที่ผู้ใช้กำหนด
  - TC 001–003 ดู Preview อย่างเดียว **ไม่กดบันทึก preset**

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: 🐞 BUG, VERSION 2.10.0, QA Module : ER, QA Sub-module / Feature : Triage Form, QA Sub-module / Feature : ER Physician Note, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ตั้งค่า preset (ER triage / ER physician note) · ฟอร์มคัดกรอง ER · ER Physician Note
- Requirement ที่อ้างอิง: SBH-4125 — [ER] [ Form ] ช่อง "จำเป็น" ใน preset ไม่ล้อกับ required field ของฟอร์ม ER
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- Preview ในหน้าตั้งค่า preset แสดง * ตาม checkbox "จำเป็น"
- คัดกรอง ER บังคับ Triage level / Suspect Fast Track Type / ประเภทฉุกเฉิน ตาม preset · section อื่นไม่บังคับ
- ER Physician Note บังคับ Diagnosis ตาม preset · section อื่นไม่บังคับ
- เปลี่ยน checkbox ใน preset แล้วฟอร์มจริงเปลี่ยนตาม
- ฟอร์มที่ไม่ใช่ ER (OPD Note) ไม่เปลี่ยนพฤติกรรม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4125-HPY - แสดง * และบังคับกรอกในฟอร์ม ER ตาม checkbox "จำเป็น" ของ preset

Status: Ready for Testing · Labels: 🐞 BUG + VERSION 2.10.0 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Sub-module / Feature : ER Physician Note + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4125-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ตั้งค่า preset · ฟอร์มคัดกรอง ER · ER Physician Note
- Requirement ที่อ้างอิง: SBH-4125 — [ER] [ Form ] ช่อง "จำเป็น" ใน preset ไม่ล้อกับ required field ของฟอร์ม ER

วัตถุประสงค์
- ยืนยันว่า Preview และหน้าฟอร์ม ER จริงแสดง * และบังคับกรอกตรงกับ checkbox "จำเป็น" ใน preset และฟอร์มที่ไม่ใช่ ER ไม่เปลี่ยน

ขอบเขต Requirement
- AC 1 Preview แสดง * ตาม checkbox "จำเป็น"
- AC 3 / AC 5 section ที่ติ๊กขึ้น * ที่ field (คัดกรอง ER ยังบังคับ 3 ช่องเหมือนเดิม)
- AC 4 section ที่ไม่ติ๊กไม่มี * และบันทึกได้ทั้งที่ว่าง
- AC 6 ฟอร์มที่ไม่ใช่ ER ไม่เปลี่ยนพฤติกรรม

ความเสี่ยง
- ผู้ดูแลตั้งค่า preset แล้วหน้าจอจริงไม่ทำตาม → ตั้งค่าผิดโดยไม่รู้ตัว
- คัดกรองเลิกบังคับ 3 ช่องหลัง deploy ถ้า preset ไม่ได้ติ๊กไว้ก่อน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วย / user ที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-4125-001 - แสดง `*` ใน Preview ของ preset ER triage ที่ field ของ section ที่ติ๊ก "จำเป็น"

Status: Not Run · Priority: Medium · Labels: + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user Super_User > Admin > Forms > Presets
2. เปิด preset ER triage > tab EMR
3. ตรวจว่า Triage level · ER fast track screening · ER trauma classification ติ๊ก "จำเป็น" อยู่
4. ดู Preview ของฟอร์ม (ไม่กดบันทึก)

## Expected Result
Preview แสดง * ที่ field "Triage level" · "Suspect Fast Track Type" · "ประเภทฉุกเฉิน"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-4125-002 - แสดง `*` ใน Preview ของ preset ER physician note ที่ field Diagnosis เมื่อ ER diagnosis ติ๊ก "จำเป็น"

Status: Not Run · Priority: Medium · Labels: + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user Super_User > Admin > Forms > Presets
2. เปิด preset ER physician note > tab EMR
3. ตรวจว่า ER diagnosis ติ๊ก "จำเป็น" อยู่
4. ดู Preview ส่วน Diagnosis (ไม่กดบันทึก)

## Expected Result
Preview แสดง * ที่ field ของส่วน Diagnosis

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-4125-003 - ตรวจสอบ Preview ของ preset ER physician note ไม่แสดง `*` ที่ Suspect Fast Track Type และประเภทฉุกเฉิน เมื่อ section ไม่ได้ติ๊ก "จำเป็น"

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user Super_User > Admin > Forms > Presets
2. เปิด preset ER physician note > tab EMR
3. ตรวจว่า ER fast track screening และ ER trauma classification ไม่ได้ติ๊ก "จำเป็น"
4. ดู Preview ส่วนการจำแนกผู้ป่วย (ไม่กดบันทึก)

## Expected Result
ไม่มี * ที่ field "Suspect Fast Track Type" และ "ประเภทฉุกเฉิน"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · ตรงกับอาการที่แจ้งในการ์ด (เดิมขึ้น * ทั้งที่ไม่ติ๊ก)
```

### TC-SBH-4125-004 - แสดง `*` ที่ Triage level, Suspect Fast Track Type และประเภทฉุกเฉิน ในฟอร์มคัดกรอง ER

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-004
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. เปิดฟอร์มคัดกรอง ER ของผู้ป่วยรอคัดกรอง
3. ดูป้ายชื่อ field Triage level · Suspect Fast Track Type · ประเภทฉุกเฉิน

## Expected Result
ฟอร์มคัดกรอง ER แสดง * ที่ Triage level · Suspect Fast Track Type · ประเภทฉุกเฉิน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · AC 5
```

### TC-SBH-4125-005 - ตรวจสอบฟอร์มคัดกรอง ER ไม่แสดง `*` ใน section ที่ preset ไม่ได้ติ๊ก "จำเป็น"

Status: Not Run · Priority: Medium · Labels: + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-005
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. เปิดฟอร์มคัดกรอง ER ของผู้ป่วยรอคัดกรอง
3. ดูป้ายชื่อ field ใน section ที่ preset ER triage ไม่ได้ติ๊ก "จำเป็น" (เช่น Chief Complaint · Vital signs · GCS)

## Expected Result
section ที่ไม่ติ๊ก "จำเป็น" ไม่มี * ที่ field

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

### TC-SBH-4125-006 - บันทึกคัดกรอง ER สำเร็จเมื่อกรอกเฉพาะ field ของ section ที่ติ๊ก "จำเป็น"

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. เปิดฟอร์มคัดกรอง ER ของผู้ป่วยรอคัดกรอง
3. เลือกเฉพาะ Suspect Fast Track Type = Not Suspect Fast Track · ประเภทฉุกเฉิน = Non-Trauma · Triage level = ESI 4
4. เว้น section อื่นว่าง (Chief Complaint · Vital signs · GCS ฯลฯ)
5. กดบันทึก

## Expected Result
บันทึกคัดกรองสำเร็จ · ผู้ป่วยย้ายไปโซนตาม Triage level ที่เลือก

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

### TC-SBH-4125-007 - แสดง `*` ที่ field Diagnosis ใน ER Physician Note

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-007
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER Non-Trauma คัดกรองแล้ว > หน้า Overview
3. ดูป้ายชื่อ field ส่วน Diagnosis ใน ER Physician Note

## Expected Result
ER Physician Note แสดง * ที่ field ของส่วน Diagnosis

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-4125-008 - ตรวจสอบ ER Physician Note ไม่แสดง `*` ใน section ที่ preset ไม่ได้ติ๊ก "จำเป็น"

Status: Not Run · Priority: Medium · Labels: + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-008
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER Non-Trauma คัดกรองแล้ว > หน้า Overview
3. ดูป้ายชื่อ field Suspect Fast Track Type · ประเภทฉุกเฉิน และ section อื่นที่ไม่ใช่ Diagnosis ใน ER Physician Note

## Expected Result
ไม่มี * ที่ Suspect Fast Track Type · ประเภทฉุกเฉิน และ section อื่นที่ไม่ได้ติ๊ก "จำเป็น"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

### TC-SBH-4125-009 - บันทึก ER Physician Note สำเร็จเมื่อเลือกเฉพาะ Diagnosis และเว้น section อื่นว่าง

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER Non-Trauma คัดกรองแล้ว > หน้า Overview
3. ส่วน Diagnosis เลือก ICD 1 รายการ
4. เว้น section อื่นว่าง (Chief Complaint · Physical examination ฯลฯ)
5. กดบันทึก

## Expected Result
บันทึกสำเร็จ ไม่มีแจ้งเตือนให้กรอกข้อมูลเพิ่ม

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

### TC-SBH-4125-010 - ตรวจสอบฟอร์ม OPD Note ยังบังคับกรอกและแสดง `*` เหมือนก่อนแก้ไข

Status: Not Run · Priority: Medium · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ OPD > เมนู ผู้ป่วยนอก
2. คลิกชื่อผู้ป่วย OPD ที่ส่งตรวจแล้ว > OPD Note
3. ดูช่องที่มี * แล้วเทียบกับผลที่จดไว้ก่อน deploy
4. เว้นช่องที่มี * ว่าง > กดบันทึก
5. กรอกช่องที่มี * ให้ครบ (ช่องอื่นว่าง) > กดบันทึก

## Expected Result
ช่องที่มี * ตรงกับก่อน deploy · ขั้น 4 บันทึกไม่ได้ · ขั้น 5 บันทึกสำเร็จ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 · ใช้ OPD Note (preset opdV2) เป็นตัวแทนฟอร์มที่ไม่ใช่ ER
```

---

## TS-SBH-4125-UHP - บันทึกฟอร์ม ER ไม่ได้เมื่อไม่กรอก field ของ section ที่ติ๊ก "จำเป็น"

Status: Ready for Testing · Labels: 🐞 BUG + VERSION 2.10.0 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Sub-module / Feature : ER Physician Note + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4125-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: ER — ฟอร์มคัดกรอง ER · ER Physician Note
- Requirement ที่อ้างอิง: SBH-4125 — [ER] [ Form ] ช่อง "จำเป็น" ใน preset ไม่ล้อกับ required field ของฟอร์ม ER

วัตถุประสงค์
- ยืนยันว่า field ของ section ที่ preset ติ๊ก "จำเป็น" ถูกบังคับจริง ไม่กรอกแล้วบันทึกไม่ได้

ขอบเขต Requirement
- AC 3 section ที่ติ๊ก "จำเป็น" ไม่กรอกแล้วบันทึกไม่ได้
- AC 5 คัดกรอง ER ยังบังคับ Triage level / fast track / trauma classification หลัง deploy

ความเสี่ยง
- คัดกรองบันทึกได้โดยไม่มีระดับ / Fast Track / ประเภทฉุกเฉิน → จัดโซน / ลำดับคิวผิด
- Physician Note บันทึกได้โดยไม่มี Diagnosis (SBH-4122)

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- เว้นช่องบังคับทีละ 1 ช่องต่อ TC เพื่อให้รู้ว่าช่องไหนถูกบังคับ
```

### TC-SBH-4125-011 - ตรวจสอบบันทึกคัดกรอง ER ไม่ได้เมื่อไม่เลือก Triage level

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : Triage Form + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-011
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. เปิดฟอร์มคัดกรอง ER ของผู้ป่วยรอคัดกรอง
3. เลือก Suspect Fast Track Type = Not Suspect Fast Track · ประเภทฉุกเฉิน = Non-Trauma
4. ไม่เลือก Triage level
5. กดบันทึก

## Expected Result
บันทึกไม่ได้ · ขึ้นแจ้งเตือนให้กรอก Triage level · ผู้ป่วยยังไม่ถูกคัดกรอง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · AC 5
```

### TC-SBH-4125-012 - ตรวจสอบบันทึกคัดกรอง ER ไม่ได้เมื่อไม่เลือก Suspect Fast Track Type

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : Triage Form + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-012
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. เปิดฟอร์มคัดกรอง ER ของผู้ป่วยรอคัดกรอง
3. เลือก ประเภทฉุกเฉิน = Non-Trauma · Triage level = ESI 4
4. ไม่เลือก Suspect Fast Track Type
5. กดบันทึก

## Expected Result
บันทึกไม่ได้ · ขึ้นแจ้งเตือนให้กรอก Suspect Fast Track Type · ผู้ป่วยยังไม่ถูกคัดกรอง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · AC 5
```

### TC-SBH-4125-013 - ตรวจสอบบันทึกคัดกรอง ER ไม่ได้เมื่อไม่เลือกประเภทฉุกเฉิน

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : Triage Form + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-013
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน
2. เปิดฟอร์มคัดกรอง ER ของผู้ป่วยรอคัดกรอง
3. เลือก Suspect Fast Track Type = Not Suspect Fast Track · Triage level = ESI 4
4. ไม่เลือก ประเภทฉุกเฉิน
5. กดบันทึก

## Expected Result
บันทึกไม่ได้ · ขึ้นแจ้งเตือนให้กรอกประเภทฉุกเฉิน · ผู้ป่วยยังไม่ถูกคัดกรอง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · AC 5
```

### TC-SBH-4125-014 - ตรวจสอบบันทึก ER Physician Note ไม่ได้เมื่อไม่เลือก Diagnosis

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : ER Physician Note + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-014
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. กด Patient Card ของผู้ป่วย ER Non-Trauma คัดกรองแล้ว > หน้า Overview
3. กรอก Chief Complaint ใน ER Physician Note
4. ไม่เลือก Diagnosis
5. กดบันทึก

## Expected Result
บันทึกไม่ได้ · ขึ้นแจ้งเตือน "กรุณากรอกข้อมูลให้ครบ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 · เกี่ยวข้อง SBH-4122
```

---

## TS-SBH-4125-EDG - เปลี่ยน checkbox "จำเป็น" ใน preset แล้วฟอร์ม ER เปลี่ยนตาม

Status: Ready for Testing · Labels: 🐞 BUG + VERSION 2.10.0 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4125-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — ตั้งค่า preset ER physician note · ER Physician Note
- Requirement ที่อ้างอิง: SBH-4125 — [ER] [ Form ] ช่อง "จำเป็น" ใน preset ไม่ล้อกับ required field ของฟอร์ม ER

วัตถุประสงค์
- ยืนยันว่าการบังคับกรอกมาจาก preset จริง ไม่ใช่ค่าที่ hardcode ในโค้ด โดยติ๊ก "จำเป็น" ให้ section ที่ปกติไม่บังคับ

ขอบเขต Requirement
- AC 2 คัดกรอง ER และ ER Physician Note บังคับ field ตาม checkbox "จำเป็น" ใน preset ไม่มีค่าที่ hardcode ในโค้ด

ความเสี่ยง
- โค้ดยังมีค่า optionalFields ค้าง → ผู้ดูแลตั้งค่า preset แล้วหน้าจอไม่เปลี่ยน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- แก้ preset จริงทั้ง Dev-X และ SBH Prod · เอาติ๊กออกคืนทันทีหลังเทส
```

### TC-SBH-4125-015 - แสดง `*` ใน ER Physician Note ทันทีหลังติ๊ก "จำเป็น" ให้ section Chief Complaint ใน preset

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : ER Physician Note + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-015
Case Type: Edge
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user Super_User > Admin > Forms > Presets > ER physician note > tab EMR
2. ติ๊ก "จำเป็น" ให้ section Chief Complaint > บันทึก preset
3. Login ด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
4. กด Patient Card ของผู้ป่วย ER Non-Trauma คัดกรองแล้ว > หน้า Overview
5. ดูป้ายชื่อ field ส่วน Chief Complaint ใน ER Physician Note

## Expected Result
ER Physician Note แสดง * ที่ field ของ Chief Complaint

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · หลังจบ TC 016 เอาติ๊ก Chief Complaint ออกคืน
```

### TC-SBH-4125-016 - ตรวจสอบบันทึก ER Physician Note ไม่ได้เมื่อไม่กรอก Chief Complaint หลังติ๊ก "จำเป็น" ใน preset

Status: Not Run · Priority: High · Labels: + QA Sub-module / Feature : ER Physician Note + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4125-016
Case Type: Edge
Test Type: Functional

## Test Step
1. ต่อจาก TC-SBH-4125-015 (preset ER physician note ติ๊ก "จำเป็น" ให้ Chief Complaint แล้ว)
2. ใน ER Physician Note เลือก Diagnosis 1 รายการ
3. ไม่กรอก Chief Complaint
4. กดบันทึก
5. หลังเทส: Super_User เอาติ๊ก "จำเป็น" ของ Chief Complaint ออก > บันทึก preset

## Expected Result
บันทึกไม่ได้ · ขึ้นแจ้งเตือนให้กรอก Chief Complaint

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```
