# Draft Test Structure — SBH-4246 + Sub-issue 9 ใบ

> สถานะ: **ร่าง รอผู้ใช้ review** — ยังไม่ได้สร้างอะไรใน Linear (รอคำว่า "สร้างได้")
> - ผู้ใช้ยืนยัน 18 พ.ย. 2026: EXE แยกทุก Sub-issue · AC ข้อ 6 ของการ์ดแม่ (ปฏิเสธแพ้ยา / ไม่ทราบ) เขียน TC ใต้ SBH-4246 ตรง ๆ · รวม SBH-4243 / 4244 · ใช้ label Sub-module ตามที่เสนอ
> - ชุดนี้ = EXE 10 + Scenario 12 + TC 57 = 79 ใบ
> - **SBH-4244 (EXE 3) สร้างใน Linear แล้ว 18 พ.ย. 2026** — EXE SBH-4300 / TS-HPY SBH-4302 (TC-001–019 = SBH-4303–4322 ยกเว้น 4310) / TS-EDG SBH-4323 (TC-020–026 = SBH-4324–4330) · connector เป็น Nawin (Win) · assign Suchat · ห้ามสร้างซ้ำ
> - **SBH-4255 (EXE 10) สร้างใน Linear แล้ว 18 พ.ย. 2026** — EXE SBH-4284 / TS SBH-4285 / TC SBH-4286–4288 · ห้ามสร้างซ้ำ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label VERSION 2.10.0 ของการ์ดแม่ / 4243 / 4244) · Env Dev-X / SBH Prod
> - Sub-issue 4249–4255 ไม่มี label เลย → ใช้ label ของการ์ดแม่ (🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈) ทุกใบ
> - Milestone ทุกใบ: ER - เก็บตก, edge case · Assignee: Suchat · Project: [SBH] ER
> - TC ที่ไม่อยู่ใน AC ตรง ๆ แต่เพิ่มจากความเสี่ยง มีคำว่า "**นอก AC**" ในหมายเหตุ — ตัดออกได้ถ้าไม่ต้องการ
> - ยังไม่ได้สำรวจหน้าจอ Dev-X — Sub-issue 4249–4255 สถานะ Todo (ยังไม่ขึ้น Dev-X) · 4243 / 4244 In Review

Requirement แม่: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2
URL: https://linear.app/cortexcloud/issue/SBH-4246
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Todo
Labels: 🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · Assignee: jetsadaporn (Dew) · สร้างโดย Natthaphat(MOD)
คอมเมนต์: ไม่มี · Relations: ไม่มี

## AC ของการ์ดแม่ → Sub-issue → EXE

| AC แม่ | เรื่อง | Sub-issue | Sub-module | TC |
|---|---|---|---|---|
| 1 | Pharmacy note | SBH-4249 | ER Physician Note | 4 |
| ~~2~~ | ~~Time ที่หน้ารายการ~~ (ขีดฆ่า) | — | — | — |
| ~~3~~ | ~~เปลี่ยน Prefix ที่ Queue~~ (ขีดฆ่า · ซ้ำข้อ 9) | — | — | — |
| 4 | CID / Running number / เลข ว ใต้ลายเซ็นแพทย์ ออกจากใบรับรองแพทย์ | SBH-4250 | Disposition | 3 |
| 5 | สลับปุ่ม Trauma กับ Fast Track | SBH-4251 | ER Physician Note | 4 |
| 6 | เพิ่ม ปฏิเสธแพ้ยา / ไม่ทราบ ในคัดกรอง | **ไม่มี Sub-issue → ใต้ SBH-4246** | Triage Form | 4 |
| ~~7~~ | ~~report เอาลำดับที่แรงที่สุด~~ (ขีดฆ่า) | — | — | — |
| ~~8~~ | ~~เพิ่ม LOS ในหน้ารายการ~~ (ขีดฆ่าในแม่ แต่มี Sub-issue) | SBH-4244 | Queue | 26 |
| 9 | ปรับ prefix คิว Exxx | SBH-4252 | Queue | 2 |
| 10 | แก้ฟอร์ม discharge ให้ระบุ IPD ไปไหน | SBH-4253 | Disposition | 3 |
| ~~11~~ | ~~เพิ่ม order set ของเวชภัณฑ์~~ (ขีดฆ่า) | — | — | — |
| 12 | เพิ่มแพทย์ผู้ร่วมรักษา | SBH-4254 | ER Physician Note | 2 |
| 13 | ปรับไซส์สติ๊กเกอร์ให้แปะบน tube ได้ | SBH-4255 | improve sticker | 3 |
| — | ซ่อน "เกินเป้าหมาย" เมื่อแพทย์เริ่มตรวจ | SBH-4243 | Queue | 6 |

## ตารางสรุป Test Case

### SBH-4246 (AC ข้อ 6 · ปฏิเสธแพ้ยา / ไม่ทราบ)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบตัวเลือก ปฏิเสธแพ้ยา แสดงในส่วนประวัติแพ้ของฟอร์มคัดกรอง ER | มีตัวเลือก "ปฏิเสธแพ้ยา" ให้เลือกในส่วนประวัติแพ้ |
| 002 | HPY | ตรวจสอบตัวเลือก ไม่ทราบ แสดงในส่วนประวัติแพ้ของฟอร์มคัดกรอง ER | มีตัวเลือก "ไม่ทราบ" ให้เลือกในส่วนประวัติแพ้ |
| 003 | HPY | บันทึกคัดกรอง ER ที่เลือก ปฏิเสธแพ้ยา แล้วแสดงค่าเดิมเมื่อเปิดดูอีกครั้ง | บันทึกสำเร็จ · เปิดใหม่ส่วนประวัติแพ้แสดง "ปฏิเสธแพ้ยา" |
| 004 | HPY | บันทึกคัดกรอง ER ที่เลือก ไม่ทราบ แล้วแสดงค่าเดิมเมื่อเปิดดูอีกครั้ง | บันทึกสำเร็จ · เปิดใหม่ส่วนประวัติแพ้แสดง "ไม่ทราบ" |

### SBH-4243 (ซ่อนเกินเป้าหมาย · แสดงกำลังตรวจ)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบการ์ดผู้ป่วยที่แพทย์เริ่มตรวจแล้วไม่แสดง alert เกินเป้าหมาย | ไม่มี "เกินเป้าหมาย N นาที" / "เกินเป้าหมาย < 1 นาที" / "ถึงเป้าหมายแล้ว" บนการ์ด |
| 002 | HPY | ตรวจสอบการ์ดผู้ป่วยที่แพทย์เริ่มตรวจแล้วไม่แสดงแถวเวลารอ | ไม่มีแถว "รอ … นาที" บนการ์ด |
| 003 | HPY | ตรวจสอบการ์ดผู้ป่วยที่แพทย์เริ่มตรวจแล้วแสดง tag กำลังตรวจ | การ์ดมี tag "กำลังตรวจ" |
| 004 | HPY | ตรวจสอบการ์ดผู้ป่วยที่คัดกรองแล้วแต่ยังไม่เริ่มตรวจแสดงเวลารอและ alert เหมือนเดิม | มีแถว "รอ …" นับจากเวลาคัดกรอง · เกินเป้า ESI แสดง "เกินเป้าหมาย …" · ไม่มี tag กำลังตรวจ |
| 005 | HPY | ตรวจสอบการ์ดผู้ป่วยรอคัดกรองแสดงเวลารอเหมือนเดิม | แสดงเวลารอคัดกรองนับจากเวลามาถึง · ไม่มี tag กำลังตรวจ |
| 006 | HPY | ตรวจสอบการ์ดผู้ป่วยรอเตียงแสดงเวลารอเตียงเหมือนเดิม | แสดงเวลารอเตียงนับจากเวลาขอ Admit · ไม่มี tag กำลังตรวจ |

