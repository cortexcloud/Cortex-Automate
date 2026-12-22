> สร้างแล้ว 11 ธ.ค. 2569 = SBH-4849 (ห้ามสร้างซ้ำ) · 13:45 ผู้ใช้สั่งเปลี่ยนเป็นเรื่อง "ยา B ยังอยู่ในใบยา" และลบข้อป้ายดิบออก (รายการไม่ควรขึ้นจึงไม่ต้องแปล) — เนื้อหาด้านล่างเป็นร่างเดิม

# ร่างการ์ดบั๊ก — จาก SBH-2372 (SBH Dev 11 ธ.ค. 2569)

- Template: Bug Template (ทีม SBH)
- ชื่อ: `[Bug][Pharmacy][ใบยา] - แถวยาจำนวน 0 (บันทึกเท่านั้น) แสดงป้าย opdMedicationOrderRecordOnlyLabel แทนข้อความที่แปลแล้ว`
- แบบ 2: Sub-Issue ใต้ SBH-2372 · Project `UAT#3 Cashier, Pharmacy, Queue` · Priority High
- Label: 🐞 BUG · VERSION 2.9.0 · Assignee: Suchat · สถานะ: Waiting for Fixing Bugs
- ภาพ: ใช้ภาพ TC-005 ที่อัปโหลดไว้แล้ว (evidence-07 — แถวยา B มีป้ายดิบ)

---

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** User1

### **2. Description**

1. หน้าใบยาของห้องยา แถวยาที่สั่งจำนวน 0 (บันทึกเท่านั้น) แสดงป้ายเป็นข้อความที่ยังไม่ได้แปล

* **Expected Result:** ป้ายแสดงคำว่า "บันทึกเท่านั้น" เหมือนหน้าคำสั่งการรักษาของแพทย์
* **Actual Result:** ป้ายแสดงเป็น "opdMedicationOrderRecordOnlyLabel"

![ใบยา แถวยา B ป้าย opdMedicationOrderRecordOnlyLabel](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/fed205ed-bb87-4d23-82c5-c90044b75551/27b3b5bd-7d18-4a88-af8c-5ffb39addaeb)

### **3. Technical Details**

* ผู้ป่วย HN 6950074 · ใบยา 691211-01007 (ใบยารอจัด) · ยา B = [MED0000524] ATORVASTATIN 20 MG TABLET 0 tablet
* หน้าคำสั่งการรักษา › Medication (EMR) ของ Visit เดียวกันแสดง "บันทึกเท่านั้น" ถูกต้อง — เกิดเฉพาะหน้าใบยาของห้องยา
* key `opdMedicationOrderRecordOnlyLabel` น่าจะยังไม่มีในไฟล์แปลภาษาของหน้าใบยา
* เจอระหว่างทดสอบ `TC-SBH-2372-005` (SBH-4827)
