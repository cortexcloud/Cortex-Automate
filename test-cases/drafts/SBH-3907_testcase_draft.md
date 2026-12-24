# Draft Test Structure — SBH-3907

> สถานะ: **สร้างใน Linear แล้ว (22 ธ.ค. 2026) · SBH Dev ผ่านครบ 3 TC + ลงผลแล้ว (Done on dev-x) · SBH Prod ยังไม่รัน** — EXE SBH-5395 → HPY SBH-5396 · EDG SBH-5397 (ห้ามสร้างซ้ำ)
>   - TC 001–003 = SBH-5398 / 5399 / 5400 · assign Suchat · สร้างด้วยบัญชี Suchat (ผู้ใช้ตอบ "สร้างตามร่าง")
> - ก่อนสร้าง การ์ดยังไม่มี EXE / TC เดิม · ไม่มีคอมเมนต์ · มี Sub-Issue 1 ใบเป็นการ์ดแก้ของ Dev (SBH-3911 · Done)
> - การ์ดไม่มี Acceptance Criteria → ถือเป็น **Draft Coverage** สร้างจาก Expect + ภาพในการ์ด + คำอธิบาย PR
> - ชื่อ TC ไม่มี `[Required]` / `[Optional]` นำหน้า และ body ของ TC ใช้รูปแบบเดียวกับ SBH-4657 / 5038 ที่สร้างล่าสุด
> - ชุดนี้ = EXE 1 + Scenario 2 + TC 3 = **6 ใบ** (HPY 2 · EDG 1)
> - **ผู้ใช้ยืนยันตามร่าง:** Env SBH Dev · QA Module : OPD · QA Sub-module / Feature : Disposition · Run Type RT · Assignee Suchat

Requirement: SBH-3907 — [Bug][DC-001] incorrect update name display
URL: https://linear.app/cortexcloud/issue/SBH-3907
Project: - · Team: SBH Project · Priority: High · State: Testing · Cycle: ไม่มี
Labels: VERSION 2.10.0 · For OPD Biz Sim - SBH → Scope / Version = V2.10.0 (จาก label)
Assignee / สร้างโดย: Therdsuk Judaboot (Kim)

สิ่งที่การ์ดกำหนด
1. Issue: การแสดงผลใน "บันทึกโดย" แสดงไม่ถูกต้อง
2. Expect: ต้องนำชื่อผู้ที่บันทึกมาแสดง
3. ภาพในการ์ด: แท็บ จำหน่ายผู้ป่วย > แบบฟอร์ม Discharge > ใต้ "จำหน่ายรูปแบบอื่น" (Against Advice) แสดง "บันทึกเมื่อ: 06/11/2569 10:33 โดย 432820df-9dbc-…" (รหัสผู้ใช้แทนชื่อ)

จากคำอธิบาย PR (cortex-ui PR 2734 · merged 13 พ.ย. 2026 · อ่าน diff โค้ดไม่ได้ เพราะบัญชี GitHub ยังไม่เชื่อมกับ Linear)
- สาเหตุ: `completedBy` เก็บเป็น user id และหน้าจอนำมาแสดงตรงๆ → แก้ให้แปลงเป็นชื่อบุคลากรก่อนแสดง (แก้เฉพาะหน้าจอ ไม่แก้ข้อมูลที่บันทึก)
- ระหว่างโหลด / ค้นชื่อไม่สำเร็จ / ไม่พบบุคลากร → แสดง "-"

สิ่งที่เคยเจอจากระบบจริง
- SBH Prod 4 ธ.ค. 2026 (Station-OPD DC-001) ยังแสดง uuid แม้ PR merge แล้ว → **ก่อนรันต้องเช็กว่า build มีตัวแก้แล้ว**
- ปุ่ม "จำหน่าย" ใช้ได้เฉพาะบัญชี Nurse (User1 กดไม่ได้)
- บันทึกสำเร็จแต่อาจขึ้นแจ้งเตือนแดง "บันทึกข้อมูลจำหน่ายไม่สำเร็จ" = บั๊กแยก SBH-4662 ไม่นับเป็นผลของการ์ดนี้

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดงชื่อผู้บันทึกในแบบฟอร์ม Discharge หลังบันทึกการจำหน่าย | บรรทัด "บันทึกเมื่อ: … โดย …" แสดงชื่อ-สกุลของ Nurse ที่กดบันทึก · ไม่แสดงเป็นรหัส uuid หรือ "-" |
| 002 | HPY | แสดงชื่อผู้บันทึกคนเดิมเมื่อผู้ใช้คนอื่นเปิดดูแบบฟอร์ม Discharge | หลัง "โดย" ยังเป็นชื่อ-สกุลของ Nurse ที่บันทึก · ไม่เปลี่ยนเป็นชื่อ User1 ที่เปิดดู |
| 003 | EDG | แสดงชื่อผู้บันทึกของรายการ Discharge ที่บันทึกไว้ก่อนแก้ไข | หลัง "โดย" แสดงชื่อ-สกุลของผู้ที่บันทึกรายการนั้น · ไม่แสดงเป็นรหัส uuid หรือ "-" |

