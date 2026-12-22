# ร่างการ์ดบั๊ก SBH-1180 (16 ธ.ค. 2026 · SBH Dev)

ตั้งค่า (ตามการ์ดบั๊ก OPD ล่าสุด เช่น SBH-5068 / SBH-5039)

| ช่อง | ค่า |
|---|---|
| แบบ | Sub-Issue ใต้ SBH-1180 (ผู้ใช้เลือก "Sub-Issue ใบเดียว 3 ข้อ") |
| Template | Bug Template (ทีม SBH) |
| Project | UAT#2 OPD EMR CPOE (ตามการ์ดแม่ · ไม่มี Milestone) |
| Priority | High |
| Labels | 🐞 BUG · VERSION 2.10.0 · For OPD Biz Sim - SBH |
| Assignee | Suchat (ใส่ ID — connector เป็นบัญชี Suticha M.) |
| สถานะ | Waiting for Fixing Bugs |
| การ์ดแม่ | ไม่แตะ |

ชื่อการ์ด

`[Bug][CPOE][Inactive / Stock] - Remed / Refill ยา Inactive แจ้งเตือนไม่มีชื่อยาและยา Active ไม่ถูกสั่งไปด้วย · ยาคลังเหลือ 0 ยังสั่งได้`

---

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Dev
* **User Account:** User1

### **2. Description**

1. Remed / Refill ยาที่เป็น Inactive แล้วแจ้งเตือนไม่มีชื่อยา (`TC-SBH-1180-005` · `009` · `007` · AC 3)

* **Expected Result:** แสดง Alert ว่าไม่สามารถสั่งยาได้ พร้อมชื่อยาที่ Inactive ทุกตัวในครั้งเดียว
* **Actual Result:** Remed CLINDAVID-300 (Inactive) → กด Confirm → แจ้งเตือน "เกิดข้อผิดพลาดในระบบ" + "ต้องตรวจสอบผลการบันทึกยา…" ไม่มีชื่อยา และหน้าต่าง Remed ค้าง · Remed 2 ตัว (CLINDAVID + GPO-L-ONE) ได้แบบเดียวกัน · Refill รอบที่มี CLINDAVID → กด "สร้างใบยา" → "เกิดข้อผิดพลาดในระบบ" ไม่มีชื่อยา

![SBH-1180-TC-005-03.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/bb7607ff-79f1-4e8f-96eb-770b92d1acdc/2dac8725-f0f0-457e-bf2a-a69a7aab06cf)

![SBH-1180-TC-009-03.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/d9047379-e882-4773-8e77-423a90c6ff10/aa5371d2-f7bc-4542-af30-3d91e7eef828)

![SBH-1180-TC-007-03.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/907ead27-f349-4eb7-8874-ebcf041e08e1/09a3a11d-5344-4af3-b1de-81403cd92786)

![SBH-1180-TC-005-clip.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/49971c3c-987f-4f1f-b2b3-c2fcbbf99aac/5c26df6c-70ea-4fdb-b684-84fcd51aa9ba)

2. Remed / Refill ที่มีทั้งยา Active และยา Inactive แล้วยา Active ไม่ถูกเพิ่มไปด้วย (`TC-SBH-1180-001` · `002` · AC 4)

* **Expected Result:** ยา Active ถูกเพิ่มเข้า Order / ใบยารอบเติมยาตามปกติ เฉพาะยา Inactive ที่ไม่ถูกเพิ่ม
* **Actual Result:** Remed PARACETAMOL + CLINDAVID → ทั้งชุดล้ม PARACETAMOL ไม่เข้าตะกร้า · Refill รอบที่มี PARACETAMOL + CLINDAVID → หน้าต่างยืนยันไม่เตือน → กด "สร้างใบยา" ได้ 500 ใบยาไม่ถูกสร้างทั้งใบ

![SBH-1180-TC-001-02.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/f6ecf7c9-c2e4-4a69-8019-0518715b9da3/676a6217-3f43-4d59-b2a8-89737b6d36f9)

![SBH-1180-TC-001-05.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/33e221af-7ff5-4acd-a729-57db4e2c8bc7/08c1fe01-ebbf-4235-9714-be7980623b03)

![SBH-1180-TC-002-02.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/e13e6108-6f08-470c-91d9-5db8f3040613/d3805752-9701-44a9-bc2b-eaa5fe63ecba)

