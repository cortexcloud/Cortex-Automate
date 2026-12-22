# Draft Test Structure — SBH-2793 [EMR] [Activity] ปรับปรุงการบันทึกข้อมูลการทำหัตถการ/Activity

> สถานะ: **สร้างใน Linear แล้ว 29 ใบ** (4 ธ.ค. 2026 · ผู้ใช้ตอบ "สร้างได้") — EXE SBH-4667 · HPY SBH-4668 · UHP SBH-4669 · EDG SBH-4670 · TC 001–025 = SBH-4671–4695 · สร้างด้วยบัญชี Neranchara · Assignee Suchat
> - ยึด Acceptance Criteria 14 ข้อของการ์ดเป็นหลัก (ผู้ใช้สั่ง) · 1 TC = 1 พฤติกรรม · ใส่เฉพาะข้อที่จะทดสอบจริง
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 25 = **29 ใบ** (HPY 13 · UHP 3 · EDG 9)
> - การ์ดมีชุด QA อีกชุดอยู่แล้ว: `SBH-4633` ของ Anirut (Aof) — ตาราง 12 TC ในใบเดียว (รวมหลาย AC ต่อข้อ) รันบน SBH แล้ว 3 ธ.ค. · ชุดนี้ไม่แก้ `SBH-4633`
> - ข้อที่มาจากคอมเมนต์ผู้พัฒนา (ไม่อยู่ใน AC) ไม่ทำเป็น TC — ดูหัวข้อ "ข้อที่ไม่ใส่"
> - ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972
> - Run Type CT (การ์ดผูก Cycle) · Version V2.10.0 (label `VERSION 2.10.0`) · Assignee: Suchat · Project: UAT#2 OPD EMR CPOE · Priority การ์ดแม่ Urgent
> - **ผู้ใช้ยืนยันแล้ว:** Env SBH Dev / SBH Prod · QA Module : Activity · QA Sub-module / Feature : EMR · สร้างด้วยบัญชี Neranchara (assign Suchat)
> - ยังไม่ได้สำรวจหน้าจอจริง — ชื่อปุ่ม / Tab ในขั้นตอนอิงจากการ์ดและคอมเมนต์

Requirement: SBH-2793 — [EMR] [Activity] ปรับปรุงการบันทึกข้อมูลการทำหัตถการ/Activity
URL: https://linear.app/cortexcloud/issue/SBH-2793
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Urgent · State: Testing
Assignee: Suchat Chancherngsilapakul · สร้างโดย Chalermrat (Bess) · Labels: VERSION 2.10.0, 🍄 Improvement, For OPD Biz Sim - SBH
การ์ดย่อยของผู้พัฒนา (Done ทั้งหมด): SBH-3833 (Modal / ทำแล้ว / ลบ order / ส่งไป) · SBH-3834 (Left panel อ่านอย่างเดียว) · SBH-3835 (Filter by Clinic) · SBH-3836 (ห้องหัตถการรวม)
การ์ดที่เกี่ยวข้อง: SBH-2948 (ใบนำทาง) · SBH-2328 (บั๊ก Modal Left panel)

## AC → TC

