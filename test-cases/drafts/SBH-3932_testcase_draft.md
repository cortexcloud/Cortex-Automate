# Draft Test Structure — SBH-3932

> สถานะ: **สร้างใน Linear แล้ว 13 พ.ย. 2026** — ผู้ใช้พิมพ์ "สร้างได้ assign ผม" · EXE `SBH-4131` · HPY `SBH-4132` (TC 001–032) · UHP `SBH-4133` (TC 033–041) · EDG `SBH-4134` (TC 042–046) · connector เป็นบัญชี Pearsu · assignee Suchat ทุกใบ · TC สถานะ Not Run
> - เลข TC → SBH: เรียงต่อกัน 001=4135 … 046=4180 (TC-nnn = SBH-(4134+nnn))
> - ชุดนี้ = EXE 1 + Scenario 3 (HPY / UHP / EDG) + TC 46 = 50 ใบ
> - การ์ดยังไม่มี Sub-Issue · สถานะการ์ด In Review · PR: cortex-ui #2862 / #2867 · cortex-api #3175 / #3212 ("show linked secondary hn history (and allergies) on primary hn") ตรงกับ label VERSION 2.10.0
> - คอมเมนต์ผู้พัฒนา (Thanadon, 9 พ.ย.): "คุยอีกทีว่าจะแตกการ์ดเป็น มี hn หรือ ไม่มี แล้วทีนี้ ถ้ามี hn จะทำยังไง?" → scope อาจเปลี่ยน
> - ใส่เฉพาะ TC ที่จะทดสอบจริง · ชื่อ TC ไม่มี `[Required]` นำหน้า · body ของ TC ใช้รูปแบบ SBH-1972
> - **ผู้ใช้ยืนยันค่าแล้ว 13 พ.ย. 2026** ("ใช้ตามที่เสนอได้เลย"): Run Type CT · Version 2.10.0 · Env Dev-X · `QA Module : ER` · `QA Sub-module / Feature : EMR` (มี label อยู่แล้ว) · ข้อ G แยก 1 เมนู 1 TC
> - Unmerge: ผู้ใช้คาดว่าอยู่ที่หน้าเวชระเบียน (เมนู ⋮ ของข้อมูลผู้ป่วย) — ชื่อปุ่มจริงยืนยันตอนสำรวจ Dev-X
> - ยังไม่ได้สำรวจ Dev-X — Test Step / ชื่อเมนูอิงรูปในการ์ด + ความรู้หน้าจอเดิม (screens/er.md "Merge HN ไม่อยู่ใน ER")

Requirement: SBH-3932 — [ER] [ Merge ] Merge ประวัติการรักษาของ HN รอง มาที่ HN ใหม่
URL: https://linear.app/cortexcloud/issue/SBH-3932
Project: [SBH] ER · Team: SBH Project · Milestone: ER - เก็บตก, edge case · Priority: High · Estimate 2 · State: In Review
Labels: 🍄 Improvement · VERSION 2.10.0 · Natthaphat ( MOD ) 🙈 · Assignee: Thanadon (Modern) · สร้างโดย Natthaphat(MOD)
Relations: ไม่มี · Sub-Issue: ไม่มี
Scope / Version = 2.10.0 (จาก label VERSION 2.10.0 + ชื่อ PR)

สรุปการ์ด
- ผู้ป่วยไม่ระบุตัวตนมา ER ได้ HN ใหม่ (HN รอง) ทั้งที่มี HN เดิม (HN หลัก) → ปิด Visit + บัญชีของ HN รองก่อน → เชื่อมโยง (Merge) เข้า HN หลัก
- ปัจจุบันเชื่อมโยงได้ HN รองถูกล็อก แต่**ประวัติของ HN รองไม่แสดงใน HN หลัก** (เคส UAT: HN รอง 6904932 → HN หลัก 6904915)
- Goal: เชื่อมโยงแล้วเห็นประวัติของ HN รองทั้งหมดใน HN หลัก (อ่านรวมตอนแสดง ไม่ย้ายข้อมูลต้นทาง) · ทำงานต่อบน HN หลักเท่านั้น

## เกณฑ์ → TC

