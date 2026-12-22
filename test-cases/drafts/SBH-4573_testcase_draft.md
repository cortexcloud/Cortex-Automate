# Draft Test Structure — SBH-4573 [Pharmacy][CPOE][จ2] แสดง Icon เอกสาร จ2 ที่ทุกหน้าของเภสัช และหน้า Order มุมมองไม่ขยาย

> สถานะ: **สร้างใน Linear แล้ว (2026-12-20)** — EXE SBH-5190 (`EXE - CT - V2.10.0`) → HPY SBH-5192 · UHP SBH-5194 · EDG SBH-5196 → TC-001–031 = SBH-5204–5240 (เลขข้าม · Not Run · ห้ามสร้างซ้ำ)
> - ผู้ใช้ตอบ "สร้างได้" ใช้ค่าที่แนะนำ · connector Suticha M. (ผู้ใช้เลือก "สร้างเลย assign ผม") · assign Suchat · Project UAT#2 OPD EMR CPOE
> - TC → การ์ด: 001 5204 · 002 5205 · 003 5207 · 004 5209 · 005 5211 · 006 5213 · 007 5215 · 008 5217 · 009 5218 · 010 5219 · 011 5220 · 012 5221 · 013 5222 · 014 5223 · 015 5224 · 016 5225 · 017 5226 · 018 5227 · 019 5228 · 020 5229 · 021 5230 · 022 5231 · 023 5232 · 024 5233 · 025 5234 · 026 5235 · 027 5236 · 028 5237 · 029 5238 · 030 5239 · 031 5240
> - การ์ดยังไม่มี Sub-Issue / EXE / TC เดิม · คอมเมนต์ Thanadon (Modern) 9 ธ.ค. ทดสอบมือบน SBH Dev ผ่าน (จำลอง flag จ2 ใน browser เพราะ SBH Dev ยังไม่มียาที่ติด flag จ2)
> - PR cortex-ui #3340 (main) + #3341 (release/v2.9-sbh = SBH Prod) merged แล้วทั้งคู่
> - ยึด Acceptance Criteria 8 ข้อ · 1 TC = 1 พฤติกรรม · ใส่เฉพาะข้อที่จะทดสอบจริง
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 31 = **35 ใบ** (HPY 17 · UHP 2 · EDG 12) — ปรับรอบ 2 (20 ธ.ค.): แยก TC-016 เป็น 016 / 017 · เพิ่ม IPD กด Icon หน้า Order (026) / ส่งคำสั่ง (027) / สร้างใบยา (029) / กด Icon หน้าเภสัช (031)
> - ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972
> - Run Type CT · Version V2.10.0 (label `VERSION 2.10.0`) · Project: UAT#2 OPD EMR CPOE · Priority การ์ดแม่ Urgent · Assignee: Suchat
> - **ค่าที่ใช้ (ผู้ใช้ยืนยันแล้ว):** Env SBH Dev / SBH Prod · `QA Module : Pharmacy` + `QA Sub-module / Feature : Prescription` (มีใน Linear แล้ว · ใช้กับชุดห้องยาเดิม)

Requirement: SBH-4573 — [Pharmacy][CPOE][จ2] แสดง Icon เอกสาร จ2 ที่ทุกหน้าของเภสัช และหน้า Order มุมมองไม่ขยาย
URL: https://linear.app/cortexcloud/issue/SBH-4573
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Urgent · State: Testing
Assignee: Suchat · สร้างโดย Chalermrat (Bess) · Labels: Pharmacy validate, 🍄 Improvement, VERSION 2.10.0, SBH - UAT D4 Pharmacy, Improvement for golive - SBH
การ์ดที่เกี่ยวข้อง: `SBH-1183` (แจ้งเตือนเอกสาร จ2 ตอนสั่งยา · ข้อมูลยา จ2 ชุดเดียวกัน) · `SBH-912` (สั่งยา จ2 ตาม doctor / specialty)

## AC → TC

