# ร่างปรับชุด TC SBH-4451 ตามสเปก Prototype v3 (รอ review)

> สถานะ: **ลง Linear แล้ว (2026-12-16 ผู้ใช้ "สร้างได้")** — แก้ 20 ใบเดิม + EXE / Scenario 3 ใบ · สร้างใหม่ TC 036–064 = SBH-5128–5156 (HPY 036–052 = 5128–5144 · UHP 053–055 = 5145–5147 · EDG 056–064 = 5148–5156) · รวม 64 (HPY 44 · UHP 6 · EDG 14) · ห้ามสร้างซ้ำ
> - ผู้ใช้สั่ง 16 ธ.ค.: "ใช้เป็น spec ปรับชุด" — สเปก = `Downloads/new-eye-clinic-emr-v3 1.md` (SBH — OPD จักษุ · Cortex EMR Prototype v3)
> - สเปก v3 อ้างการ์ด SBH-3985 (Triage · ไม่มี Sub-Issue / TC) — ไม่มีชุดซ้ำ
> - หลักที่ใช้: Expected เขียนตามสเปก v3 · ข้อที่สเปกยังถามค้าง (ข้อ 6) ไม่ทำเป็น Expected ตายตัว · พฤติกรรมที่มีแค่ในการ์ด (แจ้งเตือนยา · ล้างรายแถว · "ไม่ได้ตรวจ / —") คงไว้ อ้างการ์ด
> - Linear: TC เดิมแก้ title / description ด้วย id เดิม (ไม่สร้างใหม่ ไม่เปลี่ยนเลข) · TC ใหม่ต่อเลข 036+ ใต้ Scenario เดิม · label / สถานะเหมือนชุดเดิม · assign Suchat
> - เลข Linear ของ TC เดิม: TC-NNN = SBH-(5073 + NNN) เช่น 009 = SBH-5082

## 1. ตารางการเปลี่ยนแปลง

| TC | Linear | ประเภท | เปลี่ยนอะไร |
|---|---|---|---|
| 002 | SBH-5075 | แก้ | ชื่อปุ่มตามสเปก ("อัปโหลดเอกสาร" / "อัปโหลดเข้า Visit วันนี้") · ตา default OU |
| 009 | SBH-5082 | แก้ | กรอก VA ที่**ฟอร์มคัดกรอง** (ไม่ใช่ OPD Note) · user พยาบาล · 20/25 → 20/30 (20/25 ไม่มีในตัวเลือก) · แจ้งเตือนบันทึกสำเร็จตามสเปก |
| 010 | SBH-5083 | แก้ | ที่กรอก → ฟอร์มคัดกรอง · หมายเหตุอ้างตารางแปลงในสเปก |
| 011 | SBH-5084 | แก้ | ที่กรอก → ฟอร์มคัดกรอง · ดูผลที่กล่องสรุป VA · เพิ่ม logMAR ตามสูตร (0.34 / -0.04) |
| 012 | SBH-5085 | แก้ | ที่กรอก → ฟอร์มคัดกรอง · แถว Allen card ไม่มีช่อง ± ตัวอักษร |
| 013 | SBH-5086 | แก้ | กล่องสรุป VA เป็นกล่องแรกบนสุด **ก่อน Chief Complaint** · แสดงทุก Visit |
| 014 | SBH-5087 | แก้ | ดูที่ตารางในกล่องสรุป VA (ไม่ใช่แท็บประวัติ) · ช่องแสดง Snellen + logMAR · คอลัมน์ท้าย ส่วนต่าง / ป้าย / sparkline |
| 015 | SBH-5088 | แก้ | ที่กรอก → ฟอร์มคัดกรอง · ป้ายสีเขียว · ตัดหมายเหตุ "รอ BA" (เกณฑ์ ≥ 0.10 แล้ว) |
| 016 | SBH-5089 | แก้ | เหมือน 015 · ป้ายสีแดง |
| 017 | SBH-5090 | แก้ | ตรวจ 12 รายการ ★ ตามแบบฟอร์ม รพ. · ไม่บอกว่าทุกแถวเป็นปกติ / ไม่ปกติ (C/D · TBUT · Dry eye · Others เป็นชนิดอื่น) |
| 018 | SBH-5091 | แก้ | ไม่พึ่งค่าเริ่มต้นของฟอร์ม (สเปกยังไม่ยืนยัน) → เริ่มด้วย "ล้างทั้งหมด" |
| 019 | SBH-5092 | แก้ | หมายเหตุ: chip ของ Lens ตามสเปก · คั่นด้วย `, ` (ตัด "รอ BA") |
| 021 | SBH-5094 | แก้ | มีผลเฉพาะรายการชนิดปกติ / ไม่ปกติ · ค่า C/D / TBUT / Others ไม่ถูกแตะ · เริ่มด้วย "ล้างทั้งหมด" |
| 022 | SBH-5095 | แก้ | เหมือน 021 สำหรับ "ไม่ปกติทั้งหมด" · ไม่ปกติแสดง quick chip + ช่อง "ระบุสิ่งที่พบ" |
| 023 | SBH-5096 | แก้ | "ล้างทั้งหมด" ล้างทุกช่องของตานั้น รวมช่องตัวเลข / Dry eye / Others |
| 025 | SBH-5098 | แก้ | บันทึกครบทุกชนิดช่องตามข้อมูลตัวอย่างในสเปก (C/D · TBUT · Dry eye) |
| 028 | SBH-5101 | แก้ | Expected หลัก = ไฟล์ไม่ถูกรับเข้ารายการรอส่ง · อ้างสเปก 4.2 / AC 4 (ไม่ใช่ "นอกการ์ด" แล้ว) |
| 029 | SBH-5102 | แก้ | เหมือน 028 |
| 031 | SBH-5104 | แก้ | ที่กรอก → ฟอร์มคัดกรอง · ย้ายไปแถว VA with pinhole OD (ไม่ชนข้อมูลของ 015 / 056) |
| 034 | SBH-5107 | แก้ | หมายเหตุอ้างสเปก ข้อ 1 (แสดงเฉพาะ Visit คลินิกจักษุ) |
| 001 003–008 020 024 026 027 030 032 033 035 | — | คงเดิม | ตรงสเปกแล้ว หรือเป็นพฤติกรรมที่มีแค่ในการ์ด |
| 036–052 | ใหม่ | HPY | 17 ใบ (ดูตาราง 2) |
| 053–055 | ใหม่ | UHP | 3 ใบ — อัปโหลดขาดช่องบังคับทีละช่อง |
| 056–064 | ใหม่ | EDG | 9 ใบ — ค่าขอบ VA ±0.10 · logMAR ค่าที่ไม่ใช่เศษส่วน · ค่าขอบ C/D / TBUT / Schirmer |
| EXE SBH-5070 · HPY 5071 · UHP 5072 · EDG 5073 | — | แก้ | ขอบเขต / หมายเหตุ อ้างสเปก v3 |

รวมหลังปรับ: **64 TC** (แก้ 20 · ใหม่ 29 · คงเดิม 15)

