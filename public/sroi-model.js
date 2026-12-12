import { validateFieldwork, investmentValue, costSummary, fieldworkRows, fieldworkWarnings } from './sroi-fieldwork.js';
// Pure assessment rules shared by the local API and the cloud editor.
// Unknown inputs are never coerced to zero; evidence is separate from arithmetic.
export const sroiHasText = value => typeof value === 'string' && value.trim().length > 0;
const number = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const percent = value => number(value) && value <= 100;
export function sroiEvidence(record) {
  if (sroiHasText(record.evidenceReference)) return true;
  try { const url = new URL(record.evidenceUrl); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password; } catch { return false; }
}
export function calculateOutcome(record, discountRate = 0) {
  const mode = record.assessmentMode || 'monetized';
  const included = mode === 'monetized';
  const duration = record.durationYears === undefined ? 1 : record.durationYears;
  const missing = [];
  if (!sroiHasText(record.stakeholder)) missing.push('ผู้มีส่วนได้ส่วนเสีย');
  if (included) {
    if (!number(record.quantity)) missing.push('จำนวนผลลัพธ์');
    if (!number(record.proxyValue)) missing.push('มูลค่าต่อหน่วย');
    if (!sroiHasText(record.proxySource)) missing.push('ที่มามูลค่าแทน');
    if (!percent(record.deadweight)) missing.push('ส่วนที่จะเกิดขึ้นเอง');
    if (!percent(record.attribution)) missing.push('ส่วนจากผู้อื่น');
    if (!percent(record.displacement)) missing.push('ผลที่ไปแทนที่');
    if (!Number.isInteger(duration) || duration < 1 || duration > 100) missing.push('ระยะเวลา 1–100 ปี');
    if (duration > 1 && !percent(record.dropoff)) missing.push('การลดลงต่อปี');
    if (!['positive', 'negative'].includes(record.direction || 'positive')) missing.push('ทิศทางผลกระทบ');
  } else if (!['qualitative', 'excluded'].includes(mode)) missing.push('รูปแบบผลลัพธ์');
  const gross = included && number(record.quantity) && number(record.proxyValue) ? record.quantity * record.proxyValue : null;
  if (gross !== null && !Number.isFinite(gross)) missing.push('ตัวเลขเกินขนาดที่คำนวณได้');
  const complete = included && !missing.length;
  const net = complete ? gross * (record.direction === 'negative' ? -1 : 1) * (1 - record.deadweight / 100) * (1 - record.attribution / 100) * (1 - record.displacement / 100) : null;
  const years = complete ? Array.from({ length: duration }, (_, index) => {
    const value = net * (1 - (duration > 1 ? record.dropoff : 0) / 100) ** index;
    return { year: index + 1, net: value, presentValue: percent(discountRate) ? value / (1 + discountRate / 100) ** (index + 1) : null };
  }) : [];
  let presentValue = complete && percent(discountRate) ? years.reduce((sum, year) => sum + year.presentValue, 0) : null;
  if (presentValue !== null && !Number.isFinite(presentValue)) { presentValue = null; missing.push('มูลค่าหลายปีเกินขนาดที่คำนวณได้'); }
  const reviewMissing = [...missing];
  if (included) {
    if (!sroiHasText(record.unit)) reviewMissing.push('หน่วยผลลัพธ์');
    if (!sroiHasText(record.indicator)) reviewMissing.push('เกณฑ์ว่าเกิดการเปลี่ยนแปลง');
    if (!sroiHasText(record.notes)) reviewMissing.push('เหตุผลของสัดส่วนและระยะเวลา');
    if (!sroiEvidence(record)) reviewMissing.push('หลักฐานแบบลิงก์หรือเลขอ้างอิง');
  } else {
    if (!sroiHasText(record.scopeReason)) reviewMissing.push('เหตุผลที่ยังไม่ตีราคา / อยู่นอกขอบเขต');
    if (mode === 'qualitative' && !sroiEvidence(record)) reviewMissing.push('หลักฐานแบบลิงก์หรือเลขอ้างอิง');
  }
  return { included, mode, duration, complete: complete && !missing.length, missing, gross: Number.isFinite(gross) ? gross : null, net: missing.length ? null : net, years, presentValue, reviewMissing, reviewReady: !reviewMissing.length };
}

