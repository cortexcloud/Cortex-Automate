# Station-OPD หมวด ORD — การ์ดบั๊ก (SBH Prod · 2 ธ.ค. 2569)

ทีม SBH · ไม่มีโปรเจกต์ · label `🐞 BUG` + `For OPD Biz Sim - SBH` + `VERSION 2.10.0` · สถานะ Waiting for Fixing Bugs · assign Suchat
(ผู้ใช้สั่งสร้างการ์ดไว้ล่วงหน้าในคำสั่ง 2 ธ.ค. — ไม่ต้องรอ "สร้างได้")

| # | การ์ด | แถวชีตสรุป | Priority | รูป |
|---|-------|-----------|----------|-----|
| A | [Bug][ORD-002][CPOE] - ยาใช้ภายนอก / ยาหยอดตา เพิ่มลงตะกร้าไม่ได้ (ErrInvalidAdministrativeRoute) | ใหม่ (พบเพิ่ม) | High | A-external-drug-route.png |
| B | [Bug][ORD-007][CPOE][DUE] - ขอ DUE แล้วส่งคำสั่งไม่ได้ "medication due form is incomplete" ไม่มีฟอร์ม DUE ให้กรอก / เรียกดู / พิมพ์ | 52 (ORD-007) | High | B-due-form-incomplete.png |
| C | [Bug][ORD-XX][CPOE] - หลังห้องยาสร้างใบยา รวมค่าใช้จ่าย (วันนี้) แสดงยาซ้ำในหมวด INSTRUMENT/MED SUPPLY | 90 (ORD-XX) | High | C-instrument-duplicate.png (Related SBH-3744 Done) |
| D | [Bug][ORD-011][CPOE][พิมพ์ใบคำสั่ง] - ใบคำสั่งของผู้ป่วย / ใบคำสั่งยา / ใบยานอกบัญชี หัวเอกสารเป็น โรงพยาบาลเอชแล็บ | ใหม่ (พบเพิ่ม) | Medium | D-order-sheet-header.png |
| F (Canceled 2 ธ.ค. — ICD9 ต้องเพิ่มแยกที่ส่วน ICD9-CM ไม่ใช่บั๊ก · ลบแถวชีตสรุปแล้ว) | [Bug][ORD-013][CPOE][หัตถการ] - แถวหัตถการที่สั่งไม่แสดงรหัส ICD9 | ใหม่ (พบเพิ่ม) | Medium | F-procedure-no-icd9.png |
| E | ใช้การ์ดเดิม SBH-3614 (Order Set ใส่หัตถการไม่ได้ · Waiting for Fixing Bugs) | ใหม่ (พบเพิ่ม ORD-010) | — | — |
