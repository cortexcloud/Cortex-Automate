# Station-OPD หมวด ADM — ร่างผลชีต + การ์ดบั๊ก (SBH Prod · 4 ธ.ค. 2569)

**สถานะ:** ผู้ใช้อนุมัติ 4 ธ.ค. → การ์ด A = SBH-4665 · การ์ด B = SBH-4666 (สร้างแล้ว · B แนบภาพอย่างเดียว) · SBH-4233 ใช้ลิงก์เดิม · **ลงชีตแล้ว 4 ธ.ค. ~10:40** (หลัก 92–96 J–O · สรุป 70 / 93 G I J L · ไม่มีแถวพบเพิ่ม · ตรวจไฟล์ดาวน์โหลดแล้ว)

การ์ด: ทีม SBH · ไม่มีโปรเจกต์ · label `🐞 BUG` + `For OPD Biz Sim - SBH` + `VERSION 2.10.0` · Waiting for Fixing Bugs · assign Suchat
(connector Linear = บัญชี Neranchara Kaewsiri → "สร้างโดย" จะเป็นชื่อ Neranchara)

ผู้ป่วยทดสอบ (ปิด Visit แล้วทุกราย ยกเว้นที่ระบุ): ADM-001 HN 6905776 · ADM-002 HN 6905782 · ADM-003 HN 6905780 · ADM-004 HN 6905786 (AN 6900084) · ADM-005 HN 6905785 (AN 6900083)

## 1) ชีต Station-OPD BizSim(New) แถว 92–96 (J Pass · K Fail · L NOTE · M–O ลิงก์รูป)

| แถว | TC | J / K | L NOTE |
|---|---|---|---|
| 92 | ADM-001 | J Pass | 1. แพทย์สร้าง Admit Request จาก Side bar ได้ (Dx K30 · อาการสำคัญ · หออายุรกรรม ชาย) ส่งแล้วขึ้น "ส่งข้อมูลสำเร็จ" สถานะ requested |
| 93 | ADM-002 | J Pass | 1. พยาบาลเปิดเมนู สร้าง admit order เห็นคำขอสถานะ requested · การวินิจฉัย K30 และอาการสำคัญตรงกับที่แพทย์ส่ง |
| 94 | ADM-003 | K Fail | 1. แพทย์แก้ไข Admit Request ไม่ได้ (เหมือนเดิม) — กดยืนยันการแก้ไขขึ้น "แก้ไขข้อมูลไม่สำเร็จ" ข้อมูลยังเป็นค่าเดิม<br>2. ยกเลิก Admit Request แล้วส่งคำขอใหม่ไม่ได้ (เหมือนเดิม) — แผงค้างคำขอ cancelled ทุกช่องแก้ไม่ได้ ปุ่มส่งคำขอกดไม่ได้ |
| 95 | ADM-004 | J Pass | 1. คำขอ Admit ขึ้นที่ศูนย์จัดการเตียง สร้าง AN ได้<br>2. หลังสร้าง AN แถบ Visit OPD ยังเป็น EN เดิม สถานะ "พร้อมตรวจ" (AN ได้ Encounter ใหม่ของหอผู้ป่วย)<br>3. ฝั่ง IPD เปิด Lab result เห็นผล Glucose (DTX 95) ที่ทำจาก OPD · Imaging result ยังไม่มีรายการ เพราะยังไม่มีผลอ่าน (ทดสอบลงผลแค่ Lab) |
| 96 | ADM-005 | K Fail | 1. สร้าง AN ได้ เลข AN แสดงที่แถบผู้ป่วย IPD<br>2. แสดงสิทธิไม่ถูกต้อง (เหมือนเดิม) — Visit OPD เปิดด้วยสิทธิ UC + เงินสดเบิกได้ แต่หน้าสร้าง AN แสดงแค่ "H02 - เงินสด เบิกได้" แถบ AN ก็แสดงเงินสดเบิกได้ |

