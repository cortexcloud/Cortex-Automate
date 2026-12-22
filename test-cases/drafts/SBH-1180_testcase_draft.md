# Draft Test Structure — SBH-1180

> สถานะ: **สร้างใน Linear แล้ว (2026-12-16)** — EXE SBH-5054 (`EXE - CT - V2.10.0`) → HPY SBH-5055 · UHP SBH-5056 · EDG SBH-5057 → TC-001–009 = SBH-5058–5066 (ห้ามสร้างซ้ำ)
> - connector เป็น Suticha M. (ผู้ใช้เลือก "สร้างเลย assign ผม") · Assignee Suchat · label เพิ่ม `Suchart ( Jame ) 🥷` · TC-004 ยังรอยืนยันเกณฑ์ "ค้นไม่เจอ หรือ Alert" สำหรับคลัง 0
> - ผู้ใช้ยืนยัน 16 ธ.ค.: ทดสอบทั้ง **Inactive + คลังเหลือ 0** (ครบ 6 แถวของตาราง Trigger) · **CT - 2.10.0** · Env **SBH Dev / SBH Prod** · Label `QA Module : OPD` + `QA Sub-module / Feature : CPOE` ทุก TC · สั่งยาปกติ: **ค้นไม่เจอ หรือมี Alert ก็ผ่าน**
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - ไม่มี Sub-Issue / EXE เดิม (ค้น `SBH-1180` ในทีม SBH Project แล้ว เจอแค่การ์ดแม่)

Requirement: SBH-1180 — [CPOE] ระบบแจ้งเตือนเมื่อยาที่สั่งหมด stock ผ่านการสั่งปกติ Re-med หรือ Refill
URL: https://linear.app/cortexcloud/issue/SBH-1180
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Urgent · State: Testing · Cycle: ไม่มี · Milestone: ไม่มี
Labels: 🍄 New Feature, SBH UAT D3 - CPOE, Improvement for golive - SBH, VERSION 2.10.0 · Assignee: ไม่มี
Related: CTXN-13333 รวม requirement และ bug เวอร์ชัน 2.10.0 · SBH-4356 [Migration][Prescription] - Issue Remed From SSB → Scope / Version = 2.10.0 (จาก label)

AC ในการ์ด
1. ระบบตรวจสอบสถานะ Active/Inactive ของรายการยาก่อน Re-medicate, Refill และ Re-order
2. รายการยาที่เป็น Inactive ไม่ถูกเพิ่มเข้าสู่ Order
3. ระบบแสดง Alert พร้อมรายชื่อยาที่ไม่สามารถสั่งได้
4. รายการยาที่เป็น Active ถูกเพิ่มเข้าสู่ Order ได้ตามปกติ

Business Rule เพิ่มเติม: ระบบต้องแจ้งรายการยาที่ไม่สามารถสั่งได้**ทั้งหมดในครั้งเดียว**

