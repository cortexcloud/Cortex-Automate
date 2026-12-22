# Draft Test Structure — SBH-2758 [EMR] จุด Print เอกสารรวม ณ จุด Discharge ผู้ป่วยโดยพยาบาล

> สถานะ: **สร้างใน Linear แล้ว** (8 ธ.ค. 2026) — EXE SBH-4734 · HPY SBH-4735 · UHP SBH-4736 · EDG SBH-4737 · TC-001–037 = SBH-4738–4774 (Not Run · assign Suchat · สร้างด้วยบัญชี Neranchara)
> - การ์ดยังไม่มี Sub-Issue / TC เดิม · ไม่มีคอมเมนต์
> - ยึด Acceptance Criteria 7 ข้อ + Business Rules 7 ข้อ · 1 TC = 1 พฤติกรรม · ใส่เฉพาะข้อที่จะทดสอบจริง
> - ผู้ใช้ขอ **ทดสอบหลายประเภทเอกสารว่าขึ้นครบไหม** → สำรวจเมนูสร้างเอกสารบน Dev-X (8 ธ.ค.) ได้ 39 ประเภท / 60 แบบ · ผู้ใช้เลือก "1 TC ต่อประเภท + ใบรับรองแพทย์ที่ OPD ใช้บ่อย" และ "ใส่กลุ่มเสียชีวิต ใช้ผู้ป่วยแยก"
> - ชุดนี้ = EXE 1 + Scenario 3 + TC 37 = **41 ใบ** (HPY 31 · UHP 2 · EDG 4)
> - ชื่อ TC ไม่มี `[Required]` นำหน้า · body ใช้รูปแบบ SBH-1972
> - Run Type CT (การ์ดผูก Cycle) · Version V2.10.0 (label `VERSION 2.10.0`) · Assignee: Suchat · Project: UAT#2 OPD EMR CPOE · Priority การ์ดแม่ Urgent
> - **ผู้ใช้ยืนยันแล้ว (8 ธ.ค.):** Env SBH Dev / SBH Prod · QA Module : OPD · QA Sub-module / Feature : EMR

Requirement: SBH-2758 — [EMR] จุด Print เอกสารรวม ณ จุด Discharge ผู้ป่วยโดยพยาบาล
URL: https://linear.app/cortexcloud/issue/SBH-2758
Project: UAT#2 OPD EMR CPOE · Team: SBH Project · Priority: Urgent · State: Testing
Assignee: Suchat Chancherngsilapakul · สร้างโดย Chalermrat (Bess) · Labels: 🍄 Improvement, VERSION 2.10.0, Improvement for golive - SBH
PR: cortex-ui #2523 "[V2.10.0][FEAT][SBH-2758] print visit documents from discharge"
การ์ดที่เกี่ยวข้อง: SBH-519 (ออกใบรับรองแพทย์) · SBH-2233 (Queue Improvement) · SBH-1732 (จุดพิมพ์ใบ Refill — มี TC-009 ใช้ส่วนเอกสารนี้)

## AC → TC

| AC | BR | Expected ตามการ์ด | TC |
|---|---|---|---|
| 1 | 1 | สร้างเอกสารหลายประเภทจากเมนูสร้างเอกสารใน Visit → หน้า Discharge เห็นครบทุกฉบับ | 001–021 (ต่อประเภท) · 022 (รวม) · 023–026 (เสียชีวิต) |
| 2 | 1 | ไม่แสดงเอกสารของ Visit อื่น รวม Visit อื่นในวันเดียวกัน | 032 · 033 |
| 3 | 3 | จำนวน N ตรงกับจำนวนแถว | 027 |
| 4 | — | หัวคอลัมน์แสดงชื่อใหม่ ไม่แสดง "คิว" | 028 |
| 5 | 4 | Print รายแถวได้เฉพาะฉบับนั้น | 029 |
| 6 | 5 | "พิมพ์ทั้งหมด" ได้ครบทุกฉบับในตาราง | 030 |
| 7 | 7 | ไม่มีเอกสาร → 0 เอกสาร · กด "พิมพ์ทั้งหมด" ไม่ได้ · ไม่เกิด error | 035 · 036 |
| — | 2 | เอกสารประเภทเดียวกันหลายฉบับแสดงแยกแถว | 034 |
| — | 6 | เอกสารที่พิมพ์จากจุดนี้เหมือนพิมพ์จากเมนูต้นทาง | 031 |
| — | 7 | (ค่าขอบ) มีเอกสาร 1 ฉบับ ปุ่ม "พิมพ์ทั้งหมด" ใช้ได้ | 037 |

## ตารางสรุป Test Case

