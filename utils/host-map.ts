import dns from 'node:dns';

/**
 * SBH Dev หาชื่อโดเมนได้เฉพาะ DNS ในวงแลน (27 พ.ย. 2026: 192.168.137.1 ตอบ IP ภายใน · 1.1.1.1 / 8.8.8.8 ตอบ "Non-existent domain")
 * Windows สลับใช้ DNS 2 ตัว → หน้าแอปโหลดไฟล์ได้บ้างไม่ได้บ้าง ("Unable to preload CSS" · net::ERR_FAILED)
 * ตั้ง env `SBH_DEV_IP=<IP ภายใน>` → ชี้ 2 โดเมนของ SBH Dev ไป IP นั้นเฉพาะตอนรันเทส (ไม่แตะ hosts / การตั้งค่าเครื่อง):
 *   - Chrome ของเทส: `--host-resolver-rules`
 *   - คำขอฝั่ง Node (page.request · fetch เช็ค session): ดัก dns.lookup / dns.promises.lookup
 * ไม่ตั้ง env = ไม่ทำอะไร
 */
const SBH_DEV_HOSTS = ['cortex-dev.srbrhospital.com', 'id-cortex-dev.srbrhospital.com'];

let patched = false;

export function hostMapArgs(): string[] {
  const ip = process.env.SBH_DEV_IP?.trim();
  if (!ip) return [];
  if (!patched) {
    patched = true;
    const answer = (all?: boolean) => (all ? [{ address: ip, family: 4 }] : { address: ip, family: 4 });
    const origPromise = dns.promises.lookup.bind(dns.promises);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (dns.promises as any).lookup = (host: string, opts?: any) =>
      SBH_DEV_HOSTS.includes(host) ? Promise.resolve(answer(typeof opts === 'object' && opts?.all)) : origPromise(host, opts);
    const origCb = dns.lookup.bind(dns);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (dns as any).lookup = (host: string, opts: any, cb?: any) => {
      const callback = typeof opts === 'function' ? opts : cb;
      const options = typeof opts === 'function' ? {} : opts;
      if (!SBH_DEV_HOSTS.includes(host)) return origCb(host, options, callback);
      const all = typeof options === 'object' && options?.all;
      process.nextTick(() => (all ? callback(null, [{ address: ip, family: 4 }]) : callback(null, ip, 4)));
    };
  }
  return [`--host-resolver-rules=${SBH_DEV_HOSTS.map((h) => `MAP ${h} ${ip}`).join(', ')}`];
}