| AC | เรื่อง | TC |
|---|---|---|
| AC-A1 | เชื่อมโยง HN รอง → HN หลักสำเร็จ · HN รองถูกล็อก | 001 |
| AC-A2 | preflight บล็อก: Visit เปิด / Admission เปิด / บัญชีเปิด / CID ไม่ตรง / ต่างสาขา / chain | 033–038 |
| AC-A3 | ไม่มีสิทธิ์ `patient:merge` เชื่อมโยงไม่ได้ | 039 |
| AC-B1 | ประวัติการรักษา HN หลักแสดง Visit ทั้ง 2 HN · เรียงใหม่ → เก่า | 002 · 003 |
| AC-B2 | รายการจาก HN รองมีป้าย HN ต้นทาง | 004 |
| AC-B3 | รายละเอียด Encounter ของ HN รอง: Diagnosis / Order ยา / Lab / Imaging / Notes / Vital signs | 005–010 |
| AC-B4 · B5 | API resolve HN + batch · query openEHR ด้วย EHR ID ทั้ง 2 | ไม่ทำ TC แยก (technical) — ผลที่ผู้ใช้เห็นอยู่ใน 005–010 (Notes = openEHR) |
| AC-B6 | HN หลักผูก HN รองหลายตัว ประวัติแสดงรวมทุกตัว | 042 |
| AC-C1 | Allergy · High Alert ของ HN รองขึ้น banner HN หลัก | 025 · 026 |
| AC-C2 | CDSS แจ้งเตือนแพ้ยาจาก allergy ของ HN รอง | 027 |
| AC-C3 | allergy ซ้ำ 2 HN แสดงครั้งเดียว + ระบุแหล่งที่มา | 043 |
| AC-D1 | ข้อมูล HN รองใน HN หลักเป็น read-only | 040 |
| AC-D2 | เปิด Visit / สั่ง order / บันทึกใหม่ ได้เฉพาะ HN หลัก | 028 · 041 |
| AC-D3 | ค้นหา HN รอง → แจ้ง "HN นี้ถูกผูกกับ HN หลัก xxxxx" · พาไป HN หลัก | 031 · 032 |
| AC-D4 | indicator การเชื่อมโยงบนหน้าผู้ป่วยทั้ง 2 HN | 029 · 030 |
| AC-E1 | Unmerge → ประวัติ HN รองหายจาก HN หลัก · กลับไปแสดงที่ HN รอง ไม่สูญหาย | 044 · 045 |
| AC-E2 | Unmerge → HN รองถูกปลดล็อก | 046 |
| AC-F1 | audit log การผูก / unmerge | ไม่ทำ TC — การ์ดไม่บอกว่าดู log ที่หน้าจอไหน (gap) |
| AC-F2 | ไม่แก้ hn / ehr_id ใน record เดิม | ไม่ทำ TC (ตรวจระดับฐานข้อมูล) — ผลที่ผู้ใช้เห็นอยู่ใน 045 |
| AC-F3 | response time ช้าลงไม่เกิน X% | ไม่ทำ TC — การ์ดยังไม่กำหนดค่า X |
| AC-F4 | unit test resolver + integration test API | ไม่ทำ TC — งานของทีมพัฒนา |
| G 1.1 / 1.2 / 1.4–1.6 | ประวัติการแพ้ · รายการคัดกรอง · ประวัติการนัดหมาย · ประวัติทางการแพทย์ · หัตถการ | 011–015 |
| G 1.3 | ประวัติการรักษา | ครอบด้วย 002 แล้ว |
| G 2.1–2.4 | Drug profile · ประวัติใบยา · ประวัติ Reconcile Med · ประวัติวัคซีน | 016–019 |
| G 3.1–3.5 | Lab result · ประวัติ Patho · รายการคำสั่ง Pathology · ประวัติคำสั่ง ธาลัสซีเมีย · รายการเก็บ Specimen | 020–024 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | ตรวจสอบเชื่อมโยง HN รองเข้ากับ HN หลักสำเร็จเมื่อ HN รองปิด Visit และบัญชีแล้ว | เชื่อมโยงสำเร็จ · หน้า HN รองแสดง "ถูกล็อก · ผู้ป่วยหลัก HN <HN หลัก>" · ปุ่ม Visit ใหม่ / แก้ไขข้อมูลผู้ป่วยของ HN รองกดไม่ได้ |
| 002 | HPY | ตรวจสอบประวัติการรักษาของ HN หลักแสดง Visit ของ HN รองรวมกับ Visit ของ HN หลัก | รายการ Encounter มีทั้ง Visit ของ HN หลักและ Visit ER ของ HN รอง |
| 003 | HPY | ตรวจสอบรายการ Visit ในประวัติการรักษาของ HN หลักเรียงตามวันที่ใหม่ไปเก่า | Visit ที่ใหม่กว่าอยู่บนสุด เรียงลงไปถึง Visit ที่เก่าที่สุด ไม่แยกกลุ่มตาม HN |
| 004 | HPY | ตรวจสอบรายการที่มาจาก HN รองแสดงป้ายบอก HN ต้นทาง | ทุกรายการจาก HN รองมีป้าย เช่น "จาก HN <HN รอง>" · รายการของ HN หลักไม่มีป้าย |
| 005 | HPY | ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Diagnosis | Diagnosis ตรงกับที่บันทึกใน Visit ของ HN รอง |
| 006 | HPY | ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Order ยา | Order ยาตรงกับที่สั่งใน Visit ของ HN รอง |
| 007 | HPY | ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Lab | รายการ Lab + ผลตรงกับ Visit ของ HN รอง |
| 008 | HPY | ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Imaging | รายการ Imaging ตรงกับ Visit ของ HN รอง |
| 009 | HPY | ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Clinical notes | ER Physician Note / Nurse Note ของ HN รองแสดงครบ เนื้อหาตรงกับที่บันทึก |
| 010 | HPY | ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Vital signs | Vital signs ตรงกับที่บันทึกใน Visit ของ HN รอง |
| 011 | HPY | ตรวจสอบเมนูประวัติการแพ้ของ HN หลักแสดงรายการแพ้ของ HN รอง | รายการแพ้ของ HN รองแสดงรวมกับของ HN หลัก |
| 012 | HPY | ตรวจสอบเมนูรายการคัดกรองของ HN หลักแสดงการคัดกรองของ HN รอง | การคัดกรอง ER ของ HN รองแสดงในรายการ |
| 013 | HPY | ตรวจสอบเมนูประวัติการนัดหมายของ HN หลักแสดงนัดหมายของ HN รอง | นัดหมายของ HN รองแสดงในรายการ |
| 014 | HPY | ตรวจสอบเมนูประวัติทางการแพทย์ของ HN หลักแสดงข้อมูลของ HN รอง | ประวัติทางการแพทย์ของ HN รองแสดงรวมกับของ HN หลัก |
| 015 | HPY | ตรวจสอบเมนูหัตถการของ HN หลักแสดงหัตถการของ HN รอง | หัตถการของ HN รองแสดงในรายการ |
| 016 | HPY | ตรวจสอบเมนู Drug profile ของ HN หลักแสดงยาของ HN รอง | ยาของ HN รองแสดงใน Drug profile |
| 017 | HPY | ตรวจสอบเมนูประวัติใบยาของ HN หลักแสดงใบยาของ HN รอง | ใบยาของ HN รองแสดงในรายการ |
| 018 | HPY | ตรวจสอบเมนูประวัติ Reconcile Med ของ HN หลักแสดงรายการของ HN รอง | Reconcile Med ของ HN รองแสดงในรายการ |
| 019 | HPY | ตรวจสอบเมนูประวัติวัคซีนของ HN หลักแสดงวัคซีนของ HN รอง | วัคซีนของ HN รองแสดงในรายการ |
| 020 | HPY | ตรวจสอบเมนู Lab result ของ HN หลักแสดงผล Lab ของ HN รอง | ผล Lab ของ HN รองแสดงในรายการ |
| 021 | HPY | ตรวจสอบเมนูประวัติ Patho ของ HN หลักแสดงผล Patho ของ HN รอง | ผล Patho ของ HN รองแสดงในรายการ |
| 022 | HPY | ตรวจสอบเมนูรายการคำสั่ง Pathology ของ HN หลักแสดงคำสั่งของ HN รอง | คำสั่ง Pathology ของ HN รองแสดงในรายการ |
| 023 | HPY | ตรวจสอบเมนูประวัติคำสั่ง ธาลัสซีเมีย ของ HN หลักแสดงคำสั่งของ HN รอง | คำสั่งธาลัสซีเมียของ HN รองแสดงในรายการ |
| 024 | HPY | ตรวจสอบเมนูรายการเก็บ Specimen ของ HN หลักแสดงรายการของ HN รอง | รายการเก็บ Specimen ของ HN รองแสดงในรายการ |
| 025 | HPY | ตรวจสอบ banner ของ HN หลักแสดงการแพ้ยาของ HN รอง | ช่องแพ้ยาบน banner ของ HN หลักมียาที่ HN รองแพ้ |
| 026 | HPY | ตรวจสอบ banner ของ HN หลักแสดง High Alert ของ HN รอง | banner ของ HN หลักแสดง High Alert ของ HN รอง |
| 027 | HPY | ตรวจสอบ CDSS แจ้งเตือนแพ้ยาเมื่อสั่งยาที่ HN รองแพ้ให้ HN หลัก | สั่งยาที่ HN รองแพ้ → ขึ้นแจ้งเตือนแพ้ยาเหมือนเป็นการแพ้ของ HN หลัก |
| 028 | HPY | ตรวจสอบเปิด Visit ใหม่บน HN หลักได้หลังเชื่อมโยง | เปิด Visit ใหม่บน HN หลักสำเร็จ ได้ VN ใหม่ |
| 029 | HPY | ตรวจสอบหน้าผู้ป่วยของ HN หลักแสดงสัญลักษณ์ผู้ป่วยที่เชื่อมโยง | ไอคอน "ผู้ป่วยที่เชื่อมโยง" บนหน้า HN หลัก · ชี้แล้วเห็น HN รอง + ปุ่ม "ดูเวชระเบียน" |
| 030 | HPY | ตรวจสอบหน้าผู้ป่วยของ HN รองแสดงสัญลักษณ์การเชื่อมโยงไปยัง HN หลัก | หน้า HN รองมีสัญลักษณ์การเชื่อมโยงที่ชี้ไป HN หลัก |
| 031 | HPY | ตรวจสอบค้นหา HN รองแล้วระบบแจ้งว่า HN ถูกผูกกับ HN หลัก | ขึ้นข้อความ "HN นี้ถูกผูกกับ HN หลัก <HN หลัก>" |
| 032 | HPY | ตรวจสอบค้นหา HN รองแล้วระบบพาไปหน้าผู้ป่วยของ HN หลัก | ระบบเปิดหน้าผู้ป่วยของ HN หลัก · HN รองยังถูกล็อก |
| 033 | UHP | ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN รองมี Visit ที่ยังไม่ปิด | เชื่อมโยงไม่ได้ ขึ้น "ไม่สามารถเชื่อมโยงได้ กรุณาจัดการรายการต่อไปนี้ก่อน:" + "Visit ที่ยังไม่ปิด (VN: …)" |
| 034 | UHP | ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN รองมี Admission ที่ยังไม่จำหน่าย | เชื่อมโยงไม่ได้ ขึ้นข้อความระบุ Admission ที่ยังเปิด |
| 035 | UHP | ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN รองมีบัญชีค่าใช้จ่ายที่ยังไม่ปิด | เชื่อมโยงไม่ได้ ขึ้น "บัญชีค่าใช้จ่ายที่ยังไม่ปิด (Ref: …)" |
| 036 | UHP | ตรวจสอบเชื่อมโยงไม่ได้เมื่อเลขบัตรประชาชนของ HN หลักและ HN รองไม่ตรงกัน | เชื่อมโยงไม่ได้ ขึ้นข้อความระบุว่าเลขบัตรประชาชนไม่ตรงกัน |
| 037 | UHP | ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN หลักและ HN รองอยู่ต่างสาขา | เชื่อมโยงไม่ได้ ขึ้นข้อความระบุว่าต่างสาขา |
| 038 | UHP | ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN ที่เลือกเป็นรองเป็น HN หลักของผู้ป่วยรายอื่นอยู่แล้ว | เชื่อมโยงไม่ได้ ขึ้นข้อความระบุว่าเป็นการเชื่อมโยงต่อกันเป็นทอด (chain) |
| 039 | UHP | ตรวจสอบผู้ใช้ที่ไม่มีสิทธิ์ patient:merge เชื่อมโยงผู้ป่วยไม่ได้ | เชื่อมโยงไม่สำเร็จ ระบบปฏิเสธสิทธิ์ (403) · HN รองไม่ถูกล็อก |
| 040 | UHP | ตรวจสอบข้อมูลของ HN รองที่แสดงใน HN หลักแก้ไขหรือลบไม่ได้ | ไม่มีปุ่มแก้ไข / ลบ บนรายการของ HN รอง · ข้อมูลไม่เปลี่ยน |
| 041 | UHP | ตรวจสอบเปิด Visit ใหม่บน HN รองที่ถูกเชื่อมโยงไม่ได้ | ปุ่ม Visit ใหม่ของ HN รองกดไม่ได้ · ไม่มี Visit ใหม่เกิดบน HN รอง |
| 042 | EDG | ตรวจสอบประวัติการรักษาของ HN หลักที่เชื่อมโยง HN รอง 2 ตัวแสดงประวัติครบทุกตัว | เห็น Visit ของ HN หลัก + HN รองตัวที่ 1 + HN รองตัวที่ 2 ครบ · แต่ละรายการบอก HN ต้นทางถูกตัว |
| 043 | EDG | ตรวจสอบการแพ้ยาตัวเดียวกันใน HN หลักและ HN รองแสดงครั้งเดียวพร้อมแหล่งที่มา | ยาที่แพ้ซ้ำแสดง 1 รายการ และระบุแหล่งที่มา |
| 044 | EDG | ตรวจสอบยกเลิกการเชื่อมโยงแล้วประวัติของ HN รองหายจาก HN หลัก | ประวัติการรักษาของ HN หลักเหลือเฉพาะ Visit ของตัวเอง · ไม่มีรายการ "จาก HN <HN รอง>" |
| 045 | EDG | ตรวจสอบยกเลิกการเชื่อมโยงแล้วประวัติกลับไปแสดงที่ HN รองครบถ้วน | ประวัติการรักษาของ HN รองแสดง Visit เดิมครบ ข้อมูลใน Encounter ไม่สูญหาย |
| 046 | EDG | ตรวจสอบยกเลิกการเชื่อมโยงแล้ว HN รองถูกปลดล็อก | ไม่มีป้าย "ถูกล็อก" · ปุ่ม Visit ใหม่ / แก้ไขข้อมูลผู้ป่วยของ HN รองกดได้ |

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

