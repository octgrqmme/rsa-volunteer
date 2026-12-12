import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultProposal, proposalPayload, proposalSteps, proposalPhotoIds, renderProposal, collectProposal, editProposalRows, moveProposalRow, reorderProposalRows, mergeWorkspaceProposal, proposalBudgetSummary, budgetLumpGroups, updateProposalBudgetSummary, parsePastedActivityTable, resizeActivityTable } from '../public/proposal.js';
import { validateProposal, generateProposal } from '../book-export.mjs';
import JSZip from 'jszip';
import { resolve } from 'node:path';

test('empty backend singleton uses the owner-confirmed dates and budget source', () => {
  const p=proposalPayload({payloadJson:'{}'});
  assert.match(p.titleLines[0], /ครั้งที่ 46/);
  assert.equal(p._rsa.dateConfirmed,true);
  assert.match(p.datePlace,/28 ตุลาคม–3 พฤศจิกายน 2569/);
  assert.match(p._rsa.budgetSource,/งบรายการหลักในเว็บ/);
  assert.deepEqual(p.budget.categories,[]);
  assert.throws(()=>proposalPayload({payloadJson:'{"not_a_proposal":true}'}),/อ่านแบบร่าง/);
  assert.throws(()=>proposalPayload({payloadJson:'not json'}),/อ่านแบบร่าง/);
});

test('all 12 proposal sections render and source text is escaped', () => {
  const p=defaultProposal(); p.titleLines[0]='<img src=x onerror=alert(1)>';
  const data={bookDrafts:[{id:'rsa-proposal',payloadJson:JSON.stringify(p),version:3}]};
  for(const [id] of proposalSteps) assert.match(renderProposal(data,id),/id="proposal-form"/);
  const html=renderProposal(data,'title');
  assert(!html.includes('<img src=x'));
  assert(html.includes('&lt;img'));
  assert.equal(proposalSteps.length,12);
});

test('activity details editor supports editable prose and one- or two-photo rows',()=>{
  const p=defaultProposal();
  p.activityDetails[0].description='ขุดลอกรางระบายน้ำและปรับพื้นที่';
  p.activityDetails[0].imageRows=[{columns:1,photos:['photo-a',''],caption:'ภาพเดี่ยว'},{columns:2,photos:['photo-b','photo-c'],caption:'ภาพคู่'}];
  assert.deepEqual(proposalPhotoIds(p),['photo-a','photo-b','photo-c']);
  const html=renderProposal({bookDrafts:[{id:'rsa-proposal',payloadJson:JSON.stringify(p)}],bookPhotos:[{id:'photo-a',name:'ก่อนทำงาน.jpg',mime:'image/jpeg'},{id:'photo-b',name:'หลังทำงาน.png',mime:'image/png'},{id:'photo-c',name:'WEBP.webp',mime:'image/webp'}]},'activities');
  assert.match(html,/รายละเอียดกิจกรรม/);
  assert.match(html,/ขุดลอกรางระบายน้ำและปรับพื้นที่/);
  assert.match(html,/1 ภาพเต็มแถว/);
  assert.match(html,/2 ภาพในแถวเดียว/);
  assert.match(html,/ก่อนทำงาน.jpg/);
  assert.doesNotMatch(html,/WEBP.webp/);
  assert.match(html,/data-proposal-photo-upload="0.0"/);
});

test('activity photo rows allow prose to continue between images and can be reordered',()=>{
  const p=defaultProposal();
  p.activityDetails[0].imageRows=[
    {columns:1,photos:['photo-a',''],caption:'',afterText:'ข้อความหลังภาพแรก'},
    {columns:2,photos:['photo-b','photo-c'],caption:'',afterText:'ข้อความหลังภาพคู่'}
  ];
  const html=renderProposal({bookDrafts:[{payloadJson:JSON.stringify(p)}]},'activities');
  assert.match(html,/data-book-field="activityDetails\.0\.imageRows\.0\.afterText"/);
  assert.match(html,/เขียนต่อหลังภาพนี้/);
  assert.match(html,/data-action="proposal-reorder-open"/);
  assert.match(html,/data-book-reorder-dialog="0"/);
  assert.match(html,/class="book-reorder-handle"/);
  const moved=moveProposalRow(p,'activityDetails.0.imageRows',1,-1);
  assert.equal(moved.activityDetails[0].imageRows[0].afterText,'ข้อความหลังภาพคู่');
  assert.equal(p.activityDetails[0].imageRows[0].afterText,'ข้อความหลังภาพแรก');
  assert.equal(editProposalRows(p,'activityDetails.0.imageRows').activityDetails[0].imageRows[2].afterText,'');
  const form={querySelectorAll:selector=>selector==='[data-book-field]'?[{type:'textarea',value:'ข้อความที่แก้ไขหลังภาพ',dataset:{bookField:'activityDetails.0.imageRows.0.afterText'}}]:[],querySelector:()=>null};
  assert.equal(collectProposal(form,p).activityDetails[0].imageRows[0].afterText,'ข้อความที่แก้ไขหลังภาพ');
  const legacy=defaultProposal();legacy.activityDetails[0].imageRows=[{columns:1,photos:['photo-a',''],caption:''}];
  assert.doesNotThrow(()=>proposalPayload({payloadJson:JSON.stringify(legacy)}));
});