### SBH-4244 (คอลัมน์ LOS)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบ LOS ของผู้ป่วยรอคัดกรองนับจากเวลามาถึง | LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นเมื่อเวลาผ่านไป |
| 002 | HPY | ตรวจสอบ LOS ของผู้ป่วยรอตรวจนับจากเวลามาถึงโดยไม่มีแท็กเกินเป้าหมาย | LOS นับจากเวลามาถึง (ไม่ใช่เวลาคัดกรอง) · แสดงเฉพาะตัวเลข · ไม่มีคำนำหน้าและแท็ก "เกินเป้าหมาย" |
| 003 | HPY | ตรวจสอบการ์ดบนบอร์ดของผู้ป่วยรอตรวจยังนับเวลารอจากเวลาคัดกรองพร้อมแท็กเกินเป้าหมาย | การ์ดแสดง "รอ X ชม. Y นาที" นับจากเวลาคัดกรอง · "เกินเป้าหมาย …" = เวลารอ − เป้า ESI · ค่าบนการ์ดน้อยกว่า LOS บนรายการเท่ากับช่วงมาถึง → คัดกรอง |
| 004 | HPY | ตรวจสอบ LOS ของผู้ป่วยกำลังตรวจยังนับต่อ | LOS นับจากเวลามาถึงและยังเดิน |
| 005 | HPY | ตรวจสอบ LOS ของผู้ป่วยรอจำหน่ายยังนับต่อ | LOS นับจากเวลามาถึงและยังเดิน |
| 006 | HPY | ตรวจสอบ LOS ของผู้ป่วยรอเตียงยังนับต่อ | LOS นับจากเวลามาถึงและยังเดิน |
| 007 | HPY | ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในหยุดที่เวลาได้เตียงครั้งแรก | แท็บรับเป็นผู้ป่วยใน LOS = เวลาได้เตียงครั้งแรก − เวลามาถึง · ค่าไม่เปลี่ยนเมื่อเวลาผ่านไป |
| 008 | HPY | ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในตรงกับเวลาออกจาก ER ในหน้า ER Summary | LOS ตรงกับช่วงเวลามาถึง → เวลาออกจาก ER ในหน้า ER Summary |
| 009 | HPY | ตรวจสอบ LOS ของผู้ป่วยจำหน่ายหยุดที่เวลายืนยันจำหน่าย | แท็บจำหน่าย LOS = เวลายืนยันจำหน่าย − เวลามาถึง · ค่าไม่เปลี่ยน |
| 010 | HPY | ตรวจสอบ LOS ของผู้ป่วยส่งคลินิกอื่นหยุดที่เวลาส่งคลินิก | แท็บส่งคลินิกอื่น LOS = เวลาส่งคลินิก − เวลามาถึง · ค่าไม่เปลี่ยน |
| 011 | HPY | ตรวจสอบ LOS ของผู้ป่วยเสร็จสิ้นที่ไม่ได้ยืนยันจำหน่ายหยุดที่เวลาปิด Visit | แท็บเสร็จสิ้น LOS = เวลาปิด Visit − เวลามาถึง · ค่าไม่เปลี่ยน |
| 012 | HPY | ตรวจสอบ LOS ของผู้ป่วยในแท็บยกเลิกแสดงเป็นขีด | แท็บยกเลิก LOS แสดง "-" |
| 013 | HPY | ตรวจสอบคอลัมน์ LOS แสดงเป็นค่าเริ่มต้นและอยู่หน้าคอลัมน์สถานะ | มีคอลัมน์ LOS โดยไม่ต้องตั้งค่า · อยู่ติดหน้าคอลัมน์ สถานะ |
| 014 | HPY | ซ่อนคอลัมน์ LOS จากการตั้งค่าคอลัมน์ | เอาติ๊ก LOS ออกแล้วคอลัมน์หายจากตาราง · ติ๊กกลับแล้วแสดงอีกครั้ง |
| 015 | HPY | เรียงคอลัมน์ LOS จากน้อยไปมากโดยแถวขีดอยู่ท้าย | แถวเรียง LOS น้อย → มาก · แถว "-" อยู่ท้ายสุด |
| 016 | HPY | เรียงคอลัมน์ LOS จากมากไปน้อยโดยแถวขีดอยู่ท้าย | แถวเรียง LOS มาก → น้อย · แถว "-" อยู่ท้ายสุด |
| 017 | HPY | ตรวจสอบรายการผู้ป่วย ER ยังเรียงเริ่มต้นตาม ESI แล้วตามคิว | เปิดหน้าใหม่เรียง ESI → คิว ตามเดิม · หัว LOS ไม่อยู่ในสถานะเรียง |
| 018 | HPY | ตรวจสอบการ์ดบนบอร์ดแสดงเวลารอคัดกรองตามรูปแบบเวลาใหม่ | เวลารอคัดกรองแสดงแบบ "Y นาที" / "X ชม. Y นาที" / "< 1 นาที" · ไม่มีวินาที (ไม่ใช่ mm:ss) |
| 019 | HPY | ตรวจสอบการ์ดบนบอร์ดแสดงเวลารอเตียงตามรูปแบบเวลาใหม่ | "รอเตียงมาแล้ว" แสดงแบบ "Y นาที" / "X ชม. Y นาที" · นับจากเวลาขอ Admit · ไม่มีวินาที |
| 020 | EDG | ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในที่ปิด Visit ขณะ Admission ยังเปิดหยุดที่เวลาปิด Visit | LOS = เวลาปิด Visit − เวลามาถึง · ค่าไม่เปลี่ยน |
| 021 | EDG | ตรวจสอบ LOS ของผู้ป่วยรอเตียงที่ปิด Visit แล้วยังนับต่อ | LOS ยังเดิน (ไม่หยุดที่เวลาปิด Visit) |
| 022 | EDG | ตรวจสอบผู้ใช้ที่เคยตั้งค่าคอลัมน์ไว้เห็นคอลัมน์ LOS | คอลัมน์ที่ตั้งไว้เดิมคงอยู่ · มีคอลัมน์ LOS เพิ่มหน้าคอลัมน์สถานะ |
| 023 | EDG | แสดง LOS เป็น < 1 นาที เมื่อผู้ป่วยมาถึงยังไม่ถึง 1 นาที | LOS แสดง "< 1 นาที" |
| 024 | EDG | แสดง LOS เป็นนาทีเมื่อผู้ป่วยอยู่ใน ER ยังไม่ถึง 1 ชั่วโมง | LOS แสดง "Y นาที" · ไม่มีชั่วโมงและวินาที |
| 025 | EDG | แสดง LOS เป็นชั่วโมงและนาทีเมื่อผู้ป่วยอยู่ใน ER ตั้งแต่ 1 ชั่วโมง | LOS แสดง "X ชม. Y นาที" · ไม่มีวินาที |
| 026 | EDG | แสดง LOS เกิน 24 ชั่วโมงเป็นจำนวนชั่วโมงโดยไม่มีหน่วยวัน | LOS แสดงเช่น "26 ชม. 10 นาที" · ไม่มีคำว่า วัน |

### SBH-4249 (Pharmacist Note)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบ section Pharmacist note แสดงใน ER Note รูปแบบเดียวกับ Note to nurse | มี section "Pharmacist note" หัว + ช่องพิมพ์ข้อความแบบเดียวกับ Note to nurse |
| 002 | HPY | บันทึกข้อความใน section Pharmacist note แล้วแสดงข้อความเดิมเมื่อเปิดใหม่ | บันทึกสำเร็จ · โหลดหน้าใหม่ช่อง Pharmacist note แสดงข้อความเดิมครบ |
| 003 | HPY | ตรวจสอบปุ่ม Copy แสดงที่ section สรุปอาการแพ้ในเมนูบันทึกอาการแพ้ | section สรุปอาการแพ้มีปุ่ม Copy |
| 004 | HPY | คัดลอกสรุปอาการแพ้ด้วยปุ่ม Copy แล้ววางในช่อง Pharmacist note ได้ข้อความตรงกัน | ข้อความที่วางตรงกับสรุปอาการแพ้ทุกตัวอักษร |

### SBH-4250 (ใบรับรองแพทย์ PDF)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบใบรับรองแพทย์ไม่แสดงเลขบัตรประชาชน | PDF ไม่มีเลขบัตรประชาชน (CID) ของผู้ป่วยทุกตำแหน่ง |
| 002 | HPY | ตรวจสอบใบรับรองแพทย์แสดง HN ที่ตำแหน่งเดิมของเลขบัตรประชาชน | ตำแหน่งที่เคยเป็น CID แสดง HN ของผู้ป่วยถูกต้อง |
| 003 | HPY | ตรวจสอบใบรับรองแพทย์ไม่แสดงเลข ว ที่ตำแหน่ง Running number | ตำแหน่ง Running number มุมขวาบนไม่มีเลข ว ของแพทย์ |

### SBH-4251 (Trauma / Non-Trauma ก่อน Fast Track)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type ในฟอร์มคัดกรอง ER | ในส่วนการจำแนกผู้ป่วย ตัวเลือก Trauma / Non-Trauma อยู่ด้านหน้า (ก่อน) Suspect Fast Track Type |
| 002 | HPY | ตรวจสอบตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type ใน ER Physician Note | ในส่วนการจำแนกผู้ป่วย ตัวเลือก Trauma / Non-Trauma อยู่ด้านหน้า (ก่อน) Suspect Fast Track Type |
| 003 | HPY | ตรวจสอบเลือก Trauma Fast Track แล้วประเภทฉุกเฉินเปลี่ยนเป็น Trauma อัตโนมัติ | ประเภทฉุกเฉินจาก Non-Trauma เปลี่ยนเป็น Trauma ทันทีโดยไม่ต้องกดเอง |
| 004 | HPY | บันทึกคัดกรอง ER ที่เลือก Trauma Fast Track แล้วประเภทฉุกเฉินที่บันทึกเป็น Trauma | บันทึกสำเร็จ · ข้อมูลคัดกรองแสดงประเภท Trauma + Trauma Fast Track · ER Physician Note เปิดโหมด Trauma |

### SBH-4252 (Prefix คิว E + 3 หลัก)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบเลขคิว ER บนการ์ดบอร์ดขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก | เลขคิวรูปแบบ E + เลข 3 หลัก (เช่น E001 / E012) |
| 002 | HPY | ตรวจสอบเลขคิว ER ในหน้ารายการผู้ป่วย ER ขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก | คอลัมน์คิวแสดง E + เลข 3 หลัก ตรงกับเลขบนการ์ดบอร์ด |

### SBH-4253 (Disposition Free Text หลังเลือก IPD)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบช่อง Free Text แสดงหลังเลือก รับรักษาไว้ที่ IPD ใน Disposition | มีช่อง Free Text ให้พิมพ์ทันทีหลังเลือก รับรักษาไว้ที่ IPD |
| 002 | HPY | บันทึก Disposition รับรักษาไว้ที่ IPD พร้อมข้อความ Free Text แล้วแสดงข้อความเดิมเมื่อเปิดใหม่ | บันทึกสำเร็จ · เปิด Disposition ใหม่ช่อง Free Text แสดงข้อความเดิมครบ |
| 003 | EDG | ตรวจสอบช่อง Free Text ไม่แสดงเมื่อเลือกผลจำหน่ายอื่นที่ไม่ใช่ รับรักษาไว้ที่ IPD | เลือกผลจำหน่ายอื่นไม่มีช่อง Free Text · เปลี่ยนจาก IPD เป็นอย่างอื่นช่องหาย |

### SBH-4254 (แพทย์ผู้ร่วมรักษา)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แก้ไขแพทย์คนแรกในหน้า Overview แล้วแสดงชื่อแพทย์ใหม่ | ช่องแพทย์แสดงชื่อแพทย์ใหม่ · โหลดหน้าใหม่ยังเป็นแพทย์ใหม่ |
| 002 | HPY | เพิ่มแพทย์ผู้ร่วมรักษาในหน้า Overview แล้วแสดงชื่อแพทย์ผู้ร่วมรักษา | แสดงชื่อแพทย์ผู้ร่วมรักษาเพิ่มจากแพทย์คนแรก (แพทย์คนแรกคงเดิม) · โหลดหน้าใหม่ยังอยู่ |

