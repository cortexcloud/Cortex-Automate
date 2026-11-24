---
name: cortex-rax-lab-interface
description: สเปก Interface API ระหว่าง Cortex กับ RAX LIS (ระบบ Lab ของ รพ.สระบุรี — SBH RAX Lab Interface API Spec ลงวันที่ 21 ส.ค. 2026 อ้างอิง "Specify Interface API รพ.สระบุรี by API V.1.0.0.0") — 5 endpoint (Lab order · Barcode · Result · Specimen status · Cancel) + Keycloak token + ฟิลด์ / ความยาว / Required ทุกตัว + Mapper สถานะ / Flag + รูปแบบวันที่ + Response contract + ตัวอย่าง JSON. ใช้เมื่อผู้ใช้พูดถึง "Rax", "RAX LIS", "Lab Interface", "api/lab/request", "api/lab/barcode", "api/lab/result", "api/lab/status", "api/lab/cancel", "ต่อ Lab กับ Rax", "ส่ง order ไป LIS", "LIS callback", "ผล Lab ย้อนเข้า Cortex", "flagResult", "ACCEPT_SPECIMEN / REJECT_SPECIMEN", "เทส / Mock ยิง API Lab" หรือเขียน Test Case / สเปก / Mock ที่เกี่ยวกับการเชื่อม Lab. ใช้คู่กับ cortex-automate (กฎ / ความลับ) เมื่อจะเขียนเทสหรือสคริปต์ยิง API. ไม่ใช่สำหรับ Gam LIS (ถ้า spec ต่าง ต้องถามผู้ใช้) และไม่ใช่หน้าจอ Lab ฝั่ง Cortex UI
---

# Cortex ↔ RAX LIS — Interface API Spec

สร้าง 19 พ.ย. 2026 จากไฟล์ `SBH RAX Lab Interface API Spec 1.pdf` (14 หน้า · Date: 2026-08-21 · Scope: Cortex / RAX LIS)
ภาพรวมกระบวนการ Lab (Vendor Rax + Gam) อยู่ที่ FigJam ตามบันทึก `lab-vendor-workflow-diagram` — Rax / Gam ทำงานเหมือนกัน แต่ **สเปกฉบับนี้ระบุเฉพาะ RAX**
**โหลด `cortex-automate` คู่กันเสมอ** (ความลับ §6: ห้ามพิมพ์ client_secret / token ลงแชทหรือไฟล์ · เทสกับ Dev-X ก่อน Prod)

## 1) หลักการ (ปรับจาก spec เดิม V.1.0.0.0)

1. JSON field เป็น **camelCase** ทั้งหมด
2. `computerName` เป็น **required** (ระบุ station: ชื่อเครื่อง / IP / ชื่อสถานที่)
3. LIS ส่ง barcode / result / specimen status **กลับเข้า Cortex API**
4. Cortex ส่ง cancel order / test ไป LIS **แยก** จาก flow specimen status
5. Report file ในผลใช้ **`fileBase64` เท่านั้น**

## 2) Endpoint

| Flow | ทิศทาง | Endpoint |
|---|---|---|
| ขอ token | RAX → Keycloak | `[KeycloakURL]/realms/cortex/protocol/openid-connect/token` |
| Lab order | Cortex → LIS | `[LIS DomainURL]/api/lab/request/` |
| Barcode callback | LIS → Cortex | `[Cortex API DomainURL]/api/lab/barcode/` |
| Result callback | LIS → Cortex | `[Cortex API DomainURL]/api/lab/result/` |
| Specimen status | LIS → Cortex | `[Cortex API DomainURL]/api/lab/status/` |
| Cancel order/test | Cortex → LIS | `[LIS DomainURL]/api/lab/cancel/` (RAX ต้อง expose path นี้) |

(ในสเปกบางที่เขียน path ไม่มี `/` ท้าย — ใช้แบบมี `/` ตาม Overview · ถ้ายิงแล้ว 404 ลองสลับ)