## 2. ตารางสรุป Test Case (ทั้งชุดหลังปรับ)

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบการแสดงแท็บเอกสารเครื่องมือตาใน Visit ของคลินิกตา | มีแท็บเอกสารเครื่องมือตา · เปิดได้ |
| 002 | HPY | บันทึกการอัปโหลดไฟล์ PDF ผลตรวจจากเครื่องมือตาพร้อมระบุเครื่องมือ ตา และวันเวลาที่วัด | ไฟล์ขึ้นในกลุ่ม Visit วันนี้ · เครื่องมือ / ตา / วัดเมื่อ / ไฟล์ / ผู้อัปโหลด ตรงที่กรอก |
| 003 | HPY | ตรวจสอบการแสดงรายการเอกสารเครื่องมือตาแยกกลุ่มตาม Visit | แยกกลุ่มตาม Visit ใหม่สุดก่อน · หัวกลุ่มครบ · แต่ละแถวมี เครื่องมือ / ตา / วัดเมื่อ / ไฟล์ |
| 004 | HPY | ตรวจสอบการกรองรายการเอกสารตามเครื่องมือ | จำนวนในตัวกรองถูกต้อง · เหลือเฉพาะเครื่องมือที่เลือก |
| 005 | HPY | ตรวจสอบการดูประวัติไฟล์ของเครื่องมือเดียวกันทุก Visit | ประวัติครบทุก Visit · ไม่มีเครื่องมืออื่น · กดสลับ Visit ได้ |
| 006 | HPY | ตรวจสอบการเปิดดูตัวอย่างไฟล์ PDF ผลตรวจจากเครื่องมือตา | PDF แสดงใน viewer · รายละเอียดไฟล์ถูกต้อง |
| 007 | HPY | ตรวจสอบการเปิดดูตัวอย่างไฟล์รูปภาพ JPG ผลตรวจจากเครื่องมือตา | แสดงรูปภาพ · ชนิดไฟล์ JPG |
| 008 | HPY | บันทึกการลบไฟล์เอกสารเครื่องมือตาหลังกดยืนยัน | มีกล่องยืนยัน · ไฟล์หาย · จำนวนลดลง |
| 009 | HPY | บันทึกค่า VA ด้วย Snellen chart แยกตาขวา (OD) และตาซ้าย (OS) | แจ้ง "กรอกข้อมูลฟอร์มคัดกรองสำเร็จ · VA แสดงใน OPD Note แล้ว" · เปิดใหม่ค่าตรงทั้ง 6 ช่อง |
| 010 | HPY | ตรวจสอบการแสดงค่า logMAR ตามค่า Snellen ที่เลือก | 20/50 -1 = 0.42 · 20/30 = 0.18 · 20/40 = 0.30 · 20/20 = 0.00 |
| 011 | HPY | บันทึกค่าตัวอักษรที่อ่านขาดหรือเกินในช่องที่สองของค่า VA | เปิดใหม่ -2 / +2 ตรง · logMAR 0.34 / -0.04 · กล่องสรุปแสดง 20/40⁻² / 20/20⁺² |
| 012 | HPY | บันทึกค่า VA ด้วย Allen card | แถว Allen card ไม่มีช่อง ± · บันทึกแล้วเปิดใหม่ค่าตรง |
| 013 | HPY | ตรวจสอบการแสดงค่าที่บันทึกในส่วนสรุปค่าสายตาบนสุดของ OPD Note | กล่องสรุป VA เป็นกล่องแรก ก่อน Chief Complaint · ค่าวันนี้ตรงฟอร์มคัดกรอง · แสดงทุก Visit |
| 014 | HPY | ตรวจสอบการแสดงประวัติค่าสายตาเรียงตาม Visit | แถว sc / pinhole / glasses × ตา · คอลัมน์ Visit + วันเวลา · ช่องมี Snellen + logMAR · คอลัมน์ท้าย ส่วนต่าง / ป้าย / sparkline |
| 015 | HPY | ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาดีขึ้น | -0.30 · ป้าย "ดีขึ้น" สีเขียว |
| 016 | HPY | ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาแย่ลง | +0.30 · ป้าย "แย่ลง" สีแดง |
| 017 | HPY | ตรวจสอบการแสดงฟอร์มตรวจร่างกายตาแยกตาขวา (OD) และตาซ้าย (OS) | คอลัมน์ OD / OS · มี 12 รายการ ★ ครบ · ลิงก์ 3 ปุ่มแยกแต่ละตา |
| 018 | HPY | ตรวจสอบการเลือกปกติรายแถวแล้วแสดงข้อความตั้งต้น | Cornea OD ปกติ แสดง "Clear" ตัวเทา · แถวอื่นไม่เปลี่ยน |
| 019 | HPY | ตรวจสอบการเลือกไม่ปกติแล้วเพิ่มรายละเอียดจาก Suggestion | chip ของ Lens ครบ · ช่องเป็น "NS2+, Cortical" |
| 020 | HPY | ตรวจสอบการเลือกไม่ปกติแล้วพิมพ์รายละเอียดเอง | พิมพ์เองได้ · ข้อความคงอยู่ |
| 021 | HPY | ตรวจสอบการกดปกติทั้งหมดของตาข้างเดียว | รายการชนิดปกติ / ไม่ปกติของ OD เป็นปกติ · C/D / TBUT / Others ไม่เปลี่ยน · OS ไม่เปลี่ยน |
| 022 | HPY | ตรวจสอบการกดไม่ปกติทั้งหมดของตาข้างเดียว | รายการชนิดปกติ / ไม่ปกติของ OS เป็นไม่ปกติ + chip / ช่องระบุ · ช่องตัวเลข / Others ไม่เปลี่ยน · OD ไม่เปลี่ยน |
| 023 | HPY | ตรวจสอบการล้างข้อมูลทั้งหมดของตาข้างเดียว | ทุกช่องของ OD ว่าง รวม C/D / TBUT / Dry eye / Others · OS ไม่เปลี่ยน |
| 024 | HPY | ตรวจสอบการล้างข้อมูลบางรายการ | เฉพาะแถวที่ล้างว่าง |
| 025 | HPY | บันทึกฟอร์มตรวจร่างกายตาแล้วเปิดใหม่ค่าตรงทั้งสองตา | ทุกช่องทุกชนิดทั้ง OD / OS ตรงที่บันทึก |
| 026 | HPY | ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยา Hydroxychloroquine | กรอบแจ้งเตือน + รายละเอียดยา |
| 027 | HPY | ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยา Chloroquine | กรอบแจ้งเตือน + รายละเอียดยา |
| 028 | UHP | ตรวจสอบการอัปโหลดไฟล์เอกสารเครื่องมือตาชนิดที่ไม่รองรับ | .docx ไม่ถูกรับเข้ารายการรอส่ง · ไม่ขึ้นในรายการเอกสาร |
| 029 | UHP | ตรวจสอบการอัปโหลดไฟล์เอกสารเครื่องมือตาที่มีขนาดเกิน 20 MB | ไฟล์ 21 MB ไม่ถูกรับเข้ารายการรอส่ง · ไม่ขึ้นในรายการเอกสาร |
| 030 | UHP | ตรวจสอบการไม่แสดงแจ้งเตือนเมื่อผู้ป่วยใช้ยาอื่นที่ไม่ใช่ Chloroquine หรือ Hydroxychloroquine | ไม่มีกรอบแจ้งเตือน |
| 031 | EDG | ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาต่างกันเล็กน้อย | pinhole OD +0.08 · ป้าย "คงที่" |
| 032 | EDG | ตรวจสอบการแสดงประวัติค่าสายตาของแถวที่ไม่ได้ตรวจ | "ไม่ได้ตรวจ" · เทียบ "—" |
| 033 | EDG | ตรวจสอบการแจ้งเตือนเมื่อผู้ป่วยกำลังใช้ยาทั้ง Chloroquine และ Hydroxychloroquine | กรอบเดียว "2 รายการ" |
| 034 | EDG | ตรวจสอบการไม่แสดงแท็บเอกสารเครื่องมือตาใน Visit ของคลินิกอื่น | ไม่มีแท็บ |
| 035 | EDG | ตรวจสอบการไม่แสดงแจ้งเตือนยาใน Visit ของคลินิกอื่น | ไม่มีกรอบแจ้งเตือน |
| 036 | HPY | ตรวจสอบตำแหน่งหัวข้อ Visual Acuity ในฟอร์มคัดกรองถัดจาก Body metric | ลำดับ การมาถึง / CC → Vital Signs → Body metric → Visual Acuity |
| 037 | HPY | ตรวจสอบตัวเลือกวิธีวัดค่าสายตาและค่าเริ่มต้น | ค่าเริ่มต้น Snellen chart · มี E chart / Allen card / Projector chart |
| 038 | HPY | ตรวจสอบการอัปเดตค่า VA วันนี้ในกล่องสรุปค่าสายตาทันทีหลังแก้ในฟอร์มคัดกรอง | ค่าวันนี้ในกล่องสรุปเปลี่ยนเป็นค่าใหม่ทันที · ส่วนต่าง / ป้ายคำนวณใหม่ |
| 039 | HPY | ตรวจสอบตัวกรองตาในกล่องสรุปค่าสายตา | ทั้งสองตา / OD / OS แสดงเฉพาะตาที่เลือก ทั้งกราฟและตาราง |
| 040 | HPY | ตรวจสอบกราฟเส้น logMAR ตาม Visit ในกล่องสรุปค่าสายตา | จุดตามค่า logMAR แต่ละ Visit · sc เส้นทึบ / pinhole เส้นประ · OD แดง / OS น้ำเงิน |
| 041 | HPY | ตรวจสอบลิงก์แก้ VA วันนี้ในฟอร์มคัดกรองจากกล่องสรุปค่าสายตา | พาไปแท็บฟอร์มคัดกรอง หัวข้อ Visual Acuity |
| 042 | HPY | ตรวจสอบป้ายผิดปกติเมื่อ C/D Ratio สูงกว่าเกณฑ์ | OD 0.7 / OS 0.6 → "ผิดปกติ" ทั้งสองตา · ไม่มีป้ายต่างกัน |
| 043 | HPY | ตรวจสอบป้ายต่างกันเมื่อ C/D Ratio สองตาต่างกันเกินเกณฑ์ | OD 0.5 / OS 0.25 → ป้ายแดง "ต่างกัน ≥ 0.2" ทั้งสองตา |
| 044 | HPY | ตรวจสอบป้ายสั้นกว่าปกติเมื่อ TBUT ต่ำกว่า 10 วินาที | TBUT 9 → "สั้นกว่าปกติ" |
| 045 | HPY | ตรวจสอบป้ายต่ำกว่าปกติเมื่อ Schirmer test ต่ำกว่า 10 | Schirmer 9 → "ต่ำกว่าปกติ" |
| 046 | HPY | ตรวจสอบช่องย่อยของ Dry eye และตัวเลือกแต่ละช่อง | 4 ช่องย่อยต่อตา · ตัวเลือก Oxford / MGD / สรุป ครบตามสเปก |
| 047 | HPY | ตรวจสอบลิงก์ดูไฟล์ Pentacam จากแถว Topography | พาไปแท็บเอกสารเครื่องมือตา |
| 048 | HPY | ตรวจสอบการเอาไฟล์ออกจากรายการรอส่งก่อนอัปโหลด | รายการรอส่งแสดงชื่อ + ขนาด · กด ✕ แล้วไฟล์นั้นออก · อัปโหลดเฉพาะไฟล์ที่เหลือ |
| 049 | HPY | บันทึกการอัปโหลดหลายไฟล์พร้อมกันในครั้งเดียว | ไฟล์ทั้ง 2 ขึ้นในกลุ่ม Visit วันนี้ เครื่องมือ / ตา / วัดเมื่อ เดียวกัน |
| 050 | HPY | ตรวจสอบปุ่มก่อนหน้าและถัดไปในหน้าต่างดูไฟล์ | เลื่อนไฟล์ตามลำดับรายการที่กรองอยู่ |
| 051 | HPY | ตรวจสอบการปิดหน้าต่างดูไฟล์ | ปิดได้ด้วย ✕ · Esc · คลิกพื้นหลัง |
| 052 | HPY | ตรวจสอบการเปิดดูไฟล์ DICOM | แสดงข้อความให้เปิดผ่าน DICOM viewer |
| 053 | UHP | ตรวจสอบการอัปโหลดเอกสารโดยไม่ระบุเครื่องมือ | อัปโหลดไม่ได้ · ช่องเครื่องมือกรอบแดง · "กรุณาระบุ เครื่องมือ" |
| 054 | UHP | ตรวจสอบการอัปโหลดเอกสารโดยไม่ระบุวันเวลาที่วัด | อัปโหลดไม่ได้ · ช่องวันเวลาที่วัดกรอบแดง · "กรุณาระบุ วันเวลาที่วัด" |
| 055 | UHP | ตรวจสอบการอัปโหลดเอกสารโดยไม่เลือกไฟล์ | อัปโหลดไม่ได้ · ช่องไฟล์กรอบแดง · "กรุณาระบุ ไฟล์" |
| 056 | EDG | ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาแย่ลงเท่ากับเกณฑ์พอดี | +0.10 · ป้าย "แย่ลง" |
| 057 | EDG | ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาดีขึ้นเท่ากับเกณฑ์พอดี | -0.10 · ป้าย "ดีขึ้น" |
| 058 | EDG | ตรวจสอบการแสดงค่า logMAR ของค่าสายตาที่ไม่ใช่เศษส่วน | Fc 3ft 1.80 · HM 2.30 · PL 2.70 · No PL 3.00 |
| 059 | EDG | ตรวจสอบป้าย C/D Ratio เมื่อค่าเท่ากับเกณฑ์ผิดปกติพอดี | C/D 0.6 → "ผิดปกติ" |
| 060 | EDG | ตรวจสอบป้าย C/D Ratio เมื่อค่าเท่ากับเกณฑ์ปกติสูงสุด | C/D 0.5 → "ปกติ" |
| 061 | EDG | ตรวจสอบป้ายต่างกันเมื่อ C/D Ratio สองตาต่างกันเท่ากับเกณฑ์พอดี | OD 0.45 / OS 0.25 → "ต่างกัน ≥ 0.2" ทั้งสองตา |
| 062 | EDG | ตรวจสอบป้ายต่างกันเมื่อ C/D Ratio สองตาต่างกันน้อยกว่าเกณฑ์ | OD 0.5 / OS 0.35 → ไม่มีป้ายต่างกัน · ปกติทั้งสองตา |
| 063 | EDG | ตรวจสอบป้าย TBUT เมื่อค่าเท่ากับเกณฑ์ปกติพอดี | TBUT 10 → ไม่มีป้าย "สั้นกว่าปกติ" |
| 064 | EDG | ตรวจสอบป้าย Schirmer test เมื่อค่าเท่ากับเกณฑ์ปกติพอดี | Schirmer 10 → ไม่มีป้าย "ต่ำกว่าปกติ" |

