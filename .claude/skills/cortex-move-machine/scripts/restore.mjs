// คืน memory / user skills / statusline บนเครื่องใหม่ — ไม่ทับไฟล์ที่มีอยู่แล้ว
// รัน (ที่รากโปรเจกต์): node .claude/skills/cortex-move-machine/scripts/restore.mjs <โฟลเดอร์ _machine-backup/วันที่>
// ไม่แตะ settings.json / settings.local.json (มีโหมดสิทธิ์ — ผู้ใช้ตั้งเอง)
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const from = process.argv[2] && resolve(process.argv[2]);
if (!from || !existsSync(join(from, 'memory'))) throw new Error('ระบุโฟลเดอร์ backup ที่มี memory/ อยู่ข้างใน');

const claude = join(homedir(), '.claude');
// ชื่อโฟลเดอร์ memory ของ Claude = path โปรเจกต์ โดยแทนทุกตัวที่ไม่ใช่ A-Z a-z 0-9 ด้วย "-"
const here = process.cwd().replace(/[^A-Za-z0-9]/g, '-');

const merge = (src, dst, label) => {
  mkdirSync(dst, { recursive: true });
  let added = 0, kept = 0;
  for (const f of readdirSync(src)) {
    if (existsSync(join(dst, f))) kept++;
    else { cpSync(join(src, f), join(dst, f), { recursive: true }); added++; }
  }
  console.log(`${label}: เพิ่ม ${added} · มีอยู่แล้วไม่ทับ ${kept} → ${dst}`);
};

for (const name of readdirSync(join(from, 'memory'))) {
  // memory ของโปรเจกต์นี้ → ย้ายไปชื่อโฟลเดอร์ตาม path ใหม่ · โปรเจกต์อื่นใช้ชื่อเดิม
  const isThis = /Cortex-Automate$/i.test(name);
  merge(join(from, 'memory', name), join(claude, 'projects', isThis ? here : name, 'memory'), isThis ? 'memory โปรเจกต์นี้' : `memory ${name}`);
}

const skills = join(from, 'claude-user', 'skills');
if (existsSync(skills)) merge(skills, join(claude, 'skills'), 'user skills');

const line = join(from, 'claude-user', 'statusline-command.sh');
if (existsSync(line) && !existsSync(join(claude, 'statusline-command.sh'))) {
  cpSync(line, join(claude, 'statusline-command.sh'));
  console.log('statusline-command.sh: เพิ่มแล้ว');
}
