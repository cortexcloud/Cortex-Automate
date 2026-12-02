# ร่าง: รายการพบเพิ่ม Station-OPD (SBH Prod 1 ธ.ค. 2569) → ชีตสรุปผล + การ์ด Linear

**สถานะ:** สร้างการ์ด SBH-4550–4563 และลงชีตสรุปผลแถว 94–110 แล้ว (1 ธ.ค. 2569)

## ค่าที่ใช้กับการ์ดใหม่

- ทีม SBH Project ไม่ใส่โปรเจกต์ (ตามการ์ดบั๊กที่ลิงก์อยู่ในชีต เช่น SBH-4229)
- Label: `🐞 BUG` · `For OPD Biz Sim - SBH` · `VERSION 2.10.0` (การ์ด K ใช้ `🍄 Improvement` แทน `🐞 BUG`)
- Assignee: Suchat · สถานะ Waiting for Fixing Bugs (การ์ด K ใช้ Todo)
- ผู้สร้างจะแสดงเป็น Neranchara Kaewsiri ตามบัญชี Linear ที่เชื่อมอยู่

## แถวใหม่ในชีตสรุปผล (17 แถว ต่อท้ายตารางใต้แถว 93)

Status (I) = `Waiting For fixbug` · Pass/Fail (J) = `Fail` ทุกแถว ยกเว้น NUR-003 ข้อเสนอปรับปรุง ใช้ I = `To do` และเว้น J · E, H และ L เว้นว่าง · G เป็นลิงก์ที่แสดงเลขการ์ด

