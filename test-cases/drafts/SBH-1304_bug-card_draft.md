# ร่างการ์ดบั๊ก — SBH-1304 (เปิดแล้ว = SBH-5566 · 23 ธ.ค. 2026)

| ช่อง | ค่าที่เสนอ |
|---|---|
| แบบ | Sub-Issue ใต้ SBH-1304 |
| ชื่อ | `[Bug][Pharmacy][ใบยา] - หมายเหตุยาที่แพทย์สั่งหายหลังห้องยาสร้างใบยา` |
| Project | UAT#2 OPD EMR CPOE (ตามการ์ดแม่) · ไม่ใส่ Milestone |
| Priority | High |
| Label | 🐞 BUG · VERSION 2.10.0 · For OPD Biz Sim - SBH |
| Assignee | Suchat |
| Status | Waiting for Fixing Bugs |

---

### **1. Environment & Context**

* **URL/Environment:** SBH Dev
* **User Account:** User1

### **2. Description**

1. หมายเหตุที่แพทย์กรอกตอนสั่งยา หายหลังห้องยากด "สร้างใบยา"

* **Expected Result:** หมายเหตุติดไปกับใบยา และแสดงในคอลัมน์ "หมายเหตุ" ของใบยาและประวัติใบยา
* **Actual Result:** Order รอยืนยันยังแสดงหมายเหตุ แต่ใบยาที่สร้างแล้วช่องหมายเหตุว่าง และประวัติใบยาแสดง "-"

![แพทย์กรอกหมายเหตุ](../../.cache/1304/bug/bug-1-order.png)

![ห้องยาเห็นหมายเหตุที่ Order รอยืนยัน](../../.cache/1304/bug/bug-2-pending.png)

![ใบยาที่สร้างแล้วหมายเหตุว่าง](../../.cache/1304/bug/bug-3-created.png)

![ประวัติใบยาแสดง -](../../.cache/1304/bug/bug-4-history.png)

### **Steps to Reproduce**

1. เปิด Visit ของผู้ป่วย > คำสั่งการรักษา > เลือก PARACETAMOL 500 MG TABLET > กรอก "หมายเหตุ" > เพิ่มลงตะกร้า > ส่งคำสั่ง
2. ห้องยา > Order รอยืนยัน > เลือกผู้ป่วย > ชี้ไอคอนในคอลัมน์ "หมายเหตุ" (เห็นข้อความ)
3. กด "สร้างใบยา" แล้วดูคอลัมน์ "หมายเหตุ" ของใบยา (ว่าง)
4. หลังจ่ายยาแล้ว คลิกชื่อยา > เลือกใบยานั้นในประวัติใบยา (คอลัมน์ "หมายเหตุ" เป็น "-")

### **Technical Details**

* ตอนสั่งยา หน้าเว็บส่งข้อความในฟิลด์ `remark` ของ mutation `UpsertOpdOrder`
* `GET /cortex-api/prescriptions/691223-01011` ได้ `medications[0].remark = null` ส่วน `additionalDirectionDescription` มีค่าครบ
* ใบยา 691223-01007 (HN 6950211) และ 691223-01009 (HN 6950215) ได้ `remark = null` เหมือนกัน
* ผู้ป่วยทดสอบ HN 6950215 · VN V6912235596 · EN E6912236315
* ยังไม่ได้ตรวจ: Dev-X / SBH Prod · กรณีเภสัชกรแก้รายการยาแล้วใส่หมายเหตุเอง · ต้นเหตุในโค้ด
* พบจาก TC-SBH-1304-008 (SBH-5501)
