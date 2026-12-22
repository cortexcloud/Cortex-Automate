# ร่าง Comment Retest ข้อ 2 SBH-4503 บน SBH Prod (หลัง Dev แจ้งแก้ · 15 ธ.ค. 2026) — ยังไม่ลง Linear

(ไฟล์อยู่ที่ clips/SBH-4503 Prod 2026-12-15/CHK/ · ร่างของ SBH Dev อยู่ที่ SBH-4503_retest2-sbhdev-comment.md — ยังไม่ลงเช่นกัน)

---

Env : SBH Prod (index-C4yWm6BW.js · flag linked_hn_history เปิด)

Date : 15/12/2569

Result : Pass (Retest ข้อ 2 หลัง Dev แจ้งแก้)

**ข้อ 2 Encounter ของ HN รองที่เปิดจาก HN หลักมีแท็บค่าใช้จ่าย : Pass**

* HN หลัก 6905190 (เชื่อมโยง HN รอง 6905192 ตั้งแต่ 09/12/2569) → ประวัติการรักษา → กด Encounter ที่ "จาก HN 6905192" ทั้ง 3 Encounter
* มีแท็บ "ค่าใช้จ่าย" ครบทั้ง 3 Encounter (รอบ 11/12/2569 ไม่มี):
  * E6912097335 (OPD): Encounter summary · OPD Summary · OPD Pre-Assessment · Timeline · EMR · **ค่าใช้จ่าย**
  * E6912016418 / E6911306399 (ER): ER Summary · สรุปการจำหน่าย · Timeline · CPR Progression · ประวัติ Custom Form · **ค่าใช้จ่าย**
* กดแท็บค่าใช้จ่ายเปิดได้: E6912097335 แสดง VN V6912096385 · ASPIRIN 81 MG 10 เม็ด 5.00 บาท (จ่ายแล้ว · สิทธิ UC)
* ตรวจแบบดูอย่างเดียว ไม่ได้สร้างข้อมูลใหม่ · ข้อ 1 (U/D บน banner) และข้อ 4 (Non-Trauma) ที่ตรวจในรอบเดียวกันยังผ่าน

[CHK-06.png] [CHK-07.png] [CHK-02.png] [CHK-03.png] [คลิป CHK-clip-CHK-E6912097335.webm]

(กรอบ "ประเภทฉุกเฉิน Non-Trauma" ใน CHK-02 เป็นของข้อ 4 · ตารางค่าใช้จ่ายของ E6912016418 ใน CHK-03 ว่างเพราะ Encounter นั้นไม่มีรายการ)