| # | TC ID | ข้อทดสอบ | สถานะ | ปัญหา / บัคที่พบ | Priority | Card | หลักฐาน |
|---|---|---|---|---|---|---|---|
| 1 | REG-002<br>REG-003<br>REG-004<br>REG-005 | ใบนำทาง: หัวเอกสาร / หน่วยบริการ / สถานที่ (เพิ่ม) | Fail | 1) REG-002: ใบนำทางที่ออกเองตอนสร้าง Visit กับใบจากปุ่มพิมพ์ หน่วยบริการ / สถานที่ไม่ตรงกัน<br>2) REG-003 / 004: ใบนำทางหัวเอกสารเป็น ม.นเรศวร และหน่วยบริการเป็น "-"<br>3) REG-005: ใบนำทางหัวเอกสารเป็น ม.นเรศวร | Medium | SBH-2360 (มีอยู่แล้ว) | ใบนำทางหัวเป็น ม.นเรศวร และข้อมูล 2 ใบไม่ตรงกัน (Prod 1 ธ.ค. 69).png · ใบนำทางหัวเป็น ม.นเรศวร และไม่แสดงหน่วยบริการ (Prod 1 ธ.ค. 69).png |
| 2 | REG-002<br>REG-004 | พิมพ์บัตรคิวพบแพทย์ (เพิ่ม) | Fail | บัตรคิวพิมพ์เป็น null รวมเลขคิว | High | SBH-4550 (การ์ด A) | บัตรคิวพบแพทย์พิมพ์เป็น null (Prod 1 ธ.ค. 69).png |
| 3 | REG-003<br>REG-006 | เปิด Visit จากช่อง หรือรับบริการ (เพิ่ม) | Fail | เปิด Visit ขอเอกสาร / ยากลาง / ห้องหัตถการรวมไม่ได้ (ErrQueueTypeServiceCodeNotFound) จึงทดสอบรับยา Refill และฉีดยา-ทำแผลต่อไม่ได้ | High | SBH-4551 (การ์ด B) | เปิด Visit ขอเอกสารไม่ได้ (Prod 1 ธ.ค. 69).png · เปิด Visit ยากลางและห้องหัตถการรวมไม่ได้ (Prod 1 ธ.ค. 69).png |
| 4 | REG-004 | แสดงนัดหมายวันอื่นตอนเปิด Visit (เพิ่ม) | Pass with Condition | ตอนเปิด Visit ระบบไม่แสดงว่ามีนัดวันอื่น | Medium | SBH-4552 (การ์ด C) | ไม่มีรูปในชีต (มีในการ์ด) |
| 5 | REG-006 | ชื่อบริการและใบนำทางของ Visit เจาะเลือด / รังสี (เพิ่ม) | Fail | เปิด Visit เจาะเลือด / รังสีได้ แต่ไม่แสดงชื่อบริการ และใบนำทางหน่วยบริการ / สถานที่เป็น "-" | Medium | SBH-4553 (การ์ด D) | เปิด Visit เจาะเลือดและรังสีแล้วไม่แสดงชื่อบริการ (Prod 1 ธ.ค. 69).png |
| 6 | REG-007 | รับ Refer เข้าเป็น Visit OPD (เพิ่ม) | Fail | 1) ใบ Refer ผู้ป่วยนอกมีแค่ปุ่ม "รับผู้ป่วยเข้า ER" จึงรับเข้า OPD และผูก HN ไม่ได้<br>2) ติ๊ก Refer-in แล้วข้อมูล Refer ไม่ขึ้นให้แม้เลขบัตรตรงกับใบส่งตัว ต้องกรอกเอง / ค้น รพ. ด้วยรหัส 22810 ไม่เจอ (ยังไม่ได้ลองค้นด้วยชื่อ) | Medium | SBH-4415 (มีอยู่แล้ว) | ใบ Refer ผู้ป่วยนอกมีแค่ปุ่มรับผู้ป่วยเข้า ER (Prod 1 ธ.ค. 69).png |
| 7 | REG-008 | ยกเลิกคำขอ Walk-in (เพิ่ม) | Pass with Condition | คำขอ Walk-in ยกเลิกที่หน้าแก้ไข Visit ไม่ได้ ต้องยกเลิกที่เมนูประวัติการรับบริการ | Low | SBH-4554 (การ์ด E) | คำขอ Walk-in ยกเลิกที่หน้าแก้ไข Visit ไม่ได้ (Prod 1 ธ.ค. 69).png |
| 8 | APT-001<br>APT-003<br>APT-005 | ข้อมูลในใบนัด (เพิ่ม) | Fail | 1) ใบนัดไม่มีสถานที่ให้บริการ และช่องอายุว่าง (APT-001 / 003 / 005)<br>2) ที่อยู่ รพ. ในใบนัดใช้ แขวง / เขต แทนตำบล / อำเภอ (APT-001) | Medium | SBH-4555 (การ์ด F) | ใบนัดไม่มีสถานที่ให้บริการและช่องอายุว่าง (Prod 1 ธ.ค. 69).png |
| 9 | APT-002 | นัดหมายแล็บในประวัติการนัดหมาย (เพิ่ม) | Fail | HN 6903705 โหลดนัดหมายแล็บในหน้าประวัติไม่ได้ (403) | Medium | SBH-4556 (การ์ด G) | โหลดนัดหมายแล็บในประวัติการนัดหมายไม่ได้ (Prod 1 ธ.ค. 69).png |
| 10 | APT-005 | สถานะคนไข้ไม่มาตามนัด (เพิ่ม) | Fail | 1) นัด 5 พ.ย. 69 ที่ไม่ได้มา ในประวัติยังเป็น "มีนัด"<br>2) แท็บนัดหมาย / ลงทะเบียนไม่มีช่องสถานะ จึงไม่เห็น "ไม่มาตามนัด / ยังไม่เช็คอิน" | Medium | SBH-4557 (การ์ด H) | นัดที่ไม่ได้มาไม่แสดงสถานะไม่มาตามนัด (Prod 1 ธ.ค. 69).png |
| 11 | NUR-002 | บันทึกแบบคัดกรองจากคำขอ Walk-in (เพิ่ม) | Fail | 1) บันทึกแบบคัดกรองไม่ได้ (503 STATE_UNAVAILABLE) 3 ครั้ง / ผู้ป่วย 2 ราย สถานะคัดกรองจึงไม่เปลี่ยน<br>2) กรอกคนเดียวแต่ขึ้น "ร่างถูกแก้ไขจากที่อื่น" ต้องกดลองเก็บร่างอีกครั้งก่อน จึงจะส่งบันทึกได้<br>3) ฟอร์มคัดกรองใน EMR เป็นฟอร์มเดิม คนละฟอร์มกับคำขอ Walk-in (ยังสรุปไม่ได้ว่าข้อมูลจะตามไปไหม เพราะบันทึกไม่ได้) | High | SBH-4558 (การ์ด I) | บันทึกแบบคัดกรองจากคำขอ Walk-in ไม่ได้ (Prod 1 ธ.ค. 69).png · แบบคัดกรองคำขอ Walk-in กับฟอร์มคัดกรองใน EMR เป็นคนละฟอร์ม (Prod 1 ธ.ค. 69).png |
| 12 | NUR-002 | ส่วน Female screening ในแบบคัดกรอง (เพิ่ม) | Fail | ผู้ป่วยชายมีส่วน Female screening | Low | SBH-4559 (การ์ด J) | ผู้ป่วยชายมี Female screening และหัวคอลัมน์ขึ้น referInLabel (Prod 1 ธ.ค. 69).png |
| 13 | NUR-002 | หัวคอลัมน์ในแท็บคำขอ Walk-in (เพิ่ม) | Fail | หัวคอลัมน์ Refer-in ในแท็บคำขอ Walk-in ขึ้น referInLabel | High | SBH-2866 (มีอยู่แล้ว) | ผู้ป่วยชายมี Female screening และหัวคอลัมน์ขึ้น referInLabel (Prod 1 ธ.ค. 69).png |
| 14 | NUR-003 | ลงตารางเมื่อแพทย์ไม่มีตารางตรวจ (เพิ่ม) | Pass with Condition | แพทย์ไม่มีตารางตรวจ ลงตารางไม่ได้ และไม่มีปุ่มไปทำนัดหมาย (ข้อเสนอปรับปรุง) | Low | SBH-4560 (การ์ด K) | แพทย์ไม่มีตารางตรวจแล้วไม่มีปุ่มทำนัดหมาย (Prod 1 ธ.ค. 69).png |
| 15 | NUR-005 | ยกเลิก Order Lab (เพิ่ม) | Pass with Condition | ยกเลิก Order Lab แล้วงานที่ห้อง Lab ยังรอเช็คอิน (พบ 1 ราย) ส่วน X-ray ถูกยกเลิกตาม | High | SBH-4561 (การ์ด L) | ยกเลิก Order Lab แล้วงานที่ห้อง Lab ยังรอเช็คอิน (Prod 1 ธ.ค. 69).png |
| 16 | NUR-005 | สถานะ Lab / รังสีในรายการผู้ป่วยนอก (เพิ่ม) | Pass with Condition | 1) Lab ยังไม่ตรวจ แต่รายการผู้ป่วยนอกแสดงเวลารายงานผล ซึ่งเป็นเวลาเปลี่ยนสถานะล่าสุด<br>2) สถานะไม่ตรงกับห้อง: Lab รับแล้ว แสดงเป็นเก็บ specimen แล้ว / รังสีรอถ่ายภาพ แสดงเป็นกำลังตรวจ | Medium | SBH-4562 (การ์ด M) | Lab ยังไม่ตรวจแต่แสดงเวลารายงานผล (Prod 1 ธ.ค. 69).png · สถานะ Lab และรังสีในรายการผู้ป่วยนอกไม่ตรงกับห้อง (Prod 1 ธ.ค. 69).png |
| 17 | NUR-006 | ค้นชื่อยาใน Reconcile Med (เพิ่ม) | Pass with Condition | ชื่อยาที่ค้นเจอถูกตัดเหลือ PARA… ทุกรายการ จึงแยกไม่ออก | Medium | SBH-4563 (การ์ด N) | Reconcile Med ชื่อยาที่ค้นเจอถูกตัด (Prod 1 ธ.ค. 69).png |

