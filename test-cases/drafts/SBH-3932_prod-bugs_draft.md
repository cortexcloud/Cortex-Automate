# การ์ดบั๊กจากการทดสอบ SBH-3932 (30 พ.ย. 2026) — สร้างใน Linear แล้ว: ใบ 1 = SBH-4505 · ใบ 2 = SBH-4504 · ใบ 3 = SBH-4503

> **ใช้เนื้อหาใน Linear เป็นหลัก** ด้านล่างคือร่างก่อนสร้าง สิ่งที่ต่างจากร่าง:
> - **ใบ 1:** เขียนใหม่จากผลตรวจซ้ำด้วย HN 6905191 / E6911306398 ที่คัดกรองครบ (ร่างเดิมใช้ 6905192 ซึ่ง `triagedAt` ว่าง) · ภาพใหม่อยู่ที่ `clips/SBH-3932 Prod 2026-11-30 Note-retest/upload/`
> - **ใบ 2:** ผู้ใช้ให้อยู่ที่ SBH แทน ER → ทีม SBH Project ไม่มีโปรเจกต์และ Milestone · ชื่อ `[Bug][CDSS][One Day Order] - …`
> - **ใบ 3:** เพิ่มข้อจำกัดของข้อ 4 ว่า Visit E6911306396 คัดกรองไม่สมบูรณ์ · 18:05 เพิ่มผลตรวจ E6911306399 ที่คัดกรองครบ (ยังเป็น "-" เมื่อเปิดจาก HN หลัก) + ภาพ · Assignee ถูกเปลี่ยนเป็น Thanadon (17:37)
> - ทั้ง 3 ใบเพิ่มบรรทัด "พบจากสคริปต์อัตโนมัติ ยังไม่ได้ทำซ้ำด้วยมือ" · สร้างด้วยบัญชี Neranchara (ผู้ใช้อนุมัติ) · Assignee Suchat

ภาพ: `clips/SBH-3932 Prod 2026-11-30/upload/bug/` (กรอบและป้ายเป็นของสคริปต์ ไม่ใช่หน้าจอระบบ) · ทุกข้อพบจากสคริปต์อัตโนมัติ **ยังไม่ได้ทำซ้ำด้วยมือ**

| ใบ | เรื่อง | รูปแบบที่เสนอ | Priority ที่เสนอ |
|---|---|---|---|
| 1 | ER Physician Note บันทึกไม่ได้ (ไฟล์ฟอร์ม 404) | การ์ดใหม่ใน `[SBH] ER` | Urgent (อาจกระทบแพทย์ · ยืนยันแค่ผู้ป่วยทดสอบ 1 ราย) |
| 2 | CDSS ไม่เตือนแพ้ยา paracetamol | การ์ดใหม่ใน `[SBH] ER` (อาจต้องส่งต่อทีม CDSS / ข้อมูลยา) | Urgent (อาจเสี่ยงต่อผู้ป่วย · ยังไม่รู้สาเหตุ) |
| 3 | Merge HN: ข้อมูลของ HN รองแสดงไม่ครบ 4 ข้อ | Sub-Issue ใต้ SBH-3932 | High |

**ค่าที่เสนอ:** Template `Bug Template` · สถานะ Waiting for Fixing Bugs · Label `🐞 BUG` + `VERSION 2.10.0` + `Natthaphat ( MOD ) 🙈` · Assignee Suchat Chancherngsilapakul · Milestone: ใบ 1–2 `ER - เก็บตก, edge case` (ตามร่างการ์ดบั๊กล่าสุด) / ใบ 3 ตามการ์ดแม่ · ใบ 3 เป็นการ์ดใหม่ ไม่เปิด SBH-4240 ซ้ำ เพราะเป็นอาการคนละชุด

**การ์ดที่เช็กแล้ว (ค้นด้วยคำสำคัญ ไม่ได้ไล่ครบทุกใบ):** ยังไม่พบใบที่ตรงกัน · COR-5967 = รูปช่องท้องบน TMH · SBH-4411 = ย้ายข้อมูลแพ้ยาจาก SSB · SBH-4356 เป็น Remed จาก SSB (ดูจากชื่อ ยังไม่ได้อ่านรายละเอียด) · SBH-3607 เป็นอาการไฟล์ฟอร์ม 404 ที่เคยพบ (จากบันทึกในสกิล คนละไฟล์)