export function calculateSROI(outcomes = [], settings = {}) {
  const investment = investmentValue(settings);
  const discountValid = percent(settings.discountRate);
  const rows = outcomes.map(record => ({ record, ...calculateOutcome(record, discountValid ? settings.discountRate : null) }));
  const included = rows.filter(row => row.included);
  const completeRows = included.filter(row => row.complete);
  const allComplete = included.length > 0 && completeRows.length === included.length;
  const net = completeRows.length && discountValid ? completeRows.reduce((sum, row) => sum + row.presentValue, 0) : null;
  const investmentValid = number(investment) && investment > 0;
  const settingsMissing = [];
  if (!investmentValid) settingsMissing.push('ต้นทุนรวมมากกว่า 0');
  if (!discountValid) settingsMissing.push('อัตราคิดลด (ใส่ 0 ได้เมื่อมีเหตุผล)');
  if (!sroiHasText(settings.investmentSource)) settingsMissing.push('ที่มาต้นทุน');
  if (!sroiHasText(settings.boundary) || !sroiHasText(settings.period)) settingsMissing.push('ขอบเขตและช่วงเวลา');
  if (!sroiHasText(settings.discountRationale)) settingsMissing.push('เหตุผลอัตราคิดลด');
  if (settings.investmentConfirmed !== true) settingsMissing.push('ยืนยันต้นทุนครบในขอบเขต');
  if (settings.scopeReviewed !== true) settingsMissing.push('ตรวจการนับซ้ำและผลที่ไม่ตีราคา');
  if (settings.investmentMode === 'itemized' && !costSummary(settings).reviewed) settingsMissing.push('ตรวจรายการต้นทุนและที่มาราคาให้ครบ');
  const warnings = fieldworkWarnings(fieldworkRows(settings));
  if(settings.investmentMode==='itemized' && fieldworkWarnings(costSummary(settings).rows).length) settingsMissing.push('ตรวจรหัสต้นทุนซ้ำ');
  const codes = new Set();
  for (const row of rows) {
    const code = String(row.record.referenceCode || '').trim().toUpperCase();
    if (code && codes.has(code)) warnings.push(`รหัส ${code} ซ้ำ: ตรวจว่าไม่ใช่ผลลัพธ์เดียวกัน`);
    codes.add(code);
    if (row.duration > 10 && row.included) warnings.push(`${row.record.title}: ผลเกิน 10 ปี ควรมีหลักฐานระยะยาวรองรับ`);
    if (row.included && (row.record.quantity === 0 || row.record.proxyValue === 0)) warnings.push(`${row.record.title}: ระบุศูนย์แล้ว หากยังไม่ทราบให้เว้นว่าง`);
  }
  const ratio = allComplete && investmentValid && net !== null && Number.isFinite(net) ? net / investment : null;
  const reviewCount = rows.filter(row => row.record.status === 'verified' && row.reviewReady).length;
  return {
    rows, investment, net: Number.isFinite(net) ? net : null, ratio: Number.isFinite(ratio) ? ratio : null,
    allComplete, discountValid, completeCount: completeRows.length, includedCount: included.length,
    incompleteCount: included.length - completeRows.length,
    qualitativeCount: rows.filter(row => row.mode === 'qualitative').length,
    excludedCount: rows.filter(row => row.mode === 'excluded').length,
    verifiedCount: rows.filter(row => row.record.status === 'verified').length,
    reviewCount, settingsMissing, warnings,
    reportReady: ratio !== null && Number.isFinite(ratio) && !settingsMissing.length && reviewCount === rows.length,
  };
}

export function validateSroiRecord(kind, record) {
  if (!['outcomes', 'assessmentSettings'].includes(kind)) return;
  if (kind === 'assessmentSettings') validateFieldwork(record);
  if (kind === 'outcomes' && !sroiHasText(record.title)) throw new Error('กรุณาระบุชื่อผลลัพธ์');
  const numericFields = kind === 'outcomes' ? ['quantity', 'proxyValue', 'deadweight', 'attribution', 'displacement', 'dropoff', 'durationYears'] : ['investment', 'discountRate'];
  for (const key of numericFields) {
    const value = record[key];
    if (value === undefined || value === null) continue;
    if (!number(value) || (['deadweight', 'attribution', 'displacement', 'dropoff', 'discountRate'].includes(key) && value > 100)) throw new Error(`${key}: ต้องเป็นตัวเลขไม่ติดลบ${key === 'investment' || key === 'quantity' || key === 'proxyValue' ? '' : ' และไม่เกิน 100'}`);
    if (key === 'durationYears' && (!Number.isInteger(value) || value < 1 || value > 100)) throw new Error('ระยะเวลาต้องเป็นจำนวนเต็ม 1–100 ปี');
  }
  if (kind === 'outcomes') {
    if (!['monetized', 'qualitative', 'excluded'].includes(record.assessmentMode || 'monetized')) throw new Error('รูปแบบผลลัพธ์ไม่ถูกต้อง');
    if (!['positive', 'negative'].includes(record.direction || 'positive')) throw new Error('ทิศทางผลกระทบไม่ถูกต้อง');
    if (!['draft', 'verified'].includes(record.status || 'draft')) throw new Error('สถานะผลลัพธ์ไม่ถูกต้อง');
    if (sroiHasText(record.evidenceUrl)) {
      let url; try { url = new URL(record.evidenceUrl); } catch { throw new Error('ลิงก์หลักฐานไม่ถูกต้อง ใช้ช่องเลขอ้างอิงเมื่อไม่มีลิงก์'); }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('ลิงก์หลักฐานต้องเป็น http หรือ https ที่ไม่มีรหัสผ่าน');
    }
    const review = calculateOutcome(record);
    if (record.status === 'verified' && !review.reviewReady) throw new Error(`ก่อนตรวจข้อมูลให้ครบ: ${review.reviewMissing.join(' · ')} หรือเลือกฉบับร่างเพื่อบันทึกไว้ก่อน`);
  }
}