ลิงก์รูป M–O (evidence-checker ตรวจแล้ว 4 ธ.ค. · อัปโหลดเข้า OneDrive "Issue E2E Pic"):
- ADM-001: `05 แผง สร้าง Admit Order` · `07 กรอก Pre-diagnosis + Chief complaint` · `12 หลังกด — ส่ง Admit Request สำเร็จ`
- ADM-002: `07 พยาบาลเปิดแผง Admit Order` · `09 พยาบาลเห็นสถานะ requested`
- ADM-003: `11 Fail — 2 แก้ไข Admit order อาการสำคัญ` · `14 หลังกด — ยกเลิกคำขอ Admit (cancelled)` · `15 Fail — ส่งคำขอใหม่หลังยกเลิก`
- ADM-004: `12 ศูนย์จัดการเตียง — แท็บคำขอ Admit` · `18 EN - Visit OPD หลังสร้าง AN` · `20 IPD — Lab result` (Imaging `21` ไม่มีกรอบ — ไม่ใส่)
- ADM-005: `08 Fail — 1 Admission Center สร้าง AN ให` · `12 เลข AN 6900083`

EN ในภาพ ADM-004/18 = E6912047204 คือ EN ของ Visit OPD (VN V6912046281) · E6912047206 = Encounter ของงาน Lab · E6912047207 = Encounter หอผู้ป่วย (AN)

คลิปแนบการ์ด: A ใช้ ADM-003 clip-05 (ผ่าน) · B ADM-005 clip-04 มีจอขาว ~3 วิ ตอนโหลด (P2) → เสนอแนบภาพอย่างเดียว หรือรันใหม่

## 2) ชีตสรุปผล — ปัญหาเดิม (ตรวจเลขแถวซ้ำก่อนลง · session DC กำลังเพิ่มแถว)

| แถว (สแนปช็อต 3 ธ.ค.) | TC | C | I | J | G (การ์ด) | L Note ต่อท้าย |
|---|---|---|---|---|---|---|
| 70 | ADM-003 | คง Fail | Waiting For fixbug | Fail | การ์ด A (ใหม่) + SBH-4233 (เดิม · In Review) | ยังพบทั้ง 2 ข้อ (4 ธ.ค.) · ข้อ 2 ตรงกับ SBH-4233 ที่ยังไม่ขึ้น Prod |
| 93 | ADM-005 | คง Fail | Waiting For fixbug | Fail | การ์ด B (ใหม่) | ยังพบ (4 ธ.ค.) หน้าสร้าง AN แสดง H02 เงินสดเบิกได้ · ทีมตอบแถวปรึกษา 203: "Improvement แก้ก้ดี ให้เลือกให้ถูก ถ้าแก้คือ Default ให้ถูก" |

แถว CSH-012 (149) ซ้ำเรื่องสิทธิตอนสร้าง AN — ไม่แก้ (ไม่อยู่ในหมวด ADM)

## 3) ชีตสรุปผล — พบเพิ่ม

ไม่มี (ข้อสังเกตด้านล่างรอผู้ใช้ตัดสิน)

**ข้อสังเกต (ยังไม่เปิดการ์ด — ถามผู้ใช้):**
- หน้าสร้าง AN ช่อง "ประเภทการรับ Admit" ตั้งต้นเป็น "ผ่าตัดวันเดียวกลับ" ทั้งที่ส่งคำขอจาก OPD อายุรกรรม
- หลังสร้าง AN แล้ว ปฏิเสธงานรังสี (CHEST) ที่ยังไม่เช็คอินไม่ได้ — 409 "ChargeAlreadyBilled" (ค่าใช้จ่ายถูกโอนเข้า AN แล้ว) → งานรังสีของ HN 6905783 / 6905786 ค้างแท็บรอ Check-in บน Prod
- เปิดหน้าต่างลงเตียงเร็วหลังสร้าง AN → "คำขอถูกปฏิเสธ กรุณาโหลดข้อมูลใหม่" (ต้องรอ ~5–10 นาที) — เคยพบ 13 พ.ย. (ฝั่ง IPD ไม่อยู่ในหมวด ADM)

