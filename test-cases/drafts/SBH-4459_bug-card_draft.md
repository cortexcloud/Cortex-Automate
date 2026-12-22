# การ์ดบั๊ก SBH-5044 (สร้างแล้ว 15 ธ.ค. 2026) — SBH-4459 แก้ไขหลังปิด Visit: Body chart + ส่วนที่ไม่ได้กรอก

ร่าง 15 ธ.ค. 2026 · ผู้ใช้สั่ง "ร่างการ์ดบั๊กให้ดูก่อน" · พบจากรอบทดสอบ SBH-4459 แบบกรอกครบทุกช่องบน SBH Dev

## ตั้งค่า (เสนอ — รอผู้ใช้ยืนยัน)

| ช่อง | ค่า |
|---|---|
| แบบ | 2 — Sub-Issue ใต้ SBH-4459 (แบบเดียวกับ SBH-4847 / 4848) |
| Template | Bug Template (ทีม SBH) |
| ชื่อ | `[Bug][OPD][GENERAL OPD Note] - แก้ไขหลังปิด Visit: Body chart บันทึกไม่ได้ (Saving Draft ค้าง) · ส่วนที่ไม่ได้กรอกก่อนปิดเพิ่มข้อมูลไม่ได้` (เดิมมีแค่ข้อ Body chart — ผู้ใช้สั่งเพิ่มข้อ 2 · 15 ธ.ค.) |
| Project | UAT#2 OPD EMR CPOE (ตามการ์ดแม่) |
| Priority | High |
| Label | 🐞 BUG · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 |
| Assignee | Suchat (ตามการ์ดบั๊กชุดก่อน — ยืนยัน) |
| Environment | SBH Dev เท่านั้น (ยังไม่ได้ลอง Dev-X / Prod) |

## เนื้อหา

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** Super_User (user1) — บัญชี Doctor ไม่มีปุ่มแก้ไขหลังปิด Visit (Comment ใน SBH-4459 แล้ว)

### **2. Description**

1. แก้ Body chart ใน GENERAL OPD Note หลังปิด Visit แล้วระบบเก็บภาพวาดไม่ได้ ร่างค้าง กดบันทึกไม่ได้

* **Expected Result:** วาด / แก้ Body chart หลังปิด Visit แล้วระบบเก็บร่างได้ และกดบันทึก (พร้อมเหตุผลการแก้ไข) ได้เหมือนส่วนอื่นของฟอร์ม
* **Actual Result:** กดแก้ไข → วาด Body chart → ระบบขึ้น "Saving Draft" ค้าง → ปุ่มบันทึก / ยกเลิกการแก้ไข กดไม่ได้ → บันทึกการแก้ไขทั้งฟอร์มไม่ได้

ภาพ 1 — วาด Body chart หลังปิด Visit: ขึ้นข้อความแดง "บันทึก Body Chart ไม่สำเร็จ กรุณาลองอีกครั้ง" + ปุ่ม Retry chart upload + สถานะ Saving Draft

![SBH-4459-bug-02.png](../../clips/SBH-4459%20SBH%20Dev%202026-12-15%20full/g-bug/SBH-4459-bug-02.png)

ภาพ 2 — 20 วินาทีหลังวาด: Saving Draft ค้าง · ปุ่มบันทึก / ยกเลิกการแก้ไข กดไม่ได้ + ตารางที่ควรเป็น vs ที่เกิดจริง (ป้ายแก้จาก "Expected:" เป็น "จริง:" แล้ว)

![SBH-4459-bug-03r.png](../../clips/SBH-4459%20SBH%20Dev%202026-12-15%20full/g-bug/SBH-4459-bug-03r.png)

คลิป: `clips/SBH-4459 SBH Dev 2026-12-15 full/g-bug/SBH-4459-bug-clip-BUG.webm` (5.3 MB · 74 วินาที · ไม่มีจอขาว)

2. ส่วนที่ไม่ได้กรอกไว้ก่อนปิด Visit กดแก้ไขหลังปิด Visit แล้วเพิ่ม / กรอกข้อมูลไม่ได้

