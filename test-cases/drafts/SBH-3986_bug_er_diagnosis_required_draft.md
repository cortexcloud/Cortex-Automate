# การ์ดบั๊ก SBH-4122 — สร้างแล้ว 13 พ.ย. 2026 (Sub-Issue ใต้ SBH-3986 · ผู้ใช้ "สร้างได้")

> ผู้ใช้เลือก 13 พ.ย. 2026: TC-011 "Fail + Failed + เปิด Sub-Issue บั๊ก" · แบบ 2 (Sub-Issue ของการ์ดที่ทดสอบ)
> ค่าตามการ์ดบั๊กล่าสุด (SBH-4078): Template `Bug Template` ของทีม SBH · Project `[SBH] ER` · Milestone `ER - เก็บตก, edge case` (ตามการ์ดแม่) · Priority High
> Labels: 🐞 BUG · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · Assignee: Suchat Chancherngsilapakul · สถานะ Waiting for Fixing Bugs · ไม่แตะสถานะการ์ดแม่
> connector Linear = บัญชี Pearsu ("สร้างโดย" จะเป็น Pearsu) · ภาพใช้ไฟล์เดียวกับที่อัปโหลดให้ `TC-SBH-3986-011`

ชื่อการ์ด: `[Bug][ER][ER Physician Note] - ไม่เลือก Diagnosis ก็บันทึก ER Physician Note ได้`

```markdown
### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** Dev-X
* **User Account:** Doctor (วิชัย เอื้อเฟื้อ)

### **2. Description**

1. ส่วน ER diagnosis ไม่บังคับแล้ว — ไม่เลือก Diagnosis ก็บันทึก ER Physician Note ได้

* **Expected Result:** ส่วน Diagnosis ยังเป็นช่องบังคับเหมือนเดิม ("Diagnosis general *") — ไม่เลือก Diagnosis กดบันทึกแล้วบันทึกไม่ได้ ขึ้นขอบแดง + ข้อความให้ระบุ Diagnosis
* **Actual Result:** เปิด ER Physician Note → ไม่เลือก Diagnosis → กดบันทึก → ปุ่มหมุน ~20 วิ → ขึ้น "บันทึก ER Physician Note สำเร็จ"
  * หัวส่วน "ER diagnosis" ไม่มี * · ไม่มีขอบแดง / ข้อความเตือน

ก่อนกดบันทึก (ยังไม่เลือก Diagnosis)

![SBH-3986-TC011-1.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/1da33542-e4ea-48f0-9732-deda3237590e/d4d1941b-04ba-47cf-a07e-c492af0c6d1c)

หลังกดบันทึก: "บันทึก ER Physician Note สำเร็จ"

![SBH-3986-TC011-2.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/8ae9cff8-1036-40e1-b439-bfa5627590b3/1799e19e-2d24-4d90-bf79-941bb3e28b43)

### **3. Technical Details**

* พบจาก `TC-SBH-3986-011` (Dev-X 13/11/2569 · ไฟล์แอป index-C9W2pLXG.js · ฟอร์ม er-diagnosis-v1.js 11/11/2569) · เกิดซ้ำ 2 ราย: ผู้ป่วย AUTO HN 6932988 (E69111333856) · HN 6932989 (E69111333857)
* คำขอบันทึก POST …/clinical-form-groups/<groupId>/saves ตอบ 200
* โครงฟอร์ม ER physician note: ช่อง er_diagnosis_v1 ตั้ง "required": false (ส่วนเดิม Diagnosis general มี * บังคับ)
* ใน er-diagnosis-v1.js มีข้อความ "Enter a diagnosis or a doctor diagnosis note" แต่ไม่ขึ้นเมื่อทั้ง Diagnosis และ Doctor diagnosis note ว่าง
```
