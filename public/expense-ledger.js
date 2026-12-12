import { BILL_GROUP_BY_ID } from './bill-groups.js';

export function expenseEntries(row){
  if(Array.isArray(row?.transactions)&&row.transactions.length)return row.transactions;
  const old=Number(row?.actual);
  return Number.isFinite(old)&&old>0?[{id:`legacy-${row.id}`,amount:old,date:row.actualDate||'',vendor:'',reference:'',note:'ยอดใช้จริงที่บันทึกไว้ก่อนเริ่มเก็บบิล',receiptIds:[],legacy:true}]:[];
}

export function expenseEntriesByPaymentDate(row){
  return [...expenseEntries(row)].sort((a,b)=>String(b.date||'').slice(0,10).localeCompare(String(a.date||'').slice(0,10)));
}

export function expenseTotal(entries){return Math.round(entries.reduce((sum,item)=>sum+(item.voided?0:Number(item.amount||0)),0)*100)/100;}

export function expenseUpdate(row,entries){
  if(!Array.isArray(entries)||entries.length>100)throw new Error('รายการจ่ายเกินจำนวนที่อนุญาต');
  const seen=new Set();
  for(const item of entries){
    if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!item.id||seen.has(item.id))throw new Error('รหัสรายการจ่ายไม่ถูกต้อง');
    seen.add(item.id);
    if(typeof item.amount!=='number'||!Number.isFinite(item.amount)||item.amount<=0||item.amount>1e12)throw new Error('ยอดจ่ายต้องมากกว่าศูนย์');
    if(item.voided!==undefined&&typeof item.voided!=='boolean')throw new Error('สถานะรายการจ่ายไม่ถูกต้อง');
    if(item.date&&!/^\d{4}-\d{2}-\d{2}$/.test(item.date))throw new Error('วันที่ใช้จ่ายไม่ถูกต้อง');
    if(item.billGroupId!==undefined&&!BILL_GROUP_BY_ID.has(item.billGroupId))throw new Error('รหัสกองบิลไม่ถูกต้อง');
    if(!Array.isArray(item.receiptIds)||item.receiptIds.length>5||item.receiptIds.some(id=>typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)))throw new Error('รหัสภาพบิลไม่ถูกต้อง');
    for(const key of ['vendor','reference','note'])if(typeof item[key]!=='string'||item[key].length>500)throw new Error('รายละเอียดบิลยาวเกินไป');
  }
  const total=expenseTotal(entries);
  const live=entries.filter(item=>!item.voided);
  return {transactions:entries,actual:live.length?total:null,actualDate:live.at(-1)?.date||'',status:live.length?'จ่ายแล้ว':row.status==='จ่ายแล้ว'?'วางแผน':row.status};
}
