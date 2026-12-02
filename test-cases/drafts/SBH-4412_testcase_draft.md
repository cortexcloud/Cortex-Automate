# Draft Test Structure — SBH-4412 [ER] [ Moph Refer ] เพิ่มการ Link เปิด เอกสารใบส่งตัว

> สถานะ: **ร่าง รอผู้ใช้ review** (27 พ.ย. 2026) — ยังไม่ได้สร้างอะไรใน Linear
> - ชุดนี้ = EXE 1 + Scenario 1 + TC 4 = 6 ใบ
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972 (Test Result แยก Dev-X / SBH Prod)
> - Run Type CT (การ์ดผูก Cycle) · Version 2.10.0 (label VERSION 2.10.0) · Env **รอยืนยัน** (ค่าตั้งต้น Dev-X / SBH Prod — dev-x เคยไม่มีข้อมูล Refer เข้า 6 ต.ค.)
> - Labels ของการ์ด: 🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈
> - Milestone: ER - เก็บตก, edge case · Assignee: Suchat · Project: [SBH] ER
> - QA Sub-module / Feature **รอยืนยัน** (มี `MoPH Refer Out` / `Refer Out Document` แต่เป็นฝั่ง Refer ออก)
> - ยังไม่ได้สำรวจหน้าจอ — ตำแหน่งลิงก์ในแท็บ / ข้อความบนลิงก์ ต้องดูของจริงก่อนรัน

Requirement: SBH-4412 — [ER] [ Moph Refer ] เพิ่มการ Link เปิด เอกสารใบส่งตัว
URL: https://linear.app/cortexcloud/issue/SBH-4412
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · State: Ready for Testing
Assignee: Suchat · สร้างโดย Natthaphat(MOD) 26 พ.ย. 2026 · Sub-Issue: ไม่มี · Relations: ไม่มี
PR: cortex-ui #3144 "[V2.10.0][FEAT][SBH-4412] link the referral document from the MoPH Refer Data tab"

AC (ตามการ์ด)
1. เพิ่มการ Link เปิด เอกสารใบส่งตัว

คอมเมนต์ของ Dew (26 พ.ย. 2026) — Policy ที่ตัดสินแล้ว
- แท็บ MoPH Refer Data แสดงลิงก์ `refer_file_url` จาก snapshot ตรงไปที่ MoPH (เหมือน modal) เปิดไฟล์ฉบับปัจจุบันของ MoPH
- สิทธิ์ `moph-refer-in:view` ไม่ต้อง Provider ID
- ความเสี่ยงที่ยอมรับ: บน UAT ไฟล์ PDF เปิดได้โดยไม่ต้อง auth และ URL ไม่หมดอายุ (ระดับเดียวกับ modal เดิม) → ไม่ทำเป็น TC

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบลิงก์เปิดเอกสารใบส่งตัวแสดงในแท็บข้อมูล Refer จาก MoPH | แท็บข้อมูล Refer จาก MoPH มีลิงก์ "เปิดเอกสารใบส่งตัว" ให้กด |
| 002 | HPY | กดลิงก์เปิดเอกสารใบส่งตัวแล้วเปิดไฟล์ใบส่งตัวของผู้ป่วยรายนั้น | เปิดไฟล์ใบส่งตัว (PDF จาก MoPH) ได้ · ชื่อ-สกุล / เลขบัตรประชาชนในเอกสารตรงกับผู้ป่วย Visit นี้ |
| 003 | HPY | ตรวจสอบเอกสารที่เปิดจากแท็บตรงกับเอกสารในหน้าต่างรายละเอียดการส่งต่อ | ลิงก์ในแท็บเปิดไฟล์เดียวกับลิงก์ "เปิดเอกสารใบส่งตัว" ในหน้าต่างรายละเอียดการส่งต่อ (หน้า รับ Refer เข้า) ของ Refer รายเดียวกัน |
| 004 | HPY | ตรวจสอบผู้ใช้ที่ไม่มี Provider ID เปิดเอกสารใบส่งตัวจากแท็บได้ | ผู้ใช้ที่มีสิทธิ์ดูข้อมูล MoPH Refer แต่ไม่มี Provider ID เห็นลิงก์และเปิดไฟล์ใบส่งตัวได้ |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- ข้อความบนลิงก์ใช้ "เปิดเอกสารใบส่งตัว" เหมือนหน้าต่างรายละเอียดการส่งต่อหรือไม่ · อยู่ตรงไหนของแท็บ
- กดแล้วเปิดในแท็บใหม่ หรือแท็บเดิม
- แถบ MOPH Refer ตอนอยู่ขั้น Triage (ใต้ช่อง ข้อมูลก่อนถึงโรงพยาบาล) ต้องมีลิงก์ด้วยหรือไม่ — PR พูดถึงเฉพาะแท็บ MoPH Refer Data
- ถ้า รพ. ต้นทางแก้ไฟล์หลังเปิด Visit แล้ว คอมเมนต์บอกว่าเปิด "ไฟล์ฉบับปัจจุบันของ MoPH" — ทีมยอมรับว่าอาจไม่ตรงกับ snapshot ใช่ไหม (สร้างกรณีนี้ใน UAT ได้ยาก)