### SBH-4255 (Sticker Lab)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบเมนูพิมพ์ Sticker Lab แสดงให้เลือกในหน้าผู้ป่วย ER | มีเมนู "ปริ้น Sticker Lab" ให้กด |
| 002 | HPY | พิมพ์ Sticker Lab แล้วได้สติ๊กเกอร์ขนาดตามที่การ์ดกำหนด | ขนาดกระดาษในตัวอย่างก่อนพิมพ์ / PDF ตรงกับ "13×75 mm 40 mm" ตามที่ BA ยืนยัน |
| 003 | HPY | ตรวจสอบข้อมูลบน Sticker Lab อยู่ในกรอบสติ๊กเกอร์ขนาดใหม่ | ข้อมูลทุกบรรทัดบนสติ๊กเกอร์อยู่ในกรอบ ไม่ล้น ไม่ถูกตัด อ่านได้ |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- SBH-4246 ข้อ 6: "ปฏิเสธแพ้ยา / ไม่ทราบ" เป็นตัวเลือกแบบไหน (เพิ่มใน select ประเภทแพ้ หรือปุ่มเลือกแยกก่อนเพิ่มรายการ) · ไปแสดงที่ไหนต่อ (แถบผู้ป่วย / EMR / ประวัติแพ้ / ER Summary)
- SBH-4249: Section Pharmacist note อยู่ตำแหน่งไหนของ ER Note (ก่อน / หลัง Note to nurse) · ข้อความไปแสดงที่ไหน (Note to nurse ไปที่งานพยาบาล — Pharmacist note ไปที่ไหน) · ปุ่ม Copy คัดลอกไปที่ clipboard หรือเติมลง Pharmacist note ให้เลย · เมนู "บันทึกอาการแพ้" อยู่ตรงไหนของหน้าผู้ป่วย ER
- SBH-4250: ~~ใช้กับใบรับรองแพทย์แบบไหนบ้าง~~ → ตอบแล้ว 18 พ.ย. 2026: แก้เฉพาะแบบ "ใบรับรองแพทย์" แบบอื่นยังไม่ต้องแก้ · ใบที่ออกก่อน deploy พิมพ์ซ้ำไม่ต้องเป็นฟอร์มใหม่ · ผู้ป่วยไม่มีเลขบัตรไม่มีผล (ไม่เพิ่ม TC)
- SBH-4251: AC 1 ต้องสลับทั้งฟอร์มคัดกรอง และ ER Physician Note ไหม (ชื่อการ์ดเป็น [Overview]) · ถ้าเลือก Trauma Fast Track แล้วผู้ใช้กดกลับเป็น Non-Trauma ได้ไหม · ถ้าเปลี่ยน Fast Track จาก Trauma เป็นแบบอื่น ประเภทฉุกเฉินกลับเป็น Non-Trauma ไหม
- SBH-4252: เลขคิวเริ่ม E001 ใหม่ทุกวันไหม · เกิน 999 แล้วเป็นอะไร · ต้องเปลี่ยนที่จอเรียกคิว (TV) / ใบนำทาง / ใบอื่นที่พิมพ์คิวด้วยไหม · ผู้ป่วยที่ได้คิวก่อน deploy แสดงแบบไหน
- SBH-4253: ข้อความ Free Text ไปแสดงที่ไหนต่อ (ER Summary / Admission / ใบ Discharge) · มีตัวอย่างข้อความที่ต้องกรอกไหม (เช่น ชื่อหอผู้ป่วย)
- SBH-4254: เพิ่มแพทย์ผู้ร่วมรักษาได้สูงสุดกี่คน · ลบแพทย์ผู้ร่วมรักษาได้ไหม · รายชื่อแพทย์ให้เลือกมาจากไหน · ชื่อแพทย์ผู้ร่วมรักษาไปแสดงที่ ER Summary / ค่าแพทย์ / เอกสารไหม
- SBH-4255: เมนูปริ้น Sticker Lab อยู่ตรงไหน (หน้าผู้ป่วย ER / Order Summary / Lab) · "13×75 mm 40 mm" หมายถึงอะไร (ขนาด tube 13×75 mm + สติ๊กเกอร์ยาว 40 mm?) · บนสติ๊กเกอร์ต้องมีข้อมูลอะไร (HN / ชื่อ / LN / barcode / รายการ Lab) · 1 Order = กี่ดวง
- SBH-4243 กับ SBH-4244 เขียนสถานะ "รอจำหน่าย" ไม่ตรงกัน: 4243 = "แสดงเหมือนเดิม" · 4244 = "กำลังตรวจ / รอจำหน่าย: ไม่แสดง (SBH-4243)" → TC ชุดนี้ไม่ได้ตรวจเวลารอบนการ์ดรอจำหน่าย
- SBH-4244: แท็บไหนที่แถว "-" ปนกับแถวมีค่า (ใช้ตรวจ TC-015 / 016) — แท็บยกเลิกมีแต่ "-"

**validation**
- SBH-4246 ข้อ 6: เลือก ปฏิเสธแพ้ยา แล้วยังเพิ่มรายการแพ้ยาได้ไหม (ขัดกัน)
- SBH-4253: Free Text บังคับกรอกไหม · ยาวสุดกี่ตัวอักษร

**error handling** — ไม่มีในการ์ดทุกใบ

**permission / role**
- SBH-4249: ใครบันทึก Pharmacist note ได้ (เภสัชกรตาม Business Rule) · เภสัชกรเปิด ER Note ได้อยู่แล้วไหม · แพทย์ / พยาบาลแก้ Pharmacist note ได้ไหม
- SBH-4254: ใครแก้แพทย์คนแรก / เพิ่มแพทย์ผู้ร่วมรักษาได้ (แพทย์ / พยาบาล)

**edge cases**
- SBH-4244: Reopen Visit ทำให้ LOS นับต่อ — การ์ดเขียนเป็นข้อจำกัดที่รู้แล้ว ไม่ทำ TC
- SBH-4244: ผู้ป่วยมาถึงก่อนเที่ยงคืน LOS ข้ามวัน (ครอบด้วย TC-026 ถ้าใช้ผู้ป่วยค้างข้ามวัน)

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น · SBH Prod ใช้ผู้ป่วยทดสอบตามที่ผู้ใช้สั่ง
- **user พยาบาล ER** — 4246 · 4251-001/003/004 · 4252
- **user แพทย์ ER** — 4243 · 4249-003/004 (ถ้าเภสัชกรเปิดไม่ได้) · 4250 · 4251-002 · 4253 · 4254
- **user เภสัชกร** — 4249 (ตาม Business Rule) · **user ที่ดูบอร์ด / รายการ ER** — 4244
- **SBH-4244 ต้องมีผู้ป่วยครบทุกสถานะ**: รอคัดกรอง · รอตรวจ (ESI 3 คัดกรองแล้วเกินเป้า) · กำลังตรวจ · รอจำหน่าย · รอเตียง · รับเป็นผู้ป่วยใน (ได้เตียงแล้ว) · จำหน่าย · ส่งคลินิกอื่น · เสร็จสิ้น (ปิด Visit โดยไม่ยืนยันจำหน่าย) · ยกเลิก · SSB (ปิด Visit ขณะ Admission ยังเปิด) · รอเตียงที่ปิด Visit แล้ว · ผู้ป่วยอยู่ ER เกิน 24 ชม.
- **SBH-4243**: ผู้ป่วย A คัดกรองแล้วรอเกินเป้า ESI ยังไม่เริ่มตรวจ · ผู้ป่วย B รอคัดกรอง · ผู้ป่วย C รอเตียง

---

# EXE 1 — SBH-4246 (AC ข้อ 6)

## EXE - CT - 2.10.0  (parent: SBH-4246)

Status: Ready for Testing · Assignee: Suchat · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Triage Form, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ฟอร์มคัดกรอง ER (ประวัติแพ้)
- Requirement ที่อ้างอิง: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2 (AC ข้อ 6)
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ตัวเลือก ปฏิเสธแพ้ยา / ไม่ทราบ ในส่วนประวัติแพ้ของฟอร์มคัดกรอง ER
- บันทึกและแสดงค่าที่เลือกเมื่อเปิดดูอีกครั้ง

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- AC ข้อ 6 ไม่มี Sub-issue รองรับ — ผู้ใช้ให้เขียนใต้การ์ดแม่ (18/11/2569) · ข้ออื่นของการ์ดแม่อยู่ใน EXE ของ Sub-issue แต่ละใบ
```

## TS-SBH-4246-HPY - เลือกปฏิเสธแพ้ยา / ไม่ทราบ ในส่วนประวัติแพ้ของฟอร์มคัดกรอง ER

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4246-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ฟอร์มคัดกรอง ER
- Requirement ที่อ้างอิง: SBH-4246 — [ER] [ Feedback ] ส่งมอบงาน ER 2 (AC ข้อ 6)

วัตถุประสงค์
- ยืนยันว่าพยาบาลเลือก ปฏิเสธแพ้ยา หรือ ไม่ทราบ ในส่วนประวัติแพ้ของฟอร์มคัดกรอง ER ได้ และค่าที่บันทึกแสดงถูกต้อง

ขอบเขต Requirement
- AC ข้อ 6: เพิ่ม ปฏิเสธแพ้ยา / ไม่ทราบ ในคัดกรอง

ความเสี่ยง
- ผู้ป่วยไม่แพ้ยากับผู้ป่วยที่ไม่ได้ซักประวัติแยกกันไม่ออก ทำให้ประเมินความเสี่ยงการสั่งยาผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER · ผู้ป่วย ER ลงทะเบียนใหม่ยังไม่คัดกรอง 1 รายต่อ TC-003 / 004
```

### TC-SBH-4246-001 - ตรวจสอบตัวเลือก ปฏิเสธแพ้ยา แสดงในส่วนประวัติแพ้ของฟอร์มคัดกรอง ER

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4246-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วยที่ยังไม่คัดกรอง
2. ที่ฟอร์มคัดกรอง ER เลื่อนไปส่วนประวัติแพ้
3. ดูตัวเลือกของประวัติแพ้

## Expected Result
มีตัวเลือก "ปฏิเสธแพ้ยา" ให้เลือกในส่วนประวัติแพ้

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 6 · รูปแบบตัวเลือก (select / ปุ่ม) ยังไม่ระบุในการ์ด
```

### TC-SBH-4246-002 - ตรวจสอบตัวเลือก ไม่ทราบ แสดงในส่วนประวัติแพ้ของฟอร์มคัดกรอง ER

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4246-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วยที่ยังไม่คัดกรอง
2. ที่ฟอร์มคัดกรอง ER เลื่อนไปส่วนประวัติแพ้
3. ดูตัวเลือกของประวัติแพ้

## Expected Result
มีตัวเลือก "ไม่ทราบ" ให้เลือกในส่วนประวัติแพ้

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 6
```

### TC-SBH-4246-003 - บันทึกคัดกรอง ER ที่เลือก ปฏิเสธแพ้ยา แล้วแสดงค่าเดิมเมื่อเปิดดูอีกครั้ง

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4246-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วยที่ยังไม่คัดกรอง
2. ที่ฟอร์มคัดกรอง ER ส่วนประวัติแพ้ เลือก "ปฏิเสธแพ้ยา"
3. กรอกช่องบังคับอื่นของฟอร์มคัดกรองให้ครบ > กด บันทึก
4. โหลดหน้าใหม่ > เปิดดูข้อมูลคัดกรองของผู้ป่วยรายเดิม

## Expected Result
บันทึกคัดกรองสำเร็จ · เปิดดูอีกครั้งส่วนประวัติแพ้แสดง "ปฏิเสธแพ้ยา"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 6
```

### TC-SBH-4246-004 - บันทึกคัดกรอง ER ที่เลือก ไม่ทราบ แล้วแสดงค่าเดิมเมื่อเปิดดูอีกครั้ง

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Triage Form + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4246-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วยที่ยังไม่คัดกรอง
2. ที่ฟอร์มคัดกรอง ER ส่วนประวัติแพ้ เลือก "ไม่ทราบ"
3. กรอกช่องบังคับอื่นของฟอร์มคัดกรองให้ครบ > กด บันทึก
4. โหลดหน้าใหม่ > เปิดดูข้อมูลคัดกรองของผู้ป่วยรายเดิม

## Expected Result
บันทึกคัดกรองสำเร็จ · เปิดดูอีกครั้งส่วนประวัติแพ้แสดง "ไม่ทราบ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 6
```

