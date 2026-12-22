# Draft Test Structure — SBH-4451

> **16 ธ.ค. ปรับชุดตามสเปก v3 แล้ว — ฉบับล่าสุดดู `SBH-4451_testcase_revision_v3.md` (64 TC · TC ใหม่ SBH-5128–5156) · body ในไฟล์นี้ของ TC ที่แก้ล้าสมัยแล้ว**
> สถานะ: **สร้างใน Linear แล้ว (2026-12-16)** — EXE SBH-5070 (`EXE - CT - V2.10.0`) → HPY SBH-5071 (TC 001–027 = SBH-5074–5100) · UHP SBH-5072 (TC 028–030 = SBH-5101–5103) · EDG SBH-5073 (TC 031–035 = SBH-5104–5108) · Not Run · ห้ามสร้างซ้ำ
> - connector เป็น Pearsu (ผู้ใช้เลือก "สร้างเลย assign ผม") · Assignee Suchat · label เพิ่ม `Suchart ( Jame ) 🥷` + `VERSION 2.10.0`
> - ผู้ใช้ยืนยัน 16 ธ.ค.: **CT - 2.10.0** · Env **SBH Dev / SBH Prod** · Label `QA Module : OPD` + `QA Sub-module / Feature : EMR` ทุก TC · **ใส่พฤติกรรมที่ Dev ทำเพิ่มนอกการ์ดเป็น TC ด้วย** (TC-008 / 028 / 029 / 034 / 035)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ไม่มี Sub-Issue / EXE เดิม (ค้น `SBH-4451` ในทีม SBH Project แล้ว เจอแค่การ์ดแม่)
> - ชื่อแท็บ / ปุ่มที่อ้างในขั้นตอนมาจากภาพในการ์ดและ Comment ของ Dev (Local stack) — บน SBH Dev อาจต่างกัน ตรวจตาม Flow

Requirement: SBH-4451 — [EYE] [ EMR ] Form Eye
URL: https://linear.app/cortexcloud/issue/SBH-4451/eye-emr-form-eye
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: High · State: In Review · Cycle: ไม่มี · Milestone: ไม่มี
Labels: Eye Clinc, Feature for golive - SBH · Assignee: Thanadon (Modern) · Related: SBH-4537 [Validation] Validate Clinic - รวม Issue
PR: cortex-ui #3427 / #3451 · cortex-api #3720 / #3733 · cortex-testing #1981 / #1993 (ทุกตัวเป็น V2.10.0) → Scope / Version = 2.10.0

ข้อในการ์ด
1. **VA** — เพิ่ม template ลงข้อมูล: (1) Input VA (2) View VA · ภาพ: ฟอร์ม Visual Acuity (วิธีวัด Snellen chart · เวลาที่วัด · OD / OS · แถว VA (sc) / VA with pinhole / VA with glasses / VA by Allen card · ช่องที่สอง = ตัวอักษรที่อ่านขาด / เกิน · แสดง logMAR · "ค่าที่บันทึกขึ้นที่ สรุปค่าสายตา บนสุดของ OPD Note") + ตารางเทียบ V1 / V2 / V3 คอลัมน์ "เทียบครั้งก่อน" (+0.08 = คงที่ · แถวที่ไม่ตรวจแสดง "ไม่ได้ตรวจ" / "—")
2. **เอกสารเครื่องมือตา** — อัปโหลด PDF ที่ export จากเครื่อง · ปรับการดู Doc: (1) แบ่ง category (2) ดู history แยก category ได้ · ภาพ: รายการแยกกลุ่มตาม Visit (เครื่องมือ · ตา · วัดเมื่อ · ไฟล์) + หน้าต่างรายละเอียดมีตัวอย่าง PDF และ "ประวัติ IOP ทุก visit"
3. **PE form จักษุ** — แยกตาซ้าย / ขวา · เลือกปกติ / ไม่ปกติ · ไม่ปกติเพิ่มรายละเอียดได้ (พิมพ์เอง + Suggestion) · ปกติทั้งหมด / ไม่ปกติทั้งหมด · ล้างทั้งหมด · ล้างบางรายการ (การ์ดระบุ "ตัวอย่างที่มียังไม่ครบ")
4. **แจ้งเตือนยา** — ผู้ป่วยกำลังใช้ยา Chloroquine / Hydroxychloroquine (ยามีผลต่อการมองเห็น) ต้องแจ้งแพทย์ · ภาพ: กรอบแดง "แจ้งเตือน: ผู้ป่วยอยู่ระหว่างใช้ยาที่มีผลข้างเคียงต่อการมองเห็น" + จำนวนรายการ + ตาราง ชื่อยา / ขนาด / วิธีใช้ / ทานมาแล้ว / คงเหลือ

