# Draft Test Structure — SBH-4456 [EMR] [ Capture and Insert picture ]

> สถานะ: **สร้างใน Linear แล้ว 17 ใบ** (30 พ.ย. 2026 · ผู้ใช้ตอบ "สร้างได้ assign ผม") — EXE SBH-4509 · HPY SBH-4510 · UHP SBH-4511 · EDG SBH-4512 · TC 001–013 = SBH-4513–4525 · สร้างด้วยบัญชี Neranchara · Assignee Suchat
> - ผู้ใช้สั่ง **สร้างแยก ไม่รวมกับชุดเดิม** → ชุดนี้ = EXE 1 + Scenario 3 + TC 13 (001–013) = **17 ใบ** อยู่ใต้ SBH-4456 ไม่แก้การ์ดเดิม
> - "ชุดเดิม" = EXE SBH-4460 + TC 001–018 ของ Thanadon (Modern) · ชุดนี้มีเฉพาะข้อที่ชุดเดิมยังไม่ครอบคลุม ไม่ทำซ้ำข้อเดิม
> - **ชื่อ EXE, Scenario ID และเลข TC 001–013 จะซ้ำกับชุดเดิม** (กฎตั้งชื่อให้เริ่ม 001 ใหม่ทุก EXE) แยกกันด้วยเลขการ์ด SBH และ EXE ที่เป็นการ์ดแม่
> - แบ่งเป็น HPY 8 · UHP 3 · EDG 2 · ทุกข้อเป็นข้อที่จะทดสอบจริง
> - ชื่อ TC ไม่มี `[Required]` นำหน้า และ body ใช้รูปแบบ SBH-1972 ตามที่ผู้ใช้กำหนด (ชุดเดิม 18 ใบมี tag และใช้ body อีกรูปแบบ)
> - Run Type CT · Version V2.10.0 (ตามชื่อ PR cortex-form 537 และตรงกับชุดเดิม · การ์ดไม่ผูก Cycle จึงต้องยืนยัน Run Type) · Assignee: Suchat · Project: UAT#2 OPD EMR CPOE
> - **ผู้ใช้ยืนยันแล้ว:** Run Type CT · Env SBH Dev / SBH Prod · QA Module และ Sub-module · สร้างด้วยบัญชี Neranchara
> - ยังไม่ได้สำรวจหน้าจอจริง

Requirement: SBH-4456 — [EMR] [ Capture and Insert picture ]
URL: https://linear.app/cortexcloud/issue/SBH-4456/emr-capture-and-insert-picture
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Medium · State: Ready for Testing
Assignee: Thanadon (Modern) · สร้างโดย Natthaphat(MOD) 30 พ.ย. 2026 · Labels: Natthaphat ( MOD ) 🙈, Orthopedics Clinic
การ์ดที่เกี่ยวข้อง: SBH-4371 (New Physical Exam) · SBH-4402 (Validate กุมารเวช)
PR: emr-form-builder 133 (ฝั่ง ER — อ่าน PR ตรงไม่ได้ ใช้ข้อมูลจากคอมเมนต์) · cortex-form 537 (ฝั่ง OPD Note `sbh_general_opd_note_v2`)

AC (ตามการ์ด)
1. camera ถ่ายรูป และ รูปแปะที่ PE
2. Insert รูปได้ และ รูปแปะที่ PE
3. ที่ Physical Exam ของ
   1. ER
   2. OPD Note (ส่วนกลาง)

## ชุดเดิมครอบคลุมแค่ไหน (เลขที่ไม่มีลูกศร = TC ของชุดเดิม · เลขหลังลูกศร = TC ของชุดนี้)

