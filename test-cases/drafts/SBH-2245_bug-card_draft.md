# ร่างการ์ดบั๊ก SBH-2245 TC-018 (SBH Dev 15 ธ.ค. 2569)

ตั้งค่า (ตามการ์ดบั๊ก OPD ใบล่าสุด SBH-5039 / 4848)

- แบบ 2: Sub-Issue ใต้ SBH-2245 · Template `Bug Template` · ทีม SBH Project · Project ตามการ์ดแม่ `UAT#3 Cashier, Pharmacy, Queue`
- Priority High · Labels `🐞 BUG` + `VERSION 2.10.0` + `For OPD Biz Sim - SBH` · สถานะ `Waiting for Fixing Bugs`
- Assignee Suchat Chancherngsilapakul · Related SBH-4900 (TC-018)
- connector ตอนนี้เป็นบัญชี **Pearsu Kaeomanee** ("สร้างโดย" จะเป็นชื่อนี้)
- ภาพ / คลิปใช้ไฟล์เดิมที่อัปโหลดให้ TC-018 แล้ว (ไม่อัปโหลดซ้ำ)
- การ์ดแม่ไม่แตะสถานะ

---

**ชื่อ:** `[Bug][CPOE][Compound] - แก้ปริมาณสารน้ำผสมยาแล้วชื่อสูตรยาผสมไม่ถูกเคลียร์เป็น Custom`

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev (ไฟล์แอป index-Dr6VfabC.js)
* **User Account:** User1
* **Test Case:** TC-SBH-2245-018 (SBH-4900)

### **2. Description**

1. แก้ปริมาณผสมของสารน้ำผสมยาให้ต่างจาก Default ของสูตร แล้วชื่อสูตรยาผสมยังคงเดิม

* **Expected Result:** แก้ปริมาณผสมของส่วนประกอบแล้ว ชื่อสูตรยาผสม + Preset ถูกเคลียร์ Order เป็น Custom (ตาม Decision 2026-10-07 ในการ์ดแม่)
* **Actual Result:** เลือกยา [MED0000316] → เปิดยาผสม → เลือกสูตร FLUOROURACIL Test 1 → แก้ปริมาณสารน้ำ 500 → 150 mL → ชื่อสูตรยังคงเดิม
  * ชื่อสูตรยาผสม: ยังเป็น "FLUOROURACIL Test 1" / ควรว่าง (Custom)
  * Preset สูตรยาผสม: ยังเลือก "FLUOROURACIL Test 1" / ควรว่าง

หลังแก้ปริมาณสารน้ำเป็น 150 mL — ชื่อสูตรยังเป็น FLUOROURACIL Test 1

![SBH-2245-TC018-1.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/e7afd736-0b7a-405c-99d9-78e9a74f140f/1e7e4eb3-54f4-4cd6-9d09-d43ff8b0d58b)

(ตารางทางขวาของภาพเป็นตารางเทียบค่าที่สคริปต์ทดสอบวาดซ้อน ไม่ใช่หน้าจอระบบ)

คลิป

![SBH-2245-TC018.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/134dfc6f-f40f-4040-86a4-cd46630d2b88/9518f1ac-b043-46a6-a936-e11a8b3d1eab)

### **3. Technical Details**

* สูตร FML-000001 "FLUOROURACIL Test 1": ยาหลัก MED0000316 · สารน้ำ MED0002333 NSS ขวดพลาสติก 500 ML Default 500 mL · ไม่มียารอง
* การแก้แบบอื่นเคลียร์ชื่อสูตรได้ตามคาด: เพิ่ม / ลบยารอง (TC-008 / 009) · เปลี่ยนสารน้ำเป็นยาตัวอื่น (TC-017 / 019) — ไม่เคลียร์เฉพาะการแก้ปริมาณ
* Decision 2026-10-07 ในการ์ดแม่: แก้ Product, Quantity หรือ Unit ของ Component ใดก็ตาม → เคลียร์ Formula เป็น Custom (แทน AC6 / BR3 เดิมที่ให้คงชื่อ)
* ยังไม่ได้ตรวจ: แก้หน่วยของสารน้ำ · แก้ปริมาณ / หน่วยของตัวยาหลัก
* ผู้ป่วยทดสอบ HN 6950079 · ไม่ได้ส่งคำสั่ง (ทดสอบถึงหน้าฟอร์มยาผสมเท่านั้น)
