# ร่างการ์ดบั๊ก (แบบ 1 · การ์ดใหม่ใน [SBH] ER) — ข้อสังเกตจากการ Retest SBH-3961 บน SBH Prod 12/11/2569

## ตั้งค่า (เสนอ)

| ช่อง | ค่า |
|---|---|
| Template | Bug Template (ทีม SBH) |
| Project | [SBH] ER |
| Milestone | ER - เก็บตก, edge case (ตาม SBH-3961) |
| Priority | High |
| Labels | 🐞 BUG · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 |
| Assignee | Suchat Chancherngsilapakul (ผู้ใช้) |
| สถานะ | Waiting for Fixing Bugs |
| Relation | related SBH-3961 |
| connector | Pearsu (บัญชีที่เชื่อมอยู่) |

## ชื่อการ์ด

[Bug][ER][ER Physician Note] - Verified Underlying Disease แสดงชื่อโรคเรียงลงทีละตัวอักษร และหัวคอลัมน์ Display หาย

## เนื้อหา

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod
* **User Account:** User1

### **2. Description**

1. เปิดหน้า Visit ER ของผู้ป่วยที่มีโรคประจำตัว (U/D) → แผง ER Physician Note ส่วน "Verified Underlying Disease" ตารางแสดงผิดรูป

* **Expected Result:** ตาราง Verified Underlying Disease แสดงหัวคอลัมน์ Display และชื่อโรคเป็นข้อความแนวนอนอ่านได้ (เช่น "Essential (primary) hypertension") เหมือนส่วน Underlying Disease ในหน้า ประวัติทางการแพทย์
* **Actual Result:** หัวคอลัมน์ Display หาย (เหลือ Active / สร้างโดย / สร้างเมื่อ) และชื่อโรคแสดงเรียงลงทีละตัวอักษร "E s s e n t i a l ( p r …" เพราะคอลัมน์ถูกบีบแคบ

<ภาพ: actual-verified-ud.png — แผงขวาของหน้า Visit · กรอบเส้นประแดง + ป้าย Actual>

### **3. Technical Details**

* พบระหว่าง Retest SBH-3961 บน SBH Prod 12/11/2569 19:23 · ไฟล์แอป index-BzaOJieR.js · ผู้ป่วย AUTO HN 6904861 · EN E6911085635 (U/D I10 Essential (primary) hypertension · Visit ปิดแล้ว ฟอร์มเป็น "ปิด Encounter แล้ว — อ่านอย่างเดียว")
* หน้าประวัติทางการแพทย์ของผู้ป่วยรายเดียวกันแสดงแถว U/D ปกติ (Display / System / Active / สร้างโดย / สร้างเมื่อ) — ผิดเฉพาะตารางในแผง ER Physician Note ที่กว้าง ~420 px
* ยังไม่ได้ตรวจบน Dev-X และกับ Visit ที่ยังเปิด (ฟอร์มแก้ไขได้)