| สิ่งที่ตรวจ | ER | OPD Note |
|---|---|---|
| ปุ่มบน toolbar | 001 | 002 |
| แนบ PNG | 003 | **ขาด → 001** (มีแค่ข้อสังเกตในชุดเดิม 002) |
| แนบ JPEG | 004 | **ขาด → 002** |
| dialog กล้อง / ยกเลิก / Escape / อยู่บนสุด | 005, 008, 009, 016 | ไม่เพิ่ม (ดูหัวข้อ "ข้อที่ไม่ใส่") |
| ถ่ายรูปแล้วรูปแปะที่ PE | 006 (กล้องจำลอง) | **ขาด → 003** (มีแค่ข้อสังเกตในชุดเดิม 002 · กล้องจำลอง) |
| บันทึกแล้วเปิดใหม่ — รูปแนบ | 007 | **ขาด → 004** |
| บันทึกแล้วเปิดใหม่ — รูปจากกล้อง | **ขาด → 006** | **ขาด → 005** |
| ฟอร์ม ER Trauma | **ชุดเดิมไม่ได้ระบุ → 007, 008** | - |
| ไฟล์ผิดชนิด / เกิน 1MB / ไม่อนุญาตกล้อง | 010, 011, 012 | **ขาด → 009, 010, 011** |
| ขนาด 1MB พอดี | 013 | ไม่เพิ่ม (ดูหัวข้อ "ข้อที่ไม่ใส่") |
| หลายรูปตามลำดับ | 014 | **ขาด → 012** |
| อ่านอย่างเดียว | 015 | **ขาด → 013** |
| Unit test | 017, 018 (Not Test) | - |

เหตุผลที่ต้องแยก OPD: OPD Note ใช้ editor ของ cortex-form ซึ่งเป็นโค้ดคนละชุดกับ ER ผล ER จึงใช้แทน OPD ไม่ได้ (ชุดเดิม 002 รอบแรกไม่ผ่านเพราะเหตุนี้) · PR 537 ไม่ได้ติ๊ก Manual test และเขียนว่ายังไม่ได้ทดสอบกล้องกับเครื่องจริง

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แทรกรูปไฟล์ PNG จากเครื่องลงใน Physical Examination ของ OPD Note | รูป PNG แสดงในช่อง Physical Examination ของ OPD Note |
| 002 | HPY | แทรกรูปไฟล์ JPEG จากเครื่องลงใน Physical Examination ของ OPD Note | รูป JPEG แสดงในช่อง Physical Examination ของ OPD Note |
| 003 | HPY | แทรกรูปที่ถ่ายจากกล้องลงใน Physical Examination ของ OPD Note | รูปที่ถ่ายแสดงในช่อง Physical Examination ของ OPD Note |
| 004 | HPY | บันทึก OPD Note ที่มีรูปแนบจากเครื่องแล้วเปิดใหม่ยังแสดงรูปเดิม | รูปที่แนบจากเครื่องยังแสดงใน Physical Examination หลังเปิด OPD Note ใหม่ |
| 005 | HPY | บันทึก OPD Note ที่มีรูปจากกล้องแล้วเปิดใหม่ยังแสดงรูปเดิม | รูปที่ถ่ายจากกล้องยังแสดงใน Physical Examination หลังเปิด OPD Note ใหม่ |
| 006 | HPY | บันทึก ER Physician Note ที่มีรูปจากกล้องแล้วเปิดใหม่ยังแสดงรูปเดิม | รูปที่ถ่ายจากกล้องยังแสดงใน Physical Examination หลังเปิด ER Physician Note ใหม่ |
| 007 | HPY | แทรกรูปจากเครื่องลงใน Physical Examination ของ ER Physician Note แบบ Trauma | รูปแสดงในช่อง Physical examination general ของ ER Physician Note แบบ Trauma |
| 008 | HPY | แทรกรูปที่ถ่ายจากกล้องลงใน Physical Examination ของ ER Physician Note แบบ Trauma | รูปที่ถ่ายแสดงในช่อง Physical examination general ของ ER Physician Note แบบ Trauma |
| 009 | UHP | แจ้งเตือนเมื่อแนบไฟล์ที่ไม่ใช่ PNG หรือ JPEG ใน OPD Note | แสดงข้อความ "รองรับเฉพาะไฟล์ PNG หรือ JPEG" · ไม่แทรกรูปลงใน Physical Examination |
| 010 | UHP | แจ้งเตือนเมื่อแนบรูปขนาดเกิน 1MB ใน OPD Note | แสดงข้อความ "ขนาดไฟล์เกิน 1MB" · ไม่แทรกรูปลงใน Physical Examination |
| 011 | UHP | แจ้งเตือนเมื่อไม่ได้รับอนุญาตให้ใช้กล้องใน OPD Note | แสดงข้อความ "ไม่สามารถใช้กล้องได้หรือไม่ได้รับอนุญาตให้ใช้กล้อง กรุณาตรวจสอบแล้วลองใหม่" · ไม่แทรกรูปลงใน Physical Examination |
| 012 | EDG | แทรกหลายรูปพร้อมกันใน OPD Note เรียงตามลำดับที่เลือก | รูปทั้ง 2 ไฟล์แสดงใน Physical Examination ของ OPD Note ตามลำดับที่เลือก |
| 013 | EDG | ซ่อนปุ่มแนบรูปและถ่ายรูปเมื่อ OPD Note เป็นแบบอ่านอย่างเดียว | ไม่แสดงปุ่ม แนบรูป และ ถ่ายรูป |

