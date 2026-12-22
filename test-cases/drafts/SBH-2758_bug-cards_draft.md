# ร่างการ์ดบั๊กจากการทดสอบ SBH-2758 บน SBH Dev (8 ธ.ค. 2569)

ผู้ใช้สั่ง "เปิดการ์ดบั๊ก (ร่างให้ดูก่อน)" · ยังไม่สร้างใน Linear จนกว่าผู้ใช้ตอบ "สร้างได้"

ค่าที่ใช้ทุกใบ (ตามการ์ด OPD วันนี้ SBH-4729 / SBH-4775):
- Template `Bug Template` ทีม SBH · Project `UAT#2 OPD EMR CPOE` · Priority High
- Label `🐞 BUG` + `For OPD Biz Sim - SBH` + `VERSION 2.10.0`
- สถานะ `Waiting for Fixing Bugs` · Assignee Suchat (ใส่ ID) · connector บัญชี Neranchara
- ภาพ: ตีกรอบเส้นประแดง + ป้าย `Actual:` (`.cache/2758bug/*.png`) ฝังด้วย prepare_file_upload

## สิ่งที่มีการ์ดอยู่แล้ว (ไม่สร้างซ้ำ)

| อาการ | การ์ดเดิม | ทำอะไร |
|---|---|---|
| ใต้ช่องจำหน่ายรูปแบบอื่นแสดงคำดิบ `opdDischargePanel.documentResolvedHint` | SBH-4663 (Waiting for Fixing Bugs) · SBH-3880 ข้อ 2 | ลงเป็นข้อสังเกตใน TC-003 + อ้าง SBH-4663 |
| OPD Note กด "สร้าง" แล้วไม่บันทึก (`Submit failed: TypeError: t is not iterable`) → OPD Summary สร้างไม่ได้ (404 NoReportData) → TC-015 Fail | SBH-3184 (Triage · โปรเจกต์เดียวกัน) | ถามผู้ใช้: Comment ผล SBH Dev ใน SBH-3184 + Related SBH-2758 (แนะนำ) หรือเปิดใบใหม่ |

---

## การ์ด A — Sub-Issue ใต้ SBH-2758

**ชื่อ:** `[Bug][EMR][Discharge เอกสารรวม] - ชื่อเอกสารในตาราง "เอกสารประกอบการรับบริการ" แสดงเป็นภาษาอังกฤษ`

```markdown
### **1. Environment & Context**
Help the dev recreate your world.
* **URL/Environment:** SBH Dev
* **User Account:** Nurse SBH (พยาบาล) · user1 (แพทย์สร้างเอกสาร)

### **2. Description**
1. ตาราง "เอกสารประกอบการรับบริการครั้งนี้" ในแผง Discharge แสดงชื่อเอกสารเป็นภาษาอังกฤษ
* **Expected Result:** คอลัมน์ "ชื่อเอกสาร" แสดงชื่อภาษาไทยตามที่แพทย์เลือกตอนสร้าง เช่น "ใบรับรองแพทย์ลาป่วย" (รอ BA ยืนยัน)
* **Actual Result:** แสดง "Medical Certificate for Sick Leave" / "Narcotic Drug Category 2 Prescription Form (Form Yor Sor 5)" / "Referral for Continued Examination or Treatment" ฯลฯ ขณะที่คอลัมน์ "ประเภท" เป็นภาษาไทย

![1-english-names.png](<อัปโหลด .cache/2758bug/1-english-names.png>)

### **Technical Details**
* พบทุกเอกสาร 7 แบบที่สร้างได้บน SBH Dev (ผู้ป่วย HN 6950035 / 6950052)
* ชื่อในเมนูสร้างเอกสารของแพทย์เป็นภาษาไทย (เช่น "ใบสั่งจ่ายยาเสพติดให้โทษในประเภท ๒ (แบบ ยส.5)") แต่ตาราง Discharge ใช้ชื่อภาษาอังกฤษ
* ใต้ช่องจำหน่ายรูปแบบอื่นยังแสดงคำดิบ `opdDischargePanel.documentResolvedHint` — มีการ์ด SBH-4663 แล้ว
```

---

## การ์ด B — การ์ดใหม่ในทีม SBH (ไม่ใช่ Sub-Issue · Related SBH-2758)