---

## การ์ด A: [Bug][ADM-003][Admit Order] - แพทย์แก้ไข Admit Request ที่ส่งแล้วไม่ได้ ขึ้น "แก้ไขข้อมูลไม่สำเร็จ"

Priority: High

### **1. Environment & Context**

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User · แพทย์)
* **Test Case:** Station-OPD BizSim(New) ADM-003 (HN 6905780)

### **2. Description**

1. แพทย์แก้ไข Admit Request ที่ส่งแล้ว (สถานะ requested) ไม่ได้

* **Expected Result:** แก้อาการสำคัญ / หมายเหตุถึงพยาบาล แล้วกดยืนยัน ระบบบันทึกค่าใหม่
* **Actual Result:** EMR OPD → Side bar สร้าง Admit Order → แก้อาการสำคัญ + หมายเหตุถึงพยาบาล → ✓ → ยืนยันการแก้ไข → "แก้ไขข้อมูลไม่สำเร็จ" · API editPatientAdmitRequest ตอบ "cannot edit admit request in current status" · ข้อมูลยังเป็นค่าเดิม

แนบ: `ADM-003/11 Fail — 2 แก้ไข Admit order อาการสำคัญ.png` + คลิปขั้น 2 แก้ไข

---

## การ์ดเดิม SBH-4233: ยกเลิกคำขอ Admit แล้วส่งคำขอใหม่ไม่ได้ (In Review)

ไม่สร้างการ์ดใหม่ — SBH-4233 ([Bug][ER][Admit Order] ยกเลิกคำขอ Admit แล้วส่งคำขอใหม่ไม่ได้ ฟอร์มล็อกเมื่อ cancelled / rejected) แก้ที่ component แผง Admit Order ตัวเดียวกับ OPD · สถานะ In Review ยังไม่ขึ้น Prod
→ ชีตใส่ลิงก์ SBH-4233 · **ถามผู้ใช้:** comment ใน SBH-4233 ว่าพบที่ OPD ด้วย (ADM-003 · HN 6905780) ไหม

แนบ (ถ้า comment): `ADM-003/15 Fail — ส่งคำขอใหม่หลังยกเลิก.png`

---

## การ์ด B: [Bug][ADM-005][Admission Center] - สร้าง AN แล้วสิทธิแสดงเป็นเงินสดเบิกได้ ไม่ตรงกับสิทธิ UC ของ Visit OPD

Priority: Low

### **1. Environment & Context**

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) ADM-005 (HN 6905785 · AN 6900083) · พบซ้ำใน ADM-004 (AN 6900084) · CSH-012

### **2. Description**

1. หน้าสร้าง AN ตั้งต้นสิทธิไม่ตรงกับ Visit OPD

* **Expected Result:** สิทธิในหน้าสร้าง AN ตั้งต้นตามสิทธิหลักของ Visit OPD (H03 - สิทธิ UC)
* **Actual Result:** เปิด Visit OPD ด้วย H03 สิทธิ UC + H02 เงินสดเบิกได้ → แพทย์ส่ง Admit Request → ศูนย์จัดการเตียง กด สร้าง AN → ตารางสิทธิมีแค่ "1 H02 - เงินสด เบิกได้" → สร้าง AN แล้วแถบ AN แสดง "เงินสด เบิกได้"

หมายเหตุ: ทีมตอบแถวปรึกษา 203 ว่าเป็น Improvement "ให้เลือกให้ถูก ถ้าแก้คือ Default ให้ถูก"

แนบ: `ADM-005/08 Fail — 1 Admission Center สร้าง AN ให.png` + คลิปขั้น 1
