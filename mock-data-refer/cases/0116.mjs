// เคส Mock Refer 0116/69 (1 ธ.ค. 2026) — ใช้ทดสอบ REG-007 ของชีต Station-OPD BizSim(New) (รับ Refer เข้า แล้วเปิด Visit OPD · decisions R277)
// ผู้ใช้เลือก "ส่งใบ Refer ใหม่ 1 ใบ" · ต้องให้ผู้ใช้ดูข้อมูลก่อนส่ง · ผู้ป่วยชื่อสมมติ · OPD อายุรกรรม ไม่เร่งด่วน
// type: 1 ทั่วไป · 2 อุบัติเหตุ · 3 ฉุกเฉิน · emergency: 1 วิกฤต … 5 ไม่เร่งด่วน
export default ({ home, vital }) => [
  {
    seq: 116, slug: 'general-rheumatoid-arthritis-opd', type: '1', emergency: '5', setting: 'OPD', coverage: 'UCS', time: '09:30',
    title: 'นาง', first: 'มาลัยพร', last: 'สุขสวัสดิ์ชัย', gender: 'F', birth: '1974-08-21',
    past: 'ปฏิเสธโรคประจำตัวอื่น ปฏิเสธแพ้ยา อาชีพค้าขาย',
    present: 'ปวดบวมข้อนิ้วมือและข้อมือทั้ง 2 ข้าง ข้อฝืดตอนเช้านานกว่า 1 ชั่วโมง 6 เดือน ได้ยา 3 เดือนอาการดีขึ้นบางส่วน',
    tests: 'RF 128 IU/mL | Anti-CCP > 200 U/mL | ESR 62 mm/hr | CRP 24 mg/L | X-ray hands: periarticular osteopenia',
    dxText: 'Seropositive rheumatoid arthritis, partial response to methotrexate',
    icd10: 'M05.9', dxName: 'Seropositive rheumatoid arthritis, unspecified',
    procedures: [],
    meds: [
      home('2026-09-01', 'MTX2.5', 'Methotrexate 2.5 mg', '4 เม็ด สัปดาห์ละ 1 ครั้ง วันอาทิตย์'),
      home('2026-09-01', 'FOL5', 'Folic acid 5 mg', '1 เม็ด สัปดาห์ละ 1 ครั้ง วันจันทร์'),
    ],
    treatment: 'Methotrexate 10 mg/week, Folic acid 5 mg/week, แนะนำบริหารข้อ',
    reason: 'ส่งต่อคลินิกอายุรกรรมเพื่อประเมินการตอบสนองและปรับยากลุ่ม DMARDs',
    more: 'ทดสอบเปิด Visit OPD จากใบ Refer',
    vital: vital('124', '78', '82', '99', '4', '18', '36.7', '4', '5', '6', '56', '157'), attach: ['LAB'],
  },
];