---

# EXE 2 — SBH-4243

## EXE - CT - 2.10.0  (parent: SBH-4243)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Queue, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — บอร์ด ER (การ์ดผู้ป่วย)
- Requirement ที่อ้างอิง: SBH-4243 — [ER][ER Dashboard] - ซ่อน "เกินเป้าหมาย" บนการ์ดเมื่อแพทย์เริ่มตรวจแล้ว และแสดง "กำลังตรวจ" แทน
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- การ์ดผู้ป่วยกำลังตรวจ: ไม่มี alert เกิน / ถึงเป้าหมาย · ไม่มีแถวเวลารอ · มี tag กำลังตรวจ
- การ์ดผู้ป่วยรอตรวจ / รอคัดกรอง / รอเตียง แสดงเหมือนเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- นอก scope ตามการ์ด: ลำดับคิวในโซน · จุดเริ่มนับของบอร์ด · กติกาบันทึกเวลาเริ่มตรวจ · รายงานคุณภาพ ER
```

## TS-SBH-4243-HPY - การ์ดบนบอร์ด ER แสดงกำลังตรวจแทนเวลารอเมื่อแพทย์เริ่มตรวจ

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4243-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — บอร์ด ER
- Requirement ที่อ้างอิง: SBH-4243 — [ER][ER Dashboard] - ซ่อน "เกินเป้าหมาย" บนการ์ดเมื่อแพทย์เริ่มตรวจแล้ว และแสดง "กำลังตรวจ" แทน

วัตถุประสงค์
- ยืนยันว่าการ์ดผู้ป่วยที่แพทย์เริ่มตรวจแล้วไม่แสดงเวลารอ / alert เป้าหมาย และแสดง tag กำลังตรวจ ส่วนผู้ป่วยสถานะอื่นแสดงเหมือนเดิม

ขอบเขต Requirement
- Acceptance ข้อ 1–2 · สิ่งที่ต้องทำ (cortex-ui) 3 ข้อ · "ผู้ป่วยที่ยังรอตรวจ / รอคัดกรอง / รอเตียง แสดงเหมือนเดิม"

ความเสี่ยง
- แพทย์เห็นผู้ป่วยที่ตรวจแล้วขึ้นเกินเวลา เข้าใจผิดว่ายังไม่ได้ตรวจ
- ซ่อน alert เกินไปถึงผู้ป่วยที่ยังรอตรวจจริง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วย A: คัดกรองแล้ว รอเกินเป้า ESI ยังไม่เริ่มตรวจ (ใช้ TC-004 ก่อน แล้วให้แพทย์เริ่มตรวจเพื่อใช้ TC-001–003)
- ผู้ป่วย B: รอคัดกรอง (TC-005) · ผู้ป่วย C: รอเตียง (TC-006)
- "เริ่มตรวจ" = แพทย์เริ่มกด / พิมพ์ใน ER Physician Note (บันทึกเวลาเริ่มตรวจ) ตามการ์ด
```

### TC-SBH-4243-001 - ตรวจสอบการ์ดผู้ป่วยที่แพทย์เริ่มตรวจแล้วไม่แสดง alert เกินเป้าหมาย

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4243-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > ดูการ์ดผู้ป่วย A บนบอร์ด (ยังขึ้น "เกินเป้าหมาย")
2. กด Patient Card ผู้ป่วย A > เริ่มพิมพ์ใน ER Physician Note
3. กลับไปที่บอร์ด ER > ดูการ์ดผู้ป่วย A

## Expected Result
การ์ดผู้ป่วย A ไม่มี alert "เกินเป้าหมาย N นาที" / "เกินเป้าหมาย < 1 นาที" / "ถึงเป้าหมายแล้ว"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 1
```

### TC-SBH-4243-002 - ตรวจสอบการ์ดผู้ป่วยที่แพทย์เริ่มตรวจแล้วไม่แสดงแถวเวลารอ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4243-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. ดูการ์ดผู้ป่วย A บนบอร์ด (แพทย์เริ่มตรวจแล้วจาก TC-001)

## Expected Result
การ์ดผู้ป่วย A ไม่มีแถวนาฬิกา "รอ … นาที"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 1
```

### TC-SBH-4243-003 - ตรวจสอบการ์ดผู้ป่วยที่แพทย์เริ่มตรวจแล้วแสดง tag กำลังตรวจ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4243-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. ดูการ์ดผู้ป่วย A บนบอร์ด (แพทย์เริ่มตรวจแล้วจาก TC-001)

## Expected Result
การ์ดผู้ป่วย A มี tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 1
```

### TC-SBH-4243-004 - ตรวจสอบการ์ดผู้ป่วยที่คัดกรองแล้วแต่ยังไม่เริ่มตรวจแสดงเวลารอและ alert เหมือนเดิม

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4243-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. ดูการ์ดผู้ป่วย A บนบอร์ด (คัดกรองแล้ว รอเกินเป้า ESI ยังไม่มีใครเปิด ER Physician Note)

## Expected Result
การ์ดมีแถว "รอ …" นับจากเวลาคัดกรอง · มี alert "เกินเป้าหมาย …" · ไม่มี tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 2 · รัน TC นี้ก่อน TC-001
```

### TC-SBH-4243-005 - ตรวจสอบการ์ดผู้ป่วยรอคัดกรองแสดงเวลารอเหมือนเดิม

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4243-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. ดูการ์ดผู้ป่วย B ในคอลัมน์ Triage (ลงทะเบียนแล้ว ยังไม่คัดกรอง)

## Expected Result
การ์ดแสดงเวลารอคัดกรองนับจากเวลามาถึง · ไม่มี tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สิ่งที่ต้องทำ — "ผู้ป่วยที่ยังรอคัดกรอง แสดงเหมือนเดิม" · จุดเริ่มนับตาม SBH-4244 (รอคัดกรอง นับจาก arrival)
```

### TC-SBH-4243-006 - ตรวจสอบการ์ดผู้ป่วยรอเตียงแสดงเวลารอเตียงเหมือนเดิม

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4243-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน
2. ดูการ์ดผู้ป่วย C ในคอลัมน์ ED Boarding (แพทย์ตรวจแล้ว ขอ Admit รอเตียง)

## Expected Result
การ์ดแสดงเวลารอเตียงนับจากเวลาขอ Admit · ไม่มี tag "กำลังตรวจ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สิ่งที่ต้องทำ — "ผู้ป่วยที่ยังรอเตียง แสดงเหมือนเดิม" · จุดเริ่มนับตาม SBH-4244 (รอเตียง นับจาก admit request)
```

---

# EXE 3 — SBH-4244

## EXE - CT - 2.10.0  (parent: SBH-4244)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Queue, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — รายการผู้ป่วย ER (มุมมองรายการ) / บอร์ด ER
- Requirement ที่อ้างอิง: SBH-4244 — [ER][ER Patient List] - เพิ่มคอลัมน์ "LOS" ในหน้ารายการผู้ป่วย ER
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ค่า LOS ตามสถานะผู้ป่วย (ยังเดิน / หยุด / ขีด) และตรงกับเวลาออกจาก ER ในหน้า ER Summary
- ตำแหน่ง / ค่าเริ่มต้น / การซ่อน / การเรียงของคอลัมน์ LOS
- รูปแบบเวลาใหม่ทั้งรายการและการ์ดบนบอร์ด · เวลารอบนบอร์ดใช้เงื่อนไขเดิม

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- นอก scope ตามการ์ด: เงื่อนไขเวลารอบนการ์ด · ลำดับคิวในโซน · คอลัมน์เวลารอ / เวลารับเข้า · รายงานคุณภาพ ER · Reopen Visit
- ต้องรอ SBH-4243 ขึ้นก่อน (Dependency ในการ์ด)
```

## TS-SBH-4244-HPY - คอลัมน์ LOS ในรายการผู้ป่วย ER นับตามสถานะผู้ป่วยและเรียงได้

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4244-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — รายการผู้ป่วย ER / บอร์ด ER
- Requirement ที่อ้างอิง: SBH-4244 — [ER][ER Patient List] - เพิ่มคอลัมน์ "LOS" ในหน้ารายการผู้ป่วย ER

วัตถุประสงค์
- ยืนยันว่าคอลัมน์ LOS นับจากเวลามาถึงถึงเวลาออกจาก ER ตามสถานะผู้ป่วย แสดงเป็นค่าเริ่มต้น ซ่อน / เรียงได้ และการ์ดบนบอร์ดใช้รูปแบบเวลาใหม่

ขอบเขต Requirement
- Acceptance ข้อ 1–10 · cortex-ui คอลัมน์ LOS · รูปแบบเวลา

ความเสี่ยง
- แพทย์ไม่รู้ว่าผู้ป่วยอยู่ ER นานแค่ไหน (เสี่ยงโดน complain)
- LOS ไม่ตรงกับเวลาออกจาก ER ในหน้า ER Summary
- การเพิ่มคอลัมน์ทำให้ sort เริ่มต้นหรือเวลารอบนบอร์ดเปลี่ยน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ค่า LOS ที่คาดหวัง = คำนวณจากเวลามาถึง / เวลาออกจาก ER ของผู้ป่วยรายนั้น (ดูในหน้า ER Summary) · ยอมคลาด ±1 นาทีจากเวลาที่เปิดดู
- ผู้ป่วยแต่ละสถานะดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-4244-001 - ตรวจสอบ LOS ของผู้ป่วยรอคัดกรองนับจากเวลามาถึง

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยรอคัดกรอง > จดค่า LOS และเวลามาถึงของผู้ป่วย
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 1
```

### TC-SBH-4244-002 - ตรวจสอบ LOS ของผู้ป่วยรอตรวจนับจากเวลามาถึงโดยไม่มีแท็กเกินเป้าหมาย

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยรอตรวจ (ESI 3 คัดกรองแล้วรอเกินเป้า)
3. จดเวลามาถึงและเวลาคัดกรอง > ดูค่า LOS

