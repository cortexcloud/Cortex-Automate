---
name: cortex-move-machine
description: เช็คลิสต์ย้าย / ตั้งเครื่องใหม่สำหรับรัน Claude กับโปรเจกต์ Cortex Automate และสำรองของที่ไม่ขึ้น git (memory ของ Claude · user skills · ไฟล์ค้าง) พร้อมสคริปต์ backup / restore / check. ใช้เมื่อผู้ใช้พูดว่า "ย้ายเครื่อง", "รัน Claude อีกเครื่อง", "ตั้งเครื่องใหม่", "เครื่องใหม่", "backup / สำรองก่อนย้าย", "restore memory", "เช็คว่าเครื่องนี้พร้อมไหม". ไม่ใช่สำหรับการรันเทส (cortex-automate)
---

# ย้ายไปรัน Claude อีกเครื่อง

สคริปต์ทั้ง 3 ตัวรันที่**รากโปรเจกต์** · ตอบผู้ใช้เป็นภาษาไทย · commit / push เมื่อผู้ใช้สั่งเท่านั้น

## A. เครื่องเก่า (ก่อนย้าย)

- [ ] ปิดงานที่ค้างครึ่งทาง (เทสกำลังรัน · Visit ที่ยังไม่ปิด)
- [ ] `git status` → commit งานที่ต้องการ
- [ ] **ก่อน push: เช็กว่า repo เป็น Private** (GitHub → Settings → General → Danger Zone) — 22 ธ.ค. 2026 ยังเป็น **Public**
- [ ] ก่อน push ภาพ / เอกสาร: เช็กชื่อผู้ป่วยจริง (โดยเฉพาะ `manuals/*/raw/` ที่ถ่ายจาก SBH Prod และยังไม่เบลอ)
- [ ] `git push origin Jame`
- [ ] `node .claude/skills/cortex-move-machine/scripts/backup.mjs` → ได้ `_machine-backup/<วันที่>/`
- [ ] รอ OneDrive sync เสร็จ (ไอคอนเมฆไม่หมุน) — หรือคัดลอกโฟลเดอร์ backup ใส่ไดรฟ์
- [ ] ส่ง `.env` · `.env.sbh-prod` · `.env.sbh-dev` · `.env.moph-refer` ไปเครื่องใหม่ทางช่องที่ปลอดภัย (**ห้าม** git / แชท / อีเมล) — ใช้ OneDrive บัญชีเดียวกัน ไฟล์จะตามไปในโฟลเดอร์เดิม
- [ ] ถ้าต้องใช้หลักฐานเก่า: โฟลเดอร์ `clips/` (ไม่ขึ้น git · **ราว 50 GB** ณ 22 ธ.ค. 2026 — เช็กพื้นที่ OneDrive / ดิสก์เครื่องใหม่ก่อน)
- [ ] (ไม่บังคับ) ประวัติแชท `~/.claude/projects/<โฟลเดอร์โปรเจกต์>/*.jsonl` — ใหญ่ราว 13 GB · memory กับสกิลพอสำหรับทำงานต่อ

## B. ติดตั้งบนเครื่องใหม่

- [ ] Claude Desktop → ล็อกอินบัญชีเดิม (แท็บ Code)
- [ ] Git for Windows · Node.js 24 · Google Chrome
- [ ] **VPN SBH** (client + โปรไฟล์) — ไม่ต่อ = เปิด SBH Dev ไม่ได้ (`ERR_NAME_NOT_RESOLVED`)
- [ ] OneDrive บัญชีบริษัท
- [ ] เฉพาะงานคู่มือ: Python 3 + `pip install python-docx pillow` · Microsoft Word (แปลง PDF)
- [ ] เฉพาะงานคลังยา: โปรแกรม HiVentory

## C. เอาโปรเจกต์มา

- [ ] `git clone https://github.com/cortexcloud/Cortex-Automate.git C:\dev\Cortex-Automate` แล้ว `git checkout Jame`
      (แนะนำ**นอก OneDrive** — 2 เครื่อง sync โฟลเดอร์ `.git` เดียวกันจะชนกัน และ `npm install` เจอ `EPERM` / `EBUSY`)
- [ ] `git config user.name "..."` และ `git config user.email "..."` (เครื่องเก่าตั้งไว้ระดับ repo จึงไม่ติดมากับ clone)
- [ ] วางไฟล์ `.env*` ที่รากโปรเจกต์ · คัดลอก `_machine-backup/<วันที่>/files/` ทับรากโปรเจกต์ถ้ามีไฟล์ที่ไม่ได้ commit
- [ ] `npm ci` แล้ว `npx playwright install ffmpeg` (ใช้ Chrome ในเครื่อง ไม่ต้องโหลด browser)
- [ ] `.auth/` **ไม่ต้องย้าย** — รันเทสรอบแรกจะล็อกอินใหม่เอง

## D. ตั้ง Claude

- [ ] เปิดโฟลเดอร์โปรเจกต์ในแท็บ Code (สกิล + Sub Agent ใน `.claude/` + `.mcp.json` มากับ repo)
- [ ] `node .claude/skills/cortex-move-machine/scripts/restore.mjs <ที่อยู่ _machine-backup\วันที่>` — คืน memory (เปลี่ยนชื่อโฟลเดอร์ตาม path ใหม่ให้เอง) + user skills + statusline
- [ ] ตั้งโหมดสิทธิ์ / model เองในแอป (ดูค่าเดิมได้ที่ `claude-user/settings.json` — สคริปต์ไม่คืนให้อัตโนมัติ)
- [ ] Connectors: **Linear** (เช็กว่าเป็นบัญชีตัวเอง / ใส่ assignee ด้วย ID) · Figma ถ้าจะแก้ FigJam
- [ ] MCP `playwright` (จาก `.mcp.json`) กดอนุญาตตอนถูกถาม
- [ ] Extension **Claude in Chrome** + ล็อกอินเว็บที่ใช้ใน Chrome (Linear · GitHub · ชีตผลเทส)
- [ ] เปิดสิทธิ์ computer use ถ้าจะคุม HiVentory

## E. ตรวจว่าพร้อม

- [ ] `node .claude/skills/cortex-move-machine/scripts/check.mjs` ไม่มีบรรทัด "ขาด"
- [ ] `npm run typecheck`
- [ ] `npx playwright test --project=setup` (ล็อกอิน dev-x)
- [ ] ถาม Claude ในเครื่องใหม่ว่า "จำกฎตอบภาษาไทยและงาน Station-OPD ได้ไหม" — เช็กว่า memory มาครบ

## จุดที่ผูกกับเครื่องเดิม (แก้เมื่อเจอ)

- สกิล `cortex-automate` §2–3 ยังอ้าง path `C:\Users\jame4\...` — ใช้ path จริงของเครื่องนั้น
- `manuals/er/prelude.js` ฝัง path `C:/Users/SuchatChancherngsila/OneDrive - .../Cortex Automate`
- shell ของ Claude อาจไม่เห็น Node: `export PATH="/c/Program Files/nodejs:$PATH"`

## หลังย้าย

- [ ] ทำงานจากเครื่องเดียวต่อครั้ง — เริ่มวันด้วย `git pull` (R60) จบด้วย push
- [ ] ถ้าเครื่องเก่าต้องคืน: ลบ `.env*` · `.auth/` · ออกจากระบบ Claude / GitHub / Linear (ถามผู้ใช้ก่อนลบทุกครั้ง)