| TC | Scenario | ชื่อ Test Case | Expected Result |
|---|---|---|---|
| 001 | HPY | แสดงใบรับรองแพทย์ (ภาษาอังกฤษ) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์ (ภาษาอังกฤษ)" 1 แถว · มีปุ่ม Print |
| 002 | HPY | แสดงใบรับรองแพทย์ (ภาษาไทย) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์ (ภาษาไทย)" 1 แถว · มีปุ่ม Print |
| 003 | HPY | แสดงใบรับรองแพทย์ลาป่วยที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์ลาป่วย" 1 แถว · มีปุ่ม Print |
| 004 | HPY | แสดงใบรับรองแพทย์ลาหยุดที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์ลาหยุด" 1 แถว · มีปุ่ม Print |
| 005 | HPY | แสดงใบรับรองแพทย์ใบขับขี่ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์ใบขับขี่" 1 แถว · มีปุ่ม Print |
| 006 | HPY | แสดงใบรับรองแพทย์ 5 โรค (ภาษาไทย) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์ 5 โรค (ภาษาไทย)" 1 แถว · มีปุ่ม Print |
| 007 | HPY | แสดงใบรับรองแพทย์ตรวจสุขภาพคนต่างด้าวที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์ตรวจสุขภาพคนต่างด้าว" 1 แถว · มีปุ่ม Print |
| 008 | HPY | แสดงใบรับรองแพทย์เดินทางต่างประเทศ (Fit to Fly) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์เดินทางต่างประเทศ (Fit to Fly)" 1 แถว · มีปุ่ม Print |
| 009 | HPY | แสดงใบรับรองแพทย์แผนไทยที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์แผนไทย" 1 แถว · มีปุ่ม Print |
| 010 | HPY | แสดงใบรับรองแพทย์แผนจีนที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองแพทย์แผนจีน" 1 แถว · มีปุ่ม Print |
| 011 | HPY | แสดงใบรับรองทางกายภาพบำบัดที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองทางกายภาพบำบัด" 1 แถว · มีปุ่ม Print |
| 012 | HPY | แสดงใบรับรองการฉีดวัคซีน (ภาษาอังกฤษ) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบรับรองการฉีดวัคซีน (ภาษาอังกฤษ)" 1 แถว · มีปุ่ม Print |
| 013 | HPY | แสดงแบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ" 1 แถว · มีปุ่ม Print |
| 014 | HPY | แสดงใบส่งตัวไปรับการตรวจหรือรักษาต่อที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบส่งตัวไปรับการตรวจหรือรักษาต่อ" 1 แถว · มีปุ่ม Print |
| 015 | HPY | แสดง OPD Summary ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "OPD Summary" 1 แถว · มีปุ่ม Print |
| 016 | HPY | แสดงแบบบันทึกการให้คำแนะนำเพื่อเตรียมจำหน่ายผู้ป่วยที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "แบบบันทึกการให้คำแนะนำเพื่อเตรียมจำหน่ายผู้ป่วย" 1 แถว · มีปุ่ม Print |
| 017 | HPY | แสดงเอกสารยินยอมรับการตรวจ รักษา การทำผ่าตัด / หัตถการที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "เอกสารยินยอมรับการตรวจ รักษา การทำผ่าตัด / หัตถการ" 1 แถว · มีปุ่ม Print |
| 018 | HPY | แสดงใบขอรับเลือดที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบขอรับเลือด" 1 แถว · มีปุ่ม Print |
| 019 | HPY | แสดงรายงานผลการตรวจวินิจฉัยธาลัสซีเมียรายบุคคลที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "รายงานผลการตรวจวินิจฉัยธาลัสซีเมียรายบุคคล" 1 แถว · มีปุ่ม Print |
| 020 | HPY | แสดงใบสั่งจ่ายยาเสพติดให้โทษประเภท ๒ (แบบ ยส.5) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "ใบสั่งจ่ายยาเสพติดให้โทษประเภท ๒ (แบบ ยส.5)" 1 แถว · มีปุ่ม Print |
| 021 | HPY | แสดงแบบฟอร์มแจ้งรับผู้ป่วยใน (Fax Claim) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "แบบฟอร์มแจ้งรับผู้ป่วยใน (Fax Claim)" 1 แถว · มีปุ่ม Print |
| 022 | HPY | แสดงเอกสารครบทุกฉบับเมื่อสร้างเอกสารหลายประเภทใน Visit เดียว | ขึ้นครบ 21 ฉบับ ไม่หาย ไม่ซ้ำ |
| 023 | HPY | แสดงเอกสารสาเหตุการตายที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "สาเหตุการตาย" 1 แถว · มีปุ่ม Print |
| 024 | HPY | แสดงเอกสารเสียชีวิตก่อนมาถึงที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "เสียชีวิตก่อนมาถึง" 1 แถว · มีปุ่ม Print |
| 025 | HPY | แสดงเอกสารเสียชีวิตระหว่างส่งต่อไปยังที่อื่นที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "เสียชีวิตระหว่างส่งต่อไปยังที่อื่น" 1 แถว · มีปุ่ม Print |
| 026 | HPY | แสดงหนังสือรับรองการตาย (ท.ร. 4/1) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge | มีแถว "หนังสือรับรองการตาย (ท.ร. 4/1)" 1 แถว · มีปุ่ม Print |
| 027 | HPY | แสดงจำนวนเอกสารประกอบการรับบริการเท่ากับจำนวนแถวในตาราง | N = จำนวนแถว (21) |
| 028 | HPY | แสดงหัวคอลัมน์ชื่อเอกสารแทนคำว่าคิวในตารางเอกสาร | หัวคอลัมน์ "ประเภท / ชื่อเอกสาร / Actions" · ไม่มี "คิว" |
| 029 | HPY | พิมพ์เอกสารรายแถวด้วยปุ่ม Print ได้เฉพาะฉบับที่เลือก | ได้ 1 ฉบับตรงแถวที่กด |
| 030 | HPY | พิมพ์เอกสารทุกฉบับในตารางด้วยปุ่มพิมพ์ทั้งหมด | ได้ครบ 21 ฉบับ ไม่ขาด ไม่ซ้ำ |
| 031 | HPY | ตรวจสอบเนื้อหาและรูปแบบเอกสารที่พิมพ์จาก Discharge เหมือนพิมพ์จากเมนูต้นทาง | เนื้อหาและรูปแบบเหมือนกัน |
| 032 | UHP | ไม่แสดงเอกสารของ Visit ก่อนหน้าของผู้ป่วยรายเดียวกัน | มีเฉพาะเอกสารของ Visit ปัจจุบัน |
| 033 | UHP | ไม่แสดงเอกสารของ Visit อื่นในวันเดียวกันของผู้ป่วยรายเดียวกัน | มีเฉพาะเอกสารของ Visit ปัจจุบัน |
| 034 | EDG | แสดงเอกสารประเภทเดียวกันหลายฉบับแยกแถว | ใบลาป่วย 2 ฉบับขึ้น 2 แถว · N = 2 |
| 035 | EDG | แสดง 0 เอกสารเมื่อ Visit ไม่มีเอกสารโดยไม่เกิด error | "0 เอกสาร" · ไม่มีแถว · ไม่มี error |
| 036 | EDG | ปิดการใช้งานปุ่มพิมพ์ทั้งหมดเมื่อ Visit ไม่มีเอกสาร | ปุ่ม Disable · ไม่มีงานพิมพ์ · ไม่มี error |
| 037 | EDG | เปิดใช้ปุ่มพิมพ์ทั้งหมดเมื่อ Visit มีเอกสาร 1 ฉบับ | กดได้ · ได้ 1 ฉบับ |