* **Expected Result:** กดแก้ไขหลังปิด Visit แล้วส่วนที่ยังไม่ได้กรอก (เช่น Vital signs · Physical examination) มีช่องให้กรอก หรือกด "เพิ่มข้อมูล" ได้ เหมือนตอนก่อนปิด Visit
* **Actual Result:** แพทย์บันทึกแค่ Chief complaint + Diagnosis → ปิด Visit → กดแก้ไข → ส่วนอื่น 7 ส่วนขึ้น "ยังไม่มีรายการในส่วนนี้" ไม่มีช่องกรอก → ปุ่ม "เพิ่มข้อมูล" กดไม่ได้ → เพิ่มข้อมูลส่วนที่ลืมกรอกไม่ได้

ภาพ 3 — ก่อนปิด Visit (หน้าต่างแพทย์): ส่วน Vital signs ยังมีช่องให้กรอก · ปุ่ม เพิ่มข้อมูล กดได้

![SBH-4459-h-prep-02.png](../../clips/SBH-4459%20SBH%20Dev%202026-12-15%20full/h-prep/SBH-4459-h-prep-02.png)

ภาพ 4 — หลังปิด Visit กดแก้ไข: 7 ส่วนขึ้น "ยังไม่มีรายการในส่วนนี้" · ปุ่ม เพิ่มข้อมูล กดไม่ได้

![SBH-4459-h-bug-02.png](../../clips/SBH-4459%20SBH%20Dev%202026-12-15%20full/h-bug/SBH-4459-h-bug-02.png)

ภาพ 5 — ตารางที่ควรเป็น vs ที่เกิดจริง

![SBH-4459-h-bug-03.png](../../clips/SBH-4459%20SBH%20Dev%202026-12-15%20full/h-bug/SBH-4459-h-bug-03.png)

คลิป: `clips/SBH-4459 SBH Dev 2026-12-15 full/h-bug/SBH-4459-h-bug-clip-EMPTY.webm` (2.5 MB · 30 วินาที · ไม่มีจอขาว · รันซ้ำให้กรอบ / ตารางค้างนานขึ้น · รอบแรกเก็บที่ not-attached/h-bug-run1)

### **3. Technical Details**

* คำสั่งเก็บภาพวาด `POST /cortex-api/store/minor-procedure/body-chart-annotation` ตอบ **400** `{"error":{"class":"BadRequest","message":"Invalid attachment encounter context"}}`
* คำสั่งเก็บร่างของส่วนอื่น (`PUT clinical-form-groups/<id>/draft/occurrences/...?postCloseEdit=true`) ตอบ 200 ทุกครั้ง
* แก้ส่วนอื่นทุกส่วน (CC · Present illness · Vital signs · Body metric · Physical examination · Document upload · Diagnosis) โดยไม่แตะ Body chart → บันทึกหลังปิด Visit ได้ปกติ
* แพทย์วาด Body chart ก่อนปิด Visit → บันทึกได้ปกติ (อาการเกิดเฉพาะหลังปิด Visit)
* พบซ้ำกับผู้ป่วย AUTO 2 ราย: HN 6950081 (รอบแรกของการทดสอบกรอกครบทุกช่อง) และ HN 6950082 · VN V6912155416 · EN E6912156080 (15/12/2569 13:50)
* ข้อ 2: ผู้ป่วย AUTO HN 6950086 · VN V6912155419 · EN E6912156083 (15/12/2569 17:13) · ไม่ได้พิมพ์ / ไม่ได้กดบันทึก (รอบแรก 17:13 ไม่มีคำสั่งเขียนข้อมูลเลย · รอบที่ 2 17:17 ระบบเก็บร่างเอง `PUT …/draft?postCloseEdit=true` และขึ้นป้าย "แก้ไข" ที่ Diagnosis ทั้งที่ไม่ได้แตะ) · เห็นอาการเดียวกันกับ HN 6950080 ตอนสำรวจ 12:03
* รอบ HN 6950082 มีร่างจากการกดยกเลิก (TC-004) ค้างอยู่ก่อนวาด — รอบ HN 6950081 เกิดตั้งแต่การแก้ครั้งแรก (ยังไม่เคยกดยกเลิก ไม่มีร่างค้าง) จึงไม่ได้เกิดจากร่างค้าง

## ข้อสังเกตเพิ่ม (นอกการ์ดนี้ — ยังไม่ใส่ในการ์ด)

* หน้าอ่านอย่างเดียวของ GENERAL OPD Note ไม่แสดง Severity ของ Diagnosis ("—") และ Body chart ("-") ทั้งที่บันทึกแล้ว (ข้อมูลใน API มีค่า) — เป็นตั้งแต่ก่อนปิด Visit
