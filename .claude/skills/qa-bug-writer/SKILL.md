---
name: qa-bug-writer
description: เขียนการ์ด bug (Linear) จากผลทดสอบที่ fail ด้วยภาษาอ่านง่าย ไม่ technical เกิน แต่รายละเอียดครบ — ใช้ทุกครั้งที่สร้าง/แก้การ์ด bug, report bug, หรือสรุปรายการ bug ให้ทีม
---

# QA Bug Writer

เขียนการ์ด bug ให้ **ใครอ่านก็เข้าใจทันที** (PO, dev, QA คนอื่น) ว่า **ปัญหาคืออะไร เกิดที่ไหน และแสดงอาการแบบไหน** — แล้วค่อยให้รายละเอียดทางเทคนิคสำหรับ dev แยกไว้ท้าย

หลักคิดเดียวกับการตั้งชื่อ Test Case ใน `linear-testcase-writer` ("ตรวจสอบอะไร + ที่ไหน + เงื่อนไขอะไร") — แต่สำหรับ bug คือ "เกิดปัญหาอะไร + ที่ไหน + อาการเป็นอย่างไร"

> **สไตล์ภาษา**: ตาม skill `plain-writing-th` (`.claude/skills/plain-writing-th/SKILL.md`) — skill นี้กำหนดเฉพาะ **โครงการ์ด bug** ถ้าเรื่องภาษาขัดกัน ให้ยึด `plain-writing-th`

## ขั้นตอน

1. รวบรวมข้อมูลจริงจากผลทดสอบก่อนเขียน: steps ที่ทำ, ค่าที่กรอก, ข้อความ error ที่เห็นบนจอ, HTTP status/endpoint (ถ้ามี), รูป ①②③ + วิดีโอ, จำนวนครั้งที่เกิดซ้ำ, วันเวลา, env, user, version — **ห้ามเติมข้อมูลที่ไม่มีหลักฐาน**
2. ถาม/ยืนยันกับผู้ใช้ก่อนสร้างจริง: แบ่งการ์ดอย่างไร (1 TC = 1 bug หรือรวม bug ที่ error เดียวกัน), วางใต้การ์ดไหน, template, assignee, severity
   - ก่อนสร้างการ์ดจริงทุกครั้ง **ต้องถามชื่อคนที่จะเป็น assignee จากผู้ใช้ก่อนเสมอ** ห้ามเดา ห้ามคัดลอกจากการ์ดแม่ และห้ามปล่อยว่างเองโดยไม่ถาม · เช็คบัญชีผู้สร้างตามหัวข้อ "ช่องทางสร้างและเขียนการ์ด Linear" แล้วแจ้งผู้ใช้ว่าการ์ดจะขึ้นชื่อผู้สร้างเป็นใคร ถ้าไม่ใช่ตัวผู้ใช้ให้หยุดถามก่อน เพราะชื่อผู้สร้างแก้ทีหลังไม่ได้
   - **ยกเว้น bug Regression (RG):** assignee ค่าตั้งต้น = เจ้าของบัญชีที่ใช้สร้างการ์ด (เจ้าของ key หรือบัญชีที่ `get_user("me")` คืนมา) · แสดงชื่อแล้วให้ยืนยันหรือเปลี่ยน · งานประเภทอื่นถามชื่อเหมือนเดิม
3. ตั้งชื่อตาม **สูตรชื่อการ์ด**
4. เขียนเนื้อหาตาม **โครง body** และ **สไตล์ภาษา**
5. รัน **checklist** ก่อนส่ง
6. หลังสร้าง: ตรวจด้วยการอ่านการ์ดกลับ (`get_issue`) — response ตอนสร้าง/แก้อาจเป็นค่าเก่า, ใส่ลิงก์ bug กลับไปที่การ์ด TC ต้นทาง, สรุปรายการ bug ที่การ์ดแม่ถ้ามี

## วางการ์ดไว้ที่ไหน (เทียบ scope กับ AC ก่อน)