| ข้อในสเปก v3 / การ์ด | TC |
|---|---|
| AC 1 — VA ถัดจาก Body metric · logMAR ตามสูตร | 036, 009, 010, 011, 012, 037, 058 |
| AC 2 — กล่องสรุป VA บนสุด · ทุก Visit · ค่าวันนี้ตรง · ป้าย ≥ 0.10 | 013, 014, 015, 016, 031, 038, 039, 040, 041, 056, 057 |
| AC 3 — PE 12 ★ · ป้าย C/D / TBUT / Schirmer · ปุ่มทั้งหมด | 017–019, 021–023, 025, 042–046, 059–064 · (047 Topography) |
| AC 4 — อัปโหลดขาดช่องบังคับ / ชนิดไฟล์ / เกิน 20 MB | 053, 054, 055, 028, 029 · (002, 048, 049) |
| AC 5 — ประวัติเอกสารตาม Visit · กรองเครื่องมือ | 003, 004 |
| AC 6 — ดูไฟล์ · สลับเครื่องมือเดียวกันข้าม Visit | 005, 006, 007, 050, 051, 052 |
| ข้อ 1 — แสดงเฉพาะ Visit คลินิกจักษุ | 001, 034 |
| การ์ดอย่างเดียว (สเปกไม่พูดถึง) | 008 ลบไฟล์ · 020 · 024 ล้างรายแถว · 032 "ไม่ได้ตรวจ" · 026 027 030 033 035 แจ้งเตือนยา |

## 3. ข้อมูลตั้งต้นที่เปลี่ยน

- **ผู้ป่วย ก. V2 (ปิดแล้ว) ค่า VA ตั้งต้น** — กำหนดให้ TC เทียบครั้งก่อนไม่ชนกัน:
  - VA (sc) OD 20/40 (0.30) → ใช้ใน 015 (V3 20/20) และ 056 (V3 20/50)
  - VA (sc) OS 20/20 (0.00) → ใช้ใน 016 (V3 20/40)
  - VA with pinhole OD 20/40 -2 (0.34) → ใช้ใน 031 (V3 20/50 -1)
  - VA with pinhole OS 20/50 (0.40) → ใช้ใน 057 (V3 20/40)
  - VA with glasses ไม่กรอกทุก Visit → ใช้ใน 032
- **user**: ฟอร์มคัดกรองใช้ user พยาบาล (ถ้าแพทย์กรอกได้ใช้แพทย์ได้) · OPD Note / PE ใช้ user แพทย์
- **ไฟล์เพิ่ม**: PDF 2 ไฟล์สำหรับอัปโหลดพร้อมกัน · ไฟล์ .dcm 1 ไฟล์ · PDF Pentacam 1 ไฟล์

## 4. Requirement gap หลังใช้สเปก v3

ตอบแล้ว (ตัดออก): เกณฑ์ดีขึ้น / แย่ลง (≥ 0.10) · ค่า Fc / HM / PL / No PL · รายชื่อเครื่องมือ 8 เครื่อง · ชนิดไฟล์ + 20 MB · chip ของแต่ละแถว PE