## ก่อนรันต้องรู้

- **SBH Prod:** SBH-4505 (ER Physician Note บันทึกไม่ได้) ยังเป็น Waiting for Fixing Bugs → **TC-006 ยังรันบน Prod ไม่ได้** · ไฟล์ที่ตอบ 404 (`er-physical-examination-system-v1.js`) ตรงกับที่ Thanadon พบบน SBH Dev แล้วแก้โดยเอา slot ออกจาก preset 49 · คอมเมนต์ระบุว่า Prod ต้องแก้ preset แบบเดียวกันก่อน deploy
- ยังไม่มีหลักฐานว่า Dev-X และ SBH Prod มีฟีเจอร์นี้แล้ว (คอมเมนต์ยืนยันเฉพาะ SBH Dev)
- TC-003, 005, 006, 008 ต้องมีกล้องจริง กล้องจำลองของ Playwright ใช้แทนไม่ได้
- ต้องมีผู้ป่วย OPD, ER และ ER Trauma ที่ Visit เปิดอยู่ · TC-013 ใช้ OPD Note ที่บันทึกแล้วจาก TC-004 หรือ 005 ได้

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- **iPad:** SBH-4402 ข้อ 5 "สามารถเพิ่มรูปได้ใน Ipad" ลิงก์มาที่การ์ดนี้ และมีข้อย่อย "To be Check → การใช้งานบน Ipad" แต่ AC ของ SBH-4456 ไม่ได้เขียนถึง iPad — อยู่ในขอบเขตการ์ดนี้หรือไม่
- "OPD Note (ส่วนกลาง)" หมายถึงฟอร์ม `sbh_general_opd_note_v2` ฟอร์มเดียว หรือรวมฟอร์ม OPD เฉพาะคลินิก (การ์ดติด label Orthopedics Clinic)
- รูปใน PE ต้องแสดงที่ ER Summary, ประวัติการรักษา และเอกสารพิมพ์ / PDF ด้วยหรือไม่
- รูปต้องแทรกตรงตำแหน่ง cursor หรือท้ายข้อความ (PR 537 ระบุเฉพาะกรณียังไม่เคยคลิกใน editor = ต่อท้าย) · ลบหรือย่อ / ขยายรูปได้หรือไม่

**validation**
- AC ไม่ได้กำหนดชนิดไฟล์และขนาดสูงสุด (PNG / JPEG ไม่เกิน 1MB มาจากคอมเมนต์ผู้พัฒนา) — รูปจากกล้องมือถือ / iPad มักใหญ่กว่า 1MB เกณฑ์นี้ใช้งานจริงได้หรือไม่ · รองรับ HEIC หรือไม่
- จำนวนรูปสูงสุดต่อ 1 Note

**error handling**
- ไฟล์ใกล้ 1MB: ชุดเดิม 013 (SBH-4476) ได้ HTTP 413 และข้อความ "อัพโหลดไฟล์ล้มเหลว:" ไม่มีเหตุผลต่อท้าย · คอมเมนต์สรุปว่า Failed แต่การ์ด TC เปลี่ยนจาก Failed เป็น Won't do (30/11/2569 17:39) โดยไม่มีคอมเมนต์อธิบายในการ์ด TC และค้นไม่พบการ์ดบั๊ก — ทีมยอมรับข้อจำกัดนี้หรือไม่
- เน็ตหลุดหรือ upload ล้มเหลวระหว่างแนบ / ถ่ายรูป ต้องแสดงอะไร

