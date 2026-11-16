# Draft Test Structure — SBH-4127

> สถานะ: **สร้างใน Linear แล้ว 13 พ.ย. 2026** — ผู้ใช้พิมพ์ "สร้างได้" · EXE `SBH-4181` · HPY `SBH-4182` (TC 001–010) · EDG `SBH-4183` (TC 011) · connector เป็นบัญชี Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · assignee Suchat ทุกใบ
> - เลข TC → SBH: 001=4184 · 002=4185 · 003=4186 · 004=4187 · 005=4188 · 006=4189 · 007=4190 · 008=4191 · 009=4192 · 010=4193 · 011=4194
> - ชุดนี้ = EXE 1 + Scenario 2 (HPY / EDG) + TC 11 = 14 ใบ
> - การ์ดเป็น**การ์ดบั๊ก** ไม่มีหัวข้อ AC — ยึดหัวข้อ "Section ที่หัวเป็นสีขาว" + "Expected" เป็นเกณฑ์ (ตัด "Agent notes" ที่เป็นชื่อ component / class CSS และ "Out of scope" ออก ไม่ทำเป็น TC)
> - PR: cortex-ui #2891 "[V2.10.0][BUG][SBH-4127] unify ER section card headers with form sections" — ตรงกับ label VERSION 2.10.0
> - การ์ดไม่มี Sub-Issue / คอมเมนต์ / รูป / Relations · State: In Review
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - **ผู้ใช้ยืนยันค่าแล้ว 13 พ.ย. 2026** ("ใช้ค่าที่แนะนำ"): Run Type CT (การ์ดไม่ผูก Cycle) · Version 2.10.0 · Env Dev-X · QA Module : ER · QA Sub-module / Feature : Triage Form + ER Physician Note
> - label `QA Sub-module / Feature` เป็นแบบเลือกได้ 1 ค่าต่อใบ → TC 001–005 = Triage Form · TC 006–011 = ER Physician Note · EXE + HPY = Triage Form · EDG = ER Physician Note
> - ยังไม่ได้สำรวจหน้าจอ Dev-X หลัง PR นี้ — ชื่อฟอร์มใน preset ของ TC-002 / 003 / 004 / 007 / 008 ต้องยืนยันก่อนรัน (ดู Requirement gap)

Requirement: SBH-4127 — [ER] [ Form ] หัว section ใน ER Triage / Physician Note สีขาวและชื่อไม่ตรงกับชื่อฟอร์มใน preset
URL: https://linear.app/cortexcloud/issue/SBH-4127/er-form-หว-section-ใน-er-triage-physician-note
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: Medium · State: In Review
Labels: 🐞 BUG · VERSION 2.10.0 · Assignee: jetsadaporn (Dew) · สร้างโดย jetsadaporn (Dew)
Relations: ไม่มี · Sub-Issue: ไม่มี · Releases: ไม่มี
Scope / Version = 2.10.0 (จาก label VERSION 2.10.0 + ชื่อ PR)

ปัญหาตามการ์ด
- บาง section ใน ER Triage / ER Physician Note หัวการ์ดเป็นสีขาว font ต่างจาก section อื่น (เทียบกับ MEWS ที่หัวสีเทา) และชื่อหัวไม่ตรงกับชื่อฟอร์มใน preset
  - ER Triage: การจำแนกผู้ป่วย · ER Arrival · คัดกรองผู้ป่วยถูกงูกัด · คัดกรองผู้ป่วยถูกสัตว์กัด · Vital signs
  - ER Physician Note: การจำแนกผู้ป่วย · Vital signs · Trauma Primary Survey · Physical examination

Expected ตามการ์ด (ใช้เป็นเกณฑ์ทดสอบ)
1. หัวทุก section ใน ER Triage / Physician Note ใช้สไตล์เดียวกับ MEWS: พื้นสีเทา · เส้นใต้หัวเมื่อเปิด · ขนาดและน้ำหนัก font เดียวกัน
2. Section ที่มีฟอร์มเดียว (งูกัด · สัตว์กัด · Vital signs · Trauma Primary Survey) ใช้ชื่อฟอร์มจาก preset เป็นหัวการ์ด (ชื่ออังกฤษตาม preset ได้)
3. Section ที่รวมหลายรายการ (การจำแนกผู้ป่วย · Physical examination · ER Arrival) คงชื่อกลุ่มเดิม แต่ใช้หัวสีเทาเหมือน section อื่น

