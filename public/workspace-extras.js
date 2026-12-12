import { expenseEntries, expenseEntriesByPaymentDate } from './expense-ledger.js';
import { latestApproval } from './approval-version.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money=value=>Number(value||0).toLocaleString('th-TH',{maximumFractionDigits:2});
const date=value=>value?new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',year:'numeric'}).format(new Date(`${value.slice(0,10)}T12:00:00`)):'ไม่ระบุวัน';

export function personalAlerts(data,person,today){
  if(!person)return [];
  const match=value=>[person.id,person.email].includes(value);
  const alerts=[];
  for(const task of data.tasks||[]){
    if(task.archived||['done','cancel'].includes(task.status)||!match(task.owner))continue;
    const days=task.due?Math.round((Date.parse(`${task.due}T12:00:00`)-Date.parse(`${today}T12:00:00`))/86400000):null;
    if(task.blocked||days!==null&&days<=7)alerts.push({id:`task:${task.id}:${task.version}`,title:task.title,detail:task.blocked?'งานติดปัญหา':days<0?`เลยกำหนด ${Math.abs(days)} วัน`:days===0?'ครบกำหนดวันนี้':`ครบกำหนดใน ${days} วัน`,href:'#tasks',kind:'task'});
  }
  for(const item of data.decisions||[])if(item.status!=='resolved'&&match(item.owner))alerts.push({id:`decision:${item.id}:${item.version}`,title:item.title,detail:'รอข้อสรุป',href:'#decisions',kind:'decision'});
  for(const slot of data.signing?.slots||[]){
    if(slot.signer_user_id!==person.id)continue;
    const draft=(slot.book_kind==='proposal'?data.bookDrafts:data.summaryDrafts)?.find(item=>item.id===(slot.book_kind==='proposal'?'rsa-proposal':'rsa-summary'));
    const sent=(data.signing?.rounds||[]).some(round=>round.book_kind===slot.book_kind&&round.draft_version===draft?.version);
    if(draft&&sent&&!latestApproval(data.signing.approvals,slot,draft.version))alerts.push({id:`sign:${slot.id}:${draft.version}`,title:`เล่ม${slot.book_kind==='proposal'?'เสนอโครงการ':'สรุปโครงการ'}รอลงนาม`,detail:slot.position_title||'ผู้ลงนาม',href:'#signing',kind:'sign'});
  }
  if(person.role==='owner')for(const item of data.accessRequests||[])if(item.status==='pending')alerts.push({id:`access:${item.user_id}`,title:`คำขอเข้าทีม · ${item.display_name}`,detail:item.email,href:'#settings',kind:'access'});
  if(['owner','lead','secretary'].includes(person.role))for(const row of data.budget||[]){
    if(row.status==='ยกเลิก')continue;
    const missing=expenseEntries(row).filter(entry=>!entry.voided&&!entry.receiptIds?.length);
    if(missing.length)alerts.push({id:`receipt:${row.id}:${row.version}`,title:`บิลยังไม่ครบ · ${row.title}`,detail:`${missing.length} รายการจ่ายยังไม่มีภาพบิล`,href:'#budget',kind:'receipt'});
  }
  return alerts;
}

export function renderAlerts(alerts,readIds){
  const unread=alerts.filter(item=>!readIds.has(item.id));
  return `<section class="panel section-gap"><div class="panel-head"><div><h2>แจ้งเตือนในเว็บ</h2><small>อัปเดตเมื่อข้อมูลเปลี่ยน · เปิดได้จากกระดิ่งทุกหน้า</small></div><span class="pill ${unread.length?'amber':'green'}">${unread.length} ยังไม่อ่าน</span></div>${alerts.length?`<div class="alert-list">${alerts.map(item=>`<a class="alert-item ${readIds.has(item.id)?'read':''}" href="${item.href}" data-alert-id="${esc(item.id)}"><span class="alert-indicator"></span><span><strong>${esc(item.title)}</strong><small>${esc(item.detail)}</small></span><span aria-hidden="true">›</span></a>`).join('')}</div><div class="alert-footer"><button class="btn compact" type="button" data-action="alerts-read">ทำเครื่องหมายว่าอ่านแล้ว</button></div>`:'<p class="inbox-empty">ยังไม่มีแจ้งเตือนที่ต้องจัดการ</p>'}</section>`;
}