## การ์ดใหม่ (14 ใบ)

---

## การ์ด A (SBH-4550): [Bug][REG-002][Queue] - บัตรคิวพบแพทย์พิมพ์เป็น "null" รวมเลขคิว

Priority: High · Related: SBH-2844

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) REG-002, REG-004

### **2. Description**

1. พิมพ์บัตรคิวพบแพทย์แล้วเลขคิวและข้อมูลอื่นเป็น "null"

* **Expected Result:** บัตรคิวแสดงเลขคิวและข้อมูลครบทุกช่อง ไม่มีคำว่า "null"
* **Actual Result:** เช็คอิน → ได้คิว MED241 → พิมพ์บัตรคิว → เลขคิว หัวบัตร และข้อมูลอื่นเป็น "null" (19 จุด)

![A-queue-card-null](../../.cache/opd-cards/out/A-queue-card-null.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* พบ 3 ราย: HN 6905193, 6905194 และ 6905198 (V6912015594)
* API พิมพ์บัตรคิว: `queues/print-slips`
* อาการเดียวกับ SBH-2844 ข้อ 8–9 (บัตรคิวห้อง Lab / X-ray บน Dev-X) แต่ครั้งนี้เป็นบัตรคิวพบแพทย์บน SBH Prod

---

## การ์ด B (SBH-4551): [Bug][REG-003][Registration] - เปิด Visit ขอเอกสาร / ยากลาง / ห้องหัตถการรวม จากช่อง "หรือรับบริการ" ไม่ได้

Priority: High · Related: SBH-2796

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) REG-003, REG-006