## เกณฑ์ → TC

| ข้อในการ์ด | เรื่อง | TC |
|---|---|---|
| Expected 1 + 3 (ER Triage) | หัว section ทั้ง 5 ใน ER Triage สไตล์เดียวกับ MEWS | 001 |
| Expected 2 (ER Triage) | งูกัด ใช้ชื่อฟอร์มจาก preset | 002 |
| Expected 2 (ER Triage) | สัตว์กัด ใช้ชื่อฟอร์มจาก preset | 003 |
| Expected 2 (ER Triage) | Vital signs ใช้ชื่อฟอร์มจาก preset | 004 |
| Expected 3 (ER Triage) | การจำแนกผู้ป่วย / ER Arrival คงชื่อกลุ่มเดิม | 005 |
| Expected 1 + 3 (Physician Note โหมด Trauma) | หัว section ทั้ง 4 สไตล์เดียวกับ MEWS | 006 |
| Expected 2 (Physician Note) | Vital signs ใช้ชื่อฟอร์มจาก preset | 007 |
| Expected 2 (Physician Note) | Trauma Primary Survey ใช้ชื่อฟอร์มจาก preset | 008 |
| Expected 3 (Physician Note) | การจำแนกผู้ป่วย / Physical examination คงชื่อกลุ่มเดิม | 009 |
| Expected 1 ("หัวทุก section") | Physician Note โหมด Non-Trauma (layout คนละชุด) สไตล์เดียวกับ MEWS | 010 |
| Expected 1 ("เส้นใต้หัวเมื่อเปิด") | เส้นใต้หัวขึ้นเฉพาะตอนเปิด หายเมื่อหุบ | 011 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบหัว section ในฟอร์มคัดกรอง ER ใช้สไตล์เดียวกับ MEWS | หัว การจำแนกผู้ป่วย / ER Arrival / งูกัด / สัตว์กัด / Vital signs พื้นสีเทา · ขนาดและน้ำหนัก font เท่าหัว MEWS · ไม่มีหัวสีขาว |
| 002 | HPY | ตรวจสอบหัว section คัดกรองผู้ป่วยถูกงูกัดแสดงชื่อฟอร์มตาม preset | หัว section แสดงชื่อฟอร์มงูกัดตาม preset (ไม่ใช่ชื่อเดิม "คัดกรองผู้ป่วยถูกงูกัด" ถ้า preset ใช้ชื่ออื่น) · ไม่มีหัวซ้อน 2 ชั้น |
| 003 | HPY | ตรวจสอบหัว section คัดกรองผู้ป่วยถูกสัตว์กัดแสดงชื่อฟอร์มตาม preset | หัว section แสดงชื่อฟอร์มสัตว์กัดตาม preset · ไม่มีหัวซ้อน 2 ชั้น |
| 004 | HPY | ตรวจสอบหัว section Vital signs ในฟอร์มคัดกรอง ER แสดงชื่อฟอร์มตาม preset | หัว section แสดงชื่อฟอร์ม Vital signs ตาม preset · ไม่มีหัวซ้อน 2 ชั้น |
| 005 | HPY | ตรวจสอบหัว section การจำแนกผู้ป่วยและ ER Arrival ในฟอร์มคัดกรอง ER คงชื่อกลุ่มเดิม | หัวยังเป็น "การจำแนกผู้ป่วย" และ "ER Arrival" · รายการด้านในครบเหมือนเดิม |
| 006 | HPY | ตรวจสอบหัว section ใน ER Physician Note โหมด Trauma ใช้สไตล์เดียวกับ MEWS | หัว การจำแนกผู้ป่วย / Vital signs / Trauma Primary Survey / Physical examination พื้นสีเทา · ขนาดและน้ำหนัก font เท่าหัว MEWS · ไม่มีหัวสีขาว |
| 007 | HPY | ตรวจสอบหัว section Vital signs ใน ER Physician Note แสดงชื่อฟอร์มตาม preset | หัว section แสดงชื่อฟอร์ม Vital signs ตาม preset · ไม่มีหัวซ้อน 2 ชั้น |
| 008 | HPY | ตรวจสอบหัว section Trauma Primary Survey ใน ER Physician Note แสดงชื่อฟอร์มตาม preset | หัว section แสดงชื่อฟอร์ม Trauma Primary Survey ตาม preset · ไม่มีหัวซ้อน 2 ชั้น |
| 009 | HPY | ตรวจสอบหัว section การจำแนกผู้ป่วยและ Physical examination ใน ER Physician Note คงชื่อกลุ่มเดิม | หัวยังเป็น "การจำแนกผู้ป่วย" และ "Physical examination" · รายการด้านในครบเหมือนเดิม |
| 010 | HPY | ตรวจสอบหัว section ใน ER Physician Note โหมด Non-Trauma ใช้สไตล์เดียวกับ MEWS | หัว การจำแนกผู้ป่วย / Vital signs / Physical examination พื้นสีเทา · ขนาดและน้ำหนัก font เท่าหัว MEWS · ไม่มีหัวสีขาว |
| 011 | EDG | ตรวจสอบเส้นใต้หัว section แสดงเฉพาะตอนเปิดและหายเมื่อหุบ | ตอนหุบไม่มีเส้นใต้หัว · กดเปิดแล้วมีเส้นใต้หัวเหมือน MEWS · กดหุบอีกครั้งเส้นหาย · พื้นสีเทาคงเดิมทั้ง 2 สถานะ |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- **ชื่อฟอร์มใน preset ของ 4 section ไม่ได้เขียนไว้ในการ์ด** (งูกัด · สัตว์กัด · Vital signs · Trauma Primary Survey) — ต้องรู้ชื่อจริงก่อนรัน TC-002 / 003 / 004 / 007 / 008
  - ที่เคยเห็นบน Dev-X (31 ต.ค. — SBH-2058): หัวของฟอร์มด้านในที่ถูกซ่อนอยู่คือ `ER trauma primary survey` · `Vital signs general` — น่าจะเป็นชื่อฟอร์มใน preset แต่ยังไม่ยืนยัน · ของงูกัด / สัตว์กัดยังไม่เคยเห็น
  - เสนอ: สำรวจ Dev-X หลัง PR deploy แล้วจดชื่อลง Test Data ของ TC ก่อนรัน
