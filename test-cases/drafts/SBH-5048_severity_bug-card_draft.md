# การ์ดบั๊ก — สร้างแล้ว SBH-5453 (23 ธ.ค. 2569 · การ์ดใหม่แยก ไม่มีการ์ดแม่ / Related · ห้ามสร้างซ้ำ)

ที่มา: ข้อสังเกตจาก Retest SBH-5048 บน SBH Dev (23 ธ.ค. 2026) · ค้น Linear แล้วยังไม่พบการ์ดอาการเดียวกัน

## ค่าที่เสนอ (ตามแบบ SBH-5048)

- แบบ: การ์ดใหม่แยก (ผู้ใช้สั่ง — ไม่เกี่ยวกับบั๊กเดิม / การ์ดแม่)
- Project: `UAT#3 Cashier, Pharmacy, Queue` · Priority: High
- Label: 🐞 BUG · VERSION 2.10.0 · For OPD Biz Sim - SBH
- Assignee: Suchat · สถานะ: Waiting for Fixing Bugs

## ชื่อการ์ด

[Bug][Pharmacy][ทะเบียนยา] - กดบันทึกแล้ว Severity ของกฎ CDSS ถูกเปลี่ยนเป็น FATAL ทั้งที่ไม่ได้แก้

## เนื้อหา

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** User1

### **2. Description**

1. เปิดหน้าแก้ไขทะเบียนยา แท็บ CDSS ของยาที่มีกฎ Severity = CONTRAINDICATED หรือ MAJOR แล้วฟอร์มแสดงเป็น FATAL · กดบันทึกโดยไม่แตะกฎ ค่าที่เก็บถูกเปลี่ยนเป็น FATAL

* **Expected Result:** ฟอร์มแสดง Severity ตามค่าที่เก็บอยู่ และบันทึกแล้วค่าที่ไม่ได้แก้ต้องคงเดิม
* **Actual Result:** MED0000760 HYDROCORTISONE SUCCINATE 100 MG · Disease contraindication 3 ข้อ CONTRAINDICATED → FATAL · Pregnancy safety 2 ข้อ MAJOR → FATAL (ค่า INFO ไม่เปลี่ยน)

![SBH-5048-13-cdss-severity.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/9697b333-d1b4-48ca-b54d-0f879777e168/9ca49b9c-a4e5-41ae-ac83-0e27315adea8)

### Technical Details

* ขั้นตอน: ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้น MED0000760 > แก้ไข > เปลี่ยนเฉพาะ การใช้ยา › สวิตช์ยาผสม > บันทึก (`PUT /cortex-api/medications/46665` 200)
* คำสั่ง PUT ที่หน้าเว็บส่งมี `pregnancySafetyRules[].severity` และ `diseaseContraindicationRules[].severity` เป็น `FATAL` แล้ว (ไม่ได้เปลี่ยนที่ฝั่งเซิร์ฟเวอร์)
* เปิดแท็บ CDSS โดยไม่กดบันทึก ช่อง Severity ก็แสดง FATAL ขณะที่ `GET /cortex-api/medications/46665` ยังเป็น CONTRAINDICATED / MAJOR
* เว็บ SBH Dev `index-B1cZMOmr.js` (23/12/2569)
* ค่า Severity ของ MED0000760 คืนค่าผ่าน API แล้ว
* ยังไม่ได้ตรวจ: กฎกลุ่มอื่น (Lactation = MODERATE ในยาตัวนี้ ค่าไม่เปลี่ยน) · ยาอื่นที่เคยบันทึกผ่านหน้านี้
