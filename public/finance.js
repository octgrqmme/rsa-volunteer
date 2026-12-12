import { expenseEntries } from './expense-ledger.js';
import { renderExpenseBrowser, renderBillGroupPanel } from './expense-browser.js';
import { budgetTransferSummary } from './budget-transfers.js';
import { WELFARE_CATEGORY, billGroupsFor } from './bill-groups.js';
import { renderSheetExpenses } from './sheet-expenses.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const amount=value=>Number(value||0).toLocaleString('th-TH',{maximumFractionDigits:2});
const pct=(spent,planned)=>planned?Math.min(100,Math.max(0,spent/planned*100)):0;
const total=(rows,field)=>rows.reduce((sum,row)=>sum+(Number(row[field])||0),0);
const hasNoPayment=row=>(row.actual===null||row.actual===undefined)||(Number(row.actual)===0&&!expenseEntries(row).length&&!row.actualDate&&!row.evidenceUrl);
function renderReimbursementClaims(data){
  const claims=data.meta?.reimbursementClaims;
  if(!Array.isArray(claims)||!claims.length)return '';
  const known=claims.filter(item=>Number.isFinite(item.submitted));
  const sum=known.reduce((value,item)=>value+Math.round(item.submitted*100),0)/100;
  return `<section class="panel finance-claims"><div class="panel-head"><div><h2>บิลที่ส่งเบิกแล้ว</h2><small>ตามรายการที่แจ้ง · ส่งบิลแล้ว ไม่ได้หมายความว่าอนุมัติหรือได้รับเงินแล้ว</small></div><span class="pill blue">${known.length} รายการทราบยอด · ฿${amount(sum)}</span></div><p class="finance-disclaimer">ยอดส่งเบิกไม่บวกซ้ำในยอดจ่ายจริงหรือเงินคงเหลือตามบัญชี · ช่องคงเหลือด้านล่างคำนวณจากวงเงินที่แจ้งสำหรับชุดบิลนี้</p><div class="table-wrap"><table><thead><tr><th>รายการ</th><th class="number">ส่งเบิก</th><th class="number">คงเหลือตามที่แจ้ง</th><th>ตรวจสอบ</th></tr></thead><tbody>${claims.map(item=>{
    const submitted=Number.isFinite(item.submitted)?item.submitted:null;
    const left=submitted!==null&&Number.isFinite(item.allocation)?Math.round((item.allocation-submitted)*100)/100:null;
    const difference=submitted!==null&&Number.isFinite(item.documentTotal)?Math.round((item.documentTotal-submitted)*100)/100:0;
    return `<tr><td class="wrap"><strong>${esc(item.label)}</strong>${item.source?`<small class="tag-note">${esc(item.source)}</small>`:''}</td><td class="number">${submitted===null?'รอทราบยอด':'฿'+amount(submitted)}</td><td class="number ${left<0?'negative':''}">${left===null?'—':`${left<0?'−':''}฿${amount(Math.abs(left))}`}</td><td class="wrap">${difference?`<strong class="negative">ยอดเอกสารต่างจากยอดที่แจ้ง ฿${amount(Math.abs(difference))}</strong><br>`:''}${esc(item.note||'—')}</td></tr>`;
  }).join('')}</tbody></table></div></section>`;
}
export const budgetCanRemove=(row,transfers=[])=>Boolean(row)&&row.status!=='ยกเลิก'&&!expenseEntries(row).length&&!Number(row.actual||0)&&!row.actualDate&&!row.evidenceUrl&&!transfers.some(item=>[item.sourceBudgetId||item.source_budget_id,item.targetBudgetId||item.target_budget_id].includes(row.id));
export const SHARED_BUDGET_CATEGORY='ก่อสร้างและบำเพ็ญ';
const LEGACY_SHARED_CATEGORIES=new Set(['ก่อสร้าง / บำเพ็ญประโยชน์','ก่อสร้าง/บำเพ็ญประโยชน์',SHARED_BUDGET_CATEGORY]);
export const budgetCategory=value=>LEGACY_SHARED_CATEGORIES.has(String(value||'').trim())?SHARED_BUDGET_CATEGORY:String(value||'').trim();
export const BUDGET_UNCATEGORIZED='_uncategorized';

