import { expenseEntries } from './expense-ledger.js';

const SHEET_URL='';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>Number(value||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const sum=values=>values.reduce((n,value)=>n+Math.round(Number(value||0)*100),0)/100;
const sourceRows=category=>category.receipts||category.items||[];
const sourceLink=category=>`${SHEET_URL}?gid=${category.gid}#gid=${category.gid}`;
const lineItem=item=>`<li><span>${esc(item.name)}${item.quantity?' · '+esc(item.quantity):''}</span><strong>฿${money(item.amount)}</strong></li>`;

export function sheetExpenseSummary(data){
  const categories=(data.externalExpenses?.categories||[]).map(category=>{
    const records=(data.budget||[]).filter(row=>row.status!=='ยกเลิก'&&row.category===category.category);
    const recorded=sum(records.flatMap(row=>expenseEntries(row).filter(entry=>!entry.voided).map(entry=>entry.amount)));
    return {...category,recorded,difference:Math.round((category.total-recorded)*100)/100,sourceCount:sourceRows(category).length,recordedCount:records.reduce((n,row)=>n+expenseEntries(row).filter(entry=>!entry.voided).length,0)};
  });
  return {categories,sourceTotal:sum(categories.map(c=>c.total)),recordedTotal:sum(categories.map(c=>c.recorded))};
}

export function renderSheetExpenses(data){
  const {categories,sourceTotal,recordedTotal}=sheetExpenseSummary(data);
  if(!categories.length)return data.externalExpensesError?'<section class="sheet-expense-overview panel" role="status"><h2>ข้อมูลค่าใช้จ่ายฝ่ายอื่นยังโหลดไม่สำเร็จ</h2><p>รายการจ่ายในเว็บยังใช้งานได้ตามปกติ กรุณาลองเปิดหน้านี้ใหม่อีกครั้ง</p></section>':'';
  const categoryCards=categories.map(category=>{
    const transactions=sourceRows(category);
    const receiptList=category.receipts?transactions.map(receipt=>{
      const lineTotal=sum(receipt.items.map(item=>item.amount));
      const mismatch=Math.abs(lineTotal-receipt.amount)>0.009;
      return `<details class="sheet-receipt"><summary><span><strong>${esc(receipt.vendor)}</strong><small>${esc(receipt.date||'ไม่ระบุวันที่')} · บิล ${esc(receipt.receiptNo)} · ${receipt.items.length} รายการ</small></span><b>฿${money(receipt.amount)}</b></summary><ul>${receipt.items.map(lineItem).join('')}</ul>${mismatch?`<p role="alert">ยอดรายการย่อย ฿${money(lineTotal)} ไม่ตรงกับยอดบิล ฿${money(receipt.amount)}</p>`:''}</details>`;
    }).join(''):transactions.map(item=>`<div class="sheet-expense-line"><span><strong>${esc(item.name)}</strong><small>${esc(item.date||'ยังไม่ระบุวันที่จ่าย')}${item.quantity?' · '+esc(item.quantity):''}</small></span><b>฿${money(item.amount)}</b></div>`).join('');
    return `<details class="sheet-expense-category"><summary><span class="sheet-category-title"><strong>${esc(category.category)}</strong><small>${category.sourceCount} ${category.receipts?'บิล':'รายการ'}ในชีต · เว็บบันทึกแล้ว ${category.recordedCount} ครั้ง</small></span><span class="sheet-category-numbers"><b>ชีต ฿${money(category.total)}</b><small>เว็บ ฿${money(category.recorded)}</small></span></summary><div class="sheet-expense-detail"><p>ส่วนต่าง ฿${money(Math.abs(category.difference))} ${category.difference>=0?'ที่ยังต้องเทียบกับรายการในเว็บ':'เว็บมากกว่าชีต'} · ยอดต่างไม่ใช่ยอดที่ต้องเพิ่มทันที เพราะบางบิลอาจถูกบันทึกไว้แล้ว</p><a ${SHEET_URL?"":"hidden"} href="${sourceLink(category)}" target="_blank" rel="noopener noreferrer">เปิดแท็บต้นฉบับ ↗</a><div class="sheet-receipts">${receiptList}</div></div></details>`;
  }).join('');
  return `<section class="sheet-expense-overview panel" aria-label="ค่าใช้จ่ายฝ่ายอื่นจากชีต"><div class="sheet-expense-heading"><div><span class="finance-kicker">SOURCE CHECK · GOOGLE SHEETS</span><h2>ค่าใช้จ่ายของฝ่ายอื่น</h2><p>เทียบยอดจากชีตกับรายการที่บันทึกในเว็บ แยกตามฝ่ายและเปิดดูระดับบิลได้</p></div><a ${SHEET_URL?"":"hidden"} class="btn compact" href="${SHEET_URL}" target="_blank" rel="noopener noreferrer">เปิดชีตต้นฉบับ ↗</a></div><div class="sheet-expense-totals"><div><small>ยอดที่ชีตระบุว่าใช้จริง</small><strong>฿${money(sourceTotal)}</strong></div><div><small>ยอดในเว็บของ 4 หมวดนี้</small><strong>฿${money(recordedTotal)}</strong></div><div><small>หมวดที่ต้องเทียบ</small><strong>${categories.filter(c=>Math.abs(c.difference)>0.009).length} / ${categories.length}</strong></div></div><div class="sheet-expense-categories">${categoryCards}</div><small class="sheet-expense-footnote">ขยายฝ่ายเพื่อดูบิลและรายการย่อย</small></section>`;
}