**expected behavior**
- **Unmerge** — การ์ดบอกแค่ "เปลี่ยนสถานะ link เป็น UNMERGED" · ผู้ใช้คาดว่าอยู่หน้าเวชระเบียน (13 พ.ย.) → TC-044 เขียนตามนั้น ชื่อปุ่ม / ต้องกดจากฝั่ง HN หลักหรือ HN รอง ยืนยันตอนสำรวจ Dev-X
- ข้อความป้าย HN ต้นทาง (การ์ดเขียน "เช่น จาก HN 6904932") — ใช้ข้อความนี้เป็นตัวอย่างใน TC-004
- ป้าย HN ต้นทางต้องขึ้นในทุกเมนูข้อ G ด้วยไหม หรือเฉพาะประวัติการรักษา — การ์ดเขียน "ทุกรายการ" แต่อยู่ใต้หัว B (ประวัติการรักษา)
- AC-C3 "ระบุแหล่งที่มา" แสดงรูปแบบไหน
- AC-D2 "สั่ง order / ลงบันทึกใหม่ได้เฉพาะ HN หลัก" — เปิด Encounter ของ HN รองจาก HN หลักแล้วต้องไม่มีปุ่มสั่ง / บันทึกเลย หรือแค่ห้ามบันทึกลง HN รอง · TC-040 / 041 ครอบแค่ "แก้ / ลบไม่ได้" และ "HN รองเปิด Visit ไม่ได้"
- AC-D3 ค้นหา HN รองจากหน้าไหนบ้าง (เวชระเบียน / ช่องค้นหาผู้ป่วยมุมขวาบน / ER / คิว OPD) · "สแกน" — หน้าค้นหาที่รู้จักไม่มีปุ่มสแกน · TC-031 / 032 ใช้ช่องค้นหาผู้ป่วยมุมขวาบน
- ข้อ G บางเมนู (ประวัติวัคซีน · Reconcile Med · ธาลัสซีเมีย · Patho · นัดหมาย) สร้างข้อมูลจาก Visit ER ของผู้ป่วยไม่ระบุตัวตนได้หรือไม่ — ต้องสำรวจ Dev-X ก่อนเตรียมข้อมูล
- คอมเมนต์ผู้พัฒนา "จะแตกการ์ดเป็น มี hn หรือ ไม่มี" — ถ้าแตกการ์ด TC ชุดนี้อาจต้องย้าย