## ประเภทเอกสารในเมนูสร้างเอกสาร (Dev-X 8 ธ.ค. 2026 · HN 6931653)

- dropdown "ประเภท:" มี 39 ตัวเลือก (รวม "ทั้งหมด" = 60 แบบ) · มีเอกสารให้เลือก 12 ประเภท · อีก 26 ประเภทขึ้น "ไม่มีข้อมูล" (OR · EKG · Cardio · PDF · เอกสารสแกน · ใบส่งตัวผู้ป่วย (Refer-in) · ฯลฯ) → สร้างจากเมนูนี้ไม่ได้ ไม่ทำเป็น TC
- ใบรับรองแพทย์ 35 แบบ — เลือกเฉพาะที่ OPD ใช้บ่อย 13 แบบ (001–013) · ไม่ใส่ [NEW] / [NUH] / TMH / ผู้ป่วยใน / ใบเบิกประกัน / ยินยอมใส่สายสวน / คำแนะนำหลังเจาะน้ำคร่ำ / 5 โรค ภาษาอังกฤษ / 5 โรคสำหรับชาวต่างชาติ
- ประเภทอื่นใช้ตัวแทนประเภทละ 1 ฉบับ (014–021) · กลุ่มเสียชีวิต 3 ประเภท + ท.ร. 4/1 อยู่ 023–026
- ผลดิบ: `.cache/explore-2758/docs-by-type*.json` · `types.txt` · `cert-options.txt` · สคริปต์สำรวจ `mock-data/_sbh2758-explore.spec.ts`

## ก่อนรันต้องรู้

- TC ต่อประเภท (001–021) รันต่อเนื่องใน Visit เดียวกันได้ — ตรวจเฉพาะแถวของเอกสารใน TC นั้น · Visit เดียวกันใช้เป็น Precondition ของ TC 022 ได้
- กลุ่มเสียชีวิต (023–026) ใช้ผู้ป่วยทดสอบที่สร้างแยก ห้ามใช้ผู้ป่วยร่วมกับ TC อื่น · บน SBH Prod ต้องถามก่อนรันทุกครั้ง (เอกสารอาจทำให้ผู้ป่วยถูกบันทึกเป็นเสียชีวิต)
- ใบ ยส.5 / ยานอกบัญชี / Fax Claim / ใบขอรับเลือด อาจต้องมีคำสั่งยา / สิทธิ / Order ประกอบก่อนบันทึกได้ — ยังไม่ได้ลองกรอก ถ้าฟอร์มบังคับให้เตรียมข้อมูลเพิ่มแล้วบันทึกใน Precondition ตอนรัน
- ทางสร้างเอกสาร: EMR → เมนูเอกสาร (ซ้าย) → สร้างเอกสาร → ช่อง "ประเภท:" → ช่อง "ค้นหาเอกสารที่ต้องการสร้าง" → กรอก → บันทึก · ปุ่ม "สร้างเอกสาร" กดได้เมื่อเปิดหน้าผู้ป่วยพร้อม en / vn (`fromApp=opd&preset=opdV2`)
- หน้า Discharge: บัญชี Super_User ปุ่มจำหน่าย disabled → ใช้บัญชี Nurse · เมนู จำหน่ายผู้ป่วย → Discharge → Section การจัดการหลังตรวจ → "เอกสารประกอบการรับบริการครั้งนี้" · ปุ่ม "จำหน่าย" ในรายการผู้ป่วยนอกเขียนข้อมูลทันที (`DischargeEncounterStatus`)
- Dev-X 8 ธ.ค.: แผง Discharge (Visit ไม่มีเอกสาร) แสดง "0 เอกสาร" · ปุ่ม "พิมพ์ทั้งหมด" สีจาง · หัวคอลัมน์ "ประเภท | ชื่อเอกสาร | Actions"
- ตรวจผลพิมพ์ด้วยการดักงานพิมพ์ (`print/laser` · พิมพ์ซ้ำเป็น `document:<เลข>`) + เปิด PDF ดูเนื้อหา
- บั๊กเดิมที่อาจเห็นระหว่างเทส (ไม่ใช่ขอบเขตการ์ดนี้): `SBH-2756` เมนูเอกสารตั้งตัวกรองแพทย์ให้เอง · ใบต่างด้าว / Fit to Fly / ใบส่งตัว Template ไม่ใช่ของ รพ.สระบุรี (การ์ด DOC `SBH-4659`–`SBH-4661`)

## Requirement gap (ไม่ทำเป็น TC — รอผู้ใช้ / BA ตัดสิน)

