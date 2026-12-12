export const WELFARE_CATEGORY='สวัสดิการ อาหาร และพยาบาล';
export const BILL_GROUP_FUND=0;
export const BILL_GROUPS=[];
export const BILL_GROUP_BY_ID=new Map(BILL_GROUPS.map(group=>[group.id,group]));
export const billGroupsFor=data=>Array.isArray(data?.billGroups)?data.billGroups:BILL_GROUPS;
export const billGroupMapFor=data=>new Map(billGroupsFor(data).map(group=>[group.id,group]));
const cents=value=>Math.round(Number(value||0)*100);
export function billGroupFor(entry){return BILL_GROUP_BY_ID.get(entry?.billGroupId)||null;}
export function billGroupSummary(budgets=[],groups=BILL_GROUPS){
  const rows=budgets.filter(b=>b.category===WELFARE_CATEGORY&&b.status!=='ยกเลิก').flatMap(budget=>(Array.isArray(budget.transactions)?budget.transactions:[]).filter(entry=>!entry.voided).map(entry=>({budget,entry})));
  const summaries=groups.map(group=>{
    const items=rows.filter(row=>row.entry.billGroupId===group.id);
    const totalCents=items.reduce((n,row)=>n+cents(row.entry.amount),0);
    return {...group,items,count:items.length,total:totalCents/100,difference:group.target==null?null:(totalCents-cents(group.target))/100};
  });
  const known=new Set(groups.map(group=>group.id));
  const ungrouped=rows.filter(row=>!known.has(row.entry.billGroupId));
  const total=rows.reduce((n,row)=>n+cents(row.entry.amount),0)/100;
  return {groups:summaries,ungrouped,ungroupedTotal:ungrouped.reduce((n,row)=>n+cents(row.entry.amount),0)/100,count:rows.length,total,fund:BILL_GROUP_FUND,remaining:(cents(BILL_GROUP_FUND)-cents(total))/100};
}