### **2. Description**

1. เปิด Visit จากช่อง "หรือรับบริการ" ไม่ได้ 3 บริการ

* **Expected Result:** สร้าง Visit ได้และได้เลข VN
* **Actual Result:** + Visit ใหม่ → "หรือรับบริการ" → เลือกขอเอกสาร / ยากลาง / ห้องหัตถการรวม → สร้าง → ขึ้น "ไม่พบข้อมูล ประเภทคิว Service รหัส …" และไม่เกิด Visit

![B-service-visit-error](../../.cache/opd-cards/out/B-service-visit-error.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* `CreateVisit` ตอบ error `ErrQueueTypeServiceCodeNotFound` และข้อความแจ้งเตือนไม่แสดงรหัส
* บริการเจาะเลือดและรังสีสร้าง Visit ได้ อาจเกี่ยวกับการตั้งค่าประเภทคิวของ 3 บริการนี้ (ยังไม่ยืนยัน)
* HN 6905197 (ขอเอกสาร) · HN 6905201 (ยากลาง / ห้องหัตถการรวม)

---

## การ์ด C (SBH-4552): [Bug][REG-004][Registration] - เปิด Visit ใหม่แล้วไม่แสดงว่าผู้ป่วยมีนัดวันอื่น

Priority: Medium · Related: ไม่มี

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) REG-004

### **2. Description**

1. ผู้ป่วยมาไม่ตรงนัด แต่แผงเปิด Visit ไม่แสดงนัดวันอื่น

* **Expected Result:** แผงเปิด Visit แสดงว่าผู้ป่วยมีนัดหมายวันอื่น (ขั้นตอนที่ 2 ของ REG-004)
* **Actual Result:** ผู้ป่วยมีนัด 15/12/2569 07:00 → + Visit ใหม่วันที่ 01/12/2569 → แผงขึ้น "ไม่มีข้อมูล" ต้องไปดูที่เมนูประวัติการนัดหมาย

![C-no-other-day-appointment](../../.cache/opd-cards/out/C-no-other-day-appointment.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* HN 6905198

---

## การ์ด D (SBH-4553): [Bug][REG-006][Registration] - เปิด Visit เจาะเลือด / รังสีแล้วไม่แสดงชื่อบริการ และใบนำทางไม่แสดงหน่วยบริการ / สถานที่

Priority: Medium · Related: SBH-2796, SBH-2360

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) REG-006

### **2. Description**

1. สร้าง Visit แล้วชื่อบริการหาย และใบนำทางไม่บอกปลายทาง

* **Expected Result:** แถว Visit แสดงชื่อบริการ และใบนำทางแสดงหน่วยบริการ / สถานที่ปลายทาง
* **Actual Result:** "หรือรับบริการ" → เจาะเลือด หรือ รังสี → สร้าง →
  * แถว Visit: ชื่อบริการเปลี่ยนเป็น "-"
  * ใบนำทาง: หน่วยบริการและสถานที่เป็น "-"

![D-service-name-missing](../../.cache/opd-cards/out/D-service-name-missing.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* HN 6905201: V6912015602 (เจาะเลือด) · V6912015603 (รังสี)
* SBH-2796 เป็นอาการคล้ายกันของบริการห้องยาบน Dev-X

---

## การ์ด E (SBH-4554): [Bug][REG-008][Registration] - ยกเลิกคำขอ Walk-in จากหน้าแก้ไข Visit ไม่ได้

Priority: Low · Related: ไม่มี

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) REG-008

