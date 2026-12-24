# Draft Test Structure — SBH-5038

> สถานะ: **สร้างใน Linear แล้ว (22 ธ.ค. 2026) · รันบน SBH Dev แล้ว ผ่าน 11 / ไม่ผ่าน 2** — EXE SBH-5336 (`EXE - RT - V2.10.0`) → HPY SBH-5340 · EDG SBH-5341 (ห้ามสร้างซ้ำ)
>   - TC 001–011 = SBH-5355 – 5365 (เรียงตามเลข) · TC 012–013 = SBH-5366 / 5367 · ผ่าน = Done on dev-x · TC-004 / 007 = Failed (รอบนัดเริ่ม 02:00 เพิ่มลงตะกร้าไม่ได้ · ผู้ใช้ทดสอบมือบน SBH Prod ผ่าน · Comment ในการ์ดแม่แล้ว) · assign Suchat · สร้างด้วยบัญชี Suticha M. (ผู้ใช้ตอบ "สร้างตามที่แนะนำ")
> - การ์ดยังไม่มี Sub-Issue / EXE / TC เดิม (ก่อนสร้าง) · ไม่มี PR ผูก (dev แก้ด้วยการ seed master data)
> - การ์ดไม่มี Acceptance Criteria → ถือเป็น **Draft Coverage** สร้างจาก Expected Result + CSV กฎที่ dev แนบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (ตามชุดล่าสุด SBH-4653 / 4709)
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 13 = **16 ใบ** (HPY 11 · EDG 2)
> - **ผู้ใช้ยืนยันแล้ว:** Run Type RT · Env SBH Dev · QA Module : OPD · QA Sub-module / Feature : CPOE

Requirement: SBH-5038 — [Bug][OPD][Order Imaging] - สั่ง X-ray / US / CT ไม่ได้ทุกความเร่งด่วน "ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้"
URL: https://linear.app/cortexcloud/issue/SBH-5038
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: High · State: Testing · Cycle: ไม่มี
Labels: VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG
Assignee: Suchat Chancherngsilapakul → Scope / Version = V2.10.0 (จาก label)
Related: SBH-4649 (Canceled · CT รหัส RQ ยังไม่ตั้งหมวดรังสี) · SBH-2331 (On Hold · Order ล่วงหน้า Lab / Imaging)

สิ่งที่การ์ดกำหนด
1. Expected: ต้องสามารถสั่ง Order Imaging และเพิ่มลงตะกร้าได้ตามปกติ
2. Actual: XR / US / CT ทั้ง Routine / Urgent / Emergency ขึ้นแถบเหลือง · ปุ่ม วันนี้ / วันอื่น ถูกล็อก · กดเพิ่มลงตะกร้าขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"
3. Technical: `GET /cortex-api/imaging-order-rules` ตอบ allowToday / allowAppointment = false ทุกหมวด · โหมด Compact ขึ้นข้อความแดง "ข้อมูลที่ต้องระบุ: ความเร่งด่วนที่กฎอนุญาตให้สั่งตรวจรังสีรายการนี้"
4. Comment ของ dev (16 ธ.ค.): สาเหตุคือ master data `imaging_category_order_rule` ไม่มี / ไม่ครบ → seed บน **SBH Dev** สำเร็จ 18 กฎ · ข้าม 15 แถว (RF / NM / BMD / MR / MG ไม่มีใน master)

กฎจาก CSV ที่ dev แนบ (เฉพาะหมวดที่มีใน master ของ SBH Dev)