| AC | Expected ตามการ์ด | TC |
|---|---|---|
| 1 | หน้า Order มุมมองไม่ขยาย: รายการยา จ2 แสดง Icon | 001 |
| 2 | ทุกหน้าของเภสัช ทุกสถานะใบยา: รายการยา จ2 แสดง Icon | 006 · 010 · 012 · 013 · 015 · 017 · 024 |
| 3 | รายการยา จ2 จาก Remed / Refill และใน IPD แสดง Icon | 021 · 022 · 023 · 025 · 028 · 030 |
| 4 | Hover Icon แสดง tooltip พร้อมจำนวนเอกสาร เช่น "เอกสารประกอบยา (1)" | 002 · 007 |
| 5 | หน้า Order (ขยาย / ไม่ขยาย): กด Icon แสดงรายการเอกสารให้เลือกพิมพ์ | 003 · 004 · 026 |
| 6 | หน้าเภสัช: กด Icon เปิดเมนูเอกสารใน Left Panel ของผู้ป่วยรายนั้น | 008 · 031 |
| 7 | ยาไม่ใช่ จ2 ไม่แสดง Icon ทุกหน้า · ใบยาหลายรายการแสดง Icon เฉพาะรายการ จ2 | 018 · 019 · 020 |
| 8 | ส่งคำสั่ง / สร้างใบยา / จัดยา / จ่ายยา ได้ตามปกติ · ไม่มีข้อความเด้งเมื่อเปิดใบยา | 005 · 009 · 011 · 014 · 016 · 027 · 029 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ในหน้า Order มุมมองไม่ขยาย | รายการยา จ2 แสดง Icon เอกสาร จ2 |
| 002 | HPY | ตรวจสอบ tooltip ของ Icon เอกสาร จ2 ในหน้า Order มุมมองไม่ขยาย | แสดง tooltip "เอกสารประกอบยา (1)" (เลขตามจำนวนเอกสารที่ต้องทำ) |
| 003 | HPY | ทดสอบกด Icon เอกสาร จ2 ในหน้า Order มุมมองไม่ขยาย | แสดงรายการเอกสารที่ผูกกับยานั้นให้เลือกพิมพ์ |
| 004 | HPY | ทดสอบกด Icon เอกสาร จ2 ในหน้า Order มุมมองขยาย | แสดงรายการเอกสารที่ผูกกับยานั้นให้เลือกพิมพ์ (เหมือนเดิม) |
| 005 | HPY | บันทึกและส่งคำสั่งยา จ2 ได้ตามปกติเมื่อมี Icon เอกสาร จ2 | ส่งคำสั่งสำเร็จ ไม่ถูก Block |
| 006 | HPY | ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ในหน้ารับออเดอร์ของเภสัช | รายการยา จ2 แสดง Icon เอกสาร จ2 |
| 007 | HPY | ตรวจสอบ tooltip ของ Icon เอกสาร จ2 ในหน้ารับออเดอร์ของเภสัช | แสดง tooltip "เอกสารประกอบยา (1)" เหมือนหน้า Order |
| 008 | HPY | ทดสอบกด Icon เอกสาร จ2 ในหน้ารับออเดอร์ของเภสัช | เปิดเมนูเอกสารใน Left Panel ของผู้ป่วยรายนั้น |
| 009 | HPY | ตรวจสอบไม่มีข้อความแจ้งเตือนเด้งขึ้นเมื่อเภสัชเปิดใบยาที่มียา จ2 | เปิดหน้ารับออเดอร์ได้ ไม่มี popup / ข้อความแจ้งเตือนเรื่อง จ2 |
| 010 | HPY | ตรวจสอบ Icon เอกสาร จ2 แสดงในหน้าสร้างใบยา | รายการยา จ2 แสดง Icon เอกสาร จ2 |
| 011 | HPY | บันทึกสร้างใบยาที่มียา จ2 ได้ตามปกติ | สร้างใบยาสำเร็จ ไม่ถูก Block |
| 012 | HPY | ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะรอจัด | รายการยา จ2 แสดง Icon เอกสาร จ2 |
| 013 | HPY | ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะจัดแล้ว | รายการยา จ2 แสดง Icon เอกสาร จ2 |
| 014 | HPY | บันทึกจัดยาใบยาที่มียา จ2 ได้ตามปกติ | จัดยาสำเร็จ ใบยาเปลี่ยนสถานะตามปกติ ไม่ถูก Block |
| 015 | HPY | ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะรอจ่าย | รายการยา จ2 แสดง Icon เอกสาร จ2 |
| 016 | HPY | บันทึกจ่ายยาใบยาที่มียา จ2 ได้ตามปกติ | จ่ายยาสำเร็จ ใบยาย้ายไปแท็บจ่ายยาแล้ว ไม่ถูก Block |
| 017 | HPY | ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะจ่ายยาแล้ว | รายการยา จ2 แสดง Icon เอกสาร จ2 |
| 018 | UHP | ตรวจสอบไม่แสดง Icon เอกสาร จ2 ที่ยาที่ไม่ต้องมีเอกสาร จ2 ในหน้า Order | ยาที่ไม่ใช่ จ2 ไม่แสดง Icon ทั้งมุมมองขยายและไม่ขยาย |
| 019 | UHP | ตรวจสอบไม่แสดง Icon เอกสาร จ2 ที่ยาที่ไม่ต้องมีเอกสาร จ2 ในหน้าของเภสัช | ยาที่ไม่ใช่ จ2 ไม่แสดง Icon ทั้งหน้ารับออเดอร์และใบยารอจัด |
| 020 | EDG | ตรวจสอบใบยาที่มียาหลายรายการแสดง Icon เอกสาร จ2 เฉพาะรายการยา จ2 | Icon แสดงเฉพาะแถวยา จ2 · แถวยาอื่นไม่แสดง |
| 021 | EDG | ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ที่สั่งด้วย Remed ในหน้า Order | รายการยา จ2 จาก Remed แสดง Icon เอกสาร จ2 |
| 022 | EDG | ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ที่ Remed ในหน้าของเภสัช | รายการยา จ2 จาก Remed แสดง Icon ในหน้ารับออเดอร์ |
| 023 | EDG | ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ของ Order เติมยาในหน้าของเภสัช | รายการยา จ2 ของรอบเติมยา (Refill) แสดง Icon เอกสาร จ2 |
| 024 | EDG | ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะยกเลิก | รายการยา จ2 ในแท็บยกเลิกใบยา แสดง Icon เอกสาร จ2 |
| 025 | EDG | ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ในหน้า Physician Order ของ IPD | Icon แสดงที่ยา จ2 · ยาที่ไม่ใช่ จ2 ไม่แสดง |
| 026 | EDG | ทดสอบกด Icon เอกสาร จ2 ในหน้า Physician Order ของ IPD | แสดงรายการเอกสารที่ผูกกับยานั้นให้เลือกพิมพ์ |
| 027 | EDG | บันทึกและส่งคำสั่งยา จ2 ของ IPD ได้ตามปกติ | ส่งคำสั่งยา IPD สำเร็จ ไม่ถูก Block |
| 028 | EDG | ตรวจสอบ Icon เอกสาร จ2 แสดงในหน้าสร้างใบยาของ IPD | รายการยา จ2 ในหน้าสร้างใบยา IPD แสดง Icon เอกสาร จ2 |
| 029 | EDG | บันทึกสร้างใบยา IPD ที่มียา จ2 ได้ตามปกติ | สร้างใบยา IPD สำเร็จ ไม่ถูก Block · ไปอยู่แท็บใบยารอจัด |
| 030 | EDG | ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยารอจัดของ IPD | รายการยา จ2 ในใบยารอจัด IPD แสดง Icon เอกสาร จ2 |
| 031 | EDG | ทดสอบกด Icon เอกสาร จ2 ที่ใบยารอจัดของ IPD | เปิดเมนูเอกสารใน Left Panel ของผู้ป่วยรายนั้น |