### **2. Description**

1. ปุ่มถังขยะของคำขอ Walk-in ในหน้าแก้ไข Visit กดไม่ได้

* **Expected Result:** ยกเลิก Visit ที่หน้าแก้ไข Visit พร้อมระบุเหตุผลได้ (ขั้นตอนที่ 1–2 ของ REG-008)
* **Actual Result:** สร้าง Visit แบบ Walk-in → เปิดหน้าแก้ไข Visit → ถังขยะกดไม่ได้ ต้องไปยกเลิกที่เมนูประวัติการรับบริการ

![E-walkin-cancel-disabled](../../.cache/opd-cards/out/E-walkin-cancel-disabled.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* ช่องสถานะในรายการผู้ป่วยนอกขึ้น "Current encounter status is read-only"
* HN 6905199 · V6912015597

---

## การ์ด F (SBH-4555): [Bug][APT-001][Appointment] - ใบนัดไม่มีสถานที่ให้บริการ ช่องอายุว่าง และที่อยู่ รพ. ใช้ แขวง / เขต

Priority: Medium · Related: SBH-694, SBH-3974

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) APT-001, APT-003, APT-005

### **2. Description**

1. ใบนัดไม่มีสถานที่ให้บริการ

* **Expected Result:** ใบนัดแสดงสถานที่ให้บริการของคลินิก
* **Actual Result:** สร้างนัด → พิมพ์ใบนัด → ไม่มีหัวข้อสถานที่ให้บริการ

![F-appointment-slip](../../.cache/opd-cards/out/F-appointment-slip.png)

2. ช่องอายุในใบนัดว่าง

* **Expected Result:** แสดงอายุผู้ป่วย
* **Actual Result:** มีหัวข้ออายุ แต่ไม่มีข้อมูล (ภาพเดียวกับข้อ 1)

3. ที่อยู่ รพ. ใช้ แขวง / เขต

* **Expected Result:** ใช้ ตำบล / อำเภอ
* **Actual Result:** แสดง "แขวงปากเพรียว เขตเมืองสระบุรี" (ภาพเดียวกับข้อ 1)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* ใบนัดใหม่หลังเลื่อนนัด (APT-003) และนัดใหม่ของคนไข้ที่ไม่มาตามนัด (APT-005) ไม่มีสถานที่ให้บริการและช่องอายุว่างเช่นกัน
* สถานที่ให้บริการเป็น Requirement ของ SBH-694
* HN 6905204 (APT-001) · HN 6905205 (APT-003) · HN 6904456 (APT-005)

---

## การ์ด G (SBH-4556): [Bug][APT-002][Appointment] - โหลดนัดหมายแล็บในหน้าประวัติการนัดหมายไม่ได้ (403)

Priority: Medium · Related: ไม่มี

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) APT-002

### **2. Description**

1. ส่วนนัดหมายแล็บของผู้ป่วยบางรายโหลดไม่ได้

* **Expected Result:** แสดงรายการนัดหมายแล็บของผู้ป่วย
* **Actual Result:** เปิดเมนูประวัติการนัดหมาย → ส่วนนัดหมายแล็บขึ้น "ไม่สามารถโหลดนัดหมายบริการได้"

![G-lab-appointment-403](../../.cache/opd-cards/out/G-lab-appointment-403.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* `patient-appointment-orders` ตอบ 403: appointment does not belong to patient
* พบที่ HN 6903705 (1 ราย)

---

## การ์ด H (SBH-4557): [Bug][APT-005][Appointment] - นัดที่คนไข้ไม่ได้มายังเป็น "มีนัด" และรายการผู้ป่วยนอกไม่มีช่องสถานะ

Priority: Medium · Related: ไม่มี

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) APT-005

### **2. Description**

1. ดูไม่ได้ว่าคนไข้ไม่มาตามนัด

* **Expected Result:** แสดงสถานะ "ไม่มาตามนัด" หรือ "ยังไม่เช็คอิน" ในรายการผู้ป่วยนอก และประวัตินัดเดิมเป็น "ไม่มาตามนัด"
* **Actual Result:** เลือกวันนัดที่ผ่านมาแล้ว (05/11/2569) →
  * แท็บนัดหมาย / ลงทะเบียน: ไม่มีช่องสถานะ
  * ประวัติการนัดหมาย: นัดเดิมยังเป็น "มีนัด"

