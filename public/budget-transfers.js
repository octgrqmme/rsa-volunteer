const cents=value=>Math.round((Number(value)||0)*100);
const money=value=>Math.round(value)/100;

export function filterBudgetTargets(rows=[],query=''){
  const terms=String(query).normalize('NFKC').toLocaleLowerCase('th').trim().split(/\s+/).filter(Boolean);
  return rows.filter(row=>row.status!=='ยกเลิก'&&terms.every(term=>
    `${row.title||''} ${row.category||''}`.normalize('NFKC').toLocaleLowerCase('th').includes(term)
  ));
}

export function budgetBalances(rows=[],transfers=[]){
  const balances=new Map();
  for(const row of rows){
    if(row.status==='ยกเลิก')continue;
    balances.set(row.id,{row,original:cents(row.planned),incoming:0,outgoing:0,spent:cents(row.actual)});
  }
  for(const transfer of transfers){
    const amount=cents(transfer.amount);
    if(amount<=0)continue;
    const source=balances.get(transfer.sourceBudgetId||transfer.source_budget_id);
    const target=balances.get(transfer.targetBudgetId||transfer.target_budget_id);
    if(source)source.outgoing+=amount;
    if(target)target.incoming+=amount;
  }
  return new Map([...balances].map(([id,item])=>[id,{
    ...item,
    original:money(item.original),incoming:money(item.incoming),outgoing:money(item.outgoing),
    adjusted:money(item.original+item.incoming-item.outgoing),spent:money(item.spent),
    available:money(item.original+item.incoming-item.outgoing-item.spent)
  }]));
}

export function budgetTransferSummary(rows=[],transfers=[]){
  const balances=budgetBalances(rows,transfers);
  const all=[...balances.values()];
  const sum=field=>money(all.reduce((value,item)=>value+cents(item[field]),0));
  const original=sum('original'),adjusted=sum('adjusted'),spent=sum('spent');
  return {balances,original,adjusted,spent,remaining:money(cents(adjusted)-cents(spent)),
    moved:money(transfers.reduce((total,item)=>total+cents(item.amount),0)),
    overspent:all.filter(item=>item.available<0).length,
    unspent:all.filter(item=>item.spent===0).length};
}

export function validateBudgetTransfer(rows,transfers,targetId,sources,reason){
  const balances=budgetBalances(rows,transfers);
  if(!balances.has(targetId))throw new Error('ไม่พบรายการปลายทาง หรือรายการถูกยกเลิก');
  if(!Array.isArray(sources)||!sources.length||sources.length>30)throw new Error('กรุณาเลือกงบต้นทางอย่างน้อยหนึ่งรายการ');
  if(String(reason||'').trim().length<5||String(reason).length>500)throw new Error('กรุณาระบุเหตุผลอย่างน้อย 5 ตัวอักษร');
  const seen=new Set();let total=0;
  const normalized=sources.map(source=>{
    const id=String(source.id||''),amount=Number(source.amount),balance=balances.get(id);
    if(!balance||id===targetId||seen.has(id))throw new Error('รายการงบต้นทางไม่ถูกต้องหรือซ้ำกัน');
    if(!Number.isFinite(amount)||amount<=0||Math.abs(Math.round(amount*100)-amount*100)>1e-7)throw new Error('ยอดที่ย้ายต้องมากกว่าศูนย์และไม่เกินสองตำแหน่งทศนิยม');
    if(cents(amount)>cents(balance.available))throw new Error(`ยอดคงเหลือของ “${balance.row.title}” ไม่พอ`);
    seen.add(id);total+=cents(amount);return {id,amount};
  });
  return {targetId,sources:normalized,total:money(total),reason:String(reason).trim()};
}