## ก่อนรันต้องรู้

- **ข้อมูลยา จ2 (Blocker ที่ต้องเช็คก่อน):** การ์ดให้ยาตัวอย่าง `MED0000247` liposomal AMPHOTERICIN B 50 MG (UC) · คอมเมนต์ Dev 9 ธ.ค. บอกว่า **SBH Dev ยังไม่มียาที่ติด flag จ2** (ทดสอบด้วยการจำลองใน browser) → ก่อนรันต้องเช็คว่า MED0000247 ติด flag จ2 แล้วบน SBH Dev / SBH Prod (ฟิลด์ที่ Dev อ้าง: เอกสารประกอบยาจาก NLEM · ข้อมูลชุดเดียวกับ `SBH-1183`) · ถ้ายังไม่ติด QA จะทดสอบไม่ได้ (ไม่จำลองใน browser เอง)
- หน้า Order (OPD): สวิตช์ **"ขยาย" อยู่ในหัวคอลัมน์** ของตารางยา · **สวิตช์ตัวแรกของหน้า = "ดูรวม V1/V2" ห้ามกด**
- ห้องยา OPD: แอป `ห้องยา` → เลือกห้องยา + ช่องบริการ → "จัดรายการสั่งยา" แท็บ Order รอยืนยัน · ใบยารอจัด · ใบยาจัดแล้ว · ใบรอจ่าย · จ่ายยาแล้ว · ยกเลิกใบยา · ยาไปรษณีย์ · Order เติมยา · ออเดอร์อายุรกรรม (MED) ไปที่ห้องยาชั้น 1
- ใช้ผู้ป่วย OPD 1 ราย เดินตามสถานะได้ต่อเนื่อง: 001–005 (แพทย์) → 006–017 (เภสัช) · 024 ใช้ใบยาใบที่ 2 ที่ยกเลิก
- IPD (025–031 เดินต่อเนื่อง): ใช้ผู้ป่วย Admit ที่มี ward encounter (คอมเมนต์ Dev: AN ที่ไม่มี ward encounter บันทึกยาใหม่ไม่ได้ — ไม่เกี่ยวกับการ์ดนี้)
- คอมเมนต์ Dev พบรหัสยาต่างกันแค่ตัวพิมพ์ (med0000006 / MED0000006) ถูกจับคู่ผิดในหน้าสร้างใบยา IPD — ไม่ใช้ med0000006 เป็นข้อมูลทดสอบ

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