Expected behavior
1. เอกสารที่ไม่ได้สร้างจาก "เมนูสร้างเอกสาร" (ใบนัด · Co-pay · ใบ Refill ยา · ใบนำทาง) — BR 1 บอกว่าแสดงเฉพาะจากเมนูสร้างเอกสาร แต่ `SBH-1732` AC 6 คาดว่าใบ Refill ยาพิมพ์จากส่วนนี้ได้ → ขัดกัน
2. เอกสารที่สร้างจากเมนูขวา "ใบรับรองแพทย์" (ไม่ผ่านเมนูสร้างเอกสาร · ตัวเลือก 35 แบบชุดเดียวกัน) ต้องแสดงไหม
3. เอกสารที่ถูกยกเลิก / ลบ ใน Visit ยังแสดงในตารางไหม และนับใน N ไหม
4. เอกสารที่สร้างหลังเปิดหน้า Discharge ค้างไว้ ตารางอัปเดตเองหรือต้องโหลดหน้าใหม่
5. ลำดับการเรียงแถว และลำดับเอกสารตอน "พิมพ์ทั้งหมด"
6. "พิมพ์ทั้งหมด" ส่งเป็นงานพิมพ์รวม 1 งาน หรือแยกงานต่อฉบับ · เอกสารต่างขนาดกระดาษ (A4 / A5) จัดการอย่างไร
7. คอลัมน์ "ประเภท" ของเอกสารแต่ละชนิดต้องแสดงคำอะไร (ตรงกับชื่อประเภทในเมนูสร้างเอกสารหรือไม่)
8. เอกสารผู้ป่วยใน (Fax Claim · บันทึกรับผู้ป่วยใน · ใบรับรองแพทย์สำหรับผู้ป่วยใน) สร้างได้ใน Visit OPD — ต้องแสดงที่ Discharge OPD ด้วยไหม
9. เอกสารกลุ่มเสียชีวิตควรแสดง / พิมพ์ที่ Discharge OPD ไหม (ผู้ป่วยเสียชีวิตไม่ได้จำหน่ายกลับบ้านตามปกติ)
10. หนังสือรับรองการตาย (ท.ร. 4/1) ไม่อยู่ในประเภทใดเลย มีแต่ใน "ทั้งหมด" — ตั้งค่าประเภทขาดหรือตั้งใจ

Permission / role
11. role อื่นนอกจากพยาบาล (แพทย์ / Super_User) เห็นหรือใช้ส่วนนี้ได้ไหม

Edge cases
12. Visit ที่จำหน่ายแล้ว / เปิดย้อนหลัง ยังพิมพ์จากจุดนี้ได้ไหม
13. ผู้ป่วยมีหลาย Encounter (หลายคลินิก) ใน Visit เดียว — เอกสารของทุก Encounter รวมมาไหม

---

# EXE — SBH-2758

## EXE - CT - V2.10.0  (parent: SBH-2758)

Status: Ready for Testing · Labels: 🍄 Improvement, VERSION 2.10.0, Improvement for golive - SBH + QA Module : OPD + QA Sub-module / Feature : EMR + QA Run : Cycle Test

```
ข้อมูลรอบทดสอบ
- ประเภทการทดสอบ: CT
- Scope / Version: V2.10.0
- Module: EMR / จำหน่ายผู้ป่วย (Discharge) OPD
- Requirement ที่อ้างอิง: SBH-2758 — [EMR] จุด Print เอกสารรวม ณ จุด Discharge ผู้ป่วยโดยพยาบาล
- Environment: SBH Dev / SBH Prod
- อนุมัติโดย: -

ขอบเขตการทดสอบ
- ส่วน "เอกสารประกอบการรับบริการครั้งนี้" ที่ Discharge ดึงเอกสารทุกประเภทที่สร้างจากเมนูสร้างเอกสารใน Visit ปัจจุบัน (ใบรับรองแพทย์ 13 แบบ + ประเภทอื่น 8 ประเภท + กลุ่มเสียชีวิต)
- ไม่แสดงเอกสารของ Visit อื่น · 1 ฉบับ = 1 แถว · จำนวน N ตรงกับแถว
- หัวคอลัมน์ใหม่แทน "คิว"
- ปุ่ม Print รายแถว · ปุ่ม "พิมพ์ทั้งหมด" · กรณี 0 / 1 เอกสาร

หมายเหตุ
- สร้างจาก Acceptance Criteria ของ requirement โดยตรง
- ไม่รวม BDD ตามกติกาปัจจุบัน
```

# Scenario และ Test Case

## TS-SBH-2758-HPY - แสดงและพิมพ์เอกสารทุกประเภทของ Visit จากจุด Discharge สำเร็จ

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Happy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2758-HPY
- Case Type: Happy
- Suffix: HPY
- Module: EMR / Discharge OPD
- Requirement ที่อ้างอิง: SBH-2758 — [EMR] จุด Print เอกสารรวม ณ จุด Discharge ผู้ป่วยโดยพยาบาล

วัตถุประสงค์
- ยืนยันว่าเอกสารทุกประเภทที่สร้างใน Visit แสดงครบที่ Discharge และพิมพ์รายฉบับ / ทั้งหมดได้ถูกต้อง

ขอบเขต Requirement
- AC 1 · AC 3 · AC 4 · AC 5 · AC 6
- BR 1 · BR 3 · BR 4 · BR 5 · BR 6

