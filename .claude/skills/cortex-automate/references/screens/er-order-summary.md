# ความรู้หน้าจอ — Order Summary ของ ER (Note แพทย์ / พยาบาล · Sign · งานยาพยาบาล · ส่วนก่อน admit)

แยกจาก `screens/er.md` (ไฟล์นั้นเกิน 100 KB) · ส่วนปุ่มงานพยาบาลของ หัตถการ / รังสี / Lab / เวชภัณฑ์ (SBH-3158) ยังอยู่ที่ `er.md` หัวข้อ "Order Summary ER"
สเปก: `tests/modules/er/SBH-2593-order-summary-improve.spec.ts`

### SBH-2593 Improve Order Summary ER (dev-x 31 ต.ค. 2026 · ไฟล์แอป index-CAlFiC-E.js → DJaj9lPY.js ระหว่างวัน · locale `/cortex/locale/th/er-order-summary.json`)

**ข้อมูลตั้งต้น**
- ยาบน dev-x ที่ใช้ได้ (R25): `med0000006` UTO LINCOMYCIN · `med0000007` GPO-L-ONE (NED) · `med0000008` CLINDAVID-300 — **`med0000005` เพิ่มลงตะกร้าไม่ผ่าน** (กดแล้วไม่มีคำสั่งออก · ตรงกับ SBH-1181 ที่เจอ Route ผิด)
- ฟอร์มยาใน One Day Order ต้องมี ขนาดยา · Route · ความถี่ · จำนวนที่จ่าย → ใช้ `addMedicineToCart` (mock-data/uat-play.ts) + บังคับ **OralRoute** ใน `beforeAdd` (helper บางรอบเลือก OticRoute → "เกิดข้อผิดพลาดในระบบ")
- **ยาที่อยู่ในตะกร้า (ยังไม่กด ส่งคำสั่ง) = ยังไม่ลงนาม** → Order Summary แสดงแถวพร้อมปุ่ม `Sign` · กด ส่งคำสั่ง ใน One Day Order = ลงนามทั้ง EN (`submitOrders(page, [])`)
- เพิ่มยาตัวเดิมซ้ำ: Drug Alert "Drug Duplication" (timeBasis CURRENT_ORDER) ตอนเพิ่มลงตะกร้า → ใส่เหตุผล + ยืนยันการสั่งออเดอร์ · `addMedicineToCart` ไม่กดเพิ่มถ้ามีแถวรหัสเดียวกันอยู่แล้ว → ต้องกด `plus เพิ่มลงตะกร้า` เอง
- **ลงนาม Disposition แล้วยาที่ค้างลงนามทั้งหมด (รวมที่เพิ่มทีหลัง) กลายเป็นลงนามแล้ว** — ห้ามทำ Disposition ระหว่างเทส Sign