test('pasted activity budget table detects rows and columns while keeping its place among photos',()=>{
  const pasted='รายการ\tจำนวน\tราคาต่อหน่วย\tรวม\nปูนซีเมนต์\t3 กระสอบ\t170 บาท\t510 บาท\nรวมส่วนงาน\t\t\t510 บาท';
  const cells=parsePastedActivityTable(pasted);
  assert.equal(cells.length,3);
  assert.equal(cells[0].length,4);
  assert.equal(cells[1][0],'ปูนซีเมนต์');
  assert.equal(cells[2][3],'510 บาท');
  assert.deepEqual(parsePastedActivityTable('รายการ,จำนวน\n"สี, ฟ้า",2'),[['รายการ','จำนวน'],['สี, ฟ้า','2']]);
  assert.throws(()=>parsePastedActivityTable('ไม่มีตาราง'),/อย่างน้อย 2 คอลัมน์/);
  let p=defaultProposal();
  p.activityDetails[0].imageRows=[{columns:1,photos:['photo-a',''],caption:'ก่อนตาราง'}];
  p=editProposalRows(p,'activityDetails.0.imageRows',null,'table');
  p.activityDetails[0].imageRows[1].cells=cells;
  p.activityDetails[0].imageRows[1].afterText='ข้อความหลังตาราง';
  p=editProposalRows(p,'activityDetails.0.imageRows');
  assert.deepEqual(proposalPhotoIds(p),['photo-a']);
  assert.doesNotThrow(()=>proposalPayload({payloadJson:JSON.stringify(p)}));
  const html=renderProposal({bookDrafts:[{payloadJson:JSON.stringify(p)}]},'activities');
  assert.match(html,/data-activity-table-paste="0.1"/);
  assert.match(html,/data-book-field="activityDetails\.0\.imageRows\.1\.cells\.1\.0"/);
  assert.match(html,/\+ เพิ่มรูป/);
  assert.match(html,/\+ เพิ่มตารางงบ/);
  assert(html.indexOf('ก่อนตาราง')<html.indexOf('data-activity-table-paste="0.1"'));
  assert(html.indexOf('data-activity-table-paste="0.1"')<html.indexOf('data-proposal-photo-upload="0.2"'));
  assert.equal(resizeActivityTable(p,0,1,'row',1).activityDetails[0].imageRows[1].cells.length,4);
  assert.equal(resizeActivityTable(p,0,1,'column',1).activityDetails[0].imageRows[1].cells[0].length,5);
  assert.equal(p.activityDetails[0].imageRows[1].cells.length,3);
});

test('second activity table can be inserted immediately after the first and blocks move directly',()=>{
  let p=defaultProposal();
  p.activityDetails[0].imageRows=[
    {kind:'table',cells:[['รายการ','รวม'],['โต๊ะ','500']],afterText:'หมายเหตุของตารางแรก'},
    {columns:1,photos:['photo-a',''],caption:'ภาพกลาง'},
    {kind:'table',cells:[['รายการ','รวม'],['เก้าอี้','300']],afterText:''}
  ];
  p=editProposalRows(p,'activityDetails.0.imageRows',null,'table',0);
  assert.equal(p.activityDetails[0].imageRows[1].kind,'table');
  assert.equal(p.activityDetails[0].imageRows[2].caption,'ภาพกลาง');
  assert.equal(p.activityDetails[0].imageRows[0].afterText,'หมายเหตุของตารางแรก');
  const moved=reorderProposalRows(p,'activityDetails.0.imageRows',[3,0,1,2]);
  assert.equal(moved.activityDetails[0].imageRows[0].cells[1][0],'เก้าอี้');
  assert.equal(moved.activityDetails[0].imageRows[1].afterText,'หมายเหตุของตารางแรก');
  assert.equal(p.activityDetails[0].imageRows[3].cells[1][0],'เก้าอี้');
  const html=renderProposal({bookDrafts:[{payloadJson:JSON.stringify(p)}]},'activities');
  assert.match(html,/\+ ตารางต่อท้าย/);
  assert.match(html,/ตารางงบที่ 2/);
  assert.match(html,/จัดลำดับรูปและตาราง/);
  assert.match(html,/data-source-index="3"/);
});