- อ่าน AC ของการ์ด requirement ก่อนวางการ์ด bug
- **อยู่ใน AC** → เป็น sub-issue ของการ์ด requirement (`parentId`)
- **นอก AC** (เจอระหว่างทดสอบแต่ไม่ใช่สิ่งที่การ์ดนี้ทำ) → สถานะ Triage ไม่มี parent + relation `relatedTo` การ์ด requirement และ TC ต้นทาง
- ไม่แน่ใจ → ถามผู้ใช้พร้อมเหตุผลราย bug · ย้ายเข้า Triage แล้วอ่านกลับ เพราะระบบอาจเปลี่ยน priority เอง
- **bug Regression (RG) ไม่ใช้กติกา AC ด้านบน** → วางที่ team `!- Cortex Racing -!` · Project Regression Issues · Milestone = รอบที่พบ (`v{X.Y.Z}`) · status Triage · ไม่มี parent (รายละเอียดใน `qa-regression/references/linear-flow.md`)
- ตัวอย่าง SBH-1198 (check pdx / sex): SBH-3351 / 3352 อยู่ใน AC = sub-issue · SBH-3353 (แถวหาย) / 3184 (กดสร้างหลายรอบ) / 3185 = นอก AC → Triage

## Severity (มาตรฐานทีม QA · 9 พ.ย. 2569)

ใช้กับ bug จากงาน Test in cycle (CT), Regression (RG) และ Master data · **ไม่ใช้กับ Pentest** — Pentest ใช้ severity / CVSS จาก report ต้นฉบับตาม skill `pentest-workflow`

| Severity | ความหมาย |
| -- | -- |
| Critical | ระบบหรือ Core Flow ใช้ต่อไม่ได้ ข้อมูลเสียหาย กระทบความปลอดภัยผู้ป่วย หรือเงินรั่วไหล (Financial Leakage) · รวมถึงข้อมูลที่ส่งออกนอกระบบผิด เช่น ยอดเงิน รหัส หรือวันเวลาในไฟล์ส่งเบิก |
| High | ฟังก์ชันหลักพัง ไม่มีทางเลี่ยงที่ดี |
| Medium | ฟังก์ชันพังบางส่วน มีทางเลี่ยง |
| Low | เรื่องเล็ก เช่น UI หรือข้อความ |

นิยามเดียวกับชีต Lists Guide ใน `Master_Regression_Template.xlsx` (README v1.2) และเด็ค "Regression Bug Priority Assessment Process" (พ.ย. 2569) — สรุปไว้ที่ `qa-regression/references/bug-priority.md` · แก้ที่หนึ่งต้องแก้อีกที่ให้ตรงกัน
- **RG เพิ่ม:** UI หรือข้อความที่ผิด TOR ไม่ใช่ Low ต้องยกระดับการแก้ · ถ้ากระทบความปลอดภัยผู้ป่วย (เช่น แสดงชื่อยา ขนาดยา หรือค่า Lab ผิด) ให้เป็น High หรือ Critical

- **ฟังก์ชันหลัก** = ทุก step ใน Scenario ของชีต E2E core flow · ถ้าไม่อยู่ใน E2E core flow ให้นับเป็นฟังก์ชันหลักเมื่อตอบ "ใช่" ข้อใดข้อหนึ่ง: (1) ถ้าใช้ไม่ได้ ผู้ใช้ทำงานหลักของ Module ไม่จบ (2) คนไข้ทุกรายหรือเกือบทุกรายต้องผ่านจุดนี้ (3) ผลลัพธ์ถูกส่งต่อไปใช้งานจริง เช่น Order ไปห้องยา ไฟล์ส่งเบิกไป สปสช. · ไม่ใช่ฟังก์ชันหลัก: Filter, Sort, Export รายงาน, การแสดงผลเสริม
- ประเมินจากผลต่อผู้ใช้ ผู้ป่วย หรือโรงพยาบาล **ไม่ใช่จากต้นเหตุ** — bug จาก master data ก็เป็น Critical ได้ (เช่น ยาไม่มีราคาตามสิทธิ แล้วไม่เกิด claim)
- ประเมินจากกรณีแย่ที่สุดที่เกิดได้จริง แล้วเขียนเหตุผลสั้น ๆ เป็นภาษาผู้ใช้ไว้ใต้บรรทัด Severity (`* Remark:`) · ถ้ายังไม่ได้ตรวจสิ่งที่จะเปลี่ยนระดับ (เช่น ไฟล์ Export) ให้เขียนว่ายังไม่ได้ตรวจ และระดับจะเปลี่ยนเป็นอะไรถ้าผลออกมาอีกแบบ
- **ใครตั้ง:** QA ตั้ง Severity ในเนื้อการ์ด และตั้งช่อง Priority ของ Linear ตอน Log Bug → PO / PM ยืนยันหรือปรับ Priority ตอน Triage · Remark ท้ายใส่ "รอ PO / PM ยืนยัน Priority"