Expected behavior
1. ตำแหน่ง Icon ในหน้า Order มุมมองไม่ขยาย / หน้าเภสัช — การ์ดเขียน "[ข้อเสนอ] คอลัมน์ Alert [ต้องถาม: PO]" ยังไม่สรุป · TC ตรวจแค่ "แสดงที่รายการยานั้น"
2. เลขใน tooltip = จำนวนเอกสารที่ต้องทำ — เมื่อกรอก / Upload เอกสารครบแล้ว เลขต้องลดลง หรือ Icon ต้องหายไหม การ์ดไม่ระบุ
3. "ทุกหน้าของเภสัช" — การ์ดยกตัวอย่างแค่ สร้างใบยา / คิว / จัดยา / จ่ายยา · แท็บ **ยาไปรษณีย์**, หน้า **คืนยา**, รายการ **DUE / PA**, ตาราง **Continue** ของหน้าสร้างใบยา IPD ต้องแสดงด้วยไหม (Dev บอกยังไม่ได้ทดสอบมือ มีแค่ unit test)
4. กด Icon หน้าเภสัช แล้วผู้ป่วยยังไม่มีเอกสารใน Left Panel — ต้องแสดงอะไร การ์ดไม่ระบุ

Edge cases
5. ยา จ2 ที่มีเอกสารผูกมากกว่า 1 ใบ — หน้า Order แสดงรายการให้เลือกพิมพ์ครบทุกใบ · tooltip แสดง (2) — ไม่มียาตัวอย่างในการ์ด
6. Tooltip ภาษาอังกฤษ "Medication document (1)" — Dev ทดสอบไว้ แต่การ์ดไม่ได้ระบุ

Permission / role
7. role ที่เห็น Icon — การ์ดพูดถึงแพทย์ / เภสัช · พยาบาลที่ดูหน้า Order ต้องเห็นด้วยไหม

---

# EXE — SBH-4573

## EXE - CT - V2.10.0  (parent: SBH-4573)

Status: Ready for Testing · Labels: Pharmacy validate, 🍄 Improvement, VERSION 2.10.0, SBH - UAT D4 Pharmacy, Improvement for golive - SBH + QA Module : Pharmacy + QA Sub-module / Feature : Prescription + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: Pharmacy / CPOE — Icon เอกสาร จ2 (หน้า Order + หน้าของเภสัช)
- Requirement ที่อ้างอิง: SBH-4573 — [Pharmacy][CPOE][จ2] แสดง Icon เอกสาร จ2 ที่ทุกหน้าของเภสัช และหน้า Order มุมมองไม่ขยาย
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- แสดง Icon เอกสาร จ2 + tooltip ที่หน้า Order มุมมองไม่ขยาย และทุกหน้า / ทุกสถานะของเภสัช
- ผลการกด Icon: หน้า Order เลือกเอกสารพิมพ์ · หน้าเภสัชเปิดเมนูเอกสารใน Left Panel
- รายการจาก Remed / Refill และ IPD
- ยาที่ไม่ใช่ จ2 ไม่แสดง Icon · Icon ไม่ Block การทำงาน

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

# Scenario และ Test Case

## TS-SBH-4573-HPY - แสดงและใช้งาน Icon เอกสาร จ2 ที่หน้า Order และหน้าของเภสัช

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4573-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Pharmacy / CPOE
- Requirement ที่อ้างอิง: SBH-4573 — [Pharmacy][CPOE][จ2] แสดง Icon เอกสาร จ2 ที่ทุกหน้าของเภสัช และหน้า Order มุมมองไม่ขยาย

วัตถุประสงค์
- ยืนยันว่ายา จ2 แสดง Icon เอกสาร + tooltip ที่หน้า Order มุมมองไม่ขยายและทุกสถานะใบยาของเภสัช กด Icon แล้วได้ผลตามหน้า และไม่ Block การสั่ง / สร้าง / จัด / จ่ายยา

