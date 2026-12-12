// Shared field definitions: the form, storage validation and CSV use the same columns.
const f = (key, label, type = 'text', options) => ({ key, label, type, options });
export const costTypes = [['cash','เงินสด / วัสดุที่ซื้อ'],['paidLabor','ค่าแรงที่จ่ายจริง'],['inKind','วัสดุหรือบริการบริจาค'],['volunteer','แรงอาสา (ชั่วโมง × อัตรา)']];
export const fieldworkGroups = {
  activities: { label:'กิจกรรมและการเข้าร่วม', short:'กิจกรรม', hint:'หนึ่งแถวต่อกิจกรรมต่อวัน เก็บจำนวนครั้งเข้าร่วม และรหัสคนเพื่อแยกคนไม่ซ้ำ ไม่ใส่ชื่อจริงของเด็ก', fields:[f('code','รหัสกิจกรรม'),f('date','วันที่','date'),f('title','กิจกรรม'),f('group','กลุ่มผู้เข้าร่วม'),f('quantity','จำนวนเข้าร่วมจริง','number'),f('participantCodes','รหัสผู้เข้าร่วม (คั่นด้วยจุลภาค)','textarea'),f('evidence','หลักฐาน / ผู้เก็บ')] },
  measurements: { label:'แบบวัดก่อน–หลัง', short:'แบบวัด', hint:'หนึ่งแถวต่อคน ต่อเกณฑ์ ต่อรอบวัด ใช้รหัสคน กิจกรรม และคำถามเดิมเพื่อจับคู่ ไม่สร้างคะแนนก่อนย้อนหลัง', fields:[f('participantCode','รหัสผู้เข้าร่วม'),f('code','รหัสกิจกรรม'),f('date','วันที่วัด','date'),f('phase','ช่วงวัด','select',[['before','ก่อน'],['after','หลัง']]),f('title','คำถาม / ตัวชี้วัด'),f('score','คะแนนที่วัดได้','number'),f('unit','สเกล / หน่วย'),f('evidence','หลักฐาน / ผู้เก็บ')] },
  deliverables: { label:'งานก่อสร้างและส่งมอบ', short:'งานส่งมอบ', hint:'แยกสิ่งที่ทำเสร็จออกจากประโยชน์ที่เกิดขึ้นจริง ใช้รหัสจุดเดิมเมื่อมาติดตามภายหลัง', fields:[f('code','รหัสจุด / AREA'),f('title','งานที่ส่งมอบ'),f('before','สภาพก่อน','textarea'),f('after','สภาพหลัง','textarea'),f('date','วันที่ใช้งานได้','date'),f('acceptedBy','ผู้รับรอง / สถานะตรวจรับ'),f('evidence','ภาพก่อน–หลัง / เอกสาร')] },
  costs: { label:'ต้นทุนและแรงงาน', short:'ต้นทุน / แรงงาน', hint:'หนึ่งแถวต่อรายการ ใช้ยอดสุทธิหลังคืนเงิน ค่าแรงที่จ่ายแล้วไม่คิดชั่วโมงอาสาซ้ำ ไม่รวมงบตั้งไว้กับบิลจ่ายจริงอีกครั้ง', fields:[f('code','รหัสบิล / บันทึกแรงงาน'),f('date','วันที่','date'),f('title','รายการ / ลักษณะงาน'),f('costType','ประเภทต้นทุน','select',costTypes),f('amount','เงินจ่ายจริง / มูลค่าบริจาค (บาท)','number'),f('hours','ชั่วโมงอาสารวมทุกคน','number'),f('rate','อัตราต่อชั่วโมง (บาท)','number'),f('source','แหล่งเงิน / ที่มาอัตราหรือราคา'),f('evidence','บิล / บันทึกชั่วโมง / ผู้ยืนยัน')] },
  followups: { label:'ติดตามผลหลังค่าย', short:'ติดตามผล', hint:'ใช้รหัสคนหรือจุดส่งมอบเดิม ตามไม่เจอก็บันทึกได้ ไม่ตีความว่าตามไม่เจอเท่ากับไม่มีผล', fields:[f('date','วันที่ติดตาม','date'),f('code','รหัสคน / จุด / กิจกรรม'),f('title','ผลลัพธ์ที่ติดตาม'),f('continuing','ผลยังเกิดอยู่หรือไม่','select',[['','ยังไม่ทราบ'],['yes','ยังเกิดอยู่'],['no','ไม่เกิดแล้ว'],['unreachable','ติดตามไม่ได้']]),f('quantity','จำนวน / ระดับที่พบ','number'),f('unit','หน่วย'),f('evidence','คำยืนยัน / หลักฐาน')] },
};
export function fieldworkRows(settings = {}) {
  if (!settings.fieldworkJson) return [];
  let rows;
  try { rows = JSON.parse(settings.fieldworkJson); } catch { throw new Error('ข้อมูลภาคสนามอ่านไม่ได้ กรุณาแจ้งผู้ดูแล ไม่บันทึกทับข้อมูลเดิม'); }
  if (!Array.isArray(rows)) throw new Error('รูปแบบข้อมูลภาคสนามไม่ถูกต้อง');
  return rows;
}
export function costValue(row) {
  const known = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const value = row.costType === 'volunteer' ? (known(row.hours) && known(row.rate) ? row.hours * row.rate : null) : known(row.amount) ? row.amount : null;
  return value !== null && Number.isFinite(value) ? Math.round((value + Number.EPSILON) * 100) / 100 : null;
}
export function costSummary(settings = {}) {
  const rows = fieldworkRows(settings).filter(row => row.groupKey === 'costs');
  const complete = rows.filter(row => costValue(row) !== null);
  return { rows, count:rows.length, missing:rows.length-complete.length, total:complete.reduce((sum,row)=>sum+costValue(row),0),
    reviewed:rows.length > 0 && rows.every(row=>row.status==='verified' && costValue(row)!==null && row.evidence?.trim() && row.source?.trim()) };
}
export function investmentValue(settings = {}) {
  if (settings.investmentMode !== 'itemized') return settings.investment;
  const costs = costSummary(settings);
  return costs.count && !costs.missing ? costs.total : null;
}
export function validateFieldwork(settings) {
  if (settings.investmentMode && !['manual','itemized'].includes(settings.investmentMode)) throw new Error('เลือกวิธีระบุต้นทุนไม่ถูกต้อง');
  if (settings.fieldworkJson != null && (typeof settings.fieldworkJson !== 'string' || settings.fieldworkJson.length > 150000)) throw new Error('ข้อมูลภาคสนามเกินขนาดที่รองรับ (150,000 ตัวอักษร)');
  const rows = fieldworkRows(settings), ids = new Set();
  if (rows.length > 1000) throw new Error('รองรับข้อมูลภาคสนามไม่เกิน 1,000 แถวต่อโครงการ');
  for (const row of rows) {
    const definition = fieldworkGroups[row?.groupKey];
    if (!definition || !row.id || typeof row.id !== 'string' || ids.has(row.id)) throw new Error('รหัสแถวภาคสนามไม่ถูกต้องหรือซ้ำ');
    ids.add(row.id);
    if (!row.title?.trim() || typeof row.title !== 'string') throw new Error('ระบุชื่อรายการก่อนบันทึก');
    if (!['draft','verified'].includes(row.status)) throw new Error('สถานะภาคสนามไม่ถูกต้อง');
    const fields = [...definition.fields, f('department','ฝ่าย'),f('notes','หมายเหตุ','textarea'), f('outcomeCode','รหัสผลลัพธ์')];
    const allowed = new Set(['id','groupKey','status',...fields.map(field=>field.key)]);
    for (const key of Object.keys(row)) if (!allowed.has(key)) throw new Error('พบช่องภาคสนามที่ไม่รู้จัก');
    for (const field of fields) {
      const value = row[field.key];
      if (value === undefined || value === null || value === '') continue;
      if (field.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e12) throw new Error(`${field.label}: ใช้ตัวเลขไม่ติดลบ หรือเว้นว่างถ้ายังไม่ทราบ`);
      } else {
        if (typeof value !== 'string' || value.length > 3000 || value.includes('\0')) throw new Error(`${field.label}: ข้อความยาวเกินไปหรือไม่ถูกต้อง`);
        if (field.type==='select' && !field.options.some(([key])=>key===value)) throw new Error(`${field.label}: ตัวเลือกไม่ถูกต้อง`);
        if (field.type==='date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value)) throw new Error('วันที่ไม่ถูกต้อง');
      }
    }
    if (row.groupKey==='costs') {
      if (!costTypes.some(([key])=>key===row.costType)) throw new Error('เลือกประเภทต้นทุน');
      if (row.costType==='volunteer' && row.amount != null && row.amount !== '') throw new Error('แรงอาสาใช้ชั่วโมง × อัตราเท่านั้น ไม่ใส่ยอดเงินซ้ำ');
      if (row.costType!=='volunteer' && [row.hours,row.rate].some(value=>value!=null&&value!=='')) throw new Error('ค่าใช้จ่ายหรือค่าแรงจริงไม่คิดชั่วโมงอาสาซ้ำ');
      if (row.status==='verified' && (costValue(row)===null || !row.source?.trim() || !row.evidence?.trim())) throw new Error('ตรวจต้นทุนต้องมีจำนวน แหล่งราคา และหลักฐาน หรือเลือกฉบับร่างก่อน');
    } else if (row.status==='verified') {
      const required = {activities:['date','code','quantity','evidence'],measurements:['participantCode','code','date','phase','score','unit','evidence'],deliverables:['code','before','after','date','acceptedBy','evidence'],followups:['date','code','continuing','evidence']}[row.groupKey];
      if (required.some(key=>row[key]===undefined||row[key]===null||row[key]==='')) throw new Error('ยังขาดข้อมูลหลักสำหรับตรวจรายการนี้ เลือกฉบับร่างเพื่อเก็บไว้ก่อนได้');
    }
  }
}
export function fieldworkWarnings(rows) {
  const seen = new Set(), warnings = [];
  for (const row of rows) {
    const values = row.groupKey==='measurements' ? [row.participantCode,row.code,row.title,row.phase] : row.groupKey==='costs' ? [row.code] : null;
    if (!values || values.some(v=>!v?.trim())) continue;
    const key=row.groupKey+'|'+values.map(v=>v.trim().toLowerCase()).join('|');
    if (seen.has(key)) warnings.push(`ตรวจรายการซ้ำ: ${row.code} · ${row.title}`);
    seen.add(key);
  }
  return [...new Set(warnings)];
}
// Ambiguous repeated measures are excluded from pairing, never silently matched.
export function measurementSummary(rows) {
  const groups = new Map();
  for (const row of rows.filter(r=>r.groupKey==='measurements')) {
    if (![row.participantCode,row.code,row.title,row.unit].every(v=>v?.trim()) || typeof row.score!=='number') continue;
    const key=JSON.stringify([row.participantCode,row.code,row.title,row.unit].map(v=>v.trim()));
    const group=groups.get(key)||{before:[],after:[]};
    group[row.phase]?.push(row);groups.set(key,group);
  }
  let paired=0,unpaired=0,ambiguous=0;
  for (const group of groups.values()) {
    if(group.before.length>1||group.after.length>1)ambiguous++;
    else if(group.before.length===1&&group.after.length===1)paired++;
    else unpaired++;
  }
  return {paired,unpaired,ambiguous};
}
// UTF-8 BOM for Excel; one header, one record per row, no titles/total/footer rows.
export function toCsv(headers, rows) {
  const cell = value => {
    let text = value == null ? '' : String(value);
    if (typeof value !== 'number' && (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))) text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  return '\uFEFF'+[headers,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
export function fieldworkCsv(groupKey, settings, departments=[]) {
  const definition=fieldworkGroups[groupKey];
  if(!definition)throw new Error('ไม่รู้จักหมวดส่งออก');
  const fields=[...definition.fields,f('department','ฝ่าย'),f('outcomeCode','รหัสผลลัพธ์'),f('notes','หมายเหตุ'),f('status','สถานะตรวจ')];
  const headers=fields.map(field=>field.label);
  if(groupKey==='costs')headers.push('ต้นทุนรวม (บาท)');
  const rows=fieldworkRows(settings).filter(row=>row.groupKey===groupKey).map(row=>{
    const values=fields.map(field=>field.key==='department' ? departments.find(d=>d.id===row.department)?.name||row.department : field.key==='status' ? row.status==='verified'?'ตรวจแล้ว':'ฉบับร่าง' : field.options ? field.options.find(([key])=>key===row[field.key])?.[1]??row[field.key] : row[field.key]);
    if(groupKey==='costs')values.push(costValue(row));
    return values;
  });
  return toCsv(headers,rows);
}