ยังค้าง
1. **C/D Ratio 0.55** — สเปกเขียน "ปกติ ≤ 0.5" แต่ป้ายผิดปกติเริ่ม "≥ 0.6" (step 0.05) · 0.55 เป็นป้ายไหน — **ไม่สร้าง TC**
2. **C/D ทั้งผิดปกติและต่างกัน ≥ 0.2 พร้อมกัน** (เช่น OD 0.7 / OS 0.5) แสดงป้ายไหน / ทั้งสองป้าย — ไม่สร้าง TC
3. **Allen card** — ค่าตัวเลือก · เป็นแถวแยกหรือตัวเลือกใน "วิธีวัด" (สเปกข้อ 6)
4. **PE ค่าเริ่มต้นของ Visit ใหม่** — "ปกติทั้งหมด" หรือว่าง (สเปกข้อ 6) · TC เลี่ยงโดยเริ่มด้วย "ล้างทั้งหมด"
5. **รายการ PE จาก v2** (General appearance · Conj. discharge · Pupil · EOM · Ocular alignment) ยังต้องการหรือไม่ (สเปกข้อ 6) · TC-017 ตรวจแค่ 12 รายการ ★
6. **เกณฑ์ปกติ C/D / TBUT / Schirmer** ตรงกับ รพ. หรือไม่ (สเปกข้อ 6)
7. **สิทธิ์ลบ / แก้ไฟล์ + audit log** (สเปกข้อ 6) — TC-008
8. **DICOM viewer** ตัวไหน (สเปกข้อ 6) — TC-052 ตรวจแค่ข้อความ
9. **แจ้งเตือนยา** ไม่อยู่ในสเปก v3 — ที่แสดง · เฉพาะคลินิกตาหรือไม่ · จับคู่ชื่อยา vs ATC · role แพทย์ไม่มี prescription:view · "กำลังใช้ยา" นับอย่างไร
10. **"ไม่ได้ตรวจ / —"** และ **ล้างรายแถว** มีแค่ในการ์ด ไม่อยู่ในสเปก
11. **สเปก v3 อ้าง SBH-3985** (Triage) ไม่ใช่ SBH-4451 — ให้ BA ยืนยันว่าเป็นสเปกของการ์ดนี้
12. **ตัวกรองแพทย์ในหน้าเอกสารทั่วไป** (Comment Dev) — ต้องการแบบนี้หรือไม่

**จุดที่ Dev ทำต่างสเปก (มีโอกาส Fail ตอนรัน)**
- VA กรอกใน OPD Note (Dev) vs ฟอร์มคัดกรอง (สเปก) → 009–012 / 036
- แท็บ "ประวัติค่าสายตา" (Dev) vs กล่องสรุปบนสุดของ OPD Note (สเปก) → 013 / 014 / 038–041
- PE 12 แถว Dev (มี Vitreous / Retina / Optic disc) vs 17 รายการสเปก (ไม่มี C/D / TBUT / Dry eye / Topography ใน Comment Dev) → 017 / 042–047 / 059–064

---

## 5. EXE / Scenario (แก้ด้วย patch)

**EXE SBH-5070** — แทนบล็อก "ขอบเขตการทดสอบ" + "หมายเหตุ":
```
ขอบเขตการทดสอบ
- เอกสารเครื่องมือตา: อัปโหลด (ช่องบังคับ · ชนิดไฟล์ · 20 MB · หลายไฟล์) · ประวัติตาม Visit · กรองเครื่องมือ · ดูไฟล์ (PDF / รูป / DICOM) · ประวัติเครื่องมือเดียวกันทุก Visit
- Visual Acuity ในฟอร์มคัดกรอง: ลงค่า OD / OS · logMAR ตามสูตร · กล่องสรุป VA บนสุดของ OPD Note (ตาราง · กราฟ · ตัวกรองตา · ป้ายดีขึ้น / คงที่ / แย่ลง ≥ 0.10)
- PE ตรวจตา: 12 รายการ ★ แยก OD / OS · ปกติ / ไม่ปกติ + chip · C/D / TBUT / Dry eye · ปกติ / ไม่ปกติ / ล้างทั้งหมด · ล้างบางรายการ
- แจ้งเตือนผู้ป่วยกำลังใช้ยา Chloroquine / Hydroxychloroquine (ตามการ์ด)

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement + สเปก Prototype v3 (OPD จักษุ · ผู้ใช้ให้ใช้เป็น spec 16 ธ.ค.)
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

**HPY SBH-5071 / UHP SBH-5072 / EDG SBH-5073** — หมายเหตุเพิ่ม 1 บรรทัด: `- อิงสเปก Prototype v3 (OPD จักษุ) ร่วมกับการ์ด`

---

## 6. Body เต็ม — TC ที่แก้

### TC-SBH-4451-002 (SBH-5075) - บันทึกการอัปโหลดไฟล์ PDF ผลตรวจจากเครื่องมือตาพร้อมระบุเครื่องมือ ตา และวันเวลาที่วัด

```
TC ID: `TC-SBH-4451-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ PDF ผลตรวจ (เช่น IOP)
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กด "อัปโหลดเอกสาร" > ตรวจช่องตาเป็น OU > เลือกเครื่องมือ IOP > วันเวลาที่วัด > หมายเหตุ > เลือกไฟล์ PDF
4. กด "อัปโหลดเข้า Visit วันนี้"

## Expected Result

* ช่องตาค่าเริ่มต้นเป็น OU
* ไฟล์ขึ้นในกลุ่ม Visit วันนี้ แสดงเครื่องมือ IOP · ตา OU · วัดเมื่อ · ไฟล์ (ชนิด ชื่อ ขนาด หมายเหตุ) ตรงกับที่กรอก
* คอลัมน์อัปโหลดแสดงผู้อัปโหลดและเวลาอัปโหลด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 2 · สเปก v3 ข้อ 4.2 / 4.3
```

### TC-SBH-4451-009 (SBH-5082) - บันทึกค่า VA ด้วย Snellen chart แยกตาขวา (OD) และตาซ้าย (OS)

```
TC ID: `TC-SBH-4451-009`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา > ฟอร์มคัดกรอง > หัวข้อ Visual Acuity
3. วิธีวัด Snellen chart > เวลาที่วัด 09:20
4. กรอก VA (sc) OD 20/40 · OS 20/30 > VA with pinhole OD 20/30 · OS 20/20 > VA with glasses OD 20/30 · OS 20/20
5. กดบันทึก > ปิดแล้วเปิดฟอร์มคัดกรองใหม่

## Expected Result

* แจ้ง "กรอกข้อมูลฟอร์มคัดกรองสำเร็จ · VA แสดงใน OPD Note แล้ว"
* เปิดใหม่ วิธีวัด · เวลาที่วัด · ค่าทั้ง 6 ช่อง (sc / pinhole / glasses × OD / OS) ตรงกับที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 1 (Input VA) · สเปก v3 ข้อ 2 · Dev เคยพบ VA with glasses บันทึกไม่ได้ / ป้ายเป็น Draft เอง
```

### TC-SBH-4451-010 (SBH-5083) - ตรวจสอบการแสดงค่า logMAR ตามค่า Snellen ที่เลือก

```
TC ID: `TC-SBH-4451-010`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา > ฟอร์มคัดกรอง > หัวข้อ Visual Acuity (Snellen chart)
3. เลือกค่า VA (sc) OD 20/50 + ± ตัวอักษร -1 · OS 20/30 > VA with pinhole OD 20/40 · OS 20/20
4. ตรวจค่า logMAR ข้างแต่ละช่อง

## Expected Result

* VA (sc) OD 20/50 -1 = logMAR 0.42 · OS 20/30 = logMAR 0.18
* VA with pinhole OD 20/40 = logMAR 0.30 · OS 20/20 = logMAR 0.00
* ช่อง logMAR อ่านอย่างเดียว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ตารางแปลง Snellen → logMAR + สูตร logMAR = ค่าในตาราง − (± ตัวอักษร × 0.02)
```

### TC-SBH-4451-011 (SBH-5084) - บันทึกค่าตัวอักษรที่อ่านขาดหรือเกินในช่องที่สองของค่า VA

```
TC ID: `TC-SBH-4451-011`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา > ฟอร์มคัดกรอง > หัวข้อ Visual Acuity (Snellen chart)
3. VA (sc) OD 20/40 ± ตัวอักษร -2 · VA with glasses OS 20/20 ± ตัวอักษร +2 > ตรวจ logMAR
4. กดบันทึก > เปิดฟอร์มใหม่
5. Login ด้วย user แพทย์ > OPD Note > กล่องสรุปค่าสายตา (VA)

## Expected Result

* logMAR OD 20/40 -2 = 0.34 · OS 20/20 +2 = -0.04
* เปิดฟอร์มใหม่ ± ตัวอักษรแสดง -2 / +2 ตรงที่กรอก
* กล่องสรุปแสดงค่าแบบ 20/40⁻² และ 20/20⁺²

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 2 (± ตัวอักษร -3 … +3 · สูตร) · รูปแบบ 20/40⁻² อิงภาพในการ์ด
```

### TC-SBH-4451-012 (SBH-5085) - บันทึกค่า VA ด้วย Allen card

