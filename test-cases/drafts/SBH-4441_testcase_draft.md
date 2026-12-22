# Draft Test Structure — SBH-4441

> สถานะ: **สร้างใน Linear แล้ว 15 ธ.ค. 2026 (ห้ามสร้างซ้ำ)** · EXE SBH-5004 · Scenario HPY SBH-5005 / UHP SBH-5006 · TC-001–021 = SBH-5007–5027 · TC-022 = SBH-5029 (5028 เป็นของคนอื่น) · TC-023–029 = SBH-5030–5036 · สร้างด้วยบัญชี Pearsu · assign Suchat
> - ผู้ใช้ยืนยัน: Env **SBH Dev / SBH Prod** · `QA Module : OPD` + `QA Sub-module / Feature : EMR` · EXE **CT - V2.10.0** · แหล่งข้อมูล = การ์ด + เอกสาร "Validate - ฝากครรภ์" + **หน้าจอจริงบน SBH Dev** (สำรวจแบบอ่านอย่างเดียว 15 ธ.ค.) — จุดที่ขัดกับ Figma / SBH-4664 ลงเป็น gap
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 29 = **32 ใบ** (HPY 22 · UHP 7)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972 (เหมือน SBH-2246 / 2699)
> - การ์ดไม่มี Cycle / VERSION → ใช้ V2.10.0 ตามผู้ใช้เลือก (เหมือน SBH-2699 โปรเจกต์เดียวกัน) · Project: UAT#2 OPD EMR CPOE · Priority การ์ดแม่ Urgent

Requirement: SBH-4441 — [GYNE ] [ EMR ] ANC Form Nurse & Doctor
URL: https://linear.app/cortexcloud/issue/SBH-4441
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Urgent · State: Ready for Testing
Assignee: Suchat · สร้างโดย Natthaphat (MOD) · Labels: Natthaphat ( MOD ) 🙈, Gyne Clinic, Feature for golive - SBH
Sub-Issue: SBH-4664 (งาน Dev · Done on dev-x) · การ์ดที่รวมเข้ามา: SBH-4648 (Duplicate · ไม่มี EXE / TC เดิม) · เอกสาร: Validate - ฝากครรภ์ · **ไม่มี EXE / TC เดิม**

## หน้าจอจริงบน SBH Dev (สำรวจ 15 ธ.ค. 2026 · APP_VERSION v2.10.0-rc-2-sbh-1)

- แอปทำตาม **SBH-4664** ไม่ใช่ Figma: ไม่มีแท็บ "บันทึกตรวจครรภ์" · ไม่มีปุ่ม "เริ่มบันทึกการตั้งครรภ์ใหม่" · ไม่มีคอลัมน์ "จัดการ" (แก้ไข / ลบแถว)
- ฟอร์มพยาบาล **ANC Registration Header** (Preset "ANC nurse pre-assessment" = ANC Registration Header + Vital signs + Body metric): เลข ANC ("รอออกเลขเมื่อบันทึก") · อายุครรภ์ (GA) · สถานะการฝากครรภ์ · G / P / A / L · ฝากครรภ์ครั้งแรกที่อื่น · ฝากครรภ์ครั้งแรก GA ≤ 12 สัปดาห์ · LMP · ความแน่นอนของ LMP · EDC ตามรอบเดือน · EDC ที่แก้ไข · เหตุผลการแก้ไข EDC
- ฟอร์มแพทย์ **ANC Examination** (Preset "ANC physician note" = ANC Examination + Diagnosis): ข้อมูลการตั้งครรภ์ (เลข ANC · EDC ที่แก้ไข · GA) · ข้อมูลตรวจครรภ์ครั้งนี้ (วันที่ตรวจ · GA · น้ำหนัก · BP · BMI) · การ์ดแก้ไข LMP / EDC ("บันทึก LMP/EDC") · HOF (dropdown เดียว 8 ตำแหน่ง + 18–45 ซม.) · การดิ้นของทารก · ท่าทารก · FHR (ครั้ง/นาที + ไม่พบ + ไม่ได้ตรวจ) · ผล Ultrasound · หมายเหตุ · บวม · ผลประเมิน
- ตารางติดตามการฝากครรภ์: GA · BP · น้ำหนักแม่ · ระดับยอดมดลูก (HOF) · ท่าทารก · การดิ้นของทารก (FM) · เสียงหัวใจทารก (FHR) · ผล Ultrasound · หมายเหตุ (+ บวม / ผลประเมิน)
- เข้าฟอร์ม: EMR ผู้ป่วย > เมนูขวา "สร้างฟอร์ม" > เลือกฟอร์ม (Visit คลินิกสูติ(ANC) อาจโหลด Preset ให้เอง — ยังไม่ได้ดูใน Visit คลินิกสูติจริง)
- ตรวจจากโค้ดแอป: EDC ตามรอบเดือนเติมให้เอง = LMP + 280 วัน · GA = 280 − (EDC ที่ใช้ − วันที่ตรวจ) โดยใช้ EDC ที่แก้ไขก่อน ถ้าไม่มีใช้ EDC ตามรอบเดือน · ฟอร์มแพทย์บันทึกได้เมื่อมีผลตรวจอย่างน้อย 1 อย่างจาก HOF / ท่าทารก / บวม / การแปลผล / FHR ไม่ได้ตรวจ (การดิ้น · FHR ตัวเลข / ไม่พบ · Ultrasound · หมายเหตุ อย่างเดียวไม่นับ) · 1 Visit บันทึกฟอร์มตรวจครรภ์ได้หลายรายการ
- **ยังไม่เคยเห็นฟอร์มแพทย์ตอนมีเลข ANC บนจอ** — ข้อความ validation ใน TC UHP ยกมาจากโค้ดแอป อาจต้องปรับคำหลังรันรอบแรก

## แผนข้อมูลผู้ป่วย (กันแถวในตารางปนกัน)

| ผู้ป่วย | ใช้กับ TC | ข้อมูล |
|---|---|---|
| A — ผู้ป่วยหญิงใหม่ ไม่มีเลข ANC | 001–008 · 018–022 | Visit 1: พยาบาลลงทะเบียน (G2 P1 A0 L1 · LMP = วันตรวจ − 201 วัน) → แพทย์บันทึกตรวจครรภ์ **ครั้งเดียว**ครบทุกช่อง (HOF 2/3 มากกว่า SP · ดิ้นมากกว่า 10 ครั้งต่อวัน · Cephalic · FHR 140 · Ultrasound · หมายเหตุ) → ปิด Visit · Visit 2: บันทึกตรวจครรภ์ **ครั้งเดียว** (HOF 27 ซม. · FHR 150) |
| B — ผู้ป่วยหญิงที่ลงทะเบียน ANC แล้ว | 009–017 · 025–029 | 1 TC = บันทึก 1 ครั้ง (ได้หลายแถวใน Visit เดียว) · ตรวจที่**แถวล่าสุด** · TC ที่ไม่ได้ทดสอบ HOF ใส่ HOF "ระดับสะดือ" เป็นค่าพื้นฐาน |
| C — ผู้ป่วยหญิงที่ไม่มีเลข ANC | 023 · 024 | ไม่บันทึกอะไรสำเร็จ |

