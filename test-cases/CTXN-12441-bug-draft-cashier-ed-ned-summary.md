# ร่างการ์ด bug (ยังไม่สร้างใน Linear) — 13/11/2569

**ชื่อการ์ด:** `[Bug][Cashier][รายการค่าใช้จ่าย] - แท็บ กลุ่ม ในหน้าการเงินไม่แสดงยอดแยก ยาในบัญชี / ยานอกบัญชี แม้บัญชีมียา ED และ NED`

**ตำแหน่งที่เสนอ:** sub-issue ของ COR-2190
- เหตุผล: AC ของ COR-2190 เขียนว่า "Existing general financial report/account grouping and export experience remains unchanged; resolve its ED versus non-ED classification through source-master isED"
- relatedTo: CTXN-12441 · TC ต้นทาง CTXN-12797

**Severity ที่เสนอ:** Medium · **Priority ที่เสนอ:** Medium (CT ไม่มี Impact ใช้ Severity ตรงตัว · รอ PO / PM ยืนยัน)

**Assignee:** Neranchara Kaewsiri (ค่าตั้งต้นของเครื่องนี้) · ผู้สร้างจะเป็นบัญชี connector (Pearsu)

---

# Test Result

### 1. Description:
* User: user1 (Super User) · เภสัชกร phar-1
* Env: DEV-X
* Version: [ยังไม่ทราบ]
* Date/Time: 13/11/2569 ~10:42
* Severity: Medium
  * Remark: ยอดรวมของบัญชียังถูก (756.00) แต่เจ้าหน้าที่การเงินไม่เห็นยอดแยกยาในบัญชี / นอกบัญชีในแท็บ กลุ่ม · ยังไม่ได้ตรวจว่ากระทบเอกสาร / รายงานที่ใช้ยอดนี้หรือไม่ ถ้ากระทบไฟล์ส่งเบิกจะเป็น Critical · รอ PO / PM ยืนยัน Priority
* etc.,: ผู้ป่วย mock HN 6932994 · V69111328725 · E69111333864 · บัญชี 171737 · ใบยา 691113-01001
* TC ต้นทาง: `TC-CTXN-12441-012` (CTXN-12797)

### 2. Steps reproduce:
1. เปิดโมดูลผู้ป่วยนอก แผนกอายุรกรรม เปิดผู้ป่วย → คำสั่งการรักษา
2. สั่งยา `med0000005` (ED - ก) และ `med0000007` (NED) จำนวน 7 แล้วกด ส่งคำสั่ง
3. เปลี่ยนสถานะ Visit เป็น เช็คอิน แล้วให้เภสัชกรสร้างใบยา
4. เปิดแอป การเงิน ค้น HN แล้วเปิดแท็บ กลุ่ม [F3]

### 3. Actual Result:
* ปัญหา: แท็บ กลุ่ม ไม่มีแถวย่อย "ยาในบัญชียาหลักแห่งชาติ" และ "ยานอกบัญชียาหลักแห่งชาติ"
* เกิดที่: การเงิน › บัญชีผู้ป่วย › แท็บ กลุ่ม
* อาการ: เห็นแค่แถว "ยาและสารอาหารทางเส้นเลือดที่ใช้ใน รพ." 756.00 · ยอดยาในบัญชี (700.00) และยานอกบัญชี (33.25) ไม่แสดงแยก
* เกิดซ้ำ: 1 บัญชีที่ลอง (ยังไม่ได้ลองบัญชีอื่น)

① แท็บ ตามสิทธิ มียา 3 ตัว รวม 756.00 — ภาพ TC-012-11 (assetUrl เดิมจาก CTXN-12797)
② แท็บ กลุ่ม ไม่มีแถวย่อย — ภาพ TC-012-12
🎬 คลิป TC-011.webm (CTXN-12797)

**รายละเอียดสำหรับ dev**
* `GET /cortex-api/accounts/171737/account-charge-items/group-by-billing-category?hierarchy=true` ตอบ `nlemSummary: null` · `nonNlemSummary: null` · `hasNLEMMedications: false` · `hasNonNLEMMedications: false` (ไฟล์ response แนบใน CTXN-12797)
* UI `CashierChargeItemCategory` สร้างแถวย่อยเฉพาะตอน `nlemSummary` / `nonNlemSummary` ไม่เป็น null
* `account_charge_item_summary_service.go` ข้ามยาที่ `IsED` เป็น null — ต้องให้ dev ยืนยันว่า endpoint นี้เติม `IsED` จาก `medication_source` แล้วหรือยัง
* ต้องให้ dev ยืนยันว่าก่อน COR-2190 แท็บนี้แสดงแถวย่อยหรือไม่

### 4. Expected Result:
* แท็บ กลุ่ม แสดงแถวย่อย ยาในบัญชียาหลักแห่งชาติ = 700.00 และ ยานอกบัญชียาหลักแห่งชาติ = 33.25 ใต้หมวดยา
* การจัดกลุ่มเหมือนก่อน COR-2190 โดยแยก ED / ไม่ใช่ ED จาก `medication_source.is_ed`

---

ภาพที่ใช้ (ฝังด้วย assetUrl เดิมได้):
- TC-012-11 https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/73044719-7584-4ec7-88b6-8b97be6c9eed/e6be0dca-bc9a-457d-baa7-e97b41d2b475
- TC-012-12 https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/4fa5c1b8-e6ee-48b2-be05-a2e35de8f069/93ea657c-86b9-404e-9667-f9e50d7a79cc
- TC-011.webm https://uploads.linear.app/f242af89-c017-4033-a1ff-07c54aa0d576/d723fed9-982a-4f34-acf5-8a1b5f13cb12/5149dc65-6eb7-4a1b-9470-82d842ff4b8e