**permission / role**
- นอกจากแพทย์ role ไหนแนบหรือถ่ายรูปได้ · ใครเปิดดูรูปได้

**edge cases**
- แก้ไข Note ที่บันทึกรูปไว้แล้ว เพิ่มรูปใหม่แล้วบันทึกซ้ำ รูปเดิมต้องยังอยู่หรือไม่ (การ์ดไม่ได้ระบุ)
- เครื่องไม่มีกล้อง หรือโปรแกรมอื่นใช้กล้องอยู่ ใช้ข้อความเดียวกับกรณีไม่อนุญาตหรือไม่

## ข้อที่ไม่ใส่

- dialog กล้องบน OPD (แสดงภาพ / ยกเลิก / Escape / อยู่บนสุด): ไม่ทำ TC แยก เส้นทางหลักของ dialog อยู่ใน TC-003 ของชุดนี้ ส่วนยกเลิก / Escape / อยู่บนสุดของ OPD **จะไม่มี TC**
- ขนาด 1MB พอดีบน OPD: รอคำตอบเรื่องชุดเดิม 013 (SBH-4476) ก่อน
- ปุ่มถ่ายรูปกดไม่ได้จนกว่าภาพพร้อม และขนาดรูป 640x480: เป็น Unit test (ชุดเดิม 017, 018)
- ฟอร์ม NUH ไม่ควรมีปุ่มนี้: อยู่นอกขอบเขต SBH และ PR 537 มี unit test กันไว้

---

# EXE — SBH-4456

## EXE - CT - V2.10.0  (SBH-4509 · parent: SBH-4456 · ใบใหม่ แยกจาก SBH-4460)

Status: Ready for Testing · Labels: requirement labels (Natthaphat ( MOD ) 🙈, Orthopedics Clinic) + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: OPD / ER — Physical Examination
- Requirement ที่อ้างอิง: SBH-4456 — [EMR] [ Capture and Insert picture ]
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- การแนบรูป ถ่ายรูป และบันทึกรูปใน Physical Examination ของ OPD Note
- การบันทึกรูปจากกล้องใน ER Physician Note และการแทรกรูปใน ER Physician Note แบบ Trauma
- ข้อความแจ้งเตือน ลำดับรูป และโหมดอ่านอย่างเดียวของ OPD Note

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- ชุดนี้แยกจาก EXE `SBH-4460` และมีเฉพาะข้อที่ `SBH-4460` ยังไม่ครอบคลุม
```

# Scenario และ Test Case

## TS-SBH-4456-HPY - บันทึกรูปใน Physical Examination ของ OPD Note และ ER Physician Note สำเร็จ

การ์ด: SBH-4510 · parent: SBH-4509 · Status: Ready for Testing · Labels: requirement labels (Natthaphat ( MOD ) 🙈, Orthopedics Clinic) + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4456-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / ER — Physical Examination
- Requirement ที่อ้างอิง: SBH-4456 — [EMR] [ Capture and Insert picture ]

วัตถุประสงค์
- ยืนยันว่าแพทย์แนบรูปและถ่ายรูปลงใน Physical Examination ได้ และรูปยังอยู่หลังบันทึก

ขอบเขต Requirement
- AC ข้อ 1 และ 2 ใน OPD Note (AC ข้อ 3.2)
- AC ข้อ 1 และ 2 ใน ER Physician Note แบบ Trauma และการบันทึกรูปจากกล้องใน ER Physician Note (AC ข้อ 3.1)

ความเสี่ยง
- OPD Note ใช้โค้ดคนละชุดกับ ER รูปจึงอาจแทรกหรือบันทึกไม่ได้แม้ฝั่ง ER ผ่าน
- รูปจากกล้องหายหลังเปิด Note ใหม่

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4456-001 - แทรกรูปไฟล์ PNG จากเครื่องลงใน Physical Examination ของ OPD Note

การ์ด: SBH-4513 · Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. กดปุ่ม แนบรูป
3. เลือกไฟล์ PNG ขนาดน้อยกว่า 1MB

## Expected Result
รูป PNG แสดงในช่อง Physical Examination ของ OPD Note

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 + 3.2 · เทคนิค: EP — กลุ่มชนิดไฟล์ที่รองรับ (PNG)
```