Comment ในการ์ด
- Bess (12 ต.ค.): ไม่มียาในคลังสั่งไม่ได้ มีแล้วใน Dev-X → list ไว้ Retest บน Prod
- Anirut (15 ธ.ค. · SBH Dev): ยา med0000009 คลังเหลือ 0 → กด Remed จำนวน 10 → **ยังเพิ่ม Order และ Sign Order ได้** (ตรงกับ TC-006)

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบการ Remed หลายรายการที่มีทั้งยา Active และยา Inactive ว่ายา Active ถูกเพิ่มเข้า Order ตามปกติ | ยา Active ถูกเพิ่มเข้า Order ครบ · ส่งคำสั่ง (Sign) ได้สำเร็จ |
| 002 | HPY | ตรวจสอบการเติมยา Refill ที่มีทั้งยา Active และยา Inactive ว่ายา Active ถูกสร้างใบยาตามปกติ | ใบยารอบเติมยามียา Active ครบ · สร้างใบยาสำเร็จ |
| 003 | UHP | ตรวจสอบการสั่งยาตามปกติเมื่อยาเป็น Inactive | เพิ่มยาเข้า Order ไม่ได้ (ค้นไม่เจอ หรือแสดง Alert) · ตะกร้า / Order ไม่มียานี้ |
| 004 | UHP | ตรวจสอบการสั่งยาตามปกติเมื่อยาคลังเหลือ 0 | เพิ่มยาเข้า Order ไม่ได้ (ค้นไม่เจอ หรือแสดง Alert) · ตะกร้า / Order ไม่มียานี้ |
| 005 | UHP | ตรวจสอบการ Remed ยาที่เป็น Inactive | แสดง Alert ไม่สามารถสั่งยาได้ พร้อมชื่อยา · ยาไม่ถูกเพิ่มเข้า Order |
| 006 | UHP | ตรวจสอบการ Remed ยาที่คลังเหลือ 0 | แสดง Alert ไม่สามารถสั่งยาได้ พร้อมชื่อยา · ยาไม่ถูกเพิ่มเข้า Order · Sign ยานี้ไม่ได้ |
| 007 | UHP | ตรวจสอบการเติมยา Refill เมื่อยาเป็น Inactive | แสดง Alert ไม่สามารถสั่งยาได้ พร้อมชื่อยา · ยาไม่ถูกเพิ่มเข้าใบยารอบเติมยา |
| 008 | UHP | ตรวจสอบการเติมยา Refill เมื่อยาคลังเหลือ 0 | แสดง Alert ไม่สามารถสั่งยาได้ พร้อมชื่อยา · ยาไม่ถูกเพิ่มเข้าใบยารอบเติมยา |
| 009 | EDG | ตรวจสอบการแจ้งเตือนเมื่อ Remed ยา Inactive หลายรายการพร้อมกัน | แสดง Alert ครั้งเดียว · มีชื่อยา B1 และ B2 ครบ · ไม่แยกแจ้งทีละรายการ |

| AC / ข้อในการ์ด | TC |
|---|---|
| AC 1. ตรวจสถานะยาก่อน Re-medicate / Refill / Re-order | 003, 005, 007 |
| AC 2. ยา Inactive ไม่ถูกเพิ่มเข้า Order | 003, 005, 007 |
| AC 3. แสดง Alert พร้อมรายชื่อยาที่สั่งไม่ได้ | 005, 006, 007, 008 |
| AC 4. ยา Active ถูกเพิ่มเข้า Order ตามปกติ | 001, 002 |
| BR: แจ้งรายการที่สั่งไม่ได้ทั้งหมดในครั้งเดียว | 009 |
| ตาราง Trigger แถว "หมด stock" (สั่งปกติ / Re-med / Refill) | 004, 006, 008 |

