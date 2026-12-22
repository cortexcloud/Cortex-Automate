// สร้างเตียง SBHAUTO บน SBH Dev ด้วย graphql CreateBed (ผู้ใช้สั่ง 21 ธ.ค. 2026 ตอน SBH-4653 TC-006 "สร้างเตียง SBHAUTO บน SBH Dev" — หออายุรกรรม ชาย ไม่มีเตียง SBHAUTO)
// ใช้ ward / room / bedType ชุดเดียวกับเตียง Sur1 (อ่านจาก bedSetupBeds) · ชื่อที่มีอยู่แล้วข้าม · BED_FROM / BED_TO (ตั้งต้น 01–10) · BEDS_READ=1 = อ่านอย่างเดียว
// รัน: npx playwright test -c playwright.sbh-dev.mock.config.ts ipd-auto-beds-sbh-dev --grep @BEDS-SBHDEV --no-deps --project=chrome
import { expectOk, gotoErDashboard } from '../helpers/functions/er';
import { trackAuthorization } from '../helpers/functions/er-report';
import { expect, test } from './fixtures';
import { SYSTEM } from './uat-er';

test('สร้างเตียง SBHAUTO บน SBH Dev', { tag: ['@BEDS-SBHDEV'] }, async ({ page }) => {
  test.skip(SYSTEM !== 'sbh-dev', 'สคริปต์นี้สำหรับ SBH Dev เท่านั้น');
  test.setTimeout(10 * 60_000);
  const authorization = trackAuthorization(page);
  await gotoErDashboard(page);
  const gql = async (query: string, variables: Record<string, unknown> = {}) => {
    const res = await page.request.post('/cortex-api/graphql', { headers: { authorization: authorization() }, data: { query, variables } });
    await expectOk(res, 'graphql');
    return (await res.json()) as { data?: Record<string, any>; errors?: { message: string }[] };
  };
  const list = await gql('{ bedSetupBeds(filter: { includeInactive: true }) { id name active wardId roomId bedTypeId detail { status } } }');
  if (list.errors?.length) console.log(`อ่านเตียง: ${list.errors.map((e) => e.message).join(' / ')}`);
  const beds = (list.data?.bedSetupBeds ?? []) as { id: number; name: string; active: boolean; wardId: number; roomId: number; bedTypeId: number; detail: { status: string } }[];
  console.log(`เตียงทั้งระบบ ${beds.length}: ${beds.map((b) => `${b.name}(w${b.wardId}/r${b.roomId}/t${b.bedTypeId}/${b.detail?.status}${b.active ? '' : '/off'})`).join(', ').slice(0, 1500)}`);
  const ref = beds.find((b) => b.name === 'Sur1');
  expect(ref, 'ต้องมีเตียง Sur1 เป็นค่าอ้างอิง ward / room / bedType').toBeTruthy();
  if (process.env.BEDS_READ === '1') return;
  const existing = new Set(beds.map((b) => b.name));
  const from = Number(process.env.BED_FROM ?? 1);
  const to = Number(process.env.BED_TO ?? 10);
  for (let i = from; i <= to; i++) {
    const name = `SBHAUTO-${String(i).padStart(2, '0')}`;
    if (existing.has(name)) {
      console.log(`${name}: มีอยู่แล้ว ข้าม`);
      continue;
    }
    const c = await gql('mutation CreateBed($input: CreateBedInput!) { createBed(input: $input) { id name } }', {
      input: { wardId: ref!.wardId, roomId: ref!.roomId, bedTypeId: ref!.bedTypeId, name, status: 'available', remark: 'สำหรับผู้ป่วย AUTO (Cortex Automate)' },
    });
    console.log(`${name}: ${c.errors?.length ? `ไม่สำเร็จ ${c.errors.map((x) => x.message).join(' / ')}` : `สร้างแล้ว id ${c.data?.createBed?.id}`}`);
  }
  const after = ((await gql('{ bedSetupBeds(filter: { includeInactive: true }) { name active detail { status } } }')).data?.bedSetupBeds ?? []) as { name: string; active: boolean; detail: { status: string } }[];
  const auto = after.filter((b) => b.name.startsWith('SBHAUTO-'));
  console.log(`รวมเตียงทั้งระบบ ${after.length} · SBHAUTO ${auto.length} เตียง (ว่าง ${auto.filter((b) => b.detail.status === 'available' && b.active).length})`);
});
