import ExcelJS from 'exceljs';
import path from 'node:path';

// Mock ER 8 ราย ตามไฟล์ ER_Test_Patients_8_cases.xlsx (ผู้ใช้สั่ง 24 พ.ย. 2026 · SBH Prod · "ยึดตามไฟล์" + "เพิ่มประวัติเก่าๆ ไม่ต้องย้อนตามวันที่")
// ข้อความ / V/S / Dx / Note อ่านจากไฟล์ตอนรัน (readCase) · ไฟล์นี้เก็บแค่สิ่งที่ต้องจับคู่กับระบบ: ที่อยู่ที่ค้นได้ · สิทธิ · โซน · รหัส Order
// รหัส Order ค้นด้วย graphql SearchOrderItems บน SBH Prod 24 พ.ย. 2026 (อ่านอย่างเดียว) — รายการที่ไม่มีให้สั่งจดใน `missing`

/** ที่อยู่ไฟล์ (ตั้ง ER8_FILE ได้) */
export const ER8_FILE = process.env.ER8_FILE || path.join(__dirname, '..', 'ER_Test_Patients_8_cases.xlsx');

export interface OrderPlan {
  code: string;
  /** ชื่อในไฟล์ (ไว้รายงาน) */
  item: string;
  kind: 'med' | 'item';
  qty?: string;
  homeMed?: boolean;
}

export interface CasePlan {
  no: number;
  /** HN ในไฟล์ (ระบบออก HN ใหม่เอง) */
  fileHn: string;
  prefix: string;
  address: { houseNo: string; subDistrict: string; /** อำเภอ / เขต (ตำบลชื่อซ้ำ) */ district: string; extra: [RegExp, string][] };
  /** คำค้นยาที่แพ้ตามลำดับ (ค้นตัวแรกไม่เจอใช้ตัวถัดไป) */
  allergy?: string[];
  /** คำค้นโรคประจำตัวในส่วน Underlying Disease ของฟอร์มคัดกรอง */
  ud: string[];
  coverage: { search: string; prefer: RegExp };
  fastTrack?: RegExp;
  /** โซนตามไฟล์: RegExp = กดโซนนั้น · 'suggested' = โซนที่ระบบแนะนำ (Prod ไม่มีโซนเขียว) · 'observation' = เลือก Observation + ยืนยัน workflow */
  zone: RegExp | 'suggested' | 'observation';
  /** ปุ่ม Common chief complaints ที่ใกล้เคียง (ไม่มีให้กด = ปุ่มแรก) */
  chip?: string;
  /** รหัส ICD ลองตามลำดับ — SBH Prod 24 พ.ย. 2026 ตัวเลือกเป็นรหัสไม่มีจุด (A419 - …) */
  dx: string[];
  orders: OrderPlan[];
  /** รายการในไฟล์ที่ไม่มีให้สั่งบน Prod / ไม่ใช่ Order ในระบบ */
  missing: string[];
  consult?: { clinic: string; problem: string };
  dispo: { type: 'admit'; ward: RegExp; /** คำค้นช่องหอ */ search?: string } | { type: 'discharge' };
  /** Dx ของประวัติเดิม 2 Visit (รหัสไม่มีจุด แบบ OPD Note — ลองตามลำดับ) */
  historyDx: [string[], string[]];
}

const LAB = {
  // 25 พ.ย. 2026: BUN / Creatinine ในเลือดสั่งได้ด้วยรหัส C002 / C003 (เดิมค้นคำว่า creatinine เจอแต่ของ Urine)
  BUN: { code: 'C002', item: 'BUN (32201)', kind: 'item' },
  CR: { code: 'C003', item: 'Creatinine CR-E (32202)', kind: 'item' },
  CBC: { code: 'LAB0000399', item: 'CBC', kind: 'item' },
  ELYTE: { code: 'LAB0001070', item: 'Electrolyte', kind: 'item' },
  MG: { code: 'LAB0000060', item: 'Mg', kind: 'item' },
  GLU: { code: 'LAB0000005', item: 'Glucose (serum/plasma)', kind: 'item' },
  PT: { code: 'LAB0000382', item: 'PT/INR', kind: 'item' },
  APTT: { code: 'LAB0000383', item: 'aPTT', kind: 'item' },
  TNT: { code: 'LAB0000080', item: 'hs-Troponin T', kind: 'item' },
  CKMB: { code: 'LAB0000069', item: 'CK-MB', kind: 'item' },
  LIPID: { code: 'LAB0001072', item: 'Lipid profile', kind: 'item' },
  LFT: { code: 'LAB0001071', item: 'LFT', kind: 'item' },
  UA: { code: 'LAB0000427', item: 'UA', kind: 'item' },
} as const satisfies Record<string, OrderPlan>;
const ECG: OrderPlan = { code: 'ACT0005224', item: 'EKG 12-lead', kind: 'item' };
const CXR: OrderPlan = { code: 'IMG0000012', item: 'CXR', kind: 'item' };
const NSS: OrderPlan = { code: 'MED0001181', item: '0.9% NaCl 1,000 ml', kind: 'med', qty: '1' };
const ONDANSETRON: OrderPlan = { code: 'MED0000887', item: 'Ondansetron 8 mg/4 ml inj', kind: 'med', qty: '1' };
const NO_BUN_CR = 'BUN / Creatinine ในเลือด (Prod มีแต่ BUN / Cr ของ Urine · Fluid · PDF)';