Comment ในการ์ด (Thanadon · Local stack 14–15 ธ.ค. · บางส่วนยังไม่ merge) — ใช้เป็นแนวขั้นตอน ไม่ใช่ requirement
- เอกสาร: แท็บ "เอกสารเครื่องมือตา" เฉพาะ Visit คลินิกตา · รับ PDF / JPG / PNG / DICOM ไม่เกิน 20 MB · ชิปกรองตามเครื่องมือ · Drawer ก่อนหน้า / ถัดไป · ลบผ่าน Popconfirm
- VA: แท็บ "ประวัติค่าสายตา" · Snellen 20/40 = logMAR 0.3 · เทียบ 3 Visit ผ่าน · VA with glasses เคยบันทึกไม่ได้ (แก้แล้ว) · เปิดฟอร์มแล้วป้ายเป็น Draft เอง (แก้แล้ว รอ merge)
- PE: 12 แถว · Suggestion ต่อท้ายข้อความที่พิมพ์เอง · บันทึกแล้วเปิดใหม่ตรง 24 ช่อง
- แจ้งเตือน: จับคู่จากชื่อยา (ไม่ใช่ ATC) · role physician ตั้งต้นไม่มีสิทธิ์ prescription:view → ไม่เห็นแจ้งเตือน · แสดงในหน้าสรุป OPD (ไม่เห็นในแผง EMR preset opdV2)

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบการแสดงแท็บเอกสารเครื่องมือตาใน Visit ของคลินิกตา | Visit คลินิกตามีแท็บเอกสารเครื่องมือตา · เปิดแท็บได้ |
| 002 | HPY | บันทึกการอัปโหลดไฟล์ PDF ผลตรวจจากเครื่องมือตาพร้อมระบุเครื่องมือ ตา และวันเวลาที่วัด | แจ้งอัปโหลดสำเร็จ · ไฟล์ขึ้นในกลุ่ม Visit วันนี้ พร้อมเครื่องมือ / ตา / วัดเมื่อ / ผู้อัปโหลด ตรงที่กรอก |
| 003 | HPY | ตรวจสอบการแสดงรายการเอกสารเครื่องมือตาแยกกลุ่มตาม Visit | แยกกลุ่มตาม Visit · หัวกลุ่มมีวันที่ เลข Visit แพทย์ จำนวนไฟล์ · Visit ปัจจุบันมีป้าย "วันนี้" · แต่ละแถวมี เครื่องมือ / ตา / วัดเมื่อ / ไฟล์ |
| 004 | HPY | ตรวจสอบการกรองรายการเอกสารตามเครื่องมือ | ตัวกรองแต่ละเครื่องมือแสดงจำนวนไฟล์ถูกต้อง · เลือกแล้วเหลือเฉพาะไฟล์ของเครื่องมือนั้น |
| 005 | HPY | ตรวจสอบการดูประวัติไฟล์ของเครื่องมือเดียวกันทุก Visit | แสดงประวัติเครื่องมือนั้นทุก Visit ครบ เรียงล่าสุดก่อน พร้อมตา + วัดเมื่อ · ไม่มีไฟล์เครื่องมืออื่น · กดรายการแล้วเปลี่ยนไปไฟล์ของ Visit นั้น |
| 006 | HPY | ตรวจสอบการเปิดดูตัวอย่างไฟล์ PDF ผลตรวจจากเครื่องมือตา | แสดงตัวอย่าง PDF อ่านได้ · รายละเอียด เครื่องมือ / ตา / วัดเมื่อ / Visit / ผู้อัปโหลด / ชนิดและขนาดไฟล์ ถูกต้อง |
| 007 | HPY | ตรวจสอบการเปิดดูตัวอย่างไฟล์รูปภาพ JPG ผลตรวจจากเครื่องมือตา | แสดงรูปภาพได้ · ชนิดไฟล์เป็น JPG / รูปภาพ |
| 008 | HPY | บันทึกการลบไฟล์เอกสารเครื่องมือตาหลังกดยืนยัน | มีกล่องยืนยันก่อนลบ · แจ้งลบสำเร็จ · ไฟล์หายจากรายการ · จำนวนไฟล์ลดลง |
| 009 | HPY | บันทึกค่า VA ด้วย Snellen chart แยกตาขวา (OD) และตาซ้าย (OS) | บันทึกสำเร็จ · เปิดใหม่ วิธีวัด / เวลาที่วัด / ค่า 6 ช่อง (sc · pinhole · glasses × OD / OS) ตรงที่กรอก |
| 010 | HPY | ตรวจสอบการแสดงค่า logMAR ตามค่า Snellen ที่เลือก | 20/20 = 0.00 · 20/30 = 0.18 · 20/40 = 0.30 · 20/50 -1 = 0.42 |
| 011 | HPY | บันทึกค่าตัวอักษรที่อ่านขาดหรือเกินในช่องที่สองของค่า VA | เปิดใหม่ค่าบวก / ลบตรง · ประวัติแสดงแบบ 20/40⁻² |
| 012 | HPY | บันทึกค่า VA ด้วย Allen card | บันทึกสำเร็จ · เปิดใหม่ค่า Allen card OD / OS ตรงที่กรอก |
| 013 | HPY | ตรวจสอบการแสดงค่าที่บันทึกในส่วนสรุปค่าสายตาบนสุดของ OPD Note | ส่วนสรุปค่าสายตาบนสุดของ OPD Note แสดงค่า VA ล่าสุดตรงกับที่บันทึก |
| 014 | HPY | ตรวจสอบการแสดงประวัติค่าสายตาเรียงตาม Visit | คอลัมน์ V1 / V2 / V3 พร้อมวันเวลา เรียงตาม Visit · ค่า Snellen + logMAR แต่ละ Visit ตรงที่บันทึก · Visit ล่าสุดถูกเน้น |
| 015 | HPY | ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาดีขึ้น | เทียบครั้งก่อน -0.30 + ป้าย "ดีขึ้น" |
| 016 | HPY | ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาแย่ลง | เทียบครั้งก่อน +0.30 + ป้าย "แย่ลง" |
| 017 | HPY | ตรวจสอบการแสดงฟอร์มตรวจร่างกายตาแยกตาขวา (OD) และตาซ้าย (OS) | ฟอร์มแยกคอลัมน์ OD ตาขวา / OS ตาซ้าย · ทุกแถวมีปกติ / ไม่ปกติ ทั้ง 2 ตา · มีปุ่มปกติทั้งหมด / ไม่ปกติทั้งหมด / ล้างทั้งหมด แยกแต่ละตา |
| 018 | HPY | ตรวจสอบการเลือกปกติรายแถวแล้วแสดงข้อความตั้งต้น | เลือกปกติแล้วแสดงข้อความตั้งต้นของแถวนั้น เช่น Cornea "Clear" · แถวอื่น / ตาอีกข้างไม่เปลี่ยน |
| 019 | HPY | ตรวจสอบการเลือกไม่ปกติแล้วเพิ่มรายละเอียดจาก Suggestion | แสดง Suggestion ของแถวนั้น · เลือก 2 รายการแล้วช่องรายละเอียดเป็น "NS2+, Cortical" |
| 020 | HPY | ตรวจสอบการเลือกไม่ปกติแล้วพิมพ์รายละเอียดเอง | พิมพ์รายละเอียดเองได้ · ข้อความคงอยู่ในช่องของแถวนั้น |
| 021 | HPY | ตรวจสอบการกดปกติทั้งหมดของตาข้างเดียว | ทุกแถวของ OD เป็นปกติพร้อมข้อความตั้งต้น · OS ไม่เปลี่ยน |
| 022 | HPY | ตรวจสอบการกดไม่ปกติทั้งหมดของตาข้างเดียว | ทุกแถวของ OD เป็นไม่ปกติ · OS ไม่เปลี่ยน |
| 023 | HPY | ตรวจสอบการล้างข้อมูลทั้งหมดของตาข้างเดียว | ทุกแถวของ OD ว่าง (ไม่เลือก + ไม่มีรายละเอียด) · OS ไม่เปลี่ยน |
| 024 | HPY | ตรวจสอบการล้างข้อมูลบางรายการ | เฉพาะแถวที่ล้างว่าง · แถวอื่นและตาอีกข้างไม่เปลี่ยน |
| 025 | HPY | บันทึกฟอร์มตรวจร่างกายตาแล้วเปิดใหม่ค่าตรงทั้งสองตา | บันทึกสำเร็จ · เปิดใหม่ ปกติ / ไม่ปกติ และรายละเอียดทุกแถวทั้ง OD / OS ตรงที่บันทึก |
| 026 | HPY | ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยา Hydroxychloroquine | แพทย์เห็นกรอบแจ้งเตือนยาที่มีผลต่อการมองเห็น · มีแถว Hydroxychloroquine พร้อม ขนาด / วิธีใช้ / ทานมาแล้ว / คงเหลือ |
| 027 | HPY | ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยา Chloroquine | แพทย์เห็นกรอบแจ้งเตือน · มีแถว Chloroquine พร้อม ขนาด / วิธีใช้ / ทานมาแล้ว / คงเหลือ |
| 028 | UHP | ตรวจสอบการอัปโหลดไฟล์เอกสารเครื่องมือตาชนิดที่ไม่รองรับ | แจ้งเตือนพร้อมเหตุผล (รับเฉพาะ PDF / JPG / PNG / DICOM) · ไฟล์ไม่ถูกเพิ่ม |
| 029 | UHP | ตรวจสอบการอัปโหลดไฟล์เอกสารเครื่องมือตาที่มีขนาดเกิน 20 MB | แจ้งเตือนไฟล์ใหญ่เกิน 20 MB · ไฟล์ไม่ถูกเพิ่ม |
| 030 | UHP | ตรวจสอบการไม่แสดงแจ้งเตือนเมื่อผู้ป่วยใช้ยาอื่นที่ไม่ใช่ Chloroquine หรือ Hydroxychloroquine | ไม่มีกรอบแจ้งเตือนยาที่มีผลต่อการมองเห็น |
| 031 | EDG | ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาต่างกันเล็กน้อย | เทียบครั้งก่อน +0.08 + ป้าย "คงที่" |
| 032 | EDG | ตรวจสอบการแสดงประวัติค่าสายตาของแถวที่ไม่ได้ตรวจ | แถวที่ไม่ได้ตรวจแสดง "ไม่ได้ตรวจ" · เทียบครั้งก่อนแสดง "—" ไม่มีป้าย |
| 033 | EDG | ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยาทั้ง Chloroquine และ Hydroxychloroquine | กรอบเดียวแสดง "2 รายการ" · มีทั้ง 2 ยาครบ |
| 034 | EDG | ตรวจสอบการไม่แสดงแท็บเอกสารเครื่องมือตาใน Visit ของคลินิกอื่น | Visit คลินิกอื่นไม่มีแท็บเอกสารเครื่องมือตา |
| 035 | EDG | ตรวจสอบการไม่แสดงแจ้งเตือนยาใน Visit ของคลินิกอื่น | ผู้ป่วยรายเดิมใน Visit คลินิกอื่นไม่มีกรอบแจ้งเตือน |