ลำดับรัน: A (001 → 008) → B (009 → 017 · 025 → 029) → A (018 → 022) → C (023 · 024)

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ออกเลข ANC เมื่อพยาบาลบันทึกฟอร์มลงทะเบียน ANC ครั้งแรก | บันทึกสำเร็จ · เลข ANC รูปแบบ YY-NNNN (แทน "รอออกเลขเมื่อบันทึก") · สถานะ = กำลังฝากครรภ์ |
| 002 | HPY | บันทึก G / P / A / L ในฟอร์มลงทะเบียน ANC | เปิดฟอร์มอีกครั้ง G 2 · P 1 · A 0 · L 1 ตรงที่บันทึก |
| 003 | HPY | คำนวณ EDC ตามรอบเดือนจาก LMP + 280 วัน | EDC ตามรอบเดือน = LMP + 280 วัน (เช่น LMP 29/05/2569 → 05/03/2570) · แสดงเป็น พ.ศ. |
| 004 | HPY | คำนวณ GA จาก LMP แสดงเป็นสัปดาห์และวัน | GA = 28W5D (LMP = วันตรวจ − 201 วัน) |
| 005 | HPY | คำนวณ GA จาก Corrected EDC แทน LMP เมื่อระบุ EDC ที่แก้ไข | GA = 25W5D (EDC ที่แก้ไข = วันตรวจ + 100 วัน) · ไม่ใช่ GA จาก LMP |
| 006 | HPY | แสดงข้อมูลการตั้งครรภ์ในฟอร์มตรวจครรภ์ของแพทย์ตรงกับที่พยาบาลบันทึก | เลข ANC · EDC ที่แก้ไข · GA ตรงกับฟอร์มพยาบาล |
| 007 | HPY | แสดงวันที่ตรวจ น้ำหนัก BP และ BMI ของ Visit นี้ในฟอร์มตรวจครรภ์ | วันที่ตรวจ = วันนี้ · น้ำหนัก / BP / BMI ตรงกับสัญญาณชีพของ Visit |
| 008 | HPY | แพทย์แก้ไข Corrected EDC จากฟอร์มตรวจครรภ์แล้ว GA คำนวณใหม่ | บันทึก LMP/EDC สำเร็จ · EDC ที่แก้ไขเป็นค่าใหม่ · GA = 30W0D |
| 009 | HPY | บันทึก HOF แบบเทียบตำแหน่ง (2/3 มากกว่า SP) | บันทึกสำเร็จ · ตารางคอลัมน์ HOF = 2/3 มากกว่า SP |
| 010 | HPY | บันทึก HOF แบบเซนติเมตร (27 ซม.) | บันทึกสำเร็จ · ตารางคอลัมน์ HOF = 27 ซม. |
| 011 | HPY | บันทึกการดิ้นของทารก (ดิ้นมากกว่า 10 ครั้งต่อวัน) | บันทึกสำเร็จ · ตารางคอลัมน์ FM = ดิ้นมากกว่า 10 ครั้งต่อวัน |
| 012 | HPY | บันทึกท่าทารก (Cephalic) | บันทึกสำเร็จ · ตารางคอลัมน์ท่าทารก = Cephalic |
| 013 | HPY | บันทึก FHR เป็นตัวเลขครั้งต่อนาที | บันทึกสำเร็จ · ตารางคอลัมน์ FHR = 140 ครั้ง/นาที |
| 014 | HPY | บันทึก FHR แบบไม่พบ | บันทึกสำเร็จ · ตารางคอลัมน์ FHR = ไม่พบ |
| 015 | HPY | บันทึก FHR แบบไม่ได้ตรวจ | บันทึกสำเร็จ · ตารางคอลัมน์ FHR = ไม่ได้ตรวจ |
| 016 | HPY | บันทึกผล Ultrasound เป็นข้อความอิสระ | บันทึกสำเร็จ · ตารางคอลัมน์ผล Ultrasound = ข้อความที่กรอกครบ |
| 017 | HPY | บันทึกหมายเหตุเป็นข้อความอิสระ | บันทึกสำเร็จ · ตารางคอลัมน์หมายเหตุ = ข้อความที่กรอกครบ |
| 018 | HPY | เปิดฟอร์มตรวจครรภ์ที่บันทึกแล้วกลับมาดูค่าที่บันทึก | HOF / การดิ้น / ท่าทารก / FHR / ผล Ultrasound / หมายเหตุ ตรงที่บันทึกทุกช่อง |
| 019 | HPY | ฝากครรภ์ครั้งถัดไป (Visit ใหม่) ใช้เลข ANC เดิม | ฟอร์มพยาบาล / แพทย์ของ Visit 2 แสดงเลข ANC เดิม · ไม่ออกเลขใหม่ |
| 020 | HPY | ตารางติดตามการฝากครรภ์แสดงประวัติแยกแถวตามวันที่ตรวจของแต่ละ Visit | 2 แถว (Visit 1 · Visit 2) แยกตามวันที่ตรวจ · หัวตารางนับ (2) |
| 021 | HPY | ตารางติดตามการฝากครรภ์แสดง GA น้ำหนัก BP HOF การดิ้น ท่าทารก และ FHR ของแต่ละ Visit | แต่ละแถวมีครบ 7 ค่า ตรงกับที่บันทึกของ Visit นั้น |
| 022 | HPY | บันทึกตรวจครรภ์ Visit ใหม่แล้วข้อมูลของ Visit ก่อนไม่ถูกทับ | แถว Visit 1 ยังเป็นค่าเดิมทุกคอลัมน์ · แถว Visit 2 เป็นค่าใหม่ |
| 023 | UHP | ตรวจสอบแพทย์บันทึกตรวจครรภ์ไม่ได้เมื่อผู้ป่วยยังไม่มีเลข ANC | กล่องเหลือง "ยังไม่มีเลข ANC ที่กำลังใช้งาน กรุณาให้พยาบาลเปิดเลข ANC ก่อนทำการตรวจครรภ์" · ไม่มีช่องกรอก |
| 024 | UHP | ตรวจสอบระบุ LMP เป็นวันในอนาคตแล้วบันทึกไม่ได้ | แจ้ง "LMP ต้องไม่เกินวันนี้" · บันทึกไม่ได้ · ไม่ได้เลข ANC |
| 025 | UHP | ตรวจสอบระบุ FHR ต่ำกว่า 60 ครั้งต่อนาทีแล้วบันทึกไม่ได้ | แจ้ง "FHR ต้องอยู่ระหว่าง 60-220 ครั้ง/นาที" · บันทึกไม่ได้ |
| 026 | UHP | ตรวจสอบระบุ FHR เกิน 220 ครั้งต่อนาทีแล้วบันทึกไม่ได้ | แจ้ง "FHR ต้องอยู่ระหว่าง 60-220 ครั้ง/นาที" · บันทึกไม่ได้ |
| 027 | UHP | ตรวจสอบเลือก FHR ไม่พบพร้อมระบุตัวเลขแล้วบันทึกไม่ได้ | แจ้ง "ไม่พบเสียงหัวใจทารก ต้องไม่มีอัตราการเต้นหัวใจ" · บันทึกไม่ได้ |
| 028 | UHP | ตรวจสอบเลือก FHR ไม่ได้ตรวจพร้อมระบุตัวเลขแล้วบันทึกไม่ได้ | แจ้ง "ไม่ได้ตรวจเสียงหัวใจทารก ต้องไม่มีผลการตรวจเสียงหัวใจ" · บันทึกไม่ได้ |
| 029 | UHP | ตรวจสอบบันทึกฟอร์มตรวจครรภ์โดยไม่กรอกผลตรวจไม่ได้ | แจ้ง "กรุณาระบุผลการตรวจครรภ์อย่างน้อย 1 รายการ …" · บันทึกไม่ได้ |