**validation**
- ข้อความแจ้งของ preflight ที่การ์ด / รูปมีจริงแค่ 2 แบบ (Visit ที่ยังไม่ปิด · บัญชีค่าใช้จ่ายที่ยังไม่ปิด) — Admission / CID ไม่ตรง / ต่างสาขา / chain ยังไม่รู้ข้อความจริง (TC-034 / 036–038 เขียน Expected เป็นความหมาย)

**error handling**
- เชื่อมโยงล้มเหลวด้วยเหตุอื่น (เช่น เครือข่าย) ต้องแจ้งอะไร — การ์ดไม่บอก

**permission / role**
- user บน Dev-X ที่ไม่มีสิทธิ์ `patient:merge` คือ role ไหน · UI ซ่อนเมนู "เชื่อมโยงผู้ป่วย" หรือกดได้แล้วขึ้น error — TC-039 ยึด "เชื่อมโยงไม่สำเร็จ"
- audit log (AC-F1) ดูได้ที่หน้าจอไหน — ถ้ามีหน้าจอให้ดู จะเพิ่ม TC ได้

**edge cases**
- Dev-X มีสาขาที่ 2 ให้สร้าง HN ต่างสาขาได้ไหม (TC-037)
- AC-F3 ค่า X ยังไม่กำหนด — ไม่ทำ TC Performance

## ข้อมูลตั้งต้นที่ต้องเตรียม (ใช้ร่วมหลาย TC)

- **user เวชระเบียน** มีสิทธิ์ `patient:merge` — 001, 033–038, 042–046 · **user ไม่มีสิทธิ์** `patient:merge` (รอยืนยัน role) — 039 · **user แพทย์ ER** — 027
- **ชุด M1** (001–032, 040, 041)
  - HN หลัก P1: ผู้ป่วยมีชื่อ + เลขบัตรประชาชน · มี Visit ของตัวเอง 1 Visit (ปิดแล้ว) วันที่เก่ากว่า Visit ของ S1
  - HN รอง S1: ลงทะเบียน ER แบบไม่ระบุตัวตน · Visit ER 1 Visit ที่มี Diagnosis · Order ยา + ใบยา · Lab มีผล · Imaging · ER Physician Note + Nurse Note · Vital signs · แพ้ยา 1 รายการ (ยาที่ P1 ไม่ได้แพ้) · High Alert 1 รายการ · คัดกรอง ER · นัดหมาย · ประวัติทางการแพทย์ · หัตถการ · Reconcile Med · วัคซีน · Patho · คำสั่งธาลัสซีเมีย · เก็บ Specimen → ปิด Visit + ชำระเงินปิดบัญชีที่การเงิน
- **ชุด M2** (042): HN หลัก P2 + HN รอง S2a / S2b (Visit ER คนละวัน · ปิด Visit + บัญชีแล้ว)
- **ชุด M3** (043): HN หลัก P3 + HN รอง S3 แพ้ยาตัวเดียวกัน · S3 ปิด Visit + บัญชีแล้ว
- **ชุด M4** (044–046): HN หลัก P4 + HN รอง S4 เชื่อมโยงแล้ว (S4 มี Visit ER ที่มี Diagnosis)
- **HN รองสำหรับ preflight**: S5 Visit ยังเปิด (033) · S6 Admit ค้าง (034) · S7 ปิด Visit แล้วแต่บัญชีค้าง (035) · S8 มีเลขบัตรประชาชนไม่ตรงกับ HN หลัก (036) · S9 ต่างสาขา (037) · S10 เป็น HN หลักของ HN อื่นอยู่แล้ว (038)
- dev-x ใช้ร่วมกัน: ใช้ผู้ป่วย AUTO ที่สร้างเพื่อเทสเท่านั้น

---

## EXE - CT - 2.10.0

Status: Ready for Testing · Assignee: Suchat Chancherngsilapakul · Project: [SBH] ER · Milestone: ER - เก็บตก, edge case
Labels: VERSION 2.10.0, 🍄 Improvement, Suchart ( Jame ) 🥷, QA Module : ER, QA Sub-module / Feature : EMR, QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: 2.10.0
- Module: ER — เชื่อมโยงผู้ป่วย (Merge HN) / ประวัติการรักษา
- Requirement ที่อ้างอิง: SBH-3932 — [ER] [ Merge ] Merge ประวัติการรักษาของ HN รอง มาที่ HN ใหม่
- Environment: Dev-X
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- เชื่อมโยง HN รองเข้า HN หลัก + เงื่อนไขที่บล็อก (logic เดิม) + สิทธิ์ patient:merge
- HN หลักแสดงประวัติของ HN รอง: ประวัติการรักษา · รายละเอียด Encounter · เมนูประวัติและผลตรวจ / ยา / ห้องปฏิบัติการและพยาธิวิทยา
- Patient safety: แพ้ยา / High Alert บน banner · CDSS แจ้งเตือนแพ้ยา
- การใช้งานหลังเชื่อมโยง: read-only · ทำงานต่อบน HN หลักเท่านั้น · ค้นหา HN รอง · indicator
- ยกเลิกการเชื่อมโยง (Unmerge)

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
- ไม่ทำ TC: AC-B4 / B5 (API · openEHR) · AC-F1 (ไม่รู้หน้าจอ audit log) · AC-F2 (ระดับฐานข้อมูล) · AC-F3 (ยังไม่กำหนดค่า X) · AC-F4 (unit / integration test ของทีมพัฒนา)
```

---

## TS-SBH-3932-HPY - เชื่อมโยง HN รองเข้า HN หลักและแสดงประวัติของ HN รองใน HN หลัก

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module + QA Sub-module / Feature + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3932-HPY
- Case Type: Happy
- Suffix: HPY
- Module: ER — เชื่อมโยงผู้ป่วย / ประวัติการรักษา
- Requirement ที่อ้างอิง: SBH-3932 — [ER] [ Merge ] Merge ประวัติการรักษาของ HN รอง มาที่ HN ใหม่

วัตถุประสงค์
- ยืนยันว่าเชื่อมโยง HN รองเข้า HN หลักได้ แล้ว HN หลักแสดงประวัติ / ผลตรวจ / ยา / การแพ้ ของ HN รองครบ และทำงานต่อบน HN หลักได้

ขอบเขต Requirement
- AC-A1 · AC-B1–B3 · AC-C1–C2 · AC-D2 (ฝั่ง HN หลัก) · AC-D3 · AC-D4 · ข้อ G

ความเสี่ยง
- แพทย์ไม่เห็นประวัติ / การแพ้ยาจาก Visit ER ตอนไม่ระบุตัวตน → สั่งยาที่ผู้ป่วยแพ้ หรือรักษาซ้ำซ้อน

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ป่วยที่ใช้ดูหัวข้อ "ข้อมูลตั้งต้น" ในไฟล์ร่าง
```