- "ไม่มีหัวซ้อน 2 ชั้น" ใน Expected ของ TC-002–004 / 007 / 008 มาจาก Agent notes (section ฟอร์มเดียวยกหัวของฟอร์มขึ้นมาเป็นหัวการ์ด) — ถ้าผู้ใช้เห็นว่าไม่ใช่เกณฑ์ ตัดข้อนี้ออกได้
- สีเทา / ขนาด font เป็นค่าไหนแน่ — การ์ดให้เทียบกับ MEWS (ตรวจด้วยตาเทียบกัน ไม่ใช้ค่าสี)
- ฟอร์มคัดกรอง**โหมดดูในประวัติการคัดกรอง** · ฟอร์ม**คัดกรองซ้ำ** · ฟอร์มคัดกรองแท็บ Overview ต้องได้หัวสีเทาด้วยไหม — การ์ดพูดแค่ "ER Triage" · TC ชุดนี้ตรวจที่ฟอร์มคัดกรองก่อนบันทึก (panel ER triage)
- Section อื่นของ Physician Note ที่การ์ดไม่ได้ลิสต์ (การรับทราบของแพทย์ · RTS · Chief Complaint · Body chart · Diagnosis general ฯลฯ) — การ์ดเขียน "หัวทุก section" จึงให้ TC-006 / 010 ดูทุกหัวที่เห็นในหน้าจอ

**validation** — ไม่มีในการ์ด

**error handling** — ไม่มีในการ์ด

**permission / role** — ไม่มีในการ์ด (หัว section ไม่ขึ้นกับสิทธิ์)