## Expected Result
LOS นับจากเวลามาถึง (ไม่ใช่เวลาคัดกรอง) · แสดงเฉพาะตัวเลข เช่น "3 ชม. 40 นาที" · ไม่มีคำนำหน้า และไม่มีแท็ก "เกินเป้าหมาย"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 2 (ส่วนรายการ)
```

### TC-SBH-4244-003 - ตรวจสอบการ์ดบนบอร์ดของผู้ป่วยรอตรวจยังนับเวลารอจากเวลาคัดกรองพร้อมแท็กเกินเป้าหมาย

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > มุมมอง บอร์ด
2. ดูการ์ดผู้ป่วยรายเดียวกับ TC-002 (รอตรวจ ESI 3 เกินเป้า)
3. เทียบกับค่า LOS ของผู้ป่วยรายเดียวกันในมุมมองรายการ

## Expected Result
การ์ดแสดง "รอ X ชม. Y นาที" นับจากเวลาคัดกรอง · แสดง "เกินเป้าหมาย …" = เวลารอ − เป้า ESI 3 (30 นาที) · เวลารอบนการ์ดน้อยกว่า LOS บนรายการเท่ากับช่วงเวลามาถึง → คัดกรอง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 2 (ส่วนบอร์ด) · ตัวอย่างในการ์ด: มาถึง 3 ชม. 40 นาที คัดกรองหลังมาถึง 10 นาที → รายการ "3 ชม. 40 นาที" · บอร์ด "รอ 3 ชม. 30 นาที" + "เกินเป้าหมาย 3 ชม."
```

### TC-SBH-4244-004 - ตรวจสอบ LOS ของผู้ป่วยกำลังตรวจยังนับต่อ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยกำลังตรวจ > จดค่า LOS และเวลามาถึง
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 3
```

### TC-SBH-4244-005 - ตรวจสอบ LOS ของผู้ป่วยรอจำหน่ายยังนับต่อ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ รอจำหน่าย
2. หาแถวผู้ป่วยรอจำหน่าย > จดค่า LOS และเวลามาถึง
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 3
```

### TC-SBH-4244-006 - ตรวจสอบ LOS ของผู้ป่วยรอเตียงยังนับต่อ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยรอเตียง (ขอ Admit แล้ว ยังไม่ได้เตียง · Visit ยังเปิด) > จดค่า LOS และเวลามาถึง
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 3
```

### TC-SBH-4244-007 - ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในหยุดที่เวลาได้เตียงครั้งแรก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ รับเป็นผู้ป่วยใน
2. หาแถวผู้ป่วยที่ได้เตียงแล้ว > จดค่า LOS · เวลามาถึง · เวลาได้เตียงครั้งแรก
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาได้เตียงครั้งแรก − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 4
```

### TC-SBH-4244-008 - ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในตรงกับเวลาออกจาก ER ในหน้า ER Summary

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Integration + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-008
Case Type: Happy
Test Type: Integration

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ รับเป็นผู้ป่วยใน
2. จดค่า LOS ของผู้ป่วยรายเดียวกับ TC-007
3. เปิดหน้า ER Summary ของผู้ป่วยรายเดิม > จดเวลามาถึงและเวลาออกจาก ER

## Expected Result
LOS บนรายการ = เวลาออกจาก ER − เวลามาถึง ตามหน้า ER Summary

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 4 ("ตรงกับเวลาออกจาก ER ในหน้า ER Summary")
```

### TC-SBH-4244-009 - ตรวจสอบ LOS ของผู้ป่วยจำหน่ายหยุดที่เวลายืนยันจำหน่าย

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ จำหน่าย
2. หาแถวผู้ป่วยที่ยืนยันจำหน่ายแล้ว > จดค่า LOS · เวลามาถึง · เวลายืนยันจำหน่าย
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลายืนยันจำหน่าย − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 5
```

### TC-SBH-4244-010 - ตรวจสอบ LOS ของผู้ป่วยส่งคลินิกอื่นหยุดที่เวลาส่งคลินิก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ ส่งคลินิกอื่น
2. หาแถวผู้ป่วยที่ส่งคลินิกอื่นแล้ว > จดค่า LOS · เวลามาถึง · เวลาส่งคลินิก
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาส่งคลินิก − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 5
```

### TC-SBH-4244-011 - ตรวจสอบ LOS ของผู้ป่วยเสร็จสิ้นที่ไม่ได้ยืนยันจำหน่ายหยุดที่เวลาปิด Visit

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ เสร็จสิ้น
2. หาแถวผู้ป่วยที่ปิด Visit โดยไม่ได้ยืนยันจำหน่าย (ไม่มี Admission) > จดค่า LOS · เวลามาถึง · เวลาปิด Visit
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปิด Visit − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 6
```

### TC-SBH-4244-012 - ตรวจสอบ LOS ของผู้ป่วยในแท็บยกเลิกแสดงเป็นขีด

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ ยกเลิก
2. ดูค่า LOS ของแถวผู้ป่วยที่ยกเลิก

## Expected Result
LOS แสดง "-"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 8
```

### TC-SBH-4244-013 - ตรวจสอบคอลัมน์ LOS แสดงเป็นค่าเริ่มต้นและอยู่หน้าคอลัมน์สถานะ

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-013
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user ER ที่ไม่เคยตั้งค่าคอลัมน์ > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. ดูหัวคอลัมน์ของตาราง

## Expected Result
มีคอลัมน์ "LOS" โดยไม่ต้องตั้งค่า · อยู่ติดหน้าคอลัมน์ "สถานะ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: cortex-ui ข้อ "วางไว้หน้าคอลัมน์ สถานะ และแสดงเป็นค่าเริ่มต้น" · ล้างค่าที่ตั้งไว้ด้วยปุ่ม คืนค่าเริ่มต้น ได้
```

### TC-SBH-4244-014 - ซ่อนคอลัมน์ LOS จากการตั้งค่าคอลัมน์

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-014
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. กดปุ่ม คอลัมน์ > เอาติ๊ก LOS ออก > คลิกพื้นที่ว่างปิดแผง
3. กดปุ่ม คอลัมน์ > ติ๊ก LOS กลับ

## Expected Result
เอาติ๊กออกแล้วคอลัมน์ LOS หายจากตาราง · ติ๊กกลับแล้วคอลัมน์ LOS แสดงอีกครั้ง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: cortex-ui ข้อ "ซ่อนได้จาก column settings"
```

### TC-SBH-4244-015 - เรียงคอลัมน์ LOS จากน้อยไปมากโดยแถวขีดอยู่ท้าย

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-015
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บที่มีทั้งแถวมีค่า LOS และแถว "-"
2. กดหัวคอลัมน์ LOS จนเรียงน้อยไปมาก
3. ไล่ดูค่า LOS ทุกแถว (ทุกหน้า)

## Expected Result
แถวเรียงตาม LOS น้อย → มาก · แถว "-" อยู่ท้ายสุด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 9 · แท็บที่มีแถว "-" ปนต้องยืนยันก่อนรัน (Requirement gap)
```

### TC-SBH-4244-016 - เรียงคอลัมน์ LOS จากมากไปน้อยโดยแถวขีดอยู่ท้าย

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-016
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บเดียวกับ TC-015
2. กดหัวคอลัมน์ LOS จนเรียงมากไปน้อย
3. ไล่ดูค่า LOS ทุกแถว (ทุกหน้า)

## Expected Result
แถวเรียงตาม LOS มาก → น้อย · แถว "-" อยู่ท้ายสุด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 9
```

### TC-SBH-4244-017 - ตรวจสอบรายการผู้ป่วย ER ยังเรียงเริ่มต้นตาม ESI แล้วตามคิว

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-017
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ (เปิดใหม่ ไม่กดเรียงคอลัมน์ใด)
2. ไล่ดู ESI และคิวของทุกแถว

## Expected Result
แถวเรียง ESI น้อย → มาก แล้วตามคิว เหมือนก่อนเพิ่มคอลัมน์ LOS · หัว LOS ไม่อยู่ในสถานะเรียง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: cortex-ui ข้อ "ไม่เปลี่ยน sort เริ่มต้น ESI → คิว"
```

### TC-SBH-4244-018 - ตรวจสอบการ์ดบนบอร์ดแสดงเวลารอคัดกรองตามรูปแบบเวลาใหม่

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-018
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > มุมมอง บอร์ด
2. ดูเวลารอบนการ์ดผู้ป่วยรอคัดกรองในคอลัมน์ Triage

## Expected Result
เวลารอคัดกรองแสดงแบบ "Y นาที" / "X ชม. Y นาที" (หรือ "< 1 นาที") นับจากเวลามาถึง · ไม่มีวินาที (ไม่ใช่ mm:ss)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 10 · รูปแบบเวลา "บนบอร์ดใช้กับ รอคัดกรอง"
```

### TC-SBH-4244-019 - ตรวจสอบการ์ดบนบอร์ดแสดงเวลารอเตียงตามรูปแบบเวลาใหม่

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-019
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > มุมมอง บอร์ด
2. ดูเวลาบนการ์ดผู้ป่วยรอเตียงในคอลัมน์ ED Boarding

## Expected Result
"รอเตียงมาแล้ว" แสดงแบบ "Y นาที" / "X ชม. Y นาที" นับจากเวลาขอ Admit · ไม่มีวินาที

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 10 · รูปแบบเวลา "บนบอร์ดใช้กับ รอเตียงมาแล้ว"
```

## TS-SBH-4244-EDG - LOS กรณีพิเศษของ Admission / การตั้งค่าคอลัมน์ / ค่าขอบของรูปแบบเวลา

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4244-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — รายการผู้ป่วย ER
- Requirement ที่อ้างอิง: SBH-4244 — [ER][ER Patient List] - เพิ่มคอลัมน์ "LOS" ในหน้ารายการผู้ป่วย ER

วัตถุประสงค์
- ยืนยัน LOS กรณีปิด Visit ขณะ Admission ยังเปิด / รอเตียงที่ปิด Visit แล้ว · ผู้ใช้ที่เคยตั้งค่าคอลัมน์ · รูปแบบเวลาที่ค่าขอบ (< 1 นาที / 1 ชม. / 24 ชม.)

ขอบเขต Requirement
- cortex-api: SSB · รอเตียงแต่ Visit ปิดแล้ว (SBH-3931)
- cortex-ui: ผู้ใช้ที่เคยตั้งค่าคอลัมน์ไว้ก็เห็นคอลัมน์ใหม่
- รูปแบบเวลา: < 1 นาที · ไม่แสดงวินาที · เกิน 24 ชม. ไม่มีหน่วยวัน
- Acceptance ข้อ 4 (กรณี SSB) · ข้อ 7

ความเสี่ยง
- LOS หยุดผิดจุดในกรณีที่ Visit กับ Admission ปิดไม่พร้อมกัน
- ผู้ใช้เดิมไม่เห็นคอลัมน์ใหม่เพราะค่าที่จำไว้ในเครื่อง
- รูปแบบเวลาผิดที่ค่าขอบ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ค่าขอบ < 1 นาที / 1 ชม. / 24 ชม. มาจากหัวข้อรูปแบบเวลาในการ์ด
```

### TC-SBH-4244-020 - ตรวจสอบ LOS ของผู้ป่วยรับเป็นผู้ป่วยในที่ปิด Visit ขณะ Admission ยังเปิดหยุดที่เวลาปิด Visit

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-020
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ > แท็บ รับเป็นผู้ป่วยใน
2. หาแถวผู้ป่วยที่ปิด Visit แล้วขณะ Admission ยังเปิด (SSB) > จดค่า LOS · เวลามาถึง · เวลาปิด Visit
3. รอ 2 นาที > โหลดหน้าใหม่ > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปิด Visit − เวลามาถึง · ค่าไม่เปลี่ยนหลังเวลาผ่านไป

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 4 (กรณี SSB) · cortex-api "visit completed ขณะที่ admission ยังเปิดอยู่"
```