test('reorder popup handles long mixed blocks as one saved permutation',()=>{
  const p=defaultProposal();
  p.activityDetails[0].imageRows=Array.from({length:12},(_,i)=>i%2
    ? {kind:'table',cells:[['รายการ','รวม'],[`รายการ ${i}`,String(i)]],afterText:`หมายเหตุ ${i}`}
    : {columns:1,photos:['',''],caption:`ภาพ ${i}`,afterText:`ข้อความ ${i}`});
  const html=renderProposal({bookDrafts:[{payloadJson:JSON.stringify(p)}]},'activities');
  assert.match(html,/จัดลำดับรูปและตาราง · 12/);
  assert.equal((html.match(/data-source-index="\d+"/g)||[]).length,12);
  const order=[11,...Array.from({length:11},(_,i)=>i)];
  const next=reorderProposalRows(p,'activityDetails.0.imageRows',order);
  assert.equal(next.activityDetails[0].imageRows[0].afterText,'หมายเหตุ 11');
  assert.equal(next.activityDetails[0].imageRows[1].afterText,'ข้อความ 0');
  assert.equal(p.activityDetails[0].imageRows[11].afterText,'หมายเหตุ 11');
  assert.throws(()=>reorderProposalRows(p,'activityDetails.0.imageRows',[0,0]),/ลำดับ/);
});

test('Word export keeps activity photo, table and following prose in order',async()=>{
  const p=defaultProposal();
  p.activityDetails=[{title:'แปลงผัก',description:'เตรียมพื้นที่',imageRows:[
    {columns:1,photos:['photo-a',''],caption:'ภาพพื้นที่'},
    {kind:'table',cells:[['รายการ','จำนวน','ราคา','รวม'],['ปูนซีเมนต์','3','170','510'],['รวมส่วนงาน','','','510']],afterText:'โรงเรียนดูแลต่อ'}
  ]}];
  const asset=resolve('lib/proposal-studio/assets/psu/psu-logo-header.png');
  const zip=await JSZip.loadAsync(await generateProposal(p,[asset]));
  const xml=await zip.file('word/document.xml').async('string');
  const positions=[];
  for(const part of ['เตรียมพื้นที่','<w:drawing>','ภาพพื้นที่','ปูนซีเมนต์','รวมส่วนงาน','โรงเรียนดูแลต่อ'])positions.push(xml.indexOf(part,(positions.at(-1)??-1)+1));
  assert(positions.every(position=>position>=0),`missing content: ${positions}`);
  assert(positions.every((position,index)=>index===0||position>positions[index-1]),`wrong order: ${positions}`);
  assert.match(xml,/<w:tblHeader\/>/);
  assert.match(xml,/w:fill="EAF0F8"/);
});

test('Thai distribution is limited to long prose rather than short notes or headings',async()=>{
  const p=defaultProposal();
  const long='ร่วมกับโรงเรียนกำหนดพื้นที่ที่ปลอดภัยและดูแลได้ต่อเนื่องหลังจบโครงการ จัดเตรียมโครงสร้าง อุปกรณ์ และพื้นที่สาธิตสำหรับนักเรียน เพื่อใช้จัดกิจกรรมเรียนรู้นอกห้องเรียนตลอดปีการศึกษา';
  p.activityDetails=[{title:'กิจกรรมบำเพ็ญประโยชน์',description:long,imageRows:[{kind:'table',cells:[['รายการ','รวม'],['วัสดุ','500']],afterText:'โรงเรียนดูแลต่อ'}]}];
  const zip=await JSZip.loadAsync(await generateProposal(p));
  const xml=await zip.file('word/document.xml').async('string');
  const paragraphs=[...xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)].map(match=>match[0]);
  const paragraphWith=text=>paragraphs.find(paragraph=>paragraph.includes(text));
  assert.match(paragraphWith(long),/<w:jc w:val="thaiDistribute"\/>/);
  assert.doesNotMatch(paragraphWith('โรงเรียนดูแลต่อ'),/<w:jc w:val="thaiDistribute"\/>/);
  assert.doesNotMatch(paragraphWith('กิจกรรมบำเพ็ญประโยชน์'),/<w:jc w:val="thaiDistribute"\/>/);
});