**edge cases**
- โหมดมืด (dark mode) — การ์ดไม่พูดถึง
- ฟอร์มโหลดไม่ขึ้น "ไม่สามารถแสดงฟอร์มได้" — หัวการ์ดตอนนั้นใช้ชื่ออะไร การ์ดไม่บอก

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user พยาบาล ER** — 001–005 · **user แพทย์ ER** — 006–011
- **ผู้ป่วย ER A** ลงทะเบียน ER ใหม่ ยังไม่คัดกรอง — 001–005 (เลือกประเภท Trauma + ติ๊กคัดกรองพิเศษ ถูกงูกัด และ ถูกสัตว์กัด เพื่อให้เห็นครบ 5 section · ไม่ต้องกดบันทึก)
- **ผู้ป่วย ER B** คัดกรองแล้ว ประเภท Trauma (Physician Note เปิด layout Trauma) — 006–009 · 011
- **ผู้ป่วย ER C** คัดกรองแล้ว ประเภท Non-Trauma — 010
- **ชื่อฟอร์มใน preset** ของ งูกัด / สัตว์กัด / Vital signs / Trauma Primary Survey — จดจากการสำรวจ Dev-X ก่อนรัน
- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: VERSION 2.10.0, 🐞 BUG, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Triage Form, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ฟอร์มคัดกรอง ER / ER Physician Note (หัว section)
- Requirement ที่อ้างอิง: SBH-4127 — [ER] [ Form ] หัว section ใน ER Triage / Physician Note สีขาวและชื่อไม่ตรงกับชื่อฟอร์มใน preset
- Environment: Dev-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ฟอร์มคัดกรอง ER: หัว section การจำแนกผู้ป่วย / ER Arrival / งูกัด / สัตว์กัด / Vital signs — สไตล์เหมือน MEWS และชื่อหัว
- ER Physician Note โหมด Trauma และ Non-Trauma: หัว section การจำแนกผู้ป่วย / Vital signs / Trauma Primary Survey / Physical examination — สไตล์เหมือน MEWS และชื่อหัว
- เส้นใต้หัว section ตอนเปิด / หุบ

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- การ์ดบั๊กไม่มีหัวข้อ AC — ใช้หัวข้อ "Expected" แทน · นอก scope: ให้ preset เก็บ layout / กลุ่ม / system block และหน้า setting form (ตามการ์ด)
```

---

## TS-SBH-4127-HPY - หัว section ใน ER Triage และ ER Physician Note ใช้สไตล์เดียวกับ MEWS และชื่อตาม preset

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4127-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ฟอร์มคัดกรอง ER / ER Physician Note
- Requirement ที่อ้างอิง: SBH-4127 — [ER] [ Form ] หัว section ใน ER Triage / Physician Note สีขาวและชื่อไม่ตรงกับชื่อฟอร์มใน preset

วัตถุประสงค์
- ยืนยันว่าหัว section ทุกตัวใน ER Triage และ ER Physician Note (ทั้งโหมด Trauma / Non-Trauma) เป็นหัวสีเทาแบบเดียวกับ MEWS · section ฟอร์มเดียวใช้ชื่อฟอร์มจาก preset · section กลุ่มคงชื่อเดิม

ขอบเขต Requirement
- Expected ข้อ 1–3
- Section ที่หัวเป็นสีขาวตามการ์ด (ER Triage 5 · ER Physician Note 4)

ความเสี่ยง
- หน้าจอไม่สม่ำเสมอ ผู้ใช้แยกไม่ออกว่าหัวไหนเป็น section
- ชื่อหัวไม่ตรงกับชื่อฟอร์มใน preset ทำให้ตั้งค่า / อ้างอิงฟอร์มผิดตัว
- แก้ section ฟอร์มเดียวแล้วชื่อกลุ่ม (การจำแนกผู้ป่วย / ER Arrival / Physical examination) เปลี่ยนตามไปด้วย

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-4127-001 - ตรวจสอบหัว section ในฟอร์มคัดกรอง ER ใช้สไตล์เดียวกับ MEWS

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ที่ฟอร์มคัดกรอง ER เลือกประเภท Trauma > ติ๊กคัดกรองพิเศษ ถูกงูกัด และ ถูกสัตว์กัด
3. เลื่อนดูหัว section การจำแนกผู้ป่วย / ER Arrival / คัดกรองผู้ป่วยถูกงูกัด / คัดกรองผู้ป่วยถูกสัตว์กัด / Vital signs
4. เทียบกับหัว section MEWS ในฟอร์มเดียวกัน

## Expected Result
หัวทั้ง 5 section พื้นสีเทาเหมือนหัว MEWS · ขนาดและน้ำหนัก font เท่าหัว MEWS · ไม่มี section ไหนหัวสีขาว

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 1 + ข้อ 3 (หัวสีเทาของ section กลุ่ม) · ไม่ต้องกดบันทึก
```

### TC-SBH-4127-002 - ตรวจสอบหัว section คัดกรองผู้ป่วยถูกงูกัดแสดงชื่อฟอร์มตาม preset

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ที่ฟอร์มคัดกรอง ER เลือกประเภท Trauma > ติ๊กคัดกรองพิเศษ ถูกงูกัด
3. ดูหัว section ของฟอร์มงูกัด

