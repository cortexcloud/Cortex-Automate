# ร่างการ์ดบั๊กจาก SBH-2246 (ตั้งสูตรยาผสม) — SBH Dev 15 ธ.ค. 2569

สถานะ: **สร้างแล้ว 15 ธ.ค. 2569** — การ์ดที่ 1 = SBH-5047 · การ์ดที่ 2 = SBH-5048 (ห้ามสร้างซ้ำ)

ค่าที่จะใช้ (ตามการ์ดบั๊กล่าสุด SBH-4848 — ขอยืนยัน):
- แบบ 2 Sub-Issue ใต้ SBH-2246 · Template `Bug Template` ทีม SBH · Project `UAT#3 Cashier, Pharmacy, Queue` (ตามการ์ดแม่)
- Priority High · Label `🐞 BUG` + `VERSION 2.10.0` + `For OPD Biz Sim - SBH`
- Assignee Suchat · สถานะ `Waiting for Fixing Bugs` · connector บัญชี Pearsu
- ภาพ / คลิปใช้ assetUrl ที่อัปโหลดให้ TC แล้ว (ไม่อัปโหลดซ้ำ)

---

## การ์ดที่ 1

**ชื่อ:** `[Bug][Pharmacy][สูตรยาผสม] - ปริมาณผสมของสารน้ำใส่ 0 / ติดลบ ระบบแก้เป็น 0.0001 แล้วบันทึกสูตรได้`

```markdown
### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** User1

### **2. Description**

1. ช่องปริมาณผสมของสารน้ำ (Vehicle) ใส่ 0 หรือค่าติดลบ แล้วบันทึกสูตรยาผสมได้

* **Expected Result:** ปริมาณผสม 0 / ติดลบ ต้องบันทึกไม่ได้ และแจ้งให้ระบุปริมาณมากกว่า 0 (แบบเดียวกับกรณีช่องว่าง)
* **Actual Result:** พิมพ์ 0 หรือ -100 → ออกจากช่อง ค่าเปลี่ยนเป็น 0.0001 เองโดยไม่แจ้ง → กดบันทึก → "บันทึกสูตรยาแล้ว" ได้สูตร FML-000010 / FML-000011 ปริมาณ 0.0001 mL

<ภาพ TC027-1-before-save.png — พิมพ์ 0 แสดง 0.0001>
<ภาพ TC027-2-toast.png — บันทึกสูตรยาแล้ว>
<คลิป TC028-clip.webm>

### Technical Details

* POST `/cortex-api/compound-recipe-templates/with-initial-version` ตอบ 201 · ส่วนประกอบ VEHICLE `volumeMl = 0.0001`
* ช่อง `input[role=spinbutton]` มี `aria-valuemin = 0.0001` — ระบบปัดค่าต่ำกว่าขั้นต่ำขึ้นเป็น 0.0001 แทนการแจ้งเตือน
* กรณีช่องว่าง (TC-026) ระบบกันได้: แจ้ง "เลือกสารน้ำ ระบุปริมาณ และกำหนดค่าเริ่มต้นหนึ่งรายการ" + ใต้ช่อง "กรุณาระบุปริมาณมากกว่า 0 mL"
* อ้างอิง TC-SBH-2246-027 (SBH-5002) / 028 (SBH-5003) · สูตรทดสอบ FML-000010 / 000011 ปิดใช้งานแล้ว
```

---

## การ์ดที่ 2

**ชื่อ:** `[Bug][Pharmacy][ทะเบียนยา] - กดบันทึกจากหน้าแก้ไขทะเบียนยา หมายเหตุยาเดิมถูกลบ`

```markdown
### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** User1

### **2. Description**

1. แก้ทะเบียนยาเฉพาะสวิตช์ "สามารถใช้เป็นยาผสม" แล้วกดบันทึก หมายเหตุยา (medicationNote) เดิมหายทั้งข้อความ

* **Expected Result:** บันทึกแล้วค่าที่ไม่ได้แก้ต้องคงเดิม โดยเฉพาะหมายเหตุยา
* **Actual Result:** DEXAMETHASONE 5 MG/ML 1 ML (MED0000756) หมายเหตุยาเดิม 678 ตัวอักษร (ขนาดยาในเด็ก ภาวะ ICP …) กลายเป็นว่างหลังบันทึก

### Technical Details

* ขั้นตอน: ผู้ดูแลระบบ > ข้อมูลสินค้า > ทะเบียนยา > ค้น MED0000756 > แก้ไข > การใช้ยา › การตั้งค่ายาผสม > เปิดสวิตช์ > บันทึก (PUT `/cortex-api/medications/46661` 200)
* `GET /cortex-api/medications/46661` ก่อน / หลังบันทึก — ค่าที่เปลี่ยนนอกจาก `compoundable` false → true:
  * `medicationNote`: ข้อความ 678 ตัวอักษร → `null`
  * `requireNEDReason`: false → `null`
  * `targetDiagnosisCode`: [] → `null` · `synonyms`: null → "" · `atc.name` เติม "dexamethasone" · `injectionData` / `orderAuthorizationPolicy` เติมค่าตั้งต้น
* หน้าแก้ไขที่เปิดอยู่ไม่แสดงข้อความหมายเหตุยาในหน้า → ผู้ใช้มองไม่เห็นว่าข้อมูลจะหาย
* ยาที่บันทึกในรอบเดียวกันแต่หมายเหตุว่างอยู่แล้ว (medtest0000001 · MED0001198 · MED0000745) ไม่เห็นผลกระทบ
* ยังไม่คืนค่าหมายเหตุของ MED0000756 (ผู้ใช้สั่ง "ปล่อยไว้ แจ้งในผล / การ์ดบั๊ก") · ค่าก่อน / หลังเก็บที่ `.cache/2246/30-46661-before.json` / `31-46661-after.json`
```

หมายเหตุ: การ์ดนี้ไม่มีภาพหน้าจอ (หลักฐานเป็นค่าจาก API ก่อน / หลัง) — ถ้าต้องการภาพ ทำตารางเทียบก่อน / หลังเป็นภาพได้
