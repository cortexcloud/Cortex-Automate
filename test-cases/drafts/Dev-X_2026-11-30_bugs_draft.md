# ร่างการ์ดบั๊ก Dev-X (30 พ.ย. 2026) — รอ review · ยังไม่ได้สร้าง / Comment ใน Linear

พบระหว่างเตรียมผู้ป่วยทดสอบ Merge HN (HN 6933591 · V69113029258 · E69113034603 · บัญชี User1)
ภาพ: `clips/Bug Dev-X 2026-11-30/` (ภาพหน้าจอเดิม ยังไม่ได้ตีกรอบแดง — ตีกรอบหลังร่างผ่าน)
ทุกข้อพบจากสคริปต์อัตโนมัติ ยังไม่ได้ทำซ้ำด้วยมือ

| # | เรื่อง | ข้อเสนอ |
|---|---|---|
| 1 | แก้ Chief Complaint แล้วค่าไม่เปลี่ยน | เปิดการ์ดใหม่ |
| 2 | หัตถการตั้งความเร่งด่วนเริ่มต้นเป็น Elective แต่ API ไม่รับ | เปิดการ์ดใหม่ · Related SBH-4419 (Canceled) |
| 3 | รับสิ่งส่งตรวจ Patho ได้ทั้งที่รอเลขจาก LIS (API 500 แต่สถานะเปลี่ยน) | Comment ที่ NUH-4954 (Ready for Testing) |

ค่าที่เสนอสำหรับใบที่ 1–2 (รอยืนยัน): Template `Bug Template` · Priority High · สถานะ Waiting for Fixing Bugs · Label `🐞 BUG` + `VERSION 2.10.0` + `Natthaphat ( MOD ) 🙈` · Assignee Suchat Chancherngsilapakul · Project `[SBH] ER` · Milestone `ER - เก็บตก, edge case`
(Milestone / VERSION อิงการ์ดบั๊กล่าสุด 26 พ.ย. · ใบที่ 2 เป็นหน้าสั่ง Order ซึ่งอาจไม่ใช่งานของ Project ER)

---

## ใบที่ 1 — การ์ดใหม่

**ชื่อ:** `[Bug][ER][Chief Complaint] - แก้ Chief Complaint แล้วบันทึกสำเร็จ แต่โหลดหน้าใหม่ยังเป็นค่าเดิม`

### **1. Environment & Context**

* **URL/Environment:** Dev-X
* **User Account:** User1

### **2. Description**

1. แก้ Chief Complaint ใน ER Physician Note แล้วค่าไม่เปลี่ยน

* **Expected Result:** บันทึกแล้วโหลดหน้าใหม่ ต้องแสดง Chief Complaint ที่แก้
* **Actual Result:** Chief Complaint "ปวดไหล่ คอ" → แก้เป็น "ปวดท้องใต้ลิ้นปี่ 1 วัน" → บันทึก (API ตอบ 200) → โหลดหน้าใหม่ยังเป็น "ปวดไหล่ คอ"

[ภาพ: `1-1 CC Physician Note หลังโหลดใหม่.png`]

2. คัดกรองซ้ำแล้ว Chief Complaint ไม่เปลี่ยน

* **Expected Result:** Chief Complaint ของการคัดกรองล่าสุดต้องเป็นค่าที่กรอกในการคัดกรองซ้ำ
* **Actual Result:** คัดกรองซ้ำ → แก้เป็น "ปวดท้องใต้ลิ้นปี่ 1 วัน" → บันทึกสำเร็จ → โหลดหน้าใหม่
  * ประวัติการคัดกรอง: มีรายการ "การประเมินซ้ำ" 12:51
  * Chief Complaint: ยังเป็น "ปวดไหล่ คอ" (สัญญาณชีพเปลี่ยนตามที่กรอก)

[ภาพ: `1-2 CC หลังคัดกรองซ้ำ.png`]

### **Technical Details**

* ข้อ 2: คำขอบันทึกมี Chief Complaint 2 ค่าที่ไม่ตรงกัน
  * `…/reason_for_encounter/presenting_problem:0` = "ปวดไหล่ คอ" (ค่าเดิม)
  * `…/symptom_sign/symptom_sign_name` = "ปวดท้องใต้ลิ้นปี่ 1 วัน" (ค่าใหม่)
* ข้อ 2: `POST /clinical-form-groups/<id>/saves` ตอบ 200 และ `chief_complaint_general` อยู่ใน `unchangedOccurrences` · x-trace-id `edd0a169d341f9306e58584da17c0ec3` (12:51:56)
* ข้อ 1: บันทึกตอบ 200 และ `chief_complaint_general` อยู่ใน `unchangedOccurrences` เช่นกัน (ไม่ได้เก็บ trace id และไม่ได้ดูว่าส่งค่าใดไป)
* ยังไม่รู้ว่าสาเหตุอยู่ที่หน้าเว็บหรือ API
* ก่อนแก้ กดปุ่ม Chief Complaint แนะนำ "ปวดไหล่ คอ" ไว้ในการคัดกรองครั้งแรก ยังไม่ได้ลองกรณีที่พิมพ์ Chief Complaint เองตั้งแต่แรก

**ข้อสังเกต (ไม่นับเป็นข้อบั๊ก):** Clinical Summary ช่อง "อาการสำคัญ (Chief Complaint)" แสดง "-" ทั้งที่ฟอร์มมีค่า · อาจเกี่ยวกับ COR-5321 (แยก CC ของพยาบาลและแพทย์ · Done) แต่ยังไม่ได้ยืนยัน