| AC | BR | Expected ตามการ์ด | TC |
|---|---|---|---|
| 1 | 1 | Left panel แสดงเฉพาะ Order ที่ Sign แล้ว Order ที่ยังไม่ Sign ไม่แสดง | 001 · 014 |
| 2 | 1 | Left panel ไม่มีช่องทางบันทึก / แก้ Modal ทุกสถานะของ Task | 015 |
| 3 | 3 | บันทึก / แก้ Modal ใน App แล้ว Left panel แสดงค่าล่าสุด 4 field | 003 · 004 |
| 4 | 2, 11 | รอ Check-in บันทึก Modal ไม่ได้ · หลัง Check-in บันทึกได้ | 016 · 002 |
| 5 | 9 | บันทึก / แก้ Modal แล้วสถานะ Task และรายการไม่เปลี่ยน | 005 · 006 |
| 6 | 12 | Task ทำแล้ว ยังแก้ Modal ได้ และค่าที่แก้แสดงที่ Left panel | 017 · 018 |
| 7 | 13 | เลือกผู้ทำหัตถการเป็นคนอื่นได้ · App คอลัมน์ "ผู้ทำ" และ Left panel แสดงชื่อที่เลือก | 007 · 008 |
| 8 | 14 | 2 รายการ บันทึก A แล้ว Modal B ยังว่าง และบันทึกแยกได้ | 019 · 020 |
| 9 | 7 | หน้า "เลือกห้องหัตถการ" มี "ห้องหัตถการรวม" | 009 |
| 10 | 4 | 3 รายการ (ห้อง A / ห้อง B / ไม่ระบุ) แสดงในห้องหัตถการรวมทั้งหมด | 010 · 021 |
| 11 | 5 | Filter by Clinic = X แสดงเฉพาะ Task จาก Encounter คลินิก X | 011 |
| 12 | 6 | สั่งหัตถการไม่เลือก "ส่งไป" แล้วส่งคำสั่งได้ | 012 |
| 13 | 8 | ลบ Order ได้ก่อน / หลังทำแล้ว → Tab ยกเลิก · charge ยกเลิก · ดู Modal เดิมได้ | 013 · 023 · 024 · 025 |
| 14 | 10 | บันทึก Modal ได้แม้ Order ไม่ระบุ "ส่งไป" | 022 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดงรายการหัตถการที่ Order Sign แล้วในเมนูหัตถการของ Left panel | รายการหัตถการที่ Sign แล้วแสดงในเมนูหัตถการของ Left panel |
| 002 | HPY | บันทึก Modal บันทึกหัตถการใน App หัตถการหลัง Check-in | บันทึก Modal สำเร็จ ข้อมูลที่กรอกถูกเก็บไว้เมื่อเปิด Modal อีกครั้ง |
| 003 | HPY | แสดงข้อมูลที่บันทึกจาก Modal ใน App ครบ 4 field ที่ Left panel | Left panel แสดง วันที่ทำหัตถการ · เวลาทำหัตถการ · ผู้ทำหัตถการ · Treatment note ตรงกับที่บันทึกใน App |
| 004 | HPY | แสดงค่าล่าสุดที่ Left panel หลังแก้ Modal ใน App | Left panel แสดงค่าใหม่ของทั้ง 4 field · ไม่แสดงค่าเดิม |
| 005 | HPY | ตรวจสอบสถานะ Task และสถานะรายการไม่เปลี่ยนหลังบันทึก Modal | Task ยังอยู่ Tab กำลังดำเนินการ · สถานะรายการเหมือนก่อนบันทึก |
| 006 | HPY | ตรวจสอบสถานะ Task และสถานะรายการไม่เปลี่ยนหลังแก้ Modal | Task ยังอยู่ Tab กำลังดำเนินการ · สถานะรายการเหมือนก่อนแก้ |
| 007 | HPY | แสดงชื่อผู้ทำหัตถการที่เลือกเป็นคนอื่นในคอลัมน์ผู้ทำของ App หัตถการ | เลือกผู้ทำหัตถการที่ไม่ใช่ User ที่ Log-in ได้ · คอลัมน์ "ผู้ทำ" แสดงชื่อที่เลือก |
| 008 | HPY | แสดงชื่อผู้ทำหัตถการที่เลือกเป็นคนอื่นที่ Left panel | Left panel แสดงผู้ทำหัตถการเป็นชื่อที่เลือก ไม่ใช่ชื่อ User ที่ Log-in |
| 009 | HPY | แสดงห้องหัตถการรวมในหน้าเลือกห้องหัตถการ | หน้า "เลือกห้องหัตถการ" มี "ห้องหัตถการรวม" · เลือกแล้วเข้าหน้ารายการงานหัตถการของห้องหัตถการรวมได้ |
| 010 | HPY | แสดง Task ที่ส่งไปห้องต่างกันในห้องหัตถการรวม | Task ที่ส่งไปห้อง A และห้อง B แสดงในห้องหัตถการรวมครบทั้ง 2 รายการ |
| 011 | HPY | กรอง Task ตามคลินิกของ Encounter ที่สั่งด้วย Filter by Clinic | แสดงเฉพาะ Task ที่สั่งจาก Encounter ของคลินิก X · ไม่แสดง Task ของคลินิก Y |
| 012 | HPY | ส่งคำสั่งหัตถการใน CPOE โดยไม่เลือกส่งไป | ส่งคำสั่งสำเร็จ ไม่มีข้อความให้กรอก "ส่งไป" · รายการหัตถการแสดงในรายการคำสั่ง |
| 013 | HPY | ลบ Order หัตถการที่บันทึก Modal แล้วก่อน Task เป็นทำแล้ว | ลบ Order สำเร็จ · Task ย้ายไป Tab ยกเลิกใน App หัตถการ |
| 014 | UHP | ไม่แสดงรายการหัตถการที่ Order ยังไม่ Sign ใน Left panel | รายการหัตถการที่ยังไม่ Sign ไม่แสดงในเมนูหัตถการของ Left panel |
| 015 | UHP | ตรวจสอบ Left panel ไม่มีช่องทางบันทึกหรือแก้ Modal ในทุกสถานะของ Task | ทุกสถานะ (รอ Check-in · กำลังดำเนินการ · ทำแล้ว) ไม่มีปุ่ม / ช่องทางเปิด Modal บันทึกหรือแก้ไข |
| 016 | UHP | บันทึก Modal ใน App หัตถการไม่ได้เมื่อ Task รอ Check-in | Task ที่รอ Check-in เปิดบันทึก Modal ไม่ได้ (ไม่มีปุ่มหรือปุ่มกดไม่ได้) |
| 017 | EDG | แก้ Modal บันทึกหัตถการเมื่อ Task เป็นทำแล้ว | แก้ไขและบันทึก Modal สำเร็จ · Task ยังอยู่ Tab ทำแล้ว |
| 018 | EDG | แสดงค่าที่แก้หลัง Task เป็นทำแล้วที่ Left panel | Left panel แสดงค่าใหม่ของทั้ง 4 field ตามที่แก้ |
| 019 | EDG | ตรวจสอบ Modal ของรายการ B ยังว่างหลังบันทึก Modal รายการ A | Modal ของรายการ B ยังว่างทุก field |
| 020 | EDG | บันทึก Modal ของรายการ B แยกจากรายการ A | บันทึก Modal รายการ B สำเร็จ · ค่าของรายการ A ยังเป็นค่าเดิม |
| 021 | EDG | แสดง Task ที่ไม่ระบุส่งไปในห้องหัตถการรวม | Task ที่ไม่ระบุ "ส่งไป" แสดงในห้องหัตถการรวม |
| 022 | EDG | บันทึก Modal บันทึกหัตถการของ Order ที่ไม่ระบุส่งไป | บันทึก Modal สำเร็จ |
| 023 | EDG | ลบ Order หัตถการหลัง Task เป็นทำแล้ว | ลบ Order สำเร็จ · Task ย้ายไป Tab ยกเลิกใน App หัตถการ |
| 024 | EDG | ยกเลิกค่าใช้จ่ายของรายการเมื่อลบ Order หัตถการที่ทำแล้ว | ค่าใช้จ่ายของรายการที่ลบถูกยกเลิก ไม่อยู่ในยอดที่ต้องชำระ |
| 025 | EDG | เปิดดูข้อมูล Modal เดิมของรายการที่ลบ Order แล้วใน Tab ยกเลิก | เปิดดู Modal ได้ · แสดง 4 field ตามค่าที่บันทึกไว้ก่อนลบ |

