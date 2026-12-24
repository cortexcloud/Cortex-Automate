# ร่างการ์ดบั๊ก — Sub-Issue ของ SBH-1541 (สร้างแล้ว SBH-5564 · 23 ธ.ค. 2026 — ห้ามสร้างซ้ำ)

- **ชื่อ:** `[Bug][CPOE][ค่าเริ่มต้นจำนวนจ่ายยา OPD] - หน้า Compact ไม่ใช้ค่าเริ่มต้น หน่วยไม่เติมให้ และค่า 0 / ติดลบถูกเปลี่ยนเป็น 1 โดยไม่เตือน`
- **Parent:** SBH-1541 · **Project:** UAT#2 OPD EMR CPOE · **Team:** SBH Project
- **Priority:** High · **State:** Waiting for Fixing Bugs
- **Labels:** 🐞 BUG · VERSION 2.10.0 · For OPD Biz Sim - SBH
- **Assignee:** Suchat Chancherngsilapakul (ตามการ์ดบั๊กใบก่อน ๆ — เปลี่ยนได้)

---

### **1. Environment & Context**

* **URL/Environment:** SBH Dev
* **User Account:** User1
* **เงื่อนไขการพบ:** feature flag `medication.order.default-dispense` บน SBH Dev ยังปิด จึงพบโดย**จำลอง flag เปิดในเบราว์เซอร์** (ข้อ 1 จำลองค่าเริ่มต้นของยาเป็น 10 ด้วย) — ต้องยืนยันอีกครั้งเมื่อ flag เปิดจริง

### **2. Description**

1. หน้าสั่งยาแบบ Compact (ค่าตั้งต้นของ SBH Dev) ไม่ใช้จำนวนจ่ายเริ่มต้นของยา

* **Expected Result:** เลือกยาที่ตั้งค่าเริ่มต้นไว้ 10 ช่องจำนวนแสดง 10 (AC2)
* **Actual Result:** ช่องจำนวนว่าง ขึ้น "ข้อมูลที่ต้องระบุ: จำนวนจ่าย" (หน้ารูปแบบเดิมแสดง 10)

![TC-027](../../clips/SBH-1541-ev/upload/files/TC-027.png)

2. ทะเบียนยา กรอกจำนวนจ่ายเริ่มต้นแล้วช่องหน่วยไม่เติมหน่วยให้

* **Expected Result:** หน่วยเริ่มต้นเป็นหน่วยฐานของยา และแก้ไขได้ (Business Solution)
* **Actual Result:** ช่องหน่วยว่าง "เลือกหน่วยจ่ายของยา" ต้องเลือกเอง

![TC-002](../../clips/SBH-1541-ev/upload/files/TC-002.png)

3. ทะเบียนยา กรอก 0 หรือค่าติดลบ ระบบเปลี่ยนเป็น 1 เองโดยไม่แจ้ง

* **Expected Result:** แจ้งเตือนที่ช่องจำนวนและบันทึกไม่ได้ (เหมือนตอนกรอก 1.5 ที่ขึ้น "กรอกจำนวนเต็มตั้งแต่ 1 ถึง 2147483647")
* **Actual Result:** ออกจากช่องแล้วค่าเป็น 1 ไม่มีข้อความ ถ้ากดบันทึกจะเก็บเป็น 1

![TC-014](../../clips/SBH-1541-ev/upload/files/TC-014.png)
![TC-015](../../clips/SBH-1541-ev/upload/files/TC-015.png)

### Technical Details

* เว็บ SBH Dev `index-B1cZMOmr.js` (23/12/2569)
* ค่าเริ่มต้น (`defaultOrderDispense`) ถูกอ่านใช้ในไฟล์ `SearchOrder` · `PhysicianOrderStock` · `OpdOrderRequiredFormsSummary` เท่านั้น ไฟล์ของหน้า Compact ไม่ได้อ่านค่านี้
* ตอน flag ปิด `PUT /cortex-api/medications/<id>` ที่มี `defaultOrderDispense` ตอบ 403 `FeatureFlagDisabled`
* ยาที่ใช้: CHLORPHENIRAMINE 4 MG (MED0001159) · CETIRIZINE 10 MG (MED0001162)

---

## ไม่ใส่ในการ์ดบั๊ก (รอ BA ตอบ — อยู่ใน Comment)

- ยาที่ไม่ได้ตั้งค่า: รูปแบบเดิมคำนวณจำนวนจากวิธีใช้ให้ทันที (TC-010 ได้ 7) ต่างจาก AC4 "เว้นช่องว่าง" แต่เป็นพฤติกรรมเดิมตาม BR 5