## Expected Result
หัว section แสดงชื่อฟอร์มงูกัดตาม preset (Test Data: ชื่อฟอร์มใน preset) · ไม่มีหัวซ้อน 2 ชั้น (หัวการ์ด + หัวฟอร์ม)

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 2 · ชื่อฟอร์มใน preset ต้องยืนยันก่อนรัน (Requirement gap)
```

### TC-SBH-4127-003 - ตรวจสอบหัว section คัดกรองผู้ป่วยถูกสัตว์กัดแสดงชื่อฟอร์มตาม preset

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ที่ฟอร์มคัดกรอง ER เลือกประเภท Trauma > ติ๊กคัดกรองพิเศษ ถูกสัตว์กัด
3. ดูหัว section ของฟอร์มสัตว์กัด

## Expected Result
หัว section แสดงชื่อฟอร์มสัตว์กัดตาม preset (Test Data: ชื่อฟอร์มใน preset) · ไม่มีหัวซ้อน 2 ชั้น (หัวการ์ด + หัวฟอร์ม)

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 2 · ชื่อฟอร์มใน preset ต้องยืนยันก่อนรัน (Requirement gap)
```

### TC-SBH-4127-004 - ตรวจสอบหัว section Vital signs ในฟอร์มคัดกรอง ER แสดงชื่อฟอร์มตาม preset

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-004
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. เลื่อนไปที่ section Vital signs ในฟอร์มคัดกรอง ER
3. ดูหัว section

## Expected Result
หัว section แสดงชื่อฟอร์ม Vital signs ตาม preset (Test Data: ชื่อฟอร์มใน preset) · ไม่มีหัวซ้อน 2 ชั้น (หัวการ์ด + หัวฟอร์ม)

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 2 · ชื่อฟอร์มใน preset ต้องยืนยันก่อนรัน (Requirement gap)
```

### TC-SBH-4127-005 - ตรวจสอบหัว section การจำแนกผู้ป่วยและ ER Arrival ในฟอร์มคัดกรอง ER คงชื่อกลุ่มเดิม

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-005
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ดูหัว section การจำแนกผู้ป่วย และรายการด้านใน
3. ดูหัว section ER Arrival และรายการด้านใน

## Expected Result
หัว section ยังเป็น "การจำแนกผู้ป่วย" และ "ER Arrival" ตามเดิม (ไม่เปลี่ยนเป็นชื่อฟอร์มย่อยตัวใดตัวหนึ่ง) · รายการด้านในครบเหมือนเดิม

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 3
```

### TC-SBH-4127-006 - ตรวจสอบหัว section ใน ER Physician Note โหมด Trauma ใช้สไตล์เดียวกับ MEWS

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-006
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER B (คัดกรองแล้ว ประเภท Trauma)
2. รอแผงขวา ER Physician Note โหลดครบ
3. เลื่อนดูหัว section การจำแนกผู้ป่วย / Vital signs / Trauma Primary Survey / Physical examination และหัว section อื่นในแผง
4. เทียบกับหัว section MEWS ในแผงเดียวกัน

## Expected Result
หัวทุก section ที่เห็นในแผง (รวม 4 section ตามการ์ด) พื้นสีเทาเหมือนหัว MEWS · ขนาดและน้ำหนัก font เท่าหัว MEWS · ไม่มี section ไหนหัวสีขาว

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 1 + ข้อ 3 · ดูอย่างเดียว ไม่คลิกในฟอร์ม (คลิกครั้งแรก = บันทึก "แพทย์เริ่มการรักษา")
```

### TC-SBH-4127-007 - ตรวจสอบหัว section Vital signs ใน ER Physician Note แสดงชื่อฟอร์มตาม preset

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-007
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER B (คัดกรองแล้ว ประเภท Trauma)
2. รอแผงขวา ER Physician Note โหลดครบ > เลื่อนไปที่ section Vital signs
3. ดูหัว section

## Expected Result
หัว section แสดงชื่อฟอร์ม Vital signs ตาม preset (Test Data: ชื่อฟอร์มใน preset) · ไม่มีหัวซ้อน 2 ชั้น (หัวการ์ด + หัวฟอร์ม)

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 2 · ชื่อฟอร์มใน preset ต้องยืนยันก่อนรัน (Requirement gap)
```

### TC-SBH-4127-008 - ตรวจสอบหัว section Trauma Primary Survey ใน ER Physician Note แสดงชื่อฟอร์มตาม preset

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-008
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER B (คัดกรองแล้ว ประเภท Trauma)
2. รอแผงขวา ER Physician Note โหลดครบ > เลื่อนไปที่ section Trauma Primary Survey
3. ดูหัว section