ความเสี่ยง
- เอกสารบางประเภทไม่ถูกดึงมา พยาบาลต้องไล่พิมพ์จากเมนูอื่น หรือผู้ป่วยกลับบ้านโดยไม่ได้เอกสาร
- พิมพ์ทั้งหมดได้ไม่ครบ / พิมพ์ผิดฉบับ

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
- ผู้ใช้ขอให้ทดสอบหลายประเภทเอกสาร → TC 001–021 ต่อประเภท + 022 รวมทุกฉบับ + 023–026 กลุ่มเสียชีวิต (ผู้ป่วยแยก)
```

### TC-SBH-2758-001 - แสดงใบรับรองแพทย์ (ภาษาอังกฤษ) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-001
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์ (ภาษาอังกฤษ)" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์ (ภาษาอังกฤษ)" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-002 - แสดงใบรับรองแพทย์ (ภาษาไทย) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-002
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์ (ภาษาไทย)" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์ (ภาษาไทย)" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-003 - แสดงใบรับรองแพทย์ลาป่วยที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-003
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์ลาป่วย" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์ลาป่วย" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-004 - แสดงใบรับรองแพทย์ลาหยุดที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-004
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์ลาหยุด" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์ลาหยุด" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-005 - แสดงใบรับรองแพทย์ใบขับขี่ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-005
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์ใบขับขี่" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์ใบขับขี่" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-006 - แสดงใบรับรองแพทย์ 5 โรค (ภาษาไทย) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-006
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์ 5 โรค (ภาษาไทย)" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์ 5 โรค (ภาษาไทย)" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-007 - แสดงใบรับรองแพทย์ตรวจสุขภาพคนต่างด้าวที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-007
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์ตรวจสุขภาพคนต่างด้าว / แรงงานต่างด้าว" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์ตรวจสุขภาพคนต่างด้าว / แรงงานต่างด้าว" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-008 - แสดงใบรับรองแพทย์เดินทางต่างประเทศ (Fit to Fly) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-008
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์เดินทางต่างประเทศ (Fit to Fly Medical Certificate)" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์เดินทางต่างประเทศ (Fit to Fly Medical Certificate)" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-009 - แสดงใบรับรองแพทย์แผนไทยที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-009
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์แผนไทย" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์แผนไทย" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-010 - แสดงใบรับรองแพทย์แผนจีนที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-010
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองแพทย์แผนจีน" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองแพทย์แผนจีน" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-011 - แสดงใบรับรองทางกายภาพบำบัดที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-011
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองทางกายภาพบำบัด" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองทางกายภาพบำบัด" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-012 - แสดงใบรับรองการฉีดวัคซีน (ภาษาอังกฤษ) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-012
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "ใบรับรองการฉีดวัคซีน (ภาษาอังกฤษ)" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบรับรองการฉีดวัคซีน (ภาษาอังกฤษ)" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-013 - แสดงแบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-013
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ใบรับรองแพทย์" > เลือก "แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ใบรับรองแพทย์" · เทคนิค: EP — ใบรับรองแพทย์ 1 แบบต่อ TC
```

### TC-SBH-2758-014 - แสดงใบส่งตัวไปรับการตรวจหรือรักษาต่อที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-014
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ส่งต่อไปสถานพยาบาลอื่น" > เลือก "แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ส่งต่อไปสถานพยาบาลอื่น" · เทคนิค: EP — ตัวแทน 1 ฉบับของประเภท
```

### TC-SBH-2758-015 - แสดง OPD Summary ที่สร้างใน Visit ในตารางเอกสารที่ Discharge — **Canceled 9 ธ.ค.: OPD Summary ไม่แสดงในตาราง Discharge (พยาบาลไม่พิมพ์ให้ผู้ป่วย · ผู้ใช้ยืนยัน)**

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-015
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "OPD Summary" > เลือก "OPD Summary" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "OPD Summary" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "OPD Summary" · เทคนิค: EP — ตัวแทน 1 ฉบับของประเภท
```

### TC-SBH-2758-016 - แสดงแบบบันทึกการให้คำแนะนำเพื่อเตรียมจำหน่ายผู้ป่วยที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-016
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "แบบบันทึกการให้คำแนะนำเพื่อเตรียมจำหน่ายผู้ป่วย" > เลือก "แบบบันทึกการให้คำแนะนำเพื่อเตรียมจำหน่ายผู้ป่วย" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "แบบบันทึกการให้คำแนะนำเพื่อเตรียมจำหน่ายผู้ป่วย" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "แบบบันทึกการให้คำแนะนำเพื่อเตรียมจำหน่ายผู้ป่วย" · เทคนิค: EP — ตัวแทน 1 ฉบับของประเภท
```

### TC-SBH-2758-017 - แสดงเอกสารยินยอมรับการตรวจ รักษา การทำผ่าตัด / หัตถการที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-017
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "เอกสารยินยอมและรับทราบ" > เลือก "แบบบันทึกรับทราบข้อมูลและยินยอมรับการตรวจ รักษา การทำผ่าตัด / หัตถการ" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "แบบบันทึกรับทราบข้อมูลและยินยอมรับการตรวจ รักษา การทำผ่าตัด / หัตถการ" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "เอกสารยินยอมและรับทราบ" · เทคนิค: EP — ตัวแทน 1 ฉบับของประเภท
```

### TC-SBH-2758-018 - แสดงใบขอรับเลือดที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-018
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "เอกสารทางการแพทย์" > เลือก "ใบขอรับเลือด" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบขอรับเลือด" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "เอกสารทางการแพทย์" · เทคนิค: EP — ตัวแทน 1 ฉบับของประเภท
```

### TC-SBH-2758-019 - แสดงรายงานผลการตรวจวินิจฉัยธาลัสซีเมียรายบุคคลที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-019
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "รายงานผลห้องปฏิบัติการ" > เลือก "รายงานผลการตรวจวินิจฉัยธาลัสซีเมียรายบุคคล" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "รายงานผลการตรวจวินิจฉัยธาลัสซีเมียรายบุคคล" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "รายงานผลห้องปฏิบัติการ" · เทคนิค: EP — ตัวแทน 1 ฉบับของประเภท
```