![H-no-show-status](../../.cache/opd-cards/out/H-no-show-status.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* HN 6904456 · นัด 05/11/2569 07:00–08:00

---

## การ์ด I (SBH-4558): [Bug][NUR-002][Pre-assessment] - บันทึกแบบคัดกรองจากคำขอ Walk-in ไม่ได้ (503) และขึ้น "ร่างถูกแก้ไขจากที่อื่น"

Priority: High · Related: SBH-2699, SBH-4234

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) NUR-002

### **2. Description**

1. บันทึกแบบคัดกรองไม่ได้

* **Expected Result:** บันทึกได้ และสถานะเปลี่ยนเป็นคัดกรองแล้ว
* **Actual Result:** แท็บคำขอ Walk-in → คัดกรอง → กรอกข้อมูล → บันทึก → ขึ้น "ยังไม่ทราบผลการบันทึก" และสถานะไม่เปลี่ยน (เป็นแม้กรอกแค่ช่องบังคับ)

![I1-screening-503](../../.cache/opd-cards/out/I1-screening-503.png)

2. กรอกคนเดียวแต่ขึ้น "ร่างถูกแก้ไขจากที่อื่น"

* **Expected Result:** ไม่ขึ้นข้อความนี้เมื่อมีผู้กรอกคนเดียว
* **Actual Result:** กรอกข้อมูล → ขึ้น "ร่างถูกแก้ไขจากที่อื่น" → ต้องกดลองเก็บร่างอีกครั้งก่อน จึงส่งบันทึกได้ (ภาพซ้ายของข้อ 1)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* `POST …/saves` ตอบ 503 `STATE_UNAVAILABLE` 3 ครั้ง ในผู้ป่วย 2 ราย: HN 6905208 (V6912015609) และ HN 6905209 (V6912015610)
* SBH-4234 เป็น error เดียวกันในฟอร์ม ER Physician Note (Done แล้ว)
* ข้อสังเกต: เมนูคัดกรองใน EMR เปิดฟอร์มเดิม ไม่ใช่ General OPD pre-assessment แบบคำขอ Walk-in แต่ยังสรุปไม่ได้ว่าข้อมูลจะตามไปไหม เพราะบันทึกไม่สำเร็จ (SBH-2699 AC 6)

![I2-two-forms](../../.cache/opd-cards/out/I2-two-forms.png)

---

## การ์ด J (SBH-4559): [Bug][NUR-002][Pre-assessment] - ผู้ป่วยชายมีส่วน Female screening ในแบบคัดกรอง

Priority: Low · Related: SBH-2417

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) NUR-002

### **2. Description**

1. แบบคัดกรองของผู้ป่วยชายมีส่วน Female screening

* **Expected Result:** ไม่แสดงส่วน Female screening เมื่อผู้ป่วยเป็นเพศชาย
* **Actual Result:** แท็บคำขอ Walk-in → คัดกรองผู้ป่วยชาย → มีคำถามการตั้งครรภ์ การให้นมบุตร และประจำเดือน

![J-female-screening-male](../../.cache/opd-cards/out/J-female-screening-male.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* HN 6905209 · E6912016439 · ฟอร์ม General OPD pre-assessment
* SBH-2417 ไม่ได้ระบุเงื่อนไขการแสดงตามเพศ

---

## การ์ด K (SBH-4560): [NUR-003][ลงตารางแพทย์] - แพทย์ไม่มีตารางตรวจ ควรไปทำนัดหมายต่อได้จากหน้าต่างลงตาราง

Priority: Low · Related: ไม่มี

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) NUR-003

### **2. Description**

1. แพทย์ไม่มีตารางตรวจ ลงตารางไม่ได้ และไม่มีปุ่มไปทำนัดหมาย

* **Expected Result:** ไปทำนัดหมายต่อจากหน้าต่างลงตารางได้ (ข้อเสนอจากขั้นตอนที่ 4 ของ NUR-003 ที่ให้ทำนัดหมายแทนเมื่อไม่มี Slot)
* **Actual Result:** คำขอ Walk-in → ลงตาราง → เลือกแพทย์ที่ไม่มีตาราง → ขึ้น "ไม่พบตารางตรวจ" ปุ่มบันทึกกดไม่ได้ และมีแค่ลิงก์เปิดหน้าตารางตรวจพิเศษแพทย์