### TC-SBH-4244-021 - ตรวจสอบ LOS ของผู้ป่วยรอเตียงที่ปิด Visit แล้วยังนับต่อ

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-021
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. หาแถวผู้ป่วยรอเตียงที่ปิด Visit แล้ว > จดค่า LOS และเวลามาถึง
3. รอ 2 นาที > ดูค่า LOS อีกครั้ง

## Expected Result
LOS = เวลาปัจจุบัน − เวลามาถึง · ค่าเพิ่มขึ้นตามเวลาที่ผ่านไป (ไม่หยุดที่เวลาปิด Visit)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Acceptance ข้อ 7 · กรณี SBH-3931
```

### TC-SBH-4244-022 - ตรวจสอบผู้ใช้ที่เคยตั้งค่าคอลัมน์ไว้เห็นคอลัมน์ LOS

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-022
Case Type: Edge
Test Type: Functional

## Test Step
1. ก่อน deploy: Login ด้วย user ER > มุมมอง รายการ > ปุ่ม คอลัมน์ > ซ่อนบางคอลัมน์ / ย้ายลำดับไว้
2. หลัง deploy: Login ด้วย user เดิมบนเครื่องเดิม > มุมมอง รายการ
3. ดูหัวคอลัมน์ของตาราง

## Expected Result
คอลัมน์ที่ตั้งไว้เดิมยังคงอยู่ · มีคอลัมน์ "LOS" เพิ่มติดหน้าคอลัมน์ "สถานะ"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: cortex-ui ข้อ "ผู้ใช้ที่เคยตั้งค่าคอลัมน์ไว้ก็เห็นคอลัมน์ใหม่" · ค่าตั้งคอลัมน์จำไว้ในเครื่อง (ไม่ใช่ server) ต้องใช้เครื่องเดิม · ถ้า deploy ไปแล้วก่อนเตรียม ให้ตั้งค่าแบบไม่มี LOS ไม่ได้ → ติด Blocked
```

### TC-SBH-4244-023 - แสดง LOS เป็น < 1 นาที เมื่อผู้ป่วยมาถึงยังไม่ถึง 1 นาที

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-023
Case Type: Edge
Test Type: UIUX

## Test Step
1. ลงทะเบียนผู้ป่วย ER รายใหม่
2. ภายใน 1 นาทีหลังลงทะเบียน: เมนู ห้องฉุกเฉิน > มุมมอง รายการ > ดูค่า LOS ของผู้ป่วยรายนั้น

## Expected Result
LOS แสดง "< 1 นาที"

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: รูปแบบเวลา "ยังไม่ถึง 1 นาที" · เทคนิค: BVA — ขอบล่าง 1 นาที
```

### TC-SBH-4244-024 - แสดง LOS เป็นนาทีเมื่อผู้ป่วยอยู่ใน ER ยังไม่ถึง 1 ชั่วโมง

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-024
Case Type: Edge
Test Type: UIUX

## Test Step
1. เมนู ห้องฉุกเฉิน > มุมมอง รายการ
2. ดูค่า LOS ของผู้ป่วยที่มาถึงไม่ถึง 1 ชั่วโมง (เช่น 50–59 นาที)

## Expected Result
LOS แสดง "Y นาที" · ไม่มีหน่วยชั่วโมงและวินาที

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: รูปแบบเวลา "Y นาที" · เทคนิค: BVA — ต่ำกว่าขอบ 1 ชม.
```

### TC-SBH-4244-025 - แสดง LOS เป็นชั่วโมงและนาทีเมื่อผู้ป่วยอยู่ใน ER ตั้งแต่ 1 ชั่วโมง

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-025
Case Type: Edge
Test Type: UIUX

## Test Step
1. เมนู ห้องฉุกเฉิน > มุมมอง รายการ
2. ดูค่า LOS ของผู้ป่วยที่มาถึงตั้งแต่ 1 ชั่วโมง (เช่น 1 ชม. 0–10 นาที)

## Expected Result
LOS แสดง "X ชม. Y นาที" · ไม่มีวินาที

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: รูปแบบเวลา "X ชม. Y นาที" · เทคนิค: BVA — ขอบ 1 ชม.
```

### TC-SBH-4244-026 - แสดง LOS เกิน 24 ชั่วโมงเป็นจำนวนชั่วโมงโดยไม่มีหน่วยวัน

Status: Not Run · Priority: Low · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4244-026
Case Type: Edge
Test Type: UIUX

## Test Step
1. เมนู ห้องฉุกเฉิน > มุมมอง รายการ (เลือกวันที่ให้เห็นผู้ป่วยที่ค้างใน ER)
2. ดูค่า LOS ของผู้ป่วยที่อยู่ใน ER เกิน 24 ชั่วโมงและ Visit ยังเปิด

## Expected Result
LOS แสดงเป็นชั่วโมง เช่น "26 ชม. 10 นาที" · ไม่มีคำว่า วัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: รูปแบบเวลา "เกิน 24 ชม. ยังนับเป็นชั่วโมง" · เทคนิค: BVA — เกินขอบ 24 ชม.
```

---

# EXE 4 — SBH-4249

> **ย้ายไปไฟล์แยก + สร้างใน Linear แล้ว 18 พ.ย. 2026** (EXE SBH-4342 · TC SBH-4346–4352) — ใช้ร่าง `SBH-4249_testcase_draft.md` (TC เดิม 4 ข้อ + แยกปุ่ม Copy เป็น 2 หน้า + EDG · รวม 7 TC) แทน EXE นี้

## EXE - CT - 2.10.0  (parent: SBH-4249)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : ER Physician Note, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ER Note (Pharmacist note) / เมนูบันทึกอาการแพ้
- Requirement ที่อ้างอิง: SBH-4249 — [ER][ER Note ] เพิ่ม Section Pharmacist Note
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- Section Pharmacist note ใน ER Note (แบบเดียวกับ Note to nurse) — แสดงและบันทึก
- ปุ่ม Copy ที่ section สรุปอาการแพ้ในเมนูบันทึกอาการแพ้

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

## TS-SBH-4249-HPY - เภสัชกรบันทึก Pharmacist note ใน ER Note และคัดลอกสรุปอาการแพ้

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4249-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ER Note / บันทึกอาการแพ้
- Requirement ที่อ้างอิง: SBH-4249 — [ER][ER Note ] เพิ่ม Section Pharmacist Note

วัตถุประสงค์
- ยืนยันว่าเภสัชกรที่ถูก Consult ประเมินแพ้ยาบันทึก Pharmacist note ใน ER Note ได้ และคัดลอกสรุปอาการแพ้มาใช้ได้

ขอบเขต Requirement
- Business Rule ข้อ 1–2 · AC ข้อ 1 (Section Pharmacist note เหมือน Note to nurse) · AC ข้อ 2 (Feature Copy)

ความเสี่ยง
- ผลประเมินแพ้ยาของเภสัชกรไม่ถูกบันทึกในเวชระเบียน ER
- คัดลอกสรุปอาการแพ้ไม่ครบ ทำให้ข้อมูลแพ้ยาผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user เภสัชกร (ตาม Business Rule) · ผู้ป่วย ER คัดกรองแล้ว มีรายการแพ้ยาอย่างน้อย 1 รายการที่มีสรุปอาการแพ้
- ถ้าเภสัชกรเปิด ER Note ไม่ได้ → ถาม BA ว่าใช้ role ไหน (Requirement gap)
```

### TC-SBH-4249-001 - ตรวจสอบ section Pharmacist note แสดงใน ER Note รูปแบบเดียวกับ Note to nurse

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER ที่คัดกรองแล้ว > เปิด ER Note
2. เลื่อนหา section Pharmacist note
3. เทียบกับ section Note to nurse ในหน้าเดียวกัน

## Expected Result
มี section "Pharmacist note" · หัว section และช่องพิมพ์ข้อความรูปแบบเดียวกับ Note to nurse (หัวพับ / เปิดได้ · ช่องพิมพ์ข้อความ)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4249-002 - บันทึกข้อความใน section Pharmacist note แล้วแสดงข้อความเดิมเมื่อเปิดใหม่

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER ที่คัดกรองแล้ว > เปิด ER Note
2. พิมพ์ข้อความในช่อง Pharmacist note (เช่น "ประเมินแพ้ยา Amoxicillin: ผื่นลมพิษ แนะนำหลีกเลี่ยงกลุ่ม Penicillin")
3. กด บันทึก
4. โหลดหน้าใหม่ > เปิด ER Note ของผู้ป่วยรายเดิม

## Expected Result
บันทึกสำเร็จ · ช่อง Pharmacist note แสดงข้อความเดิมครบทุกตัวอักษร

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 + Business Rule ข้อ 2
```

### TC-SBH-4249-003 - ตรวจสอบปุ่ม Copy แสดงที่ section สรุปอาการแพ้ในเมนูบันทึกอาการแพ้

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER ที่มีรายการแพ้ยา
2. เปิดเมนู บันทึกอาการแพ้
3. ดู section สรุปอาการแพ้

## Expected Result
section สรุปอาการแพ้มีปุ่ม Copy

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 · ตำแหน่งเมนูบันทึกอาการแพ้ต้องยืนยันก่อนรัน (Requirement gap)
```

### TC-SBH-4249-004 - คัดลอกสรุปอาการแพ้ด้วยปุ่ม Copy แล้ววางในช่อง Pharmacist note ได้ข้อความตรงกัน

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4249-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เภสัชกร > เปิดหน้าผู้ป่วย ER ที่มีรายการแพ้ยา > เมนู บันทึกอาการแพ้
2. จดข้อความใน section สรุปอาการแพ้ > กดปุ่ม Copy
3. เปิด ER Note > คลิกช่อง Pharmacist note > วาง (Ctrl+V)

## Expected Result
ข้อความที่วางในช่อง Pharmacist note ตรงกับข้อความสรุปอาการแพ้ทุกตัวอักษร

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 · การ์ดไม่บอกว่า Copy ไปที่ clipboard หรือเติมลง Pharmacist note ให้อัตโนมัติ → ปรับขั้น 3 ตามที่ BA ยืนยัน
```

---

# EXE 5 — SBH-4250