---

## ใบที่ 1 — การ์ดใหม่

**ชื่อ:** `[Bug][ER][ER Physician Note] - SBH Prod บันทึก ER Physician Note ไม่ได้ เพราะไฟล์ฟอร์มตอบ 404`

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod (index-DXnWbH6h.js)
* **User Account:** User1

### **2. Description**

1. กรอก ER Physician Note แล้วปุ่มบันทึกกดไม่ได้

* **Expected Result:** ฟอร์มต้องโหลดครบ และบันทึก ER Physician Note ได้
* **Actual Result:** ผู้ป่วย HN 6905192 (E6911306396) → Overview → กรอก Present illness และ Diagnosis K30 → มีส่วนของฟอร์มขึ้น "ไม่สามารถแสดงฟอร์มได้" → ปุ่มบันทึกกดไม่ได้นานกว่า 60 วินาที
  * เมนู ER Physician Note (แท็บแยก): ขึ้น "กำลังรอการเชื่อมต่อตัวกรอกข้อมูลที่รองรับ ยังไม่สามารถบันทึกได้"

[ภาพ: `BUG1-2-physician-note-overview.png`]

[ภาพ: `BUG1-1-physician-note-tab.png`]

### **Technical Details**

* `GET /emr-form-artifacts/er-physical-examination-system-v1.js` = **404** (trace 15:01–15:02 · เช็กซ้ำแบบไม่ล็อกอิน 15:03 และ 16:10)
* ชื่อที่ไม่มี `-v1` และชื่อ `-v2` ก็ตอบ 404 (15:03) · `er-diagnosis-v1.js` และ `body-chart.js` ตอบ 200
* พบปุ่มบันทึกกดไม่ได้ใน Overview 2 รอบกับผู้ป่วยรายเดียวกัน · ยังไม่ได้เช็กผู้ป่วยรายอื่น
* Dev-X: ไฟล์นี้ตอบ 404 เช่นกัน แต่ร่างบั๊กของอีก session วันเดียวกันระบุว่าบันทึก ER Physician Note ได้ (API 200) จึงยังไม่ใส่ Dev-X และยังไม่ยืนยันว่า 404 เป็นสาเหตุเดียว

---

## ใบที่ 2 — การ์ดใหม่

**ชื่อ:** `[Bug][ER][One Day Order] - CDSS ไม่เตือนแพ้ยา paracetamol ทั้งที่ผู้ป่วยมีประวัติแพ้`

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod (index-DXnWbH6h.js)
* **User Account:** Doctor (แพทย์ ER)

### **2. Description**

1. เลือกยาที่มี paracetamol แล้วไม่มีการเตือนแพ้ยา

* **Expected Result:** เมื่อเลือกยาที่ผู้ป่วยแพ้ ปุ่ม "การแพ้ยา" ต้องแสดงจำนวนรายการเตือน และกดดูรายละเอียดได้
* **Actual Result:** HN 6905190 (V6911305577 · ไม่ได้เชื่อมโยง HN) banner แสดง "แพ้ยา: paracetamol (SUBS)" → One Day Order → เลือกยา → ปุ่ม "การแพ้ยา" ไม่มีตัวเลขและกดไม่ได้
  * `MED0000618` PARACETAMOL 325 MG TABLET: ไม่เตือน
  * `med0000030` DUOCETZ (paracetamol 325 mg + tramadol hydrochloride 37.5 mg): ไม่เตือน

[ภาพ: `BUG4-1-cdss-paracetamol-618.png`]

[ภาพ: `BUG4-2-cdss-paracetamol-030.png`]

### **Technical Details**