![SBH-1180-TC-002-03.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/06824af1-3bd9-40c1-aeaf-11f38345fcf3/5861a8a8-1d05-4605-9a48-db83b3205e06)

![SBH-1180-TC-001-clip.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/e560b2b0-2a00-41cc-b2c5-c8baed6b1645/2e29764b-84e2-4194-9684-ac2200fd5170)

![SBH-1180-TC-002-clip.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/663d8ad3-868e-4a3e-9af2-690d36db95fc/7ce99dd6-3695-469a-9126-bae8bb47e5da)

3. ยาคลังเหลือ 0 ยังสั่งยาตามปกติและ Remed ได้ (`TC-SBH-1180-004` · `006` · ตาราง Trigger แถว "หมด stock")

* **Expected Result:** สั่งยาที่คลังเหลือ 0 ไม่ได้ (ค้นไม่พบ หรือแสดง Alert พร้อมชื่อยา) และยาไม่ถูกเพิ่มเข้า Order
* **Actual Result:** สั่งยาปกติ PATBLU (คงเหลือ 0) → ค้นเจอ กด "เพิ่มลงตะกร้า" ได้ มีแค่ "คงเหลือ 0" สีแดง · Remed PATBLU 93 → "เพิ่ม/แก้ไข Order สำเร็จ" และส่งคำสั่งได้ (Refill ยาคลัง 0 กันได้ถูกต้อง — `TC-SBH-1180-008` ผ่าน)

![SBH-1180-TC-004-03.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/4b501240-f8d7-44a4-adfe-483a0571c17e/cd8ebc67-8b71-46b3-a209-ea78f4078e1e)

![SBH-1180-TC-006-03.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/52120a8d-d2fd-4b78-819a-2dafb393ffe0/590a0fa0-390c-4a92-8b42-4c7b2ae8b72b)

![SBH-1180-TC-006-04.png](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/1720214d-0033-4538-89c8-d6f863c15f21/87f03c90-22f2-495f-92c6-b78b05618bfd)

![SBH-1180-TC-004-clip.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/69c5c2c0-2de4-4914-aec1-9f6ed956d8b0/663496d8-b273-4fb5-9a4c-8a46d4ca35a0)

![SBH-1180-TC-006-clip.webm](https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/d80e8180-0f0a-4b1e-8f22-beaa2bbc128c/89ffbbe8-cb64-48f1-9b2c-612d1579f699)

### **3. Technical Details**

* ข้อ 1–2: Remed เรียก graphql `UpsertOpdOrder` ได้ errors `medication order creation: preconditions: medication codes not found for permission check: [med0000008]` (2 ตัว = `[med0000008 med0000007]`) · Refill `POST /cortex-api/opd/prescriptions` 500 InternalServerError ข้อความเดียวกัน — ระบบปฏิเสธทั้งคำสั่งแทนการตัดเฉพาะยา Inactive และหน้าจอแสดงข้อความทั่วไปแทนชื่อยา
* ข้อ 3: Refill ยาคลัง 0 ได้ 400 `ErrStockInsufficient` + ชื่อยา (ถูกต้อง) แต่การสั่งยาปกติ / Remed ไม่มีการตรวจสต็อกก่อนเพิ่มเข้า Order
* หลัง Remed ล้ม แอปเก็บ sessionStorage `opd-remedication-pending:v1:<hash>` (`useUpsertOpdOrder`) → Remed ครั้งต่อไปในแท็บเดิมขึ้น "ต้องตรวจสอบผลการบันทึกยา" และไม่ส่งคำสั่ง แม้โหลดหน้าใหม่ ต้องเปิดแท็บใหม่ — ผู้ใช้ที่ Remed เจอยา Inactive 1 ครั้งจะ Remed ต่อในแท็บนั้นไม่ได้
* ทดสอบ 16/12/2569 · ไฟล์แอป index-Dr6VfabC.js · ผู้ป่วย AUTO HN 6950101 (สั่งยาปกติ / Remed · ใบยาเดิม 691216-01014) / HN 6950100 (Refill · ใบยาต้นทาง 01013) · ยา Inactive: CLINDAVID-300 med0000008 / GPO-L-ONE med0000007 (ตั้ง Inactive ชั่วคราวในทะเบียนยา เปิดคืนแล้ว) · ยาคลัง 0: PATBLU med0000029
* ผลแต่ละ TC + คลิปเต็มอยู่ใน TC ใต้ EXE `SBH-5054`
