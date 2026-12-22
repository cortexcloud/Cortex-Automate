// สำรองของที่ "ไม่ขึ้น git" ก่อนย้ายเครื่อง → _machine-backup/<วันที่>/ (อยู่ใน .gitignore)
// รัน (ที่รากโปรเจกต์ บนเครื่องเก่า): node .claude/skills/cortex-move-machine/scripts/backup.mjs
// ไม่คัดลอกความลับ: .env* · .auth/ · ~/.claude/.credentials.json · ~/.claude.json
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const root = process.cwd();
if (!existsSync(join(root, 'CLAUDE.md'))) throw new Error('ต้องรันที่รากโปรเจกต์ (โฟลเดอร์ที่มี CLAUDE.md)');

const claude = join(homedir(), '.claude');
const stamp = new Date().toLocaleDateString('sv-SE');
const out = join(root, '_machine-backup', stamp);
const report = [];

const copy = (from, to, label) => {
  if (!existsSync(from)) return report.push(`ข้าม (ไม่มี) ${label}`);
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
  report.push(`คัดลอก ${label}`);
};

// 1) memory ของทุกโปรเจกต์ (ไม่เอา transcript — ใหญ่หลาย GB)
const projects = join(claude, 'projects');
for (const name of existsSync(projects) ? readdirSync(projects) : []) {
  const mem = join(projects, name, 'memory');
  if (existsSync(mem) && readdirSync(mem).length) copy(mem, join(out, 'memory', name), `memory: ${name} (${readdirSync(mem).length} ไฟล์)`);
}

// 2) การตั้งค่า / สกิลระดับผู้ใช้
copy(join(claude, 'settings.json'), join(out, 'claude-user', 'settings.json'), 'settings.json (ไว้ดูอ้างอิง ไม่ restore อัตโนมัติ)');
copy(join(claude, 'statusline-command.sh'), join(out, 'claude-user', 'statusline-command.sh'), 'statusline-command.sh');
const skills = join(claude, 'skills');
for (const name of existsSync(skills) ? readdirSync(skills) : []) {
  if (name !== 'synced' && !name.startsWith('.'))copy(join(skills, name), join(out, 'claude-user', 'skills', name), `user skill: ${name}`);
}
copy(join(root, '.claude', 'settings.local.json'), join(out, 'project', 'settings.local.json'), '.claude/settings.local.json (อ้างอิง)');

// 3) ไฟล์ในโปรเจกต์ที่ยังไม่ commit (เช่น manuals/) — ตาม .gitignore จึงไม่มี .env / .auth
const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 })
  .split('\0')
  .filter((p) => p && !p.startsWith('_machine-backup/'));
const modified = execFileSync('git', ['diff', '--name-only', '--diff-filter=AM', '-z', 'HEAD'], { encoding: 'utf8', maxBuffer: 1 << 28 })
  .split('\0')
  .filter(Boolean);
for (const p of [...untracked, ...modified]) {
  mkdirSync(dirname(join(out, 'files', p)), { recursive: true });
  cpSync(join(root, p), join(out, 'files', p));
}
report.push(`คัดลอกไฟล์ที่ยังไม่ commit ${untracked.length + modified.length} ไฟล์ → files/`);

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
report.push(`branch ${git('branch', '--show-current')} @ ${git('log', '-1', '--format=%h %ad', '--date=iso')}`);
writeFileSync(join(out, 'BACKUP.txt'), report.join('\n') + '\n');
console.log(report.join('\n'));
console.log(`\nเก็บไว้ที่ ${out}`);