## Expected Result
หัว section แสดงชื่อฟอร์ม Trauma Primary Survey ตาม preset (Test Data: ชื่อฟอร์มใน preset) · ไม่มีหัวซ้อน 2 ชั้น (หัวการ์ด + หัวฟอร์ม)

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 2 · ชื่อฟอร์มใน preset ต้องยืนยันก่อนรัน (Requirement gap)
```

### TC-SBH-4127-009 - ตรวจสอบหัว section การจำแนกผู้ป่วยและ Physical examination ใน ER Physician Note คงชื่อกลุ่มเดิม

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-009
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER B (คัดกรองแล้ว ประเภท Trauma)
2. รอแผงขวา ER Physician Note โหลดครบ
3. ดูหัว section การจำแนกผู้ป่วย และรายการด้านใน
4. ดูหัว section Physical examination และรายการด้านใน

## Expected Result
หัว section ยังเป็น "การจำแนกผู้ป่วย" และ "Physical examination" ตามเดิม (ไม่เปลี่ยนเป็นชื่อฟอร์มย่อยตัวใดตัวหนึ่ง) · รายการด้านในครบเหมือนเดิม

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 3
```

### TC-SBH-4127-010 - ตรวจสอบหัว section ใน ER Physician Note โหมด Non-Trauma ใช้สไตล์เดียวกับ MEWS

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-010
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER C (คัดกรองแล้ว ประเภท Non-Trauma)
2. รอแผงขวา ER Physician Note โหลดครบ
3. เลื่อนดูหัว section การจำแนกผู้ป่วย / Vital signs / Physical examination และหัว section อื่นในแผง
4. เทียบกับหัว section MEWS ในแผงเดียวกัน

## Expected Result
หัวทุก section ที่เห็นในแผงพื้นสีเทาเหมือนหัว MEWS · ขนาดและน้ำหนัก font เท่าหัว MEWS · ไม่มี section ไหนหัวสีขาว

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 1 ("หัวทุก section") · โหมด Non-Trauma ใช้ layout คนละชุดกับ Trauma (er-physician / er-physician-trauma) · ดูอย่างเดียว ไม่คลิกในฟอร์ม
```

---

## TS-SBH-4127-EDG - เส้นใต้หัว section ตามสถานะเปิด / หุบ

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4127-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — ER Physician Note
- Requirement ที่อ้างอิง: SBH-4127 — [ER] [ Form ] หัว section ใน ER Triage / Physician Note สีขาวและชื่อไม่ตรงกับชื่อฟอร์มใน preset

วัตถุประสงค์
- ยืนยันว่าเส้นใต้หัว section ขึ้นเฉพาะตอนเปิด และหัวยังเป็นสีเทาทั้งตอนเปิดและหุบ

ขอบเขต Requirement
- Expected ข้อ 1 ("เส้นใต้หัวเมื่อเปิด")

ความเสี่ยง
- หัวการ์ดที่เปลี่ยนสไตล์แล้วกดหุบ / กางไม่ได้ หรือเส้นใต้หัวค้างตอนหุบ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- เทคนิค: State Transition — หัว section หุบ → เปิด → หุบ
```

### TC-SBH-4127-011 - ตรวจสอบเส้นใต้หัว section แสดงเฉพาะตอนเปิดและหายเมื่อหุบ

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4127-011
Case Type: Edge
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER B (คัดกรองแล้ว ประเภท Trauma)
2. รอแผงขวา ER Physician Note โหลดครบ > เลื่อนไปที่ section Trauma Primary Survey (หุบไว้ตั้งต้น) > ดูหัว section
3. กดหัว section Trauma Primary Survey ให้เปิด > ดูหัว section
4. กดหัว section อีกครั้งให้หุบ > ดูหัว section

## Expected Result
ขั้นที่ 2 (หุบ) ไม่มีเส้นใต้หัว · ขั้นที่ 3 (เปิด) มีเส้นใต้หัวเหมือนหัว MEWS ตอนเปิด · ขั้นที่ 4 (หุบ) เส้นหาย · หัวพื้นสีเทาทั้ง 3 ขั้น

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: Expected ข้อ 1 · กดหัว section = เริ่มกรอกฟอร์มแพทย์ (บันทึก "แพทย์เริ่มการรักษา") ใช้ผู้ป่วย AUTO เท่านั้น · รัน TC นี้หลัง 006–009
```