| ข้อในการ์ด | TC |
|---|---|
| ต้องนำชื่อผู้ที่บันทึกมาแสดง | 001 · 002 · 003 |

## Requirement gap (ไม่สร้างเป็น TC)

1. Expected behavior: บันทึก Discharge ซ้ำโดยผู้ใช้คนที่ 2 ต้องแสดงชื่อคนแรกหรือคนล่าสุด — การ์ดไม่ระบุ
2. Expected behavior: รูปแบบชื่อ (มีคำนำหน้า / ตำแหน่ง · ภาษาไทยหรืออังกฤษ) — การ์ดไม่ระบุ จึงเทียบเฉพาะชื่อ-สกุล
3. Error handling: ไม่พบบุคลากรหรือค้นชื่อไม่สำเร็จ PR ให้แสดง "-" แต่การ์ดเขียนว่าต้องแสดงชื่อ — ยอมรับ "-" หรือไม่ (PR ระบุว่ากรณีไม่พบบุคลากรมี Unit test แล้ว)
4. Edge cases: ข้อความทันทีหลังกดบันทึกโดยยังไม่โหลดหน้าใหม่ — การ์ดไม่ระบุ จึงตรวจหลังโหลดหน้าใหม่
5. Permission / role: บัญชีใดบ้างที่บันทึกแบบฟอร์ม Discharge ได้ — การ์ดไม่ระบุ

---

## EXE - RT - V2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: -
Labels: label การ์ดแม่ (VERSION 2.10.0 · For OPD Biz Sim - SBH) + QA Module : OPD + QA Sub-module / Feature : Disposition + QA Run : Retest + QA › Suchart ( Jame )

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: RT
- Scope / Version: V2.10.0
- Module: OPD / Discharge
- Requirement ที่อ้างอิง: SBH-3907 — [Bug][DC-001] incorrect update name display
- Environment: SBH Dev
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- บรรทัด "บันทึกเมื่อ: … โดย …" ในแบบฟอร์ม Discharge ของ OPD แสดงชื่อผู้ที่บันทึก
- รายการที่บันทึกไว้ก่อนแก้ไขแสดงชื่อผู้ที่บันทึกด้วย

หมายเหตุ
- สร้างจาก Expect และภาพของ requirement (SBH-3907) โดยตรง (การ์ดไม่มี Acceptance Criteria)
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

---

## TS-SBH-3907-HPY - แบบฟอร์ม Discharge แสดงชื่อผู้ที่บันทึก

Status: Ready for Testing · Labels: + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3907-HPY
- Case Type: Happy
- Suffix: HPY
- Module: OPD / Discharge
- Requirement ที่อ้างอิง: SBH-3907 — [Bug][DC-001] incorrect update name display

วัตถุประสงค์
- ยืนยันว่าหลังบันทึก Discharge แบบฟอร์มแสดงชื่อผู้ที่บันทึกแทนรหัสผู้ใช้ ไม่ว่าใครเป็นผู้เปิดดู

ขอบเขต Requirement
- นำชื่อผู้ที่บันทึกมาแสดงในบรรทัด "บันทึกเมื่อ: … โดย …"

ความเสี่ยง
- ตรวจสอบย้อนหลังไม่ได้ว่าใครเป็นผู้บันทึกการจำหน่าย
- แสดงชื่อผู้ที่กำลังเปิดดูแทนผู้ที่บันทึก ทำให้ระบุผู้รับผิดชอบผิดคน