| หมวด | ความเร่งด่วน | วันนี้ | วันอื่น | ต้องเลือกตาราง | TC |
|---|---|---|---|---|---|
| XR | Routine | ได้ | ได้ (ดู gap 2) | ใช่ | 001 |
| XR | Urgent | ได้ | ได้ (ดู gap 2) | ไม่ | 002 |
| XR | Emergency | ได้ | ไม่ได้ | ไม่ | 003, 013 |
| CT | Routine | ไม่ได้ | ได้ | ใช่ | 004, 012 |
| CT | Urgent | ไม่ได้ | ได้ | ไม่ | 005 |
| CT | Emergency | ได้ | ไม่ได้ | ไม่ | 006 |
| US | Routine | ไม่ได้ | ได้ | ใช่ | 007 |
| US | Urgent | ไม่ได้ | ได้ | ไม่ | 008 |
| US | Emergency | ได้ | ไม่ได้ | ไม่ | 009 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | สั่ง XR ความเร่งด่วน Routine แบบวันนี้ เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "XR ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้ · รายการ IMG0000012 CHEST เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 002 | HPY | สั่ง XR ความเร่งด่วน Urgent แบบวันนี้ เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "XR ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้ · รายการ IMG0000012 CHEST เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 003 | HPY | สั่ง XR ความเร่งด่วน Emergency แบบวันนี้ เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "XR ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้ · รายการ IMG0000012 CHEST เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 004 | HPY | สั่ง CT ความเร่งด่วน Routine แบบวันอื่น เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "CT ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันอื่น" ได้ · รายการ IMG0000559 CT Chest without contrast เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 005 | HPY | สั่ง CT ความเร่งด่วน Urgent แบบวันอื่น เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "CT ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันอื่น" ได้ · รายการ IMG0000559 CT Chest without contrast เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 006 | HPY | สั่ง CT ความเร่งด่วน Emergency แบบวันนี้ เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "CT ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้ · รายการ IMG0000559 CT Chest without contrast เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 007 | HPY | สั่ง US ความเร่งด่วน Routine แบบวันอื่น เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "US ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันอื่น" ได้ · รายการ IMG0000499 US : Lower abdomen/Pelvis เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 008 | HPY | สั่ง US ความเร่งด่วน Urgent แบบวันอื่น เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "US ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันอื่น" ได้ · รายการ IMG0000499 US : Lower abdomen/Pelvis เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 009 | HPY | สั่ง US ความเร่งด่วน Emergency แบบวันนี้ เพิ่มลงตะกร้าได้ | ไม่ขึ้นแถบเหลือง "US ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้ · รายการ IMG0000499 US : Lower abdomen/Pelvis เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" |
| 010 | HPY | ส่งคำสั่ง Imaging จากตะกร้าได้สำเร็จ | ส่งคำสั่งสำเร็จ · รายการ IMG0000012 CHEST แสดงเป็นคำสั่งที่ส่งแล้วใน Visit นี้ |
| 011 | HPY | เลือกรายการ Imaging ในโหมด Compact ไม่ขึ้นข้อความว่าไม่มีความเร่งด่วนที่กฎอนุญาต | รายการอยู่ในตะกร้า และไม่มีข้อความแดง "ข้อมูลที่ต้องระบุ: ความเร่งด่วนที่กฎอนุญาตให้สั่งตรวจรังสีรายการนี้" |
| 012 | EDG | ตรวจสอบ CT ความเร่งด่วน Routine เลือกประเภทวันนี้ไม่ได้ | ปุ่ม "วันนี้" ถูกล็อก กดเลือกไม่ได้ |
| 013 | EDG | ตรวจสอบ XR ความเร่งด่วน Emergency เลือกประเภทวันอื่นไม่ได้ | ปุ่ม "วันอื่น" ถูกล็อก กดเลือกไม่ได้ |