### TC-SBH-2758-020 - แสดงใบสั่งจ่ายยาเสพติดให้โทษประเภท ๒ (แบบ ยส.5) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-020
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "เอกสารแนบคำสั่งยา" > เลือก "ใบสั่งจ่ายยาเสพติดให้โทษในประเภท ๒ (แบบ ยส.5)" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "ใบสั่งจ่ายยาเสพติดให้โทษในประเภท ๒ (แบบ ยส.5)" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "เอกสารแนบคำสั่งยา" · เทคนิค: EP — ตัวแทน 1 ฉบับของประเภท
```

### TC-SBH-2758-021 - แสดงแบบฟอร์มแจ้งรับผู้ป่วยใน (Fax Claim) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-021
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ)
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "เอกสารสิทธิการรักษา" > เลือก "แบบฟอร์มแจ้งรับผู้ป่วยใน (Fax Claim)" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "แบบฟอร์มแจ้งรับผู้ป่วยใน (Fax Claim)" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "เอกสารสิทธิการรักษา" · เทคนิค: EP — ตัวแทน 1 ฉบับของประเภท
```

### TC-SBH-2758-022 - แสดงเอกสารครบทุกฉบับเมื่อสร้างเอกสารหลายประเภทใน Visit เดียว

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-022
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ (คัดกรองแล้ว · พร้อมตรวจ) และยังไม่มีเอกสารใน Visit
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสารใน Visit เดียวกันทีละฉบับ ครบ 21 ฉบับตาม TC-SBH-2758-001 ถึง TC-SBH-2758-021 (ใบรับรองแพทย์ 13 แบบ + ประเภทอื่น 8 ประเภท ๆ ละ 1 ฉบับ)
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้" เทียบกับรายการเอกสารที่สร้าง

## Expected Result
ตารางแสดงเอกสารครบทั้ง 21 ฉบับ ไม่มีฉบับไหนหาย ไม่มีฉบับซ้ำ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ใช้ Visit นี้ต่อใน TC 027–031
```

### TC-SBH-2758-023 - แสดงเอกสารสาเหตุการตายที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-023
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยทดสอบที่สร้างแยกสำหรับกลุ่มเอกสารเสียชีวิต (ไม่ใช้ร่วมกับ TC อื่น) มี Visit OPD เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "เสียชีวิต" > เลือก "สาเหตุการตาย" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "สาเหตุการตาย" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "เสียชีวิต" · ใช้ผู้ป่วยแยก (ผู้ใช้สั่ง 8 ธ.ค.) — ถ้าบันทึกแล้วผู้ป่วย / Visit เปลี่ยนสถานะจนทำ TC ถัดไปไม่ได้ ให้ใช้ผู้ป่วยใหม่ต่อ TC
```

### TC-SBH-2758-024 - แสดงเอกสารเสียชีวิตก่อนมาถึงที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-024
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยทดสอบที่สร้างแยกสำหรับกลุ่มเอกสารเสียชีวิต (ไม่ใช้ร่วมกับ TC อื่น) มี Visit OPD เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "เสียชีวิตก่อนมาถึง" > เลือก "เสียชีวิตก่อนมาถึง" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "เสียชีวิตก่อนมาถึง" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "เสียชีวิตก่อนมาถึง" · ใช้ผู้ป่วยแยก (ผู้ใช้สั่ง 8 ธ.ค.) — ถ้าบันทึกแล้วผู้ป่วย / Visit เปลี่ยนสถานะจนทำ TC ถัดไปไม่ได้ ให้ใช้ผู้ป่วยใหม่ต่อ TC
```

### TC-SBH-2758-025 - แสดงเอกสารเสียชีวิตระหว่างส่งต่อไปยังที่อื่นที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-025
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยทดสอบที่สร้างแยกสำหรับกลุ่มเอกสารเสียชีวิต (ไม่ใช้ร่วมกับ TC อื่น) มี Visit OPD เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "เสียชีวิตระหว่างส่งต่อไปยังที่อื่น" > เลือก "เสียชีวิตระหว่างส่งต่อไปยังที่อื่น" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "เสียชีวิตระหว่างส่งต่อไปยังที่อื่น" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "เสียชีวิตระหว่างส่งต่อไปยังที่อื่น" · ใช้ผู้ป่วยแยก (ผู้ใช้สั่ง 8 ธ.ค.) — ถ้าบันทึกแล้วผู้ป่วย / Visit เปลี่ยนสถานะจนทำ TC ถัดไปไม่ได้ ให้ใช้ผู้ป่วยใหม่ต่อ TC
```