### TC-SBH-3932-001 - ตรวจสอบเชื่อมโยง HN รองเข้ากับ HN หลักสำเร็จเมื่อ HN รองปิด Visit และบัญชีแล้ว

Status: Not Run · Priority: Urgent · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module + QA Sub-module / Feature + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน (มีสิทธิ์ patient:merge) > เมนู เวชระเบียน > ค้นหา HN รอง S1 > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > "เชื่อมโยงผู้ป่วย" > ระบุ HN หลัก P1
3. ที่ "ผู้ป่วยปัจจุบันเป็น" เลือก "รอง (Secondary)" > ตรวจข้อความ "HN <P1> คงเป็นหลัก (Primary) · HN <S1> จะถูกล็อกและเชื่อมไปยังหลัก (Secondary)"
4. กรอกเหตุผลในการเชื่อมโยง "AUTO-3932 ยืนยันตัวตนผู้ป่วย ER ได้" > กด เชื่อมโยง
5. ดูหน้าข้อมูลผู้ป่วยของ HN รอง S1

## Expected Result
เชื่อมโยงสำเร็จ หน้าข้อมูลผู้ป่วยของ HN รองแสดงป้าย "ถูกล็อก · ผู้ป่วยหลัก HN <P1>" และปุ่ม แก้ไขข้อมูลผู้ป่วย / Visit ใหม่ ของ HN รองกดไม่ได้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-A1 · ข้อความบนจออิงรูปในการ์ด
```

### TC-SBH-3932-002 - ตรวจสอบประวัติการรักษาของ HN หลักแสดง Visit ของ HN รองรวมกับ Visit ของ HN หลัก

Status: Not Run · Priority: Urgent · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1 (เชื่อมโยงกับ S1 แล้วจาก TC-001)
2. เมนูซ้าย ประวัติการรักษา > ติ๊ก OPD / IPD / ER ครบ
3. ดูรายการ Encounter ฝั่งซ้าย

## Expected Result
รายการ Encounter แสดงทั้ง Visit ของ HN หลัก P1 และ Visit ER ของ HN รอง S1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B1 · ครอบข้อ G 1.3 (ประวัติการรักษา)
```

### TC-SBH-3932-003 - ตรวจสอบรายการ Visit ในประวัติการรักษาของ HN หลักเรียงตามวันที่ใหม่ไปเก่า

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > ติ๊ก OPD / IPD / ER ครบ
3. ดูลำดับวันที่ของรายการ Encounter จากบนลงล่าง

## Expected Result
รายการเรียงตามวันที่ใหม่ไปเก่า (Visit ER ของ S1 ที่ใหม่กว่าอยู่บน Visit ของ P1) ไม่แยกกลุ่มตาม HN

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B1
```

### TC-SBH-3932-004 - ตรวจสอบรายการที่มาจาก HN รองแสดงป้ายบอก HN ต้นทาง

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-004
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > ติ๊ก OPD / IPD / ER ครบ
3. ดูรายการ Encounter ของ S1 และของ P1

## Expected Result
รายการ Encounter ที่มาจาก HN รองมีป้ายบอก HN ต้นทาง เช่น "จาก HN <S1>" · รายการของ HN หลักไม่มีป้ายนี้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B2 · ข้อความป้ายอิงตัวอย่างในการ์ด (gap)
```

### TC-SBH-3932-005 - ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Diagnosis

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > กด Encounter ER ของ S1
3. ดูส่วน Diagnosis

## Expected Result
Diagnosis ตรงกับที่บันทึกใน Visit ER ของ HN รอง S1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B3
```

### TC-SBH-3932-006 - ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Order ยา

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > กด Encounter ER ของ S1
3. ดูส่วน Order ที่ได้รับ (ยา)

## Expected Result
Order ยาตรงกับที่สั่งใน Visit ER ของ HN รอง S1 (ชื่อยา / ขนาด / จำนวน)

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B3
```

### TC-SBH-3932-007 - ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Lab

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > กด Encounter ER ของ S1
3. ดูส่วน Lab

## Expected Result
รายการ Lab และผล ตรงกับ Visit ER ของ HN รอง S1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B3
```

### TC-SBH-3932-008 - ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Imaging

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > กด Encounter ER ของ S1
3. ดูส่วน Imaging

## Expected Result
รายการ Imaging ตรงกับ Visit ER ของ HN รอง S1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B3
```

### TC-SBH-3932-009 - ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Clinical notes

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > กด Encounter ER ของ S1
3. เปิด ER Physician Note และ Nurse Note ของ Encounter นี้

## Expected Result
ER Physician Note และ Nurse Note ของ HN รอง S1 แสดงครบ เนื้อหาตรงกับที่บันทึกไว้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B3 · ครอบผลของ AC-B5 (openEHR) ที่ผู้ใช้เห็น
```

### TC-SBH-3932-010 - ตรวจสอบรายละเอียด Encounter ของ HN รองที่เปิดจาก HN หลักแสดง Vital signs

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > กด Encounter ER ของ S1
3. ดูส่วน Vital signs

## Expected Result
Vital signs ตรงกับที่บันทึกใน Visit ER ของ HN รอง S1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B3
```

### TC-SBH-3932-011 - ตรวจสอบเมนูประวัติการแพ้ของ HN หลักแสดงรายการแพ้ของ HN รอง

Status: Not Run · Priority: Urgent · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ประวัติและผลตรวจ > ประวัติการแพ้

## Expected Result
รายการแพ้ของ HN รอง S1 แสดงรวมกับรายการแพ้ของ HN หลัก P1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 1.1
```

### TC-SBH-3932-012 - ตรวจสอบเมนูรายการคัดกรองของ HN หลักแสดงการคัดกรองของ HN รอง

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ประวัติและผลตรวจ > รายการคัดกรอง

## Expected Result
การคัดกรอง ER ของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 1.2
```

### TC-SBH-3932-013 - ตรวจสอบเมนูประวัติการนัดหมายของ HN หลักแสดงนัดหมายของ HN รอง

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-013
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ประวัติและผลตรวจ > ประวัติการนัดหมาย

## Expected Result
นัดหมายของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 1.4
```

### TC-SBH-3932-014 - ตรวจสอบเมนูประวัติทางการแพทย์ของ HN หลักแสดงข้อมูลของ HN รอง

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-014
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ประวัติและผลตรวจ > ประวัติทางการแพทย์

## Expected Result
ประวัติทางการแพทย์ของ HN รอง S1 แสดงรวมกับของ HN หลัก P1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 1.5
```

### TC-SBH-3932-015 - ตรวจสอบเมนูหัตถการของ HN หลักแสดงหัตถการของ HN รอง

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-015
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ประวัติและผลตรวจ > หัตถการ

## Expected Result
หัตถการของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 1.6
```

### TC-SBH-3932-016 - ตรวจสอบเมนู Drug profile ของ HN หลักแสดงยาของ HN รอง

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-016
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ยา > Drug profile

## Expected Result
ยาที่สั่งใน Visit ER ของ HN รอง S1 แสดงใน Drug profile

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 2.1
```

