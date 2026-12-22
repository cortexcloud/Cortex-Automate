# ร่างการ์ดบั๊ก SBH-4451 (รอ review — ยังไม่สร้างใน Linear)

**ชื่อ:** `[Bug][EYE][EMR Form Eye] - แท็บประวัติค่าสายตาแสดง VA with glasses ของตาซ้ายในแถวตาขวา · อัปโหลดเอกสารเครื่องมือตาไม่สำเร็จ (400) และหน้าจอไม่แจ้ง`

**ตั้งค่า:** Sub-Issue ใต้ SBH-4451 (การ์ดแม่ไม่แตะ) · Template `Bug Template` · Project ตามการ์ดแม่ · Priority High · Label 🐞 BUG + VERSION 2.10.0 + Natthaphat ( MOD ) 🙈 · Assignee ผู้ใช้ (Suchat) · สถานะ Waiting for Fixing Bugs

---

### **1. Environment & Context**

* **URL/Environment:** SBH Dev (https://cortex-dev.srbrhospital.com) · ไฟล์แอป `index-CsyWDq2i.js` (21 ธ.ค. 2026)
* **User Account:** Nurse SBH (กรอก VA) · user แพทย์ (กันตวิทย์ สวนทวี)
* **ผู้ป่วยทดสอบ:** HN 6950143 คลินิก 519 คลินิกจักษุวิทยาทั่วไป — V1 V6912215500 / V2 V6912215501 (ปิดแล้ว) · V3 V6912215502

### **2. Description**

1. แท็บ "ประวัติค่าสายตา" แสดงค่า VA with glasses ที่กรอกช่อง OS (ตาซ้าย) ในแถว **VA with glasses OD**

* **Expected Result:** ค่าที่กรอกช่อง OS ต้องแสดงในแถว VA with glasses OS · แถว OD ที่ไม่ได้ตรวจแสดง "ไม่ได้ตรวจ" และเทียบ "—"
* **Actual Result:** กรอก OS อย่างเดียว (V2 = 20/40 · V3 = 20/50) → ค่าไปขึ้นแถว VA with glasses OD พร้อม "+0.10 แย่ลง" · แถว OS แสดง "ไม่ได้ตรวจ" ทุก Visit (ข้อมูลที่บันทึกเป็น Left eye ถูกต้อง — ผิดที่การแสดงผล) · พบจาก TC-032 / TC-056

<ภาพ: TC-056 แท็บประวัติ (กรอบแถว OD มีค่า · แถว OS "—") · TC-032>

2. อัปโหลดเอกสารจากเครื่องมือตรวจตาไม่สำเร็จทุกเครื่องมือ และหน้าจอไม่แจ้งข้อผิดพลาด

* **Expected Result:** อัปโหลดสำเร็จ ไฟล์ขึ้นในรายการเอกสารของ Visit วันนี้ · ถ้าไม่สำเร็จต้องแจ้งข้อความให้ผู้ใช้รู้
* **Actual Result:** กด "อัปโหลด" แล้ว server ตอบ `400 {"error":{"class":"BadRequest","message":"document type not found"}}` ทั้ง 8 เครื่องมือ (IOP · IOL Master · CTVF · OCT จอประสาทตาส่วนกลาง · OCT ขั้วประสาทตา · Pentacam · B-scan · ภาพถ่ายจอประสาทตา) · หน้าต่างอัปโหลดค้างอยู่ ไม่มีข้อความแจ้ง · พบจาก TC-002 / TC-049 (ทำให้ TC-003–008 / 050–052 ตรวจไม่ได้)

<ภาพ: TC-002 ก่อนกด + หลังกด (หน้าต่างค้าง) · คลิป TC-002>

### **Technical Details**

* ข้อ 1: คำขอบันทึก (`PUT /cortex-api/clinical-form-groups/…/draft/occurrences/…`) ส่ง `visual_acuity_test_result_with_correction/any_event:0/result_details:1/eye_examined = Left eye` ค่า 20/50 — มีแค่ `result_details:1` (ไม่มี `:0` เพราะ OD ว่าง) · คาดว่าแท็บประวัติหยิบค่าตามลำดับรายการ ไม่ได้ดู `eye_examined` · แถว sc / pinhole ที่กรอกครบ 2 ตาแสดงถูก
* ข้อ 2: `POST /cortex-api/documents/upload-by-hn` → 400 `document type not found` · ตรงกับที่ Dev แจ้งใน Comment การ์ดแม่ 18 ธ.ค. ว่า SBH Dev ไม่มี document type `eye_*` 8 ตัวใน DB — ณ 21 ธ.ค. ยังไม่มี
* ข้อสังเกตเพิ่ม (ไม่ใช่ข้อของการ์ดนี้): แท็บประวัติค่าสายตาไม่อัปเดตเองหลังพยาบาลบันทึก ต้องกด "รีเฟรช" (TC-038) · คอลัมน์เรียงตามเวลาที่วัด ไม่ใช่ตาม Visit