> **สร้างใน Linear แล้ว 18 พ.ย. 2026:** EXE SBH-4265 → Scenario SBH-4266 → TC SBH-4267 / 4268 / 4269 (ดู `SBH-4250_testcase_draft.md`)

## EXE - CT - 2.10.0  (parent: SBH-4250)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Disposition, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ใบรับรองแพทย์ (PDF)
- Requirement ที่อ้างอิง: SBH-4250 — [ER ][ใบรับรองแพทย์] ปรับ Form บน PDF
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- PDF ใบรับรองแพทย์: ไม่มี CID · มี HN แทนตำแหน่ง CID · ไม่มีเลข ว ที่ตำแหน่ง Running number

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- ใช้ใบรับรองแพทย์แบบ "ใบรับรองแพทย์" — แบบอื่นรอ BA ยืนยัน (Requirement gap)
```

## TS-SBH-4250-HPY - ใบรับรองแพทย์ ER แสดง HN แทนเลขบัตรประชาชนและไม่มีเลข ว

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4250-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ใบรับรองแพทย์
- Requirement ที่อ้างอิง: SBH-4250 — [ER ][ใบรับรองแพทย์] ปรับ Form บน PDF

วัตถุประสงค์
- ยืนยันว่า PDF ใบรับรองแพทย์ที่สร้างจาก ER ไม่มี CID และเลข ว · แสดง HN ในตำแหน่งเดิมของ CID

ขอบเขต Requirement
- AC ข้อ 1–3

ความเสี่ยง
- ข้อมูลส่วนบุคคล (CID) หลุดออกไปกับเอกสารที่ให้ผู้ป่วย
- ตำแหน่ง HN ทับข้อความอื่นบน PDF

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user แพทย์ ER · ผู้ป่วย ER ที่มีเลขบัตรประชาชน 13 หลัก · แพทย์มีเลข ว ในระบบ
- สร้างใบรับรองแพทย์ 1 ใบ ใช้ตรวจทั้ง 3 TC
```

### TC-SBH-4250-001 - ตรวจสอบใบรับรองแพทย์ไม่แสดงเลขบัตรประชาชน

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4250-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา ใบรับรองแพทย์
2. เลือกแบบ "ใบรับรองแพทย์" > กรอกช่องบังคับ > กด บันทึก
3. เปิด PDF ใบรับรองแพทย์ที่สร้าง
4. ค้นหาเลขบัตรประชาชนของผู้ป่วยทั้งหน้า

## Expected Result
PDF ไม่มีเลขบัตรประชาชน (CID) ของผู้ป่วยทุกตำแหน่ง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4250-002 - ตรวจสอบใบรับรองแพทย์แสดง HN ที่ตำแหน่งเดิมของเลขบัตรประชาชน

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4250-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. เปิด PDF ใบรับรองแพทย์ที่สร้างใน TC-001
2. ดูตำแหน่งที่เดิมเคยแสดงเลขบัตรประชาชน (เทียบกับใบที่สร้างก่อน deploy)

## Expected Result
ตำแหน่งเดิมของ CID แสดง HN ของผู้ป่วยถูกต้อง · ไม่ทับข้อความอื่น

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 3
```

### TC-SBH-4250-003 - ตรวจสอบใบรับรองแพทย์ไม่แสดงเลข ว ที่ตำแหน่ง Running number

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4250-003
Case Type: Happy
Test Type: Functional

## Test Step
1. เปิด PDF ใบรับรองแพทย์ที่สร้างใน TC-001
2. ดูตำแหน่ง Running number มุมขวาบนของ PDF

## Expected Result
ตำแหน่ง Running number ไม่มีเลข ว (เลขใบอนุญาตประกอบวิชาชีพ) ของแพทย์

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2 · Running number อยู่มุมขวาบนของใบ (ผู้ใช้ยืนยัน 18 พ.ย. 2026)
```

---

# EXE 6 — SBH-4251

> **ใช้ไม่ได้แล้ว (18 พ.ย. 2026)** — การ์ดแก้ AC 13:45 (ข้อ 2.1 ขีดฆ่า · เพิ่ม 2.2 / 2.3) · ใช้ร่างใหม่ `SBH-4251_testcase_draft.md` (TC 8 ข้อ) แทน EXE นี้

## EXE - CT - 2.10.0  (parent: SBH-4251)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : ER Physician Note, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ส่วนการจำแนกผู้ป่วย (ฟอร์มคัดกรอง ER / ER Physician Note)
- Requirement ที่อ้างอิง: SBH-4251 — [ER][ Overview ] ปรับ Fast track
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ลำดับตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type
- เลือก Trauma Fast Track แล้วประเภทฉุกเฉินเป็น Trauma อัตโนมัติ

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

## TS-SBH-4251-HPY - ตัวเลือก Trauma / Non-Trauma อยู่ก่อน Fast Track และ Trauma Fast Track ตั้งค่า Trauma ให้

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4251-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ส่วนการจำแนกผู้ป่วย
- Requirement ที่อ้างอิง: SBH-4251 — [ER][ Overview ] ปรับ Fast track

วัตถุประสงค์
- ยืนยันว่าผู้ใช้เลือกประเภท Trauma / Non-Trauma ก่อน Fast Track และเลือก Trauma Fast Track แล้วประเภทฉุกเฉินเป็น Trauma ให้เอง

ขอบเขต Requirement
- AC ข้อ 1 · AC ข้อ 2.1

ความเสี่ยง
- เลือก Trauma Fast Track แต่ประเภทฉุกเฉินค้างเป็น Non-Trauma → ER Physician Note เปิดฟอร์มผิดโหมด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER — TC-001 / 003 / 004 · user แพทย์ ER — TC-002
- ผู้ป่วย ER A ยังไม่คัดกรอง — TC-001 / 003 / 004 · ผู้ป่วย ER B คัดกรองแล้ว — TC-002
- ต้องสลับทั้ง 2 หน้าจอไหม รอ BA ยืนยัน (Requirement gap)
```

### TC-SBH-4251-001 - ตรวจสอบตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type ในฟอร์มคัดกรอง ER

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ที่ฟอร์มคัดกรอง ER ดูส่วนการจำแนกผู้ป่วย

## Expected Result
ตัวเลือกประเภทฉุกเฉิน Trauma / Non-Trauma อยู่ด้านหน้า (ก่อน) Suspect Fast Track Type

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 · การ์ดแม่ข้อ 5 "สลับปุ่ม trauma กับ fast track"
```

### TC-SBH-4251-002 - ตรวจสอบตัวเลือก Trauma / Non-Trauma อยู่ก่อน Suspect Fast Track Type ใน ER Physician Note

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER B (คัดกรองแล้ว)
2. ที่แผง ER Physician Note ดูส่วนการจำแนกผู้ป่วย

## Expected Result
ตัวเลือกประเภทฉุกเฉิน Trauma / Non-Trauma อยู่ด้านหน้า (ก่อน) Suspect Fast Track Type

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4251-003 - ตรวจสอบเลือก Trauma Fast Track แล้วประเภทฉุกเฉินเปลี่ยนเป็น Trauma อัตโนมัติ

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > กด Patient Card ของผู้ป่วย ER A (ยังไม่คัดกรอง)
2. ที่ส่วนการจำแนกผู้ป่วย ดูประเภทฉุกเฉินตั้งต้น (Non-Trauma)
3. Suspect Fast Track Type เลือก "Trauma Fast Track"
4. ดูประเภทฉุกเฉิน

## Expected Result
ประเภทฉุกเฉินเปลี่ยนจาก Non-Trauma เป็น Trauma ทันทีโดยไม่ต้องกดเอง

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2.1
```

### TC-SBH-4251-004 - บันทึกคัดกรอง ER ที่เลือก Trauma Fast Track แล้วประเภทฉุกเฉินที่บันทึกเป็น Trauma

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4251-004
Case Type: Happy
Test Type: Functional

## Test Step
1. ต่อจาก TC-003 กรอกช่องบังคับของฟอร์มคัดกรองให้ครบ (สัญญาณชีพครบชุด) > กด บันทึก
2. Login ด้วย user แพทย์ ER > เปิดผู้ป่วยรายเดิม > ดูส่วนการจำแนกผู้ป่วยใน ER Physician Note

## Expected Result
บันทึกคัดกรองสำเร็จ · ประเภทฉุกเฉิน = Trauma และ Suspect Fast Track Type = Trauma Fast Track · ER Physician Note เปิดโหมด Trauma

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2.1 · ตรวจว่าค่าที่ตั้งให้อัตโนมัติถูกบันทึกจริง
```

---

# EXE 7 — SBH-4252

## EXE - CT - 2.10.0  (parent: SBH-4252)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Queue, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — เลขคิว ER (บอร์ด / รายการผู้ป่วย)
- Requirement ที่อ้างอิง: SBH-4252 — [ER] [ Queue ] ปรับ Prefix Queue
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- รูปแบบเลขคิว ER = E + เลข 3 หลัก บนการ์ดบอร์ดและในรายการผู้ป่วย ER

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

## TS-SBH-4252-HPY - เลขคิว ER แสดงเป็น E ตามด้วยเลข 3 หลัก

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4252-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — คิว ER
- Requirement ที่อ้างอิง: SBH-4252 — [ER] [ Queue ] ปรับ Prefix Queue

วัตถุประสงค์
- ยืนยันว่าผู้ป่วย ER ที่ลงทะเบียนหลัง deploy ได้เลขคิวรูปแบบ E + เลข 3 หลัก และแสดงตรงกันทุกจุด

ขอบเขต Requirement
- AC ข้อ 1.1

ความเสี่ยง
- เลขคิวรูปแบบไม่ตรงกันระหว่างหน้าจอ ทำให้เรียกคิวผิดคน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER · ลงทะเบียนผู้ป่วย ER ใหม่หลัง deploy 1 ราย ใช้ทั้ง 2 TC
```

### TC-SBH-4252-001 - ตรวจสอบเลขคิว ER บนการ์ดบอร์ดขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4252-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > ลงทะเบียนผู้ป่วย ER รายใหม่
2. เมนู ห้องฉุกเฉิน > มุมมอง บอร์ด > ดูเลขคิวบนการ์ดผู้ป่วยรายนั้น

## Expected Result
เลขคิวขึ้นต้นด้วย "E" ตามด้วยเลข 3 หลัก (เลขน้อยกว่า 100 เติม 0 ด้านหน้า เช่น E001 / E012)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1 · การ์ดแม่ข้อ 9
```

### TC-SBH-4252-002 - ตรวจสอบเลขคิว ER ในหน้ารายการผู้ป่วย ER ขึ้นต้นด้วย E ตามด้วยเลข 3 หลัก

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Queue + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4252-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เมนู ห้องฉุกเฉิน > สลับเป็นมุมมอง รายการ
2. ดูคอลัมน์คิวของผู้ป่วยรายเดียวกับ TC-001