export const CASES: CasePlan[] = [
  {
    no: 1,
    fileHn: '69-000101',
    prefix: 'นาย',
    address: { houseNo: '99/1', subDistrict: 'ทุ่งพญาไท', district: 'ราชเทวี', extra: [[/road|street/i, 'ถนนราชวิถี']] },
    ud: ['Hypertension', 'Hyperlipidemia'],
    coverage: { search: 'ข้าราชการ', prefer: /ข้าราชการ|เบิกจ่ายตรง/ },
    fastTrack: /STEMI/i,
    zone: /Resuscitation/,
    chip: 'เจ็บหน้าอก',
    dx: ['I211', 'I21'],
    orders: [
      ECG,
      { code: 'ACT0005654', item: 'Cardiac monitor (EKG Monitor)', kind: 'item' },
      LAB.CBC, LAB.ELYTE, LAB.MG, LAB.GLU, LAB.PT, LAB.APTT, LAB.TNT, LAB.CKMB, LAB.LIPID,
      CXR,
      { code: 'MED0001649', item: 'Ticagrelor 90 mg tab', kind: 'med', qty: '2' },
      { code: 'MED0000479', item: 'Heparin (UFH) 5,000 U/ml inj', kind: 'med', qty: '1' },
      NSS,
      { code: 'MED0000523', item: 'Atorvastatin 40 mg tab', kind: 'med', qty: '2' },
      { code: 'MED0000878', item: 'Atropine 0.6 mg/ml inj', kind: 'med', qty: '2' },
    ],
    missing: [NO_BUN_CR, 'O2 nasal cannula (Nursing)', 'Activate STEMI Fast track — Primary PCI (Cath lab)', 'Note ห้ามให้ Nitroglycerin / Morphine'],
    consult: { clinic: 'อายุรกรรม', problem: 'Consult Cardiology (Interventional): Acute inferior wall STEMI with RV involvement, Killip I — พิจารณา Primary PCI' },
    dispo: { type: 'admit', ward: /CCU/i, search: 'CCU' },
    historyDx: [['I10'], ['I10']],
  },
  {
    no: 2,
    fileHn: '69-000102',
    prefix: 'นาง',
    address: { houseNo: '12', subDistrict: 'บางกระสอ', district: 'เมืองนนทบุรี', extra: [[/moo|villageNo/i, '3']] },
    ud: ['Type 2 diabetes mellitus', 'Chronic kidney disease', 'Hypertension'],
    coverage: { search: 'H03', prefer: /^H03 - สิทธิ UC$/ },
    fastTrack: /Sepsis/i,
    zone: /Resuscitation/,
    chip: 'ไข้สูง',
    dx: ['A419', 'A41'],
    orders: [
      { code: 'LAB0000899', item: 'Hemoculture ขวดที่ 1', kind: 'item' },
      { code: 'LAB0000900', item: 'Hemoculture ขวดที่ 2', kind: 'item' },
      LAB.CBC, LAB.ELYTE, LAB.GLU, LAB.LFT, LAB.PT,
      { code: 'LAB0000006', item: 'Lactate', kind: 'item' },
      { code: 'LAB0000464', item: 'Procalcitonin', kind: 'item' },
      { code: 'LAB0000007', item: 'ABG', kind: 'item' },
      LAB.UA,
      { code: 'LAB0000881', item: 'Sputum Gram stain', kind: 'item' },
      { code: 'LAB0000889', item: 'Sputum C/S (Culture routine)', kind: 'item' },
      { code: 'LAB0000403', item: 'Influenza A and B', kind: 'item' },
      CXR,
      ECG,
      { code: 'ACT0001123', item: 'Retained Foley catheter', kind: 'item' },
      { code: 'MED0001181', item: '0.9% NaCl 1,000 ml (30 ml/kg)', kind: 'med', qty: '2' },
      { code: 'MED0000121', item: 'Ceftriaxone 1 g inj', kind: 'med', qty: '2' },
      { code: 'MED0001417', item: 'Azithromycin 500 mg inj', kind: 'med', qty: '1' },
      { code: 'MED0001743', item: 'Paracetamol 1 g/100 ml inj', kind: 'med', qty: '1' },
      { code: 'MED0000536', item: 'Norepinephrine 4 mg', kind: 'med', qty: '1' },
      { code: 'MED0001192', item: 'D5W 250 ml (ผสม Norepinephrine)', kind: 'med', qty: '1' },
    ],
    missing: [NO_BUN_CR, 'Urine pneumococcal Ag', 'COVID Ag', 'POCUS', 'O2 High flow nasal cannula', 'Central venous catheter insertion', 'Note Hold Metformin / Losartan / Linagliptin'],
    consult: { clinic: 'อายุรกรรม', problem: 'Consult MICU / Pulmonary-Critical care: Septic shock from CAP (RLL) with AKI — ขอรับไว้ดูแลใน MICU' },
    dispo: { type: 'admit', ward: /MICU|อายุรกรรม.*ICU|ICU.*อายุรกรรม|อายุรกรรม\s*หญิง/i },
    historyDx: [['E1122', 'E112', 'E11'], ['N300', 'N30']],
  },
  {
    no: 3,
    fileHn: '69-000103',
    prefix: 'นางสาว',
    address: { houseNo: '45/8', subDistrict: 'สะพานสอง', district: 'วังทองหลาง', extra: [[/soi|alley|lane/i, 'ซอยลาดพร้าว 71']] },
    ud: ['Type 1 diabetes mellitus'],
    coverage: { search: 'H03', prefer: /^H03 - สิทธิ UC$/ },
    zone: /Urgency/,
    chip: 'ปวดท้อง',
    dx: ['E101', 'E10'],
    orders: [
      LAB.GLU, LAB.ELYTE, LAB.MG,
      { code: 'LAB0000061', item: 'PO4', kind: 'item' },
      { code: 'LAB0000426', item: 'Ketone (แทน Serum β-hydroxybutyrate)', kind: 'item' },
      { code: 'LAB0000079', item: 'Lipase', kind: 'item' },
      LAB.CBC, LAB.UA,
      { code: 'LAB0000442', item: 'Urine hCG', kind: 'item' },
      ECG, CXR,
      { code: 'ACT0005660', item: 'DTX q 1 hr', kind: 'item' },
      { code: 'MED0001181', item: '0.9% NaCl 1,000 ml (1 L แรก + 250 ml/hr)', kind: 'med', qty: '4' },
      ONDANSETRON,
      { code: 'MED0000736', item: 'Regular insulin (RI) 100 U', kind: 'med', qty: '1' },
      { code: 'MED0001174', item: 'KCl 20 mEq inj (ผสม NSS / 5% D/N/2)', kind: 'med', qty: '4' },
      { code: 'MED0001173', item: '5% D/N/2 1,000 ml', kind: 'med', qty: '2' },
    ],
    missing: [NO_BUN_CR, 'VBG', 'Serum β-hydroxybutyrate (ใช้ Ketone แทน)'],
    consult: { clinic: 'อายุรกรรม', problem: 'Diabetes educator / Endocrinology: DKA (moderate) จากขาดยาอินซูลิน — ทบทวน sick-day rules และการปรับยา' },
    dispo: { type: 'admit', ward: /อายุรกรรม\s*หญิง|Semi.?ICU/i },
    historyDx: [['E109', 'E10'], ['E160', 'E16']],
  },
  {
    no: 4,
    fileHn: '69-000104',
    prefix: 'นาย',
    address: { houseNo: '7/22', subDistrict: 'สามเสนใน', district: 'พญาไท', extra: [[/road|street/i, 'ถนนพหลโยธิน']] },
    ud: [],
    coverage: { search: 'ประกันสังคม', prefer: /ประกันสังคม/ },
    zone: /Urgency/,
    chip: 'ปวดท้อง',
    dx: ['K358', 'K35'],
    orders: [
      LAB.CBC,
      { code: 'LAB0000450', item: 'CRP', kind: 'item' },
      LAB.ELYTE, LAB.PT, LAB.APTT, LAB.UA,
      { code: 'LAB0000922', item: 'Blood group', kind: 'item' },
      { code: 'LAB0000915', item: 'Antibody screen', kind: 'item' },
      { code: 'IMG0000499', item: 'Ultrasound lower abdomen (RLQ — appendix)', kind: 'item' },
      { code: 'MED0001176', item: 'Acetar 1,000 ml', kind: 'med', qty: '2' },
      { code: 'MED0000626', item: 'Morphine 10 mg/ml inj', kind: 'med', qty: '1' },
      ONDANSETRON,
      { code: 'MED0000122', item: 'Cefoxitin 1 g inj', kind: 'med', qty: '2' },
    ],
    missing: [NO_BUN_CR, 'NPO (Nursing)', 'Laparoscopic appendectomy (OR — นอก ER)'],
    consult: { clinic: 'ศัลยกรรม', problem: 'Consult General surgery: Acute appendicitis (Alvarado score 10) — ประเมินผ่าตัด Laparoscopic appendectomy' },
    dispo: { type: 'admit', ward: /ศัลยกรรม\s*ชาย|ศัลยกรรม/, search: 'ศัลยกรรม' },
    historyDx: [['J069', 'J06'], ['A090', 'A09']],
  },
  {
    no: 5,
    fileHn: '69-000105',
    prefix: 'นาย',
    address: { houseNo: '88/3', subDistrict: 'มักกะสัน', district: 'ราชเทวี', extra: [[/road|street/i, 'ถนนเพชรบุรี']] },
    ud: [],
    coverage: { search: 'ประกันสังคม', prefer: /ประกันสังคม/ },
    zone: 'suggested',
    chip: 'บาดแผล',
    // ICD บน SBH Prod ไม่มี S614 (กลุ่ม S61 มี S610 / S611 / S617 / S618 / S619 — 24 พ.ย. 2026) → S618 Open wound of other parts of wrist and hand
    dx: ['S614', 'S618'],
    orders: [
      { code: 'IMG0000113', item: 'X-ray left hand AP/Oblique', kind: 'item' },
      { code: 'ACT0004953', item: 'Wound irrigation + Simple suture (Nylon 4-0) — 4 stitches', kind: 'item' },
      { code: 'MED0001009', item: 'Lidocaine 1% (without adrenaline) inj', kind: 'med', qty: '1' },
      { code: 'MED0000966', item: 'Td vaccine 0.5 ml', kind: 'med', qty: '1' },
      { code: 'MED0000619', item: 'Paracetamol 500 mg tab', kind: 'med', qty: '10', homeMed: true },
      { code: 'MED0000466', item: 'Povidone-iodine (ชุดทำแผลกลับบ้าน)', kind: 'med', qty: '1', homeMed: true },
    ],
    missing: ['ชุดทำแผล + Gauze (เวชภัณฑ์กลับบ้าน)'],
    dispo: { type: 'discharge' },
    historyDx: [['Z000', 'Z00'], ['M545', 'M54']],
  },
  {
    no: 6,
    fileHn: '69-000106',
    prefix: 'นาง',
    address: { houseNo: '150', subDistrict: 'สามเสนใน', district: 'พญาไท', extra: [[/soi|alley|lane/i, 'ซอยอารีย์ 2']] },
    allergy: ['sulfamethoxazole', 'co-trimoxazole', 'cotrimoxazole', 'sulfa'],
    ud: ['Allergic rhinitis'],
    coverage: { search: 'ประกันสังคม', prefer: /ประกันสังคม/ },
    zone: 'suggested',
    chip: 'ท้องเสีย',
    dx: ['A090', 'A09'],
    orders: [
      LAB.CBC, LAB.ELYTE,
      { code: 'LAB0000413', item: 'Stool exam', kind: 'item' },
      { code: 'LAB0001056', item: 'Stool occult blood', kind: 'item' },
      NSS,
      ONDANSETRON,
      { code: 'MED0000856', item: 'ORS sachet', kind: 'med', qty: '10', homeMed: true },
      { code: 'MED0000882', item: 'Domperidone 10 mg tab', kind: 'med', qty: '9', homeMed: true },
      { code: 'MED0002474', item: 'Potassium chloride elixir', kind: 'med', qty: '1', homeMed: true },
      { code: 'MED0001297', item: 'Zinc sulfate tab', kind: 'med', qty: '10', homeMed: true },
    ],
    missing: [NO_BUN_CR, 'Note Allergy: Sulfonamide (บันทึกเป็นประวัติแพ้ยาแทน)'],
    dispo: { type: 'discharge' },
    historyDx: [['J304', 'J30'], ['N300', 'N30']],
  },
  {
    no: 7,
    fileHn: '69-000107',
    prefix: 'นางสาว',
    address: { houseNo: '23/5', subDistrict: 'บางกระสอ', district: 'เมืองนนทบุรี', extra: [[/road|street/i, 'ถนนงามวงศ์วาน']] },
    allergy: ['ibuprofen'],
    ud: ['Asthma', 'Allergic rhinitis'],
    coverage: { search: 'H03', prefer: /^H03 - สิทธิ UC$/ },
    zone: 'observation',
    chip: 'หอบเหนื่อย',
    dx: ['J459', 'J45'],
    orders: [
      CXR,
      { code: 'ACT0005687', item: 'PEFR (Peak Flow)', kind: 'item' },
      { code: 'MED0001128', item: 'Salbutamol 2.5 mg/2.5 ml nebule', kind: 'med', qty: '1' },
      { code: 'MED0001144', item: 'Ipratropium + Fenoterol nebule (Berodual alternative)', kind: 'med', qty: '1' },
      { code: 'MED0000761', item: 'Prednisolone 5 mg tab (40 mg STAT)', kind: 'med', qty: '8' },
      { code: 'MED0000761', item: 'Prednisolone 5 mg tab (กลับบ้าน 5 วัน)', kind: 'med', qty: '40', homeMed: true },
      { code: 'MED0001147', item: 'Budesonide/Formoterol 160/4.5 Turbuhaler', kind: 'med', qty: '1', homeMed: true },
    ],
    missing: ['O2 nasal cannula (Nursing)', 'Note Allergy: NSAIDs (บันทึกเป็นประวัติแพ้ยาแทน)'],
    dispo: { type: 'discharge' },
    historyDx: [['J459', 'J45'], ['J459', 'J45']],
  },
  {
    no: 8,
    fileHn: '69-000108',
    prefix: 'นาย',
    address: { houseNo: '5/9', subDistrict: 'ท่าทราย', district: 'เมืองนนทบุรี', extra: [[/moo|villageNo/i, '2']] },
    allergy: ['amoxicillin', 'penicillin'],
    ud: ['Type 2 diabetes mellitus', 'Hypertension', 'Chronic kidney disease'],
    coverage: { search: 'ข้าราชการ', prefer: /ข้าราชการ|เบิกจ่ายตรง/ },
    zone: 'observation',
    chip: 'ซึม',
    dx: ['E160', 'E16'],
    orders: [
      { code: 'MED0001227', item: '50% Glucose 50 ml inj (STAT + PRN)', kind: 'med', qty: '3' },
      LAB.GLU, LAB.ELYTE, LAB.CBC,
      { code: 'LAB0000076', item: 'HbA1c', kind: 'item' },
      LAB.LFT,
      ECG,
      { code: 'ACT0005660', item: 'DTX q 15 นาที x 4 แล้ว q 1 hr', kind: 'item' },
      { code: 'MED0001237', item: '10% Dextrose in water (Prod มีขนาด 500 ml)', kind: 'med', qty: '4' },
      { code: 'MED0000772', item: 'Octreotide 100 mcg/ml inj', kind: 'med', qty: '1' },
    ],
    missing: [NO_BUN_CR, 'Diabetic diet 1,500 kcal (Diet)', 'Note Hold Glipizide'],
    consult: { clinic: 'อายุรกรรม', problem: 'Clinical pharmacist — ปรับยาเบาหวาน (หยุด SU, พิจารณา DPP-4 inhibitor ปรับตามไต)' },
    dispo: { type: 'admit', ward: /อายุรกรรม\s*ชาย|อายุรกรรม/, search: 'อายุรกรรม' },
    historyDx: [['E1122', 'E112', 'E11'], ['E1122', 'E112', 'E11']],
  },
];