## ก่อนรันต้องรู้

- ผลของชุด `SBH-4633` (รันบน SBH 3 ธ.ค.) ที่เกี่ยวกับชุดนี้: ไม่มี Filter by Clinic (→ TC-011) · Modal ไม่มีช่องผู้ทำหัตถการ (→ TC-007 / 008) · บันทึก Modal ได้ตอนรอ Check-in และสถานะเปลี่ยนเป็นทำแล้วเอง (→ TC-005 / 016) · Tab ทำแล้วไม่มีปุ่มแก้ Modal (→ TC-017) · ลบ Order ที่ทำแล้วได้ 400 (→ TC-023) — ยังไม่ได้ตรวจว่ามีการ์ดบั๊กของข้อเหล่านี้แล้วหรือยัง
- คอมเมนต์ผู้พัฒนาข้อ 6: Order ที่ไม่ระบุ "ส่งไป" ต้องกำหนดห้องใน App ก่อนจึงจะ Check-in ได้ → TC-022 ใส่ขั้นกำหนดห้องไว้แล้ว
- คอมเมนต์ข้อ 10: ลบ Order ไม่ได้ถ้ามีใบแจ้งหนี้แล้ว → TC-013 / 023 / 024 / 025 ต้องใช้รายการที่ยังไม่ออกใบแจ้งหนี้
- คอมเมนต์ข้อ 11: ค่าใช้จ่ายสร้างตอน Check-in → TC-024 ต้องดูค่าใช้จ่ายก่อนลบด้วยว่ามีรายการอยู่จริง
- ต้องมี User 2 คนขึ้นไปในระบบ (TC-007 / 008) · คลินิก 2 คลินิกที่มีผู้ป่วยสั่งหัตถการ (TC-011) · ห้องหัตถการ 2 ห้อง (TC-010)
- หน้าดูค่าใช้จ่ายใน TC-024 ยังไม่ได้สำรวจ (Cashier หรือหน้ารายการค่าใช้จ่ายของ Visit)

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- Left panel ต้องแสดงรายการที่ถูกลบ Order (ยกเลิก) หรือไม่ และแสดงอย่างไร
- Left panel แสดงอะไรเมื่อรายการยังไม่เคยบันทึก Modal
- Task สถานะ "พักไว้" บันทึก / แก้ Modal ได้หรือไม่ (BR11 / 12 พูดถึงแค่หลัง Check-in และทำแล้ว)
- Filter by Clinic เลือกได้หลายคลินิกหรือไม่ · ค่าเริ่มต้นเป็นอะไร

**validation**
- Data Fields กำหนด Required = Y 3 field (วันที่ · เวลา · ผู้ทำหัตถการ) แต่ไม่มี AC ว่าเว้นว่างแล้วต้องแสดงอะไร
- วันเวลาในอนาคต: ผู้พัฒนาตัดสินใจเองว่าบันทึกไม่ได้ (คอมเมนต์ข้อ 1) รอ BA ยืนยัน
- ผู้ทำหัตถการเลือกได้จาก User ทุกคน หรือเฉพาะบาง role (คอมเมนต์ข้อ 2 = ทุกคนที่มี user)

**error handling**
- ลบ Order ที่ออกใบแจ้งหนี้แล้ว: ผู้พัฒนาให้ลบไม่ได้ (คอมเมนต์ข้อ 10) แต่ BR8 เขียนว่า "ลบได้ทุกสถานะ" — ต้องแสดงข้อความอะไร