### TC-SBH-4456-002 - แทรกรูปไฟล์ JPEG จากเครื่องลงใน Physical Examination ของ OPD Note

การ์ด: SBH-4514 · Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. กดปุ่ม แนบรูป
3. เลือกไฟล์ JPEG ขนาดน้อยกว่า 1MB

## Expected Result
รูป JPEG แสดงในช่อง Physical Examination ของ OPD Note

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 + 3.2 · เทคนิค: EP — กลุ่มชนิดไฟล์ที่รองรับ (JPEG)
```

### TC-SBH-4456-003 - แทรกรูปที่ถ่ายจากกล้องลงใน Physical Examination ของ OPD Note

การ์ด: SBH-4515 · Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. อนุญาตให้ browser ใช้กล้อง (ใช้กล้องจริงของเครื่อง)
3. กดปุ่ม ถ่ายรูป > รอภาพจากกล้องแสดง
4. กดปุ่ม ถ่ายรูป ใน dialog

## Expected Result
รูปที่ถ่ายแสดงในช่อง Physical Examination ของ OPD Note

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 + 3.2 · ใช้กล้องจริงตามที่ผู้พัฒนาฝากทดสอบในคอมเมนต์ 30/11/2569
```

### TC-SBH-4456-004 - บันทึก OPD Note ที่มีรูปแนบจากเครื่องแล้วเปิดใหม่ยังแสดงรูปเดิม

การ์ด: SBH-4516 · Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. แนบรูป PNG ขนาดน้อยกว่า 1MB ลงใน Physical Examination
3. กรอกข้อมูลที่บังคับให้ครบ > กดบันทึก OPD Note
4. โหลดหน้าใหม่ > เปิด OPD Note เดิม

## Expected Result
รูปที่แนบจากเครื่องยังแสดงใน Physical Examination หลังเปิด OPD Note ใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 + 3.2 · คอมเมนต์ผู้พัฒนา "บันทึก note แล้วเปิดใหม่ รูปยังแสดงอยู่"
```

### TC-SBH-4456-005 - บันทึก OPD Note ที่มีรูปจากกล้องแล้วเปิดใหม่ยังแสดงรูปเดิม

การ์ด: SBH-4517 · Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. อนุญาตให้ browser ใช้กล้อง (ใช้กล้องจริงของเครื่อง)
3. กดปุ่ม ถ่ายรูป > ถ่ายรูปลงใน Physical Examination
4. กรอกข้อมูลที่บังคับให้ครบ > กดบันทึก OPD Note
5. โหลดหน้าใหม่ > เปิด OPD Note เดิม

## Expected Result
รูปที่ถ่ายจากกล้องยังแสดงใน Physical Examination หลังเปิด OPD Note ใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 + 3.2 · ใช้กล้องจริงตามที่ผู้พัฒนาฝากทดสอบในคอมเมนต์ 30/11/2569
```

### TC-SBH-4456-006 - บันทึก ER Physician Note ที่มีรูปจากกล้องแล้วเปิดใหม่ยังแสดงรูปเดิม

การ์ด: SBH-4518 · Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด ER Physician Note ของผู้ป่วยที่มี ER Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical examination general
2. อนุญาตให้ browser ใช้กล้อง (ใช้กล้องจริงของเครื่อง)
3. กดปุ่ม ถ่ายรูป > ถ่ายรูปลงใน Physical examination general
4. กรอกข้อมูลที่บังคับให้ครบ (เลือก ER diagnosis) > กดบันทึก ER Physician Note
5. โหลดหน้าใหม่ > เปิด ER Physician Note เดิม