หมายเหตุ
- อิงตาม Expect ของ requirement
```

### TC-SBH-3907-001 - แสดงชื่อผู้บันทึกในแบบฟอร์ม Discharge หลังบันทึกการจำหน่าย

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3907-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ด้วย Nurse > จดชื่อ-สกุลของบัญชีที่มุมขวาบน
2. เปิดรายการผู้ป่วยนอก > ช่อง "หลังตรวจ" > แถวผู้ป่วยทดสอบที่สถานะ "ตรวจเสร็จ" > กด "จำหน่าย"
3. ในแบบฟอร์ม Discharge เลือก จำหน่ายรูปแบบอื่น = "Against Advice (ปฎิเสธการรักษา)" > กด "บันทึก"
4. โหลดหน้าใหม่ > ดูบรรทัด "บันทึกเมื่อ: … โดย …" ใต้ช่องหมายเหตุการจำหน่าย

## Expected Result
- หลังคำว่า "โดย" แสดงชื่อ-สกุลของ Nurse ที่กดบันทึก
- ไม่แสดงเป็นรหัส uuid หรือ "-"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: ใช้ Against Advice ตามภาพในการ์ด · แจ้งเตือนแดง "บันทึกข้อมูลจำหน่ายไม่สำเร็จ" ทั้งที่บันทึกสำเร็จ = บั๊กแยก SBH-4662
```

### TC-SBH-3907-002 - แสดงชื่อผู้บันทึกคนเดิมเมื่อผู้ใช้คนอื่นเปิดดูแบบฟอร์ม Discharge

Status: Not Run · Labels: + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3907-002
Case Type: Happy
Test Type: Functional

## Test Step
1. เตรียมผู้ป่วยที่ Nurse บันทึก Discharge แล้ว (ใช้ผู้ป่วยจาก TC-SBH-3907-001 ได้)
2. Login ด้วย User1 (Super_User) ในอีกหน้าต่าง > เปิดผู้ป่วยรายเดียวกัน Visit เดียวกัน > แท็บ "จำหน่ายผู้ป่วย"
3. ดูบรรทัด "บันทึกเมื่อ: … โดย …" โดยไม่กดบันทึก

## Expected Result
- หลังคำว่า "โดย" แสดงชื่อ-สกุลของ Nurse ที่บันทึก
- ไม่เปลี่ยนเป็นชื่อของ User1 ที่กำลังเปิดดู

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: ห้ามกดบันทึกด้วย User1 เพราะจะเปลี่ยนข้อมูลของรายการ
```

---

## TS-SBH-3907-EDG - รายการ Discharge ที่บันทึกไว้ก่อนแก้ไขแสดงชื่อผู้ที่บันทึก

Status: Ready for Testing · Labels: + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3907-EDG
- Case Type: Edge
- Suffix: EDG
- Module: OPD / Discharge
- Requirement ที่อ้างอิง: SBH-3907 — [Bug][DC-001] incorrect update name display

วัตถุประสงค์
- ยืนยันว่ารายการที่บันทึกไว้ก่อนแก้ไข ซึ่งเก็บผู้บันทึกเป็นรหัสผู้ใช้ แสดงเป็นชื่อได้โดยไม่ต้องบันทึกใหม่

ขอบเขต Requirement
- นำชื่อผู้ที่บันทึกมาแสดง กับข้อมูลที่มีอยู่เดิม

ความเสี่ยง
- ผู้ป่วยที่จำหน่ายไปแล้วทั้งหมดก่อนแก้ไขยังแสดงเป็นรหัส ตรวจสอบย้อนหลังไม่ได้

หมายเหตุ
- อิงตาม Expect ของ requirement
```

### TC-SBH-3907-003 - แสดงชื่อผู้บันทึกของรายการ Discharge ที่บันทึกไว้ก่อนแก้ไข

Status: Not Run · Labels: + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3907-003
Case Type: Edge
Test Type: Functional

## Test Step
1. เลือกผู้ป่วย OPD ที่บันทึก Discharge ไว้ก่อนตัวแก้ขึ้นระบบ และรู้ว่าใครเป็นผู้บันทึก
2. Login ด้วย User1 (Super_User) > เปิดผู้ป่วยรายนั้น > เลือก Visit ที่จำหน่ายแล้ว > แท็บ "จำหน่ายผู้ป่วย"
3. ดูบรรทัด "บันทึกเมื่อ: … โดย …" โดยไม่กดบันทึก

## Expected Result
- หลังคำว่า "โดย" แสดงชื่อ-สกุลของผู้ที่บันทึกรายการนั้น
- ไม่แสดงเป็นรหัส uuid หรือ "-"

## Test Result : (Env: SBH Dev) (Not Run)
-

หมายเหตุ: ถ้ารันบน SBH Prod ใช้ HN 6905770 (V6912046265 · Nurse SBH บันทึก 4 ธ.ค. 2026) ได้ · บน SBH Dev ต้องหาผู้ป่วยที่ตรงเงื่อนไขก่อนรัน
```