| ข้อในการ์ด | TC |
|---|---|
| 1. Input VA | 009, 010, 011, 012 |
| 1. View VA (สรุปค่าสายตา + เทียบ Visit) | 013, 014, 015, 016, 031, 032 |
| 2. อัปโหลด PDF จากเครื่องมือ | 002, (JPG ตามภาพ) 007 |
| 2. ดู Doc แบบใหม่ / แบ่ง category | 001, 003, 004, 006 |
| 2. ดู history แยก category | 005 |
| 3. PE แยกตาซ้าย / ขวา | 017 |
| 3. เลือกปกติ / ไม่ปกติ | 018, 019, 020 |
| 3. ไม่ปกติ เพิ่มรายละเอียด พิมพ์เอง + Suggestion | 019, 020 |
| 3. ปกติทั้งหมด / ไม่ปกติทั้งหมด | 021, 022 |
| 3. ล้างทั้งหมด / ล้างบางรายการ | 023, 024 |
| 3. (บันทึกได้ — ไม่ได้เขียนในการ์ด แต่จำเป็นต่อการใช้งาน) | 025 |
| 4. แจ้งเตือนยา Chloroquine / Hydroxychloroquine | 026, 027, 030, 033 |
| นอกการ์ด (พฤติกรรมที่ Dev ทำเพิ่ม · ผู้ใช้ให้ใส่) | 008, 028, 029, 034, 035 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- **คลินิกตา** บน SBH Dev / SBH Prod: ต้องยืนยันก่อนรันว่าคลินิกไหนถูกตั้งเป็นคลินิกตา (แท็บ / แจ้งเตือนผูกกับคลินิก) · คลินิกอื่น 1 คลินิกสำหรับ TC-034 / 035
- **ผู้ป่วย ก.** (เอกสาร + VA + PE): มี Visit คลินิกตาอย่างน้อย 3 Visit (V1 / V2 ปิดแล้ว · V3 = วันนี้) เพื่อดูประวัติ / เทียบครั้งก่อน
- **ผู้ป่วย ข.** (แจ้งเตือนยา): ได้รับยา Hydroxychloroquine (สั่ง + จ่ายยาจริงผ่านห้องยา) จาก Visit คลินิกอื่น ยังทานไม่ครบ → แล้วเปิด Visit คลินิกตา · ผู้ป่วย ค. ได้ Chloroquine · ผู้ป่วย ง. ได้ทั้ง 2 ตัว · ผู้ป่วย จ. ได้ยาอื่น (เช่น Paracetamol) อย่างเดียว — ใช้ผู้ป่วยรายเดียวกันได้ถ้าจัดลำดับ
- **ต้องตรวจก่อนรัน:** มียา Chloroquine / Hydroxychloroquine ใน Master + คลังบน SBH Dev / Prod หรือไม่
- **user**: แพทย์ (role จริงของ SBH — ใช้ตรวจแจ้งเตือนด้วย) · user ที่มีสิทธิ์อัปโหลด / ลบเอกสาร (ภาพในการ์ดเป็นพยาบาล)
- **ไฟล์ทดสอบ**: PDF ผลตรวจ (เช่น IOP) · JPG (เช่น B-scan) · .docx · PDF ขนาดเกิน 20 MB
- บน SBH Prod: การลบไฟล์ (TC-008) / จ่ายยา Chloroquine จริง ต้องถามผู้ใช้ก่อนรัน

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior — VA: การ์ดบอกค่าที่บันทึกขึ้นที่ "สรุปค่าสายตา บนสุดของ OPD Note" แต่ Dev ทำแท็บ "ประวัติค่าสายตา" · ยังไม่มีใครทดสอบส่วนสรุปบนสุดของ OPD Note (TC-013)
2. Expected behavior — VA: เกณฑ์ ดีขึ้น / คงที่ / แย่ลง (Dev ใช้ 0.1 logMAR) รอ BA · ค่าที่ต่างพอดี 0.10 เป็นป้ายไหน — **ไม่สร้าง TC ค่าขอบ**
3. Expected behavior — VA: ค่าตัวเลือกของ Allen card รอ BA · ภาพการ์ดเป็นแถวแยก "VA by Allen card (เด็ก)" แต่ Dev ทำแบบเลือกวิธีวัดแล้วแถวแรกเปลี่ยนชื่อ
4. Expected behavior — VA: ค่า CF / HM / PL / NPL คิด logMAR และเทียบครั้งก่อนอย่างไร
5. Expected behavior — PE: การ์ดระบุ "ตัวอย่างที่มียังไม่ครบ" · ภาพมี 10 แถว Dev ทำ 12 แถว (เพิ่ม Vitreous / Retina / Optic disc) · รายการ Suggestion + ข้อความตั้งต้นรอ BA
6. Expected behavior — เอกสาร: การ์ดเขียน PDF แต่ภาพมี JPG · รายชื่อเครื่องมือ (category) ไม่ระบุในการ์ด (ภาพ: IOP / IOL Master / Pentacam / CTVF / OCT Disc / OCT Macula / B-scan) · ชนิดไฟล์และขนาดสูงสุด (Dev: PDF / JPG / PNG / DICOM ≤ 20 MB) ไม่ระบุ
7. Expected behavior — เอกสาร: หน้าเอกสารทั่วไปตัวกรองแพทย์ตั้งต้นเป็นแพทย์ที่ล็อกอิน เอกสารตาที่ไม่มีแพทย์จึงไม่แสดงจนกว่าจะล้างตัวกรอง (Comment Dev) — ต้องการแบบนี้หรือไม่
8. Expected behavior — แจ้งเตือน: แสดงที่ไหน (ภาพอยู่ในส่วนฟอร์ม · Dev: หน้าสรุป OPD ไม่เห็นในแผง EMR opdV2) · เฉพาะคลินิกตาหรือทุกคลินิก · การ์ดให้เลือก "แนวทางเดียวกับ Warfarin หรือ Alert ใหม่"
9. Edge cases — แจ้งเตือน: "กำลังใช้ยา" นับอย่างไร — ทานครบแล้ว / ยกเลิกยา / ยาจากโรงพยาบาลอื่นยังแจ้งไหม
10. Edge cases — แจ้งเตือน: จับคู่จากชื่อยาเท่านั้น ยาที่แสดงชื่อการค้าอย่างเดียวจะไม่แจ้ง (ไม่ใช่รหัส ATC P01BA01 / P01BA02)
11. Permission / role: role แพทย์ตั้งต้นไม่มีสิทธิ์ prescription:view → ไม่เห็นแจ้งเตือน (Comment Dev 15 ธ.ค.) · ต้องตรวจสิทธิ์จริงของ SBH · ใครอัปโหลด / ลบเอกสารได้ (document:create / document:delete)

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: Eye Clinc, Feature for golive - SBH, VERSION 2.10.0, QA Module : OPD, QA Sub-module / Feature : EMR, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: OPD / EMR (คลินิกตา)
- Requirement ที่อ้างอิง: SBH-4451 — [EYE] [ EMR ] Form Eye
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- อัปโหลด / ดูเอกสารผลตรวจจากเครื่องมือตา แยกตาม Visit และเครื่องมือ พร้อมประวัติเครื่องมือเดียวกันทุก Visit
- ฟอร์ม Visual Acuity: ลงค่า VA แยก OD / OS · logMAR · สรุปค่าสายตา · ประวัติและเทียบครั้งก่อน
- ฟอร์มตรวจร่างกายตา (PE): แยก OD / OS · ปกติ / ไม่ปกติ · รายละเอียดพิมพ์เอง + Suggestion · ปกติ / ไม่ปกติทั้งหมด · ล้างทั้งหมด / บางรายการ
- แจ้งเตือนผู้ป่วยกำลังใช้ยา Chloroquine / Hydroxychloroquine

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4451-HPY - ลงข้อมูลและดูข้อมูลตาในคลินิกตาได้ครบ (เอกสารเครื่องมือตา · VA · PE · แจ้งเตือนยา)