## ที่มา → TC

| ที่มา | Expected ตามการ์ด / หน้าจอ | TC |
|---|---|---|
| Validate (พยาบาล ครั้งแรก) · Workflow ขั้น 4 | พยาบาลสร้างเลข ANC + G/P/A/L, LMP, EDC | 001, 002 |
| BA Note 2.1.2 · Validate (LMP และ EDC) · Note ข้อ 2 | EDC = LMP + 280 วัน | 003 |
| BA Note 2.2.1 · Validate (GA) | GA อัตโนมัติ รูปแบบ 39W2D | 004 |
| BA Note 2.1.3 · Validate (Corrected EDC) · Note ข้อ 2 | ติ๊ก / ใช้ Corrected EDC แล้ว GA คำนวณจาก EDC แทน LMP | 005 |
| Validate (แพทย์ ยืนยัน GA หรือ Corrected EDC) · Workflow ขั้น 10 | แพทย์ยืนยัน / แก้ LMP / EDC | 006, 008 |
| Validate (GA และข้อมูลทั่วไป) | วันที่ตรวจ น้ำหนัก BP BMI | 007 |
| BA Note 2.3.1 · Validate (HOF) · Note ข้อ 3 | HOF 2 แบบ (ตำแหน่ง / ซม.) | 009, 010 |
| BA Note 2.3.2–2.3.3 · Validate (FM / FP) · Note ข้อ 3 | การดิ้น · ท่าทารก | 011, 012 |
| BA Note 2.3.4 · Validate (FHR) · Note ข้อ 3 | FHR ตัวเลข · ไม่พบ · ไม่ได้ตรวจ | 013, 014, 015 |
| BA Note 2.4 · Validate (ผล Ultrasound และหมายเหตุ) · Note ข้อ 3 | ข้อความอิสระ | 016, 017 |
| Validate Note ข้อ 3 | เปิดกลับมาตรวจค่าที่บันทึก | 018 |
| Validate Note ข้อ 1 · Workflow Follow-up ขั้น 2 | ครั้งถัดไปใช้เลข ANC เดิม Visit แยก | 019 |
| BA Note 1.2.1 (Must have) · Validate Note ข้อ 4 · Workflow Follow-up ขั้น 9 | ตารางทุก Visit แยกตามวันที่ · คอลัมน์ GA น้ำหนัก BP HOF ดิ้น ท่าทารก FHR · ครั้งใหม่ไม่ทับครั้งก่อน | 020, 021, 022 |
| SBH-4664 Gate + หน้าจอจริง | ไม่มีเลข ANC → แพทย์บันทึกไม่ได้ | 023 |
| หน้าจอจริง (โค้ดแอป) · Figma 1.2 | LMP ห้ามวันในอนาคต | 024 |
| หน้าจอจริง (โค้ดแอป) · Figma 2.4 | FHR 60–220 | 025, 026 |
| หน้าจอจริง (โค้ดแอป) · SBH-4664 (แยก ไม่พบ / ไม่ได้ตรวจ) | ไม่พบ / ไม่ได้ตรวจ ต้องไม่มีตัวเลข | 027, 028 |
| หน้าจอจริง (โค้ดแอป) | ต้องกรอกผลตรวจอย่างน้อย 1 รายการ | 029 |

## Requirement gap (ไม่สร้างเป็น TC)