![K-no-schedule](../../.cache/opd-cards/out/K-no-schedule.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* HN 6905210 · V6912015611 · แพทย์ load-test (ไม่มีตารางตรวจวันที่ 01/12/2569)

---

## การ์ด L (SBH-4561): [Bug][NUR-005][CPOE][Lab] - ยกเลิก Order Lab แล้วงานที่ห้อง Lab ยังรอเช็คอิน

Priority: High · Related: SBH-3975

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) NUR-005

### **2. Description**

1. ยกเลิก Order Lab ใน CPOE แล้วงานที่ห้อง Lab ไม่ถูกยกเลิกตาม

* **Expected Result:** งานที่ห้อง Lab ถูกยกเลิกตาม Order
* **Actual Result:** สั่ง Glucose + X-ray →
  * ยกเลิก Glucose: งานที่ห้อง Lab ยังอยู่แท็บรอเช็คอิน
  * ยกเลิก X-ray: งานที่ห้องรังสีถูกยกเลิกตาม

![L-lab-task-remains](../../.cache/opd-cards/out/L-lab-task-remains.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* `CancelLabRequestById` ตอบรับแล้ว แต่งานยังเป็น "รอเช็คอิน" (LIS: NOT_REQUIRED)
* พบ 1 ราย: HN 6905203 · E6912016436
* ต่างจาก SBH-3975 ซึ่งเป็นการยกเลิกนัดหมาย

---

## การ์ด M (SBH-4562): [Bug][NUR-005][OPD Patient List] - แสดงเวลารายงานผลทั้งที่ Lab ยังไม่ตรวจ และสถานะ Lab / รังสีไม่ตรงกับห้อง

Priority: Medium · Related: ไม่มี

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) NUR-005

### **2. Description**

1. แสดงเวลารายงานผลทั้งที่ Lab ยังไม่ตรวจ

* **Expected Result:** แสดงเวลารายงานผลเมื่อมีผลแล้วเท่านั้น
* **Actual Result:** สั่ง Lab → ชี้ไอคอน Lab ในรายการผู้ป่วยนอก → สถานะ "ยังไม่ตรวจ" แต่แสดง "รายงานผล: 01/12/2569 17:52" ซึ่งเป็นเวลาที่ส่งคำสั่ง

![M1-lab-report-time](../../.cache/opd-cards/out/M1-lab-report-time.png)

2. สถานะในรายการผู้ป่วยนอกไม่ตรงกับห้อง

* **Expected Result:** สถานะตรงกับห้อง Lab / รังสี
* **Actual Result:** เทียบสถานะห้อง → รายการผู้ป่วยนอก
  * Lab: "รับแล้ว" → "เก็บ specimen แล้ว"
  * รังสี: "รอถ่ายภาพ" → "กำลังตรวจ"

![M2-status-mismatch](../../.cache/opd-cards/out/M2-status-mismatch.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* ข้อ 1: HN 6905203 · ข้อ 2: HN 6905214 (V6912015616)

---

## การ์ด N (SBH-4563): [Bug][NUR-006][Reconcile Med] - ชื่อยาที่ค้นเจอถูกตัดเหลือ "PARA…" จึงแยกรายการยาไม่ออก

Priority: Medium · Related: ไม่มี

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1 (Super_User)
* **Test Case:** Station-OPD BizSim(New) NUR-006

### **2. Description**

1. รายการยาที่ค้นเจอแสดงชื่อไม่ครบ

* **Expected Result:** แสดงชื่อยาครบพอให้แยกแต่ละรายการได้
* **Actual Result:** Reconcile Med → ค้น "paracetamol 500" → เจอ 4 รายการ แต่ทุกรายการแสดงแค่ "PARA…"

![N-reconcile-truncated](../../.cache/opd-cards/out/N-reconcile-truncated.png)

### **3. Technical Details**

* ทดสอบวันที่ 01/12/2569
* รายการกว้างเท่าช่องค้นหา ชื่อจึงถูกตัด
* HN 6905213 · V6912015615