```
TC ID: `TC-SBH-4451-012`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยเด็ก (หรือผู้ป่วย ก.) มี Visit คลินิกตาวันนี้
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา > ฟอร์มคัดกรอง > หัวข้อ Visual Acuity
3. ตรวจแถว VA by Allen card > ลงค่า OD และ OS (เลือกค่าแรกที่มีในตัวเลือก)
4. กดบันทึก > เปิดฟอร์มใหม่

## Expected Result

* แถว VA by Allen card ไม่มีช่อง ± ตัวอักษร
* บันทึกสำเร็จ · เปิดใหม่ค่า Allen card OD / OS ตรงกับที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 2 · ค่าตัวเลือก และแถวแยก / ตัวเลือกใน "วิธีวัด" ยังรอยืนยัน (สเปกข้อ 6) ตรวจตาม Flow ที่ทำ
```

### TC-SBH-4451-013 (SBH-5086) - ตรวจสอบการแสดงค่าที่บันทึกในส่วนสรุปค่าสายตาบนสุดของ OPD Note

```
TC ID: `TC-SBH-4451-013`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีค่า VA ใน V1 / V2 และบันทึกค่า VA วันนี้ (V3) ในฟอร์มคัดกรองแล้ว (จาก TC-009)
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note
3. ตรวจกล่องสรุปค่าสายตา (VA)

## Expected Result

* กล่องสรุปค่าสายตา (VA) เป็นกล่องแรกบนสุด อยู่ก่อน Chief Complaint
* แสดงค่า VA ทุก Visit (V1 / V2 / V3) · ค่าของวันนี้ตรงกับฟอร์มคัดกรองทั้ง OD / OS

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 1 (View VA) · สเปก v3 ข้อ 3.1 / AC 2 · Dev ทำเป็นแท็บ "ประวัติค่าสายตา" ถ้าไม่มีกล่องบนสุด = ไม่ตรงสเปก
```

### TC-SBH-4451-014 (SBH-5087) - ตรวจสอบการแสดงประวัติค่าสายตาเรียงตาม Visit

```
TC ID: `TC-SBH-4451-014`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. บันทึกค่า VA ในฟอร์มคัดกรองของ Visit คลินิกตา V1 / V2 / V3 (V3 = วันนี้)
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > OPD Note > กล่องสรุปค่าสายตา (VA)
3. ตรวจตาราง

## Expected Result

* แถวเป็น VA sc / pinhole / glasses × ตา (OD / OS)
* คอลัมน์เป็น V1 / V2 / V3 ใต้หัวคอลัมน์มีวันที่และเวลาที่วัด
* แต่ละช่องแสดงค่า Snellen และ logMAR ตัวเล็ก ตรงกับที่บันทึก
* คอลัมน์ท้ายมีส่วนต่างจาก Visit ก่อนหน้า · ป้ายสถานะ · sparkline

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 1 (View VA) · สเปก v3 ข้อ 3.1
```

### TC-SBH-4451-015 (SBH-5088) - ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาดีขึ้น

```
TC ID: `TC-SBH-4451-015`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. VA (sc) OD ใน V2 = 20/40 (logMAR 0.30)
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา V3 > ฟอร์มคัดกรอง > Visual Acuity > VA (sc) OD 20/20 (logMAR 0.00) > บันทึก
3. Login ด้วย user แพทย์ > OPD Note > กล่องสรุปค่าสายตา > ตรวจแถว VA (sc) OD

## Expected Result

* ส่วนต่างจาก Visit ก่อนหน้าแสดง -0.30
* ป้าย "ดีขึ้น" สีเขียว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.1 — logMAR ลดลง ≥ 0.10 = ดีขึ้น
```

### TC-SBH-4451-016 (SBH-5089) - ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาแย่ลง

```
TC ID: `TC-SBH-4451-016`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. VA (sc) OS ใน V2 = 20/20 (logMAR 0.00)
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา V3 > ฟอร์มคัดกรอง > Visual Acuity > VA (sc) OS 20/40 (logMAR 0.30) > บันทึก
3. Login ด้วย user แพทย์ > OPD Note > กล่องสรุปค่าสายตา > ตรวจแถว VA (sc) OS

## Expected Result

* ส่วนต่างจาก Visit ก่อนหน้าแสดง +0.30
* ป้าย "แย่ลง" สีแดง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.1 — logMAR เพิ่มขึ้น ≥ 0.10 = แย่ลง
```

### TC-SBH-4451-017 (SBH-5090) - ตรวจสอบการแสดงฟอร์มตรวจร่างกายตาแยกตาขวา (OD) และตาซ้าย (OS)

```
TC ID: `TC-SBH-4451-017`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note > Physical examination — ตรวจตา (Slit lamp)
3. ตรวจโครงฟอร์ม

## Expected Result

* ฟอร์มแยกคอลัมน์ OD (ตาขวา) และ OS (ตาซ้าย)
* มี 12 รายการตามแบบฟอร์ม รพ. ครบ: Eyelid · Conjunctiva · Cornea · Iris · AC (Anterior chamber) · Lens · Fundus · Topography · C/D Ratio · TBUT · Dry eye · Others
* แต่ละตามีลิงก์ ปกติทั้งหมด · ไม่ปกติทั้งหมด · ล้างทั้งหมด แยกกัน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 · สเปก v3 ข้อ 3.3 / AC 3 · รายการจาก v2 อีก 5 รายการยังรอยืนยัน (สเปกข้อ 6) ไม่ตรวจ
```

### TC-SBH-4451-018 (SBH-5091) - ตรวจสอบการเลือกปกติรายแถวแล้วแสดงข้อความตั้งต้น

```
TC ID: `TC-SBH-4451-018`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. เลือก "ปกติ" ที่แถว Cornea ของ OD

## Expected Result

* แถว Cornea OD เป็นปกติ แสดงค่าปกติ "Clear" เป็นตัวเทา
* แถวอื่นของ OD และแถว Cornea ของ OS ยังว่าง ไม่เปลี่ยน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 · สเปก v3 ข้อ 3.3 · เริ่มด้วยล้างทั้งหมด เพราะค่าเริ่มต้นของ Visit ใหม่ยังรอยืนยัน
```

### TC-SBH-4451-019 (SBH-5092) - ตรวจสอบการเลือกไม่ปกติแล้วเพิ่มรายละเอียดจาก Suggestion

```
TC ID: `TC-SBH-4451-019`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา
3. เลือก "ไม่ปกติ" ที่แถว Lens ของ OD
4. กด chip "NS2+" แล้วกด "Cortical"

## Expected Result

* แสดง quick chip ของแถว Lens: NS1+ · NS2+ · NS3+ · Cortical · PSC · PCIOL · Aphakia และช่อง "ระบุสิ่งที่พบ"
* ช่องระบุสิ่งที่พบแสดง "NS2+, Cortical"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 · สเปก v3 ข้อ 3.3 (chip ต่อท้ายคั่นด้วย ", ")
```

### TC-SBH-4451-021 (SBH-5094) - ตรวจสอบการกดปกติทั้งหมดของตาข้างเดียว

```
TC ID: `TC-SBH-4451-021`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. OD: C/D Ratio 0.4 · TBUT 12 · Others "ทดสอบ"
4. กด "ปกติทั้งหมด" ของ OD

## Expected Result

* ทุกรายการชนิดปกติ / ไม่ปกติของ OD เป็นปกติ พร้อมค่าปกติตัวเทา
* C/D Ratio 0.4 · TBUT 12 · Dry eye · Others "ทดสอบ" ของ OD ไม่เปลี่ยน
* ทุกช่องของ OS ยังว่าง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 · สเปก v3 ข้อ 3.3 / AC 3
```

### TC-SBH-4451-022 (SBH-5095) - ตรวจสอบการกดไม่ปกติทั้งหมดของตาข้างเดียว

```
TC ID: `TC-SBH-4451-022`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. OS: C/D Ratio 0.5 · TBUT 12 · Others "ทดสอบ"
4. กด "ไม่ปกติทั้งหมด" ของ OS

## Expected Result

* ทุกรายการชนิดปกติ / ไม่ปกติของ OS เป็นไม่ปกติ แสดง quick chip (ถ้ามี) และช่อง "ระบุสิ่งที่พบ"
* C/D Ratio 0.5 · TBUT 12 · Dry eye · Others "ทดสอบ" ของ OS ไม่เปลี่ยน
* ทุกช่องของ OD ยังว่าง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 · สเปก v3 ข้อ 3.3 / AC 3
```

### TC-SBH-4451-023 (SBH-5096) - ตรวจสอบการล้างข้อมูลทั้งหมดของตาข้างเดียว