**ER OPD (ยังไม่มี AN)**
- คอลัมน์ซ้าย: ปุ่มหัวส่วน `Progress Note (แพทย์) <n> รายการ ล่าสุด <วัน เวลา>` (`aria-expanded`) + `เพิ่ม Progress` · ล่าง `Nurse Focus Note (พยาบาล) <n> Focus ล่าสุด …` + `เพิ่ม Nurse Note` + แท็บ Focus / Resolved · ไม่มี dropdown · บัญชี Nurse ไม่เห็นปุ่ม `เพิ่ม Progress`
- เพิ่ม Progress → dialog `Progress Note (แพทย์)`: Perform time (datetime-local) + textbox S / O / A / P (คลิกแล้วพิมพ์) → `บันทึก` → `POST …/openehr/v1/ehr/<ehr>/contribution` 201 → รายการ "<วัน เวลา> · สร้าง: <ชื่อ> · รายละเอียด S: O: A: P:"
- เพิ่ม Nurse Note → dialog แบบเดียวกับ ER Nursing Records (`fillNurseNote` / `saveNurseNote` ใน er-nursing-records.ts) → การ์ด `F: <Focus>`
- ปุ่มหัวส่วนกดพับ / ขยาย: `aria-expanded` true ↔ false · พับแล้วรายการหาย หัวยังมีจำนวน + เวลาล่าสุด
- ORDER FOR ONE DAY: การ์ดหัว `ยา` (คอลัมน์ … · ลงนาม · … · Action) · ปุ่มบนตาราง `Sign All (n)` (n = ค้างลงนาม) · `รับ Order ทั้งหมด (n)` (n = รอรับ รวมหัตถการ) · ไม่มีคอลัมน์สถานะงานพยาบาล / ห้องยา
- แถวยังไม่ลงนาม: ปุ่ม `Sign` อย่างเดียว · ลงนามแล้ว: ช่องลงนามเป็นไอคอนถูกสีเขียว + ปุ่ม `รับ Order` `ให้ยาแล้ว` `ยกเลิก Order` (รับแล้วเหลือ ให้ยาแล้ว / ยกเลิก Order · ให้ยาแล้ว / ยกเลิกแล้ว ไม่มีปุ่ม)
- Sign ในแถว → graphql `SignOPDOrders {en, requestIds:[1 ตัว]}` → แจ้งเตือน `ส่งคำสั่งสำเร็จ` (ไม่มี dialog) · ติ๊กหลายแถว → แถบ `[class*="_bulk-bar_"]` "เลือก n รายการ" ปุ่ม `Sign (n)` `รับ Order (n)` `ให้ยาแล้ว (n)` `เสร็จสิ้น (n)` `ยกเลิก Order (n)` `ล้างการเลือก` — นับเฉพาะรายการที่ทำได้ (ติ๊กยาที่ยังไม่ลงนาม = Sign (1) · ปุ่มพยาบาล (0) กดไม่ได้)
- ให้ยาแล้ว → dialog `บันทึกให้ยาแล้ว` (ผู้ให้ยา select + เวลา) → `…/complete` · ยกเลิก Order → dialog `ยกเลิก Order` แจ้ง "ยกเลิกเฉพาะงานของพยาบาล คำสั่งยา ใบยา และค่าใช้จ่ายยังอยู่ …" · เหตุผล (ไม่บังคับ) ผู้ป่วยปฏิเสธ / แพทย์สั่งหยุด / อื่น ๆ + หมายเหตุ → `ยืนยันยกเลิก` / `ปิด`
- "รวมค่าใช้จ่าย (วันนี้)" ใน Order Summary = แถว `รวมทั้งหมด` แถวเดียว (หน้า One Day Order ยังแยก MEDICATION / ACTIVITY …)
- **บัญชี Nurse (x-nurse) เห็นปุ่ม `Sign` / `Sign All` ด้วย** (AC สิทธิ์ไม่อยู่ในรอบทดสอบ — ข้อสังเกต)
- งานยาใน API `GET /er/nurse-tasks?en=` source MEDICATION · `sourceRef.itemId` = requestId · PENDING / RUNNING / DONE / CANCELLED · ผู้ป่วยสำรวจ: แถวที่ออกใบยา + ลงนาม Disposition แล้วเป็น RUNNING เองโดยไม่ได้กด รับ Order (ยังไม่รู้ว่าขั้นไหนทำ — เทส C จดก่อน / หลังออกใบยา)

**ห้องยา / การเงิน**
- ยา ER ที่ลงนามแล้วเข้า **ห้องยา A** (ช่องบริการตัวแรก = 5) แท็บ Order รอยืนยัน · คิว R00x · คลินิก "ER - ห้องตรวจนอกเวลาราชการ" · ห้องยาชั้น 1 / ผู้ป่วยนอก 1 ไม่มี · หน้ารับออเดอร์แสดงเฉพาะยาที่ลงนามแล้ว · `สร้างใบยา` → `POST /opd/prescriptions` {prescriptionId} (แจ้ง "พิมพ์ใบสั่งยาและฉลากยาไม่สำเร็จ" — ไม่มีเครื่องพิมพ์ ไม่กระทบ)
- ใบยา: `GET /cortex-api/prescriptions/<เลข>` → medications[].careflowStep ("Prescription issued") / currentState
- การเงิน `/cortex/cashier/patients/<HN>/accounts/<VN>/charge-items`: แถว Encounter "… order ยืนยันแล้ว <เลขใบยา> - รอจัด" + แถวค่าใช้จ่าย "med000000x - … รอตั้งเบิก"

