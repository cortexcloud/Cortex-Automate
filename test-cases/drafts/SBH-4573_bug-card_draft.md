# การ์ดบั๊ก — SBH-4573 (SBH Dev 21 ธ.ค. 2026 · **สร้างแล้ว: A = SBH-5282 · B = Comment ใน SBH-4720** · ห้ามสร้าง / ลงซ้ำ)

เรื่องนอกการ์ดที่พบระหว่างทดสอบ 2 เรื่อง (ผู้ใช้สั่ง 21 ธ.ค. "เปิดการ์ดบั๊ก · ร่างให้ review ก่อน")

| # | เรื่อง | การ์ดเดิม | ข้อเสนอ |
|---|---|---|---|
| A | หน้าต่าง "เอกสารประกอบยา" เปิดไฟล์ PDF ไม่ได้ ขึ้น "ไม่พบเอกสาร" (404) จึงไม่มีปุ่มพิมพ์ | ค้นแล้วไม่พบ (`เอกสารประกอบยา` · 21 ธ.ค.) | **เปิดการ์ดใหม่** (ร่างด้านล่าง) |
| B | แถบเหลือง "ไม่สามารถเปิดการทบทวนคู่ยาได้ …" บนหน้าใบยา | **มีแล้ว SBH-4720** (เปิด 4 ธ.ค. จาก SBH Prod · Waiting for Fixing Bugs) | **ไม่เปิดใหม่** — ลง Comment ใน SBH-4720 ว่าพบบน SBH Dev ด้วย (ร่างด้านล่าง) |

> การ์ด A: แบบ 2 Sub-Issue ใต้ SBH-4573 (แบบเดียวกับ SBH-5273) · Bug Template · Project UAT#2 OPD EMR CPOE (ตามการ์ดแม่) · Priority High
> Labels: 🐞 BUG · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · Assignee: Suchat · สถานะ Waiting for Fixing Bugs · การ์ดแม่ไม่แตะ
> connector Linear session นี้ = บัญชี Suchat (ช่อง "สร้างโดย" จะเป็น Suchat) · ภาพ / คลิปใช้ไฟล์ที่อัปโหลดให้ TC-003 / 004 / 026 แล้ว

---

## A. การ์ดใหม่

**ชื่อการ์ด:** `[Bug][Pharmacy][CPOE][จ2] - หน้าต่างเอกสารประกอบยาเปิดไฟล์เอกสารไม่ได้ ขึ้น "ไม่พบเอกสาร" พิมพ์เอกสาร จ2 ไม่ได้`

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** user1 (Super_User)

### **2. Description**

1. กด Icon เอกสาร จ2 แล้วหน้าต่าง "เอกสารประกอบยา" แสดงรายการเอกสาร แต่เปิดไฟล์ไม่ได้ ขึ้น "ไม่พบเอกสาร" จึงไม่มีปุ่มให้พิมพ์

* **Expected Result:** เลือกเอกสารแล้วแสดงไฟล์เอกสารและพิมพ์ได้ (Expected ของ TC-003 / 004 / 026 ใน `SBH-4573`)
* **Actual Result:** หน้า Order (มุมมองไม่ขยาย / ขยาย) หรือ Physician Order IPD → กด Icon เอกสาร จ2 ที่ยา MED0000247 → หน้าต่าง "เอกสารประกอบยา" แสดงรายการ "ข้อบ่งใช้ invasive fungal infection ในผู้ป่วยที่ไม่สามารถทนต่อยา conventional Amphotericin" → ฝั่งแสดงไฟล์ขึ้น "ไม่พบเอกสาร" → ไม่มีปุ่มพิมพ์

ขั้นตอน: เปิดผู้ป่วย OPD → หน้า Order → เพิ่มยา MED0000247 liposomal AMPHOTERICIN B 50 MG (UC) → กด Icon เอกสาร จ2 (ผู้ป่วยทดสอบ AUTO HN 6950128 · VN V6912215484 · IPD: HN 6950141 · AN 6900049)

หน้า Order มุมมองไม่ขยาย (TC-003)

![SBH-4573-TC003-02.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/ecc76ff8-42a1-4b89-9913-23cd74eb9a0c/44b20a92-194e-4bdb-a150-dcec10c4ca5b)

หน้า Order มุมมองขยาย (TC-004)

![SBH-4573-TC004-02.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/96e7c5c5-2ba1-4e32-8340-1ef8d93c9bb6/e022a194-6242-46ec-aaf7-078fc8059796)

Physician Order IPD (TC-026)

![SBH-4573-TC026-02.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/ebaf0c67-9ec6-4119-8941-967ac8cb479f/23c8ed09-457b-4bcb-a3a1-979d56b34eed)

![SBH-4573-TC003-clip-SBHDev.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/f908bb5e-2b59-4782-a059-676934c66321/fa282ddc-c930-4a05-8ead-0af60c216b91)

### **3. Technical Details**

* เลือกเอกสารแล้วแอปเรียก `GET /cortex-api/medications/documents/file?path=medication-master-documents/liposomal/3.1 ข้อบ่งใช้ … Amphotericin.pdf` ได้ **404** ทั้ง 3 หน้าจอ
* รายการเอกสารผูกกับยา MED0000247 ใน Medication Master (ทะเบียนยามีชื่อเอกสาร) แต่ไฟล์ PDF ตามที่อยู่นั้นไม่มีบน SBH Dev — อาจเป็นข้อมูลไฟล์ของ SBH Dev ไม่ครบ ไม่ใช่โค้ดหน้าจอ (ขอ Dev ยืนยัน)
* บน SBH Dev ยาที่ติด flag จ2 มีตัวเดียว (MED0000247 ตั้งให้ใช้ทดสอบ · flag ใช้ได้หลัง Dev แก้ backend 21 ธ.ค.)

---

## B. Comment ใน SBH-4720 (การ์ดเดิม — ไม่เปิดใหม่)

**Note : พบบน SBH Dev ด้วย (21/12/2569 · ระหว่างทดสอบ SBH-4573)**

* Env: SBH Dev · บัญชี user1
* หน้าใบยา OPD ขึ้นแถบเหลือง "ไม่สามารถเปิดการทบทวนคู่ยาได้ กรุณารีเฟรชและตรวจสอบคำสั่งยา ข้อมูลทบทวน และหลักฐานใบยา" ทุกสถานะที่เปิดดู: ใบรอจ่าย · จ่ายยาแล้ว · ยกเลิกใบยา · จ่ายยาต่อได้ตามปกติ
* ผู้ป่วยทดสอบ: HN 6950128 ใบยา 691221-01004 (รอจ่าย / จ่ายแล้ว) · HN 6950129 ใบยา 691221-01001 (ยกเลิก)

ใบรอจ่าย

![SBH-4573-TC015-01.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/9dbae388-edfc-4acd-843c-7ee56e616c3a/144d0745-fb0e-4f13-822c-744335a0feaf)

ใบยาจ่ายแล้ว

![SBH-4573-TC017-01.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/2c7f0679-43df-4c84-a87e-588c756b4965/f6e165ed-d23a-4767-a96b-682d614eff17)

ใบยายกเลิก

![SBH-4573-TC024-01.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/f636a3d1-9c5f-4346-9bd1-212db9db49e9/51de4fae-8d86-479a-8f0d-3094b46d50a5)