1. **แหล่งข้อมูลขัดกัน — Figma vs แอปจริง**: Figma ให้แพทย์เริ่มครรภ์เองในแท็บ "บันทึกตรวจครรภ์" · Select ครรภ์ที่ N · สิ้นสุดครรภ์จากแผงแพทย์ · บันทึกหลายครั้งต่อ Visit + แก้ไข / ลบแถว (Flow 1 · 3 · 4 · 5 · 6) — แอปจริงทำตาม SBH-4664 (พยาบาลออกเลข ANC · ไม่มีแก้ไข / ลบแถว) → TC อิงแอปจริง · Flow ของ Figma ไม่มี TC
2. **ตัวเลือกการดิ้น / ท่าทารกไม่ตรง BA Note**: BA Note = Cephalic / Breech / Transverse / ประเมินไม่ได้ และเกณฑ์ "ดิ้นมากกว่า 10 ครั้งต่อวัน" · แอปจริงแยกเป็น ดิ้น / ไม่ดิ้น + รูปแบบการดิ้น และท่าทารกแยก แนวตัว / ส่วนนำ / ตำแหน่ง (28 ค่า) + Cephalic ไม่ระบุชนิด · ไม่แน่ใจว่าบนจอแสดงเป็น dropdown เดียวหรือหลายช่อง → TC-011 / 012 ใช้ค่าที่มีทั้งสองแบบ (ดิ้นมากกว่า 10 ครั้งต่อวัน · Cephalic) · ต้องยืนยันกับ BA ว่ารายการตัวเลือกที่ถูกต้องคือชุดไหน
3. **สูตร GA จาก Corrected EDC**: การ์ดบอกแค่ "ใช้ Corrected EDC แทน LMP" ไม่บอกสูตร → TC-005 / 008 ใช้ GA = 280 วัน − (EDC ที่แก้ไข − วันที่ตรวจ) ซึ่ง**ตรงกับโค้ดแอป** (ขอ BA ยืนยันว่าเป็นสูตรที่ต้องการ) · ภาพหน้าจอในการ์ด (LMP 08/03/2569 · Corrected EDC 23/11/2569 · ตรวจ 25/09/2569 · GA 28W5D) ตรงกับ GA จาก LMP ไม่ใช่จาก Corrected EDC (จาก Corrected EDC ควรได้ 31W4D)
4. **รูปแบบเลข ANC**: SBH-4664 บอก `YY-NNNN` แต่ไม่บอกว่า YY เป็น พ.ศ. หรือ ค.ศ. และเลขลำดับเริ่มใหม่ทุกปีหรือไม่ → TC-001 ตรวจแค่รูปแบบ
5. **เกณฑ์ทางคลินิก ไม่ใช่พฤติกรรมระบบ**: FHR ปกติ 110–160 · ดิ้นน้อยกว่า 10 ครั้งต่อวันต้องตรวจ NST — การ์ดไม่ระบุว่าระบบต้องเตือน → ไม่มี TC
6. **ติ๊ก ไม่พบ + ไม่ได้ตรวจ พร้อมกัน**: การ์ดไม่ระบุ
7. **แก้ LMP / Corrected EDC ใน Visit หลัง**: GA ของแถว Visit ก่อนในตารางควรเปลี่ยนตามหรือคงค่าเดิม — การ์ดไม่ระบุ (โค้ดมีข้อความ "GA ที่บันทึกในการตรวจนี้" แสดงว่าน่าจะเก็บ GA ณ วันตรวจ)
8. **2 Visit ในวันเดียวกัน**: ตารางเรียง / แสดงวันที่อย่างไร — การ์ดไม่ระบุ (ทดสอบบน SBH Dev วันเดียวจะได้วันที่ตรวจเท่ากัน)
9. **ช่วง GA ที่บันทึกได้**: แอปไม่ให้บันทึกเมื่อ GA เกิน 420 วัน (60 สัปดาห์) "อายุครรภ์ไม่อยู่ในช่วงที่บันทึกได้" แต่การ์ดไม่บอกช่วง → ไม่มี TC
10. **ผล UA Protein / Glucose**: SBH-4664 + Workflow Follow-up ขั้น 5 มี แต่ตารางข้อมูลแบบฟอร์มแพทย์ในการ์ดไม่มี และไม่มีในโค้ดฟอร์มแพทย์ของแอป → ไม่มี TC
11. **Permission / Role**: การ์ดไม่ระบุว่าแพทย์เปิดฟอร์มพยาบาลได้หรือไม่ / พยาบาลบันทึกฟอร์มแพทย์ได้หรือไม่
12. **ผลตรวจขั้นต่ำที่บันทึกได้**: แอปไม่นับการดิ้น / FHR ตัวเลข / FHR ไม่พบ / Ultrasound / หมายเหตุ เป็นผลตรวจ (ต้องมี HOF / ท่าทารก / บวม / การแปลผล / FHR ไม่ได้ตรวจ อย่างน้อย 1 อย่าง) — การ์ดไม่ระบุ · TC จึงใส่ HOF ค่าพื้นฐาน
13. **บันทึกหลายครั้งใน Visit เดียว**: แอปยอมให้มีหลายรายการต่อ Visit (ได้หลายแถว) — การ์ดบอกแค่ "ทุก Visit" ไม่ระบุว่า 1 Visit ควรเป็น 1 แถวหรือไม่
14. **ข้อความ validation ใน TC-024–029**: มาจากโค้ดแอป ยังไม่เห็นบนจอ (ต้องมีผู้ป่วยที่มีเลข ANC ก่อน)

## มีบนจอจริงแต่การ์ดไม่พูดถึง — ยังไม่ใส่ (เสนอเพิ่มได้)

- ฝากครรภ์ครั้งแรกที่อื่น / ฝากครรภ์ครั้งแรก GA ≤ 12 สัปดาห์ · ความแน่นอนของ LMP · เหตุผลการแก้ไข EDC
- จำนวนทารก (ครรภ์เดี่ยว / แฝดสอง / แฝดหลายคน) + ท่าทารกต่อทารกแต่ละคน
- บวม (Edema) · ผลประเมิน ปกติ / ผิดปกติ
- สิ้นสุดการฝากครรภ์ (ผลการตั้งครรภ์ 7 ตัวเลือก) · ยกเลิกเลข ANC · ลงทะเบียนครรภ์ใหม่ขณะยังมีเลข ANC ใช้งาน · แจ้งเตือนเลยกำหนดคลอด
- Validation พยาบาลอื่น: EDC ต้องอยู่หลัง LMP · G / P / A / L ต้องเป็นจำนวนเต็ม (สูงสุด 99)

---