**ER IPD (มี AN)**
- มุมมองเปลี่ยนเมื่อ `GET /er/encounters/<EN>` มี `an` — **AN จากเมนูขวา "จัดการ Admission" ไม่ผูก** (`an: null` แม้ลงนาม Disposition แบบ "รับไว้รักษาต่อIPD") · ต้อง Admit Request → แอป **ศูนย์จัดการเตียง** `/cortex/admission-center/admission-management?tab=admit-request-list` แถว HN → `สร้าง AN` (หน้า `?admitRequestId=…&actions=admission`) → เลือก เลขเตียง (SBH0xx) · ประเภทการรับ Admit · รับ Admit จาก → `check ส่งข้อมูล` → ยืนยัน → `บันทึกข้อมูลสำเร็จ “AN <เลข>”` (ผู้ป่วยที่มี AN แบบไม่ผูกอยู่แล้วสร้างซ้ำได้ "เกิดข้อผิดพลาดในระบบ") · การจองเตียงผู้ใช้อนุญาตเฉพาะการ์ดนี้ (R80)
- หน้า: แถบ `สั่งบน AN <AN> · รอเตียง` + `รีเฟรชสถานะการ admit` · ปุ่มหัว `ORDER FOR ONE DAY (ก่อน admit) <n> รายการ ราคารวม … เครดิต … จ่าย …` **เปิดมา aria-expanded=false** (careMenu ที่คลิก ready = หัวส่วนนี้ จะขยายมันเอง — ห้ามใช้หัวส่วนเป็น ready) · ขยายแล้วไม่มีการ์ด ICD9-CM / Instrument ที่ว่าง · ไม่มีคำสั่งก่อน admit = ไม่มีส่วนนี้
- ส่วนของ AN: ตัวเลือก สรุปรายวัน / สรุป Admission / Sign All / Show Inactive / แสดงแบบแท็บ · คอลัมน์ Note แบบ ER · ORDER FOR ONE DAY แถบ `รับไว้รักษา: … วันที่รับเข้าเตียง: - วันที่สร้าง AN: … PDx: K30 - Functional dyspepsia` + "Admit Ward … สั่งโดย …"
- หอผู้ป่วย `/cortex/next/patients/<HN>?an=<AN>&fromApp=ipd` แผง IPD Summary ตั้งต้น "แสดงแบบฟิลเตอร์" (มีแถบรับไว้รักษาเดิม) · "แสดงแบบแท็บ" = Note มี dropdown `แพทย์` / พยาบาล · ไม่มีแถบรับไว้รักษา

- **ปุ่ม `+` ท้ายหัว ORDER FOR CONTINUE** (context ER `fromApp=er` ผู้ป่วยมี AN รอเตียง · dev-x 4 พ.ย. 2026): เปิดหน้าต่างลอย `Physician Order` (ประเภท `One Day Order` / `Continue Order` · ค้นหา · ตะกร้า · ปุ่ม `บันทึก` หัวหน้าต่าง) — **บันทึกไม่ได้ทุกแบบ** toast "บริบทของคำสั่งยาไม่ถูกต้อง" (`upsertIpdOrder` → ErrMedicationOrderInvalidContext · ส่ง encounterEn = EN ER) = บั๊ก SBH-3884 · สั่งบน AN ให้ใช้ context IPD (`ipdContinueOrder` ใน helpers/functions/ipd-admit.ts) · เมนูขวา context ER ไม่มี `Physician Order` มีแค่ `One Day Order` (แผง Order แบบ OPD) · หัตถการในหน้าต่างนี้ปุ่มชื่อ `เพิ่มลงตะกร้า` (ยา = `เพิ่มออเดอร์`) · ยาที่กด `เพิ่มออเดอร์` เร็วก่อนวิธีใช้สร้างเสร็จ ขึ้น toast "กรุณาระบุวิธีใช้งาน" (รอ ~2.5 วิ หลังกรอกขนาดยา) · ยาซ้ำกับที่สั่งบน AN แล้ว เด้ง `Drug Alert` ต้องกรอก `ระบุเหตุผล` → `ยืนยันการสั่งออเดอร์`