```
TC ID: `TC-SBH-4451-023`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา
3. กด "ปกติทั้งหมด" ของ OD และของ OS > Lens OD ไม่ปกติ chip "NS2+" > OD: C/D 0.7 · TBUT 8 · Dry eye Schirmer 8 · Others "ทดสอบ"
4. กด "ล้างทั้งหมด" ของ OD

## Expected Result

* ทุกช่องของ OD ว่าง: รายการปกติ / ไม่ปกติไม่ถูกเลือก ไม่มีรายละเอียด · C/D · TBUT · Dry eye · Others ว่าง
* ทุกรายการของ OS ยังเป็นปกติ ไม่เปลี่ยน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ดข้อ 3 · สเปก v3 ข้อ 3.3 / AC 3 (ล้างทั้งหมด = ล้างทุกช่องของตานั้น)
```

### TC-SBH-4451-025 (SBH-5098) - บันทึกฟอร์มตรวจร่างกายตาแล้วเปิดใหม่ค่าตรงทั้งสองตา

```
TC ID: `TC-SBH-4451-025`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา
3. กด "ปกติทั้งหมด" ของ OD และของ OS
4. OD: Lens ไม่ปกติ "NS2+, Cortical" · Fundus ไม่ปกติ "Glaucomatous cupping" · C/D 0.7 · TBUT 8 · Dry eye Schirmer 8 / Oxford I / MGD Grade 1 / สรุป Mild
5. OS: Lens ไม่ปกติ "NS1+" · Conjunctiva ไม่ปกติ พิมพ์ "Injected 2+" · C/D 0.5 · TBUT 12 · Dry eye Schirmer 14 / สรุป ไม่มี
6. กดบันทึก > ปิดแล้วเปิดฟอร์มใหม่

## Expected Result

* บันทึกสำเร็จ
* เปิดใหม่ ปกติ / ไม่ปกติ · รายละเอียด · C/D · TBUT · Dry eye ทุกช่อง ทั้ง OD / OS ตรงกับที่บันทึก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ค่าอิงข้อมูลตัวอย่างในสเปก v3 ข้อ 3.3 · Dev เคยพบ "Save failed" ตอนบันทึกครั้งแรก (แก้แล้ว)
```

### TC-SBH-4451-028 (SBH-5101) - ตรวจสอบการอัปโหลดไฟล์เอกสารเครื่องมือตาชนิดที่ไม่รองรับ

```
TC ID: `TC-SBH-4451-028`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ .docx
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กด "อัปโหลดเอกสาร" > เลือกเครื่องมือ / วันเวลาที่วัด > เลือกไฟล์ .docx

## Expected Result

* ไฟล์ .docx ไม่ถูกรับเข้ารายการรอส่ง
* ไม่มีไฟล์ .docx ขึ้นในรายการเอกสาร

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.2 / AC 4 (รับ PDF / JPG / PNG / DICOM เท่านั้น) · เทคนิค: EP — กลุ่มชนิดไฟล์ไม่รองรับ
```

### TC-SBH-4451-029 (SBH-5102) - ตรวจสอบการอัปโหลดไฟล์เอกสารเครื่องมือตาที่มีขนาดเกิน 20 MB

```
TC ID: `TC-SBH-4451-029`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ PDF ขนาด 21 MB
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กด "อัปโหลดเอกสาร" > เลือกเครื่องมือ / วันเวลาที่วัด > เลือกไฟล์ PDF 21 MB

## Expected Result

* ไฟล์ไม่ถูกรับเข้ารายการรอส่ง
* ไม่มีไฟล์นี้ขึ้นในรายการเอกสาร

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.2 / AC 4 · เทคนิค: BVA — ค่าที่เลยขอบบน 20 MB
```

### TC-SBH-4451-031 (SBH-5104) - ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาต่างกันเล็กน้อย

```
TC ID: `TC-SBH-4451-031`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. VA with pinhole OD ใน V2 = 20/40 -2 (logMAR 0.34)
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา V3 > ฟอร์มคัดกรอง > Visual Acuity > VA with pinhole OD 20/50 -1 (logMAR 0.42) > บันทึก
3. Login ด้วย user แพทย์ > OPD Note > กล่องสรุปค่าสายตา > ตรวจแถว VA with pinhole OD

## Expected Result

* ส่วนต่างแสดง +0.08
* ป้าย "คงที่"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ค่าตามภาพในการ์ด (20/40⁻² → 20/50⁻¹ = +0.08 คงที่) · สเปก v3 ข้อ 3.1 เปลี่ยนน้อยกว่า 0.10 = คงที่ · เทคนิค: BVA — ต่ำกว่าเกณฑ์
```

### TC-SBH-4451-034 (SBH-5107) - ตรวจสอบการไม่แสดงแท็บเอกสารเครื่องมือตาใน Visit ของคลินิกอื่น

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

หมายเหตุ: สเปก v3 ข้อ 1 (แสดงเฉพาะ Visit ของคลินิกจักษุ)
```

---

## 7. Body เต็ม — TC ใหม่

Label ทุกใบ: Eye Clinc · Feature for golive - SBH · VERSION 2.10.0 · QA Module : OPD · QA Sub-module / Feature : EMR · Suchart ( Jame ) 🥷 · QA Execution Type : Manual · QA Case ตาม Scenario · QA Type ตามที่ระบุ · สถานะ Not Run

### TC-SBH-4451-036 - ตรวจสอบตำแหน่งหัวข้อ Visual Acuity ในฟอร์มคัดกรองถัดจาก Body metric
Parent HPY SBH-5071 · Priority High · QA Type UIUX

```
TC ID: `TC-SBH-4451-036`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา > ฟอร์มคัดกรอง
3. ตรวจลำดับหัวข้อในฟอร์ม

## Expected Result

* ลำดับหัวข้อ: การมาถึง / CC → Vital Signs → Body metric → Visual Acuity
* หัวข้อ Visual Acuity มีช่องวิธีวัด · เวลาที่วัด · แถว VA (sc) / VA with pinhole / VA with glasses / VA by Allen card แยก OD / OS

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 2 / AC 1
```

### TC-SBH-4451-037 - ตรวจสอบตัวเลือกวิธีวัดค่าสายตาและค่าเริ่มต้น
Parent HPY SBH-5071 · Priority Medium · QA Type UIUX

```
TC ID: `TC-SBH-4451-037`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ ยังไม่กรอก Visual Acuity
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา > ฟอร์มคัดกรอง > Visual Acuity
3. ตรวจค่าในช่องวิธีวัด > เปิดรายการตัวเลือก

## Expected Result

* ค่าเริ่มต้นเป็น Snellen chart
* ตัวเลือกมี Snellen chart · E chart · Allen card · Projector chart

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 2 (ช่องกรอกทั่วไป)
```

### TC-SBH-4451-038 - ตรวจสอบการอัปเดตค่า VA วันนี้ในกล่องสรุปค่าสายตาทันทีหลังแก้ในฟอร์มคัดกรอง
Parent HPY SBH-5071 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-038`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. บันทึก VA (sc) OD วันนี้ 20/40 แล้ว · V2 = 20/40
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > OPD Note > จดค่า VA (sc) OD วันนี้ในกล่องสรุป
3. แก้ VA (sc) OD วันนี้ในฟอร์มคัดกรองเป็น 20/70 > บันทึก
4. กลับไป OPD Note > ตรวจกล่องสรุป

## Expected Result

* ค่า VA (sc) OD ของวันนี้ในกล่องสรุปเปลี่ยนเป็น 20/70 (logMAR 0.54) โดยไม่ต้องปิด Visit
* ส่วนต่างเปลี่ยนเป็น +0.24 · ป้าย "แย่ลง"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.1 (ค่าของ Visit ปัจจุบันอัปเดตทันทีเมื่อแก้ในฟอร์มคัดกรอง) · ทำหลัง TC ที่ใช้แถว VA (sc) OD แล้วคืนค่าเดิม
```

### TC-SBH-4451-039 - ตรวจสอบตัวกรองตาในกล่องสรุปค่าสายตา
Parent HPY SBH-5071 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-039`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีค่า VA ทั้ง OD / OS ใน V1 / V2 / V3
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > OPD Note > กล่องสรุปค่าสายตา
3. เลือกตัวกรองตา OD > OS > ทั้งสองตา ตามลำดับ

## Expected Result

* เลือก OD: กราฟและตารางแสดงเฉพาะ OD
* เลือก OS: กราฟและตารางแสดงเฉพาะ OS
* เลือกทั้งสองตา: แสดงทั้ง OD และ OS

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.1 (ตัวกรองตา)
```

### TC-SBH-4451-040 - ตรวจสอบกราฟเส้น logMAR ตาม Visit ในกล่องสรุปค่าสายตา
Parent HPY SBH-5071 · Priority Medium · QA Type UIUX

```
TC ID: `TC-SBH-4451-040`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มีค่า VA (sc) และ VA with pinhole ทั้ง OD / OS ใน V1 / V2 / V3
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา V3 > OPD Note > กล่องสรุปค่าสายตา (ตัวกรองทั้งสองตา)
3. ตรวจกราฟ