## EXE - CT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: Natthaphat ( MOD ) 🙈, Gyne Clinic, Feature for golive - SBH, VERSION 2.10.0, QA Module : OPD, QA Sub-module / Feature : EMR, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: EMR / ANC — ฟอร์มลงทะเบียน ANC (พยาบาล) + ฟอร์มตรวจครรภ์ (แพทย์ OB)
- Requirement ที่อ้างอิง: SBH-4441 — [GYNE ] [ EMR ] ANC Form Nurse & Doctor
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- พยาบาลออกเลข ANC + บันทึก G/P/A/L, LMP · EDC = LMP + 280 วัน · GA จาก LMP / Corrected EDC
- ฟอร์มตรวจครรภ์ของแพทย์: ข้อมูลการตั้งครรภ์ · วันที่ตรวจ น้ำหนัก BP BMI · แก้ LMP / EDC
- บันทึก HOF (ตำแหน่ง / ซม.) · การดิ้น · ท่าทารก · FHR (ตัวเลข / ไม่พบ / ไม่ได้ตรวจ) · ผล Ultrasound · หมายเหตุ แล้วเปิดกลับมาดู
- ฝากครรภ์ครั้งถัดไปใช้เลข ANC เดิม · ตารางติดตามการฝากครรภ์แยกตามวันที่ตรวจ ข้อมูลไม่ทับกัน
- Gate ไม่มีเลข ANC · Validation LMP / FHR / ผลตรวจว่าง

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- การ์ดไม่มี AC แยก — อิง BA Note + เอกสาร Validate - ฝากครรภ์ + หน้าจอจริงบน SBH Dev (ตาม SBH-4664) · ไม่รวม Flow ของ Figma ที่แอปไม่มี
```

---

## TS-SBH-4441-HPY - พยาบาลออกเลข ANC และแพทย์บันทึกตรวจครรภ์ได้ครบ พร้อมตารางติดตามทุก Visit

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4441-HPY
- Case Type: Happy
- Suffix: HPY
- Module: EMR / ANC
- Requirement ที่อ้างอิง: SBH-4441 — [GYNE ] [ EMR ] ANC Form Nurse & Doctor

วัตถุประสงค์
- ยืนยันว่าพยาบาล ANC ออกเลข ANC และบันทึกข้อมูลการตั้งครรภ์ได้ · แพทย์ OB บันทึกผลตรวจครรภ์ทุกช่องได้ · ฝากครรภ์ครั้งถัดไปใช้เลข ANC เดิม และดูแนวโน้มจากตารางติดตามทุก Visit ได้

ขอบเขต Requirement
- BA Note ข้อ 1–2 (Must have: Summary เป็น Table ทุก Visit)
- เอกสาร Validate - ฝากครรภ์: ขั้นตอนครั้งแรก / ครั้งถัดไป · ข้อมูลในแบบฟอร์มแพทย์ · Note ข้อ 1–4
- Workflow First / Follow-up ANC Visit

ความเสี่ยง
- EDC / GA คำนวณผิด ทำให้อายุครรภ์และการนัดตามอายุครรภ์ผิด
- Visit ถัดไปออกเลข ANC ใหม่ ทำให้ประวัติครรภ์แยกกันและตารางไม่ต่อเนื่อง
- ข้อมูลตรวจครั้งใหม่ทับครั้งก่อน ทำให้แพทย์ดูแนวโน้มไม่ได้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-4441-001 - ออกเลข ANC เมื่อพยาบาลบันทึกฟอร์มลงทะเบียน ANC ครั้งแรก

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. ผู้ป่วย A — ผู้ป่วยหญิงใหม่ (ยังไม่มีเลข ANC) เปิด Visit คลินิกสูติ(ANC) และบันทึกสัญญาณชีพ (BP · น้ำหนัก · ส่วนสูง) แล้ว
2. Login พยาบาล > เปิด EMR ของผู้ป่วย > เมนูขวา สร้างฟอร์ม > เลือกฟอร์ม ANC Registration Header
3. ตรวจช่องเลข ANC ก่อนบันทึก
4. กรอก G 2 · P 1 · A 0 · L 1 · LMP = วันที่ตรวจ − 201 วัน > กด บันทึก
5. ตรวจช่องเลข ANC และสถานะการฝากครรภ์

## Expected Result

* ก่อนบันทึก ช่องเลข ANC แสดง "รอออกเลขเมื่อบันทึก"
* บันทึกสำเร็จ
* เลข ANC แสดงเป็นรูปแบบ YY-NNNN
* สถานะการฝากครรภ์ = กำลังฝากครรภ์

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (พยาบาล ANC ครั้งแรก) · Workflow First Visit ขั้น 4 · SBH-4664 · จดเลข ANC ไว้ใช้กับ TC-006 / 019
```

---

### TC-SBH-4441-002 - บันทึก G / P / A / L ในฟอร์มลงทะเบียน ANC

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. ใช้ผู้ป่วยจาก TC-001 (บันทึก G 2 · P 1 · A 0 · L 1 แล้ว)
2. ปิดฟอร์ม แล้วเปิดฟอร์ม ANC Registration Header ของผู้ป่วยอีกครั้ง
3. ตรวจช่อง G / P / A / L

## Expected Result

* G (จำนวนการตั้งครรภ์) = 2
* P (จำนวนการคลอด) = 1
* A (จำนวนการแท้ง) = 0
* L (จำนวนบุตรที่มีชีวิต) = 1

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (พยาบาล ANC ครั้งแรก) · Workflow First Visit ขั้น 4
```

---

### TC-SBH-4441-003 - คำนวณ EDC ตามรอบเดือนจาก LMP + 280 วัน

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Registration Header ของผู้ป่วย
2. ระบุ LMP = วันที่ตรวจ − 201 วัน (เช่น ตรวจ 16/12/2569 → LMP 29/05/2569)
3. ตรวจช่อง EDC ตามรอบเดือน

## Expected Result

* EDC ตามรอบเดือน = LMP + 280 วัน (เช่น LMP 29/05/2569 → EDC 05/03/2570)
* วันที่แสดงเป็น วว/ดด/ปปปป พ.ศ.

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.1.2 (Naegele's rule) · Validate Note ข้อ 2 · ตัวอย่างข้ามปี 2569 → 2570
```

---

### TC-SBH-4441-004 - คำนวณ GA จาก LMP แสดงเป็นสัปดาห์และวัน

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-004`
Case Type: Happy
Test Type: Functional

## Test Step

1. ใช้ผู้ป่วยที่บันทึก LMP = วันที่ตรวจ − 201 วัน และไม่ได้ระบุ EDC ที่แก้ไข
2. ตรวจช่องอายุครรภ์ (GA) ในฟอร์ม ANC Registration Header

## Expected Result

* อายุครรภ์ (GA) = 28W5D (201 วัน = 28 สัปดาห์ 5 วัน)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.2.1 · Validate (GA และข้อมูลทั่วไป)
```

---

### TC-SBH-4441-005 - คำนวณ GA จาก Corrected EDC แทน LMP เมื่อระบุ EDC ที่แก้ไข

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-005`
Case Type: Happy
Test Type: Functional

## Test Step

1. ใช้ผู้ป่วยจาก TC-004 (LMP = วันที่ตรวจ − 201 วัน · GA 28W5D)
2. เปิดฟอร์ม ANC Registration Header > ระบุ EDC ที่แก้ไข = วันที่ตรวจ + 100 วัน (เช่น ตรวจ 16/12/2569 → 26/03/2570) > เหตุผลการแก้ไข EDC "Ultrasound"
3. กด บันทึก
4. ตรวจช่องอายุครรภ์ (GA)

## Expected Result

* บันทึกสำเร็จ
* อายุครรภ์ (GA) = 25W5D (280 − 100 = 180 วัน) ไม่ใช่ 28W5D จาก LMP

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.1.3 · Validate Note ข้อ 2 · สูตร GA = 280 − (EDC ที่แก้ไข − วันที่ตรวจ) รอยืนยัน (gap ข้อ 3)
```

---

### TC-SBH-4441-006 - แสดงข้อมูลการตั้งครรภ์ในฟอร์มตรวจครรภ์ของแพทย์ตรงกับที่พยาบาลบันทึก

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-006`
Case Type: Happy
Test Type: Functional

## Test Step

1. ใช้ผู้ป่วยจาก TC-005 (มีเลข ANC · EDC ที่แก้ไข · GA 25W5D)
2. Login แพทย์ > เปิด EMR ของผู้ป่วย > สร้างฟอร์ม > เลือกฟอร์ม ANC Examination
3. ตรวจส่วน "ข้อมูลการตั้งครรภ์"

## Expected Result

* เลข ANC ตรงกับที่ออกใน TC-001
* EDC ที่แก้ไข ตรงกับที่พยาบาลบันทึก
* อายุครรภ์ (GA) = 25W5D ตรงกับฟอร์มพยาบาล

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (แพทย์ OB ยืนยัน GA หรือ Corrected EDC) · Workflow First Visit ขั้น 10
```