**OPD (ไม่กระทบ)**
- ไม่มีเมนูขวาชื่อ Order Summary · เมนู `คำสั่งการรักษา` + สวิตช์ `ดูรวม` (`[class*="_opd-summary-version-switch_"] [role=switch]`) V2 (checked) = Order Form · V1 = แบบ Order Summary (คอลัมน์ ลงนาม · การ์ด ICD9-CM "ไม่มีข้อมูล" + Add ICD9-CM · Instrument) — ทั้ง 2 แบบไม่มีปุ่มงานพยาบาล · สลับแล้วคืนค่าเดิม
- ผู้ป่วย OPD ใช้อ่าน: AUTO MockOrder1022140821 HN 6932050 · V69102227565 · E69102232339 (med0000008 + ECG + Lab + X-ray ส่งคำสั่งแล้ว)

**ผู้ป่วยสำรวจ 31 ต.ค. (AUTO · ทิ้งไว้ R11)**: Os2593X HN 6932341 (Disposition With Approval ลงนามแล้ว · ใบยา 691031-01001) · Os2593Y HN 6932352 (AN 6903027 แบบไม่ผูก + Admit Request ค้าง · Disposition รับไว้รักษาต่อIPD) · Os2593Z HN 6932356 (AN 6903029 ผูก ER · เตียง SBH009)

### SBH-2265 ปุ่มเมนู "พิมพ์บัตรคิวและใบนำทาง ER" (dev-x 3 พ.ย. 2026 · ไฟล์แอป index-D-2VfyUS.js · flag `reception.visit-slip.print` = true)

- ปุ่ม `getByRole('main').getByRole('button', { name: 'พิมพ์บัตรคิวและใบนำทาง ER', exact: true })` มุมขวาบนของ Order Summary (อย่าใช้ regex /พิมพ์บัตรคิว/ — ชนปุ่ม "พิมพ์บัตรคิว / พิมพ์ OPD Slip" ที่แถบหัวผู้ป่วย) · แผง Overview ที่โหลดตามหลังทับ Order Summary → วนกดเมนูจนปุ่มนี้อยู่ 3 วิ
- หน้าต่าง `getByRole('dialog', { name: 'พิมพ์บัตรคิวและใบนำทาง ER' })`: หัว "คิวรับยา การเงิน และบริการ" + แถว `div.ant-flex-justify-space-between` ข้อความ "คิวการเงินชั้น 1 · R001" / "คิวรับยาหุ่นยนต์ (Robot) · R001" + ปุ่ม `พิมพ์บัตรคิว <เลข>` — **แถวคิวโหลดตามหลัง destinations** (อ่านทันทีได้ 0 แถว → `expect.poll` count > 0) · คิวเกิดเมื่อมียาที่ส่งคำสั่งแล้ว
- กดพิมพ์บัตรคิว → `POST /cortex-api/queues/print {queueFifoIds:[…]}` → zip `queue-1.pdf` แล้วส่งงานพิมพ์ `localhost:8081/print/thermal` (ดักด้วย `captureGeneratedDocs` + `capturePrintJobs`) · บัตร ER หัวข้อ / การจัดวางเหมือนบัตร OPD ทุกบรรทัด
- section `section[aria-label="ใบนำทางไปจุดบริการอื่น"]` component เดียวกับ OPD (SBH-2233) · หน้าต่างเรียก `GET /visits/<VN>/visit-slip/destinations?en=<EN ของ ER>` → `[]` ทุก Visit ER (Order จาก ER ได้ Encounter LAB / IMAGING / ACTIVITY ของตัวเอง) → "ไม่มีจุดบริการถัดไปสำหรับ Visit นี้" = บั๊ก SBH-3879 · ไม่ส่ง en: Lab → QSU 2 "ห้องเจาะเลือด ชั้น 1" · Imaging / Activity (PROC1) จาก ER = "destination location is incomplete"
- รหัสหน่วยบริการ dev-x (graphql `queueServiceUnits{id code info}`): `23` = QSU 344 ห้องปฏิบัติการ ชั้น 6 · `q-img` = QSU 23 ห้อง(X-ray) · `100` = QSU 347 ห้องหัตถการ · `q-lab` = QSU 2 · `q-echo` = QSU 36 (ECG 89.52)
- หัตถการ: `NUH-OS-ACT-019` / `NUH-OS-ACT-024` เพิ่มลงตะกร้าไม่ได้ · `PROC1` ส่งได้ · ยังไม่พบหัตถการที่ไปห้องหัตถการ
- ฟอร์มคัดกรอง ER (dev-x 3 พ.ย.): ช่อง "โซน *" บังคับ ระบบไม่เลือกโซนแนะนำให้แล้ว → กดปุ่มโซนที่มีป้าย "แนะนำ" ก่อน `saveErTriageForm` (helper ร่วมยังไม่เลือกให้ — แก้ในสเปก SBH-2265)
- ผู้ป่วย: A HN 6932607 (VN V69110328273 · ปิด Visit ไม่ได้ 400 ErrAccountHasUninvoicedItems — ทิ้งไว้ R11) · B HN 6932610 (ปิดแล้ว) · OPD สำหรับบัตรคิวเทียบ HN 6932033 (SBH-2233)

