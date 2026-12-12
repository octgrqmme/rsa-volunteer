import {latestApproval,bookEditHistory} from './approval-version.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
const date=value=>value?new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(new Date(value))+' น.':'—';
export function signedStamp(value){
  if(!value)return '—';
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));
  const part=type=>parts.find(item=>item.type===type)?.value||'00';
  return `${part('year')}.${part('month')}.${part('day')} ${part('hour')}:${part('minute')}:${part('second')} +07:00`;
}
const draftFor=(data,book)=>book==='summary'?data.summaryDrafts?.find(row=>row.id==='rsa-summary'):data.bookDrafts?.find(row=>row.id==='rsa-proposal');

export function renderSigningGuide(data,person){
  if(person?.role!=='owner')return '';
  let proposal={};try{proposal=JSON.parse(draftFor(data,'proposal')?.payloadJson||'{}');}catch{}
  const people=[...(proposal.signers||[]).filter(item=>item.name?.trim()).map(item=>({name:item.name,role:'ผู้รับผิดชอบโครงการ'})),...(proposal._rsa?.presidentSigner?[{name:proposal._rsa.presidentSigner,role:'นายกสโมสร'}]:[]),...(proposal.advisorSigners||[]).filter(item=>item.name?.trim()).map(item=>({name:item.name,role:'อาจารย์ที่ปรึกษา'}))];
  if(!people.length)return '';
  return `<section class="panel signing-roster-guide"><div class="panel-head"><div><h2>รายชื่ออ้างอิงจากเล่ม</h2><small>ช่วยระบุว่าควรขออนุมัติจากใคร · ยังไม่ใช่การมอบหมายหรือการอนุมัติ</small></div></div><div class="signing-roster-list">${people.map(item=>`<span><strong>${esc(item.name)}</strong><small>${esc(item.role)}</small></span>`).join('')}</div><p class="field-note">เมื่อเจ้าตัวสมัครและได้รับอนุมัติเป็นสมาชิกแล้ว ให้กรอกชื่อ–ตำแหน่งในช่องลงนามและเลือกบัญชีของคนนั้นจากรายชื่อ หลังเจ้าของโครงการกดส่งเล่ม คำขอจะขึ้นในกล่องงานของบัญชีที่เลือก อีเมล/LINE ยังไม่ถูกส่งอัตโนมัติ</p></section>`;
}

