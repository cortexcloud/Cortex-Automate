# ยกเลิก — ไม่ใช่ bug (12/11/2569 17:06)

ล็อกอินด้วยบัญชีเภสัชกร phar-1 แล้วสร้างใบยาของ Order เดียวกันได้ (ใบยา 01009) · error 500 ด้านล่างเกิดตอนใช้ Super_User (user1) สร้างใบยา · เก็บร่างเดิมไว้เป็นประวัติ ไม่ต้องสร้างการ์ด

---

# ร่างการ์ด bug (ยังไม่สร้างใน Linear)

**ชื่อการ์ด:** `[Bug][Pharmacy][สร้างใบยา OPD] - กดสร้างใบยาที่ห้องยาแล้วใบยาไม่ถูกสร้าง และไม่มีข้อความแจ้งเตือน`

**ตำแหน่งที่เสนอ:** Triage ไม่มี parent + relatedTo COR-2190 และ CTXN-12441
- เหตุผล: AC ของ COR-2190 ไม่ได้พูดถึงการสร้างใบยา เจอระหว่างเตรียมข้อมูลเพื่อเทสใบยานอกบัญชีที่หน้าการเงิน
- ต้องให้ dev ยืนยันว่าเกี่ยวกับการเปลี่ยนแปลงของ COR-2190 หรือไม่

**Priority ที่เสนอ:** High (ตาม Severity · รอ PO / PM ยืนยัน)

---

# Test Result

### 1. Description:
* User: user1 (Super_User)
* Env: dev-x
* Version: [ยังไม่ทราบ]
* Date/Time: 12/11/2569 16:33
* Severity: High
  * Remark: ห้องยาสร้างใบยาให้ผู้ป่วยรายนี้ไม่ได้ ยาจึงจ่ายไม่ได้ และหน้าการเงินไม่มีรายการค่ายา · ทดสอบแค่ 1 Visit (ยา 2 รายการ) ยังไม่ได้ลองกับผู้ป่วยรายอื่น ถ้าเกิดกับทุกใบยาจะเป็น Critical · รอ PO / PM ยืนยัน Priority
* etc.,: HN 6932896 · VN V69111228659 · EN E69111233782 · คลินิก MED - ห้องตรวจโรคอายุรกรรมทั่วไป · คิวห้องยา M003
* TC ต้นทาง: CTXN-12441 (exploratory ก่อนเขียน TC — ยังไม่มีการ์ด TC)

### 2. Steps reproduce:
1. แพทย์เปิดผู้ป่วยจากโมดูลผู้ป่วยนอก แผนกอายุรกรรม → เมนูขวา คำสั่งการรักษา
2. สั่งยา `med0000008` CLINDAVID-300 จำนวน 14 และ `med0000007` GPO-L-ONE จำนวน 7 (วิธีใช้ตามค่าที่ระบบเติมให้) → กด เพิ่มลงตะกร้า → กด ส่งคำสั่ง
3. เปลี่ยนสถานะ Visit เป็น เช็คอิน
4. เปิดแอป ห้องยา → แท็บ Order รอยืนยัน → คลิกผู้ป่วย HN 6932896 (คิว M003)
5. ยาทั้ง 2 รายการถูกติ๊กไว้ → กด สร้างใบยา

### 3. Actual Result:
* ปัญหา: กด สร้างใบยา แล้วใบยาไม่ถูกสร้าง
* เกิดที่: ห้องยา › จัดรายการสั่งยา › Order รอยืนยัน › หน้าสร้างใบยาของผู้ป่วย
* อาการ: กดแล้วหน้าจอไม่แจ้งอะไรเลย รายการยังค้างที่ Order รอยืนยัน เภสัชกรไม่รู้ว่าสร้างไม่สำเร็จ · หน้าการเงินของ Visit นี้ขึ้น "ไม่พบรายการค่าใช้จ่าย"
* เกิดซ้ำ: 1 รอบ (ยังไม่ได้ลองซ้ำ)

① หน้าห้องยาก่อนกด — `.playwright-mcp/CTXN-12441/06-pharmacy-order-tags.png`
② หลังกด สร้างใบยา — `.playwright-mcp/CTXN-12441/07-pharmacy-create-prescription-500.png`
③ หน้าการเงินไม่มีรายการค่าใช้จ่าย — `.playwright-mcp/CTXN-12441/05-cashier-ned-print-after-ned-still-none.png`
🎬 วิดีโอ: [ยังไม่มี — รอบนี้สำรวจผ่าน Playwright MCP ไม่ได้อัดคลิป]

**รายละเอียดสำหรับ dev**
* request ที่ล้มเหลว: `500 POST /cortex-api/opd/prescriptions`
* ข้อความ error ฉบับเต็ม:
  `Failed to create OPD prescription: prepare prescription for pharmacy location 2: prepare medication dispense composition db record: composition validation failed with status 400: {"error":"Bad Request","message":"Could not consume Parts [medication_dispense/medication_order_section/medication_order:1/medication_order/order/english_directions/overall_directions_description_en, medication_dispense/medication_order_section/medication_order/medication_order/order/english_directions/overall_directions_description_en]"}`
* ต้องให้ dev ยืนยัน: เกิดกับทุกใบยา หรือเฉพาะยา 2 ตัวนี้ / ยาที่มีวิธีใช้ภาษาอังกฤษ

### 4. Expected Result:
* กด สร้างใบยา แล้วได้ใบยา รายการย้ายไปแท็บ ใบยารอจัด
* ถ้าสร้างไม่ได้ ต้องมีข้อความแจ้งเภสัชกรว่าไม่สำเร็จ
