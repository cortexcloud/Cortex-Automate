# การ์ดบั๊ก — SBH-4578 TC-008 (สร้างแล้ว SBH-5273 · 20 ธ.ค. 2026 · ห้ามสร้างซ้ำ)

> แบบ 2 Sub-Issue ใต้ SBH-4578 (ผู้ใช้เลือก 20 ธ.ค. 2026) · Bug Template · Project UAT#2 OPD EMR CPOE (ตามการ์ดแม่) · Priority High
> Labels: 🐞 BUG · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 (แบบ SBH-5044 / 5053) · Assignee: Suchat · สถานะ Waiting for Fixing Bugs · Related: SBH-4232 · SBH-4122
> connector Linear = Suticha M. (ช่อง "สร้างโดย" จะเป็นชื่อนี้) · ภาพ / คลิปใช้ไฟล์ที่อัปโหลดให้ TC-008 แล้ว · การ์ดแม่ไม่แตะ

**ชื่อการ์ด:** `[Bug][OPD Note][Diagnosis general] - ไม่ใส่ Diagnosis ก็บันทึก OPD Note ได้ ไม่มีแจ้งเตือน`

---

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** Doctor (บัญชีแพทย์)

### **2. Description**

1. แพทย์ไม่ใส่ Diagnosis ในส่วน Diagnosis general ของ GENERAL OPD Note แล้วกดบันทึก ระบบบันทึก OPD Note ได้

* **Expected Result:** บันทึกไม่ได้ และแสดงแจ้งเตือนให้ระบุ Diagnosis (To-be ของ `SBH-4578`: แพทย์บันทึกการตรวจ OPD ไม่ได้ ถ้ายังไม่ได้ใส่ Diagnosis)
* **Actual Result:** กรอกสรุปอาการ → ไม่ใส่ Diagnosis → กดบันทึก → ป้าย Saving ~13 วิ → Saved · ส่วน Chief complaint ขึ้น "แก้ไขล่าสุด … · VERSION 1" · ไม่มีแจ้งเตือนใดๆ · ส่วน Diagnosis ยังว่าง

ขั้นตอน: เปิดผู้ป่วย OPD ที่ยังไม่มี OPD Note → แท็บ GENERAL OPD Note → กรอกช่องสรุปอาการ → ไม่เลือกรหัสในส่วน Diagnosis general → กด "บันทึก" (ผู้ป่วยทดสอบ AUTO HN 6950126 · VN V6912205481 · EN E6912206168)

![SBH-4578-TC008-1-fill-cc.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/1238eedc-3bd3-4589-a5b8-5c2a479ac2fe/0b44552e-e248-43e1-b554-2eda87a82648)

![SBH-4578-TC008-2-saved-no-dx.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/8f3f11d8-0f08-4ede-bdab-ed073701f03e/f621e329-7503-4930-8734-3150128fcd55)

![SBH-4578-TC008.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/76b3c365-b293-4236-accd-21e69135c84f/a7df7ba6-424e-4600-91ea-fda09af0e309)

### **3. Technical Details**

* กดบันทึก → `POST /cortex-api/clinical-form-groups/<id>/saves` ตอบ 200 (บันทึกช้า ~13 วิหลังกด)
* ผู้ป่วยอีกราย (HN 6950125) ไม่กรอกส่วนใดเลยแล้วกดบันทึก ก็ได้ 200 เหมือนกัน · กลุ่มฟอร์มขึ้นเป็น version 1 โดยไม่มีข้อมูล Diagnosis
* ไฟล์ฟอร์ม `/emr-form-artifacts/diagnosis-onset-general-v2.js` (SBH Dev 17 ธ.ค.) ตรวจกติกาเฉพาะแถวที่มีรหัส (`if(!a.code)return`) · ส่วน Diagnosis ที่ไม่ได้แตะจึงไม่ถูกตรวจ และไม่ถูกส่งไปพร้อมการบันทึก
* ถ้ามีรหัสแล้วผิดกติกา ระบบกันได้ถูกต้อง: ต้องเลือก Category · ต้องมี Principal diagnosis 1 รายการ · มีรหัสการบาดเจ็บ (S/T) ต้องเพิ่มรหัสสาเหตุภายนอก (TC-009 / 011 / 015 / 017 / 018 ผ่าน)
* อาการคล้าย `SBH-4232` (OPD Note ช่องบังคับ Chief Complaint ขึ้น * แต่บันทึกว่างได้ · ตรวจช่องบังคับเฉพาะฟอร์มแพทย์ ER) และ `SBH-4122` (ฝั่ง ER Physician Note ไม่เลือก Diagnosis ก็บันทึกได้)