test('editing one step preserves hidden fields, imported totals and unknown source extras', () => {
  const p=defaultProposal(); p.sourceCustom={kept:'yes'};
  p.budget.categories=[{name:'test',rows:[{item:'row',qty:2,unitPrice:10,total:35}]}];
  const controls=[{type:'textarea',value:'ข้อหนึ่ง\nข้อสอง',dataset:{bookField:'objectives',kind:'lines'}}];
  const form={querySelectorAll:()=>controls,querySelector:()=>null};
  const next=collectProposal(form,p);
  assert.deepEqual(next.objectives,['ข้อหนึ่ง','ข้อสอง']);
  assert.equal(next.budget.categories[0].rows[0].total,35);
  assert.deepEqual(next.sourceCustom,{kept:'yes'});
  assert.deepEqual(p.objectives,['']);
});

test('row actions are immutable and reject prototype paths', () => {
  const p=defaultProposal(); const added=editProposalRows(p,'committee');
  assert.equal(added.committee.length,2); assert.equal(p.committee.length,1);
  assert.equal(editProposalRows(added,'committee',0).committee.length,1);
  assert.throws(()=>editProposalRows(p,'__proto__.polluted'));
  assert.equal({}.polluted,undefined);
});

test('SDG descriptions keep stable goal identities after unchecking an earlier goal', () => {
  const p=defaultProposal(); p.sdgs=[{goal:4,desc:'education'},{goal:13,desc:'climate'}];
  const descriptions=[{dataset:{bookSdgDescription:'4'},value:'education'},{dataset:{bookSdgDescription:'13'},value:'climate revised'}];
  const form={querySelector:selector=>selector==='[data-book-sdg]'?{}:null,querySelectorAll:selector=>selector==='[data-book-sdg-description]'?descriptions:selector==='[data-book-sdg]:checked'?[{dataset:{bookSdg:'13'}}]:[]};
  const first=collectProposal(form,p);
  const next=collectProposal(form,first);
  assert.deepEqual(first.sdgs,[{goal:13,desc:'climate revised'}]);
  assert.deepEqual(next.sdgs,[{goal:13,desc:'climate revised'}]);
  const html=renderProposal({bookDrafts:[{id:'rsa-proposal',payloadJson:JSON.stringify(p)}]},'sdg');
  assert.match(html,/data-book-sdg-description="13"/);
  assert(!html.includes('data-book-field="sdgs.1.desc"'));
});

test('JSON backup and reload actions are accessible on every wizard step', () => {
  for(const [id] of proposalSteps){const html=renderProposal({bookDrafts:[]},id);assert.match(html,/data-action="proposal-export"/);assert.match(html,/data-action="proposal-reload"/);}
});

test('workspace pull copies current budget rows while keeping the budget source generic', () => {
  const p=defaultProposal(); const state={budget:[{title:'วัสดุ',planned:500,quantity:2,unitPrice:200,category:'ก่อสร้าง'},{title:'ยกเลิก',planned:40,status:'ยกเลิก'}]};
  const next=mergeWorkspaceProposal(p,state,'budget');
  assert.equal(next.budget.categories[0].rows.length,1);
  assert.equal(next.budget.categories[0].rows[0].total,500);
  assert.equal(next.budget.categories[0].type,'items');
  assert.equal(next.budget.categories[0].rows[0].qty,2);
  assert.equal(next.budget.categories[0].rows[0].unitPrice,200);
  assert.match(next._rsa.budgetSource,/งบรายการหลักในเว็บ/);
  assert.equal(p.budget.categories.length,0);
});

test('budget pull chooses layout per category and preserves an explicit layout choice',()=>{
  const p=defaultProposal();
  p.budget.categories=[{name:'กิจกรรม',type:'lump',formatPinned:true,rows:[]}];
  const next=mergeWorkspaceProposal(p,{budget:[
    {title:'สี',category:'วัสดุ',quantity:2,unit:'ถัง',unitPrice:100,planned:200},
    {title:'ค่าเดินทาง',category:'เดินทาง',subgroup:'รถขาไป',planned:500},
    {title:'ค่าอาหาร',category:'กิจกรรม',quantity:3,unit:'มื้อ',unitPrice:40,planned:120},
  ]},'budget');
  assert.equal(next.budget.categories.find(x=>x.name==='วัสดุ').type,'items');
  assert.equal(next.budget.categories.find(x=>x.name==='เดินทาง').type,'lump');
  assert.equal(next.budget.categories.find(x=>x.name==='กิจกรรม').type,'lump');
});

test('older flattened workspace rows regain six-column layout without changing special subgroups',()=>{
  const p=defaultProposal();p._rsa.budgetImportedAt='2026-10-14T00:00:00Z';
  p.budget.categories=[
    {name:'วัสดุ',type:'lump',rows:[{item:'เกรียงฉาบ (5 อัน × 50 บาท)',total:250}]},
    {name:'น้ำมัน',type:'lump',rows:[{item:'รถขาไป',isHeader:true},{item:'น้ำมัน',total:2000}]},
  ];
  const next=proposalPayload({payloadJson:JSON.stringify(p)});
  assert.equal(next.budget.categories[0].type,'items');
  assert.deepEqual(next.budget.categories[0].rows[0],{item:'เกรียงฉาบ',qty:'5',unit:'อัน',unitPrice:'50',total:250});
  assert.equal(next.budget.categories[1].type,'lump');
  assert.equal(p.budget.categories[0].type,'lump');
});

