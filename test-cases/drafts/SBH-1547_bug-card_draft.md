# ร่างการ์ดบั๊ก — ใบนัดภาษาไทยไม่แสดงหัตถการ (จาก Retest SBH-1547 บน SBH Dev 15/12/2569)

## ค่าการ์ด

| ช่อง | ค่า (เสนอ) |
|---|---|
| ชื่อ | `[Bug][EMR][Appointment Slip] - ใบนัดภาษาไทยไม่แสดงรายการหัตถการ (Procedure) ที่สั่งในนัด` |
| ทีม / โปรเจกต์ | SBH Project · UAT#2 OPD EMR CPOE (ตามการ์ดแม่) |
| ที่อยู่ | Sub-Issue ใต้ SBH-1547 **หรือ** การ์ดใหม่ + Related SBH-1547 (ถามผู้ใช้) |
| Template | Bug Template |
| Priority | High |
| Label | 🐞 BUG · For OPD Biz Sim - SBH · VERSION 2.10.0 |
| Assignee | Suchat (ID ac7ed47a-b74d-4a54-992f-5d09acad47f2) |
| สถานะ | Waiting for Fixing Bugs |
| Related | SBH-1547 (ถ้าไม่เป็น Sub-Issue) · SBH-4555 (ใบนัด APT-001) |
| ภาพ / คลิป | ใช้ assetUrl เดิมของ TC-002 (SBH-4913) / TC-004 (SBH-4915) |

## เนื้อหา

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev (ไฟล์แอป index-Dr6VfabC.js)
* **User Account:** User1 (ดร. วิชัย เอื้อเฟื้อ)
* **Test Case:** TC-SBH-1547-002 (SBH-4913) · TC-SBH-1547-004 (SBH-4915)

### **2. Description**

1. ใบนัดภาษาไทยไม่แสดงหัตถการที่สั่งไว้ในนัด

* **Expected Result:** ใบนัดแสดงหมวด Procedure (หัตถการ) พร้อมรหัส ชื่อหัตถการ และวันที่ทำ เช่น [ACT0005224] ECG (Electrocardiography)
* **Actual Result:** สร้างนัด + Order หัตถการ ECG → ประวัติการนัดหมาย → ติ๊กนัด → พิมพ์ที่เลือก → พิมพ์แยกใบต่อรายการ (TH) → ใบนัดไม่แสดงหัตถการ
  * นัดที่มีแค่หัตถการ: ไม่มีส่วน "รายการที่สั่ง / รายละเอียด" เลย
  * นัดที่มี Lab + หัตถการ: แสดงเฉพาะหมวด Lab ไม่มีหมวด Procedure

นัด A (มีแค่หัตถการ ECG) — ใบนัดไม่มีส่วนรายการที่สั่ง

![SBH-1547-13-TC002-slip-no-procedure.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/69abcde3-31e2-4c66-a597-7d0ad5f2478e/1e395830-2f6e-48be-bfc8-3be98c934719)

นัด B (Lab + หัตถการ ECG) — ใบนัดมีแค่หมวด Lab

![SBH-1547-15-TC004-slip-lab-only.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/52c7b56b-317c-434a-9b25-368e8427163a/684d56b9-b321-41c3-8b86-c0e303105e8e)

(ตารางทางซ้ายของภาพเป็นตารางเทียบค่าที่สคริปต์ทดสอบวาดซ้อน ไม่ใช่หน้าจอระบบ)

คลิป

![SBH-1547-clip-TC-002.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/40d069f2-9967-4c10-a14f-cef3ee503968/7bf7ccdf-d5b1-499e-a595-2497b7e4fc34)

![SBH-1547-clip-TC-004.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/6f34bf7b-0eb2-48ed-b398-1f85132196d9/45868a20-4fd3-409b-8d4a-1f190f6cf8ab)

### **3. Technical Details**

* ผู้ป่วยทดสอบ HN 6950084 · นัด A `e6f40472-c4e2-4d12-86f5-905d446fd536` (22/12/2569) · นัด B `ae64ae41-bf1e-4922-b729-59d833226208` (23/12/2569)
* ข้อมูลหัตถการบันทึกติด: `GET /cortex-api/patient-appointment-orders?hn=6950084&appointmentIds[]=…` คืน Order `orderType: ACTIVITY` ของทั้ง 2 นัด (นัด B มี `LAB` + `ACTIVITY`)
* หน้าเว็บส่งหัตถการไปสร้างใบนัดครบ: `POST /cortex-api/documents/generate` (`formTemplateId: default_appointment_slip`) ของนัด B มี
  * `labOrders`: `[LAB0000108] Urine Glucose (Random) (32203)`
  * `activityOrders`: `[ACT0005224] ECG (Electrocardiography)` · `price: "180.00"` · `performDate: 23/12/2569`
  * `orderCategoryLabels`: `{ lab: ห้องปฏิบัติการ, imaging: รังสี, activity: หัตถการ }`
* แต่ PDF ที่ได้แสดงเฉพาะ `labOrders` → จุดที่หัตถการหายน่าจะอยู่ที่ template `default_appointment_slip` (ไม่ render `activityOrders`)
* ข้อสังเกตเพิ่ม: รายการ Lab บนใบนัดช่อง "ราคา :" ว่าง (`totalPrice: null`)