Status: Ready for Testing · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4451-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / EMR (คลินิกตา)
- Requirement ที่อ้างอิง: SBH-4451 — [EYE] [ EMR ] Form Eye

วัตถุประสงค์
- ยืนยันว่าแพทย์คลินิกตาลงและดูข้อมูลตาได้ครบตาม Flow: เอกสารจากเครื่องมือ · ค่า VA · PE ตา · แจ้งเตือนยา

ขอบเขต Requirement
- Input VA / View VA
- อัปโหลด PDF จากเครื่องมือ · ดู Doc แบ่ง category · ดู history แยก category
- PE form จักษุทุกปุ่มตามการ์ด
- แจ้งเตือนยา Chloroquine / Hydroxychloroquine

ความเสี่ยง
- แพทย์เปรียบเทียบผลตรวจ / ค่าสายตาข้าม Visit ผิด · ค่าที่บันทึกหายเมื่อเปิดใหม่ · แพทย์ไม่รู้ว่าผู้ป่วยใช้ยาที่ทำลายจอประสาทตา

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- TC-008 ลบไฟล์ อิงพฤติกรรมที่ Dev ทำเพิ่ม (ผู้ใช้ให้ใส่)
```

---

### TC-SBH-4451-001 - ตรวจสอบการแสดงแท็บเอกสารเครื่องมือตาใน Visit ของคลินิกตา

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-001`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตาของผู้ป่วย ก.
3. ตรวจแท็บของ Visit > กดแท็บเอกสารเครื่องมือตา

## Expected Result

* Visit คลินิกตามีแท็บเอกสารเครื่องมือตา (เช่น "เอกสารเครื่องมือตา")
* กดแล้วเปิดหน้ารายการเอกสารเครื่องมือตาได้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 2 (ปรับการดู Doc)
```

### TC-SBH-4451-002 - บันทึกการอัปโหลดไฟล์ PDF ผลตรวจจากเครื่องมือตาพร้อมระบุเครื่องมือ ตา และวันเวลาที่วัด

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ PDF ผลตรวจ (เช่น IOP)
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กดอัปโหลด > เลือกเครื่องมือ IOP > ตา OU > วันเวลาที่วัด > หมายเหตุ > เลือกไฟล์ PDF > ยืนยัน

## Expected Result

* แจ้งเตือนอัปโหลดสำเร็จ
* ไฟล์ขึ้นในกลุ่ม Visit วันนี้ แสดงเครื่องมือ IOP · ตา OU · วัดเมื่อ · ชื่อไฟล์ + ขนาด ตรงกับที่กรอก
* รายละเอียดไฟล์แสดงผู้อัปโหลดและหมายเหตุถูกต้อง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 2 (อัปโหลด PDF จากเครื่องมือ)
```

### TC-SBH-4451-003 - ตรวจสอบการแสดงรายการเอกสารเครื่องมือตาแยกกลุ่มตาม Visit

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-003`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์เอกสารเครื่องมือตาใน V2 (ปิดแล้ว) และ V3 (วันนี้) อย่างน้อย Visit ละ 2 ไฟล์ คนละเครื่องมือ
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > แท็บเอกสารเครื่องมือตา
3. ตรวจกลุ่มรายการ

## Expected Result

* รายการแยกเป็นกลุ่มตาม Visit เรียง Visit ล่าสุดก่อน
* หัวกลุ่มแสดง ลำดับ Visit + วันที่ · เลข Visit · แพทย์ · จำนวนไฟล์ · Visit วันนี้มีป้าย "วันนี้"
* แต่ละแถวแสดง เครื่องมือ · ตา · วัดเมื่อ · ไฟล์ (ชนิด + ชื่อ + ขนาด) ตรงกับที่อัปโหลด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 2 (ดู Doc แบบใหม่ ดูง่ายและเปรียบเทียบได้) · อิงภาพแรกในการ์ด
```