### TC-SBH-2758-026 - แสดงหนังสือรับรองการตาย (ท.ร. 4/1) ที่สร้างใน Visit ในตารางเอกสารที่ Discharge

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-026
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยทดสอบที่สร้างแยกสำหรับกลุ่มเอกสารเสียชีวิต (ไม่ใช้ร่วมกับ TC อื่น) มี Visit OPD เปิดอยู่
2. Login ด้วย user แพทย์ > เปิด EMR > เมนูเอกสาร > สร้างเอกสาร > ประเภท "ทั้งหมด" > เลือก "หนังสือรับรองการตาย (ท.ร. 4/1)" > กรอกข้อมูล > บันทึก
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีแถว "หนังสือรับรองการตาย (ท.ร. 4/1)" ของ Visit นี้ 1 แถว · มีปุ่ม Print

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 1 / BR 1 · ประเภท "ทั้งหมด" (บน Dev-X ไม่พบเอกสารนี้ในประเภทอื่น มีแต่ใน "ทั้งหมด") · ใช้ผู้ป่วยแยก (ผู้ใช้สั่ง 8 ธ.ค.) — ถ้าบันทึกแล้วผู้ป่วย / Visit เปลี่ยนสถานะจนทำ TC ถัดไปไม่ได้ ให้ใช้ผู้ป่วยใหม่ต่อ TC
```

### TC-SBH-2758-027 - แสดงจำนวนเอกสารประกอบการรับบริการเท่ากับจำนวนแถวในตาราง

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-027
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: Visit ที่มีเอกสาร 21 ฉบับตาม TC-SBH-2758-022
2. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
3. อ่านตัวเลข N ในข้อความ "เอกสารประกอบการรับบริการครั้งนี้: N เอกสาร" แล้วนับจำนวนแถวในตาราง

## Expected Result
N เท่ากับจำนวนแถวในตาราง (21)

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 3 / BR 3
```

### TC-SBH-2758-028 - แสดงหัวคอลัมน์ชื่อเอกสารแทนคำว่าคิวในตารางเอกสาร

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : UIUX + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-028
Case Type: Happy
Test Type: UIUX

## Test Step
1. Precondition: Visit ที่มีเอกสารอย่างน้อย 1 ฉบับ
2. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
3. ดูหัวคอลัมน์ของตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
หัวคอลัมน์แสดง "ประเภท | ชื่อเอกสาร | Actions" · ไม่มีคำว่า "คิว"

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 4 · ชื่อ "ชื่อเอกสาร" เป็น [ข้อเสนอ] ในการ์ด — Dev-X 8 ธ.ค. แสดงหัวคอลัมน์นี้แล้ว
```

### TC-SBH-2758-029 - พิมพ์เอกสารรายแถวด้วยปุ่ม Print ได้เฉพาะฉบับที่เลือก

Status: Not Run · Priority: High · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-029
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: Visit ที่มีเอกสาร 21 ฉบับตาม TC-SBH-2758-022
2. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
3. กดปุ่ม Print ในคอลัมน์ Actions ของแถวเอกสารที่ไม่ใช่แถวแรก เช่น แบบฟอร์มอนุมัติใช้ยานอกบัญชียาหลักแห่งชาติ (แก้ 9 ธ.ค. · เดิม "แถว OPD Summary")
4. ตรวจเอกสารที่ได้

## Expected Result
ได้เอกสารเฉพาะฉบับของแถวที่กด 1 ฉบับ · ไม่มีฉบับอื่นติดมา

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 5 / BR 4
```

### TC-SBH-2758-030 - พิมพ์เอกสารทุกฉบับในตารางด้วยปุ่มพิมพ์ทั้งหมด

Status: Not Run · Priority: Urgent · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-030
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: Visit ที่มีเอกสาร 21 ฉบับตาม TC-SBH-2758-022
2. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
3. กดปุ่ม "พิมพ์ทั้งหมด"
4. ตรวจเอกสารที่ได้เทียบกับแถวในตาราง

## Expected Result
ได้เอกสารครบทุกฉบับที่อยู่ในตาราง (21 ฉบับ) ไม่ขาด ไม่ซ้ำ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 6 / BR 5
```

### TC-SBH-2758-031 - ตรวจสอบเนื้อหาและรูปแบบเอกสารที่พิมพ์จาก Discharge เหมือนพิมพ์จากเมนูต้นทาง

Status: Not Run · Priority: Medium · Labels: (ชุด HPY + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-031
Case Type: Happy
Test Type: Functional

## Test Step
1. Precondition: Visit ที่มีเอกสาร 21 ฉบับตาม TC-SBH-2758-022
2. Login ด้วย user แพทย์ > EMR > เมนูเอกสาร > พิมพ์ใบรับรองแพทย์ลาป่วยจากเมนูต้นทาง > เก็บเอกสารไว้เทียบ
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > กดปุ่ม Print ของแถวใบรับรองแพทย์ลาป่วย
4. เทียบเอกสารจาก 2 จุด

## Expected Result
เอกสารจาก Discharge มีเนื้อหาและรูปแบบเหมือนพิมพ์จากเมนูเอกสารต้นทาง

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 6
```

## TS-SBH-2758-UHP - ไม่แสดงเอกสารของ Visit อื่นที่จุด Discharge

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Unhappy

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2758-UHP
- Case Type: Unhappy
- Suffix: UHP
- Module: EMR / Discharge OPD
- Requirement ที่อ้างอิง: SBH-2758 — [EMR] จุด Print เอกสารรวม ณ จุด Discharge ผู้ป่วยโดยพยาบาล

วัตถุประสงค์
- ยืนยันว่าตารางเอกสารไม่ดึงเอกสารของ Visit อื่นของผู้ป่วยรายเดียวกันมาปน

ขอบเขต Requirement
- AC 2
- BR 1