| ข้อในการ์ด | TC |
|---|---|
| สั่ง Order Imaging และเพิ่มลงตะกร้าได้ (3 หมวด × 3 ความเร่งด่วน) | 001–009 |
| สั่ง Order Imaging ได้ตามปกติ (ส่งคำสั่ง) | 010 |
| โหมด Compact ขึ้นข้อความแดง | 011 |
| กฎรายช่องใน CSV ของ dev | 012, 013 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- บัญชี User1 (Super_User) ตามการ์ด
- ผู้ป่วย OPD ทดสอบ 1 รายที่ Visit เปิดอยู่ (คลินิกอายุรกรรมโรคทั่วไป ตามการ์ด) ใช้ต่อกันได้ทุก TC · ลบรายการออกจากตะกร้าก่อนเริ่ม TC ถัดไป · ส่งคำสั่งจริงเฉพาะ TC-010
- รายการตรวจตามการ์ด: XR IMG0000012 CHEST · CT IMG0000559 CT Chest without contrast · US IMG0000499 US : Lower abdomen/Pelvis
- TC 004 / 007 ต้องมีตารางห้องตรวจ CT / US ที่มีช่วงว่างบน SBH Dev (ยังไม่ได้ตรวจว่ามี)

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: อีก 5 หมวดที่การ์ดระบุว่าสั่งไม่ได้เหมือนกัน (**MRI · Special XR · Specific Part Scan · Whole Body Scan · XA**) ไม่มีแถวใน CSV ที่ตรงรหัส (CSV ใช้ `MR` ซึ่ง dev แจ้งว่าไม่มีใน master) → น่าจะยังสั่งไม่ได้ · ต้องถาม dev ว่าตั้งใจเว้นไว้หรือ seed ขาด
2. Expected behavior: XR แบบวันอื่น — CSV ให้นัดได้ (Routine / Urgent) แต่การ์ดระบุว่าหมวด XR มี `enableAppointment: false` → ไม่รู้ว่าค่าไหนชนะ จึงไม่ทำ TC
3. Expected behavior: `require_schedule` และ `date_mode` (DATE / RESULT_RANGE) ควรแสดงช่องวันแบบไหน การ์ดไม่อธิบาย → TC เขียนเป็น "ตามช่องที่หน้าจอแสดง"
4. Validation: ข้อความ "เปลี่ยนความเร่งด่วนก่อนสั่ง" ที่การ์ดบอกว่าทำให้เข้าใจผิดเมื่อไม่มีความเร่งด่วนไหนสั่งได้ — dev ไม่ได้แจ้งว่าแก้ และการ์ดไม่ระบุข้อความที่ต้องการ
5. Edge cases: SBH Prod — dev แจ้งว่า seed เฉพาะ SBH Dev · ไม่ระบุว่าต้อง seed Prod ด้วยหรือไม่
6. Permission / role: การ์ดทดสอบด้วย Super_User เท่านั้น ไม่ระบุบัญชีแพทย์

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH · 🐞 BUG) + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Run : Retest + QA › Suchart ( Jame )

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: OPD / Order Imaging
- Requirement ที่อ้างอิง: SBH-5038 — [Bug][OPD][Order Imaging] - สั่ง X-ray / US / CT ไม่ได้ทุกความเร่งด่วน "ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้"
- Environment: SBH Dev
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- สั่ง Order Imaging หมวด XR / CT / US ทุกความเร่งด่วน เพิ่มลงตะกร้าและส่งคำสั่งได้
- ประเภทวันนี้ / วันอื่น เปิดและล็อกตามกฎที่ตั้งไว้
- โหมด Compact ไม่ขึ้นข้อความว่าไม่มีความเร่งด่วนที่กฎอนุญาต

หมายเหตุ
- สร้างจาก Expected Result ของ requirement (SBH-5038) และ CSV กฎที่ dev แนบ (การ์ดไม่มี Acceptance Criteria)
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-5038-HPY - สั่ง Order Imaging หมวด XR / CT / US ได้ทุกความเร่งด่วน

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-5038-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / Order Imaging
- Requirement ที่อ้างอิง: SBH-5038 — [Bug][OPD][Order Imaging] - สั่ง X-ray / US / CT ไม่ได้ทุกความเร่งด่วน "ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้"

วัตถุประสงค์
- ยืนยันว่าหลังเพิ่มกฎการสั่ง Imaging แล้ว แพทย์ OPD สั่ง XR / CT / US เพิ่มลงตะกร้าและส่งคำสั่งได้

ขอบเขต Requirement
- สั่ง Order Imaging และเพิ่มลงตะกร้าได้ตามปกติ (XR / CT / US × Routine / Urgent / Emergency)
- ส่งคำสั่ง Imaging ได้
- โหมด Compact ไม่ขึ้นข้อความว่าไม่มีความเร่งด่วนที่กฎอนุญาต

ความเสี่ยง
- แพทย์สั่ง Imaging ไม่ได้เลย ผู้ป่วยไม่ได้ตรวจรังสี
- กฎขาดบางหมวด / บางความเร่งด่วน ทำให้สั่งได้ไม่ครบ

หมายเหตุ
- อิงตาม Expected Result ของ requirement · วันนี้ / วันอื่นอิงตาม CSV ที่ dev แนบในการ์ด
```

### TC-SBH-5038-001 - สั่ง XR ความเร่งด่วน Routine แบบวันนี้ เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000012 CHEST
3. เลือกความเร่งด่วน Routine
4. เลือกประเภท "วันนี้" (ถ้าหน้าจอบังคับเลือกตารางห้องตรวจ ให้เลือกช่วงที่ว่างของวันนี้)
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "XR ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้
- รายการ IMG0000012 CHEST เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด XR × Routine · กฎใน CSV: allow_today TRUE / allow_appointment TRUE / require_schedule TRUE
```