**permission / role**
- AC9 "User ทุกคน" เลือกห้องหัตถการรวมได้ — ทดสอบด้วย role ไหนบ้าง (แพทย์ / พยาบาล / เจ้าหน้าที่หัตถการ)
- ใครมีสิทธิ์ลบ Order ที่ทำแล้ว

**edge cases**
- 2 User แก้ Modal ของรายการเดียวกันพร้อมกัน
- วันเวลาที่แสดงที่ Left panel ใช้ พ.ศ. / ค.ศ. และตรงกับเวลาที่กรอก (ไม่คลาด 7 ชั่วโมง) — การ์ดไม่ได้กำหนดรูปแบบ

## ข้อที่ไม่ใส่ (มาจากคอมเมนต์ผู้พัฒนา ไม่อยู่ใน AC · ชุด `SBH-4633` มีแล้ว)

- บันทึกวันเวลาในอนาคตไม่ได้ (คอมเมนต์ข้อ 1 · `SBH-4633` TC-07)
- ปุ่ม "ทำแล้ว" กดได้เมื่อบันทึก Modal ครบทุกรายการ / กดแล้วทุกรายการเป็นทำแล้ว (ข้อ 3–4 · `SBH-4633` TC-08)
- Check-in ไม่ได้เมื่อห้องไม่ตรงกับ "ส่งไป" หรือยังไม่กำหนดห้อง (ข้อ 6–7 · `SBH-4633` TC-04)
- ลบ Order ไม่ได้เมื่อออกใบแจ้งหนี้แล้ว (ข้อ 10 · `SBH-4633` TC-12)
- คำเตือนแก้วันเวลางาน anti-VEGF (ข้อ 13 · `SBH-4633` TC-10)
- ปุ่ม "เปลี่ยน" ห้องย้ายจาก Left panel มา App (ข้อ 5) · หลายงานในห้องเดียวใช้คิวเดิม (ข้อ 8)

---

# EXE — SBH-2793

## EXE - CT - V2.10.0  (SBH-4667 · parent: SBH-2793)

Status: Ready for Testing · Labels: VERSION 2.10.0, 🍄 Improvement, For OPD Biz Sim - SBH + Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: Activity (App หัตถการ) / EMR Left panel / CPOE
- Requirement ที่อ้างอิง: SBH-2793 — [EMR] [Activity] ปรับปรุงการบันทึกข้อมูลการทำหัตถการ/Activity
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- การบันทึก / แก้ Modal บันทึกหัตถการใน App หัตถการ และการ Sync 4 field ไป Left panel แบบอ่านอย่างเดียว
- เงื่อนไขการบันทึก Modal ตามสถานะ Task (รอ Check-in · กำลังดำเนินการ · ทำแล้ว) และหลายรายการใน HN เดียว
- ห้องหัตถการรวม · Filter by Clinic · CPOE ไม่บังคับ "ส่งไป"
- การลบ Order หัตถการก่อน / หลังทำแล้ว → Tab ยกเลิก · ค่าใช้จ่ายถูกยกเลิก · ข้อมูล Modal เดิมยังดูได้

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- ชุดนี้แยกจาก `SBH-4633` (ชุด QA ของ Anirut)
```

# Scenario และ Test Case

## TS-SBH-2793-HPY - บันทึกหัตถการใน App หัตถการ Sync ไป Left panel และจัดการ Task ในห้องหัตถการรวมสำเร็จ

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2793-HPY
- Case Type: Happy
- Suffix: HPY
- Module: Activity / EMR Left panel / CPOE
- Requirement ที่อ้างอิง: SBH-2793 — [EMR] [Activity] ปรับปรุงการบันทึกข้อมูลการทำหัตถการ/Activity

วัตถุประสงค์
- ยืนยันว่าบันทึกหัตถการใน App หัตถการได้ ข้อมูล Sync ไป Left panel และ Task แสดง / กรอง / ลบได้ตามการ์ด

ขอบเขต Requirement
- AC 1 (Order ที่ Sign แล้วแสดง) · AC 3 · AC 4 (หลัง Check-in) · AC 5 · AC 7
- AC 9 · AC 10 (ห้อง A / B) · AC 11 · AC 12 · AC 13 (ก่อนทำแล้ว)

ความเสี่ยง
- ข้อมูลใน App กับ Left panel ไม่ตรงกัน ทำให้เวชระเบียนผิด
- บันทึก Modal แล้วสถานะเปลี่ยนเอง ทำให้งานหลุดจากคิว
- Task ไม่ขึ้นในห้องหัตถการรวม ทำให้เจ้าหน้าที่ไม่เห็นงาน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2793-001 - แสดงรายการหัตถการที่ Order Sign แล้วในเมนูหัตถการของ Left panel

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-2793-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด EMR ของผู้ป่วย OPD ที่มี Visit เปิดอยู่
2. CPOE: สั่งหัตถการ 1 รายการ > Sign Order
3. เปิดเมนูหัตถการใน Left panel

## Expected Result
รายการหัตถการที่ Sign แล้วแสดงในเมนูหัตถการของ Left panel

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1
```