### TC-SBH-4451-004 - ตรวจสอบการกรองรายการเอกสารตามเครื่องมือ

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-004`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์ IOP 2 ไฟล์ และ OCT Macula 1 ไฟล์ (รวมทุก Visit)
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. ตรวจจำนวนไฟล์ที่ตัวกรองแต่ละเครื่องมือ
4. เลือกตัวกรองเครื่องมือ OCT Macula

## Expected Result

* ตัวกรองแสดงจำนวนถูกต้อง: ทั้งหมด (3) · IOP (2) · OCT Macula (1) · เครื่องมืออื่น (0)
* เลือก OCT Macula แล้วรายการเหลือเฉพาะไฟล์ OCT Macula ไม่มีไฟล์ IOP

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 2 (แบ่ง category)
```

### TC-SBH-4451-005 - ตรวจสอบการดูประวัติไฟล์ของเครื่องมือเดียวกันทุก Visit

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-005`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์ IOP ใน V1 / V2 / V3 Visit ละ 1 ไฟล์ และมีไฟล์เครื่องมืออื่นใน V2
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > แท็บเอกสารเครื่องมือตา
3. กดดูไฟล์ IOP ของ V3 > ตรวจส่วนประวัติ IOP ทุก Visit
4. กดรายการ V1 ในประวัติ

## Expected Result

* แสดง "ประวัติ IOP ทุก visit (3)" ครบ 3 รายการ เรียง Visit ล่าสุดก่อน แต่ละรายการมี Visit · ตา · วัดเมื่อ
* ไม่มีไฟล์ของเครื่องมืออื่นในประวัตินี้
* กด V1 แล้วเปลี่ยนไปแสดงไฟล์ IOP ของ V1

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 2 (ดู history แยก category) · อิงภาพที่ 2 ในการ์ด
```

### TC-SBH-4451-006 - ตรวจสอบการเปิดดูตัวอย่างไฟล์ PDF ผลตรวจจากเครื่องมือตา

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-006`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์ PDF ผลตรวจ IOP ใน Visit วันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กดดูไฟล์ PDF

## Expected Result

* เปิดหน้าต่างรายละเอียด แสดงตัวอย่าง PDF อ่านเนื้อหาได้
* รายละเอียดแสดง เครื่องมือ · ตา · วัดเมื่อ · Visit · วันเวลาอัปโหลด + ผู้อัปโหลด · ชนิดและขนาดไฟล์ ถูกต้อง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 2 · อิงภาพที่ 2 ในการ์ด
```

### TC-SBH-4451-007 - ตรวจสอบการเปิดดูตัวอย่างไฟล์รูปภาพ JPG ผลตรวจจากเครื่องมือตา

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-007`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์ JPG ผลตรวจ (เช่น B-scan ตา OD) ใน Visit วันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กดดูไฟล์ JPG

## Expected Result

* แสดงรูปภาพได้
* รายการและรายละเอียดแสดงชนิดไฟล์เป็น JPG / รูปภาพ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดเขียน PDF แต่ภาพแรกในการ์ดมีไฟล์ JPG (B-scan)
```

### TC-SBH-4451-008 - บันทึกการลบไฟล์เอกสารเครื่องมือตาหลังกดยืนยัน

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-008`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์เอกสารเครื่องมือตาใน Visit วันนี้อย่างน้อย 2 ไฟล์ (อัปโหลดเพื่อทดสอบลบ)
2. Login ด้วย user ที่มีสิทธิ์ลบเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กดลบไฟล์ 1 ไฟล์ > กดยืนยันลบ

## Expected Result

* ขึ้นกล่องยืนยันก่อนลบ (เช่น "ลบไฟล์นี้หรือไม่")
* หลังยืนยันแจ้งลบสำเร็จ · ไฟล์หายจากรายการ · จำนวนไฟล์ในตัวกรอง / หัวกลุ่มลดลง 1

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: นอกการ์ด อิงพฤติกรรมที่ Dev ทำเพิ่ม (ผู้ใช้ให้ใส่) · SBH Prod ลบเฉพาะไฟล์ที่อัปโหลดเพื่อทดสอบ
```

### TC-SBH-4451-009 - บันทึกค่า VA ด้วย Snellen chart แยกตาขวา (OD) และตาซ้าย (OS)

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-009`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note > ฟอร์ม Visual Acuity
3. วิธีวัด Snellen chart > เวลาที่วัด 09:20
4. กรอก VA (sc) OD 20/40 · OS 20/30 > VA with pinhole OD 20/30 · OS 20/20 > VA with glasses OD 20/25 · OS 20/20
5. กดบันทึก > ปิดแล้วเปิดฟอร์มใหม่

## Expected Result

* บันทึกสำเร็จ
* เปิดใหม่ วิธีวัด · เวลาที่วัด · ค่าทั้ง 6 ช่อง (sc / pinhole / glasses × OD / OS) ตรงกับที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 1 (Input VA) · Dev เคยพบ VA with glasses บันทึกไม่ได้ / ป้ายเป็น Draft เอง
```

### TC-SBH-4451-010 - ตรวจสอบการแสดงค่า logMAR ตามค่า Snellen ที่เลือก

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-010`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note > ฟอร์ม Visual Acuity (Snellen chart)
3. เลือกค่า VA (sc) OD 20/50 + ช่องที่สอง -1 · OS 20/30 > VA with pinhole OD 20/40 · OS 20/20
4. ตรวจค่า logMAR ใต้แต่ละช่อง

## Expected Result

* VA (sc) OD 20/50 -1 = logMAR 0.42 · OS 20/30 = logMAR 0.18
* VA with pinhole OD 20/40 = logMAR 0.30 · OS 20/20 = logMAR 0.00

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ค่าอ้างอิงจากภาพฟอร์ม VA และตารางประวัติในการ์ด
```

### TC-SBH-4451-011 - บันทึกค่าตัวอักษรที่อ่านขาดหรือเกินในช่องที่สองของค่า VA

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-011`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note > ฟอร์ม Visual Acuity (Snellen chart)
3. VA (sc) OD 20/40 ช่องที่สอง -2 · VA with glasses OS 20/20 ช่องที่สอง +2
4. กดบันทึก > เปิดฟอร์มใหม่ > เปิดประวัติค่าสายตา

## Expected Result

* เปิดใหม่ช่องที่สองแสดง -2 / +2 ตรงที่กรอก
* ประวัติค่าสายตาแสดงค่าแบบ 20/40⁻² และ 20/20⁺²

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ภาพฟอร์ม VA "ช่องที่สองคือตัวอักษรที่อ่านขาด/เกิน (เช่น 20/30 -2)"
```

