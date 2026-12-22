# ร่าง Comment Retest ข้อ 2 SBH-4503 บน SBH Dev (หลัง Dev แจ้งแก้ · 15 ธ.ค. 2026) — ยังไม่ลง Linear

(ไฟล์อยู่ที่ clips/SBH-4503 SBH Dev 2026-12-15/CHK/)

---

Env : SBH Dev (index-Dr6VfabC.js · flag linked_hn_history เปิด)

Date : 15/12/2569

Result : Pass (Retest ข้อ 2 หลัง Dev แจ้งแก้)

**ข้อ 2 เปิด Encounter ของ HN รองจาก HN หลักต้องมีแท็บค่าใช้จ่าย : Pass**

* เตรียมข้อมูลบน SBH Dev: HN หลัก 6950076 (มีชื่อ · Visit ER ปิดแล้ว) · HN รอง 6950078 (ไม่ระบุตัวตน · Visit ER V6912155410 / E6912156074 คัดกรอง ESI 3 · ปิด Visit) → เชื่อมโยง 6950078 (รอง) เข้า 6950076 (หลัก)
* HN หลัก 6950076 → ประวัติการรักษา → Encounter ER E6912156074 "จาก HN 6950078" → แถบแท็บ: ER Summary · สรุปการจำหน่าย · Timeline · CPR Progression · ประวัติ Custom Form · **ค่าใช้จ่าย**
* กดแท็บค่าใช้จ่าย → เปิดได้ แสดงค่าใช้จ่ายของ VN V6912155410 / EN E6912156074 (ยอด 0.00 เพราะไม่ได้สั่ง Order)

[CHK-01.png] [CHK-02.png] [คลิป CHK-clip-ข้อ2.webm]

ข้อสังเกต (นอกข้อ 2): ใน ER Summary ของ Encounter เดียวกัน ส่วน "Order ที่ได้รับ" และ "Consult" ขึ้น "ไม่สามารถโหลดข้อมูลส่วนนี้ได้" (เห็นใน CHK-01)
