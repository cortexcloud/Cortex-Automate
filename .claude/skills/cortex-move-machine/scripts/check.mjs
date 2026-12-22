// ตรวจว่าเครื่องนี้พร้อมรันโปรเจกต์ไหม (อ่านอย่างเดียว · ไม่พิมพ์ค่าใน .env)
// รัน (ที่รากโปรเจกต์): node .claude/skills/cortex-move-machine/scripts/check.mjs
import { execFileSync } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

let failed = 0;
const show = (ok, label, hint = '', optional = false) => {
  if (!ok && !optional) failed++;
  console.log(`${ok ? 'ผ่าน ' : optional ? 'เตือน' : 'ขาด  '} ${label}${ok || !hint ? '' : ` → ${hint}`}`);
};
const run = (cmd, args) => {
  try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000 }).trim(); }
  catch { return null; }
};

show(Number(process.versions.node.split('.')[0]) >= 24, `Node ${process.versions.node}`, 'ติดตั้ง Node 24');
show(run('git', ['--version']) !== null, 'Git', 'ติดตั้ง Git for Windows');
show(!!run('git', ['config', 'user.name']) && !!run('git', ['config', 'user.email']), 'git user.name / user.email', 'git config user.name "..." และ user.email');
show(run('git', ['ls-remote', '--heads', 'origin', 'Jame']) !== null, 'เข้าถึง origin (GitHub)', 'ล็อกอิน GitHub ใน Git Credential Manager');
show(existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe'), 'Google Chrome', 'ติดตั้ง Chrome');
show(existsSync('node_modules/@playwright/test'), 'node_modules', 'npm ci');
const pw = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright');
show(existsSync(pw) && readdirSync(pw).some((d) => d.startsWith('ffmpeg')), 'Playwright ffmpeg (อัดวิดีโอ)', 'npx playwright install ffmpeg');

const envs = [['.env', true], ['.env.sbh-prod', true], ['.env.sbh-dev', true], ['.env.moph-refer', false]];
for (const [file, required] of envs) {
  if (!existsSync(file)) { show(false, file, 'คัดลอกจากเครื่องเก่า', !required); continue; }
  const names = (f) => readFileSync(f, 'utf8').split(/\r?\n/).map((l) => l.match(/^\s*([A-Za-z_]\w*)\s*=\s*\S/)?.[1]).filter(Boolean);
  // .env.sbh-dev ใช้ user ร่วมกับ .env.sbh-prod (R76) จึงต้องมีแค่ BASE_URL
  const want = file === '.env.sbh-dev' ? ['BASE_URL'] : existsSync(`${file}.example`) ? names(`${file}.example`) : [];
  const have = names(file);
  const missing = want.filter((n) => !have.includes(n));
  show(missing.length === 0, `${file} (${have.length} ตัวแปร)`, `ตัวแปรว่าง / ไม่มี: ${missing.join(', ')}`, true);
}

// ชื่อ host ต้อง resolve ได้ — ระบบ รพ.สระบุรี (SBH) ต้องต่อ VPN SBH ก่อน
for (const [file] of envs.slice(0, 3)) {
  const url = existsSync(file) && readFileSync(file, 'utf8').match(/^\s*BASE_URL\s*=\s*["']?([^"'\s]+)/m)?.[1];
  if (!url) continue;
  const { hostname } = new URL(url);
  show(await lookup(hostname).then(() => true, () => false), `เครือข่าย ${hostname}`, 'ต่ออินเทอร์เน็ต / VPN SBH', true);
}

const mem = join(homedir(), '.claude', 'projects', process.cwd().replace(/[^A-Za-z0-9]/g, '-'), 'memory');
show(existsSync(join(mem, 'MEMORY.md')), 'memory ของ Claude', 'รัน restore.mjs');
show(run('python', ['-c', 'import docx, PIL']) !== null, 'Python + python-docx + Pillow (ทำคู่มือ)', 'pip install python-docx pillow', true);

console.log(failed ? `\nยังขาด ${failed} ข้อ` : '\nพร้อมแล้ว — ต่อด้วย: npx playwright test --project=setup (ลองล็อกอิน dev-x)');
process.exitCode = failed ? 1 : 0;