ขอบเขต Requirement
- AC 1 · AC 2 · AC 4 · AC 5 · AC 6 · AC 8

ความเสี่ยง
- เภสัชไม่รู้ว่ายาต้องมีเอกสาร จ2 จ่ายยาโดยไม่มีเอกสารประกอบการสั่งยา

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4573-001 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ในหน้า Order มุมมองไม่ขยาย

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ยา MED0000247 ติด flag เอกสาร จ2 · ผู้ป่วย OPD มี Visit เปิดอยู่
2. Login ด้วย user แพทย์ > เปิดผู้ป่วย > หน้า Order > Medication
3. เพิ่มยา MED0000247 liposomal AMPHOTERICIN B 50 MG (UC) ลงรายการ
4. ปิดสวิตช์ "ขยาย" ในหัวคอลัมน์ (มุมมองไม่ขยาย)

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1
```

### TC-SBH-4573-002 - ตรวจสอบ tooltip ของ Icon เอกสาร จ2 ในหน้า Order มุมมองไม่ขยาย

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-002
Case Type: Happy
Test Type: UIUX

## Test Step
1. Precondition: ทำ TC-001 แล้ว (มุมมองไม่ขยาย มี Icon ที่ยา MED0000247)
2. วางเมาส์ (Hover) ที่ Icon เอกสาร จ2

## Expected Result
แสดง tooltip "เอกสารประกอบยา (1)" — เลขในวงเล็บตามจำนวนเอกสารที่ต้องทำของยานั้น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

### TC-SBH-4573-003 - ทดสอบกด Icon เอกสาร จ2 ในหน้า Order มุมมองไม่ขยาย

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-001 แล้ว (มุมมองไม่ขยาย มี Icon ที่ยา MED0000247)
2. กด Icon เอกสาร จ2

## Expected Result
แสดงรายการเอกสารที่ผูกไว้กับยา MED0000247 ให้เลือกพิมพ์ (เหมือนมุมมองขยาย)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5
```

### TC-SBH-4573-004 - ทดสอบกด Icon เอกสาร จ2 ในหน้า Order มุมมองขยาย

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-001 แล้ว
2. เปิดสวิตช์ "ขยาย" ในหัวคอลัมน์ (มุมมองขยาย)
3. กด Icon เอกสาร จ2 ในคอลัมน์ "เอกสาร" ของยา MED0000247

## Expected Result
แสดงรายการเอกสารที่ผูกไว้กับยา MED0000247 ให้เลือกพิมพ์ (ทำงานเหมือนเดิม)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5
```

### TC-SBH-4573-005 - บันทึกและส่งคำสั่งยา จ2 ได้ตามปกติเมื่อมี Icon เอกสาร จ2

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-001 แล้ว (ยา MED0000247 อยู่ในรายการ มี Icon)
2. กรอกวิธีใช้ / จำนวนให้ครบ
3. กดบันทึก แล้วส่งคำสั่ง

## Expected Result
ส่งคำสั่งยาสำเร็จ ไม่ถูก Block (แจ้งเตือนเอกสาร จ2 ตอนส่งคำสั่งเป็นของ SBH-1183 ไม่ตรวจในข้อนี้)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8
```

### TC-SBH-4573-006 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ในหน้ารับออเดอร์ของเภสัช

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-005 แล้ว (ส่งคำสั่งยา MED0000247 แล้ว)
2. Login ด้วย user เภสัช > แอป ห้องยา > เลือกห้องยา + ช่องบริการ
3. จัดรายการสั่งยา > แท็บ Order รอยืนยัน > คลิกแถวของผู้ป่วย (หน้ารับออเดอร์)

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-4573-007 - ตรวจสอบ tooltip ของ Icon เอกสาร จ2 ในหน้ารับออเดอร์ของเภสัช

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-007
Case Type: Happy
Test Type: UIUX

## Test Step
1. Precondition: ทำ TC-006 แล้ว (อยู่หน้ารับออเดอร์)
2. วางเมาส์ (Hover) ที่ Icon เอกสาร จ2 ของยา MED0000247

## Expected Result
แสดง tooltip "เอกสารประกอบยา (1)" เหมือนหน้า Order

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4
```

### TC-SBH-4573-008 - ทดสอบกด Icon เอกสาร จ2 ในหน้ารับออเดอร์ของเภสัช

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-006 แล้ว (อยู่หน้ารับออเดอร์)
2. กด Icon เอกสาร จ2 ของยา MED0000247

## Expected Result
ระบบเปิดเมนูเอกสารใน Left Panel ของผู้ป่วยรายนั้น (เภสัชดูได้ว่า Upload / กรอกเอกสารแล้วหรือยัง)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6
```