ข้อมูลตั้งต้น (ใช้ร่วมกัน)
- ผู้ป่วย OPD · user แพทย์สั่งยา / Remed · user เภสัชกรทำ Refill และตั้งค่ายา Inactive
- ยา A = Active มีสต็อก · ยา B (TC-009 ใช้ B1 + B2) = Inactive · ยา C = Active แต่คลังเหลือ 0 (เช่น med0000009 บน SBH Dev ตาม Comment)
- Remed / Refill: ยา B, C ต้อง**สั่งและจ่ายได้ตอนยังปกติ**ก่อน (Remed ดึงได้เฉพาะใบยาที่จ่ายแล้ว · ต้องปิด Visit เดิมก่อนเปิด Visit ใหม่) → แล้วค่อยตั้ง B เป็น Inactive / ทำให้ C คลังเหลือ 0 ก่อนกด Remed / เติมยา
- **ยังต้องตกลงก่อนรัน:** วิธีทำให้ยา C คลังเหลือ 0 (จ่ายจนหมด / ปรับยอดคลัง / ใช้ยาที่คลัง 0 อยู่แล้ว) โดยเฉพาะบน SBH Prod
- ท้ายงานคืนสถานะยา B เป็น Active (และยอดคลัง C ถ้าปรับเอง) — ถามผู้ใช้ก่อนแก้ค่าในระบบ

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: ตาราง Trigger คอลัมน์ Then ว่างทั้ง 6 แถว — ยึดตาม AC (ไม่เพิ่ม + Alert) ตามที่ผู้ใช้ยืนยัน
2. Expected behavior: "หมด stock" หมายถึงคลัง = 0 หรือ**น้อยกว่าจำนวนที่สั่ง** — ตัวอย่าง Alert แสดงยอดคงคลัง 3 / 1 (ไม่ใช่ 0) · การ์ดไม่ระบุ
3. Expected behavior: Alert ต้องแสดง "(ยอดคงคลัง …)" ด้วยหรือไม่ · ข้อความในการ์ดเป็น "ตัวอย่าง" → TC ตรวจแค่มี Alert + ชื่อยา
4. Expected behavior: AC เขียน "Re-order" แต่ Scope เขียน "สั่งยาตามปกติ" — ถือเป็นช่องทางเดียวกัน (TC-003 / 004)
5. Expected behavior: Refill แจ้งเตือนที่ขั้นไหน (กด "นำไปสร้างใบยา" หรือ "สร้างใบยา") · แจ้งเภสัชอย่างเดียวหรือแจ้งแพทย์ด้วย
6. Edge cases: ทุกรายการสั่งไม่ได้ (Remed / Refill ไม่เหลือยาเลย) ต้องเป็นอย่างไร — สร้าง Order / ใบยาว่างได้หรือไม่
7. Edge cases: นับสต็อกจากคลัง / ห้องยาไหน (ผู้ป่วยไปห้องยาที่ต่างกัน)
8. Permission / role: ช่องทาง ER / IPD (One Day Order มีปุ่ม Remed) อยู่ในขอบเขตหรือไม่ — การ์ดอยู่โปรเจกต์ OPD จึงทดสอบเฉพาะ OPD

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: UAT#2 OPD EMR CPOE
Labels: 🍄 New Feature, SBH UAT D3 - CPOE, Improvement for golive - SBH, VERSION 2.10.0, QA Module : OPD, QA Sub-module / Feature : CPOE, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: OPD / CPOE
- Requirement ที่อ้างอิง: SBH-1180 — [CPOE] ระบบแจ้งเตือนเมื่อยาที่สั่งหมด stock ผ่านการสั่งปกติ Re-med หรือ Refill
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- สั่งยาตามปกติ เมื่อยา Inactive / คลังเหลือ 0
- Re-med เมื่อยา Inactive / คลังเหลือ 0 · ยา Active ยังเพิ่มเข้า Order ได้
- Refill (เภสัชเติมยา) เมื่อยา Inactive / คลังเหลือ 0 · ยา Active ยังสร้างใบยาได้
- แจ้งรายการยาที่สั่งไม่ได้ทั้งหมดใน Alert ครั้งเดียว

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-1180-HPY - ยา Active ยังถูกเพิ่มเข้า Order ได้ตามปกติเมื่อมียาที่สั่งไม่ได้ปนอยู่

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1180-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / CPOE
- Requirement ที่อ้างอิง: SBH-1180 — [CPOE] ระบบแจ้งเตือนเมื่อยาที่สั่งหมด stock ผ่านการสั่งปกติ Re-med หรือ Refill

วัตถุประสงค์
- ยืนยันว่าการกันยา Inactive ไม่กระทบยา Active ที่สั่งพร้อมกันใน Re-med และ Refill

ขอบเขต Requirement
- AC 4: รายการยาที่เป็น Active ถูกเพิ่มเข้าสู่ Order ได้ตามปกติ

ความเสี่ยง
- ระบบกันทั้งชุด ทำให้ยา Active ที่ผู้ป่วยต้องได้หายไปจาก Order / ใบยา

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-1180-001 - ตรวจสอบการ Remed หลายรายการที่มีทั้งยา Active และยา Inactive ว่ายา Active ถูกเพิ่มเข้า Order ตามปกติ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-001`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยมีใบยาที่จ่ายแล้วจาก Visit ก่อน (ปิด Visit แล้ว) มียา A (Active มีสต็อก) และยา B · หลังจ่ายยา เภสัชตั้งยา B เป็น Inactive · ผู้ป่วยมี Visit ใหม่ที่เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด CPOE ผู้ป่วยรายนี้ (Visit ใหม่)
3. กด "Remed" > เลือกใบยาที่มียา A และยา B > เลือกทั้ง 2 รายการ > ยืนยัน
4. ตรวจรายการในตะกร้า / Order > กด "ส่งคำสั่ง"

## Expected Result

* ยา A ถูกเพิ่มเข้า Order ครบ (จำนวน / วิธีใช้ตามใบยาเดิม)
* ส่งคำสั่ง (Sign) ยา A ได้สำเร็จ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

---

### TC-SBH-1180-002 - ตรวจสอบการเติมยา Refill ที่มีทั้งยา Active และยา Inactive ว่ายา Active ถูกสร้างใบยาตามปกติ

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-002`
Case Type: Happy
Test Type: Functional