## Priority (มาตรฐานทีม QA · 10 พ.ย. 2569)

- **QA ตั้งช่อง Priority ทุกการ์ด bug** (CT / RG / Master data) ตอน Log Bug · PO / PM ยืนยันตอน Triage
- **มี Impact** (งาน RG ที่กรอก Impact ในชีต E2E core flow) → Priority = Severity × Impact ตาม Matrix ในชีต Lists (README B17)

  | Severity \ Impact | Extensive | Significant | Moderate | Minor |
  | -- | -- | -- | -- | -- |
  | Critical | Urgent | Urgent | High | High |
  | High | Urgent | High | High | Medium |
  | Medium | High | High | Medium | Medium |
  | Low | Medium | Medium | Low | Low |

- **ไม่มี Impact** → ใช้ Severity ตรงตัว: Critical → Urgent · High → High · Medium → Medium · Low → Low
- **กฎ TOR:** bug ในงานที่ TOR = Yes **ขวาง Release** → ได้ Medium / Low ให้ตั้ง Priority อย่างน้อย High · **ไม่เปลี่ยน Severity** · เขียนใน Remark ว่าอยู่ใน TOR · ในไฟล์ Regression สูตรยกให้เองและ Release Gate = Blocking
- **ปล่อย bug ที่ขวาง Release:** ถ้า PO / PM จะให้ Go ต้อง comment "Approved" ในการ์ด Summary Regression (QA Lead เตรียมตอน Day 0) → QA Lead บันทึก Risk Log (Approval Level = CAB) → Release Gate = Accepted (CF) · ไม่ตอบภายในเส้นตาย = ไม่อนุมัติ · **เส้นตาย = วันประชุมกับ PO / PM** · bug Critical / High ที่ไม่ block flow หลัก PO / PM ตัด scope ไป version ย่อยหรือ version ถัดไปได้ ถ้าไม่ตัดต้องแก้ให้เสร็จก่อนผลรอบนั้นจึงผ่าน
- **ขั้นตอนสรุป Regression:** เทสและ Retest จบศุกร์ 15:00 → QA สรุปผลและ Priority (อาจถึงจันทร์–อังคาร) → ส่งการ์ด Summary + bug logs ให้ PO / PM ช้าสุดวันอังคาร → PO / PM ตัดสินผ่าน comment ในการ์ด Summary Regression → QA Lead ลง Risk Log และเปลี่ยน status ในไฟล์ Regression → Dev Lead ทำการ Release · ไทม์ไลน์เต็มอยู่ที่ `qa-regression/references/process-timeline.md`
- **กลุ่มการแก้ (RG):** ประเมินกลุ่ม 1–4 เบื้องต้นเขียนใน Description ด้วย (กลุ่ม 1 Blocker แจ้ง Cortex Dev X QA ทันที) · Priority บอกความรุนแรง กลุ่มบอกว่าแก้ใน release ไหน · เวลาแก้จริง PO / PM ตกลงตามความจำเป็นและ TOR ของทีม project (`qa-regression/references/bug-priority.md`)
- ย้ายการ์ดเข้า Triage แล้ว**อ่านกลับ** เพราะระบบอาจเปลี่ยน Priority เอง ถ้าเปลี่ยนให้ตั้งกลับเป็นค่าที่ QA ตั้ง

แยกตามประเภทงาน (แต่ละงานมีเงื่อนไขของตัวเอง ห้ามใช้แบบเดียวกันทั้งหมดโดยไม่ดูประเภทงาน):