### TC-SBH-3932-017 - ตรวจสอบเมนูประวัติใบยาของ HN หลักแสดงใบยาของ HN รอง

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-017
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ยา > ประวัติใบยา

## Expected Result
ใบยาของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 2.2
```

### TC-SBH-3932-018 - ตรวจสอบเมนูประวัติ Reconcile Med ของ HN หลักแสดงรายการของ HN รอง

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-018
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ยา > ประวัติ Reconcile Med

## Expected Result
Reconcile Med ของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 2.3
```

### TC-SBH-3932-019 - ตรวจสอบเมนูประวัติวัคซีนของ HN หลักแสดงวัคซีนของ HN รอง

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-019
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ยา > ประวัติวัคซีน

## Expected Result
วัคซีนของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 2.4
```

### TC-SBH-3932-020 - ตรวจสอบเมนู Lab result ของ HN หลักแสดงผล Lab ของ HN รอง

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-020
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ห้องปฏิบัติการและพยาธิวิทยา > Lab result

## Expected Result
ผล Lab ของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 3.1
```

### TC-SBH-3932-021 - ตรวจสอบเมนูประวัติ Patho ของ HN หลักแสดงผล Patho ของ HN รอง

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-021
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ห้องปฏิบัติการและพยาธิวิทยา > ประวัติ Patho

## Expected Result
ผล Patho ของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 3.2
```

### TC-SBH-3932-022 - ตรวจสอบเมนูรายการคำสั่ง Pathology ของ HN หลักแสดงคำสั่งของ HN รอง

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-022
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ห้องปฏิบัติการและพยาธิวิทยา > รายการคำสั่ง Pathology

## Expected Result
คำสั่ง Pathology ของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 3.3
```

### TC-SBH-3932-023 - ตรวจสอบเมนูประวัติคำสั่ง ธาลัสซีเมีย ของ HN หลักแสดงคำสั่งของ HN รอง

Status: Not Run · Priority: Low · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-023
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ห้องปฏิบัติการและพยาธิวิทยา > ประวัติคำสั่ง ธาลัสซีเมีย

## Expected Result
คำสั่งธาลัสซีเมียของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 3.4
```

### TC-SBH-3932-024 - ตรวจสอบเมนูรายการเก็บ Specimen ของ HN หลักแสดงรายการของ HN รอง

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-024
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย กลุ่ม ห้องปฏิบัติการและพยาธิวิทยา > รายการเก็บ Specimen

## Expected Result
รายการเก็บ Specimen ของ HN รอง S1 แสดงในรายการ

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: ข้อ G 3.5
```

### TC-SBH-3932-025 - ตรวจสอบ banner ของ HN หลักแสดงการแพ้ยาของ HN รอง

Status: Not Run · Priority: Urgent · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-025
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. ดูช่อง "แพ้ยา" บน banner ด้านบนของหน้าผู้ป่วย

## Expected Result
ช่องแพ้ยาบน banner ของ HN หลัก P1 แสดงยาที่ HN รอง S1 แพ้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-C1
```

### TC-SBH-3932-026 - ตรวจสอบ banner ของ HN หลักแสดง High Alert ของ HN รอง

Status: Not Run · Priority: Urgent · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-026
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. ดู High Alert บน banner ด้านบนของหน้าผู้ป่วย

## Expected Result
banner ของ HN หลัก P1 แสดง High Alert ที่บันทึกไว้ใน HN รอง S1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-C1
```

### TC-SBH-3932-027 - ตรวจสอบ CDSS แจ้งเตือนแพ้ยาเมื่อสั่งยาที่ HN รองแพ้ให้ HN หลัก

Status: Not Run · Priority: Urgent · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-027
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > เปิด Visit ปัจจุบันของ HN หลัก P1 (Visit ใหม่จาก TC-028)
2. สั่งยา > เลือกยาที่ HN รอง S1 แพ้ (HN หลักไม่ได้บันทึกแพ้ยาตัวนี้)

## Expected Result
ระบบแจ้งเตือนแพ้ยาเหมือนเป็นการแพ้ของ HN หลัก

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-C2 · ทำหลัง TC-028
```

### TC-SBH-3932-028 - ตรวจสอบเปิด Visit ใหม่บน HN หลักได้หลังเชื่อมโยง

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-028
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN หลัก P1 > ข้อมูลผู้ป่วย
2. กดปุ่ม Visit ใหม่ > กรอกข้อมูล Visit > บันทึก

## Expected Result
เปิด Visit ใหม่บน HN หลัก P1 สำเร็จ ได้ VN ใหม่

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-D2
```

### TC-SBH-3932-029 - ตรวจสอบหน้าผู้ป่วยของ HN หลักแสดงสัญลักษณ์ผู้ป่วยที่เชื่อมโยง

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-029
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. ชี้เมาส์ที่ไอคอนเชื่อมโยงใต้ชื่อผู้ป่วยบน banner

## Expected Result
มีไอคอน "ผู้ป่วยที่เชื่อมโยง" · ชี้แล้วแสดง HN รอง S1 พร้อมชื่อ / วันเกิด / เพศ และปุ่ม "ดูเวชระเบียน"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-D4 · หน้าตาอิงรูปในการ์ด
```

### TC-SBH-3932-030 - ตรวจสอบหน้าผู้ป่วยของ HN รองแสดงสัญลักษณ์การเชื่อมโยงไปยัง HN หลัก

Status: Not Run · Priority: Medium · Labels: … + QA Case : Happy + QA Type : UIUX + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-030
Case Type: Happy
Test Type: UIUX

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN รอง S1 > ข้อมูลผู้ป่วย
2. ดู banner และส่วนข้อมูลผู้ป่วย

## Expected Result
หน้า HN รอง S1 มีสัญลักษณ์การเชื่อมโยงที่ระบุ HN หลัก P1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-D4
```

### TC-SBH-3932-031 - ตรวจสอบค้นหา HN รองแล้วระบบแจ้งว่า HN ถูกผูกกับ HN หลัก

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-031
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER
2. ช่องค้นหาผู้ป่วยมุมขวาบน > พิมพ์ HN รอง S1 > เลือกผู้ป่วย

## Expected Result
ระบบแจ้ง "HN นี้ถูกผูกกับ HN หลัก <P1>"

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-D3 · ทดสอบด้วยการค้นหา (ไม่มีปุ่มสแกน — gap)
```

### TC-SBH-3932-032 - ตรวจสอบค้นหา HN รองแล้วระบบพาไปหน้าผู้ป่วยของ HN หลัก

Status: Not Run · Priority: High · Labels: … + QA Case : Happy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-032
Case Type: Happy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER
2. ช่องค้นหาผู้ป่วยมุมขวาบน > พิมพ์ HN รอง S1 > เลือกผู้ป่วย
3. ดู HN บน banner ของหน้าที่เปิดขึ้น

## Expected Result
ระบบเปิดหน้าผู้ป่วยของ HN หลัก P1 (banner แสดง HN <P1>) · HN รอง S1 ยังถูกล็อก

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-D3
```