### TC-SBH-5038-002 - สั่ง XR ความเร่งด่วน Urgent แบบวันนี้ เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000012 CHEST
3. เลือกความเร่งด่วน Urgent
4. เลือกประเภท "วันนี้"
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "XR ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้
- รายการ IMG0000012 CHEST เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด XR × Urgent · กฎใน CSV: allow_today TRUE / allow_appointment TRUE / require_schedule FALSE
```

### TC-SBH-5038-003 - สั่ง XR ความเร่งด่วน Emergency แบบวันนี้ เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000012 CHEST
3. เลือกความเร่งด่วน Emergency
4. เลือกประเภท "วันนี้"
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "XR ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้
- รายการ IMG0000012 CHEST เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด XR × Emergency · กฎใน CSV: allow_today TRUE / allow_appointment FALSE / require_schedule FALSE
```

### TC-SBH-5038-004 - สั่ง CT ความเร่งด่วน Routine แบบวันอื่น เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000559 CT Chest without contrast
3. เลือกความเร่งด่วน Routine
4. เลือกประเภท "วันอื่น" > เลือกวันและช่วงที่ว่างจากตารางห้องตรวจ (วันถัดไปเป็นต้นไป)
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "CT ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันอื่น" ได้
- รายการ IMG0000559 CT Chest without contrast เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด CT × Routine · กฎใน CSV: allow_today FALSE / allow_appointment TRUE / require_schedule TRUE
```

### TC-SBH-5038-005 - สั่ง CT ความเร่งด่วน Urgent แบบวันอื่น เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000559 CT Chest without contrast
3. เลือกความเร่งด่วน Urgent
4. เลือกประเภท "วันอื่น" > ระบุวันตามช่องที่หน้าจอแสดง (วันถัดไปเป็นต้นไป)
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "CT ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันอื่น" ได้
- รายการ IMG0000559 CT Chest without contrast เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด CT × Urgent · กฎใน CSV: allow_today FALSE / allow_appointment TRUE / require_schedule FALSE
```

### TC-SBH-5038-006 - สั่ง CT ความเร่งด่วน Emergency แบบวันนี้ เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000559 CT Chest without contrast
3. เลือกความเร่งด่วน Emergency
4. เลือกประเภท "วันนี้"
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "CT ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้
- รายการ IMG0000559 CT Chest without contrast เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด CT × Emergency · กฎใน CSV: allow_today TRUE / allow_appointment FALSE / require_schedule FALSE
```

### TC-SBH-5038-007 - สั่ง US ความเร่งด่วน Routine แบบวันอื่น เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000499 US : Lower abdomen/Pelvis
3. เลือกความเร่งด่วน Routine
4. เลือกประเภท "วันอื่น" > เลือกวันและช่วงที่ว่างจากตารางห้องตรวจ (วันถัดไปเป็นต้นไป)
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "US ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันอื่น" ได้
- รายการ IMG0000499 US : Lower abdomen/Pelvis เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด US × Routine · กฎใน CSV: allow_today FALSE / allow_appointment TRUE / require_schedule TRUE
```

### TC-SBH-5038-008 - สั่ง US ความเร่งด่วน Urgent แบบวันอื่น เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000499 US : Lower abdomen/Pelvis
3. เลือกความเร่งด่วน Urgent
4. เลือกประเภท "วันอื่น" > ระบุวันตามช่องที่หน้าจอแสดง (วันถัดไปเป็นต้นไป)
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "US ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันอื่น" ได้
- รายการ IMG0000499 US : Lower abdomen/Pelvis เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด US × Urgent · กฎใน CSV: allow_today FALSE / allow_appointment TRUE / require_schedule FALSE
```

### TC-SBH-5038-009 - สั่ง US ความเร่งด่วน Emergency แบบวันนี้ เพิ่มลงตะกร้าได้

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000499 US : Lower abdomen/Pelvis
3. เลือกความเร่งด่วน Emergency
4. เลือกประเภท "วันนี้"
5. กรอกช่องบังคับอื่นให้ครบ > กด "เพิ่มลงตะกร้า"

## Expected Result
- ไม่ขึ้นแถบเหลือง "US ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้" และเลือก "วันนี้" ได้
- รายการ IMG0000499 US : Lower abdomen/Pelvis เข้าตะกร้า · ไม่ขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — หมวด US × Emergency · กฎใน CSV: allow_today TRUE / allow_appointment FALSE / require_schedule FALSE
```