### TC-SBH-4451-012 - บันทึกค่า VA ด้วย Allen card

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-012`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยเด็ก (หรือผู้ป่วย ก.) มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note > ฟอร์ม Visual Acuity
3. ลงค่า VA by Allen card OD และ OS (เลือกค่าแรกที่มีในตัวเลือก)
4. กดบันทึก > เปิดฟอร์มใหม่

## Expected Result

* บันทึกสำเร็จ
* เปิดใหม่ค่า Allen card OD / OS ตรงกับที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ค่าตัวเลือกของ Allen card รอ BA ยืนยัน (Requirement gap ข้อ 3) · ตรวจตาม Flow ที่ Dev ทำ
```

### TC-SBH-4451-013 - ตรวจสอบการแสดงค่าที่บันทึกในส่วนสรุปค่าสายตาบนสุดของ OPD Note

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-013`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. บันทึกค่า VA ใน Visit คลินิกตาวันนี้แล้ว (จาก TC-009)
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note
3. ตรวจส่วนสรุปค่าสายตาบนสุดของ OPD Note

## Expected Result

* มีส่วนสรุปค่าสายตาบนสุดของ OPD Note
* ค่า VA ที่แสดงตรงกับที่บันทึกล่าสุดทั้ง OD / OS

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 1 (View VA) · ภาพฟอร์ม VA "ค่าที่บันทึกขึ้นที่ สรุปค่าสายตา บนสุดของ OPD Note" · Dev ยังไม่ได้ทดสอบส่วนนี้ (Requirement gap ข้อ 1)
```

### TC-SBH-4451-014 - ตรวจสอบการแสดงประวัติค่าสายตาเรียงตาม Visit

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-014`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. บันทึกค่า VA ใน Visit คลินิกตา V1 / V2 / V3 (V3 = วันนี้)
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > เปิดประวัติค่าสายตา (เช่นแท็บ "ประวัติค่าสายตา")
3. ตรวจตาราง

## Expected Result

* คอลัมน์ V1 / V2 / V3 แต่ละคอลัมน์มีวันเวลาที่วัด เรียงตาม Visit
* แต่ละแถว (VA (sc) / pinhole / glasses × OD / OS) แสดงค่า Snellen + logMAR ของแต่ละ Visit ตรงกับที่บันทึก
* คอลัมน์ Visit ปัจจุบัน (V3) ถูกเน้น · มีคอลัมน์เทียบครั้งก่อน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 1 (View VA) · อิงภาพตารางประวัติในการ์ด
```

### TC-SBH-4451-015 - ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาดีขึ้น

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-015`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. VA (sc) OD ใน V2 = 20/40 (logMAR 0.30)
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > ฟอร์ม Visual Acuity > VA (sc) OD 20/20 (logMAR 0.00) > บันทึก
3. เปิดประวัติค่าสายตา > ตรวจแถว VA (sc) OD คอลัมน์เทียบครั้งก่อน

## Expected Result

* เทียบครั้งก่อนแสดง -0.30
* ป้าย "ดีขึ้น"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ส่วนต่าง 0.30 ห่างจากเกณฑ์ (รอ BA) ชัดเจน · ไม่ทดสอบค่าขอบของเกณฑ์ (Requirement gap ข้อ 2)
```

### TC-SBH-4451-016 - ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาแย่ลง

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-016`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. VA (sc) OS ใน V2 = 20/20 (logMAR 0.00)
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > ฟอร์ม Visual Acuity > VA (sc) OS 20/40 (logMAR 0.30) > บันทึก
3. เปิดประวัติค่าสายตา > ตรวจแถว VA (sc) OS คอลัมน์เทียบครั้งก่อน

## Expected Result

* เทียบครั้งก่อนแสดง +0.30
* ป้าย "แย่ลง"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ส่วนต่าง 0.30 ห่างจากเกณฑ์ (รอ BA) ชัดเจน · ไม่ทดสอบค่าขอบของเกณฑ์ (Requirement gap ข้อ 2)
```

### TC-SBH-4451-017 - ตรวจสอบการแสดงฟอร์มตรวจร่างกายตาแยกตาขวา (OD) และตาซ้าย (OS)

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-017`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note > ฟอร์มตรวจร่างกายตา (Physical examination eye / Slit lamp)
3. ตรวจโครงฟอร์ม

## Expected Result

* ฟอร์มแยกคอลัมน์ OD ตาขวา และ OS ตาซ้าย
* ทุกแถว (เช่น General appearance · Eyelid · Conjunctiva · Conj. discharge · Cornea · Anterior chamber · Iris · Pupil · Lens) มีตัวเลือกปกติ / ไม่ปกติ ทั้ง 2 ตา
* แต่ละตามีปุ่มปกติทั้งหมด · ไม่ปกติทั้งหมด · ล้างทั้งหมด แยกกัน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 (แบ่งแยกตาซ้ายและขวา) · รายการแถวครบยังรอ BA (Requirement gap ข้อ 5)
```

### TC-SBH-4451-018 - ตรวจสอบการเลือกปกติรายแถวแล้วแสดงข้อความตั้งต้น

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-018`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · ฟอร์มตรวจร่างกายตายังว่าง
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจร่างกายตา
3. เลือก "ปกติ" ที่แถว Cornea ของ OD

## Expected Result

* แถว Cornea OD เป็นปกติ และแสดงข้อความตั้งต้น "Clear"
* แถวอื่นของ OD และแถว Cornea ของ OS ไม่เปลี่ยน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 (เลือกปกติ / ไม่ปกติ) · ข้อความตั้งต้นอิงภาพ PE ในการ์ด
```

### TC-SBH-4451-019 - ตรวจสอบการเลือกไม่ปกติแล้วเพิ่มรายละเอียดจาก Suggestion

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-019`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจร่างกายตา
3. เลือก "ไม่ปกติ" ที่แถว Lens ของ OD
4. กด Suggestion "NS2+" แล้วกด "Cortical"

## Expected Result

* เลือกไม่ปกติแล้วแสดง Suggestion ของแถว Lens (เช่น NS1+ · NS2+ · NS3+ · Cortical · PSC · PCIOL · Aphakia) และช่องรายละเอียด
* ช่องรายละเอียดแสดง "NS2+, Cortical"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 (ไม่ปกติ เพิ่มรายละเอียด มี Suggestion) · อิงภาพ PE ในการ์ด · รายการ Suggestion รอ BA
```

### TC-SBH-4451-020 - ตรวจสอบการเลือกไม่ปกติแล้วพิมพ์รายละเอียดเอง

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-020`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจร่างกายตา
3. เลือก "ไม่ปกติ" ที่แถว Conjunctiva ของ OS > พิมพ์ "Injected 2+" ในช่องรายละเอียด

## Expected Result

* พิมพ์รายละเอียดเองได้
* ช่องรายละเอียดของแถว Conjunctiva OS แสดง "Injected 2+" · แถวอื่นไม่เปลี่ยน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 (ไม่ปกติ เพิ่มรายละเอียด พิมพ์เอง)
```