test('Word input rejects oversized payloads, XML controls and unsafe prototype keys', () => {
  const p=defaultProposal();
  assert.doesNotThrow(()=>validateProposal(p));
  assert.throws(()=>validateProposal({...p,goal:'x'.repeat(100001)}),/100 KB/);
  assert.throws(()=>validateProposal({...p,goal:'bad\x00value'}),/อักขระ/);
  assert.throws(()=>validateProposal(JSON.parse('{"titleLines":["x"],"__proto__":{"evil":true}}')),/ชื่อช่อง/);
});

test('actual reused generator creates DOCX ZIP bytes without optional packages', async () => {
  const result=await generateProposal(defaultProposal());
  assert.equal(result.subarray(0,2).toString(),'PK');
  assert(result.length>5000);
});

test('cover competency item 5 keeps the complete Thai word และ in Word', async () => {
  const zip=await JSZip.loadAsync(await generateProposal(defaultProposal()));
  const xml=await zip.file('word/document.xml').async('string');
  assert.match(xml,/กิจกรรมเสริมสร้างการพัฒนาทักษะภาษาต่างประเทศและสมรรถนะสากล/);
  assert.doesNotMatch(xml,/ภาษาต่างประเทศละสมรรถนะสากล/);
});

test('Word export places activity descriptions with one-photo and two-photo rows',async()=>{
  const p=defaultProposal();
  p.activityDetails=[{title:'กิจกรรมทดลอง',description:'รายละเอียดที่ตรวจในเล่ม',imageRows:[
    {columns:1,photos:['photo-a',''],caption:'คำบรรยายเดี่ยว'},
    {columns:2,photos:['photo-b','photo-c'],caption:'คำบรรยายคู่'}
  ]}];
  const asset=resolve('lib/proposal-studio/assets/psu/psu-logo-header.png');
  const zip=await JSZip.loadAsync(await generateProposal(p,[asset,asset,asset]));
  const xml=await zip.file('word/document.xml').async('string');
  assert.match(xml,/รายละเอียดการจัดกิจกรรม/);
  assert.match(xml,/รายละเอียดที่ตรวจในเล่ม/);
  assert.match(xml,/คำบรรยายเดี่ยว/);
  assert.match(xml,/คำบรรยายคู่/);
  assert.equal((xml.match(/<w:drawing>/g)||[]).length>=3,true);
  assert(zip.file('word/media/activity-1-0-0.png'));
  assert(zip.file('word/media/activity-1-1-0.png'));
  assert(zip.file('word/media/activity-1-1-1.png'));
});

test('Word export preserves text image text image text order within one activity',async()=>{
  const p=defaultProposal();
  p.activityDetails=[{title:'กิจกรรมต่อเนื่อง',description:'ก่อนภาพแรก',imageRows:[
    {columns:1,photos:['photo-a',''],caption:'คำบรรยายแรก',afterText:'ข้อความคั่นภาพ\nอีกย่อหน้า'},
    {columns:2,photos:['photo-b','photo-c'],caption:'คำบรรยายคู่',afterText:'ข้อความปิดกิจกรรม'}
  ]}];
  const asset=resolve('lib/proposal-studio/assets/psu/psu-logo-header.png');
  const zip=await JSZip.loadAsync(await generateProposal(p,[asset,asset,asset]));
  const xml=await zip.file('word/document.xml').async('string');
  const before=xml.indexOf('ก่อนภาพแรก');
  const firstImage=xml.indexOf('<w:drawing>',before);
  const firstCaption=xml.indexOf('คำบรรยายแรก',firstImage);
  const middle=xml.indexOf('ข้อความคั่นภาพ',firstCaption);
  const nextParagraph=xml.indexOf('อีกย่อหน้า',middle);
  const secondImage=xml.indexOf('<w:drawing>',nextParagraph);
  const thirdImage=xml.indexOf('<w:drawing>',secondImage+1);
  const secondCaption=xml.indexOf('คำบรรยายคู่',thirdImage);
  const ending=xml.indexOf('ข้อความปิดกิจกรรม',secondCaption);
  const positions=[before,firstImage,firstCaption,middle,nextParagraph,secondImage,thirdImage,secondCaption,ending];
  assert(positions.every(position=>position>=0),`missing content: ${positions}`);
  assert(positions.every((position,index)=>index===0||position>positions[index-1]),`wrong order: ${positions}`);
});