---

## TS-SBH-3932-UHP - เชื่อมโยงไม่ได้ตามเงื่อนไข และห้ามทำงานบนข้อมูลของ HN รอง

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module + QA Sub-module / Feature + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3932-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: ER — เชื่อมโยงผู้ป่วย / ประวัติการรักษา
- Requirement ที่อ้างอิง: SBH-3932 — [ER] [ Merge ] Merge ประวัติการรักษาของ HN รอง มาที่ HN ใหม่

วัตถุประสงค์
- ยืนยันว่า preflight เดิมยังบล็อกการเชื่อมโยงที่ไม่ถูกต้อง ผู้ไม่มีสิทธิ์เชื่อมโยงไม่ได้ และข้อมูลของ HN รองแก้ไข / ใช้เปิด Visit ไม่ได้

ขอบเขต Requirement
- AC-A2 · AC-A3 · AC-D1 · AC-D2 (ฝั่ง HN รอง)

ความเสี่ยง
- เชื่อมโยงผิดคน / เชื่อมโยงทั้งที่ยังมี Visit หรือบัญชีค้าง → ข้อมูลการรักษาและค่าใช้จ่ายปนกัน
- แก้ข้อมูลต้นทางของ HN รองผ่าน HN หลักได้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-3932-033 - ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN รองมี Visit ที่ยังไม่ปิด

Status: Not Run · Priority: High · Labels: … + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-033
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN รอง S5 (Visit ER ยังเปิด) > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > "เชื่อมโยงผู้ป่วย" > ระบุ HN หลัก > เลือก "รอง (Secondary)"
3. กรอกเหตุผลในการเชื่อมโยง > กด เชื่อมโยง

## Expected Result
เชื่อมโยงไม่ได้ ขึ้นข้อความ "ไม่สามารถเชื่อมโยงได้ กรุณาจัดการรายการต่อไปนี้ก่อน:" และ "Visit ที่ยังไม่ปิด (VN: <VN ของ S5>)" · HN รองไม่ถูกล็อก

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-A2 · ข้อความอิงรูปในการ์ด
```

### TC-SBH-3932-034 - ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN รองมี Admission ที่ยังไม่จำหน่าย

Status: Not Run · Priority: High · Labels: … + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-034
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN รอง S6 (Admit ค้าง) > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > "เชื่อมโยงผู้ป่วย" > ระบุ HN หลัก > เลือก "รอง (Secondary)"
3. กรอกเหตุผลในการเชื่อมโยง > กด เชื่อมโยง

## Expected Result
เชื่อมโยงไม่ได้ ขึ้นข้อความระบุว่ามี Admission ที่ยังเปิดอยู่ · HN รองไม่ถูกล็อก

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-A2 · ข้อความจริงยังไม่รู้ (gap)
```

### TC-SBH-3932-035 - ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN รองมีบัญชีค่าใช้จ่ายที่ยังไม่ปิด

Status: Not Run · Priority: High · Labels: … + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-035
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN รอง S7 (ปิด Visit แล้ว บัญชียังค้าง) > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > "เชื่อมโยงผู้ป่วย" > ระบุ HN หลัก > เลือก "รอง (Secondary)"
3. กรอกเหตุผลในการเชื่อมโยง > กด เชื่อมโยง

## Expected Result
เชื่อมโยงไม่ได้ ขึ้นข้อความ "บัญชีค่าใช้จ่ายที่ยังไม่ปิด (Ref: <เลขบัญชี>)" · HN รองไม่ถูกล็อก

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-A2 · ข้อความอิงรูปในการ์ด
```

### TC-SBH-3932-036 - ตรวจสอบเชื่อมโยงไม่ได้เมื่อเลขบัตรประชาชนของ HN หลักและ HN รองไม่ตรงกัน

Status: Not Run · Priority: High · Labels: … + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-036
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN รอง S8 (มีเลขบัตรประชาชนไม่ตรงกับ HN หลัก) > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > "เชื่อมโยงผู้ป่วย" > ระบุ HN หลัก > เลือก "รอง (Secondary)"
3. กรอกเหตุผลในการเชื่อมโยง > กด เชื่อมโยง

## Expected Result
เชื่อมโยงไม่ได้ ขึ้นข้อความระบุว่าเลขบัตรประชาชนไม่ตรงกัน · HN รองไม่ถูกล็อก

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-A2 · ข้อความจริงยังไม่รู้ (gap)
```

### TC-SBH-3932-037 - ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN หลักและ HN รองอยู่ต่างสาขา

Status: Not Run · Priority: Medium · Labels: … + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-037
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN รอง S9 (ต่างสาขากับ HN หลัก) > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > "เชื่อมโยงผู้ป่วย" > ระบุ HN หลัก > เลือก "รอง (Secondary)"
3. กรอกเหตุผลในการเชื่อมโยง > กด เชื่อมโยง

## Expected Result
เชื่อมโยงไม่ได้ ขึ้นข้อความระบุว่าผู้ป่วยอยู่ต่างสาขา · HN รองไม่ถูกล็อก

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-A2 · ต้องมีสาขาที่ 2 บน Dev-X (gap)
```

### TC-SBH-3932-038 - ตรวจสอบเชื่อมโยงไม่ได้เมื่อ HN ที่เลือกเป็นรองเป็น HN หลักของผู้ป่วยรายอื่นอยู่แล้ว

Status: Not Run · Priority: Medium · Labels: … + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-038
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN S10 (เป็น HN หลักของ HN อื่นอยู่แล้ว) > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > "เชื่อมโยงผู้ป่วย" > ระบุ HN หลักอีกราย > เลือก "รอง (Secondary)"
3. กรอกเหตุผลในการเชื่อมโยง > กด เชื่อมโยง

## Expected Result
เชื่อมโยงไม่ได้ ขึ้นข้อความระบุว่า HN นี้เป็น HN หลักของผู้ป่วยรายอื่นอยู่แล้ว (chain) · ไม่มีการเชื่อมโยงใหม่เกิดขึ้น

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-A2 · ข้อความจริงยังไม่รู้ (gap)
```

### TC-SBH-3932-039 - ตรวจสอบผู้ใช้ที่ไม่มีสิทธิ์ patient:merge เชื่อมโยงผู้ป่วยไม่ได้

Status: Not Run · Priority: High · Labels: … + QA Case : Unhappy + QA Type : Security + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-039
Case Type: Unhappy
Test Type: Security

## Test Step
1. Login ระบบด้วย user ที่ไม่มีสิทธิ์ patient:merge > เมนู เวชระเบียน > ค้นหา HN รองที่ปิด Visit + บัญชีแล้ว > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > "เชื่อมโยงผู้ป่วย" > ระบุ HN หลัก > เลือก "รอง (Secondary)" > กรอกเหตุผล > กด เชื่อมโยง

