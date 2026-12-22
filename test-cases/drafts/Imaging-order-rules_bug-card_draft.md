# ร่างการ์ดบั๊ก — สั่ง Order Imaging ไม่ได้ทุกความเร่งด่วน (SBH Dev · 15 ธ.ค. 2026)

> ร่างให้ผู้ใช้ review ก่อนสร้างใน Linear · ยังไม่อัปโหลดภาพ

## ค่าการ์ด

| ช่อง | ค่า |
|---|---|
| ทีม | SBH (การ์ดใหม่ ไม่มีการ์ดแม่) |
| Template | Bug Template |
| ชื่อ | `[Bug][OPD][Order Imaging] - สั่ง X-ray / US / CT ไม่ได้ทุกความเร่งด่วน "ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้"` |
| Project | UAT#2 OPD EMR CPOE |
| Priority | High |
| Label | 🐞 BUG · VERSION 2.10.0 · For OPD Biz Sim - SBH |
| Status | Waiting for Fixing Bugs |
| Assignee | Suchat (ใส่ ID ตรง) — connector ตอนนี้เป็นบัญชี **Pearsu** ("สร้างโดย" จะเป็น Pearsu) |
| Related | SBH-4649 (Canceled · CT เพิ่มลงตะกร้าไม่ได้ ไม่มีข้อความ) · SBH-2331 (On Hold · Order ล่วงหน้า Imaging) |

## เนื้อหา

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** User1 (Super_User)
* **ผู้ป่วย:** HN 6904009 · VN V6912155411 · EN E6912156075 (Walk-in · คลินิกอายุรกรรมโรคทั่วไป)
* **เวลาที่พบ:** 15/12/2569 14:32 (ผู้ใช้) · 15:21–15:35 (Reproduce) · เคยพบแบบเดียวกัน 27/11/2569 15:20 และ 11/12/2569 15:2x

### **2. Description**

1. EMR > คำสั่งการรักษา > Order (รูปแบบเดิม) เลือกรายการ Imaging แล้วขึ้นแถบเหลือง "<หมวด> ไม่เปิดให้สั่งตรวจวันนี้หรือนัดหมายสำหรับความเร่งด่วนนี้ เปลี่ยนความเร่งด่วนก่อนสั่ง" ทุกความเร่งด่วน — สั่ง Imaging ไม่ได้เลย

* **Expected Result:** ต้องสามารถสั่ง Order Imaging และเพิ่มลงตะกร้าได้ตามปกติ
* **Actual Result:** เปลี่ยนเป็น Routine / Urgent / Emergency ก็ยังขึ้นแถบเหลืองเดิม · ปุ่ม วันนี้ / วันอื่น ถูกล็อก → กดเพิ่มลงตะกร้าขึ้น "สั่งตรวจตามเงื่อนไขนี้ไม่ได้" ไม่มีรายการเข้าตะกร้า
* **หมวดที่ลอง:** XR (`IMG0000012` CHEST · `IMG0000420` Cephalometry ดิจิทัล) · US (`IMG0000499` US : Lower abdomen/Pelvis) · CT (`IMG0000559` CT Chest without contrast) — เป็นเหมือนกันทั้ง 3 หมวด × 3 ความเร่งด่วน

![ภาพ 1](../../.cache/bug-img-order/card-1-xr-add.png) — XR CHEST (Emergency) กดเพิ่มลงตะกร้า → toast "สั่งตรวจตามเงื่อนไขนี้ไม่ได้"
![ภาพ 2](../../.cache/bug-img-order/card-2-grid.png) — XR / US / CT × Routine / Urgent / Emergency ขึ้นแถบเหลืองทุกแถว

### **Technical Details**

* หน้าจอทำตามค่าที่ API ส่งมา: `GET /cortex-api/imaging-order-rules?categoryCodes=XR` (และ US / CT) ตอบทุกความเร่งด่วน `allowToday: false` · `allowAppointment: false` · `requireSchedule: false` → **ไม่มีกฎที่อนุญาตให้สั่งเลย** (น่าจะเป็นค่าตั้งค่ากฎการสั่ง Imaging ของ SBH Dev ที่ยังไม่ได้ตั้ง / ถูกปิด)
* อ่านกฎครบทั้ง 8 หมวดของ `imaging-categories` (15/12/2569 15:42): CT · MRI · Special XR · Specific Part Scan · US · Whole Body Scan · XA · XR — **ทุกหมวด × Routine / Urgent / Emergency = `allowToday: false` · `allowAppointment: false`** (XR มี `enableAppointment: false` ด้วย)
* ข้อความแนะนำ "เปลี่ยนความเร่งด่วนก่อนสั่ง" ทำให้เข้าใจผิด เพราะไม่มีความเร่งด่วนไหนสั่งได้
* โหมด Compact: เลือกรายการแล้วเข้าตะกร้าทันทีพร้อมข้อความแดง "ข้อมูลที่ต้องระบุ: ความเร่งด่วนที่กฎอนุญาตให้สั่งตรวจรังสีรายการนี้" (ไม่ได้ทดสอบส่ง Order ต่อ)
* กดเพิ่มลงตะกร้าในรูปแบบเดิมไม่ยิง `UpsertOpdOrder`