export function budgetRenamePlan(data,oldValue,newValue){
  const oldName=budgetCategory(oldValue),newName=budgetCategory(newValue);
  if(!oldName||!newName)throw new Error('กรุณาระบุชื่อหมวดเดิมและชื่อใหม่');
  if(newName.length>200)throw new Error('ชื่อหมวดงบต้องไม่เกิน 200 ตัวอักษร');
  if(oldName===newName)throw new Error('ชื่อใหม่ต้องต่างจากชื่อเดิม');
  const rows=(data.budget||[]).filter(row=>budgetCategory(row.category)===oldName);
  if(!rows.length)throw new Error('ไม่พบรายการงบในหมวดนี้ กรุณาโหลดข้อมูลใหม่');
  if((data.budget||[]).some(row=>budgetCategory(row.category)===newName))throw new Error('มีหมวดชื่อนี้อยู่แล้ว กรุณาใช้ชื่ออื่น');
  if(rows.some(row=>!row.id||!Number.isSafeInteger(row.version)||row.version<1))throw new Error('ข้อมูลรายการงบไม่ครบ กรุณาโหลดข้อมูลใหม่');
  return {oldName,newName,expected:Object.fromEntries(rows.map(row=>[row.id,row.version])),count:rows.length};
}

export function financeGroups(data,activeRows){
  const groups=new Map();
  for(const row of activeRows){
    const name=budgetCategory(row.category);
    const id=name||BUDGET_UNCATEGORIZED;
    if(!groups.has(id))groups.set(id,{id,name:name||'ยังไม่ระบุหมวด',rows:[]});
    groups.get(id).rows.push(row);
  }
  return [...groups.values()].sort((a,b)=>a.id===SHARED_BUDGET_CATEGORY?-1:b.id===SHARED_BUDGET_CATEGORY?1:a.name.localeCompare(b.name,'th'));
}

export function budgetHierarchy(rows){
  const categories=new Map();
  for(const row of rows){
    const category=budgetCategory(row.category)||'ไม่ระบุหมวด';
    const subgroup=String(row.subgroup||'').trim();
    if(!categories.has(category))categories.set(category,{name:category,sections:new Map(),planned:0,actual:0});
    const group=categories.get(category);
    if(!group.sections.has(subgroup))group.sections.set(subgroup,{name:subgroup,rows:[],planned:0,actual:0});
    const section=group.sections.get(subgroup);section.rows.push(row);
    if(row.status!=='ยกเลิก'){
      const planned=Number(row.planned)||0,actual=Number(row.actual)||0;
      section.planned+=planned;section.actual+=actual;group.planned+=planned;group.actual+=actual;
    }
  }
  return [...categories.values()].sort((a,b)=>a.name.localeCompare(b.name,'th')).map(group=>({...group,sections:[...group.sections.values()].sort((a,b)=>a.name.localeCompare(b.name,'th'))}));
}