## Expected Result

* แกนนอนเป็น Visit · จุดของแต่ละเส้นตรงกับค่า logMAR ที่บันทึก
* VA sc เป็นเส้นทึบ · pinhole เป็นเส้นประ
* OD สีแดง · OS สีน้ำเงิน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.1 (กราฟเส้น logMAR)
```

### TC-SBH-4451-041 - ตรวจสอบลิงก์แก้ VA วันนี้ในฟอร์มคัดกรองจากกล่องสรุปค่าสายตา
Parent HPY SBH-5071 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-041`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > OPD Note > กล่องสรุปค่าสายตา
3. กดลิงก์ "แก้ VA วันนี้ในฟอร์มคัดกรอง"

## Expected Result

* เปิดแท็บฟอร์มคัดกรองของ Visit วันนี้ ที่หัวข้อ Visual Acuity

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.1 (ลิงก์)
```

### TC-SBH-4451-042 - ตรวจสอบป้ายผิดปกติเมื่อ C/D Ratio สูงกว่าเกณฑ์
Parent HPY SBH-5071 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-042`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. กรอก C/D Ratio OD 0.7 · OS 0.6

## Expected Result

* C/D Ratio ทั้ง OD และ OS แสดงป้ายแดง "ผิดปกติ" ทันที
* ไม่มีป้าย "ต่างกัน ≥ 0.2" (ต่างกัน 0.1)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (C/D ≥ 0.6 = ผิดปกติ) · ใช้ OS 0.6 ให้สองตาต่างกันไม่ถึง 0.2 แยกจากป้ายต่างกัน
```

### TC-SBH-4451-043 - ตรวจสอบป้ายต่างกันเมื่อ C/D Ratio สองตาต่างกันเกินเกณฑ์
Parent HPY SBH-5071 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-043`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. กรอก C/D Ratio OD 0.5 · OS 0.25

## Expected Result

* ป้ายแดง "ต่างกัน ≥ 0.2" ขึ้นทั้ง OD และ OS
* ไม่มีป้าย "ผิดปกติ" (ทั้งสองตาต่ำกว่า 0.6)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (สองตาต่างกัน ≥ 0.2 ขึ้นทั้งสองตา)
```

### TC-SBH-4451-044 - ตรวจสอบป้ายสั้นกว่าปกติเมื่อ TBUT ต่ำกว่า 10 วินาที
Parent HPY SBH-5071 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-044`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา
3. กรอก TBUT OD 9 วินาที

## Expected Result

* TBUT OD แสดงป้าย "สั้นกว่าปกติ" ทันที

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (TBUT < 10 วินาที) · เทคนิค: BVA — ค่าต่ำกว่าเกณฑ์ 1 หน่วย
```

### TC-SBH-4451-045 - ตรวจสอบป้ายต่ำกว่าปกติเมื่อ Schirmer test ต่ำกว่า 10
Parent HPY SBH-5071 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-045`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > Dry eye ของ OD
3. กรอก Schirmer test 9 (mm / 5 นาที)

## Expected Result

* Schirmer test OD แสดงป้าย "ต่ำกว่าปกติ" ทันที

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (Schirmer ปกติ ≥ 10) · เทคนิค: BVA — ค่าต่ำกว่าเกณฑ์ 1 หน่วย
```

### TC-SBH-4451-046 - ตรวจสอบช่องย่อยของ Dry eye และตัวเลือกแต่ละช่อง
Parent HPY SBH-5071 · Priority Medium · QA Type UIUX

```
TC ID: `TC-SBH-4451-046`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > รายการ Dry eye
3. ตรวจช่องย่อยของ OD และ OS > เปิดตัวเลือกแต่ละช่อง

## Expected Result

* แต่ละตามี 4 ช่องย่อย: Schirmer test (ตัวเลข mm / 5 นาที) · Fluorescein staining (Oxford) · Meibomian gland dysfunction · สรุป Dry eye
* Oxford: 0 – None · I – Minimal · II – Mild · III – Moderate · IV – Marked · V – Severe
* MGD: None · Grade 1 · Grade 2 · Grade 3 · Grade 4
* สรุป Dry eye: ไม่มี · Mild · Moderate · Severe

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (Dry eye — ช่องย่อย)
```

### TC-SBH-4451-047 - ตรวจสอบลิงก์ดูไฟล์ Pentacam จากแถว Topography
Parent HPY SBH-5071 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-047`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์ Pentacam ในแท็บเอกสารเครื่องมือตา
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > แถว Topography
3. กดลิงก์ "ดูไฟล์ Pentacam ในแท็บเอกสาร"

## Expected Result

* เปิดแท็บเอกสารเครื่องมือตา · เห็นไฟล์ Pentacam ของผู้ป่วย

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (Topography) · สเปกไม่ระบุว่าต้องกรอง Pentacam ให้อัตโนมัติหรือไม่
```

### TC-SBH-4451-048 - ตรวจสอบการเอาไฟล์ออกจากรายการรอส่งก่อนอัปโหลด
Parent HPY SBH-5071 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-048`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ PDF 2 ไฟล์ (A / B)
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา > "อัปโหลดเอกสาร"
3. เลือกเครื่องมือ / วันเวลาที่วัด > เลือกไฟล์ A และ B
4. กด ✕ ที่ไฟล์ B > กด "อัปโหลดเข้า Visit วันนี้"

## Expected Result

* รายการรอส่งแสดงชื่อไฟล์และขนาดของ A และ B
* กด ✕ แล้วไฟล์ B ออกจากรายการรอส่ง
* หลังอัปโหลดมีเฉพาะไฟล์ A ในกลุ่ม Visit วันนี้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.2 (รายการรอส่ง)
```

### TC-SBH-4451-049 - บันทึกการอัปโหลดหลายไฟล์พร้อมกันในครั้งเดียว
Parent HPY SBH-5071 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-049`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ PDF 1 ไฟล์ และ JPG 1 ไฟล์
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา > "อัปโหลดเอกสาร"
3. เลือกเครื่องมือ OCT Macula > ตา OD > วันเวลาที่วัด > เลือกทั้ง 2 ไฟล์พร้อมกัน (หรือลากวาง)
4. กด "อัปโหลดเข้า Visit วันนี้"

## Expected Result

* ไฟล์ทั้ง 2 ขึ้นในกลุ่ม Visit วันนี้
* ทั้ง 2 แถวแสดงเครื่องมือ OCT Macula · ตา OD · วัดเมื่อ ตรงกับที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.2 (หลายไฟล์ได้)
```

### TC-SBH-4451-050 - ตรวจสอบปุ่มก่อนหน้าและถัดไปในหน้าต่างดูไฟล์
Parent HPY SBH-5071 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-050`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์ IOP 2 ไฟล์ และ OCT Macula 1 ไฟล์
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา > เลือกตัวกรอง IOP
3. กดดูไฟล์ IOP แรก > กดถัดไป > กดก่อนหน้า

## Expected Result

* กดถัดไปแล้วแสดงไฟล์ IOP ที่ 2
* กดก่อนหน้าแล้วกลับไปไฟล์ IOP แรก
* ไม่เลื่อนไปไฟล์ OCT Macula ที่ไม่อยู่ในตัวกรอง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.4 (เลื่อนตามรายการที่กรองอยู่)
```

### TC-SBH-4451-051 - ตรวจสอบการปิดหน้าต่างดูไฟล์
Parent HPY SBH-5071 · Priority Low · QA Type UIUX

```
TC ID: `TC-SBH-4451-051`
Case Type: Happy
Test Type: UIUX

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์เอกสารเครื่องมือตาใน Visit วันนี้
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. เปิดดูไฟล์ > กด ✕
4. เปิดดูไฟล์ > กด Esc
5. เปิดดูไฟล์ > คลิกพื้นหลัง

## Expected Result

* หน้าต่างดูไฟล์ปิดได้ทั้ง 3 วิธี และกลับมาที่รายการเอกสาร

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.4
```

### TC-SBH-4451-052 - ตรวจสอบการเปิดดูไฟล์ DICOM
Parent HPY SBH-5071 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-052`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มีไฟล์ DICOM (.dcm) ในแท็บเอกสารเครื่องมือตา
2. Login ด้วย user แพทย์ > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา
3. กดดูไฟล์ .dcm

## Expected Result