export function renderSigning(data,book,person,embedded=false){
  const online=Boolean(person),signing=data.signing||{available:false,slots:[],approvals:[],events:[],mySignature:''};
  const hasSignature=Boolean(signing.hasMySignature||signing.mySignature);
  const draft=draftFor(data,book),version=draft?.version||0;
  const sent=Boolean((signing.rounds||[]).find(round=>round.book_kind===book&&round.draft_version===version));
  const slots=signing.slots.filter(slot=>slot.book_kind===book);
  const approved=slot=>latestApproval(signing.approvals,slot,version);
  const owner=person?.role==='owner';
  const memberOptions=slot=>`<option value="">ยังไม่มอบหมาย</option>${(data.members||[]).map(m=>`<option value="${esc(m.id)}" ${slot.signer_user_id===m.id?'selected':''}>${esc(m.name)} · ${esc(m.email||'')}${m.role==='advisor'?' · อาจารย์ที่ปรึกษา':''}</option>`).join('')}`;
  const card=slot=>{
    if(!slot)return '<div class="sign-slot empty" aria-hidden="true"></div>';
    if(slot.placeholder)return `<div class="sign-slot template"><span class="pill gray">รอตั้งค่า</span><strong>${esc(slot.placeholder)}</strong><small>เจ้าของระบบจะกำหนดผู้ลงนามหลังสมาชิกเข้าสู่ระบบ</small></div>`;
    const approval=approved(slot),mine=slot.signer_user_id===person?.id;
    const edited=approval&&Number(approval.draft_version)<Number(version);
    const badge=approval?`<span class="pill ${edited?'amber':'green'}">${edited?'ลงนามแล้ว · มีการแก้เล่ม':'อนุมัติแล้ว'} · ${esc(date(approval.approved_at))}</span>`:slot.signer_user_id?`<span class="pill amber">${sent?'รอลงนาม':'รอส่งเล่ม'}</span>`:'<span class="pill gray">รอมอบหมาย</span>';
    const signature=approval?.signature_png&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(approval.signature_png)?`<img src="${approval.signature_png}" alt="ลายเซ็นของ ${esc(approval.display_name)}">`:'';
    const signatureMark=signature;
    const preview=approval?`<div class="signed-preview">${signatureMark}<div class="signed-rule"></div><small>ลงนามผ่านระบบ: ${esc(signedStamp(approval.approved_at))}</small>${edited?`<small>ลงนามเล่มรุ่น ${Number(approval.draft_version)} · แก้ไขภายหลังเป็นรุ่น ${version}</small>`:''}<strong>(${esc(approval.display_name)})</strong><span>${esc(approval.position_title)}</span></div>`:`<div class="sign-slot-name">${esc(slot.display_name||'ยังไม่ระบุชื่อ')}</div><p>${esc(slot.position_title||'ยังไม่ระบุตำแหน่ง')}</p>`;
    return `<article class="sign-slot" data-slot-id="${esc(slot.id)}"><div class="sign-slot-top"><span>${slot.slot_kind==='president'?'นายกสโมสร':slot.slot_kind==='advisor'?'อาจารย์ที่ปรึกษา':'ผู้รับผิดชอบ / ตำแหน่งสโมสร'}</span>${badge}</div>${preview}${!approval&&mine&&sent?`<button class="btn primary small" data-action="sign-approve" data-id="${esc(slot.id)}" ${!hasSignature||!version?'disabled':''}>ตรวจและอนุมัติเล่มรุ่น ${version}</button>${!hasSignature?'<small class="field-note">บันทึกลายเซ็นของคุณก่อนอนุมัติเล่ม</small>':''}`:''}${approval&&(mine||owner)?`<button type="button" class="btn secondary small sign-revoke" data-action="sign-revoke" data-id="${esc(approval.id)}">ยกเลิกการอนุมัติ</button>`:''}${owner?`<form class="sign-slot-form" data-slot-form="${esc(slot.id)}"><label>ชื่อในเล่ม<input name="display_name" maxlength="160" value="${esc(slot.display_name)}" required></label><label>ตำแหน่ง / บทบาท<input name="position_title" maxlength="200" value="${esc(slot.position_title)}" required></label><label>บัญชีผู้ลงนาม<select name="signer_user_id">${memberOptions(slot)}</select></label><button class="btn secondary small" type="submit">บันทึกช่องนี้</button></form>`:''}</article>`;
  };
  const responsible=slots.filter(slot=>slot.slot_kind==='responsible').sort((a,b)=>a.position-b.position);
  const rows=[];
  for(let i=0;i<responsible.length;i+=2)rows.push([responsible[i],responsible[i+1]]);
  if(!responsible.length)rows.push([{placeholder:'ผู้รับผิดชอบ · ฝั่งซ้าย'},{placeholder:'ผู้รับผิดชอบ · ฝั่งขวา'}]);
  rows.push([null,slots.find(slot=>slot.slot_kind==='president')||{placeholder:'นายกสโมสร · ฝั่งขวา'}]);
  const advisors=slots.filter(slot=>slot.slot_kind==='advisor').sort((a,b)=>a.position-b.position);
  if(advisors.length)for(let i=0;i<advisors.length;i+=2)rows.push([advisors[i],advisors[i+1]]);
  else rows.push([null,{placeholder:'อาจารย์ที่ปรึกษา · ฝั่งขวา'}]);
  const pending=sent?slots.filter(slot=>slot.signer_user_id&&!approved(slot)).length:0;
  const history=[...(signing.events||[]).filter(event=>event.book_kind===book),...bookEditHistory(data.activity,book)].sort((a,b)=>String(b.occurred_at).localeCompare(String(a.occurred_at)));
  const historyItems=history.map(event=>{
    const actor=(data.members||[]).find(member=>member.id===event.actor_user_id);
    if(event.kind==='edited')return `<article class="signing-history-item"><span class="pill blue">แก้เล่ม</span><div><strong>แก้ไขเนื้อหาเล่มเป็นรุ่น ${Number(event.draft_version)}</strong><small>ผู้ดำเนินการ: ${esc(actor?.name||'บัญชีสมาชิก')} · ${esc(date(event.occurred_at))}</small></div></article>`;
    const active=event.event_kind==='approved'?(signing.approvals||[]).find(approval=>approval.id===event.approval_id&&!approval.revoked_at):null;
    return `<article class="signing-history-item"><span class="pill ${event.event_kind==='revoked'?'amber':'green'}">${event.event_kind==='revoked'?'ยกเลิก':'อนุมัติ'}</span><div><strong>${esc(event.display_name)}</strong><small>${esc(event.position_title)} · เล่มรุ่น ${Number(event.draft_version)||'—'}</small>${event.reason?`<p>เหตุผล: ${esc(event.reason)}</p>`:''}<small>ผู้ดำเนินการ: ${esc(actor?.name||'บัญชีสมาชิก')} · ${esc(date(event.occurred_at))}</small>${active&&(owner||active.signer_user_id===person?.id)?`<button type="button" class="btn secondary small sign-revoke" data-action="sign-revoke" data-id="${esc(active.id)}">ยกเลิกการอนุมัตินี้</button>`:''}</div></article>`;
  }).join('');
  const editCount=history.filter(event=>event.kind==='edited').length;
  const approvalCount=history.filter(event=>event.event_kind==='approved').length;
  const revocationCount=history.filter(event=>event.event_kind==='revoked').length;
  const latest=history[0];
  const latestLabel=latest?.kind==='edited'?`แก้เล่มเป็นรุ่น ${Number(latest.draft_version)||'—'}`:latest?.event_kind==='revoked'?'ยกเลิกการอนุมัติ':'อนุมัติเล่ม';
  const historyPanel=`<section class="panel signing-history"><div class="panel-head"><div><h2>ประวัติการลงนามและแก้ไข</h2><small>แก้ไข ${editCount} · อนุมัติ ${approvalCount} · ยกเลิก ${revocationCount} ครั้ง</small></div><span class="pill blue">${history.length} รายการ</span></div>${latest?`<div class="signing-history-preview"><strong>ล่าสุด: ${esc(latestLabel)}</strong><small>${esc(date(latest.occurred_at))}</small></div><details class="signing-history-details"><summary>ดูประวัติทั้งหมด ${history.length} รายการ</summary><div class="signing-history-list">${historyItems}</div></details>`:'<p class="field-note signing-history-empty">ยังไม่มีประวัติเล่มนี้</p>'}</section>`;
  return `<div class="signing-page ${embedded?'embedded-signing-page':''}">${embedded?`<div class="embedded-signing-heading"><span class="book-phase-number">02</span><div><div class="eyebrow">APPROVAL · VERSION ${version||'—'}</div><h2>มอบหมาย ตรวจเล่ม และลงนาม</h2><p>ลายเซ็นเดิมยังแสดงหลังแก้เล่ม โดยระบุรุ่นที่ลงนามและบันทึกประวัติการแก้</p></div></div>`:`<div class="page-heading"><div><div class="eyebrow">PROJECT BOOK · APPROVAL</div><h1>ลงนามและอนุมัติเล่ม</h1><p>ลายเซ็นจะแสดงพร้อมรุ่นที่ลงนาม แม้มีการแก้เล่มภายหลัง</p></div><div class="heading-actions"><a class="btn secondary" href="#${book==='proposal'?'proposal':'summary'}">กลับไปแก้เล่ม</a></div></div><div class="signing-tabs"><button class="tab ${book==='proposal'?'active':''}" data-action="sign-book" data-value="proposal">เล่มเสนอโครงการ</button><button class="tab ${book==='summary'?'active':''}" data-action="sign-book" data-value="summary">เล่มสรุปโครงการ</button></div>`}${!online?'<div class="notice">หน้านี้แสดงผังตัวอย่างในเครื่อง การฝากลายเซ็นและอนุมัติจริงต้องเข้าสู่ระบบออนไลน์ก่อน</div>':!signing.available?'<div class="notice">ฐานข้อมูลยังไม่เปิดระบบลงนาม กรุณาให้เจ้าของระบบรันไฟล์ supabase/signing.sql ใน SQL Editor ก่อน</div>':''}<div class="signing-layout"><section class="panel signature-vault"><div class="panel-head"><div><h2>ลายเซ็นของฉัน</h2><small>เก็บส่วนตัว ไม่แสดงให้คนอื่นเห็นก่อนกดอนุมัติ</small></div><span class="pill ${hasSignature?'green':'gray'}">${hasSignature?'บันทึกแล้ว':'ยังไม่บันทึก'}</span></div><div class="panel-body">${online&&signing.available?`<div class="signature-pad-wrap"><canvas id="signature-pad" width="720" height="210" aria-label="พื้นที่วาดลายเซ็น"></canvas></div><div class="signature-actions"><button class="btn secondary small" data-action="sign-clear">ล้างที่วาด</button><button class="btn primary small" data-action="sign-save">บันทึกลายเซ็นของฉัน</button></div>${signing.mySignature?`<div class="signature-saved"><small>ลายเซ็นที่เก็บไว้</small><img src="${esc(signing.mySignature)}" alt="ลายเซ็นส่วนตัวของคุณ"></div>`:''}`:'<p class="text-muted">เปิดใช้งานหลังเข้าสู่ระบบออนไลน์และติดตั้งตารางลงนาม</p>'}<p class="field-note">การบันทึกลายเซ็นยังไม่อนุมัติเล่ม ต้องตรวจเนื้อหาและกดอนุมัติในช่องของตัวเองอีกครั้ง หากใช้เครื่องร่วมกันให้ออกจากระบบเมื่อเสร็จ</p></div></section><section class="panel signing-summary"><div class="panel-head"><h2>สถานะฉบับนี้</h2><span class="pill blue">รุ่น ${version||'—'}</span></div><div class="panel-body"><p>${slots.length} ช่องลงนาม · ${pending} ช่องรออนุมัติ</p><p class="field-note">เมื่อแก้เล่ม ลายเซ็นเดิมยังอยู่ แต่จะแสดงรุ่นที่ลงนามและระบุว่ามีการแก้ไขภายหลัง</p><p class="field-note">เป็นการรับรองภายในทีมพร้อมเวลาและบัญชีผู้กด ไม่ใช่ใบรับรองลายมือชื่อดิจิทัลจากผู้ให้บริการภายนอก</p></div></section></div><section class="panel signing-board"><div class="panel-head"><div><h2>หน้าลงนาม · ${book==='proposal'?'เล่มเสนอโครงการ':'เล่มสรุปโครงการ'}</h2><small>เรียงผู้รับผิดชอบซ้าย–ขวา จากนั้นนายกสโมสรทางขวา และอาจารย์ที่ปรึกษาสองฝั่ง</small></div>${owner&&signing.available?`<button class="btn secondary small" data-action="sign-add-responsible">+ เพิ่มผู้รับผิดชอบ</button>`:''}</div><div class="signing-rows">${rows.map(([left,right],i)=>`<div class="signing-row" data-row="${i}">${card(left)}${card(right)}</div>`).join('')}</div>${owner&&signing.available?`<div class="signature-actions signing-help">${!slots.some(s=>s.slot_kind==='president')?'<button class="btn secondary small" data-action="sign-add-president">+ เพิ่มนายกสโมสร</button>':''}<button class="btn secondary small" data-action="sign-add-advisor">+ เพิ่มอาจารย์ที่ปรึกษา</button></div><p class="field-note signing-help">ผู้ลงนามต้องเข้าสู่ระบบเป็นสมาชิกก่อน จึงจะเลือกบัญชีในช่องได้</p>`:''}</section>${historyPanel}</div>`;
}

export function setupSignaturePad(){
  const canvas=document.querySelector('#signature-pad');if(!canvas)return;
  const context=canvas.getContext('2d');context.strokeStyle='#233c75';context.lineWidth=3.5;context.lineCap='round';context.lineJoin='round';
  let drawing=false,hasInk=false;
  const point=event=>{const box=canvas.getBoundingClientRect();return [(event.clientX-box.left)*canvas.width/box.width,(event.clientY-box.top)*canvas.height/box.height];};
  canvas.addEventListener('pointerdown',event=>{drawing=true;hasInk=true;canvas.setPointerCapture(event.pointerId);const [x,y]=point(event);context.beginPath();context.moveTo(x,y);context.lineTo(x+.1,y+.1);context.stroke();});
  canvas.addEventListener('pointermove',event=>{if(!drawing)return;const [x,y]=point(event);context.lineTo(x,y);context.stroke();});
  canvas.addEventListener('pointerup',()=>{drawing=false;});canvas.addEventListener('pointercancel',()=>{drawing=false;});
  return {clear(){context.clearRect(0,0,canvas.width,canvas.height);hasInk=false;},image(){return hasInk?canvas.toDataURL('image/png'):'';}};
}
