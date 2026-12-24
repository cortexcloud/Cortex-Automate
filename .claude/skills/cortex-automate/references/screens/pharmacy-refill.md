# ความรู้หน้าจอ Cortex — ห้องยา / Refill / สิทธิยา — Order Refill · ใบยา · ยานอกบัญชี · Co-pay

แยกจาก SKILL.md §9 เมื่อ 24 ต.ค. 2026 (ข้อความเดิมทั้งหมด · หัว **ตัวหนา** เดิมกลายเป็น `###`)
**อ่านอย่างไร**: โหลดเฉพาะเมื่องานเกี่ยวกับโมดูลนี้ · Grep ชื่อหน้าจอ / class / URL ก่อน แล้ว Read ช่วงบรรทัดที่เจอ · ความรู้ใหม่ของโมดูลนี้ → เพิ่มเป็น `###` ใหม่ท้ายไฟล์ (ระบุระบบ + วันที่ + ไฟล์แอป)

## หัวข้อในไฟล์
- Order Refill ครบวงจร: CPOE OPD → ห้องยา → รอบเติมยา (สำรวจบน dev-x 16 ต.ค. 2026 · การ์ด SB
- สิทธิ UC ของยา / เอกสาร "ข้อมูลใบยา" (dev-x 20 ต.ค. 2026 · ไฟล์แอป `index-CfOfhmKm.js` · ก
- ห้องยา: สร้าง / ย้อนกลับ / ยกเลิก ใบยา (dev-x 21 ต.ค. 2026 · ไฟล์แอป `index-Dq4SviXG.js` ·
- ยานอกบัญชีเหตุผล F / Co-pay / ยอดเบิก (dev-x 23 ต.ค. 2026 · ไฟล์แอป `index-lxAFBBM4.js` → 
- ยาที่ต้องขอ PA / DUE — ตั้งค่าที่ไหน · เช็กอย่างไร · รายการยาติด PA บน dev-x (20 พ.ย. 2026 · ไฟล์แอป `index-BKBBEtXY.js`)
- รหัสช่องวางยา (Shelf Code) บนฉลากยา (SBH Dev 11 ธ.ค. 2026 · SBH-4364)

---

### Order Refill ครบวงจร: CPOE OPD → ห้องยา → รอบเติมยา (สำรวจบน dev-x 16 ต.ค. 2026 · การ์ด SBH-841 / 1182 / 2126 / 2127 / 1656 · 1730 / 1733 / 1734 / 1737 / 1738 · ยังไม่ลงผล Linear)
- ผู้ป่วยสำรวจ: AUTO Refill1016165917 HN 6931893 · Visit 1 V69101627325 / E69101631992 (MED อายุรกรรม · นาย ทดสอบ มานะ · ปิด Visit แล้ว) · Visit 2 (Refill) V69101627327 / E69101631994 เปิดค้าง · ใบยา 691016-01021 (จ่ายครั้งนี้) / 691016-01022 (รอบ 1) จ่ายแล้วทั้งคู่ · ใบแจ้งหนี้ INV691016000019 / 20 · ใบเสร็จ REP691016000010 / 11 (เล่ม 11 เลขที่ 56–57 · ผู้ใช้อนุญาตให้รับชำระ) · Task รอบ 2/2 (30/10/2569) ค้าง "ยังไม่เติม"
- **ขั้นตอน — แพทย์ (CPOE ของหน้าผู้ป่วย OPD):**
  1. เวชระเบียน: ลงทะเบียน (`fillNewPatientForm` กรอกที่อยู่แยกช่องให้แล้ว) → `Visit ใหม่` → Visit OPD (`openOpdVisit`) → ผู้ป่วยนอก เลือกหน่วย + เช็คอินจากรายการ (`selectOpdUnit` / `checkInFromOpdList`)
  2. แผงคำสั่งการรักษา → ค้นยา (med0000005–8 · R25) → ขนาดยา / Route / ความถี่ → `เพิ่มลงตะกร้า` (`addMedicineToCart` ของ `uat-play.ts` ใช้ได้) · ยอดรวมของแผน = จำนวนจากวิธีใช้ (1 ขวด/วัน 1 สัปดาห์ = 7)
  3. ปุ่ม **`refill (n)`** เหนือตาราง ข้างปุ่ม PCE (n = จำนวนยา Refill · ชื่อเป็นตัวเล็ก — `/Refill/` จะจับปุ่ม "พิมพ์ใบค้างจ่ายยา/ใบ Refill ยา" ที่ปิดอยู่แทน) → dialog **`จัดการการเติมยา (Refill)`**: `spinbutton "ระบุ"` = ระยะเวลาต่อรอบ + หน่วย (วัน) → `+ เพิ่มครั้ง` (วันที่ของรอบคำนวณจากระยะเวลา · ปุ่มถังขยะลบรอบ) → ช่องจำนวนของแต่ละรอบ (`tbody input:not([disabled])`) → **จ่ายครั้งนี้ = ยอดรวม − ผลรวมรอบ (ล็อก)** · ผลรวมเกินยอด → จ่ายครั้งนี้ติดลบสีแดง + "จำนวนรอบเติมยาเกินจำนวนรวมที่จัดสรรไว้ กรุณาปรับจำนวนก่อนบันทึก" + ปุ่มยืนยันปิด → `ยืนยัน` = graphql `CreateMedicationRefills` → แจ้งเตือน "Create medication refills successfully"
  4. ตะกร้า: คอลัมน์จำนวน = ไอคอน ↻ (img alt `Remed`) + จำนวนจ่ายครั้งนี้ · วางเมาส์ = tooltip **`3 / 7 · Refill 0 of 2`** (จ่ายครั้งนี้ / ยอดรวม · รอบที่จ่ายแล้ว of รอบทั้งหมด) — ไม่มีป้าย "Refill 0 of 3" ใต้จำนวนแบบภาพในการ์ด · ตารางกว้างเกินแผง ปิดแผง OPD Note ก่อน (ปุ่มปิดแท็บ dockview) · **สวิตช์ตัวแรกของหน้า = "ดูรวม V1/V2" ห้ามกด** (สลับเป็น V1 ที่ไม่มีแผงคำสั่ง) สวิตช์ "ขยาย" อยู่ในหัวคอลัมน์
  5. เปิดหน้าต่างซ้ำเมื่อมีรอบแล้ว: มีช่อง **"จำนวนยาที่จ่ายทั้งหมด"** (plannedTotal แก้ได้) ใต้ "จ่ายครั้งนี้" · แก้ไขแถวยา (ดินสอ) → ช่อง "จำนวนที่จ่าย" ล็อก ✓
  6. `ส่งคำสั่ง` (SignOPDOrders) → ยังแก้แผนได้จนกว่าเภสัชสร้างใบยา ✓ (SBH-2126 AC2) · หลังสร้างใบยา ปุ่มแก้ไข / ยกเลิกของแถวล็อก ✓
- **ขั้นตอน — ห้องยา:** แอป `ห้องยา` → `/cortex/pharmacy/select-location` combobox ห้องยา + ช่องที่ 2 "เลือกช่องบริการ" (ไม่เลือก ปุ่มส่ง disabled · ห้องยา ชั้น 1 อาคารราชนครินทร์ / Travel Clinic ไม่มีช่องบริการ) → `/cortex/pharmacy/opd/medication-orders` "จัดรายการสั่งยา" แท็บ Order รอยืนยัน · ใบยารอจัด · ใบยาจัดแล้ว · ใบรอจ่าย · จ่ายยาแล้ว · ยกเลิกใบยา · ยาไปรษณีย์ · **Order เติมยา**
  - ออเดอร์ OPD อายุรกรรม (MED) ไปที่ **ห้องยาชั้น 1** (คิว M007) ไม่ใช่ห้องยาผู้ป่วยนอก 1 · แท็บ Order เติมยาเห็นได้ทุกห้อง
  - แท็บ Order เติมยา: ช่วงวันที่ = วันที่มาเติม (ตั้งต้นวันนี้ — ต้องขยายถึงวันนัด) · ตัวกรองสถานะ multi-select ตั้งต้น "ยังไม่เติม" (ทั้งหมด / ยังไม่เติม / กำลังเติมยา / เติมยาแล้ว / ยกเลิกแล้ว) · ค้นหา `textbox "ค้นหา VN, HN"` + Enter · คอลัมน์ สถานะ · ข้อมูลผู้ป่วย · รายการยา · รอบเติมยา (1/2) · วันที่มาเติม · คลินิก · แพทย์ผู้สั่ง · วันเวลาที่สั่ง · ปุ่ม `นำไปสร้างใบยา` / `ยกเลิกรอบเติมยา` · เลือกแถวด้วยวันที่ (hasText เทียบ textContent ที่ไม่มีช่องว่างคั่นเซลล์)
  - Order รอยืนยัน → คลิกแถว → หน้า "รับออเดอร์" (`?preset=pharmacyCreatePrescription`): แถวยาจ่ายครั้งนี้ (ช่องจำนวนแก้ได้) + ส่วน **"ยา Refill"** แต่ละรอบ (checkbox + ป้าย "ยังไม่ถึงวันนัดเติมยา" · กางแล้วเห็นแพทย์ / คลินิก / ปุ่ม `แก้ไขรอบเติมยา` `ยกเลิกรอบเติมยา`) · ปุ่ม `refill (n)` = หน้าต่างเดียวกับแพทย์ (SBH-1737) · `สร้างใบยา` → `POST /cortex-api/opd/prescriptions` → "ยืนยันการตรวจสอบสำเร็จ"
  - ใบยารอจัด → `จัดยาแล้ว` (`/prescriptions/<id>/pack`) → ใบยาจัดแล้ว → `ยืนยันรอจ่าย` (`/verify`) → ใบรอจ่าย: ปุ่ม `จ่ายยา` ปิดจนกว่า "ชำระแล้ว" + ติ๊กรายการยา → dialog "ยืนยันการทบทวนก่อนจ่ายยา" → `ยืนยัน` → `/dispense` + จบคิว → "จ่ายยาสำเร็จ"
  - **การเงิน (รับชำระ):** หน้าบัญชี → `สร้างใบแจ้งหนี้ทั้งหมด (n)` → "ยืนยันการสร้างใบแจ้งหนี้" `ยืนยัน` (`POST /patient-invoices`) → dialog `ชำระเงิน` เปิดต่อเอง (วิธีชำระ เงินสด · `spinbutton "* จำนวนเงินที่ได้รับ"` · เล่มที่ / เลขที่ เติมให้ · `จ่าย`) → "ยืนยันการพิมพ์ใบเสร็จ" `ยืนยัน` = ตัวที่รับชำระจริง (`POST /invoice-payment-intents` succeeded + receiptId) · ทางอื่น: แท็บ ใบแจ้งหนี้ → `ดูใบแจ้งหนี้` → ปุ่ม `จ่าย`
- **ขั้นตอน — ผู้ป่วยกลับมาเติมยา:** ปุ่ม "Visit ใหม่" ของเวชระเบียนปิดอยู่ถ้ามี Visit เปิด → ปิด Visit แรกที่การเงินก่อน · แผงจัดการ Visit `หรือรับบริการ` → **"รับยาต่อเนื่อง (Refill)"** (ยังมี "คิวรับยาหุ่นยนต์ (Robot)" แยกอยู่) → `สร้าง` → Encounter Walk-in ห้องยา ชั้น 1 อาคารราชนครินทร์ (รอเช็คอิน) · ห้องยา Order เติมยา → ติ๊ก Task → `นำไปสร้างใบยา` → dialog "ยืนยันการสร้างใบยา" (`ปิด` / `นำไปสร้างใบยา` / `สร้างใบยาและไปหน้าใบยา`) → หน้ารับออเดอร์ของ Visit Refill (รอบติ๊กมาให้ · `refillId` ใน URL) → `สร้างใบยา` → Task **กำลังเติมยา** → จัด / ชำระ / จ่าย → Task **เติมยาแล้ว** · CPOE ของออเดอร์ต้นทาง tooltip **`3 / 7 · Refill 1 of 2`** ✓ (AC-06 / 07)
- **Task เติมยา (SBH-1738 · 20 ต.ค. 2026):** 1 Task = Encounter (`sourceEn`) × รอบ · แพทย์ (`orderingPractitionerId`) + คลินิก ของ Encounter — ยาหลายตัวใน Encounter เดียวรวมใน Task เดียว · อยากได้ "Task ยา A / ยา B" แยก → สั่งคนละคลินิก (แก้ไข Visit Walk-in ไปคลินิกที่ 2 = Encounter ใหม่ "คำขอ Walk-in" → ลงตารางแพทย์ + เช็คอิน) ·
  แพทย์ของ Task = **ผู้ที่ล็อกอินกดยืนยันแผน** (ช่อง "แพทย์ผู้สั่ง" ของ CPOE ไม่มีผล — แต่ไปขึ้นที่คอลัมน์ผู้สั่งของใบยา) · แพทย์คนที่ 2 กดยืนยันแผนใน Encounter เดียวกัน = แผนทั้ง Encounter เป็นของคนที่ 2 · ปฏิทินรอบที่ 1 เลือกวันในอดีตได้ (= Task เลยกำหนด) แต่ส่งคำสั่งแล้วขึ้น Drug Alert `MED_REFILL` ·
  API อ่านอย่างเดียว `GET /generated-emr-api/medication-refill-with-detail?filter[hn][equals]=<HN>` (token ยืมจากแอป `trackAuthorization`) · ปิด Visit ที่การเงินตอน Order ยังรอยืนยัน → Task ยังอยู่ ·
  แท็บ Order เติมยา: ช่องติ๊กของ Task กำลังเติมยา = disabled · ติ๊กคนละคนไข้ → ปุ่ม `นำไปสร้างใบยา` disabled (ไม่มีข้อความ) · หน้าสร้างใบยา (Refill): 1 Task = `.ant-collapse-item` หัว "เติมยาครั้งที่ n/N" (คลิกต้นแถว x:15 กาง — กลางแถวมีช่องติ๊ก) ข้างในมี "แพทย์ผู้สั่ง: … คลินิก: … วันและเวลาที่สั่ง" + ตารางยา ·
  กด `สร้างใบยา` แล้วแอปกลับแท็บ Order เติมยา → ดูใบยาผ่านแท็บ ใบยารอจัด (ช่องค้นหา HN) → คลิกแถว → `preset=pharmacyViewPrescription` (แสดงทุกใบของ Visit — กรอบเฉพาะส่วน "ใบยาเลขที่ N") · หัว Encounter ของ Visit Refill = "แพทย์: - · คลินิก: -" ·
  สั่งยาเดียวกันในคลินิกที่ 2 → Drug Alert `CURRENT_ORDER` ตอนเพิ่มลงตะกร้า (ขึ้นช้า — `addMedicineToCart` รอ 3 วินาทีแล้วยืนยัน) และตอนส่งคำสั่ง · dialog ของ Drug Alert = role dialog เอง (ไม่มี `.ant-modal-content` ข้างใน)
- **บั๊กที่เจอ (ยังไม่ลงผล / ยังไม่เปิดการ์ด — รอผู้ใช้สั่ง · หลักฐานต้องเก็บใหม่ตอนลงผล):**
  1. **Task เติมยาเกิดตั้งแต่กดยืนยันแผน Refill ทั้งที่ออเดอร์ยัง "ยังไม่ส่ง"** — ขัด SBH-2127 BR1 · ซ้ำ SBH-1656 ข้อ 7 (Done on dev-x) · **ยืนยันซ้ำ 20 ต.ค. 2026 (HN 6931965 · V69102027439 · Task 1/3–3/3 PENDING สร้างตอนยืนยันแผน · Order รอยืนยันไม่มีผู้ป่วย) → ลงเป็นข้อ 6 ของการ์ดบั๊ก SBH-2786** (ภาพ clips/SBH-2127 dev-x 2026-10-20/task-before-send/)
  2. **หลังส่งคำสั่ง แก้จำนวนรอบเติมยา (รอบ 1: 2 → 1) แผนคำนวณจ่ายครั้งนี้ใหม่ = 4 แต่จำนวน / ราคาของออเดอร์ไม่ตาม** (CPOE 3 BOT · 300 · tooltip 3 / 7 แม้โหลดหน้าใหม่) · หน้ารับออเดอร์ของเภสัชแสดงจำนวน 4 แต่ราคา 300 · ใบยาที่ออกจริงเป็น 3 → แผน 3 + 1 + 2 = 6 จากยอด 7 (หาย 1) — คล้าย SBH-1656 ข้อ 4 · เกี่ยวกับ SBH-2127 (แก้ไข → sync)
     - **ตรวจซ้ำ 20 ต.ค. 2026 (HN 6931961 · ใบยา 691020-01012 — ยืนยันแล้ว):** หน้ารับออเดอร์ของเภสัช ช่องจำนวนแสดง "จ่ายครั้งนี้" ตามแผนใหม่ (9 / 6) แต่ราคารวม + ราคาประมาณการรวมยังเป็นของจำนวนเดิม (7 = 33.25) · ส่วน "ยา Refill" แต่ละรอบจำนวน / ราคาถูก · **`POST /cortex-api/opd/prescriptions` ไม่ส่งจำนวน (แค่ `medicationRequestIds`) → ใบยาออกตามจำนวนเดิมของ Order (7) ไม่ใช่ที่หน้าจอแสดง** → แผนจ่ายครั้งนี้ 6 + รอบ 22 = 28 แต่จ่ายจริง 7 + 22 = 29 (แก้ให้จ่ายครั้งนี้เพิ่ม = จ่ายขาด) · หลักฐาน `clips/SBH-2126 dev-x 2026-10-20/rx-qty/`
  3. **หลังเภสัชสร้างใบยาแล้ว หน้าต่าง Refill ฝั่งแพทย์ยังแก้ได้ ปุ่มยืนยันกดได้** → `CreateMedicationRefills` ตอบ GraphQL error `…got "Prescription issued"` แต่หน้าจอเงียบ ไม่มีข้อความ หน้าต่างค้างค่าที่แก้ — ขัด SBH-2126 AC3
  4. (ต้องยืนยัน) Visit Walk-in "รับยาต่อเนื่อง (Refill)" หลังกดสร้าง หน้าแก้ไข Visit แสดงประเภทบริการ / คลินิก / Location เป็น "-" (ก่อนสร้างแถวขึ้น "รับยาต่อเนื่อง (Refill)") · CreateVisit คืน `queue: null` — SBH-1730 AC2 / AC4
- **ข้อสังเกต (ไม่ใช่บั๊กชัด — ถามผู้ใช้ก่อนลงผล):** ช่องระยะเวลาต่อรอบไม่ถูกจำ (เปิดหน้าต่างซ้ำว่าง) · หน้าต่าง Refill ของเภสัชชื่อผู้ป่วย / สิทธิเป็น "-" · แถวยาในหน้ารับออเดอร์ไม่มีไอคอน ↻ / ป้าย Refill (หน้าใบยาหลังสร้างมี ↻ — SBH-1733) · ช่องจำนวนของยา Refill ในหน้ารับออเดอร์แก้ได้ตรง (CPOE ล็อก) · เปิดหน้าต่าง Refill ทุกครั้ง `POST /cortex-api/product-pricing/compute` 422 `ProductCategoryID required` (ข้อความเดียวกับคอมเมนต์ SBH-841 20 ก.ค. · คอลัมน์ "เบิกได้" เป็น 0.00 ตลอด) · แจ้งเตือนสร้างแผนเป็นภาษาอังกฤษ · รอบที่กางในหน้ารับออเดอร์ "เบิกไม่ได้" 0.00 ขณะแถวหลัก 300.00 · ป้าย alt ของไอคอน Refill = "Remed"
- **เพิ่ม 19 ต.ค. 2026 (spec SBH-841):** แก้ "จำนวนยาที่จ่ายทั้งหมด" แล้วกด Tab → dialog `ยืนยันการเปลี่ยนจำนวนยาที่จ่ายทั้งหมด?` ("…ล้างจำนวนยาในรอบเติมยาที่ยังไม่จ่ายเป็น 0 และคำนวณจำนวนจ่ายครั้งนี้ใหม่…" ยกเลิก / ยืนยัน) → ยืนยัน = รอบเป็น 0 · จ่ายครั้งนี้ = ยอดใหม่ ·
  ยืนยันแผนตอนมีรอบที่ไม่มียาเลย → แจ้งเตือน "กรุณาระบุจำนวนยาเติมอย่างน้อย 1 รายการในแต่ละรอบ" (หน้าต่างค้าง) · ปุ่ม `refill (0)` ก่อนมีแผน · ไอคอน Refill = `[aria-label="Remed"]` (span role img ไม่ใช่ img) ·
  **สวิตช์ "ขยาย"** = ตารางแบบเต็ม: ยาปกติมีช่องจำนวนพิมพ์ได้ (input) · ยา Refill เป็นข้อความ — สลับแล้วตารางอีกแบบค้างใน DOM แบบซ่อน ใช้ `tr.ant-table-row` + `.filter({ visible: true })` · ห้องยาชั้น 1 บน dev-x ช่องบริการมีแค่ 5 / 4 (เลือกด้วย Enter) · แท็บ Order เติมยา ช่อง `textbox "วันที่สิ้นสุด"` รูปแบบ YYYY-MM-DD (ค.ศ.) ·
  ฟอร์มแก้ไขยา (ดินสอ) เปิดในช่อง Order Search — ปุ่ม `ยกเลิก` ของแถวในตะกร้า = ยกเลิกรายการยา ห้ามกด (ปิดฟอร์มด้วยการโหลดหน้าใหม่) · ข้อสังเกต: ยา Refill ที่จ่ายครั้งนี้ 0 (GPO-L-ONE ยอด 1 รอบ 1 = 1) ยังคิดราคา 4.75 ในตะกร้า
- **เพิ่ม 19 ต.ค. 2026 (spec SBH-2127 · ไฟล์แอป `index-ofa1ecvX.js` → `index-BIjzyg98.js`):**
  - แผน Refill ของ Visit เดียวกัน**ใช้คอลัมน์รอบร่วมกันทุกยา** (ยาใหม่ในตะกร้ามีช่องรอบเท่าแผนเดิม ใส่ 0 ในรอบที่ไม่เติม) · Task เติมยา 1 แถว = 1 รอบ มีหลายยา (คอลัมน์รายการยาแสดง `+n`) → "Task ของยา X" ต้องดู `medications[]` จาก API
  - แท็บ Order เติมยา: ตัวกรองสถานะเอา "ยังไม่เติม" ออกแล้วระบบใส่ chip **"ทั้งหมด"** แทนเอง (อย่าวนลบ chip ทุกตัว — ลูปไม่จบ) · API `GET /generated-emr-api/medication-refill-with-detail?…filter[hn][contains]=<HN>` → `{iteration, sourceCount, sourceVn, scheduledRefillDate, latestStatusCode PENDING / IN_PROGRESS / COMPLETED / CANCELLED, prescriptionId, medications[{productCode,name}]}`
  - หน้าต่าง Refill เปิดซ้ำ: ช่องระยะเวลาต่อรอบว่าง → **กด "เพิ่มครั้ง" ไม่เกิดรอบใหม่จนกว่าจะกรอกระยะเวลา** · ปุ่มถังขยะ (`[aria-label="delete"]`) ที่หัวแต่ละรอบ ตัวสุดท้าย = รอบล่าสุด · ลบรอบ → Task รอบนั้นเป็น `CANCELLED` (ไม่หาย) รอบอื่นยัง `/4`
  - ยกเลิก Order Refill ที่ CPOE (ปุ่ม `ยกเลิก` → popconfirm "ยกเลิกรายการนี้?" `ยืนยัน`) → ระบบเรียก `createMedicationRefills` ได้ `ErrMedicationRefillAmountMismatch` เงียบ แถวยาไม่หาย (SBH-2786 ข้อ 3)
  - หน้ารับออเดอร์ (เภสัช): ปุ่มถังขยะของแถวยา = `button "ยกเลิกรายการยา"` → Modal.confirm "ยืนยันการยกเลิกรายการยา" (กรอบ = `.ant-modal-container` ไม่ใช่ `.ant-modal-content`) `ยืนยัน` → graphql `cancelOpdMedicationRequestById` → "ยกเลิกรายการยาสำเร็จ" · ส่วน "ยา Refill" กางรอบ (`.ant-collapse-item` ที่ header `เติมยาครั้งที่ n/m`) เห็นวิธีกิน + จำนวนของแต่ละยา
  - **Task → ใบยา:** ติ๊ก checkbox แถว (แถวหา `hasText` `1/3<วันที่>` — textContent ไม่มีช่องว่างคั่นเซลล์) → `นำไปสร้างใบยา` → dialog "ยืนยันการสร้างใบยา" (`ปิด` / `นำไปสร้างใบยา` / `สร้างใบยาและไปหน้าใบยา`) → หน้ารับออเดอร์ของ **Visit เดิม** (`tab=medication-refill&refillId=…` · ยาครั้งนี้ + รอบที่ติ๊กมาให้) → `สร้างใบยา` → Task `IN_PROGRESS` · ใบยารวม Order ต้นทาง → CPOE แก้ไข / ยกเลิกแถวยาไม่ได้อีก
  - **จ่ายยา:** แท็บ ใบยารอจัด / ใบยาจัดแล้ว / ใบรอจ่าย → คลิกแถว (`td` ที่ 4) → หน้า `preset=pharmacyViewPrescription` → `จัดยาแล้ว` (`/prescriptions/<id>/pack` · "จัดยาเรียบร้อยแล้ว") → `ยืนยันรอจ่าย` (`/verify`) → การเงิน `payAllInCash` → ใบรอจ่าย: ติ๊กทบทวนทีละแถว = ปุ่มใน `td` แรก (aria-label = ชื่อยา · ไอคอน check-circle) → `จ่ายยา` → "ยืนยันการทบทวนก่อนจ่ายยา" `ยืนยัน` → `/dispense` + จบคิว → Task `COMPLETED` (เติมยาแล้ว) · หลังจ่ายแก้รอบในหน้าต่าง Refill ได้แต่ยืนยันแล้ว "Create medication refills failed" (got "Prescription dispensed")
  - **ฟอร์มแก้ไขยา (รอบ 2):** ขนาดยา = `spinbutton` (`setDose`) → วิธีกินสร้างใหม่ต้องเลือก "ใช้ข้อความที่สร้างใหม่" (`saveWithRegeneratedUsage`) · `#additionalDirectionDescription` = วิธีใช้เพิ่มเติม · `#remark` = "หมายเหตุถึงพี่พยาบาล" (**ห้องยาไม่แสดงทั้งแถวยาครั้งนี้และรอบเติมยา**) · ช่องจำนวนล็อกสำหรับยา Refill → แก้จำนวนในหน้าต่าง Refill
  - หน้าต่าง Refill: ช่องแรกที่แก้ได้ของแถวแผน = "จำนวนยาที่จ่ายทั้งหมด" → เปลี่ยนแล้วขึ้น modal "ยืนยันการเปลี่ยนจำนวนยาที่จ่ายทั้งหมด?" และ**ล้างจำนวนทุกรอบเป็น 0** ต้องกรอกใหม่ · หลังจ่ายยาหน้าต่างมีแถวชื่อยาเดียวกัน 2 แถว (แถวใบยารอบ 1 + แถวแผนต้นทาง) ลำดับสลับได้ → จับแถวที่มีข้อความ "จำนวนยาที่จ่ายทั้งหมด"
  - ยกเลิกยา Refill ตัวเดียวของ Visit (ไม่มียาอื่นในแผน): ที่ CPOE ก็ได้ `ErrMedicationRefillAmountMismatch` เหมือนกัน · ที่ห้องยายกเลิกได้แต่ Task ทุกรอบยัง `PENDING` มียานั้น · Task แถวในแท็บ Order เติมยามีไอคอน (i) "แสดงรายการยาทั้งหมด" ให้ดูรายชื่อยาของรอบนั้น
  - ครอปภาพหลักฐาน: ffmpeg ของ Playwright อ่าน PNG ไม่ได้ → ใช้ Chrome (`chromium.launch({ channel: 'chrome' })` · `setContent` img → `screenshot({clip})`) — headless shell ของ Playwright ไม่ได้ติดตั้งในเครื่องนี้
- **เพิ่ม 20 ต.ค. 2026 (spec SBH-1737 — เภสัชแก้ที่หน้า Order รอยืนยัน):**
  - ปุ่มแถวยา `แก้ไขข้อมูลยา` (ดินสอ) → dialog "แก้ไขข้อมูลยา" มีช่องเท่าฟอร์มแพทย์ 14 ช่อง + "ฉลากช่วย" · ช่อง "ครั้งต่อวัน" ล็อกทั้ง 2 ฝั่ง (อย่าตัดสินว่า "แก้ไม่ได้" — เทียบสถานะกับฟอร์มแพทย์) · ปิด dialog ด้วยปุ่ม `Close` · บันทึกแล้ว "เพิ่ม/แก้ไข Order สำเร็จ"
  - ช่องจำนวนของแถวยา: input ตัวแรกในแถวคือ checkbox → ใช้ `input:not([type="checkbox"]):not([role="combobox"])`
  - ปุ่ม `refill (n)` ที่หัวรายการ = หน้าต่าง Refill ตัวเดียวกับแพทย์ **มีทุกยารวมยาปกติ (จำนวนทุกรอบ 0)** → ใส่จำนวนรอบให้ยาปกติ = เปลี่ยนเป็น Refill (ปุ่มเป็น `refill (2)`) · บันทึกแล้วแจ้งเตือน**ภาษาไทย** "อัปเดตรอบเติมยาแล้ว" (ฝั่งแพทย์ "Create medication refills successfully")
  - หน้าต่าง Refill: ช่องวันที่ `.ant-picker input` (ตัวแรก = จ่ายครั้งนี้ ล็อก) ค่า `2569-10-27` · เลือกจากปฏิทิน `td[title="2569-11-03"]` + `.ant-picker-header-next-btn` · **กรอกระยะเวลาต่อรอบแล้ววันที่ทุกรอบถูกคำนวณใหม่** (ทับวันที่ที่แก้เอง — SBH-2792 ข้อ 2) → จดวันที่จริงหลังกรอก · วันที่ซ้ำกันบันทึกได้ (ข้อ 3) · ชื่อผู้ป่วย / สิทธิเป็น "-" (ข้อ 4)
  - **จำนวนจ่ายครั้งนี้ไม่ตามแผนที่เภสัชแก้** — หน้า Order รอยืนยันแสดงตามแผนแต่ราคา / ใบยา / tooltip CPOE ใช้จำนวนเดิม (SBH-2792 ข้อ 1) → เทสที่ตรวจจำนวนในใบยาต้องรู้ว่าจะไม่ตรง
  - หน้าใบยา (`preset=pharmacyViewPrescription`): ไม่มีปุ่ม `แก้ไขข้อมูลยา` · "Refill" ในแถวเป็นไอคอน tooltip (`7 / 7 · Refill 0 จาก 3`) ไม่เปิดหน้าต่าง · มี 2 ปุ่มชื่อ Refill ในแถว (strict mode) → ใช้ตัวในแถวยา A · ล่างหน้าใบยามีส่วน "รับออเดอร์" ซ้อนอยู่
  - หน้าที่ฝั่ง CPOE: ไอคอน `[aria-label="Remed"]` hover = tooltip `7 / 28 · Refill 0 of 4` · ฟอร์มแก้ไขยาของแพทย์ปิดด้วยการโหลดหน้าใหม่
- **เพิ่ม 20 ต.ค. 2026 (spec SBH-1732 — พิมพ์ใบ Refill ยา):**
  - ทุกจุดส่ง PDF ไป print agent `http://localhost:8081/print/laser?…` (body = PDF) → ดักด้วย `capturePrintJobs` (ตอบ 200 แทน) · แจ้งเตือน "พิมพ์ใบค้างจ่ายยาสำเร็จ" / หน้าใบยา "พิมพ์ใบ Refill ยาสำเร็จ"
  - API: CPOE / Discharge / ประวัติ = `GET /cortex-api/opd/medication-refills/source-visits/<VN>/pdf?locale=th` · หน้าใบยา = `GET /cortex-api/prescriptions/<id>/medication-refills/pdf` · ตรวจสิทธิ์พิมพ์ `…/source-visits/<VN>/print-eligibility?includeLinkedPrescriptionRefills=` · PDF: "ครั้งที่ 1/3 * วันที่ให้ยาเติม: 6 พ.ย. 2569 *" + "[qty "
  - ปุ่ม: CPOE = "พิมพ์ใบค้างจ่ายยา/ใบ Refill ยา" ใน modal Refill + หัวตาราง Order (disable จนบันทึกแผน / ไม่มี Refill) · Discharge = แถบแจ้ง "การตรวจรักษาครั้งนี้มียา Refill / ยาค้างจ่าย" **เหนือ** "การจัดการหลังตรวจ" (ไม่มี Refill = ไม่แสดงเลย — SBH-2795) · ประวัติการรักษา → แท็บ "OPD Summary" หัวส่วน Order (disable เมื่อไม่มี) · หน้าใบยา "พิมพ์ใบยา ▾" → menuitem "พิมพ์ใบ Refill ยา" (`aria-disabled`)
  - ปุ่ม Discharge รวมเอกสาร ACTIVE ของ VN (เช่น ใบรับรองแพทย์) เป็นงานพิมพ์เดียวหลายหน้า · หัว PDF: หน้าใบยา "โรงพยาบาลมหาวิทยาลัยนเรศวร" / จุดอื่นว่าง / ใบรับรองแพทย์ "โรงพยาบาลเอชแล็บ" · วันที่รับบริการ ค.ศ. · สิทธิ์ว่าง (SBH-2795 ข้อ 3)
  - จำหน่าย OPD บน dev-x: Visit พร้อมตรวจ → ตรวจเสร็จ → `selectOpdUnit(pg,'แผนกอายุรกรรม','หลังตรวจ')` → ปุ่ม "จำหน่าย" ในแถว — **Super_User disabled → ใช้ Nurse** (หน้าต่าง Nurse ต้องรอหน้าเลือกหน่วยบริการโหลด ~180 วินาที) → URL มี `actions=dischargeForm` · Discharge แสดงเป็นแผงล่างของหน้าผู้ป่วย
  - ใบรับรองแพทย์ (ภาษาไทย) ของ OPD dev-x: บังคับ Diagnosis · ความเห็นแพทย์ · ลาพักตั้งแต่ / ถึง (placeholder "เลือกวันที่" → ปุ่มวันนี้) — `createMedicalCertificate` เดิมกรอกไม่ครบ ต้องเติมเอง
  - เมนูซ้าย "ประวัติการรักษา" มี flyout บังรายการ Visit → ขยับเมาส์ออกแล้ว `dispatchEvent('click')`
- **เพิ่ม 20 ต.ค. 2026 (spec SBH-1734 — แท็บ Order เติมยา):**
  - Filter สถานะ = `.ant-select` (class `_status-filter_`) multi-select ค่าตั้งต้น "ยังไม่เติม" · ตัวเลือก ทั้งหมด / ยังไม่เติม / กำลังเติมยา / เติมยาแล้ว / ยกเลิกแล้ว · เลือก 2 ค่า → API `filter[latestStatusCode][in]=PENDING,COMPLETED` · ช่วงวันที่ตั้งต้นวันนี้ถึงวันนี้ (ต้องขยาย) · API ของหน้า `perPage=20`
  - หัวตาราง: (checkbox) · สถานะ · ข้อมูลผู้ป่วย · รายการยา · รอบเติมยา · วันที่มาเติม · คลินิก · แพทย์ผู้สั่ง · วันและเวลาที่สั่ง · คอลัมน์รายการยาแสดงยาตัวแรก + ป้าย "+n" · ไอคอน (i) hover = tooltip รายชื่อยาครบ
  - Checkbox ของแถว "กำลังเติมยา" / "เติมยาแล้ว" เป็น disabled · ปุ่ม `นำไปสร้างใบยา` / `ยกเลิกรอบเติมยา` disabled จนกว่าจะติ๊ก
  - `ยกเลิกรอบเติมยา` → Modal "ยืนยันการยกเลิกรอบเติมยา · ยืนยันการยกเลิก n รอบเติมยา" (ปุ่ม `ปิด` / `ยกเลิกรอบเติมยา`) → `POST /cortex-api/graphql` → Task `CANCELLED` ตารางรีเฟรชเอง · **ไม่มีแจ้งเตือน (SBH-2809)**
  - ติ๊ก 2 Task ของ Encounter เดียว (2/3 + 3/3) นำไปสร้างใบยาพร้อมกันได้ → URL `refillId` ซ้ำ 2 ตัว → ใบยาเดียว · Visit แรกยังเปิด + มี Order รอยืนยัน → หน้าสร้างใบยาของ Visit ต้นทางแสดง "ยาจากการตรวจครั้งปัจจุบัน" + ส่วน "ยา Refill" รวมกัน · Visit แรกปิดแล้ว + Visit Refill → หน้าสร้างใบยาของ Visit Refill
  - ใบรอจ่ายของ Visit Refill ขึ้นแถบเหลือง "ไม่สามารถเปิดการทบทวนคู่ยาได้ …" (จ่ายยาได้ปกติ — ข้อสังเกต)
- **เพิ่ม 21 ต.ค. 2026 (แก้ภาพ SBH-1738 + เช็คแพทย์ 2 คน):**
  - **ช่องวันที่ของห้องยา (แท็บ Order เติมยา / ใบยารอจัด) รับปี พ.ศ. แล้ว** (`2569-09-21`) — พิมพ์ ค.ศ. `2026-09-21` ระบบแปลงเป็นปี 1483 → API ได้ช่วงวันที่ผิด ตารางว่าง (เห็นจาก `filter[scheduledRefillDate][gte]=1483-…` ใน trace) · สเปก SBH-1738 แก้แล้ว · **SBH-1734 / 2127 / 841 ยังพิมพ์ ค.ศ. ลงช่องนี้ — แก้ก่อนรันครั้งถัดไป** · แท็บใบยารอจัดตั้งช่วงวันที่ = วันนี้ → ใบยาของวันก่อนต้องเลื่อนวันเริ่ม (`.ant-picker-range input` ตัวแรก)
  - หลังกด `สร้างใบยา` แอปกลับแท็บ Order เติมยาและตัวกรองสถานะกลับเป็น "ยังไม่เติม" → Task ที่เพิ่งสร้างใบยาไม่อยู่บนจอ · ภาพ "หลังสร้าง" ต้องเปลี่ยนตัวกรองเป็น "ทั้งหมด" แล้วตีกรอบแถวที่เป็น "กำลังเติมยา" + เปิดหน้าใบยา (ผู้ใช้ทักว่าภาพเดิมไม่ตรงคำบรรยาย)
  - **Visit Refill ที่เปิดไว้วันก่อน ใช้สร้างใบยาวันนี้ไม่ได้** — หน้าสร้างใบยาขึ้นแดง "กรุณาเลือกการเข้ารับบริการปัจจุบันก่อนสร้างใบยาสำหรับรอบเติมยาที่เลือก" ปุ่มสร้างใบยา disabled (Visit เดิมยัง pending-check-in) · เปิด Visit Refill ใหม่ของวันนี้ซ้อนได้ (`?actions=createVisit` → CreateVisit ได้ VN) ไม่ต้องปิด Visit เดิม
  - Merge ยา Item เดียวกันจาก 2 Order (Task 3/3 ของ HN 6931983) → ใบยา 691021-01002 มียานั้น 2 บรรทัด · บรรทัดในใบยาไม่บอกว่ามาจาก Order / คลินิกไหน (หัว Encounter "แพทย์: - · คลินิก: -")
  - **แพทย์ 2 คนสั่ง Refill ใน Encounter เดียวกัน** (HN 6932020 · V69102127509 · E69102132246 · ทิ้ง Visit): แพทย์ 1 (Super_User) สั่ง GPO-L-ONE Refill 3×7 → Task 3 รอบ แพทย์ = นาย ทดสอบ มานะ → แพทย์ 2 (Doctor) สั่ง BETAMED Refill ใน Encounter เดิม (หน้าต่าง Refill แสดงทั้ง 2 ยา รอบร่วมกัน) → ยืนยันแผน + ส่งคำสั่งสำเร็จ → **ยังเป็น 3 Task เดิม แต่ละ Task มีทั้ง 2 ยา และแพทย์ผู้สั่งของทุก Task กลายเป็นแพทย์ 2** (ชื่อของแพทย์ 1 หายจาก Task / แท็บ Order เติมยา / หน้าสร้างใบยา) · วันเวลาที่สั่งเป็นเวลาของแพทย์ 2 · ยังไม่ได้ลอง: แพทย์ 2 สั่งยาปกติ (ไม่ Refill) ว่าแผนเปลี่ยนเจ้าของไหม · สร้างใบยาจริงแล้วดูคอลัมน์ผู้สั่งในใบยา
- **ยังไม่ได้สำรวจ:** จ่ายครบทุกรอบแล้วห้ามเติมต่อ (SBH-841 AC-08) · พิมพ์ตัวเลข 2 หลักในช่องรอบ (SBH-1656 ข้อ 3) · พิมพ์ใบ Refill จาก Visit ที่ปิดแล้ว (SBH-1732 TC-005 ใช้ Visit ที่ยังเปิด) · Merge หลาย Task (SBH-1738) · Visit Refill แยก (ต้องปิด Visit แรก — ผู้ป่วย AUTO dev-x ห้ามปิด R11)

---

### สิทธิ UC ของยา / เอกสาร "ข้อมูลใบยา" (dev-x 20 ต.ค. 2026 · ไฟล์แอป `index-CfOfhmKm.js` · การ์ด SBH-1566)
- เปิด Visit สิทธิ UC บน dev-x: แผงเปิด Visit ใส่ H01 เงินสดมาให้ → `addCoverageFirst(page, 'H03 - สิทธิ UC')` (ย้ายมา `mock-data/uat-er.ts` แล้ว) ได้ H03 ลำดับ 1 · ใบยา / เอกสารแสดง "H03-สิทธิ UC, H01-เงินสด"
- **ยาเบิกได้ / ไม่ได้ ตรวจได้โดยไม่ต้องสั่งจริง** (อ่าน / คำนวณอย่างเดียว ด้วย token จาก password grant `cortex-ui`): `GET /cortex-api/products/benefits?ids=<productId>&insurancePlanIds=3` (UC = insurance plan id 3 · `benefitLimitPerUnit` ต่อ visitClass OPD / IPD / ALL) · `POST /cortex-api/product-pricing/compute` body `{productId, productCategoryId, unitPrice, quantity, visitClass:'OPD', coverage:[{id, insurancePlan:{id:3,benefitPlanId:'UC',…}}], productBenefitPlanItems, productInsurancePlanBenefitItems}` → `totalCredit` / `totalNoneBenefit` (ตรงกับที่ CPOE แสดง) · productId หาได้จาก `/generated-emr-api/products?filter[code][equals]=` (ห้ามใส่ `select=` — 422)
  - UC: med0000006 LINCOMYCIN 3.50 (เพดาน 4.63) · med0000007 4.75 (6.19) · med0000008 3.25 (4.31) เบิกได้เต็ม · **med0000005 BETAMED 100 เบิกได้ 50 / ไม่ได้ 50** (เพดาน OPD 0 + ALL 50) · ยา NED ที่ไม่มีแถวเพดาน = เบิกไม่ได้ทั้งหมด (`formularySource` ใน `medicationData` · med0000007 เป็น NED แต่มีเพดาน → เบิกได้)
  - **ยานอกบัญชีบางตัวกดเพิ่มลงตะกร้าไม่ได้** (ปุ่ม disabled ไม่มีข้อความ ไม่ว่าเลือกเหตุผล A–F) เพราะนโยบายขออนุมัติ: `POST /cortex-api/medication-authorization/resolve` body `{patientHn, en, medicationCode, medicationName, visitClassCode:'OPD', coverageUsageIds:[], insurancePlanIds:[3], benefitPlanIds:['UC'], orderQuantity, orderDurationDays}` → `pa` / `due` / `orderAttachment` `{required, blocking}` — GPO MOX ติด PA · AUXIB ติด DUE · DUOCETZ / TEST-INJECTION-01 ไม่ติด · ในโค้ด = `isMedicationAuthorizationBlocking`
  - ฟอร์มยานอกบัญชีมี `* เหตุผล` (เติม B ให้) + `ระบุการวินิจฉัยโรค` (ไม่บังคับ)
- **คิดเงิน (charge item) ใช้เพดาน UC ต่อหน่วยเป็นเพดานทั้งรายการ**: LINCOMYCIN 7 vial 24.50 → เครดิต 4.63 / เบิกไม่ได้ 19.87 ที่หน้ารับออเดอร์ห้องยา + เอกสาร + `GET /cortex-api/accounts/<accountId>/account-charge-items/group-by-category` (accountId จาก `/generated-emr-api/accounts?filter[vn][equals]=`) แต่ CPOE / compute = เครดิต 24.50 (ข้อสังเกตใน SBH-2799 ยังไม่เปิดบั๊ก) · 1 หน่วยไม่เจอปัญหา
- หน้ารับออเดอร์ห้องยา: หัวคอลัมน์ … สิทธิ · ราคาต่อหน่วย (input) · ราคารวม · **เครดิต (= เบิกได้ในเอกสาร)** · เบิกได้ (0.00 ตลอด) · เบิกไม่ได้ · DUE · ยานอกบัญชีช่องเครดิตเป็น "-" · หลังกดสร้างใบยา แอปกลับรายการ (ไม่เปิดหน้าใบยา) → แท็บ ใบยารอจัด พิมพ์ HN ในช่อง `ค้นหา VN, HN` (รายการทั้งวันหลายสิบใบ) → แถว (เลขใบยาย่อ 5 หลัก) → `td` ที่ 4 → หน้าใบยาแสดง**ทุกใบของ Visit** (ปุ่มพิมพ์ `.last()` ได้ใบแรก — ผู้ป่วยหลายใบให้จับในส่วนของใบนั้น)
- พิมพ์ใบยา ▾ › พิมพ์ใบยา = `GET /cortex-api/prescriptions/<id>/pdf?locale=th` → print agent `localhost:8081/print/ink-jet` (ดักด้วย `capturePrintJobs`) → แจ้งเตือน "พิมพ์ใบสั่งยาเรียบร้อยแล้ว" · PDF "ข้อมูลใบยา" ท้ายตาราง `รวม n รายการ เบิกได้ X เบิกไม่ได้ Y` · ขอ PDF ของใบเก่าผ่าน API ได้ (ใบ ส.ค. 2569 ตอบ 500)
- ตารางแพทย์ "นาย ทดสอบ มานะ" ของอายุรกรรมเต็ม `(Full)` ช่วงบ่าย → `openOpdVisit` ตั้ง SETTINGS ไม่ได้ → `{ anyDoctor: true }` ใช้แพทย์ที่ระบบเลือกให้ · Visit นั้นไม่ขึ้นในรายการผู้ป่วยนอกที่กรองแพทย์ = ผู้ที่ล็อกอิน (chip ขึ้นช้ากว่าหน้า) → `opdListRow(page, hn, { anyDoctor: true })` ลบ chip ในลูปค้น
- Git Bash แปลง path ที่ขึ้นต้น `/` ในอาร์กิวเมนต์ของ node เป็น path Windows (เจอกับ `/cortex-api/accounts/170442/…` → host เพี้ยน) → `MSYS_NO_PATHCONV=1`

---

### ห้องยา: สร้าง / ย้อนกลับ / ยกเลิก ใบยา (dev-x 21 ต.ค. 2026 · ไฟล์แอป `index-Dq4SviXG.js` · การ์ดบั๊ก SBH-1717)
- **สร้างใบยาจากรอบเติมยาต้องมี Visit ของวันนี้**: Visit Refill ของวันก่อน → หน้าสร้างใบยาขึ้นแถบแดง "กรุณาเลือกการเข้ารับบริการปัจจุบันก่อนสร้างใบยาสำหรับรอบเติมยาที่เลือก" (`pharmacy:refillPrescriptionEncounterRequired` · อังกฤษ "No active visit is available today for these refill rounds.") + ไม่มีแถบ VN + ปุ่มสร้างใบยาปิด · เปิด Visit Walk-in "รับยาต่อเนื่อง (Refill)" ของวันนี้ได้แม้มี Visit Refill เก่าค้าง (pending-check-in) → URL หน้าสร้างใบยามี `&en=&vn=` ของวันนี้ · `POST /opd/prescriptions` ส่ง `{vn, en, medicationRefillIds}`
- แท็บ Order เติมยา: ช่องวันที่ (`.ant-picker-range input` ตัวที่ 1 / 2 placeholder วันที่เริ่มต้น / วันที่สิ้นสุด) **รับปี พ.ศ.** `2569-12-31` — พิมพ์ ค.ศ. แล้วช่วงสลับกัน (ตัวเริ่ม 2026 · ตัวจบ 2569)
- ย้อนกลับ ▾ (ปุ่มใต้ตารางของใบยา — หน้า Prescription แสดงทุกใบของ Visit รวมใบที่ยกเลิก จึงจับปุ่ม `following::button` ของหัว "ใบยาเลขที่ NNNNN") → เมนู `ย้อนกลับ ไปแก้ไข` / `ยกเลิกใบยา`
  - ย้อนกลับ: ไม่มีหน้าต่างยืนยัน → `POST /cortex-api/prescriptions/<id>/decompose` 204 → แจ้งเตือน "ย้อนกลับไปแก้ไขสำเร็จ" → `preset=pharmacyCreatePrescription&vn=…&tab=initialized` · ยาปกติติ๊กไว้ให้ · **รอบเติมยาไม่ติ๊กไว้ให้** (แถวยาขึ้น "คลัง: 0" ราคา "-" จนกว่าติ๊ก) · Print ฉลากยาอัตโนมัติกลับมาติ๊ก
  - ติ๊กรอบเติมยาแล้วหน้าวาดใหม่ (รอบพับหมด + ช่อง "คลังยาสำหรับหักสต็อก" โผล่) → locator ของรอบ / แถวยาที่จับไว้ก่อนติ๊กใช้ไม่ได้ (evaluate หมดเวลา) จับใหม่ด้วย `.ant-collapse-item` ที่มี `.ant-checkbox-checked`
  - ยกเลิก: หน้าต่าง `เหตุผลที่ยกเลิก` select บังคับ (แก้ไขข้อมูลการคิดเงิน / เปลี่ยนแปลงคำสั่งการรักษา / ผู้ป่วยร้องขอยกเลิก / ระบบ/สิทธิการรักษา / อื่นๆ — textarea `ระบุเหตุผลการยกเลิก` ขึ้นเฉพาะ อื่นๆ) → `ยืนยัน` → `POST /cortex-api/prescriptions/<id>/cancel` `{reason}` 204 → แจ้งเตือน "ยกเลิกใบยาสำเร็จ" → แท็บ ยกเลิกใบยา (ปุ่มในแถว "นำใบยากลับมาจ่าย")
  - ย้อนกลับ / ยกเลิกใบยา Refill แล้ว Task รอบนั้นกลับเป็น `PENDING` (ยังไม่เติม) — ใช้ Task เดิมรันเทสซ้ำได้
- เทสสำรวจแบบสั่งทีละขั้น: เปิด `mock-data/_repl.spec.ts` ด้วย `npx playwright test -c playwright.mock.config.ts _repl --headed` เบื้องหลัง แล้วส่งคำสั่งด้วยสคริปต์ node ที่เขียน `cmd.js` แล้วรอ `out-<n>.txt` (ไม่ต้องใช้ sleep ใน Bash) · ตัวดัก response ใน REPL กรองบรรทัด graphql query ทิ้ง ไม่งั้นท่วม

---

### ยานอกบัญชีเหตุผล F / Co-pay / ยอดเบิก (dev-x 23 ต.ค. 2026 · ไฟล์แอป `index-lxAFBBM4.js` → `index-d6vKsHdG.js` deploy ~22:35 · การ์ด SBH-915)
- ฟอร์มสั่งยา NED: `.ant-form-item` ที่ label "เหตุผล" (ตั้งต้น B) ตัวเลือก `A - …` ถึง `F - ผู้ป่วยแสดงความจำนงต้องการ (ยืนยันชำระเงินเอง เบิกไม่ได้)` · master `GET /generated-emr-api/ned-reasons` · เหตุผลส่งเป็น `nedCategory` · เครดิตคิดฝั่งหน้าเว็บ (WASM `buildCashierPricingWasmRequest` — `nedCategory === "F"` ตัดเครดิต)
- ตาราง CPOE โหมดย่อ: … รวม · เครดิต · **ต้องชำระ** · โหมด "ขยาย" (สวิตช์ข้างคำว่า ขยาย): No · … · บัญชียา (NED / ED - ข) · เอกสาร · Alert · หมายเหตุ (เหตุผล) · รวม · เครดิต · **จ่าย** + แถว `ราคาประมาณการรวม: รวม เครดิต จ่าย` · แก้ไขแถว = ไอคอน `[aria-label="edit"]` → ฟอร์มเดียวกัน → `บันทึก` (UpsertOpdOrder · "เพิ่ม/แก้ไข Order สำเร็จ") — แก้เหตุผล / จำนวนแล้วเครดิตคำนวณใหม่ทันที
- ส่วน "รวมค่าใช้จ่าย (วันนี้)" มีปุ่ม `พิมพ์ Co-pay` → `POST /cortex-api/documents/generate` → print agent `print/laser` (template `sbh_copay_document`) · PDF "หนังสือแสดงความประสงค์ในการขอชำระเงิน" มีเฉพาะยาที่ต้องชำระเอง · หัวเอกสาร "โรงพยาบาลเอชแล็บ" แต่เนื้อความ "โรงพยาบาลสระบุรี" · ปุ่ม `พิมพ์ใบยานอกบัญชี` ปิดอยู่
- หน้ารับออเดอร์ห้องยา: ยาเหตุผล F ช่อง **เครดิต "-"** (ผู้ใช้ตัดสินว่าไม่ผ่าน — Expected "0") · เบิกได้ 0.00 · เบิกไม่ได้ = ราคารวม · ป้าย F ในหมายเหตุ · การเงิน: แถวมีป้าย F เครดิต 0.00 ต้องชำระเต็ม
- **ปุ่ม `พิมพ์ Co-pay` (SBH-1181 · 23 ต.ค. 2026):** อยู่ใน `OpdOrderCostSummaryTitle` · แสดงเมื่อ `hasCopayDocumentItems` = `estimatedPrice.nonReimbursablePrice > 0` หรือ instrument charge item `totalNetPaid > 0` — **ไม่ดูสิทธิเงินสด** (Visit H01 ก็แสดง) · กดแล้ว `documents/generate` (`ref {by:"formTemplateId", value:"sbh_copay_document"}` คงที่ในโค้ด) → PDF ไป `printPdf` → print agent ตรง · **ไม่มี `X-Document-Index-Id` = ไม่เก็บลง Visit** (เมนู เอกสาร ของ Visit ว่าง · ตัวกรองแพทย์ตั้งเป็นผู้ล็อกอินให้เอง) ·
  PDF: 2.1 หมวดยา (ชื่อ · จำนวน · ราคาต่อหน่วย = ราคาเต็ม · รวม = ยอดต้องชำระ) · 2.2 เวชภัณฑ์ที่มิใช่ยา / หัตถการ / Lab (ชื่อ + มีค่าใช้จ่าย) · **ไม่มีบรรทัดยอดรวม** · สิทธิแสดง "สิทธิ UC, เงินสด" (แผงเปิด Visit ใส่เงินสดลำดับ 2 ให้)
- ราคา / เครดิต UC ที่ใช้ได้บน dev-x: MEGROL 160 med0000016 43 / 37 / ต้องชำระ 6 · DUOCETZ `315100209275952701` เหตุผล B ต้องชำระเต็ม 4.25 ต่อเม็ด · med0000007 เหตุผล F 4.75 เครดิต 0 · LINCOMYCIN med0000006 1 vial เบิกเต็ม 3.50 · ECG 89.52 ต้องชำระ 300 · A4701 Introducer Sheath 800 / 600 / 200 · **BETAMED med0000005 สั่งไม่ได้** (Route "other" → `ErrInvalidAdministrativeRoute`) · SBHACT143 เบิกเต็ม 60 แต่ส่งคำสั่งไม่ได้ (activity category 11 inactive) · อ่านราคา + เพดาน UC: `/generated-emr-api/products?filter[code][equals]=` + `/cortex-api/products/benefits?ids=<id>&insurancePlanIds=3`
- **เพิ่มอุปกรณ์ / เวชภัณฑ์ (Instrument):** มีเฉพาะใต้ Order Activity ในตาราง CPOE โหมด "ขยาย" → ส่วน ICD9 / Instrument (ไม่อยู่ใน `.ant-card` เสมอ) · combobox หาด้วย `getByText('Instrument',{exact:true})` → `xpath=following::input[@role="combobox"][1]` (อย่าใช้ placeholder `ค้นหา` — ชนช่อง Order Search) · พิมพ์ ≥ 2 ตัวอักษร (พิมพ์รหัส) · เลือกแล้ว `UpsertInstrumentChargeItem` ทันที · แถวรวมค่าใช้จ่ายเพิ่ม `INSTRUMENT/MED SUPPLY`
- ยกเลิกรายการใน CPOE: ปุ่ม `ยกเลิก` ของแถว → popconfirm `ยืนยัน` (`cancelOpdMedicationRequestById`) · ปุ่มบันทึกของฟอร์มแก้ไข: `locator('button').filter({hasText:/^\s*บันทึก\s*$/})`
- **ช่องทางเคลมมาจากค่าตั้งสิทธิ** (`GET /generated-emr-api/insurance-plans` ฟิลด์ `claimOpdPlatform` / `claimIpdPlatform` · ตรวจบน SBH Dev 8 ธ.ค. 2026): H03 สิทธิ UC = OPD **FDH** / IPD E_CLAIM (UC ส่วนใหญ่ H04–H09 / H33 / H35 / H36 / H42 เหมือนกัน) · OPD ไป E_CLAIM เฉพาะ H10 / H13 / H24 / H26 อปท. / H27 / H37 / H43 / H48 · ข้าราชการ H20 = CSOP · ประกันสังคม H12 = SSOP → TC ที่เขียน "E-Claim OPD" กับสิทธิ UC จะไม่เจอ Visit ในหน้า E-Claim เป็นปกติ (SBH Prod CLM-003 ก็ได้เคลม FDH)
- **Claim OPD สิทธิ UC บน dev-x เป็น exportType FDH** → อยู่หน้า `/cortex/claim/opd-fdh-list` (ไม่ใช่ `opd-eclaim-list`) · ค้นด้วยช่อง `ค้นหา VN` · คอลัมน์ Total Credit · แถวไม่มีปุ่มในคอลัมน์ จัดการ · API อ่านอย่างเดียว `GET /generated-emr-api/claims?filter[vn][equals]=` (`totalCredit` · `credits[{credit, productCategoryCode}]`) — Claim เกิดตอนปิด Visit

### SBH Dev — ชื่อแท็บห้องยาใหม่ (29 ต.ค. 2026)

- แท็บจัดรายการสั่งยา: `Order รอยืนยัน` · `ใบยารอจัด` · `ใบยาจัดแล้ว` · **`ใบยารอจ่าย`** (เดิม `ใบรอจ่าย`) · **`ใบยาจ่ายแล้ว`** (เดิม `จ่ายยาแล้ว`) · `ยกเลิกใบยา` · `ยาไปรษณีย์` · `Order เติมยา`
- `dispensePrescription()` ใน bizsim-opd.ts ยังใช้ชื่อเดิม → บน SBH Dev หาแท็บไม่เจอ (คำสั่ง pack / verify / dispense ยังสำเร็จ 204) · `SBH-Dev-OPD-flow.spec.ts` ใช้ `/ใบ(ยา)?รอจ่าย/` + `/จ่าย(ยา)?แล้ว/` รับทั้ง 2 แบบ

### ยาที่ต้องขอ PA / DUE — ตั้งค่าที่ไหน · เช็กอย่างไร (dev-x 20 พ.ย. 2026 · ไฟล์แอป `index-BKBBEtXY.js` · ผู้ใช้ถาม "ยาตัวไหนต้องใช้สิทธิ PA" + "อยากเพิ่มยาให้ติด PA ตั้งที่ไหน")

- **ตัวตัดสินว่าติด PA = ทะเบียนยา `medicationData.requireApproval = true`** (สวิตช์ **Require approval**) — เปิดสวิตช์อย่างเดียวก็ติด PA แล้ว ไม่ต้องผูกฟอร์ม (`resolve` → `pa {required:true, blocking:true, status:'missing', assignments:[]}` = ปุ่มเพิ่มยาลงตะกร้า disabled)
  - **ไม่ใช่** `product.medication.orderAuthorizationPolicy` (`enabled/mode:'POST'/opd/ipd` — เป็นสิทธิ์ผู้สั่ง ยาติด PA บางตัวค่านี้เป็น `null`) · DUE = `medicationData.requireDue` + `duePolicyId` (ช่อง "ต้องมี DUE" / "นโยบาย DUE" แท็บผลิตภัณฑ์ · `resolve` บอก `legacyFallbackSources:['medication_data.require_due']`)
- **ตั้งให้ยาติด PA (หน้าจอ)**: ทะเบียนยา `/cortex/setting/pharmacy/medication-master` → แก้ไข (`/cortex/setting/pharmacy/medication-master/<productId>/edit` · productId จาก graphql `getProductByCodes(codes:[…]) { id code }`) → แท็บ **Prescription / Workflow** → **Require approval** → บันทึก
  - ผูกฟอร์ม PA (ไม่บังคับ): สร้าง / เผยแพร่ฟอร์มประเภท **PA** ที่ **ฟอร์ม DUE/PA** `/cortex/setting/pharmacy/medication-authorization-forms` (`…/create` · `…/<templateId>/edit` → บันทึกร่างเวอร์ชัน → เผยแพร่) แล้วกลับมาแท็บเดิม ช่อง **"การกำหนดฟอร์มขออนุมัติ PA"** → เลือกเวอร์ชันเทมเพลต PA ที่เผยแพร่ → **กำหนด** → บันทึก · ช่อง "Approval form IDs" = legacy (หน้าจอเขียนว่าใช้เฉพาะ migration)
  - คำขอ PA ไปที่ห้องยา `/cortex/pharmacy/medication-pa-requests` (ต้องเลือกห้องยาก่อน) · DUE `/cortex/pharmacy/medication-due-requests`
  - ทะเบียนยา dev-x ใช้ร่วมทั้งทีม — แก้ตั้งค่ายาต้องถามผู้ใช้ก่อน (ยาชุด R25 ด้วย)
- **API อ่านอย่างเดียว** (REST / graphql ต้องใช้ header `Authorization` ที่แอปส่ง — ดักจาก request ของหน้าเว็บ ไม่ใช่ cookie · ห้ามพิมพ์ token):
  - รายการยาทั้งหมด: `GET /cortex-api/medications?page=N&perPage=100&sort=updatedAt.desc&categoryOrderType=MEDICATION` → `{data:[{id, code, name, active, info, medicationData{requireApproval, approvalFormIds, requireDue, duePolicyId, …}}], _metadata{totalCount, totalPage}}` — dev-x 2,762 ตัว = 28 คำขอ · หน้ารายการแสดงป้าย **"Approval"** ในคอลัมน์ Safety / workflow
  - ยารายตัว: `GET /cortex-api/medications/<productId>`
  - ฟอร์มที่ผูกกับยา: `GET /cortex-api/medication-authorization-form-assignments` (`?medicationCode=…&active=true`) → `workflowType` `MEDICATION_DUE` / `MEDICATION_PA` / `MEDICATION_ORDER_ATTACHMENT` · เทมเพลต `GET /cortex-api/medication-authorization-form-templates`
  - ผลต่อผู้ป่วย: `POST /cortex-api/medication-authorization/resolve` (**ต้องมี `patientHn`** — ไม่ใส่ได้ 422) body ตามหัวข้อ "สิทธิ UC ของยา" ด้านบน
  - **อย่าใช้** graphql `searchOrderItems` ไล่รายการยา: `perPage` สูงสุด 50 · `page` 2 ขึ้นไปได้ว่าง · `keyword` ห้ามว่าง — เคยแตกคำค้น ~6,700 ครั้งแล้ว dev-x ตอบ "no available server" · `searchProduct` ต้องมี `type` เฉพาะค่าที่ยังไม่รู้
- **ยาติด PA บน dev-x (20 พ.ย. 2026 · OPD สิทธิ UC · ยืนยันด้วย resolve)**: 3 / 2,762 ตัว ไม่มีตัวไหนผูกฟอร์ม PA (assignments ไม่มี `MEDICATION_PA` เลย)
  - `med0000005` BETAMED SOLUTION — **เปิด 20 พ.ย. 14:02** (ยาชุด R25)
  - `med0000007` GPO-L-ONE deferiprone 500 mg — **เปิด 20 พ.ย. 13:56** (ยาชุด R25 · มี assignment DUE `QA-R2-DUE-001` แต่ `requireDue` false จึงไม่ติด DUE)
  - `317110911260228901` GPO MOX 500 mg — ตั้งแต่ 27 ต.ค. (system) · GPO MOX 250 mg `318052210332810601` / `med0000023` ไม่ติด
  - med0000006 / med0000008 ไม่ติด PA · **ก่อนใช้ยาชุด R25 สั่งยาให้สำเร็จ เช็ก PA ใหม่** (med0000005 / 007 ถูกเปิดระหว่างวัน — ยังไม่รู้ว่าตั้งใจไหม)
  - DUE ที่รู้: AUXIB `321042413424788201` (duePolicyId 16)

### Sign ยาไม่ได้ `queue type not found for pharmacy queue type code "M" and queue service unit 3` (dev-x 30 พ.ย. 2026 · `index-BGqxRZtz.js` · ตรวจแบบอ่านอย่างเดียว ไม่ได้กดส่งคำสั่งซ้ำ)
- `SignOPDOrders` 400: หาประเภทคิวยาด้วย **รหัส + QSU ของห้องยา** (`location.queueServiceUnitId`) แต่ DB บังคับรหัสไม่ซ้ำทั้งระบบ (`queue_type_code_key`) — ที่มาฝั่งโค้ด / DB = การ์ด CTXN-13295 (dev-tmh · QSU 350) ไม่ได้ดูโค้ดเอง → เพิ่ม M ซ้ำที่ QSU อื่นไม่ได้
- dev-x: M (#4) อยู่ QSU 323 (L M P R REF S) · P001 ห้องยาชั้น 1 (location 2) → QSU 3 `q-cash-phar` มีแค่ CO · P002 ห้องยา A (4) + PHAO1 (188) → QSU 323 · P001 แก้ล่าสุด 26 พ.ย. 17:31 โดย system (ยังไม่ยืนยันว่าแก้ช่อง QSU หรือค่าเดิมคือ 323) · คลินิกที่ส่งไป P001: 11 · 349 · 346 · 345 · 7 · 1
- API อ่าน: `GET /generated-emr-api/queue-types|queue-service-units|locations?page=1&perPage=100&filter[<field>][equals]=<ค่า>` · `GET /cortex-api/pharmacy-room-routings` + `/rooms` · หน้าตั้งค่า `/cortex/setting/admin/queue-types` · `queue-types.updatedAt` ของทุกแถวที่อ่านตรงกันเวลา 05:00 (น่าจะ reset รายวัน) ใช้ดูว่าใครแก้ไม่ได้
- ตรวจซ้ำหลังแก้: `npx playwright test -c playwright.mock.config.ts _explore-pharmacy-queue-type`

### รหัสช่องวางยา (Shelf Code) บนฉลากยา (SBH Dev 11 ธ.ค. 2026 · การ์ด SBH-4364)
- ตั้งค่าที่ `ตั้งค่า › ทะเบียนยา` `/cortex/setting/pharmacy/medication-master/<id>/edit` → แท็บ **คลังยา** → ช่อง Shelf Code ของแถวคลัง → บันทึก (`PUT /cortex-api/medications/<id>`) · อ่านค่าแถวคลัง location 2 (P001 ห้องยาชั้น 1)
- ฉลาก = `GET /cortex-api/prescriptions/<id>/labels/pdf` · รหัสพิมพ์ตัวหนามุมล่างขวา (x 203–229 / 241 pt · y 154 / 173 pt) · ยาไม่มีรหัส = มุมล่างขวาว่าง ไม่มี null · ข้อมูลอื่นไม่เลื่อน
- **พิมพ์ฉลากซ้ำใช้รหัสค่าปัจจุบัน** (ไม่ใช่ค่าตอนสร้างใบยา) · ทางพิมพ์ซ้ำ: ใบยารอจัด › แถว › "พิมพ์ใบยา ▾" › "พิมพ์ฉลากยาทั้งหมด" — หน้ารวมทุกใบยาของ Visit ต้องเลือกปุ่มตามตำแหน่งใต้หัว "ใบยาเลขที่ xxxxx"
- PDF ฉลาก: หน้าแรก 1–2 หน้าเป็นใบสรุป · หน้าฉลากจริงขึ้นต้น "โรงพยาบาลสระบุรี โทร…" · pdf.js รวม "(10) n/3" กับชื่อยาเป็นบรรทัดเดียว width ติดลบ
- SBH Dev สร้างใบยาด้วยยาไม่มีสต็อกในคลังยา A → 400 "warehouse is not allowed for pharmacy room" (ตรวจล่วงหน้า graphql `prescriptionItemWarehouseOptions(input:{pharmacyLocationId:2, productCode})`) · NSS / CHLORPHENIRAMINE / CALCITONIN ไม่มีสต็อก · ยามีสต็อก + รหัส: PARACETAMOL A1-3-5 / ASPIRIN 81 B2-1-7 / ATORVASTATIN

### Med compare v2 — Panel ประวัติใบยาในหน้าสร้างใบยา (SBH Dev 15 ธ.ค. 2026 · SBH-4438)

- เปิดจากคลิกชื่อยา (`button[class*="medication-history-link"]` ข้อความ "[CODE] NAME") ในหน้าสร้างใบยา · ปุ่มสลับ `getByRole('switch',{name:'Med compare v2'})` ค่าเริ่มต้นปิด จำค่าใน localStorage `cortex.prescription-history-view-version.v1`
- แอปเก็บสถานะแผงใน URL (`prescriptionHistoryTab` · `…MedicationName` · `…MedicationProductId` · `…From/To`) — Reload แล้วแผงเปิดเองพร้อมยาเดิม → ล้าง param ก่อนถ้าต้องการหน้าสะอาด
- Grid `data-testid="medication-compare-scroll"` · หัวใบยา `tr[data-row-key="group:<id>"]` (ป้าย "ยากลับบ้าน" · วันที่ · VN · คลินิก · แพทย์ · "N รายการ") · แถวยา `tr[data-row-key^="item:"]` แถวตรง substance มี class `_matched-row_` สีเหลือง rgb(255,229,143) · หัวคอลัมน์ภาษาไทย (# Stock · ชื่อยา · จำนวน · หน่วย · วิธีใช้ · ผู้สั่งยา)
- แสดงเฉพาะใบยาที่จ่ายแล้ว แต่**ทุกใบ** (ไม่กรองตามยา) · ไม่มียาตรง = alert "ไม่มีใบสั่งยาในรายการนี้ที่มี …" + รายการทั้งหมด · "ไม่มีข้อมูล" เฉพาะผู้ป่วยไม่มีใบยาจ่ายแล้วเลย · หน้าละ 10 เลื่อนถึงท้ายโหลดต่อเอง (บางครั้งช้า >4 วิ)
- API `GET /cortex-api/prescriptions/medication-compare?hn=&includeLinkedHns=true&page=&perPage=10` + `/match-set?productId=` · ใบยาจริง `GET /cortex-api/prescriptions/<id>`
- ปิดปุ่มสลับแล้ว (v1) ปุ่มสลับถูกซ่อนบนสุดของแผง → ถ่ายปุ่มทันทีหลังกดปิด
- SBH Dev: med0000029 (PATBLU paracetamol) สต็อก 0 ตัดติดลบไม่ได้ และหน้าห้องยาแสดงเป็น "[MED0000029] SATMG.SALT 120 ML" (รหัสชนต่างตัวพิมพ์) · `createPrescriptionAt(…, only)` ไม่กรองรายการ ใบยาได้ทุกรายการที่ค้าง

### สูตรยาผสม (Formula Setup) + ตั้งยาผสม / Vehicle ในทะเบียนยา — SBH Dev 15 ธ.ค. 2026 (SBH-2246 · index-Dr6VfabC.js)

- **ทะเบียนยา** `/cortex/setting/pharmacy/medication-master` (ค้น placeholder "Code, name, generic, TMT" · แถวมีปุ่ม แก้ไข) → `/medication-master/<id>/edit` แท็บซ้าย role=tab: ผลิตภัณฑ์ / ราคา / Drug / Clinical / CDSS / Prescription / Workflow / การใช้ยา / คลังยา / Restrictions (title "Required fields complete|missing")
  - สวิตช์ยาผสม `#compoundable` อยู่ **การใช้ยา › การตั้งค่ายาผสม** (ไม่ใช่เมนู Drug) · Checkbox `#vehicle` อยู่แท็บ Drug กลุ่มเดียวกับ High alert
  - บันทึก = `PUT /cortex-api/medications/<id>` แล้วกลับหน้ารายการ · แท็บไหน required ขาด = **ไม่ส่ง PUT ไม่มีข้อความ** (ยาที่คลังยาไม่ครบบันทึกไม่ได้) · บางยาได้ 422 `dosePerKg.unit mg/kg`
  - ⚠ **บันทึกแล้วค่าที่ไม่ได้แก้ถูกเขียนทับ**: `medicationNote` หาย (DEXAMETHASONE MED0000756) · requireNEDReason false→null · targetDiagnosisCode []→null · เติม orderAuthorizationPolicy / atc.name — ก่อนแก้ยาบน env ร่วมเช็คหมายเหตุยาด้วย `GET /cortex-api/medications/<id>` (`data.medicationData`) แล้วเลือกยาที่หมายเหตุว่าง
- **สูตรยาผสม**: เลือกห้องยาก่อน (`gotoPharmacy`) → `/cortex/pharmacy/medication-master/compound-iv-recipes` · ค้น "ค้นหา รหัส, ชื่อสูตร, ชื่อที่แสดงบนฉลาก" · ตัวกรอง สถานะ (เปิดใช้งาน / ปิดใช้งาน) · แถว `tr.ant-table-row` ใหม่สุดก่อน · คอลัมน์ รหัส(0) ชื่อสูตร(1) ชื่อบนฉลาก(2) … สวิตช์ในแถว = เขียนทันที · ปุ่มแก้ไข
  - ฟอร์ม: ระบุชื่อสูตรยา / ระบุชื่อที่แสดงบนฉลาก / หน่วยจ่าย (เลือก `bag`) · ส่วน ยาหลัก / ยารอง / สารน้ำ หาจาก `div[class*="_addControl"]` ที่มีคำ "เพิ่มยาหลัก:" / "เพิ่มยารอง:" / "เพิ่มสารน้ำสำหรับผสมยา:" · ค้นด้วย graphql SearchOrderItems (compoundable + vehicle false/true) — รอ response ที่ `keyword` = คำเต็ม
  - ตัวแรกที่เพิ่มถูกตั้งค่าตั้งต้นเอง · ยาหลัก / ยารองไม่มีช่องปริมาณ · สารน้ำมี "up to" + `input[role=spinbutton]` (min 0.0001 — **0 / ติดลบถูกปัดเป็น 0.0001 แล้วบันทึกได้** · บั๊ก TC-027/028) · ยาตัวเดียวกันเป็นยาหลัก + ยารอง → toast "ผลิตภัณฑ์เดียวกันเป็นทั้งตัวยาหลักและตัวยารองไม่ได้"
  - บันทึกใหม่ = `POST /cortex-api/compound-recipe-templates/with-initial-version` 201 (รหัส FML-xxxxxx) · แก้ไข = `PUT …/<id>` + `POST …/<id>/versions` · หน้าแก้ไข ปุ่มบันทึก disabled จนกว่าจะแก้ · หน้าแก้ไขเคยขึ้นว่างทั้งหน้าครั้งหนึ่ง → รอช่องชื่อสูตรมีค่าก่อนกรอก
  - API `GET /cortex-api/compound-recipe-templates` (ทั้งหมด) · VEHICLE `allowedProducts[].productCode` เป็น null — รหัสอยู่ที่ `component.productCode`

### Work Area ห้องยากลาง / ห้องผสมยา — จัดรายการสั่งยา (SBH Dev 16 ธ.ค. 2026 · SBH-2247)

- หน้า ห้องยา › จัดรายการสั่งยา มีตัวสลับ `.ant-segmented` "ห้องยากลาง / ห้องผสมยา" · แท็บห้องยากลาง: Order รอยืนยัน · ใบยารอจัด · ใบยาจัดแล้ว · **ใบยารอจ่าย · ใบยาจ่ายแล้ว** (การ์ดเขียน "ใบจ่าย / จ่ายยาแล้ว" — Failed TC-003/004) · ยกเลิกใบยา · ยาไปรษณีย์ · Order เติมยา · ใบกลับมาซื้อยา · ห้องผสมยามีแท็บ ใบยารอผสม / ใบยาผสมแล้ว เพิ่ม
- Order รอยืนยันของห้องยากลางมี Checkbox "เฉพาะ Order ที่มียาผสม" + Label "มียาผสม" ที่แถว (หายเมื่อสร้างใบยาผสมครบ) · รายการแบ่งตามประเภทใบยา (Dropdown ประเภทใบยา ยาผสม / ยาปกติ)
- หน้าสร้างใบยามีปุ่มเลือกเร็ว "เฉพาะ Compound / เฉพาะ Standard" · สร้างแล้ว 1 Order แยกเป็นใบยาปกติ + ใบยาผสม (เลขต่อกัน)
- **หน้าใบยา / หน้าสร้างใบยาแสดงทุกใบยาของ Visit + ส่วน "รับออเดอร์" ต่อกัน** — นับแถว Compound ต้องจำกัดในกล่องของใบยานั้น (`tr[data-row-key^="compound:"]` key 2 ส่วน = แถวแม่)
- ใบยาผสม: ใบยารอจัด → จัดยาแล้ว → ส่งไปใบยารอผสม → "ผสมเสร็จสิ้น" (หน้าต่างหมายเหตุการผสม ไม่บังคับ 0/1000) → ใบยารอจ่าย → จ่ายยา (ค้าง "รอชำระ" = ต้องชำระที่การเงินก่อน · UC ยอด 0 ก็ต้องออกใบแจ้งหนี้)
- ยาที่ "ไม่ Stock" ในคลังของห้องยา (เช่น 1031095 ในคลังยา A ห้องยาชั้น 1) สั่งได้ แต่กดสร้างใบยาได้ **400 `warehouse is not allowed for pharmacy room`** · ปุ่ม ⇆ ที่แถวเปิด "เลือกคลังยาสำหรับหักสต็อกของรายการนี้" (แท็บ คลังในห้องยา / คลังอื่น)


### หมายเหตุยา (medicationNote) แสดงที่ไหน — SBH Dev 16 ธ.ค. 2026 (SBH-5048 · index-Dr6VfabC.js)

- หน้าแก้ไขทะเบียนยา **ไม่มีช่องหมายเหตุยา** และกดบันทึกแล้ว PUT ส่ง `medicationNote: null` (บั๊ก SBH-5048)
- แสดงเป็นไอคอน ⓘ + tooltip (`[class*="medication-note-icon"]` · มาจาก fragment `OpdCommittedMedication.medicationNote` อ่านจากทะเบียนยาปัจจุบัน ไม่ใช่สำเนาตอนสั่ง) เฉพาะ 2 จุด:
  1. EMR OPD › คำสั่งการรักษา **รูปแบบเดิม + สวิตช์ "ขยาย"** (หัวตาราง "ยา" · `getByText('ขยาย').following button[role=switch]`) — ตารางตั้งต้น / Compact / หน้าผู้ป่วยไม่มี preset **ไม่แสดง**
  2. ห้องยา › Order รอยืนยัน › หน้ารับออเดอร์ (ก่อนกด สร้างใบยา)
- spec `tests/modules/opd/SBH-5048-medication-note-lost.spec.ts` มีตัวช่วย `openOrderExpanded` / `openPharmacyOrder` (อ่านอย่างเดียว) · ยาทดสอบที่มีหมายเหตุสั้นและบันทึกได้: MED0000762 (id 46667 · 47 ตัวอักษร)

### ยา Inactive / คลังเหลือ 0 กับ สั่งยาปกติ / Remed / Refill — SBH Dev 16 ธ.ค. 2026 (SBH-1180 · index-Dr6VfabC.js)

- **ตั้ง Inactive**: ปุ่ม "ปิดการใช้งาน" ในรายการทะเบียนยา → `DELETE /cortex-api/medications/<id>` 405 (ยาไม่เปลี่ยน) · ใช้หน้าแก้ไข `/cortex/setting/pharmacy/medication-master/<id>/edit` สวิตช์ `button#active[role=switch]` + บันทึก (PUT 200) — `setMedicationActiveViaEdit` ใน `helpers/functions/medication-master.ts` · การบันทึกผ่านหน้าแก้ไขเขียนทับช่องอื่นด้วย (ตัดช่องว่างท้ายชื่อ · `benefitPlanConditions` สร้างใหม่ id ใหม่ · เติม `orderAuthorizationPolicy` / `injectionData`) — เก็บ GET ก่อนแก้ทุกครั้ง
- **เปิดใช้งานคืน**: ต้องมีคลังที่ "สั่งได้" ≥ 1 แห่ง หรือ "อนุญาตให้สั่งโดยไม่มีสต็อก" (ส่วน คลังยา มีจุดแดง · กดบันทึกแล้วไม่ส่ง PUT ไม่มีข้อความ) — ยาเก่าที่ไม่มี `medicationWarehouseStatus` (เช่น med0000007) ต้องเปิด "สั่งได้" ห้องยาชั้น 1 เพิ่ม
- **สั่งยาปกติ**: ยา Inactive ค้นไม่พบในช่องค้นหาคำสั่งการรักษา · ยาคลัง 0 ค้นพบ + เพิ่มลงตะกร้าได้ (มีแค่ "คงเหลือ 0" สีแดงใต้จำนวน)
- **หน้าต่าง Remed** (ปุ่ม Remed ในคำสั่งการรักษา): หัว "Re-medication from Prescription History" · ซ้ายเป็นใบยาที่จ่ายแล้ว `input[type=checkbox][value="<เลขใบยา>"]` · ขวา `tr[data-row-key]` ยาต่อแถว + checkbox · ปุ่ม `Cancel` / `Confirm (n)` · จำนวนใช้ตามใบยาเดิม (แก้ไม่ได้)
  - Remed ยา Inactive → `UpsertOpdOrder` errors `medication codes not found for permission check: [med…]` → แจ้งเตือน "เกิดข้อผิดพลาดในระบบ" + "ต้องตรวจสอบผลการบันทึกยา" (ไม่มีชื่อยา) · หน้าต่าง Remed ค้าง · **ยา Active ที่เลือกพร้อมกันก็ไม่เข้า** (ทั้งชุดล้ม)
  - ล้มแล้วแอปตั้ง sessionStorage `opd-remedication-pending:v1:<sha256>` (ไฟล์ `useUpsertOpdOrder-*.js`) → Remed ครั้งต่อไปในแท็บเดิมขึ้น "ต้องตรวจสอบผลการบันทึกยา" ไม่ส่งคำสั่ง แม้โหลดหน้าใหม่ — เทสต้องลบ key ก่อน Remed รอบถัดไป
  - Remed ยาคลัง 0 → เข้าตะกร้า + ส่งคำสั่งได้ (ไม่มีแจ้งเตือน)
- **Refill (Order เติมยา)**: หน้าต่าง "ยืนยันการสร้างใบยา" ไม่เตือนยา Inactive / คลัง 0 · กด "สร้างใบยา" → ยา Inactive: `POST /cortex-api/opd/prescriptions` 500 (`medication codes not found for permission check`) สร้างไม่ได้ทั้งใบ · ยาคลัง 0: 400 `ErrStockInsufficient` + แจ้งเตือน "<ชื่อยา> มีจำนวนไม่พอสำหรับจ่ายที่ คลังยา A" · ช่องวันสิ้นสุด `.ant-picker-range input` nth(1) เป็น พ.ศ. กรอกแล้วบางรอบไม่ติด → วนจน `inputValue()` ตรง
- spec `tests/modules/opd/SBH-1180-inactive-stock-alert.spec.ts` · เตรียมข้อมูล `mock-data/_prep-1180.spec.ts` (`@PREP1180-P1` / `-P2` / `-OFF` / `-ON`)

### ยอดเบิกได้ของสิทธิ UC ที่ห้องยา / ใบยา / การเงิน + รหัสยาชนตัวพิมพ์ — SBH Dev 22 ธ.ค. 2026 (SBH-2810 · index-CXtwekIS.js)

- ยอดของ UC เป็น **เครดิต** ไม่ใช่ "เบิกได้": CPOE และการเงินแสดงคอลัมน์ เครดิต ถูกต้อง · ห้องยา (หน้าสร้างใบยา) มีคอลัมน์ ราคารวม / เบิกได้ / เบิกไม่ได้ · หน้าใบยามี ราคารวม / เบิก / ชำระ → ทั้ง 2 หน้าและเอกสารข้อมูลใบยาแสดงเบิกได้ 0.00
- `GET /cortex-api/prescriptions/<id>/coverage-amounts` คืน `totalCredit` ถูก แต่ `showCredit:false` (`lockReason: CONFIG_DISABLED`) → แอปซ่อนคอลัมน์เครดิต · น่าจะคุมด้วย Application Config `pharmacy.showPharmacyCoverageCredit` (COR-7345 · อ่านค่า config ตรงๆ ไม่ได้ เป็นการอนุมาน)
- **รหัสยาที่ต่างแค่ตัวพิมพ์ชนกันบนหน้าสร้างใบยา**: สั่ง `med0000006` LINCOMYCIN แต่ `GET /cortex-api/opd/pending-medication-orders/<VN>` คืนชื่อ / productId ของ `MED0000006` DEXTROSE 5 % (Inactive) + "ไม่พบข้อมูลคลัง" · หลังสร้างใบยาแล้วชื่อยาถูก · locator รหัสยาบนหน้านี้ต้องไม่แยกตัวพิมพ์ (`/…/i`) แต่ต้อง assert ชื่อยาแยก · คู่อื่นที่ชน: med0000008 · med0000029
- แก้ไข Visit: ปุ่มบันทึกของฟอร์มใช้ `button.ant-btn-primary:not([disabled])` ข้อความ `บันทึก` ตัวท้าย (แถบเลย์เอาต์ด้านล่างมีปุ่ม "บันทึก" ที่ disabled อีกตัว) · ลากลำดับสิทธิแล้วบันทึก ลำดับคงอยู่ และห้องยาใช้สิทธิลำดับ 1 เป็นค่าตั้งต้น

### แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ — ปุ่ม "กรอกข้อมูลเอกสาร" (SBH Dev 23 ธ.ค. 2026 · `index-B1cZMOmr.js` · SBH-1637)
- report id **30** `SBH_NED_APPROVAL` (คนละใบกับปุ่ม `พิมพ์ใบยานอกบัญชี` = `ned_approval_certificate`) · ปุ่ม `กรอกข้อมูลเอกสาร (0/1)` ในฟอร์มสั่งยา OPD ขึ้นเมื่อ `medicationBenefitPlanCondition` / `medicationInsurancePlanCondition` ของสิทธิผู้ป่วยมี `reportIds` (ดูที่ `GET /cortex-api/medications/<productId>` → `medicationData.benefitPlanConditions`)
- ทั้ง Master ของ SBH Dev (5,493 จาก 5,693 รายการที่อ่านได้) มียาที่ผูกแบบฟอร์มนี้ตัวเดียว: **`med0000003` PRASIKON (id 5 · 7.75) × สิทธิ CS (H20 ข้าราชการ)** · เป็นยา ED → ฟอร์มสั่งยาไม่มีช่อง `เหตุผล` / `ระบุการวินิจฉัยโรค` (แสดงเฉพาะ `formularySource = NED`) · ติด PA → `เพิ่มลงตะกร้า` disabled แต่แบบฟอร์มบันทึกได้โดยไม่ลงตะกร้า · NED บน SBH Dev มี MED0000524 ATORVASTATIN / MED0001786
- แผงแบบฟอร์ม `[class*="opd-medication-document-container"]` (แท็บ dockview ชื่อ `opdMedicationDocument`) · บังคับ ประเภทข้อบ่งใช้ + การเบิกจ่ายค่ายา · ช่อง เหตุผล ในแผงไม่มีตัวเลือก ("ไม่มีข้อมูล") · บันทึก → `POST /cortex-api/reports/generate` (PDF) + ปุ่มเป็น (1/1) · วินิจฉัย = ช่องในฟอร์มสั่งยา ถ้าว่างใช้ Diagnosis **ทุกตัว**ของ `opdCard` ต่อกัน (จากโค้ด — ทดสอบแค่กรณีมีตัวเดียว)
- ดูเอกสาร: เมนูซ้าย `เอกสาร` → ไอคอนตา `ดูข้อมูล` → `GET /cortex-api/documents/<id>/file` แสดงใน `.ant-modal canvas` · ตัวกรองแพทย์ตั้งเป็นผู้ล็อกอินให้เอง → เอกสารของผู้ป่วยในไม่ขึ้นจนล้างตัวกรอง
- **ผู้ป่วยในไม่มีปุ่มนี้** (Physician Order ไม่มี · วางแผนจำหน่าย > ยากลับบ้าน ใช้ฟอร์มเดียวกันแต่โหมดร่างซ่อนปุ่ม) → ใช้เมนู `สร้างเอกสาร` · **เอกสารจากเมนูนี้ ชื่อ / อายุ / HN เป็น "-" และวินิจฉัยว่าง ทั้งผู้ป่วยนอกและใน** (หน้าเว็บไม่ส่ง `hn` / `diagnosis` ใน externalData) · ผู้ป่วยในวันที่เป็น "//" ด้วย
- OPD Note (V2) รุ่นนี้: Chief Complaint ว่างแล้วกด สร้าง = ไม่ส่งคำสั่ง ไม่มีข้อความแจ้งที่สคริปต์จับได้ · ช่องไม่มี placeholder จริง → `form.getByRole('textbox').first()` (`saveDxNote` ยังใช้ `getByPlaceholder('อาการนำ')` — ยังไม่ได้แก้)

### แก้แผน Refill หลังส่งคำสั่ง — SBH Dev 23 ธ.ค. 2026 (SBH-2784 · index-B1cZMOmr.js)

- อาการเดิมจาก dev-x ยังเกิด: `CreateMedicationRefills` accepted แต่ตะกร้า CPOE (จำนวน / ราคา / tooltip) ค้างค่าเดิม · หน้ารับออเดอร์ได้จำนวนใหม่ ราคาเดิม · ใบยาออกจำนวนเดิม · หลังสร้างใบยาหน้าต่าง Refill แก้ได้ทุกช่อง กดยืนยันแล้ว "Create medication refills failed" (แผนไม่เปลี่ยน)
- หน้าต่าง Refill: แผนเดิมเติมตามหลังเปิด — รอแถวยามี input ครบ (จ่ายครั้งนี้ · จำนวนทั้งหมด · รอบ 1..n) ก่อนกรอก ไม่งั้นไปโดนช่องที่ล็อก
- ตาราง CPOE รูปแบบเดิม: คอลัมน์ รวม ซ่อนใต้คอลัมน์ ขยาย ที่ตรึงขวา ต้องเลื่อนตารางก่อนตีกรอบ
- ยาที่ใช้ได้บน SBH Dev: ATORVASTATIN MED0000524 17.50 ต่อเม็ด มีสต็อก ไม่ติด PA

### Retest Task เติมยาบน SBH Dev (23 ธ.ค. 2026 · SBH-2786 · index-B1cZMOmr)

- รหัสยาชุด dev-x `med0000005–008` บน SBH Dev ชนกับยาคนละตัว → ใช้ MED0000524 ATORVASTATIN / MED0000619 PARACETAMOL / MED0000489 ASPIRIN (มีสต็อกคลังยา A)
- ปุ่มเปิดหน้าต่าง Refill: ตะกร้า CPOE = `refill (n)` · หน้าสร้างใบยา = `Refill (n)` (ใช้ regex `/i`) · **หน้าใบยาไม่มีปุ่ม** → อ่านค่าจากหน้าสร้างใบยา
- แท็บ Order เติมยา: ตัวกรองสถานะที่จำไว้เติมตามหลังการเปิดแท็บ (chip หายระหว่างกด) → รอ ~3 วิ · ช่องวันที่สิ้นสุด `.ant-picker-range input` nth(1) รับ พ.ศ. · รอ `.ant-spin-spinning` หายก่อนถ่ายภาพ
- ฟอร์มแก้ไขยาใน CPOE โหลดช้าได้เกิน 30 วิ · แก้เฉพาะ "วิธีใช้เพิ่มเติม" ฟอร์มปิดทันทีหลังบันทึก (ห้ามอ่านช่องวิธีใช้ต่อ)

### บันทึกทะเบียนยา: หมายเหตุยาคงเดิมแล้ว แต่ CDSS severity ถูกเขียนเป็น FATAL — SBH Dev 23 ธ.ค. 2026 (SBH-5048 Retest · index-B1cZMOmr.js)

- PUT จากหน้าเว็บไม่ส่ง `medicationNote` แล้ว และ cortex-api เก็บค่าเดิม
- ⚠ แท็บ CDSS แสดง `CONTRAINDICATED` / `MAJOR` เป็น `FATAL` ตั้งแต่เปิดหน้า → กดบันทึกแล้ว severity ของ pregnancySafetyRules / diseaseContraindicationRules เปลี่ยน — ก่อนบันทึกยาบน env ร่วมให้เก็บ `GET /cortex-api/medications/<id>` ทั้ง record ไว้คืน (PUT body ที่หน้าเว็บส่ง + severity เดิมตามลำดับข้อ)
- ยาที่มีหมายเหตุยาว + มีกฎ CDSS: MED0000760 (id 46665) · MED0000756 / 762 ไม่มีหมายเหตุแล้ว

### จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD — SBH Dev 23 ธ.ค. 2026 (SBH-1541 · index-B1cZMOmr.js · สำรวจอ่านอย่างเดียว)

- flag `medication.order.default-dispense` บน SBH Dev = **ปิด** (23 ธ.ค. 14:37) → แท็บ การใช้ยา ไม่มีส่วน "จำนวนจ่ายเริ่มต้นเมื่อสั่งยา OPD" · ยา 5,493 ตัวยังไม่มีตัวไหนตั้ง `medicationData.defaultOrderDispense`
- ผลด้านล่างได้จากการ**จำลอง flag / ค่าเริ่มต้นในเบราว์เซอร์** (route.fulfill) ยังไม่ได้ยืนยันกับ flag จริง:
  - ช่องหน่วย **ไม่เติมให้เอง** (placeholder "เลือกหน่วยจ่ายของยา") · dropdown มีหน่วยเดียว = หน่วยจ่ายของยา · กรอกจำนวนไม่เลือกหน่วย → "กรอกจำนวนและหน่วยให้ครบ หรือล้างทั้งสองช่อง"
  - จำนวน 0 / -5 ออกจากช่องแล้ว**กลายเป็น 1** ไม่มีข้อความ · 1.5 ค้างในช่อง · abc พิมพ์ได้แล้วหายเมื่อออกจากช่อง
  - Order **รูปแบบเดิม**: เลือกยาแล้วจำนวน = ค่าเริ่มต้น และไม่เปลี่ยนเมื่อแก้ระยะเวลา · Order **Compact** (ค่าตั้งต้นของ SBH Dev): จำนวนว่าง ไม่ใช้ค่าเริ่มต้นของยา
- ไม่จำลอง: รูปแบบเดิม ยาที่มีวิธีใช้เริ่มต้นและไม่มีค่าเริ่มต้น → คำนวณให้ทันทีตอนเลือกยา (CHLORPHENIRAMINE bid × 1 สัปดาห์ = 14) ช่องไม่ว่าง · Compact ว่าง
- แท็บเดียวกันมี "จำนวนจ่ายเริ่มต้น" ต่อวิธีใช้ (COR-6722) แสดงโดยไม่ขึ้นกับ flag นี้
- สำรวจ Compact โดยไม่เขียนข้อมูล: ต้องตอบ `PUT /cortex-api/drafts` ปลอม ไม่งั้นช่องค้นยาถูกล็อก ("บันทึกฉบับร่างในตะกร้าไม่สำเร็จ") — ตัวอย่าง `readOnly()` ใน `mock-data/_explore-1541.spec.ts`
- ยาที่แก้ค่าได้ปลอดภัย (ไม่มีกฎ CDSS / หมายเหตุ / DUE / PA · มีคลัง): MED0001159 CHLORPHENIRAMINE 4 MG (47064) · MED0001162 CETIRIZINE 10 MG (47067) · MED0000876 SIMETHICONE 80 MG (46781) — INDOMETHACIN 25 MG (MED0001018) ไม่ผูกคลังยา หน่วย capsule

### ใบ ยส.5 (ยาเสพติดประเภท 2) หลังส่งคำสั่งยา OPD — SBH Dev 23 ธ.ค. 2026 (SBH-1240 · `index-B1cZMOmr.js`)

- เทมเพลต `SBH_YS5` (id 1 · `MEDICATION_ORDER_ATTACHMENT` → report id **71**) ผูกไว้ 2 ยา: **MED0000637 MORPHINE 10 MG SR TABLET** (สั่งได้) · MED0000626 MORPHINE ฉีด **ติด DUE** (ปุ่ม เพิ่มลงตะกร้า disabled) · ดูจาก `GET /cortex-api/medication-authorization-form-assignments?active=true`
- ส่งคำสั่งสำเร็จ → แผง "สร้างเอกสาร" เปิดฟอร์ม `ใบสั่งจ่ายยาเสพติดให้โทษในประเภท ๒ (แบบ ยส.5)` เอง · เติมชื่อแพทย์ / เลข ว. / คำนำหน้า / ชื่อผู้ป่วย / โทรศัพท์ / ยา / จำนวน (ไม่มีหน่วย) · **ที่อยู่ผู้ป่วยและวันที่ว่าง** · เปิดจากเมนู สร้างเอกสาร (ประเภท "เอกสารแนบคำสั่งยา") = ว่างทุกช่อง
- ช่องบังคับ: ชื่อผู้ป่วย · วันที่ออกใบสั่งยา · ลายเซ็นผู้สั่งยา (`canvas[aria-label="prescriber-signature"]`) — รายการยา / จำนวน ไม่บังคับ และจำนวนรับตัวอักษรได้ · ข้อความ `opdMedicationDocumentRequiredError: <ช่อง>` (SBH-4795)
- บันทึก → `POST /cortex-api/reports/generate` (header `x-document-id`) + พิมพ์อัตโนมัติ `localhost:8081/print/laser` · PDF 595×420 pt (ครึ่ง A4) · ท้ายใบ "สร้างเอกสารวันที่ …"
- เอกสารที่บันทึกแล้ว: แถวมี ดูข้อมูล / ดาวน์โหลด / แก้ไข · เมนู ⋮ มี พิมพ์ / ดาวน์โหลด — **ไม่มีลบ**
- จำลองให้ยาอื่นผูกฟอร์ม (ทดสอบ 3 / 4 รายการ): `page.route` ที่ `medication-authorization-form-assignments?` + `/resolve` ขอคำตอบของ MED0000637 แล้วเปลี่ยนรหัสกลับ (ดูสเปก SBH-1240)
- สิทธิ์ดู `narcotic-category2-prescription:view` — Super_User / Doctor / Nurse มีครบ
- ⚠ flag ปิด → `PUT /cortex-api/medications/<id>` ที่มี `defaultOrderDispense` ตอบ **403 FeatureFlagDisabled** ("Medication default order dispense is disabled") — จำลอง flag ในเบราว์เซอร์จึงบันทึกค่าเริ่มต้นไม่ได้ (ลองรัน SBH-1541 23 ธ.ค. · `mock-data/_trial-1541.spec.ts` จำลองค่าในคำตอบ graphql)

### ประวัติใบยาแบบเดิม (v1) ในหน้าสร้างใบยา — SBH Dev 23 ธ.ค. 2026 (SBH-1304)

- แผง `[class*="_prescription-history-container"]` · การ์ดใบยา `button[class*="_prescription-card"]` · ตารางรายละเอียด `[class*="_prescription-table-wrapper"]` คอลัมน์ ยา/เวชภัณฑ์ · Syntax · วิธีใช้ · วิธีใช้เพิ่มเติม · จำนวน · หน่วย · ผู้สั่ง · Drug Alert · หมายเหตุ (กว้างเกินแผง ต้องเลื่อนแนวนอน)
- ช่องค้นยา `.ant-select[aria-label="ค้นหาด้วยชื่อยา"]` · แถบ "กำลังแสดงใบยาทั้งหมดที่มี …" + "แสดงรายการใบยาทั้งหมด" · ไม่พบ = "ไม่พบใบยาที่มี <ยา>"
- ฟอร์มสั่งยา: `#remark` ("หมายเหตุถึงพี่พยาบาล") ส่งใน `UpsertOpdOrder` แต่ใบยาที่สร้างได้ `remark: null` · `#additionalDirectionDescription` เก็บและแสดงที่คอลัมน์ วิธีใช้เพิ่มเติม
- เปิดจากเมนูผู้ป่วย `li.ant-menu-item` "ประวัติใบยา" — เมนูกางค้างทับแผง คลิกที่ว่างบนแถบแท็บให้หุบ (วัดความกว้างเมนู < 80 · ไอคอนยังนับว่า visible)
- หน้าห้องยา Order รอยืนยัน: กรอกช่วงวันที่หลังหน้าโหลดเสร็จ (เร็วไปถูกเติมเป็นวันนี้ทับ) · กดแถวตอนยังโหลดอยู่หน้าไม่เปลี่ยน

### หมายเหตุยาของแพทย์ (`#remark`) ที่ห้องยา — SBH Dev 23 ธ.ค. 2026 (SBH-1304)
- Order รอยืนยัน: คอลัมน์ "หมายเหตุ" แสดงเป็นไอคอน (innerText ว่าง) ต้อง hover แล้วอ่าน `.ant-tooltip` — อย่าสรุปว่าว่างจากข้อความในช่อง
- หลังกดสร้างใบยา `remark` ของใบยาเป็น null (ใบยาและประวัติใบยาไม่แสดง) · "วิธีใช้เพิ่มเติม" ติดไปครบ · ร่างการ์ดบั๊ก `test-cases/drafts/SBH-1304_bug-card_draft.md`