- **SBH Prod 9 พ.ย. 2026 (Retest · ไฟล์แอป index-BzaOJieR.js · flag เปิด):** หน้าต่างส่ง en ของ ER แล้วได้ปลายทาง (SBH-3879 ข้อ 1 แก้แล้ว) · แถวคิวชื่อ **"ชำระเงิน · M009" / "ยากลาง · M009"** (dev-x "คิวการเงินชั้น 1" / "คิวรับยาหุ่นยนต์") · หน่วยบริการ Prod (graphql `queueServiceUnits(pagination:{page:1, perPage:1000}){data{id code info{th{name}}}}` 19 ตัว): Lab → QSU 2 q-lab "ห้องเจาะเลือด ชั้น 1" / สถานที่ "ห้องปฏิบัติการ ชั้น 6" · X-ray IMG0000012 → QSU 55 q-img "ห้องรังสีวินิจฉัย ชั้น 4" / "ห้องรังสีและฟลูออโรสโคปี (mock)" (ขึ้นบรรทัดใหม่บนใบ) · **ไม่มีหน่วย "ห้องหัตถการ"** — ECG ACT0005224 ไม่มีปลายทาง · ACT0000062 ส่งคำสั่งไม่ผ่าน (read-only transaction) · ใบนำทางหัว "โรงพยาบาลมหาวิทยาลัยนเรศวร" · ไม่มีบรรทัดสิทธิ · บาร์โค้ด Code 128 = HN · บัตรคิวรับยาหัว "การเงิน - ห้องยา ชั้น" ถูกตัด · รอบแรกหน้าต่างพิมพ์ปิดเองครั้งเดียว (รอบหลังจับเวลาด้วย MutationObserver ไม่เกิด) → spec เปิดใหม่ก่อนทุก TC (`ensurePrintDialog`)
### SBH-2593 บน SBH Prod (5 พ.ย. 2026 · ไฟล์แอป index-DzlXVn5O.js → deploy ~16:00 เป็น index-99eaMnEa.js · decisions R124)
- ยาที่ใช้: `MED0000260` NEVIRAPINE 200 MG+LAMIVUDINE 150 MG+STAVUDINE 30 MG (Route มีแค่ **IntravenousRoute** — ห้ามบังคับ OralRoute แบบ dev-x) · `MED0000318` MERCAPTOPURINE 50 MG TABLET · `MED0000756` DEXAMETHASONE 5 MG/ML, 1 ML INJECTION · หัตถการ `ACT0000062` (Prod ค้น 89.52 ไม่เจอ) **ลงรหัส ICD9-CM 0613 ให้เอง** → การ์ด ICD9-CM ในส่วนก่อน admit ไม่ว่าง
- งานยา (`/er/nurse-tasks`) เกิดตั้งแต่เพิ่มลงตะกร้า (PENDING) แม้ยังไม่ลงนาม → จำนวน PENDING ใน API ≠ "(n)" ของ `รับ Order ทั้งหมด` (นับเฉพาะลงนามแล้ว)
- `รับ Order ทั้งหมด (n)` ยิง `POST …/medication:<id>/accept` พร้อมกัน n คำขอ · 17:11 คำขอ 1 ใน 3 ตอบ 500 `failed to accept nurse task` → แจ้งเตือนแดง "ดำเนินการไม่สำเร็จ 1 รายการ — <ยา>: เกิดข้อผิดพลาดในระบบ" + เขียว "รับ Order แล้ว 2 รายการ" (TC-018 Failed · กดซ้ำรายการเดียวสำเร็จ)
- ห้องยา ER = **ห้องยาชั้น 1** (มุมขวาบน + "คลังยาสำหรับหักสต็อก — ห้องยาชั้น 1" · คลังยา A) · ยาที่ขึ้น "ไม่พบข้อมูลคลัง" (MED0000756) ทำให้ `สร้างใบยา` ได้ 400 "คำขอไม่ถูกต้อง" → เอาติ๊กแถวนั้นออกแล้วสร้างได้ (ใบยา 691105-01003) · ออกใบยาแล้วงานยาพยาบาล**ไม่เปลี่ยนเอง** (อาการ SBH-3455 ของ dev-x ไม่เกิดบน Prod)
- ยาซ้ำ: เพิ่มลงตะกร้า → Drug Alert "Drug Duplication" · Sign แถวยาซ้ำจาก Order Summary ลงนามทันที · แต่ `ส่งคำสั่ง` ใน OPD Order Form เด้ง Drug Alert อีกครั้ง (ป้าย `PENDING_BATCH` · ช่องระบุเหตุผลบังคับ · key ดิบ copyReasonToAll / matchBasis / timeBasis) — `SignOPDOrders` ตอบ (accepted=false) **ก่อน** หน้าต่างขึ้น ต้องเช็ค accepted
- หน้าการเงิน: แถวยาโหลดช่องไม่พร้อมกัน อ่านทันทีได้ค่าต่างจากรอบถัดไป → อ่านซ้ำจนนิ่ง · หลัง deploy มีปุ่มข้อความดิบ `actions.retry`
- OPD: สวิตช์ "ดูรวม" (V1) บน Prod = หน้ารวมทุกฟอร์ม (OPD Note + Order + ค่าแพทย์) ไม่ใช่หน้า Order Summary แบบ dev-x · ผู้ป่วยที่มีแต่ยาไม่มีการ์ด ICD9-CM / Instrument ทั้ง V1 / V2 (TC-034 ตรวจไม่ได้)
- Admit (ศูนย์จัดการเตียง): หออายุรกรรม ชาย · ตัวเลือกเตียงแรก **Sur1** (ผ่าตัดวันเดียวกลับ / OPD ใน รพ.) ได้ทั้ง AN 6900047 และ 6900048
- ความไม่นิ่งช่วงเย็น: ฟอร์มคัดกรอง "เก็บร่างไม่สำเร็จ … ลองเก็บร่างอีกครั้ง" (saveErTriageForm กดให้แล้ว) · `POST /er/visits` 500 "Failed to open ER visit" หลังลงทะเบียน (เปิด Visit ให้ HN เดิมด้วย `SBH2593_<X>_HN`) · แอปค้างวงโหลดเต็มจอ 60–150 วิเป็นพักๆ · Visit ผู้ป่วยทดสอบถูกคนอื่นยกเลิกด้วยบัญชี user1 (เหตุผล "test") — เช็ค `latestStatusCode` ก่อนทำต่อรายเดิม
- **SBH Prod 12 พ.ย. 2026 (หลัง dev แก้ SBH-3879 รอบ 3):** หน่วยบริการ code `100` "ห้องหัตถการ" = QSU 145 ผูกสถานที่ 181 "ห้องหัตถการ" (PROC_ROOM) · หัตถการที่ยังไม่กำหนดห้อง (ECG ACT0005224) ขึ้นใบนำทางห้องหัตถการ + พิมพ์ได้ · ต้นเหตุเดิมอยู่ที่ view `er_visit_slip_destination_sections_v` (INNER JOIN ตัดแถวไม่มีห้อง) · API แบบไม่ส่ง en ยังไม่คืน activity (หน้าต่างใช้แบบส่ง en)