## Test Step

1. Precondition: แพทย์สั่งยา A และยา B แบบ Refill (มีรอบเติมยา) ใน Encounter เดียวกัน · เภสัชสร้างใบยาและจ่ายยาครั้งแรกแล้ว · หลังจ่ายยา เภสัชตั้งยา B เป็น Inactive
2. Login ด้วย user เภสัชกร > แอปห้องยา > แท็บ "Order เติมยา" > ขยายช่วงวันที่ถึงวันนัดเติมยา > ค้นหา HN ผู้ป่วย
3. ติ๊กรอบเติมยาของผู้ป่วยรายนี้ > กด "นำไปสร้างใบยา"
4. กด "สร้างใบยา"

## Expected Result

* ใบยารอบเติมยามียา A ครบ
* สร้างใบยาสำเร็จ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

---

## TS-SBH-1180-UHP - กันยาที่สั่งไม่ได้และแจ้งเตือนในทุกช่องทางการสั่งยา

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1180-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: OPD / CPOE
- Requirement ที่อ้างอิง: SBH-1180 — [CPOE] ระบบแจ้งเตือนเมื่อยาที่สั่งหมด stock ผ่านการสั่งปกติ Re-med หรือ Refill

วัตถุประสงค์
- ยืนยันว่ายา Inactive / คลังเหลือ 0 ไม่ถูกเพิ่มเข้า Order และผู้ใช้ได้รับแจ้งเตือนว่ายาไหนสั่งไม่ได้ ผ่านการสั่งยาตามปกติ Re-med และ Refill

ขอบเขต Requirement
- AC 1: ระบบตรวจสอบสถานะ Active/Inactive ของรายการยาก่อน Re-medicate, Refill และ Re-order
- AC 2: รายการยาที่เป็น Inactive ไม่ถูกเพิ่มเข้าสู่ Order
- AC 3: ระบบแสดง Alert พร้อมรายชื่อยาที่ไม่สามารถสั่งได้
- ตาราง Trigger: สั่งปกติ / Re-med / Refill × inactive / หมด stock

ความเสี่ยง
- แพทย์ Sign ยาที่ห้องยาจ่ายไม่ได้ (พบแล้วบน SBH Dev: Remed ยาคลัง 0 ยัง Sign ได้ — Comment Anirut 15 ธ.ค.)
- ยาหายจาก Order เงียบ ๆ โดยผู้ใช้ไม่รู้ ทำให้ไม่ได้เลือกยาทดแทน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-1180-003 - ตรวจสอบการสั่งยาตามปกติเมื่อยาเป็น Inactive

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-003`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ยา B ถูกตั้งเป็น Inactive ในทะเบียนยา · ผู้ป่วยมี Visit OPD ที่เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด CPOE ผู้ป่วยรายนี้
3. ค้นหายา B ในช่องค้นหาคำสั่งการรักษา
4. ถ้าพบยา B ในผลค้นหา > เลือกยา B > กรอกวิธีใช้ > กด "เพิ่มลงตะกร้า"

## Expected Result

* เพิ่มยา B เข้า Order ไม่ได้ — ค้นหาไม่พบยา B หรือแสดง Alert แจ้งว่าไม่สามารถสั่งยา B ได้
* ตะกร้า / Order ไม่มียา B

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · AC 2 · ตาราง Trigger แถว "แพทย์สั่งยาตามปกติ × inactive" · ค้นไม่เจอ หรือมี Alert ถือว่าผ่าน (ผู้ใช้ยืนยัน 16 ธ.ค.) · เทคนิค: Decision Table (ช่องทาง × Inactive / คลัง 0)
```

---