export function renderFinance(data,{categoryFilter='',query='',showCancelled=false,heading,addButton,filters,icon,canSpend=true,canPlanBudget=canSpend,canViewReceipts=true,canExport=true,limitedBudget=false,view='budget',expenseFilters={}}){
  const readOnly=!canSpend&&!canPlanBudget;
  const active=(data.budget||[]).filter(row=>row.status!=='ยกเลิก');
  const transfers=data.budgetTransfers||[];
  const summary=budgetTransferSummary(active,transfers);
  const {balances,original:planned,adjusted,spent,remaining}=summary;
  const unrecorded=active.filter(hasNoPayment).length;
  const unverified=active.filter(row=>row.actual!==null&&row.actual!==undefined&&!row.evidenceUrl&&expenseEntries(row).some(entry=>!entry.voided&&!entry.receiptIds?.length)).length;
  const groups=financeGroups(data,active);
  const removedCount=(data.budget||[]).filter(row=>row.status==='ยกเลิก').length;
  const rows=(data.budget||[]).filter(row=>(showCancelled||row.status!=='ยกเลิก')&&(!categoryFilter||(categoryFilter===BUDGET_UNCATEGORIZED?!budgetCategory(row.category):budgetCategory(row.category)===categoryFilter))&&(!query||[row.title,row.subgroup,budgetCategory(row.category),row.notes].join(' ').toLowerCase().includes(String(query).toLowerCase())));
  const hierarchy=budgetHierarchy(rows);
  const orderedRows=hierarchy.flatMap(category=>category.sections.flatMap(section=>section.rows.sort((a,b)=>(a.status==='ยกเลิก')-(b.status==='ยกเลิก'))));
  const sectionTotals=new Map(hierarchy.flatMap(category=>category.sections.map(section=>[category.name+'\0'+section.name,section])));
  const categoryTotals=new Map(hierarchy.map(category=>[category.name,category]));
  const adjustedTotal=rows=>rows.reduce((sum,item)=>sum+(balances.get(item.id)?.adjusted||0),0);
  const actions=`${canSpend?`<button class="btn primary finance-heading-spend" data-action="expense-new">${icon('plus')}บันทึกใช้จ่าย</button>`:''}${canPlanBudget?`<button class="btn secondary" data-action="budget-transfer-open">ถัวงบคงเหลือ</button>`:''}${canExport?`<a class="btn" href="/api/export?kind=budget" download>${icon('download')}${view==='expenses'?'CSV งบแผน':'CSV'}</a>`:''}`;
  const tabs=canViewReceipts?`<nav class="finance-view-tabs" aria-label="มุมมองการเงิน"><button type="button" data-finance-view="expenses" aria-pressed="${view==='expenses'}">บันทึกรายจ่าย</button><button type="button" data-finance-view="budget" aria-pressed="${view!=='expenses'}">งบประมาณและการถัวงบ</button></nav>`:'';
  if(canViewReceipts&&view==='expenses')return heading('การเงินโครงการ','ตรวจการจ่ายเงินจริงตามวันที่ แยกจากแผนงบประมาณ',actions,'FINANCE · R-SA SCI 46')+tabs+renderReimbursementClaims(data)+renderSheetExpenses(data)+renderExpenseBrowser(data,expenseFilters,canSpend);
  const hero=heading('การเงินโครงการ','ภาพรวมงบตามหมวดที่ใช้ร่วมกัน และยอดใช้จริงจากรายการหลัก',actions,'FINANCE · R-SA SCI 46')+tabs+
    `<div class="finance-hero"><div><span class="finance-kicker">PROJECT FUND · LIVE LEDGER</span><h2>งบแผนและการใช้จ่ายจริง</h2><p>${limitedBudget?'มุมมองนี้ไม่รวมข้อมูลการถัวงบ โปรดอ้างอิงยอดแผนเดิมและยอดจ่ายจริงเท่านั้น':'แยกงบเดิม วงเงินหลังถัว และยอดจ่ายจริง เพื่อให้ตรวจที่มาของเงินได้'}</p></div><div class="finance-hero-value"><small>งบแผนรวม</small><strong>฿${amount(planned)}</strong><span>${active.length} รายการ${limitedBudget?' · มุมมองจำกัด':` · ถัวแล้ว ${transfers.length} รายการ`}</span></div></div>`+
    `<div class="finance-stats"><article><span>งบเดิมตามรายการ</span><strong>฿${amount(planned)}</strong><small>ยอดแผนก่อนถัวงบ</small></article>${limitedBudget?'':`<article><span>วงเงินหลังถัว</span><strong>฿${amount(adjusted)}</strong><small>ย้ายวงเงินแล้ว ฿${amount(summary.moved)} · ยอดรวมไม่เพิ่ม</small></article>`}<article><span>ยอดจ่ายจริงที่บันทึก</span><strong>฿${amount(spent)}</strong><small>${unrecorded} รายการยังไม่มีบันทึกจ่าย${canViewReceipts?` · ${unverified} รายการยังไม่มีภาพบิล`:''}</small></article><article><span>${limitedBudget?'ส่วนต่างจากงบเดิม':remaining>=0?'คงเหลือตามบัญชีรายการ':'ใช้เกินวงเงิน'}</span><strong class="${remaining<0?'negative':''}">฿${amount(Math.abs(remaining))}</strong><small>${limitedBudget?'ไม่ใช่วงเงินที่ถัวได้ · ':summary.overspent?`${summary.overspent} รายการใช้เกินวงเงิน · `:''}ยังไม่ใช่ยอดเงินในธนาคาร</small></article></div>`+
    `<div class="finance-flow panel"><div class="finance-flow-label"><strong>การใช้วงเงิน</strong><span>จ่ายแล้ว ${adjusted?Math.round(spent/adjusted*100):0}%</span></div><div class="finance-flow-track"><span style="width:${pct(spent,adjusted)}%"></span></div><p>${limitedBudget?'ส่วนต่างนี้เทียบกับแผนเดิมเท่านั้น ไม่ใช่วงเงินที่ถัวได้':'เงินคงเหลือที่ถัวได้ต้องดูเป็นรายรายการ และไม่นับรายการที่จ่ายแล้วหรือยกเลิก'}</p></div>`;
  const categoryCards=groups.map((group,index)=>{
    const plan=group.rows.reduce((sum,row)=>sum+(balances.get(row.id)?.adjusted||0),0),actual=total(group.rows,'actual'),left=plan-actual;
    return `<div class="finance-category-card"><button type="button" class="finance-department ${group.id===SHARED_BUDGET_CATEGORY?'finance-combined':''} ${categoryFilter===group.id?'selected':''}" data-action="budget-category" data-id="${esc(group.id)}"><span class="finance-department-top"><i class="dept-dot" style="--dept-color:var(--dept-${index%10})"></i><strong>${esc(group.name)}</strong><small>${group.rows.length} รายการ</small></span><span class="finance-department-main">฿${amount(plan)}</span><span class="finance-department-sub"><span>ใช้แล้ว ฿${amount(actual)}</span><span class="${left<0?'negative':''}">${limitedBudget?'ต่างจากแผน':left<0?'เกิน':'คงเหลือ'} ฿${amount(Math.abs(left))}</span></span><span class="finance-meter"><i style="width:${pct(actual,plan)}%"></i></span></button>${canPlanBudget?`<button type="button" class="finance-category-rename" data-action="budget-rename-open" data-category="${esc(group.id)}" aria-label="แก้ชื่อหมวด ${esc(group.name)}">แก้ชื่อ</button>`:''}</div>`;
  }).join('');
  const renameDialog=canPlanBudget?`<dialog id="budget-rename-dialog" class="budget-rename-dialog"><form id="budget-rename-form"><div class="dialog-head"><div><div class="eyebrow">BUDGET CATEGORY</div><h2>แก้ชื่อหมวดงบ</h2><p>เปลี่ยนชื่อทุกรายการในหมวดนี้พร้อมกัน รวมรายการที่พักไว้ โดยไม่เปลี่ยนยอดหรือบิล</p></div><button type="button" class="icon-button" data-action="budget-rename-close" aria-label="ปิด">×</button></div><div class="dialog-body"><p id="budget-rename-current"></p><label class="form-field"><span>ชื่อหมวดใหม่</span><input id="budget-rename-name" name="newName" required maxlength="200" autocomplete="off"></label><p id="budget-rename-error" class="form-error" role="alert"></p></div><div class="dialog-footer"><span class="tag-note">งบในเล่มโครงการเป็นแบบร่างแยก ไม่ถูกแก้ตาม</span><div class="dialog-actions"><button type="button" class="btn" data-action="budget-rename-close">ยกเลิก</button><button type="submit" class="btn primary">บันทึกชื่อหมวด</button></div></div></form></dialog>`:'';
  const categories=`<section class="panel finance-departments"><div class="panel-head"><div><h2>งบตามหมวด</h2><small>ก่อสร้างและบำเพ็ญใช้วงเงินร่วมกัน รวมรายการสีและวัสดุที่เคยบันทึกโดยฝ่ายศิลป์</small></div><div class="finance-category-actions">${canPlanBudget?'<button type="button" class="btn compact" data-action="budget-add-category">+ เพิ่มหมวดงบ</button>':''}<button type="button" class="btn compact ${categoryFilter?'':'primary'}" data-action="budget-category" data-id="">ทั้งหมด</button></div></div><div class="finance-department-grid">${categoryCards}</div>${canPlanBudget?'<p class="finance-category-note">แก้ชื่อจากหมวดนี้ได้โดยไม่ต้องเปิดแก้ทีละรายการ · หมวดใหม่จะแสดงเมื่อบันทึกรายการงบรายการแรก</p>':''}</section>${renameDialog}`;
  const ledger=`<section class="panel finance-ledger"><div class="panel-head finance-ledger-head"><div><h2>รายการงบ</h2><small>${readOnly?'ค้นหาและตรวจรายการงบ · ไม่รวมภาพบิล':'ค้นหา แก้ไข บันทึกบิล หรือลบรายการที่ยังไม่ใช้จ่าย'}</small></div><div class="finance-ledger-actions"><span class="pill blue">${rows.length} รายการ</span>${canPlanBudget?`<span class="finance-ledger-add">${addButton('budget','เพิ่มรายการงบ')}</span>`:''}</div></div><div class="toolbar finance-toolbar">${filters('budget')}<label class="finance-removed-toggle"><input type="checkbox" id="budget-show-cancelled" ${showCancelled?'checked':''}> ดูรายการที่ลบแล้ว${removedCount?` (${removedCount})`:''}</label></div><div class="table-wrap"><table><thead><tr><th>รายการแจกแจง</th><th>หมวดงบ</th><th class="number">งบแผน</th><th class="number">ใช้จริง</th><th class="number">${limitedBudget?'ต่างจากแผน':'คงเหลือ'}</th><th>สถานะ</th>${readOnly?'':'<th>การทำงาน</th>'}</tr></thead><tbody>${orderedRows.map((row,rowIndex)=>{
    const balance=balances.get(row.id),delta=balance?.available??((row.planned||0)-(row.actual||0)),entries=expenseEntries(row);
    const removed=row.status==='ยกเลิก';
    const rowActions=`${canPlanBudget?`<button type="button" class="btn compact" data-action="edit" data-kind="budget" data-id="${esc(row.id)}">แก้ไข</button>`:''}${!removed&&canViewReceipts?`<button type="button" class="btn compact ${canSpend?'primary':''}" data-action="expense-open" data-id="${esc(row.id)}">${canSpend?'บันทึกจ่าย / บิล':'ดูบิล'}</button>`:''}${canPlanBudget?(removed?`<button type="button" class="btn compact" data-action="budget-restore" data-id="${esc(row.id)}">กู้คืน</button>`:budgetCanRemove(row,transfers)?`<button type="button" class="btn compact finance-remove" data-action="budget-remove" data-id="${esc(row.id)}" aria-label="ลบ ${esc(row.title)}">ลบ</button>`:'<span class="finance-locked" title="มีประวัติใช้จ่าย บิล หรือการถัวงบ จึงลบไม่ได้">มีประวัติ · ลบไม่ได้</span>'):''}`;
    const category=budgetCategory(row.category)||'ไม่ระบุหมวด',subgroup=String(row.subgroup||'').trim();
    const previous=orderedRows[rowIndex-1],next=orderedRows[rowIndex+1];
    const previousCategory=previous&&(budgetCategory(previous.category)||'ไม่ระบุหมวด'),nextCategory=next&&(budgetCategory(next.category)||'ไม่ระบุหมวด');
    const previousSubgroup=previous&&String(previous.subgroup||'').trim(),nextSubgroup=next&&String(next.subgroup||'').trim();
    const span=readOnly?6:7,section=sectionTotals.get(category+'\0'+subgroup),group=categoryTotals.get(category);
    const prefix=`${category!==previousCategory?`<tr class="finance-group-category"><th colspan="${span}" scope="rowgroup">${esc(category)}</th></tr>`:''}${(category!==previousCategory||subgroup!==previousSubgroup)&&subgroup?`<tr class="finance-group-sub"><th colspan="${span}" scope="rowgroup">${esc(subgroup)}</th></tr>`:''}`;
    const sectionAdjusted=adjustedTotal(section.rows),groupAdjusted=adjustedTotal(group.sections.flatMap(item=>item.rows));
    const suffix=`${subgroup&&(category!==nextCategory||subgroup!==nextSubgroup)?`<tr class="finance-group-total"><td colspan="${span}">รวมหัวข้อย่อย ${esc(subgroup)} <strong>฿${amount(section.planned)}</strong>${sectionAdjusted!==section.planned?` <small>หลังถัว ฿${amount(sectionAdjusted)}</small>`:''}</td></tr>`:''}${category!==nextCategory?`<tr class="finance-category-total"><td colspan="${span}">รวมหมวด ${esc(category)} <strong>฿${amount(group.planned)}</strong>${groupAdjusted!==group.planned?` <small>หลังถัว ฿${amount(groupAdjusted)}</small>`:''}</td></tr>`:''}`;
    const quantityNote=[row.quantity??'',row.unit||'',row.unitPrice!==null&&row.unitPrice!==undefined?'× ฿'+amount(row.unitPrice):''].filter(value=>String(value).trim()).join(' ');
    return `${prefix}<tr class="finance-row ${removed?'finance-row-removed':''}" data-id="${esc(row.id)}"><td class="wrap" data-label="รายการ"><strong>${esc(row.title)}</strong>${quantityNote?`<div class="tag-note">${esc(quantityNote)}</div>`:''}</td><td data-label="หมวด">${esc(category)}${subgroup?`<small class="tag-note">${esc(subgroup)}</small>`:''}</td><td class="number" data-label="งบแผน">${row.planned===null?'—':'฿'+amount(row.planned)}${balance&&(balance.incoming||balance.outgoing)?`<small class="tag-note">หลังถัว ฿${amount(balance.adjusted)}</small>`:''}</td><td class="number" data-label="ใช้จริง">${hasNoPayment(row)?'—':'฿'+amount(row.actual)}${canViewReceipts&&entries.length?`<small class="tag-note expense-count">${entries.length} ครั้ง</small>`:''}</td><td class="number ${delta<0?'negative':''}" data-label="${limitedBudget?'ต่างจากแผน':'คงเหลือ'}">฿${amount(Math.abs(delta))}${delta<0?' เกิน':''}</td><td data-label="สถานะ"><span class="pill ${row.status==='จ่ายแล้ว'?'green':removed?'gray':'blue'}">${esc(row.status)}</span></td>${readOnly?'':`<td class="finance-row-actions" data-label="จัดการ">${rowActions}</td>`}</tr>${suffix}`;
  }).join('')||`<tr class="finance-empty-row"><td colspan="${readOnly?6:7}">ไม่มีรายการในตัวกรองนี้</td></tr>`}</tbody></table></div></section><p class="finance-disclaimer">${readOnly?'ข้อมูลนี้เป็นภาพรวมสำหรับตรวจเล่ม ไม่รวมรายละเอียดบิลหรือหมายเหตุส่วนตัว':'ลบรายการที่ยังไม่ใช้จ่ายได้ และกู้คืนได้จาก “ดูรายการที่ลบแล้ว” · รายการที่มีบิลต้องเก็บประวัติไว้ · ยอดใช้จริงไม่ใช่ยอดธนาคารที่ตรวจสอบแล้ว'}</p>`;
  const byId=new Map((data.budget||[]).map(row=>[row.id,row.title]));
  const latest=[...transfers].sort((a,b)=>String(b.createdAt||b.created_at||'').localeCompare(String(a.createdAt||a.created_at||''))).slice(0,8);
  const history=`<section class="panel section-gap finance-transfer-history"><div class="panel-head"><div><h2>ประวัติถัวงบ</h2><small>แสดง 8 รายการล่าสุด · งบเดิมและบิลไม่ถูกแก้ย้อนหลัง</small></div><span class="pill blue">${transfers.length} รายการ</span></div>${latest.length?`<div class="finance-transfer-list">${latest.map(item=>`<div><strong>${esc(byId.get(item.sourceBudgetId||item.source_budget_id)||'รายการเดิม')} → ${esc(byId.get(item.targetBudgetId||item.target_budget_id)||'รายการใหม่')}</strong><span>฿${amount(item.amount)}</span><small>${esc(item.reason||'')}${item.createdAt||item.created_at?` · ${esc(String(item.createdAt||item.created_at).slice(0,10))}`:''}</small></div>`).join('')}</div>`:'<p class="finance-transfer-empty">ยังไม่มีการถัวงบ</p>'}</section>`;
  const mobileActions=canSpend||canPlanBudget?`<div class="finance-mobile-actions">${canSpend?`<button type="button" class="btn" data-action="expense-new">${icon('plus')}บันทึกจ่าย</button>`:''}${canPlanBudget?`<button type="button" class="btn" data-action="budget-transfer-open">ถัวงบคงเหลือ</button>${addButton('budget','เพิ่มรายการงบ')}`:''}</div>`:'';
  const billNav=categoryFilter===WELFARE_CATEGORY&&canViewReceipts?`<div class="panel finance-bill-panel"><div class="finance-bill-nav"><strong>รายการจ่ายของหมวดนี้จัดเป็นกองบิล ${billGroupsFor(data).length} กอง</strong><button type="button" class="btn primary" data-action="bill-groups-open">เปิดรายการจ่ายทั้งหมด</button></div>${renderBillGroupPanel(data,{category:WELFARE_CATEGORY})}</div>`:'';
  return hero+(canViewReceipts?renderReimbursementClaims(data):'')+categories+billNav+ledger+(limitedBudget?'':history)+mobileActions;
}
