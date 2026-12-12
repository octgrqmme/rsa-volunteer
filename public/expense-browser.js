import { expenseEntries } from './expense-ledger.js';
import { BILL_GROUP_FUND, WELFARE_CATEGORY, billGroupSummary, billGroupsFor, billGroupMapFor } from './bill-groups.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>Number(value||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const sum=rows=>rows.reduce((n,row)=>n+Math.round(Number(row.entry.amount||0)*100),0)/100;
const ownerBaseline=(data,budget,entry)=>(data.ownerExpenseBaseline||[]).find(row=>row.budget_id===budget.id&&row.expense_id===entry.id);
const labels={missing:'ยังไม่มีภาพบิล',pending:'รอตรวจบิล',verified:'ตรวจบิลแล้ว',needs_info:'ขอข้อมูลเพิ่ม',legacy:'หลักฐานเดิมของรายการ',voided:'ยกเลิกการจ่าย'};
export function paymentDay(value){
  const day=String(value||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return '';
  const parsed=new Date(day+'T12:00:00Z');
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===day?day:'';
}
const dateLabel=day=>day?new Date(day+'T12:00:00Z').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'ไม่ระบุวันที่จ่าย';
export function expenseBrowserModel(data,filters={}){
  const groupMap=billGroupMapFor(data);
  const reviews=new Map((data.receiptReviews||[]).map(r=>[JSON.stringify([r.budget_id,r.expense_id]),r]));
  const all=(data.budget||[]).flatMap(budget=>expenseEntries(budget).map(entry=>{
    const review=reviews.get(JSON.stringify([budget.id,entry.id]));
    const status=entry.voided?'voided':review?.status==='needs_info'?'needs_info':!entry.receiptIds?.length?(budget.evidenceUrl?'legacy':'missing'):review?.status==='verified'?'verified':'pending';
    return {budget,entry,review,status,day:paymentDay(entry.date)};
  }));
  const query=String(filters.search||'').trim().toLocaleLowerCase('th');
  const invalidRange=Boolean(filters.from&&filters.to&&filters.from>filters.to);
  const matched=invalidRange?[]:all.filter(row=>{
    if(filters.status==='voided'?!row.entry.voided:row.entry.voided)return false;
    if(filters.status&&filters.status!=='voided'&&row.status!==filters.status)return false;
    if(filters.category&&row.budget.category!==filters.category)return false;
    if(filters.billGroupId&&row.budget.category!==WELFARE_CATEGORY)return false;
    if(filters.billGroupId==='ungrouped'&&groupMap.has(row.entry.billGroupId))return false;
    if(filters.billGroupId&&filters.billGroupId!=='ungrouped'&&row.entry.billGroupId!==filters.billGroupId)return false;
    if(filters.from&&(!row.day||row.day<filters.from))return false;
    if(filters.to&&(!row.day||row.day>filters.to))return false;
    return !query||[row.budget.title,row.budget.category,row.budget.subgroup,row.entry.vendor,row.entry.reference,row.entry.note,row.review?.note,groupMap.get(row.entry.billGroupId)?.name,row.entry.billGroupId].join(' ').toLocaleLowerCase('th').includes(query);
  }).sort((a,b)=>b.day.localeCompare(a.day)||String(a.budget.title||'').localeCompare(String(b.budget.title||''),'th'));
  const availableDays=[...new Set(matched.map(r=>r.day))];
  const requested=filters.day==='undated'?'':filters.day;
  const selectedDay=filters.day==='all'||(!filters.day&&query)?'all':availableDays.includes(requested)?requested:availableDays[0]??'';
  const rows=selectedDay==='all'?matched:matched.filter(r=>r.day===selectedDay);
  const pageSize=20,pageCount=Math.max(1,Math.ceil(rows.length/pageSize));
  const page=Math.min(pageCount,Math.max(1,Number(filters.page)||1));
  const visibleRows=new Set(rows.slice((page-1)*pageSize,page*pageSize));
  const groups=new Map();
  for(const row of rows){if(!groups.has(row.day))groups.set(row.day,[]);groups.get(row.day).push(row);}
  const days=[...groups].map(([day,items])=>({day,items,visible:items.filter(r=>visibleRows.has(r)),total:sum(items.filter(r=>!r.entry.voided))})).filter(g=>g.visible.length);
  const unpaid=(data.budget||[]).filter(b=>b.status!=='ยกเลิก'&&!expenseEntries(b).some(e=>!e.voided)&&(!filters.category||b.category===filters.category)&&(!query||[b.title,b.category,b.subgroup,b.notes].join(' ').toLocaleLowerCase('th').includes(query)));
  return {all,rows,matched,days,availableDays,selectedDay,page,pageCount,pageSize,unpaid,invalidRange,total:sum(rows.filter(r=>!r.entry.voided)),voidedTotal:sum(rows.filter(r=>r.entry.voided)),dayCount:groups.size,shown:visibleRows.size};
}
export function renderExpenseResults(data,filters={},canSpend=true){
  const groupMap=billGroupMapFor(data);
  const model=expenseBrowserModel(data,filters);
  const {rows,days,invalidRange,total,voidedTotal,shown,dayCount}=model;
  const missing=`<div class="payment-missing-notice"><span>${model.unpaid.length} รายการงบ${filters.search||filters.category?'ที่ตรงกับการค้นหา':''}ยังไม่มียอดจ่ายที่ใช้งาน · ไม่รวมเป็นรายจ่าย</span><button class="btn compact" type="button" data-payment-mode="${filters.mode==='unpaid'?'paid':'unpaid'}">${filters.mode==='unpaid'?'กลับไปดูรายจ่าย':'ดูรายการที่ยังไม่บันทึกจ่าย'}</button></div>`;
  if(filters.mode==='unpaid'){
    const pageCount=Math.max(1,Math.ceil(model.unpaid.length/20)),page=Math.min(pageCount,Math.max(1,Number(filters.page)||1));
    return missing+`<p class="payment-help">ส่วนนี้คือแผนงบ ไม่ใช่ยอดจ่ายจริง · ค้นหาชื่อหรือเลือกหมวดได้ · ไม่ใช้ตัวกรองวันที่และสถานะบิล</p>`+pagination(page,pageCount)+model.unpaid.slice((page-1)*20,page*20).map(b=>`<article class="payment-row"><div class="payment-description"><strong>${esc(b.title)}</strong><small>${esc(b.category||'ไม่ระบุหมวด')}</small><p>ยังไม่บันทึกยอดจ่าย${expenseEntries(b).some(e=>e.voided)?' · มีประวัติรายการที่ยกเลิก':''}</p></div><div class="payment-value"><strong>${b.planned==null?'ยังไม่ระบุงบ':'แผน ฿'+money(b.planned)}</strong><button type="button" class="btn compact" data-action="expense-open" data-id="${esc(b.id)}">${canSpend?'บันทึกจ่ายรายการนี้':'ดูรายละเอียด'}</button></div></article>`).join('')+(!model.unpaid.length?'<p class="payment-empty">ไม่พบรายการงบที่ยังไม่บันทึกจ่ายในตัวกรองนี้</p>':'');
  }
  const summary=`<div class="payment-summary" role="status"><div><span>${filters.status==='voided'?'ยอดที่ยกเลิก · ไม่รวมยอดจ่าย':'ยอดจ่าย'} · ${model.selectedDay==='all'?'ทุกวันที่เลือก':dateLabel(model.selectedDay)}</span><strong>฿${money(filters.status==='voided'?voidedTotal:total)}</strong></div><p>แสดง ${rows.length} รายการ · ${dayCount} กลุ่มวันที่<br><small>ตรงตัวกรองทั้งหมด ${model.matched.length} รายการ · ${model.availableDays.length} กลุ่มวันที่</small></p></div>`+missing;
  if(invalidRange)return summary+'<p class="payment-empty" role="alert">วันที่เริ่มต้องไม่อยู่หลังวันที่สิ้นสุด กรุณาปรับช่วงวันที่</p>';
  if(!rows.length)return summary+`<div class="payment-empty"><h3>${model.all.length?'ไม่พบรายการที่ตรงกับตัวกรอง':'ยังไม่มีบันทึกจ่ายเงิน'}</h3><p>${model.all.length?'ลองล้างตัวกรอง หรือเลือกสถานะอื่นเพื่อตรวจประวัติ':'เมื่อบันทึกใช้จ่าย รายการจะรวมอยู่ที่นี่ตามวันที่จ่าย'}</p></div>`;
  return summary+pagination(model.page,model.pageCount)+days.map(group=>`<details class="payment-day" open><summary><span><strong>${dateLabel(group.day)}</strong><small>${group.items.length} รายการ${group.visible.length<group.items.length?` · หน้านี้ ${group.visible.length} รายการ`:''}</small></span><span class="payment-day-total">${filters.status==='voided'?'ยอดยกเลิก':'รวมจ่าย'} <b>฿${money(filters.status==='voided'?sum(group.items):group.total)}</b></span></summary><div class="payment-rows">${group.visible.map(({budget,entry,status,review})=>{const bill=budget.category===WELFARE_CATEGORY&&!entry.voided?groupMap.get(entry.billGroupId):null;return `<article class="payment-row ${entry.voided?'payment-voided':''} ${budget.category===WELFARE_CATEGORY&&!entry.voided?'payment-bill-row':''}" ${bill?`style="--bill-bg:${bill.bg};--bill-border:${bill.border}"`:''}><div class="payment-description"><strong>${esc(budget.title)}</strong>${budget.category===WELFARE_CATEGORY&&!entry.voided?`<span class="payment-bill-badge">${bill?`${bill.id} ${esc(bill.name)}`:'ยังไม่จัดกอง'}</span>`:''}<small>${esc(budget.category||'ไม่ระบุหมวด')}${budget.subgroup?' · '+esc(budget.subgroup):''}</small><p>${esc(entry.vendor||'ไม่ระบุร้านค้า / ผู้รับเงิน')} <span>· ${entry.reference?'เลขบิล '+esc(entry.reference):'ไม่ระบุเลขบิล'}</span></p>${entry.note?`<p class="payment-note">${esc(entry.note)}</p>`:''}${review?.status==='needs_info'&&review.note?`<p class="payment-note">ผู้ตรวจ: ${esc(review.note)}</p>`:''}${entry.legacy?'<small>ยอดเดิมก่อนเริ่มเก็บประวัติรายครั้ง</small>':''}</div><div class="payment-value"><strong>฿${money(entry.amount)}</strong>${ownerBaseline(data,budget,entry)?`<small class="owner-original-amount">ยอดเดิม ฿${money(ownerBaseline(data,budget,entry).original_amount)}</small>`:''}<span class="payment-status payment-${status}">${labels[status]}</span><small>${entry.receiptIds?.length?`${entry.receiptIds.length} ภาพบิล`:''}</small><button type="button" class="btn compact" data-action="expense-open" data-id="${esc(budget.id)}" data-expense-id="${esc(entry.id)}" aria-label="ดูรายละเอียด ${esc(budget.title)} ${esc(entry.reference||dateLabel(group.day))}">ดูรายละเอียด / บิล</button></div></article>`;}).join('')}</div></details>`).join('')+`<div class="payment-more"><span>หน้านี้ ${shown} จาก ${rows.length} รายการ · ไม่แสดงเกิน 20 รายการต่อหน้า</span></div>`;
}
export function renderBillGroupPanel(data,filters={}){
  if(filters.category!==WELFARE_CATEGORY)return '';
  const summary=billGroupSummary(data.budget||[],billGroupsFor(data)),selected=filters.billGroupId||'';
  const renderItems=items=>items.length?`<div class="bill-group-items">${items.map(({budget,entry})=>`<div><time>${esc(dateLabel(paymentDay(entry.date)))}</time><span>${esc(entry.vendor||'ไม่ระบุร้านค้า')}<small>${esc(entry.note||budget.title)}${entry.reference?' · '+esc(entry.reference):''}</small></span><div class="bill-group-amount"><strong>฿${money(entry.amount)}</strong>${ownerBaseline(data,budget,entry)?`<small class="owner-original-amount">เดิม ฿${money(ownerBaseline(data,budget,entry).original_amount)}</small>`:''}</div></div>`).join('')}</div>`:'<p class="bill-group-empty">ยังไม่มีรายการในกองนี้</p>';
  const cards=summary.groups.map(group=>`<article class="bill-group-card" style="--bill-bg:${group.bg};--bill-border:${group.border}"><button type="button" class="bill-group-select" data-bill-group="${group.id}" aria-pressed="${selected===group.id}"><span class="bill-group-id">${group.id}</span><strong>${esc(group.name)}</strong><span>${group.count} รายการ</span><b>จ่ายจริง ฿${money(group.total)}</b></button>${group.difference!=null&&group.difference!==0?`<p class="bill-group-warning" role="alert">ยอดต่างจากยอดอ้างอิง ฿${money(Math.abs(group.difference))} (${group.difference>0?'เกิน':'ขาด'})</p>`:''}<details><summary>ดูรายการย่อยทั้งหมด</summary>${renderItems(group.items)}</details></article>`).join('');
  return `<section class="bill-groups" aria-label="กองบิลสวัสดิการ อาหาร และพยาบาล"><header><div><h3>กองบิล · สวัสดิการ อาหาร และพยาบาล</h3><p>กดการ์ดเพื่อกรอง · กดซ้ำเพื่อกลับมาดูทุกกอง · ขยายเพื่อดูรายการจ่ายทั้งหมด</p></div><div class="bill-group-actions">${data.billGroupCanManage?'<button class="btn compact" type="button" data-action="bill-groups-manage">จัดการกอง</button>':''}<button class="btn compact" type="button" data-bill-group="" ${selected?'':'disabled'}>แสดงทั้งหมด</button></div></header><div class="bill-group-totals"><span>วงเงินกองบิลตั้งต้น <b>฿${money(BILL_GROUP_FUND)}</b></span><span>จ่ายจริง <b>฿${money(summary.total)}</b> · ${summary.count} รายการ</span><span>คงเหลือ <b>฿${money(summary.remaining)}</b></span>${data.ownerExpenseBaseline?.length?`<span class="owner-original-total">เฉพาะบัญชีคุณ · ยอดเดิมก่อนเฉลี่ย <b>฿${money(data.ownerExpenseBaseline.reduce((n,row)=>n+Number(row.original_amount||0),0))}</b></span>`:''}</div><p class="bill-group-fund-note">ยอดจ่ายจริงคำนวณจากรายการจ่ายที่ไม่ถูกยกเลิก · วงเงินกองบิลตั้งต้นอาจต่างจากผลรวมแผนงบในระบบ</p><div class="bill-group-grid">${cards}<article class="bill-group-card bill-group-unassigned"><button type="button" class="bill-group-select" data-bill-group="ungrouped" aria-pressed="${selected==='ungrouped'}"><span class="bill-group-id">—</span><strong>ยังไม่จัดกอง</strong><span>${summary.ungrouped.length} รายการ</span><b>฿${money(summary.ungroupedTotal)}</b></button><details><summary>ดูรายการที่ยังไม่จัดกอง</summary>${renderItems(summary.ungrouped)}</details></article></div>${summary.groups.some(g=>g.difference!=null&&g.difference!==0)?'<p class="bill-group-warning" role="alert">ตรวจสอบยอดกองที่ไม่ตรงกับยอดอ้างอิงก่อนสรุปรายงาน</p>':''}</section>`;
}
function pagination(page,count){return count>1?`<div class="payment-pagination"><button type="button" class="btn compact" data-payment-page="${page-1}" ${page===1?'disabled':''}>หน้าก่อน</button><label>ไปหน้า <select data-payment-filter="page">${Array.from({length:count},(_,i)=>`<option value="${i+1}" ${page===i+1?'selected':''}>${i+1} / ${count}</option>`).join('')}</select></label><button type="button" class="btn compact" data-payment-page="${page+1}" ${page===count?'disabled':''}>หน้าถัดไป</button></div>`:'';}
function renderExpenseNavigation(model,filters){
  if(filters.mode==='unpaid')return '';
  const dayIndex=model.availableDays.indexOf(model.selectedDay);
  return `<div class="payment-date-nav"><label>ไปวันที่จ่าย<select data-payment-filter="day"><option value="all" ${model.selectedDay==='all'?'selected':''}>ทุกวันที่ตรงกับตัวกรอง</option>${model.availableDays.map(day=>`<option value="${day||'undated'}" ${model.selectedDay===day?'selected':''}>${dateLabel(day)} · ${model.matched.filter(r=>r.day===day).length} รายการ</option>`).join('')}</select></label><div><button type="button" class="btn compact" data-payment-day="${model.availableDays[dayIndex+1]||'undated'}" ${dayIndex<0||dayIndex>=model.availableDays.length-1?'disabled':''}>← วันก่อนหน้า</button><button type="button" class="btn compact" data-payment-day="${model.availableDays[dayIndex-1]||'undated'}" ${dayIndex<=0?'disabled':''}>วันถัดไป →</button></div></div>`;
}
export function renderExpenseBrowser(data,filters={},canSpend=true){
  const categories=[...new Set((data.budget||[]).map(r=>r.category||'').filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th'));
  return `<section class="panel payment-browser" aria-label="บันทึกรายจ่ายตามวันที่" data-can-spend="${canSpend}"><header><div><h2>บันทึกรายจ่าย</h2><p>เลือกดูทีละวัน หรือค้นหารายการจากทุกหมวด · แผนที่ยังไม่จ่ายแยกดูได้</p></div></header><div data-payment-navigation>${renderExpenseNavigation(expenseBrowserModel(data,filters),filters)}</div><div class="payment-filters"><label class="payment-search">ค้นหารายจ่าย<input type="search" data-payment-filter="search" placeholder="รายการ ร้านค้า เลขบิล หรือหมายเหตุ" value="${esc(filters.search)}"></label><label>หมวดงบ<select data-payment-filter="category"><option value="">ทุกหมวดงบ</option>${categories.map(c=>`<option ${filters.category===c?'selected':''} value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label><button type="button" class="btn" data-payment-reset>ล้างตัวกรอง</button></div><details class="payment-advanced" ${filters.status||filters.from||filters.to?'open':''}><summary>ตัวกรองเพิ่มเติม · สถานะบิลและช่วงวันที่</summary><div class="payment-filters"><label>สถานะบิล<select data-payment-filter="status"><option value="">การจ่ายทั้งหมด (ไม่รวมยกเลิก)</option>${Object.entries(labels).map(([v,label])=>`<option value="${v}" ${filters.status===v?'selected':''}>${label}</option>`).join('')}</select></label><label>ตั้งแต่วันที่<input type="date" data-payment-filter="from" value="${esc(filters.from)}"></label><label>ถึงวันที่<input type="date" data-payment-filter="to" value="${esc(filters.to)}"></label></div><p class="payment-help">วันที่ไม่ครบอยู่กลุ่มท้ายสุด และจะไม่รวมเมื่อกรองช่วงวันที่ · รายการยกเลิกแยกดูได้จากสถานะบิล</p></details><div data-bill-groups>${renderBillGroupPanel(data,filters)}</div><div data-payment-results>${renderExpenseResults(data,filters,canSpend)}</div></section>`;
}
// Only replace results, never the form, sidebar or open receipt dialog.
export function bindExpenseBrowser(root,data,state){
  if(!root)return;
  const update=()=>{root.querySelector('[data-payment-navigation]').innerHTML=renderExpenseNavigation(expenseBrowserModel(data,state),state);root.querySelector('[data-bill-groups]').innerHTML=renderBillGroupPanel(data,state);root.querySelector('[data-payment-results]').innerHTML=renderExpenseResults(data,state,root.dataset.canSpend==='true');};
  const filter=event=>{const key=event.target.dataset.paymentFilter;if(!key)return;state[key]=event.target.value;if(key!=='page')state.page=1;if(['search','category','status','from','to'].includes(key))delete state.day;if(key==='category'){if(state.category!==WELFARE_CATEGORY)delete state.billGroupId;else state.day='all';}update();if(key==='day'||key==='page')root.querySelector(`[data-payment-filter="${key}"]`)?.focus({preventScroll:true});};
  root.addEventListener('input',event=>{if(event.target.dataset.paymentFilter==='search')filter(event);});
  root.addEventListener('change',event=>{if(event.target.dataset.paymentFilter!=='search')filter(event);});
  root.addEventListener('click',event=>{
    const day=event.target.closest('[data-payment-day]'),page=event.target.closest('[data-payment-page]'),mode=event.target.closest('[data-payment-mode]'),bill=event.target.closest('[data-bill-group]');
    if(bill){const id=bill.dataset.billGroup;state.billGroupId=state.billGroupId===id?'':id;state.day='all';state.page=1;state.mode='paid';state.category=WELFARE_CATEGORY;state.search='';state.status='';state.from='';state.to='';for(const key of ['search','status','from','to']){const input=root.querySelector(`[data-payment-filter="${key}"]`);if(input)input.value='';}update();}
    if(day){state.day=day.dataset.paymentDay;state.page=1;update();}
    if(page){state.page=Number(page.dataset.paymentPage);update();root.querySelector('[data-payment-results]').scrollIntoView({block:'start'});}
    if(mode){state.mode=mode.dataset.paymentMode;state.page=1;update();}
    if(event.target.closest('[data-payment-reset]')){for(const key of Object.keys(state))delete state[key];root.querySelectorAll('[data-payment-filter]').forEach(input=>input.value='');update();}
  });
}