// BUN / Creatinine ในเลือดสั่งได้แล้ว (C002 / C003 · 25 พ.ย. 2026) → เอาออกจากรายการ "ไม่ได้สั่ง" แล้วสั่งจริง
for (const c of CASES) {
  if (!c.missing.includes(NO_BUN_CR)) continue;
  c.missing = c.missing.filter((m) => m !== NO_BUN_CR);
  c.orders.push(LAB.BUN as OrderPlan, LAB.CR as OrderPlan);
}

// ---------- อ่านไฟล์ ----------

export type Row = Record<string, string>;

export interface CaseData {
  patient: Row;
  triage: Row[];
  clinical: Row;
  history: Row[];
  progress: Row[];
  nurse: Row[];
  orders: Row[];
}

const cellText = (v: ExcelJS.CellValue): string => {
  if (v == null) return '';
  if (typeof v === 'object' && 'richText' in v) return v.richText.map((t) => t.text).join('');
  if (typeof v === 'object' && 'result' in v) return String(v.result ?? '');
  if (v instanceof Date) return v.toISOString();
  return String(v);
};

/** อ่านทุกชีต → แถว { หัวคอลัมน์: ค่า } (ชีต 00 หัวอยู่แถว 4 · ชีตอื่นแถว 1) */
export async function readWorkbook(file = ER8_FILE): Promise<Record<string, Row[]>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const out: Record<string, Row[]> = {};
  wb.eachSheet((ws) => {
    const headerRow = ws.name.startsWith('00') ? 4 : 1;
    const header = (ws.getRow(headerRow).values as ExcelJS.CellValue[]).slice(1).map(cellText);
    const rows: Row[] = [];
    ws.eachRow((r, i) => {
      if (i <= headerRow) return;
      const values = (r.values as ExcelJS.CellValue[]).slice(1).map(cellText);
      if (!values[0] && !values[1]) return;
      const row: Row = {};
      header.forEach((h, j) => h && (row[h] = (values[j] ?? '').trim()));
      rows.push(row);
    });
    out[ws.name] = rows;
  });
  return out;
}