**Flow หลัก**: Cortex POST request → Ack · LIS POST barcode → Ack · LIS POST result → Ack
**Flow สถานะ**: LIS POST status (เช่น REJECT) → Ack · **Flow ยกเลิก**: Cortex POST cancel → Ack

## 3) Authentication

- ทุก request ใช้ header `Authorization: Bearer <accessToken>`
- **RAX → Cortex API (callback)**: ขอ token ด้วย client credentials — POST `application/x-www-form-urlencoded` ฟิลด์ `client_id` (Cortex ออกให้ เช่น `cortex-api`) · `client_secret` (Cortex ส่งให้ภายหลัง) · `grant_type=client_credentials` (ค่าคงที่) · ตอบ `access_token`, `expires_in: 300` (5 นาที — ต้องขอใหม่เมื่อหมดอายุ), `token_type: Bearer`, `scope: email profile`
- **Cortex → RAX LIS (order / cancel)**: ใช้ bearer token ที่ตกลงกับ RAX (ไม่ใช่ Keycloak ข้างบน)
- รายละเอียด issuer / client ของ RAX callback ยังไม่ได้ส่ง ("จะส่งให้ภายหลัง") → ถามทีมก่อนยิงจริง

## 4) วันที่ / เวลา (ทุก field)

`dd/mm/yyyy HH:mm:ss` · เฉพาะวันที่ `dd/mm/yyyy` · **ปี ค.ศ. เท่านั้น** (2026 ไม่ใช่ 2569) · Timezone `Asia/Bangkok` · 24 ชั่วโมง

## 5) Lab Order Request (Cortex → LIS)

| Field | Len | Req | คำอธิบาย |
|---|---|---|---|
| requestNo | 20 | Y | Request No. / LN |
| hn | 20 | Y | HN |
| titleName | 30 | N | คำนำหน้า |
| firstName / lastName | 100 | Y / Y | ชื่อ / นามสกุล |
| sex | 1 | Y | `M` ชาย · `F` หญิง |
| birthDate | 10 | Y | dd/mm/yyyy |
| idCard | 20 | N | เลขบัตร ปชช. |
| passport | 20 | N | |
| phone | 50 | N | |
| requestTime | 20 | Y | dd/mm/yyyy HH:mm:ss |
| vn / an | 20 | N | VN / AN |
| height | 20 | N | ส่วนสูง |
| visitType | 10 | Y | `OPD` หรือ `IPD` |
| wardCode / wardName | 30 / 100 | Y / Y | ward/clinic |
| doctorCode / doctorName | 30 / 100 | N | |
| rightsCode / rightsName | 30 / 100 | N | สิทธิการรักษา |
| urgent | 1 | Y | `0` ไม่ด่วน · `1` ด่วน · `2` ด่วนมาก |
| queueNo | 10 | N | |
| queueType | 1 | N | `1` คนไข้ทั่วไป · `0` อื่นๆ (code จาก HIS ตาม master ที่ตกลง — ไม่ตรง master / ไม่ส่ง LIS ยังรับ order แล้วใช้ default ของ LIS) |
| computerName | 50 | **Y** | station |
| comment | 500 | N | |
| tests | list | Y | รายการ test |

`tests[]`: `testCode` (30, Y) · `testName` (100, Y)

## 6) Barcode Callback (LIS → Cortex)

Header: `requestNo` (20,Y) · `hn` (20,Y) · `name` (100,**Y**) ชื่อคนไข้ · `age` (20,N) · `ward` (100,N) · `barcodes` (list,Y)
`barcodes[]`: `barcodeNo` (30,Y) · `barcodeTime` (50,Y เวลาสั่งพิมพ์ barcode) · `specimen` (100,Y) · `section` (100,Y ชื่อแผนก) · `testCode` (30,Y) · `test` (100,Y) · `volume` (20,N ปริมาณที่เจาะ)
ตัวอย่าง: barcodeNo `REQ001-01` · specimen `Clotted blood` · section `Chem` · volume `3 ml`