---

### TC-SBH-4441-007 - แสดงวันที่ตรวจ น้ำหนัก BP และ BMI ของ Visit นี้ในฟอร์มตรวจครรภ์

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-007`
Case Type: Happy
Test Type: Functional

## Test Step

1. ใช้ผู้ป่วย A ที่บันทึกสัญญาณชีพของ Visit 1 แล้ว (เช่น BP 112/72 · น้ำหนัก 65 กก. · ส่วนสูง 160 ซม.)
2. เปิดฟอร์ม ANC Examination
3. ตรวจส่วน "ข้อมูลตรวจครรภ์ครั้งนี้"

## Expected Result

* วันที่ตรวจ = วันที่ของ Visit นี้
* น้ำหนัก = 65 กก.
* BP = 112/72
* BMI ตรงกับที่ระบบคำนวณใน Body metric ของ Visit นี้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (GA และข้อมูลทั่วไป: วันที่ตรวจ น้ำหนัก BP และ BMI ตามแบบหน้าจอ)
```

---

### TC-SBH-4441-008 - แพทย์แก้ไข Corrected EDC จากฟอร์มตรวจครรภ์แล้ว GA คำนวณใหม่

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-008`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วยจาก TC-006
2. ที่การ์ดแก้ไข LMP / EDC เปลี่ยน EDC ที่แก้ไข = วันที่ตรวจ + 70 วัน (เช่น ตรวจ 16/12/2569 → 24/02/2570) + ระบุเหตุผล
3. กด บันทึก LMP/EDC
4. ตรวจส่วน "ข้อมูลการตั้งครรภ์"

## Expected Result

* บันทึก LMP/EDC สำเร็จ
* EDC ที่แก้ไข = ค่าใหม่
* อายุครรภ์ (GA) = 30W0D (280 − 70 = 210 วัน)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (แพทย์ OB ยืนยัน GA หรือ Corrected EDC) · Workflow First Visit ขั้น 10 (แก้ไข LMP/EDC) · สูตรรอยืนยัน (gap ข้อ 3)
```

---

### TC-SBH-4441-009 - บันทึก HOF แบบเทียบตำแหน่ง (2/3 มากกว่า SP)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-009`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. ระดับยอดมดลูก (HOF) เลือก "2/3 มากกว่า SP"
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์ระดับยอดมดลูก (HOF) = 2/3 มากกว่า SP

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.3.1 · Validate (HOF) · Note ข้อ 3
```

---

### TC-SBH-4441-010 - บันทึก HOF แบบเซนติเมตร (27 ซม.)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-010`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. ระดับยอดมดลูก (HOF) เลือก "27 ซม."
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์ระดับยอดมดลูก (HOF) = 27 ซม.

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.3.1 · Validate (HOF แบบเซนติเมตร) · Note ข้อ 3```

---

### TC-SBH-4441-011 - บันทึกการดิ้นของทารก (ดิ้นมากกว่า 10 ครั้งต่อวัน)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-011`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. การดิ้นของทารก เลือก "ดิ้น" + รูปแบบการดิ้น "ดิ้นมากกว่า 10 ครั้งต่อวัน" + HOF "ระดับสะดือ" (ค่าพื้นฐาน เพราะต้องมีผลตรวจอย่างน้อย 1 รายการ)
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์การดิ้นของทารก (FM) = ดิ้นมากกว่า 10 ครั้งต่อวัน

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.3.2 · Validate (Fetal Movement) · Note ข้อ 3 · รายการตัวเลือกต่างจาก BA Note (gap ข้อ 2)
```

---

### TC-SBH-4441-012 - บันทึกท่าทารก (Cephalic)

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-012`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. ท่าทารก เลือก "Cephalic"
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์ท่าทารก = Cephalic

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.3.3 · Validate (Fetal Position) · Note ข้อ 3 · รายการตัวเลือกต่างจาก BA Note (gap ข้อ 2)
```

---

### TC-SBH-4441-013 - บันทึก FHR เป็นตัวเลขครั้งต่อนาที

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-013`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. FHR กรอก 140 ครั้ง/นาที (ไม่ติ๊ก ไม่พบ / ไม่ได้ตรวจ) + HOF "ระดับสะดือ" (ค่าพื้นฐาน เพราะต้องมีผลตรวจอย่างน้อย 1 รายการ)
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์เสียงหัวใจทารก (FHR) = 140 ครั้ง/นาที

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.3.4 · Validate (FHR) · Note ข้อ 3
```

---

### TC-SBH-4441-014 - บันทึก FHR แบบไม่พบ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-014`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. FHR ติ๊ก "ไม่พบ" (ไม่กรอกตัวเลข) + HOF "ระดับสะดือ" (ค่าพื้นฐาน)
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์เสียงหัวใจทารก (FHR) = ไม่พบ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (FHR: ตัวเลือก «ไม่พบ») · SBH-4664 แยก ไม่พบ / ไม่ได้ตรวจ
```

---

### TC-SBH-4441-015 - บันทึก FHR แบบไม่ได้ตรวจ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-015`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. FHR ติ๊ก "ไม่ได้ตรวจ" (ไม่กรอกตัวเลข) + HOF "ระดับสะดือ" (ค่าพื้นฐาน)
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์เสียงหัวใจทารก (FHR) = ไม่ได้ตรวจ (แยกจาก "ไม่พบ")

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (FHR: ตัวเลือก «ไม่ได้ตรวจ») · SBH-4664 แยก ไม่พบ / ไม่ได้ตรวจ
```

---

### TC-SBH-4441-016 - บันทึกผล Ultrasound เป็นข้อความอิสระ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-016`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. ผล Ultrasound กรอก "Single IUP, FHB positive, CRL 6.5 cm, AFI normal" + HOF "ระดับสะดือ" (ค่าพื้นฐาน เพราะต้องมีผลตรวจอย่างน้อย 1 รายการ)
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์ผล Ultrasound = ข้อความที่กรอกครบทุกตัวอักษร

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 2.4 · Validate (ผล Ultrasound และหมายเหตุ) · Note ข้อ 3
```

---

### TC-SBH-4441-017 - บันทึกหมายเหตุเป็นข้อความอิสระ

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-017`
Case Type: Happy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. หมายเหตุ กรอก "นัดตรวจ Anomaly scan อีก 2 สัปดาห์" + HOF "ระดับสะดือ" (ค่าพื้นฐาน เพราะต้องมีผลตรวจอย่างน้อย 1 รายการ)
3. กด บันทึก
4. ตรวจตารางติดตามการฝากครรภ์ แถวล่าสุด

## Expected Result

