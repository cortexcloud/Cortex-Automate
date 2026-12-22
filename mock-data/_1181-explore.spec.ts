import { trackAuthorization } from '../helpers/functions/er-report';
import { test } from './fixtures';

// สำรวจ (อ่านอย่างเดียว) ราคา / เครดิตสิทธิของรายการที่จะใช้ Retest SBH-1181 บน SBH Dev — ไม่กดปุ่มที่เขียนข้อมูล
// รัน: npx playwright test -c playwright.sbh-dev.mock.config.ts _1181-explore --project=chrome --no-deps
const CODES = (process.env.CODES ?? 'MED0000619,MED0000524,MED0000756,MED0001017,MED0002009,MED0000484,MED0000489,LAB0000001,IMG0000194,ACT0004950').split(',');
const PLANS = process.env.PLANS ?? '';

test('SBH-1181 สำรวจราคา / เครดิต (SBH Dev)', async ({ page }) => {
  test.setTimeout(180_000);
  const auth = trackAuthorization(page);
  await page.goto('/cortex/apps');
  await page.waitForTimeout(8_000);
  const get = async (path: string) => {
    const r = await page.request.get(path, { headers: { authorization: auth() } });
    return { status: r.status(), body: await r.text() };
  };
  for (const code of CODES) {
    const p = await get(`/generated-emr-api/products?filter[code][equals]=${encodeURIComponent(code)}`);
    let id: number | undefined;
    try {
      const j = JSON.parse(p.body);
      const item = (j.data ?? j.items ?? j)[0];
      id = item?.id;
      console.log(`## ${code} id=${id} price=${item?.defaultUnitPrice} name=${JSON.stringify(item?.info ?? item?.name).slice(0, 120)} type=${item?.type ?? item?.productType}`);
    } catch {
      console.log(`## ${code} ${p.status} ${p.body.slice(0, 200)}`);
    }
    if (id) {
      const b = await get(`/cortex-api/products/benefits?ids=${id}${PLANS ? `&insurancePlanIds=${PLANS}` : ''}`);
      console.log(`   benefits ${b.status} ${b.body.slice(0, 1500)}`);
    }
  }
  if (process.env.SCAN) {
    // สแกนยา MED…: หาตัวที่เพดาน UC OPD < ราคา (จ่ายส่วนต่าง) และตัวที่ไม่มีเพดาน UC OPD (เบิกไม่ได้เลย)
    const partial: string[] = [];
    const none: string[] = [];
    for (let pageNo = Number(process.env.SCAN_FROM ?? 1); pageNo <= Number(process.env.SCAN); pageNo++) {
      const r = await get(`/generated-emr-api/products?page=${pageNo}&perPage=200&${process.env.SCAN_QUERY ?? "filter[code][startsWith]=MED"}&filter[active][equals]=true&sort=code.asc`);
      const items = (JSON.parse(r.body).data ?? []) as { id: number; code: string; defaultUnitPrice: number; info?: { th?: { name?: string } } }[];
      if (!items.length) break;
      const b = JSON.parse((await get(`/cortex-api/products/benefits?ids=${items.map((i) => i.id).join(',')}&insurancePlanIds=3`)).body);
      const lim = new Map<number, number>();
      for (const it of b.productBenefitPlanItems ?? []) if (it.benefitPlanId === 'UC' && (it.visitClass === 'OPD' || it.isForAllVisitClass)) lim.set(it.productId, it.benefitLimitPerUnit);
      for (const i of items) {
        const price = b.unitPrices?.[i.id] ?? i.defaultUnitPrice;
        const l = lim.get(i.id);
        const line = `${i.code} ${i.info?.th?.name} ราคา ${price} เพดาน ${l ?? '-'}`;
        if (l === undefined) none.push(line);
        else if (price > 0 && l < price) partial.push(line);
      }
    }
    console.log(`## PARTIAL ${partial.length}\n${partial.slice(0, 40).join('\n')}`);
    console.log(`## NONE ${none.length}\n${none.slice(0, 40).join('\n')}`);
  }
  if (process.env.EXTRA) {
    for (const path of process.env.EXTRA.split('|')) {
      const r = await get(path);
      console.log(`## EXTRA ${path} ${r.status} ${r.body.slice(0, 3000)}`);
    }
  }
});
