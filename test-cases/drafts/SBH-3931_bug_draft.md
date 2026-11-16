# ร่างการ์ดบั๊ก — Sub-Issue ของ SBH-3931 (สร้างแล้ว SBH-4231 · 14 พ.ย. 2026 · ผู้ใช้ "สร้างได้")

- ชื่อ: `[Bug][ER][Admit Order] - แพทย์ยกเลิกคำขอ Admit ที่ส่งแล้วไม่ได้ (คำขอเป็น drafted ปุ่ม ⋮ กดไม่ได้)`
- Template: Bug Template (ทีม SBH) · parent = SBH-3931 · Project `[SBH] ER` · Milestone `ER - เก็บตก, edge case` (ตามการ์ดแม่) · Priority High
- Labels: 🐞 BUG · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈
- Assignee: Suchat Chancherngsilapakul · สถานะ: Waiting for Fixing Bugs · related: SBH-4222 (TC-004)
- ภาพ / คลิป: ใช้ assetUrl เดิมของ TC-004 (ไม่อัปโหลดซ้ำ)

---

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** Dev-X (feature flag `admit-request.physician-draft` เปิด · ไฟล์แอป index-L5zcTW-b.js)
* **User Account:** Doctor (แพทย์ ER) · Nurse

### **2. Description**

1. แพทย์ส่งคำขอ Admit Order แล้วยกเลิกคำขอนั้นไม่ได้

* **Expected Result:** แพทย์กด ⋮ "เพิ่มเติม" → "ยกเลิกคำขอ Admit" กับคำขอที่ส่งแล้ว (ยังไม่มี AN) ได้ ตาม AC 2
* **Actual Result:** แพทย์กด "ส่งคำขอ" → คำขอเป็นสถานะ drafted → ปุ่ม ⋮ "เพิ่มเติม" กดไม่ได้ · ยกเลิกได้ก็ต่อเมื่อพยาบาลเลือกหอ + วันที่ แล้วกดส่งคำขออีกครั้ง (เป็น requested)

![3931-004-1-doctor-drafted-cannot-cancel.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/9faf513b-e612-45fa-8116-8586c02af6eb/b0fe9458-16b5-4428-8543-9434d9d89e56)

![3931-TC004-doctor-drafted.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/120d3e9c-86b7-448f-8c00-c687058ff125/29a4ad3f-2b83-44f3-9500-23c2c2b09ffc)

### **3. Technical Details**

* ผู้ป่วย AUTO HN 6933022 · EN E69111433906 · คำขอ ID 2726
* แพทย์ส่งคำขอ = `CreatePatientAdmitRequest` → `latestStatusCode: drafted` · แพทย์ / Super_User แก้แล้วส่งซ้ำ (`EditPatientAdmitRequest`) ยังเป็น drafted
* Nurse ส่งคำขอเดียวกัน (`EditPatientAdmitRequest`) → `requested` → ปุ่ม ⋮ กดได้ (แพทย์ก็กดได้) → `CancelPatientAdmitRequest` สำเร็จ (คำขอ ID 2735 · ผู้ป่วย HN 6933043)
* ปุ่ม ⋮ เปิดเฉพาะคำขอสถานะ requested / booked