| | Test in cycle (CT) | Regression (RG) | Master data |
| -- | -- | -- | -- |
| Severity ในการ์ด | ✅ | ✅ | ✅ |
| Impact | — | ✅ กรอกในชีต E2E core flow: Extensive (ทั้งโรงพยาบาล / หลายแผนก) · Significant (ผู้ใช้จำนวนมากใน Module) · Moderate (บางกลุ่ม / บางเคส) · Minor (น้อยมาก) | — |
| Priority (ช่องใน Linear) | QA ตั้งจาก Severity → PO / PM ยืนยัน | QA ตั้งตาม Bug Priority ในไฟล์ (Excel คำนวณ Severity × Impact + กฎ TOR) · ยังไม่มี Impact ใช้ Severity → PO / PM ยืนยัน | QA ตั้งจาก Severity → PO / PM ยืนยัน |
| กฎ TOR | QA ตั้ง Priority ≥ High + เขียนใน Remark | สูตร Excel ทำให้ + เขียนใน Remark | QA ตั้ง Priority ≥ High + เขียนใน Remark |
| ที่วาง | ตาม "วางการ์ดไว้ที่ไหน" | team `!- Cortex Racing -!` · Project Regression Issues · Milestone รอบที่พบ · Triage | ตามการ์ดตัวอย่าง COR-4715 |
| ชื่อการ์ด | สูตรชื่อการ์ด | `[Site][REG][Bug][Module][Sub-module] - อาการ` · bug ของ Master Data ใช้ `[Master Data / Bug]` | ตามการ์ดตัวอย่าง COR-4715 |
| Label | — | `QA Run : Regression Test` · `QA : Bug` · `QA Module : {Module}` · Site (`TMH-` / `NUH-` / `SBH-` / `ALL-`) · VERSION ของรอบที่พบ · ไม่ใช้ `regression-fail` / `must-fix` | — |
| Assignee | ถามผู้ใช้ | ค่าตั้งต้นเจ้าของบัญชีที่ใช้สร้างการ์ด แล้วยืนยัน | ถามผู้ใช้ |
| รูปแบบการ์ด | skill นี้ | โครง body ของ skill นี้ + Description มี Scenario ID หรือ TC ID, Environment / Build, กลุ่มการแก้เบื้องต้น · ตัวอย่างการ์ดจริง COR-4801 (Bug) และ COR-4809 (Master Data / Bug) · ได้เลข issue แล้วคนใส่ Defect ID ในไฟล์ Regression (E2E คอลัมน์ O หรือ Card Test Cases คอลัมน์ I) | ตามการ์ดตัวอย่าง COR-4715 |

## สูตรชื่อการ์ด

```
[Bug][<Module>][<Form/Feature>] - <ทำอะไร> ใน <ที่ไหน> แล้ว <อาการที่ผู้ใช้เห็น>
```

- **ทำอะไร** = กิจกรรมที่ผู้ใช้ทำตอนเจอปัญหา (กด Save, เพิ่มค่าใช้จ่าย, แก้ Dx)
- **ที่ไหน** = หน้าจอ/tab/form ที่ผู้ใช้รู้จัก (Safety Checklist ใน Operation Detail)
- **อาการ** = สิ่งที่ผู้ใช้เห็นหรือผลกระทบ (ข้อมูลไม่ถูกบันทึก, ปุ่มหมุนค้าง, ขึ้นข้อความ error)
- ใช้ภาษาไทยเป็นหลัก ชื่อเมนู/ปุ่มให้สะกดตามหน้าจอจริง
- ข้อความ error บนจอใส่ในชื่อได้ถ้าสั้นและช่วยค้นหา — แต่ **ไม่ใส่ status code / endpoint ในชื่อ**
- **bug Regression (RG)** ใช้ prefix `[Site][REG][Bug][Module][Sub-module] - ` แทน `[Bug][<Module>][<Form/Feature>] - ` · ส่วนอาการยังเขียนตามหลัก ทำอะไร + ที่ไหน + อาการ · เช่น `[SBH][REG][Bug][Claim][E-Claim OPD] - ระบบแจ้งให้ระบุ OPD.typeIn แต่ฟอร์มแก้ไขข้อมูล OPD ไม่มีช่องให้กรอก`