## Expected Result
คอลัมน์คิวแสดง "E" + เลข 3 หลัก ตรงกับเลขบนการ์ดบอร์ด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1
```

---

# EXE 8 — SBH-4253

## EXE - CT - 2.10.0  (parent: SBH-4253)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : Disposition, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — Disposition
- Requirement ที่อ้างอิง: SBH-4253 — [ER] [ Disposition ] เพิ่ม Free Text box
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ช่อง Free Text หลังเลือก รับรักษาไว้ที่ IPD — แสดง / บันทึก
- ไม่แสดงช่อง Free Text กับผลจำหน่ายอื่น

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- การ์ดแม่ข้อ 10 "แก้ฟอร์ม discharge ให้ระบุ IPD ไปไหน"
```

## TS-SBH-4253-HPY - ระบุรายละเอียด IPD ในช่อง Free Text ของ Disposition

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4253-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — Disposition
- Requirement ที่อ้างอิง: SBH-4253 — [ER] [ Disposition ] เพิ่ม Free Text box

วัตถุประสงค์
- ยืนยันว่าแพทย์เลือก รับรักษาไว้ที่ IPD แล้วพิมพ์ระบุรายละเอียดในช่อง Free Text และบันทึกได้

ขอบเขต Requirement
- AC ข้อ 1.1

ความเสี่ยง
- ไม่รู้ว่าผู้ป่วยต้องไปหอผู้ป่วยไหน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user แพทย์ ER · ผู้ป่วย ER ที่แพทย์บันทึก ER Physician Note (มี Diagnosis) แล้ว
```

### TC-SBH-4253-001 - ตรวจสอบช่อง Free Text แสดงหลังเลือก รับรักษาไว้ที่ IPD ใน Disposition

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4253-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา Disposition
2. เลือก รับรักษาไว้ที่ IPD

## Expected Result
มีช่อง Free Text ให้พิมพ์แสดงขึ้นหลังเลือก รับรักษาไว้ที่ IPD

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1
```

### TC-SBH-4253-002 - บันทึก Disposition รับรักษาไว้ที่ IPD พร้อมข้อความ Free Text แล้วแสดงข้อความเดิมเมื่อเปิดใหม่

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4253-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา Disposition
2. เลือก รับรักษาไว้ที่ IPD > พิมพ์ในช่อง Free Text (เช่น "รับไว้ที่หอผู้ป่วยอายุรกรรมชาย 1")
3. กรอกช่องบังคับอื่นให้ครบ > กด บันทึก
4. โหลดหน้าใหม่ > เปิด Disposition ของผู้ป่วยรายเดิม

## Expected Result
บันทึกสำเร็จ · ช่อง Free Text แสดงข้อความเดิมครบทุกตัวอักษร

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1
```

## TS-SBH-4253-EDG - ช่อง Free Text แสดงเฉพาะเมื่อเลือก รับรักษาไว้ที่ IPD

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4253-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — Disposition
- Requirement ที่อ้างอิง: SBH-4253 — [ER] [ Disposition ] เพิ่ม Free Text box

วัตถุประสงค์
- ยืนยันว่าช่อง Free Text ไม่แสดงกับผลจำหน่ายอื่น และหายเมื่อเปลี่ยนจาก IPD

ขอบเขต Requirement
- AC ข้อ 1.1 ("หลังเลือก รับรักษาไว้ที่ IPD")

ความเสี่ยง
- ช่อง Free Text ค้างอยู่กับผลจำหน่ายอื่น บันทึกข้อความ IPD ไปกับผู้ป่วยที่ไม่ได้ Admit

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4253-003 - ตรวจสอบช่อง Free Text ไม่แสดงเมื่อเลือกผลจำหน่ายอื่นที่ไม่ใช่ รับรักษาไว้ที่ IPD

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : Disposition + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4253-003
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > เมนูขวา Disposition
2. เลือกผลจำหน่ายอื่น (เช่น Discharge) > ดูว่ามีช่อง Free Text ไหม
3. เปลี่ยนเป็น รับรักษาไว้ที่ IPD > เปลี่ยนกลับเป็นผลจำหน่ายอื่น

## Expected Result
ผลจำหน่ายอื่นไม่มีช่อง Free Text · เปลี่ยนจาก IPD เป็นผลจำหน่ายอื่นแล้วช่อง Free Text หาย

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1 · **นอก AC** (ตรวจฝั่งที่ไม่ควรแสดง) — ตัดออกได้ · เทคนิค: State Transition
```

---

# EXE 9 — SBH-4254

## EXE - CT - 2.10.0  (parent: SBH-4254)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : ER Physician Note, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — หน้า Overview (Clinical Summary · ช่องแพทย์)
- Requirement ที่อ้างอิง: SBH-4254 — [ER] [ Overview ] เพิ่มแพทย์ผู้ร่วมรักษา
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- แก้ไขแพทย์คนแรก · เพิ่มแพทย์ผู้ร่วมรักษา ในหน้า Overview

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

## TS-SBH-4254-HPY - แก้ไขแพทย์และเพิ่มแพทย์ผู้ร่วมรักษาในหน้า Overview

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4254-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — หน้า Overview
- Requirement ที่อ้างอิง: SBH-4254 — [ER] [ Overview ] เพิ่มแพทย์ผู้ร่วมรักษา

วัตถุประสงค์
- ยืนยันว่าแก้ไขแพทย์คนแรกและเพิ่มแพทย์ผู้ร่วมรักษาในช่องแพทย์ของหน้า Overview ได้

ขอบเขต Requirement
- AC ข้อ 1–2 · รูปในการ์ด (ช่อง แพทย์ ใน Clinical Summary)

ความเสี่ยง
- บันทึกแพทย์ผู้รักษาผิดคนแล้วแก้ไม่ได้ · ไม่มีชื่อแพทย์ที่ร่วมรักษาในเวชระเบียน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user แพทย์ ER · ผู้ป่วย ER ที่ช่องแพทย์มีแพทย์คนแรกแล้ว · แพทย์อีก 2 คนในระบบสำหรับเลือก
```

### TC-SBH-4254-001 - แก้ไขแพทย์คนแรกในหน้า Overview แล้วแสดงชื่อแพทย์ใหม่

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4254-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > แท็บ Overview
2. ที่ Clinical Summary ช่อง แพทย์ แก้ไขจากแพทย์คนแรกเป็นแพทย์อีกคน > บันทึก
3. โหลดหน้าใหม่ > ดูช่อง แพทย์

## Expected Result
ช่อง แพทย์ แสดงชื่อแพทย์ใหม่ · โหลดหน้าใหม่ยังเป็นแพทย์ใหม่

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4254-002 - เพิ่มแพทย์ผู้ร่วมรักษาในหน้า Overview แล้วแสดงชื่อแพทย์ผู้ร่วมรักษา

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : ER Physician Note + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4254-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิดหน้าผู้ป่วย ER > แท็บ Overview
2. ที่ Clinical Summary เพิ่มแพทย์ผู้ร่วมรักษา 1 คน > บันทึก
3. โหลดหน้าใหม่ > ดูช่องแพทย์

## Expected Result
แสดงชื่อแพทย์ผู้ร่วมรักษาเพิ่มจากแพทย์คนแรก · แพทย์คนแรกยังคงเดิม · โหลดหน้าใหม่ยังแสดงครบ

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 2
```

---

# EXE 10 — SBH-4255

## EXE - CT - 2.10.0  (parent: SBH-4255)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : improve sticker, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — พิมพ์ Sticker Lab
- Requirement ที่อ้างอิง: SBH-4255 — [ER] [ Sticker ] Lab
- Environment: Dev-X / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- เมนูปริ้น Sticker Lab · ขนาดสติ๊กเกอร์ตามที่การ์ดกำหนด

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

## TS-SBH-4255-HPY - พิมพ์ Sticker Lab ขนาดแปะบน tube ได้

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : improve sticker + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4255-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — Sticker Lab
- Requirement ที่อ้างอิง: SBH-4255 — [ER] [ Sticker ] Lab

วัตถุประสงค์
- ยืนยันว่าพิมพ์ Sticker Lab จาก ER ได้ และขนาดแปะบน tube ได้

ขอบเขต Requirement
- AC ข้อ 1.1–1.2

ความเสี่ยง
- สติ๊กเกอร์ใหญ่เกิน tube แปะไม่ได้ / ข้อมูลถูกตัด ทำให้ระบุตัวอย่างผิดคน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- user พยาบาล ER · ผู้ป่วย ER ที่มี Order Lab อย่างน้อย 1 รายการ
- ตำแหน่งเมนู / ความหมายของขนาด "13×75 mm 40 mm" รอ BA ยืนยัน (Requirement gap)
```

### TC-SBH-4255-001 - ตรวจสอบเมนูพิมพ์ Sticker Lab แสดงให้เลือกในหน้าผู้ป่วย ER

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : improve sticker + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4255-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เปิดหน้าผู้ป่วย ER ที่มี Order Lab
2. หาเมนูพิมพ์สติ๊กเกอร์ของผู้ป่วยรายนั้น

## Expected Result
มีเมนู "ปริ้น Sticker Lab" ให้กด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.1
```

### TC-SBH-4255-002 - พิมพ์ Sticker Lab แล้วได้สติ๊กเกอร์ขนาดตามที่การ์ดกำหนด

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : improve sticker + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4255-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เปิดหน้าผู้ป่วย ER ที่มี Order Lab
2. กดเมนู ปริ้น Sticker Lab
3. ดูขนาดกระดาษในหน้าตัวอย่างก่อนพิมพ์ / ไฟล์ PDF ที่ได้

## Expected Result
ขนาดสติ๊กเกอร์ตรงกับที่การ์ดกำหนด "13×75 mm 40 mm" (แปะบน tube ได้)

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1.2 · ความหมายของขนาดต้องยืนยันกับ BA ก่อนรัน
```

### TC-SBH-4255-003 - ตรวจสอบข้อมูลบน Sticker Lab อยู่ในกรอบสติ๊กเกอร์ขนาดใหม่

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : improve sticker + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4255-003
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user พยาบาล ER > เปิดหน้าผู้ป่วย ER ที่มี Order Lab
2. กดเมนู ปริ้น Sticker Lab
3. ดูข้อมูลบนสติ๊กเกอร์ในหน้าตัวอย่างก่อนพิมพ์ / ไฟล์ PDF ที่ได้

## Expected Result
ข้อมูลทุกบรรทัดบนสติ๊กเกอร์อยู่ในกรอบ ไม่ล้น ไม่ถูกตัด อ่านได้

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 (ให้แปะบน tube ได้) · ข้อมูลที่ต้องมีบนสติ๊กเกอร์รอ BA ยืนยัน (Requirement gap)
```