## Expected Result
เชื่อมโยงไม่สำเร็จ ระบบปฏิเสธสิทธิ์ (403) · HN รองไม่ถูกล็อก

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-A3 · ถ้า UI ซ่อนเมนู "เชื่อมโยงผู้ป่วย" ถือว่าผ่าน (gap — รอยืนยัน role / พฤติกรรม)
```

### TC-SBH-3932-040 - ตรวจสอบข้อมูลของ HN รองที่แสดงใน HN หลักแก้ไขหรือลบไม่ได้

Status: Not Run · Priority: High · Labels: … + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-040
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P1
2. เมนูซ้าย ประวัติการรักษา > กด Encounter ER ของ S1
3. หาปุ่มแก้ไข / ลบ ที่ Diagnosis · Order ยา · Notes ของ Encounter นี้

## Expected Result
ไม่มีปุ่มแก้ไข / ลบ หรือกดแล้วบันทึกไม่ได้ · ข้อมูลของ HN รองไม่เปลี่ยน

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-D1
```

### TC-SBH-3932-041 - ตรวจสอบเปิด Visit ใหม่บน HN รองที่ถูกเชื่อมโยงไม่ได้

Status: Not Run · Priority: High · Labels: … + QA Case : Unhappy + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-041
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN รอง S1 > ข้อมูลผู้ป่วย
2. กดปุ่ม Visit ใหม่

## Expected Result
ปุ่ม Visit ใหม่ของ HN รองกดไม่ได้ · ไม่มี Visit ใหม่เกิดบน HN รอง S1

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-D2
```

---

## TS-SBH-3932-EDG - HN รองหลายตัว การแพ้ซ้ำ และยกเลิกการเชื่อมโยง

Status: Ready for Testing · Labels: requirement labels + Suchart ( Jame ) 🥷 + QA Module + QA Sub-module / Feature + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-3932-EDG
- Case Type: Edge
- Suffix: EDG
- Module: ER — เชื่อมโยงผู้ป่วย / ประวัติการรักษา
- Requirement ที่อ้างอิง: SBH-3932 — [ER] [ Merge ] Merge ประวัติการรักษาของ HN รอง มาที่ HN ใหม่

วัตถุประสงค์
- ยืนยันการแสดงประวัติเมื่อ HN หลักผูก HN รองหลายตัว การแพ้ยาซ้ำระหว่าง 2 HN และผลหลังยกเลิกการเชื่อมโยง

ขอบเขต Requirement
- AC-B6 · AC-C3 · AC-E1 · AC-E2

ความเสี่ยง
- ประวัติของ HN รองตัวที่ 2 ไม่ขึ้น · การแพ้ซ้ำทำให้ banner รก · ยกเลิกเชื่อมโยงแล้วข้อมูลหายหรือ HN รองยังถูกล็อก

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-3932-042 - ตรวจสอบประวัติการรักษาของ HN หลักที่เชื่อมโยง HN รอง 2 ตัวแสดงประวัติครบทุกตัว

Status: Not Run · Priority: High · Labels: … + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-042
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เชื่อมโยง HN รอง S2a เข้ากับ HN หลัก P2 > เชื่อมโยง HN รอง S2b เข้ากับ HN หลัก P2
2. ค้นหาผู้ป่วย HN หลัก P2 > เมนูซ้าย ประวัติการรักษา > ติ๊ก OPD / IPD / ER ครบ

## Expected Result
รายการ Encounter มี Visit ของ P2 + Visit ER ของ S2a + Visit ER ของ S2b ครบ · ป้าย HN ต้นทางระบุ S2a / S2b ถูกตัว

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-B6
```

### TC-SBH-3932-043 - ตรวจสอบการแพ้ยาตัวเดียวกันใน HN หลักและ HN รองแสดงครั้งเดียวพร้อมแหล่งที่มา

Status: Not Run · Priority: High · Labels: … + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-043
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เชื่อมโยง HN รอง S3 เข้ากับ HN หลัก P3 (ทั้งคู่แพ้ยาตัวเดียวกัน)
2. ค้นหาผู้ป่วย HN หลัก P3 > ดูช่องแพ้ยาบน banner > เมนูซ้าย ประวัติการแพ้

## Expected Result
ยาที่แพ้ซ้ำแสดงเพียง 1 รายการ และระบุแหล่งที่มา

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-C3 · รูปแบบการระบุแหล่งที่มายังไม่รู้ (gap)
```

### TC-SBH-3932-044 - ตรวจสอบยกเลิกการเชื่อมโยงแล้วประวัติของ HN รองหายจาก HN หลัก

Status: Not Run · Priority: High · Labels: … + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-044
Case Type: Edge
Test Type: Functional

## Test Step
1. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN หลัก P4 > ข้อมูลผู้ป่วย
2. กดปุ่ม ⋮ > ยกเลิกการเชื่อมโยงกับ HN รอง S4 > ยืนยัน
3. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN หลัก P4 > เมนูซ้าย ประวัติการรักษา > ติ๊ก OPD / IPD / ER ครบ

## Expected Result
ประวัติการรักษาของ HN หลัก P4 แสดงเฉพาะ Visit ของตัวเอง · ไม่มี Visit ER ของ S4

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-E1 · ปุ่มยกเลิกการเชื่อมโยงอยู่หน้าเวชระเบียนตามที่ผู้ใช้คาด — ชื่อปุ่มจริงยืนยันตอนสำรวจ Dev-X
```

### TC-SBH-3932-045 - ตรวจสอบยกเลิกการเชื่อมโยงแล้วประวัติกลับไปแสดงที่ HN รองครบถ้วน

Status: Not Run · Priority: High · Labels: … + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-045
Case Type: Edge
Test Type: Functional

## Test Step
1. ต่อจาก TC-044 (ยกเลิกการเชื่อมโยง P4 กับ S4 แล้ว)
2. Login ระบบด้วย user แพทย์ ER > ค้นหาผู้ป่วย HN รอง S4 > เมนูซ้าย ประวัติการรักษา
3. กด Encounter ER ของ S4 > ดู Diagnosis

## Expected Result
ประวัติการรักษาของ HN รอง S4 แสดง Visit ER เดิม · Diagnosis ใน Encounter ตรงกับที่บันทึกไว้ก่อนเชื่อมโยง ไม่สูญหาย

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-E1 · ครอบผลของ AC-F2 ที่ผู้ใช้เห็น
```

### TC-SBH-3932-046 - ตรวจสอบยกเลิกการเชื่อมโยงแล้ว HN รองถูกปลดล็อก

Status: Not Run · Priority: High · Labels: … + QA Case : Edge + QA Type : Functional + QA Execution Type : Manual

```
TC ID: TC-SBH-3932-046
Case Type: Edge
Test Type: Functional

## Test Step
1. ต่อจาก TC-044 (ยกเลิกการเชื่อมโยง P4 กับ S4 แล้ว)
2. Login ระบบด้วย user เวชระเบียน > เมนู เวชระเบียน > ค้นหา HN รอง S4 > ข้อมูลผู้ป่วย

## Expected Result
ไม่มีป้าย "ถูกล็อก · ผู้ป่วยหลัก HN <P4>" · ปุ่ม แก้ไขข้อมูลผู้ป่วย / Visit ใหม่ ของ HN รองกดได้

## Test Result : (Env: Dev-X) (Status)

หมายเหตุ: AC-E2
```