### TC-SBH-1180-004 - ตรวจสอบการสั่งยาตามปกติเมื่อยาคลังเหลือ 0

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-004`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ยา C เป็น Active แต่ยอดคงคลังในห้องยาเหลือ 0 · ผู้ป่วยมี Visit OPD ที่เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด CPOE ผู้ป่วยรายนี้
3. ค้นหายา C ในช่องค้นหาคำสั่งการรักษา
4. ถ้าพบยา C ในผลค้นหา > เลือกยา C > กรอกวิธีใช้ > กด "เพิ่มลงตะกร้า"

## Expected Result

* เพิ่มยา C เข้า Order ไม่ได้ — ค้นหาไม่พบยา C หรือแสดง Alert แจ้งว่าไม่สามารถสั่งยา C ได้
* ตะกร้า / Order ไม่มียา C

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ตาราง Trigger แถว "แพทย์สั่งยาตามปกติ × หมด stock" · เกณฑ์ "ค้นไม่เจอ หรือมี Alert ถือว่าผ่าน" ใช้ตาม TC-003 — **รอผู้ใช้ยืนยันว่าใช้กับกรณีคลัง 0 ด้วย** · เทคนิค: Decision Table (ช่องทาง × Inactive / คลัง 0)
```

---

### TC-SBH-1180-005 - ตรวจสอบการ Remed ยาที่เป็น Inactive

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-005`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยมีใบยาที่จ่ายแล้วจาก Visit ก่อน (ปิด Visit แล้ว) มียา B · หลังจ่ายยา เภสัชตั้งยา B เป็น Inactive · ผู้ป่วยมี Visit ใหม่ที่เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด CPOE ผู้ป่วยรายนี้ (Visit ใหม่)
3. กด "Remed" > เลือกใบยาที่มียา B > เลือกยา B > ยืนยัน

## Expected Result

* แสดง Alert แจ้งว่าไม่สามารถสั่งยาบางรายการได้ พร้อมชื่อยา B
* ยา B ไม่ถูกเพิ่มเข้าตะกร้า / Order

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · AC 2 · AC 3 · ตาราง Trigger แถว "แพทย์ Re-med ยา × inactive" · เทคนิค: Decision Table (ช่องทาง × Inactive / คลัง 0)
```

---

### TC-SBH-1180-006 - ตรวจสอบการ Remed ยาที่คลังเหลือ 0

Status: Not Run · Priority: Urgent · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-006`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยมีใบยาที่จ่ายแล้วจาก Visit ก่อน (ปิด Visit แล้ว) มียา C · ปัจจุบันยา C เป็น Active แต่ยอดคงคลังในห้องยาเหลือ 0 · ผู้ป่วยมี Visit ใหม่ที่เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด CPOE ผู้ป่วยรายนี้ (Visit ใหม่)
3. กด "Remed" > เลือกใบยาที่มียา C > เลือกยา C (จำนวน 10) > ยืนยัน
4. ถ้ายา C อยู่ในตะกร้า > กด "ส่งคำสั่ง"

## Expected Result

* แสดง Alert แจ้งว่าไม่สามารถสั่งยาบางรายการได้ พร้อมชื่อยา C
* ยา C ไม่ถูกเพิ่มเข้าตะกร้า / Order และ Sign Order ยา C ไม่ได้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ตาราง Trigger แถว "แพทย์ Re-med ยา × หมด stock" · ซ้ำกับเคสใน Comment Anirut 15 ธ.ค. (med0000009 คลัง 0 → Remed 10 → Sign ได้) · เทคนิค: Decision Table (ช่องทาง × Inactive / คลัง 0)
```

---

### TC-SBH-1180-007 - ตรวจสอบการเติมยา Refill เมื่อยาเป็น Inactive

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-007`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: แพทย์สั่งยา B แบบ Refill (มีรอบเติมยา) · เภสัชสร้างใบยาและจ่ายยาครั้งแรกแล้ว · หลังจ่ายยา เภสัชตั้งยา B เป็น Inactive
2. Login ด้วย user เภสัชกร > แอปห้องยา > แท็บ "Order เติมยา" > ขยายช่วงวันที่ถึงวันนัดเติมยา > ค้นหา HN ผู้ป่วย
3. ติ๊กรอบเติมยาของผู้ป่วยรายนี้ > กด "นำไปสร้างใบยา"
4. ถ้ายา B อยู่ในรายการ > กด "สร้างใบยา"

## Expected Result

* แสดง Alert แจ้งว่าไม่สามารถสั่งยาบางรายการได้ พร้อมชื่อยา B
* ยา B ไม่ถูกเพิ่มเข้าใบยารอบเติมยา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 · AC 2 · AC 3 · ตาราง Trigger แถว "เภสัชกร Refill ยา × inactive" · การ์ดไม่ระบุว่า Alert ขึ้นที่ขั้น 3 หรือ 4 (Requirement gap ข้อ 5) · เทคนิค: Decision Table (ช่องทาง × Inactive / คลัง 0)
```