### TC-SBH-5038-010 - ส่งคำสั่ง Imaging จากตะกร้าได้สำเร็จ

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. เลือก IMG0000012 CHEST > ความเร่งด่วน Emergency > ประเภท "วันนี้" > เพิ่มลงตะกร้า
3. กดส่งคำสั่ง (ถ้าขึ้น "แบบฟอร์ม Imaging" ให้กรอก > บันทึก > ส่งอีกครั้ง)
4. เปิดหน้าคำสั่งการรักษาของ Visit นี้ซ้ำ

## Expected Result
- ส่งคำสั่งสำเร็จ · รายการ IMG0000012 CHEST แสดงเป็นคำสั่งที่ส่งแล้วใน Visit นี้

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: Expected ของการ์ด "ต้องสามารถสั่ง Order Imaging … ได้ตามปกติ" · สร้างคำสั่งจริง ใช้ผู้ป่วยทดสอบเท่านั้น
```

### TC-SBH-5038-011 - เลือกรายการ Imaging ในโหมด Compact ไม่ขึ้นข้อความว่าไม่มีความเร่งด่วนที่กฎอนุญาต

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order > สลับเป็น Compact
2. ค้นหาและเลือก IMG0000012 CHEST
3. เลือกความเร่งด่วน Emergency ในแถวรายการ
4. ดูข้อความใต้รายการในตะกร้า แล้วลบรายการออก

## Expected Result
- รายการอยู่ในตะกร้า และไม่มีข้อความแดง "ข้อมูลที่ต้องระบุ: ความเร่งด่วนที่กฎอนุญาตให้สั่งตรวจรังสีรายการนี้"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: Technical Details ของการ์ด (โหมด Compact) · Compact เก็บรายการเป็นร่างทันทีที่เลือก ต้องลบออกหลังตรวจ
```

---

## TS-SBH-5038-EDG - ประเภทวันตรวจถูกล็อกตามกฎของหมวดและความเร่งด่วน

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-5038-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / Order Imaging
- Requirement ที่อ้างอิง: SBH-5038 — [Bug][OPD][Order Imaging] - สั่ง X-ray / US / CT ไม่ได้ทุกความเร่งด่วน "ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้"

วัตถุประสงค์
- ยืนยันว่าการแก้เปิดให้สั่งเฉพาะวันที่กฎอนุญาต ไม่ได้เปิดทั้งหมด

ขอบเขต Requirement
- allow_today = FALSE → เลือกวันนี้ไม่ได้
- allow_appointment = FALSE → เลือกวันอื่นไม่ได้

ความเสี่ยง
- สั่งตรวจวันนี้ในหมวดที่ต้องนัด ทำให้ห้องตรวจรับผู้ป่วยไม่ได้
- สั่ง Emergency เป็นวันอื่น ทำให้ผู้ป่วยได้ตรวจช้า

หมายเหตุ
- อิงตาม CSV ที่ dev แนบในการ์ด (requirement ไม่ได้ระบุกฎรายช่อง)
```

### TC-SBH-5038-012 - ตรวจสอบ CT ความเร่งด่วน Routine เลือกประเภทวันนี้ไม่ได้

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-012
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000559 CT Chest without contrast
3. เลือกความเร่งด่วน Routine
4. ดูปุ่มประเภท "วันนี้" แล้วลองกด

## Expected Result
- ปุ่ม "วันนี้" ถูกล็อก กดเลือกไม่ได้

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — ช่องที่ allow_today = FALSE (ตัวแทนของ CT / US × Routine / Urgent) · ที่มา: CSV ของ dev ไม่ใช่เนื้อหาการ์ด
```

### TC-SBH-5038-013 - ตรวจสอบ XR ความเร่งด่วน Emergency เลือกประเภทวันอื่นไม่ได้

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-5038-013
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย User1 (Super_User) > เปิด EMR ผู้ป่วย OPD ที่ Visit เปิดอยู่ > คำสั่งการรักษา > Order (รูปแบบเดิม)
2. ค้นหาและเลือก IMG0000012 CHEST
3. เลือกความเร่งด่วน Emergency
4. ดูปุ่มประเภท "วันอื่น" แล้วลองกด

## Expected Result
- ปุ่ม "วันอื่น" ถูกล็อก กดเลือกไม่ได้

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: เทคนิค: Decision Table — ช่องที่ allow_appointment = FALSE (ตัวแทนของ Emergency ทั้ง 3 หมวด) · ที่มา: CSV ของ dev ไม่ใช่เนื้อหาการ์ด
```
