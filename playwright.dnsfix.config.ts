// ชั่วคราว (SBH-4250 · 20 พ.ย. 2026): DNS ของ Windows ตอบ dev-x ไม่ได้ (curl 000 · --resolve ไป 10.250.0.7 ได้ 200)
// → เบราว์เซอร์ map โฮสต์ด้วย --host-resolver-rules · Node (setup / page.request) patch dns.lookup — ลบไฟล์นี้เมื่อ DNS กลับมาปกติ
import { buildConfig } from './playwright.base';

const IP = '10.250.0.7';
const HOSTS = ['dev-x.cortexcloud.co', 'id-dev-x.cortexcloud.co'];
// eslint-disable-next-line @typescript-eslint/no-require-imports
const dns = require('node:dns');
const orig = dns.lookup;
dns.lookup = function (host: string, opts: unknown, cb?: unknown) {
  if (typeof opts === 'function') { cb = opts; opts = {}; }
  if (!HOSTS.includes(host)) return orig.call(dns, host, opts, cb);
  const done = cb as (...a: unknown[]) => void;
  if (opts && typeof opts === 'object' && (opts as { all?: boolean }).all) return process.nextTick(done, null, [{ address: IP, family: 4 }]);
  return process.nextTick(done, null, IP, 4);
};

const config = buildConfig({ testDir: process.env.DNSFIX_DIR ?? './tests' });
config.use = { ...config.use, launchOptions: { args: [`--host-resolver-rules=${HOSTS.map((h) => `MAP ${h} ${IP}`).join(', ')}`] } };
export default config;