export function renderProfile(person,department,remember){
  return `<div class="page-heading"><div><div class="eyebrow">MY ACCOUNT</div><h1>โปรไฟล์ของฉัน</h1><p class="subtitle">ชื่อที่ใช้ในทีมและการตั้งค่าการใช้งานส่วนตัว</p></div></div><div class="two-columns"><section class="panel profile-card"><div class="panel-head"><h2>ข้อมูลบัญชี</h2></div><div class="panel-body"><div class="profile-hero"><span class="avatar">${esc((person.name||'?').slice(0,1).toUpperCase())}</span><div><strong>${esc(person.name)}</strong><small>${esc(person.email||'บัญชีบนเครื่องนี้')}</small></div></div><form id="profile-form" class="profile-form"><label>ชื่อที่แสดงในทีม<input name="full_name" autocomplete="name" required minlength="2" maxlength="100" value="${esc(person.name)}"></label><div class="profile-facts"><span>บทบาท <strong>${esc(person.roleLabel)}</strong></span><span>ฝ่าย <strong>${esc(department||'ยังไม่กำหนด')}</strong></span><span>อีเมล <strong>${esc(person.email||'—')}</strong></span></div><p class="field-note">บทบาทและฝ่ายให้เจ้าของระบบเป็นผู้จัดการ เพื่อไม่เปลี่ยนสิทธิ์ด้วยตนเอง</p><button class="btn primary" type="submit">บันทึกโปรไฟล์</button><p class="form-error" id="profile-error" role="alert"></p></form></div></section><section class="panel profile-card"><div class="panel-head"><h2>การใช้งานและแจ้งเตือน</h2></div><div class="panel-body"><p class="report-copy">งานที่ใกล้ครบกำหนด เล่มรอลงนาม และบิลที่ยังไม่มีภาพจะแสดงที่กระดิ่งและกล่องงานของฉันเมื่อข้อมูลอัปเดต</p>${person.online?`<label class="remember-setting"><input id="remember-device-setting" type="checkbox" ${remember?'checked':''}> จำการเข้าสู่ระบบบนอุปกรณ์นี้</label><p class="field-note">การแจ้งเตือนในเว็บทำงานขณะเปิดเว็บ อีเมลอัตโนมัติยังไม่เปิดใช้จนกว่าจะตั้งค่าบริการส่งเมลของโครงการ</p>`:'<p class="field-note">โหมดบนเครื่องบันทึกชื่อไว้ในเบราว์เซอร์นี้ การแจ้งเตือนรายบุคคลจะทำงานเมื่อเข้าสู่ระบบออนไลน์</p>'}</div></section></div>`;
}

export function renderExpenseDialog(row,photos,icon,balance=null){
  const entries=expenseEntriesByPaymentDate(row);
  return `<div class="dialog-head"><div><div class="eyebrow">QUICK EXPENSE</div><h2 id="dialog-title">บันทึกใช้จ่าย · ${esc(row.title)}</h2><p>งบเดิม ฿${money(row.planned)}${balance&&(balance.incoming||balance.outgoing)?` · หลังถัว ฿${money(balance.adjusted)}`:''} · ใช้แล้ว ฿${money(row.actual)} · คงเหลือ ฿${money(balance?.available??((row.planned||0)-(row.actual||0)))}</p></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="ปิด">${icon('close')}</button></div><form id="expense-form"><div class="dialog-body"><p id="form-error" class="form-error" role="alert"></p><div class="form-grid"><div class="form-field"><label for="expense-amount">ยอดที่จ่ายครั้งนี้ (บาท)</label><input id="expense-amount" name="amount" type="number" min="0.01" step="0.01" required inputmode="decimal" autofocus></div><div class="form-field"><label for="expense-date">วันที่จ่าย</label><input id="expense-date" name="date" type="date" required value="${new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'})}"></div><div class="form-field"><label for="expense-vendor">ร้านค้า / ผู้รับเงิน</label><input id="expense-vendor" name="vendor" maxlength="500" placeholder="เช่น ร้านวัสดุ"></div><div class="form-field"><label for="expense-reference">เลขที่บิล / เอกสาร</label><input id="expense-reference" name="reference" maxlength="500"></div><div class="form-field full"><label for="expense-note">หมายเหตุ</label><input id="expense-note" name="note" maxlength="500"></div><div class="form-field full"><label for="expense-receipts">ภาพบิล / ใบเสร็จ (สูงสุด 5 ภาพ)</label><input id="expense-receipts" name="receipts" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple><small class="field-note">JPEG, PNG หรือ WebP ไม่เกิน 8 MB ต่อภาพ · เก็บในพื้นที่ส่วนตัวของโครงการ</small></div></div>${entries.length?`<div class="form-section"><h3>ประวัติรายการจ่าย</h3><div class="expense-history">${entries.map(entry=>`<div class="expense-entry ${entry.voided?'voided':''}" data-entry-id="${esc(entry.id)}"><div>${entry.voided?'<span class="pill gray">ยกเลิกการจ่าย · ไม่นับรวมยอด</span>':''}<strong>฿${money(entry.amount)}</strong><small>${date(entry.date)}${entry.vendor?' · '+esc(entry.vendor):''}${entry.reference?' · '+esc(entry.reference):''}</small>${entry.note?`<small>${esc(entry.note)}</small>`:''}<div class="receipt-actions">${(entry.receiptIds||[]).map((id,index)=>`<button type="button" class="btn compact" data-action="receipt-view" data-id="${esc(id)}">ดูภาพบิล ${index+1}</button>`).join('')||'<span class="pill amber">ยังไม่มีภาพบิล</span>'}</div></div><button type="button" class="btn compact danger" data-action="expense-remove" data-id="${esc(entry.id)}" aria-label="นำรายการจ่ายนี้ออก">นำออก</button></div>`).join('')}</div></div>`:''}</div><div class="dialog-footer"><span class="tag-note">ยอดใช้จริงจะคำนวณจากประวัติด้านบน</span><div class="dialog-actions"><button type="button" class="btn" data-action="close-dialog">ปิด</button><button class="btn primary" type="submit" id="save-record">${icon('plus')}บันทึกยอดจ่าย</button></div></div></form>`;
}