**ชื่อ:** `[Bug][OPD][สร้างเอกสาร] - ข้อความแจ้งกรอกช่องบังคับแสดงคำดิบ "opdMedicationDocumentRequiredError"`

```markdown
### **1. Environment & Context**
Help the dev recreate your world.
* **URL/Environment:** SBH Dev
* **User Account:** user1

### **2. Description**
1. กดบันทึกฟอร์มสร้างเอกสารโดยยังไม่กรอกช่องบังคับ ข้อความแจ้งขึ้นต้นด้วยคำดิบ "opdMedicationDocumentRequiredError:"
* **Expected Result:** แสดงข้อความภาษาไทย เช่น "กรุณากรอกข้อมูลให้ครบ: ชื่อผู้ป่วย, วันที่ออกใบสั่งยา, ลายเซ็นผู้สั่งยา"
* **Actual Result:** แสดง "opdMedicationDocumentRequiredError: ชื่อผู้ป่วย, วันที่ออกใบสั่งยา, ลายเซ็นผู้สั่งยา"

![2-rawkey-ys5.png](<อัปโหลด .cache/2758bug/2-rawkey-ys5.png>)

### **Technical Details**
* พบในฟอร์ม "ใบสั่งจ่ายยาเสพติดให้โทษในประเภท ๒ (แบบ ยส.5)" และ "แบบสำหรับส่งผู้ป่วยไปรับการตรวจหรือรักษาต่อ" ("opdMedicationDocumentRequiredError: สถานพยาบาลปลายทาง, การวินิจฉัยโรคขั้นต้น, สาเหตุการส่งต่อ")
* เป็นการตรวจฝั่งหน้าจอ (ไม่มี request ออกไปตอนกดบันทึก) — key แปลภาษาไม่มีใน locale
* เคยเห็นบน SBH Prod ในใบรับรองแพทย์ลาป่วย / ใบรับรองแพทย์ 5 โรค ของ ER (ไม่กรอก Diagnosis)
```

---

## การ์ด C — การ์ดใหม่ในทีม SBH (ไม่ใช่ Sub-Issue · Related SBH-2758 / SBH-4234 / SBH-4558)

**ชื่อ:** `[Bug][OPD][EMR] - เปิด EMR แล้วขึ้นแถบแดง "โหลดกลุ่มแบบฟอร์มหรือข้อมูลฉบับร่างไม่สำเร็จ" (clinical-form-groups 503)`

```markdown
### **1. Environment & Context**
Help the dev recreate your world.
* **URL/Environment:** SBH Dev
* **User Account:** Nurse SBH · user1

### **2. Description**
1. เปิด EMR ของ Visit OPD (แผงสรุปการรับบริการ) แล้วขึ้นแถบแดง "โหลดกลุ่มแบบฟอร์มหรือข้อมูลฉบับร่างไม่สำเร็จ กรุณาลองโหลดใหม่"
* **Expected Result:** แผงสรุปการรับบริการโหลดข้อมูลแบบฟอร์มได้ ไม่ขึ้นแถบแจ้งข้อผิดพลาด
* **Actual Result:** ขึ้นแถบแดงทุกครั้งที่เปิด (ทั้งก่อนและหลังแพทย์ตรวจเสร็จ) · ส่วน Chief complaint / Vital signs / Diagnosis แสดง "—"

![3-banner.png](<อัปโหลด .cache/2758bug/3-banner.png>)

### **Technical Details**
* `GET /cortex-api/clinical-form-groups?encounterId=E6912086023&…&readContext=OPD_EMR_PANEL` → **503** `{"errorCode":"STATE_UNAVAILABLE","message":"Save state unavailable; inspect the original operation before another submission","outcome":"UNKNOWN"}` (ทั้ง Nurse และ Super_User · 8 ธ.ค. 16:06)
* อาการกลุ่มเดียวกับ SBH-4234 (ER Physician Note 503 STATE_UNAVAILABLE) และ SBH-4558 (Pre-assessment 503) แต่เป็น endpoint อ่าน (GET) ของ EMR OPD
* เห็นในภาพหลักฐาน SBH-2758 บน SBH Dev ของผู้ป่วย HN 6950033 / 6950035 / 6950052
```