### TC-SBH-4451-021 - ตรวจสอบการกดปกติทั้งหมดของตาข้างเดียว

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-021`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · ฟอร์มตรวจร่างกายตายังว่าง
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจร่างกายตา
3. กด "ปกติทั้งหมด" ของ OD

## Expected Result

* ทุกแถวของ OD เป็นปกติ พร้อมข้อความตั้งต้นของแต่ละแถว
* ทุกแถวของ OS ยังว่าง ไม่เปลี่ยน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 (ปกติทั้งหมด)
```

### TC-SBH-4451-022 - ตรวจสอบการกดไม่ปกติทั้งหมดของตาข้างเดียว

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-022`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · ฟอร์มตรวจร่างกายตายังว่าง
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจร่างกายตา
3. กด "ไม่ปกติทั้งหมด" ของ OS

## Expected Result

* ทุกแถวของ OS เป็นไม่ปกติ (มีช่องรายละเอียดให้กรอก)
* ทุกแถวของ OD ไม่เปลี่ยน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 (ไม่ปกติทั้งหมด)
```

### TC-SBH-4451-023 - ตรวจสอบการล้างข้อมูลทั้งหมดของตาข้างเดียว

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-023`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจร่างกายตา
3. กด "ปกติทั้งหมด" ของ OD และของ OS > เลือก "ไม่ปกติ" + Suggestion ที่แถว Lens ของ OD
4. กด "ล้างทั้งหมด" ของ OD

## Expected Result

* ทุกแถวของ OD ว่าง (ไม่เลือกปกติ / ไม่ปกติ และไม่มีรายละเอียด) รวมแถว Lens
* ทุกแถวของ OS ยังเป็นปกติครบ ไม่เปลี่ยน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 (ล้างข้อมูลทั้งหมด)
```

### TC-SBH-4451-024 - ตรวจสอบการล้างข้อมูลบางรายการ

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-024`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจร่างกายตา
3. กด "ปกติทั้งหมด" ของ OD และของ OS
4. ล้างเฉพาะแถว Conjunctiva ของ OD

## Expected Result

* แถว Conjunctiva ของ OD ว่าง
* แถวอื่นของ OD และทุกแถวของ OS ยังเป็นปกติ ไม่เปลี่ยน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 (เคลียร์ข้อมูลบางรายการ)
```

### TC-SBH-4451-025 - บันทึกฟอร์มตรวจร่างกายตาแล้วเปิดใหม่ค่าตรงทั้งสองตา

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-025`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจร่างกายตา
3. กด "ปกติทั้งหมด" ของ OD และของ OS > แถว Lens OD ไม่ปกติ "NS2+, Cortical" > แถว Lens OS ไม่ปกติ "NS1+" > แถว Conjunctiva OS ไม่ปกติ พิมพ์ "Injected 2+"
4. กดบันทึก > ปิดแล้วเปิดฟอร์มใหม่

## Expected Result

* บันทึกสำเร็จ
* เปิดใหม่ ปกติ / ไม่ปกติ และรายละเอียดทุกแถวทั้ง OD / OS ตรงกับที่บันทึก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดไม่ได้เขียนข้อบันทึก แต่จำเป็นต่อการใช้งาน · Dev เคยพบ "Save failed" ตอนบันทึกครั้งแรก (แก้แล้ว)
```

### TC-SBH-4451-026 - ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยา Hydroxychloroquine

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-026`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ข. ได้รับยา Hydroxychloroquine 200 mg (สั่ง + จ่ายยาแล้ว) จาก Visit คลินิกอื่น ยังทานไม่ครบ · เปิด Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ (role จริงของ SBH) > เปิด Visit คลินิกตาของผู้ป่วย ข.
3. ตรวจแจ้งเตือนยา

## Expected Result

* แสดงกรอบแจ้งเตือน "ผู้ป่วยอยู่ระหว่างใช้ยาที่มีผลข้างเคียงต่อการมองเห็น" พร้อมจำนวนรายการ
* มีแถว Hydroxychloroquine 200 mg พร้อม ขนาด / Dose · วิธีใช้ · ทานมาแล้ว (วัน) · คงเหลือ ตรงกับใบยา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 4 · อิงภาพแจ้งเตือนในการ์ด · ใช้ user แพทย์ role จริง เพราะ Dev พบว่า role physician ตั้งต้นไม่เห็นแจ้งเตือน (Requirement gap ข้อ 11)
```

### TC-SBH-4451-027 - ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยา Chloroquine

Status: Not Run · Priority: High · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-027`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ค. ได้รับยา Chloroquine 250 mg (สั่ง + จ่ายยาแล้ว) จาก Visit คลินิกอื่น ยังทานไม่ครบ · เปิด Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ (role จริงของ SBH) > เปิด Visit คลินิกตาของผู้ป่วย ค.
3. ตรวจแจ้งเตือนยา

## Expected Result

* แสดงกรอบแจ้งเตือนยาที่มีผลข้างเคียงต่อการมองเห็น
* มีแถว Chloroquine 250 mg พร้อม ขนาด / Dose · วิธีใช้ · ทานมาแล้ว (วัน) · คงเหลือ ตรงกับใบยา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 4 · ใช้ชื่อยาตาม Master ของแต่ละ env
```

---

## TS-SBH-4451-UHP - ระบบกันไฟล์ที่ไม่รองรับและไม่แจ้งเตือนยาที่ไม่เกี่ยวข้อง

Status: Ready for Testing · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4451-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: OPD / EMR (คลินิกตา)
- Requirement ที่อ้างอิง: SBH-4451 — [EYE] [ EMR ] Form Eye

วัตถุประสงค์
- ยืนยันว่าไฟล์ที่ไม่รองรับไม่ถูกบันทึกเป็นเอกสารตา และแจ้งเตือนยาไม่ขึ้นกับยาที่ไม่เกี่ยวข้อง

ขอบเขต Requirement
- อัปโหลดเอกสารเครื่องมือตา (ชนิด / ขนาดไฟล์ตามที่ Dev ทำ)
- แจ้งเตือนเฉพาะยา Chloroquine / Hydroxychloroquine

ความเสี่ยง
- ไฟล์ที่เปิดไม่ได้ / ใหญ่เกินถูกเก็บในเวชระเบียน · แจ้งเตือนผิดยาจนแพทย์ไม่เชื่อแจ้งเตือน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- TC-028 / 029 อิงพฤติกรรมที่ Dev ทำเพิ่ม (ผู้ใช้ให้ใส่)
```

---

### TC-SBH-4451-028 - ตรวจสอบการอัปโหลดไฟล์เอกสารเครื่องมือตาชนิดที่ไม่รองรับ

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-028`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ .docx
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กดอัปโหลด > เลือกเครื่องมือ / ตา > เลือกไฟล์ .docx

## Expected Result