| ❌ ไม่ดี | ✅ ดี |
| -- | -- |
| กด Save แล้วไม่บันทึก (412 ที่ ehrbase contribution) ไม่มี error บน UI | กด Save ใน Safety Checklist (Operation Detail) แล้วข้อมูลไม่ถูกบันทึก และไม่มีข้อความแจ้งเตือน |
| Add charge failed surgical operation detail input invalid | เพิ่มค่าใช้จ่ายใน OR Charges ไม่ได้ ขึ้นข้อความ "surgical operation detail input invalid" |
| Post-anesthesia bug | กด Save ใน Post-anesthesia แล้วปุ่มหมุนค้าง ข้อมูลไม่ถูกบันทึก |

## โครง body (ตาม template QA Bug)

คงหัวข้อของ template ไว้ครบตามลำดับ แล้วเขียนเนื้อหาแต่ละส่วนแบบนี้:

```
# Test Result

### 1. Description:
* User / Env / Version / Date/Time / Severity (+ เหตุผลสั้น ๆ เป็นภาษาผู้ใช้)
* etc.,: OR / HN / ข้อมูลอ้างอิงอื่น
* TC ต้นทาง: <ลิงก์การ์ด TC>

### 2. Steps reproduce:
1. ... (ทีละขั้น ระบุเมนูที่กด ค่าที่กรอกจริง เช่น สินค้า "Adrenaline" จำนวน 1)
n. ขั้นที่เห็นปัญหา (เช่น Reload แล้วเปิดหน้าเดิม)

### 3. Actual Result:
* ปัญหา: <1 ประโยค ว่าเกิดอะไรขึ้น>
* เกิดที่: <Module › Tab › Form>
* อาการ: <ผู้ใช้เห็นอะไร ผู้ใช้จะเข้าใจผิดอย่างไร ผลกระทบคืออะไร>
* เกิดซ้ำ: <กี่รอบ / ทุกครั้งหรือไม่>
* ข้อสังเกต: <สิ่งที่เห็นจริงที่ช่วยไล่ปัญหา เช่น form เดียวกันอีกฝั่งบันทึกได้> (ถ้ามี)

① ก่อนกด ... — รูป
② หลังกด ... — รูปที่เห็นปัญหา
③ หลัง Reload — รูปที่ยืนยันผล
🎬 วิดีโอทั้ง flow

**รายละเอียดสำหรับ dev**
* request ที่ล้มเหลว: `<status> <METHOD> <endpoint>`
* ข้อความ error ฉบับเต็ม (ถ้ามี)
* สิ่งที่ต้องให้ dev ยืนยัน (ถ้ามี) — เขียนเป็นคำถาม ไม่ใช่ข้อสรุป

### 4. Expected Result:
* สิ่งที่ควรเกิด เป็นภาษาผู้ใช้ (บันทึกสำเร็จ / reload แล้วข้อมูลยังอยู่ / ถ้าบันทึกไม่ได้ต้องแจ้งผู้ใช้)
```

## สไตล์ภาษา

- **เล่าจากมุมผู้ใช้ก่อน** — "กด Save แล้วหน้าจอไม่แจ้งอะไรเลย ผู้ใช้จะเข้าใจว่าบันทึกแล้ว แต่ reload แล้วค่าหาย" ดีกว่า "contribution 412, silent fail"
- **ประโยคสั้น 1 ใจความ** ต่อ bullet
- **ศัพท์ technical** (status code, endpoint, composition, payload, graphql) → ย้ายไปหัวข้อ "รายละเอียดสำหรับ dev" เสมอ ห้ามตัดทิ้ง เพราะ dev ต้องใช้
- คำที่คนทั่วไปไม่รู้จัก เช่น "silent fail", "toast" → เขียนเป็นภาษาธรรมดา ("ไม่มีข้อความแจ้งเตือน", "ขึ้นข้อความแจ้งเตือนมุมจอ")
- ข้อความ error ที่ระบบแสดง ให้คัดลอกตามจริงในเครื่องหมายคำพูด ห้ามแปล/ย่อจนความหมายเปลี่ยน
- **ห้ามเดาสาเหตุ** — ถ้ายังไม่ยืนยัน ให้เขียนเป็น "ต้องให้ dev ยืนยันว่า ..." ห้ามใช้ "น่าจะเพราะ ..." / "มักเกิดจาก ..." เป็นข้อสรุป
- Severity ให้เหตุผลเป็นผลกระทบต่อผู้ใช้ (ข้อมูลหายโดยไม่รู้ตัว / เพิ่มค่าใช้จ่ายไม่ได้) ไม่ใช่เหตุผลทางเทคนิค
- **ห้ามอ้างรหัสภายใน** ของเอกสาร QA (เช่น "B1", "ข้อสังเกต O1", "K8", เลข task `T###`) — คนอ่านการ์ดไม่มีเอกสารนั้น ให้เขียนสิ่งที่รหัสหมายถึง หรืออ้างเลขการ์ด bug / TC แทน (ผู้ใช้กำหนด 28 พ.ย. 2569)
- รูป ①②③ และวิดีโอ ชื่อไฟล์ต้องบอก TC และรอบ เช่น `TC-COR-1834-010-r2-01-account.png` (การ์ดเก็บแค่ชื่อไฟล์ ไม่มีโฟลเดอร์) — รูปแบบเต็มอยู่ใน skill `agent-app-testing` หัวข้อ "ชื่อไฟล์หลักฐาน"

