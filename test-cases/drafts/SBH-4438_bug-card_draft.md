# ร่างการ์ดบั๊ก SBH-4438 (TC-010 / TC-011) — 16 ธ.ค. 2026

- แบบ: 2 (Sub-Issue ใต้ SBH-4438) · ทีม SBH Project · โปรเจกต์ UAT#3 Cashier, Pharmacy, Queue (ตามการ์ดแม่)
- Template: Bug Template · Priority High · Label: 🐞 BUG · VERSION 2.10.0 · For OPD Biz Sim - SBH
- สถานะ: Waiting for Fixing Bugs · Assignee: Suchat · Related: SBH-4722
- การ์ดแม่ไม่แตะ

**ชื่อ:** `[Bug][Pharmacy][Med compare v2] - คลิกยาแล้วแสดงใบยาทุกใบ ไม่กรองเฉพาะใบที่มียา substance เดียวกัน`

---

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** User1

### **2. Description**

1. คลิกยาในหน้าสร้างใบยา (เปิดปุ่มสลับ Med compare v2) แล้ว Panel ประวัติใบยาแสดงใบยาที่ไม่มียา substance เดียวกันด้วย (TC-SBH-4438-010 · AC 3)

* **Expected Result:** แสดงเฉพาะใบยาที่มียา substance เดียวกับยาที่คลิก ใบยาที่ไม่มีต้องไม่แสดง
* **Actual Result:** คลิก PARACETAMOL 500 MG (ผู้ป่วย HN 6904553 · ใบยาจ่ายแล้ว 12 ใบ) → ใบ 691215-01006 (ASPIRIN + CLOPIDOGREL) และ 691215-01003 (ASPIRIN) ยังแสดงในลิสต์ แค่ไม่มีแถวสีเหลือง

<ภาพ TC-010: SBH-4438-010-1-rx-without-A.png> · <คลิป SBH-4438-TC-010.webm>

2. ผู้ป่วยมีใบยาที่จ่ายแล้วแต่ไม่มียา substance เดียวกัน ไม่แสดงสถานะ "ไม่มีข้อมูล" (TC-SBH-4438-011 · AC 7)

* **Expected Result:** Panel ประวัติใบยาแสดง "ไม่มีข้อมูล" และไม่แสดงรายการใบยา
* **Actual Result:** ผู้ป่วย HN 6950085 มีแค่ใบยา ASPIRIN (691215-01017) → คลิก PARACETAMOL ขึ้นข้อความ "ไม่มีใบสั่งยาในรายการนี้ที่มี PARACETAMOL 500 MG TABLET หรือยาที่มีสารออกฤทธิ์ร่วมกัน" และยังแสดงใบยา ASPIRIN (ผู้ป่วยที่ไม่มีใบยาที่จ่ายแล้วเลย แสดง "ไม่มีข้อมูล" ถูกต้อง)

<ภาพ TC-011 แบบ b: SBH-4438-011-2-other-drug-rx.png> · <คลิป SBH-4438-TC-011b.webm>

### **3. Technical Details**

* ทั้ง 2 ข้อมาจากต้นเหตุเดียวกัน: Panel ดึงใบยาที่จ่ายแล้วทั้งหมดของผู้ป่วย แล้วไฮไลต์แถวที่ตรง (class `matched-row`) แทนการกรองใบยา
* พฤติกรรมนี้ตรงกับที่เขียนไว้ใน SBH-4722 (แสดงทุกใบ ไฮไลต์อย่างเดียว · ไม่พบยาตรงขึ้นข้อความพร้อมรายการทั้งหมด) แต่ไม่ตรง AC 3 / AC 7 ของ SBH-4438 — ขอ BA ยืนยันว่าจะยึดแบบไหน
* ระบบนับ PARACETAMOL 500 MG (MED0000619) กับ paracetamol 500 mg (med0000029) เป็น substance เดียวกันถูกต้อง (TC-002 / 006 ผ่าน)