## 7) Result Callback (LIS → Cortex)

Header: `requestNo` (20,Y) · `hn` (20,Y) · `titleName` (30,N) · `firstName` (100,Y) · `lastName` (100,Y) · `statusResult` (10,N: `ACTIVE`/`COMPLETE`) · `tests` (list,Y) · `files` (list,N)
`tests[]`: `testCode` (30,Y) · `testName` (100,Y) · `parameters` (list,Y)
`parameters[]`: `parameterCode` (30,Y) · `parameterName` (100,Y) · `valueType` (10,N: `String`/`Number`/`Boolean`) · `result` (500,**Y**) · `flagResult` (2,N) · `unit` (100,N) · `normalRange` (100,N) · `reportCode` (30,Y ผู้ report) · `reportTime` (20,Y) · `approveCode` (30,Y ผู้ approve) · `approveTime` (20,Y)
`files[]`: `fileType` (10,Y: `pdf`/`jpg`/`jpeg`/`png`) · `fileName` (255,N) · `fileBase64` (Y)

**กฎไฟล์**: `fileBase64` = raw base64 (เช่น `JVBERi0x...`) · **ห้ามมี prefix** `data:application/pdf;base64,` · ส่งไฟล์ผ่าน `fileBase64` เท่านั้น

**Status mapper**: `COMPLETE` → **final** · `ACTIVE` หรือค่าว่าง → **partial**
(ตัวอย่างในสเปกส่ง `"statusResult": "Complete"` ตัวพิมพ์เล็กผสม — เทสควรลองทั้ง `COMPLETE` / `Complete` แล้วบันทึกว่า Cortex รับหรือไม่)

**Flag mapper** (flagResult → Cortex):

| ส่งมา | ความหมาย | Cortex แปล |
|---|---|---|
| ว่าง / N | Normal | ว่าง / N |
| L | Low | L |
| H | High | H |
| A | Abnormal | A |
| AL | Abnormal Low | L + abnormal |
| AH | Abnormal High | H + abnormal |
| CL | Critical Low | LL |
| CH | Critical High | HH |

ลำดับความสำคัญถ้าส่งได้ flag เดียว: 1) Critical (CL, CH) 2) Abnormal (A, AL, AH) 3) High/Low (H, L) 4) Normal (N / ว่าง)
RAX ที่มี legacy flag `LL` / `HH` ให้ **normalize เป็น `CL` / `CH` ก่อนส่ง** เข้า Cortex API

## 8) Specimen Status Callback (LIS → Cortex)

ใช้แจ้ง accept / reject / hold ของสิ่งส่งตรวจหรือ test โดยไม่ส่งเป็นผลปลอม
ฟิลด์: `requestNo` (20,Y) · `hn` (20,Y) · `status` (10,Y: `ACCEPT`/`REJECT`/`HOLD`) · `reasonCode` (30,N) · `reason` (500,N) · `updateBy` (30,Y) · `updateTime` (20,Y) · `tests` (list,N — ไม่ส่ง = ทั้ง order) ← `testCode` (30,Y) · `testName` (100,N)

| RAX | Cortex |
|---|---|
| ACCEPT | ACCEPT_SPECIMEN |
| REJECT | REJECT_SPECIMEN |
| HOLD | HOLD |

หมายเหตุ: เป็นสถานะ **ระดับ order** · ถ้าส่งหลาย test ใน request เดียว ต้องเป็น status เดียวกันทั้งหมด
ตัวอย่าง: `REJECT` + `reasonCode: HEMOLYSIS` + `reason: Specimen hemolysis` + `updateBy: LIS001`

## 9) Cancel Request (Cortex → LIS)