* บันทึกสำเร็จ
* คอลัมน์หมายเหตุ = ข้อความที่กรอกครบทุกตัวอักษร

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (ผล Ultrasound และหมายเหตุ: บันทึกเป็นข้อความอิสระ)
```

---

### TC-SBH-4441-018 - เปิดฟอร์มตรวจครรภ์ที่บันทึกแล้วกลับมาดูค่าที่บันทึก

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-018`
Case Type: Happy
Test Type: Functional

## Test Step

1. ผู้ป่วย A Visit 1: บันทึกฟอร์ม ANC Examination **ครั้งเดียว** ด้วยค่า HOF 2/3 มากกว่า SP · ดิ้นมากกว่า 10 ครั้งต่อวัน · Cephalic · FHR 140 · ผล Ultrasound · หมายเหตุ
2. ออกจากหน้า EMR แล้วเปิด EMR ของผู้ป่วยอีกครั้ง
3. เปิดฟอร์ม ANC Examination ที่บันทึกแล้ว (EMR / Timeline)

## Expected Result

* HOF = 2/3 มากกว่า SP
* การดิ้นของทารก = ดิ้นมากกว่า 10 ครั้งต่อวัน
* ท่าทารก = Cephalic
* FHR = 140 ครั้ง/นาที
* ผล Ultrasound และหมายเหตุ ตรงกับที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate Note ข้อ 3 (เปิดกลับมาตรวจค่าที่บันทึก)
```

---

### TC-SBH-4441-019 - ฝากครรภ์ครั้งถัดไป (Visit ใหม่) ใช้เลข ANC เดิม

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-019`
Case Type: Happy
Test Type: Functional

## Test Step

1. ผู้ป่วยจาก TC-001 ที่บันทึกตรวจครรภ์ Visit 1 แล้ว · ปิด Visit 1
2. เปิด Visit ใหม่ (Visit 2) คลินิกสูติ(ANC) + บันทึกสัญญาณชีพ (BP 116/76 · น้ำหนัก 66 กก.)
3. Login พยาบาล > เปิดฟอร์ม ANC Registration Header ของ Visit 2 > ตรวจเลข ANC
4. Login แพทย์ > เปิดฟอร์ม ANC Examination ของ Visit 2 > ตรวจเลข ANC

## Expected Result

* ฟอร์มพยาบาล Visit 2 แสดงเลข ANC เดิมของ Visit 1 · ไม่ออกเลขใหม่
* ฟอร์มแพทย์ Visit 2 แสดงเลข ANC เดิม และเปิดฟอร์มตรวจครรภ์ได้ (ไม่ติด Gate)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate Note ข้อ 1 · Workflow Follow-up ขั้น 2 (เปิด VN โดยใช้เลข ANC เดิม)
```

---

### TC-SBH-4441-020 - ตารางติดตามการฝากครรภ์แสดงประวัติแยกแถวตามวันที่ตรวจของแต่ละ Visit

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-020`
Case Type: Happy
Test Type: Functional

## Test Step

1. ผู้ป่วยจาก TC-019 บันทึกตรวจครรภ์ Visit 1 แล้ว
2. แพทย์บันทึกฟอร์ม ANC Examination ของ Visit 2 **ครั้งเดียว** (HOF 27 ซม. · FHR 150)
3. ตรวจตารางติดตามการฝากครรภ์

## Expected Result

* หัวตาราง "ตารางติดตามการฝากครรภ์ (2)"
* แสดง 2 แถว แยก Visit 1 / Visit 2 ตามวันที่ตรวจ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BA Note 1.2.1 (Must have) · Validate Note ข้อ 4 · Workflow Follow-up ขั้น 9 · 2 Visit วันเดียวกัน วันที่ตรวจจะเท่ากัน (gap ข้อ 8)
```

---

### TC-SBH-4441-021 - ตารางติดตามการฝากครรภ์แสดง GA น้ำหนัก BP HOF การดิ้น ท่าทารก และ FHR ของแต่ละ Visit

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-021`
Case Type: Happy
Test Type: Functional

## Test Step

1. ใช้ผู้ป่วยจาก TC-020 (บันทึกตรวจครรภ์ 2 Visit)
   - Visit 1: BP 112/72 · น้ำหนัก 65 · HOF 2/3 มากกว่า SP · ดิ้นมากกว่า 10 ครั้งต่อวัน · Cephalic · FHR 140
   - Visit 2: BP 116/76 · น้ำหนัก 66 · HOF 27 ซม. · ดิ้นมากกว่า 10 ครั้งต่อวัน · Cephalic · FHR 150
2. ตรวจตารางติดตามการฝากครรภ์ทีละแถว

## Expected Result

* แต่ละแถวมีคอลัมน์ GA · น้ำหนักแม่ · BP · ระดับยอดมดลูก (HOF) · การดิ้นของทารก (FM) · ท่าทารก · FHR
* ค่าของแต่ละแถวตรงกับที่บันทึกใน Visit นั้น (ตาม Step 1)
* GA ของแต่ละแถว = GA ณ วันที่ตรวจของ Visit นั้น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate Note ข้อ 4 (GA, น้ำหนัก, BP, HOF, การดิ้น, ท่าทารก และ FHR) · Workflow Follow-up ขั้น 9 (Review trend)
```

---

### TC-SBH-4441-022 - บันทึกตรวจครรภ์ Visit ใหม่แล้วข้อมูลของ Visit ก่อนไม่ถูกทับ

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-022`
Case Type: Happy
Test Type: Functional

## Test Step

1. จดค่าแถว Visit 1 ในตารางติดตามการฝากครรภ์ก่อนบันทึก Visit 2
2. แพทย์บันทึกฟอร์ม ANC Examination ของ Visit 2 ด้วยค่าที่ต่างจาก Visit 1 (HOF 27 ซม. · FHR 150)
3. ตรวจแถว Visit 1 และ Visit 2

## Expected Result

