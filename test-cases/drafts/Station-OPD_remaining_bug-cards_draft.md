# ร่าง: การ์ดบั๊กของปัญหาเดิมที่ยังไม่ผ่าน (REG / APT / NUR · SBH Prod 1 ธ.ค. 2569)

**สถานะ:** สร้างการ์ด SBH-4564–4566 และใส่ช่อง G ครบ 7 ช่องแล้ว (1 ธ.ค. 2569)

- การ์ดใหม่: ทีม SBH Project ไม่ใส่โปรเจกต์ · Label `🐞 BUG` · `For OPD Biz Sim - SBH` · `VERSION 2.10.0` · Assignee Suchat · Waiting for Fixing Bugs
- ผู้สร้างจะแสดงเป็น Neranchara Kaewsiri ตามบัญชี Linear ที่เชื่อมอยู่
- NUR: ปัญหาทุกแถวในตารางนี้ (104–110) มีการ์ดแล้ว

## ช่อง G ที่แก้แล้ว

| แถว | TC ID | ก่อนแก้ | ใส่แล้ว | เหตุผล |
|---|---|---|---|---|
| 39 | REG-002 | ว่าง | SBH-4564 (การ์ด O) | หัวใบนำทางเป็น ม.นเรศวร |
| 42 | REG-005 | ว่าง | SBH-4565 (การ์ด P) | X-ray ไม่ขึ้นในนัด / Lab ไม่เกิด Task |
| 43 | REG-006 | ว่าง | SBH-4566 (การ์ด Q) | X-ray วันอื่นเป็น today / ยืนยันนัดก่อนแล้วไม่เกิด Task |
| 44 | REG-007 | ว่าง | SBH-4564 (การ์ด O) | หัวใบนำทางเป็น ม.นเรศวร และหน่วยบริการเป็น "-" |
| 45 | APT-001 | ว่าง | SBH-4555 | ใบนัดไม่มีสถานที่ให้บริการและช่องอายุว่าง (การ์ดบั๊กเดิม) |
| 46 | APT-004 | ว่าง | SBH-3975 | ยกเลิกนัดแล้ว Lab ไม่ถูกยกเลิก (การ์ดบั๊กเดิม) |
| 94 | REG-002–005 | SBH-2360 | SBH-4564 (การ์ด O) | ปัญหาใบนำทางเดียวกับแถว 39 / 44 |

## การ์ดใหม่ (3 ใบ)

---

## การ์ด O (SBH-4564): [Bug][REG-002][Registration] - ใบนำทางหัวเอกสารเป็น ม.นเรศวร และหน่วยบริการ / สถานที่ไม่ถูกต้อง

Priority: Medium · Related: SBH-2360, SBH-2844, SBH-4553

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) REG-002, REG-003, REG-004, REG-005, REG-007

### **2. Description**

1. หัวเอกสารใบนำทางเป็น ม.นเรศวร

* **Expected Result:** แสดงชื่อและโลโก้โรงพยาบาลสระบุรี
* **Actual Result:** สร้าง Visit หรือกดพิมพ์ใบนำทาง → ชื่อและโลโก้เป็น "โรงพยาบาลมหาวิทยาลัยนเรศวร"

![O-visit-slip](../../.cache/opd-cards/out/O-visit-slip.png)

2. หน่วยบริการในใบนำทางเป็น "-"

* **Expected Result:** แสดงหน่วยบริการตรงกับคลินิกที่เปิด Visit
* **Actual Result:** เปิด Visit แบบ Walk-in / ต่างชาติ / มาไม่ตรงนัด / Refer-in → หน่วยบริการเป็น "-" (ภาพเดียวกับข้อ 1 ใบที่ 3–4)

3. ใบนำทาง 2 ใบของ Visit เดียวกันไม่ตรงกัน (REG-002)

* **Expected Result:** หน่วยบริการและสถานที่ของทั้ง 2 ใบตรงกัน
* **Actual Result:** เปิด Visit ตามนัด → เทียบใบนำทาง 2 ใบ (ภาพเดียวกับข้อ 1 ใบที่ 1–2)
  * ใบที่ออกเอง: หน่วยบริการ "-" / สถานที่ "แผนกอายุรกรรม"
  * ใบจากปุ่มพิมพ์: หน่วยบริการ "แผนกอายุรกรรม" / สถานที่ "ห้องตรวจ 1"

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* API พิมพ์ใบนำทาง: `visits/<VN>/visit-slip/print`
* HN 6905194 · V6912015590 (REG-002 ตามนัด) · HN 6905195 · V6912015591 (REG-003 Walk-in) · HN 6905196 · V6912015592 (REG-003 ต่างชาติ)
* HN 6905198 · V6912015594 (REG-004 มาไม่ตรงนัด) · HN 6905200 · V6912015601 (REG-005 เฉพาะข้อ 1) · HN 6905202 · V6912015606 (REG-007 Refer-in)
* ตรงกับ SBH-2360 AC 2–5 ซึ่งอยู่ Ready for Testing แต่ SBH Prod ยังไม่ผ่าน (วันที่ทดสอบ)
* ใบนำทางของ Visit เจาะเลือด / รังสีอยู่ที่ SBH-4553