export async function readCase(fileHn: string): Promise<CaseData> {
  const wb = await readWorkbook();
  const sheet = (prefix: string) => wb[Object.keys(wb).find((n) => n.startsWith(prefix)) ?? ''] ?? [];
  const of = (prefix: string) => sheet(prefix).filter((r) => r['HN'] === fileHn);
  const patient = of('01')[0];
  const clinical = of('03')[0];
  if (!patient || !clinical) throw new Error(`ไม่พบ HN ${fileHn} ในไฟล์ ${ER8_FILE}`);
  return { patient, triage: of('02'), clinical, history: of('06'), progress: of('07'), nurse: of('08'), orders: of('09') };
}

// ---------- แปลงค่าในไฟล์ ----------

/** "92/58" → [92, 58] */
export function bp(text: string): [string, string] | undefined {
  const m = text.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  return m ? [m[1], m[2]] : undefined;
}

/** ตัวเลขตัวแรกในข้อความ ("94% (RA)" → "94") · ไม่มี = undefined */
export function num(text: string | undefined): string | undefined {
  return text?.match(/\d+(\.\d+)?/)?.[0];
}

/** "E4V5M6 = 15" → [4, 5, 6] */
export function gcs(text: string): [number, number, number] | undefined {
  const m = text.match(/E(\d)\s*V(\d|T)\s*M(\d)/i);
  return m ? [Number(m[1]), m[2] === 'T' ? 1 : Number(m[2]), Number(m[3])] : undefined;
}

/** ข้อความ SOAP "S: …\nO: …\nA: …\nP: …" → [S, O, A, P] */
export function soap(text: string): [string, string, string, string] {
  const part = (k: string) => text.match(new RegExp(`(?:^|\\n)\\s*${k}\\s*:\\s*([\\s\\S]*?)(?=\\n\\s*[SOAP]\\s*:|$)`))?.[1]?.trim() ?? '-';
  return [part('S'), part('O'), part('A'), part('P')];
}

/** ข้อความ Focus charting "D: …\nA: …\nR: …" → { D, A, R } */
export function dar(text: string): { D: string; A: string; R: string } {
  const part = (k: string) => text.match(new RegExp(`(?:^|\\n)\\s*${k}\\s*:\\s*([\\s\\S]*?)(?=\\n\\s*[DAR]\\s*:|$)`))?.[1]?.trim() ?? '-';
  return { D: part('D'), A: part('A'), R: part('R') };
}

/** "08-9999-0101" → "0899990101" */
export function phone(text: string): string {
  return text.replace(/\D/g, '');
}
