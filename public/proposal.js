// Form shape and document sections adapted from the user's SAMO Proposal Studio.
import { renderBookStepbar } from './book-stepbar.js';
import { calculatedBudgetLineTotal, syncBudgetTotalInput } from './budget-line.js';
export const sustainableItems = ["ประชาสัมพันธ์การจัดงานผ่านระบบดิจิทัลและออนไลน์","เปิดให้ลงทะเบียนล่วงหน้าแบบออนไลน์","ประชาสัมพันธ์แนวทางปฏิบัติด้านการจัดงานอย่างยั่งยืน เพื่อให้ผู้เข้าร่วมงานได้เตรียมตัวมีส่วนร่วม","เลือกใช้สถานที่จัดงาน ที่ได้รับรองมาตรฐานด้านการพัฒนาอย่างยั่งยืน ด้านสิ่งแวดล้อม ด้านการจัดการพลังงาน หรือมาตรฐานที่เกี่ยวข้อง","เลือกสถานที่จัดงานที่ตั้งอยู่ใกล้หรืออยู่ในระยะทางที่เดินเข้าไปได้ถึงระบบขนส่งสาธารณะ","ควบคุมอุณหภูมิภายในห้องจัดงานให้ไม่ต่ำกว่า 25 องศาเซลเซียส","ลดการใช้อุปกรณ์ตกแต่งให้มีจำนวนเท่าที่จำเป็น","งดใช้ดอกไม้สดและวัสดุจากโฟม","เลือกใช้วัสดุตกแต่งที่สามารถนำกลับไปใช้ได้อีก","ไม่ใช้ขวดน้ำพลาสติก โดยจัดให้มีบริการน้ำดื่มใส่ตู้กด และ/หรือ เหยือกหรือขวดแก้วใหญ่ หรือแจกขวดน้ำให้เข้าร่วมงานเพื่อนำมาเติมน้ำได้","งดใช้น้ำตาล ครีม ซอส นม แบบซองหรือในบรรจุภัณฑ์ย่อย โดยให้ใช้แบบเติมแทน","งดใช้หลอด หากจำเป็นให้ใช้หลอดดูดน้ำที่ทำจากวัสดุทดแทนหรือวัสดุธรรมชาติที่สามารถย่อยสลายได้","จัดเตรียมอาหารสำหรับผู้ร่วมการประชุมในปริมาณที่เหมาะสม ไม่มากไป","เลือกอาหารและเครื่องดื่มประเภทออร์แกนิคในท้องถิ่นและไม่ใช้อาหารแข็ง รายการอาหารควรจะสะท้อนผลผลิตตามฤดูกาลของท้องถิ่นนั้น","บริจาคอาหารเหลือที่ยังรับประทานได้กับองค์กรที่ไม่แสวงหากำไร","ใช้ระบบลงทะเบียนอิเล็กทรอนิกส์ ซึ่งผู้เข้าร่วมงานสามารถลงทะเบียนส่งแบบฟอร์มและรูปทางอีเมลหรือผ่านบริการบนเว็บ (Web Service) และใช้ระบบลงทะเบียนแบบไร้กระดาษในวันงาน","งดการพิมพ์เอกสาร หากจำเป็นควรใช้กระดาษรีไซเคิลและหมึกธรรมชาติเท่านั้น","เลือกใช้บัตรประจำตัวผู้เข้าร่วมกิจกรรม (Participant Badge) ที่สามารถนำกลับมาใช้ใหม่ และจัดพื้นที่ให้ผู้เข้าร่วมงานคืนบัตรและเอกสารอื่นๆ เพื่อนำกลับมาใช้ได้อีก","เลือกใช้ของที่ระลึกที่ผลิตโดยชุมชน หรือผลิตจากวัสดุที่เป็นมิตรกับสิ่งแวดล้อม","แยกประเภทขยะที่เกิดจากการจัดงานโดยแยกขยะประเภท กระดาษ พลาสติก โลหะ ขยะเปียก","ส่งเสริมสถานที่ท่องเที่ยวและสิ่งอำนวยความสะดวกในท้องถิ่นให้ผู้เข้าประชุม ซึ่งจะเอื้อประโยชน์ต่อเศรษฐกิจท้องถิ่นและเป็นการให้ความรู้กับผู้เข้าร่วมประชุม","สนับสนุนให้ผู้ร่วมงานเดินทางร่วมกันโดยรถบัส/รถตู้ หรือระบบขนส่งมวลชนสาธารณะ เพื่อลดการใช้พลังงานและก๊าซเรือนกระจก","เปิดโอกาสให้ชุมชนมีส่วนร่วมในการจัดงาน","จัดทำสรุปข้อปฏิบัติของการจัดงานอย่างยั่งยืน ที่ได้ปฏิบัติในงานนั้นๆ","ประชาสัมพันธ์ ข้อปฏิบัติ ความสำเร็จ และประโยชน์จากการจัดงานอย่างยั่งยืนให้ผู้ร่วมงานบุคคลที่เกี่ยวข้อง และสาธารณชน"];
export const proposalSteps = [
  ['title', 'ปกเล่ม', 'ชื่อและบริบทโครงการ'], ['cover', 'ใบปะหน้า', 'ประเภทและคุณลักษณะ'],
  ['people', 'ผู้รับผิดชอบ', 'องค์กรและอาจารย์ที่ปรึกษา'], ['rationale', 'หลักการและเหตุผล', 'ปัญหาและเป้าหมาย'],
  ['sdg', 'SDGs', 'ความสอดคล้องกับการพัฒนา'], ['objectives', 'วัตถุประสงค์', 'ผู้เข้าร่วมและตัวชี้วัด'],
  ['committee', 'คณะกรรมการ', 'ผู้รับผิดชอบแต่ละบทบาท'], ['activities', 'รายละเอียดกิจกรรม', 'ข้อความ ภาพ และตารางประกอบ'], ['schedule', 'กำหนดการ', 'กิจกรรมและแผนปฏิบัติงาน'],
  ['budget', 'งบประมาณ', 'รายการและแหล่งทุน'], ['closing', 'สรุปและลายเซ็น', 'ผลที่คาดหวังและการประเมิน'],
  ['generate', 'สร้างเอกสาร', 'ตรวจแบบร่างและดาวน์โหลด'],
];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const clone = value => JSON.parse(JSON.stringify(value));
const lines = value => String(value || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
const validActivityTable=cells=>Array.isArray(cells)&&cells.length>=1&&cells.length<=60&&Array.isArray(cells[0])&&cells[0].length>=2&&cells[0].length<=8&&cells.every(row=>Array.isArray(row)&&row.length===cells[0].length&&row.every(cell=>typeof cell==='string'&&cell.length<=500))&&cells.flat().join('').length<=20000;
export function parsePastedActivityTable(text,html=''){
  let cells=[];
  if(html&&typeof DOMParser!=='undefined'){
    const table=new DOMParser().parseFromString(html,'text/html').querySelector('table');
    if(table)cells=[...table.rows].map(row=>[...row.cells].map(cell=>cell.textContent.replace(/\s+/g,' ').trim()));
  }
  if(!cells.length){
    const source=String(text||'').trim();
    const delimiter=source.includes('\t')?'\t':source.includes('|')?'|':',';
    let row=[],cell='',quoted=false;
    for(let i=0;i<source.length;i++){
      const char=source[i];
      if(char==='"'){if(quoted&&source[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;continue;}
      if(!quoted&&char===delimiter){row.push(cell.trim());cell='';continue;}
      if(!quoted&&(char==='\n'||char==='\r')){row.push(cell.trim());cells.push(row);row=[];cell='';if(char==='\r'&&source[i+1]==='\n')i++;continue;}
      cell+=char;
    }
    row.push(cell.trim());cells.push(row);
    if(delimiter==='|'&&cells.every(row=>row[0]===''&&row.at(-1)===''))cells=cells.map(row=>row.slice(1,-1));
    cells=cells.filter(row=>row.some(cell=>cell));
    if(delimiter==='|'&&cells[1]?.every(cell=>/^:?-{2,}:?$/.test(cell)))cells.splice(1,1);
  }
  const columns=Math.max(0,...cells.map(row=>row.length));
  cells=cells.map(row=>[...row,...Array(columns-row.length).fill('')]);
  if(!validActivityTable(cells))throw new Error('วางตารางอย่างน้อย 2 คอลัมน์ สูงสุด 8 คอลัมน์ 60 แถว และข้อความรวมไม่เกิน 20,000 ตัวอักษร');
  return cells;
}
export function resizeActivityTable(payload,activityIndex,blockIndex,axis,delta){
  const next=clone(payload),block=next.activityDetails?.[activityIndex]?.imageRows?.[blockIndex];
  if(block?.kind!=='table'||!validActivityTable(block.cells))throw new Error('ไม่พบตารางกิจกรรม');
  if(axis==='row'&&delta===1&&block.cells.length<60)block.cells.push(Array(block.cells[0].length).fill(''));
  else if(axis==='row'&&delta===-1&&block.cells.length>1)block.cells.pop();
  else if(axis==='column'&&delta===1&&block.cells[0].length<8)block.cells.forEach(row=>row.push(''));
  else if(axis==='column'&&delta===-1&&block.cells[0].length>2)block.cells.forEach(row=>row.pop());
  return next;
}
export const sdgNames = ['ขจัดความยากจน','ขจัดความหิวโหย','สุขภาพและความเป็นอยู่ที่ดี','การศึกษาที่มีคุณภาพ','ความเท่าเทียมทางเพศ','น้ำสะอาดและสุขาภิบาล','พลังงานสะอาด','งานที่มีคุณค่า','อุตสาหกรรมและนวัตกรรม','ลดความเหลื่อมล้ำ','เมืองและชุมชนยั่งยืน','ผลิตและบริโภคอย่างรับผิดชอบ','รับมือการเปลี่ยนแปลงสภาพภูมิอากาศ','ทรัพยากรทางทะเล','ระบบนิเวศบนบก','สันติภาพและสถาบันเข้มแข็ง','ความร่วมมือเพื่อการพัฒนา'];

export function defaultProposal() {
  return {
    titleLines: ['โครงการค่ายอาสาพัฒนาวิทยาศาสตร์เพื่อชนบท ครั้งที่ 46', 'สายใยบานบุรี Vidya Ultra Smooth', 'ปีการศึกษา 2569', 'สโมสรนักศึกษาคณะวิทยาศาสตร์ มหาวิทยาลัยสงขลานครินทร์', '28 ตุลาคม–3 พฤศจิกายน 2569', 'โรงเรียนบ้านดาหลำ อำเภอละงู จังหวัดสตูล'],
    cover: { projectTypeNumbers: '', gradAttrNumbers: '', gradChecks: [false,false,false,false], identityChecks: [false,false,false,false], competencyChecked: false, competencyTypes: '', competencyHours: '', interestChecked: false, interestTypes: '', interestHours: '', psu5hNumbers: '', showBanner: true },
    responsibleLines: ['สโมสรนักศึกษาคณะวิทยาศาสตร์ มหาวิทยาลัยสงขลานครินทร์ วิทยาเขตหาดใหญ่'],
    advisors: [{name:'',dept:'',program:''}], rationale: [''], sdgs: [], objectives: [''], goal: '', kpis: [''], participants: [''], datePlace: '28 ตุลาคม–3 พฤศจิกายน 2569 ณ โรงเรียนบ้านดาหลำ อำเภอละงู จังหวัดสตูล',
    committee: [{name:'',role:''}], activityIntro:'ประกอบด้วยหัวข้อกิจกรรมย่อย ดังนี้', activityDetails:['กิจกรรมบำเพ็ญประโยชน์','กิจกรรมวิชาการ','กิจกรรมชุมชนสัมพันธ์','กิจกรรมสานสัมพันธ์ชาวค่าย','กิจกรรมครัว/สวัสดิการ'].map(title=>({title,description:'',imageRows:[]})), scheduleIntro: '', schedule: [{title:'28 ตุลาคม–3 พฤศจิกายน 2569',rows:[{time:'',activity:''}]}], plan:[{date:'',activity:'',owner:''}],
    sustainable: Array(25).fill(false), budget: {categories:[],averagingNote:false,sources:[],fundingMode:'shared',sharedSource:''}, problems:[''], solutions:[''], expected:[''],
    evaluation: ['ประเมินผลตามตัวชี้วัดของโครงการ', 'ประเมินคุณค่าทางสังคม SROI โดยแสดงสมมติฐานและหลักฐาน', 'ติดตามกิจกรรม Low carbon และข้อมูลการปล่อยก๊าซเรือนกระจก', 'ทบทวน AAR และติดตามงานปรับปรุง'],
    signers:[{name:'',line1:'',line2:'ผู้รับผิดชอบโครงการ'}], advisorSigners:[{name:'',line1:'อาจารย์ที่ปรึกษา',line2:''}],
    _rsa: { dateConfirmed:true, campStart:'2026-10-28', campEnd:'2026-11-03', budgetSource:'งบรายการหลักในเว็บ', draft:true },
  };
}

function restoreFlattenedBudgetRow(row){
  const match=String(row.item||'').match(/^(.*) \(([\d,.]+)\s+([^()]*) × ([\d,.]+) บาท\)$/);
  if(!match||row.isHeader||row.qty||row.unit||row.unitPrice)return row;
  return {...row,item:match[1],qty:match[2],unit:match[3],unitPrice:match[4]};
}

export function proposalPayload(record) {
  if (!record?.payloadJson) return defaultProposal();
  try {
    const p = JSON.parse(record.payloadJson);
    if (p && typeof p==='object' && !Array.isArray(p) && Object.keys(p).length===0) return defaultProposal();
    if (!p || typeof p !== 'object' || Array.isArray(p) || !Array.isArray(p.titleLines)) throw new Error();
    const base=defaultProposal();
    const result={...base,...p,cover:{...base.cover,...p.cover},budget:{...base.budget,...p.budget},_rsa:{...base._rsa,...p._rsa}};
    for (const key of ['titleLines','responsibleLines','rationale','objectives','kpis','participants','problems','solutions','expected','evaluation']) {
      if(!Array.isArray(result[key]) || result[key].some(value=>typeof value!=='string')) throw new Error();
    }
    for (const key of ['advisors','sdgs','committee','activityDetails','schedule','plan','signers','advisorSigners']) {
      if(!Array.isArray(result[key]) || result[key].some(value=>!value||typeof value!=='object'||Array.isArray(value))) throw new Error();
    }
    if(!Array.isArray(result.budget.categories)||!Array.isArray(result.budget.sources))throw new Error();
    for(const cat of result.budget.categories)if(!cat||typeof cat!=='object'||!Array.isArray(cat.rows)||cat.rows.some(row=>!row||typeof row!=='object'||Array.isArray(row)))throw new Error();
    for(const cat of result.budget.categories)if(cat.fundingAllocations!==undefined&&(!Array.isArray(cat.fundingAllocations)||cat.fundingAllocations.some(entry=>!entry||typeof entry!=='object'||Array.isArray(entry))))throw new Error();
    for(const day of result.schedule)if(!Array.isArray(day.rows)||day.rows.some(row=>!row||typeof row!=='object'||Array.isArray(row)))throw new Error();
    for(const activity of result.activityDetails)if(!Array.isArray(activity.imageRows)||activity.imageRows.some(row=>!row||typeof row!=='object'||(row.kind==='table'?!validActivityTable(row.cells):!['1','2',1,2].includes(row.columns)||!Array.isArray(row.photos)||row.photos.some(id=>typeof id!=='string'))||(row.afterText!==undefined&&typeof row.afterText!=='string')))throw new Error();
    if(result.sdgs.some(s=>!Number.isInteger(Number(s.goal))||Number(s.goal)<1||Number(s.goal)>17))throw new Error();
    // Older workspace pulls flattened quantity/unit/price into the item label
    // and marked every category as a two-column lump table. Restore the
    // ordinary six-column layout only where that generated detail exists.
    if(result._rsa.budgetImportedAt)for(const cat of result.budget.categories||[]){
      if(cat.type!=='lump'||cat.formatPinned||cat.rows.some(row=>row.isHeader))continue;
      const restored=cat.rows.map(restoreFlattenedBudgetRow);
      if(restored.some((row,index)=>row!==cat.rows[index])){cat.type='items';cat.rows=restored;}
    }
    return result;
  } catch { throw new Error('อ่านแบบร่างเล่มโครงการไม่ได้ กรุณาส่งออกข้อมูลสำรองก่อนแก้ไข'); }
}

export function getProposalDraft(data) {
  return (data.bookDrafts || []).find(x => x.id === 'rsa-proposal') || (data.bookDrafts || [])[0] || null;
}

function setPath(object, path, value) {
  const parts = path.split('.');
  if (parts.some(p => ['__proto__','constructor','prototype'].includes(p))) throw new Error('ช่องข้อมูลไม่ถูกต้อง');
  let cursor=object;
  for (let i=0;i<parts.length-1;i++) { const key=parts[i]; if (!cursor[key] || typeof cursor[key]!=='object') cursor[key] = /^\d+$/.test(parts[i+1]) ? [] : {}; cursor=cursor[key]; }
  cursor[parts.at(-1)] = value;
}

export function collectProposal(form, existing = defaultProposal()) {
  const payload=clone(existing);
  for (const control of form.querySelectorAll('[data-book-field]')) {
    let value=control.dataset.autoTotal==='true'&&/\.total$/.test(control.dataset.bookField||'')?'':control.type==='checkbox' ? control.checked : control.value;
    if (control.dataset.kind==='lines') value=lines(value);
    if (control.dataset.kind==='number') { value=value.trim()===''?'':Number(value); if (value!==''&&(!Number.isFinite(value)||value<0)) throw new Error('กรุณากรอกจำนวนเงินให้ถูกต้อง'); }
    if(/^budget\.categories\.\d+\.type$/.test(control.dataset.bookField||'')){
      const index=Number(control.dataset.bookField.split('.')[2]);
      if(existing.budget?.categories?.[index]?.type!==value&&payload.budget?.categories?.[index])payload.budget.categories[index].formatPinned=true;
    }
    setPath(payload,control.dataset.bookField,value);
  }
  if (form.querySelector('[data-book-sdg]')) {
    const descriptions=new Map([...form.querySelectorAll('[data-book-sdg-description]')].map(c=>[Number(c.dataset.bookSdgDescription),c.value]));
    payload.sdgs = [...form.querySelectorAll('[data-book-sdg]:checked')].map(c => {
      const goal=Number(c.dataset.bookSdg);
      const entry={...(payload.sdgs || []).find(s=>Number(s.goal)===goal),goal};
      if(descriptions.has(goal))entry.desc=descriptions.get(goal);
      return entry;
    });
  }
  // Keep explicit imported totals: source quantities/prices may require reconciliation.
  // The original generator derives a total only when an explicit total is absent.
  if(payload._rsa.campStart&&payload._rsa.campEnd&&payload._rsa.campStart>payload._rsa.campEnd)throw new Error('วันสิ้นสุดค่ายต้องไม่ก่อนวันเริ่มค่าย');
  for(const activity of payload.activityDetails||[])for(const row of activity.imageRows||[])if(row.kind!=='table'&&Number(row.columns)===1)row.photos[1]='';
  for(const activity of payload.activityDetails||[])for(const row of activity.imageRows||[])if(row.kind==='table'&&!validActivityTable(row.cells))throw new Error('ตารางกิจกรรมต้องมี 2–8 คอลัมน์ ไม่เกิน 60 แถว และไม่เกิน 500 ตัวอักษรต่อช่อง');
  if(payload.budget.fundingMode==='split')for(const category of payload.budget.categories||[])if(!category.fundingAllocations?.length){
    const total=proposalBudgetSummary({fundingMode:'shared',sharedSource:'',categories:[category]}).total;
    category.fundingAllocations=[{source:category.fundingSource||payload.budget.sharedSource||'',amount:total}];
  }
  if(proposalPhotoIds(payload).length>30)throw new Error('เล่มโครงการใส่ภาพได้สูงสุด 30 ภาพ');
  payload._rsa={...payload._rsa,draft:true};
  return payload;
}

const rowDefaults = { advisors:{name:'',dept:'',program:''}, committee:{name:'',role:''}, activityDetails:{title:'',description:'',imageRows:[]}, plan:{date:'',activity:'',owner:''}, signers:{name:'',line1:'',line2:'ผู้รับผิดชอบโครงการ'}, advisorSigners:{name:'',line1:'อาจารย์ที่ปรึกษา',line2:''} };
export function proposalPhotoIds(payload){return [...new Set((payload.activityDetails||[]).flatMap(activity=>(activity.imageRows||[]).filter(row=>row.kind!=='table').flatMap(row=>(row.photos||[]).slice(0,Number(row.columns)===2?2:1))).filter(Boolean))];}
const amount=value=>{if(value===''||value==null)return null;const number=Number(String(value).replaceAll(',',''));return Number.isFinite(number)?number:null;};
export function proposalBudgetSummary(budget){
  const categories=(budget.categories||[]).map(category=>({name:category.name||'ยังไม่ตั้งชื่อหมวด',source:(budget.fundingMode==='category'?category.fundingSource:budget.sharedSource)?.trim()||'ยังไม่ระบุแหล่งเงิน',total:(category.rows||[]).reduce((sum,row)=>{
    if(row.isHeader)return sum;
    const explicit=amount(row.total),qty=amount(row.qty),price=amount(row.unitPrice);
    const total=explicit??(qty!==null&&price!==null?qty*price:0);
    return sum+(Number.isFinite(total)?total:0);
  },0)}));
  const sources=new Map(),fundingIssues=[];
  for(const [index,category] of categories.entries()){
    if(budget.fundingMode!=='split'){sources.set(category.source,(sources.get(category.source)||0)+category.total);continue;}
    const allocations=budget.categories[index].fundingAllocations||[];
    let allocated=0;
    for(const entry of allocations){
      const value=amount(entry.amount),name=String(entry.source||'').trim();
      if(!name||value===null||value<0){fundingIssues.push(`หมวด ${category.name}: ระบุแหล่งเงินและยอดที่เบิกให้ครบ`);continue;}
      allocated+=value;sources.set(name,(sources.get(name)||0)+value);
    }
    category.allocated=allocated;category.difference=Math.round((category.total-allocated)*100)/100;
    if(!allocations.length||Math.abs(category.difference)>0.001)fundingIssues.push(`หมวด ${category.name}: ยอดแยกแหล่ง ${allocated.toLocaleString('th-TH')} บาท ไม่ตรงกับยอดหมวด ${category.total.toLocaleString('th-TH')} บาท`);
  }
  return {total:categories.reduce((sum,category)=>sum+category.total,0),categories,sources:[...sources].map(([name,total])=>({name,total})),fundingIssues};
}

export function budgetLumpGroups(rows=[]){
  const groups=[];
  let current=null;
  for(const [index,row] of rows.entries()){
    if(row.isHeader){current={name:String(row.item||'').trim(),index,rows:[],total:0};groups.push(current);continue;}
    if(!current){current={name:'',index:-1,rows:[],total:0};groups.push(current);}
    const explicit=amount(row.total),qty=amount(row.qty),price=amount(row.unitPrice);
    current.rows.push({index,row});
    current.total+=explicit??(qty!==null&&price!==null?qty*price:0);
  }
  return groups;
}
export function updateProposalBudgetSummary(form,payload,changedControl=null){
  const container=form?.querySelector('[data-book-budget]');if(!container)return;
  const changedRow=changedControl?.closest?.('tr');
  const totalsToSync=changedControl&&typeof changedControl.closest==='function'?(changedRow?.querySelectorAll('[data-book-auto-total]')||[]):container.querySelectorAll('[data-book-auto-total]');
  for(const totalInput of totalsToSync){
    const base=totalInput.dataset.bookField.replace(/\.total$/,'');
    const quantityInput=container.querySelector(`[data-book-field="${base}.qty"]`);
    const unitPriceInput=container.querySelector(`[data-book-field="${base}.unitPrice"]`);
    syncBudgetTotalInput(totalInput,quantityInput,unitPriceInput,changedControl);
  }
  let live;
  try{live=collectProposal(form,payload);}catch{return;}
  const summary=proposalBudgetSummary(live.budget);
  const money=value=>value.toLocaleString('th-TH',{maximumFractionDigits:2})+' บาท';
  for(const node of container.querySelectorAll('[data-book-budget-total]'))node.textContent=money(summary.total);
  for(const node of container.querySelectorAll('[data-book-category-total]'))node.textContent=money(summary.categories[Number(node.dataset.bookCategoryTotal)]?.total||0);
  for(const node of container.querySelectorAll('[data-book-lump-subtotal]')){
    const [categoryIndex,headerIndex]=node.dataset.bookLumpSubtotal.split('.').map(Number);
    node.textContent=money(budgetLumpGroups(live.budget.categories[categoryIndex]?.rows||[]).find(group=>group.index===headerIndex)?.total||0);
  }
  for(const node of container.querySelectorAll('[data-funding-shared]'))node.hidden=live.budget.fundingMode!=='shared';
  for(const node of container.querySelectorAll('[data-funding-category]'))node.hidden=live.budget.fundingMode!=='category';
  for(const node of container.querySelectorAll('[data-funding-split]'))node.hidden=live.budget.fundingMode!=='split';
  for(const node of container.querySelectorAll('[data-book-funding-difference]')){
    const category=summary.categories[Number(node.dataset.bookFundingDifference)];
    node.textContent=category?.difference===0?'แยกยอดครบแล้ว':`คงเหลือต้องจัดสรร ${money(category?.difference||0)}`;
    node.classList.toggle('is-unbalanced',Boolean(category?.difference));
  }
  const sources=container.querySelector('[data-book-funding-summary]');
  if(sources)sources.innerHTML=summary.sources.map(source=>`<div><span>${esc(source.name)}</span><strong>${money(source.total)}</strong></div>`).join('');
  const warning=container.querySelector('[data-book-funding-warning]');
  if(warning){warning.hidden=live.budget.fundingMode!=='split'||!summary.fundingIssues.length;warning.textContent=summary.fundingIssues.join(' · ');}
}
export function editProposalRows(payload, path, index = null, blockKind = 'photo', insertAfter = null) {
  const next=clone(payload);
  let list=path.split('.').reduce((obj,key)=>obj?.[key],next);
  if (!Array.isArray(list)) { setPath(next,path,[]); list=path.split('.').reduce((obj,key)=>obj[key],next); }
  if (index!==null) { if (Number.isInteger(Number(index))&&Number(index)>=0&&Number(index)<list.length) list.splice(Number(index),1); }
  else if (list.length<200) {
    const categoryIndex=Number(path.match(/^budget\.categories\.(\d+)\.rows$/)?.[1]);
    const lumpRow=Number.isInteger(categoryIndex)&&next.budget?.categories?.[categoryIndex]?.type==='lump';
    const row=clone(path==='schedule'?{title:'',rows:[{time:'',activity:''}]}:path==='budget.categories'?{name:'',type:'lump',rows:[{item:'',total:''}]}:path.endsWith('.fundingAllocations')?{source:'',amount:''}:path.startsWith('budget.categories.')?lumpRow?{item:'',total:'',isHeader:blockKind==='budget-header'}:{item:'',qty:1,unit:'',unitPrice:'',total:''}:path.startsWith('activityDetails.')?blockKind==='table'?{kind:'table',cells:[['รายการ','จำนวน','ราคาต่อหน่วย','รวม'],['','','','']],afterText:''}:{columns:1,photos:['',''],caption:'',afterText:''}:path.startsWith('schedule.')?{time:'',activity:''}:rowDefaults[path] || {});
    const after=Number(insertAfter);
    if(path.startsWith('activityDetails.')&&insertAfter!==null&&Number.isInteger(after)&&after>=0&&after<list.length)list.splice(after+1,0,row);
    else list.push(row);
  }
  return next;
}

export function moveProposalRow(payload,path,index,direction){
  if(String(path).split('.').some(key=>['__proto__','constructor','prototype'].includes(key)))throw new Error('ช่องข้อมูลไม่ถูกต้อง');
  const next=clone(payload),list=path.split('.').reduce((value,key)=>value?.[key],next);
  const target=Number(index)+Number(direction);
  if(!Array.isArray(list)||!Number.isInteger(Number(index))||target<0||target>=list.length)return next;
  [list[index],list[target]]=[list[target],list[index]];
  return next;
}

export function reorderProposalRows(payload,path,order){
  if(String(path).split('.').some(key=>['__proto__','constructor','prototype'].includes(key)))throw new Error('ช่องข้อมูลไม่ถูกต้อง');
  const next=clone(payload),list=path.split('.').reduce((value,key)=>value?.[key],next);
  if(!Array.isArray(list)||!Array.isArray(order)||order.length!==list.length||new Set(order).size!==list.length||order.some(index=>!Number.isInteger(index)||index<0||index>=list.length))throw new Error('ลำดับรูปและตารางไม่ถูกต้อง กรุณาเปิดหน้าจัดลำดับใหม่');
  setPath(next,path,order.map(index=>list[index]));
  return next;
}

export function mergeWorkspaceProposal(payload, data, section) {
  const next=clone(payload);
  if (section==='budget') {
    const map=new Map();
    const previous=new Map((next.budget.categories||[]).map(category=>[String(category.name||'').trim(),category]));
    for (const b of data.budget || []) {
      if(b.status==='ยกเลิก')continue;
      const category=String(b.category||'รายการจากพื้นที่โครงการ').trim();
      if(!map.has(category)){
        const old=previous.get(category)||{};
        map.set(category,{name:category,type:old.type||'items',formatPinned:Boolean(old.formatPinned),groups:new Map(),fundingSource:old.fundingSource||'',fundingAllocations:clone(old.fundingAllocations||[])});
      }
      const target=map.get(category),subgroup=String(b.subgroup||'').trim();
      if(!target.groups.has(subgroup))target.groups.set(subgroup,[]);
      const detail=[b.quantity,b.unit,b.unitPrice].some(value=>value!==null&&value!==undefined&&String(value).trim()!=='')?` (${[b.quantity,b.unit,b.unitPrice!==null&&b.unitPrice!==undefined?'× '+b.unitPrice+' บาท':''].filter(value=>value!==null&&value!==undefined&&String(value).trim()).join(' ')})`:'';
      target.groups.get(subgroup).push({item:String(b.title||''),detail,total:b.planned??'',qty:b.quantity??'',unit:b.unit??'',unitPrice:b.unitPrice??''});
    }
    next.budget.categories=[...map.values()].map(({groups,...category})=>{
      const entries=[...groups];
      const hasSubgroups=entries.some(([name])=>Boolean(name));
      const hasQuantities=entries.some(([,rows])=>rows.some(row=>row.qty!==''||row.unit!==''||row.unitPrice!==''));
      const type=category.formatPinned?category.type:hasSubgroups?'lump':hasQuantities?'items':'lump';
      const rows=entries.flatMap(([name,details])=>[
        ...(name?[{item:name,isHeader:true,total:''}]:[]),
        ...details.map(({detail,...row})=>type==='lump'?{item:row.item+detail,total:row.total}:{item:row.item,qty:row.qty,unit:row.unit,unitPrice:row.unitPrice,total:row.total})
      ]);
      return {...category,type,rows};
    });
    next._rsa={...next._rsa,budgetSource:'งบรายการหลักในเว็บ',budgetImportedAt:new Date().toISOString()};
  } else if(section==='team') next.committee=(data.members||[]).map(m=>({name:m.name,role: (data.departments||[]).find(d=>d.id===m.department)?.name||m.role||''}));
  else if(section==='plan') next.plan=(data.tasks||[]).filter(t=>!t.archived&&t.status!=='cancel').map(t=>({date:t.due||'รอกำหนด',activity:t.title,owner:(data.members||[]).find(m=>m.id===t.owner)?.name||t.owner||'รอมอบหมาย'}));
  return next;
}

export function proposalChecks(p) {
  const checks=[
    ['ชื่อโครงการ',Boolean(p.titleLines?.[0]?.trim()),'title'], ['หลักการและเหตุผล',(p.rationale||[]).some(x=>x.trim()),'rationale'],
    ['เป้าหมาย',Boolean(p.goal?.trim()),'rationale'], ['วัตถุประสงค์',(p.objectives||[]).some(x=>x.trim()),'objectives'],
    ['ตัวชี้วัด',(p.kpis||[]).some(x=>x.trim()),'objectives'], ['กลุ่มเป้าหมาย',(p.participants||[]).some(x=>x.trim()),'objectives'],
    ['วันและสถานที่',Boolean(p.datePlace?.trim()),'objectives'],
    ['อาจารย์ที่ปรึกษา',(p.advisors||[]).some(x=>x.name?.trim()),'people'], ['คณะกรรมการ',(p.committee||[]).some(x=>x.name?.trim()),'committee'],
    ['รายละเอียดการจัดกิจกรรม',(p.activityDetails||[]).length>0&&(p.activityDetails||[]).every(x=>x.title?.trim()&&x.description?.trim()),'activities'],
    ['กำหนดการ',(p.schedule||[]).some(x=>(x.rows||[]).some(r=>r.activity?.trim())),'schedule'],
    ['งบประมาณ',(p.budget?.categories||[]).some(x=>(x.rows||[]).some(r=>r.item?.trim())),'budget'],
    ['ความเสี่ยงและแนวทางรับมือ',(p.problems||[]).some(x=>x.trim())&&(p.solutions||[]).some(x=>x.trim()),'closing'],
    ['ผลที่คาดว่าจะได้รับ',(p.expected||[]).some(x=>x.trim()),'closing'],
    ['วิธีประเมินผล',(p.evaluation||[]).some(x=>x.trim()),'closing'],
    ['ผู้ลงนาม',(p.signers||[]).some(x=>x.name?.trim()),'closing'],
  ];
  return checks;
}

export function renderProposal(data, bookStep = 'title', h = {}) {
  const record=getProposalDraft(data), p=proposalPayload(record);
  const step=proposalSteps.find(s=>s[0]===bookStep)||proposalSteps[0];
  const index=proposalSteps.indexOf(step);
  const field=(path,label,value,opts={})=>`<label class="book-field"><span>${esc(label)}</span>${opts.area?`<textarea rows="${opts.rows||4}" data-book-field="${esc(path)}" ${opts.kind?`data-kind="${opts.kind}"`:''} placeholder="${esc(opts.placeholder||'')}">${esc(Array.isArray(value)?value.join('\n'):value)}</textarea>`:`<input ${opts.kind==='number'?'type="number" min="0" step="any"':opts.kind==='date'?'type="date"':'type="text"'} data-book-field="${esc(path)}" ${opts.kind?`data-kind="${opts.kind}"`:''} value="${esc(value)}" placeholder="${esc(opts.placeholder||'')}">`}${opts.hint?`<small>${esc(opts.hint)}</small>`:''}</label>`;
  const list=(path,label,value,hint=['objectives','kpis','participants','problems','solutions','expected','evaluation'].includes(path)?'ขึ้นบรรทัดใหม่เพื่อเพิ่มข้อ ระบบใส่เลขข้อให้อัตโนมัติ ไม่ต้องพิมพ์ 1. 2.':'แยกแต่ละรายการด้วยการขึ้นบรรทัดใหม่')=>field(path,label,value,{area:true,kind:'lines',hint});
  const checkbox=(path,label,value)=>`<label class="book-check"><input type="checkbox" data-book-field="${esc(path)}" ${value?'checked':''}><span>${esc(label)}</span></label>`;
  const rowButtons=path=>`<button type="button" class="btn secondary small" data-action="proposal-add-row" data-path="${esc(path)}">${path==='budget.categories'?'+ เพิ่มหมวดงบ':'+ เพิ่มรายการ'}</button>`;
  const rowTable=(path,rows,columns)=>`<div class="table-wrap book-table"><table><thead><tr>${columns.map(c=>`<th>${esc(c[1])}</th>`).join('')}<th>จัดลำดับ</th></tr></thead><tbody>${rows.map((row,i)=>`<tr>${columns.map(c=>{
    const autoTotal=path.startsWith('budget.categories.')&&c[0]==='total'&&(row.total===''||row.total==null);
    const calculated=autoTotal?calculatedBudgetLineTotal(row.qty,row.unitPrice):null;
    const value=autoTotal?(calculated??''):row[c[0]];
    return `<td>${['activity','desc','text'].includes(c[0])?`<textarea aria-label="${esc(c[1])} ${i+1}" rows="2" data-book-field="${path}.${i}.${c[0]}">${esc(value)}</textarea>`:`<input aria-label="${esc(c[1])} ${i+1}" ${c[2]==='number'?'type="number" min="0" step="any" data-kind="number"':'type="text"'} data-book-field="${path}.${i}.${c[0]}" ${path.startsWith('budget.categories.')&&c[0]==='total'?`data-book-auto-total data-auto-total="${autoTotal?'true':'false'}" title="ลบยอดในช่องนี้เพื่อกลับไปคำนวณอัตโนมัติ"`:''} value="${esc(value)}">`}</td>`;
  }).join('')}<td class="book-row-controls"><button type="button" class="icon-button" aria-label="เลื่อนรายการ ${i+1} ขึ้น" data-action="proposal-move-row" data-path="${path}" data-index="${i}" data-direction="-1" ${i===0?'disabled':''}>↑</button><button type="button" class="icon-button" aria-label="เลื่อนรายการ ${i+1} ลง" data-action="proposal-move-row" data-path="${path}" data-index="${i}" data-direction="1" ${i===rows.length-1?'disabled':''}>↓</button><button type="button" class="icon-button" aria-label="ลบรายการ ${i+1}" data-action="proposal-remove-row" data-path="${path}" data-index="${i}">×</button></td></tr>`).join('')}</tbody></table></div>${rowButtons(path)}`;
  const lumpTable=(index,rows)=>{
    const path=`budget.categories.${index}.rows`;
    let detailIndex=0;
    return `<div class="table-wrap book-table book-lump-table"><table><thead><tr><th>หัวข้อย่อย / รายละเอียด</th><th class="number">จำนวนเงิน (บาท)</th><th>จัดลำดับ</th></tr></thead><tbody>${rows.map((row,i)=>{
      const header=Boolean(row.isHeader);if(!header)detailIndex++;
      const group=budgetLumpGroups(rows).find(group=>group.rows.at(-1)?.index===i);
      const displayAmount=amount(row.total)??(amount(row.qty)!==null&&amount(row.unitPrice)!==null?amount(row.qty)*amount(row.unitPrice):'');
      return `<tr class="${header?'book-lump-heading':''}"><td><label class="book-lump-kind"><input type="checkbox" data-book-field="${path}.${i}.isHeader" ${header?'checked':''}><span>หัวข้อย่อย</span></label><input aria-label="${header?'ชื่อหัวข้อย่อย':'รายละเอียดรายการ'} ${i+1}" type="text" data-book-field="${path}.${i}.item" value="${esc(row.item||'')}" placeholder="${header?'เช่น ค่าเบี้ยเลี้ยงอาจารย์':'เช่น รายละเอียดวันที่หรือผู้รับเงิน'}"></td><td class="number">${header?'<span class="text-muted">— ไม่คิดเงิน —</span>':`<input aria-label="จำนวนเงินรายการ ${detailIndex}" type="number" min="0" step="any" data-kind="number" data-book-field="${path}.${i}.total" value="${esc(displayAmount)}">`}</td><td class="book-row-controls"><button type="button" class="icon-button" aria-label="เลื่อนรายการ ${i+1} ขึ้น" data-action="proposal-move-row" data-path="${path}" data-index="${i}" data-direction="-1" ${i===0?'disabled':''}>↑</button><button type="button" class="icon-button" aria-label="เลื่อนรายการ ${i+1} ลง" data-action="proposal-move-row" data-path="${path}" data-index="${i}" data-direction="1" ${i===rows.length-1?'disabled':''}>↓</button><button type="button" class="icon-button" aria-label="ลบรายการ ${i+1}" data-action="proposal-remove-row" data-path="${path}" data-index="${i}">×</button></td></tr>${group?.name?`<tr class="book-lump-subtotal"><td>รวม ${esc(group.name)}</td><td class="number" data-book-lump-subtotal="${index}.${group.index}">${group.total.toLocaleString('th-TH',{maximumFractionDigits:2})} บาท</td><td></td></tr>`:''}`;
    }).join('')}</tbody></table></div><div class="book-lump-actions"><button type="button" class="btn secondary small" data-action="proposal-add-row" data-path="${path}" data-block-kind="budget-header">+ เพิ่มหัวข้อย่อย</button><button type="button" class="btn secondary small" data-action="proposal-add-row" data-path="${path}" data-block-kind="budget-detail">+ เพิ่มบรรทัดจำนวนเงิน</button></div>`;
  };
  let content='';
  if(step[0]==='title')content=`<div class="book-fields">${p.titleLines.map((v,i)=>field(`titleLines.${i}`,['ชื่อโครงการ','ชื่อกิจกรรม','ปีการศึกษา','หน่วยงาน','วันจัดกิจกรรม','สถานที่'][i]||`บรรทัด ${i+1}`,v)).join('')}</div><div class="book-fields">${field('_rsa.campStart','เริ่มค่าย (ใช้ในปฏิทินและอากาศ)',p._rsa.campStart,{kind:'date'})}${field('_rsa.campEnd','สิ้นสุดค่าย (ใช้ในปฏิทินและอากาศ)',p._rsa.campEnd,{kind:'date'})}</div><p class="text-muted">เมื่อเปลี่ยนช่วงค่าย ให้ตรวจข้อความวันที่ในเล่มและกำหนดการรายวันด้วย ระบบจะไม่เลื่อนกิจกรรมเอง</p>`;
  if(step[0]==='cover')content=`<div class="book-fields">${field('cover.projectTypeNumbers','หมายเลขประเภทโครงการ',p.cover.projectTypeNumbers,{hint:'1 บำเพ็ญประโยชน์/สิ่งแวดล้อม · 2 วิชาการ · 3 ศิลปวัฒนธรรม · 4 กีฬา · 5 นันทนาการ · 6 ประชาธิปไตย · 7 คุณธรรม · 8 ป้องกันยาเสพติด · 9 อื่น ๆ'})}${field('cover.psu5hNumbers','หมายเลข PSU 5H ที่สอดคล้อง',p.cover.psu5hNumbers)}${field('cover.competencyTypes','ประเภทกิจกรรมเสริมสมรรถนะ',p.cover.competencyTypes)}${field('cover.competencyHours','ชั่วโมงกิจกรรมเสริมสมรรถนะ',p.cover.competencyHours)}${field('cover.interestTypes','ประเภทกิจกรรมตามความสนใจ',p.cover.interestTypes)}${field('cover.interestHours','ชั่วโมงกิจกรรมตามความสนใจ',p.cover.interestHours)}</div><div class="book-check-grid">${['คุณธรรม','ปัญญา','จิตอาสา','ทำงานอย่างมืออาชีพ'].map((v,i)=>checkbox(`cover.gradChecks.${i}`,v,p.cover.gradChecks?.[i])).join('')}${['ซื่อสัตย์','ใฝ่ปัญญา','มีวินัย','จิตสาธารณะ'].map((v,i)=>checkbox(`cover.identityChecks.${i}`,v,p.cover.identityChecks?.[i])).join('')}${checkbox('cover.competencyChecked','เป็นกิจกรรมเสริมสมรรถนะ',p.cover.competencyChecked)}${checkbox('cover.interestChecked','เป็นกิจกรรมตามความสนใจ',p.cover.interestChecked)}${checkbox('cover.showBanner','แสดงแถบ SDGs บนปก',p.cover.showBanner)}</div>`;
  if(step[0]==='people')content=`${list('responsibleLines','หน่วยงานรับผิดชอบ',p.responsibleLines)}<h3>อาจารย์ที่ปรึกษา</h3>${rowTable('advisors',p.advisors,[['name','ชื่อ'],['dept','หน่วยงาน'],['program','หลักสูตร']])}`;
  if(step[0]==='rationale')content=`${list('rationale','หลักการและเหตุผล',p.rationale,'ขึ้นบรรทัดใหม่เพื่อแยกย่อหน้า')}${field('goal','เป้าหมายของโครงการ',p.goal,{area:true})}`;
  if(step[0]==='sdg')content=`<p class="text-muted">เลือกเฉพาะเป้าหมายที่มีกิจกรรมหรือหลักฐานรองรับ</p><div class="book-sdgs">${sdgNames.map((v,i)=>`<label class="book-sdg"><input type="checkbox" data-book-sdg="${i+1}" ${(p.sdgs||[]).some(x=>Number(x.goal)===i+1)?'checked':''}><span class="book-sdg-number">${i+1}</span><span>${esc(v)}</span></label>`).join('')}</div>${(p.sdgs||[]).map(s=>`<label class="book-field"><span>ความสอดคล้องกับ SDG ${Number(s.goal)}</span><textarea rows="2" data-book-sdg-description="${Number(s.goal)}">${esc(s.desc||'')}</textarea></label>`).join('')}<small class="text-muted">เมื่อเลือกเป้าหมายใหม่ ให้บันทึกเพื่อเพิ่มช่องอธิบายความสอดคล้อง</small>`;
  if(step[0]==='objectives')content=`${list('objectives','วัตถุประสงค์',p.objectives)}${list('kpis','ตัวชี้วัดและเกณฑ์สำเร็จ',p.kpis)}${list('participants','กลุ่มเป้าหมายและจำนวนผู้เข้าร่วม',p.participants)}${field('datePlace','วันเวลาและสถานที่ที่ใช้ในเล่ม',p.datePlace,{area:true,rows:2})}`;
  if(step[0]==='committee')content=`<div class="book-section-actions"><p class="text-muted">ปรับบทบาทในเล่มได้โดยไม่เปลี่ยนรายชื่อทีมในพื้นที่โครงการ</p><button type="button" class="btn secondary" data-action="proposal-pull" data-section="team">ดึงรายชื่อทีม</button></div>${rowTable('committee',p.committee,[['name','ชื่อ'],['role','หน้าที่']])}`;
  if(step[0]==='activities'){
    const blockOutline=(activity,activityIndex)=>{
      const rows=activity.imageRows||[];
      if(rows.length<2)return `<span class="text-muted">${rows.length} บล็อก</span>`;
      let tableNumber=0,photoNumber=0;
      return `<button type="button" class="btn secondary small" data-action="proposal-reorder-open" data-activity="${activityIndex}">จัดลำดับรูปและตาราง · ${rows.length}</button><dialog class="book-reorder-dialog" data-book-reorder-dialog="${activityIndex}" aria-labelledby="book-reorder-title-${activityIndex}"><div class="book-reorder-head"><div><h3 id="book-reorder-title-${activityIndex}">จัดลำดับรูปและตาราง</h3><p>${esc(activity.title||`กิจกรรมที่ ${activityIndex+1}`)} · ลากแถบจับเพื่อย้ายทั้งบล็อกพร้อมข้อความที่เขียนต่อ</p></div><button type="button" class="icon-button" data-action="proposal-reorder-cancel" aria-label="ปิดหน้าจัดลำดับ">×</button></div><ol class="book-reorder-list" data-book-reorder-list>${rows.map((row,index)=>{
        const isTable=row.kind==='table',number=isTable?++tableNumber:++photoNumber;
        const firstCell=isTable?row.cells?.[1]?.[0]||'':row.caption||'';
        const label=`${isTable?'ตารางงบ':'รูป'} ${number}${firstCell?' · '+firstCell:''}`;
        return `<li class="book-reorder-item" data-source-index="${index}"><span class="book-reorder-index" aria-hidden="true"></span><span class="book-reorder-label">${esc(label)}</span><button type="button" class="book-reorder-handle" aria-label="ลากย้าย ${esc(label)} ใช้ลูกศรขึ้นลงได้">☷ <span>ลากย้าย</span></button></li>`;
      }).join('')}</ol><p class="book-reorder-help">ใช้เมาส์หรือนิ้วลากที่ “ลากย้าย” · กดลูกศรขึ้น/ลงเมื่อโฟกัสปุ่มเพื่อจัดด้วยคีย์บอร์ด</p><div class="book-reorder-footer"><button type="button" class="btn secondary" data-action="proposal-reorder-cancel">ยกเลิก</button><button type="button" class="btn primary" data-action="proposal-reorder-save" data-activity="${activityIndex}">บันทึกลำดับ</button></div></dialog>`;
    };
    const photoRow=(activityIndex,rowIndex,row,rowCount)=>`<div class="book-photo-row" data-proposal-photo-row="${activityIndex}.${rowIndex}">
      <div class="book-photo-row-head"><label class="book-field"><span>แถวภาพที่ ${rowIndex+1}</span><select data-book-field="activityDetails.${activityIndex}.imageRows.${rowIndex}.columns"><option value="1" ${Number(row.columns)!==2?'selected':''}>1 ภาพเต็มแถว</option><option value="2" ${Number(row.columns)===2?'selected':''}>2 ภาพในแถวเดียว</option></select></label>
      <div class="book-photo-row-actions"><button type="button" class="text-link" data-action="proposal-remove-row" data-path="activityDetails.${activityIndex}.imageRows" data-index="${rowIndex}">ลบแถวภาพ</button></div></div>
      <div class="book-photo-slots">${[0,1].map(k=>`<label class="book-field book-photo-slot" ${k===1&&Number(row.columns)!==2?'hidden':''}><span>ภาพที่ ${k+1}</span><select data-book-field="activityDetails.${activityIndex}.imageRows.${rowIndex}.photos.${k}"><option value="">ยังไม่เลือกภาพ</option>${(data.bookPhotos||[]).filter(photo=>['image/jpeg','image/png'].includes(photo.mime)).map(photo=>`<option value="${esc(photo.id)}" ${row.photos?.[k]===photo.id?'selected':''}>${esc(photo.name)}</option>`).join('')}</select></label>`).join('')}</div>
      <label class="book-field book-photo-upload"><span>อัปโหลดภาพลงแถวนี้</span><input type="file" accept="image/jpeg,image/png" ${Number(row.columns)===2?'multiple':''} data-proposal-photo-upload="${activityIndex}.${rowIndex}"><small>JPEG หรือ PNG ไม่เกิน 8 MB ต่อภาพ · เก็บในคลังส่วนตัว</small></label>
      ${field(`activityDetails.${activityIndex}.imageRows.${rowIndex}.caption`,'คำบรรยายภาพ (ถ้ามี)',row.caption||'')}
      ${field(`activityDetails.${activityIndex}.imageRows.${rowIndex}.afterText`,'เขียนต่อหลังภาพนี้',row.afterText||'',{area:true,rows:3,placeholder:'ข้อความนี้จะปรากฏหลังภาพและก่อนแถวภาพถัดไป'})}</div>`;
    const tableRow=(activityIndex,rowIndex,row,tableNumber)=>`<div class="book-photo-row book-activity-table" data-activity-table="${activityIndex}.${rowIndex}">
      <div class="book-photo-row-head"><strong>ตารางงบที่ ${tableNumber}</strong><div class="book-photo-row-actions"><button type="button" class="btn compact" data-action="proposal-add-row" data-path="activityDetails.${activityIndex}.imageRows" data-block-kind="table" data-insert-after="${rowIndex}">+ ตารางต่อท้าย</button><button type="button" class="text-link" data-action="proposal-remove-row" data-path="activityDetails.${activityIndex}.imageRows" data-index="${rowIndex}">ลบตาราง</button></div></div>
      <label class="book-field"><span>วางตารางจาก Excel, Google Sheets หรือหน้าเว็บ</span><textarea rows="2" data-activity-table-paste="${activityIndex}.${rowIndex}" placeholder="คัดลอกตารางแล้ววางที่นี่ ระบบจะสร้างแถวและคอลัมน์ให้อัตโนมัติ"></textarea></label>
      <div class="book-table-scroll"><table class="book-activity-grid"><thead><tr>${row.cells[0].map((cell,column)=>`<th><input aria-label="หัวคอลัมน์ ${column+1}" maxlength="500" data-book-field="activityDetails.${activityIndex}.imageRows.${rowIndex}.cells.0.${column}" value="${esc(cell)}"></th>`).join('')}</tr></thead><tbody>${row.cells.slice(1).map((cells,index)=>`<tr>${cells.map((cell,column)=>`<td><input aria-label="แถว ${index+2} คอลัมน์ ${column+1}" maxlength="500" data-book-field="activityDetails.${activityIndex}.imageRows.${rowIndex}.cells.${index+1}.${column}" value="${esc(cell)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="book-activity-table-actions"><button type="button" class="btn compact" data-action="proposal-table-resize" data-axis="row" data-delta="1" data-activity="${activityIndex}" data-block="${rowIndex}">+ แถว</button><button type="button" class="btn compact" data-action="proposal-table-resize" data-axis="column" data-delta="1" data-activity="${activityIndex}" data-block="${rowIndex}">+ คอลัมน์</button><button type="button" class="btn compact" data-action="proposal-table-resize" data-axis="row" data-delta="-1" data-activity="${activityIndex}" data-block="${rowIndex}" ${row.cells.length<=1?'disabled':''}>− แถวท้าย</button><button type="button" class="btn compact" data-action="proposal-table-resize" data-axis="column" data-delta="-1" data-activity="${activityIndex}" data-block="${rowIndex}" ${row.cells[0].length<=2?'disabled':''}>− คอลัมน์ท้าย</button></div>
      ${field(`activityDetails.${activityIndex}.imageRows.${rowIndex}.afterText`,'เขียนต่อหลังตารางนี้',row.afterText||'',{area:true,rows:3})}</div>`;
    content=`<p class="text-muted">เขียนคำอธิบาย แล้วเพิ่มรูปหรือตารางงบตามลำดับที่ต้องการ วางตารางจากชีทเพื่อสร้างแถวและคอลัมน์อัตโนมัติ และเขียนต่อหลังแต่ละบล็อกได้</p>${field('activityIntro','ข้อความนำก่อนรายการกิจกรรม',p.activityIntro,{area:true,rows:2})}${p.activityDetails.map((activity,i)=>`<section class="book-day book-activity"><div class="book-day-tools"><strong>กิจกรรมที่ ${i+1}</strong><div><button type="button" class="btn compact" data-action="proposal-move-row" data-path="activityDetails" data-index="${i}" data-direction="-1" ${i===0?'disabled':''}>↑ ขึ้น</button><button type="button" class="btn compact" data-action="proposal-move-row" data-path="activityDetails" data-index="${i}" data-direction="1" ${i===p.activityDetails.length-1?'disabled':''}>↓ ลง</button><button type="button" class="btn compact danger" data-action="proposal-remove-row" data-path="activityDetails" data-index="${i}">ลบกิจกรรม</button></div></div>${field(`activityDetails.${i}.title`,'ชื่อกิจกรรมย่อย',activity.title)}${field(`activityDetails.${i}.description`,'คำอธิบายก่อนรูป/ตาราง',activity.description,{area:true,rows:5,placeholder:'ระบุว่าจะทำอะไร ที่ไหน และเพื่อใคร'})}<div class="book-activity-photo-heading"><strong>รูป ตาราง และข้อความต่อเนื่อง</strong><span>เปิดหน้าจัดลำดับแล้วลากย้ายได้</span></div>${blockOutline(activity,i)}${(activity.imageRows||[]).map((row,j)=>row.kind==='table'?tableRow(i,j,row,activity.imageRows.slice(0,j+1).filter(item=>item.kind==='table').length):photoRow(i,j,row,activity.imageRows.length)).join('')}<div class="book-activity-add"><button type="button" class="btn secondary small" data-action="proposal-add-row" data-path="activityDetails.${i}.imageRows" data-block-kind="photo">+ เพิ่มรูป</button><button type="button" class="btn secondary small" data-action="proposal-add-row" data-path="activityDetails.${i}.imageRows" data-block-kind="table">+ เพิ่มตารางงบ</button></div></section>`).join('')}<button type="button" class="btn secondary" data-action="proposal-add-row" data-path="activityDetails">+ เพิ่มกิจกรรมย่อย</button>`;
  }
  if(step[0]==='schedule')content=`${field('scheduleIntro','คำอธิบายกำหนดการ',p.scheduleIntro,{area:true,rows:2})}${p.schedule.map((day,i)=>`<section class="book-day"><div class="book-day-tools"><strong>วัน / ช่วงที่ ${i+1}</strong><button type="button" class="btn compact" data-action="proposal-move-row" data-path="schedule" data-index="${i}" data-direction="-1" ${i===0?'disabled':''}>↑ ขึ้น</button><button type="button" class="btn compact" data-action="proposal-move-row" data-path="schedule" data-index="${i}" data-direction="1" ${i===p.schedule.length-1?'disabled':''}>↓ ลง</button></div>${field(`schedule.${i}.title`,'วันที่หรือช่วงกิจกรรม',day.title)}${rowTable(`schedule.${i}.rows`,day.rows||[],[['time','เวลา'],['activity','กิจกรรม']])}<button type="button" class="text-link" data-action="proposal-remove-row" data-path="schedule" data-index="${i}">ลบวันนี้</button></section>`).join('')}${rowButtons('schedule')}<div class="book-section-actions"><h3>แผนปฏิบัติงาน</h3><button type="button" class="btn secondary small" data-action="proposal-pull" data-section="plan">ดึงจากงานทั้งหมด</button></div>${rowTable('plan',p.plan,[['date','ช่วงเวลา'],['activity','งาน'],['owner','ผู้รับผิดชอบ']])}<details class="book-day"><summary>แนวปฏิบัติการจัดงานอย่างยั่งยืน 25 ข้อ</summary><p class="text-muted">เลือกข้อที่ทีมวางแผนจะดำเนินการจริง ไม่ใช่การรับรองผล Low carbon</p><div class="book-check-grid">${sustainableItems.map((label,i)=>checkbox(`sustainable.${i}`,`${i+1}. ${label}`,p.sustainable?.[i])).join('')}</div></details>`;
  if(step[0]==='budget'){
    const summary=proposalBudgetSummary(p.budget),money=value=>value.toLocaleString('th-TH',{maximumFractionDigits:2})+' บาท';
    const splitFundingEditors=p.budget.categories.map((cat,i)=>`<section class="book-funding-split-category"><div class="book-funding-split-heading"><strong>${esc(cat.name||`หมวดที่ ${i+1}`)}</strong><span>ยอดหมวด <strong data-book-category-total="${i}">${money(summary.categories[i].total)}</strong></span></div>${(cat.fundingAllocations?.length?cat.fundingAllocations:[{source:cat.fundingSource||p.budget.sharedSource||'',amount:summary.categories[i].total}]).map((entry,j)=>`<div class="book-funding-allocation">${field(`budget.categories.${i}.fundingAllocations.${j}.source`,`แหล่งเงินที่ ${j+1}`,entry.source||'',{placeholder:'ชื่อกองทุนหรือแหล่งเงิน'})}${field(`budget.categories.${i}.fundingAllocations.${j}.amount`,'จำนวนเงิน (บาท)',entry.amount??'',{kind:'number'})}<button type="button" class="text-link" data-action="proposal-remove-row" data-path="budget.categories.${i}.fundingAllocations" data-index="${j}" ${j===0&&(cat.fundingAllocations?.length||1)===1?'disabled':''}>ลบ</button></div>`).join('')}<div class="book-funding-split-footer"><button type="button" class="btn secondary small" data-action="proposal-add-row" data-path="budget.categories.${i}.fundingAllocations">+ เพิ่มแหล่งเงินให้หมวดนี้</button><span class="book-funding-difference ${summary.categories[i].difference?'is-unbalanced':''}" data-book-funding-difference="${i}">${summary.categories[i].difference===0?'แยกยอดครบแล้ว':`คงเหลือต้องจัดสรร ${money(summary.categories[i].difference||summary.categories[i].total)}`}</span></div></section>`).join('');
    content=`<div data-book-budget><div class="book-section-actions"><div><h3>งบในเล่มโครงการ</h3><p class="text-muted">ปรับงบของเล่มได้โดยอิสระจากแดชบอร์ดงบหลัก</p></div><button type="button" class="btn secondary" data-action="proposal-add-row" data-path="budget.categories">+ เพิ่มหมวดงบ</button><button type="button" class="btn secondary" data-action="proposal-pull" data-section="budget">ดึงรายการงบในเว็บ</button><button type="button" class="btn secondary" data-action="proposal-budget-import">นำเข้า Excel</button><input type="file" id="proposal-budget-file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div>
    <div class="book-budget-total"><span>งบประมาณรวมทั้งโครงการ</span><strong data-book-budget-total>${money(summary.total)}</strong></div>
    <label class="book-field"><span>วิธีแบ่งแหล่งเงินในเล่ม</span><select data-book-field="budget.fundingMode"><option value="shared" ${p.budget.fundingMode==='shared'?'selected':''}>ทุกหมวดเบิกจากแหล่งเดียวกัน</option><option value="category" ${p.budget.fundingMode==='category'?'selected':''}>แต่ละหมวดเลือกแหล่งเงินเอง</option><option value="split" ${p.budget.fundingMode==='split'?'selected':''}>หนึ่งหมวดแบ่งเบิกหลายแหล่ง</option></select></label>
    <div class="book-funding-split" data-funding-split ${p.budget.fundingMode!=='split'?'hidden':''}><div class="book-funding-panel-heading"><h3>ระบุยอดเบิกจากแต่ละแหล่ง</h3><p>เลือกหมวดด้านล่าง แล้วแบ่งยอดจากสองแหล่งหรือมากกว่าได้ทันที ยอดของแต่ละหมวดต้องรวมตรงกับยอดหมวด</p></div>${splitFundingEditors}</div>
    <p class="text-muted">เลือก “ยอดตรงพร้อมหัวข้อย่อย” หากเอกสารต้นทางมีเพียงยอดเงินแต่ละบรรทัด ไม่จำเป็นต้องกรอกจำนวนหรือหน่วย หัวข้อย่อยไม่ถูกนับเป็นเงิน</p>
    ${p.budget.categories.map((cat,i)=>`<section class="book-day">${field(`budget.categories.${i}.name`,'หมวดงบประมาณ',cat.name)}<label class="book-field"><span>รูปแบบรายการของหมวดนี้</span><select data-book-field="budget.categories.${i}.type"><option value="lump" ${cat.type==='lump'?'selected':''}>ยอดตรงพร้อมหัวข้อย่อย</option><option value="items" ${cat.type!=='lump'?'selected':''}>จำนวน × ราคาต่อหน่วย</option></select><small>เปลี่ยนรูปแบบแล้วกดบันทึกเพื่อเปิดช่องที่ตรงกับรูปแบบใหม่</small></label><p>รวมหมวดนี้ <strong data-book-category-total="${i}">${money(summary.categories[i].total)}</strong></p>${cat.type==='lump'?lumpTable(i,cat.rows||[]):rowTable(`budget.categories.${i}.rows`,cat.rows||[],[['item','รายการ'],['qty','จำนวน','number'],['unit','หน่วย'],['unitPrice','ราคา/หน่วย','number'],['total','รวมรายการ','number']])}<div data-funding-category ${p.budget.fundingMode!=='category'?'hidden':''}>${field(`budget.categories.${i}.fundingSource`,'หมวดนี้เบิกจาก',cat.fundingSource||'',{placeholder:'เช่น กองทุนกิจกรรมนักศึกษา / ผู้สนับสนุน'})}</div><button type="button" class="text-link" data-action="proposal-remove-row" data-path="budget.categories" data-index="${i}">ลบหมวดนี้</button></section>`).join('')}${rowButtons('budget.categories')}
    <section class="book-day"><h3>แหล่งที่มาของงบประมาณ</h3><p>ยอดรวม <strong data-book-budget-total>${money(summary.total)}</strong></p>
    <div data-funding-shared ${p.budget.fundingMode!=='shared'?'hidden':''}>${field('budget.sharedSource','ทุกหมวดเบิกจาก',p.budget.sharedSource||'',{placeholder:'ชื่อกองทุนหรือแหล่งเงิน'})}</div><p class="book-funding-warning" data-book-funding-warning ${p.budget.fundingMode!=='split'||!summary.fundingIssues.length?'hidden':''}>${esc(summary.fundingIssues.join(' · '))}</p><div class="book-funding-summary" data-book-funding-summary>${summary.sources.map(source=>`<div><span>${esc(source.name)}</span><strong>${money(source.total)}</strong></div>`).join('')}</div>${list('budget.sources','รายละเอียดเพิ่มเติมของแหล่งเงิน',p.budget.sources)}${checkbox('budget.averagingNote','ระบุหมายเหตุถัวเฉลี่ยงบประมาณ',p.budget.averagingNote)}</section></div>`;
  }
  if(step[0]==='closing')content=`${list('problems','ปัญหาที่คาดว่าจะพบ',p.problems)}${list('solutions','แนวทางป้องกันและแก้ไข',p.solutions)}${list('expected','ผลที่คาดว่าจะได้รับ',p.expected)}${list('evaluation','วิธีประเมินผล รวม SROI และ Low carbon',p.evaluation)}<h3>ผู้ลงนามรับผิดชอบ</h3>${rowTable('signers',p.signers,[['name','ชื่อ'],['line1','ตำแหน่ง'],['line2','บทบาทลงนาม']])}<h3>อาจารย์ที่ปรึกษาลงนาม</h3>${rowTable('advisorSigners',p.advisorSigners,[['name','ชื่อ'],['line1','ตำแหน่ง'],['line2','บรรทัดเพิ่มเติม']])}`;
  if(step[0]==='generate')content=`<p class="text-muted">ตรวจหัวข้อที่ยังไม่ครบ กดชื่อหัวข้อเพื่อกลับไปเติมข้อมูล แล้วเปิดตัวอย่างฉบับจริงก่อนส่งลงนาม</p><div class="book-checklist">${proposalChecks(p).map(([label,done,section])=>`<div><span class="pill ${done?'green':'amber'}">${done?'มีข้อมูล':'รอเติม'}</span><button type="button" class="book-check-link" data-action="proposal-step" data-step="${section}">${esc(label)} ↗</button></div>`).join('')}</div><p class="text-muted">เล่มนี้มี ${(p.budget?.categories||[]).length} หมวดงบและ ${(p.budget?.categories||[]).reduce((sum,cat)=>sum+(cat.rows||[]).filter(row=>row.item?.trim()).length,0)} รายการ · งบในเล่มแยกจากงบหลักในเว็บ</p>${h.embeddedSigning?'':`<div class="book-export-actions"><button type="button" class="btn primary" data-action="proposal-docx">${h.icon?h.icon('download'):''} สร้างเล่ม Word</button><button type="button" class="btn secondary" data-action="proposal-pdf">ดูตัวอย่าง / บันทึก PDF</button><a class="btn secondary" href="#signing" data-sign-book="proposal">หน้าลงนามและอนุมัติ</a><button type="button" class="btn secondary" data-action="proposal-export">ส่งออกแบบร่าง JSON</button></div>`}<p class="text-muted">เล่มสรุปผลเชื่อมจากเล่มเสนอโครงการได้ในเมนูเล่มสรุปโครงการ</p>`;
  const checks=proposalChecks(p), ready=checks.filter(x=>x[1]).length;
  return `<div class="proposal-studio"><div class="page-heading"><div><div class="eyebrow">PROJECT BOOK</div><h1>เล่มโครงการ</h1><p>ข้อมูลจากทีม สู่เล่มที่พร้อมตรวจทาน</p></div><div class="book-top-actions"><span class="pill blue">แบบร่าง · ${ready}/${checks.length} หัวข้อ</span><button class="btn secondary" type="button" data-action="proposal-pdf">ดูตัวอย่างเล่ม</button><button class="btn secondary" type="button" data-action="proposal-export">สำรอง JSON</button><button class="btn secondary" type="button" data-action="proposal-reload">โหลดฉบับล่าสุด</button><button class="btn secondary" type="button" data-action="proposal-import">นำเข้า JSON</button><input type="file" id="proposal-import-file" accept=".json,application/json" hidden></div></div><div class="book-workspace">${renderBookStepbar(proposalSteps,step[0],'proposal-step','ขั้นตอนเล่มโครงการ')}<section class="panel book-editor"><div class="book-editor-heading"><div><small>ขั้นที่ ${index+1} จาก ${proposalSteps.length}</small><h2>${step[1]}</h2></div><span class="text-muted">${record?'บันทึกออนไลน์ · v'+record.version:'ยังไม่มีการบันทึก'}</span></div><form id="proposal-form" data-step="${step[0]}">${content}<div class="book-footer"><button type="button" class="btn secondary" data-action="proposal-step" data-step="${proposalSteps[Math.max(0,index-1)][0]}" ${index===0?'disabled':''}>ย้อนกลับ</button><button type="submit" class="btn secondary">บันทึกแบบร่าง</button>${index<proposalSteps.length-1?`<button type="button" class="btn primary" data-action="proposal-step" data-step="${proposalSteps[index+1][0]}">ถัดไป</button>`:''}</div></form></section></div></div>`;
}