### ตัวอย่าง Actual Result

❌ technical เกิน:
```
* กด Save แล้ว request contribution ได้ 412 Precondition Failed
* UI ไม่แสดง error (silent fail)
```

✅ อ่านง่ายและครบ:
```
* ปัญหา: เปลี่ยนคำตอบใน Safety Checklist แล้วกด Save ข้อมูลไม่ถูกบันทึก
* เกิดที่: OR case › Operation Detail › Safety Checklist
* อาการ: กด Save แล้วหน้าจอไม่แจ้งอะไรเลย ผู้ใช้จะเข้าใจว่าบันทึกแล้ว แต่พอ reload คำตอบกลับเป็นค่าเดิม
* เกิดซ้ำ: ทุกครั้งที่ลอง (2 รอบ)

รายละเอียดสำหรับ dev
* request ที่ล้มเหลว: `412 POST /ehrbase/rest/openehr/v1/ehr/{ehr_id}/contribution`
```

## สรุปรายการ bug ที่การ์ดแม่

ตาราง 1 แถวต่อ bug: `# | Bug card | ที่ไหน (Tab > Form) | อาการ (ภาษาผู้ใช้ 1 ประโยค) | Severity | TC ต้นทาง` + ลิงก์ผลทดสอบเต็ม + สิ่งที่ไม่ได้รวมเป็น bug พร้อมเหตุผล

## Checklist ก่อนส่ง