---

## ใบที่ 2 — การ์ดใหม่ · Related SBH-4419

**ชื่อ:** `[Bug][ER][One Day Order] - สั่งหัตถการด้วยความเร่งด่วนเริ่มต้น Elective แล้วเพิ่มลงตะกร้าไม่ได้`

### **1. Environment & Context**

* **URL/Environment:** Dev-X
* **User Account:** User1

### **2. Description**

1. เพิ่มหัตถการลงตะกร้าด้วยความเร่งด่วนเริ่มต้นไม่ได้

* **Expected Result:** ความเร่งด่วนที่หน้าจอเลือกให้ต้องใช้เพิ่มหัตถการลงตะกร้าได้
* **Actual Result:** One Day Order → เลือก [89.52] Electrocardiogram (ECG) → ความเร่งด่วนเป็น "Elective" → เพิ่มลงตะกร้า → ตะกร้ายังว่าง
  * เปลี่ยนเป็น "Routine": เพิ่มลงตะกร้าและส่งคำสั่งได้ (ตัวเลือกที่มี: Elective / Routine / Stat)

[ภาพ: `2-1 หัตถการ Elective ตะกร้าว่าง.png`]

### **Technical Details**

* `UpsertOpdOrder` ส่ง `priority: "elective"` → HTTP 200 พร้อม error `unknown activity request urgency priority: elective`
* x-trace-id `16bad2aba2f694d31a39e4860e4153d7` (11:44:23)
* SBH-4419 (Canceled 27 พ.ย. ตามเวลาไทย ไม่มี Comment บอกเหตุผล) ยก error นี้เป็นตัวอย่าง แต่เนื้อหาหลักคือหน้าจอไม่แสดงข้อความ error · รอบนี้ไม่ได้ตรวจว่ามีข้อความ error หรือไม่ (ภาพถ่ายราว 20 วินาทีหลังกด)

---

## ข้อที่ 3 — ร่าง Comment ที่ NUH-4954 (ไม่เปิดการ์ดใหม่)

เหตุผล: NUH-4954 ระบุพฤติกรรมที่ต้องได้ไว้แล้วและยัง Ready for Testing · ยังไม่รู้ว่าตัวแก้ขึ้น Dev-X หรือยัง และขอบเขตรวมงาน Patho หรือไม่

> **พบบน Dev-X 30/11/2569 (User1)** — รบกวนช่วยยืนยันว่าตัวแก้ขึ้น Dev-X แล้วหรือยัง และครอบคลุมงาน Patho ด้วยหรือไม่
>
> * **ข้อมูล:** Patho [50-38001] Biopsy · LN 6900567 · Lab Task 1965071 · Container ID "รอเลขจาก LIS" · LIS `UNSYNCED`
> * **Expected Result:** กดรับไม่ได้ และสถานะต้องไม่เปลี่ยน
> * **Actual Result:** ปุ่ม "รับแล้ว" กดได้ → `POST /lab-tasks/1965071/specimens/accept` ตอบ 500 `failed to apply lab task action` → โหลดหน้าใหม่ สถานะงานเป็น "รับแล้ว"
>   * หน้าจอหลังกด: Container เป็น "รับสิ่งส่งตรวจแล้ว" ทั้งที่ยัง "รอเลขจาก LIS"
>   * ลงผลต่อได้จนงานเป็น "เสร็จสิ้น"
> * เวลาประมาณ 12:14 น. (ไม่ได้เก็บ trace id)

[ภาพ: `3-1 Patho ก่อนกดรับ.png` · `3-2 Patho หลังกดรับ.png`]

**ผลต่อข้อมูลทดสอบ:** ผล Biopsy ของ HN 6933591 ได้มาจากเส้นทางนี้ ซึ่งตามกฎของ NUH-4954 อาจต้องถูกบล็อก · ก่อนใช้ทดสอบ TC-021 (SBH-4155) ควรยืนยันว่ายอมรับข้อมูลนี้ได้ และหลังแก้อาจสร้างข้อมูลแบบเดิมซ้ำไม่ได้

---

## ไม่ได้ร่างเป็นการ์ดบั๊ก

| เรื่อง | เหตุผล |
|---|---|
| CBC SBHLAB399 เก็บตัวอย่างไม่ได้เพราะ "รอเลขจาก LIS" | ตรงกับ NUH-4830 (AC05): รอ External ID ต้องเก็บไม่ได้ · External ID กับสถานะ LIS เป็นคนละเงื่อนไข จึงแสดง `NOT_REQUIRED` พร้อม "รอเลขจาก LIS" ได้ · ถ้าสงสัยว่าเลขไม่มาเพราะตั้งค่ารายการผิด ให้ถามทีม Lab |
| ห้อง Lab Pathology ไม่มีช่องบริการให้เลือก | น่าจะเป็นการตั้งค่า Dev-X → ให้ผู้ดูแลข้อมูลตรวจ |
| Normochromic ใน CBC `1446_1` มีตัวเลือกเดียวคือ "t" | น่าจะเป็นข้อมูลตั้งต้นของ Dev-X → ให้ผู้ดูแลข้อมูลตรวจ |
| `POST /er/visits` 500 | หลังผู้ใช้แจ้งว่า dev แก้แล้ว เปิด Visit ได้ 11:37 |