* **ไม่ได้เกิดเฉพาะตอน Merge HN:** ทดสอบใน Visit เดิมขณะเชื่อมโยง HN (15:36–15:39) และหลังยกเลิก (15:44–15:46) ยา paracetamol ทั้ง 2 รหัสไม่เตือนทั้งสองรอบ
* **กรณีที่เตือน:** ขณะเชื่อมโยง `med0000006` UTO LINCOMYCIN เตือน "lincomycin (SUBS) — 360245 — Mild" จากข้อมูลแพ้ของ HN รอง หลังยกเลิกไม่เตือน ตามที่ควร [ภาพอ้างอิง: `REF-cdss-lincomycin-linked.png`]
* **ยังสรุปไม่ได้:** `MED0000130` LINCOMYCIN HCL ไม่เตือนขณะเชื่อมโยง แม้ banner แสดงแพ้ lincomycin (หลังยกเลิกไม่ต้องเตือน เพราะ HN หลักไม่ได้แพ้)
* ตอนบันทึก paracetamol ตัวเลือกเป็น "paracetamol (VTM)" ส่วน banner แสดง "(SUBS)" · ยังไม่ได้ตรวจการผูกรหัสยากับรหัสแพ้ยา
* รอหลังเลือกยา 12 วินาทีก่อนตรวจปุ่ม · **ไม่ได้เพิ่มยาลงตะกร้าหรือส่งคำสั่ง** จึงไม่รู้ว่าขั้นถัดไปจะเตือนหรือไม่
* ไม่พบคำขอที่ชื่อมีคำว่า CDSS ในข้อมูลที่จด แต่ตัวจดดักเฉพาะชื่อที่กำหนด จึงสรุปไม่ได้ว่าไม่มีการเรียก API

---

## ใบที่ 3 — Sub-Issue ใต้ SBH-3932 (Related SBH-4240)

**ชื่อ:** `[Bug][ER][Merge HN] - HN หลักไม่แสดง U/D, แท็บค่าใช้จ่าย, ใบยาใน Remed และประเภทฉุกเฉินของ HN รอง`

### **1. Environment & Context**

Help the dev recreate your world.

* **URL/Environment:** SBH Prod (index-DXnWbH6h.js) ข้อ 1, 2, 4 · Dev-X ข้อ 3
* **User Account:** User1 (ข้อ 1–4) · Doctor (ข้อ 4)

### **2. Description**

1. banner ของ HN หลักไม่แสดง U/D ของ HN รอง

* **Expected Result:** banner ของ HN หลักต้องแสดง U/D ของ HN รองที่เชื่อมโยง *(รอ BA ยืนยัน)*
* **Actual Result:** HN รอง 6905192 มี U/D "Essential (primary) hypertension" และแสดงบน banner ของตัวเอง → เชื่อมโยงเข้า HN หลัก 6905190 → ประวัติทางการแพทย์ของ HN หลักแสดง U/D "จาก HN 6905192" แต่ banner เป็น "-"

[ภาพ: `BUG2-1-ud-owner.png` — HN รองก่อนเชื่อมโยง]

[ภาพ: `BUG2-2-ud-primary.png` — HN หลักหลังเชื่อมโยง]

2. Encounter ของ HN รองที่เปิดจาก HN หลักไม่มีแท็บค่าใช้จ่าย

* **Expected Result:** Encounter ของ HN รองที่เปิดจาก HN หลักต้องมีแท็บค่าใช้จ่ายเหมือนเปิดจาก HN รอง *(รอ BA ยืนยัน)*
* **Actual Result:** E6911306396 เปิดจาก HN รองมีแท็บค่าใช้จ่าย → เชื่อมโยงแล้วเปิดจาก HN หลัก → ไม่มีแท็บค่าใช้จ่าย

[ภาพ: `BUG2-3-cost-owner.png` — เปิดจาก HN รอง]

[ภาพ: `BUG2-4-cost-primary.png` — เปิดจาก HN หลัก]

3. Remed ของ HN หลักไม่แสดงใบยาของ HN รอง

* **Expected Result:** Remed ของ HN หลักต้องแสดงใบยาของ HN รองให้เลือก *(รอ BA ยืนยัน)*
* **Actual Result:** HN หลัก 6933072 เชื่อมโยงกับ HN รอง 6933086 → เมนูประวัติใบยาแสดงใบยา 01002 "จาก HN 6933086" → เปิด Remed ใน V69112629203 → "ไม่มีข้อมูล"