- ทุกข้อเท็จจริงมาจากรายการที่ทดสอบจริง — ข้อมูลของผู้ป่วย / record อื่นห้ามเขียนเหมือนเป็นของรายนี้ (เช่น ค่า API ของผู้ป่วยรายอื่น) ถ้ายังไม่ได้เช็คให้เขียนว่า "ยังไม่ได้เช็ค"
- อาการที่เขียนต้องทำจริงจนเห็น (เห็นแค่ tag ยังไม่พอ ต้องกดแล้วดูค่า)
- เลข TC ในเนื้อความครอบด้วย backtick (`TC-SBH-1198-012`) — ไม่งั้น Linear แปลงส่วน SBH-1198 เป็นลิงก์
- วางการ์ดตาม scope ของ AC แล้ว (sub-issue หรือ Triage)
- Severity ตรงตามนิยามในหัวข้อ Severity ของประเภทงานนั้น · มี Remark บอกเหตุผล · ระบุ TOR ถ้างานอยู่ใน TOR
- ตั้งช่อง Priority ตามหัวข้อ Priority แล้ว (Severity × Impact หรือ Severity ตรงตัว · TOR ≥ High) · อ่านกลับหลังย้ายเข้า Triage
- ชื่อการ์ดบอกครบ ทำอะไร + ที่ไหน + อาการ และไม่มี status code / endpoint
- Actual Result มี ปัญหา / เกิดที่ / อาการ / เกิดซ้ำ ครบ
- คนที่ไม่ใช่ dev อ่าน 3 บรรทัดแรกของ Actual Result แล้วเข้าใจว่าเกิดอะไร
- รายละเอียด technical ยังอยู่ครบในหัวข้อสำหรับ dev
- Steps ทำตามได้จริงโดยไม่ต้องถาม (มีเมนู ค่าที่กรอก จุดที่เห็นปัญหา)
- มีรูป ①②③ + วิดีโอ และลิงก์ TC ต้นทาง
- ไม่มีการเดาสาเหตุเป็นข้อสรุป
- ไม่มีรหัสภายในของเอกสาร QA (B1, O1, K8, T### ฯลฯ) · ชื่อรูป / คลิปบอก TC และรอบ
- **RG:** team / Project Regression Issues / Milestone / Triage ถูก · ชื่อขึ้นต้น `[Site][REG]` · label ครบ 5 กลุ่ม · มี Scenario ID หรือ TC ID และกลุ่มการแก้ใน Description · บอกผู้ใช้ให้ใส่เลข issue ในไฟล์ Regression

## ช่องทางสร้างและเขียนการ์ด Linear

- ถ้าโปรเจกต์มี wrapper `agent-bus/linear.mjs` (จากแม่แบบ skill `agent-bus`) ให้สร้างการ์ด แก้การ์ด comment และอัปโหลดไฟล์ผ่าน wrapper ไม่ใช้ Linear connector: `node --env-file=.env agent-bus/linear.mjs <คำสั่ง>` (`create`, `update`, `comment`, `upload`, `attach`, `--dry-run`) · ผู้สร้างการ์ดจะเป็นเจ้าของ `LINEAR_API_KEY` เสมอ ไม่ขึ้นกับบัญชีที่ login ใน Claude
- **ก่อนสร้างหรือแก้จริงทุกครั้ง** รัน `whoami` หรือคำสั่งเขียนด้วย `--dry-run` เพื่อดูชื่อเจ้าของ key แจ้งชื่อนั้นให้ผู้ใช้ ถ้าไม่ใช่ตัวผู้ใช้ให้หยุดถาม แล้วค่อยรันจริงเมื่อชื่อถูก เพราะ wrapper พิมพ์ชื่อแล้วเขียนต่อทันที และชื่อผู้สร้างแก้ทีหลังไม่ได้ · ตั้ง `LINEAR_EXPECTED_USER=<ชื่อของผู้ใช้ใน Linear>` ใน `.env` เพื่อให้ wrapper หยุดเองเมื่อ key เป็นของคนอื่น
- **`create` รับไฟล์ JSON** (`team`, `title`, `description` หรือ `descriptionFile`, `parent`, `project`, `labels`, `state`, `priority`, `assignee`): **ใส่ `assignee` ตามที่ผู้ใช้ตอบเสมอ** (ชื่อคน หรือ `none`) ห้ามปล่อยว่าง เพราะค่าตั้งต้นของ wrapper คือเจ้าของ key ซึ่งจะข้ามกฎถามชื่อ assignee
- **ถ้า wrapper ปฏิเสธเพราะไม่มีสิทธิ์ `linear-write` หรือระบุตัวผู้เรียกไม่ได้:** ส่งงานให้ตัวรับที่มีสิทธิ์ผ่าน agent-bus (หน้าที่ `linear-writer`) หรือแจ้งผู้ใช้ **ห้ามย้ายไปใช้ Linear connector เอง** เพราะข้ามนโยบายสิทธิ์ของทีมและผู้สร้างจะเป็นบัญชีของ connector · AI ที่ไม่ใช่ Claude Code ตั้ง `AGENT_BUS_ME=<ชื่อ>` นำหน้าคำสั่ง
- ไม่มี wrapper หรือไม่มี key (ยังไม่ได้ติดตั้งหรือไม่ได้ตั้ง): ใช้ Linear connector แล้วเช็ก `get_user("me")` แจ้งผู้ใช้เหมือนเดิม
- ใช้ key ของตัวเองเท่านั้น ห้ามพิมพ์ key ลงการ์ด ไฟล์ หรือแชต · วิธีตั้ง key และสิทธิ์ `linear-write` ดู skill `agent-bus`

## Skill update log

`2026-12-02` — ปรับหัวข้อ "ช่องทางสร้างและเขียนการ์ด Linear" ตามผล review: ต้องรัน `whoami` หรือ `--dry-run` ดูชื่อเจ้าของ key ก่อนสร้างจริง (wrapper ไม่หยุดเอง), ใส่ `assignee` ใน JSON ของ `create` เสมอ, และกรณีถูก wrapper ปฏิเสธเพราะไม่มีสิทธิ์ `linear-write` ห้ามย้ายไปใช้ connector

`2026-12-02` — เพิ่มหัวข้อ "ช่องทางสร้างและเขียนการ์ด Linear": สร้าง/แก้/comment/อัปโหลดผ่าน wrapper `agent-bus/linear.mjs` เมื่อมี (ผู้สร้างเป็นเจ้าของ key) แทนการเช็ก `get_user("me")` ของ connector · ยังคงกฎถามชื่อ assignee

`2026-11-28` — สไตล์ภาษาเพิ่ม 2 ข้อตามผู้ใช้: ห้ามอ้างรหัสภายใน (B1, O1, K8, T###) ในการ์ด ให้เขียนความหมายหรือเลขการ์ดแทน · ชื่อรูป / คลิปต้องบอก TC และรอบ (ชี้ไป `agent-app-testing`) · เพิ่ม 1 ข้อใน checklist

`2026-11-27` — อัปเดตส่วน Regression (RG) ให้ตรงเด็ค Process / Bug Priority (ข้อตกลงกับ PO / PM) และ README v1.2: ที่วาง (Regression Issues · Milestone · Triage ไม่มี parent), ชื่อ `[Site][REG][Bug][Module][Sub-module]`, label ชุด v1.2, assignee ค่าตั้งต้น `get_user("me")` แล้วยืนยัน (ข้อตกลงผู้ใช้ · งานอื่นถามเหมือนเดิม), เส้นตาย CAB = วันประชุม PO / PM + กติกาตัด scope, ไทม์ไลน์สรุป, กลุ่มการแก้ 1–4, หมายเหตุ Severity RG · เลิกอ้าง `docs/TMH_Regression_v2.9.0_Final.xlsx` และการ์ดตัวอย่าง COR-4722 (แบบเก่า ไม่มี label) · ใช้คู่กับ skill `qa-regression`

`2026-11-10` — เพิ่มหัวข้อ "Priority": QA ตั้งช่อง Priority ทุกการ์ด bug (CT / RG / Master data) ตอน Log Bug → PO / PM ยืนยันตอน Triage · Severity × Impact ถ้ามี ไม่มีใช้ Severity ตรงตัว · กฎ TOR = ขวาง Release (Priority ≥ High) · ปล่อยได้เมื่อ PO / PM comment อนุมัติในการ์ด Summary Regression + Risk Log (CAB) · ขั้นตอนสรุป Day 5 / จันทร์ → ส่งวันอังคาร · การ์ด Master Data ใส่ Priority แล้ว (เดิมไม่ใส่) · แก้ตาราง CT / RG / Master data + checklist

`2026-11-09` — เพิ่มหัวข้อ "Severity": นิยาม 4 ระดับ (ตรงกับไฟล์ Regression) · นิยามฟังก์ชันหลัก · ประเมินจากผลไม่ใช่ต้นเหตุ · กฎ TOR ยก Priority ไม่ยก Severity · QA ตั้ง Severity → PO จัด Priority · ตารางแยก CT / RG / Master data (Pentest ไม่ใช้ ใช้ CVSS จาก report) + checklist 1 ข้อ

`2026-10-29` — เพิ่มหัวข้อ "วางการ์ดไว้ที่ไหน" (ใน AC = sub-issue · นอก AC = Triage + related) และ checklist 4 ข้อ (ข้อเท็จจริงจาก record ที่ทดสอบจริง · ทำจริงจนเห็นอาการ · ครอบเลข TC ด้วย backtick · วางตาม scope) — บทเรียน SBH-1198

`2026-10-22` — ขั้นตอนข้อ 2: บังคับถามชื่อ assignee ก่อนสร้างการ์ดทุกครั้ง + เช็คบัญชี connector ด้วย `get_user("me")` (เหตุ: SBH-2885 ถูกสร้างเป็นชื่อบัญชีอื่นโดยไม่ได้ถาม)

`2026-10-20` — สร้าง skill: สูตรชื่อการ์ด bug (ทำอะไร + ที่ไหน + อาการ), โครง body ตาม QA Bug, สไตล์ภาษาอ่านง่าย (technical ย้ายไปหัวข้อสำหรับ dev), ตัวอย่างดี/ไม่ดี, ตารางสรุปการ์ดแม่, checklist
