# ร่างการ์ด Master Data: Lab ธาลัสซีเมีย (16 ธ.ค. 2569)

- การ์ดใหม่ในทีม SBH (ไม่เป็น Sub-Issue) · Related SBH-3932 / SBH-5052
- Label: 🍄 Master Data · Masterdata · QA Module : Thalassemia · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈
  (🍄 Master Data อยู่กลุ่มเดียวกับ 🐞 BUG เลือกได้ทีละตัว → การ์ดนี้ไม่มี 🐞 BUG)
- Project [SBH] ER · Priority High · Assignee Suchat · สถานะ Todo
- สร้างผ่าน connector บัญชี Pearsu

**ชื่อ:** `[Master Data] [Lab] ตั้งรายการ Lab ธาลัสซีเมีย ให้สั่งเป็นคำสั่งธาลัสซีเมียได้ (SBH Dev / SBH Prod)`

---

## Feedback

* สั่ง Lab ธาลัสซีเมียไม่ได้ จึงสร้างข้อมูลให้ TC-023 ของ SBH-3932 (ประวัติคำสั่งธาลัสซีเมียของ HN รอง) ไม่ได้
* SBH Dev: ยังไม่มีรายการ Lab ใดตั้งเป็นธาลัสซีเมีย — Hb Typing. (30313) LAB0000402 · LAB0001234 · LAB0001345 · PCR Alpha thal 1 / 2 (LAB0000298 / 0299) · PCR for B thal (LAB0000368) ได้ `isThalassemia: false` ทุกตัว
* SBH Prod: ระบบยังไม่มีข้อมูลธาลัสซีเมียของรายการ Lab (graphql `SearchOrderItems` ตอบ `Cannot query field "isThalassemia" on type "Lab"`) → ต้องรอรุ่นที่รองรับขึ้น Prod ก่อน จึงตั้งค่าได้
* Dev-X ใช้ SBHLAB402 Hb Typing. (30313) ที่ตั้งเป็นธาลัสซีเมียแล้ว · สั่งแล้วมีส่วน "รายละเอียดสิ่งส่งตรวจธาลัสซีเมีย" และขึ้นในเมนูประวัติคำสั่งธาลัสซีเมีย

## Scope

* Master รายการ Lab ธาลัสซีเมียของ SBH Dev และ SBH Prod

## Proposed Solution

1. ให้ รพ. / BA ยืนยันรายการ Lab ที่เป็นธาลัสซีเมีย (อย่างน้อย Hb Typing. (30313))
2. ตั้งรายการที่ยืนยันเป็น Lab ธาลัสซีเมียบน SBH Dev
3. SBH Prod: ตั้งค่าเดียวกันหลังรุ่นที่รองรับธาลัสซีเมียขึ้น Prod
4. QA ทดสอบ TC-023 ของ SBH-3932 ซ้ำ

---

## ปรับการ์ด SBH-5052 (ถ้าเลือก)

* ลบข้อ 2 (สั่ง Lab ธาลัสซีเมียไม่ได้) + บรรทัด "ข้อ 2" ใน Technical Details → เลขข้อ 3 เป็นข้อ 2
* ชื่อการ์ดเอา "สั่ง Lab ธาลัสซีเมียไม่ได้" ออก · Environment เป็น "SBH Prod (ข้อ 1) · SBH Dev (ข้อ 2)"
* เพิ่มบรรทัด "เรื่อง Lab ธาลัสซีเมียแยกไปการ์ด Master Data <เลขการ์ดใหม่>"