test('book funding totals preserve explicit zero and allocate whole categories without changing amounts',()=>{
  const budget={fundingMode:'category',sharedSource:'กองทุนกลาง',categories:[
    {name:'ครัว',fundingSource:'กองทุนกลาง',rows:[{qty:3,unitPrice:100,total:350},{qty:2,unitPrice:500,total:0}]},
    {name:'บำเพ็ญ',fundingSource:'ผู้สนับสนุน',rows:[{qty:4,unitPrice:50,total:''}]}
  ]};
  assert.deepEqual(proposalBudgetSummary(budget).sources,[{name:'กองทุนกลาง',total:350},{name:'ผู้สนับสนุน',total:200}]);
  assert.deepEqual(proposalBudgetSummary({...budget,fundingMode:'shared'}).sources,[{name:'กองทุนกลาง',total:550}]);
  assert.equal(budget.categories[0].rows[0].total,350);
});

test('one budget category can split its exact total across two funding sources',async()=>{
  const payload=defaultProposal();
  payload.budget={fundingMode:'split',sharedSource:'',sources:[],categories:[
    {name:'อาหาร สวัสดิการ และพยาบาล',type:'items',rows:[{item:'อาหาร',total:89690}],fundingAllocations:[
      {source:'เงินรายได้คณะวิทยาศาสตร์',amount:39690},
      {source:'เงินมหาวิทยาลัย',amount:50000}
    ]}
  ]};
  const summary=proposalBudgetSummary(payload.budget);
  assert.equal(summary.total,89690);
  assert.deepEqual(summary.sources,[{name:'เงินรายได้คณะวิทยาศาสตร์',total:39690},{name:'เงินมหาวิทยาลัย',total:50000}]);
  assert.deepEqual(summary.fundingIssues,[]);
  const html=renderProposal({bookDrafts:[{id:'rsa-proposal',payloadJson:JSON.stringify(payload)}]},'budget');
  assert.match(html,/หนึ่งหมวดแบ่งเบิกหลายแหล่ง/);
  assert.match(html,/data-book-field="budget\.categories\.0\.fundingAllocations\.1\.amount"/);
  assert.ok(html.indexOf('ระบุยอดเบิกจากแต่ละแหล่ง')<html.indexOf('data-book-field="budget.categories.0.rows.0.item"'),'allocation editor must be visible before long item tables');
  assert.equal((html.match(/data-book-field="budget\.categories\.0\.fundingAllocations\.1\.amount"/g)||[]).length,1,'allocation inputs must not be duplicated');
  const xml=(await JSZip.loadAsync(await generateProposal(payload))).file('word/document.xml');
  const document=await xml.async('string');
  assert.match(document,/เบิกจากเงินรายได้คณะวิทยาศาสตร์/);
  assert.match(document,/เบิกจากเงินมหาวิทยาลัย/);
  assert.match(document,/39,690 บาท/);
  assert.match(document,/50,000 บาท/);
  assert.match(document,/งบประมาณรวมทั้งโครงการ 89,690 บาท/);
  const wrong=structuredClone(payload);wrong.budget.categories[0].fundingAllocations[1].amount=49000;
  assert.match(proposalBudgetSummary(wrong.budget).fundingIssues[0],/ไม่ตรงกับยอดหมวด/);
  await assert.rejects(generateProposal(wrong),/ไม่ตรงกับยอดหมวด/);
});

