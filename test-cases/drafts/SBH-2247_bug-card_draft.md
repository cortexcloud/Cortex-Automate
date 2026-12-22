# ร่างการ์ดบั๊ก SBH-2247 (ชื่อแท็บ ใบจ่าย / จ่ายยาแล้ว)

ร่าง 16 ธ.ค. 2026 · จาก TC-003 (SBH-4949) / TC-004 (SBH-4950) Failed บน SBH Dev

## ค่าการ์ด

| ช่อง | ค่า |
|---|---|
| แบบ | 2 — Sub-Issue ใต้ SBH-2247 |
| Template | Bug Template (ทีม SBH) |
| ชื่อ | [Bug][Pharmacy][Work Area ห้องผสมยา] - แท็บ "ใบจ่าย / จ่ายยาแล้ว" แสดงชื่อเป็น "ใบยารอจ่าย / ใบยาจ่ายแล้ว" ทั้งห้องยากลางและห้องผสมยา |
| Project | UAT#3 Cashier, Pharmacy, Queue (ตามการ์ดแม่) |
| Priority | High |
| Label | 🐞 BUG · VERSION 2.10.0 · For OPD Biz Sim - SBH |
| Assignee | Suchat |
| สถานะ | Waiting for Fixing Bugs |
| Related | SBH-2869 (งาน dev ของแท็บ) |
| การ์ดแม่ | ไม่แตะ |

## เนื้อหา

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** User1

### **2. Description**

1. หน้า ห้องยา › จัดรายการสั่งยา ชื่อแท็บที่ใช้ร่วมกันของทั้ง 2 Work Area ไม่ตรงการ์ด

* **Expected Result:** แท็บใช้ชื่อตามการ์ด — ห้องยากลาง: Order รอยืนยัน → ใบยารอจัด → ใบยาจัดแล้ว → **ใบจ่าย** → **จ่ายยาแล้ว** · ห้องผสมยา: Order รอยืนยัน → ใบยารอจัด → ใบยารอผสม → ใบยาผสมแล้ว → **ใบจ่าย** → **จ่ายยาแล้ว**
* **Actual Result:** เลือก Work Area ห้องยากลาง / ห้องผสมยา → แท็บแสดงชื่อ **"ใบยารอจ่าย"** และ **"ใบยาจ่ายแล้ว"** (ลำดับแท็บและแท็บอื่นตรงการ์ด)

ห้องยากลาง (แถวแดงในตารางเทียบ = ชื่อที่ไม่ตรง)

![SBH-2247-TC-003-01.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/cbad40dc-0cdd-411f-b982-69f6be8eac95/bee76efe-4561-4e32-a2a9-1e437ecaf7f8)

ห้องผสมยา

![SBH-2247-TC-004-01.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/42750b57-76f1-44c0-b39f-2991d657447e/193f3e6e-168d-4c05-9aad-c8039fe75f81)

### Technical Details

* แท็บทั้งหมดบนจอ (SBH Dev 16 ธ.ค. 2569)
  * ห้องยากลาง: Order รอยืนยัน · ใบยารอจัด · ใบยาจัดแล้ว · ใบยารอจ่าย · ใบยาจ่ายแล้ว · ยกเลิกใบยา · ยาไปรษณีย์ · Order เติมยา · ใบกลับมาซื้อยา
  * ห้องผสมยา: Order รอยืนยัน · ใบยารอจัด · ใบยารอผสม · ใบยาผสมแล้ว · ใบยารอจ่าย · ใบยาจ่ายแล้ว · ยกเลิกใบยา
* การ์ด SBH-2247 (Background · To-be · Requirement 2 · Business Rule 5 · AC 7) ใช้ชื่อ "ใบจ่าย / จ่ายยาแล้ว" ตลอด
* งาน dev SBH-2869 เขียน Scope ว่าใช้ชื่อตาม HTML mock "ใบยารอจ่าย · ใบยาจ่ายแล้ว" และเปลี่ยนชื่อแท็บของห้องยากลางด้วย (renames central tabs too) — ชื่อจึงต่างจากการ์ด requirement
* อ้างอิง TC-SBH-2247-003 (SBH-4949) / 004 (SBH-4950) · คลิปอยู่ใน TC ทั้ง 2 ใบ