### TC-SBH-2793-002 - บันทึก Modal บันทึกหัตถการใน App หัตถการหลัง Check-in

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี Order หัตถการที่ Sign แล้ว 1 รายการ (ระบุ "ส่งไป")
2. Login ด้วย user เจ้าหน้าที่หัตถการ > เปิด App หัตถการ > เลือกห้องตาม "ส่งไป" ของ Order
3. Tab รอ Check-in: กด Check-in Task ของผู้ป่วย
4. Tab กำลังดำเนินการ: เปิด Modal บันทึกหัตถการ > กรอก วันที่ทำหัตถการ · เวลาทำหัตถการ · ผู้ทำหัตถการ · Treatment note > กดบันทึก
5. เปิด Modal ของรายการเดิมอีกครั้ง

## Expected Result
บันทึก Modal สำเร็จ ข้อมูลที่กรอกถูกเก็บไว้เมื่อเปิด Modal อีกครั้ง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 / BR 2, 11 · เทคนิค: State Transition — รอ Check-in → กำลังดำเนินการ แล้วบันทึกได้
```

### TC-SBH-2793-003 - แสดงข้อมูลที่บันทึกจาก Modal ใน App ครบ 4 field ที่ Left panel

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Integration + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-003
Case Type: Happy
Test Type: Integration

## Test Step
1. Precondition: Task หัตถการ Check-in แล้ว ยังไม่เคยบันทึก Modal
2. App หัตถการ: เปิด Modal บันทึกหัตถการ > กรอก วันที่ · เวลา · ผู้ทำหัตถการ · Treatment note > กดบันทึก
3. Login ด้วย user แพทย์ > เปิด EMR ของผู้ป่วย > เปิดเมนูหัตถการใน Left panel

## Expected Result
Left panel แสดง วันที่ทำหัตถการ · เวลาทำหัตถการ · ผู้ทำหัตถการ · Treatment note ตรงกับที่บันทึกใน App

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 / BR 3 (บันทึกครั้งแรก)
```

### TC-SBH-2793-004 - แสดงค่าล่าสุดที่ Left panel หลังแก้ Modal ใน App

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Integration + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-004
Case Type: Happy
Test Type: Integration

## Test Step
1. Precondition: Task กำลังดำเนินการ บันทึก Modal ไว้แล้ว (ใช้ต่อจาก TC-003 ได้)
2. App หัตถการ: เปิด Modal ของรายการเดิม > แก้ วันที่ · เวลา · ผู้ทำหัตถการ · Treatment note เป็นค่าใหม่ทั้ง 4 field > กดบันทึก
3. เปิด EMR ของผู้ป่วย > เมนูหัตถการใน Left panel (รีเฟรชหน้า)

## Expected Result
Left panel แสดงค่าใหม่ของทั้ง 4 field · ไม่แสดงค่าเดิม

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 / BR 3 (แก้ไข)
```

### TC-SBH-2793-005 - ตรวจสอบสถานะ Task และสถานะรายการไม่เปลี่ยนหลังบันทึก Modal

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: Task Check-in แล้ว อยู่ Tab กำลังดำเนินการ ยังไม่เคยบันทึก Modal
2. จดสถานะรายการก่อนบันทึก
3. เปิด Modal บันทึกหัตถการ > กรอกครบ > กดบันทึก
4. ตรวจ Tab ที่ Task อยู่ และสถานะรายการ

## Expected Result
Task ยังอยู่ Tab กำลังดำเนินการ · สถานะรายการเหมือนก่อนบันทึก

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 / BR 9 (บันทึกครั้งแรก)
```

### TC-SBH-2793-006 - ตรวจสอบสถานะ Task และสถานะรายการไม่เปลี่ยนหลังแก้ Modal

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: Task อยู่ Tab กำลังดำเนินการ บันทึก Modal ไว้แล้ว
2. จดสถานะรายการก่อนแก้
3. เปิด Modal ของรายการเดิม > แก้ Treatment note > กดบันทึก
4. ตรวจ Tab ที่ Task อยู่ และสถานะรายการ

## Expected Result
Task ยังอยู่ Tab กำลังดำเนินการ · สถานะรายการเหมือนก่อนแก้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 / BR 9 (แก้ไข)
```

### TC-SBH-2793-007 - แสดงชื่อผู้ทำหัตถการที่เลือกเป็นคนอื่นในคอลัมน์ผู้ทำของ App หัตถการ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: Task Check-in แล้ว · มี User อื่นในระบบอย่างน้อย 1 คน
2. Login ด้วย user A > App หัตถการ > เปิด Modal บันทึกหัตถการ
3. ช่องผู้ทำหัตถการ: เลือก user B (ไม่ใช่ user A ที่ Log-in) > กรอกช่องอื่นครบ > กดบันทึก
4. ดูคอลัมน์ "ผู้ทำ" ของรายการ

## Expected Result
เลือกผู้ทำหัตถการที่ไม่ใช่ User ที่ Log-in ได้ · คอลัมน์ "ผู้ทำ" แสดงชื่อ user B

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 / BR 13 (App)
```

### TC-SBH-2793-008 - แสดงชื่อผู้ทำหัตถการที่เลือกเป็นคนอื่นที่ Left panel

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Integration + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-008
Case Type: Happy
Test Type: Integration

