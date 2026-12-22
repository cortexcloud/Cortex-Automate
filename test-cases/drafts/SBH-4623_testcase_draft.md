# Draft Test Structure — SBH-4623

> สถานะ: **สร้างใน Linear แล้ว (2026-12-20)** — EXE SBH-5257 (`EXE - RT - 2.10.0`) → HPY SBH-5258 (TC-001–010 = SBH-5260–5269) · EDG SBH-5259 (TC-011–013 = SBH-5270–5272) · ห้ามสร้างซ้ำ
> - connector เป็น Suticha M. (ผู้ใช้เลือก "สร้างเลย assign ผม") · Assignee Suchat ทุกใบ · EXE / Scenario = Ready for Testing · TC = Not Run
> - ไม่มี EXE / TC เดิม (ค้น `TC-SBH-4623` / `TS-SBH-4623` แล้วไม่เจอ) · Sub-Issue มีแค่ `SBH-4699` (ส่วนแก้ฝั่ง cortex-ui · Done · PR cortex-ui#3301 merged 9 ธ.ค.)
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - **ผู้ใช้ยืนยัน 20 ธ.ค. ("ใช้ค่าแนะนำ"):** RT · Env SBH Dev / SBH Prod · Label `QA Module : OPD` + `QA Sub-module / Feature : CPOE` + `QA Run : Retest` + `Suchart ( Jame ) 🥷` ทุกใบ (รวม IPD 009–010) · เก็บ TC 009–010 (IPD) และ 011–013 (Route อื่น) · **ยังรอ "สร้างได้"**
> - เช็ก label แล้ว 20 ธ.ค. มีครบ: QA Module : OPD `1e2e1cdd` · QA Sub-module / Feature : CPOE `c9a722d9` · QA Run : Retest `2e449d14` · Suchart ( Jame ) 🥷 `269a1e35` · QA Case : Happy `24633095` / Edge `ad8dc0ce` · QA Type : Functional `108846fe` · QA Execution Type : Manual `ed2f8565` · การ์ดแม่: 🐞 BUG `fd50a770` · For OPD Biz Sim `3c255ea7` · VERSION 2.10.0 `a296ff1d`

Requirement: SBH-4623 — [Bug][ORD-002][CPOE] - ยาใช้ภายนอก / ยาหยอดตา กดเพิ่มลงตะกร้าไม่ได้ (ErrInvalidAdministrativeRoute) ขึ้นแค่ "เกิดข้อผิดพลาดในระบบ"
URL: https://linear.app/cortexcloud/issue/SBH-4623
Project: ไม่มี · Team: SBH Project · Priority: High · State: Testing · Cycle: ไม่มี · Milestone: ไม่มี
Labels: 🐞 BUG, For OPD Biz Sim - SBH, VERSION 2.10.0 · Assignee: Suchat Chancherngsilapakul → Scope / Version = 2.10.0 (จาก label)

สรุปจากการ์ด
- พบบน SBH Prod 2 ธ.ค. (Station-OPD BizSim ORD-002) · User1 (Super_User)
- Expected: สั่งยาใช้ภายนอกพร้อมวิธีใช้ แล้วกดเพิ่มลงตะกร้าได้ เหมือนยาเม็ด / ยาน้ำ / ยาฉีด
- Actual: กดเพิ่มลงตะกร้า → "เกิดข้อผิดพลาดในระบบ" ยาไม่เข้าตะกร้า · `upsertOpdOrder` ตอบ `ErrInvalidAdministrativeRoute` · เป็นทั้ง 4 ตัว: MED0002001 PIROXICAM GEL 0.5% · MED0001020 Methyl Salicylate Ointment · MED0001893 BRIMONIDINE 0.1% EYE DROP · MED0002518 SA 10% CREAM
- Sub-Issue `SBH-4699` (ส่วนแก้): route ที่กระทบ = Ophthalmic / Topical / Nasal / Rectal / Respiratory · Expected: เพิ่มลงตะกร้าได้**ทั้ง OPD และ IPD** · ยาเม็ด / ยาน้ำ / ยาฉีดยังเหมือนเดิม · แก้โดยส่ง route code ตามเดิม (แปลงแค่ `ORAL` → `PO`)

| ที่มา | Expected | TC |
|---|---|---|
| การ์ด Expected — ยา 4 ตัวที่พบ | เพิ่มลงตะกร้าได้ | 001–004 |
| การ์ด Expected — สั่งได้เหมือนยาอื่น | ส่งคำสั่งได้สำเร็จ | 005 |
| `SBH-4699` — ยาเม็ด / ยาน้ำ / ยาฉีดเหมือนเดิม | เพิ่มลงตะกร้าได้ตามเดิม | 006–008 |
| `SBH-4699` — ทั้ง OPD และ IPD | IPD เพิ่มลงตะกร้าได้ | 009–010 |
| `SBH-4699` — Route Nasal / Rectal / Respiratory | เพิ่มลงตะกร้าได้ | 011–013 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบการเพิ่มยาเจลทาภายนอก PIROXICAM GEL 0.5% ลงตะกร้าในคำสั่งการรักษา OPD | ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ" · ยาเข้าตะกร้าพร้อมวิธีใช้ที่กรอก |
| 002 | HPY | ตรวจสอบการเพิ่มยาขี้ผึ้ง Methyl Salicylate Ointment ลงตะกร้าในคำสั่งการรักษา OPD | ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ" · ยาเข้าตะกร้าพร้อมวิธีใช้ที่กรอก |
| 003 | HPY | ตรวจสอบการเพิ่มยาครีม SA 10% CREAM ลงตะกร้าในคำสั่งการรักษา OPD | ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ" · ยาเข้าตะกร้าพร้อมวิธีใช้ที่กรอก |
| 004 | HPY | ตรวจสอบการเพิ่มยาหยอดตา BRIMONIDINE 0.1% EYE DROP ลงตะกร้าในคำสั่งการรักษา OPD | ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ" · ยาเข้าตะกร้าพร้อมวิธีใช้ที่กรอก |
| 005 | HPY | ตรวจสอบการส่งคำสั่งยาใช้ภายนอกและยาหยอดตาที่อยู่ในตะกร้า OPD | ส่งคำสั่งสำเร็จ · รายการยาแสดงในคำสั่งการรักษาเป็นสถานะส่งแล้ว |
| 006 | HPY | ตรวจสอบการเพิ่มยาเม็ดลงตะกร้าในคำสั่งการรักษา OPD ยังทำได้ตามเดิม | ยาเม็ดเข้าตะกร้าได้ · ไม่มีแจ้งเตือนข้อผิดพลาด |
| 007 | HPY | ตรวจสอบการเพิ่มยาน้ำลงตะกร้าในคำสั่งการรักษา OPD ยังทำได้ตามเดิม | ยาน้ำเข้าตะกร้าได้ · ไม่มีแจ้งเตือนข้อผิดพลาด |
| 008 | HPY | ตรวจสอบการเพิ่มยาฉีดลงตะกร้าในคำสั่งการรักษา OPD ยังทำได้ตามเดิม | ยาฉีดเข้าตะกร้าได้ · ไม่มีแจ้งเตือนข้อผิดพลาด |
| 009 | HPY | ตรวจสอบการเพิ่มยาใช้ภายนอกลงตะกร้าใน Physician Order ของ IPD | ไม่มีแจ้งเตือนข้อผิดพลาด · ยาเข้าตะกร้า / บันทึก Order ได้ |
| 010 | HPY | ตรวจสอบการเพิ่มยาหยอดตาลงตะกร้าใน Physician Order ของ IPD | ไม่มีแจ้งเตือนข้อผิดพลาด · ยาเข้าตะกร้า / บันทึก Order ได้ |
| 011 | EDG | ตรวจสอบการเพิ่มยาที่ Route เป็นทางจมูก (Nasal) ลงตะกร้าในคำสั่งการรักษา OPD | ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ" · ยาเข้าตะกร้า |
| 012 | EDG | ตรวจสอบการเพิ่มยาที่ Route เป็นทางทวารหนัก (Rectal) ลงตะกร้าในคำสั่งการรักษา OPD | ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ" · ยาเข้าตะกร้า |
| 013 | EDG | ตรวจสอบการเพิ่มยาที่ Route เป็นทางหายใจ (Respiratory) ลงตะกร้าในคำสั่งการรักษา OPD | ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ" · ยาเข้าตะกร้า |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- ผู้ป่วย OPD ที่มี Visit เปิดอยู่ (ผู้ป่วยทดสอบใหม่ ชื่อขึ้นต้น UAT) · user แพทย์ / Super_User
- ยาที่พบในการ์ด (SBH Prod): MED0002001 · MED0001020 · MED0002518 (Topical) · MED0001893 (Ophthalmic)
- ยาเทียบ: ยาเม็ด PARACETAMOL 500 MG · ยาน้ำ MED0000624 PARACETAMOL SYRUP · ยาฉีด MED0000756
- TC 009–010: ผู้ป่วย IPD ที่ลงเตียงแล้ว · TC 011–013: ต้องหายาที่ Route เป็น Nasal / Rectal / Respiratory ในทะเบียนยาก่อนรัน (การ์ดไม่ระบุตัวยา)
- ท้ายงาน: ยกเลิก Order ที่ส่งแล้ว (ยกเลิก → ส่งคำสั่ง) แล้วปิด Visit · ไม่สร้างใบยา

## Requirement gap (ไม่สร้างเป็น TC)

1. Error handling: การ์ดบอก "หน้าจอไม่บอกสาเหตุ ผู้ใช้ไม่รู้ว่าต้องแก้อะไร" แต่ไม่ระบุว่าควรแจ้งข้อความอะไร — `SBH-4699` แก้แค่ route ไม่ได้แก้ข้อความ → ไม่ทำ TC ข้อความแจ้งเตือน
2. Expected behavior: หลังส่งคำสั่ง ห้องยาสร้างใบยา / ฉลากยาต้องแสดงวิธีใช้ทางไหน (เช่น "หยอดตา" / "ทาภายนอก") การ์ดไม่ระบุ
3. Edge cases: ER (One Day / Continue Order) เคยเจอ `ErrInvalidAdministrativeRoute` กับยาฉีดบน Prod (6 พ.ย.) — `SBH-4699` ระบุแค่ OPD + IPD จึงไม่รวม ER
4. Edge cases: Remed / Order Set ที่มียาใช้ภายนอก ใช้ทางส่ง route เดียวกันหรือไม่ — การ์ดไม่ระบุ

---

## EXE - RT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: ไม่มี (ตามการ์ดแม่)
Labels: 🐞 BUG, For OPD Biz Sim - SBH, VERSION 2.10.0, QA Module : OPD, QA Sub-module / Feature : CPOE, QA Run : Retest, Suchart ( Jame ) 🥷

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: 2.10.0
- Module: OPD / CPOE
- Requirement ที่อ้างอิง: SBH-4623 — [Bug][ORD-002][CPOE] - ยาใช้ภายนอก / ยาหยอดตา กดเพิ่มลงตะกร้าไม่ได้ (ErrInvalidAdministrativeRoute)
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ยาใช้ภายนอก / ยาหยอดตา 4 ตัวที่พบในการ์ด เพิ่มลงตะกร้าและส่งคำสั่งได้ (OPD)
- ยาเม็ด / ยาน้ำ / ยาฉีด ยังเพิ่มลงตะกร้าได้ตามเดิม
- ยาใช้ภายนอก / ยาหยอดตา เพิ่มลงตะกร้าได้ใน IPD
- Route อื่นที่ได้รับการแก้ (Nasal / Rectal / Respiratory)

หมายเหตุ
- สร้างจาก Expected Result ของการ์ดบั๊กและ Sub-Issue SBH-4699
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-4623-HPY - สั่งยาใช้ภายนอก / ยาหยอดตาเพิ่มลงตะกร้าและส่งคำสั่งได้ โดยยารูปแบบอื่นไม่กระทบ

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4623-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / CPOE
- Requirement ที่อ้างอิง: SBH-4623 — [Bug][ORD-002][CPOE] - ยาใช้ภายนอก / ยาหยอดตา กดเพิ่มลงตะกร้าไม่ได้ (ErrInvalidAdministrativeRoute)

วัตถุประสงค์
- ยืนยันว่ายาใช้ภายนอก / ยาหยอดตาเพิ่มลงตะกร้าและส่งคำสั่งได้ทั้ง OPD และ IPD หลังแก้ route code และยาเม็ด / ยาน้ำ / ยาฉีดยังสั่งได้เหมือนเดิม

ขอบเขต Requirement
- การ์ด Expected: สั่งยาใช้ภายนอกพร้อมวิธีใช้ แล้วกดเพิ่มลงตะกร้าได้ เหมือนยาเม็ด / ยาน้ำ / ยาฉีด
- SBH-4699: เพิ่มลงตะกร้าได้ทั้ง OPD และ IPD · ยาเม็ด / ยาน้ำ / ยาฉีดยังเหมือนเดิม

ความเสี่ยง
- แพทย์สั่งยาใช้ภายนอก / ยาหยอดตาไม่ได้เลย ต้องเลี่ยงไปเขียนมือ
- การแปลง ORAL → PO ทำให้ยาเม็ด / ยาน้ำที่เคยสั่งได้พังแทน

หมายเหตุ
- อิงตาม Expected Result ของการ์ดบั๊กและ Sub-Issue SBH-4699
```

---

### TC-SBH-4623-001 - ตรวจสอบการเพิ่มยาเจลทาภายนอก PIROXICAM GEL 0.5% ลงตะกร้าในคำสั่งการรักษา OPD

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4623-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายา MED0002001 PIROXICAM GEL 0.5%, 25 G > กรอกวิธีใช้ให้ครบ (ตามที่ระบบเลือก Route ให้) และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ"
* ยา PIROXICAM GEL 0.5% เข้าตะกร้าพร้อมวิธีใช้และจำนวนที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ยาตัวที่ 1 ในการ์ด (Topical · เจล)
```

---

### TC-SBH-4623-002 - ตรวจสอบการเพิ่มยาขี้ผึ้ง Methyl Salicylate Ointment ลงตะกร้าในคำสั่งการรักษา OPD

Status: Not Run · Priority: High · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-4623-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายา MED0001020 Methyl Salicylate Ointment Compound, 15 g > กรอกวิธีใช้ให้ครบ และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ"
* ยา Methyl Salicylate Ointment เข้าตะกร้าพร้อมวิธีใช้และจำนวนที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ยาตัวที่ 2 ในการ์ด (Topical · ขี้ผึ้ง)
```

---

### TC-SBH-4623-003 - ตรวจสอบการเพิ่มยาครีม SA 10% CREAM ลงตะกร้าในคำสั่งการรักษา OPD

Status: Not Run · Priority: High · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-4623-003`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายา MED0002518 SA 10% CREAM/15 GM > กรอกวิธีใช้ให้ครบ และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ"
* ยา SA 10% CREAM เข้าตะกร้าพร้อมวิธีใช้และจำนวนที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ยาตัวที่ 4 ในการ์ด (Topical · ครีม)
```

---

### TC-SBH-4623-004 - ตรวจสอบการเพิ่มยาหยอดตา BRIMONIDINE 0.1% EYE DROP ลงตะกร้าในคำสั่งการรักษา OPD

Status: Not Run · Priority: High · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-4623-004`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายา MED0001893 BRIMONIDINE 0.1%, 5 ML EYE DROP > กรอกวิธีใช้ให้ครบ (Route หยอดตา) และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ"
* ยา BRIMONIDINE เข้าตะกร้าพร้อมวิธีใช้และจำนวนที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ยาตัวที่ 3 ในการ์ด (Ophthalmic)
```

---

### TC-SBH-4623-005 - ตรวจสอบการส่งคำสั่งยาใช้ภายนอกและยาหยอดตาที่อยู่ในตะกร้า OPD

Status: Not Run · Priority: High · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-4623-005`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ทำ TC-001 ถึง TC-004 แล้ว ยาใช้ภายนอก / ยาหยอดตาทั้ง 4 ตัวอยู่ในตะกร้า
2. กด "ส่งคำสั่ง"
3. ตรวจรายการยาในคำสั่งการรักษา

## Expected Result

* ส่งคำสั่งสำเร็จ ไม่มีแจ้งเตือนข้อผิดพลาด
* ยาทั้ง 4 ตัวแสดงในคำสั่งการรักษาเป็นสถานะส่งคำสั่งแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: การ์ด Expected "สั่งยาใช้ภายนอก … เหมือนยาเม็ด / ยาน้ำ / ยาฉีด"
```

---

### TC-SBH-4623-006 - ตรวจสอบการเพิ่มยาเม็ดลงตะกร้าในคำสั่งการรักษา OPD ยังทำได้ตามเดิม

Status: Not Run · Priority: High · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-4623-006`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายาเม็ด PARACETAMOL 500 MG > กรอกวิธีใช้ (รับประทาน) และจำนวน 10
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ยาเม็ดเข้าตะกร้าได้ ไม่มีแจ้งเตือนข้อผิดพลาด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4699 "ยาเม็ด / ยาน้ำ / ยาฉีด ยังเหมือนเดิม" · ตัวแก้แปลง ORAL → PO
```

---

### TC-SBH-4623-007 - ตรวจสอบการเพิ่มยาน้ำลงตะกร้าในคำสั่งการรักษา OPD ยังทำได้ตามเดิม

Status: Not Run · Priority: Medium · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-4623-007`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายา MED0000624 PARACETAMOL SYRUP 250 MG/5 ML, 60 ML > กรอกวิธีใช้ และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ยาน้ำเข้าตะกร้าได้ ไม่มีแจ้งเตือนข้อผิดพลาด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4699 "ยาเม็ด / ยาน้ำ / ยาฉีด ยังเหมือนเดิม"
```

---

### TC-SBH-4623-008 - ตรวจสอบการเพิ่มยาฉีดลงตะกร้าในคำสั่งการรักษา OPD ยังทำได้ตามเดิม

Status: Not Run · Priority: Medium · Labels: เหมือน TC-001

```
TC ID: `TC-SBH-4623-008`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายาฉีด MED0000756 > กรอกวิธีใช้ และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ยาฉีดเข้าตะกร้าได้ ไม่มีแจ้งเตือนข้อผิดพลาด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4699 "ยาเม็ด / ยาน้ำ / ยาฉีด ยังเหมือนเดิม"
```

---

### TC-SBH-4623-009 - ตรวจสอบการเพิ่มยาใช้ภายนอกลงตะกร้าใน Physician Order ของ IPD

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4623-009`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย IPD มี AN และลงเตียงที่หอแล้ว
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > Physician Order
3. ค้นหายา MED0002001 PIROXICAM GEL 0.5% > กรอกวิธีใช้ให้ครบ และจำนวน 1
4. กด "เพิ่มลงตะกร้า" > บันทึก Order

## Expected Result

* ไม่มีแจ้งเตือนข้อผิดพลาด
* ยาใช้ภายนอกเข้าตะกร้าและบันทึก Order ได้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4699 "เพิ่มลงตะกร้าได้ทั้ง OPD และ IPD" (แก้ที่ useIpdMedOrderForm)
```

---

### TC-SBH-4623-010 - ตรวจสอบการเพิ่มยาหยอดตาลงตะกร้าใน Physician Order ของ IPD

Status: Not Run · Priority: High · Labels: เหมือน TC-009

```
TC ID: `TC-SBH-4623-010`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย IPD มี AN และลงเตียงที่หอแล้ว
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > Physician Order
3. ค้นหายา MED0001893 BRIMONIDINE 0.1%, 5 ML EYE DROP > กรอกวิธีใช้ให้ครบ และจำนวน 1
4. กด "เพิ่มลงตะกร้า" > บันทึก Order

## Expected Result

* ไม่มีแจ้งเตือนข้อผิดพลาด
* ยาหยอดตาเข้าตะกร้าและบันทึก Order ได้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4699 "เพิ่มลงตะกร้าได้ทั้ง OPD และ IPD"
```

---

## TS-SBH-4623-EDG - ยา Route อื่นที่ได้รับการแก้ (Nasal / Rectal / Respiratory) เพิ่มลงตะกร้าได้

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4623-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / CPOE
- Requirement ที่อ้างอิง: SBH-4623 — [Bug][ORD-002][CPOE] - ยาใช้ภายนอก / ยาหยอดตา กดเพิ่มลงตะกร้าไม่ได้ (ErrInvalidAdministrativeRoute)

วัตถุประสงค์
- ยืนยันว่ายาที่ Route เป็น Nasal / Rectal / Respiratory ซึ่งติดปัญหาเดียวกันตาม SBH-4699 เพิ่มลงตะกร้าได้

ขอบเขต Requirement
- SBH-4699: ยาที่ route เป็น Ophthalmic / Topical / Nasal / Rectal / Respiratory กดเพิ่มลงตะกร้าไม่ได้

ความเสี่ยง
- ยา Route ที่ใช้น้อย (พ่นจมูก / เหน็บทวาร / พ่นสูด) ยังสั่งไม่ได้ เพราะรอบพบบั๊กทดสอบแค่ Topical / Ophthalmic

หมายเหตุ
- อิงตาม Sub-Issue SBH-4699
```

---

### TC-SBH-4623-011 - ตรวจสอบการเพิ่มยาที่ Route เป็นทางจมูก (Nasal) ลงตะกร้าในคำสั่งการรักษา OPD

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-4623-011`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ · หายาที่ Route เป็น Nasal (ยาพ่นจมูก) ในทะเบียนยาแล้ว
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายาพ่นจมูก > กรอกวิธีใช้ให้ครบ และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ"
* ยาเข้าตะกร้าพร้อมวิธีใช้และจำนวนที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4699 Route Nasal · การ์ดไม่ระบุตัวยา
```

---

### TC-SBH-4623-012 - ตรวจสอบการเพิ่มยาที่ Route เป็นทางทวารหนัก (Rectal) ลงตะกร้าในคำสั่งการรักษา OPD

Status: Not Run · Priority: Medium · Labels: เหมือน TC-011

```
TC ID: `TC-SBH-4623-012`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ · หายาที่ Route เป็น Rectal (ยาเหน็บทวาร) ในทะเบียนยาแล้ว
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายาเหน็บทวาร > กรอกวิธีใช้ให้ครบ และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ"
* ยาเข้าตะกร้าพร้อมวิธีใช้และจำนวนที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4699 Route Rectal · การ์ดไม่ระบุตัวยา
```

---

### TC-SBH-4623-013 - ตรวจสอบการเพิ่มยาที่ Route เป็นทางหายใจ (Respiratory) ลงตะกร้าในคำสั่งการรักษา OPD

Status: Not Run · Priority: Medium · Labels: เหมือน TC-011

```
TC ID: `TC-SBH-4623-013`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ · หายาที่ Route เป็น Respiratory (ยาพ่นสูด) ในทะเบียนยาแล้ว
2. Login ด้วย user แพทย์ > เปิดผู้ป่วยรายนี้ > คำสั่งการรักษา
3. ค้นหายาพ่นสูด > กรอกวิธีใช้ให้ครบ และจำนวน 1
4. กด "เพิ่มลงตะกร้า"

## Expected Result

* ไม่มีแจ้งเตือน "เกิดข้อผิดพลาดในระบบ"
* ยาเข้าตะกร้าพร้อมวิธีใช้และจำนวนที่กรอก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: SBH-4699 Route Respiratory · การ์ดไม่ระบุตัวยา
```