ความเสี่ยง
- พิมพ์เอกสารของ Visit อื่นให้ผู้ป่วย (ข้อมูลผิดครั้ง / ผิดวันที่)

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2758-032 - ไม่แสดงเอกสารของ Visit ก่อนหน้าของผู้ป่วยรายเดียวกัน

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-032
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี Visit ก่อนหน้า (วันก่อน) ที่มีใบรับรองแพทย์ลาป่วย 1 ฉบับ
2. เปิด Visit ใหม่ให้ผู้ป่วยรายเดิม > Login ด้วย user แพทย์ > สร้างใบรับรองแพทย์ใบขับขี่ 1 ฉบับใน Visit ใหม่
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge ของ Visit ใหม่
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีเฉพาะใบรับรองแพทย์ใบขับขี่ของ Visit ใหม่ · ไม่มีใบรับรองแพทย์ลาป่วยของ Visit ก่อนหน้า

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 / BR 1
```

### TC-SBH-2758-033 - ไม่แสดงเอกสารของ Visit อื่นในวันเดียวกันของผู้ป่วยรายเดียวกัน

Status: Not Run · Priority: High · Labels: (ชุด UHP + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-033
Case Type: Unhappy
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วยมี Visit ที่ 1 ของวันนี้ที่มีใบรับรองแพทย์ลาป่วย 1 ฉบับ และ Visit ที่ 1 จำหน่ายแล้ว
2. เปิด Visit ที่ 2 ในวันเดียวกันให้ผู้ป่วยรายเดิม > Login ด้วย user แพทย์ > สร้างใบรับรองแพทย์ใบขับขี่ 1 ฉบับใน Visit ที่ 2
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge ของ Visit ที่ 2
4. ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ตารางมีเฉพาะใบรับรองแพทย์ใบขับขี่ของ Visit ที่ 2 · ไม่มีใบรับรองแพทย์ลาป่วยของ Visit ที่ 1

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 2 / BR 1
```

## TS-SBH-2758-EDG - จำนวนเอกสาร 0 / 1 ฉบับ และเอกสารประเภทเดียวกันหลายฉบับที่จุด Discharge

Status: Ready for Testing · Labels: requirement labels + QA Module : OPD + QA Sub-module / Feature : EMR + QA Case : Edge

```
ข้อมูลอ้างอิง
- Scenario ID: TS-SBH-2758-EDG
- Case Type: Edge
- Suffix: EDG
- Module: EMR / Discharge OPD
- Requirement ที่อ้างอิง: SBH-2758 — [EMR] จุด Print เอกสารรวม ณ จุด Discharge ผู้ป่วยโดยพยาบาล

วัตถุประสงค์
- ยืนยันการแสดงผลและปุ่ม "พิมพ์ทั้งหมด" ที่ค่าขอบของจำนวนเอกสาร และกรณีเอกสารประเภทซ้ำ

ขอบเขต Requirement
- AC 7
- BR 2 · BR 7

ความเสี่ยง
- เอกสารประเภทเดียวกันถูกรวมเป็นแถวเดียว ทำให้พิมพ์ไม่ครบ
- Visit ไม่มีเอกสารแล้วหน้า Discharge error หรือกดพิมพ์ได้

หมายเหตุ
- อิงตาม Acceptance Criteria ของ requirement
```

### TC-SBH-2758-034 - แสดงเอกสารประเภทเดียวกันหลายฉบับแยกแถว

Status: Not Run · Priority: High · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-034
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit เปิดอยู่ และยังไม่มีเอกสารใน Visit
2. Login ด้วย user แพทย์ > สร้างใบรับรองแพทย์ลาป่วย 2 ฉบับใน Visit เดียวกัน (วันลาไม่เหมือนกัน)
3. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > ดูตาราง "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
ใบรับรองแพทย์ลาป่วยแสดงแยก 2 แถว · N = 2

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 2
```

### TC-SBH-2758-035 - แสดง 0 เอกสารเมื่อ Visit ไม่มีเอกสารโดยไม่เกิด error

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-035
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: ผู้ป่วย OPD มี Visit ที่ไม่มีเอกสารจากเมนูสร้างเอกสาร
2. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
3. ดูส่วน "เอกสารประกอบการรับบริการครั้งนี้"

## Expected Result
แสดง "เอกสารประกอบการรับบริการครั้งนี้: 0 เอกสาร" · ไม่มีแถวในตาราง · ไม่มี error

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 / BR 7 · เทคนิค: BVA — ค่าขอบล่าง 0 ฉบับ
```

### TC-SBH-2758-036 - ปิดการใช้งานปุ่มพิมพ์ทั้งหมดเมื่อ Visit ไม่มีเอกสาร

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-036
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: Visit ที่ไม่มีเอกสารตาม TC-SBH-2758-035
2. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
3. กดปุ่ม "พิมพ์ทั้งหมด"

## Expected Result
ปุ่ม "พิมพ์ทั้งหมด" Disable กดไม่ได้ · ไม่มีงานพิมพ์ · ไม่มี error

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: AC 7 / BR 7 · เทคนิค: BVA — ค่าขอบล่าง 0 ฉบับ
```

### TC-SBH-2758-037 - เปิดใช้ปุ่มพิมพ์ทั้งหมดเมื่อ Visit มีเอกสาร 1 ฉบับ

Status: Not Run · Priority: Medium · Labels: (ชุด EDG + QA Type : Functional + QA Execution Type : Manual)

```
TC ID: TC-SBH-2758-037
Case Type: Edge
Test Type: Functional

## Test Step
1. Precondition: Visit ที่มีเอกสาร 1 ฉบับ
2. Login ด้วย user พยาบาล > จำหน่ายผู้ป่วย > Discharge > Section การจัดการหลังตรวจ
3. กดปุ่ม "พิมพ์ทั้งหมด"

## Expected Result
แสดง 1 เอกสาร · ปุ่ม "พิมพ์ทั้งหมด" กดได้ และได้เอกสาร 1 ฉบับ

## Test Result : (Env: SBH Dev) (Status)

## Test Result : (Env: SBH Prod) (Status)

หมายเหตุ: BR 7 · เทคนิค: BVA — ค่าขอบถัดจาก 0 (1 ฉบับ)
```