## Test Step
1. Precondition: บันทึก Modal โดยเลือกผู้ทำหัตถการเป็น user B ขณะ Log-in ด้วย user A (ใช้ต่อจาก TC-007 ได้)
2. เปิด EMR ของผู้ป่วย > เมนูหัตถการใน Left panel
3. ดูผู้ทำหัตถการของรายการ

## Expected Result
Left panel แสดงผู้ทำหัตถการเป็นชื่อ user B ไม่ใช่ชื่อ user A ที่ Log-in

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 / BR 13 (Left panel)
```

### TC-SBH-2793-009 - แสดงห้องหัตถการรวมในหน้าเลือกห้องหัตถการ

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user เจ้าหน้าที่หัตถการ > เปิด App หัตถการ
2. หน้า "เลือกห้องหัตถการ": ดูรายการห้อง
3. เลือก "ห้องหัตถการรวม"

## Expected Result
หน้า "เลือกห้องหัตถการ" มี "ห้องหัตถการรวม" · เลือกแล้วเข้าหน้ารายการงานหัตถการของห้องหัตถการรวมได้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 9 / BR 7 · role ที่ต้องทดสอบเพิ่มรอคำตอบ (ดู Requirement gap)
```

### TC-SBH-2793-010 - แสดง Task ที่ส่งไปห้องต่างกันในห้องหัตถการรวม

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > CPOE ของผู้ป่วย: สั่งหัตถการ 2 รายการ — รายการแรก "ส่งไป" ห้อง A · รายการที่สอง "ส่งไป" ห้อง B > Sign Order
2. Login ด้วย user เจ้าหน้าที่หัตถการ > App หัตถการ > เลือก "ห้องหัตถการรวม"
3. ค้นหา HN ของผู้ป่วยใน Tab รอ Check-in

## Expected Result
Task ที่ส่งไปห้อง A และห้อง B แสดงในห้องหัตถการรวมครบทั้ง 2 รายการ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 10 / BR 4 · เทคนิค: EP — กลุ่ม "ระบุห้อง" (2 ห้องต่างกัน) · กลุ่ม "ไม่ระบุ" อยู่ที่ TC-021
```

### TC-SBH-2793-011 - กรอง Task ตามคลินิกของ Encounter ที่สั่งด้วย Filter by Clinic

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: มี Task หัตถการที่สั่งจาก Encounter ของคลินิก X และ Task ที่สั่งจาก Encounter ของคลินิก Y
2. App หัตถการ > เลือก "ห้องหัตถการรวม"
3. Filter by Clinic: เลือกคลินิก X

## Expected Result
แสดงเฉพาะ Task ที่สั่งจาก Encounter ของคลินิก X · ไม่แสดง Task ของคลินิก Y

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 11 / BR 5
```

### TC-SBH-2793-012 - ส่งคำสั่งหัตถการใน CPOE โดยไม่เลือกส่งไป

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด CPOE ของผู้ป่วย OPD ที่มี Visit เปิดอยู่
2. เพิ่มคำสั่งหัตถการ 1 รายการ โดยไม่เลือกช่อง "ส่งไป"
3. กดส่งคำสั่ง / Sign Order

## Expected Result
ส่งคำสั่งสำเร็จ ไม่มีข้อความให้กรอก "ส่งไป" · รายการหัตถการแสดงในรายการคำสั่ง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 12 / BR 6
```

### TC-SBH-2793-013 - ลบ Order หัตถการที่บันทึก Modal แล้วก่อน Task เป็นทำแล้ว

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-013
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: Task Check-in แล้ว อยู่ Tab กำลังดำเนินการ บันทึก Modal แล้ว · ยังไม่ออกใบแจ้งหนี้
2. Login ด้วย user แพทย์ > CPOE ของผู้ป่วย > ลบ Order หัตถการรายการนั้น
3. App หัตถการ > ห้องหัตถการรวม > ค้นหา HN ของผู้ป่วยใน Tab ยกเลิก

## Expected Result
ลบ Order สำเร็จ · Task ย้ายไป Tab ยกเลิกใน App หัตถการ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 13 / BR 8 (ก่อนทำแล้ว) · เทคนิค: State Transition — กำลังดำเนินการ → ยกเลิก
```

## TS-SBH-2793-UHP - Left panel และ App หัตถการไม่ให้บันทึกหัตถการในเงื่อนไขที่ไม่อนุญาต

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2793-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: Activity / EMR Left panel
- Requirement ที่อ้างอิง: SBH-2793 — [EMR] [Activity] ปรับปรุงการบันทึกข้อมูลการทำหัตถการ/Activity

วัตถุประสงค์
- ยืนยันว่า Left panel อ่านได้อย่างเดียว ไม่แสดง Order ที่ยังไม่ Sign และ App ไม่ให้บันทึกก่อน Check-in

ขอบเขต Requirement
- AC 1 (Order ที่ยังไม่ Sign ไม่แสดง) · AC 2 · AC 4 (รอ Check-in)

