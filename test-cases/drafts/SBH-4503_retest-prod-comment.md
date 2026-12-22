# ร่าง Comment Retest SBH-4503 บน SBH Prod (รันซ้ำ 11 ธ.ค. 2026) — ยังไม่ลง Linear

(ภาพ / คลิปจะฝังตรงตำแหน่ง [ไฟล์] หลังอัปโหลด · ไฟล์ 11 ธ.ค. อยู่ที่ clips/SBH-4503 Prod 2026-12-11/ · REF / PROBE / RX มาจาก clips/SBH-4503 Prod 2026-12-09/)

---

Env : SBH Prod (index-DGPMpDIC.js · flag linked_hn_history เปิด)

Date : 11/12/2569

Result : Fail (ผ่าน 2 ข้อ · ไม่ผ่าน 2 ข้อ)

Result Test: Retest ทั้ง 4 ข้อด้วย Playwright แบบเปิดจอ · User1 · HN หลัก 6905190 · HN รอง 6905192 (เชื่อมโยงตั้งแต่ 09/12/2569 16:25 และ**ยังเชื่อมโยงค้างไว้**) · ภาพก่อนเชื่อมโยง / หน้า HN รองเอง / ใบยาของ HN รอง เก็บเมื่อ 09/12/2569 · รันซ้ำ 11/12/2569 ได้ผลเหมือน 09/12/2569 ทุกข้อ (ไฟล์แอปยังเป็นรุ่นเดิม)

**ข้อ 1 banner ของ HN หลักแสดง U/D ของ HN รอง : Pass**

* ก่อนเชื่อมโยง HN รอง 6905192 banner แสดง U/D "Essential (primary) hypertension"
* เชื่อมโยงแล้ว HN หลัก 6905190 banner แสดง U/D "Essential (primary) hypertension" (เดิมเป็น "-")

[REF-01.png] [CHK-01.png] [คลิป CHK-clip-CHK-ข้อ1.webm]

**ข้อ 2 Encounter ของ HN รองที่เปิดจาก HN หลักมีแท็บค่าใช้จ่าย : Fail**

* เปิดจาก HN รองเองมีแท็บ "ค่าใช้จ่าย" ทุก Encounter (E6912016418 · E6911306399 ก่อนเชื่อมโยง · E6912097335 ขณะเชื่อมโยง)
* เปิดจาก HN หลักไม่มีแท็บ "ค่าใช้จ่าย" ทั้ง 3 Encounter (ไม่มีทั้งบนแถบและในเมนู "…") รวม E6912097335 ซึ่งเป็น Encounter OPD ที่มีค่ายาจริง (ASPIRIN 5.00 บาท)
* Encounter ของ HN หลักเอง (E6911306394) มีแท็บนี้
* ข้อสังเกต: หน้า Encounter ที่เปิดจาก HN หลักขึ้นแถบ "ข้อมูลนี้มาจาก HN 6905192 (HN รองที่ผูกไว้) ดูได้อย่างเดียว ไม่สามารถแก้ไขหรือพิมพ์ได้" ถ้าตั้งใจซ่อนแท็บนี้ ขอ BA ยืนยัน Expected อีกครั้ง

[CHK-06.png] [PROBE-01.png] [CHK-02.png] [คลิป CHK-clip-CHK-E6912097335.webm]

**ข้อ 3 Remed ของ HN หลักแสดงใบยาของ HN รอง : Fail**

* เตรียมใบยาให้ HN รองบน Prod (09/12/2569): Visit OPD V6912096385 / E6912097335 → ASPIRIN 81 mg 10 เม็ด (Home med) → ใบยา 691209-01010 จ่ายยาแล้ว (DISPENSED · สิทธิ UC ยอด 0.00) → ปิด Visit
* 11/12/2569 เปิด Visit ER V6912116411 ของ HN หลัก → One Day Order → Remed → แถบเหลือง "โหลดข้อมูล HN ที่เชื่อมโยงไม่สำเร็จ แสดงเฉพาะใบยาของ HN นี้" และ "ไม่มีข้อมูล" (เหมือน 09/12/2569)
* หน้าเว็บส่ง HN รองแล้ว แต่ API ตอบ 500:
  * `GET /generated-emr-api/rpc/get-prescription-list?param[p-hn]=6905190&param[p-hns]={6905192}&…&filter[latestStatusCode][equals]=DISPENSED`
  * → `500 PostgREST ERROR: Could not find the function public.get_prescription_list(p_hn, p_hns) in the schema cache`
  * แอปจึงเรียกซ้ำแบบไม่ส่ง `p-hns` → ได้ 0 ใบ (ฐานข้อมูล Prod ยังไม่มีฟังก์ชันรุ่นที่รับ HN รอง · SBH Dev เรียกแบบเดียวกันตอบ 200)

[RX-09.png] [REMED-01.png] [REMED-02.png] [คลิป REMED-clip-ข้อ3-Remed.webm]

**ข้อ 4 Encounter ของ HN รองที่เปิดจาก HN หลักแสดงประเภทฉุกเฉิน : Pass**

* เปิดจาก HN รองเอง: E6912016418 / E6911306399 ประเภทฉุกเฉิน "Non-Trauma"
* เปิดจาก HN หลักขณะเชื่อมโยง: ทั้ง 2 Encounter แสดง "Non-Trauma" (เดิมเป็น "-") · ป้าย "จริง: ไม่มี" บนแถบแท็บในภาพ CHK-02 เป็นของข้อ 2

[REF-02.png] [CHK-02.png] [CHK-04.png] [คลิป CHK-clip-CHK-E6912016418.webm]

Visit ที่เปิดเพื่อทดสอบปิดครบแล้ว (V6912096385 ของ HN รอง · V6912096386 / V6912116411 ของ HN หลัก)