* ส่วนแสดงไฟล์ขึ้นข้อความให้เปิดผ่าน DICOM viewer
* รายละเอียดไฟล์แสดงชนิด DICOM และขนาดถูกต้อง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.4 · viewer ตัวไหนยังรอยืนยัน (สเปกข้อ 6) ตรวจแค่ข้อความ
```

### TC-SBH-4451-053 - ตรวจสอบการอัปโหลดเอกสารโดยไม่ระบุเครื่องมือ
Parent UHP SBH-5072 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-053`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ PDF
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา > "อัปโหลดเอกสาร"
3. ไม่เลือกเครื่องมือ > กรอกวันเวลาที่วัด > เลือกไฟล์ PDF
4. กด "อัปโหลดเข้า Visit วันนี้"

## Expected Result

* อัปโหลดไม่สำเร็จ ไม่มีไฟล์เพิ่มในรายการ
* ช่องเครื่องมือขึ้นกรอบแดง พร้อมข้อความ "กรุณาระบุ เครื่องมือ" (ไม่มีช่องอื่น)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.2 / AC 4 (แสดงเฉพาะช่องที่ขาด) · เทคนิค: EP — ค่าผิดทีละ 1 ช่อง
```

### TC-SBH-4451-054 - ตรวจสอบการอัปโหลดเอกสารโดยไม่ระบุวันเวลาที่วัด
Parent UHP SBH-5072 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-054`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้ · มีไฟล์ PDF
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา > "อัปโหลดเอกสาร"
3. เลือกเครื่องมือ IOP > ไม่กรอกวันเวลาที่วัด > เลือกไฟล์ PDF
4. กด "อัปโหลดเข้า Visit วันนี้"

## Expected Result

* อัปโหลดไม่สำเร็จ ไม่มีไฟล์เพิ่มในรายการ
* ช่องวันเวลาที่วัดขึ้นกรอบแดง พร้อมข้อความ "กรุณาระบุ วันเวลาที่วัด" (ไม่มีช่องอื่น)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.2 / AC 4 · เทคนิค: EP — ค่าผิดทีละ 1 ช่อง
```

### TC-SBH-4451-055 - ตรวจสอบการอัปโหลดเอกสารโดยไม่เลือกไฟล์
Parent UHP SBH-5072 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-055`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user ที่มีสิทธิ์อัปโหลดเอกสาร > เปิด Visit คลินิกตา > แท็บเอกสารเครื่องมือตา > "อัปโหลดเอกสาร"
3. เลือกเครื่องมือ IOP > กรอกวันเวลาที่วัด > ไม่เลือกไฟล์
4. กด "อัปโหลดเข้า Visit วันนี้"

## Expected Result

* อัปโหลดไม่สำเร็จ ไม่มีรายการเพิ่ม
* ช่องไฟล์ขึ้นกรอบแดง พร้อมข้อความ "กรุณาระบุ ไฟล์" (ไม่มีช่องอื่น)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 4.2 / AC 4 · เทคนิค: EP — ค่าผิดทีละ 1 ช่อง
```

### TC-SBH-4451-056 - ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาแย่ลงเท่ากับเกณฑ์พอดี
Parent EDG SBH-5073 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-056`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. VA (sc) OD ใน V2 = 20/40 (logMAR 0.30)
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา V3 > ฟอร์มคัดกรอง > Visual Acuity > VA (sc) OD 20/50 (logMAR 0.40) > บันทึก
3. Login ด้วย user แพทย์ > OPD Note > กล่องสรุปค่าสายตา > ตรวจแถว VA (sc) OD

## Expected Result

* ส่วนต่างแสดง +0.10
* ป้าย "แย่ลง" สีแดง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.1 / AC 2 (เปลี่ยน ≥ 0.10) · เทคนิค: BVA — เท่ากับเกณฑ์พอดี
```

### TC-SBH-4451-057 - ตรวจสอบผลเทียบครั้งก่อนเมื่อค่าสายตาดีขึ้นเท่ากับเกณฑ์พอดี
Parent EDG SBH-5073 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-057`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. VA with pinhole OS ใน V2 = 20/50 (logMAR 0.40)
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา V3 > ฟอร์มคัดกรอง > Visual Acuity > VA with pinhole OS 20/40 (logMAR 0.30) > บันทึก
3. Login ด้วย user แพทย์ > OPD Note > กล่องสรุปค่าสายตา > ตรวจแถว VA with pinhole OS

## Expected Result

* ส่วนต่างแสดง -0.10
* ป้าย "ดีขึ้น" สีเขียว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.1 / AC 2 · เทคนิค: BVA — เท่ากับเกณฑ์พอดี
```

### TC-SBH-4451-058 - ตรวจสอบการแสดงค่า logMAR ของค่าสายตาที่ไม่ใช่เศษส่วน
Parent EDG SBH-5073 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-058`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user พยาบาล > เปิด Visit คลินิกตา > ฟอร์มคัดกรอง > Visual Acuity (Snellen chart)
3. VA (sc) OD Fc 3ft · OS HM > VA with pinhole OD PL · OS No PL
4. ตรวจค่า logMAR ข้างแต่ละช่อง

## Expected Result

* Fc 3ft = 1.80 · HM = 2.30 · PL = 2.70 · No PL = 3.00

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ตารางแปลง Snellen → logMAR · เทคนิค: EP — กลุ่มค่าที่ไม่ใช่เศษส่วน
```

### TC-SBH-4451-059 - ตรวจสอบป้าย C/D Ratio เมื่อค่าเท่ากับเกณฑ์ผิดปกติพอดี
Parent EDG SBH-5073 · Priority High · QA Type Functional

```
TC ID: `TC-SBH-4451-059`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. กรอก C/D Ratio OD 0.6 · OS 0.5

## Expected Result

* C/D Ratio OD แสดงป้ายแดง "ผิดปกติ"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (≥ 0.6) · เทคนิค: BVA — เท่ากับเกณฑ์พอดี · ค่า 0.55 ยังไม่ชัดในสเปก ไม่ทดสอบ
```

### TC-SBH-4451-060 - ตรวจสอบป้าย C/D Ratio เมื่อค่าเท่ากับเกณฑ์ปกติสูงสุด
Parent EDG SBH-5073 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-060`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. กรอก C/D Ratio OD 0.5 · OS 0.5

## Expected Result

* C/D Ratio ทั้งสองตาแสดงป้ายเขียว "ปกติ"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (ปกติ ≤ 0.5) · เทคนิค: BVA — ค่าสูงสุดของกลุ่มปกติ
```

### TC-SBH-4451-061 - ตรวจสอบป้ายต่างกันเมื่อ C/D Ratio สองตาต่างกันเท่ากับเกณฑ์พอดี
Parent EDG SBH-5073 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-061`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. กรอก C/D Ratio OD 0.45 · OS 0.25

## Expected Result

* ป้ายแดง "ต่างกัน ≥ 0.2" ขึ้นทั้ง OD และ OS

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 · เทคนิค: BVA — ต่างกันเท่ากับเกณฑ์พอดี (คู่ 0.45 / 0.25 จับปัญหาปัดเศษทศนิยมด้วย)
```

### TC-SBH-4451-062 - ตรวจสอบป้ายต่างกันเมื่อ C/D Ratio สองตาต่างกันน้อยกว่าเกณฑ์
Parent EDG SBH-5073 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-062`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > กด "ล้างทั้งหมด" ของ OD และของ OS
3. กรอก C/D Ratio OD 0.5 · OS 0.35

## Expected Result

* ไม่มีป้าย "ต่างกัน ≥ 0.2"
* ทั้งสองตาแสดงป้ายเขียว "ปกติ"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 · เทคนิค: BVA — ต่างกันต่ำกว่าเกณฑ์ (0.15)
```

### TC-SBH-4451-063 - ตรวจสอบป้าย TBUT เมื่อค่าเท่ากับเกณฑ์ปกติพอดี
Parent EDG SBH-5073 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-063`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา
3. กรอก TBUT OD 10 วินาที

## Expected Result

* TBUT OD ไม่มีป้าย "สั้นกว่าปกติ"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (ปกติ ≥ 10 วินาที) · เทคนิค: BVA — เท่ากับเกณฑ์พอดี
```

### TC-SBH-4451-064 - ตรวจสอบป้าย Schirmer test เมื่อค่าเท่ากับเกณฑ์ปกติพอดี
Parent EDG SBH-5073 · Priority Medium · QA Type Functional

```
TC ID: `TC-SBH-4451-064`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย ก. มี Visit คลินิกตาวันนี้
2. Login ด้วย user แพทย์ > เปิดฟอร์มตรวจตา > Dry eye ของ OD
3. กรอก Schirmer test 10 (mm / 5 นาที)

## Expected Result

* Schirmer test OD ไม่มีป้าย "ต่ำกว่าปกติ"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: สเปก v3 ข้อ 3.3 (ปกติ ≥ 10) · เทคนิค: BVA — เท่ากับเกณฑ์พอดี
```