## Expected Result
รูปที่ถ่ายจากกล้องยังแสดงใน Physical Examination หลังเปิด ER Physician Note ใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 + 3.1 · `SBH-4470` (EXE `SBH-4460`) ทดสอบเฉพาะรูปแนบจากเครื่อง · ใช้กล้องจริงตามที่ผู้พัฒนาฝากทดสอบในคอมเมนต์ 30/11/2569
```

### TC-SBH-4456-007 - แทรกรูปจากเครื่องลงใน Physical Examination ของ ER Physician Note แบบ Trauma

การ์ด: SBH-4519 · Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด ER Physician Note แบบ Trauma ของผู้ป่วยที่มี ER Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical examination general
2. กดปุ่ม แนบรูป
3. เลือกไฟล์ PNG ขนาดน้อยกว่า 1MB

## Expected Result
รูปแสดงในช่อง Physical examination general ของ ER Physician Note แบบ Trauma

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 + 3.1 · TC ใน EXE `SBH-4460` ไม่ได้ระบุว่าใช้ฟอร์ม Trauma หรือ Non-Trauma
```

### TC-SBH-4456-008 - แทรกรูปที่ถ่ายจากกล้องลงใน Physical Examination ของ ER Physician Note แบบ Trauma

การ์ด: SBH-4520 · Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด ER Physician Note แบบ Trauma ของผู้ป่วยที่มี ER Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical examination general
2. อนุญาตให้ browser ใช้กล้อง (ใช้กล้องจริงของเครื่อง)
3. กดปุ่ม ถ่ายรูป > รอภาพจากกล้องแสดง
4. กดปุ่ม ถ่ายรูป ใน dialog

## Expected Result
รูปที่ถ่ายแสดงในช่อง Physical examination general ของ ER Physician Note แบบ Trauma

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 + 3.1 · TC ใน EXE `SBH-4460` ไม่ได้ระบุว่าใช้ฟอร์ม Trauma หรือ Non-Trauma · ใช้กล้องจริงตามที่ผู้พัฒนาฝากทดสอบในคอมเมนต์ 30/11/2569
```

## TS-SBH-4456-UHP - ไฟล์ไม่ผ่านเงื่อนไขหรือใช้กล้องไม่ได้ใน OPD Note

การ์ด: SBH-4511 · parent: SBH-4509 · Status: Ready for Testing · Labels: requirement labels (Natthaphat ( MOD ) 🙈, Orthopedics Clinic) + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4456-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: OPD — OPD Note
- Requirement ที่อ้างอิง: SBH-4456 — [EMR] [ Capture and Insert picture ]

วัตถุประสงค์
- ยืนยันว่า OPD Note แจ้งเตือนและไม่แทรกรูปเมื่อไฟล์ไม่ผ่านเงื่อนไขหรือใช้กล้องไม่ได้

ขอบเขต Requirement
- ข้อจำกัดในคอมเมนต์ผู้พัฒนา: PNG / JPEG ไม่เกิน 1MB และข้อความเมื่อใช้กล้องไม่ได้
- AC ข้อ 3.2 (OPD Note)

ความเสี่ยง
- ผู้ใช้ไม่รู้ว่ารูปไม่ถูกแทรกและบันทึก Note โดยไม่มีรูป

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4456-009 - แจ้งเตือนเมื่อแนบไฟล์ที่ไม่ใช่ PNG หรือ JPEG ใน OPD Note

การ์ด: SBH-4521 · Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-009
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. กดปุ่ม แนบรูป
3. เปลี่ยนตัวกรองไฟล์เป็น All files > เลือกไฟล์ GIF ขนาดน้อยกว่า 1MB

## Expected Result
- แสดงข้อความ "รองรับเฉพาะไฟล์ PNG หรือ JPEG"
- ไม่แทรกรูปลงใน Physical Examination

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ข้อจำกัดในคอมเมนต์ผู้พัฒนา + PR cortex-form 537 (reject non PNG/JPEG files) · เทคนิค: EP — กลุ่มชนิดไฟล์ที่ไม่รองรับ
```

### TC-SBH-4456-010 - แจ้งเตือนเมื่อแนบรูปขนาดเกิน 1MB ใน OPD Note

การ์ด: SBH-4522 · Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-010
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. กดปุ่ม แนบรูป
3. เลือกไฟล์ JPEG ขนาด 1,048,577 bytes (1MB + 1 byte)

