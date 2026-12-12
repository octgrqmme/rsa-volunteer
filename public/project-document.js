const clone=value=>JSON.parse(JSON.stringify(value));
const isBlankList=value=>!Array.isArray(value)||value.length===0||value.every(item=>typeof item==='string'?!item.trim():item&&typeof item==='object'&&Object.values(item).every(cell=>typeof cell==='string'?!cell.trim():Array.isArray(cell)?cell.every(row=>Object.values(row).every(part=>!String(part||'').trim())):false));

/** Fill untouched proposal sections from the attached document; never touch budget. */
export function mergeProjectDocument(proposal,source,{shiftDays=0}={}){
  const next=clone(proposal);
  if (!source?.activities) return next;
  const existingBudget=JSON.stringify(next.budget);
  for(const key of ['responsibleLines','advisors','rationale','sdgs','objectives','kpis','participants','committee','plan','expected','problems','solutions','signers','advisorSigners']){
    if(isBlankList(next[key])||(['signers','advisorSigners'].includes(key)&&next[key]?.every(item=>!item.name?.trim())))next[key]=clone(source[key]);
  }
  if(!next.goal?.trim())next.goal=source.activities.map(item=>`${item.title} — ${item.description}`).join('\n');
  if(isBlankList(next.evaluation)||next.evaluation?.every(item=>/SROI|Low carbon|AAR|ตามตัวชี้วัด/.test(item)))next.evaluation=clone(source.evaluation);
  if(!next.titleLines[1]||/สายใยบานบุรี Vidya Ultra Smooth/i.test(next.titleLines[1]))next.titleLines[1]=source.subtitle.replace(/\s*ปีการศึกษา\s*2569\s*$/,'').replace(/[“”]/g,'').trim();
  if(isBlankList(next.schedule)||next.schedule?.length===1&&next.schedule[0].rows?.every(row=>!row.activity?.trim())){
    next.schedule=source.scheduleRows.map((rows,index)=>{
      const original=new Date(`${source.scheduleSourceDates[index]}T12:00:00`);
      original.setDate(original.getDate()+shiftDays);
      const iso=[original.getFullYear(),String(original.getMonth()+1).padStart(2,'0'),String(original.getDate()).padStart(2,'0')].join('-');
      return {title:iso,rows:clone(rows)};
    });
  }
  next.scheduleIntro=next.scheduleIntro||'กำหนดการรายวัน 28 ตุลาคม–3 พฤศจิกายน 2569';
  next._rsa={...next._rsa,documentImport:'2.2-complete',scheduleShiftDays:shiftDays,presidentSigner:source.presidentSigner};
  if(JSON.stringify(next.budget)!==existingBudget)throw new Error('Document import must not alter the book budget');
  return next;
}