**validation**
- Refer ที่ไม่มีไฟล์ใบส่งตัว (`refer_file_url` ว่าง) — ซ่อนลิงก์ / กดไม่ได้ / แสดง "-"

**error handling**
- ไฟล์ที่ MoPH เปิดไม่ได้ (URL เสีย / ระบบ MoPH ล่ม) — แสดงอะไร

**permission / role**
- ผู้ใช้ที่ไม่มีสิทธิ์ `moph-refer-in:view` — ไม่เห็นแท็บทั้งแท็บ หรือเห็นแท็บแต่ไม่เห็นลิงก์

**edge cases**
- Visit ที่ไม่ได้มาจาก Refer — ไม่มีแท็บนี้อยู่แล้ว (ไม่ทำ TC)

---

# EXE — SBH-4412

## EXE - CT - 2.10.0  (parent: SBH-4412)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Natthaphat ( MOD ) 🙈, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : (รอยืนยัน), QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — ข้อมูล Refer จาก MoPH
- Requirement ที่อ้างอิง: SBH-4412 — [ER] [ Moph Refer ] เพิ่มการ Link เปิด เอกสารใบส่งตัว
- Environment: Dev-X / SBH Prod (รอยืนยัน)
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ลิงก์เปิดเอกสารใบส่งตัวในแท็บข้อมูล Refer จาก MoPH ของหน้าผู้ป่วย ER
- เอกสารที่เปิดได้ตรงกับผู้ป่วย และตรงกับเอกสารในหน้าต่างรายละเอียดการส่งต่อ
- ผู้ใช้ที่ไม่มี Provider ID เปิดได้

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

## TS-SBH-4412-HPY - เปิดเอกสารใบส่งตัวจากแท็บข้อมูล Refer จาก MoPH

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : (รอยืนยัน) + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-4412-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — ข้อมูล Refer จาก MoPH
- Requirement ที่อ้างอิง: SBH-4412 — [ER] [ Moph Refer ] เพิ่มการ Link เปิด เอกสารใบส่งตัว

วัตถุประสงค์
- ยืนยันว่าเปิดเอกสารใบส่งตัวของผู้ป่วย Refer เข้าได้จากหน้าผู้ป่วย ER โดยไม่ต้องกลับไปหน้า รับ Refer เข้า

ขอบเขต Requirement
- AC ข้อ 1 (เพิ่มการ Link เปิดเอกสารใบส่งตัว)
- Policy ในคอมเมนต์ 26 พ.ย. (ลิงก์เดียวกับ modal · สิทธิ์ moph-refer-in:view ไม่ต้อง Provider ID)

