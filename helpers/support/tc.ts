import type { Page } from '@playwright/test';
import { checkStep } from './evidence';
import { sourceTitle } from './run-context';

// ตัวช่วยของเทสแบบ 1 test = 1 TC (แทน R9 ตั้งแต่ 16 พ.ย. 2026)

/**
 * tag + annotation ของ 1 TC — `tc('SBH-1308', '005', 'SBH-2878')`
 * → tag `@SBH-1308` `@TC-SBH-1308-005` · annotation ลิงก์การ์ด TC (และการ์ดแม่)
 * รันทั้งการ์ด: `--grep @SBH-1308` · รัน TC เดียว: `--grep @TC-SBH-1308-005`
 */
export function tc(card: string, no: string, linearTc?: string, extra: { bug?: string } = {}) {
  const annotation = [{ type: 'issue', description: `https://linear.app/cortexcloud/issue/${card}` }];
  if (linearTc) annotation.push({ type: 'TC', description: `https://linear.app/cortexcloud/issue/${linearTc}` });
  if (extra.bug) annotation.push({ type: 'bug', description: `https://linear.app/cortexcloud/issue/${extra.bug}` });
  return { tag: [`@${card}`, `@TC-${card}-${no}`], annotation };
}

/** "<การ์ด> TC-<เลข>" ใช้เป็น `from` ของ step */
export const fromTc = (card: string, no: string) => `${card} TC-${no}`;

/** checkStep ที่ติดป้ายที่มา `[SBH-1308 TC-005] …` (ภาพหลักฐานแนบตาม checkStep เดิม) */
export function tcStep<T>(page: Page, from: string | undefined, title: string, body: () => Promise<T>): Promise<T> {
  return checkStep(page, sourceTitle(title, from), body);
}
