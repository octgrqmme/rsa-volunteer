const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const taskPriorities={high:'สำคัญมาก',medium:'ปกติ',low:'ต่ำ'};
export const taskPriority=task=>Object.hasOwn(taskPriorities,task.priority)?task.priority:'medium';
export const priorityBadge=task=>`<span class="task-priority ${taskPriority(task)}">${taskPriority(task)==='high'?'<span aria-hidden="true">!</span> ':''}${taskPriorities[taskPriority(task)]}</span>`;
const ranks={high:0,medium:1,low:2},statuses={todo:0,progress:1,review:2,done:3,cancel:4};
const deadline=task=>task.due||task.end||task.start||'9999-12-31';
export function sortTasks(tasks,sort='date'){
  const compareDate=(a,b)=>deadline(a).localeCompare(deadline(b));
  const comparePriority=(a,b)=>ranks[taskPriority(a)]-ranks[taskPriority(b)];
  const compareStatus=(a,b)=>(statuses[a.status]??0)-(statuses[b.status]??0);
  const primary=sort==='priority'?comparePriority:sort==='status'?compareStatus:compareDate;
  return [...tasks].sort((a,b)=>primary(a,b)||compareDate(a,b)||comparePriority(a,b)||compareStatus(a,b)||String(a.title).localeCompare(String(b.title),'th'));
}
export const taskBucket=(tasks,bucket)=>tasks.filter(task=>bucket==='done'?task.status==='done':bucket==='pending'?!['done','cancel'].includes(task.status):true);
export const bangkokToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function validTaskDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return false;
  const date=new Date(value+'T00:00:00Z');return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;
}
const addDays=(day,count)=>{const date=new Date(day+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+count);return date.toISOString().slice(0,10);};
const weekday=day=>(new Date(day+'T00:00:00Z').getUTCDay()+6)%7;
const dayFormatter=new Intl.DateTimeFormat('th-TH',{timeZone:'UTC',day:'numeric',month:'short'});
const formatDate=day=>dayFormatter.format(new Date(day+'T00:00:00Z'));
export const focusLabels={overdue:'เกินกำหนด',blocked:'ติดปัญหา',high:'สำคัญมาก',unassigned:'ยังไม่มอบหมาย',undated:'ยังไม่กำหนดวันส่ง',review:'รอตรวจรับ'};
export function taskMatchesFocus(task,focus,today=bangkokToday()){
  if(task.archived||task.status==='cancel')return false;
  const pending=task.status!=='done';
  if(focus==='overdue')return pending&&validTaskDate(task.due)&&task.due<today;
  if(focus==='blocked')return pending&&Boolean(task.blocked);
  if(focus==='high')return pending&&taskPriority(task)==='high';
  if(focus==='unassigned')return pending&&!task.owner;
  if(focus==='undated')return pending&&!validTaskDate(task.due);
  if(focus==='review')return task.status==='review';
  return true;
}
export function workloadModel(tasks,{today=bangkokToday()}={}){
  const active=tasks.filter(task=>!task.archived&&task.status!=='cancel'),byDay=new Map();
  for(const task of active)if(validTaskDate(task.due)){if(!byDay.has(task.due))byDay.set(task.due,[]);byDay.get(task.due).push(task);}
  const dates=[...byDay.keys()].sort(),pending=active.filter(task=>task.status!=='done');
  let first=dates[0]&&dates[0]<today?dates[0]:today,last=dates.at(-1)&&dates.at(-1)>today?dates.at(-1):today;
  if((new Date(last)-new Date(first))/86400000>83){first=addDays(today,-14);last=addDays(first,83);}
  const start=addDays(first,-weekday(first)),end=addDays(last,6-weekday(last)),weeks=[];
  for(let day=start;day<=end;day=addDays(day,7))weeks.push(Array.from({length:7},(_,i)=>{
    const date=addDays(day,i),jobs=byDay.get(date)||[],open=jobs.filter(task=>task.status!=='done'),done=jobs.length-open.length;
    return {date,tasks:jobs,pending:open.length,done,total:jobs.length,level:Math.min(4,open.length),allDone:Boolean(jobs.length&&!open.length)};
  }));
  return {active,pending,byDay,weeks,start,end,dated:active.filter(task=>validTaskDate(task.due)).length,
    undated:pending.filter(task=>!validTaskDate(task.due)).length,
    outside:active.filter(task=>validTaskDate(task.due)&&(task.due<start||task.due>end)).length,
    done:active.length-pending.length};
}
export function renderTaskWorkload(tasks,{title='ภาระงานตามวันส่ง',today=bangkokToday(),selectedDate=''}={}){
  const model=workloadModel(tasks,{today});
  const chart=model.dated?`<div class="workload-calendar-scroll"><div class="workload-calendar" style="--weeks:${model.weeks.length}"><div class="workload-day-labels" aria-hidden="true">${['จ.','อ.','พ.','พฤ.','ศ.','ส.','อา.'].map(day=>`<span>${day}</span>`).join('')}</div><div class="workload-weeks">${model.weeks.map((week,i)=>`<div class="workload-week"><span class="workload-week-label">${i===0||i===model.weeks.length-1||i%2===0?formatDate(week[0].date):''}</span>${week.map(day=>{
    const description=`${formatDate(day.date)} · งานครบกำหนด ${day.total} งาน · ค้าง ${day.pending} · เสร็จ ${day.done}`;
    const names=day.tasks.slice(0,3).map(task=>esc(task.title)).join('<br>');
    return `<div class="workload-day"><button type="button" class="workload-cell level-${day.level} ${day.allDone?'all-done':''} ${day.date===today?'is-today':''} ${day.date===selectedDate?'selected':''}" data-action="task-day" data-date="${day.date}" data-names="${esc(day.tasks.slice(0,3).map(task=>task.title).join(' · '))}" aria-label="${esc(description)}" aria-describedby="workload-tip-${day.date}" ${day.total?'':'disabled'}>${day.allDone?'✓':day.pending>0?day.pending:''}</button><span class="workload-tip" role="tooltip" id="workload-tip-${day.date}"><strong>${formatDate(day.date)}</strong><span>ค้าง ${day.pending} · เสร็จ ${day.done}</span>${names?`<span>${names}${day.total>3?`<br>และอีก ${day.total-3} งาน`:''}</span>`:''}</span></div>`;
  }).join('')}</div>`).join('')}</div></div></div>`:`<div class="workload-no-dates">ยังไม่มีงานที่กำหนดวันส่ง จึงยังแสดงความหนาแน่นรายวันไม่ได้</div>`;
  return `<section class="panel task-workload"><div class="panel-head"><div><h2>${esc(title)}</h2><small>แต่ละช่องคือ 1 วัน · ความเข้มแสดงจำนวนงานค้างที่ครบกำหนด ไม่ใช่กิจกรรมที่ทำจริง</small></div><span class="workload-total">${model.done}/${model.active.length} เสร็จแล้ว</span></div><div class="workload-body">${chart}<output class="workload-inspector" aria-live="polite">ชี้หรือโฟกัสวันที่เพื่อดูจำนวนงาน · กดเพื่อเปิดรายการ</output><div class="workload-bottom"><div class="workload-scale"><span>งานค้าง</span>${[0,1,2,3,4].map(level=>`<span><i class="level-${level}"></i>${level===4?'4+':level}</span>`).join('')}<span class="workload-done-key">✓ งานของวันนั้นเสร็จครบ</span></div>${model.undated?`<button type="button" class="workload-undated" data-action="task-focus" data-focus="undated">${model.undated} งานค้างยังไม่มีวันส่ง →</button>`:''}</div><small class="workload-note">${model.dated?`${formatDate(model.start)}–${formatDate(model.end)} · กดวันที่เพื่อดูงาน · กรอบคือวันนี้ · ไม่รวมงานประวัติ/ยกเลิก`:'กำหนดวันส่งในรายละเอียดงานแล้วข้อมูลจะแสดงที่นี่'}${model.outside?` · ${model.outside} งานอยู่นอกช่วงที่แสดง`:''}</small></div></section>`;
}
