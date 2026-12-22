// เคส Mock Refer 0117/69 (21 ธ.ค. 2026) — ใช้ถ่ายภาพคู่มือ ER บท "รับ Refer เข้า" (ข้อตกลงคู่มือ ER 17 ธ.ค. · ผู้ป่วยชื่อ UAT MANUAL-xx)
// ผู้ป่วยชื่อสมมติ · ฉุกเฉิน ส่งเข้า ER
// type: 1 ทั่วไป · 2 อุบัติเหตุ · 3 ฉุกเฉิน · emergency: 1 วิกฤต … 5 ไม่เร่งด่วน
export default ({ med, vital }) => [
  {
    seq: 117, slug: 'emergency-acute-appendicitis-manual', type: '3', emergency: '2', setting: 'IPD', coverage: 'UCS', time: '19:10',
    title: 'นาย', first: 'UAT', last: 'MANUAL-05', gender: 'M', birth: '1990-05-15',
    past: 'ปฏิเสธโรคประจำตัว · ปฏิเสธแพ้ยา',
    present: 'ปวดท้องรอบสะดือ 1 วัน ย้ายมาปวดท้องน้อยขวา มีไข้ คลื่นไส้',
    tests: 'WBC 16,800 | Neutrophil 86% | Tenderness RLQ, rebound tenderness +',
    dxText: 'Suspected acute appendicitis',
    icd10: 'K35.3', dxName: 'Acute appendicitis with localized peritonitis',
    procedures: [],
    meds: [
      med('18:40', '18:40', 'NSS1000', '0.9% NSS 1000 ml', 'IV 100 ml/hr'),
    ],
    treatment: 'NPO, IV fluid, ส่งต่อพบศัลยแพทย์',
    reason: 'ส่งต่อศัลยแพทย์เพื่อประเมินผ่าตัด',
    more: 'ใบส่งตัวสำหรับทำคู่มือ ER',
    vital: vital('132', '84', '104', '98', '7', '20', '38.2', '4', '5', '6', '68', '172'), attach: ['LAB'],
  },
];
