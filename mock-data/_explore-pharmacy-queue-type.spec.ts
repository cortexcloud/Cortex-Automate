/**
 * ตรวจ (อ่านอย่างเดียว · dev-x 30 พ.ย. 2026): ห้องยาแต่ละห้องผูกกับหน่วยบริการคิว (QSU) ที่มีประเภทคิวยา M / S / L / R / P หรือไม่
 * ที่มา: signOPDOrders 400 `queue type not found for pharmacy queue type code "M" and queue service unit 3`
 * ใช้: npx playwright test -c playwright.mock.config.ts _explore-pharmacy-queue-type
 * ยิงเฉพาะ REST GET — ไม่เปิดหน้าตั้งค่า ไม่กดปุ่มใด ไม่พิมพ์ข้อมูลผู้ป่วย · ใช้ซ้ำหลังทีมแก้ได้
 */
import { test } from './fixtures';

interface QType { id: number; code: string; active: boolean; queueServiceUnitId: number }
interface Room { id: number; code: string; active: boolean; queueServiceUnitId: number | null; updatedAt: string; updatedBy: string; version: number; info: { th?: { name?: string } } }
interface Routing { clinicId: number | null; clinicName: string | null; wardName: string | null; locationId: number; days: string[]; openTime: string; closeTime: string; effectiveEndDate: string | null; active: boolean }

test('ห้องยาผูกกับ QSU ที่มีประเภทคิวยาหรือไม่', async ({ page }) => {
  test.setTimeout(2 * 60_000);
  let auth = '';
  page.on('request', (r) => { const a = r.headers()['authorization']; if (a && r.url().includes('/cortex-api/')) auth = a; });
  await page.goto('/cortex/apps');
  for (let i = 0; i < 60 && !auth; i++) await page.waitForTimeout(1_000);
  const get = async <T>(u: string): Promise<T> => {
    const r = await page.request.get(u, { headers: { authorization: auth }, timeout: 20_000 });
    const t = await r.text();
    if (r.status() !== 200) throw new Error(`GET ${u} → ${r.status()} ${t.slice(0, 200)}`);
    return JSON.parse(t) as T;
  };

  const types = (await get<{ data: QType[] }>('/generated-emr-api/queue-types?page=1&perPage=200&filter[active][equals]=true&sort=code.asc')).data;
  const { rooms } = await get<{ rooms: { id: number }[] }>('/cortex-api/pharmacy-room-routings/rooms');
  const routings = await get<Routing[]>('/cortex-api/pharmacy-room-routings');
  console.log(`M อยู่ที่ QSU: ${types.filter((t) => t.code === 'M').map((t) => `${t.queueServiceUnitId} (#${t.id})`).join(', ') || '(ไม่มี)'}`);

  for (const { id } of rooms) {
    const room = (await get<{ data: Room[] }>(`/generated-emr-api/locations?page=1&perPage=1&filter[id][equals]=${id}`)).data[0];
    if (!room?.active) continue;
    const codes = types.filter((t) => t.queueServiceUnitId === room.queueServiceUnitId).map((t) => t.code);
    console.log(`\n${codes.includes('M') ? 'มี M ' : 'ไม่มี M'} · ${room.code} "${room.info.th?.name}" (location ${id}) → QSU ${room.queueServiceUnitId ?? '-'} · ประเภทคิว: ${codes.join(', ') || '-'} · v${room.version} แก้ ${room.updatedAt} โดย ${room.updatedBy}`);
    for (const r of routings.filter((x) => x.active && x.locationId === id))
      console.log(`   ← ${r.clinicId ? `คลินิก ${r.clinicId} ${r.clinicName}` : `Ward ${r.wardName}`} · ${r.days.join('/')} ${r.openTime}–${r.closeTime}${r.effectiveEndDate ? ` ถึง ${r.effectiveEndDate}` : ''}`);
  }
});
