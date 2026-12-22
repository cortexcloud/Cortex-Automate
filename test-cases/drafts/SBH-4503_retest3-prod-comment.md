# ร่าง Comment Retest ข้อ 3 SBH-4503 บน SBH Prod (หลัง Dev แจ้งแก้ · 11 ธ.ค. 2026 บ่าย) — ยังไม่ลง Linear

(ไฟล์อยู่ที่ clips/SBH-4503 Prod 2026-12-11 R2/REMED/)

---

Env : SBH Prod (index-DGPMpDIC.js · flag linked_hn_history เปิด)

Date : 11/12/2569

Result : Pass (Retest ข้อ 3 หลัง Dev แจ้งแก้)

**ข้อ 3 Remed ของ HN หลักแสดงใบยาของ HN รอง : Pass**

* เปิด Visit ER V6912116413 ของ HN หลัก 6905190 (เชื่อมโยง HN รอง 6905192) → One Day Order → Remed
* หน้าต่าง Re-medication from Prescription History แสดงใบยา "จาก HN 6905192" 09/12/2569 เลขที่ใบยา 01010 · VN V6912096385 / EN E6912097335 · ASPIRIN 81 MG GASTRO-RESISTANT TABLET 10 tablet
* API `GET /generated-emr-api/rpc/get-prescription-list?param[p-hn]=6905190&param[p-hns]={6905192}&…` → 200 คืนใบยา 691209-01010 (รอบก่อนตอบ 500)
* ดูอย่างเดียว ไม่กดเพิ่มยา · ปิด Visit แล้ว

[REMED-01.png] [REMED-02.png] [REMED-03.png] [คลิป REMED-clip-ข้อ3-Remed.webm]

ข้อ 2 (แท็บค่าใช้จ่าย) ไม่ได้ Retest รอบนี้ — ผลล่าสุดตาม Comment ก่อนหน้า (Fail)