### TC-SBH-4573-009 - ตรวจสอบไม่มีข้อความแจ้งเตือนเด้งขึ้นเมื่อเภสัชเปิดใบยาที่มียา จ2

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-005 แล้ว (ส่งคำสั่งยา MED0000247 แล้ว)
2. Login ด้วย user เภสัช > แอป ห้องยา > จัดรายการสั่งยา > แท็บ Order รอยืนยัน
3. คลิกแถวของผู้ป่วยเพื่อเปิดหน้ารับออเดอร์

## Expected Result
เปิดหน้ารับออเดอร์ได้ ไม่มี popup / ข้อความแจ้งเตือนเรื่องเอกสาร จ2 เด้งขึ้น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8
```

### TC-SBH-4573-010 - ตรวจสอบ Icon เอกสาร จ2 แสดงในหน้าสร้างใบยา

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-006 แล้ว (อยู่หน้ารับออเดอร์ ก่อนกดสร้างใบยา)
2. ดูตารางรายการยาที่จะสร้างใบยา (คอลัมน์ Alert / ท้ายชื่อยา)

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2 (ภาพ As-is ในการ์ด = ยังไม่มี)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-4573-011 - บันทึกสร้างใบยาที่มียา จ2 ได้ตามปกติ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-010 แล้ว
2. กด "สร้างใบยา"

## Expected Result
สร้างใบยาสำเร็จ ("ยืนยันการตรวจสอบสำเร็จ") ไม่ถูก Block · ใบยาไปอยู่แท็บใบยารอจัด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8
```

### TC-SBH-4573-012 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะรอจัด

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-011 แล้ว (สร้างใบยาแล้ว)
2. จัดรายการสั่งยา > แท็บ ใบยารอจัด > เปิดใบยาของผู้ป่วย

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-4573-013 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะจัดแล้ว

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-013
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-014 แล้ว (จัดยาแล้ว)
2. จัดรายการสั่งยา > แท็บ ใบยาจัดแล้ว > เปิดใบยาของผู้ป่วย

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 · รันหลัง TC-014
```

### TC-SBH-4573-014 - บันทึกจัดยาใบยาที่มียา จ2 ได้ตามปกติ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-014
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-012 แล้ว (ใบยาอยู่แท็บใบยารอจัด)
2. เปิดใบยา > กดจัดยา / ยืนยันจัดยา

## Expected Result
จัดยาสำเร็จ ไม่ถูก Block · ใบยาย้ายไปแท็บใบยาจัดแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8
```

### TC-SBH-4573-015 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะรอจ่าย

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-015
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-013 แล้ว · ใบยาเดินถึงแท็บใบรอจ่าย (ชำระเงิน / ตรวจสอบตาม Flow ห้องยา)
2. จัดรายการสั่งยา > แท็บ ใบรอจ่าย > เปิดใบยาของผู้ป่วย

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

### TC-SBH-4573-016 - บันทึกจ่ายยาใบยาที่มียา จ2 ได้ตามปกติ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-016
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-015 แล้ว (ใบยาอยู่แท็บใบรอจ่าย)
2. เปิดใบยา > กดจ่ายยา

## Expected Result
จ่ายยาสำเร็จ ไม่ถูก Block · ใบยาย้ายไปแท็บจ่ายยาแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8
```

### TC-SBH-4573-017 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะจ่ายยาแล้ว

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-017
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-016 แล้ว (จ่ายยาแล้ว)
2. จัดรายการสั่งยา > แท็บ จ่ายยาแล้ว > เปิดใบยาของผู้ป่วย

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2
```

## TS-SBH-4573-UHP - ไม่แสดง Icon เอกสาร จ2 ที่ยาที่ไม่ต้องมีเอกสาร

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4573-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Pharmacy / CPOE
- Requirement ที่อ้างอิง: SBH-4573 — [Pharmacy][CPOE][จ2] แสดง Icon เอกสาร จ2 ที่ทุกหน้าของเภสัช และหน้า Order มุมมองไม่ขยาย

วัตถุประสงค์
- ยืนยันว่ายาที่ไม่ต้องมีเอกสาร จ2 ไม่แสดง Icon ทั้งหน้า Order และหน้าของเภสัช

ขอบเขต Requirement
- AC 7 · Business Rule 7