test('book budget shows calculated row totals live, keeps manual totals and can add categories',()=>{
  const payload=defaultProposal();payload.budget.categories=[{name:'วัสดุ',rows:[{item:'สี',qty:2,unitPrice:100,total:''}]}];
  const html=renderProposal({bookDrafts:[{id:'rsa-proposal',payloadJson:JSON.stringify(payload)}]},'budget');
  assert.match(html,/\+ เพิ่มหมวดงบ/);
  assert.match(html,/data-book-field="budget\.categories\.0\.rows\.0\.total" data-book-auto-total data-auto-total="true"[^>]*value="200"/);
  const base='budget.categories.0.rows.0';
  const qty={type:'number',value:'2',dataset:{kind:'number',bookField:base+'.qty'}};
  const price={type:'number',value:'100',dataset:{kind:'number',bookField:base+'.unitPrice'}};
  const total={type:'number',value:'200',dataset:{kind:'number',bookField:base+'.total',autoTotal:'true'}};
  const changedRow={querySelectorAll:selector=>selector==='[data-book-auto-total]'?[total]:[]};
  qty.closest=()=>changedRow;total.closest=()=>changedRow;
  const full={textContent:''},category={dataset:{bookCategoryTotal:'0'},textContent:''};
  const controls=[qty,price,total];
  const container={querySelectorAll(selector){if(selector==='[data-book-auto-total]')throw new Error('typing must not scan every budget total');return {'[data-book-budget-total]':[full],'[data-book-category-total]':[category]}[selector]||[];},querySelector(selector){return selector===`[data-book-field="${base}.qty"]`?qty:selector===`[data-book-field="${base}.unitPrice"]`?price:null;}};
  const form={querySelectorAll:selector=>selector==='[data-book-field]'?controls:[],querySelector:selector=>selector==='[data-book-budget]'?container:null};
  qty.value='3';updateProposalBudgetSummary(form,payload,qty);
  assert.equal(total.value,'300');assert.equal(category.textContent,'300 บาท');assert.equal(full.textContent,'300 บาท');
  assert.equal(collectProposal(form,payload).budget.categories[0].rows[0].total,'');
  total.value='350';updateProposalBudgetSummary(form,payload,total);
  assert.equal(total.dataset.autoTotal,'false');assert.equal(full.textContent,'350 บาท');
  assert.equal(collectProposal(form,payload).budget.categories[0].rows[0].total,350);
  total.value='';updateProposalBudgetSummary(form,payload,total);
  assert.equal(total.value,'300');assert.equal(total.dataset.autoTotal,'true');
});

test('export removes duplicate manual numbering and formats one or multiple funding sources',async()=>{
  const payload=defaultProposal();payload.objectives=['1. ข้อแรกสำหรับตรวจเลขข้อ','2. 2. ข้อที่สองสำหรับตรวจเลขข้อ'];
  payload.budget={fundingMode:'category',sharedSource:'เงินรายได้คณะวิทยาศาสตร์',sources:[],categories:[
    {name:'ครัว',type:'items',fundingSource:'เงินรายได้คณะวิทยาศาสตร์',rows:[{item:'อาหาร',total:3500}]},
    {name:'บำเพ็ญ',type:'items',fundingSource:'เงินสโมสร',rows:[{item:'สี',total:2000}]}
  ]};
  const readXml=async value=>(await JSZip.loadAsync(await generateProposal(value))).file('word/document.xml').async('string');
  const multi=await readXml(payload);
  assert.match(multi,/ข้อแรกสำหรับตรวจเลขข้อ/);assert.doesNotMatch(multi,/>1\. ข้อแรก|>2\. 2\. ข้อที่สอง/);
  assert.match(multi,/1\. เบิกจากเงินรายได้คณะวิทยาศาสตร์/);assert.match(multi,/2\. เบิกจากเงินสโมสร/);
  assert.match(multi,/เป็นเงินทั้งสิ้น/);assert.match(multi,/งบประมาณรวมทั้งโครงการ 5,500 บาท/);
  const single=await readXml({...payload,budget:{...payload.budget,fundingMode:'shared'}});
  assert.match(single,/เบิกจากเงินรายได้คณะวิทยาศาสตร์ รายการที่ 1,2 จำนวนเงิน 5,500 บาท/);
  assert.doesNotMatch(single,/เป็นเงินทั้งสิ้น/);
});

test('hierarchical amount-only budget preserves section totals and exports them to Word',async()=>{
  const p=defaultProposal();
  p.budget.categories=[{name:'หมวดที่พักและเบี้ยเลี้ยงบุคลากร',type:'lump',rows:[
    {item:'ค่าเบี้ยเลี้ยงอาจารย์',isHeader:true,total:99999},
    {item:'อาจารย์ วันที่ 31 ต.ค.',total:600},
    {item:'อาจารย์ วันที่ 27 ต.ค.',total:1800},
    {item:'ค่าที่พักเจ้าหน้าที่',isHeader:true,total:''},
    {item:'คืนวันที่ 26 ต.ค.',total:4200},
  ]}];
  assert.deepEqual(budgetLumpGroups(p.budget.categories[0].rows).map(group=>group.total),[2400,4200]);
  assert.equal(proposalBudgetSummary(p.budget).total,6600);
  const html=renderProposal({bookDrafts:[{payloadJson:JSON.stringify(p)}]},'budget');
  assert.match(html,/ยอดตรงพร้อมหัวข้อย่อย/);
  assert.match(html,/data-book-lump-subtotal="0\.0">2,400 บาท/);
  assert.match(html,/data-book-lump-subtotal="0\.3">4,200 บาท/);
  assert.match(html,/\+ เพิ่มหัวข้อย่อย/);
  const xml=await (await JSZip.loadAsync(await generateProposal(p))).file('word/document.xml').async('string');
  assert.match(xml,/ค่าเบี้ยเลี้ยงอาจารย์/);
  assert.match(xml,/รวม ค่าเบี้ยเลี้ยงอาจารย์/);
  assert.match(xml,/2,400/);
  assert.match(xml,/6,600/);
  assert.doesNotMatch(xml,/99,999/);
});