ความเสี่ยง
- ลิงก์เปิดเอกสารของผู้ป่วยคนอื่น ทำให้แพทย์อ่านประวัติจาก รพ. ต้นทางผิดคน
- ผู้ใช้ที่ไม่มี Provider ID (เช่น พยาบาล) เปิดเอกสารไม่ได้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วย ER ที่รับเข้าจาก MOPH Refer (รับผู้ป่วยเข้า ER แล้ว) และ Refer มีไฟล์ใบส่งตัว
- แท็บ = เมนูขวา "ข้อมูล Refer จาก MoPH" ของหน้าผู้ป่วย ER (Visit ที่คัดกรองแล้ว) — ยืนยันตำแหน่งตอนสำรวจหน้าจอ
```

### TC-SBH-4412-001 - ตรวจสอบลิงก์เปิดเอกสารใบส่งตัวแสดงในแท็บข้อมูล Refer จาก MoPH

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : (รอยืนยัน) + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-4412-001
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user ER ที่มีสิทธิ์ดูข้อมูล MoPH Refer > เปิดหน้าผู้ป่วย ER ที่รับเข้าจาก MOPH Refer
2. กดเมนู ข้อมูล Refer จาก MoPH

## Expected Result
แท็บข้อมูล Refer จาก MoPH มีลิงก์ "เปิดเอกสารใบส่งตัว" ให้กด

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4412-002 - กดลิงก์เปิดเอกสารใบส่งตัวแล้วเปิดไฟล์ใบส่งตัวของผู้ป่วยรายนั้น

Status: Not Run · Priority: High · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : (รอยืนยัน) + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-4412-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user ER ที่มีสิทธิ์ดูข้อมูล MoPH Refer > เปิดหน้าผู้ป่วย ER ที่รับเข้าจาก MOPH Refer
2. กดเมนู ข้อมูล Refer จาก MoPH
3. กดลิงก์ เปิดเอกสารใบส่งตัว
4. ดูชื่อ-สกุล / เลขบัตรประชาชนในเอกสารที่เปิดขึ้นมา เทียบกับข้อมูลผู้ป่วยของ Visit นี้

## Expected Result
เปิดไฟล์ใบส่งตัว (PDF จาก MoPH) ได้ และชื่อ-สกุล / เลขบัตรประชาชนในเอกสารตรงกับผู้ป่วย Visit นี้

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1
```

### TC-SBH-4412-003 - ตรวจสอบเอกสารที่เปิดจากแท็บตรงกับเอกสารในหน้าต่างรายละเอียดการส่งต่อ

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : (รอยืนยัน) + QA Case : Happy + QA Type : Integration + QA Execution Type : Manual

```
TC ID: TC-SBH-4412-003
Case Type: Happy
Test Type: Integration

## Test Step
1. Login ระบบด้วย user ER ที่มีสิทธิ์ดูข้อมูล MoPH Refer > เปิดหน้าผู้ป่วย ER ที่รับเข้าจาก MOPH Refer
2. กดเมนู ข้อมูล Refer จาก MoPH > กดลิงก์ เปิดเอกสารใบส่งตัว > จดเอกสารที่เปิดได้
3. ไปหน้า ส่งต่อผู้ป่วย > รับ Refer เข้า > ค้นด้วยเลขบัตรประชาชนของผู้ป่วยรายเดียวกัน > กด ดูรายละเอียด
4. กดลิงก์ เปิดเอกสารใบส่งตัว ในหน้าต่างรายละเอียดการส่งต่อ > เทียบกับเอกสารจากข้อ 2

## Expected Result
ลิงก์ในแท็บข้อมูล Refer จาก MoPH เปิดไฟล์เดียวกับลิงก์ "เปิดเอกสารใบส่งตัว" ในหน้าต่างรายละเอียดการส่งต่อของ Refer รายเดียวกัน

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC ข้อ 1 · Policy ในคอมเมนต์ 26 พ.ย. "ลิงก์ refer_file_url ตรงไปที่ MoPH (เหมือน modal)" · ไม่กด ยืนยันผู้ป่วยมาถึงแล้ว ในหน้าต่างรายละเอียด
```

### TC-SBH-4412-004 - ตรวจสอบผู้ใช้ที่ไม่มี Provider ID เปิดเอกสารใบส่งตัวจากแท็บได้

Status: Not Run · Priority: Medium · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module : ER + QA Sub-module / Feature : (รอยืนยัน) + QA Case : Happy + QA Type : Security + QA Execution Type : Manual

```
TC ID: TC-SBH-4412-004
Case Type: Happy
Test Type: Security

## Test Step
1. Login ระบบด้วย user ER ที่มีสิทธิ์ดูข้อมูล MoPH Refer แต่ไม่มี Provider ID (เช่น พยาบาล ER) > เปิดหน้าผู้ป่วย ER ที่รับเข้าจาก MOPH Refer
2. กดเมนู ข้อมูล Refer จาก MoPH
3. กดลิงก์ เปิดเอกสารใบส่งตัว

## Expected Result
ผู้ใช้ที่ไม่มี Provider ID เห็นลิงก์และเปิดไฟล์ใบส่งตัวได้

## Test Result : (Env: Dev-X) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: Policy ในคอมเมนต์ 26 พ.ย. "สิทธิ์ moph-refer-in:view ไม่ต้อง Provider ID"
```
