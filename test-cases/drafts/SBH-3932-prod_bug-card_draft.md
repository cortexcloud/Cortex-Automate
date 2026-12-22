# ร่างการ์ดบั๊ก จาก Retest SBH-3932 (16 ธ.ค. 2569)

## การ์ดบั๊ก (Sub-Issue ใต้ SBH-3932)

- ทีม SBH · Template `Bug Template` · Project `[SBH] ER` · Milestone `ER - เก็บตก, edge case` (ตามการ์ดแม่)
- Label: 🐞 BUG · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · Priority High
- Assignee: Suchat · สถานะ Waiting for Fixing Bugs · การ์ดแม่ไม่แตะ
- สร้างผ่าน connector บัญชี Pearsu Kaeomanee (P) → "สร้างโดย" จะเป็นชื่อ Pearsu

**ชื่อ:** `[Bug][ER][Merge HN] - งาน Lab ค้าง LIS: INTERNAL_ERROR · สั่ง Lab ธาลัสซีเมียไม่ได้ · คัดกรองจากคำขอ Walk-in ไม่ขึ้นในเมนูรายการคัดกรอง`

---

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod (ข้อ 1–2) · SBH Dev (ข้อ 2–3)
* **User Account:** User1

### **2. Description**

1. งาน Lab ค้าง "รอเก็บ" และขึ้น LIS: INTERNAL_ERROR จึงเก็บ Specimen / ลงผลไม่ได้

* **Expected Result:** เช็คอินงาน Lab แล้วต้องส่งไป LIS สำเร็จ กด "เก็บแล้ว" และลงผลต่อได้
* **Actual Result:** สั่ง CBC ให้ HN 6905967 (EN E6912157377) → เช็คอินที่ห้องปฏิบัติการ ชั้น 6 → LN 6912150001 ค้าง "รอเก็บ" มีป้าย LIS: INTERNAL_ERROR และกดปุ่ม "เก็บแล้ว" ไม่ได้

[ภาพ BUG-1-lis-internal-error.png]

รายการงานแล็บ แท็บรอเก็บ (SBH Prod 15/12/2569 12:32)

2. สั่ง Lab ธาลัสซีเมียไม่ได้

* **Expected Result:** สั่ง Lab ธาลัสซีเมีย (เช่น Hb Typing) แล้วต้องมีส่วน "รายละเอียดสิ่งส่งตรวจธาลัสซีเมีย" และขึ้นในเมนูประวัติคำสั่งธาลัสซีเมีย *(รอ BA / dev ยืนยันรายการ Lab ที่ใช้)*
* **Actual Result:**
  * SBH Prod: ระบบยังไม่มีข้อมูลธาลัสซีเมียของรายการ Lab จึงสั่งเป็นคำสั่งธาลัสซีเมียไม่ได้
  * SBH Dev: ระบบรองรับแล้ว แต่ยังไม่มีรายการ Lab ใดตั้งเป็นธาลัสซีเมีย (Hb Typing. (30313) และ PCR thal ทุกตัว)

3. คัดกรองจากคำขอ Walk-in แล้วไม่ขึ้นในเมนูรายการคัดกรอง

* **Expected Result:** ผู้ป่วยที่คัดกรองแล้วต้องมีรายการในเมนูรายการคัดกรอง *(รอ BA ยืนยันว่าการคัดกรองจากคำขอ Walk-in ต้องแสดงในเมนูนี้ หรือต้องตั้งจุดคัดกรองบน SBH Dev / SBH Prod ก่อน)*
* **Actual Result:** HN 6950089 → OPD › คำขอ Walk-in › คัดกรอง → กรอก V/S + อาการ → บันทึกสำเร็จ (V/S 120/80 ขึ้นที่แถบหัว) → เมนูรายการคัดกรองแสดง "ไม่พบข้อมูลคัดกรอง"

[ภาพ BUG-3-screening-empty.png]

SBH Dev 15/12/2569 18:16

### **Technical Details**

* ทุกข้อทำให้สร้างข้อมูลตั้งต้นให้ HN รองไม่ได้ → TC-012 / 020 / 023 / 024 ของ SBH-3932 ตรวจบน SBH Prod ไม่ได้ (คงสถานะเดิม)
* **ข้อ 1:** 2 ธ.ค. 2569 งาน Lab ของ SBH Prod ยังเป็น "LIS: NOT_REQUIRED" (ลงผลเองใน Cortex ได้) · 15 ธ.ค. เปลี่ยนเป็นส่ง LIS แล้วขึ้น INTERNAL_ERROR · `specimen-containers?hn=6905967` ไม่มีรายการ Specimen · ยังไม่ได้ดู log ของ LIS
* **ข้อ 2:** SBH Prod: graphql `SearchOrderItems` ตอบ `Cannot query field "isThalassemia" on type "Lab"` (GRAPHQL_VALIDATION_FAILED) · SBH Dev: LAB0000402 / LAB0001234 / LAB0001345 / LAB0000298 / LAB0000299 / LAB0000368 ได้ `isThalassemia: false` ทุกตัว · Dev-X ใช้ SBHLAB402 ที่ตั้งเป็นธาลัสซีเมียแล้ว
* **ข้อ 3:** เมนูอ่านจาก `patientScreeningHistory` (ข้อมูลจากแอปคัดกรอง / จุดคัดกรอง) · ปุ่มคัดกรองของคำขอ Walk-in บันทึกเป็นแบบฟอร์ม General OPD Pre-Assessment (`clinical-form-groups/<id>/saves`) · จุดคัดกรอง (`locationTypeCode=SCREENING`) SBH Dev 0 · SBH Prod 0 · Dev-X มี (ตั้ง 26 พ.ย.) · ผู้ป่วย SBH Dev ที่คัดกรองผ่านปุ่มเดียวกัน (HN 6950062–6950065) ได้ 0 รายการเหมือนกัน

---

## Comment ใน SBH-4707 (วัคซีน · ไม่เปลี่ยนสถานะ)

Env : SBH Prod

Date : 15/12/2569

Result : Fail

Result Test: ระหว่าง Retest SBH-3932 (TC-019) บันทึกประวัติวัคซีนให้ HN 6905967 (Influenza · หน่วยบริการ โรงพยาบาลสระบุรี · ผู้ให้วัคซีน พยาบาล UAT · ตำแหน่ง / วิธีฉีดว่างเพราะไม่มีตัวเลือก) → แจ้งเตือน "ไม่สามารถเพิ่มประวัติวัคซีนได้" · ยังไม่ได้ทดสอบซ้ำหลังการ์ดนี้เปลี่ยนเป็น Done (15 ธ.ค. 16:08)

[ภาพ prod-b2-error-vaccine.png]