* แจ้งเตือนพร้อมเหตุผล รับเฉพาะไฟล์ PDF, JPG, PNG และ DICOM (.dcm)
* ไฟล์ .docx ไม่ถูกเพิ่มในรายการอัปโหลด และไม่ขึ้นในรายการเอกสาร

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: นอกการ์ด อิงพฤติกรรมที่ Dev ทำเพิ่ม (ผู้ใช้ให้ใส่)
```

### TC-SBH-4451-029 - ตรวจสอบการอัปโหลดไฟล์เอกสารเครื่องมือตาที่มีขนาดเกิน 20 MB

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-029`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ PDF ขนาด 21 MB
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กดอัปโหลด > เลือกเครื่องมือ / ตา > เลือกไฟล์ PDF 21 MB

## Expected Result

* แจ้งเตือนไฟล์ใหญ่เกิน 20 MB
* ไฟล์ไม่ถูกเพิ่มในรายการอัปโหลด และไม่ขึ้นในรายการเอกสาร

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: นอกการ์ด อิงพฤติกรรมที่ Dev ทำเพิ่ม (ผู้ใช้ให้ใส่) · เทคนิค: BVA — ค่าที่เลยขอบบน 20 MB
```

### TC-SBH-4451-030 - ตรวจสอบการไม่แสดงแจ้งเตือนเมื่อผู้ป่วยใช้ยาอื่นที่ไม่ใช่ Chloroquine หรือ Hydroxychloroquine

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-030`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย จ. ได้รับยาอื่น (เช่น Paracetamol) อย่างเดียว ยังทานไม่ครบ · เปิด Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ (role จริงของ SBH) > เปิด Visit คลินิกตาของผู้ป่วย จ.
3. ตรวจแจ้งเตือนยา

## Expected Result

* ไม่มีกรอบแจ้งเตือนยาที่มีผลข้างเคียงต่อการมองเห็น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 4 (แจ้งเตือนเฉพาะยา 2 ตัวนี้)
```

---

## TS-SBH-4451-EDG - กรณีขอบของการเทียบค่าสายตา การแจ้งเตือนยาหลายรายการ และคลินิกอื่น

Status: Ready for Testing · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4451-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / EMR (คลินิกตา)
- Requirement ที่อ้างอิง: SBH-4451 — [EYE] [ EMR ] Form Eye

วัตถุประสงค์
- ยืนยันการแสดงผลในกรณีขอบ: ค่าสายตาต่างกันเล็กน้อย · แถวที่ไม่ได้ตรวจ · ใช้ยาเตือนทั้ง 2 ตัว · Visit คลินิกอื่น

ขอบเขต Requirement
- View VA (ป้ายคงที่ · ไม่ได้ตรวจ ตามภาพในการ์ด)
- แจ้งเตือนยา 2 รายการ (ตามภาพในการ์ด)
- ส่วนของคลินิกตาไม่กระทบคลินิกอื่น

ความเสี่ยง
- แพทย์อ่านผลเทียบผิดเมื่อค่าเปลี่ยนเล็กน้อยหรือไม่ได้ตรวจ · แจ้งเตือนแสดงไม่ครบ · คลินิกอื่นเห็นส่วนที่ไม่เกี่ยวข้อง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- TC-034 / 035 อิงพฤติกรรมที่ Dev ทำเพิ่ม (ผู้ใช้ให้ใส่)
```

---

### TC-SBH-4451-031 - ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาต่างกันเล็กน้อย

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-031`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. VA (sc) OD ใน V2 = 20/40 -2 (logMAR 0.34)
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > ฟอร์ม Visual Acuity > VA (sc) OD 20/50 -1 (logMAR 0.42) > บันทึก
3. เปิดประวัติค่าสายตา > ตรวจแถว VA (sc) OD คอลัมน์เทียบครั้งก่อน

## Expected Result

* เทียบครั้งก่อนแสดง +0.08
* ป้าย "คงที่"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ค่าตามภาพตารางประวัติในการ์ด (V2 20/40⁻² → V3 20/50⁻¹ = +0.08 คงที่) · เทคนิค: EP — กลุ่มส่วนต่างน้อยกว่าเกณฑ์
```

### TC-SBH-4451-032 - ตรวจสอบการแสดงประวัติค่าสายตาของแถวที่ไม่ได้ตรวจ

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-032`
Case Type: Edge
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. บันทึก VA ใน V1 / V2 / V3 โดยไม่กรอก VA with glasses ทั้ง OD / OS
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > เปิดประวัติค่าสายตา
3. ตรวจแถว VA with glasses

## Expected Result

* ช่องของ Visit ที่ไม่ได้ตรวจแสดง "ไม่ได้ตรวจ" (ไม่ใช่ค่าว่างหรือ 0)
* คอลัมน์เทียบครั้งก่อนแสดง "—" ไม่มีป้ายดีขึ้น / คงที่ / แย่ลง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: อิงภาพตารางประวัติในการ์ด (แถว VA with glasses)
```

### TC-SBH-4451-033 - ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยาทั้ง Chloroquine และ Hydroxychloroquine

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-033`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ง. ได้รับยา Chloroquine 250 mg และ Hydroxychloroquine 200 mg (สั่ง + จ่ายยาแล้ว) ยังทานไม่ครบทั้งคู่ · เปิด Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ (role จริงของ SBH) > เปิด Visit คลินิกตาของผู้ป่วย ง.
3. ตรวจแจ้งเตือนยา

## Expected Result

* แสดงกรอบแจ้งเตือนเดียว ระบุ "2 รายการ"
* มีแถว Chloroquine และ Hydroxychloroquine ครบ พร้อมรายละเอียดแต่ละยา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: อิงภาพแจ้งเตือนในการ์ด (2 รายการ)
```

### TC-SBH-4451-034 - ตรวจสอบการไม่แสดงแท็บเอกสารเครื่องมือตาใน Visit ของคลินิกอื่น

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-034`
Case Type: Edge
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit ของคลินิกอื่นที่ไม่ใช่คลินิกตา
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกอื่นของผู้ป่วย ก.
3. ตรวจแท็บของ Visit

## Expected Result

* ไม่มีแท็บเอกสารเครื่องมือตา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: นอกการ์ด อิงพฤติกรรมที่ Dev ทำเพิ่ม (ผู้ใช้ให้ใส่)
```

### TC-SBH-4451-035 - ตรวจสอบการไม่แสดงแจ้งเตือนยาใน Visit ของคลินิกอื่น

Status: Not Run · Priority: Medium · Labels: requirement labels + VERSION 2.10.0 + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4451-035`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ข. (กำลังใช้ Hydroxychloroquine) มี Visit ของคลินิกอื่นที่ไม่ใช่คลินิกตา
2. Login ด้วย user แพทย์ (role จริงของ SBH) > เปิด Visit คลินิกอื่นของผู้ป่วย ข.
3. ตรวจแจ้งเตือนยา

## Expected Result

* ไม่มีกรอบแจ้งเตือนยาที่มีผลข้างเคียงต่อการมองเห็น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: นอกการ์ด อิงพฤติกรรมที่ Dev ทำเพิ่ม (ผู้ใช้ให้ใส่) · การ์ดไม่ระบุว่าเฉพาะคลินิกตาหรือทุกคลินิก (Requirement gap ข้อ 8)
```