ความเสี่ยง
- Icon ขึ้นกับยาทุกตัว ทำให้เภสัชแยกยา จ2 ไม่ได้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4573-018 - ตรวจสอบไม่แสดง Icon เอกสาร จ2 ที่ยาที่ไม่ต้องมีเอกสาร จ2 ในหน้า Order

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-018
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ · ยาทดสอบ 1 รายการที่ไม่ต้องมีเอกสาร จ2
2. Login ด้วย user แพทย์ > หน้า Order > Medication > เพิ่มยาที่ไม่ใช่ จ2
3. ดูรายการยาทั้งมุมมองไม่ขยาย และเปิดสวิตช์ "ขยาย"

## Expected Result
ยาที่ไม่ใช่ จ2 ไม่แสดง Icon เอกสาร จ2 ทั้งมุมมองไม่ขยายและมุมมองขยาย

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7
```

### TC-SBH-4573-019 - ตรวจสอบไม่แสดง Icon เอกสาร จ2 ที่ยาที่ไม่ต้องมีเอกสาร จ2 ในหน้าของเภสัช

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-019
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-018 แล้ว และส่งคำสั่งยาที่ไม่ใช่ จ2 แล้ว
2. Login ด้วย user เภสัช > แอป ห้องยา > Order รอยืนยัน > เปิดหน้ารับออเดอร์ของผู้ป่วย > สร้างใบยา
3. ดูรายการยาในหน้ารับออเดอร์ และแท็บใบยารอจัด

## Expected Result
ยาที่ไม่ใช่ จ2 ไม่แสดง Icon เอกสาร จ2 ทั้งหน้ารับออเดอร์และใบยารอจัด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7
```

## TS-SBH-4573-EDG - แสดง Icon เอกสาร จ2 ในใบยาหลายรายการ Remed / Refill / ยกเลิก และ IPD

Status: Ready for Testing · Labels: requirement labels + QA Module + QA Sub-module / Feature + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4573-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Pharmacy / CPOE
- Requirement ที่อ้างอิง: SBH-4573 — [Pharmacy][CPOE][จ2] แสดง Icon เอกสาร จ2 ที่ทุกหน้าของเภสัช และหน้า Order มุมมองไม่ขยาย

วัตถุประสงค์
- ยืนยันว่า Icon แสดงถูกแถวในใบยาหลายรายการ และแสดง / ใช้งานได้กับยา จ2 ที่มาจาก Remed / Refill ใบยาที่ยกเลิก และ IPD โดยไม่ Block การทำงานของ IPD

ขอบเขต Requirement
- AC 2 (ทุกสถานะ) · AC 3 · AC 5 / AC 6 / AC 8 (ฝั่ง IPD) · AC 7 (ใบยาหลายรายการ)

ความเสี่ยง
- รายการที่สร้างผ่านช่องทางอื่น (Remed / Refill / IPD) ไม่ได้ดึงข้อมูล flag จ2 ทำให้ Icon หาย หรือกด Icon แล้วไม่ทำงาน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-4573-020 - ตรวจสอบใบยาที่มียาหลายรายการแสดง Icon เอกสาร จ2 เฉพาะรายการยา จ2

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-020
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่
2. แพทย์สั่งยา MED0000247 (จ2) + ยาที่ไม่ใช่ จ2 อีก 1 รายการ ในคำสั่งเดียวกัน > ส่งคำสั่ง
3. ดูรายการในหน้า Order มุมมองไม่ขยาย
4. เภสัชเปิดหน้ารับออเดอร์ของผู้ป่วย ดูรายการยา