---

## การ์ด P (SBH-4565): [Bug][REG-005][Appointment][Lab] - Order ล่วงหน้าที่ผูกกับนัด: X-ray ไม่ขึ้นในนัด และ Lab ไม่เกิด Task ที่ห้อง Lab

Priority: High · Related: SBH-2331

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) REG-005

### **2. Description**

1. X-ray ที่สั่งล่วงหน้าไม่ขึ้นในนัด

* **Expected Result:** นัดแสดง Order ครบทั้ง Lab และ X-ray
* **Actual Result:** สร้างนัดพร้อม Order ล่วงหน้า Lab + X-ray → ประวัติการนัดหมาย
  * กางแถวนัด: มีแค่ LAB
  * ส่วนนัดหมายรังสี: "ไม่มีรายการที่สั่ง"

![P1-xray-not-in-appointment](../../.cache/opd-cards/out/P1-xray-not-in-appointment.png)

2. Lab ที่สั่งล่วงหน้าไม่เกิด Task ที่ห้อง Lab

* **Expected Result:** มีงานในแท็บรอเช็คอินของห้อง Lab
* **Actual Result:** สั่ง Lab ล่วงหน้าผูกกับนัด → เปิด Visit → ห้อง Lab ค้นด้วย HN → แท็บรอเช็คอินไม่มีงาน จึงเช็คอินไม่ได้

![P2-lab-task-missing](../../.cache/opd-cards/out/P2-lab-task-missing.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* Order: LAB0000001 และ IMG0000194 · เมนูรายการ Order ล่วงหน้าแสดงครบทั้ง 2 รายการ
* ข้อ 1: HN 6905200
* ข้อ 2 พบ 2 ราย: HN 6905200 (V6912015601) และ HN 6905201 (V6912015605 เช็คอินคลินิกแล้ว)
* ข้อ 2: Order อยู่แค่แท็บนัดหมายของห้อง Lab และไม่มีปุ่มให้ทำต่อ ส่วนห้องรังสีมี Task เมื่อเปิด Visit ก่อนยืนยันนัด
* SBH-2331 เป็นการ์ด Improvement เรื่อง Order ล่วงหน้า Lab / Imaging ที่มีอาการใกล้เคียงกัน

---

## การ์ด Q (SBH-4566): [Bug][REG-006][CPOE][Imaging] - X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ถูกส่งเป็น today และยืนยันนัดรังสีก่อนเปิด Visit แล้วไม่เกิด Task

Priority: High · Related: SBH-2331

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) REG-006

### **2. Description**

1. X-ray "วันอื่น" ที่เลือกวันที่เป็นวันนี้ถูกส่งเป็น today

* **Expected Result:** คงประเภท "วันอื่น" เหมือน Lab / ยา / หัตถการ (ตามปัญหาเดิมในชีตสรุปผล)
* **Actual Result:** สั่ง X-ray → เลือก "วันอื่น" → ตรวจตารางห้องตรวจ → เลือกวันที่เป็นวันนี้ → เพิ่มลงตะกร้า
  * ฟอร์มก่อนเพิ่ม: ยังเป็น "วันอื่น"
  * หลังเพิ่ม: ระบบส่งเป็น `today` และคิดใน "รวมค่าใช้จ่าย (วันนี้)"

![Q1-xray-other-day-becomes-today](../../.cache/opd-cards/out/Q1-xray-other-day-becomes-today.png)

2. ยืนยันนัดรังสีก่อนเปิด Visit แล้วไม่เกิด Task

* **Expected Result:** หลังเปิด Visit ต้องมีงานในแท็บรอ Check-in ของห้องรังสี แม้ยืนยันนัดก่อน
* **Actual Result:** ห้องรังสียืนยันนัด → เปิด Visit → เช็คอินคลินิก → รอ Check-in ยังเป็น 0 งานค้างแท็บนัดหมาย และไม่มีปุ่มให้ทำต่อ

![Q2-xray-no-task](../../.cache/opd-cards/out/Q2-xray-no-task.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* ข้อ 1: payload `requestType: "today"` · HN 6905199 · V6912015599 · IMG0000194 (ยังไม่ได้กดส่งคำสั่ง และรอบนี้ยังไม่ได้เทียบกับ Lab / ยา / หัตถการ)
* ข้อ 2: สถานะนัดเป็น BOOKED · HN 6905201 · V6912015605 · E6912016432 (พบ 1 ราย)
* ข้อ 2: ถ้าเปิด Visit ก่อนยืนยันนัด งานขึ้นและเช็คอินได้ (HN 6905200 ได้คิว I002)
* SBH-2331 เป็นการ์ด Improvement เรื่อง Order ล่วงหน้า Lab / Imaging ที่มีอาการใกล้เคียงกัน