ความเสี่ยง
- บันทึกได้ 2 ทางทำให้ข้อมูลไม่ตรงกัน (ปัญหาเดิมใน As-is)
- บันทึกหัตถการก่อนรับผู้ป่วยจริง

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2793-014 - ไม่แสดงรายการหัตถการที่ Order ยังไม่ Sign ใน Left panel

Status: Not Run · Priority: Medium · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-014
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > เปิด EMR ของผู้ป่วย OPD ที่มี Visit เปิดอยู่
2. CPOE: เพิ่มคำสั่งหัตถการ 1 รายการ แต่ยังไม่ Sign
3. เปิดเมนูหัตถการใน Left panel

## Expected Result
รายการหัตถการที่ยังไม่ Sign ไม่แสดงในเมนูหัตถการของ Left panel

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1
```

### TC-SBH-2793-015 - ตรวจสอบ Left panel ไม่มีช่องทางบันทึกหรือแก้ Modal ในทุกสถานะของ Task

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-015
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี Task หัตถการ 3 รายการ — รอ Check-in · กำลังดำเนินการ (บันทึก Modal แล้ว) · ทำแล้ว
2. Login ด้วย user แพทย์ > เปิด EMR ของผู้ป่วย > เมนูหัตถการใน Left panel
3. ตรวจแต่ละรายการว่ามีปุ่ม / ลิงก์ / การคลิกที่เปิด Modal บันทึกหรือแก้ไขหรือไม่

## Expected Result
ทุกสถานะ (รอ Check-in · กำลังดำเนินการ · ทำแล้ว) ไม่มีปุ่มหรือช่องทางเปิด Modal บันทึกหรือแก้ไข

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 / BR 1 · เทคนิค: State Transition — ตรวจทุกสถานะหลักของ Task
```

### TC-SBH-2793-016 - บันทึก Modal ใน App หัตถการไม่ได้เมื่อ Task รอ Check-in

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-016
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: Task หัตถการอยู่ Tab รอ Check-in
2. Login ด้วย user เจ้าหน้าที่หัตถการ > App หัตถการ > Tab รอ Check-in
3. พยายามเปิด Modal บันทึกหัตถการของ Task นั้น

## Expected Result
Task ที่รอ Check-in เปิดบันทึก Modal ไม่ได้ (ไม่มีปุ่มหรือปุ่มกดไม่ได้)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 / BR 2, 11 · เทคนิค: State Transition — เส้นที่ต้องทำไม่ได้
```

## TS-SBH-2793-EDG - บันทึกและลบหัตถการในสถานะทำแล้ว หลายรายการใน HN เดียว และ Order ไม่ระบุส่งไป

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : Activity + QA Sub-module / Feature : EMR + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2793-EDG
- Case Type: Edge
- Suffix: EDG
- Module: Activity / EMR Left panel / CPOE / Cashier
- Requirement ที่อ้างอิง: SBH-2793 — [EMR] [Activity] ปรับปรุงการบันทึกข้อมูลการทำหัตถการ/Activity

วัตถุประสงค์
- ยืนยันพฤติกรรมที่ขอบของสถานะและข้อมูล: แก้หลังทำแล้ว · หลายรายการ · ไม่ระบุส่งไป · ลบหลังทำแล้ว

ขอบเขต Requirement
- AC 6 · AC 8 · AC 10 (ไม่ระบุ) · AC 13 (หลังทำแล้ว · charge · ดู Modal เดิม) · AC 14

ความเสี่ยง
- Task ทำแล้วแก้ข้อมูลไม่ได้ (ปัญหาเดิมใน As-is)
- บันทึกรายการหนึ่งแล้วไปทับอีกรายการ
- Order ไม่ระบุส่งไปหลุดจากรายการงาน
- ลบ Order แล้วค่าใช้จ่ายยังค้าง หรือข้อมูลที่บันทึกหาย

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2793-017 - แก้ Modal บันทึกหัตถการเมื่อ Task เป็นทำแล้ว

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-017
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: Task บันทึก Modal แล้ว และกด "ทำแล้ว" แล้ว
2. App หัตถการ > Tab ทำแล้ว > เปิด Modal ของรายการนั้น
3. แก้ วันที่ · เวลา · ผู้ทำหัตถการ · Treatment note > กดบันทึก

## Expected Result
แก้ไขและบันทึก Modal สำเร็จ · Task ยังอยู่ Tab ทำแล้ว

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 / BR 12 (App)
```

### TC-SBH-2793-018 - แสดงค่าที่แก้หลัง Task เป็นทำแล้วที่ Left panel

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Integration + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-018
Case Type: Edge
Test Type: Integration

## Test Step
1. Precondition: แก้ Modal ของ Task ที่ทำแล้วเป็นค่าใหม่ทั้ง 4 field (ใช้ต่อจาก TC-017 ได้)
2. เปิด EMR ของผู้ป่วย > เมนูหัตถการใน Left panel (รีเฟรชหน้า)