## Expected Result
Icon เอกสาร จ2 แสดงเฉพาะแถว MED0000247 · แถวยาที่ไม่ใช่ จ2 ไม่แสดง Icon (ทั้งหน้า Order และหน้ารับออเดอร์)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7
```

### TC-SBH-4573-021 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ที่สั่งด้วย Remed ในหน้า Order

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-021
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมีประวัติสั่งยา MED0000247 ใน Visit ก่อน · มี Visit ใหม่เปิดอยู่
2. Login ด้วย user แพทย์ > หน้า Order > Medication > Remed ยา MED0000247 จาก Visit ก่อน
3. ดูรายการยาในมุมมองไม่ขยาย

## Expected Result
รายการยา MED0000247 ที่มาจาก Remed แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-4573-022 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ที่ Remed ในหน้าของเภสัช

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-022
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-021 แล้ว และส่งคำสั่งแล้ว
2. Login ด้วย user เภสัช > แอป ห้องยา > Order รอยืนยัน > เปิดหน้ารับออเดอร์ของผู้ป่วย

## Expected Result
รายการยา MED0000247 ที่มาจาก Remed แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-4573-023 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ของ Order เติมยาในหน้าของเภสัช

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-023
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: แพทย์สั่งยา MED0000247 แบบมีรอบเติมยา (Refill) และเภสัชสร้างใบยารอบแรกแล้ว
2. Login ด้วย user เภสัช > แอป ห้องยา > จัดรายการสั่งยา > แท็บ Order เติมยา (ขยายช่วงวันที่ถึงวันนัดเติม)
3. ค้น HN ของผู้ป่วย > เลือกรอบเติมยา > นำไปสร้างใบยา

## Expected Result
รายการยา MED0000247 ของรอบเติมยาแสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-4573-024 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยาสถานะยกเลิก

Status: Not Run · Priority: Low · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-024
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: มีใบยา OPD ที่มียา MED0000247 และยกเลิกใบยาแล้ว
2. Login ด้วย user เภสัช > แอป ห้องยา > จัดรายการสั่งยา > แท็บ ยกเลิกใบยา > เปิดใบยาของผู้ป่วย

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 (ทุกสถานะใบยา) · เทคนิค: State Transition — สถานะปลายทางยกเลิก
```

### TC-SBH-4573-025 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่รายการยา จ2 ในหน้า Physician Order ของ IPD

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-025
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย Admit (มี AN + ward encounter)
2. Login ด้วย user แพทย์ > เปิดผู้ป่วย IPD > Physician Order > เพิ่มยา MED0000247 (One Day) ร่วมกับยาที่ไม่ใช่ จ2 1 รายการ
3. ดูรายการยาในตะกร้า

## Expected Result
Icon เอกสาร จ2 แสดงที่ยา MED0000247 · ยาที่ไม่ใช่ จ2 ไม่แสดง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-4573-026 - ทดสอบกด Icon เอกสาร จ2 ในหน้า Physician Order ของ IPD

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-026
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-025 แล้ว (ตะกร้ามียา MED0000247 มี Icon)
2. กด Icon เอกสาร จ2 ของยา MED0000247

## Expected Result
แสดงรายการเอกสารที่ผูกไว้กับยา MED0000247 ให้เลือกพิมพ์ (เหมือนหน้า Order ของ OPD)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5
```

### TC-SBH-4573-027 - บันทึกและส่งคำสั่งยา จ2 ของ IPD ได้ตามปกติ

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-027
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-025 แล้ว (ตะกร้ามียา MED0000247 มี Icon)
2. กรอกวิธีใช้ / จำนวนให้ครบ
3. กดบันทึก แล้วส่งคำสั่ง

## Expected Result
ส่งคำสั่งยา IPD สำเร็จ ไม่ถูก Block

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8
```

### TC-SBH-4573-028 - ตรวจสอบ Icon เอกสาร จ2 แสดงในหน้าสร้างใบยาของ IPD

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-028
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-027 แล้ว (ส่งคำสั่ง IPD แล้ว)
2. Login ด้วย user เภสัช > แอป ห้องยา (IPD) > เปิดรายการคำสั่งของผู้ป่วย > หน้าสร้างใบยา ตาราง One day

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-4573-029 - บันทึกสร้างใบยา IPD ที่มียา จ2 ได้ตามปกติ

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-029
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-028 แล้ว (อยู่หน้าสร้างใบยา IPD)
2. เลือกรายการยา MED0000247 > กดสร้างใบยา

## Expected Result
สร้างใบยา IPD สำเร็จ ไม่ถูก Block · ใบยาไปอยู่แท็บใบยารอจัด

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8
```

### TC-SBH-4573-030 - ตรวจสอบ Icon เอกสาร จ2 แสดงที่ใบยารอจัดของ IPD

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-030
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-029 แล้ว (สร้างใบยา IPD แล้ว)
2. แอป ห้องยา (IPD) > แท็บใบยารอจัด > เปิดใบยาของผู้ป่วย

## Expected Result
รายการยา MED0000247 แสดง Icon เอกสาร จ2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3
```

### TC-SBH-4573-031 - ทดสอบกด Icon เอกสาร จ2 ที่ใบยารอจัดของ IPD

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-4573-031
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ทำ TC-030 แล้ว (เปิดใบยารอจัด IPD อยู่)
2. กด Icon เอกสาร จ2 ของยา MED0000247

## Expected Result
ระบบเปิดเมนูเอกสารใน Left Panel ของผู้ป่วยรายนั้น

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6
```