ฟิลด์: `requestNo` (20,Y) · `hn` (20,Y) · `cancelType` (10,**Y**: `ORDER`/`TEST`) · `reasonCode` (30,N) · `reason` (500,N) · `cancelBy` (30,Y) · `cancelTime` (20,Y) · `tests` (list,N — **Required เมื่อ cancelType=TEST**) ← `testCode` (30,Y) · `testName` (100,N)
ตัวอย่าง: `cancelType: ORDER` · `reasonCode: CORTEX_CANCEL` · `reason: Doctor cancelled order` · `tests: []`

## 10) Response Contract

ใช้กับ barcode / result / status ที่ RAX ยิงเข้า Cortex **และ** ที่ RAX ตอบกลับ cancel (รูปแบบเดียวกัน)
Body: `status` (number, Y: `0` = success, อื่นๆ = HTTP/error code) · `message` (string 500, Y) · `requestNo` (20, N)

| กรณี | HTTP | body.status |
|---|---|---|
| Success | 200 | 0 |
| Invalid payload | 400 | 400 |
| Unauthorized | 401 | 401 |
| Request not found | 404 | 404 |
| Duplicate / conflict | 409 | 409 |
| Internal error | 500 | 500 |

ตัวอย่าง error: `{"status":400,"message":"requestNo is required","requestNo":"REQ001"}`

## 11) ชุดกรณีทดสอบที่สเปกชี้ (ใช้ร่าง TC / สคริปต์ยิง API)

- **Auth**: ไม่ใส่ token / token หมดอายุ (300 วิ) / client_secret ผิด → 401
- **Validation (400)**: ขาด Required แต่ละตัว (เช่น `requestNo`, `computerName`, `tests`, `result`, `reportCode`, `approveTime`, `status`, `cancelType`) · เกินความยาว · `sex` ไม่ใช่ M/F · `visitType` ไม่ใช่ OPD/IPD · วันที่ผิดรูปแบบ / ปี พ.ศ. · `fileType` นอก pdf/jpg/jpeg/png · `fileBase64` มี data URI prefix · `cancelType=TEST` แต่ไม่ส่ง `tests`
- **404**: `requestNo` ที่ Cortex ไม่เคยส่งไป · **409**: callback ซ้ำ
- **Flow**: order → barcode → result (ACTIVE = partial แล้ว COMPLETE = final) · REJECT แล้วสถานะ Cortex = REJECT_SPECIMEN · HOLD · ACCEPT · cancel ORDER / TEST
- **Flag**: ครบทุกค่าใน mapper + LL/HH normalize + ลำดับความสำคัญ
- **queueType** ไม่ตรง master / ไม่ส่ง → LIS ยังรับ order (default)
- **ผลแนบไฟล์**: pdf / jpg / jpeg / png แสดงใน Cortex ได้

## 12) ช่องว่าง / ต้องถามก่อนทำ

- URL จริงของ `[KeycloakURL]` / `[LIS DomainURL]` / `[Cortex API DomainURL]` ต่อ env (Dev-X / Prod) — สเปกไม่ระบุ
- bearer token ที่ใช้ Cortex → RAX และ client ของ RAX callback — "ส่งให้ภายหลัง"
- ค่า master ของ `queueType` อื่นนอกจาก 0 / 1 และรหัส `reasonCode` ที่ตกลงกัน (มีแค่ตัวอย่าง `HEMOLYSIS`, `CORTEX_CANCEL`)
- ข้อความ PDF บางจุดไม่ชัด (ตารางตัดบรรทัด) — ค่า Required / Length ในสกิลนี้อ่านจากข้อความ PDF โดยตรง · ถ้าผู้ใช้ได้สเปกฉบับใหม่ให้ตรวจวันที่ในหัวเอกสารแล้วอัปเดตสกิลนี้

ยังไม่มีสเปก Playwright / helper ใดเรียก API นี้ในโปรเจกต์ (ค้นแล้ว 19 พ.ย. 2026) — ถ้าจะเขียน ให้ถามผู้ใช้เรื่อง env + token ก่อน
