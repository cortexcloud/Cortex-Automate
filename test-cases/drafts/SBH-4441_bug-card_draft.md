# ร่างการ์ดบั๊ก SBH-4441 (ANC Form) — รอผู้ใช้ review

แบบ 2 Sub-Issue ใต้ SBH-4441 (ผู้ใช้เลือก 16/12/2569) · Template `Bug Template` ทีม SBH · โปรเจกต์ UAT#2 OPD EMR CPOE (ตามการ์ดแม่)
Label: 🐞 BUG · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · Priority High · ภาพ / คลิปใช้ assetUrl เดิมที่อัปโหลดให้ TC-017 / TC-019

ชื่อ: `[Bug][OPD][ANC Form] - ลบผล Ultrasound ที่บันทึกแล้วบันทึกฟอร์มตรวจครรภ์ไม่ได้ · ฟอร์มพยาบาล Visit 2 ส่วน ANC Registration Header หายหลังบันทึกสัญญาณชีพ`

---

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** Doctor (ข้อ 1) · Nurse SBH (ข้อ 2)

### **2. Description**

1. แพทย์ลบผล Ultrasound ที่บันทึกไว้แล้วให้ว่าง แล้วกด บันทึก ฟอร์ม ANC Examination บันทึกไม่ได้

* **Expected Result:** ลบผล Ultrasound ที่เคยบันทึกแล้วกด บันทึก ได้ (ผล Ultrasound ของแถวนั้นว่าง) หรือถ้าไม่อนุญาตให้ลบ ระบบต้องแจ้งเหตุผลให้ชัดเจน
* **Actual Result:** เปิดฟอร์ม ANC Examination ที่บันทึกผล Ultrasound แล้ว → ลบข้อความผล Ultrasound ให้ว่าง → กรอกหมายเหตุ → กด บันทึก → ขึ้นแถบแดง "ไม่ได้บันทึกข้อมูลทางคลินิก ข้อมูลฉบับร่างยังคงอยู่ กรุณาตรวจสอบก่อนบันทึกใหม่ · การเตรียมแบบฟอร์มสิ้นสุดไม่ปกติ แบบข้อมูลฉบับร่างยังอยู่" → ไม่บันทึก

![SBH-4441-TC017-obs.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/e89222a1-27bf-4671-ae91-f7759218b6c9/aedd1b10-ad0a-4f9b-9a2a-437c15d0c55f)

2. พยาบาลบันทึกสัญญาณชีพของ Visit ถัดไปแล้ว ส่วน ANC Registration Header ในแท็บ ANC nurse pre-assessment หายไป ไม่เห็นเลข ANC

* **Expected Result:** เปิดแท็บ ANC nurse pre-assessment ของ Visit 2 หลังบันทึกสัญญาณชีพแล้ว ยังเห็นส่วน ANC Registration Header พร้อมเลข ANC เดิม (69-0002) เหมือนตอนเปิดครั้งแรก
* **Actual Result:** เปิดแท็บ ANC nurse pre-assessment ของ Visit 2 → เห็นเลข ANC 69-0002 → บันทึกสัญญาณชีพ → เปิดแท็บอีกครั้ง → ส่วน ANC Registration Header ขึ้น "ยังไม่มีรายการในส่วนนี้" (ฟอร์มแพทย์ Visit เดียวกันยังแสดง 69-0002)

ภาพ 1 — ก่อนบันทึกสัญญาณชีพ: เห็นเลข ANC 69-0002

![SBH-4441-TC019-1.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/70b79699-db08-4bcf-9097-95785259f71e/6ecbb8db-684a-480e-8f36-c5762c9efc74)

ภาพ 2 — หลังบันทึกสัญญาณชีพ: ส่วน ANC Registration Header "ยังไม่มีรายการในส่วนนี้"

![SBH-4441-TC019-obs.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/f1ea0c7d-f7c0-437d-aa58-c4e7133ec97b/0f1cc8c7-aedd-421c-b77a-46ab517f0f47)

คลิป

![SBH-4441-TC019.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/dc7a0e0e-75e2-4ecf-9e3a-6615dd787383/c7f98363-ffe3-4bdd-b2ea-df96f6a5c638)

### **3. Technical Details**

* ข้อ 1: ผู้ป่วย AUTO HN 6950088 · VN V6912155422 · EN E6912156086 · เลข ANC 69-0004 · 15/12/2569 (รอบแรก ~18:02) · ลองซ้ำ 3 รอบ เกิดทุกรอบ ไม่มีคำสั่งบันทึก (POST clinical-form-groups/…/saves) ส่งออกภายใน 90 วินาที · รอบที่คงผล Ultrasound ไว้ (แก้แค่หมายเหตุ) บันทึกได้ปกติ (POST saves 200)
* ข้อ 2: ผู้ป่วย AUTO HN 6950087 · Visit 1 V6912155421 (ปิด Visit แล้ว) · Visit 2 V6912155424 / E6912156088 · พยาบาลบันทึกสัญญาณชีพ Visit 2 เวลา 18:19 (BP 116/76 · น้ำหนัก 66 kg) · แพทย์เปิด ANC Examination Visit 2 เวลา 18:22 ยังเห็น 69-0002 และบันทึกตรวจครรภ์ได้
* พบระหว่างทดสอบ SBH-4441 TC-017 (SBH-5023) / TC-019 (SBH-5025) — TC ทั้งสองผ่านตาม Expected (ลงเป็นข้อสังเกตใต้ผล)
