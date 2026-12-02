# ร่างการ์ดจาก SBH-4256 (26 พ.ย. 2026) — รอ review ก่อนสร้างใน Linear

หลักฐาน: `clips/SBH-4256 Bug Prefill + IMP 2026-11-26/` (Dev-X · ผู้ป่วย AUTO G HN 6933575 · H HN 6933576 · I HN 6933574 — ปิด Visit แล้ว)

---

## ใบที่ 1 — การ์ดปรับปรุง (Improvement)

- **ชื่อ:** `[ER] [ Allergy Assessment ] - ปรับปรุงการแสดงผล Side effect / Form คัดกรอง / เมนูบันทึกการแพ้`
- **แบบ:** การ์ดใหม่ ไม่มี parent · Related `SBH-4256`
- **Project:** `[SBH] ER` · **Milestone:** `ER - เก็บตก, edge case` · **Priority:** High · **สถานะ:** Todo
- **Label:** `🍄 Improvement` · `VERSION 2.10.0` · `Natthaphat ( MOD ) 🙈`
- **Assignee:** Suchat Chancherngsilapakul

**AC**

1. Patient banner — ข้อความ Side effect
   1. ชื่อยาที่แสดงที่ Side effect ไม่ต้องมีพื้นสีเหลือง

   [ภาพ: `imp/13 I-2 banner Side effect.png` — ปัจจุบัน "clindamycin (SUBS)" มีพื้นเหลือง]

2. Form คัดกรอง ER — Allergy preassessment general
   1. ขยับรายชื่อยาที่แพ้ (ตาราง "ประวัติแพ้ยาเดิม") ไปไว้ด้านซ้าย

   [ภาพ: `imp/14 I-3 ฟอร์มคัดกรอง ประวัติแพ้ยาเดิม.png` — ปัจจุบันตารางอยู่คอลัมน์ขวาของหัวข้อ "ประวัติแพ้ยา"]

3. เมนู "บันทึกการแพ้"
   1. ขยับ Check box "ไม่ทราบประวัติแพ้ยา" ขึ้นไปอยู่แถวเดียวกับ "ปฏิเสธการแพ้ยา"

   [ภาพ: `imp/11 I-1 เมนูบันทึกการแพ้ ตำแหน่ง ไม่ทราบประวัติแพ้ยา.png` — ปัจจุบันอยู่ใต้ "ปฏิเสธการแพ้ยา"]

Reference: SBH-4256

---

## ใบที่ 2 — การ์ดบั๊ก

- **ชื่อ:** `[Bug][ER][Allergy Assessment] - เมนูบันทึกการแพ้ Prefill ปฏิเสธ / ไม่ทราบประวัติแพ้ยา เฉพาะเปิดครั้งแรก`
- **แบบ:** การ์ดใหม่ ไม่มี parent · Related `SBH-4256` (เดิมสร้างเป็น Sub-Issue — ผู้ใช้สั่งถอดออก 26 พ.ย.) · Template `Bug Template`
- **Project:** `[SBH] ER` · **Milestone:** `ER - เก็บตก, edge case` · **Priority:** High · **สถานะ:** Waiting for Fixing Bugs
- **Label:** `🐞 BUG` · `VERSION 2.10.0` · `Natthaphat ( MOD ) 🙈`
- **Assignee:** Suchat Chancherngsilapakul

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** Dev-X , SBH Prod
* **User Account:** Doctor (บัญชี Nurse ไม่มีเมนู "บันทึกการแพ้")

### **2. Description**

1. เมนูบันทึกการแพ้ Prefill สถานะแพ้ยาจากฟอร์มคัดกรองเฉพาะเปิดครั้งแรก

* **Expected Result:** เปิดเมนู "บันทึกการแพ้" กี่ครั้งก็ต้อง Prefill Check box ตามที่ติ๊กในฟอร์มคัดกรอง ER ("ปฏิเสธการแพ้ยา" / "ไม่ทราบประวัติแพ้ยา")
* **Actual Result:** ฟอร์มคัดกรอง ER ติ๊ก "ปฏิเสธการแพ้ยา" หรือ "ไม่ทราบประวัติแพ้ยา" > บันทึก → เปิดเมนู "บันทึกการแพ้" → ปิดแท็บ → เปิดใหม่
  * เปิดครั้งที่ 1: Check box ติ๊กไว้ให้ (Prefill)
  * เปิดครั้งที่ 2: Check box ไม่ติ๊ก และแสดงช่องกรอกยาทั้งหมด

ปฏิเสธการแพ้ยา — เปิดครั้งที่ 1 / ครั้งที่ 2

[ภาพ: `bug/03 G-1 เปิดเมนูครั้งที่ 1.png`] [ภาพ: `bug/05 G-2 เปิดเมนูครั้งที่ 2.png`]

ไม่ทราบประวัติแพ้ยา — เปิดครั้งที่ 1 / ครั้งที่ 2

[ภาพ: `bug/09 H-1 เปิดเมนูครั้งที่ 1.png`] [ภาพ: `bug/11 H-2 เปิดเมนูครั้งที่ 2.png`]

### **3. Technical Details**

* ชื่อแท็บเปลี่ยนระหว่าง 2 ครั้ง: ครั้งที่ 1 "Create allergy history" → ครั้งที่ 2 "ลงประวัติการแพ้" (dockview panel `medicationAllergy`)
* Banner ยังแสดง NKDA / Unknown ถูกต้องตอนเปิดครั้งที่ 2 (สถานะบันทึกแล้ว แต่เมนูไม่ดึงมา Prefill)