## Expected Result
- แสดงข้อความ "ขนาดไฟล์เกิน 1MB"
- ไม่แทรกรูปลงใน Physical Examination

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ข้อจำกัดในคอมเมนต์ผู้พัฒนา · เทคนิค: BVA — ค่าที่เลยขอบบน 1MB · PR cortex-form 537 ไม่ได้เขียนเกณฑ์ขนาดไฟล์ไว้ ถ้าหน้าจอไม่ตรงให้ถามทีมก่อนสรุปว่าไม่ผ่าน
```

### TC-SBH-4456-011 - แจ้งเตือนเมื่อไม่ได้รับอนุญาตให้ใช้กล้องใน OPD Note

การ์ด: SBH-4523 · Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-011
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. ตั้งค่า browser ไม่อนุญาตให้ใช้กล้อง
3. กดปุ่ม ถ่ายรูป

## Expected Result
- แสดงข้อความ "ไม่สามารถใช้กล้องได้หรือไม่ได้รับอนุญาตให้ใช้กล้อง กรุณาตรวจสอบแล้วลองใหม่"
- ไม่แทรกรูปลงใน Physical Examination

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ข้อจำกัดในคอมเมนต์ผู้พัฒนา · ใช้การไม่อนุญาตกล้องจริงของ browser (`SBH-4475` ใน EXE `SBH-4460` จำลองด้วยสคริปต์)
```

## TS-SBH-4456-EDG - ลำดับรูปและโหมดอ่านอย่างเดียวของ OPD Note

การ์ด: SBH-4512 · parent: SBH-4509 · Status: Ready for Testing · Labels: requirement labels (Natthaphat ( MOD ) 🙈, Orthopedics Clinic) + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4456-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD — OPD Note
- Requirement ที่อ้างอิง: SBH-4456 — [EMR] [ Capture and Insert picture ]

วัตถุประสงค์
- ยืนยันลำดับรูปเมื่อเลือกหลายไฟล์ และการซ่อนปุ่มเมื่อ OPD Note เป็นแบบอ่านอย่างเดียว

ขอบเขต Requirement
- ลำดับรูปตามคอมเมนต์ผู้พัฒนาและ PR cortex-form 537
- การแสดงปุ่มตาม PR cortex-form 537
- AC ข้อ 3.2 (OPD Note)

ความเสี่ยง
- รูปสลับลำดับทำให้อ่านผลตรวจผิด
- มีปุ่มเพิ่มรูปใน OPD Note ที่เป็นแบบอ่านอย่างเดียว

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4456-012 - แทรกหลายรูปพร้อมกันใน OPD Note เรียงตามลำดับที่เลือก

การ์ด: SBH-4524 · Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-012
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ของผู้ป่วยที่มี OPD Visit เปิดอยู่ (โหมดแก้ไข) > ไปที่ช่อง Physical Examination
2. กดปุ่ม แนบรูป
3. เลือกไฟล์ PNG 2 ไฟล์พร้อมกันตามลำดับ (แต่ละไฟล์น้อยกว่า 1MB และแยกออกจากกันได้ด้วยตา)

## Expected Result
รูปทั้ง 2 ไฟล์แสดงใน Physical Examination ของ OPD Note ตามลำดับที่เลือก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: คอมเมนต์ผู้พัฒนา + PR cortex-form 537 (upload in pick order)
```

### TC-SBH-4456-013 - ซ่อนปุ่มแนบรูปและถ่ายรูปเมื่อ OPD Note เป็นแบบอ่านอย่างเดียว

การ์ด: SBH-4525 · Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : OPD + QA Sub-module / Feature : OPD Note & Pre-assessment + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4456-013
Case Type: Edge
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ > เปิด OPD Note ที่บันทึกแล้ว (แสดงแบบอ่านอย่างเดียว ยังไม่กดปุ่ม แก้ไข)
2. ดูช่อง Physical Examination

## Expected Result
ไม่แสดงปุ่ม แนบรูป และ ถ่ายรูป

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: PR cortex-form 537 (แสดงปุ่มเมื่อช่องไม่ถูก disabled) · เทคนิค: State Transition — สถานะอ่านอย่างเดียว
```