* แถว Visit 1 ยังเป็นค่าเดิมทุกคอลัมน์ (HOF 2/3 มากกว่า SP · FHR 140)
* แถว Visit 2 เป็นค่าใหม่ (HOF 27 ซม. · FHR 150)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate Note ข้อ 4 (ข้อมูลครั้งใหม่ไม่ทับครั้งก่อน)
```

---

## TS-SBH-4441-UHP - ระบบป้องกันการบันทึกตรวจครรภ์เมื่อไม่มีเลข ANC หรือข้อมูลไม่ถูกต้อง

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4441-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: EMR / ANC
- Requirement ที่อ้างอิง: SBH-4441 — [GYNE ] [ EMR ] ANC Form Nurse & Doctor

วัตถุประสงค์
- ยืนยันว่าแพทย์บันทึกตรวจครรภ์ไม่ได้เมื่อยังไม่มีเลข ANC และระบบไม่ยอมบันทึก LMP / FHR / ผลตรวจที่ไม่ถูกต้อง

ขอบเขต Requirement
- ขั้นตอนพยาบาลเปิดเลข ANC ก่อนส่งพบแพทย์ (Validate · Workflow)
- FHR ไม่พบ / ไม่ได้ตรวจ แยกจากตัวเลข (Validate)
- Validation ของหน้าจอจริง (SBH-4664)

ความเสี่ยง
- แพทย์บันทึกตรวจครรภ์โดยไม่มีเลข ANC ทำให้ข้อมูลไม่ผูกกับครรภ์และไม่ขึ้นตาราง
- LMP / FHR ผิดถูกบันทึก ทำให้ GA และแนวโน้มผิด

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-4441-023 - ตรวจสอบแพทย์บันทึกตรวจครรภ์ไม่ได้เมื่อผู้ป่วยยังไม่มีเลข ANC

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-023`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. ผู้ป่วย C — ผู้ป่วยหญิงที่ยังไม่มีเลข ANC เปิด Visit คลินิกสูติ(ANC)
2. Login แพทย์ > เปิด EMR ของผู้ป่วย > สร้างฟอร์ม > เลือกฟอร์ม ANC Examination

## Expected Result

* แสดงกล่องเหลือง "ยังไม่มีเลข ANC ที่กำลังใช้งาน กรุณาให้พยาบาลเปิดเลข ANC ก่อนทำการตรวจครรภ์"
* ไม่มีช่องกรอกผลตรวจครรภ์

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4664 (Gate) · Workflow (พยาบาลสร้างเลข ANC ก่อนส่งพบแพทย์) · เห็นบนจอ SBH Dev แล้ว 15 ธ.ค.
```

---

### TC-SBH-4441-024 - ตรวจสอบระบุ LMP เป็นวันในอนาคตแล้วบันทึกไม่ได้

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-024`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. ผู้ป่วย C — ผู้ป่วยหญิงที่ยังไม่มีเลข ANC
2. Login พยาบาล > เปิดฟอร์ม ANC Registration Header
3. กรอก G / P / A / L + LMP = พรุ่งนี้ > กด บันทึก

## Expected Result

* แจ้ง "LMP ต้องไม่เกินวันนี้"
* บันทึกไม่ได้ · เลข ANC ยังเป็น "รอออกเลขเมื่อบันทึก"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: หน้าจอจริง (ข้อความจากโค้ดแอป) · Figma 1.2 · เทคนิค: BVA — วันถัดจากวันนี้
```

---

### TC-SBH-4441-025 - ตรวจสอบระบุ FHR ต่ำกว่า 60 ครั้งต่อนาทีแล้วบันทึกไม่ได้

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-025`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. FHR กรอก 59 ครั้ง/นาที + HOF "ระดับสะดือ" (ค่าพื้นฐาน เพราะต้องมีผลตรวจอย่างน้อย 1 รายการ) > กด บันทึก

## Expected Result

* แจ้ง "FHR ต้องอยู่ระหว่าง 60-220 ครั้ง/นาที"
* บันทึกไม่ได้ · ตารางไม่มีแถวใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: หน้าจอจริง (ข้อความจากโค้ดแอป) · Figma 2.4 · เทคนิค: BVA — ขอบล่าง 60
```

---

### TC-SBH-4441-026 - ตรวจสอบระบุ FHR เกิน 220 ครั้งต่อนาทีแล้วบันทึกไม่ได้

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-026`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. FHR กรอก 221 ครั้ง/นาที + HOF "ระดับสะดือ" (ค่าพื้นฐาน เพราะต้องมีผลตรวจอย่างน้อย 1 รายการ) > กด บันทึก

## Expected Result

* แจ้ง "FHR ต้องอยู่ระหว่าง 60-220 ครั้ง/นาที"
* บันทึกไม่ได้ · ตารางไม่มีแถวใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: หน้าจอจริง (ข้อความจากโค้ดแอป) · Figma 2.4 · เทคนิค: BVA — ขอบบน 220
```

---

### TC-SBH-4441-027 - ตรวจสอบเลือก FHR ไม่พบพร้อมระบุตัวเลขแล้วบันทึกไม่ได้

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-027`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. FHR กรอก 140 และติ๊ก "ไม่พบ" + HOF "ระดับสะดือ" (ค่าพื้นฐาน เพราะต้องมีผลตรวจอย่างน้อย 1 รายการ) > กด บันทึก

## Expected Result

* แจ้ง "ไม่พบเสียงหัวใจทารก ต้องไม่มีอัตราการเต้นหัวใจ" (หรือหน้าจอไม่ยอมให้มีทั้งตัวเลขและ ไม่พบ พร้อมกัน)
* บันทึกไม่ได้ · ตารางไม่มีแถวใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (FHR «ไม่พบ») · SBH-4664 (แยก ไม่พบ / ไม่ได้ตรวจ) · ข้อความจากโค้ดแอป
```

---

### TC-SBH-4441-028 - ตรวจสอบเลือก FHR ไม่ได้ตรวจพร้อมระบุตัวเลขแล้วบันทึกไม่ได้

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-028`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. FHR กรอก 140 และติ๊ก "ไม่ได้ตรวจ" + HOF "ระดับสะดือ" (ค่าพื้นฐาน เพราะต้องมีผลตรวจอย่างน้อย 1 รายการ) > กด บันทึก

## Expected Result

* แจ้ง "ไม่ได้ตรวจเสียงหัวใจทารก ต้องไม่มีผลการตรวจเสียงหัวใจ" (หรือหน้าจอไม่ยอมให้มีทั้งตัวเลขและ ไม่ได้ตรวจ พร้อมกัน)
* บันทึกไม่ได้ · ตารางไม่มีแถวใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Validate (FHR «ไม่ได้ตรวจ») · SBH-4664 (แยก ไม่พบ / ไม่ได้ตรวจ) · ข้อความจากโค้ดแอป
```

---

### TC-SBH-4441-029 - ตรวจสอบบันทึกฟอร์มตรวจครรภ์โดยไม่กรอกผลตรวจไม่ได้

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD, QA Sub-module / Feature : EMR + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4441-029`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. เปิดฟอร์ม ANC Examination ของผู้ป่วย B (มีเลข ANC)
2. ไม่กรอก HOF / การดิ้น / ท่าทารก / FHR / ผล Ultrasound / หมายเหตุ
3. กด บันทึก

## Expected Result

* แจ้ง "กรุณาระบุผลการตรวจครรภ์อย่างน้อย 1 รายการ (เช่น การแปลผล, ความสูงยอดมดลูก, ท่าทารก หรือการบวม)"
* บันทึกไม่ได้ · ตารางไม่มีแถวใหม่

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: หน้าจอจริง (ข้อความจากโค้ดแอป)
```