---

### TC-SBH-1180-008 - ตรวจสอบการเติมยา Refill เมื่อยาคลังเหลือ 0

Status: Not Run · Priority: High · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-008`
Case Type: Unhappy
Test Type: Functional

## Test Step

1. Precondition: แพทย์สั่งยา C แบบ Refill (มีรอบเติมยา) · เภสัชสร้างใบยาและจ่ายยาครั้งแรกแล้ว · ปัจจุบันยา C เป็น Active แต่ยอดคงคลังในห้องยาเหลือ 0
2. Login ด้วย user เภสัชกร > แอปห้องยา > แท็บ "Order เติมยา" > ขยายช่วงวันที่ถึงวันนัดเติมยา > ค้นหา HN ผู้ป่วย
3. ติ๊กรอบเติมยาของผู้ป่วยรายนี้ > กด "นำไปสร้างใบยา"
4. ถ้ายา C อยู่ในรายการ > กด "สร้างใบยา"

## Expected Result

* แสดง Alert แจ้งว่าไม่สามารถสั่งยาบางรายการได้ พร้อมชื่อยา C
* ยา C ไม่ถูกเพิ่มเข้าใบยารอบเติมยา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: ตาราง Trigger แถว "เภสัชกร Refill ยา × หมด stock" · การ์ดไม่ระบุว่า Alert ขึ้นที่ขั้น 3 หรือ 4 (Requirement gap ข้อ 5) · เทคนิค: Decision Table (ช่องทาง × Inactive / คลัง 0)
```

---

## TS-SBH-1180-EDG - แจ้งยาที่สั่งไม่ได้หลายรายการใน Alert ครั้งเดียว

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-1180-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / CPOE
- Requirement ที่อ้างอิง: SBH-1180 — [CPOE] ระบบแจ้งเตือนเมื่อยาที่สั่งหมด stock ผ่านการสั่งปกติ Re-med หรือ Refill

วัตถุประสงค์
- ยืนยันว่าเมื่อมียาที่สั่งไม่ได้หลายรายการ ระบบแจ้งครบทุกรายการใน Alert เดียว

ขอบเขต Requirement
- Business Rule: ระบบต้องแจ้งรายการยาที่ไม่สามารถสั่งได้ทั้งหมดในครั้งเดียว
- AC 3: ระบบแสดง Alert พร้อมรายชื่อยาที่ไม่สามารถสั่งได้

ความเสี่ยง
- Alert แสดงแค่รายการแรก หรือเด้งทีละรายการ ทำให้แพทย์ไม่รู้ว่ายาไหนหายไปบ้าง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

---

### TC-SBH-1180-009 - ตรวจสอบการแจ้งเตือนเมื่อ Remed ยา Inactive หลายรายการพร้อมกัน

Status: Not Run · Priority: Medium · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : CPOE + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: `TC-SBH-1180-009`
Case Type: Edge
Test Type: Functional

## Test Step

1. Precondition: ผู้ป่วยมีใบยาที่จ่ายแล้วจาก Visit ก่อน (ปิด Visit แล้ว) มียา B1 และยา B2 · หลังจ่ายยา เภสัชตั้งยา B1 และ B2 เป็น Inactive · ผู้ป่วยมี Visit ใหม่ที่เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด CPOE ผู้ป่วยรายนี้ (Visit ใหม่)
3. กด "Remed" > เลือกใบยาที่มียา B1 และยา B2 > เลือกทั้ง 2 รายการ > ยืนยัน

## Expected Result

* แสดง Alert ครั้งเดียว มีชื่อยา B1 และยา B2 ครบทั้ง 2 รายการ
* ไม่แยกแสดง Alert ทีละรายการ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Business Rule "แจ้งรายการยาที่ไม่สามารถสั่งได้ทั้งหมดในครั้งเดียว" · AC 3 · ใช้ Inactive ทั้ง 2 ตัว เพื่อไม่ปนกับกรณีคลัง 0 (Remed คลัง 0 ยังไม่ถูกกันบน SBH Dev)
```