[ภาพ: `BUG3-1-remed-history.png` — ประวัติใบยา]

[ภาพ: `BUG3-2-remed-dialog.png` — Remed]

4. Encounter ของ HN รองที่เปิดจาก HN หลักไม่แสดงประเภทฉุกเฉิน

* **Expected Result:** ER Summary ต้องแสดงประเภทฉุกเฉินตรงกับที่เปิดจาก HN รอง (อิงหลัก AC-B3 ที่ให้เห็นข้อมูลครบเท่าการเปิดจาก HN รอง)
* **Actual Result:** E6911306396 เปิดจาก HN รองแสดง "Non-Trauma" → เชื่อมโยงแล้วเปิดจาก HN หลัก → ช่องประเภทฉุกเฉินเป็น "-"

[ภาพ: `BUG2-5-emergency-owner.png` — เปิดจาก HN รอง]

[ภาพ: `BUG2-6-emergency-primary.png` — เปิดจาก HN หลัก]

### **Technical Details**

* **ข้อ 1:** ที่ HN หลัก `GetUnderlyingDisease` ที่ส่ง `includeLinkedHns: true` ได้ I10 (`sourceHn: 6905192`) · ที่ส่ง `false` และ `GetUnderlyingDiseaseSnapshotByHN` ได้รายการว่าง · ยังไม่รู้ว่า banner ใช้คำขอใด
* **ข้อ 2:** ใช้ User1 ทั้งก่อนและหลังเชื่อมโยง · Encounter ของ HN หลักเองมีแท็บนี้ (User1 ขณะเชื่อมโยง · Doctor หลังยกเลิก) · ไม่พบแท็บนี้ทั้งบนแถบและในเมนู "…" · ยังไม่รู้ว่าตั้งใจซ่อนหรือไม่ · ยังไม่ได้ทดสอบกับ Encounter ที่มีค่าใช้จ่าย
* **ข้อ 3 (Dev-X):** `rpc/get-prescription-list` ใช้ตัวกรองเดียวกัน (OPD / home-med · `DISPENSED`)
  * ประวัติใบยา: ส่ง `param[p-hn]=6933072` และ `param[p-hns]={6933086}` → 1 ใบ (`691116-01002`)
  * Remed: ส่งเฉพาะ `param[p-hn]=6933072` → 0 ใบ · ไม่ได้จดรุ่นไฟล์แอปขณะทดสอบ
  * SBH Prod: คำขอ Remed ไม่ส่ง HN รองเช่นกัน และโค้ด Remed ไม่ได้ส่ง `includeLinkedHns` (ค่าตั้งต้น `false`) · ยังยืนยันผลไม่ได้ เพราะผู้ป่วยทดสอบไม่มีใบยา
* **ข้อ 4:** เปิดจาก HN รองได้ "Non-Trauma" ทั้งก่อนเชื่อมโยง (User1) และหลังยกเลิก (Doctor) · เปิดจาก HN หลักขณะเชื่อมโยงได้ "-" ทั้ง User1 และ Doctor · ยังไม่ได้ดู API ของช่องนี้
* flag `linked_hn_history` ของ SBH Prod เปิดอยู่ขณะทดสอบ · หลังทดสอบยกเลิกการเชื่อมโยงบน SBH Prod แล้ว ถ้าจะทำซ้ำต้องเชื่อมโยงใหม่

---

## คำถามถึง BA (ไม่ใส่เป็นข้อบั๊ก)

1. ข้อ 1–3 ของใบที่ 3 อยู่ใน Scope หรือไม่ (การ์ดไม่ได้ระบุ U/D, แท็บค่าใช้จ่าย และ Remed โดยตรง) และระบบตั้งใจซ่อนแท็บค่าใช้จ่ายหรือไม่
2. ทั้งสอง HN แพ้ paracetamol แต่รายการเดียวของ HN หลักแสดงแหล่งที่มาเป็น "จาก HN 6905192" อย่างเดียว ต้องแสดงว่าเป็นข้อมูลของ HN หลักด้วยหรือไม่ และ HN หลักต้องแก้ไขข้อมูลของตัวเองได้หรือไม่ (ยังไม่ได้ลองแก้ไข)