test('pulling main budget keeps category, subgroup and direct amounts',()=>{
  const p=defaultProposal();
  const merged=mergeWorkspaceProposal(p,{budget:[
    {title:'น้ำมัน',category:'หมวดน้ำมันเชื้อเพลิง',subgroup:'รถตู้คณะ ไปกลับ 31 ต.ค.',planned:2000},
    {title:'เงินช่วยเหลือ พขร.',category:'หมวดน้ำมันเชื้อเพลิง',subgroup:'รถตู้คณะ ไปกลับ 31 ต.ค.',planned:380},
    {title:'น้ำมัน',category:'หมวดน้ำมันเชื้อเพลิง',subgroup:'รถตู้คณะ ไปกลับ 1 พ.ย.',planned:2000},
  ]},'budget');
  const cat=merged.budget.categories[0];
  assert.equal(cat.type,'lump');
  assert.equal(cat.rows.filter(row=>row.isHeader).length,2);
  assert.equal(proposalBudgetSummary(merged.budget).total,4380);
  assert.equal(cat.rows[1].total,2000);
  assert.equal(editProposalRows(merged,'budget.categories.0.rows',null,'budget-header').budget.categories[0].rows.at(-1).isHeader,true);
});

test('budget pull keeps funding sources and merges interleaved subsection rows',async()=>{
  const p=defaultProposal();
  p.budget.fundingMode='split';
  p.budget.categories=[{name:'เบี้ยเลี้ยง',type:'lump',rows:[],fundingSource:'เงินคณะ',fundingAllocations:[{source:'เงินคณะ',amount:600},{source:'เงินสโมสร',amount:400}]}];
  const merged=mergeWorkspaceProposal(p,{budget:[
    {title:'อาจารย์ 1',category:'เบี้ยเลี้ยง',subgroup:'ค่าอาจารย์',planned:300},
    {title:'เจ้าหน้าที่',category:'เบี้ยเลี้ยง',subgroup:'ค่าเจ้าหน้าที่',planned:400},
    {title:'อาจารย์ 2',category:'เบี้ยเลี้ยง',subgroup:'ค่าอาจารย์',planned:300},
  ]},'budget');
  const cat=merged.budget.categories[0];
  assert.deepEqual(cat.rows.map(row=>row.item),['ค่าอาจารย์','อาจารย์ 1','อาจารย์ 2','ค่าเจ้าหน้าที่','เจ้าหน้าที่']);
  assert.deepEqual(cat.fundingAllocations,[{source:'เงินคณะ',amount:600},{source:'เงินสโมสร',amount:400}]);
  assert.equal(cat.fundingSource,'เงินคณะ');
  assert.equal(p.budget.categories[0].fundingAllocations[0].amount,600);
  const xml=await (await JSZip.loadAsync(await generateProposal({...merged,budget:{...merged.budget,categories:[{...cat,rows:[
    {item:'ค่าอาจารย์',isHeader:true},{item:'อาจารย์ 1',total:300},
    {item:'ค่าเจ้าหน้าที่',isHeader:true},{item:'เจ้าหน้าที่',total:400},
    {item:'ค่าอาจารย์',isHeader:true},{item:'อาจารย์ 2',total:300},
  ]}]}}))).file('word/document.xml').async('string');
  assert.equal((xml.match(/รวม ค่าอาจารย์/g)||[]).length,1);
  assert.match(xml,/รวม ค่าอาจารย์/);
});

test('switching a quantified category to direct amounts keeps its existing calculated total',async()=>{
  const p=defaultProposal();p.budget.categories=[{name:'วัสดุ',type:'lump',rows:[{item:'ปูนซีเมนต์',qty:3,unit:'กระสอบ',unitPrice:170,total:''}]}];
  assert.equal(proposalBudgetSummary(p.budget).total,510);
  const html=renderProposal({bookDrafts:[{payloadJson:JSON.stringify(p)}]},'budget');
  assert.match(html,/data-book-field="budget\.categories\.0\.rows\.0\.total" value="510"/);
  p.budget.categories[0].type='items';
  p.budget.categories[0].rows.unshift({item:'ส่วนงานแปลงผัก',isHeader:true,total:9999});
  const xml=await (await JSZip.loadAsync(await generateProposal(p))).file('word/document.xml').async('string');
  assert.match(xml,/รวม ส่วนงานแปลงผัก/);
  assert.match(xml,/510/);
  assert.doesNotMatch(xml,/9,999/);
});