## Expected Result
Left panel แสดงค่าใหม่ของทั้ง 4 field ตามที่แก้

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 / BR 12 (Left panel)
```

### TC-SBH-2793-019 - ตรวจสอบ Modal ของรายการ B ยังว่างหลังบันทึก Modal รายการ A

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-019
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย 1 HN มีหัตถการ 2 รายการ (A และ B) Check-in แล้ว ยังไม่เคยบันทึก Modal
2. App หัตถการ: เปิด Modal รายการ A > กรอกครบ > กดบันทึก
3. เปิด Modal รายการ B

## Expected Result
Modal ของรายการ B ยังว่างทุก field

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8 / BR 14
```

### TC-SBH-2793-020 - บันทึก Modal ของรายการ B แยกจากรายการ A

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-020
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: บันทึก Modal รายการ A แล้ว รายการ B ยังว่าง (ใช้ต่อจาก TC-019 ได้)
2. เปิด Modal รายการ B > กรอกค่าที่ต่างจากรายการ A ทุก field > กดบันทึก
3. เปิด Modal รายการ A และรายการ B

## Expected Result
บันทึก Modal รายการ B สำเร็จ · ค่าของรายการ A ยังเป็นค่าเดิม

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 8 / BR 14
```

### TC-SBH-2793-021 - แสดง Task ที่ไม่ระบุส่งไปในห้องหัตถการรวม

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-021
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ด้วย user แพทย์ > CPOE ของผู้ป่วย: สั่งหัตถการ 1 รายการโดยไม่เลือก "ส่งไป" > Sign Order
2. Login ด้วย user เจ้าหน้าที่หัตถการ > App หัตถการ > เลือก "ห้องหัตถการรวม"
3. ค้นหา HN ของผู้ป่วยใน Tab รอ Check-in

## Expected Result
Task ที่ไม่ระบุ "ส่งไป" แสดงในห้องหัตถการรวม

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 10 / BR 4 · เทคนิค: EP — กลุ่ม "ไม่ระบุห้อง"
```

### TC-SBH-2793-022 - บันทึก Modal บันทึกหัตถการของ Order ที่ไม่ระบุส่งไป

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-022
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: Order หัตถการไม่ระบุ "ส่งไป" ที่ Sign แล้ว (ใช้ต่อจาก TC-021 ได้)
2. App หัตถการ: กำหนดห้องของรายการ > กด Check-in
3. เปิด Modal บันทึกหัตถการ > กรอกครบ 4 field > กดบันทึก

## Expected Result
บันทึก Modal สำเร็จ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 14 / BR 10 · ขั้นกำหนดห้องก่อน Check-in มาจากคอมเมนต์ผู้พัฒนาข้อ 6
```

### TC-SBH-2793-023 - ลบ Order หัตถการหลัง Task เป็นทำแล้ว

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-023
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: Task Check-in แล้ว บันทึก Modal แล้ว และกด "ทำแล้ว" แล้ว · ยังไม่ออกใบแจ้งหนี้
2. Login ด้วย user แพทย์ > CPOE ของผู้ป่วย > ลบ Order หัตถการรายการนั้น
3. App หัตถการ > ห้องหัตถการรวม > ค้นหา HN ของผู้ป่วยใน Tab ยกเลิก

## Expected Result
ลบ Order สำเร็จ · Task ย้ายไป Tab ยกเลิกใน App หัตถการ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 13 / BR 8 (หลังทำแล้ว) · เทคนิค: State Transition — ทำแล้ว → ยกเลิก
```

### TC-SBH-2793-024 - ยกเลิกค่าใช้จ่ายของรายการเมื่อลบ Order หัตถการที่ทำแล้ว

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Integration + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-024
Case Type: Edge
Test Type: Integration

## Test Step
1. Precondition: Task Check-in แล้ว บันทึก Modal แล้ว และกด "ทำแล้ว" แล้ว · ยังไม่ออกใบแจ้งหนี้
2. เปิดรายการค่าใช้จ่ายของ Visit ผู้ป่วย > ตรวจว่ามีค่าใช้จ่ายของหัตถการรายการนั้น
3. CPOE: ลบ Order หัตถการรายการนั้น
4. เปิดรายการค่าใช้จ่ายของ Visit ผู้ป่วยอีกครั้ง

## Expected Result
ค่าใช้จ่ายของรายการที่ลบถูกยกเลิก ไม่อยู่ในยอดที่ต้องชำระ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 13 / BR 8 (charge) · หน้าดูค่าใช้จ่ายยังไม่ได้สำรวจ
```

### TC-SBH-2793-025 - เปิดดูข้อมูล Modal เดิมของรายการที่ลบ Order แล้วใน Tab ยกเลิก

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2793-025
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ลบ Order ของ Task ที่บันทึก Modal แล้วและทำแล้ว (ใช้ต่อจาก TC-023 ได้) · จดค่า 4 field ก่อนลบ
2. App หัตถการ > ห้องหัตถการรวม > Tab ยกเลิก > เปิด Modal ของรายการนั้น

## Expected Result
เปิดดู Modal ได้ · แสดง 4 field ตามค่าที่บันทึกไว้ก่อนลบ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 13 / BR 8 (ข้อมูล Modal ยังเก็บไว้)
```