### SBH-2118 ER IPD Continue Order — ผู้ป่วยมี AN รอเตียง (dev-x 13 พ.ย. 2026 · ไฟล์แอป index-Cm6XENKM → DOkoi7MP → DmOmZw0K → sISv2qHu ในงานเดียว · decisions R211 · spec `tests/modules/er/SBH-2118-er-ipd-continue-order.spec.ts`)

- config admission อ่านได้โดยไม่เปิดหน้า: graphql `query { config(name: "config") { enableAdmissionCreateAnWithoutBedReservation enableAdmissionCreateAnAssignmentSection … } }` (token password grant) — dev-x 13 พ.ย. = false / false → สร้าง AN ต้องเลือกเตียง (ใช้ SBHAUTO-xx ตาม R97 · `pickFreeBed`)
- ปุ่ม `+` ท้ายหัว **ORDER FOR ONE DAY** และ **ORDER FOR CONTINUE** เปิดหน้าต่างลอยเดียวกัน `Physician Order` (ปุ่มประเภท `One Day Order` / `Continue Order` · แพทย์ผู้สั่ง · ช่องค้น "ค้นหา ยา, เวชภัณฑ์, แล็บ, รังสี, หัตถการ..." + select หมวด "ทั้งหมด" · `บันทึก` หัวหน้าต่าง = `UpsertIpdOrder` → toast "เพิ่ม/แก้ไข Order สำเร็จ") · ประเภท One Day มีปุ่ม Remed / Re-Lab / Re-Imaging · Continue มีแค่ Remed
- รหัส dev-x ที่สั่งได้แบบ One Day: ยา med0000008 · Lab SBHLAB5 (ตัวเลือกแสดง "Glucose in Serum or Plasma (32203)" ป้าย Lab ไม่มีรหัส) · IMG SBHIMG1 "[SBHIMG1] CHEST (41003)" (มีฟอร์มรายละเอียด Order: เร่งด่วน / ประเภท วันนี้ / เหตุผล / ข้อมูลทางคลินิก · แอปเช็ค `/imaging-orders/duplicate-period/evaluate` ก่อนบันทึก) · หัตถการ 89.52 ECG
- **ประเภท Continue Order ค้น Lab / IMG ไม่มีตัวเลือก** (ค้นรหัสว่าง · ค้นชื่อได้แต่ยา / เวชภัณฑ์) · หัตถการแบบ Continue บันทึกได้แต่ไปแสดงฝั่ง ORDER FOR ONE DAY (SBH-2292 ข้อ 7 ยังพบ 13 พ.ย.)
- แถวรายการใน Order Summary (ยังไม่ Sign): ปุ่ม `Sign` + ⋮ · IMG มี `Input form` / `ดาวน์โหลด` · ยาที่ Sign แล้ว (`SignIPDOrdersByIds` accepted) ย้ายไปกลุ่ม "<วันเวลา> สั่งโดย … บันทึกโดย …" ท้ายช่อง + ชิป `รอพยาบาลรับ` · บัญชี user1 เมนู ⋮ = แก้ไข / ยกเลิก · **บัญชี Nurse มีปุ่ม `รับออเดอร์`** → `AcknowledgeIPDOrders` → "บันทึกข้อมูลสำเร็จ" → ชิป `รับแล้ว`
- ห้องยา IPD: `/cortex/pharmacy/ipd/medication-orders` → select `เลือกห้องยา` (ห้องยาผู้ป่วยใน 1 ตามที่แถวยาบอก "ห้องยา: ห้องยาผู้ป่วยใน 1") → `ส่ง` → หน้า "จัดรายการสั่งยา" แท็บ Order รอยืนยัน (2 หน้า) · ช่อง `ค้นหา AN, HN` + Enter → แถว In hospital / สั่งเมื่อ / HN / ชื่อ / หอ / ผู้สั่ง
- หน้าส่วน AN `/cortex/next/patients/<HN>?an=<AN>&fromApp=ipd`: แถบ `AN <เลข>` · `ตำแหน่งปัจจุบัน` (ant-select ค่าตั้งต้น = หอปลายทางของ Admit Order เช่น "หออายุรกรรม ชาย" · ตัวเลือก 87 รายการ คลินิก + หอผู้ป่วย มี "แผนกฉุกเฉิน") · `บันทึกเวลามาถึง` · หอ + 🛏 "-" (ยังไม่ลงเตียง) · สถานะAN กำลังรักษา
- ศูนย์จัดการเตียง (dev-x 13 พ.ย. 17:2x รอบหนึ่ง): แถวคำขอ Admit ไม่มีปุ่ม `สร้าง AN` เหลือ ⋮ คอลัมน์ "จัดการ" (รอบถัดไปปุ่มกลับมา) — helper ใน spec หาในเมนู ⋮ สำรอง · `createAdmitRequest` เลือก "จากแผนก" ได้ "นิติเวช" (ไม่มีตัวเลือกฉุกเฉินในรายการ)
